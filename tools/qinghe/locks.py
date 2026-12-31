"""Campus hair in 2 mm sheet space. The blue bow stays on Qinghe's skull."""
from math import cos, exp, pi, radians, sin
from mathutils import Vector
import lowpoly as lp
from hair import DOME, Piece, frame, rgb, sat, ramp


PIVOT = (0, 55, 787)
HINGES = ((7, 111, 695), (3, 118, 555), (17, 114, 446))

# Each ramp runs from the darkest return through the midtones to the
# narrow specular strokes. Store sRGB here and linearize at output only.
PALETTES = {
    'guard': ('10111C','20212D','373644','555665','8D8DA5'),
    'guardF': ('170F1C','30202B','47333D','78545B','C6917D'),
    'baker': ('361E26','552627','783C35','B67559','FFCE93'),
    'barista': ('2D171D','4A2C28','704637','A66A49','E4AE7F'),
    'chef': ('15151B','211E2A','312E38','534750','89818D'),
    'shirt': ('211520','42272B','563C3C','88564A','BE8670'),
    'coach': ('100F1C','1C1B2B','302E3A','565363','898895'),
    'qinghe': ('281922', '3B2629', '61413C', '8F6152', 'D19D81'),
    'xiacheng': ('362127', '54322D', '805142', 'B97B59', 'F8C697'),
    'chenzhou': ('20161D', '302029', '503B3C', '7B6260', 'B38F7D'),
    'jiangxu': ('100F18', '1C1924', '302D38', '55505C', '928A9A'),
    'wenyu': ('170F12', '221921', '383134', '614F4C', '94786A'),
    'yuning': ('1E141B', '302127', '4A3936', '725655', 'AE8D77'),
    'zhixia': ('28141C', '462529', '72433C', 'A56556', 'EAAD84'),
    'taotao': ('231319', '3C2128', '533030', '82473C', 'C47E62'),
    'linyue': ('110E17', '1E1921', '382E34', '5E4C50', '917A77'),
}

AZURE, FLAX, TWILL, INK = map(rgb, ('92BEFA', 'CEE5FF', '5F8CD3', '36568C'))

# Asymmetrically bevelled veneers, with a round front and shallow return.
BROAD = [(1, 0), (.82, .56), (.48, .88), (.1, 1), (-.24, .965),
         (-.63, .8), (-.88, .45), (-1, 0), (-.51, -.77), (.46, -.82)]
MEDIUM = [(1, 0), (.76, .66), (.21, 1), (-.35, .945), (-.81, .58),
          (-1, 0), (-.42, -.74), (.54, -.72)]
FINE = [(1, 0), (.46, .86), (-.34, .92), (-1, 0), (-.43, -.84), (.48, -.72)]


class Strand(Piece):
    def __init__(self, label, key='qinghe', accessory=None):
        shades = PALETTES[key]
        self.palette = tuple(map(rgb, shades))
        self.satin = key in ('qinghe','xiacheng','yuning','zhixia','taotao','baker')
        self.swatch = '#'+(accessory or shades[2])
        name = 'QH.'+key.capitalize()+('.Trim' if accessory else '.Hair')
        super().__init__(key.capitalize()+' • '+label, name)

    def object(self, part='head'):
        obj = lp.Shape.build(self, {self.mat:self.swatch}, angle=79)
        obj['part'] = part
        mesh = obj.data
        layer = mesh.color_attributes.new(name='Tint', type='FLOAT_COLOR', domain='CORNER')
        assert len(self.tint) == len(mesh.vertices)
        linear = [tuple(lp.linear(sat(v)) for v in col)+(1.,) for col in self.tint]
        for corner, dest in zip(mesh.loops, layer.data):
            dest.color = linear[corner.vertex_index]
        return obj


def scalp(angle, z, lift=0):
    width, front, back = lp.table(DOME, z)
    return Vector(((width+lift)*sin(angle), .5*(front+back)-(.5*(back-front)+lift)*cos(angle), z))


