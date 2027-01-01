"""Two haircuts and facial details designed to sit under duty caps."""
from math import cos, sin, tau
from mathutils import Vector
import lowpoly as lp
import portraits
from linyue_face import Player
from locks import Strand, shell, lock, scalp, FINE
from locks_short import fringe, nape


class Officer(portraits.Portrait):
    def ears(self):
        if self.info.male:
            return Player.ears(self)
        return super().ears()

    def makeup(self):
        self.palette.update(lash='#211920',line='#582C31',smile='#7C3438',
                            shadow='#C67A68' if self.info.male else '#DE8A80')
        return super().makeup()


def nape_line(hair):
    # A curved understory covers the gaps between the tapered ends seen
    # edge-on. Tuck both ends behind the upper helix.
    rows=[]
    for t in (0.,.034,.09,.19,.37,.62,.86,1.):
        ring=[]
        for j in range(43):
            a=1.63+(tau-3.26)*j/42.
            k=max(0.,-cos(a))
            base=689.-34.6*k**.63+.71*sin(5.*a)
            z=base+t*(719.-base)
            p=scalp(a,z,1.5+1.35*t)
            p.y+=3.7*(1.-t)*k
            ring.append(p)
        ids=hair.add(ring)
        rows.append(ids)
        for j in range(len(ring)):
            c=hair.palette[1].lerp(hair.palette[2],.49*t+.13*cos(j*2.64))
            hair.tint.append(c)
    for a,b in zip(rows,rows[1:]):
        for j in range(len(a)-1):
            hair.face([a[j],a[j+1],b[j+1],b[j]],hair.mat)


def side_part(hair):
    """Slick temples, broken forelock and a taper below the cap band."""
    shell(hair,18)
    nape_line(hair)
    nape(hair,'wenyu')
    for s in (-1,1):
        for i in range(9):
            # Sweep away from the right part into the occipital curve.
            theta=.73+.226*i
            points=[scalp((theta+d)*s,z,b) for d,z,b in (
                (-.22,760,1.),(-.17,738,3.),(.04,723,4.),(.21,710,2.),(.31,694,1.))]
            lock(hair,points,17,6,11,mode='comb',root=.82,seed=i+2.1*s)
    layers=[
        ([(14,-37,763),(7,-58,750),(-7,-69,740),(-29,-66,729),(-52,-45,733)],24,11),
        ([(24,-41,756),(7,-65,747),(-23,-69,737),(-42,-56,721),(-58,-34,720)],22,12),
        ([(23,-31,766),(2,-53,755),(-20,-64,752),(-49,-55,736),(-67,-25,730)],21,13),
        ([(17,-37,761),(26,-55,748),(40,-54,729),(55,-42,717),(62,-21,704)],21,11),
        ([(13,-23,767),(35,-44,753),(52,-43,739),(68,-19,723)],23,9),
        ([(8,-40,758),(-3,-60,741),(-20,-69,735),(-34,-63,726),(-39,-57,710)],14,7)]
    fringe(hair,layers,[
        ([(9,-54,756),(1,-68,740),(-16,-73,730),(-22,-70,716),(-20,-68,709)],6.3),
        ([(11,-53,754),(4,-68,732),(-1,-72,722),(1,-70,710)],4.1),
        ([(21,-46,758),(28,-62,737),(49,-54,721),(54,-46,706)],4.3),
        ([(9,-52,757),(-23,-69,745),(-49,-56,725),(-57,-41,719)],3.2)])


