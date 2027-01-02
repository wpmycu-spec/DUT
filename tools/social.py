"""Server-side community features for the standalone campus host.

Use under CampusRoom.gate. Only public profile data and explicitly requested
long-lived features enter SQLite; transient game coordinates stay in memory.
"""
from __future__ import annotations

from base64 import b64encode
from collections import Counter, OrderedDict
from hashlib import sha256
from importlib.util import module_from_spec, spec_from_file_location
import json
import os
from pathlib import Path
import re
import secrets
import sqlite3
import sys
import time
import unicodedata

DEFAULT_WORLD = 120
MAX_WORLD = 200
LINE_GRACE = 12  # Longer than the four ordinary stream retries combined.
PRESENCE_GRACE = 180  # Display only. Departed players free their real slots immediately.
RECENT_LOGINS = 5
LOGIN_HISTORY = 32  # A small reserve for viewers with blocks. One row per public ID.

# Membership is provisioned by the host, never through the game or a nickname.
# The public campus day starts at 04:00, also the origin used by weather.js.
WORLD_DAY_SECONDS = 24 * 60
SEASON_LABELS = ("春日", "盛夏", "金秋", "初雪")
WEATHER_LABELS = {"season":"应季", "clear":"晴朗", "rain":"下雨", "snow":"飘雪", "fog":"大雾", "auto":"自动天气"}
WEATHER_SCHEMA = (
    "CREATE TABLE IF NOT EXISTS weather_admins("
    "uid TEXT PRIMARY KEY NOT NULL REFERENCES accounts(uid) ON DELETE CASCADE)",
    "CREATE TABLE IF NOT EXISTS world_weather("
    "id INTEGER PRIMARY KEY CHECK(id=1), weather TEXT NOT NULL "
    "CHECK(weather IN ('season','clear','rain','snow','fog','auto')), "
    "revision INTEGER NOT NULL CHECK(revision>=0))",
    "INSERT OR IGNORE INTO world_weather(id,weather,revision) VALUES (1,'auto',0)",
    # Additive so a previous host can still open the same database.
    "CREATE TABLE IF NOT EXISTS world_season("
    "id INTEGER PRIMARY KEY CHECK(id=1), season_offset INTEGER NOT NULL CHECK(season_offset BETWEEN 0 AND 3))",
    "INSERT OR IGNORE INTO world_season(id,season_offset) VALUES (1,0)",
)
NEAR = 85
# avatar.js reserves one of its 50 active slots for the local character.
VIEW_LIMIT = 49
MODULES = ("dorm", "study", "events", "bridge")
OPTIONAL = ("cats",)
PHOTO_THEMES = ("love", "fun", "grad", "fresh", "class", "wed")
ACTIONS = tuple("idle walk run bike crouch jump wave heart sit cheer photo".split())
SLOTS = tuple(b'[' + str(i).encode('ascii') + b',' for i in range(VIEW_LIMIT))
TEXT = dict(role=8, college=24, major=24, year=4, motto=40, activity=16, area=20)
NUMERIC = dict(look=2147483647, pets=1000000, kp=999999999)
EXTRAS = set(TEXT) | set(NUMERIC)
STATIC = ("name", "title", "color", "extra", "role", "college", "major", "year", "motto", "pets", "kp", "look")


def clean_text(s, limit):
    if not isinstance(s, str) or len(s) > limit:
        return False
    return not any(c in "<>\"\\'&" or unicodedata.category(c) in {"Cc", "Cf", "Cs", "Zl", "Zp"} for c in s)


def profile_fields(obj):
    for key, limit in TEXT.items():
        if not clean_text(obj.get(key, ""), limit):
            return False
        obj[key] = obj.get(key, "").strip()
    for key, limit in NUMERIC.items():
        value = obj.get(key, 0)
        if type(value) is not int or not 0 <= value <= limit:
            return False
        obj[key] = value
    return True


def encode(value):
    return json.dumps(value, separators=(",", ":"), ensure_ascii=False, allow_nan=False).encode("utf-8")


def sse(value):
    return b"data: " + encode(value) + b"\n\n"


def ok(**data):
    return {"ok": True, **data}


def denied(message="暂时无法执行此操作。"):
    return {"ok": False, "message": message}


