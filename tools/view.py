from playwright.sync_api import sync_playwright
from pathlib import Path
import sys,json,time,os,traceback,shutil
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from threading import Thread
from urllib.parse import urlparse,unquote
def local_preview(path):
 data=Path(path).read_bytes()
 class Preview(BaseHTTPRequestHandler):
  def log_message(self,*args):pass
  def do_GET(self):
   if urlparse(self.path).path!='/':self.send_error(404);return
   self.send_response(200)
   self.send_header("Content-Type","text/html; charset=utf-8")
   self.send_header("Content-Length",str(len(data)))
   self.end_headers()
   self.wfile.write(data)
 s=ThreadingHTTPServer(('127.0.0.1',0),Preview)
 Thread(target=s.serve_forever,daemon=True).start()
 return s, 'http://127.0.0.1:%d/'%s.server_port
root=Path(__file__).resolve().parent.parent
out=root/'review'
def launch(p,device='high',headed=False):
 args=['--no-first-run','--disable-component-update','--disable-background-networking','--disable-default-apps','--no-default-browser-check','--no-proxy-server','--disable-sync','--disable-extensions','--enable-webgl','--ignore-gpu-blocklist','--window-position=-3000,-3000']
 if device=='high':args+=['--enable-gpu','--use-angle=d3d11','--force_high_performance_gpu','--disable-software-rasterizer']
 if device=='cpu':args+=['--disable-gpu']
 if device=='soft':args+=['--use-angle=swiftshader','--enable-unsafe-swiftshader']
 if sys.platform.startswith('linux'):
  args=[a for a in args if not ('d3d11' in a or 'disable-software-rasterizer' in a)]
  args+=['--disable-dev-shm-usage']
  if device=='high':args+=['--use-angle=swiftshader','--enable-unsafe-swiftshader']
  return p.chromium.launch(executable_path=shutil.which('chromium'),headless=not headed,args=args)
 if Path(p.chromium.executable_path).is_file():
  return p.chromium.launch(headless=not headed,args=args)
 return p.chromium.launch(channel="chrome",headless=not headed,args=args)
def newpage(b,w=1080,h=660,mode='inspect',url=None):
 page=b.new_page(viewport={'width':w,'height':h},accept_downloads=True)
 logs=[]
 page.on('console',lambda m:print(m.type,m.text[:2000],flush=True) if (m.type!='debug' and len(logs)<25 and not logs.append(m.type)) else None)
 page.on('pageerror',lambda m:print('EXCEPTION',str(m)[:1100],str(m.stack)[:800],flush=True))
 page.on('requestfailed',lambda r:print('failed',r.url[:90],r.failure))
 page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(('file:', 'data:','http://127.0.0.1:','http://localhost:','blob:')) else r.abort())
 path=(out/'inspect.html') if mode=='inspect' else root/'云游大工'/'云游大工.html'
 url=url or path.as_uri()
 if url.startswith('file://') and sys.platform.startswith('linux'):
  server,url=local_preview(unquote(urlparse(url).path))
  page.on('close',lambda *args:server.shutdown())
 page.goto(url,wait_until='load',timeout=95000)
 gpu=page.evaluate("""()=>{let c=document.querySelector('#view'),g=c?.getContext('webgl2');if(!g)return 'webgl2 null';const info=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(info?info.UNMASKED_RENDERER_WEBGL:g.RENDERER)}""")
 print('GPU',gpu,flush=True)
 return page
def check(names,device='high'):
 with sync_playwright() as p:
  b=launch(p,device)
  pg=newpage(b,int(os.getenv('W',1120)),int(os.getenv('H',680)))
  pg.wait_for_function("window.ready || window.error",timeout=155000)
  if pg.evaluate('window.error'):raise Exception(pg.evaluate("window.error"))
  for spec in names:
   arg=spec.split(':')
   key=arg.pop(0)
   par=[json.loads(key) if key.startswith('[') else key]+list(map(int,arg))
   t=time.time()
   print(spec,pg.evaluate("a=>window.check.inspect(...a)",par),flush=True)
   name=spec.replace(':','_').replace(',','_')
   pg.screenshot(path=out/(name+'.jpg'),type='jpeg',quality=92,timeout=60000)
   print(round(time.time()-t,3),'sec',flush=True)
  b.close()
if __name__=='__main__':check(sys.argv[1:] or ['main'],os.getenv('DEVICE','high'))
