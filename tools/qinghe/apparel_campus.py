"""Campus garment blocks: loose T-shirts, collegiate jersey and hooded jacket."""
from math import asin, cos, pi, sin, tau
from mathutils import Vector
import lowpoly as lp
from apparel import COLORS, _Panel, _angles, _bell, _coat, _depth, _hardware, _lerp, _ramp


def palette(**colors):
    COLORS.update({'QH.'+key:value for key,value in colors.items()})


palette(butter='#FFE2A1',canary='#FFDB91',honeyEdge='#CC9650',
        butterShadow='#B67B3B',vanilla='#FFF0BA',porcelain='#FFFCFA',
        fleece='#FFFAF8',ash='#E6DEE2',mist='#CAC0C6',leather='#87522E',
        court='#294D49',net='#2B5552',pine='#193936',clover='#406861',
        stripe='#F8EFDE',oat='#E0C89C',ball='#FF942D',rubber='#532819',
        marigold='#F97320',dijon='#FFCA70',gloss='#FFF2BE')


def tube(m,path,r,dye,sides=6):
    """Sweep a thin trim and carry the same transverse edge around corners."""
    path=list(map(Vector,path))
    axis=Vector((0,-1,0))
    rows=[]
    for i,p in enumerate(path):
        direction=(path[min(i+1,len(path)-1)]-path[max(0,i-1)]).normalized()
        axis=(axis-direction*axis.dot(direction)).normalized()
        if axis.length<.01:
            axis=direction.orthogonal().normalized()
        other=direction.cross(axis)
        width=r if isinstance(r,(float,int)) else r[i]
        rows.append([(*(p+width*(axis*cos(a)+other*sin(a))),.98+.19*cos(a+.18)) for a in _angles(sides)])
    if sides%2:
        ids=m.grid(rows,dye)
        m.tip(ids[0],path[0],dye)
        m.tip(ids[-1],path[-1],dye)
    else:
        m.loft(rows,dye,dye)


def disc(m,x,z,front,r,depth,colors,n=10):
    rows=[]
    for scale,rise in ((.95,-.4),(1.,.09),(.926,.61),(.75,.89),(.55,.88)):
        row=[]
        for a in _angles(n):
            xx=x+r*scale*sin(a)
            zz=z+r*scale*cos(a)
            row.append((xx,front(xx,zz)-rise*depth,zz,1+.21*cos(a+.44)))
        rows.append(row)
    ids=m.grid(rows,lambda i,j:colors[i])
    m.tip(ids[0],(x,front(x,z)+.47*depth,z),colors[0])
    m.tip(ids[-1],(x,front(x,z)-depth,z),colors[-1])


# Full cross-sections are used by both the open jacket and the round-neck
# tees. A garment can then place patch seams in its own, unposed space.
def section(profile,z,a):
    w,f,b=lp.table(profile,z)[:3]
    return w*sin(a),(f+b-(b-f)*cos(a))*.5,z


def depth(profile,x,z):
    w=lp.table(profile,z)[0]
    return section(profile,z,asin(min(1.,max(-1.,x/w))))[1]


def collar_band(m,start,neck,male=False,n=48):
    """Close the clavicle into the neck with common rings through the throat."""
    mult=1.145 if male else 1.
    rings=[]
    for z,w,f,b,k in ((635,20,-21,20,.91),(645,17.2,-19.5,19,.95),
                      (656,16.8,-18.7,18,.94),(674,18.6,-21,19,.75),(693,21,-24,16,.71)):
        rings.append([(*p,k) for p in lp.oval(n,-w*mult,w*mult,f*mult,b*mult,z)])
    ids=m.grid(rings,'skin')
    m.return_edge([ids[0],neck],'skin')
    m.ladder(ids[-1],'skin')
    if start is not None:m.ladder(start,'ash')


def cap_ring(rx,front,back,z,dip,k,n=48,roll=0.):
    """A shallow U-shaped neck edge arcing from collarbone to nape."""
    row=[]
    for a in _angles(n):
        c=cos(a)
        row.append((rx*sin(a),.5*(front+back-c*(back-front)),
                    z-dip*max(c,0.)**2+roll*cos(2*a),k-.066*sin(a)**2))
    return row


