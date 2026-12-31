"""Small fittings sewn into the jacket, using the same chest and yoke field."""
from math import sin, cos, tau
import lowpoly as lp
from apparel_campus import disc, tube


def badge(m,front):
    # A lapel speaker with a recessed grille and a low-profile cable.
    x,z=-43.,608.
    corners=[(-1.,-.61),(-.88,-.9),(-.56,-1.),(.54,-1.),(.9,-.88),
             (1.,-.56),(1.,.7),(.9,.91),(.7,1.),(-.7,1.),(-.93,.85),(-1.,.59)]
    def casing(w,h,depth):
        ring=[]
        for u,v in corners:
            px,pz=x+w*u,z+h*v
            ring.append((px,front(px,pz)-depth,pz,.96+.18*v))
        return ring
    shape=[casing(*v) for v in [
        (7.7,8.6,-1.),(9.,10.,.94),(9.4,10.1,3.1),(9.3,10.,5.76),
        (8.68,9.4,6.45),(8.,8.68,6.52),(7.5,8.12,6.31)]]
    m.loft(shape,lambda i,j:('midnight','dressBlue','midnight','twillBlue',
                             'polished','dressBlue')[i],'midnight')
    for i in range(4):
        h=z-3.7+1.69*i
        tube(m,[(t,front(t,h)-6.5,h)for t in (x-5.4,x,x+5.4)],.51,'twillBlue')
    tube(m,[(t,front(t,z+4.)-6.7,z+4.)for t in (x-5.,x-2.,x+.1)],.63,'signal')
    disc(m,x+4.3,z+4.,lambda u,v:front(u,v)-6.5,1.22,.74,
         ('twillBlue','signal','celeste','diamond'),8)
    wire=lp.curve([(-45.,-36.,615.),(-46.,-35.,620.),(-51.,-30.,627.),
                   (-57.,-20.,632.),(-58.,-8.,635.),(-58.,4.,635.),
                   (-56.,13.,632.),(-55.,17.,626.)],28)
    tube(m,wire,1.5,'midnight')
    tube(m,[(u-.84,v-.9,h+.73) for u,v,h in wire],.39,'twillBlue')


def braid(m,front):
    # Two aiguillettes start at the right shoulder board. Carry the doubled
    # silver strands clear of the woven name bar as they meet the placket.
    for i in range(2):
        curve=lp.curve([(-54.,633.),(-52.,619.),(-50.,611.),(-44.,605.-i*4.1),
                        (-32.,602.-i*4.2),(-21.,604.-i*4.),(-10.,609.),(-5.,613.)],41)
        for j in range(2):
            path=[]
            for k,(x,z) in enumerate(curve):
                t=k/40.
                wave=4.*t*(1.-t)
                theta=j*tau*.5+6*t*tau
                z+=wave*.68*sin(theta)
                d=2.04+1.31*wave+.67*wave*cos(theta)
                path.append((x,front(x,z)-d,z))
            tube(m,path,.8,('polished','insignia')[j])
    disc(m,-8.,612.,lambda u,v:front(u,v)-3.,2.1,1.51,
         ('midnight','polished','insignia','silkGold'))
