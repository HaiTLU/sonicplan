import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dungCsdl, d1 } from './csdl-thu.js';
import { ghiHanhDong, docHanhDong } from '../src/nhat-ky-hanh-dong.js';
import { phanTichThoiQuen, loiDanTuThoiQuen, ghiTinHieuImLang, rutKinhNghiem, doHieuQuaLoiDan } from '../src/rut-kinh-nghiem.js';
import { themUngVienTuMau, docGoiYLoiDan } from '../src/loi-dan-tuan.js';
import { kiemUngVien, doanChuDe } from '../src/rao-chan-hoc.js';
import { apDungNutViec } from '../src/telegram.js';
import { suaViec } from '../src/api/viec.js';
import { xuLyDashboard } from '../src/api/dashboard.js';
import { tinhChatLuongTachViec } from '../src/danh-gia-tach-viec.js';
import { trangThaiHoc } from '../src/hoc-hang-ngay.js';
import { docViecDaSua } from '../src/viec.js';

const hd = (loai, nguon = 'zalo') => ({ loai, boi_canh: { nguon_viec: nguon } });
const lap = (loai, n, nguon) => Array.from({ length: n }, () => hd(loai, nguon));

test('đủ mẫu và đủ tỷ lệ thì ra thói quen', () => {
  const r = phanTichThoiQuen([...lap('nut_doi_mai', 6), ...lap('nut_xong', 2)]);
  assert.equal(r.length, 1);
  assert.equal(r[0].ma, 'hay_doi');
  assert.equal(r[0].nguon, 'zalo');
});
test('nguồn lịch có nhãn tiếng Việt có dấu', () => {
  const r = phanTichThoiQuen(lap('nut_xong', 5, 'lich'));
  assert.equal(r[0].nhan, 'Việc Lịch thường được làm xong, giữ cách tách hiện tại');
});
test('nguồn lịch có câu lời dặn riêng', () => {
  assert.match(loiDanTuThoiQuen({ ma: 'hay_bo', nguon: 'lich' }), /^Việc tạo từ sự kiện lịch hay bị bỏ: chỉ tạo việc khi nội dung có/);
  assert.match(loiDanTuThoiQuen({ ma: 'hay_bo', nguon: 'zalo' }), /^Việc tạo từ tin Zalo hay bị bỏ: chỉ tạo việc khi tin có/);
});
test('thiếu mẫu thì không kết luận', () => {
  assert.deepEqual(phanTichThoiQuen(lap('nut_bo', 4)), []);
});
test('đủ mẫu nhưng tỷ lệ thấp thì không kết luận', () => {
  assert.deepEqual(phanTichThoiQuen([...lap('nut_bo', 5), ...lap('nut_xong', 6)]).filter((x) => x.ma === 'hay_bo'), []);
});
test('hai nguồn tách riêng', () => {
  const r = phanTichThoiQuen([...lap('web_huy', 5, 'gmail'), ...lap('nut_xong', 5, 'zalo')]);
  assert.deepEqual(r.map((x) => `${x.ma}:${x.nguon}`).sort(), ['hay_bo:gmail', 'on_dinh:zalo']);
});
test('mọi câu lời dặn sinh ra đều qua rào chắn và có chủ đề cho phép', () => {
  for (const ma of ['hay_doi', 'hay_bo', 'im_lang']) for (const nguon of ['zalo', 'gmail', 'lich']) {
    const dong = loiDanTuThoiQuen({ ma, nguon });
    assert.ok(doanChuDe(dong), dong);
    assert.equal(kiemUngVien({ noi_dung: dong, do_tin: 0.3 }, { nguongTin: 0.3 }).ok, true, dong);
  }
  assert.equal(loiDanTuThoiQuen({ ma: 'hay_bo', nguon: 'tay' }), null);
  assert.equal(loiDanTuThoiQuen({ ma: 'on_dinh', nguon: 'zalo' }), null);
});

async function dung() {
  const db = dungCsdl();
  db.exec("INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('tc1', 'Thử', '2026-01-01T00:00:00Z')");
  return { env: { CSDL: d1(db) }, db };
}
const themViecThu = (db, id, nguon, taoLuc) => db.prepare("INSERT INTO viec (id, to_chuc_id, tieu_de, trang_thai, nguon, han_ngay, tao_luc, cap_nhat_luc) VALUES (?, 'tc1', 'Việc thử', 'mo', ?, '2026-11-10', ?, ?)").run(id, nguon, taoLuc, taoLuc);

