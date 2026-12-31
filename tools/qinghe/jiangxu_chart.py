"""Music club standing silhouette in three orthographic views."""
import numpy as np
from board import PEN,NOTE,spline
from fit_chart import BASE

INK='#353445'
COTTON='#e8e6ec'
SKIN='#f9e9df'
DENIM='#c0cbe0'
HAIR='#787082'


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
        band(ticket['jeans'],DENIM,s)
        path([(y+d*.08 if side else s*(x+w-.8),z)for z,x,y,w,d in ticket['jeans']],None,NOTE,1.15)
        if not side and back:
            path([(s*x,z) for x,z in ((17,430),(21,394),(39,388),(58,398),(61,430))],None,PEN,1.2,False)
    band(ticket['throat'],SKIN)
    band(ticket['jacket'],COTTON)
    if not side:
        for s in both:
            if not back:
                path([(s*x,z)for x,z in ((18,693),(27,676),(22,623),(23,535),(26,426))],None,PEN)
                path([(s*x,z)for x,z in ((21,692),(39,671),(52,669),(27,697))],None,PEN,1.5,False)
                path([(s*19,684),(s*9,664),(0,655)])
            else:
                path([(0,646),(36*s,644),(65*s,642),(82*s,633)])
        if not back:
            path([(36,635),(71,633),(68,591),(51,585),(36,590),(36,635)],None,PEN,1.2,False)
            path([(47,603),(52,605),(53,615),(60,617),(60,608),(57,607)],None,INK,1.5,False)
    for s in both:
        points=[a[k]for k in ('elbow','wrist','palm','fingertip')]
        rows=[[z,x,y,w,d]for (x,y,z),w,d in zip(points,[17,10,12,4],[17,11,17,8])]
        band([[556,92,12,16,17],*rows],SKIN,s)
        band(ticket['sleeve'],COTTON,s)
        tip=ticket['sleeve'][-1]
        _,x,y,w,d=tip
        if side:path([(y-d,552),(y,558),(y+d,552)])
        else:path([(s*(x-w),543),(s*x,550),(s*(x+w),560)])
    if side:
        path([(-40,768),(-42,758),(-47,749),(-42,745),(-38,736),(-36,720),(-27,718),
              (-6,725),(13,740),(19,770),(0,793),(-31,785)],SKIN)
        path([(-43,752),(-54,767),(-53,793),(-33,811),(-16,821),(8,825),(32,816),(54,800),
              (59,779),(48,758),(39,734),(44,713),(30,719),(26,709),(17,735),(13,755),
              (0,764),(-8,749),(-19,764),(-29,784),(-33,798),(-45,788),(-43,752)],HAIR)
        path([(-27,812),(-3,801),(29,785),(49,779)],None,COTTON,1.3)
        path([(-25,794),(-7,780),(4,771),(32,763)],None,COTTON,1.2)
        path([(-41,759),(-36,762),(-28,759)],None,INK,1.35)
    else:
        path([(-42,775),(-35,747),(-21,728),(0,717.5),(21,728),(35,747),(42,775),(0,809),(-42,775)],SKIN)
        for s in (-1,1):
            def lock(points):path([(s*x,z)for x,z in points],HAIR)
            lock([(35,776),(42,784),(43,760),(31,737),(32,711),(24,723),(21,713),(26,736),(35,776)])
        if back:
            path([(-44,763),(-49,790),(-31,815),(-10,824),(16,823),(40,811),(49,789),(44,761),
                (27,728),(17,712),(0,704),(-21,714),(-33,741),(-44,763)],HAIR)
            for s in (-1,1):
                for j in range(3):path([(s*4,819),(s*(41-j*11),793),(s*(28-j*9),759),(s*(15-j*5),725)],None,COTTON,1.1)
        else:
            path([(-41,746),(-52,771),(-44,796),(-28,816),(-6,825),(15,819),(38,811),(48,788),(50,778),
                  (42,758),(33,766),(20,786),(9,790),(7,774),(12,750),(-6,774),(-17,765),
                  (-36,760),(-41,746)],HAIR)
            path([(2,815),(-8,802),(-31,780),(-45,777)],None,COTTON,1.05)
            path([(4,814),(21,804),(34,788),(47,785)],None,COTTON,1.05)
            for s in (-1,1):
                path([(s*7,758),(s*17,761),(s*28,761)],None,INK,1.75)
                path([(s*9,766),(s*20,770),(s*28,769)],None,INK,1.55)
            path([(-8,734),(0,732),(8,734)],None,PEN,1.3)
            for s in (-1,1):sections.append(f'<circle cx="{ox+s*17}" cy="{BASE-758}" r="2.9" fill="{INK}"/>')
    return ''.join(sections)
