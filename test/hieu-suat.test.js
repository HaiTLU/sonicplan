import test from 'node:test';
import assert from 'node:assert/strict';
import { chamViecToChuc, docKetQuaCham, heSoHoc, layHieuSuat, mucTai, phutThuc, tinhHieuSuat } from '../src/hieu-suat.js';
import { d1, dungCsdl } from './csdl-thu.js';
import { suaViec } from '../src/api/viec.js';
import { xuLyGame } from '../src/game.js';
import { apDungNutViec } from '../src/telegram.js';

// Giờ UTC; 03:00Z = 10:00 giờ Việt Nam.
const v = (id, o) => ({ id, tieu_de: `Việc ${id}`, trang_thai: 'mo', tao_luc: '2026-10-10T01:00:00Z', ...o });

test('hiệu suất: đếm xong theo ngày, trung bình, đúng hạn theo hạn gốc', () => {
  const ds = [
    v(1, { trang_thai: 'xong', xong_luc: '2026-10-12T03:00:00Z', han_goc: '2026-10-12', han_ngay: '2026-10-12', do_nang: 'vua', phut_uoc: 40, nguon: 'zalo' }),
    v(2, { trang_thai: 'xong', xong_luc: '2026-10-12T04:00:00Z', han_goc: '2026-10-11', han_ngay: '2026-10-12', do_nang: 'nhe', phut_uoc: 10, nguon: 'gmail' }),
    v(3, { trang_thai: 'xong', xong_luc: '2026-10-11T03:30:00Z', du_an_id: 5 }),
    v(4, { han_ngay: '2026-10-12', han_goc: '2026-10-10', do_nang: 'rat_nang', phut_uoc: 400 }),
    v(5, { do_nang: 'nang', phut_uoc: 120, du_an_id: 5 }),
  ];
  const hs = tinhHieuSuat(ds, '2026-10-12', [{ id: 5, ten: 'AI Lab' }], '2026-10-12T05:00:00Z');
  assert.equal(hs.so_ngay_du_lieu, 3);
  assert.equal(hs.xong.hom_nay, 2);
  assert.equal(hs.xong.phut_hom_nay, 50);
  assert.equal(hs.xong.tb7.so, 1); // 3 việc / 3 ngày có dữ liệu
  assert.equal(hs.dung_han.co_han, 2);
  assert.equal(hs.dung_han.dung, 1);
  assert.equal(hs.dung_han.ty_le, 50);
  assert.equal(hs.dung_han.qua_han_mo, 1);
  assert.equal(hs.gio.gio_dinh, 10);
  assert.equal(hs.du_an.find((d) => d.khoa === 5).ten, 'AI Lab');
  assert.equal(hs.du_an.find((d) => d.khoa === 5).phut_mo, 120);
  // Ít hơn 5 việc xong: dùng sức làm mặc định 360 phút; việc hôm nay 400 phút là quá tải.
  assert.equal(hs.tai.suc_lam, 360);
  assert.equal(hs.tai.muc, 'qua_tai');
  assert.ok(hs.tai.canh_bao);
  assert.equal(hs.mo[0].id, 4);
});

test('quá tải: không cộng giờ của cuộc hẹn đã diễn ra, câu cảnh báo nói rõ gồm cả việc trễ', async () => {
  const db = dungCsdl();
  db.exec("INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('t', 'T', '2026-01-01')");
  const them = db.prepare("INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, han_ngay, gio_hen, do_nang, phut_uoc, tao_luc, cap_nhat_luc) VALUES ('t', ?, 'mo', ?, ?, 'vua', ?, '2026-10-01T00:00:00.000Z', 'x')");
  for (let i = 1; i <= 9; i++) them.run(`Họp với đơn vị ${i}`, `2026-10-0${i}`, '09:00', 60);
  them.run('Soạn đề cương', '2026-10-12', null, 45);
  const luc = '2026-10-12T05:00:00.000Z';
  const hs = await layHieuSuat({ CSDL: d1(db) }, 't', luc);
  const { tai } = hs;
  assert.deepEqual([tai.phut_tat_ca, hs.dung_han.qua_han_mo, hs.mo.map((v) => v.tieu_de), hs.du_an[0].mo], [45, 0, ['Soạn đề cương'], 1], 'mọi số của trang Hiệu suất đều bỏ cuộc hẹn đã diễn ra');
  assert.equal(tai.so_viec_hom_nay, 1);
  assert.equal(tai.canh_bao, null);
  them.run('Nộp hồ sơ thầu', '2026-10-08', null, 480);
  assert.match((await layHieuSuat({ CSDL: d1(db) }, 't', luc)).tai.canh_bao, /^Việc có hạn đến hôm nay cần khoảng 8\.8 giờ/);
});

