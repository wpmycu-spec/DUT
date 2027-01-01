"""A closed pair of eyes, fitted lids, and Xiyu's neutral head in sheet coordinates."""
from math import pi, radians, acos, sin, cos, sqrt, exp
import lowpoly as lp

PALETTE={'XY.Porcelain':'#FFFFFF','XY.Glaze':'#FFFFFF','XY.Ink':'#392942',
         'XY.Lid':'#644053','XY.Shade':'#DC8E92','XY.Brow':'#716285',
         'XY.Lip':'#9A4859','XY.Warm':'#F9C6C0','XY.Flesh':'#FFE5DC',
         'XY.Ear':'#D68A91','XY.Gilt':'#F1C37E','XY.Foam':'#FFFBE6',
         'XY.Rain':'#55CFBE','XY.Bevel':'#2B687F','XY.Rose':'#BE6366'}

def bound(t):
    return min(1.,max(0.,t))

def ease(t):
    t=bound(t)
    return t*t*(3-2*t)

def slope(a,b,c):
    ab,bc=b[0]-a[0],c[0]-b[0]
    d,e=(b[1]-a[1])/ab,(c[1]-b[1])/bc
    if d*e<=0:return 0
    return 3*(ab+bc)/((ab+2*bc)/d+(bc+2*ab)/e)

def hermite(rows,x):
    if x<=rows[0][0]:return rows[0][1:]
    if x>=rows[-1][0]:return rows[-1][1:]
    for i,(a,b) in enumerate(zip(rows,rows[1:])):
        if x>b[0]:continue
        d=b[0]-a[0]
        t=(x-a[0])/d
        def column(k):
            pick=lambda j:(rows[j][0],rows[j][k])
            m=(b[k]-a[k])/d
            l=slope(pick(i-1),pick(i),pick(i+1)) if i else m
            r=slope(pick(i),pick(i+1),pick(i+2)) if i+2<len(rows) else m
            return a[k]+(b[k]-a[k])*ease(t)+d*t*(1-t)*((1-t)*l-t*r)
        return [column(k) for k in range(1,len(a))]

def piece(obj,kind='head',atlas=False):
    obj['part']=kind
    if atlas:obj['paint']=True
    return obj

