"""书瑶 · crown, tassel suspension, shoulder line and gown on the 2 mm grid."""
from math import cos,sin,pi,exp
from yuning_pattern import ease,interpolate


def subject(info):
    from dataclasses import replace
    return replace(info,name='书瑶',club='毕业典礼',opening=15.74,eye_width=28.55,
                   tilt=2.19,smile=.91,skull=.917,width=.928,skin='FFE8DC',
                   iris='76506C',hair='54384D',wrist='',glasses='')


def cloth(d,a,z,amount=0.):
    w,f,b=interpolate(d['robe'],z)
    c,u=cos(a),sin(a)
    skirt=ease((529.-z)/251.)
    opening=exp(-(u/.18)**2)*max(c,0.)
    wave=a+.012*sin(3.*a+.01*z)+.009*cos(5.*a-.008*z)
    line=14.*wave+.0027*(z-507.)
    ridge=.86*cos(line)-.31*cos(2.*line-.58)+.16*sin(7.*a+.27)
    lift=(1.28+5.26*skirt)*(1.-.7*opening)*ridge
    placket=opening*exp(-((w*u)/3.8)**2)
    x=(w+lift+amount)*u
    y=.5*(b+f)-(.5*(b-f)+lift+amount)*c-1.61*placket
    h=z+ease((315.-z)/99.)*(2.83*cos(6.*a+.16)+1.22*sin(9.*a+.37))
    shade=.996+.141*ridge-.074*u*u-.11*placket
    return x,y,h,shade


def sleeve(d,z):
    a=d['anchors']
    u,e,h=(a[k]for k in ('shoulder','elbow','wrist'))
    upper=z>=e[2]
    start,end=(u,e) if upper else (e,h)
    t=(start[2]-z)/(start[2]-end[2])
    x=start[0]+(end[0]-start[0])*t-5.74*ease((z-641.)/21.)
    y=start[1]+(end[1]-start[1])*t
    return x,y,*interpolate(d['sleeve'],z)


