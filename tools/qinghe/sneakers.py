"""Single positive-X court shoe. Dresser mirrors the mesh and assigns dyes."""
from math import cos, exp, pi, sin, tau
import lowpoly as lp
from limbs import HIP, _clamp, _piping, _toroid


# Y, lateral half-width and crown height above the floor.
_LAST=[(-80.,3.1,18.),(-79.,8.,20.3),(-76.,14.1,23.2),(-71.,19.6,25.3),
       (-65.,22.4,26.2),(-57.,23.8,27.1),(-52.,24.1,28.3),(-47.,24.,29.8),
       (-42.,23.7,32.1),(-36.,23.3,35.7),(-31.,22.6,39.8),(-26.,21.8,44.4),
       (-22.,21.3,47.6),(-18.,21.,47.8),(-13.,20.7,44.7),(-6.,20.5,42.3),
       (0.,20.6,40.8),(8.,20.4,41.1),(15.,19.3,42.8),(21.,16.8,44.9),
       (25.,12.6,44.8),(27.,8.,43.6),(27.9,3.5,42.2)]


def _bell(t):
    return exp(-t*t)


def _arch(y):
    return _clamp((-y-58.)/23.)**2*4.16+1.61*_bell((y+11.)/10.)


def _shift(y):
    return 1.45*_bell((y+15.)/20.)-1.17*_bell((y+69.)/13.)


def _sole(m,leather):
    edge=[p for i,p in enumerate(_LAST) if i not in (5,7,9,11,13,15,17)]
    contour=[(s*w,y) for s in (1,-1) for y,w,z in (edge if s==1 else edge[::-1])]
    rows=[]
    for spread,h in ((.964,0.),(1.018,.61),(1.036,2.6),(1.038,3.6),
                     (1.036,4.45),(1.022,9.55),(1.018,10.4),(1.,11.4),(.958,11.65)):
        row=[]
        for x,y in contour:
            z=_arch(y)*(1.-h/23.)+h*(.84 if leather else 1.)
            if h==0 and (y>=12 or -56<=y<=-35):z=0.
            row.append((HIP+x*spread+_shift(y),-24.+(y+24.)*spread,z))
        rows.append(row)
    def material(i,j):
        k=min(j,len(contour)-1-j)
        if i<=2:return 'sole' if k<6 or k>=10 else 'accent'
        if i==3 or i==6:return 'welt'
        if i==7:return 'lace' if leather else 'quarter'
        return 'white'
    ids=m.grid(rows,material)
    m.ladder(ids[0],'sole')
    m.ladder(ids[-1],'quarter')


