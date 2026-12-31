"""予宁 — double-layer daisy voile and its formal embroidered train.

The petal embroidery is fitted to the same ruled surface as the dress. It
uses the existing cloth colour stream and does not need a separate shader.
"""
from math import cos, pi, sin, tau
from random import Random
import lowpoly as lp
from apparel import _Panel, _angles, _bell, _lerp, _ramp
from apparel_campus import collar_band, depth, disc, palette, section, tube

palette(sage='#CCD0B9',pea='#DBDDC5',sageThread='#AAAE91',leafShade='#838978',
        moss='#9A9F83',daisy='#FFFFFD',pistil='#FFC265',buttercup='#F69B33',
        flounce='#FFF6E6',lace='#F9E9D2',ivory='#FFFDFE',peony='#FFF4EF',
        snow='#F2F2FF',weddingThread='#D6D6EB',opal='#E7E7FA',champagne='#DEC190',
        silkShade='#C6BEC8',silk='#FFFCF8',whiteGold='#FFE7B0',seed='#FFD780')


def tones(bride):
    if bride:
        return 'snow','ivory','weddingThread','silkShade','silk','champagne','seed'
    return 'sage','pea','sageThread','leafShade','flounce','lace','pistil'


def blossom(m,surface,x,z,r,turn,dye='daisy',centre='pistil',count=6):
    """Raised petal edges over a closed back, in local cloth coordinates."""
    perimeter=[]; eye=[]
    for a in _angles(count):
        a+=turn
        for t,k,d in ((-.5,.455,.86),(-.225,.95,1.01),(.198,1.,1.05)):
            theta=a+t*tau/count
            perimeter.append((*surface(x+r*k*sin(theta),z+r*k*cos(theta),d),.97+.11*cos(theta)))
        eye.append((*surface(x+r*.326*sin(a-.5*tau/count),z+r*.326*cos(a-.5*tau/count),1.28),1.))
    # Gold-thread edge around the formal brocade petals.
    if centre=='seed':
        perimeter=[(*p[:3],.78+.09*p[3]) for p in perimeter]
    rim=m.add(perimeter)
    ids=m.add(eye)
    for i,j in enumerate(ids):
        q=(i+1)%count
        b=3*i
        m.face((j,rim[b],rim[b+1]),dye)
        m.face((j,rim[b+1],rim[b+2],ids[q]),dye)
        m.face((ids[q],rim[b+2],rim[(b+3)%len(rim)]),dye)
    m.tip(ids,surface(x,z,1.79),centre)
    m.tip(rim,surface(x,z,-.45),dye)