def lay_out(plan,destination):
    import json
    import numpy as np
    from board import Paper,ellipse,field,line,text,spline
    d=plan['standing']
    l=d['levels']
    ink='#23243B'
    skin='#FFE6D9'
    hair='#553A4D'
    trim='#DBAF61'
    blue='#3658A7'
    paper=Paper([('主楼','毕业','书瑶')],size=1920,zoom=1.,pivot=(0,0))
    out=['<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1360" viewBox="0 0 1920 1360">',
         '<rect width="1920" height="1360" fill="#FCFBF8"/>',
         text(58,61,'书瑶',38,'#492E41',serif=True,spacing=6),
         text(179,58,'毕业花道     /    靛青与金穗',25,'#354D81',serif=True,spacing=4),
         text(1860,58,'立姿原型    ·    轴线与轮廓     /     单位 cm',18,'#685F76','end'),
         line(60,91,1860,91,'#C6C8D7'),line(60,91,166,91,blue,3.)]
    for j,x0 in enumerate((361.,959.,1557.)):
        side=j==1
        back=j==2
        signs=(1,) if side else (-1,1)
        def xy(x,z):return x0+x*1.21,1182.-z*1.21
        def poly(i,pts,color,pen=ink,width=1.16):
            q=np.array([xy(x,z)for x,z in pts])
            if color:paper.fill(0,i,q,color)
            if pen:paper.ink(0,i,np.vstack((q,q[:1]))if color else q,pen,width,(.81,1,.94,.81))
        def oval(i,x,z,w,h,c,pen=None):
            poly(i,ellipse(x,z,w,h,32),c,pen)
        def curve(i,pts,pen,w):
            paper.ink(0,i,spline(np.array([xy(x,z) for x,z in pts]),40),pen,w,(.41,1,.91,.41))
        for key in ('cap','crown','eye','chin','shoulder','waist','hip','knee','robe','floor'):
            y=xy(0,l[key])[1]
            out.append(line(x0-224,y,x0+224,y,'#DACDD7',.9,'4 7'))
            if not j:out.append(text(x0-239,y+5,f'{l[key]*.2:g}',15,'#665574','end'))
        out.append(text(x0,1243,('正面','左侧','背面')[j],23,'#384C70','middle',500,True,5))
        for s in signs:
            x=10 if side else 26*s
            curve(1,[(x,15),(x,114),(x,180),(x,235)],'#C18A7B',33.)
            curve(2,[(x,15),(x,114),(x,180),(x,235)],skin,29.)
            oval(3,x-(22 if side else 0),14.,52 if side else 21,14.,'#632738',ink)
            poly(4,[(x-13,35),(x-15,98),(x+15,98),(x+13,36)],'#FFF8EC')
        oval(5,6 if side else 0,699,58,65,hair)
        poly(6,[(-18,720),(-18,646),(18,646),(18,720)],skin,'#DFA18A')
        base=0. if side else .5*pi if back else -.5*pi
        def project(a,z):
            x,y,h,_=cloth(d,a,z)
            return y if side else -x if back else x,h
        levels=[row[0]for row in d['robe']]
        outline=[project(base+i*pi/60.,l['robe'])for i in range(61)]
        outline.extend(project(base+pi,z)for z in levels[1:])
        outline.extend(project(base,z)for z in levels[::-1])
        wash=paper.wash(xy(-114,360),xy(114,360),[(0,'#212338'),(.28,'#303352'),(.52,ink),(.81,'#363958'),(1,ink)])
        poly(7,outline,wash)
        for i in range(1,14):
            curve(8,[project(base+i*pi/14,z)for z in levels[:11]],'#191A30' if i%2 else '#3B3D57',4.)
        for i,t in enumerate((blue,trim)):
            poly(9, [project(base+k*pi/60,216+6*i)for k in range(61)],None,t,5 if i==0 else 1.83)
        if not side:
            if not back:
                poly(10,[(-24,666),(0,551),(24,666)],'#FAF8ED')
            for s in signs:
                poly(11,[(s*16,668),(s*45,660),(s*51,636),(s*33,591),
                         (s*5,552),(0,545),(s*16,607)],blue,trim,2.1)
            if back:poly(12,[(-23,669),(-39,650),(-26,608),(0,556),(26,608),(39,650),(23,669)],blue,None)
            else:
                for z in (537,514,491):oval(12,0,z,3.3,3.3,trim)
                for s in signs:poly(12,[(0,633),(21*s,642),(20*s,625)],'#647ACC',trim,1.1)
                oval(13,0,633,4.,4.,trim)
        for s in signs:
            xx=-13 if side else 113*s
            curve(13,[(xx,417),(xx,438),(xx+(7 if side else -6*s),472)],skin,21.)
            oval(14,xx,405.,11.6,35,skin,'#DFA18A')
            cut=[(z,*sleeve(d,z)) for z,*_ in d['sleeve']]
            left=[(y-r if side else s*(x-w),z)for z,x,y,w,r in cut]
            right=[(y+r if side else s*(x+w),z)for z,x,y,w,r in cut]
            poly(15,left+right[::-1],ink)
            for h,c,w in ((9.,blue,12.),(17.,trim,1.76),(3.,trim,1.5)):
                poly(16,[(u,z+h)for u,z in (left[0],right[0])],None,c,w)
        oval(17,4 if side else 0,759,62,66,hair)
        if not back:
            if side:
                poly(18,[(-43,772),(-48,742),(-57,723),(-54,720),(-43,695),
                         (-28,693),(-4,710),(7,733),(-1,771)],skin,'#DFA18A')
                oval(19,-44,735,4.5,6.5,'#614665')
            else:
                oval(18,0,743,49,50,skin,'#CC9688')
                for s in signs:
                    oval(19,21*s,734,8.4,8.1,'#634867')
                    oval(20,21*s-2.23,736,2.01,2.,'#FFF7ED')
                    curve(21,[(5*s,737),(22*s,743),(33*s,739)],hair,3.7)
                    curve(22,[(5*s,801),(16*s,784),(19*s,763),(29*s,753)],hair,22.)
                curve(21,[(-6,712),(0,711),(6,713)],'#BE6566',2.15)
        for s in signs:
            curve(23,[(-23 if side else 32*s,786),(-31 if side else 54*s,755),
                      (-12 if side else 51*s,722),(-16 if side else 45*s,682)],hair,21.)
            oval(24,-4 if side else s*51,712,2.7,4.1,trim)
        if not back:
            clip=-42. if side else -45.
            curve(25,[(clip+3,758),(clip-4,761),(clip-10,766)],trim,2.2)
            oval(25,clip,758,3.5,3.5,'#FFF5C5',trim)
        def tilt(x,z):return x,z+(.112*x if side else 0)
        poly(26,[tilt(x,z)for x,z in ((-69,791),(-63,841),(63,841),(69,791))],ink)
        poly(27,[tilt(x,795)for x in (-69,69)],None,blue,4.5)
        poly(28,[tilt(x,z)for x,z in ((-107,840),(-107,844),(107,844),(107,840))],ink)
        end=-43 if side else -81 if back else 81
        curve(29,[(0,847),(end*.8,847),(end,838),(end,773)],trim,2.5)
        poly(30,[(end-3,773),(end-6,729),(end+6,729),(end+3,773)],trim,'#AA7039')
    out.extend(['<defs>'+''.join(paper.defs)+'</defs>',field(paper),line(60,1282,1860,1282,'#D3C7D0'),
                text(60,1326,'发顶  165.0     ·     额前帽带  158.0     ·     肩轴间距  25.8     ·     袍长至离地  42.2',18,'#5D536D'),
                text(1860,1326,'帽板、穗绳与流苏共用头部旋转轴。',18,'#5D536D','end'),'</svg>'])
    (destination/'standing.svg').write_text(''.join(out))
    (destination/'standing.json').write_text(json.dumps(paper.records,separators=(',',':')))


def complexion_detail(tex):
    import numpy as np
    import plan
    v,u=np.mgrid[0:1024,0:512]
    u=np.abs((u+.5-256.)/3.34)
    v=718.-(v+.5-512.)/5.4
    cheek=tex[:,:512]
    plan.tint(cheek,'EE747E',.18*plan.spot(u,v,31.,674.,13.,5.6))
    plan.tint(cheek,'CB3976',.16*plan.spot(u,v,2.,658.9,8.,2.2))
