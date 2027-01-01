"""Wen Yu's head. A short crown, open forehead and a wide jaw line."""
from dataclasses import replace
from math import exp,pi,sin,cos
from mathutils import Vector
import lowpoly as lp
import binding, portraits, locks_short
from ruler import rise
from locks import Strand, shell, lock, FINE, MEDIUM, rgb
from linyue_face import Player
from portraits import contour, piece


class Climber(Player):
    def makeup(self):
        m=lp.Shape('Lids and expression')
        palette=dict(self.palette)
        palette.update(lash='#24191A',brow='#302227',crease='#AD6455',mouth='#73372A',
                       smile='#743326',lip='#CD795F',tooth='#FFEFE2',edge='#9D4C3A',
                       shine='#FFF6E3',dimples='#C98568')
        def edge(curve,col,width,rise,depth):
            points=[(x,y-depth,z+rise) for x,y,z in curve]
            contour(m,points,[width(i/(len(points)-1)) for i in range(len(points))],col,depth*.37)
        edge(self.eye['upper'],'lash',lambda t:.145+1.11*sin(t*pi)**.82+.43*t,.49,.78)
        edge(self.eye['lower'][2:],'crease',lambda t:.076+.2*t*t,-.07,.46)
        edge(self.eye['lower'][13:],'lash',lambda t:.052+.27*t*t,-.044,.49)
        x,y,z=self.eye['upper'][21]
        tip=lp.curve([(x,y-.78,z+.46),(x+2,y+.6,z+.11),(x+3.26,y+1.93,z+.14),
                      (x+5.73,y+4.3,z+.97)],11)
        contour(m,tip,[.86*(1.-i/10.4) for i in range(11)],'lash')
        def pencil(path,col,depth):
            pts=[];width=[]
            for x,z,r in lp.curve(path,21):
                pts.append((x,self.surface(x,z)-depth,z))
                width.append(max(.034,r))
            contour(m,pts,width,col,min(.25,depth*.45))
        # Broad straight brows. The first few hairs kick up towards the
        # temples and separate from the main ridge at the inner corner.
        pencil([(10.4,703.21,.06),(13.,703.98,1.13),(20.,705.12,1.73),
                (31.,706.46,1.87),(36.,705.96,1.40),(43.,702.87,.14)],'brow',1.2)
        for x in (11.15,13.1,15.,17.2,19.12):
            z=703.36+.111*(x-11.15)
            pencil([(x-1.6,z-1.17,.025),(x,z,.41),(x+2.45,z+2.14,.047)],'brow',1.32)
        pencil([(13.,696.13,.06),(24.8,698.73,.27),(34.,699.53,.22),(38.8,698.89,.06)],'crease',.52)
        pencil([(27.8,679.02,.016),(31.83,679.42,.118),(37.25,680.97,.023)],'dimples',.34)
        m.mirror()
        # Asymmetric half-smile. Continue both corners onto the cheek,
        # with a shallow shadow below the left side of the lower lip.
        pencil([(-14.4,662.05,.08),(-12.7,661.44,.34),(-6.5,660.69,.55),
                (.6,660.53,.58),(6.8,660.81,.5),(11.4,661.82,.4),(13.8,662.94,.06)],'smile',.64)
        pencil([(10.9,661.59,.06),(13.1,662.45,.27),(14.55,662.29,.029)],'edge',.55)
        pencil([(-4.,657.65,.046),(-.91,657.63,.17),(3.1,657.91,.06)],'lip',.34)
        pencil([(-2.6,658.08,.04),(.7,658.14,.128),(2.,658.16,.023)],'shine',.4)
        return piece(m.build(palette,angle=104))