test('mức tải và thời gian thực', () => {
  assert.equal(mucTai(0.5), 'on');
  assert.equal(mucTai(0.9), 'day');
  assert.equal(mucTai(1.3), 'qua_tai');
  assert.equal(mucTai(null), 'chua_ro');
  assert.equal(phutThuc({ bat_dau_luc: '2026-10-12T01:00:00Z', xong_luc: '2026-10-12T01:45:00Z' }), 45);
  assert.equal(phutThuc({ bat_dau_luc: '2026-10-10T01:00:00Z', xong_luc: '2026-10-12T01:45:00Z' }), null);
});

test('học từ thực tế: cần 3 việc đo được', () => {
  const lam = (thuc) => ({ do_nang: 'vua', phut_uoc: 40, bat_dau_luc: '2026-10-12T01:00:00Z', xong_luc: new Date(Date.parse('2026-10-12T01:00:00Z') + thuc * 60000).toISOString() });
  assert.deepEqual(heSoHoc([lam(60), lam(80)]), {});
  assert.equal(heSoHoc([lam(60), lam(80), lam(40)]).vua, 1.5);
  assert.equal(heSoHoc([lam(600), lam(600), lam(600)]).vua, 2);
});

test('đọc kết quả AI chấm: bỏ id lạ và độ nặng sai, giới hạn phút', () => {
  const kq = docKetQuaCham('{"viec":[{"id":1,"do_nang":"nang","phut":9999},{"id":2,"do_nang":"x","phut":5},{"id":9,"do_nang":"nhe","phut":5},{"id":3,"do_nang":"nhe","phut":1}]}', [1, 2, 3]);
  assert.deepEqual(kq, [{ id: 1, do_nang: 'nang', phut: 960, ly_do: null, chua_ro: false }, { id: 3, do_nang: 'nhe', phut: 5, ly_do: null, chua_ro: false }]);
});

test('chia nhỏ: đọc đề xuất AI và không đếm hai lần việc cha', async () => {
  const { docKetQuaChia } = await import('../src/hieu-suat.js');
  assert.deepEqual(docKetQuaChia('{"viec_con":[{"tieu_de":"  Soạn  dàn ý ","phut":1},{"tieu_de":"","phut":30},{"tieu_de":"Gửi","phut":9999}]}'), [{ tieu_de: 'Soạn dàn ý', phut: 5 }, { tieu_de: 'Gửi', phut: 480 }]);
  const ds = [
    v(1, { han_ngay: '2026-10-12', do_nang: 'rat_nang', phut_uoc: 300 }),
    v(2, { han_ngay: '2026-10-12', viec_cha_id: 1, phut_uoc: 60, do_nang: 'vua' }),
    v(3, { trang_thai: 'xong', xong_luc: '2026-10-12T03:00:00Z', viec_cha_id: 1, phut_uoc: 30, do_nang: 'vua' }),
  ];
  const hs = tinhHieuSuat(ds, '2026-10-12', [], '2026-10-12T05:00:00Z');
  assert.equal(hs.tai.phut_hom_nay, 60);
  assert.deepEqual(hs.mo.find((x) => x.id === 1).con, { tong: 2, xong: 1, phut_con_lai: 60 });
});

test('đọc kết quả chấm: chấp nhận khối ```json, id dạng chữ, độ nặng có dấu', () => {
  const tra = 'Đây là kết quả:\n```json\n{"viec":[{"id":"52","do_nang":"Rất nặng","phut":240},{"id":53,"do_nang":"vừa","phut_uoc":30}]}\n```';
  assert.deepEqual(docKetQuaCham(tra, [52, 53]), [{ id: 52, do_nang: 'rat_nang', phut: 240, ly_do: null, chua_ro: false }, { id: 53, do_nang: 'vua', phut: 30, ly_do: null, chua_ro: false }]);
  assert.deepEqual(docKetQuaCham({ response: { viec: [{ id: 1, do_nang: 'nhe', phut: 10, ly_do: null, chua_ro: false }] } }, [1]), [{ id: 1, do_nang: 'nhe', phut: 10, ly_do: null, chua_ro: false }]);
  assert.deepEqual(docKetQuaCham('[{"id":1,"do_nang":"nang","phut":90}]', [1]), [{ id: 1, do_nang: 'nang', phut: 90, ly_do: null, chua_ro: false }]);
  assert.deepEqual(docKetQuaCham('{"viec":[{"id":5,"do_nang":"nhe","phut":15,"ly_do":"Tiêu đề quá chung, chưa rõ cập nhật gì","chua_ro":true}]}', [5]), [{ id: 5, do_nang: 'nhe', phut: 15, ly_do: 'Tiêu đề quá chung, chưa rõ cập nhật gì', chua_ro: true }]);
});

