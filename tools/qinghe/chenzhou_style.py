"""Deep brown side part, fine black metal frames and two-tone leather shoes."""
from math import sin,cos,tau
import lowpoly as lp
from hair import rgb
from locks import Strand, shell, BROAD, MEDIUM, FINE
from locks_short import roots,nape,crown
from jiangxu_style import lock
from outfit import Dresser
from portraits import Portrait as Base, ball, piece
from limbs import _piping


class Portrait(Base):
    def frames(self):
        e=lp.Shape('Optical frames')
        self.palette.update(rim='#312732',metal='#D1B194',glint='#F8EFE7')
        def point(theta):
            def shape(q):return (1 if q>=0 else -1)*abs(q)**.715
            u,v=shape(cos(theta)),shape(sin(theta))
            x=28.5+u*(22.+1.5*v)
            return x,-70.75+.00372*x*x,685.7+v*12.96+.64*u
        _piping(e,[point(tau*i/56) for i in range(56)],.79,'rim',sides=6)
        _piping(e,[(50.9,-61.3,689),(53.75,-60.2,689),(58,-47,690),
                   (63,-22,691.2),(64.5,-7,691.5),(65,3.8,687.2)],.77,'rim',False,6)
        _piping(e,[point(tau*(.153+i*.008)) for i in range(7)],.828,'glint',False)
        ball(e,(51.76,-61.23,689),(2.32,1.39,1.11),'rim',9)
        ball(e,(52.33,-62.41,689.06),(.68,.41,.46),'metal',8)
        # Nose pads connect the back of each rim to the bridge of the nose.
        _piping(e,[(6.9,-70.15,685),(6.45,-68.7,684),(5.38,-67.48,683.24)],.48,'metal',False,6)
        ball(e,(5.48,-67.36,682.68),(.76,1.03,2.19),'metal',8)
        e.mirror()
        _piping(e,[(-6.8,-70.56,688.4),(-3,-71.4,689.3),(0,-71.5,689.55),
                   (3,-71.4,689.3),(6.8,-70.56,688.4)],.79,'rim',False,6)
        return piece(e.build(self.palette,angle=122))


SWEEPS=[
    (23,12,[(11,-17,786),(10,-35,784),(13,-56,770),(9,-63,751),(12,-63,737)]),
    (30,14,[(11,-22,782),(-15,-42,780),(-42,-54,758),(-51,-52,733),(-60,-36,701)]),
    (28,14,[(11,-21,783),(31,-43,779),(51,-51,753),(58,-41,728),(66,-18,703)]),
    (26,12,[(10,-34,767),(-9,-63,766),(-20,-74,743),(-23,-74,722),(-31,-65,709)]),
    (24,12,[(12,-51,749),(24,-66,755),(33,-68,739),(44,-62,720),(59,-41,708)]),
    (24,12,[(8,-21,786),(33,-44,782),(48,-55,757),(56,-52,735),(70,-29,719),(73,-15,720)]),
    (18,10,[(13,-37,768),(31,-61,772),(44,-66,749),(53,-59,729),(67,-37,718)]),
    (22,12,[(8,-13,789),(-17,-30,794),(-43,-42,773),(-62,-39,745),(-72,-19,713)]),
    (21,12,[(9,-24,784),(-16,-46,784),(-34,-65,759),(-44,-65,735),(-55,-54,718),(-69,-37,710)]),
    (17,11,[(9,-32,778),(-8,-60,777),(-27,-76,752),(-35,-76,727),(-49,-60,708)]),
    (16,9,[(10,-57,746),(0,-73,759),(-11,-84,744),(-12,-87,727),(-6,-80,708),(1,-74,695)]),
    (11,7,[(8,-14,790),(2,-6,801),(-13,0,806),(-29,5,801),(-34,9,795)]),
    (13,8,[(12,-54,751),(5,-80,766),(-17,-91,753),(-26,-87,731),(-43,-74,708)]),
    (14,8,[(12,-50,755),(23,-73,761),(32,-78,745),(39,-75,726),(55,-60,711),(67,-42,710)]),
    (12,6,[(12,-38,766),(34,-59,769),(51,-67,746),(66,-54,728),(77,-35,723),(81,-24,729)]),
    (10,6,[(11,-35,780),(4,-56,777),(-4,-77,749),(-4,-81,722),(3,-77,701)]),
    (17,9,[(11,-29,784),(-13,-55,786),(-33,-69,768),(-50,-71,741),(-71,-49,722),(-78,-22,726)])]

