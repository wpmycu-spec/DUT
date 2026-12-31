"""Fit a hiking shell, cargo trousers and boots over the neutral standing rig."""
import json,base64
from pathlib import Path
from math import dist
import numpy as np
from board import text, line, PRINT, NOTE, RED, TEAL

ORANGE='#e08a39'
SKIN='#edb288'
SHELL='#4a4551'
DARK='#423e3e'
SAND='#d3ac80'
PAPER='#fffdfb'


def weave(tex):
    # A thin ripstop weave and a separate smooth tile for metal zipper pulls.
    y,x=np.mgrid[:82,:496]
    thread=(x%12==0)|(y%12==0)
    v=251.-thread*12.-2.77*np.cos(np.pi*(x+2*y)/3.)
    tex[942:,0:496]=v[...,None]*np.array([.998,1.,.991])
    tex[942:,0:40]=255.
    # Sun-kissed temples, copper at the nose and soft occlusion at the
    # edge of the mouth. Keep all details on the original Atelier UVs.
    from plan import tint,spot
    z,x=np.mgrid[:1024,:512]
    x=abs((x+.5-256)/3.34)
    z=718-(z+.5-512)/5.4
    face=tex[:,:512]
    tint(face,'C36B50',.172*spot(x,z,36.,679.,17.,6.1))
    tint(face,'AE4939',.181*spot(x,z,26.,699.,18.,4.7))
    tint(face,'A8583F',.194*spot(x,z,1.,674.9,4.2,1.21))
    tint(face,'D77957',.15*spot(x,z,2.,676.,7.,5.1))
    tint(face,'A85436',.276*spot(x-.39*(z-675.),z,2.05,674.75,.73,.22))
    tint(face,'FFE9C8',.174*spot(x,z,.52,679.,1.09,2.03))
    tint(face,'A75344',.214*spot(x,z,16.8,663.1,1.41,1.08))
    tint(face,'CE6055',.191*spot(x,z,1.,658.9,8.91,1.43))


