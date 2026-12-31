"""Court uniform in the fitting sheet's two-millimetre coordinates.

The tank facing, undershirt, rolled cuffs and sleeves share their seam
vertices. The same is true for the inseam and the joined waist of the
shorts. The jersey label and embroidery are independent of these grids.
"""
from math import atan2, sin, cos, tau, pi, exp, sqrt
import lowpoly as lp
from binding import smooth
from tailoring import _Pattern
from limbs import _piping

DYES={
    'pine':'2C5B55','bottle':'1C3C3D','jade':'32695F','trim':'F6E7CD','gold':'CBBBA7',
    'tee':'F9F6F9','rib':'E8E6EC','purl':'BCB4BF','oat':'F9EDE3','chalk':'F9F5EE',
    'away':'33323D','hem':'292831','thread':'8D8490','stripe':'245649',
    'skin':'F7C49E','peach':'EB9973','toe':'FBFBF9','lace':'FFFEFA','yarn':'DDD9DD',
    'outer':'284E48','court':'224039','ball':'F99433','orange':'E36122','stitch':'6F3125',
    'tread':'273C39','air':'FFF5E8','mesh':'DDDBDE','cinder':'45404F',
}
RGB={key:tuple(int(col[i:i+2],16) for i in (0,2,4)) for key,col in DYES.items()}


def bell(t):
    return exp(-t*t)


def mix(a,b,t):
    return a+(b-a)*t


class Court(_Pattern):
    """One cut line combines XYZ with ease along an armhole and a tint."""
    def __init__(self,title):
        super().__init__('Linyue.'+title)
        self.ease=[]
        self.shade=[]

    def add(self,pts):
        xyz=[]
        for p in pts:
            xyz.append(tuple(p[:3]))
            self.ease.append(p[3] if len(p)>3 else 0.)
            self.shade.append(p[4] if len(p)>4 else 0.)
        return super().add(xyz)

    def bridge(self,a,b,mat,close=False):
        n=len(a)
        assert len(b)==n
        for j in range(n if close else n-1):
            self.face([a[j],a[(j+1)%n],b[(j+1)%n],b[j]],mat(j) if callable(mat) else mat)

    def finish(self,part,mirror=True,angle=68):
        if mirror:
            for j,(x,y,z) in enumerate(self.v):
                if abs(x)>=1.e-6:
                    self.ease.append(self.ease[j])
                    self.shade.append(self.shade[j])
            self.mirror()
        palette={'Lin.'+key:'#'+value for key,value in DYES.items()}
        self.m[:]=['Lin.'+key for key in self.m]
        ob=self.build(palette,angle=angle)
        ob['part']=part
        mesh=ob.data
        assert len(mesh.vertices)==len(self.ease)
        if any(self.ease):
            tag=mesh.attributes.new('Raglan',type='FLOAT',domain='POINT')
            tag.data.foreach_set('value',self.ease)
        tint=mesh.color_attributes.new(name='Tint',type='FLOAT_COLOR',domain='CORNER')
        dyes=[m.name[4:] for m in mesh.materials]
        cache={}
        for polygon in mesh.polygons:
            key=dyes[polygon.material_index]
            for i in polygon.loop_indices:
                j=mesh.loops[i].vertex_index
                pair=key,j
                if pair not in cache:
                    r,g,b=RGB[key]
                    t=self.shade[j]
                    f=(.55,1.,.82) if key=='skin' and t<0 else (1.,1.,1.)
                    cache[pair]=tuple(lp.linear(max(0.,min(1.,(c+h*t)/255.))) for c,h in zip((r,g,b),f))+(1.,)
                tint.data[i].color=cache[pair]
        return ob


N=20
NECK=8
HOLE=16


def lap(a):
    return (68.*sin(a),1.-44.4*cos(a),433.+3.4*sin(a)**2,0.,-9.)


