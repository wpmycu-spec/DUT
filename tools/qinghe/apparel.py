"""晴禾 · 青空校服. Neutral Atelier coordinates, 1 unit = 2 mm.

The fitted polo, open windbreaker and pleated skirt use separate patterns.
The sleeves are cut vertically under the shoulder. The campus armature
opens them once, together with the wrists and hands.
"""
import json
from pathlib import Path
from math import asin, cos, exp, pi, sin, sqrt, tau
import lowpoly as lp


PALETTE = {
    'skin': '#FFE8DC', 'polo': '#FFFBF6', 'weave': '#F1E6E2',
    'collar': '#FFFDF9', 'dart': '#C6B6B5', 'placket': '#EFE4E2',
    'pearl': '#EEE5D8', 'eyelet': '#B69B85', 'rim': '#997E6F',
    'sky': '#A6C9FA', 'cuff': '#A3C5F4', 'frost': '#D0E5FF',
    'rib': '#88B1E8', 'zip': '#7286AA', 'binding': '#6784B3',
    'storm': '#526A96', 'silver': '#DEDDE2', 'facing': '#FEFBFC',
    'crown': '#FFF4C0', 'honey': '#FFD95A', 'sun': '#FFB938',
    'brass': '#C48229', 'glint': '#FFFFFF',
    'navy': '#444F78', 'belt': '#394367', 'purl': '#273252',
    'press': '#242C4C', 'lining': '#1E2540', 'ribbon': '#FFFDFF',
    'azure': '#708BC7', 'seam': '#312F51',
}
COLORS = {'QH.' + k: v for k, v in PALETTE.items()}


def _unit(t):
    return max(0., min(1., t))


def _ramp(t):
    t = _unit(t)
    return t*t*(3-2*t)


def _bell(t):
    return exp(-t*t)


def _lerp(a, b, f):
    return a+(b-a)*f


def _angles(n):
    return [tau*j/n for j in range(n)]


class _Panel(lp.Shape):
    """Per-corner dye changes stay sharp across a smooth shared garment."""

    def __init__(self, label):
        super().__init__('Qinghe.'+label)
        self.glaze = []

    def add(self, points):
        self.glaze.extend(p[3] if len(p)>3 else 1. for p in points)
        return super().add([p[:3] for p in points])

    def face(self, idx, mat, uv=None):
        super().face(idx, 'QH.'+mat, uv)

    def loft(self, rows, dye, cap):
        ids = self.grid(rows, dye)
        for ring in (ids[0], ids[-1]):
            self.ladder(ring, cap)
        return ids

    def return_edge(self, ids, dye):
        a, b = ids[-1], ids[0]
        for i in range(len(a)):
            j=(i+1)%len(a)
            self.face((a[i],a[j],b[j],b[i]), dye)

    def dye(self, **palette):
        self.m = ['QH.' + palette.get(m[3:],m[3:]) for m in self.m]
        return self

    def finish(self, part='trunk', angle=58):
        ob = self.build(COLORS, angle)
        ob['part'] = part
        me = ob.data
        col = me.color_attributes.new(name='Tint', type='FLOAT_COLOR', domain='CORNER')
        for poly in me.polygons:
            rgb = me.materials[poly.material_index].diffuse_color
            for ix in poly.loop_indices:
                k = self.glaze[me.loops[ix].vertex_index]
                cold = max(0., 1-k)
                col.data[ix].color = (min(1.,rgb[0]*k), min(1.,rgb[1]*(k+.034*cold)),
                                      min(1.,rgb[2]*(k+.25*cold)), 1.)
        return ob


# Each entry gives height, half-width and the front and rear depths.
_POLO = [(497,52,-37,33), (508,51,-38.5,34), (512,51,-39,34),
         (516,52,-40,35), (521,53,-40,36), (528,54,-40,36),
         (538,56,-42,37), (549,59,-48,38), (558,62,-54,39),
         (568,64,-57,40), (577,64,-57,40), (589,63,-53,40),
         (597,64,-49,39), (606,65,-44,36), (611,65,-41,34),
         (618,64,-37,32), (624,60,-34,31), (630,49,-30,28),
         (636,32,-24,24), (640,21,-21,20)]

