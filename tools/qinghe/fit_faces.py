"""Offline, per-cut portrait fitting. Run on unpacked neutral game vertices.

The unit below is 1 mm in the common 1.65 m rig, measured from the iris plane.
Rework one continuous field at all distances. Never select a shape by camera.
Use cast_codec.cjs before and after this step. Does not edit texture files.
"""
import argparse, json
from pathlib import Path
import numpy as np

# Eye plane to chin before fitting, lift at chin, temple setback, cheek taper,
# lip corner span ratio, lip opening ratio, centre, neck relief and expression.
# Reference for this particular cast, not general anatomical measurements.
FIT={
 'xiacheng':(98.0,11.7,7.3,4.4,.824,.58,52.2,.018, .11),
 'qinghe':(80.6,1.4,4.6,2.2,.96,1.,46.,.022,.08),
 'yuning':(79.8,0.,3.7,1.9,.87,.70,47.1,.04,-.09),
 'zhixia':(81.7,1.5,4.5,3.2,.76,.52,49.5,.042,.03),
 'taotao':(100.4,10.3,4.7,3.8,.84,.68,54.5,.046,.13),
 'linyue':(86.5,1.8,1.8,1.7,.77,.60,46.5,.063,.16),
 'chenzhou':(84.,.3,1.4,1.7,.90,.86,45.5,.06,-.05),
 'jiangxu':(82.3,0.,1.8,1.4,.92,.87,40.2,.047,-.15),
 'wenyu':(98.7,6.3,1.3,2.5,.87,.76,50.2,.11,.13),
 'guard':(87.,1.1,1.9,2.3,.99,1.,40.,.054,-.09),
 'guardF':(91.5,4.4,3.2,2.7,1.03,1.,43.,.045,-.11),
 'coach':(88.8,2.,2.1,2.,.97,.89,42.,.051,-.07),
 'shirt':(89.9,2.7,2.8,2.4,.91,.9,43.,.061,.03),
 'chef':(97.,4.,2.1,2.3,.98,.82,49.,.079,.1),
 'barista':(92.,6.1,4.4,3.7,.99,.88,45.,.039,.12),
 'baker':(93.8,7.2,5.8,4.5,.86,.73,49.,.06,.12),
 'bride':(77.3,.0,3.0,1.3,.96,1.,44.,.036,.06),
 'alumna':(79.2,.0,3.6,1.8,.9,.82,46.,.045,.035),
 'groom':(84.,.5,1.5,1.6,.87,.85,45.5,.059,.07),
 'graduate':(84.,.5,1.5,1.6,.83,.73,46.8,.059,.1)}
MALE={'linyue','chenzhou','jiangxu','wenyu','guard','coach','shirt','chef','graduate','groom'}

# Neutral eye dimensions from the in-game 3D curves. The two sockets
# are local to the face, not a uniform sphere on a shrunken head.
# The last number is a small medial shift for the eye oculus in mm.
ORBIT={
    'xiacheng':(47.9,.793,.695,4.35),
    'qinghe':(46.4,.931,.910,.5),
    'zhixia':(46.7,.909,.884,.8),
    'yuning':(44.5,.944,.930,.6),
    'taotao':(44.5,.905,.863,.9),
    'baker':(46.1,.906,.877,.9),
    'barista':(44.6,.925,.924,.7),
    'guardF':(42.9,.938,.901,.45),
    'bride':(44.3,.938,.915,.43),
    'alumna':(46.2,.926,.917,.55),
}

def mix(x,a,b):
    u=np.clip((x-a)/(b-a),0.,1.)
    return u*u*(3.-2.*u)

def bell(x): return np.exp(-x*x)

def patrol_jaw(key,x,y,z):
    """Blend the cheek into a wider jaw, keeping a short, rounded chin.

    All distances are in the neutral 165 cm drawing space. Fit the lower
    face *after* the individual eye and lip placement. The head-following
    neck rings use this same function, including their hidden overlap.
    """
    male=key=='guard'
    depth=86.0 if male else 87.7
    a=np.abs(x)
    h=-y
    # The lower rim contracts more quickly on Su Lan's original model.
    # Move the lateral walls, leaving the lips and philtrum stationary.
    flank=mix(a,9.,41.)*mix(a,95.,64.)
    fullness=mix(h,18. if male else 14.,62.)*mix(h,95.,73.)
    front=mix(z,-36.,32.)
    width=(5.1 if male else 7.1)*flank*fullness*front
    # The slope of the vertical map gets shallower towards the base of
    # the chin. Keep it strictly positive to avoid folding the underside.
    t=np.clip((h-47.)/(depth-47.),0.,1.05)
    low=t**(2.65 if male else 2.22)
    rise=(8.2 if male else 9.7)*low
    tip=bell(a/29.)*mix(z,33.,72.)
    return x+np.sign(x)*width, y+rise, z-low*tip*(1.9 if male else 2.4)

