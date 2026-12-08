// Render transparent 1080x1920 text stickers (Thai via Prompt woff2). usage: node stickers.js <outdir>
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const out=process.argv[2];fs.mkdirSync(out,{recursive:true});
const F=(w,s)=>`@font-face{font-family:P;font-weight:${w};src:url(file:///root/.fonts/Prompt-${w}-${s}.woff2)}`;
const css=[500,600].flatMap(w=>[F(w,'thai'),F(w,'latin')]).join('');
const S={
 rewind:`<div class="tag" style="top:300px;background:#243e1b;color:#fffaf0"><span class="ic">◀◀</span> ย้อนกลับไปก่อน...</div>`,
 ff:`<div class="tag" style="top:250px;left:auto;right:90px;transform:none;background:#ffd23f;color:#243e1b"><span class="ic">▶▶</span> x4</div>`,
 lesson:`<div class="tag" style="top:250px;background:#fffaf0;color:#243e1b">บทเรียนร่อนผงมัทฉะ</div>`,
};
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
for(const [k,h] of Object.entries(S)){
 await p.setContent(`<html><head><style>${css}html,body{margin:0;background:transparent}
 .tag{position:absolute;left:50%;transform:translateX(-50%);font:600 64px/1.2 P;padding:22px 44px;border-radius:999px;box-shadow:0 10px 30px #0006;white-space:nowrap;letter-spacing:.01em}
 .ic{font-size:48px;vertical-align:4px;margin-right:8px}</style></head><body>${h}</body></html>`);
 await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:path.join(out,k+'.png'),omitBackground:true});}
await b.close();console.log('stickers ok')})();