_JACKET = [(478,61.5,-48,49,26), (479.5,62.5,-49,49.5,26),
           (482,62.4,-49.3,49,25.5), (491,60.5,-48,48,25),
           (492,60,-47,47,25), (494,63,-49.6,48,25),
           (497,65,-50,48.5,25), (503,65,-49,47,25),
           (507,63,-47.5,44,25), (516,61,-46,42,25),
           (533,62,-47.5,42.5,25.3), (541,64,-50,43,25.5),
           (550,67,-56,44,25.8), (559,70,-62,45,26.2),
           (569,71.5,-65,45,26.5), (578,71,-64,45,26),
           (587,70,-59,44,25.3), (596,70,-54,43,24.5),
           (605,71,-49,40,24.1), (612,72,-45,37,24.3),
           (619,78,-40,34,25), (623,71,-38,32,26),
           (628,60,-34,29,27), (633,47,-30,27,25),
           (637,37,-27,25,22), (640,31,-25,22,20)]


def _depth(x,z,coat=False):
    """Front cutting surface; decorations are seated directly on it."""
    w,f,b = lp.table(_JACKET if coat else _POLO,z)[:3]
    c = sqrt(max(0.,1.-(x/w)**2))
    y = (f+b-c*(b-f))*.5
    if coat:
        y -= 3.3*_bell((abs(x)-34)/16)*_bell((z-571)/29)
        y += 1.7*sin(abs(x)*.35+z*.093)*_bell((z-501)/10)
        y += 1.6*sin(abs(x)*.215-z*.086)*_bell((z-533)/22)
    else:
        y -= .96*_bell((abs(x)-23)/12)*_bell((z-567)/27)
        y += 1.05*cos(x*.38-z*.21)*_bell((z-516)/8)
    return y


def _button(m,z):
    y = _depth(0,z)-1.9
    slope = (_depth(0,z+2)-_depth(0,z-2))*.25
    rows=[]
    for width,offset in ((1.7,-1),(2.1,.1),(1.88,.68),(1.39,1.06),(.83,.91)):
        rows.append([(width*sin(a),y+width*cos(a)*slope-offset,z+width*cos(a),
                      .94+.43*cos(a+.54)) for a in _angles(10)])
    rings=m.grid(rows,lambda i,j:('rim','eyelet','pearl','eyelet')[i])
    m.ladder(rings[0],'rim')
    m.tip(rings[-1],(0,y-1.04,z),'pearl')


def _polo():
    m=_Panel('Ribbed polo')
    neck=[]
    for z,w,f,b,k in [(620,25,-24,23,.89),(633,21,-22,21,.82),(642,18,-20,19,.92),
                        (652,16.6,-19,18,.98),(660,16.6,-19,18,.90),(678,18.8,-21,18,.71),
                        (693,21,-25,17,.69)]:
        neck.append([(*v,k) for v in lp.oval(24,-w,w,f,b-3.45*_ramp((682-z)/24),z)])
    m.loft(neck,'skin','skin')
    # Narrow raised ribs on the open front, plain knit under the jacket.
    columns=[-34,-29,-25,-21,-20.3,-16,-11,-10.3,-5,0,5,10.3,11,16,20.3,21,25,29,34]
    rows=[]
    for z,w,f,b in _POLO:
        t=_ramp((z-610)/30)
        shrink=min(1.,w/46)
        arc=asin(34*shrink/w)
        angles=[asin(v*shrink/w) for v in columns]
        angles += [_lerp(arc,tau-arc,i/16) for i in range(1,16)]
        row=[]
        for j,a in enumerate(angles):
            x=w*sin(a)
            front=cos(a)>0
            waist=_bell((z-513)/6)
            rib=(j in (4,7,11,14))
            vneck=max(0.,1-abs(x)/18)**1.35 if front else 0.
            h=z-21.8*t*vneck
            y=_depth(x,h) if front else (f+b-cos(a)*(b-f))*.5
            if front:
                y+=.21*float(rib)+2.8*t
            k=1.-.10*abs(sin(a))-.12*_bell((abs(x)-25)/6)-.09*_bell((z-544)/16)
            k-=.15*waist*(.66+.51*cos(x*.31+.57))+.16*_bell((z-612)/17)
            k-=.08*float(rib)
            ease=_ramp((h-523)/37)*_ramp((abs(x)-23)/33)
            # The polo ends beneath the shoulder and turned collar.
            # Leave space inside the padded back before attaching the neck.
            rear=_ramp((y-1.)/16)*_ramp((h-546)/44)
            row.append((x*(1.-.203*ease),y*(1.-.107*ease-.24*rear),h,k))
        rows.append(row)
    ids=m.grid(rows,lambda i,j:'weave' if j in (3,6,11,14) else 'polo')
    m.ladder(ids[0],'polo')
    # Draw the skin of the throat into the V without a horizontal closing plane.
    cap=m.add([(0,0,641,.87)])[0]
    for j,p in enumerate(ids[-1]):
        m.face((p,ids[-1][(j+1)%len(ids[-1])],cap),'skin')
    rows=[]
    for z in (579,580,583,589,596,602,607,612,617):
        w=5.3-(1.5 if z==579 else .4 if z==580 else 0.)
        rows.append([(u*w,_depth(u*w,z)-d,z,.93+.05*cos(u*pi)) for u,d in
                     ((-1,.35),(-.88,1.16),(0,1.25),(.88,1.16),(1,.35),(.3,-.72),(-.3,-.72),(-.92,-.6))])
    m.loft(rows, lambda i,j:('dart','polo','polo','dart','weave','weave','weave','weave')[j], 'weave')
    for z in (588,598.5,609):
        _button(m,z)
    return m.finish()


