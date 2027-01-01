"""Fitted service caps and mortarboards, before the rig's neck lift."""
from math import cos, sin, tau, pi
from mathutils import Vector
import lowpoly as lp
from limbs import _loft, _piping
from cast import headpoint


def ring(rx, front, rear, height, pitch=0, n=36):
    return [(rx*sin(a), (rear-front)*.5-(rear+front)*.5*cos(a), height+pitch*cos(a))
            for a in (tau*j/n for j in range(n))]


def coin(mesh, center, normal, radius, tones):
    axis=Vector(normal).normalized()
    x=Vector((0,0,1)).cross(axis)
    if x.length<.01:
        x=Vector((1,0,0))
    x.normalize()
    y=axis.cross(x)
    rows=[]
    for lift,r in ((-.66,.88),(0,1),(.33,.88),(.44,.63)):
        rows.append([Vector(center)+(x*cos(a)+y*sin(a))*radius*r+axis*radius*lift
                     for a in (tau*j/12 for j in range(12))])
    _loft(mesh,rows,tones)


def badge(mesh, y, z):
    # Repeat the small shield on the uniform. The bright bevel surrounds
    # a recessed blue enamel field with a raised five-point star.
    outline=[(0,1),(-.51,.84),(-.95,.78),(-.89,-.1),(-.58,-.67),
             (0,-1.08),(.58,-.67),(.89,-.1),(.95,.78),(.51,.84)]
    rows=[]
    for radius,d in ((13.5,-4),(13.3,.25),(12.4,1.4),(10.5,2),(9.4,1.91)):
        rows.append([(u*radius,y-d-.13*(radius*v),z+radius*v) for u,v in outline])
    _loft(mesh,rows,['dark','polished','insignia','royal'])
    star=mesh.add([(r*sin(a),y-2.55-.13*r*cos(a),z+r*cos(a)) for j in range(10)
                   for r,a in [((7.3 if j%2==0 else 3.2),j*pi/5)]])
    mesh.tip(star,(0,y-4.3,z),'highlight')
    mesh.tip(star,(0,y-2.04,z),'polished')
    for side in (-1,1):
        for i in range(3):
            z0=z+3.5-4*i
            x1=side*(26-2.4*i)
            x0=side*(14-.6*i)
            edge=[(x,y-1.1+.0054*x*x-.13*(h-z),h)
                  for x,h in ((x0,z0),(x1,z0+3),(.88*x1,z0),(x0,z0-2.4))]
            _loft(mesh,[edge,[(x,b+3,h) for x,b,h in edge]],'polished')


def visor(mesh, w, front, base):
    # Sweep the bevelled peak from temple to temple. Its corners disappear
    # under the cap band and the lip slopes down without hiding either eye.
    rows=[]
    profile=[(-.15,0),(0,1.5),(.67,1.6),(.92,1.5),(.992,1.14),(1,-.39),
             (.97,-1.4),(.73,-1.53),(.01,-1.35),(-.15,-1)]
    for j in range(31):
        a=(j-15)*.078
        row=[]
        for t,d in profile:
            x=(w-1+9*t)*sin(a)
            y=-(front-1)*cos(a)-t*(9+22*cos(a)**2)
            z=base+3-2*sin(a)**2+d-t*(5+8*cos(a)**2)
            row.append((x,y,z))
        rows.append(row)
    mats=['dark','ink','dark','stone','polished','ink','dark','dark','ink','ink']
    ids=mesh.grid(rows,lambda i,j:mats[j])
    for cap in (ids[0],ids[-1]):
        mesh.ladder(cap,'ink')


def service(mesh, female):
    # Wenyu's swept tufts are taller than Xiacheng's smooth bob.
    w,f,b=(82,85,92) if female else (87,89,98)
    base=754 if female else 750
    top=809 if female else 822
    profile=[
        (w-4,f-5,b-5,base-1,2), (w,f,b,base,2),
        (w+1,f+1,b+.5,base+2,2), (w+1,f+1,b+.5,base+4,2),
        (w+1,f+1,b+.5,base+15,3), (w+1,f+2,b,base+17,3),
        (w+1,f+2,b,base+18,3), (w+2,f+3,b+1,base+20,3),
        (w+7,f+10,b+1,top-24,7), (w+9,f+11,b,top-18,8),
        (w+9,f+10,b-1,top-16,8), (w+6,f+8,b-3,top-14,8),
        (w-8,f-3,b-10,top-9,7), (w-27,f-17,b-29,top-4,3),
        (w-55,f-44,b-53,top,1)]
    _loft(mesh,[ring(*row) for row in profile],
          ['dark','ink','face','dark','face','polished','ink','face','seam',
           'thread','ink','face','face','face'])
    visor(mesh,w,f,base)
    # Braided chin cord buttoned above the peak.
    for d in (-1.15,1.15):
        points=[]
        for i in range(33):
            a=(i-16)*.088
            points.append(((w+3)*sin(a),-(f+3.5)*cos(a),
                           base+9.3+3.3*sin(a)**2+d+.16*sin(16*a)))
        _piping(mesh,points,1.19,'polished' if d<0 else 'insignia',False,6)
    for side in (-1,1):
        coin(mesh,((w+2.2)*side,-14,base+12.5),(side,-.17,0),4.9,
             ['ink','insignia','polished'])
    badge(mesh,-f-10.8,.5*(top+base)+8)


