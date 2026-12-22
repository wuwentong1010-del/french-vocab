/* Mots · comic look: palettes, music-box background music. Background scene is decoration only; no characters.
   Loaded before app.js; app.js calls Fun.homeHTML(), Fun.bind() and Fun.duck(). */
const Fun = (() => {
  const store = {
    get(k, d) { try { const v = localStorage.getItem('mots_fun_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('mots_fun_' + k, JSON.stringify(v)); } catch (e) { } },
  };
  const INK = '#17130F';

  /* ---------- palettes ---------- */
  const THEMES = [
    { id: 'lemon', name: '柠檬汽水', bg: '#FFD02E', dot: '#F6B91A', panel: '#FFF3D6', pri: '#F0483E', sec: '#3DA5F5', ok: '#4CBF5B', alt: '#8E5BE8' },
    { id: 'mint', name: '薄荷苏打', bg: '#7FE0C3', dot: '#62CFAE', panel: '#EDFFF7', pri: '#FF6B57', sec: '#3DA5F5', ok: '#3FB257', alt: '#8E5BE8' },
    { id: 'berry', name: '草莓牛奶', bg: '#FF9EC4', dot: '#F584B1', panel: '#FFF0F6', pri: '#E8384F', sec: '#8E5BE8', ok: '#3FB257', alt: '#3DA5F5' },
    { id: 'sky', name: '蓝天棉花糖', bg: '#8FD3FF', dot: '#6DC0F7', panel: '#F0F9FF', pri: '#FF8A2B', sec: '#F0483E', ok: '#3FB257', alt: '#8E5BE8' },
    { id: 'grape', name: '葡萄果冻', bg: '#B9A0FF', dot: '#A386F5', panel: '#F6F1FF', pri: '#8E5BE8', sec: '#FF7EB3', ok: '#3FB257', alt: '#FF9A3C' },
  ];
  const themeIcon = id => {
    const o = `stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;
    const hi = (x, y, r) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * .6}" fill="#fff" transform="rotate(-30 ${x} ${y})"/>`;
    switch (id) {
      case 'lemon': return `<svg viewBox="0 0 64 64"><path d="M8 33c0-12 11-21 24-21s24 9 24 21-11 20-24 20S8 45 8 33z" fill="#FFD02E" ${o}/><path d="M10 40c4 8 12 12 22 12 11 0 19-5 23-13-4 4-13 7-23 7-9 0-17-2-22-6z" fill="#F6B91A"/><path d="M8 33c0-12 11-21 24-21s24 9 24 21-11 20-24 20S8 45 8 33z" fill="none" ${o}/><path d="M32 12c2-4 6-6 10-6" fill="none" ${o}/>${hi(21, 23, 5)}</svg>`;
      case 'mint': return `<svg viewBox="0 0 64 64"><path d="M32 56C14 46 10 26 20 10c10 6 24 6 32 0 6 18-2 38-20 46z" fill="#7FE0C3" ${o}/><path d="M32 56c-4-14-4-28 4-40" fill="none" ${o}/><path d="M42 50c6-8 9-20 8-34-6 4-12 5-17 5 6 8 9 18 9 29z" fill="#62CFAE"/>${hi(22, 22, 4)}</svg>`;
      case 'berry': return `<svg viewBox="0 0 64 64"><path d="M32 58C16 46 10 34 12 26c2-8 12-10 20-8 8-2 18 0 20 8 2 8-4 20-20 32z" fill="#F0483E" ${o}/><path d="M33 56c10-9 16-18 17-26-6 10-13 18-17 26z" fill="#C93229"/><path d="M20 16l6 4 6-8 6 8 6-4-2 8H22z" fill="#4CBF5B" ${o}/><g fill="#FFF3D6"><circle cx="24" cy="32" r="1.8"/><circle cx="34" cy="30" r="1.8"/><circle cx="42" cy="34" r="1.8"/><circle cx="28" cy="42" r="1.8"/><circle cx="38" cy="44" r="1.8"/></g>${hi(20, 27, 3.5)}</svg>`;
      case 'sky': return `<svg viewBox="0 0 64 64"><path d="M14 46c-6 0-9-5-7-10 2-4 6-5 9-4 0-8 7-14 15-13 5-7 17-6 20 3 7-1 11 6 8 12 4 3 2 12-5 12z" fill="#fff" ${o}/><path d="M12 44c3 2 8 2 40 2 4 0 6-2 6-4-4 2-30 2-46 2z" fill="#D5ECFA"/><circle cx="26" cy="34" r="2" fill="${INK}"/><circle cx="38" cy="34" r="2" fill="${INK}"/><path d="M29 39c2 2 4 2 6 0" fill="none" ${o} stroke-width="3"/><circle cx="21" cy="38" r="2.6" fill="#FF9EC4"/><circle cx="43" cy="38" r="2.6" fill="#FF9EC4"/></svg>`;
      default: return `<svg viewBox="0 0 64 64"><g ${o} fill="#8E5BE8"><circle cx="24" cy="24" r="8"/><circle cx="40" cy="24" r="8"/><circle cx="32" cy="36" r="8"/><circle cx="20" cy="40" r="8" /><circle cx="44" cy="40" r="8"/><circle cx="32" cy="52" r="8"/></g><path d="M32 16c0-5 2-8 6-10" fill="none" ${o}/><path d="M34 10c6-4 12-2 14 2-6 2-10 1-14-2z" fill="#4CBF5B" ${o}/>${hi(21, 21, 2.6)}${hi(29, 33, 2.6)}${hi(17, 37, 2.6)}</svg>`;
    }
  };
  function applyTheme(id) {
    const t = THEMES.find(x => x.id === id) || THEMES[0];
    const r = document.documentElement.style;
    r.setProperty('--bg', t.bg); r.setProperty('--dot', t.dot); r.setProperty('--panel', t.panel);
    r.setProperty('--pri', t.pri); r.setProperty('--sec', t.sec); r.setProperty('--okc', t.ok); r.setProperty('--alt', t.alt);
    const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = t.bg;
    store.set('theme', t.id);
  }

  /* ---------- music box ---------- */
  // note helpers: midi numbers; chords are [bass, [chord tones]]
  const N = s => { const m = /^([A-G])(#|b)?(\d)$/.exec(s); return 12 * (+m[3] + 1) + { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };
  const ch = (b, ...t) => [N(b), t.map(N)];
  const TRACKS = [
    { id: 'sunday', name: '小小星期天', bpm: 88, beats: 4, swing: .14, scale: ['C', 'D', 'E', 'G', 'A'], seed: 7,
      prog: [ch('C3', 'C4', 'E4', 'G4'), ch('A2', 'A3', 'C4', 'E4'), ch('F2', 'F3', 'A3', 'C4'), ch('G2', 'G3', 'B3', 'D4'), ch('C3', 'C4', 'E4', 'G4'), ch('A2', 'A3', 'C4', 'E4'), ch('D3', 'D4', 'F4', 'A4'), ch('G2', 'G3', 'B3', 'D4')] },
    { id: 'rain', name: '雨滴圆舞曲', bpm: 100, beats: 3, swing: 0, scale: ['F', 'G', 'A', 'C', 'D'], seed: 3,
      prog: [ch('F2', 'F3', 'A3', 'C4'), ch('D3', 'D4', 'F4', 'A4'), ch('Bb2', 'Bb3', 'D4', 'F4'), ch('C3', 'C4', 'E4', 'G4'), ch('F2', 'F3', 'A3', 'C4'), ch('Bb2', 'Bb3', 'D4', 'F4'), ch('C3', 'C4', 'E4', 'G4'), ch('F2', 'F3', 'A3', 'C4')] },
    { id: 'moon', name: '月亮秋千', bpm: 70, beats: 4, swing: .08, scale: ['A', 'C', 'D', 'E', 'G'], seed: 11,
      prog: [ch('A2', 'A3', 'C4', 'E4'), ch('F2', 'F3', 'A3', 'C4'), ch('C3', 'C4', 'E4', 'G4'), ch('G2', 'G3', 'B3', 'D4'), ch('A2', 'A3', 'C4', 'E4'), ch('D3', 'D4', 'F4', 'A4'), ch('E2', 'E3', 'G#3', 'B3'), ch('A2', 'A3', 'C4', 'E4')] },
    { id: 'soda', name: '气泡汽水', bpm: 112, beats: 4, swing: .18, scale: ['G', 'A', 'B', 'D', 'E'], seed: 5,
      prog: [ch('G2', 'G3', 'B3', 'D4'), ch('E3', 'E4', 'G4', 'B4'), ch('C3', 'C4', 'E4', 'G4'), ch('D3', 'D4', 'F#4', 'A4'), ch('G2', 'G3', 'B3', 'D4'), ch('C3', 'C4', 'E4', 'G4'), ch('A2', 'A3', 'C4', 'E4'), ch('D3', 'D4', 'F#4', 'A4')] },
    { id: 'nap', name: '猫咪午睡', bpm: 62, beats: 4, swing: .06, scale: ['D', 'E', 'F#', 'A', 'B'], seed: 13,
      prog: [ch('D3', 'D4', 'F#4', 'A4'), ch('B2', 'B3', 'D4', 'F#4'), ch('G2', 'G3', 'B3', 'D4'), ch('A2', 'A3', 'C#4', 'E4'), ch('D3', 'D4', 'F#4', 'A4'), ch('G2', 'G3', 'B3', 'D4'), ch('A2', 'A3', 'C#4', 'E4'), ch('D3', 'D4', 'F#4', 'A4')] },
  ];
  // melodies are composed once per track from a seed: sparse notes from the pentatonic scale near the chord, ending on the tonic
  function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  function compose(t, v) {
    const r = rng(t.seed * 97 + v * 31), pc = t.scale.map(n => N(n + '5') % 12);
    const pool = []; for (let m = N('G4'); m <= N('E6'); m++) if (pc.includes(m % 12)) pool.push(m);
    const rhythms = t.beats === 3 ? [[0], [0, 2], [0, 1, 2], [1, 2], [0, 1.5]] : [[0, 2], [0, 1.5, 3], [0, 1, 2], [0, 3], [1, 2, 3], [0, 0.5, 2]];
    const out = []; let i = pool.indexOf(pool.reduce((a, m) => Math.abs(m - (N('C5') + v * 2)) < Math.abs(a - (N('C5') + v * 2)) ? m : a));
    t.prog.forEach((c, bar) => {
      const last = bar === t.prog.length - 1;
      const rh = last ? [0] : rhythms[Math.floor(r() * rhythms.length)];
      rh.forEach((b, k) => {
        if (k === 0) { // land on a chord tone at the start of the bar
          const tones = c[1].map(x => x % 12); let best = i;
          for (let d = 0; d < 4; d++) { if (pool[i + d] && tones.includes(pool[i + d] % 12)) { best = i + d; break; } if (pool[i - d] && tones.includes(pool[i - d] % 12)) { best = i - d; break; } }
          i = best;
        } else i = Math.max(0, Math.min(pool.length - 1, i + [-2, -1, -1, 1, 1, 2][Math.floor(r() * 6)]));
        if (last) { const root = c[0] % 12; let j = i; for (let d = 0; d < 6; d++) { if (pool[i - d] && pool[i - d] % 12 === root) { j = i - d; break; } if (pool[i + d] && pool[i + d] % 12 === root) { j = i + d; break; } } i = j; }
        out.push([bar, b, pool[i], last ? t.beats : 1]);
      });
    });
    return out;
  }
  // sections: melody A, melody B, accompaniment only, melody C, accompaniment only
  const PLAN = [0, 1, -1, 2, -1];

  const M = {
    ctx: null, master: null, duckG: null, on: false, vol: store.get('vol', 0.3), track: store.get('track', 'sunday'),
    timer: null, next: 0, step: 0, sect: 0, mel: null, ducked: false,
    init() {
      if (this.ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      const c = this.ctx = new AC();
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200; lp.Q.value = 0.4;
      this.master = c.createGain(); this.master.gain.value = this.vol * 0.5;
      this.duckG = c.createGain(); this.duckG.gain.value = 1;
      lp.connect(this.master); this.master.connect(this.duckG); this.duckG.connect(c.destination);
      this.out = lp;
    },
    tr() { return TRACKS.find(t => t.id === this.track) || TRACKS[0]; },
    note(midi, t, dur, vel) {
      const c = this.ctx, f = 440 * Math.pow(2, (midi - 69) / 12);
      const g = c.createGain(); g.connect(this.out);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vel, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      const o1 = c.createOscillator(); o1.type = 'sine'; o1.frequency.value = f; o1.connect(g);
      const g2 = c.createGain(); g2.gain.value = 0.12; g2.connect(g);  // a little overtone two octaves up: the music-box "ting"
      const o2 = c.createOscillator(); o2.type = 'sine'; o2.frequency.value = f * 4; o2.connect(g2);
      [o1, o2].forEach(o => { o.start(t); o.stop(t + dur + 0.05); });
    },
    schedule() {
      const c = this.ctx, t = this.tr(), spb = 60 / t.bpm, half = spb / 2;
      const perBar = t.beats * 2, total = perBar * t.prog.length;
      while (this.next < c.currentTime + 0.15) {
        const s = this.step % total, bar = Math.floor(s / perBar), e = s % perBar, beat = e / 2;
        const time = this.next + (e % 2 ? t.swing * spb : 0);
        const [bass, tones] = t.prog[bar];
        if (e === 0) this.note(bass, time, spb * t.beats * 0.9, 0.22);
        if (t.beats === 4 && e === 4) this.note(bass + 7, time, spb * 1.8, 0.12);
        const arp = [0, 1, 2, 1]; this.note(tones[arp[e % 4]] + 12, time, spb * 1.4, 0.06);  // soft broken chord
        if (this.mel) for (const n of this.mel) if (n[0] === bar && Math.abs(n[1] - beat) < 0.01) this.note(n[2], time, spb * (1.2 + n[3]), 0.16);
        this.next += half; this.step++;
        if (this.step % total === 0) { this.sect = (this.sect + 1) % PLAN.length; this.pickMel(); }
      }
    },
    pickMel() { const v = PLAN[this.sect]; this.mel = v < 0 ? null : compose(this.tr(), v); },
    play() {
      this.init(); if (!this.ctx) return;
      this.ctx.resume(); this.on = true; store.set('on', true);
      if (!this.timer) { this.next = this.ctx.currentTime + 0.08; this.step = 0; this.sect = 0; this.pickMel(); this.timer = setInterval(() => this.schedule(), 40); }
      paint();
    },
    stop() { this.on = false; store.set('on', false); if (this.timer) { clearInterval(this.timer); this.timer = null; } paint(); },
    setTrack(id) { this.track = id; store.set('track', id); if (this.on) { this.stop(); this.play(); } else this.play(); },
    setVol(v) { this.vol = v; store.set('vol', v); if (this.master) this.master.gain.setTargetAtTime(v * 0.5, this.ctx.currentTime, 0.05); },
    duck(on) { this.ducked = on; if (this.duckG) this.duckG.gain.setTargetAtTime(on ? 0.3 : 1, this.ctx.currentTime, on ? 0.04 : 0.4); },
  };
  document.addEventListener('visibilitychange', () => {
    if (!M.ctx) return;
    if (document.hidden) { if (M.timer) { clearInterval(M.timer); M.timer = null; } M.ctx.suspend(); }
    else if (M.on) { M.ctx.resume(); if (!M.timer) { M.next = M.ctx.currentTime + 0.08; M.timer = setInterval(() => M.schedule(), 40); } }
  });
  // after a refresh: music that was on starts again right away where the browser allows it,
  // otherwise on the first tap or key press anywhere (browsers block sound before that)
  const wake = e => {
    if (!M.on || !M.ctx || M.ctx.state === 'running') return done();
    if (e && e.target && e.target.closest && e.target.closest('#mplay')) return;  // the play button handles itself
    M.ctx.resume().then(() => { if (M.ctx.state === 'running') done(); });
  };
  const done = () => { ['pointerdown', 'keydown', 'touchend'].forEach(t => document.removeEventListener(t, wake, true)); };
  if (store.get('on', false)) {
    M.play();
    ['pointerdown', 'keydown', 'touchend'].forEach(t => document.addEventListener(t, wake, true));
  }

  const trackIcon = id => {
    const o = `stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;
    switch (id) {
      case 'sunday': return `<svg viewBox="0 0 64 64"><g ${o}><path d="M32 6v8M32 50v8M6 32h8M50 32h8M13 13l6 6M45 45l6 6M13 51l6-6M45 19l6-6" fill="none"/><circle cx="32" cy="32" r="14" fill="#FF9A3C"/></g><circle cx="27" cy="30" r="2" fill="${INK}"/><circle cx="37" cy="30" r="2" fill="${INK}"/><path d="M27 36c3 3 7 3 10 0" fill="none" ${o} stroke-width="3"/><ellipse cx="26" cy="24" rx="3" ry="1.8" fill="#fff" transform="rotate(-30 26 24)"/></svg>`;
      case 'rain': return `<svg viewBox="0 0 64 64"><path d="M32 6C24 20 14 30 14 40a18 18 0 0 0 36 0C50 30 40 20 32 6z" fill="#3DA5F5" ${o}/><path d="M48 44a18 18 0 0 1-24 12c12-2 20-10 22-22 2 3 3 6 2 10z" fill="#2A86D1"/><ellipse cx="24" cy="36" rx="4" ry="6" fill="#fff" transform="rotate(20 24 36)"/></svg>`;
      case 'moon': return `<svg viewBox="0 0 64 64"><path d="M40 8a24 24 0 1 0 16 38A20 20 0 0 1 40 8z" fill="#FFD02E" ${o}/><path d="M12 40a24 24 0 0 0 44 6 20 20 0 0 1-38-2c-2 0-4-2-6-4z" fill="#F6B91A"/><path d="M40 8a24 24 0 1 0 16 38A20 20 0 0 1 40 8z" fill="none" ${o}/><ellipse cx="20" cy="24" rx="4" ry="2.4" fill="#fff" transform="rotate(-40 20 24)"/></svg>`;
      case 'soda': return `<svg viewBox="0 0 64 64"><g ${o}><circle cx="24" cy="40" r="14" fill="#7FE0C3"/><circle cx="44" cy="22" r="10" fill="#FF9EC4"/><circle cx="48" cy="48" r="6" fill="#3DA5F5"/></g><ellipse cx="19" cy="34" rx="4" ry="2.4" fill="#fff" transform="rotate(-35 19 34)"/><ellipse cx="41" cy="18" rx="3" ry="1.8" fill="#fff" transform="rotate(-35 41 18)"/></svg>`;
      default: return `<svg viewBox="0 0 64 64"><g ${o}><path d="M12 54V22l10 8h20l10-8v32z" fill="#FF9A3C"/></g><path d="M12 54h40V44c-10 6-30 6-40 0z" fill="#E07B22"/><path d="M12 54V22l10 8h20l10-8v32z" fill="none" ${o}/><path d="M22 40c2 2 5 2 7 0M35 40c2 2 5 2 7 0" fill="none" ${o} stroke-width="3"/><circle cx="32" cy="46" r="1.8" fill="${INK}"/><text x="46" y="16" font-family="Titan One,sans-serif" font-size="12" fill="${INK}">z</text><text x="54" y="9" font-family="Titan One,sans-serif" font-size="9" fill="${INK}">z</text></svg>`;
    }
  };

  /* ---------- background scene (decoration only, not clickable): isometric 80×40 tiles, top lighter, front base, side ~20% darker ---------- */
  const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16); const f = c => Math.max(0, Math.min(255, Math.round(k > 0 ? c + (255 - c) * k : c * (1 + k)))); return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(f).map(x => x.toString(16).padStart(2, '0')).join(''); };
  function isoBox(x, y, z, w, d, h, col) {   // x,y in tile units, z/h in px
    const P = (a, b, c) => [100 + (a - b) * 40, 70 + (a + b) * 20 - c];
    const pts = a => a.map(p => p.join(',')).join(' ');
    const s = `stroke="${INK}" stroke-width="3" stroke-linejoin="round"`;
    const top = [P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)];
    const left = [P(x, y + d, z + h), P(x + w, y + d, z + h), P(x + w, y + d, z), P(x, y + d, z)];
    const right = [P(x + w, y, z + h), P(x + w, y + d, z + h), P(x + w, y + d, z), P(x + w, y, z)];
    return `<polygon points="${pts(left)}" fill="${col}" ${s}/><polygon points="${pts(right)}" fill="${shade(col, -.2)}" ${s}/><polygon points="${pts(top)}" fill="${shade(col, .25)}" ${s}/>`;
  }
  function scene() {
    const s = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
    const books = isoBox(-.2, .2, 0, 1.3, .9, 14, '#3DA5F5') + isoBox(-.1, .25, 14, 1.15, .8, 12, '#F0483E') + isoBox(0, .3, 26, 1, .7, 11, '#4CBF5B');
    const cup = `<path d="M146 76v22c0 6 8 10 18 10s18-4 18-10V76" fill="#FFF3D6" ${s}/><path d="M178 80v20c-3 5-8 7-14 8 8-3 12-9 14-28z" fill="#E8D7B0"/><path d="M182 82c8 0 10 10 0 12" fill="none" ${s}/><ellipse cx="164" cy="76" rx="18" ry="7" fill="#8A5A3C" ${s}/><path d="M158 64c-3-4 3-6 0-10M168 64c-3-4 3-6 0-10" fill="none" ${s} stroke-width="2.5"/><ellipse cx="152" cy="88" rx="2" ry="4" fill="#fff"/>`;
    const crois = `<path d="M28 104c-6-10 2-22 14-24 10-2 22 0 30 8 6 6 2 14-6 12-6-2-10-8-18-8s-12 8-20 12z" fill="#FF9A3C" ${s}/><path d="M40 82l4 14M52 80l0 15M63 84l-4 12" fill="none" ${s} stroke-width="2.5"/><ellipse cx="44" cy="86" rx="4" ry="2" fill="#fff" transform="rotate(-20 44 86)"/>`;
    const d = document.createElement('div'); d.className = 'bgscene'; d.setAttribute('aria-hidden', 'true');
    d.innerHTML = `<svg viewBox="0 0 200 120"><ellipse cx="100" cy="108" rx="92" ry="10" fill="rgba(23,19,15,.12)"/>${crois}${books}${cup}</svg>`;
    document.body.prepend(d);
  }

  /* ---------- look: comic (default) or the earlier focused paper style ---------- */
  function applyStyle(st) {
    const paper = st === 'paper';
    const l = document.getElementById('comicCss'); if (l) l.disabled = paper;
    document.documentElement.classList.toggle('paper', paper);
    const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = paper ? '#F5F0E6' : (THEMES.find(x => x.id === store.get('theme', 'lemon')) || THEMES[0]).bg;
    store.set('style', paper ? 'paper' : 'comic');
  }

  /* ---------- home panel ---------- */
  function homeHTML() {
    const th = store.get('theme', 'lemon'), tk = M.track, paper = store.get('style', 'comic') === 'paper';
    return `<div class="lbl">画 风</div><div class="box set fun-st"><div class="row"><div class="l">界面风格<small>看久了眼花可以换成专注风格</small></div><div class="seg" id="stseg"><button class="${paper ? '' : 'on'}" data-st="comic">可爱漫画</button><button class="${paper ? 'on' : ''}" data-st="paper">专注纸感</button></div></div></div>
${paper ? '' : `<div class="lbl">换 配 色</div><div class="box fun pal">${THEMES.map(t => `<button class="pick${t.id === th ? ' on' : ''}" data-theme="${t.id}" aria-pressed="${t.id === th}"><span class="ico" style="background:${t.bg}">${themeIcon(t.id)}</span><span class="nm">${t.name}</span></button>`).join('')}</div>`}
<div class="lbl">换 音 乐</div><div class="box fun mus">${TRACKS.map(t => `<button class="pick${t.id === tk ? ' on' : ''}" data-track="${t.id}" aria-pressed="${t.id === tk}"><span class="ico">${trackIcon(t.id)}</span><span class="nm">${t.name}</span></button>`).join('')}
<div class="mctl"><button id="mplay" class="mbtn" aria-label="播放或暂停"></button><input id="mvol" type="range" min="0" max="100" value="${Math.round(M.vol * 100)}" aria-label="音量"><span id="mvt">${Math.round(M.vol * 100)}%</span></div></div>`;
  }
  function paint() {
    const b = document.getElementById('mplay'); if (!b) return;
    b.innerHTML = M.on ? '<svg viewBox="0 0 24 24"><rect x="5" y="4" width="5" height="16" rx="1.5"/><rect x="14" y="4" width="5" height="16" rx="1.5"/></svg><span>暂停</span>' : '<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z"/></svg><span>播放</span>';
    b.classList.toggle('on', M.on);
  }
  function pop(el) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
  function bind() {
    document.querySelectorAll('[data-theme]').forEach(b => b.onclick = () => {
      applyTheme(b.dataset.theme);
      document.querySelectorAll('[data-theme]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
      pop(b);
    });
    document.querySelectorAll('[data-track]').forEach(b => b.onclick = () => {
      M.setTrack(b.dataset.track);
      document.querySelectorAll('[data-track]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
      pop(b);
    });
    document.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { const y = window.scrollY; applyStyle(b.dataset.st); if (typeof Home !== 'undefined') Home.render(); window.scrollTo(0, y); });
    const p = document.getElementById('mplay'); if (p) p.onclick = () => { if (M.on && M.ctx && M.ctx.state !== 'running') { M.ctx.resume(); done(); } else if (M.on) M.stop(); else M.play(); };
    const v = document.getElementById('mvol'); if (v) v.oninput = () => { M.setVol(v.value / 100); document.getElementById('mvt').textContent = v.value + '%'; };
    paint();
  }

  applyTheme(store.get('theme', 'lemon'));
  applyStyle(store.get('style', 'comic'));
  if (document.body) scene(); else document.addEventListener('DOMContentLoaded', scene);
  return { homeHTML, bind, duck: on => M.duck(on) };
})();
