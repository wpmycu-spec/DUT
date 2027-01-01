"""Fitted eyelids, swept brows, oral aperture and glasses over the Atelier eye rings."""
from math import cos, sin, pi, tau, sqrt, exp, radians
from mathutils import Vector
import lowpoly as lp
from face import Head, piece
from limbs import _piping, _loft
from cast import headpoint, facepoint
import meridians


def ball(m,p,size,mat,n=12):
    x,y,z=p
    a,b,c=size
    rings=[lp.oval(n,x-a*sin(t),x+a*sin(t),y-b*sin(t),y+b*sin(t),z+c*cos(t))
           for t in [j*pi/7 for j in range(1,7)]]
    rows=m.grid(rings,mat)
    m.tip(rows[0],(x,y,z+c),mat)
    m.tip(rows[-1],(x,y,z-c),mat)


def contour(m,line,widths,mat,depth=.28):
    loops=[]
    for i,((x,y,z),w) in enumerate(zip(line,widths)):
        a=line[max(0,i-1)]
        b=line[min(i+1,len(line)-1)]
        dx,dz=b[0]-a[0],b[2]-a[2]
        l=max(.0001,sqrt(dx*dx+dz*dz))
        loops.append([(x-dz*w*p/l,y+d*depth,z+dx*w*p/l)
                     for p,d in ((1,0),(0,-1),(-1,0),(0,1))])
    g=m.grid(loops,mat)
    m.ladder(g[0],mat)
    m.ladder(g[-1],mat)


