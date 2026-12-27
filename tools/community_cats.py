"""Room-wide campus cats. The server owns sightings, daily care and elections.

The room's sqlite connection and lock are shared with the other community
plugins. No chat, player coordinates, private nicknames or profile names are
saved here. Only anonymous account keys are used to deduplicate actions.
"""
from __future__ import annotations

import math
import re
import time
import unicodedata

# cat index: (home x, home z, foot elevation, three starter names)
# Coordinates are the generated catSpots in the walking build. The small area
# check allows for a resident's own wandering and a late position snapshot.
RESIDENTS = {
    24: (-363.212, -93.408, 11.923, ("七喜", "银杏酥", "三月")),
    25: (-333.0, -227.5, 4.65, ("小涟漪", "水花", "舟舟")),
    26: (-871.0, -449.0, 15.15, ("书签", "知知", "逗号")),
    27: (-487.0, -287.0, 8.78, ("饭票", "桂花糕", "大勺")),
}
DAILY = {"pet": 1, "water": 2, "play": 4, "tidy": 8}
LEVELS = (1, 4, 9, 18, 36, 72)
POLL_SECONDS = 300
NOTICE_SECONDS = 600
CANDIDATES = 7
DELAY = 2.1


def _day(now):
    """Day number in Dalian, independent of the host machine's timezone."""
    return int((now + 8 * 3600) // 86400)


def _clean(value):
    if not isinstance(value, str) or len(value) > 24:
        return ""
    value = unicodedata.normalize("NFKC", value).strip()
    if not re.fullmatch(r"[一-鿿A-Za-z]{2,6}", value):
        return ""
    if any(w in value.lower() for w in ("官方", "管理员", "系统", "客服", "微信", "加群", "admin", "http", "www")):
        return ""
    return value


def _error(message):
    return {"ok": False, "message": message}


class Plugin:
    def __init__(self, api):
        self.api, self.db = api, api.db
        self._pending = False
        self._last_refresh = 0
        self._next_due = float("inf")
        for schema in (
            """cats_home(
                cat INTEGER PRIMARY KEY, seen INTEGER NOT NULL DEFAULT 0,
                marked INTEGER NOT NULL DEFAULT 0, name TEXT NOT NULL DEFAULT '',
                deadline INTEGER NOT NULL DEFAULT 0, score INTEGER NOT NULL DEFAULT 0,
                helpers INTEGER NOT NULL DEFAULT 0, rev INTEGER NOT NULL DEFAULT 0
            )""",
            """cats_care(
                cat INTEGER NOT NULL, uid TEXT NOT NULL, day INTEGER NOT NULL,
                mask INTEGER NOT NULL, total INTEGER NOT NULL,
                PRIMARY KEY(cat, uid)
            )""",
            """cats_days(
                cat INTEGER NOT NULL, day INTEGER NOT NULL, score INTEGER NOT NULL,
                helpers INTEGER NOT NULL, mask INTEGER NOT NULL,
                PRIMARY KEY(cat, day)
            )""",
            """cats_milestones(
                cat INTEGER NOT NULL, score INTEGER NOT NULL, stamp INTEGER NOT NULL,
                PRIMARY KEY(cat, score)
            )""",
            """cats_options(
                seq INTEGER PRIMARY KEY, cat INTEGER NOT NULL, uid TEXT,
                name TEXT NOT NULL COLLATE NOCASE, tally INTEGER NOT NULL DEFAULT 0,
                UNIQUE(cat, name), UNIQUE(cat, uid)
            )""",
            """cats_ballot(
                cat INTEGER NOT NULL, uid TEXT NOT NULL, seq INTEGER NOT NULL,
                PRIMARY KEY(cat, uid)
            )""",
        ):
            self.db.execute("CREATE TABLE IF NOT EXISTS " + schema)
        if "rev" not in {r[1] for r in self.db.execute("PRAGMA table_info(cats_home)")}:
            self.db.execute("ALTER TABLE cats_home ADD COLUMN rev INTEGER NOT NULL DEFAULT 0")
        for cat, (*_, seeds) in RESIDENTS.items():
            self.db.execute("INSERT OR IGNORE INTO cats_home(cat) VALUES(?)", (cat,))
            for seed in seeds:
                self.db.execute("INSERT OR IGNORE INTO cats_options(cat,name) VALUES(?,?)", (cat, seed))
        self._schedule()

    def _schedule(self):
        row = self.db.execute("""SELECT MIN(deadline) FROM cats_home
                                  WHERE deadline>0 AND name=''""").fetchone()
        self._next_due = row[0] if row[0] else float("inf")

    def _near(self, uid, cat):
        p = self.api.pose(uid)
        if not p or p.get("room"):
            return False
        xyz = [p.get(c) for c in ("x", "z", "y")]
        if not all(type(v) in (int, float) and abs(v) <= 10000 and math.isfinite(v) for v in xyz):
            return False
        x, z, y = xyz
        u, v, h, _ = RESIDENTS[cat]
        return (x - u)**2 + (z - v)**2 <= 7.2**2 and abs(y - h) <= 3.15

    def _refresh(self, uid=None):
        # A room with a lot of votes still broadcasts just once per interval.
        # The actor gets an immediate refresh as well as the return snapshot.
        self._pending = True
        if uid is not None:
            self.api.refresh(uid)

    def _announce(self, kind, cat):
        # Only a cat index is transmitted. A sighting is a service announcement
        # at the animal's usual habitat and never reveals the sender's identity.
        for target in self.api.online():
            self.api.emit(target, "cats", type=kind, cat=cat)

    def tick(self, now):
        if now >= self._next_due:
            rows = self.db.execute("""SELECT cat FROM cats_home
                WHERE name='' AND deadline>0 AND deadline<=?""", (int(now),)).fetchall()
            for row in rows:
                cat = row[0]
                winner = self.db.execute("""SELECT name FROM cats_options
                    WHERE cat=? AND tally>0 ORDER BY tally DESC,seq LIMIT 1""", (cat,)).fetchone()
                if winner:
                    self.db.execute("UPDATE cats_home SET name=?,rev=rev+1 WHERE cat=? AND name=''", (winner[0], cat))
                    if cat in RESIDENTS:
                        self._announce("named", cat)
                else:
                    self.db.execute("UPDATE cats_home SET deadline=0 WHERE cat=?", (cat,))
                self._refresh()
            self._schedule()
        if self._pending and now - self._last_refresh >= DELAY:
            self.api.refresh()
            self._last_refresh = now
            self._pending = False

    def _row(self, uid, cat, now):
        row = self.db.execute("""SELECT c.*,a.day,a.mask,a.total,b.seq AS vote
            FROM cats_home c LEFT JOIN cats_care a ON c.cat=a.cat AND a.uid=?
            LEFT JOIN cats_ballot b ON c.cat=b.cat AND b.uid=? WHERE c.cat=?""",
            (uid, uid, cat)).fetchone()
        options = self.db.execute("SELECT seq,name,uid,tally FROM cats_options WHERE cat=? ORDER BY seq",
                                  (cat,)).fetchall()
        milestones = self.db.execute("SELECT stamp FROM cats_milestones WHERE cat=? ORDER BY score",
                                     (cat,)).fetchall()
        return {
            "id": cat, "rev": row["rev"], "seen": row["seen"], "marked": row["marked"], "name": row["name"],
            "score": row["score"], "helpers": row["helpers"], "deadline": row["deadline"],
            "today": row["mask"] if row["day"] == _day(now) else 0, "mine": row["total"] or 0,
            "levels": [m[0] for m in milestones], "poll": [[o["name"], o["tally"]] for o in options],
            "vote": next((o["name"] for o in options if o["seq"] == row["vote"]), ""),
            "proposal": next((o["name"] for o in options if o["uid"] == uid), "")
        }

    def state(self, uid):
        now = int(time.time())
        return {"time": now, "rows": [self._row(uid, cat, now) for cat in RESIDENTS]}

    def _care(self, uid, cat, now, bit, old):
        day = _day(now)
        previous = self.db.execute("SELECT day,mask FROM cats_care WHERE cat=? AND uid=?",
                                   (cat, uid)).fetchone()
        first_today = not previous or previous[0] != day
        if not first_today and previous[1] & bit:
            return _error("今天已经做过这件事了，明天再来吧。")
        mask = bit if first_today else previous[1] | bit
        self.db.execute("""INSERT INTO cats_care(cat,uid,day,mask,total) VALUES(?,?,?,?,1)
            ON CONFLICT(cat,uid) DO UPDATE SET day=excluded.day,mask=excluded.mask,total=total+1""",
            (cat, uid, day, mask))
        self.db.execute("""INSERT INTO cats_days(cat,day,score,helpers,mask) VALUES(?,?,1,?,?)
            ON CONFLICT(cat,day) DO UPDATE SET score=score+1,helpers=helpers+excluded.helpers,
            mask=mask | excluded.mask""", (cat, day, int(first_today), bit))
        score = old["score"] + 1
        self.db.execute("""UPDATE cats_home SET score=?,helpers=helpers+?,
            seen=CASE WHEN seen=0 THEN ? ELSE seen END WHERE cat=?""",
            (score, int(not previous), now, cat))
        if score in LEVELS:
            self.db.execute("INSERT INTO cats_milestones(cat,score,stamp) VALUES(?,?,?)", (cat, score, now))
        return None

    def _vote(self, uid, cat, now, payload, old):
        if not old["seen"]:
            return _error("还没有同学遇见它。等第一张发现卡吧。")
        if old["name"] or (old["deadline"] and now >= old["deadline"]):
            return _error("这一轮投票已经结束。")
        choice = _clean(payload.get("name"))
        if not choice:
            return _error("取一个 2 到 6 个汉字或字母组成的名字吧。")
        opt = self.db.execute("SELECT seq FROM cats_options WHERE cat=? AND name=?", (cat, choice)).fetchone()
        if not opt:
            if payload["op"] != "nominate":
                return _error("请从候选名里选择。")
            if self.db.execute("SELECT 1 FROM cats_options WHERE cat=? AND uid=?", (cat, uid)).fetchone():
                return _error("你已经提过名了，还可以改投其他名字。")
            if self.db.execute("SELECT COUNT(*) FROM cats_options WHERE cat=?", (cat,)).fetchone()[0] >= CANDIDATES:
                return _error("候选名已满，选一个你喜欢的吧。")
            seq = self.db.execute("INSERT INTO cats_options(cat,uid,name) VALUES(?,?,?)",
                                  (cat, uid, choice)).lastrowid
        else:
            seq = opt[0]
        prev = self.db.execute("SELECT seq FROM cats_ballot WHERE cat=? AND uid=?", (cat, uid)).fetchone()
        if prev and prev[0] == seq:
            return _error("这一票已经记好了。")
        if prev:
            self.db.execute("UPDATE cats_options SET tally=tally-1 WHERE seq=?", (prev[0],))
        self.db.execute("UPDATE cats_options SET tally=tally+1 WHERE seq=?", (seq,))
        self.db.execute("INSERT OR REPLACE INTO cats_ballot(cat,uid,seq) VALUES(?,?,?)", (cat, uid, seq))
        if not old["deadline"]:
            deadline = now + POLL_SECONDS
            self.db.execute("UPDATE cats_home SET deadline=? WHERE cat=?", (deadline, cat))
            self._next_due = min(self._next_due, deadline)
        return None

    def act(self, uid, payload):
        if not isinstance(payload, dict):
            return _error("没有收到猫咪的消息。")
        op, cat = payload.get("op"), payload.get("cat")
        if type(cat) is not int or cat not in RESIDENTS:
            return _error("这只猫不在共养名单里。")
        now = int(time.time())
        if op == "history":
            before = payload.get("before", _day(now) + 1)
            if type(before) is not int or not 0 < before < 10000000:
                return _error("日记页码无效。")
            days = self.db.execute("""SELECT day,score,helpers,mask FROM cats_days
                WHERE cat=? AND day<? ORDER BY day DESC LIMIT 9""", (cat, before)).fetchall()
            return {"ok": True, "days": [list(r) for r in days[:8]], "more": len(days) > 8}
        old = self.db.execute("SELECT * FROM cats_home WHERE cat=?", (cat,)).fetchone()
        if op in ("care", "sighting"):
            if not self._near(uid, cat):
                return _error("请先走到它身边。刚传送过来时，稍等一步再试。")
            if op == "sighting":
                if old["marked"] and now < old["marked"] + NOTICE_SECONDS:
                    return _error("地图上已有这只猫的位置，过一会儿再提醒大家。")
                self.db.execute("""UPDATE cats_home SET marked=?,
                    seen=CASE WHEN seen=0 THEN ? ELSE seen END WHERE cat=?""", (now, now, cat))
                self._announce("sighting", cat)
            else:
                action = payload.get("kind")
                if not isinstance(action, str) or action not in DAILY:
                    return _error("请选择一种照料方式。")
                error = self._care(uid, cat, now, DAILY[action], old)
                if error:
                    return error
        elif op in ("nominate", "vote"):
            error = self._vote(uid, cat, now, payload, old)
            if error:
                return error
        else:
            return _error("未知的猫咪活动。")
        self.db.execute("UPDATE cats_home SET rev=rev+1 WHERE cat=?", (cat,))
        self._refresh(uid)
        return {"ok": True, "time": now, "row": self._row(uid, cat, now)}
