"""A centre part, two loose front tresses and a long U-shaped waterfall.

Draw the outer fall directly on the standing grid. Place the comb inside
the cheek lock and the back hinge within the nape, away from the sleeve.
"""
from math import cos, exp, pi, tau, sin
from mathutils import Vector
from locks import BROAD, FINE, MEDIUM, Strand, lock, rgb, shell
from locks_arranged import petal
from yuning_pattern import face_frame, ease


def roots(piece):
    shell(piece,0.)
    piece.v[:]=[(x*.768,y*.84,696.24+(z-648.)*.839) for x,y,z in piece.v]
    for s in (-1,1):
        def add(points,w,h,seed,mode='bang',thin=False,root=.21,spread=.42,n=19,accent=True):
            path=[]
            for j,(x,y,z) in enumerate(points):
                f=j/(len(points)-1.)
                path.append((s*x-2.*(1.-f),y+.87*s*sin(f*pi),z+.99*s*sin(f*tau)))
            lock(piece,path,w,h,n-2 if thin else n,seed=seed+.29*s,mode=mode,section=FINE if thin else BROAD,
                 spread=spread,root=root,accent=accent and not thin)
        # Front hairline. Let the part start on the scalp, not as a pair of
        # isolated vertical tubes. The low point of the wave clears the eye.
        add([(0,-47,792),(1.9,-54.5,783),(5.8,-62.3,773),
             (8.3,-62.2,763+s*4),(14.2,-60.9,756+s*3)],
             3.7,2.15,4.24,'wave',True,root=.47,n=13)
        add([(2,-37,798),(9,-53,782),(18,-56,765),(29,-53,750),
             (44,-40,742),(54,-24,744)],21.,7.,1.9,'comb',root=.43,n=18,accent=False)
        add([(1,-21,813),(10,-39,810),(29,-48,798),(43,-47,780),
             (52,-36,761),(56,-23,747),(56,-10,734)],21.,10.,3.4,'bob')
        add([(1,-29,810),(10,-49,802),(25,-56,787),(34,-54,767),
             (44,-47,752),(54,-35,745),(58,-21,747)],21.3,8.4,5.7)
        add([(0,-37,805),(7,-54,794),(15,-61,776),(25,-59,759),
             (39,-50,745),(51,-37,740+s*2),(57,-20,742+s*2),(56,-10,745+s*2)],
              15.4,7.43,7.93,'wave',n=24)
        add([(1,-44,796),(6,-56,786),(11,-61,770),(17,-61,756),
             (29,-55,744),(43,-46,740+s*1.5)],7.2,4.6,2.6,'bang',root=.29,n=17)
        add([(1,-40,801),(7,-58,793),(18,-66,772),(31,-63,750),
             (45,-51,741),(56,-33,744)],4.,2.9,4.2,'wave',thin=True)
        add([(0,-47,791),(6,-60,781),(10,-64,766),(16,-64,753),
             (26,-57,743)],2.22,1.4,3.,thin=True,n=16)
        add([(3,-50,788),(10,-63,777),(18,-65,764),(31,-58,747),
             (47,-45,741+s),(57,-30,745+2*s)],2.1,1.32,2.2,thin=True,n=19)
        add([(0,-31,807),(15,-49,808),(31,-56,791),(39,-55,771),
             (47,-49,755),(55,-39,745)],2.5,1.3,5.,thin=True)
        add([(4,-9,817),(22,-28,812),(42,-38,790),(54,-35,765),
             (57,-22,750),(56,-8,740),(52,5,739),(50,17,726)],
            15.4,8.55,3.2,'bob',n=23)
        add([(9,-17,813),(27,-33,807),(46,-43,786),(58,-41,757),
             (62,-30,740),(60,-17,735),(55,-2,736),(51,5,739)],
            2.3,1.7,8.4,'wave',True,n=21)
        # A tiny hooked cheek lock and a flyaway outside the broad fringe.
        add([(36,-40,782),(50,-36,752),(50,-29,734),(45,-26,722),
             (43,-24,713),(40,-19,705),(36,-16,703)],4.66,3.14,1.6,'bob',True,n=18)
        add([(0,-36,805),(6,-53,798),(13,-65,784),(22,-67,766),
             (34,-64,746),(49,-51,738+s),(57,-33,736),(59,-21,740)],
            2.53,1.78,3.5,'wave',True,n=19)
        add([(3,-37,805),(17,-41,805),(41,-43,791),(57,-38,771),
             (62,-28,750),(60,-13,741),(52,3,739)],
            1.79,1.31,4.5,'bob',True,n=17)
        add([(21,-18,810),(42,-31,796),(54,-33,777),(57,-27,759),
             (58,-15,748),(56,-3,745),(55,11,737),(52,15,721)],
            15.1,6.15,3.9,'bob',n=20,accent=False)
        add([(28,-22,801),(45,-32,787),(52,-37,767),(53,-32,749),
             (54,-21,738),(54,-8,735),(51,3,739),(49,13,733)],
            5.84,4.13,2.7,'comb',True,n=17)


