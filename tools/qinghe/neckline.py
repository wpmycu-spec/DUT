"""Round the back of the low Atelier jaw before fitting the neck rings."""
import io

import numpy as np
from PIL import Image


def shape_nape(chunks):
    """Update only the low, shallow head profile shared by Qinghe's cuts.

    Input and output are glTF metres. The jaw under the ears and the hairline
    are separate surfaces. Lift the low rear pole towards the hairline so it
    does not end in an exposed wedge beyond the top of the neck.
    """
    for name, _, row in chunks['face']:
        if name != 'Head':
            continue
        x, y, z = row['POSITION'].T
        height = y - y.min()
        # These heads rise 24–26 mm from chin to the centre of the jaw.
        # The deeper variants already have their own steeper nape profiles.
        mid = (np.abs(x) < .0001) & (height < .08)
        if not mid.any():
            continue
        i = np.flatnonzero(mid)
        i = i[np.argsort(z[i])]
        if np.interp(0., z[i], height[i]) >= .028:
            continue

        def ramp(v, begin, end):
            t = np.clip((v-begin)/(end-begin), 0., 1.)
            return t*t*(3.-2.*t), 6.*t*(1.-t)/(end-begin)

        side, dx = ramp(np.abs(x), .064, .026)
        low, dy = ramp(height, .085, .054)
        rear, dz = ramp(z, -.006, -.043)
        rise = .0038
        lift = rise*side*low*rear
        active = lift > 0
        p = row['POSITION'] = row['POSITION'].copy()
        p[active, 1] += lift[active]
        # Apply the inverse transpose of the deformation gradient. Keep UV
        # duplicates consistent without welding or averaging authored normals.
        n = row['NORMAL'] = row['NORMAL'].copy()
        nx, ny, nz = n.T
        ny /= 1. + rise*side*dy*rear
        nx -= ny*(rise*np.sign(x)*dx*low*rear)
        nz -= ny*(rise*side*low*dz)
        n[active] /= np.linalg.norm(n[active], axis=1)[:, None]


def _unit(v):
    return v/np.linalg.norm(v,axis=-1,keepdims=True)


def _skin_color(row, atlas):
    # The front and back UV islands are cut under the ear. Their boundary
    # has duplicate positions but neighbouring texels with different tones.
    # Match just these duplicates in linear light, keeping blush and lips.
    xyz=row['POSITION']
    x,y,z=xyz.T
    i=np.flatnonzero((y<y.min()+.093)&(abs(z)<.024))
    _,seam,count=np.unique(xyz[i],axis=0,return_inverse=True,return_counts=True)
    seam=seam.ravel()
    uv=(row['TEXCOORD_0']/65535.*atlas.shape[1::-1]).astype(int)
    rgb=(atlas[uv[:,1],uv[:,0],:3]/255.+.055)/1.055
    color=rgb**2.4*row['COLOR_0'][:,:3]/65535.
    # The cut meanders across several meridians. Match the surrounding
    # strip too, so that the outline is smooth from either side.
    band=np.flatnonzero((y<y.min()+.096)&(abs(z)<.036))
    back=np.median(color[(z<-.008)&(y<y.min()+.070)],axis=0)
    f=np.clip((.036-abs(z[band]))/.024,0.,1.)
    color[band]+=(np.minimum(color[band],back)-color[band])*(f*f*(3.-2.*f))[:,None]
    both=np.ones((len(count),3))
    np.minimum.at(both,seam,color[i])
    mask=count[seam]==2
    ids=i[mask]
    row['COLOR_0']=row['COLOR_0'].copy()
    color[ids]=both[seam[mask]]
    row['COLOR_0'][band,:3]=np.rint(65535*color[band]/rgb[band]**2.4)
    return color


def _underside(head, rim, skin):
    """Vertical rays from the neck onto the actual lower jaw, in bind space."""
    _,indices,row=head
    p=row['POSITION'].astype('f8')
    tri=indices.reshape(-1,3)
    tri=tri[p[tri,1].min(1)<p[:,1].min()+.126]
    a,b,c=p[tri].transpose(1,0,2)
    u=b-a;v=c-a
    det=u[:,0]*v[:,2]-u[:,2]*v[:,0]
    valid=abs(det)>1e-11
    d=np.where(valid,det,1.)
    x=rim[:,None,0]-a[:,0]
    z=rim[:,None,2]-a[:,2]
    s=(x*v[:,2]-z*v[:,0])/d
    t=(z*u[:,0]-x*u[:,2])/d
    inside=valid&(s>=-1e-7)&(t>=-1e-7)&(s+t<=1.0000001)
    level=np.where(inside,a[:,1]+s*u[:,1]+t*v[:,1],np.inf)
    i=np.arange(len(rim))
    j=level.argmin(1)
    hit=level[i,j]
    assert np.isfinite(hit).all()
    weights=np.array([1-s[i,j]-t[i,j],s[i,j],t[i,j]]).T
    n=(row['NORMAL'][tri[j]]*weights[:,:,None]).sum(1)
    return hit,_unit(n),(skin[tri[j]]*weights[:,:,None]).sum(1)


