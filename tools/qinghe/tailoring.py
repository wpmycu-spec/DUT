"""Shorts and trousers, cut as a forked mesh under a common waist."""
from math import sin,cos,tau,pi,exp
import lowpoly as lp
from limbs import _clamp as clamp, _piping, _loft, HIP
from portraits import ball


def fall(z):
    return exp(-z*z)


def ease(t):
    r=clamp(t)
    return r*r*(3-2*r)


def shorts_edge(style,hem,a):
    """The turn-up and the hidden skin cap follow the same shaped opening."""
    if style in ('pleat','dress'):return 363.
    if style=='track':return hem+6.+16.*max(0.,sin(a))**7
    if style=='denim':return hem+6.+5.1*sin(a)
    if style=='basket':return hem+20.*max(0.,-cos(a))**3
    return hem


class _Pattern(lp.Shape):
    """Sew both panels before Blender calculates the crotch and rise normals."""

    paired=None

    def single(self):
        # Any details added from here (button and zip) occur only once.
        self.paired=len(self.v),len(self.f),len(self.seams)

    def mirror(self):
        nv,nf,ns=self.paired or (len(self.v),len(self.f),len(self.seams))
        other=[]
        for i,(x,y,z) in enumerate(self.v[:nv]):
            if abs(x)<1.e-6:
                self.v[i]=(0.,y,z)
                other.append(i)
            else:
                other.append(len(self.v))
                self.v.append((-x,y,z))
        self.f+=[tuple(other[i] for i in reversed(f)) for f in self.f[:nf]]
        self.m+=self.m[:nf]
        self.uv+=[list(reversed(u)) for u in self.uv[:nf]]
        self.seams+=[(other[a],other[b]) for a,b in self.seams[:ns]]
        return self


