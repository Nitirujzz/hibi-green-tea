// Record real Xmas Beat gameplay (video via Playwright, game audio via MediaRecorder tap) for the promo Reel.
const {chromium}=require('playwright');const fs=require('fs'),path=require('path');
const G=path.resolve(__dirname,'../../matcha-beat/xmas4'),OUT=path.resolve(__dirname,'cap');fs.mkdirSync(OUT,{recursive:true});
const MODE=process.argv[2]||'hard';
(async()=>{
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
 const c=await b.newContext({viewport:{width:540,height:960},deviceScaleFactor:2});const FR=OUT+'/frames';fs.mkdirSync(FR,{recursive:true});const TS=[];
 await c.addInitScript(()=>{const AC=window.AudioContext;window.AudioContext=function(...a){const x=new AC(...a);
   const d=x.createMediaStreamDestination();const oc=AudioNode.prototype.connect;
   AudioNode.prototype.connect=function(t,...r){if(t===x.destination)oc.call(this,d);return oc.call(this,t,...r)};
   const rec=new MediaRecorder(d.stream,{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:192000});const ch=[];rec.ondataavailable=e=>ch.push(e.data);
   window.__stop=()=>new Promise(res=>{rec.onstop=async()=>{const bl=new Blob(ch);const u=new Uint8Array(await bl.arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));res(btoa(s))};rec.stop()});
   rec.start(250);
   // sync marker: 1 kHz beep + white flash at the same moment
   setTimeout(()=>{const o=x.createOscillator(),g=x.createGain();o.frequency.value=1000;g.gain.value=.5;o.connect(g);g.connect(x.destination);o.start();o.stop(x.currentTime+.08);
     const f=document.createElement('div');f.style.cssText='position:fixed;inset:0;background:#fff;z-index:99999';document.body.appendChild(f);setTimeout(()=>f.remove(),80)},50);
   return x};window.AudioContext.prototype=AC.prototype;window.webkitAudioContext=window.AudioContext});
 await c.route('**/*',async r=>{const u=r.request().url();
   if(u.startsWith('file://')&&u.endsWith('index.html')){let h=fs.readFileSync(G+'/index.html','utf8');
     h=h.replace('function now(){','window.__g=()=>({notes,t:now(),running});function now(){');return r.fulfill({body:h,contentType:'text/html'})}
   if(u.includes('supabase.co'))return r.abort();return r.continue()});
 const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));
 const cdp=await c.newCDPSession(p);let fi=0;cdp.on('Page.screencastFrame',async f=>{const n=String(fi++).padStart(5,'0');fs.writeFileSync(FR+'/'+n+'.jpg',Buffer.from(f.data,'base64'));TS.push([n,f.metadata.timestamp]);cdp.send('Page.screencastFrameAck',{sessionId:f.sessionId}).catch(()=>{})});
 await p.goto('file://'+G+'/index.html');await p.waitForTimeout(1500);
 await p.evaluate(m=>{localStorage.setItem('xb_lvl',m)},MODE);await p.reload();await p.waitForTimeout(1200);
 await p.fill('#nm','Capy').catch(()=>{});await cdp.send('Page.startScreencast',{format:'jpeg',quality:92,maxWidth:1080,maxHeight:1920,everyNthFrame:1});
 await p.waitForTimeout(1500);                       // show start screen a moment
 const T0=Date.now();await p.click('#go');
 // bot: hit each note with small human-like error (mostly PERFECT, a few GREAT)
 await p.evaluate(()=>{const K=['KeyD','KeyF','KeyJ','KeyK'];const done=new Set();let n=0;
   const tick=()=>{const g=window.__g&&window.__g();if(!g||!g.running)return;for(const o of g.notes){if(done.has(o))continue;
     const err=(n%9===4?0.055:(n%5-2)*0.008);if(g.t>=o.t+err){done.add(o);n++;document.body.dispatchEvent(new KeyboardEvent('keydown',{code:K[o.l],bubbles:true}))}else if(o.t>g.t+.2)break}};
   window.__bot=setInterval(tick,3)});
 await p.waitForFunction(()=>!document.getElementById('res').hidden,null,{timeout:180000});
 await p.waitForTimeout(3500);
 const a=await p.evaluate(()=>window.__stop());fs.writeFileSync(OUT+'/game_audio.webm',Buffer.from(a,'base64'));
 const info=await p.evaluate(()=>({acc:document.getElementById('racc').textContent,max:document.getElementById('rmax').textContent,song:document.getElementById('songname').textContent}));
 console.log(JSON.stringify(info));await cdp.send('Page.stopScreencast');await p.waitForTimeout(500);fs.writeFileSync(OUT+'/ts.json',JSON.stringify(TS));await c.close();await b.close();console.log('ok');
})();