def jersey(tape):
    m=Court('Pine practice jersey')
    # Front waist falls lower than the sides. Release three long, shallow
    # folds from the left and right armholes into a gathered lower rib.
    def waist(a,z,inset=0.):
        w,f,b=lp.table(tape['jersey'],z)
        s,c=sin(a),cos(a)
        h=z+3.4*s*s*smooth(z,498.,438.)
        phase=.11*sin(.04*z+2*a)
        seam=(.59*sin(11*a+phase*5)+.33*sin(17*a-.03*z)+.24*sin(7*a+.06*z))
        long=(1.87*bell((a-.86+.0024*(z-495))/.111)
             -2.94*bell((a-1.032+.0024*(z-495))/.107)
             +1.86*bell((a-1.23+.0019*(z-495))/.094))
        long*=bell((z-543.)/85.)
        v=z-452.-18.*s*s-5.*cos(a*3)
        crease=(2.28*bell((v-8.)/7.)-3.44*bell(v/5.)+1.84*bell((v+6.)/4.))*s**.91
        waddle=(1.08*seam+1.41*long+1.24*crease)*smooth(z,437.,450.)*smooth(z,597.,567.)
        amount=inset+waddle
        # Taper to the arm opening rather than hiding a cylinder in the tee.
        w-=(w-59.6)*s*s*smooth(z,554.,605.)
        mid=(f+b)*.5
        depth=.5*(b-f)+amount
        x=(w+amount)*s
        y=mid-depth*c+(1.-mid)*s**4*smooth(z,551.,605.)
        tint=5.4*waddle+2.*c-5.*s-8.*bell((z-445.)/4.)-12.*bell((z-581.)/18.)*s**9
        return x,y,h,0.,tint
    steps=[(432.,-.62,'bottle'),(432.86,.17,'pine'),(437.,.4,'pine'),
           (437.67,.36,'rib'),(439.2,.43,'pine'),(439.83,.42,'gold'),(441.,.49,'pine'),
           (442.42,-.36,'bottle')]+[(z,0.,'pine') for z in
           (445,448,451,454,457,460,464,468,473,478,483,489,498,508,520,534,548,558,566,573,580,587,593,599,605)]
    prev=m.add([lap(pi*j/(2*N)) for j in range(2*N+1)])
    for z,r,col in steps:
        row=m.add([waist(pi*j/(2*N),z,r) for j in range(2*N+1)])
        m.bridge(prev,row,col)
        prev=row
    base=prev
    # An armhole starts and ends on the sagittal meridian. Its front and
    # rear arcs ascend together, terminating on a continuous shoulder ridge.
    def armhole(front,t):
        s=1 if front else -1
        return 59.6+2.08*sin(pi*t)+2.3*t,1.-s*(29.8 if front else 27.5)*sqrt(max(0.,4.*t*(1.-t))),605.+76.*t

    def yoke(front,j,t):
        a=.5*pi*j/N
        side=sin(a)
        s=1 if front else -1
        if j==N:
            x,y,z=armhole(front,t)
        else:
            s=1 if front else -1
            u=min(1.,j/NECK)*pi/2
            c=cos(u)
            shoulder=max(0.,(j-NECK)/(N-NECK))
            x1=38.9*sin(u)+23.*shoulder
            y1=1.-s*(39.5 if front else 30.5)*c
            z1=689.-(31. if front else 8.1)*c**1.49-8.*shoulder
            z=mix(605.,z1,t)
            xedge,yedge,_=armhole(front,t)
            x=side*mix(59.6,xedge,t)
            x=mix(x,x1,t**1.75)
            w,f,b=lp.table(tape['jersey'],z)
            mid=(f+b)*.5
            h0=(mid-.5*(b-f)*cos(a)*s+(1.-mid)*side**4)
            y=mix(h0,y1,t**2.29)+(yedge-1.)*side**4
            # Keep the side seam tangent to the undershirt. The patch on the
            # chest sits away from the oblique fold below the armhole.
            r=(2.21*bell((a-1.+.22*t)/.132)-1.34*bell((a-.8+.18*t)/.1))*sin(pi*t)
            y-=s*r
        if t==1. and j>=NECK:
            z=689.-8.*(j-NECK)/(N-NECK)
            y=1.
            x=38.9+23.*(j-NECK)/(N-NECK)
        # Shared shoulder fabric travels a little with the clavicle.
        carrier=smooth(j,N-8.,N)*(.10+.105*t)*smooth(t,0.,.22)
        shade=6.5*sin(7*a+t*4.)*sin(pi*t)-15.*side**9*(1.-t)-5.*t**3+mix(2.*cos(a)*s-4.*side if j!=N else -4.,0.,t)
        return x,y,z,carrier,shade

    def facing(j):
        if j==N-4:return 'gold'
        if j>=N-3:return 'trim'
        return 'pine'
    caps=[]
    shoulder=None
    for front in (True,False):
        prev=(base if front else base[::-1])[:N+1]
        rim=[prev[-1]]
        for v in range(1,HOLE+1):
            t=.5-.5*cos(pi*v/HOLE)
            row=[yoke(front,j,t) for j in range(N+1)]
            if v==HOLE and not front:
                now=m.add(row[:NECK])+shoulder[NECK:]
            else:
                now=m.add(row)
            m.bridge(prev,now,lambda j:facing(j) if v>=3 else 'pine')
            rim.append(now[-1])
            prev=now
        if front:shoulder=prev
        caps.append((rim,prev))
    # Cream braid joins a white crew neck, then the neck skin. Follow the
    # neckline rather than putting flat rings through the shoulders.
    prev=caps[0][1][:NECK+1]+caps[1][1][:NECK][::-1]
    def neck(j,w,f,b,z,h,k,shade):
        a=j*pi/(2*NECK)
        s,c=sin(a),cos(a)
        front=c>0
        q=z-(h if front else k)*abs(c)**1.49
        radial=smooth(w,28.,20.)*bell((z-696.)/5.)
        tendon=1.1*radial*bell((a-.6)/.19)
        return (w+tendon)*s,1.-((f if front else b)+tendon)*c,q,-1.,shade
    for w,f,b,z,h,k,col,d in [
        (38.1,39.36,30.36,689.7,31.,8.1,'gold',-7.),
        (37.4,39.03,30.15,690.2,30.8,8.0,'trim',5.),
        (31.3,35.74,28.76,692.3,26.,6.7,'trim',1.),
        (30.7,35.43,28.55,692.5,25.4,6.6,'gold',2.),
        (30.2,34.51,28.26,691.62,25.,6.6,'oat',-12.),
        (27.8,32.71,26.7,692.5,20.1,5.4,'tee',-7.),
        (27.3,32.19,26.39,692.91,19.8,5.2,'purl',-1.),
        (25.6,30.17,25.14,693.6,17.3,4.3,'rib',1.),
        (24.8,29.17,24.67,693.7,17.,4.,'tee',2.),
        (24.3,28.6,24.26,693.31,17.,4.,'rib',-12.),
        (23.1,27.1,23.4,693.2,16.,3.9,'skin',-14.),
        (21.9,25.31,22.3,694.7,12.,3.,'skin',-3.),
        (20.7,23.05,21.2,698.,7.,2.,'skin',-4.),
        (20.1,22.1,20.4,702.,4.,1.,'skin',-15.),
        (19.8,21.76,19.6,707.,1.,0.,'skin',-23.),
        (19.4,21.56,19.,714.,0.,0.,'skin',-27.),
        (19.5,21.3,18.8,720.,0.,0.,'skin',-24.),
        (20.4,21.2,18.5,732.,0.,0.,'skin',-28.),
        (19.3,20.5,18.,744.,0.,0.,'skin',-31.)]:
        row=m.add([neck(j,w,f,b,z,h,k,d) for j in range(2*NECK+1)])
        m.bridge(prev,row,col)
        prev=row

    # The cap tilts gradually into the hanging sleeve. Its lower inner
    # edge must clear the rib cage even when the forearm is rolled over.
    prev=caps[0][0]+caps[1][0][1:-1][::-1]
    for x,y,z,w,d,k,u,col,shade in [
        (66.7,1.1,635.5,5.4,30.61,45.45,.265,'tee',-16.),
        (71.,1.42,634.8,9.62,30.83,45.2,.35,'tee',-8.),
        (75.,1.8,633.7,14.03,30.2,44.7,.47,'tee',-3.),
        (78.6,2.1,631.5,17.7,29.4,43.2,.56,'tee',-.4),
        (81.6,2.56,628.6,20.4,28.65,41.2,.65,'tee',1.),
        (83.2,2.95,623.7,21.6,28.06,37.7,.73,'tee',1.),
        (84.3,3.3,618.4,22.1,27.63,33.8,.81,'tee',.7),
        (85.6,3.7,609.4,22.8,27.31,26.6,.88,'tee',.4),
        (86.9,3.9,598.6,23.2,27.56,18.,.93,'tee',.2),
        (88.3,4.,588.9,23.8,28.61,11.,.97,'tee',.1),
        (88.9,4.,582.8,24.2,29.4,7.3,1.,'tee',-.2),
        (89.08,4.,581.16,24.34,29.52,6.93,1.,'tee',-4.),
        (89.14,4.,580.38,24.53,29.7,6.74,1.,'purl',-.2),
        (89.24,4.,579.49,24.55,29.74,6.53,1.,'tee',.4),
        (89.68,4.,574.25,25.18,30.19,5.38,1.,'rib',-1.),
        (89.79,4.,573.1,25.24,30.32,5.16,1.,'tee',-.5),
        (89.79,4.,572.8,24.19,29.26,5.16,1.,'rib',-11.),
        (89.68,4.,575.6,23.91,28.98,5.69,1.,'purl',-19.)]:
        row=[]
        for j in range(2*HOLE):
            a=j*pi/HOLE
            c,s=cos(a),sin(a)
            phase=.38*u-.14
            pleat=(1.89*bell((a-2.14+phase)/.244)-1.45*bell((a-1.89+phase)/.217)
                  +1.6*bell((a-4.11-phase)/.243)-1.8*bell((a-4.31-phase)/.213))
            wrinkle=(.85*sin(5*a+.2)+.66*sin(9*a+2*u)+1.28*pleat)*sin(pi*u)
            x0=x-(w+wrinkle)*c
            if u<1.:x0+=max(0.,c)**2*(59.6+7.16*u-x+w)
            else:x0+=2.2*max(0.,c)**2
            boost=13.6*(1.-smooth(u,.38,1.))**.8
            h=z-k*c+.5*boost*(1.+c)
            h-=2.08*smooth(x0,65.,98.)*smooth(z,615.,642.)
            h+=(8.45+5.6*max(0.,s)**2)*smooth(h,627.,572.)
            carrier=u
            if u<1.:
                under=u**1.48
                medial=max(0.,c)**2.
                h=mix(h,605.-19.65*u**1.3,medial)
                carrier=mix(u,under,max(0.,c)**1.24)
            row.append((x0,y-(d+wrinkle)*s,h,carrier,
                        shade+6.8*wrinkle-23.*max(0.,c)**3-4.*c))
        now=m.add(row)
        m.bridge(prev,now,col,True)
        prev=now
    ob=m.finish('jersey')
    # Keep the tiny alternating knit inside a dedicated 82-pixel strip of
    # the same atlas used for the complexion. Other pieces retain white UVs.
    mesh=ob.data
    uv=mesh.uv_layers[0].data
    def field(x,y,z):
        t=smooth(z,593.,651.)*smooth(abs(x),31.,48.)
        a=atan2(x,-y)
        sign=1. if x>=0 else -1.
        u=mix(135.*a,sign*(94.+1.86*(abs(x)-38.)),t)
        return u,1.84*(z-.141*t*abs(y))
    for face in mesh.polygons:
        dye=mesh.materials[face.material_index].name
        x,y,z=face.center/lp.SCALE
        u0,v0=field(x,y,z)
        shift=round(u0/356.)*356.
        vertical=round(v0/42.)*42.
        for li in face.loop_indices:
            if dye=='Lin.pine':
                px,py,pz=mesh.vertices[mesh.loops[li].vertex_index].co/lp.SCALE
                a,b=field(px,py,pz)
                if px==0. and py>0. and x<0.:a=-135.*pi
                u=264.+a-shift
                v=983.-(b-vertical)
                assert 38.<u<496. and 942.<v<1024.,(u,v)
            else:u,v=19.,983.
            uv[li].uv=u/1024.,1.-v/1024.
    ob['paint']=True
    return ob