def projected(p,key,part):
    # Local meridians respect the socket, locks and accessory seams. The iris,
    # brow, lid, sphere and frame live in the same field as their face.
    low,lift,temple,taper,smile,opening,centre,neck,accent=FIT[key]
    x,y,z=p.T
    a=np.abs(x);sg=np.sign(x);h=-y
    male=key in MALE
    r=.78 if male else 1.
    frontal=mix(z,12.,70.*r)
    if part==2:
        # The throat and the vertex rows hidden in the jaw have different
        # paint IDs. Taper the rings without detaching the collar seam.
        gate=mix(h,low-46.,low-7.)*mix(h,low+53.,low+5.)*mix(a,72.,45.)*mix(abs(z),75.,40.)
        return np.column_stack((x*(1.-neck*gate),y,z-(.66+19.*neck)*gate))
    # At the plane of maximum eye exposure keep the lateral canthus clear.
    # Only the outer temple travels the full distance.
    outer=mix(a,63*r,108*r)
    side=temple*outer*mix(h,-165.,-64.)*mix(h,137.,63.)
    softness=mix(h,9*r,46.)*mix(h,low+18.,low*.76)
    cheek=taper*softness*mix(a,22*r,69*r)*(.55+.45*frontal)
    shift=(.019 if key=='xiacheng' else .009 if not male else .002)
    lateral=shift*a*mix(h,-150.,-54.)*mix(h,111.,57.)
    if part==1:
        # Keep the hair tips rolling in, not stretched over the shoulder.
        # Short asymmetric fringes narrow the exposed skin on each side.
        tuck=0.;up=0.;drape=0.
        if key=='xiacheng':
            outside=mix(a,74.,128.)
            tuck=10.6*outside*bell((h-68.)/44.)+2.1*outside*mix(h,2.,77.)
            tuck+=4.1*mix(a,61.,87.)*mix(a,110.,86.)*mix(z,26.,68.)*bell((h-15.)/35.)
            up=lift*.72*mix(h,28.,102.)*mix(a,29.,87.)*mix(z,-108.,-22.)
            drape=4.7*mix(a,51.,88.)*mix(z,22.,76.)*bell((h-12.)/43.)
            # Two tapered side locks sit in front of the ear rather than
            # leaving a wide strip of skin at the outer canthus.
            lock=mix(z,38.,79.)*mix(a,59.,84.)*mix(a,116.,90.)*bell((h-11.)/47.)
            tuck+=lock*np.where(x<0,4.,6.1)
            drape+=4.1*lock
            up-=lock*mix(h,-12.,28.)*np.where(x<0,3.5,6.)
        elif key in ('barista','baker'):
            tuck=6.9*mix(a,70.,122.)*bell((h-60.)/57.)
            up=lift*.46*mix(h,25.,95.)*mix(h,175.,118.)
        elif not male:
            tuck=(2.1+temple*.54)*mix(a,61.,89.)*mix(z,-4.,63.)*bell((h-24.)/50.)
            drape=1.9*mix(a,50.,92.)*mix(z,14.,75.)*bell((h-16.)/48.)
        # Slight fall across the camera-right brow; leave the crown, pony
        # roots, ribbons and eyebrow tips alone outside the front panel.
        brow=mix(z,43.*r,97.*r)*bell((y-42*r)/(26*r))*bell((x-10)/(68*r))
        fringe=(-4.7 if key=='xiacheng' else -3.2 if key in ('wenyu','yuning','taotao') else -1.55)*brow
        return np.column_stack((x-sg*(side+lateral+tuck),y+up+fringe,z+drape))
    # Elevate the mental point more than the lip. Preserve the local
    # ocular height and the start of the neck hidden behind the mandible.
    # A nearly linear fall instead of two successive cheek bulges. The
    # return at the chin restores a smooth oblique tangent to the jaw.
    lower=np.clip((h-11.)/(low-11.),0.,1.)*mix(h,4.,32.)
    arc=lift*lower*(.87+.13*frontal)
    # Shape the oblique view at the cheek and shorten a projecting nose.
    ridge=mix(h,8.,28.)*mix(h,low+8.,low*.64)*frontal
    nose=bell(x/(10.4*r))*bell((h-21.5*r)/(8.4*r))*frontal
    retreat=(2.5 if not male else 1.15)*nose+.32*cheek*frontal
    if key in ('linyue','wenyu','coach','chef'):retreat+=1.6*ridge
    # Narrow the cheeks at their widest projection and keep the underside
    # convex. Compressing the chin under the lips creates a false neck seam.
    cheek+=taper*.59*mix(h,23.,60.)*mix(h,low+8.,low-12.)*mix(a,8.,45.)
    retreat+=frontal*bell(x/28.)*bell((h-centre+3.)/26.)*(1.2 if male else 2.1)
    # Re-space both canthi and each ocular globe, not just the iris.
    near=mix(a,1.,21.)*mix(a,89.,66.)*bell(y/51.)*mix(z,6.,44.)
    space={'xiacheng':2.13,'taotao':1.12,'qinghe':.93,'zhixia':1.22,'baker':1.15}.get(key,.45 if not male else .28)
    xx=x-sg*(side+cheek+lateral+near*space)
    yy=y+arc
    zz=z-retreat
    if key in ORBIT:
        cx,sx,sy,nudge=ORBIT[key]
        # Apply one smooth field to both socket boundaries, the liner,
        # cornea and lids. The bridge and ear positions stay independent.
        # A curved term follows the anterior skull at the new eye span.
        socket=mix(a,3.,21.)*mix(a,101.,77.)*mix(z,16.,55.)
        orbital=socket*mix(h,43.,21.)*mix(y,59.,18.)
        dx=((a-cx)*(sx-1.)-nudge)*orbital
        xx+=sg*dx
        zz-=dx*(2.*a+dx)*.0043
        # Retain the eyebrow slope, tilt and iris seat. Bring the brow
        # partially down to the resized lash, clear of the blink field.
        dy=(sy-1.)*np.clip(y,-22.,14.)
        yy+=dy*orbital
        zz-=dy*orbital*(2.*y+dy)*.002
        if key=='xiacheng':
            # Smooth the cheek into the jaw and soften the pointed nose.
            zz-=frontal*bell(x/13.)*bell((h-24.)/12.)*1.45
            xx-=sg*2.15*mix(a,45.,83.)*mix(h,68.,36.)*mix(y,79.,5.)
            # The relaxed lower lid rides slightly above the original
            # semicircle. The upper and lower rims still share both tips.
            yy+=orbital*(1.08*bell((h-19.)/7.8)*bell((a-cx)/18.)+.034*(a-cx))
            yy-=1.28*orbital*mix(y,20.,30.)*bell((a-49.)/12.)
    if key in ('guard','guardF'):
        xx,yy,zz=patrol_jaw(key,xx,yy,zz)
    out=np.column_stack((xx,yy,zz))
    return out

