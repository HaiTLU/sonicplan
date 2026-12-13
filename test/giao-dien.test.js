// Giao diện không có bộ chạy trình duyệt trong npm test, nên kiểm tĩnh phần dễ hỏng nhất khi tách tệp:
// mọi import tương đối phải trỏ tới tệp có thật và tên được nhập phải được tệp đó export.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const GOC = resolve('public');
const tep = (thuMuc) => readdirSync(thuMuc, { withFileTypes: true }).flatMap((d) => (d.isDirectory() && d.name !== 'fonts' ? tep(join(thuMuc, d.name)) : /\.m?js$/.test(d.name) ? [join(thuMuc, d.name)] : []));

function dsExport(noiDung) {
  const ra = new Set();
  for (const m of noiDung.matchAll(/^export (?:async )?(?:function|const|let|var|class) (\w+)/gm)) ra.add(m[1]);
  for (const m of noiDung.matchAll(/^export \{([^}]+)\}/gm)) for (const n of m[1].split(',')) ra.add(n.trim().split(/\s+as\s+/).pop());
  return ra;
}

test('giao diện: import tương đối trỏ đúng tệp và đúng tên export', () => {
  const loi = [];
  for (const f of tep(GOC)) {
    const nd = readFileSync(f, 'utf8');
    for (const m of nd.matchAll(/^import (?:\{([^}]*)\} from )?'(\.{1,2}\/[^']+)';/gm)) {
      const dich = resolve(dirname(f), m[2]);
      if (!existsSync(dich)) { loi.push(`${f}: không có tệp ${m[2]}`); continue; }
      if (!m[1]) continue;
      const co = dsExport(readFileSync(dich, 'utf8'));
      for (const n of m[1].split(',').map((x) => x.trim().split(/\s+as\s+/)[0]).filter(Boolean)) if (!co.has(n)) loi.push(`${f}: ${m[2]} không export ${n}`);
    }
  }
  assert.deepEqual(loi, []);
});

test('giao diện: index.html nạp app.js và mọi mục trong public/trang được tải trước', () => {
  const html = readFileSync(join(GOC, 'index.html'), 'utf8');
  assert.match(html, /<script src="\/app\.js" type="module">/);
  for (const f of readdirSync(join(GOC, 'trang'))) assert.ok(html.includes(`href="/trang/${f}"`), `thiếu modulepreload cho trang/${f}`);
});

test('giao diện: mọi khối prefers-color-scheme có luật tương ứng cho nút đổi sáng tối, tập lệnh áp chủ đề nạp sớm', () => {
  const loi = [];
  for (const f of readdirSync(GOC).filter((x) => x.endsWith('.css'))) {
    const nd = readFileSync(join(GOC, f), 'utf8');
    const khoi = [...nd.matchAll(/@media \(prefers-color-scheme: (dark|light)\) \{([\s\S]*?)\n\}/g)];
    for (const k of khoi) if (!k[2].includes('data-theme')) loi.push(`${f}: khối ${k[1]} chưa có điều kiện data-theme`);
    const mo = (nd.match(/@media \(prefers-color-scheme/g) || []).length;
    if (khoi.length !== mo) loi.push(`${f}: có khối prefers-color-scheme không đọc được (${khoi.length}/${mo})`);
    if (mo && !nd.includes(':where(:root[data-theme=')) loi.push(`${f}: thiếu luật cho chủ đề chọn tay`);
  }
  assert.deepEqual(loi, []);
  const html = readFileSync(join(GOC, 'index.html'), 'utf8');
  assert.match(html, /<script src="\/tema\.js"><\/script>/);
  assert.match(html, /id="nut-tema"/);
  assert.ok(html.indexOf('/tema.js') < html.indexOf('/kieu.css'), 'tema.js phải nạp trước CSS để không nháy màu');
});

test('trang Kết nối: thẻ MCP đứng riêng, nhắc dán đủ địa chỉ, thẻ Zalo ghi đúng nơi chạy', () => {
  const nd = readFileSync(join(GOC, 'trang/ket-noi.js'), 'utf8');
  const theApi = nd.match(/const theApi = [\s\S]*?\n  \);/)[0];
  assert.doesNotMatch(theApi, /mcp/i, 'thẻ MCP không nằm trong "API trong luồng việc"');
  assert.match(nd, /\['mcp', theMcp\]/);
  const theMcp = nd.match(/const theMcp = [\s\S]*?\n  \);/)[0];
  assert.match(theMcp, /dau\('ai', 'Nối thẳng với Claude \(MCP\)'/);
  assert.match(theMcp, /\$\{mcp\.dia_chi\}\/<mã>/, 'luôn hiện dạng địa chỉ đầy đủ, kể cả khi đã có mã');
  assert.match(theMcp, /overflow-wrap:anywhere', text: `Dán vào Claude/, 'địa chỉ dài tự xuống dòng ở điện thoại');
  assert.match(nd, /dau\('zalo', 'Zalo trên VPS'/);
  assert.doesNotMatch(nd, /Zalo trên máy Mac/);
});

test('trang Kết nối: thẻ và nút Drive kho co lại ở màn điện thoại, không đẩy trang cuộn ngang', () => {
  const css = readFileSync(join(GOC, 'kieu.css'), 'utf8');
  assert.match(css, /\.nhom-kn \.ds-kn \{ grid-template-columns: minmax\(0, 1fr\)/, '1fr trần giữ cột rộng theo chữ không ngắt');
  const nut = css.match(/\.truy-cap-kho \.nut \{[^}]*\}/)[0];
  assert.match(nut, /white-space: normal/);
  assert.match(nut, /max-width: 100%/);
  assert.match(nut, /overflow-wrap: anywhere/);
});

test('trang Kết nối: thay khóa AI không phải gỡ trước, lỗi hiện ngay trong thẻ', () => {
  const nd = readFileSync(join(GOC, 'trang/ket-noi.js'), 'utf8');
  const khoiAi = nd.match(/const khoiAi = [\s\S]*?\n  \);/)[0];
  assert.match(khoiAi, /nutThayKhoa, h\('button'[\s\S]*'Gỡ dịch vụ này'/);
  assert.match(khoiAi, /laChu \? nhapAi : null/, 'ô dán luôn có trong thẻ, kể cả khi đã nối');
  assert.match(nd, /const nhapAi = [^\n]*loiLuuAi, aiNut\)/, 'câu lỗi nằm cạnh nút lưu');
});
