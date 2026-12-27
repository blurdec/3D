import type { Members } from '../account';

export async function emailForm(account: Members, at: HTMLElement, done?: () => void): Promise<void> {
  const section = document.createElement('details');
  if (at.nextElementSibling?.hasAttribute('data-email-account')) return;
  section.dataset.emailAccount = '';
  try {
    const r = await fetch('/api/email-account');
    if (!r.ok || !(await r.json() as {enabled?:boolean}).enabled || !at.isConnected || account.user) return;
  } catch { return; }
  if (at.nextElementSibling?.hasAttribute('data-email-account')) return;
  section.innerHTML = `<summary>ใช้อีเมล</summary>
    <form class="form"><label>อีเมล<input type="email" name="email" maxlength="254" required autocomplete="email"></label>
    <label>รหัสผ่าน<input type="password" name="password" maxlength="128" autocomplete="current-password"></label>
    <div class="row"><button class="btn main" name="action" value="login">เข้าสู่ระบบ</button>
    <button class="btn" name="action" value="register">สมัครด้วยอีเมล</button>
    <button class="text" name="action" value="verify">ส่งลิงก์ยืนยันอีกครั้ง</button>
    <button class="text" name="action" value="reset">กู้รหัสผ่าน</button></div>
    <p role="status"></p></form>`;
  at.after(section);
  const form = section.querySelector('form')!, status = form.querySelector('p')!;
  form.onsubmit = async e => {
    e.preventDefault();
    const action = (e.submitter as HTMLButtonElement | null)?.value || 'login';
    const fields = new FormData(form), email = String(fields.get('email')), password = String(fields.get('password'));
    if (action !== 'reset' && password.length < 8) { status.textContent = 'กรอกรหัสผ่านอย่างน้อย 8 ตัว'; return; }
    const buttons = [...form.querySelectorAll('button')]; buttons.forEach(b=>b.disabled=true);
    status.textContent = 'กำลังส่ง';
    try {
      if (await account.email({ action,email,password })) done?.();
      else status.textContent = 'ถ้าส่งได้ ระบบจะส่งลิงก์ไปยังอีเมลนี้';
    } catch (err) {
      status.textContent = (err as {status?:number}).status === 403 ? 'ยืนยันอีเมลจากลิงก์ก่อนเข้าสู่ระบบ' : 'ทำรายการไม่ได้ ตรวจข้อมูลแล้วลองใหม่';
    } finally { buttons.forEach(b=>b.disabled=false); }
  };
}
