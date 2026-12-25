// Transparent 1080x1920 caption overlays for the Christmas reel -> cap/*.png
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const R=path.resolve(__dirname,'..');
const ff=(f,w,s)=>`@font-face{font-family:${f};font-weight:${w};src:url(file:///root/.fonts/${f==='P'?'Prompt':'ShipporiMincho'}-${w}-${s}.woff2)}`;
const css=[500,600,700].flatMap(w=>[ff('P',w,'thai'),ff('P',w,'latin')]).join('')+ff('ShipporiMincho',800,'latin');
const C={
 c1:`<div class="m">Merry<br>Christmas</div><div class="s">จาก Hibi &amp; Capy 🎄</div>`,
 c2:`<div class="kick">ตัวเตี้ยไปนิด… 😆</div><div class="mid">ช่วยกัน<span>นะ!</span></div>`,
 c3:`<div class="kick">ของขวัญชิ้นนี้… 🎁</div><div class="mid">ใจฟู<span>มาก</span> 🥹</div>`,
 c4:`<div class="s2">ขอบคุณลูกค้าทุกคน<br>ที่อยู่ด้วยกันตลอดปีนี้ 💚</div><div class="s3">ขอให้มีแต่ความสุข<br><span>อบอุ่นเหมือนมัทฉะแก้วโปรด</span> 🍵</div>`,
 c4b:`<div class="foot"><b>🎄 Merry Christmas · Hibi Matcha Cafe</b></div>`,
};
const page=(k,h)=>`<html><head><style>${css}
*{box-sizing:border-box}html,body{margin:0;width:1080px;height:1920px;overflow:hidden;background:transparent}
body{position:relative;font-family:P;color:#fffaf0}
.g{position:absolute;left:0;right:0;top:0;height:760px;background:linear-gradient(#14240fcc,#14240f66 60%,#14240f00)}
.tx{position:absolute;top:220px;left:70px;right:70px;text-align:center}
.m{font-family:ShipporiMincho;font-weight:800;font-size:132px;line-height:1.02;color:#f3d48a;text-shadow:0 0 30px #f3d48a66,0 6px 24px #000a}
.s{font-weight:600;font-size:50px;margin-top:22px;text-shadow:0 3px 14px #000c}
.kick{display:inline-block;font-weight:600;font-size:46px;color:#1b2a12;background:#f3d48a;border-radius:40px;padding:6px 32px}
.mid{font-weight:700;font-size:100px;line-height:1.2;margin-top:18px;text-shadow:0 4px 20px #000a}
.mid span,.s3 span{color:#c6f07a}
.s2{font-weight:700;font-size:66px;line-height:1.3;text-shadow:0 4px 20px #000b}
.s3{font-weight:600;font-size:46px;line-height:1.4;margin-top:22px;text-shadow:0 3px 14px #000c}
.foot{position:absolute;left:0;right:0;bottom:500px;text-align:center;font-weight:600;font-size:34px}
.foot b{display:inline-block;background:#243e1bdd;border-radius:34px;padding:10px 30px;font-weight:600}
</style></head><body>${k==='c4b'?h:'<div class="g"></div><div class="tx">'+h+'</div>'}</body></html>`;
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
for(const [k,h] of Object.entries(C)){const f=path.join(R,'cap','.s.html');fs.writeFileSync(f,page(k,h));await p.goto('file://'+f);await p.evaluate(()=>document.fonts.ready);
 await p.screenshot({path:path.join(R,'cap',k+'.png'),omitBackground:true});}
fs.unlinkSync(path.join(R,'cap','.s.html'));await b.close();console.log('ok')})();
