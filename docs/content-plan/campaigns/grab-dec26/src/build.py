# Grab promo images for LINE OA (1040x1040). Run: python3 src/build.py
import glob, os, re, subprocess
D = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
F = ''
for f in sorted(glob.glob('/root/.fonts/*.woff2')):
    m = re.match(r'(Prompt|IBMPlexSansThai)-(\d+)-(thai|latin)\.woff2', os.path.basename(f))
    if m:
        n = 'Prompt' if m[1] == 'Prompt' else 'IBM Plex Sans Thai'
        F += f"@font-face{{font-family:'{n}';font-weight:{m[2]};src:url('file://{f}') format('woff2');}}\n"

CSS = F + """
*{box-sizing:border-box;margin:0}
body{width:1040px;height:1040px;overflow:hidden;font-family:'IBM Plex Sans Thai',sans-serif;color:#1f3318}
.bg{position:absolute;inset:0;background:radial-gradient(circle at 85% 8%,#fff6d6 0,#fff6d6 120px,transparent 121px),linear-gradient(160deg,#f6f3e6 0%,#e9f1df 100%)}
.dots{position:absolute;inset:0;background-image:radial-gradient(#cfe0c0 2px,transparent 2.5px);background-size:34px 34px;opacity:.55}
.kick{font-family:Prompt;font-weight:600;letter-spacing:3px;font-size:22px;color:#4f7a3a}
.grab{display:inline-block;background:#00a650;color:#fff;font-family:Prompt;font-weight:700;border-radius:14px;padding:2px 18px}
h1{font-family:Prompt;font-weight:700;font-size:64px;line-height:1.12;color:#243e1b}
.card{background:#fff;border-radius:26px;box-shadow:0 6px 0 #d4e2c6;display:flex;align-items:center;gap:20px;padding:24px 28px}
.amt{font-family:Prompt;font-weight:700;color:#e0352b;line-height:1}
.br{font-family:Prompt;font-weight:700;font-size:31px;color:#243e1b;line-height:1.15}
.mn{font-size:24px;color:#3d5a33;font-weight:600}
.dy{font-size:22px;color:#6b7f62}
.pin{font-size:30px}
.foot{position:absolute;left:0;right:0;bottom:26px;text-align:center;font-size:19px;color:#6b7f62}
"""

def page(body):
    return f"<!DOCTYPE html><html lang='th'><head><meta charset='utf-8'><style>{CSS}</style></head><body><div class='bg'></div><div class='dots'></div>{body}</body></html>"

def card(branch, off, mn, days):
    return f"""<div class='card'>
  <div style='width:168px;text-align:center'><div class='mn' style='font-size:20px'>ลดค่าส่ง</div><div class='amt' style='font-size:74px'>฿{off}</div></div>
  <div style='width:3px;align-self:stretch;background:#e7eedf;border-radius:2px'></div>
  <div style='flex:1'><div class='br'><span class='pin'>📍</span> {branch}</div>
    <div class='mn'>เมื่อสั่งขั้นต่ำ ฿{mn}</div><div class='dy'>{days}</div></div></div>"""

delivery = page(f"""
<div style='position:absolute;left:64px;top:56px;right:300px'>
  <div class='kick'>HIBI MATCHA CAFE · DECEMBER</div>
  <h1 style='margin-top:10px'>สั่งผ่าน <span class='grab'>Grab</span><br>ลดค่าส่งทั้งเดือน 🛵</h1>
  <div style='font-size:26px;margin-top:12px;color:#3d5a33;font-weight:600'>1–31 ธ.ค. 2569 · ทุกช่วงเวลาที่ร้านเปิด</div>
</div>
<img src='file://{D}/art/pose-thumbs.webp' style='position:absolute;right:26px;top:40px;width:300px'>
<div style='position:absolute;left:56px;right:56px;top:372px;display:flex;flex-direction:column;gap:28px'>
  {card('ลาดพร้าว 107', 20, 249, 'ทุกวัน')}
  {card('นาคนิวาส 48 · สะพานควาย', 15, 189, 'ทุกวัน')}
  {card('สามย่าน', 15, 179, 'จันทร์–เสาร์ <b>(ไม่รวมวันอาทิตย์)</b>')}
</div>
<div class='foot'>ค้นหา <b>HIBI Matcha Cafe</b> ในแอป Grab · เงื่อนไขเป็นไปตามที่แอป Grab กำหนด</div>
""")

financier = page(f"""
<div style='position:absolute;left:64px;top:56px;right:64px'>
  <div class='kick'>HIBI MATCHA CAFE · สาขานาคนิวาส 48</div>
  <h1 style='margin-top:10px;font-size:66px'>Noisette Financier</h1>
  <div style='font-size:30px;font-weight:600;color:#3d5a33;margin-top:2px'>สั่งผ่านแอป Grab ลดทุกชิ้น 🍵</div>
</div>
<div style='position:absolute;left:0;right:0;top:250px;height:420px;display:flex;align-items:center;justify-content:center'>
  <div style='position:absolute;width:640px;height:340px;border-radius:50%;background:#fff;box-shadow:0 8px 0 #d4e2c6;top:60px'></div>
  <img src='file://{D}/art/financier.png' style='position:relative;width:600px;filter:drop-shadow(0 14px 18px rgba(80,50,10,.25))'>
</div>
<div style='position:absolute;right:70px;top:250px;width:210px;height:210px;border-radius:50%;background:#e0352b;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;transform:rotate(-8deg);box-shadow:0 6px 0 #a8231b'>
  <div style='font-family:Prompt;font-weight:600;font-size:30px;line-height:1'>ลด</div>
  <div style='font-family:Prompt;font-weight:700;font-size:78px;line-height:1'>฿8</div>
  <div style='font-family:Prompt;font-weight:600;font-size:26px;line-height:1.1'>ต่อชิ้น</div></div>
<img src='file://{D}/art/pose-hug.webp' style='position:absolute;right:28px;bottom:58px;width:250px'>
<div style='position:absolute;left:56px;right:290px;top:720px;display:flex;flex-direction:column;gap:16px'>
  <div class='card' style='padding:16px 24px;gap:14px'><span class='pin'>🛵</span><div class='mn'>เดลิเวอรี่ และ รับเองที่ร้าน · <b>ไม่มีขั้นต่ำ</b></div></div>
  <div class='card' style='padding:16px 24px;gap:14px'><span class='pin'>🗓️</span><div class='mn'>วันนี้ – 1 พ.ค. 2570</div></div>
</div>
<div class='foot'>เฉพาะสาขานาคนิวาส 48 ในแอป Grab · เงื่อนไขเป็นไปตามที่แอป Grab กำหนด</div>
""")

os.makedirs(f'{D}/out', exist_ok=True)
for name, html in [('01_grab_delivery', delivery), ('02_grab_financier', financier)]:
    open(f'{D}/src/{name}.html', 'w').write(html)
js = f"""const {{chromium}}=require('playwright');(async()=>{{const b=await chromium.launch();const p=await b.newPage({{viewport:{{width:1040,height:1040}}}});
for(const n of ['01_grab_delivery','02_grab_financier']){{await p.goto('file://{D}/src/'+n+'.html');await p.waitForTimeout(700);await p.screenshot({{path:'{D}/out/'+n+'.png'}})}}await b.close()}})();"""
subprocess.run(['node', '-e', js], check=True)
print('done')