def _coat(summer=False):
    m=_Panel('Track jacket')
    rows=[]
    # Thin opening, bound tape, main panels, then the broad side/back.
    half=[0.,.016,.037,.061,.115,.184,.265,.355,.46,.57,.70,.82,.93,1.]
    half+= [1+i/6 for i in range(1,7)]
    # The same parameter locates the white yoke seam on either shoulder.
    u=half+[-t for t in reversed(half[:-1])]
    for station,*_ in _JACKET:
        outer=[]
        inner=[]
        for j,t in enumerate(u):
            q=abs(t)
            sign=-1 if j>=len(half) else 1
            offset=(16.-20.*q)*_bell((station-598)/22) if q<=1 else -4.*(2-q)*_bell((station-598)/22)
            z=station+offset
            w,f,b,g=lp.table(_JACKET,z)
            start=asin(min(.965,g/w))
            a=_lerp(start,pi*.5,q) if q<=1 else q*pi*.5
            x=w*sin(a)
            if q<1:
                y=_depth(x,z,True)
            else:
                y=(f+b-cos(a)*(b-f))*.5
                y+=.89*cos(6*a)*_bell((z-501)/10)
            front=max(0.,cos(a))
            k=1.02-.33*sin(a)**5-.22*_bell((z-494)/3.2)-.22*_bell((z-603)/16)*front
            k-=.12*_bell((z-539)/14)*front
            k+=.12*sin(.135*z+9*a)*_bell((z-517)/24)+.07*cos(a*10)
            if not summer:
                k=_lerp(k,1.018-.055*max(0.,-cos(a)),_ramp((z-562)/45)*_ramp((x-32)/22))
            if station<=492:
                k=.86+.09*cos(66*a)
            if not summer:
                slack=_ramp((510-station)/24)*_ramp((x-26)/29)
                x+=5.4*slack
                y*=1.+.044*slack
            x*=sign
            outer.append((x,y,z,k))
            recess=2.15 if summer else 2.15+5.5*_ramp((abs(x)-45)/17)*_ramp((z-532)/20)*_ramp((640-z)/26)
            if not summer:
                recess+=2.*_ramp((y-1.)/14)*_ramp((z-567)/41)*_ramp((642-z)/12)
            inner.append((x-sign*recess*sin(a),y+recess*cos(a),z,.68))
        rows.append(outer+inner[::-1])
    width=len(u)
    def fabric(i,j):
        if j>=width-1:
            return 'binding' if j in (width-1,2*width-1) else 'storm'
        edge=min(j,width-2-j)
        z=_JACKET[i][0]
        if edge<=2:
            return ['zip','silver','binding'][edge]
        if z<494:
            return 'binding' if z in (478,491) else 'cuff'
        if z==596:return 'sky' if summer else 'binding'
        return 'facing' if z>596 else 'sky'
    # A narrow yoke piping with a single adjoining seam rather than a band.
    split=next(i for i,p in enumerate(_JACKET) if p[0]==596)
    seam=[tuple(_lerp(a,b,.078) for a,b in zip(p,q)) for p,q in zip(rows[split],rows[split+1])]
    if not summer:
        return _windbreaker(m,rows,width,lambda i,j:('facing' if i==split and 3<=j<width-4 else fabric(i,j)))
    rows.insert(split+1,seam)
    def dye(i,j):
        return (fabric(i-int(i>split+1),j) if i!=split+1 else
                'facing' if 3<=j<width-4 else fabric(split,j))
    m.loft(rows,dye,'binding')
    if summer:
        m.dye(sky='butter',cuff='canary',zip='honeyEdge',binding='honeyEdge',
              facing='butter',silver='porcelain',storm='butterShadow')
    return m.finish()