def board(mesh, z, slope):
    # Rounded mitres keep the edge from collapsing at oblique angles.
    rows=[]
    for r,h in ((126,-.4),(128,.55),(128,3.6),(126,4.95)):
        row=[]
        for i in range(4):
            a=i*pi/2
            for inset,offset in ((2.7,-3.1),(.49,-.68),(.49,.68),(2.7,3.1)):
                x=(r-inset)*cos(a)-offset*sin(a)
                y=(r-inset)*sin(a)+offset*cos(a)
                row.append((x,3+y,z+h+slope*y))
        rows.append(row)
    _loft(mesh,rows,['dark','stone','ink'])
    coin(mesh,(0,3,z+5),(0,-slope,1),6,['dark','gold','brass'])


def tassel(mesh,z,slope):
    path=[(0,3,z+6),(34,-15,z+6.6-18*slope),
          (68,-30,z+6.6-33*slope),(90,-39,z+6.6-42*slope),
          (93,-41,z+4-44*slope),(95,-43,z-2-46*slope),
          (95,-45,783),(94,-48,764)]
    _piping(mesh,lp.curve(path,26),1.19,'brass',False,6)
    def knot(x,y,h,r):
        return lp.oval(12,x-r,x+r,y-r,y+r,h)
    _loft(mesh,[knot(94,-48,h,r) for h,r in ((767,1.6),(766,4.3),(764,5.5),
             (760,5.5),(758,4.6),(757,4.7),(754,4.5),(753,3.6))],
          ['gold','brass','gold','brass','royal','royal','brass'])
    # A flared skirt of fine strands, with a few slightly longer ends.
    for i in range(10):
        a=tau*i/10
        rows=[]
        for h,r,size in ((756,2.,1.45),(751,3.1,1.48),(739,3.9,1.64),
                         (721,5.1,1.85),(705+sin(3*a)*2,6.1,1.94)):
            x=94+3*((756-h)/51)**2+r*cos(a)
            y=-48+r*sin(a)
            rows.append(lp.oval(5,x-size,x+size,y-size,y+size,h))
        _loft(mesh,rows,'gold' if i%3==0 else 'brass')


def academic(mesh, female):
    # A modest rearward rake clears the high bow on the alumna's ponytail.
    z,slope=(826,.127) if female else (814,.095)
    w,f,b=(74,78,89) if female else (83,87,94)
    base=773 if female else 763
    rows=[]
    for delta,h,tilt in ((-4,base,-3),(0,base,-3),(1,base+1,-3),
                         (1,base+5,-3),(1,base+6,-3),(0,base+7,-3),
                         (-2,base+17,-5),(-3,z-16,-7),
                         (-6,z-1,-slope*83),(-8,z+1,-slope*83)):
        row=ring(w+delta,f+delta,b+delta,h,tilt)
        dip=max(0,1-(h-base)/20)
        rows.append([(x,y,k-dip*(4+5*max(0,-y/f)**9))
                     for x,y,k in row])
    _loft(mesh,rows,['dark','face','royal','gold','face','ink','ink','ink','dark'])
    if female:
        # Bound arch around the ponytail, below the stiff board.
        opening=[]
        for j in range(23):
            a=pi*j/22
            x=45*cos(a)
            y=7+(b-8-4*sin(a))*(1-(x/(w-1))**2)**.5
            opening.append((x,y,771+43*sin(a)))
        _piping(mesh,opening,1.78,'royal',False,6)
    board(mesh,z,slope)
    tassel(mesh,z,slope)


def hat(key,info):
    """Closed geometry in headpoint space. Dresser.finish supplies the tint."""
    if key in ('guard','guardF'):
        mesh=lp.Shape('Peaked service cap')
        service(mesh,key=='guardF')
    elif key in ('graduate','alumna'):
        mesh=lp.Shape('Mortarboard and tassel')
        academic(mesh,key=='alumna')
    else:
        raise ValueError('No headwear for '+key)
    mesh.v[:]=[tuple(headpoint(info,p)) for p in mesh.v]
    return mesh
