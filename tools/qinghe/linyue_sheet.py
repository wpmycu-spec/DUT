"""Basketball fitting sheet. The orthographic views and the joint guides
come from the same front / back / side measurements as the 3-D pieces.
"""
import base64
from pathlib import Path
import json
from board import text,line,PRINT,NOTE,RED,TEAL
import numpy as np

INK='#304a4c'
PINE='#315953'
SKIN='#f4cdaf'
WHITE='#fffdfb'
DARK='#343845'
OAT='#f0dec2'


def weave(atlas):
    """Reserve a short band below the chin UVs for alternating mesh holes."""
    y,x=np.mgrid[0:82,0:496]
    dx=(x+2.-2.*np.floor((y+1.5)/3.))%4.-2.
    dy=(y+1.5)%3.-1.5
    opening=np.exp(-1.21*dx*dx-1.73*dy*dy)
    fabric=252.-54.*opening-5.*np.cos((x+y)*np.pi*.5)
    weave=fabric[...,None]*np.array([.991,1.,.998])
    atlas[942:1024,0:496]=weave
    atlas[942:1024,0:39]=255.


def standing(tape,folder,mode='draft'):
    z0=1000
    unit=tape['stature']/tape['levels']['crown']
    labels=tape['levels']
    widths=tape['widths']
    a=tape['anchors']
    name={'draft':'三视量尺','fit':'立体定标','joints':'动作关节'}[mode]
    result=['<svg xmlns="http://www.w3.org/2000/svg" width="1730" height="1110" viewBox="0 0 1730 1110">',
            f'<rect width="1730" height="1110" fill="{WHITE}"/>',text(68,69,'林越',34,PRINT,serif=True,spacing=5),
            line(164,41,144,72,INK),text(180,67,name,26,PRINT,serif=True,spacing=3),
            text(1664,62,'篮球社     /     松绿色球衣      ·      185 cm',18,TEAL,'end'),
            line(68,93,1660,93),line(68,93,148,93,RED,3)]
    def stroke(x,y,r,t,col=INK,k=1):
        result.append(line(x,y,r,t,col,k))
    specs=[('发顶',labels['crown']),('下巴',labels['chin']),('肩心',labels['shoulder']),
           ('袖口',labels['cuff']),('腰线',labels['waist']),('腕心',a['wrist'][2]),
           ('裤脚',labels['hem']),('膝心',a['knee'][2]),('袜口',labels['sock']),('脚底',0)]
    for label,z in specs:
        result.extend([line(185,z0-z,1220,z0-z,'#d9dcdd',.88,'4,4'),
                       text(68,z0-z+5,label,15,NOTE),text(170,z0-z+5,'%.1f'%(unit*z),15,INK,'end')])
    for k,(ox,angle,caption) in enumerate(((342,0,'正面'),(713,-90,'左侧'),(1088,180,'背面'))):
        side=k==1
        def contour(vertices,color,border=INK):
            d=' '.join(f'{ox+x:.2f},{z0-z:.2f}' for x,z in vertices)
            result.append(f'<polygon points="{d}" stroke="{border}" stroke-width="1.27" stroke-linejoin="round" fill="{color}"/>')
        def body(section,color):
            L=[];R=[]
            for z,w,fr,bk in section:
                L.append((fr if side else -w,z))
                R.append((bk if side else w,z))
            contour(L+R[::-1],color)
        def limb(section,c,s=1):
            L=[];R=[]
            for z,x,y,w,d in section:
                u=y if side else s*x
                r=d if side else w
                L.append((u-r,z));R.append((u+r,z))
            contour(L+R[::-1],c)
        result.extend([text(ox,143,caption,21,PRINT,'middle',serif=True),line(ox,161,ox,z0,TEAL,.85,'7,7')])
        if mode=='draft':
            for s in ([1] if side else [-1,1]):
                limb(tape['leg'][:11],SKIN,s)
                limb(tape['leg'][9:],WHITE,s)
                local=[(-96,5),(-94,14),(-76,20),(-47,39),(-20,88),(14,76),(29,79),(39,8),(37,0),(-77,0)]
                if not side:local=[(s*(51+x),z) for x,z in [(-27,0),(-29,13),(-22,59),(-14,85),(14,85),(22,59),(29,13),(27,0)]]
                contour(local,WHITE)
            body(tape['shorts'],DARK)
            if not side:
                contour([(-6,295),(0,376),(6,295)],WHITE)
                for s in (-1,1):contour([(s*x,z) for x,z in [(60,441),(65,441),(77,297),(70,297)]],OAT)
            else:contour([(-9,439),(10,439),(9,297),(-8,297)],PINE)
            body(tape['throat'],SKIN)
            body(tape['jersey'],PINE)
            if k==0:
                contour([(-36,687),(-25,695),(-18,685),(0,679),(18,685),(25,695),(36,687),(23,670),(0,664),(-23,670)],OAT)
                result.append(f'<circle cx="{ox+34}" cy="{z0-631}" r="10.6" fill="#ed9242" stroke="{INK}"/>')
            for s in ([1] if side else [-1,1]):
                limb(tape['arm'][4:],SKIN,s)
                limb(tape['arm'][:5],WHITE,s)
                if (s==1 and k==0) or (s==-1 and k==2) or side:
                    limb([[455,100,-8,14,15],[443,101,-10,14,15]],DARK,s)
            body([[799,25,-29,28],[769,36,-41,41],[748,35,-46,37],[728,28,-41,21],[716,14,-37,-14],[712,4,-33,-29]],SKIN)
            body([[825,2,-17,-12],[818,18,-36,26],[806,40,-48,41],[786,47,-57,46],[771,49,-52,45],[762,45,-42,41]],'#47383b')
            if k==2:body([[777,45,-42,41],[751,40,-38,40],[732,31,-31,30],[718,19,-17,15]],'#47383b')
            stroke(ox-36,z0-labels['eye'],ox+36,z0-labels['eye'],TEAL,1.3)
        else:
            img=base64.b64encode((folder/f'axis{angle}.png').read_bytes()).decode()
            result.append(f'<image x="{ox-185}" y="{z0-860}" width="370" height="875" href="data:image/png;base64,{img}"/>')
        if mode!='fit':
            for s in ([1] if side else [-1,1]):
                def xy(label):
                    x,y,z=a[label]
                    return ox+(y if side else s*x),z0-z
                for chain,tone in [(('shoulder','elbow','wrist','palm','fingertip'),RED),(('hip','knee','ankle'),TEAL)]:
                    for i,mark in enumerate(chain):
                        x,y=xy(mark)
                        if i:stroke(*xy(chain[i-1]),x,y,tone,1.75)
                    for mark in chain:
                        x,y=xy(mark)
                        result.append(f'<circle cx="{x}" cy="{y}" r="3.4" fill="{WHITE}" stroke="{tone}" stroke-width="2"/>')
                if side:
                    for note in ['heel','toe']:stroke(*xy('ankle'),*xy(note),TEAL,1.3)
    x=1286
    result.append(text(x,174,'立姿比例',24,PRINT,serif=True,spacing=3))
    ratio=labels['crown']/(labels['crown']-labels['chin'])
    figures=[('身体比例','%.2f 头身'%ratio),('肩关节间距',widths['shoulderAxis']),
             ('颈部宽度',widths['neck']),('上臂长',('shoulder','elbow')),
             ('前臂长',('elbow','wrist')),('腕至中指端',('wrist','fingertip')),
             ('髋至膝',('hip','knee')),('膝至踝',('knee','ankle')),
             ('外底长',widths['shoeLength']),('脚踝间距',2.*a['ankle'][0])]
    for j,(label,value) in enumerate(figures):
        if isinstance(value,tuple):value=np.linalg.norm(np.array(a[value[0]])-a[value[1]])
        y=232+j*53
        result.extend([text(x,y,label,18,PRINT),text(1647,y,value if isinstance(value,str) else f'{value*unit:.1f} cm',18,TEAL,'end'),line(x,y+15,1647,y+15,'#e8e4df')])
    info=['单位为按身高折算的厘米。','肩、髋和膝心是衣下的关节位置。','左右侧共用一条投影尺。','红线标出上肢，绿线标出下肢。']
    if mode=='fit':info[-1]='人物以自然垂臂的站姿展示。'
    for i,title in enumerate(info):result.append(text(x,832+34*i,title,17,NOTE))
    result.extend([line(68,1034,1660,1034),text(68,1074,'肩峰、衣宽与关节间距分别计量。单侧立姿取左臂与左腿。',17,NOTE),
                   text(1664,1074,'关节草图  /  原画定标' if mode=='draft' else '正交投影  /  GLB 实模',17,INK,'end'),'</svg>'])
    (folder/f'{mode}.svg').write_text(''.join(result))


def lay_out(data,folder):
    standing(data['standing'],folder)


if __name__=='__main__':
    import sys
    root=Path(sys.argv[1])
    tape=json.loads((root/'plan.json').read_text())['standing']
    for mode in ('fit','joints'):
        standing(tape,root,mode)
