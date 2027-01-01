"""予宁 • mint tea dress, a continuous collar, flutter sleeves and two turned hems.

All rows are already on the standing grid. Structural seams, the scalloped
edge and the petal embroidery share the same piece and skin field.
"""
from math import asin, cos, pi, sin, tau
import lowpoly as lp
from outfit import Dresser
import limbs
from apparel import _Panel, _angles, _bell, _lerp, _ramp
from apparel_campus import disc, palette, tube
from apparel_botanic import blossom
from yuning_pattern import CREAM, FOAM, HONEY, MINT, SAGE, drape, hem, interpolate, print_flowers

palette(verbena=MINT,washed='#D3E8C7',shadowLeaf='#81A18A',leafThread=SAGE,
        ecru=FOAM,whiteLeaf=CREAM,pearled='#FFFDF1',turn='#EBD9C0',pollen=HONEY,
        pollenDark='#975D37',amberEdge='#D79B54',smock='#95B297',sageLining='#74957E',
        innerShadow='#73917B',pear='#FDE1A8',glow='#FFF4C9',clavicle='#FFE6DB')


def complete(mesh,part,angle=75):
    mesh.name='Yuning.'+mesh.name.split('.',1)[-1]
    return mesh.finish(part,angle=angle)


def apply_surface(rows,heights,a,z,d):
    """Evaluate a point on the actual fluted cloth, including the displaced hem."""
    n=len(rows[0])
    k=a/tau%1.*n
    j=int(k)%n
    i=next((r for r in range(1,len(heights)) if heights[r]>=z),len(heights)-1)
    t=(z-heights[i-1])/(heights[i]-heights[i-1])
    def at(row,q):
        return _lerp(row[j][q],row[(j+1)%n][q],k-int(k))
    x,y,h=(_lerp(at(rows[i-1],q),at(rows[i],q),t) for q in range(3))
    return x+d*sin(a),y-d*cos(a),h+.17*d


def bodice(d):
    m=_Panel('Gathered square neck')
    n=64
    levels=d['bodice']
    angles=_angles(n)
    def gathering(a,z):
        tuck=sin(18*a+.022*z)+.47*cos(24*a-.012*z)
        shadow=.83+.35*_bell((z-543.)/14.)
        return shadow*tuck*(.46+.54*_ramp(abs(sin(a))*6.))
    def profile(a,z,offset=0.):
        w,f,b=interpolate(levels,z)
        u,c=sin(a),cos(a)
        q=gathering(a,z)
        t=q+offset
        k=.994+.083*q-.10*u*u-.157*_bell((z-539.)/9.)
        return (w+t)*u,(b+f)*.5-((b-f)*.5+t)*c,z,k
    rows=[[profile(a,z) for a in angles] for z,*_ in levels if z<=618.]
    # Scallops roll back into the exposed clavicle instead of a trim that
    # floats above the dress when its cap follows the raised arm.
    count=len(rows)
    collar=[]
    for dz,roll in ((-6.1,.27),(-4.8,.84),(-3.2,.85),(-.35,.69),(.62,.05),(1.,-1.)):
        row=[]
        for j,a in enumerate(angles):
            u,c=sin(a),cos(a)
            z=d['levels']['neckline']+dz+27.*_ramp((abs(u)-.59)/.355)
            z+=1.78*(1.-abs(c)**56)+2.25*max(0.,-c)**5
            z+=.71*(j%2)*_ramp((dz+5.)/4.)
            x,y,_,k=profile(a,z,roll)
            row.append((x,y,z,k*(1-.063*(j%2))))
        rows.append(row)
    edge=rows[-1]
    # Carry the yoke to the throat with a continuous tangent. The folds
    # end at the facing and do not continue onto the skin.
    throat=d['throat']
    z0,w0,f0,b0=throat[-1]
    for k in (.24,.53,.81):
        row=[]
        for j,a in enumerate(angles):
            x,y,z,_=edge[j]
            u,c=sin(a),cos(a)
            q=z+(z0-z)*k
            groove=_bell((q-652.-2.1*abs(u))/2.7)*_ramp((c-.33)/.48)
            shade=1.-.038*groove-.081*(1-k)**3
            x=_lerp(x,w0*u,k)
            y=_lerp(y,.5*(b0+f0-(b0-f0)*c),k)-.88*sin(k*pi)*max(0.,c)
            row.append((x,y,q,shade))
        rows.append(row)
    for z,w,f,b in throat[::-1]:
        row=[]
        for a in angles:
            x=w*sin(a)
            col=1.-.13*_ramp((z-673.)/27.)
            shelf=1.52*_bell((z-659.)/5.5)*_bell((abs(x)-21.)/11.)
            row.append((x,.5*(b+f-(b-f)*cos(a)),z+shelf,col))
        rows.append(row)
    def dye(i,j):
        if i<=count-1:return 'verbena'
        if i>=count+5:return 'clavicle'
        return ('turn','ecru','whiteLeaf','ecru','turn')[i-count]
    ids=m.grid(rows,dye)
    m.ladder(ids[0],'shadowLeaf')
    m.ladder(ids[-1],'clavicle')
    def depth(x,z):
        w=interpolate(levels,z)[0]
        return profile(asin(x/w),z)[1]-.72
    for sign in (-1,1):
        for t,w,pigment in [(5.5,.71,'leafThread'),(7.4,.41,'washed')]:
            x=t*sign
            tube(m,[(x,depth(x,z),z) for z in (540,546,555,565,577,589,598,605,611,618,623)],w,pigment)
        for x0 in (16.6,25.8):
            path=[]
            for z in (543.,550.,565.,577.,589.,601.,612.,620.,623.):
                x=sign*x0*(1.+.216*_ramp((z-538.)/65.))
                path.append((x,depth(x,z)+.27,z))
            tube(m,path,[.21,.53,.65,.63,.61,.6,.59,.48,.24],'washed')
    for z in (553,573,593,613):
        disc(m,0.,z,depth,3.46,2.29,
             ('pollenDark','amberEdge','pollen','glow','pearled'),12)
    for sign in (-1,1):
        for x,z,r in ((33.,575.,3.75),(25.,551.,2.6)):
            blossom(m,lambda q,v,t:(q,depth(q,v)-t,v),sign*x,z,r,.3,'whiteLeaf','pollen',6)
    return complete(m,'yoke',79)


