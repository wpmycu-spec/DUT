"""Box pleats, lined bell cuffs and a blue satin stole for the graduation gown."""
from math import asin,cos,exp,pi,sin
from apparel import _Panel,_angles
from apparel_campus import palette,tube
from yuning_dress import pearl
from alumna_pattern import cloth,ease,interpolate,sleeve


palette(dean='#24253F',seamNight='#151529',turned='#30324F',royalRib='#31539E',
        hoodSilk='#405DAA',badgeGround='#162C6C',stoleLight='#6684D0',
        lapelWhite='#FFF9EE',lapelShadow='#CFD0DE',copperGold='#B07939',
        heraldicGold='#F5CB77',sunGlint='#FFF0B2',pearlDrop='#FFFADF',throatTint='#FFE8DC',
        hose='#FFE7DC',sockCream='#FFF9F0',sockShadow='#E4D6CC',sockEdge='#DFB683')


def finish(m,part,angle=79):
    m.name='Alumna.'+m.name.split('.',1)[-1]
    return m.finish(part,angle=angle)


def shell(d):
    m=_Panel('Academic gown')
    rows=[]
    n=96
    levels=[211.,212.,214.,216.,219.,221.,223.,226.,236.,245.,258.,266.,277.,291.,
            310.,329.,350.,361.,381.,396.,409.,423.,438.,451.,464.,478.,491.,505.,
            518.,525.,535.,543.,556.,567.,580.,594.,604.,615.,627.,637.,649.,656.,660.]
    for i,z in enumerate(levels):
        r=(.37,1.,.89,.55,.2)[i]if i<5 else 0.
        rows.append([cloth(d,a,z,r) for a in _angles(n)])
    q=len(rows)
    for z,w,f,b in d['neck']:
        rows.append([(w*sin(a),.5*(b+f-(b-f)*cos(a)),z,.994-.131*max(0.,cos(a))*
                      exp(-((z-696.)/9.)**2)) for a in _angles(n)])
    returns=[]
    for idx in (0,3,5,7,8,10,12):
        scale=.99 if idx==0 else .963
        returns.append([(x*scale,y*scale,z+.63,k*.91) for x,y,z,k in rows[idx]])
    p=len(returns)
    def dye(i,j):
        if i<p-1:return 'seamNight'
        if i-p in (-1,0,2):return 'turned'
        if i-p==3:return 'royalRib'
        if i-p==5:return 'heraldicGold'
        if i>=p+q:return 'throatTint'
        if j in (0,n-1) and i>=p+7:return 'turned'
        if i>=p+q-1:return 'lapelShadow'
        return 'dean'
    ids=m.grid(returns[::-1]+rows,dye)
    m.ladder(ids[-1],'throatTint')
    return finish(m,'robe')


