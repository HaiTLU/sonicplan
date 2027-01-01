// Kiểm tra trợ năng tự động (WCAG 2.2 A, AA) bằng axe-core cho từng trang của Sonicplan.
// Chạy giao diện thật (public/) với API thật (src/api.js) trên cơ sở dữ liệu thử dựng từ migrations/,
// có sẵn tin, việc, dự án mẫu. Không chạm dữ liệu thật. Lỗi mức "serious" hoặc "critical" thì thoát mã 1.
//
// Trong CI: npm install --no-save playwright axe-core rồi npx playwright install chromium, sau đó
//   node scripts/kiem-tro-nang.mjs
// Trên máy không có mạng: PLAYWRIGHT_CORE=<đường dẫn playwright-core/index.mjs> CHROME=<chromium> AXE_JS=<axe.min.js>.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { d1, dungCsdl, r2 } from '../test/csdl-thu.js';
import { xuLyApi } from '../src/api.js';
import { ghiCaiDat, luuTin } from '../src/hop-tin.js';
import { datThuChi, ghiGiaoDich } from '../src/thu-chi.js';
import { ngayVN } from '../src/tien-ich.js';

const GOC = path.resolve('public');
const TRANG = ['tong-quan', 'viec', 'hieu-suat', 'hop-tin', 'hop-tin/1', 'zalo', 'du-an', 'claude', 'tep', 'ghi-nho', 'ket-noi', 'luong', 'nhat-ky', 'du-lieu', 'tro-ly', 'thu-chi'];
const THE_WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const MUC_CHAN = new Set(['serious', 'critical']);
const CHO_TOI_DA = 20000;
const loiApi = new Set();

