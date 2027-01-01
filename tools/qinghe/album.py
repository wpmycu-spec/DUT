"""Print the actual front, side and rear GLB captures as a landscape cast book.

Run cards.py --all --ruler --album and midolan/card.py first. Each page is
a separate browser document, so an artist can reprint one character at a time.
"""
import argparse
from dataclasses import dataclass
from functools import lru_cache
from html import escape
from pathlib import Path
import sys

from PIL import Image
from playwright.sync_api import sync_playwright

from cast import CAST, SERVICE

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import view


@dataclass(frozen=True)
class Design:
    roman: str
    accent: str
    palette: str
    caption: str
    detail: str


# Keep this order in sync with the two rows of src/campus_cast.js.
NOTES = {
    'qinghe': Design('QINGHE', '4E78B0', '503132 A1C6F9 FCFBEE 263451 EBC760',
                     '晴空蓝与一颗星', '蓝色发结束起高马尾。外套上留了一颗金星，球袜上的双线与百褶裙边相呼应。'),
    'midolan': Design('MIDOLAN', '76668C', '231F2B E3DDF3 CCBFD6 F9F6F1 545066',
                      '淡藤色的长发', '弯角藏在层层发束里，侧面能看见完整的弧线。白色风琴褶从领结下方一直排到腰封。'),
    'yuning': Design('YUNING', '417E66', '442930 9AC4A1 C2E2BA FFFFF5 E5AD51',
                     '雏菊开在裙边', '一朵小雏菊别在额角。更多小花散落在两层裙摆之间，袖口也缀了一圈奶白色滚边。'),
    'linyue': Design('LINYUE', '277061', '2E2023 105044 FFFAF1 D99745 202135',
                     '球场上的深绿', '球衣套在白色短袖外，领口露出两圈暖黄。胸口绣着一只小篮球，腕上戴着黑色运动表。'),
    'jiangxu': Design('JIANGXU', '625E82', '2B2231 393843 F9F8F5 5E7296 CABEC0',
                      '一枚银色拨片', '敞开的炭灰衬衫里是白色短袖。银色拨片垂在胸口，旁边的口袋缝了一枚小音符。'),
    'xiacheng': Design('XIACHENG', 'AC6721', '79442F FCDD84 FFF8E8 739BC5 E99638',
                       '两枚柠黄发夹', '短发沿着下颌向内收。两枚发夹、短款连帽衫和鞋边都用了明亮的柠檬黄，手腕多了一串橘色珠子。'),
    'zhixia': Design('ZHIXIA', 'A05860', '794135 EAA7A6 F8E8C8 D1A059 B98478',
                     '细金框与麻花辫', '碎发从镜腿旁边垂下来，后面的长发编成一束。针织开衫上有细密的麻花纹，配一条象牙白长裤。'),
    'taotao': Design('TAOTAO', 'A03649', '4F2831 BF2338 FBEDD5 212234 E0464A',
                     '一对小樱桃', '红发圈在头顶绕了几道，耳边留出轻薄的碎发。夹克上的小樱桃、袜口条纹和高帮鞋串起同一种红色。'),
    'chenzhou': Design('CHENZHOU', '4C6C92', '412D2F 9FBAE5 F7F3EA D8BF9E 73513E',
                       '卷起的蓝衬衫袖口', '细框眼镜下是一双偏灰的眼睛。衬衫袖口向上折了两道，举起相机时，腕表刚好露在外面。'),
    'wenyu': Design('WENYU', 'AE5C22', '342426 F18B23 282537 4E4643 CF9144',
                    '山路上的亮橙', '深色肩片连着立领，胸前斜插袋的拉链收在一侧。裤管在脚踝束紧，露出登山鞋的系带和厚底。'),
    'guard': Design('CHENG YAN', '3D5983', '292733 192A43 637FA7 B6C9DE E9EDF2',
                    '帽檐下的目光', '硬挺的帽檐与平直的肩线相接。胸前的对讲机、臂章和反光条把藏蓝色的制服分成几块。'),
    'guardF': Design('SU LAN', '53618C', '3E2D36 212B48 AFBFD5 586D9B E5D8BF',
                     '收进帽后的发束', '鬓发贴着脸颊，后发收在帽沿下。银色细绳沿胸前垂下，另一侧是护卫队的盾形徽章。'),
    'coach': Design('LU XIAO', '306260', '2E2326 193648 41746E 9AD5C5 E7F4E7',
                    '跑道边的哨声', '短发向上梳，额前露出发际线。薄荷绿的细线横贯胸前，金属哨子垂在拉链上。'),
    'chef': Design('HE', '496688', '302A32 FAFAF6 25415F 171E35 B93633',
                   '一方红领巾', '白色厨师帽下压着一圈深色边线。红领巾系在双排扣上方，腰间围着宽宽的深蓝色围裙。'),
    'baker': Design('MAI RUI', 'AD5A39', '733734 B85638 FCE4BC 4E3532 E0AE6B',
                    '刚出炉的麦穗', '头巾和斜襟上衣都用了烤栗色。短围裙沿腰线系紧，一穗麦子从口袋边探出来。'),
    'barista': Design('QIU RAN', '27705C', '54332E 135046 E9D8B6 3C343D E2AB54',
                      '松绿色围裙', '短发由一条窄发带固定。围裙正面留了一只大口袋，胸前的小白花点在深绿色上。'),
    'shirt': Design('GU RAN', '866C50', '553537 C7B092 E6D3BA 3F3541 35624C',
                    '书架间的菱格纹', '圆眼镜配米咖色开衫。浅色菱格从胸前延伸到背后，绿色名牌靠在胸口。'),
    'alumna': Design('SHU YAO', '415D96', '432B43 101935 244C93 EDBB65 FCF8F2',
                     '帽穗落在一侧', '卷起的发尾停在蓝色垂布上方。礼袍下摆向外展开，金线沿着袖口和袍边各走了一圈。'),
    'graduate': Design('GRADUATION', '385B89', '55352E 151E3F 2F5091 D5AB5F FFFAF2',
                       '学士帽与蓝色垂布', '方帽下方留出镜框的空间。深色学士袍从肩膀直垂到小腿，露出西裤和深棕色皮鞋。'),
    'bride': Design('WEN YING', 'B07457', '482932 FFF9ED F7D998 C8917C DDA8A2',
                    '象牙白的长裙', '几缕卷发垂在脸颊两侧。泡袖与裙边都绣了小花，侧面能看见向后铺开的裙裾。'),
    'groom': Design('WEDDING', '49567A', '191826 1C2C50 F6F6F1 CB2540 518359',
                    '红领结与一枝花', '头发向后梳起，露出眉眼。深蓝色礼服收出腰线，一朵红色胸花落在翻领旁。'),
}
PLAYABLE = list(NOTES)[:10]
SUPPORT = list(NOTES)[10:]
GUESTS = {
    'midolan': ('米多岚', '特邀角色', 165),
    'alumna': ('书瑶', '毕业典礼', 0),
    'graduate': ('男毕业生', '毕业典礼', 0),
    'bride': ('闻樱', '婚礼', 0),
    'groom': ('新郎', '婚礼', 0),
}


