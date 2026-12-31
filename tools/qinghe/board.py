"""Draft a shared-scale three-view plate, with switchable skeletal construction.

The linework reads only the proposed measurements. Optionally place the
orthographic fitting sample underneath as a separate, toggleable layer.
"""
import argparse
import base64
from html import escape
import json
import os
from pathlib import Path
import sys

import numpy as np

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(Path(os.environ['ATELIER_HOME'])/'anime-character-drawing/scripts/atelier'))
from master import ellipse, spline
from paper import Paper

W,H=1740,1100
FLOOR=1000
AXES=(320,652,1065)
PRINT='#303c50'
PEN='#536785'
NOTE='#727e8c'
TEAL='#197b7a'
RED='#b04c58'
GUIDE='#c4cbd0'
PARCHMENT='#fffdfb'


def text(x,y,label,size=18,color=PRINT,anchor='start',weight=400,serif=False,spacing=0):
    face='Noto Serif CJK SC, SimSun, serif' if serif else 'Noto Sans CJK SC, Microsoft YaHei, sans-serif'
    return (f'<text x="{x}" y="{y}" text-anchor="{anchor}" font-weight="{weight}" font-size="{size}"'
            f' font-family="{face}" letter-spacing="{spacing}" fill="{color}">{escape(str(label))}</text>')


def line(x,y,u,v,color=GUIDE,width=1,dash=''):
    return f'<path d="M{x} {y} L{u} {v}" stroke="{color}" stroke-width="{width}" stroke-dasharray="{dash or "none"}"/>'


def field(p):
    return ''.join(item[-1] for l in sorted(p.layers) for item in p.layers[l])


def page():
    return Paper([('定尺','投影','同一平面')],size=W,zoom=1.,pivot=(0,0))


def dot(p,x,y,r=4.5,col=RED):
    p.fill(0,8,ellipse(x,y,r+1.6,r+1.6),'#fffdfb')
    p.fill(0,9,ellipse(x,y,r,r),col)
    p.fill(0,10,ellipse(x,y,r*.55,r*.55),'#fffdfb')


def section(p,rows,ox,oz,k,fill,outline):
    left=[(ox-u*k,oz-z*k) for z,u,*_ in rows]
    right=[(ox+u*k,oz-z*k) for z,u,*_ in rows]
    a=spline(left,38)
    b=spline(right,38)
    p.fill(0,1,np.vstack([a,b[::-1]]),fill)
    for curve in [a,b]:p.ink(0,2,curve,outline,1.8,(.47,.95,.94,.44))


def detail(d):
    p=page()
    # Inset magnifies the front clavicular arc independently of the three
    # standing projections, with the same neck and humeral centre anchors.
    a,w,h=d['anchors'],d['widths'],d['levels']
    ox=1481
    k=2.14
    axis=w['shoulderAxis']*.5*k
    neck=w['neck']*.5*k
    axis_y=462
    oz=axis_y+h['shoulder']*k
    def outline(points,color,width=1.55):
        p.ink(0,4,spline(points,48),color,width,(.6,1,.9,.7))
    def reverse(points):
        return [(2*ox-x,y) for x,y in points]
    # Pale orthogonal construction planes behind lines.
    shape=[(ox-17*k,oz-701*k),(ox-neck,oz-h['neck']*k),
           (ox-20*k,oz-671*k),(ox-45*k,oz-h['clavicle']*k),(ox-axis,axis_y-11),
           (ox-79*k,axis_y+48)]
    p.fill(0,1,np.vstack([spline(shape,60),spline(reverse(shape),60)[::-1]]),'#edf2f9')
    for path in [shape,reverse(shape)]:outline(path,PEN,2.05)
    seam=[(ox,axis_y+10),(ox-11*k,axis_y-8),(ox-26*k,axis_y-18),
          (ox-40*k,axis_y-21),(ox-axis,axis_y-8)]
    for path in [seam,reverse(seam)]:outline(path,TEAL)
    p.ink(0,3,[(ox,axis_y-133),(ox,axis_y+48)],GUIDE,1,(1,),dash=(4.,4.))
    p.ink(0,4,[(ox-axis,axis_y),(ox+axis,axis_y)],RED,1.35,(1,))
    for x in [ox-axis,ox+axis]:dot(p,x,axis_y,5.)
    neck_y=oz-h['neck']*k
    for s in (-1,1):
        p.ink(0,4,[(ox+s*neck,neck_y),(ox+s*neck,neck_y-30)],TEAL,1.,(1,))
        p.ink(0,4,[(ox+s*axis,axis_y+9),(ox+s*axis,axis_y+28)],RED,1.,(1,))
    for y,x,c in [(neck_y-23,neck,TEAL),(axis_y+22,axis,RED)]:
        p.ink(0,4,[(ox-x,y),(ox+x,y)],c,1.2,(1,))
        for s in (-1,1):
            dot(p,ox+s*x,y,2.3,c)
    return (field(p)+text(ox,neck_y-39,f"颈宽  {w['neck']*.2:.1f}",17,TEAL,'middle',500)
            +text(ox,axis_y+48,f"肩关节间距  {w['shoulderAxis']*.2:.1f}",18,RED,'middle',500))


