// Rà soát luồng phân việc 14/10/2026, sửa 26/12/2026: 23h không đổi hạn việc nào, việc trùng nhận hạn mới,
// một tin báo việc mới, giao GitHub tự động tắt sẵn. Chạy: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { d1, dungCsdl } from './csdl-thu.js';
import { chayTacVu } from '../src/index.js';
import { CAC_TAC_VU, dongViecMoi } from '../src/tac-vu.js';
import { apDungNutViec } from '../src/telegram.js';
import { xuLyViec } from '../src/api/viec.js';
import { macDinhLuong } from '../src/luong.js';
import { doiHanKhiTrung, themViec, timTrung } from '../src/viec.js';

function moiTruong() {
  const db = dungCsdl();
  db.exec("INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('tc1', 'T', '2026-01-01')");
  return { db, env: { CSDL: d1(db) } };
}

const themDong = (db, han, gio = null) =>
  Number(db.prepare(`INSERT INTO viec (to_chuc_id, tieu_de, han_ngay, gio_hen, trang_thai, tao_luc, cap_nhat_luc, google_task_id, nhan_gg)
    VALUES ('tc1', 'Gửi báo giá cho đối tác IPSOS', ?, ?, 'mo', ?, ?, 'g1', 'x')`).run(han, gio, new Date().toISOString(), new Date().toISOString()).lastInsertRowid);

test('dọn cuối ngày: chạy hai đêm liền thì hạn, giờ, dấu đã nhắc và trạng thái đều giữ nguyên (PM dặn 26/12/2026)', async () => {
  const { db, env } = moiTruong();
  const homNay = themDong(db, '2026-10-14', '09:00');
  const tre = themDong(db, '2026-10-10');
  // Mỗi loại việc một dòng, lượt 23h không được đụng tới loại nào.
  for (const gan of ["buoi = 'sang'", "buoi = 'chieu'", "buoi = 'ca_ngay'", 'sao = 1', "giao_cho = 'Lan', hoi_lai_ngay = '2026-10-10', hoi_lai_nhac = '2026-10-11'", `viec_cha_id = ${homNay}, nguon = 'lich'`, 'nguon = NULL', "han_ngay = '2026-10-15'", 'han_ngay = NULL'])
    db.exec(`UPDATE viec SET ${gan} WHERE id = ${themDong(db, '2026-10-14')}`);
  db.prepare('UPDATE viec SET so_lan_doi = 5 WHERE id = ?').run(tre); // từng bị dời nhiều lần theo cách cũ: vẫn không được tự ghi xong
  db.prepare('UPDATE viec SET can_dong_bo = 0').run();
  db.prepare("INSERT INTO nhac_da_gui (viec_id, loai, luc) VALUES (?, 'dung', 'x')").run(homNay);
  const doc = () => db.prepare('SELECT * FROM viec ORDER BY id').all().map(({ uu_tien: _, ...r }) => r); // chỉ được nâng ưu tiên
  const truoc = doc();
  for (const ngay of ['14', '15']) {
    const kq = await CAC_TAC_VU['don-cuoi-ngay'](env, `2026-10-${ngay}T16:00:00.000Z`);
    assert.equal(kq.so_muc, 0);
    assert.doesNotMatch(kq.ghi_chu, /dời|đánh dấu xong/i);
  }
  assert.deepEqual(doc(), truoc);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM nhac_da_gui WHERE viec_id = ?').get(homNay).n, 1);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM viec_su_kien').get().n, 0);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM nhat_ky_hanh_dong').get().n, 0);
});

test('nút Dời mai trên Telegram: Google Tasks và Lịch dời theo', async () => {
  const { db, env } = moiTruong();
  const id = themDong(db, '2026-10-14');
  await apDungNutViec(env, 'tc1', { viec_id: id, hanh_dong: 'mai' }, '2026-10-14T03:00:00.000Z');
  assert.equal(db.prepare('SELECT can_dong_bo FROM viec WHERE id = ?').get(id).can_dong_bo, 1);
});

