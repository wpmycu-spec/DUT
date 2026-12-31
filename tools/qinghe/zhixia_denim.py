"""Cream straight-leg jeans, a slightly kicked instep, and rose canvas shoes."""
from math import sin, cos, exp, pi, tau
import lowpoly as lp
import limbs
from outfit import Dresser
from portraits import ball
from sneakers import last
from tailoring import _Pattern, fall
from zhixia_pattern import at, ease


def trousers(d):
    m=_Pattern('Vanilla trousers')
    n=40
    panel=30
    angles=[-.25*pi+tau*j/n for j in range(n)]
    seat=d['seat']
    leg=d['leg']
    bottom=d['levels']['cuff']
    top=seat[0][0]
    rise=d['levels']['hem']
    start=leg[-1][0]
    def waist(a,z,r=0.):
        w,f,b=at(seat,z)
        hip=1.02*fall((z-437.)/18.)*sin(a*2.)**2
        trim=-.53*fall((a-.66)/.19)*fall((z-471.)/19.)
        return ((w+r+trim)*sin(a),(f+b)*.5-((b-f)*.5+r+trim+hip)*cos(a),z)
    def point(a,z,offset):
        x,w,f,b=at(leg,z)
        v,c=sin(a),cos(a)
        # A diagonal tension line at the back of each knee. Below the knee,
        # the cloth catches on the top of the trainer in two shallow rolls.
        k=z-254.+10.3*v
        knee=1.48*fall((k-12.)/11.)-1.64*fall(k/8.6)+1.34*fall((k+12.)/9.)
        y=z-69.-7.2*v-3.67*sin(2.*a)
        stack=2.24*fall((y-11.)/11.)-1.32*fall(y/8.3)+1.23*fall((y+10.)/8.)
        edge=ease((86.-z)/36.)
        side=.41*sin(4.*a-.014*z)+.34*cos(6.*a+.016*z)
        gather=side+.62*fall((z-87.)/37.)*sin(6.*a+.013*z)
        gather+=knee*(.08+.87*max(0.,-c)**2+.23*v*v)+stack*(.69+.21*c)
        gather-=.79*fall((a-.22)/.23)*fall((z-327.)/57.)
        face=max(0.,c)
        bias=z-257.-17.*v
        gather+=face*(.82*fall((bias-13.)/11.)-.92*fall(bias/10.3))
        fold=z-88.-11.27*v+.4*sin(v*3.)
        gather+=face*(2.4*fall((fold-8.)/9.)-2.74*fall(fold/8.3)+1.62*fall((fold+9.)/10.7))
        gather-=1.38*face*fall((z-64.+15.*v)/7.6)
        gather+=1.67*face*fall((z-58.+13.*v)/7.6)
        r=gather*(1.-.57*edge)+offset
        xx=x+(w+r)*v
        # Leave two thicknesses free at the inseam, widening them towards
        # the cuff where the stitched return lies inside the outer surface.
        xx+=max(0.,-v)**6*(.72+1.11*ease((308.-z)/96.))
        h=z+edge*(12.4*max(0.,c)**2.17+.99*sin(3*a+.7)-.87*max(0.,-c))
        return xx,.5*(f+b)-(.5*(b-f)+r)*c,h
    def row(z,r=0.):
        return [point(a,z,r) for a in angles]

    # The leg opens out into a single curved saddle. Its two inner surfaces
    # are sewn *before* skinning, so a bent figure retains a continuous rise.
    base=row(start)
    upper=[waist(pi*j/panel,top) for j in range(panel+1)]
    front,back=upper[0][1],upper[-1][1]
    for j in range(panel+1,n):
        u=pi*(j-panel)/(n-panel)
        upper.append((0.,.5*(front+back+(back-front)*cos(u)),top-(top-rise)*sin(u)))
    rows=[upper]
    for k in range(6,0,-1):
        t=k/7.
        bridge=[]
        for j,((x,y,z),(u,v,h)) in enumerate(zip(base,upper)):
            under=sin(pi*(j-panel)/(n-panel)) if j>panel else 0.
            blend=ease(t)*(1.-under)+under*t
            lift=t+under*(sin(.5*pi*t)-t)
            slack=sin(pi*t)**2*.34
            a=angles[j]
            bridge.append((x+(u-x)*blend+slack*max(0.,sin(a))**3,
                           y+(v-y)*blend+slack*max(0.,-cos(a))**3,z+(h-z)*lift))
        rows.append(bridge)
    levels={z for z,*_ in leg if z>bottom+9}
    levels.update((283.,275.,266.,253.,248.,239.,232.,216.,201.,155.,110.,91.,
                   82.,76.,70.,65.,62.,55.,50.))
    rows.extend(row(z) for z in sorted(levels,reverse=True))
    count=len(rows)
    for dz,r in [(8.7,.15),(7.82,.33),(7.12,.54),(6.18,.62),(3.4,.75),
                 (2.19,.74),(1.6,.58),(.61,.4),(0.,-.56),(.7,-1.49),(6.,-1.6)]:
        rows.append(row(bottom+dz,r))
    def dye(i,j):
        if i<count:return 'pants'
        return ('seam','thread','cuff','cuff','thread','cuff','cuff','seam','seam','seam')[i-count]
    ids=m.grid(rows,dye)
    lastrow=ids[0][:panel+1]
    for z,*_ in seat[1:]:
        band=m.add([waist(pi*j/panel,z) for j in range(panel+1)])
        for j in range(panel):
            m.face((lastrow[j],band[j],band[j+1],lastrow[j+1]),'pants')
        lastrow=band
    # The outseam follows every supporting ring, not a straight chord across
    # the flex zones. Twin lines of stitching catch the light at the edge.
    out=[waist(pi*.5,z) for z,*_ in seat[:0:-1] if z<491.]
    out.extend(r[panel//2] for r in rows[:count+5])
    strip=[[(x+.52,y+dy,z) for dy in (-1.89,-1.25,-.71,1.09,1.67)] for x,y,z in out]
    m.grid(strip,lambda i,j:'thread' if j in (0,3) else 'seam',close=False)
    def line(path,w=.42,colour='thread'):
        limbs._piping(m,path,w,colour,False,5)
    for gap in (0.,2.06):
        line([waist(.55+.862*(1.-cos(k/13.*pi*.5)),484.2-24.*sin(k/13.*pi*.5)-gap,.693)
              for k in range(14)],.36)
    for a in (.61,1.358):
        ball(m,waist(a,480.9 if a<1 else 461.,1.06),(1.57,1.32,1.42),'gold',7)
    for a in (.47,1.46,2.36):
        m.grid([[waist(a+.054*u,z,r) for u,r in
                 [(-1,.46),(-1,1.64),(-.72,1.96),(.72,1.96),(1,1.64),(1,.42)]]
                for z in (482.,483.2,492.,495.)],'cuff')
    for z in (483.,485.,492.):
        line([waist(a,z,1.02) for a in (pi*i/24. for i in range(25))],.49)
    def pocket(u,t,r):
        return waist(2.56+u*.334,474.-42.*t+7.3*abs(u)*t+2.1*u,r)
    pocket_rows=[[pocket(u,t,r) for u,r in
                  ((-1.,.86),(-.94,1.67),(-.59,2.01),(0.,2.25),(.59,2.),(.94,1.56),(1.,.84))]
                 for t in (0.,.063,.084,.44,.77,.95,.973,1.)]
    m.grid(pocket_rows,lambda i,j:'thread' if i in (1,5) or j in (0,5) else 'pants',close=False)
    line([waist(a,476.-9.*(a-1.57)/1.57,1.) for a in (pi*(.5+i/24.) for i in range(13))],.48)
    m.single()
    line([waist(0.,z,.74) for z in (429.,434.,440.,451.,466.,480.,492.)],.49,'seam')
    line([waist(u,h,1.) for u,h in ((.142,484.),(.142,475.),(.134,465.),(.132,454.),
                                     (.121,445.),(.091,441.),(.047,439.),(.0,438.))])
    ball(m,waist(0.,489.,1.4),(3.06,1.15,3.06),'gold',10)
    return m


class Finishing(Dresser):
    def dress(self,d):
        self.arms()
        self.colours.update(pants='FFF5E8',seam='F3DBCD',cuff='FFF7ED',thread='DDB59C',
                            gold='CE915C',welt='D4A58F',sole='D9A386',white='FFF3DC',
                            quarter='F8B3BC',accent='DF8894',toe='FFFDF2',lace='FFFCF3')
        self.finish(trousers(d),'denim',angle=61)
        shoe=last('zhixia')
        shoe.name='Camellia canvas shoe'
        # Preserve the six contact flats of the original vulcanised sole.
        low=min(y for x,y,z in shoe.v)
        high=max(y for x,y,z in shoe.v)
        x0=d['anchors']['ankle'][0]
        y0=d['anchors']['toe'][1]
        length=d['widths']['shoeLength']
        def size(x,y,z):
            y=y0+(y-low)*length/(high-low)
            return x0+(x-limbs.HIP)*.986-.031*(y-5.),y,z*.924
        shoe.v[:]=[size(*p) for p in shoe.v]
        for side in (-1,1):
            edge=[size(limbs.HIP+side*x,y,z) for x,y,z in
                  ((22.5,-49.,18.),(23.98,-41.,16.),(23.4,-30.,14.8),
                   (22.2,-22.,14.5),(21.3,-11.,15.),(20.2,2.,17.),(19.8,11.,18.))]
            limbs._piping(shoe,edge,.63,'lace',False,5)
        self.finish(shoe,'shoe',angle=47)
        cuff=lp.Shape('Knitted socks')
        rows=[lp.oval(20,x0-w,x0+w,10.-r,10.+r,z,2.15) for z,w,r in
              [(23.,13.4,16.),(35.,14.3,17.2),(42.,14.2,16.8),(51.,13.3,15.),(68.,13.,15.4),(85.,14.,16.)]]
        limbs._loft(cuff,rows,'sock')
        self.finish(cuff,'anklets',angle=70)
        return self.items