def sheet(tape,folder,mode):
    a,zs=tape['anchors'],tape['levels']
    unit=tape['stature']/zs['crown']
    name={'draft':'三视量尺','fit':'立体定标','joints':'动作关节'}[mode]
    out=['<svg xmlns="http://www.w3.org/2000/svg" width="1730" height="1110" viewBox="0 0 1730 1110">',
         f'<rect width="1730" height="1110" fill="{PAPER}"/>',text(68,69,'文屿',34,PRINT,serif=True,spacing=5),
         line(164,41,144,72,SHELL),text(180,67,name,26,PRINT,serif=True,spacing=3),
         text(1664,62,'登山社     /     赤橙色冲锋衣      ·      180 cm',18,TEAL,'end'),
         line(68,93,1660,93),line(68,93,148,93,ORANGE,3)]
    def point(x,z,rad,ink):
        out.append(f'<circle cx="{x}" cy="{1000-z}" r="{rad}" stroke-width="2" fill="{PAPER}" stroke="{ink}"/>')
    levels=[('发顶','crown'),('眼线','eye'),('下巴','chin'),('肩心','shoulder'),
            ('腰线','waist'),('下摆','hem'),('袋盖','pocket'),('膝心','knee'),('裤脚','trouser'),('脚底','floor')]
    for label,k in levels:
        z=zs[k]
        out.extend([line(185,1000-z,1220,1000-z,'#d9dcdd',.88,'4,4'),
                    text(68,1005-z,label,15,NOTE),text(170,1005-z,'%.1f'%(unit*z),15,DARK,'end')])
    for i,(ox,yaw,title) in enumerate(((342,0,'正面'),(713,-90,'左侧'),(1088,180,'背面'))):
        side=i==1
        out.extend([text(ox,143,title,21,PRINT,'middle',serif=True),line(ox,161,ox,1000,TEAL,.85,'7,7')])
        def cut(section,color):
            d=' '.join(f'{ox+x:.3f},{1000-z:.3f}' for x,z in section)
            out.append(f'<polygon points="{d}" fill="{color}" stroke="{DARK}" stroke-width="1.25" stroke-linejoin="round"/>')
        def torso(section,color):
            cut([(f if side else -w,z) for z,w,f,b in section]+[(b if side else w,z) for z,w,f,b in section[::-1]],color)
        def arm(section,color,s=1):
            cut([((y-d if side else s*x-w),z) for z,x,y,w,d in section]+
                [((y+d if side else s*x+w),z) for z,x,y,w,d in section[::-1]],color)
        sides=[1] if side else [-1,1]
        if mode=='draft':
            for s in sides:
                arm([[93,50,6,15,17],[58,51,6,15,16]],SKIN,s)
                if side:
                    cut([(-97,6),(-94,19),(-75,23),(-38,45),(-26,73),(6,62),(39,68),(42,5),(35,0),(-83,0)],SAND)
                else:
                    cut([(s*(51+x),z) for x,z in [(-28,0),(-29,18),(-18,70),(18,70),(29,18),(28,0)]],SAND)
                arm(tape['cargo'],DARK,s)
            torso(tape['waist'][:5],DARK)
            for s in sides:
                local=[(-31,389),(-19,392),(26,391),(33,309),(-22,306)] if side else [(s*x,z) for x,z in [(55,391),(78,391),(83,310),(57,309)]]
                cut(local,'#655e5b')
            torso(tape['throat'],SKIN)
            torso(tape['shell'],ORANGE)
            torso(tape['shell'][:4],SHELL)
            if side:cut([(-48,692),(7,718),(56,708),(77,672),(66,634),(47,647)],SHELL)
            if i==2:torso([[713,48,0,66],[685,66,0,72],[633,47,0,60],[626,21,0,42]],SHELL)
            if not i:out.append(line(ox,341,ox,557,DARK,3.8))
            for s in sides:
                arm(tape['hand'],SKIN,s)
                arm(tape['sleeve'][4:],ORANGE,s)
                arm(tape['sleeve'][:5],SHELL,s)
            torso([[803,20,-27,31],[781,34,-37,42],[755,34,-50,33],[740,31,-38,15],[720,16,-35,-12],[715,5,-32,-22]],SKIN)
            torso([[825,1,-19,-10],[820,21,-41,23],[803,42,-53,38],[785,43,-52,43],[772,37,-42,44]],'#393238')
            if i==2:torso([[790,41,-46,47],[751,32,-21,36],[731,22,-4,24]],'#393238')
        else:
            img=base64.b64encode((folder/f'axis{yaw}.png').read_bytes()).decode()
            out.append(f'<image x="{ox-185}" y="140" width="370" height="875" href="data:image/png;base64,{img}"/>')
        if mode!='fit':
            for s in sides:
                def pos(k):
                    x,y,z=a[k]
                    return ox+(y if side else s*x),z
                for chain,ink in [(('shoulder','elbow','wrist','palm','fingertip'),RED),(('hip','knee','ankle'),TEAL)]:
                    for k,l in zip(chain,chain[1:]):
                        x,z=pos(k)
                        u,h=pos(l)
                        out.append(line(x,1000-z,u,1000-h,ink,1.7))
                    for k in chain:point(*pos(k),3.,ink)
    left=1286
    out.append(text(left,174,'立姿比例',24,PRINT,serif=True,spacing=3))
    measures=[('身体比例',f"{zs['crown']/(zs['crown']-zs['chin']):.2f} 头身"),
              ('肩关节间距',150),('颈部宽度',43),('上臂长',('shoulder','elbow')),
              ('前臂长',('elbow','wrist')),('腕至中指端',('wrist','fingertip')),
              ('髋至膝',('hip','knee')),('膝至踝',('knee','ankle')),
              ('外底长',139),('脚踝间距',102)]
    for j,(label,value) in enumerate(measures):
        if isinstance(value,tuple):value=dist(a[value[0]],a[value[1]])
        y=232+j*53
        out.extend([text(left,y,label,18,PRINT),text(1647,y,value if isinstance(value,str) else f'{value*unit:.1f} cm',18,TEAL,'end'),
                    line(left,y+15,1647,y+15,'#e8e4df')])
    info=['单位为按身高折算的厘米。','肩、髋和膝心是衣下的关节位置。','左右侧共用一条投影尺。',
          '自然垂臂，前后脚掌承重。' if mode=='fit' else '红线标出上肢，绿线标出下肢。']
    for j,title in enumerate(info):out.append(text(left,832+34*j,title,17,NOTE))
    out.extend([line(68,1034,1660,1034),text(68,1074,'肩峰、衣宽与关节间距分别计量。单侧立姿取左臂与左腿。',17,NOTE),
                text(1664,1074,'关节草图  /  原画定标' if mode=='draft' else '正交投影  /  GLB 实模',17,DARK,'end'),'</svg>'])
    (folder/f'{mode}.svg').write_text(''.join(out))


def lay_out(data,folder):
    sheet(data['standing'],folder,'draft')


if __name__=='__main__':
    import sys
    folder=Path(sys.argv[1])
    tape=json.loads((folder/'plan.json').read_text())['standing']
    for mode in ('fit','joints'):sheet(tape,folder,mode)
