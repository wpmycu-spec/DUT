"""Bind two sets of in-game JPEG exports and the native card thumbnails
to a local, network-free HTML contact sheet. Never reads the user's saves.
"""
from pathlib import Path
import argparse
from html import escape
import json
import re

import build


def booklet(wide, scenes, places, emblem, dest):
    """Lay out the A4 companion only when requested. HTML needs no browser."""
    from playwright.sync_api import sync_playwright
    import view

    page = build.read(Path(__file__).with_name('atlas-print.html'))
    photos = {v['id']: (i, s) for i, (v, s) in enumerate(zip(places, scenes), 1)}
    if sorted(re.findall(r'%%SHOT-([a-z]+)%%', page)) != sorted(photos):
        raise ValueError('Each scenic view needs exactly one place in the print edition')

    def photo(match):
        key = match[1]
        number, entry = photos[key]
        image = build.uri(wide / f'{key}-clean.jpg', 'image/jpeg')
        title = escape(entry['title'])
        return (f'<img src="{image}" alt="{title}"><div class="card">'
                f'<span class="no">{number:02d}</span><h3>{title}</h3>'
                f'<span class="badge">{entry["season"]} · {entry["sky"]}</span></div>')

    page = page.replace('%%EMBLEM%%', emblem).replace(
        '%%PORTRAIT%%', build.uri(build.assets/'winter/lake-portrait.webp', 'image/webp'))
    page = re.sub(r'%%SHOT-([a-z]+)%%', photo, page)
    with sync_playwright() as pw:
        browser = view.launch(pw, 'cpu')
        try:
            tab = browser.new_page(viewport={'width': 794, 'height': 1123})
            tab.context.set_offline(True)
            tab.emulate_media(media='print')
            tab.set_content(page, timeout=120000)
            tab.evaluate('document.fonts.ready')
            tab.evaluate('Promise.all([...document.images].map(img=>img.decode()))')
            if not tab.evaluate("""()=>[...document.querySelectorAll('article:not(.front)')].every(a=>{
              const rect=s=>a.querySelector(s).getBoundingClientRect();
              return rect('aside').bottom<rect('footer').top && a.scrollWidth<=a.clientWidth+1
            })"""):
                raise ValueError('Print layout overflows the page. Check CJK fonts and captions.')
            dest.parent.mkdir(exist_ok=True, parents=True)
            tab.pdf(path=dest, format='A4', prefer_css_page_size=True, print_background=True,
                    tagged=True, outline=True)
        finally:
            browser.close()
    print(dest, dest.stat().st_size, 'bytes')


def album(wide, tall, dest, pdf=None):
    if pdf and pdf.resolve()==dest.resolve():
        raise ValueError('Choose separate HTML and PDF paths')
    places=build.viewpoints()
    scenes=[]
    captures=[]
    for scene in places:
        key=scene['id']
        media={}
        for paper in ('clean','cover'):
            for orientation,source in (('wide',wide),('tall',tall)):
                src=source / f'{key}-{paper}.jpg'
                with src.open('rb') as image:
                    if image.read(2)!=b'\xff\xd8':
                        raise ValueError(f'Not a JPEG export: {src}')
                media[orientation+paper]=f'shot-{len(captures)}'
                captures.append(src)
        scenes.append(dict(title=scene['title'],tip=scene['tip'],portraitTip=scene['portraitTip'],
            sky=['晴昼','夕照','蓝调','星夜'][scene['time']],
            season=['春日','盛夏','金秋','初雪'][scene['season']],media=media,
            thumb=build.uri(build.assets/'views'/f'{key}.webp','image/webp')))
    story=build.read(build.src/'story.js')
    emblem=re.search(r'const campusEmblem=`(.+?)`;',story,re.S).group(1)
    page=build.read(Path(__file__).with_name('season-album.html'))
    page=page.replace('%%EMBLEM%%',emblem)
    payload=build.block(json.dumps(scenes,ensure_ascii=False,separators=(',',':')))
    before,after=page.replace('%%PHOTOS%%',payload).split('%%MEDIA%%')
    dest.parent.mkdir(exist_ok=True,parents=True)
    # Keep full exposures out of JSON.parse and avoid holding a second copy
    # of the entire album in memory while writing the single-file edition.
    with dest.open('w',encoding='utf8',newline='\n') as output:
        output.write(before)
        for i,src in enumerate(captures):
            output.write(f'<script type="text/plain" id="shot-{i}">')
            output.write(build.uri(src,'image/jpeg'))
            output.write('</script>\n')
        output.write(after)
    print(dest,dest.stat().st_size,'bytes',len(scenes),'places')
    if pdf:
        booklet(wide,scenes,places,emblem,pdf)


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('wide',type=Path)
    p.add_argument('tall',type=Path)
    p.add_argument('--out',type=Path,required=True)
    p.add_argument('--pdf',type=Path,help='Also make the illustrated A4 guide using Playwright')
    a=p.parse_args()
    album(a.wide,a.tall,a.out,a.pdf)
