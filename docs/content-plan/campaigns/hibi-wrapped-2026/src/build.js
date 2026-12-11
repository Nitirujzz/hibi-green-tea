// HIBI Wrapped 2026 carousel: Higgsfield art plates (../art, no text) + exact Thai text/numbers in HTML.
// usage: node build.js   -> ../out/wrapped_0N.png (1080x1350)
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const ROOT=path.resolve(__dirname,'..');const ART='file://'+ROOT+'/art/';const OUT=ROOT+'/out';fs.mkdirSync(OUT,{recursive:true});
const TOTAL=9;
const F=(fam,file,w)=>`@font-face{font-family:${fam};font-weight:${w};src:url(file:///root/.fonts/${file}.woff2)}`;
const css=[400,500,600,700].flatMap(w=>[F('P',`Prompt-${w}-thai`,w),F('P',`Prompt-${w}-latin`,w)]).join('')
 +[400,600].flatMap(w=>[F('B',`IBMPlexSansThai-${w}-thai`,w),F('B',`IBMPlexSansThai-${w}-latin`,w)]).join('');
const G='#d4a35a',CR='#f6f1e8',DK='#203a2e',SG='#d9e5d9';
const base=`${css}
*{box-sizing:border-box;margin:0}html,body{width:1080px;height:1350px;overflow:hidden}
body{position:relative;font-family:B;-webkit-font-smoothing:antialiased}
.bg{position:absolute;inset:0;background-size:cover;background-position:center}
.abs{position:absolute}.h{font-family:P;white-space:nowrap}
.bar{position:absolute;top:44px;left:92px;right:92px;display:flex;gap:12px}.bar i{flex:1;height:7px;border-radius:4px}
.foot{position:absolute;left:92px;right:92px;bottom:80px;display:flex;justify-content:space-between;align-items:center}
.brand{font:600 30px P;letter-spacing:.32em}.pg{font:400 30px P;letter-spacing:.06em}
.eb{font:500 38px P;color:${G}}`;
const bar=(n,dark)=>`<div class="bar">${Array.from({length:TOTAL},(_,i)=>`<i style="background:${i<n?G:(dark?'#ffffff2e':'#2039302a')}"></i>`).join('')}</div>`;
const foot=(n,dark)=>`<div class="foot" style="color:${dark?CR:DK}"><span class="brand">HIBI MATCHA</span><span class="pg" style="opacity:.75">${String(n).padStart(2,'0')} / ${String(TOTAL).padStart(2,'0')}</span></div>`;
const rows=(items,unit,dark)=>items.map(([name,q,pct,w],i)=>`
 <div style="margin-bottom:18px"><div style="display:flex;justify-content:space-between;font:500 33px P;color:${dark?CR:DK};white-space:nowrap">
  <span>${i+1}. ${name}</span><span>${q} ${unit} · ${pct}%</span></div>
  <div style="margin-top:14px;height:18px;border-radius:9px;background:${dark?'#ffffff1f':'#20393014'}"><div style="height:100%;width:${w}%;border-radius:9px;background:${i==0?G:(dark?SG:DK)}"></div></div></div>`).join('');

