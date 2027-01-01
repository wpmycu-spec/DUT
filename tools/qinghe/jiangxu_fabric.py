"""A small warp-faced twill swatch in the clear margin of the facial atlas."""
import numpy as np


def weave(tex):
    # The uppermost plotted face UV occupies row 128 and below.
    # Preserve the white fallback sample around (512, 25.6) and padding.
    import plan
    # Warm upper lid, cheek and the planes beside the bridge. These share
    # the same drawing coordinates as the authored face meridians.
    z,x=np.mgrid[:1024,:512]
    x=np.abs((x+.5-256.)/3.34)
    z=718.-(z+.5-512.)/5.4
    face=tex[:,:512]
    plan.tint(face,'955053',.24*plan.spot(x,z,28.,696.8,17.,4.7))
    plan.tint(face,'BD6E5B',.18*plan.spot(x,z,31.,676.,14.,6.7))
    plan.tint(face,'B0645A',.18*plan.spot(x,z,5.,679.,3.6,9.))
    plan.tint(face,'B36353',.19*plan.spot(x,z,0.,675.7,4.75,3.9))
    plan.tint(face,'C47066',.18*plan.spot(x,z,2.,659.3,10.,2.12))
    plan.tint(face,'FFE4D8',.32*plan.spot(x,z,3.,693.,6.,8.))
    swatch(tex)


def swatch(tex):
    h,w=114,464
    y,x=np.mgrid[:h,:w]
    rng=np.random.default_rng(14873)
    yarn=rng.normal(size=(h,w))
    noise=.50*yarn+.36*np.roll(yarn,1,1)+.24*np.roll(yarn,2,1)
    grain=.52*np.sin(x*1.18+y*1.94)+.45*np.cos(y*2.81+x*.13)
    fade=.31*np.sin(.34*y+.51*np.cos(x*.04))+.26*np.cos(x*.61-y*.73)
    warp=np.clip(np.round((226+15*noise+8*grain+6*fade)/4)*4,160,255)
    tex[:h,:w]=warp[:,:,None]


def bind(ob,points,summer=False):
    # Continuous rise and outseam phase. Mirrored panels use different
    # portions of the weave. UV interpolants remain inside the free strip
    # even on a heavily simplified low-detail triangle.
    mesh=ob.data
    x,y,z=points.T
    uv=np.empty((len(x),2),'f')
    uv[:,0]=(13.+.919*y+(17.+.142*z)*(x>0))/1024.
    # Unroll both half-cylinders from their outseams. Opposing angular
    # coordinates converge at the inseam with no wraparound triangles.
    arc=np.abs(np.arctan2(z,abs(x)-39.))
    flat=56.+.943*(39.-abs(x))+.089*z
    t=np.clip((y-327.)/55.,0.,1.)
    uv[:,1]=1.-((10.+29.7*arc)*(1-t)+t*flat)/1024.
    if summer:
        uv[:,0]=(24.+(y-385.)*2.65+(12.+.133*z)*(x<0))/1024.
        uv[:,1]=1.-(56.+.548*x+.094*z)/1024.
    assert uv[:,0].min()>0 and uv[:,0].max()<.45
    assert uv[:,1].min()>.89 and uv[:,1].max()<1.
    index=np.empty(len(mesh.loops),'i')
    mesh.loops.foreach_get('vertex_index',index)
    mesh.uv_layers[0].data.foreach_set('uv',uv[index].ravel())
    ob['paint']=True
    # The exported GLB uses one shared material. In the editable scene
    # keep the existing cloth lighting ramp and multiply the same texture.
    import bpy
    mat=mesh.materials[0].copy()
    mat.name=ob.name.split('.')[0]+' • washed denim'
    nodes=mat.node_tree.nodes
    link=mat.node_tree.links.new
    old=next(n for n in nodes if n.type=='VERTEX_COLOR')
    target=old.outputs[0].links[0].to_socket
    tex=nodes.new('ShaderNodeTexImage')
    tex.image=next(img for img in bpy.data.images if img.name.startswith('Lagoon'))
    tex.location=-1090,-260
    mult=nodes.new('ShaderNodeMixRGB')
    mult.location=-583,0
    mult.blend_type='MULTIPLY'
    mult.inputs[0].default_value=1.
    link(old.outputs[0],mult.inputs[1])
    link(tex.outputs['Color'],mult.inputs[2])
    link(mult.outputs[0],target)
    mesh.materials[0]=mat
