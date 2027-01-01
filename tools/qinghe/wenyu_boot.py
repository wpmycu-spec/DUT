"""Hiking last, wrap-around mudguard, padded collar and rock sole."""
from math import pi,tau,sin,cos,sqrt
import lowpoly as lp
from mathutils import Vector
from limbs import _piping
from binding import smooth
from linyue_kit import mix,bell
from wenyu_shell import Cut

LAST=[
    (15.9,-94.25,38.7,27.5),(17.8,-94.1,38.56,27.64),(20.4,-93.3,38.,27.54),
    (22.,-91.6,37.7,27.35),(24.1,-88.1,37.3,26.86),(25.3,-84.7,37.,26.58),
    (26.6,-78.2,36.48,26.2),(28.4,-68.8,36.,25.86),(30.5,-62.,35.7,25.5),
    (32.8,-56.3,35.1,25.21),(35.7,-50.21,34.5,24.93),(38.9,-44.98,34.1,24.51),
    (42.1,-40.42,33.8,24.14),(45.3,-36.26,33.6,23.84),(48.2,-32.57,33.5,23.25),
    (51.47,-28.94,33.4,22.8),(54.35,-26.6,33.31,22.4),(57.2,-24.7,33.26,21.83),
    (59.6,-22.3,33.1,21.35),(61.45,-21.5,32.85,20.86)]
COUNT=48


def last(j,z,r=0.):
    f,b,w=lp.table(LAST,z)
    a=tau*j/COUNT
    c,s=cos(a),sin(a)
    t=sin(.5*pi*c)*.54+.46*c
    y=mix(f,b,.5-.5*t)-r*t
    width=sqrt(max(0.,1.-abs(t)**mix(4.35,2.7,smooth(z,29.,61.))))
    bellow=bell((y+13.)/21.)
    w*=1.-.103*bellow*smooth(z,39.,21.)-.067*smooth(y,4.,33.)
    x=51.+(w+r)*width*(1. if s>0. else -1.)-.69*smooth(y,-16.,-65.)
    gather=smooth(z,44.,61.)
    h=z+4.53*smooth(-y,53.,96.)+gather*(8.42*max(c,0.)**11+3.4*max(-c,0.)**9-5.2*s*s)
    return x,y,h


def sole(j,z,r):
    x,y,_=last(j,15.9,r)
    y=-27.5+(y+27.775)*1.01766
    h=z+mix(5.21,4.21,smooth(z,11.,15.))*smooth(-y,54.,95.)+3.53*smooth(y,26.,42.)*smooth(z,15.,8.)+3.62*bell((y+9.)/15.)*smooth(z,15.,5.)
    if not z and (9.<y<26. or -56.<y<-35.):h=0.
    return x,y,h


def footwear(tape):
    shoe=Cut('Ridge hiking shoe')
    prev=None
    for z,r,col,v in [
        (0.,.38,'tread',-12.),(.72,1.38,'lug',-3.),(3.25,1.56,'tread',-5.),
        (5.91,1.64,'tread',-.1),(7.18,1.76,'lug',.2),(8.19,1.81,'earth',-3.),
        (9.1,1.75,'light',.2),(12.16,1.57,'foam',1.1),(13.64,1.48,'light',.3),
        (14.64,.95,'sand',-1.),(15.8,.21,'earth',-2.)]:
        row=[]
        for j in range(COUNT):
            # Opposing lugs take the load at toe and heel, separated by
            # narrow flexible channels below the midsole.
            relief=1. if j%4 in (1,2) else 0.
            groove=(1.-relief)*smooth(z,5.,.71)
            x,y,h=sole(j,z,r-.94*groove)
            h+=1.38*groove+(.63*cos(.41*j)+1.)*smooth(z,6.,12.)*smooth(z,15.8,10.)
            h+=2.16*bell((y+11.)/14.)*smooth(z,15.3,9.)
            row.append((x,y,h,0.,v-8.2*groove))
        now=shoe.add(row)
        if prev:
            def band(j):
                if j%4==3 and z<4.:return 'tread'
                if 2.<z<6. and j%4==1:return 'lug'
                return col
            shoe.bridge(prev,now,band,True)
        else:shoe.ladder(now,col)
        prev=now
    for z,f,b,w in LAST:
        row=[]
        for j in range(COUNT):
            a=tau*j/COUNT
            k=.46*bell((z-55.)/5.)+.37*cos(a*3.)*smooth(z,57.,39.)
            x,y,h=last(j,z,k)
            h-=5.74*min(1.,(1.-cos(a))*3.9)*smooth(z,16.,23.)*smooth(z,33.,26.)*smooth(cos(a),.45,.73)
            h+=15.9*max(0.,-cos(a))**2*smooth(z,18.,32.)*smooth(z,58.,36.)
            row.append((x,y,h,0.,-7.2*cos(a*4.)*smooth(z,21.,44.)+.51*k))
        now=shoe.add(row)
        def panel(j):
            t=min(j,COUNT-1-j)
            if t<7 and z<24.2:return 'toe'
            if t<3 and z>30.:return 'nubuck'
            if 3<=t<6 and z>31.:return 'loop' if t>3 else 'earth'
            if z>=54.:return 'welt' if z>58. else 'heel'
            if t>13 and z<=33.:return 'heel'
            if 12<=t<=14 and 24.<z<=52.8:return 'nubuck'
            return 'sand'
        shoe.bridge(prev,now,panel,True)
        prev=now
    for z,r,col in [(61.4,-1.2,'welt'),(60.91,-3.7,'tread'),(59.2,-4.36,'heel'),(51.3,-4.81,'tread')]:
        now=shoe.add([last(j,z,r) for j in range(COUNT)])
        shoe.bridge(prev,now,col,True)
        prev=now
    return [shoe.finish('boot'),lacing()]


