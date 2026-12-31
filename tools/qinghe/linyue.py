"""Lin Yue's standing basketball silhouette and neutral athletic armature."""
from dataclasses import replace
from math import exp, cos, sin, tau
import lowpoly as lp
import binding as b
from binding import smooth
from outfit import Dresser
from linyue_kit import Court, bell, mix, jersey, shorts, badge, wristwatch


def forearm(p):
    x,y,z=p
    side=1 if x>=0 else -1
    # The articulated fingers retain their local rings, including the
    # shared finger webs. The elbow is just behind the line of the wrist.
    h,cx,cy,w,d=lp.table([
        (311.,362.2,104.9,-17.4,1.,.983),(329.,380.5,105.2,-16.1,1.,.983),
        (356.,408.,104.,-13.,1.,.99),(378.,431.,102.,-11.3,1.014,.993),
        (387.,441.,101.,-10.,1.02,.98),(412.,462.,97.4,-6.,.985,.97),
        (450.,494.,92.,-.2,.97,.956),(484.,523.,88.4,4.8,.954,.947),
        (516.,548.,86.,7.7,.926,.944),(534.,566.,85.8,5.72,.855,.923),
        (549.,583.,86.,5.,.706,.761),(558.,589.,85.5,5.,.51,.614),
        (574.,594.,85.7,5.,.28,.31)],z)
    return side*(cx+(abs(x)-77.)*w),cy+y*d,h


def skeleton(plan):
    a=plan['standing']['anchors']
    bones=b.skeleton(plan)
    base=(0.,2.,a['hip'][2])
    bones.update(Torso=(None,base,a['head']),Skull=('Torso',a['head'],(0,1,810)),
                 Tail=('Skull',(0,35,770),(0,40,752)),
                 Lengths=('Tail',(0,40,752),(0,37,736)),Tips=('Lengths',(0,37,736),(0,31,719)))
    for side,sign in (('L',1),('R',-1)):
        def pivot(key):
            x,y,z=a[key]
            return sign*x,y,z
        def hand(x,y,z):
            return forearm((sign*x,y,z))
        u,e,w,k,f,h,c,s=[pivot(key) for key in ['shoulder','elbow','wrist','palm','fingertip','hip','knee','ankle']]
        d=hand(73,0,336)
        bones.update({
            'Upper'+side:('Torso',u,e),'Lower'+side:('Upper'+side,e,w),
            'Hand'+side:('Lower'+side,w,k),'Knuckles'+side:('Hand'+side,k,d),
            'Digits'+side:('Knuckles'+side,d,f),
            'Thumb'+side:('Hand'+side,hand(73,-15,369),hand(68,-22,341)),
            'Thigh'+side:(None,h,c),'Calf'+side:('Thigh'+side,c,s),
            'Shoe'+side:('Calf'+side,s,pivot('toe')),
            'Front'+side:('Torso',h,(h[0],-49.,400.)),'Back'+side:('Torso',h,(h[0],49.,400.)),
            'Cap'+side:('Torso',u,tuple(mix(r,t,.095) for r,t in zip(u,e)))})
    for side,sign in (('L',1),('R',-1)):
        u=bones['Upper'+side][1]
        bones['Yoke'+side]=('Torso',u,(u[0]+sign*8.,u[1],u[2]-3.))
    return bones


