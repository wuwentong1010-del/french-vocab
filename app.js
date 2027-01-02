/* Mots — personal French vocabulary PWA */
'use strict';
const CFG = {
  url: 'https://mzvfitxniwawpbojpqfw.supabase.co',
  key: 'sb_publishable_j6LanrR7BYhTFPluC2WwDA_DM-2z3dl',
};
const $app = document.getElementById('app');
const $modal = document.getElementById('modal');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SVG = {
  spk: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  undo: '<svg viewBox="0 0 24 24"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="M12 4l2.4 5 5.4.6-4 3.7 1.1 5.4L12 16l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z"/></svg>',
  home: '<svg viewBox="0 0 24 24"><path d="M4 11l8-6 8 6v8H4z"/></svg>',
  book: '<svg viewBox="0 0 24 24"><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/></svg>',
};
const spkBtn = (text, small) => `<button class="spk${small ? ' s' : ''}" data-say="${esc(text)}" aria-label="发音">${SVG.spk}</button>`;

/* ---------------- dates ---------------- */
const pad = n => String(n).padStart(2, '0');
const dstr = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
// A study day runs from 03:00 to 03:00 Paris time (Europe/Paris, follows summer time)
const PARIS = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' });
const today = () => PARIS.format(new Date(Date.now() - 3 * 3600e3));
const addDays = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return dstr(d); };
const daysBetween = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);

/* ---------------- storage ---------------- */
const LS = {
  get(k, d) { try { const v = localStorage.getItem('mots_' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { localStorage.setItem('mots_' + k, JSON.stringify(v)); },
};
// progress record: s 0 new / 1 learning / 2 learned(review) / 3 mastered ; st step 1-3 ; due ; ivl ; ef ; reps ; lap ; fav ; known ; note ; t
let PROG = LS.get('prog', {});
let SET = Object.assign({ dailyNew: 20, learnGroup: 10, reviewGroup: 10, seed: Math.floor(Math.random() * 1e9), log: {}, t: 0 }, LS.get('set', {}));
let DIRTY = new Set(LS.get('dirty', []));
let SET_DIRTY = LS.get('setdirty', false);
const P = id => PROG[id] || { s: 0 };
function saveProg(id, rec) {
  rec.t = Date.now(); PROG[id] = rec; DIRTY.add(+id);
  LS.set('prog', PROG); LS.set('dirty', [...DIRTY]); Sync.later();
}
function saveSet() { SET.t = Date.now(); SET_DIRTY = true; LS.set('set', SET); LS.set('setdirty', true); Sync.later(); }
function logDay(kind) { const d = today(); SET.log[d] = SET.log[d] || { n: 0, r: 0 }; SET.log[d][kind]++; saveSet(); }

/* ---------------- data ---------------- */
const DATA = { index: null, meta: null, chunks: {}, byId: {}, order: null, builtin: null, inBook: null };
const CW0 = 1000000; // custom word ids start here (built-in ids are the CSV numbers)
function books() {
  if (!SET.books) SET.books = { cur: 'main', list: [{ id: 'main', name: '法语词书', extra: [] }] };
  if (!SET.cw) SET.cw = {};
  return SET.books;
}
const curBook = () => { const b = books(); return b.list.find(x => x.id === b.cur) || b.list[0]; };
function bookIds(b) { return b.id === 'main' ? DATA.builtin.map(r => r[0]).concat(b.extra || []) : (b.ids || []); }
function shuffled(ids) {
  ids = ids.slice();
  let s = SET.seed >>> 0;
  const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  return ids;
}
const cwRow = W => { const b = W.blocks[0] || { pos: '', senses: [{ zh: '' }] }; return [W.id, W.w, b.pos || '', (b.senses[0] || { zh: '' }).zh]; };
async function loadIndex() {
  if (!DATA.builtin) {
    const [ix, meta] = await Promise.all([fetch('data/index.json').then(r => r.json()), fetch('data/meta.json').then(r => r.json())]);
    DATA.builtin = ix; DATA.meta = meta;
  }
  books();
  DATA.index = DATA.builtin.concat(Object.values(SET.cw).map(cwRow));
  DATA.byId = {};
  DATA.index.forEach(r => { DATA.byId[r[0]] = { id: r[0], w: r[1], pos: r[2], z: r[3] }; });
  const b = curBook();
  // per-user shuffled order (seeded); words added to a book later go to the end
  const base = b.id === 'main' ? shuffled(DATA.builtin.map(r => r[0])).concat(b.extra || []) : shuffled(b.ids || []);
  DATA.order = base.filter(id => DATA.byId[id]);
  DATA.inBook = new Set(DATA.order);
}
async function getWord(id) {
  if (+id >= CW0) return SET.cw[id];
  const k = DATA.meta.ids.indexOf(+id);
  const c = Math.floor(k / DATA.meta.chunk);
  if (!DATA.chunks[c]) DATA.chunks[c] = fetch(`data/w${pad(c)}.json`).then(r => r.json());
  const ch = await DATA.chunks[c];
  return ch[id];
}
async function getWords(ids) { const out = {}; await Promise.all(ids.map(async id => { out[id] = await getWord(id); })); return out; }

/* ---------------- speech ---------------- */
const TTS = {
  voice: null,
  pick() {
    const vs = speechSynthesis.getVoices().filter(v => /^fr(-|_|$)/i.test(v.lang));
    const pref = ['Thomas', 'Amélie', 'Audrey', 'Aurélie', 'Google français', 'Marie'];
    // best first: neural / premium voices (Edge "Online (Natural)", macOS/iOS "Premium"/"Enhanced" downloads)
    const hq = v => /Natural|Premium|Enhanced|amélioré|Neural/i.test(v.name + ' ' + v.voiceURI);  // Safari puts "premium"/"enhanced" in voiceURI, not always in the name
    this.voice = vs.find(v => /fr-FR/i.test(v.lang) && hq(v)) || vs.find(v => /fr-FR/i.test(v.lang) && pref.some(p => v.name.includes(p))) || vs.find(v => /fr-FR/i.test(v.lang)) || vs[0] || null;
  },
  say(text) {
    if (!('speechSynthesis' in window) || !text) return;
    try {
      // Safari (iOS/iPadOS 17+): mix with music instead of stopping it; ignored where unsupported
      try { if (navigator.audioSession && navigator.audioSession.type !== 'ambient') navigator.audioSession.type = 'ambient'; } catch (e) { }
      speechSynthesis.cancel();
      if (!this.voice) this.pick();
      // the voice list can still be loading on the first click: wait for it briefly, so every click uses the same voice
      if (!this.voice && !this._waited) {
        this._waited = true;
        let go = () => { go = null; this.pick(); this.say(text); };
        speechSynthesis.addEventListener('voiceschanged', () => go && go(), { once: true });
        setTimeout(() => go && go(), 400);
        return;
      }
      // read dictionary abbreviations in full (display text is unchanged)
      text = text.replace(/\b(qqn|qn)\b\.?/g, "quelqu'un").replace(/\b(qqch|qch|qc)\b\.?/g, 'quelque chose').replace(/\bsb\b\.?/g, "quelqu'un").replace(/\bsth\b\.?/g, 'quelque chose');
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'fr-FR'; u.rate = 0.92; if (this.voice) u.voice = this.voice;
      u.onstart = () => Fun.duck(true); u.onend = u.onerror = () => Fun.duck(false);  // background music gets quieter while a voice speaks
      speechSynthesis.speak(u);
    } catch (e) { }
  },
};
if ('speechSynthesis' in window) { speechSynthesis.onvoiceschanged = () => TTS.pick(); TTS.pick(); }
document.addEventListener('click', e => { const b = e.target.closest('[data-say]'); if (b) { e.stopPropagation(); TTS.say(b.dataset.say); } }, true);

/* ---------------- sync (Supabase) ---------------- */
let SB = null, USER = null;
const Sync = {
  timer: null, busy: false, status: '',
  later() { clearTimeout(this.timer); this.timer = setTimeout(() => this.push(), 2500); },
  async push() {
    if (!SB || !USER || this.busy || !navigator.onLine) return;
    this.busy = true;
    try {
      const ids = [...DIRTY];
      for (let i = 0; i < ids.length; i += 500) {
        const rows = ids.slice(i, i + 500).map(id => ({ user_id: USER.id, word_id: id, data: PROG[id], updated_at: new Date(PROG[id].t).toISOString() }));
        const { error } = await SB.from('progress').upsert(rows, { onConflict: 'user_id,word_id' });
        if (error) throw error;
        rows.forEach(r => DIRTY.delete(r.word_id));
      }
      LS.set('dirty', [...DIRTY]);
      if (SET_DIRTY) {
        const { error } = await SB.from('settings').upsert({ user_id: USER.id, data: SET, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
        if (error) throw error;
        SET_DIRTY = false; LS.set('setdirty', false);
      }
      this.status = '已同步';
    } catch (e) { this.status = '同步失败：' + (e.message || e); console.warn(e); }
    this.busy = false;
  },
  async pull() {
    if (!SB || !USER) return;
    try {
      let from = 0, changed = false;
      for (;;) {
        const { data, error } = await SB.from('progress').select('word_id,data').range(from, from + 999);
        if (error) throw error;
        for (const r of data) {
          const loc = PROG[r.word_id];
          if (!loc || (r.data && r.data.t > (loc.t || 0))) { PROG[r.word_id] = r.data; DIRTY.delete(r.word_id); changed = true; }
        }
        if (data.length < 1000) break;
        from += 1000;
      }
      const { data: st, error: e2 } = await SB.from('settings').select('data').maybeSingle();
      if (e2) throw e2;
      if (st && st.data) {
        const localLog = Object.assign({}, SET.log);
        if ((st.data.t || 0) > (SET.t || 0)) { SET = Object.assign(SET, st.data); changed = true; }
        SET.log = Object.assign({}, st.data.log || {});
        for (const [d, v] of Object.entries(localLog)) {
          const l = SET.log[d] || { n: 0, r: 0 };
          SET.log[d] = { n: Math.max(l.n || 0, v.n || 0), r: Math.max(l.r || 0, v.r || 0) };
        }
      }
      LS.set('prog', PROG); LS.set('set', SET); LS.set('dirty', [...DIRTY]);
      this.status = '已同步';
      return changed;
    } catch (e) { this.status = '同步失败：' + (e.message || e); console.warn(e); }
  },
};
window.addEventListener('online', () => Sync.push());
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState === 'hidden') Sync.push();
  else if (USER && !SESSION) { const ch = await Sync.pull(); if (ch && VIEW === 'home') { const y = window.scrollY; Home.render(); window.scrollTo(0, y); } }
});

/* ---------------- helpers ---------------- */
function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 1800); }
function confirmBox(title, sub, okText = '确定', cancelText = '取消') {
  return new Promise(res => {
    $modal.innerHTML = `<div class="bg"><div class="dlg"><div>${esc(title)}</div><p>${esc(sub)}</p><div class="go"><button class="btn" data-a="0">${esc(cancelText)}</button><button class="btn p" data-a="1">${esc(okText)}</button></div></div></div>`;
    $modal.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { $modal.innerHTML = ''; res(b.dataset.a === '1'); });
  });
}
function setBody(cls) { document.body.className = cls || ''; window.scrollTo(0, 0); }
let VIEW = 'home';
let KEYS = null; // keyboard handler for current view
document.addEventListener('keydown', e => {
  if (e.target.matches('input,textarea')) { if (KEYS && e.key === 'Enter' && e.target.classList.contains('spin')) KEYS(e); return; }
  if (KEYS) KEYS(e);
});
function firstSense(W) { for (const b of W.blocks) for (const s of b.senses) return { pos: b.pos, s }; return { pos: '', s: { zh: '' } }; }
function shortMeaning(W, n = 2) {
  // used as the spelling prompt: Chinese only, so the French word is never shown
  const out = [];
  for (const b of W.blocks) for (const s of b.senses) { const z = quizZh(s.zh); if (z && out.length < n && !out.some(o => o.zh === z)) out.push({ pos: b.pos, zh: z }); }
  return out;
}
// every example of a sense: [fr, zh] or [fr, zh, 1] for AI-written ones
const exList = s => s.xs ? s.xs : s.x ? [s.ai ? [s.x[0], s.x[1], 1] : s.x] : [];
const exHTML = e => `<div class="ex">${spkBtn(e[0], 1)}<div class="t"><span class="fr">${esc(e[0])}${e[2] ? '<span class="aitag">AI生成</span>' : ''}</span><span class="cz">${esc(e[1])}</span></div></div>`;
function sentenceFor(W) {
  const c = [];
  W.blocks.forEach(b => b.senses.forEach(s => exList(s).forEach(e => c.push(e))));
  (W.exs || []).forEach(e => c.push(e));
  const good = c.filter(e => e[0].split(' ').length >= 4 && e[0].length <= 110);
  // CSV sentences first; AI-written ones only when the book has none that fits
  const pick = (good.length ? good : c).sort((a, b) => ((a[2] ? 1 : 0) - (b[2] ? 1 : 0)) || (Math.abs(a[0].length - 50) - Math.abs(b[0].length - 50)))[0];
  return pick || null;
}
function boldWord(sentence, w) {
  const stem = w.length > 4 ? w.slice(0, Math.max(3, w.length - 3)) : w;
  const re = new RegExp(`(^|[^A-Za-zÀ-ÿœ])(${stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[A-Za-zÀ-ÿœ]*)`, 'i');
  return esc(sentence).replace(re, (m, a, b) => `${a}<b>${b}</b>`);
}