def lacing():
    """Rope lacing over a padded tongue, suede reinforcements and heel tape."""
    m=Cut('Trail lace and suede counters')
    def p(j,z,d):
        x,y,h=last(j,z)
        t=smooth(z,30.,56.)
        return Vector((x+.18*d*sin(j*pi/12.),y-d*(.43+.41*t),h+d*(.9-.41*t)))
    def side(j,z,d):
        return last(j,z,d)
    def leather(sign,start,end,w,col):
        rows=[]
        for j in range(7):
            t=j/6.
            u=mix(start[0],end[0],t)+.28*sin(t*pi)
            z=mix(start[1],end[1],t)
            width=w*(.72+.28*sin(pi*t))
            rows.append([side((u+width*d)*sign,z,r) for d,r in
                         [(-1.,.64),(-.88,1.22),(-.78,1.39),(.78,1.4),(.88,1.22),(1.,.64)]])
        m.grid(rows,lambda i,j:'earth' if j in (0,4) else 'foam' if j==1 else col,False)
    for sign in (-1.,1.):
        leather(sign,(5.4,34.),(8.4,17.9),.72,'sand')
        leather(sign,(6.04,40.),(10.4,17.9),.96,'earth')
        leather(sign,(6.3,46.4),(13.3,19.3),.94,'heel')
        leather(sign,(6.82,52.7),(16.34,22.5),1.03,'heel')
        rows=[]
        for i in range(12):
            u=i/11.
            j=sign*mix(12.,23.98,u)
            h=23.+27.*sin(pi*.5*u)
            rows.append([side(j,h+z,r) for z,r in
                         [(-1.,.21),(.12,.92),(1.73,1.13),(4.61,1.24),(5.23,1.16),(6.1,.46)]])
        m.grid(rows,lambda i,j:'toe' if j in (0,3) else 'nubuck' if j==4 else 'heel',False)
    # Five pairs of brass hooks follow the curved sides of the last.
    steps=[33.21,38.76,44.31,50.25,56.53]
    for z in steps:
        for side_sign in (-1.,1.):
            ring=[]
            for j in range(10):
                a=tau*j/10
                ring.append(p(side_sign*(4.11+.52*cos(a)),z+1.36*sin(a),1.11))
            _piping(m,ring,.68,'eyelet',True,4)
    _piping(m,[p(j*4.11/6.,steps[0],2.12) for j in range(-6,7)],1.26,'lace',False,6)
    for i in range(4):
        for s in (-1.,1.):
            band=[]
            for j in range(13):
                t=j/12
                d=1.17+(1.68+.89*s*((i%2)*2-1))*sin(pi*t)
                band.append(p(4.11*s*(2.*t-1.),mix(steps[i],steps[i+1],t),d))
            _piping(m,band,1.25,'rope',False,6)
    for s in (-1.,1.):
        loop=[(51.+x*s,y,h) for x,y,h in
              [(13.,-22.,58.),(9.,-26.,60.),(0.,-29.,61.),(-3.,-29.,66.),
               (-10.,-28.,70.),(-14.,-26.,69.),(-15.,-26.,67.),(-11.,-27.9,63.),
               (-5.,-30.,61.),(2.,-31.,60.),(10.,-32.,58.),(14.,-34.,52.)]]
        _piping(m,lp.curve(loop,23),1.18,'rope',False,5)
        _piping(m,[(51.+x*s,y,h) for x,y,h in [(13.,-33.,54.),(14.,-34.,51.)]],1.26,'snap',False,5)
    rows=[]
    for y,z in [(31.,39.),(36.,44.),(35.7,61.),(38.2,65.),(38.4,69.),
                (35.8,71.3),(31.7,70.6),(30.3,68.1),(29.9,61.3)]:
        rows.append([(51.+x,y+q,z) for x,q in [(-3.,-.66),(-3.,.66),(-.59,.66),(.59,.66),
                                               (3.,.66),(3.,-.66)]])
    m.grid(rows,lambda i,j:'earth' if j==2 else 'welt')
    return m.finish('boot',angle=58)