def _collars():
    m=_Panel('Turned collars')
    # Pattern pairs are the inner neck edge and pointed outer fold, front
    # to back. Both layers roll over the shoulder, with a dark underside.
    white=[
        ((.15,-45,615),(.6,-46,617)),
        ((5,-43,620),(10,-46,612)),
        ((11,-40,626),(20,-46.5,605.5)),
        ((15.5,-33.8,632),(24,-43.6,611.5)),
        ((18,-25.5,638),(26.6,-37,621)),
        ((19,-12,641),(27,-25,632)),
        ((19,0,642),(28,0,635)),
        ((16,12,641),(26,15,634)),
        ((10,18,641),(18,25,633)),
        ((0,20,641),(0,29,633))]
    blue=[
        ((24.1,-48.3,600),(26,-49,607)),
        ((24,-45.7,608),(31.7,-47,611.7)),
        ((24.8,-43.2,617),(39,-43,614.2)),
        ((25.8,-36.6,625),(49.8,-35.7,615)),
        ((26,-29,632),(45,-29,625)),
        ((25.8,-21,638),(39,-22,634)),
        ((24,-11,644),(33,-12,643)),
        ((22,0,645),(31,0,641)),
        ((20,12,647),(29,17,638)),
        ((16,19,648),(23,27,633)),
        ((9,22,649),(14,34,626)),
        ((0,23,649),(0,35,625))]
    for shape,is_blue in [(white,False),(blue,True)]:
        profile=shape+[((-a[0],a[1],a[2]),(-b[0],b[1],b[2])) for a,b in reversed(shape[:-1])]
        rows=[]
        for a,b in profile:
            row=[]
            for t,d in [(0.,.28),(.091,.83),(.36,1.45),(.64,1.7),(.84,1.46),
                        (.92,1.2),(1.,.42),(1.,-1.3),(.64,-1.45),(.3,-1.43),(.06,-1.3),(0.,-1.25)]:
                x,y,z=(_lerp(a[i],b[i],t) for i in range(3))
                if y<-25:
                    y=min(y,_depth(x,z,is_blue)-1.64)
                c=1.-_ramp((abs(y)-12)/24)
                y+=(-1 if y<0 else 1)*d*(1.-c)
                z+=d*c
                k=.88+.19*sin(pi*t)-.12*_bell((z-605)/6)
                row.append((x,y,z,k))
            rows.append(row)
        colors=(('binding','sky','sky','sky','facing','frost','binding') if is_blue else
                ('weave','collar','collar','collar','polo','weave','dart'))
        m.loft(rows,lambda i,j:colors[j] if j<len(colors) else colors[-1],colors[-1])
    return m.finish()