def shell(piece, part=None, crown_lift=0):
    ink, _, mid, _, _ = piece.palette
    rings, tones = [], []
    for u in (1., .962, .91, .83, .72, .6, .49, .38, .29, .208, .137, .08, .04, .018, .006):
        ring, cols = [], []
        for i in range(48):
            a = i*pi/24
            f = cos(a)
            line = 695 + (44 if f > 0 else 32)*f
            if part is not None:
                x=70*sin(a)-part
                line+=ramp(.54,.93,f)*(7-3*exp(-(x/8)**2)+1.2*cos(a*21))
            z = 796.4+(line-796.4)*u
            k = .5*sin(a*11+u*3)+.55*cos(a*13-u*4)
            # Extra depth over the upper forehead covers the Atelier skull.
            forehead=ramp(.52,.94,f)*ramp(744,763,z)*ramp(785,774,z)
            cushion=crown_lift*ramp(759,778,z)*ramp(796,789,z)*ramp(.02,.8,f)
            ring.append(scalp(a,z,k*sin(pi*u)+3.85*forehead+cushion))
            shade = .17+.52*ramp(675, 790, z)+.08*k
            if part is not None:
                shade+=ramp(.4,.85,f)*(.2+.13*sin(a*29+5*u))
            cols.append(ink.lerp(mid, shade))
        rings.append(ring)
        tones.append(cols)
    rows = piece.skin(rings, tones, False)
    piece.spike(rows[-1], (0, 9, 796.5), mid)
    piece.spike(rows[0], (0, 9, 719), ink)


def glint(piece, layers, bands, center, length, width, x, colour, tones, strength):
    # Follow the actual ring edges, including over the top of a curled tip.
    n = len(layers)-1
    lo, hi = max(0, round((center-length)*n)), min(n, round((center+length)*n))
    if hi <= lo+1:
        return
    rings = []
    for i in range(lo, hi+1):
        t = (i-lo)/(hi-lo)
        p, right, up, w, h = layers[i]
        r = .006+sin(t*pi)**1.3*width
        a = x+.075*sin(t*pi)
        row=[]
        profile=[(u,v,*c) for (u,v),c in zip(bands,tones[i])]
        for b in (a-r, a+r):
            y,*shade=lp.table(profile,b)
            row.append(p+right*(b*w)+up*(y*h+.097))
            piece.tint.append(Vector(shade).lerp(colour,strength*sin(t*pi)**.6))
        rings.append(row)
    piece.grid(rings, piece.mat, close=False)