def stole(d):
    m=_Panel('Satin stole')
    def at(x,z,t=0.,back=False):
        w=interpolate(d['robe']+d['neck'],z)[0]
        a=asin(max(-.999,min(.999,x/w)))
        if back:a=pi-a
        if z<=660.:
            y=cloth(d,a,z)[1]
        else:
            _,f,b=interpolate(d['robe']+d['neck'],z)
            y=(b+f-(b-f)*cos(a))*.5
        return x,y+(t if back else -t),z
    def paper(rows,tone,weight=0.):
        ids=[m.add([(*p,1.+weight*sin(j*.7))for j,p in enumerate(row)])for row in rows]
        for i,(a,b) in enumerate(zip(ids,ids[1:])):
            for j in range(len(a)-1):
                m.face((a[j],a[j+1],b[j+1],b[j]),tone(i,j) if callable(tone) else tone)
    # A separate shirt panel emerges inside the facing. Its tip and
    # buttons follow the same curving centre line as the open placket.
    shirt=[]
    for i in range(25):
        t=i/24.
        z=548.+116.4*t
        w=3.+25.1*t**.84
        shirt.append([at(x*w/10.,z,2.2+.45*cos(x*.77))for x in range(-10,11)])
    paper(shirt,lambda i,j:'lapelShadow'if j in (8,11)else 'lapelWhite',.022)
    cols=(0.,.028,.077,.123,.264,.41,.57,.69,.81,.888,.946,.978,1.)
    # Both satin fronts turn over the shoulders. Each return meets its
    # partner at the middle of the broad, triangular back.
    for side in (-1,1):
        silk=[]
        for i in range(36):
            t=i/35.
            z=543.7+116.3*t
            left=.31+20.6*t**.86
            right=3.66+42.2*sin(t*pi*.51)**.94
            silk.append([at(side*(left+(right-left)*u),z,
                         4.74+.69*sin(pi*u)+1.19*sin(2.1*pi*u+.33*t))for u in cols])
        for i in range(1,7):
            f=i/7.
            row=[]
            for u,p in zip(cols,silk[35]):
                q=at(p[0],660.,5.3,True)
                row.append((p[0],(1.-f)*p[1]+f*q[1],660.+(12.6-10.*u)*sin(f*pi)))
            silk.append(row)
        for i in range(33):
            t=(32-i)/32.
            z=561.+99.*t
            left=20.9*ease((t-.67)/.33)
            right=3.7+42.18*sin(.51*pi*t)**.92
            silk.append([at(side*(left+(right-left)*u),z,
                         5.27+.76*sin(pi*u)+1.12*sin(2.1*pi*u+.26*t),True)for u in cols])
        def edge(i,j):
            if j==0 and i<52 or j==11:return 'badgeGround'
            if j==9 or j==1 and i<52:return 'heraldicGold'
            if j==10 or j==2 and i<52:return 'stoleLight'
            return 'hoodSilk'
        paper(silk,edge,.071)
        # A narrow cord rolls the outside edge, including its rounded turn.
        tube(m,[row[-1] for row in silk],.95,'royalRib',6)
        # Folded collar leaves. Rays meet at the ribbon knot.
        collar=[]
        for j in range(11):
            t=j/10.
            row=[]
            for i in range(10):
                u=i/9.
                x=side*(-.13+(20.3-.7*t)*u+12.*t*(1.-u))
                z=664.-1.4*u-t*(16.+19.1*sin(pi*u*.75)+3.4*u)
                row.append(at(x,z,5.72+2.57*sin(pi*t)+.73*sin(pi*u)))
            collar.append(row)
        paper(collar,lambda i,j:'lapelShadow' if i==9 else 'lapelWhite',.022)
        # Fluted miniature bow and its tapered swallow tails.
        loop=[]
        for i in range(12):
            t=i/11.
            x=side*(2.+18.2*sin(t*1.83))
            row=[]
            for j in range(11):
                u=j/10.
                z=633.4+(2.1+6.24*t**.79)*(u*2.-1.)+1.46*t
                row.append(at(x,z,9.1+2.81*sin(3.*pi*u+.2)*sin(t*1.91)+5.17*sin(pi*t)))
            loop.append(row)
        paper(loop,lambda i,j:'heraldicGold' if i==9 else 'royalRib',.09)
        ribbon=[]
        for i in range(10):
            t=i/9.
            row=[]
            for j in range(7):
                u=j/6.
                x=side*(.53+3.1*t+6.21*u+1.11*sin(t*pi))
                z=633.8-37.*t+5.1*t**9*sin(u*pi)
                row.append(at(x,z,8.87+1.43*cos(2.*pi*u)-3.*t))
            ribbon.append(row)
        paper(ribbon,lambda i,j:'heraldicGold' if j==5 else 'hoodSilk',.1)
    pearl(m,at(0.,633.7,13.),5.42,'copperGold','heraldicGold')
    pearl(m,at(0.,633.7,16.6),3.51,'pearlDrop','sunGlint')
    # Heraldic shield, gold rim, open book and small star on the left.
    rim=[(22.,602.),(30.,604.),(38.,602.),(37.,594.),(34.6,589.5),
         (30.,586.),(25.4,589.5),(23.,594.)]
    loops=[]
    for f,t in ((1.,8.7),(.962,9.2),(.838,9.7),(.787,9.5),(.16,9.7)):
        loops.append([at(25.1+(x-30.)*f,600.+(z-596.)*f,t-1.43)for x,z in rim])
    rings=m.grid(loops,lambda i,j:('copperGold','heraldicGold','sunGlint','badgeGround')[i])
    m.ladder(rings[-1],'badgeGround')
    for side in (-1,1):
        tube(m,[at(25.1+side*x,z+4.,9.32)for x,z in [(0.,593.),(2.,594.),(4.,594.)]],
             .54,'heraldicGold',5)
    pearl(m,at(25.1,602.,9.31),2.07,'heraldicGold','sunGlint')
    for z in (543.,522.,501.,480.):
        x,y,z=at(0,z,1.9)
        pearl(m,(x,y,z),3.3,'copperGold','heraldicGold')
        pearl(m,(x,y-1.59,z+.23),2.56,'heraldicGold','sunGlint')
    return finish(m,'robe')