def _hardware(summer=False):
    m=_Panel('Silver tape and brass pull')
    for s in (-1,1):
        # Folded lips around the two front welt pockets.
        rows=[]
        for t in (0.,.058,.19,.47,.77,.94,1.):
            row=[]
            for dx,d in [(-2.5,.5),(-1.98,1.45),(-.6,2.05),(.1,1.63),(.72,.8),
                         (1.26,1.04),(2.06,1.55),(2.73,.5),(2.7,-1.1),(-2.5,-1.)]:
                u=dx*(.62 if t in (0.,1.) else 1.)
                x=42+10.8*t+u
                z=537-25.5*t+.395*u
                row.append((s*x,_depth(x,z,True)-d,z, .86+.16*sin(t*pi)))
            rows.append(row)
        m.loft(rows,lambda i,j:('binding','frost','sky','storm','storm','sky',
                                'binding','binding','storm','binding')[j],'binding')
        # Alternating highlights read as teeth even when the jacket is moving.
        rows=[]
        for i in range(81):
            z=480+i*1.56
            gap=lp.table(_JACKET,z)[3]
            row=[]
            for u,d in ((.25,0.),(.29,.76),(1.58,.94),(1.57,0)):
                x=gap+u
                row.append((x*s,_depth(x,z,True)-d,z, (.55 if i%2 else 1.14)))
            rows.append(row)
        m.loft(rows,lambda i,j:'silver' if j==1 else 'zip','zip')
    # One little brass slider on the wearer's right. The bottom is a flat tab.
    for z0,profile in [(480,[(0,1.82,1.45),(2,2.46,1.86),(5.85,2.57,1.9),(7,1.74,1.5)]),
                        (468.8,[(0,2.06,.85),(.5,2.65,1.07),(8.2,2.17,1.03),
                                (10,1.2,.88),(13.8,1.15,.84),(15,1.1,.6)])]:
        rows=[]
        for z,w,r in profile:
            rows.append([(-26+w*sin(a),-45.45-(z0<480)*1.48-r*cos(a),z0+z,
                          1+.18*cos(a)) for a in _angles(8)])
        m.loft(rows,lambda i,j:('honey','crown','honey','brass','brass','sun','sun','sun')[j],'brass')
    if summer:
        m.dye(binding='honeyEdge',frost='vanilla',sky='butter',storm='butterShadow',
              silver='porcelain',zip='honeyEdge')
        return m.finish(angle=82)
    # Five-point enamel badge. The raised piping follows the curved front.
    x0,z0=41.8,578.3
    def point(x,z,d):
        return (x,_depth(x,z,True)-d,z)
    rows=[]
    for k,d in ((.93,-1.4),(1,.62),(.95,1.34),(.82,1.96),(.75,1.57),(.6,1.48)):
        row=[]
        for j in range(10):
            a=tau*j/10-.12
            radius=(10.6 if j%2==0 else 5.55)*k
            row.append((*point(x0+sin(a)*radius,z0+cos(a)*radius,d),1+.15*cos(a+.3)))
        rows.append(row)
    ids=m.grid(rows,lambda i,j:('brass','sun','crown','sun','honey')[i])
    m.tip(ids[0],point(x0,z0,-1.68),'brass')
    m.tip(ids[-1],point(x0,z0,2.42),'honey')
    star=m.add([point(x0-1+sin(a)*r,z0+1.7+cos(a)*r,2.52)
                for j,a in enumerate(_angles(8)) for r in [1.02 if j%2 else 3.11]])
    m.tip(star,point(x0-1,z0+1.7,2.92),'glint')
    m.tip(star,point(x0-1,z0+1.7,1.24),'honey')
    return m.finish(angle=82)


