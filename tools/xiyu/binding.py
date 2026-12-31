"""Neutral armature shared by the authoring file and the campus animation adapter."""
from math import sin, cos, radians, hypot
from mathutils import Vector
import bpy

ARM_ANGLE = 16.0
LIFT = 9.0

def smooth(z, bottom, top):
    t = min(1., max(0., (z-bottom)/(top-bottom)))
    return t*t*(3.-2.*t)

def presented(p, shoulder):
    """Open the sleeves in the bind pose so that the hands clear the hem."""
    x,y,z = p
    s = 1 if x>=0 else -1
    u,_,h = shoulder
    a = s*radians(ARM_ANGLE)
    dx,dz = x-s*u,z-h
    return (s*u+cos(a)*dx-sin(a)*dz,y,h+sin(a)*dx+cos(a)*dz)

def lifted(p):
    return (p[0],p[1],p[2]+LIFT)

def skeleton(plan):
    a = plan['anchors']
    bones = {
        'Torso': (None, a['hips'], a['head']),
        'Skull': ('Torso', lifted(a['head']), (0,0,780)),
        'Tail': ('Skull', lifted(a['tail']), (103,90,700)),
        'Lengths': ('Tail', (103,90,700), (85,108,605)),
        'Tips': ('Lengths', (85,108,605), (96,119,477)),
    }
    for sign,side in [(1,'L'),(-1,'R')]:
        def mirror(p):
            return (p[0]*sign,p[1],p[2])
        def arm(p):
            return presented(mirror(p),a['shoulder'])
        u,l,h = [arm(a[k]) for k in ('shoulder','elbow','wrist')]
        t,c,f = [mirror(a[k]) for k in ('thigh','calf','ankle')]
        bones.update({
            'Upper'+side: ('Torso',u,l),
            'Lower'+side: ('Upper'+side,l,h),
            'Hand'+side: ('Lower'+side,h,arm((75,0,356))),
            'Knuckles'+side: ('Hand'+side,arm((75,0,356)),arm((73,0,336))),
            'Digits'+side: ('Knuckles'+side,arm((73,0,336)),arm((68,0,314))),
            'Thumb'+side: ('Hand'+side,arm((73,-15,369)),arm((68,-22,341))),
            'Thigh'+side: (None,t,c),
            'Calf'+side: ('Thigh'+side,c,f),
            'Shoe'+side: ('Calf'+side,f,mirror((43.5,-76,16))),
            'Front'+side: ('Torso',t,mirror((61,-79,321))),
            'Back'+side: ('Torso',t,mirror((61,79,321))),
        })
    return bones

def weights(part,p):
    x,y,z = p
    side = 'L' if x>0 else 'R'
    if part=='head':
        return {'Skull':1}
    if part=='tail':
        w=smooth((Vector(p)-Vector((52,42,758))).length,10,95)
        mid=1-smooth(z,649,751)
        end=1-smooth(z,545,658)
        return {'Skull':1-w, 'Tail':w*(1-mid), 'Lengths':w*mid*(1-end), 'Tips':w*mid*end}
    if part=='trunk':
        neck=smooth(z,642,683)*(1-smooth(hypot(x,y),21,29))
        return {'Torso':1-neck,'Skull':neck}
    if part=='arm':
        upper = smooth(z,484,548)
        wrist = 1-smooth(z,377,397)
        if z<379:
            # The thumb emerges from the anterior wall of the palm. The four
            # other fingers share knuckle and tip rotations for a soft grip.
            thumb=smooth(-y,15.7,18.8)*(1-smooth(z,360,376))
            curl=(1-thumb)*(1-smooth(z,349,364))
            end=1-smooth(z,330,344)
            return {'Lower'+side:1-wrist,'Hand'+side:wrist-thumb-curl,
                    'Thumb'+side:thumb,'Knuckles'+side:curl*(1-end),'Digits'+side:curl*end}
        # Keep the sleeve cap close to the shoulder as it turns.
        root = .72*smooth(z,581,644)*(1-smooth(abs(x),53,85))
        return {'Torso':root,'Upper'+side:upper-root,'Lower'+side:1-upper-wrist,'Hand'+side:wrist}
    if part=='leg':
        upper = smooth(z,196,273)
        shoe = 1-smooth(z,48,64)
        root = .98*smooth(z,349,416)
        return {'Torso':root,'Thigh'+side:upper-root,'Calf'+side:1-upper-shoe,'Shoe'+side:shoe}
    if part=='skirt':
        w=smooth(z,397,475)
        left=smooth(x,-60,60)
        back=smooth(y,-30,63)
        return {'Torso':w,'FrontL':(1-w)*left*(1-back),'FrontR':(1-w)*(1-left)*(1-back),
                'BackL':(1-w)*left*back,'BackR':(1-w)*(1-left)*back}
    raise ValueError(part)

def rig(scene,models,plan,*,bones=None,weight_fn=weights,label='Xiyu',fitting=None):
    unit=plan['unit']
    if bones is None:bones=skeleton(plan)
    arm=bpy.data.armatures.new(label)
    arm.display_type='STICK'
    obj=bpy.data.objects.new(label,arm)
    scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active=obj
    obj.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    for name,(parent,head,tail) in bones.items():
        b=arm.edit_bones.new(name)
        b.head=Vector(head)*unit
        b.tail=Vector(tail)*unit
        if parent:b.parent=arm.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    bpy.context.view_layer.update()
    for ob in models:
        part=ob['part']
        if part=='eye':
            world=ob.matrix_world.copy()
            world.translation.z+=LIFT*unit
            ob.parent=obj
            ob.parent_type='BONE'
            ob.parent_bone='Skull'
            ob.matrix_world=world
            continue
        ob.parent=obj
        mod=ob.modifiers.new(label,'ARMATURE')
        mod.object=obj
        groups={}
        raglan=ob.data.attributes.get('Raglan')
        if raglan:raglan=[entry.value for entry in raglan.data]
        for v in ob.data.vertices:
            p=v.co/unit
            if fitting and part not in ('head','tail'):
                point,source=fitting(part,p,raglan[v.index] if raglan else None)
                v.co=Vector(point)*unit
            else:
                source=weight_fn(part,p)
            if part in ('head','tail'):
                v.co.z+=LIFT*unit
            elif part=='arm' and not fitting:
                opened=Vector(presented(p,plan['anchors']['shoulder']))*unit
                if raglan:
                    w=raglan[v.index]
                    v.co=v.co.lerp(opened,w)
                    source={n:f*w for n,f in source.items()}
                    source['Torso']=source.get('Torso',0)+1-w
                else:
                    v.co=opened
            pairs=sorted([(w,n) for n,w in source.items() if w>1.e-6],reverse=True)[:4]
            total=sum(w for w,n in pairs)
            for w,n in pairs:
                if n not in groups:
                    groups[n]=ob.vertex_groups.new(name=n)
                groups[n].add([v.index],w/total,'REPLACE')
        ob.data.update()
    bpy.context.view_layer.update()
    return bones
