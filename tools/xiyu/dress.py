"""汐羽 · 星海观测社 — fitted canvas, a star-chart overskirt, and silk bows.

Sheet coordinates are in the generic Atelier 2-mm scale. All measurements
are for the DUT rig. X grows to camera right, +Y is back, Z is elevation.
"""
from math import atan2, cos, exp, pi, sin, sqrt, tau
from mathutils import Vector

import lowpoly as lp

# Use distinct names in the shared Blender scene. Transfer the finished
# shades to linear corner colours so the same dyes can be used in WebGL.
_DYES = {
    'porcelain': '#FFE9E3', 'cotton': '#FFF9F2',
    'facing': '#E6E2EB', 'dart': '#D6CADA', 'mistral': '#D5F3F1',
    'navy': '#263357', 'blue': '#364975', 'night': '#18213E',
    'ink': '#101831', 'carbon': '#0F1229', 'wave': '#57CABF',
    'sea': '#279095', 'reef': '#155968', 'aqua': '#A3ECE0',
    'foam': '#D8FFF8', 'shell': '#ACD6E4', 'pleat': '#7198B6',
    'gold': '#EDC477', 'light': '#FFF0B4', 'brass': '#BC7D43',
}
_COLORS = {'XY_Dress_' + name: value for name, value in _DYES.items()}


def _unit(t):
    return min(1., max(0., t))


def _mix(a, b, t):
    return a + (b - a) * t


def _ramp(t):
    t = _unit(t)
    return t * t * (3 - 2 * t)


def _angles(n):
    return [tau * i / n for i in range(n)]


def _bell(t):
    return exp(-t * t)


class _Cut(lp.Shape):
    """Cloth strips keep one shade per stitch and separate dyes per panel."""

    def __init__(self, label):
        super().__init__('Xiyu.' + label)
        self.light = []

    def add(self, points):
        self.light.extend(p[3] if len(p) > 3 else 1. for p in points)
        return super().add([p[:3] for p in points])

    def face(self, idx, mat, uv=None):
        super().face(idx, 'XY_Dress_' + mat, uv)

    def shell(self, rows, dye, cap=None):
        rings = self.grid(rows, dye)
        if cap:
            self.ladder(rings[0], cap)
            self.ladder(rings[-1], cap)
        return rings

    def finish(self, part='trunk', angle=46):
        ob = self.build(_COLORS, angle)
        ob['part'] = part
        me = ob.data
        attr = me.color_attributes.new(name='Tint', type='FLOAT_COLOR', domain='CORNER')
        for poly in me.polygons:
            rgb = me.materials[poly.material_index].diffuse_color
            for n in poly.loop_indices:
                v = self.light[me.loops[n].vertex_index]
                # Let the shaded side of ivory turn slightly lilac.
                cold = max(0., 1 - v)
                attr.data[n].color = (min(1, rgb[0] * v),
                                      min(1, rgb[1] * (v + .018 * cold)),
                                      min(1, rgb[2] * (v + .30 * cold)), 1.)
        return ob


def _cord(cut, path, radius, dye, n=5):
    """Closed piping. Parallel transport keeps the highlight continuous."""
    path = [Vector(p) for p in path]
    rows = []
    axis = Vector((0, -1, 0))
    for i, pos in enumerate(path):
        t = (path[min(i + 1, len(path) - 1)] - path[max(0, i - 1)]).normalized()
        axis = (axis - axis.dot(t) * t).normalized()
        side = t.cross(axis)
        rows.append([(*(pos + (axis * cos(a) + side * sin(a)) * radius), 1 + .22 * cos(a - .5))
                     for a in _angles(n)])
    ids = cut.shell(rows, dye)
    cut.tip(ids[0], path[0] - (path[1] - path[0]).normalized() * radius * .45, dye)
    cut.tip(ids[-1], path[-1] + (path[-1] - path[-2]).normalized() * radius * .45, dye)