WISPS=[
    (2.4,[(-17,-66,757),(-19,-87,739),(-16,-89,720),(-7,-81,706),(5,-74,690)]),
    (2.8,[(12,-60,753),(21,-79,749),(27,-82,733),(36,-74,718),(48,-59,707)]),
    (2.9,[(32,-46,762),(53,-61,752),(69,-50,737),(76,-30,729),(83,-17,731)]),
    (2.5,[(-26,-38,779),(-51,-52,766),(-67,-46,743),(-76,-26,737),(-81,-12,741)]),
    (3.3,[(-40,-57,751),(-55,-60,735),(-64,-48,720),(-76,-32,714),(-79,-17,719)]),
    (2.6,[(6,-10,792),(-4,-14,806),(-13,-15,813),(-30,-10,811),(-47,-1,797)]),
    (2.4,[(14,-52,765),(5,-78,773),(-17,-92,758),(-23,-95,734),(-37,-78,711)]),
    (3.2,[(8,-77,756),(-2,-88,740),(-3,-84,719),(2,-78,707),(9,-72,695)]),
    (2.8,[(-31,-73,760),(-41,-83,743),(-55,-72,721),(-68,-57,710),(-78,-36,710)]),
    (2.3,[(23,-70,758),(31,-83,743),(35,-82,725),(44,-72,708),(55,-60,702)]),
    (2.2,[(27,-39,785),(48,-52,772),(61,-59,749),(71,-49,738),(83,-33,744)]),
    (2.3,[(2,-25,789),(-21,-47,794),(-53,-58,778),(-65,-57,759),(-78,-40,752),(-89,-16,762)])]


def hair():
    cut=Strand('Walnut side-part hair','chenzhou')
    cut.palette=tuple(map(rgb,('1A131A','2C2229','483739','785B52','B79480')))
    shell(cut,12)
    roots(cut,12)
    nape(cut,'chenzhou')
    crown(cut,'chenzhou')
    for i,(w,h,path) in enumerate(SWEEPS):
        lock(cut,path,w,h,19 if w>16 else 16,mode='wave',seed=i*1.52,
             section=BROAD if w>16 else MEDIUM,root=.27,spread=.46,accent=i>1)
    for i,(w,path) in enumerate(WISPS):
        lock(cut,path,w,w*.58,16,mode='wave',seed=i+.72,section=FINE,spread=.42,taper=1.27)
    for s in (-1,1):
        # Cross the temple, keeping the lower row above the black earpieces.
        for i,path in enumerate((
            [(35,-56,759),(58,-52,737),(72,-30,717),(78,-3,707),(68,33,708),(53,54,695)],
            [(42,-48,771),(68,-39,748),(77,-15,722),(79,11,718),(71,45,719),(57,64,706)],
            [(25,-36,781),(59,-39,765),(77,-21,742),(80,9,731),(70,44,738),(55,68,723)],
            [(13,-22,786),(52,-22,779),(76,-6,760),(77,23,748),(59,57,747),(43,76,736)],
            [(13,1,795),(43,9,790),(66,25,777),(69,47,765),(45,73,752),(16,91,737)],
            [(59,11,717),(68,32,714),(63,51,707),(48,64,694),(39,67,680)],
            [(40,-62,746),(54,-59,728),(65,-44,710),(64,-26,695),(57,-20,674)],
            [(54,-53,751),(68,-42,731),(77,-21,717),(84,8,716),(72,39,723),(57,57,718)]
        )):
            pts=[(x*s,y,z+s*sin(2*i))for x,y,z in path]
            w=(13,14,11,12,10,7,8,3.1)[i]
            lock(cut,pts,w,w*.49,16,mode='wave',seed=i*.916+s,section=MEDIUM if w>6 else FINE,
                 root=.2,spread=.45,accent=w>10)
    return [cut.object()]


