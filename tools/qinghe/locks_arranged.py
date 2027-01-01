"""Pinned, braided and coiled styles for the campus cast."""
from math import sin, cos, pi, radians, tau
from mathutils import Vector
from locks import BROAD, FINE, Strand, lock, rgb, sat, scalp, shell


def curtains(hair, key):
    # A soft part reveals both brows, with longer free ends over the ears.
    high=key=='taotao'
    side_part=key=='zhixia'
    for s in (-1,1):
        shift=10 if side_part else -4 if not high else 0
        def add(path,w,h,seed,mode='bang',thin=False):
            points=[(s*x+shift*(1-i/(len(path)-1)),y,z+.9*s*sin(i))
                    for i,(x,y,z) in enumerate(path)]
            lock(hair,points,w,h,18 if not thin else 16,seed=seed+.17*s,mode=mode,
                 section=FINE if thin else BROAD,spread=.52,root=.24,accent=not thin)
        add([(1,-56,743),(5,-70,753),(14,-79,748),(19,-80,729),
             (29,-69,707)],16,8,8,'wave')
        add([(1,-21,786),(21,-46,777),(44,-55,755),(57,-48,733),
             (64,-31,712),(67,-14,698)],25,12,3,'bob')
        add([(1,-25,782),(21,-50,777),(38,-65,753),(48,-64,728),
             (58,-50,712),(68,-27,706)],24,12,7,'bob')
        add([(2,-34,777),(17,-60,771),(29,-74,744),(40,-71,720),
             (55,-57,702),(63,-35,698)],22,12,2)
        add([(0,-51,751),(12,-68,764),(21,-78,744),(27,-79,725),
             (38,-70,709),(52,-54,701)],19,10,5)
        add([(3,-41,772),(15,-70,770),(25,-81,751),(35,-77,730),
             (48,-65,718),(62,-49,707)],15,9,4,'wave')
        add([(13,-51,768),(22,-78,761),(31,-83,741),(43,-75,717),
             (59,-54,699),(70,-34,702)],3.6,2.5,4,'bang',True)
        add([(3,-67,756),(13,-82,750),(16,-86,733),(20,-79,715),
             (29,-67,704)],2.4,1.8,1,'bang',True)
        add([(39,-48,752),(52,-52,727),(56,-47,703),(55,-43,684),
             (58,-43,660-6*high),(53,-44,646-10*high)],10,7,9,'bob')
        add([(46,-47,733),(57,-50,713),(63,-39,690),(64,-37,668),
             (58,-36,651-4*high),(48,-39,645-7*high)],4.1,2.8,1,'bob',True)
        if high:
            add([(40,-63,733),(50,-68,717),(66,-55,705),(80,-35,705),(87,-26,712)],
                5.5,3.3,3,'wave',True)
            add([(58,-45,720),(69,-35,691),(77,-19,676),(75,-12,656),(68,-21,645)],
                2.9,2.3,6,'bob',True)
        add([(-1,-55,744),(3,-66,754),(6,-62,767),(8,-48,781),(14,-23,784)],
            14,6,2,'comb')
        add([(1,-12,789),(12,-39,787),(27,-60,769),(40,-67,746),(56,-56,725),
             (66,-37,713)],13,8,6,'bob')
    if side_part:
        lock(hair,[(9,-44,764),(-2,-67,766),(-9,-82,746),(-9,-84,727),
                   (-5,-80,713),(1,-73,703)],16,9,21,mode='bang',section=BROAD,
             seed=7.5,spread=.51,accent=True)
        lock(hair,[(8,-56,760),(0,-77,752),(-4,-86,735),(-1,-84,718),(6,-74,706)],
             2.6,1.8,19,mode='bang',section=FINE)
        lock(hair,[(11,-32,781),(6,-55,783),(-13,-74,764),(-24,-79,738),
                   (-30,-75,715),(-38,-69,699)],15,8,22,mode='wave',seed=.6,accent=True)