test('nút Telegram dời mai ghi nhật ký kèm hạn trước và sau, không ghi tiêu đề', async () => {
  const { env, db } = await dung();
  themViecThu(db, 1, 'zalo', '2026-11-01T00:00:00Z');
  await apDungNutViec(env, 'tc1', { viec_id: 1, hanh_dong: 'mai' }, '2026-11-08T03:00:00Z');
  const r = await docHanhDong(env, 'tc1', '2026');
  assert.equal(r.length, 1);
  assert.equal(r[0].loai, 'nut_doi_mai');
  assert.equal(r[0].nguon, 'telegram');
  assert.equal(r[0].truoc, '2026-11-10');
  assert.equal(r[0].boi_canh.nguon_viec, 'zalo');
  assert.ok(!JSON.stringify(r[0]).includes('Việc thử'));
});
test('ghi lỗi không làm hỏng thao tác chính', async () => {
  assert.equal(await ghiHanhDong({ CSDL: { prepare: () => { throw new Error('hỏng'); } } }, 'tc1', { nguon: 'web', loai: 'x', boiCanh: null }), false);
});
test('im lặng: chỉ tính việc AI tạo sau mốc bắt đầu, đủ 7 ngày, chưa ai đụng, và không ghi lặp', async () => {
  const { env, db } = await dung();
  const bay = '2026-11-20T00:00:00Z';
  await ghiTinHieuImLang(env, 'tc1', '2026-11-01T00:00:00Z'); // đặt mốc bắt đầu
  themViecThu(db, 1, 'zalo', '2026-10-25T00:00:00Z'); // trước mốc: bỏ
  themViecThu(db, 2, 'zalo', '2026-11-05T00:00:00.000Z'); // đủ điều kiện (tao_luc có mili giây như toISOString thật)
  themViecThu(db, 6, 'zalo', '2026-11-05T00:00:00.000Z'); // có sự kiện sửa tên sau khi tạo: bỏ
  themViecThu(db, 3, 'tay', '2026-11-05T00:00:00Z'); // tự nhập: bỏ
  themViecThu(db, 4, 'zalo', '2026-11-18T00:00:00Z'); // quá mới: bỏ
  themViecThu(db, 5, 'gmail', '2026-11-05T00:00:00Z'); // đã có hành động: bỏ
  await ghiHanhDong(env, 'tc1', { nguon: 'web', loai: 'web_xong', viecId: 5 });
  // Việc AI tạo thật luôn có sự kiện 'tao' (và có thể 'nghi_trung') ghi sau tao_luc vài ms: không được coi là có người đụng tới.
  db.prepare("INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, noi_dung, luc) VALUES ('tc1', 2, 'tao', 'x', '2026-11-05T00:00:00.050Z')").run();
  db.prepare("INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, noi_dung, luc) VALUES ('tc1', 6, 'tao', 'x', '2026-11-05T00:00:00.050Z')").run();
  db.prepare("INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, noi_dung, luc) VALUES ('tc1', 6, 'sua_ten', 'x', '2026-11-06T00:00:00.000Z')").run();
  db.prepare("INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, noi_dung, luc) VALUES ('tc1', 2, 'nghi_trung', 'x', '2026-11-05T00:00:00.060Z')").run();
  // Cuộc hẹn đã diễn ra thì người dùng không cần bấm gì: không phải việc bị bỏ mặc.
  themViecThu(db, 7, 'zalo', '2026-11-05T00:00:00.000Z');
  db.exec("UPDATE viec SET tieu_de = 'Họp nhóm', han_ngay = '2026-11-06', gio_hen = '09:00' WHERE id = 7");
  assert.equal(await ghiTinHieuImLang(env, 'tc1', bay), 1);
  assert.deepEqual(db.prepare("SELECT viec_id FROM nhat_ky_hanh_dong WHERE loai = 'im_lang'").all().map((r) => r.viec_id), [2]);
  assert.equal(await ghiTinHieuImLang(env, 'tc1', bay), 0);
});
test('mới mở ra xem thì chưa phải đã chọn gì: không xóa dấu im lặng, không tính vào số hành động; bấm Dừng, trả lời ô hỏi thì có', async () => {
  const { env, db } = await dung();
  await ghiTinHieuImLang(env, 'tc1', '2026-11-01T00:00:00Z');
  for (const id of [1, 2, 3]) themViecThu(db, id, 'zalo', '2026-11-05T00:00:00.000Z');
  for (const [id, loai] of [[1, 'web_mo_viec'], [2, 'web_dung'], [3, 'hoi_tra_loi']]) await ghiHanhDong(env, 'tc1', { nguon: 'web', loai, viecId: id, luc: '2026-11-10T00:00:00.000Z' });
  const rut = await rutKinhNghiem(env, 'tc1', '2026-11-20T00:00:00Z');
  assert.deepEqual([rut.so_im_lang, rut.so_hanh_dong], [1, 3], 'ba hành động: Dừng, trả lời, và một dòng im lặng của việc 1');
  assert.deepEqual(db.prepare("SELECT viec_id FROM nhat_ky_hanh_dong WHERE loai = 'im_lang'").all().map((r) => r.viec_id), [1]);
});
test('rút kinh nghiệm: ra thói quen, đề xuất vào danh sách chờ duyệt, chạy lại không trùng', async () => {
  const { env, db } = await dung();
  for (let i = 0; i < 6; i++) await ghiHanhDong(env, 'tc1', { nguon: 'telegram', loai: 'nut_bo', boiCanh: { nguon_viec: 'zalo' } });
  const rut = await rutKinhNghiem(env, 'tc1', '2026-11-08T16:00:00Z');
  assert.equal(rut.thoi_quen[0].ma, 'hay_bo');
  assert.equal(rut.loi_dan.length, 1);
  const them = await themUngVienTuMau(env, 'tc1', rut.loi_dan, '2026-11-08T16:00:00Z');
  assert.equal(them.length, 1);
  assert.equal((await docGoiYLoiDan(env, 'tc1')).ds.length, 1);
  assert.equal((await themUngVienTuMau(env, 'tc1', rut.loi_dan, '2026-11-08T16:00:00Z')).length, 0);
  assert.ok(db);
});
test('thói quen đếm số việc khác nhau: một việc dời nhiều lần không thành thói quen', () => {
  const dời = (viec, id) => ({ id, loai: 'nut_doi_mai', viec_id: viec, boi_canh: { nguon_viec: 'zalo' } });
  assert.equal(phanTichThoiQuen([1, 2, 3, 4, 5].map((i) => dời(1, i))).length, 0);
  const ra = phanTichThoiQuen([1, 2, 3, 4, 5].map((i) => dời(i, i)).concat([dời(1, 9)]));
  assert.equal(ra[0].so_lan, 5);
  assert.equal(ra[0].tong, 5);
  // Việc dời rồi xong: chỉ tính kết cục cuối (xong).
  const cuoi = phanTichThoiQuen([{ id: 1, loai: 'nut_doi_mai', viec_id: 1, boi_canh: { nguon_viec: 'zalo' } }, { id: 2, loai: 'nut_xong', viec_id: 1, boi_canh: { nguon_viec: 'zalo' } }], { mauToiThieu: 1 });
  assert.deepEqual(cuoi.map((x) => x.ma), ['on_dinh']);
});
test('ứng viên chứa bí mật bị rào chắn chặn', async () => {
  const { env } = await dung();
  assert.deepEqual(await themUngVienTuMau(env, 'tc1', ['Việc tạo từ tin Zalo có mật khẩu wifi thì ghi vào hạn việc.']), []);
});

