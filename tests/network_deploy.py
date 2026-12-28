"""Loopback-only deployment and privacy acceptance for the shared campus.

python -B tests/network_deploy.py
"""
from __future__ import annotations

import gzip
from http.client import HTTPConnection
import os
from pathlib import Path
import queue
import secrets
import shutil
import signal
import stat
import subprocess
import sys
import tempfile
import threading
import time
import unittest
from urllib.parse import urlsplit

from network_world import ROOT, SAMPLE, Student, room, server, wait


class Deployment(unittest.TestCase):
    def setUp(self):
        dest=tempfile.TemporaryDirectory(prefix="dut deployment ")
        self.addCleanup(dest.cleanup)
        self.folder=Path(dest.name)
        self.db=self.folder/"campus.sqlite3"
        self.page=self.folder/room.PAGE
        self.html='<!doctype html><html><head><meta charset="UTF-8"><title>云游大工</title></head></html>'
        self.page.write_text(self.html,encoding="utf8")

    def request(self,h,path,expected,headers=None,body=None,method=None,*,revalidate=False):
        c=HTTPConnection(*h.server_address,timeout=4)
        try:
            c.request(method or ("POST" if body is not None else "GET"),path,body,headers or {})
            r=c.getresponse()
            data=r.read()
            self.assertEqual(r.status,expected,(path,r.status,data[:80]))
            if revalidate:
                self.assertEqual(r.getheader("Cache-Control"),"private, no-cache, must-revalidate")
                self.assertEqual(r.getheader("Vary"),"Accept-Encoding")
                self.assertRegex(r.getheader("ETag"),r'^"[0-9a-f]{64}"$')
                self.assertTrue(r.getheader("Date"))
            else:
                self.assertEqual(r.getheader("Cache-Control"),"no-store")
                self.assertIsNone(r.getheader("ETag"))
            self.assertIsNone(r.getheader("Access-Control-Allow-Origin"))
            self.assertEqual(r.getheader("Referrer-Policy"),"no-referrer")
            return r,data
        finally:
            c.close()

    def test_open_origin(self):
        domain="https://room.example.org"
        with server(self.page,public_origin=domain) as h:
            self.assertEqual(h.url,domain+"/")
            self.assertEqual(h.server_address[0],"127.0.0.1")
            headers={"Host":"room.example.org","X-Forwarded-Proto":"https"}
            r,html=self.request(h,"/",200,headers,revalidate=True)
            self.assertTrue(html.startswith(b'<!doctype html>'))
            self.assertIn(b'content="https://room.example.org/"',html)
            self.assertNotIn(b'?key=',html)
            # A graphics-only query must preserve the deployment's origin
            # marker without leaking into invitation or session handling.
            lite,copy=self.request(h,"/?lite=1",200,headers)
            self.assertEqual(copy,html)
            self.assertEqual(lite.getheader("Content-Security-Policy"),r.getheader("Content-Security-Policy"))
            _,empty=self.request(h,"/?lite=1",200,headers,method="HEAD")
            self.assertEqual(empty,b"")
            for invalid in ("/?lite=0","/?lite=1&id=student_a","/?key=123456&lite=1","/events?lite=1"):
                self.request(h,invalid,404,headers)
            self.assertEqual(r.getheader("Permissions-Policy"),"geolocation=()")
            self.assertEqual(r.getheader("X-Frame-Options"),"DENY")
            self.assertIn("connect-src 'self'",r.getheader("Content-Security-Policy"))
            headers["If-None-Match"]=r.getheader("ETag")
            self.request(h,"/",304,headers,revalidate=True)
            for bad in ({}, {"Host":h.host}, {**headers,"Origin":"https://other.example.org"},
                        {**headers,"Host":"other.example.org"}, {**headers,"X-Forwarded-Proto":"http"}):
                self.request(h,"/",403,bad)
            for path in ("/campus.sqlite3","/campus.sqlite3-wal","/room.py","/social.py",
                         "/community_dorm.py","/reports","/admin","/?key=123456","/other.html"):
                self.request(h,path,404,headers)
            auth={**headers,room.SESSION:secrets.token_hex(16)}
            self.request(h,"/events?id=student_a",403,auth)
            self.request(h,"/events?id=student_a",403,{**auth,room.ACCOUNT:"not-an-account"})
            self.request(h,"/events?id=student_a",403,{**auth,room.ACCOUNT:secrets.token_hex(32),
                                                          "Origin":"https://other.example.org"})
            hdr={**auth,"Content-Type":"application/json"}
            self.request(h,"/act?id=student_a",403,hdr,b"{}")
            self.request(h,"/act?id=student_a",403,{**hdr,"Origin":"null"},b"{}")
            hdr["Origin"]=domain
            self.request(h,"/act?id=student_a",413,hdr,b" "*8193)
            self.request(h,"/act?id=student_a",422,hdr,b'{"kind":"x","payload":{},"payload":{}}')
            self.request(h,"/act?id=student_a",422,hdr,b'{"kind":"x","payload":{"value":NaN}}')
            self.request(h,"/act?id=student_a",409,hdr,b'{"kind":"x","payload":{}}')
            self.assertFalse(h.peers)
        self.assertEqual(self.page.read_text(encoding="utf8"),self.html)

    def test_public_ipv4_origin(self):
        origin = "https://8.8.8.8"
        self.assertEqual(room.https_origin(origin + ":443/"), origin)
        self.assertEqual(room.https_origin(origin + ":8443"), origin + ":8443")
        with server(self.page, public_origin=origin) as h:
            headers = {"Host": "8.8.8.8", "X-Forwarded-Proto": "https"}
            _, html = self.request(h, "/", 200, headers, revalidate=True)
            self.assertIn(b'content="https://8.8.8.8/"', html)
        for address in ("010.8.8.8", "256.8.8.8", "10.0.0.1", "100.64.0.1", "224.0.0.1"):
            with self.subTest(address=address), self.assertRaises(ValueError):
                room.https_origin("https://" + address)

    def test_explicit_keyed_mode(self):
        with server(self.page,public_world=False) as h:
            self.assertTrue(h.url.startswith("http://127.0.0.1:"))
            self.request(h,"/",403)
            _,html=self.request(h,"/?key="+h.key,200)
            self.assertIn(b'campus-service',html)
            self.assertNotIn(b'campus-world',html)
        with server(self.page) as h:
            self.assertEqual(h.url,h.origin+"/")
            self.request(h,"/",200,revalidate=True)
            self.request(h,"/",403,{"Origin":"http://127.0.0.1:1025" if h.server_port!=1025 else "null"})
            self.request(h,"/events?id=anon_test",403)
            self.request(h,"/act?id=anon_test",415,body=b"{}")
        with self.assertRaises(ValueError):
            room.CampusRoom(self.page, public_world=True,community=False)

    def test_page_update_keeps_world(self):
        with server(self.page) as h:
            student=Student(h)
            try:
                student.move()
                player=h.peers[student.pid]
                old_tag=h.tags[0]
                h.replace_page(self.html.replace("云游大工","新版校园").encode())
                response,body=self.request(h,"/",200,{"If-None-Match":old_tag},revalidate=True)
                self.assertIn("新版校园".encode(),body)
                self.assertIn(b'campus-world',body)
                self.assertNotEqual(response.getheader("ETag"),old_tag)
                self.assertEqual(gzip.decompress(h.compressed),body)
                with self.assertRaises(ValueError):
                    h.replace_page(b"")
                self.assertEqual(h.page,body)
                student.move(x=7)
                self.assertIs(h.peers[student.pid],player)
                self.assertEqual(player.pose["x"],7)
            finally:
                student.close()

    def test_conditional_page(self):
        with server(self.page) as h:
            plain,uncompressed=self.request(h,"/",200,revalidate=True)
            self.assertEqual(uncompressed,h.page)
            identity=plain.getheader("ETag")
            gzip_request={"Accept-Encoding":"deflate, GZip; q=0.8, br"}
            zipped,data=self.request(h,"/",200,gzip_request,revalidate=True)
            self.assertEqual(zipped.getheader("Content-Encoding"),"gzip")
            self.assertEqual(gzip.decompress(data),h.page)
            tag=zipped.getheader("ETag")
            self.assertNotEqual(tag,identity)
            for value in (tag,"W/"+tag,'W/"stale", '+tag,"*"):
                r,body=self.request(h,"/",304,{**gzip_request,"If-None-Match":value},revalidate=True)
                self.assertEqual(body,b"")
                self.assertIsNone(r.getheader("Content-Length"))
                self.assertEqual(r.getheader("ETag"),tag)
            mismatch,body=self.request(h,"/",200,{"If-None-Match":tag},revalidate=True)
            self.assertEqual(body,h.page)
            self.assertEqual(mismatch.getheader("ETag"),identity)
            self.request(h,"/",200,{**gzip_request,"If-None-Match":identity},revalidate=True)
            for value in ("gzip;q=0, *","gzip; q=0.00","gzip;q=bad","gzip;q=0.4, identity;q=1"):
                self.request(h,"/",304,{"Accept-Encoding":value,"If-None-Match":identity},revalidate=True)
            head,body=self.request(h,"/",200,gzip_request,method="HEAD",revalidate=True)
            self.assertEqual(body,b"")
            self.assertEqual(head.getheader("Content-Length"),str(len(data)))
            self.request(h,"/",304,{"If-None-Match":identity},method="HEAD",revalidate=True)
            for name in ("Cookie","Authorization",room.ACCOUNT,room.SESSION,room.CANDIDATE):
                self.request(h,"/",200,{name:"mock","If-None-Match":"*"})
            self.request(h,"/",501,{"If-None-Match":"*"},method="PUT")
            self.request(h,"/?key=123456",404,{"If-None-Match":"*"})
            self.request(h,"/favicon.ico",204,{"If-None-Match":"*"})
            self.request(h,"/events?id=anon_test",403,{"If-None-Match":"*"})
            # A real session still receives live messages, never cache metadata.
            peer=Student(h)
            self.assertEqual(peer.stream.getheader("Cache-Control"),"no-store")
            self.assertIsNone(peer.stream.getheader("ETag"))
            auth={**peer.headers,"If-None-Match":"*"}
            self.request(h,"/sync"+peer.tail,204,auth,room.social.encode(SAMPLE))
            self.request(h,"/chat"+peer.tail,204,auth,b'{"text":"ok"}')
            self.request(h,"/act"+peer.tail,200,auth,b'{"kind":"privacy","payload":{"share":false}}')
            self.request(h,"/",304,{"If-None-Match":identity},revalidate=True)
            self.request(h,"/leave"+peer.tail,204,auth,b"")
            peer.close()
        for community in (False,True):
            with server(self.page,community=community,public_world=False) as h:
                path="/?key="+h.key
                self.request(h,path,200,{**gzip_request,"If-None-Match":"*"})
                self.request(h,path,200,{"If-None-Match":identity})
                self.request(h,"/",403,{"If-None-Match":identity})

    @unittest.skipUnless(os.name=="posix","TIME_WAIT port reuse is POSIX-specific")
    def test_fixed_port_restart(self):
        with server(self.page) as h:
            port=h.server_port
            # A live host must retain exclusive ownership of the endpoint.
            with self.assertRaises(OSError):
                with server(self.page,port=port):
                    self.fail("a second host bound the same endpoint")
            c=HTTPConnection(*h.server_address,timeout=4)
            try:
                c.request("GET","/")
                time.sleep(.12)  # Let the server send FIN first.
                r=c.getresponse()
                self.assertEqual(r.status,200)
                r.read()
            finally:
                c.close()
            old=h.url
            headers={"Accept-Encoding":"gzip"}
            first,_=self.request(h,"/",200,headers,revalidate=True)
            headers["If-None-Match"]=first.getheader("ETag")
        with server(self.page,port=port) as h:
            self.assertEqual(h.url,old)
            self.request(h,"/",304,headers,revalidate=True)
        self.page.write_text(self.html+"<!--new build-->",encoding="utf-8")
        with server(self.page,port=port) as h:
            changed,html=self.request(h,"/",200,headers,revalidate=True)
            self.assertNotEqual(changed.getheader("ETag"),headers["If-None-Match"])
            self.assertIn(b"new build",gzip.decompress(html))

    def test_local_report_queue(self):
        with server(self.page) as h:
            a,b = Student(h),Student(h)
            a.move(name="甲")
            b.move(name="乙")
            wait(lambda:a.uid in b.people)
            a.post("chat",dict(text="不应写入数据库"))
            wait(lambda:b.messages)
            b.act("report",target=a.uid,reason="本机测试消息")
            a.close()
            b.close()
        if os.name=="posix":
            self.assertEqual(stat.S_IMODE(self.db.stat().st_mode)&0o077,0)
        raw=self.db.read_bytes()
        self.assertNotIn("不应写入数据库".encode(),raw)
        for value in (a.credential,b.credential,a.session,b.session):
            self.assertNotIn(value.encode(),raw)
        args=[sys.executable,"-B",str(ROOT/"tools/room.py"),"--database",str(self.db)]
        def run(*options):
            return subprocess.run(args+list(options),check=True,timeout=10,capture_output=True,
                                  env={**os.environ,"PYTHONIOENCODING":"utf-8"}).stdout.decode()
        output=run("--reports")
        self.assertIn("本机测试消息",output)
        self.assertNotIn(a.credential,output)
        self.assertNotIn("127.0.0.1",output)
        run("--resolve","1")
        self.assertEqual(run("--reports"),"")

    def test_modes_are_explicit(self):
        args=[sys.executable,"-B",str(ROOT/"tools/room.py")]
        for invalid in (["--legacy","--public-world"], ["--legacy","--lines"],
                        ["--public-world","--public-origin","https://room.example.org"],
                        ["--public-url","https://room.example.org","--public-origin","https://room.example.org"]):
            result=subprocess.run(args+invalid,timeout=5,capture_output=True)
            self.assertEqual(result.returncode,2)
        for invalid in ("https://room.example.org/path", "http://room.example.org", "https://127.0.0.1",
                        "https://user@room.example.org", "https://room.example.org/?key=abc"):
            with self.assertRaises(ValueError):
                room.https_origin(invalid)
        for invalid in ("0.0.0.0","192.0.2.1","127.0.0.2","192.168.1.255","172.32.1.1"):
            with self.assertRaises(ValueError):
                room.address(invalid,24)

    def start(self, layout):
        dest=self.folder/layout
        target=dest/"tools" if layout=="source" else dest
        game=dest/"云游大工" if layout=="source" else dest
        target.mkdir(parents=True)
        game.mkdir(exist_ok=True)
        for name in ("start-world.cmd","start-world.sh"):
            shutil.copy2(ROOT/name,dest/name)
        for name in ("room.py","social.py",*["community_"+n+".py" for n in room.social.MODULES]):
            shutil.copy2(ROOT/"tools"/name,target/name)
        shutil.copy2(self.page,game/room.PAGE)
        if os.name=="nt":
            cmd=["cmd.exe","/d","/c",str(dest/"start-world.cmd"),"--help"]
            subprocess.run(cmd,cwd=self.folder,timeout=12,check=True,capture_output=True)
            return
        cmd=["sh",str(dest/"start-world.sh"),"--public-world","--port","0"]
        p=subprocess.Popen(cmd,cwd=self.folder,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,
                           env={**os.environ,"PYTHONIOENCODING":"utf-8"},text=True,encoding="utf-8")
        lines=queue.Queue()
        def output():
            try:
                for line in p.stdout:
                    lines.put(line.strip())
            finally:
                lines.put(None)
        t=threading.Thread(target=output,daemon=True)
        t.start()
        seen=[]
        try:
            while True:
                line=lines.get(timeout=10)
                self.assertTrue(line,seen)
                seen.append(line)
                if line.startswith("http://"):
                    url=urlsplit(line)
                    break
            self.assertEqual(url.hostname,"127.0.0.1")
            self.assertFalse(url.query)
            c=HTTPConnection(url.hostname,url.port,timeout=3)
            try:
                c.request("GET","/")
                r=c.getresponse()
                self.assertEqual(r.status,200)
                self.assertIn(b'campus-world',r.read())
                self.assertTrue((game/"campus.sqlite3").is_file())
            finally:
                c.close()
        finally:
            if p.poll() is None:
                p.send_signal(signal.SIGINT)
            try:
                p.wait(6)
            except subprocess.TimeoutExpired:
                p.terminate()
                p.wait(5)
            t.join(3)
            p.stdout.close()
        self.assertEqual(p.returncode,0,seen)
        self.assertFalse(any(dest.rglob("__pycache__")))

    def test_launch_layouts(self):
        for layout in ("source","release"):
            with self.subTest(layout=layout):
                self.start(layout)


if __name__=="__main__":
    unittest.main(verbosity=2)