def toroid(piece,center,axis,radius,thick,stretch,count,folds,red=False):
    axis=Vector(axis).normalized()
    u=Vector((1,0,0))
    v=axis.cross(u)
    if red:
        ink,shadow,mid,lit,hot=map(rgb,('521626','89182A','B62634','E83A46','FF8B75'))
    else:
        ink,shadow,mid,lit,hot=piece.palette
    rows,colors=[],[]
    for i in range(count):
        theta=tau*i/count
        radial=u*cos(theta)+v*sin(theta)
        ring,cols=[],[]
        for j in range(16):
            a=tau*j/16
            phase=folds*theta-(1 if red else 2.9)*sin(a)+.55*cos(a)
            ridge=.5+.5*cos(phase)
            seam=(1-ridge)**5
            h=thick*(.86+.23*ridge-.07*seam)
            r=radius+h*cos(a)
            z=stretch*h*sin(a)
            if red:
                z+=3.3*sin(phase)+1.3*sin(2*phase+.5)
                r+=2.3*cos(phase-.72)
            else:
                z+=.9*sin(3*theta)
                r+=1.3*cos(theta*3+sin(a))
            ring.append(Vector(center)+radial*r+axis*z)
            falloff=.48+.42*cos(a)+.21*sin(a)
            shade=shadow.lerp(mid,sat(.23+.36*ridge+.31*falloff))
            shade=shade.lerp(ink,sat(.56*seam+.25*(1-falloff)))
            shine=(.13+.15*ridge+.19*cos(phase+.87))*sat(falloff)
            shade=shade.lerp(lit,sat(shine))
            shade=shade.lerp(hot,(.086 if not red else .22)*ridge*sat(falloff)**2)
            cols.append(shade)
        rows.append(ring)
        colors.append(cols)
    ids=piece.skin(rows,colors,False)
    for i in range(16):
        k=(i+1)%16
        piece.face([ids[-1][i],ids[-1][k],ids[0][k],ids[0][i]],piece.mat)


def updo(hair):
    # Spiral ridges over a dark core, with loose hairs lifted clear of the knot.
    center=Vector((0,51,810))
    normal=Vector((0,.544,.839)).normalized()
    east=Vector((1,0,0))
    north=normal.cross(east)
    knot=Strand('Wound knot','taotao')
    toroid(knot,center,normal,21,19,1.39,96,10)
    toroid(knot,center-normal*4,normal,9,10,2.1,16,4)
    for i in range(6):
        theta=i*tau/6
        path=[]
        for j in range(8):
            a=-1.38+.49*j
            turn=theta+.38*sin(a)
            r=21+(24+2.6*sin(i))*cos(a)
            h=29*sin(a)
            path.append(center+r*(east*cos(turn)+north*sin(turn))+normal*h)
        lock(knot,path,2.35,2.,20,seed=i,mode='comb',section=FINE)
        # Loose return of the twist, a narrow lock to each larger lobe.
        for j in range(len(path)):
            offset=normal.cross(path[j]-center).normalized()
            path[j]+=offset*(3.32+.38*cos(j+i))
        lock(knot,path,1.28,1.27,18,seed=i+.4,mode='comb',section=FINE)
    for side in (-1,1):
        for i,path in enumerate((
                [(4,780),(16,789),(50,794),(94,795),(140,791)],
                [(14,775),(39,781),(71,786),(105,785),(139,787)],
                [(28,765),(55,763),(79,765),(108,775),(146,787)],
                [(36,753),(63,742),(83,745),(108,763),(134,781)],
                [(44,735),(68,725),(87,727),(111,751),(140,778)],
                [(49,719),(72,708),(93,715),(119,749),(146,776)],
                [(70,704),(94,692),(109,711),(126,755),(151,775)],
                [(95,688),(109,681),(120,711),(134,752),(155,780)])):
            points=[scalp(radians(side*a),z,-1.4 if j==0 else 2.)
                    for j,(a,z) in enumerate(path)]
            points.append((side*(10-i),39,789))
            lock(hair,points,25,6,18,mode='comb',seed=i+.3*side,root=.32,
                 spread=.43,taper=.77,accent=i%2==0)
        for i in range(4):
            a=side*(125+15.5*i)
            path=[scalp(radians(a),z,3 if j else .5)
                  for j,z in enumerate((666-2*i,683,712,740,768,785))]
            path.append((side*(22-i*4),43,791))
            lock(hair,path,26,6,16,mode='comb',seed=side+i,
                 root=.62,spread=.44,accent=i%2==0)
        lock(hair,[(22*side,24,673),(33*side,31,654),(36*side,33,646),
                   (41*side,36,638),(39*side,41,629)],3.4,2.6,13,
             mode='comb',seed=side,section=FINE)
        lock(hair,[(7*side,29,661),(16*side,71,690),(16*side,80,717),(14*side,78,747),
                   (9*side,65,771),(4*side,42,788)],23,6,17,seed=side,
             mode='comb',spread=.57,accent=True)
        lock(hair,[(26*side,-41,774),(51*side,-33,769),(73*side,-18,749),
                   (79*side,-1,724),(77*side,15,701),(68*side,33,694)],
             2.7,2.2,21,seed=side,mode='comb',section=FINE)
        # Sweep the short ends into the nape in overlapping arcs. Set
        # their roots inside the hairline to keep the profile continuous.
        for i in range(4):
            path=[(side*(8+i*6),34,649+3*i),(side*(13+7*i),49,667),
                  (side*(19+10*i),65-i*5,687+3*i),
                  (side*(26+9*i),76-6*i,715+4*i),
                  (side*(20+9*i),79-i*6,742+2*i),
                  (side*(12+8*i),65-3*i,766),(side*(8+4*i),36,789)]
            lock(hair,path,10.+i,5.2,20,seed=i+.15*side,mode='comb',
                 root=.07,spread=.48,accent=i%2==1)
        lock(hair,[(side*19,36,660),(side*27,36,647),(side*27,38,635),
                   (side*22,40,626),(side*15,38,625)],1.9,1.7,16,
             seed=side,mode='bob',section=FINE)
        lock(hair,[(side*3,-62,746),(side*6,-78,754),(side*18,-85,742),
                   (side*23,-82,726),(side*29,-72,711),(side*39,-60,698)],
             3.4,2.63,21,mode='wave',section=FINE,seed=side,accent=True)
        lock(hair,[(side*44,-49,732),(side*56,-48,704),(side*53,-46,686),
                   (side*48,-47,666),(side*49,-50,652),(side*56,-51,645)],
             3.27,2.18,20,mode='bob',section=FINE,seed=side)
    ring=Strand('Cherry scrunchie','taotao',accessory='B62634')
    toroid(ring,(0,34,792),normal,30,6.8,1.21,106,12,True)
    return ring,knot


