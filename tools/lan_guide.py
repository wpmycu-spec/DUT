"""Optional console launcher. No service discovery, remote URL or web admin endpoint."""
from __future__ import annotations

import errno
import os
import socket
import sys
import threading

LOCAL = "127.0.0.1"


def _unix_addresses():
    """Read the OS interface list, including its netmasks. No DNS or packets."""
    import ctypes as c

    class Interface(c.Structure):
        pass

    link = c.POINTER(Interface)
    Interface._fields_ = [
        ("next", link), ("name", c.c_char_p), ("flags", c.c_uint),
        ("addr", c.c_void_p), ("mask", c.c_void_p)
    ]
    libc = c.CDLL(None, use_errno=True)
    libc.getifaddrs.argtypes = [c.POINTER(link)]
    libc.getifaddrs.restype = c.c_int
    libc.freeifaddrs.argtypes = [link]
    libc.freeifaddrs.restype = None
    head = link()
    if libc.getifaddrs(c.byref(head)):
        raise OSError(c.get_errno(), "getifaddrs")
    try:
        node = head
        while node:
            item = node.contents
            node = item.next
            if not item.addr or not item.flags & 1 or item.flags & 8:
                continue  # IFF_UP, not IFF_LOOPBACK
            # BSD sockaddr starts with a length byte. On Linux sa_family
            # occupies the first two bytes. IPv4 starts at byte 4 on both.
            raw = c.string_at(item.addr, 2)
            family = raw[1] if sys.platform == "darwin" else int.from_bytes(raw, sys.byteorder)
            if family != socket.AF_INET:
                continue
            addr = socket.inet_ntoa(c.string_at(item.addr+4, 4))
            prefix = 24
            if item.mask:
                mask = int.from_bytes(c.string_at(item.mask+4, 4), "big")
                if mask != (0xffffffff << (32-mask.bit_count())) & 0xffffffff:
                    continue
                prefix = mask.bit_count()
            yield addr, prefix, os.fsdecode(item.name or b"")
    finally:
        libc.freeifaddrs(head)


def _windows_addresses():
    """Read local IPv4 addresses via Windows IP Helper (Vista and newer)."""
    import ctypes as c

    class Address(c.Structure):
        _fields_ = [("data", c.c_void_p), ("size", c.c_int)]

    class Unicast(c.Structure):
        pass

    class Adapter(c.Structure):
        pass

    # Only the documented prefixes of IP_ADAPTER_*_LH are needed. Use
    # typed next pointers and the OS-reported lengths on both x86 and x64.
    u32, ptr = c.c_uint32, c.c_void_p
    Unicast._fields_ = [
        ("length", u32), ("flags", u32), ("next", c.POINTER(Unicast)),
        ("address", Address), ("origins", u32*2), ("state", u32),
        ("lifetimes", u32*3), ("prefix", c.c_ubyte)
    ]
    Adapter._fields_ = [
        ("length", u32), ("index", u32), ("next", c.POINTER(Adapter)),
        ("key", ptr), ("first", c.POINTER(Unicast)),
        ("anycast_multicast_dns_suffix_description", ptr*5),
        ("name", c.c_wchar_p), ("physical", c.c_ubyte*8),
        ("physical_size_flags_mtu_type", u32*4), ("status", u32)
    ]
    get_addresses = c.WinDLL("iphlpapi", winmode=0x800).GetAdaptersAddresses  # System32 only
    get_addresses.argtypes = [u32, u32, ptr, ptr, c.POINTER(u32)]
    get_addresses.restype = u32
    size = u32(16384)
    for _ in range(3):
        if size.value > 4*1024*1024:
            return
        buf = c.create_string_buffer(size.value)
        # GAA_FLAG_SKIP_ANYCAST | SKIP_MULTICAST | SKIP_DNS_SERVER.
        result = get_addresses(socket.AF_INET, 14, None, buf, c.byref(size))
        if result != 111:  # ERROR_BUFFER_OVERFLOW
            break
    if result:
        return
    node = c.cast(buf, c.POINTER(Adapter))
    while node:
        item = node.contents
        if item.length < Adapter.status.offset+4:
            return
        node = item.next
        if item.status != 1:  # IfOperStatusUp
            continue
        current = item.first
        while current:
            record = current.contents
            if record.length < Unicast.prefix.offset+1:
                break
            current = record.next
            data = record.address.data
            if (record.state != 4 or not data or record.address.size < 8 or
                    int.from_bytes(c.string_at(data, 2), "little") != socket.AF_INET):
                continue  # Only preferred, active IPv4 addresses.
            yield socket.inet_ntoa(c.string_at(data+4, 4)), record.prefix, item.name or ""


def interfaces(validate):
    """Always allow manual entry when local inventory APIs are unavailable."""
    result = {}
    try:
        if sys.platform == "win32":
            rows = _windows_addresses()
        elif sys.platform == "darwin" or sys.platform.startswith("linux"):
            rows = _unix_addresses()
        else:
            rows = ()
        for host, bits, name in rows:
            if host == LOCAL or not 1 <= bits <= 30:
                continue
            # A whole campus might be part of a large private subnet.
            # The beginner flow never widens the host's default /24.
            prefix = max(24, bits)
            try:
                validate(host, prefix)
            except ValueError:
                continue
            label = "".join(ch for ch in name if ch.isprintable()).strip()[:42]
            if host not in result or prefix > result[host][0]:
                result[host] = (prefix, label)
    except (ImportError, AttributeError, OSError, ValueError):
        pass
    return result


