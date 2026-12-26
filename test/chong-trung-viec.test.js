// Ca kiểm thử chống trùng việc (05/11/2026): hành vi giữ nguyên và trạng thái "nghi trùng" thêm ở bước 2. Chạy: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { d1, dungCsdl } from './csdl-thu.js';
import { docViecDaSua, doiHanKhiTrung, khacDuAn, themViec, timNghiTrung, timTrung, viecGiongKhiThemTay } from '../src/viec.js';
import { congNgay, doGiong, ngayVN } from '../src/tien-ich.js';

function moiTruong() {
  const db = dungCsdl();
  db.exec("INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('tc1', 'T', '2026-01-01')");
  return { db, env: { CSDL: d1(db) } };
}

const bay = () => new Date().toISOString();
const ngayTruoc = (n) => new Date(Date.now() - n * 86400000).toISOString();

function themSan(db, tieuDe, { trangThai = 'mo', xongLuc = null, taoLuc = bay() } = {}) {
  return Number(db.prepare(`INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, xong_luc, tao_luc, cap_nhat_luc) VALUES ('tc1', ?, ?, ?, ?, ?)`)
    .run(tieuDe, trangThai, xongLuc, taoLuc, taoLuc).lastInsertRowid);
}
const dem = (db) => db.prepare('SELECT COUNT(*) AS n FROM viec').get().n;

test('hiện trạng: cùng ý nhưng diễn đạt khác thì không bị coi là trùng', () => {
  assert.ok(doGiong('Gửi hợp đồng cho đối tác', 'Chuyển bản ký cho đối tác') < 0.8);
  assert.equal(timTrung('Chuyển bản ký cho đối tác', [{ id: 1, tieu_de: 'Gửi hợp đồng cho đối tác' }]), null);
});

// AI hay xếp nhầm dự án, nên cùng một việc nhắc hai lần từng thành hai việc ở hai dự án (sửa 26/12/2026).
test('khác dự án: trùng hệt tên và ngày thì là một việc; khác ngày, khác giờ hoặc chỉ gần giống tên thì là việc riêng', async () => {
  const thu = async (cu, moi) => {
    const { db, env } = moiTruong();
    db.exec("INSERT INTO du_an (id, to_chuc_id, ten, tao_luc) VALUES (1, 'tc1', 'A', 'x'), (2, 'tc1', 'B', 'x')");
    const id = themSan(db, 'Rà soát hợp đồng nhà cung cấp');
    const cot = { du_an_id: 1, han_ngay: '2099-01-05', gio_hen: '09:00', ...cu };
    db.prepare(`UPDATE viec SET ${Object.keys(cot).map((c) => `${c} = ?`).join(', ')} WHERE id = ?`).run(...Object.values(cot), id);
    const r = await themViec(env, 'tc1', { tieu_de: 'Rà soát hợp đồng nhà cung cấp', han_ngay: '2099-01-05', gio_hen: '09:00', ...moi }, { duAnId: 2 });
    return r.trung;
  };
  assert.equal(await thu({}, {}), true);
  assert.equal(await thu({}, { gio_hen: null }), true, 'một bên không ghi giờ');
  assert.equal(await thu({ han_ngay: null, gio_hen: null }, { han_ngay: null, gio_hen: null }), true, 'cùng chưa có ngày');
  assert.equal(await thu({}, { han_ngay: '2099-01-06' }), false);
  assert.equal(await thu({}, { gio_hen: '14:00' }), false);
  assert.equal(await thu({ gio_hen: null, buoi: 'sang' }, { gio_hen: null, buoi: 'chieu' }), false);
  assert.equal(await thu({}, { tieu_de: 'Rà soát các hợp đồng nhà cung cấp' }), false);
  // Việc người dùng đã để ý riêng hoặc máy khác quản thì không tự gộp khi khác dự án.
  assert.equal(await thu({ sao: 1 }, {}), false);
  assert.equal(await thu({ giao_cho: 'Lan' }, {}), false);
  assert.equal(await thu({ nguon: 'lich' }, {}), false);
  assert.equal(await thu({ du_an_id: 2 }, { gio_hen: '14:00' }), true, 'cùng dự án thì so như cũ');
  assert.equal(await thu({ du_an_id: null }, { gio_hen: '14:00' }), true, 'một bên chưa có dự án thì so như cũ');
});

test('khacDuAn: chỉ khác khi cả hai bên đều có dự án', () => {
  assert.equal(khacDuAn(1, 2), true);
  assert.equal(khacDuAn(1, 1), false);
  assert.equal(khacDuAn(null, 2), false);
  assert.equal(khacDuAn(1, undefined), false);
});

test('trùng việc vừa xong trong 3 ngày: tin nhắc lại thì không tạo mới, để lại dấu trong lịch sử việc cũ', async () => {
  const { db, env } = moiTruong();
  const id = themSan(db, 'Nộp báo cáo kinh phí quý 3', { trangThai: 'xong', xongLuc: ngayTruoc(1) });
  assert.deepEqual(await themViec(env, 'tc1', { tieu_de: 'Nộp báo cáo kinh phí quý 3' }), { id, trung: true, trung_xong: true, viec_cu: 'Nộp báo cáo kinh phí quý 3' });
  // AI tự điền ngày mà tin không nói ngày nào (hanRo: false) thì vẫn là tin nhắc lại.
  assert.deepEqual(await themViec(env, 'tc1', { tieu_de: 'Nộp báo cáo kinh phí quý 3', han_ngay: '2099-01-01' }, { hanRo: false }), { id, trung: true, trung_xong: true, viec_cu: 'Nộp báo cáo kinh phí quý 3' });
  assert.equal(dem(db), 1);
  const sk = db.prepare("SELECT viec_id FROM viec_su_kien WHERE loai = 'tin_trung_xong'").all();
  assert.deepEqual(sk.map((r) => r.viec_id), [id, id]);
});

test('việc vừa xong mà tin nêu lần sau (ngày muộn hơn, hoặc giờ muộn hơn trong ngày) thì tạo việc mới', async () => {
  const thu = async (cu, moi, tuyChon = {}, tieuDe = 'Họp giao ban khối') => {
    const { db, env } = moiTruong();
    const id = themSan(db, tieuDe, { trangThai: 'xong', xongLuc: cu.xong });
    db.prepare('UPDATE viec SET han_ngay = ?, gio_hen = ? WHERE id = ?').run(cu.han, cu.gio || null, id);
    return (await themViec(env, 'tc1', { tieu_de: tieuDe, ...moi }, tuyChon)).trung;
  };
  const homNay = ngayVN();
  const homQua = congNgay(homNay, -1);
  const xongHomQua = `${homQua}T03:00:00.000Z`; // 10:00 giờ Việt Nam
  assert.equal(await thu({ han: homQua, gio: '09:00', xong: xongHomQua }, { han_ngay: congNgay(homNay, 6) }), false, 'họp tuần sau');
  assert.equal(await thu({ han: homQua, gio: '09:00', xong: xongHomQua }, { han_ngay: homNay, gio_hen: '09:00' }, { hanRo: false }), false, '"9h họp nhé" gửi hôm nay, họp hôm qua đã xong');
  assert.equal(await thu({ han: homQua, gio: '09:00', xong: xongHomQua }, { han_ngay: homQua, gio_hen: '14:00' }), false, 'họp tiếp buổi chiều');
  assert.equal(await thu({ han: homQua, gio: '09:00', xong: xongHomQua }, { han_ngay: homQua, buoi: 'chieu' }, { hanRo: false }), false, '"chiều họp tiếp nhé"');
  assert.equal(await thu({ han: homQua, gio: '09:00', xong: xongHomQua }, { han_ngay: homQua, gio_hen: '09:00' }), true);
  assert.equal(await thu({ han: congNgay(homNay, 5), xong: xongHomQua }, { han_ngay: congNgay(homNay, 5) }), true, 'làm xong sớm, tin nhắc đúng hạn cũ');
  const baoCao = (cu, moi, tuyChon) => thu({ xong: xongHomQua, ...cu }, moi, tuyChon, 'Gửi báo cáo tuần');
  assert.equal(await baoCao({ han: homQua }, { han_ngay: congNgay(homNay, 6) }), false, 'báo cáo tuần sau');
  assert.equal(await baoCao({ han: homQua }, { han_ngay: congNgay(homNay, 6) }, { hanRo: false }), true, 'ngày do AI tự đặt không tính');
  assert.equal(await baoCao({ han: homQua, gio: '09:00' }, { han_ngay: homQua, gio_hen: '08:00' }), true);
  assert.equal(await baoCao({ han: homQua, gio: '09:00' }, { han_ngay: homQua, buoi: 'chieu' }, { hanRo: false }), false, '"chiều gửi nốt nhé"');
  assert.equal(await baoCao({ han: congNgay(homNay, -9) }, { han_ngay: congNgay(homNay, -4) }), true, 'ngày trong tin trước lúc làm xong');
});

