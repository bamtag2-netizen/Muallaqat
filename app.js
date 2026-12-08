/* المعلقات العشر — منطق التطبيق
   حقوق الملكية الفكرية © باسم أبو أنس 2026
   ملف واحد بلا مكتبات خارجية. البيانات في data/muallaqat.json */
'use strict';

/* ========== أدوات عامة ========== */
const $ = (s, r = document) => r.querySelector(s);
const view = $('#view');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const AR_NUM = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);

const store = {
  get(k, def) { try { const v = localStorage.getItem('mu:' + k); return v === null ? def : JSON.parse(v); } catch (e) { return def; } },
  set(k, v) { try { localStorage.setItem('mu:' + k, JSON.stringify(v)); } catch (e) {} }
};
const settings = Object.assign({ theme: 'light', size: 1.45, tash: true, meanings: false }, store.get('settings', {}));
function saveSettings() { store.set('settings', settings); applySettings(); }
function applySettings() {
  document.documentElement.dataset.theme = settings.theme;
  document.documentElement.style.setProperty('--verse', settings.size + 'rem');
}
applySettings();

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 1800);
}

/* ========== تطبيع النص العربي (تخفيف حساسية البحث) ========== */
const TASH = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/;
function normChar(c) {
  if (TASH.test(c)) return '';
  switch (c) {
    case 'أ': case 'إ': case 'آ': case 'ٱ': return 'ا';
    case 'ؤ': return 'و';
    case 'ئ': case 'ى': return 'ي';
    case 'ة': return 'ه';
    case 'ء': return '';
  }
  if (/[ء-ي]/.test(c)) return c;
  if (/[a-zA-Z0-9]/.test(c)) return c.toLowerCase();
  return ' ';
}
/* يعيد النص المطبّع مع خريطة تربط كل حرف بموضعه في النص الأصلي المشكول */
function normMap(s) {
  let t = '', idx = [];
  for (let i = 0; i < s.length; i++) {
    const o = normChar(s[i]);
    if (!o) continue;
    if (o === ' ' && (t === '' || t.endsWith(' '))) continue;
    t += o; idx.push(i);
  }
  if (t.endsWith(' ')) { t = t.slice(0, -1); idx.pop(); }
  return { t, idx };
}
const norm = s => normMap(s).t;
const stripTash = s => s.replace(new RegExp(TASH.source, 'g'), '');

/* تلوين مواضع التطابق في النص المشكول */
function highlight(orig, terms) {
  const plain = settings.tash ? orig : stripTash(orig);
  if (!terms || !terms.length) return esc(plain);
  const { t, idx } = normMap(plain);
  const ranges = [];
  for (const term of terms) {
    if (!term) continue;
    let p = t.indexOf(term);
    while (p !== -1) {
      let a = idx[p], b = idx[p + term.length - 1] + 1;
      while (b < plain.length && TASH.test(plain[b])) b++;
      ranges.push([a, b]);
      p = t.indexOf(term, p + 1);
    }
  }
  if (!ranges.length) return esc(plain);
  ranges.sort((x, y) => x[0] - y[0]);
  const merged = [];
  for (const r of ranges) {
    const last = merged[merged.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]); else merged.push(r.slice());
  }
  let out = '', pos = 0;
  for (const [a, b] of merged) { out += esc(plain.slice(pos, a)) + '<mark>' + esc(plain.slice(a, b)) + '</mark>'; pos = b; }
  return out + esc(plain.slice(pos));
}
const T = s => esc(settings.tash ? s : stripTash(s));

/* ========== البيانات ========== */
let DB = null, POEMS = {}, ALL = [];
async function load() {
  const res = await fetch('muallaqat.json');
  DB = await res.json();
  DB.poems.forEach((P, pi) => {
    POEMS[P.id] = P; P.order = pi + 1;
    P.verses.forEach(v => {
      v.P = P; v.id = P.id + '-' + v.n;
      v.sec = P.sections.find(s => v.n >= s.f && v.n <= s.t) || null;
      v.hay = norm(v.s) + ' ' + norm(v.a);
      v.hayM = norm((v.m || '') + ' ' + (v.r || '') + ' ' + (v.q || ''));
      ALL.push(v);
    });
  });
}

/* ========== المفضلة ========== */
let favs = new Set(store.get('favs', []));
function toggleFav(id) {
  favs.has(id) ? favs.delete(id) : favs.add(id);
  store.set('favs', [...favs]);
  toast(favs.has(id) ? 'أُضيف إلى المفضلة' : 'حُذف من المفضلة');
}

/* ========== بطاقة البيت ========== */
const SRC = { anbari: 'شرح ابن الأنباري', tabrizi: 'شرح التبريزي' };
function verseCard(v, o = {}) {
  const P = v.P, terms = o.terms || [];
  const showM = o.meanings ?? settings.meanings;
  let z = '';
  if (P.seven) {
    if (v.z === 0) z = '<div class="blk"><b>رواية الزوزني:</b>ليس هذا البيت في شرح الزوزني.</div>';
    else if (v.z) {
      const mk = (h, orig) => { let x = esc(settings.tash ? h : stripTash(h)); for (const [tw, zw] of v.z.d) { if (tw && !orig.includes(tw)) continue; const w = esc(settings.tash ? zw : stripTash(zw)); if (w && x.includes(w)) x = x.replace(w, '<span class="diff">' + w + '</span>'); } return x; };
      const altH = mk(v.z.s, v.s) + '<br>' + mk(v.z.a, v.a);
      z = `<div class="blk"><b>الرواية المشهورة المتداولة (الزوزني):</b><div class="alt">${altH}</div></div>`;
    } else z = '<div class="blk"><b>رواية الزوزني:</b>مطابقة لنص التبريزي.</div>';
    if (v.zn) z += `<div class="blk"><b>ملاحظة على رواية الزوزني:</b>${esc(v.zn)}</div>`;
  }
  const fav = favs.has(v.id);
  return `<article class="verse${o.open ? ' open' : ''}" id="v-${v.id}" data-id="${v.id}">
  <div class="v-main" data-act="open">
    <div class="v-num">${AR_NUM(v.n)}</div>
    <div class="v-text"><div class="h1">${highlight(v.s, terms)}</div><div class="h2">${highlight(v.a, terms)}</div></div>
  </div>
  ${o.showPoem ? `<div class="v-meaning small"><a class="res-poem" href="#/poem/${P.id}?v=${v.n}">${esc(P.title)} · البيت ${AR_NUM(v.n)}${v.sec ? ' · ' + esc(v.sec.label) : ''}</a></div>` : ''}
  ${o.match ? `<div class="v-meaning small match"><span class="score" title="درجة التقارب"><i style="width:${o.match.w}%"></i></span><span class="tier t${o.match.tier}">${['', 'تقارب ضعيف', 'تقارب متوسط', 'تقارب قوي'][o.match.tier]}</span><span class="match-badge">${o.match.kind}</span>
    ${o.match.lex.length ? `<div>اللفظ المشترك: ${o.match.lex.map(w => '<b>' + esc(w) + '</b>').join('، ')}</div>` : ''}
    ${o.match.sem.length ? `<div>المعنى المشترك: ${o.match.sem.map(n => '<span class="tag gold">' + esc(n) + '</span>').join(' ')}</div>` : ''}</div>` : ''}
  ${showM && v.m ? `<div class="v-meaning">${o.termsM ? highlight(v.m, o.termsM) : esc(v.m)}</div>` : ''}
  <div class="v-more">
    ${v.m && !showM ? `<div class="blk"><b>المعنى:</b>${esc(v.m)}</div>` : ''}
    ${v.r ? `<div class="blk"><b>الروايات:</b>${esc(v.r)}</div>` : ''}
    ${v.q ? `<div class="blk"><b>أقوال الرواة في الانتحال والزيادة:</b>${esc(v.q)}</div>` : ''}
    ${z}
    ${v.note ? `<div class="blk"><b>ملاحظة:</b>${esc(v.note)}</div>` : ''}
    <div class="src">نص البيت: التبريزي ص ${AR_NUM(v.pg)} · الشرح: ${SRC[v.src]} ص ${AR_NUM(v.sp ?? v.pg)}${v.sec ? ' · الغرض: ' + esc(v.sec.label) : ''}</div>
    <div class="v-actions">
      <button class="btn sm" data-act="fav">${fav ? '<span class="fav-on">★</span> في المفضلة' : '☆ المفضلة'}</button>
      <button class="btn sm" data-act="copy">⧉ نسخ</button>
      <button class="btn sm" data-act="share">↗ مشاركة</button>
      <a class="btn sm" href="#/similar/${P.id}/${v.n}">⇄ أبيات مشابهة</a>
      <a class="btn sm" href="#/card/${P.id}/${v.n}">🖼 بطاقة صورة</a>
      ${'speechSynthesis' in window ? '<button class="btn sm" data-act="speak">🔊 استماع</button>' : ''}
      ${o.showPoem ? `<a class="btn sm" href="#/poem/${P.id}?v=${v.n}">في سياق القصيدة</a>` : ''}
    </div>
  </div>
</article>`;
}
const findVerse = id => { const i = id.lastIndexOf('-'); const P = POEMS[id.slice(0, i)]; return P && P.verses[+id.slice(i + 1) - 1]; };
const verseText = v => `${v.s}   ${v.a}\n— ${v.P.poet}، ${v.P.title}، البيت ${v.n}`;

