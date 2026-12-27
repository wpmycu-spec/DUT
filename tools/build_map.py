"""Make local metric OSM extract + conditioned relief for the campus walk. No networking."""
from geo import *
from relief import tx
from PIL import Image,ImageDraw,ImageFont
import scipy.ndimage as nd, numpy as np
import base64
from math import *
D=Path('assets')
def q(p):
 return [[round(x,1),round(z,1)] for x,z in p]
def domain(x,z):
 return inside(x,z,bound) or -147<x<478 and -1116<z<-770
buildings=[];roads=[];areas=[]
special={547580516,300180512,300180514,300180517,544330661,233806531,1531591149,1381605731,304475349,631277944,631277947,1383545735,544330656,277568583,544330659,1381605755,1381605740,300180522,1381605738,1381605744}
relations=[]
member_ids=set()
# Preserve the separate outer / inner ways for the custom models. A
# courtyard must never be filled by a generic building on the same site.
for relation in r.findall('relation'):
 t=tags(relation)
 if t.get('type')!='multipolygon' or 'building' not in t: continue
 rings=[]
 for m in relation.findall('member'):
  if m.get('type')!='way':continue
  key=int(m.get('ref'))
  member_ids.add(key)
  rings.append(dict(id=key,role=m.get('role'),p=w[key][1]))
 level=t.get('building:levels','')
 relations.append(dict(id=int(relation.get('id')),n=t.get('name',''),l=int(level) if level.isdecimal() else None,rings=rings))
for k,(t,p) in w.items():
 if k in member_ids:continue
 x,z=mid(p)
 n=t.get('name','').replace('修遠','修远')
 if n=='数学科学院大楼':n='数学科学学院大楼'
 if 'building' in t or k in {1381605748,1384290211}:
  if len(p)<4 or area(p)<14 or x< -1460 or x>970 or z < -1280 or z>735:continue
  b=t.get('building','yes')
  if '舍' in n or '公寓' in n or n.startswith('大工东山') or '大工院士楼' in n:b='dormitory'
  if not n and -250<x<50 and -800<z<-480:b='apartments'
  levels=int(t.get('building:levels','0') or 0)
  if b=='dormitory' and not levels:levels=6
  if b=='apartments' and not levels:levels=6
  if not levels:levels=5 if area(p)>620 else 3
  levels={'主楼':6,'主楼东侧楼':4,'主楼西侧楼':5,'工程力学楼':5,'第一教学馆':4,'第二教学馆':4,'综合教学1号楼':7,'综合教学2号楼':6,'海山楼':16,'令希图书馆':5,'数学科学学院大楼':6,'大连理工大学校史馆':4,'研究生教育大楼':9,'大连理工大学学生文化中心':5,'六角楼':4,'船池':2,'建筑艺术馆':5,'海洋工程研究所':6,'海宇楼':5,'大工食府':3,'大工商店':2,'文科综合实验楼':6,'知化楼':7}.get(n,levels)
  if '实验室' in n and area(p)<1800:levels=min(3,levels)
  if k in {219032047,219032067}:levels=2
  if '大工院士楼' in n:levels=3
  if ('知'==n[:1] and n.endswith('楼')):levels=7
  if n.startswith("大工北山") and n.endswith("舍"):levels=7
  if not domain(x,z) and not n:levels=max(levels,6+k%6)
  p=q(p)
  if p[0]==p[-1]:p.pop()
  buildings.append(dict(id=k,p=p,n=n,k=b,l=levels,custom=1 if k in special else 0,c=1 if domain(x,z) else 0))
 elif 'highway' in t and t['highway']!='construction':
  b=t['highway']
  width={'living_street':7.0,'secondary':15,'tertiary':12,'footway':2.5,'steps':3.4,'pedestrian':4.5,'service':4.6,'residential':7.5,'path':2,'unclassified':6}.get(b,6)
  if k==544369563:p=p[:3]+[[-462.4,-335],[-449.4,-303]]+p[3:]
  width={31159412:17,33126627:10,33126278:10,33126631:10,33126275:8.3,33126280:8,33126279:9,33126282:8,1108279700:8,31305886:5,544369555:6.2,1123482445:9}.get(k,width)
  # Resolve contiguous sections of the teaching and residential roads with the university plan.
  n={33126627:"汇英路",33126275:"理工路",33126282:"明德路",33126280:"西山生活区",1108279697:"尚书路",1108279698:"尚书路",33126279:"汇英路",33126631:"北辰路",33126630:"育才路",176050684:"博远路环岛",544369550:"修远路",176050692:"修远路",176050687:"敏学路",176050693:"博文路",544369554:"三秀路",1123482445:"修齐路",1451564192:"修齐路",1451564193:"修齐路"}.get(k,n)
  width={31159412:17.7,33126627:9.6,1108279698:8.3,1108279697:8.2,176050692:9.6,544369550:8.2,33126275:7.1,33126278:8,33126280:6.72,33126279:7.3,1123482445:7.1,544369556:5.4,544369563:5.8,544369564:3.5,544369566:5.2,544369567:4.4,544369561:5,544369558:5.9,176050684:9.1}.get(k,width)
  if k==33126278:
   roads.append(dict(id=331262781,p=q(p[:7]),w=6.5,n="敏行路",k=b))
   p=p[6:];n="初阳路"
  if k==544369555:
   roads.append(dict(id=5443695551,p=q(p[:4]),w=6.7,n="三秀路",k=b))
   p=p[3:];n="体育学院支路";width=4.45
  if any(-1460<xx<960 and -1290<zz<780 for xx,zz in p):
   roads.append(dict(id=k,p=q(p),w=width,n=n,k=b))
 elif ('leisure' in t or 'natural' in t or 'place' in t or 'landuse' in t or t.get('amenity')=='fountain') and domain(x,z):
  areas.append(dict(id=k,p=q(p),n=n,k=t.get('sport',t.get('natural',t.get('leisure',t.get('place',t.get('landuse','plaza')))))))
