from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright, expect
import json, time
import os,sys
root=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[1]/'site'
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
srv=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(root)));Thread(target=srv.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{srv.server_port}/'; count=0

def check(name,cond=True):
 global count
 assert cond,name
 count+=1;print('PASS',name,flush=True)
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or ('/usr/bin/chromium' if Path('/usr/bin/chromium').exists() else None),args=['--no-sandbox','--disable-dev-shm-usage']);ctx=browser.new_context(viewport={'width':390,'height':844},reduced_motion='reduce');page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(url,wait_until='load');expect(page.locator('#hosting')).to_have_text('Respons HTTP 200 diterima');check('fresh hosting HTTP check');expect(page.locator('#backend')).to_have_text('Belum diverifikasi');check('backend not falsely marked healthy');expect(page.locator('#offlineCache')).to_have_text('Shell portal tersimpan',timeout=15000);check('service worker cache verified');
  for w,h in [(320,640),(390,844),(768,1024),(1024,768),(1440,900)]:
   page.set_viewport_size({'width':w,'height':h});check(f'no horizontal overflow {w}x{h}',page.evaluate('document.documentElement.scrollWidth<=innerWidth'));expect(page.locator('#launch')).to_be_visible()
  page.set_viewport_size({'width':390,'height':844});page.screenshot(path=str(Path(__file__).resolve().parent/'browser-live-mobile.png'),full_page=True)
  page.locator('#workList input').first.check();expect(page.locator('#workCount')).to_have_text('1/5');page.reload();expect(page.locator('#workCount')).to_have_text('1/5');check('checklist persists on reload')
  # Browser route interception requires bypassing SW only for status; SW does not handle it.
  page.route('**/status.json',lambda r:r.fulfill(json={'schema':1,'portalVersion':'1.1.0-rc.1','crmVersionReported':'2.0.0-dev.8','maintenance':True,'message':'Uji <img src=x onerror=alert(1)>','backendStatus':'unverified'}));page.locator('#refresh').click();expect(page.locator('#launch')).to_have_attribute('aria-disabled','true');check('maintenance blocks launch');check('maintenance message rendered as text',page.locator('#maintenance img').count()==0);page.unroute('**/status.json');page.locator('#refresh').click();expect(page.locator('#launch')).not_to_have_attribute('aria-disabled','true');check('maintenance clears on live status');
  page.evaluate('navigator.serviceWorker.ready');page.wait_for_function('!!navigator.serviceWorker.controller');ctx.set_offline(True);page.reload(wait_until='load');expect(page.locator('#network')).to_have_text('Offline');expect(page.locator('#launch')).to_have_attribute('aria-disabled','true');check('offline reload from shell');expect(page.locator('#workCount')).to_have_text('1/5');page.locator('#workList input').nth(1).check();expect(page.locator('#workCount')).to_have_text('2/5');check('offline checklist works');expect(page.locator('#hosting')).to_have_text('Tidak tersedia offline');check('offline status not served from cache');ctx.set_offline(False);expect(page.locator('#hosting')).to_have_text('Respons HTTP 200 diterima');expect(page.locator('#launch')).not_to_have_attribute('aria-disabled','true');check('online recovery');page.locator('#resetWork').click();expect(page.locator('#workCount')).to_have_text('0/5');check('reset works');check('no JavaScript errors',not errors);browser.close()
 print(f'{count} PASS; 0 FAIL')
finally:srv.shutdown()
