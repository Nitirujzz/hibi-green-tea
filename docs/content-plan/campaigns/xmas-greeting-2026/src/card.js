// Xmas greeting 1080x1350: art/{a,b}.png + text -> out/xmas_{a,b}.jpg
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const R=path.resolve(__dirname,'..');
const ff=(f,w,s)=>`@font-face{font-family:${f};font-weight:${w};src:url(file:///root/.fonts/${f==='P'?'Prompt':'ShipporiMincho'}-${w}-${s}.woff2)}`;
const css=[500,600,700].flatMap(w=>[ff('P',w,'thai'),ff('P',w,'latin')]).join('')+ff('ShipporiMincho',800,'latin');
const page=v=>`<html><head><style>${css}
*{box-sizing:border-box}html,body{margin:0;width:1080px;height:1350px;overflow:hidden}
body{position:relative;font-family:P;color:#fffaf0;background:url(file://${R}/art/${v}.png) center/cover}
.g{position:absolute;left:0;right:0;top:0;height:560px;background:linear-gradient(#14240fd9,#14240f80 60%,#14240f00)}
.tx{position:absolute;top:92px;left:60px;right:60px;text-align:center}
.m{font-family:ShipporiMincho;font-weight:800;font-size:112px;line-height:1;color:#f3d48a;text-shadow:0 0 30px #f3d48a66,0 6px 24px #000a}
.s{font-weight:600;font-size:40px;margin-top:26px;line-height:1.4;text-shadow:0 3px 14px #000c}
.s span{color:#c6f07a}
.f{position:absolute;left:0;right:0;bottom:46px;text-align:center;font-weight:600;font-size:28px;color:#fffaf0;text-shadow:0 2px 10px #000}
.f b{display:inline-block;background:#243e1bcc;border-radius:30px;padding:8px 26px;font-weight:600}
</style></head><body><div class="g"></div><div class="tx">
<div class="m">Merry Christmas</div>
<div class="s">ขอบคุณลูกค้าทุกคนที่อยู่ด้วยกันตลอดปีนี้ 💚<br>ขอให้มีแต่ความสุข <span>อบอุ่นเหมือนมัทฉะแก้วโปรด</span> 🍵</div>
</div><div class="f"><b>🎄 จาก Hibi &amp; Capy · Hibi Matcha Cafe</b></div></body></html>`;
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1350}});
for(const v of ['a','b']){const f=path.join(R,'out','.p.html');fs.writeFileSync(f,page(v));await p.goto('file://'+f);await p.evaluate(()=>document.fonts.ready);
await p.screenshot({path:path.join(R,'out',`xmas_${v}.jpg`),type:'jpeg',quality:93});fs.unlinkSync(f);}
await b.close();console.log('ok')})();
