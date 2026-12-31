"""Xiyu • swept fringe, sea-glass waterfall and a lunar ribbon.

The Atelier sheet uses 500 units per metre. +X is right in front view and
+Y goes back. Bind the ponytail to the knot at PIVOT.
"""
from math import cos, exp, pi, sin
from mathutils import Vector
import lowpoly as lp


PIVOT = (52, 42, 758)
COLOURS = {
    "XY.Pearl": "#D6DDF8",
    "XY.Reef": "#A1CDF1",
    "XY.Royal": "#243A63",
    "XY.Aurum": "#F2BA64",
}


def rgb(hexcode):
    return Vector(tuple(int(hexcode[i:i+2], 16) / 255 for i in (0, 2, 4)))


def sat(t):
    return min(1., max(0., t))


def ramp(a, b, value):
    t = sat((value-a)/(b-a))
    return t*t*(3-2*t)


ICE, VIOLET, MINT = map(rgb, ('EFF2FF', '8B85BE', '7EDCD2'))
MILK, SHADE, FROST = map(rgb, ('FFFCFF', '625C97', 'CCFFFA'))
NAVY, INDIGO, SKY = map(rgb, ('19284C', '30527D', '5688B8'))
CARAT, HONEY, FLARE = map(rgb, ('AA5E37', 'F9BD61', 'FFF2BE'))
LAGOON, SURF = map(rgb, ('18828E', '6CF5DD'))


class Piece(lp.Shape):
    def __init__(self, name, mat):
        super().__init__(name)
        self.mat = mat
        self.tint = []

    def skin(self, rings, shades, cap=True):
        ids = self.grid(rings, self.mat)
        self.tint.extend(col for row in shades for col in row)
        if cap:
            for row in (ids[0], ids[-1]):
                self.ladder(row, self.mat)
        return ids

    def spike(self, ring, point, colour):
        self.tip(ring, point, self.mat)
        self.tint.append(colour)

    def object(self, part='head'):
        ob = super().build(COLOURS, angle=61)
        ob['part'] = part
        me = ob.data
        layer = me.color_attributes.new(name="Tint", type='FLOAT_COLOR', domain='CORNER')
        assert len(self.tint) == len(me.vertices)
        linear = [tuple(lp.linear(sat(channel)) for channel in colour) + (1.,)
                  for colour in self.tint]
        for loop, dest in zip(me.loops, layer.data):
            dest.color = linear[loop.vertex_index]
        return ob


# Sections of the shell at the temples, nape, and crown.
DOME = [(646,25,-50,-10),(651,31,-57,1),(661,46,-60,35),(674,59,-66,57),(687,65,-70,69),
        (701,70,-71,76),(720,72,-71,80),(739,70,-67,78),(756,65,-60,73),
        (770,57,-49,64),(781,45,-37,51),(790,30,-22,37),(794,18,-9,25),
        (796,7,2,16),(796.4,1,8,10)]


def cap(shape):
    rings, shades = [], []
    # Descend from the part to an oblique hairline, dipping behind the ears.
    for t in (1, .96, .89, .82, .70, .55, .39, .24, .10, .04, .017, .006):
        ring, cols = [], []
        for i in range(36):
            a = i*pi/18
            f = cos(a)
            line = 697 + 45*f if f>0 else 697 + 39*f - 15*ramp(-.07,-.42,f)*ramp(-1,-.55,f)
            z = 796.4+(line-796.4)*t
            w, near, far = lp.table(DOME, z)
            k = 1 + (.005*cos(11*a+t*3)+.008*sin(7*a-t))*sin(pi*t)
            ring.append((w*sin(a)*k,(near+far)/2+f*(near-far)*k/2,z))
            sh = .19+.66*ramp(766,662,z)+.04*sin(8*a+t*3)
            cols.append(ICE.lerp(VIOLET,sh).lerp(SHADE,ramp(.8,1,t)*.38))
        rings.append(ring)
        shades.append(cols)
    seq=shape.skin(rings, shades, False)
    shape.spike(seq[-1], (0,9,796.4), ICE)
    shape.spike(seq[0], (0,7,710), SHADE)


