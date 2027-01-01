"""Lin Yue's expressions and forelock, seated on the shared Atelier orbit."""
from dataclasses import replace
from math import sin,cos,pi,tau,exp
from mathutils import Vector
import lowpoly as lp
import binding
import portraits
from portraits import contour, piece, ball
from locks import Strand, shell, lock, FINE, MEDIUM, rgb
import locks_short
from ruler import rise


class Player(portraits.Portrait):
    def ears(self):
        e=lp.Shape('Auricle')
        palette={**self.palette,'inner':'#D88371','warm':'#F5AB8C','concha':'#E69477','peach':'#F2BC98'}
        # Upper helix rolls over the angled rim. The concha is deeper on
        # the forward edge, with a free lobe to the rear of the cheek.
        def ear(u,v,d):
            return 60.2+d+v*4.42+u*2.7,v*9.6-d*.56+u*4.1,682.8+u*14.
        rings=[]
        for depth,scale in [(-4,.54),(-1,.9),(2.,1.),(4.9,.929),(5.61,.779),
                             (4.66,.733),(2.69,.674),(2.36,.39),(1.51,.1)]:
            row=[]
            for j in range(24):
                a=tau*j/24
                u,v=cos(a),sin(a)
                row.append(ear(u*scale-.11*(1.-scale),v*scale*(.88+.15*u)-.11*(1.-scale),depth))
            rings.append(row)
        g=e.grid(rings,lambda i,j:['peach','earSkin','earSkin','earSkin','peach','warm','concha','inner'][i])
        e.ladder(g[0],'peach')
        e.ladder(g[-1],'inner')
        def fold(path,d,mat):
            curve=lp.curve(path,15)
            row=[]
            for u,v,r in curve:
                row.append([(x+r*cos(b),y+r*sin(b),z+.46*r*sin(b)) for x,y,z in [ear(u,v,d)] for b in [tau*j/6 for j in range(6)]])
            edge=e.grid(row,mat)
            e.ladder(edge[0],mat)
            e.ladder(edge[-1],mat)
        fold([(-.4,.29,.15),(-.17,.34,.91),(.11,.18,1.05),(.25,-.15,.87),(.42,-.35,.19)],3.37,'peach')
        fold([(.08,.25,.36),(.24,.29,.81),(.39,.43,.17)],3.4,'warm')
        ball(e,ear(-.13,-.36,3.82),(1.22,1.57,2.36),'peach',10)
        e.mirror()
        return piece(e.build(palette,angle=107))

    def makeup(self):
        # Keep the actual orbital edge, including the rounded tear duct.
        # The upper lid is heavy at the temporal third, light at the bridge.
        m=lp.Shape('Lids and expression')
        palette=dict(self.palette)
        palette.update(lash='#2D1A1A',brow='#422C28',crease='#BC7260',mouth='#763837',
                       shade='#9C5142',smile='#833531',tongue='#EF967D',lip='#D88771',
                       teeth='#FFF8EB',pearl='#FFF3D7')
        def edge(line,shade,r,offset,d):
            contour(m,[(x,y-d,z+offset) for x,y,z in line],[r(i/(len(line)-1)) for i in range(len(line))],shade,d*.37)
        edge(self.eye['upper'],'lash',lambda t:.14+1.21*sin(t*pi)**.84+.26*t,.54,.82)
        edge(self.eye['lower'][1:],'crease',lambda t:.07+.21*t*t,-.07,.41)
        edge(self.eye['lower'][14:],'lash',lambda t:.055+.24*t**2.,-.08,.56)
        x,y,z=self.eye['upper'][21]
        pts=lp.curve([(x,y-.78,z+.38),(x+2,y+.64,z+.08),(x+4.,y+2.6,z+.36),
                      (x+5.3,y+4.3,z+1.04)],9)
        contour(m,pts,[.77*(1-i/8.3) for i in range(9)],'lash')
        def trace(controls,shade,depth):
            pts,w=[],[]
            for x,z,r in lp.curve(controls,22):
                pts.append((x,self.surface(x,z)-depth,z))
                w.append(max(.042,r))
            contour(m,pts,w,shade,min(.25,depth*.45))
        trace([(10.65,701.25,.11),(14.5,702.37,1.29),(21,703.65,1.78),
               (30,704.8,1.71),(35.5,704.31,1.34),(42,701.1,.11)],'brow',1.24)
        for x in [11.95,13.75,15.65,17.2]:
            trace([(x-1.61,700.52,.045),(x,701.5,.24),(x+1.8,703.3,.04)],'brow',1.35)
        trace([(12.2,696.5,.08),(20.,697.8,.3),(29.3,698.2,.21),(36.9,696.4,.052)],'crease',.54)
        trace([(22,676.3,.05),(27.5,676.45,.13),(31.1,677,.026)],'lip',.31)
        m.mirror()
        # A shallow open smile. The enamel and lower lip follow the same
        # cheek contour and share an edge rather than floating on the face.
        rows=[]
        for i in range(39):
            t=(i-19)/19
            x=17.35*t
            mouth=max(.018,1.-t*t)
            z0=660.5+1.41*t*t+.19*t
            d=4.04*mouth**.74
            row=[]
            for j,f in enumerate((-.037,.045,.17,.53,.67,.92,1.)):
                z=z0-d*f
                row.append((x,self.surface(x,z)-.49-.22*sin(f*pi),z))
            # Turn both edges into the cheek at grazing angles.
            rows.append([(x,self.surface(x,row[0][2])+.26,row[0][2])]+row+
                        [(x,self.surface(x,row[-1][2])+.26,row[-1][2])])
        def ink(i,j):
            if j==0:return 'smile'
            if j==7:return 'lip'
            j-=1
            if j==0:return 'shade'
            if j in (1,2) and abs(i-18.5)<16:return 'teeth'
            if j==4 and abs(i-18.5)<13:return 'tongue'
            return ('shade','mouth','smile','mouth','smile','lip')[j]
        m.grid(rows,ink,close=False)
        trace([(-18.2,662.16,.045),(-16.7,661.6,.48),(-12.4,660.88,.18),
               (-4.2,660.52,.11),(3.1,660.58,.15),(11.3,661.16,.19),(16.6,661.93,.43),
               (18.15,662.7,.055)],'smile',.97)
        trace([(-5.4,653.5,.05),(-1,653.25,.31),(4.9,653.74,.05)],'lip',.28)
        trace([(-1.,654.1,.04),(.88,654.1,.15),(3,654.23,.052)],'pearl',.38)
        return piece(m.build(palette,angle=109))