def lock(piece, points, w, h, n, normal=None, *, seed=1., spread=.48, root=.29,
         taper=1.2, section=MEDIUM, mode='cap', accent=False, depth=0.):
    ink, shadow, mid, light_tone, shine_tone = piece.palette
    path = lp.curve(points, n+1)
    fixed = Vector(normal).normalized() if normal is not None else None
    rings, tones, layers = [], [], []
    # Orient the cross-section at the broadest part and transport it
    # in both directions. This keeps raised roots and curved ends from
    # flipping into the dark return colour where the tangent turns over.
    previous = None
    roll = {}
    def axes(j,previous):
        p=path[j]
        tangent=(path[j+1]-path[max(0,j-1)]).normalized()
        height=p.z-718
        if mode=='bob':
            height=max(0,height)
        guide=fixed if fixed is not None else Vector((p.x,p.y-6,height)).normalized()
        return frame(tangent,guide,previous)
    for j in range(round(n*spread),-1,-1):
        roll[j]=axes(j,previous)
        previous=roll[j][0]
    for j,p in enumerate(path[:-1]):
        t=j/n
        across,upwards=roll.get(j) or axes(j,previous)
        previous=across
        if t < spread:
            r = root+(1.-root)*sin(.5*pi*t/spread)
        else:
            r = (1.-((t-spread)/(1-spread))**2.45)**taper
        half = w*.5*r
        thick = h*.5*(.93*r+.07)
        if piece.satin and mode in ('bang','comb','wave'):
            thick *= .83
        layers.append((p, across, upwards, half, thick))
        row, cols = [], []
        for a, b in section:
            q = p+across*(a*half)+upwards*(b*thick)
            row.append(q)
            light = max(0., b)
            # Deep seam, narrow warm edge and a brighter central reflection.
            edge = .5*abs(a)+.5*(1.-light)
            colour = shadow.lerp(mid, sat(.24+.75*light-.15*a+.094*cos(seed*2.33)-depth))
            colour = colour.lerp(ink, sat(edge*.64 + .17*max(0., -b)))
            lobe = .29 + .12*cos(seed+5*t)
            shine = .17*light*light+.09*exp(-((a-lobe)/.24)**2)
            if mode == 'bang':
                belt = 738+sin(seed*2)*2+q.x*.04+sin(a*3+seed)*2
                shine += .3*exp(-((q.z-belt)/9.)**2)*light
                shine += .07*light*exp(-((q.z-713)/11)**2)
                shine *= .42+.58*ramp(.02,.25,t)
            elif mode == 'wave':
                wrap = (q.z - 758 + sin(seed+a*4)*7)/14
                shine *= .74+.3*sin((t+.1)*pi)
                shine += .24*light*exp(-wrap*wrap) + .05*light*cos(seed+11*t)
                colour = colour.lerp(shadow,.08*ramp(746,674,q.z))
            elif mode == 'bob':
                shine *= .62+.2*cos(seed+5*t)
                shine += .2*light*exp(-((q.z-740+sin(seed+a*4)*3)/14)**2)
                colour = colour.lerp(light_tone, .1*ramp(701,644,q.z))
            elif mode == 'fall':
                shine *= .83+.23*cos(seed+13*t)+.39*exp(-((q.z-745)/47)**2)
                shine += .07*light*exp(-((q.z-546)/29)**2)
                colour = colour.lerp(light_tone, .23*ramp(650,455,q.z))
            elif mode == 'comb':
                colour = colour.lerp(mid,.18*light+.12)
                shine *= .42+.57*sin(pi*t)
            else:
                shine *= .62
            if piece.satin:
                # Matte fill across neighbouring locks. The width of the
                # reflected band comes from the face of the lock, leaving
                # the seam to a much thinner, lower-contrast, tapered ink line.
                fill=.25+.16*light+.07*abs(a)
                if mode in ('comb','bob','bang'):
                    fill+=.11
                colour=colour.lerp(mid,fill)
                shine*=.47
                if mode in ('bang','bob','wave'):
                    halo=exp(-((q.z-744+3*sin(seed+a*4))/22)**2)
                    shine+=.102*halo*(.25+.75*light)
                if mode=='fall':
                    shine+=.046*light
            else:
                shine*=.86
            if section is FINE:
                colour = colour.lerp(mid, .26)
            cols.append(colour.lerp(shine_tone, sat(shine)))
        rings.append(row)
        tones.append(cols)
    rows = piece.skin(rings, tones, False)
    piece.ladder(rows[0], piece.mat)
    piece.spike(rows[-1], path[-1], tones[-1][1])
    if accent:
        outer=section[:-2]
        glint(piece,layers,outer,.42+.08*sin(seed),.317,.019,-.76,ink,tones,.76)
        glint(piece,layers,outer,.48+.08*cos(seed),.337,.015,.61,light_tone,tones,.69)
        if mode in ('bang','fall') or (piece.satin and mode=='wave'):
            k=.4+.14*sin(seed)
            glint(piece,layers,outer,k,.135,.017,-.46,shadow,tones,.54)
            glint(piece,layers,outer,k+.09,.15,.014,-.36,light_tone,tones,.58)


