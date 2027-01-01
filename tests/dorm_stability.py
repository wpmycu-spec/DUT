"""Check moving views of the real bedroom against a higher precision depth buffer."""

from light_probe import sample_lighting


PROBE = r"""
window.sampleLighting=async()=>{
 quality=2;season=0;activeScene='walk';indoor='dorm';elapsed=2;
 visualOptions.shadows=visualOptions.reflections=true;
 setLighting(0);resize();
 rooms={dorm:buildDormRoom(B)};
 const signs=warmSigns();
 await commitGeometry();
 await drawSigns(async()=>{},signs);
 await campusSight.prepare(async()=>{},assemblyBoxes);
 assemblyBoxes=undefined;
 createGlows();driftingLeaves();finished=true;
 const gl=renderer.getContext(),w=512,h=320;
 const make=type=>new T.WebGLRenderTarget(w,h,{
  colorSpace:T.SRGBColorSpace,depthTexture:new T.DepthTexture(w,h,type)
 });
 const low=make(T.UnsignedShortType),ref=make(T.UnsignedIntType);
 const a=new Uint8Array(w*h*4),b=new Uint8Array(a.length);
 const views=[
  [0,1.68,3.8,0,1.35,-3.7], [.15,1.68,-2.79,-.35,1.31,4.4],
  [0,1.66,.3,2.51,1.6,1.58], [.09,1.33,2.191,-2.39,1.22,1.171]
 ];
 function aim([x,y,z,u,v,t],step){
  gaze(6300+x+.034*step,y,z-.072*step,6300+u+.095*step,v,t,63);
 }
 function read(target,dst){
  renderer.setRenderTarget(target);
  campusSight.draw();
  const bits=gl.getParameter(gl.DEPTH_BITS);
  renderer.readRenderTargetPixels(target,0,0,w,h,dst);
  renderer.setRenderTarget(null);
  return bits;
 }
 // Comparing two depths at the *same* pose excludes legitimate changes
 // from moving past a railing or a thin book spine.
 camera.aspect=w/h;
 let pixels=0,errors=0,peak=0;
 for(const view of views)for(const step of [0,1,-1]){
  aim(view,step);prepareCampusView(1/60,{});
  const hi=read(ref,a),lo=read(low,b);
  if(hi<24||lo<16)throw Error('Missing bedroom depth attachment');
  let diff=0,bright=0;
  for(let k=0;k<a.length;k+=4){
   if(abs(a[k]-b[k])+abs(a[k+1]-b[k+1])+abs(a[k+2]-b[k+2])>36)diff++;
   if(a[k]>100)bright++;
  }
  if(bright<w*h/3||bright>=w*h)throw Error('Empty bedroom');
  errors+=diff;pixels+=w*h;peak=max(peak,diff/(w*h));
 }
 low.dispose();ref.dispose();
 const W=gl.drawingBufferWidth,H=gl.drawingBufferHeight;
 const first=new Uint8Array(W*H*4),next=new Uint8Array(first.length);
 // Shift the film gate by exactly eight pixels without moving the eye.
 // Following the same rays removes parallax and isolates shading noise.
 let unstable=0,samples=0;
 for(const view of views){
  for(const offset of [0,8]){
   camera.setViewOffset(W,H,offset,0,W,H);aim(view,0);
   actualRender(1/60,true);
   gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,offset?next:first);
  }
  for(let y=32;y<H-32;y++)for(let x=48;x<W-56;x++){
   const i=(y*W+x)*4,j=i+32;
   if(abs(first[j]+first[j+1]+first[j+2]-next[i]-next[i+1]-next[i+2])>30)unstable++;
   samples++;
  }
 }
 camera.clearViewOffset();
 if(gl.getError()||renderer.getRenderTarget())throw Error('Incomplete bedroom draw');
 return {errors,pixels,peak,unstable,samples};
};
"""


if __name__ == "__main__":
    result = sample_lighting(PROBE, width=960, height=540)
    assert result["errors"] < result["pixels"] * .0009, result
    assert result["peak"] < .0016, result
    assert result["unstable"] < result["samples"] * .0004, result
    print("PASS dorm depth precision and moving contact shadows", result)