const S=[];
// 1 cover
S.push(`<div class="bg" style="background:radial-gradient(120% 90% at 20% 10%,#2a3d2c 0%,#1d2f22 55%,#122016 100%)"></div>
<div class="abs" style="right:-40px;bottom:40px;width:820px;height:1025px;background:url(${ART}cover.png) center/cover;-webkit-mask-image:radial-gradient(ellipse 48% 40% at 64% 70%,#000 55%,transparent 100%)"></div>${bar(1,1)}
<div class="abs" style="left:92px;top:200px;color:${CR}">
 <div class="eb">HIBI Matcha Cafe</div>
 <div class="h" style="font:700 230px/1 P;color:${G};margin-top:22px;letter-spacing:-.02em">2026</div>
 <div class="h" style="font:700 140px/1.02 P;margin-top:14px;letter-spacing:-.01em">HIBI<br>Wrapped</div>
 <div class="h" style="font:600 64px/1.3 P;margin-top:40px">ปีนี้ของเรา กับคุณ</div>
 <div style="font:400 36px/1.55 B;margin-top:22px;opacity:.88;white-space:nowrap">5 สาขา · 1 เม.ย. – 10 ธ.ค. 2026<br>ปัดไปดูสิ่งที่สูงที่สุดของ HIBI</div>
</div>${foot(1,1)}`);
// 2 cups + matcha used
S.push(`<div class="bg" style="background-image:url(${ART}cups.png);background-position:center 70%"></div>
<div class="bg" style="background:linear-gradient(180deg,#1a2f24 0%,#1a2f24f2 34%,#1a2f2400 58%,#1a2f2400 72%,#1a2f24cc 100%)"></div>${bar(2,1)}
<div class="abs" style="left:92px;top:150px;color:${CR}">
 <div class="eb">ทั้งปี 2026 เราเสิร์ฟไป</div>
 <div class="h" style="font:600 64px/1.2 P;margin-top:34px;color:${SG}">ประมาณ</div>
 <div class="h" style="margin-top:0"><span style="font:700 200px/1 P;color:${G};letter-spacing:-.02em">62,884</span><span style="font:600 84px P;margin-left:22px">แก้ว</span></div>
</div>
<div class="abs" style="left:92px;right:92px;top:850px;height:330px;background:${CR};border-radius:44px;box-shadow:0 30px 60px #0008;display:flex;align-items:center;padding:0 56px;gap:44px">
 <svg width="140" height="190" viewBox="0 0 140 190"><rect x="6" y="2" width="128" height="30" rx="8" fill="${G}"/><rect x="14" y="28" width="112" height="160" rx="16" fill="#2c4a3b"/><rect x="34" y="72" width="72" height="72" rx="10" fill="${CR}"/><circle cx="70" cy="108" r="22" fill="#7ea15c"/></svg>
 <div style="color:${DK}"><div style="font:400 36px B;opacity:.75">มัทฉะที่เราใช้ตลอดปี</div>
  <div class="h"><span style="font:700 112px/1.05 P;letter-spacing:-.02em">314,000</span><span style="font:600 50px P;margin-left:16px">กรัม</span></div>
  <div class="h" style="font:600 42px P;color:#a87a33">เท่ากับ 314 กิโลกรัม</div><div class="h" style="font:400 34px B;margin-top:6px;opacity:.75">เฉลี่ยประมาณ 5 กรัมต่อแก้ว</div></div>
</div>${foot(2,1)}`);
// 3 origins
const card=(img,chip,name,kanji,n)=>`<div style="position:relative;height:310px;border-radius:40px;overflow:hidden;background:url(${ART}${img}.png) center/cover">
 <div style="position:absolute;inset:0;background:linear-gradient(180deg,#152a2066 0%,#152a20e6 78%)"></div>
 <div style="position:absolute;right:30px;top:24px;font:700 64px/1 IPAPGothic;color:#ffffff30">${kanji}</div>
 <div style="position:absolute;left:38px;top:36px;background:${G};color:${DK};font:500 28px P;padding:8px 22px;border-radius:999px;white-space:nowrap">${chip}</div>
 <div class="h" style="--n:${n||'74px'};position:absolute;left:38px;bottom:84px;font:700 var(--n,74px)/1 P;color:${CR}">${name}</div>
 <div style="position:absolute;left:38px;bottom:34px;display:flex;align-items:center;gap:16px;color:${CR};font:400 34px IPAPGothic"><span style="width:44px;height:4px;background:${G};display:inline-block"></span>${kanji}</div></div>`;
