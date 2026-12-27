/** Only the kind of browser and device, as far as an error depends on it. */
export function browserOf(ua: string): string {
  const os = /iPhone|iPad|iPod/.exec(ua)?.[0] ?? (/Android/.test(ua) ? 'Android' : /CrOS/.test(ua) ? 'ChromeOS' : /Macintosh/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : '?');
  const v = /(?:iPhone OS|CPU OS) (\d+)_(\d+)/.exec(ua) ?? /Android (\d+)()/.exec(ua);
  const app = ([['Line', /\bLine\/(\d+)/], ['Facebook', /\bFBAV\/(\d+)/], ['Instagram', /\bInstagram (\d+)/], ['Edge', /\bEdg(?:e|A|iOS)?\/(\d+)/], ['Samsung', /SamsungBrowser\/(\d+)/], ['Firefox', /(?:Firefox|FxiOS)\/(\d+)/], ['Chrome', /(?:Chrome|CriOS)\/(\d+)/], ['Safari', /Version\/(\d+)[\d.]* (?:Mobile\/\S+ )?Safari/]] as const).flatMap(([n, r]) => { const m = r.exec(ua); return m ? [`${n} ${m[1]}`] : []; })[0] ?? '?';
  return `${os}${v ? ` ${v[1]}${v[2] ? `.${v[2]}` : ''}` : ''} · ${app}`;
}
/** The same without versions, for the list of places someone is signed in. */
export const kindOf = (ua: string): string => browserOf(ua).replace(/ [\d.]+/g, '').slice(0, 40);