def tee(male=False):
    m=_Panel('Combed cotton tee')
    if not male:
        body=[(486,49,-32,31),(493,50,-33,32),(498,51,-34,33),(501,52,-36,34),
              (504,55,-42.3,35),(509,54.7,-41,36),(513,55,-40,36),
              (524,55,-41,36),(538,56,-43,36),(551,60,-48,37),(566,63,-56,39),
              (575,64,-56,39),(588,62,-52,39),(598,62,-48,38),
              (607,64,-42,35),(614,63,-38,33),(620,58,-35,31)]
    else:
        body=[(425,81,-48.7,54),(426,81.5,-49.5,54.6),(428,82,-50,55),(438,80.8,-49,54),
              (439.3,80.3,-48.6,54),(443,80.6,-49,53),(447,81,-49.3,52),(452,79,-48,51),
              (458,77,-47,49),(470,74,-45,47),(486,70,-44,44),(504,68,-44,43),
              (525,67,-43,42),(550,71,-45,43),(578,75,-48,44),(599,75,-46,42),
              (609,72,-43,40),(615,70,-40,37),(620,63,-36,34)]
    rows=[]
    for z,w,f,b in body:
        row=[]
        for a in _angles(48):
            u,c=sin(a),cos(a)
            fold=_bell((z-(455 if male else 509))/13)
            x,y,h=section(body,z,a)
            trace=sin(9*a+z*.128)+.38*cos(6*a-z*.23)
            k=.973+(.023+.054*fold)*trace-.14*_bell((z-612)/16)-.06*abs(u)
            if not male:k-=.17*_bell((abs(x)-25)/8)+.092*_bell((z-541)/16)
            dip=13.7*_ramp((z-588.)/32.)*max(0.,c)**2
            row.append((x+u*fold*trace*.86,y-c*fold*trace*1.68,z-dip+.32*fold*sin(3*a),k+.08*fold*trace))
        rows.append(row)
    n=len(rows)
    for rx,f,b,z,dip,k in ((51,-35.8,29,626,15.9,.94),(41,-36.2,27,631,17.6,.98),
                          (35,-35,25,635,20,.84),(34,-36,25,636.5,20.2,.95),
                          (30,-34,24,638,16.8,1.02),(29,-32,23,638,16,.83),
                          (25,-29,21,637,12.8,.96)):
        rows.append(cap_ring(rx,f,b,z,dip,k))
    def dye(i,j):
        if i==n+1:return 'mist'
        if i==n+2 or i==n+4:return 'ash'
        if i>=n+5:return 'skin'
        if male and i==3:return 'ash'
        return 'fleece'
    ids=m.grid(rows,dye)
    collar_band(m,ids[0],ids[-1],male)
    return m.finish()


def short_sleeves(main='fleece',edge='ash',lining='mist',male=False,hem=535,extra=0.,open_cuff=False):
    """Flared short sleeves, tipped shoulder seam and a separate return hem."""
    m=_Panel('Set in sleeves')
    w=(2.1 if male else 0.)+extra
    for s in (-1,1):
        rows=[]
        cuts=[(hem+11,25.2,25.5,.8),(hem+1.6,26.4,26.5,1.),(hem,28.4,28.7,1.1),
              (hem+.8,29.8,30.1,1),(hem+7.5,29.3,29.9,1),(hem+8.2,29.,29.6,1),
              (hem+10.,28.8,29.5,.8),(hem+13,28.2,29.1,.65),
              (562,26.,27.7,.6),(577,25.4,26.7,0),(589,25.4,26.4,0),
              (601,24,25,-1),(609,22.7,24,-3),(616,20,22,-6),
              (621,15,18,-10),(624,11,14,-14),(626,5,9,-18)]
        for z,rx,d,x0 in cuts:
            row=[]
            for a in _angles(28):
                u,c=sin(a),cos(a)
                loose=.69*sin(6*a+.054*z)+.82*cos(4*a-.013*z)+.34*sin(9*a)
                release=.86*_ramp((622-z)/75)
                p=loose*release
                crown=_bell((z-593)/18)
                h=z+(3.1*u+1.6*p)*_ramp((582-z)/37)+crown*(4.1*u-1.8*c)
                k=.939+.074*loose-.21*max(-u,0)+.07*c
                row.append((s*(77+x0+u*(rx+w+p)),-c*(d+w+p),h,k))
            rows.append(row)
        ids=m.grid(rows,lambda i,j:lining if i<=1 else edge if i in (2,4) else main)
        if not open_cuff:m.ladder(ids[0],lining)
        m.ladder(ids[-1],main)
    return m.finish('arm')