test('việc trùng: tin mới đổi hạn hoặc giờ thì cập nhật việc cũ, ngày quá khứ thì bỏ', () => {
  const cu = { han_ngay: '2026-10-15', gio_hen: '09:00' };
  assert.deepEqual(doiHanKhiTrung(cu, { han_ngay: '2026-10-17', gio_hen: null }, '2026-10-14'), { han_ngay: '2026-10-17', gio_hen: '09:00' });
  assert.deepEqual(doiHanKhiTrung(cu, { han_ngay: null, gio_hen: '15:00' }, '2026-10-14'), { han_ngay: '2026-10-15', gio_hen: '15:00' });
  assert.equal(doiHanKhiTrung(cu, { han_ngay: '2026-10-15', gio_hen: '09:00' }, '2026-10-14'), null);
  // Buổi: tin mới nêu "chiều" mà việc cũ chưa có giờ thì nhận buổi; việc cũ có giờ thì giờ thắng buổi.
  assert.deepEqual(doiHanKhiTrung({ han_ngay: '2026-10-15', gio_hen: null }, { han_ngay: '2026-10-15', gio_hen: null, buoi: 'chieu' }, '2026-10-14'), { han_ngay: '2026-10-15', gio_hen: null, buoi: 'chieu' });
  assert.equal(doiHanKhiTrung({ han_ngay: '2026-10-15', gio_hen: null, buoi: 'chieu' }, { han_ngay: '2026-10-15', gio_hen: null, buoi: 'chieu' }, '2026-10-14'), null);
  assert.equal(doiHanKhiTrung({ han_ngay: '2026-10-15', gio_hen: '09:00' }, { han_ngay: '2026-10-15', gio_hen: null, buoi: 'chieu' }, '2026-10-14'), null);
  assert.equal(doiHanKhiTrung(cu, { han_ngay: '2026-10-01', gio_hen: null }, '2026-10-14'), null);
  assert.equal(doiHanKhiTrung({ han_ngay: null, gio_hen: null }, { han_ngay: null, gio_hen: null }, '2026-10-14'), null);
});

test('việc trùng mà hạn cũ đã qua: tin mới hẹn ngày khác thì không mang giờ cũ sang, nếu không cuộc hẹn mới bị coi là đã qua giờ', () => {
  const cu = { han_ngay: '2026-10-12', gio_hen: '09:00' };
  assert.deepEqual(doiHanKhiTrung(cu, { han_ngay: '2026-10-20', gio_hen: null, buoi: 'chieu' }, '2026-10-20'), { han_ngay: '2026-10-20', gio_hen: null, buoi: 'chieu' });
  assert.deepEqual(doiHanKhiTrung(cu, { han_ngay: '2026-10-22', gio_hen: null }, '2026-10-20'), { han_ngay: '2026-10-22', gio_hen: null });
  assert.deepEqual(doiHanKhiTrung({ ...cu, gio_hen: null, buoi: 'sang' }, { han_ngay: '2026-10-22', gio_hen: null }, '2026-10-20'), { han_ngay: '2026-10-22', gio_hen: null });
  assert.equal(doiHanKhiTrung(cu, { han_ngay: null, gio_hen: null }, '2026-10-20'), null, 'tin không nói ngày thì giữ nguyên');
  // Hạn cũ chưa tới: dời sang ngày khác thì giữ giờ, trừ khi tin mới nói buổi.
  assert.deepEqual(doiHanKhiTrung(cu, { han_ngay: '2026-10-14', gio_hen: null, buoi: 'chieu' }, '2026-10-10'), { han_ngay: '2026-10-14', gio_hen: null, buoi: 'chieu' });
  assert.deepEqual(doiHanKhiTrung(cu, { han_ngay: '2026-10-14', gio_hen: null }, '2026-10-12'), { han_ngay: '2026-10-14', gio_hen: '09:00' }, 'hạn cũ là hôm nay thì vẫn là dời, giữ giờ');
});

test('themViec trùng có hạn mới: không tạo việc thứ hai, hạn việc cũ đổi và đồng bộ lại', async () => {
  const { db, env } = moiTruong();
  const id = themDong(db, '2099-01-01');
  const r = await themViec(env, 'tc1', { tieu_de: 'Gửi báo giá cho đối tác IPSOS', han_ngay: '2099-01-03' });
  assert.equal(r.trung, true);
  assert.equal(r.id, id);
  assert.equal(r.doi_han, true);
  const v = db.prepare('SELECT han_ngay, can_dong_bo FROM viec WHERE id = ?').get(id);
  assert.equal(v.han_ngay, '2099-01-03');
  assert.equal(v.can_dong_bo, 1);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM viec').get().n, 1);
});