def crop():
    hair=Strand('Summit crop and graduated nape','wenyu')
    hair.satin=True
    hair.palette=tuple(map(rgb,['140F17','241B21','393037','796E6B','AA998F']))
    shell(hair,0)
    locks_short.roots(hair,0)

    locks_short.crown(hair,'wenyu')
    locks_short.hiker(hair)
    # A second, shorter layer sweeps back from the temples. The gaps are
    # deliberately uneven so the rim breaks into small, separated points.
    tips=[
        (16.,[(-16,-23,788),(-10,-7,804),(-13,19,809),(-19,42,802),(-21,56,788)]),
        (13.,[(-4,-8,793),(8,9,804),(15,27,810),(19,49,802),(14,63,792)]),
        (6.2,[(-6,8,803),(-3,24,811),(3,46,808),(11,58,798),(17,63,794)]),
        (9.,[(21,-22,786),(33,6,804),(39,28,803),(32,51,799),(22,61,801)]),
        (5.1,[(-14,16,795),(-21,33,799),(-27,54,792),(-25,66,781),(-14,72,780)]),
        (10.1,[(3,-43,770),(-10,-69,783),(-34,-69,785),(-48,-64,776),(-63,-54,781)]),
        (6.4,[(4,-48,762),(-13,-76,764),(-35,-79,741),(-36,-72,718),(-44,-62,713)]),
        (7.3,[(16,-48,765),(26,-78,764),(42,-71,743),(41,-66,722),(38,-56,711)]),
        (12.3,[(-3,-44,778),(-8,-54,790),(-18,-46,806),(-16,-36,817),(-6,-28,821)]),
        (10.7,[(9,-34,790),(26,-43,804),(43,-35,810),(51,-27,803)]),
        (4.5,[(-16,-39,786),(-29,-61,789),(-49,-57,783),(-61,-42,790)]),
        (4.2,[(8,-50,765),(16,-73,774),(18,-77,789),(33,-68,802)]),
        (15.,[(-11,-14,794),(-23,-7,806),(-42,-1,806),(-48,3,802)]),
        (7.,[(-20,-8,790),(-45,-21,789),(-65,-29,776),(-81,-26,774)]),
        (6.4,[(12,-15,786),(29,-20,797),(52,-21,798),(64,-18,786),(82,-17,792)])]
    for side in (1.,-1.):
        for w,path in [
            (10.6,[(57,-27,744),(68,-28,722),(66,-18,699),(63,-21,682)]),
            (8.8,[(52,-31,741),(63,-23,717),(67,-12,701),(64,-8,694)]),
            (6.4,[(54,-27,726),(59,-28,710),(61,-22,693),(63,-20,675)]),
            (3.6,[(50,-39,735),(60,-38,718),(66,-26,699),(64,-22,689)]),
            (6.5,[(36,-44,758),(56,-41,759),(72,-36,748),(77,-30,735)]),
            (7.6,[(36,-24,774),(63,-30,769),(75,-22,751),(83,-3,743)]),
            (5.2,[(39,2,756),(69,14,744),(75,26,729),(79,38,716)]),
            (8.1,[(36,3,786),(65,22,769),(74,34,755),(78,42,754)]),
            (6.3,[(29,41,767),(57,55,758),(62,61,748),(64,64,739)]),
            (6.6,[(30,46,752),(51,61,741),(55,63,729),(51,64,716)]),
            (8.1,[(35,21,781),(31,47,788),(25,73,784),(33,85,769)]),
            (4.5,[(34,23,763),(45,44,776),(56,57,768),(62,61,768)]),
            (4.7,[(22,55,761),(27,77,752),(25,83,734),(28,78,712)])]:
            tips.append((w,[(x*side,y,z+side*2.8*sin(.11*z)) for x,y,z in path]))
    for side in (1.,-1.):
        for i in range(10):
            a=(i*.05+.49)*pi
            k=sin(3.57*i+.43*side)
            b=a+.09+k*.06
            path=[(57.*side*sin(a),-61.*cos(a)+3.,769.+2.*k),
                  (69.*side*sin(b),-73.*cos(b)+5.,747.+3.*k),
                  (69.*side*sin(b+.06),-74.*cos(b+.06)+4.,731.+6.*k),
                  (58.*side*sin(b+.14),-66.*cos(b+.14)+2.,707.+6.*k)]
            if i>2:path.append((53.*side*sin(b+.14),-56.*cos(b+.15)+1.,693.+6.*k))
            tips.append((12.6+1.3*k,path))
    for side in (1.,-1.):
        # Fine flyaways and the longer pieces at the temple catch the light.
        tips.append((4.3,[(side*3,-45,772),(side*11,-69,759),(side*24,-83,745),
                          (side*28,-80,721),(side*24,-75,711)]))
        tips.append((5.9,[(side*5,-37,776),(side*18,-69,765),(side*29,-77,742),
                          (side*35,-75,718),(side*45,-64,710)]))
        for i in range(8):
            a=(.58+.055*i)*pi
            b=a+side*.014+.023
            k=sin(i*1.79+.37*side)
            path=[(side*64.*sin(a-.03),-60.*cos(a)+3.,746.),
                  (side*70.*sin(b),-73.*cos(b)+4.,727.+2.*k),
                  (side*65.*sin(b+.09),-77.*cos(b+.09)+5.,709.+6.*k),
                  (side*62.*sin(b+.04),-72.*cos(b+.04)+4.,687.+6.*k)]
            tips.append((9.3+2.*k,path))
    for i,(w,path) in enumerate(tips):
        lock(hair,path,w,w*.6,13,mode='wave',seed=i*.83+.5,
             section=FINE if w<6.6 else MEDIUM,root=.22,spread=.41,accent=i<4)
    return hair.object()