def brushed_back(piece):
    # Work from the part and each temple up toward the elastic, following
    # the same skull sections on both sides. The rows fan over the nape.
    sweeps = [
        [(8,775),(22,785),(53,792),(94,792),(134,790),(161,783)],
        [(14,773),(37,781),(71,783),(101,783),(137,785),(162,783)],
        [(27,767),(55,769),(81,762),(110,765),(142,778),(167,784)],
        [(36,755),(62,747),(83,741),(114,748),(143,768),(167,783)],
        [(47,738),(66,723),(89,719),(113,730),(143,754),(164,780)],
        [(54,718),(74,703),(93,701),(123,715),(146,742),(165,778)],
        [(68,704),(91,690),(110,688),(133,706),(150,733),(167,779)],
        [(86,694),(109,675),(128,675),(146,702),(157,738),(168,778)],
        [(100,686),(124,675),(143,670),(159,697),(165,744),(176,780)],
        [(125,677),(147,666),(160,667),(172,689),(175,735),(178,780)],
    ]
    for side in (-1,1):
        lock(piece, [(-2,-42,772),(6*side,-31,788),(10*side,-12,794),(10*side,5,796),
                     (5*side,30,794),(2*side,53,785)], 23,7,17,
             mode='comb', seed=side, root=.36, accent=True)
        for i,path in enumerate(sweeps):
            points=[scalp(radians(a*side),z,1.45 if j else -1.4) for j,(a,z) in enumerate(path)]
            points.append(Vector((side*(9-i),54,786)))
            lock(piece,points,23 if i<2 else 27,5.,16,mode='comb',seed=i*.81+.23*side,
                 depth=.03+.011*i,root=.23,spread=.42,taper=.73,accent=i in (1,3,5,7))
        for i in range(2):
            lock(piece,[(15*side,-23,774),(42*side,-38,764-6*i),
                        (66*side,-30+8*i,752+i*4),((76+i*3)*side,-20-i*5,728-i*10),
                        (74*side,-9-i*4,707-10*i),(63*side,-7-i*3,694-13*i)],
                 2.2,1.6,25,section=FINE,seed=side+3*i,spread=.52)
        lock(piece,[(18*side,36,675),(30*side,35,663),(28*side,33,652),
                    (30*side,33,644),(35*side,35,640)],6,4,11,
             (side,.6,0),section=FINE,seed=side,spread=.22)


def fringe(piece):
    # The eyebrow gaps are intentional. Separate central locks curve right
    # while the outer fringe lifts clear of the corners of both eyes.
    bangs = [
        ([(-2,-25,777),(-30,-35,768),(-52,-40,744),(-60,-32,719),(-64,-20,702)],26,12),
        ([(2,-26,776),(29,-37,768),(50,-43,743),(59,-33,718),(64,-22,699)],26,12),
        ([(-3,-29,777),(-25,-48,771),(-42,-60,744),(-49,-54,716),(-61,-37,688)],24,13),
        ([(0,-29,777),(23,-52,769),(42,-59,744),(51,-51,714),(61,-34,687)],26,13),
        ([(-3,-29,780),(-19,-55,768),(-32,-68,742),(-37,-67,722),(-49,-57,698)],23,13),
        ([(0,-29,779),(16,-56,767),(24,-69,743),(31,-67,722),(49,-55,696)],22,13),
        ([(-3,-31,779),(-11,-60,766),(-18,-74,744),(-23,-76,724),(-31,-68,709)],17,10),
        ([(-2,-31,780),(7,-59,766),(10,-76,742),(12,-78,718),(19,-71,697)],17.6,11),
        ([(-5,-30,779),(-10,-60,765),(-11,-76,742),(-8,-80,717),(-2,-71,699)],16.6,11),
        ([(-4,-31,780),(-3,-60,766),(-3,-78,742),(1,-80,719),(11,-73,698)],16,12),
    ]
    for i,(points,w,h) in enumerate(bangs):
        lock(piece,points,w,h,20,mode='bang',section=BROAD,seed=i*.83,spread=.51,
             taper=1.12 if i<6 else .79,root=.15,accent=i>=2)
    flyaways=[
        [(-5,-36,778),(-17,-60,767),(-20,-79,741),(-20,-80,717),(-26,-71,706)],
        [(6,-44,776),(19,-73,753),(22,-79,731),(25,-73,710),(31,-67,702)],
        [(-5,-46,773),(-8,-74,754),(-8,-84,727),(-4,-80,708),(3,-74,695)],
        [(1,-32,779),(19,-59,767),(36,-72,741),(44,-64,715),(58,-46,695)],
        [(-2,-32,780),(-23,-55,768),(-40,-68,745),(-46,-62,718),(-54,-54,706)],
    ]
    for i,points in enumerate(flyaways):
        lock(piece,points,2.6,2,15,section=FINE,seed=i,mode='bang',spread=.42)
    for side in (-1,1):
        def strand(path,w,h,**kw):
            pts=[(x*side,y,z) for x,y,z in path]
            lock(piece,pts,w,h,19,(side*.68,-.77,0),seed=side,**kw)
        d=3*side
        strand([(42,-42,744),(55,-42,718),(57,-40,692),(54,-40,673),
                (56,-43,649+d),(50,-42,631+d)],13,9,spread=.39,accent=True)
        strand([(46,-41,726),(55,-43,707),(59,-39,679),(57,-44,658),
                (55,-46,651+d),(48,-45,643+d)],6,4,spread=.39)
        strand([(56,-25,722),(67,-24,694),(68,-28,673),(63,-36,655+d),
                (61,-36,638+d),(54,-33,627+d)],4.2,3,section=FINE,spread=.4)
        strand([(42,-50,738),(51,-54,717),(55,-51,696),(53,-51,681),
                (47,-49,667)],2.6,1.9,section=FINE,spread=.37)