def last(style,male=False):
    leather=style in ('guard','chenzhou')
    alpine=style=='wenyu'
    cherry=style=='taotao'
    high=style in ('wenyu','linyue','jiangxu') or cherry
    ankle=13.65 if cherry else 11. if alpine else 6. if high else 0.
    m=lp.Shape('Service oxford' if leather else 'Trail shoe' if alpine else 'Campus tennis shoe')
    _sole(m,leather)

    def xyz(y,u,d=0.):
        w,h=lp.table(_LAST,y)
        h+=ankle*_clamp((y+46.)/27.)
        base=9.+.34*_arch(y)
        z=base+(h-base)*max(0.,1.-abs(u)**2.9)**.54
        return HIP+_shift(y)+u*w,y,z+d

    # Shared grid columns wrap from the welt over the rounded instep.
    rows=[]
    for y,w,h in _LAST:
        t=_clamp((y+35)/58)
        seam=.992-.191*t
        side=[1.,(1+seam)*.5,seam,seam-.038,(seam+.61)*.5,.61,.41,.2]
        row=[xyz(y,u) for u in [-u for u in side]+[0.]+side[::-1]]
        rows.append(row+[(HIP+_shift(y),y,8.)])
    def upper(i,j):
        if j>=16:return 'quarter'
        k=min(j,15-j)
        if cherry:
            if i<3 or i<6 and k<5:return 'accent'
            if i==6:return 'welt'
            if i>=19 or i>14 and 13+i-k*2>30:return 'accent'
            if 7<=i<=14 and 2<=k<=5:return 'accent' if k>=4 else 'welt'
            return 'quarter'
        if style=='xiacheng':
            if i<6:return 'accent' if k<=2 else 'toe'
            if k<2 or i>=20:return 'accent'
            if k==2 or (k==5 and 7<=i<=13):return 'welt'
            return 'quarter'
        if i<=4:return 'toe'
        if i==5:return 'welt'
        if leather:return 'quarter'
        if i>=21:return 'accent'
        if i>=9 and k<2:return 'accent'
        if i>=9 and k==2:return 'welt'
        if 6<=i<13 and k==5:return 'welt'
        return 'quarter'
    ids=m.grid(rows,upper)
    m.tip(ids[0],(HIP-1.,-80.5,12.),'toe')
    m.tip(ids[-1],(HIP,28.28,19.),'accent')
    # Padded heel cup with a rolled bevel and dark ankle lining.
    rows=[]
    for w,f,b,r in [(19.1,-23.,25.,-6.),(20.,-24.,26.,-2.7),(20.,-24.,26.,-.9),
                    (18.7,-23.,25.,1.),(16.3,-21.3,23.8,1.7),(14.8,-20.4,22.,.43),
                    (14.6,-20.,21.,-4.7)]:
        row=[]
        for j,(x,y,_) in enumerate(lp.oval(20,HIP-w,HIP+w,f,b,0.,2.36)):
            c=cos(tau*j/20)
            z=39.+8.2*max(c,0.)**2+6.6*max(-c,0.)**2+r+ankle
            row.append((x,y,z))
        rows.append(row)
    _toroid(m,rows,['quarter','welt','accent','accent','quarter','welt','quarter'])
    rows=[]
    for y,d in [(-54,.16),(-51,.63),(-45,.84),(-37,1.1),(-31,1.48),
                (-24,2.39),(-21,3.61),(-19,5.3),(-18,6.45)]:
        cuts=[(-.49,-.14),(-.42,.5),(-.21,.89),(0.,1.),(.21,.89),(.42,.5),
              (.49,-.14),(.41,-1.),(.12,-1.4),(-.12,-1.4),(-.41,-1.)]
        rows.append([xyz(y,u,p+d) for u,p in cuts])
    ids=m.grid(rows,lambda i,j:'accent' if 5<=i<=6 and 1<=j<=4 else 'quarter')
    for ring in (ids[0],ids[-1]):
        m.tip(ring,tuple(sum(m.v[i][k] for i in ring)/len(ring) for k in range(3)),'welt')
    for side in (-1,1):
        _piping(m,[xyz(y,side*.596,.58) for y in (-54.,-46.,-38.,-31.,-24.,-18.)],
                .72,'welt',False,5)
        if not leather:
            path=[]
            for y in (-35.,-28.,-19.,-10.,0.,11.,19.,23.):
                u=.992-.191*_clamp((y+35.)/58.)
                x,y,z=xyz(y,side*u)
                path.append((x+side*.69,y,z))
            _piping(m,path,.93,'accent',False,5)
            if high:
                for y0 in (-45.,-37.):
                    _piping(m,[xyz(y0+t*9.,side*(.7+.26*t),.77) for t in (0.,.3,.61,1.)],
                            1.41,'accent',False,5)
            if cherry:
                # A heel counter in two layers. Take the top row of red
                # eyelets round the tongue instead of ending at the arch.
                for j in (0,1):
                    path=[xyz(y,side*(u+.042*j),.96) for y,u in (
                        (-17,.627),(-11,.712),(-3,.774),(8,.812),(14,.817),(21,.827))]
                    _piping(m,path,1.19 if not j else .66,'accent' if not j else 'welt',False,6)
                for y in (-49.,-41.,-33.,-25.,-20.):
                    path=[xyz(y+1.51*cos(t*pi/4),side*(.504+.065*sin(t*pi/4)),.97)
                          for t in range(8)]
                    _piping(m,path,.53,'insignia',True,5)
            if style=='xiacheng':
                # Cream inlay follows the last, returning to a narrow
                # piped edge below the eyelets. No floating decal plane.
                lower=[]
                for y,u in ((-48,.883),(-40,.916),(-34,.944),(-28,.956),
                            (-19,.934),(-11,.89),(-5,.87),(4,.875),(11,.878),(17,.838)):
                    lower.append((y,side*u))
                for track in range(2):
                    path=[]
                    for i,(y,u) in enumerate(lower):
                        x,_,z=xyz(y,u)
                        h=z+(.28 if not track else .87)
                        path.append((x+side*(.87 if not track else 1.28),y,h))
                    w=1.73 if not track else 1.14
                    _piping(m,path,w,'welt' if not track else 'insignia',False,6)
                for i,y in enumerate((-49.,-41.,-33.,-25.,-20.)):
                    path=[xyz(y+1.65*cos(t*2*pi/8),side*(.483+.067*sin(t*2*pi/8)),1.15)
                          for t in range(8)]
                    _piping(m,path,.59,'welt',True,4)
    # Laces share the instep function. Alternate under/over heights.
    lace_rows=[-49.,-41.,-33.,-25.,-20.]
    for a,b in zip(lace_rows,lace_rows[1:]):
        for side in (-1,1):
            path=[]
            for t in (0.,.26,.5,.74,1.):
                y=a+(b-a)*t
                lift=1.12+_clamp((y+48.)/25.)*2.4
                lift+=sin(pi*t)*(1.39 if side>0 else 2.36)
                path.append(xyz(y,.49*side*(1.-2*t),lift))
            _piping(m,path,1.02 if leather else 1.28,'lace',False,5)
    if not leather:
        for s in (-1,1):
            path=[(HIP+s*u,y,z+ankle) for u,y,z in
                  ((0,-24,51),(6,-22,54),(13,-20,54.3),(17,-20,52.),(16,-22,49.),
                   (13,-24,48.),(7,-25,49.))]
            _piping(m,path,1.23,'lace',True,5)
            _piping(m,[(HIP+s*x,y,z+ankle) for x,y,z in
                     ((0,-24.,51.),(6.,-28.,50.),(14.,-31.,45.),(17.,-32.,39.))],
                    1.11,'lace',False,5)
    if cherry:
        # Padded wine-red tongue with a small enamel chevron over the laces.
        rows=[]
        for h,d,w in ((53,-25.,9.8),(59,-23.,10.3),(65,-22.,10.6),
                      (69,-20.1,10.6),(70,-19.4,9.5),(70.4,-19,7.7)):
            rows.append(lp.oval(16,HIP-w,HIP+w,d-1.93,d+2.42,h))
        g=m.grid(rows,'accent')
        m.ladder(g[0],'accent')
        m.ladder(g[-1],'accent')
        _piping(m,[(HIP+s*x,-24.+.205*(h-65.),h) for x,h,s in (
            (6,67,-1),(3.6,65,-1),(0,63.1,1),(3.6,65,1),(6,67,1))],.72,'insignia',False,6)
    if male:
        m.v[:]=[(HIP+(x-HIP)*1.047,y*1.032,z) for x,y,z in m.v]
    return m
