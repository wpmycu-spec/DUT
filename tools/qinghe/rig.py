"""Bind the cut pieces to the same standing curves that drew the paper pattern."""
from math import hypot
from cast import SERVICE, TAILS, headpoint, origin
from ruler import Fit
import binding as b


def fit_thumb_web(items,key):
    """Ease the weight jump where the index knuckle meets the thumb saddle.

    limbs._arm emits 24 palm/arm rings of 20 (one cutout and its closing
    vertex cancel), then octagonal thumb rings. Paint only their inner arc,
    in the same byte units as the exported skin. Leave the fingertips alone.
    """
    # Offset on the thumb, Thumb and Knuckles. Hand takes the remainder.
    rows={
        'chenzhou':((2,113,0),(10,165,0),(11,54,1),(12,24,1),(13,117,0),
                    (18,224,0),(19,124,54),(20,68,45),(21,213,3),
                    (27,185,39),(28,141,77),(36,189,66)),
        'wenyu':((10,181,0),(11,55,1),(12,25,1),(13,129,0),
                 (19,143,15),(20,88,30),(21,238,0),(27,223,12),(28,176,54)),
    }[key]
    arm=next((ob for ob in items if ob.name.endswith('Forearms and articulated fingers')),None)
    if arm is None:return  # The portrait study has no limbs.
    if len(arm.data.vertices)!=2*1070:
        raise ValueError('Recheck thumb saddle indices after arm topology change')
    for side,base in (('L',0),('R',1070)):
        hand,thumb,knuckles=(arm.vertex_groups[n+side] for n in ('Hand','Thumb','Knuckles'))
        for offset,t,k in rows:
            index=base+24*20+offset
            for group,w in ((hand,255-t-k),(thumb,t),(knuckles,k)):
                if w:group.add([index],w/255,'REPLACE')
                else:group.remove([index])


def _bend_waist(items):
    """Let the jacket follow the ribs and the pleats follow the pelvis.

    Use the fitted vertices, in metres. Leave the shoulder and four-way
    gussets at their original influence count, including seam duplicates.
    """
    for ob in items:
        groups=ob.vertex_groups
        body=groups.get('Torso')
        if not body:continue
        waist=groups.new(name='Waist')
        for v in ob.data.vertices:
            t=1.-b.smooth(v.co.z,1.080,1.236)
            if len(v.groups)>=4:t=float(t>=.5)
            if t<=0:continue
            w=next((r.weight for r in v.groups if r.group==body.index),0.)
            if not w:continue
            if t>=1.:body.remove([v.index])
            else:body.add([v.index],(1-t)*w,'REPLACE')
            waist.add([v.index],t*w,'REPLACE')


def _sleeve(p,raglan,point):
    """Transport shoulder_rig's independent sleeve crown onto a raglan seam.

    This character has no mantle. The inner arc of each armhole is sewn into
    the shirt, with the rear quadrant yielding before the front pleat. Below
    the crown the pressure release fades to zero before the elbow.
    """
    x,y,z=p
    side='L' if x>=0 else 'R'
    if z<535:
        return b.weights('arm',p)
    dx=abs(x)-77.
    r=max(1.,hypot(dx,y))
    c,s=-y/r,dx/r
    # Continuous along the different ring counts of the fitted garments.
    angle=-.22*c-.21*s-.052*(c*c-s*s)+.078*c*s
    down=b.smooth(z,647,563)
    if raglan is None:
        edge=b.smooth(abs(x),46,98)
        sewn=max(down,edge*.79)
    else:
        sewn=raglan
    t=2.*sewn
    if raglan is not None:
        t+=.39*sewn*(1.-sewn)*s
    t=min(2.,max(0.,t+sewn*(1-sewn)*(.59*angle+.28*down)))
    if raglan is not None:
        # The inner arc remains attached longer. Blend quadratic carriers
        # into the fitted cap to keep volume when the elbow is overhead.
        outer=b.smooth(abs(point[0]),60.,79.)
        u=(t*.5)**(1.77-.57*outer)
        cap=2.*(.373*u*(1.-u)+.627*min(u,1.-u))
        return {'Torso':1.-u-.5*cap,'Cap'+side:cap,'Upper'+side:u-.5*cap}
    return {'Torso':max(0.,1.-t),'Cap'+side:1.-abs(1.-t),'Upper'+side:max(0.,t-1.)}


