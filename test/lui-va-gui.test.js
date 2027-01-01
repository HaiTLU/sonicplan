// Nút lùi khi hộp đang mở và nút gửi bị bấm hai lần (rà ngày 01/01/2027: lùi thì trang sau đổi mục mà ngăn vẫn che; bấm đúp Lưu tạo hai việc).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { khoaGui } from '../public/khoa-gui.js';
import { batLuiDong, luiThiDong } from '../public/lui-dong-hop.js';

const cho = () => new Promise((r) => setTimeout(r, 5));

// Lịch sử giả theo cách trình duyệt làm: lùi chạy sau, đổi địa chỉ thì phát popstate với state rỗng.
const ls = { muc: [{ trang: 'viec', state: null }], o: 0 };
let nghe;
const phat = () => nghe({ state: ls.muc[ls.o].state });
globalThis.addEventListener = (ten, f) => { if (ten === 'popstate') nghe = f; };
globalThis.history = {
  get state() { return ls.muc[ls.o].state; },
  pushState(state) { ls.muc.splice(++ls.o, Infinity, { trang: ls.muc[ls.o - 1].trang, state }); },
  replaceState(state) { ls.muc[ls.o].state = state; },
  go(n) { setTimeout(() => { if (ls.muc[ls.o + n]) { ls.o += n; phat(); } }); },
  back() { this.go(-1); },
};
// Bấm liên kết trùng địa chỉ đang đứng: trình duyệt thay mục cũ, không thêm mục.
const sangTrang = (trang) => {
  const moi = { trang, state: null };
  if (trang === o()) ls.muc[ls.o] = moi;
  else ls.muc.splice(++ls.o, Infinity, moi);
  phat();
};
globalThis.location = { get href() { return o(); } };
const o = () => ls.muc[ls.o].trang;
class Hop extends EventTarget {
  open = false;
  showModal() { this.open = true; }
  close() { if (this.open) { this.open = false; setTimeout(() => this.dispatchEvent(new Event('close'))); } }
}
batLuiDong();
const moHop = () => { const h = new Hop(); h.showModal(); luiThiDong(h); return h; };
const lui = async () => { history.back(); await cho(); };
const tien = async () => { history.go(1); await cho(); };
sangTrang('ngoai');
sangTrang('viec');

test('lùi khi hộp đang mở: đóng hộp, trang đứng yên; lùi lần nữa mới rời trang', async () => {
  const h = moHop();
  await lui();
  assert.equal(h.open, false);
  assert.equal(o(), 'viec');
  await lui();
  assert.equal(o(), 'ngoai');
  sangTrang('viec');
});

test('đóng hộp bằng nút: lần lùi kế tiếp rời trang ngay, không có lần bấm thừa', async () => {
  const h = moHop();
  h.close();
  await cho();
  await lui();
  assert.equal(o(), 'ngoai');
  sangTrang('viec');
});

test('hai hộp chồng nhau: mỗi lần lùi đóng một hộp, hộp trên đóng trước', async () => {
  const a = moHop();
  const b = moHop();
  await lui();
  assert.deepEqual([a.open, b.open, o()], [true, false, 'viec']);
  await lui();
  assert.deepEqual([a.open, o()], [false, 'viec']);
});

test('bảng lệnh đóng rồi mở ngay hộp khác hoặc sang trang khác: một lần lùi là về đúng chỗ', async () => {
  const bang = moHop();
  bang.close();
  const ngan = moHop();
  await cho();
  await lui();
  assert.deepEqual([ngan.open, o()], [false, 'viec']);
  const bang2 = moHop();
  bang2.close();
  sangTrang('zalo');
  await cho();
  assert.equal(o(), 'zalo');
  await lui();
  assert.deepEqual([o(), history.state.hop], ['viec', undefined]);
  // Người phản biện bắt được: mục của bảng lệnh còn nằm giữa, bấm Tiến bị đẩy lùi mãi.
  await tien();
  assert.equal(o(), 'zalo');
  await lui();
});