view.addEventListener('click', async e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const card = el.closest('.verse'); const v = card && findVerse(card.dataset.id);
  const act = el.dataset.act;
  if (act === 'open') { if (window.getSelection().toString()) return; card.classList.toggle('open'); }
  else if (act === 'fav') { toggleFav(v.id); card.outerHTML = verseCard(v, { open: true, showPoem: !!card.querySelector('.res-poem') }); }
  else if (act === 'copy') { try { await navigator.clipboard.writeText(verseText(v)); toast('نُسخ البيت'); } catch (err) { toast('تعذّر النسخ'); } }
  else if (act === 'share') {
    if (navigator.share) navigator.share({ text: verseText(v), url: location.href.split('#')[0] + `#/poem/${v.P.id}?v=${v.n}` }).catch(() => {});
    else { try { await navigator.clipboard.writeText(verseText(v)); toast('نُسخ للمشاركة'); } catch (err) {} }
  }
  else if (act === 'speak') speakVerse(v, el);
});


/* ========== الاستماع (نطق الجهاز) ========== */
let arVoice = null;
function pickVoice() {
  const vs = speechSynthesis.getVoices();
  arVoice = vs.find(x => /^ar[-_]SA/i.test(x.lang)) || vs.find(x => /^ar/i.test(x.lang)) || null;
  return arVoice;
}
let voicesReady = false;
function checkVoices() {
  const vs = speechSynthesis.getVoices();
  if (!vs.length) return;
  voicesReady = true; pickVoice();
  document.body.classList.toggle('no-ar-voice', !arVoice);
}
if ('speechSynthesis' in window) { checkVoices(); speechSynthesis.addEventListener('voiceschanged', checkVoices); setTimeout(() => { checkVoices(); if (!voicesReady) { voicesReady = true; document.body.classList.add('no-ar-voice'); } }, 3000); }
else document.body.classList.add('no-ar-voice');
function speakVerse(v, btn) {
  if (!('speechSynthesis' in window)) return toast('المتصفح لا يدعم النطق');
  if (speechSynthesis.speaking) { speechSynthesis.cancel(); btn.textContent = '🔊 استماع'; return; }
  if (!arVoice) pickVoice();
  if (!arVoice && speechSynthesis.getVoices().length) {
    toast('لا يوجد صوت عربي في جهازك');
    setTimeout(() => toast('ثبّته من: الإعدادات ← تحويل النص إلى كلام ← اللغة العربية'), 2000);
  }
  const u = new SpeechSynthesisUtterance(v.s + '. ' + v.a);
  u.lang = arVoice ? arVoice.lang : 'ar-SA';
  if (arVoice) u.voice = arVoice;
  u.rate = .8;
  u.onstart = () => { btn.textContent = '⏹ إيقاف'; };
  u.onend = u.onerror = () => { btn.textContent = '🔊 استماع'; };
  speechSynthesis.cancel();
  setTimeout(() => { speechSynthesis.resume(); speechSynthesis.speak(u); }, 80);
}

/* ========== الصفحات ========== */
function dailyVerse() {
  const day = Math.floor(Date.now() / 864e5);
  return ALL[(day * 7919) % ALL.length];
}
function pageHome() {
  const dv = dailyVerse();
  view.innerHTML = `
  <section class="hero">
    <div class="orn">✦ ✦ ✦</div>
    <h1>المعلّقات العشر</h1>
    <p class="sub">نص التبريزي مشكولًا، مع شرح ابن الأنباري والتبريزي، ورواية الزوزني المتداولة</p>
    <div class="row" style="justify-content:center"><a class="btn primary" href="#/quiz">✎ اختبر حفظك</a><a class="btn" href="#/search">⌕ ابحث عن بيت</a></div>
  </section>
  <section class="daily">
    <div class="row"><div class="lbl">بيت اليوم</div><span class="spacer"></span><button class="btn sm" id="rnd">⟳ بيت عشوائي</button></div>
    <div id="dv">${verseCard(dv, { showPoem: true, meanings: true })}</div>
  </section>
  <h2>القصائد</h2>
  <div class="grid">${DB.poems.map(P => `
    <a class="card" href="#/poem/${P.id}">
      <span class="num">${AR_NUM(P.order)}</span>
      <h3>${esc(P.title)}</h3>
      <div class="poet">${esc(P.poet)}</div>
      <div class="inc">${T(P.verses[0].s)}</div>
      <div class="meta"><span class="tag">${esc(P.meter)}</span><span class="tag">رويّها ${esc(P.rhyme)}</span><span class="tag">${AR_NUM(P.count)} بيتًا</span>${P.seven ? '<span class="tag gold">من السبع</span>' : ''}</div>
    </a>`).join('')}</div>`;
  $('#rnd').onclick = () => { const v = ALL[Math.floor(Math.random() * ALL.length)]; $('#dv').innerHTML = verseCard(v, { showPoem: true, meanings: true }); };
}