async function dungDuLieu() {
  const db = dungCsdl();
  db.exec(`INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('tc_thu', 'Tổ chức thử', '2026-10-01T00:00:00Z')`);
  db.exec(`INSERT INTO nguoi_dung (id, email, ten, tao_luc) VALUES ('nd_thu', 'ban@vi-du.vn', 'Người Thử', '2026-10-01T00:00:00Z')`);
  db.exec(`INSERT INTO thanh_vien (to_chuc_id, nguoi_dung_id, vai_tro, tao_luc) VALUES ('tc_thu', 'nd_thu', 'chu', '2026-10-01T00:00:00Z')`);
  const env = { CSDL: d1(db), TEP: r2(), PHIEN_BAN: 'kiem-thu' };
  const bayGio = Date.now();
  const luc = (phut) => new Date(bayGio - phut * 60000).toISOString();
  // Trang Thu chi: đủ các trạng thái (thường, chuyển nội bộ, nghi trùng, ngoại tệ, email chờ xem).
  const hn = ngayVN();
  await datThuChi(env, 'tc_thu', true);
  const gd = (them) => ghiGiaoDich(env, 'tc_thu', { ngan_hang: 'BIDV', so_cuoi: '0001', loai: 'tai_khoan', chieu: 'ra', ngay: hn, gio: '09:15', nguon: 'thu', ...them });
  await gd({ ma_goc: 'g1', so_tien: 442000, noi_dung: 'NHA HANG THU NGHIEM HA NOI' });
  await gd({ ma_goc: 'g2', so_tien: 15000000, chieu: 'vao', noi_dung: 'Luong thang' });
  await gd({ ma_goc: 'g3', so_tien: 5000000, chieu: 'vao', noi_dung: 'Rút sổ tiết kiệm', nhom: 'noi_bo' });
  await gd({ ma_goc: 'g4', so_tien: 442000, noi_dung: 'NHA HANG THU NGHIEM', nguon: 'sao_ke' });
  await gd({ ma_goc: 'g5', so_tien: null, so_goc: '1.00', tien_te: 'USD', ngan_hang: 'TPBank', so_cuoi: '0002', loai: 'the', noi_dung: 'GOOGLE *Google One' });
  await gd({ ma_goc: 'g6', so_tien: 89000, ngan_hang: 'MoMo', so_cuoi: '', loai: 'vi', noi_dung: 'Apple Services' });
  db.exec(`INSERT INTO thu_ngan_hang_cho (to_chuc_id, ma_goc, nguoi_gui, tieu_de, thoi_diem) VALUES ('tc_thu', 'c1', 'ebank@tpb.com.vn', 'TPBank - Tất toán sổ tiết kiệm thành công', '${luc(40)}')`);
  await luuTin(env, 'tc_thu', { nguon: 'gmail', ma_goc: 'm1', nguoi_gui: 'Phòng Đào tạo <daotao@vi-du.vn>', tieu_de: 'Lịch họp tuần sau', noi_dung: 'Mời anh dự họp thứ Năm lúc 9 giờ.', thoi_diem: luc(30) });
  await luuTin(env, 'tc_thu', { nguon: 'zalo', ma_goc: 'z1', nhom: 'Nhóm dự án', nguoi_gui: 'Lan', noi_dung: 'Gửi báo cáo trước thứ Sáu nhé.', thoi_diem: luc(60) });
  await luuTin(env, 'tc_thu', { nguon: 'zalo', ma_goc: 'z2', tieu_de: 'Minh', nguoi_gui: 'Minh', noi_dung: 'Chiều nay gọi em nhé.', thoi_diem: luc(90) });
  db.exec(`INSERT INTO du_an (to_chuc_id, ten, tao_luc) VALUES ('tc_thu', 'Khóa học mùa thu', '2026-10-01T00:00:00Z')`);
  db.exec(`INSERT INTO viec (to_chuc_id, tieu_de, han_ngay, trang_thai, du_an_id, tin_nhan_id, tao_luc, cap_nhat_luc) VALUES
    ('tc_thu', 'Gửi báo cáo tuần', date('now'), 'mo', 1, 2, '${luc(50)}', '${luc(50)}'),
    ('tc_thu', 'Chuẩn bị họp thứ Năm', date('now', '+2 days'), 'mo', NULL, 1, '${luc(20)}', '${luc(20)}'),
    ('tc_thu', 'Gọi lại cho Minh', NULL, 'xong', NULL, 3, '${luc(80)}', '${luc(10)}')`);
  // Việc có cờ nghi trùng (hiện dòng gộp hoặc giữ cả hai trên thẻ việc).
  db.exec(`INSERT INTO viec (to_chuc_id, tieu_de, han_ngay, trang_thai, tao_luc, cap_nhat_luc) VALUES ('tc_thu', 'Gửi bản báo cáo tuần cho cô Lan', date('now'), 'mo', '${luc(5)}', '${luc(5)}')`);
  db.exec(`INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, noi_dung, luc) SELECT 'tc_thu', id, 'nghi_trung', 'Có thể trùng việc #1 "Gửi báo cáo tuần" (giống 62%)', '${luc(5)}' FROM viec WHERE tieu_de = 'Gửi bản báo cáo tuần cho cô Lan'`);
  db.exec(`INSERT INTO viec (to_chuc_id, tieu_de, han_ngay, trang_thai, nhom, tao_luc, cap_nhat_luc) VALUES ('tc_thu', 'Soạn nháp thư mời họp', date('now', '+1 day'), 'mo', 'claude_tu_lam', '${luc(40)}', '${luc(40)}')`);
  // Việc đã cất vào Để sau (cột riêng ở trang Việc, có nút Đưa về).
  db.exec(`INSERT INTO viec (to_chuc_id, tieu_de, han_ngay, trang_thai, de_sau_luc, tao_luc, cap_nhat_luc) VALUES ('tc_thu', 'Dọn tủ hồ sơ cũ', date('now', '-20 days'), 'mo', '${luc(600)}', '${luc(60000)}', '${luc(600)}')`);
  // Dự án đã ngừng nhận việc nhưng còn một việc; một việc máy tự xếp dự án, một cuộc hẹn máy tự đóng (trang Trợ lý).
  db.exec(`INSERT INTO du_an (to_chuc_id, ten, ngung_luc, tao_luc) VALUES ('tc_thu', 'Khóa học mùa hè', '${luc(60)}', '2026-06-01T00:00:00Z')`);
  db.exec(`INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, du_an_id, tao_luc, cap_nhat_luc) VALUES ('tc_thu', 'Trả sách mượn từ mùa hè', 'mo', 2, '${luc(70)}', '${luc(70)}')`);
  db.exec(`INSERT INTO viec (id, to_chuc_id, tieu_de, han_ngay, gio_hen, trang_thai, xong_luc, tao_luc, cap_nhat_luc) VALUES (90, 'tc_thu', 'Họp nhóm biên soạn', date('now', '-1 day'), '09:00', 'xong', '${luc(1440)}', '${luc(3000)}', '${luc(300)}')`);
  db.exec(`INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, noi_dung, luc) VALUES ('tc_thu', 90, 'dong_hen', 'Đã qua giờ hẹn', '${luc(300)}')`);
  db.exec(`INSERT INTO de_xuat_tro_ly (to_chuc_id, loai, tieu_de, du_lieu, khoa, trang_thai, tao_luc, xu_ly_luc, xu_ly_qua) VALUES ('tc_thu', 'may_nguoi_khac', 'Lan: Gửi bảng kê kho sách', '{"moi":{"tieu_de":"Gửi bảng kê kho sách","han_ngay":"2026-12-30"},"nguoi_lam":"Lan","nguoi_nho":"Minh","chua_chac":true}', 'may:nguoi_khac:2:thu', 'duyet', '${luc(45)}', '${luc(45)}', 'may')`);
  db.exec(`INSERT INTO de_xuat_tro_ly (to_chuc_id, loai, tieu_de, du_lieu, khoa, trang_thai, tao_luc, xu_ly_luc, xu_ly_qua) VALUES ('tc_thu', 'may_xep_du_an', 'Xếp "Gửi báo cáo tuần" vào dự án Khóa học mùa thu (theo cuộc trò chuyện)', '{"viec_id":1,"du_an_id":1}', 'may:xep_du_an:1:a', 'duyet', '${luc(50)}', '${luc(50)}', 'may')`);
  return env;
}

