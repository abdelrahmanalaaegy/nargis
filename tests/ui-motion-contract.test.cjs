const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const globalCss=fs.readFileSync('style.css','utf8');
const controlCss=fs.readFileSync('src/control-experiences-v2.css','utf8');
const auth=fs.readFileSync('n02.js','utf8');
test('Google sign-in is centered, prominent, and remains the existing auth action',()=>{
 assert.match(auth,/class="btn google-signin" id="google-signin"/);
 assert.match(globalCss,/#main \.auth-flow \.google-signin[\\s\\S]*?margin:10px auto 4px/);
 assert.match(globalCss,/width:min\\(100%,380px\\)/);
});
test('primary form actions are centered on public and admin surfaces',()=>{
 assert.match(globalCss,/#main form>button\\.btn\\[type="submit"\\]/);
 assert.match(controlCss,/body\\[data-app-role="control"\\] #main form>button\\.btn\\[type="submit"\\]/);
 assert.match(controlCss,/justify-content:center/);
});
test('motion has a reduced-motion path and meaningful press/overlay feedback',()=>{
 assert.match(globalCss,/@keyframes nargis-auth-arrive/);
 assert.match(globalCss,/prefers-reduced-motion:reduce/);
 assert.match(controlCss,/@keyframes nargis-control-sheet-in/);
 assert.match(controlCss,/prefers-reduced-motion:reduce/);
 assert.match(controlCss,/\.btn:active:not\\(\\:disabled\\)/);
});
