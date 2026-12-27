"""Create the optional offline photo journal from in-game captures."""
from __future__ import annotations

import argparse
import base64
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CHAPTERS = [
    ("漫步凌水", [
        ("lake", "凌水湖", "沿着红跑道", "午后的湖面上，西边的红楼倒映在水里。沿着跑道慢慢走，木栈道从柳树后面伸了出来。", -322, -361),
        ("bridge", "修远路", "迎面开来一辆校车", "在桥头等车，远远就能看见彩虹桥的两道红拱。往前一点，斑马线接上人行道。", -397, -448),
        ("bus", "彩虹桥", "靠窗的位置", "下一站之前，先看看秋天。换到车窗边，金黄色的水杉从桥栏的空隙里露出来。", -460, -422),
        ("pine", "水杉路", "林间的木拱", "从伯川往东走。树干刷白的那一截、脚下的铺砖和头顶一连串的木拱，刚好指向同一个方向。", 96, 368),
        ("xishan", "西山生活区", "上坡的人，下坡的车", "跟着书包上山，和骑车下来的同学擦肩而过。想去七舍还要再爬一段。", -264, -38),
        ("slope", "西山银杏路", "银杏黄了", "七舍门外那排自行车还在。秋天从树顶一直落到鞋尖，金黄的叶子铺满两排树之间的小路。", -356.47, -75.63),
        ("night", "刘长春体育馆", "夜场亮灯了", "天色暗下来，体育馆的弧形屋顶还映着最后一点蓝。隔着玻璃能看到一排排亮起来的灯。", 314, 164),
        ("snow", "西南门", "下雪后的第一天", "冬天的树冠薄了，门后的红楼反倒显得更近。过马路前，记得看一眼路口的信号灯。", -109, 178),
    ]),
    ("报到路上", [
        ("letter", "录取通知书", "从一封信开始", "按下金色封口，展开这封写给新生的信。点一下右上角的红色书签，可以把带着自己昵称的通知书保存下来。", None, None),
        ("window", "凌水路", "从车里看大工", "坐上副驾驶，透过挡风玻璃看向前方。听见提醒时，往右边的校名石望一眼。", 396, 533),
        ("couple", "南门", "喜结「连理」", "「大连理工大学」里，哪两个字隔得最远？今天刚好够站下一对新人。报到后，还能回来帮他们拍张照片。", 349, 545),
        ("window2", "凌水路沿街", "认一认窗外的店", "选全程跟车，转过弯后再往左看。临街小店、公交站、路边的车，一家一家慢慢往后退。", 51, 302),
        ("ride", "主楼广场", "借辆单车", "从西南门进来，沿着书阳路走到广场。先试试响铃、转弯和刹车，再骑去上第一节课。", -4, 69),
    ]),
    ("同学之间", [
        ("study", "伯川图书馆", "旁边还有空位", "约个邻座，一起看书 25 分钟。时钟真的在走，这段时间也留给屏幕前的自己。", 8, 273),
        ("beam", "工程力学系楼", "再加一点载荷", "把集中力从跨中移开一点。看看两端的支座反力怎么变，再找一找挠度最大的位置。", -91, -218),
        ("dorm", "西山寝室", "留一盏灯", "四张床，四张桌子。放好家具，把室友叫回来，再拍一张大家都在的合照。", -359.44, -100.06),
        ("friends", "主楼广场", "毕业那天", "把学士帽戴端正，也可以等快门响的时候偷偷眨眼。留好照片，哪天再约在这里见。", -4, 69),
    ]),
    ("细节对照", [
        ("gate", "西南门", "沿着岗亭绕一圈", "站在岗亭和铁栏交接处，旧墙边曾经能看见对面马路。补上弧墙的收口以后，两端连到了同一面实墙。", -96, 147),
        ("rose", "彩虹桥东侧", "花从栏杆里长出来", "原先成团的绿篱挡住了围栏。沿修远路重新排立柱、横杆和花枝，让后面的坡地从枝叶间透出来。", -405, -447),
        ("steps", "西山宿舍", "走到台阶边上", "同一段楼梯，原先从左边和右边走上去，能数出不同的级数。沿斜坡重新接地，现在每一级都贯通到两侧扶手。", -551, -148),
        ("bo", "伯川图书馆", "抬头看一眼馆名", "把视线从南阶移到雨棚，看一看竖向的石柱和中间的玻璃窗。走完下面几级宽阶，再沿着正中的楼梯往上走。", 4, 259),
        ("rotor", "中心食堂", "门上的四个字", "从食堂正面走近一点。两侧是转门，中间的帘子上面写着「万事如意」。挡在左边门前的告示牌也挪开了。", -487, 10),
        ("cars", "工程力学系楼", "车轮落在斜坡上", "门前的车换上了车灯、轮毂和后视镜。停车时按四个轮子下的路面拟合朝向，靠外侧的轮胎也尽量贴地。", -91, -218),
        ("walkway", "凌水湖心亭", "接上最后一段扶手", "从跑道走向亭子，转弯时左手边曾空掉一截。现在扶手跟着木板的弧线拐弯，入口仍能进出。", -398, -327),
    ]),
]


def tiny_map():
    """Round the game's local metre coordinates for a small locator diagram."""
    world = json.loads((ROOT / 'assets/world.json').read_text(encoding='utf-8'))

    def points(poly):
        return ' '.join(f'{round(x/5)},{round(z/5)}' for x, z in poly)

    def line(rows, close):
        return ''.join('M' + points(r['p']) + ('Z' if close else '') for r in rows if r.get('p'))

    water = (q for q in world['areas'] if q['k'] == 'water')
    return f"""
    <path d="M{points(world['bound'])}Z" fill="#dae6db" stroke="#9ab8a7"/>
    <path d="{line(water, True)}" fill="#8abdc0"/>
    <path d="{line(world['roads'],False)}" stroke="#fffef3" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <path d="{line(world['buildings'],True)}" fill="#8da59a" fill-opacity=".6"/>
    """


def image(key):
    blob = (ROOT / 'docs/images' / (key + '.webp')).read_bytes()
    if not (blob[:4] == b'RIFF' and blob[8:12] == b'WEBP'):
        raise ValueError(key)
    return 'data:image/webp;base64,' + base64.b64encode(blob).decode('ascii')


def make():
    photos = []
    for chapter, (label, items) in enumerate(CHAPTERS):
        for key, place, title, caption, x, z in items:
            row = dict(group=chapter, place=place, title=title, text=caption,
                       image=image(key), x=x, z=z)
            if label == '细节对照':
                row['before'] = image(key + '0')
            photos.append(row)
    payload = dict(chapters=[name for name, _ in CHAPTERS], photos=photos)
    encoded = json.dumps(payload, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')
    return (ROOT / 'tools/showcase.html').read_text(encoding='utf-8').replace('@@DATA@@', encoded).replace('@@MAP@@', tiny_map())


if __name__ == '__main__':
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('--out', type=Path, default=ROOT / 'dist/云游大工-实机画册.html')
    dest = args.parse_args().out
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(make().encode('utf-8'))
    print(dest, dest.stat().st_size, 'bytes')