test('buổi: việc mới lưu buổi; tin sau nêu buổi cho việc trùng thì cập nhật và báo đồng bộ lại', async () => {
  const { db, env } = moiTruong();
  const moi = await themViec(env, 'tc1', { tieu_de: 'Soạn tờ trình xin kinh phí', han_ngay: '2099-01-03', buoi: 'sang' });
  assert.equal(db.prepare('SELECT buoi FROM viec WHERE id = ?').get(moi.id).buoi, 'sang');
  // Có giờ cụ thể thì không lưu buổi.
  const coGio = await themViec(env, 'tc1', { tieu_de: 'Họp với nhà thầu thi công', han_ngay: '2099-01-03', gio_hen: '09:00', buoi: 'chieu' });
  assert.equal(db.prepare('SELECT buoi FROM viec WHERE id = ?').get(coGio.id).buoi, null);
  db.prepare('UPDATE viec SET can_dong_bo = 0 WHERE id = ?').run(moi.id);
  const r = await themViec(env, 'tc1', { tieu_de: 'Soạn tờ trình xin kinh phí', han_ngay: '2099-01-03', buoi: 'chieu' });
  assert.equal(r.id, moi.id);
  assert.equal(r.doi_han, true);
  const v = db.prepare('SELECT buoi, can_dong_bo FROM viec WHERE id = ?').get(moi.id);
  assert.deepEqual({ ...v }, { buoi: 'chieu', can_dong_bo: 1 });
});

test('buổi: API sửa việc kiểm giá trị, đặt giờ thì bỏ buổi và báo đồng bộ lại', async () => {
  const { kiemViec, suaViec } = await import('../src/api/viec.js');
  assert.equal(kiemViec({ buoi: 'toi' }, { batBuocTieuDe: false }).loi, 'Buổi không hợp lệ.');
  assert.equal(kiemViec({ buoi: 'chieu' }, { batBuocTieuDe: false }).viec.buoi, 'chieu');
  assert.equal(kiemViec({ buoi: '' }, { batBuocTieuDe: false }).viec.buoi, null);
  assert.equal(kiemViec({ gio_hen: '10:00', buoi: 'sang' }, { batBuocTieuDe: false }).viec.buoi, null);
  const { db, env } = moiTruong();
  const id = themDong(db, '2099-01-01');
  db.prepare('UPDATE viec SET can_dong_bo = 0 WHERE id = ?').run(id);
  await suaViec(env, 'tc1', id, { buoi: 'sang' });
  assert.deepEqual({ ...db.prepare('SELECT buoi, can_dong_bo FROM viec WHERE id = ?').get(id) }, { buoi: 'sang', can_dong_bo: 1 });
});

test('sửa hạn của việc máy đọc nhầm năm: hạn gốc trước ngày tạo việc thì lấy theo hạn mới; hạn gốc đúng thì giữ', async () => {
  const { suaViec } = await import('../src/api/viec.js');
  const thu = async (goc, moi) => {
    const { db, env } = moiTruong();
    const id = themDong(db, goc);
    db.prepare("UPDATE viec SET tao_luc = '2026-10-10T18:30:00.000Z' WHERE id = ?").run(id); // 01:30 ngày 11/10 giờ Việt Nam
    assert.equal((await suaViec(env, 'tc1', id, { ghi_chu: 'x', han_ngay: moi })).status, 200);
    return db.prepare('SELECT han_ngay, han_goc FROM viec WHERE id = ?').get(id);
  };
  assert.deepEqual({ ...(await thu('2026-01-08', '2027-01-08')) }, { han_ngay: '2027-01-08', han_goc: '2027-01-08' });
  assert.deepEqual({ ...(await thu('2026-10-11', '2026-10-20')) }, { han_ngay: '2026-10-20', han_goc: '2026-10-11' }, 'hạn gốc đúng ngày tạo là hạn thật');
  assert.deepEqual({ ...(await thu('2026-01-08', '2026-01-09')) }, { han_ngay: '2026-01-09', han_goc: '2026-01-08' }, 'hạn mới cũng nằm trước ngày tạo thì không coi là sửa đọc nhầm');
  assert.deepEqual({ ...(await thu('2026-01-08', '')) }, { han_ngay: null, han_goc: '2026-01-08' });
});

test('tin báo việc mới mang luôn nhóm và bước tiếp từ gợi ý', () => {
  const ghiChu = 'Zalo Lan\n\n[Gợi ý] Nhóm 2: AI chuẩn bị, bạn quyết định. Cần duyệt.\n1. Đọc báo giá\n2. Trả lời';
  assert.equal(dongViecMoi({ tieu_de: 'Xem báo giá', han_ngay: '2026-10-15', gio_hen: '14:00', ghi_chu: ghiChu }), '- Xem báo giá (hạn 15/10 14:00): AI chuẩn bị, bạn quyết định. Bước tiếp: Đọc báo giá');
  assert.equal(dongViecMoi({ tieu_de: 'Gọi lại thầy Khẩn', han_ngay: null, ghi_chu: null }), '- Gọi lại thầy Khẩn');
});

