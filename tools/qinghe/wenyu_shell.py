"""A sewn ripstop shell. Draw seams, folds and zippers in the paper
coordinates used by the upper-arm skin and the hip carriers."""
from math import sin,cos,pi,tau,sqrt,asin,atan2
from mathutils import Vector
import lowpoly as lp
from binding import smooth
from limbs import _piping
from linyue_kit import Court, mix, bell

DYES={
    'red':'BC5B28','orange':'EF8B35','sun':'F7A147','out':'E47A2B','shadow':'A75027',
    'tile':'514C58','peak':'413D48','tape':'33303B','coat':'625966','seam':'756A6D',
    'tee':'524F57','rib':'433F46','skin':'F3BA92','warm':'C27553','wrist':'D98038',
    'strap':'2C2B35','teeth':'645F63','edge':'938B86','snap':'817368','glow':'D2AE77',
    'yarn':'E5AD76','zip':'383338','cord':'2A2732','keeper':'52474D','catch':'B8B1A0',
    'char':'514B49','cargo':'574F4C','stitch':'716766','crease':'393538','grey':'776A65',
    'moss':'625954','welt':'373337','rope':'403537','loop':'5C473B','lace':'48342B',
    'sand':'DAB383','toe':'3D3638','heel':'4E4747','nubuck':'B89066','eyelet':'806551',
    'foam':'DDC3A4','light':'EFD6AE','earth':'98744F','tread':'302D32','lug':'494246',
}
RGB={k:tuple(int(code[i:i+2],16) for i in (0,2,4)) for k,code in DYES.items()}


class Cut(Court):
    def __init__(self,label):
        super().__init__(label)
        self.name='Wenyu.'+label

    def finish(self,part,mirror=True,angle=68):
        if mirror:
            n=self.paired[0] if self.paired else len(self.v)
            for j,(x,y,z) in enumerate(self.v[:n]):
                if abs(x)>=1.e-6:
                    self.ease.append(self.ease[j])
                    self.shade.append(self.shade[j])
            self.mirror()
        palette={'Wen.'+k:'#'+v for k,v in DYES.items()}
        self.m[:]=['Wen.'+key for key in self.m]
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
        for poly in mesh.polygons:
            key=dyes[poly.material_index]
            for i in poly.loop_indices:
                j=mesh.loops[i].vertex_index
                pair=key,j
                if pair not in cache:
                    col=RGB[key]
                    t=self.shade[j]
                    ramp=(.68,1.,.78) if key=='skin' and t<0 else (1.,.92,.8)
                    cache[pair]=tuple(lp.linear(max(0.,min(1.,(c+v*t)/255.))) for c,v in zip(col,ramp))+(1.,)
                tint.data[i].color=cache[pair]
        return ob


def twill(obj):
    """One repeat fits inside unused rows at the bottom of the 1024 atlas."""
    mesh=obj.data
    uv=mesh.uv_layers[0].data
    mat=[d.name[4:] for d in mesh.materials]
    woven={'tile','peak','orange','red','sun','out','coat','wrist'}
    def coord(x,y,z):
        return 1.53*x+1.21*y,1.44*z+.32*y
    for poly in mesh.polygons:
        dye=mat[poly.material_index]
        a,b=coord(*(poly.center/lp.SCALE))
        su=round(a/348.)*348.
        sv=round(b/36.)*36.
        for li in poly.loop_indices:
            if dye in woven:
                c,d=coord(*(mesh.vertices[mesh.loops[li].vertex_index].co/lp.SCALE))
                u,v=264.+c-su,983.-d+sv
                assert 40.<u<496. and 941.9<v<1024.,(dye,u,v)
            else:u,v=19.,983.
            uv[li].uv=u/1024.,1.-v/1024.
    return obj


N=24
NECK=11
HOLE=16


def theta(j):
    if j<=4:return [0.,.0112,.0264,.0418,.0591][j]
    return mix(.0591,pi/2.,(j-4.)/(N-4.)) if j<=N else pi/2.+pi*.5*(j-N)/N


def lap(j):
    a=theta(j)
    return 68.*sin(a),1.-44.4*cos(a),442.+2.95*sin(a)**2,0.,-14.


def neckline(j):
    """Raglan collar. The opening is steep on the chest, shallow at the nape."""
    if j<=NECK:
        t=max(0.,(j-3.)/(NECK-3.))
        x=2.76*(j/3.) if j<3 else 2.76+36.14*sin(pi*t*.5)
        return x,1.-54.*cos(t*pi*.5),643.+46.*sin(pi*t*.5)**.75
    u=(j-NECK)/NECK*pi*.5
    return 38.9*cos(u),1.+34.*sin(u),689.-7.*sin(u)**1.42


