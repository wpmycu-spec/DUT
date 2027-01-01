"""Baking counter. A kerchief fitted to tucked hair, a twisted nape knot and a wheat motif."""
from math import cos, pi, sin, tau
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from apparel import _Panel, _angles, _ramp
from apparel_campus import depth, disc, palette, section, tube
from apparel_school import SHELL, jacket_sleeves, patch
from counter import smock, tie_apron
from locks import BROAD, FINE, Strand, lock, shell
from locks_arranged import toroid

palette(brioche='#FFF3D6',crust='#DDA058',walnutThread='#B4683C',persimmon='#BC5946',
        terracotta='#84383A',apricot='#F39B66',plaid='#DB6852',salt='#FFEBC9',
        biscuitPlaid='#E98B60',peachPlaid='#F8B87B',clove='#83462B',wheat='#FFBC52',
        buttercup='#FFD67B',truffle='#B37751')


def comb(hair):
    shell(hair,18,crown_lift=4.)
    # Loops under the cloth go from the hairline to the tie at the nape.
    for s in (-1,1):
        for i in range(10):
            a=.82+i*.242
            x,y=sin(a)*73,6-76*cos(a)
            x*=s
            lock(hair,[(.64*x,.55*y,773.),(.87*x,.86*y,750.),(x,y,724.),
                       (x+.3*s,(y+44)*.62,693.),(.68*x+3.,49.,677.),(10.,64.,666.)],
                 26.,13.,18,mode='comb',seed=i+s*.63,spread=.51,root=.62)
        # Loose S-shape just ahead of the ear, with one stray highlight.
        lock(hair,[(s*54,-34,742),(s*60,-39,719),(s*59,-45,698),
                   (s*60,-48,685),(s*66,-47,671),(s*69,-39,660),
                   (s*66,-33,653),(s*60,-30,648-s*4.)],
             13.,7.9,24,mode='bob',section=BROAD,seed=s,accent=True)
        lock(hair,[(s*59,-39,733),(s*65,-42,719),(s*65,-48,699),
                   (s*66,-44,684),(s*72,-40,670),(s*71,-32,661),(s*64,-32,658)],
             3.1,2.6,18,mode='bob',section=FINE,seed=s+2.)
    # Stagger the tips across the brow. The division over the left eye
    # opens into a long sweep, not a centre part.
    fringe=[
        ([(19,-25,780),(6,-47,774),(-26,-62,758),(-50,-55,731),
          (-57,-48,709),(-67,-39,699)],28.,14.),
        ([(15,-30,774),(21,-53,774),(42,-60,748),(51,-59,722),(65,-42,694)],30.,15.),
        ([(14,-39,772),(4,-66,764),(-12,-77,745),(-18,-79,718),(-28,-73,704)],24.,13.),
        ([(15,-40,762),(13,-63,749),(13,-75,732),(5,-80,711),(1,-78,703)],19.,10.3),
        ([(12,-34,769),(27,-64,757),(30,-72,737),(27,-76,718),(23,-73,710)],19.,10.),
        ([(14,-25,775),(11,-59,769),(-3,-78,747),(-4,-83,720),(-12,-78,706)],16.,10.),
        ([(8,-35,779),(-4,-60,771),(-22,-76,751),(-30,-77,724),(-44,-67,702)],21.,12.),
        ([(21,-41,768),(30,-66,749),(41,-71,729),(46,-67,712),(57,-53,701)],19.,10.),
        ([(14,-44,773),(1,-73,760),(-8,-82,743),(-10,-86,722),(-19,-78,705)],3.0,2.4),
        ([(-9,-54,772),(-19,-74,761),(-31,-81,744),(-42,-74,718),(-55,-58,702)],3.4,2.7),
        ([(25,-54,767),(34,-72,750),(39,-74,731),(46,-69,712),(61,-48,697)],3.2,2.4)]
    for i,(pts,w,h) in enumerate(fringe):
        lock(hair,pts,w,h,21,mode='wave' if i in (0,7) else 'bang',
             seed=i*.53+.37,root=.39,spread=.52,accent=i in (3,5),
             section=BROAD if w>7. else FINE)