def choose(validate, read=input, show=print):
    show("\n云游大工  ·  和同学一起逛")
    show("一个人玩可直接打开「云游大工.html」。异地联机需要另行配置 HTTPS。")
    show("这里只读取本机网卡，不会搜索附近设备。请选实际连接同学的 Wi-Fi 或网线，避开 VPN。")
    while True:
        rows = interfaces(validate)
        show("\n  1   只在本机体验   " + LOCAL + "   默认")
        for index, (host, (_, name)) in enumerate(rows.items(), 2):
            show(f"  {index}   局域网   {host}   {name}")
        if not rows:
            show("未列出可用的私网地址。可在系统网络设置中查看本机私有 IPv4，手动输入。")
        which = read("输入编号或本机私有 IPv4，回车仅限本机，0 退出 > ").strip()
        if which == "0":
            return None
        if which in ("", "1", LOCAL):
            return LOCAL, 24, True
        selected = {str(i):host for i,host in enumerate(rows, 2)}
        host = selected.get(which, which)
        prefix = rows.get(host, (24, ""))[0]
        try:
            ip, network = validate(host, prefix)
        except ValueError:
            show("请选择列表中的编号，或填写本机 10.x、172.16–31.x、192.168.x 地址。")
            continue
        show(f"\n将使用本机 {ip}，仅允许来自 {network} 的连接。")
        show("局域网 HTTP 未加密。仅在可信网络使用，请勿将端口转发到公网。")
        show("  1   私有邀请　分享带码链接，重开换码")
        show("  2   主世界首页　允许该网段内所有能访问地址的人加入")
        mode = read("明确输入 1 或 2 开启局域网，回车返回，0 退出 > ").strip()
        if mode == "0":
            return None
        if mode in ("1", "2"):
            return host, prefix, mode == "2"


def _open(url):
    import webbrowser
    try:
        return webbrowser.open_new_tab(url)
    except (OSError, webbrowser.Error):
        return False


def console(room, read=input, show=print, launch=_open):
    """Local, foreground controls. No network path can call these functions."""
    demo = room.server_address[0] == LOCAL

    def link():
        if demo:
            show("\n本机体验地址，仅此电脑可以使用。")
        elif room.public_world:
            show("\n局域网主世界首页，请只分享给同一可信网段的同学。")
        else:
            show("\n局域网私有邀请，请复制含房间码的完整链接。重开房间需重新分享。")
        show(room.url)
        if room.public_world:
            show("入校时默认加入「主世界」，公开游戏名片和活动。入校前可切换为「单人漫游」。")
        else:
            show("私有邀请需在「同学在线」选择「加入房间」。")
        if demo:
            show("可用两个不同浏览器试玩。本机体验不提供扫码。")
        else:
            show("进入游戏后按 O，选择「同学在线 → 邀请同学」复制链接或让同学扫码。")
            show("若同学打不开，检查网段和 Wi-Fi 设备隔离。不要关闭防火墙。")

    def count():
        with room.gate:
            return len(room.social.online())

    thread = threading.Thread(target=room.serve_forever, args=(.15,), daemon=True)
    thread.start()
    try:
        show(f"\n云游大工  ·  已启动同一个世界，上限 {room.social.max_world} 人。")
        show("请保留本窗口。好友与寝室等记录在房主本机，请勿转发数据库。")
        link()
        while True:
            option = read("\nO 打开游戏　L 查看链接　S 在线人数　0 关闭房间 > ").strip().lower()
            if option == "o":
                if not launch(room.url):
                    show("没有找到可用浏览器，请复制链接到浏览器打开。")
                    link()
            elif option == "l":
                link()
            elif option == "s":
                show(f"当前在线 {count()} / {room.social.max_world} 人。")
            elif option in ("0", "q"):
                n = count()
                if n and read(f"还有 {n} 人在线，再输入 0 确认关闭，回车返回 > ").strip() != "0":
                    continue
                break
    finally:
        room.shutdown()
        thread.join(3)


def run(validate, create, port, read=input, show=print):
    try:
        while plan := choose(validate, read, show):
            try:
                server = create(*plan, port)
            except OSError as exc:
                if exc.errno == errno.EADDRINUSE or getattr(exc, "winerror", 0) == 10048:
                    show("端口已被使用，请检查是否已有房主窗口。可先关闭旧房间再重新启动。")
                    read("按回车退出 > ")
                    return
                if exc.errno == errno.EADDRNOTAVAIL or getattr(exc, "winerror", 0) == 10049:
                    show("该地址没有绑定在本机，请检查网络设置后重新选择。")
                    continue
                raise
            with server:
                console(server, read, show)
            show("房间已关闭。")
            return
    except (KeyboardInterrupt, EOFError):
        show("\n已退出开服向导。")