def chignon(hair):
    """Pinned at the occiput. The edge of the spiral stays above the collar."""
    from locks_arranged import toroid
    hair.satin=True
    shell(hair,-13)
    nape_line(hair)
    centre=Vector((0,80,675))
    normal=Vector((0,1,-.19)).normalized()
    x=Vector((1,0,0))
    v=normal.cross(x)
    for s in (-1,1):
        for i in range(6):
            theta=1.71+i*.213
            path=[scalp(s*(theta+d),z,b) for d,z,b in ((-.17,726,1.),(-.07,707,3.),(.05,682,2.))]
            path.extend([(s*(46.-i*5.),30.+i*4.,676.-i*1.73),
                         (s*(30.-i*3.4),44.+i*3.4,665.-i*1.1),
                         (s*(19.-i*2.7),58.+i*1.6,664.-.81*i),centre])
            lock(hair,path,18,7,14,mode='comb',seed=i+2.*s,root=.65)
        for i in range(11):
            a=.97+.192*i
            points=[scalp(s*(a+d),z,b)for d,z,b in (
                    (-.23,761,1.),(-.19,735,4.),(.09,716,7.),(.46,700,4.))]
            points.extend([(s*(40.-i*3.6),56+i*2.2,681.-i*1.42),centre+Vector((s*8,0,0))])
            lock(hair,points,20,9,15,mode='comb',root=.58,spread=.49,taper=.72,seed=i+1.5*s)
        lock(hair,[(51*s,-26,747),(62*s,-32,722),(65*s,-25,696),
                   (59*s,-26,672),(54*s,-34,654),(55*s,-39,642)],
             12,7,20,mode='wave',root=.61,seed=6*s)
        lock(hair,[(61*s,-22,719),(67*s,-19,697),(62*s,-25,665),
                   (56*s,-34,650),(58*s,-37,637)],2.6,1.6,18,mode='wave',section=FINE,seed=s)
    toroid(hair,centre,normal,17.,16.,1.39,72,9)
    toroid(hair,centre-normal*3.,normal,7.,8.,2.18,24,5)
    for i in range(7):
        path=[]
        for j in range(8):
            a=-1.33+.54*j
            phase=tau*i/7+.71*sin(a)
            radial=x*cos(phase)+v*sin(phase)
            path.append(centre+radial*(17.+19.5*cos(a))+normal*(23.8*sin(a)))
        lock(hair,path,3.4,2.2,18,mode='comb',section=FINE,seed=i)
    fringe(hair,[
        ([(-17,-45,751),(-27,-61,738),(-43,-58,715),(-55,-45,702),(-60,-26,689)],19,9),
        ([(-28,-36,762),(-48,-51,745),(-62,-40,722),(-63,-22,703)],22,11),
        ([(-14,-44,752),(-4,-64,737),(17,-70,726),(35,-64,710),(48,-50,699)],24,12),
        ([(-7,-33,761),(14,-60,744),(37,-62,720),(49,-55,708),(59,-37,689)],22,11),
        ([(-11,-45,753),(14,-63,735),(37,-63,722),(58,-44,714),(64,-28,695)],22,10),
        ([(-20,-43,748),(-26,-66,730),(-34,-65,712),(-34,-64,703)],13,8),
        ([(-11,-48,752),(-9,-69,732),(-1,-72,712),(9,-71,702)],14,7)],
        [([(-12,-53,748),(-14,-72,733),(-10,-73,708),(-3,-70,693)],4.2),
         ([(-16,-59,749),(-23,-70,729),(-33,-69,709),(-43,-58,700)],3.2),
         ([(-1,-58,741),(15,-74,728),(33,-68,707),(37,-61,692)],3.4)])


def portrait(plan,info,clay):
    items=Officer(plan,info).build()
    if not clay:
        hair=Strand('Side sweep' if info.male else 'Coiled bun',plan['key'])
        if info.male:side_part(hair)
        else:chignon(hair)
        items.append(hair.object())
        if not info.male:
            pin=lp.Shape('Lobe pins')
            portraits.ball(pin,(64.3,-5.1,673.9),(2.06,1.95,2.13),'silver')
            portraits.ball(pin,(65.05,-6.,674.1),(1.41,1.22,1.58),'pearl')
            pin.mirror()
            items.append(portraits.piece(pin.build({'silver':'#7689A9','pearl':'#E7F5FF'},angle=104)))
    portraits.refine(items,info)
    return items
