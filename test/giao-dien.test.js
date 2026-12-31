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
    if (mo && !/:where\(:root\[data-theme=|:root:where\(\[data-theme=|^:root\[data-theme=/m.test(nd)) loi.push(`${f}: thiếu luật cho chủ đề chọn tay`);
    // :where(:root[...]) có độ ưu tiên 0 nên thua khối :root { } cùng tệp: máy để sáng mà chọn tối thì màu không đổi.
    if (/^:root ?\{/m.test(nd) && /^:where\(:root\[data-theme=[^)]*\) ?\{/m.test(nd)) loi.push(`${f}: khối chủ đề chọn tay thua khối :root, viết :root:where([data-theme=...])`);
  }
  assert.deepEqual(loi, []);
  const html = readFileSync(join(GOC, 'index.html'), 'utf8');
  assert.match(html, /<script src="\/tema\.js"><\/script>/);
  assert.match(html, /<button class="nut-nhat-thuc" type="button" id="nut-tema" role="switch" aria-checked="false" aria-label="Chế độ tối">/);
  assert.ok(html.indexOf('/tema.js') < html.indexOf('/kieu.css'), 'tema.js phải nạp trước CSS để không nháy màu');
});

test('nút nhật thực: hình theo biến --nhat-thuc ở cả ba cách chọn chủ đề, ảnh có thật, lấy từ chính máy chủ', () => {
  const css = readFileSync(join(GOC, 'nut-nhat-thuc.css'), 'utf8');
  assert.match(css, /^:where\(:root\) \{ --nhat-thuc: 0; \}/m);
  assert.match(css, /:root:where\(:not\(\[data-theme="light"\]\)\) \{ --nhat-thuc: 1; \}/);
  assert.match(css, /^:where\(:root\[data-theme="dark"\]\) \{ --nhat-thuc: 1; \}/m);
  const anh = [...css.matchAll(/url\("([^"]+)"\)/g)].map((m) => m[1]);
  assert.deepEqual(anh, ['/nhat-thuc/troi.webp', '/nhat-thuc/trang.webp']);
  for (const a of anh) assert.ok(existsSync(join(GOC, a)), `thiếu ${a}`);
  assert.match(readFileSync(join(GOC, 'index.html'), 'utf8'), /href="\/nut-nhat-thuc\.css"/);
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

// Đọc tệp và bỏ chú thích, để dòng bị biến thành chú thích không được tính là còn.
const docMa = (tep) => readFileSync(join(GOC, tep), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

test('chuyển động: quay lại trang đã xem thì nội dung không ẩn đi rồi hiện lại', () => {
  const ham = docMa('trang/dieu-huong.js').match(/function boAnhCuNgay\(\) \{[\s\S]*?\n\}/)[0];
  const goVao = ham.search(/anhCuDangPhu\.goc\.querySelectorAll\('\.vao'\)\.forEach\(\(e\) => e\.classList\.remove\('vao'\)\)/);
  assert.ok(goVao > 0 && goVao < ham.indexOf("goc.classList.remove('giu-cu')"), 'còn .vao lúc gỡ .giu-cu thì hiệu ứng vào trang chạy lại');
  const css = docMa('kieu.css');
  assert.match(css, /\.giu-cu \.vao > \* \{ animation: none; \}/);
  assert.match(css, /\.anh-cu, \.anh-cu \*, \.anh-cu \*::before, \.anh-cu \*::after \{ animation: none !important; \}/, 'ảnh chụp trang cũ phải đứng yên');
});

test('lớp xuong chỉ dành cho khung xương đang tải: chỗ khác dùng tên này thì trang bị coi là chưa tải xong', () => {
  const tep = readdirSync(GOC, { recursive: true }).map(String).filter((f) => f.endsWith('.js') && !f.startsWith('vendor'));
  const dung = tep.filter((f) => /class: ['"`][^'"`]*\bxuong\b|\? 'xuong' :|: 'xuong'[;,]/.test(docMa(f)));
  assert.deepEqual(dung, ['trang/chung.js']);
  // Nhãn so với trung bình: tên lớp ở mã và ở CSS phải khớp thì mới có màu.
  const ten = docMa('hieu-suat.js').match(/lech > 5 \? '(\w+)' : lech < -5 \? '(\w+)'/).slice(1);
  for (const t of ten) assert.match(docMa('hieu-suat.css'), new RegExp(`\\.hs-ss\\.${t} \\{ color:`));
});

test('chuyển động: không dùng transition all; bảng lệnh mở bằng phím hiện ngay, mở bằng nút vẫn có hiệu ứng', () => {
  const css = readdirSync(GOC).filter((f) => f.endsWith('.css'));
  assert.deepEqual(css.filter((f) => /transition:\s*all\b/.test(docMa(f))), []);
  assert.match(docMa('kieu.css'), /\.bang-lenh\[open\]:not\(\.mo-bang-phim\) \{ animation/);
  const ma = docMa('trang/bang-lenh.js');
  assert.match(ma, /function moBangLenh\(\{ bangPhim = false \} = \{\}\)/);
  assert.match(ma, /classList\.toggle\('mo-bang-phim', bangPhim\)/);
  assert.match(ma, /else moBangLenh\(\{ bangPhim: true \}\)/);
});

test('nhấn nút thì đổi nền và thu nhỏ; nút thu nhỏ vẫn giữ vùng bấm nhờ lớp phủ rộng ra ngoài mép', () => {
  assert.match(docMa('kieu.css'), /:is\(\.nut-icon, \.chip, \.chon-nhanh button, \.tab-con a\):active:not\(:disabled\) \{ background: [^;]+; transform: scale\(\.97\);/);
  assert.match(docMa('kieu.css'), /\.td-muc:active:not\(:disabled\) \{ background:/);
  assert.match(docMa('kieu.css'), /:active:not\(:disabled\)::after \{ content: ""; position: absolute; inset: calc\(-1\.6% - 1px\); \}/);
});
