// Transparent 1080x1920 caption overlays for the cinematic reel -> cap/*.png
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const R=path.resolve(__dirname,'..');
const ff=(w,s)=>`@font-face{font-family:P;font-weight:${w};src:url(file:///root/.fonts/Prompt-${w}-${s}.woff2)}`;
const css=[500,600,700].flatMap(w=>[ff(w,'thai'),ff(w,'latin')]).join('');
const C={
 c1a:`<div class="kick">วันโลกาวินาศมาถึงแล้ว…</div>`,
 c1b:`<div class="big">DR. DOOM</div><div class="sub">พลังมัทฉะจะครองโลก!!</div>`,
 c2:`<div class="kick">แผนยึดโลกของ Dr. Doom 😈</div><div class="mid">ทำให้มนุษย์ทุกคน<br><span>…ติดมัทฉะ</span></div>`,
 c3:`<div class="kick">แต่ความจริงคือ…</div><div class="mid">บ่ายสามโมง<br><span>ในออฟฟิศ</span> 😴</div>`,
 c4:`<div class="mid">“ข้าคือ<br><span>Dr. Doom!!</span>”</div>`,
 c4b:`<div class="foot">ทั้งออฟฟิศ: 😨😨😨</div>`,
 c5:`<div class="kick">Hibi เดินมาเงียบ ๆ…</div><div class="mid">“ใจเย็น…<br><span>มัทฉะมาแล้ว</span>”</div>`,
 c6:`<div class="kick">พลังกลับมา 100% 🔋</div><div class="mid">วายร้ายตัวจริง<br><span>…แค่ขาดมัทฉะ</span></div>`,
 c6b:`<div class="foot">บ่ายง่วงเมื่อไหร่<br>แวะเติมพลังที่ Hibi 💚</div>`,
};
const page=(k,h)=>`<html><head><style>${css}
*{box-sizing:border-box}html,body{margin:0;width:1080px;height:1920px;overflow:hidden;background:transparent}
body{position:relative;font-family:P;color:#fff}
.g{position:absolute;left:0;right:0;top:0;height:760px;background:linear-gradient(#071209cc,#07120966 60%,#07120900)}
.gb{position:absolute;left:0;right:0;bottom:0;height:760px;background:linear-gradient(#07120900,#07120999 50%,#071209cc)}
.tx{position:absolute;top:230px;left:80px;right:80px;text-align:center}
.kick{font-weight:600;font-size:50px;color:#e8f2c8;text-shadow:0 3px 14px #000}
.big{font-weight:700;font-size:168px;line-height:1;letter-spacing:.04em;color:#d4a35a;text-shadow:0 0 34px #9be15d99,0 7px 0 #203a2e,0 12px 34px #000}
.sub{font-weight:600;font-size:52px;margin-top:22px;color:#e8f2c8;text-shadow:0 3px 14px #000}
.mid{font-weight:700;font-size:88px;line-height:1.2;margin-top:16px;text-shadow:0 4px 20px #000}
.mid span{color:#b8e86a}
.foot{position:absolute;left:80px;right:80px;bottom:520px;text-align:center;font-weight:700;font-size:58px;line-height:1.3;text-shadow:0 3px 16px #000}
</style></head><body>${k.endsWith('b')&&k!=='c1b'?'<div class="gb"></div>'+h:'<div class="g"></div><div class="tx">'+h+'</div>'}</body></html>`;
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
for(const [k,h] of Object.entries(C)){const f=path.join(R,'cap','.s.html');fs.writeFileSync(f,page(k,h));await p.goto('file://'+f);await p.evaluate(()=>document.fonts.ready);
 await p.screenshot({path:path.join(R,'cap',k+'.png'),omitBackground:true});}
fs.unlinkSync(path.join(R,'cap','.s.html'));await b.close();console.log('ok')})();