class Community:
    """One public world. A UID is random, stable and never a login credential."""

    def __init__(self, path, modules=MODULES, *, capacity=DEFAULT_WORLD, lines=False,
                 transfer=False, campus_visits=False):
        if not 2 <= capacity <= MAX_WORLD:
            raise ValueError("人数上限可设为 2 至 200。")
        self.max_world = capacity
        self.max_line = min(50,capacity) if lines else capacity
        self.split = bool(lines)
        self.campus_visits = campus_visits and not lines
        self._recent_exits = OrderedDict()
        self._line_returns = OrderedDict()
        self._merge_at = None
        self.transfer_enabled = bool(transfer)
        self._moves = {}
        if os.name == "posix" and os.fspath(path) != ":memory:":
            try:
                fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
            except FileExistsError:
                pass  # Respect an existing host's file permissions.
            else:
                os.close(fd)
        self.db = sqlite3.connect(path, isolation_level=None, check_same_thread=False, timeout=3)
        self.db.row_factory = sqlite3.Row
        self.db.execute("PRAGMA journal_mode=WAL")
        self.db.execute("PRAGMA foreign_keys=ON")
        self.db.executescript("""
        CREATE TABLE IF NOT EXISTS accounts(
            uid TEXT PRIMARY KEY, fingerprint BLOB NOT NULL UNIQUE, card TEXT NOT NULL DEFAULT '{}',
            invisible INTEGER NOT NULL DEFAULT 0, share INTEGER NOT NULL DEFAULT 0,
            strangers INTEGER NOT NULL DEFAULT 1);
        CREATE TABLE IF NOT EXISTS friendships(
            a TEXT NOT NULL, b TEXT NOT NULL, PRIMARY KEY(a,b), CHECK(a<b));
        CREATE TABLE IF NOT EXISTS blocks(
            actor TEXT NOT NULL, target TEXT NOT NULL, PRIMARY KEY(actor,target));
        CREATE TABLE IF NOT EXISTS block_labels(
            actor TEXT NOT NULL, target TEXT NOT NULL, nickname TEXT NOT NULL,
            PRIMARY KEY(actor,target),
            FOREIGN KEY(actor,target) REFERENCES blocks(actor,target) ON DELETE CASCADE);
        CREATE TABLE IF NOT EXISTS reports(
            id INTEGER PRIMARY KEY, created INTEGER NOT NULL, actor TEXT NOT NULL,
            target TEXT NOT NULL, nickname TEXT NOT NULL, reason TEXT NOT NULL,
            resolved INTEGER NOT NULL DEFAULT 0);
        CREATE TABLE IF NOT EXISTS retired_keys(
            fingerprint BLOB PRIMARY KEY);
        """)
        self._logins = OrderedDict()
        if self.campus_visits:
            self.db.execute("""CREATE TABLE IF NOT EXISTS public_logins(
                seq INTEGER PRIMARY KEY, uid TEXT NOT NULL UNIQUE REFERENCES accounts(uid) ON DELETE CASCADE,
                entered INTEGER NOT NULL)""")
            # No inferred login times for accounts from older versions.
            rows = self.db.execute("""SELECT uid, entered FROM public_logins
                JOIN accounts USING(uid) WHERE invisible=0 ORDER BY seq DESC LIMIT ?""", (LOGIN_HISTORY,))
            self._logins.update(reversed(rows.fetchall()))
            for statement in WEATHER_SCHEMA:
                self.db.execute(statement)
            self.world_weather = self._read_world_weather()
        self.online_users = {}
        self._friends, self._blocks = {}, {}
        for a,b in self.db.execute("SELECT a,b FROM friendships"):
            self._friendship(a,b,True)
        for a,b in self.db.execute("SELECT actor,target FROM blocks"):
            self._edge(self._blocks,a,b,True)
        # Additive table only. Earlier databases have no historical nickname
        # for a block. Do not reconstruct it from a possibly newer profile.
        self._block_labels = {(a,b):name for a,b,name in self.db.execute(
            "SELECT actor,target,nickname FROM block_labels")}
        self._teams = {}
        self._invites = {}
        self._photo = {}
        self._cards = OrderedDict()
        self._dirty = set()
        self._outbox = None
        self._errors = set()
        self._next_tick = self._next_flush = 0
        self.extensions = {}
        for name in modules:
            if name not in MODULES + OPTIONAL:
                raise ValueError("未识别的公共世界扩展。")
            source = Path(__file__).with_name("community_" + name + ".py")
            if not source.is_file() or source.is_symlink():
                continue
            try:
                spec = spec_from_file_location("community_" + name, source)
                module = module_from_spec(spec)
                sys.modules[spec.name] = module
                spec.loader.exec_module(module)
                self.extensions[name] = module.Plugin(self)
            except Exception as exc:
                self._error(name, "init", exc)

    def _error(self, name, method, exc):
        key = (name, method, type(exc).__name__)
        if key not in self._errors:
            print("公共世界扩展异常", *key, file=sys.stderr)
            self._errors.add(key)

    def _call(self, name, method, *args, default=None):
        fn = getattr(self.extensions.get(name), method, None)
        if not fn:
            return default
        try:
            return fn(*args)
        except Exception as exc:
            self._error(name, method, exc)
            return default

    def close(self):
        self.db.close()

    # Minimal plugin API. Callers must check visible / allowed before sharing a card.
    def online(self):
        return [uid for uid, p in self.online_users.items() if p.pose is not None]

    def pose(self, uid):
        peer = self.online_users.get(uid)
        return dict(peer.pose) if peer and peer.pose else None

    def _remember(self, uid, value):
        self._cards[uid] = value
        self._cards.move_to_end(uid)
        if len(self._cards) > 3*MAX_WORLD:
            self._cards.popitem(last=False)

    def _saved(self, uid):
        if uid not in self._cards:
            row = self.db.execute("SELECT card FROM accounts WHERE uid=?", (uid,)).fetchone()
            if row:
                self._remember(uid, json.loads(row["card"]))
        return self._cards.get(uid)

    def profile(self, uid):
        peer = self.online_users.get(uid)
        if peer and peer.pose:
            return dict(peer.card)
        card = self._saved(uid)
        return dict(card, id=uid, online=False, line=0, area="", activity="") if card else None

    @staticmethod
    def _edge(index, a, b, enabled):
        if enabled:
            index.setdefault(a,set()).add(b)
        elif a in index:
            index[a].discard(b)
            if not index[a]:
                del index[a]

    def _friendship(self, a, b, enabled):
        self._edge(self._friends,a,b,enabled)
        self._edge(self._friends,b,a,enabled)

    def friends(self, a, b):
        return b in self._friends.get(a,())

    def blocked(self, a, b):
        return b in self._blocks.get(a,()) or a in self._blocks.get(b,())

    def visible(self, viewer, target):
        peer = self.online_users.get(target)
        return bool(peer and peer.pose and (viewer == target or
                    not peer.invisible and not self.blocked(viewer, target)))

    def allowed(self, sender, target):
        if sender == target or not self.visible(sender, target) or not self.visible(target, sender):
            return False
        return self.online_users[target].strangers or self.friends(sender, target)

    def team(self, uid):
        return sorted(self._teams.get(uid, ()))

    def emit(self, uid, topic, **fields):
        peer = self.online_users.get(uid)
        if not peer:
            return
        packet = sse({"event": dict(fields, topic=topic)})
        if len(packet) > 65536:
            raise ValueError("扩展事件过大")
        if self._outbox is not None:
            self._outbox.append((uid, packet))
        else:
            peer.pending.append(packet)

    def refresh(self, *uids):
        self._dirty.update(uids or self.online_users.keys())

    def _scope(self, uid):
        code = self._call("dorm", "scope", uid)
        return code if isinstance(code, str) and code else ""

    def _scope_ok(self, viewer, target):
        a, b = self.online_users[viewer].pose, self.online_users[target].pose
        if not a or not b or a["room"] != b["room"]:
            return False
        if a["room"] != "dorm":
            return self.online_users[viewer].line == self.online_users[target].line
        own = self._scope(viewer)
        return bool(own and own == self._scope(target))

    # Transport integration. The per-tab request ID is distinct from a public account ID.
    def join(self, peer, credential, previous=None):
        fingerprint = sha256(credential.encode("ascii")).digest()
        if self.db.execute("SELECT 1 FROM retired_keys WHERE fingerprint=?", (fingerprint,)).fetchone():
            return 410
        row = self.db.execute("SELECT * FROM accounts WHERE fingerprint=?", (fingerprint,)).fetchone()
        if previous and (not row or row["uid"] != previous.uid):
            return 409
        if row and self.online_users.get(row["uid"]) not in (None, previous):
            return 409
        if not previous and len(self.online_users) >= self.max_world:
            return 503
        if not row:
            uid = "p_" + secrets.token_hex(11)
            self.db.execute("INSERT INTO accounts(uid,fingerprint) VALUES (?,?)", (uid, fingerprint))
            row = self.db.execute("SELECT * FROM accounts WHERE uid=?", (uid,)).fetchone()
        peer.uid = row["uid"]
        # Replacing the stream of a live tab is not another campus visit.
        peer.login_pending = previous.login_pending if previous else True
        peer.fingerprint = fingerprint
        peer.weather_admin = self.campus_visits and bool(self.db.execute(
            "SELECT 1 FROM weather_admins WHERE uid=?", (peer.uid,)).fetchone())
        peer.invisible, peer.share, peer.strangers = map(bool, (row["invisible"], row["share"], row["strangers"]))
        peer.line = previous.line if previous else self._admit_line(peer.uid)
        self._set_card(peer, previous.card if previous else {})
        peer.static = json.loads(row["card"])
        peer.action_times = previous.action_times if previous else {}
        peer.pose_bytes = previous.pose_bytes if previous else None
        peer.sample = previous.sample if previous else None
        peer.scope = ""
        peer.packet = {}
        peer.social_patch = {}
        peer.last_social = {}
        peer.beacons = {}
        peer.last_save = previous.last_save if previous else 0
        self.online_users[peer.uid] = peer
        peer.welcome = sse({"welcome": {"version": 2, "id": peer.uid,
            **({"sync": peer.sequence} if getattr(peer, "sequence", None) is not None else {}),
            **({"packed": peer.patches == 3} if getattr(peer, "patches", 0) in (2,3) else {}),
            "line": peer.line, "features": list(self.extensions), "time": time.time(),
            "capacity":self.max_world, "split":self.split, "viewLimit":VIEW_LIMIT,
            "transfer":self.transfer_enabled,
            **({"weatherAdmin":peer.weather_admin, "worldWeather":self.world_weather}
               if self.campus_visits else {}),
            "invisible":peer.invisible, "share":peer.share, "strangers":peer.strangers}})
        self.refresh(peer.uid)
        return 200

    @staticmethod
    def _set_card(p, card):
        # Previously sent rows may still be referenced by slow readers.
        # Replace both objects; never mutate a published row in place.
        p.card = card
        p.public_card = dict(card, canMeet=False)

    def _save(self, p, *, login=False):
        p.last_save = time.monotonic()
        # Offline cards are the last PUBLIC profile. Editing a character while
        # invisible must not update a friend's roster during a tick or logout.
        if p.invisible:
            return
        card = {k: p.card[k] for k in STATIC}
        changed = card != p.static
        if not (changed or login):
            return
        try:
            if login:
                # The initial public card, visit and history trim share one
                # durable write while the room lock is held. Never wait for
                # a later tick to flush a profile or change visibility.
                self.db.execute("BEGIN IMMEDIATE")
            if changed:
                self.db.execute("UPDATE accounts SET card=? WHERE uid=?", (encode(card).decode(), p.uid))
            if login:
                entered = int(time.time())
                self.db.execute("INSERT OR REPLACE INTO public_logins(uid,entered) VALUES (?,?)", (p.uid, entered))
                self.db.execute("""DELETE FROM public_logins WHERE seq <=
                    (SELECT seq FROM public_logins ORDER BY seq DESC LIMIT 1 OFFSET ?)""", (LOGIN_HISTORY,))
                self.db.commit()
        except sqlite3.Error as exc:
            if login:
                self.db.rollback()
            self._error("public_logins" if login else "profile", "write", exc)
            return
        if changed:
            self._remember(p.uid, card)
            p.static = card
        if login:
            self._logins[p.uid] = entered
            self._logins.move_to_end(p.uid)
            if len(self._logins) > LOGIN_HISTORY:
                self._logins.popitem(last=False)

    def _recent_logins(self, viewer):
        rows = []
        for uid in reversed(self._logins):
            if uid == viewer or self.blocked(viewer, uid):
                continue
            peer = self.online_users.get(uid)
            if peer and peer.invisible:
                continue
            card = peer.card if peer and peer.pose else self._saved(uid)
            rows.append(dict(id=uid, name=(card or {}).get("name", ""), time=self._logins[uid]))
            if len(rows) == RECENT_LOGINS:
                break
        return rows

    def update(self, p, data, *, compact=False):
        if data["room"] == "dorm" and not self._scope(p.uid):
            return 423
        login = self.campus_visits and p.login_pending
        if not p.pose:
            self._recent_exits.pop(p.uid, None)
        # Compact requests inherit the exact previously confirmed pose.
        # The server still checks the current room grant and runs move hooks.
        if not compact:
            data["id"] = p.uid
            card = {k: data[k] for k in STATIC}
            card.update(id=p.uid, line=p.line, online=True, area=data["area"] or "凌水校区", activity=data["activity"])
            if data["room"] == "dorm":
                card.update(area="学生宿舍", activity="在宿舍")
            if p.pose is None or p.card != card:
                self._set_card(p, card)
                self.refresh()
                if not login and (not p.static or time.monotonic()-p.last_save >= 5):
                    self._save(p)
            if self.campus_visits and p.pose and p.pose["room"] != data["room"]:
                self.refresh()
            elif not p.pose or p.pose["room"] != data["room"] or p.pose["studying"] != data["studying"]:
                self.refresh(p.uid)
            # All text goes through JSON encoding. Reuse just the immutable
            # pieces of the three wire formats until the next complete sample.
            head = encode({k:data[k] for k in ("id","name","title","color","extra","look")})[:-1]
            tail = encode({k:data[k] for k in ("room","action","studying")})[1:]
            prefix = encode([p.uid])[:-1]
            suffix = encode([data["action"],data["studying"]])[1:]
            signature = tuple(data[k] for k in ("name","title","color","extra","look","room"))
            action = ACTIONS.index(data["action"]) | (16 if data["studying"] else 0)
            p.basis = head, tail, prefix, suffix, signature, action
        head, tail, prefix, suffix, signature, action = p.basis
        p.pose = data
        if login:
            p.login_pending = False
            self._save(p, login=True)
        # normalize_coords accepts only finite built-in int/float values.
        x, y, z, yaw = data["x"], data["y"], data["z"], data["yaw"]
        # Reuse the same decimal spelling for the full sample and the v1 delta.
        sx, sy, sz, sa = str(x), str(y), str(z), str(yaw)
        p.pose_bytes = head + f',"x":{sx},"y":{sy},"z":{sz},"yaw":{sa},'.encode("ascii") + tail
        movement = prefix + f',{sx},{sy},{sz},{sa},'.encode("ascii") + suffix
        # Protocol 2 keeps millimetres, milliradians and the study flag.
        mm = round(x*1000), round(y*1000), round(z*1000), round(yaw*1000), action
        row = b'%d,%d,%d,%d,%d]' % mm
        # Absolute millimetres, milliradians and the action byte. Generate
        # once per sample, never once per viewer. No loss of v2 precision.
        try:
            packed = (mm[0].to_bytes(3, "big", signed=True) + mm[1].to_bytes(3, "big", signed=True) +
                      mm[2].to_bytes(3, "big", signed=True) + mm[3].to_bytes(2, "big", signed=True) +
                      bytes((action,)))
        except OverflowError:
            packed = None  # Outside the campus range. Use the original JSON.
        p.sample = (signature, p.pose_bytes, movement, row, packed)
        for name in self.extensions:
            if hasattr(self.extensions[name], "move"):
                self._call(name, "move", p.uid, dict(data), time.time())
        return 204

    def leave(self, p):
        if self.online_users.get(p.uid) is not p:
            return
        if p.card:
            self._save(p)
        del self.online_users[p.uid]
        if self.campus_visits and p.pose and not p.invisible:
            self._recent_exits[p.uid] = time.monotonic() + PRESENCE_GRACE
            if len(self._recent_exits) > self.max_world:
                self._recent_exits.popitem(last=False)
        if self.split:
            self._line_returns[p.uid] = (p.line, time.monotonic()+LINE_GRACE)
            if len(self._line_returns) > self.max_world:
                self._line_returns.popitem(last=False)
        self._cancel_move(p.uid)
        self._leave_team(p.uid)
        self._drop_pending(p.uid)
        self._dirty.discard(p.uid)
        for name in self.extensions:
            self._call(name, "leave", p.uid)
        self.refresh()

    def _drop_pending(self, a, b=None):
        def matches(x, y):
            return a in (x, y) and (b is None or b in (x, y))
        self._invites = {k: v for k, v in self._invites.items() if not matches(v[0], v[1])}
        self._photo = {k: v for k, v in self._photo.items() if not matches(*k)}

    def _leave_team(self, uid):
        team = self._teams.pop(uid, None)
        if team is None:
            return
        team.discard(uid)
        if len(team) < 2:
            for other in team:
                self._teams.pop(other, None)

    def _shared(self, viewer, target, dorm_routes=None):
        if viewer == target or not self.visible(viewer, target) or not self.visible(target, viewer):
            return False
        peer = self.online_users[target]
        if peer.pose["room"] == "dorm":
            if dorm_routes is None:
                dorm_routes = self._call("dorm", "meeting_routes", viewer, default={})
            if target not in dorm_routes:
                return False
            if self.campus_visits and peer.strangers:
                return True
        return ((peer.share and self.friends(viewer, target)) or
                target in self._teams.get(viewer, ()) or
                self._photo.get(tuple(sorted((viewer, target))), 0) > time.time())

    def _open_visit(self, viewer, target):
        if not self.campus_visits or viewer == target or not self.visible(viewer, target):
            return False
        peer = self.online_users[target]
        return (peer.strangers and peer.pose["room"] != "dorm" and
                self.visible(target, viewer) and self.online_users[viewer].line == peer.line)

    def _update_beacons(self):
        # Coarse outdoor markers run at 1 Hz, separately from the nearby
        # animation stream. A stationary campus generates no repeat packets.
        outdoor = {uid: [round(p.pose[k]) for k in ("x", "y", "z")]
                   for uid, p in self.online_users.items()
                   if p.pose and not p.pose["room"] and not p.invisible and p.strangers}
        for uid, p in self.online_users.items():
            markers = {}
            if p.pose and not p.pose["room"] and not p.invisible:
                markers = {other: point for other, point in outdoor.items()
                           if other != uid and not self.blocked(uid, other)}
            if markers != p.beacons:
                p.beacons = markers
                p.social_patch["beacons"] = markers

    def _card_for(self, viewer, uid):
        if uid in self._blocks.get(viewer, ()):
            # Keep just the label the viewer saw when they blocked this user.
            return {"id":uid, "name":self._block_labels.get((viewer,uid), "已屏蔽同学 · " + uid[-4:])}
        if viewer in self._blocks.get(uid, ()):
            return None
        if self.visible(viewer, uid):
            return dict(self.online_users[uid].card, canMeet=self._shared(viewer, uid))
        saved = self._saved(uid)
        if not saved:
            return None
        return dict(saved, id=uid, online=False, area="", activity="", line=0, canMeet=False)

    def _partners(self):
        # Only an accepted team or a still-valid photo request gets priority.
        now = time.time()
        priority = {u: set(t) for u,t in self._teams.items()}
        for (a,b),expiry in self._photo.items():
            if expiry > now:
                priority.setdefault(a,set()).add(b)
                priority.setdefault(b,set()).add(a)
        return priority

    @staticmethod
    def _hotspots(cards):
        areas = Counter(c["area"] for c in cards if c["area"])
        acts = Counter(c["activity"] for c in cards if c["activity"])
        return dict(areas=[dict(area=a, count=n) for a,n in areas.most_common()],
                    activities=[dict(activity=a, count=n) for a,n in acts.most_common()])

    def _directory(self):
        # One lock-protected snapshot per flush. Its public rows are immutable
        # and never carry a location grant. Restricted viewers are re-filtered.
        users = self.online_users
        counts = Counter(p.line for p in users.values() if p.pose)
        public = []
        restricted = set()
        for uid,p in users.items():
            if p.pose and not p.invisible:
                public.append(p.public_card)
            # Include a viewer waiting for their first /sync. They may already
            # have a block with someone online and can receive a roster first.
            if uid in self._blocks:
                targets = users.keys() & self._blocks[uid]
                if targets:
                    restricted.add(uid)
                    restricted.update(targets)
        shared = dict(total=sum(counts.values()), lines=[dict(line=i, count=n) for i,n in sorted(counts.items())],
                      **self._hotspots(public))
        if self.campus_visits:
            shared["presenceCount"] = min(self.max_world, shared["total"] + len(self._recent_exits))
        return shared, public, restricted, self._partners()

    def state(self, p, directory=None):
        uid = p.uid
        shared, public, restricted, priority = directory or self._directory()
        if p.invisible or uid in restricted:
            # A hidden user sees their own contribution. Blocks work in both
            # directions, including in the aggregate area/activity counters.
            visible = [q.card for u,q in self.online_users.items() if self.visible(uid, u)]
            people = [dict(c, canMeet=False) for c in visible if c["id"] != uid]
            shared = dict(shared, **self._hotspots(visible))
        else:
            people = [c if directory is not None else dict(c) for c in public if c["id"] != uid]
        contacts, partners = self._friends.get(uid, ()), priority.get(uid, ())
        # Resolve at most two private rooms per viewer, not per public card.
        routes = self._call("dorm", "meeting_routes", uid, default={}) if p.pose and not p.invisible else {}
        if not p.invisible and (contacts or partners or routes):
            for i,c in enumerate(people):
                target = c["id"]
                if (target in contacts or target in partners or target in routes) and self._shared(uid, target, routes):
                    people[i] = dict(c, canMeet=True)
        friends = [self._card_for(uid, b) for b in sorted(self._friends.get(uid,()))]
        team = [self._card_for(uid, a) for a in self.team(uid) if self.visible(uid, a)]
        blocked = [self._card_for(uid, b) for b in sorted(self._blocks.get(uid,()))]
        inbox = [{"id": k, "kind": kind, "from": self._card_for(uid, a), "time": int(t)}
                 for k, (a, b, kind, t) in self._invites.items() if b == uid and self.allowed(a, b)]
        state = dict(enabled=True, features=list(self.extensions), **shared, line=p.line,
                     split=self.split, capacity=self.max_world, people=people,
                     friends=[c for c in friends if c], team=team,
                     inbox=inbox, blocked=[c for c in blocked if c], invisible=p.invisible,
                     share=p.share, strangers=p.strangers)
        if self.campus_visits:
            state["openVisits"] = [c["id"] for c in people if self._open_visit(uid, c["id"])]
            state["recentLogins"] = self._recent_logins(uid)
            state["weatherAdmin"] = p.weather_admin
            state["worldWeather"] = self.world_weather
        if p.pose:
            for name in self.extensions:
                extension = self._call(name, "state", uid, default={})
                try:
                    if isinstance(extension, dict) and len(encode(extension)) <= 65536:
                        state[name] = extension
                except (TypeError, ValueError, UnicodeError) as exc:
                    self._error(name, "state", exc)
        return state

    def publish(self):
        # Immutable maps let a slow subscriber catch up from its own last frame,
        # skipping intermediate poses without losing removals or teleport updates.
        users = self.online_users
        nearby = {uid:{} for uid in users}
        groups = {}
        for uid,p in users.items():
            if not p.pose or p.invisible:
                continue
            room = p.pose["room"]
            if room == "dorm":
                p.scope = self._scope(p.uid)
                if not p.scope:
                    continue
            scope = p.scope if room == "dorm" else p.line
            group = groups.setdefault((room, scope), [])
            x, y, z = p.pose["x"], p.pose["y"], p.pose["z"]
            group.append((uid, x, y, z, p.packet, nearby[uid], self._blocks.get(uid, ()), p.sample))
        # A group of at most VIEW_LIMIT+1 always fits after excluding self.
        # Store samples directly for these groups, distances only for groups
        # that may need ranking. Both paths apply the same visibility checks.
        radius2 = NEAR*NEAR
        ranked = set()
        for group in groups.values():
            crowded = len(group) > VIEW_LIMIT+1
            seen = []
            for member in group:
                uid, x, y, z, previous, candidates, blocked, sample = member
                if crowded:
                    ranked.add(uid)
                for other, bx, by, bz, prior, others, denied, row in seen:
                    if not -35 < y-by < 35:
                        continue
                    dx, dz = x-bx, z-bz
                    d = dx*dx + dz*dz
                    if d <= radius2 and other not in blocked and uid not in denied:
                        if crowded:
                            # Share the distance, but check retention per viewer.
                            retained = d*.92
                            candidates[other] = retained if other in previous else d
                            others[uid] = retained if uid in prior else d
                        else:
                            candidates[other] = row
                            others[uid] = sample
                seen.append(member)
        # Build distance/ID tuples for only the current viewer. The sort
        # preserves the original distance, tie-breaker and partner priority.
        priority = self._partners() if ranked else {}
        for uid, candidates in nearby.items():
            viewer = users[uid]
            if uid not in ranked:
                packet = candidates
            elif len(candidates) > VIEW_LIMIT:
                pairs = sorted(zip(candidates.values(), candidates))
                partners = priority.get(uid)
                if partners:
                    pairs.sort(key=lambda item: item[1] not in partners)
                packet = {target:users[target].sample for _,target in pairs[:VIEW_LIMIT]}
            else:
                packet = {target:users[target].sample for target in candidates}
            if packet != viewer.packet:
                viewer.packet = packet

    @staticmethod
    def frame(previous, current, patches):
        if not patches or previous is None or not current:
            return b'data: {"players":[' + b','.join(v[1] for v in current.values()) + b']}\n\n'
        if patches == 3:
            # Encode only pure motion. Any change to visible identities,
            # scope, clothing, etc. follows the existing v2 path unchanged.
            patches = 2
            if len(current) == len(previous):
                rows = bytearray()
                for i, uid in enumerate(sorted(previous)):
                    sample, old = current.get(uid), previous[uid]
                    if sample is old:
                        continue
                    if not sample or old[0] != sample[0] or not sample[4]:
                        break
                    if old[1] != sample[1]:
                        rows.append(i)
                        rows.extend(sample[4])
                else:
                    if rows:
                        return b'data: {"m":"' + b64encode(rows) + b'"}\n\n'
        # In v2 the movement rows use the previous frame's sorted ID slots.
        # The ordered SSE stream never references a state outside this tab.
        # No campus-wide short identifier or extra personal data is exposed.
        moved, changed, removed = [], [], []
        order = sorted(previous) if patches == 2 else previous
        for i, uid in enumerate(order):
            sample = current.get(uid)
            if sample is None:
                removed.append(uid)
                continue
            old = previous[uid]
            if sample is old:
                continue
            if old[0] != sample[0]:
                changed.append(sample[1])
            elif old[1] != sample[1]:
                moved.append(SLOTS[i] + sample[3] if patches == 2 else sample[2])
        if len(current) > len(previous) - len(removed):
            changed.extend(v[1] for uid,v in current.items() if uid not in previous)
        gone = encode(removed) if removed else b'[]'
        version = b'2' if patches == 2 else b'true'
        return (b'data: {"patch":' + version + b',"players":[' + b','.join(changed) + b'],"move":[' +
                b','.join(moved) + b'],"gone":' + gone + b'}\n\n')

    @staticmethod
    def social_frame(previous, patch, patches):
        # A single student's activity or outfit changing should not require
        # retransmission of everyone else's public card. This is against the
        # last delivered list, not the last simulation tick.
        packet = {"social": patch, "time": time.time()}
        if patches and "people" in patch:
            current = {p["id"]:p for p in patch["people"]}
            if previous is not None:
                changes = [c for uid,c in current.items() if c != previous.get(uid)]
                if len(changes) < len(current):
                    del patch["people"]
                    packet["cards"] = changes
                    packet["out"] = list(previous.keys()-current.keys())
            previous = current
        return sse(packet), previous

    def chat(self, sender, text):
        # Never route a private message to campus while a client is between
        # an admission / exit acknowledgement and its first pose in that room.
        if sender.invisible or (sender.pose["room"] == "dorm") != bool(self._scope(sender.uid)):
            return 423
        fields = {k: sender.card[k] for k in ("id", "name", "title", "color", "extra", "look")}
        packet = sse({"chat": dict(fields, text=text)})
        for other in self.online_users.values():
            if not other.pose or self.blocked(sender.uid, other.uid):
                continue
            if sender.pose["room"] == "dorm" or other.pose["room"] == "dorm":
                if not self._scope_ok(sender.uid, other.uid):
                    continue
            elif sender.line != other.line:
                continue
            other.pending.append(packet)
        return 204

    def tick(self):
        now = time.monotonic()
        scope_changed = False
        if now >= self._next_tick:
            self._next_tick = now + 1
            while self._recent_exits and next(iter(self._recent_exits.values())) <= now:
                self._recent_exits.popitem(last=False)
                self.refresh()
            if self.split and self._merge_lines(now):
                scope_changed = True
            before = len(self._invites), len(self._photo)
            cutoff = time.time()
            for uid,item in tuple(self._moves.items()):
                if item["deadline"] <= now:
                    self._cancel_move(uid)
            self._invites = {k:v for k,v in self._invites.items() if v[3]+180 > cutoff}
            self._photo = {k:v for k,v in self._photo.items() if v > cutoff}
            if before != (len(self._invites), len(self._photo)):
                self.refresh()
                scope_changed = True
            for name in self.extensions:
                self._call(name, "tick", cutoff)
            for p in self.online_users.values():
                if p.pose and p.pose["room"] == "dorm":
                    scope = self._scope(p.uid)
                    if not scope:
                        self.emit(p.uid, "dorm", type="forbidden", message="请先获得寝室访问权限。")
                        p.pose = p.pose_bytes = p.sample = None
                    if not scope or scope != p.scope:
                        scope_changed = True
                        self.refresh()
                if p.card and now-p.last_save > 20:
                    self._save(p)
            if self.campus_visits:
                self._update_beacons()
        if now >= self._next_flush and self._dirty:
            self._next_flush = now+.325
            dirty, self._dirty = self._dirty, set()
            directory = self._directory()
            for uid in dirty:
                p = self.online_users.get(uid)
                if not p:
                    continue
                fresh = self.state(p, directory)
                diff = {k:v for k,v in fresh.items() if p.last_social.get(k) != v}
                if diff:
                    p.social_patch.update(diff)
                    p.last_social = fresh
        return scope_changed

    # Transfer codes, checks and unapproved key fingerprints live only in RAM.
    # A receiving browser keeps the new secret in a separate durable slot
    # before requesting admission. Neither user's existing save is uploaded.
    def _move_for(self, uid):
        return next((m for m in self._moves.values() if uid in (m["owner"],m["to"])),None)

    def _cancel_move(self, uid):
        item = self._move_for(uid)
        if item:
            del self._moves[item["owner"]]
            for other in (item["owner"],item["to"]):
                if other and other != uid:
                    self.emit(other,"transfer",type="cancelled",request=item["request"])

    def transfer(self, p, data, candidate):
        if not self.transfer_enabled or not p.pose or not isinstance(data,dict):
            return denied("仅本机或同源 HTTPS 公共世界允许换机。")
        uid,op,now = p.uid,data.get("op"),time.monotonic()
        item = self._move_for(uid)
        if item and item["deadline"] <= now:
            self._cancel_move(uid)
            item = None
        if op == "cancel":
            if item and item["request"] == data.get("request"):
                self._cancel_move(uid)
            return ok()
        if op in ("claim","check"):
            if not isinstance(candidate,str) or not re.fullmatch("[0-9a-f]{64}",candidate):
                return denied("请先允许新设备保存本站数据。")
            digest = sha256(candidate.encode("ascii")).digest()
            registered = self.db.execute("SELECT 1 FROM accounts WHERE fingerprint=?", (digest,)).fetchone()
            retired = self.db.execute("SELECT 1 FROM retired_keys WHERE fingerprint=?", (digest,)).fetchone()
            if digest == p.fingerprint:
                return denied("请使用另一台设备上的独立身份。")
            if op == "check":
                if item and item["to"] == uid and item["candidate"] == digest:
                    return ok(state="waiting",pin=item["pin"],request=item["request"],expires=item["expires"])
                return ok(state="ready" if registered else "retired" if retired else "unused")
            if registered or retired or any(m.get("candidate") == digest for m in self._moves.values()):
                return denied("接收位置已使用，请先检查换机状态。")
        if data.get("consent") is not True:
            return denied("请先确认这是你本人在更换设备。")
        if p.pose["room"] == "dorm" or p.pose["studying"]:
            return denied("请先退出寝室或正在进行的自习。")
        if op == "issue":
            if item:
                return denied("已有待处理的换机请求，请先取消或等待到期。")
            if now-p.action_times.get("issue",-10) < 3:
                return denied("请稍等几秒后再申请。")
            p.action_times["issue"] = now
            code = secrets.token_hex(16).upper()
            item = self._moves[uid] = dict(owner=uid,to=None,deadline=now+180,expires=int(time.time()+180),
                request=secrets.token_hex(12),code=sha256(code.encode("ascii")).digest())
            return ok(code=code, request=item["request"], expires=item["expires"])
        if op == "claim":
            if item:
                return denied("当前身份已有待处理的换机请求。")
            if now-p.action_times.get("claim",-10) < 1:
                return denied("请稍等一秒再试。")
            p.action_times["claim"] = now
            code = data.get("code")
            if not isinstance(code,str) or not re.fullmatch("[A-F0-9]{32}",code):
                return denied("请输入旧设备显示的完整换机码。")
            wanted = sha256(code.encode("ascii")).digest()
            item = next((m for m in self._moves.values() if m["deadline"] > now and
                         m["to"] is None and secrets.compare_digest(m["code"],wanted)),None)
            if not item or item["owner"] == uid or item["owner"] not in self.online_users:
                return denied("换机码无效、已使用或已到期。")
            item.update(to=uid,candidate=digest,pin="%06d"%secrets.randbelow(1000000),attempts=0)
            del item["code"]
            self.emit(item["owner"],"transfer",type="claimed",request=item["request"],expires=item["expires"])
            return ok(state="waiting",pin=item["pin"],request=item["request"],expires=item["expires"])
        if op != "approve" or not item or item["owner"] != uid or not item["to"] or item["request"] != data.get("request"):
            return denied("请重新发起换机。")
        pin = data.get("pin")
        if not isinstance(pin,str) or not re.fullmatch("[0-9]{6}",pin) or not secrets.compare_digest(pin,item["pin"]):
            item["attempts"] += 1
            if item["attempts"] >= 3:
                self._cancel_move(uid)
                return dict(denied("核对号连续输错三次，换机已取消。"),cancelled=True)
            return denied("核对号不符，请在自己的新设备上确认。")
        other = self.online_users.get(item["to"])
        if not other or not other.pose or other.pose["room"]=="dorm" or other.pose["studying"]:
            self._cancel_move(uid)
            return denied("新设备暂不可用，请重新发起换机。")
        try:
            self.db.execute("BEGIN IMMEDIATE")
            self.db.execute("INSERT INTO retired_keys VALUES (?)",(p.fingerprint,))
            n = self.db.execute("UPDATE accounts SET fingerprint=? WHERE uid=? AND fingerprint=?",
                                (item["candidate"],uid,p.fingerprint)).rowcount
            if n != 1:
                raise sqlite3.IntegrityError("identity changed")
            self.db.commit()
        except sqlite3.Error:
            self.db.rollback()
            self._cancel_move(uid)
            return denied("换机未完成，原身份仍保留。")
        del self._moves[uid]
        self.emit(other.uid,"transfer",type="ready",request=item["request"])
        return ok(moved=True)

    def _extension(self, p, kind, data):
        # User-written extensions cannot commit partial state or send notifications
        # for a failed transaction. Never expose exception text to a client.
        self.db.execute("BEGIN IMMEDIATE")
        self._outbox = []
        try:
            entering = kind == "dorm" and data.get("op") == "entry" and p.pose["room"] == "dorm"
            previous = self._scope(p.uid) if entering else ""
            result = self.extensions[kind].act(p.uid, data)
            if (not isinstance(result, dict) or type(result.get("ok")) is not bool
                    or len(encode(result)) > 65536):
                raise ValueError("扩展返回值无效")
            if not result["ok"]:
                self.db.rollback()
                return result
            changed_room = entering and previous != self._scope(p.uid)
            self.db.commit()
            if changed_room:
                # Both interiors use the same coordinates. Do not relay the
                # previous room's pose or private chat to the new occupants.
                p.pose = p.pose_bytes = p.sample = None
                self.refresh()
            for uid, packet in self._outbox:
                if uid in self.online_users:
                    self.online_users[uid].pending.append(packet)
            self.refresh(p.uid)
            return result
        except Exception as exc:
            self.db.rollback()
            self._error(kind, "act", exc)
            return denied("活动数据暂时无法保存，请稍后重试。")
        finally:
            self._outbox = None

    def _admit_line(self, uid):
        if not self.split:
            return 1
        if len(self.online_users) >= self.max_line:
            self._merge_at = None
        counts = Counter(p.line for p in self.online_users.values())
        recent, until = self._line_returns.pop(uid, (0, 0))
        if until > time.monotonic() and 0 < counts[recent] < self.max_line:
            return recent
        # Fill an occupied line before re-opening an empty lower number.
        for i in sorted(counts):
            if counts[i] < self.max_line:
                return i
        return next(i for i in range(1, len(counts)+2) if not counts[i])

    def _merge_lines(self, now):
        while self._line_returns and next(iter(self._line_returns.values()))[1] <= now:
            self._line_returns.popitem(last=False)
        users = self.online_users.values()
        counts = Counter(p.line for p in users)
        if len(users) > self.max_line or len(counts) < 2:
            self._merge_at = None
            return False
        if self._merge_at is None:
            self._merge_at = now + LINE_GRACE
        if now < self._merge_at:
            return False
        # Move only the smaller groups. Keep account IDs, room grants, pending
        # invitations, teams and activity sessions. Never re-route prior chat.
        line = min(counts, key=lambda i: (-counts[i], i))
        self._merge_at = None
        self._line_returns.clear()
        for p in users:
            if p.line != line:
                p.line = line
                if p.card:
                    self._set_card(p, dict(p.card, line=line))
            if p.pose:
                self.emit(p.uid,"social",type="notice",message=f"人数回落，公共线路已合并至第 {line} 线。")
        self.refresh()
        self._next_flush = 0
        return True

    def _move_line(self, p, line):
        if p.line == line:
            return True
        count = sum(1 for other in self.online_users.values() if other.line == line)
        if not self.split or not 0 < count < self.max_line:
            return False
        p.line = line
        self._set_card(p, dict(p.card, line=line))
        self.refresh()
        return True

    def _request(self, p, target, kind, now):
        uid = p.uid
        if not self.allowed(uid, target):
            return denied("对方暂不接收邀请。")
        if kind == "hello":
            self.emit(target, "social", type="hello", **{"from": self._card_for(target,uid)},
                      message=p.card["name"] + " 向你挥了挥手")
            return ok(message="已打招呼。")
        if kind == "friend" and self.friends(uid, target):
            return denied("你们已经是好友了。")
        if kind == "team" and (target in self._teams or len(self.team(uid)) >= 6):
            return denied("对方已有队伍或当前队伍已满。")
        if any(r[:3] in ((uid, target, kind), (target, uid, kind)) for r in self._invites.values()):
            return denied("已有待处理的申请。")
        if sum(1 for r in self._invites.values() if r[1] == target) >= 32:
            return denied("对方收件箱已满，请稍后再试。")
        code = secrets.token_hex(10)
        self._invites[code] = (uid, target, kind, time.time())
        label = {"friend":"好友申请", "photo":"合影邀请", "team":"组队邀请"}[kind]
        self.emit(target, "social", type="request", kind=kind, id=code,
                  **{"from": self._card_for(target,uid)}, message=p.card["name"] + " 发来" + label)
        self.refresh(target)
        return ok(message=label + "已发出。")

    def _respond(self, p, payload):
        code, accept = payload.get("id"), payload.get("accept")
        record = self._invites.get(code) if isinstance(code, str) else None
        if type(accept) is not bool or not record or record[1] != p.uid:
            return denied("申请已失效。")
        sender, uid, kind, created = self._invites.pop(code)
        self.refresh(sender, uid)
        if not self.allowed(sender, uid) or time.time() - created >= 180:
            return denied("邀请已过期或对方已离开。")
        pair = tuple(sorted((sender,uid)))
        if accept:
            if kind == "friend":
                self.db.execute("INSERT OR IGNORE INTO friendships(a,b) VALUES (?,?)", pair)
                self._friendship(sender,uid,True)
            elif kind == "team":
                team = self._teams.get(sender, {sender})
                if uid in self._teams or len(team) >= 6 or any(self.blocked(uid, u) for u in team):
                    return denied("队伍已变更，暂时无法加入。")
                team.add(uid)
                self._teams[uid] = self._teams[sender] = team
                self.refresh(*team)
            elif kind == "photo":
                self._photo[pair] = time.time()+120
        event = "accepted" if accept else "declined"
        self.emit(sender, "social", type=event, kind=kind, **{"from":self._card_for(sender, uid)},
                  message=p.card["name"] + (" 同意了邀请" if accept else " 婉拒了邀请"))
        return ok(message="已同意。" if accept else "已婉拒。", kind=kind, target=sender)

    def _read_world_weather(self):
        row = self.db.execute("""SELECT weather,revision,season_offset AS seasonOffset
            FROM world_weather JOIN world_season USING(id) WHERE id=1""").fetchone()
        if row is None:
            raise sqlite3.IntegrityError("Missing world sky")
        return dict(row)

    def _set_world_weather(self, p, data, *, change_season=False):
        # CampusRoom.action has authenticated this exact stream. Also check the
        # current account grant inside the write transaction, even for a tab
        # that was granted permission before an operator revoked it.
        if not self.campus_visits or self.online_users.get(p.uid) is not p:
            return denied("当前账号没有全服天气权限。")
        if not p.weather_admin:
            return denied("当前账号没有全服天气权限。")
        if change_season:
            index = data.get("season")
            if set(data) != {"season"} or type(index) is not int or not 0 <= index < len(SEASON_LABELS):
                return denied("季节选项无效。")
            choice = None
            message = "管理员已切换季节 · " + SEASON_LABELS[index]
        else:
            choice = data.get("weather")
            if set(data) != {"weather"} or not isinstance(choice,str) or choice not in WEATHER_LABELS:
                return denied("天气选项无效。")
            message = "管理员已切换天气 · " + WEATHER_LABELS[choice]
        try:
            self.db.execute("BEGIN IMMEDIATE")
            updated = self.db.execute("""UPDATE world_weather SET weather=COALESCE(?,weather),revision=revision+1
                WHERE id=1 AND EXISTS(SELECT 1 FROM weather_admins WHERE uid=?)""",
                (choice,p.uid)).rowcount
            if updated != 1:
                self.db.rollback()
                p.weather_admin = False
                self.refresh(p.uid)
                return denied("当前账号没有全服天气权限。")
            if change_season:
                # Shift the cycle, never the clock. The next 04:00 advances
                # by one season whether or not a player was connected.
                day = int(time.time()) // WORLD_DAY_SECONDS
                offset = (index - day) % len(SEASON_LABELS)
                self.db.execute("UPDATE world_season SET season_offset=? WHERE id=1", (offset,))
            current = self._read_world_weather()
            self.db.commit()
        except sqlite3.Error as exc:
            self.db.rollback()
            self._error("world_weather","write",exc)
            return denied("未能保存全服天色，请稍后重试。")
        # Replace the object to keep each peer's previous delta immutable.
        self.world_weather = current
        # A live event, separate from the durable snapshot. No sender ID,
        # replay on login, or extra client-side toast for the administrator.
        for uid in self.online_users:
            self.emit(uid, "social", type="notice", message=message)
        self.refresh()
        self._next_flush = 0
        return ok(worldWeather=current)

    def act(self, p, kind, data):
        if not p.pose:
            return denied("玉兰卡尚未同步，请稍后再试。")
        if not isinstance(kind, str) or not isinstance(data, dict):
            return denied()
        uid, now = p.uid, time.monotonic()
        if kind in self.extensions:
            # The per-session rolling window in CampusRoom.action applies
            # across plugins, including a small burst of study receipt ACKs.
            return self._extension(p,kind,data)
        if kind in ("setWeather","setSeason"):
            return self._set_world_weather(p,data,change_season=kind=="setSeason")
        if kind == "packMotion":
            if (getattr(p, "patches", 0) not in (2,3) or data.keys() != {"enabled"}
                    or type(data["enabled"]) is not bool):
                return denied("当前连接不支持省流模式。")
            # This connection only. No account, profile or shared state changes.
            p.patches = 3 if data["enabled"] else 2
            p.social_patch["packed"] = data["enabled"]
            return ok()
        if kind == "privacy":
            if not data or not data.keys() <= {"invisible","share","strangers"} or any(type(v) is not bool for v in data.values()):
                return denied()
            values = (data.get("invisible",p.invisible),data.get("share",p.share),data.get("strangers",p.strangers))
            self.db.execute("UPDATE accounts SET invisible=?,share=?,strangers=? WHERE uid=?", (*values,uid))
            previous_hidden = p.invisible
            if not previous_hidden and values[0]:
                self._save(p)  # Preserve the most recent visible nickname.
            p.invisible, p.share, p.strangers = values
            if previous_hidden and not p.invisible:
                self._save(p)  # The user explicitly made the card public again.
            if p.invisible:
                if self.campus_visits:
                    self._logins.pop(uid, None)
                    self.db.execute("DELETE FROM public_logins WHERE uid=?", (uid,))
                self._leave_team(uid)
                self._drop_pending(uid)
            if not p.strangers:
                self._invites = {k:r for k,r in self._invites.items()
                                 if r[1] != uid or self.friends(r[0],uid)}
            self.refresh()
            return ok(message="隐私设置已保存。")
        if kind == "respond":
            return self._respond(p,data)
        if kind == "leaveTeam":
            self._leave_team(uid)
            self.refresh()
            return ok(message="已退出队伍。")
        if kind == "line":
            line = data.get("line")
            if type(line) is not int or not self._move_line(p,line):
                return denied("该线路已满或不可用。")
            return ok(line=line, message="已进入第 " + str(line) + " 线。")
        target = data.get("target")
        if not isinstance(target,str) or len(target) > 32 or target == uid:
            return denied("找不到这位同学。")
        pair = tuple(sorted((uid,target)))
        if kind == "remove":
            self.db.execute("DELETE FROM friendships WHERE a=? AND b=?", pair)
            self._friendship(uid,target,False)
            self._drop_pending(uid,target)
            self.refresh(uid,target)
            return ok(message="已移除好友。")
        if kind == "block":
            value = data.get("blocked",True)
            if type(value) is not bool or not (self.visible(uid,target) or target in self._blocks.get(uid,()) or self.friends(uid,target)):
                return denied("找不到这位同学。")
            directed = (uid,target)
            if value:
                label = (self._card_for(uid,target) or {}).get("name", "已屏蔽同学 · " + target[-4:])
                with self.db:
                    self.db.execute("BEGIN IMMEDIATE")
                    self.db.execute("INSERT OR IGNORE INTO blocks(actor,target) VALUES (?,?)", directed)
                    self.db.execute("INSERT OR IGNORE INTO block_labels(actor,target,nickname) VALUES (?,?,?)",
                                    (*directed,label))
                    self.db.execute("DELETE FROM friendships WHERE a=? AND b=?",pair)
                self._block_labels[directed] = label
                self._edge(self._blocks,uid,target,True)
                self._friendship(uid,target,False)
                if target in self._teams.get(uid,()):
                    self._leave_team(uid)
                self._drop_pending(uid,target)
            else:
                self.db.execute("DELETE FROM blocks WHERE actor=? AND target=?", directed)
                self._block_labels.pop(directed,None)
                self._edge(self._blocks,uid,target,False)
            self.refresh()
            return ok(message="已屏蔽。" if value else "已解除屏蔽。")
        if kind == "report":
            reason = data.get("reason","")
            if not clean_text(reason,120) or not reason.strip() or not (self.visible(uid,target) or target in self._blocks.get(uid,())):
                return denied("请用 1 到 120 个字描述情况。")
            if now - p.action_times.get("report", -60) < 20:
                return denied("举报已记录，请勿重复提交。")
            card = self._card_for(uid,target)
            if not card:
                return denied("找不到这位同学。")
            self.db.execute("INSERT INTO reports(created,actor,target,nickname,reason) VALUES (?,?,?,?,?)",
                            (int(time.time()),uid,target,card["name"],reason.strip()))
            p.action_times["report"] = now
            return ok(message="已提交给本房主审核。")
        if not self.visible(uid,target):
            return denied("这位同学暂时不在线。")
        if kind == "posePhoto":
            theme = data.get("theme")
            if data.keys() != {"target", "theme"} or theme not in PHOTO_THEMES:
                return denied("请从合影主题里选择一项。")
            if (not self.allowed(uid,target) or self._photo.get(pair,0) <= time.time() or
                    not self._scope_ok(uid,target)):
                return denied("发送主题需要双方在同一场景。合影约定从同意起有效 2 分钟，过期后请重新邀请。")
            a,b = p.pose,self.online_users[target].pose
            if abs(a["y"]-b["y"]) >= 35 or (a["x"]-b["x"])**2 + (a["z"]-b["z"])**2 > NEAR**2:
                return denied("离同学太远了，请先在附近会合。")
            if now - p.action_times.get(kind,-5) < 4:
                return denied("合影主题已送达，请稍后再试。")
            p.action_times[kind] = now
            self.emit(target,"social",type="posePhoto",theme=theme,**{"from":self._card_for(target,uid)})
            return ok(message="合影主题已送达。")
        if kind in ("hello","friend","invite"):
            op = data.get("kind") if kind == "invite" else kind
            if kind == "invite" and op not in ("photo","team"):
                return denied("请使用对应的活动面板。")
            if now - p.action_times.get(op,-1) < .88:
                return denied("请稍等一秒再邀请。")
            p.action_times[op] = now
            return self._request(p,target,op,now)
        if kind == "meet":
            other = self.online_users[target]
            dorm = other.pose["room"] == "dorm"
            routes = self._call("dorm", "meeting_routes", uid, default={}) if dorm else {}
            if not (self._shared(uid, target, routes) or self._open_visit(uid, target)):
                return denied("对方未向你开放精确地点，可以先约在公共地标。")
            # Admission and the first position in the room are separate
            # requests. Never send a roommate back to the last campus sample
            # while the target has already been admitted to a private room.
            if not dorm and self._scope(target):
                return denied("对方正在进出寝室，请稍后再传送。")
            if dorm and not self._scope_ok(uid, target):
                # Old clients cannot complete admission. Only an explicit
                # teleport may change the viewer's room, never a card lookup.
                if data.get("enterDorm") is not True:
                    return denied("请先进入对方所在的寝室。")
                result = self._extension(p, "dorm", dict(op="entry", visit=routes[target] == "visit", switch=True))
                if not result["ok"]:
                    return result
                return ok(pos=json.loads(other.pose_bytes), line=p.line, dorm=result["dorm"])
            if not dorm and not self._move_line(p,other.line):
                return denied("对方线路已满，请稍后再试。")
            return ok(pos=json.loads(other.pose_bytes), line=p.line)
        return denied("该服务未启用。")