# Walk connections from entrances to the closest established roads. These links are artistic approximations.
extra=[
 (3.7,[(-128,77),(-104,78),(-93,93)]),(4,[(-119,101),(-94,103)]),(3,[(-138,34),(-92,35)]),
 (4.6,[(-48,-120),(-48,-105)]),(4,[(-109,-61),(-47,-61.5),(12,-62),(19,-65)]),
 (3.8,[(-129,-149),(-129,-123)]),(4.4,[(-103,-231),(-103,-212)]),(3.2,[(-72,-212),(-70,-259),(-62,-262)]),
 (4,[(-207,-207),(-207,-340),(-59,-340)]),(4.2,[(-119,-298),(-106,-291),(-61,-291)]),
 (3.1,[(-197,-340),(-192,-297),(-140,-295)]),(3.6,[(-194,-122),(-193,-188),(-189,-209)]),
 (4,[(-298,-455),(-302,-465),(-72,-463)]),(3.5,[(-470,-328),(-449,-347)]),

 (4.5,[(-448,-352),(-447,-300),(-488,-283),(-520,-277)]),(3,[(-391,-404),(-413,-414),(-462,-420)]),
 (4,[(-363,-203),(-407,-181),(-442,-174)]),(4,[(-403,-26),(-409,-160),(-425,-280)]),
 (4,[(-512,-20),(-511,-149),(-522,-282)]),(3.8,[(-355,-29),(-355,-165),(-411,-163),(-472,-151),(-570,-149)]),
 (3.7,[(-460,-24),(-461,-100),(-461,-171)]),(3.8,[(-583,-40),(-570,-192),(-564,-371)]),
 (4,[(-568,-296),(-518,-299)]),(3.8,[(-618,-24),(-617,117),(-580,133)]),
 (3.3,[(-428,70),(-412,151)]),(4,[(-480,74),(-482,144)]),(4,[(-575,75),(-574,133)]),
 (6,[(-872,-461),(-818,-449),(-740,-431)]),(6,[(-1024,-562),(-1017,-582),(-907,-556),(-882,-583),(-809,-562)]),
 (5,[(-1012,-570),(-1055,-380),(-986,-363),(-903,-346),(-841,-320),(-794,-303)]),
 (4,[(-882.6,-542.2),(-892.2,-498.3),(-907.1,-434.4),(-915.7,-396.6),(-935,-352),(-998,-125)]),(4,[(-749,-292),(-870,-313),(-915,-249),(-1032,-270)]),
 (4,[(-929,-354),(-1037,-381),(-1065,-235),(-1127,-75)]),
 (4,[(82,79),(103,128),(135,130)]),(3.5,[(84,-98),(82,78)]),(3.6,[(156,-34),(180,-20),(183,-11),(209,-11),(259,-13)]),
 (4.5,[(176,-128),(173,-9),(150,7)]),(3.5,[(273,-12),(269,-137)]),
 (3.5,[(98,235),(96,297),(61,322)]),(4,[(256,436),(258,406),(260,337)]),
 (4,[(403,220),(399,335),(276,337),(260,338)]),(4,[(265,184),(270,336)]),
 (3.8,[(69,-816),(70,-844),(58,-905),(44,-976),(14,-997)]),
 (4.3,[(69,-847),(161,-851),(247,-861),(249,-1044)]),(3.5,[(238,-979),(27,-948),(-72,-938)]),
 (3.6,[(241,-860),(240,-896),(387,-915)]),(4,[(243,-688),(311,-685),(347,-689),(366,-712),(379,-718)]),
 (4,[(54,-756),(52,-660),(57,-647),(89,-646),(172,-645)]),
 (4,[(253,-253),(231,-252),(180,-243),(150,-243)]),(4.5,[(157,-319),(189,-319)]),
]
for i,(a,p) in enumerate(extra):roads.append(dict(id=-i-1,p=p,w=a,n='',k='footway'))
# Reduction of surface elevations to blended landscaping. Aligned to 4 m lattice.
x0=-1500;z0=-1360;step=4;nx=641;nz=551
a=np.vstack([np.array(Image.open(f'campus/dem-3430-{n}.png'),dtype=float) for n in (1566,1567)])
a=a[:,:,0]*256+a[:,:,1]+a[:,:,2]/256-32768
u,v=tx(121.52302,38.8789,12)
def sample(X,Z):
 return nd.map_coordinates(a,[(v-1566)*256-0.5+Z*.03362,(u-3430)*256-.5+X*.03356],order=1,mode='nearest')
