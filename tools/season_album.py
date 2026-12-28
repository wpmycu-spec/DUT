"""Bind two sets of in-game JPEG exports and the native card thumbnails
to a local, network-free HTML contact sheet. Never reads the user's saves.
"""
from pathlib import Path
import argparse
import json
import re

import build


def album(wide, tall, dest):
    places=build.viewpoints()
    scenes=[]
    for scene in places:
        key=scene['id']
        media={}
        for paper in ('clean','cover'):
            for orientation,source in (('wide',wide),('tall',tall)):
                src=source / f'{key}-{paper}.jpg'
                if not src.read_bytes().startswith(b'\xff\xd8'):
                    raise ValueError('Not a JPEG export')
                media[orientation+paper]=build.uri(src,'image/jpeg')
        scenes.append(dict(title=scene['title'],sky=['晴昼','夕照','蓝调','星夜'][scene['time']],
            season=['春日','盛夏','金秋','初雪'][scene['season']],media=media,
            thumb=build.uri(build.assets/'views'/f'{key}.webp','image/webp')))
    story=build.read(build.src/'story.js')
    emblem=re.search(r'const campusEmblem=`(.+?)`;',story,re.S).group(1)
    page=build.read(Path(__file__).with_name('season-album.html'))
    page=page.replace('%%EMBLEM%%',emblem)
    payload=build.block(json.dumps(scenes,ensure_ascii=False,separators=(',',':')))
    html=page.replace('%%PHOTOS%%',payload)
    dest.parent.mkdir(exist_ok=True,parents=True)
    dest.write_bytes(html.encode('utf8'))
    print(dest,dest.stat().st_size,'bytes',len(scenes),'places')


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('wide',type=Path)
    p.add_argument('tall',type=Path)
    p.add_argument('--out',type=Path,required=True)
    a=p.parse_args()
    album(a.wide,a.tall,a.out)