def kerchief(hair):
    """Drape the cloth from the bias tape over the crown. Closed inside hem."""
    tree=BVHTree.FromPolygons(hair.v,hair.f)
    center=Vector((0.,4.,718.))
    field=[]
    for i in range(31):
        arc=[]
        for a in _angles(84):
            f=(1.-cos(a))*.5
            finish=.71+1.41*f**.83+.042*cos(a*3.+.4)
            b=finish*(1.-i/31.)
            axis=Vector((sin(a)*sin(b),-cos(a)*sin(b),cos(b)))
            p=tree.ray_cast(center+axis*145.,-axis)[0]
            d=(p-center).dot(axis) if p else 79.
            arc.append((axis,max(77.,d)))
        field.append(arc)
    m=_Panel('Baker • Apricot kerchief')
    m.name='Baker • Apricot kerchief'
    rows=[]
    for i,arc in enumerate(field):
        row=[]
        for j,(axis,d) in enumerate(arc):
            # A radius envelope follows the hair without dipping in the grooves.
            high=max(field[k][(j+l)%84][1]-1.42*abs(l)-1.25*abs(k-i)
                     for k in range(max(i-5,0),min(i+6,len(field))) for l in range(-4,5))
            a=tau*j/84.
            fold=(1.11*cos(7*a-.014*i*i)+.81*sin(4*a+.05*i))*(1.-i/32.)
            radius=high+2.98+fold+(.93 if i in (1,2) else 0.)
            pt=center+axis*radius
            row.append((*pt,.98+.053*fold+.031*axis.z-.045*abs(axis.x)))
        rows.append(row)
    def check(i,j):
        if i==0:return 'terracotta'
        if i in (1,3):return 'salt'
        if i==2:return 'plaid'
        warp=j%7
        weft=(i-5)%6
        if warp==0 and weft==0:return 'persimmon'
        if warp==2 and weft==2:return 'salt'
        if weft==0 or warp==0:return 'biscuitPlaid'
        if weft==2 or warp==2:return 'peachPlaid'
        return 'apricot'
    ids=m.grid(rows,check)
    cap=max(row[2] for row in rows[-1])+.018
    m.tip(ids[-1],(0.,4.,cap),'apricot')
    inside=m.add([(x*.962,y*.957,z-.8,.69)for x,y,z,c in rows[0]])
    m.return_edge([ids[0],inside],'terracotta')
    # A pair of tapered ends peeking out from the right side of the bun.
    for s in (-1,1):
        tails=[]
        for x,y,h,w in ((-32,74,704,3),(-41,79,706,8),(-52,78,706,11),
                        (-64,74,700,9),(-72,67,694,5),(-78,63,692,1)):
            z=h+.46*(x+32.)*s
            tails.append([(x+u*s*w*.33,y+v+1.45*cos(u*3.1+x*.34),z+u*w,k)
                for u,v,k in ((-1,-2,.71),(-1,1,.82),(-.75,1,.95),(0.,1.,1.),(.76,1.,.97),
                             (1,1,.88),(1,-2,.71),(0,-2,.73))])
        m.loft(tails,lambda i,j:'salt' if j in (1,4) else 'plaid','terracotta')
    tube(m,[(-31,74,697),(-33,75,702),(-34,77,706),(-34,75,711)],[5.,8.,8.,4.],'plaid',12)
    return m.finish('head',angle=64)


def bun():
    hair=Strand('Toffee twist','baker')
    comb(hair)
    wrap=kerchief(hair)
    toroid(hair,(6.,78.,683.),(0.,1.,-.16),20.,18.7,1.28,56,11)
    toroid(hair,(6.,85.,682.),(0.,1.,-.16),9.3,10.6,1.37,44,6)
    for i in range(5):
        a=i*tau/5+.12
        pts=[]
        for j in range(8):
            b=a+.61*j
            r=36.-3.94*j
            pts.append((6.+r*sin(b),77.+6.9*j**.6,684.+r*cos(b)))
        lock(hair,pts,9.,5.8,29,normal=(0.,1.,.11),seed=i+4,mode='comb',accent=i==3)
    return [hair.object(),wrap]


def wheat(m,x0,z0,front):
    def pos(x,z):
        return (x,front(x,z)-4.2,z)
    tube(m,[pos(x0+t*.19,z0+t)for t in range(0,33,4)],.66,'walnutThread')
    for i in range(4):
        h=z0+7.+5.06*i
        x=x0+(h-z0)*.185
        for side in (-1,1):
            path=[pos(x+side*u+t*.186,h+t)for u,t in ((.2,.12),(2.,1.6),(4.,4.1),(5.,7.14))]
            tube(m,path,[.38,1.55,1.72,.23],'wheat' if side>0 else 'crust',7)
    tube(m,[pos(x0+u,z0+h)for u,h in ((4.7,25.),(5.1,27.),(6.,30.),(6.5,34.))],
         [.28,1.86,1.46,.21],'wheat',7)


def tunic():
    m=_Panel('Wheat tunic')
    smock(m,SHELL,'persimmon','brioche','truffle',male=False)
    def front(x,z):return depth(SHELL,x,z)-1.36
    # Wrap front, bias binding and five carved beech toggles.
    arc=((-23.,636.),(-10.,621.),(1.,609.),(13.,598.),(24.,587.),(30.,574.),
         (32.,558.),(32.,545.),(31.,528.),(31.,513.),(31.,499.))
    for u,c,w,lift in ((0.,'terracotta',2.41,.74),(-1.1,'brioche',.83,3.06)):
        tube(m,[(x+u,front(x+u,z)-lift,z)for x,z in arc],w,c,7)
    for x,z in ((-10,608),(13,583),(22,560),(23,535),(22,510)):
        disc(m,x,z,front,3.45,2.54,('terracotta','clove','buttercup','salt'),12)
    patch(m,front,-30,435.,24.,48.,'salt','truffle','crust')
    wheat(m,-33.,439.,front)
    tie_apron(m,'truffle','walnutThread')
    for h,w in ((430.,.93),(434.,.59)):
        path=[]
        for a in _angles(64)+[tau]:
            x,y,z=section(SHELL,h,a)
            path.append((x+sin(a)*.56,y-cos(a)*.56,z))
        tube(m,path,w,'crust')
    return [m.finish(angle=71),jacket_sleeves('baker','persimmon','terracotta','brioche','truffle',1.53)]
