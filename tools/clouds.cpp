// Original cumulus model for 云游大工. Only the optional asset build uses
// this offline volume. The browser samples a single stereographic sky map.
// g++ -O3 -std=c++17 -fopenmp tools/clouds.cpp -o /tmp/dut-clouds
// /tmp/dut-clouds /tmp/sky.ppm
// magick /tmp/sky.ppm -quality 92 -define webp:method=6 assets/clouds.webp
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdlib>
#include <fstream>
#include <iostream>
#include <vector>

namespace {
using std::min;
using std::max;
using byte = uint8_t;
const int n=1536, layers=108;
const float pitch=.013f, base=1.21f;
struct Cell { byte fill, noon, low; };
std::vector<Cell> vapour(n*n*layers);
Cell &at(int x,int z,int i){return vapour[(i*n+z)*n+x];}
float sat(float x){return std::clamp(x,0.f,1.f);}
byte pack(float v){return static_cast<byte>(sat(v)*255.f+.5f);}
float mix(float a,float b,float v){return a+(b-a)*v;}
float ease(float v){return v*v*(3-2*v);}
float smooth(float lo,float hi,float v){return ease(sat((v-lo)/(hi-lo)));}

// The scalar field has no image inputs. Noise is seeded by lattice index,
// not the order in which rows happen to be scheduled.
float noiseTable[128*128*128];
float hash(int x,int y,int z){return noiseTable[(((z&127)*128+(y&127))*128+(x&127))];}
float noise(float x,float z,float y=1.27f){
 int i=std::floor(x),j=std::floor(y),k=std::floor(z);
 float a=ease(x-i),b=ease(y-j),c=ease(z-k);
 auto row=[&](int m,int d){return mix(hash(i,m,d),hash(i+1,m,d),a);};
 return mix(mix(row(j,k),row(j+1,k),b),mix(row(j,k+1),row(j+1,k+1),b),c);
}
void build(unsigned seed,float cloudCover){
 for(auto &v:noiseTable){
  seed ^= seed<<13; seed ^= seed>>17; seed ^= seed<<5;
  v=(seed>>8)/16777216.f-.5f;
 }
 #pragma omp parallel for schedule(dynamic,8)
 for(int zz=0;zz<n;zz++) for(int xx=0;xx<n;xx++){
  float x=(xx-n*.5f)*pitch,z=(zz-n*.5f)*pitch;
  // A drier, thinner layer near the coast. Widen the smaller islands
  // across the wind and vary their lifting level over larger distances.
  float a=x+.31f*noise(1.41f*x,1.8f*z,4.6f),b=z+.268f*noise(1.8f*x,1.92f*z,11.6f);
  float weather=noise(.451f*x,.631f*z,6.2f);
  float bank=.226f*weather+.392f*noise(.615f*x,.78f*z)
    +.293f*noise(1.13f*a,1.42f*b,7.26f)+.214f*noise(2.24f*a,3.13f*b,3.84f);
  float broad=bank+cloudCover;
  if(broad<-.245f)continue;
  float footprint=smooth(.318f,.475f,std::hypot(x,z)/(n*pitch));
  float rise=.068f+.057f*noise(1.82f*x,2*z,20.2f)+.052f*weather;
  float ceiling=.607f+.486f*weather+.178f*noise(.76f*a,.87f*b,12.56f);
  for(int j=0;j<layers;j++){
   float h=pitch*j-rise;
   if(h<-.054f)continue;
   float w=h/ceiling;
   float profile=.098f*std::abs(w-.142f)+.148f*w*w+
     .217f*(1-smooth(-.041f,.074f,h));
   if(broad+.239f<=profile)continue;
   // Coarse billows break into finer eddies as they rise. Under the
   // cloud base a much flatter field reads as a shaded shelf.
   float u=x+.198f*h,v=z+.072f*h;
   float whorl=noise(4.1f*u,4.34f*v,3.7f*h+7.13f);
   u+=.052f*whorl;v-=.073f*whorl;
   float grains=.176f*noise(3.51f*u,4.19f*v,3.89f*h)
     +.122f*noise(7.45f*v,7.54f*u,6.9f*h+12)
     +.091f*noise(15.64f*u,15.63f*v,14.2f*h+5)
     +.059f*noise(28.1f*v,31.55f*u,27.85f*h+29)
     +.034f*noise(51.61f*u,52.68f*v,51.63f*h+20);
   float mist=smooth(-.029f,.143f,broad+grains-profile);
   at(xx,zz,j).fill=pack(mist*(1-footprint));
  }
 }
}

// Integrate optical depth toward each light using the preceding horizontal
// slice. Soft skylight from the vertical column fills the underside.
void light(){
 const auto plane=[](){return std::vector<float>(size_t(n)*n,0);};
 auto oldA=plane(),oldB=plane(),oldH=plane(),a=plane(),b=plane(),h=plane();
 const auto above=[](const std::vector<float>& grid,float x,float z){
  int i=int(x),j=int(z),idx=j*n+i;
  if(i<0||i>=n-1||j<0||j>=n-1)return 0.f;
  return mix(mix(grid[idx],grid[idx+1],x-i),mix(grid[idx+n],grid[idx+n+1],x-i),z-j);
 };
 for(int k=layers-1;k>=0;k--){
  #pragma omp parallel for
  for(int z=0;z<n;z++) for(int x=0;x<n;x++){
   const int i=z*n+x;
   auto &v=at(x,z,k);
   float d=v.fill*(pitch/255.f);
   float t1=above(oldA,x+.6582f,z+.8734f);
   float t2=above(oldB,x-3.88f,z+1.73f);
   float t3=oldH[i];
   if(v.fill){
    float sky=std::exp(-4.5f*t3);
    float direct=std::exp(-14.5f*(t1+.5f*d));
    float sunset=std::exp(-35.f*(t2+.5f*d));
    v.noon=pack(.076f+.21f*sky+.721f*direct+.092f*k/layers);
    v.low=pack(.028f+.155f*sky+.818f*sunset+.136f*k/layers);
   }
   a[i]=t1+d;b[i]=t2+d;h[i]=t3+d;
  }
  std::swap(oldA,a);std::swap(oldB,b);std::swap(oldH,h);
 }
}

struct Pixel { byte r,g,b; };
std::vector<Pixel> trace(int size){
 std::vector<Pixel> pixels(size_t(size)*size);
 #pragma omp parallel for schedule(dynamic,4)
 for(int j=0;j<size;j++)for(int i=0;i<size;i++){
  const float u=2*(i+.5f)/size-1,v=2*(j+.5f)/size-1,rr=u*u+v*v;
  float y=(1-rr)/(1+rr),x=2*u/(1+rr),z=2*v/(1+rr);
  if(y<=.091f)continue;
  float dx=x/y,dz=z/y;
  float dt=.78f*y;
  float density=0,day=0,evening=0;
  // Sub-voxel jitter breaks up alignment of layer boundaries. The only
  // spatial integration needed at runtime is ordinary texture filtering.
  float jitter=(i*73+j*61)%181/181.f;
  for(float s=jitter*dt;s<layers-1;s+=dt){
   float depth=base/pitch+s;
   float xx=n/2+depth*dx,zz=n/2+depth*dz;
   if(xx<1||zz<1||xx>=n-1||zz>=n-1)break;
   int a=int(xx),b=int(zz),k=int(s);
   float q=xx-a,t=zz-b,h=s-k;
   const Cell *p=&at(a,b,k);
   const int plane=n*n;
   auto sample=[&](byte Cell::*component){
    auto row=[&](int i){return mix(p[i].*component,p[i+1].*component,q);};
    return mix(mix(row(0),row(n),t),mix(row(plane),row(plane+n),t),h)*(1.f/255);
   };
   float f=sample(&Cell::fill);
   if(f>.0002f){
    float amount=(1-density)*(1-std::exp(-20.f*f*(pitch*.78f)));
    day+=amount*sample(&Cell::noon);
    evening+=amount*sample(&Cell::low);
    density+=amount;
    if(density>.996f)break;
   }
  }
  // Premultiplied radiance avoids dark fringes along the top edge. Keep
  // coverage in green (highest precision in a lossy YUV representation).
  float fade=smooth(.102f,.211f,y);
  pixels[j*size+i]={pack(day*fade),pack(density*fade),pack(evening*fade)};
 }
 return pixels;
}
}
int main(int argc,char **argv){
 if(argc<2){std::cerr<<"Specify a temporary .ppm file\n";return 1;}
 int size=argc>2?std::atoi(argv[2]):1792;
 if(size<8||size>8192)return 1;
 build(argc>3?unsigned(std::atoi(argv[3])):19490415u,argc>4?std::atof(argv[4]):-.118f);
 light();auto p=trace(size);
 std::ofstream file(argv[1],std::ios::binary);
 file<<"P6\n"<<size<<" "<<size<<"\n255\n";
 static_assert(sizeof(Pixel)==3);
 file.write(reinterpret_cast<char*>(p.data()),3*p.size());
 return file?0:1;
}
