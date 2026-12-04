// Языки интерфейса. Исходный текст программы — русский; здесь он заменяется на выбранный язык.
// Словарь — в i18n_data.js (строка → переводы), уроки на английском — в lessons_en.js.
// Переводчик следит за страницей: любой новый текст (окна, подсказки, сообщения) переводится сам.
// Смена языка перезапускает страницу.
window.I18N = (() => {
  const LANGS = [
    ['ru', 'Русский'], ['en', 'English'], ['zh', '中文'], ['ja', '日本語'], ['ko', '한국어'], ['es', 'Español'],
    ['pt', 'Português'], ['fr', 'Français'], ['de', 'Deutsch'], ['it', 'Italiano'], ['tr', 'Türkçe'], ['ar', 'العربية'],
  ];
  const ORDER = ['en', 'zh', 'ja', 'ko', 'es', 'pt', 'fr', 'de', 'it', 'tr', 'ar'];
  const KEY = 'jazz.lang';
  const norm = s => String(s).replace(/\s+/g, ' ').trim();
  function detect() {
    const nav = (navigator.languages || [navigator.language || 'ru']).map(x => String(x).slice(0, 2).toLowerCase());
    for (const c of nav) { if (c === 'uk' || c === 'be' || c === 'kk') return 'ru'; if (LANGS.some(l => l[0] === c)) return c; }
    return 'en';
  }
  let lang = 'ru';
  try { lang = localStorage.getItem(KEY) || detect(); } catch (e) { lang = detect(); }
  if (!LANGS.some(l => l[0] === lang)) lang = 'en';
  const idx = ORDER.indexOf(lang);
  const D = new Map(), PAT = [];
  const cyr = /[А-Яа-яЁё]/;
  function add(rows) { for (const r of rows) D.set(norm(r[0]), r.slice(1)); }
  function pat(rows) { for (const [re, en, loc] of rows) PAT.push([re, en, loc || {}]); }
  function word(k) { const row = D.get(k); return row ? (row[idx] || row[0] || null) : null; }
  // кусок строки: перевод, если он есть, иначе как было
  const part = g => (g && cyr.test(g) ? (look(norm(g)) ?? g) : g);
  // шаблон: $1…$9 — найденные куски (тоже переводятся), {слово} — слово из словаря
  const fill = (t, m) => t.replace(/\$(\d)/g, (_, i) => part(m[+i] == null ? '' : m[+i])).replace(/\{([^{}]+)\}/g, (_, w) => word(norm(w)) ?? w);
  function look(k, deep) {
    const w = word(k); if (w != null) return w;
    for (const [re, en, loc] of PAT) { const m = k.match(re); if (m) return fill(loc[lang] || en, m); }
    if (deep) return null;
    // составные строки: «A · B» и «Подпись: значение»
    if (k.includes(' · ')) { const ps = k.split(' · '), tr = ps.map(p => (cyr.test(p) ? (look(p) ?? p) : p)); if (tr.some((x, i) => x !== ps[i])) return tr.join(' · '); }
    const c = k.indexOf(': ');
    if (c > 0 && c < 40) { const h = word(k.slice(0, c + 1)); if (h != null) return h + ' ' + part(k.slice(c + 2)); }
    return null;
  }
  // перевод строки с сохранением пробелов по краям; непереведённое остаётся как есть
  function T(s) {
    if (lang === 'ru' || s == null) return s;
    const str = String(s); if (!cyr.test(str)) return str;
    const k = norm(str), v = look(k);
    if (v == null) return str;
    const lead = str.match(/^\s*/)[0], tail = str.match(/\s*$/)[0];
    return lead + v + (tail.length && lead !== str ? tail : '');
  }
  const ATTRS = ['title', 'placeholder', 'label', 'aria-label'];
  const skip = x => x.hasAttribute('data-noi18n') || x.tagName === 'SCRIPT' || x.tagName === 'STYLE';
  const FILTER = { acceptNode: x => x.nodeType === 1 && skip(x) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT };
  function fixText(x) { const v = x.nodeValue; if (cyr.test(v)) { const t = T(v); if (t !== v) x.nodeValue = t; } }
  function fixAttr(x, a) { const v = x.getAttribute(a); if (v && cyr.test(v)) { const t = T(v); if (t !== v) x.setAttribute(a, t); } }
  function node(n) {
    if (n.nodeType === 3) { const p = n.parentElement; if (p && !p.closest('[data-noi18n]')) fixText(n); return; }
    if (n.nodeType !== 1 || n.closest('[data-noi18n]') || skip(n)) return;
    for (const a of ATTRS) fixAttr(n, a);
    const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, FILTER);
    for (let x = w.nextNode(); x; x = w.nextNode()) { if (x.nodeType === 3) fixText(x); else for (const a of ATTRS) fixAttr(x, a); }
  }
  function start() {
    document.documentElement.lang = lang;
    if (lang === 'ru') return;
    document.title = T(document.title);
    node(document.body);
    new MutationObserver(list => {
      for (const m of list) {
        if (m.type === 'childList') m.addedNodes.forEach(node);
        else if (m.type === 'characterData') node(m.target);
        else if (m.type === 'attributes' && !m.target.closest('[data-noi18n]')) fixAttr(m.target, m.attributeName);
      }
    }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  function set(l) { try { localStorage.setItem(KEY, l); } catch (e) { /* ignore */ } location.reload(); }
  return { LANGS, get lang() { return lang; }, T, add, pat, start, set, size: () => D.size, name: l => (LANGS.find(x => x[0] === l) || LANGS[1])[1] };
})();