def bind(scene,items,key,plan,info):
    fit=Fit(plan['cut'])
    bones=b.skeleton(plan)
    # Even cropped styles retain three secondary-motion slots. That keeps
    # common gesture clips interchangeable and gives exporters a fixed layout.
    path=[b.lifted(headpoint(info,p)) for p in TAILS.get(origin(key),TAILS['qinghe'])]
    for j,name in enumerate(('Tail','Lengths','Tips')):
        bones[name]=(bones[name][0],path[j],path[j+1])
    for sign,side in ((1,'L'),(-1,'R')):
        def arm(x,y,z):
            return fit.arm((x*sign,y,z))
        a=plan['anchors']
        u,e,w=[(sign*a[n][0],*a[n][1:]) for n in ('shoulder','elbow','wrist')]
        k,d,f=arm(75,0,356),arm(73,0,336),arm(68,0,314)
        bones.update({
            'Upper'+side:('Torso',u,e),
            'Lower'+side:('Upper'+side,e,w),
            'Hand'+side:('Lower'+side,w,k),
            'Knuckles'+side:('Hand'+side,k,d),
            'Digits'+side:('Knuckles'+side,d,f),
            'Thumb'+side:('Hand'+side,arm(73,-15,369),arm(68,-22,341)),
            'Cap'+side:('Torso',u,tuple(v+.095*(q-v) for v,q in zip(u,e)))
        })
    def weights(part,p):
        if part=='tail':
            _,y,z=p
            z+=b.LIFT
            w=b.smooth(path[0][2]-z,0,60)
            mid=1-b.smooth(z,path[1][2]-59,path[1][2]+44)
            end=1-b.smooth(z,path[2][2]-56,path[2][2]+43)
            return {'Skull':1-w, 'Tail':w*(1-mid), 'Lengths':w*mid*(1-end), 'Tips':w*mid*end}
        if part=='leg' and abs(p.x)<14. and p.z>345.:
            left=b.smooth(p.x,-14.,14.)
            waist=.98*b.smooth(p.z,349.,416.)
            return {'Torso':waist,'ThighL':(1-waist)*left,'ThighR':(1-waist)*(1-left)}
        if part=='skirt':
            x,y,z=p
            w=b.smooth(z,383,463)
            left=b.smooth(x,-48,48)
            back=b.smooth(y,-19,36)
            if key=='qinghe' and plan.get('standing'):
                # The fitted high waist is fixed to the shirt. Release the
                # front pleats just below it so the lap can follow a high
                # pedal without turning the rear seam through the saddle.
                release=6.*b.smooth(abs(x),24.,36.)
                w=back*w+(1.-back)*b.smooth(z-release,402.,474.)
            return {'Torso':w,'FrontL':(1-w)*left*(1-back),'FrontR':(1-w)*(1-left)*(1-back),
                    'BackL':(1-w)*left*back,'BackR':(1-w)*(1-left)*back}
        return b.weights(part,p)
    def place(part,p,sewn):
        if part=='hat':
            return (p.x,p.y,p.z+b.LIFT),{'CapTop':1.}
        if part!='arm':
            return fit.body(part,p),weights(part,p)
        if sewn is not None and sewn<.00001:
            return fit.body('trunk',p),weights('trunk',p)
        point=fit.arm(p)
        if sewn is not None and sewn<1.:
            point=tuple(t+(s-t)*sewn for t,s in zip(fit.body('trunk',p),point))
        return point,_sleeve(p,sewn,point)
    tape=plan.get('standing') if plan.get('key')==key else None
    if key in ('groom','graduate') and 'standing' in plan:
        tape=dict(plan['standing'],key=key)
    if tape:
        if key in ('groom','graduate'):
            from ceremony import Standing
        elif key in ('guard','guardF'):
            from patrol import Standing
        elif key in SERVICE:
            from service import Standing
        elif key=='taotao':
            from taotao import Standing
        elif key=='xiacheng':
            from summer import Standing
        elif key=='jiangxu':
            from jiangxu import Standing
        elif key=='chenzhou':
            from chenzhou import Standing
        else:
            from registration import Standing
        standing=Standing(tape,bones)
        bones=standing.bones
        standing.prepare_eyes(items,b.LIFT)
        if key in SERVICE or key in ('qinghe','jiangxu','xiacheng','taotao','chenzhou','groom','graduate'):
            # Two independent yokes use the upper arm origin, and move
            # with the collarbone rather than twisting with the humerus.
            for side in ('L','R'):
                _,u,_=bones['Upper'+side]
                bones['Yoke'+side]=('Torso',u,(u[0],u[1],u[2]+9))
    if any(ob['part']=='hat' for ob in items):
        _,u,_=bones['Skull']
        bones['CapTop']=('Skull',u,(u[0],u[1],u[2]+9))
    if key=='qinghe' and tape:
        _,u,_=bones['Torso']
        bones['Waist']=('Torso',u,(u[0],u[1],u[2]+64))
    b.rig(scene,items,plan,bones=bones,weight_fn=weights,label=key.capitalize(),fitting=place)
    if tape:
        standing.finish(items)
        if key=='qinghe':_bend_waist(items)
    if key=='chenzhou':fit_thumb_web(items,key)
    return bones