// Chinese-only meaning for the 4-choice quiz: drop French words, ~, tags like [转] and notes with Latin text
function quizZh(z) {
  if (!z) return '';
  let t = String(z)
    .replace(/[\[〔【][^\]〕】]*[\]〕】]/g, '')
    .replace(/[（(][^）)]*[A-Za-zÀ-ÿœ~][^）)]*[）)]/g, '')
    .replace(/[①-⑳]/g, '')
    .replace(/[\[［【〔«(（][^\]］】〕»)）]*$/, '')  // drop an unclosed bracket and what follows
    .replace(/[A-Za-zÀ-ÿœŒ'’~.+\-]+(?:[\s,]+[A-Za-zÀ-ÿœŒ'’~.+\-]+)*/g, ' ')
    .replace(/\s+/g, '')
    .replace(/^[,，;；:：、]+|[,，;；:：、]+$/g, '');
  // grammar notes ("助动词用 avoir", "仅用第三人称") are not meanings
  if (/助动词|变位|仅用|只用.{0,4}人称/.test(t)) return '';
  return /[\u4e00-\u9fff]/.test(t) ? t : '';
}

/* ---------------- full word card ---------------- */
function fxLine(W) {
  // compact dictionary style: "orphelin, e" · "beau (bel), belle" · "nasal, e; pl. nasaux" · "pl. oiseaux"
  const w = W.w, g = k => (W.fx.find(f => f[0] === k) || [])[1];
  const ms = g('阳性单数'), alt = g('阳性单数（元音前）'), fs = g('阴性单数'), mp = g('阳性复数'), sp = g('复数');
  if (sp) return `${w}; pl. ${sp}`;
  if (!fs) return null;
  let t = (ms || w) + (alt ? ` (${alt})` : '') + ', ' + (fs === w + 'e' ? 'e' : fs);
  const regPl = /[sxz]$/.test(w) ? w : w + 's';
  if (mp && mp !== regPl) t += `; pl. ${mp}`;
  return t;
}
function cardHTML(W, opts = {}) {
  const rec = P(W.id);
  const L = [], R = [];
  const fl = W.fx && W.fx.length ? fxLine(W) : null;
  L.push(`<div class="word">${esc(W.w)}</div>`);
  L.push(`<div class="wline"><span class="ipa">${esc(W.ipa)}</span>${spkBtn(W.w)}${W.forms && W.forms !== W.w && !W.infl && !fl && !/^\(/.test(W.forms) ? `<span class="forms">${esc(W.forms)}</span>` : ''}</div>`);
  if (W.en) L.push(`<div class="engl">${esc(W.en)}</div>`);
  if (fl) L.push(`<h3>阴阳性 · 单复数</h3><div class="fxl">${esc(fl)}</div>`);
  L.push('<h3>释义</h3>');
  if (!fl && W.infl && W.infl.length) L.push(`<div class="infl">${W.infl.map(f => `<span class="k">${esc(f[0])}</span><span class="f">${esc(f[1])}</span>`).join('')}</div>`);
  if (W.cx && W.cx.length) L.push(`<div class="cx"><div class="cxh">固定搭配</div>${W.cx.map(c => `<div class="c"><b>${esc(c[0])}</b>${c[2] ? '<sup class="star">*</sup>' : ''}<span>${esc(c[1])}</span></div>`).join('')}</div>`);
  W.blocks.forEach((b, bi) => {
    const lim = opts.all ? 999 : 5;
    const items = b.senses.filter(s => !/^[(（]\d[)）]/.test(s.zh)).slice(0, lim).map(s => `<li><div class="zh">${s.lead ? `<span class="lead">${esc(s.lead)}</span>` : ''}${esc(s.zh)}</div>${exList(s).map(exHTML).join('')}</li>`).join('');
    L.push(`<div class="posblk"><div class="poshd">${esc(b.lead ? b.lead + ' ' : '')}${esc(b.pos)}<small>${esc(b.label || '')}</small></div><ol class="mean">${items}</ol>${b.senses.length > lim ? `<button class="more" data-all="1">展开全部 ${b.senses.length} 条 ${esc(b.pos)} 释义</button>` : ''}</div>`);
  });
  if (W.usage && W.usage.length) {
    L.push('<h3>常见用法</h3>');
    L.push(W.usage.slice(0, 4).map(u => `<div class="ex">${spkBtn(u[0], 1)}<div class="t"><span class="fr">${esc(u[0])}</span><span class="cz">${esc(u[1])}</span></div></div>`).join(''));
  }
  if (W.conj) {
    const c = W.conj;
    const badge = c.g === 3 ? '第三组 · 不规则' : (c.irr ? `第${c.g === 1 ? '一' : '二'}组 · 词干变化` : `第${c.g === 1 ? '一' : '二'}组 · 规则`);
    R.push(`<h3>直陈式现在时 <span class="badge"${c.irr ? '' : ' style="color:var(--mute);border-color:var(--rule)"'}>${badge}</span></h3>`);
    R.push('<table class="conj">' + c.rows.map(r => `<tr><td class="p">${esc(r[0])}</td><td>${r[3] ? `<span class="hl">${esc(r[1])}</span>` : esc(r[1])}<span class="end">${esc(r[2])}</span></td></tr>`).join('') + '</table>');
    if (c.note) R.push(`<div class="note">词干变化：${c.note.split(' → ').map((s, i) => i ? `<span class="hl">${esc(s)}</span>` : esc(s)).join(' → ')}</div>`);
    const pt = (lab, v) => v ? `<div class="pt"><span class="k">${lab}</span>${v[1] ? `<span class="hl">${esc(v[0])}</span>` : esc(v[0])}${spkBtn(v[0])}</div>` : '';
    if (c.pp || c.ppr) R.push(`<div class="parts">${pt('过去分词', c.pp)}${pt('现在分词', c.ppr)}</div>`);
  }
  const rel = W.rel || {};
  const rows = [];
  const lk = (w, id) => id ? `<span class="lk" data-open="${id}">${esc(w)}</span>` : esc(w);
  const findId = w => { const r = DATA.index.find(x => x[1] === w); return r ? r[0] : null; };
  if (rel.fam && rel.fam.length) rows.push(['同根词', rel.fam.map(f => `<span>${lk(f[0], findId(f[0]))}<em>${esc(f[1])}</em></span>`).join('')]);
  if (W.near && W.near.length) rows.push(['近形词', W.near.map(n => `<span>${lk(n[0], n[2])}<em>${esc(n[1])}</em></span>`).join('')]);
  if (rel.syn && rel.syn.length) rows.push(['近义词', rel.syn.map(s => `<span>${lk(s, findId(s))}</span>`).join('')]);
  if (rel.ant && rel.ant.length) rows.push(['反义词', rel.ant.map(s => `<span>${lk(s, findId(s))}</span>`).join('')]);
  if (rel.assoc && rel.assoc.length) rows.push(['联想', rel.assoc.map(a => `<span>${lk(a[0], findId(a[0]))}<em>${esc(a[1])}</em></span>`).join('')]);
  if (rows.length) { R.push('<h3>派生与关联</h3>'); R.push('<div class="grid">' + rows.map(r => `<div class="k">${r[0]}</div><div class="v">${r[1]}</div>`).join('') + '</div>'); }
  const foot = [];
  if (rel.mn) foot.push('助记：' + esc(rel.mn));
  if (rel.root) foot.push('词根：' + esc(rel.root));
  if (rel.ety) foot.push('词源：' + esc(rel.ety));
  if (W.cx && W.cx.some(c => c[2])) foot.push('<span class="star">*</span> 固定搭配中带 * 的为词库外补充');
  if (foot.length) R.push(`<div class="foot">${foot.join('<br>')}</div>`);
  R.push(`<h3>我的笔记</h3><textarea class="mynote" data-note="${W.id}" placeholder="写点什么…">${esc(rec.note || '')}</textarea>`);
  const two = W.conj || rows.length > 2;
  return `<div class="card${two ? ' two' : ''}"><div class="L">${L.join('')}</div><div class="R">${R.join('')}</div></div>`;
}
function bindCard(root, W, rerender) {
  root.querySelectorAll('[data-all]').forEach(b => b.onclick = () => rerender({ all: true }));
  root.querySelectorAll('[data-open]').forEach(b => b.onclick = () => WordView.open(+b.dataset.open));
  root.querySelectorAll('[data-note]').forEach(t => t.onchange = () => { const r = Object.assign({}, P(W.id)); r.note = t.value; saveProg(W.id, r); toast('笔记已保存'); });
}

