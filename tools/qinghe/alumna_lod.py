"""Resample the long gown, bell cuffs and detached board on their original seams."""
import numpy as np
from yuning_lod import bands


def facing(panel,pos,count,cols,rows):
    # Open rows preserve the two copies of a raised gold edge. The
    # opposite shoulder has the winding reversed by the Blender export.
    tiles=panel.reshape(-1,count,2,3)
    a,b=np.array(cols[:-1]),np.array(cols[1:])-1
    mirror=not np.array_equal(pos[tiles[0,0,0,1]],pos[tiles[0,1,0,0]])
    out=[]
    for start,end in zip(rows,rows[1:]):
        bottom=tiles[start,a,0,0]
        right=tiles[start,b,1,2] if mirror else tiles[start,b,0,1]
        top=tiles[end-1,b,0,2]
        left=tiles[end-1,a,0,1] if mirror else tiles[end-1,a,1,2]
        out.append(np.column_stack((bottom,right,top,bottom,top,left)).ravel())
    return np.concatenate(out)


def silhouette(faces,row,tag,tier,islands,shell,lock):
    pos=row['POSITION']
    far=tier==3
    if 'gown' in tag:
        if len(faces)!=11038:return None
        steps,rows=(
            (48,[7,10,11,12,13,15,17,18,19,20,21,22,23,24,25,26,27,28,29,30,
                 31,33,35,37,39,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,57]),
            (22,[7,10,11,13,17,19,21,24,26,28,30,33,37,40,43,46,48,50,53,57]),
            (10,[7,10,11,14,18,22,27,30,37,43,47,49,50,53,57]))[tier-1]
        return bands(faces,pos,96,steps,rows)
    if not set(tag).intersection(('stole','sleeves','leg','forearms','mortarboard','bob','fringe')):
        return None
    group=islands(pos,faces)
    parts=np.argsort(-np.bincount(group))
    def panel(i):return faces[group==parts[i]]
    if 'stole' in tag:
        if [len(panel(k)) for k in range(3)]!=[1776,1776,960]:return None
        cols,rows=(
            ([0,1,2,4,6,9,10,12],[0,*range(2,36,2),35,36,38,40,41,*range(42,74,3),74]),
            ([0,3,9,10,12],[0,8,14,20,25,30,34,36,38,40,42,46,52,57,63,70,74]),
            ([0,5,12],[0,13,21,29,34,37,39,42,52,65,74]))[tier-1]
        spans=[facing(panel(k),pos,12,cols,rows)for k in (0,1)]
        cols,rows=(
            ([0,2,5,8,9,11,12,15,18,20],[0,4,8,11,14,17,20,22,24]),
            ([0,4,8,12,16,20],[0,8,12,15,17,19,21,23,24]),
            ([0,5,10,15,20],[0,9,14,18,21,24]))[tier-1]
        spans.append(facing(panel(2),pos,20,cols,rows))
        if not far:
            for i in range(5,11):
                # Bow, blouse points and narrow swallow tails.
                x=panel(i)
                if len(x)==220:spans.append(facing(x,pos,10,[0,3,6,10],[0,3,7,9,11]))
                if len(x)==180:spans.append(facing(x,pos,9,[0,4,9],[0,3,7,10]))
                if len(x)==108:spans.append(facing(x,pos,6,[0,3,6],[0,3,7,9]))
        return np.concatenate(spans)
    if 'sleeves' in tag:
        if any(len(panel(k))!=2918 for k in (0,1)):return None
        steps,rows=(
            (20,[4,6,7,8,10,11,12,14,16,18,19,20,21,22,23,24,26,28,30,32,34,35,36]),
            (11,[4,6,7,11,12,14,16,19,21,24,27,30,33,36]),
            (6,[4,7,11,13,14,18,22,30,34,36]))[tier-1]
        return np.concatenate([bands(panel(k),pos,40,steps,rows)for k in (0,1)])
    if 'leg' in tag:
        if any(len(panel(k))!=1724 for k in (0,1)):return None
        steps,rows=((13,[0,2,5,7,9,11,13,15,17,19,21,24,26]),
                    (7,[0,4,10,11,15,18,21,26]),(5,[0,10,11,16,21,26]))[tier-1]
        return np.concatenate([bands(panel(k),pos,32,steps,rows)for k in (0,1)])
    if 'mortarboard' in tag:
        # Keep the square, cap band, gold cord and tassel as distinct
        # islands, all on CapTop even after reducing the airborne copy.
        if [len(panel(k)) for k in range(5)]!=[720,312,192,128,96]:return None
        steps,rows=((21,[0,1,2,3,4,5,7,9]),(13,[0,2,3,5,9]),(8,[0,2,3,5,9]))[tier-1]
        result=[bands(panel(0),pos,36,steps,rows)]
        # Each short gold string connects at the top stud and reaches
        # the tassel's knot. Preserve this path at every viewing distance.
        result.append(bands(panel(1),pos,6,3,[0,9,15,18,21,25]))
        result.append(bands(panel(2),pos,12,4 if far else 6,[0,2,5,7]))
        result.append(shell(panel(3),row,(96,52,24)[tier-1],error=.32))
        if tier==1:result.append(shell(panel(4),row,28,error=.25))
        fibres=faces[np.isin(group,parts[5:])]
        result.append(shell(fibres,row,(98,42,21)[tier-1],error=.36))
        return np.concatenate(result)
    if 'bob' in tag:
        # One continuous surface follows the outer crests of the rear
        # waves. Collapsing each lock independently can open gaps at the
        # jaw and produce a saw-toothed silhouette on the back of the bob.
        locks=[]
        tips=[]
        for k in parts:
            x=faces[group==k]
            if len(x)==498:
                outer=x[:480].reshape(24,10,2,3)[:,3,0,0]
                point=pos[outer[14]]
                locks.append((np.arctan2(point[0],point[2])%(2.*np.pi),outer))
            elif len(x)>275 and pos[x.ravel(),2].max()>.04:
                if not far or len(x)==334:tips.append(lock(x,row,12 if far else 17))
        if len(locks)!=17:return None
        rows=[1,7,12,17,21,23] if far else [1,4,7,9,12,15,17,19,21,22,23]
        grid=np.stack([a[rows]for _,a in sorted(locks)])
        if far:grid=grid[::2]
        tiles=np.stack((grid[:-1,:-1],grid[1:,:-1],grid[1:,1:],grid[:-1,1:]),2)
        return np.concatenate((tiles[:,:,[0,1,2,0,2,3]].ravel(),*tips))
    if 'fringe' in tag:
        keep=[shell(panel(0),row,88 if far else 154,error=.27)]
        for i in range(1,len(parts)):
            x=panel(i)
            if len(x)<305:continue
            if far and len(x)<360:continue
            keep.append(lock(x,row,11 if far else 23))
        return np.concatenate(keep)
    if 'forearms' in tag:
        return np.concatenate([shell(panel(k),row,35 if far else 86,(1,.72,1),error=.3)
                               for k in (0,1)])