// Claude dọn dữ liệu theo lệnh người dùng (gộp việc trùng, trả hạn thật, chuyển dự án) đi qua cùng đường sửa việc như người dùng tự sửa.
// Nếu không phân biệt, máy sẽ kết luận "việc Zalo hay bị bỏ" và học sai cách tách việc.
test('lần dọn dữ liệu (lý do mở đầu "[Sửa dữ liệu]") không vào lịch sử học; cùng thao tác với lý do thường thì có', async () => {
  const dem = async (lyDo) => {
    const { env, db } = await dung();
    db.exec("INSERT INTO du_an (id, to_chuc_id, ten, tao_luc) VALUES (1, 'tc1', 'Dự án A', 'x')");
    const luc = (gio) => new Date(Date.now() - gio * 3600000).toISOString();
    for (let i = 1; i <= 12; i++) {
      themViecThu(db, i, 'zalo', luc(5));
      const r = await suaViec(env, 'tc1', i, i <= 6 ? { trang_thai: 'huy', ly_do: lyDo } : { tieu_de: `Tên mới ${i}`, han_ngay: '2030-01-02', du_an_id: 1, nhom: 'anh_tu_lam', ly_do: lyDo });
      assert.equal(r.status, 200);
    }
    db.prepare("INSERT INTO cai_dat (to_chuc_id, khoa, gia_tri) VALUES ('tc1', 'goi_y_loi_dan', ?)").run(JSON.stringify({ da_quyet: [{ noi_dung: 'A', quyet: 'duyet', luc: luc(1) }] }));
    const url = new URL('https://x/api/dashboard/memory');
    const bang = await (await xuLyDashboard(new Request(url), env, { nguoi_dung: { id: 1 }, to_chuc: { id: 'tc1', vai_tro: 'thanh_vien' } }, url)).json();
    const chatLuong = await tinhChatLuongTachViec(env, 'tc1', { tu: luc(24), den: luc(0) });
    return {
      viec_da_sua: (await docViecDaSua(env, 'tc1', 50)).length,
      ty_le_sua: (await trangThaiHoc(env, 'tc1')).gan.da_sua,
      thoi_quen: (await rutKinhNghiem(env, 'tc1')).thoi_quen.map((t) => t.ma),
      hieu_qua: (await doHieuQuaLoiDan(env, 'tc1'))[0].truoc.da_sua,
      chat_luong: chatLuong.chi_so.slice(0, 4).map((c) => c.tu_so),
      bang_dieu_khien: bang.bai_hoc.length,
      so_viec: chatLuong.so_viec_ai,
    };
  };
  assert.deepEqual(await dem('[Sửa dữ liệu] Trùng việc khác'), { viec_da_sua: 0, ty_le_sua: 0, thoi_quen: [], hieu_qua: 0, chat_luong: [0, 0, 0, 0], bang_dieu_khien: 0, so_viec: 12 });
  assert.deepEqual(await dem('Tôi không làm việc này'), { viec_da_sua: 30, ty_le_sua: 12, thoi_quen: ['hay_doi', 'hay_bo'], hieu_qua: 12, chat_luong: [6, 6, 6, 6], bang_dieu_khien: 30, so_viec: 12 });
});