def _windbreaker(m,rows,width,dye):
    # Cut out both armholes, then sew a curved gusset to each loop. Torso
    # and upper sleeves share vertices, normals and the same line of piping.
    lo,hi,front,back=16,22,7,17
    # Fitted skin weights use construction rings, before UV/paint splits.
    # The second shoulder takes the same control points in mirror order.
    template=Path(__file__).with_name('measurements')/'qinghe-sleeve.json'
    garment=json.loads(template.read_text())
    assert garment['order']==['Cap','Upper','Yoke']
    carrier={}
    stamps={}
    def vertex(i,j):
        ref=(i,j)
        if ref not in stamps:
            stamps[ref]=m.add([rows[i][j]])[0]
        return stamps[ref]
    for i in range(len(rows)-1):
        for j in range(width*2):
            k=(j+1)%(width*2)
            # Cut the armhole through the sky shell and its reversed lining.
            # A solid lining over the shoulder would stay on the chest when
            # the raglan rotates forward and break through the white yoke.
            column=j if j<width else width*2-2-j
            if lo<=i<hi and front<=min(column,width-2-column)<back:
                continue
            m.face([vertex(i,j),vertex(i,k),vertex(i+1,k),vertex(i+1,j)],dye(i,j))
    for end in (0,len(rows)-1):
        m.ladder([vertex(end,j) for j in range(width*2)],'binding')
    weights=[0.]*len(m.v)
    armhole=([(i,front) for i in range(lo,hi)]+[(hi,j) for j in range(front,back)]
             +[(i,back) for i in range(hi,lo,-1)]+[(lo,j) for j in range(back,front,-1)])
    def join(s,rim,sew):
        # Cubic generators change from a neck-to-shoulder tangent at the top
        # of the armhole to a nearly vertical tangent at the upper arm.
        bezier=[]
        for j,(v,w) in enumerate(zip(rim,sew)):
            x,y,z=m.v[v]
            d,e,f=m.v[w]
            u=sin(tau*(j-3)/32)
            outside=_ramp((u+.12)/1.01)
            c=(x+s*(6.+21.8*outside),_lerp(y,e,.34)*(1.034+.046*outside),z-5.03-4.65*outside)
            b=(d+s*(.54+4.71*outside),e*1.045,f+14.6+23.1*outside+8.04*(1-abs(u)))
            def arc(t):
                r=1-t
                return [p*r*r*r+3*(a*r+b*t)*t*r+q*t*t*t for p,a,b,q in zip(m.v[v],c,b,m.v[w])]
            # Keep corresponding rows in register across the seam. The
            # compressed underarm uses even rings, without a knife-thin lip.
            levels=[i/18 for i in range(1,18)]
            col=[]
            for t in levels:
                px,py,pz=arc(t)
                zeta=_ramp(t)
                k=_lerp(m.glaze[v],m.glaze[w],zeta)+.035*(1-zeta)*outside
                # A shallow folded seam catches light, dropping into the
                # underarm at the front and rear of the raglan.
                fall=_ramp((pz-555)/55)
                k-=.087*fall*_bell((t-.056)/.058)
                k+=.041*fall*_bell((t-.155)/.074)
                k-=.082*(1.-outside)*_bell((t-.19)/.16)
                k+=.032*sin(3.*tau*j/32.+t*1.5)*_ramp((t-.1)/.44)
                weight=.88*t+.12*_ramp(t)
                weight+=.32*outside*(1.-weight)*_ramp(t/.48)
                col.append(((px,py,pz,k),weight))
            bezier.append(col)
        # Subdivide the cloth at the actual curved colour boundary, leaving
        # the underlying structural loops equally spaced along each seam.
        ids=[rim]
        for cross in zip(*bezier):
            ids.append(m.add([p for p,t in cross]))
            weights.extend(t for p,t in cross)
        ids.append(sew)
        cuts={}
        front=m.v[rim[1]]
        back=m.v[rim[21]]
        def value(i,j):
            if not 1<=j<=21:return 1.
            x,y,z=m.v[ids[i][j]]
            phase=.5-.5*cos(pi*(j-1)/20)
            height=_lerp(front[2],back[2],phase)
            offset=abs(x)-abs(_lerp(front[0],back[0],phase))
            return height-.432*offset-z
        def cut(u,v,a,b):
            t=a/(a-b)
            if t<.14:return u
            if t>.86:return v
            key=(min(u,v),max(u,v))
            if key not in cuts:
                p=[_lerp(x,y,t) for x,y in zip(m.v[u],m.v[v])]
                p.append(_lerp(m.glaze[u],m.glaze[v],t))
                cuts[key]=m.add([p])[0]
                weights.append(_lerp(weights[u],weights[v],t))
            return cuts[key]
        for i,(top,bot) in enumerate(zip(ids,ids[1:])):
            for j in range(32):
                k=(j+1)%32
                corners=(top[j],top[k],bot[k],bot[j])
                levels=[value(i,j),value(i,k),value(i+1,k),value(i+1,j)]
                for colour,sign in [('sky',1.),('facing',-1.)]:
                    poly=[]
                    for h,(v,x) in enumerate(zip(corners,levels)):
                        a=levels[h-1]
                        if (x<0)!=(a<0):
                            poly.append(cut(corners[h-1],v,a,x))
                        if (x<0)==(sign<0):poly.append(v)
                    poly=list(dict.fromkeys(poly))
                    if len(poly)>2:m.face(poly,'facing' if j in (10,11) else colour)
        for band,row in zip(ids[1:-1],garment['rows'],strict=True):
            carrier.update(zip(band,row,strict=True))
        carrier.update(zip(cuts.values(),garment['seam'],strict=True))
        for i,j,*w in garment['collar']:
            other=(width-1-j if j<width else 3*width-1-j)
            carrier[stamps[i,j if s>0 else other]]=w
    # Stations follow accumulated folds at the cuff, the elbow flex and
    # a single broad seam sweeping up over the outside of the upper arm.
    profile=[
        (410,16.61,18.25,0,.55),(413,19.4,20.7,-.56,.72),(416,23,22.9,-1.4,1.35),
        (419,24.3,24,-1.65,1.83),(422,25.9,24.4,-1.3,1.64),(425,26.7,25.4,-.4,1.12),
        (429,27.1,26.1,.5,1.49),(433,26.93,25.99,.9,1.16),(438,26.1,25.5,1.4,.81),
        (450,25.16,24.4,1.6,.68),(469,24.3,23.9,1.7,.42),(488,23.7,23,1.6,.34),
        (497,22.9,22.7,1.2,.57),(504,22.7,22.1,.8,.81),
        (510,23.7,23.3,.2,.93),(515,24.2,23.6,0,.93),(520,23.4,22.2,.1,.63),
        (528,23.2,22.5,0,.47),(545,23.7,23.5,0,.39)]
    n=32
    for s in (-1,1):
        rows=[]
        for z,w,h,dx,wrinkle in profile:
            row=[]
            for j in range(n):
                a=tau*(j-3)/n
                a-=(.094*_bell((z-425)/30)+.044*sin(.066*z))*_ramp((542-z)/23)
                c,u=cos(a),sin(a)
                f=cos(5*a+.053*z)+.54*sin(7*a-.068*z)
                squeeze=_bell((z-421)/10)
                creases=sin(2.6*a+.24*z)*squeeze+sin(4*a-.23*z)*_bell((z-514)/11)
                z1=z+3.9*wrinkle*sin(a+.081*z)*squeeze
                z1+=1.3*wrinkle*cos(3*a+.07*z)
                pressure=wrinkle*(.62*f+.58*creases)
                x=(77+dx+(w+pressure)*u)*s
                y=-(h+pressure)*c + .58*_bell((z-517)/21)
                k=.96+.12*u-.12*max(0,-u)**2+.061*c
                k+=wrinkle*(.066*f+.079*creases)-.20*squeeze+.16*_bell((z-425)/6)
                k-=.11*_bell((z-515)/7)+.047*_bell((z-573)/7)
                k=_lerp(k,.993+.018*c-.046*max(0.,-u),_ramp((z-554)/42))
                row.append((x,y,z1,k))
            rows.append(row)
        ids=m.grid(rows,lambda i,j:'facing' if j in (10,11) else 'sky')
        mouth=ids[0]
        weights.extend([1.]*(len(m.v)-len(weights)))
        join(s,[vertex(i,j if s>0 else width-1-j) for i,j in armhole],ids[-1])
        # Sew the rolled cuff to the open sleeve. A solid disc across the
        # wrist would intersect the hand every time the player grips a bar.
        rim=mouth
        sequence=[(412,17.2,19.35,'rib'),(408,17.65,19.35,'frost'),
                  (398,17.2,19.2,'cuff'),(396.4,17,19.1,'binding'),
                  (395.6,16.65,18.8,'frost'),(396.5,16.1,18.25,'binding'),
                  (400,16.1,18.3,'storm'),(409,16.35,18.7,'storm')]
        for z,w,h,colour in sequence:
            row=[]
            for j in range(n):
                a=tau*(j-3)/n-(.094*_bell((410-425)/30)+.044*sin(.066*410))
                rib=-.12 if j%2 else .12
                k=.78 if j%2 else 1.
                row.append((s*(77+(w+rib)*sin(a)),-(h+rib)*cos(a),z+.32*sin(a),k))
            ring=m.add(row)
            for j in range(n):
                k=(j+1)%n
                m.face((rim[k],rim[j],ring[j],ring[k]),colour)
            rim=ring
    weights.extend([1.]*(len(m.v)-len(weights)))
    ob=m.finish('arm',angle=76)
    attr=ob.data.attributes.new(name='Raglan',type='FLOAT',domain='POINT')
    attr.data.foreach_set('value',weights)
    fitted=ob.data.attributes.new(name='Sleeve weights',type='FLOAT_VECTOR',domain='POINT')
    for i,values in carrier.items():
        assert sum(values)<=255 and min(values)>=0
        fitted.data[i].vector=[v/255. for v in values]
    return ob