def flutter(d):
    m=_Panel('Petal sleeves')
    n=36
    levels=d['sleeve']
    for s in (-1,1):
        for under in (True,False):
            bottom=567. if under else 583.
            heights=[bottom+v for v in (0.,1.2,4.8,6.1,9.1)]
            heights+=([583.,591.,600.,611.] if under else
                      [598.,606.,616.,627.,636.,641.,646.,650.,653.,655.,657.,658.,659.])
            rows=[]
            for i,z in enumerate(heights):
                if under:
                    w,depth,shift=interpolate([(567.,27.,28.,0.),(583.,23.5,25.,0.),
                                              (600.,18.7,20.,0.),(611.,16.8,18.2,0.)],z)
                else:w,depth,shift=interpolate(levels,z)
                cx=d['anchors']['shoulder'][0]+.15*(645.-z)+shift
                cy=4.+.023*(645.-z)
                row=[]
                for j,a in enumerate(_angles(n)):
                    u,c=sin(a),cos(a)
                    free=_ramp((658.-z)/(658.-bottom))
                    phi=6*a+.035*z+(.8 if under else .0)
                    flute=sin(phi)+.43*cos(4*a-.017*z)+.23*cos(11*a+.33)
                    k=.98+.163*flute*(.28+.72*free)+.12*u-.138*_bell((z-585.)/12.)
                    if under:k*=.84
                    amp=.7*_ramp((659.-z)/12.)+(2.1 if under else 3.54)*free
                    bias=.49 if i in (1,2) else .0
                    r=amp*flute+bias
                    # The inward sector stops beside the ribs. The outer
                    # sector takes the long arc over the deltoid.
                    tuck=.26*free*max(0.,-u)**3
                    x=cx+(w+r)*u*(1.-tuck)
                    y=cy-(depth+r)*c
                    h=z+free*(3.2*cos(phi-.54)+1.4*sin(3*a+.7))+.115*w*u
                    h+=.36*flute+.44*(j%2)*_ramp((bottom+5-z)/4.)
                    row.append((x,y,h,k))
                rows.append(row)
            # The lining comes back up to the inner arm from the same hem.
            lin=[]
            for j in (0,3,6):
                row=[]
                for x,y,h,k in rows[j]:
                    cx=62.5+.15*(645.-h)
                    cy=4.+.023*(645.-h)
                    t=(.953 if j==0 else .884 if j==3 else .793)
                    row.append((cx+(x-cx)*t,cy+(y-cy)*t,h+.83,.72))
                lin.append(row)
            loops=lin[::-1]+rows
            def dye(i,j):
                if i<2:return 'innerShadow'
                if i in (2,3,5):return 'turn'
                if i==4:return 'ecru'
                return 'washed' if under else 'verbena'
            ids=m.grid([[(s*x,y,z,k) for x,y,z,k in row] for row in loops],dye)
            m.ladder(ids[0],'innerShadow')
            m.ladder(ids[-1],'washed' if under else 'verbena')
            if under:continue
            for a,z,r in ((.12,599.,4.31),(1.21,610.,4.52),(2.47,602.,3.65),(3.28,616.,3.76)):
                def surface(offset,h,t):
                    x,y,z0=apply_surface(rows,heights,a+offset/30.,h,t+.49)
                    return s*x,y,z0
                blossom(m,surface,0.,z,r,.43,'whiteLeaf','pollen',6)
    return complete(m,'petal',77)


