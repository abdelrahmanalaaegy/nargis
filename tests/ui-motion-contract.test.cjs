const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const globalCss=fs.readFileSync('style.css','utf8');
const controlCss=fs.readFileSync('src/control-experiences-v2.css','utf8');
const auth=fs.readFileSync('n02.js','utf8');

test('Google sign-in is centered, prominent, and remains the existing auth action',()=>{
 assert.ok(auth.includes('class="btn google-signin" id="google-signin"'));
 assert.ok(globalCss.includes('#main .auth-flow .google-signin{'));
 assert.ok(globalCss.includes('margin:10px auto 4px'));
 assert.ok(globalCss.includes('width:min(100%,380px)'));
});

test('primary form actions are centered on public and admin surfaces',()=>{
 assert.ok(globalCss.includes('#main form>button.btn[type="submit"]'));
 assert.ok(controlCss.includes('body[data-app-role="control"] #main form>button.btn[type="submit"]'));
 assert.ok(controlCss.includes('justify-content:center'));
});

test('motion has a reduced-motion path and meaningful press/overlay feedback',()=>{
 assert.ok(globalCss.includes('@keyframes nargis-auth-arrive'));
 assert.ok(globalCss.includes('prefers-reduced-motion:reduce'));
 assert.ok(controlCss.includes('@keyframes nargis-control-sheet-in'));
 assert.ok(controlCss.includes('prefers-reduced-motion:reduce'));
 assert.ok(controlCss.includes('#main .btn:active:not(:disabled)'));
});
