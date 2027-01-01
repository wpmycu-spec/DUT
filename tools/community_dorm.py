"""A persistent four-resident room for the optional Python community host.

Only a server-issued account can own a bed. The short code locates an application,
never a room-presence credential. All writes in act() run inside Community's
serialized transaction. No direct messages, client credentials, photo pixels or
real-world dormitory numbers are stored by this module.
"""

from __future__ import annotations

import json
import secrets
import time

# Prices match src/roommates.js. All money and ownership checks are server-side.
ITEMS = {
    "duvet": dict(lake=0, pine=0, apricot=0, iris=0, snow=18, berry=26),
    "poster": dict(ginkgo=0, bridge=0, cat=0, statics=0, night=16, brick=18),
    "lamp": dict(amber=0, mint=16, peach=16, gold=22),
    "chair": dict(oak=0, fern=32, bay=32, cloud=38),
    "gift": dict(cup=0, plant=8, ginger=20, tuxedo=20, globe=22),
    "frame": dict(sky=0, tree=0, portrait=12, winter=12),
    "mat": dict(wood=0, cream=6, blue=9, ink=9),
    "rug": dict(tile=0, reed=25, indigo=35, garden=40),
    "curtain": dict(mist=0, wave=26, tea=26, jade=32),
    "lighting": dict(daylight=0, evening=20, moon=28),
}
COMMON = ("rug", "curtain", "lighting")
ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"
INVITE_TIME, VISIT_TIME, GRACE = 600, 3600, 30
ALLOWANCE, DAILY = 120, 12
MAX_VISITORS = 4


def text(value):
    return value if isinstance(value, str) and 0 < len(value) <= 64 else ""


def valid_slot(value, auto=False):
    return type(value) is int and (-1 if auto else 0) <= value < 4


def fail(message):
    return {"ok": False, "message": message}


