// KOL recruit poster 1080x1350: art/b.png + Thai copy + LINE QR -> out/kol_recruit.jpg
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const R=path.resolve(__dirname,'..');
const ff=(w,s)=>`@font-face{font-family:P;font-weight:${w};src:url(file:///root/.fonts/Prompt-${w}-${s}.woff2)}`;
const css=[500,600,700].flatMap(w=>[ff(w,'thai'),ff(w,'latin')]).join('');
const html=`<html><head><style>${css}
*{box-sizing:border-box}html,body{margin:0;width:1080px;height:1350px;overflow:hidden}
body{position:relative;font-family:P;color:#243e1b;background:#eef2df url(file://${R}/art/b.png) 0 -70px/1080px auto no-repeat}
.col{position:absolute;left:76px;top:84px;width:560px}
.brand{font-weight:600;font-size:30px;letter-spacing:.02em;color:#4e7c3a}
.h{font-weight:700;font-size:86px;line-height:1.08;margin-top:26px}
.h span{color:#4e7c3a}
.sub{font-weight:500;font-size:34px;margin-top:22px}
.price{margin-top:34px;display:flex;align-items:baseline;gap:14px}
.price b{font-weight:700;font-size:150px;line-height:.9}
.price i{font-style:normal;font-weight:600;font-size:36px}
.perk{margin-top:18px;display:flex;flex-direction:column;gap:12px}
.perk div{display:inline-block;width:max-content;font-weight:600;font-size:32px;background:#fffaf0e6;border:2px solid #a8d48a;border-radius:40px;padding:6px 26px}
.chip{position:absolute;right:70px;top:300px;font-weight:600;font-size:28px;background:#243e1b;color:#fffaf0;border-radius:30px;padding:10px 24px;transform:rotate(-4deg);box-shadow:0 6px 18px #243e1b44}
.bar{position:absolute;left:0;right:0;bottom:0;height:230px;background:#243e1b;color:#fffaf0;padding:36px 76px}
.cta{font-weight:700;font-size:46px;color:#a8d48a}
.br{font-weight:500;font-size:27px;line-height:1.45;margin-top:12px;width:680px}
.qr{position:absolute;right:76px;bottom:34px;width:162px;height:162px;background:#fff;border-radius:18px;padding:10px}
.qr img{width:100%;height:100%}
</style></head><body>
<div class="col">
 <div class="brand">Hibi Matcha Cafe</div>
 <div class="h">รับ <span>KOL</span> และ<br><span>Influencer</span><br>10 คน</div>
 <div class="sub">มารีวิวร้านเรา เลือกได้ทุกสาขา</div>
 <div class="price"><b>500</b><i>บาท / คน</i></div>
 <div class="perk"><div>+ เครื่องดื่ม 1 แก้ว 🍵</div><div>+ ขนม 1 ชิ้น 🍡</div></div>
</div>
<div class="chip">Hibi &amp; Capy รอถ่ายรูปด้วยนะ 📸</div>
<div class="bar"><div class="cta">ทัก LINE พิมพ์ “รีวิว”</div>
<div class="br">ลาดพร้าว 107 · สามย่าน · นวมินทร์ 111<br>สะพานควาย · นาคนิวาส 48</div>
<div class="qr"><img src="file://${R}/art/qr.png"></div></div>
</body></html>`;
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1350}});
const f=path.join(R,'out','.p.html');fs.writeFileSync(f,html);await p.goto('file://'+f);await p.evaluate(()=>document.fonts.ready);
await p.screenshot({path:path.join(R,'out','kol_recruit.jpg'),type:'jpeg',quality:93});fs.unlinkSync(f);await b.close();console.log('ok')})();
