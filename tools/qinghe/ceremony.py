"""Formal wear fitted to the men's standing chart and existing motion palette."""
from dataclasses import replace

import bmesh

import numpy as np

from chenzhou import Standing as Fitted
from jiangxu import bell, ramp
from registration import atelier, front, smooth


def hair():
    from hair import rgb
    from locks import Strand, shell, BROAD, MEDIUM, FINE
    from locks_short import nape, crown, roots
    from jiangxu_style import lock
    part=-23
    cut=Strand('Side swept hair','chenzhou')
    cut.palette=tuple(map(rgb,('0F111D','181927','272B3B','444963','87899D')))
    shell(cut,part)
    roots(cut,part)
    nape(cut,'wenyu')
    crown(cut,'wenyu')
    # A high, brushed-back wave with one loose curl over the right temple.
    waves=[
        (35,[(-24,-28,776),(-14,-56,772),(13,-66,754),(35,-63,734),(52,-47,713)]),
        (31,[(-22,-33,775),(-40,-47,761),(-54,-50,742),(-59,-35,717),(-60,-24,696)]),
        (28,[(-19,-46,759),(-3,-67,767),(23,-76,755),(48,-63,732),(65,-32,700)]),
        (28,[(-22,-55,746),(-1,-77,748),(21,-76,732),(37,-69,716),(54,-48,698)]),
        (25,[(-20,-54,752),(-39,-66,753),(-53,-59,738),(-62,-44,715),(-64,-25,703)]),
        (28,[(-22,-46,771),(-4,-68,782),(23,-67,776),(51,-54,753),(66,-33,733),(71,-2,716)]),
        (24,[(-20,-24,781),(9,-42,798),(39,-47,785),(61,-39,761),(71,-17,736),(69,15,718)]),
        (21,[(-20,-51,756),(-42,-61,764),(-60,-47,749),(-70,-25,725),(-68,6,709)]),
        (23,[(-24,-61,741),(-10,-80,747),(9,-83,733),(19,-76,712),(36,-66,702)]),
        (18,[(-24,-51,758),(-41,-55,775),(-58,-40,765),(-72,-16,743),(-69,24,723)]),
        (13,[(-21,-54,739),(-14,-73,743),(1,-83,731),(7,-80,711),(4,-72,698)]),
        (14,[(-19,-21,783),(-2,-37,800),(30,-52,795),(56,-49,771),(71,-29,750)]),
        (8,[(-21,-58,747),(-39,-74,744),(-46,-69,725),(-46,-58,709),(-55,-44,692)]),
        (4,[(-20,-49,767),(1,-79,764),(23,-81,749),(50,-66,730),(68,-32,713)]),
        (3,[(-16,-68,744),(-5,-85,736),(6,-85,717),(3,-75,707),(-4,-67,695)]),
        (3,[(-16,-30,790),(9,-47,805),(43,-56,790),(66,-43,767),(74,-16,747)])]
    waves.extend([
        (21,[(-24,-52,746),(-23,-70,753),(-5,-76,757),(18,-75,746),(44,-61,726)]),
        (17,[(-23,-41,754),(-22,-70,743),(-12,-78,737),(1,-79,720),(4,-71,697)]),
        (5,[(-21,-68,740),(-18,-78,733),(-15,-78,717),(-20,-69,704),(-27,-63,697)]),
        (3,[(-7,-71,764),(18,-81,765),(46,-70,743),(59,-54,723),(64,-39,700)])])
    for i,(w,path) in enumerate(waves):
        lock(cut,path,w,.55*w,17,mode='wave',seed=.83*i,root=.38,spread=.48,
             section=BROAD if w>20 else MEDIUM if w>6 else FINE,accent=i in (5,7,9))
    # Two staggered temple tapers break up the edge of the undercut.
    for sign in (-1,1):
        for i in range(3):
            pts=[(65-i*10,18+i*15,751),(64-i*9,37+i*13,727),
                 (59-i*9,42+i*12,694),(50-i*8,28+i*13,666),(45-i*9,20+i*10,651+4*i)]
            lock(cut,[(sign*x,y,z)for x,y,z in pts],12,6,14,mode='comb',
                 seed=i+.47*sign,root=.18,spread=.51,section=FINE)
    return cut.object()