test('cuộc hẹn đã qua giờ mà chưa bấm xong: tin hẹn lần sau thành việc mới, không kéo cuộc hẹn cũ sang', async () => {
  const thu = async (moi, tuyChon) => {
    const { db, env } = moiTruong();
    const id = themSan(db, 'Gặp anh Bình', { taoLuc: ngayTruoc(12) });
    db.prepare("UPDATE viec SET han_ngay = ?, gio_hen = '09:00' WHERE id = ?").run(congNgay(ngayVN(), -8), id);
    const r = await themViec(env, 'tc1', { tieu_de: 'Gặp anh Bình', ...moi }, tuyChon);
    const cu = db.prepare('SELECT han_ngay, gio_hen FROM viec WHERE id = ?').get(id);
    assert.deepEqual({ ...cu }, { han_ngay: congNgay(ngayVN(), -8), gio_hen: '09:00' }, 'cuộc hẹn cũ giữ nguyên ngày giờ');
    return r.trung;
  };
  assert.equal(await thu({ han_ngay: congNgay(ngayVN(), 2), buoi: 'chieu' }, { hanRo: true }), false);
  assert.equal(await thu({ han_ngay: congNgay(ngayVN(), 1), gio_hen: '10:00' }, { hanRo: false }), false);
  assert.equal(await thu({ han_ngay: ngayVN() }, { hanRo: false }), false, 'tin không nói lúc nào thì chưa chắc là lần đã qua, thà hiện thừa');
  assert.equal(await thu({ han_ngay: congNgay(ngayVN(), -8) }, { hanRo: false }), false, 'ngày do AI tự đặt không tính');
  assert.equal(await thu({ han_ngay: congNgay(ngayVN(), -8) }, { hanRo: true }), true);
});

test('tin nhắc lại không nói ngày thì giữ hạn cũ và để lại dấu; tin nói ngày mới thì đổi hạn', async () => {
  const thu = async (cu, moi, tuyChon) => {
    const { db, env } = moiTruong();
    const id = themSan(db, 'Gửi báo giá cho chị Lan');
    db.prepare('UPDATE viec SET han_ngay = ?, gio_hen = ? WHERE id = ?').run(cu.han, cu.gio || null, id);
    const r = await themViec(env, 'tc1', { tieu_de: 'Gửi báo giá cho chị Lan', ...moi }, tuyChon);
    assert.equal(r.id, id);
    const v = db.prepare('SELECT han_ngay, gio_hen FROM viec WHERE id = ?').get(id);
    return [v.han_ngay, v.gio_hen, db.prepare('SELECT loai FROM viec_su_kien WHERE viec_id = ? ORDER BY id').all(id).map((s) => s.loai).join()];
  };
  const homNay = ngayVN();
  const [tre, mai, toi] = [congNgay(homNay, -3), congNgay(homNay, 1), congNgay(homNay, 5)];
  assert.deepEqual(await thu({ han: tre }, { han_ngay: mai }, { hanRo: false }), [tre, null, 'tin_trung']);
  assert.deepEqual(await thu({ han: tre }, { han_ngay: mai }, { hanRo: true }), [mai, null, 'doi_han']);
  assert.deepEqual(await thu({ han: tre }, {}, { hanRo: false }), [tre, null, 'tin_trung']);
  assert.deepEqual(await thu({ han: toi, gio: '09:00' }, { han_ngay: homNay, gio_hen: '15:00' }, { hanRo: false }), [toi, '15:00', 'doi_han'], '"chuyển 15h nhé": đổi giờ, giữ ngày');
  assert.deepEqual(await thu({ han: tre, gio: '09:00' }, { han_ngay: mai, gio_hen: '15:00' }, { hanRo: false }), [mai, '15:00', 'doi_han'], 'hạn cũ đã qua mà tin hẹn giờ mới');
  assert.deepEqual(await thu({ han: tre }, { han_ngay: homNay, buoi: 'chieu' }, { hanRo: false }), [homNay, null, 'doi_han'], '"chiều anh gửi nhé"');
  assert.deepEqual(await thu({ han: null }, { han_ngay: mai }, { hanRo: false }), [mai, null, 'doi_han'], 'việc chưa có hạn thì nhận ngày AI đưa');
});

test('hai lần họp cùng tên đang mở: tin nêu ngày nào thì sửa đúng việc của ngày đó', async () => {
  const { db, env } = moiTruong();
  const homNay = ngayVN();
  const [a, b] = [1, 8].map((n) => { const id = themSan(db, 'Họp giao ban khối'); db.prepare("UPDATE viec SET han_ngay = ?, gio_hen = '09:00' WHERE id = ?").run(congNgay(homNay, n), id); return id; });
  assert.equal((await themViec(env, 'tc1', { tieu_de: 'Họp giao ban khối', han_ngay: congNgay(homNay, 8), gio_hen: '10:00' })).id, b);
  assert.deepEqual(db.prepare('SELECT id, han_ngay, gio_hen FROM viec ORDER BY id').all().map((r) => [r.id, r.han_ngay, r.gio_hen]), [[a, congNgay(homNay, 1), '09:00'], [b, congNgay(homNay, 8), '10:00']]);
});

