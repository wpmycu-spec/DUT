"""知夏 · golden frames, rose cable knit and a plait. Atelier 2 mm grid.

All elevations, landmarks and the cross-sections used for the standing study
are inputs to the corresponding Blender pieces.
"""
from math import pi, sin, cos, tau

ROSE='#E9A3AA'
PETAL='#F0AFB5'
BERRY='#B66470'
RIB='#FFEEDE'
PAPER='#FFFEF4'
WHEAT='#FAEEDD'
INK='#492533'
BROWN='#814839'
HONEY='#CB8141'
SKIN='#FFEADF'


def subject(info):
    from dataclasses import replace
    return replace(info,opening=16.36,eye_width=28.7,tilt=1.74,smile=1.38,
                   iris='A35B32',skin='FFE4D8')


def ease(t):
    t=min(1.,max(0.,t))
    return t*t*(3.-2.*t)


def at(rows,h):
    for lo,hi in zip(rows,rows[1:]):
        if h<=hi[0]:break
    k=min(1.,max(0.,(h-lo[0])/(hi[0]-lo[0])))
    return [a+(b-a)*k for a,b in zip(lo[1:],hi[1:])]


def plait(d,t,j):
    z=706.-140.*t
    x,y=at([(z,x,y) for x,y,z in d['plait'][::-1]],z)
    phi=10.94*t+tau*j/3.+.56
    bulk=1.-.41*t+.11*sin(pi*t)
    return x+12.65*sin(phi)*bulk,y+9.43*sin(2*phi)*bulk,z,bulk


def caress(s):
    return [(s*x,y,z) for x,y,z in (
        (42,-41,778),(50,-38,753),(51,-28,736),(49,-20,721),
        (51,-14,707),(50,-10,698),(46,-10,687),(39,-16,679+s*2.6))]


def cable(axis,z,phase):
    angle=tau*(z-512.)/31.+phase+.063*axis
    return axis+2.97*sin(angle),cos(angle)


