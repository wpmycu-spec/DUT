"""Wen Yu's outdoor outfit with cloth registered to the fitted campus skeleton."""
from dataclasses import replace
from binding import smooth
import binding as b
import linyue
import wenyu_face
from outfit import Dresser
from wenyu_shell import shell, GUSSET, HOLE
from wenyu_gear import cargo
from wenyu_trim import Ensemble,pockets,zips,hood


def build(plan,info,mode):
    items=Ensemble(wenyu_face.build(plan,info,mode=='clay'))
    if mode in ('face','clay'):return items
    tape=plan['standing']
    kit=Dresser('wenyu',replace(info,wrist=''))
    kit.arms()
    items.extend(kit.items)
    jacket=shell(tape)
    trousers=cargo(tape)
    items.extend((jacket,trousers))
    items.append(hood())
    pockets(items,trousers,fit)
    zips(items,jacket,fit)
    from wenyu_boot import footwear
    items.extend(footwear(tape))
    return items


def fold(z,axis,span):
    # Almost linear through the inside of the bend, with a short ease at
    # the edges of the transition to either straight bone.
    t=(z-axis)/span
    a=abs(t)
    if a>=1.:return 1. if t>0. else 0.
    v=a if a<.78 else .89-(1.-a)**2/.44
    return .5+(.5 if t>0. else -.5)*v/.89


def fit(part,p,sewn):
    x,y,z=p
    side='L' if x>=0 else 'R'
    if part=='arm':
        point,weights=linyue.fit('arm',p,sewn)
        u,v,h=point
        t=smooth(h,421.,451.)*.27
        cx=(101.-.14*(h-441.))*(1 if x>=0. else -1)
        cy=-10.+.15*(h-441.)
        if h>421.:
            hand=smooth(h,431.,421.)
            weights={'Lower'+side:1.-hand,'Hand'+side:hand}
        return (u+.6*t*(cx-u),v+t*(cy-v),h),weights
    if part=='shell':
        if sewn>=2.:
            cap,upper,lower=GUSSET[divmod(round(sewn)-2,2*HOLE)]
            return p,{'Torso':(255-cap-upper-lower)/255.,'Cap'+side:cap/255.,
                      'Upper'+side:upper/255.,'Lower'+side:lower/255.}
        if sewn<=-2.:
            c=-sewn-3.
            t=max(0.,min(1.,(z-460.)/(135.+9.*max(0.,c))))
            lift=(1.-t)*smooth(44.4*c-1.,-26.,27.)
            return p,{'Torso':1.-lift,'Front'+side:lift}
        if sewn>.20 and z<614.:
            t=fold(z,545.,57.+12.*smooth(y,12.,-19.))
            _,weights=linyue.fit('jersey',p,min(sewn,1.)) if sewn<1. else (p,{'Upper'+side:1.})
            key='Upper'+side
            weights['Lower'+side]=weights[key]*(1.-t)
            weights[key]*=t
            return p,weights
        if sewn<0.:
            h=smooth(z,705.,733.)
            return p,{'Skull':h,'Torso':1.-h}
        if z<605.5 and sewn<=0.:
            t=max(0.,min(1.,(z-454.)/(141.+9.*smooth(-y,20.,40.))))
            lift=(1.-t)*smooth(-y,-26.,27.)
            return p,{'Torso':1.-lift,'Front'+side:lift}
        return linyue.fit('jersey',p,sewn)
    if part=='cargo':
        if z>=368.:
            waist=linyue.waist(p,True)
            # Keep the front dart open as the far pedal pulls away.
            bias=.125*smooth(abs(abs(x)-22.),10.,0.)*smooth(abs(z-390.),7.,0.)*smooth(y,-34.,-44.)
            far='ThighR' if x>=0. else 'ThighL'
            near='Thigh'+side
            weight=waist[far]*bias
            waist[far]-=weight
            waist[near]+=weight
            return p,waist
        if z>=352.:
            g=3.8+19.*smooth(z,352.,393.)+19.4*smooth(-y,20.,42.)*smooth(abs(x),37.,9.)*smooth(z,358.,380.)
            left=smooth(x,-g,g)
            return p,{'ThighL':left,'ThighR':1.-left}
        if z>105.:
            w=fold(z,262.,63.+39.*smooth(y,-16.,15.))
            # The midpoint support maintains the round face of the knee in
            # deep flexion without filling the hollow behind the joint.
            cap=.78*(1.-smooth(abs(z-263.),4.,63.))*smooth(y,11.,-23.)
            return p,{'Thigh'+side:w*(1.-cap),'Calf'+side:(1.-w)*(1.-cap),'Back'+side:cap}
        w=smooth(z,95.,48.)
        return p,{'Shoe'+side:w,'Calf'+side:1.-w}
    if part=='boot':
        w=smooth(z,34.,83.)*smooth(y,-57.,-22.)
        return p,{'Shoe'+side:1.-w,'Calf'+side:w}
    return p,{'Torso':1.}


def bind(scene,items,key,plan,info):
    def drape(part,p,tag):
        if part in ('zips','pocket'):return p,items.seam(p[0],tag)
        return fit(part,p,tag)
    skeleton=linyue.skeleton(plan)
    for s in ('L','R'):
        _,knee,ankle=skeleton['Calf'+s]
        skeleton['Back'+s]=('Thigh'+s,knee,ankle)
    bones=b.rig(scene,items,plan,bones=skeleton,label='Wenyu',fitting=drape)
    for ob in items:
        k=ob['part']
        if k in ('cargo','boot','pocket'):ob['part']='leg'
        elif k in ('shell','hood','zips'):ob['part']='trunk'
    from rig import fit_thumb_web
    fit_thumb_web(items,key)
    return bones