test('cuộc hẹn đã qua giờ hoặc vừa xong chỉ nhận tin nhắc lại chính nó; việc phải làm gần giống tên và lần hẹn sau là việc mới', async () => {
  for (const trangThai of ['mo', 'xong']) {
    const thu = async (tieuDe, o = {}, tinNhanId = 2) => {
      const { db, env } = moiTruong();
      db.exec("INSERT INTO tin_nhan (id, to_chuc_id, nguon, ma_goc, nhom, noi_dung, thoi_diem, tao_luc) VALUES (1, 'tc1', 'zalo', 'a', 'Phòng', 'x', 'x', 'x'), (2, 'tc1', 'zalo', 'b', 'Phòng', 'x', 'x', 'x')");
      const id = themSan(db, 'Họp giao ban tuần 51', { trangThai, xongLuc: trangThai === 'xong' ? ngayTruoc(1) : null, taoLuc: ngayTruoc(4) });
      db.prepare("UPDATE viec SET han_ngay = ?, gio_hen = '09:00', tin_nhan_id = 1 WHERE id = ?").run(ngayVN(ngayTruoc(1)), id);
      return themViec(env, 'tc1', { tieu_de: tieuDe, ...o }, { tinNhanId });
    };
    // Cùng nhóm Zalo (ngưỡng trùng 0,65), có hạn đúng ngày họp, rồi tin không rõ nguồn (giống 0,75 là vùng nghi trùng).
    for (const [o, tin] of [[{}, 2], [{ han_ngay: ngayVN(ngayTruoc(1)) }, 2], [{}, null]]) {
      const bb = await thu('Gửi biên bản họp giao ban tuần 51', o, tin);
      assert.deepEqual([bb.trung, bb.nghi_trung], [false, undefined], trangThai);
    }
    for (const gio of ['09:00', null]) assert.equal((await thu('Họp giao ban tuần 51', { han_ngay: ngayVN(ngayTruoc(1)), gio_hen: gio })).trung, true, trangThai);
    assert.equal((await thu('Họp giao ban tuần 51')).trung, false, `${trangThai}: tin không nói ngày thì chưa chắc là lần đã qua, thà hiện thừa`);
    assert.equal((await thu('Họp giao ban tuần 52', { han_ngay: ngayVN(ngayTruoc(-6)), gio_hen: '09:00' })).trung, false, trangThai);
    assert.equal((await thu('Họp giao ban tuần 51 tiếp', { han_ngay: ngayVN(ngayTruoc(1)), gio_hen: '15:00' })).trung, false, trangThai);
  }
});

test('cuộc hẹn chưa tới giờ vẫn nhận tin đổi giờ như cũ', async () => {
  const { db, env } = moiTruong();
  const id = themSan(db, 'Họp giao ban tuần 51');
  db.prepare("UPDATE viec SET han_ngay = ?, gio_hen = '09:00' WHERE id = ?").run(ngayVN(ngayTruoc(-2)), id);
  const r = await themViec(env, 'tc1', { tieu_de: 'Họp giao ban tuần 51', han_ngay: ngayVN(ngayTruoc(-3)), gio_hen: '10:00' });
  assert.deepEqual([r.id, r.trung, r.doi_han], [id, true, true]);
});

// Việc đã có trong nhóm Zalo, rồi một tin mới của chính nhóm đó (ngưỡng trùng 0,65).
function dungViec(tieuDe, { trangThai = 'mo', nguon = 'zalo', ...o }) {
  const { db, env } = moiTruong();
  db.exec("INSERT INTO tin_nhan (id, to_chuc_id, nguon, ma_goc, nhom, noi_dung, thoi_diem, tao_luc) VALUES (1, 'tc1', 'zalo', 'a', 'Phòng', 'x', 'x', 'x'), (2, 'tc1', 'zalo', 'b', 'Phòng', 'x', 'x', 'x')");
  const id = themSan(db, tieuDe, { trangThai, xongLuc: trangThai === 'xong' ? ngayTruoc(1) : null, taoLuc: ngayTruoc(4) });
  db.prepare('UPDATE viec SET han_ngay = ?, gio_hen = ?, buoi = ?, nguon = ?, tin_nhan_id = 1 WHERE id = ?').run(o.han_ngay || null, o.gio_hen || null, o.buoi || null, nguon, id);
  return { them: (v) => themViec(env, 'tc1', v, { tinNhanId: 2 }), cu: () => ({ ...db.prepare('SELECT han_ngay, gio_hen FROM viec WHERE id = ?').get(id) }), buoi: () => db.prepare('SELECT buoi FROM viec WHERE id = ?').get(id).buoi };
}

test('cuộc họp và việc phải làm quanh nó không gộp vào nhau, theo cả hai chiều, kể cả khi cuộc họp chưa tới giờ', async () => {
  const ho = { han_ngay: ngayVN(ngayTruoc(-2)), gio_hen: '09:00' };
  for (const ten of ['Gửi biên bản họp giao ban tuần 51', 'Chuẩn bị báo cáo họp giao ban tuần 51']) {
    for (const o of [{}, { han_ngay: ngayVN(ngayTruoc(-5)) }, { han_ngay: ho.han_ngay }]) {
      const m = dungViec('Họp giao ban tuần 51', ho);
      assert.equal((await m.them({ tieu_de: ten, ...o })).trung, false, ten);
      assert.deepEqual(m.cu(), ho, 'hạn của việc không kéo cuộc họp đi ngày khác');
    }
    for (const trangThai of ['mo', 'xong']) {
      const han = { han_ngay: ngayVN(ngayTruoc(-1)), gio_hen: null };
      const m = dungViec(ten, { trangThai, ...han });
      assert.equal((await m.them({ tieu_de: 'Họp giao ban tuần 51', ...ho })).trung, false, `lần họp sau không bị nuốt vào việc ${trangThai}`);
      assert.deepEqual(m.cu(), han);
    }
  }
  // Sự kiện lấy từ Lịch là cuộc hẹn dù tên không mở đầu bằng chữ hẹn: tin nhắc lại nó không sinh việc thứ hai.
  assert.equal((await dungViec('Board meeting quý 1 cùng nhóm Sao Mai', { nguon: 'lich', ...ho }).them({ tieu_de: 'Họp Board meeting quý 1 cùng nhóm Sao Mai', ...ho })).trung, true);
});

test('cuộc họp 9h và tin nói "chiều" cùng ngày là hai cuộc; cùng buổi, không nói buổi hoặc sang ngày khác thì vẫn là một', async () => {
  for (const n of [1, -2]) { // cuộc họp đã qua giờ, chưa tới giờ
    const ho = { han_ngay: ngayVN(ngayTruoc(n)), gio_hen: '09:00' };
    const thu = async (o) => { const m = dungViec('Họp giao ban khoa', ho); return [(await m.them({ tieu_de: 'Họp giao ban khoa', han_ngay: ho.han_ngay, ...o })).trung, m.cu().gio_hen]; };
    assert.deepEqual(await thu({ buoi: 'chieu' }), [false, '09:00'], 'cuộc chiều chưa diễn ra phải còn trong danh sách');
    assert.deepEqual(await thu({ buoi: 'chieu', han_ngay: null }), [false, '09:00'], 'tin không nói ngày');
    for (const buoi of ['sang', 'ca_ngay', null]) assert.deepEqual(await thu({ buoi }), [true, '09:00'], String(buoi));
  }
  const han_ngay = ngayVN(ngayTruoc(-2));
  const doi = async (cu, moi) => { const m = dungViec('Họp giao ban khoa', { han_ngay, ...cu }); return [(await m.them({ tieu_de: 'Họp giao ban khoa', han_ngay, ...moi })).doi_han, m.cu().gio_hen, m.buoi()]; };
  assert.equal((await doi({ gio_hen: '09:00' }, { han_ngay: ngayVN(ngayTruoc(-3)), buoi: 'chieu' }))[0], true, 'dời sang chiều hôm sau');
  assert.deepEqual(await doi({ gio_hen: '09:00' }, { gio_hen: '14:00', buoi: 'chieu' }), [true, '14:00', null], 'tin có giờ mới thì đổi giờ');
  assert.deepEqual(await doi({ buoi: 'sang' }, { buoi: 'chieu' }), [true, null, 'chieu'], 'việc cũ mới ghi buổi thì đổi buổi');
});

