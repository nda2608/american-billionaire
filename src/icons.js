// Icon vẽ bằng canvas 2D — hiển thị giống nhau trên mọi máy (không phụ thuộc font emoji)
const OUT = '#5a3420';

function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

function stroke(g, w = 6) {
  g.lineWidth = w;
  g.strokeStyle = OUT;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.stroke();
}

function fillStroke(g, fill, w = 6) {
  g.fillStyle = fill;
  g.fill();
  stroke(g, w);
}

function circle(g, x, y, r) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
}

function gift(g) {
  rr(g, -44, -10, 88, 56, 8); fillStroke(g, '#ff6f9f');
  rr(g, -52, -30, 104, 24, 8); fillStroke(g, '#ff8fb5');
  rr(g, -9, -30, 18, 76, 2); fillStroke(g, '#ffd23f', 5);
  g.beginPath(); g.ellipse(-20, -42, 20, 12, -0.4, 0, Math.PI * 2); fillStroke(g, '#ffd23f', 5);
  g.beginPath(); g.ellipse(20, -42, 20, 12, 0.4, 0, Math.PI * 2); fillStroke(g, '#ffd23f', 5);
  circle(g, 0, -36, 9); fillStroke(g, '#ffb800', 5);
}

function train(g) {
  rr(g, -26, -52, 16, 22, 3); fillStroke(g, '#5a3420', 5);
  rr(g, -48, -32, 70, 54, 12); fillStroke(g, '#5b7cfa');
  rr(g, 10, -50, 40, 72, 10); fillStroke(g, '#ff5a5f');
  rr(g, 18, -40, 24, 20, 5); fillStroke(g, '#bfe9ff', 5);
  g.beginPath(); g.moveTo(-56, 30); g.lineTo(58, 30); stroke(g, 7);
  for (const x of [-30, -2, 32]) { circle(g, x, 32, 12); fillStroke(g, '#ffd23f', 5); }
  circle(g, -18, -58, 7); g.fillStyle = 'rgba(255,255,255,.9)'; g.fill();
  circle(g, -8, -70, 9); g.fill();
}

function coins(g) {
  for (let k = 2; k >= 0; k--) {
    g.beginPath(); g.ellipse(-14, 30 - k * 14, 34, 12, 0, 0, Math.PI * 2); fillStroke(g, '#ffc83d', 5);
  }
  circle(g, 22, -14, 30); fillStroke(g, '#ffd95a');
  g.fillStyle = OUT; g.font = '900 34px "Baloo 2", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('xu', 22, -12);
  g.beginPath(); g.moveTo(-46, -46); g.lineTo(-46, -12); stroke(g, 8);
  g.beginPath(); g.moveTo(-58, -24); g.lineTo(-46, -10); g.lineTo(-34, -24); stroke(g, 8);
}

function startArrow(g) {
  g.beginPath();
  g.moveTo(60, -22); g.lineTo(-8, -22); g.lineTo(-8, -52); g.lineTo(-68, 0);
  g.lineTo(-8, 52); g.lineTo(-8, 22); g.lineTo(60, 22); g.closePath();
  fillStroke(g, '#3fcf86', 7);
  g.beginPath(); g.moveTo(40, -10); g.lineTo(4, -10); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 6; g.stroke();
}

function candyJail(g) {
  g.beginPath(); g.moveTo(-30, 0); g.lineTo(-62, -22); g.lineTo(-62, 22); g.closePath(); fillStroke(g, '#ff9ec7', 5);
  g.beginPath(); g.moveTo(30, 0); g.lineTo(62, -22); g.lineTo(62, 22); g.closePath(); fillStroke(g, '#ff9ec7', 5);
  circle(g, 0, 0, 34); fillStroke(g, '#ff5c93');
  g.beginPath(); g.arc(0, 0, 20, Math.PI * 1.1, Math.PI * 1.6); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 7; g.stroke();
  for (const x of [-36, -12, 12, 36]) { rr(g, x - 5, -56, 10, 112, 5); fillStroke(g, '#9aa3b5', 4); }
  rr(g, -52, -60, 104, 12, 6); fillStroke(g, '#7d869a', 4);
  rr(g, -52, 48, 104, 12, 6); fillStroke(g, '#7d869a', 4);
}

function ferris(g) {
  g.beginPath(); g.moveTo(-36, 62); g.lineTo(0, -4); g.lineTo(36, 62); stroke(g, 8);
  circle(g, 0, -4, 50); stroke(g, 8);
  circle(g, 0, -4, 50); g.strokeStyle = '#ff6fa5'; g.lineWidth = 4; g.stroke();
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI;
    g.beginPath(); g.moveTo(Math.cos(a) * 50, -4 + Math.sin(a) * 50); g.lineTo(-Math.cos(a) * 50, -4 - Math.sin(a) * 50); stroke(g, 4);
  }
  const cols = ['#ffd23f', '#4fc3f7', '#3fcf86', '#ff9f43', '#d6a8ff', '#ff5a5f'];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    rr(g, Math.cos(a) * 50 - 11, -4 + Math.sin(a) * 50 - 8, 22, 18, 5); fillStroke(g, cols[k], 4);
  }
  circle(g, 0, -4, 9); fillStroke(g, '#ffd23f', 4);
}

function siren(g) {
  g.strokeStyle = '#ffb800';
  g.lineWidth = 7;
  g.lineCap = 'round';
  for (const [a, b, c, d] of [[-56, -40, -40, -28], [56, -40, 40, -28], [0, -66, 0, -50], [-66, 0, -50, 0], [66, 0, 50, 0]]) {
    g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke();
  }
  g.beginPath(); g.moveTo(-32, 34); g.lineTo(-32, 0); g.arc(0, 0, 32, Math.PI, 0); g.lineTo(32, 34); g.closePath();
  fillStroke(g, '#ff4d5e');
  g.beginPath(); g.arc(-8, -4, 14, Math.PI * 1.1, Math.PI * 1.7); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 7; g.stroke();
  rr(g, -46, 32, 92, 20, 8); fillStroke(g, '#5b7cfa');
}

const DRAW = { gift, station: train, tax: coins, start: startArrow, jail: candyJail, free: ferris, gotojail: siren };

export function drawIcon(g, type, cx, cy, size) {
  const fn = DRAW[type];
  if (!fn) return;
  g.save();
  g.translate(cx, cy);
  g.scale(size / 140, size / 140);
  fn(g);
  g.restore();
}