def lengths(tail):
    # A dark underlayer holds the silhouette through rotations and LOD.
    for s in (-1,1):
        for j in range(3):
            tx=(14,35,49)[j]
            lock(tail,[(s*tx,28,775),(s*tx,42,730),(s*tx,44,687),
                       (s*tx,57,649),(s*(tx+2),67,610),(s*(tx+1),72,571),
                       (s*(tx*.7),67,535),(s*12,61,522+j)],
                 (43,33,22)[j],(51,44,32)[j],11,(s*.36,1.,.04),section=FINE,
                 mode='fall',spread=.53,taper=.78,seed=j+s*.41,depth=.44)
        # From the centre part to the back: stagger each terminal return.
        for j in range(7):
            a=(83+j*14.12)*pi/180.
            u,v=sin(a),-cos(a)
            k=cos(j*1.77+s*.76)
            p=sin(j*2.33+s*1.5)
            path=[(-1.+s*1.6,-17.+5.45*j,817.2+1.54*v),
                  (s*(10.*u+1.6),-17.+6.1*j,820.+.59*p),
                  (s*(23.*u+2.4),-12.+7.5*j,817.-.9*v),
                  (s*38.*u,43.*v-3.,808.1),(s*49.3*u,56.*v+.56,793.2),
                  (s*55.7*u,65.*v+2.,774.),
                  (s*56.8*u,6.+63.*v,746.),(s*55.*u,15.+57.*v,714.),
                  (s*(51.8*u+2.7*k),32.+45.*v+1.7*p,678.+2.6*k),
                  (s*(53.5*u+3.7*k),47.+40.*v+2.3*p,642.),
                  (s*(59.3*u+4.1*p),61.+40.*v+2.6*k,602.+1.6*k),
                  (s*(61.7*u+2.8*p),68.+36.*v+2.6*k,568.+3.4*k),
                  (s*(51.8*u+5.72*p),63.+29.*v+3.1*k,542.+6.8*k),
                  (s*(33.*u+10.*p),60.+15.*v+6.6*k,528.+6.1*k),
                  (s*(13.*u+18.*p-5),50.+10.*v+6.*k,524.+6.1*p+3.8*s)]
            lock(tail,path,19.7+2.35*k,8.85+1.1*p,34,
                 seed=3.5*j+s*.41,mode='bob',root=.26,spread=.41,taper=.77,
                 section=MEDIUM,accent=j in (0,2,5))
        # A broad outside curve catches the light, with a finer lock offset
        # behind it. Keep a clear gap between the free end and the fan.
        path=[(14*s,-12,812),(36*s,-23,803),(53*s,-18,775),
              (59*s,-9,742),(58*s,5,704),(57*s,25,671),(58*s,43,648),
              (63*s,64,610),(67*s,82,577),(64*s,88,555),
              (48*s,85,534),(32*s,71,526+s*3)]
        lock(tail,path,12.3,7.9,32,seed=3+s*.23,mode='bob',root=.27,spread=.43,taper=.81,accent=True)
        for i in range(2):
            path=[(52*s,14,726),(57*s,27,684),(61*s,44,646),
                  ((68-5*i)*s,72+17*i,608+3*s),((72-13*i)*s,89+22*i+s*2,579-4*s),
                  ((69-12*i)*s,92+20*i+s*2,565-3*s),((64-10*i)*s,85+20*i,554-s),
                  ((51-5*i)*s,71+25*i,537-4*s),((35-2*i)*s,58+21*i,530-i*5+s*4)]
            lock(tail,path,3.51-.53*i,2.26,25,(s,.34,.03),seed=s+i,mode='fall',section=FINE)
        path=[(32*s,42,772),(42*s,59,726),(45*s,71,666),(53*s,90,609),
              ((50+4*s)*s,102,573),(39*s,102,546+s*3),
              (20*s,87,526+s*6),(-6*s,71,520+s*6)]
        lock(tail,path,10.4,6.35,28,(s*.49,1.,.04),seed=s*.63,
             mode='fall',spread=.57,taper=.86,accent=True)
    path=[(0,9,816),(3,35,817.9),(6,54,804),(7,67,783),(4,73,755),
          (2,76,715),(7,89,658),(16,103,598),(10,107,566),(-8,90,533),(-35,68,525)]
    lock(tail,path,20.6,9.64,29,seed=3.9,root=.27,spread=.39,taper=.83,mode='bob',accent=True)
    lock(tail,[(1,45,763),(5,65,720),(3,74,664),(-5,88,621),(1,95,580),
               (7,91,551),(0,80,525),(-16,71,521)],38.,24.,21,(0,1,.02),
               seed=1.4,root=.65,spread=.6,taper=.68,mode='fall')
    path=[(-4,7,817),(-9,44,808),(-15,64,787),(-17,73,742),(-18,76,696),
          (-14,87,650),(-19,105,598),(-13,111,564),(6,99,539),(28,77,530)]
    lock(tail,path,17.3,9.7,29,seed=7.7,root=.26,spread=.46,taper=.87,mode='bob',accent=True)