class Kit(Dresser):
    """Leather inlays wrap the same last as the instep and heel lining."""
    def shoes(self):
        from sneakers import last,_LAST,_shift,_arch
        from limbs import HIP
        m=last('chenzhou',True)
        m.name='Gum sole tennis shoe'
        # Cut the dark toe cap back to a narrow apron over the pearl upper.
        for i,(face,pigment) in enumerate(zip(m.f,m.m)):
            if pigment not in ('toe','quarter','welt'):continue
            x,y,z=(sum(m.v[k][j]for k in face)/len(face) for j in range(3))
            if pigment in ('toe','welt') and y<-48 and z>12.:
                if abs(x-HIP)<14.2 and y>-76.:m.m[i]='quarter'
                if pigment=='welt':m.m[i]='toe' if abs(x-HIP)>14.2 else 'quarter'
            if pigment=='quarter' and y>11 and z>10.:m.m[i]='toe'
        def panel(y,h,s,d):
            w,t=lp.table(_LAST,y)
            base=9.+.34*_arch(y)
            q=(1.-h**(1/.54))**(1./2.9)
            lateral=_shift(y)+s*(q*w+d)
            return HIP+1.047*lateral,1.032*y,base+(t-base)*h
        for s in (-1,1):
            # One diagonal strip of suede, sewn on both sides.
            rows=[]
            for i in range(11):
                h=.04+.08*i
                y=-19.5-20.6*h
                row=[panel(y+d,h,s,t) for d,t in (
                    (-7.,.25),(-6.6,.93),(-5.8,1.12),(-5.1,1.13),(.0,1.23),
                    (5.1,1.13),(5.8,1.12),(6.6,.93),(7.,.25))]
                rows.append(row[::s])
            m.grid(rows,lambda i,j:'toe' if j in (2,5) else 'accent',close=False)
            _piping(m,[panel(y,.82,s,.97) for y in (-39,-34,-28,-22,-16,-9,-3,5,11)],.55,'welt',False,5)
            _piping(m,[panel(y,.78,s,.91) for y in (11.,15.,19.,21.,23.,25.)],.49,'thread',False,5)
            for y in (-46.,-37.,-29.,-21.):
                ball(m,panel(y,.785,s,.55),(.91,1.0,1.03),'metal',7)
        # At the tongue cap the centre sits below both folded returns.
        # Leave enough rise for the cast's 1/16384 m coordinate grid.
        m.v[:]=[(x,y,z+.27*(1-min(1.,abs(x-HIP)/17.))**2 if -19.<y<-18 and z>48. else z)
                for x,y,z in m.v]
        self.finish(m,angle=48)


def outfit(info):
    kit=Kit('chenzhou',info)
    kit.colours.update(metal='B49778',sole='93674B',accent='8B6653',quarter='FFFBF7',toe='9C7862',
                       lace='FFFCF4',white='D0A276',welt='BF946C',pants='E1CDB8',
                       cuff='D7C1AB',thread='F2DDC8',seam='BFA592',strap='714632')
    return kit.dress()


def build(plan,info,mode):
    # Keep the two formal students on the common face and colour map.
    from dataclasses import replace
    import apparel,portraits
    info=replace(info,smile=.65,opening=11.35,eye_width=25.65,tilt=1.82)
    items=Portrait(plan,info).build()
    if mode!='clay':items.extend(hair())
    portraits.refine(items,info)
    if mode!='clay':
        items+=apparel.build('chenzhou',skin='#'+info.skin)
        if mode not in ('face','study'):items+=outfit(info)
    return items