def graduate_hair():
    # Keep a full crown under the mortarboard for the ceremonial toss.
    from hair import rgb
    from locks import Strand, shell, lock
    from locks_short import nape, fringe, crown
    cut=Strand('Chestnut curls','chenzhou')
    cut.palette=tuple(map(rgb,('311922','49282A','704134','9C6550','DD9D70')))
    shell(cut)
    nape(cut,'chenzhou')
    crown(cut,'wenyu')
    fringe(cut,[
        ([(18,-36,769),(-8,-58,758),(-24,-68,737),(-32,-71,719),(-50,-55,697)],31,14),
        ([(17,-34,772),(31,-54,753),(48,-56,734),(58,-44,717),(67,-24,696)],30,15),
        ([(10,-42,765),(-18,-62,755),(-38,-65,739),(-53,-60,719),(-63,-45,702)],24,11),
        ([(11,-52,765),(2,-68,746),(-12,-78,731),(-22,-78,705),(-15,-72,693)],24,12),
        ([(17,-54,750),(32,-66,748),(42,-72,733),(52,-63,714),(67,-48,706)],20,10),
        ([(14,-60,751),(20,-74,741),(14,-81,721),(2,-77,704),(1,-69,693)],23,13),
        ([(7,-60,754),(-11,-76,745),(-20,-82,725),(-34,-72,710),(-49,-58,702)],17,8),
        ([(30,-45,763),(26,-68,741),(27,-75,720),(39,-70,704),(54,-59,693)],18,11),
        ([(4,-65,752),(-4,-78,730),(1,-78,711),(-8,-72,697),(-5,-68,683)],12,6)],
        [([(-13,-72,744),(-20,-83,728),(-30,-77,708),(-49,-68,700),(-55,-51,688)],3.2),
         ([(18,-71,742),(10,-84,724),(15,-78,705),(10,-73,691)],3.3),
         ([(26,-65,751),(33,-79,733),(46,-73,715),(60,-54,706)],3.8)])
    for side in (-1,1):
        for i in range(5):
            path=[(30,17*i-35,772),(58-4*i,20*i-43,753),(69-5*i,22*i-33,726),
                  (66-6*i,19*i-28,703),(59-5*i,14*i-25,679+i*5)]
            lock(cut,[(side*x,y,z)for x,y,z in path],26.,12.,15,mode='wave',
                 root=.48,spread=.52,seed=1.6*i+.31*side)
    return cut.object()


def turn_hem(ob,groom):
    # Remove the internal plane closing the bottom of the dinner jacket.
    # Preserve the folded lip and the lapel and pocket sidewalls.
    m=bmesh.new()
    m.from_mesh(ob.data)
    if 'trousers' in ob.name:
        # Only the lower legs emerge below the robe, even on a high pedal.
        bmesh.ops.delete(m,geom=[v for v in m.verts if v.co.z>.609],context='VERTS')
    elif groom:
        lid=[f for f in m.faces if all(v.index<52 for v in f.verts)]
        bmesh.ops.delete(m,geom=lid,context='FACES_ONLY')
    else:
        # The long, sparsely sampled lining pokes through the fabric
        # as it folds onto the lap. Keep just the two bound edges.
        inner=[v for v in m.verts if 64<=v.index<448]
        bmesh.ops.delete(m,geom=inner,context='VERTS')
    m.to_mesh(ob.data)
    m.free()


