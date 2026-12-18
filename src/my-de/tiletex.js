import * as THREE from 'three';

// Vẽ mặt ô kiểu "đêm neon" lên canvas. Mọi chữ đều đứng thẳng theo hướng người chơi.
export const PX = 320; // độ phân giải mặt ô: cao hơn để chữ nét
const HEAD = '"Oswald", "Arial Narrow", sans-serif';
let T; // bảng màu theo chủ đề
const THEMES = {
  night: { day: false, bg0: '#1d275c', bg1: '#0b1033', edge: '#05081a', border: 'rgba(255,212,90,0.6)', name: '#ffffff', nameGlow: 'rgba(160,190,255,0.6)', sub: '#a9b9ff', gold: '#ffd45a', goldGlow: '#ffae00', blur: 1 },
  day: { day: true, bg0: '#ffffff', bg1: '#f3efe6', edge: '#c9bfa8', border: 'rgba(60,50,40,0.55)', name: '#1b2240', nameGlow: 'rgba(0,0,0,0)', sub: '#5d6690', gold: '#a8650a', goldGlow: 'rgba(0,0,0,0)', blur: 0 },
};

function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

function wrap(g, text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (g.measureText(t).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = t;
  }
  lines.push(line);
  return lines;
}

// Tự thu nhỏ cỡ chữ đến khi vừa khung
function fit(g, text, maxW, maxLines, size, weight = 600) {
  for (let s = size; s >= 34; s -= 2) {
    g.font = `${weight} ${s}px ${HEAD}`;
    const lines = wrap(g, text, maxW);
    if (lines.length <= maxLines && lines.every((l) => g.measureText(l).width <= maxW)) return { lines, s };
  }
  g.font = `${weight} 34px ${HEAD}`;
  return { lines: wrap(g, text, maxW), s: 34 };
}

function lines(g, ls, cx, cy, lh) {
  const top = cy - ((ls.length - 1) * lh) / 2;
  ls.forEach((l, i) => g.fillText(l, cx, top + i * lh));
}

function glow(g, color, blur) {
  g.shadowColor = color;
  g.shadowBlur = blur * T.blur;
}

// Nét neon: quầng màu + lõi sáng
function neonStroke(g, path, color, width) {
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  glow(g, color, 22);
  g.strokeStyle = T.day ? shadeDark(color) : color;
  g.lineWidth = width;
  g.stroke(path);
  g.shadowBlur = 0;
  if (T.day) {
    g.restore();
    return;
  }
  g.strokeStyle = 'rgba(255,255,255,0.85)';
  g.lineWidth = width * 0.35;
  g.stroke(path);
  g.restore();
}

function shadeDark(hex) {
  const c = new THREE.Color(hex);
  const hsl = {};
  c.getHSL(hsl, THREE.SRGBColorSpace);
  c.setHSL(hsl.h, Math.min(1, hsl.s * 1.05), Math.min(hsl.l, 0.42), THREE.SRGBColorSpace);
  return '#' + c.getHexString(THREE.SRGBColorSpace);
}

// màu chữ/hình phụ thuộc chủ đề
const ink = (night) => (T.day ? shadeDark(night) : night);

