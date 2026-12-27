"""连理造桥赛. In-memory collaborative boards and server-checked best scores.

Geometry is a 2D pin-jointed teaching model. Distances in m, forces in kN,
E and yield stress in kN/m². See docs/造桥赛.md for the explicit assumptions.
"""
from __future__ import annotations

import math
import secrets
import time


PITCH = 2.0
BUDGET = 440.0
STEEL = ((48, 3), (76, 4), (102, 5))  # outside diameter, wall thickness (mm)
E = 206_000_000.0
FY = 235_000.0
DECK = [(i, i + 1, 1) for i in range(6)]
CASES = (((3, 1.0),), ((2, 1.0),), ((2, .5), (4, .5)))
MAX_BARS = 42
EPS = 1e-7


def section(pair):
    d, t = (v * .001 for v in pair)
    inner = d - 2 * t
    area = math.pi * (d**2 - inner**2) / 4
    inertia = math.pi * (d**4 - inner**4) / 64
    return area, inertia


PROFILES = tuple(map(section, STEEL))


def valid_edge(a, b, s):
    if not all(type(v) is int for v in (a, b, s)):
        return False
    if not (0 <= a < b < 21 and b >= 7 and 0 <= s < len(STEEL)):
        return False
    dx, dy = abs(a % 7 - b % 7), b // 7 - a // 7
    # A member cannot silently pass over another potential pin.
    return dx * dx + dy * dy <= 5 and math.gcd(dx, dy) == 1


def canonical(layout):
    """Reject malformed boards instead of silently correcting client input."""
    if not isinstance(layout, list) or len(layout) > MAX_BARS:
        raise ValueError("最多可装 42 根活动杆。")
    result = []
    seen = set()
    for raw in layout:
        if not isinstance(raw, (list, tuple)) or len(raw) != 3 or not valid_edge(*raw):
            raise ValueError("请连接不同节点，单杆最多跨两格且不能穿过中间节点。")
        a, b, s = raw
        if (a, b) in seen:
            raise ValueError("两点之间只能安装一根杆。")
        seen.add((a, b))
        result.append((a, b, s))
    result.sort()
    if mass(result) > BUDGET + EPS:
        raise ValueError("钢材超出 440 kg，试试细管或短一些的杆。")
    return result


def preset(name):
    if name == "blank":
        return []
    if name not in ("pratt", "howe", "ridge"):
        raise ValueError("没有这套蓝图。")
    if name == "ridge":
        # A low pitched top chord, connected through two levels of pins.
        top = [0, 8, 16, 17, 18, 12, 6]
        pairs = list(zip(top, top[1:]))
        pairs += [(i, i + 7) for i in range(1, 6)]
        pairs += [(i + 7, i + 14) for i in range(2, 5)]
        pairs += [(i, i + 1) for i in range(8, 12)]
        pairs += [(8, 2), (9, 3), (11, 3), (12, 4), (16, 10), (18, 10)]
        parts = [(min(a, b), max(a, b), 1 if (a, b) in pairs[:6] else 0) for a, b in pairs]
    else:
        parts = [(i, i + 7, 1) for i in range(7)]
        parts += [(i + 7, i + 8, 1) for i in range(6)]
        for i in range(6):
            parts.append((i + 1, i + 7, 1) if (i < 3) == (name == "pratt") else (i, i + 8, 1))
    return sorted(parts)


