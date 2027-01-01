"""Fitted workwear for the food counters. Use the same shoulder and wrist block."""
from math import asin, tau, sin, cos, pi
from apparel import _Panel, _angles, _bell, _ramp
from apparel_campus import cap_ring, collar_band, depth, disc, palette, section, tube
from apparel_school import SHELL, jacket_sleeves, patch


palette(ceramic='#FFFDF7',linen='#F3EEE6',edge='#D7D6DE',marine='#263447',shadowSea='#192139',
        teaRed='#BB3D3D',redSeam='#952831',champagne='#EFB15E',denimBlue='#395370',biscuit='#F1DDC6')


def boat_cap():
    """Turned band, folded crown and a contrast welt around the base."""
    hat=_Panel('Chef • Cotton cap')
    hat.name='Chef • Cotton cap'
    rows=[]
    for h,w,f,b,k in ((731,61,58,64,.45),(728,76,70,79,.68),(729,78,72,82,.91),
                      (732,79,73,82,.96),(734,79,73,82,1.),(738,79,73,82,1.),
                      (740,79,73,82,.97),(744,79,73,82,1.),(745,78,72,82,.92),
                      (756,77,71,81,.99),(786,77,70,79,1.),(796,77,69,78,1.),
                      (801,76,68,77,.98),(803,75,67,76,.95),
                      (805,74,66,75,1.),(808,69,62,70,.97),(811,51,45,52,.92),
                      (813,31,27,31,.91),(814,7,7,9,.96)):
        row=[]
        for a in _angles(48):
            u,c=sin(a),cos(a)
            press=_ramp((h-745.)/60.)
            p=.62*cos(5*a+1.14)+.66*sin(11*a+.5)
            z=h+(14.-13.*press)*c+press*(p+1.7*u)
            x=u*(w+press*p)+4.*press
            y=(b-f)*.5-.5*(b+f)*c
            row.append((x,y,z,k+.036*p*press-.035*u))
        rows.append(row)
    ids=hat.grid(rows,lambda i,j:'marine' if i==4 or i==7 else 'edge' if i in (0,1,12)
                 else 'linen' if i<8 else 'ceramic')
    hat.ladder(ids[0],'edge')
    hat.ladder(ids[-1],'linen')
    disc(hat,0.,781.,lambda x,z:-70.6,9.,1.9,('marine','champagne','teaRed','teaRed'),16)
    for s in (-1,1):
        tube(hat,[(s*x,-72.78,z)for x,z in ((0,777),(3,779),(4,782),(3,785))],
             [.72,1.8,1.47,.36],'ceramic',6)
    return hat.finish('head',angle=58)


def cook_hair():
    from locks import Strand, lock, shell
    from locks_short import nape
    cut=Strand('Short crop','chef')
    shell(cut,3,3.)
    nape(cut,'wenyu')
    for side in (-1,1):
        for i in range(5):
            x=side*(i*10.+5.)
            bend=side*(10.+4.*cos(i))-(5. if i in (1,2) else 1.)
            lock(cut,[(x,-31,775),(x,-57+i*4,751),(x+bend*.43,-70+i*4,742),
                      (x+bend,-71+i*5,732),(x+bend*1.44,-67+i*5,718+i*1.82+sin(2.18*i+side)*5.1)],
                 13.,6.,14,mode='bang',seed=side+i,spread=.53,root=.54)
        lock(cut,[(side*53,-34,751),(side*63,-31,731),(side*67,-25,709),
                  (side*62,-23,696),(side*60,-20,681)],18.,9.,15,seed=side,mode='comb')
    return [cut.object(),boat_cap()]