def shorts(tape):
    m=Court('Varsity shorts')
    extra=16
    n=2*N+extra
    angles=[tau*(j-extra/2)/n for j in range(n)]
    # Slightly flared hem. The panels are cloth, including their stripes,
    # with no independent ribbons to shear through a raised knee.
    def leg(a,z,r=0.):
        w,f,b=lp.table(tape['shorts'],z)
        s,c=sin(a),cos(a)
        inside=6.57+2.15*smooth(z,363.,296.)
        v=z-339.-22.*s+4.*c
        crease=(1.23*bell((v-6.)/7.)-1.16*bell(v/7.))*max(0.,-.63*s+.37*c)**2
        fold=sin(5.*a+.37+z*.006)+.52*sin(9.*a-z*.021)+.23*sin(13.*a-z*.05)
        amount=(1.27*fold+.8*crease)*smooth(z,302.,355.)+r
        h=z+(2.74*s+4.17*max(0.,-c)**2+1.1*sin(3*a+.15))*smooth(z,348.,308.)
        return (.5*(w+inside)+(.5*(w-inside)+amount)*s,
                mix(f,b,.5-.5*c)-amount*c,h,0.,4.7*fold-9.*max(0.,-s)**3)

    def dye(j,edge=False):
        stripe=abs(j-N+.5)
        return ('stripe' if stripe<=1.6 else 'chalk' if stripe<=3.6
                else 'hem' if edge else 'away')
    waist=m.add([lap(pi*j/(2*N)) for j in range(2*N+1)])
    for z in (428.,420.,412.,406.):
        w,f,b=lp.table(tape['shorts'],z)
        row=[]
        for j in range(2*N+1):
            a=pi*j/(2*N)
            s,c=sin(a),cos(a)
            v=(.72*sin(11*a+z*.03)+.74*cos(9*a-z*.02))*(1.-s**6)
            row.append(((w+v)*s,mix(f,b,.5-.5*c)-v*c,z,0.,-9.*smooth(z,407.,428.)+3.*v))
        now=m.add(row)
        m.bridge(waist,now,dye)
        waist=now
    prev=waist+m.add([(0.,1.+48.*cos(pi*j/extra),406.-31.*sin(pi*j/extra),0.,-11.)
                      for j in range(1,extra)])
    upper=[m.v[i]+(0.,m.shade[i]) for i in prev]
    for k in range(1,10):
        row=[]
        for j,(x,y,z,_,tint) in enumerate(upper):
            a=angles[j]
            u,v,h,_,d=leg(a,359.)
            under=sin(pi*(j-2*N)/extra) if j>2*N else 0.
            t=k/9
            blend=under*t+(1.-under)*smooth(t,0.,1.)
            roll=1.67*sin(t*pi)**2
            row.append((mix(x,u,blend)+roll*max(0.,sin(a))**3,
                        mix(y,v,blend)-roll*cos(a)**3,
                        mix(z,h,t+under*(1.-cos(pi*t/2)-t)),0.,mix(tint,d,t)))
        now=m.add(row)
        m.bridge(prev,now,dye,True)
        prev=now
    for z,r,col in [(350.,0.,None),(340.,0.,None),(329.,0.,None),(318.,0.,None),(310.,0.,None),
                    (306.,0.,None),(305.,.28,None),(304.34,.49,'thread'),(303.2,.47,None),
                    (302.55,.41,'thread'),(298.,.24,None),(296.6,.17,None),(296.,-.71,'hem'),
                    (296.5,-1.54,'hem'),(299.5,-1.71,'hem')]:
        now=m.add([leg(a,z,r) for a in angles])
        m.bridge(prev,now,lambda j:col or dye(j,z<306),True)
        prev=now
    # The dark compression lining closes the view up a raised leg. Its
    # return and cuff travel together, including the bent-knee release.
    for z,r in ((308.,-2.10),(318.,-2.65),(337.,-3.62)):
        now=m.add([leg(a,z,r) for a in angles])
        m.bridge(prev,now,'hem',True)
        prev=now
    m.ladder(prev,'hem')
    return m.finish('shorts')


