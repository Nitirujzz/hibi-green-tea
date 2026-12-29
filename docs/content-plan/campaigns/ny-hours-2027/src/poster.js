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
const cell=v=>v?'<div class="op">เปิด</div>':'<div class="cl">ปิด 💤</div>';
const html=`<html><head><style>${css}
*{box-sizing:border-box}html,body{margin:0;width:1080px;height:1350px;overflow:hidden}
body{font-family:P;background:#fbf3e0;color:#243e1b;position:relative}
.hero{position:absolute;left:0;right:0;top:150px;height:420px;background:url(../art/hero.png) center/auto 470px no-repeat}
.brand{position:absolute;top:44px;left:0;right:0;text-align:center;font-weight:600;font-size:28px;letter-spacing:6px;color:#4f7a3a}
.t{position:absolute;top:84px;left:0;right:0;text-align:center;font-weight:700;font-size:64px;line-height:1.1}
.pill{position:absolute;top:556px;left:50%;transform:translateX(-50%);background:#4f7a3a;color:#fff;font-weight:600;font-size:36px;padding:8px 42px;border-radius:44px;white-space:nowrap}
table{position:absolute;top:636px;left:44px;width:992px;border-collapse:separate;border-spacing:8px;table-layout:fixed}
col.dc{width:120px}
th{background:#243e1b;color:#fff;font-weight:600;font-size:27px;line-height:1.15;height:92px;border-radius:20px}
th.d{background:transparent}
td{background:#fff;border-radius:20px;height:96px;text-align:center;vertical-align:middle;box-shadow:0 3px 0 #e7dfc8}
td.d{background:#eaf3dc;font-weight:700;font-size:38px;line-height:1}
td.d small{display:block;font-weight:500;font-size:22px;color:#6b8a58;margin-top:6px}
.op{display:inline-block;background:#d9f0c4;color:#2f6b1d;font-weight:700;font-size:32px;padding:6px 26px;border-radius:30px}
.cl{display:inline-block;background:#ffdede;color:#b23a3a;font-weight:700;font-size:30px;padding:6px 18px;border-radius:30px}
.foot{position:absolute;bottom:40px;left:0;right:0;text-align:center;font-size:28px;font-weight:500;color:#4f7a3a}
.foot b{color:#243e1b}
</style></head><body>
<div class="brand">HIBI MATCHA CAFE</div>
<div class="t">วันเปิด–ปิดร้านช่วงปีใหม่ 🎉</div>
<div class="hero"></div>
<div class="pill">30 ธันวาคม – 3 มกราคม</div>
<table><colgroup><col class="dc">${B.map(()=>"<col>").join("")}</colgroup><tr><th class="d"></th>${B.map(b=>`<th>${b}</th>`).join('')}</tr>
${D.map((d,i)=>`<tr><td class="d">${d[0]}<small>${d[1]}</small></td>${S[i].map(v=>`<td>${cell(v)}</td>`).join('')}</tr>`).join('')}
</table>
<div class="foot">แวะมาเติมมัทฉะรับปีใหม่กันนะ 🍵💚 <b>Happy New Year!</b></div>
</body></html>`;
(async()=>{const f=path.join(R,'src','.p.html');fs.writeFileSync(f,html);const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1350}});
await p.goto('file://'+f);await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);
await p.screenshot({path:path.join(R,'out','ny_hours.jpg'),type:'jpeg',quality:92});fs.unlinkSync(f);await b.close();console.log('ok')})();