def fit_neck(chunks,names,atlas):
    """Loft the existing throat up to the jaw, preserving the original collar."""
    shape_nape(chunks)
    head=next(item for item in chunks['face'] if item[0]=='Head')
    atlas=np.asarray(Image.open(io.BytesIO(atlas)))
    skin=_skin_color(head[2],atlas)
    hp=head[2]['POSITION']
    chin=hp[hp[:,1].argmin()]
    for label,_,hair in chunks['hair']:
        if 'Short fade at temples' in label:
            # A head-bound undercut extends down past the hairline. Sink
            # the tips inside the moving nape while keeping the sideburns.
            v=hair['POSITION'].copy()
            t=np.clip((chin[1]+.082-v[:,1])/.031,0.,1.)
            t*=np.clip((-v[:,2]-.002)/.018,0.,1.)
            v[:,[0,2]]*=1.-.29*(t*t*(3.-2.*t))[:,None]
            hair['POSITION']=v
    skull=names.index('Skull')
    torso=names.index('Torso')
    found=False
    for k,(label,indices,row) in enumerate(chunks['body']):
        p=row['POSITION']
        x,y,z=p.T
        # Look only for the upper skin tube in the torso garment. Neither
        # the cap nor the earrings belong to the neck, even when head-bound.
        if y.max()<chin[1] or y.min()>chin[1]:
            continue
        weight=((row['JOINTS_0']==skull)*row['WEIGHTS_0']).sum(1)/255.
        upper=(weight>0)&(y>=chin[1]-.005)&(y<chin[1]+.105)&(abs(x)<.064)&(abs(z)<.068)
        if not upper.any() or weight[upper].max()<.55:
            continue
        assert not found,label
        found=True
        faces=indices.reshape(-1,3)
        old=upper[faces].any(1)
        ring=np.unique(faces[old])
        ring=ring[~upper[ring]]
        mid=(z[ring].min()+z[ring].max())*.5
        ring=ring[np.argsort(np.arctan2(x[ring],z[ring]-mid))]
        size=len(ring)
        # The attachment loop can be oblique. Confirm that every edge is
        # an existing boundary edge before reusing the authored vertices.
        seam=faces[old&(upper[faces].sum(1)==1)]
        edges=seam[~upper[seam]].reshape(-1,2)
        assert len(edges)==size and size>=20,label
        order=np.full(len(p),-1)
        order[ring]=np.arange(size)
        span=abs(order[edges[:,0]]-order[edges[:,1]])
        assert ((span==1)|(span==size-1)).all(),label

        base=p[ring].astype('f8')
        direction=base.copy()
        direction[:,1]=0
        direction[:,2]-=mid
        direction=_unit(direction)
        # Keep a distinct chin point. The back and the sides meet the
        # hairline sooner than the throat meets the underside of the jaw.
        front=np.maximum(0,direction[:,2])
        back=np.maximum(0,-direction[:,2])
        throat=np.clip(.685*chin[2]-z[ring].max(),.004,.022)
        nape=np.clip(z[ring].min()+.050,.006,.013)
        spread=.008+front**2*(throat-.008)+back**2*(nape-.008)
        contact=base+direction*spread[:,None]
        contact[:,1],normal,tint=_underside(head,contact,skin)
        height=contact[:,1]-base[:,1]
        assert (height>.003).all(),label

        # Cubic sections start tangent to the throat. Match the other end
        # to the interpolated jaw normal, leaving a hidden overlap for LOD.
        start=row['NORMAL'][ring]
        slope=-start[:,1]/np.maximum(.5,(start*direction).sum(1))
        first=base+direction*(.48*height*slope)[:,None]
        first[:,1]+=.48*height
        last=contact-direction*(.48*spread)[:,None]
        last[:,1]-=.48*spread*(normal*direction).sum(1)/np.maximum(-normal[:,1],.25)
        contact[:,1]+=.0005
        extra=[]
        bands=[faces[~old]]
        low=ring
        levels=((.20,.305),(.40,.585),(.58,.795),(.74,.936),(.87,1.),(1.,1.))
        for i,(t,follow) in enumerate(levels):
            inv=1-t
            q=inv**3*base+3*inv**2*t*first+3*inv*t*t*last+t**3*contact
            dy=inv**2*(first-base)+2*inv*t*(last-first)+t**2*(contact-last)
            dx=np.roll(q,-1,axis=0)-np.roll(q,1,axis=0)
            n=_unit(np.cross(dx,dy))
            mix=max(0.,(t-.65)/.35)
            n=_unit(n*(1-mix)+normal*mix)
            if t==1.:
                q[:,1]+=.006
            new={a:b[ring].copy() for a,b in row.items()}
            new['POSITION'][:]=q
            new['NORMAL'][:]=n
            shade=1.-np.array([.16,.25,.215])*np.sin(t**1.66*np.pi)**2
            b=t*t*(3.-2.*t)
            rgb=row['COLOR_0'][ring,:3]*(1.-b)+tint*(65535*b)
            new['COLOR_0'][:,:3]=np.rint(rgb*shade)
            if t>=.58:
                new['paint'][:]=1
            # Follow the skull completely before passing under the jaw.
            w=np.rint(255*(weight[ring]+(1-weight[ring])*follow))
            new['JOINTS_0'][:]=(skull,torso,0,0)
            new['JOINTS_0'][w<128,:2]=(torso,skull)
            new['WEIGHTS_0'][:]=0
            new['WEIGHTS_0'][:,0]=np.maximum(w,255-w)
            new['WEIGHTS_0'][:,1]=np.minimum(w,255-w)
            extra.append(new)
            high=np.arange(len(p)+size*i,len(p)+size*(i+1))
            a=np.roll(low,-1)
            bands.extend([np.column_stack([low,a,high]),np.column_stack([high,a,np.roll(high,-1)])])
            low=high
        # Close inside the head; the upward fan is never exposed at rest.
        bands.append(np.column_stack([np.full(size-2,low[0]),low[1:-1],low[2:]]))
        merged={a:np.concatenate([b]+[item[a] for item in extra]) for a,b in row.items()}
        idx=np.concatenate(bands).ravel().astype(indices.dtype)
        chunks['body'][k]=(label,idx,merged)
    assert found