def cut():
    hair=Strand('Swept hair and flying ends','linyue')
    hair.satin=True
    hair.palette=tuple(map(rgb,['130F17','281C23','3D2D30','836D65','BE9C8A']))
    shell(hair,12)
    locks_short.roots(hair,12)
    locks_short.nape(hair,'linyue')
    locks_short.crown(hair,'linyue')
    locks_short.athlete(hair)
    # Thin lifted wisps around a broader, less symmetrical fringe.
    groups=[
      ([(6,-55,753),(-4,-76,772),(-26,-81,762),(-41,-76,746),(-63,-61,740),(-77,-46,747)],8.7),
      ([(4,-72,753),(-12,-87,745),(-17,-89,724),(-14,-80,709),(-18,-76,701)],5.7),
      ([(10,-52,749),(26,-77,761),(46,-72,737),(53,-61,715),(66,-44,701)],9.1),
      ([(17,-36,780),(35,-41,784),(56,-50,766),(67,-46,738),(77,-33,722)],5.2),
      ([(-32,-58,756),(-53,-66,735),(-73,-46,720),(-85,-27,726)],4.2),
      ([(13,-55,746),(7,-75,761),(2,-82,753),(5,-89,730),(4,-80,715)],4.1),
      ([(-9,-37,788),(-37,-54,793),(-61,-58,776),(-78,-30,777)],6.6),
      ([(31,-48,779),(54,-32,776),(62,-12,754),(75,1,741),(80,14,746)],7.8),
      ([(42,28,763),(65,26,744),(76,23,719),(73,26,709)],5.6),
      ([(-53,43,754),(-76,32,740),(-81,40,721),(-83,55,716)],5.7),
      ([(12,6,791),(3,13,797),(-28,6,808),(-57,1,799),(-64,11,802)],5.4),
      ([(17,-19,784),(34,-22,802),(42,-17,807),(50,-10,805)],3.6)]
    for side in (1.,-1.):
        # Preserve a few light, broken ends over the smooth nape and the
        # temple. They curve away from the cheek instead of joining a point.
        for w,path in [
            (6.8,[(57,-39,741),(71,-29,725),(71,-25,701),(66,-26,684),(65,-23,676)]),
            (3.7,[(48,-47,730),(60,-43,711),(63,-34,694),(62,-31,683)]),
            (5.1,[(56,-26,774),(71,0,759),(77,26,747),(82,30,748)]),
            (7.3,[(62,10,761),(76,21,740),(76,31,721),(69,37,709),(71,40,701)]),
            (4.2,[(61,24,752),(72,42,739),(73,47,727),(68,52,719)]),
            (7.6,[(57,34,722),(65,27,704),(60,31,683),(50,30,667),(47,27,659)]),
            (5.9,[(51,48,706),(54,45,684),(43,39,663),(39,29,654)]),
            (4.6,[(36,68,693),(37,64,674),(30,45,657),(25,31,649)])]:
            groups.append(([(x*side,y,z+side*sin(z)*1.8) for x,y,z in path],w))
    for i,(path,w) in enumerate(groups):
        lock(hair,path,w,w*.58,16,mode='wave',seed=i*1.35+.5,
             section=FINE if w<6.2 else MEDIUM,root=.2,spread=.38,accent=i<4)
    return hair.object()