def identity(key):
    if key in GUESTS:
        return GUESTS[key]
    info = (CAST | SERVICE)[key]
    return info.name, info.club, info.height


BASE = """
*{box-sizing:border-box}
body{margin:0;background:#fbfaf6;color:#26354a;font-family:"Noto Sans CJK SC",sans-serif}
section{position:relative;overflow:hidden;background:#fbfaf6}
img{position:absolute;display:block}
small,header,footer,.caps{font:500 16px/1.3 Arial,"Noto Sans CJK SC",sans-serif;letter-spacing:3px}
header,footer{position:absolute;left:65px;right:65px;display:flex;align-items:center;gap:22px}
header{top:32px;padding-bottom:20px;border-bottom:1px solid #ced1cc}
footer{bottom:29px;border-top:1px solid #ced1cc;padding-top:19px;color:#637181}
header b{font:700 24px/1.3 "Noto Serif CJK SC";letter-spacing:5px}
header span:last-child,footer span:last-child{margin-left:auto}
small{color:var(--ink);font-weight:bold}
.star{width:22px;height:22px;background:var(--ink);clip-path:polygon(50% 0,62% 37%,100% 50%,62% 63%,50% 100%,38% 63%,0 50%,38% 37%)}
.left{position:absolute;left:65px;top:130px;width:445px;bottom:124px}
.portrait{height:486px;overflow:hidden;position:relative;background:linear-gradient(155deg,var(--fog),#f6f3ed);border-radius:232px 232px 0 0}
.portrait img{height:100%;left:50%;transform:translateX(-50%)}
h1,h2,p{margin:0}
h1{font:700 66px/1.2 "Noto Serif CJK SC";letter-spacing:8px}
.bio{margin-top:24px;display:flex;align-items:center;justify-content:space-between}
.bio div{line-height:1.9;text-align:right;font-size:21px;letter-spacing:2px}
h2{margin-top:17px;color:var(--ink);font:700 29px/1.5 "Noto Serif CJK SC";letter-spacing:3px}
p{font-size:22px;line-height:1.85;text-align:justify;color:#485767;margin-top:11px}
.paint{display:flex;position:absolute;bottom:0;width:100%;gap:10px}
.paint i{height:12px;flex:1;border:1px solid #06142516}
.figure{position:absolute;text-align:center;top:122px;bottom:100px}
.figure:before,.stand:before{content:"";width:65%;height:24px;position:absolute;border-radius:50%;bottom:56px;left:17.5%;
 background:radial-gradient(ellipse,#54463030,transparent 68%)}
.figure span{position:absolute;bottom:1px;left:0;right:0;letter-spacing:5px;font-size:20px}
.rule{position:absolute;left:550px;right:64px;border-bottom:1px solid #bfc5c354;}
.cover{width:1800px;height:802px;--ink:#AE623F;background:linear-gradient(145deg,#f4eee3,#fcfaf5 52%,#f4efec)}
.cover header{left:44px;right:44px;top:29px;padding-bottom:17px}
.cover header b{font-size:27px}
.cover header span{letter-spacing:3px}
.cover .stand{position:absolute;bottom:54px;text-align:center}
.stand:before{bottom:77px}
.stand strong{display:block;font:700 21px "Noto Serif CJK SC";letter-spacing:3px}
.stand small{font:400 12px "Noto Sans CJK SC";letter-spacing:1px;color:#586579}
.stand div{padding-top:13px;border-top:1px solid #ac98885c}
.faces{display:grid;position:absolute;top:111px;bottom:41px;left:52px;right:52px;
 grid-template-columns:repeat(5,1fr);gap:32px}
.faces figure{margin:0;display:flex;flex-direction:column;text-align:center}
.faces .portrait{flex:1;height:auto;border-radius:5px}
.faces strong{margin-top:12px;font:700 25px "Noto Serif CJK SC";letter-spacing:4px}
.faces small{font-size:15px;font-weight:400;letter-spacing:2px;color:#657180}
"""


