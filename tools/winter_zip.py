"""Package the locally built HTML and an optional Windows Edge launcher."""
from pathlib import Path
import argparse
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
HTML = 'DUT-HD-10.html'
NOTES = """云游大工 · 凌水初雪 HD 10

先把整个压缩包解压到一个文件夹。

正常游玩
双击 DUT-HD-10.html，在封面点「开始漫游」。
用 W A S D 移动，鼠标转头，M 打开地图，Esc 关闭菜单。
无需联网。第一次搭建校园和准备光照需要几秒钟。
点右上角天气，打开「取景地图鉴」，可按季节筛选十二个机位。按 P 打开相机，拍照后选择封面或无字原片。
当前网页的相册会在刷新后清空，喜欢的照片请先保存。
在不同浏览器或文件路径之间移动时，可以通过手册的「设置帮助 → 存档与说明」导出并导入存档。

如果设备显存紧张，请先在行前设置中选择省电。下面的启动器仅供 Windows 兼容性排查。
可选的 DUT-Edge.cmd 会尝试让 Edge 使用 Windows 自带的 Direct3D WARP 运行同一份 WebGL 2 画面。
它会单独打开一个 Edge 窗口，使用 %LOCALAPPDATA%\\DUT-Winter\\Edge-WARP 作为独立资料夹。
正常浏览器的设置不会改变。两个窗口的游玩进度分开保存在本机，可通过手册导入或导出。
实际支持情况取决于 Edge 和系统版本。使用处理器绘制可能比显卡慢，游戏不会为此主动切到省电画面。
此启动器可用文本编辑器查看，不需要安装软件或管理员权限。
"""
def pack(src, dest):
    data = src.read_bytes()
    if b'HD 10' not in data or b'CAMPUS READY' not in data or any(
        t in data for t in (b'window.sessionEval', b'<!--ENGINE-->', b'window.firstResult')):
        raise ValueError('Expected a complete production build')
    launcher = (ROOT/'tools/edge-warp.cmd').read_text(encoding='ascii')
    if '%~dp0' + HTML not in launcher:
        raise ValueError('Mismatched launcher filename')
    entries = {HTML: data, 'DUT-Edge.cmd': launcher.replace('\n','\r\n').encode('ascii'),
               'README.txt': NOTES.replace('\n','\r\n').encode('utf-8-sig')}
    dest.parent.mkdir(exist_ok=True, parents=True)
    temp = dest.with_suffix('.part')
    with ZipFile(temp, 'w', ZIP_DEFLATED, compresslevel=9) as z:
        for key, value in entries.items():
            z.writestr(key, value)
    with ZipFile(temp) as z:
        assert z.testzip() is None and {k:z.read(k) for k in z.namelist()} == entries
    temp.replace(dest)
    print(dest, dest.stat().st_size)
if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--src', type=Path, default=ROOT/'云游大工/云游大工.html')
    ap.add_argument('--out', type=Path, default=ROOT/'dist/DUT-Winter.zip')
    args = ap.parse_args()
    pack(args.src,args.out)