def profile(p):
    # Work in the previous character's lifted bearing plane. Give the
    # lower third its own jaw length while keeping both corneas and the
    # lid margins in a shared similarity frame around the eye line.
    x,y,z=p
    z+=binding.LIFT
    ref=713.37
    h=755.+.77*(z-ref)
    if z<ref:
        h-=12.48*rise(z,707.,673.73)
    else:
        h-=(z-ref)*.126*rise(z,718.,764.)
    # The chin turns under the mouth, with a smooth mandibular angle
    # towards the ear. Leave a little forward plane over the nasal bridge.
    jaw=rise(z,711.,688.)*rise(z,673.,686.)
    x*=.755*(1.-.046*jaw+.155*rise(z,684.,675.))
    y=.77*y-3.0
    y-=rise(y,-20.,-31.)*(3.13*rise(z,703.,693.)-1.63*rise(z,691.,686.)*rise(z,680.,684.))
    y-=.77*rise(z,683.,676.)*rise(y,-6.,-23.)
    # Turn the tip under the bridge and leave a short philtrum. Both
    # the lips and the anterior shell follow this same profile.
    middle=rise(abs(x),11.7,2.)*rise(y,-21.,-35.)
    y+=middle*(-2.04*exp(-((h-745.22)/2.96)**2)
               +1.78*exp(-((h-739.53)/4.52)**2)
               +.76*exp(-((h-735.7)/3.7)**2)
               -.57*exp(-((h-718.6)/3.2)**2))
    h+=.48*rise(abs(x),12.,2.)*rise(y,-17.,-32.)*exp(-((h-717.)/4.8)**2)
    # Broader, less pointed chin at the midline, just above the throat.
    h+=.48*rise(h,810.,824.)-.16*rise(h,721.,713.)
    h-=1.31*rise(abs(x),.5,9.5)*rise(z,688.,675.)
    return Vector((x,y,h-binding.LIFT))


def build(plan,info,clay):
    info=replace(info,opening=12.11,tilt=3.78)
    models=Player(plan,info).build()
    if not clay:models.append(cut())
    portraits.refine(models,info)
    for ob in models:
        if ob['part']=='eye':
            origin=ob.location/lp.SCALE
            basis=ob.rotation_euler.to_matrix()
            new=profile(origin)
            for v in ob.data.vertices:
                p=origin+basis@(v.co/lp.SCALE)
                v.co=basis.transposed()@(profile(p)-new)*lp.SCALE
            ob.location=new*lp.SCALE
            for field in ['eye_radius_m','iris_radius','iris_distance']:
                ob[field]*=.77
        else:
            for v in ob.data.vertices:
                v.co=profile(v.co/lp.SCALE)*lp.SCALE
        ob.data.update()
    return models