def bodice(bride):
    main,light,thread,shade,trim,edge,pollen=tones(bride)
    m=_Panel('Embroidered bodice' if bride else 'Gathered bodice')
    profile=[(487.,54.,-39.,38.),(496.,53.6,-40.,37.8),(502.,54.,-40.,37.5),
             (509.,54.,-40.,37.1),(518.,55.1,-41.,37.7),(530.,56.3,-42.,38.),
             (543.,59.5,-46.,38.5),(555.,63.,-53.,39.6),(567.,65.,-58.,40.),
             (576.,65.,-58.,40.),(587.,64.,-54.,39.8),(599.,65.,-49.,38.4)]
    def front(x,z):return depth(profile,x,z)
    n=60
    rows=[]
    for z,w,f,b in profile:
        row=[]
        for a in _angles(n):
            u,c=sin(a),cos(a)
            x,y,h=section(profile,z,a)
            p=sin(18*a+.011*z)+.54*cos(23*a-.013*z)
            relief=(.69+.38*_bell((z-505.)/16.))*p
            k=1.+.081*p-.14*abs(u)-.18*_bell((z-503)/10)-.09*_bell((z-542)/13)
            h-=max(0.,c)**9*_ramp((z-576)/24)*(12 if bride else 1.)
            row.append((x+u*relief,y-c*relief,h,k))
        rows.append(row)
    # The dipped centre front is edged with two gently rippled lace rows.
    count=len(rows)
    for w,f,b,z,cut,k in [(64,-49.,37.,619.,17.,.92),(63.5,-49.,36.,621.,17.7,1.),
                         (62.8,-48.5,35.,623.,17.8,1.),(61.,-47.,34.,625.,18.,1.),
                         (59.4,-45.,33.,626.,18.,.92),(56.,-42.,32.,626.,17.,.92),
                         (46.,-37.,28.,630.,14.,.95),(35.,-33.,25.,634.,9.,.96),
                         (26.,-29.,23.,636.,4.,.91)]:
        row=[]
        for j,a in enumerate(_angles(n)):
            u,c=sin(a),cos(a)
            plunge=_ramp((abs(c)-.456)/.29)
            # A square neckline in voile, a lobed sweetheart line in silk.
            h=z-cut*plunge-(8.5*max(c,0.)**11 if bride else 0.)*_ramp(cut/16)
            if bride:
                h+=3.9*_bell((abs(u)-.45)/.22)*_ramp(cut/14.)
            lace=w>58. and j%2
            if lace:h+=.91
            row.append((w*u,.5*(b+f-c*(b-f)),h,k-(.089 if lace else 0)))
        rows.append(row)
    def dye(i,j):
        if i<count-1:return main
        if i>=count+4:return 'skin'
        return (main,edge,trim,trim,edge)[i-count+1]
    ids=m.grid(rows,dye)
    collar_band(m,ids[0],ids[-1],False,n)
    if not bride:
        for x in (-6.72,6.72):
            tube(m,[(x,front(x,z)-1.1,z) for z,*_ in profile[1:]],.73,thread)
        for z in (518.,541.,564.,587.):
            disc(m,0,z,lambda x,z:front(x,z)-1.32,3.28,2.1,
                 ('leafShade','honey','flounce','cocoaBotanic'),10)
    else:
        for s in (-1,1):
            for i,(x,z,r) in enumerate(((13,578,7),(25,585,6),(36,587,5.18),
                                         (42,577,4.97),(29,565,4.66),(17,548,5.34))):
                blossom(m,lambda x,z,t:(x,front(x,z)-1.84-t,z),
                        s*x,z,r,.26*i,'silk',pollen,7)
            path=[(x*s,front(x,z)-1.36,z) for x,z in
                 ((4,505),(12,530),(17,547),(27,563),(37,578),(42,591))]
            tube(m,path,[.5,.64,.93,1.,.86,.55],'champagne',6)
        for z in (508.,520.,532.,544.,556.,568.,580.):
            disc(m,0,z,lambda x,z:front(x,z)-1.52,2.17,1.98,
                 ('champagne','silk','daisy','peony'),8)
    return m.finish(angle=77)


def flutter(bride):
    m=_Panel('Lace flutter sleeves')
    main,light,thread,shade,trim,edge,pollen=tones(bride)
    for s in (-1,1):
        for under in (False,True):
            rows=[]
            stations=([(537.,29.,29.,0.),(538.2,30.,30.,0.),(543.,29.6,29.6,0.),
                      (546.,28.5,28.9,0.),(554.,26.,27.,0.),(568.,23.5,24.5,0.),
                      (580.,22.4,23.6,0.)] if under else
                     [(552.,35.,35.,0.),(553.2,36.,36.,0.),(558.,34.8,35.,0.),
                      (559.4,34.1,34.5,0.),(570.,30.,31.,0.),(583.,27.1,28.8,0.),
                      (596.,25.4,27.,-1.),(606.,24.,26.,-3.),(615.,20.,23.,-7.),
                      (622.,15.,18.,-11.),(626.,10.,13.,-16.),(627.4,4.,7.,-19.)])
            hem=stations[0][0]
            for z,w,d,shift in stations:
                row=[]
                for a in _angles(32):
                    u,c=sin(a),cos(a)
                    gather=_ramp((624.-z)/(624.-hem))
                    p=sin(7*a+.018*z)+.47*cos(5*a-.028*z)
                    trim_wave=cos(7*a+.018*z)
                    amp=gather*(2.9 if under else 4.15)
                    h=z+gather*(3.3*u+3.3*trim_wave)+.46*p
                    t=p*amp
                    k=.92+.139*p+.16*u-(.126 if under else 0.)-.16*_bell((z-556)/8.)
                    row.append((s*(77+shift+(w+t)*u),-(d+t)*c,h,k))
                rows.append(row)
            first=rows[0]
            inner=[(s*77+(x-s*77)*.91,y*.91,z+1,.74) for x,y,z,k in first]
            inner2=[(s*77+(x-s*77)*.88,y*.88,z+6.,.72) for x,y,z,k in first]
            ids=m.grid([inner2,inner]+rows,lambda i,j:shade if i==0 else
                       edge if i in (1,2,4) else trim if i==3 else light if under else main)
            m.ladder(ids[0],shade)
            m.ladder(ids[-1],main)
            if not under:
                for a,h in ((-.22,573.),(.84,568.),(1.93,582.),(2.94,569.)):
                    def fit(offset,z,t):
                        angle=((a+offset/32.)/tau)%1.*32.
                        i=int(angle)
                        j=(i+1)%32
                        b=next(q for q,p in enumerate(stations) if p[0]>z)
                        u=(z-stations[b-1][0])/(stations[b][0]-stations[b-1][0])
                        x,y,h0=(_lerp(_lerp(rows[b-1][i][q],rows[b-1][j][q],angle-i),
                                    _lerp(rows[b][i][q],rows[b][j][q],angle-i),u) for q in range(3))
                        return x+s*(t+.4)*sin(a),y-(t+.4)*cos(a),h0
                    blossom(m,fit,0.,h,3.91,.23,'daisy',pollen,6)
    return m.finish('arm',angle=76)