def smock(m,profile,cloth,apron,band,*,male):
    rows=[]
    for z,w,f,b in profile:
        row=[]
        for a in _angles(64):
            u,c=sin(a),cos(a)
            x,y,h=section(profile,z,a)
            crease=(.69*sin(9*a+.054*z)+.45*sin(6*a-.072*z))*_bell((z-477.)/57.)
            lift=.99+.141*crease-.091*u*u-.098*_bell((z-495.)/13.)
            row.append((x+u*crease,y-c*crease,h+.47*crease,lift))
        rows.append(row)
    last=len(rows)-1
    for w,f,b,z,dip,k in ((35,-34,28,640,7,.91),(33,-33,27,642,7,.82),(31,-32,26,649,6.,1.),
                          (30,-31,25,650,6,.92),(27,-29,24,649,6,.89),(23,-26,22,646,7,.91)):
        rows.append(cap_ring(w,f,b,z,dip,k,64))
    def dye(i,j):
        if i>=last:return [band,cloth,band,cloth,cloth,'skin'][i-last]
        if i in (0,10) or (male and i==8):return band
        if i<11:return apron
        return cloth
    ids=m.grid(rows,dye)
    collar_band(m,None,ids[-1],male,64)
    lower=m.add([(x*.979,y*.973,z+2.,.63)for x,y,z,k in rows[0]])
    m.return_edge([ids[0],lower],band)


def chef():
    m=_Panel('Double breasted tunic')
    smock(m,SHELL,'ceramic','marine','denimBlue',male=True)
    def front(x,z):return depth(SHELL,x,z)-1.22
    for s in (-1,1):
        for i,z in enumerate((504.,534.,564.,594.)):
            x=s*(21.+i*1.65)
            disc(m,x,z,front,3.6,2.1,('edge','shadowSea','marine','marine'),12)
        # Two edges of the chef's neckerchief meet under the chin.
        tube(m,[(s*x,front(s*x,z)-1.,z)for x,z in ((23,641),(22,634),(16,626),(7,616),(0,613))],
             [3.2,4.4,5.8,5.19,4.9],'teaRed',8)
        tube(m,[(s*x,front(s*x,z)-3.6,z)for x,z in ((1,613),(4,607),(8,601),(14,595))],
             [1.5,5.7,5.7,.64],'redSeam' if s<0 else 'teaRed',8)
    disc(m,0,612.,lambda x,z:front(x,z)-4.4,7.1,4.8,('redSeam','redSeam','teaRed','teaRed'),12)
    # Visible double turn and contrast pocket stitching.
    tube(m,[(x,front(x,z)+.09,z)for x,z in ((4,617),(23,612),(34,600),(34,584),
        (33,569),(32,550),(31,534),(30,513),(30,481))],.88,'marine')
    patch(m,front,40.,439.,17.,32.,'marine','denimBlue','denimBlue')
    return [m.finish(angle=71),jacket_sleeves('chef','linen','ceramic','marine','denimBlue',.55)]

palette(juniper='#21605B',darkTeal='#153D40',turquoise='#409785',tea='#EBDFBD',
        biscuitEdge='#EDCC9F',berryLeaf='#659973',camellia='#FCDFDA',crimson='#E7674F')