test('giao việc sang GitHub tự động tắt sẵn, các khâu khác bật', () => {
  const lg = macDinhLuong();
  assert.equal(lg.bat['giao-github'], false);
  assert.equal(lg.bat['tach-viec'], true);
  assert.equal(lg.bat['don-cuoi-ngay'], true);
});

test('dọn cuối ngày nâng ưu tiên việc trễ, việc hôm nay và việc hạn đến hết ngày mai, không đụng việc còn xa', async () => {
  const { db, env } = moiTruong();
  const gan = ['2026-10-10', '2026-10-14', '2026-10-15'].map((han) => themDong(db, han));
  const xa = themDong(db, '2026-10-20');
  db.prepare("UPDATE viec SET uu_tien = 'thap'").run();
  await CAC_TAC_VU['don-cuoi-ngay'](env, '2026-10-14T16:00:00.000Z');
  for (const id of gan) assert.equal(db.prepare('SELECT uu_tien FROM viec WHERE id = ?').get(id).uu_tien, 'cao');
  assert.equal(db.prepare('SELECT uu_tien FROM viec WHERE id = ?').get(xa).uu_tien, 'thap');
});

test('chống trùng: cùng cuộc trò chuyện thì ngưỡng thấp hơn, khác chat vẫn 80%', () => {
  const ds = [{ id: 1, tieu_de: 'Gửi báo giá cho chị Lan', nguon_khoa: 'Chị Lan' }];
  assert.equal(timTrung('Gửi chị Lan bản báo giá', ds, 'Chị Lan')?.id, 1);
  assert.equal(timTrung('Gửi chị Lan bản báo giá', ds, 'Người khác'), null);
  assert.equal(timTrung('Gửi chị Lan bản báo giá', ds), null);
  // Việc khác trong cùng chat vẫn tách riêng (độ giống 0,62).
  assert.equal(timTrung('Gửi hợp đồng cho chị Lan', ds, 'Chị Lan'), null);
});

test('themViec: việc vừa xong 3 ngày không bị tạo lại, việc mở 30 ngày trước vẫn tính là trùng', async () => {
  const { db, env } = moiTruong();
  const cu = new Date(Date.now() - 30 * 86400000).toISOString();
  db.prepare(`INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, tao_luc, cap_nhat_luc, xong_luc) VALUES ('tc1', 'Nộp hồ sơ nghiệm thu đề tài', 'xong', ?, ?, ?)`).run(cu, cu, new Date().toISOString());
  db.prepare(`INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, tao_luc, cap_nhat_luc) VALUES ('tc1', 'Soạn tờ trình khóa Tiếng Anh giao tiếp', 'mo', ?, ?)`).run(cu, cu);
  assert.equal((await themViec(env, 'tc1', { tieu_de: 'Nộp hồ sơ nghiệm thu đề tài' })).trung, true);
  assert.equal((await themViec(env, 'tc1', { tieu_de: 'Soạn tờ trình khóa Tiếng Anh giao tiếp' })).trung, true);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM viec').get().n, 2);
});

test('mở lại việc từng bị máy tự ghi xong: đếm lại từ 0, qua đêm vẫn mở và giữ hạn', async () => {
  const { db, env } = moiTruong();
  const id = themDong(db, '2026-10-12');
  db.prepare("UPDATE viec SET so_lan_doi = 5, trang_thai = 'xong', xong_luc = 'x' WHERE id = ?").run(id);
  const url = new URL(`https://x/api/viec/${id}`);
  const tl = await xuLyViec(new Request(url, { method: 'PATCH', body: JSON.stringify({ trang_thai: 'mo' }) }), env, { to_chuc: { id: 'tc1' } }, url);
  assert.equal(tl.status, 200);
  await CAC_TAC_VU['don-cuoi-ngay'](env, '2026-10-15T16:00:00.000Z');
  assert.deepEqual({ ...db.prepare('SELECT trang_thai, han_ngay, so_lan_doi FROM viec WHERE id = ?').get(id) }, { trang_thai: 'mo', han_ngay: '2026-10-12', so_lan_doi: 0 });
});

