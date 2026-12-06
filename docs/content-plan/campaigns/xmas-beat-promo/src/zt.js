const {chromium}=require('playwright');const path=require('path');const G=path.resolve(__dirname,'../../matcha-beat/xmas4');
(async()=>{const b=await chromium.launch();const c=await b.newContext({viewport:{width:1080,height:1920}});
await c.route('**/*',r=>r.request().url().includes('supabase.co')?r.abort():r.continue());
await c.addInitScript(()=>{document.addEventListener('DOMContentLoaded',()=>{document.documentElement.style.zoom='2'})});
const p=await c.newPage();await p.goto('file://'+G+'/index.html');await p.waitForTimeout(1500);
await p.screenshot({path:process.argv[2]+'/z1.png'});await p.click('#go');await p.waitForTimeout(6000);await p.screenshot({path:process.argv[2]+'/z2.png'});await b.close()})();