def waterfall(hair,tail):
    # Near the shoulders the inner edge of the hair turns behind the
    # sleeves, while the long outer layer continues into a rounded hem.
    for side in (-1,1):
        def around(a,r,d,z,depth=None):
            return (side*r*sin(a),d-(r if depth is None else depth)*cos(a),z)
        for i in range(8):
            a=radians(80+13.2*i)
            shift=.077*sin(i*2.4+side*.42)
            wiggle=5*cos(i*2+side*.42)
            # One continuous strand from part to tip. The exporter assigns
            # everything above the first hinge to the skull.
            path=[(-3,-17+4*i,790),around(a-.31,28,2,794),
                  around(a-.14,53,3,779),around(a-.06,69,5,755),
                  around(a,74,7,720),around(a+shift,71,17,698,66),
                  around(a+.01,74,37,662,54),around(a+shift,77,60,623,39),
                  around(a+shift,83,78,576,42),around(a-shift,83+wiggle,85,530,44),
                  around(a+.04+shift,67,78,482+wiggle,46),
                  around(a+.26,48,73,457+wiggle,32),around(a+.67+.24*side,24,72,447+wiggle,17)]
            lock(tail,path,25+3*sin(i),15+sin(i),36,
                 mode='bob',seed=i*1.3+side*.31,root=.38,spread=.39,taper=.89,accent=i%3!=2)
        for i in range(3):
            a=radians(103+33*i)
            path=[around(a,57,11,707,57),around(a,57,40,655,29),
                  around(a,63,68,594,22),around(a-.21,63,72,527,22),
                  around(a-.32,52,69,482,29),around(a,20,65,450,16)]
            lock(tail,path,52,38,16,(side*.22,1,0),mode='fall',seed=i,
                 root=.6,spread=.49,taper=.95,depth=.19)
        path=[(18*side,-29,786),(41*side,-40,774),(61*side,-40,749),
              (70*side,-21,704),(67*side,-11,673),(57*side,-11,644),(48*side,-24,624)]
        lock(hair,path,19,11,18,seed=side,mode='bob',accent=True)
        path=[(46*side,-41,755),(66*side,-30,735),(73*side,-24,702),
              (74*side,-22,660),(68*side,-19,633),(62*side,-7,623)]
        lock(hair,path,3.2,2.4,17,seed=side,section=FINE,mode='bob')
        for i in range(2):
            path=[(63*side,36+9*i,692),(74*side,48+14*i,645),(88*side,65+19*i,598),
                  ((94+i*5)*side,77+21*i,544),((89-i*4)*side,77+27*i,503),
                  (67*side,69+18*i,474),(43*side,56+20*i,468+side*7)]
            lock(tail,path,6 if i else 3.6,3,18,(side,.5,0),seed=side+i,
                 section=FINE,mode='fall')
        lock(tail,[(9*side,56,765),(24*side,82,726),(35*side,89,661),
                   (38*side,111,603),((34+side*8)*side,133+side*3,558),(20*side,140+side*5,516-side*11),
                   (2*side,123+side*3,488-side*16),(-29*side,106,476-side*18)],23,11,29,
             (.1*side,1,0),mode='fall',seed=side,root=.35,spread=.45,accent=True)
        lock(hair,[(0,-21,786),(18*side,-32,787),(46*side,-38,766),(63*side,-37,737),
                   (68*side,-26,707),(68*side,-20,667),(64*side,-20,640)],
             16,8,21,seed=side,mode='bob',accent=True)
    lock(tail,[(-5,54,753),(-2,77,706),(6,79,638),(-6,93,563),
               (10,104,505),(4,85,457),(-23,71,447)],48,38,23,
         (0,1,0),seed=1,mode='fall',root=.59,spread=.59)
    lock(tail,[(-6,-5,791),(6,45,791),(16,77,763),(13,89,708),(-1,100,648),
               (-13,118,591),(-15,135,546),(-7,135,510),(14,119,480),(38,91,473)],
         21,11,30,seed=4,mode='bob',root=.29,spread=.45,accent=True)


