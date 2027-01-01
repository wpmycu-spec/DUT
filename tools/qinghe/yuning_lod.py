"""Low-detail silhouettes of the two hems and fitted neckline.

The dress is a set of ring grids. Redraw selected bands using the original
per-corner colour at each side of a seam. Independent collapses on the lining
and the outside would otherwise bring the lining through the mint voile.
"""
import numpy as np


def bands(panel,pos,count,steps,rows):
    n=rows[-1]
    grid=panel[:2*n*count].reshape(n,count,2,3)
    # A reflected arm loft swaps the first triangle's second and fourth
    # corners. At the cuff these are different material copies as well.
    mirrored=not np.array_equal(pos[grid[0,0,0,1]],pos[grid[0,1,0,0]])
    cols=np.rint(np.arange(steps)*count/steps).astype(int)
    strips=[]
    for start,end in zip(rows,rows[1:]):
        bottom=grid[start,cols,0,0]
        top=grid[end-1,cols,0,1] if mirrored else grid[end-1,cols,1,2]
        a=np.roll(bottom,-1)
        b=np.roll(top,-1)
        strips.append(np.column_stack((bottom,a,b,bottom,b,top)).ravel())
    return np.concatenate(strips)


def daisy_fans(patches):
    # Each blossom has a six- or seven-point raised centre. Reuse its real
    # thread and outside tips in a single fan. Leave the reverse unlined.
    for patch in patches:
        count,rem=divmod(len(patch),8)
        if rem or count not in (6,7):continue
        center=patch[4*count:5*count]
        ids,n=np.unique(center,return_counts=True)
        if n.max()!=count:continue
        ring=patch[5*count+1::3,0]
        yield np.column_stack((ring,np.roll(ring,1),np.full_like(ring,ids[n.argmax()]))).ravel()


def dress_flowers(packed,indices,step,offset,islands):
    """Bind each small appliqué to its nearest cloth triangle at LOD1."""
    pos=np.ascontiguousarray(packed[:,:6]).view('<i2').astype('f')/step
    faces=indices.reshape(-1,3)
    faces=faces[packed[faces[:,0],9]==7]
    group=islands(pos,faces)
    counts=np.bincount(group)
    fabric=faces[counts[group]>24]
    a,b,c=pos[fabric].transpose(1,0,2)
    u,v=b-a,c-a
    normal=np.cross(u,v)
    def dot(x,y):return np.einsum('ij,ij->i',x,y)
    denom=np.maximum(dot(normal,normal),1.e-18)
    pins=[]
    for k in np.flatnonzero((counts==6)|(counts==7)):
        ids,uses=np.unique(faces[group==k],return_counts=True)
        if len(ids)!=counts[k]+1 or uses.max()!=counts[k]:continue
        center=ids[uses.argmax()]
        # Project the centre onto each nearby face. Clamp barycentric
        # weights at edges so adjacent panels don't steal distant flowers.
        d=pos[center]-a
        x=dot(normal,np.cross(d,v))/denom
        y=dot(normal,np.cross(u,d))/denom
        w=np.maximum(0,np.column_stack((1-x-y,x,y)))
        w/=w.sum(1,keepdims=True)
        delta=np.einsum('ij,ijk->ik',w,pos[fabric])-pos[center]
        j=dot(delta,delta).argmin()
        assert np.linalg.norm(delta[j])<.009
        pins.append((np.r_[fabric[j],center,ids[ids!=center]]+offset).tolist())
    return pins


def silhouette(faces,row,tag,tier,islands,shell,lock):
    """Return None for parts handled by the shared wardrobe simplifier."""
    far=tier==3
    pos=row['POSITION']
    if 'bracelet' in tag and tier==1:
        return shell(faces,row,127,error=.35)
    if 'voile' in tag or 'petal' in tag or 'neck' in tag:
        group=islands(pos,faces)
        parts=np.argsort(-np.bincount(group))
        def grid(i,expected,count,mid,low):
            data=faces[group==parts[i]]
            steps,rows=low if far else mid
            if len(data)!=expected:return shell(data,row,2*steps*(len(rows)-1))
            return bands(data,pos,count,steps,rows)
        if tier==1:
            expected=(7040,2592) if 'voile' in tag else (1508,1508,860,860)
            lengths=np.bincount(group)[parts[:len(expected)]]
            if not np.array_equal(lengths,expected):return None
            # Keep every bend row for the leg and shin. The inside of each
            # hem is double-sided in the campus shader.
            if 'voile' in tag:
                upper=bands(faces[group==parts[0]],pos,88,88,[17,22,*range(23,40)])
                lower=bands(faces[group==parts[1]],pos,72,72,[6,11,*range(12,18)])
                base=[upper,lower]
            else:
                base=[bands(faces[group==k],pos,36,18,[2,6,8,10,12,14,16,18,20]) for k in parts[:2]]
                base+=[bands(faces[group==k],pos,36,18,[2,6,8,10,11]) for k in parts[2:4]]
            petals=daisy_fans(faces[group==k] for k in parts[len(base):])
            return np.concatenate([*base,*petals])
        if 'voile' in tag:
            lower=grid(1,2592,72,(22,[6,11,13,14,15,16,17]),(10,[6,11,15,17]))
            upper=grid(0,7040,88,(24,[17,22,25,27,28,29,31,33,35,37,39]),(11,[17,22,27,30,35,39]))
            return np.concatenate((lower,upper))
        if 'neck' in tag:
            return grid(0,3580,64,(15,[0,3,6,9,11,16,20,23,27]),(8,[0,6,11,16,20,23,27]))
        upper=[grid(i,1508,36,(10,[2,6,9,12,15,17,20]),(6,[2,6,12,20])) for i in (0,1)]
        lower=[grid(i,860,36,(10,[2,6,8,11]),(6,[2,6,11])) for i in (2,3)]
        return np.concatenate(upper+lower)
    if 'temple' in tag or 'forearms' in tag:
        group=islands(pos,faces)
        parts=np.argsort(-np.bincount(group))[:2]
        if 'temple' in tag:
            return np.concatenate([lock(faces[group==i],row,14 if far else 34) for i in parts])
        return np.concatenate([shell(faces[group==i],row,36 if far else 92,(1,.72,1),error=.27)
                               for i in parts])
    if 'comb' in tag and not far:
        return shell(faces,row,87,error=.18)
    return None