function pagePoem(id, q) {
  const P = POEMS[id]; if (!P) return notFound();
  let from = Math.max(1, +q.get('from') || 1), to = Math.min(P.count, +q.get('to') || P.count);
  if (from > to) [from, to] = [to, from];
  const focus = +q.get('v') || 0;
  const whole = from === 1 && to === P.count;
  const meter = DB.meters.find(m => m.id === P.meter_id);
  let body = '', lastSec = null;
  for (let n = from; n <= to; n++) {
    const v = P.verses[n - 1];
    if (v.sec && v.sec !== lastSec) {
      body += `<div class="sec-title" id="s-${v.sec.n}">${esc(v.sec.label)} <small>(${AR_NUM(v.sec.f)}–${AR_NUM(v.sec.t)})</small></div>`;
      lastSec = v.sec;
    }
    body += verseCard(v, { open: n === focus });
    for (const x of P.zextra.filter(x => x.after === n))
      body += `<div class="verse"><div class="v-main"><div class="v-num">ز</div><div class="v-text"><div class="h1">${T(x.s)}</div><div class="h2">${T(x.a)}</div></div></div><div class="v-meaning small">بيت في رواية الزوزني ليس في نص التبريزي (الزوزني ص ${AR_NUM(x.pg)})</div></div>`;
  }
  view.innerHTML = `
  <div class="poem-head">
    <h1>${esc(P.title)}</h1>
    <div class="poet">${esc(P.poet)}</div>
    <div class="row" style="justify-content:center;margin-top:.4rem">
      <a class="tag" href="#/meters?m=${P.meter_id}" title="${esc(meter.tafail)}">بحر ${esc(P.meter)}</a>
      <span class="tag">رويّها ${esc(P.rhyme)}</span><span class="tag">${AR_NUM(P.count)} بيتًا</span>
      <span class="tag">الشرح: ${P.seven ? 'ابن الأنباري' : 'التبريزي'}</span>
    </div>
  </div>
  <div class="toolbar">
    <div class="chips">
      <a class="chip${whole ? ' on' : ''}" href="#/poem/${P.id}">القصيدة كاملة</a>
      ${P.sections.map(s => `<a class="chip${from === s.f && to === s.t ? ' on' : ''}" href="#/poem/${P.id}?from=${s.f}&to=${s.t}">${esc(s.label)}</a>`).join('')}
    </div>
    <div class="row" style="margin-top:.45rem">
      <form class="range" id="rng">من <input class="field" type="number" name="f" min="1" max="${P.count}" value="${from}"> إلى <input class="field" type="number" name="t" min="1" max="${P.count}" value="${to}"> <button class="btn sm">عرض</button></form>
      <span class="spacer"></span>
      <label class="tog"><input type="checkbox" id="tgM" ${settings.meanings ? 'checked' : ''}> المعاني</label>
      <label class="tog"><input type="checkbox" id="tgT" ${settings.tash ? 'checked' : ''}> التشكيل</label>
    </div>
  </div>
  <div id="vs">${body}</div>
  <div class="row" style="justify-content:space-between;margin-top:1rem">
    ${P.order > 1 ? `<a class="btn" href="#/poem/${DB.poems[P.order - 2].id}">→ ${esc(DB.poems[P.order - 2].title)}</a>` : '<span></span>'}
    ${P.order < DB.poems.length ? `<a class="btn" href="#/poem/${DB.poems[P.order].id}">${esc(DB.poems[P.order].title)} ←</a>` : ''}
  </div>`;
  $('#rng').onsubmit = e => { e.preventDefault(); const f = e.target.f.value, t = e.target.t.value; location.hash = `#/poem/${P.id}?from=${f}&to=${t}`; };
  $('#tgM').onchange = e => { settings.meanings = e.target.checked; saveSettings(); route(); };
  $('#tgT').onchange = e => { settings.tash = e.target.checked; saveSettings(); route(); };
  if (focus) { const el = $('#v-' + P.id + '-' + focus); if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('flash'); } }
}