def skirt(d):
    m=_Panel('Marguerite voile')
    pins=[]
    for under in (True,False):
        n=72 if under else 88
        angles=_angles(n)
        z0=hem(d,under)
        heights=[z0+offset for offset in (0.,1.1,2.3,6.,7.2,10.5,17.)]
        if under:
            heights+=[202.,222.,243.,260.]
        else:
            heights+=[251.,265.,283.,310.,341.,382.,401.,422.,443.,463.,483.,505.,517.,527.,532.]
        rows=[]
        for i,z in enumerate(heights):
            row=[]
            for j,a in enumerate(angles):
                bias=(.47,.96,.74,.74,.21,.0)[i] if i<6 else 0.
                x,y,h,k=drape(d,a,z,under,bias)
                h+=.94*(j%2)*(1.-_ramp((z-z0)/5.))
                row.append((x,y,h,k))
            rows.append(row)
        # Return the edge upward, leaving both the interior and exterior of
        # the hem open around the legs. No horizontal cap across the skirt.
        inside=[]
        for i in (0,4,*range(6,len(rows))):
            t=.984 if i==0 else .934 if heights[i]>300. else .969
            inside.append([(x*t,y*t,h+(.78 if i==0 else 0.),.72+.19*k) for x,y,h,k in rows[i]])
        q=len(inside)
        def dye(i,j):
            if i<q-1:return 'sageLining'
            if i in (q-1,q,q+3):return 'turn'
            if i in (q+1,q+2):return 'ecru' if j%2 else 'whiteLeaf'
            return 'verbena'
        first=len(m.f)
        ids=m.grid(inside[::-1]+rows,dye)
        # The lining runs from waist to hem. Match the outer diagonals
        # as the two sides of the front pleat follow opposite shins.
        for k in range(first+n,first+(q-1)*n):
            if min((k-first)%n,n-1-(k-first)%n)>3:continue
            for layer in (m.f,m.uv):
                face=layer[k]
                layer[k]=face[1:]+face[:1]
        m.return_edge(ids,'sageLining')
        for a,z,r,spin,follow in print_flowers(d,under,bind=True):
            w=interpolate(d['skirt'],z)[0]-(11.8 if under else 0.)
            def surface(offset,h,t):
                return apply_surface(rows,heights,a+offset/w,h,t+.43)
            start=len(m.v)
            blossom(m,surface,0.,z,r,spin,'whiteLeaf','pollen',7 if r>5.5 else 6)
            if follow<1.:pins.append((start,len(m.v),follow))
    ob=complete(m,'voile',76)
    ob['daisies']=pins
    return ob


def belt(d):
    m=_Panel('Picot waist')
    rows=[]
    for z,w,h in [(527.,41.,32.),(526.1,44.,35.6),(527.5,44.7,36.7),(529.,44.4,36.4),
                  (535.,44.1,36.2),(540.,44.3,36.6),(541.5,44.6,36.8),(542.6,44.1,36.1),
                  (542.4,40.,33.7)]:
        rows.append([(w*sin(a),-1.4-h*cos(a),z+.41*cos(3*a+.5),.99+.084*cos(4*a))
                     for a in _angles(40)])
    ids=m.grid(rows,lambda i,j:'leafThread' if i in (0,1,6,7) else 'washed' if i in (2,5) else 'verbena')
    m.return_edge(ids,'sageLining')
    return complete(m,'yoke',67)


