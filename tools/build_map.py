"""Make local metric OSM extract + conditioned relief for the campus walk. No networking."""
from geo import *
import terrain
from PIL import Image,ImageDraw,ImageFont
import numpy as np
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
# DEM preparation is offline. The near mesh stores centimetres, the far mesh metres.
x0,z0,nx,nz,step=terrain.X0,terrain.Z0,terrain.NX,terrain.NZ,terrain.STEP
H,far=terrain.generate(buildings,[w[key][1] for key in (1381615917,1381615918)])
def pack(a):
 if not np.isfinite(a).all() or np.max(abs(a))>32767:raise ValueError('Invalid terrain range')
 return base64.b64encode(np.rint(a).astype('<i2').tobytes()).decode()
world=dict(bound=q(bound),buildings=buildings,areas=areas,roads=roads,dem=dict(x0=x0,z0=z0,nx=nx,nz=nz,step=step,h=pack(H*100),far=pack(far)),relations=relations)
text=json.dumps(world,ensure_ascii=False,separators=(',',':'))
(D/'world.json').write_text(text,encoding='utf-8')
print(len(buildings),'buildings',sum(d['c'] for d in buildings),'in campus',len(roads),'road segments',len(text),'bytes')
if '--no-plan' in sys.argv:sys.exit(0)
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