def _skirt():
    m=_Panel('Navy knife pleats')
    # Each repeat has one broad panel, a pressed lip, and a shaded return.
    # The stripes are woven into the panels, not flat hoops across the folds.
    pattern=[(354,95,74,5.8),(366,93,71,5.5),(389,89,67,5),
             (411,83.5,61,4),(431,78,56,3),(448,72,51,2),
             (466,65,47,1),(484,59,42,0),(499,55.6,39.5,0)]
    tucks=[(-.5,-.87,.38),(-.45,-.28,.59),(-.414,.12,.88),(-.044,.16,1.07),
           (.355,.16,1.01),(.426,.22,.97),(.468,.02,.46)]
    # Turn the hem back above the two woven bands. The upper pleat
    # is a single reversible cloth, with practice shorts underneath.
    lining=[(384,-2.65),(374,-2.58)]
    stations=lining+[
              (356,-2.54),(354,-1.33),(354.7,-.14),(356,.14),(359.9,.14),
              (361.2,.16),(364.8,.16),(366,.21),(369.1,.21),(372.7,.21),
              (374,.13),(384,.04),(399,.01),(421,0.),(436,0.),(454,0.),(472,0.),
              (486,0.),(498,-.39)]
    bands=['lining']*(len(lining)+1)+['press','seam','navy','azure','ribbon','azure','navy',
                        'ribbon','azure']
    rows=[]
    for z,offset in stations:
        w,d,cy=lp.table(pattern,z)
        hang=_ramp((495-z)/124)
        w-=1.7*_ramp((z-438)/41)
        d-=.9*_ramp((z-438)/41)
        row=[]
        for i in range(16):
            for frac,crease,v in tucks:
                a=tau*(i+frac)/16
                phase=sin(a*3-.92)*.011*hang
                x=sin(a+phase)
                y=-cos(a+phase)
                fall=crease*(1.3+4.1*hang)*(1.-.88*_ramp((z-399.)/44.))
                h=z+hang*(6.58*x*x-1.2*cos(2*a)+.51*sin(5*a)-.54*crease)
                relief=(1.28*sin(a*5+.6)+.92*cos(3*a))*hang
                k=(.84+.29*_bell((z-410)/58)+.091*cos(4*a)-.103*abs(x))*v
                if z>455:k*=1.-.28*_unit((z-455)/36)
                row.append((x*(w+offset+fall+relief),cy+y*(d+offset+fall+relief),h,k))
        rows.append(row)
    ids=m.grid(rows,lambda i,j:bands[i] if i<len(bands) else 'navy')
    return m.finish('skirt',angle=66)