// Câu trả lời 25 việc bị cắt giữa mục thứ 18 như khi hết max_tokens; lý do có cả ngoặc và dấu nháy.
const muc = (id) => ({ id, do_nang: 'vua', phut: 30, ly_do: `Soạn "tờ trình" {mục ${id}} rồi gửi [phòng] duyệt`, chua_ro: false });
const traBiCat = (khoa = 'ket_qua') => {
  const du = JSON.stringify({ [khoa]: Array.from({ length: 25 }, (_, i) => muc(i + 1)) });
  return du.slice(0, du.indexOf('{"id":18,') + 40);
};

test('đọc kết quả chấm: câu trả lời bị cắt giữa chừng vẫn giữ các mục đã đủ', () => {
  const ids = Array.from({ length: 25 }, (_, i) => i + 1);
  for (const tra of [traBiCat(), traBiCat('viec'), `\`\`\`json\n${traBiCat('kq')}`, { response: traBiCat() }, JSON.stringify(Array.from({ length: 25 }, (_, i) => muc(i + 1))).slice(0, -30)]) {
    const kq = docKetQuaCham(tra, ids);
    assert.ok(kq.length >= 17, String(tra?.response ?? tra).slice(0, 40));
    assert.deepEqual(kq[0], { ...muc(1), ly_do: 'Soạn "tờ trình" {mục 1} rồi gửi [phòng] duyệt' });
    assert.ok(kq.every((x, i) => x.id === i + 1 && x.do_nang === 'vua'));
  }
  assert.equal(docKetQuaCham(traBiCat(), ids).length, 17);
  // Cắt ngay trong mục đầu tiên: không có gì để giữ.
  assert.deepEqual(docKetQuaCham('{"ket_qua":[{"id":1,"do_nang":"vua","ly_do":"Soạn {', ids), []);
});

test('chấm việc: AI trả câu bị cắt thì vẫn lưu các việc đã chấm đủ, không báo lỗi cả lượt', async () => {
  const db = dungCsdl();
  db.exec("INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('tc1', 'T', '2026-01-01')");
  const them = db.prepare("INSERT INTO viec (id, to_chuc_id, tieu_de, trang_thai, tao_luc, cap_nhat_luc) VALUES (?, 'tc1', ?, 'mo', '2026-10-15T01:00:00Z', '2026-10-15T01:00:00Z')");
  for (let id = 1; id <= 25; id++) them.run(id, `Việc ${id}`);
  let hoi = 0;
  const env = { CSDL: d1(db), AI: { run: async () => { hoi++; return { response: traBiCat() }; } } };
  assert.deepEqual(await chamViecToChuc(env, 'tc1'), { so: 17 });
  assert.equal(hoi, 1);
  const da = db.prepare("SELECT id, do_nang, phut_uoc, do_nang_nguon FROM viec WHERE do_nang IS NOT NULL ORDER BY id").all();
  assert.deepEqual(da.map((x) => x.id), Array.from({ length: 17 }, (_, i) => i + 1));
  assert.ok(da.every((x) => x.do_nang === 'vua' && x.phut_uoc === 30 && x.do_nang_nguon === 'ai'));
  // Lượt sau chỉ còn 8 việc chưa chấm.
  let canCham = [];
  env.AI.run = async (_, { messages }) => { canCham = JSON.parse(messages.at(-1).content.split('Việc cần chấm:\n')[1]).map((x) => x.id); return { response: '{"viec":[]}' }; };
  await assert.rejects(chamViecToChuc(env, 'tc1'), /AI không trả kết quả chấm đọc được/);
  assert.deepEqual(canCham.sort((a, b) => a - b), [18, 19, 20, 21, 22, 23, 24, 25]);
});

