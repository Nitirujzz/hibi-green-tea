// IG carousel 1080x1350 from Higgsfield plates in ../art -> ../out/whisk_01..08.jpg
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const ROOT=path.resolve(__dirname,'..'),ART=path.join(ROOT,'art'),OUT=path.join(ROOT,'out');
const ff=(fam,w,f)=>`@font-face{font-family:${fam};font-weight:${w};src:url(file:///root/.fonts/${f})}`;
const css=[400,500,600,700].flatMap(w=>[ff('P',w,`Prompt-${w}-thai.woff2`),ff('P',w,`Prompt-${w}-latin.woff2`)]).join('')+
 [600,800].map(w=>ff('J',w,`ShipporiMincho-${w}-jp.woff2`)+ff('J',w,`ShipporiMincho-${w}-latin.woff2`)).join('');
const TOTAL=8;
const S=[
 {img:'cover',pos:'top',kj:'泡を点てる',title:'ตีมัทฉะให้ฟองละเอียด<br>แบบฉบับญี่ปุ่น',
  body:'ฟองสวยไม่ได้มาจากแรงแขน แต่มาจากรายละเอียดเล็ก ๆ ที่ต้องทำให้ครบ',
  extra:`<div class="nums"><div><b>2 g</b>ผงร่อน</div><div><b>60–70 ml</b>น้ำ</div><div><b>70–80°C</b>อุณหภูมิ</div><div><b>15–20 วิ</b>ตี+เก็บผิว</div></div>`},
 {img:'sift',pos:'bottom',n:'1',kj:'篩',title:'ร่อนผงทุกครั้ง',body:'ผงมัทฉะจับตัวเป็นก้อนง่าย ก้อนเล็ก ๆ ทำให้ฟองแตก และเหลือจุดผงขมในแก้ว'},
 {img:'soak',pos:'bottom',n:'2',kj:'筅 · 碗',title:'แช่แปรง อุ่นถ้วย',body:'แช่ซี่แปรงในน้ำอุ่นให้นุ่ม ไม่หักง่าย<br>ถ้วยอุ่นช่วยรักษาอุณหภูมิน้ำ แล้วเช็ดให้แห้ง'},
 {img:'pour',pos:'bottom',n:'3',kj:'湯 · 量',title:'น้ำ 70–80°C ห้ามเดือด',body:'ผง ~2 g ต่อน้ำ 60–70 ml · น้ำร้อนจัดทำให้ฟองหยาบ ยุบเร็ว และขม'},
 {img:'whisk',pos:'bottom',n:'4',kj:'首',title:'ตีด้วยข้อมือ เป็นตัว M',body:'แขนนิ่ง สะบัดข้อมือหน้า↔หลังเร็ว ๆ 10–15 วิ<br>แปรงตั้งตรง ลอยเหนือก้นถ้วยนิดเดียว ไม่กดขูด'},
 {img:'compare',pos:'bottom',n:'!',kj:'一番多い失敗',title:'พลาดที่สุด: ตีวนเป็นวงกลม',body:'ใช้แขน “คน” แบบกาแฟ น้ำชาหมุนตามแปรง อากาศเข้าไม่ได้ ได้ฟองใหญ่ที่แตกเร็ว',
  extra:`<div class="lab l">✕ วนวงกลม</div><div class="lab r">✓ ตัว M</div>`,alert:1},
 {img:'lift',pos:'bottom',n:'5',kj:'仕上げ',title:'เก็บผิว<br>แล้วถอนแปรงตรงกลาง',body:'ยกแปรงขึ้นมาตีเบา ๆ ที่ผิว 3–5 วิ ให้ฟองใหญ่แตก<br>ค่อย ๆ ถอนออกตรงกลางถ้วย แล้วเสิร์ฟทันที'},
 {img:'macro',pos:'full',kj:'泡の診断',title:'ดูฟอง แล้วรู้ว่าพลาดตรงไหน',
  extra:`<div class="tbl">${[
   ['ฟองใหญ่ หยาบ','ตีช้า/ตีวนวงกลม → ตีข้อมือตัว M'],
   ['ฟองไม่ขึ้น','น้ำเยอะ/เย็นเกิน หรือกดแปรงติดก้นถ้วย'],
   ['มีจุดผงลอย','ไม่ได้ร่อน → ร่อนทุกแก้ว'],
   ['ฟองยุบเร็ว','น้ำร้อนจัด หรือวางทิ้งไว้ → เสิร์ฟทันที'],
   ['กลางถ้วยเป็นหลุม','ถอนแปรงด้านข้าง → ถอนตรงกลาง'],
  ].map(([a,b])=>`<div class="row"><b>${a}</b><span>${b}</span></div>`).join('')}</div><div class="save">เซฟไว้ฝึกทุกกะ 🍵</div>`},
];
const page=(s,i)=>`<html><head><style>${css}
*{box-sizing:border-box}html,body{margin:0;width:1080px;height:1350px;overflow:hidden}
body{position:relative;font-family:P;color:#fff;background:#111}
.bg{position:absolute;inset:0;background:url(file://${ART}/${s.img}.png) center/cover}
.sh{position:absolute;left:0;right:0}
.top .sh{top:0;height:62%;background:linear-gradient(#0d1a12f2 0%,#0d1a12c0 55%,#0d1a1200)}
.bottom .sh{bottom:0;height:58%;background:linear-gradient(#0d1a1200,#0d1a12c8 40%,#0d1a12f5)}
.full .sh{inset:0;background:#0d1a12d9}
.tx{position:absolute;left:84px;right:84px}
.top .tx{top:84px}.bottom .tx{bottom:150px}.full .tx{top:120px}
.kj{font-family:J;font-weight:800;color:#d4a35a;font-size:${s.pos==='top'?64:56}px;letter-spacing:.12em;line-height:1.1;margin-bottom:18px;display:flex;align-items:center;gap:18px}
.n{font-family:P;font-weight:600;font-size:30px;width:64px;height:64px;border-radius:50%;border:2.5px solid #d4a35a;display:grid;place-items:center;letter-spacing:0;flex:none}
.alert .n{background:#b3402f;border-color:#b3402f;color:#fff}
h1{margin:0;font-weight:700;font-size:${s.pos==='top'?70:68}px;line-height:1.18;text-shadow:0 2px 18px #0007}
p{margin:18px 0 0;font-size:${s.pos==='top'?30:34}px;line-height:1.5;font-weight:400;color:#eae6dc;text-shadow:0 2px 12px #0008}
.nums{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-top:26px}
.nums div{border:1.5px solid #ffffff55;border-radius:18px;padding:14px 6px;text-align:center;font-size:22px;color:#dcd7cc;background:#0d1a1255}
.nums b{display:block;font-size:30px;color:#fff;white-space:nowrap}
.lab{position:absolute;top:150px;font-weight:700;font-size:40px;padding:10px 26px;border-radius:99px}
.lab.l{left:120px;background:#b3402f}.lab.r{left:720px;background:#2f6b45}
.tbl{margin-top:40px;display:grid;gap:16px}
.row{display:grid;grid-template-columns:330px 1fr;gap:20px;align-items:center;background:#ffffff12;border:1.5px solid #ffffff26;border-radius:20px;padding:22px 26px}
.row b{font-size:34px;color:#d4a35a}.row span{font-size:29px;line-height:1.4;color:#eae6dc}
.save{margin-top:36px;font-size:34px;font-weight:600}
.ft{position:absolute;left:84px;right:84px;bottom:58px;display:flex;justify-content:space-between;font-size:24px;color:#ffffffb0;letter-spacing:.04em}
</style></head><body class="${s.pos} ${s.alert?'alert':''}"><div class="bg"></div><div class="sh"></div>
${s.extra&&s.img==='compare'?s.extra:''}
<div class="tx"><div class="kj">${s.n?`<span class="n">${s.n}</span>`:''}<span>${s.kj}</span></div><h1>${s.title}</h1>${s.body?`<p>${s.body}</p>`:''}${s.extra&&s.img!=='compare'?s.extra:''}</div>
<div class="ft"><span>HIBI MATCHA · คู่มือตีมัทฉะ</span><span>${i+1}/${TOTAL}</span></div></body></html>`;
(async()=>{fs.mkdirSync(OUT,{recursive:true});const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1080,height:1350}});
for(const [i,s] of S.entries()){const f=path.join(OUT,'.s.html');fs.writeFileSync(f,page(s,i));await pg.goto('file://'+f);await pg.evaluate(()=>document.fonts.ready);await pg.waitForTimeout(150);
 await pg.screenshot({path:path.join(OUT,`whisk_${String(i+1).padStart(2,'0')}.jpg`),type:'jpeg',quality:92});}
fs.unlinkSync(path.join(OUT,'.s.html'));await b.close();console.log('ok',S.length)})();