def plane(p,hair=False):
    x,y,z=p
    z+=binding.LIFT
    rel=z-713.37
    h=764.+.756*rel
    h-=19.02*rise(z,708.,673.61)
    h-=.20*max(0.,rel)*rise(z,714.,765.)
    jaw=rise(z,705.,678.)
    x*=.72*(1.+.153*jaw+.245*rise(z,683.,675.))
    y=.746*y-4.2
    y-=rise(y,-22.,-32.)*(2.86*rise(z,703.,693.)-1.39*rise(z,691.,686.)*rise(z,680.,684.))
    y-=3.02*rise(z,685.,676.)*rise(y,-6.,-23.)
    mid=rise(abs(x),12.6,1.)*rise(y,-23.,-38.)
    y+=mid*(-1.54*exp(-((h-754.7)/2.94)**2)
            +1.06*exp(-((h-749.3)/4.21)**2)
            +.71*exp(-((h-744.1)/3.68)**2)
            -.21*exp(-((h-722.6)/4.11)**2))
    # Round the silhouette at the nasolabial transition and bring the
    # upper lip just behind the tip of the nose in strict profile.
    hmask=rise(y,-28.,-41.)
    y+=hmask*(3.17*exp(-((h-741.)/8.61)**2)+.53*exp(-((h-729.)/6.2)**2))
    # A shallow supratip break and a soft return from the lower lip.
    y-=mid*(1.06*exp(-((h-752.3)/4.21)**2)+.35*exp(-((h-761.)/4.7)**2))
    y+=hmask*(1.*exp(-((h-747.)/4.4)**2)+1.44*exp(-((h-725.2)/6.57)**2))
    # Retain the mandibular angle. Tuck the point of the chin under
    # the lower lip and soften the nasal tip in strict side projection.
    y+=hmask*(1.16*rise(h,731.,716.)+1.77*exp(-((h-721.)/5.7)**2))
    y-=hmask*.97*exp(-((h-729.)/4.36)**2)
    y+=mid*(.69*exp(-((h-755.)/2.96)**2)-.53*exp(-((h-751.)/3.66)**2))
    y+=1.31*rise(y,-23.,-38.)*rise(h,730.,716.)
    # Fold the very bottom towards the neck, maintaining a small
    # mental pad below the shallow crease at the corner of the smile.
    roll=rise(y,-18.,-31.)
    y+=roll*(3.34*rise(h,728.,715.)+.93*rise(h,718.,715.)-.79*exp(-((h-721.)/3.8)**2))
    y+=.48*mid*exp(-((h-755.)/3.44)**2)
    y-=.91*mid*exp(-((h-744.)/4.08)**2)
    h-=.98*mid*exp(-((h-755.)/7.)**2)
    x*=1.-.068*exp(-((h-735.)/11.)**2)
    x*=1.-.209*rise(h,729.,715.)-.043*rise(h,744.,724.)
    h-=1.53*rise(abs(x),1.2,10.3)*rise(z,688.,675.)
    if hair:
        u=rise(z,756.,685.)
        h+=u*5.6*rise(y,-7.,27.)
        x*=1.-(.049*u+.054*rise(z,806.,752.))*rise(y,-17.,8.)
        y-=(2.6+3.*u)*rise(y,16.,41.)
        y-=6.8*rise(z,744.,716.)*rise(y,0.,32.)
        y-=4.05*rise(z,810.,759.)*rise(y,14.,42.)
        # Nape follows the occipital roundness. Lift the back crown above
        # the shorter taper at the ears and hold the front part lower.
        t=rise(y,4.,28.)*rise(h,822.,806.)
        h+=5.5*rise(h,765.,802.)*t
        h+=5.89*exp(-((y-13.)/24.)**2)*rise(h,792.,810.)*rise(h,823.,811.)
        h-=3.24*rise(y,24.,43.)*rise(h,772.,801.)
        y-=3.4*rise(y,29.,48.)*rise(h,781.,810.)
        y-=2.2*rise(h,774.,797.)*t
        y-=1.72*rise(h,762.,744.)*rise(y,24.,39.)
        h-=2.71*rise(h,776.,794.)*rise(h,805.,798.)*rise(y,-22.,-45.)*rise(abs(x),20.,11.)
    h+=.09*rise(h,719.,715.)-.93*rise(h,811.,825.)
    return Vector((x,y,h-binding.LIFT))


