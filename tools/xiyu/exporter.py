"""Pack Xiyu's vertex paint and editable rig into an ordinary self-contained GLB.

At rest every joint is a translation in glTF axes. This lets the DUT adapter
apply its existing IK matrices without an animation file or an axis-guessing
step. Preserve independent eyes even though the game batches them at load.
"""
import json
import struct
from math import sin, cos, radians

import numpy as np

from binding import ARM_ANGLE

def world(p):
    return np.array((p[0],p[2],-p[1]),dtype=float)

def axes(rows):
    return rows[:,[0,2,1]]*np.array((1,1,-1),dtype='<f4')

def columns(items,key,width,dtype='<f4'):
    a=np.empty((len(items),width),dtype=dtype)
    items.foreach_get(key,a.ravel())
    return a

def put_skin(ob,joint):
    sm=np.zeros((len(ob.data.vertices),4),dtype='u1')
    wt=np.zeros_like(sm)
    ids=[joint[g.name] for g in ob.vertex_groups]
    for v in ob.data.vertices:
        row=sorted([(g.weight,ids[g.group]) for g in v.groups],reverse=True)
        for i,(w,b) in enumerate(row):
            sm[v.index,i]=b
            wt[v.index,i]=round(w*255)
        wt[v.index,0]=255-int(wt[v.index,1:].sum())
    sm[wt==0]=0
    return sm,wt

def stream(ob,joint):
    mesh=ob.data
    mesh.calc_loop_triangles()
    corners=columns(mesh.loops,'vertex_index',1,'i4').ravel()
    pos=axes(columns(mesh.vertices,'co',3))
    # Split at hard edges and changes of trim colour, not every polygon.
    normals=axes(columns(mesh.corner_normals,'vector',3))
    normals/=np.maximum(np.linalg.norm(normals,axis=1,keepdims=True),1.e-12)
    tint=columns(mesh.color_attributes['Tint'].data,'color',4)
    if ob.get('paint'):
        uv=columns(mesh.uv_layers[0].data,'uv',2)
        uv[:,1]=1.-uv[:,1]
    else:
        uv=np.full((len(corners),2),(.5,.025),dtype='<f4')
    data={
        'POSITION':pos[corners],
        'NORMAL':np.round(normals,6),
        'COLOR_0':np.rint(np.clip(tint,0.,1.)*65535).astype('<u2'),
        'TEXCOORD_0':np.rint(np.clip(uv,0.,1.)*65535).astype('<u2'),
    }
    if ob['part']!='eye':
        ids,w=put_skin(ob,joint)
        data.update(JOINTS_0=ids[corners],WEIGHTS_0=w[corners])
    key=np.hstack([np.ascontiguousarray(a).view('u1') for a in data.values()])
    _,keep,inverse=np.unique(key.view('V%d'%key.shape[1]),return_index=True,return_inverse=True)
    indices=inverse.ravel()[columns(mesh.loop_triangles,'loops',3,'i4')].ravel()
    return {k:a[keep] for k,a in data.items()},indices.astype('<u2' if len(keep)<65535 else '<u4')

def write(dest,models,plan,bones,*,character='Xiyu',atlas=None):
    nodes=[dict(name='Rig',children=[],extras=dict(armOpen=0 if plan.get("cut") else ARM_ANGLE))]
    root=[0]
    meshes=[]
    views=[]
    accessors=[]
    buf=bytearray()
    def view(data,target=None):
        buf.extend(bytes((-len(buf))%4))
        item=dict(buffer=0,byteOffset=len(buf),byteLength=len(data))
        if target:item['target']=target
        buf.extend(data)
        views.append(item)
        return len(views)-1
    def acc(values,attr=None):
        dim=1 if values.ndim==1 else values.shape[1]
        accessor=dict(bufferView=view(values.tobytes(),34962 if attr else 34963 if dim==1 else None),
                     componentType={'f':5126,'B':5121,'H':5123,'I':5125}[values.dtype.char],
                     count=len(values),type={1:'SCALAR',2:'VEC2',3:'VEC3',4:'VEC4',16:'MAT4'}[dim])
        if attr=='POSITION':
            accessor.update(min=values.min(axis=0).tolist(),max=values.max(axis=0).tolist())
        if attr in ('WEIGHTS_0','COLOR_0','TEXCOORD_0'):
            accessor['normalized']=True
        accessors.append(accessor)
        return len(accessors)-1

    idx={name:i for i,name in enumerate(bones)}
    anchors={n:world(p)*plan['unit'] for n,(_,p,_) in bones.items()}
    inverse=[]
    for name,(parent,p,_) in bones.items():
        a=anchors[name]
        j=idx[parent]+1 if parent else 0
        nodes[j].setdefault('children',[]).append(len(nodes))
        nodes.append(dict(name=name,translation=(a-anchors.get(parent,0)).tolist()))
        matrix=np.eye(4)
        matrix[3,:3]=-a
        inverse.append(matrix.ravel())
    skin=dict(name=character,skeleton=0,joints=list(range(1,1+len(bones))),
              inverseBindMatrices=acc(np.array(inverse,dtype='<f4')))
    total=0
    ntri=0
    for ob in models:
        data,indices=stream(ob,idx)
        total+=len(data['POSITION'])
        ntri+=len(indices)//3
        prim=dict(attributes={key:acc(row,key) for key,row in data.items()},indices=acc(indices),material=0)
        node=dict(name=ob.name,mesh=len(meshes),extras={'part':ob['part']})
        if ob['part']=='eye':
            node['translation']=(world(ob.matrix_world.translation)-anchors['Skull']).tolist()
            a=radians(ob['rest_cant_deg'])*.5
            node['rotation']=[0,sin(a),0,cos(a)]
            for k in ('eye_radius_m','iris_radius','iris_distance','rest_cant_deg'):
                node['extras'][k]=ob[k]
            nodes[1+idx['Skull']].setdefault('children',[]).append(len(nodes))
        else:
            node['skin']=0
            root.append(len(nodes))
        nodes.append(node)
        meshes.append(dict(name=ob.name,primitives=[prim]))
    png=view((atlas or dest/'Lagoon.png').read_bytes())
    unlit='KHR_materials_unlit'
    doc=dict(asset=dict(version='2.0',generator='DUT / '+character),scene=0,
             scenes=[dict(nodes=root,name=character)],nodes=nodes,skins=[skin],meshes=meshes,
             materials=[dict(name='Lagoon',doubleSided=True,extensions={unlit:{}},
                             pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicFactor=0,roughnessFactor=1))],
             images=[dict(name='Lagoon',mimeType='image/png',bufferView=png)],textures=[dict(source=0)],
             extensionsUsed=[unlit],accessors=accessors,bufferViews=views,buffers=[dict(byteLength=len(buf))])
    if plan.get("cut"):
        from pathlib import Path
        doc["asset"]["copyright"]=Path(__file__).with_name("ATELIER-LICENSE.txt").read_text()
    meta=json.dumps(doc,separators=(',',':'),ensure_ascii=False,allow_nan=False).encode()
    meta+=b' '*((-len(meta))%4)
    buf.extend(bytes((-len(buf))%4))
    header=struct.pack('<4sIII4s',b'glTF',2,28+len(meta)+len(buf),len(meta),b'JSON')
    (dest/(character+'.glb')).write_bytes(header+meta+struct.pack('<I4s',len(buf),b'BIN\0')+buf)
    print('Exported',len(bones),'joints,',total,'vertices,',ntri,'triangles')