test('người dùng bấm Dời trên Telegram hoặc tin mới đổi hạn thì đếm lại; hai đêm sau hạn vẫn đúng ngày đã chọn', async () => {
  const { db, env } = moiTruong();
  const id = themDong(db, '2026-10-14');
  db.prepare('UPDATE viec SET so_lan_doi = 3 WHERE id = ?').run(id);
  await apDungNutViec(env, 'tc1', { viec_id: id, hanh_dong: 'mai' }, '2026-10-14T03:00:00.000Z');
  await CAC_TAC_VU['don-cuoi-ngay'](env, '2026-10-14T16:00:00.000Z');
  await CAC_TAC_VU['don-cuoi-ngay'](env, '2026-10-15T16:00:00.000Z');
  const doc = () => ({ ...db.prepare('SELECT trang_thai, han_ngay, so_lan_doi FROM viec WHERE id = ?').get(id) });
  assert.deepEqual(doc(), { trang_thai: 'mo', han_ngay: '2026-10-15', so_lan_doi: 0 });
  db.prepare("UPDATE viec SET so_lan_doi = 3, han_ngay = '2099-01-01' WHERE id = ?").run(id);
  await themViec(env, 'tc1', { tieu_de: 'Gửi báo giá cho đối tác IPSOS', han_ngay: '2099-01-01', gio_hen: '15:00' });
  assert.equal(doc().so_lan_doi, 3); // chỉ đổi giờ, hạn giữ nguyên thì vẫn đếm tiếp
  await themViec(env, 'tc1', { tieu_de: 'Gửi báo giá cho đối tác IPSOS', han_ngay: '2099-01-03' });
  assert.deepEqual(doc(), { trang_thai: 'mo', han_ngay: '2099-01-03', so_lan_doi: 0 });
});

test('bấm Dời trên Telegram khi việc đã đóng: mở lại rồi mới đặt ngày, ghi vào lịch sử', async () => {
  const { db, env } = moiTruong();
  for (const [trangThai, hanhDong, han] of [['xong', 'mai', '2026-10-15'], ['huy', 'tuan', '2026-10-21']]) {
    const id = themDong(db, '2026-10-14');
    db.prepare('UPDATE viec SET trang_thai = ?, xong_luc = ? WHERE id = ?').run(trangThai, trangThai === 'xong' ? '2026-10-14T01:00:00Z' : null, id);
    const chu = await apDungNutViec(env, 'tc1', { viec_id: id, hanh_dong: hanhDong }, '2026-10-14T03:00:00.000Z');
    assert.equal(chu, `Đã mở lại và dời sang ${han.slice(8)}/${han.slice(5, 7)}.`);
    assert.deepEqual({ ...db.prepare('SELECT trang_thai, xong_luc, han_ngay FROM viec WHERE id = ?').get(id) }, { trang_thai: 'mo', xong_luc: null, han_ngay: han });
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM viec_su_kien WHERE viec_id = ? AND loai = 'mo_lai'").get(id).n, 1);
    assert.deepEqual(db.prepare('SELECT loai, truoc, sau FROM nhat_ky_hanh_dong WHERE viec_id = ? ORDER BY id').all(id).map((r) => ({ ...r })),
      [{ loai: 'nut_mo_lai', truoc: trangThai, sau: 'mo' }, { loai: hanhDong === 'mai' ? 'nut_doi_mai' : 'nut_doi_tuan', truoc: '2026-10-14', sau: han }]);
  }
  // Việc của tổ chức khác thì không đụng.
  assert.equal(await apDungNutViec(env, 'tc2', { viec_id: 1, hanh_dong: 'mai' }, '2026-10-14T03:00:00.000Z'), null);
});

test('bấm Dời trên tin cũ của việc đã gộp vào việc khác: không mở lại, chỉ sang việc đang giữ; việc kia cũng đã đóng thì mở lại như thường', async () => {
  const { db, env } = moiTruong();
  const giu = themDong(db, '2026-10-14'), trung = themDong(db, '2026-10-14');
  db.prepare("UPDATE viec SET trang_thai = 'huy' WHERE id = ?").run(trung);
  db.prepare("INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, noi_dung, luc, ly_do) VALUES ('tc1', ?, 'huy', 'x', '2026-10-13', ?)").run(trung, `[Sửa dữ liệu] Trùng việc #${giu}`);
  const bam = () => apDungNutViec(env, 'tc1', { viec_id: trung, hanh_dong: 'mai' }, '2026-10-14T03:00:00.000Z');
  const doc = (id) => ({ ...db.prepare('SELECT trang_thai, han_ngay FROM viec WHERE id = ?').get(id) });
  assert.equal(await bam(), `Việc này đã gộp vào việc #${giu} "${db.prepare('SELECT tieu_de FROM viec WHERE id = ?').get(giu).tieu_de}". Bạn dời ở việc đó.`);
  assert.deepEqual([doc(trung), doc(giu)], [{ trang_thai: 'huy', han_ngay: '2026-10-14' }, { trang_thai: 'mo', han_ngay: '2026-10-14' }]);
  db.prepare("UPDATE viec SET trang_thai = 'xong' WHERE id = ?").run(giu);
  assert.equal(await bam(), 'Đã mở lại và dời sang 15/10.');
  assert.equal(doc(trung).trang_thai, 'mo');
});