def sash(bride):
    main,light,thread,shade,trim,edge,pollen=tones(bride)
    m=_Panel('Silk sash')
    rows=[]
    for z,w,h in [(490.,53.,39.),(489.7,57.4,42.1),(490.7,58.,43.),(493.,57.3,42.9),
                  (500.,56.9,42.3),(504.,57.,42.4),(505.4,56.9,42.),(505.5,53.,39.)]:
        rows.append([(w*sin(a),-h*cos(a),z+.5*cos(2*a),.96+.097*cos(3*a)) for a in _angles(40)])
    ids=m.grid(rows,lambda i,j:thread if i in (0,1,5,6) else trim if bride else main)
    m.return_edge(ids,shade)
    # The tied loops have an inward-facing shadow crease. Each end drapes
    # over the back pleats and twists as it falls.
    for s in (-1,1):
        loops=[]
        for t in (0,.12,.31,.57,.82,.95,1.):
            x=s*(3.+42*t)
            y=48.+7*sin(t*pi)-4*t
            z=497.+1.3*sin(t*pi)
            w=6+10*t
            loops.append([(x,y+v*(1.+t)+1.76*sin(u*pi),z+w*u-.84*v,.91+.061*v) for u,v in
                          ((-1.,1.),(-.79,2.8),(-.43,3.51),(-.05,1.),(.51,4.35),(.82,3.),
                           (1.,.5),(.8,-2.),(.37,-2.5),(0.,-1.6),(-.39,-2.41),(-.8,-2.))])
        m.loft(loops,lambda i,j:thread if j in (0,5) else light if j<6 else main,shade)
        tails=[]
        for t in (0.,.13,.29,.44,.59,.72,.85,.96,.98,1.):
            z=495.-(109. if s<0 else 102.)*t
            x=s*(4.5+15*t+3.2*sin(t*pi))
            y=51.+32.*t+3.8*sin(t*pi)
            tails.append([(x+s*(9+3.1*t)*u,y+v+4.5*sin(u*1.31+t*2.2),z+5.61*u*t,.98+.063*v)
                          for u,v in ((-1.,.66),(-.91,1.6),(-.4,2.),(0.,3.),(.45,2.),
                                      (.91,1.6),(1.,.66),(.91,-1),(.5,-1),(0.,-.67),(-.41,-1),(-.91,-1))])
        m.loft(tails,lambda i,j:thread if i==8 or j in (0,5) else light if j<6 else main,thread)
    rows=[]
    for z,w,d in ((488.,4.,4.),(489.,6.,5.),(497.,7.7,7.6),(505.,6.,6.),(506.,4.,4.)):
        rows.append([(*p,1.) for p in lp.oval(12,-w,w,52.-d,52.+d,z)])
    m.loft(rows,light,main)
    return m.finish('skirt',angle=68)


palette(cocoaBotanic='#915D3B')


