"""予宁 • standing portrait and local garment bind.

Only the student wears the mint dress. Keep wedding retargeting on the
independent formal pattern even though the two share the original cast entry.
"""
import math
from mathutils import Vector
import lowpoly as lp

import portraits
import binding as b
from registration import Standing
from ruler import Fit
from yuning_pattern import subject, ease


class Portrait(portraits.Portrait):
    """Relax the inner brow; keep the iris, cornea and lids on one orbit."""

    def __init__(self,plan,info):
        super().__init__(plan,info)
        self.palette.update(brow='#60413F',shadow='#D78978',lash='#35232C',
                            smile='#AC4846',rose='#C35D58',coral='#FC8D7D')

    def ears(self):
        # A broad upper helix, tucked tragus and a small pearl seated in the
        # lobe. Compress the bowl towards the top, leaving a smooth lower rim.
        self.palette.update(pinna='#FDCEBD',concha='#EBAB9E',depth='#D98276',
                            shell='#FFDFB4',pearl='#FFFAE7')
        ear=lp.Shape('Auricle')
        rows=[]
        for x,k,p,q in [(-4.,.52,0.,0.),(-2.,.82,0.,0.),(1.,1.,0.,0.),
                        (4.,.968,0.,0.),(5.,.83,0.,0.),(3.7,.68,.24,1.55),
                        (2.1,.51,.82,2.47),(2.2,.26,-.7,1.23)]:
            row=[]
            for j in range(20):
                a=math.tau*j/20.
                u,v=k*math.cos(a),k*math.sin(a)
                fold=max(0.,-v)**4
                lobe=max(0.,-u)**3
                row.append((60.6+x+4.31*v+1.7*u-2.86*fold,
                            p+v*(8.5+2.4*u)+u*2.68-.39*x+2.36*fold,
                            682.9+q+12.91*u+.96*lobe+1.1*v*v))
            rows.append(row)
        def dye(i,j):
            if i<=3 or j in (9,10,11):return 'earSkin'
            if i==4:return 'pinna'
            return 'concha' if i==5 or j<12 else 'depth'
        groups=ear.grid(rows,dye)
        ear.ladder(groups[0],'earSkin')
        ear.ladder(groups[-1],'concha')
        portraits._piping(ear,[(65.4,2.4,693.2),(66.8,3.5,689.),
                                (66.7,2.22,685.4),(65.2,-.45,683.4),
                                (63.1,-2.26,681.1)],.87,'pinna',sides=5)
        portraits.ball(ear,(63.8,-4.4,674.6),(2.53,2.24,2.61),'shell',8)
        portraits.ball(ear,(64.9,-5.02,675.36),(1.76,1.63,1.76),'pearl',7)
        ear.mirror()
        return portraits.piece(ear.build(self.palette,angle=115))

    def makeup(self):
        ob=super().makeup()
        mesh=ob.data
        sets={}
        for p in mesh.polygons:
            mat=mesh.materials[p.material_index].name
            sets.setdefault(mat,set()).update(p.vertices)
        for i in sets.get('brow',()):
            v=mesh.vertices[i]
            x,y,z=v.co/lp.SCALE
            d=self.surface(x,z)-y
            t=ease((abs(x)-10)/28.)
            z+=2.57-3.42*t
            v.co=Vector((x,self.surface(x,z)-d,z))*lp.SCALE
        lips=set().union(*(sets.get(mat,()) for mat in ('smile','rose','coral','enamel')))
        for i in lips:
            v=mesh.vertices[i]
            x,y,z=v.co/lp.SCALE
            d=self.surface(x,z)-y
            x*=1.28
            z=660.8+(z-660.8)*1.37
            v.co=Vector((x,self.surface(x,z)-d,z))*lp.SCALE
        mesh.update()
        return ob


def build(plan,info,mode):
    import yuning_dress
    info=subject(info)
    items=Portrait(plan,info).build()
    portraits.refine(items,info)
    for ob in items:
        if ob.name not in ('Head','Lids and expression'):continue
        # Round the bridge and the transition from jawline to chin together.
        for v in ob.data.vertices:
            x,y,z=v.co/lp.SCALE
            nose=math.exp(-((z-697.4)/3.31)**2-(x/4.21)**2)*ease((-y-49.)/9.)
            mandible=math.exp(-((z-672.)/8.7)**2)*ease((-y+5.)/25.)*ease((49.-abs(x))/16.)
            v.co.x*=1.+.043*mandible
            v.co.y+=lp.SCALE*(.89*nose-.75*mandible)
            v.co.z-=lp.SCALE*.47*nose
        ob.data.update()
    if mode!='clay':
        from yuning_locks import style
        items+=style(plan['standing'])
        items+=yuning_dress.make(plan['standing'])
    if mode not in ('clay','face','study'):
        items+=yuning_dress.Finishing('yuning',info).dress()
    return items


