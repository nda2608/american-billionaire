// Âm thanh tự tổng hợp bằng Web Audio: không dùng file ngoài.
// Nhạc nền vui kiểu Americana (bass + hợp âm + giai điệu + trống nhẹ) và các hiệu ứng (sfx).
let ctx = null;
let musicGain;
let sfxGain;
let noiseBuf;
const st = { music: localStorage.getItem('ab_music') !== '0', sfx: localStorage.getItem('ab_sfx') !== '0' };
// âm lượng 0–100 (mặc định nhạc 60, hiệu ứng 80)
const vol = { music: +(localStorage.getItem('ab_vol_music') ?? 60), sfx: +(localStorage.getItem('ab_vol_sfx') ?? 80) };
const level = (k) => (st[k] ? (vol[k] / 100) * (k === 'music' ? 0.28 : 0.7) : 0);

function init() {
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  const master = ctx.createGain();
  master.gain.value = 0.9;
  const comp = ctx.createDynamicsCompressor();
  master.connect(comp).connect(ctx.destination);
  musicGain = ctx.createGain();
  musicGain.gain.value = level('music');
  musicGain.connect(master);
  sfxGain = ctx.createGain();
  sfxGain.gain.value = level('sfx');
  sfxGain.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  startMusic();
}

// Gọi trong một thao tác của người chơi (trình duyệt chỉ cho phát tiếng sau cú bấm đầu tiên)
export function unlockAudio() {
  if (!ctx) init();
  if (ctx.state === 'suspended') ctx.resume();
}
addEventListener('pointerdown', unlockAudio, { once: true });

const hz = (m) => 440 * 2 ** ((m - 69) / 12);

function tone(freq, t, dur, { type = 'sine', vol = 0.3, to = null, dest = sfxGain, attack = 0.005, cutoff = 0 } = {}) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node = o.connect(g);
  if (cutoff) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = cutoff;
    node = node.connect(f);
  }
  node.connect(dest);
  o.start(t);
  o.stop(t + dur + 0.05);
}
function noise(t, dur, { vol = 0.3, type = 'bandpass', freq = 2000, q = 1, to = null, dest = sfxGain } = {}) {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(dest);
  s.start(t, Math.random() * 0.5);
  s.stop(t + dur + 0.05);
}

// Tiếng còi trọng tài: sóng sine cao rung nhanh (viên bi trong còi) + tiếng hơi thổi
function whistleBlast(t, dur, vol = 0.22) {
  const o = ctx.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(2750, t);
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 34;
  const depth = ctx.createGain();
  depth.gain.value = 170;
  lfo.connect(depth).connect(o.frequency);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
  g.gain.setValueAtTime(vol, t + dur - 0.05);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(sfxGain);
  o.start(t);
  lfo.start(t);
  o.stop(t + dur + 0.05);
  lfo.stop(t + dur + 0.05);
  noise(t, dur, { vol: vol * 0.25, freq: 3200, q: 2 });
}

const play = (fn) => {
  if (!ctx || !level('sfx')) return;
  fn(ctx.currentTime + 0.01);
};