const HAI_NGAY_NUA = ngayVN(ngayTruoc(-2));
const TUAN_SAU = { han_ngay: ngayVN(ngayTruoc(-6)), gio_hen: '09:00' };
// Hai việc của cùng nhóm Zalo: a (cuộc hẹn đã qua hôm qua 9h, còn mở hay đã xong) và b đang chờ hai ngày nữa lúc 14h, rồi một tin mới của nhóm đó.
function haiViec(tenA, tenB, { trangThai = 'mo', xongTruoc = 1, duAnA = null, gioB = '14:00', ngayA = ngayVN(ngayTruoc(xongTruoc)) } = {}) {
  const { db, env } = moiTruong();
  db.exec("INSERT INTO tin_nhan (id, to_chuc_id, nguon, ma_goc, nhom, noi_dung, thoi_diem, tao_luc) VALUES (1, 'tc1', 'zalo', 'a', 'Phòng', 'x', 'x', 'x'), (2, 'tc1', 'zalo', 'b', 'Phòng', 'x', 'x', 'x')");
  db.exec("INSERT INTO du_an (id, to_chuc_id, ten, tao_luc) VALUES (1, 'tc1', 'A', 'x'), (2, 'tc1', 'B', 'x')");
  const a = themSan(db, tenA, { trangThai, xongLuc: trangThai === 'xong' ? ngayTruoc(xongTruoc) : null, taoLuc: ngayTruoc(xongTruoc + 3) });
  const b = themSan(db, tenB, { taoLuc: ngayTruoc(3) });
  db.prepare("UPDATE viec SET han_ngay = ?, gio_hen = '09:00', tin_nhan_id = 1, du_an_id = ? WHERE id = ?").run(ngayA, duAnA, a);
  db.prepare('UPDATE viec SET han_ngay = ?, gio_hen = ?, tin_nhan_id = 1 WHERE id = ?').run(HAI_NGAY_NUA, gioB, b);
  return { b, them: (v, o) => themViec(env, 'tc1', v, { tinNhanId: 2, ...o }), gioB: () => { const v = db.prepare('SELECT han_ngay, gio_hen FROM viec WHERE id = ?').get(b); return [v.han_ngay, v.gio_hen]; } };
}

test('lần hẹn sau của cuộc đã qua hoặc vừa xong là việc mới, không chiếm giờ của một cuộc hẹn khác đang chờ có tên gần giống', async () => {
  for (const trangThai of ['mo', 'xong']) for (const [tenA, tenB] of [['Gặp cô Hoa', 'Gặp cô Hà'], ['Họp giao ban tuần', 'Họp giao ban tháng']]) {
    for (const [o, noi] of [[TUAN_SAU, 'tuần sau'], [{ han_ngay: HAI_NGAY_NUA, gio_hen: '09:00' }, 'cùng ngày với cuộc kia mà khác giờ']]) {
      const m = haiViec(tenA, tenB, { trangThai });
      assert.equal((await m.them({ tieu_de: tenA, ...o })).trung, false, `${tenA}, ${trangThai}, ${noi}`);
      assert.deepEqual(m.gioB(), [HAI_NGAY_NUA, '14:00'], `${tenB} giữ nguyên giờ`);
    }
  }
  // Cuộc đã qua thuộc dự án khác với tin mới vẫn là dấu hiệu tin không nói về cuộc đang chờ.
  const khac = haiViec('Gặp cô Hoa', 'Gặp cô Hà', { duAnA: 1 });
  assert.equal((await khac.them({ tieu_de: 'Gặp cô Hoa', ...TUAN_SAU }, { duAnId: 2 })).trung, false);
  assert.deepEqual(khac.gioB(), [HAI_NGAY_NUA, '14:00']);
});

test('tin nói đúng cuộc đang chờ thì vẫn vào việc đó: lần sau đã có sẵn, nhắc lại cùng lúc, có việc phải làm tên giống hơn', async () => {
  for (const trangThai of ['mo', 'xong']) {
    const co = haiViec('Họp giao ban tuần', 'Họp giao ban tuần', { trangThai });
    assert.equal((await co.them({ tieu_de: 'Họp giao ban tuần', ...TUAN_SAU })).id, co.b, 'đổi giờ lần sau đã có trong danh sách');
    assert.deepEqual(co.gioB(), [TUAN_SAU.han_ngay, '09:00']);
    const nhac = haiViec('Họp giao ban tuần', 'Họp giao ban tháng', { trangThai });
    assert.equal((await nhac.them({ tieu_de: 'Họp giao ban tuần', han_ngay: HAI_NGAY_NUA, gio_hen: '14:00' })).id, nhac.b, trangThai);
  }
  const viec = haiViec('Chuẩn bị họp giao ban tuần 52', 'Họp giao ban Trung tâm tuần 52');
  assert.equal((await viec.them({ tieu_de: 'Họp giao ban tuần 52', ...TUAN_SAU })).id, viec.b, 'việc phải làm quanh cuộc họp không phải là cuộc hẹn giống hơn');
  const hop = haiViec('Họp giao ban tuần', 'Chuẩn bị cho buổi họp giao ban của cả tuần', { ngayA: ngayVN(ngayTruoc(-3)) });
  assert.equal((await hop.them({ tieu_de: 'Chuẩn bị họp giao ban tuần' })).id, hop.b, 'tin là việc phải làm thì cuộc họp cùng tên không cản');
});

test('lần sau rơi đúng ngày của một cuộc khác mà một bên không ghi giờ: vẫn là hai cuộc, cuộc kia giữ nguyên giờ', async () => {
  for (const trangThai of ['mo', 'xong']) for (const [tenA, tenB] of [['Họp giao ban tuần', 'Họp giao ban tháng'], ['Họp với chị Lan', 'Họp với chị Loan']]) for (const [gioB, gio] of [['14:00', null], [null, '09:00'], [null, null]]) {
    const m = haiViec(tenA, tenB, { trangThai, gioB });
    const r = await m.them({ tieu_de: tenA, han_ngay: HAI_NGAY_NUA, gio_hen: gio });
    assert.equal(r.trung, false, `${tenA}, ${trangThai}, ${gioB} và ${gio}`);
    assert.deepEqual(m.gioB(), [HAI_NGAY_NUA, gioB]);
    // Họp tuần và họp tháng chắc chắn là hai cuộc nên không gắn cờ; khác tên người thì gắn, phòng khi AI viết sai tên.
    assert.equal(r.nghi_trung?.id, tenA === 'Họp giao ban tuần' ? undefined : m.b, tenA);
  }
});

test('ba cuộc đánh số: tin báo cuộc 3 không đổi ngày giờ của cuộc 2 đang chờ', async () => {
  for (const trangThai of ['mo', 'xong']) for (const ten of ['Phỏng vấn ứng viên', 'Họp nhóm lần', 'Gặp lớp 3']) {
    const m = haiViec(`${ten} 1`, `${ten} 2`, { trangThai });
    for (const gio_hen of ['09:00', '14:00']) assert.equal((await m.them({ tieu_de: `${ten} ${gio_hen === '09:00' ? 3 : 4}`, han_ngay: TUAN_SAU.han_ngay, gio_hen })).trung, false, `${ten}, ${trangThai}, ${gio_hen}`);
    assert.deepEqual(m.gioB(), [HAI_NGAY_NUA, '14:00']);
    const doi = haiViec(`${ten} 1`, `${ten} 2`, { trangThai });
    assert.equal((await doi.them({ tieu_de: `${ten} 2`, ...TUAN_SAU })).id, doi.b, 'tin nêu đúng cuộc 2 thì đổi giờ cuộc 2');
  }
});

test('cuộc đã xong từ tuần trước, tháng trước vẫn cho biết tin nói về lần sau của nó, nhưng không nhận tin mới', async () => {
  for (const xongTruoc of [5, 8, 31]) {
    const m = haiViec('Họp giao ban tuần', 'Họp giao ban tháng', { trangThai: 'xong', xongTruoc });
    const r = await m.them({ tieu_de: 'Họp giao ban tuần', ...TUAN_SAU });
    assert.equal(r.trung, false, `xong ${xongTruoc} ngày trước`);
    assert.deepEqual(m.gioB(), [HAI_NGAY_NUA, '14:00']);
  }
  const { db, env } = moiTruong();
  themSan(db, 'Gửi báo giá cho chị Lan', { trangThai: 'xong', xongLuc: ngayTruoc(5) });
  assert.equal((await themViec(env, 'tc1', { tieu_de: 'Gửi báo giá cho chị Lan' })).trung, false, 'việc phải làm xong 5 ngày trước không nuốt việc mới');
});