Z,X=np.mgrid[:nz,:nx]*step;X=X+x0;Z=Z+z0
H=nd.gaussian_filter(sample(X,Z),7)
H=(H-15)*.69
T=np.full_like(H,np.nan)
def flat(x1,z1,x2,z2,h):T[(X>=x1)&(X<=x2)&(Z>=z1)&(Z<=z2)]=h
def rot(x,z,l,d,ang,h):
 c=cos(ang);s=sin(ang)
 T[(abs((X-x)*c-(Z-z)*s)<=l/2)&(abs((X-x)*s+(Z-z)*c)<=d/2)]=h
flat(-114,-25,130,253,0)
flat(118,155,451,382,0)
flat(398,166,451,452,0)
flat(271,460,388,595,-2)
flat(-143,-37,167,173,0)
flat(-49,177,130,261,0)
flat(-42,220,48,284,0)
rot(-929,-470,151,133,1.345,15.5)
rot(-1088,-496,118,196,-.226,15.5)
rot(-1110,-389,110,47,-.208,15.5)
rot(-396,24,87,87,.04,8.8)
flat(71,-630,193,-545,11.7)
flat(184,-745,236,-686,16)
flat(-64,-610,-28,-500,10.2)
flat(-566,-635,-514,-545,10)
flat(-553,-15,-459,65,12.75)
flat(-517,-381,-462,-284,6.0)
flat(210,-851,275,-807,17)
flat(-131,-287,-68,-221,3.2)
flat(-111,-108,13,-54,1.0)
flat(-191,-195,-68,-141,1.95)
flat(-209,-457,-67,-336,4.3)
flat(-869,-409,-784,-302,13)
# Flatten narrow shore and all crossing sites. Leave room behind for the embankment.
mask=Image.new('1',(nx,nz));draw=ImageDraw.Draw(mask)
for i in (1381615917,1381615918):
 draw.polygon([((x-x0)/step,(z-z0)/step) for x,z in w[i][1]],fill=1)