test('kế hoạch ngày: bỏ dòng tiêu đề treo ở cuối, không gửi bản tin cụt', async () => {
  const { gonKeHoach } = await import('../src/ai.js');
  assert.equal(gonKeHoach('- Gửi thư Khoa (hạn hôm nay)\n- Làm trước:'), '- Gửi thư Khoa (hạn hôm nay)');
  assert.equal(gonKeHoach('- Làm trước:'), '');
  assert.equal(gonKeHoach('trống'), '');
});

test('dọn cuối ngày: tự đóng cuộc hẹn đã qua, cất việc trễ lâu vào Để sau, việc khác giữ nguyên hạn (PM dặn 26/12/2026)', async () => {
  const { db, env } = moiTruong();
  const them = (han, gio, gan = '') => { const id = themDong(db, han, gio); db.exec(`UPDATE viec SET tao_luc = '2026-10-01T00:00:00.000Z'${gan && `, ${gan}`} WHERE id = ${id}`); return id; };
  const hop = them('2026-10-14', '19:00', "nguon = 'lich'"); // họp tối nay đã qua 4 giờ lúc 23 giờ
  const cu = them('2026-10-12', '09:00', "nguon = 'lich_tlu'"); // sự kiện hôm kia còn sót
  const hen = them('2026-10-14', '09:00', "tieu_de = 'Họp giao ban'"); // cuộc hẹn nhận theo tên
  const tre = them('2026-10-06', null); // trễ 8 ngày
  const giu = [
    them('2026-10-14', '21:00', "nguon = 'lich'"), // mới qua 2 giờ
    them('2026-10-14', null, "nguon = 'lich_tlu'"), // sự kiện cả ngày: hết ngày mới tính là qua
    them('2026-10-15', '09:00', "nguon = 'lich'"), // chưa tới
    them('2026-10-14', '09:00'), // việc phải làm, trễ giờ
    them('2026-10-14', '10:00', "nguon = 'lich', giao_cho = 'Tuấn', hoi_lai_ngay = '2026-10-16'"), // giao người khác còn hẹn hỏi lại
    them('2026-10-14', null, `nguon = 'lich', viec_cha_id = ${hop}`), // việc con của cuộc họp
  ];
  const doc = () => db.prepare('SELECT id, trang_thai, han_ngay, so_lan_doi, de_sau_luc FROM viec ORDER BY id').all().map((r) => ({ ...r }));
  const truoc = new Map(doc().map((r) => [r.id, r]));
  const luc = '2026-10-14T16:00:00.000Z'; // 23:00 giờ Việt Nam
  const kq = await CAC_TAC_VU['don-cuoi-ngay'](env, luc);
  for (const r of doc()) assert.deepEqual(r, { ...truoc.get(r.id), ...([hop, cu, hen].includes(r.id) ? { trang_thai: 'xong' } : {}), ...(r.id === tre ? { de_sau_luc: luc } : {}) });
  assert.equal(giu.length, 6);
  assert.deepEqual(db.prepare('SELECT viec_id, loai FROM viec_su_kien ORDER BY viec_id').all().map((r) => ({ ...r })), [hop, cu, hen].map((id) => ({ viec_id: id, loai: 'dong_hen' })).concat({ viec_id: tre, loai: 'de_sau' }));
  assert.match(kq.ghi_chu, /^Tự đóng 3 cuộc hẹn đã qua, cất 1 việc vào Để sau, nâng ưu tiên \d+ việc sắp đến hạn\. Giữ nguyên hạn mọi việc$/);
  assert.equal(kq.so_muc, 4);
  // Tắt mục Dọn cuối ngày ở trang Luồng thì không đóng, không cất gì.
  db.exec("UPDATE viec SET trang_thai = 'mo', de_sau_luc = NULL");
  db.exec("INSERT INTO cai_dat (to_chuc_id, khoa, gia_tri) VALUES ('tc1', 'luong_bat_don-cuoi-ngay', '0')");
  assert.equal((await CAC_TAC_VU['don-cuoi-ngay'](env, luc)).so_muc, 0);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM viec WHERE trang_thai <> 'mo' OR de_sau_luc IS NOT NULL").get().n, 0);
});

