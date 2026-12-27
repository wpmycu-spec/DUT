"""Offline database compatibility and block label regression, without servers.

python3 -B tests/network_blocks.py
"""
from __future__ import annotations

from pathlib import Path
import secrets
import sqlite3
import tempfile

from network_perf import social
from network_privacy import act, enter, flush, move


def run(path):
    keys = [secrets.token_hex(32) for _ in range(2)]
    # A previous host stored just the directed edge, not the name at the time.
    with sqlite3.connect(path) as db:
        db.executescript("""
            CREATE TABLE blocks(
                actor TEXT NOT NULL, target TEXT NOT NULL, PRIMARY KEY(actor,target));
            CREATE TABLE accounts(
                uid TEXT PRIMARY KEY, fingerprint BLOB NOT NULL UNIQUE, card TEXT NOT NULL DEFAULT '{}',
                invisible INTEGER NOT NULL DEFAULT 0, share INTEGER NOT NULL DEFAULT 0,
                strangers INTEGER NOT NULL DEFAULT 1);
            INSERT INTO blocks VALUES ('student_a', 'student_b');
        """)
        for key,uid in zip(keys, ("student_a","student_b")):
            db.execute("INSERT INTO accounts(uid,fingerprint) VALUES (?,?)",
                       (uid,social.sha256(key.encode("ascii")).digest()))
    db.close()
    w = social.Community(path, modules=())
    a,b = [enter(w, key, name) for key, name in zip(keys, ("甲","已改名"))]
    row, = w.state(a)["blocked"]
    assert row == dict(id=b.uid, name="已屏蔽同学 · "+b.uid[-4:])
    assert [r[1] for r in w.db.execute("PRAGMA table_info(blocks)")] == ["actor","target"]
    assert tuple(w.db.execute("SELECT * FROM blocks").fetchone()) == (a.uid,b.uid)
    act(w, a, "block", target=b.uid, blocked=False)
    assert not w.state(a)["blocked"]
    move(w, b, "屏蔽时昵称", kp=100, motto="原签名")
    act(w, a, "block", target=b.uid)
    flush(w)
    expected = [{"id":b.uid, "name":"屏蔽时昵称"}]
    assert w.state(a)["blocked"] == expected
    a.social_patch.clear()
    move(w, b, "后来的昵称", kp=126, motto="后来的签名")
    b.last_save -= 21
    flush(w)
    assert w.state(a)["blocked"] == expected
    assert "blocked" not in a.social_patch
    assert not w.state(b)["people"] and not w.state(a)["people"]
    act(w, a, "report", target=b.uid, reason="检查屏蔽时名称")
    assert w.db.execute("SELECT nickname FROM reports").fetchone()[0] == "屏蔽时昵称"
    w.leave(a)
    w.leave(b)
    w.close()
    w = social.Community(path, modules=())
    a,b = [enter(w, key, name) for key, name in zip(keys, ("甲","新昵称"))]
    assert w.state(a)["blocked"] == expected
    act(w, a, "block", target=b.uid, blocked=False)
    assert w.state(a)["people"][0]["name"] == "新昵称"
    assert not w.db.execute("SELECT * FROM block_labels").fetchall()
    act(w, a, "block", target=b.uid)
    assert w.state(a)["blocked"] == [{"id":b.uid,"name":"新昵称"}]
    w.close()
    print("PASS  previous database, frozen labels, reports, reconnect, unblock and re-block")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as work:
        run(Path(work) / "campus.sqlite3")
