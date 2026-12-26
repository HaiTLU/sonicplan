// Ca kiểm thử chống trùng việc (05/11/2026): hành vi giữ nguyên và trạng thái "nghi trùng" thêm ở bước 2. Chạy: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { d1, dungCsdl } from './csdl-thu.js';
import { docViecDaSua, khacDuAn, themViec, timNghiTrung, timTrung, viecGiongKhiThemTay } from '../src/viec.js';
import { doGiong, ngayVN } from '../src/tien-ich.js';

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

test('khác dự án: cùng tiêu đề nhưng hai dự án khác nhau thì tạo việc riêng', async () => {
  const { db, env } = moiTruong();
  db.exec("INSERT INTO du_an (to_chuc_id, ten, tao_luc) VALUES ('tc1', 'A', 'x'), ('tc1', 'B', 'x')");
  const [a, b] = db.prepare('SELECT id FROM du_an ORDER BY id').all().map((r) => r.id);
  const id = themSan(db, 'Rà soát hợp đồng nhà cung cấp');
  db.prepare('UPDATE viec SET du_an_id = ? WHERE id = ?').run(a, id);
  const r = await themViec(env, 'tc1', { tieu_de: 'Rà soát hợp đồng nhà cung cấp' }, { duAnId: b });
  assert.equal(r.trung, false);
  assert.equal(dem(db), 2);
  // Cùng dự án, hoặc một bên chưa có dự án, thì vẫn trùng như cũ.
  assert.equal((await themViec(env, 'tc1', { tieu_de: 'Rà soát hợp đồng nhà cung cấp' }, { duAnId: a })).trung, true);
  assert.equal((await themViec(env, 'tc1', { tieu_de: 'Rà soát hợp đồng nhà cung cấp' })).trung, true);
});

test('khacDuAn: chỉ khác khi cả hai bên đều có dự án', () => {
  assert.equal(khacDuAn(1, 2), true);
  assert.equal(khacDuAn(1, 1), false);
  assert.equal(khacDuAn(null, 2), false);
  assert.equal(khacDuAn(1, undefined), false);
});

test('trùng việc vừa xong trong 3 ngày: không tạo mới, để lại dấu trong lịch sử việc cũ', async () => {
  const { db, env } = moiTruong();
  const id = themSan(db, 'Nộp báo cáo kinh phí quý 3', { trangThai: 'xong', xongLuc: ngayTruoc(1) });
  const r = await themViec(env, 'tc1', { tieu_de: 'Nộp báo cáo kinh phí quý 3', han_ngay: '2099-01-01' });
  assert.deepEqual(r, { id, trung: true, trung_xong: true });
  assert.equal(dem(db), 1);
  const sk = db.prepare("SELECT viec_id, noi_dung FROM viec_su_kien WHERE loai = 'tin_trung_xong'").all();
  assert.equal(sk.length, 1);
  assert.equal(sk[0].viec_id, id);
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
    assert.equal(r.nghi_trung?.id, m.b, 'gắn cờ để người dùng gộp nếu thật là một cuộc');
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