def joints(d):
    p=page()
    pos=d['anchors']
    for j,ox in enumerate(AXES):
        for s in ((1,) if j==1 else (-1,1)):
            def at(name):
                x,y,z=pos[name]
                return ox+(y if j==1 else x*s),FLOOR-z
            for chain,c in [(('shoulder','elbow','wrist','palm','fingertip'),RED),
                            (('hip','knee','ankle'),TEAL)]:
                pts=[at(n) for n in chain]
                p.ink(0,2,pts,'#fffdfb',3.45,(1,),alpha=.86)
                p.ink(0,3,pts,c,1.46,(1,))
                for x,y in pts[:3]:dot(p,x,y,4.4,c)
            sh=at('shoulder')
            hip=at('hip')
            p.ink(0,2,[sh,(ox,FLOOR-585),hip],PEN,1.3,(1,),dash=(5.,3.))
            if j==1:
                for name in ('toe','heel'):
                    p.ink(0,3,[at('ankle'),at(name)],TEAL,1.45,(1,))
                for n,i in [('shoulder','肩'),('elbow','肘'),('wrist','腕'),('hip','髋'),
                            ('knee','膝'),('ankle','踝')]:
                    x,y=at(n)
                    p.ink(0,3,[(x-97,y),(x-10,y)],PEN,1,(1,),dash=(4.,3.))
                continue
            for n in ('shoulder','hip'):
                x,y=at(n)
                p.ink(0,2,[(ox,y),(x,y)],PEN,1.4,(1,),dash=(4.,3.))
    labels=''.join(text(AXES[1]+pos[n][1]-105,FLOOR-pos[n][2]+6,i,16,PEN,'end',500)
                   for n,i in [('shoulder','肩'),('elbow','肘'),('wrist','腕'),('hip','髋'),
                               ('knee','膝'),('ankle','踝')])
    return field(p)+labels


def plate(d,folder):
    h=d['levels'];a=d['anchors'];w=d['widths']
    assert d['unit']==.002 and w['shoulderAxis']==a['shoulder'][0]*2
    assert h['shoulder']==a['shoulder'][2] and h['hip']==a['hip'][2]
    ratio=h['crown']/(h['crown']-h['chin'])
    art=[f'<svg xmlns="http://www.w3.org/2000/svg" id="sheet" viewBox="0 0 {W} {H}">',
         f'<rect width="{W}" height="{H}" fill="{PARCHMENT}"/>',
         text(44,60,'晴禾',38,PRINT,serif=True,spacing=4),
         line(157,29,131,63,PEN,1.25),text(177,58,'站姿三视定尺',29,PRINT,serif=True,spacing=3),
         text(1694,54,f"{d['revision']:02d}    /    站姿基准      ·      正交投影      ·      单位  cm",17,PEN,'end',400),
         line(43,82,1697,82),line(43,82,136,82,RED,3),
         line(1251,114,1251,1002,GUIDE,.95)]
    for x,j,label in zip(AXES,['01','02','03'],['正面','左侧','背面']):
        art.extend([text(x-36,122,j,18,RED,'middle',500,True),
                    text(x+14,122,label,21,PRINT,'middle',500,False,3)])
    art.append('<g id="rulers">')
    marks=[('发顶',h['crown']),('眼线',h['eye']),('下巴',h['chin']),('肩轴',h['shoulder']),
           ('腰头',h['waist']),('腕心',a['wrist'][2]),('裙边',h['hem']),('膝心',a['knee'][2]),
           ('袜口',h['sock']),('踝心',a['ankle'][2]),('鞋底',h['floor'])]
    for name,z in marks:
        y=FLOOR-z
        accent=name in ('肩轴','腕心')
        c=RED if accent else TEAL if name in ('腰头','膝心') else NOTE
        art.extend([text(41,y+5,name,16,c),text(142,y+5,f'{z*.2:.1f}',16,c,'end',500),
                    line(155,y,1227,y,c if accent else GUIDE,1.2 if not z else .88,'5 6' if z else ''),
                    line(153,y-3.2,153,y+3.2,c,1.15)])
    art.append('</g>')
    art.append('<g id="fitting">')
    for ox,angle in zip(AXES,[0,-90,180]):
        data=base64.b64encode((folder/('axis%d.png'%angle)).read_bytes()).decode('ascii')
        art.append(f'<image x="{ox-185}" y="{FLOOR-860}" width="370" height="875" href="data:image/png;base64,{data}"/>')
    art.append('</g>')
    art.append('<g id="skeleton">'+joints(d)+'</g>')
    art.extend([text(1300,136,'形体基准',24,PRINT,weight=500,serif=True,spacing=2),
                text(1300,200,f"{h['crown']*.2:.0f}",45,PEN,serif=True),text(1394,198,'厘米',17,NOTE),
                text(1524,200,f'{ratio:.2f}',45,PEN,serif=True),text(1630,198,'头身',17,NOTE),
                text(1301,240,'从鞋底量至发顶，不含马尾和蝴蝶结。',16,NOTE),
                line(1299,268,1698,268),text(1300,310,'颈肩正面',22,PRINT,weight=500,serif=True,spacing=2),
                detail(d),line(1299,551,1698,551),
                text(1300,593,'颈肩基准',22,PRINT,weight=500,serif=True,spacing=2),
                text(1301,636,f"下巴至锁骨  {(h['chin']-h['clavicle'])*.2:.1f} 厘米，比初稿短 2 毫米。",18,PEN),
                text(1301,671,'肩宽、颈宽、头高和臂长沿用初稿。',18,PEN),
                line(1299,715,1698,715),
                text(1300,758,'主要长度',22,PRINT,weight=500,serif=True,spacing=2)])
    def dist(i,j):
        return np.linalg.norm(np.subtract(a[i],a[j]))*.2
    for j,(name,t) in enumerate([('头高',.2*(h['crown']-h['chin'])),('上臂长',dist('shoulder','elbow')),
                    ('前臂长',dist('elbow','wrist')),('腕心至指尖',dist('wrist','fingertip')),('鞋底长',.2*w['shoeLength'])]):
        y=811+j*44
        art.extend([text(1301,y,name,18,PEN),line(1450,y-5,1618,y-5,GUIDE,.85,'2 5'),
                    text(1692,y,f'{t:.1f}',19,PRINT,'end',500)])
    art.extend([line(43,1033,1698,1033),text(43,1074,'晴禾   /   网球社',18,TEAL,weight=500,spacing=1),
                text(262,1074,'蓝白运动外套   ·   百褶裙   ·   高马尾',17,NOTE),
                text(1695,1074,'三向共用同一站姿与比例尺，衣物遮挡处的关节为拟定位置。',16,NOTE,'end'),'</svg>'])
    return ''.join(art)