def bow(d):
    m=_Panel('Bias cut bow')
    def back(x,z):
        w=interpolate(d['skirt'],z)[0]
        a=pi-asin(max(-.99,min(.99,x/w)))
        for i in range(3):
            xx,y,*_=drape(d,a,z)
            a+=(xx-x)/max(7.,-cos(a)*w)
        return y
    for sign in (-1,1):
        rows=[]
        for t in (0.,.18,.36,.57,.77,.91,.98,1.):
            x=4.2+37.*t
            z=511.+2.8*sin(t*pi)
            r=5.4+10.7*t
            y=back(x,z)+6.7+3.*sin(t*pi)
            row=[]
            for u,v in ((-1.,.1),(-.85,2.8),(-.39,4.2),(-.07,1.),(.61,4.73),(.91,3.6),
                        (1.,.6),(.91,-1.2),(.39,-2.5),(-.16,-1.7),(-.53,-3.64),(-.89,-2.24)):
                q=x+u*5.*t
                h=z+u*r-2.*t*t
                row.append((q*sign,y+v+3.13*sin(u*2.+t)+2.*t*t-.16*u*r,h,.89+.059*v))
            rows.append(row)
        m.loft(rows,lambda i,j:'smock' if j in (0,5) else 'washed' if j<6 else 'verbena','shadowLeaf')
        rows=[]
        for t in (0.,.1,.23,.39,.53,.69,.8,.91,.968,.986,1.):
            z=511.-(103.+3.4*sign)*t
            x=4.3+14.*t+2.*sin(pi*t)
            row=[]
            for u,v in ((-1.,.4),(-.9,1.04),(-.4,1.81),(0.,2.18),(.43,2.1),(.91,1.6),(1.,.4),
                        (.91,-.6),(.53,-.96),(0.,-.8),(-.5,-1.18),(-.91,-.72)):
                q=sign*(x+(9.4+2.1*t)*u)
                h=z+5.4*u*t
                y=back(q,h)+3.9+v+2.2*sin(u*1.98+t*1.7)
                row.append((q,y,h,.972+.074*v))
            rows.append(row)
        m.loft(rows,lambda i,j:'smock' if j in (0,5) or i==8 else 'washed' if j<6 else 'verbena','leafThread')
    rows=[]
    for z,w,h in [(502.,4.,3.),(503.,6.2,4.6),(510.,7.2,7.5),(517.,6.1,5.1),(518.,4.,3.)]:
        rows.append([(*p,1.) for p in lp.oval(12,-w,w,49.3-h,49.3+h,z)])
    m.loft(rows,'washed','smock')
    return complete(m,'voile',67)


def make(d):
    return [bodice(d),flutter(d),skirt(d),belt(d),bow(d)]


def pearl(mesh,centre,r,tone,shine='highlight'):
    x,y,z=centre
    rings=[]
    for d in (-.8,-.14,.63):
        w=r*(1-d*d)**.5
        rings.append(lp.oval(7,x-w,x+w,y-w,y+w,z+d*r))
    ids=mesh.grid(rings,lambda i,j:shine if i==1 and j==5 else tone)
    mesh.tip(ids[0],(x,y,z-r),tone)
    mesh.tip(ids[-1],(x,y,z+r),shine)


class Finishing(Dresser):
    def __init__(self,key,info):
        from dataclasses import replace
        super().__init__(key,replace(info,wrist=''))

    def arms(self):
        super().arms()
        # Space matched pearls on the flattened wrist ellipse.
        m=lp.Shape('Pearl bracelet')
        chain=[]
        for j in range(15):
            a=tau*j/15
            p=(77+11.7*sin(a),15.25*cos(a),399.5+1.6*sin(a+.44))
            chain.append(p)
            pearl(m,p,2.71 if j%5!=2 else 2.53,'pearl' if j%5!=2 else 'brass')
        limbs._piping(m,chain,.73,'gold',True,5)
        self.finish(m,'arm',False)

    def shoes(self):
        self.colours.update(leather='FFF9EC',binding='E8D0AA',heel='B38968',rubber='C09E7D',
                            rim='DBB573',light='FFF4C4',shadow='DBB99A',gold='CC9052',
                            facet='F9DA9E',stone='FFF0C4',sole='956D4A',ink='E6D1A6',
                            navy='C8A986',pearl='FFFEF6')
        m=limbs._shoe()
        m.name='Daisy Mary Jane shoe'
        # Seat seven half-pearls on the front return and rim the clasp.
        for i in range(-3,4):
            t=i/3.
            pearl(m,(limbs.HIP+14.5*t,-44.6+5.3*t*t,27.85-3.21*t*t),2.32,'pearl')
        pearl(m,(limbs.HIP+18.43,-21.15,33.84),3.44,'brass')
        pearl(m,(limbs.HIP+20.42,-21.4,35.83),2.54,'pearl')
        self.finish(m,angle=53)