def trousers(style,hem,male,*,under_pleats=False):
    fitted=style in ('pleat','dress')
    court=style in ('basket','track')
    shorts=hem>240
    jeans=style in ('cream','jeans','denim')
    skinny=style in ('chino','black','guard')
    cargo=style=='cargo'
    m=_Pattern('Practice shorts' if fitted else 'Shorts' if shorts else 'Tailored trousers')
    if male:
        waist=[(401,84,-46,50),(415,81,-46,51),(428,78,-44,48),
               (439,74,-43,46),(450,72,-42,44),(460,69,-40,43)]
    elif fitted:
        waist=[(401,76,-37,43),(416,75,-37,43),(435,70,-37,43),
               (459,60,-36,40),(474,57,-35,36),(492,51,-32,34)]
    else:
        waist=[(401,82,-45,52),(416,81,-45,52.2),(435,76,-44,49),
               (455,70,-42,45),(475,63,-40,41),(483,60,-39,40),
               (494,57,-38,39),(498,56,-37,38),(500,55.5,-37,38)]
    high=waist[-1][0]
    top=waist[0][0]
    if cargo:hem=56
    if style=='jeans':hem=51
    if style=='cream':hem=53
    cut_hem=hem
    if shorts:hem=shorts_edge(style,hem,0)
    # Height, lateral radius, front, back, offset from the hip joint.
    # Leave room for the quadriceps, then taper gently past the kneecap.
    loose=1.75 if style in ('jeans','cream','cargo') else 0.
    legs=[(378,38.6,-40,40,-.9),(361,39.5,-43.5,41.5,-.85),
          (345,39.5,-44.1,40.7,-.9),(323,38.5,-42.8,39.4,-.95),
          (300,36.7,-40.9,37.6,-.55),(274,33.3+loose,-36.4-loose,33.6+loose,-.5),
          (254,31.2+loose,-33.1-loose,31.+loose,-.4),(237,30.2+loose,-32.2-loose,30.2+loose,-.22),
          (218,29.5+loose,-29.3-loose,30.7+loose,0.),(197,29.2+loose,-26.7-loose,32.8+loose,.37),
          (176,28.9+loose,-25.4-loose,33.5+loose,1.1),(152,27.6+loose,-24.5-loose,33.1+loose,1.88),
          (118,25.4+loose,-23.8-loose,30.5+loose,1.58),(92,24.6+loose,-23.3-loose,28.6+loose,.97),
          (74,24.2+loose,-24.3-loose,28.7+loose,.7),(57,24.45+loose,-25.7-loose,29.8+loose,.71),
          (39,25.+loose,-31.1-loose,31.+loose,.93)]
    if style=='basket':
        # Basketball shorts hang clear of the knee with a flared side panel.
        legs=[(345,41.6,-46.3,44.,-.6),(322,41.9,-46.1,43.6,-.33),
              (301,41.6,-45.4,43.4,.79),(281,41.4,-44.2,43.4,1.77),(262,41.2,-44.,43.7,2.67)]
    if fitted:
        legs=[(380,37.5,-40.2,39.9,-.87),(363,38.75,-41.8,40.3,-.87)]

    def waistpoint(a,z,delta=0.):
        w,f,b=lp.table(waist,z)
        x=sin(a)
        y=-cos(a)
        tuck=-.89*fall((a-.62)/.21)*fall((z-455)/20)
        fullness=1.4*fall((z-403)/27)*sin(2*a)**2
        return ((w+delta+tuck)*x,(b+f)*.5+((b-f)*.5+delta+tuck+fullness)*y,z)

    def point(a,z,r=0):
        w,f,b,x=lp.table(legs,z)
        v,c=sin(a),cos(a)
        # Spread the raised back hem of the basketball shorts over the
        # whole panel so the piping stays below the next ring, even in IK.
        edge=ease((hem+58-z)/50) if style=='basket' else ease((hem+32-z)/24)
        if shorts:
            scoop=shorts_edge(style,cut_hem,a)-hem
        else:
            scoop=(12.2 if style=='jeans' else 7.2 if style=='cream' else 4.)*max(0.,c)**2
        # The inner thigh must still have clearance in a close standing
        # stance. Flatten the double thickness of the cuff at the inseam.
        inside=max(0.,-v)**5
        if style=='basket':allowance=4.1+1.83*ease((345-z)/72)
        elif style=='denim':allowance=1.9
        elif style=='track':allowance=1.1
        elif fitted:allowance=0.
        else:allowance=1.98*ease((z-258)/45)
        x+=allowance*inside
        if shorts:r*=1.-.76*inside
        # Longitudinal folds under the waistband. Follow the grain of the
        # leg instead of letting the folds spiral continuously round it.
        wave=.71*sin(4*a-.014*z)+.52*cos(6*a+.017*z)+.27*sin(9*a+.009*z)
        wrinkle=(.18 if fitted else .51 if shorts else .64)*wave
        if not shorts:
            if not male:w-=2.06*ease((188-z)/123)
            # A pair of shallow oblique folds release from behind the knee.
            # Use the same cut through the front so the patella stays rounded.
            k=z-222+12*v-4*c
            t=z-79-9*v-2*c
            bend=1.2*fall((k-12)/11)-1.44*fall(k/8)+.91*fall((k+12)/10)
            stack=1.06*fall((t-10)/9)-1.23*fall(t/7)+.84*fall((t+9)/8)
            weight=.68+.23*loose
            wrinkle+=weight*(bend*(.09+.71*(.5-.5*c)**2+.29*v*v)+stack*(.74+.26*c))
            wrinkle-=.82*fall((a-.13)/.19)*fall((z-317)/48)
            if skinny:wrinkle+=.86*fall((a+.04)/.14)*ease((z-92)/68)
            if cargo:
                gather=ease((98-z)/28)
                w+=(20.1-w)*gather
                f+=(-18.9-f)*gather
                b+=(21.3-b)*gather
        plus=wrinkle*(1.-.72*edge)+r
        h=z+scoop*edge+(.0 if fitted else .42*edge*sin(3*a+.56))
        return (HIP+x+(w+plus)*v,.5*(f+b)-(.5*(b-f)+plus)*c,h)

    n=32
    face=24
    angles=[-.25*pi+tau*j/n for j in range(n)]
    def row(z,r=0):
        return [point(a,z,r) for a in angles]
    # The two leg rings flare into the front and rear rise over the whole
    # upper thigh. Their inner quarter follows the curved inseam, with a
    # horizontal tangent on the underside and vertical tangents at the fly.
    start=hem+4 if fitted else 361 if shorts and style!='basket' else 345
    crotch=384 if fitted else 372 if shorts and style!='basket' else 367
    base=row(start)
    upper=[waistpoint(pi*j/face,top) for j in range(face+1)]
    front,back=upper[0][1],upper[-1][1]
    for j in range(face+1,n):
        u=pi*(j-face)/(n-face)
        upper.append((0.,.5*(back+front)+.5*(back-front)*cos(u),top-(top-crotch)*sin(u)))

    def saddle(t):
        result=[]
        for j,((x,y,z),(u,v,h)) in enumerate(zip(base,upper)):
            under=sin(pi*(j-face)/(n-face)) if j>face else 0.
            blend=ease(t)*(1.-under)+under*t
            rise=t+under*(sin(.5*pi*t)-t)
            # A little extra cloth along the seat and at the outseam.
            a=angles[j]
            room=sin(pi*t)**2*(1.25 if not fitted else .33)
            result.append((x+(u-x)*blend+room*max(0.,sin(a))**3,
                           y+(v-y)*blend+room*max(0.,-cos(a))**3,z+(h-z)*rise))
        return result
    count=3 if fitted else 5 if start==361 else 6
    panels=[upper]+[saddle(k/count) for k in range(count-1,0,-1)]

    # Sample the knee and instep at the support and the peak of each fold.
    levels=[z for z,*_ in legs]
    if not shorts:levels+=[264,246,228,208,187,83,65,49]
    if style=='chino':levels+=[58,62,69,78,85,89,99,109,133,166,215,223,234,255,273,291,335]
    if style=='jeans':levels+=[63,70,77,80,87,96,101,107,137,164,215,233,279,317]
    # Fold the cuff into the shell itself. A separate overlapping band
    # would slide through the fabric as the leg bends.
    if style=='denim':
        trim=[(15.,0.),(14.7,1.22),(14.,1.69),(13.,1.62),(2.83,1.67),
              (2.,1.65),(0.,1.6),(-1.,.6),(1.,-1.),(5.,-1.4)]
        colours=['seam','cuff','thread','cuff','thread','cuff','cuff','seam','pants']
    elif style in ('jeans','chino'):
        trim=[(8.,.15),(7.5,.34),(6.7,.58),(5.88,.74),(1.85,.75),
              (1.28,.75),(.63,.67),(.0,.09),(.26,-1.44),(5.,-1.8)]
        colours=['seam','cuff','thread','cuff','thread','cuff','cuff','seam','pants']
    else:
        trim=[(1.1,.25),(0.,.0),(.17,-1.6),(4.6,-1.83)]
        colours=['pants','thread' if court else 'seam','seam']
    steps=[start]+[z for z in sorted(levels,reverse=True) if hem+trim[0][0]+1.<z<start-2.]
    segments=[(z,.0) for z in steps]+[(hem+d,r) for d,r in trim]
    def cloth(i,j):
        k=i-count
        if k>=len(steps):return colours[k-len(steps)]
        if style=='basket' and 10<=j<14:return 'thread' if j in (10,13) else 'seam'
        if cargo and k>=0 and steps[k]<72:return 'seam'
        if j in (11,12) and skinny:return 'cuff'
        return 'pants'
    rows=panels+[row(z,r) for z,r in segments]
    cut=m.grid(rows,cloth)
    prev=cut[0][:face+1]
    for z,w,f,b in waist[1:]:
        nextrow=m.add([waistpoint(pi*j/face,z) for j in range(face+1)])
        for j in range(face):
            m.face([prev[j],nextrow[j],nextrow[j+1],prev[j+1]],cloth(0,j))
        prev=nextrow
    if fitted:
        if under_pleats:
            # Leave the leg opening sewn at its measured height. Ease the
            # front turn-up under the rising pleat, and taper the rear rise
            # into the narrower waistband above the seat.
            for i,(x,y,z) in enumerate(m.v):
                inset=.05*(1.-ease((z-375.)/22.)) if y<0. else 8./35.*ease((z-410.)/82.)
                m.v[i]=(x,y*(1.-inset),z)
        return m
    if court:
        _piping(m,row(hem+2.18,1.11),1.85 if style=='basket' else 2.35,'thread')
        # Follow the actual panel grid so the piping bends with the stripes.
        for j in ((12,) if style=='track' else (10,14)):
            a=pi*j/face
            path=[waistpoint(a,z,1.) for z,*_ in waist[1:] if z<high-17]
            path.reverse()
            path.extend((r[j][0]+1.12,r[j][1],r[j][2]) for r in rows[:-len(trim)])
            path.append(point(angles[j],hem+2,1.2))
            _piping(m,path,2.12 if style=='track' else 1.01,'thread',False)
    if jeans or court or cargo:
        topband=[(high-16,-.4),(high-16,1.28),(high-15.1,1.47),(high-14.4,1.31),
                 (high-2.7,1.43),(high-2.08,1.53),(high-.62,1.15),(high,-.76),(high-5,-2)]
        m.grid([[waistpoint(j*pi/24,z,r) for j in range(25)] for z,r in topband],
            lambda i,j:'thread' if i in (2,5) and jeans else 'seam' if i in (0,7) else 'cuff',close=False)
    if jeans or style=='chino':
        # Flat-felled outseam and one parallel line of topstitching.
        seam=[waistpoint(pi/2,z) for z,*_ in waist[:0:-1] if z<high-29]
        seam.extend(r[12] for r in rows[:-len(trim)])
        seam.append(point(pi/2,hem+trim[0][0],.5))
        m.grid([[(x+.64,y+d,z) for d in (-1.83,-.86,.81)] for x,y,z in seam],
               lambda i,j:'thread' if j==0 else 'seam',close=False)
        if style=='chino':return m
        # Eased pocket mouths, a stitched fly and a pentagonal back pocket.
        tube=lambda pts,r,c:_piping(m,pts,r,c,False,5)
        for gap in (0,2.65):
            tube([waistpoint(.62+.84*k/15,high-14.4-26*sin(k/15*pi*.5)-gap,1.07)
                  for k in range(16)],.62,'thread')
        for a in (.47,1.45,2.24):
            m.grid([[waistpoint(a+.067*t,z,r) for t,r in
                 [(-1,.82),(-1,2.12),(-.63,2.43),(.63,2.43),(1,2.12),(1,.89)]]
                 for z in (high-20,high-18,high-2.3,high-.5)],'cuff')
        u0=high-38
        def back(u,t,r):
            return waistpoint(2.48+u*.344,u0-45*t+8*abs(u)*t+3*u,r)
        rows=[[back(u,t,r) for u,r in ((-1,1),(-.95,2),(-.6,2.23),(0,2.54),(.6,2.2),(1,1.23))]
              for t in (0.,.058,.092,.43,.77,.94,.975,1.)]
        m.grid(rows,lambda i,j:'thread' if i in (1,5) else 'pants',close=False)
        if style=='denim':
            # Twin scalloped lines and copper rivets picked up by the
            # exposed back pockets of the cropped summer hoodie.
            for gap in (0.,.057):
                tube([back(u/10.,.51-.18*sin(abs(u)*.155)+gap,3.04)
                      for u in range(-9,10)],.49,'thread')
            for s in (-1.,1.):
                ball(m,back(s*.82,.115,2.61),(1.33,1.1,1.33),'brass',8)
        for s in (-1.,1.):
            tube([back(s*.94,i/6,2.27) for i in range(7)],.61,'thread')
    if cargo:
        # Functional bellows pocket, separate rolled cover flap and two studs.
        def tab(z,r,w):
            cx=83.+.04*(z-309.)
            return [(cx+d,t*w,z-2.63*t) for d,t in ((-6,-1),(r-2,-1),(r,-.89),(r,.89),(r-2,1),(-6,1),(-12,.7),(-12,-.7))]
        _loft(m,[tab(z,r,25) for z,r in [(286,2),(288,4),(292,7),(342,7),(347,5)]],
              ['seam','pants','cuff','seam'])
        _loft(m,[tab(z,r,26) for z,r in [(334,7),(335,9),(337,9),(351,8),(353,6)]],
              ['seam','thread','pants','seam'])
        for y in (-16,16):
            ball(m,(92.3,y,341),(.91,2.24,2.28),'ink',9)
    if jeans and (not male or style=='jeans'):
        m.single()
        length=34 if style=='jeans' else 65
        tube([waistpoint(.142*(1.-(i/13)**5),high-15-length*i/13,1.09) for i in range(14)],.76,'seam')
        if style=='jeans':
            tube([waistpoint(.173*(1.-(i/13)**5),high-15-(length+2)*i/13,1.12)
                  for i in range(14)],.55,'thread')
        tube([waistpoint(.006,high-15-(length-1)*i/8,.94) for i in range(9)],.71,'seam')
        if style=='denim':
            ball(m,(0.,-39.1,high-7.5),(3.22,1.67,3.22),'brass',10)
    return m
