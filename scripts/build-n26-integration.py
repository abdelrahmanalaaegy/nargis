#!/usr/bin/env python3
"""Build only the opt-in N26 development preview; no network or deploy."""
import argparse
import shutil
from pathlib import Path

ORIGIN = 'https://preview-n26-live.nargis-dev-preview.pages.dev'
PROJECT = 'https://bgvexegmjzzwjnovikqx.supabase.co'
ASSETS = ('index.html','_headers','app.js','backend.js','demo.js','icon.svg','manifest.webmanifest','n02.js','n03.js','n04.js','n05.js','n06.js','n07.js','n09.js','n12.js','n13.js','n14.js','n15.js','n16.js','reference-ui.css','reference-ui.js','style.css','sw.js','video-ui02.css','video-ui03.css','video-ui05.css','video-ui05.js','assets/editorial-hero-640.webp','assets/editorial-hero-960.webp','assets/editorial-merchant-640.webp','assets/editorial-merchant-960.webp')

def once(text, old, new):
    if text.count(old) != 1:
        raise ValueError('unexpected source anchor: ' + old[:100])
    return text.replace(old, new, 1)

def transform(path, text):
    if path == 'backend.js':
        if "const url='" + PROJECT + "',key='sb_publishable_" not in text:
            raise ValueError('not the approved development backend')
        anchor = "async function request(path,{method='GET',body,token,prefer}={}){"
        text = once(text, anchor, anchor + "if(typeof location==='undefined'||location.origin!==" + repr(ORIGIN) + ")throw Error('افتح رابط معاينة التطوير المعتمد.');")
        start = text.index(' function confirmationURL(){')
        end = text.index('\n async function signUp', start)
        text = text[:start] + ' function confirmationURL(){return typeof location!==\'undefined\'&&location.origin===' + repr(ORIGIN) + '?' + repr(ORIGIN+'/') + ':null;}' + text[end:]
    elif path == 'demo.js':
        text = once(text,"storage.get('nargis-demo',true)===true", "storage.get('nargis-demo',false)===true")
    elif path == 'index.html':
        text = once(text,'<head>','<head><meta name="robots" content="noindex,nofollow">')
        text = once(text,'<main id="main"','<p role="note" class="muted" style="text-align:center">معاينة تطوير — ليست النسخة العامة</p><main id="main"')
        if 'preview-guard.js' in text or 'ui06-backend' in text:
            raise ValueError('demo-only preview guard present')
    elif path == '_headers':
        if 'connect-src \'self\' ' + PROJECT not in text:
            raise ValueError('development CSP missing')
        text = once(text,'/*\n','/*\n  X-Robots-Tag: noindex, nofollow\n')
    elif path == 'sw.js':
        text = once(text,"const CACHE='nargis-shell-video-lock-ui10-hd';", "const CACHE='nargis-shell-n26-integration';")
    return text

def build(root, out):
    root, out = root.resolve(), out.resolve()
    if out.exists() or root == out or out in root.parents:
        raise ValueError('output must be a new dedicated directory')
    for path in ASSETS:
        p = root / path
        if not p.is_file() or p.is_symlink() or not p.resolve().is_relative_to(root):
            raise ValueError('missing or unsafe input: ' + path)
    transformed = {p: transform(p,(root/p).read_text(encoding='utf-8')) for p in ('backend.js','demo.js','index.html','_headers','sw.js')}
    out.mkdir(parents=True)
    try:
        for p in ASSETS:
            target=out/p
            target.parent.mkdir(parents=True,exist_ok=True)
            if p in transformed:
                target.write_text(transformed[p],encoding='utf-8')
            else:
                shutil.copyfile(root/p,target)
    except BaseException:
        shutil.rmtree(out)
        raise
    return len(ASSETS)

if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source',type=Path)
    parser.add_argument('output',type=Path)
    args=parser.parse_args()
    print(f'Prepared {build(args.source,args.output)} assets for {ORIGIN}; not deployed.')