def petal(piece,center,u,v,w,base,hot):
    rows,colours=[],[]
    for j in range(1,8):
        a=pi*j/8
        points,tones=[],[]
        for i in range(10):
            b=tau*i/10
            p=center+u*cos(a)+(v*cos(b)+w*sin(b))*sin(a)
            points.append(p)
            tones.append(base.lerp(hot,sat(.48+.25*cos(a)+.38*sin(b))))
        rows.append(points)
        colours.append(tones)
    ids=piece.skin(rows,colours,False)
    piece.spike(ids[0],center+u,hot)
    piece.spike(ids[-1],center-u,base)


def daisy():
    piece=Strand('Pressed daisy','yuning',accessory='FFDAA0')
    center=Vector((63,-51,736))
    out=Vector((.72,-.67,.24)).normalized()
    across=Vector((.67,.72,0)).normalized()
    up=out.cross(across)
    tea,olive,cream,ivory,gold,light=map(rgb,('567447','AFBE69','E2B882','FFF7D9','D78122','FFE38A'))
    for a in (-.4,-.86,-1.8):
        d=across*cos(a)+up*sin(a)
        petal(piece,center+10*d-2*out,8.7*d,3.7*out.cross(d),1.82*out,tea,olive)
    for i in range(6):
        a=tau*i/6+.09
        d=across*cos(a)+up*sin(a)
        petal(piece,center+8.2*d+1.9*out,6*d+1.4*out,4.35*out.cross(d),
              2.3*out,cream,ivory)
    petal(piece,center+out*4.3,out*3.6,across*4.4,up*4.4,gold,light)
    return piece


