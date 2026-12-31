"""Render the selectable v015 portrait and its construction views from the game rig."""
from pathlib import Path
import argparse
import base64
import gzip
import sys
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'tools'))
import view


def render(destination):
    model=gzip.compress((ROOT/'assets/midolan.glb').read_bytes(),mtime=0)
    with sync_playwright() as p:
        browser=view.launch(p,'soft')
        page=browser.new_page(viewport={'width':1200,'height':800})
        page.route('http://127.0.0.1/',lambda r:r.fulfill(body='<!doctype html>',content_type='text/html'))
        page.goto('http://127.0.0.1/')
        for name in ('assets/three.min.js','assets/three-gltf.min.js','src/avatar.js','src/midolan_motion.js','src/midolan.js'):
            page.add_script_tag(path=ROOT/name)
        photos=page.evaluate("""async data=>{
            Midolan.receive('data:application/gzip;base64,'+data);
            if(!await Midolan.load())throw Error('Midolan could not load');
            const T=THREE,model=Midolan.create(),scene=new T.Scene();
            const camera=new T.OrthographicCamera(-1,1,1,-1,.01,20);
            const r=new T.WebGLRenderer({antialias:true,alpha:true});
            scene.add(model.mesh);
            const out=document.createElement('canvas'),ctx=out.getContext('2d');
            function capture(width,height,span,yaw,h,kind='png'){
                const scale=kind==='webp'?3:1;
                r.setSize(width*scale,height*scale,false);
                camera.top=span*.5;camera.bottom=-camera.top;
                camera.right=camera.top*width/height;camera.left=-camera.right;
                camera.updateProjectionMatrix();
                camera.position.set(0,h,4);
                model.mesh.rotation.y=yaw*Math.PI/180;
                r.render(scene,camera);
                out.width=width;out.height=height;
                ctx.imageSmoothingQuality='high';
                ctx.drawImage(r.domElement,0,0,width,height);
                return out.toDataURL('image/'+kind,.96).split(',')[1];
            }
            const photos={};
            for(const a of [0,-90,180,90])photos['axis'+a+'.png']=capture(900,1750,1.75,a,.845);
            photos['bust.webp']=capture(672,736,.638,-24,1.384,'webp');
            model.pose({obj:model.mesh,action:'idle'},0,0,true);
            photos['card.webp']=capture(288,336,.521,13,1.427,'webp');
            return photos;
        }""",base64.b64encode(model).decode('ascii'))
        destination.mkdir(parents=True,exist_ok=True)
        for filename,data in photos.items():
            (destination/filename).write_bytes(base64.b64decode(data))
        browser.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('destination',type=Path)
    render(parser.parse_args().destination)
