// Transparent 1080x1920 caption overlays -> cap/*.png
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const R=path.resolve(__dirname,'..');
const ff=(w,s)=>`@font-face{font-family:P;font-weight:${w};src:url(file:///root/.fonts/Prompt-${w}-${s}.woff2)}`;
const css=[500,600,700].flatMap(w=>[ff(w,'thai'),ff(w,'latin')]).join('');
const T=(k,m)=>`<div class="kick">${k}</div><div class="mid">${m}</div>`;
const C={
 c1:T('Hibi &amp; Capy ฉบับตัวจิ๋ว','ภารกิจ: ชง<br><span>มัทฉะลาเต้</span> 1 ถ้วย'),
 c2:T('ขั้นที่ 1','เทนม 🥛'),
 c3:T('ขั้นที่ 2','ใส่ผงมัทฉะ 🍵'),
 c4:T('ขั้นที่ 3','ตีให้ฟอง<span>นุ่ม ๆ</span>'),
 c5:T('ขั้นที่ 4','…ลงไป<span>แช่เอง?!</span> ♨️'),
 c6:T('ผลลัพธ์…','Capy <span>อ้วนขึ้น</span><br>2 เท่า 😂'),
 c6b:T('ชงเองไม่ไหว…','ให้ <span>Hibi</span><br>ชงให้นะ 💚'),
};
const page=(k,h)=>`<html><head><style>${css}
*{box-sizing:border-box}html,body{margin:0;width:1080px;height:1920px;overflow:hidden;background:transparent}
body{position:relative;font-family:P;color:#fff}
.g{position:absolute;left:0;right:0;top:0;height:700px;background:linear-gradient(#1b2a12b3,#1b2a1255 60%,#1b2a1200)}
.gb{position:absolute;left:0;right:0;bottom:0;height:760px;background:linear-gradient(#1b2a1200,#1b2a1288 50%,#1b2a12bb)}
.tx{position:absolute;top:230px;left:80px;right:80px;text-align:center}
.kick{display:inline-block;font-weight:600;font-size:46px;color:#1b2a12;background:#d9f0a8;border-radius:40px;padding:6px 32px}
.mid{font-weight:700;font-size:92px;line-height:1.2;margin-top:20px;text-shadow:0 4px 20px #000a}
.mid span{color:#c6f07a}
.foot{position:absolute;left:80px;right:80px;bottom:520px;text-align:center;font-weight:700;font-size:60px;line-height:1.3;text-shadow:0 3px 16px #000}
</style></head><body>${false?'<div class="gb"></div>'+h:'<div class="g"></div><div class="tx">'+h+'</div>'}</body></html>`;
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
for(const [k,h] of Object.entries(C)){const f=path.join(R,'cap','.s.html');fs.writeFileSync(f,page(k,h));await p.goto('file://'+f);await p.evaluate(()=>document.fonts.ready);
 await p.screenshot({path:path.join(R,'cap',k+'.png'),omitBackground:true});}
fs.unlinkSync(path.join(R,'cap','.s.html'));await b.close();console.log('ok')})();