test('lần dọn dữ liệu có chữ nhạy cảm trong lý do: chữ bị chặn, nhãn vẫn giữ nên vẫn không vào lịch sử học', async () => {
  const { env, db } = await dung();
  themViecThu(db, 1, 'zalo', new Date().toISOString());
  assert.equal((await suaViec(env, 'tc1', 1, { trang_thai: 'huy', ly_do: '[Sửa dữ liệu] Trùng việc gửi số tài khoản cho phòng Tài chính' })).status, 200);
  for (const bang of ['viec_su_kien', 'nhat_ky_hanh_dong']) {
    const ghi = db.prepare(`SELECT ly_do FROM ${bang} WHERE viec_id = 1 AND ly_do IS NOT NULL`).all().map((r) => r.ly_do);
    assert.deepEqual(ghi, ['[Sửa dữ liệu] [đã chặn]'], bang);
  }
  assert.doesNotMatch(JSON.stringify(db.prepare('SELECT * FROM viec_su_kien').all()), /tài khoản/);
  assert.equal((await docViecDaSua(env, 'tc1', 50)).length, 0);
  // Lý do thường có chữ nhạy cảm vẫn bị chặn trọn như cũ.
  themViecThu(db, 2, 'zalo', new Date().toISOString());
  await suaViec(env, 'tc1', 2, { trang_thai: 'huy', ly_do: 'gửi số tài khoản rồi' });
  assert.equal(db.prepare('SELECT ly_do FROM viec_su_kien WHERE viec_id = 2').get().ly_do, '[đã chặn]');
});