def collar(m,prev):
    # The zipper opens into two folded storm flaps and a charcoal tee.
    def flap(j,w,height,r):
        a=j*pi/(2*NECK)
        x,y,z=neckline(j)
        front=smooth(j,NECK+1.,3.)
        spread=smooth(j,0.,3.)*smooth(j,NECK+3.,6.)
        curve=sin(j*pi/NECK)**2
        v=height*(.38+.62*smooth(j,0.,7.))
        x+=w*(sin(a)+.81*spread)*r+.37*curve
        y+=w*(-cos(a)+.14*front*curve)*r
        h=z+v+r*1.11*sin(a*7.)
        return x,y,h,0.,-8.*curve-2.*cos(4.*a)
    for height,w,r,col in [(1.7,.74,1.,'red'),(4.3,1.,1.,'out'),(8.,1.37,1.,'sun'),
                           (14.,2.53,1.,'orange'),(20.,3.92,1.,'orange'),
                           (23.,4.46,1.,'red'),(23.96,4.13,1.,'sun'),(23.24,2.92,1.,'orange'),
                           (17.,1.24,1.,'out'),(11.,-.6,1.,'sun'),(5.,-1.8,1.,'red')]:
        row=m.add([flap(j,w,height,r) for j in range(2*NECK+1)])
        def panel(j):
            if j<1:return 'zip'
            if j<2:return 'teeth'
            if j<3:return 'tape'
            return col
        m.bridge(prev,row,panel)
        prev=row
    def throat(j,w,f,b,h,drop,c,shade):
        a=pi*j/(2*NECK)
        s,k=sin(a),cos(a)
        tilt=abs(k)**1.37
        tendon=.78*bell((a-.72)/.14)*bell((h-700.)/12.)
        return (w+tendon)*s,1.-((f if k>0 else b)+tendon)*k,h-(drop if k>0 else 5.4)*tilt,c,shade
    for w,f,b,h,drop,col,v in [(35.3,45.,30.62,693.,36.,'rib',-6.),(31.2,35.4,29.,693.,21.,'tee',2.),
            (29.5,31.7,27.,693.6,16.8,'seam',.3),(27.3,29.35,25.7,694.,14.,'rib',0.),
            (26.,27.3,24.6,694.3,13.,'tee',2.),(24.,26.,23.6,694.,12.,'rib',-14.),
            (22.3,24.3,22.,694.,11.,'skin',-17.),(21.9,23.3,21.7,697.,9.,'skin',-6.),
            (21.73,22.86,21.1,703.,4.,'skin',-12.),(21.5,22.6,20.7,711.,1.,'skin',-17.),
            (21.,22.3,20.6,719.,0.,'skin',-22.),(21.,22.3,20.3,732.,0.,'skin',-27.),
            (19.8,21.,19.8,746.,0.,'skin',-30.),(18.,19.7,19.,752.,0.,'skin',-32.)]:
        row=m.add([throat(j,w,f,b,h,drop,-1.,v) for j in range(2*NECK+1)])
        m.bridge(prev,row,col)
        prev=row


