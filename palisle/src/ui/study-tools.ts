import type { Save } from '../save';
import type { Sound, Layer } from '../sound';
import { put, under } from '../things';
import { uid } from '../purse';
import { homeOf, HOMES, MENU, reminderSettings, isClock, type Home } from '../study-tools';
import { $, esc, swap } from './dom';

const LABELS: Record<Home,string> = { island:'เกาะของฉัน',plan:'สมุดงาน',radio:'เพลง',friends:'เพื่อน',group:'กลุ่มอ่าน',home:'บ้านของฉัน',me:'บัตรของฉัน',bag:'กระเป๋า' };
export interface FocusTemplate {
  name:string;
  focus:number; short:number; long:number; up:boolean; solo:boolean; once:number;
  subject:string; job:string; audio:string; near:boolean;
  mix: { on: Layer[]; loud: Sound['loud']; song: Sound['song']; hush:boolean };
}
export function setupStudyTools(h: {
  save():Save; commit(patch:Partial<Save>):void; music():string; apply(template:FocusTemplate):void;
}) {
  const body = $('study-tools'), tools = document.querySelector<HTMLElement>('nav.tools')!;
  const write = (key:string,value:unknown):void => h.commit({things:put(h.save().things,key,value,Date.now())});
  const all = () => under(h.save().things,'focus-set:').flatMap(([id,item])=> {
    const t = item as FocusTemplate | null;
    return /^[a-z0-9]{9}$/.test(id) && t && typeof t.name==='string' && t.mix && Array.isArray(t.mix.on)
      ? [{id,t}] : [];
  });
  const opt = (id:Home, selected:Home):string => `<option value="${id}"${id===selected?' selected':''}>${LABELS[id]}</option>`;
  let last = '', drawn = '';
  function paint() {
    const save=h.save(), home=homeOf(save.things), reminders=reminderSettings(save.things);
    const order=home.order.join();
    if (order!==last) {
      last=order;
      for (const key of home.order) {
        const node=tools.querySelector(`[popovertarget="${key}"], [data-tool="${key}"]`);
        if (node) tools.append(node);
      }
    }
    if (!$('times').matches(':popover-open')) return;
    const sets=all();
    const html = `<details data-k="set-box"><summary>ชุดโฟกัส</summary>
      <p class="hint">เก็บเวลา วิชา งาน เพลง เสียง และมุมเกาะที่เลือกอยู่</p>
      <form data-tools="template"><label>ชื่อชุด<input name="name" data-k="template-name" maxlength="45" required></label><button class="btn">บันทึกชุดปัจจุบัน</button></form>
      <ul>${sets.map(({id,t})=>`<li><b>${esc(t.name)}</b> <button class="btn" type="button" data-apply-set="${id}"${save.timer.status!=='idle'?' disabled':''}>ใช้ชุดนี้</button>
      <button class="text" type="button" data-drop-set="${id}">ลบ</button></li>`).join('')}</ul></details>
      <details data-k="reminder-box"><summary>เตือนเรื่องเรียน</summary>
      <form data-tools="reminders"><label><input type="checkbox" name="enabled"${reminders.enabled?' checked':''}> แสดงเตือนในกล่องแจ้งเตือนขณะเปิดเกม</label>
      <label>เริ่มช่วงเงียบ<input type="time" name="from" value="${reminders.from}" required></label>
      <label>สิ้นสุดช่วงเงียบ<input type="time" name="to" value="${reminders.to}" required></label>
      <button class="btn">บันทึกการเตือน</button></form></details>
      <details data-k="home-box"><summary>จัดหน้าแรก</summary>
      <form data-tools="home"><label>หน้าเริ่มต้น<select name="start">${HOMES.map(key=>opt(key,home.start)).join('')}</select></label><button class="btn">บันทึกหน้าเริ่มต้น</button></form>
      <ol>${home.order.map((key,i)=>`<li>${LABELS[key]} <button class="text" type="button" data-home-key="${key}" data-home-shift="-1"${i===0?' disabled':''}>ขึ้น</button>
      <button class="text" type="button" data-home-key="${key}" data-home-shift="1"${i===MENU.length-1?' disabled':''}>ลง</button></li>`).join('')}</ol>
      <button class="btn" type="button" data-home-reset>คืนรูปแบบเดิม</button></details>`;
    if (html===drawn) return;
    const open=[...body.querySelectorAll<HTMLDetailsElement>('details[open]')].map(d=>d.dataset.k);
    drawn=html;
    swap(body,html);
    for(const detail of body.querySelectorAll<HTMLDetailsElement>('details'))detail.open=open.includes(detail.dataset.k);
  }
  body.addEventListener('submit',e=>{
    const form=e.target as HTMLFormElement, fields=new FormData(form), save=h.save();
    e.preventDefault();
    if(form.dataset.tools==='home'){
      const start=HOMES.find(k=>k===fields.get('start'));
      if(start) write('home:layout',{...homeOf(save.things),start});
    } else if(form.dataset.tools==='reminders'){
      const from=fields.get('from'),to=fields.get('to');
      if(isClock(from)&&isClock(to)) write('planner:reminders',{ enabled:fields.get('enabled')!==null,from,to });
    } else if(form.dataset.tools==='template'){
      const name=String(fields.get('name')??'').trim().slice(0,45);
      if(!name) return;
      const { focus,short,long,up,solo,once,sound } = save.settings;
      const t:FocusTemplate={name,focus,short,long,up,solo,once,subject:save.subject,job:save.job,audio:h.music(),near:save.near,
        mix:{on:sound.on,loud:sound.loud,song:sound.song,hush:sound.hush}};
      const same=all().find(row=>row.t.name===name);
      if(!same&&all().length>=20) return;
      write('focus-set:'+(same?.id??uid()),t);
      form.reset();
    }
    paint();
  });
  body.addEventListener('click',e=>{
    const b=(e.target as Element).closest('button');
    if(!b) return;
    const {applySet,dropSet,homeKey,homeShift,homeReset}=b.dataset;
    if(applySet){
      const t=all().find(row=>row.id===applySet)?.t;
      if(t && h.save().timer.status==='idle')h.apply(t);
    } else if(dropSet && all().some(row=>row.id===dropSet)) write('focus-set:'+dropSet,null);
    else if(homeReset!==undefined) write('home:layout',null);
    else if(homeKey){
      const home=homeOf(h.save().things), i=home.order.findIndex(x=>x===homeKey), target=i+Number(homeShift), item=home.order[target];
      if(i<0||!item) return;
      home.order[target]=home.order[i]!;
      home.order[i]=item;
      write('home:layout',home);
    }
    paint();
  });
  $('times').addEventListener('toggle',paint);
  return paint;
}
