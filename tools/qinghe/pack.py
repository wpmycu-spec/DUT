"""Build the offline cast from authored GLBs. No Blender or npm at runtime.

Facial features and tall thin attachments are decimated separately. Distant
walkers use genuinely smaller vertex streams including a smaller index buffer.
A model at any level is a single skin with one texture and one material.
"""
from pathlib import Path
import struct, sys, json, io, gzip

import meshoptimizer as opt
import numpy as np
from PIL import Image
from cast import CAST, STAFF, origin
from neckline import fit_neck
from proportions import Grade, FIT

ROOT=Path(__file__).resolve().parents[2]
TYPES={5126:'<f4',5123:'<u2',5121:'u1',5125:'<u4'}
FIELDS=['POSITION','NORMAL','COLOR_0','TEXCOORD_0','JOINTS_0','WEIGHTS_0','paint']
SIZES={'Head':(3150,684,136),'Eye':(504,152,28),'Lids':(680,162,0),
       'Ear':(180,34,0),'Lens':(420,88,0)}
# Points are kept within a few hundredths of a millimetre in all axes.
STEP=16384


def webp(path,lossless=False):
    stream=io.BytesIO()
    with Image.open(path) as pic:pic.save(stream,'WEBP',quality=94,method=5,lossless=lossless)
    return stream.getvalue()


def read(path,*,with_atlas=False):
    raw=path.read_bytes()
    magic,version,length,n=struct.unpack_from('<4sIII',raw)
    assert magic==b'glTF' and version==2 and length==len(raw)
    doc=json.loads(raw[20:20+n]);data=memoryview(raw)[28+n:]
    def accessor(i):
        a=doc['accessors'][i]
        v=doc['bufferViews'][a['bufferView']]
        p=v.get('byteOffset',0)
        return np.frombuffer(data[p:p+v['byteLength']],TYPES[a['componentType']]).reshape(a['count'],-1)
    nodes,skin=doc['nodes'],doc['skins'][0]
    names=[nodes[k]['name'] for k in skin['joints']]
    origins=-accessor(skin['inverseBindMatrices'])[:,12:15]
    assert len(names) in (29,31,32) and {"CapL","CapR"}.issubset(names)
    chunks={'face':[],'hair':[],'body':[]}
    highest=0.
    for node in nodes:
        if 'mesh' not in node:continue
        p=doc['meshes'][node['mesh']]['primitives'][0]
        row={k:accessor(i) for k,i in p['attributes'].items()}
        tri=np.ascontiguousarray(accessor(p['indices']).reshape(-1),dtype='<u4')
        name=node['name'];part=node['extras']['part']
        size=len(row['POSITION'])
        eye=part=='eye'
        label=('Eye' if eye else 'Head' if name=='Head' else 'Lids' if name.startswith('Lids') else
               'Ear' if name=='Auricle' else 'Lens' if name.startswith('Optical') else '')
        group='face' if label else 'hair' if part in ('tail','head') and '•' in name else 'body'
        paint={'Head':1,'Eye':2,'Lids':3,'Ear':4,'Lens':5}.get(label,6 if group=='hair' else 7 if part=='skirt' else 0)
        row['paint']=np.full((size,1),paint,dtype='u1')
        if eye:
            k=names.index('Skull')
            c=origins[k]+np.array(node['translation'],'f')
            _,a,_,b=node['rotation']
            rot=np.array([[1-2*a*a,0,-2*a*b],[0,1,0],[2*a*b,0,1-2*a*a]],'f')
            row['POSITION']=row['POSITION']@rot+c
            row['NORMAL']=row['NORMAL']@rot
            row['JOINTS_0']=np.tile(np.array([[k,0,0,0]],'u1'),(size,1))
            row['WEIGHTS_0']=np.tile(np.array([[255,0,0,0]],'u1'),(size,1))
        assert (row['WEIGHTS_0'].sum(1)==255).all()
        assert np.isfinite(row['POSITION']).all()
        highest=max(highest,float(row['POSITION'][:,1].max()))
        chunks[group].append((label or name,tri,row))
    if with_atlas:
        image=doc['images'][0]
        assert image['mimeType']=='image/png'
        view=doc['bufferViews'][image['bufferView']]
        start=view.get('byteOffset',0)
        return names,origins,highest,chunks,data[start:start+view['byteLength']].tobytes()
    return names,origins,highest,chunks