T[nd.distance_transform_edt(1-np.asarray(mask,dtype=np.uint8))<=2.8]=4.65
flat(-483,-447,-436,-396,4.65)
flat(-452,-364,-411,-338,4.65)
flat(-374,-236,-335,-199,4.65)
flat(-333,-396,-310,-254,4.65)
# Xishan rises from the creek crossing to a sequence of terraces. Height differences
# were estimated from the 30 m relief, the university's stair photos and walk-throughs.
# Avoid the previous over-smoothed grade: use the street centre line and level off the landings.
def profile(x1,z1,x2,z2,keys,axis='x'):
 view=(X>=x1)&(X<=x2)&(Z>=z1)&(Z<=z2)
 T[view]=np.interp((X if axis=='x' else Z)[view],[k[0] for k in keys],[k[1] for k in keys])
hill=[(-604,16),(-570,15.6),(-552,14.4),(-524,13.05),(-508,12.8),(-458,12.65),(-426,12.45),(-403,12.0),(-373,11.65),(-351,11.0),(-332,9.52),(-312,7.0),(-288,4.61),(-267,2.9),(-245,1.41),(-229,.87),(-218,.72),(-204,.72),(-184,.54),(-142,0)]
profile(-617,-33,-126,-22,hill)
profile(-596,-26,-371,-17,hill)
flat(-556,-164,-527,-132,14.2)
flat(-625,-163,-568,-123,17.45)
flat(-559,-151,-552,-144,14.2)
flat(-546,-240,-511,-164,14.1)
flat(-621,-251,-568,-161,17.1)
flat(-610,-277,-579,-258,16.6)
flat(-569,-277,-563,-259,15.0)
flat(-552,-275,-522,-258,12.95)
flat(-421,-179,-365,-156,11.9)
flat(-356,-184,-336,-166,7.25)
flat(-486,-178,-424,-132,13.55)
flat(-413,-143,-365,-71,12.22)
flat(-442,-142,-416,-61,12.48)
flat(-460,-7,-450,53,12.73)
rot(-396,24,87,87,.04,11.82)
flat(-315,-3,-286,84,7.73)
profile(-584,71,-233,76,[(-584,14.2),(-553,12.92),(-450,12.74),(-357,11.61),(-331,9.4),(-305,7.77),(-246,4.15),(-233,3.5)])
flat(-635,127,-492,164,12.0)
flat(-628,164,-520,175,12.0)
profile(-629,175,-516,212,[(175,12),(180,11.7),(192,6.1),(200,4.1),(212,4.0)],'z')
flat(-500,70,-445,142,12.24)
flat(-274,-63,-236,-38,1.55)
flat(-233,-39,-183,-21,.72)
flat(-329,-471,-294,-422,4.65)
profile(-630,-405,-504,-398,[(-630,14.3),(-602,13.69),(-551,9.71),(-523,7.45),(-504,6.0)])
flat(-709,-463,-632,-379,14.6)
flat(-749,-454,-704,-397,14.8)
flat(-915,-461,-748,-413,15.15)
# The south entrance is viewed from the curved coastal road.
profile(-125,155,-90,184,[(155,0),(175,0),(184,-.15)],'z')
rot(-877,-941,185,100,1.345,16.4)
rot(-846,-1053,82,98,1.345,16.4)
rot(-966,-957,84,96,1.345,21.1)
rot(-960,-1055,86,88,1.345,20.2)
rot(-785,-919,90,77,1.345,15.4)
rot(-765,-1011,88,68,1.345,15.7)
rot(-890,-1115,47,66,1.345,17.1)
rot(-887,-225,65,110,1.345,16.0)
# Diffuse remaining altitude constraints to avoid hard seams around plazas.
fixed=np.isfinite(T)
H0=H.copy();H[fixed]=T[fixed]
for i in range(85):
 H=nd.gaussian_filter(H,1,mode='nearest')*.997+H0*.003;H[fixed]=T[fixed]
