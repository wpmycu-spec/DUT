"""予宁 • Atelier cut for an herbarium dress. Distances are on the shared 2 mm grid.

The paper study is drawn from the standing tape before the Blender pass.
Daisies, seam ripples and the hair framing the chest are fitted to those same
curves. Upper and lower hems have separate phases and amplitudes.
"""
from math import pi, sin, cos, tau
from random import Random

MINT='#BBD7BC'
SAGE='#84A48E'
FOAM='#FFF7E6'
CREAM='#FFFDF3'
SHELL='#FFF3EA'
ESPRESSO='#463338'
HAZEL='#6E504B'
HONEY='#EFAB46'


def subject(info):
    from dataclasses import replace
    return replace(info,opening=15.95,eye_width=28.55,tilt=1.26,smile=1.03,
                   iris='9F533C',skin='FFE6DB')


def ease(t):
    t=max(0.,min(1.,t))
    return t*t*(3.-2.*t)


def interpolate(rows,h):
    for lo,hi in zip(rows,rows[1:]):
        if h<=hi[0]:break
    k=max(0.,min(1.,(h-lo[0])/(hi[0]-lo[0])))
    return [a+(b-a)*k for a,b in zip(lo[1:],hi[1:])]


def hem(tape,under):
    return tape['levels']['lowerHem' if under else 'topHem']


def drape(tape,a,z,under=False,bias=0.):
    """Cross-sections follow gravity on the main panel, not the print."""
    c,u=cos(a),sin(a)
    spread=ease((532.-z)/264.)
    fall=ease((hem(tape,under)+93.-z)/94.)
    scallop=3.7*cos(5*a+.53)+1.7*sin(8*a-.21)
    if under:
        scallop+=4.*sin(2*a-1.4)+1.35*cos(12*a+.7)
    else:
        # A high, short return on one shin and a low sweep over the other.
        scallop+=18.*sin(.28-2*a)-2.55*cos(4*a+.13)+1.9*cos(12*a-1.)
    h=z+scallop*fall
    w,f,b=interpolate(tape['skirt'],h)
    q=(532.-z)/365.
    ripple=a+.024*sin(a*4.+.9)+.022*cos(3*a-.66+q*3.)+.032*q
    phase=12.*ripple+.57+(.93 if under else 0.)
    wave=(sin(phase)-.27*cos(2.*phase+.75)+.31*cos(7*a+.8*q)+.18*sin(19*a-.8*q))
    tube=(1.3+6.4*spread)*wave+(-11.8 if under else 0.)+bias
    x=u*(w+tube)
    y=.5*(b+f)-c*(.5*(b-f)+tube)
    light=.965+.154*wave+.035*cos(a*4)-.094*u*u-.129*ease((z-496.)/32.)
    if under:light*=.875-.145*ease((z-194.)/25.)
    return x,y,h,light


# Embroidery corrections per row, measured while sitting and pedalling.
# Angle in degrees, height on the 2 mm grid and the percentage of local
# cloth motion retained outside the raised centre of each flower.
FLOWER_FIT=(
    ((-1,-6,36),(7,-4,61),(2,0,18),(-16,2,75),(-13,0,100),(-2,0,10),(5,-10,48),(7,-8,90),
     (-11,-2,75),(10,-8,10),(1,-8,48),(9,-8,10),(-20,-6,100),(5,4,36),(-3,-6,36),(-6,-8,36),(-3,2,48)),
    ((14,10,75),(10,-4,75),(-2,-4,90),(-12,-2,75),(15,-4,10),(0,0,100),(0,0,100),(0,0,100),
     (1,6,75),(-8,4,61),(-16,10,100),(6,-2,48),(-1,0,0),(5,6,48),(-10,-2,100)),
    ((0,0,100),(4,-4,56),(2,8,12),(-18,0,39),(0,0,0),(4,0,100),(0,0,100),(0,0,100),
     (0,0,100),(-6,0,100),(-12,0,0),(0,0,12),(4,-4,78),(0,0,100),(-8,8,78)),
    ((0,0,100),(0,0,100),(-6,0,100),(14,-4,100),(0,0,100),(0,0,100),(0,0,100),(0,0,100),
     (-14,8,100),(-16,12,24),(0,0,100),(0,0,100),(-18,4,100)),
    ((0,0,100),(0,0,100),(-6,4,24),(2,0,12),(0,0,100),(0,0,100),(0,0,100),(0,0,12),
     (4,-4,39),(0,0,100),(-6,-4,100)),
    ((12,12,78),(2,8,100),(-6,0,12),(0,-8,78),(0,0,100),(0,0,100),(-4,0,100),(-8,0,12),
     (0,0,24),(-12,12,100)),
    ((2,0,78),(4,4,24),(0,0,100),(0,0,100),(0,0,100),(2,4,39),(2,-12,78),(12,-8,56)),
    ((-4,10,48),(0,0,100),(0,0,100),(0,0,100),(0,0,100),(-8,4,39)),
)

