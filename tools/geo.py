from survey import *
def xy(p):
 return [round((p[0]-121.52302)*86776,2),round((38.8789-p[1])*111014,2)]
def mid(pts):
 return [(min(l)+max(l))/2 for l in zip(*pts)]
def size(pts):
 return [max(l)-min(l) for l in zip(*pts)]
def inside(x,y,p):
 return sum(((a[1]>y)!=(b[1]>y)) and (x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]) for a,b in zip(p,p[1:]+p[:1]))%2==1
def area(p):
 return abs(sum(a[0]*b[1]-a[1]*b[0] for a,b in zip(p,p[1:]+p[:1]))/2)
w={i:(t,list(map(xy,p))) for i,t,p in ways}
bound=w[443031231][1]
pois=[(tags(e),xy(nodes[e.get("id")])) for e in r.findall("node") if len(e)]
def line(k,t,p):
 return '{:10d} {:5.0f} {:5.0f} {:3.0f}x{:3.0f} {:>2} {}'.format(k,*mid(p),*size(p),t.get("building:levels",''),t.get("name",""))
def details(k):
 t,p=w[k]; print(k,{i:v for i,v in t.items() if i in ('name','building:levels','building','sport','highway','leisure','layer','bridge','natural','place','amenity','landuse')});print(' '.join('%g,%g'%(round(x,1),round(z,1)) for x,z in p))
if __name__=='__main__':
 arg=sys.argv[1] if len(sys.argv)>1 else 'b'
 if arg=='b':
  print('boundary',mid(bound),size(bound),area(bound))
  for k,(t,p) in sorted(w.items(),key=lambda k: mid(k[1][1])[1]):
   if 'building' in t and (inside(*mid(p),bound) or '大工' in t.get("name","")) and not any(n in t.get("name","") for n in ('院士','东山','西山','北山','博留')):print(line(k,t,p))
 elif arg=='more':
  for k,(t,p) in w.items():
   if 'building' not in t and ('highway' not in t or "area" in t) and inside(*mid(p),bound): print(line(k,t,p),t.get('leisure',''),t.get('sport',''),t.get('natural',''),t.get('amenity',''),t.get('place',''),t.get('landuse',''))
  for t,(x,z) in pois:
   if ('name' in t or 'barrier' in t) and inside(x,z,bound):print(' %5.0f %5.0f'%(x,z), t.get("name"),t.get('barrier',''))
 elif arg=='roads':
  n=defaultdict(list)
  for k,(t,p) in w.items():
   if 'highway' in t and inside(*mid(p),bound):n[t.get("name","")].append((k,t['highway'],p))
  for nm,l in n.items():
   print(nm,len(l),set(i[1] for i in l),*[round(v) for v in mid(sum([i[2] for i in l],[]))+size(sum([i[2] for i in l],[]))])
 else:
  for a in sys.argv[1:]:
   for k,(t,p) in w.items():
    if str(k)==a or t.get('name')==a:details(k)