test('lần dọn dữ liệu không xóa dấu "không ai đụng tới" và không đè lên lần người dùng tự hủy', async () => {
  const { env, db } = await dung();
  db.exec("INSERT INTO du_an (id, to_chuc_id, ten, tao_luc) VALUES (1, 'tc1', 'Dự án A', 'x')");
  const truoc = (n) => new Date(Date.now() - n * 86400000).toISOString();
  await ghiTinHieuImLang(env, 'tc1', truoc(20)); // đặt mốc bắt đầu
  for (const id of [1, 2, 3]) themViecThu(db, id, 'zalo', truoc(9));
  assert.equal((await suaViec(env, 'tc1', 1, { du_an_id: 1, ly_do: '[Sửa dữ liệu] Xếp đúng dự án' })).status, 200);
  assert.equal((await suaViec(env, 'tc1', 2, { du_an_id: 1 })).status, 200); // người dùng tự xếp: có người đụng tới
  assert.equal(await ghiTinHieuImLang(env, 'tc1'), 2);
  assert.deepEqual(db.prepare("SELECT viec_id FROM nhat_ky_hanh_dong WHERE loai = 'im_lang' ORDER BY viec_id").all().map((r) => r.viec_id), [1, 3]);

  await suaViec(env, 'tc1', 3, { trang_thai: 'huy' }); // người dùng tự hủy, không ghi lý do
  await suaViec(env, 'tc1', 3, { trang_thai: 'huy', ly_do: '[Sửa dữ liệu] Trùng việc khác' });
  assert.equal(db.prepare("SELECT ly_do FROM viec_su_kien WHERE viec_id = 3 AND loai = 'huy'").get().ly_do, null);
  assert.equal((await docViecDaSua(env, 'tc1', 50)).filter((d) => d.startsWith('- Hủy việc')).length, 1);
});

test('chỉ số "Đúng dự án" không tăng nhờ lần dọn dữ liệu', async () => {
  const { env, db } = await dung();
  db.exec("INSERT INTO du_an (id, to_chuc_id, ten, tao_luc) VALUES (1, 'tc1', 'Dự án A', 'x'), (2, 'tc1', 'Dự án B', 'x')");
  const luc = new Date(Date.now() - 3600000).toISOString();
  const chiSo = async (ma = 'dung_du_an') => { const c = (await tinhChatLuongTachViec(env, 'tc1', { tu: '2020-01-01', den: '9999' })).chi_so.find((x) => x.ma === ma); return [c.tu_so, c.mau_so]; };
  for (let i = 1; i <= 10; i++) { themViecThu(db, i, 'zalo', luc); db.prepare('UPDATE viec SET du_an_id = 1 WHERE id = ?').run(i); }
  for (let i = 11; i <= 20; i++) themViecThu(db, i, 'zalo', luc); // AI để trống dự án
  for (const i of [1, 2, 3]) await suaViec(env, 'tc1', i, { du_an_id: 2 }); // người dùng sửa
  assert.deepEqual(await chiSo(), [3, 10]);
  for (let i = 11; i <= 20; i++) await suaViec(env, 'tc1', i, { du_an_id: 2, ly_do: '[Sửa dữ liệu] Xếp dự án' });
  assert.deepEqual(await chiSo(), [3, 10], 'việc AI để trống, Claude xếp giúp thì không nói gì về AI');
  await suaViec(env, 'tc1', 4, { du_an_id: 2, ly_do: '[Sửa dữ liệu] Xếp lại dự án' });
  assert.deepEqual(await chiSo(), [3, 9], 'việc AI đã xếp mà Claude chuyển giúp: bỏ khỏi cả hai phía');
  await suaViec(env, 'tc1', 1, { du_an_id: 1, ly_do: '[Sửa dữ liệu] Xếp lại dự án' });
  assert.deepEqual(await chiSo(), [3, 9], 'người dùng đã sửa thì vẫn tính là AI sai');
  for (const i of [18, 19, 20]) await suaViec(env, 'tc1', i, { trang_thai: 'huy', ly_do: '[Sửa dữ liệu] Trùng việc khác' });
  const dungViec = (await tinhChatLuongTachViec(env, 'tc1', { tu: '2020-01-01', den: '9999' })).chi_so.find((x) => x.ma === 'dung_viec');
  assert.deepEqual([dungViec.tu_so, dungViec.mau_so], [0, 17], 'việc trùng do Claude gộp cũng không tính');
  // Hai chỉ số còn lại tính cùng cách: người dùng sửa thì tính là AI sai, Claude sửa giúp thì bỏ khỏi cả hai phía.
  for (let i = 1; i <= 20; i++) db.prepare("UPDATE viec SET han_ngay = '2030-01-01', han_goc = '2030-01-01', nhom = 'claude_chuan_bi' WHERE id = ?").run(i);
  assert.deepEqual([await chiSo('dung_nguoi'), await chiSo('dung_han')], [[0, 20], [0, 20]]);
  await suaViec(env, 'tc1', 5, { nhom: 'anh_tu_lam', han_ngay: '2030-01-05' });
  for (const i of [6, 7]) await suaViec(env, 'tc1', i, { nhom: 'anh_tu_lam', han_ngay: '2030-01-05', ly_do: '[Sửa dữ liệu] Trả hạn thật' });
  assert.deepEqual([await chiSo('dung_nguoi'), await chiSo('dung_han')], [[1, 18], [1, 18]]);
});

