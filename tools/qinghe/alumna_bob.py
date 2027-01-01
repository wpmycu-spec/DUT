"""A short plum bob with a swept temple and a complete crown under the detachable cap."""
from math import cos,sin,tau,pi,exp
from locks import Strand,lock,shell,scalp,rgb,BROAD,MEDIUM,FINE
from alumna_pattern import ease


def plum(label):
    m=Strand(label,'zhixia')
    m.name=m.name.replace('Zhixia','Alumna')
    m.palette=tuple(map(rgb,('291529','362135','58394B','966778','D5A089')))
    return m


def convert(p):
    x,y,z=p
    return x*.779,y*.853,700.2+.83*(z-648.)


def contour(piece):
    for i,(x,y,z) in enumerate(piece.v):
        # The cap band bears on the waves above the temple. The crown
        # underneath remains complete when the event detaches the cap.
        top=ease((z-771.)/29.)
        x*=1.-.021*top
        y*=1.-.028*top
        z+=3.18*ease((z-788.)/32.)
        limit=825.-.0083*x*x-.0052*(y-8.)**2
        z=min(z,limit-.037*max(0.,z-limit))
        piece.v[i]=(x,y,z)


def bangs(m):
    shell(m,-6.,crown_lift=3.51)
    m.v[:]=[convert(p)for p in m.v]
    for s in (-1,1):
        def strand(path,w,h,seed,n=19,kind='bang',accent=True):
            pts=[]
            for i,(x,y,z) in enumerate(path):
                t=i/(len(path)-1.)
                pts.append((s*x-6.9*(1.-t)**1.1,y+.81*s*sin(pi*t),z+1.3*s*sin(t*6.5)))
            lock(m,pts,w,h,n,mode=kind,seed=seed+.47*s,root=.31,spread=.42,taper=1.17,
                 section=BROAD if w>14. else MEDIUM if w>4. else FINE,accent=accent)
        strand([(2.,-11.,813.),(14.,-31.,806.),(22.,-49.,792.),(29.,-54.,774.),
                (35.,-49.,755.),(43.,-35.,737.)],22.2,10.1,1.,kind='comb')
        strand([(1.,-22.,810.),(6.,-43.,798.),(10.,-58.,778.),(17.,-62.,761.),
                (24.,-58.,751.),(33.,-54.,748.)],19.4,9.6,6.4)
        strand([(1.,-31.,804.),(3.,-57.,784.),(6.,-64.,768.),(8.,-65.,756.),
                (16.,-63.,748.5)],10.1,5.3,4.71)
        strand([(5.,-35.,805.),(11.,-52.,789.),(20.,-62.,769.),(34.,-55.,753.),
                (42.,-43.,741.),(47.,-31.,722.)],15.3,7.6,3.73)
        strand([(8.,-24.,809.),(24.,-45.,800.),(40.,-49.,781.),(48.,-42.,762.),
                (50.,-29.,740.),(47.,-24.,716.),(50.,-15.,704.)],18.7,9.8,2.,22,'wave')
        strand([(12.,-23.,807.),(33.,-30.,797.),(48.,-36.,782.),(57.,-24.,760.),
                (58.,-12.,738.),(54.,-5.,718.)],16.9,9.7,5.7,19,'wave')
        strand([(2.,-43.,798.),(1.,-62.,780.),(2.,-67.,764.),
                (6.,-66.,752.),(12.,-64.,745.)],2.76,2.15,1.4,15,'bang',False)
        strand([(2.,-43.,797.),(16.,-60.,779.),(28.,-61.,762.),(39.,-51.,749.),
                (43.,-39.,735.)],2.51,2.16,4.,16,'bang',False)
        # Low under-lock fills the triangular recess where the fringe
        # parts from the bob. The feathery tips still clear both lashes.
        strand([(21.,-30.,796.),(34.,-46.,775.),(41.,-45.,758.),
                (43.,-39.,740.),(45.,-29.,720.),(41.,-26.,707.)],
               15.8,6.78,1.84,19,'comb',False)
        strand([(13.,-19.,811.),(30.,-39.,799.),(50.,-32.,776.),(57.,-24.,760.),
                (58.,-17.,743.),(53.,-12.,730.)],3.2,2.7,2.98,18,'comb',False)
    lock(m,[(-5.,-25.,810.),(-9.,-49.,796.),(-8.,-61.,782.),(-5.,-67.,766.),
            (1.,-66.,756.),(7.,-64.,751.)],8.73,5.,17,mode='bang',seed=3.18,
         root=.3,spread=.41,taper=1.31,accent=True)