def theme(key):
    return f'--ink:#{NOTES[key].accent};--fog:#{NOTES[key].accent}36'


@lru_cache(None)
def x_bounds(path):
    with Image.open(path) as im:
        x1, y1, x2, y2 = im.getbbox()
        if min(x1, y1, im.width - x2, im.height - y2) <= 0:
            raise ValueError(f'Clipped capture: {path.name} of {path.parent.name}')
        return x1, x2, im.width


def capture(path, width, floor, scale):
    x1, x2, w = x_bounds(path)
    left = width * .5 - (x1 + x2) * .5 * scale
    # Projected ruler height is always 1750 pixels with ground at y=1720.
    return (f'<img src="/{path.parent.name}/{path.name}" style="width:{w * scale}px;'
            f'left:{left}px;bottom:{floor - 30 * scale}px">')


def header(title, end):
    return (f'<header><i class="star"></i><b>云游大工</b><span>／　{title}</span>'
            f'<span>{end}</span></header>')


def portrait(key):
    return f'<div class="portrait" style="{theme(key)}"><img src="/{key}/bust.webp"></div>'


def cover(folder, keys):
    people = keys == PLAYABLE
    title = '可选角色' if people else '校园人物与典礼服装'
    main = '<section class="cover">' + header('人物图册　·　' + title, f'{len(keys)}　／　全身立姿')
    info = []
    for key in keys:
        name, job, h = identity(key)
        fit = h or (180 if key in ('graduate', 'groom') else 165)
        path = folder / key / 'axis0.png'
        x1, x2, _ = x_bounds(path)
        info.append((path, name, job, fit / 165, (x2 - x1) * fit / 165))
    # Reserve space for the widest curls, gowns and elbows. Use one scale
    # per lineup so that the different starting statures stay comparable.
    gap = 15 if people else 12
    scale = (1712 - (len(info) - 1) * gap) / sum(row[-1] for row in info)
    left = 44
    for path, name, job, fit, extent in info:
        width = extent * scale
        main += (f'<div class="stand" style="width:{width}px;left:{left}px">'
                 + capture(path, width, 89, scale * fit)
                 + f'<div><strong>{name}</strong><small>{job}</small></div></div>')
        left += width + gap
    return main + '</section>'


def faces():
    main = '<section class="cover" style="height:1000px">' + header('可选角色', '01 — 10　／　近景')
    return main + '<div class="faces">' + ''.join(
        f'<figure>{portrait(k)}<strong>{identity(k)[0]}</strong><small>{identity(k)[1]}</small></figure>'
        for k in PLAYABLE) + '</div></section>'


