"""The wedding fit uses the veil comb as the head pivot and the shoe sole as zero."""
from math import sin,cos,pi,exp
from yuning_pattern import ease,interpolate

SKIN='#FFE8DB'
ONYX='#382632'
SILK='#FFF9F1'
LINING='#E9DCD8'
SEAM='#CBA889'
THREAD='#EBD1A6'


def subject(info):
    from dataclasses import replace
    return replace(info,opening=15.11,eye_width=28.8,tilt=1.78,smile=.835,
                   iris='804554',hair='52303F',skin='FFE6DB',wrist='')


def crest(a):
    u=abs(sin(a))
    if cos(a)<0.:
        return 585.+51.*u**2.4
    return 602.+16.*(1.-exp(-(u/.29)**1.65))+18.*u**5.5


def fabric(d,a,z,under=False,bias=0.):
    """Unbroken pleats grow from the waist and fan out behind the heel."""
    w,f,b=interpolate(d['silk'],z)
    c,u=cos(a),sin(a)
    front=max(0.,c)
    back=max(0.,-c)
    hem=d['levels']['inner' if under else 'outer']
    foot=ease((hem+94.-z)/94.)
    spread=ease((517.-z)/273.)
    if under:
        w-=9.
        f+=9.
        b-=9.
    # Extend the centre back without widening the entire circle.
    sweep=53.*back**3.8*ease((237.-z)/220.)
    arc=(a+.034*sin(a*5.+.66)+.026*cos(a*3.-.017*z))*12.
    fold=.78*cos(arc)+.37*sin(2.*arc-.66)+.18*cos(arc*3.+.81)
    tension=sin(4.*a-.66)*exp(-((z-452.)/49.)**2)
    offset=(1.18+spread*6.1)*fold+1.22*tension+bias
    edge=cos(16.*a+.127)*(.98 if under else 7.36)
    edge+=1.3*sin(6*a-.6)+2.6*cos(4*a+.2)+2.3*front-5.03*back**3
    h=z+foot*edge
    f-=offset
    b+=offset
    y=-c*(-f if c>=0 else b)+sweep
    x=(w+offset)*u
    tint=.965+.133*fold-.036*u*u-.13*exp(-((z-508.)/12.)**2)
    return x,y,h,tint