def badge(shirt):
    """Project the leather ball and its embroidered ribs onto this jersey."""
    from mathutils.bvhtree import BVHTree
    mesh=shirt.data
    mesh.calc_loop_triangles()
    shell=BVHTree.FromPolygons([v.co/lp.SCALE for v in mesh.vertices],
                               [t.vertices[:] for t in mesh.loop_triangles],all_triangles=True)
    m=Court('Basketball emblem')
    def patch(u,v,d):
        x=35.3+1.029*u
        z=632.6+v
        hit=shell.ray_cast((x,-84.,z),(0.,1.,0.))[0]
        return x,hit.y-d,z
    for r,h,col in [(10.57,.62,None),(10.51,.89,'stitch'),(10.14,1.16,'orange'),
                    (9.78,1.18,'stitch'),(7.,1.34,'ball'),(4.,1.44,'ball'),(1.4,1.5,'ball')]:
        ring=[]
        for j in range(36):
            a=tau*j/36
            ring.append((*patch(r*cos(a),r*sin(a),h),0.,(sin(a)-.4*cos(a))*r*.68))
        now=m.add(ring)
        if col:m.bridge(prev,now,col,True)
        prev=now
    m.ladder(prev,'ball')
    def seam(angle,s):
        nodes=[]
        for i in range(19):
            v=(i-9)*(1.084 if s==0 else .678)
            u=0. if s==0 else s*(4.64+.074*v*v)
            c,k=cos(angle),sin(angle)
            nodes.append(patch(u*c-v*k,v*c+u*k,1.61-.004*(u*u+v*v)))
        _piping(m,nodes,.38 if not s else .336,'stitch',False,5)
    for a in (.29,pi/2+.29):seam(a,0)
    for s in (-1,1):seam(.29,s)
    return m.finish('emblem',mirror=False,angle=99)