test('lần dọn dữ liệu ghi lý do vào lịch sử ở mọi loại sửa, kể cả đóng, mở lại và giao; nhãn gõ kiểu nào cũng nhận', async () => {
  const { env, db } = await dung();
  const luc = new Date(Date.now() - 3600000).toISOString();
  for (let i = 1; i <= 2; i++) themViecThu(db, i, 'zalo', luc);
  const lyDo = '[Sửa dữ liệu] Đã làm xong';
  for (const than of [{ trang_thai: 'xong' }, { trang_thai: 'mo' }, { giao_cho: 'Lan' }, { giao_cho: null }]) assert.equal((await suaViec(env, 'tc1', 1, { ...than, ly_do: lyDo })).status, 200);
  assert.deepEqual(db.prepare("SELECT loai, ly_do FROM viec_su_kien WHERE viec_id = 1 AND loai <> 'tao' ORDER BY id").all().map((r) => [r.loai, r.ly_do]), [['xong', lyDo], ['mo_lai', lyDo], ['giao', lyDo], ['giao', lyDo]]);
  // Chữ có dấu rời và chữ hoa thường khác nhau: vẫn là lần dọn dữ liệu, không vào bài học.
  assert.equal((await suaViec(env, 'tc1', 2, { trang_thai: 'huy', ly_do: '[SỬA dữ liệu] Trùng việc #1'.normalize('NFD') })).status, 200);
  assert.equal((await docViecDaSua(env, 'tc1', 50)).length, 0);
});

test('đo hiệu quả lời dặn: giảm, không giảm, chưa đủ ngày hoặc thiếu mẫu', async () => {
  const { env, db } = await dung();
  const them = (id, taoLuc, sua) => {
    themViecThu(db, id, 'zalo', taoLuc);
    if (sua) db.prepare("INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, noi_dung, luc) VALUES ('tc1', ?, 'sua_ten', 'x', ?)").run(id, taoLuc);
  };
  // Duyệt lúc 2026-10-01: 6 việc trước (4 sửa), 6 việc sau (1 sửa) thì giảm.
  for (let i = 1; i <= 6; i++) them(i, `2026-09-${17 + i}T01:00:00Z`, i <= 4);
  for (let i = 7; i <= 12; i++) them(i, `2026-10-${String(i - 5).padStart(2, '0')}T01:00:00Z`, i === 7);
  // Duyệt lúc 2026-10-20: chưa đủ 21 ngày tại 2026-11-01.
  const guiY = { ds: [], da_quyet: [
    { noi_dung: 'A', quyet: 'duyet', luc: '2026-10-01T00:00:00Z' },
    { noi_dung: 'B', quyet: 'bo', luc: '2026-10-01T00:00:00Z' },
    { noi_dung: 'C', quyet: 'duyet', luc: '2026-10-20T00:00:00Z' },
  ] };
  db.prepare("INSERT INTO cai_dat (to_chuc_id, khoa, gia_tri) VALUES ('tc1', 'goi_y_loi_dan', ?)").run(JSON.stringify(guiY));
  // Mới 15 ngày sau lúc duyệt: việc tạo ở ngày 13-14 chưa đủ 7 ngày để biết có bị sửa, nên chưa được kết luận.
  const som = await doHieuQuaLoiDan(env, 'tc1', '2026-10-16T00:00:00Z');
  assert.equal(som.find((x) => x.noi_dung === 'A').ket_luan, 'chua_du');
  let r = await doHieuQuaLoiDan(env, 'tc1', '2026-11-01T00:00:00Z');
  assert.deepEqual(r.map((x) => `${x.noi_dung}:${x.ket_luan}`), ['A:giam', 'C:chua_du']);
  // Thêm việc sau duyệt bị sửa nhiều thì thành không giảm.
  for (let i = 13; i <= 22; i++) them(i, `2026-10-${String(8 + (i % 6)).padStart(2, '0')}T01:00:00Z`, true);
  r = await doHieuQuaLoiDan(env, 'tc1', '2026-11-01T00:00:00Z');
  assert.equal(r[0].ket_luan, 'khong_giam');
  assert.equal(r[0].goi_y_go, true);
});

