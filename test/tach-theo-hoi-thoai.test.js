// Tách việc theo từng cuộc trò chuyện: mỗi lượt AI chỉ đọc tin của một cuộc, kèm tin trước của chính cuộc đó. Chạy: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { d1, dungCsdl } from './csdl-thu.js';
import { loiNhacTachViec } from '../src/ai.js';
import { tachViecChoToChuc, xuLyVanBanTrucTiep } from '../src/viec.js';
import { congNgay, ngayVN } from '../src/tien-ich.js';
import { docViecMo } from '../src/viec-qua-gio.js';

function moiTruong() {
  const db = dungCsdl();
  db.exec("INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('tc1', 'T', '2026-01-01')");
  const goi = [];
  const AI = { run: async (_m, { messages }) => { goi.push(messages[1].content); return { response: '{"viec":[]}' }; } };
  return { db, goi, env: { CSDL: d1(db), AI } };
}

const them = (db, { nguoi, nhom = null, ten = null, ma = null, noi, daTach = 0 }) => db.prepare(
  `INSERT INTO tin_nhan (to_chuc_id, nguon, ma_goc, nguoi_gui, nhom, tieu_de, noi_dung, thoi_diem, tao_luc, ma_hoi_thoai, da_tach)
   VALUES ('tc1', 'zalo', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
).run(`${Math.random()}`, nguoi, nhom, ten, noi, new Date().toISOString(), new Date().toISOString(), ma, daTach);

test('mỗi cuộc trò chuyện một lượt AI, tin mình gửi nằm cùng cuộc với người kia', async () => {
  const { db, goi, env } = moiTruong();
  them(db, { nguoi: 'Lan', ten: 'Lan', ma: 'ca-nhan:1', noi: 'anh gửi em báo giá nhé' });
  them(db, { nguoi: 'Hùng', ten: 'Hùng', ma: 'ca-nhan:2', noi: 'anh gọi lại em nhé' });
  them(db, { nguoi: 'Tôi', ten: 'Lan', ma: 'ca-nhan:1', noi: 'ok chiều a gửi' });
  them(db, { nguoi: 'Mai', nhom: 'Phòng Đào tạo', noi: 'mn nộp kế hoạch tháng' });
  const kq = await tachViecChoToChuc(env, 'tc1');
  assert.equal(kq.so_hoi_thoai, 3);
  assert.equal(kq.so_tin, 4);
  assert.equal(goi.length, 3);
  assert.match(goi[0], /báo giá/);
  assert.match(goi[0], /chiều a gửi/);
  assert.doesNotMatch(goi[0], /gọi lại/);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM tin_nhan WHERE da_tach = 1').get().n, 4);
});

test('tin trước đó chỉ lấy của chính cuộc trò chuyện', async () => {
  const { db, goi, env } = moiTruong();
  them(db, { nguoi: 'Lan', ten: 'Lan', ma: 'ca-nhan:1', noi: 'anh xem giúp em hợp đồng IPSOS', daTach: 1 });
  them(db, { nguoi: 'Hùng', ten: 'Hùng', ma: 'ca-nhan:2', noi: 'chuyện khác hẳn', daTach: 1 });
  them(db, { nguoi: 'Lan', ten: 'Lan', ma: 'ca-nhan:1', noi: 'anh đã xem chưa ạ' });
  await tachViecChoToChuc(env, 'tc1');
  assert.equal(goi.length, 1);
  assert.match(goi[0], /Tin trước đó[\s\S]*hợp đồng IPSOS/);
  assert.doesNotMatch(goi[0], /chuyện khác hẳn/);
});

// Cơ sở dữ liệu ghi giờ UTC. Đưa nguyên cho AI thì tin gửi 6 giờ sáng thứ Sáu thành 23 giờ thứ Năm, "mai" lệch một ngày.
test('giờ tin đưa cho AI là giờ Việt Nam kèm thứ trong tuần, cả tin trước đó', async () => {
  const { db, goi, env } = moiTruong();
  them(db, { nguoi: 'Lan', ten: 'Lan', ma: 'ca-nhan:1', noi: 'em gửi anh bản thảo', daTach: 1 });
  them(db, { nguoi: 'Lan', ten: 'Lan', ma: 'ca-nhan:1', noi: 'mai anh nhận xét giúp em' });
  db.exec("UPDATE tin_nhan SET thoi_diem = CASE WHEN da_tach = 1 THEN '2026-12-24T09:05:00.000Z' ELSE '2026-12-24T23:10:00.000Z' END");
  await tachViecChoToChuc(env, 'tc1');
  assert.match(goi[0], /^\[1\] Zalo thứ Sáu 2026-12-25 06:10 từ Lan/);
  assert.match(goi[0], /Tin trước đó[\s\S]*\[thứ Năm 2026-12-24 16:05 từ Lan\]/);
  assert.doesNotMatch(goi[0], /T09:05|T23:10/);
  const [he] = loiNhacTachViec([{ so: 1, nguon: 'zalo', noi_dung: 'x', thoi_diem: 'không rõ giờ' }], '2026-12-27', 'An');
  assert.match(he.content, /Hôm nay là Chủ nhật 2026-12-27 \(giờ Việt Nam\)/);
});

test('AI điền ngày gửi cho việc mà cả cuộc trò chuyện không nêu ngày thì hạn để trống; tin trước có nêu thì giữ', async () => {
  const chay = async (tinTruoc) => {
    const { db, env } = moiTruong();
    const luc = new Date().toISOString();
    env.AI.run = async () => ({ response: JSON.stringify({ viec: [{ tieu_de: 'Nhận xét bản thảo của Lan', han_ngay: ngayVN(luc), tin_so: 1, nhom: 3 }] }) });
    them(db, { nguoi: 'Lan', ten: 'Lan', ma: 'ca-nhan:1', noi: tinTruoc, daTach: 1 });
    them(db, { nguoi: 'Lan', ten: 'Lan', ma: 'ca-nhan:1', noi: 'anh nhận xét bản thảo giúp em' });
    await tachViecChoToChuc(env, 'tc1');
    return db.prepare('SELECT han_ngay FROM viec').get().han_ngay;
  };
  assert.equal(await chay('em gửi anh bản thảo'), null);
  assert.equal(await chay('hnay em phải nộp rồi ạ'), ngayVN());
});

test('tin hỏi lại việc đang trễ không đẩy hạn sang ngày AI tự đặt; tin trong cùng lô có nói ngày thì đổi', async () => {
  const chay = async (...cacTin) => {
    const { db, env } = moiTruong();
    const [tre, mai] = [congNgay(ngayVN(), -3), congNgay(ngayVN(), 1)];
    db.prepare("INSERT INTO viec (id, to_chuc_id, tieu_de, han_ngay, trang_thai, nguon, tao_luc, cap_nhat_luc) VALUES (1, 'tc1', 'Gửi báo giá cho chị Lan', ?, 'mo', 'zalo', ?, 'x')").run(tre, new Date().toISOString());
    env.AI.run = async () => ({ response: JSON.stringify({ viec: [{ tieu_de: 'Gửi báo giá cho chị Lan', han_ngay: mai, tin_so: cacTin.length, nhom: 3 }] }) });
    for (const noi of cacTin) them(db, { nguoi: 'Lan', ten: 'Lan', ma: 'ca-nhan:1', noi });
    await tachViecChoToChuc(env, 'tc1');
    const ds = db.prepare('SELECT han_ngay FROM viec').all();
    assert.equal(ds.length, 1);
    return ds[0].han_ngay === tre ? 'giữ' : ds[0].han_ngay === mai ? 'đổi' : ds[0].han_ngay;
  };
  assert.equal(await chay('anh gửi báo giá cho em chưa ạ'), 'giữ');
  assert.equal(await chay('mai anh gửi báo giá cho em nhé'), 'đổi');
  assert.equal(await chay('để mai nhé anh', 'anh gửi báo giá cho em'), 'đổi');
});

test('đoạn chat hẹn lên gặp chưa có giờ: tin vẫn tới AI, việc "chờ liên hệ" được lưu, không có giờ', async () => {
  const { db, goi, env } = moiTruong();
  env.AI.run = async (_m, { messages }) => {
    goi.push(messages[1].content);
    return { response: JSON.stringify({ viec: [{ tieu_de: 'Gặp anh Hùng Vụ KHTC (chờ cô liên hệ, giờ chưa chốt)', han_ngay: '2026-10-19', gio_hen: null, ghi_chu: 'Cô Hoa nói chiều lên gặp vì Vụ ĐH và KHCN gửi hết rồi', tin_so: 1, nhom: 3, chua_chac: { loai: 'gio', cau_hoi: 'Mấy giờ gặp anh Hùng?', lua_chon: ['14:00', '15:00'] } }] }) };
  };
  for (const [nguoi, noi] of [['Cô Hoa', 'có khi chiều lên gặp Hùng Anh Vụ KHTC vì Vụ ĐH và KHCN gửi hết rồi'], ['Tôi', 'Vâng ạ'], ['Tôi', 'Mấy h đi ạ'], ['Cô Hoa', 'để cô liên hệ đã']]) {
    them(db, { nguoi, ten: 'Cô Hoa', ma: 'ca-nhan:9', noi });
  }
  const kq = await tachViecChoToChuc(env, 'tc1');
  assert.equal(goi.length, 1);
  assert.match(goi[0], /gặp Hùng Anh Vụ KHTC[\s\S]*Vâng ạ[\s\S]*Mấy h đi ạ[\s\S]*để cô liên hệ đã/);
  const v = db.prepare('SELECT tieu_de, han_ngay, gio_hen FROM viec').all();
  assert.equal(v.length, 1);
  assert.match(v[0].tieu_de, /Gặp anh Hùng Vụ KHTC/);
  assert.equal(v[0].han_ngay, '2026-10-19');
  assert.ok(!v[0].gio_hen);
  assert.equal(kq.so_viec, 1);
});

test('tin kế hoạch đi gặp đứng một mình: AI đưa vào phan_van thì có ô hỏi Telegram, không bị bỏ im lặng', async () => {
  const { db, env } = moiTruong();
  env.AI.run = async () => ({ response: JSON.stringify({ viec: [], phan_van: [{ tieu_de: 'Gặp anh Hùng Vụ KHTC chiều nay', tin_so: 1, han_ngay: '2026-10-19', ghi_chu: 'Cô Hoa nói chiều lên gặp' }] }) });
  them(db, { nguoi: 'Cô Hoa', ten: 'Cô Hoa', ma: 'ca-nhan:9', noi: 'có khi chiều lên gặp Hùng Anh Vụ KHTC vì Vụ ĐH và KHCN gửi hết rồi' });
  await tachViecChoToChuc(env, 'tc1');
  const hoi = db.prepare('SELECT COUNT(*) AS n FROM cau_hoi_ai').get().n;
  assert.equal(hoi, 1);
});

// Hạn chót hay nằm ngoài tin gốc của việc: ở tin gửi ngay sau, hoặc ở câu nhắn thẳng cho bot (tin này không được lưu).
test('hạn chót nêu ở tin khác trong cuộc trò chuyện hay ở câu nhắn bot: qua giờ thì việc vẫn còn trong danh sách', async () => {
  const mai = congNgay(ngayVN(), 1);
  const hen = { tieu_de: 'Gặp cô Hoa ở phòng Đào tạo', han_ngay: mai, gio_hen: '17:00', tin_so: 1 };
  const conLai = async (viec, noi, { bot = false, coSan = false } = {}) => {
    const { db, env } = moiTruong();
    env.AI.run = async () => ({ response: JSON.stringify({ viec: [viec] }) });
    if (coSan) db.prepare("INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, han_ngay, gio_hen, tao_luc, cap_nhat_luc) VALUES ('tc1', 'Gặp cô Hoa ở phòng Đào tạo', 'mo', ?, ?, ?, 'x')").run(coSan.han_ngay || null, coSan.gio_hen || null, new Date().toISOString());
    if (bot) await xuLyVanBanTrucTiep(env, 'tc1', { nguon: 'telegram', noi_dung: noi[0] });
    else { for (const n of noi) them(db, { nguoi: 'Lan', ten: 'Lan', ma: 'ca-nhan:1', noi: n }); await tachViecChoToChuc(env, 'tc1'); }
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM viec WHERE han_ngay = ?').get(mai).n, 1, noi.join(' | '));
    return (await docViecMo(env, 'tc1', `${congNgay(mai, 1)}T01:00:00.000Z`)).length;
  };
  for (const coSan of [false, {}, { han_ngay: mai, gio_hen: '17:00' }]) { // chưa có việc; có việc chưa có hạn; có việc đã đúng ngày giờ đó
    assert.equal(await conLai(hen, ['Nhắc anh ngày mai gặp cô Hoa ở phòng Đào tạo trước 17h'], { bot: true, coSan }), 1, 'câu nhắn bot');
    assert.equal(await conLai(hen, ['Nhắc anh 17h ngày mai gặp cô Hoa ở phòng Đào tạo'], { bot: true, coSan }), 0, 'giờ hẹn thật thì vẫn là cuộc hẹn đã qua');
  }
  assert.equal(await conLai(hen, ['Anh gặp cô Hoa ở phòng Đào tạo giúp em nhé', 'Trước 17h ngày mai ạ, cô cần chữ ký']), 1, 'hạn ở tin sau');
  assert.equal(await conLai({ ...hen, gio_hen: null, buoi: 'chieu' }, ['Anh gặp cô Hoa ở phòng Đào tạo giúp em nhé', 'Hạn chót chiều mai ạ']), 1, 'hạn theo buổi');
  assert.equal(await conLai(hen, ['17h ngày mai anh gặp cô Hoa ở phòng Đào tạo nhé', 'À anh nộp giúp em báo cáo trước 17h ngày mai luôn ạ']), 0, 'hạn của việc khác');
  // Tin gốc đã nói rõ giờ hẹn, hoặc có tin khác nói giờ đó như giờ hẹn, thì hạn của việc khác không gán sang.
  assert.equal(await conLai(hen, ['17h ngày mai anh gặp cô Hoa ở phòng Đào tạo nhé', 'Báo cáo tuần hạn 17h ngày mai ạ']), 0, 'hạn của việc khác, không có chữ trước');
  assert.equal(await conLai({ ...hen, tin_so: 2 }, ['Cô Hoa rảnh 17h ngày mai', 'Anh gặp cô Hoa ở phòng Đào tạo nhé', 'Tờ trình phải nộp trước 17h ngày mai ạ']), 0, 'giờ hẹn nằm ở tin khác');
  assert.equal(await conLai({ ...hen, gio_hen: null, buoi: 'chieu' }, ['Chiều mai anh gặp cô Hoa ở phòng Đào tạo nhé', 'Hạn nộp minh chứng là chiều mai ạ']), 0, 'hạn theo buổi của việc khác');
  assert.equal(await conLai(hen, ['17h ngày mai em bận họp với cô Hoa', 'Anh gặp cô Hoa ở phòng Đào tạo trước 17h ngày mai nhé'].reverse()), 1, 'tin gốc nêu hạn thì theo tin gốc');
  assert.equal(await conLai({ ...hen, tin_so: 2 }, ['Cô Hoa rảnh 17h ngày mai', 'Anh gặp cô Hoa ở phòng Đào tạo nhé', 'Anh gặp chị Lan trước 17h ngày mai luôn ạ']), 0, 'hạn gặp người khác');
  assert.equal(await conLai(hen, ['9h ngày mai họp khoa, 17h anh gặp cô Hoa ở phòng Đào tạo nhé', 'Anh gặp chị Lan trước 17h ngày mai luôn ạ']), 0, 'tin gốc nêu nhiều giờ');
});

test('tin sau nói rõ giờ hẹn thì dòng ghi hạn chót được gỡ; tin không nói giờ, hoặc chữ người dùng tự ghi, thì giữ', async () => {
  const mai = congNgay(ngayVN(), 1);
  const chay = async (tinSau, gio, ghiChu = '') => {
    const { db, env } = moiTruong();
    const nhan = async (noi_dung, gio_hen) => {
      env.AI.run = async () => ({ response: JSON.stringify({ viec: [{ tieu_de: 'Gặp cô Hoa ở phòng Đào tạo', han_ngay: mai, gio_hen }] }) });
      await xuLyVanBanTrucTiep(env, 'tc1', { nguon: 'telegram', noi_dung });
    };
    await nhan('Trước 17h ngày mai gặp cô Hoa ở phòng Đào tạo', '17:00');
    assert.match(db.prepare('SELECT ghi_chu FROM viec').get().ghi_chu, /^\[Hạn chót\] /);
    if (ghiChu) db.prepare('UPDATE viec SET ghi_chu = ghi_chu || char(10) || ?').run(ghiChu);
    await nhan(tinSau, gio);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM viec').get().n, 1);
    return [db.prepare('SELECT ghi_chu FROM viec').get().ghi_chu, (await docViecMo(env, 'tc1', `${congNgay(mai, 1)}T01:00:00.000Z`)).length];
  };
  assert.deepEqual(await chay('Ngày mai 15h gặp cô Hoa ở phòng Đào tạo nhé', '15:00'), [null, 0]);
  assert.deepEqual(await chay('Ngày mai 17h gặp cô Hoa ở phòng Đào tạo nhé', '17:00', 'Mang theo con dấu'), ['Mang theo con dấu', 0]);
  const [giu, con] = await chay('Nhớ gặp cô Hoa ở phòng Đào tạo nhé', '17:00');
  assert.match(giu, /^\[Hạn chót\] /);
  assert.equal(con, 1);
  assert.deepEqual(await chay('Ngày mai 15h gặp cô Hoa ở phòng Đào tạo nhé', '15:00', '[Hạn chót] nộp kèm bản cứng'), ['[Hạn chót] nộp kèm bản cứng', 1]);
});

test('cuộc họp đã qua giờ không đưa cho AI để gắn tin sau buổi họp vào: gắn vào đó là mất việc', async () => {
  const { db, goi, env } = moiTruong();
  const viec = db.prepare("INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, han_ngay, gio_hen, tao_luc, cap_nhat_luc) VALUES ('tc1', ?, 'mo', ?, '09:00', '2026-01-01', 'x')");
  viec.run('Họp giao ban khoa', congNgay(ngayVN(), -1));
  viec.run('Nộp báo cáo quý', congNgay(ngayVN(), -1));
  viec.run('Họp khoa tuần sau', congNgay(ngayVN(), 7));
  them(db, { nguoi: 'Lan', ten: 'Lan', ma: 'ca-nhan:1', noi: 'Em gửi anh biên bản sau buổi họp, anh ký giúp em trước thứ Ba ạ' });
  await tachViecChoToChuc(env, 'tc1');
  assert.doesNotMatch(goi[0], /Họp giao ban khoa/);
  assert.match(goi[0], /Họp khoa tuần sau[\s\S]*Nộp báo cáo quý/, 'việc mới tạo đứng trước như cũ');
});

test('dòng ghi hạn chót chỉ có ở cuộc hẹn, và chỉ một dòng dù nhắc nhiều lần', async () => {
  const { db, env } = moiTruong();
  const o = { han_ngay: congNgay(ngayVN(), 1), gio_hen: '17:00' };
  env.AI.run = async () => ({ response: JSON.stringify({ viec: [{ tieu_de: 'Gặp cô Hoa ở phòng Đào tạo', ...o }, { tieu_de: 'Nộp phiếu khảo sát', ...o }] }) });
  for (let i = 0; i < 2; i++) await xuLyVanBanTrucTiep(env, 'tc1', { nguon: 'telegram', noi_dung: 'Trước 17h ngày mai gặp cô Hoa ở phòng Đào tạo và nộp phiếu khảo sát' });
  assert.deepEqual(db.prepare('SELECT ghi_chu FROM viec ORDER BY id').all().map((v) => (v.ghi_chu?.match(/\[Hạn chót\]/g) || []).length), [1, 0]);
});

test('việc còn phân vân mà hạn chót nằm ở tin khác: bấm Thêm thì vẫn là hạn chót', async () => {
  const { db, env } = moiTruong();
  env.AI.run = async () => ({ response: JSON.stringify({ viec: [], phan_van: [{ tieu_de: 'Gặp cô Hoa ở phòng Đào tạo', han_ngay: congNgay(ngayVN(), 1), gio_hen: '17:00', ly_do: 'chưa rõ', tin_so: 1 }] }) });
  them(db, { nguoi: 'Lan', ten: 'Lan', ma: 'ca-nhan:1', noi: 'Có khi anh gặp cô Hoa ở phòng Đào tạo ạ' });
  them(db, { nguoi: 'Lan', ten: 'Lan', ma: 'ca-nhan:1', noi: 'Trước 17h ngày mai, cô cần chữ ký' });
  await tachViecChoToChuc(env, 'tc1');
  assert.equal(JSON.parse(db.prepare('SELECT de_xuat FROM cau_hoi_ai').get().de_xuat).han_chot, true);
});

test('tin dời cuộc họp mà không nói giờ mới: giờ cũ hết đúng, việc không bị coi là đã qua lúc giờ cũ', async () => {
  const mai = congNgay(ngayVN(), 1);
  const doi = async (noi, o) => {
    const { db, env } = moiTruong();
    db.prepare("INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, han_ngay, gio_hen, tao_luc, cap_nhat_luc) VALUES ('tc1', 'Họp giao ban khoa', 'mo', ?, '09:00', ?, 'x')").run(mai, new Date().toISOString());
    env.AI.run = async () => ({ response: JSON.stringify({ viec: [{ tieu_de: 'Họp giao ban khoa', han_ngay: mai, tin_so: 1, ...o }] }) });
    them(db, { nguoi: 'Lan', ten: 'Lan', ma: 'ca-nhan:1', noi });
    await tachViecChoToChuc(env, 'tc1');
    const trua = await docViecMo(env, 'tc1', `${mai}T03:00:00.000Z`); // 10h sáng mai
    return [db.prepare('SELECT gio_hen, buoi FROM viec').all().map((v) => [v.gio_hen, v.buoi]), trua.length];
  };
  assert.deepEqual(await doi('Cuộc họp giao ban khoa 9h sáng mai dời sang chiều mai nhé cả nhà', { buoi: 'chieu' }), [[[null, 'chieu']], 1]);
  assert.deepEqual(await doi('Họp giao ban khoa sáng mai chuyển sang tối mai nhé cả nhà', {}), [[[null, null]], 1], 'hệ thống không có buổi tối: để trống giờ');
  assert.deepEqual(await doi('Họp giao ban khoa sáng mai lùi xuống 14h chiều mai nhé cả nhà', { gio_hen: '14:00' }), [[['14:00', null]], 1]);
  assert.deepEqual(await doi('Họp giao ban khoa sáng mai nhé, lịch thi dời sang chiều mai', { buoi: 'sang' }), [[['09:00', null]], 0], 'dời việc khác thì giữ giờ');
  assert.deepEqual(await doi('Chiều mai họp giao ban khoa thêm buổi nữa nhé cả nhà', { buoi: 'chieu' }), [[['09:00', null], [null, 'chieu']], 1], 'không nói dời thì là cuộc thứ hai');
});
