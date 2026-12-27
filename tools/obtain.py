from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import requests
R=Path('campus')
def fetch(dest,url,params=None,limit=2000000,**kw):
 p=Path(dest)
 if p.exists():
  print(dest,"cache",p.stat().st_size);return True
 try:
  with requests.get(url,params=params,timeout=(6,35),stream=True,headers={"User-Agent":"DUTCampusWalk/1.0 (offline student project; one-time geometry reference)","Accept-Encoding":"gzip, deflate"},**kw) as r:
   print(dest,r.status_code,r.headers.get('content-type'),r.headers.get('content-length'),r.headers.get('content-encoding'),flush=True)
   if not r.ok or int(r.headers.get('content-length',0))>limit:return False
   data=bytearray()
   for b in r.iter_content(16384):
    data.extend(b)
    if len(data)>limit:return False
   print(dest,'read',len(data),'wire',r.raw.tell(),flush=True)
   if len(data):p.write_bytes(data);return True
 except Exception as e: print(dest, str(e)[:300])
 return False
if __name__=='__main__':
 with ThreadPoolExecutor(4) as pool:
  for job in [
   ('assets/three.min.js','https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js'),
   ('campus/names.json','https://overpass-api.de/api/interpreter',{'data':'[out:json][timeout:18];(nwr["name"="大连理工大学"](38.84,121.48,38.92,121.58);nwr["name"~"令希图书馆|伯川图书馆|大连理工大学主楼"](38.84,121.48,38.92,121.58););out center;'}),
   ('campus/dut.html','https://yx.dlut.edu.cn/info/10064/86445.htm'),
   ('campus/site.html','https://map.dlut.edu.cn/'),
  ]:pool.submit(fetch,*job)