function moMayChu(env) {
  const phien = { email: 'ban@vi-du.vn', nguoi_dung: { id: 'nd_thu', ten: 'Người Thử' }, to_chuc: { id: 'tc_thu', ten: 'Tổ chức thử', goi: 'dung_thu', vai_tro: 'chu' }, cac_to_chuc: [{ id: 'tc_thu', ten: 'Tổ chức thử' }] };
  const KIEU = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
  return http.createServer(async (rq, rs) => {
    const url = new URL(rq.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) {
      try {
        const than = [];
        for await (const x of rq) than.push(x);
        const kq = await xuLyApi(new Request(url, { method: rq.method, body: than.length ? Buffer.concat(than) : undefined }), env, phien, url);
        if (kq.status >= 500) loiApi.add(`${rq.method} ${url.pathname} ${kq.status}`);
        rs.writeHead(kq.status, Object.fromEntries(kq.headers));
        rs.end(Buffer.from(await kq.arrayBuffer()));
      } catch (e) {
        loiApi.add(`${rq.method} ${url.pathname}: ${e.message}`);
        rs.writeHead(500, { 'content-type': 'application/json' });
        rs.end(JSON.stringify({ loi: String(e.message || e) }));
      }
      return;
    }
    let p = path.join(GOC, path.normalize(url.pathname === '/' ? '/index.html' : url.pathname));
    if (!p.startsWith(GOC) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) p = path.join(GOC, 'index.html');
    rs.writeHead(200, { 'content-type': KIEU[path.extname(p)] || 'application/octet-stream' });
    rs.end(fs.readFileSync(p));
  });
}

async function napPlaywright() {
  if (process.env.PLAYWRIGHT_CORE) return import(process.env.PLAYWRIGHT_CORE);
  return import('playwright');
}

function maAxe() {
  if (process.env.AXE_JS) return fs.readFileSync(process.env.AXE_JS, 'utf8');
  return fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
}

const env = await dungDuLieu();
const may = moMayChu(env);
await new Promise((ok) => may.listen(0, '127.0.0.1', ok));
const goc = `http://127.0.0.1:${may.address().port}`;
const { chromium } = await napPlaywright();
const trinhDuyet = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const axe = maAxe();
let soLoi = 0;
const chuaDung = [];