def waist(p,shorts):
    x,y,z=p
    gusset=smooth(-y,20.,42.)*smooth(abs(x),37.,9.)*smooth(z,358.,380.)
    gap=3.8+19.*smooth(z,352.,393.)+19.4*gusset
    left=smooth(x,-gap,gap)
    side='L' if x>=0. else 'R'
    if shorts:
        depth=z+.215*gusset*(smooth(abs(x),5.,0.)-.5)+1.21*gusset*gusset
        # The outer panel spans two tension directions when one knee is
        # above the hip. Carry its bias across a wider part of the rise.
        panel=smooth(-y,20.,40.)*smooth(abs(x),16.,31.)*smooth(abs(x),66.,44.)*smooth(z,358.,380.)
        depth-=panel*(.9+.4*(z-391.))
        thigh=smooth(depth,430.+9.65*panel,361.-6.*gusset-8.75*panel)
        # Share the inseam between the hip sockets. Keep both legs of
        # the shorts independent below the point where the seam divides.
        if z<368.:
            hem=min(1.,max(0.,(368.-max(z,306.)+.87*(y-45.))/64.))
            return {'ThighL':(1.-hem)*left,'ThighR':(1.-hem)*(1.-left),
                    'BackL':hem*left,'BackR':hem*(1.-left)}
        # The waist and jersey share this edge. End the thigh influence
        # below the joint line, including both sides of the front dart.
        thigh*=smooth(z,432.,412.)
        lap=smooth(-y,-26.,27.)
        support=(1.-thigh)*lap
        return {'Torso':1.-thigh-support,'Front'+side:support,
                'ThighL':thigh*left,'ThighR':thigh*(1.-left)}
    t=max(0.,min(1.,(z-445.)/(150.+9.*smooth(-y,20.,40.))))
    lift=(1.-t)*smooth(-y,-26.,27.)
    return {'Torso':1.-lift,'Front'+side:lift}


def fit(part,p,sewn):
    x,y,z=p
    side='L' if x>=0 else 'R'
    if part=='watch':
        # The rigid dial uses an orthonormal frame in the plane of the
        # distal forearm. Sleeve and finger tapers must not shear it.
        dx,dy,dz=x-77.,y,z-400.6
        return (99.+.986*dx+.028*dy-.165*dz,
                -7.9+.984*dy+.175*dz,
                452.5+.168*dx-.172*dy+.970*dz),{'Lower'+side:1.}
    if part=='arm':
        pt=forearm(p)
        if z<425.:return pt,b.weights('arm',p)
        u=smooth(z,490.,541.)
        return pt,{'Upper'+side:u,'Lower'+side:1.-u}
    if part in ('shin','ankle','boot'):
        if part=='shin' and z>107.:
            # Distribute compression over the hollow behind the knee.
            # Keep a shorter transition over the patella.
            span=32.+53.*smooth(y,-6.,17.)
            h=smooth(z,263.-span,263.+span)
            return p,{'Thigh'+side:h,'Calf'+side:1.-h}
        shoe=smooth(z,83.,45.)
        return p,{'Shoe'+side:shoe,'Calf'+side:1.-shoe}
    if part=='shorts':return p,waist(p,True)
    if part=='jersey' and z<605.5 and sewn<=0.:return p,waist(p,False)
    if part=='emblem':part,sewn='jersey',0.
    if part=='jersey':
        if sewn<0.:
            h=smooth(z,699.,727.)
            return p,{'Skull':h,'Torso':1.-h}
        # Sleeve tags are distances along the paper pattern. Yoke and cap
        # maintain a volume over the rotating shoulder without a loose seam.
        if sewn>=0:
            outer=smooth(abs(x),62.,96.)
            u=sewn**(1.22-.09*outer)
            u*=1.-.61*smooth(z,608.,697.)
            # Forward reach compresses the gusset nearest the ribs. Lay
            # out that bias in the paper coordinates of the sleeve, away
            # from the cuff, and relax it through the back of the opening.
            inside=smooth(abs(x),85.,65.)*smooth(z,637.,611.)
            if inside:
                a,c=2.*u-1.,(y-3.)/26.
                bias=(-.314-.378*a+.181*a*a-(.095+.525*a+.024*a*a)*c
                      -(.206+.114*a+.495*a*a)*c*c)
                u=u/(u+(1.-u)*exp(-inside*bias))
            strength=.77+.20*inside
            cap=2.*(strength*u*(1.-u)+(1.-strength)*min(u,1.-u))
            yoke=smooth(z,612.,673.)*smooth(abs(x),39.,72.)*.945
            torso=1.-u-.5*cap
            return p,{'Torso':torso*(1.-yoke),'Yoke'+side:torso*yoke,
                      'Cap'+side:cap,'Upper'+side:u-.5*cap}
    return p,{'Torso':1.}