S.push(`<div class="bg" style="background:${CR}"></div><div class="abs" style="right:-260px;top:-330px;width:720px;height:720px;border-radius:50%;background:${SG}"></div>${bar(3,0)}
<div class="abs" style="left:92px;top:150px;color:${DK}">
 <div class="eb" style="color:#a87a33">ต้นกำเนิดมัทฉะ HIBI</div>
 <div class="h" style="font:700 84px/1.22 P;margin-top:22px">นำเข้ามัทฉะจาก<br>4 แหล่งปลูกของญี่ปุ่น</div>
</div>
<div class="abs" style="left:92px;right:92px;top:460px;display:grid;grid-template-columns:1fr 1fr;gap:28px">
 ${card('yame','เกาะคิวชู · Fukuoka','Yame','八女')}${card('uji','คันไซ · Kyoto','Uji','宇治')}
 ${card('kagoshima','เกาะคิวชู','Kagoshima','鹿児島','62px')}${card('shizuoka','ภาคชูบุ','Shizuoka','静岡')}
</div>
<div class="abs" style="left:92px;top:1150px;font:400 36px B;color:${DK};white-space:nowrap">จาก 4 แหล่งปลูกมัทฉะชื่อดัง สู่แก้วของคุณที่ HIBI</div>${foot(3,0)}`);
// 4 top drinks
S.push(`<div class="bg" style="background-image:url(${ART}latte.png)"></div>
<div class="bg" style="background:linear-gradient(180deg,#1a2f2400 0%,#1a2f2400 30%,#1a2f24b3 52%,#1a2f24 70%)"></div>${bar(4,1)}
<div class="abs" style="left:92px;top:140px;color:${CR}">
 <div class="eb">แก้วที่ถูกสั่งมากที่สุด</div>
 <div class="h" style="font:700 80px/1.12 P;margin-top:22px">Matcha Latte<br>(Milk Whisk)</div>
 <div class="h" style="margin-top:12px"><span style="font:700 150px/1 P;color:${G};letter-spacing:-.02em">6,612</span><span style="font:600 70px P;margin-left:18px">แก้ว</span></div>
 <div class="h" style="font:400 38px B;margin-top:18px">ราว 1 ใน 5 ของเครื่องดื่มทั้งหมด <b style="font:700 40px P;color:${G}">20.8%</b></div>
</div>
<div class="abs" style="left:92px;right:92px;top:690px">${rows([['Matcha Latte (Milk Whisk)','6,612','20.8',100],['Hibi Cold Whisk Latte','5,110','16.1',77.3],['Clear Matcha Coconut','3,784','11.9',57.2],['Coconut on Cloud','2,573','8.1',38.9],['Yame Saemidori','1,530','4.8',23.1]],'แก้ว',1)}
 <div style="font:400 30px B;color:${CR};opacity:.7;margin-top:-4px">ประมาณการตลอดปี (1 เม.ย. – 10 ธ.ค. 2026)</div></div>${foot(4,1)}`);
// 5 top pastries
S.push(`<div class="bg" style="background-image:url(${ART}shiopan.png)"></div>
<div class="bg" style="background:linear-gradient(180deg,#f6f1e800 0%,#f6f1e800 28%,#f6f1e8cc 46%,#f6f1e8 62%)"></div>${bar(5,0)}
<div class="abs" style="left:92px;top:140px;color:${DK}">
 <div class="eb" style="color:#a87a33">ขนมคู่ใจ</div>
 <div class="h" style="font:700 88px/1.12 P;margin-top:22px">Classic<br>Shio Pan</div>
 <div class="h" style="margin-top:12px"><span style="font:700 150px/1 P;letter-spacing:-.02em">2,380</span><span style="font:600 70px P;margin-left:18px">ชิ้น</span></div>
 <div class="h" style="font:400 38px B;margin-top:18px">ราว 2 ใน 10 ของขนมทั้งหมด <b style="font:700 40px P;color:#a87a33">22.6%</b></div>
</div>
<div class="abs" style="left:92px;right:92px;top:690px">${rows([['Classic Shio Pan','2,380','22.6',100],['Tiramisu Matcha (Homemade)','1,806','17.2',75.9],['Mochi Butter Bun','1,628','15.5',68.4],['Premium Banana Cheese Cake','1,271','12.1',53.4],['Noisette Financier','882','8.4',37.1]],'ชิ้น',0)}
 <div style="font:400 30px B;color:${DK};opacity:.65;margin-top:-4px">ประมาณการตลอดปี (1 เม.ย. – 10 ธ.ค. 2026)</div></div>${foot(5,0)}`);

