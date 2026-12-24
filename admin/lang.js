/* Arc Admin: the two languages, Hinglish (hi) and English (en), like in the client app.
   The Hinglish text in the code is the key: tr('{0} din baaki', 5). en.js has the English for every key; a key without English shows Hinglish.
   Only the admin app's own words change. What goes to a client (WhatsApp messages, welcome message, AI prompt, saved plans) is never translated here. */
import EN from './en.js?v=29968275';
Object.setPrototypeOf(EN, null);   /* tr('constructor') finds nothing */
const KEY = 'arcadm_lang';
export let LANG = (() => { try { return localStorage.getItem(KEY) === 'en' ? 'en' : 'hi'; } catch (e) { return 'hi'; } })();
const mark = () => { document.documentElement.lang = LANG === 'en' ? 'en' : 'hi-Latn'; }; mark();
export function setLang(l) { LANG = l === 'en' ? 'en' : 'hi'; try { localStorage.setItem(KEY, LANG); } catch (e) { } mark(); }
export function tr(k, ...a) {
  const v = LANG === 'en' ? EN[k] : null; if (typeof v === 'function') return v(...a);
  return String(v ?? k.replace(/\|\w+$/, '')).replace(/\{(\d)\}/g, (_, n) => a[n] ?? '');
}
/* text of a constant that must follow the language: made when it is used, not when the file is read */
export const lazy = f => ({ toString: f });
