// Transparent 1080x1920 stickers for staff skit #3. usage: node stickers.js <outdir>
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const out=path.resolve(process.argv[2]);fs.mkdirSync(out,{recursive:true});
const F=(w,s)=>`@font-face{font-family:P;font-weight:${w};src:url(file:///root/.fonts/Prompt-${w}-${s}.woff2)}`;
const css=[500,600,700].flatMap(w=>[F(w,'thai'),F(w,'latin')]).join('');
const ITEMS=['Ceremonial','Uji','ลาเต้','ไมโครโฟมนุ่มๆ','หวานพอดีๆ','กินแล้วสุขใจ'];
const list=k=>`<div class="card"><div class="hd">ออเดอร์ลูกค้า 📝</div>${ITEMS.slice(0,k).map((t,i)=>`<div class="it${i==k-1?' new':''}"><b>✓</b>${t}</div>`).join('')}</div>`;
const S={
 hook:`<div class="hook">ลูกค้าสั่งละเอียดขนาดนี้…<br><span>บาริสต้าคิดอะไรอยู่?</span></div>`,
 rewind:`<div class="tag" style="top:300px;background:#243e1b;color:#fffaf0">◀◀ ย้อนกลับไปก่อน...</div>`,
 think:`<div class="tag" style="top:250px;background:#fffaf0;color:#243e1b">💭 ในใจบาริสต้า</div>`,
};
for(let k=1;k<=ITEMS.length;k++)S['list'+k]=list(k);
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
for(const [k,h] of Object.entries(S)){
 fs.writeFileSync(path.join(out,'.s.html'),`<html><head><style>${css}html,body{margin:0;background:transparent}
 .tag{position:absolute;left:50%;transform:translateX(-50%);font:600 60px/1.2 P;padding:22px 44px;border-radius:999px;box-shadow:0 10px 30px #0006;white-space:nowrap}
 .hook{position:absolute;top:190px;left:70px;right:130px;text-align:center;font:700 60px/1.25 P;color:#fff;-webkit-text-stroke:0;text-shadow:0 0 14px #000a,0 4px 0 #243e1b,0 -2px 0 #243e1b,3px 0 0 #243e1b,-3px 0 0 #243e1b}
 .hook span{color:#ffd23f}
 .card{position:absolute;top:250px;left:610px;width:340px;background:#fffaf0f2;border-radius:28px;padding:22px 24px;box-shadow:0 10px 30px #0005;font:500 36px/1.3 P;color:#243e1b}
 .hd{font-weight:700;font-size:34px;margin-bottom:10px;border-bottom:3px dashed #24503366;padding-bottom:8px}
 .it{margin:6px 0;white-space:nowrap}.it b{display:inline-block;width:46px;color:#3a8a3a}
 .new{color:#b35c00;font-weight:600}</style></head><body>${h}</body></html>`);
 await p.goto('file://'+path.join(out,'.s.html'));await p.evaluate(()=>document.fonts.ready);
 await p.screenshot({path:path.join(out,k+'.png'),omitBackground:true});}
fs.unlinkSync(path.join(out,'.s.html'));await b.close();console.log('stickers ok')})();