def jersey_fit(part,p,sewn):
    point,weights=fit(part,p,sewn)
    if part in ('jersey','emblem') and 'Torso' in weights:
        # Take the underarm up with the ribbed jersey opening. The top of
        # the side panel previously stayed pinned to the bottom of the ribs
        # as the sleeve rolled past horizontal. Keep the crest on the same
        # surface. The shell jacket uses the original seam in fit().
        x,_,z=point
        edge=.94*smooth(z,550.,604.)*smooth(abs(x),46.,59.)*smooth(z,686.,640.)
        if edge>0.:
            joint='Yoke'+('L' if x>0 else 'R')
            old=weights.get(joint,0.)
            total=weights['Torso']+old
            weights[joint]=max(old,total*edge)
            weights['Torso']=total-weights[joint]
    return point,weights


def bind(scene,items,key,plan,info):
    bones=b.rig(scene,items,plan,bones=skeleton(plan),label='Linyue',fitting=jersey_fit)
    for ob in items:
        kind=ob['part']
        if kind in ('shin','ankle','boot','shorts'):ob['part']='leg'
        if kind in ('jersey','emblem'):ob['part']='trunk'
        if kind=='watch':ob['part']='arm'
    return bones


def lower(tape):
    m=Court('Calves and rib knit')
    rows=[]
    # Cross sections of the kneecap, tibia and the two calf heads. Leave
    # a return inside each leg of the shorts for a low or seated camera.
    for h in (316.,310.,303.,297.,292.,285.,278.,272.,269.,265.,261.,257.,253.,248.,242.,236.,229.,221.,211.,
              200.,190.,181.,170.,158.,147.,139.,134.,129.,128.):
        x,y,w,d=lp.table(tape['leg'],h)
        scale=1.-.29*smooth(h,303.,316.)
        row=[]
        for j in range(32):
            a=tau*j/32
            s,c=sin(a),cos(a)
            patella=bell((h-267.)/12.4)*max(0.,c)**10
            calf=max(0.,-c)**2*bell((h-202.-8.*s)/30.)
            tibia=bell((h-202.)/59.)*max(0.,c)**15
            r=1.4*patella+1.01*calf+1.15*tibia-1.1*bell((h-246.)/11.)*s*s
            shade=(2.1*c-2.5+5.1*tibia-14.8*bell((h-265.)/21.)-7.*bell((h-254.)/6.)
                   -25.*smooth(h,286.,305.)-5.*max(0.,-s)**2-7.2*bell((h-129.)/6.))
            row.append((x+scale*(w+r)*s,y-scale*(d+r)*c,h,0.,shade))
        rows.append(row)
    ids=m.grid(rows,'skin')
    m.ladder(ids[0],'skin')
    prev=ids[-1]
    for z,k,col,t in ((128.6,1.1,'rib',-8.),(128.7,1.61,'tee',.1),(127.8,1.77,'tee',1.),
                      (125.6,1.75,'tee',0.),(124.9,1.74,'rib',0.),(122.1,1.74,'tee',0.),
                      (121.4,1.68,'yarn',1.),(120.,1.37,'rib',-.5),(115.,1.24,'tee',-1.),
                      (109.,1.05,'tee',-.3),(101.,.82,'tee',-.6),(96.,.81,'tee',-1.),
                      (89.,.79,'tee',-2.),(83.,.82,'tee',-8.),(77.,.89,'tee',-18.),
                      (68.,1.,'tee',-32.),(57.,.71,'tee',-28.)):
        x,y,w,d=lp.table(tape['leg'],z)
        row=[]
        for j in range(32):
            a=tau*j/32
            rib=.29*cos(a*16)
            f=bell((z-88.)/11.)*.51*cos(3*a+z*.28)
            r=k+rib+f
            row.append((x+(w+r)*sin(a),y-(d+r)*cos(a),z,0.,t+23.*rib+f*4.))
        now=m.add(row)
        m.bridge(prev,now,col,True)
        prev=now
    return m.finish('shin')


def build(plan,info,mode):
    import linyue_face
    items=linyue_face.build(plan,info,mode=='clay')
    if mode in ('face','clay'):return items
    tape=plan['standing']
    kit=Dresser('linyue',replace(info,wrist=''))
    kit.arms()
    shirt=jersey(tape)
    kit.items.extend((wristwatch(),shirt,badge(shirt),shorts(tape),lower(tape)))
    from linyue_shoe import shoe
    kit.items.extend(shoe(tape))
    return items+kit.items