class Portrait(Head):
    def __init__(self,plan,info):
        super().__init__(plan)
        self.info=info
        self.key=plan['key']
        self.palette=dict(lash='#2F1F25',line='#5B3030',brow='#'+info.hair,shadow='#D98D7C',
             rose='#A54240',smile='#763336',coral='#ED837B',enamel='#FFF9EE',
             earSkin='#'+info.skin,inner='#E0826F',warm='#F6A496',stud='#211C2A',
             rim='#CB9663' if info.glasses=='gold' else '#3C343A',glint='#FFEDD3')
        if self.key=='shirt':
            self.palette.update(rim='#704036',glint='#FFDC95',inner='#BA7361',smile='#823037')
        if self.key=='taotao':
            self.palette.update(rose='#C74650',smile='#8A353E',coral='#FF8583',
                                rim='#D5A05E',pearl='#FFF2CF',inner='#C87061')
        if self.key=='xiacheng':
            self.palette.update(rose='#C65B55',smile='#934244',coral='#FE9281',
                                rim='#D58937',pearl='#FFF3DC',inner='#DA7B68')

    def shell(self):
        return meridians.shell()

    def surface(self,x,z):
        return meridians.anterior(x,z)

    def makeup(self):
        m=lp.Shape('Lids and expression')
        upper=self.eye['upper']
        male=self.info.male
        def draw(line,pigment,width,start,depth):
            rows=[(x,y-depth,z+start) for x,y,z in line]
            contour(m,rows,[width(i/(len(rows)-1)) for i in range(len(rows))],pigment)
        draw(upper,'lash',lambda t:.14+(.78 if male else 1.13)*sin(pi*t)**.82+.42*t,.53,.78)
        draw(self.eye['lower'][1:],'shadow',lambda t:.05+.31*t**2,-.08,.41)
        draw(self.eye['lower'][1:17],'shadow',lambda t:.06+.141*sin(pi*t),-.56,.26)
        for i,(k,L,H,W) in enumerate(((21,5.6,1.3,.97),(24,3.9,.7,.82),(19,4.4,1.8,.74))):
            if male and i:break
            x,y,z=upper[k]
            pts=lp.curve([(x,y-.9,z+.73),(x+1.8,y+.37,z+.2),(x+.75*L,y+L*.51,z+.4*H),
                          (x+L,y+.84*L,z+H+1.05)],8)
            contour(m,pts,[W*(1-.965*(j/7)**1.2) for j in range(8)],'lash')
        def line(controls,col,depth):
            pts,w=[],[]
            for x,z,r in lp.curve(controls,18):
                pts.append((x,self.surface(x,z)-depth,z))
                w.append(max(.062,r))
            contour(m,pts,w,col)
        h=(701.8 if male else 703.4)+(.3 if self.key=='xiacheng' else 0)
        w=1.77 if male else 1.22
        if self.key=='coach':w=2.72
        if self.key=='chef':w=2.23
        if self.key=='barista':h+=1.68;w=1.09
        line([(10,h-1.76,.15),(16,h,w*.86),(27,h+2.63,w),(34,h+2.44,.77*w),
              (41,h+.43,.09)],'brow',1.35)
        line([(13,h-5,.09),(21,h-2.9,.26),(29,h-2.8,.25),(36,h-3.86,.08)],'shadow',.74)
        m.mirror()
        smile=self.info.smile
        span=4.8+smile*2.2+male*1.6
        if self.key=='xiacheng':span=10.7
        if self.key=='taotao':span=10.88
        if self.key=='baker':span=8.58
        # The opening follows the lip rather than cutting the rounded cheeks.
        def lip(t):
            if self.key=='xiacheng':
                return 660.82+.58*t*t+.27*t**4
            if self.key=='baker':return 660.87+.48*t*t+.16*t**4
            if self.key=='taotao':return 660.75+.91*t*t+.23*t**4
            return 660.38+(.28+1.12*smile)*t*t+.11*smile
        line([(span*t,lip(t),.12+.36*(1-t*t)) for t in [-1,-.68,-.25,.2,.67,1]],'smile',.65)
        if smile>.84:
            rows=[]
            for t in [-.987+i*1.974/26 for i in range(27)]:
                x=t*span
                height=smile*(1.95+male*.72)*(1-t*t)**1.2
                if self.key=='xiacheng':height=4.49*(1-t*t)**.79
                if self.key=='baker':height=2.98*(1-t*t)**.85
                if self.key=='taotao':height=3.76*(1-t*t)**.78
                row=[]
                for amount in ((0,.067,.372,.576,.932,1.) if self.key=='xiacheng'
                               else (0,.105,.43,.69,.925,1.0)):
                    z=lip(t)-height*amount
                    row.append((x,self.surface(x,z)-.74-.14*sin(pi*amount),z))
                rows.append(row)
            m.grid(rows,lambda i,j:['rose','enamel' if abs(i-12.5)<11 else 'rose',
                                       'smile','coral','rose'][j],close=False)
        return piece(m.build(self.palette,angle=148))

    def ears(self):
        e=lp.Shape('Auricle')
        rows=[]
        for offset,length in [(-5.,.26),(-2.,.82),(1.,1.),(4.25,.93),(5.1,.75),(1.53,.60),
                              (.32,.49),(1.54,.31),(1.,.12)]:
            row=[]
            for j in range(24):
                a=tau*j/24
                u,v=length*cos(a),length*sin(a)
                row.append((60.1+offset+v*5.22+u*1.9,v*8.5-offset*.47+u*4,682.8+u*13.4))
            rows.append(row)
        g=e.grid(rows,lambda i,j:('earSkin','earSkin','earSkin','earSkin','warm','inner','warm','inner')[i])
        e.ladder(g[0],'earSkin');e.ladder(g[-1],'warm')
        if self.key=='taotao':
            ball(e,(64.7,-5.63,674.),(2.12,2.13,2.24),'rim')
            ball(e,(65.2,-6.13,674.6),(1.53,1.56,1.72),'pearl')
        if self.key=='xiacheng':
            ball(e,(64.6,-4.95,674.),(2.4,2.,2.4),'rim')
            ball(e,(65.3,-5.76,674.1),(1.87,1.68,1.93),'pearl')
        if self.key=='jiangxu':
            ball(e,(63.,-5.,673.1),(2.65,2.3,2.7),'stud')
        e.mirror()
        return piece(e.build(self.palette,angle=96))

    def frames(self):
        e=lp.Shape('Optical frames')
        gold=self.info.glasses=='gold'
        def point(theta):
            u,v=cos(theta),sin(theta)
            def shape(q):
                return q if gold or self.info.glasses=='tortoise' else (1 if q>=0 else -1)*abs(q)**.74
            x=27+shape(u)*21.95
            z=686.8+shape(v)*(18.8 if gold else 16.45 if self.info.glasses=='tortoise' else 13.85)+u*.75
            return (x,-70.93+.00377*x*x,z)
        _piping(e,[point(tau*i/56) for i in range(56)],.78 if gold else 1.04,'rim',sides=6)
        _piping(e,[(49,-62.3,689),(51.6,-61.8,689),(57,-46,690),(62,-22,691),
                   (64.7,-7,691.5),(65,3.8,687.2)],.94,'rim',False,6)
        _piping(e,[point(tau*(.152+i*.008)) for i in range(9)],.84 if gold else 1.09,'glint',False)
        ball(e,(49.24,-62.4,689),(2.51,1.53,1.25),'rim')
        e.mirror()
        _piping(e,[(-6,-70.6,689),(-3,-71.25,690),(0,-71.4,690.4),(3,-71.25,690),
                   (6,-70.6,689)],.91,'rim',False,6)
        return piece(e.build(self.palette,angle=122))

    def build(self):
        parts=super().build()
        if self.info.glasses:parts.append(self.frames())
        return parts


def refine(parts,info):
    # Apply different drawing scales before the one and only skin bind.
    for ob in parts:
        if ob['part']=='eye':
            rot=ob.rotation_euler.to_matrix()
            pivot=ob.location/lp.SCALE
            new=Vector(facepoint(info,pivot))
            inverse=rot.transposed()
            for v in ob.data.vertices:
                point=pivot+rot@(v.co/lp.SCALE)
                v.co=(inverse@(Vector(facepoint(info,point))-new))*lp.SCALE
            ob.location=new*lp.SCALE
            ob['eye_radius_m']*=info.skull
            ob['iris_radius']*=info.skull
            ob['iris_distance']*=info.skull
        elif ob['part'] in ('head','tail'):
            warp=facepoint if ob.name in ('Head','Lids and expression') else headpoint
            for v in ob.data.vertices:
                v.co=Vector(warp(info,v.co/lp.SCALE))*lp.SCALE
        ob.data.update()
