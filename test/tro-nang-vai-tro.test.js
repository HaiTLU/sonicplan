// Thẻ không có vai trò sẵn (div, span, b...) mà đặt aria-label thì phải kèm role, nếu không trình đọc màn hình bỏ qua nhãn.
// axe chỉ báo lỗi này khi khung còn trống chữ, nên kiểm thẳng trên mã nguồn cho chắc.
// Giới hạn: chỉ thấy thuộc tính viết ngay trong h('div', { ... }) hoặc thẻ HTML, không thấy h('div', bien).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const THE = 'div|span|b|i|p|em|strong|small|code|pre|sub|sup|u|s|mark';

function thuocTinh(ma, dau) {
  let sau = 0;
  for (let i = dau; i < ma.length; i++) {
    if (ma[i] === '{') sau++;
    else if (ma[i] === '}' && --sau === 0) return ma.slice(dau, i + 1);
  }
  return ma.slice(dau);
}

function thieuVaiTro(ma) {
  const loi = [];
  const them = (viTri, doan) => loi.push(`${ma.slice(0, viTri).split('\n').length}: ${doan.slice(0, 80)}`);
  for (const m of ma.matchAll(new RegExp(`\\bh\\(\\s*['"](?:${THE})['"]\\s*,\\s*(?=\\{)`, 'g'))) {
    const tt = thuocTinh(ma, m.index + m[0].length);
    if (/['"]aria-label(?:ledby)?['"]\s*:/.test(tt) && !/\brole['"]?\s*:/.test(tt)) them(m.index, tt);
  }
  for (const m of ma.matchAll(new RegExp(`<(?:${THE})\\s[^>]*>`, 'g'))) {
    if (/\saria-label(?:ledby)?=/.test(m[0]) && !/\srole=/.test(m[0])) them(m.index, m[0]);
  }
  return loi;
}

test('bộ dò bắt được thẻ thiếu role, bỏ qua thẻ đã có', () => {
  assert.equal(thieuVaiTro(`h('div', { class: \`a \${b}\`, 'aria-label': 'Lọc' })`).length, 1);
  assert.equal(thieuVaiTro('<span class="x" aria-label="Đang chạy"></span>').length, 1);
  assert.equal(thieuVaiTro(`h('div', { role: 'group', 'aria-label': 'Lọc' })`).length, 0);
  assert.equal(thieuVaiTro(`h('div', {}, h('button', { 'aria-label': 'Đóng' }))`).length, 0);
});

test('public/ không còn thẻ có aria-label mà thiếu role', () => {
  const loi = fs.readdirSync('public', { recursive: true })
    .filter((t) => /\.(m?js|html)$/.test(t) && !/\.min\./.test(t))
    .flatMap((t) => thieuVaiTro(fs.readFileSync(path.join('public', t), 'utf8')).map((l) => `public/${t}:${l}`));
  assert.deepEqual(loi, []);
});