def lay_out(plan,destination):
    from board import Paper,ellipse,field,line,text,spline
    import json
    import numpy as np
    d=plan['standing']
    h,a=d['levels'],d['anchors']
    sheet=Paper([('南门','婚礼','闻樱')],size=1920,zoom=1.,pivot=(0,0))
    out=['<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1360" viewBox="0 0 1920 1360">',
         '<rect width="1920" height="1360" fill="#fffdfa"/>',
         text(59,60,'闻樱',39,'#572D42',serif=True,spacing=5),
         text(189,58,'南门婚礼    /    珍珠与山茶',25,'#904C5E',serif=True,spacing=3),
         text(1861,58,'原型空间     ·     轴线与轮廓      /      单位 cm',18,'#88645E','end'),
         line(60,91,1860,91,'#D7C6C0'),line(60,91,160,91,'#9A6473',3.)]
    for view,ox in enumerate((370.,889.,1533.)):
        side=view==1
        back=view==2
        across=(1,) if side else (-1,1)
        def project(p,s=1):
            x,y,z=p[:3]
            return (y if side else x*s*(-1 if back else 1),z)
        def xy(x,z):return ox+x*1.25,1185.-z*1.25
        def draw(n,pts,fill,pen=SEAM,weight=1.24):
            q=np.array([xy(*p) for p in pts])
            if fill:sheet.fill(0,n,q,fill)
            if pen:sheet.ink(0,n,np.vstack([q,q[:1]]) if fill else q,pen,weight,(.76,1,.90,.76))
        def curve(n,pts,pen,w):
            sheet.ink(0,n,spline(np.array([xy(*p) for p in pts]),36),pen,w,(.21,1,.87,.18))
        def oval(n,x,z,w,h,c,pen=None):
            draw(n,ellipse(x,z,w,h,32),c,pen)
        for layer,name in enumerate(('crown','eye','chin','shoulder','neckline','waist','hip','outer','floor')):
            yy=xy(0,h[name])[1]
            out.append(line(ox-237.,yy,ox+(367 if side else 237),yy,'#DFCFCB',1.,'4 7'))
            if not view:out.append(text(ox-251.,yy+6.,f'{h[name]*.2:g}',15,'#906E6B','end'))
        out.append(text(ox,1249,['正面','左侧','背面'][view],23,'#854957','middle',500,True,5))
        for s in across:
            x=project(a['ankle'],s)[0]
            oval(1,x-(20 if side else 0),13.,47 if side else 22,11.,THREAD,SEAM)
        for j,under in enumerate((True,False)):
            z0=h['inner' if under else 'outer']
            rows=[z0+i*(516.-z0)/30 for i in range(31)]
            start=0. if side else .5*pi if back else -.5*pi
            def p(a,z):return project(fabric(d,a,z,under))
            hem=[p(start+pi*i/72,z0) for i in range(73)]
            points=hem+[p(start+pi,z) for z in rows[1:]]+[p(start,z) for z in rows[::-1]]
            tone=sheet.wash(xy(-171,300),xy(171,300),[(0,'#D6C6C4'),(.37,SILK),(.69,'#F2E4DD'),(1,'#DACDD3')])
            draw(3+j*2,points,LINING if under else tone)
            if not under:
                for i in range(1,12):
                    angle=start+pi*i/12.
                    curve(6,[p(angle,z) for z in rows],LINING if i%2 else '#FFFDF9',5.23)
                for offset in (3.8,19.):
                    draw(7,[p(start+pi*i/72,z0+offset) for i in range(73)],None,THREAD,2.2)
                for i in range(8):
                    x,z=p(start+pi*(i+.5)/8,z0+32.)
                    for n in range(6):
                        oval(9,x+3.1*sin(n*pi/3),z+3.1*cos(n*pi/3),2.31,2.76,SILK,THREAD)
                    oval(10,x,z,2.07,2.07,SEAM)
        for s in across:
            arm=[project(a[k],s) for k in ('shoulder','elbow','wrist','palm','fingertip')]
            curve(11,arm,'#CB897F',38)
            curve(12,arm,SKIN,34)
        def tubes(rows):
            return ([(f if side else -w,z)for z,w,f,b in rows]+
                    [(b if side else w,z)for z,w,f,b in rows[::-1]])
        draw(13,tubes(d['bodice']+d['neck']),SKIN,'#D3A393')
        start=0. if side else .5*pi if back else -.5*pi
        def edge(a):
            z=crest(a)
            w,f,b=interpolate(d['bodice'],z)
            return project((w*sin(a),(-f if cos(a)>0 else b)*-cos(a),z))
        outline=[edge(start+pi*i/72)for i in range(73)]
        cut=tubes(d['bodice'][:11])
        draw(14,cut[:11]+outline+cut[11:],SILK)
        draw(16,outline,None,THREAD,3.4)
        if not side:
            for s in (-1,1):
                curve(17,[(40*s,619),(28*s,595),(23*s,545),(31*s,519)],THREAD,1.98)
            if back:
                for i in range(9):oval(18,0,580-i*6.,2.,2.,SILK,SEAM)
        w=36 if side else 45
        draw(19,[(1-w,512),(-w,530),(w,530),(w-1,512)],LINING,SEAM)
        if side:
            curve(19,arm,'#CB897F',38)
            curve(20,arm,SKIN,34)
        for s in across:
            outer=[(z,64.5+.162*(641.-z)-7.*ease((z-626.)/27.),6.,w,r) for z,w,r in d['sleeve']]
            rim=[(y-r if side else s*(x-w),z)for z,x,y,w,r in outer]
            rim.extend([(y+r if side else s*(x+w),z)for z,x,y,w,r in outer[::-1]])
            draw(21,rim,SILK)
        oval(22,4 if side else 0,753,57 if side else 54,65.,ONYX)
        if not back:
            if side:
                draw(23,[(-39,772),(-49,736),(-57,718),(-53,716),(-42,689),
                         (-29,688),(-7,696),(1,721),(-9,759)],SKIN,'#D3A393')
                oval(24,-44,729,4.,6.8,ONYX)
            else:
                oval(23,0,736,49,48,SKIN)
                for s in across:
                    oval(24,21*s,729,8.6,7.,'#8A5247')
                    oval(25,21*s-2,731,1.85,1.85,'#FFF9EA')
                    curve(26,[(7*s,733),(19*s,737),(33*s,734)],ONYX,2.8)
                    curve(26,[(6*s,812),(27*s,785),(43*s,754),(53*s,720)],ONYX,24.)
                curve(26,[(-6,706),(0,705),(7,707)],'#BE6362',1.86)
        if side or back:
            oval(26,63 if side else 0,723,26 if side else 38,27,'#563F45',ONYX)
            for t in (-1,0,1):
                curve(27,[(38 if side else -25,718+6*t),(66 if side else 0,733+6*t),
                          (86 if side else 25,709+6*t)],'#AA7E6B',1.26)
        for s in across:
            curve(28,[(-15 if side else s*39,774),(-25 if side else s*51,752),
                      (-29 if side else s*47,720),(-21 if side else s*51,688)],ONYX,6.94)
            oval(29,-11 if side else 52*s,717,2.88,5.06,'#FFF6CD',SEAM)
    out+=['<defs>'+''.join(sheet.defs)+'</defs>',field(sheet),line(60,1281,1860,1281,'#DBCDC7'),
          text(61,1328,'发顶  163.4     ·     头部旋转轴  140.3     ·     肩轴间距  25.8     ·     腰线  104.4',18,'#88645E'),
          text(1861,1328,'盘发与珍珠发箍共用旋转轴，拖尾落在头纱前。',18,'#88645E','end'),'</svg>']
    (destination/'standing.svg').write_text(''.join(out))
    (destination/'standing.json').write_text(json.dumps(sheet.records,separators=(',',':')))
