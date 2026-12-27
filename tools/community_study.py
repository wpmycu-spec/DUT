"""图书馆自习。所有线路共用座位，以房主时钟计算 25 分钟。"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
import secrets
import time

ROOMS = {"read": 36, "lingread": 46, "future": 36}
DURATION = 25 * 60
GRACE = 120
RISE_GRACE = 3
INVITE_LIFE = 180


def exam_term(when):
    local = datetime.fromtimestamp(when, tz=timezone(timedelta(hours=8)))
    return local.strftime("%Y%m") if local.month in (1, 7) and local.day <= 14 else ""


def fail(code, message):
    return {"ok": False, "code": code, "message": message}


def short(value):
    return value if isinstance(value, str) and 0 < len(value) <= 64 else ""


class Plugin:
    """Core serializes calls. An offline timer survives release of its seat."""

    def __init__(self, api):
        self.api = api
        self.sql = api.db.execute
        self.changed = False
        self.sent = {}
        self.standing = {}
        self.updated = time.time()
        self.sql("""CREATE TABLE IF NOT EXISTS study_active(
                    uid TEXT PRIMARY KEY, id TEXT UNIQUE NOT NULL,
                    room TEXT NOT NULL, seat INTEGER, start REAL NOT NULL,
                    due REAL NOT NULL, away REAL, UNIQUE(room,seat))""")
        self.sql("""CREATE TABLE IF NOT EXISTS study_completed(
                    id TEXT PRIMARY KEY, uid TEXT NOT NULL, due REAL NOT NULL)""")
        self.sql("CREATE INDEX IF NOT EXISTS study_by_reader ON study_completed(uid,due)")
        self.sql("""CREATE TABLE IF NOT EXISTS study_invites(
                    id TEXT PRIMARY KEY, session TEXT NOT NULL, reader TEXT NOT NULL,
                    expires REAL NOT NULL, UNIQUE(session,reader))""")
        self.sql("""CREATE TABLE IF NOT EXISTS study_exam_runs(
                    id TEXT PRIMARY KEY, term TEXT NOT NULL, finished INTEGER DEFAULT 0)""")
        self.sql("CREATE INDEX IF NOT EXISTS study_by_term ON study_exam_runs(term,finished)")
        self.sql("UPDATE study_active SET away=? WHERE seat IS NOT NULL AND away IS NULL", (time.time(),))

    def mine(self, uid):
        row = self.sql("SELECT id,room,seat,start,due FROM study_active WHERE uid=?", (uid,)).fetchone()
        return dict(row) if row else None

    def valid_pair(self, sender, reader):
        return (sender != reader and self.api.friends(sender, reader)
                and self.api.visible(sender, reader) and self.api.visible(reader, sender)
                and self.api.allowed(sender, reader))

    def pending(self, uid, now):
        return self.sql("""SELECT i.id,a.uid,a.room,a.seat FROM study_invites i
                         JOIN study_active a ON a.id=i.session
                         WHERE i.reader=? AND i.expires>? AND a.due>? AND a.seat IS NOT NULL
                         ORDER BY i.expires DESC LIMIT 6""", (uid, now, now))

    def state(self, uid):
        now = time.time()
        room = (self.api.pose(uid) or {}).get("room")
        busy = {key: [] for key in ROOMS}
        term = exam_term(now)
        total = self.sql("SELECT COUNT(*) FROM study_exam_runs WHERE term=? AND finished=1",
                         (term,)).fetchone()[0] if term else 0
        # A hidden, blocked or temporarily disconnected reader occupies a slot
        # without disclosing a name, countdown, coordinates or learning record.
        for row in self.sql("SELECT uid,room,seat FROM study_active WHERE seat IS NOT NULL AND due>? ORDER BY seat", (now,)):
            target = row["uid"]
            shown = uid == target
            if not shown and room == row["room"] and self.api.visible(uid, target):
                pose = self.api.pose(target) or {}
                shown = pose.get("room") == room and pose.get("studying", True)
            busy[row["room"]].append([row["seat"], target if shown else ""])
        return {
            "updated": self.updated, "mine": self.mine(uid), "busy": busy,
            "exam": {"term": term, "completed": total},
            "done": [row[0] for row in self.sql(
                "SELECT id FROM study_completed WHERE uid=? ORDER BY due LIMIT 8", (uid,))],
            "inbox": [dict(row) for row in self.pending(uid, now) if self.valid_pair(row["uid"], uid)],
        }

    def mark(self, uid):
        self.updated = time.time()
        self.api.refresh(uid)
        self.changed = True

    def act(self, uid, payload):
        now = time.time()
        op = payload.get("op")
        ticket = short(payload.get("id"))
        if op == "ack":
            # A local save containing this exact receipt must precede the ack.
            # Retrying an ack after a network hiccup is harmless.
            self.sql("DELETE FROM study_completed WHERE uid=? AND id=?", (uid, ticket))
            self.api.refresh(uid)
            return {"ok": True}
        if op == "reply":
            item = next((i for i in self.pending(uid, now) if i["id"] == ticket), None)
            if not item or not self.valid_pair(item["uid"], uid):
                return fail("gone", "邀请已过期，或好友已经离座。")
            self.sql("DELETE FROM study_invites WHERE id=? AND reader=?", (ticket, uid))
            self.api.refresh(uid)
            if payload.get("accept") is not True:
                return {"ok": True}
            # The recipient chooses an actual free chair and starts explicitly.
            return {"ok": True, "room": item["room"], "seat": item["seat"]}

        mine = self.mine(uid)
        if mine and mine["due"] <= now:
            return fail("due", "本轮自习已到时，正在领取学识点。")
        if op in ("start", "sit"):
            room, seat = short(payload.get("room")), payload.get("seat")
            if room not in ROOMS or type(seat) is not int or not 1 <= seat <= ROOMS[room]:
                return fail("bad", "座位编号无效，请重新选座。")
            if (self.api.pose(uid) or {}).get("room") != room:
                return fail("walk", "请先进入所选的阅览室。")
            if op == "sit" and (not mine or ticket != mine["id"]):
                return fail("gone", "这轮自习已结束。")
            if op == "start" and mine:
                if mine["room"] == room and mine["seat"] == seat:
                    return {"ok": True, "now": now, "mine": mine}
                return fail("active", "你已开启一轮自习，不能重复计时。")
            if self.sql("SELECT 1 FROM study_active WHERE room=? AND seat=? AND uid<>?",
                        (room, seat, uid)).fetchone():
                return fail("taken", "这把椅子刚被同学选走了，再挑一把吧。")
            if mine:
                self.sql("UPDATE study_active SET room=?,seat=?,away=NULL WHERE uid=?", (room, seat, uid))
            else:
                ticket = secrets.token_urlsafe(15)
                self.sql("INSERT INTO study_active VALUES (?,?,?,?,?,?,NULL)",
                         (uid, ticket, room, seat, now, now + DURATION))
                term = exam_term(now)
                if term and room == "read":
                    self.sql("INSERT INTO study_exam_runs(id,term) VALUES (?,?)", (ticket, term))
            self.standing.pop(uid, None)
            self.mark(uid)
            return {"ok": True, "now": now, "mine": self.mine(uid)}

        if not mine or ticket != mine["id"]:
            return fail("gone", "找不到这轮自习，请刷新座位表。")
        if op in ("stop", "rise"):
            if op == "rise":
                # A delayed release of the old chair can arrive after the
                # reader has already chosen a new seat for the same timer.
                if (payload.get("seat", mine["seat"]) != mine["seat"] or
                        payload.get("room", mine["room"]) != mine["room"]):
                    return {"ok": True, "now": now, "mine": mine}
                self.sql("UPDATE study_active SET seat=NULL,away=NULL WHERE uid=?", (uid,))
            else:
                self.sql("DELETE FROM study_active WHERE uid=?", (uid,))
                self.sql("DELETE FROM study_exam_runs WHERE id=?", (ticket,))
            self.sql("DELETE FROM study_invites WHERE session=?", (ticket,))
            self.standing.pop(uid, None)
            self.mark(uid)
            return {"ok": True, "now": now, "mine": self.mine(uid)}
        if op == "invite":
            peer = short(payload.get("target"))
            if not mine["seat"] or not peer or not self.valid_pair(uid, peer):
                return fail("private", "请在落座后邀请在线且愿意接收邀请的好友。")
            if self.sent.get(uid, 0) > now:
                return fail("slow", "邀请已寄出，请稍后再邀请。")
            if self.sql("SELECT 1 FROM study_invites WHERE session=? AND reader=? AND expires>?",
                        (ticket, peer, now)).fetchone():
                return fail("sent", "好友还没读到上一封邀请。")
            if self.sql("SELECT COUNT(*) FROM study_invites WHERE reader=? AND expires>?",
                        (peer, now)).fetchone()[0] >= 6:
                return fail("full", "好友的邀请箱已满，稍后再试。")
            self.sql("INSERT OR REPLACE INTO study_invites VALUES (?,?,?,?)",
                     (secrets.token_urlsafe(12), ticket, peer, min(now + INVITE_LIFE, mine["due"])))
            self.sent[uid] = now + 5
            self.api.emit(peer, "study", type="invite")
            self.api.refresh(peer)
            return {"ok": True}
        return fail("bad", "不支持的自习操作。")

    def leave(self, uid):
        self.standing.pop(uid, None)
        self.sql("UPDATE study_active SET away=? WHERE uid=? AND seat IS NOT NULL AND away IS NULL",
                 (time.time(), uid))

    def tick(self, now):
        # Never depend on an animation frame, a browser alarm or a client clock.
        # Persist the receipt before deleting the active timer so a host restart
        # in between can replay this transition without paying a second time.
        due = list(self.sql("SELECT uid,id,due FROM study_active WHERE due<=?", (now,)))
        for row in due:
            self.sql("INSERT OR IGNORE INTO study_completed VALUES (?,?,?)",
                     (row["id"], row["uid"], row["due"]))
            self.sql("UPDATE study_exam_runs SET finished=1 WHERE id=?", (row["id"],))
            self.sql("DELETE FROM study_active WHERE uid=?", (row["uid"],))
            self.standing.pop(row["uid"], None)
            self.api.emit(row["uid"], "study", type="complete")
            self.changed = True
        # Seats last for two minutes after a disconnect. For a connected
        # reader who got up, use their latest pose as a fallback if the
        # browser throttled the 3-second "rise" message in a background tab.
        # A stationary reader does not have to keep moving to keep their seat.
        seated = list(self.sql("SELECT uid,room,away FROM study_active WHERE seat IS NOT NULL"))
        for row in seated:
            uid = row["uid"]
            pose = self.api.pose(uid)
            if row["away"] is not None:
                if now < row["away"] + GRACE:
                    if pose:
                        self.sql("UPDATE study_active SET away=NULL WHERE uid=?", (uid,))
                    continue
            elif not pose or pose.get("room") == row["room"] and pose.get("studying", True):
                self.standing.pop(uid, None)
                continue
            elif now < self.standing.setdefault(uid, now + RISE_GRACE):
                continue
            self.sql("UPDATE study_active SET seat=NULL,away=NULL WHERE uid=?", (uid,))
            self.standing.pop(uid, None)
            self.changed = True
        expired = self.sql("""DELETE FROM study_invites WHERE expires<=? OR
                            session NOT IN (SELECT id FROM study_active WHERE seat IS NOT NULL)""", (now,))
        if self.changed or expired.rowcount:
            self.updated = time.time()
            self.api.refresh()
            self.changed = False
        if self.sent:
            self.sent = {uid: deadline for uid, deadline in self.sent.items() if deadline > now}