def hood():
    m=_Panel('Buttercream hood')
    # A folded shell from the front zipper to a deep, softly gathered
    # V between the shoulder blades. The centre seam follows the folds.
    half=[
        ((24,-48,599),(26,-47,605)),((24,-44,607),(34,-42,608)),
        ((23,-38,616),(44,-38,614)),((24,-28,630),(56,-28,619)),
        ((23,-15,640),(64,-14,621)),((23,0,644),(65,7,620)),
        ((23,15,647),(62,26,614)),((21,20,648),(56,40,605)),
        ((18,25,648),(47,50,591)),((13,29,647),(35,56,580)),
        ((7,30,647),(18,60,569)),((2,31,647),(1.7,61,565)),((.45,31,647),(.54,61,565))]
    cap=half+[((-a[0],a[1],a[2]),(-b[0],b[1],b[2])) for a,b in half[::-1]]
    rows=[]
    for a,b in cap:
        row=[]
        steps=[(0,.15),(.038,1.44),(.113,2.23),(.22,1.47),(.34,.6),(.46,2.2),
               (.54,3.1),(.68,3.8),(.79,2.31),(.94,2.),(1.,.14),(.98,-1.68),
               (.88,-2.82),(.61,-1.72),(.41,-1.4),(.23,-1.4),(.09,-1.32),(0,-1.1)]
        for t,d in steps:
            x,y,z=[_lerp(a[i],b[i],t) for i in range(3)]
            behind=_ramp((y-1)/21)
            if y<0:
                y=min(y,_depth(x,z,True)-2.1) if y < -19 else y
                y-=d*_ramp((-y-4)/27)
            else:
                y+=behind*(10*sin(t*pi)+d)
            z+=d*(1-_ramp((abs(y)-8)/27))-(1.74*sin(t*pi))*behind
            k=.97+.059*d-.14*_bell((t-.31)/.12)-.126*_bell((t-.71)/.16)
            row.append((x,y,z,k))
        rows.append(row)
    m.loft(rows,lambda i,j:'butterShadow' if j>=10 else 'honeyEdge' if i==len(half)-1
           else 'vanilla' if j in (0,1,9) else 'butter','canary')
    for s in (-1,1):
        # Detach the ties from the jacket along the chest. Their lower
        # segments hang nearly vertically and finish in brass sheaths.
        x=41*s
        tube(m,[(s*u,y,z) for u,y,z in [(37,-41,610),(39,-49,604),(42,-58,589),
               (43,-62,578),(43,-62,570),(42,-61,550),(41,-60,538)]],2.03,'porcelain',8)
        tube(m,[(x,-60,541),(x,-60,539),(x,-60,533),(x,-60,532)],
             [2.26,2.37,2.21,1.93],'sun',8)
        tube(m,[(x,-60,538),(x,-60,535.5)],2.41,'honeyEdge',8)
        disc(m,s*37.7,608,lambda x,z:-42.5,3.64,2.13,('honeyEdge','honey','crown','honeyEdge'))
    return m.finish()