def _forearms(indices,row,goal):
    # At L1 spend the triangles of the ten subpixel nail highlights on
    # the fingers and elbows. Give each complete arm the same allowance.
    pos=row['POSITION']
    faces=indices.reshape(-1,3)
    groups=_islands(pos,faces)
    arms=np.argsort(-np.bincount(groups))[:2]
    # A straight arm looks cylindrical to the simplifier. Test collapses
    # with the elbow bent 90 degrees around the blended crease. These are
    # the shared UpperL and UpperR slots. Only the index selection changes.
    upper=np.isin(row['JOINTS_0'],(5,16))
    weight=np.sum(row['WEIGHTS_0']*upper,axis=1).astype('f')/255
    crease=weight*(1-weight)
    if crease.any():
        pos=pos.copy()
        y,z=np.average(pos[:,1:],weights=crease,axis=0)
        u=(pos[:,1]-y)*(1-weight)
        v=(pos[:,2]-z)*(1-weight)
        pos[:,1]+=v-u
        pos[:,2]-=u+v
    result=[]
    for arm in arms:
        idx=faces[groups==arm].ravel()
        tmp=np.empty_like(idx)
        n=opt.simplify(tmp,idx,pos,target_index_count=3*(goal//2),
                       target_error=.12,options=opt.SIMPLIFY_SPARSE)
        result.append(tmp[:n])
    return np.concatenate(result)


def reduce(indices,row,goal,tier,tag=()):
    if goal<=0:return indices[:0]
    pos=np.ascontiguousarray(row['POSITION'],'f')
    target=min(goal*3,len(indices))
    if target==len(indices):return indices
    # The metric can favour a profile axis without changing output vertices.
    # Only the returned indices are used. Preserve L0 and authored skin data.
    paint=int(row['paint'][0,0])
    idx=indices
    key=pos
    if 'fringe' in tag:
        pos=pos*np.array([1,.45,1],'f')
    elif 'jacket' in tag or 'tape' in tag:
        if tier==2 or np.ptp(pos[:,0])>.4:
            # Keep light sleeve piping and the zipper separate from coloured
            # panels, but merge redundant hard-normal splits inside each panel.
            if tier>=2:
                rgb=np.sqrt(row['COLOR_0'][:,:3]/65535.)
                key=np.column_stack((pos,(np.ptp(rgb,axis=1)>.16).astype('f')))
            pos=pos*np.array([1,1,.67],'f')
    elif tier>=2:
        if 'ponytail' in tag:
            # Thin locks otherwise collapse to lines or disappear. Keep the
            # dominant normal axis at L2, bias towards depth in the far view.
            if tier==2:
                key=np.column_stack((pos,np.abs(row['NORMAL']).argmax(1).astype('f')))
                pos=pos*np.array([1,.45,1],'f')
            else:pos=pos*np.array([1,1,1.5],'f')
        elif 'bow' in tag:
            pos=pos*np.array([1,1,.67] if tier==2 else [1,.45,1],'f')
        elif 'polo' in tag or (paint==1 and tier==2):
            pos=pos*np.array([1,.75,1],'f')
    # Never weld the front complexion UVs to the flat white sockets or
    # the scalp swatch. The eyelid accent strips need their own edges too.
    if tier>=2 and paint not in (1,3):
        _,first,back=np.unique(key.view('V'+str(key.strides[0])),return_index=True,return_inverse=True)
        idx=np.ascontiguousarray(first[back.ravel()[idx]],'u4')
    tmp=np.empty_like(idx)
    n=opt.simplify(tmp,idx,pos,target_index_count=target,target_error=(.0,.017,.064,.175)[tier],options=opt.SIMPLIFY_PRUNE | opt.SIMPLIFY_SPARSE)
    if tier==1 and 'forearms' in tag and 'articulated' in tag and tag[0] in CAST:
        return _forearms(indices,row,n//3)
    return tmp[:n]


# Projected area alone misses bangs, the opening of a cuff and long toes.
# All decisions below are offline. Keep the bind pose and UV islands intact.
def _islands(pos,faces):
    # Connectivity across split colour/normal vertices, not across gaps.
    _,weld=np.unique(pos.view('V12'),return_inverse=True)
    corners=weld.ravel()[faces]
    parent=np.arange(len(pos))
    while True:
        roots=parent[corners]
        front=roots.min(1)
        if np.all(roots==front[:,None]):break
        np.minimum.at(parent,roots.ravel(),np.repeat(front,3))
        parent=parent[parent]
    return np.unique(parent[corners[:,0]],return_inverse=True)[1].ravel()


def _shell(faces,row,goal,scale=(1,1,1),edge=None,error=.16):
    if goal<2 or not len(faces):return np.empty(0,'u4')
    pos=row['POSITION']
    if len(faces)<=goal:return faces.ravel()
    key=pos if edge is None else np.column_stack((pos,edge.astype('f')))
    _,first,back=np.unique(key.view('V'+str(key.strides[0])),return_index=True,return_inverse=True)
    idx=np.ascontiguousarray(first[back.ravel()[faces.ravel()]],'u4')
    result=np.empty_like(idx)
    n=opt.simplify(result,idx,pos*np.asarray(scale,'f'),target_index_count=goal*3,
                   target_error=error,options=opt.SIMPLIFY_SPARSE)
    return result[:n]


def _lock(panel,row,goal):
    # The authored locks in locks.py are tube grids with 6, 8 or 10 sides.
    # Resample the lit side along its own curve instead of collapsing the
    # root onto the tip. An altered topology falls back to meshoptimizer.
    pos=row['POSITION']
    for width in (10,8,6):
        count,rem=divmod(len(panel)+2,2*width)
        if rem or count<4:continue
        grid=panel[:2*width*(count-1)].reshape(count-1,width,2,3)
        if not np.array_equal(pos[grid[:-1,:,0,1]],pos[grid[1:,:,0,0]]):continue
        tips,freq=np.unique(panel[-width:],return_counts=True)
        if freq.max()!=width:continue
        cross=3 if goal>=38 else 2
        steps=max(2,round((goal/cross+1)/2))
        cols=np.rint(np.linspace(0,width-3,cross+1)).astype(int)
        pick=np.rint(np.arange(steps)*count/steps).astype(int).clip(0,count-2)
        grid=grid[pick]
        band=grid[:,cols,0,0].copy()
        band[:,-1]=grid[:,width-4,1,2]
        rows=np.stack((band[:-1,:-1],band[1:,:-1],band[1:,1:],band[:-1,1:]),2)
        tip=np.full(cross,tips[freq.argmax()],'u4')
        return np.concatenate((rows[:,:,[0,1,2,0,2,3]].ravel(),
                               np.column_stack((band[-1,:-1],tip,band[-1,1:])).ravel()))
    return _shell(panel,row,goal,(1,.75,1),error=.27)


def _tail(faces,row,far):
    # Use one continuous low-poly core, sampled from the radial envelope of
    # the actual locks. Outer curls keep the colour, rig and hooked ends of
    # their source. Sampling separates neighbouring locks at the lower bend.
    p=row['POSITION']
    group=_islands(p,faces)
    keys=np.argsort(-np.bincount(group))
    curls=[_lock(faces[group==k],row,22 if far else 30) for k in keys[:2 if far else 10]]
    width,depth=(5,8) if far else (7,12)
    y=p[:,1]
    levels=y.min()+np.ptp(y)*(.494-.483*np.cos(np.pi*(np.arange(depth)+.4)/(depth-.1)))
    phase=np.arange(width)*np.pi*2/width
    axes=np.stack((np.cos(phase),np.sin(phase)),1)
    source=[]
    points=[]
    for height in levels:
        choice=np.flatnonzero(np.abs(y-height)<.032)
        if not len(choice):return np.concatenate(curls)
        cloud=p[choice][:,[0,2]]
        center=(cloud.min(0)+cloud.max(0))*.5
        radius=np.maximum(np.ptp(cloud,axis=0)*.5,.001)
        score=((cloud-center)/radius)@axes.T
        score-=np.abs(y[choice,None]-height)*3
        nearest=choice[score.argmax(0)]
        shrink=np.clip(((height-y.min())/np.ptp(y)-.03)*5,.32,1.)
        outline=center+radius*axes*shrink*(.58 if not far else .69)
        source.extend(nearest)
        points.extend(np.column_stack((outline[:,0],np.full(width,height),outline[:,1])))
    # Follow the curled point closest to the face at the bottom of the arc.
    low=np.flatnonzero(y<levels[0])
    source.extend((low[p[low,2].argmax()],y.argmax()))
    points.extend(p[source[-2:]])
    # The new samples are private to this LOD. Never alter source data.
    offset=len(p)
    for k in FIELDS:row[k]=np.concatenate((row[k],row[k][source]))
    row['POSITION'][offset:]=points
    rings=np.arange(offset,offset+width*depth,dtype='u4').reshape(depth,width)
    following=np.roll(rings,-1,axis=1)
    strip=np.stack((rings[:-1],rings[1:],following[1:],following[:-1]),2)
    low=np.full(width,rings[-1,-1]+1,'u4')
    caps=np.stack((low,rings[0],following[0],low+1,following[-1],rings[-1]),1)
    core=np.concatenate((strip[:,:,[0,1,2,0,2,3]].ravel(),caps.ravel())).reshape(-1,3)
    a,b,c=row['POSITION'][core].transpose(1,0,2)
    normal=np.zeros((len(source),3),'f')
    np.add.at(normal,core.ravel()-offset,np.repeat(np.cross(b-a,c-a),3,axis=0))
    row['NORMAL'][offset:]=normal/np.maximum(np.linalg.norm(normal,axis=1,keepdims=True),1e-8)
    return np.concatenate([core.ravel(),*curls])


def _hem(faces,pos):
    # The authored skirt has 23 horizontal fabric bands, 16 pleats each.
    # Match the same ring on both sides of a hard colour edge. At L3 read
    # the two small stripes as one continuous ribbon across the silhouette.
    _,weld=np.unique(pos.view('V12'),return_inverse=True)
    bands=faces.reshape(23,224,3)
    phase=np.arange(16)*np.pi/8
    def edge(k,inside):
        a=bands[k-1].ravel()
        b=bands[k].ravel()
        _,left,right=np.intersect1d(weld.ravel()[a],weld.ravel()[b],return_indices=True)
        ids=a[left] if inside else b[right]
        angle=np.arctan2(pos[ids,0],pos[ids,2]+.01)
        return ids[np.cos(angle[:,None]-phase).argmax(0)]
    strips=[]
    for a,b in ((6,9),(9,10),(10,22)):
        low,high=edge(a,False),edge(b,True)
        joined=np.stack((low,high,np.roll(high,-1),np.roll(low,-1)),1)
        strips.append(joined[:,[0,1,2,0,2,3]].ravel())
    return np.concatenate(strips)


def _finalize(tri,row):
    # Signed areas must agree with the normals that the *runtime* uses.
    # Index collapses across folded edges can leave a degenerate triangle
    # or a reversed normal after position/normal quantization.
    if not len(tri):return tri
    faces=tri.reshape(-1,3).copy()
    p=np.rint(row['POSITION']*STEP).astype('i8')
    normal=np.rint(np.clip(row['NORMAL'],-1,1)*127).astype('i8')
    a,b,c=p[faces].transpose(1,0,2)
    cross=np.cross(b-a,c-a)
    dot=(cross*normal[faces].sum(1)).sum(1)
    reverse=dot<0
    faces[reverse]=faces[reverse][:,[0,2,1]]
    faces=faces[dot!=0]
    _,keep=np.unique(np.sort(faces,axis=1),axis=0,return_index=True)
    return faces[np.sort(keep)].ravel()


def _silhouette(indices,row,tier,tag,goal):
    return _finalize(_surface(indices,row,tier,tag,goal),row)


def _surface(indices,row,tier,tag,goal):
    faces=indices.reshape(-1,3)
    pos=row['POSITION']
    paint=int(row['paint'][0,0])
    far=tier==3
    if 'alumna' in tag:
        from alumna_lod import silhouette
        detail=silhouette(faces,row,tag,tier,_islands,_shell,_lock)
        if detail is not None:return detail
    if 'bride' in tag:
        from camellia_lod import silhouette
        detail=silhouette(faces,row,tag,tier,_islands,_shell,_lock)
        if detail is not None:return detail
    if 'zhixia' in tag:
        from zhixia_lod import silhouette
        detail=silhouette(faces,row,tag,tier,_islands,_shell,_lock)
        if detail is not None:return detail
    if 'yuning' in tag:
        from yuning_lod import silhouette
        detail=silhouette(faces,row,tag,tier,_islands,_shell,_lock)
        if detail is not None:return detail
    if 'shoe' in tag or 'oxford' in tag and 'service' in tag:
        # Every lasted shoe has a full-length outsole and a continuous vamp.
        # Keep both feet and spend no distant geometry on lining or shoelaces.
        group=_islands(pos,faces)
        depth=np.ptp(pos[:,2])
        kept=[]
        for part in np.unique(group):
            panel=faces[group==part]
            extent=np.ptp(pos[panel.ravel()],0)
            if extent[2]<.80*depth:continue
            sole=extent[1]<np.ptp(pos[:,1])*.45
            target=round(goal*(.19 if sole else .31))
            kept.append(_shell(panel,row,target,(1,1.6,.72),error=.3))
        if len(kept)==4:return np.concatenate(kept)
    if paint==2:
        # Preserve the textured front of the eye. The back is always hidden.
        stare=row['NORMAL'][faces].mean(1)[:,2]
        return _shell(faces[stare>.18],row,goal,(1,1,.9),error=.24)
    if paint==3 and far:
        group=_islands(pos,faces)
        return np.concatenate([_shell(faces[group==k],row,goal//2,(1,1,1),error=.3)
                               for k in np.argsort(-np.bincount(group))[:2]])
    if 'ponytail' in tag and 'qinghe' in tag:
        return _tail(faces,row,far)
    if paint==6 and len(faces)>9000:
        # The cap and the visible fringe must survive independently. Small
        # glints on top of a strand are allowed to disappear into that lock.
        group=_islands(pos,faces)
        cap=group[0]
        size=np.bincount(group)
        cap_goal=66 if far else 124
        fringe_goal=10 if far else 24
        remaining=goal-cap_goal
        masks=[cap]
        kept=[_shell(faces[group==cap],row,cap_goal,error=.28)]
        for k in np.argsort(-size):
            if k==cap or size[k]<250:continue
            panel=faces[group==k]
            points=pos[panel.ravel()]
            if points[:,2].max()<.077 or points[:,1].min()>1.51:continue
            if remaining<fringe_goal+goal*.19:break
            kept.append(_lock(panel,row,fringe_goal))
            masks.append(k)
            remaining-=fringe_goal
        rest=faces[~np.isin(group,masks)]
        kept.append(_shell(rest,row,remaining,(1,.65,1),error=.19))
        return np.concatenate(kept)
    if 'track' in tag and 'jacket' in tag:
        # The dark, constant-colour inner shell is sewn to the opening.
        # It otherwise breaks through the front when independently decimated.
        rgb=row['COLOR_0'][:,:3]
        palette,count=np.unique(rgb,axis=0,return_counts=True)
        lining=(rgb==palette[count.argmax()]).all(1)
        faces=faces[~lining[faces].all(1)]
        trim=np.ptp(np.sqrt(rgb/65535.),axis=1)<.16
        return _shell(faces,row,goal,(1,1,.85),trim,.12)
    if 'polo' in tag:
        # Preserve the throat separately from the visible opening of the tee.
        group=_islands(pos,faces)
        order=np.argsort(-np.bincount(group))
        neck=faces[group==order[1]]
        front=faces[group==order[0]]
        center=pos[front].mean(1)
        front=front[((np.abs(center[:,0])<.079)&(center[:,2]>0))|(center[:,1]>1.282)]
        neck_goal=28 if far else 82
        return np.concatenate((_shell(neck,row,neck_goal,(1,.7,1)),
                               _shell(front,row,goal-neck_goal)))
    if 'forearms' in tag and np.ptp(pos[:,1])<.24:
        # At a distance, fingernails and bands are smaller than one pixel.
        group=_islands(pos,faces)
        hands=np.argsort(-np.bincount(group))[:2]
        return np.concatenate([_shell(faces[group==k],row,goal//2,(1,.7,1),error=.3) for k in hands])
    if 'leg' in tag and np.ptp(pos[:,1])>.36:
        left=pos[faces].mean(1)[:,0]>0
        return np.concatenate([_shell(panel,row,goal//2,(1,.6,1)) for panel in (faces[left],faces[~left])])
    if 'collars' in tag:
        # Eliminate the overlapping dark return underneath the fold.
        light=row['COLOR_0'][:,:3].mean(1)>26800
        return _shell(faces[light[faces].any(1)],row,goal,(1,1.25,1),error=.19)
    if paint==7 and 'pleats' in tag:
        # Discard only the inside of the skirt, keeping both woven stripes.
        if len(faces)==23*224:
            if far:return _hem(faces,pos)
            faces=faces[5*224:22*224]
        stripe=np.mean(np.sqrt(row['COLOR_0'][:,:3]/65535.),axis=1)>.62
        if far:stripe=None
        return _shell(faces,row,goal,edge=stripe)
    if 'cap' in tag or ('sleeves' in tag and 'long' in tag) or 'tape' in tag:
        group=_islands(pos,faces)
        parts=np.argsort(-np.bincount(group))
        if 'cap' in tag and len(parts)>1:
            crown,visor=parts[:2]
            return np.concatenate((_shell(faces[group==crown],row,round(goal*.61)),
                                   _shell(faces[group==visor],row,round(goal*.19)),
                                   _shell(faces[~np.isin(group,[crown,visor])],row,round(goal*.20))))
        if 'tape' in tag:
            star=next((k for k in parts if pos[faces[group==k].ravel(),1].min()>1.14),None)
            if star is None:return _shell(faces,row,goal)
            return np.concatenate((_shell(faces[group==star],row,38),
                                   _shell(faces[group!=star],row,goal-38)))
        if len(parts)==4:
            border=np.mean(np.sqrt(row['COLOR_0'][:,:3]/65535.),axis=1)>.56
            return np.concatenate([_shell(faces[group==k],row,round(goal*share),edge=border,error=.3)
                                   for k,share in zip(parts,(.38,.38,.12,.12))])
    if 'trousers' in tag:
        hem=pos[:,1]<pos[:,1].min()+.013
        return _shell(faces,row,goal,(1,.85,1),edge=hem,error=.19)
    if paint==0 and set(tag).intersection(('tracksuit','jersey','sleeves','jacket','shorts','gown','suit','cap','shell')):
        # Piping, waistband and cuff return edges must not tint the entire
        # sleeve or trouser panel when the large triangles are interpolated.
        border=np.mean(np.sqrt(row['COLOR_0'][:,:3]/65535.),axis=1)>.56
        return _shell(faces,row,goal,edge=border,error=.24)
    return reduce(indices,row,goal,tier,tag)


def _target(tag,row,tier,goal):
    # L0 and L1 retain the original budgets and vertex streams.
    far=tier==3
    def target(mid,low):return low if far else mid
    if 'lids' in tag and far:return 20
    if 'shoe' in tag or 'service' in tag and 'oxford' in tag:return target(302,96)
    if 'socks' in tag:return target(138,52)
    if 'leg' in tag:
        return target(326,124) if np.ptp(row['POSITION'][:,1])>.36 else target(40,12)
    if 'trousers' in tag:return max(goal,target(520,178))
    if 'practice' in tag and 'shorts' in tag:return target(50,12)
    if 'cap' in tag:return target(320,112)
    if 'long' in tag and 'sleeves' in tag:return target(360,120)
    if 'shorts' in tag:return max(goal,target(520,128))
    if 'polo' in tag:return target(218,62)
    if 'track' in tag and 'jacket' in tag:
        # A sewn sleeve and the front opening draw from one budget.
        return target(864,180) if np.ptp(row['POSITION'][:,0])>.36 else target(684,130)
    if 'collars' in tag:return target(182,42)
    if 'tape' in tag:return target(100,0)
    if 'alumna' in tag and 'mortarboard' in tag:return target(220,88)
    if 'bride' in tag and 'sash' in tag:return target(84,60)
    if 'waistband' in tag:return target(36,0)
    if 'pleats' in tag:return target(460,96)
    if 'forearms' in tag and np.ptp(row['POSITION'][:,1])<.24:return target(164,52)
    if 'forearms' in tag:return max(goal,target(110,32))
    if 'sleeves' in tag:return max(goal,target(312,86))
    if set(tag).intersection(('tracksuit','jersey','duty')):return max(goal,target(694,191))
    if 'fringe' in tag:return target(496,200)
    if 'bow' in tag:return target(86,36)
    if 'scrunchie' in tag:return max(goal,target(72,32))
    return goal


def cut(group,pieces,tier):
    budget={'body':(0,9500,2260,528),'hair':(0,5200,864,238),'face':(0,0,0,0)}[group][tier]
    # A tiny detail need not dominate the silhouette just because it has
    # a high vertex count. Favour pieces that cover a large area on screen.
    shares=[]
    for name,idx,row in pieces:
        a,b,c=row['POSITION'][idx.reshape(-1,3)].transpose(1,0,2)
        area=np.linalg.norm(np.cross(b-a,c-a),axis=1).sum()
        shares.append((max(.00001,area)**.72)*(len(idx)**.28))
    shorts=next((row['POSITION'][:,1].min() for name,_,row in pieces if name.endswith('.Shorts')),None)
    cuff=next((row['POSITION'][:,1].max() for name,_,row in pieces if 'socks' in name),None)
    kept=[];indices=[];nv=0
    for (name,tri,row),area in zip(pieces,shares):
        if tier:
            goal=SIZES[name][tier-1] if group=='face' else round(budget*area/sum(shares))
            # Slender accessories get very little projected area, even when
            # losing one changes the character's silhouette or collar line.
            tag=name.lower().replace('.',' ').split()
            if tier>=2:
                goal=_target(tag,row,tier,goal)
                if 'ponytail' in tag:row=dict(row)
                if name=='Eye' and tier==3:
                    p=row['POSITION'].copy()
                    p[:,2]+=.0019
                    row=dict(row,POSITION=p)
                if name=='Head':
                    p=row['POSITION'].copy()
                    y=p[:,1]
                    height=max(np.ptp(y),1e-6)
                    t=np.clip(((p[:,1]-y.min())/height-.48)/.26,0,1)
                    p-=row['NORMAL']*(t*t*(3.-2.*t)*height*(.035 if tier==2 else .11))[:,None]
                    row=dict(row,POSITION=p)
                if 'trousers' in tag:
                    p=row['POSITION'].copy()
                    low=p[:,1].min()
                    p[p[:,1]<low+.034,1]=low+.006
                    row=dict(row,POSITION=p)
                if shorts is not None and 'leg' in tag:
                    p=row['POSITION'].copy()
                    w=np.clip((p[:,1]-shorts+.005)/.044,0.,1.)
                    axis=np.abs(p[w>0,0]).mean()*np.sign(p[:,0]) if w.any() else p[:,0]
                    p[:,0]+=(axis-p[:,0])*w*.38
                    p[:,2]*=1-w*.38
                    row=dict(row,POSITION=p)
                if cuff is not None and 'leg' in tag:
                    p=row['POSITION'].copy()
                    t=np.clip((cuff+.012-p[:,1])/.035,0.,1.)
                    p[:,[0,2]]-=row['NORMAL'][:,[0,2]]*t[:,None]*(.004 if tier==2 else .007)
                    row=dict(row,POSITION=p)
                if group=='body' and goal<9:continue
            if goal<4:continue
            cut_lining='yuning' in tag and any(k in tag for k in ('voile','petal','bracelet'))
            if 'bride' in tag and 'fringe' in tag and tier>=2:
                row=dict(row)
            if 'bride' in tag and set(tag).intersection(('train','sweetheart','scallop','sash','bracelet','leg')):
                cut_lining=True
            if 'alumna' in tag and set(tag).intersection(('gown','stole','sleeves','leg','mortarboard')):
                cut_lining=True
            tri=(_silhouette(tri,row,tier,tag,goal) if tier>=2 or cut_lining
                 else _finalize(reduce(tri,row,goal,tier,tag),row))
        if not len(tri):continue
        v=np.empty_like(tri)
        opt.optimize_vertex_cache(v,tri,vertex_count=len(row['POSITION']))
        remap=np.empty(len(row['POSITION']),'u4')
        n=opt.optimize_vertex_fetch_remap(remap,v,vertex_count=len(remap))
        which=np.flatnonzero(remap<n)
        order=np.empty(n,'i4');order[remap[which]]=which
        indices.append(remap[v]+nv)
        nv+=n
        item={k:row[k][order] for k in FIELDS}
        kept.append(item)
    ids=np.concatenate(indices).astype('<u4')
    assert ids.max()<nv and len(ids)%3==0
    a={k:np.concatenate([entry[k] for entry in kept]) for k in FIELDS}
    # In the encoded 24 byte record: 3 x int16, normalized normal, paint ID,
    # RGB, 2 x normalized UV16, 4 bone IDs and the first three weights.
    packed=np.zeros((nv,24),'u1')
    assert np.abs(a['POSITION']).max()<1.995
    packed[:,:6]=np.rint(a['POSITION']*STEP).astype('<i2').view('u1')
    packed[:,6:9]=np.rint(np.clip(a['NORMAL'],-1,1)*127).astype('i1').view('u1')
    packed[:,9]=a['paint'].ravel()
    srgb=np.sqrt(a['COLOR_0'][:,:3]/65535.)
    packed[:,10:13]=np.rint(srgb*255).astype('u1')
    # The fourth weight is 255 minus the sum of the first three.
    packed[:,13:17]=a['TEXCOORD_0'].astype('<u2').view('u1')
    packed[:,17:21]=a['JOINTS_0']
    packed[:,21:24]=a['WEIGHTS_0'][:,:3]
    return packed,ids


class Archive:
    def __init__(self):
        self.data=bytearray()
        self.vertices=[]
        self.pieces={}
        self.names=None
        self.figures={}
        self.textures={}
        self.sources={}
        self.cards={}
        self.memo={}

    def add(self,blob):
        ref=(len(self.data),len(blob))
        self.data.extend(blob)
        return ref

    def build(self,folder,keys):
        for key in keys:
            base=origin(key);src=folder/base
            names,points,top,chunks,atlas=read(folder/key/(key+'.glb'),with_atlas=True)
            fit_neck(chunks,names,atlas)
            # Keep a common archive palette. Older skins only animate their
            # own prefix, without allocating extra joints per pedestrian.
            joint_count=len(names)
            if joint_count==29:
                points=np.vstack([points,points[[names.index('UpperL'),names.index('UpperR')]]])
                names=names+['YokeL','YokeR']
            if joint_count<32:
                points=np.vstack([points,points[names.index('Skull')]])
                names=names+['CapTop']
            # The last slot is outfit-specific. A pleated sports skirt
            # needs a waist pivot, not an invisible graduation cap.
            parent={'CapTop':'Skull','Waist':'Torso'}[names[-1]]
            assert np.allclose(points[-1],points[names.index(parent)])
            if self.names is None:self.names=names[:-1]+['CapTop']
            assert names[:-1]==self.names[:-1]
            # An event outfit may have a different iris or blush chart
            # to the student it was derived from. Use the actual embedded
            # map, sharing it only where the pixels came from the same file.
            texture=base
            if key!=base and atlas!=self.sources.get(base):
                texture=key
            if texture not in self.textures:
                self.sources[texture]=atlas
                self.textures[texture]=self.add(webp(io.BytesIO(atlas),True))
            if base not in self.cards and (src/'card.webp').is_file():self.cards[base]=self.add((src/'card.webp').read_bytes())
            # Blink about the centre plane of both seated corneas. The
            # distance from that plane to the neck pivot differs by cut.
            irises=[row['POSITION'][:,1] for name,_,row in chunks['face'] if name=='Eye']
            assert len(irises)==2
            eye=sum(float(y.min())+float(y.max()) for y in irises)*.25
            figure=dict(source=base,anchors=points.round(6).ravel().tolist(),eye=round(eye,6),
                        top=round(top,5),pieces=[])
            if texture!=base:figure['texture']=texture
            if names!=self.names:figure['joints']=names
            if joint_count<len(names):
                figure['jointCount']=joint_count
            grade=Grade(key,names,figure) if key in FIT else None
            start=len(self.data)
            counts=[0]*4
            for group,pieces in chunks.items():
                if not pieces:continue
                # Reuse one immutable head, hair or outfit in multiple events.
                fingerprint=tuple((name,tri.tobytes(),*(v.tobytes() for v in row.values())) for name,tri,row in pieces)
                if grade:
                    fingerprint=(FIT[key],fingerprint)
                if fingerprint in self.memo:
                    part=self.memo[fingerprint]
                else:
                    part=len(self.vertices)
                    self.memo[fingerprint]=part
                    levels=[]
                    for tier in range(4):
                        packed,idx=cut(group,pieces,tier)
                        if grade:
                            grade.apply(packed,STEP)
                        if key=='yuning' and tier==1 and group=='body':
                            from yuning_lod import dress_flowers
                            offset=sum(self.vertices[p][1][0] for p in figure['pieces'])
                            figure['flowers']=dress_flowers(packed,idx,STEP,offset,_islands)
                        v=self.add(opt.encode_vertex_buffer(packed))
                        i=self.add(opt.encode_index_buffer(idx))
                        levels.append([len(packed),len(idx),*v,*i])
                    self.vertices.append(levels)
                for k,level in enumerate(self.vertices[part]):counts[k]+=level[1]//3
                figure['pieces'].append(part)
            self.figures[key]=figure
            print(key,counts,round((len(self.data)-start)/1024),'KiB',figure['pieces'],flush=True)

    def write(self,out):
        meta=dict(step=STEP,version=1,names=self.names,sections=self.vertices,
                  models=self.figures,textures=self.textures,cards=self.cards)
        head=json.dumps(meta,separators=(',',':'),allow_nan=False).encode()
        binary=struct.pack('<4sI',b'DUTC',len(head))+head+self.data
        compressed=gzip.compress(binary,compresslevel=7,mtime=0)
        out.write_bytes(compressed)
        print('Packed',len(binary),'bytes →',len(compressed),out)


if __name__=='__main__':
    folder,out,*keys=sys.argv[1:]
    archive=Archive()
    archive.build(Path(folder),keys or [*CAST,*STAFF])
    archive.write(Path(out))