def plait(hair,tail):
    # An overlapping herringbone fan leads into a continuous three-strand plait.
    for side in (-1,1):
        for i in range(9):
            a=radians(64+13.85*i)
            def p(az,z,lift):
                return scalp(side*(a+radians(az)),z,lift)
            reach=(8-i)/8
            path=[(8,-20+3*i,790),p(-8,790,2.8),p(-6,778,4.3),
                  p(9*reach,747,4.2),p(24*reach,718,5),p(44*reach,694,6),
                  ((43-5*i)*side,42+2.8*i,679),
                  ((24-3*i)*side,50+1.3*i,665),(-7*side,49,650)]
            lock(hair,path,27,11,17,seed=i+side*.31,mode='bob',root=.29,
                 spread=.49,taper=.88,accent=i%3==0)
        for i in range(3):
            path=[((39-10*i)*side,-33,750+11*i),
                  ((61-3*i)*side,-30,729+15*i),
                  ((71+1.5*i)*side,-4,710+14*i),
                  ((66+2*i)*side,31,701+14*i),
                  ((45+3*i)*side,58,687+11*i),
                  ((21+2*i)*side,65+5*i,674+5*i),
                  (-6*side,53,655)]
            lock(hair,path,18+2*i,10,20,seed=.62*side+i,mode='bob',root=.27,
                 spread=.54,taper=1.18,accent=i==1)
        path=[(49*side,-31,758),(69*side,-22,740),(79*side,-12,711),
              (74*side,19,690),(57*side,34,681),(43*side,49,670)]
        lock(hair,path,3.1,2.3,18,seed=side,section=FINE,mode='bob')
    ink,shadow,mid,lit,shine=tail.palette
    for strand in range(3):
        rows,colours=[],[]
        for i in range(61):
            t=i/60
            angle=3.38*pi*t+tau*strand/3.
            r=1-.39*t-.16*max(0.,1-13*(1-t))
            x=15.5*r*sin(angle)+1.7*sin(t*tau)
            y=39+38*sin(.54*pi*t)+8.7*r*sin(2*angle)
            z=668-164*t
            center=Vector((x,y,z))
            dx=15.5*r*cos(angle)*3.38*pi/164
            # A sloping cross-section carries the woven ridge across its
            # neighbour with a real over-under change every half turn.
            u=Vector((1,0,dx)).normalized()
            v=Vector((0,1,0))
            ring,cols=[],[]
            for j in range(14):
                a=tau*j/14
                ridge=cos(4*a+.45*sin(angle))
                ring.append(center+u*(14.35*r*cos(a))+v*(12.85*r*sin(a)+.33*ridge))
                light=.5+.5*abs(sin(a))
                tone=shadow.lerp(mid,sat(.2+.69*light+.08*ridge))
                tone=ink.lerp(tone,sat(.59+.43*light+.12*sin(2*angle)))
                glow=.34*abs(sin(a))**3+.15*max(0.,ridge)
                tone=tone.lerp(lit,glow)
                tone=tone.lerp(shine,.14*max(0.,sin(a))**3*max(0.,sin(2*angle)))
                cols.append(tone)
            rows.append(ring)
            colours.append(cols)
        tail.skin(rows,colours)
    for i in range(7):
        a=tau*i/7
        x=9*sin(a)
        y=75+9*cos(a)
        path=[(x*.49,75,514),(x,y,499),(x*1.33,y+2,477),
              (x*1.25-5,y+4,461),(x-13,y-5,452+4*cos(i)),
              (x-18,y-11,455+9*sin(i))]
        lock(tail,path,14,10,15,(sin(a),cos(a),0),mode='fall',seed=i,
             root=.56,spread=.52,taper=.97,accent=i%3==0)


def pink_ribbon():
    piece=Strand('Rose knot','zhixia',accessory='FFA2AD')
    center=Vector((0,86,509))
    pink,berry,rim,light=map(rgb,('FBA7B0','AD4B64','FFCED0','FFE8D8'))
    out=Vector((0,1,0))
    top=Vector((0,0,1))
    across=Vector((1,0,0))
    # Bevelled folded loops and two open ends.
    toroid(piece,(0,76,508),top,11,2.8,1.36,32,8,True)
    for side in (-1,1):
        for loop in (True,False):
            rows,colors=[],[]
            for i in range(13):
                t=i/12
                if loop:
                    u=sin(pi*t)
                    p=center+across*(side*21*u)+top*(4*u)+out*(6*sin(t*tau))
                    right=(top-across*.18*side).normalized()
                    up=(out*(21*cos(pi*t))-across*(side*12*cos(t*tau))).normalized()
                    r=3+5.2*u**.8
                else:
                    p=center+across*(side*15*t**.77)-top*(39*t)+out*(3*sin(4*t)-2*t)
                    right=(across*side+top*.4).normalized()
                    up=out
                    r=4+2.1*t
                ring,cols=[],[]
                for k in (1,-1):
                    for j,col in enumerate((berry,rim,pink,rim,pink,berry)):
                        u=k*(j*.4-1)
                        pleat=.99*cos(u*5+.7)+.52*k
                        q=p+up*pleat+right*(r*u)
                        if not loop and i==12:
                            q+=top*(3.6*(1-abs(u)))
                        ring.append(q)
                        cols.append(col.lerp(light,.28*sin(t*pi)**2).lerp(berry,.15*(1-k)))
                rows.append(ring)
                colors.append(cols)
            piece.skin(rows,colors)
    petal(piece,center+3*out,6*top,4*across,5*out,berry,rim)
    return piece


def build(key):
    hair=Strand('Parted hair',key)
    shell(hair,0,crown_lift=5.2 if key=='taotao' else 0)
    curtains(hair,key)
    if key=='taotao':
        ring,knot=updo(hair)
        return [hair.object(),ring.object(),knot.object()]
    if key=='yuning':
        tail=Strand('Silk waterfall',key)
        waterfall(hair,tail)
        return [hair.object(),tail.object('tail'),daisy().object()]
    if key=='zhixia':
        tail=Strand('Three-strand braid',key)
        plait(hair,tail)
        return [hair.object(),tail.object('tail'),pink_ribbon().object('tail')]
    raise ValueError(key)