def lay_out(plan,destination):
    import json
    import numpy as np
    from board import Paper, ellipse, spline, field, text, line

    d=plan['standing']
    a=d['anchors']
    h=d['levels']
    paper=Paper([('文学社','立姿','知夏')],size=1800,zoom=1.,pivot=(0,0))
    scale=1.28
    base=1198
    elem=[]
    stroke='#845F60'
    light='#C49582'
    hair='#673739'
    ink=INK
    gold='#BE8148'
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
        for name in ('crown','eye','chin','clavicle','sleeve','sweater','hip','hem','knee','cuff','floor'):
            y=point(0,h[name])[1]
            elem.append(line(ox-205,y,ox+205,y,'#E0D8D1',.8,'3 7'))
            if not view:elem.append(text(ox-217,y+5.,'%g'%(h[name]*.2),15,'#917671','end'))
        elem.extend([line(ox-202,base,ox+202,base,'#C0ACA0',1.3),
                     text(ox,1262,['正面','左侧','背面'][view],23,'#52363A','middle',500,True,5)])
        leg=wash(0,595,0,413,'#F3C4BC','#FFE9D9',SKIN)
        denim=wash(-79,311,79,311,'#D8C0AC','#FFF8EE','#F2DECA','#FFF7EC','#DFC7B3')
        # Low canvas shoes, cut at one scale with the denim opening.
        for s in ((1,) if side else (-1,1)):
            x,z=project(a['ankle'],s)
            if side:
                patch(2,[(-81,11),(-71,21),(-48,26),(-24,43),(2,52),
                         (21,42),(39,43),(43,14),(-15,8),(-81,11)],PETAL)
                patch(3,[(-81,13),(-72,19),(-50,23),(-44,19),(-44,13),(-81,13)],PAPER)
                draw(4,[(-81,12),(-34,11),(43,12),(42,1),(-70,1),(-81,4)],RIB)
                curve(5,[(-79,7),(-47,6),(8,6),(42,7)],'#B07972',1.27,(.8,1,.8))
                curve(5,[(-25,14),(-33,27),(-10,41)],PAPER,3.7)
                for q in range(4):
                    disk(6,-36+6*q,21+3*q,2.6,2.6,PAPER,light)
                    curve(7,[(-52+7*q,25+4*q),(-42+6*q,26+3*q),(-36+6*q,22+3*q)],PAPER,2.5)
            else:
                patch(2,[(x-26,12),(x-21,31),(x-10,53),(x+10,54),(x+22,32),(x+26,12),(x,7),(x-26,12)],PETAL)
                if not back:
                    for k in range(4):
                        w=13.-k
                        curve(3,[(x-w,26+5*k),(x,28+5*k),(x+w,25+5*k)],PAPER,3.8,(.75,.95,.75))
                    patch(4,[(x-25,12),(x-17,22),(x,24),(x+18,22),(x+25,12),(x,8)],PAPER)
                else:draw(4,[(x-6,46),(x-4,15),(x+4,15),(x+6,46)],ROSE)
                draw(5,[(x-26,12),(x+26,12),(x+25,0),(x-25,0)],RIB)
            # The upper corners of both legs share a curved rise.
            rows=d['leg']+[[401,36.7,37.,-49.,49.]]
            outer=[(p[4] if side else s*(p[1]+p[2]),p[0]) for p in rows]
            inner=[(p[3] if side else s*(p[1]-p[2]),p[0]) for p in rows]
            seat=d['seat']
            outer+=[(p[3] if side else s*p[1],p[0]) for p in seat]
            if side:inner+=[(p[2],p[0]) for p in seat]
            else:inner+=[(0,423),(0,461),(0,504)]
            draw(7,outer+inner[::-1],denim,None)
            curve(8,outer,light,1.42)
            curve(8,inner if side else inner[:-3],light,1.2)
            if side:
                curve(8,[(-2,485),(-7,425),(-3,265),(4,84),(1,39)],light,1.82)
                curve(8,[(8,465),(43,461),(47,422),(29,408),(11,420),(8,465)],light,1.46)
                curve(8,[(-35,224),(-16,246),(-7,262)],'#DDC6B7',1.86)
            elif back:
                draw(8,[(s*x,z) for x,z in [(12,465),(55,463),(58,421),(35,406),(12,420)]],denim,light,1.65)
                curve(8,[(s*x,z) for x,z in [(13,459),(31,458),(53,456)]],PAPER,1.5)
                curve(8,[(s*1,467),(s*44,480),(s*58,481)],light,1.5)
            else:
                curve(8,[(s*40,490),(s*49,469),(s*68,461)],light,1.73)
                curve(8,[(s*60,490),(s*69,419),(s*65,284),(s*61,49)],light,1.27)
                disk(9,s*35,485,2.6,2.45,gold,light)
            x=6. if side else s*32.
            w=39. if side else 30.
            curve(8,[(x-w,47),(x,52),(x+w,45)],light,1.35,(.75,1,.8))
            curve(8,[(x-w,42),(x,46),(x+w,40)],light,1.21,(.75,1,.8))
            for dz in (58.,76.):
                path=[(x-w*.9,dz+15),(x-w*.44,dz+1),(x+w*.01,dz+4),(x+w*.84,dz+17)]
                curve(8,path,'#D7BFB3',4.,alpha=.43)
                curve(8,[(a,b-3) for a,b in path],PAPER,3.2,alpha=.78)
        if not side:
            curve(9,[(0,493),(0,457),(0,401)],light,1.5)
            if not back:curve(9,[(8,493),(8,451),(6,433),(1,428)],light,1.4)
        shaded=wash(-65,760,65,775,INK,BROWN,'#9D5C48',hair,INK)
        if not back and not side:
            patch(1,[(-35,761),(-50,715),(-30,680),(-17,650),(21,650),(35,687),(52,739),(24,769)],shaded)
        nr=d['neck']
        draw(10,[(p[2] if side else -p[1],p[0]) for p in nr]+[(0,627)]+
             [(p[3] if side else p[1],p[0]) for p in nr[::-1]],SKIN,light)
        cloth=wash(-56,587,53,586,'#D68B92','#FFC6C8','#EBA3AD','#FFBDC2','#D18690')
        rows=d['cardigan']
        left=[(p[2] if side else -p[1],p[0]) for p in rows]
        right=[(p[3] if side else p[1],p[0]) for p in rows]
        draw(11,left+right[::-1],cloth)
        draw(12,left[:5]+right[:5][::-1],RIB,light)
        if side:
            curve(13,[(-40,638),(-34,649),(-25,658),(-10,660),(22,657)],RIB,10.)
        else:
            for x in range(-50,53,3):
                curve(13,[(x,495),(x,501),(x+.3,506)],'#CBAD9B',.86)
            for s in (-1,1):
                for x in range(9,51,3):
                    curve(13,[(s*x,512),(s*x*.93,558),(s*x*1.03,611),(s*x,651)],'#A7525C',.97,alpha=.51)
                if not back:
                    for axis in (21.,36.):
                        for phi in (0,pi):
                            outline=[(s*cable(axis,z,phi)[0],z) for z in np.linspace(508.,638.,66)]
                            curve(14,outline,'#BC6375',5.9,(.4,.95,.96,.56))
                            curve(15,outline,'#FFC5C9',4.,(.38,.94,.94,.42))
            if not back:
                draw(15,[(-6.1,494.),(-6.2,643.),(6.2,643.),(6.1,494.)],RIB,light)
            cap=638. if not back else 647.
            rim=[(-37,659),(-31,cap+9.),(-14,cap+2.),(0,cap),(16,cap+2.),(32,cap+9.),(37,659)]
            patch(16,rim+[(0,663),(-37,659)],SKIN,None)
            curve(17,rim,light,13.,(.74,.98,1.,.98,.74))
            curve(18,rim,RIB,11.,(.74,.98,1.,.98,.74))
            if not back:
                for z in (501.,535.,569.,603.,637.):
                    disk(19,0,z,4.7,4.6,'#FFE8D8',gold)
                    disk(20,-.3,z+.61,3.2,3.1,PAPER)
                    for s in (-1,1):disk(20,s*1.,z,.55,.78,gold)
        for s in ((1,) if side else (-1,1)):
            u,v=project(a['wrist'],s)
            e,q=project(a['elbow'],s)
            arm=[(e-16,573),(e-17,536),(.5*(e+u)-14,490),(u-10,434),(u-11,411),(u+11,411),
                 (u+10,432),(.5*(e+u)+14,492),(e+16,536),(e+17,573)]
            draw(14,arm,leg,light)
            patch(15,[(u-12,418),(u-11,396),(u-5,386),(u+8,388),(u+12,407),(u+8,422)],SKIN,light)
            for k in range(4):
                x=u+(k-1.5)*(3.4 if side else 5.6)
                z=363+abs(k-2)*3+(3 if k==3 else 0)
                path=[(x,401),(x+s*2,381),(x-s*3,z)]
                curve(15,path,light,8.1,(.88,1,.69))
                curve(16,path,SKIN,6.5,(.97,1,.63))
            curve(17,[(u-8*s,419),(u-15*s,401),(u-12*s,387)],SKIN,8.7,(.7,1,.53))
            p=d['puff']
            def cx(z):
                return (4.+.033*(645.-z)) if side else (62.+.167*(645.-z)-6.*ease((z-641.)/18.))*s
            neg=[(cx(z)-(depth if side else w),z) for z,w,depth in p]
            pos=[(cx(z)+(depth if side else w),z) for z,w,depth in p]
            center=cx(590.)
            draw(17,neg+pos[::-1],wash(center-22,614,center+22,602,'#D99198','#FFC5CA','#DE919D'))
            draw(18,neg[:6]+pos[:6][::-1],RIB,light)
            for j in range(-4,5):
                curve(18,[(cx(z)+w*.19*j,z) for z,w,_ in p[6:]],'#BF6677',1.22,alpha=.58)
                curve(18,[(center+3.82*j,559),(center+3.66*j,569)],'#C39D8C',.92)
        if not back:
            if side:
                patch(20,[(-43,783),(-55,748),(-50,738),(-59,723),(-56,718),(-52,713),
                          (-41,691),(-35,688),(-14,697),(4,715),(33,758),(-8,798)],SKIN,light)
                disk(21,-44,731,5.8,7.8,HONEY,ink)
                disk(21,-46,735,2.,1.8,PAPER)
                curve(22,[(-52,735),(-43,739),(-36,736)],INK,3.2)
                curve(22,[(-52,708),(-47,705),(-40,709)],'#AC5A53',1.37)
                disk(22,0,724,8.,11.,'#FFC6B4',light)
                curve(22,[(-4,728),(4,730),(2.5,724),(-2,721)],'#C48074',1.44)
                curve(23,[(-58,745),(-44,738),(-55,716),(-61,720),(-61,740),(-58,745)],gold,1.31)
                curve(23,[(-56,736),(-29,738),(0,735)],gold,1.68,(1,.9,.68))
            else:
                patch(20,[(-50,770),(-48,724),(-35,706),(-16,695),(1,688),
                          (17,695),(34,706),(48,724),(50,771),(0,807),(-50,770)],SKIN,light)
                gx,_,gz=d['spectacles']['centre']
                for s in (-1,1):
                    x=s*21.
                    disk(21,x,732,12.4,7.7,PAPER)
                    disk(21,x,732,6.95,7.8,HONEY,INK)
                    disk(22,x,733,4.45,5.4,'#3E2834')
                    disk(22,x-2.56,735,1.88,1.88,PAPER)
                    disk(22,x+2.65,728,1.41,.83,'#FFEBA8')
                    curve(22,[(s*10,736),(s*18,739),(s*28,739),(s*35,735),(s*38,736)],INK,3.35)
                    curve(22,[(s*9,746),(s*18,749),(s*27,749),(s*32,747)],BROWN,2.)
                    curve(22,[(s*16,725),(s*24,724),(s*32,726)],'#CC8778',.95)
                    ring=ellipse(gx*s,gz,*d['spectacles']['radius'],40,tilt=s*.07)
                    paper.ink(0,23,xy([*ring,ring[0]]),gold,1.32,(.89,1.,.76,1.))
                    curve(23,[(s*38,733),(s*41,734),(s*49,735)],gold,1.81,(1,1,.72))
                curve(24,[(-6,732),(-1,734),(6,732)],gold,1.95,(.87,.8,.9))
                curve(23,[(-1,718),(.7,717),(1.5,718)],'#BE7C69',1.21)
                patch(23,[(-11,709),(0,707),(11,709),(0,703),(-11,709)],'#EA8F7E','#AA5648',.84)
                curve(24,[(-8,708),(0,706.5),(8,708)],PAPER,2.24)
        if side or back:
            # The visible crossing is selected from the depth of each stroke.
            # Reuse three phase-shifted traces from the standing plan.
            for j in range(3):
                strand=[plait(d,t,j) for t in np.linspace(.0,1.,64)]
                path=[project(v) for v in strand]
                curve(22,path,ink,28.,(.82,1.,.94,.86,.67,.55))
                curve(23,path,BROWN,23.4,(.82,1.,.94,.86,.67,.55))
            for j in range(3):
                for i in range(10):
                    segment=[plait(d,t,j) for t in np.linspace(i*.1,(i+1)*.1,7)]
                    pt=segment[3]
                    x0,y0=at([(z,x,y) for x,y,z in d['plait'][::-1]],pt[2])
                    if (pt[0]-x0 if side else pt[1]-y0)<0:continue
                    path=[project(v) for v in segment]
                    r=pt[3]
                    curve(24,path,hair,25.*r,(.86,1.,.91))
                    curve(25,path,'#935744',18.2*r,(.8,1.,.85))
                    curve(26,path,'#C88D6F',2.63*r,(.17,1.,.08))
            bx,bz=project(d['plait'][4])
            for j in (-1,0,1):
                p=[(bx+j*3,570),(bx+5+j*6,539),(bx-3+j*8,517),(bx-11+j*7,510+4*j)]
                curve(24,p,INK,15.,(.39,.94,.82,.04))
                curve(25,p,BROWN,11.2,(.46,.96,.81,.07))
            for s in (-1,1):
                q=.83 if side else 1.
                patch(27,[(bx,bz),(bx+s*q*18,bz+9),(bx+s*q*21,bz-6),(bx,bz)],PETAL,BERRY)
                path=[(bx,bz),(bx+s*q*7,554),(bx+s*q*12,532-4*s)]
                curve(27,path,BERRY,.95+8.41*(s==1 or not side),(.82,1.,.85))
                curve(28,path,PETAL,7.64*(s==1 or not side)+.84,(.79,1.,.88))
            disk(28,bx,bz,5.,5.53,ROSE,BERRY)
        if side:
            patch(27,[(-47,746),(-63,776),(-40,808),(-11,825),(25,820),(56,793),
                      (72,748),(59,706),(38,694),(11,722),(6,738),(-14,741),
                      (-47,765),(-47,746)],shaded,INK)
            for j in range(5):
                curve(28,[(-21+j*9,820),(4+j*10,786),(34+j*8,742),(51,702)],'#B67959',1.54)
            curve(29,[(-24,817),(-49,792),(-53,766),(-36,751),(-11,741),(24,740)],BROWN,9.)
            curve(29,[(-23,812),(-68,788),(-69,762),(-55,738)],BROWN,3.1)
        elif back:
            patch(27,[(0,825),(-22,821),(-44,806),(-60,757),(-48,716),(0,692),(48,715),(60,754),(46,803),(22,821),(0,825)],shaded,INK)
            for s in (-1,1):
                for k in range(5):
                    curve(28,[(s*(4.+6*k),819-k*1.7),(s*(14+11*k),775-k*5.),
                              (s*(13+9*k),740-k*3.),(0,693+2.*k)],INK,2.21)
                    curve(28,[(s*(6.+6*k),819-k*1.7),(s*(18+10*k),774-k*5.),
                              (s*(16+9*k),740-k*3.),(0,693+2.*k)],'#BC7E5C',1.76)
                for j in range(2):
                    path=[(s*58,750-j*19),(s*43,730-j*14),(s*20,710-j*9),(2*s,693-j*6)]
                    curve(29,path,ink,18.,(.48,1.,.72,.1))
                    curve(29,path,BROWN,13.,(.5,.93,.72,.14))
                curve(29,[(s*48,784),(s*65,748),(s*53,714),(s*36,681)],hair,1.4)
        else:
            patch(27,[(-57,724),(-63,749),(-47,795),(-21,820),(-4,824),(13,823),
                      (42,808),(60,758),(56,726),(32,745),(17,768),(4,779),(-6,778),
                      (-25,745),(-50,730),(-57,724)],shaded,INK)
            for s in (-1,1):
                for j in range(4):
                    path=[(6*s,818),(s*(18+6*j),792),(s*(27+8*j),758),(s*(46+3*j),733+j*2)]
                    curve(28,path,'#C18462' if j%2 else ink,2.33,(.16,1.,.86,.12))
                curve(29,[(4,816),(s*38,804),(s*63,757),(s*59,726),(s*48,712)],hair,1.66)
            curve(29,[(-4,814),(-15,784),(-13,756),(-4,738)],hair,12.,(.31,1,.78,.05))
            curve(29,[(-6,810),(-12,785),(-7,755),(3,740)],BROWN,4.23)
            curve(29,[(-9,816),(3,824),(13,815),(22,811)],hair,1.82)
        for s in ((1,) if side else (-1,1)):
            p=[project(pt) for pt in caress(s)]
            curve(29,p,INK,8.56,(.33,1,.83,.72,.08))
            curve(30,p,BROWN,5.84,(.36,.87,.82,.73,.08))
            curve(30,[(x+s*5.,z+3.) for x,z in p],'#B8795A',1.43)
    head=['<svg xmlns="http://www.w3.org/2000/svg" width="1760" height="1370" viewBox="0 0 1760 1370">',
          '<rect width="1760" height="1370" fill="#fffdf9"/>',
          text(65,67,'知夏',37,'#53363E',serif=True,spacing=5),
          line(171,39,154,70,'#967878',1.6),text(193,65,'文学社   ·   玫瑰与卷页',25,'#87535F',serif=True,spacing=4),
          text(1696,65,'中性站姿    /    纸样   01       同一比例    ·    单位  cm',18,'#88645E','end'),
          line(64,94,1696,94,'#D7C6C0'),line(64,94,164,94,'#A3626E',3.5),*elem,
          '<defs>'+''.join(paper.defs)+'</defs>',field(paper),
          line(64,1296,1696,1296,'#D7C6C0'),text(66,1339,'身高  165     ·     瞳间距  8.4     ·     肩轴间距  24.8     ·     裤口  8     ·     鞋长  24.8',17,'#765C58'),
          text(1696,1339,'玫瑰针织开衫   /   奶油色直筒裤   /   帆布鞋',17,'#765C58','end'),'</svg>']
    (destination/'standing.svg').write_text(''.join(head))
    (destination/'standing.json').write_text(json.dumps(paper.records,separators=(',',':')))


