from xml.etree import ElementTree as et
from collections import Counter, defaultdict
import math,sys,json
from pathlib import Path
r=et.parse("campus/campus.osm").getroot()
def tags(e):return {t.get('k'):t.get('v') for t in e.findall('tag')}
nodes={e.get("id"):(float(e.get("lon")),float(e.get("lat"))) for e in r.findall('node')}
def getws():
 for w in r.findall('way'):
  pts=[nodes[n.get('ref')] for n in w.findall('nd')]
  yield int(w.get('id')),tags(w),pts
ways=list(getws())
if __name__=='__main__':
 print(len(nodes),len(ways))
 print(Counter(t.get('building') for i,t,p in ways))
 print(Counter(t.get('highway') for i,t,p in ways))
 for i,t,p in ways:
  name=t.get("name","")
  if "主楼" in name or t.get("amenity")=="university":
   print(i, name,len(p),t.get('building:levels'),[round(f(c),7) for c in zip(*p) for f in (min,max)])
 print(" ".join(t['name'] for i,t,p in ways if 'name' in t and 'building' in t)[:1500])