# The broad face is a shallow asymmetric lens. The thin back stays violet.
SECTION = [(1,0),(.79,.62),(.22,1),(-.36,.94),(-.82,.60),(-1,0),(-.46,-.81),(.52,-.75)]
UNDER = [(1,0),(.60,.85),(-.1,1),(-.71,.74),(-1,0),(0,-.63)]
FINE = [(1,0),(.05,1),(-1,0),(0,-.64)]


def frame(tangent, guide, prev):
    """Blend the transported width axis with a preferred surface direction."""
    width = tangent.cross(guide)
    if width.length < .09 and prev is not None:
        width = prev-tangent*prev.dot(tangent)
    if prev is not None:
        if width.dot(prev)<0:
            width.negate()
        carried = prev-tangent*prev.dot(tangent)
        width = carried.normalized().lerp(width.normalized(), .38)
    width.normalize()
    return width, width.cross(tangent).normalized()


def stripe(shape, edges, where, start, end, cut, colour):
    """A brush stroke following the facets, not a screen-space stroke."""
    root = len(edges)-1
    lo, hi = round(start*root), min(root, round(end*root))
    if hi-lo < 2:
        return
    rows, cols = [], []
    for j in range(lo, hi+1):
        u = (j-lo)/(hi-lo)
        center, broad, high, w, h = edges[j]
        t = where + .06 * sin(pi*u)
        r = max(.006,cut*sin(pi*u)**1.3)
        row = []
        for a in (t-r,t+r):
            a = max(-.96,min(.96,a))
            b, = lp.table(SECTION[:6], a)
            row.append(center+broad*w*a+high*(b*h+.14))
        rows.append(row)
        cols.extend((colour,colour))
    shape.grid(rows,shape.mat,close=False)
    shape.tint.extend(cols)


def lock(shape, controls, w, h, n=15, guide=None, *,
         seed=0., dark=0., root=.32, peak=.37, tip=1.3, fine=False, detail=False, under=False):
    """Sweep a closed lock with cool roots and a painted crest over the lens."""
    section = FINE if fine else UNDER if under else SECTION
    path = lp.curve(controls, n+1)
    rings, tones, edges = [], [], []
    previous=None
    normal = Vector(guide).normalized() if guide is not None else None
    for i,c in enumerate(path[:-1]):
        u=i/n
        tangent=(path[i+1]-path[max(0,i-1)]).normalized()
        outward=normal if normal is not None else Vector((c.x,c.y-7,c.z-718)).normalized()
        broad, high=frame(tangent,outward,previous)
        previous=broad
        r = root + (1-root)*sin(u/peak*pi*.5) if u<peak else (1-((u-peak)/(1-peak))**2.1)**tip
        sw = w*.5*r
        sh = h*.5*(.9*r+.1)
        if detail:
            edges.append((c,broad,high,sw,sh))
        row, cols = [], []
        for a,b in section:
            pos=c+broad*(a*sw)+high*(b*sh)
            row.append(pos)
            blue = ramp(672,485,pos.z+.17*pos.x)
            shad = .13+.43*ramp(760,694,pos.z)+dark
            shad += .17*(1-max(0,b))+.04*sin(seed+u*4)
            base = ICE.lerp(VIOLET,sat(shad)).lerp(MINT,blue*.9)
            depth = (.05 + .13*max(0,a) + .24*max(0,1-b)) if not fine else .055
            if b<0:
                depth += .17
            base = base.lerp(SHADE,depth)
            wave = 738 + .12*pos.x+2*sin(seed+u*4)
            shine = exp(-((pos.z-wave)/9)**2)*sat(b)
            base = base.lerp(MILK, .54*shine+.09*sat(b))
            cols.append(base.lerp(FROST,blue*.23*sat(b)))
        rings.append(row)
        tones.append(cols)
    ids=shape.skin(rings,tones,False)
    shape.ladder(ids[0],shape.mat)
    shape.spike(ids[-1],path[-1],tones[-1][1])
    if detail:
        stripe(shape,edges,.54,.15,.67,.035,VIOLET.lerp(ICE,.35))
        stripe(shape,edges,-.28,.31,.55,.11,MILK)
        stripe(shape,edges,.13,.29,.45,.046,MILK)
        stripe(shape,edges,-.79,.61,.94,.024,SHADE.lerp(VIOLET,.42))


