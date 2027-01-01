"""Embed a short sample of the live campus controller as portable glTF clips.

The game always drives its own bones. These clips belong to the review copy
only. Rebuild the local transforms using the GLB hierarchy, never the detached
runtime skeleton's (flat) parent list.
"""
import argparse
import json
import struct
from pathlib import Path

import numpy as np
from scipy.spatial.transform import Rotation


def split_folds(matrices):
    """Express a sheared skirt panel as two ordinary glTF transforms.

    For the moving inside fold on a high pedal, TRS on one bone is not
    sufficient. Keep the original skin joint and put the stretch on a
    new parent in the review copy only. SVD axes have arbitrary signs
    and order. Pick the equivalent basis nearest the previous frame so
    interpolation cannot introduce a half turn between valid samples.
    """
    linear=matrices[:,:3,:3]
    if np.any(np.linalg.det(linear)<=0):
        raise ValueError('Cannot bake a reflected or collapsed joint')
    left,stretch,right=np.linalg.svd(linear)
    signs=np.sign(np.linalg.det(right))
    left[:,:,2]*=signs[:,None]
    right[:,2,:]*=signs[:,None]
    orientations=Rotation.create_group('O').as_matrix().round()
    previous=np.eye(3)
    for frame,basis in enumerate(right):
        candidates=orientations@basis
        k=np.argmin(np.sum((candidates-previous)**2,axis=(1,2)))
        previous=candidates[k]
        right[frame]=previous
        left[frame]=left[frame]@orientations[k].T
        stretch[frame]=np.abs(orientations[k])@stretch[frame]
    parent=matrices.copy()
    parent[:,:3,:3]=left*stretch[:,None,:]
    matrices[:,:3,:3]=right
    matrices[:,:3,3]=0
    return parent


def local_tracks(world,parents):
    local=world.copy()
    for i,parent in enumerate(parents):
        if parent is not None:
            local[:,i]=np.linalg.inv(world[:,parent])@world[:,i]
    linear=local[...,:3,:3]
    gram=linear.swapaxes(-1,-2)@linear
    shear=np.max(np.abs(gram*(1-np.eye(3))),axis=(0,2,3))
    folds=np.flatnonzero(shear>1.e-7)
    if len(folds):
        holders=[split_folds(local[:,i]) for i in folds]
        local=np.concatenate([local,np.stack(holders,axis=1)],axis=1)
        linear=local[...,:3,:3]
    scale=np.linalg.norm(linear,axis=-2)
    rotation=linear/scale[...,None,:]
    if not np.allclose(np.linalg.det(rotation),1,atol=1.e-6):
        raise ValueError('Controller generated a reflected or sheared local joint')
    quats=Rotation.from_matrix(rotation.reshape(-1,3,3)).as_quat().reshape(*scale.shape[:2],4)
    # Pick the same hemisphere at adjacent samples, even across half turns.
    dots=(quats[1:]*quats[:-1]).sum(-1)
    quats[1:]*=np.cumprod(np.where(dots<0,-1,1),axis=0)[...,None]
    return dict(translation=local[...,:3,3],rotation=quats,scale=scale),folds


def bake(source,samples,dest,actions):
    raw=source.read_bytes()
    magic,version,size,n=struct.unpack_from('<4sIII',raw)
    assert magic==b'glTF' and version==2 and size==len(raw)
    doc=json.loads(raw[20:20+n])
    assert len(doc['buffers'])==len(doc['skins'])==1 and not doc.get('animations')
    data=bytearray(raw[28+n:])
    nodes=doc['nodes']
    joints=doc['skins'][0]['joints']
    if samples['names']!=[nodes[k]['name'] for k in joints]:
        raise ValueError('Motion and skin joint order differ')
    owner={i:k for k,node in enumerate(nodes) for i in node.get('children',[])}
    index={j:i for i,j in enumerate(joints)}
    parents=[index.get(owner.get(j)) for j in joints]
    holders={}
    defaults={'translation':[0,0,0],'rotation':[0,0,0,1],'scale':[1,1,1]}
    doc['animations']=[]

    def floats(values,kind):
        v=np.ascontiguousarray(values,dtype='<f4')
        ref=len(doc['bufferViews'])
        doc['bufferViews'].append(dict(buffer=0,byteOffset=len(data),byteLength=v.nbytes))
        data.extend(v.tobytes())
        entry=dict(bufferView=ref,componentType=5126,count=len(v),type=kind)
        if kind=='SCALAR':
            entry.update(min=[float(v.min())],max=[float(v.max())])
        doc['accessors'].append(entry)
        return len(doc['accessors'])-1

    for name in actions:
        seq=[f for f in samples['frames'] if f['name']==name]
        times=np.array([f['frame'] for f in seq])/samples['nominalFPS']
        if len(times)<2 or times[0]!=0 or np.any(np.diff(times)<=0) or np.diff(times).max()>.034:
            raise ValueError(f'Missing continuous samples for {name}. Use motions.cjs --frames {name}')
        seconds=floats(times,'SCALAR')
        world=np.asarray([f['world'] for f in seq]).reshape(len(seq),len(joints),4,4).swapaxes(-2,-1)
        tracks,folds=local_tracks(world,parents)
        targets=joints.copy()
        for i in folds:
            j=joints[i]
            if j not in holders:
                if parents[i] is None:
                    raise ValueError('Unexpected shear at rig root')
                holders[j]=len(nodes)
                children=nodes[owner[j]]['children']
                children[children.index(j)]=holders[j]
                nodes.append(dict(name=nodes[j]['name']+'_Fold',children=[j]))
            targets.append(holders[j])
        channels=[]
        samplers=[]
        for path,array in tracks.items():
            for i,j in enumerate(targets):
                v=array[:,i]
                if np.max(np.abs(v-nodes[j].get(path,defaults[path])))<1.e-7:
                    continue
                channels.append(dict(sampler=len(samplers),target=dict(node=j,path=path)))
                out=floats(v,'VEC'+str(v.shape[1]))
                samplers.append(dict(input=seconds,output=out,interpolation='LINEAR'))
        doc['animations'].append(dict(name=name,channels=channels,samplers=samplers))
        print(name,len(seq),'samples,',len(channels),'tracks')
    doc['buffers'][0]['byteLength']=len(data)
    meta=json.dumps(doc,separators=(',',':'),ensure_ascii=False,allow_nan=False).encode()
    meta+=b' '*(-len(meta)%4)
    header=struct.pack('<4sIII4s',b'glTF',2,28+len(meta)+len(data),len(meta),b'JSON')
    dest.write_bytes(header+meta+struct.pack('<I4s',len(data),b'BIN\0')+data)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source',type=Path)
    parser.add_argument('samples',type=Path)
    parser.add_argument('output',type=Path)
    parser.add_argument('--clips',default='lift,idle,wave,cheer,run')
    args=parser.parse_args()
    if args.source.resolve()==args.output.resolve():
        parser.error('Keep the neutral source separate from the motion copy')
    bake(args.source,json.loads(args.samples.read_bytes()),args.output,args.clips.split(','))