test('trang Hiệu suất: việc đóng khi dọn dữ liệu không tính là việc xong; việc người dùng hay phiên Claude làm xong thì có', async () => {
  const db = dungCsdl();
  db.exec("INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('t', 'T', '2026-01-01')");
  const env = { CSDL: d1(db) };
  for (const ten of ['Tự bấm', 'Claude làm', 'Dọn dữ liệu', 'Dọn rồi tự bấm']) db.prepare("INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, tao_luc, cap_nhat_luc) VALUES ('t', ?, 'mo', '2026-10-01T00:00:00.000Z', 'x')").run(ten);
  const dong = (id, o = {}) => suaViec(env, 't', id, { trang_thai: 'xong', ...o });
  await dong(1);
  await dong(2, { ly_do: '[Claude làm xong] https://vi-du.vn' });
  await dong(3, { ly_do: '[Sửa dữ liệu] Đã xong từ tháng trước' });
  await dong(4, { ly_do: '[Sửa dữ liệu] Đã xong từ tháng trước' });
  await suaViec(env, 't', 4, { trang_thai: 'mo' });
  await dong(4);
  // Lịch sử của tổ chức khác, dù ghi trùng mã việc, không đổi được số của tổ chức này.
  db.exec("INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, ly_do, luc) VALUES ('t2', 1, 'xong', '[Sửa dữ liệu] x', 'x')");
  assert.equal((await layHieuSuat(env, 't')).xong.hom_nay, 3);
});

// Từ 12 đến 25/12/2026 lượt dọn 23h tự ghi xong việc đã dời nhiều lần. Các dòng đó còn trong lịch sử, nên vẫn phải nhận ra.
test('trang Hiệu suất: việc lượt dọn 23h từng tự ghi xong không tính là việc xong; sự kiện Lịch đã qua, cuộc hẹn máy tự đóng và việc người dùng bấm xong thì có', async () => {
  const db = dungCsdl();
  db.exec("INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('t', 'T', '2026-01-01')");
  const env = { CSDL: d1(db) };
  const luc = new Date().toISOString();
  const them = (ten, ...suKien) => {
    const id = Number(db.prepare("INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, xong_luc, tao_luc, cap_nhat_luc) VALUES ('t', ?, 'xong', ?, '2026-10-01T00:00:00.000Z', 'x')").run(ten, luc).lastInsertRowid);
    for (const [loai, noiDung] of suKien) db.prepare("INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, noi_dung, luc) VALUES ('t', ?, ?, ?, ?)").run(id, loai, noiDung, luc);
  };
  const dem = async () => (await layHieuSuat(env, 't')).xong.hom_nay;
  them('Gửi bảng kê', ['xong', 'Tự xong sau 3 lần dời: Gửi bảng kê']);
  them('Nộp hồ sơ', ['xong', 'Tự xong sau 12 lần dời: Nộp hồ sơ']);
  assert.equal(await dem(), 0, 'máy tự ghi xong');
  them('Họp giao ban', ['xong', 'Sự kiện Lịch đã qua: Họp giao ban']);
  them('Gặp đối tác', ['dong_hen', 'Cuộc hẹn đã qua: Gặp đối tác']);
  assert.equal(await dem(), 2, 'cuộc họp đã diễn ra');
  them('Trả sách', ['xong', 'Tự xong sau 3 lần dời: Trả sách'], ['mo_lai', 'Trả sách'], ['xong', 'Trả sách']);
  them('Xem lại câu "Tự xong sau 3 lần dời: Trả sách"', ['xong', 'Xem lại câu "Tự xong sau 3 lần dời: Trả sách"']);
  assert.equal(await dem(), 4, 'mở lại rồi tự bấm xong, hay tên việc có nhắc câu đó');
});

