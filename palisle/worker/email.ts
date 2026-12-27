import { bodyOf, Refused, type Env } from './http';

type Profile = { subject: string; name: string; validSince: number };
const ROOT = 'https://identitytoolkit.googleapis.com/v1/accounts:';

export async function emailFlow(request: Request, env: Env): Promise<Profile | undefined> {
  const key = env.FIREBASE_AUTH_KEY;
  if (!key) throw new Refused(503, 'email-disabled');
  const body = await bodyOf(request);
  const action = body.action;
  if (!['login','register','reset','verify'].includes(String(action))) throw new Refused(400,'action');
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Refused(400,'email');
  const password = body.password;
  if (action !== 'reset' && (typeof password !== 'string' || password.length < 8 || password.length > 128)) throw new Refused(400,'password');
  const limited = await env.DOOR.limit({key:'email:' + (request.headers.get('CF-Connecting-IP') ?? 'local')});
  if (!limited.success) throw new Refused(429,'slow down');

  async function send(method: string, value: object): Promise<Record<string,unknown> | null> {
    const response = await fetch(ROOT + method + '?key=' + encodeURIComponent(key!), {
      method:'POST', redirect:'error', headers:{'Content-Type':'application/json'}, body:JSON.stringify(value),
      signal:AbortSignal.timeout(8000),
    });
    if (response.status===429 || response.status>=500) throw new Refused(503,'email-unavailable');
    return response.ok ? await response.json<Record<string,unknown>>() : null;
  }
  if (action === 'reset') {
    await send('sendOobCode',{requestType:'PASSWORD_RESET', email});
    return;
  }
  const auth = await send(action === 'register' ? 'signUp' : 'signInWithPassword',{email,password,returnSecureToken:true});
  if (action === 'register' || action === 'verify') {
    if (typeof auth?.idToken === 'string') {
      if (!(await send('sendOobCode',{requestType:'VERIFY_EMAIL',idToken:auth.idToken}))) throw new Refused(503,'email-unavailable');
    }
    return;
  }
  if (!auth || typeof auth.idToken !== 'string' || typeof auth.localId !== 'string') throw new Refused(401,'credentials');
  const account = await send('lookup',{idToken:auth.idToken});
  const rows = account?.users;
  const user = Array.isArray(rows) && rows.length===1 ? rows[0] as Record<string,unknown> : undefined;
  if (!user || user.localId !== auth.localId || user.disabled === true) throw new Refused(401,'credentials');
  if (user.emailVerified !== true) throw new Refused(403,'email-unverified');
  return {subject:auth.localId,name:typeof user.displayName==='string'?user.displayName:'',validSince:Number(user.validSince)*1000 || 0};
}
