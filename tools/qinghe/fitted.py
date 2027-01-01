"""Bind a student or activity costume whose panels are cut on the standing grid."""
import binding as b
from registration import Standing
from ruler import Fit
from rig import _sleeve


def bind(scene,items,key,plan,aliases,weight_fn,hair_chain,finish=None):
    fit=Fit(plan['cut'])
    bones=b.skeleton(plan)
    a=plan['anchors']
    for sign,side in ((1,'L'),(-1,'R')):
        def arm(x,y,z):
            return fit.arm((x*sign,y,z))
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
    atlas=Standing(plan['standing'],bones)
    bones=atlas.bones
    atlas.prepare_eyes(items,b.LIFT)
    for i,name in enumerate(('Tail','Lengths','Tips')):
        bones[name]=(bones[name][0],hair_chain[i],hair_chain[i+1])
    for side in ('L','R'):
        u=bones['Upper'+side][1]
        bones['Yoke'+side]=('Torso',u,(u[0],u[1],u[2]+9))

    if any(ob['part']=='hat' for ob in items):
        u=bones['Skull'][1]
        bones['CapTop']=('Skull',u,(u[0],u[1],u[2]+9))

    def place(part,p,sewn):
        if part in aliases:
            return p,weight_fn(part,p)
        if part=='arm':
            q=fit.arm(p)
            return q,_sleeve(p,None,q)
        return fit.body(part,p),b.weights(part,p)

    # The default sleeve landmarks and wrist remain authoritative. Reorient
    # exposed forearm loops from their source heights; projecting the tilted
    # rings directly through a nonlinear shoulder grid can kink the elbow.
    unit=plan['unit']
    cut={ob:[v.co/unit for v in ob.data.vertices] for ob in items if ob['part']=='arm'}
    b.rig(scene,items,plan,bones=bones,label=key.capitalize(),fitting=place)
    atlas.finish([ob for ob in items if ob['part'] not in aliases])
    for ob,raw in cut.items():
        _forearms(ob.data,raw,unit,plan['standing']['anchors'])
    for ob in items:
        part=ob['part']
        if finish:finish(ob,part)
        if part in aliases:ob['part']=aliases[part]
    return bones


def _forearms(mesh,raw,unit,anchors):
    from mathutils import Vector
    from ruler import CUT
    shoulder,elbow,wrist=[Vector(anchors[p]) for p in ('shoulder','elbow','wrist')]
    fore=wrist-elbow
    upper=elbow-shoulder
    for v,(x,y,z) in zip(mesh.vertices,raw):
        if z<=391.:continue
        blend=b.smooth(z,391.,421.)
        side=1 if x>=0 else -1
        t=(CUT[1]-z)/(CUT[1]-CUT[2])
        p=elbow+t*fore if t>0. else elbow+(CUT[1]-z)/(CUT[0]-CUT[1])*upper
        tangent=upper.lerp(fore,b.smooth(z,537.,496.)).normalized()
        ru=.805*(1.-.056*b.smooth(z,492.,469.)*b.smooth(z,396.,438.))
        u=ru*(abs(x)-77.)
        w=ru*y
        h=u*tangent.x+w*tangent.y
        q=p+Vector((u-h*tangent.x/(1.-tangent.z),w-h*tangent.y/(1.-tangent.z),h))
        q.x*=side
        v.co=v.co.lerp(q*unit,blend)
    mesh.update()
