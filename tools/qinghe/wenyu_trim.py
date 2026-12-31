"""Sew relief details to the triangulated shell and trousers.

Coordinates on the paper are horizontal distance, height and relief. Each new
point inherits a blend of the three actual stitches below, including the
pelvis roll under the front pockets and the knee under the bellows.
"""
from math import pi,tau,sin,cos
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import barycentric_transform
import lowpoly as lp
from binding import smooth
from limbs import _piping
from linyue_kit import bell,mix
from wenyu_shell import Cut

AXES=tuple(Vector(row) for row in ((1.,0.,0.),(0.,1.,0.),(0.,0.,1.)))


class Ensemble(list):
    def __init__(self,objects):
        super().__init__(objects)
        self.seams=[None]

    def sew(self,m,part,obj,fit,side=False):
        mesh=obj.data
        mesh.calc_loop_triangles()
        pts=[v.co/lp.SCALE for v in mesh.vertices]
        tris=[t.vertices[:] for t in mesh.loop_triangles]
        surface=BVHTree.FromPolygons(pts,tris,all_triangles=True)
        tags=mesh.attributes.get('Raglan')
        weights={}
        for j,(u,v,h) in enumerate(m.v):
            eye,direction=((160,u,v),(-1.,0.,0.)) if side else ((u,-160.,v),(0.,1.,0.))
            p,_,i,_=surface.ray_cast(eye,direction)
            assert i is not None,(m.name,u,v)
            face=tris[i]
            coords=barycentric_transform(p,*(pts[k] for k in face),*AXES)
            joint={}
            for k,q in zip(face,coords):
                if k not in weights:
                    tag=tags.data[k].value if tags else None
                    weights[k]=fit(obj['part'],pts[k],tag)[1]
                for label,w in weights[k].items():
                    joint[label]=joint.get(label,0.)+q*w
            m.v[j]=tuple(p-Vector(direction)*h)
            m.ease[j]=len(self.seams)
            self.seams.append(joint)
        self.append(m.finish(part))

    def seam(self,x,code):
        data=self.seams[round(code)]
        if x>=0.:return data
        # The horizontal patterns are mirrored after draping; exchange sides
        # on the corresponding attachment, leaving central bones alone.
        def opposite(k):
            if k.endswith('R'):return k[:-1]+'L'
            if k.endswith('L'):return k[:-1]+'R'
            return k
        return {opposite(k):v for k,v in data.items()}


def snap(m,u,v,h,r):
    prev=None
    for k,t,c in [(1.,0.,'cord'),(1.,.22,'cord'),(.83,.33,'glow'),(.66,.39,'snap'),(.47,.43,'edge')]:
        now=m.add([(u+k*r*cos(j*tau/10.),v+k*r*sin(j*tau/10.),h+t*r) for j in range(10)])
        if prev:m.bridge(prev,now,c,True)
        prev=now
    m.ladder(prev,'catch')


def pockets(kit,trousers,fit):
    m=Cut('Spare pocket bellows')
    # Three raised panels with darker folded gussets. The edges lie on the
    # thigh, clear of the hem above and the flexion zone below.
    def edge(u):
        return 303.+2.6*u*u+.71*u
    def point(u,t,h,k):
        y=-4.7+26.6*u+t*2.1
        v=mix(edge(u),388.-2.6*u,t)
        wave=(.94*sin(6.*u+5.*t)+.38*sin(13.*u-7.*t))*sin(pi*t)
        bias=1.9*bell((u-.42+.67*t)/.3)*bell((t-.21)/.23)
        return y,v,h+wave+bias,0.,k+3.*wave+2.*bias
    cuts=[(-1.,.6,-12.),(-.98,1.1,-9.),(-.96,3.4,1.),(-.88,4.1,1.),
          (-.72,4.3,2.),(-.44,4.6,2.),(-.19,4.9,4.),(-.11,5.2,5.),(-.083,3.3,-9.),
          (.083,3.4,-9.),(.1,5.2,5.),(.3,4.94,3.),(.56,4.6,-1.),(.85,4.4,-2.),
          (.96,3.6,1.),(.99,1.1,-9.),(1.,.62,-12.)]
    prev=None
    for t,fold,tint,col in [(0.,.1,-17.,'crease'),(.017,.52,-8.,'crease'),(.028,.87,1.,'stitch'),
                             (.045,1.,1.,'char'),(.10,1.,1.,'cargo'),(.18,1.,2.,'cargo'),
                             (.28,1.,1.,'cargo'),(.38,1.,0.,'cargo'),(.48,1.,-1.,'cargo'),
                             (.58,1.,-2.,'cargo'),(.66,1.,-2.,'cargo'),(.74,1.,-5.,'cargo'),
                             (.79,.87,-5.,'cargo'),(.90,.54,-9.,'char'),(1.,.17,-13.,'char')]:
        now=m.add([point(u,t,.61+(h-.61)*fold,k+tint) for u,h,k in cuts])
        if prev:m.bridge(prev,now,lambda j:'crease' if j in (0,8,15) else 'char' if j in (1,14) else col)
        prev=now
    def flap(u,t,h,k):
        return (-3.+27.54*u,mix(360.-1.6*u+5.8*abs(u)**3,391.-1.8*u,t),
                h-.86*u*u+.27*sin(6.*u+t*4.),0.,k+1.4*sin(u*5.)-7.*u*u)
    prev=None
    for t,h,tint,col in [(0.,5.85,-8.,'crease'),(.024,7.12,-4.,'crease'),(.047,7.56,2.,'stitch'),
                         (.078,7.5,1.,'moss'),(.27,7.3,1.,'moss'),(.54,6.86,2.,'moss'),
                         (.81,5.34,4.,'moss'),(.91,4.92,1.,'stitch'),(.96,4.6,-2.,'char'),(1.,2.2,-12.,'crease')]:
        now=m.add([flap(u,t,h,tint) for u in (-1.,-.975,-.91,-.8,-.54,-.27,0.,.27,.54,.8,.91,.975,1.)])
        if prev:m.bridge(prev,now,lambda j:'crease' if j in (0,11) else 'stitch' if j in (1,10) else col)
        prev=now
    for u in (-.74,.74):
        x,y,h,*_=flap(u,.29,7.46,1.)
        snap(m,x,y,h,2.57)
    kit.sew(m,'pocket',trousers,fit,True)


