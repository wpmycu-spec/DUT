"""Build the editable 'Xiyu' model. Run in Blender, not the system Python."""
import sys
import os
import json
from math import sin, cos, radians
from pathlib import Path
import bpy
from mathutils import Vector

ROOT=Path(os.environ['ATELIER_HOME'])
HERE=Path(__file__).resolve().parent
sys.path[:0]=[str(HERE),str(ROOT/'lowpoly-character'/'scripts')]
import lowpoly as lp
import face

def color_layers(models):
    for ob in models:
        me=ob.data
        if not me.color_attributes.get('Tint'):
            colors=me.color_attributes.new(name='Tint',type='FLOAT_COLOR',domain='CORNER')
            for p in me.polygons:
                c=me.materials[p.material_index].diffuse_color
                for j in p.loop_indices:colors.data[j].color=c
        me.calc_loop_triangles()
        print('MESH',ob.name,ob.get('part'),len(me.vertices),len(me.loop_triangles),
              sum(t.area<1e-10 for t in me.loop_triangles))

def shaders(models,dest,label='Xiyu'):
    img=bpy.data.images.load(str(dest/'Lagoon.png'))
    img.pack()
    img.filepath_raw="//Lagoon.png"
    for which in ['face','paint','other']:
        mat=bpy.data.materials.new(label+' • '+which)
        mat.use_nodes=True
        nodes=mat.node_tree.nodes
        link=mat.node_tree.links.new
        nodes.clear()
        def node(kind,x,y):
            n=nodes.new('ShaderNode'+kind);n.location=(x,y)
            return n
        def mul(a,b,x):
            m=node('MixRGB',x,0)
            m.blend_type='MULTIPLY'
            m.inputs[0].default_value=1
            link(a,m.inputs[1]);link(b,m.inputs[2])
            return m.outputs[0]
        v=node('VertexColor',-960,0)
        v.layer_name='Tint'
        c=v.outputs[0]
        if which!='other':
            tex=node('TexImage',-980,-236);tex.image=img
            c=mul(c,tex.outputs['Color'],-571)
        geo=node('NewGeometry',-960,410)
        dot=node('VectorMath',-726,410)
        dot.operation='DOT_PRODUCT'
        link(geo.outputs['Normal'],dot.inputs[0])
        dot.inputs[1].default_value=Vector((-.34,-.65,.68)).normalized()
        ramp=node('ValToRGB',-509,410)
        ramp.color_ramp.interpolation='EASE'
        levels=([(0,(.815,.732,.786)),(.095,(.933,.882,.954)),(.42,(1,1,1))]
                if which=='face' else [(0,(.656,.643,.802)),(.099,(.687,.666,.815)),
                (.16,(.905,.907,.962)),(.59,(.995,.985,.985)),(.76,(1,1,1))])
        elems=ramp.color_ramp.elements
        elems.remove(elems[1])
        for i,(a,rgb) in enumerate(levels):
            el=elems.new(a) if i else elems[0]
            el.position=a;el.color=(*rgb,1)
        link(dot.outputs['Value'],ramp.inputs[0])
        if which!='paint':c=mul(c,ramp.outputs[0],-145)
        emission=node('Emission',93,0);link(c,emission.inputs[0])
        link(emission.outputs[0],node('OutputMaterial',335,0).inputs['Surface'])
        for ob in models:
            match='face' if ob.name=='Head' else 'paint' if ob.get('paint') else 'other'
            if match==which:
                ob.data.materials.clear()
                ob.data.materials.append(mat)

def scene_camera(scene):
    lens=bpy.data.cameras.new("Portrait")
    cam=bpy.data.objects.new("Portrait",lens)
    scene.collection.objects.link(cam)
    scene.camera=cam
    cam.data.type='ORTHO'
    cam.data.lens=90
    cam.data.clip_start=.01
    scene.render.engine='BLENDER_EEVEE_NEXT'
    scene.view_settings.view_transform='Standard'
    scene.eevee.taa_render_samples=7
    scene.render.resolution_percentage=100
    scene.render.use_persistent_data=True
    scene.world=bpy.data.worlds.new('Morning')
    scene.world.color=(.64,.708,.803)
    scene.render.image_settings.file_format='PNG'
    return cam

def snap(scene,dest,name,angle=0,focus=(0,0,714),size=275,width=892,height=748):
    a=radians(angle)
    center=Vector(focus)*lp.SCALE
    scene.camera.location=center+Vector((4*sin(a),-4*cos(a),0))
    scene.camera.rotation_euler=(center-scene.camera.location).to_track_quat('-Z','Y').to_euler()
    scene.camera.data.ortho_scale=size*lp.SCALE
    scene.render.resolution_x=width
    scene.render.resolution_y=height
    if name:
        scene.render.filepath=str(dest/(name+'.png'))
        bpy.ops.render.render(write_still=True)

def build(dest,mode):
    plan=json.loads((dest/'plan.json').read_text())
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    models=face.Head(plan).build()
    if mode!='clay':
        import hair
        models+=hair.build()
    if mode not in ('head','clay'):
        import dress,limbs
        models+=dress.build()+limbs.build()
    bpy.context.view_layer.update()
    color_layers(models)
    shaders(models,dest)
    scene_camera(scene)
    if mode in ('head','clay'):
        for n,a in [('front',0),('quarter',38),('profile',90),('other',-55)]:
            snap(scene,dest,mode+'-'+n,a)
    else:
        import binding
        bones=binding.rig(scene,models,plan)
        # A portable authoring file with the atlas packed and a landscape
        # render ready to use. The pose rig stays selectable in the outliner.
        snap(scene,dest,None,20,(0,0,407),1552,1600,900)
        scene.render.filepath='//Xiyu.png'
        scene.eevee.taa_render_samples=24
        bpy.ops.object.select_all(action='DESELECT')
        for screen in bpy.data.screens:
            for area in screen.areas:
                if area.type=='VIEW_3D':
                    space=area.spaces.active
                    space.shading.type='MATERIAL'
                    space.overlay.show_overlays=False
                    space.region_3d.view_location=(0,0,.82)
                    space.region_3d.view_distance=2.48
                    space.region_3d.view_rotation=scene.camera.rotation_euler.to_quaternion()
                    space.region_3d.view_perspective='ORTHO'
        bpy.context.preferences.filepaths.save_version=0
        if mode!='fit':
            bpy.ops.wm.save_as_mainfile(filepath=str(dest/'Xiyu.blend'),compress=True,relative_remap=False)
            import exporter
            exporter.write(dest,models,plan,bones)
        if mode in ('render','fit'):
            for label,angle in [('standing',0),('side',90),('back',158)]:
                snap(scene,dest,label,angle,(0,0,407),1340,1320,880)
            snap(scene,dest,'shoulders',24,(16,0,672),499,1500,1000)

if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:]
    build(Path(args[0]),args[1])