def varsity():
    m=_Panel('Pine basketball jersey')
    profile=[(416,84,-51,54),(417.7,84.7,-52,54.7),(420,84.5,-52.6,55),
             (422.5,84,-52.2,55),(423.4,84,-52.5,55),(426.5,83.8,-52.8,55),
             (428.5,83.4,-52,54),(431,82.5,-51,54),(437,83,-52,55),
             (444,83.3,-53,55),(452,80.6,-52,53.5),(460,78.5,-50.5,52),
             (474,76,-49,49.8),(491,74,-48,47),(513,71.5,-46,46),
             (533,71,-46,45),(548,73,-48,45.3),(560,75,-49.5,46),
             (574,76.3,-51,46),(590,77,-50.8,45.2),(603,76,-46,43),
             (612,75.6,-42.2,39.5),(620,74,-39,36.5),(626,68,-35,34),(630,59,-34,31)]
    columns=[0,.12,.24,.36,.48,.59,.70,.78,.82,.93,.96,1.09,1.24,1.4,pi/2]
    angles=columns+[pi-x for x in columns[-2::-1]]
    angles+=[tau-a for a in angles[-2:0:-1]]
    count=len(angles)
    n=len(profile)
    def warp(a,z):
        u,c=sin(a),cos(a)
        tuck=_ramp((475-z)/28)*_ramp((z-423)/12)
        crimp=(sin(.24*z+4.2*u)+cos(.165*z-9*u))*.71
        fold=sin(13*a+.007*z)+.36*cos(8*a-.039*z)
        high=_ramp((z-558)/47)
        return 1.99*tuck*crimp+fold*(1.-.62*high),tuck,fold
    def xyz(a,z):
        x,y,h=section(profile,z,a)
        t,crease,fold=warp(a,z)
        return (x+sin(a)*t, y-cos(a)*t, h+crease*1.74*fold)
    rows=[]
    for z,w,f,b in profile:
        row=[]
        for a in angles:
            # Increase the armhole angle smoothly under the arm. Its double
            # stripe runs on the same columns down the entire side panel.
            rise=_ramp((z-534)/51)
            crown=asin(min(.955,(54.-3.4*_ramp((z-586.)/44.))/w))-.78
            bias=((1-rise)**1.8*.48+crown*_ramp((z-581.)/15))*sin(2*a)
            a+=bias if z>490 else bias*_ramp((z-449)/41)
            x,y,h=xyz(a,z)
            t,crease,fold=warp(a,z)
            k=1.+.107*t+.066*fold-.23*sin(a)**4-.23*_bell((z-429)/4)
            # Shape the armhole at the stripe, closing into the side seam.
            fade=_ramp((z-533)/70)
            reach=_ramp((abs(sin(a))-.53)/.36)
            h-=reach*max(0.,z-578)*.018*fade
            h-=(max(0.,cos(a))**6)*max(0.,z-597)*.83
            row.append((x,y,h,k))
        rows.append(row)
    for w,f,b,h,dip,k in [(54,-44,31,632,33,.92),(45,-46,28,636,36,.96),
                          (43,-45,27.5,637,35.7,.82),(42,-45.8,27.6,637,34.6,1.),
                          (35.4,-43,25,639,28.6,1.),(34.8,-42,24.8,639,28,.94),
                          (33,-40.9,24.1,638,26,.92),(31,-40,23.9,639,22.6,1.),
                          (28.5,-36,22.4,639.3,20.3,.98),(25,-32,21,638,18,.86)]:
        rows.append([(w*sin(a),.5*(f+b-cos(a)*(b-f)),h-dip*max(0.,cos(a))**2,k) for a in angles])
    def dye(i,j):
        if i>=n-1:
            return ('court','court','pine','oat','stripe','oat','ash','fleece','ash','skin')[i-(n-1)]
        if i in (0,5):return 'pine'
        if i==3:return 'oat'
        column=min(j,count-1-j)
        column=min(column,count//2-1-column)
        if i>=15:
            threshold=8
            if column==threshold-1:return 'oat'
            if column==threshold:return 'stripe'
            if column>threshold:return 'ash'
        return 'court'
    ids=m.grid(rows,dye)
    collar_band(m,ids[0],ids[-1],True,n=count)

    # Inlaid seams on the small basketball patch.
    x0,z0=35.2,578
    def front(x,z):
        a=asin(x/lp.table(profile,z)[0])
        return xyz(a,z)[1]-1.28
    disc(m,x0,z0,front,10.7,2.05,('rubber','marigold','ball','ball'),20)
    def pos(x,z):
        k=1.-(x*x+z*z)/110.
        return (x0+x,front(x0+x,z0+z)-1.81-.46*k,z0+z)
    tube(m,[pos(0.,u) for u in (-10.,-6.,0.,6.,10.)],.49,'rubber',6)
    tube(m,[pos(u,.34*u) for u in (-9.,-6.,-3.,0.,3.,6.,9.)],.48,'rubber',6)
    for s in (-1,1):
        tube(m,[pos(s*(7.9-3.3*cos(a)),8*sin(a)) for a in (-1.31,-.93,-.54,0,.54,.93,1.31)],
             .43,'rubber',6)
    return m.finish()


def make(key):
    if key=='baker':
        import baker
        return baker.tunic()
    if key=='barista':
        import counter
        return counter.coffee()
    if key=='chef':
        import counter
        return counter.chef()
    if key=='xiacheng':
        return [tee(),_coat(True),_hardware(True),hood(),
                short_sleeves('butter','canary','butterShadow',hem=533,open_cuff=True)]
    if key=='linyue':
        return [varsity(),short_sleeves(male=True)]
    if key in ('jiangxu','chenzhou','zhixia','taotao','wenyu'):
        import apparel_school
        return apparel_school.make(key)
    if key in ('yuning','bride'):
        import apparel_botanic
        return apparel_botanic.make(key)
    import apparel_formal
    return apparel_formal.make(key)