def pull(m,u,v,h,r=1.):
    rows=[]
    for y,w,k in [(-2.8,1.87,.21),(-1.87,2.42,1.14),(1.86,2.42,1.14),(3.,1.79,.55)]:
        rows.append([(u+r*x,v+r*y,h+r*z) for x,z in
                     [(-w,-.18),(-w,.32),(-.7*w,k),(.7*w,k),(w,.32),(w,-.18)]])
    m.grid(rows,lambda i,j:'edge' if j==1 else 'keeper' if j==2 else 'zip')
    _piping(m,[(u+r*x,v+r*y,h+r*z) for x,y,z in
               [(0.,.6,.76),(0.,.41,2.07),(0.,-2.41,2.28),(0.,-3.85,1.47)]],.68*r,'snap',False)
    _piping(m,[(u+r*x,v+r*y,h+r*z) for x,y,z in
               [(-.4,-1.6,1.81),(-1.14,-4.65,2.11),(-1.4,-9.,2.32),
                (-1.47,-12.,2.62),(0.,-12.85,2.76),(1.36,-12.,2.62),(1.25,-9.,2.32),
                (.98,-4.65,2.11),(.4,-1.6,1.81)]],.61*r,'cord',True)
    _piping(m,[(u,v-9.1*r,h+2.31*r),(u,v-13.9*r,h+2.8*r)],1.46*r,'keeper',False,6)
    _piping(m,[(u,v-13.4*r,h+2.8*r),(u,v-14.1*r,h+2.89*r)],1.44*r,'edge',False,6)


def zipper(m,start,end,width,n):
    def lane(t):
        return mix(start[0],end[0],t),mix(start[1],end[1],t)
    prev=None
    cuts=[(-1.,.54,'red'),(-.9,.83,'sun'),(-.76,1.38,'out'),(-.61,1.12,'shadow'),
          (-.49,.97,'tape'),(-.077,1.,'teeth'),(.077,1.11,'zip'),(.49,.97,'shadow'),
          (.61,1.12,'out'),(.76,1.37,'sun'),(.9,.83,'red'),(1.,.54,'orange')]
    for t,border,dye in [(0.,.52,'red'),(.024,.9,'out'),(.042,1.,'shadow')]+[
        (.042+.91*i/n,1.,None) for i in range(1,n+1)]+[(.978,.95,'shadow'),(1.,.55,'out')]:
        u,v=lane(t)
        now=m.add([(u+q*width*border,v,k+.15,0.,-2.*abs(q)) for q,k,c in cuts])
        if prev:m.bridge(prev,now,lambda j:dye or cuts[j][2])
        prev=now
    u,v=lane(.892)
    pull(m,u,v,1.72,.89)


def zips(kit,jacket,fit):
    m=Cut('Storm and waist zip')
    zipper(m,(52.6,470.),(37.93,540.25),4.98,15)
    m.single()
    zipper(m,(20.13,577.5),(26.,637.6),5.36,11)
    pull(m,0.,638.,.99,1.08)
    # Embroidered contour mark of three peaks.
    for a,b in [((34.,628.),(37.42,632.5)),((37.42,632.5),(40.2,628.)),
                ((39.,630.4),(40.8,633.9)),((40.8,633.9),(44.7,628.)),
                ((36.6,627.5),(42.,627.5))]:
        _piping(m,[(*a,1.02),(*b,1.02)],.4,'foam',False,4)
    kit.sew(m,'zips',jacket,fit)


