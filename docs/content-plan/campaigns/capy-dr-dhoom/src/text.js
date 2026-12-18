// 3 slides 1080x1350: art/*.png + Thai copy -> out/dhoom_01..03.jpg
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const R=path.resolve(__dirname,'..');
const ff=(w,s)=>`@font-face{font-family:P;font-weight:${w};src:url(file:///root/.fonts/Prompt-${w}-${s}.woff2)}`;
const css=[500,600,700].flatMap(w=>[ff(w,'thai'),ff(w,'latin')]).join('');
const S=[
 ['poster',`<div class="kick">วันโลกาวินาศมาถึงแล้ว…</div><div class="big">DR. DOOM</div>`,`<div class="foot">พลังมัทฉะจะครองโลก!! 🍵⚡</div>`],
 ['lair',`<div class="kick">แผนยึดโลกของ Dr. Doom 😈</div><div class="mid">ทำให้มนุษย์ทุกคน<br><span>…ติดมัทฉะ</span></div>`,`<div class="foot">ฮ่า ฮ่า ฮ่า!!!</div>`],
 ['sleep',`<div class="kick">แต่ความจริงคือ…</div><div class="mid">บ่ายสามโมง<br><span>ในออฟฟิศ</span> 😴</div>`,`<div class="foot">Capy หลับคาโต๊ะ… แล้วฝันไปไกล</div>`],
 ['chair',`<div class="kick">จู่ ๆ ก็ละเมอ ลุกขึ้นยืนบนเก้าอี้…</div><div class="mid">“ข้าคือ <span>Dr. Doom!!</span>”</div>`,`<div class="foot">ทั้งออฟฟิศ: 😨😨😨</div>`],
 ['give',`<div class="kick">Hibi เดินมาเงียบ ๆ…</div><div class="mid">“ใจเย็น…<br><span>มัทฉะมาแล้ว</span>”</div>`,``],
 ['sip',`<div class="kick">พลังกลับมา 100% 🔋</div><div class="mid">วายร้ายตัวจริง<br><span>…แค่ขาดมัทฉะ</span></div>`,`<div class="foot">บ่ายง่วงเมื่อไหร่ แวะเติมพลังที่ Hibi 💚</div>`],
];
const page=([img,top,bot],i)=>`<html><head><style>${css}
*{box-sizing:border-box}html,body{margin:0;width:1080px;height:1350px;overflow:hidden}
body{position:relative;font-family:P;color:#fff;background:url(file://${R}/art/${img}.png) center/cover}
.t{position:absolute;left:0;right:0;top:0;height:46%;background:linear-gradient(#071209ee,#07120999 60%,#07120900)}
.b{position:absolute;left:0;right:0;bottom:0;height:22%;background:linear-gradient(#07120900,#071209e6)}
.tx{position:absolute;top:120px;left:80px;right:80px;text-align:center}
.kick{font-weight:600;font-size:44px;color:#e8f2c8;text-shadow:0 3px 14px #000}
.big{font-weight:700;font-size:150px;line-height:1;margin-top:14px;letter-spacing:.04em;color:#d4a35a;text-shadow:0 0 30px #9be15d88,0 6px 0 #203a2e,0 10px 30px #000}
.mid{font-weight:700;font-size:84px;line-height:1.2;margin-top:16px;text-shadow:0 4px 20px #000}
.mid span{color:#b8e86a}
.foot{position:absolute;left:80px;right:80px;bottom:110px;text-align:center;font-weight:600;font-size:40px;text-shadow:0 3px 14px #000}
.n{position:absolute;right:70px;bottom:50px;font-size:24px;color:#ffffffaa}
</style></head><body><div class="t"></div><div class="b"></div><div class="tx">${top}</div>${bot}<div class="n">${i+1}/${S.length}</div></body></html>`;
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1350}});
for(const [i,s] of S.entries()){const f=path.join(R,'out','.s.html');fs.writeFileSync(f,page(s,i));await p.goto('file://'+f);await p.evaluate(()=>document.fonts.ready);
 await p.screenshot({path:path.join(R,'out',`dhoom_0${i+1}.jpg`),type:'jpeg',quality:92});}
fs.unlinkSync(path.join(R,'out','.s.html'));await b.close();console.log('ok')})();
