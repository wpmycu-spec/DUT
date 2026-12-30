"""凌水全服活动。活动日期统一使用北京时间，进度在同一房主的所有线路间共享。

The host owns the clock, action limits, personal bests and community totals.
Only active race checks keep a transient last sample. Never persist a pose,
nickname, invitation, private message or raw client-supplied score.
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
import math
import time


BEIJING = timezone(timedelta(hours=8))
DAY = 86400
# Sampled in-game along campus roads 33126280 and 544369570. Positions in X,Z,Y order.
# The bend is a turn marker. It tolerates a rounded cycling line at the junction.
GATES = (
    (-225, -29, .70), (-271.7, -29, 3.32), (-309.9, -27.9, 6.79),
    (-351.1, -26.9, 11.14), (-403.2, -24.4, 12.28), (-456.4, -21.9, 17.01),
    (-510.3, -19.3, 19.71), (-557.8, -17.1, 21.21), (-561, -54.1, 21.06),
    (-564.1, -90, 21.46), (-566.8, -121, 23.28), (-569.1, -147, 24.26)
)
SEATS = (-335.1, -229.8, 4.7)
SQUARE = (-3, 56, -.22)
DESK = (-8.5, 61, -.27)
STAGE = (-3, 45, -.12)
ANSWERS = (1, 0, 1)
LANES = (-8, -3, 2)
BASES = (59, 45)
# The weekend calendar links the existing cat album. Exam sessions are
# tracked by the study plugin and the bridge is open all year.
KINDS = ("concert", "climb", "fresh", "graduate", "snow", "newyear")


def windows(now):
    """Map active keys to inclusive start and exclusive end, both Unix seconds."""
    d = datetime.fromtimestamp(now, BEIJING)
    day = int(d.replace(hour=0, minute=0, second=0, microsecond=0).timestamp())
    month = day - (d.day - 1) * DAY
    current = {}
    if d.hour == 20:
        current["concert"] = (day + 72000, day + 75600)
    if d.weekday() == 4:
        current["climb"] = (day, day + DAY)
    if d.weekday() >= 5:
        sat = day - (d.weekday() - 5) * DAY
        current["hunt"] = (sat, sat + DAY * 2)
    if d.month in (1, 7) and d.day <= 14:
        current["study"] = (month, month + DAY * 14)
    if d.month in (6, 9):
        current["fresh" if d.month == 9 else "graduate"] = (month, month + DAY * 30)
    if d.month == 12 and d.day <= 7:
        current["snow"] = (month, month + DAY * 7)
    if d.month == 12 and d.day == 31 and now >= day + DAY - 1800:
        current["newyear"] = (day + DAY - 1800, day + DAY + 900)
    if d.month == 1 and d.day == 1 and now < day + 900:
        current["newyear"] = (day - 1800, day + 900)
    return current


def xyz(p):
    if not isinstance(p, dict) or p.get("room"):
        return None
    values = (p.get("x"), p.get("z"), p.get("y"))
    return values if all(type(n) in (float, int) and -3000 < n < 3000 for n in values) else None


def near(p, where, r, dy=2.5):
    a = xyz(p)
    return bool(a and math.dist(a[:2], where[:2]) <= r and abs(a[2] - where[2]) <= dy)


def on_road(point, a, b):
    x, z, y = point
    u, v = b[0] - a[0], b[1] - a[1]
    t = max(0, min(1, ((x - a[0]) * u + (z - a[1]) * v) / (u*u + v*v)))
    return (math.hypot(x - a[0] - t*u, z - a[1] - t*v) < 9 and
            abs(y - a[2] - t * (b[2] - a[2])) < 3.2)


def lane(now):
    return (0, 1, 2, 1)[int(now // 3) % 4]


def pick(value, size):
    return type(value) is int and 0 <= value < size


def bad(message, **extra):
    return dict(ok=False, message=message, **extra)


class Plugin:
    def __init__(self, api):
        self.api, self.sql = api, api.db.execute
        self.sessions = {}
        self.changed = False
        self.last_push = self.last_cleanup = 0
        self.schedule = windows(time.time())
        self.sql("""CREATE TABLE IF NOT EXISTS events_entries(
            kind TEXT NOT NULL, begin INTEGER NOT NULL, uid TEXT NOT NULL,
            score INTEGER NOT NULL, aux INTEGER NOT NULL, choice INTEGER NOT NULL,
            updated REAL NOT NULL, PRIMARY KEY(kind,begin,uid))""")
        self.sql("""CREATE INDEX IF NOT EXISTS events_ranking
                    ON events_entries(kind,begin,score,updated)""")
        self.cache = {}

    def _row(self, uid, key, begin):
        row = self.sql("SELECT score,aux,choice FROM events_entries WHERE kind=? AND begin=? AND uid=?",
                       (key, begin, uid)).fetchone()
        return tuple(row) if row else (0, 0, -1)

    def _save(self, uid, key, begin, now, score, aux=0, choice=-1):
        self.sql("""INSERT INTO events_entries(kind,begin,uid,score,aux,choice,updated) VALUES(?,?,?,?,?,?,?)
                    ON CONFLICT(kind,begin,uid) DO UPDATE SET score=excluded.score,
                    aux=excluded.aux,choice=excluded.choice,updated=excluded.updated""",
                 (key, begin, uid, score, aux, choice, now))
        self.cache.pop(key, None)
        self.changed = True
        self.api.refresh(uid)
        return dict(ok=True, mine=[score, aux, choice])

    def _summary(self, key, begin):
        """One aggregate query per score change, never one per viewer."""
        old = self.cache.get(key)
        if old and old[0] == begin:
            return old[1]
        data = {}
        if not begin:
            row = self.sql("SELECT MAX(begin) FROM events_entries WHERE kind=?", (key,)).fetchone()
            begin_stamp = row[0]
        else:
            begin_stamp = begin
        if begin_stamp:
            params = (key, begin_stamp)
            data = dict(start=begin_stamp, players=0, score=0, aux=0, teams=[0]*4)
            for choice, count, score, aux in self.sql(
                    """SELECT choice,COUNT(*),SUM(score),SUM(aux) FROM events_entries
                       WHERE kind=? AND begin=? GROUP BY choice""", params):
                data["players"] += count
                data["score"] += score
                data["aux"] += aux
                if pick(choice, 4):
                    data["teams"][choice] = score if key == "snow" else count
            if key in ("concert", "climb", "snow"):
                order = "ASC" if key == "climb" else "DESC"
                data["top"] = list(self.sql(f"""SELECT uid,score FROM events_entries
                    WHERE kind=? AND begin=? AND score>0 ORDER BY score {order},updated,uid LIMIT 5""", params))
        self.cache[key] = (begin, data)
        return data

    def state(self, uid):
        now = time.time()
        active = windows(now)
        boards = {}
        for key in KINDS:
            board = self._summary(key, active.get(key, (0,))[0]).copy()
            if not board:
                continue
            board["mine"] = self._row(uid, key, board["start"])
            if "top" in board:
                rows = []
                for person, score in board["top"]:
                    mine = uid == person
                    card = self.api.profile(person) if mine or self.api.visible(uid, person) else None
                    rows.append([(card or {}).get("name") or "匿名同学", score, mine])
                board["top"] = rows
            boards[key] = board
        return dict(now=now, active=active, boards=boards)

    def tick(self, now):
        active = windows(now)
        if self.schedule != active:
            self.schedule = active
            self.changed = True
        for uid, s in tuple(self.sessions.items()):
            if now >= s["end"] or now - s["joined"] > (310 if s["key"] == "climb" else 3600):
                self.sessions.pop(uid, None)
        if self.changed and now - self.last_push >= 1:
            self.api.refresh()
            self.changed = False
            self.last_push = now
        # Keep a limited history to show the last meeting's board between events.
        if now - self.last_cleanup >= DAY:
            self.sql("DELETE FROM events_entries WHERE begin<?", (now - DAY * 400,))
            self.cache.clear()
            self.last_cleanup = now

    def leave(self, uid):
        self.sessions.pop(uid, None)

    def move(self, uid, pose, now):
        """Time the climb from streamed bike poses. No score or time sent by JS."""
        s = self.sessions.get(uid)
        if not s or s["key"] != "climb" or s.get("error") or s.get("time"):
            return
        point = xyz(pose)
        k = s["next"]
        if not point or pose.get("action") != "bike":
            s["error"] = "请全程骑车，重新发车吧。"
            return
        dt = max(0, now - s["last"])
        # A distance budget tolerates uneven packet arrival and low frame rates
        # while preventing a sequence of tiny teleports or a jump to the finish.
        budget = min(6, s["budget"]) + 17.2 * min(dt, .83) - math.dist(point[:2], s["point"][:2])
        if ((now < s["go"] - .15 and not near(pose, GATES[0], 3.4)) or
                budget < -.01 or now - s["go"] > 300):
            s["error"] = "抢跑、位置跳变或中断过久，请重新发车。"
            return
        if not on_road(point, GATES[k-1], GATES[k]) and not (
                k+1 < len(GATES) and on_road(point, GATES[k], GATES[k+1])):
            s["error"] = "偏离赛道，请回到起点再试。"
            return
        s.update(last=now, point=point, budget=budget)
        # The network rounds samples to centimetres. Leave a small overlap
        # with the client's local finish threshold, even on a very slow bike.
        if near(pose, GATES[k], 3.65 if k == len(GATES)-1 else 7.7):
            if k == len(GATES)-1:
                seconds = now - s["go"]
                if seconds < 30:
                    s["error"] = "计时异常，请重新发车。"
                else:
                    s["time"] = round(seconds * 1000)
            else:
                s["next"] += 1

    def _start(self, uid, key, span, now, pose):
        begin, end = span
        prev = self.sessions.get(uid)
        if prev and now - prev["joined"] < .65:
            return bad("稍等一下，再重新参加。")
        s = dict(key=key, begin=begin, end=end, last=now, joined=now)
        result = dict(ok=True, now=now)
        if key == "climb":
            if not near(pose, GATES[0], 3) or pose.get("action") != "bike":
                return bad("正在同步起点，请骑车停在拱门旁。", retry=True)
            s.update(next=1, point=xyz(pose), budget=6, go=now+3)
            result["go"] = s["go"]
        elif key == "concert":
            if not near(pose, SEATS, 17):
                return bad("正在同步，请留在凌水湖南岸。", retry=True)
            s.update(tap=-1, hits=0)
        elif not near(pose, SQUARE, 21):
            return bad("正在同步，请留在主楼广场。", retry=True)
        score, aux, choice = self._row(uid, key, begin)
        if key == "snow":
            if choice < 0:
                balance = sum(1 if a["team"] == 0 else -1 for a in self.sessions.values()
                              if a["key"] == key and a["begin"] == begin)
                choice = int(balance > 0)
                self._save(uid, key, begin, now, 0, 0, choice)
            s.update(team=choice)
        self.sessions[uid] = s
        result["mine"] = [score, aux, choice]
        return result

    def act(self, uid, payload):
        if not isinstance(payload, dict):
            return bad("缺少活动信息。")
        now = time.time()
        key, op = payload.get("key"), payload.get("op")
        if key not in KINDS:
            return bad("找不到活动。")
        s = self.sessions.get(uid)
        # An old command can arrive after a player restarts the same event.
        # Acknowledgements carry the host's original registration time.
        if op != "start" and s and "joined" in payload and payload["joined"] != s["joined"]:
            return bad("上一场活动已结束。", expired=True)
        if op == "leave":
            if s and s["key"] == key:
                self.leave(uid)
            return dict(ok=True)
        span = windows(now).get(key)
        if not span:
            return bad("这场活动已散场，练习场全年开放。", expired=True)
        begin = span[0]
        pose = self.api.pose(uid)
        if op == "start":
            return self._start(uid, key, span, now, pose)
        if not s or s["key"] != key or s["begin"] != begin:
            return bad("请重新进入活动。", expired=True)
        i = payload.get("i")
        score, aux, choice = self._row(uid, key, begin)
        if key == "climb" and op == "finish":
            if s.get("error"):
                return bad(s["error"])
            if not s.get("time"):
                return bad("等待最后一个计时门。", retry=True)
            result = self._save(uid, key, begin, now, min(score or s["time"], s["time"]), aux + 1)
            result["time"] = s["time"]
            self.leave(uid)
            return result
        if now - s["last"] < (.7 if key in ("concert", "snow") else .32):
            return bad("再等一拍。", cooldown=True)
        if key == "concert" and op == "tap":
            if not near(pose, SEATS, 17):
                return bad("请回到凌水湖南岸。")
            if not pick(i, 16) or i <= s["tap"]:
                return bad("这一拍已经结束了。")
            # One bar of lead-in at 96 BPM, then a cue every two beats.
            delta = now - s["joined"] - 2.5 - 1.25*i
            if not -.26 <= delta <= 1.24:
                return bad("这拍错过了，跟着光圈再试。")
            s.update(last=now, tap=i, hits=s["hits"]+1)
            result = self._save(uid, key, begin, now, score + 1, max(aux, s["hits"]))
            result["hits"] = s["hits"]
            return result
        if key in ("fresh", "graduate"):
            if op == "collect" and not aux and near(pose, DESK, 5.6):
                s["last"] = now
                return self._save(uid, key, begin, now, 0, 1)
            if not aux or score:
                return bad("请先在报到台领取物品，每人限领一次。")
            if key == "graduate" and op == "toss" and near(pose, STAGE, 4.5):
                return self._save(uid, key, begin, now, 1, 1)
            if key == "fresh" and op == "club" and pick(i, 3) and near(pose, (LANES[i], 45, 0), 3.3):
                answer = payload.get("answer")
                if not pick(answer, 2) or answer != ANSWERS[i]:
                    return bad("再想想，换个答案试试。")
                return self._save(uid, key, begin, now, 1, 1, i)
            return bad("请走近目标再试。")
        if key == "newyear" and op == "wish" and pick(i, 4) and near(pose, SQUARE, 19):
            if score:
                return bad("你的愿望已经点亮。")
            return self._save(uid, key, begin, now, 1, 0, i)
        if key == "snow" and op in ("roll", "throw"):
            if not near(pose, (-3, BASES[choice], 0), 8.2):
                return bad("先回到己方阵地。")
            if op == "roll":
                s["last"] = now
                return self._save(uid, key, begin, now, score, aux+1, choice)
            if not pick(i, 3):
                return bad("选择一个雪球方向。")
            s["last"] = now
            hit = int(i in (lane(now), lane(now - .4)))
            # Only opted-in, mutually visible players on the opposing side
            # can receive a hit. A lane index is public, a pose never is.
            recipients = []
            for peer, other in self.sessions.items():
                if (peer == uid or other["key"] != key or other["begin"] != begin or
                        not self.api.visible(peer, uid) or not self.api.visible(uid, peer)):
                    continue
                p = self.api.pose(peer)
                if not near(p, SQUARE, 19):
                    continue
                struck = (other["team"] != choice and
                          near(p, (LANES[i], BASES[1-choice], 0), 2.25))
                if struck:
                    hit = 2
                recipients.append((peer, struck))
            result = self._save(uid, key, begin, now, score+hit, aux, choice)
            result["hit"] = hit
            for peer, struck in recipients:
                self.api.emit(peer, "events", type="ball", team=choice, lane=i, hit=struck)
            return result
        return bad("暂时无法完成这项活动。")