def curve(seq,u,end=None):
    i=min(len(seq)-2,int(u))
    b,c=seq[i],seq[i+1]
    a=seq[i-1] if i>0 else 2.*b-c
    d=seq[i+2] if i+2<len(seq) else 2.*c-b if end is None else end
    t=u-i
    return b+.5*t*((c-a)+t*(2.*a-5.*b+4.*c-d+t*(3.*(b-c)+d-a)))


def hood():
    """Drape the hood from the open throat, across the folded crown and
    under the loose lower hem. Roll the rim back into the storm collar."""
    m=Cut('Folded alpine hood')
    # Sections from front to back. Inside facing, folded rim, seam,
    # upper roll, broad lower fold, hem and underside.
    stations=[
        [(16,-48,660),(18,-51,667),(19,-53,666),(21,-54,665),(20,-54,661),(18,-51,658),(17,-48,657)],
        [(30,-36,674),(33,-40,684),(36,-43,682),(37,-45,678),(39,-44,675),(36,-43,670),(33,-39,666)],
        [(39,-19,689),(44,-22,698),(47,-25,696),(49,-28,691),(53,-28,687),(53,-27,684),(47,-24,677)],
        [(42,1,695),(47,-1,704),(50,-2,702),(53,-3,698),(59,-6,693),(60,-5,687),(53,-3,682)],
        [(36,19,692),(43,20,706),(49,20,703),(54,21,696),(61,24,691),(57,25,678),(50,22,673)],
        [(27,31,690),(35,36,707),(39,41,704),(45,46,694),(55,48,685),(48,46,662),(41,39,654)],
        [(17,36,688),(22,43,707),(24,49,703),(28,55,694),(38,63,677),(32,65,641),(28,52,627)],
        [(8,39,688),(11,45,707),(12,52,703),(14,59,692),(19,69,675),(16,72,632),(14,56,619)],
        [(0,40,688),(0,46,707),(0,53,703),(0,60,692),(0,71,674),(0,74,630),(0,57,618)]]
    sections=[list(map(Vector,x)) for x in zip(*stations)]
    prev=None
    cols=32
    seam=[]
    for t,mat in [(.0,'tape'),(.42,'peak'),(.78,'peak'),(.88,'tape'),(.94,'tile'),
            (1.,'coat'),(1.16,'seam'),(1.46,'tile'),(1.83,'tile'),(2.,'tile'),
            (2.48,'tile'),(2.85,'tile'),(3.,'peak'),(3.05,'coat'),
            (3.23,'tile'),(3.49,'tile'),(3.73,'tile'),(3.91,'tile'),(4.04,'tile'),(4.19,'tile'),
            (4.31,'tile'),(4.43,'tile'),(4.54,'tile'),(4.65,'tile'),(4.78,'tile'),
            (4.89,'tile'),(5.,'tile'),(5.14,'tile'),(5.28,'peak'),(5.46,'peak'),(5.77,'peak'),(6.,'tape')]:
        row=[]
        for j in range(cols+1):
            u=8.*j/cols
            profile=[]
            for path in sections:
                x,y,z=path[-2]
                profile.append(curve(path,u,Vector((-x,y,z))))
            x,y,z=curve(profile,t)
            rear=smooth(u,3.5,7.5)
            v=t+.25*cos(.82*x/10.)
            pinch=(4.3*bell((v-4.12)/.134)-4.14*bell((v-4.29)/.14)
                   +2.98*bell((v-4.5)/.19)-2.68*bell((v-4.76)/.17))
            twist=(2.37*sin(2.76*t+2.37*u)+1.33*cos(4.38*t-.4*u))
            wave=(rear*pinch+.67*twist)*smooth(t,2.72,4.)*smooth(t,6.,5.)
            x+=wave*smooth(u,1.1,3.)*smooth(u,7.,5.)
            y+=wave*rear
            z+=.47*wave
            bias=1. if j==25 else 0.
            y-=.69*bias
            if j==cols:x=0.
            row.append((x,y,z,0.,wave*2.56+1.7*cos(.51*t)-9.1*bias))
        now=m.add(row)
        if prev:m.bridge(prev,now,mat)
        prev=now
        x,y,z,*_=row[25]
        seam.append((x+.17,y+.68,z))
    _piping(m,seam[5:-1],.29,'seam',False,4)
    # Rim eyelets, doubled drawcord and little metal cord stops.
    _piping(m,[(37.1+2.83*cos(a),-45.6+.89*cos(a),677.+2.72*sin(a))
               for a in [tau*j/12. for j in range(12)]],.71,'snap',True)
    _piping(m,[(37.,-44.,677.),(37.6,-48.4,675.),(38.9,-50.9,671.),
               (40.,-51.4,666.),(41.,-51.37,660.2),(43.1,-51.3,651.)],.83,'cord',False,6)
    _piping(m,[(41.65,-51.3,659.1),(42.3,-51.3,656.9),(43.32,-51.3,651.)],1.63,'keeper',False,7)
    _piping(m,[(43.21,-51.31,651.81),(43.47,-51.31,650.6)],1.67,'edge',False,7)
    from wenyu_shell import twill
    return twill(m.finish('hood'))
