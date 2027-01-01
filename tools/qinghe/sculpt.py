"""Build the linked artwork and armatures inside Blender 4.3+."""
import sys,os,json
from pathlib import Path
import bpy
HERE=Path(__file__).resolve().parent
sys.path[:0]=[str(HERE),str(HERE.parent/'xiyu'),str(Path(os.environ['ATELIER_HOME'])/'lowpoly-character/scripts')]
from cast import CAST,SERVICE,origin
import model,portraits,locks,apparel


def generate(out,key,mode):
    base=origin(key)
    source=out/base
    if key=='bride' and (source/'formal'/'plan.json').is_file():
        source=source/'formal'
    if key=='alumna' and (source/'academic'/'plan.json').is_file():
        source=source/'academic'
    info=CAST[base]
    if key in SERVICE:
        source=out/key
        info=SERVICE[key]
    dest=out/key
    dest.mkdir(exist_ok=True,parents=True)
    plan=json.loads((source/'plan.json').read_text())
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    herbarium=key=='yuning' and 'standing' in plan
    athlete=key=='linyue' and 'standing' in plan
    hiker=key=='wenyu' and 'standing' in plan
    reader=key=='zhixia' and 'standing' in plan
    patrol_fit=key in ('guard','guardF') and 'standing' in plan
    bride=key=='bride' and 'standing' in plan
    academic=key=='alumna' and plan.get('standing',{}).get('key')=='alumna'
    if academic:
        import alumna as rig
        items=rig.build(plan,info,mode)
    elif bride:
        import camellia as rig
        items=rig.build(plan,info,mode)
    elif reader:
        import zhixia as rig
        items=rig.build(plan,info,mode)
    elif patrol_fit:
        import patrol,rig
        items=patrol.build(plan,info,mode)
    elif key=='chenzhou' and 'standing' in plan:
        import chenzhou_style,rig
        items=chenzhou_style.build(plan,info,mode)
    elif hiker:
        import wenyu as rig
        items=rig.build(plan,info,mode)
    elif key in ('groom','graduate') and 'standing' in plan:
        import ceremony,rig
        items=ceremony.build(key,plan,info,mode)
    elif athlete:
        import linyue as rig
        items=rig.build(plan,info,mode)
    elif herbarium:
        import yuning as rig
        items=rig.build(plan,info,mode)
    else:
        items=portraits.Portrait(plan,info).build()
        if mode!='clay':
            if key in SERVICE:
                import service
                items.extend(service.hair(key))
            elif key=='jiangxu':
                import jiangxu_style
                items.extend(jiangxu_style.hair())
            else:
                items.extend(locks.build(base))
        portraits.refine(items,info)
        if mode!='clay':
            items+=apparel.build('guard' if key=='guardF' else key,skin='#'+info.skin)
        if mode not in ('face','clay'):
            import outfit,rig
            if mode!='study':
                items+=jiangxu_style.outfit(info) if key=='jiangxu' else outfit.build(key,info)
    bpy.context.view_layer.update()
    model.color_layers(items)
    model.shaders(items,source,label=key.capitalize())
    model.scene_camera(scene)
    scene.world.color=(.919,.893,.89)
    if mode in ('face','clay'):
        if herbarium or reader or bride or patrol_fit or academic:
            rig.bind(scene,items,key,plan,info)
        else:
            for ob in items:
                if ob['part']=='eye':ob.location.z+=.018
                elif ob['part'] in ('head','tail'):
                    for v in ob.data.vertices:v.co.z+=.018
    else:
        bones=rig.bind(scene,items,key,plan,info)
        import exporter
        hero=dest/(key+'.blend')
        bpy.context.preferences.filepaths.save_version=0
        model.snap(scene,dest,None,12,(0,0,408),1552,1600,900)
        scene.render.filepath='//'+key+'-studio.png'
        for screen in bpy.data.screens:
            for area in screen.areas:
                if area.type=='VIEW_3D':
                    space=area.spaces.active
                    space.shading.type='MATERIAL'
                    space.overlay.show_overlays=False
                    space.region_3d.view_location=(0,0,.82)
                    space.region_3d.view_distance=2.42
                    space.region_3d.view_rotation=scene.camera.rotation_euler.to_quaternion()
        bpy.ops.object.select_all(action='DESELECT')
        bpy.ops.wm.save_as_mainfile(filepath=str(hero),compress=True,relative_remap=False)
        exporter.write(dest,items,plan,bones,character=key,atlas=source/'Lagoon.png')
    if mode!='export':
        scene.render.engine='CYCLES'
        scene.cycles.samples=5
        scene.cycles.use_denoising=False
        scene.cycles.max_bounces=0
        if mode in ('face','clay'):
            for a in (0,38,90):
                fitted=athlete or hiker or patrol_fit
                model.snap(scene,dest,mode+str(a),a,(0,0,764 if fitted else 713),158 if fitted else 227,720,674)
        if mode=='render':
            for a in (0,38,90,180):
                model.snap(scene,dest,'form'+str(a),a,(0,0,410),886,600,1120)


if __name__=='__main__':
    out,mode,*keys=sys.argv[sys.argv.index('--')+1:]
    for key in keys:
        generate(Path(out).resolve(),key,mode)