def day(now):
    return int((now + 8 * 3600) // 86400)


class Plugin:
    def __init__(self, api):
        self.api = api
        self.lookups = {}
        self.run = api.db.execute
        for schema in (
            """dorm_room(
               rid TEXT PRIMARY KEY, code TEXT UNIQUE NOT NULL, created INTEGER NOT NULL,
               decor TEXT NOT NULL DEFAULT '{}', revision INTEGER NOT NULL DEFAULT 0,
               reunions INTEGER NOT NULL DEFAULT 0, last_reunion INTEGER NOT NULL DEFAULT 0)""",
            """dorm_member(
               uid TEXT PRIMARY KEY, rid TEXT NOT NULL REFERENCES dorm_room(rid),
               slot INTEGER NOT NULL CHECK(slot BETWEEN 0 AND 3), joined INTEGER NOT NULL,
               decor TEXT NOT NULL DEFAULT '{}', UNIQUE(rid,slot))""",
            """dorm_wallet(uid TEXT PRIMARY KEY, balance INTEGER NOT NULL CHECK(balance>=0),
               claimed INTEGER NOT NULL DEFAULT -1)""",
            """dorm_owned(owner TEXT NOT NULL, kind TEXT NOT NULL, item TEXT NOT NULL,
               PRIMARY KEY(owner,kind,item))""",
            """dorm_request(ticket TEXT PRIMARY KEY, kind TEXT NOT NULL, rid TEXT NOT NULL,
               sender TEXT NOT NULL, recipient TEXT NOT NULL, slot INTEGER NOT NULL,
               expires INTEGER NOT NULL, UNIQUE(sender,recipient,rid,kind))""",
            """dorm_pass(uid TEXT PRIMARY KEY, rid TEXT NOT NULL, host TEXT NOT NULL, token TEXT NOT NULL UNIQUE,
               expires INTEGER NOT NULL, away INTEGER NOT NULL DEFAULT 0)""",
            """dorm_active(uid TEXT PRIMARY KEY,rid TEXT NOT NULL, seat INTEGER,
               away INTEGER NOT NULL DEFAULT 0, entered INTEGER NOT NULL, UNIQUE(rid,seat))""",
            """dorm_turned(uid TEXT PRIMARY KEY REFERENCES dorm_active(uid) ON DELETE CASCADE)""",
        ):
            self.run("CREATE TABLE IF NOT EXISTS " + schema)
        for name, target in (
            ("request_recipient", "dorm_request(recipient)"),
            ("request_expiry", "dorm_request(expires)"),
            ("pass_room", "dorm_pass(rid)"),
        ):
            self.run("CREATE INDEX IF NOT EXISTS dorm_" + name + " ON " + target)
        # A host restart preserves bedrooms and purchases but not live access
        # grants, outstanding consent requests or occupied chairs.
        for table in ("dorm_turned", "dorm_active", "dorm_pass", "dorm_request"):
            self.run("DELETE FROM " + table)

    def one(self, query, *params):
        return self.run(query, params).fetchone()

    def member(self, uid):
        return self.one("SELECT rid,slot FROM dorm_member WHERE uid=?", uid)

    def members(self, rid):
        return self.run("SELECT * FROM dorm_member WHERE rid=? ORDER BY slot", (rid,)).fetchall()

    def affected(self, rid):
        return [row[0] for row in self.run(
            "SELECT uid FROM dorm_member WHERE rid=? UNION SELECT uid FROM dorm_pass WHERE rid=?",
            (rid, rid))]

    def changed(self, rid):
        if rid:
            users = self.affected(rid)
            if users:
                self.api.refresh(*users)

    def event(self, uid, message, kind="notice"):
        self.api.emit(uid, "dorm", type=kind, message=message)
        self.api.refresh(uid)

    def code(self):
        while True:
            candidate = "".join(secrets.choice(ALPHABET) for _ in range(8))
            if not self.one("SELECT 1 FROM dorm_room WHERE code=?", candidate):
                return candidate

    def active(self, uid):
        return self.one("SELECT rid,seat,away FROM dorm_active WHERE uid=?", uid)

    def permitted(self, uid, rid):
        residents = self.members(rid)
        return bool(residents) and all(not self.api.blocked(uid, r["uid"]) for r in residents)

    def grant(self, uid, now):
        row = self.one("SELECT * FROM dorm_pass WHERE uid=? AND expires>? AND (away=0 OR away>?)",
                       uid, now, now - GRACE)
        if not row or not self.permitted(uid, row["rid"]):
            return None
        host = self.member(row["host"])
        return row if host and host["rid"] == row["rid"] else None

    def scope(self, uid):
        """The admission grant is necessary but not sufficient: enter is explicit."""
        now = int(time.time())
        row = self.active(uid)
        if not row or row["away"] and row["away"] + GRACE <= now:
            return ""
        own = self.member(uid)
        if own and own["rid"] == row["rid"]:
            return row["rid"]
        grant = self.grant(uid, now)
        return row["rid"] if grant and grant["rid"] == row["rid"] else ""

    def meeting_routes(self, uid):
        """Only active occupants of the viewer's home or current visitor pass."""
        routes = {}
        for kind, permit in (("home", self.member(uid)), ("visit", self.grant(uid, int(time.time())))):
            if not permit:
                continue
            rid = permit["rid"]
            for row in self.run("SELECT uid FROM dorm_active WHERE rid=? AND uid<>?", (rid, uid)):
                # A departed or expired visitor can still have an active row
                # until the next tick. Never use the shared scene ID as proof.
                if self.scope(row["uid"]) == rid:
                    routes[row["uid"]] = kind
        return routes

    def leave(self, uid):
        now = int(time.time())
        self.run("UPDATE dorm_active SET away=? WHERE uid=?", (now, uid))
        self.run("UPDATE dorm_pass SET away=? WHERE uid=?", (now, uid))

    def tick(self, now):
        now = int(now)
        gone = self.run("SELECT sender,recipient FROM dorm_request WHERE expires<=?", (now,)).fetchall()
        if gone:
            self.run("DELETE FROM dorm_request WHERE expires<=?", (now,))
            self.api.refresh(*(u for req in gone for u in req))
        self.lookups = {u: v for u, v in self.lookups.items() if v[0] + 60 > now}
        online = set(self.api.online())
        for row in self.run("SELECT uid,rid,away FROM dorm_pass").fetchall():
            uid = row["uid"]
            if not self.grant(uid, now):
                self.revoke(uid, "串寝许可已结束，欢迎下次再来。")
            elif row["away"] and uid in online:
                self.run("UPDATE dorm_pass SET away=0 WHERE uid=?", (uid,))
        for row in self.run("SELECT * FROM dorm_active").fetchall():
            uid = row["uid"]
            if not row["away"]:
                if row["entered"] + GRACE > now or (self.api.pose(uid) or {}).get("room") == "dorm":
                    continue
                self.run("DELETE FROM dorm_active WHERE uid=?", (uid,))
                self.changed(row["rid"])
            elif row["away"] + GRACE <= now:
                self.run("DELETE FROM dorm_active WHERE uid=?", (uid,))
                self.changed(row["rid"])
            elif uid in online:
                self.run("UPDATE dorm_active SET away=0,entered=? WHERE uid=?", (now, uid))

    def who(self, viewer, other):
        if viewer != other and not self.api.visible(viewer, other):
            return {}
        profile = self.api.profile(other)
        return {"id": other, "name": str((profile or {}).get("name", "同学"))[:16]}

    def snapshot(self, viewer, rid, home):
        room = self.one("SELECT * FROM dorm_room WHERE rid=?", rid)
        if not room:
            return None
        people = []
        for row in self.members(rid):
            uid = row["uid"]
            card = self.who(viewer, uid)
            people.append(dict(slot=row["slot"], joined=row["joined"], decor=json.loads(row["decor"]), **card))
        # Publish the orientations of visible, consenting occupants only.
        # A hidden or offline resident leaves no indication of their presence.
        seats, turned = [], []
        for person in self.run("""SELECT a.uid,a.seat,t.uid IS NOT NULL AS turned
                                  FROM dorm_active AS a LEFT JOIN dorm_turned AS t ON a.uid=t.uid
                                  WHERE a.rid=? AND a.seat IS NOT NULL ORDER BY a.seat""", (rid,)):
            if person["uid"] != viewer and not self.api.visible(viewer, person["uid"]):
                continue
            seats.append(person["seat"])
            if person["turned"]:
                turned.append(person["seat"])
        result = dict(created=room["created"], revision=room["revision"], members=people, turned=turned,
                      decor=json.loads(room["decor"]), seats=seats, reunions=room["reunions"],
                      lastReunion=room["last_reunion"])
        if home:
            result["code"] = room["code"]
            # A visitor can be removed even if currently hidden, without
            # disclosing that visitor's account, position, or profile.
            result["guests"] = [
                dict(expires=r["expires"], ticket=r["ticket"], **self.who(viewer, r["uid"]))
                for r in self.run("SELECT uid,expires,token AS ticket FROM dorm_pass WHERE rid=? ORDER BY expires", (rid,))
            ]
        return result

    def owned(self, owner):
        return [r["kind"] + "." + r["item"] for r in self.run(
            "SELECT kind,item FROM dorm_owned WHERE owner=? ORDER BY kind,item", (owner,))]

    def state(self, uid):
        now = int(time.time())
        mine, guest, active = self.member(uid), self.grant(uid, now), self.active(uid)
        where = self.scope(uid) if active else ""
        home = mine["rid"] if mine else None
        visiting = bool(guest and guest["rid"] == where)
        wallet = self.one("SELECT * FROM dorm_wallet WHERE uid=?", uid)
        inbox, sent = [], []
        for r in self.run("SELECT * FROM dorm_request WHERE (recipient=? OR sender=?) AND expires>? ORDER BY expires",
                          (uid, uid, now)):
            recipient = r["recipient"] == uid
            other = r["sender"] if recipient else r["recipient"]
            if not self.api.allowed(r["sender"], r["recipient"]):
                continue
            # The request locator and requesting slot are safe to disclose to
            # the two parties. Neither the short code nor a private position is.
            item = dict(ticket=r["ticket"], slot=r["slot"], kind=r["kind"], expires=r["expires"],
                        **self.who(uid, other))
            (inbox if recipient else sent).append(item)
        return {
            "home": self.snapshot(uid, home, True) if mine else None,
            "slot": mine["slot"] if mine else -1,
            "visit": self.snapshot(uid, where, False) if visiting else None,
            "passUntil": guest["expires"] if guest else 0,
            "active": ("visit" if visiting else "home") if where else "",
            "seat": active["seat"] if where and active["seat"] is not None else -1,
            "inbox": inbox, "sent": sent,
            "owned": self.owned(uid) + (self.owned(home) if home else []),
            "balance": wallet["balance"] if wallet else ALLOWANCE,
            "claimable": bool(mine and (not wallet or wallet["claimed"] < day(now))),
        }

    def revoke(self, uid, message):
        row = self.one("SELECT rid FROM dorm_pass WHERE uid=?", uid)
        if not row:
            return
        rid = row["rid"]
        self.run("DELETE FROM dorm_pass WHERE uid=?", (uid,))
        removed = self.run("DELETE FROM dorm_active WHERE uid=? AND rid=?", (uid, rid))
        self.event(uid, message, "forbidden" if removed.rowcount else "notice")
        self.changed(rid)

    def grant_pass(self, guest, host, rid, now):
        if self.one("SELECT 1 FROM dorm_pass WHERE uid=? AND expires>?", guest, now):
            return fail("你已有串寝许可，请先结束上一次访问。")
        if self.one("SELECT COUNT(*) FROM dorm_pass WHERE rid=? AND expires>?", rid, now)[0] >= MAX_VISITORS:
            return fail("这间寝室的四个串寝名额都已使用。")
        if not self.permitted(guest, rid):
            return fail("暂时无法进入这间寝室。")
        self.run("INSERT OR REPLACE INTO dorm_pass(uid,rid,host,expires,token) VALUES (?,?,?,?,?)",
                 (guest, rid, host, now + VISIT_TIME, secrets.token_urlsafe(11)))
        self.changed(rid)
        self.event(guest, "串寝许可已生效，一小时内可以进门。", "approved")
        return {"ok": True, "message": "已同意串寝，许可一小时有效。"}

    def register(self, uid, rid, slot, now):
        if self.member(uid) or not valid_slot(slot, auto=True) or not self.permitted(uid, rid) and self.members(rid):
            return fail("暂时无法入住这间寝室。")
        occupied = {m["slot"] for m in self.members(rid)}
        if slot == -1:
            slot = next((i for i in range(4) if i not in occupied), -1)
        if slot in occupied or slot < 0:
            return fail("床位已有人入住，请换一个床位再申请。")
        self.run("INSERT INTO dorm_member(uid,rid,slot,joined) VALUES (?,?,?,?)", (uid, rid, slot, now))
        self.run("INSERT OR IGNORE INTO dorm_wallet(uid,balance) VALUES (?,?)", (uid, ALLOWANCE))
        self.run("UPDATE dorm_room SET revision=revision+1 WHERE rid=?", (rid,))
        pending = [r[0] for r in self.run(
            "SELECT recipient FROM dorm_request WHERE sender=? AND kind='join'", (uid,))]
        self.run("DELETE FROM dorm_request WHERE sender=? AND kind='join'", (uid,))
        self.api.refresh(uid, *pending)
        self.run("DELETE FROM dorm_request WHERE rid=? AND (sender=? OR recipient=?)", (rid, uid, uid))
        self.changed(rid)
        return {"ok": True, "message": "入住成功，已保留 " + str(slot + 1) + " 号床。"}

    def request(self, uid, own, data, now):
        kind = text(data.get("kind"))
        slot = data.get("slot", -1)
        if kind not in ("join", "visit", "invite") or not valid_slot(slot, auto=True):
            return fail("请选择入住或串寝。")
        if kind == "join" and own:
            return fail("每位同学只能住一间寝室。")
        if kind == "invite":
            if not own:
                return fail("入住后才可邀请同学串寝。")
            rid = own["rid"]
            target = text(data.get("target"))
            if not self.api.allowed(uid, target) or not self.permitted(target, rid):
                return fail("这位同学暂时收不到邀请。")
            if any(r["uid"] == target for r in self.members(rid)):
                return fail("这位同学已是你的室友。")
        else:
            code = text(data.get("code")).upper().replace("-", "").strip()
            room = self.one("SELECT rid FROM dorm_room WHERE code=?", code)
            if not room or not self.permitted(uid, room["rid"]):
                return fail("请核对寝室码，并确认室友可以接收申请。")
            rid = room["rid"]
            if own and own["rid"] == rid:
                return fail("这是你自己的寝室，可以直接回寝。")
            target = next((m["uid"] for m in self.members(rid) if self.api.allowed(uid, m["uid"])), "")
            if not target:
                return fail("请让一位室友上线并允许接收邀请。")
            if kind == "join":
                if self.one("SELECT 1 FROM dorm_pass WHERE uid=? AND rid=?", uid, rid):
                    return fail("请先结束串寝，再申请成为室友。")
                occupants = self.members(rid)
                if len(occupants) >= 4 or any(slot == r["slot"] for r in occupants):
                    return fail("该床位已有人入住，换个空位试试。")
                if self.one("SELECT 1 FROM dorm_request WHERE sender=? AND kind='join' AND expires>?", uid, now):
                    return fail("已有入住申请，请等待答复或先撤回。")
        if self.one("SELECT COUNT(*) FROM dorm_request WHERE recipient=? AND expires>?", target, now)[0] >= 6:
            return fail("对方收件夹已满，稍后再试。")
        if self.one("SELECT COUNT(*) FROM dorm_request WHERE sender=? AND expires>?", uid, now)[0] >= 4:
            return fail("请先处理之前的申请。")
        if self.one("SELECT 1 FROM dorm_request WHERE sender=? AND recipient=? AND rid=? AND kind=? AND expires>?",
                    uid, target, rid, kind, now):
            return fail("申请已经送达，请等待答复。")
        self.run("""INSERT OR REPLACE INTO dorm_request(ticket,kind,rid,sender,recipient,slot,expires)
                 VALUES (?,?,?,?,?,?,?)""",
                 (secrets.token_urlsafe(12), kind, rid, uid, target, slot if kind == "join" else -1,
                  now + INVITE_TIME))
        self.event(target, {"join": "有同学申请成为室友。", "visit": "有同学申请串寝。",
                            "invite": "有同学邀你去串寝。"}[kind], "request")
        return {"ok": True, "message": "已送达，十分钟内可答复。"}

    def respond(self, uid, data, now):
        ticket = text(data.get("ticket"))
        req = self.one("SELECT * FROM dorm_request WHERE ticket=? AND expires>?", ticket, now)
        if not req or uid not in (req["sender"], req["recipient"]):
            return fail("这条申请已过期或被撤回。")
        sender, recipient, rid = req["sender"], req["recipient"], req["rid"]
        is_receiver = uid == recipient
        if type(data.get("accept")) is not bool or not is_receiver and data["accept"]:
            return fail("请由收件人决定是否接受。")
        self.run("DELETE FROM dorm_request WHERE ticket=?", (ticket,))
        self.api.refresh(sender, recipient)
        if not data["accept"]:
            if is_receiver and self.api.allowed(sender, recipient):
                self.event(sender, "寝室申请未获同意。")
            return {"ok": True, "message": "已婉拒。" if is_receiver else "已撤回。"}
        if not self.api.allowed(sender, recipient):
            return fail("请双方都上线并允许接收邀请。")
        guest, host = (recipient, sender) if req["kind"] == "invite" else (sender, recipient)
        room = self.member(host)
        if not room or room["rid"] != rid or not self.permitted(guest, rid):
            return fail("这条申请暂时无法处理。")
        if req["kind"] == "join":
            if self.one("SELECT 1 FROM dorm_pass WHERE uid=? AND rid=?", guest, rid):
                return fail("请对方先结束串寝。")
            result = self.register(guest, rid, req["slot"], now)
            if result["ok"]:
                self.event(guest, result["message"], "approved")
                result["message"] = "新室友已入住。"
            return result
        if self.member(guest) and self.member(guest)["rid"] == rid:
            return fail("这位同学已经入住。")
        return self.grant_pass(guest, host, rid, now)

    def decorate(self, uid, own, data):
        if not own:
            return fail("入住后才能装修。")
        key, item = text(data.get("key")), text(data.get("item"))
        if key not in ITEMS or item not in ITEMS[key]:
            return fail("这件家具不在目录中。")
        active = self.active(uid)
        if active and active["rid"] != own["rid"]:
            return fail("串寝时请把布置留给主人。")
        rid = own["rid"]
        room = self.one("SELECT revision,decor FROM dorm_room WHERE rid=?", rid)
        revision = data.get("revision")
        if type(revision) is not int or revision != room["revision"]:
            return fail("寝室布置刚有变化，请查看新布置后再确认。")
        shared = key in COMMON
        owner = rid if shared else uid
        cost = ITEMS[key][item]
        bought = False
        if cost and not self.one("SELECT 1 FROM dorm_owned WHERE owner=? AND kind=? AND item=?", owner, key, item):
            if data.get("buy") is not True:
                return fail("请先确认购买。")
            bill = self.run("UPDATE dorm_wallet SET balance=balance-? WHERE uid=? AND balance>=?",
                            (cost, uid, cost))
            if not bill.rowcount:
                return fail("寝室券不足，明天再来签到吧。")
            self.run("INSERT INTO dorm_owned(owner,kind,item) VALUES (?,?,?)", (owner, key, item))
            bought = True
        if shared:
            decor = json.loads(room["decor"])
            decor[key] = item
            self.run("UPDATE dorm_room SET decor=? WHERE rid=?", (json.dumps(decor), rid))
        else:
            decor = json.loads(self.one("SELECT decor FROM dorm_member WHERE uid=?", uid)[0])
            decor[key] = item
            self.run("UPDATE dorm_member SET decor=? WHERE uid=?", (json.dumps(decor), uid))
        self.run("UPDATE dorm_room SET revision=revision+1 WHERE rid=?", (rid,))
        self.changed(rid)
        return {"ok": True, "message": ("花了 %d 张寝室券，已布置好。" % cost) if bought else "已换好。"}

    def entry(self, uid, own, data, now):
        visit = data.get("visit", False)
        if type(visit) is not bool:
            return fail("请确认前往自己的寝室还是串寝。")
        permit = self.grant(uid, now) if visit else own
        if not permit:
            return fail("请先获得串寝许可。" if visit else "请先办理入住。")
        rid = permit["rid"]
        active = self.active(uid)
        if active and active["rid"] != rid:
            if data.get("switch") is not True:
                return fail("请先从当前寝室出门。")
            # The new permit is valid. Release the old seat and its facing in
            # the same transaction, without giving up the visitor pass.
            self.run("DELETE FROM dorm_active WHERE uid=?", (uid,))
            self.changed(active["rid"])
        if visit:
            self.run("UPDATE dorm_pass SET away=0 WHERE uid=?", (uid,))
        self.run("INSERT OR REPLACE INTO dorm_active(uid,rid,entered) VALUES (?,?,?)", (uid, rid, now))
        self.changed(rid)
        return {"ok": True}

    def seat(self, uid, own, data, now):
        slot = data.get("slot")
        turned = data.get("turned", False)
        if not valid_slot(slot, auto=True) or type(turned) is not bool:
            return fail("请选择一个床位。")
        active = self.active(uid)
        if slot == -1:
            if active:
                self.run("DELETE FROM dorm_turned WHERE uid=?", (uid,))
                self.run("UPDATE dorm_active SET seat=NULL WHERE uid=?", (uid,))
                self.changed(active["rid"])
            return {"ok": True}
        if not own or not active or active["rid"] != own["rid"] or own["slot"] != slot:
            return fail("每位室友只坐自己的书桌。")
        loc = self.api.pose(uid)
        if not loc or loc.get("room") != "dorm":
            return fail("先进寝室，再去书桌坐下。")
        rid = own["rid"]
        self.run("UPDATE dorm_active SET seat=? WHERE uid=?", (slot, uid))
        if turned:
            self.run("INSERT OR IGNORE INTO dorm_turned(uid) VALUES (?)", (uid,))
        else:
            self.run("DELETE FROM dorm_turned WHERE uid=?", (uid,))
        rows = self.run("""SELECT a.uid FROM dorm_active AS a JOIN dorm_member AS m
                           ON a.uid=m.uid AND a.rid=m.rid AND a.seat=m.slot
                           WHERE a.rid=? AND a.away=0""", (rid,)).fetchall()
        if (len(rows) == 4 and all((self.api.pose(r[0]) or {}).get("room") == "dorm" for r in rows)
                and all(self.api.visible(a[0], b[0]) for a in rows for b in rows if a != b)):
            last = self.one("SELECT last_reunion FROM dorm_room WHERE rid=?", rid)[0]
            if day(now) > day(last):
                self.run("UPDATE dorm_room SET reunions=reunions+1,last_reunion=? WHERE rid=?", (now, rid))
                for r in rows:
                    self.event(r[0], "四个人都到齐了。今天记进了寝室的重聚日。", "reunion")
        self.changed(rid)
        return {"ok": True}

    def depart(self, uid, own, data):
        # Explicit voluntary surrender only. No graduation or inactivity timer
        # ever releases a bed. Rotate the locator after any departure.
        if not own:
            return fail("你尚未办理入住。")
        if self.active(uid):
            return fail("请先从寝室出门，再办理退寝。")
        rid = own["rid"]
        room = self.one("SELECT * FROM dorm_room WHERE rid=?", rid)
        code = text(data.get("code")).upper().replace("-", "").strip()
        if data.get("confirm") is not True or code != room["code"]:
            return fail("请准确输入当前寝室码，确认永久放弃本床位。")
        recipients = {r[0] for r in self.run(
            "SELECT sender FROM dorm_request WHERE rid=? UNION SELECT recipient FROM dorm_request WHERE rid=?",
            (rid, rid))}
        self.run("DELETE FROM dorm_request WHERE rid=?", (rid,))
        self.run("DELETE FROM dorm_member WHERE uid=?", (uid,))
        for guest in self.run("SELECT uid FROM dorm_pass WHERE host=? AND rid=?", (uid, rid)).fetchall():
            self.revoke(guest["uid"], "邀请你的同学已退寝，本次串寝结束。")
        if self.members(rid):
            self.run("UPDATE dorm_room SET revision=revision+1,code=? WHERE rid=?", (self.code(), rid))
            self.changed(rid)
        else:
            self.run("DELETE FROM dorm_owned WHERE owner=?", (rid,))
            self.run("DELETE FROM dorm_room WHERE rid=?", (rid,))
        self.api.refresh(uid, *recipients)
        return {"ok": True, "message": "已主动退寝，个人购买记录和寝室券仍然保留。"}

    def act(self, uid, data):
        if not isinstance(data, dict):
            return fail("请选择要办理的事项。")
        op, now = text(data.get("op")), int(time.time())
        own = self.member(uid)
        if op == "create":
            slot = data.get("slot", 0)
            if own:
                return fail("你已经有寝室了。")
            if not valid_slot(slot, auto=True):
                return fail("请选择床位。")
            rid = "room:" + secrets.token_urlsafe(15)
            self.run("INSERT INTO dorm_room(rid,code,created) VALUES (?,?,?)", (rid, self.code(), now))
            result = self.register(uid, rid, slot, now)
        elif op in ("request", "invite"):
            # Count rejected codes, too. The outer transaction rolls database
            # writes back on errors, so this short window lives only in RAM.
            first, used = self.lookups.get(uid, (now, 0))
            if first + 60 <= now:
                first, used = now, 0
            if used >= 6:
                return fail("申请较多，请一分钟后再试。")
            self.lookups[uid] = first, used + 1
            result = self.request(uid, own, dict(data, kind="invite") if op == "invite" else data, now)
        elif op == "respond":
            result = self.respond(uid, data, now)
        elif op == "entry":
            result = self.entry(uid, own, data, now)
        elif op == "exit":
            active = self.active(uid)
            if active:
                self.run("DELETE FROM dorm_active WHERE uid=?", (uid,))
                self.changed(active["rid"])
            result = {"ok": True}
        elif op == "seat":
            result = self.seat(uid, own, data, now)
        elif op == "revoke":
            guest = self.one("SELECT * FROM dorm_pass WHERE token=?", text(data.get("ticket")))
            if not own or not guest or own["rid"] != guest["rid"]:
                return fail("这张访客证已失效。")
            self.revoke(guest["uid"], "室友已结束这次串寝。")
            result = {"ok": True, "message": "已结束这次串寝。"}
        elif op == "endVisit":
            self.revoke(uid, "已结束串寝。")
            result = {"ok": True}
        elif op == "depart":
            result = self.depart(uid, own, data)
        elif op == "claim":
            if not own:
                return fail("请先办理入住。")
            bill = self.run("UPDATE dorm_wallet SET balance=balance+?,claimed=? WHERE uid=? AND claimed<?",
                            (DAILY, day(now), uid, day(now)))
            if not bill.rowcount:
                return fail("今天签过到了，明天再见。")
            result = {"ok": True, "message": "签到成功，领到 %d 张寝室券。" % DAILY}
        elif op == "decorate":
            result = self.decorate(uid, own, data)
        elif op == "status":
            result = {"ok": True}
        else:
            return fail("这项寝室操作暂不可用。")
        if result["ok"]:
            result["dorm"] = self.state(uid)
        return result