// Tải lại hẳn từng trang: chỉ đổi phần #... thì trình duyệt coi là cùng một trang và networkidle trả về ngay,
// axe có lúc gặp khung còn trống nên kết quả lúc có lỗi lúc không. Dựng xong = hết yêu cầu mạng và hết khung xương.
async function moTrang(tab, t) {
  try {
    await tab.goto('about:blank');
    await tab.goto(`${goc}/#${t}`, { waitUntil: 'networkidle', timeout: CHO_TOI_DA });
    await tab.waitForFunction(() => document.querySelector('main')?.innerText.trim() && !document.querySelector('main div.xuong'), null, { timeout: CHO_TOI_DA });
    await tab.waitForTimeout(600); // chờ hiệu ứng hiện dần chạy xong rồi mới đo tương phản
    return true;
  } catch (e) {
    if (e.name !== 'TimeoutError') throw e;
    return false;
  }
}
const loiTrang = [];

// Mục "Của người khác" ở trang Việc gập sẵn, axe không soát được phần bên trong: mở ra trước. Trả nút của dòng mẫu.
async function moNguoiKhac(tab) {
  const muc = tab.locator('.muc-nguoi-khac');
  await muc.locator('summary').click({ timeout: 5000 });
  const nut = muc.getByRole('button', { name: 'Của tôi: Lan: Gửi bảng kê kho sách' });
  await nut.waitFor({ timeout: 5000 });
  return nut;
}
const ghiLoi = (ten) => (e) => { loiTrang.push(`${ten}: ${e.message.split('\n')[0]}`); };

for (const cheDo of ['light', 'dark']) {
  for (const [rong, cao] of [[1280, 900], [390, 844]]) {
    const ctx = await trinhDuyet.newContext({ viewport: { width: rong, height: cao }, colorScheme: cheDo, reducedMotion: 'reduce' });
    const tab = await ctx.newPage();
    tab.on('pageerror', (e) => loiTrang.push(`${cheDo} ${rong}px: ${e.message}`));
    for (const t of TRANG) {
      if (!await moTrang(tab, t)) { chuaDung.push(`${cheDo} ${rong}px #${t}`); continue; }
      if (t === 'viec') await moNguoiKhac(tab).catch(ghiLoi(`${cheDo} ${rong}px, mục Của người khác`));
      if (process.env.CHUP) await tab.screenshot({ path: `${process.env.CHUP}/${cheDo}-${rong}-${t.replace('/', '-')}.png`, fullPage: false });
      await tab.addScriptTag({ content: axe });
      const kq = await tab.evaluate((the) => window.axe.run(document, { runOnly: { type: 'tag', values: the }, resultTypes: ['violations'] }), THE_WCAG);
      for (const v of kq.violations) {
        const chan = MUC_CHAN.has(v.impact);
        if (chan) soLoi++;
        console.log(`${chan ? 'LỖI' : 'nhắc'} [${cheDo} ${rong}px #${t}] ${v.id} (${v.impact}): ${v.help}`);
        for (const n of v.nodes.slice(0, 3)) console.log(`    ${n.target.join(' ')}  ${n.failureSummary?.split('\n')[1]?.trim() || ''}`);
      }
    }
    await ctx.close();
  }
}

// Quay lại trang đã xem: ảnh chụp trang cũ phủ lên trong lúc tải phải trùng khít trang lúc đứng yên, lệch thì nội dung giật.
async function kiemAnhCu(tab, t) {
  await tab.evaluate((t) => {
    const cho = (g) => [...g.querySelectorAll('*')].map((e) => e.getBoundingClientRect().top + scrollY);
    const sec = document.querySelector(`[data-trang="${t}"]`);
    const yen = cho(sec);
    window.ketQuaAnhCu = new Promise((xong) => {
      new MutationObserver((_, mo) => {
        const kl = document.querySelector('.anh-cu');
        if (!kl) return;
        mo.disconnect();
        const nay = cho(kl);
        const lech = nay.map((y, i) => Math.abs(y - yen[i])).filter((d) => d > 1);
        xong(nay.length === yen.length && !lech.length ? '' : `${yen.length} phần tử lúc xem, ${nay.length} trong ảnh, ${lech.length} chỗ lệch, nhiều nhất ${Math.round(Math.max(0, ...lech))}px`);
      }).observe(document.body, { childList: true, subtree: true });
      setTimeout(() => xong('không thấy ảnh chụp'), 8000);
    });
  }, t);
  await tab.evaluate((t) => { location.hash = t; }, t === 'viec' ? 'ket-noi' : 'viec');
  await tab.waitForTimeout(700);
  await tab.evaluate((t) => { location.hash = t; }, t);
  const loi = await tab.evaluate(() => window.ketQuaAnhCu);
  if (loi) throw new Error(loi);
}
for (const [rong, cao] of [[1280, 900], [390, 844]]) {
  const tab = await trinhDuyet.newPage({ viewport: { width: rong, height: cao }, reducedMotion: 'reduce' });
  tab.on('pageerror', (e) => loiTrang.push(`ảnh chụp trang cũ, ${rong}px: ${e.message}`));
  for (const t of TRANG.filter((x) => !x.includes('/'))) {
    if (await moTrang(tab, t)) await kiemAnhCu(tab, t).catch(ghiLoi(`ảnh chụp trang cũ, ${rong}px #${t}`));
    else chuaDung.push(`ảnh chụp ${rong}px #${t}`);
  }
  await tab.close();
}

