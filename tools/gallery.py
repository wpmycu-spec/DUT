from obtain import *
from bs4 import BeautifulSoup
from urllib.parse import urljoin
import sys,json,re
def urls(u,label):
 dst=R/(label+'.html')
 if not fetch(dst,u,limit=610000):return []
 h=BeautifulSoup(dst.read_bytes(),'html.parser',from_encoding='utf8')
 v=h.select_one('.v_news_content, #vsb_content, #vsb_content_2,.trs_editor_view,.TRS_Editor,.article, .news-content, #content') or h
 links=[]
 for i,a in enumerate(v.select('img')):
  src=a.get('data-src') or a.get('data-original') or a.get('src') or ''
  if not src or src.startswith('data:'):continue
  u2=urljoin(u,src)
  desc=''
  for seg in a.find_all_previous(string=lambda s:len(s.strip())>2,limit=2):desc+=seg.strip()[-28:]+' '
  print(label,len(links),u2[-25:],a.get("width",""),desc[:54])
  links.append(u2)
 (R/(label+'.json')).write_text(json.dumps(links,ensure_ascii=False),encoding='utf8')
 return links
def obtain_pics(label,num,cap=270000):
 us=json.loads((R/(label+'.json')).read_text(encoding='utf8'))
 with ThreadPoolExecutor(2) as pool:
  for n in num:pool.submit(fetch,str(R/(label+str(n)+'.jpg')),us[n],limit=cap)
if __name__=='__main__':
 label=sys.argv[1]
 if sys.argv[2].startswith("http"):urls(sys.argv[2],label)
 else:obtain_pics(label,list(map(int,sys.argv[2].split(','))),int(sys.argv[3]) if len(sys.argv)>3 else 270000)
