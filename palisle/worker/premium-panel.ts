import { random } from './http';

export function premiumPanel(owner: boolean): Response {
  const nonce = random(18);
  return new Response(`<!doctype html><html lang="th"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Palisle · Premium Sandbox</title>
<style nonce="${nonce}">
:root{font:1rem/1.5 system-ui;color:#243e38;background:#fff8e6}body{max-width:62rem;margin:auto;padding:1rem}
h1{font-size:1.6rem}section,details{padding:1rem;background:#fffdf7;border:1px solid #d8dfca;border-radius:1rem;margin-block:.75rem}
form{display:flex;flex-wrap:wrap;gap:.6rem;align-items:end;margin-block:1rem}label{display:grid;gap:.2rem;min-width:0}
input,select,button{font:inherit;box-sizing:border-box;min-height:44px;border:1px solid #cdd8c4;border-radius:.8rem;padding:.35rem .7rem;max-width:100%}
button{background:#c8e8d6;color:inherit;border:0;border-radius:999px;padding:.35rem 1.1rem;font-weight:600;cursor:pointer}input[type=checkbox]{width:1.4rem;min-height:1.4rem}pre{white-space:pre-wrap;overflow-wrap:anywhere}
li{margin-bottom:.45rem}summary{min-height:44px;cursor:pointer}a{color:#285c4b}nav a{display:inline-block;margin-right:.5rem;padding:.55rem 1.1rem;border-radius:999px;background:#f1ead8;font-weight:600;text-decoration:none}
</style>
<body><h1>Palisle · Premium Sandbox</h1><p>พื้นที่ทดสอบส่วนตัว ทุกรายการเป็นรายการจำลอง</p>
${owner ? '<nav><a href="/office">กลับหลังบ้าน</a> <a href="/api/premium/panel">ดูร้านทดสอบ</a></nav>' : ''}
<p id="status" role="status"></p><main id="panel" aria-label="Premium"></main>
<script nonce="${nonce}">
const owner=${owner}, panel=document.querySelector('#panel'), status=document.querySelector('#status');
const admin='/api/office/premium', sandbox='/api/premium/sandbox';
const titles={launch:'กำหนดวันเริ่มแจกป้าย',settings:'ตั้งค่าร้าน',tester:'บัญชีทดสอบ',product:'สินค้า',price:'ราคา (สตางค์)',offer:'โปรโมชันและโค้ด',grant:'ให้สิทธิ์',revoke:'ถอนสิทธิ์ Beta',renew:'จำลองต่ออายุ',refund:'จำลองคืนเงิน',cancel:'จำลองยกเลิกต่ออายุ',redeem:'แลกโค้ดทดสอบ'};
const labels={day:'วันเปิดตัว (เวลาไทย)',subscription:'รหัสรายการสมาชิกเดิม',id:'รหัสรายการ',user:'รหัสผู้ใช้',product:'รหัสสินค้า',amount:'ราคา (สตางค์)',period:'จำนวนเดือน (0 = ซื้อขาด)',days:'จำนวนวัน',preview:'เปิดร้านให้บัญชีทดสอบ',salesRequested:'บันทึกเจตนาเปิดขาย',enabled:'เปิดในร้านทดสอบ',award:'ให้ Early Islander ถาวร',name:'ชื่อสินค้า',kind:'ประเภท',tier:'ระดับสมาชิก',discount:'ส่วนลด (100 = 1%)',code:'โค้ด (A–Z, 0–9, -)',start:'เริ่ม',end:'สิ้นสุด',max:'จำนวนครั้งสูงสุด'};
function el(tag,text,parent){const node=document.createElement(tag);if(text)node.textContent=text;parent?.append(node);return node;}
async function api(path,body){
 const r=await fetch(path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'});
 const data=await r.json();if(!r.ok)throw Error(data.error||r.status);return data;
}
function actionButton(text,parent,run){
 const btn=el('button',text,parent);btn.type='button';
 btn.onclick=async()=>{btn.disabled=true;try{await run();}catch(e){status.textContent='ทำรายการไม่ได้ · '+e.message;}finally{btn.disabled=false;}};
 return btn;
}
function form(parent,action,spec,defaults={}){
 const f=el('form','',parent), fields=[];
 for(const [key,type] of Object.entries(spec)){
  const lab=el('label',labels[key]||key,f), opts=Array.isArray(type);
  const field=el(opts?'select':'input','',lab);
  if(opts)for(const value of type){const option=el('option',value,field);option.value=value;}
  else field.type=type;
  if(type==='checkbox')field.checked=!!defaults[key];
  else if(defaults[key]!=null)field.value=defaults[key];
  if(!opts&&type!=='checkbox'&&!['code','max','discount'].includes(key))field.required=true;
  fields.push([key,field]);
 }
 actionButton(titles[action],f,async()=>{
  if(!f.reportValidity())return;
  const body={action};
  for(const [key,field] of fields){
   body[key]=field.type==='checkbox'?field.checked:field.type==='number'?(field.value===''?null:field.valueAsNumber):key==='period'?Number(field.value):field.type==='datetime-local'?new Date(field.value).getTime():field.value.trim();
  }
  if(action==='renew') body.id=crypto.randomUUID();
  await api(owner?admin:sandbox,body);await paint();status.textContent=action==='renew'?'รหัสรายการจำลอง '+body.id:'บันทึกแล้ว';
 });
}
function listing(parent,title,data){
 const d=el('details','',parent);el('summary',title+' · '+data.length,d);el('pre',JSON.stringify(data,null,2),d);
}
async function paint(){
 const data=await api(owner?admin:'/api/premium/preview');panel.replaceChildren();
 if(owner){
  const s=el('section','',panel);el('h2','ตั้งค่าและสิทธิ์',s);
  form(s,'settings',{preview:'checkbox',salesRequested:'checkbox'},{preview:data.preview_enabled,salesRequested:data.sales_requested});
  el('p',data.launch?'Early Islander · '+new Date(data.launch.starts_at).toLocaleDateString('th',{timeZone:'Asia/Bangkok'})+' – '+new Date(data.launch.ends_at).toLocaleDateString('th',{timeZone:'Asia/Bangkok'})+' (ไม่รวมวันสิ้นสุด)':'Early Islander · ยังไม่ได้กำหนดวันเปิดตัว',s);
  if(!data.launch||data.launch.starts_at>Date.now())form(s,'launch',{day:'date'});
  form(s,'tester',{user:'text',enabled:'checkbox'});
  form(s,'grant',{id:'text',user:'text',product:'text',days:'number',award:'checkbox'},{days:30});
  form(s,'revoke',{id:'text'});
  const c=el('section','',panel);el('h2','แคตตาล็อกทดสอบ',c);
  form(c,'product',{id:'text',name:'text',kind:['outfit','furniture','theme','profile-frame','story','couple','membership','badge'],tier:['island-plus','supporter'],enabled:'checkbox'});
  form(c,'price',{id:'text',product:'text',amount:'number',period:[0,1,3,12],enabled:'checkbox'});
  form(c,'offer',{id:'text',kind:['promo','gift','redeem','seasonal'],product:'text',code:'text',discount:'number',start:'datetime-local',end:'datetime-local',max:'number',enabled:'checkbox'});
  for(const [key,label] of Object.entries({products:'สินค้า',prices:'ราคา',testers:'บัญชีทดสอบ',offers:'โค้ดและโปรโมชัน',entitlements:'สิทธิ์',orders:'คำสั่งซื้อ',payments:'การชำระ',subscriptions:'สมาชิก',history:'ประวัติ'}))listing(panel,label,data[key]);
 }else{
  const s=el('section','',panel);el('h2','ร้านทดสอบ',s);el('p','สมาชิก '+data.tier+(data.betaTier?' · Beta '+data.betaTier:''),s);
  const list=el('ul','',s);
  for(const row of data.catalog){
   const item=el('li',row.name+(row.price_id?' · '+new Intl.NumberFormat('th',{style:'currency',currency:row.currency}).format(row.minor_units/100)+(row.period_months?' / '+row.period_months+' เดือน':' / ซื้อขาด'):''),list);
   if(row.price_id){
    const id=crypto.randomUUID();
    actionButton('จำลองรายการ',item,async()=>{await api(sandbox,{action:'simulate',id,price:row.price_id});await paint();status.textContent='รหัสรายการจำลอง '+id;});
   }
  }
  if(!data.catalog.length)el('p','ยังไม่มีสินค้าเปิดทดสอบ',s);
  form(s,'redeem',{code:'text'});
  form(s,'renew',{subscription:'text'});
  form(s,'cancel',{id:'text'});form(s,'refund',{id:'text'});
  actionButton('กู้คืนสิทธิ์ทดสอบ',s,async()=>{await api(sandbox,{action:'restore'});await paint();status.textContent='โหลดสิทธิ์ของบัญชีแล้ว';});
  listing(panel,'สิทธิ์ของฉัน',data.entitlements);
 }
}
paint().catch(e=>{status.textContent='เปิดหน้าไม่ได้ · '+e.message;});
</script></body></html>`, { headers: {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Robots-Tag': 'noindex, nofollow',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`,
  } });
}