H=np.round(H*100).astype('<i2')
def pack(a):return base64.b64encode(a.tobytes()).decode()
# Relative height deltas for smaller file. Rendered using a single compact height field.
farZ,farX=np.mgrid[-4800:4801:60,-4800:4801:60]
far=sample(farX,farZ)
far=np.maximum(0,far-15)
far=nd.gaussian_filter(far,.7).astype('<i2')
world=dict(bound=q(bound),buildings=buildings,areas=areas,roads=roads,dem=dict(x0=x0,z0=z0,nx=nx,nz=nz,step=step,h=pack(H),far=pack(far)),relations=relations)
text=json.dumps(world,ensure_ascii=False,separators=(',',':'))
(D/'world.json').write_text(text,encoding='utf-8')
print(len(buildings),'buildings',sum(d['c'] for d in buildings),'in campus',len(roads),'road segments',len(text),'bytes')
im=Image.new('RGB',(1660,1490),'#e3e6e0');dr=ImageDraw.Draw(im);f=None
for face in ('msyh.ttc','/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc','/System/Library/Fonts/PingFang.ttc'):
 try:
  f=ImageFont.truetype(face,11);break
 except OSError:pass
if f is None:
 print('No CJK font available for optional plan.png')
 sys.exit(0)
def s(p):return [(int((x+1370)*.76),int((z+1210)*.76)) for x,z in p]
dr.polygon(s(bound),'#d2dfc9')
for d in areas:
 if d['k']=='water':dr.polygon(s(d['p']),'#92c6e3')
 elif d['k'] in ['multi','soccer','tennis','basketball']:dr.polygon(s(d['p']),'#bab193')
for d in roads:
 dr.line(s(d['p']),'white' if d['id']>0 else '#fef2ba',max(1,int(d['w']*.7)))
for d in buildings:
 p=d['p'];dr.polygon(s(p),'#b7785c' if d['custom'] else '#bfafa4' if d['c'] else '#ccc')
 if d['c'] and d['n'] and "东山" not in d['n'] and "院士" not in d['n']:dr.text(s([mid(p)])[0],d['n'].replace('大连理工大学','').replace('大工',''),fill='#332925',font=f,anchor='mm')
for d in relations:
 outer=None
 for role in ('outer','inner'):
  for ring in d['rings']:
   if ring['role']!=role:continue
   if role=='outer':outer=ring['p']
   dr.polygon(s(ring['p']),'#b7785c' if role=='outer' else '#d2dfc9')
 if outer and d['n']:dr.text(s([mid(outer)])[0],d['n'],fill='#332925',font=f,anchor='mm')
for z in range(-1100,600,100):
 for x in range(-1200,801,100):
  xx,zz=s([(x,z)])[0];dr.ellipse((xx-1,zz-1,xx+1,zz+1),'#394255')
  if z in [-1100,-500,100,500]:dr.text((xx,zz+6),str(x),'#9b5f5e',f,anchor='mm')
  if x in [-1200,-600,0,700]:dr.text((xx-6,zz),str(z),'#185f8e',f,anchor='rm')
dr.text((16,im.height-34),'© OpenStreetMap contributors · ODbL    openstreetmap.org/copyright    ·    Mapzen Terrain Tiles',font=f,fill='#2c4c53')
im.save('campus/plan.png')