def fringe(shape):
    # A lifted filament breaks the contour right at the part.
    lock(shape,[(9,-13,784),(0,-13,795),(-14,-12,799),(-29,-8,796),
                (-41,0,788),(-49,4,766)],3.4,2.2,16,(0,-1,0),fine=True,peak=.45)
    # The main sweep flows across the middle and breaks into grouped tips.
    locks = [
        ([(13,-13,783),(-13,-49,771),(-33,-60,746),(-38,-62,719),(-51,-53,698)],30,15),
        ([(15,-14,785),(-5,-47,777),(-17,-68,754),(-27,-73,728),(-41,-63,708)],26,16),
        ([(12,-11,791),(5,-46,783),(2,-70,758),(-3,-77,729),(-14,-73,716),(-28,-67,710)],25,15),
        ([(11,-11,789),(18,-46,778),(19,-71,743),(14,-74,722),(3,-71,703)],19,11),
        ([(11,-13,789),(30,-42,775),(41,-57,749),(45,-57,724),(53,-43,708)],30,14),
        ([(14,-16,790),(25,-50,777),(28,-68,751),(32,-71,727),(46,-61,709)],23,13),
        ([(12,-13,787),(-19,-31,782),(-43,-48,755),(-51,-50,723),(-65,-31,697)],25,14),
        ([(16,-7,785),(38,-23,779),(55,-34,758),(64,-35,730),(68,-27,705)],24,15),
    ]
    for i,(points,w,h) in enumerate(locks):
        lock(shape,points,w,h,20 if i==2 else 15,seed=i*.7,peak=.54,tip=1.1,detail=True)
    for i,points in enumerate((
            [(6,-40,775),(-13,-70,756),(-21,-79,734),(-35,-73,715),(-52,-54,707)],
            [(17,-38,779),(19,-69,757),(18,-78,733),(22,-72,717)],
            [(19,-55,768),(9,-73,750),(2,-82,724),(-4,-79,711),(-10,-72,701)],
            [(26,-55,768),(32,-70,748),(43,-65,724),(62,-38,711)],
            [(-15,-28,780),(-42,-52,757),(-50,-57,733),(-64,-44,711)])):
        lock(shape,points,[3,2.8,3.8,4.2,3.3][i],2,12,seed=i,fine=True)


def framing(shape):
    # Symmetric bases and deliberately different finishes by the jawline.
    for side in (-1,1):
        def emit(points,w,h,n=18,**opts):
            p=[(x*side,y,z) for x,y,z in points]
            lock(shape,p,w,h,n,(side*.77,-.66,0),seed=side*.71,**opts)
        d=side*6
        emit([(50,-15,754),(65,-20,720),(66,-25,686),(60,-40,653),
              (58,-46,629+d),(72,-37,614+d)],28,14,peak=.42,detail=True)
        emit([(50,-30,756),(62,-39,715),(58,-42,687),(53,-48,663),
              (41,-49,648+d*.3)],18,11,peak=.53,detail=True)
        emit([(44,-43,754),(54,-48,728),(52,-51,703),(48,-55,682),
              (43,-55,671)],9,5,peak=.52)
        emit([(58,-23,735),(73,-24,697),(71,-29,668),(63,-46,628),
              (67,-52,606+d)],6,3,16,fine=True)
        emit([(51,-35,744),(61,-48,711),(62,-48,679),(53,-56,657),
              (46,-62,636+d)],3.7,2,15,fine=True)
        emit([(55,8,720),(63,10,688),(57,14,667),(48,20,648),(52,23,644)],
              19,8,13,dark=.16,under=True)