def _bezel(cut, x, y, z, w, h, axis=0, stone='wave', n=8, back=False, slope=0):
    """Cushion-cut gemstone with a solid seat, bright rim and split facets."""
    def point(ang, scale, thickness):
        u = sin(ang) * w * scale
        v = -thickness if back else thickness
        dz = cos(ang) * h * scale
        return (x + u * cos(axis) + v * sin(axis),
                y + u * sin(axis) - v * cos(axis) + slope * dz, z + dz)
    rows = []
    for r, d in ((.92, -1), (1, 0), (.96, .19 * w), (.78, .24 * w), (.71, .19 * w), (.48, .52 * w)):
        rows.append([(*point(a, r, d), .96 + .33 * cos(a + .82) + .10 * sin(3*a))
                     for a in _angles(n)])
    def jewel(i, j):
        if i == 4 and stone == 'wave':
            return ['foam', 'aqua', 'wave', 'sea', 'reef', 'sea', 'wave', 'aqua'][j*8//n]
        return ('brass', 'gold', 'light', 'brass', stone)[i]
    ids = cut.shell(rows, jewel)
    cut.ladder(ids[0], 'brass')
    cut.tip(ids[-1], point(0, 0, .57 * w), stone)


def _star(cut, point, w, h, tone='light'):
    """A folded four-point star on an arbitrary patch with a raised centre."""
    outline = [(0., h), (.26*w, .22*h), (w, 0.), (.26*w, -.22*h),
               (0., -h), (-.26*w, -.22*h), (-w, 0.), (-.26*w, .22*h)]
    ring = cut.add([point(x, z, 0) for x, z in outline])
    high, low = cut.add([point(0, 0, w * .24), point(0, 0, -w * .17)])
    for i in range(8):
        j = (i + 1) % 8
        cut.face((ring[i], ring[j], high), tone if i % 2 else 'gold')
        cut.face((ring[j], ring[i], low), 'brass')


# The front and back profiles meet at the side seam. Above the sternum
# the princess seams take in the ease from the neckline into the waist.
_SHIRT = [
    (475, 55, -37, 36), (497, 51, -36, 34), (510, 53, -38, 36),
    (520, 55, -39, 38), (532, 59, -42, 39), (541, 64, -50, 41),
    (550, 69, -58, 42), (559, 72, -62, 43), (569, 73, -63, 44),
    (578, 72, -61, 44), (589, 71, -55, 43), (604, 72, -46, 40),
    (620, 75, -38, 36), (622, 74, -37, 35), (630, 66, -33, 30), (635, 54, -29, 27),
    (640, 30, -24, 23), (641, 18, -18, 19)
]


def _torso(a, z):
    w, f, b = lp.table(_SHIRT, z)
    s, c = sin(a), cos(a)
    x = w*s
    y = (f+b)/2 - c*(b-f)/2
    # A single envelope across the chest. Shift the curve at the two
    # princess seams without splitting the centre into two separate forms.
    y -= max(0., c) * _bell((z-564)/26) * (5.8*_bell((abs(x)-31)/19) - 1.2*_bell(x/10))
    y += max(0., c) * 1.4 * _bell((z-513)/13) * sin(10*a)
    return x, y, z


def _shirt_y(x, z, back=False):
    w, = lp.table([(r[0], r[1]) for r in _SHIRT], z)
    a = atan2(x, sqrt(max(.001, w*w-x*x)))
    return _torso(pi-a if back else a, z)[1]


def _blouse():
    m = _Cut('Cloud cotton')
    neck = []
    for z, rx, front, rear, k in [(624, 26, -23, 23, .90), (637, 22, -22, 22, .84),
                                   (648, 19, -21, 20, .82), (657, 18, -21, 20, .85),
                                   (674, 19, -22, 19, .73), (694, 21, -25, 17, .65)]:
        neck.append([(*p, k) for p in lp.oval(22, -rx, rx, front, rear, z)])
    m.shell(neck, 'porcelain', 'porcelain')
    rows = []
    for station, *_ in _SHIRT:
        row = []
        for a in _angles(40):
            z = station
            if 620 <= station <= 622 and cos(a) > .85:
                z += 4.2 * _unit((sin(a)/.35)**2)
            x,y,_ = _torso(a,z)
            middle = _bell((z-528)/55)
            side = abs(sin(a))
            contact = _bell((z-592)/28) * _bell(x/45) * (1 if y<0 else .58)
            shadow = .065 + .17*side**3 + .24*contact
            shadow += .18 * _bell((z-537)/14) * max(0., cos(a))
            shadow += .13 * _bell((z-515)/9) + .05*middle*cos(12*a)
            k = 1.06 - shadow
            if station >= 622 and cos(a) > .20:
                k = .98 - .15*_ramp((z-625)/16)
            row.append((x,y,z,k))
        rows.append(row)
    # A narrow curved neckline lets the collarbone flow into the neck.
    def weave(i, j):
        if cos((j+.5)*tau/40) > (.20 if _SHIRT[i][0] >= 635 else .89):
            if _SHIRT[i][0] >= 622:
                return 'porcelain'
            if _SHIRT[i][0] == 620:
                return 'mistral'
        return 'cotton'
    m.shell(rows, weave, 'facing')
    for side in (-1, 1):
        pts = [(x*side, _shirt_y(x, z)-.25, z) for x,z in
               ((28,504), (27,516), (29,532), (34,541), (39,550), (42,559),
                (43,569), (44,578), (45,589), (49,604), (56,620), (60,628))]
        _cord(m, pts, .56, 'dart', 4)
        _cord(m, [(side*3.8,_shirt_y(3.8,z)-.4,z) for z in (510,520,532,541,550,559,569,578,589)],
              .59, 'facing', 4)
    for z in (524, 542, 560):
        slope = (_shirt_y(0,z+3)-_shirt_y(0,z-3)) / 6
        _bezel(m, 0, _shirt_y(0,z)-.75, z, 3.25, 3.25, stone='navy', slope=slope)
    return m.finish()


def _collar():
    m = _Cut('Sailor cape')
    # One continuous lapel drapes from the front point over both shoulders
    # into a longer back flap. Each row is inner/outer (x, y, z).
    shape = [
        ((0, -49, 608), (0, -67, 570)),
        ((9, -45, 614), (19, -65, 581)),
        ((16,-39,621), (35, -55,594)),
        ((21,-31,631), (47, -43,605)),
        ((22,-25,636), (51, -38,612)),
        ((23,-20,640), (54, -32,619)),
        ((24,-10,644), (57, -22,632)),
        ((24,0,645),   (58, 0,641)),
        ((21,13,644),  (57,24,634)),
        ((16,20,643),  (53,34,622)),
        ((9,24,642),   (49,41,604)),
        ((0,25,642),   (0,51,582))
    ]
    # Fill-in stations keep the back chevron's woven border parallel.
    shape.insert(-1, ((5,25,642), (31,46,596)))
    half = shape + [((-a[0],a[1],a[2]),(-b[0],b[1],b[2])) for a,b in shape[-2:0:-1]]
    rows = []
    trims = ['night','blue','navy','navy','navy','gold','navy','shell','navy']
    outer = [(0.,.3), (.08,.9), (.25,1.1), (.45,1.3), (.72,1.2), (.79,1),
             (.88,.7), (.93,.6), (1.,.3)]
    inner = [(t,-2.4) for t,_ in reversed(outer[1:])]
    for t, rise in [(0.,-2.4)] + outer + inner:
        row = []
        for a,b in half:
            x,y,z = (_mix(a[k],b[k],t) for k in range(3))
            if abs(y)>11:
                surf = _shirt_y(x,min(z,641),y>0)
                if y<0: y=min(y,surf-2.8-3.3*_bell((z-631)/7))
                else: y=max(y,surf+2.5)
            crown = _ramp((z-628)/12)
            y += (1 if y > 0 else -1)*rise*(1-crown)
            z += rise*crown
            row.append((x,y,z,.94+.12*sin(t*pi)-.08*cos(.111*x)))
        rows.append(row)
    ids=m.shell(rows, lambda i,j:trims[i] if i < len(trims) else 'night')
    _join(m,ids[-1],ids[0],'night')
    _bezel(m,0,44.4,603,7,10,stone='wave',back=True,slope=-.28)
    return m.finish()


def _join(m, a, b, dye):
    for i in range(len(a)):
        j = (i+1) % len(a)
        m.face((a[i], a[j], b[j], b[i]), dye)


# Height, half width, front-to-back depth, centre offset and fold relief.
_GORE = [
    (293,127,97,5,.07), (303,125,95,5,.07), (330,119,89,5,.065),
    (368,108,78,5,.059), (404,97,66,4,.047), (426,91,58,4,.038),
    (443,81,53,3,.03), (460,71,46,1,.018), (476,61,40,0,.006),
    (491,54,37,0,0)
]
_COUNT = 16
_FOLDS = 6 * _COUNT


def _gore(a, z, outset=0):
    w,d,cy,r = lp.table(_GORE,z)
    free = _ramp((476-z)/153)
    # Bias long seams with a small clockwise drift and vary the depths
    # of alternating shadow pleats. Never add a vertical displacement
    # at the corsage seam.
    phase = _COUNT*a + .21*sin(3*a)*free + .34*free
    hum = .85*cos(phase) + .22*sin(2*phase) - .1*cos(phase*2)
    scale = 1+r*(hum+.18*cos(5*a+.7))
    lift = free*(2.8*cos(a)+2.9*sin(3*a)-2.1*cos(2*a)-1.5*hum)
    x, y = sin(a)*(w*scale + outset), cy - cos(a)*(d*scale + outset)
    return x, y, z + lift


def _skirt():
    m = _Cut('Starmap chiffon')
    # From the coloured inner lining, around the turned hem to the belt.
    # The hem stays hollow, and hangs a few millimetres lower at the back.
    net = [(470,-3.5), (450,-3.8), (426,-4.), (404,-3.8), (367,-3.8), (329,-4), (302,-3), (300,-.7),
           (302,.2), (305.1,.2), (309.2,.28), (311,.28), (317.2,.28), (319.3,.27),
           (323,0.), (330,0.), (347,0.), (368,0.), (404,0.), (426,0.), (443,0.),
           (460,0.), (476,0.), (486,-.5)]
    trims = {0:'carbon',1:'carbon',2:'ink',3:'ink',4:'night',5:'night',
             6:'gold',7:'night',8:'shell',9:'navy',10:'gold',11:'night'}
    rows=[]
    for z,delta in net:
        row = []
        t = _ramp((475-z)/120)
        for a in _angles(_FOLDS):
            p = a*_COUNT+.32*t
            k = .89 + t*(.48*cos(p-.42)+.25*sin(2*p)-.10*cos(2*p))
            k += .13*t*sin(5*a+.3) + .24*sin(pi*_unit((475-z)/178))
            if z>440:
                k *= .75+.24*_unit((476-z)/32)
            row.append((*_gore(a,z,delta),k))
        rows.append(row)
    rings=m.shell(rows, lambda i,j: trims.get(max(0,i-2), 'navy'))
    _join(m,rings[-1],rings[0],'ink')
    # Peeking underneath the skirt, a pale folded voile with a rolled rim.
    rows = []
    for z,delta in ((317,-7.),(298,-7.),(292.5,-5.),(293.2,-3.),(296,-3.5),(307,-7.5)):
        row=[]
        for a in _angles(_FOLDS):
            f=cos(2*_COUNT*a+.2)
            x,y,h=_gore(a,z,delta+.93*f)
            row.append((x,y,h+1.23*f,.87+.21*f+.19*cos(a*_COUNT)))
        rows.append(row)
    rings=m.shell(rows,lambda i,j:('pleat','pleat','aqua','mistral','shell')[i])
    _join(m,rings[-1],rings[0],'pleat')
    # An embroidered astrolabe. Follow actual pleat vertices instead of a
    # smooth ellipse, otherwise narrow golden lines sink into the valleys.
    def stitch(a,z,off):
        k=a*_FOLDS/tau
        i=int(k//1)
        p = _gore(tau*i/_FOLDS,z,off)
        q = _gore(tau*(i+1)/_FOLDS,z,off)
        return tuple(_mix(p[j],q[j],k-i) for j in range(3))
    for panel in range(_COUNT):
        a = panel*tau/_COUNT
        h=7.1 if panel%2==0 else 4.0
        w=h*.69
        _star(m,lambda u,v,k:stitch(a+u/123,335+v+5*cos(8*a),1.05+k),w,h)
    for i in range(8):
        path=[stitch((12*i+j)*tau/_FOLDS,
                     335+5*cos(pi*j/6)+1.6*sin(tau*j/6),.9) for j in range(13)]
        # A slender woven line, just wider than the return seam on the bow.
        _cord(m,path,.69,'gold',4)
    return m.finish('skirt', 61)


def _waist(a,z,outer=0):
    w,d,cy=lp.table([(469,68,47,1),(477,64,45,1),(491,57,42,0),
                     (506,55.5,41,0),(519,57,43,0)],z)
    lower = _unit((489-z)/14)
    rise = _unit((z-502)/12)
    offset = (rise*6.3-lower*7.8)*max(0,1-abs(sin(a))*1.05)**2
    return ((w+outer)*sin(a),cy-(d+outer)*cos(a),z+offset)


def _waistcoat():
    m = _Cut('Cadet sash')
    bands=[(478,-2),(475,.2),(477,.8),(480,.3),(488,0.),(492,.55),
           (497,.55),(500,0.),(506,0.),(510,.3),(512,.8),(514,.7),(512,-2.5)]
    trims=['ink','gold','night','navy','night','blue','night','navy','night','gold','night','night']
    rows = [[(*_waist(a,z,r),.8+.3*cos(6*a)) for a in _angles(40)] for z,r in bands]
    ids = m.shell(rows,lambda i,j:trims[i])
    _join(m,ids[-1],ids[0],'ink')
    # Boning follows the changing circumference of the tapered waist.
    for sign in (-1,1):
        for a in (.30,.68):
            path=[_waist(sign*(a+.08*sin(pi*t)),478+32*t,.96) for t in (0,.16,.35,.63,.84,1)]
            _cord(m,path,.71,'blue',4)
        for z in (486,502):
            axis=sign*.45
            p=_waist(axis,z,.62)
            _bezel(m,*p,2.2,2.2,axis=axis,n=6,stone='gold',slope=.10)
    _bezel(m,0,-42.94,494,11.1,15.7,n=4,stone='wave',slope=.068)
    for x in (-13., 13.):
        _star(m,lambda u,v,k:(x+u,-41.8-k+.068*v+.015*x*u,494+v),3.45,4.85)
    return m.finish()


def _swag():
    m = _Cut('Orbital chain')
    # Seat the pins on the belt and allow the middle of each arc to swing.
    def chain(a,z,offset):
        p=_gore(a,z,offset)
        return p[0],p[1]-.8,p[2]
    pins = [_waist(-.12,481,.93), _waist(-1.26,479,.75)]
    for depth in (21.,33.):
        path = []
        for i in range(23):
            u=i/22
            p=chain(-.12-1.14*u,477-4*u-depth*4*u*(1-u),4.3)
            if i in (0,22):
                p=pins[i//22]
            path.append(p)
            if depth>30 and i in (3,6,9,13,16,19):
                _bezel(m,*p,1.42,1.42,axis=-u,stone='light',n=6)
        _cord(m,path,.86,'gold',5)
    for p,a in zip(pins,(-.12,-1.26)):
        _bezel(m,*p,3.75,4.6,axis=a,stone='aqua',n=6)
    _cord(m,[chain(-.69,442,5),chain(-.68,437,6),chain(-.66,430,7)],1.15,'gold',5)
    _star(m, lambda u,v,k:chain(-.66+u/89,426+v,6+k),8.3,11.)
    _bezel(m,*chain(-.66,426,8.5),3.6,4.8,axis=-.66,stone='wave',n=4)
    return m.finish('skirt')


def _loop(cut, sign, back):
    """A turned ribbon, rolled around its outer edge and pinched at the knot."""
    # t along wing, depth towards camera, half width. Both ends enter the knot.
    span = [(0.,4.,6.), (.20,8.,11.), (.52,8.6,15.), (.82,7.,17.),
            (.96,5.,17.), (1.,2.,16.), (.97,-1.,15.), (.84,-3.,13.),
            (.54,-3.,10.), (.22,-1.,8.), (0.,1.,5.)]
    width = (-1., -.94,-.79,-.51,-.16,0.,.27,.50,.77,.95,1.)
    # Visible teal satin outside, with folded edges and a dark inner return.
    rows = []
    for i,(t,d,r) in enumerate(span):
        row = []
        for face in (1,-1):
            for u in (width if face == 1 else reversed(width)):
                fold = cos(2*pi*u+.24)*1.84*_bell((t-.2)/.52)
                x = 4.4+39*t + t*(u*3.2-2.3*u*u)
                h = 6*t+u*r - 2.9*t*t*u*u
                dx = fold + .51*face
                if back:
                    x *= 1.44
                    z = 494 + h*1.29
                    y = 48 + d*1.68 + dx - 14*t*t
                else:
                    z = 590 + h
                    y = -(68.2 + d + dx - 11*t*t)
                shine = .92 + .12*u + .23*cos(2*pi*u+.2) + .24*_bell((t-.71)/.19)
                if i>5: shine *= .69
                row.append((x*sign, y, z, shine))
        rows.append(row)
    def satin(i,j):
        if j>=len(width)-1:return 'reef'
        if j in (0,9): return 'gold' if back else 'aqua'
        if i>=5:return 'sea' if back else 'reef'
        return 'wave'
    cut.shell(rows,satin,'reef')


def _tie(cut, sign, back):
    # Split swallowtail ends and sinuous twist. Cuffs never touch the bow.
    width = (-1.,-.88,-.76,-.55,-.22,0.,.32,.76,.89,1.)
    rows = []
    for t in (0.,.13,.28,.46,.64,.77,.88,.94,1.):
        row=[]
        for face in (1,-1):
            for u in (width if face==1 else reversed(width)):
                notch = (1-abs(u)) * _ramp((t-.8)/.2)
                ridge = cos(pi*(u+t)) * 1.7
                roll = 4.1*sin(2*pi*t+u*.4)
                if back:
                    z = 494 - (128 if sign < 0 else 107)*t + notch*12 + 4*t*u
                    a = pi-sign*(.08+.41*t+.14*sin(pi*t)+u*(.15-.027*t))
                    x,y,_ = _gore(a,z,ridge+roll+9+face*.55)
                else:
                    z = 590 - (50 if sign < 0 else 45)*t + notch*6.7 + 3*t*u
                    x = sign*(6+13*t + 2.5*sin(pi*t) + u*(6+5*t))
                    y = _shirt_y(x,z) - 7.5 - ridge*.75 - roll*.64 - .5*face
                k=.85 + ridge*.115 + roll*.023
                row.append((x,y,z,k))
        rows.append(row)
    def satin(i,j):
        if j>=len(width)-1:return 'reef'
        if j in (0,8):return 'aqua'
        if i==6:return 'gold'
        return 'wave' if not back else 'sea'
    cut.shell(rows,satin,'reef')


def _bow(back):
    m = _Cut('Wake bow' if back else 'Lagoon tie')
    for sign in (-1,1):
        _loop(m,sign,back)
        if not back:
            _tie(m,sign,False)
    y,z = (52,494) if back else (-70.6,590)
    sy = 1 if back else -1
    rows=[]
    for h, w, d in ((-10,9,7),(-8,10,9),(0,11,11),(8,10,9),(10,9,7)):
        # Gather the back of the knot into the actual shoulder flap or sash.
        rows.append(lp.oval(14,-w,w,y-d-(3 if back else 0),y+d+(4 if not back else 0),z+h))
    m.shell(rows,'sea','reef')
    _bezel(m,0,y+sy*10,z,10,14,stone='wave',n=8,back=back)
    for sign in (-1,1):
        _bezel(m,sign*10.8,y+sy*9,z,2.4,2.4,stone='light',n=6,back=back)
    _star(m,lambda a,b,d:(a-2,y+sy*(15.6+d),z+b+2),2.1,3.6,'foam')
    return m.finish()


def _ribbons():
    m = _Cut('Trailing silk')
    for sign in (-1,1):
        _tie(m,sign,True)
    return m.finish('skirt')


def build():
    """Return linked, identity-transform Blender meshes in the DUT bind pose."""
    return [_blouse(), _collar(), _skirt(), _waistcoat(), _swag(), _bow(False),
            _bow(True), _ribbons()]