def print_flowers(tape,under,bind=False):
    rng=Random(48246 if under else 72619)
    bands=[(23,17,5.3)] if under else [
        (28,15,6.1),(62,15,4.9),(100,13,7.1),
        (142,11,5.9),(182,10,6.1),(222,8,5.9),(262,6,5.4)]
    for (dz,count,r),seams in zip(bands,FLOWER_FIT[:1] if under else FLOWER_FIT[1:],strict=True):
        shift=rng.random()
        for i in range(count):
            theta=(i+shift+rng.uniform(-.23,.23))*tau/count
            z=hem(tape,under)+dz+rng.uniform(-8.,8.)
            turn,rise,follow=seams[i]
            flower=(theta+turn*pi/180,z+rise,r*rng.uniform(.58,1.31),rng.uniform(0,1.2))
            yield (*flower,follow/100.) if bind else flower


def face_frame(s):
    """Loose hanks sit in front of the low neckline, inside the moving sleeve."""
    return [(s*x,y,z) for x,y,z in [
        (51,-13,743),(51,-11,722),(46,-10,700),(41,-15,679),(36,-24,660),
        (35,-33,636),(41+s,-39,614),(44,-41,590),(41-s,-39,573),
        (36-2*s,-36.5,564+s*4),(31-3*s,-35,562+s*4)]]