test('dọn cuối ngày: một tổ chức lỗi thì các tổ chức sau vẫn được dọn, lỗi hiện trong nhật ký tác vụ kèm phần đã làm', async () => {
  const { db, env } = moiTruong();
  db.exec("INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('tc2', 'K', '2026-01-01')");
  for (const tc of ['tc1', 'tc2']) db.exec(`UPDATE viec SET to_chuc_id = '${tc}', nguon = 'lich', tao_luc = '2026-10-01T00:00:00.000Z' WHERE id = ${themDong(db, '2026-10-14', '09:00')}`);
  db.exec("CREATE TRIGGER hong BEFORE UPDATE ON viec WHEN OLD.to_chuc_id = 'tc1' BEGIN SELECT RAISE(ABORT, 'dữ liệu hỏng'); END");
  await chayTacVu(env, { ma: 'don-cuoi-ngay', ten: 'Dọn cuối ngày' }, '2026-10-14T16:00:00.000Z');
  assert.deepEqual(db.prepare('SELECT trang_thai FROM viec ORDER BY id').all().map((v) => v.trang_thai), ['mo', 'xong']);
  const nhatKy = db.prepare('SELECT trang_thai, ghi_chu FROM nhat_ky_chay').get();
  assert.equal(nhatKy.trang_thai, 'loi', 'ghi là lỗi thì mới có tin báo');
  assert.match(nhatKy.ghi_chu, /^Dọn lỗi ở 1 tổ chức \(tổ chức tc1: dữ liệu hỏng\)\. Phần còn lại: Tự đóng 1 cuộc hẹn đã qua/);
});

test('dọn cuối ngày: sự kiện Lịch mà người dùng mở lại sau giờ hẹn thì các đêm sau không đóng nữa; mở lại trước giờ hẹn thì vẫn đóng', async () => {
  const { db, env } = moiTruong();
  const lich = (han, gio) => { const id = themDong(db, han, gio); db.prepare("UPDATE viec SET nguon = 'lich', tao_luc = '2026-10-01T00:00:00.000Z' WHERE id = ?").run(id); return id; };
  const moLai = (id, luc) => db.prepare("INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, noi_dung, luc) VALUES ('tc1', ?, 'mo_lai', 'x', ?)").run(id, luc);
  const trangThai = (id) => db.prepare('SELECT trang_thai FROM viec WHERE id = ?').get(id).trang_thai;
  const hop = lich('2026-10-14', '14:00');
  const caNgay = lich('2026-10-13', null);
  const nham = lich('2026-10-14', '15:00'); // bấm xong nhầm lúc trưa rồi mở lại, họp 15:00 vẫn diễn ra: tối tự đóng như thường
  moLai(nham, '2026-10-14T05:00:00.000Z');
  const con = lich('2026-10-14', '14:00'); // họp 14:00, mở lại lúc 16:00 cùng ngày (09:00 giờ UTC) vì còn việc
  moLai(con, '2026-10-14T09:00:00.000Z');
  const chieu = lich('2026-10-14', null); // chỉ ghi buổi chiều, mở lại từ sáng: chưa tới buổi hẹn
  db.prepare("UPDATE viec SET buoi = 'chieu' WHERE id = ?").run(chieu);
  moLai(chieu, '2026-10-14T03:00:00.000Z');
  await CAC_TAC_VU['don-cuoi-ngay'](env, '2026-10-14T16:00:00.000Z');
  assert.deepEqual([hop, caNgay, nham, con, chieu].map(trangThai), ['xong', 'xong', 'xong', 'mo', 'xong']);
  // 23:30 cùng đêm, người dùng mở lại hai việc vì còn phải làm tiếp.
  for (const id of [hop, caNgay]) { db.prepare("UPDATE viec SET trang_thai = 'mo', xong_luc = NULL WHERE id = ?").run(id); moLai(id, '2026-10-14T16:30:00.000Z'); }
  for (const ngay of ['15', '16']) await CAC_TAC_VU['don-cuoi-ngay'](env, `2026-10-${ngay}T16:00:00.000Z`);
  assert.deepEqual([hop, caNgay].map(trangThai), ['mo', 'mo']);
  // Việc mở lại mà dời sang ngày mới thì hết giờ mới lại đóng như sự kiện thường.
  db.prepare("UPDATE viec SET han_ngay = '2026-10-17' WHERE id = ?").run(hop);
  await CAC_TAC_VU['don-cuoi-ngay'](env, '2026-10-17T16:00:00.000Z');
  assert.equal(trangThai(hop), 'xong');
});