// 6 milk vs coconut
S.push(`<div class="bg" style="background:#1a2f24"></div><div class="bg" style="top:280px;bottom:-280px;background-image:url(${ART}milkcoco.png)"></div>
<div class="bg" style="background:linear-gradient(180deg,#1a2f24 0%,#1a2f24f0 44%,#1a2f2400 66%,#1a2f2400 86%,#1a2f24b3 100%)"></div>${bar(6,1)}
<div class="abs" style="left:92px;right:92px;top:140px;color:${CR}">
 <div class="eb">ศึกแห่งปี</div>
 <div class="h" style="font:700 96px/1.1 P;margin-top:18px">ทีมนม <span style="color:${G};font-size:64px">vs</span> ทีมมะพร้าว</div>
 <div style="display:flex;justify-content:space-between;margin-top:36px;white-space:nowrap">
  <div><div style="font:500 34px P;color:${SG}">ทีมนม</div><div><span style="font:700 120px/1 P">11,722</span><span style="font:600 44px P;margin-left:12px">แก้ว</span></div></div>
  <div style="text-align:right"><div style="font:500 34px P;color:${G}">ทีมมะพร้าว</div><div><span style="font:700 120px/1 P;color:${G}">6,356</span><span style="font:600 44px P;margin-left:12px">แก้ว</span></div></div></div>
 <div style="display:flex;height:22px;border-radius:11px;overflow:hidden;margin-top:26px"><div style="width:64.8%;background:${SG}"></div><div style="flex:1;background:${G}"></div></div>
 <div style="display:flex;justify-content:space-between;font:500 30px P;margin-top:10px;opacity:.85"><span>65%</span><span>35%</span></div>
 <div style="margin-top:34px;display:flex;align-items:center;gap:14px;white-space:nowrap"><span style="font:600 34px P;color:${G};margin-right:6px">ท็อปปิ้งฮิต</span>
  ${['Crispy Coco','Matcha Cloud','Milk Mochi'].map(t=>`<span style="font:500 30px P;background:#ffffff1c;border:2px solid #ffffff33;padding:8px 22px;border-radius:999px">${t}</span>`).join('')}</div>
 <div style="font:400 28px B;opacity:.7;margin-top:16px">ประมาณการตลอดปี (1 เม.ย. – 10 ธ.ค. 2026)</div>
</div>
${foot(6,1)}`);
// 7 peaks
S.push(`<div class="bg" style="background:#1a2f24"></div><div class="bg" style="left:170px;right:-170px;background-image:url(${ART}june.png)"></div>
<div class="bg" style="background:linear-gradient(100deg,#1a2f24 0%,#1a2f24 22%,#1a2f24e0 48%,#1a2f2400 74%)"></div>${bar(7,1)}
<div class="abs" style="left:92px;top:150px;color:${CR}">
 <div class="eb">จุดสูงสุดของปี</div>
 <div style="font:400 32px B;opacity:.75;margin-top:8px">1 เม.ย. – 10 ธ.ค. 2026</div>
 <div style="font:500 38px P;margin-top:60px;color:${SG}">เดือนที่คึกคักที่สุด</div>
 <div class="h" style="font:700 230px/1.05 P;color:${G}">มิ.ย.</div>
 <div class="h" style="font:600 60px P;margin-top:-6px">มิถุนายน</div>
 <div style="display:flex;align-items:center;gap:40px;margin-top:80px">
  <div style="width:220px;height:240px;border-radius:32px;overflow:hidden;background:${CR};box-shadow:0 20px 40px #0007;text-align:center">
   <div style="background:${G};color:${DK};font:600 38px/70px P">มิ.ย.</div><div style="font:700 130px/170px P;color:${DK}">12</div></div>
  <div><div style="font:500 38px P;color:${SG}">วันที่พีกที่สุด</div><div class="h" style="font:700 64px/1.2 P">ศุกร์ 12 มิ.ย.</div></div>
 </div>
</div>${foot(7,1)}`);
// 8 branches
const bc=(top,body)=>`<div class="abs" style="left:92px;right:92px;top:${top}px;height:255px;border-radius:40px;padding:0 50px;display:flex;align-items:center;gap:44px;${body[0]}">${body[1]}</div>`;
S.push(`<div class="bg" style="background:${CR}"></div><div class="abs" style="right:-260px;top:-330px;width:720px;height:720px;border-radius:50%;background:${SG}"></div>${bar(8,0)}
<div class="abs" style="left:92px;top:140px;color:${DK}"><div class="eb" style="color:#a87a33">5 สาขาของเรา</div>
 <div class="h" style="font:700 84px/1.2 P;margin-top:16px">สาขาแห่งปี</div></div>
${bc(360,[`background:${DK};color:${CR}`,`<svg width="190" height="190" style="flex:none;margin:0 55px" viewBox="0 0 42 42"><circle cx="21" cy="21" r="15.9" fill="none" stroke="#ffffff22" stroke-width="5"/><circle cx="21" cy="21" r="15.9" fill="none" stroke="${G}" stroke-width="5" stroke-dasharray="30 70" stroke-dashoffset="25" stroke-linecap="round"/><text x="21" y="24.5" text-anchor="middle" font-family="P" font-weight="700" font-size="10" fill="${CR}">3/10</text></svg>
 <div><div style="font:500 34px P;color:${G}">สาขาอันดับ 1</div><div class="h" style="font:700 88px/1.15 P">สามย่าน</div><div style="font:400 32px B;opacity:.85">ราว 3 ใน 10 ของยอดทั้งปี</div></div>`])}
${bc(645,[`background:#fff;color:${DK};box-shadow:0 14px 40px #20393014`,`<div class="h" style="font:700 104px/1 P;color:#a87a33;width:300px;flex:none">+38%</div>
 <div><div style="font:500 34px P;opacity:.7">โตเร็วที่สุด</div><div class="h" style="font:700 80px/1.15 P">นาคนิวาส 48</div></div>`])}
${bc(930,[`background:${SG};color:${DK}`,`<div style="width:300px;flex:none;text-align:center"><div class="h" style="font:700 140px/1 P">29</div><div style="font:600 34px P">วันติด</div></div>
 <div><div style="font:500 34px P;opacity:.7">สตรีคยาวที่สุด</div><div class="h" style="font:700 72px/1.15 P">นวมินทร์ 111</div><div style="font:400 32px B;opacity:.8">คึกคักต่อเนื่อง 29 วัน</div></div>`])}
${foot(8,0)}`);
// 9 thanks
S.push(`<div class="bg" style="background:#1a2f24"></div><div class="bg" style="top:200px;bottom:-200px;background-image:url(${ART}cheers.png)"></div>
<div class="bg" style="background:linear-gradient(180deg,#1a2f24 0%,#1a2f24 36%,#1a2f2400 62%,#1a2f2400 84%,#1a2f24d9 100%)"></div>${bar(9,1)}
<div class="abs" style="left:92px;right:92px;top:140px;color:${CR}">
 <div class="eb">HIBI Wrapped 2026</div>
 <div class="h" style="font:700 120px/1.1 P;margin-top:22px">ขอบคุณทุกแก้ว</div>
 <div class="h" style="font:700 120px/1.1 P;color:${G}">ในปี 2026</div>
 <div style="font:400 38px/1.5 B;margin-top:26px;opacity:.9">ที่ทำให้ปีนี้ของ HIBI มีความหมาย<br>เจอกันอีกในปีหน้านะ</div>
 <div style="font:600 36px P;color:${G};margin-top:22px">#HIBIWrapped #HIBIMatchaCafe</div>
</div>${foot(9,1)}`);

(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1350},deviceScaleFactor:1});
 for(let i=0;i<S.length;i++){const hf=`${OUT}/.slide.html`;fs.writeFileSync(hf,`<html><head><meta charset="utf-8"><style>${base}</style></head><body>${S[i]}</body></html>`);await p.goto('file://'+hf,{waitUntil:'load'});
  await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(150);
  await p.screenshot({path:`${OUT}/wrapped_${String(i+1).padStart(2,'0')}.png`});}
 fs.unlinkSync(`${OUT}/.slide.html`);await b.close();console.log('ok',S.length)})();