def front(piece):
    for s in (-1,1):
        path=face_frame(s)
        lock(piece,path,9.9,7.9,28,(s*.42,-1,0),mode='fall',spread=.54,taper=.97,seed=2*s,accent=True)
        lock(piece,[(x+s*(4.25+1.13*sin(i)+2.86*ease((i-6)/3)),y+1.32*cos(i),z+5.2+6.65*s) for i,(x,y,z) in enumerate(path)],
             4.6,3.2,25,(s*.38,-1,.1),mode='fall',section=FINE,spread=.63,root=.31,seed=3*s)
        lock(piece,[(s*51,-15,734),(s*48,-15,704),(s*39,-21,676),(s*34,-28,651),
                    (s*36,-39,625),(s*40,-45,602),(s*38,-45,586),(s*35,-43,579+s*4)],
             2.21,1.63,21,(s*.4,-1,0),mode='fall',section=FINE,seed=s)


def sprig():
    piece=Strand('Marguerite comb','yuning',accessory='FDE9CC')
    center=Vector((51,-42,765))
    out=Vector((.74,-.68,.24)).normalized()
    along=Vector((.68,.74,0)).normalized()
    up=out.cross(along)
    leaf,light,cream,ivory,gold,sun=map(rgb,('557C56','B7CF79','F3C279','FFFFF6','D98A2E','FFE990'))
    for a in (.44,-.34,-1.76):
        u=along*cos(a)+up*sin(a)
        petal(piece,center+10.*u-1.3*out,7.4*u,3.38*out.cross(u),1.74*out,leaf,light)
    for i in range(7):
        a=tau*i/7+.13
        u=along*cos(a)+up*sin(a)
        petal(piece,center+6.7*u+1.3*out,5.5*u+1.4*out,3.1*out.cross(u),1.5*out,cream,ivory)
    petal(piece,center+out*3.71,out*2.6,along*3.66,up*3.66,gold,sun)
    return piece


def style(tape):
    hair=Strand('Camellia fringe','yuning')
    trail=Strand('Waterfall hair','yuning')
    locks=Strand('Temple hair','yuning')
    for part in (hair,trail,locks):
        part.palette=tuple(map(rgb,('1C141E','30202A','493637','8B6760','D8AA92')))
    roots(hair)
    lengths(trail)
    # Sweep the long upper locks behind the pinna and taper the transition
    # between the temple and nape on both sides of the head.
    for j,(x,y,z) in enumerate(trail.v):
        side=ease((abs(x)-37.)/15.)*ease((51.-y)/47.)
        tuck=side*exp(-((z-725.)/36.)**2)
        crown=1.65*exp(-((x+2.)/8.6)**2)*ease((z-805.)/14.)
        trail.v[j]=(x*(1.-.064*tuck),y+21.8*tuck,z+5.75*tuck+crown)
    front(locks)
    # The paper's top is the highest visible strand, not the underlying dome.
    high=max(p[2] for ob in (hair,trail) for p in ob.v)
    for part in (hair,trail):
        part.v[:]=[(x,y,z+(tape['levels']['crown']-high)*ease((z-782.)/34.)) for x,y,z in part.v]
    return [hair.object('crown'),trail.object('fall'),locks.object('temple'),sprig().object('crown')]
