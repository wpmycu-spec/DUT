"""Preserve the shirt opening, sleeve caps and braid as continuous silhouettes."""
import numpy as np
from yuning_lod import bands


def silhouette(faces,row,tag,tier,islands,shell,lock):
    far=tier==3
    pos=row['POSITION']
    if not set(tag).intersection(('cardigan','sleeves','trousers','plait','knot','fringe','socks','shoe')):return
    group=islands(pos,faces)
    counts=np.bincount(group)
    parts=np.argsort(-counts)
    def cut(i):
        return faces[group==parts[i]]
    if 'socks' in tag:
        return np.concatenate([bands(cut(i),pos,20,5,[0,3,5]) for i in (0,1)])
    if 'shoe' in tag:
        return np.concatenate([shell(cut(i),row,20 if far else 56,(1.,1.6,.72),error=.32)
                               for i in range(4)])
    if 'cardigan' in tag and counts[parts[0]]==5916:
        if far:return bands(cut(0),pos,80,7,[0,8,14,20,26,32,36])
        body=bands(cut(0),pos,80,14,[0,5,10,14,17,20,22,26,30,33,36])
        tape=bands(cut(1),pos,18,6,[0,5,7,11,14,17,18,19,20,21,22,25])
        return np.concatenate([body,tape])
    if 'sleeves' in tag and np.all(counts[parts[:2]]==1798):
        steps,rows=(5,[3,11,16,19,21]) if far else (9,[3,7,11,14,16,18,20,22])
        return np.concatenate([bands(cut(i),pos,40,steps,rows) for i in (0,1)])
    if 'trousers' in tag:
        return shell(cut(0),row,138 if far else 414,(1.,.9,1.),error=.23)
    if 'plait' in tag:
        strands=[shell(cut(i),row,23 if far else 61,(1,.64,1),error=.29) for i in range(3)]
        end=shell(faces[~np.isin(group,parts[:3])],row,23 if far else 55,error=.29)
        return np.concatenate([*strands,end])
    if 'knot' in tag:
        return shell(faces[group!=parts[0]],row,17 if far else 48,error=.29)
    if 'fringe' in tag:
        cap=group[0]
        layers=[shell(faces[group==cap],row,68 if far else 130,error=.25)]
        # Select only individual, complete locks. Merged roots can share
        # points but cannot be collapsed as one continuous wide strand.
        target=10 if far else 20
        for v in parts:
            if v==cap or counts[v]<225 or counts[v]>516:continue
            layer=faces[group==v]
            p=pos[layer.ravel()]
            if p[:,2].max()<.067 or p[:,1].min()>1.507:continue
            layers.append(lock(layer,row,target))
            if len(layers)>(8 if far else 14):break
        return np.concatenate(layers)