def accessories(kit):
    from math import sin,cos,tau
    import lowpoly as lp
    from portraits import ball
    from limbs import SHOULDER
    # Size the ring to the third digit at the first phalanx.
    m=lp.Shape('Wedding band')
    rows=[]
    for h,r in ((343.,3.1),(343.,3.74),(343.35,3.99),(344.7,4.01),
                (345.13,4.05),(345.5,3.86),(345.5,3.14),(343.,3.1)):
        t=(350.5-h)/33.5
        x=SHOULDER-1.62-11.*(.22*t+.78*t*t)
        rows.append([(x+1.091*r*cos(a),4.35+.65*t+r*sin(a),h-.33*cos(a))
                     for i in range(16) for a in [tau*i/16]])
    m.grid(rows,lambda i,j:'brass' if i in (2,4) else 'gold')
    kit.finish(m,'arm',False)
    m=lp.Shape('Sleeve buttons')
    for z in (400.,406.,412.):
        ball(m,(SHOULDER+17.7,8,z),(1.31,2.68,2.68),'brass',8)
        ball(m,(SHOULDER+18.3,8,z),(.97,2.05,2.05),'face',8)
    kit.finish(m,'arm')
    m=lp.Shape('Ivory and gold spray')
    from limbs import _piping
    for x,y,h in [(33,-54.1,596),(28,-55.5,593),(29,-54.9,587),(48,-47.,573)]:
        _piping(m,[(39,-50.,581),(.36*39+.64*x,.36*(-50.)+.64*y,.36*581+.64*h),
                   (x,y,h)],.49,'brass',False,6)
        ball(m,(x,y,h),(1.52,1.6,1.66),'pearl',7)
    kit.finish(m,'trunk',False)


def build(key,plan,info,mode):
    import apparel,portraits
    from outfit import Dresser
    groom=key=='groom'
    info=replace(info,hair='252433' if groom else '54352E',tilt=1.82,
                 opening=11.35,eye_width=25.65,glasses='' if groom else 'gold',
                 smile=.74 if groom else .942)
    parts=portraits.Portrait(plan,info).build()
    if mode!='clay':parts.append(hair() if groom else graduate_hair())
    portraits.refine(parts,info)
    if mode!='clay':
        parts+=apparel.build(key,skin=info.skin)
        garment='suit' if groom else 'gown'
        turn_hem(next(ob for ob in parts if garment in ob.name),groom)
        if mode not in ('face','study'):
            kit=Dresser(key,info)
            kit.kind='chino'
            kit.sleeve=417
            kit.colours.update(nail='E9AF9C',pants='222A42',seam='191E32',cuff='242D42',thread='384156',
                               sole='101223',quarter='27283A',toe='252435',lace='4B4654')
            if groom:accessories(kit)
            if not groom:
                kit.colours.update(pants='2D2C3C',seam='1A1B2A',thread='454459',
                                   quarter='422F30',toe='392632',lace='675455',welt='513B31')
            parts+=kit.dress()
            if not groom:
                turn_hem(next(ob for ob in parts if 'trousers' in ob.name),False)
                next(ob for ob in parts if 'Mortarboard' in ob.name)['part']='hat'
    return parts