/* ---------------- home ---------------- */
function counts() {
  let s0 = 0, s1 = 0, s2 = 0, s3 = 0, due = 0, overdue = 0, fav = 0;
  const td = today();
  for (const id of DATA.order) {
    const r = P(id);
    if (r.s === 1) s1++; else if (r.s === 2) { s2++; if (r.due <= td) { due++; if (r.due < td) overdue++; } } else if (r.s === 3) s3++; else s0++;
    if (r.fav) fav++;
  }
  return { s0, s1, s2, s3, due, overdue, fav };
}
function streak() {
  let n = 0, d = today();
  const has = x => SET.log[x] && (SET.log[x].n || SET.log[x].r);
  if (!has(d)) d = addDays(d, -1);
  while (has(d)) { n++; d = addDays(d, -1); }
  return n;
}
const Home = {
  render() {
    VIEW = 'home'; KEYS = null; SESSION = null;
    setBody('hasnav');
    const c = counts(), td = today(), tlog = SET.log[td] || { n: 0, r: 0 };
    const total = DATA.order.length;
    const left = c.s0 + c.s1;
    const eta = left ? addDays(td, Math.ceil(Math.max(0, left - Math.max(0, SET.dailyNew - tlog.n)) / SET.dailyNew) + (tlog.n >= SET.dailyNew ? 1 : 0)) : null;
    const etaTxt = eta ? (() => { const d = new Date(eta + 'T12:00:00'); return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`; })() : '已全部学完';
    const now = new Date(td + 'T12:00:00');
    const wk = '日一二三四五六'[now.getDay()];
    const h = new Date().getHours();
    const greet = h < 5 ? 'Bonne nuit.' : h < 18 ? 'Bonjour.' : 'Bonsoir.';
    const pct = x => (x / total * 100).toFixed(2) + '%';
    const newLeft = Math.max(0, SET.dailyNew - tlog.n);
    const saved = LS.get('sess', null);
    const learnLabel = saved && saved.type === 'learn' ? '继续学习' : (newLeft ? '开始学习' : '再学一组');
    const revLabel = saved && saved.type === 'review' ? '继续复习' : '开始复习';
    $app.innerHTML = `<div class="wrap home">
<div class="hd"><div><div class="d">${now.getMonth() + 1}月${now.getDate()}日 · 星期${wk}</div><div class="t">${greet}</div></div><div class="streak"><b>${streak()}</b>连续学习天数</div></div>
<div class="box">
 <div class="book"><span class="n">${esc(curBook().name)}</span><span class="c">共 ${total} 词 · <button class="lnk" id="books">管理词书</button></span></div>
 <div class="pbar"><i style="width:${pct(c.s3)};background:var(--accent)"></i><i style="width:${pct(c.s2)};background:var(--ink)"></i><i style="width:${pct(c.s1)};background:#B9AE9C"></i></div>
 <div class="legend"><span class="a">复习完成 ${c.s3}</span><span class="b">已学习 ${c.s2}</span><span class="c">学习中 ${c.s1}</span><span class="d">未学习 ${c.s0}</span></div>
 <div class="eta"><span>按每日 ${SET.dailyNew} 词，预计学完</span><b>${etaTxt}</b></div>
</div>
<div class="box">
 <div class="today">
  <div><div class="k">今日新词</div><div class="v">${tlog.n}<small> / ${SET.dailyNew}</small></div><div class="s">每组 ${SET.learnGroup} 词${c.s1 ? ` · 学习中 ${c.s1}` : ''}</div></div>
  <div><div class="k">待复习</div><div class="v">${c.due}</div><div class="s">${c.overdue ? `逾期 ${c.overdue} · ` : ''}今日已复习 ${tlog.r}</div></div>
 </div>
 <div class="go"><button class="btn p" id="goLearn"${left ? '' : ' disabled'}>${learnLabel}</button><button class="btn" id="goRev"${c.due || (saved && saved.type === 'review') ? '' : ' disabled'}>${revLabel}</button></div>
</div>
${Fun.homeHTML()}
<div class="lbl">学 习 设 置</div>
<div class="box set">
 <div class="row"><div class="l">每日新词<small>预计学完日期随之更新</small></div><div class="stp"><button id="dm">−</button><b>${SET.dailyNew}</b><button id="dp">+</button></div></div>
 <div class="row"><div class="l">新学每组<small>每组学完后进入拼写</small></div><div class="seg" data-k="learnGroup"><button class="${SET.learnGroup === 10 ? 'on' : ''}" data-v="10">10</button><button class="${SET.learnGroup === 20 ? 'on' : ''}" data-v="20">20</button></div></div>
 <div class="row"><div class="l">复习每组<small>每组复习完后进入拼写</small></div><div class="seg" data-k="reviewGroup"><button class="${SET.reviewGroup === 10 ? 'on' : ''}" data-v="10">10</button><button class="${SET.reviewGroup === 20 ? 'on' : ''}" data-v="20">20</button></div></div>
</div>
<div class="acct">${USER ? `${esc(USER.email)} · ${esc(Sync.status || '同步中…')} · <button id="logout">退出登录</button>` : `仅本机保存 · <button id="login">登录以同步</button>`}</div>
</div>${navHTML('home')}`;
    // changing a setting redraws the page: keep the scroll position
    const stay = () => { const y = window.scrollY; this.render(); window.scrollTo(0, y); };
    document.getElementById('dm').onclick = () => { SET.dailyNew = Math.max(5, SET.dailyNew - 5); saveSet(); stay(); };
    document.getElementById('dp').onclick = () => { SET.dailyNew = Math.min(200, SET.dailyNew + 5); saveSet(); stay(); };
    $app.querySelectorAll('.seg[data-k]').forEach(sg => sg.querySelectorAll('button').forEach(b => b.onclick = () => { SET[sg.dataset.k] = +b.dataset.v; saveSet(); stay(); }));
    Fun.bind();
    document.getElementById('books').onclick = () => Books.render();
    document.getElementById('goLearn').onclick = () => Session.start('learn');
    document.getElementById('goRev').onclick = () => Session.start('review');
    const lo = document.getElementById('logout'); if (lo) lo.onclick = async () => { if (await confirmBox('退出登录？', '本机进度会保留。')) { await Sync.push(); await SB.auth.signOut(); USER = null; Login.render(); } };
    const li = document.getElementById('login'); if (li) li.onclick = () => Login.render();
    bindNav();
  },
};
function navHTML(on) {
  return `<nav class="nav"><button class="${on === 'home' ? 'on' : ''}" data-nav="home">${SVG.home}首页</button><button class="${on === 'fav' ? 'on' : ''}" data-nav="fav">${SVG.star}收藏</button><button class="${on === 'lib' ? 'on' : ''}" data-nav="lib">${SVG.book}词库</button></nav>`;
}
function bindNav() { $app.querySelectorAll('[data-nav]').forEach(b => b.onclick = () => ({ home: () => Home.render(), fav: () => Lib.render('fav'), lib: () => Lib.render('lib') })[b.dataset.nav]()); }

/* ---------------- word books ---------------- */
function formBox(title, fields, okText = '确定') {
  // fields: [{k, label, ph, req}] → resolves {k: value} or null
  return new Promise(res => {
    $modal.innerHTML = `<div class="bg"><div class="dlg form"><div>${esc(title)}</div>${fields.map(f => `<label><span>${esc(f.label)}${f.req ? ' *' : ''}</span><input data-k="${f.k}" placeholder="${esc(f.ph || '')}" value="${esc(f.v || '')}" autocapitalize="off" autocorrect="off" spellcheck="false"></label>`).join('')}<div class="go"><button class="btn" data-a="0">取消</button><button class="btn p" data-a="1">${esc(okText)}</button></div></div></div>`;
    const ins = [...$modal.querySelectorAll('input')]; if (ins[0]) ins[0].focus();
    $modal.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
      if (b.dataset.a === '0') { $modal.innerHTML = ''; return res(null); }
      const out = {}; ins.forEach(i => { out[i.dataset.k] = i.value.trim(); });
      const miss = fields.find(f => f.req && !out[f.k]);
      if (miss) { toast(`请填写${miss.label}`); return; }
      $modal.innerHTML = ''; res(out);
    });
  });
}
const normW = s => String(s || '').normalize('NFC').trim().replace(/[’`]/g, "'").replace(/\s+/g, ' ').toLowerCase();
const POS_TOK = /(?:^|\s)(v\.\s?t\.\s?indir\.|v\.\s?t\.|v\.\s?i\.|v\.\s?pr\.|v\.\s?impers\.|n\.\s?m\.\s?pl\.|n\.\s?f\.\s?pl\.|n\.\s?m\.|n\.\s?f\.|n\.|a\.|adj\.|adv\.|prép\.|conj\.|interj\.|pron\.)(?=\s|$)/g;
// turn a free-text meaning ("n.f. 1. 小街 2. 空隙" or "小街；胡同") into card blocks
function parseMeaning(raw, pos, ex, exZh) {
  raw = String(raw || '').replace(/\s+/g, ' ').trim();
  const parts = []; let m, last = 0, lastPos = pos || '';
  POS_TOK.lastIndex = 0;
  while ((m = POS_TOK.exec(raw))) { const t = raw.slice(last, m.index).trim(); if (t) parts.push([lastPos, t]); lastPos = m[1].replace(/\s/g, '').replace(/^adj\./, 'a.'); last = m.index + m[0].length; }
  const t = raw.slice(last).trim(); if (t || !parts.length) parts.push([lastPos, t]);
  const blocks = parts.map(([p, txt]) => {
    let ss = txt.split(/(?:^|\s)\d{1,2}[.、)]\s*/).map(x => x.trim()).filter(Boolean);
    if (!ss.length) ss = [txt];
    return { pos: p, label: '', senses: ss.map(z => ({ zh: z.replace(/^[;；,，\s]+|[;；,，\s]+$/g, ''), x: null })) };
  });
  if (ex && blocks[0] && blocks[0].senses[0]) blocks[0].senses[0].x = [ex, exZh || ''];
  return blocks;
}
const BUILTIN_BY_W = () => { if (!DATA._bw) { DATA._bw = new Map(); DATA.builtin.forEach(r => { if (!DATA._bw.has(normW(r[1]))) DATA._bw.set(normW(r[1]), r[0]); }); } return DATA._bw; };
// add words [{w, ipa, pos, zh, en, ex, exZh}] to the current book; returns {added, dict, dup, bad}
function addWords(list) {
  const b = curBook(), have = new Map();
  bookIds(b).forEach(id => { const r = DATA.byId[id]; if (r) have.set(normW(r.w), id); });
  const cwByW = new Map(Object.values(SET.cw).map(W => [normW(W.w), W.id]));
  let added = 0, dict = 0, dup = 0, bad = 0;
  for (const it of list) {
    const key = normW(it.w);
    if (!key || !/[a-zà-ÿœæ]/i.test(key)) { bad++; continue; }
    if (have.has(key)) { dup++; continue; }
    let id = BUILTIN_BY_W().get(key);
    if (id) dict++;
    else if (cwByW.has(key)) id = cwByW.get(key);
    else {
      if (!it.zh) { bad++; continue; }
      SET.cwn = Math.max(SET.cwn || 0, ...Object.keys(SET.cw).map(Number).map(n => n - CW0 + 1), 0);
      id = CW0 + SET.cwn; SET.cwn++;
      SET.cw[id] = { id, w: it.w.trim(), ipa: it.ipa ? (/^\[/.test(it.ipa) ? it.ipa : `[${it.ipa}]`) : '', en: it.en || '', forms: '', blocks: parseMeaning(it.zh, it.pos, it.ex, it.exZh), usage: [], exs: [], rel: {}, custom: 1 };
      cwByW.set(key, id);
    }
    if (b.id === 'main') (b.extra = b.extra || []).push(id); else (b.ids = b.ids || []).push(id);
    have.set(key, id); added++;
  }
  saveSet();
  return { added, dict, dup, bad };
}
// file → rows of {w, ipa, pos, zh, en, ex, exZh}
const COLS = {
  w: ['单词', '词', '法语', '法语单词', 'word', 'mot', 'mots', 'french', 'français'],
  ipa: ['音标', 'ipa', 'phonétique', 'phonetic', '发音'],
  pos: ['词性', 'pos', 'nature'],
  zh: ['释义', '中文', '中文释义', '意思', '解释', 'meaning', 'chinese', 'définition', 'sens'],
  en: ['英文', '英文释义', 'english', 'en', 'anglais'],
  ex: ['例句', 'example', 'exemple'],
  exZh: ['例句翻译', '翻译', '例句中文', 'translation', 'traduction'],
};
function rowsToWords(rows) {
  rows = rows.filter(r => r && r.some(c => String(c == null ? '' : c).trim()));
  if (!rows.length) return [];
  const head = rows[0].map(c => normW(c));
  const idx = {};
  for (const [k, names] of Object.entries(COLS)) { const i = head.findIndex(h => names.includes(h)); if (i >= 0) idx[k] = i; }
  let body = rows;
  if (idx.w !== undefined) body = rows.slice(1);
  else if (rows[0].length >= 4 && /^\d+$/.test(String(rows[0][0]).trim())) Object.assign(idx, { w: 1, ipa: 2, zh: 3 });   // "#,单词,音标,释义" without a header
  else Object.assign(idx, { w: 0, zh: 1 });
  const g = (r, k) => idx[k] === undefined ? '' : String(r[idx[k]] == null ? '' : r[idx[k]]).trim();
  return body.map(r => ({ w: g(r, 'w'), ipa: g(r, 'ipa'), pos: g(r, 'pos'), zh: g(r, 'zh'), en: g(r, 'en'), ex: g(r, 'ex'), exZh: g(r, 'exZh') }));
}
function loadScript(src) { return new Promise((res, rej) => { if (window.XLSX) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
async function readFile(file) {
  await loadScript('vendor/xlsx.mini.min.js');
  const buf = await file.arrayBuffer();
  const wb = /\.csv$/i.test(file.name) ? XLSX.read(new TextDecoder('utf-8').decode(buf).replace(/^﻿/, ''), { type: 'string', raw: true }) : XLSX.read(buf, { type: 'array' });
  const ws = wb.Sheets[wb.SheetNames[0]];
  return rowsToWords(XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '' }));
}
const Books = {
  render() {
    VIEW = 'books'; KEYS = null; setBody('hasnav');
    const B = books();
    const stat = b => { const ids = bookIds(b).filter(id => DATA.byId[id]); let done = 0; ids.forEach(id => { if ((P(id).s || 0) >= 2) done++; }); return { n: ids.length, done }; };
    $app.innerHTML = `<div class="wrap home"><div class="hd"><div><div class="d">词书管理</div><div class="t">Livres</div></div></div>
<div class="books">${B.list.map(b => { const st = stat(b), on = b.id === B.cur; return `<div class="box bk${on ? ' on' : ''}">
 <div class="book"><span class="n">${esc(b.name)}${on ? '<span class="chip">当前</span>' : ''}</span><span class="c">${st.n} 词 · 已学 ${st.done}</span></div>
 <div class="acts">${on ? '' : `<button class="btn" data-sw="${b.id}">切换到这本</button>`}<button class="btn" data-rs="${b.id}">重置进度</button>${b.id === 'main' ? '' : `<button class="btn" data-rn="${b.id}">重命名</button><button class="btn dang" data-del="${b.id}">删除</button>`}</div>
</div>`; }).join('')}</div>
<div class="lbl">当 前 词 书 · ${esc(curBook().name)}</div>
<div class="box"><div class="go"><button class="btn p" id="addw">添加单词</button><button class="btn" id="imp">导入 Excel / CSV</button></div>
<input type="file" id="file" accept=".xlsx,.xls,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel" hidden>
<div class="hint">导入文件第一行写列名：<b>单词</b>（必填）、<b>释义</b>（中文，词典里已有的词可不填）、音标、词性、英文、例句、例句翻译。重复的单词会自动跳过。</div></div>
<div class="go" style="margin-top:14px"><button class="btn" id="newb">＋ 新建词书</button></div>
</div>${navHTML('home')}`;
    bindNav();
    const again = () => { loadIndex().then(() => this.render()); };
    $app.querySelectorAll('[data-sw]').forEach(x => x.onclick = async () => { B.cur = x.dataset.sw; saveSet(); LS.set('sess', null); await loadIndex(); toast('已切换词书'); Home.render(); });
    $app.querySelectorAll('[data-rs]').forEach(x => x.onclick = async () => {
      const b = B.list.find(y => y.id === x.dataset.rs);
      if (!await confirmBox(`重置「${b.name}」的学习进度？`, '这本书里所有单词回到未学习（收藏和笔记保留）。同一个单词若也在别的词书里，进度一起重置。此操作无法撤销。', '重置')) return;
      let n = 0; bookIds(b).forEach(id => { const r = PROG[id]; if (r && (r.s || r.st || r.due)) { saveProg(id, { s: 0, fav: r.fav, note: r.note }); n++; } });
      if (b.id === B.cur) LS.set('sess', null);
      toast(`已重置 ${n} 个单词`); this.render();
    });
    $app.querySelectorAll('[data-rn]').forEach(x => x.onclick = async () => {
      const b = B.list.find(y => y.id === x.dataset.rn);
      const v = await formBox('重命名词书', [{ k: 'name', label: '名称', v: b.name, req: 1 }]); if (!v) return;
      b.name = v.name; saveSet(); this.render();
    });
    $app.querySelectorAll('[data-del]').forEach(x => x.onclick = async () => {
      const b = B.list.find(y => y.id === x.dataset.del);
      if (!await confirmBox(`删除「${b.name}」？`, '词书和其中自建的单词会被删除，单词的学习记录保留。此操作无法撤销。', '删除')) return;
      B.list = B.list.filter(y => y !== b);
      if (B.cur === b.id) { B.cur = 'main'; LS.set('sess', null); }
      const used = new Set(); B.list.forEach(y => bookIds(y).forEach(id => used.add(id)));
      Object.keys(SET.cw).forEach(id => { if (!used.has(+id)) delete SET.cw[id]; });
      saveSet(); toast('已删除'); again();
    });
    document.getElementById('newb').onclick = async () => {
      const v = await formBox('新建词书', [{ k: 'name', label: '名称', ph: '例如：DELF B1 补充', req: 1 }], '创建'); if (!v) return;
      const id = 'b' + Date.now().toString(36);
      B.list.push({ id, name: v.name, ids: [] }); B.cur = id; saveSet(); LS.set('sess', null);
      toast('已创建并切换到新词书'); again();
    };
    document.getElementById('addw').onclick = async () => {
      const v = await formBox(`添加到「${curBook().name}」`, [
        { k: 'w', label: '单词', ph: 'ruelle', req: 1 }, { k: 'zh', label: '中文释义', ph: '词典里已有的词可不填' }, { k: 'pos', label: '词性', ph: 'n.f.' },
        { k: 'ipa', label: '音标', ph: 'rɥɛl' }, { k: 'en', label: '英文释义' }, { k: 'ex', label: '例句' }, { k: 'exZh', label: '例句翻译' }], '添加');
      if (!v) return;
      const r = addWords([v]);
      toast(r.dup ? '这个单词已在当前词书里，没有重复添加' : r.bad ? '词典里没有这个词，请填写中文释义' : r.dict ? '已添加（用内置词典的完整释义）' : '已添加');
      again();
    };
    const file = document.getElementById('file');
    document.getElementById('imp').onclick = () => file.click();
    file.onchange = async () => {
      const f = file.files[0]; if (!f) return;
      toast('读取中…');
      try {
        const rows = await readFile(f);
        if (!rows.length) return toast('文件里没有找到单词');
        const r = addWords(rows);
        await loadIndex(); this.render();
        await confirmBox('导入完成', `新增 ${r.added} 个（其中 ${r.dict} 个用内置词典的完整释义）· 重复跳过 ${r.dup} 个${r.bad ? ` · 无法识别 ${r.bad} 行（缺单词或释义）` : ''}`, '好', '关闭');
      } catch (e) { console.warn(e); toast('读取失败：' + (e.message || e)); }
      file.value = '';
    };
  },
};

/* ---------------- library / favourites ---------------- */
const Lib = {
  q: '', filter: 'all',
  render(mode) {
    VIEW = mode; KEYS = null; setBody('hasnav');
    const st = { all: '全部', 0: '未学习', 1: '学习中', 2: '已学习', 3: '复习完成' };
    $app.innerHTML = `<div class="wrap home"><div class="hd"><div><div class="d">${mode === 'fav' ? '我的收藏' : '词库检索'}</div><div class="t">${mode === 'fav' ? 'Favoris' : 'Lexique'}</div></div></div>
<input class="search" placeholder="搜索法语或中文…" value="${esc(this.q)}" autocapitalize="off" autocorrect="off" spellcheck="false">
${mode === 'lib' ? `<div class="filters">${Object.entries(st).map(([k, v]) => `<button data-f="${k}" class="${String(this.filter) === k ? 'on' : ''}">${v}</button>`).join('')}</div>` : ''}
<div class="list"></div></div>${navHTML(mode)}`;
    const inp = $app.querySelector('.search');
    inp.oninput = () => { this.q = inp.value; this.fill(mode); };
    $app.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { this.filter = b.dataset.f; this.render(mode); });
    this.fill(mode); bindNav();
  },
  fill(mode) {
    const q = this.q.trim().toLowerCase();
    const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
    const nq = norm(q);
    let rows = DATA.index.filter(r => {
      if (!DATA.inBook.has(r[0])) return false;
      const p = P(r[0]);
      if (mode === 'fav' && !p.fav) return false;
      if (mode === 'lib' && this.filter !== 'all' && String(p.s || 0) !== this.filter) return false;
      if (!q) return true;
      return norm(r[1].toLowerCase()).includes(nq) || r[3].includes(q);
    });
    if (q) rows.sort((a, b) => (norm(a[1].toLowerCase()).startsWith(nq) ? 0 : 1) - (norm(b[1].toLowerCase()).startsWith(nq) ? 0 : 1) || a[1].length - b[1].length);
    const lab = ['', '学习中', '已学习', '复习完成'];
    const html = rows.slice(0, 200).map(r => { const p = P(r[0]); return `<div class="li" data-open="${r[0]}"><span class="w">${esc(r[1])}${p.s ? `<span class="chip">${lab[p.s]}</span>` : ''}</span><span class="z">${esc(r[2])} ${esc(r[3])}</span></div>`; }).join('');
    const list = $app.querySelector('.list');
    list.innerHTML = html || `<div class="tip">${mode === 'fav' ? '还没有收藏。学习时点 ☆ 收藏单词。' : '没有找到。'}</div>`;
    if (rows.length > 200) list.insertAdjacentHTML('beforeend', `<div class="tip">共 ${rows.length} 条，显示前 200 条</div>`);
    list.querySelectorAll('[data-open]').forEach(el => el.onclick = () => WordView.open(+el.dataset.open, mode));
  },
};
const WordView = {
  async open(id, back) {
    const prevView = VIEW, prevKeys = KEYS, prevHTML = $app.innerHTML, prevBody = document.body.className, prevScroll = window.scrollY;
    const W = await getWord(id);
    const draw = (o = {}) => {
      const r = P(id);
      $app.innerHTML = `<div class="wrap"><div class="top"><button class="ic" id="wb">${SVG.back}</button><span style="flex:1"></span><button class="ic${r.fav ? ' on' : ''}" id="wf">${SVG.star}</button></div>${cardHTML(W, o)}</div>`;
      bindCard($app, W, draw);
      document.getElementById('wf').onclick = () => { const rr = Object.assign({}, P(id)); rr.fav = !rr.fav; saveProg(id, rr); draw(o); };
      document.getElementById('wb').onclick = close;
    };
    const close = () => {
      if (SESSION && prevView === 'session') { $app.innerHTML = prevHTML; document.body.className = prevBody; KEYS = prevKeys; Session.redraw(); window.scrollTo(0, prevScroll); return; }
      if (prevView === 'fav' || prevView === 'lib') Lib.render(prevView); else Home.render();
    };
    setBody(''); KEYS = e => { if (e.key === 'Escape') close(); };
    draw(); TTS.say(W.w);
  },
};

/* ---------------- learning / review session ---------------- */
/*
 Learn: each word starts at step 1. step1 (word+example), step2 (word only): 认识/模糊/不认识.
   认识 → next step ; 模糊 at step1 or 不认识 anywhere → back to new (step 1) ; 模糊 at step2 → step 1.
   step3: 4-choice Chinese meaning ; correct → learned today (first review tomorrow) ; wrong → back to step 1.
 Review: starts at step 2, same rules. After step 3 → schedule next review.
 After every answer the full card is shown (下一词 / 记错了).
 After the whole group: spelling stage.
*/
let SESSION = null;
const Session = {
  async start(type) {
    let saved = LS.get('sess', null);
    if (saved && saved.type === type && saved.day === today()) { SESSION = saved; }
    else {
      const td = today();
      let ids = [];
      if (type === 'learn') {
        const learning = DATA.order.filter(id => P(id).s === 1);
        const fresh = DATA.order.filter(id => !P(id).s);
        ids = learning.concat(fresh).slice(0, SET.learnGroup);
        ids.forEach(id => { const r = P(id); if (!r.s) saveProg(id, Object.assign({}, r, { s: 1, st: 1 })); });
      } else {
        ids = DATA.order.filter(id => P(id).s === 2 && P(id).due <= td).sort((a, b) => P(a).due < P(b).due ? -1 : P(a).due > P(b).due ? 1 : 0).slice(0, SET.reviewGroup);
      }
      if (!ids.length) { toast(type === 'learn' ? '没有可学的新词了' : '今天没有要复习的词'); return Home.render(); }
      const step = {}, flag = {};
      ids.forEach(id => { step[id] = type === 'learn' ? 1 : 2; flag[id] = { mz: 0, bad: 0 }; });
      SESSION = { type, day: td, ids, queue: ids.slice(), step, flag, done: [], phase: 'cards', ans: null, hist: [], spell: null };
    }
    SESSION.words = await getWords(SESSION.ids);
    this.persist();
    VIEW = 'session';
    this.redraw();
  },
  persist() { if (!SESSION) return; const { words, ...s } = SESSION; LS.set('sess', s); },
  end() { LS.set('sess', null); SESSION = null; },
  snapshot() {
    const { words, hist, ...s } = SESSION;
    const id = SESSION.queue[0];
    SESSION.hist.push({ s: JSON.stringify(s), id, rec: JSON.stringify(PROG[id] || null), log: JSON.stringify(SET.log[today()] || null) });
    if (SESSION.hist.length > 30) SESSION.hist.shift();
  },
  undo() {
    const h = SESSION.hist.pop(); if (!h) return;
    const words = SESSION.words, hist = SESSION.hist;
    SESSION = Object.assign(JSON.parse(h.s), { words, hist });
    const rec = JSON.parse(h.rec); if (rec) saveProg(h.id, rec);
    const lg = JSON.parse(h.log); if (lg) { SET.log[today()] = lg; saveSet(); }
    this.persist(); this.redraw();
  },
  topHTML() {
    const S = SESSION, id = S.queue[0];
    const total = S.ids.length, done = S.done.length;
    const r = id ? P(id) : {};
    return `<div class="top"><button class="ic" id="sb" aria-label="返回">${SVG.back}</button><span>${done}/${total}</span><div class="bar"><i style="width:${done / total * 100}%"></i></div>
<button class="ic" id="su" aria-label="撤销"${S.hist.length ? '' : ' disabled'}>${SVG.undo}</button>
${id && S.phase === 'cards' ? `<button class="ic${r.fav ? ' on' : ''}" id="sf" aria-label="收藏">${SVG.star}</button><button class="ic txt" id="sk" title="标为熟词，不再出现">熟</button>` : ''}</div>`;
  },
  bindTop() {
    document.getElementById('sb').onclick = () => { this.persist(); Sync.push(); Home.render(); };
    const u = document.getElementById('su'); if (u) u.onclick = () => this.undo();
    const f = document.getElementById('sf'); if (f) f.onclick = () => { const id = SESSION.queue[0]; const r = Object.assign({}, P(id)); r.fav = !r.fav; saveProg(id, r); f.classList.toggle('on', !!r.fav); };
    const k = document.getElementById('sk'); if (k) k.onclick = async () => {
      if (!await confirmBox('标为熟词？', '这个词以后不会再出现在学习和复习里（可撤销）。')) return;
      this.snapshot();
      const id = SESSION.queue.shift();
      saveProg(id, Object.assign({}, P(id), { s: 3, known: 1 }));
      SESSION.done.push(id); SESSION.ans = null; this.persist(); this.next();
    };
  },
  redraw() {
    const S = SESSION;
    if (S.phase === 'spell') return Spell.render();
    if (S.phase === 'end') return this.finish();
    if (!S.queue.length) { S.phase = 'spell'; Spell.init(); return Spell.render(); }
    const id = S.queue[0], W = S.words[id];
    if (S.ans) return this.showCard(W);
    const st = S.step[id];
    setBody('hasdock');
    let body = '', dock = '';
    const tag = `<div class="steptag">${S.type === 'learn' ? '新学' : '复习'} · 第 ${st} 步</div>`;
    if (st === 1 || st === 2) {
      const sent = st === 1 ? sentenceFor(W) : null;
      body = `${tag}<div class="qword">${esc(W.w)}</div><div class="wline"><span class="ipa">${esc(W.ipa)}</span>${spkBtn(W.w)}</div>
${sent ? `<div class="qex">${spkBtn(sent[0], 1)}<div>${boldWord(sent[0], W.w)}${sent[2] ? '<span class="aitag">AI生成</span>' : ''}${sent[1] ? `<button class="qcz hid" onclick="this.classList.remove('hid')"><span>点击显示翻译</span><i>${esc(sent[1])}</i></button>` : ''}</div></div>` : ''}<div class="sp"></div><div class="tip">瞬间想起词义选「认识」，想了一会儿才想起选「模糊」</div>`;
      dock = `<button class="step" data-a="yes"><kbd>1</kbd>认识</button><button class="step" data-a="mz"><kbd>2</kbd>模糊</button><button class="step" data-a="no"><kbd>3</kbd>不认识</button>`;
    } else {
      if (!S.opts || S.opts.id !== id) S.opts = { id, list: this.options(W) };
      body = `${tag}<div class="qword">${esc(W.w)}</div><div class="wline"><span class="ipa">${esc(W.ipa)}</span>${spkBtn(W.w)}</div>
<div class="opts">${S.opts.list.map((o, i) => `<button class="opt" data-o="${i}"><small>${esc(o.pos)}</small>${esc(o.zh)}</button>`).join('')}</div><div class="sp"></div><div class="tip">先回想词义再选择，想不起来点「看答案」</div>`;
      dock = `<button class="step" data-a="no"><kbd>0</kbd>看答案</button>`;
    }
    $app.innerHTML = `<div class="wrap">${this.topHTML()}<div class="stage">${body}</div></div><div class="dock"><div class="in">${dock}</div></div>`;
    this.bindTop();
    $app.querySelectorAll('.dock [data-a]').forEach(b => b.onclick = () => this.answer(b.dataset.a));
    $app.querySelectorAll('[data-o]').forEach(b => b.onclick = () => this.pick(+b.dataset.o));
    KEYS = e => {
      if (st < 3) { if (e.key === '1') this.answer('yes'); else if (e.key === '2') this.answer('mz'); else if (e.key === '3') this.answer('no'); }
      else { if (/^[1-4]$/.test(e.key)) this.pick(+e.key - 1); else if (e.key === '0') this.answer('no'); }
      if (e.key === 'Escape') document.getElementById('sb').click();
    };
    if (!S.spoke || S.spoke !== id + ':' + st) { S.spoke = id + ':' + st; TTS.say(W.w); }
  },
  options(W) {
    let fs = firstSense(W), rz = '';
    outer: for (const b of W.blocks) for (const x of b.senses) { const q = quizZh(x.zh); if (q) { fs = { pos: b.pos, s: x }; rz = q; break outer; } }
    const right = { pos: fs.pos, zh: rz || fs.s.zh, ok: 1, w: W.w };
    const seen = new Set([right.zh]);
    const out = [right];
    const cand = [];
    (W.near || []).forEach(n => { const r = DATA.byId[n[2]]; if (r) cand.push(r); });
    const same = DATA.index.filter(r => r[2] === fs.pos && r[0] !== W.id);
    for (let i = 0; i < 30 && same.length; i++) { const r = same[Math.floor(Math.random() * same.length)]; cand.push(DATA.byId[r[0]]); }
    for (const c of cand) { if (out.length >= 4) break; const z = c && quizZh(c.z); if (z && !seen.has(z)) { seen.add(z); out.push({ pos: c.pos, zh: z, ok: 0, w: c.w }); } }
    for (let g = 0; out.length < 4 && g < 200; g++) { const r = DATA.index[Math.floor(Math.random() * DATA.index.length)]; const z = quizZh(r[3]); if (z && !seen.has(z) && r[0] !== W.id) { seen.add(z); out.push({ pos: r[2], zh: z, ok: 0, w: r[1] }); } }
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    return out;
  },
  pick(i) {
    const S = SESSION; const o = S.opts.list[i]; if (!o) return;
    const btns = $app.querySelectorAll('[data-o]');
    btns.forEach((b, k) => { if (S.opts.list[k].ok) b.classList.add('ok'); });
    KEYS = null;
    // right or wrong: reveal which French word each meaning belongs to, then tap to see the card
    const go = () => { KEYS = null; this.answer(o.ok ? 'yes' : 'no'); };
    if (!o.ok) btns[i].classList.add('bad');
    btns.forEach((b, k) => { const w = S.opts.list[k].w; if (w) b.insertAdjacentHTML('beforeend', `<span class="ow">${esc(w)}</span>`); b.onclick = go; b.classList.add('rev'); });
    const tip = $app.querySelector('.tip'); if (tip) tip.textContent = o.ok ? '答对了！点击任意选项或按空格，查看单词卡片' : '点击任意选项或按空格，查看正确单词卡片';
    const d = $app.querySelector('.dock .in'); if (d) d.innerHTML = '<button class="step pri" id="gocard"><kbd>␣</kbd>查看单词</button>';
    const g = document.getElementById('gocard'); if (g) g.onclick = go;
    KEYS = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); go(); } };
  },
  answer(a) {
    const S = SESSION; this.snapshot();
    S.ans = { a, step: S.step[S.queue[0]] };
    this.persist(); this.redraw();
  },
  showCard(W) {
    const S = SESSION; const pos = S.ans.a === 'yes';
    setBody('hasdock');
    const draw = (o = {}) => {
      $app.innerHTML = `<div class="wrap">${this.topHTML()}${cardHTML(W, o)}</div><div class="dock"><div class="in">
<button class="step pri" data-n="next"><kbd>␣</kbd>下一词</button>${pos ? '<button class="step" data-n="wrong"><kbd>X</kbd>记错了</button>' : ''}</div></div>`;
      this.bindTop(); bindCard($app, W, draw);
      $app.querySelectorAll('[data-n]').forEach(b => b.onclick = () => this.advance(b.dataset.n === 'wrong'));
    };
    draw();
    KEYS = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); this.advance(false); } else if (pos && (e.key === 'x' || e.key === 'X')) this.advance(true); };
  },
  advance(wrong) {
    const S = SESSION; const id = S.queue[0];
    let { a, step } = S.ans;
    if (wrong) { this.snapshot(); a = 'no'; }
    S.ans = null; S.opts = null;
    const f = S.flag[id];
    S.queue.shift();
    if (a === 'yes') {
      if (step < 3) { S.step[id] = step + 1; this.reinsert(id); }
      else { this.complete(id); }
    } else {
      if (a === 'mz') f.mz = 1; else f.bad = 1;
      S.step[id] = 1; this.reinsert(id);
      const r = Object.assign({}, P(id)); r.st = 1; saveProg(id, r);
    }
    if (S.queue.length && S.step[S.queue[0]]) { const r = P(S.queue[0]); if (r.st !== S.step[S.queue[0]] && S.type === 'learn') saveProg(S.queue[0], Object.assign({}, r, { st: S.step[S.queue[0]] })); }
    this.persist(); this.next();
  },
  reinsert(id) { const q = SESSION.queue; const k = Math.min(q.length, 3 + Math.floor(Math.random() * 3)); q.splice(k, 0, id); },
  complete(id) {
    const S = SESSION, td = today(), f = S.flag[id];
    const r = Object.assign({}, P(id));
    if (S.type === 'learn') {
      Object.assign(r, { s: 2, st: 0, ivl: 0, ef: 2.5, reps: 0, lap: 0, due: addDays(td, 1), lt: td });
      logDay('n');
    } else {
      const grade = f.bad ? 0 : f.mz ? 1 : 2;
      let ivl = r.ivl || 1, ef = r.ef || 2.5;
      // 认识 ladder 1 → 3 → 7 → 15 → 30 → 60 → 已掌握; a saved interval (jittered, or from the old x2.5 curve) snaps to its nearest rung first
      const LAD = [1, 3, 7, 15, 30, 60];
      const rung = v => LAD.reduce((b, x, i) => Math.abs(Math.log(v / x)) < Math.abs(Math.log(v / LAD[b])) ? i : b, 0);
      let done = false;
      if (r.reps === 0 || !r.reps) ivl = grade === 2 ? 3 : grade === 1 ? 2 : 1;
      else if (grade === 2) { const k = rung(Math.max(ivl, 1)) + 1; if (k < LAD.length) ivl = LAD[k]; else if ((r.reps || 0) >= 4) { done = true; ivl = 120; } else ivl = 60; }
      else if (grade === 1) { ivl = Math.max(2, Math.round(Math.max(ivl, 1) * 1.2)); ef = Math.max(1.3, ef - 0.15); }
      else { ivl = 1; ef = Math.max(1.3, ef - 0.2); r.lap = (r.lap || 0) + 1; }
      if (ivl > 4 && !done) ivl = Math.round(ivl * (0.9 + Math.random() * 0.2));
      Object.assign(r, { ivl, ef, reps: (r.reps || 0) + 1, due: addDays(td, ivl), lr: td });
      if (done || ivl > 100) r.s = 3;
      logDay('r');
    }
    saveProg(id, r);
    S.done.push(id);
  },
  next() { window.scrollTo(0, 0); this.redraw(); },
  finish() {
    const S = SESSION;
    setBody('');
    const isL = S.type === 'learn';
    const td = today(), tlog = SET.log[td] || { n: 0, r: 0 };
    const c = counts();
    $app.innerHTML = `<div class="wrap"><div class="done"><div class="big">Bravo !</div><p>本组 ${S.ids.length} 个词已${isL ? '学完' : '复习完'}，拼写也完成了。<br>${isL ? `今日新词 ${tlog.n} / ${SET.dailyNew}` : `还有 ${c.due} 个词待复习`}</p>
<div class="go"><button class="btn" id="fh">回首页</button><button class="btn p" id="fn"${(isL ? c.s0 + c.s1 : c.due) ? '' : ' disabled'}>${isL ? '再学一组' : '继续复习'}</button></div></div></div>`;
    document.getElementById('fh').onclick = () => { this.end(); Home.render(); };
    document.getElementById('fn').onclick = () => { this.end(); this.start(S.type); };
    KEYS = null; Sync.push();
  },
};