export const sfx = {
  click: () => play((t) => tone(1400, t, 0.05, { type: 'triangle', vol: 0.15 })),
  dice: () =>
    play((t) => {
      for (let k = 0; k < 9; k++) {
        const tt = t + k * 0.07 + Math.random() * 0.03;
        noise(tt, 0.05, { vol: 0.5 - k * 0.04, freq: 1800 + Math.random() * 1500, q: 3 });
        tone(300 + Math.random() * 200, tt, 0.04, { type: 'square', vol: 0.04 });
      }
    }),
  result: () => play((t) => [72, 79].forEach((m, k) => tone(hz(m), t + k * 0.08, 0.25, { type: 'triangle', vol: 0.22 }))),
  step: () => play((t) => tone(520 + Math.random() * 60, t, 0.07, { type: 'triangle', vol: 0.14, to: 380 })),
  coin: () => play((t) => [88, 93].forEach((m, k) => tone(hz(m), t + k * 0.07, 0.3, { type: 'square', vol: 0.09, cutoff: 5000 }))),
  pay: () => play((t) => [67, 62, 55].forEach((m, k) => tone(hz(m), t + k * 0.09, 0.22, { type: 'triangle', vol: 0.2 }))),
  buy: () =>
    play((t) => {
      noise(t, 0.12, { vol: 0.4, freq: 5000, q: 2 });
      [84, 88, 91, 96].forEach((m, k) => tone(hz(m), t + 0.05 + k * 0.06, 0.45, { type: 'sine', vol: 0.18 }));
    }),
  build: () =>
    play((t) => {
      tone(140, t, 0.25, { type: 'sine', vol: 0.5, to: 60 });
      noise(t, 0.12, { vol: 0.35, type: 'lowpass', freq: 900 });
      tone(hz(79), t + 0.12, 0.3, { type: 'triangle', vol: 0.15 });
    }),
  card: () =>
    play((t) => {
      noise(t, 0.35, { vol: 0.35, freq: 600, to: 5000, q: 0.8 });
      tone(hz(84), t + 0.25, 0.4, { type: 'sine', vol: 0.14 });
    }),
  flip: () =>
    play((t) => {
      for (let k = 0; k < 5; k++) noise(t + k * 0.22, 0.18, { vol: 0.25, freq: 800, to: 4000, q: 0.8 });
      [72, 76, 79, 84, 88].forEach((m, k) => tone(hz(m), t + 1.2 + k * 0.08, 0.6, { type: 'triangle', vol: 0.18 }));
    }),
  jail: () =>
    play((t) => {
      for (let k = 0; k < 4; k++) tone(k % 2 ? 620 : 880, t + k * 0.22, 0.22, { type: 'sawtooth', vol: 0.08, cutoff: 2500 });
      tone(90, t + 0.9, 0.35, { type: 'square', vol: 0.15, cutoff: 600 });
    }),
  skill: () => play((t) => [76, 79, 83, 88, 91, 95].forEach((m, k) => tone(hz(m), t + k * 0.045, 0.35, { type: 'sine', vol: 0.15 }))),
  turn: () => play((t) => [79, 84].forEach((m, k) => tone(hz(m), t + k * 0.09, 0.18, { type: 'triangle', vol: 0.16 }))),
  // tới lượt mình: tuýt… tuýttt!
  whistle: () =>
    play((t) => {
      whistleBlast(t, 0.16);
      whistleBlast(t + 0.24, 0.55);
    }),
  // tin nhắn chat mới: ting nhẹ
  chat: () => play((t) => [84, 91].forEach((m, k) => tone(hz(m), t + k * 0.07, 0.22, { type: 'sine', vol: 0.14 }))),
  warn: () => play((t) => [0, 0.25].forEach((d) => tone(hz(81), t + d, 0.2, { type: 'square', vol: 0.1, cutoff: 3000 }))),
  bust: () => play((t) => [64, 63, 62, 61].forEach((m, k) => tone(hz(m - 12), t + k * 0.28, 0.35, { type: 'sawtooth', vol: 0.12, cutoff: 1200 }))),
  win: () =>
    play((t) => {
      const seq = [[60, 0], [64, 0.15], [67, 0.3], [72, 0.45], [67, 0.75], [72, 0.9]];
      seq.forEach(([m, d]) => {
        tone(hz(m), t + d, 0.5, { type: 'square', vol: 0.1, cutoff: 3500 });
        tone(hz(m + 12), t + d, 0.5, { type: 'triangle', vol: 0.1 });
      });
      [60, 64, 67, 72].forEach((m) => tone(hz(m), t + 1.05, 1.6, { type: 'sawtooth', vol: 0.06, cutoff: 2500 }));
    }),
};

