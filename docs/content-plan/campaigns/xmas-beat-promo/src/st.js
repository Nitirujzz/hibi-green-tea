const {chromium}=require('playwright');const path=require('path'),fs=require('fs');const G=path.resolve(__dirname,'../../matcha-beat/xmas4');
(async()=>{const b=await chromium.launch();const c=await b.newContext({viewport:{width:540,height:960},deviceScaleFactor:2});
const p=await c.newPage();const cdp=await c.newCDPSession(p);
for(const v of [{deviceScaleFactor:2},{deviceScaleFactor:2,scale:2},{deviceScaleFactor:1,scale:2}]){
 await cdp.send('Emulation.setDeviceMetricsOverride',{width:540,height:960,mobile:true,...v});
 await p.goto('file://'+G+'/index.html');await p.waitForTimeout(800);
 const got=new Promise(r=>cdp.once('Page.screencastFrame',f=>r(f)));await cdp.send('Page.startScreencast',{format:'jpeg',quality:90,maxWidth:1080,maxHeight:1920});
 const f=await got;await cdp.send('Page.stopScreencast');const buf=Buffer.from(f.data,'base64');fs.writeFileSync('/tmp/claude-0/-home-user-hibi-green-tea/0cebb280-b8ff-52d0-9853-651cb60dec31/scratchpad/st_'+JSON.stringify(v).replace(/\W/g,'')+'.jpg',buf);
 console.log(JSON.stringify(v),buf.readUInt16BE(163),buf.length, f.metadata.deviceWidth, f.metadata.pageScaleFactor)}
await b.close()})();