def ponytail(piece):
    # Keep the original knot anchors. Stagger the release of each arc
    # over the shoulder, and sample the longest hooked ends most densely.
    bundles = [
        # The shaded core tapers out inside the lower wave.
        ([(0,54,787),(2,86,801),(4,101,774),(5,113,717),(0,101,645),
          (1,105,598),(1,125,563),(1,138,533),(9,138,509),(18,135,495),
          (23,127,487)],65,45,23,(0,1,0),.44,1.39),
        # Two folds nearest the collar. Keep clear of the tied-up hair.
        ([(-3,54,784),(-12,71,792),(-13,87,751),(-21,95,703),(-22,83,645),
          (-24,80,608),(-21,87,578),(-15,108,548),(-9,120,524),
          (-10,128,509),(-13,138,502)],
         31,24,27,(-.61,-1,0),.4,1.26),
        ([(2,53,787),(15,75,790),(20,98,752),(21,94,706),(18,78,651),
          (17,77,617),(19,94,579),(18,118,551),(15,129,520),
          (13,116,501),(16,102,491),(24,88,490)],
         24,15,35,(.76,-1,0),.42,1.25),
        # Primary surface at either side, with displaced inflections.
        ([(-3,54,785),(-11,73,804),(-25,105,778),(-32,115,732),(-36,108,681),
          (-38,91,627),(-37,95,594),(-35,124,551),(-24,145,527),
          (-18,145,516),(-10,151,505),(1,154,498)],
         28,18,32,(-1,-.08,0),.42,1.28),
        ([(3,54,786),(11,78,806),(27,105,782),(33,116,741),(35,116,700),
          (36,100,655),(38,91,619),(39,99,590),(38,120,565),
          (34,148,540),(32,158,517),(30,153,496),(25,139,480),
          (16,122,466),(7,103,460)],
         27,15,37,(1,.07,0),.47,1.24),
        # Back, from the shoulder over the broad wave.
        ([(0,55,787),(-3,89,809),(-15,123,785),(-22,141,736),(-20,137,686),
          (-17,123,640),(-22,117,608),(-32,127,581),(-29,142,552),
          (-22,148,538),(-11,144,529),(-5,137,526)],
         31,18,30,(-.43,1,0),.4,1.21),
        ([(3,57,787),(7,94,806),(17,124,778),(25,137,726),(18,131,675),
          (6,127,631),(-3,140,589),(-15,152,558),(-19,166,526),
          (-15,161,509),(-9,157,495),(-2,159,485),(5,164,477),(12,176,475)],
         24,15,31,(-.09,1,0),.45,1.22),
        ([(4,54,786),(17,92,797),(18,122,769),(11,131,724),(0,131,687),
          (-13,135,644),(-23,154,611),(-30,169,588),(-40,185,558),
          (-45,183,537),(-42,171,522),(-30,151,513)],
         20,13,31,(-.51,1,0),.45,1.18),
        # Longest back-facing lock. Roll toward the shoulder before the return.
        ([(1,57,789),(8,80,806),(9,130,785),(5,146,748),(4,144,706),
          (-5,143,651),(-8,149,617),(1,156,585),(16,168,554),
          (25,171,526),(24,165,505),(14,154,481),(12,138,461),
          (18,116,450),(28,95,451),(37,80,461)],
         32,17,44,(.19,1,0),.51,1.12),
        # Narrow crossover emerges on the left of the nape, ends off the main arc.
        ([(-3,54,786),(-14,107,802),(-11,144,758),(-4,154,715),(12,152,670),
          (36,141,634),(52,134,608),(55,131,581),(47,142,552),
          (39,153,540),(28,159,536)],
         16,10,31,(.46,1,0),.41,1.17)
    ]
    for i,(points,w,h,n,axis,peak,taper) in enumerate(bundles):
        lock(piece,points,w,h,n,axis,mode='fall',seed=i*.75,
             root=.28,spread=peak,taper=taper,section=MEDIUM if i else BROAD,
             accent=i in (3,4,5,6,8,9),depth=.19 if not i else 0.)
    # The finer contours split from a broad lock, then sweep back into it.
    wisps = [
        ([(-4,56,786),(-26,104,781),(-40,118,725),(-41,108,667),
          (-48,118,627),(-57,147,591),(-55,157,570),(-43,163,548),(-24,162,527)],6.4,23,(-.91,.62,0)),
        ([(2,59,786),(26,105,783),(42,131,728),(43,136,680),
          (52,143,636),(59,159,600),(55,172,571),(44,165,550),(34,151,539)],5.6,23,(1,.26,0)),
        ([(6,65,799),(12,121,795),(22,146,756),(28,149,710),
          (19,145,677),(11,139,651),(5,142,626),(2,148,607)],4.3,22,(.65,.72,0)),
        ([(-12,84,797),(-17,127,781),(-19,147,745),(-23,150,705),
          (-29,148,656),(-31,164,621),(-35,177,599),(-38,183,579),(-41,182,556)],4.4,23,(-.95,.51,0)),
        ([(22,116,682),(29,117,649),(38,136,601),(45,153,566),
          (38,162,534),(26,163,497),(15,154,467),(13,137,447),(19,116,444),(31,99,451)],4.7,23,(.59,1,0)),
        ([(-31,110,712),(-41,96,676),(-46,79,627),(-40,75,597),
          (-36,94,568),(-23,118,548),(-13,123,526),(-10,114,503),(2,101,499)],7.2,24,(-.91,-.21,0)),
        ([(31,109,685),(43,87,643),(51,75,608),(46,83,580),
          (36,104,560),(25,122,553)],4.3,17,(1,.04,0)),
        ([(33,115,743),(40,112,711),(45,109,682),(46,100,658),
          (47,97,631),(49,108,597),(46,132,561),(37,148,543),(25,153,520)],10.2,22,(1,-.17,0))
    ]
    for i,(points,w,n,axis) in enumerate(wisps):
        lock(piece,points,w,.54*w,n,axis,seed=i*.75,mode='fall',section=FINE,root=.27)