def fit(row,key,part,level,step):
    y0=level*1000.
    coords=row[:,:6].view('<i2')
    nrm=row[:,6:9].view('i1')
    dep=coords[:,1].astype(float)*1000./step-y0
    sel=(dep>-212)&(dep<188)
    if part==2:
        sel&=(np.abs(coords[:,0])<.076*step)&(np.abs(coords[:,2])<.08*step)&(dep<0)
    if not sel.any():return 1.
    p=coords[sel]* (1000./step)
    p[:,1]-=y0
    if part==2:
        # The hidden end of the six-ring throat follows the underside of
        # the *new* jaw. Using just the old body leaves a gap in side views
        # if the chin rises farther than the original 6 mm overlap.
        joints=row[sel,17:21];weights=row[sel,21:24].astype(float)/255.
        weights=np.column_stack((weights,1.-weights.sum(axis=1)))
        follow=mix(np.sum(weights*(joints==1),axis=1),.15,.985)[:,None]
        def mapping(points):
            body=projected(points,key,2)
            return body+follow*(projected(points,key,0)-body)
    else:
        def mapping(points):
            return projected(points,key,part)
    f=mapping(p)
    # Hairline-thin lip strips are much more finely sampled than the
    # supporting face. Retain a sub-millimetre offset from the skin after
    # the jaw lift, measured in the local anterior direction.
    if part==0:
        mouth=(row[sel,9]==3)&(p[:,1]<-29)&(abs(p[:,0])<26.)
        low,lift,_,_,smile,opening,centre,_,accent=FIT[key]
        # The smile animation still controls these vertices. Rebuild its
        # rest line after narrowing the mouth, without denting the cheeks.
        old=f[mouth,0].copy()
        f[mouth,0]*=smile
        f[mouth,2]+=.28+(old*old-f[mouth,0]**2)/164.
        f[mouth,1]+=(1.-opening)*(-p[mouth,1]-centre)*.66+accent*old/6.
        if key=='xiacheng':
            f[mouth,1]+=.96*(old/17.7)**2+.4*old/17.7
    # The derivative transports each authored normal without mixing
    # crease duplicates. Check for inversion before requantising.
    d=.02
    jac=np.stack([(mapping(p+ax)-mapping(p-ax))/(2*d) for ax in np.eye(3)*d],axis=2)
    det=np.linalg.det(jac)
    if det.min()<=.028: raise ValueError((key,part,float(det.min()),p[det.argmin()]))
    normals=np.linalg.solve(jac.transpose(0,2,1),nrm[sel].astype(float)[...,None])[...,0]
    normals/=np.maximum(np.linalg.norm(normals,axis=1,keepdims=True),1.e-8)
    nrm[sel]=np.rint(normals*127).astype('i1')
    f[:,1]+=y0
    if not np.isfinite(f).all() or abs(f).max()>=1999: raise ValueError(key)
    coords[sel]=np.rint(f*(step/1000.)).astype('<i2')
    # Matte, graduated under-fringe shadow. Keep the existing shirt, shoes,
    # jewellery, individual hair tints and the iris paint ID untouched.
    s=row[sel];pig=s[:,9];rgb=s[:,10:13].astype(float)
    x,y,z=p.T
    if part==0:
        face=(pig==1)&(z>30)
        shade=mix(y,-14,49)*mix(y,131,67)*mix(z,30,80)*face
        rgb*=1.-shade[:,None]*np.array([.012,.064,.048])
        # The apple of the cheek is below the eyelid, away from the nose.
        blush=face*bell((abs(x)-(33 if key in MALE else 51))/19.)*bell((y+21.)/12.)*mix(z,31,75)
        rgb*=1.-blush[:,None]*[.0,.037,.016]
        lips=(pig==3)&(y<-29)&(abs(x)<26.)
        teeth=lips&(rgb[:,1]>222)
        rgb[teeth]*=[.993,.944,.95]
        rgb[lips&~teeth]*=[.99,.94,.997]
        lashes=(pig==3)&(y>-21)&(y<17)&(rgb[:,0]<126)
        rgb[lashes]*=np.array([.9,.82,.956])
    elif part==1:
        # Two narrow paint bands follow the crown, exposing the original
        # strand-by-strand colour through an interrupted broad highlight.
        a=abs(x)
        r=.74 if key in MALE else 1.
        h=(y+(.22*a+.052*z)-83*r)/r
        light=bell((h+6)/18)*mix(z,-47,68)*mix(y,145,93)
        # A broken ribbon of glints follows the combed locks, with a
        # secondary hairline on the shaded side instead of broad gloss.
        track=h+3.*np.cos(x*.13)+2.8*np.sin(.21*x+.05*z)
        bits=.73+.27*np.cos(.29*x+.093*z)
        comb=mix(np.abs(nrm[sel,0].astype(float)),110,36)
        strength=light*(.050+bits*(.071+.163*comb)*bell((track+4)/6.4))
        strength+=bits*.071*bell((track-11.)/3.9)*mix(z,-44.,50.)
        velvet=bell((y+17)/75)*mix(z,75,-55)*.075
        gate=((pig==6)&(rgb[:,0]<170)&(rgb[:,2]<170)).astype(float)
        rgb+=gate[:,None]*(strength[:,None]*np.array([168.,148.,174.])-rgb*velvet[:,None])
    else:
        # A soft occlusion under the chin separates the jaw from the
        # moving neck under both the midday and the cool night palettes.
        gap=-y-FIT[key][0]
        occlude=bell((gap+3.)/24.)*mix(abs(x),61,34)*mix(z,-27.,15.)*mix(z,57.,34.)
        rgb*=1.-occlude[:,None]*[.028,.088,.095]
    row[sel,10:13]=np.rint(np.clip(rgb,0,255)).astype('u1')
    return float(det.min())

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('folder',type=Path);ap.add_argument('keys',nargs='*')
    a=ap.parse_args();p=a.folder;meta=json.loads((p/'unpack.json').read_text())['meta']
    if set(FIT)!=set(meta['models']):raise ValueError('check cast mapping')
    used=set()
    for key in a.keys or FIT:
        model=meta['models'][key];bound=1.
        for part,section in enumerate(model['pieces']):
            if section in used: raise ValueError('unexpected shared section')
            used.add(section)
            for lod in range(4):
                data=np.fromfile(p/f'{section}-{lod}.bin',dtype='u1').reshape(-1,24)
                bound=min(bound,fit(data,key,part,model['eye'],meta['step']))
                (p/f'{section}-{lod}.fitted').write_bytes(data.tobytes())
        print(key,round(bound,3))
if __name__=='__main__':main()