// ---------- Nhạc nền ----------
// Vòng hợp âm I–V–vi–IV rồi I–IV–V–I (giọng Sol trưởng), nhịp 108, 8 ô nhịp lặp lại.
const BPM = 108;
const BEAT = 60 / BPM;
const CHORDS = [
  [43, [55, 59, 62]], [50, [54, 57, 62]], [52, [55, 59, 64]], [48, [55, 60, 64]],
  [43, [55, 59, 62]], [48, [55, 60, 64]], [50, [54, 57, 62]], [43, [55, 59, 62]],
];
// Giai điệu riêng (nốt MIDI, độ dài theo phách; 0 = lặng)
const MELODY = [
  [[71, 1], [74, 0.5], [76, 0.5], [74, 1], [71, 1]],
  [[69, 1.5], [66, 0.5], [69, 1], [0, 1]],
  [[71, 0.5], [72, 0.5], [74, 1], [76, 1], [79, 1]],
  [[76, 1], [74, 1], [72, 1.5], [0, 0.5]],
  [[74, 1], [79, 0.5], [78, 0.5], [79, 1], [74, 1]],
  [[76, 1], [72, 0.5], [74, 0.5], [76, 1], [72, 1]],
  [[74, 1], [72, 0.5], [71, 0.5], [69, 1], [66, 1]],
  [[67, 2], [0, 2]],
];
let nextBar = 0;
let bar = 0;
function scheduleBar(t0) {
  const i = bar % 8;
  const [root, tri] = CHORDS[i];
  const d = musicGain;
  // trống: kick phách 1 & 3, snare 2 & 4, hi-hat móc
  for (let b = 0; b < 4; b++) {
    const t = t0 + b * BEAT;
    if (b % 2 === 0) tone(110, t, 0.22, { vol: 0.55, to: 45, dest: d });
    else noise(t, 0.14, { vol: 0.22, freq: 1800, q: 0.7, dest: d });
    noise(t + BEAT / 2, 0.04, { vol: 0.08, type: 'highpass', freq: 7000, dest: d });
  }
  // bass kiểu country: gốc – quãng 5 xen kẽ
  [0, 7, 0, 7].forEach((iv, b) => tone(hz(root + iv), t0 + b * BEAT, BEAT * 0.9, { type: 'triangle', vol: 0.32, dest: d, attack: 0.01 }));
  // hợp âm đánh móc (offbeat)
  for (let b = 0; b < 4; b++) tri.forEach((m) => tone(hz(m), t0 + b * BEAT + BEAT / 2, BEAT * 0.4, { type: 'square', vol: 0.035, dest: d, cutoff: 1800 }));
  // giai điệu (2 lần đầu nhỏ, sau đó rõ hơn)
  let t = t0;
  for (const [m, len] of MELODY[i]) {
    if (m) tone(hz(m), t, len * BEAT * 0.95, { type: 'triangle', vol: bar < 8 ? 0.1 : 0.16, dest: d, attack: 0.01 });
    t += len * BEAT;
  }
  bar++;
}
function startMusic() {
  nextBar = ctx.currentTime + 0.1;
  setInterval(() => {
    while (nextBar < ctx.currentTime + 0.6) {
      scheduleBar(nextBar);
      nextBar += 4 * BEAT;
    }
  }, 150);
}

// ---------- Bảng âm lượng ----------
export function mountAudioButtons(el) {
  el.innerHTML = `<button class="abtn" title="Âm thanh"></button>
    <div class="apanel" hidden>
      <div class="arow" data-k="music"><button class="amute"></button><span>Nhạc nền</span><input type="range" min="0" max="100" step="1"><b></b></div>
      <div class="arow" data-k="sfx"><button class="amute"></button><span>Hiệu ứng</span><input type="range" min="0" max="100" step="1"><b></b></div>
    </div>`;
  const btn = el.querySelector('.abtn');
  const panel = el.querySelector('.apanel');
  const apply = (k) => {
    localStorage.setItem('ab_' + k, st[k] ? '1' : '0');
    localStorage.setItem('ab_vol_' + k, vol[k]);
    if (ctx) (k === 'music' ? musicGain : sfxGain).gain.setTargetAtTime(level(k), ctx.currentTime, 0.04);
    paint();
  };
  const paint = () => {
    const on = level('music') || level('sfx');
    btn.textContent = on ? '🔊' : '🔇';
    for (const row of el.querySelectorAll('.arow')) {
      const k = row.dataset.k;
      row.querySelector('.amute').textContent = k === 'music' ? (st[k] ? '🎵' : '🚫') : st[k] ? '🔔' : '🔕';
      row.querySelector('input').value = vol[k];
      row.querySelector('input').style.setProperty('--p', vol[k] + '%');
      row.querySelector('b').textContent = st[k] ? vol[k] : 'TẮT';
      row.classList.toggle('off', !st[k]);
    }
  };
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    unlockAudio();
    panel.hidden = !panel.hidden;
  });
  addEventListener('pointerdown', (e) => !el.contains(e.target) && (panel.hidden = true));
  for (const row of el.querySelectorAll('.arow')) {
    const k = row.dataset.k;
    row.querySelector('.amute').addEventListener('click', () => {
      unlockAudio();
      st[k] = !st[k];
      apply(k);
    });
    row.querySelector('input').addEventListener('input', (e) => {
      unlockAudio();
      vol[k] = +e.target.value;
      st[k] = vol[k] > 0;
      apply(k);
    });
    row.querySelector('input').addEventListener('change', () => k === 'sfx' && sfx.coin());
  }
  paint();
}