def comb(shape):
    # Sweep the hair at the nape up into the asymmetric tie.
    lock(shape, [(-7,7,793),(-42,12,781),(-70,8,742),(-68,14,718),
                 (-56,40,699),(-36,57,690)],25,13,19,seed=.3,detail=True)
    lock(shape, [(-23,-27,777),(-51,-24,765),(-68,-18,732),(-65,-5,707),
                 (-54,9,692)],21,12,16,seed=1)
    lock(shape, [(12,4,789),(37,-8,782),(60,-5,758),(70,-3,727),
                 (66,11,701),(52,22,690)],24,13,17,seed=.7)
    lock(shape, [(4,-7,794),(7,23,793.3),(13,42,788.5),(23,59,779),(46,54,762)],
         28,10,12,seed=2,root=.09,peak=.59)
    for i,points in enumerate((
        [(-67,2,702),(-69,26,717),(-53,54,745),(-25,69,758),(13,71,764),(51,41,756)],
        [(-62,11,686),(-60,43,702),(-39,67,724),(-6,78,741),(31,68,751),(51,42,757)],
        [(-52,17,673),(-51,39,687),(-30,71,708),(11,79,726),(41,63,744),(52,41,757)],
        [(-38,17,662),(-31,43,671),(-4,71,690),(28,75,717),(48,56,740),(52,41,757)],
        [(-3,23,658),(19,48,671),(31,64,694),(51,58,727),(53,40,756)],
        [(41,16,668),(56,24,685),(65,30,708),(65,29,732),(53,40,756)],
        [(-68,2,725),(-57,29,765),(-26,48,779),(10,56,778),(51,41,756)])):
        lock(shape,points,23,10,16,seed=i*.71,root=.08,peak=.42,dark=.135,tip=.72,under=True)


def waterfall(shape):
    # One volume in the middle with two broken crests on either side. Leave
    # enough air under the upper bend for an arm passing over the shoulder.
    paths = [
        ([(46,38,751),(80,65,771),(106,84,735),(102,99,674),(77,114,610),
          (83,122,549),(103,121,494),(92,108,465)],61,52,(0,-1,0),.17),
        ([(52,39,751),(78,60,778),(113,77,747),(125,83,684),(103,95,622),
          (105,104,572),(136,111,528),(158,113,531)],42,26,(.75,-1,0),.06),
        ([(47,39,753),(75,66,779),(105,95,761),(119,116,697),(97,128,630),
          (95,139,574),(121,140,513),(100,130,471)],44,28,(.65,1,0),.05),
        ([(51,38,753),(70,68,773),(79,103,747),(67,121,688),(47,129,620),
          (48,134,571),(71,145,531),(78,154,497)],38,23,(-.5,1,0),.10),
        ([(53,44,754),(78,80,775),(92,108,740),(93,128,676),(69,142,609),
          (80,153,548),(87,155,507),(76,155,473)],38,19,(0,1,0),.02),
        ([(48,35,752),(69,55,765),(89,64,719),(81,78,676),(63,91,611),
          (77,101,565),(113,96,521),(116,90,498)],42,22,(0,-1,0),.08),
        ([(49,38,750),(90,49,766),(116,60,725),(121,67,684),(113,79,639),
          (117,84,610),(138,91,574),(155,96,576)],30,17,(0,-1,0),.01),
        ([(53,36,757),(90,52,774),(107,66,737),(104,70,684),(88,81,639),
          (91,88,596),(113,90,562),(144,84,553)],28,13,(0,-1,0),-.04),
        ([(51,43,756),(85,64,782),(122,87,745),(138,98,702),(149,110,667),
          (167,123,654)],26,14,(.4,1,0),-.02),
    ]
    for i,(pts,w,h,out,tone) in enumerate(paths):
        lock(shape,pts,w,h,25 if i!=8 else 19,out,seed=i*.69,dark=tone,peak=.40,
             tip=1.11,root=.23,under=i==0,detail=i in (1,3,4,5,7))
    for idx,s in enumerate((
        [(49,46,754),(91,40,754),(128,58,708),(133,74,650),(146,82,633),(161,91,632)],
        [(88,70,761),(101,55,729),(95,58,681),(87,72,635),(107,78,592),(124,73,586)],
        [(92,121,623),(87,128,567),(102,143,527),(100,156,499),(82,165,477)],
        [(98,105,623),(116,113,573),(137,115,532),(165,114,525)],
        [(71,122,685),(38,125,622),(31,136,595),(39,147,552),(59,151,530)])):
        lock(shape,s,6.4,3.3,14,(0,-1,0),fine=True,peak=.46,seed=idx)


KNOT = Vector((72, 19, 755))
OUT = Vector((.61, -.78, .12)).normalized()