function icon(g, type, cx, cy, size) {
  g.save();
  g.translate(cx, cy);
  const k = size / 100;
  g.scale(k, k);
  const p = new Path2D();
  switch (type) {
    case 'chance':
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `700 130px ${HEAD}`;
      glow(g, '#ff4fb4', 28);
      g.fillStyle = ink('#ff7cc8');
      g.fillText('?', 0, 6);
      g.shadowBlur = 0;
      g.fillStyle = '#fff';
      g.font = `700 118px ${HEAD}`;
      g.globalAlpha = T.day ? 0 : 0.35;
      g.fillText('?', 0, 6);
      break;
    case 'chest':
      p.roundRect(-40, -6, 80, 44, 6);
      p.moveTo(-40, -6);
      p.quadraticCurveTo(-40, -40, 0, -40);
      p.quadraticCurveTo(40, -40, 40, -6);
      p.moveTo(-40, 12);
      p.lineTo(40, 12);
      p.rect(-8, 2, 16, 18);
      neonStroke(g, p, '#ffc23a', 7);
      break;
    case 'tax':
      p.arc(0, 0, 40, 0, Math.PI * 2);
      neonStroke(g, p, '#2ee77c', 7);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `700 64px ${HEAD}`;
      glow(g, '#2ee77c', 18);
      g.fillStyle = ink('#2ee77c');
      g.fillText('$', 0, 4);
      break;
    case 'rail':
      p.roundRect(-34, -44, 68, 70, 12);
      p.rect(-22, -32, 44, 22);
      p.moveTo(-34, 4);
      p.lineTo(34, 4);
      p.moveTo(-20, 26);
      p.lineTo(-30, 44);
      p.moveTo(20, 26);
      p.lineTo(30, 44);
      p.moveTo(-14, 15);
      p.arc(-18, 15, 4, 0, Math.PI * 2);
      p.moveTo(22, 15);
      p.arc(18, 15, 4, 0, Math.PI * 2);
      neonStroke(g, p, '#45d6ff', 6);
      break;
    case 'power':
      p.moveTo(8, -46);
      p.lineTo(-24, 6);
      p.lineTo(-2, 6);
      p.lineTo(-10, 46);
      p.lineTo(24, -8);
      p.lineTo(2, -8);
      p.closePath();
      neonStroke(g, p, '#ffe03a', 7);
      break;
    case 'water':
      p.moveTo(0, -46);
      p.bezierCurveTo(-18, -18, -34, 2, -34, 18);
      p.arc(0, 18, 34, Math.PI, 0, true);
      p.bezierCurveTo(34, 2, 18, -18, 0, -46);
      neonStroke(g, p, '#45a8ff', 7);
      break;
    case 'jail':
      p.roundRect(-46, -40, 92, 80, 8);
      for (const x of [-26, -9, 9, 26]) {
        p.moveTo(x, -40);
        p.lineTo(x, 40);
      }
      neonStroke(g, p, '#ff9a1f', 6);
      break;
    case 'park':
      p.roundRect(-40, -40, 80, 80, 14);
      neonStroke(g, p, '#45a8ff', 7);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `700 70px ${HEAD}`;
      glow(g, '#45a8ff', 20);
      g.fillStyle = ink('#45a8ff');
      g.fillText('P', 0, 4);
      break;
    case 'gojail': {
      for (let n = 0; n < 10; n++) {
        const a = (n / 10) * Math.PI * 2 - Math.PI / 2;
        const r = n % 2 ? 20 : 46;
        p[n ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
      }
      p.closePath();
      neonStroke(g, p, '#ffd45a', 6);
      break;
    }
    case 'go': {
      p.moveTo(46, -14);
      p.lineTo(-6, -14);
      p.lineTo(-6, -34);
      p.lineTo(-48, 0);
      p.lineTo(-6, 34);
      p.lineTo(-6, 14);
      p.lineTo(46, 14);
      p.closePath();
      neonStroke(g, p, '#ff3149', 7);
      break;
    }
  }
  g.restore();
}

export function drawTile(tile, pl, groups, theme = 'night') {
  T = THEMES[theme];
  const GOLD = T.gold;
  // vẽ theo hệ 256 đơn vị rồi phóng lên PX: giữ nguyên bố cục, tăng độ nét
  const pw = Math.round(pl.sx * 256);
  const ph = Math.round(pl.sz * 256);
  const cv = document.createElement('canvas');
  cv.width = Math.round(pw * (PX / 256));
  cv.height = Math.round(ph * (PX / 256));
  const g = cv.getContext('2d');
  g.scale(PX / 256, PX / 256);

  // nền tối + khung chỉ vàng
  g.fillStyle = T.edge;
  g.fillRect(0, 0, pw, ph);
  const bg = g.createLinearGradient(0, 0, pw * 0.3, ph);
  bg.addColorStop(0, T.bg0);
  bg.addColorStop(1, T.bg1);
  rr(g, 7, 7, pw - 14, ph - 14, 22);
  g.fillStyle = bg;
  g.fill();
  g.lineWidth = 3;
  g.strokeStyle = T.border;
  g.stroke();
  g.textAlign = 'center';
  g.textBaseline = 'middle';

  // vùng nội dung (trừ dải màu ở mép trong)
  let box = { x: 7, y: 7, w: pw - 14, h: ph - 14 };
  if (tile.type === 'prop') {
    const col = groups[tile.group];
    const thick = 0.19 * (pl.inward === 'up' || pl.inward === 'down' ? ph : pw);
    let band;
    if (pl.inward === 'up') band = { x: 7, y: 7, w: pw - 14, h: thick };
    else if (pl.inward === 'down') band = { x: 7, y: ph - 7 - thick, w: pw - 14, h: thick };
    else if (pl.inward === 'right') band = { x: pw - 7 - thick, y: 7, w: thick, h: ph - 14 };
    else band = { x: 7, y: 7, w: thick, h: ph - 14 };
    g.save();
    rr(g, 7, 7, pw - 14, ph - 14, 22);
    g.clip();
    g.fillStyle = col;
    g.fillRect(band.x, band.y, band.w, band.h);
    const sh = g.createLinearGradient(band.x, band.y, band.x + band.w, band.y + band.h);
    sh.addColorStop(0, 'rgba(255,255,255,0.35)');
    sh.addColorStop(0.5, 'rgba(255,255,255,0)');
    sh.addColorStop(1, 'rgba(0,0,0,0.25)');
    g.fillStyle = sh;
    g.fillRect(band.x, band.y, band.w, band.h);
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.font = `600 30px ${HEAD}`;
    g.fillText('★', band.x + band.w / 2, band.y + band.h / 2 + 2);
    g.restore();
    if (pl.inward === 'up') box = { x: 7, y: 7 + thick, w: pw - 14, h: ph - 14 - thick };
    else if (pl.inward === 'down') box = { x: 7, y: 7, w: pw - 14, h: ph - 14 - thick };
    else if (pl.inward === 'right') box = { x: 7, y: 7, w: pw - 14 - thick, h: ph - 14 };
    else box = { x: 7 + thick, y: 7, w: pw - 14 - thick, h: ph - 14 };

    const cx = box.x + box.w / 2;
    const landscape = box.w > box.h;
    // bỏ dòng tên bang (quá nhỏ, khó đọc) để tên địa danh và giá to hơn
    const { lines: nl, s } = fit(g, tile.name.toUpperCase(), box.w - 18, landscape ? 2 : 3, landscape ? 80 : 74, 700);
    const nameY = box.y + box.h * (landscape ? 0.37 : 0.4);
    g.fillStyle = T.name;
    glow(g, T.nameGlow, 10);
    lines(g, nl, cx, nameY, s * 1.1); // chừa chỗ cho dấu chồng (Ầ, Ổ)
    g.shadowBlur = 0;
    g.fillStyle = GOLD;
    glow(g, T.goldGlow, 14);
    g.font = `700 ${landscape ? 82 : 76}px ${HEAD}`;
    g.fillText(`$${tile.price}`, cx, box.y + box.h * 0.82);
  } else if (pl.corner) {
    const c = pw / 2;
    if (tile.type === 'go') {
      g.fillStyle = ink('#ff6b7c');
      glow(g, '#ff3149', 24);
      g.font = `700 92px ${HEAD}`;
      g.fillText('XUẤT PHÁT', c, ph * 0.3);
      icon(g, 'go', c, ph * 0.58, 150);
      g.fillStyle = GOLD;
      glow(g, T.goldGlow, 14);
      g.font = `600 52px ${HEAD}`;
      g.fillText('NHẬN $200', c, ph * 0.84);
    } else {
      icon(g, tile.type, c, ph * 0.38, 160);
      g.fillStyle = T.name;
      glow(g, T.nameGlow, 12);
      const { lines: nl, s } = fit(g, tile.name.toUpperCase(), pw - 40, 1, 80, 700);
      lines(g, nl, c, ph * 0.7, s);
      g.shadowBlur = 0;
      g.fillStyle = T.sub;
      g.font = `600 40px ${HEAD}`;
      g.fillText(tile.sub.toUpperCase(), c, ph * 0.84);
    }
  } else {
    // ô đặc biệt: Cơ Hội, Khí Vận, thuế, ga, công ty
    const bottom = tile.type === 'tax' ? `NỘP $${tile.price}` : tile.price ? `$${tile.price}` : 'BỐC THẺ';
    const landscape = box.w > box.h;
    if (landscape) {
      const iconLeft = pl.inward === 'left'; // icon ở phía ngoài bàn
      const ix = iconLeft ? box.x + box.w * 0.78 : box.x + box.w * 0.22;
      const tx = iconLeft ? box.x + box.w * 0.37 : box.x + box.w * 0.63;
      icon(g, tile.type, ix, box.y + box.h / 2, 150);
      g.fillStyle = T.name;
      glow(g, T.nameGlow, 10);
      const { lines: nl, s } = fit(g, tile.name.toUpperCase(), box.w * 0.6, 2, 62, 700);
      lines(g, nl, tx, box.y + box.h * 0.3, s * 1.12);
      g.shadowBlur = 0;
      if (tile.sub) {
        g.fillStyle = T.sub;
        g.font = `600 36px ${HEAD}`;
        g.fillText(tile.sub.toUpperCase(), tx, box.y + box.h * 0.6);
      }
      g.fillStyle = GOLD;
      glow(g, T.goldGlow, 12);
      g.font = `700 64px ${HEAD}`;
      g.fillText(bottom, tx, box.y + box.h * 0.8);
    } else {
      const cx = box.x + box.w / 2;
      g.fillStyle = T.name;
      glow(g, T.nameGlow, 10);
      const { lines: nl, s } = fit(g, tile.name.toUpperCase(), box.w - 16, 2, 64, 700);
      lines(g, nl, cx, box.y + box.h * 0.17, s * 1.12);
      g.shadowBlur = 0;
      if (tile.sub) {
        g.fillStyle = T.sub;
        g.font = `600 36px ${HEAD}`;
        g.fillText(tile.sub.toUpperCase(), cx, box.y + box.h * 0.31);
      }
      icon(g, tile.type, cx, box.y + box.h * 0.55, 160);
      g.fillStyle = GOLD;
      glow(g, T.goldGlow, 12);
      g.font = `700 64px ${HEAD}`;
      g.fillText(bottom, cx, box.y + box.h * 0.87);
    }
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
