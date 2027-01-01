"""Use the Atelier latitudes and its continuous 3D eye sockets in Blender.

The drawing, eyelash curves and seated eyeballs all refer to master.M.
Only the front portion of the face uses the orthographic complexion UVs.
"""
import os, sys
from pathlib import Path
import numpy as np
import lowpoly as lp
from face import piece

root=Path(os.environ['ATELIER_HOME'])
sys.path.extend([str(root/k/'scripts/atelier') for k in ('anime-character-drawing','lowpoly-character')])
import master, orbits

M=master.M


def shell():
    shape=orbits.head()
    white={'skin':'#FFFFFF','white':'#FFFCFA'}
    ob=piece(shape.build(white,angle=149),atlas=True)
    mesh=ob.data
    uv=mesh.uv_layers[0].data
    for p in mesh.polygons:
        socket=mesh.materials[p.material_index].name=='white'
        back=p.center.y>-.004
        for j in p.loop_indices:
            x,y,z=mesh.vertices[mesh.loops[j].vertex_index].co/lp.SCALE
            if socket:
                uv[j].uv=.5,.975
            elif back:
                uv[j].uv=(.385,.42)
            else:
                v=.5+(z-718)*5.4/1024
                uv[j].uv=((256+x*3.34)/1024,min(1,max(0,v)))
    return ob


def anterior(x,z):
    y=M.eye_y+(M.sheet_eye_z-z)/M.k
    return float(M.sheet_origin_y-master.complexion(x/M.k,y)*M.k)