def sleeves(d):
    m=_Panel('Bell sleeves')
    levels=[453.,454.,456.,458.,460.,465.,469.,471.,473.,475.,477.,482.,492.,
            505.,516.,523.,530.,536.,543.,551.,560.,572.,586.,602.,614.,627.,
            638.,645.,650.,654.,657.,660.,662.]
    n=40
    for sign in (-1,1):
        rows=[]
        for z in levels:
            cx,cy,w,r=sleeve(d,z)
            row=[]
            for a in _angles(n):
                u,c=sin(a),cos(a)
                fold=sin(8*a+.016*z)+.4*cos(5*a-.041*z)
                pressure=ease((523.-z)/63.)
                q=(.51+1.44*pressure)*fold
                x=cx+(w+q)*u*(1.-.37*ease((-u-.34)/.56)*pressure)
                # Tuck the inside quadrant away from the high pedal.
                backfold=ease((-c-.08)/.65)*ease((.67-u)/.81)*ease((538.-z)/54.)
                y=cy-(r+q)*c-11.2*backfold
                h=z+.163*u*w+.11*c*r*pressure+8.7*ease((-u-c-.27)/.73)*pressure
                row.append((x,y,h,.964+.121*fold-.118*max(0.,-u)**2))
            rows.append(row)
        lining=[]
        for i,q in ((0,.967),(4,.919),(8,.884),(12,.772)):
            cx,cy,_,_=sleeve(d,levels[i])
            row=[(cx+(x-cx)*q,cy+(y-cy)*q,h+.63,k*.73) for x,y,h,k in rows[i]]
            lining.append(row)
        def dye(i,j):
            if i<3:return 'seamNight'
            if i<6:return 'turned'
            if i in (6,11):return 'heraldicGold'
            if i in (7,10,12):return 'stoleLight'
            if i in (8,9,13):return 'royalRib'
            return 'dean'
        # Shape both sides of the facing together. Only the inner back
        # corner passes the rising knee on the first pedal stroke.
        def turn(x,y,z,k):
            gate=ease((523.-z)/42.)*ease((103.-x)/16.)*ease((y+14.)/19.)
            return sign*(x+1.8*gate),y-2.2*gate,z,k
        ids=m.grid([[turn(*p)for p in row]for row in lining[::-1]+rows],dye)
        m.ladder(ids[-1],'dean')
    return finish(m,'bell')


def legs():
    # One continuous surface through the stocking top and bare shin.
    m=_Panel('Anatomical leg')
    profile=[(25.,12.,-10.,20.,26.),(44.,12.9,-7.,26.,26.),(53.,13.,-6.,27.,26.),
             (64.,12.,-5.,25.,26.),(74.,11.8,-4.,24.,26.),(84.,12.,-4.,24.,26.),
             (91.,12.5,-4.7,24.5,26.),(96.,13.4,-5.,25.,26.),(98.,13.75,-5.4,25.3,26.),
             (100.,13.75,-5.3,25.3,26.),(102.,13.36,-5.,25.,26.),(102.,12.,-4.,24.,26.),
             (114.,12.2,-5.,24.5,26.),(135.,13.6,-7.,26.,26.4),(155.,15.9,-10.4,28.,26.6),
             (181.,17.7,-13.,29.1,26.83),(203.,18.1,-15.3,27.2,27.),
             (221.,17.8,-17.,23.5,27.),(240.,16.3,-21.,18.,27.),(257.,16.,-23.,15.,27.),
             (266.,16.8,-24.,14.,27.),(278.,17.3,-23.,14.,27.),
             (297.,18.6,-21.,17.,27.),(321.,19.,-20.,18.,28.),
             (346.,18.7,-19.,18.,29.),(372.,18.3,-17.,16.,30.),
             (392.,16.,-14.,13.,31.)]
    for s in (-1,1):
        rows=[]
        for z,w,f,b,cx in profile:
            row=[]
            for j,a in enumerate(_angles(32)):
                rib=.4*(j%2)*ease((z-52.)/18.)*ease((105.-z)/6.)
                x=cx+(w+rib)*sin(a)
                y=(b+f-(b-f+2.*rib)*cos(a))*.5
                shadow=.97-.168*ease((z-154.)/86.)-.055*max(0.,-sin(a))**2
                row.append((s*x,y,z,shadow+.061*rib))
            rows.append(row)
        def dye(i,j):
            if i<6:return 'sockCream'
            if i in (6,9):return 'sockShadow'
            if i==8:return 'sockEdge'
            if i==7:return 'sockCream'
            if i==10:return 'sockShadow'
            return 'hose'
        ids=m.grid(rows,dye)
        m.ladder(ids[0],'sockCream')
        m.ladder(ids[-1],'hose')
    return finish(m,'stocking')


def pin():
    """A small gilt leaf and star over the right temple, opposite the tassel."""
    m=_Panel('North star clip')
    tube(m,[(-39.,-57.8,759.),(-43.6,-55.8,759.6),(-50.,-52.6,762.5),
            (-54.,-49.,765.4),(-57.6,-43.4,768.1)],.89,'heraldicGold',6)
    tube(m,[(-40.,-57.,757.),(-45.,-54.,756.4),(-50.,-50.3,756.8),
            (-54.,-46.,758.1)],.69,'copperGold',5)
    ring=[]
    for i in range(10):
        a=i*pi/5.-.19
        r=4.31 if i%2==0 else 2.01
        x=r*sin(a)
        ring.append((-43.+.8*x,-56.8-.57*x,759.+r*cos(a)))
    edge=m.add(ring)
    m.tip(edge,(-44.2,-58.3,759.3),'sunGlint')
    m.tip(edge,(-42.,-55.1,758.9),'heraldicGold')
    pearl(m,(-51.9,-49.9,763.65),1.45,'pearlDrop','sunGlint')
    return finish(m,'crown')
