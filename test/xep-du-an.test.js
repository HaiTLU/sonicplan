// Xếp dự án cho việc mới (PM quyết 26/12/2026): tên nêu trong tin, rồi dự án người dùng đã xếp cho cuộc trò chuyện, cuối cùng mới tới AI.
// Dự án đã ngừng giữ nguyên việc cũ nhưng không nhận việc mới. Chạy: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { d1, dungCsdl } from './csdl-thu.js';
import { chonDuAn, docDuAn, dsDuAnKemSo, suaDuAn, taoDuAn } from '../src/du-an.js';
import { duyetDeXuat, gomDauVao, luuDeXuat } from '../src/de-xuat-tro-ly.js';
import { apDungTraLoi } from '../src/hoi-y-kien.js';
import { suaViec } from '../src/api/viec.js';
import { duAnCuaCuoc, tachViecChoToChuc } from '../src/viec.js';

const DA = [
  { id: 1, ten: 'Khảo sát bạn đọc 2031', tu_khoa: ['khaosat', 'reader survey'] },
  { id: 2, ten: 'Kho sách mới', tu_khoa: ['minh long'] },
  { id: 3, ten: 'Cá nhân', tu_khoa: [] },
  { id: 4, ten: 'LOP-K2', tu_khoa: [] },
];

test('chọn dự án: tên nêu trong tin thắng cuộc trò chuyện, cuộc trò chuyện thắng tên AI đưa', () => {
  assert.deepEqual(chonDuAn(DA, 'Kho sách mới', 'Gửi bảng khảo sát bạn đọc 2031 cho chị Hoa', 2), { id: 1, cach: 'ten' });
  assert.deepEqual(chonDuAn(DA, 'Kho sách mới', 'Nhóm Reader Survey: xem giúp', 2), { id: 1, cach: 'ten' });
  assert.deepEqual(chonDuAn(DA, 'Khảo sát bạn đọc 2031', 'Gửi lại bản đã ký', 2), { id: 2, cach: 'cuoc' });
  assert.deepEqual(chonDuAn(DA, 'kho sach moi', 'Gửi lại bản đã ký'), { id: 2, cach: 'ai' });
  assert.deepEqual(chonDuAn(DA, 'Dự án tự bịa', 'Gửi lại bản đã ký'), { id: null, cach: null });
});

test('chọn dự án: tin nhắc hai dự án thì tên không quyết được, đi tiếp sang cuộc trò chuyện rồi AI', () => {
  const tin = 'So báo giá Minh Long với bản khaosat';
  assert.deepEqual(chonDuAn(DA, 'Cá nhân', tin, 4), { id: 4, cach: 'cuoc' });
  assert.deepEqual(chonDuAn(DA, 'Cá nhân', tin), { id: 3, cach: 'ai' });
});

test('chọn dự án: dự án đã ngừng không nhận việc theo cách nào; nó và một dự án đang dùng cùng được nhắc tên thì lấy dự án đang dùng', () => {
  const ngung = DA.map((d) => (d.id === 2 ? { ...d, ngung_luc: '2026-01-01' } : d));
  assert.equal(chonDuAn(ngung, 'Kho sách mới', 'Gửi báo giá Minh Long', 2).id, null);
  assert.deepEqual(chonDuAn(ngung, null, 'So báo giá Minh Long với bản khaosat'), { id: 1, cach: 'ten' });
});

test('chọn dự án: từ khóa phải khớp nguyên cụm, không đoán theo từng tiếng', () => {
  assert.equal(chonDuAn(DA, null, 'Bác Long gửi bản vẽ').id, null);
  assert.equal(chonDuAn(DA, null, 'Khảo sát sinh viên năm nhất').id, null);
  assert.equal(chonDuAn(DA, null, 'Tìm nguồn khaosatvien').id, null);
});

// "Cá nhân" có trong "giấy tờ cá nhân", "thuế thu nhập cá nhân": tên ngắn toàn chữ thường gặp thì phải thêm từ khóa mới khớp theo tin.
test('chọn dự án: tên ngắn toàn chữ thường gặp chỉ khớp qua từ khóa hoặc tên AI đưa; tên có chữ viết tắt, số thì khớp', () => {
  assert.equal(chonDuAn(DA, null, 'Nộp tờ khai thuế thu nhập cá nhân').id, null);
  assert.deepEqual(chonDuAn(DA, 'cá nhân', 'Nộp tờ khai thuế'), { id: 3, cach: 'ai' });
  assert.deepEqual(chonDuAn(DA, null, 'Nhóm LOP_K2_TV gửi slide'), { id: 4, cach: 'ten' });
  assert.deepEqual(chonDuAn([{ id: 9, ten: 'Riêng', tu_khoa: '["tập gym"]' }], null, 'Đi tập gym'), { id: 9, cach: 'ten' });
});

