'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const brands=[
 ['resident','resident-logo.webp','#fff5e6'],
 ['business','business-symbol.webp','#fff4e6'],
 ['control','control-symbol.webp','#eaf7ff']
];
async function main(){
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage();
  for(const [role,file,bg] of brands){
   const src='data:image/webp;base64,'+fs.readFileSync(path.join('assets','visual-lock',file)).toString('base64');
   const result=await page.evaluate(async ({src,bg})=>{
    const im=new Image();im.src=src;await im.decode();
    const w=im.naturalWidth,h=im.naturalHeight;
    const scale=Math.min(0.72/w,0.72/h,0.78/Math.hypot(w,h));
    const rw=w*scale,rh=h*scale,images={};
    for(const size of [192,512]){
     const c=document.createElement('canvas');c.width=c.height=size;const ctx=c.getContext('2d');
     ctx.fillStyle=bg;ctx.fillRect(0,0,size,size);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
     ctx.drawImage(im,(1-rw)*size/2,(1-rh)*size/2,rw*size,rh*size);
     images[size]=c.toDataURL('image/png').split(',')[1];
    }
    return {rw,rh,images};
   },{src,bg});
   assert.ok(Math.hypot(result.rw,result.rh)<=0.8,'logo must fit maskable safe circle');
   const dest=path.join('assets','brand',role);
   for(const size of [192,512]){
    const png=Buffer.from(result.images[size],'base64');
    assert.equal(png.readUInt32BE(16),size);assert.equal(png.readUInt32BE(20),size);
    fs.writeFileSync(dest+'-maskable-'+size+'.png',png);
   }
   const w=result.rw*512,h=result.rh*512;
   const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="'+bg+'"/><image href="'+src+'" x="'+((512-w)/2)+'" y="'+((512-h)/2)+'" width="'+w+'" height="'+h+'" preserveAspectRatio="xMidYMid meet"/></svg>\n';
   fs.writeFileSync(dest+'-maskable.svg',svg);
   fs.writeFileSync(dest+'-icon.svg',svg);
   console.log('PASS '+role+' approved artwork, full aspect ratio, 192/512 PNG and safe circle '+Math.hypot(result.rw,result.rh).toFixed(3));
  }
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
