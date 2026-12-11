// HIBI Wrapped 2026 — LINE OA card-based message images: 9 cards, 1040x1040 (1:1), one big stat per card.
// Card shows small in chat, so text >= ~44px; details go in the card's own title/description fields (see ../line-cards.md).
// usage: node build_line.js  -> ../out/line/card_0N.jpg
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const ROOT=path.resolve(__dirname,'..');const ART='file://'+ROOT+'/art/';const OUT=ROOT+'/out/line';fs.mkdirSync(OUT,{recursive:true});
const F=(fam,file,w)=>`@font-face{font-family:${fam};font-weight:${w};src:url(file:///root/.fonts/${file}.woff2)}`;
const css=[400,500,600,700].flatMap(w=>[F('P',`Prompt-${w}-thai`,w),F('P',`Prompt-${w}-latin`,w)]).join('');
const G='#d4a35a',CR='#f6f1e8',DK='#203a2e',SG='#d9e5d9',BG='#1a2f24';
const base=`${css}*{box-sizing:border-box;margin:0}html,body{width:1040px;height:1040px;overflow:hidden}
body{position:relative;font-family:P;-webkit-font-smoothing:antialiased;background:${BG}}
.bg{position:absolute;inset:0;background-size:cover;background-position:center}.abs{position:absolute}.n{white-space:nowrap}
.tag{position:absolute;left:70px;top:64px;font:600 34px P;color:${G};letter-spacing:.04em}
.mark{position:absolute;right:70px;top:64px;font:600 26px P;letter-spacing:.3em;opacity:.8}`;
const head=(t,dark=1)=>`<div class="tag" style="${dark?'':'color:#a87a33'}">${t}</div><div class="mark" style="color:${dark?CR:DK}">HIBI WRAPPED 2026</div>`;
const C=[];
// 1 cover
C.push(`<div class="bg" style="background:radial-gradient(120% 90% at 20% 10%,#2a3d2c 0%,#1d2f22 55%,#122016 100%)"></div>
<div class="abs" style="right:-120px;bottom:-140px;width:760px;height:950px;background:url(${ART}cover.png) center/cover;-webkit-mask-image:radial-gradient(ellipse 48% 40% at 64% 70%,#000 55%,transparent 100%)"></div>
<div class="abs" style="left:70px;top:90px;color:${CR}"><div style="font:600 40px P;color:${G}">HIBI Matcha Cafe</div>
 <div class="n" style="font:700 230px/1 P;color:${G};margin-top:16px">2026</div>
 <div class="n" style="font:700 150px/1 P;margin-top:10px">HIBI</div><div class="n" style="font:700 150px/1.05 P">Wrapped</div>
 <div class="n" style="font:600 52px P;margin-top:30px">ปีนี้ของเรา กับคุณ</div></div>`);
// 2 cups
C.push(`<div class="bg" style="top:330px;bottom:-330px;background-image:url(${ART}cups.png)"></div>
<div class="bg" style="background:linear-gradient(180deg,${BG} 0%,${BG} 48%,#1a2f2400 75%)"></div>${head('ทั้งปีเราเสิร์ฟไป')}
<div class="abs" style="left:70px;top:150px;color:${CR}"><div class="n" style="font:600 56px P;color:${SG}">ประมาณ</div>
 <div class="n"><span style="font:700 210px/1.05 P;color:${G}">62,884</span><span style="font:600 84px P;margin-left:20px">แก้ว</span></div>
 <div class="n" style="display:inline-block;margin-top:34px;background:${CR};color:${DK};font:600 50px P;padding:16px 40px;border-radius:999px">มัทฉะ 314 กก. · ≈5 กรัม/แก้ว</div></div>`);
// 3 origins
const o=(img,name,x,y,fs)=>`<div class="abs" style="left:${x}px;top:${y}px;width:440px;height:330px;border-radius:36px;overflow:hidden;background:url(${ART}${img}.png) center/cover">
 <div class="bg" style="background:linear-gradient(180deg,#152a2000 30%,#152a20e6 100%)"></div><div class="abs n" style="left:32px;bottom:24px;font:700 ${fs||70}px/1 P;color:${CR}">${name}</div></div>`;
C.push(`<div class="bg" style="background:${CR}"></div>${head('ต้นกำเนิดมัทฉะ HIBI',0)}
<div class="abs n" style="left:70px;top:130px;font:700 76px/1.15 P;color:${DK}">4 แหล่งปลูกญี่ปุ่น</div>
${o('yame','Yame',70,280)}${o('uji','Uji',530,280)}${o('kagoshima','Kagoshima',70,640,62)}${o('shizuoka','Shizuoka',530,640,64)}`);
// 4 top drink
C.push(`<div class="abs" style="right:0;top:0;width:460px;height:1040px;background:url(${ART}latte_crop.png) right top/cover;-webkit-mask-image:linear-gradient(90deg,transparent 0%,#000 30%)"></div>
<div class="bg" style="background:linear-gradient(90deg,#1a2f2400 0%,#1a2f2400 100%)"></div><div class="tag">แก้วที่ถูกสั่งมากที่สุด</div>
<div class="abs" style="left:70px;top:260px;color:${CR}"><div class="n" style="font:700 80px/1.1 P">Matcha Latte</div><div class="n" style="font:600 60px/1.2 P;color:${SG}">(Milk Whisk)</div>
 <div class="n" style="margin-top:40px"><span style="font:700 176px/1 P;color:${G}">6,612</span></div><div class="n" style="font:600 70px P">แก้ว · อันดับ 1</div></div>`);