// Rời trang rồi quay lại, trả về chữ trong ảnh chụp trang cũ; không có ảnh thì trả về null.
async function anhKhiQuayLai(tab, t, luocDi) {
  await tab.evaluate(() => { location.hash = 'viec'; });
  await luocDi();
  // Chờ trang Việc vẽ xong và gỡ ảnh của chính nó, không thì bắt nhầm ảnh đó.
  await tab.waitForFunction(() => document.querySelector('[data-trang="viec"] .cot-viec-wrap') && !document.querySelector('.anh-cu, [data-trang="viec"] .xuong'), null, { timeout: 8000 });
  return tab.evaluate((t) => new Promise((xong) => {
    const mo = new MutationObserver(() => {
      const kl = document.querySelector('.anh-cu');
      if (kl) { mo.disconnect(); xong(kl.textContent.trim().slice(0, 60)); }
    });
    mo.observe(document.body, { childList: true, subtree: true });
    location.hash = t;
    setTimeout(() => { mo.disconnect(); xong(null); }, 500);
  }), t);
}
// Đổi cỡ cửa sổ lúc ở trang khác: ảnh cũ theo cỡ trước nên không phủ. Điện thoại thì thanh địa chỉ tự co giãn, chỉ tính bề ngang.
// Đổi cỡ ngay lúc đang xem thì trang đã tự sắp lại, ảnh vẫn dùng được.
for (const [ten, tuyChon, moi, coAnh, lucXem] of [
  ['giữ nguyên cỡ', { viewport: { width: 1280, height: 900 } }, null, true],
  ['đổi bề ngang', { viewport: { width: 1280, height: 900 } }, { width: 1000, height: 900 }, false],
  ['đổi bề ngang lúc đang xem', { viewport: { width: 1280, height: 900 } }, { width: 1000, height: 900 }, true, true],
  ['đổi chiều cao', { viewport: { width: 1280, height: 900 } }, { width: 1280, height: 640 }, false],
  ['điện thoại, thanh địa chỉ co lại', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, { width: 390, height: 760 }, true],
  ['điện thoại, xoay ngang', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, { width: 844, height: 390 }, false],
]) {
  const tab = await trinhDuyet.newPage({ ...tuyChon, reducedMotion: 'reduce' });
  await (async () => {
    if (!await moTrang(tab, 'luong')) throw new Error('trang chưa dựng xong');
    if (lucXem) {
      await anhKhiQuayLai(tab, 'luong', () => {}); // đã rời một lần ở cỡ cũ: phải lấy cỡ của lần rời sau cùng
      await tab.waitForFunction(() => !document.querySelector('.anh-cu, [data-trang="luong"] .xuong'), null, { timeout: 8000 });
      await tab.setViewportSize(moi);
    }
    const anh = await anhKhiQuayLai(tab, 'luong', () => moi && !lucXem && tab.setViewportSize(moi));
    if ((anh !== null) !== coAnh) throw new Error(coAnh ? 'mất ảnh chụp trang cũ' : 'vẫn phủ ảnh chụp theo cỡ cửa sổ trước');
  })().catch(ghiLoi(`quay lại trang Luồng, ${ten}`));
  await tab.close();
}
// Rời Tổng quan lúc còn đang tải rồi quay lại: khung "Đang mở..." không phải trang đã xem, không chụp làm ảnh cũ.
const tabTai = await trinhDuyet.newPage({ reducedMotion: 'reduce' });
await (async () => {
  if (!await moTrang(tabTai, 'tong-quan')) throw new Error('trang chưa dựng xong');
  if (!await anhKhiQuayLai(tabTai, 'tong-quan', () => {})) throw new Error('trang đã tải xong mà không có ảnh chụp');
  let thaRa;
  const choTai = new Promise((k) => { thaRa = k; });
  await tabTai.route('**/api/dashboard/**', async (r) => { await choTai; await r.continue(); });
  await tabTai.evaluate(() => { location.hash = 'viec'; });
  await tabTai.evaluate(() => { location.hash = 'tong-quan'; });
  await tabTai.locator('[data-trang="tong-quan"] .db-loading').waitFor({ timeout: 5000 });
  const anh = await anhKhiQuayLai(tabTai, 'tong-quan', () => {});
  thaRa();
  if (anh !== null) throw new Error(`chụp khung đang tải làm ảnh cũ: "${anh}"`);
  await tabTai.locator('[data-trang="tong-quan"] .dashboard').waitFor({ timeout: 8000 });
})().catch(ghiLoi('quay lại Tổng quan khi chưa tải xong'));
await tabTai.close();