test('trang Hiệu suất: việc lượt dọn 23h từng tự ghi xong, sau đó có người xác nhận xong (nút trên tin cũ, trang cũ) thì tính vào ngày xác nhận', async () => {
  const db = dungCsdl();
  db.exec("INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('t', 'T', '2026-01-01')");
  const env = { CSDL: d1(db) };
  for (const ten of ['Gửi bảng kê', 'Nộp hồ sơ', 'Trả sách']) {
    const id = Number(db.prepare("INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, xong_luc, tao_luc, cap_nhat_luc) VALUES ('t', ?, 'xong', '2026-12-20T16:00:00.000Z', '2026-10-01T00:00:00.000Z', 'x')").run(ten).lastInsertRowid);
    db.prepare("INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, noi_dung, luc) VALUES ('t', ?, 'xong', ?, '2026-12-20T16:00:00.000Z')").run(id, `Tự xong sau 3 lần dời: ${ten}`);
  }
  assert.equal(await apDungNutViec(env, 't', { viec_id: 1, hanh_dong: 'xong' }), 'Đã đánh dấu xong.');
  assert.equal((await suaViec(env, 't', 2, { trang_thai: 'xong', ly_do: '[Claude làm xong] Đã nộp' })).status, 200);
  await suaViec(env, 't', 3, { ghi_chu: 'Chỉ sửa ghi chú' });
  const { xong, chuoi_30: ngay } = await layHieuSuat(env, 't');
  assert.deepEqual([xong.hom_nay, ngay.reduce((n, o) => n + o.so, 0)], [2, 2]);
});

// Trò chơi dựng lại mọi trận từ danh sách việc mỗi lần mở, nên bỏ bớt việc đã dọn khỏi đó thì dự án vừa dọn việc cuối cùng mất cả lần hạ Boss đã có.
test('trò chơi tính việc đóng khi dọn dữ liệu như khi bấm Xong: dọn việc cuối của dự án thì không mất điểm và lần hạ Boss đã có', async () => {
  for (const deSau of [true, false]) {
    const db = dungCsdl();
    db.exec("INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('t', 'T', '2026-01-01'); INSERT INTO du_an (id, to_chuc_id, ten, tao_luc) VALUES (1, 't', 'Thư viện', 'x')");
    const env = { CSDL: d1(db) };
    for (let i = 1; i <= 4; i++) db.prepare("INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, du_an_id, tao_luc, cap_nhat_luc) VALUES ('t', ?, 'mo', 1, '2026-10-01T00:00:00.000Z', 'x')").run(`Kệ sách ${i}`);
    const xem = async () => (await (await xuLyGame(new Request('https://x/api/game'), env, 't', '/api/game')).json()).nhan_vat;
    if (deSau) await suaViec(env, 't', 4, { de_sau: true });
    for (const id of [1, 2, 3]) await suaViec(env, 't', id, { trang_thai: 'xong' });
    db.exec("UPDATE viec SET xong_luc = '2026-10-05T03:00:00.000Z' WHERE trang_thai = 'xong'");
    // Việc số 3 là do lượt dọn 23h từng tự ghi xong: trò chơi vẫn tính.
    db.exec("UPDATE viec_su_kien SET noi_dung = 'Tự xong sau 3 lần dời: ' || noi_dung, luc = '2026-10-05T03:00:00.000Z' WHERE viec_id = 3 AND loai = 'xong'");
    const truoc = await xem();
    await suaViec(env, 't', 4, { trang_thai: 'xong', ly_do: '[Sửa dữ liệu] Đã xong từ tháng trước' });
    const sau = await xem();
    assert.deepEqual([truoc.so_boss, sau.so_boss], [deSau ? 1 : 0, 1]);
    assert.ok(sau.xp > truoc.xp && sau.cap >= truoc.cap);
  }
});

test('trang Hiệu suất: việc con đóng khi dọn dữ liệu vẫn là một phần đã xong của việc cha, chỉ không tính vào số việc xong hôm nay', async () => {
  const db = dungCsdl();
  db.exec("INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('t', 'T', '2026-01-01')");
  const env = { CSDL: d1(db) };
  for (const cha of [null, 1, 1, 1]) db.prepare("INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, viec_cha_id, tao_luc, cap_nhat_luc) VALUES ('t', 'Soạn hồ sơ', 'mo', ?, '2026-10-01T00:00:00.000Z', 'x')").run(cha);
  await suaViec(env, 't', 2, { trang_thai: 'xong' });
  await suaViec(env, 't', 3, { trang_thai: 'xong', ly_do: '[Sửa dữ liệu] Đã xong từ tháng trước' });
  const kq = await layHieuSuat(env, 't');
  const { tong, xong } = kq.mo.find((v) => v.id === 1).con;
  assert.deepEqual([tong, xong, kq.xong.hom_nay], [3, 2, 1]);
});