def back(m):
    for i in range(17):
        t=i/16.
        a=tau*(.215+.57*t)
        flick=sin(i*2.34+.47)
        leaf=sin(t*pi)
        path=[(0.,3.+6.*leaf,817.),
              convert(scalp(a-.08,788.,2.45)),
              convert(scalp(a,775.,3.12)),
              convert(scalp(a+.04,749.,4.17)),
              convert(scalp(a+.031,717.,4.31))]
        for k,(w,r,h)in enumerate(((58.,64.,730.),(59.8,66.,706.),
                                     (60.,63.,686.),(58.,60.,675.),(51.,57.,674.))):
            f=k/4.
            q=a+.064*cos(i*2.5)*f+.048*sin(f*pi)
            z=h-27.1*leaf*f+flick*5.5*f
            x=(w+1.7*flick*f)*sin(q)
            y=8.-r*cos(q)+14.*f
            path.append((x,y,z))
        lock(m,path,21.+1.56*flick,11.2,25,mode='bob',seed=.75*i,
             section=BROAD,root=.44,spread=.605,taper=.46,accent=i%3!=1)
    for side in (-1,1):
        for j in range(3):
            q=j*6.67
            path=[(34.,-19.,791.),(51.,-22.,774.),(57.,-22.,748.),
                  (54.,-20.,728.),(49.,-23.,705.),(45.,-26.,692.),
                  (39.,-27.,689.),(36.,-26.,694.)]
            pts=[(side*(x+j*3.2),y+q,z-j*4.68+side*1.36)for x,y,z in path]
            lock(m,pts,10.9-j*.36,7.45,21,mode='wave',seed=1.7*j+side*.51,
                 root=.56,spread=.46,taper=1.23,accent=True)
        path=[(58.,-19.,770.),(62.,-13.,749.),(61.,-7.,727.),(56.,2.,703.),
              (55.,11.,687.),(60.,20.,678.),(68.,23.,680.)]
        for j in range(3):
            pts=[(side*(x-1.9*j),y+5.6*j,z-2.*j)for x,y,z in path]
            lock(m,pts,9.71 if j==1 else 3.4,6.32 if j==1 else 2.4,18,
                 mode='wave',seed=j*1.3+side,section=MEDIUM if j==1 else FINE,
                 root=.32,spread=.43,taper=1.17,accent=j==1)
        pts=[(side*x,y,z)for x,y,z in ((48.,-33.,763.),(42.,-34.,741.),
             (43.,-34.,721.),(39.,-31.,699.),(33.,-31.,690.))]
        lock(m,pts,3.61,2.61,17,mode='wave',section=FINE,root=.32,
             spread=.38,taper=1.04,seed=.57+side)


def style():
    front=plum('Academic fringe')
    bangs(front)
    contour(front)
    tail=plum('Flipped bob')
    back(tail)
    contour(tail)
    for i,(x,y,z) in enumerate(tail.v):
        # Tuck the flared tips behind each cheek. The short bob narrows
        # at the lobe to leave the shoulder free on a full arm raise.
        lower=ease((739.-z)/64.)
        temple=lower*ease((abs(x)-35.)/19.)
        edge=ease((y+38.)/37.)*ease((49.-y)/31.)
        x*=1.-.086*temple*(1.-.45*edge)
        z+=temple*(7.+31.*edge)
        y+=temple*(9.*ease((y-2.)/18.)-5.*ease((-y-7.)/18.))
        t=ease((y-16.)/39.)*ease((727.-z)/64.)
        y-=t*(8.+13.*ease((709.-z)/61.))
        z+=9.*t
        tail.v[i]=(x,y,z)
    for side in (-1,1):
        # The underside of the bob curves continuously behind the lobe.
        # Sweep the ends into the nape instead of leaving a ledge over the neck.
        for i in range(5):
            q=i/4.
            path=[(31.-9.*q,12.,789.),(48.-9.*q,17.+12.*q,763.),
                  (47.-11.*q,23.+15.*q,735.),(42.-12.*q,26.+16.*q,714.),
                  (38.-13.*q,28.+17.*q,693.),(36.-13.*q,31.+19.*q,681.-5.*q),
                  (32.-16.*q,42.+11.*q,677.-11.*q),(28.-14.*q,46.+11.*q,682.-14.*q)]
            lock(tail,[(side*x,y,z)for x,y,z in path],15.1,10.,21,
                 mode='bob',section=MEDIUM,seed=.59*i+side,taper=.77,
                 root=.54,spread=.51,accent=i%2==0)
        for j in range(2):
            path=[(51.,-17.,766.),(51.,-24.,746.),(48.,-25.,728.),
                  (44.,-27.,710.),(39.,-29.,696.),(35.,-27.,692.),(31.,-25.,695.)]
            lock(tail,[(side*(x+1.96*j),y-j,z+.81*j)for x,y,z in path],
                 6.6 if not j else 2.62,4.8 if not j else 1.88,18,
                 section=MEDIUM if not j else FINE,mode='wave',root=.4,
                 spread=.42,taper=1.18,seed=.48+side+j)
        path=[(14.,-21.,805.),(26.,-32.,793.),(36.,-42.,771.),
              (42.,-39.,748.),(46.,-31.,726.),(44.,-25.,711.)]
        lock(front,[(side*x,y,z)for x,y,z in path],17.3,7.4,16,mode='comb',
             root=.41,spread=.57,taper=.87,seed=1.28+side)
    return [front.object('crown'),tail.object('bob')]