// Trang Hiệu suất đứng yên lúc mở: khối trò chơi trả lời chậm hơn cũng không được đẩy phần đã hiện xuống.
async function kiemDungYen(tab) {
  await tab.addInitScript(() => {
    window.nhay = [];
    new PerformanceObserver((l) => l.getEntries().forEach((e) => {
      const trongTrang = e.sources.map((s) => s.node?.parentElement?.closest('.hs') && (s.node.className || s.node.nodeName)).filter(Boolean);
      // Dưới 0,01 là chữ đổi phông, mắt không thấy; khối trò chơi đẩy trang xuống thì từ 0,07 trở lên.
      if (e.value > 0.01 && !e.hadRecentInput && trongTrang.length) window.nhay.push(`${e.value.toFixed(3)} (${trongTrang.join(', ')})`);
    })).observe({ type: 'layout-shift', buffered: true });
  });
  await tab.route('**/api/game', async (r) => { await new Promise((k) => setTimeout(k, 400)); await r.continue(); });
  if (!await moTrang(tab, 'hieu-suat')) throw new Error('trang chưa dựng xong');
  if (!await tab.locator('.hs-game > *').count()) throw new Error('không thấy khối trò chơi');
  const nhay = await tab.evaluate(() => window.nhay);
  if (nhay.length) throw new Error(`trang tự nhảy ${nhay.join('; ')}`);
}
for (const bat of ['0', '1']) {
  await ghiCaiDat(env, 'tc_thu', 'game_bat', bat);
  for (const [rong, cao] of [[1280, 900], [390, 844]]) {
    const tab = await trinhDuyet.newPage({ viewport: { width: rong, height: cao } });
    const ten = `trang Hiệu suất đứng yên, trò chơi ${bat === '1' ? 'bật' : 'tắt'}, ${rong}px`;
    tab.on('pageerror', (e) => loiTrang.push(`${ten}: ${e.message}`));
    await kiemDungYen(tab).catch(ghiLoi(ten));
    await tab.close();
  }
}
// Bấm bật, tắt ngay trong khối trò chơi: khối vẽ lại theo dữ liệu mới.
const tabGame = await trinhDuyet.newPage();
tabGame.on('pageerror', (e) => loiTrang.push(`bật, tắt trò chơi: ${e.message}`));
await ghiCaiDat(env, 'tc_thu', 'game_bat', '0');
await moTrang(tabGame, 'hieu-suat');
await (async () => {
  await tabGame.locator('.gm-tat .gm-cong-tac').click({ timeout: 5000 });
  await tabGame.locator('.gm-khung canvas').waitFor({ timeout: 5000 });
  await tabGame.locator('.gm-cai-dat .gm-cong-tac').first().click({ timeout: 5000 });
  await tabGame.locator('.gm-tat').waitFor({ timeout: 5000 });
})().catch(ghiLoi('bật, tắt trò chơi'));
await tabGame.close();
// Rời trang lúc trò chơi đang nạp: cảnh dựng trong trang đang ẩn (khung cỡ 0) không được sinh lỗi, quay lại thì vẽ đúng cỡ.
const tabRoi = await trinhDuyet.newPage();
tabRoi.on('pageerror', (e) => loiTrang.push(`rời trang lúc trò chơi đang nạp: ${e.message}`));
await ghiCaiDat(env, 'tc_thu', 'game_bat', '1');
let traGame;
const choRoi = new Promise((k) => { traGame = k; });
await tabRoi.route('**/api/game', async (r) => { await choRoi; await r.continue(); });
await (async () => {
  await tabRoi.goto(`${goc}/#hieu-suat`);
  await tabRoi.locator('[data-trang="hieu-suat"] .hs').waitFor({ timeout: 5000 });
  await tabRoi.evaluate(() => { location.hash = 'viec'; });
  await tabRoi.locator('[data-trang="hieu-suat"]').waitFor({ state: 'hidden', timeout: 5000 });
  traGame();
  await tabRoi.locator('[data-trang="hieu-suat"] .gm-canvas').waitFor({ state: 'attached', timeout: 5000 });
  await tabRoi.waitForTimeout(400); // vài khung hình cho vòng vẽ chạy
  await tabRoi.evaluate(() => { location.hash = 'hieu-suat'; });
  const canhVuaKhung = () => tabRoi.waitForFunction(() => {
    const k = document.querySelector('[data-trang="hieu-suat"] .gm-khung');
    const c = k?.querySelector('.gm-canvas');
    return c && k.clientWidth > 0 && Math.abs(c.width - k.clientWidth * Math.min(2, devicePixelRatio)) <= 2 && c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((x) => x);
  }, null, { timeout: 5000 });
  await canhVuaKhung();
  await tabRoi.setViewportSize({ width: 390, height: 844 });
  await tabRoi.waitForFunction(() => document.querySelector('[data-trang="hieu-suat"] .gm-khung').clientWidth < 390, null, { timeout: 5000 });
  await canhVuaKhung();
})().catch(ghiLoi('rời trang lúc trò chơi đang nạp'));
await tabRoi.close();
await ghiCaiDat(env, 'tc_thu', 'game_bat', '0');
// API trò chơi quá chậm hoặc lỗi thì phần còn lại của trang vẫn hiện; có dữ liệu thì khối hiện, không gọi lại lần hai.
const tabCham = await trinhDuyet.newPage();
let traLoi;
let soGoi = 0;
const duocTra = new Promise((k) => { traLoi = k; });
await tabCham.route('**/api/game', async (r) => { soGoi++; await duocTra; await r.continue(); });
await (async () => {
  await tabCham.goto(`${goc}/#hieu-suat`);
  await tabCham.locator('.hs-dau').waitFor({ timeout: 8000 });
  traLoi();
  await tabCham.locator('.gm-tat').waitFor({ timeout: 5000 });
  if (soGoi !== 1) throw new Error(`gọi /api/game ${soGoi} lần`);
})().catch(ghiLoi('trang Hiệu suất khi API trò chơi chậm'));
await tabCham.close();
const tabLoi = await trinhDuyet.newPage();
tabLoi.on('pageerror', (e) => loiTrang.push(`API trò chơi lỗi: ${e.message}`));
await tabLoi.route('**/api/game', (r) => r.fulfill({ status: 500, contentType: 'application/json', body: '{"loi":"Trò chơi đang bận"}' }));
await moTrang(tabLoi, 'hieu-suat');
await (async () => {
  await tabLoi.locator('.hs-game').getByText('Trò chơi đang bận').waitFor({ timeout: 5000 });
  await tabLoi.locator('.hs-dau').waitFor({ timeout: 5000 });
})().catch(ghiLoi('trang Hiệu suất khi API trò chơi lỗi'));
await tabLoi.close();
await ghiCaiDat(env, 'tc_thu', 'game_bat', '0');