test('hiện trạng: việc đã xong quá 3 ngày thì tạo việc mới', async () => {
  const { db, env } = moiTruong();
  themSan(db, 'Nộp báo cáo kinh phí quý 3', { trangThai: 'xong', xongLuc: ngayTruoc(5) });
  const r = await themViec(env, 'tc1', { tieu_de: 'Nộp báo cáo kinh phí quý 3' });
  assert.equal(r.trung, false);
  assert.equal(dem(db), 2);
});

test('hiện trạng: việc mở tạo hơn 60 ngày trước không còn được so', async () => {
  const { db, env } = moiTruong();
  themSan(db, 'Chuẩn bị tài liệu tập huấn', { taoLuc: ngayTruoc(61) });
  const r = await themViec(env, 'tc1', { tieu_de: 'Chuẩn bị tài liệu tập huấn' });
  assert.equal(r.trung, false);
});

test('hiện trạng: thêm tay (boQuaTrung) luôn tạo việc mới dù trùng', async () => {
  const { db, env } = moiTruong();
  themSan(db, 'Gửi báo giá cho chị Lan');
  const r = await themViec(env, 'tc1', { tieu_de: 'Gửi báo giá cho chị Lan' }, { boQuaTrung: true, nguon: 'tay' });
  assert.equal(r.trung, false);
  assert.equal(dem(db), 2);
});

test('hiện trạng: cùng cuộc trò chuyện hạ ngưỡng xuống 0,65', () => {
  const ds = [{ id: 7, tieu_de: 'Gửi báo giá cho chị Lan', nguon_khoa: 'nhom-a' }];
  assert.equal(timTrung('Gửi chị Lan bản báo giá', ds, 'nhom-a')?.id, 7);
  assert.equal(timTrung('Gửi chị Lan bản báo giá', ds, 'nhom-b'), null);
});

test('nghi trùng: giống từ 0,55 đến dưới ngưỡng thì tạo việc kèm sự kiện và gợi ý việc cũ', async () => {
  const { db, env } = moiTruong();
  const cu = themSan(db, 'Gửi hợp đồng cho đối tác');
  const tieuDe = 'Gửi bản hợp đồng đã ký cho phòng kế toán';
  const diem = doGiong('Gửi hợp đồng cho đối tác', tieuDe);
  assert.ok(diem >= 0.55 && diem < 0.8, `điểm ${diem} phải nằm trong vùng nghi trùng`);
  const r = await themViec(env, 'tc1', { tieu_de: tieuDe });
  assert.equal(r.trung, false);
  assert.equal(r.nghi_trung.id, cu);
  assert.equal(dem(db), 2);
  const sk = db.prepare("SELECT viec_id, noi_dung FROM viec_su_kien WHERE loai = 'nghi_trung'").all();
  assert.equal(sk.length, 1);
  assert.equal(sk[0].viec_id, r.id);
  assert.match(sk[0].noi_dung, new RegExp(`#${cu}`));
});

test('nghi trùng: việc khác hẳn thì không gắn cờ', async () => {
  const { db, env } = moiTruong();
  themSan(db, 'Gửi hợp đồng cho đối tác');
  const r = await themViec(env, 'tc1', { tieu_de: 'Chuẩn bị phòng học cho khóa Marketing' });
  assert.equal(r.trung, false);
  assert.equal(r.nghi_trung, undefined);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM viec_su_kien WHERE loai = 'nghi_trung'").get().n, 0);
});

test('timNghiTrung: bỏ việc đã xong và việc khác dự án', () => {
  const ds = [
    { id: 1, tieu_de: 'Gửi hợp đồng cho đối tác', trang_thai: 'xong' },
    { id: 2, tieu_de: 'Gửi hợp đồng cho đối tác', trang_thai: 'mo', du_an_id: 5 },
  ];
  const t = 'Gửi bản hợp đồng đã ký cho phòng kế toán';
  assert.equal(timNghiTrung(t, ds, null, 6), null);
  assert.equal(timNghiTrung(t, ds, null, 5)?.id, 2);
  assert.equal(timNghiTrung(t, ds, null, null)?.id, 2);
});

test('thêm tay trùng việc đang mở: cảnh báo kèm danh sách việc giống, không chặn', async () => {
  const { db, env } = moiTruong();
  const cu = themSan(db, 'Gửi báo giá cho chị Lan');
  const giong = await viecGiongKhiThemTay(env, 'tc1', 'Gửi báo giá cho chị Lan');
  assert.equal(giong.length, 1);
  assert.equal(giong[0].id, cu);
  assert.deepEqual(await viecGiongKhiThemTay(env, 'tc1', 'Dọn kho thiết bị'), []);
});