/* ---------------- spelling ---------------- */
const normSp = s => s.normalize('NFC').trim().replace(/[’`]/g, "'").replace(/\s+/g, ' ').toLowerCase();
const Spell = {
  init() { const S = SESSION; S.spell = { list: S.ids.slice(), i: 0, wrong: [], retype: false, last: null, round: 1 }; Session.persist(); },
  render() {
    const S = SESSION, sp = S.spell;
    if (sp.i >= sp.list.length) {
      if (sp.wrong.length) { sp.list = sp.wrong.slice(); sp.wrong = []; sp.i = 0; sp.round++; }
      else { S.phase = 'end'; Session.persist(); return Session.finish(); }
    }
    const id = sp.list[sp.i], W = S.words[id];
    setBody('');
    const ms = shortMeaning(W, 2);
    const dots = sp.list.map((x, k) => `<i class="${k < sp.i ? 'd' : ''}"></i>`).join('');
    $app.innerHTML = `<div class="wrap"><div class="top"><button class="ic" id="pb">${SVG.back}</button><span>拼写${sp.round > 1 ? ` · 第 ${sp.round} 轮` : ''}</span><div class="dots">${dots}</div><button class="ic txt" id="pq">放弃</button></div>
<div class="stage">
<div class="spz">${ms.map(m => `<small>${esc(m.pos)}</small>${esc(m.zh)}`).join('')}</div>
<div class="wline" style="margin-top:10px"><span class="ipa">${esc(W.ipa)}</span>${spkBtn(W.w)}</div>
<input class="spin" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" lang="fr" enterkeyhint="done" placeholder="${sp.retype ? '照着正确拼写再输入一遍' : '输入单词'}">
<div class="spres">${sp.retype && sp.last ? sp.last : ''}</div>
<div class="sphint">${sp.retype ? '拼错了，照正确拼写重新输入后继续' : '按回车提交 · 重音符号要写对'}</div>
<div class="sp"></div>
<div class="go" style="margin-bottom:24px"><button class="btn" id="ps">${SVG.spk.replace('<svg', '<svg style="width:15px;height:15px;stroke:currentColor;fill:none;vertical-align:-2px"')} 再听一遍</button><button class="btn p" id="pk">提交</button></div>
</div></div>`;
    const inp = $app.querySelector('.spin');
    setTimeout(() => inp.focus(), 50);
    const submit = () => this.check(inp.value);
    document.getElementById('pk').onclick = submit;
    document.getElementById('ps').onclick = () => { TTS.say(W.w); inp.focus(); };
    document.getElementById('pb').onclick = () => { Session.persist(); Home.render(); };
    document.getElementById('pq').onclick = async () => { if (await confirmBox('确定放弃拼写测试吗？', '放弃后将无法继续拼写本组单词。', '放弃')) { S.phase = 'end'; Session.persist(); Session.finish(); } };
    KEYS = e => { if (e.key === 'Enter') { e.preventDefault(); submit(); } };
    if (sp.spoke !== id + ':' + sp.round + ':' + sp.retype) { sp.spoke = id + ':' + sp.round + ':' + sp.retype; TTS.say(W.w); }
  },
  diff(typed, word) {
    // LCS-based colouring of the correct word: green = typed right, red = missed/wrong
    const a = normSp(typed), b = word;
    const bl = b.toLowerCase();
    const n = a.length, m = bl.length, dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = a[i] === bl[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    let i = 0, j = 0, out = '';
    while (j < m) {
      if (i < n && a[i] === bl[j]) { out += `<span class="g">${esc(b[j])}</span>`; i++; j++; }
      else if (i < n && dp[i + 1][j] >= dp[i][j + 1]) { i++; }
      else { out += `<span class="r">${esc(b[j])}</span>`; j++; }
    }
    return out;
  },
  check(val) {
    const S = SESSION, sp = S.spell, id = sp.list[sp.i], W = S.words[id];
    if (!val.trim()) return;
    const ok = normSp(val) === normSp(W.w);
    const res = $app.querySelector('.spres');
    if (sp.retype) {
      if (ok) { sp.retype = false; sp.last = null; sp.i++; Session.persist(); this.render(); }
      else { res.innerHTML = sp.last; $app.querySelector('.spin').value = ''; toast('还是不对，照着上面的拼写输入'); }
      return;
    }
    if (ok) {
      res.innerHTML = `<span class="g">${esc(W.w)}</span> ✓`;
      KEYS = null;
      setTimeout(() => { sp.i++; Session.persist(); this.render(); }, 700);
    } else {
      sp.wrong.push(id);
      sp.last = this.diff(val, W.w);
      sp.retype = true; Session.persist(); this.render();
    }
  },
};

/* ---------------- login ---------------- */
const Login = {
  render(msg) {
    VIEW = 'login'; KEYS = null; setBody('');
    $app.innerHTML = `<div class="login"><h1>Mots</h1><p>法语单词 · 登录后进度在 iPhone、iPad、Mac 间同步</p>
<input id="em" type="email" placeholder="邮箱" autocomplete="email" autocapitalize="off">
<input id="pw" type="password" placeholder="密码（至少 6 位）" autocomplete="current-password">
<div class="err" id="er">${esc(msg || '')}</div>
<div class="go" style="margin-top:0"><button class="btn" id="su">注册</button><button class="btn p" id="si">登录</button></div>
<div class="alt"><button id="skip">先不登录，仅本机使用</button></div></div>`;
    const em = document.getElementById('em'), pw = document.getElementById('pw'), er = document.getElementById('er');
    const go = async (signup) => {
      er.textContent = '…';
      try {
        const f = signup ? SB.auth.signUp({ email: em.value.trim(), password: pw.value, options: { emailRedirectTo: location.origin + location.pathname } }) : SB.auth.signInWithPassword({ email: em.value.trim(), password: pw.value });
        const { data, error } = await f;
        if (error) throw error;
        if (!data.session) { er.textContent = '注册成功，请到邮箱点确认链接后再登录。'; return; }
        USER = data.session.user; await afterLogin();
      } catch (e) { er.textContent = (e.message || String(e)).replace('Invalid login credentials', '邮箱或密码不对'); }
    };
    document.getElementById('si').onclick = () => go(false);
    document.getElementById('su').onclick = () => go(true);
    pw.onkeydown = e => { if (e.key === 'Enter') go(false); };
    document.getElementById('skip').onclick = () => { LS.set('skiplogin', true); Home.render(); };
  },
};
async function afterLogin() {
  LS.set('skiplogin', false);
  $app.innerHTML = '<div class="boot">同步中…</div>';
  await Sync.pull(); await Sync.push();
  if (DATA.order) await loadIndex(); // reshuffle with synced seed
  Home.render();
}

/* ---------------- boot ---------------- */
(async function boot() {
  try {
    if (window.supabase) SB = window.supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: true, autoRefreshToken: true } });
  } catch (e) { console.warn(e); }
  await loadIndex();
  if (SB) {
    try { const { data } = await SB.auth.getSession(); USER = data.session ? data.session.user : null; } catch (e) { }
  }
  if (USER) { Home.render(); const ch = await Sync.pull(); await loadIndex(); if (VIEW === 'home') Home.render(); Sync.push(); }
  else if (SB && !LS.get('skiplogin', false)) Login.render();
  else Home.render();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
})();