class Standing(Fitted):
    def __init__(self,tape,bones):
        self.suit=tape['key']=='groom'
        lateral=1 if self.suit else 20
        a=dict(tape['anchors'],elbow=[91+int(.41*lateral),12,552],wrist=[97+lateral,-12,436],
               palm=[98+lateral,-16,405],fingertip=[96+lateral,-17,360])
        super().__init__(dict(tape,anchors=a),bones)

    def project(self,points,part):
        if part not in ('trunk','skirt'):return super().project(points,part)
        # Keep the lapel, shirt inset, bow and the boutonniere on the same
        # fitted surface. Only the collar stand extends into the neck.
        x,y,z=points.T
        r=abs(x)
        up=ramp(y,[(169,169),(190,190),(396,380),(427,413),(491,484),
                   (554,561),(611,632),(636,662),(656,684),(680,712),(707,740)])
        up+=5.7*smooth(r,41.,75.)*smooth(y,574.,636.)
        up+=12.1*smooth(y,589.,652.)*smooth(y,704.,665.)*(1.-.63*smooth(r,42.,76.))
        neck=smooth(y,653.,692.)
        x=x*(.967+.054*bell((y-639.)/42.)-.089*neck)
        z=z*(1.07+.10*bell((y-442.)/49.)-.085*neck)
        z-=5.3*bell((y-639.)/50.)+2.65*neck
        return np.column_stack((x,up,z))

    def finish(self,items):
        for ob in items:
            part,name=ob['part'],ob.name
            if part=='eye':continue
            mesh=ob.data
            src=np.empty((len(mesh.vertices),3),'f')
            mesh.vertices.foreach_get('co',src.ravel())
            if part=='arm':part='joint'
            if part=='hat':part='head'
            if 'oxford' in name:part='shoe'
            p=self.project(front(src)/self.unit,part)
            x,y,z=p.T
            if '•' in name:
                self.comb(mesh,p)
                if not self.suit:
                    crown=smooth(y,805.,825.)
                    y-=.8*crown
                    x*=1.+.049*bell((y-798.)/12.)-.11*crown
                    z*=1.+.073*bell((y-798.)/12.)-.12*crown
            if 'Mortarboard' in name:
                # Keep the four tips straight even across the curved crown.
                y-=2.8*smooth(y,771.,798.)
                x*=1.037
                z*=1.028
            if name in ('Head','Lids and expression'):
                self.portrait(ob,p)
                jaw=.094 if self.suit else .042
                x*=1.+jaw*bell((y-734.)/9.)*smooth(z,3,24.)*smooth(y,720,726.)
                z-=1.67*bell(x/7.)*bell((y-750.)/5.8)*smooth(z,14.,30.)
                z+=.54*bell(x/8.)*bell((y-737.)/6.)*smooth(z,15.,30.)
                if 'Lids' in name:
                    # Move the full brow stroke, including the inner tip.
                    brow=y>768.4
                    if self.suit:y[brow]+=.076*(abs(x[brow])-19.)-.54
                    else:y[brow]+=.83+.054*(abs(x[brow])-18.)
                    z[brow]+=.29
                    if not self.suit:
                        # A fine return on the smile holds at 1/16384 m sampling.
                        tip=bell((abs(x)-8.765)/.093)*bell((y-740.07)/.064)
                        z+=.041*np.sign(z-36.622)*tip
            if 'suit' in name:
                self.jacket(ob,p)
                self.drape(ob,p)
                self.fronts(ob,p)
            if 'Academic collar' in name:
                # Keep the narrow turn of the stand below the throat ring.
                neck=p[228:].reshape(9,32,3)
                neck[4]=.624*neck[3]+.376*neck[5]
                wing=slice(0,228)
                x[wing]*=.856
                z[wing]+=6.65*smooth(z[wing],8.,33.)*smooth(y[wing],705.,674.)
                dye=.116*smooth(z,7.,27.)*smooth(y,703.,665.)
                self.tint(mesh,dye[:,None]*np.array([-.78,-.61,-.25]))
            if 'gown' in name:
                self.drape(ob,p)
                y[:64]-=4.
                y[64:128]+=4.
                up=smooth(y,639.,680.)
                y[:1600]-=3.4*up[:1600]
                y[1600:]+=6.15*up[1600:]
                z[1600:]+=3.5*up[1600:]*np.sign(z[1600:])
                x*=1.-.061*bell((y-389.)/98.)
                z*=1.+.064*bell((y-327.)/115.)
                z-=11.*bell((y-189.)/63.)*smooth(z,-33.,-95.)
                knot=slice(2686,2750)
                lift=smooth(y[knot],627.,668.)
                y[knot]+=11.*lift
                z[knot]-=5.*lift
                # Roll the royal-blue lining under the satin outside layer.
                # The return must follow the slope of the hood, especially
                # on the small elliptical arc where front turns into back.
                hood=p[2070:2418].reshape(29,12,3)
                tx=np.gradient(hood[:,:8],axis=1)
                ty=np.gradient(hood[:,:8],axis=0)
                n=np.cross(tx,ty)
                n/=np.maximum(np.linalg.norm(n,axis=-1)[...,None],1.e-8)
                left=hood[:,3]
                out=np.column_stack([left[:,0]*.13,47.*bell(left[:,2]/27.),left[:,2]])
                n*=np.sign((n*out[:,None]).sum(2))[:,:,None]
                for j,k in enumerate([7,4,2,0]):
                    hood[:,8+j]=hood[:,k]-n[:,k]*(2.16 if j in (1,2) else 1.12)
            if 'sleeves' in name:self.sleeves(ob,p)
            if 'Sleeve buttons' in name:
                x[:]=np.sign(x)*(115.32+.95*(abs(x)-115.))
                y+=10.85
                z-=2.95
            if 'Forearms' in name or 'Wedding band' in name:
                fade=smooth(y,424,456)
                x+=fade*(np.sign(x)*self.a['wrist'][0]-x)*.26
                z+=fade*(11.-z)*.28
                y-=.342*np.maximum(y-435.,0.)
                x+=np.sign(x)*bell((y-385.)/23.)*3.4
            if 'trousers' in name:
                self.chino(ob,p)
                if self.suit:self.trousers(ob,p)
                else:z*=1.-.14*smooth(y,159,285)
                crease=smooth(y,53.,132.)*smooth(y,410.,358.)*smooth(z,12.,25.)
                ridge=bell((abs(x)-38.5)/5.)*crease
                z+=1.85*ridge
                self.tint(mesh,ridge[:,None]*np.array([.044,.047,.059]))
            if part=='shoe':
                x[:]=np.sign(x)*(38.5+.93*(abs(x)-38.5))
                y+=.48*bell((y-53.22)/.7)*bell((abs(x)-41.9)/4.)*bell((z-14.2)/1.7)
                self.ankle(ob,p,True)
                highlight=bell((z-71.+.3*abs(x))/9.)*smooth(y,18.,33.)
                self.tint(mesh,highlight[:,None]*np.array([.087,.082,.086]))
            src[:]=atelier(p)*self.unit
            mesh.vertices.foreach_set('co',src.ravel())
            mesh.update()

    def jacket(self,ob,p):
        x,y,z=p.T
        # Ease the returns of each welt into the body of the pocket.
        pockets=p[2634:2958].reshape(3,9,12,3)
        for section in pockets:
            for end,inside in ((section[0],section[1]),(section[-1],section[-2])):
                u=np.array([-1.,-.89,-.69,-.19,0.,.19,.69,.89,1.,.9,0.,-.9])[:,None]
                v=np.sqrt(1.-u*u)
                v[9:]*=-1.
                centre=(end[0]+end[8])*.5
                h=(end[8]-end[0])*.5
                d=((end[3]+end[5])*.5-end[10])*.47
                end[:]=centre+u*h+v*d
        # Tuck the knot against the collar and round the corsage.
        collar=slice(1884,2112)
        z[collar]+=1.31*smooth(z[collar],0.,27.)
        y[collar]+=.17*bell((abs(x[collar])-3.74)/.08)*bell((y[collar]-676.2)/.71)
        z[1560:1884]-=1.3*smooth(y[1560:1884],645.,678.)
        z[1560:1884]+=5.8*smooth(z[1560:1884],-25.,-41.)
        y[1560:1884]-=2.5*smooth(z[1560:1884],-21.,-37.)
        z[2958:3152]-=1.94
        y[2958:3152]+=4.8
        flower=p[3152:]
        flower[:,0]=38.6+1.22*(flower[:,0]-38.6)
        flower[:,1]=617.+.91*(flower[:,1]-617.)
        flower[:,2]+=1.21-.118*(flower[:,0]-38.6)
        x[:52]*=1.009
        y+=1.23*bell((y-664.)/19.)*smooth(abs(x),43,78)
        drape=smooth(y,655.,597.)*smooth(y,418,465)
        shade=.019*np.sin(.19*x+.008*y)*drape+.023*bell((abs(x)-28.)/15.)*smooth(z,6.,32.)
        self.tint(ob.data,shade[:,None]*np.array([.89,.93,1.]))

    def sleeves(self,ob,p):
        x,y,z=p.T
        if self.suit:
            self.dinner_sleeves(ob,p)
        else:
            # Keep the full bell and its gold edging clear of the side seam.
            a=np.arange(32)*(np.pi/16.)
            u,c=np.sin(a),np.cos(a)
            levels=[(461,26),(445,28),(437,29),(435,31),(437,32),(443,32),
                    (445,32),(456,31),(458,31),(464,30),(478,29),(496,28),
                    (517,27),(535,26),(551,26),(567,26),(583,25),(611,25),
                    (638,24),(653,22),(665,19),(673,16),(678,12),(681,7)]
            for panel in p.reshape(2,24,32,3):
                sign=np.sign(panel[0,0,0])
                for row,(h,w) in zip(panel,levels):
                    axis=ramp(h,[(435,118),(552,99),(625,85),(660,74),(681,61)])
                    depth=ramp(h,[(435,-12),(552,12),(660,7)])
                    t=smooth(h,572.,449.)
                    ripple=(1.+.8*t)*np.sin(5*a+h*.019)*smooth(h,665.,593.)
                    row[:,0]=sign*(axis+u*(w+ripple))
                    row[:,1]=h+t*(3.5*u+1.9*c)+.49*ripple
                    row[:,2]=-depth+c*(w*1.071+1.3+ripple)
            y+=8.*smooth(y,509.,448.)
        for s,key in ((1,'L'),(-1,'R')):
            ids=np.flatnonzero(s*x>0)
            outside=smooth(s*x,52,83)
            travel=1.-smooth(y,612,679)*(1.-.918*outside)
            travel*=1.-.28*bell((y-645.)/10.)*(1.-outside)
            shrug=(.322-.106*smooth(y,647,682))*smooth(y,614,648)*outside
            lower=1.-smooth(y,526,577)

            self.weights(ob,key,ids,{'Torso':(1-travel)**2*(1-shrug),
                'Yoke':shrug,'Cap':2.*travel*(1.-travel)*(1.-shrug),
                'Upper':travel**2*(1.-shrug)-lower,'Lower':lower})

    def dinner_sleeves(self,ob,p):
        x,y,z=p.T
        # Recut the jacket's ribbed wrist as two concentric layers, with a
        # narrow linen cuff projecting beyond a smaller, straight suit sleeve.
        def band(panel,n,levels):
            s=np.sign(panel[0,0])
            a=np.arange(n)*(2.*np.pi/n)
            u,c=np.sin(a),np.cos(a)
            for row,(h,rx,rz) in zip(panel.reshape(-1,n,3),levels):
                axis=ramp(h,[(435,98),(556,91),(611,84),(650,78),(667,73),(678,62)])
                depth=ramp(h,[(435,-12),(556,12),(659,7)])
                ease=.64*bell((h-550.)/32.)
                fold=ease*(1.46*np.sin(3*a-h*.186)+.91*np.cos(2*a+h*.272))
                k=fold+.34*np.sin(5*a+.016*h)*smooth(h,448,493)
                row[:,0]=s*(axis+u*(rx+k))
                row[:,1]=h+5.4*smooth(h,610.,675.)+1.52*fold-u*.84-c*(.42+2.8*ease)
                row[:,2]=-depth+c*(rz+k)
        coat=[(457,16,18),(448,16.9,18.8),(447,18.3,19.6),(448,18.85,20.1),
              (450,18.9,20.3),(457,19.,20.5),(464,19.5,20.8),(478,20.2,21.9),
              (500,21.8,23.3),(521,22.3,23.9),(533,23.3,24.),(540,23.4,25.1),
              (546,24.1,25.5),(553,23.9,25.8),(561,24.,25.9),(573,23.7,25.8),
              (587,23.6,25.8),(606,23.5,25.4),(623,23.1,25.3),(643,22.3,24.9),
              (654,20.,23.2),(661,18.,20.5),(668,15.8,18.2),(672,14.7,16.),
              (675,12.2,14.5),(677,9.1,11.6),(678.6,6.1,8.1)]
        linen=[(458,13.56,15.9),(440,13.5,15.9),(438.8,13.6,15.),(439,14.5,16.),
               (440,14.8,16.5),(441,15.,16.6),(444,15.1,16.7),(447,15.3,16.8),
               (451,15.5,16.9),(457,15.7,17.),(458.5,15.,16.)]
        for panel in p.reshape(2,-1,3):
            band(panel[:756],28,coat)
            band(panel[756:],32,linen)
        y+=10.85*smooth(y,512.,446.)
        self.tint(ob.data,np.where((np.arange(len(p))%1108>=756)[:,None],
                  [.655,.606,.521],[.008,.008,.021]))
