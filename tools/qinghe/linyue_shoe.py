"""A mirrored pair of padded court high tops on a curved, 135-unit last."""
from math import sin, cos, tau, pi, sqrt
from mathutils import Vector
import lowpoly as lp
from binding import smooth
from limbs import _piping
from linyue_kit import Court, mix, bell


# Height, toe, heel, outer width, two longitudinal seams of the side
# counter. Changing slope across the last makes the green chevron.
LACES=[
    (15.6,-91.3,36.2,27.3,-32.,14.3),
    (18.4,-90.5,35.96,27.,-35.4,15.6),
    (20.7,-89.,35.57,26.9,-37.1,12.7),
    (22.9,-86.65,35.,26.64,-38.2,10.7),
    (24.1,-84.9,34.8,26.59,-37.5,8.63),
    (25.5,-82.67,34.53,26.4,-34.7,7.12),
    (27.,-78.9,34.26,26.19,-31.8,5.53),
    (28.7,-73.89,33.88,25.95,-28.1,3.73),
    (31.,-67.62,33.58,25.6,-23.72,1.34),
    (34.,-61.81,33.23,25.25,-19.24,-1.6),
    (36.6,-56.52,32.92,25.04,-16.48,-3.1),
    (38.8,-52.42,32.66,24.78,-14.73,-3.8),
    (40.8,-49.08,32.38,24.48,-14.15,-4.71),
    (43.5,-45.07,32.05,24.13,-14.79,-5.88),
    (47.35,-40.06,31.68,23.8,-17.92,-7.57),
    (51.3,-35.41,31.49,23.51,-20.56,-9.43),
    (55.71,-30.84,31.44,23.24,-21.3,-10.84),
    (59.94,-27.28,31.52,23.17,-19.1,-9.7),
    (63.62,-24.66,31.84,23.09,-16.21,-7.5),
    (66.8,-22.38,32.05,23.12,-13.4,-4.4),
    (70.02,-20.65,32.27,23.07,-11.5,-1.8),
]
HALF=22


def upper(i,z,spread=0.):
    """A meridian of the upper. The eyestay and ankle pads use this same
    surface, including the slightly rounded toe box and high instep."""
    f,b,w,l,r=lp.table(LACES,z)
    j=abs(i)
    # Pixel-aligned seams are never a second layer of floating leather.
    if j<=4:
        u=.089*(j/4)**1.86
    elif j<=10:u=mix(.089,(l-f)/(b-f),(j-4.)/6.)
    elif j<=15:u=mix((l-f)/(b-f),(r-f)/(b-f),(j-10.)/5.)
    else:u=mix((r-f)/(b-f),1.,sin(.5*pi*(j-15.)/7.))
    y=mix(f,b,u)
    t=2.*u-1.
    wide=sqrt(max(0.,1.-abs(t)**mix(3.44,2.45,smooth(z,38.,70.))))
    toe=smooth(y,-15.,-58.)
    arch=bell((y+13.)/18.)
    wi=w*(1.-.115*smooth(y,4.,33.)-.093*arch*smooth(z,47.,20.))
    dx=(-1.55*toe+.91*arch)*smooth(z,51.,20.)
    x=51.+dx+(wi+spread)*wide*(1 if i>=0 else -1)
    y+=spread*t
    h=z+smooth(-y,56.,96.)*4.21*smooth(z,37.,12.)
    return x,y,h


def floor(z,puff,j):
    x,y,_=upper(j,15.6,puff)
    y=-28.5+(y+27.55)*1.03448
    # Flexible tread is flat at both load patches and lifted towards the
    # front rim. The contact sampler reads the real low vertices.
    bend=5.23*smooth(-y,58.,96.)**1.59
    arch=1.93*bell((y+12.)/13.)*smooth(z,13.,2.)
    if z==0. and (y>12. or -58.<y<-40.):arch=0.
    return x,y,z+bend+arch


