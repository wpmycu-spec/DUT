"""Measured standing projections, before and after dressing."""
from pathlib import Path
import base64,json,sys
import numpy as np
from board import text,line,PEN,PRINT,GUIDE,TEAL,RED,NOTE,PARCHMENT,spline
from cast import CAST,SERVICE

HERE=Path(__file__).resolve().parent
W,H=1730,1090
BASE=993
CENTRES=(320,684,1048)
def plate(t,folder=None,rulers=True,joints=True):
    if t['key'] in SERVICE:
        from service_chart import construction
    elif t['key']=='jiangxu':
        from jiangxu_chart import construction
    elif t['key']=='chenzhou':
        from chenzhou_chart import construction
    else:
        from summer_chart import construction
    a,h,w=t['anchors'],t['levels'],t['widths']
    measure=t['unit']*100
    actor=(SERVICE if t['key'] in SERVICE else CAST)[t['key']]
    assert h['crown']==825 and h['floor']==0 and actor.height==t['heightCm']
    factor=actor.height/(h['crown']*measure)
    offset=43*max(0,len(actor.name)-2)
    out=[f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">',
         f'<rect width="{W}" height="{H}" fill="{PARCHMENT}"/>',
         text(43,60,actor.name,38,PRINT,serif=True,spacing=5),line(158+offset,31,132+offset,64,PEN),
         text(178+offset,58,'站姿三视定尺' if not folder else '实模三视对照',28,PRINT,serif=True,spacing=3),
         text(W-46,55,actor.club+'      /      01        同尺正交投影     ·     单位  cm',18,PEN,'end'),
         line(43,83,W-46,83),line(43,83,135,83,RED,3),line(1245,110,1245,997,GUIDE)]
    if rulers:
        for name,z in [('头顶' if 'bun' in h else '发顶',h['crown']),('眼线',h['eye']),('下巴',h['chin']),('肩轴',h['shoulder']),
                       ('袖口',h['sleeve']),('腰头',h['waist']),('腕心',a['wrist'][2]),('指尖',a['fingertip'][2]),
                       ('膝心',a['knee'][2]),('踝心',a['ankle'][2]),('鞋底',h['floor'])]:
            if name=='袖口' and abs(z-a['wrist'][2])<22:continue
            y=BASE-z
            c=RED if name in ('肩轴','腕心')else TEAL if name in ('腰头','膝心')else NOTE
            out.extend([text(42,y+5,name,16,c),text(139,y+5,f'{z*measure:.1f}',16,c,'end',500),
                        line(152,y,1225,y,GUIDE if c==NOTE else c,1.,'4 6' if z else '')])
    for index,(x,angle,label) in enumerate(zip(CENTRES,(0,-90,180),('正面','左侧','背面'))):
        out.append(text(x,129,label,21,PRINT,'middle',500,spacing=4))
        if folder:
            png=base64.b64encode((folder/f'axis{angle}.png').read_bytes()).decode()
            out.append(f'<image href="data:image/png;base64,{png}" x="{x-185}" y="{BASE-860}" width="370" height="875"/>')
        else:out.append(construction(t,index,x))
        if joints:
            for s in ((1,)if index==1 else (-1,1)):
                def xy(name):
                    u,v,z=a[name]
                    return x+(v if index==1 else s*u),BASE-z
                for chain,c in [(('shoulder','elbow','wrist','palm','fingertip'),RED),(('hip','knee','ankle'),TEAL)]:
                    points=[xy(k)for k in chain]
                    out.extend([line(*p,*q,c,1.65)for p,q in zip(points,points[1:])])
                    for u,v in points:out.append(f'<circle cx="{u}" cy="{v}" r="4.5" fill="#fffdfb" stroke="{c}" stroke-width="2.3"/>')
    out.extend([text(1291,141,'统一模型空间',23,PRINT,weight=500,serif=True,spacing=2),
                text(1291,207,'165',48,PEN,serif=True),text(1386,204,'厘米',18,NOTE),
                text(1487,207,f"{825/(825-h['chin']):.2f}",48,PEN,serif=True),text(1604,204,'头身',18,NOTE),
                text(1291,252,f'游戏内按比例调整至身高 {actor.height} 厘米',17,TEAL),line(1291,274,1680,274)])
    def distance(x,y):return np.linalg.norm(np.subtract(a[x],a[y]))
    specs=[('头顶至下巴' if 'bun' in h else '发顶至下巴',825-h['chin']),('下巴至锁骨',h['chin']-h['clavicle']),('颈宽',w['neck']),
           ('肩关节间距',w['shoulderAxis']),('上臂',distance('elbow','shoulder')),('前臂',distance('elbow','wrist')),
           ('腕心至指尖',distance('wrist','fingertip')),('髋至膝',distance('knee','hip')),
           ('膝至踝',distance('knee','ankle')),('踝关节间距',w['ankle']),('鞋底长度',w['shoeLength'])]
    for x,label in zip((1291,1534,1670),('部位','模型','游戏')):
        out.append(text(x,323,label,17,PRINT,'start'if x==1291 else'end',500))
    for i,(name,value) in enumerate(specs):
        y=369+44*i
        out.extend([text(1291,y,name,17,NOTE),text(1534,y,f'{value*measure:.1f}',17,PEN,'end'),
                    text(1670,y,f'{value*measure*factor:.1f}',17,TEAL,'end')])
    out.extend([line(1291,851,1680,851),text(1291,896,'着装控制线',20,PRINT,serif=True),
                text(1291,936,t['notes'][0],16,PEN),
                text(1291,972,t['notes'][1],16,PEN),
                line(43,1025,1685,1025),text(44,1064,actor.name+'   /   '+actor.club,18,TEAL,weight=500),
                text(270+offset,1064,t['styling'],17,NOTE),
                text(1685,1064,'红线为上肢，绿线为下肢。遮挡处关节为推定位置。' if joints else '同一模型的正交视图',16,NOTE,'end'),'</svg>'])
    return ''.join(out)


def render(t,dest,photo=None):
    dest.mkdir(parents=True,exist_ok=True)
    prefix=t['key'].capitalize()+('' if photo else '-draft')
    sets=[('dimensions',True,True)]
    if photo:sets.extend([('proportions',True,False),('clean',False,False)])
    sys.path.insert(0,str(HERE.parent))
    import view
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        browser=view.launch(pw,'soft')
        tab=browser.new_page(viewport={'width':W,'height':H})
        for suffix,ruler,joints in sets:
            svg=plate(t,photo,ruler,joints)
            name=dest/(prefix+'-'+suffix)
            name.with_suffix('.svg').write_text(svg)
            tab.set_content('<!doctype html><meta charset=utf-8><style>*{margin:0}svg{display:block}</style>'+svg)
            tab.evaluate('document.fonts.ready')
            tab.screenshot(path=name.with_suffix('.png'))
        browser.close()


if __name__=='__main__':
    ticket=json.loads((HERE/'measurements'/(sys.argv[1]+'.json')).read_text())
    render(ticket,Path(sys.argv[2]),Path(sys.argv[3]) if len(sys.argv)>3 else None)