def wristwatch():
    m=Court('Chrono wrist watch')
    rows=[]
    for z,d in ((394.4,.45),(393.9,1.17),(394.4,2.36),(396.4,2.61),
                (398.1,2.41),(404.2,2.64),(405.4,2.68),(407.2,2.37),
                (407.4,1.53),(407.,.73),(398.4,.46)):
        a=11.51+d+.064*(z-397.)
        b=14.65+d+.067*(z-397.)
        rows.append(lp.oval(28,77.28-a,77.28+a,-b,b,z,2.15))
    ring=m.grid(rows,lambda i,j:'cinder' if i in (2,6) else 'hem')
    m.bridge(ring[-1],ring[0],'hem',True)
    def dial(d,u,v):
        return 77.28+.973*d+.231*u,-.231*d+.973*u,400.6+v
    rings=[]
    for d,r in [(12.34,9.82),(13.28,11.95),(15.61,12.08),(16.2,11.5),
                (16.65,10.66),(16.65,9.85),(16.4,9.37),(16.51,8.24),(16.73,7.93)]:
        rings.append([dial(d,r*sin(tau*i/36),r*cos(tau*i/36)) for i in range(36)])
    def trim(i,j):
        if i==4 and j in (3,10,14,21,25,32):return 'thread'
        return ['hem','away','cinder','away','hem','cinder','hem','cinder'][i]
    rows=m.grid(rings,trim)
    m.ladder(rows[0],'hem')
    m.ladder(rows[-1],'tread')
    for i in range(12):
        a=i*tau/12
        t=6.46 if i%3==0 else 7.01
        _piping(m,[dial(16.85,k*sin(a),k*cos(a)) for k in (t,7.8)],
                .368 if i%3==0 else .225,'ball' if not i else 'gold' if i%3 else 'toe',False,4)
    for a,r,c,w in ((.74,6.1,'toe',.32),(4.81,4.51,'toe',.39),(2.71,7.3,'ball',.17)):
        _piping(m,[dial(17.14,k*sin(a),k*cos(a)) for k in (-.66,r)],w,c,False,5)
    return m.finish('watch',mirror=False)