test('vòng học: việc bị hủy sau khi bị gắn cờ nghi trùng thì dòng học ghi rõ, việc hủy thường thì không', async () => {
  const { db, env } = moiTruong();
  db.exec("INSERT INTO tin_nhan (id, to_chuc_id, nguon, ma_goc, noi_dung, thoi_diem, tao_luc) VALUES (1,'tc1','zalo','m1','Gửi bản hợp đồng đã ký','x','x')");
  db.exec("INSERT INTO viec (id, to_chuc_id, tieu_de, trang_thai, tin_nhan_id, nguon, tao_luc, cap_nhat_luc) VALUES (1,'tc1','Gửi bản hợp đồng đã ký','huy',1,'zalo','x','x'),(2,'tc1','Việc huỷ thường','huy',1,'zalo','x','x')");
  const luc = bay();
  const ev = db.prepare("INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, noi_dung, luc) VALUES ('tc1', ?, ?, ?, ?)");
  ev.run(1, 'nghi_trung', 'Có thể trùng việc #9 "Gửi hợp đồng cho đối tác" (giống 62%)', luc);
  ev.run(1, 'huy', 'Gửi bản hợp đồng đã ký', luc);
  ev.run(2, 'huy', 'Việc huỷ thường', luc);
  const ds = await docViecDaSua(env, 'tc1');
  assert.equal(ds.length, 2);
  const co = ds.find((d) => d.startsWith('- Hủy việc: "Gửi bản hợp đồng đã ký"'));
  const khong = ds.find((d) => d.startsWith('- Hủy việc: "Việc huỷ thường"'));
  assert.match(co, /từng bị gắn cờ nghi trùng: "Có thể trùng việc #9/);
  assert.doesNotMatch(khong, /nghi trùng/);
});

test.todo('nghi trùng: người dùng bấm gộp hoặc giữ cả hai thì ghi sự kiện cho vòng học (cần giao diện, làm ở bước sau)');

// ---- Giao diện: cờ nghi trùng trong danh sách việc, giữ cả hai, gộp ----
import { xuLyApi } from '../src/api.js';

const phien = { email: 'a@vi-du.vn', nguoi_dung: { id: 'nd' }, to_chuc: { id: 'tc1', vai_tro: 'chu' }, cac_to_chuc: [{ id: 'tc1' }] };
async function goiApi(env, duong, tuyChon = {}) {
  const url = new URL(`http://x${duong}`);
  const kq = await xuLyApi(new Request(url, tuyChon), env, phien, url);
  return { ma: kq.status, du: await kq.json() };
}

test('danh sách việc có nghi_trung; giữ cả hai thì cờ biến mất, chỉ gọi được khi đang có cờ', async () => {
  const { db, env } = moiTruong();
  const cu = themSan(db, 'Gửi hợp đồng cho đối tác');
  const moi = (await themViec(env, 'tc1', { tieu_de: 'Gửi bản hợp đồng đã ký cho phòng kế toán' })).id;
  const ds = (await goiApi(env, '/api/viec')).du.viec;
  assert.match(ds.find((v) => v.id === moi).nghi_trung, new RegExp(`#${cu}`));
  assert.equal(ds.find((v) => v.id === cu).nghi_trung, null);

  // Việc không có cờ: 409, việc không tồn tại: 404.
  assert.equal((await goiApi(env, `/api/viec/${cu}/giu-ca-hai`, { method: 'POST' })).ma, 409);
  assert.equal((await goiApi(env, '/api/viec/9999/giu-ca-hai', { method: 'POST' })).ma, 404);

  assert.equal((await goiApi(env, `/api/viec/${moi}/giu-ca-hai`, { method: 'POST' })).ma, 200);
  const sau = (await goiApi(env, '/api/viec')).du.viec;
  assert.equal(sau.find((v) => v.id === moi).nghi_trung, null);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM viec_su_kien WHERE loai = 'giu_ca_hai' AND viec_id = ?").get(moi).n, 1);
  // Bấm lần hai khi cờ đã gỡ: không ghi thêm.
  assert.equal((await goiApi(env, `/api/viec/${moi}/giu-ca-hai`, { method: 'POST' })).ma, 409);
});

test('gộp: hủy việc mới kèm lý do trùng thì dòng học của vòng học có cả lý do lẫn cờ nghi trùng', async () => {
  const { db, env } = moiTruong();
  themSan(db, 'Gửi hợp đồng cho đối tác');
  db.exec("INSERT INTO tin_nhan (id, to_chuc_id, nguon, ma_goc, noi_dung, thoi_diem, tao_luc) VALUES (1,'tc1','zalo','m1','Gửi bản hợp đồng đã ký','x','x')");
  const moi = (await themViec(env, 'tc1', { tieu_de: 'Gửi bản hợp đồng đã ký cho phòng kế toán' }, { tinNhanId: 1, nguon: 'zalo' })).id;
  const kq = await goiApi(env, `/api/viec/${moi}`, { method: 'PATCH', body: JSON.stringify({ trang_thai: 'huy', ly_do: 'Trùng việc #1' }) });
  assert.equal(kq.ma, 200);
  const ds = await docViecDaSua(env, 'tc1');
  assert.equal(ds.length, 1);
  assert.match(ds[0], /lý do: "Trùng việc #1"/);
  assert.match(ds[0], /từng bị gắn cờ nghi trùng/);
});

// ---- Bổ sung 26/12/2026 theo vòng phản biện: số thứ tự, tên riêng, tin gửi sau buổi họp, gộp mang theo ngày giờ ----

const MAI = congNgay(ngayVN(), 1);
const KIA = congNgay(ngayVN(), 3);
// Một việc đang mở (cu) rồi một tin (moi) cùng nhóm Zalo. Trả kết quả, việc cũ sau đó và số việc.
async function thuTin(cu, moi, { thoiDiem = bay(), hanRo = true } = {}) {
  const { db, env } = moiTruong();
  db.prepare("INSERT INTO tin_nhan (id, to_chuc_id, nguon, ma_goc, nhom, noi_dung, thoi_diem, tao_luc) VALUES (1, 'tc1', 'zalo', 'a', 'Phòng', 'x', ?, 'x'), (2, 'tc1', 'zalo', 'b', 'Phòng', 'x', ?, 'x')").run(ngayTruoc(5), thoiDiem);
  const id = themSan(db, cu.tieu_de, { taoLuc: ngayTruoc(4), trangThai: cu.trang_thai, xongLuc: cu.xong_luc });
  db.prepare('UPDATE viec SET han_ngay = ?, gio_hen = ?, tin_nhan_id = 1 WHERE id = ?').run(cu.han_ngay || null, cu.gio_hen || null, id);
  const r = await themViec(env, 'tc1', moi, { tinNhanId: 2, hanRo });
  return { db, env, id, r, cu: { ...db.prepare('SELECT han_ngay, gio_hen, trang_thai FROM viec WHERE id = ?').get(id) }, so: dem(db) };
}

test('hai tên chỉ khác số thứ tự hoặc tên riêng là hai việc; số của ngày giờ thì không tính', async () => {
  for (const [a, b] of [['Phỏng vấn ứng viên 1', 'Phỏng vấn ứng viên 2'], ['Gặp cô Hoa ở phòng Đào tạo', 'Gặp cô Hà ở phòng Đào tạo'], ['Gửi báo giá cho chị Lan', 'Gửi báo giá cho chị Loan'],
    ['Nộp báo cáo quý 3/2026', 'Nộp báo cáo quý 4/2026'], ['Họp giao ban tuần 51', 'Họp giao ban tuần 52'], ['Rà soát quy trình số 12 của phòng', 'Rà soát quy trình số 13 của phòng'],
    ['Họp giao ban tuần', 'Họp giao ban tháng'], ['Họp giao ban Khoa Toán', 'Họp giao ban Khoa Nhạc']]) {
    const t = await thuTin({ tieu_de: a, han_ngay: MAI, gio_hen: '09:00' }, { tieu_de: b, han_ngay: KIA, gio_hen: '14:00' });
    assert.deepEqual([t.r.trung, t.so, t.cu.han_ngay, t.cu.gio_hen], [false, 2, MAI, '09:00'], `${a} / ${b}`);
  }
  for (const [a, b] of [['Họp giao ban khoa 9h', 'Họp giao ban khoa 14h'], ['Họp giao ban thứ Hai', 'Họp giao ban thứ Ba'], ['Nộp báo cáo quý trước 28/12', 'Nộp báo cáo quý trước 30/12'], ['Họp giao ban tuần 52', 'Họp giao ban tuần'],
    ['Họp giao ban khoa', 'HỌP GIAO BAN KHOA'], ['Gặp cô Hoa', 'Gặp cô Hòa'], ['Gặp cô Nguyễn Thị Hoa', 'Gặp cô Thị Hoa'], ['Họp với Phòng Đào tạo', 'Họp với phòng đào tạo'],
    ['Gửi báo cáo tổng kết học kỳ cho khoa', 'Nộp báo cáo tổng kết học kỳ cho khoa'], ['HỌP GIAO BAN KHOA TOÁN SỚM', 'HỌP GIAO BAN KHOA TOÁN MUỘN']]) { // chữ đầu câu, tên viết hoa cả câu: không phải tên riêng
    const t = await thuTin({ tieu_de: a, han_ngay: MAI, gio_hen: '09:00' }, { tieu_de: b, han_ngay: KIA, gio_hen: '14:00' });
    assert.deepEqual([t.r.trung, t.so, t.cu.han_ngay, t.cu.gio_hen], [true, 1, KIA, '14:00'], `${a} / ${b}`);
  }
  // Đổi phòng: đúng ngày và giờ đó thì vẫn là cuộc cũ.
  const phong = await thuTin({ tieu_de: 'Họp giao ban khoa phòng 501', han_ngay: MAI, gio_hen: '09:00' }, { tieu_de: 'Họp giao ban khoa phòng 302', han_ngay: MAI, gio_hen: '09:00' });
  assert.deepEqual([phong.r.trung, phong.so], [true, 1]);
});

test('số phòng không phải số thứ tự: một bên ghi phòng thì so như thường; hai bên khác phòng thì là việc mới, gắn cờ có thể trùng', async () => {
  const cu = { tieu_de: 'Họp giao ban tuần Trung tâm', han_ngay: MAI, gio_hen: '09:00' };
  const mot = await thuTin(cu, { tieu_de: 'Họp giao ban tuần Trung tâm P301', han_ngay: KIA, gio_hen: '14:00' });
  assert.equal(mot.r.trung, true);
  const kieu = await thuTin(cu, { tieu_de: 'Họp giao ban Trung tâm tại phòng 301', han_ngay: KIA, gio_hen: '14:00' });
  assert.equal(kieu.r.trung, true, 'chữ "tuần" bên này và số phòng bên kia không phải hai số thứ tự');
  const hai = await thuTin({ ...cu, tieu_de: 'Họp giao ban tuần Trung tâm P201' }, { tieu_de: 'Họp giao ban tuần Trung tâm P301', han_ngay: KIA, gio_hen: '14:00' });
  assert.deepEqual([hai.r.trung, hai.r.nghi_trung?.id], [false, hai.id]);
  // "Lớp A301", "học phần M101" là mã lớp, mã môn: khác mã là hai cuộc, dù họp cùng một phòng.
  for (const [a, b] of [['Họp phụ huynh lớp A301 phòng 501', 'Họp phụ huynh lớp A302 phòng 501'], ['Họp học phần M101 phòng 501', 'Họp học phần M102 phòng 501']]) assert.equal((await thuTin({ ...cu, tieu_de: a }, { tieu_de: b, han_ngay: MAI, gio_hen: '10:00' })).r.trung, false, b);
});

test('khác tên riêng mà giống gần hết thì gắn cờ có thể trùng; khác số thứ tự thì không gắn', async () => {
  const ten = await thuTin({ tieu_de: 'Họp với NIX về bảng hỏi', han_ngay: MAI, gio_hen: '09:00' }, { tieu_de: 'Họp với NixLab về bảng hỏi', han_ngay: MAI, gio_hen: '14:00' });
  assert.equal(ten.r.nghi_trung?.id, ten.id);
  const so = await thuTin({ tieu_de: 'Phỏng vấn ứng viên 1', han_ngay: MAI, gio_hen: '09:00' }, { tieu_de: 'Phỏng vấn ứng viên 2', han_ngay: MAI, gio_hen: '10:00' });
  assert.equal(so.r.nghi_trung, undefined);
});

test('tin gửi sau khi cuộc họp đã diễn ra, cùng ngày mà không nói giờ, là cuộc khác; gửi trước giờ họp thì là lời nhắc', async () => {
  const homQua = ngayVN(ngayTruoc(1));
  const luc = (gio) => new Date(`${homQua}T${gio}:00+07:00`).toISOString();
  const cu = { tieu_de: 'Họp khoa', han_ngay: homQua, gio_hen: '08:00' };
  const sau = await thuTin(cu, { tieu_de: 'Họp khoa', han_ngay: homQua }, { thoiDiem: luc('09:30') });
  assert.deepEqual([sau.r.trung, sau.so], [false, 2]);
  const truoc = await thuTin(cu, { tieu_de: 'Họp khoa', han_ngay: homQua }, { thoiDiem: luc('07:30') });
  assert.deepEqual([truoc.r.trung, truoc.so], [true, 1]);
  const noiBuoi = await thuTin(cu, { tieu_de: 'Họp khoa', han_ngay: homQua, buoi: 'sang' }, { thoiDiem: luc('09:30') }); // "sáng nay họp khoa": vẫn là cuộc đó
  assert.deepEqual([noiBuoi.r.trung, noiBuoi.so], [true, 1]);
});

test('tin nhắc chuyện của một ngày đã qua: giờ trong tin không thành giờ mới của cuộc đang chờ', async () => {
  const homQua = congNgay(ngayVN(), -1);
  const cu = { tieu_de: 'Họp khoa', han_ngay: MAI, gio_hen: '09:00' };
  const qua = await thuTin(cu, { tieu_de: 'Họp khoa', han_ngay: homQua, gio_hen: '14:00' });
  assert.deepEqual([qua.cu.han_ngay, qua.cu.gio_hen, qua.so], [MAI, '09:00', 1]);
  const chuaCoHan = await thuTin({ tieu_de: 'Họp khoa' }, { tieu_de: 'Họp khoa', han_ngay: homQua, gio_hen: '14:00' });
  assert.deepEqual([chuaCoHan.cu.han_ngay, chuaCoHan.cu.gio_hen], [null, null]);
  assert.deepEqual(doiHanKhiTrung({ han_ngay: homQua, gio_hen: '09:00' }, { han_ngay: homQua, gio_hen: '14:00' }), { han_ngay: homQua, gio_hen: '14:00' }, 'nói lại giờ của chính ngày đó');
  // Ngày do AI tự đặt (tin không nêu ngày) thì giờ trong tin vẫn là giờ mới.
  const tuDat = await thuTin(cu, { tieu_de: 'Họp khoa', han_ngay: homQua, gio_hen: '14:00' }, { hanRo: false });
  assert.deepEqual([tuDat.cu.han_ngay, tuDat.cu.gio_hen], [MAI, '14:00']);
});

test('chữ của cờ nghi trùng nêu ngày giờ và tình trạng của việc kia', async () => {
  const t = await thuTin({ tieu_de: 'Gửi hợp đồng cho đối tác', han_ngay: '2099-12-30', gio_hen: '09:00' }, { tieu_de: 'Gửi bản hợp đồng đã ký cho phòng kế toán' });
  assert.match(t.db.prepare("SELECT noi_dung FROM viec_su_kien WHERE loai = 'nghi_trung'").get().noi_dung, /^Có thể trùng việc #1 "Gửi hợp đồng cho đối tác", 09:00 30\/12 \(giống \d+%\)$/);
  // Cuộc vừa xong hôm qua, còn tin nói về lần sau của một cuộc khác giống hơn, đã xong từ 20 ngày trước.
  const { db, env } = moiTruong();
  const homQua = congNgay(ngayVN(), -1);
  const dat = db.prepare("UPDATE viec SET han_ngay = ?, gio_hen = '15:00' WHERE id = ?");
  dat.run(homQua, themSan(db, 'Gặp cô Hoa ở phòng Đào tạo', { trangThai: 'xong', xongLuc: bay(), taoLuc: ngayTruoc(4) }));
  dat.run(congNgay(ngayVN(), -20), themSan(db, 'Gặp cô Hoa phòng Đào tạo', { trangThai: 'xong', xongLuc: ngayTruoc(20), taoLuc: ngayTruoc(25) }));
  await themViec(env, 'tc1', { tieu_de: 'Gặp cô Hoa phòng Đào tạo', han_ngay: homQua, gio_hen: '14:00' });
  const [, d, th] = /-(\d+)-(\d+)$/.exec(homQua);
  assert.match(db.prepare("SELECT noi_dung FROM viec_su_kien WHERE loai = 'nghi_trung'").get().noi_dung, new RegExp(`^Có thể trùng việc đã xong #1 "Gặp cô Hoa ở phòng Đào tạo", 15:00 ${th}/${d} \\(giống \\d+%\\)$`));
});

test('việc của tổ chức khác không bao giờ được so trùng, kể cả khi trùng hệt tên và ngày giờ', async () => {
  const { db, env } = moiTruong();
  db.exec("INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('tc2', 'K', '2026-01-01')");
  const v = { tieu_de: 'Họp giao ban khoa', han_ngay: MAI, gio_hen: '09:00' };
  const a = await themViec(env, 'tc2', v);
  const b = await themViec(env, 'tc1', v);
  assert.deepEqual([a.trung, b.trung, b.nghi_trung, dem(db)], [false, false, undefined, 2]);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM viec_su_kien WHERE to_chuc_id = 'tc2' AND loai <> 'tao'").get().n, 0);
});

// Tin gốc không nói rõ 15h là giờ hẹn ("phòng họp 2 mở cửa đến 15h"): khi gộp tin vẫn coi là cuộc hẹn, không thì tin mới bị nuốt hay cuộc khác bị đổi giờ.
test('cuộc hẹn đã xong mà tin gốc không rõ giờ hẹn: tin xin thêm một buổi là việc mới; cuộc khác đang chờ tên gần giống giữ nguyên ngày giờ', async () => {
  const { db, env } = moiTruong();
  const tin = (id, noi) => db.prepare("INSERT INTO tin_nhan (id, to_chuc_id, nguon, ma_goc, nhom, noi_dung, thoi_diem, tao_luc) VALUES (?1, 'tc1', 'zalo', 'g' || ?1, 'Phòng', ?2, ?3, 'x')").run(id, noi, bay());
  const them = (v, tinNhanId, hanRo = true) => themViec(env, 'tc1', v, { tinNhanId, hanRo });
  tin(1, 'Phòng họp 2 mở cửa đến 15h'); tin(2, 'Họp dự án Hòa Lạc với tư vấn lúc 10h nhé'); tin(3, 'Họp dự án Hòa Lạc với nhà thầu lần nữa nhé');
  const a = await them({ tieu_de: 'Họp dự án Hòa Lạc với nhà thầu', han_ngay: congNgay(ngayVN(), -1), gio_hen: '15:00' }, 1);
  db.prepare("UPDATE viec SET trang_thai = 'xong', xong_luc = ?, tao_luc = ? WHERE id = ?").run(bay(), ngayTruoc(2), a.id);
  const b = await them({ tieu_de: 'Họp dự án Hòa Lạc với tư vấn', han_ngay: MAI, gio_hen: '10:00' }, 2);
  const lanSau = await them({ tieu_de: 'Họp dự án Hòa Lạc với nhà thầu', han_ngay: KIA, gio_hen: '09:00' }, 3);
  assert.deepEqual([b.trung, lanSau.trung], [false, false]);
  assert.deepEqual({ ...db.prepare('SELECT han_ngay, gio_hen FROM viec WHERE id = ?').get(b.id) }, { han_ngay: MAI, gio_hen: '10:00' });
  db.prepare('DELETE FROM viec WHERE id <> ?').run(a.id);
  assert.equal((await them({ tieu_de: 'Họp dự án Hòa Lạc với nhà thầu' }, 3, false)).trung, false);
});

test('bấm Gộp: ngày giờ mới chuyển sang việc cũ đang mở, việc mới hủy kèm số việc cũ; việc cũ đã xong thì chỉ hủy', async () => {
  const dung = async (trangThai) => {
    const t = await thuTin({ tieu_de: 'Gửi hợp đồng cho đối tác', han_ngay: MAI, gio_hen: '09:00' }, { tieu_de: 'Gửi bản hợp đồng đã ký cho phòng kế toán', han_ngay: KIA, gio_hen: '14:00' });
    if (trangThai !== 'mo') t.db.prepare('UPDATE viec SET trang_thai = ? WHERE id = ?').run(trangThai, t.id);
    const kq = await goiApi(t.env, `/api/viec/${t.r.id}/gop`, { method: 'POST' });
    const doc = (id) => ({ ...t.db.prepare('SELECT trang_thai, han_ngay, gio_hen FROM viec WHERE id = ?').get(id) });
    return { ...t, kq, viecCu: doc(t.id), viecMoi: doc(t.r.id) };
  };
  const mo = await dung('mo');
  assert.equal(mo.kq.ma, 200);
  assert.deepEqual(mo.kq.du, { ok: true, viec_id: mo.id, tieu_de: 'Gửi hợp đồng cho đối tác', truoc: { han_ngay: MAI, gio_hen: '09:00', buoi: null } });
  assert.deepEqual([mo.viecCu, mo.viecMoi.trang_thai], [{ trang_thai: 'mo', han_ngay: KIA, gio_hen: '14:00' }, 'huy']);
  assert.match(mo.db.prepare("SELECT ly_do FROM viec_su_kien WHERE loai = 'huy' AND viec_id = ?").get(mo.r.id).ly_do, new RegExp(`^Trùng việc #${mo.id}$`));
  assert.equal(mo.db.prepare("SELECT noi_dung FROM viec_su_kien WHERE loai = 'tin_trung' AND viec_id = ?").get(mo.id)?.noi_dung, `Gộp việc #${mo.r.id} vào việc này: Gửi bản hợp đồng đã ký cho phòng kế toán`);
  const xong = await dung('xong');
  assert.deepEqual([xong.kq.ma, xong.kq.du.truoc, xong.viecCu, xong.viecMoi.trang_thai], [200, null, { trang_thai: 'xong', han_ngay: MAI, gio_hen: '09:00' }, 'huy']);
  const huy = await dung('huy'); // việc kia đã bị hủy: gộp vào là mất cả hai
  assert.deepEqual([huy.kq.ma, huy.viecMoi.trang_thai], [409, 'mo']);
  // Không có cờ, đã đóng, hoặc của tổ chức khác thì không làm gì.
  assert.equal((await goiApi(mo.env, `/api/viec/${mo.id}/gop`, { method: 'POST' })).ma, 409);
  assert.equal((await goiApi(mo.env, `/api/viec/${mo.r.id}/gop`, { method: 'POST' })).ma, 404);
  const khac = await thuTin({ tieu_de: 'Gửi hợp đồng cho đối tác', han_ngay: MAI }, { tieu_de: 'Gửi bản hợp đồng đã ký cho phòng kế toán', han_ngay: KIA });
  khac.db.exec(`INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('tc2', 'K', '2026-01-01'); UPDATE viec SET to_chuc_id = 'tc2' WHERE id = ${khac.id}`);
  assert.equal((await goiApi(khac.env, `/api/viec/${khac.r.id}/gop`, { method: 'POST' })).ma, 409, 'việc kia thuộc tổ chức khác');
  assert.deepEqual(khac.db.prepare('SELECT trang_thai, han_ngay FROM viec ORDER BY id').all().map((v) => ({ ...v })), [{ trang_thai: 'mo', han_ngay: MAI }, { trang_thai: 'mo', han_ngay: KIA }]);
  khac.db.exec("UPDATE viec SET to_chuc_id = 'tc2'");
  assert.equal((await goiApi(khac.env, `/api/viec/${khac.r.id}/gop`, { method: 'POST' })).ma, 404);
});

test('bấm Gộp rồi Hoàn tác (hai lệnh như trang web gửi): cả hai việc về đúng ngày giờ cũ', async () => {
  const t = await thuTin({ tieu_de: 'Gửi hợp đồng cho đối tác', han_ngay: MAI, gio_hen: '09:00' }, { tieu_de: 'Gửi bản hợp đồng đã ký cho phòng kế toán', han_ngay: KIA, gio_hen: '14:00' });
  const { du } = await goiApi(t.env, `/api/viec/${t.r.id}/gop`, { method: 'POST' });
  for (const [id, than] of [[t.r.id, { trang_thai: 'mo' }], [du.viec_id, du.truoc]]) assert.equal((await goiApi(t.env, `/api/viec/${id}`, { method: 'PATCH', body: JSON.stringify(than) })).ma, 200);
  assert.deepEqual(t.db.prepare('SELECT trang_thai, han_ngay, gio_hen, buoi FROM viec ORDER BY id').all().map((v) => Object.values(v)), [['mo', MAI, '09:00', null], ['mo', KIA, '14:00', null]]);
});