def tie(shape):
    # The binding goes all the way round the bundle. The small end is
    # buried inside the cap and stays sealed as the long lengths swing.
    lines = []
    shades = []
    along = Vector((.66,.71,.24)).normalized()
    radial = along.cross(Vector((0,0,1))).normalized()
    up = along.cross(radial).normalized()
    for d,w,col in ((-9,10,NAVY),(-3,14,INDIGO),(1,17,HONEY),(2.1,17.5,HONEY),
                    (3.1,18,NAVY),(9,20,INDIGO),(10,20,HONEY),(11.3,20,HONEY),(13,18,NAVY)):
        c = Vector(PIVOT) + d*along
        ring, tone = [], []
        for i in range(12):
            u=pi*i/6
            ring.append(c + radial*(w*cos(u)) + up*(w*.95*sin(u)))
            tone.append(col.lerp(FLARE if col==HONEY else SKY, .20+.18*sin(2*u)))
        lines.append(ring)
        shades.append(tone)
    shape.skin(lines,shades)


def ribbon(shape):
    # Two rolled silk loops. Parametrize the return to the knot so the
    # facing rotates through 180 degrees around each outside fold.
    along=Vector((1,0,0))
    along=(along-OUT*along.dot(OUT)).normalized()
    up=OUT.cross(along)
    band=[-1,-.922,-.857,-.72,-.37,-.03,.40,.74,.86,.93,1]
    deep=NAVY.lerp(INDIGO,.2)
    bright=SKY.lerp(INDIGO,.23)
    knots=[deep,HONEY,INDIGO,bright,INDIGO,deep,bright,INDIGO,deep,HONEY,NAVY]

    def stitch(center,across,normal,width,pleat,ripple,edge):
        row=[]
        shade=[]
        for a,col in zip(band,knots):
            surface=1.2*cos(5*a-.7)*pleat
            point=center+across*(width*a)+normal*surface-edge*(1-abs(a))
            row.append(point+normal*.56)
            shade.append(col.lerp(FLARE if col==HONEY else SKY,ripple))
        for a in [1,.86,.48,.00,-.48,-.86,-1]:
            surface=1.2*cos(5*a-.7)*pleat
            point=center+across*(width*a)+normal*surface-edge*(1-abs(a))
            row.append(point-normal*.56)
            shade.append(HONEY.lerp(NAVY,.62) if abs(a)==.86 else INDIGO.lerp(SKY,ripple*.5))
        return row,shade

    for angle,size,width in ((93,47,15),(12,41,18)):
        direction=along*cos(angle*pi/180)+up*sin(angle*pi/180)
        across=OUT.cross(direction)
        rows,cols=[],[]
        for i in range(15):
            u=i*pi/14
            depth=size*sin(u)
            fold=cos(u)
            height=-1+11*sin(2*u)-4*sin(u)
            arc=KNOT+direction*depth+OUT*height
            normal=(OUT*(size*fold)-direction*(22*cos(2*u)-4*fold)).normalized()
            weight=sin(u)**.66
            gleam=.54*exp(-((u-.9)/.38)**2)
            pts,tones=stitch(arc,across,normal,4+(width-4)*weight,
                             1.5-weight*.97,gleam,direction*1.3*weight)
            rows.append(pts)
            cols.append(tones)
        shape.skin(rows,cols)

    def train(pts,tip,phase):
        path=lp.curve(pts,15)
        rows, cols=[],[]
        prev=None
        for i,center in enumerate(path):
            t=i/(len(path)-1)
            tangent=(path[min(i+1,len(path)-1)]-path[max(0,i-1)]).normalized()
            guide=Vector((.5*sin(pi*t+phase)+.27,-1,.0))
            across,normal=frame(tangent,guide,prev)
            prev=across
            shine=.15+.13*cos(t*pi*3.7+phase)
            hem=tangent*(6 if i==len(path)-1 else 0)
            row,shade=stitch(center,across,normal,7+(tip-7)*t,
                              1.1-t*.5,shine,hem)
            rows.append(row)
            cols.append(shade)
        shape.skin(rows,cols)

    train([KNOT,(74,18,731),(77,17,697),(82,26,671),(79,39,650),
           (89,48,633)],10,.1)
    train([KNOT,(96,28,731),(100,32,697),(109,41,672),
           (123,45,655),(138,45,656)],12,2.)