// Bấm "Của tôi": việc phải hiện trong cột việc, mục hết dòng thì ẩn. Làm sau cùng vì các lượt trên dùng chung dữ liệu.
const tabNut = await trinhDuyet.newPage();
await moTrang(tabNut, 'viec');
await (async () => {
  await (await moNguoiKhac(tabNut)).click();
  await tabNut.locator('.cot-viec-wrap').getByText('Gửi bảng kê kho sách', { exact: true }).waitFor({ timeout: 5000 });
  await tabNut.locator('.muc-nguoi-khac details').waitFor({ state: 'detached', timeout: 5000 });
})().catch(ghiLoi('nút Của tôi'));

// Nút nhật thực: hình, aria-checked và chủ đề luôn khớp nhau; mở lại trang thì giữ lựa chọn và không tự trượt lúc hiện ra.
for (const may_ of ['light', 'dark']) {
  const ctx = await trinhDuyet.newContext({ colorScheme: may_ });
  const tab = await ctx.newPage();
  await tab.addInitScript(() => { window.truot = 0; document.addEventListener('transitionrun', (e) => { if (e.target.matches?.('.nut-nhat-thuc .nt-trang') && e.propertyName === 'left') window.truot++; }, true); });
  await (async () => {
    const khop = async (toi, luc) => {
      const d = await tab.evaluate(() => {
        const nut = document.getElementById('nut-tema');
        const giua = (l) => { const r = nut.querySelector(l).getBoundingClientRect(); return r.left + r.width / 2; };
        return { mau: getComputedStyle(document.documentElement).colorScheme, che: Math.abs(giua('.nt-trang') - giua('.nt-troi')) < 1, aria: nut.getAttribute('aria-checked') === 'true', nen: getComputedStyle(document.body).backgroundColor === 'rgb(0, 0, 0)', truot: window.truot };
      });
      if (d.che !== toi || d.aria !== toi || d.nen !== toi || (luc !== 'lúc mở' && d.mau !== (toi ? 'dark' : 'light'))) throw new Error(`${luc}: ${JSON.stringify(d)}`);
      return d.truot;
    };
    await moTrang(tab, 'viec');
    if (await khop(may_ === 'dark', 'lúc mở')) throw new Error('nút tự trượt lúc trang vừa mở');
    await tab.getByRole('switch', { name: 'Chế độ tối' }).click();
    await tab.waitForTimeout(900);
    if (!await khop(may_ !== 'dark', 'sau khi bấm')) throw new Error('bấm mà nút không trượt');
    await moTrang(tab, 'viec');
    if (await khop(may_ !== 'dark', 'mở lại')) throw new Error('nút tự trượt lúc mở lại');
    // Vùng chạm cao 44px ở cả hai cỡ, điện thoại dùng cỡ 24px để tiêu đề không rớt dòng, bàn phím thấy viền tiêu điểm.
    for (const [rong, cao] of [[1280, 32], [390, 24]]) {
      await tab.setViewportSize({ width: rong, height: 844 });
      const nut = tab.locator('#nut-tema');
      const o = await nut.boundingBox();
      const cham = await nut.evaluate((n) => { const r = n.getBoundingClientRect(); return [-21, 21].every((d) => document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2 + d) === n); });
      if (Math.round(o.height) !== cao || !cham) throw new Error(`${rong}px: cao ${o.height}, vùng chạm 44px ${cham}`);
    }
    await tab.keyboard.press('Tab');
    await tab.locator('#nut-tema').focus();
    const vien = await tab.locator('#nut-tema').evaluate((n) => getComputedStyle(n).outlineStyle);
    if (vien !== 'solid') throw new Error(`không có viền tiêu điểm (${vien})`);
  })().catch(ghiLoi(`nút nhật thực, máy để ${may_}`));
  await ctx.close();
}

await trinhDuyet.close();
may.close();
if (loiTrang.length) {
  console.log(`\nLỗi JavaScript trên trang (${loiTrang.length}):`);
  for (const l of [...new Set(loiTrang)]) console.log(`  ${l}`);
}
if (loiApi.size) console.log(`\nAPI thử trả lỗi (chỉ nhắc): ${[...loiApi].join('; ')}`);
console.log(soLoi ? `\n${soLoi} lỗi trợ năng mức nghiêm trọng.` : '\nKhông có lỗi trợ năng mức nghiêm trọng (WCAG 2.2 A, AA).');
if (chuaDung.length) console.log(`\nTrang chưa dựng xong sau ${CHO_TOI_DA / 1000} giây, chưa kiểm được: ${chuaDung.join('; ')}`);
process.exit(soLoi || loiTrang.length || chuaDung.length ? 1 : 0);