def main(folder,out,motion=None):
    d=json.loads((folder/'plan.json').read_text())['standing']
    svg=plate(d,folder)
    license=(HERE.parent/'xiyu/ATELIER-LICENSE.txt').read_text()
    root=HERE.parents[1]
    engine='\n'.join((root/'assets'/name).read_text() for name in ('three.min.js','three-gltf.min.js'))
    doc=(HERE/'studio.html').read_text()
    for name,value in (('SHEET',svg),('RIGHTS',escape(license)),('ENGINE',engine),
                       ('MODEL',base64.b64encode((motion or folder/'qinghe.glb').read_bytes()).decode('ascii')),
                       ('CARDS',(HERE/'cards.js').read_text()),('ORBIT',(HERE/'turntable.js').read_text())):
        doc=doc.replace('%%'+name+'%%',value)
    out.mkdir(exist_ok=True,parents=True)
    (out/'Qinghe-proportions.html').write_text(doc)
    sys.path.insert(0,str(HERE.parent))
    import view
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        browser=view.launch(pw,'soft')
        tab=browser.new_page(viewport={'width':W,'height':H+100},device_scale_factor=2)
        tab.set_content(doc,wait_until='load')
        tab.evaluate('document.fonts.ready')
        for i,name in enumerate(['Qinghe-proportions','Qinghe-joints','Qinghe-clean']):
            tab.locator('button').nth(i).click()
            tab.locator('#sheet').screenshot(path=out/(name+'.png'))
        tab.set_viewport_size({'width':1360,'height':850})
        tab.locator('[data-view=orbit]').click()
        tab.wait_for_function('!!studio',timeout=12000)
        tab.locator('[data-focus="1"]').click()
        tab.locator('[data-yaw="-38"]').click()
        tab.screenshot(path=out/'Qinghe-inspection.jpg',quality=95)
        tab.locator('#lines').click()
        tab.locator('[data-yaw="-90"]').click()
        assert tab.locator('#direction').inner_text()=='-90°'
        if motion:
            tab.locator('#lines').click()
            tab.locator('[data-focus="0"]').click()
            tab.locator('[data-yaw="0"]').click()
            tab.locator('[data-clip="lift"]').click()
            tab.locator('#scrub').fill('2')
            assert tab.locator('#play').inner_text()=='播放'
            tab.screenshot(path=out/'Qinghe-motion.jpg',quality=95)
            tab.locator('[data-clip=""]').click()
            assert tab.locator('#scrub').is_disabled()
        browser.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('sample',type=Path)
    parser.add_argument('destination',type=Path)
    parser.add_argument('--motion',type=Path)
    args=parser.parse_args()
    main(args.sample,args.destination,args.motion)