def knot(piece):
    # A closed binding spans the seam between the static gathered hair
    # and the dynamic tail. The sky-blue loops are folded back into it.
    fixed=Vector(PIVOT)
    rows, colours=[], []
    across=Vector((1,0,0))
    up=Vector((0,-.48,.88)).normalized()
    axis=up.cross(across)
    for d,r,col in ((-11,15,INK),(-5,19,TWILL),(-2,20,FLAX),(1,20,AZURE),
                    (4,19,AZURE),(7,19,TWILL),(10,18,INK)):
        rows.append([fixed+axis*d+(across*cos(i*pi/8)+up*sin(i*pi/8))*r for i in range(16)])
        colours.append([col]*16)
    piece.skin(rows,colours)
    center=Vector((0,42,803))
    out=Vector((0,-.95,.31)).normalized()
    top=out.cross(across)
    widths=(-1,-.91,-.58,-.15,.28,.74,.93,1)
    material=(TWILL,AZURE,FLAX,AZURE,TWILL,AZURE,FLAX,TWILL)

    def cloth(point,lateral,normal,w,fold,light,end=Vector((0,0,0))):
        path, colours = [],[]
        for side in (1,-1):
            for a,col in zip(widths,material):
                u=a*side
                buckle=fold*(cos(4.8*u-.68)+.4*sin(3*u))
                path.append(point+lateral*w*u+normal*(side*.62+buckle)-end*(1.-abs(u)))
                base=col if side>0 else col.lerp(TWILL,.41)
                colours.append(base.lerp(FLAX,light).lerp(INK,.21*(1.-light)))
        return path,colours

    for side in (-1,1):
        outwards=across*side
        direction=.937*outwards+.349*top
        lateral=.937*top-.349*outwards
        rows,colours=[],[]
        for i in range(17):
            a=i*pi/16
            k=sin(a)
            d=35*k
            depth=9*sin(2*a)-1.3*k
            rise=1.1*k
            p=center+direction*d+out*depth+top*rise
            normal=(38*cos(a)*out-direction*(18*cos(2*a)-1.3*cos(a))).normalized()
            row,cs=cloth(p,lateral,normal,4.3+8.1*k**.62,
                         1.5-.71*k,.14+.49*exp(-((a-1.01)/.59)**2),direction*k*2.7)
            rows.append(row);colours.append(cs)
        piece.skin(rows,colours)
        path=lp.curve([center+outwards*6,(side*21,55,788),(side*34,69,761),
                       (side*44,79,733),(side*49,86,709),(side*51,94,695)],15)
        rows,colours=[],[]
        for j,p in enumerate(path):
            tangent=(path[min(j+1,14)]-path[max(0,j-1)]).normalized()
            v=j/14
            normal=Vector((side*.8,-.5-.15*sin(v*pi),0))
            width=tangent.cross(normal).normalized()
            normal=width.cross(tangent).normalized()
            row,cs=cloth(p,width,normal,6+3.2*v,1.1-.4*v,
                         .17+.28*sin(5.5*v)**2,tangent*(5 if j==14 else 0))
            rows.append(row);colours.append(cs)
        piece.skin(rows,colours)
    rows,colours=[],[]
    for d,r,col in ((-5,.75,INK),(-4,.95,TWILL),(0,1,AZURE),(4,.99,TWILL),(5,.82,INK)):
        rows.append([center+across*d+out*(7*cos(a*pi/6)*r+4)+top*(8.2*sin(a*pi/6)*r)
                     for a in range(12)])
        colours.append([col.lerp(FLAX,.6*max(0.,sin(a*pi/6+.72))) for a in range(12)])
    piece.skin(rows,colours)


def build(key='qinghe'):
    if key in ('yuning','zhixia','taotao','baker'):
        from locks_arranged import build
        return build(key)
    if key in ('linyue','jiangxu','chenzhou','wenyu'):
        from locks_short import build
        return build(key)
    if key == 'xiacheng':
        from locks_bob import build
        return build()
    if key!='qinghe':
        raise ValueError(key)
    body=Strand('Parted fringe and gathered hair')
    shell(body)
    brushed_back(body)
    fringe(body)
    tail=Strand('Chestnut ponytail')
    ponytail(tail)
    silk=Strand('Sky blue satin bow',accessory='92BEFA')
    knot(silk)
    return [body.object(),tail.object('tail'),silk.object()]