def jewel(shape,c,r,axis,steps,shades):
    b=Vector(axis).normalized()
    w=Vector((1,0,0))
    w=(w-b*w.dot(b)).normalized()
    up=b.cross(w)
    rows=[]
    tone=[]
    for t,k in ((-.7,.86),(0,1),(.67,.72)):
        row,cols=[],[]
        for j in range(steps):
            a=j*2*pi/steps
            row.append(Vector(c)+w*(r[0]*cos(a)*k)+up*(r[1]*sin(a)*k)+b*(t*r[2]))
            cols.append(shades[j%len(shades)])
        rows.append(row)
        tone.append(cols)
    seq=shape.skin(rows,tone,False)
    shape.ladder(seq[0],shape.mat)
    shape.spike(seq[-1],Vector(c)+b*r[2],shades[0])


def brooch(shape):
    jewel(shape,KNOT,(14,13,12),OUT,12,[INDIGO,NAVY,INDIGO,SKY])
    jewel(shape,KNOT+OUT*7,(9.3,10.4,5),OUT,12,[FLARE,HONEY,CARAT,HONEY])
    jewel(shape,KNOT+OUT*10,(6,7.9,4),OUT,12,[LAGOON,SURF,LAGOON,MINT])
    # A brushed-gold crescent catching a four-pointed star over the temple.
    face=Vector((-.63,-.75,.19)).normalized()
    right=Vector((1,0,0))
    right=(right-face*right.dot(face)).normalized()
    up=face.cross(right)
    pivot=Vector((-54,-53,741))

    def place(x,y,z):
        return pivot+x*right+y*up+face*z

    rows=[]
    colours=[]
    for i in range(1,21):
        t=i/21
        a=.40*pi+t*1.5*pi
        w=2.9*sin(pi*t)**1.32
        row=[]
        for dx,dz in ((w,.4),(w*.55,1.6),(-w*.68,1.18),(-w,.34),(-w*.7,-1),(w*.5,-1)):
            row.append(place((13-w*.4+dx)*cos(a),(13-w*.4+dx)*sin(a),dz))
        rows.append(row)
        colours.append([CARAT,HONEY.lerp(FLARE,.8*sin(t*3*pi)**2),HONEY,FLARE,CARAT,CARAT])
    seq=shape.skin(rows,colours,False)
    for i,a in ((0,.40*pi),(-1,1.90*pi)):
        shape.spike(seq[i],place(13*cos(a),13*sin(a),0),FLARE)

    def star(x,y,size):
        points=[]
        for i in range(8):
            a=i*pi/4
            r=.31*size if i%2 else size
            points.append(place(x+r*.78*cos(a),y+r*sin(a),1.1))
        ids=shape.add(points)
        shape.tint.extend([HONEY, CARAT, FLARE, HONEY, HONEY, CARAT, FLARE, HONEY])
        shape.spike(ids,place(x,y,3),FLARE)
        shape.spike(ids,place(x,y,-1),CARAT)

    star(1,.5,8)
    star(11,10,5)
    # Draw a slim gold bail between the small star and the outside of
    # the crescent. Both ends sit inside the metal in side views.
    link = []
    for x,y,z in [(-10,-8,0),(-11.4,-9,.3),(-12,-11,.6),(-12,-14,.95)]:
        link.append([place(x-.47,y,z),place(x,y,z+.47),
                     place(x+.47,y,z),place(x,y,z-.47)])
    shape.skin(link,[[HONEY,FLARE,HONEY,CARAT]]*len(link))
    star(-12,-14,4)
    jewel(shape,place(-3,-15,.4),(2.6,4,2),face,8,[LAGOON,SURF,MINT])


def build():
    main=Piece("Xiyu • Part and temple locks", "XY.Pearl")
    cap(main)
    comb(main)
    framing(main)
    fringe(main)
    free=Piece("Xiyu • Sea glass ponytail", "XY.Reef")
    waterfall(free)
    loops=Piece("Xiyu • Tide ribbon", "XY.Royal")
    tie(loops)
    ribbon(loops)
    accent=Piece("Xiyu • Moon clip", "XY.Aurum")
    brooch(accent)
    return [main.object(), free.object("tail"), loops.object(), accent.object()]