def base(tape):
    m=Court('Court high tops')
    n=HALF*2
    ns=[j if j<=HALF else j-n for j in range(n)]
    def band(prev,row,col):
        ids=m.add(row)
        if prev:m.bridge(prev,ids,col,True)
        return ids
    def side(j):
        return min(j,n-j-1)
    prev=None
    for z,puff,mat,shade in [
          (0.,-.42,'tread',-7.),(.6,.54,'tread',-3.),(2.21,1.22,'tread',0.),
          (3.85,1.47,'outer',.2),(4.8,1.44,'air',-4.),(5.67,1.48,'air',1.),
          (11.93,1.5,'air',2.),(12.6,1.29,'mesh',-2.),(13.31,1.25,'air',-2.),
          (14.58,1.1,'air',-1.),(15.3,.72,'air',.1)]:
        row=[]
        for j in ns:
            x,y,h=floor(z,puff,j)
            # The amber heel wedge is visible above the outsole.
            if z>=5.5:h+=2.06*smooth(y,-7.,18.)
            row.append((x,y,h,0.,shade))
        def material(j):
            t=side(j)
            if t>=15 and 12.5<z:return 'orange' if z<13.1 else 'ball'
            if 13<=t<=17 and z<4.1:return 'orange' if z<1. else 'ball'
            if t<5 and 2.3<z<5.:return 'outer'
            return mat
        prev=band(prev,row,material)
        if not z:m.ladder(prev,'tread')

    for i,(z,f,b,w,l,r) in enumerate(LACES):
        row=[]
        for j in ns:
            x,y,h=upper(j,z)
            above=smooth(z,60.,70.)
            h+=2.06*smooth(y,-7.,18.)*smooth(z,27.,15.)
            h+=above*(15.77*bell(j/5.)+6.1*bell((abs(j)-20.)/4.1))
            if 3<=abs(j)<=5 and z>=31.:
                x+=(-.83 if j<0 else .83)
                y-=.58
            shade=-4.8*bell((z-15.6)/5.)-8.88*bell((z-53.)/17.)*max(0.,1.-abs(j)/5.)
            if abs(j)>=15:shade-=4.3*bell((z-49.)/6.)
            row.append((x,y,h,0.,shade))
        def material(j):
            t=side(j)
            if i==0:return 'mesh'
            if z<=24.1 and t<=7:return 'outer' if z<23 else 'court'
            if z<=51.3 and t>=17:return 'outer' if z<36.6 else 'mesh'
            if t>=15 and z<=31.:return 'court'
            if t>=10 and t<15 and z<=63.62:return 'outer'
            if t==15 and 31.<z<=59.:return 'court'
            if z>=40.8 and t<=4:return 'toe' if t<3 else 'mesh'
            if z>=36.6 and t==5:return 'outer'
            if z>63.62 and t<10 and t>3:return 'outer'
            if z>66.8 and t>=5:return 'outer'
            if z>59.94 and t>=11:return 'mesh'
            return 'toe'
        prev=band(prev,row,material)
    # Turn the rounded ankle cushion into a dark textile lining.
    lip=[m.v[j] for j in prev]
    for z,r,q,k,col in [(1.75,.69,1.,0.,'court'),(2.21,.68,.975,.21,'outer'),
                        (1.96,.05,.948,.5,'outer'),(.25,-.18,.91,.72,'court'),
                        (-2.43,-.31,.89,.97,'court'),(-7.23,-.44,.88,1.,'tread')]:
        row=[]
        for j,(x,y,h) in zip(ns,lip):
            a=tau*j/n
            u,v=sin(a),cos(a)
            # The upper last is asymmetric. Preserve its angular spacing
            # while gently rounding the inside of the ankle opening.
            x0=51.+(x-51.)*q+r*u
            y0=6.+(y-6.)*q-r*v
            dx=x0-51.
            dy=y0-6.
            t=max(.0001,sqrt((dx/17.55)**2+(dy/20.91)**2))
            x0=51.+mix(dx,dx/t,.67*k)
            y0=6.+mix(dy,dy/t,.67*k)
            row.append((x0,y0,h+z,0.,-6.*k))
        prev=band(prev,row,col)
    return m.finish('boot',angle=62)


def lace(tape):
    from portraits import ball
    m=Court('Paired lacing and heel loops')
    def path(i,z,lift):
        x,y,h=upper(i,z)
        t=smooth(z,31.,57.)
        return Vector((x,y-lift*(.49+.38*t),h+lift*(.88-.4*t)))
    steps=[34.8,40.75,46.1,51.72,57.42,63.15]
    for h in steps:
        for s in (-1.,1.):
            ring=[]
            for j in range(10):
                a=tau*j/10
                k=3.48+.47*cos(a)
                ring.append(path(s*k,h+1.42*sin(a),1.14))
            _piping(m,ring,.44,'cinder',True,4)
    _piping(m,[path(j*3.48/7.,steps[0],2.06) for j in range(-7,8)],1.16,'lace',False,5)
    for i in range(len(steps)-1):
        for s in (-1.,1.):
            row=[]
            for j in range(13):
                u=j/12.
                height=mix(steps[i],steps[i+1],u)
                d=1.16+(1.38+.87*s*((i%2)*2-1))*sin(pi*u)
                row.append(path(3.48*s*(2.*u-1.),height,d))
            _piping(m,row,1.15,'lace',False,5)
    # A recessed label above the laces and a matching amber dash.
    loops=[]
    for z,d in [(68.,1.58),(69.4,1.61),(71.7,1.62),(74.2,1.57),(81.,1.27),(81.5,1.26)]:
        row=[]
        for j in (-1.,-.7,-.24,.24,.7,1.):
            x,y,_=upper(j*1.94,mix(65.4,69.,(z-68.)/13.5))
            row.append((x,y-d,z))
        loops.append(row)
    m.grid(loops,lambda i,j:'ball' if i==2 and j==2 else 'outer',close=False)
    for s in (1.,-1.):
        def tie(ctrl):
            return lp.curve([(51.+s*x,y,z) for x,y,z in ctrl],16)
        _piping(m,tie([(0.,-27.2,64.2),(5.7,-28.14,68.2),(13.,-25.7,68.6),
                       (17.2,-23.72,65.65),(14.1,-24.77,62.42),(7.8,-26.3,62.7),
                       (1.,-27.9,64.7)]),1.26,'lace',False,6)
        _piping(m,tie([(1.,-28.12,64.41),(7.6,-30.1,60.4),(13.7,-34.9,56.2),
                       (19.75,-37.9,52.1),(20.58,-36.72,43.6)]),1.07,'lace',False,6)
    ball(m,(51.,-28.,64.48),(2.8,2.,2.32),'lace',8)
    # Woven pull tab curves over the rear opening.
    rows=[]
    for y,z in ((33.92,53.),(34.15,59.),(34.1,68.),(34.2,75.),(34.3,79.),
                (33.91,81.2),(32.41,82.5),(30.9,81.82),(30.3,79.4),(30.34,76.4)):
        rows.append([(51.+d,y-.021*d*d,z) for d in (-4.3,-3.7,3.7,4.3)])
    m.grid(rows,lambda i,j:'mesh' if j!=1 else 'ball' if i==3 else 'toe',close=False)
    return m.finish('boot',angle=63)


def shoe(tape):
    return base(tape),lace(tape)
