// Renders transparent 1080x1920 HUD overlays (original design, no game IP). Safe zone x70-950, y190-1440.
const { chromium } = require('playwright');
const path = require('path');
const OUT = path.join(__dirname, '..', 'hud');
const font = ['400','500','600','700'].map(w => ['thai','latin'].map(s =>
  `@font-face{font-family:P;font-weight:${w};src:url(file:///root/.fonts/Prompt-${w}-${s}.woff2);unicode-range:${s=='thai'?'U+0E00-0E7F':'U+0000-0DFF,U+0E80-FFFF'}}`).join('')).join('');
const css = font + `*{margin:0;box-sizing:border-box}html,body{width:1080px;height:1920px;background:transparent;font-family:P;position:relative;overflow:hidden}
.ab{position:absolute}.sh{text-shadow:0 4px 0 #0b1a10,0 0 18px rgba(0,0,0,.55)}
.map{left:80px;top:1190px;width:230px;height:230px;border-radius:50%;background:radial-gradient(circle,#2c3f33 0,#1a261f 70%);border:6px solid #0e1611;overflow:hidden;box-shadow:0 6px 20px rgba(0,0,0,.5)}
.map i{position:absolute;background:#5d7a66}.pin{position:absolute;left:96px;top:70px;width:38px;height:38px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#b8e07a;border:4px solid #fff}
.me{position:absolute;left:104px;top:150px;width:0;height:0;border-left:13px solid transparent;border-right:13px solid transparent;border-bottom:26px solid #fff}
.clock{right:130px;top:210px;font-size:46px;font-weight:700;color:#fff}
.leaf{right:130px;top:272px;width:300px;height:22px;border-radius:12px;background:rgba(10,20,14,.7);border:3px solid #0e1611;overflow:hidden}.leaf b{display:block;height:100%;background:linear-gradient(90deg,#7fb34a,#c8ef8a)}
.leafl{right:444px;top:266px;width:30px;height:30px;background:#b8e07a;border-radius:0 70% 0 70%;border:3px solid #0e1611}
.sub{left:90px;right:130px;top:1060px;text-align:center;font-size:50px;font-weight:600;color:#fff}.sub em{font-style:normal;color:#b8e07a}
.box{left:90px;top:330px;width:760px;background:rgba(8,14,10,.82);border-left:10px solid #b8e07a;padding:26px 34px;color:#fff;border-radius:6px}
.box small{display:block;font-size:30px;color:#b8e07a;font-weight:600;letter-spacing:2px}.box div{font-size:52px;font-weight:700;line-height:1.25}
.title{left:70px;right:130px;top:300px;text-align:center;color:#fff}.title h1{font-size:150px;font-weight:700;line-height:.95;letter-spacing:4px;color:#b8e07a}.title h1 span{color:#fff}
.title p{font-size:46px;font-weight:600;margin-top:20px}
.big{left:70px;right:130px;top:330px;text-align:center}.big h1{font-size:120px;font-weight:700;color:#b8e07a;line-height:1.05}.big p{font-size:50px;color:#fff;font-weight:600;margin-top:10px}
.cta{left:110px;right:150px;top:1180px;text-align:center;background:#b8e07a;color:#0e1611;border-radius:22px;padding:24px;font-size:46px;font-weight:700;box-shadow:0 8px 0 #0e1611}
.timer{left:0;right:60px;top:420px;text-align:center;font-size:170px;font-weight:700;color:#ff5a4f}
.meter{left:90px;top:360px;width:760px;color:#fff}.meter p{font-size:44px;font-weight:700}.meter .bar{margin-top:14px;height:46px;border-radius:24px;background:rgba(8,14,10,.8);border:5px solid #0e1611;overflow:hidden}.meter .bar b{display:block;height:100%;background:linear-gradient(90deg,#7fb34a,#d9ff9a)}
.item{left:90px;top:1000px;width:760px;display:flex;gap:26px;align-items:center;background:rgba(8,14,10,.85);border:4px solid #b8e07a;border-radius:16px;padding:22px 28px;color:#fff}
.item .ic{width:110px;height:110px;border-radius:14px;background:linear-gradient(#cbe88f,#f5c26b);flex:none}.item small{font-size:30px;color:#b8e07a;font-weight:600}.item div div{font-size:50px;font-weight:700}`;
const base = (fill) => `<div class="ab map"><i style="left:0;top:110px;width:230px;height:18px"></i><i style="left:60px;top:0;width:16px;height:230px"></i><i style="left:150px;top:0;width:12px;height:230px"></i><div class=pin></div><div class=me></div></div>
<div class="ab clock sh">16:47</div><div class="ab leafl"></div><div class="ab leaf"><b style="width:${fill}%"></b></div>`;
const S = {
 s1: base(20) + `<div class="ab title sh"><h1>MATCHA<br><span>CITY</span></h1><p>ภารกิจ: สั่งมัทฉะให้ได้</p></div>`,
 s2: base(20) + `<div class="ab sub sh"><em>Hibi:</em> “ถึงเวลาแล้ว…”</div>`,
 s3: base(20) + `<div class="ab box"><small>ภารกิจใหม่</small><div>สั่งมัทฉะให้ได้<br>ก่อนจะหมดความสดชื่น</div></div>`,
 s4a: base(15) + `<div class="ab sub sh"><em>Hibi:</em> “ขอแก้วที่สดชื่น<br>ที่สุดในเมืองนี้!”</div>`,
 s4b: base(15) + `<div class="ab sub sh"><em>Capy:</em> “…หวานกี่เปอร์เซ็นต์ครับ”</div>`,
 s5: base(15) + `<div class="ab meter sh"><p>ความเข้มข้น · MAX</p><div class=bar><b style="width:100%"></b></div></div>`,
 s6a: base(10) + `<div class="ab timer sh">00:03</div>`,
 s6b: base(8) + `<div class="ab timer sh">00:02</div>`,
 s6c: base(5) + `<div class="ab timer sh">00:01</div>`,
 s7: base(5) + `<div class="ab item"><span class=ic></span><div><small>ได้รับไอเท็ม</small><div>Kirei Yuzu ฿89</div></div></div>`,
 s8: base(100) + `<div class="ab meter sh"><p>ความสดชื่น +100</p><div class=bar><b style="width:100%"></b></div></div>`,
 s9a: `<div class="ab big sh"><h1>ภารกิจสำเร็จ!</h1><p>ความสดชื่น +100</p></div>`,
 s9b: `<div class="ab big sh"><h1>ภารกิจสำเร็จ!</h1><p>ความสดชื่น +100</p></div><div class="ab cta">มาทำภารกิจที่ Hibi Matcha Cafe</div>`,
};
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  for (const [k, h] of Object.entries(S)) {
    const f = `${OUT}/_tmp.html`; require('fs').writeFileSync(f, `<html><head><meta charset=utf-8><style>${css}</style></head><body>${h}</body></html>`);
    await p.goto('file://' + f);
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: `${OUT}/${k}.png`, omitBackground: true });
  }
  require('fs').unlinkSync(`${OUT}/_tmp.html`); await b.close(); console.log('hud ok');
})();
