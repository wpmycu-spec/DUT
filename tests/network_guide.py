"""Local checks of the LAN wizard. No private-network port is ever opened.

python -B tests/network_guide.py
"""
from __future__ import annotations

import contextlib
import ctypes
import errno
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import Mock, patch

from network_world import ROOT, Student, room, wait
import lan_guide as guide


class Guide(unittest.TestCase):
    def setUp(self):
        d = tempfile.TemporaryDirectory(prefix="dut guide ")
        self.addCleanup(d.cleanup)
        self.dir = Path(d.name)
        self.page = self.dir / room.PAGE
        self.page.write_text('<!doctype html><head><meta charset="utf-8"></head><body>云游大工</body>',encoding="utf8")
        self.out = []

    def test_inventory_and_bind_do_not_resolve_or_connect(self):
        with contextlib.ExitStack() as stack:
            for name in ("getfqdn","gethostbyname","gethostbyaddr","getaddrinfo","create_connection"):
                stack.enter_context(patch.object(socket,name,side_effect=AssertionError(name)))
            for host,(bits,label) in guide.interfaces(room.address).items():
                self.assertNotEqual(host,guide.LOCAL)
                self.assertGreaterEqual(bits,24)
                self.assertLessEqual(bits,30)
                self.assertTrue(not label or label.isprintable())
                room.address(host,bits)
            with room.CampusRoom(self.page,modules=()) as h:
                self.assertEqual(h.server_name,guide.LOCAL)
                self.assertEqual(h.server_port,h.server_address[1])

    def test_local_inventory_filters(self):
        data = [
            ("127.0.0.1",8,"loopback"), ("0.0.0.0",16,"any"),
            ("192.0.2.1",24,"documentation"), ("169.254.1.10",16,"link local"),
            ("172.16.7.1",16,"LAN\n\x1b"), ("172.16.7.1",25,"Wi-Fi\u202e"),
            ("192.168.4.56",24,"家里"), ("10.8.4.2",8,"Wi-Fi"),
            ("10.8.4.9",32,"single address")
        ]
        with patch.object(guide.sys,"platform","linux"), patch.object(guide,"_unix_addresses",return_value=data):
            self.assertEqual(guide.interfaces(room.address), {
                "172.16.7.1":(25,"Wi-Fi"), "192.168.4.56":(24,"家里"), "10.8.4.2":(24,"Wi-Fi")
            })
        with patch.object(guide.sys,"platform","linux"), patch.object(guide,"_unix_addresses",side_effect=OSError()):
            self.assertEqual(guide.interfaces(room.address),{})

    def test_windows_and_mac_native_record_layouts(self):
        # Simulate the documented x64/x86 OS records on other platforms.
        # This checks field offsets, not access to a physical Windows/Mac NIC.
        c=ctypes
        wide=c.sizeof(c.c_void_p)==8
        def pointer(base,offset,value):
            c.c_void_p.from_address(base+offset).value=value
        def field(base,offset,value):
            c.c_uint32.from_address(base+offset).value=value
        name=c.create_unicode_buffer("无线网络")
        def win(family,flags,reserved,buf,size):
            self.assertEqual((family,flags,reserved),(socket.AF_INET,14,None))
            base=c.addressof(buf)
            unicast,ipv4=base+512,base+1024
            field(base,0,256)
            pointer(base,24 if wide else 16,unicast)
            pointer(base,72 if wide else 40,c.addressof(name))
            field(base,104 if wide else 68,1)
            field(unicast,0,64)
            pointer(unicast,16 if wide else 12,ipv4)
            field(unicast,24 if wide else 16,16)
            field(unicast,40 if wide else 28,4)
            field(unicast,56 if wide else 44,27)
            c.memmove(ipv4,b"\x02\x00\x00\x00\xc0\xa8\x0b\x05",8)
            return 0
        api=Mock()
        api.GetAdaptersAddresses.side_effect=win
        with patch.object(c,"WinDLL",return_value=api,create=True):
            self.assertEqual(list(guide._windows_addresses()),[("192.168.11.5",27,"无线网络")])
        holder=c.create_string_buffer(1024)
        def darwin(byref):
            base=c.addressof(holder)
            c.cast(byref,c.POINTER(c.c_void_p))[0]=base
            pointer(base,8 if wide else 4,base+256)
            field(base,16 if wide else 8,1)
            pointer(base,24 if wide else 12,base+512)
            pointer(base,32 if wide else 16,base+768)
            c.memmove(base+256,b"en0\x00",4)
            c.memmove(base+512,b"\x10\x02\x00\x00\x0a\x08\x00\x12",8)
            c.memmove(base+768,b"\x10\x02\x00\x00\xff\xff\xff\x80",8)
            return 0
        libc=Mock()
        libc.getifaddrs.side_effect=darwin
        with patch.object(guide.sys,"platform","darwin"), patch.object(c,"CDLL",return_value=libc):
            self.assertEqual(list(guide._unix_addresses()),[("10.8.0.18",25,"en0")])
            libc.freeifaddrs.assert_called_once()

    def test_choice_requires_explicit_lan_consent(self):
        options={"192.168.1.42":(24,"Wi-Fi"),"10.3.4.7":(27,"en0")}
        def choose(*values,rows=options):
            answer=iter(values)
            with patch.object(guide,"interfaces",return_value=rows):
                return guide.choose(room.address,lambda _:next(answer),self.out.append)
        self.assertEqual(choose(""),("127.0.0.1",24,True))
        self.assertEqual(choose("1"),("127.0.0.1",24,True))
        self.assertIsNone(choose("2","0"))
        self.assertEqual(choose("2","",""),("127.0.0.1",24,True))
        self.assertEqual(choose("2","1"),("192.168.1.42",24,False))
        self.assertEqual(choose("3","2"),("10.3.4.7",27,True))
        self.assertEqual(choose("10.3.4.7","1"),("10.3.4.7",27,False))
        self.assertEqual(choose("172.23.4.58","1",rows={}),("172.23.4.58",24,False))
        self.assertIsNone(choose("0.0.0.0","127.0.0.2","192.168.1.255","https://no.invalid","0",rows={}))
        self.assertIn("192.168.1.0/24","\n".join(self.out))
        self.assertIn("未加密","\n".join(self.out))

    def test_read_eof_and_conflict(self):
        for answers,err in ((["2"],None),(["2","1"],errno.EADDRNOTAVAIL),([""],errno.EADDRINUSE)):
            def read(prompt):
                if not answers:
                    raise EOFError
                return answers.pop(0)
            create=Mock(side_effect=OSError(err,"bind") if err else AssertionError("unconfirmed"))
            with patch.object(guide,"interfaces",return_value={"192.168.1.42":(24,"Wi-Fi")}):
                guide.run(room.address,create,19490,read,self.out.append)
            self.assertEqual(create.call_count,int(err is not None))
        self.assertIn("端口已被使用","\n".join(self.out))
        self.assertIn("没有绑定在本机","\n".join(self.out))

    def test_real_console_on_loopback(self):
        with room.CampusRoom(self.page,modules=(),public_world=True,capacity=6) as h:
            opened=[]
            def launch(url):
                self.assertEqual(url,h.url)
                self.assertEqual(h.server_address[0],"127.0.0.1")
                self.assertFalse(h.peers)
                user=Student(h)
                user.move()
                wait(lambda:len(h.social.online())==1)
                opened.append(user)
                return True
            values=iter(["s","l","o","s","0","","0","0"])
            guide.console(h,lambda _:next(values),self.out.append,launch)
            self.assertEqual(len(opened),1)
            self.assertEqual(self.out.count(h.url),2)
            self.assertIn("当前在线 0 / 6 人。",self.out)
            self.assertIn("当前在线 1 / 6 人。",self.out)
            self.assertIn("默认加入「主世界」","\n".join(self.out))
            self.assertIn("单人漫游","\n".join(self.out))
            self.assertNotIn(opened[0].uid,"\n".join(self.out))
        opened[0].close()

    def test_private_invitation_is_explicit(self):
        with room.CampusRoom(self.page,modules=(),public_world=False) as h:
            guide.console(h,lambda _:"0",self.out.append)
            self.assertIn("加入房间","\n".join(self.out))
            self.assertNotIn("默认加入","\n".join(self.out))

    def test_script_layouts(self):
        for layout in ("source","release"):
            root=self.dir/layout
            game=root/"云游大工" if layout=="source" else root
            tools=root/"tools" if layout=="source" else root
            tools.mkdir(parents=True)
            game.mkdir(exist_ok=True)
            for name in ("start-world.cmd","start-lan.cmd","start-world.sh","start-lan.sh"):
                shutil.copy2(ROOT/name,root/name)
            for name in ("room.py","social.py","lan_guide.py"):
                shutil.copy2(ROOT/"tools"/name,tools/name)
            shutil.copy2(self.page,game/room.PAGE)
            if os.name=="nt":
                cmd=["cmd.exe","/d","/c",str(root/"start-lan.cmd")]
            else:
                cmd=["sh",str(root/"start-lan.sh")]
            def run(args,entry):
                return subprocess.run(cmd+args,input=entry,timeout=16,capture_output=True,cwd=self.dir,
                                      text=True,encoding="utf-8",env={**os.environ,"PYTHONIOENCODING":"utf-8"})
            first=run(["--port","0"],"0\n")
            self.assertEqual(first.returncode,0,first.stderr)
            self.assertFalse((game/"campus.sqlite3").exists())
            start=run(["--port","0","--capacity","8"],"\ns\nl\n0\n")
            self.assertEqual(start.returncode,0,start.stderr)
            self.assertEqual(start.stdout.count("http://127.0.0.1:"),2)
            self.assertIn("当前在线 0 / 8 人。",start.stdout)
            self.assertIn("默认加入「主世界」",start.stdout)
            self.assertTrue((game/"campus.sqlite3").is_file())
            for args in (["--public-world"],["--legacy"],["--host","192.168.1.95"],["--lines"]):
                invalid=run(args,"0\n")
                self.assertEqual(invalid.returncode,2,invalid.stderr)


if __name__=="__main__":
    unittest.main(verbosity=2)