def bind(scene,items,key,plan,info):
    fit=Fit(plan['cut'])
    bones=b.skeleton(plan)
    a=plan['anchors']
    tape=plan['standing']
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
    atlas=Standing(tape,bones)
    bones=atlas.bones
    atlas.prepare_eyes(items,b.LIFT)
    # Place all three hinges within the actual fall. The front tresses stop
    # following the skull at the shoulder and do not inherit ponytail motion.
    path=[(0,47,737),(0,63,653),(0,81,574),(0,76,518)]
    for j,name in enumerate(('Tail','Lengths','Tips')):
        bones[name]=(bones[name][0],path[j],path[j+1])
    for side in ('L','R'):
        u=bones['Upper'+side][1]
        bones['Yoke'+side]=('Torso',u,(u[0],u[1],u[2]+9))

    def fitting(part,p,sewn):
        x,y,z=p
        side='L' if x>=0 else 'R'
        if part=='crown':return p,{'Skull':1}
        if part=='temple':
            w=b.smooth(z,645.,710.)
            return p,{'Skull':w,'Torso':1-w}
        if part=='fall':
            neck=b.smooth(z,741.,669.)
            mid=b.smooth(z,700.,593.)
            end=b.smooth(z,615.,533.)
            return p,{'Skull':1-neck,'Tail':neck*(1-mid),'Lengths':neck*mid*(1-end),'Tips':neck*mid*end}
        if part=='yoke':
            neck=b.smooth(z,663.,706.)*(1.-b.smooth(math.hypot(x,y),19.,29.))
            shoulder=b.smooth(abs(x),22.,56.)*b.smooth(z,596.,656.)*(1.-neck)
            return p,{'Torso':1.-neck-shoulder,'Skull':neck,'Yoke'+side:shoulder}
        if part=='petal':
            t=b.smooth(z,662.,610.)
            outer=b.smooth(abs(x),60.,75.)
            u=t+(1.-t)*outer*.87
            q=b.smooth(z,592.,645.)*b.smooth(abs(x),28.,54.)
            cap=.59*u*(1.-u)
            w=1.-u-.5*cap
            return p,{'Torso':w*(1.-q),'Yoke'+side:w*q,'Cap'+side:cap,'Upper'+side:u-.5*cap}
        if part=='voile':
            # Share the centre pleat; slip each side under the wrist when
            # pedalling. Only the front of the hem rides with the shin.
            left=b.smooth(x,-18.,18.)
            w=b.smooth(z,420.,517.)
            front=b.smooth(y,26.,-46.)
            step=b.smooth(abs(x),53.,78.)*b.smooth(z,306.,248.)*front
            back=b.smooth(y,-30.,31.+37.*b.smooth(z,448.,379.))
            back+=(1.-back)*.098*step
            knee=b.smooth(z,420.,374.)*b.smooth(z,183.,278.)*front
            knee*=.389-.126*b.smooth(abs(x),51.,87.)
            hem=b.smooth(z,262.,161.)*(.237+.52*front)+.128*step
            # The centre return changes from thigh to shin at the knee.
            # Stagger these fades so the split panel needs at most four bones.
            middle=b.smooth(abs(x),33.,18.)*b.smooth(z,307.,279.)
            hem+=.83*knee*middle*b.smooth(z,279.,260.)
            knee*=1.-middle
            f=(1.-w-hem)*(1.-back)-knee
            r=(1.-w-hem)*back
            return p,{'Torso':w,'FrontL':f*left,'FrontR':f*(1.-left),
                      'BackL':r*left,'BackR':r*(1.-left),
                      'ThighL':knee*left,'ThighR':knee*(1.-left),
                      'CalfL':hem*left,'CalfR':hem*(1.-left)}
        if part=='leg':
            # Slip the upper thigh into the lining. Keep the entire knee and
            # calf, including the bend zone and ankle, at their normal girth.
            tuck=b.smooth(z,277.,366.)
            centre=math.copysign(43.5*b.smooth(abs(x),0.,34.),x)
            x=x+(centre-x)*.43*tuck
            x*=1.-.14*b.smooth(z,383.,421.)
            y*=1.-.43*tuck
            # The sole length is measured from the heel. Shorten the block
            # below the instep and retain the ankle centre used by the IK.
            shoe=b.smooth(z,71.,41.)
            z-=b.smooth(y,-42.,11.)*shoe*5.4*b.smooth(z,1.,15.)
            y-=4.86*shoe
            weights=b.weights('leg',p)
            if abs(p.x)<14. and p.z>345.:
                left=b.smooth(p.x,-14.,14.)
                waist=.98*b.smooth(p.z,349.,416.)
                weights={'Torso':waist,'ThighL':(1-waist)*left,'ThighR':(1-waist)*(1-left)}
            return fit.body('leg',(x,y,z)),weights
        if part=='arm':
            from rig import _sleeve
            q=fit.arm(p)
            return q,_sleeve(p,None,q)
        return fit.body(part,p),b.weights(part,p)

    b.rig(scene,items,plan,bones=bones,label='Yuning',fitting=fitting)
    # Keep the centre fixed and ease the petals across a crease. A rigid
    # flower would cut through a rising fold at one side and lift at the other.
    for ob in items:
        if 'daisies' not in ob:continue
        for start,end,follow in ob['daisies']:
            ids=range(int(start),int(end))
            verts=ob.data.vertices
            # Blossom closes the front of the eye before the underside.
            core={g.group:g.weight for g in verts[ids[-2]].groups}
            for i in ids:
                current={g.group:g.weight for g in verts[i].groups}
                mix={k:core.get(k,0.)*(1-follow)+current.get(k,0.)*follow for k in core.keys()|current.keys()}
                for k in current:ob.vertex_groups[k].remove([i])
                keep=sorted(mix,key=mix.get,reverse=True)[:4]
                total=sum(mix[k] for k in keep)
                for k in keep:ob.vertex_groups[k].add([i],mix[k]/total,'REPLACE')
        del ob['daisies']
    authored={'crown':'head','temple':'head','fall':'tail','yoke':'trunk','petal':'arm','voile':'skirt'}
    atlas.finish([ob for ob in items if ob['part'] not in authored])
    for ob in items:
        if ob['part'] in authored:ob['part']=authored[ob['part']]
    return bones