def sheet(folder, key):
    item = NOTES[key]
    name, job, h = identity(key)
    i = list(NOTES).index(key) + 1
    role = '可选角色' if i <= 10 else '校园人物' if i <= 17 else '典礼服装'
    label = f'{h} cm' if i <= 10 else role
    title = f'人物图册　／　{role}'
    main = f'<section style="width:1920px;height:1200px;{theme(key)}">'
    main += header(title, f'{item.roman}　　{str(i).zfill(2)} / 21')
    attribution = 'Asakitan · Midolan v015　／　MITNC 1.1' if key == 'midolan' else '云游大工　／　校园篇'
    main += (f'<div class="left">{portrait(key)}<div class="bio"><h1>{name}</h1>'
             f'<div>{job}<br><small>{label}</small></div></div><h2>{item.caption}</h2>'
             f'<p>{escape(item.detail)}</p><div class="paint">'
             + ''.join(f'<i style="background:#{c}"></i>' for c in item.palette.split()) + '</div></div>')
    spacing = 430
    paths = [folder / key / f'axis{a}.png' for a in (0, -90, 180)]
    scale = min(.515, min((spacing - 21) / (x_bounds(p)[1] - x_bounds(p)[0]) for p in paths))
    for n in (0, 825, 1650):
        main += f'<div class="rule" style="bottom:{168 + n * scale}px"></div>'
    for n, (path, title) in enumerate(zip(paths, ['正面', '侧面', '背面'])):
        main += (f'<div class="figure" style="width:{spacing}px;left:{556 + n * spacing}px">'
                 + capture(path, spacing, 68, scale) + f'<span>{title}</span></div>')
    return main + f'<footer><span>{attribution}</span><span>三维模型　／　正交视图</span></footer></section>'


def print_book(folder, destination):
    import pymupdf as pdf
    book = pdf.open()
    toc = []
    links = []
    with sync_playwright() as pw:
        browser = view.launch(pw, 'cpu')
        page = browser.new_page(viewport=dict(width=1920, height=1200), device_scale_factor=1.5)

        def route(request):
            path = request.request.url.partition('http://127.0.0.1/')[2]
            if not path:
                return request.fulfill(content_type='text/html', body='<!doctype html><meta charset=utf-8>')
            k, _, leaf = path.partition('/')
            if k not in NOTES or leaf not in ('axis0.png', 'axis180.png', 'axis-90.png', 'bust.webp'):
                return request.abort()
            request.fulfill(path=folder / k / leaf)

        page.route('**/*', route)
        page.goto('http://127.0.0.1/')

        def shot(html, filename, quality=96):
            page.evaluate("""async ([styles,markup])=>{
                document.body.innerHTML='<style>'+styles+'</style>'+markup;
                await document.fonts.ready;
                await Promise.all([...document.images].map(i=>i.decode()));
            }""", [BASE, html])
            return page.locator('section').screenshot(path=destination / filename, type='jpeg', quality=quality)

        def insert(img, level, title):
            current = book.new_page(width=960, height=600)
            current.draw_rect(current.rect, fill=(.976, .965, .946), color=None)
            current.insert_image(current.rect, stream=img)
            toc.append([level, title, len(book)])

        shot(faces(), 'Portraits.jpg')
        for keys, title, filename in ((PLAYABLE, '可选角色', 'Cast'), (SUPPORT, '校园人物与典礼服装', 'Scenes')):
            plate = shot(cover(folder, keys), filename + '.jpg')
            insert(plate, 1, title)
            index = len(book) - 1
            cells = page.locator('.stand').evaluate_all(
                'els=>els.map(e=>[e.getBoundingClientRect().left,e.getBoundingClientRect().right])')
            for i, key in enumerate(keys):
                label = identity(key)[0]
                number = list(NOTES).index(key) + 1
                shot_path = f'{number:02d}-{key}.jpg'
                insert(shot(sheet(folder, key), shot_path, 94), 2, label)
                links.append((index, *cells[i], len(book) - 1))
                print(shot_path, label, flush=True)
        browser.close()
    for home, left, right, target in links:
        x, dx = left * 960 / 1800, (right - left) * 960 / 1800
        book[home].insert_link(dict(kind=pdf.LINK_GOTO, page=target, **{'from': pdf.Rect(x, 132, x + dx, 499)}))
        book[target].insert_link(dict(kind=pdf.LINK_GOTO, page=home, **{'from': pdf.Rect(22, 6, 297, 44)}))
    # The use notice travels with the book in both metadata and the footer.
    book.set_metadata({'title': '云游大工 · 人物图册', 'subject':
                       '校园人物与典礼服装 · Midolan Atelier by Asakitan, LicenseRef-MITNC-1.1'})
    notice = HERE.parent / 'xiyu' / 'ATELIER-LICENSE.txt'
    book.embfile_add(notice.name, notice.read_bytes(), desc='Copyright (c) 2026 Asakitan · LicenseRef-MITNC-1.1')
    book.set_toc(toc)
    book.save(destination / 'Characters.pdf', garbage=3, deflate=True)
    book.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=Path)
    parser.add_argument('destination', type=Path)
    args = parser.parse_args()
    args.destination.mkdir(exist_ok=True, parents=True)
    print_book(args.folder, args.destination)
