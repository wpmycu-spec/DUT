"""Front, side and back constructions of the photography club student."""
import numpy as np
from board import PEN,NOTE,spline
from fit_chart import BASE

INK='#353445'
COTTON='#c7d3e9'
SKIN='#f9e9df'
TWILL='#e7d5be'
HAIR='#635961'


def construction(ticket,index,ox):
    """One set of station tables for all three projections in 2 mm units."""
    side=index==1
    back=index==2
    a=ticket['anchors']
    sections=[]
    def path(points,fill=None,pen=PEN,width=1.45,curve=True):
        pts=np.array([(ox+x,BASE-z) for x,z in points],float)
        if curve and len(points)>=3:pts=spline(pts,66)
        d='M'+' L'.join('%.2f %.2f'%tuple(p) for p in pts)
        if fill:d+=' Z'
        sections.append(f'<path d="{d}" fill="{fill or "none"}" stroke="{pen}" stroke-linejoin="round" stroke-width="{width}"/>')
    def band(rows,color,half=0):
        if half:
            cols=[((y if side else half*x),(d if side else w),z)for z,x,y,w,d in rows]
        else:
            cols=[((f+b)*.5,(b-f)*.5,z) if side else (0,w,z)for z,w,f,b in rows]
        one=[(x-w,z)for x,w,z in cols]
        other=[(x+w,z)for x,w,z in cols[::-1]]
        path(one+other,color,curve=False)
    both=(1,)if side else (-1,1)
    for s in both:
        if side:
            path([(-29,54),(-45,35),(-83,28),(-90,19),(-89,6),(-71,0),(32,0),(42,4),(41,20),(35,46),(-29,54)],'#eeeeef')
            path([(-89,14),(-67,10),(12,14),(41,16)])
        else:
            path([(s*14,49),(s*18,15),(s*21,1),(s*67,1),(s*72,13),(s*64,34),(s*54,50)],'#eeeef0')
            path([(s*18,11),(s*41,14),(s*70,12)])
        band(ticket['trousers'],TWILL,s)
        path([(y+d*.08 if side else s*(x+w-.8),z)for z,x,y,w,d in ticket['trousers']],None,NOTE,1.15)
        if back:
            path([(s*x,z) for x,z in ((17,394),(58,394),(58,399),(17,399),(17,394))],None,PEN,1.2,False)
    band(ticket['throat'],SKIN)
    band(ticket['jacket'],COTTON)
    if not side:
        if not back:
            path([(-21,693),(-19,675),(-21,438),(21,438),(19,675),(21,693)],'#fef6ee',curve=False)
        for s in both:
            if not back:
                path([(s*x,z)for x,z in ((24,702),(16,678),(17,620),(18,535),(22,417))],None,PEN)
                path([(s*x,z)for x,z in ((19,692),(26,685),(45,674),(26,706))],None,PEN,1.5,False)
                path([(s*20,692),(s*11,688),(0,687)])
            else:
                path([(0,658),(36*s,657),(65*s,652),(82*s,642)])
                path([(7*s,657),(10*s,610),(15*s,540)],None,NOTE,1.)
                path([(78*s,430),(62*s,412),(36*s,400),(0,398)],COTTON)
        if not back:
            path([(35,634),(70,632),(70,589),(52,584),(35,590),(35,634)],None,PEN,1.2,False)
            for i in range(7):
                sections.append(f'<circle cx="{ox-22-i*.45}" cy="{BASE-660+i*32}" r="2.7" fill="#fffefc" stroke="{NOTE}"/>')
    for s in both:
        points=[a[k]for k in ('elbow','wrist','palm','fingertip')]
        rows=[[z,x,y,w,d]for (x,y,z),w,d in zip(points,[17,10,12,4],[17,11,17,8])]
        band(rows,SKIN,s)
        band(ticket['sleeve'],COTTON,s)
        tip=ticket['sleeve'][-1]
        _,x,y,w,d=tip
        if side:path([(y-d,531),(y,539),(y+d,536)])
        else:path([(s*(x-w),530),(s*x,539),(s*(x+w),541)])
        if (s>0)!=back:
            x0=-13 if side else s*97
            path([(x0-13,447),(x0+13,447),(x0+13,438),(x0-13,438)],HAIR,curve=False)
            sections.append(f'<circle cx="{ox+x0+(-5 if side else s*9)}" cy="{BASE-443}" r="7" fill="#faf0de" stroke="{PEN}"/>')
    if side:
        path([(-39,770),(-41,760),(-45,748),(-40,744),(-37,735),(-33,721),(-25,720),
              (-4,728),(15,741),(20,772),(0,794),(-32,786)],SKIN)
        path([(-43,761),(-56,772),(-55,796),(-36,811),(-17,821),(3,824),(31,816),(49,798),
              (54,774),(45,758),(35,740),(28,726),(20,736),(15,755),(11,767),(1,766),(-5,753),
              (-10,765),(-26,779),(-35,796),(-43,788),(-43,761)],HAIR)
        path([(-30,812),(-3,801),(29,787),(51,777)],None,COTTON,1.3)
        path([(-28,795),(-8,782),(4,777),(35,768)],None,COTTON,1.2)
        path([(-40,761),(-35,764),(-29,761)],None,INK,1.4)
        path([(-42,754),(-45,767),(-43,768),(-40,754)],None,INK,1.7,False)
        path([(-43,766),(-21,767),(7,767)],None,INK,1.5)
    else:
        path([(-37,775),(-32,747),(-19,729),(0,719.5),(19,729),(32,747),(37,775),(0,809),(-37,775)],SKIN)
        for s in (-1,1):
            path([(s*36,767),(s*34,746),(s*30,750),(s*32,768)],SKIN)
        if back:
            path([(-40,763),(-43,791),(-32,814),(-11,824),(16,822),(36,808),(44,787),(39,760),
                  (25,738),(12,727),(0,723),(-19,733),(-31,747),(-40,763)],HAIR)
            for s in (-1,1):
                for j in range(3):path([(s*3,819),(s*(41-j*11),793),(s*(28-j*9),766),(s*(13-j*5),738)],None,COTTON,1.1)
        else:
            path([(-39,756),(-45,782),(-39,799),(-24,816),(-4,825),(12,817),(30,810),(40,796),(43,779),
                  (38,760),(32,765),(21,781),(12,790),(0,789),(-2,777),(2,759),(-11,774),(-21,770),
                  (-31,765),(-39,756)],HAIR)
            path([(3,815),(-9,806),(-31,784),(-43,777)],None,COTTON,1.1)
            path([(6,806),(23,801),(31,791),(39,784)],None,COTTON,1.05)
            for s in (-1,1):
                path([(s*7,761),(s*17,764),(s*26,763)],None,INK,1.75)
                path([(s*8,770),(s*17,773),(s*27,773)],None,INK,1.65)
                path([(s*5,765),(s*30,765),(s*26,752),(s*10,752),(s*5,765)],None,INK,1.5)
            path([(-5,764),(0,765),(5,764)],None,INK,1.5)
            path([(-9,738),(0,736),(9,738)],None,PEN,1.3)
            for s in (-1,1):sections.append(f'<circle cx="{ox+s*15}" cy="{BASE-761.5}" r="2.9" fill="{INK}"/>')
    return ''.join(sections)
