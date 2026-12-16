from pathlib import Path
from PIL import Image
import json, re, subprocess, sys, hashlib
from html.parser import HTMLParser
root=Path(sys.argv[1] if len(sys.argv)>1 else Path(__file__).resolve().parents[1]/'site')
checks=[]
def check(name,condition):
 assert condition,name
 checks.append(name); print('PASS',name)
html=(root/'index.html').read_text(); manifest=json.loads((root/'manifest.webmanifest').read_text()); status=json.loads((root/'status.json').read_text()); sw=(root/'sw.js').read_text()
check('HTML has no forms or inline scripts',not re.search(r'<form\b|<script(?![^>]*\bsrc=)',html,re.I))
check('CSP restrictive and no remote JS',"default-src 'none'" in html and "script-src 'self'" in html and not re.search(r'<script[^>]+src="https?://',html))
check('CRM link is HTTPS Apps Script exec',bool(re.search(r'href="https://script\.google\.com/macros/s/[A-Za-z0-9_-]+/exec"',html)))
check('manifest standalone root relative',manifest['display']=='standalone' and manifest['scope']==manifest['start_url']=='./')
for i in manifest['icons']:
 with Image.open(root/i['src']) as im: check('icon '+i['src'],im.size==tuple(map(int,i['sizes'].split('x'))))
check('status valid, backend not falsely verified',status['schema']==1 and type(status['maintenance']) is bool and status['backendStatus']=='unverified')
check('status excluded from service worker assets',"'status.json'" not in sw and 'url.origin!==scope.origin' in sw and "req.method!=='GET'" in sw)
check('all manifest and HTML assets exist',all((root/p).exists() for p in re.findall(r'(?:src|href)="([^":#]+)"',html)))
for name in ['app.js','sw.js']:
 subprocess.run(['node','--check',str(root/name)],check=True);check(name+' syntax',True)
check('no customer data fields',not re.search(r'<input[^>]+(?:type="(?:password|email|tel|text)"|name=)',html))
check('version consistency',status['portalVersion'] in html and status['portalVersion'] in sw)
print(f'{len(checks)} PASS; 0 FAIL')