class Head:
    def __init__(self,plan):
        self.rows=plan['skull']
        self.features=plan['features']
        self.eye=plan['eyes']
        self.cx,self.cy,self.cz=self.eye['centre']
        self.band=hermite(self.rows,self.cz)[0]

    def surface(self,x,z,rear=False):
        a=abs(x)
        w,f,b=hermite(self.rows,z)
        dx=min(1.,a/w)
        q=sqrt(max(0,1-dx*dx))
        if rear:return .5*(f+b+(b-f)*q)
        y=.5*(f+b-(b-f)*q)
        broad=ease((z-648)/19)*ease((768-z)/42)
        y-=2.4*dx*dx*q*broad
        height,width=hermite(self.features,z)
        y-=height*exp(-(x/width)**2)
        y-=1.2*exp(-((a-28)/13)**2-((z-675)/8)**2)
        y-=.86*exp(-((a-8)/12)**2-((z-660)/6.5)**2)
        return y

    def shell(self):
        shape=lp.Shape('Head')
        top,bot=self.eye['upper'],self.eye['lower']
        # One meridian passes through each sampled eyelid vertex. The strips
        # meet at the canthi and across the bridge, but leave two actual holes.
        front=[(x,None) for x in (0.,1.4,2.9,4.7,6.7,8.35)]
        front+=[(p[0],k) for k,p in enumerate(top)]
        front+=[(x,None) for x in [41.65,43.8,46.35,49.75,53.,55.9,58.14,59.9,61.07]]
        band=self.band
        half=[(1,min(x,band)/band,k,False) for x,k in front]
        half+=[(1,cos(j*pi/38),None,j>0) for j in range(20)]
        columns=half+[(-1,x,k,r) for _,x,k,r in reversed(half[1:-1])]
        def meridian(s,u,k,rear):
            arcs=[(top[k] if k is not None else None),(bot[k] if k is not None else None)]
            def surface(z,base=None,amt=0):
                w=hermite(self.rows,z)[0]
                x=w*u
                if base is not None:
                    x+=(base[0]-x)*amt
                elif not rear:
                    x+=(self.band-w)*u*amt*ease((.91-u)/.23)
                y=self.surface(x,z,rear)
                if base is not None:
                    target=self.surface(base[0],base[2])
                    y+=(base[1]-target)*amt
                elif not rear and amt>0:
                    ref=top[0] if u<.38 else top[-1]
                    fall=ease(1-abs(u*band-ref[0])/(5.6 if u<.38 else 11))
                    y+=(ref[1]-self.surface(ref[0],ref[2]))*amt*fall
                if not rear:
                    squared=(self.eye['radius']+.19)**2-(x-self.cx)**2-(z-self.cz)**2
                    if squared>0:y=min(y,self.cy-sqrt(squared))
                return (s*x,y,z)
            low=[surface(z) for z in (644.5,645.2,646.1,647.4,650,652,654,656,657.7,
                                       658.8,659.45,660.85,662.2,664,665.8)]
            up=[]
            for i,(arc,baseZ) in enumerate(zip(arcs,(712,665.8))):
                ref=arc[2] if arc else self.cz+(-3.65+5.3*ease((u-.13)/.54) if not rear else 0)
                steps=[]
                for t in (.135,.262,.386,.503,.624,.74,.842,.918,.97,1.):
                    z=baseZ+(ref-baseZ)*t
                    steps.append(surface(z,arc,ease(t)))
                if i:low+=steps
                else:up+=steps[::-1]
            up+=[surface(z) for z in (712,716,722,729,736,743,750,757,763,768,773,778,
                                     782,785,787.2,789,790)]
            return low,up
        n=len(columns);lo=[];hi=[]
        for column in columns:
            lower,upper=meridian(*column)
            lo.append(shape.add(lower))
            if column[2] in (None,0,len(top)-1):
                hi.append([lo[-1][-1]]+shape.add(upper[1:]))
            else:hi.append(shape.add(upper))
        for side in (lo,hi):
            for i in range(n):
                a,b=side[i],side[(i+1)%n]
                for j in range(len(a)-1):
                    shape.face([a[j],b[j],b[j+1],a[j+1]],'XY.Porcelain')
        shape.tip([a[0] for a in lo],(0,-47.5,644.0),'XY.Porcelain')
        shape.tip([a[-1] for a in hi],(0,8.5,790.35),'XY.Porcelain')
        ob=piece(shape.build(PALETTE,angle=148),atlas=True)
        me=ob.data
        for loop in me.loops:
            x,y,z=me.vertices[loop.vertex_index].co/lp.SCALE
            # The face sits on the left half of the atlas. The rear of the
            # cranium has no facial details, even under the ponytail.
            v=bound(.5+(z-718)*5.4/1024)
            u=(256+x*3.34)/1024
            if y>0:
                v+=(.43-v)*ease(y/19.)
            me.uv_layers[0].data[loop.index].uv=(u,v)
        return ob

    def globe(self,s):
        shape=lp.Shape('EyeLeft' if s>0 else 'EyeRight')
        eye=self.eye
        radius=eye['radius']
        cap=acos(eye['chord']/radius)
        ring=[cap*j/6 for j in range(1,7)]+[cap+(1.03-cap)*j/7 for j in range(1,8)]
        ring+=[1.03+(pi-1.03)*j/14 for j in range(1,14)]
        n=48
        sections=[[(radius*sin(a)*cos(2*pi*j/n),-radius*cos(a),radius*sin(a)*sin(2*pi*j/n))
                   for j in range(n)] for a in ring]
        ids=shape.grid(sections,'XY.Glaze')
        shape.tip(ids[0],(0,-radius,0),'XY.Glaze')
        shape.tip(ids[-1],(0,radius,0),'XY.Glaze')
        ob=piece(shape.build(PALETTE,angle=175),'eye',True)
        for loop in ob.data.loops:
            x,y,z=ob.data.vertices[loop.vertex_index].co/lp.SCALE
            a=acos(max(-1.,min(1.,-y/radius)))
            r=191*a/1.03 if a<=1.03 else 191+53*(a-1.03)/(pi-1.03)
            d=sqrt(x*x+z*z)
            if d<.0001:
                # Rear pole is hidden in the socket, unwrap at its own centre.
                r=0.;d=1.
            ob.data.uv_layers[0].data[loop.index].uv=((768+x*r/d)/1024,
                    ((256 if s>0 else 768)+z*r/d)/1024)
        ob.location=(s*self.cx*lp.SCALE,self.cy*lp.SCALE,self.cz*lp.SCALE)
        ob.rotation_euler.z=s*radians(eye['cant'])
        ob['eye_radius_m']=radius*lp.SCALE
        ob['iris_radius']=eye['iris']*lp.SCALE
        ob['iris_distance']=eye['chord']*lp.SCALE
        ob['rest_cant_deg']=eye['cant']*s
        return ob

    def makeup(self):
        shape=lp.Shape('Ink and lashes')
        def ribbon(points,widths,name,depth=.36):
            rows=[]
            for i,(p,w) in enumerate(zip(points,widths)):
                x,y,z=p
                t=points[max(0,i-1)];u=points[min(len(points)-1,i+1)]
                dx=u[0]-t[0];dz=u[2]-t[2];mag=max(.01,sqrt(dx*dx+dz*dz))
                a=-dz/mag*w;b=dx/mag*w
                rows.append([(x+a*h,y+q*depth,z+b*h) for h,q in ((-1,0),(0,-1),(1,0),(0,.8))])
            rows=shape.grid(rows,name)
            shape.ladder(rows[0],name);shape.ladder(rows[-1],name)
        upper=self.eye['upper'];lower=self.eye['lower']
        def rim(points,f,offset,scale,colour):
            line=[];w=[]
            for i,(x,y,z) in enumerate(points):
                t=i/(len(points)-1)
                line.append((x,y-offset,z+f(t)))
                w.append(scale(t))
            ribbon(line,w,colour)
        rim(upper,lambda t:.72,.7,lambda t:.17+1.08*sin(pi*t)**.68+.64*t,'XY.Ink')
        rim(lower[1:],lambda t:-.12,.37,lambda t:.077+.48*t**2,'XY.Lid')
        rim(lower[1:17],lambda t:-.64,.21,lambda t:.091+.167*sin(pi*t),'XY.Shade')
        # Two curved, tapered lashes grow tangentially out of the upper line.
        for start,dx,lift,w in ((21,6.1,1.64,1.04),(24,4.2,1.41,.77)):
            x,y,z=upper[start]
            points=lp.curve([(x,y-.92,z+.63),(x+1.88,y+.22,z+.29),
                (x+.76*dx,y+dx*.62,z+.57*lift),(x+dx,y+dx*.93,z+lift+1.29)],8)
            ribbon(points,[w*(1-.97*(i/7)**1.45) for i in range(8)],'XY.Ink',.255)
        def painted(profile,name,offset=.53):
            points=[];widths=[]
            for p in lp.curve([(x,z,w) for x,z,w in profile],20):
                x,z,w=p
                points.append((x,self.surface(x,z)-offset,z));widths.append(max(w,.075))
            ribbon(points,widths,name,.21)
        painted([(10,701.28,.14),(15.2,703.5,.82),(26.4,706.,1.18),
                 (33,705.54,.86),(40.3,703.3,.078)],'XY.Brow',1.15)
        painted([(15,697.54,.07),(22,700.16,.27),(29.35,700.59,.27),
                (35.,699.68,.08)],'XY.Shade',.62)
        shape.mirror()
        painted([(-7.6,660.35,.095),(-5.53,659.69,.43),(-2.,659.40,.51),
                 (1.81,659.36,.53),(5.42,659.68,.36),(7.93,660.56,.105)],'XY.Lip',.38)
        return piece(shape.build(PALETTE,angle=120))

    def ears(self):
        e=lp.Shape('Ear and pearl drops')
        n=22
        def jewel(x,y,z,rx,ry,rz,paint,sides=10,rings=6):
            pts=[lp.oval(sides,x-rx*sin(t*pi/rings),x+rx*sin(t*pi/rings),
                        y-ry*sin(t*pi/rings),y+ry*sin(t*pi/rings),z-rz*cos(t*pi/rings)) for t in range(1,rings)]
            rows=e.grid(pts,paint)
            e.tip(rows[0],(x,y,z-rz),paint);e.tip(rows[-1],(x,y,z+rz),paint)
        levels=[(-5.,.26),(-2.,.84),(1.,1.),(4.,.93),(5.,.77),(1.7,.63),(.35,.49),(1.5,.35),(1.,.14)]
        loops=[]
        for out,l in levels:
            loop=[]
            for j in range(n):
                a=2*pi*j/n
                h=l*cos(a);q=l*sin(a)
                loop.append((60+out+q*6+h*2,-.1+q*8-out*.48+h*4,681.67+h*13.5))
            loops.append(loop)
        colors=['XY.Flesh','XY.Flesh','XY.Flesh','XY.Flesh','XY.Warm','XY.Ear','XY.Warm','XY.Warm']
        rows=e.grid(loops,lambda i,j:colors[i])
        e.ladder(rows[0],'XY.Flesh');e.ladder(rows[-1],'XY.Warm')
        jewel(61.5,-5.45,672.1,2.72,2.85,2.7,'XY.Gilt')
        jewel(62.33,-6.6,672.22,1.75,1.94,1.84,'XY.Foam')
        jewel(62.84,-5.68,665.67,.54,.58,5.64,'XY.Gilt',8,4)
        rim=e.grid([lp.oval(8,63-w,63+w,-6.35-w,-6.35+w,z) for z,w in
                    ((654,.85),(657.9,2.79),(662,1.17),(663.28,.63))],
                   lambda i,j:'XY.Gilt' if i==2 else ('XY.Rain' if j%3 else 'XY.Bevel'))
        e.ladder(rim[0],'XY.Rain');e.ladder(rim[-1],'XY.Gilt')
        e.mirror()
        return piece(e.build(PALETTE,angle=110))
    def build(self):
        return [self.shell(),self.globe(-1),self.globe(1),self.makeup(),self.ears()]