def shell(tape):
    m=Cut('Ridgeline shell and sleeves')
    def point(j,z,k=0.):
        a=theta(j)
        s,c=sin(a),cos(a)
        w,f,b=lp.table(tape['shell'],z)
        travel=smooth(z,448.,464.)*smooth(z,601.,564.)
        # A long bias crease, two pleats from the arm hole and short folds
        # where the elastic gathers the hem.
        d=a-1.05+.0022*(z-515.)
        valley=(1.56*bell((d+.22)/.118)-2.12*bell((d+.11)/.093)
                +1.24*bell((d-.08)/.086))*bell((z-557.)/73.)
        v=z-469.-19.*s*s+4.*cos(5.*a)
        folds=(1.93*bell((v+6.)/5.6)-3.36*bell(v/5.1)+1.98*bell((v-7.)/6.3))*s**1.1
        ripple=1.38*sin(11*a-.018*z)+.87*sin(8*a+.04*z)+.6*sin(17*a+z*.051)
        wave=(ripple+valley+folds)*travel*smooth(j,2.,7.)*(1.-.34*s**11)
        w-=(w-59.6)*smooth(z,546.,605.)
        w-=2.65*bell((z-529.)/53.)*s**4*smooth(z,605.,574.)
        mid=.5*(b+f)
        x=(w+wave+k)*s
        y=mid-(.5*(b-f)+k+wave)*c+(1.-mid)*s**4*smooth(z,551.,605.)
        y-=[.92,1.27,.88,.071,.13][j] if j<=4 else 0.
        h=z+2.95*s*s*smooth(z,507.,448.)
        tint=5.8*wave+2.*c-5.*s-7.*bell((z-455.)/4.)-10.*bell((z-577.)/18.)*s**9
        return x,y,h,-3.-c,tint
    prev=m.add([lap(j) for j in range(2*N+1)])
    levels=[(443.,-.74,'shadow'),(444.1,.1,'out'),(445.,.59,'sun'),(446.,.72,'out'),
            (453.,.82,'orange'),(454.,.58,'red'),(455.,-.37,'out'),(456.,.77,'sun')]
    levels+=[(z,0.,'orange') for z in (458.,460.,463.,466.,470.,474.,478.,483.,489.,496.,503.,511.,519.,526.,534.,542.,549.,556.,564.,572.,579.,586.,593.,599.,605.)]
    def front(j,col):
        if j<4:return ('teeth','zip','tape','out')[j]
        return col
    for z,r,col in levels:
        row=m.add([point(j,z,r) for j in range(2*N+1)])
        m.bridge(prev,row,lambda j:front(j,col))
        prev=row
    base=prev
    def armhole(sign,t):
        return 59.6+2.08*sin(pi*t)+2.3*t,1.-sign*(29.8 if sign>0 else 27.5)*sqrt(max(0.,4.*t*(1.-t))),605.+76.*t
    def yoke(sign,j,t):
        i=j if sign>0 else 2*N-j
        a=theta(i)
        ss=sin(a)
        if j==N:
            x,y,z=armhole(sign,t)
        else:
            shoulder=max(0.,(j-NECK)/(N-NECK))
            n=j if sign>0 else 2*NECK-j
            x1,y1,z1=neckline(n) if j<=NECK else (38.9+23.*shoulder,1.,689.-8.*shoulder)
            z=mix(605.,z1,t)
            xedge,yedge,_=armhole(sign,t)
            x=mix(ss*mix(59.6,xedge,t),x1,t**1.75)
            w,f,b=lp.table(tape['shell'],z)
            mid=(f+b)*.5
            y0=mid-.5*(b-f)*cos(a)+(1.-mid)*ss**4
            if i<=4:y0-=(.92,1.27,.88,.071,.13)[i]
            y=mix(y0,y1,t**2.29)+(yedge-1.)*ss**4
            if sign>0:
                crease=(1.77*bell((a-.88+.22*t)/.144)-1.67*bell((a-.75+.18*t)/.13))*sin(pi*t)
                y-=crease
        bias=smooth(j,N-8.,N)*(.10+.105*t)*smooth(t,0.,.22)
        shade=4.2*sin(7*a+t*4.)*sin(pi*t)-13.*ss**9*(1.-t)-5.*t**3
        return x,y,z,bias,shade
    rims=[];shoulder=None
    for sign in (1,-1):
        prev=(base if sign>0 else base[::-1])[:N+1]
        rim=[prev[-1]]
        for v in range(1,HOLE+1):
            u=v/HOLE
            t=.5-.5*cos(pi*u)
            points=[]
            for j in range(N+1):
                bend=.074*sin(pi*j/N)*sin(pi*t)
                points.append(yoke(sign,j,t+bend))
            if v==HOLE and sign<0:now=m.add(points[:NECK])+shoulder[NECK:]
            else:now=m.add(points)
            def block(j):
                if sign>0 and j<=3:return front(j,'orange')
                if v==9:return 'peak'
                return 'tile' if v>9 else 'orange'
            m.bridge(prev,now,block)
            prev=now
            rim.append(now[-1])
        if sign>0:shoulder=prev
        rims.append(rim)
    collar(m,shoulder[:NECK+1]+prev[:NECK][::-1])
    sleeve(m,tape,rims[0]+rims[1][1:-1][::-1])
    return twill(m.finish('shell'))


# Sparse gusset weights after draping both sides at handlebar height.
# (sleeve ring, stitch) -> (cap, upper arm, forearm) in UNORM8.
# The remaining share follows the chest.
GUSSET={
    (0,0):(39,3,0),(0,1):(38,3,0),(0,2):(35,6,0),
    (0,3):(35,4,0),(0,29):(51,3,0),(0,30):(48,4,1),
    (0,31):(42,5,0),
    (1,1):(58,5,0),(1,2):(56,8,0),(1,3):(56,7,0),
    (1,28):(76,4,0),(1,30):(69,10,1),(1,31):(65,9,0),
    (2,0):(92,12,0),(2,1):(89,10,0),(2,28):(100,12,0),
    (2,29):(98,15,0),(2,30):(96,19,0),(2,31):(94,16,0),
    (3,1):(109,20,0),(3,2):(108,21,1),(3,28):(113,20,0),
    (3,30):(112,28,0),
    (4,28):(124,34,0),(4,29):(124,39,0),(4,30):(125,39,1),
    (4,31):(125,35,1),
    (5,28):(133,49,0),(5,29):(131,53,1),(5,30):(130,53,2),
    (6,29):(129,73,2),
    (7,29):(117,100,6),
}