/* ---------- البحث ---------- */
function searchVerses(q, opt) {
  const words = norm(q).split(' ').filter(Boolean);
  let list = ALL;
  if (opt.p) list = list.filter(v => v.P.id === opt.p);
  if (opt.c) list = list.filter(v => v.sec && v.sec.cat === opt.c);
  if (!words.length) return { words, res: (opt.p || opt.c) ? list : [] };
  const phrase = words.join(' ');
  const res = [];
  for (const v of list) {
    const inV = words.every(w => v.hay.includes(w));
    const inM = opt.m && !inV && words.every(w => (v.hay + ' ' + v.hayM).includes(w));
    if (inV || inM) res.push({ v, r: (v.hay.includes(phrase) ? 0 : 1) + (inV ? 0 : 2) });
  }
  res.sort((a, b) => a.r - b.r);
  return { words, res: res.map(x => x.v) };
}
function pageSearch(q) {
  const st = { q: q.get('q') || '', p: q.get('p') || '', c: q.get('c') || '', m: q.get('m') === '1' };
  view.innerHTML = `
  <h1>البحث</h1>
  <p class="sub">اكتب بيتًا أو جزءًا منه؛ تظهر النتائج مع الكتابة. لا يلزم التشكيل، ولا يفرّق البحث بين الهمزات، ولا بين الياء والألف المقصورة، ولا بين التاء المربوطة والهاء.</p>
  <input class="field search-box" id="q" type="search" placeholder="مثال: قفا نبك، أو: ليل كموج البحر" value="${esc(st.q)}" autocomplete="off" autofocus>
  <div class="row" style="margin-top:.6rem">
    <select class="field" id="p"><option value="">كل القصائد</option>${DB.poems.map(P => `<option value="${P.id}" ${st.p === P.id ? 'selected' : ''}>${esc(P.title)}</option>`).join('')}</select>
    <select class="field" id="c"><option value="">كل الأغراض</option>${DB.cats.map(c => `<option ${st.c === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
    <label class="tog"><input type="checkbox" id="m" ${st.m ? 'checked' : ''}> البحث في المعاني والشروح أيضًا</label>
  </div>
  <div class="results-info" id="info"></div>
  <div id="res"></div>
  <div style="text-align:center"><button class="btn" id="more" hidden>عرض المزيد</button></div>`;
  let shown = 0, current = [], words = [];
  const render = (reset) => {
    if (reset) { shown = 0; $('#res').innerHTML = ''; }
    const chunk = current.slice(shown, shown + 40);
    $('#res').insertAdjacentHTML('beforeend', chunk.map(v => verseCard(v, { terms: words, termsM: st.m ? words : null, showPoem: true })).join(''));
    shown += chunk.length;
    $('#more').hidden = shown >= current.length;
  };
  const run = () => {
    const r = searchVerses(st.q, st);
    current = r.res; words = r.words;
    $('#info').textContent = !st.q.trim() && !st.p && !st.c ? 'ابدأ الكتابة للبحث، أو اختر قصيدة أو غرضًا.' : current.length ? `${AR_NUM(current.length)} نتيجة` : '';
    render(true);
    if (!current.length && (st.q.trim() || st.p || st.c)) $('#res').innerHTML = '<div class="empty">لا نتائج. جرّب كلمة أقصر أو فعّل البحث في المعاني.</div>';
    const h = '#/search?' + new URLSearchParams(Object.entries({ q: st.q, p: st.p, c: st.c, m: st.m ? '1' : '' }).filter(([, x]) => x)).toString();
    history.replaceState(null, '', h);
  };
  let t;
  $('#q').oninput = e => { st.q = e.target.value; clearTimeout(t); t = setTimeout(run, 120); };
  $('#p').onchange = e => { st.p = e.target.value; run(); };
  $('#c').onchange = e => { st.c = e.target.value; run(); };
  $('#m').onchange = e => { st.m = e.target.checked; run(); };
  $('#more').onclick = () => render(false);
  run();
  const qi = $('#q'); qi.focus(); qi.setSelectionRange(qi.value.length, qi.value.length);
}

/* ---------- الأغراض ---------- */
function pageThemes() {
  const counts = {};
  for (const P of DB.poems) for (const s of P.sections) counts[s.cat] = (counts[s.cat] || 0) + (s.t - s.f + 1);
  view.innerHTML = `
  <h1>الأغراض الشعرية</h1>
  <p class="sub">تقسيم موضوعي مقترح للمعلقات إلى مقاطع؛ اختر غرضًا لتصفح مقاطعه في القصائد كلها.</p>
  <div class="cat-grid">${DB.cats.map(c => `<a class="cat" href="#/theme/${encodeURIComponent(c)}"><h3>${esc(c)}</h3><span class="muted small">${AR_NUM(counts[c] || 0)} بيتًا</span></a>`).join('')}</div>`;
}
function pageTheme(cat) {
  const items = [];
  for (const P of DB.poems) for (const s of P.sections) if (s.cat === cat) items.push({ P, s });
  if (!items.length) return notFound();
  view.innerHTML = `
  <div class="row"><a class="btn sm" href="#/themes">→ الأغراض</a></div>
  <h1>${esc(cat)}</h1>
  <p class="sub">${AR_NUM(items.length)} مقطعًا في ${AR_NUM(new Set(items.map(x => x.P.id)).size)} قصائد.</p>
  <div class="row" style="margin-bottom:.6rem"><a class="btn primary" href="#/search?c=${encodeURIComponent(cat)}">عرض أبيات هذا الغرض كلها</a></div>
  <ul class="sec-list">${items.map(({ P, s }) => `
    <li><div style="flex:1;min-width:220px"><b>${esc(P.title)}</b> · ${esc(s.label)}<div class="muted small">${esc(s.desc)}</div></div>
    <span class="tag">الأبيات ${AR_NUM(s.f)}–${AR_NUM(s.t)}</span>
    <a class="btn sm" href="#/poem/${P.id}?from=${s.f}&to=${s.t}">اقرأ المقطع</a></li>`).join('')}</ul>`;
}

/* ---------- المقارنة والأبيات المشابهة ---------- */
const STOP = new Set(('من في على إلى عن ما لا لم لن إن أن كان قد هل يا أو ثم إذا إذ التي الذي هو هي له لها به بها منه منها فيه فيها عليه عليها كل بعد قبل حتى مع ذلك هذا هذه تلك وهو وهي ولا وما ومن وقد فلا فما بين أي غير عند إنه إنها لقد كما ألا ليت أيها أيتها لعل كأن كأنما لكن بل إلا حين يوم').split(' ').map(w => norm(w)));
const PRE = ['وبال', 'فبال', 'وكال', 'وال', 'فال', 'بال', 'كال', 'لل', 'ال', 'و', 'ف', 'ب', 'ك', 'ل'];
const SUF = ['هما', 'كما', 'ها', 'هم', 'هن', 'كم', 'نا', 'ات', 'ون', 'ين', 'ان', 'ه', 'ي', 'ك'];
function stem(w) {
  for (const p of PRE) if (w.startsWith(p) && w.length - p.length >= 3) { w = w.slice(p.length); break; }
  for (const s of SUF) if (w.endsWith(s) && w.length - s.length >= 3) { w = w.slice(0, -s.length); break; }
  return w;
}
const toks = s => norm(s).split(' ').filter(w => w.length > 1 && !STOP.has(w)).map(stem);
const grams = s => { const t = norm(s).replace(/ /g, ''); const g = new Set(); for (let i = 0; i < t.length - 2; i++) g.add(t.substr(i, 3)); return g; };
let IDX = null;
function buildIndex() {
  if (IDX) return IDX;
  const df = {}, docs = [];
  for (const v of ALL) {
    const tf = {};
    for (const w of toks(v.s + ' ' + v.a)) tf[w] = (tf[w] || 0) + 1;
    for (const w of toks(v.m || '')) tf[w] = (tf[w] || 0) + .6;
    for (const w in tf) df[w] = (df[w] || 0) + 1;
    docs.push({ v, tf, g: grams(v.s + ' ' + v.a) });
  }
  const N = docs.length, idf = w => Math.log((N + 1) / ((df[w] || 0) + 1)) + 1;
  for (const d of docs) { let n = 0; d.w = {}; for (const w in d.tf) { d.w[w] = d.tf[w] * idf(w); n += d.w[w] ** 2; } d.n = Math.sqrt(n) || 1; }
  return IDX = { docs, idf };
}
function similar(text, exclude, limit = 20) {
  const { docs, idf } = buildIndex();
  const q = {}; for (const w of toks(text)) q[w] = (q[w] || 0) + idf(w);
  const qn = Math.sqrt(Object.values(q).reduce((a, b) => a + b * b, 0)) || 1;
  const qg = grams(text);
  const out = [];
  for (const d of docs) {
    if (d.v === exclude) continue;
    let dot = 0; for (const w in q) if (d.w[w]) dot += q[w] * d.w[w];
    const cos = dot / (qn * d.n);
    let inter = 0; for (const g of qg) if (d.g.has(g)) inter++;
    const jac = qg.size ? inter / (qg.size + d.g.size - inter) : 0;
    const sc = .78 * cos + .22 * Math.min(1, jac * 2.5);
    if (sc > .04) out.push({ v: d.v, sc });
  }
  return out.sort((a, b) => b.sc - a.sc).slice(0, limit);
}
/* ---------- المقارنة بالمعنى ---------- */
const CPRE = ['وبال', 'فبال', 'وكال', 'فكال', 'وال', 'فال', 'بال', 'كال', 'لل', 'ال', 'و', 'ف'];
const CSUF = ['هما', 'كما', 'ها', 'هم', 'هن', 'كم', 'نا', 'ات', 'ون', 'ين', 'ان', 'ه', 'ي', 'ك'];
function variants(w) {
  const out = new Set([w]);
  for (const p of CPRE) if (w.startsWith(p) && w.length - p.length >= 2) { out.add(w.slice(p.length)); break; }
  for (const x of [...out]) for (const s of CSUF) if (x.endsWith(s) && x.length - s.length >= 3) { out.add(x.slice(0, -s.length)); break; }
  return out;
}
let CIDX = null;
function conceptIndex() {
  if (CIDX) return CIDX;
  const kw = DB.concepts.map(c => { const s = new Set(); for (const w of c.kw) for (const x of variants(norm(w))) s.add(x); return s; });
  const cnt = DB.concepts.map(() => 0);
  for (const v of ALL) { v.cm = new Map(); (v.c || []).forEach((i, k) => v.cm.set(i, .6 + .2 * Math.min(((v.ch || [])[k] || 1) - 1, 2))); for (const i of v.cw || []) if (!v.cm.has(i)) v.cm.set(i, .35); for (const [i] of v.cm) cnt[i]++; }
  const idf = cnt.map(n => Math.log((ALL.length + 1) / (n + 1)) + 1);
  return CIDX = { kw, idf };
}
/* المعاني التي يدل عليها نص، مع الألفاظ التي دلّت عليها */
function conceptsOf(text) {
  const { kw } = conceptIndex(); const hit = new Map();
  for (const w of norm(text).split(' ')) {
    if (w.length < 2) continue;
    const vs = variants(w);
    kw.forEach((set, i) => { for (const x of vs) if (set.has(x)) { if (!hit.has(i)) hit.set(i, new Set()); hit.get(i).add(w); break; } });
  }
  return hit;
}
function semantic(Q, exclude, lexText) {
  const { idf } = conceptIndex();
  const tot = [...Q.keys()].reduce((a, i) => a + idf[i] * Q.get(i), 0) || 1;
  const lex = lexText ? new Map(similar(lexText, exclude, 200).map(x => [x.v, x.sc])) : new Map();
  const out = [];
  for (const v of ALL) {
    if (v === exclude) continue;
    let s = 0; const shared = [];
    for (const [i, wq] of Q) {
      const w = v.cm.get(i) || 0;
      if (w) { s += w * wq * idf[i]; shared.push(i); }
    }
    if (!s) continue;
    const sc = .82 * (s / tot) + .18 * Math.min(1, (lex.get(v) || 0) * 2);
    out.push({ v, sc, shared });
  }
  return out.sort((a, b) => b.sc - a.sc).slice(0, 25);
}
/* ألفاظ البيت التي تدل على المعاني المشتركة، لتظليلها */
function conceptTerms(v, shared) {
  const { kw } = conceptIndex(); const terms = new Set();
  for (const w of norm(v.s + ' ' + v.a).split(' ')) { const vs = variants(w); for (const i of shared) { if ([...vs].some(x => kw[i].has(x))) terms.add(w); } }
  return [...terms];
}
function pageCompare(q, base) {
  const mode = q.get('mode') || store.get('cmpMode', 'meaning');
  const cid = q.get('c');
  const txt = base ? '' : (q.get('q') || '');
  view.innerHTML = `
  <h1>${base ? 'أبيات مشابهة' : 'المقارنة'}</h1>
  ${base ? `<p class="sub">الأبيات الأقرب إلى هذا البيت في المعلقات العشر:</p>${verseCard(base, { showPoem: true, meanings: true })}`
         : `<p class="sub">الصق بيتًا من أي قصيدة، أو اكتب فكرة بكلماتك (مثل: «ألا ليت الشباب يعود يومًا» أو «الكرم وإطعام الضيف»)، فتظهر الأبيات التي تقابلها في المعلقات.</p>
  <textarea class="field" id="ct" placeholder="مثال: ألا ليت الشباب يعود يومًا…">${esc(txt)}</textarea>`}
  <div class="row" style="margin-top:.5rem">
    <div class="seg"><button data-mode="meaning" class="${mode === 'meaning' ? 'on' : ''}">بالمعنى</button><button data-mode="word" class="${mode === 'word' ? 'on' : ''}">باللفظ</button></div>
    ${base ? '' : '<button class="btn primary" id="go">قارن</button>'}
  </div>
  <p class="muted small" id="hint"></p>
  ${base ? '' : `<details class="cdet"${cid ? ' open' : ''}><summary>أو اختر معنى من القائمة</summary><div class="row" style="margin-top:.4rem">${DB.concepts.map(c => `<a class="chip${cid === c.id ? ' on' : ''}" href="#/compare?c=${c.id}">${esc(c.name)}</a>`).join('')}</div></details>`}
  <div class="results-info" id="info"></div><div id="res"></div>`;
  const CN = i => DB.concepts[i].name;
  /* سبب التطابق ودرجته لكل نتيجة */
  const qWordsOf = t => [...new Set(norm(t).split(' ').filter(w => w.length > 2 && !STOP.has(w)))];
  const explain = (list, ctx) => {
    const qv = ctx.text ? qWordsOf(ctx.text).map(w => ({ w, vs: variants(w) })) : [];
    const qc = ctx.Q || new Map();
    conceptIndex();
    return list.map(x => {
      const lexQ = new Set(), lexV = new Set();
      for (const vw of norm(x.v.s + ' ' + x.v.a).split(' ')) {
        if (vw.length < 3 || STOP.has(vw)) continue;
        const vv = variants(vw);
        for (const q of qv) if ([...q.vs].some(a => vv.has(a))) { lexQ.add(q.w); lexV.add(vw); }
      }
      const shared = x.shared || [...qc.keys()].filter(i => (x.v.cm.get(i) || 0) >= .6 && qc.get(i) >= .6);
      const L = lexQ.size > 0, S = shared.length > 0;
      const kind = L && S ? 'تطابق لفظي + شبيه بالمعنى' : L ? 'تطابق لفظي' : S ? 'شبيه بالمعنى' : 'تقارب عام';
      const base = ctx.mode === 'word' ? x.sc * 1.6 : x.sc;
      let tier = base >= .72 ? 3 : base >= .45 ? 2 : 1;
      if (L && S) tier = Math.max(tier, lexQ.size >= 2 ? 3 : 2);
      const rank = x.sc + (L && S ? .2 : 0) + (ctx.mode === 'meaning' && L ? .05 : 0) + (ctx.mode === 'word' && S ? .05 : 0);
      return { ...x, rank, terms: [...lexV, ...conceptTerms(x.v, shared)],
        match: { tier, w: [0, 34, 64, 94][tier], kind, lex: [...lexQ], sem: shared.map(CN) } };
    }).sort((a, b) => b.rank - a.rank);
  };
  const show = (list, ctx, note) => {
    const ex = explain(list, ctx);
    $('#info').innerHTML = note || (ex.length ? 'أقرب الأبيات:' : '');
    $('#res').innerHTML = ex.length ? ex.map(x => verseCard(x.v, { showPoem: true, meanings: true, terms: x.terms, match: x.match })).join('')
      : '<div class="empty">لم أجد ما يقابل هذا النص. جرّب ألفاظًا أخرى، أو اختر معنى من القائمة.</div>';
  };
  const run = () => {
    const m = view.querySelector('.seg .on').dataset.mode; store.set('cmpMode', m);
    $('#hint').textContent = m === 'meaning'
      ? 'بالمعنى: يتعرّف البرنامج على المعاني في النص (كالشيب، والموت، والكرم، والليل) ويعرض الأبيات التي تتناولها ولو اختلفت ألفاظها.'
      : 'باللفظ: يعرض الأبيات التي تشترك مع النص في الألفاظ وجذورها.';
    if (cid && !base) {
      const i = DB.concepts.findIndex(c => c.id === cid); if (i < 0) return;
      return show(semantic(new Map([[i, 1]]), null, null), { mode: 'meaning', Q: new Map([[i, 1]]) }, `أبيات في معنى <b>${esc(CN(i))}</b>:`);
    }
    const t = base ? base.s + ' ' + base.a + ' ' + (base.m || '') : $('#ct').value;
    if (!t.trim()) { $('#res').innerHTML = ''; $('#info').textContent = ''; return; }
    if (!base) history.replaceState(null, '', '#/compare?q=' + encodeURIComponent(t));
    const Qt = base ? (conceptIndex(), new Map(base.cm)) : new Map([...conceptsOf(t).keys()].map(i => [i, 1]));
    if (m === 'word') return show(similar(t, base), { mode: 'word', text: base ? base.s + ' ' + base.a : t, Q: Qt });
    const Q = Qt;
    if (!Q.size) return show(similar(t, base), { mode: 'word', text: t, Q }, 'لم أتعرّف على معنى محدد في النص، فهذه أقرب الأبيات لفظًا. يمكنك أيضًا اختيار معنى من القائمة.');
    const note = `المعاني التي تعرّفت عليها: ${[...Q.keys()].filter(i => Q.get(i) >= .6).map(i => '<span class="tag gold">' + esc(CN(i)) + '</span>').join(' ')}`;
    show(semantic(Q, base, t), { mode: 'meaning', text: base ? base.s + ' ' + base.a : t, Q }, note);
  };
  view.querySelectorAll('.seg button').forEach(b => b.onclick = () => { view.querySelectorAll('.seg button').forEach(x => x.classList.toggle('on', x === b)); if (cid && !base) location.hash = '#/compare'; else run(); });
  if (!base) { $('#go').onclick = () => { if (cid) { location.hash = '#/compare?q=' + encodeURIComponent($('#ct').value); } else run(); }; }
  run();
}

/* ---------- المزيد ---------- */
function pageMore() {
  view.innerHTML = `
  <h1>المزيد</h1>
  <div class="menu">
    <a href="#/quiz"><b>✎ اختبار الحفظ</b><span>أكمل عجز البيت: اختيار أو كتابة (${AR_NUM(mistakes.size)} للمراجعة)</span></a>
    <a href="#/favorites"><b>★ المفضلة</b><span>الأبيات التي حفظتها (${AR_NUM(favs.size)})</span></a>
    <a href="#/meters"><b>البحور والتفعيلات</b><span>تفعيلات كل بحر ومفتاحه وجوازاته</span></a>
    <a href="#/settings"><b>الإعدادات</b><span>الوضع الليلي، حجم الخط، التشكيل</span></a>
    <a href="#/about"><b>عن البرنامج والمصادر</b><span>المصادر وطريقة العمل والحقوق</span></a>
  </div>`;
}
function pageFavs() {
  const list = [...favs].map(findVerse).filter(Boolean);
  view.innerHTML = `<h1>المفضلة</h1>${list.length ? list.map(v => verseCard(v, { showPoem: true, meanings: true })).join('') : '<div class="empty">لا أبيات في المفضلة بعد. افتح أي بيت واضغط «☆ المفضلة».</div>'}`;
}
function pageMeters(q) {
  const sel = q.get('m');
  view.innerHTML = `<h1>البحور والتفعيلات</h1>${DB.meters.map(m => `
    <section class="panel meter" id="m-${m.id}" ${sel === m.id ? 'style="border-color:var(--gold)"' : ''}>
      <h2>${esc(m.name)}</h2>
      <div class="taf">${esc(m.tafail)}</div>
      ${m.miftah ? `<div class="blk"><b>المفتاح:</b><span style="font-family:var(--poet);font-size:1.1rem">${esc(m.miftah)}</span></div>` : ''}
      <div class="blk"><b>أشهر الجوازات:</b>${esc(m.jawazat)}</div>
      <div class="blk"><b>ملاحظة:</b>${esc(m.notes)}</div>
      <div class="row">${DB.poems.filter(P => P.meter_id === m.id).map(P => `<a class="chip" href="#/poem/${P.id}">${esc(P.title)}</a>`).join('')}</div>
    </section>`).join('')}`;
  if (sel) { const el = $('#m-' + sel); el && el.scrollIntoView({ block: 'start' }); }
}
function pageSettings() {
  view.innerHTML = `<h1>الإعدادات</h1><div class="panel">
    <div class="set-row"><span>الوضع الليلي</span><input type="checkbox" id="sTh" ${settings.theme === 'dark' ? 'checked' : ''}></div>
    <div class="set-row"><span>إظهار التشكيل</span><input type="checkbox" id="sTa" ${settings.tash ? 'checked' : ''}></div>
    <div class="set-row"><span>إظهار المعاني تحت الأبيات</span><input type="checkbox" id="sMe" ${settings.meanings ? 'checked' : ''}></div>
    <div class="set-row"><span>الاستماع إلى الأبيات</span><span class="small muted">${!('speechSynthesis' in window) ? 'غير مدعوم في هذا المتصفح' : !voicesReady ? 'جارٍ التحقق من أصوات الجهاز…' : arVoice ? 'متاح (' + esc(arVoice.name) + ')' : 'لا يوجد صوت عربي في جهازك'}</span></div>
    ${'speechSynthesis' in window && voicesReady && !arVoice ? '<p class="small muted">أُخفي زر الاستماع لأن جهازك ليس فيه صوت عربي. لتثبيته في أندرويد: الإعدادات ← الإدارة العامة (أو النظام) ← تحويل النص إلى كلام ← محرك Google ← تثبيت بيانات الصوت ← العربية. ثم أعد فتح البرنامج.</p>' : ''}
    <div class="set-row"><span>حجم خط الأبيات</span><input type="range" id="sSz" min="1.1" max="2.2" step=".05" value="${settings.size}"></div>
    <div class="verse" style="margin-top:1rem"><div class="v-main"><div class="v-num">١</div><div class="v-text"><div class="h1">${T(ALL[0].s)}</div><div class="h2">${T(ALL[0].a)}</div></div></div></div>
  </div>`;
  $('#sTh').onchange = e => { settings.theme = e.target.checked ? 'dark' : 'light'; saveSettings(); };
  $('#sTa').onchange = e => { settings.tash = e.target.checked; saveSettings(); pageSettings(); };
  $('#sMe').onchange = e => { settings.meanings = e.target.checked; saveSettings(); };
  $('#sSz').oninput = e => { settings.size = +e.target.value; saveSettings(); };
}
function pageAbout() {
  const m = DB.meta;
  view.innerHTML = `<h1>عن البرنامج</h1>
  <div class="panel">
    <p>يعرض البرنامج المعلقات العشر بنص التبريزي مشكولًا (${AR_NUM(ALL.length)} بيتًا)، ولكل بيت معناه الموجز ورواياته وما قيل في انتحاله أو زيادته، ورواية الزوزني المشهورة المتداولة للسبع الأوائل مع فروق الألفاظ.</p>
    <h3>المصادر</h3>
    <ul>${m.sources.map(s => `<li><b>${esc(s.title)}</b> — ${esc(s.author)}${s.editor ? '، تحقيق ' + esc(s.editor) : ''}: ${esc(s.role)}.</li>`).join('')}</ul>
    <h3>تنبيهات</h3>
    <ul>
      <li>المعاني الموجزة خلاصات لكلام الشراح وليست نقلًا لألفاظهم.</li>
      <li>تقسيم القصائد إلى أغراض تقسيم موضوعي مقترح، وليس من نص الشراح.</li>
      <li>المقارنة بين الأبيات تقريبية آلية، تعين على الاستكشاف ولا تغني عن النظر.</li>
    </ul>
    <p class="muted">${esc(m.credit)}<br>${esc(m.disclaimer)}</p>
    <p><b>حقوق الملكية الفكرية © باسم أبو أنس 2026</b></p>
  </div>`;
}

/* ---------- اختبار الحفظ ---------- */
let mistakes = new Set(store.get('mistakes', []));
const saveMistakes = () => store.set('mistakes', [...mistakes]);
function lev(a, b) {
  const m = a.length, n = b.length; if (!m || !n) return Math.max(m, n);
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let k = 1; k <= n; k++) cur[k] = Math.min(prev[k] + 1, cur[k - 1] + 1, prev[k - 1] + (a[i - 1] === b[k - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; } return a; };
function pageQuiz() {
  const st = store.get('quizSet', { p: '', sec: '', mode: 'choice', count: 10, onlyWrong: false });
  const stats = store.get('quizStats', { asked: 0, right: 0 });
  const secOpts = p => p ? POEMS[p].sections.map(s => `<option value="${s.n}" ${String(st.sec) === String(s.n) ? 'selected' : ''}>${esc(s.label)} (${AR_NUM(s.f)}–${AR_NUM(s.t)})</option>`).join('') : '';
  view.innerHTML = `
  <h1>اختبار الحفظ</h1>
  <p class="sub">يظهر صدر البيت، وعليك أن تأتي بعجزه: اختيارًا من أربعة، أو كتابةً. لا يُحاسَب على التشكيل ولا على صور الهمزة.</p>
  <div class="panel">
    <div class="row"><select class="field" id="qp"><option value="">كل المعلقات</option>${DB.poems.map(P => `<option value="${P.id}" ${st.p === P.id ? 'selected' : ''}>${esc(P.title)}</option>`).join('')}</select>
    <select class="field" id="qs" ${st.p ? '' : 'disabled'}><option value="">القصيدة كلها</option>${secOpts(st.p)}</select></div>
    <div class="row" style="margin-top:.6rem">
      <label class="tog"><input type="radio" name="md" value="choice" ${st.mode === 'choice' ? 'checked' : ''}> اختيار من أربعة</label>
      <label class="tog"><input type="radio" name="md" value="type" ${st.mode === 'type' ? 'checked' : ''}> كتابة العجز</label>
      <span class="spacer"></span>
      <label class="tog">عدد الأسئلة <select class="field" id="qc">${[5, 10, 20, 50].map(n => `<option ${st.count == n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    </div>
    <div class="row" style="margin-top:.6rem">
      <label class="tog"><input type="checkbox" id="qw" ${st.onlyWrong ? 'checked' : ''} ${mistakes.size ? '' : 'disabled'}> الأبيات التي أخطأتُ فيها فقط (${AR_NUM(mistakes.size)})</label>
    </div>
    <div class="row" style="margin-top:.9rem"><button class="btn primary" id="go">ابدأ الاختبار</button>
    <span class="muted small">${stats.asked ? `رصيدك: ${AR_NUM(stats.right)} صحيحة من ${AR_NUM(stats.asked)}` : ''}</span></div>
  </div>`;
  const read = () => { st.p = $('#qp').value; st.sec = $('#qs').value; st.mode = document.querySelector('[name=md]:checked').value; st.count = +$('#qc').value; st.onlyWrong = $('#qw').checked; store.set('quizSet', st); };
  $('#qp').onchange = () => { read(); st.sec = ''; store.set('quizSet', st); pageQuiz(); };
  $('#go').onclick = () => {
    read();
    let pool = st.p ? POEMS[st.p].verses : ALL;
    if (st.p && st.sec) { const s = POEMS[st.p].sections.find(x => String(x.n) === String(st.sec)); pool = pool.filter(v => v.n >= s.f && v.n <= s.t); }
    if (st.onlyWrong) pool = pool.filter(v => mistakes.has(v.id));
    if (!pool.length) return toast('لا أبيات في هذا الاختيار');
    runQuiz(shuffle(pool.slice()).slice(0, st.count), st.mode);
  };
}
function runQuiz(qs, mode) {
  let i = 0, right = 0; const wrong = [];
  const stats = store.get('quizStats', { asked: 0, right: 0 });
  const next = () => {
    if (i >= qs.length) return finish();
    const v = qs[i];
    let choices = [];
    if (mode === 'choice') {
      const same = shuffle(v.P.verses.filter(x => x !== v && norm(x.a) !== norm(v.a)).slice()).slice(0, 3);
      choices = shuffle([v, ...same]);
    }
    view.innerHTML = `
    <div class="row"><b>السؤال ${AR_NUM(i + 1)} من ${AR_NUM(qs.length)}</b><span class="spacer"></span><span class="muted small">${esc(v.P.title)}</span></div>
    <div class="qbar"><i style="width:${Math.round(i / qs.length * 100)}%"></i></div>
    <div class="verse"><div class="v-main"><div class="v-num">${AR_NUM(v.n)}</div><div class="v-text"><div class="h1">${T(v.s)}</div><div class="h2 muted">…………</div></div></div></div>
    ${mode === 'choice'
      ? `<div class="qopts">${choices.map((c, k) => `<button class="qopt" data-k="${k}">${T(c.a)}</button>`).join('')}</div>`
      : `<input class="field search-box" id="ans" placeholder="اكتب العجز هنا" autocomplete="off"><div class="row" style="margin-top:.6rem"><button class="btn primary" id="chk">تحقّق</button><button class="btn" id="skip">لا أعرف</button></div>`}
    <div id="fb"></div>`;
    const done = ok => {
      stats.asked++; if (ok) { right++; stats.right++; mistakes.delete(v.id); } else { wrong.push(v); mistakes.add(v.id); }
      store.set('quizStats', stats); saveMistakes();
      $('#fb').innerHTML = `<div class="panel qfb ${ok ? 'ok' : 'no'}"><b>${ok ? 'أحسنت!' : 'الصواب:'}</b><div class="alt">${T(v.s)}<br>${T(v.a)}</div>${v.m ? `<div class="small muted" style="margin-top:.3rem">${esc(v.m)}</div>` : ''}
        <div class="row" style="margin-top:.6rem"><button class="btn primary" id="nx">${i + 1 < qs.length ? 'التالي' : 'النتيجة'}</button></div></div>`;
      $('#nx').onclick = () => { i++; next(); }; $('#nx').focus();
    };
    if (mode === 'choice') {
      view.querySelectorAll('.qopt').forEach(b => b.onclick = () => {
        if ($('#fb').innerHTML) return;
        const ok = choices[+b.dataset.k] === v;
        view.querySelectorAll('.qopt').forEach(x => { x.disabled = true; if (choices[+x.dataset.k] === v) x.classList.add('ok'); });
        if (!ok) b.classList.add('no');
        done(ok);
      });
    } else {
      const inp = $('#ans'); inp.focus();
      const check = () => {
        if ($('#fb').innerHTML) return;
        const a = norm(inp.value), b = norm(v.a);
        const sim = 1 - lev(a, b) / Math.max(a.length, b.length, 1);
        inp.disabled = true; done(sim >= .85);
        if (sim >= .85 && sim < 1) $('#fb .qfb b').textContent = 'أحسنت! (مع فرق يسير)';
      };
      $('#chk').onclick = check; inp.onkeydown = e => { if (e.key === 'Enter') check(); };
      $('#skip').onclick = () => { inp.disabled = true; done(false); };
    }
  };
  const finish = () => {
    const pct = Math.round(right / qs.length * 100);
    view.innerHTML = `<div class="panel" style="text-align:center"><h1>${AR_NUM(right)} / ${AR_NUM(qs.length)}</h1>
      <p class="sub">${pct >= 90 ? 'ممتاز! حفظ متقن.' : pct >= 60 ? 'جيد، وبقي القليل.' : 'تحتاج إلى مراجعة هذه الأبيات.'}</p>
      <div class="row" style="justify-content:center"><button class="btn primary" id="again">اختبار جديد</button>${wrong.length ? '<button class="btn" id="redo">أعد الأبيات الخاطئة</button>' : ''}</div></div>
      ${wrong.length ? '<h2>الأبيات التي أخطأت فيها</h2>' + wrong.map(v => verseCard(v, { showPoem: true, meanings: true })).join('') : ''}`;
    $('#again').onclick = pageQuiz;
    if (wrong.length) $('#redo').onclick = () => runQuiz(shuffle(wrong.slice()), mode);
  };
  next();
}

/* ---------- بطاقة صورة البيت ---------- */
const CARD_THEMES = {
  paper: { bg1: '#fbf6ea', bg2: '#efe3c6', ink: '#1d2a3a', gold: '#a8782a', sub: '#5b6474', name: 'ورقي' },
  night: { bg1: '#1b2536', bg2: '#0e141e', ink: '#f2ead8', gold: '#d6b26a', sub: '#aab1bd', name: 'ليلي' },
  green: { bg1: '#1f3b33', bg2: '#122520', ink: '#f3eedf', gold: '#d9b86a', sub: '#b4c2b9', name: 'زمردي' }
};
async function drawCard(cv, v, th, shape) {
  const W = 1080, H = shape === 'story' ? 1920 : 1080;
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d'), t = CARD_THEMES[th];
  try { await Promise.all([document.fonts.load('700 60px Amiri'), document.fonts.load('400 40px Amiri'), document.fonts.load('400 30px Tajawal')]); } catch (e) {}
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, t.bg1); g.addColorStop(1, t.bg2);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // إطار مزخرف
  c.strokeStyle = t.gold; c.lineWidth = 3; c.strokeRect(48, 48, W - 96, H - 96);
  c.lineWidth = 1.5; c.strokeRect(64, 64, W - 128, H - 128);
  const diamond = (x, y, r) => { c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r, y); c.lineTo(x, y + r); c.lineTo(x - r, y); c.closePath(); c.fill(); };
  c.fillStyle = t.gold; for (const [x, y] of [[64, 64], [W - 64, 64], [64, H - 64], [W - 64, H - 64]]) diamond(x, y, 14);
  c.direction = 'rtl'; c.textAlign = 'center'; c.textBaseline = 'middle';
  const font = (w, s, f) => `${w} ${s}px ${f}`;
  const sadr = settings.tash ? v.s : stripTash(v.s), ajz = settings.tash ? v.a : stripTash(v.a);
  const maxW = W - 220;
  // اختيار حجم يناسب الشطرين
  let size = 78;
  c.font = font(700, size, 'Amiri, serif');
  while (size > 46 && Math.max(c.measureText(sadr).width, c.measureText(ajz).width) > maxW) { size -= 2; c.font = font(700, size, 'Amiri, serif'); }
  const wrap = s => {
    if (c.measureText(s).width <= maxW) return [s];
    const w = s.split(' '); let a = '', out = [];
    for (const x of w) { const tt = a ? a + ' ' + x : x; if (c.measureText(tt).width > maxW && a) { out.push(a); a = x; } else a = tt; }
    if (a) out.push(a); return out;
  };
  const lines = [...wrap(sadr), null, ...wrap(ajz)];
  const lh = size * 1.75, gap = size * .9;
  const blockH = lines.reduce((h, l) => h + (l === null ? gap : lh), 0);
  let y = H / 2 - blockH / 2 - (shape === 'story' ? 60 : 30);
  // زخرفة علوية
  c.fillStyle = t.gold; c.font = font(400, 44, 'Amiri, serif'); c.fillText('✦  ✦  ✦', W / 2, y - 90);
  c.fillStyle = t.ink; c.font = font(700, size, 'Amiri, serif');
  let half = 0;
  for (const l of lines) {
    if (l === null) {
      c.fillStyle = t.gold; diamond(W / 2, y + gap / 2, 9); c.fillStyle = t.ink; y += gap; half = 1; continue;
    }
    // الصدر يميل إلى اليمين والعجز إلى اليسار قليلًا كما في الدواوين
    const room = Math.max(0, (maxW - c.measureText(l).width) / 2);
    const dx = lines.length <= 3 ? (half ? -1 : 1) * Math.min(40, room) : 0;
    c.fillText(l, W / 2 + dx, y + lh / 2); y += lh;
  }
  y += 70;
  c.fillStyle = t.gold; c.fillRect(W / 2 - 70, y, 140, 3); y += 60;
  c.fillStyle = t.sub; c.font = font(700, 40, 'Amiri, serif');
  c.fillText(v.P.poet, W / 2, y); y += 58;
  c.font = font(400, 32, 'Tajawal, sans-serif');
  c.fillText(`${v.P.title} — البيت ${AR_NUM(v.n)}`, W / 2, y);
  c.fillStyle = t.gold; c.font = font(400, 26, 'Tajawal, sans-serif');
  c.fillText('حقوق الملكية الفكرية © باسم أبو أنس 2026', W / 2, H - 110);
}
function pageCard(pid, n) {
  const P = POEMS[pid], v = P && P.verses[n - 1]; if (!v) return notFound();
  const st = store.get('cardSet', { th: 'paper', shape: 'square' });
  view.innerHTML = `
  <div class="row"><a class="btn sm" href="#/poem/${P.id}?v=${v.n}">→ إلى البيت</a></div>
  <h1>بطاقة البيت</h1>
  <div class="row" style="margin-bottom:.6rem">
    ${Object.entries(CARD_THEMES).map(([k, t]) => `<button class="chip${st.th === k ? ' on' : ''}" data-th="${k}">${t.name}</button>`).join('')}
    <span class="spacer"></span>
    <button class="chip${st.shape === 'square' ? ' on' : ''}" data-sh="square">مربعة</button>
    <button class="chip${st.shape === 'story' ? ' on' : ''}" data-sh="story">طولية</button>
  </div>
  <div class="cardwrap"><img id="cimg" alt="بطاقة البيت"></div>
  <canvas id="cv" hidden></canvas>
  <div class="row" style="justify-content:center;margin-top:.8rem">
    <button class="btn primary" id="dl">⤓ حفظ الصورة</button>
    <button class="btn" id="sh">↗ مشاركة الصورة</button>
  </div>
  <p class="muted small" style="text-align:center">إن لم يعمل زر الحفظ، اضغط على الصورة مطولًا واختر «حفظ الصورة».</p>`;
  const cv = $('#cv');
  const render = async () => { await drawCard(cv, v, st.th, st.shape); $('#cimg').src = cv.toDataURL('image/png'); store.set('cardSet', st); };
  view.querySelectorAll('[data-th]').forEach(b => b.onclick = () => { st.th = b.dataset.th; view.querySelectorAll('[data-th]').forEach(x => x.classList.toggle('on', x === b)); render(); });
  view.querySelectorAll('[data-sh]').forEach(b => b.onclick = () => { st.shape = b.dataset.sh; view.querySelectorAll('[data-sh]').forEach(x => x.classList.toggle('on', x === b)); render(); });
  const fname = `${P.id}-${v.n}.png`;
  $('#dl').onclick = () => cv.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = fname; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); });
  $('#sh').onclick = () => cv.toBlob(async b => {
    const file = new File([b], fname, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], text: verseText(v) }); } catch (e) {} }
    else toast('المشاركة غير متاحة هنا؛ احفظ الصورة ثم شاركها');
  });
  render();
}

