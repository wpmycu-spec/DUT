// Offline fixed-shell occlusion check. See head_occlusion.cjs for the inputs.
// Only a matched hair sample and face share a rigid head transform.
// Any uncertain direction, triangle or seam must keep its original faces.
#include <cstdio>
#include <cmath>
#include <algorithm>
#include <array>
#include <vector>
#include <unordered_map>
using namespace std;
struct V{
 double x,y,z;
 V operator+(V b)const{return{x+b.x,y+b.y,z+b.z};}
 V operator-(V b)const{return{x-b.x,y-b.y,z-b.z};}
 V operator*(double f)const{return{x*f,y*f,z*f};}
 double dot(V b)const{return x*b.x+y*b.y+z*b.z;}
 V cross(V b)const{return{y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
 double norm()const{return sqrt(dot(*this));}
 V unit()const{return (*this)*(1./norm());}
 double operator[](int i)const{return i==0?x:i==1?y:z;}
};
using F=array<V,3>;using I=array<int,3>;
// Small BVH used only for the representative rays.
struct AABB{
 double a[3]={1e9,1e9,1e9},b[3]={-1e9,-1e9,-1e9};
 void add(const F &p){ for(auto v:p)for(int j=0;j<3;j++)a[j]=min(a[j],v[j]),b[j]=max(b[j],v[j]);}
 bool any(V x,V inv)const{
   double near=0,far=1e9;
   for(int j=0;j<3;j++){double t=(a[j]-x[j])*inv[j],u=(b[j]-x[j])*inv[j];near=max(near,min(t,u));far=min(far,max(t,u));}
   return far>=near;
 }
};
struct Tri{
 F p;
 V e1,e2,n,c;
 I nbr;
 int stamp=0,ray=0,seen=0;
 // The ray runs from the surface towards the viewer. A positive
 // crossing therefore has the opposite sign to a camera ray.
 int intersect(V x,V d)const{
   V dir=d.cross(e2),t=x-p[0];double det=e1.dot(dir);if(fabs(det)<1e-17)return 0;
   double b=t.dot(dir)/det;
   if(b<0||b>1)return 0;
   V u=t.cross(e1);double c=d.dot(u)/det;
   if(c<0||c+b>1)return 0;
   if(e2.dot(u)/det<=1e-9)return 0;
   if(min({b,c,1-b-c})<1e-8)return 2; // skip a boundary sample
   return det<0?1:-1;
 }
};
struct Node {AABB box;int lo,hi,l=-1,r=-1;};
vector<Node>bvh;vector<int>ids,hits;
vector<Tri>T;
// Head units. The gap is greater than the 16-bit quantisation error.
constexpr double eps=.0011;
constexpr int depth=5,splits=6;
int task=0;
int make(int lo,int hi){
 int i=bvh.size();bvh.emplace_back();bvh[i].lo=lo;bvh[i].hi=hi;
 for(int j=lo;j<hi;j++)bvh[i].box.add(T[ids[j]].p);
 if(hi-lo>6){
  auto &box=bvh[i].box;int ax=0;
  for(int k=1;k<3;k++)if(box.b[k]-box.a[k]>box.b[ax]-box.a[ax])ax=k;
  int h=(lo+hi)/2;
  nth_element(ids.begin()+lo,ids.begin()+h,ids.begin()+hi,[ax](int i,int j){return T[i].c[ax]<T[j].c[ax];});
  bvh[i].l=make(lo,h);bvh[i].r=make(h,hi);
 }
 return i;
}
int visit=0;
void rays(int i,V x,V d,V inv){
 auto &n=bvh[i];if(!n.box.any(x,inv))return;
 if(n.l<0){
   for(int j=n.lo;j<n.hi;j++){
      int k=ids[j];auto &t=T[k];int sign=t.intersect(x,d);
      if(sign){t.stamp=task;t.ray=sign;if(sign>0)hits.push_back(k);}
   }
 }else{rays(n.l,x,d,inv);rays(n.r,x,d,inv);}
}
double low(const F &p,V n){return min(p[0].dot(n),min(p[1].dot(n),p[2].dot(n)));}
double high(const F &p,V n){return max(p[0].dot(n),max(p[1].dot(n),p[2].dot(n)));}
bool apart(const F&a,const F&b,V n){
  double m=eps*n.norm();return high(a,n)+m<low(b,n)||high(b,n)+m<low(a,n);
}
bool disjoint(const F&a,const Tri&b,V normal){
 if(apart(a,b.p,normal)||apart(a,b.p,b.n))return true;
 for(int i=0;i<3;i++)for(int j=0;j<3;j++)if(apart(a,b.p,(a[(i+1)%3]-a[i]).cross(b.p[(j+1)%3]-b.p[j])))return true;
 return false;
}
// Enclose every ray from the target triangle p with direction in
// the positive cone spanned by d. A plane is admitted only if its
// normal has nonnegative dot product with all three generators.
// Expand each half-space by the safety gap before clipping edges.
struct Beam {
 struct Clip{V n;double b;};
 Clip clips[18];int n=0;
 void add(const F &p,V a){if(a.dot(a)<1e-18)return;clips[n++]={a,low(p,a)-a.norm()*eps};}
 Beam(const F&p,V normal,const F&d,V u){
   add(p,u);
   if(low(d,normal)>=0)add(p,normal);
   for(int i=0;i<3;i++){
      V a=d[i].cross(d[(i+1)%3]);if(a.dot(u)<0)a=a*-1.;
      add(p,a);
      for(int j=0;j<3;j++){
        V c=(p[(j+1)%3]-p[j]).cross(d[i]);
        if(c.dot(u)<0)c=c*-1.;
        if(low(d,c)>=-1e-14)add(p,c);
      }
   }
 }
 bool test(V a,V b){
   double t=0,s=1;
   for(int i=0;i<n;i++){
     auto &c=clips[i];
     double x=a.dot(c.n)-c.b,y=b.dot(c.n)-c.b;
     if(x<0&&y<0)return false;
     if(x<0)t=max(t,x/(x-y));
     if(y<0)s=min(s,x/(x-y));
     if(t>s)return false;
   }
   return true;
 }
};
vector<int>pending;
// A patch of consistently oriented adjacent triangles blocks this beam
// when its signed crossing count is positive on one interior ray and
// neither a patch boundary nor an origin can cross during a perturbation.
// Flood the intersected edges and count all crossings, including exits.
// Open or ambiguously paired edges cannot contribute a certificate.
bool cert(const F &p,V normal,const F&d,int left){
 V x=(p[0]+p[1]+p[2])*(1./3.);
 V u=(d[0]+d[1]+d[2]).unit();
 ++task;hits.clear();rays(0,x,u,{1/u.x,1/u.y,1/u.z});
 if(hits.empty())return false;
 Beam beam(p,normal,d,u);
 for(int id:hits){
   ++visit;
   pending.clear();pending.push_back(id);T[id].seen=visit;int sum=0;bool ok=true;
   while(!pending.empty()&&ok){
     int i=pending.back();pending.pop_back();Tri &t=T[i];
     if(t.stamp==task&&t.ray==2){ok=false;break;}
     if(!disjoint(p,t,normal)){ok=false;break;}
     if(t.stamp==task)sum+=t.ray;
     for(int j=0;j<3;j++){
       int k=t.nbr[j];
       if(k>=0&&T[k].seen==visit)continue;
       if(!beam.test(t.p[j],t.p[(j+1)%3]))continue;
       if(k<0){ok=false;break;}
       T[k].seen=visit;pending.push_back(k);
     }
   }
   if(ok&&sum>0)return true;
 }
 // A different patch can block each narrower cone.
 if(!left)return false;
 V a=(d[0]+d[1]).unit(),b=(d[1]+d[2]).unit(),c=(d[2]+d[0]).unit();
 return cert(p,normal,{d[0],a,c},left-1)&&cert(p,normal,{d[1],b,a},left-1)&&cert(p,normal,{d[2],c,b},left-1)&&cert(p,normal,{a,b,c},left-1);
}
// Cover the full front hemisphere in four parts, expanded for the
// possible tilt of the quantised face. Bisect the longest target edge
// if different regions would need different occluding patches.
double d;
bool hidden(const F&p,V n,int budget){
 V u=(fabs(n.z)<.8?V{0,0,1}:V{1,0,0}).cross(n).unit(),v=n.cross(u);
 for(int i=0;i<4;i++){
   V a=i==0?u:i==1?v:i==2?u*-1:v*-1,b=n.cross(a);

   if(!cert(p,n,{n,(a-n*d).unit(),(b-n*d).unit()},depth)){
     if(!budget)return false;
     int j=0;for(int k=1;k<3;k++)if((p[k]-p[(k+1)%3]).norm()>(p[j]-p[(j+1)%3]).norm())j=k;
     V r=p[j],s=p[(j+1)%3],t=p[(j+2)%3],w=(r+s)*.5;
     return hidden({r,w,t},n,budget-1)&&hidden({t,w,s},n,budget-1);
   }
 }
 return true;
}
int main(){
 int nv,nt,nh;
 if(fread(&nv,4,1,stdin)!=1||fread(&nt,4,1,stdin)!=1||fread(&nh,4,1,stdin)!=1)return 1;
 if(nv<=0||nv>40000||nt<=0||nt>100000||nh<=0||nh>=nt)return 1;
 vector<V>P(nv);
 for(auto &v:P){
  float xyz[3];
  if(fread(xyz,4,3,stdin)!=3)return 1;
  v={xyz[0],xyz[1],xyz[2]};
 }
 int nvhead,neck;
 if(fread(&nvhead,4,1,stdin)!=1||fread(&neck,4,1,stdin)!=1)return 1;
 vector<I>tris(nt);
 if(fread(tris.data(),sizeof(I),nt,stdin)!=size_t(nt))return 1;
 // The underside of the neck blends towards the garment and must
 // never serve as an occluder.
 T.resize(nt);unordered_map<long,int>edges;
 for(int i=0;i<nt;i++){
  bool fixed=true;auto &t=T[i];auto &f=tris[i];
  for(int j=0;j<3;j++){
    if(f[j]<0||f[j]>=nv)return 1;
    t.p[j]=P[f[j]];
    if(f[j]>=neck&&f[j]<nvhead)fixed=false;
  }
  t.e1=t.p[1]-t.p[0];t.e2=t.p[2]-t.p[0];t.n=t.e1.cross(t.e2);t.c=(t.p[0]+t.p[1]+t.p[2])*(1./3.);
  if(fixed&&t.n.norm()>1e-10){
    ids.push_back(i);
    for(int j=0;j<3;j++){long k=f[j]*nv+f[(j+1)%3];if(edges.count(k))edges[k]=-1;else edges[k]=i;}
  }
 }
 for(int i=0;i<nt;i++)for(int j=0;j<3;j++){
   auto &f=tris[i];long k=f[(j+1)%3]*nv+f[j];T[i].nbr[j]=edges.count(k)&&edges[k]>=0&&edges[f[j]*nv+f[(j+1)%3]]>=0?edges[k]:-1;
 }
 if(ids.empty())return 1;
 make(0,ids.size());

 for(int i=0;i<nt;i++){

  if(i<nh&&*max_element(tris[i].begin(),tris[i].end())>=neck)continue;
  // Tiny or unstable facets remain in the original index buffer.
  auto &t=T[i];double quality=t.n.norm()/(t.e1.norm()+t.e2.norm());
  if(quality<.00024||!isfinite(quality))continue;
  auto q=t.p;
  for(auto &v:q){v.x=round(v.x*32767)/32767;v.y=round(v.y*32767)/32767;v.z=round(v.z*32767)/32767;}
  auto qn=(q[1]-q[0]).cross(q[2]-q[0]).unit();
  auto n=t.n.unit();
  if(qn.dot(n)<.985||!isfinite(qn.x))continue;
  d=n.cross(qn).norm()/qn.dot(n)+.014;
  if(hidden(t.p,n,splits))printf("%d\n",i);
 }
}