def build(plan,info,clay):
    info=replace(info,opening=11.15,tilt=2.73)
    models=Climber(plan,info).build()
    hair=None
    if not clay:
        hair=crop()
        models.append(hair)
    portraits.refine(models,info)
    for ob in models:
        if ob['part']=='eye':
            origin=ob.location/lp.SCALE
            basis=ob.rotation_euler.to_matrix()
            new=plane(origin)
            for v in ob.data.vertices:
                p=origin+basis@(v.co/lp.SCALE)
                v.co=basis.transposed()@(plane(p)-new)*lp.SCALE
            ob.location=new*lp.SCALE
            for field in ['eye_radius_m','iris_radius','iris_distance']:
                ob[field]*=.753
        else:
            for v in ob.data.vertices:v.co=plane(v.co/lp.SCALE,ob==hair)*lp.SCALE
        ob.data.update()
    if not clay:models.append(fade(models[0]))
    return models


def fade(face):
    """A close cropped nape conforms to the actual posterior skull, with
    a narrow softened boundary on the exposed neck and temples."""
    from mathutils.bvhtree import BVHTree
    mesh=face.data
    mesh.calc_loop_triangles()
    skull=BVHTree.FromPolygons([v.co/lp.SCALE for v in mesh.vertices],
                               [t.vertices[:] for t in mesh.loop_triangles],all_triangles=True)
    piece=Strand('Short fade at temples','wenyu')
    edge,mid,top=[rgb(c) for c in ('B47D62','443136','281E24')]
    rings=[];tones=[]
    for t in [0.,.024,.06,.11,.18,.3,.45,.62,.78,.9,1.]:
        ring=[];tint=[]
        for j in range(79):
            a=(.41+1.18*j/78)*pi
            c,s=cos(a),sin(a)
            z=772.-34.56*rise(c,.3,-.97)+1.91*sin(4.21*a)+.98*cos(32.*a)-3.1*exp(-((a-pi)/.27)**2)
            z+=t*(794.-z)-binding.LIFT
            hit=skull.ray_cast((0.,-8.,z),(s,-c,0.))[0]
            if hit is None:hit=Vector((19.*s,-8.-19.*c,z))
            extent=max((hit-Vector((0.,-8.,z))).length,21.4-8.*c)
            k=extent+(.33+2.2*t+.32*sin(58.*a))*(1.-rise(t,.81,1.))-.78*(1.-rise(t,0.,.041))
            ring.append((k*s,-8.-k*c,z))
            pigment=edge.lerp(mid,rise(t,-.03,.45)).lerp(top,rise(t,.21,.69))
            tint.append(pigment*(1.+.083*cos(41*a-2.4*t)+.056*sin(72*a+3.2*t)))
        rings.append(ring);tones.append(tint)
    ids=[]
    for ring,colors in zip(rings,tones):
        ids.append(piece.add(ring));piece.tint.extend(colors)
    for a,b in zip(ids,ids[1:]):
        for j in range(len(a)-1):
            piece.face((a[j],a[j+1],b[j+1],b[j]),piece.mat)
    return piece.object()