test('chọn dự án: mặc định của cuộc trò chuyện trỏ vào dự án không còn trong danh sách thì bỏ qua', () => {
  assert.deepEqual(chonDuAn(DA, 'Kho sách mới', 'Gửi lại bản đã ký', 77), { id: 2, cach: 'ai' });
});

const NGAY = 86400000;
const luc = (n = 0) => new Date(Date.now() - n * NGAY).toISOString();

function moiTruong(ai = null) {
  const db = dungCsdl();
  db.exec("INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('t', 'T', 'x'), ('k', 'K', 'x')");
  db.exec("INSERT INTO du_an (id, to_chuc_id, ten, tu_khoa, tao_luc) VALUES (1, 't', 'Khảo sát bạn đọc 2031', '[\"khaosat\"]', 'x'), (2, 't', 'Kho sách mới', '[]', 'x'), (3, 'k', 'Của nơi khác', '[]', 'x')");
  const env = { CSDL: d1(db), ...(ai ? { AI: { run: async (_m, { messages }) => { env.loiNhac = messages.map((x) => x.content).join('\n'); return { response: JSON.stringify({ viec: ai, phan_van: [], ghi_nho: [] }) }; } } } : {}) };
  let so = 0;
  const tin = ({ tc = 't', cuoc = 'nguoi:hoa', nhom = null, nguoi = 'Cô Hoa', noi = 'Nhờ anh gửi lại bản đã ký', nguon = 'zalo', da_tach = 1 } = {}) => Number(db.prepare(
    `INSERT INTO tin_nhan (to_chuc_id, nguon, ma_goc, nguoi_gui, nhom, noi_dung, thoi_diem, tao_luc, ma_hoi_thoai, da_tach) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(tc, nguon, `m${++so}`, nguoi, nhom, noi, luc(), luc(), nguon === 'zalo' ? cuoc : null, da_tach).lastInsertRowid);
  const viec = (o = {}) => {
    const { tc = 't', ten = `Việc giả ${++so}`, duAn = null, truoc = 1, trangThai = 'mo', ...t } = o;
    return Number(db.prepare(`INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, du_an_id, tin_nhan_id, nguon, tao_luc, cap_nhat_luc) VALUES (?, ?, ?, ?, ?, 'zalo', ?, ?)`)
      .run(tc, ten, trangThai, duAn, tin({ tc, ...t }), luc(truoc), luc(truoc)).lastInsertRowid);
  };
  return { db, env, tin, viec, macDinh: (khoa = 'nguoi:hoa', tc = 't') => duAnCuaCuoc(env, tc, khoa) };
}

test('cuộc trò chuyện: người dùng xếp một việc vào dự án thì việc sau của cùng cuộc theo dự án đó', async () => {
  const m = moiTruong();
  const a = m.viec();
  m.viec();
  assert.equal(await m.macDinh(), null, 'chưa ai xếp');
  await suaViec(m.env, 't', a, { du_an_id: 2 });
  assert.equal(await m.macDinh(), 2);
  assert.equal(await m.macDinh('nguoi:khac'), null);
  assert.equal(await m.macDinh('nguoi:hoa', 'k'), null, 'không lẫn tổ chức');
  assert.equal(await m.macDinh(null), null, 'tin nhắn thẳng bot không có cuộc trò chuyện');
});

test('cuộc trò chuyện: đã xếp vào hai dự án khác nhau, hoặc đã gỡ khỏi dự án, thì không nhớ', async () => {
  const m = moiTruong();
  const a = m.viec();
  const b = m.viec();
  await suaViec(m.env, 't', a, { du_an_id: 2 });
  await suaViec(m.env, 't', b, { du_an_id: 1 });
  assert.equal(await m.macDinh(), null, 'hai dự án');
  await suaViec(m.env, 't', b, { du_an_id: 2 });
  assert.equal(await m.macDinh(), 2, 'sửa lại cho cùng một dự án thì nhớ');
  await suaViec(m.env, 't', a, { du_an_id: null });
  assert.equal(await m.macDinh(), null, 'người dùng vừa gỡ một việc khỏi dự án');
});

test('cuộc trò chuyện: lần xếp vào dự án nay đã ngừng không chặn lần xếp vào dự án đang dùng', async () => {
  const m = moiTruong();
  await suaViec(m.env, 't', m.viec({ trangThai: 'xong' }), { du_an_id: 1 });
  await suaViec(m.env, 't', m.viec(), { du_an_id: 2 });
  assert.equal(await m.macDinh(), null);
  await suaDuAn(m.env, 't', 1, { ngung: true });
  assert.equal(await m.macDinh(), 2);
});

test('cuộc trò chuyện: chỉ xét việc 90 ngày gần đây', async () => {
  const m = moiTruong();
  const cu = m.viec({ truoc: 91 });
  await suaViec(m.env, 't', cu, { du_an_id: 1 });
  assert.equal(await m.macDinh(), null);
  const moi = m.viec({ truoc: 89 });
  await suaViec(m.env, 't', moi, { du_an_id: 2 });
  assert.equal(await m.macDinh(), 2, 'lần xếp ở việc quá 90 ngày không tính là mâu thuẫn');
});

test('cuộc trò chuyện: lần dọn dữ liệu chỉ tính khi mọi việc của cuộc cùng một dự án, kể cả việc đã đóng', async () => {
  const m = moiTruong();
  const a = m.viec();
  const b = m.viec({ trangThai: 'xong' });
  await suaViec(m.env, 't', a, { du_an_id: 1, ly_do: '[Sửa dữ liệu] xếp lại dự án' });
  assert.equal(await m.macDinh(), null, 'còn một việc đã xong chưa có dự án');
  await suaViec(m.env, 't', b, { du_an_id: 1, ly_do: '[Sửa dữ liệu] xếp lại dự án' });
  assert.equal(await m.macDinh(), 1);
  // Người dùng tự xếp thì lời người dùng thắng lần dọn dữ liệu.
  await suaViec(m.env, 't', b, { du_an_id: 2 });
  assert.equal(await m.macDinh(), 2);
});

test('cuộc trò chuyện: thư nhớ theo người gửi', async () => {
  const m = moiTruong();
  const a = m.viec({ nguon: 'gmail', nguoi: '"Cô Hoa" <hoa@vidu.vn>' });
  await suaViec(m.env, 't', a, { du_an_id: 2 });
  assert.equal(await m.macDinh('gmail~"Cô Hoa" <hoa@vidu.vn>'), 2);
});

test('duyệt đề xuất xếp dự án và trả lời ô hỏi dự án cũng là một lần người dùng xếp', async () => {
  const m = moiTruong();
  const a = m.viec();
  const dx = await luuDeXuat(m.env, 't', { loai: 'xep_du_an', tieu_de: 'Xếp', ly_do: '', du_lieu: { viec_id: a, du_an_id: 2, du_an: 'Kho sách mới', viec: 'x' }, khoa: `xep_du_an:${a}` }, luc());
  assert.equal((await duyetDeXuat(m.env, 't', dx.id, { qua: 'telegram' })).ok, true);
  assert.equal(m.db.prepare("SELECT noi_dung FROM viec_su_kien WHERE viec_id = ? AND loai = 'doi_du_an'").get(a).noi_dung, 'Chuyển vào dự án Kho sách mới');
  assert.equal(await m.macDinh(), 2);
});

test('tách việc: dự án của cuộc trò chuyện thắng tên AI đưa; tin nêu tên dự án thắng cả hai', async () => {
  const m = moiTruong([{ tieu_de: 'Gửi lại bản đã ký cho cô Hoa', nhom: 3, tin_so: 1, du_an: 'Khảo sát bạn đọc 2031' }]);
  await suaViec(m.env, 't', m.viec(), { du_an_id: 2 });
  m.tin({ da_tach: 0 });
  await tachViecChoToChuc(m.env, 't');
  const duAn = (ten) => m.db.prepare('SELECT du_an_id FROM viec WHERE tieu_de = ?').get(ten).du_an_id;
  assert.equal(duAn('Gửi lại bản đã ký cho cô Hoa'), 2);
  m.env.AI.run = async () => ({ response: JSON.stringify({ viec: [{ tieu_de: 'Chốt danh sách phỏng vấn', nhom: 3, tin_so: 1, du_an: 'Kho sách mới' }] }) });
  m.tin({ da_tach: 0, noi: 'Bên khaosat nhờ anh chốt danh sách phỏng vấn' });
  await tachViecChoToChuc(m.env, 't');
  assert.equal(duAn('Chốt danh sách phỏng vấn'), 1);
});

test('ngừng dự án: việc cũ giữ nguyên, không đưa cho AI, không nhận việc mới, nhận lại được', async () => {
  const m = moiTruong([{ tieu_de: 'Gửi lại bản đã ký cho cô Hoa', nhom: 3, tin_so: 1, du_an: 'Kho sách mới' }]);
  const cu = m.viec();
  await suaViec(m.env, 't', cu, { du_an_id: 2 });
  assert.deepEqual(await suaDuAn(m.env, 't', 2, { ngung: true }), {});
  const da = () => m.db.prepare('SELECT ngung_luc FROM du_an WHERE id = 2').get().ngung_luc;
  assert.ok(da());
  m.db.exec("UPDATE du_an SET ngung_luc = '2026-01-01T00:00:00.000Z' WHERE id = 2");
  await suaDuAn(m.env, 't', 2, { ngung: true });
  assert.equal(da(), '2026-01-01T00:00:00.000Z', 'ngừng lần hai giữ mốc cũ');
  assert.equal(m.db.prepare('SELECT du_an_id FROM viec WHERE id = ?').get(cu).du_an_id, 2, 'việc cũ vẫn thuộc dự án');
  assert.equal((await dsDuAnKemSo(m.env, 't')).find((d) => d.id === 2).dang_mo, 1, 'vẫn đếm và hiện ở trang Dự án');
  assert.deepEqual((await docDuAn(m.env, 't')).map((d) => [d.id, Boolean(d.ngung_luc)]), [[1, false], [2, true]]);

  m.tin({ da_tach: 0 });
  await tachViecChoToChuc(m.env, 't');
  assert.doesNotMatch(m.env.loiNhac, /Kho sách mới/);
  assert.match(m.env.loiNhac, /Khảo sát bạn đọc 2031/);
  assert.equal(m.db.prepare("SELECT du_an_id FROM viec WHERE tieu_de = 'Gửi lại bản đã ký cho cô Hoa'").get().du_an_id, null);
  assert.deepEqual((await gomDauVao(m.env, 't', luc(), luc(1))).du_an.map((d) => d.ten), ['Khảo sát bạn đọc 2031'], 'trợ lý không đề xuất xếp vào');

  assert.deepEqual(await suaDuAn(m.env, 't', 2, { ngung: false }), {});
  assert.equal(da(), null);
});

test('ngừng dự án: đề xuất cũ còn chờ trỏ vào dự án đã ngừng thì không duyệt được; ô hỏi không nhận tên đã ngừng', async () => {
  const m = moiTruong();
  const a = m.viec();
  const dx = await luuDeXuat(m.env, 't', { loai: 'xep_du_an', tieu_de: 'Xếp', ly_do: '', du_lieu: { viec_id: a, du_an_id: 2, du_an: 'Kho sách mới', viec: 'x' }, khoa: `xep_du_an:${a}` }, luc());
  await suaDuAn(m.env, 't', 2, { ngung: true });
  assert.match((await duyetDeXuat(m.env, 't', dx.id)).loi, /ngừng/);
  const hoi = Number(m.db.prepare(`INSERT INTO cau_hoi_ai (to_chuc_id, viec_id, loai, cau_hoi, lua_chon, trang_thai, tao_luc) VALUES ('t', ?, 'du_an', 'Thuộc dự án nào?', '["Kho sách mới"]', 'cho', ?)`).run(a, luc()).lastInsertRowid);
  await apDungTraLoi(m.env, 't', hoi, { chi_so: 0 });
  assert.equal(m.db.prepare('SELECT du_an_id FROM viec WHERE id = ?').get(a).du_an_id, null);
});

test('dự án mới tạo thì đang nhận việc', async () => {
  const m = moiTruong();
  const r = await taoDuAn(m.env, 't', { ten: 'Dự án vừa mở' });
  assert.equal((await docDuAn(m.env, 't')).find((d) => d.id === r.id).ngung_luc, null);
});
