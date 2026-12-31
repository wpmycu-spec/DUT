"""Keep the two hems independent as their projected separation shrinks."""
import numpy as np
from yuning_lod import bands,daisy_fans


def silhouette(faces,row,tag,tier,islands,shell,lock):
    pos=row['POSITION']
    far=tier==3
    if 'fringe' in tag:
        # Preserve the two curved wisps in front of the earrings. A
        # triangulator spanning multiple locks can leave stray tips at
        # the temples, particularly against the transparent veil.
        group=islands(pos,faces)
        counts=np.bincount(group)
        cap=counts.argmax()
        # Broaden the cap below the locks removed in the distant cuts.
        # Work on this tier's own positions, leaving the full cut intact.
        axis=np.unique(faces[group==cap])
        pos=row['POSITION']=pos.copy()
        x,y,z=pos[axis].T
        t=np.clip((1.637-y)/.058,0.,1.)
        pos[axis,0]=x*(1.+(.20 if far else .197)*t)
        pos[axis,1]=y-t*.009
        pos[axis,2]=z*(1.+t*.085)
        kept=[shell(faces[group==cap],row,98 if far else 152,error=.25)]
        for k in np.flatnonzero(counts>=240):
            if k==cap:continue
            part=faces[group==k]
            xyz=pos[part.ravel()]
            low=xyz.min(0)
            high=xyz.max(0)
            if low[1]<1.385 and high[2]>.046:
                if not far:kept.append(lock(part,row,28))
            elif high[2]>.091:
                if far and high[1]<1.59:continue
                kept.append(lock(part,row,14 if far else 25))
            elif max(-low[0],high[0])>.127:
                if not far:kept.append(lock(part,row,29))
            elif low[2]<-.115 and high[2]>.044 and not far:
                kept.append(lock(part,row,17))
            elif low[2]<-.140 and low[0]<0.<high[0]:
                if not far:kept.append(lock(part,row,14))
        return np.concatenate(kept)
    if 'bracelet' in tag:
        return shell(faces,row,(97,27,0)[tier-1],error=.43)
    if 'leg' in tag:
        # Only the ankles can clear a floor-length wedding gown.
        visible=faces[pos[faces,1].mean(1)<.17]
        return shell(visible,row,(218,61,16)[tier-1],error=.36)
    if not set(tag).intersection({'sweetheart','scallop','sash','train','coil','forearms'}):
        return None
    group=islands(pos,faces)
    parts=np.argsort(-np.bincount(group))
    def panel(k):return faces[group==parts[k]]
    def resample(k,count,expected,near,mid,low):
        steps,rows=(near,mid,low)[tier-1]
        data=panel(k)
        if len(data)!=expected:
            return shell(data,row,2*steps*(len(rows)-1))
        return bands(data,pos,count,steps,rows)
    if 'train' in tag:
        # The petticoat stops inside the first opaque fold. Give the
        # flowers a single fan while their gold centres are still visible.
        outer=resample(0,112,10080,
                       (56,[15,17,18,20,22,23,25,27,29,31,32,34,35,37,39,40,41,42,43,44]),
                       (28,[15,20,22,23,25,29,32,35,37,39,41,44]),
                       (12,[15,22,23,32,38,41,44]))
        inner=resample(1,80,3360,
                       (40,[7,9,10,12,14,15,16,17,18]),
                       (24,[7,14,15,17,18]),(12,[7,15,18]))
        details=daisy_fans(panel(k) for k in range(2,len(parts))) if tier==1 else ()
        return np.concatenate((outer,inner,*details))
    if 'sweetheart' in tag:
        layer=resample(0,80,4636,
                       (40,[0,2,4,6,8,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,26,28]),
                       (16,[0,3,7,10,12,14,16,18,20,22,24,26,28]),
                       (8,[0,7,10,14,16,20,22,24,28]))
        if tier==1:
            petals=daisy_fans(panel(k)for k in range(1,len(parts)))
            chain=shell(panel(1),row,65,error=.21)
            return np.concatenate((layer,chain,*petals))
        return layer
    if 'sash' in tag:
        return resample(0,48,1056,(24,[1,2,3,4,5,6,7,8,9]),(14,[1,3,6,9]),(10,[1,4,5,9]))
    if 'scallop' in tag:
        return np.concatenate([resample(k,40,1878,
                                        (24,[3,5,6,8,10,11,13,14,15,16,17,18,19,21,23]),
                                        (12,[3,6,10,13,16,18,21,23]),
                                        (6,[3,8,14,19,23]))for k in (0,1)])
    if 'coil' in tag:
        base=shell(panel(0),row,41 if far else 91,error=.27)
        if far:return base
        return np.concatenate([base]+[lock(panel(k),row,16) for k in range(1,min(9,len(parts)))])
    if 'forearms' in tag:
        return np.concatenate([shell(panel(k),row,40 if far else 103,(1,.72,1),error=.27)
                               for k in (0,1)])