def _waist():
    m=_Panel('School skirt waistband')
    bands=['lining','purl','belt','navy','belt','purl','press','lining']
    rows=[]
    for z,w,h in ((493,54,38),(493.5,57.4,41.4),(494.7,57.9,41.8),
                  (496,57.7,41.5),(507.6,55.7,40.8),(509,55.7,40.7),
                  (509.9,55,40.3),(509,52,36.6),(505,52,36.7)):
        rows.append([(w*sin(a),-h*cos(a),z+.48*cos(2*a),.91+.085*cos(4*a)) for a in _angles(36)])
    ids=m.grid(rows,lambda i,j:bands[i])
    m.return_edge(ids,'lining')
    return m.finish()


def build(key='qinghe', skin='#FFE8DC'):
    """Return garments in the rig's straight-arm neutral stance."""
    skin="#"+skin.lstrip("#").upper()
    if key=='qinghe':
        models=[_polo(), _coat(), _collars(), _hardware(), _waist(), _skirt()]
    else:
        import apparel_campus
        models=apparel_campus.make(key)
    for ob in models:
        ob.name=key.capitalize()+'.'+ob.name.split('.',1)[-1]
        ob.data.name=ob.name
        if skin.upper()==PALETTE['skin'] or not ob.data.materials.get('QH.skin'):
            continue
        rgb=[lp.linear(int(skin[j:j+2],16)/255) for j in (1,3,5)]
        me=ob.data
        col=me.color_attributes['Tint']
        for poly in me.polygons:
            mat=me.materials[poly.material_index]
            if mat.name!='QH.skin':continue
            for ix in poly.loop_indices:
                old=col.data[ix].color
                col.data[ix].color=tuple(min(1.,old[j]*rgb[j]/mat.diffuse_color[j]) for j in range(3))+(1.,)
    return models
