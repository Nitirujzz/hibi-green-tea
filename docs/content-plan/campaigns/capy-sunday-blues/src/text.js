// Overlay Thai caption on Capy art -> out/capy_sunday_text_{a,b}.jpg (1080x1350). usage: node src/text.js
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const R=path.resolve(__dirname,'..');
const F=(w,s)=>`@font-face{font-family:P;font-weight:${w};src:url(file:///root/.fonts/Prompt-${w}-${s}.woff2)}`;
const css=[500,600,700].flatMap(w=>[F(w,'thai'),F(w,'latin')]).join('');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1350}});
for(const [v,img,l1,l2] of [['a','capy_a','คืนวันอาทิตย์…','พอรู้ว่าพรุ่งนี้เช้าต้องไปทำงาน'],['b','capy_b','คืนวันอาทิตย์…','พอรู้ว่าพรุ่งนี้เช้าต้องไปทำงาน'],['game_a','capy_game_a','พรุ่งนี้ต้องไปทำงาน…','น้ำตาไหล แต่มือยังตีป้อมอยู่'],['game_b','capy_game_b','พรุ่งนี้ต้องไปทำงาน…','น้ำตาไหล แต่มือยังตีป้อมอยู่']]){const hf=R+'/out/.t.html';
 fs.writeFileSync(hf,`<html><head><meta charset="utf-8"><style>${css}*{margin:0}body{width:1080px;height:1350px;position:relative;font-family:P;background:url(file://${R}/art/${img}.png) center/cover}
 .t{position:absolute;left:80px;top:110px;color:#4a3426;white-space:nowrap;text-shadow:0 2px 18px #fff4e0aa}
 .t1{font:700 ${v.startsWith("game")?68:84}px/1.2 P}.t2{font:500 46px/1.4 P;margin-top:14px;opacity:.85}</style></head><body>
 <div class="t"><div class="t1">${l1}</div><div class="t2">${l2}</div></div></body></html>`);
 await p.goto('file://'+hf,{waitUntil:'load'});await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(150);
 await p.screenshot({path:`${R}/out/capy_sunday_text_${v}.jpg`,type:'jpeg',quality:92});fs.unlinkSync(hf);}
await b.close();console.log('ok')})();