// 5 top pastry
C.push(`<div class="bg" style="background:${CR}"></div><div class="abs" style="right:0;top:0;width:520px;height:620px;background:url(${ART}shiopan_crop.png) right top/cover;-webkit-mask-image:linear-gradient(90deg,transparent 0%,#000 30%),linear-gradient(0deg,transparent 0%,#000 25%);-webkit-mask-composite:source-in"></div>
<div class="bg" style="background:linear-gradient(90deg,#f6f1e800 0%,#f6f1e800 100%)"></div><div class="tag" style="color:#a87a33">ขนมคู่ใจ</div>
<div class="abs" style="left:70px;top:300px;color:${DK}"><div class="n" style="font:700 88px/1.08 P">Classic<br>Shio Pan</div>
 <div class="n" style="margin-top:36px;font:700 176px/1 P">2,380</div><div class="n" style="font:600 70px P;color:#a87a33">ชิ้น · อันดับ 1</div></div>`);
// 6 milk vs coconut
C.push(`<div class="bg" style="top:280px;bottom:-280px;background-image:url(${ART}milkcoco.png)"></div>
<div class="bg" style="background:linear-gradient(180deg,${BG} 0%,${BG} 52%,#1a2f2400 78%)"></div>${head('ศึกแห่งปี')}
<div class="abs" style="left:70px;right:70px;top:150px;color:${CR}">
 <div style="display:flex;justify-content:space-between" class="n"><div><div style="font:600 54px P;color:${SG}">ทีมนม</div><div style="font:700 150px/1 P">11,722</div></div>
  <div style="text-align:right"><div style="font:600 54px P;color:${G}">ทีมมะพร้าว</div><div style="font:700 150px/1 P;color:${G}">6,356</div></div></div>
 <div style="display:flex;height:30px;border-radius:15px;overflow:hidden;margin-top:34px"><div style="width:64.8%;background:${SG}"></div><div style="flex:1;background:${G}"></div></div>
 <div class="n" style="display:flex;justify-content:space-between;font:600 44px P;margin-top:12px"><span>65%</span><span style="font:500 40px P;opacity:.8">แก้ว (ประมาณการ)</span><span>35%</span></div></div>`);
// 7 peaks
C.push(`<div class="bg" style="left:330px;right:-330px;background-image:url(${ART}june.png)"></div>
<div class="bg" style="background:linear-gradient(90deg,${BG} 0%,${BG} 42%,#1a2f2400 72%)"></div>${head('จุดสูงสุดของปี')}
<div class="abs" style="left:70px;top:170px;color:${CR}"><div class="n" style="font:600 52px P;color:${SG}">เดือนที่คึกคักที่สุด</div>
 <div class="n" style="font:700 260px/1.05 P;color:${G}">มิ.ย.</div>
 <div style="display:flex;align-items:center;gap:34px;margin-top:40px"><div style="width:190px;height:210px;border-radius:30px;overflow:hidden;background:${CR};text-align:center">
  <div style="background:${G};color:${DK};font:600 36px/62px P">มิ.ย.</div><div style="font:700 112px/148px P;color:${DK}">12</div></div>
  <div class="n"><div style="font:500 46px P;color:${SG}">วันพีกที่สุด</div><div style="font:700 66px P">ศุกร์ 12 มิ.ย.</div></div></div></div>`);
// 8 branches
const r=(y,bg,fg,big,lab,name)=>`<div class="abs n" style="left:70px;right:70px;top:${y}px;height:230px;border-radius:36px;background:${bg};color:${fg};display:flex;align-items:center;padding:0 44px;gap:36px">
 <div style="width:290px;flex:none;font:700 ${big[1]}px/1 P;color:${big[2]||fg}">${big[0]}</div><div><div style="font:500 42px P;opacity:.75">${lab}</div><div style="font:700 72px/1.15 P">${name}</div></div></div>`;
C.push(`<div class="bg" style="background:${CR}"></div>${head('สาขาแห่งปี',0)}
${r(150,DK,CR,['3/10',120,G],'อันดับ 1 · ราว 3 ใน 10','สามย่าน')}${r(405,'#fff',DK,['+38%',112,'#a87a33'],'โตเร็วที่สุด','นาคนิวาส 48')}${r(660,SG,DK,['29 วัน',104],'สตรีคยาวที่สุด','นวมินทร์ 111')}`);
// 9 thanks
C.push(`<div class="bg" style="top:300px;bottom:-300px;background-image:url(${ART}cheers.png)"></div>
<div class="bg" style="background:linear-gradient(180deg,${BG} 0%,${BG} 40%,#1a2f2400 70%)"></div>${head('ขอบคุณ')}
<div class="abs" style="left:70px;top:160px;color:${CR}"><div class="n" style="font:700 120px/1.12 P">ขอบคุณทุกแก้ว</div><div class="n" style="font:700 120px/1.12 P;color:${G}">ในปี 2026</div></div>`);

(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1040,height:1040},deviceScaleFactor:1});const hf=OUT+'/.c.html';
 for(let i=0;i<C.length;i++){fs.writeFileSync(hf,`<html><head><meta charset="utf-8"><style>${base}</style></head><body>${C[i]}</body></html>`);
  await p.goto('file://'+hf,{waitUntil:'load'});await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(150);
  await p.screenshot({path:`${OUT}/card_0${i+1}.jpg`,type:'jpeg',quality:90});}
 fs.unlinkSync(hf);await b.close();console.log('ok',C.length)})();
