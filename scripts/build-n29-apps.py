#!/usr/bin/env python3
"""Build three isolated development entry points; never deploy or touch production."""
import argparse, json, runpy
from pathlib import Path
HERE=Path(__file__).resolve().parent
base=runpy.run_path(str(HERE/'build-n26-integration.py'))
def build(root,out):
    base['build'](root,out)
    role_js=(HERE/'n29-roles.js').read_text(encoding='utf-8')
    (out/'n29-roles.js').write_text(role_js,encoding='utf-8')
    html=(out/'index.html').read_text(encoding='utf-8')
    html=base['once'](html,'<script src="video-ui05.js" defer>','<script src="n29-roles.js" defer></script><script src="video-ui05.js" defer>')
    for role,name,page,manifest,start in [('resident','النرجس','index.html','manifest.webmanifest','home'),('business','النرجس أعمال','business.html','business.webmanifest','mine'),('control','النرجس إدارة','control.html','control.webmanifest','admin-center')]:
        s=base['once'](html,'<body>','<body data-app-role="'+role+'">')
        s=base['once'](s,'<title>النرجس | قريب منك، كل يوم</title>','<title>'+name+'</title>')
        s=base['once'](s,'href="manifest.webmanifest"','href="'+manifest+'"')
        (out/page).write_text(s,encoding='utf-8')
        data=json.loads((out/'manifest.webmanifest').read_text(encoding='utf-8'))
        data.update(name=name,short_name=name,id='./'+page,start_url='./'+page+'#'+start)
        (out/manifest).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    sw=(out/'sw.js').read_text(encoding='utf-8')
    sw=base['once'](sw,"nargis-shell-n26-integration","nargis-shell-n29-roles")
    sw=base['once'](sw,"const SHELL=['./','./index.html',","const SHELL=['./','./index.html','./business.html','./control.html','./business.webmanifest','./control.webmanifest','./n29-roles.js',")
    sw=base['once'](sw,"async function shellResponse(key,request){const c=await caches.open(CACHE);return await c.match(key)||fetch(request);}","async function shellResponse(key,request){try{const c=await caches.open(CACHE);const hit=await c.match(key);if(hit)return hit;}catch{}return fetch(request);}\nasync function navigationResponse(key,request){try{const response=await fetch(request);if(response.ok)return response;}catch{}try{const c=await caches.open(CACHE);const hit=await c.match(key);if(hit)return hit;}catch{}return new Response('<!doctype html><html lang=ar dir=rtl><meta charset=utf-8><h1>تعذر الاتصال</h1><p>تحقق من الإنترنت وأعد تحميل الصفحة.</p></html>',{status:503,headers:{'Content-Type':'text/html; charset=utf-8'}});}")
    sw=base['once'](sw,"if(req.mode==='navigate'){if(u.pathname===ROOT.pathname||u.pathname===new URL(INDEX).pathname)e.respondWith(shellResponse(INDEX,req));return;}","if(req.mode==='navigate'){const paths=['index.html','business.html','control.html'].map(p=>new URL(p,ROOT));const target=u.pathname===ROOT.pathname?new URL(INDEX):paths.find(p=>p.pathname===u.pathname);if(target)e.respondWith(navigationResponse(target.href,req));return;}")
    (out/'sw.js').write_text(sw,encoding='utf-8')
    return len([p for p in out.rglob('*') if p.is_file()])
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('source',type=Path);p.add_argument('output',type=Path);a=p.parse_args();print('Prepared',build(a.source,a.output),'files; not deployed.')