def coffee_hair():
    """Short chin-length bob under a bias-cut ribbon with a gold picot."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    from locks import Strand, lock, shell, FINE, BROAD
    from locks_bob import bob
    from locks_arranged import curtains
    hair=Strand('Hazel bob','barista')
    shell(hair,-3,crown_lift=5.6)
    bob(hair)
    curtains(hair,'barista')
    # The long wing of the fringe rolls behind the left ear.
    lock(hair,[(-9,-22,784),(-8,-63,766),(2,-80,745),(4,-81,731),
               (-4,-78,709),(-16,-72,698)],18.,9.,24,
         mode='wave',seed=4,section=BROAD,accent=True)
    lock(hair,[(-8,-39,782),(6,-72,768),(10,-84,740),(3,-85,714),
               (-12,-77,703)],3.1,2.4,20,seed=4,mode='bang',section=FINE)
    # Compress under the chignon plane and turn the tips in towards the nape.
    for i,(x,y,z)in enumerate(hair.v):
        fold=_ramp((706.-z)/68.)
        h=z+fold*(11.5+3.*sin(.097*x)+7.*_ramp((y-23.)/33.))
        hair.v[i]=(x*(1.-.13*fold),y*(1.-.078*fold)+4.*fold,h)
    tree=BVHTree.FromPolygons(hair.v,hair.f)
    band=_Panel('Barista • Hair ribbon')
    band.name='Barista • Hair ribbon'
    axis=Vector((0,1,.24)).normalized()
    origin=Vector((0,3,713))
    path=[]
    for j in range(47):
        a=-1.63+3.26*j/46
        normal=Vector((sin(a),-.24*cos(a),cos(a))).normalized()
        ray=origin+normal*131
        hits=[tree.ray_cast(ray+axis*q,-normal)[0] for q in (-10,-6,0,6,10)]
        high=max((pt-origin).dot(normal)for pt in hits if pt is not None)
        path.append((normal,high))
    rows=[]
    for i,(normal,h)in enumerate(path):
        # Carry the cloth smoothly over the neighbouring grooves.
        r=max(height-1.57*abs(i-j)for j,(_,height)in enumerate(path))
        base=origin+normal*(r+.95-7.8*_ramp((abs(i-23)-18.)/5.))
        w=1.-.39*_ramp((abs(i-23)-16.)/6.)
        rows.append([(*(base+normal*lift+axis*u*w),level) for u,lift,level in (
            (-12,-.9,.54),(-12,.2,.87),(-10.,1.1,1.),(-8.,1.2,1.),
            (-7.2,1.3,1.),(-2.,1.35,1.06),(0.,1.,.87),(6.4,1.3,1.),
            (8.,1.2,1.),(10.,1.1,.96),(12.,-.4,.79),(10.,-1.8,.61),(-10.,-1.8,.64))])
    band.loft(rows,lambda i,j:'champagne' if j in (2,8) else 'juniper' if 1<=j<=8 else 'darkTeal','darkTeal')
    return [hair.object(),band.finish('head',angle=71)]


def apron_ribbon(m,side,material,rim):
    """One continuous strap. Its rear run crosses at mid back."""
    def back(x,z):return section(SHELL,z,pi-asin(x/section(SHELL,z,pi/2)[0]))[1]
    def front(x,z):return depth(SHELL,x,z)
    path=[]
    for z,x in ((576.,37.),(594.,36.),(611.,34.),(623.,33.),(632.,32.),(636.,31.)):
        path.append((x,front(x,z)-2.6,z))
    path.extend([(30,-15.,640.),(29.,-3.,642.),(29.,8.,641.),(29.,16.,638.)])
    for z,x in ((632,28),(625,25),(610,20),(592,14),(575,8),(559,3),
                (550,0),(538,-5),(520,-12),(500,-19),(497,-20)):
        path.append((x,back(x,z)+2.8+side*2.1*_bell((z-550.)/24.),z))
    rows=[]
    for j,(x,y,z) in enumerate(path):
        dx,dy,dz=[v-u for u,v in zip(path[max(0,j-1)],path[min(j+1,len(path)-1)])]
        norm=max(.1,(dy*dy+dz*dz)**.5)
        row=[]
        for u,p in ((-5.,-1.),(-5.,1.),(-4.35,1.15),(4.35,1.15),(5.,1.),(5.,-1.)):
            lean=(x*u*.017 if y<0. else -x*u*.017)
            row.append((side*(x+u),y-dz*p/norm+lean,z+dy*p/norm,1.04-.13*abs(u)/5))
        rows.append(row)
    m.loft(rows,lambda i,j:material if j==2 else rim,rim)


def camellia(m,front,cx,z):
    def petal(a):
        return [(cx+rad*sin(a),front(cx+rad*sin(a),z+rad*cos(a))-2.6,z+rad*cos(a))
                for rad in (.9,3.6,6.8,8.)]
    for a in _angles(6):
        tube(m,petal(a),[.72,2.57,2.82,.58],'camellia',7)
    disc(m,cx,z,lambda x,h:front(x,h)-3.8,3.36,2.8,
         ('teaRed','champagne','biscuitEdge','champagne'),14)


def tie_apron(m,main,shadow):
    """Pressed bow tied behind the waist. A shaped hollow loop on either side."""
    for s in (-1,1):
        loops=[]
        for x,y,z,w,d in ((1.,54.,490.,4.2,2.),(5.,54.,491.,5.,4.5),(11.,54.,493.,7.,6.3),
                          (19.,52.,495.,9.,7.),(27.,50.,496.,10.,5.6),(31.,49.,497.,9.5,3.2),
                          (33.,49.,498.,8.9,1.4)):
            row=[]
            for a in _angles(14):
                c=cos(a)
                row.append((x*s,y+d*sin(a)-1.61*cos(3.*a),z+c*w+1.27*s,.95-.067*cos(3.*a)+.1*c))
            loops.append(row)
        m.loft(loops,lambda i,j:shadow if j in (7,13) else main,shadow)
        rows=[]
        for x,y,z,w in ((1.,56.,490.,3.),(6.,58.,483.,6.),(12.,58.5,475.,6.5),
                        (16.,60.,464.,7.),(20.,61.,456.,7.),(22.,61.,452.,7.)):
            rows.append([(s*(x+u*w),y+dy+1.29*cos(4.*u+.75*s),
                          z+.20*u*w-5.65*_ramp((467.-z)/10.)*(1.+s*.41)+.2*abs(u),k)
                         for u,dy,k in ((-1.,-1.,.83),(-1.,1.,.91),(-.82,1.,1.02),(0.,1.,.87),
                                        (.81,1.,1.03),(1.,1.,.94),(1.,-1.,.8),(0.,-1.,.79))])
        m.loft(rows,lambda i,j:shadow if j in (0,1,4,5) else main,shadow)
    tube(m,[(-.9,57.,484.),(0.,57.,487.),(.3,57.,493.),(.4,57.,497.)],
         [4.3,6.1,5.8,4.2],main,10)


def coffee():
    m=_Panel('Camellia apron')
    smock(m,SHELL,'biscuit','juniper','darkTeal',male=False)
    def front(x,z):return depth(SHELL,x,z)-1.74
    rows=[]
    for z,w in ((496,73.),(504,71.),(523,65.),(544,58.),(565,51.),
                (580,47.),(591,44.7),(593.,44.7),(594.,44.7)):
        edge=[]
        for i in range(33):
            u=i/16.-1.
            x=u*w
            h=z-4.4*(1.-u*u)*_ramp((z-574.)/18.)
            wave=.86*cos(3*pi*u+.023*z)*_bell((z-530.)/29.)
            edge.append((x,front(x,h)-wave-1.02,h,.993+.096*wave-.077*u*u))
        rows.append(edge+[(x,y+2.93,h,.61)for x,y,h,k in edge[::-1]])
    m.loft(rows,lambda i,j:'darkTeal' if j>31 or j in (0,31) else
           'turquoise' if i==6 else 'juniper','darkTeal')
    for side in (-1,1):
        apron_ribbon(m,side,'juniper','darkTeal')
        disc(m,36*side,586.,lambda x,z:front(x,z)-3.,3.49,2.9,
             ('darkTeal','champagne','biscuitEdge','champagne'),14)
    # Three enamel leaves, a curved stem and the flower are separate layers.
    for s in (-1,1):
        tube(m,[(20+s*u,front(20+s*u,h)-2.02,h)
                for u,h in ((1,543),(6,546),(9,547),(11,547))],
             [.55,2.48,1.9,.23],'berryLeaf',6)
    tube(m,[(x,front(x,z)-2.6,z)for x,z in ((18,539),(20,543),(21,549),(20,554))],.71,'berryLeaf')
    camellia(m,lambda x,z:front(x,z)-1.96,20.,554.)
    for s in (-1,1):
        tube(m,[(s*x,front(s*x,z)-1.34,z)for x,z in
                ((39,590),(42,579),(49,559),(54,544),(61,523),(67,504))],.47,'turquoise')
    tie_apron(m,'juniper','darkTeal')
    # A tiny double welt on the pocket with a copper tag.
    for x in (-34.,26.):
        disc(m,x,479.,lambda x,z:front(x,z)-2.94,1.46,.98,
             ('darkTeal','champagne','biscuitEdge','champagne'),10)
    patch(m,front,-4.,435.,39.,48.,'juniper','turquoise','darkTeal')
    return [m.finish(angle=71),jacket_sleeves('barista','biscuit','linen','tea','biscuitEdge',.88)]