test('lùi đóng hộp rồi bấm Tiến: không còn gì phía trước nên đứng yên, lần lùi sau vẫn rời trang ngay', async () => {
  moHop();
  await lui();
  await tien();
  assert.deepEqual([o(), history.state.hop], ['viec', undefined]);
  await lui();
  assert.equal(o(), 'ngoai');
  sangTrang('viec');
});

test('sang trang khác từ bảng lệnh, lùi, bấm lại mục đang đứng rồi Tiến: tới đúng trang, không kẹt', async () => {
  moHop().close();
  sangTrang('zalo');
  await cho();
  await lui();
  sangTrang('viec');
  await tien();
  assert.equal(o(), 'zalo');
  await lui();
  await lui();
  assert.equal(o(), 'ngoai');
  sangTrang('viec');
});

test('lùi đóng hộp, tải lại, Tiến rồi Lùi: lần lùi nào cũng rời trang', async () => {
  moHop();
  await lui();
  batLuiDong();
  await tien();
  await cho();
  await lui();
  assert.equal(o(), 'ngoai');
  sangTrang('viec');
});

test('tải lại trang lúc hộp đang mở: bỏ mục của hộp, lần lùi kế tiếp rời trang ngay', async () => {
  history.pushState({ hop: 1, viTri: history.state.viTri + 1, cuoi: history.state.viTri + 1 });
  batLuiDong();
  await cho();
  assert.deepEqual([o(), history.state.hop], ['viec', undefined]);
  await lui();
  assert.equal(o(), 'ngoai');
  sangTrang('viec');
});

test('bấm liên kết sang trang khác ngay trong hộp: hộp đóng theo', async () => {
  const h = moHop();
  sangTrang('du-an');
  await cho();
  assert.deepEqual([h.open, o()], [false, 'du-an']);
});

test('nút gửi: bấm lần hai khi máy chủ chưa trả lời thì không gửi; gửi hỏng thì bấm lại được', async () => {
  const nut = { disabled: false };
  const form = { querySelector: () => nut };
  let lan = 0;
  let xong;
  const gui = () => khoaGui(form, () => { lan += 1; return new Promise((r, h) => { xong = { r, h }; }); });
  const dau = gui();
  await gui();
  assert.deepEqual([lan, nut.disabled], [1, true]);
  xong.h(new Error('mất mạng'));
  await assert.rejects(dau);
  assert.equal(nut.disabled, false);
});

test('mã giao diện: mọi hộp đều có luiThiDong, mọi biểu mẫu tạo việc, dự án, ghi nhớ đều khóa nút', () => {
  const tep = (d) => readdirSync(d, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? tep(join(d, x.name)) : x.name.endsWith('.js') ? [join(d, x.name)] : []));
  for (const t of tep('public').filter((x) => !x.endsWith('lui-dong-hop.js'))) {
    const ma = readFileSync(t, 'utf8');
    assert.equal((ma.match(/luiThiDong\(/g) || []).length, (ma.match(/\.showModal\(\)/g) || []).length, t);
    assert.doesNotMatch(ma, /history\.replaceState/, `${t}: dùng suaDiaChi để không mất số thứ tự của mục lịch sử`);
    assert.doesNotMatch(ma, /'cancel', ?\(\) ?=> ?\w+\.remove\(\)/, `${t}: gỡ hộp ở cancel thì close không phát, mục lịch sử còn lại`);
    for (const m of ma.matchAll(/addEventListener\('submit'[\s\S]{0,1400}?api\('\/api\/(viec|du-an|ghi-nho)', \{ method: 'POST'/g)) assert.match(m[0], /khoaGui\(/, `${t}: /api/${m[1]}`);
  }
  assert.match(readFileSync('public/app.js', 'utf8'), /^\s*batLuiDong\(\);/m);
  assert.doesNotMatch(readFileSync('public/index.html', 'utf8'), /id="tieu-de-trang"[^>]*>\s*Tổng quan/);
});
