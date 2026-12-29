// New Year open/close notice per branch 30 Dec – 3 Jan -> out/ny_hours.jpg (1080x1350)
// Source: owner's staff schedule image (staff names intentionally NOT shown to customers).
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const R=path.resolve(__dirname,'..');
const ff=(w,s)=>`@font-face{font-family:P;font-weight:${w};src:url(file:///root/.fonts/Prompt-${w}-${s}.woff2)}`;
const css=[400,500,600,700].flatMap(w=>[ff(w,'thai'),ff(w,'latin')]).join('');
const B=['ลาดพร้าว<br>107','นวมินทร์<br>111','สะพาน<br>ควาย','นาคนิวาส<br>48','สามย่าน'];
const D=[['30','ธ.ค.','อ.'],['31','ธ.ค.','พ.'],['1','ม.ค.','พฤ.'],['2','ม.ค.','ศ.'],['3','ม.ค.','ส.']];
// 1 = open, 0 = closed  (cols: LP107, NW111, Saphan Khwai, Nakniwat48, Samyan)
const S=[[1,1,1,1,1],[1,1,0,1,1],[1,1,0,1,0],[1,0,0,1,1],[1,0,0,1,1]];
const cell=v=>v?'<div class="op">เปิด 🎉</div>':'<div class="cl">ปิด 😴</div>';
// deterministic confetti
let seed=7;const rnd=()=>(seed=(seed*9301+49297)%233280)/233280;
const cols=['#f3d48a','#c6f07a','#ff9fb8','#ffffff','#8fd3ff'];
const conf=Array.from({length:70},()=>{const top=rnd()<.6,x=top?(rnd()<.5?rnd()*95:985+rnd()*95):rnd()*1080,y=top?rnd()*620:1326+rnd()*24,w=6+rnd()*10,h=rnd()<.5?w:w*2.4,r=rnd()*360,c=cols[Math.floor(rnd()*cols.length)];
 return `<i style="left:${x|0}px;top:${y|0}px;width:${w|0}px;height:${h|0}px;background:${c};transform:rotate(${r|0}deg);border-radius:${rnd()<.4?'50%':'2px'}"></i>`}).join('');
const html=`<html><head><style>${css}
*{box-sizing:border-box}html,body{margin:0;width:1080px;height:1350px;overflow:hidden}
body{font-family:P;background:radial-gradient(ellipse at 50% 30%,#2a4a1c,#16280f 60%,#0f1d0a);color:#fff;position:relative}
i{position:absolute;opacity:.9}
.hero{position:absolute;left:0;right:0;top:150px;height:440px;background:url(../art/hero2.png) center/1080px auto no-repeat;-webkit-mask-image:linear-gradient(transparent,#000 14%,#000 70%,transparent);mask-image:linear-gradient(transparent,#000 14%,#000 70%,transparent)}
.brand,.t,.pill,table,.foot{z-index:2}
.brand{position:absolute;top:40px;left:0;right:0;text-align:center;font-weight:600;font-size:26px;letter-spacing:8px;color:#c6f07a}
.t{position:absolute;top:76px;left:0;right:0;text-align:center;font-weight:700;font-size:70px;line-height:1.1;color:#f3d48a;text-shadow:0 0 24px #f3d48a66,0 4px 0 #8a6a1f}
.pill{position:absolute;top:566px;left:50%;transform:translateX(-50%) rotate(-2deg);background:linear-gradient(#ffe7a3,#f0c45c);color:#3a2a06;font-weight:700;font-size:38px;padding:8px 44px;border-radius:44px;white-space:nowrap;box-shadow:0 6px 0 #a7802a,0 0 30px #f3d48a88}
table{position:absolute;top:650px;left:40px;width:1000px;border-collapse:separate;border-spacing:8px;table-layout:fixed}
col.dc{width:118px}
th{background:#c6f07a;color:#1b2e10;font-weight:700;font-size:26px;line-height:1.15;height:88px;border-radius:20px;box-shadow:0 4px 0 #7fa94a}
th.d{background:transparent;box-shadow:none}
td{background:#ffffff14;border:2px solid #ffffff22;border-radius:20px;height:94px;text-align:center;vertical-align:middle}
td.d{background:#f3d48a;border:none;color:#3a2a06;font-weight:700;font-size:38px;line-height:1;box-shadow:0 4px 0 #a7802a}
td.d small{display:block;font-weight:600;font-size:21px;margin-top:6px}
.op{display:inline-block;background:#c6f07a;color:#1b2e10;font-weight:700;font-size:29px;padding:6px 18px;border-radius:30px}
.cl{display:inline-block;background:#ff9fb8;color:#5a1426;font-weight:700;font-size:29px;padding:6px 18px;border-radius:30px}
.foot{position:absolute;bottom:40px;left:0;right:0;text-align:center;font-size:30px;font-weight:600;color:#fff}
.foot b{color:#f3d48a}
</style></head><body>${conf}
<div class="hero"></div>
<div class="brand">HIBI MATCHA CAFE</div>
<div class="t">✨ เปิด–ปิดร้านช่วงปีใหม่ ✨</div>
<div class="pill">30 ธ.ค. – 3 ม.ค.</div>
<table><colgroup><col class="dc">${B.map(()=>"<col>").join("")}</colgroup><tr><th class="d"></th>${B.map(b=>`<th>${b}</th>`).join('')}</tr>
${D.map((d,i)=>`<tr><td class="d">${d[0]}<small>${d[1]}</small></td>${S[i].map(v=>`<td>${cell(v)}</td>`).join('')}</tr>`).join('')}
</table>
<div class="foot">เช็กสาขาใกล้บ้าน แล้วมาเติมมัทฉะรับปีใหม่กัน 🍵 <b>Happy New Year!</b></div>
</body></html>`;
(async()=>{const f=path.join(R,'src','.p.html');fs.writeFileSync(f,html);const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1350}});
await p.goto('file://'+f);await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);
await p.screenshot({path:path.join(R,'out','ny_hours_fun.jpg'),type:'jpeg',quality:92});fs.unlinkSync(f);await b.close();console.log('ok')})();