def sleeve(m,tape,prev):
    # The open armhole changes to an oval section down the upper sleeve.
    cut=[(66.7,1.1,635.5,5.4,30.61,45.45,.265),
         (71.,1.42,634.8,9.62,30.83,45.2,.35),
         (75.,1.8,633.7,14.03,30.2,44.7,.47),
         (78.6,2.1,631.5,17.7,29.4,43.2,.56),
         (81.6,2.56,628.6,20.4,28.65,41.2,.65),
         (83.2,2.95,623.7,21.6,28.06,37.7,.73),
         (84.3,3.3,618.4,22.1,27.63,33.8,.81),
         (85.6,3.7,609.4,22.8,27.31,26.6,.88),
         (86.9,3.9,598.6,23.2,27.56,18.,.93),
         (88.3,4.,588.9,23.8,28.61,11.,.97),
         (88.9,4.,582.8,24.2,29.4,7.3,1.)]
    for i,(x,y,z,w,d,k,u) in enumerate(cut):
        row=[]
        for j in range(2*HOLE):
            a=j*pi/HOLE
            c,s=cos(a),sin(a)
            ripple=(1.27*sin(5.*a+.27)+.51*sin(9.*a+2.*u))*sin(pi*u)
            X=x-(w+ripple)*c
            if u<1.:X+=max(0.,c)**2*(59.6+7.16*u-x+w+.38*sin(pi*u))
            else:X+=2.2*max(0.,c)**2
            lift=13.6*(1.-smooth(u,.38,1.))**.8
            h=z-k*c+.5*lift*(1.+c)
            h-=5.23*smooth(X,61.,101.)*smooth(h,633.,668.)
            h+=8.45*smooth(h,627.,572.)
            carrier=u
            if u<1.:
                h=mix(h,605.-19.65*u**1.3,max(0.,c)**2)
                carrier=mix(u,u**1.48,max(0.,c)**1.24)
                # Release the forward fold slightly on the inside elbow,
                # and the opposing fold on the back of the arm hole.
                carrier+=.36*u*(1.-u)*(u-.57)*max(0.,c)**2.5
            if (i,j) in GUSSET:carrier=2+i*2*HOLE+j
            row.append((X,y-(d+ripple)*s,h,carrier,4.4*ripple-19.*max(0.,c)**3))
        now=m.add(row)
        m.bridge(prev,now,lambda j:'tile' if min(j,2*HOLE-1-j)>=7 else 'orange',True)
        prev=now
    # Accordion folds contract over the elbow. Offset their phase along
    # the bias so the front and rear silhouettes do not flare together.
    levels=[(z,0.,'orange') for z in (580.,574.,568.,563.,558.,553.,549.,545.,541.,537.,533.,529.,
            525.,521.,517.,512.,507.,502.,497.,493.,489.,485.,481.,477.,473.,470.,467.,464.,461.,458.)]
    levels.extend([(456.,-.91,'red'),(455.,.58,'sun'),(454.,.81,'out'),(452.,.74,'orange'),
                   (450.,.86,'orange'),(444.,.97,'orange'),(441.,.43,'wrist'),(440.2,.42,'red'),
                   (439.,-.12,'out'),(439.,-1.16,'shadow'),(441.,-1.32,'tape')])
    for z,r,col in levels:
        x,y,w,d=lp.table(tape['sleeve'],z)
        row=[]
        for j in range(2*HOLE):
            a=j*pi/HOLE
            c,s=cos(a),sin(a)
            phase=z-502.+9.*s-4.*c
            v=phase+10.*cos(a*2.)
            release=smooth(z,461.,476.)*smooth(z,568.,545.)
            folds=(1.34*sin(.17*phase+2.*sin(3*a))-.86*cos(v*.33)
                   +1.76*bell((v-8.)/5.)-1.91*bell((v-2.)/3.7)
                   +1.15*sin(5.*a+z*.034))*release
            folds+=1.67*sin(.16*z+2.1*a)*smooth(z,456.,465.)*smooth(z,494.,479.)
            folds+=smooth(z,461.,457.)*.34*cos(a*16.)
            k=r+folds*.71*(1.-.67*max(0.,c)**2)
            h=z-7.3*c*smooth(z,561.,581.)+1.31*c*smooth(z,501.,448.)+6.65*smooth(z,483.,439.)
            X=x-(w+k)*c
            gap=71.6+3.*smooth(z,523.,466.)-4.6*smooth(z,553.,581.)
            X+=max(0.,gap-X)*.85
            row.append((X,y-(d+k)*s,h,1.02,6.4*folds-15.*max(0.,c)**3-4.*c))
        now=m.add(row)
        def face(j):
            if z>=574.:return 'tile' if 7<=j<25 else col
            if z>=568.:return 'peak' if 7<=j<25 else col
            if 443.<z<=450. and 12<=j<=21:return 'strap'
            return col
        m.bridge(prev,now,face,True)
        prev=now