function notFound() { view.innerHTML = '<div class="empty">الصفحة غير موجودة. <a href="#/">العودة إلى القصائد</a></div>'; }

/* ========== الموجّه ========== */
function route() {
  const h = location.hash.replace(/^#/, '') || '/';
  const [path, qs] = h.split('?');
  const q = new URLSearchParams(qs || '');
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  const nav = { '': 'home', poem: 'home', search: 'search', themes: 'themes', theme: 'themes', compare: 'compare', similar: 'compare' }[parts[0] || ''] || 'more';
  document.querySelectorAll('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === nav));
  const keepScroll = parts[0] === 'search';
  switch (parts[0]) {
    case undefined: pageHome(); break;
    case 'poem': pagePoem(parts[1], q); break;
    case 'search': pageSearch(q); break;
    case 'themes': pageThemes(); break;
    case 'theme': pageTheme(parts[1]); break;
    case 'compare': pageCompare(q); break;
    case 'similar': { const P = POEMS[parts[1]]; const v = P && P.verses[+parts[2] - 1]; v ? pageCompare(q, v) : notFound(); break; }
    case 'more': pageMore(); break;
    case 'favorites': pageFavs(); break;
    case 'meters': pageMeters(q); break;
    case 'settings': pageSettings(); break;
    case 'about': pageAbout(); break;
    case 'quiz': pageQuiz(); break;
    case 'card': pageCard(parts[1], +parts[2]); break;
    default: notFound();
  }
  if (!keepScroll && !q.get('v') && !q.get('m')) window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
/* زر الرئيسية في أعلى كل شاشة غير الرئيسية */
new MutationObserver(() => {
  const home = !location.hash || location.hash === '#' || location.hash === '#/';
  if (!home && !view.querySelector(':scope > .homebar')) view.insertAdjacentHTML('afterbegin', '<div class="homebar"><a class="btn sm" href="#/">⌂ الرئيسية</a></div>');
}).observe(view, { childList: true });

load().then(route).catch(err => {
  view.innerHTML = `<div class="empty">تعذّر تحميل البيانات.<br><span class="small">${esc(err.message)}</span><br><span class="small">إن فتحت الملف مباشرة من الجهاز فشغّله عبر خادم (مثل GitHub Pages أو خادم Acode).</span></div>`;
});

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