test('đặt hạn lần đầu cho việc chưa có hạn không phải dời hạn, nhưng vẫn là một việc người dùng giữ lại', () => {
  const dat = (n, truoc) => Array.from({ length: n }, () => ({ ...hd('nut_dat_han'), truoc }));
  assert.deepEqual(phanTichThoiQuen(dat(6, null)), []);
  assert.deepEqual(phanTichThoiQuen(dat(6, '2026-12-20')).map((x) => x.ma), ['hay_doi']);
  assert.deepEqual(phanTichThoiQuen([...dat(6, null), ...lap('nut_bo', 5)]), [], '5 trên 11 việc bị bỏ, chưa tới một nửa');
});

test('dời hạn tính theo lần đổi thật của từng việc: bấm đúp một nút thì không phải dời, xóa hạn rồi đặt hạn khác thì vẫn là dời', () => {
  const sauViec = (...cap) => phanTichThoiQuen(Array.from({ length: 6 }, (_, i) => cap.map(([truoc, sau], j) => ({ ...hd('nut_dat_han'), id: i * 10 + j, viec_id: i + 1, truoc, sau }))).flat()).map((x) => x.ma);
  assert.deepEqual(sauViec([null, '2026-12-28'], ['2026-12-28', '2026-12-28']), []);
  assert.deepEqual(sauViec(['2026-12-20', null], [null, '2026-12-28']), ['hay_doi']);
  assert.deepEqual(sauViec([null, '2026-12-28'], ['2026-12-28', '2026-12-30']), ['hay_doi']);
});

test('chỉ số "Đúng hạn" bỏ khỏi cả hai phía việc mà người dùng đặt hạn lần đầu, trên web hay bằng nút Telegram', async () => {
  const { env, db } = await dung();
  const luc = new Date(Date.now() - 3600000).toISOString();
  for (let i = 1; i <= 10; i++) themViecThu(db, i, 'zalo', luc);
  db.exec('UPDATE viec SET han_ngay = NULL, han_goc = NULL WHERE id > 5');
  const chiSo = async () => { const c = (await tinhChatLuongTachViec(env, 'tc1', { tu: '2020-01-01', den: '9999' })).chi_so.find((x) => x.ma === 'dung_han'); return [c.tu_so, c.mau_so]; };
  assert.deepEqual(await chiSo(), [0, 5]);
  await suaViec(env, 'tc1', 6, { han_ngay: '2030-01-05' });
  await apDungNutViec(env, 'tc1', { viec_id: 7, hanh_dong: 'nmai' });
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM viec WHERE han_goc IS NOT NULL').get().n, 7);
  assert.deepEqual(await chiSo(), [0, 5]);
  await suaViec(env, 'tc1', 6, { han_ngay: '2030-01-09' });
  assert.deepEqual(await chiSo(), [0, 5], 'sửa tiếp hạn do chính mình đặt cũng không nói gì về AI');
  await suaViec(env, 'tc1', 1, { han_ngay: '2030-01-05' });
  assert.deepEqual(await chiSo(), [1, 5], 'sửa hạn AI đã đọc thì vẫn tính là AI sai');
});
