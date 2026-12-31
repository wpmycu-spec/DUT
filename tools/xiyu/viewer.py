"""Build an offline landscape turntable from the actual game modules."""
from pathlib import Path
import argparse
import base64
import gzip
import sys

here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
from build import assets,root,block,code,read


def turntable(dest):
    html=read(here/'viewer.html')
    lib=read(assets/'three.min.js')
    lib=lib[lib.index('/**'):]
    js="!" + lib + '\n;(function(){"use strict";\n'
    js+=''.join(code(name) for name in ('avatar','xiyu'))
    js+=read(here/'viewer.js')+'\n})();'
    data=gzip.compress((assets/'xiyu.glb').read_bytes(),compresslevel=7,mtime=0)
    notices=read(root/'THIRD_PARTY_NOTICES.md')
    for key,value in (('CREDITS',block(notices)),('GLB',base64.b64encode(data).decode('ascii')),('ENGINE',block(js))):
        token='<!--'+key+'-->'
        assert html.count(token)==1
        html=html.replace(token,value)
    dest.parent.mkdir(parents=True,exist_ok=True)
    dest.write_text(html,encoding='utf-8')
    print(dest,dest.stat().st_size)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out',type=Path,default=root/'review'/'xiyu.html')
    turntable(parser.parse_args().out)