test('đồng bộ Google: việc lấy từ Lịch đã xong không xóa sự kiện gốc; việc thường xong vẫn gỡ sự kiện Sonicplan tạo', async () => {
  const { dongBoViec } = await import('../src/google.js');
  const { db, env } = moiTruong();
  const them = (tieuDe, nguon, ev) => Number(db.prepare(`INSERT INTO viec (to_chuc_id, tieu_de, han_ngay, gio_hen, trang_thai, tao_luc, cap_nhat_luc, nguon, lich_event_id, nhan_gg)
    VALUES ('tc1', ?, '2026-10-14', '14:00', 'xong', '2026-10-01', '2026-10-01', ?, ?, 'x')`).run(tieuDe, nguon, ev).lastInsertRowid);
  const hop = them('Họp giao ban', 'lich', 'ev_goc');
  const thuong = them('Gửi báo cáo', null, 'ev_sp');
  const goi = [];
  const that = globalThis.fetch;
  globalThis.fetch = async (u, o = {}) => { goi.push({ u: String(u), m: o.method || 'GET' }); return Response.json({ id: 'x', items: [], updated: new Date().toISOString() }); };
  try { await dongBoViec(env, 'tc1', 'tok'); } finally { globalThis.fetch = that; }
  const xoa = goi.filter((x) => x.m === 'DELETE').map((x) => x.u);
  assert.ok(!xoa.some((u) => u.includes('ev_goc')), 'không xóa sự kiện gốc của người dùng');
  assert.ok(xoa.some((u) => u.includes('/events/ev_sp')), 'việc thường xong vẫn gỡ sự kiện');
  assert.equal(db.prepare('SELECT lich_event_id FROM viec WHERE id = ?').get(hop).lich_event_id, 'ev_goc');
  assert.equal(db.prepare('SELECT lich_event_id FROM viec WHERE id = ?').get(thuong).lich_event_id, null);
});

test('chế độ Chỉ dùng Tasks: sự kiện gốc của việc lấy từ Lịch không bị xóa, dù việc xong hay còn mở', async () => {
  const { dongBoViec } = await import('../src/google.js');
  const { db, env } = moiTruong();
  db.prepare("INSERT INTO cai_dat (to_chuc_id, khoa, gia_tri) VALUES ('tc1', 'google_nhan', ?)").run(JSON.stringify({ che_do: 'tasks', cho: 'tieu_de', bat: [] }));
  const them = (tieuDe, trangThai, nguon, ev) => Number(db.prepare(`INSERT INTO viec (to_chuc_id, tieu_de, han_ngay, gio_hen, trang_thai, tao_luc, cap_nhat_luc, nguon, lich_event_id, google_task_id, nhan_gg, can_dong_bo)
    VALUES ('tc1', ?, '2026-10-14', '14:00', ?, '2026-10-01', '2026-10-01', ?, ?, 'gt', 'x', 1)`).run(tieuDe, trangThai, nguon, ev).lastInsertRowid);
  them('Họp đã xong', 'xong', 'lich', 'ev_goc_xong');
  them('Họp sắp tới', 'mo', 'lich', 'ev_goc_mo');
  them('Việc Sonicplan tạo', 'mo', null, 'ev_sp');
  const goi = [];
  const that = globalThis.fetch;
  globalThis.fetch = async (u, o = {}) => { goi.push({ u: String(u), m: o.method || 'GET' }); return Response.json({ id: 'x', items: [], updated: new Date().toISOString() }); };
  try { await dongBoViec(env, 'tc1', 'tok'); } finally { globalThis.fetch = that; }
  const lich = goi.filter((x) => x.u.includes('/calendar/v3/') && x.m !== 'GET').map((x) => `${x.m} ${x.u}`);
  assert.ok(!lich.some((x) => x.includes('ev_goc')), `không đụng sự kiện gốc: ${lich.join(' | ')}`);
  assert.ok(lich.some((x) => x.startsWith('DELETE') && x.includes('/events/ev_sp')), 'sự kiện Sonicplan tạo vẫn gỡ ở chế độ Tasks');
});