def bar_data(edge):
    a, b, s = edge
    dx, dy = (b % 7 - a % 7) * PITCH, (b // 7 - a // 7) * PITCH
    length = math.hypot(dx, dy)
    area, inertia = PROFILES[s]
    elastic = area * E / length
    tension = FY * area
    compression = min(tension, math.pi**2 * E * inertia / length**2)
    return length * area * 7850, elastic, tension, compression, dx / length, dy / length


def mass(layout):
    return sum(bar_data(bar)[0] for bar in DECK + layout)


def two_rhs(matrix, weight, load):
    """Cholesky on restrained DOFs. A non-positive pivot means a mechanism."""
    n = len(matrix)
    l = [[0.0] * n for _ in range(n)]
    for i in range(n):
        row = l[i]
        for j in range(i + 1):
            v = matrix[i][j]
            other = l[j]
            for k in range(j):
                v -= row[k] * other[k]
            if i == j:
                if v < EPS:
                    return None
                row[i] = math.sqrt(v)
            else:
                row[j] = v / other[j]

    def solve(rhs):
        x = rhs.copy()
        for i in range(n):
            x[i] = (x[i] - sum(x[j] * l[i][j] for j in range(i))) / l[i][i]
        for i in range(n - 1, -1, -1):
            x[i] = (x[i] - sum(x[j] * l[j][i] for j in range(i + 1, n))) / l[i][i]
        return x

    return solve(weight), solve(load)


def capacity(layout, case=0):
    """Return the first loss of global stiffness under increasing live load.

    Each stage solves the dead load and a unit live load, then intersects the
    resulting affine member forces with yield / Euler bounds. Ties and members
    overloaded by redistribution fail together. Forces on broken elements are
    dropped, but all initial joints retain their tributary dead loads.
    """
    bars = DECK + layout
    nodes = sorted({i for a, b, _ in bars for i in (a, b)})
    dofs = {2 * n + d: 0 for n in nodes for d in (0, 1) if 2 * n + d not in (0, 1, 13)}
    dofs = {key: i for i, key in enumerate(dofs)}
    n = len(dofs)
    weight, live = [0.0] * n, [0.0] * n
    for node, amount in CASES[case]:
        live[dofs[2 * node + 1]] = -amount
    members = []
    for i, edge in enumerate(bars):
        a, b, _ = edge
        kg, stiffness, pull, push, cx, cy = bar_data(edge)
        # Deck surfacing is 20 kg/m, in addition to steel consumption.
        joint = (kg + (40.0 if i < 6 else 0)) * .00981 * .5
        for node in (a, b):
            if 2 * node + 1 in dofs:
                weight[dofs[2 * node + 1]] -= joint
        direction = ((2 * a, -cx), (2 * a + 1, -cy), (2 * b, cx), (2 * b + 1, cy))
        coeffs = [(dofs[key], v) for key, v in direction if key in dofs and v]
        members.append((coeffs, stiffness, pull, push))
    p = 0.0
    broken = []
    active = list(range(len(bars)))
    while True:
        if len(active) < n:
            break
        matrix = [[0.0] * n for _ in range(n)]
        for i in active:
            coeffs, k, _, _ = members[i]
            for j, v in coeffs:
                for h, w in coeffs:
                    matrix[j][h] += v * w * k
        solution = two_rhs(matrix, weight, live)
        if solution is None:
            break
        dead, unit = solution
        thresholds = []
        for i in active:
            coeffs, k, pull, push = members[i]
            f0 = k * sum(v * dead[j] for j, v in coeffs)
            df = k * sum(v * unit[j] for j, v in coeffs)
            f = f0 + p * df
            if f >= pull - EPS or f <= -push + EPS:
                thresholds.append((p, i))
            elif df > 1e-9:
                thresholds.append(((pull - f0) / df, i))
            elif df < -1e-9:
                thresholds.append(((-push - f0) / df, i))
        if not thresholds:
            return 0.0, []  # no admissible finite test
        p = min(val for val, _ in thresholds)
        if not math.isfinite(p) or p < 0 or p > 10_000:
            return 0.0, []
        for value, i in thresholds:
            if value <= p + EPS:
                broken.append((i, p))
                active.remove(i)
    return p, broken


def _reject(message):
    return {"ok": False, "message": message}


class Plugin:
    """The shared state is intentionally small. Only personal bests persist."""

    def __init__(self, api):
        self.api = api
        self.games = {}
        self.duels = {}
        self.seat = {}
        self.api.db.execute("""
            CREATE TABLE IF NOT EXISTS bridge_bests(
                uid TEXT NOT NULL, trial INTEGER NOT NULL, newtons INTEGER NOT NULL,
                grams INTEGER NOT NULL, crew INTEGER NOT NULL, PRIMARY KEY(uid, trial)
            )""")

    def _visible(self, a, b):
        return a == b or (self.api.visible(a, b) and self.api.visible(b, a))

    @staticmethod
    def _leader(game):
        return next(iter(game["members"]))

    def _name(self, uid):
        return str((self.api.profile(uid) or {}).get("name") or "同学")[:20]

    def _board(self, uid, game):
        members = game["members"]
        if not all(self._visible(uid, other) for other in members):
            return None
        lead = self._leader(game) == uid
        last = game["history"][-1][0] if game["history"] else None
        view = {
            "code": game["code"], "v": game["v"], "lead": lead, "case": game["case"],
            "layout": game["layout"], "p": game["p"], "auto": game["auto"],
            "score": game["score"], "undo": bool(last and (lead or last == uid)),
            "members": [{"name": self._name(u), "self": uid == u, **stats}
                        for u, stats in members.items()],
        }
        duel = self.duels.get(game.get("duel"))
        if duel:
            if len(duel["teams"]) == 1:
                view["duel"] = {"phase": "waiting", "ticket": game["duel"]}
            else:
                other = next(team for team in duel["teams"] if team is not game)
                if all(self._visible(uid, u) for u in other["members"]):
                    view["duel"] = self._opponent(other, duel["count"])
        elif game.get("result"):
            view["duel"] = game["result"]
        return view

    def state(self, uid):
        game = self.games.get(self.seat.get(uid))
        # Only show consenting crewmates and visible friends on the comparison.
        allowed = {uid}
        for other in self.api.online():
            if other != uid and ((game and other in game["members"]) or self.api.friends(uid, other)) and self._visible(uid, other):
                allowed.add(other)
        scores = []
        if allowed:
            marks = ",".join("?" for _ in allowed)
            sql = (f"SELECT uid, trial, newtons, grams, crew FROM bridge_bests WHERE uid IN ({marks}) "
                   "ORDER BY trial, newtons DESC, grams, uid")
            counts = [0] * len(CASES)
            rank = 0
            previous = None
            for u, trial, points, weight, crew in self.api.db.execute(sql, tuple(allowed)):
                counts[trial] += 1
                if previous != (trial, points, weight):
                    previous = (trial, points, weight)
                    rank = counts[trial]
                if counts[trial] <= 4 or u == uid:
                    scores.append({"case": trial, "rank": rank, "score": points,
                                   "g": weight, "crew": crew, "name": self._name(u), "self": u == uid})
        return {"room": self._board(uid, game) if game else None, "scores": scores}

    def _new(self, uid, content):
        if uid in self.seat:
            return _reject("请先离开当前桥队。")
        op = content.get("op")
        if op == "create":
            trial = content.get("case", 0)
            if type(trial) is not int or trial not in range(len(CASES)):
                return _reject("请选择试验工况。")
            try:
                layout = canonical(content.get("layout", preset("pratt")))
            except ValueError as exc:
                return _reject(str(exc))
            while True:
                code = "".join(secrets.choice("23456789ABCDEFGHJKLMNPQRSTUVWXYZ") for _ in range(6))
                if code not in self.games:
                    break
            game = {"code": code, "v": 0, "case": trial, "members": {}, "layout": layout,
                    "history": [], "p": 0, "auto": False, "score": 0, "limit": None, "due": 0}
            self.games[code] = game
        else:
            raw = content.get("code")
            if not isinstance(raw, str) or len(raw) > 12:
                return _reject("请输入 6 位桥队码。")
            code = raw.strip().upper()
            game = self.games.get(code)
            if game is None or not all(self._visible(uid, u) for u in game["members"]):
                return _reject("找不到可加入的桥队，请再看看桥队码和隐私设置。")
            if len(game["members"]) >= 4:
                return _reject("这支桥队已有 4 人。")
            if game.get("duel") or game["p"] or game["auto"]:
                return _reject("正在试验，等队友卸载后再加入。")
        self.seat[uid] = code
        game["members"][uid] = {"edits": 0, "loads": 0}
        return self._sync(uid, game)

    def _sync(self, uid, game):
        self._changed(game)
        return {"ok": True, "room": self._board(uid, game)}

    def leave(self, uid):
        code = self.seat.pop(uid, None)
        game = self.games.get(code)
        if not game:
            return
        game["members"].pop(uid, None)
        game["v"] += 1
        if not game["members"]:
            if game.get("duel"):
                self._clear_duel(game["duel"])
            del self.games[code]
        else:
            self.api.refresh(*game["members"])

    def _record(self, game):
        score = round(game["limit"] * 1000)
        weight = round(mass(game["layout"]) * 1000)
        members = game["members"]
        self.api.db.executemany("""
            INSERT INTO bridge_bests(uid,trial,newtons,grams,crew) VALUES(?,?,?,?,?)
            ON CONFLICT(uid,trial) DO UPDATE SET
                newtons = excluded.newtons, grams = excluded.grams, crew = excluded.crew
            WHERE excluded.newtons > bridge_bests.newtons OR
                (excluded.newtons = bridge_bests.newtons AND excluded.grams < bridge_bests.grams)
        """, [(uid, game["case"], score, weight, len(members)) for uid in members])
        game["score"] = score
        game["auto"] = False
        viewers = [u for u in self.api.online() if u not in members and
                   any(self.api.friends(u, v) and self._visible(u, v) for v in members)]
        if viewers:
            self.api.refresh(*viewers)

    def _advance(self, game, step):
        game["p"] += step
        if game["p"] + EPS >= game["limit"]:
            self._record(game)

    # A challenge uses a separate single-use ticket, never a team code.
    # Its two existing boards remain private. During a duel only the other
    # bridge's actual live load and, once failed, its result are shared.
    @staticmethod
    def _opponent(other, countdown=0, finished=False):
        if countdown:
            return {"phase": "countdown", "count": countdown}
        score = other["score"]
        view = {"phase": "finished" if finished else "running",
                "n": score or other["p"] * 1000, "failed": bool(score)}
        if finished:
            view["g"] = round(mass(other["layout"]) * 1000)
        return view

    def _changed(self, game):
        game["v"] += 1
        if game["members"]:
            self.api.refresh(*game["members"])

    def _clear_duel(self, ticket, finished=False):
        duel = self.duels.pop(ticket)
        for team in duel["teams"]:
            team.pop("duel", None)
            if finished:
                opponent = next(t for t in duel["teams"] if t is not team)
                team["result"] = self._opponent(opponent, finished=True)
            # If all opponents left in mid-test, let the remaining team
            # continue its own automatic loading without declaring a winner.
            if not team["p"]:
                team["auto"] = False
            self._changed(team)

    def _ready(self, team):
        if team["p"] or team["auto"] or team.get("duel"):
            return False
        if team["limit"] is None:
            capacity_now, _ = capacity(team["layout"], team["case"])
            if capacity_now < .001:
                return False
            team["limit"] = capacity_now
        return True

    def _challenge(self, uid, game, payload):
        if self._leader(game) != uid:
            return _reject("请队长发起、接受或撤回对赛。")
        op, now = payload["op"], time.time()
        if op == "withdraw":
            ticket = game.get("duel")
            if not ticket or game["p"]:
                return _reject("只能在加载前撤回对赛。")
            self._clear_duel(ticket)
            return {"ok": True, "room": self._board(uid, game)}
        if not self._ready(game):
            return _reject("请先卸载、补齐支撑并结束上一场对赛。")
        if op == "offer":
            while True:
                ticket = "T" + "".join(secrets.choice("23456789ABCDEFGHJKLMNPQRSTUVWXYZ") for _ in range(6))
                if ticket not in self.duels:
                    break
            self.duels[ticket] = {"teams": [game], "due": now + 300, "count": 3}
            game["duel"] = ticket
            return self._sync(uid, game)

        ticket = payload.get("ticket")
        if not isinstance(ticket, str) or len(ticket) > 12:
            return _reject("请输入七位对赛码。")
        ticket = ticket.strip().upper()
        duel = self.duels.get(ticket)
        if not duel or len(duel["teams"]) != 1 or now >= duel["due"]:
            return _reject("对赛码不存在、已使用或已过期。")
        host = duel["teams"][0]
        if not all(self._visible(u, v) for u in game["members"] for v in host["members"]):
            return _reject("同学的可见状态已改变，不能参加这场对赛。")
        if host["case"] != game["case"]:
            return _reject("两桥需使用相同工况。请先统一跨中、左偏或双点。")
        duel["teams"].append(game)
        game["duel"] = ticket
        duel["due"] = now + 1
        self._changed(host)
        return self._sync(uid, game)

    def _step_duels(self, now):
        for ticket, duel in list(self.duels.items()):
            teams = duel["teams"]
            if len(teams) == 1:
                if now >= duel["due"]:
                    self._clear_duel(ticket)
                continue
            left, right = teams
            if not all(self._visible(u, v) for u in left["members"] for v in right["members"]):
                self._clear_duel(ticket)
                continue
            if now < duel["due"]:
                continue
            duel["due"] = now + .82
            if duel["count"]:
                duel["count"] -= 1
            # The two trials use this same tick. An earlier failure keeps
            # its exact Newton result until the other team has failed too.
            if not duel["count"]:
                for team in teams:
                    if not team["score"]:
                        team["auto"], team["due"] = True, duel["due"]
                        self._advance(team, 20)
                if all(team["score"] for team in teams):
                    self._clear_duel(ticket, finished=True)
                    continue
            for team in teams:
                self._changed(team)

    def act(self, uid, payload):
        if not isinstance(payload, dict):
            return _reject("请检查请求格式。")
        op = payload.get("op")
        if op in ("create", "join"):
            return self._new(uid, payload)
        game = self.games.get(self.seat.get(uid))
        if not game or game["code"] != payload.get("code"):
            return _reject("已离开桥队，请重新加入。")
        if op == "leave":
            self.leave(uid)
            self.api.refresh(uid)
            return {"ok": True, "room": None}
        if not all(self._visible(uid, u) for u in game["members"]):
            return _reject("队伍可见状态已改变，请稍后重试。")
        rev = payload.get("v")
        if type(rev) is not int or rev != game["v"]:
            self.api.refresh(uid)
            return _reject("队友刚刚更新了图纸，请确认最新状态后再试。")
        lead = self._leader(game) == uid
        if op in ("offer", "accept", "withdraw"):
            return self._challenge(uid, game, payload)
        if game.get("duel"):
            return _reject("对赛已锁定图纸，双方由服务器同时加荷。")
        if op == "unload":
            if not lead and not game["score"]:
                return _reject("试验中需队长同意才可卸载。")
            game.update(p=0, auto=False, score=0)
            game.pop("result", None)
        elif op in ("load", "auto"):
            if game["score"]:
                return _reject("本轮已结束，请先卸载。")
            step = payload.get("step")
            if op == "load" and (type(step) is not int or step not in (5, 20)):
                return _reject("每次可增加 5 或 20 kN。")
            if op == "auto" and type(payload.get("value")) is not bool:
                return _reject("请确认自动加载设置。")
            if game["limit"] is None:
                limit, _ = capacity(game["layout"], game["case"])
                if limit < .001:
                    return _reject("结构没有站稳，请补上三角形斜撑。")
                game["limit"] = limit
            if op == "load":
                if game["auto"]:
                    return _reject("请先暂停自动加载。")
                self._advance(game, step)
                game["members"][uid]["loads"] += 1
            else:
                game["auto"] = payload["value"]
                if game["auto"]:
                    game["due"] = time.time() + .82
                    game["members"][uid]["loads"] += 1
        elif op in ("put", "preset", "undo", "case"):
            if game["p"] or game["auto"]:
                return _reject("请先卸载再修改图纸。")
            current, trial = game["layout"], game["case"]
            new = current
            if op in ("case", "preset") and not lead:
                return _reject("请队长切换整张蓝图或工况。")
            if op == "undo":
                if not game["history"] or (game["history"][-1][0] != uid and not lead):
                    return _reject("目前只能撤回自己最后一次修改。")
                _, new, trial = game["history"].pop()
            else:
                try:
                    if op == "preset":
                        new = canonical(preset(payload.get("name")))
                    elif op == "case":
                        trial = payload.get("case")
                        if type(trial) is not int or trial not in range(len(CASES)):
                            return _reject("请选择试验工况。")
                    else:
                        a, b, s = (payload.get(k) for k in ("a", "b", "s"))
                        if type(s) is not int or s not in (-1, 0, 1, 2) or not valid_edge(a, b, max(0, s)):
                            return _reject("请选择有效的杆件。")
                        new = [e for e in current if e[:2] != (a, b)]
                        if s >= 0:
                            new.append((a, b, s))
                        new = canonical(new)
                except ValueError as exc:
                    return _reject(str(exc))
                if new == current and trial == game["case"]:
                    return _reject("这处设计没有变化。")
                game["history"].append((uid, current, game["case"]))
                del game["history"][:-24]
            game.update(layout=new, case=trial, limit=None)
            game["members"][uid]["edits"] += 1
        else:
            return _reject("不支持的桥赛操作。")
        return self._sync(uid, game)

    def tick(self, now):
        for game in list(self.games.values()):
            # Withdraw members who can no longer see the existing group.
            kept = []
            for uid in list(game["members"]):
                if not all(self._visible(uid, v) for v in kept):
                    self.leave(uid)
                    self.api.refresh(uid)
                else:
                    kept.append(uid)
            if kept and not game.get("duel") and game["auto"] and game["due"] <= now:
                game["due"] = now + .82
                self._advance(game, 20)
                self._changed(game)
        self._step_duels(now)