def skirt(bride):
    m=_Panel('Cathedral train' if bride else 'Daisy voile')
    main,light,thread,shade,trim,edge,pollen=tones(bride)
    profile=[(16.,185.,174.,201.),(75.,175.,165.,181.),(120.,162.,154.,167.),
             (182.,144.,139.,145.),(220.,137.,132.,137.),(268.,127.,119.,123.),
             (310.,117.,107.,110.),(350.,107.,92.,95.),(387.,96.,78.,82.),
             (414.,87.,67.,72.),(440.,78.,58.,62.),(461.,69.,49.,54.),
             (480.,61.,43.,46.),(495.,55.,40.,41.)]
    rng=Random(12317)
    n=88
    for under in (True,False):
        bottom=(18. if bride else 184.) if under else (66. if bride else 228.)
        heights=[(bottom,0.),(bottom+1.3,.48),(bottom+5.6,.61),
                 (bottom+7.3,.27),(bottom+9.,0.),(bottom+15.,0.)]
        if under:
            heights+=[(bottom+39.,0.),(bottom+72.,0.),(bottom+109.,0.)]
        else:
            heights+=[(z,0.) for z,*_ in profile if z>bottom+21.]
        rows=[]
        for z,offset in heights:
            row=[]
            for a in _angles(n):
                u,c=sin(a),cos(a)
                spread=_ramp((495.-z)/220.)
                irregular=_ramp((bottom+112.-z)/100.)
                wave=3.18*sin(6*a+.57)+2.41*cos(4*a)+.99*sin(12*a)
                if not under:
                    wave+=11.9*sin(2*a+.97)+7.41*cos(4*a-.29)
                elif bride:
                    wave*=.35
                h=z+wave*irregular
                if bride and under:h=max(16.61,h)
                w,f,b=lp.table(profile,h)
                train=(94.*max(-c,0.)**4*_ramp((219.-z)/186.) if bride else 0.)
                if under:
                    w-=11.8; f-=11.8; b-=11.8
                    train*=.88
                # Different fall for each layer keeps the second lace edge
                # visible through the deep scallops of the overskirt.
                phase=13*a+.013*z+(.46 if under else .01)
                p=sin(phase)+.41*cos(7*a-.012*z)+.21*sin(21*a+.011*z)
                flute=(1.2+4.6*spread)*p
                h+=.58*cos(13*a+.013*z)*spread
                x=u*(w+offset+flute)
                y=.5*(b-f)-c*(.5*(f+b)+offset+flute)-min(c,0.)*train
                k=.928+.128*p+.051*cos(4*a)-.13*u*u-.168*_bell((z-485)/14)
                if under:k*=.81
                row.append((x,y,h,k))
            rows.append(row)
        # A narrow, continuous inner return runs beneath the outer petals.
        lining=[]
        for i in sorted({0,4,len(rows)-1,*range(6,len(rows)-1,2)}):
            shrink=.977 if i==0 else .893
            lining.append([(x*shrink,y*shrink,z+(.84 if i==0 else 0.),.65) for x,y,z,k in rows[i]])
        ids=m.grid(lining[::-1]+rows,lambda i,j:shade if i<len(lining)-1 else edge
                   if i-len(lining) in (-1,0,2) else trim if i==len(lining)+1 else thread
                   if i==len(lining)+3 else main)
        m.return_edge(ids,shade)

        def surface(a,z,d):
            # Bilinear evaluation on the actual deformed fabric. The
            # embroidery follows both the hem wave and its radial fluting.
            pos=(a/tau)%1.*n
            i=int(pos)
            j=(i+1)%n
            t=pos-i
            h=next((k for k in range(1,len(heights)) if heights[k][0]>=z),len(heights)-1)
            f=(z-heights[h-1][0])/(heights[h][0]-heights[h-1][0])
            x,y,z0=(_lerp(_lerp(rows[h-1][i][q],rows[h-1][j][q],t),
                          _lerp(rows[h][i][q],rows[h][j][q],t),f) for q in range(3))
            return x+d*sin(a),y-d*cos(a),z0+d*.16
        def flower(a,z,r):
            w=lp.table(profile,z)[0]
            def fit(x,h,t):
                return surface(a+x/w,h,t+.92)
            blossom(m,fit,0.,z,r,rng.uniform(0,tau),'silk' if bride else 'daisy',pollen,7 if bride else 6)
        if under:
            for i in range(18 if bride else 13):
                flower((i+.28)*tau/(18 if bride else 13),bottom+21.+rng.uniform(-5.,5.),
                       rng.uniform(3.1,5.))
        elif bride:
            # A second graduated row of gold-centred rosettes and a raised
            # scalloped embroidery thread along the full circumference.
            for i in range(30):
                a=i*tau/30.
                flower(a,bottom+24.,7.+1.6*cos(i*pi))
                if i%2==0:flower(a,bottom+61.,6.)
            for i in range(16):
                a=(i+.391)*tau/16.
                flower(a,192.+31.*cos(4*a),5.4)
                if i%2==0:flower(a,308.+23.*cos(3*a),4.4)
            for r in range(12):
                path=[surface(tau*(r+j/9.)/12.,bottom+39.+12.*cos(tau*j/9.),1.56) for j in range(10)]
                tube(m,path,.74,'champagne',6)
        else:
            for h,count,r in [(249,17,5.),(279,15,5.4),(311,14,6.1),(346,12,5.4),
                              (379,11,5.1),(411,8,5.1),(450,6,4.7)]:
                offset=rng.random()
                for j in range(count):
                    a=(j+offset+rng.uniform(-.29,.29))*tau/count
                    flower(a,h+rng.uniform(-9.,9.),r*rng.uniform(.65,1.34))
    return m.finish('skirt',angle=81)


def make(key):
    bride=key=='bride'
    return [bodice(bride),flutter(bride),skirt(bride),sash(bride)]