def lay_out(plan,destination):
    import json
    import numpy as np
    from board import Paper, ellipse, spline, field, text, line

    d=plan['standing']
    a=d['anchors']
    h=d['levels']
    paper=Paper([('花艺社','立姿','予宁')],size=1800,zoom=1.,pivot=(0,0))
    scale=1.28
    base=1198
    elem=[]
    stroke='#68535A'
    light='#A79087'
    hair='#443137'
    ink='#35252D'
    gold='#BC8545'
    for view,ox in enumerate((332.,883.,1431.)):
        side=view==1
        back=view==2
        def point(x,z):
            return (ox+scale*x,base-scale*z)
        def xy(points):
            return np.array([point(*v) for v in points])
        def project(pt,s=1):
            x,y,z=pt[:3]
            return (y if side else -s*x if back else s*x,z)
        def draw(layer,points,tone,c=stroke,w=1.15):
            coords=xy(points)
            paper.fill(0,layer,coords,tone)
            if c:paper.ink(0,layer,np.vstack([coords,coords[:1]]),c,w,(.78,1,.93,.78))
        def curve(layer,pts,c,w=1.3,pressure=(.24,.85,1,.13),alpha=1.):
            paper.ink(0,layer,spline(xy(pts),40),c,w,pressure,alpha=alpha)
        def patch(layer,pts,tone,c=stroke,w=1.05):
            draw(layer,spline(pts,64),tone,c,w)
        def disk(layer,x,z,rx,ry,c,pen=None,angle=0.):
            draw(layer,ellipse(x,z,rx,ry,24,tilt=angle),c,pen,.95)
        def wash(x0,z0,x1,z1,*tones):
            return paper.wash(point(x0,z0),point(x1,z1),
                [(i/(len(tones)-1),t) for i,t in enumerate(tones)])
        def bloom(layer,x,z,r,squash=1.,a=0.):
            if squash<.18:return
            for angle in [(j/7)*tau+a for j in range(7)]:
                disk(layer,x+r*.55*sin(angle)*squash,z+r*.55*cos(angle),
                     r*.215*squash,r*.475,CREAM,None,-angle)
            disk(layer,x,z,r*.32*squash,r*.32,HONEY)
            disk(layer,x-r*.08,z+r*.09,r*.13,r*.12,'#FFDE9E')
        for name in ('crown','eye','chin','clavicle','waist','hip','topHem','lowerHem','floor'):
            y=point(0,h[name])[1]
            elem.append(line(ox-206,y,ox+206,y,'#DDDBD1',.9,'3 6'))
            if not view:elem.append(text(ox-217,y+5.,'%g'%(h[name]*.2),15,'#7D8983','end'))
        elem.extend([line(ox-202,base,ox+202,base,'#ADACA0',1.3),
                     text(ox,1262,['正面','左侧','背面'][view],23,'#394E43','middle',500,True,5)])
        leg=wash(-18,183,8,72,'#F1C5BD',SHELL,'#FFE5D5')
        for s in ((1,) if side else (-1,1)):
            joints=np.array([project(a[n],s) for n in ('hip','knee','ankle')])
            x,z=joints[-1]
            if side:
                patch(3,[(4,310),(-22,265),(-16,180),(-5,104),(-7,60),(-28,37),
                         (-39,16),(16,17),(26,43),(25,76),(33,153),(30,237),(19,285)],leg,light)
                patch(4,[(-74,14),(-62,21),(-44,26),(-30,28),(-7,22),(16,30),
                         (35,43),(41,26),(40,12),(28,7),(-27,5),(-69,7),(-74,14)],FOAM)
                patch(5,[(-74,13),(-64,8),(-32,7),(-1,12),(38,15),(37,2),(8,2),(5,8),
                         (-34,1),(-66,2),(-74,9)],'#B48A66')
                curve(6,[(-26,40),(-15,33),(-4,21)],CREAM,7,(.99,1.12))
                disk(6,-6,24,4.9,4.1,HONEY,gold)
                disk(6,-6,24,3.,3.,CREAM)
                for k in range(4):disk(6,-56+3*k,24+k*.35,1.9,1.9,CREAM,gold)
            else:
                patch(3,[(x-5,300),(x-17,259),(x-17,207),(x-13,136),(x-11,55),(x-13,24),
                         (x+14,24),(x+11,63),(x+15,116),(x+20,172),(x+19,248),(x+11,280)],leg,light)
                disk(4,x,14,21.3,12.6,'#B88A69',gold)
                patch(4,[(x-20,10),(x-19,25),(x-13,41),(x,34),(x+12,41),
                         (x+19,25),(x+21,12),(x+14,7),(x,6),(x-17,7),(x-20,10)],FOAM)
                if not back:
                    curve(5,[(x-16,31),(x-8,42),(x,45),(x+9,41),(x+16,31)],'#E9CBA5',5)
                    for k in range(-3,4):disk(6,x+k*4,26-.22*k*k,2.,2.,CREAM,gold)
        shaded=wash(-58,734,72,741,'#34232A','#644B48','#392830','#785652','#3C2A31')
        if side:
            patch(2,[(18,766),(59,761),(71,711),(78,662),(98,612),(106,579),(103,545),
                     (76,519),(53,516),(42,534),(43,585),(33,643),(14,684),(8,739)],shaded,ink)
        else:
            patch(2,[(0,792),(-52,755),(-57,677),(-67,588),(-62,549),(-36,519),(4,514),
                     (39,519),(62,549),(67,608),(58,681),(55,737),(36,780)],shaded,ink)
        for tbl in ('neck',):
            pts=d['throat']+d['bodice'][::-1]
            p0=[(p[2] if side else -p[1],p[0]) for p in pts]
            p1=[(p[3] if side else p[1],p[0]) for p in pts[::-1]]
            draw(6,p0+p1,SHELL,light)
        dress=wash(-55,570,56,570,'#94B09B','#DFEFD4','#B7D7BA','#9BBCAB')
        if side:
            patch(7,[(-41,627),(-53,604),(-47,581),(-35,560),(-33,530),
                     (32,530),(30,571),(33,622),(22,650),(2,650),(-24,638),(-41,627)],dress)
            curve(7,[(-43,626),(-27,639),(-12,648),(12,652)],FOAM,4.)
        else:
            patch(7,[(-53,648),(-39,643),(-35,630),(-6,631),(0,628),(8,631),
                     (35,630),(39,643),(53,648),(52,598),(41,547),(42,528),
                     (-41,528),(-42,545),(-52,598),(-53,648)],dress)
            curve(7,[(-48,650),(-36,630),(-9,631),(0,628),(9,631),(36,630),(48,650)],FOAM,4.)
            for s in (-1,1):
                for x in (6.8,17,30):
                    curve(8,[(s*x,629),(s*x*1.07,601),(s*x*.92,568),(s*x*.86,537)],SAGE,1.4,alpha=.85)
            if not back:
                for z in (555,575,595,615):
                    disk(8,0,z,3.4,3.5,HONEY,gold)
                    disk(8,-.44,z+.68,1.6,1.6,CREAM)
        # Project small adjacent panels, keeping the overhang above the underskirt.
        theta=(pi if back else .5*pi if side else 0.)
        for under in (True,False):
            layer=8 if under else 11
            z=hem(d,under)
            zmax=z+95. if under else 529.
            def panels(t):
                return [drape(d,t,u,under) for u in np.linspace(z,zmax,20)]
            angles=np.linspace(theta-.5*pi,theta+.5*pi,106)
            for t0,t1 in zip(angles,angles[1:]):
                u,v=panels(t0),panels(t1)
                k=np.mean([i[3] for i in u[:5]+v[:5]])
                rgb=np.clip(np.sqrt(k)*np.array([187,215,188]),0,255).astype(int)
                pigment='#%02x%02x%02x'%tuple(rgb)
                draw(layer,[project(pt) for pt in u+v[::-1]],pigment,pigment,1.31)
            for angle in (angles[0],angles[-1]):
                curve(layer+1,[project(p) for p in panels(angle)],'#719487',1.3)
            for dz,thick,c in ((0,1.4,SAGE),(4.3,6,FOAM),(8.2,1.1,'#78937F')):
                path=[point(*project(drape(d,t,z+dz,under))) for t in angles]
                paper.ink(0,layer+1,path,c,thick,(1.,))
            for angle,h0,r,spin in print_flowers(d,under):
                dist=cos(angle-theta)
                if dist<=0.:continue
                bloom(layer+1,*project(drape(d,angle,h0,under)),r,dist,spin)
        w=35 if side else 43
        patch(13,[(-w,526),(-w,538),(-w+4,542),(0,542),(w-3,542),(w,538),(w,526),(0,526),(-w,526)],
              wash(-w,530,w,530,'#8BA890','#DAE6C2','#9AB79E'),SAGE)
        if back:
            for s in (-1,1):
                patch(14,[(0,515),(s*16,503),(s*26,414),(s*27,411),(s*6,397),(s*5,401),(s*6,437),(0,515)],dress,SAGE)
                patch(15,[(0,511),(s*39,523),(s*42,512),(s*36,495),(s*18,501),(0,511)],dress,SAGE)
                curve(15,[(s*2,510),(s*25,510),(s*41,517)],SAGE,1.6)
            disk(16,0,511,7,9,MINT,SAGE)
        for s in ((1,) if side else (-1,1)):
            elbow=project(a['elbow'],s)
            wrist=project(a['wrist'],s)
            finger=project(a['fingertip'],s)
            left=[(project(a['shoulder'],s)[0]-13,617),(elbow[0]-13,541),
                  (wrist[0]-9,435),(wrist[0]-7,404),(finger[0]-6,379)]
            right=[(finger[0]+2,370),(wrist[0]+8,397),(wrist[0]+8,437),(elbow[0]+14,537),
                   (project(a['shoulder'],s)[0]+17,617)]
            patch(17,left+right+[left[0]],SHELL,light)
            xx=wrist[0]+(6 if side else 0)
            if not side:xx-=.7*s
            ss=1 if side else -s if back else s
            patch(18,[(xx-5*ss,426),(xx-13*ss,410),(xx-12.7*ss,401),(xx-8*ss,407),
                      (xx-4*ss,411)],SHELL,light,.92)
            for k in range(3):
                curve(18,[(finger[0]+k*3-4,396),(finger[0]+k*3-3,382),(finger[0]+k*3,372)],light,.85)
            if s==1:
                for x in range(-9,13,3):
                    disk(18,wrist[0]+x,449-x*.17,2.,2.,CREAM,gold)
            centre=5 if side else 65*s
            for under in (True,False):
                z0=567 if under else 584
                dx=(8 if not side else 0)*s
                width=(27 if under else 31)
                q=[(centre+dx+t*width,z0+3.3*sin(10*t)+t*3.3*s) for t in np.linspace(-1,1,40)]
                top=spline([(centre+dx+width,z0),(centre+19,632),(centre+7,654),(centre-5,657),
                            (centre-18,644),(centre+dx-width,z0)],32)
                draw(19,q+top.tolist(),wash(centre-26,600,centre+26,600,
                     '#9FBDA4','#D5E5C9','#B2CFB3','#E1EED3','#B5CFAF'),SAGE)
                paper.ink(0,19,xy(q),FOAM,5,(1.,))
                if not under:
                    for k in (-2,-1,1,2):
                        curve(19,[(centre-4+k*3,650),(centre+k*5,626),(centre+dx+k*10,585)],
                              SAGE,1.3,alpha=.86)
                        curve(19,[(centre-1+k*3,650),(centre+4+k*5,626),(centre+dx+k*10+5,585)],
                              CREAM,2.1,alpha=.57)
            bloom(20,centre+4,601,4.95,.92)
            bloom(20,centre+18,622,3.62,.83)
        if not back:
            if side:
                patch(21,[(-47,784),(-55,750),(-51,738),(-61,725),(-54,719),(-52,714),
                         (-43,695),(-37,690),(-25,694),(-8,702),(5,724),(28,762),(5,791)],
                         SHELL,light)
                disk(22,-46,731,4.5,7.1,'#874C36',ink)
                curve(22,[(-53,736),(-46,738),(-39,735),(-34,735)],ink,3)
                disk(23,-48,733,1.5,1.,CREAM)
                curve(23,[(-53,708),(-48,707),(-44,709)],'#AD5B54')
                disk(23,-2,722,7,12,'#FBCAB8',light)
            else:
                patch(21,[(-50,773),(-47,721),(-33,706),(-12,694),(0,690),
                          (14,694),(35,707),(49,726),(49,773),(0,804),(-50,773)],SHELL,light)
                for s in (-1,1):
                    x=s*22
                    disk(22,x,730,12,7.1,CREAM)
                    disk(22,x,730,7,7.22,'#94593E',ink)
                    disk(22,x,731,4.62,5.,'#36252D')
                    disk(22,x-3,733,1.88,1.88,CREAM)
                    disk(22,x+3,726,1.35,.83,'#F9CD86')
                    curve(23,[(s*11,734),(s*18,737),(s*28,737),(s*36,733),(s*39,736)],ink,3.2)
                    curve(23,[(s*9,744),(s*18,747),(s*27,747),(s*32,745)],HAZEL,2.)
                    curve(23,[(s*16,724),(s*25,723),(s*33,725)],'#CC8778',.86)
                curve(23,[(-1,719),(.7,718),(1.5,719)],'#B97968',1.1)
                patch(23,[(-8,709),(0,708),(8,709),(0,706),(-8,709)],'#E48D79','#AA5648',.86)
                curve(23,[(-5,708),(0,707.85),(4,708)],CREAM,1.)
        if side:
            patch(24,[(-54,741),(-64,765),(-45,797),(-8,823),(38,809),(63,771),
                      (69,721),(74,674),(92,620),(104,564),(87,532),(53,514),
                      (80,574),(53,633),(27,680),(8,721),(-9,733),(-48,761),(-54,741)],shaded,ink)
            for j in range(4):
                curve(25,[(-12+j*11,817),(12+j*12,782),(23+j*13,704),(49+j*11,636),
                        (81+j*8,569),(54,519+j*2)],'#A17A65' if j==2 else '#291D23',1.9)
            curve(25,[(-18,813),(-34,793),(-31,761),(-1,746),(21,747)],HAZEL,6.)
            curve(25,[(65,726),(78,658),(105,605),(112,567),(103,546)],ink,1.1)
            curve(25,[(0,735),(7,709),(-8,694),(-6,679)],hair,6.)
        elif back:
            patch(24,[(0,825),(-32,816),(-56,773),(-59,712),(-57,654),(-68,580),
                      (-59,547),(-31,523),(0,518),(36,523),(59,547),(67,581),(58,650),
                      (58,718),(53,781),(31,815),(0,825)],shaded,ink)
            for j in range(-4,5):
                s=-1 if j<0 else 1
                f=j/4.
                curve(25,[(j*3,819), (51*f,768),(54*f,682),(61*f,614),
                          (63*f,568+j*3),(44*f,534+j),(8*f,518+abs(j)*2)],'#302128',2.3)
                curve(25,[(j*3,819),(49*f,782),(53*f,708),(59*f,642)],'#A67B6A',1.6)
            curve(25,[(-21,786),(-34,686),(-26,596),(9,536),(36,528)],HAZEL,7.,alpha=.6)
            for s in (-1,1):
                curve(25,[(48*s,750),(52*s,688),(65*s,622),(71*s,579),(63*s,552),(40*s,530)],
                      '#473033',2.9)
                curve(25,[(53*s,720),(56*s,671),(69*s,597),(62*s,553),(40*s,536),(21*s,524)],
                      '#92685A',1.52)
        else:
            for s in (-1,1):
                patch(24,[(-2*s,820),(s*17,824),(s*44,807),(s*57,778),(s*59,732),
                          (s*54,702),(s*46,690),(s*48,727),(s*25,751),(s*11,776),(-3*s,784),(-2*s,820)],
                      wash(s*4,779,s*60,771,'#4C393B','#7B5C55','#493338','#271E26'),ink)
                curve(25,[(0,813),(s*12,799),(s*16,766),(s*32,746),(s*53,737)],HAZEL,4.)
                curve(25,[(s*11,799),(s*26,782),(s*43,753),(s*58,748)],'#987360',1.74)
                curve(25,[(s*30,812),(s*50,782),(s*64,751),(s*60,724)],ink,1.23)
        if not back:
            for s in ((1,) if side else (-1,1)):
                strand=[project(pt) for pt in face_frame(s)]
                curve(26,strand,ink,12.,(.48,.91,1.,.82,.68,.07))
                curve(27,strand,HAZEL,6.4,(.39,.77,.94,.74,.31,.04))
                curve(27,[(x+(3 if side else 6)*s,z+5) for x,z in strand],hair,1.2)
            x,z=(4,764) if side else (50,764)
            for az in (.42,-.2,-1.):
                disk(28,x+10*cos(az),z+10*sin(az),8.2,3.91,'#A9BA6D','#879866',az)
            bloom(29,x,z,12,.9)
    head=['<svg xmlns="http://www.w3.org/2000/svg" width="1760" height="1370" viewBox="0 0 1760 1370">',
          '<rect width="1760" height="1370" fill="#fffdf9"/>',
          text(65,67,'予宁',37,'#334C3F',serif=True,spacing=5),
          line(171,39,154,70,'#819787',1.6),text(193,65,'花艺社   ·   雏菊与薄荷',25,'#487259',serif=True,spacing=4),
          text(1696,65,f'中性站姿    /    纸样   {d["revision"]:02d}       同一比例    ·    单位  cm',18,'#566F63','end'),
          line(64,94,1696,94,'#C6D4C8'),line(64,94,164,94,'#638C78',3.5),*elem,
          '<defs>'+''.join(paper.defs)+'</defs>',field(paper),
          line(64,1296,1696,1296,'#C6D4C8'),text(66,1339,'身高  165     ·     颈宽  6.4     ·     肩轴间距  25     ·     腰线  107     ·     下摆中线  33.4     ·     鞋长  23.1',17,'#546B61'),
          text(1696,1339,'双层荷叶袖   /   抽褶斜摆   /   珍珠搭带鞋',17,'#546B61','end'),'</svg>']
    (destination/'standing.svg').write_text(''.join(head))
    (destination/'standing.json').write_text(json.dumps(paper.records,separators=(',',':')))