def weave(tex):
    """Bake pink makeup and a white, loop-knit texture into disjoint UV areas."""
    import numpy as np
    import plan
    z,x=np.mgrid[:1024,:512]
    x=np.abs((x+.5-256.)/3.34)
    z=718.-(z+.5-512.)/5.4
    face=tex[:,:512]
    plan.tint(face,'D97672',.23*plan.spot(x,z,30.,698.,16.,4.1))
    plan.tint(face,'F68C78',.24*plan.spot(x,z,34.,674.,13.,6.4))
    plan.tint(face,'CB7062',.13*plan.spot(x,z,5.,677.,4.,9.))
    plan.tint(face,'F6937C',.21*plan.spot(x,z,0.,675.8,4.7,3.7))
    plan.tint(face,'D96D66',.35*plan.spot(x,z,2.,659.3,10.,2.3))
    plan.tint(face,'FFEAD8',.45*plan.spot(x,z,1.,689.,6.,7.))
    y,x=np.mgrid[:114,:464]
    rng=np.random.default_rng(6301)
    lane=y/3.59
    pitch=x/5.74
    # Stagger the two halves of each V stitch, differently at hem and cuff.
    angle=pitch+.43*np.abs(lane-np.round(lane))+.056*np.sin(.091*x+.7*lane)
    rib=.5+.5*np.cos(tau*lane)
    loop=.5+.5*np.cos(tau*angle)
    grain=.45*rng.normal(size=y.shape)
    # A flat neutral stripe under the crossover stitches and the ivory band.
    swatch=np.clip(np.round((224.+19.*rib+11.*loop+7.1*grain)/3.)*3,195,255)
    tex[:114,:464]=swatch[:,:,None]

    # A fine diagonal twill occupies the adjacent strip.
    twill=248.+2.31*np.sin(1.88*x+2.28*y)+1.88*rng.normal(size=y.shape)
    tex[:114,359:464]=np.round(np.clip(twill[:,359:464],231.,255.))[:,:,None]
