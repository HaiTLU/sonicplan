// Tách việc theo từng cuộc trò chuyện: mỗi lượt AI chỉ đọc tin của một cuộc, kèm tin trước của chính cuộc đó. Chạy: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { d1, dungCsdl } from './csdl-thu.js';
import { loiNhacTachViec } from '../src/ai.js';
import { cauBaoViec } from '../src/telegram.js';
import { tachViecChoToChuc, xuLyVanBanTrucTiep } from '../src/viec.js';
import { congNgay, ngayVN } from '../src/tien-ich.js';
import { GHI_HAN_CHOT, docViecMo } from '../src/viec-qua-gio.js';

function moiTruong() {
  const db = dungCsdl();
  db.exec("INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('tc1', 'T', '2026-01-01')");
  const goi = [];
  const AI = { run: async (_m, { messages }) => { goi.push(messages[1].content); return { response: '{"viec":[]}' }; } };
  return { db, goi, env: { CSDL: d1(db), AI } };
}

const them = (db, { nguoi, nhom = null, ten = null, ma = null, noi, daTach = 0, nguon = 'zalo', luc = new Date().toISOString() }) => db.prepare(
  `INSERT INTO tin_nhan (to_chuc_id, nguon, ma_goc, nguoi_gui, nhom, tieu_de, noi_dung, thoi_diem, tao_luc, ma_hoi_thoai, da_tach)
   VALUES ('tc1', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
).run(nguon, `${Math.random()}`, nguoi, nhom, ten, noi, luc, new Date().toISOString(), ma, daTach);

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

test('cuộc gọi do chính người dùng gọi đi không tới AI dù nằm chung lượt với tin thật; mọi tin của lượt vẫn ghi là đã đọc', async () => {
  const { db, goi, env } = moiTruong();
  const cuocGoi = (nguoi, kieu) => them(db, { nguoi, ten: 'Lan', ma: 'ca-nhan:1', noi: `[chat.recommended] sendBubbleMessage - Cuộc gọi ${kieu}` });
  cuocGoi('Tôi', 'thoại');
  them(db, { nguoi: 'Lan', ten: 'Lan', ma: 'ca-nhan:1', noi: 'anh gửi em báo giá nhé' });
  cuocGoi('Lan', 'nhỡ');
  assert.equal((await tachViecChoToChuc(env, 'tc1')).so_tin, 3);
  assert.equal(goi.length, 1);
  assert.match(goi[0], /báo giá[\s\S]*Cuộc gọi nhỡ/, 'người khác gọi tới thì AI vẫn đọc');
  assert.doesNotMatch(goi[0], /Cuộc gọi thoại/);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM tin_nhan WHERE da_tach = 1').get().n, 3);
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

test('tin trước đó bỏ cuộc gọi người dùng gọi đi; cuộc gọi cũng không chiếm chỗ của tám tin gần nhất', async () => {
  const { db, goi, env } = moiTruong();
  const cu = (nguoi, noi) => them(db, { nguoi, ten: 'Lan', ma: 'ca-nhan:1', noi, daTach: 1 });
  for (let i = 1; i <= 9; i++) cu('Lan', `em gửi anh bản in số ${i}`);
  for (let i = 0; i < 45; i++) cu('Tôi', '[chat.recommended] sendBubbleMessage - Cuộc gọi thoại');
  cu('Lan', '[chat.recommended] sendBubbleMessage - Cuộc gọi nhỡ');
  them(db, { nguoi: 'Lan', ten: 'Lan', ma: 'ca-nhan:1', noi: 'anh đã xem chưa ạ' });
  await tachViecChoToChuc(env, 'tc1');
  assert.doesNotMatch(goi[0], /Cuộc gọi thoại/);
  assert.match(goi[0], /Tin trước đó[\s\S]*Cuộc gọi nhỡ/, 'người khác gọi tới thì vẫn kèm');
  assert.deepEqual(goi[0].match(/bản in số \d/g), [3, 4, 5, 6, 7, 8, 9].map((i) => `bản in số ${i}`));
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

// Mã chỉ đọc được một phần các cách nói ngày. Cách chưa đọc được mà AI đã đọc ra thì vẫn là ngày mới: bỏ qua là người dùng tới họp nhầm ngày.
test('tin dời ngày bằng cách nói mã chưa đọc được: việc nhận ngày AI đọc ra; AI lấy ngày gửi mà tin không nói hôm nay thì giữ hạn', async () => {
  const nay = ngayVN();
  const [mai, sau] = [congNgay(nay, 1), congNgay(nay, 5)];
  const chay = async (noi, han, cu = mai) => {
    const { db, env } = moiTruong();
    db.prepare("INSERT INTO viec (to_chuc_id, tieu_de, han_ngay, trang_thai, nguon, tao_luc, cap_nhat_luc) VALUES ('tc1', 'Họp tổ kho sách', ?, 'mo', 'zalo', ?, 'x')").run(cu, new Date().toISOString());
    env.AI.run = async () => ({ response: JSON.stringify({ viec: [{ tieu_de: 'Họp tổ kho sách', han_ngay: han, tin_so: 1 }] }) });
    them(db, { nguoi: 'Lan', ten: 'Lan', ma: 'ca-nhan:1', noi });
    await tachViecChoToChuc(env, 'tc1');
    const ds = db.prepare('SELECT han_ngay FROM viec').all();
    assert.equal(ds.length, 1, noi);
    return ds[0].han_ngay;
  };
  const so = Number(sau.slice(8));
  for (const c of [`Họp tổ kho sách chuyển sang ngày ${so} nhé`, `Họp tổ kho sách dời qua ${so} nhé anh`, `hop to kho sach doi sang ngay ${so} nhe`, `Họp tổ kho sách mùng ${so} nhé`, 'Họp tổ kho sách lùi sang tuần sau nhé',
    'Họp tổ kho sách lùi lại 4 hôm nhé', 'Họp tổ kho sách để cuối tuần nhé', 'Họp tổ kho sách sang CN nhé', 'Họp tổ kho sách đầu tháng nhé', 'Họp tổ kho sách sau Tết dương nhé', 'Họp tổ kho sách moved to next Tuesday']) assert.equal(await chay(c, sau), sau, c);
  for (const c of ['Nay họp tổ kho sách nhé anh', 'Cuối ngày họp tổ kho sách nhé', 'hnay họp tổ kho sách luôn nhé', `Họp tổ kho sách ngày ${Number(nay.slice(8))} nhé`]) assert.equal(await chay(c, nay), nay, c);
  for (const c of ['Họp tổ kho sách anh báo mọi người chưa ạ', 'Họp tổ kho sách tuần này anh báo mọi người chưa ạ', 'Hôm trước em nhờ anh báo họp tổ kho sách, anh báo chưa ạ', 'Lâu nay chưa thấy họp tổ kho sách']) assert.equal(await chay(c, nay), mai, c);
});

// AI chỉ tự điền đúng ngày gửi (nguyên tắc 9 trong lời nhắc). Ngày khác thì AI đã đọc từ đâu đó trong cuộc trò chuyện, mã không cần đọc lại được mới tin.
test('AI đưa ngày khác ngày gửi thì việc nhận, dù mã không đọc được cách nói đó: sau lễ, ở tiêu đề thư, ở câu hỏi phía trước', async () => {
  const [mai, kia] = [congNgay(ngayVN(), 1), congNgay(ngayVN(), 6)];
  const ddmm = (n) => `${Number(n.slice(8))}/${Number(n.slice(5, 7))}`;
  const chay = async (tin, truoc = null, o = {}) => {
    const { db, env } = moiTruong();
    db.prepare("INSERT INTO viec (to_chuc_id, tieu_de, han_ngay, gio_hen, trang_thai, nguon, tao_luc, cap_nhat_luc) VALUES ('tc1', 'Họp tổ kho sách', ?, '09:00', 'mo', 'zalo', ?, 'x')").run(mai, new Date().toISOString());
    if (truoc) them(db, { nguoi: 'Lan', ten: 'Lan', ma: 'ca-nhan:1', noi: truoc, daTach: 1 });
    them(db, { nguoi: 'Lan', ten: 'Lan', ma: 'ca-nhan:1', ...tin });
    env.AI.run = async () => ({ response: JSON.stringify({ viec: [{ tieu_de: 'Họp tổ kho sách', han_ngay: kia, tin_so: 1, ...o }] }) });
    await tachViecChoToChuc(env, 'tc1');
    return db.prepare('SELECT han_ngay, gio_hen FROM viec').all().map((v) => `${v.han_ngay} ${v.gio_hen}`);
  };
  for (const c of ['Họp tổ kho sách dời sang sau lễ nhé, vẫn giờ đó', 'Họp tổ kho sách để hôm khai giảng nhé anh', 'Họp tổ kho sách đẩy lên trước giao thừa nhé']) assert.deepEqual(await chay({ noi: c }), [`${kia} 09:00`], c);
  for (const t of [`Họp tổ kho sách dời sang ${ddmm(kia)} được không anh`, `Họp tổ kho sách ${ddmm(mai)} dời sang ${ddmm(kia)} được không anh`, 'Họp tổ kho sách sáng mai để hôm khác được không, em xin lùi ít bữa']) assert.deepEqual(await chay({ noi: 'Ok em, 14h nhé' }, t, { gio_hen: '14:00' }), [`${kia} 14:00`], t);
  const thu = { nguon: 'gmail', ma: null, nguoi: 'vp@vi-du.vn', ten: `Dời lịch họp tổ kho sách sang ${ddmm(kia)}`, noi: 'Kính gửi quý thầy cô, cuộc họp được dời như tiêu đề thư. Giờ họp giữ nguyên. Trân trọng.' };
  assert.deepEqual(await chay(thu), [`${kia} 09:00`], 'ngày mới chỉ nằm ở tiêu đề thư');
  const hoi = { noi: 'Họp tổ kho sách xong chưa anh ơi' };
  assert.deepEqual([await chay(hoi), await chay(hoi, null, { tieu_de: `Họp tổ kho sách ${ddmm(kia)}` })], [[`${mai} 09:00`], [`${kia} 09:00`]], 'tin chỉ hỏi lại: chỉ nhận ngày AI ghi rõ trong tên việc');
});

test('AI đưa đúng ngày gửi: buổi nói trống, giờ của việc phải làm, giờ mới của cuộc họp là hôm nay; tin không nói gì tới hôm nay thì giữ hạn', async () => {
  const [nay, xa] = [ngayVN(), congNgay(ngayVN(), 3)];
  const chay = async (ten, gioCu, noi, o = {}, gui = '08:00') => {
    const { db, env } = moiTruong();
    db.prepare("INSERT INTO viec (to_chuc_id, tieu_de, han_ngay, gio_hen, trang_thai, nguon, tao_luc, cap_nhat_luc) VALUES ('tc1', ?, ?, ?, 'mo', 'zalo', ?, 'x')").run(ten, xa, gioCu, new Date().toISOString());
    them(db, { nguoi: 'Lan', ten: 'Lan', ma: 'ca-nhan:1', noi, luc: `${nay}T${gui}:00+07:00` });
    env.AI.run = async () => ({ response: JSON.stringify({ viec: [{ tieu_de: ten, han_ngay: nay, tin_so: 1, ...o }] }) });
    await tachViecChoToChuc(env, 'tc1');
    const ds = db.prepare('SELECT han_ngay, gio_hen, buoi FROM viec').all();
    assert.equal(ds.length, 1, noi);
    return [ds[0].han_ngay === nay ? 'nay' : ds[0].han_ngay === xa ? 'giữ' : ds[0].han_ngay, ds[0].gio_hen || ds[0].buoi].filter(Boolean).join(' ');
  };
  const viec = (noi, o) => chay('Nộp báo cáo kinh phí', null, noi, o), hop = (noi, o, gui) => chay('Họp tổ kho sách', '09:00', noi, o, gui);
  for (const [c, o, mong] of [
    ['Chiều anh nộp báo cáo kinh phí giúp em nhé', { buoi: 'chieu' }, 'nay chieu'], ['chieu a nop bao cao kinh phi giup e nhe', { buoi: 'chieu' }, 'nay chieu'], ['Báo cáo kinh phí tối anh gửi em nhé', {}, 'nay'],
    ['toi a gui e bao cao kinh phi nhe', {}, 'nay'], ['Đầu giờ chiều anh nộp báo cáo kinh phí nhé', { buoi: 'chieu' }, 'nay chieu'], ['Trước giờ nghỉ trưa anh nộp báo cáo kinh phí nhé', { gio_hen: '11:30' }, 'nay 11:30'],
    ['Anh nộp báo cáo kinh phí trước 17h nhé', { gio_hen: '17:00' }, 'nay 17:00'], ['Báo cáo kinh phí 16h em qua lấy anh nhé', { gio_hen: '16:00' }, 'nay 16:00'], ['Lát anh nộp báo cáo kinh phí giúp em nhé', {}, 'nay'],
    // "Chuyển về phòng em", "đẩy lên hệ thống", "không lùi được" không phải lời dời hạn sang giờ khác.
    ['Báo cáo kinh phí anh chuyển về phòng em trước 17h nhé', { gio_hen: '17:00' }, 'nay 17:00'], ['Anh đẩy báo cáo kinh phí lên hệ thống trước 17h giúp em nhé', { gio_hen: '17:00' }, 'nay 17:00'], ['bao cao kinh phi a chuyen lai cho e truoc 17h nhe', { gio_hen: '17:00' }, 'nay 17:00'],
    ['Báo cáo kinh phí không lùi được nữa đâu, anh gửi em trước 17h nhé', { gio_hen: '17:00' }, 'nay 17:00'], ['Báo cáo kinh phí anh gửi em trước 5 rưỡi nhé', { gio_hen: '17:30' }, 'nay 17:30'], ['Báo cáo kinh phí anh gửi em trước 5pm nhé', { gio_hen: '17:00' }, 'nay 17:00'],
    ['Trước khi về anh gửi em báo cáo kinh phí nhé', {}, 'nay'], ['Tí anh gửi em báo cáo kinh phí nhé', {}, 'nay'], ['Vài phút nữa em qua lấy báo cáo kinh phí ạ', {}, 'nay'], ['Báo cáo kinh phí em đang cần luôn ạ', {}, 'nay'], ['bao cao kinh phi toi a gui e nhe', {}, 'nay'],
    ['Hạn nộp báo cáo kinh phí đổi sang 17h anh nhé', { gio_hen: '17:00' }, 'giữ 17:00'], ['Mai em qua lấy báo cáo kinh phí trước giờ họp nhé', {}, 'giữ'], ['Báo cáo kinh phí lần trước anh gửi thiếu phụ lục ạ', {}, 'giữ'], ['Anh gửi giúp em báo cáo kinh phí tí nhé', {}, 'giữ'],
    ['Báo cáo kinh phí giờ phải nộp rồi anh ạ', {}, 'nay'], ['Anh nộp luôn báo cáo kinh phí giúp em nhé', {}, 'nay'], ['Anh nộp báo cáo kinh phí liền giúp em nha', {}, 'nay'], ['Hỏa tốc: các đơn vị nộp báo cáo kinh phí', {}, 'nay'],
    ['Báo cáo kinh phí anh gửi chưa ạ', {}, 'giữ'], ['Báo cáo kinh phí chiều hướng tăng, anh nộp giúp em nhé', {}, 'giữ'], ['Anh tối ưu lại bảng trong báo cáo kinh phí nhé', {}, 'giữ'], ['toi gui anh mau bao cao kinh phi', {}, 'giữ'],
    ['Báo cáo kinh phí không cần gấp đâu ạ', {}, 'giữ'], ['Báo cáo kinh phí không có gì gấp anh nhé', {}, 'giữ'], ['Báo cáo kinh phí quý 3 anh nộp giúp em, em ăn trưa xong gọi anh', {}, 'giữ'],
    ['Cho em xin luôn báo cáo kinh phí với ạ', {}, 'nay'], ['Báo cáo kinh phí em đang cần ạ', {}, 'nay'], ['Anh gửi giúp em báo cáo kinh phí tí anh nhé', {}, 'giữ'], ['Báo cáo kinh phí lùi lại sau giờ họp anh nhé', {}, 'giữ'],
    // Chữ đổi, chuyển ở việc khác không phải lời dời hạn này.
    ['Báo cáo kinh phí anh nộp trước 17h nhé, có gì em trao đổi lại lúc 16h', { gio_hen: '17:00' }, 'nay 17:00'], ['Báo cáo kinh phí 16h em qua lấy nhé, em vừa đổi lịch nghỉ', { gio_hen: '16:00' }, 'nay 16:00'],
    ['Từ 14h đến 16h em ở văn phòng, anh mang báo cáo kinh phí xuống giúp em nhé', { gio_hen: '14:00' }, 'nay 14:00'], ['Báo cáo kinh phí anh chuyển cho em đến 16h là muộn nhất nhé', { gio_hen: '16:00' }, 'nay 16:00'],
    ['Em trao đổi với khách từ 14h đến 16h, anh mang báo cáo kinh phí xuống giúp em nhé', { gio_hen: '14:00' }, 'nay 14:00'], ['Báo cáo kinh phí anh chuyển giúp em đến 16h nhé', { gio_hen: '16:00' }, 'nay 16:00'],
    ['Họp BGH đẩy lên 14h nên anh gửi em báo cáo kinh phí trước 13h nhé', { gio_hen: '13:00' }, 'nay 13:00'], ['Em xin lùi không được anh ạ, báo cáo kinh phí anh gửi em trước 17h nhé', { gio_hen: '17:00' }, 'nay 17:00'],
    ['Lịch họp tổ dời sang 9h thứ 5 ạ. Báo cáo kinh phí anh ký giúp em trước 16h nhé', { gio_hen: '16:00' }, 'nay 16:00'], ['hop BGH day len 14h nen a gui e bao cao kinh phi truoc 13h nhe', { gio_hen: '13:00' }, 'nay 13:00'],
    ['Báo cáo kinh phí đã lùi hai lần rồi, anh gửi em trước 17h nhé', { gio_hen: '17:00' }, 'nay 17:00'], ['Sếp dời lịch bay nên anh gửi báo cáo kinh phí cho em luôn nhé', {}, 'nay'],
    ['Sếp dời lịch nên báo cáo kinh phí anh gửi lại 11h nhé', { gio_hen: '11:00' }, 'nay 11:00'], ['Báo cáo kinh phí 5pm em qua lấy anh nhé', { gio_hen: '17:00' }, 'nay 17:00'],
    ['Hạn nộp báo cáo kinh phí từ 16h sang 17h anh nhé', { gio_hen: '17:00' }, 'giữ 17:00'], ['Lùi hạn nộp báo cáo kinh phí 2 tiếng giúp em nhé', {}, 'giữ'],
  ]) assert.equal(await viec(c, o), mong, c);
  for (const [c, o, mong, gui] of [
    ['Chiều họp tổ kho sách luôn nhé anh, 14h ạ', { gio_hen: '14:00' }, 'nay 14:00'], ['Chiều họp tổ kho sách nhé anh, giờ em báo sau', { buoi: 'chieu' }, 'nay chieu'], ['Tối 8h họp tổ kho sách', { gio_hen: '20:00' }, 'nay 20:00'],
    ['14h họp tổ kho sách nhé anh, nội dung trao đổi về danh mục mới', { gio_hen: '14:00' }, 'nay 14:00'], ['15 phút nữa họp tổ kho sách nhé anh, trao đổi về danh mục mới', { gio_hen: '08:15' }, 'nay 08:15'], ['14h họp tổ kho sách nhé anh, phòng chuyển sang A402 ạ', { gio_hen: '14:00' }, 'nay 14:00'],
    ['Họp tổ kho sách 4 rưỡi nhé anh', { gio_hen: '16:30' }, 'nay 16:30'], ['Họp tổ kho sách 2pm nhé anh', { gio_hen: '14:00' }, 'nay 14:00'], ['14h họp tổ kho sách ạ, em sang 13h30 đón anh nhé', { gio_hen: '14:00' }, 'nay 14:00'],
    ['Đổi lịch họp tổ kho sách nhé anh, 14h ạ', { gio_hen: '14:00' }, 'giữ 14:00'], ['Họp tổ kho sách 14h nhé anh, em nhắn nhầm giờ ạ', { gio_hen: '14:00' }, 'giữ 14:00'], ['Họp tổ kho sách đổi 14h nhé anh', { gio_hen: '14:00' }, 'giữ 14:00'],
    ['3h chiều họp tổ kho sách nhé cả nhà', { gio_hen: '15:00' }, 'nay 15:00'], ['Họp tổ kho sách chuyển sang 14h nhé', { gio_hen: '14:00' }, 'giữ 14:00'], ['Họp tổ kho sách chuyển sang 14h nhé, tí nữa em gửi link', { gio_hen: '14:00' }, 'giữ 14:00'],
    ['Họp tổ kho sách như đã bàn nhé anh', { gio_hen: '14:00' }, 'giữ 14:00'], ['Họp tổ kho sách 9h30 nhé anh', { gio_hen: '09:30' }, 'giữ 09:30', '10:30'], ['Anh gửi luôn link họp tổ kho sách nhé', {}, 'giữ 09:00'],
    ['Nhắc anh 9h họp tổ kho sách nhé', { gio_hen: '09:00' }, 'giữ 09:00'], ['Họp tổ kho sách dời sang chiều nhé anh', { buoi: 'chieu' }, 'giữ chieu'], ['Họp tổ kho sách 9h30 nhé anh', { gio_hen: '09:30' }, 'giữ 09:30', '15:00'],
    ['14h họp tổ kho sách ạ, em sang 13h đón anh nhé', { gio_hen: '14:00' }, 'nay 14:00'], ['Đổi lịch họp tổ kho sách nhé anh, 14h ạ, tí nữa em gửi link', { gio_hen: '14:00' }, 'giữ 14:00'],
    ['Họp tổ kho sách có dời sang chiều không anh', {}, 'giữ 09:00'], ['Em dời sang chiều nhé anh', {}, 'giữ 09:00'], // không nêu cuộc nào mà AI cũng không đọc ra buổi chiều: chưa chắc là dời cuộc này
  ]) assert.equal(await hop(c, o, gui), mong, c);
});

test('ngày hôm nay chỉ ghi ở tiêu đề thư, hay ở tin trước mà tin này chỉ đáp "ok": việc nhận hôm nay', async () => {
  const [nay, xa] = [ngayVN(), congNgay(ngayVN(), 3)], ddmm = `${Number(nay.slice(8))}/${Number(nay.slice(5, 7))}/${nay.slice(0, 4)}`;
  const chay = async (ten, tin, o, { cu = true, truoc = null } = {}) => {
    const { db, env } = moiTruong();
    if (cu) db.prepare("INSERT INTO viec (to_chuc_id, tieu_de, han_ngay, gio_hen, trang_thai, nguon, tao_luc, cap_nhat_luc) VALUES ('tc1', ?, ?, ?, 'mo', 'zalo', ?, 'x')").run(ten, xa, /^Họp/.test(ten) ? '09:00' : null, new Date().toISOString());
    if (truoc) them(db, { nguoi: 'Lan', ten: 'Lan', ma: 'ca-nhan:1', noi: truoc[0], daTach: 1, luc: `${truoc[1]}T07:30:00+07:00` });
    them(db, { nguoi: 'Lan', ten: 'Lan', ma: 'ca-nhan:1', luc: `${nay}T08:00:00+07:00`, ...tin });
    env.AI.run = async () => ({ response: JSON.stringify({ viec: [{ tieu_de: ten, han_ngay: nay, tin_so: 1, ...o }] }) });
    await tachViecChoToChuc(env, 'tc1');
    return db.prepare('SELECT han_ngay, gio_hen, buoi FROM viec').all().map((v) => [v.han_ngay === nay ? 'nay' : v.han_ngay === xa ? 'giữ' : v.han_ngay, v.gio_hen || v.buoi].filter(Boolean).join(' '));
  };
  const thu = (ten, noi) => ({ nguon: 'gmail', ma: null, nguoi: 'vp@vi-du.vn', ten, noi });
  assert.deepEqual(await chay('Họp tổ kho sách', thu('[Đổi lịch] Họp tổ kho sách 15h chiều nay', 'Kính gửi quý thầy cô, do vướng phòng nên xin đổi lịch như trên. Trân trọng.'), { gio_hen: '15:00' }), ['nay 15:00']);
  assert.deepEqual(await chay('Nộp báo cáo kinh phí', thu(`V/v nộp báo cáo kinh phí trước 17h ngày ${ddmm}`, 'Đề nghị các đơn vị nộp báo cáo theo thời hạn nêu trên.'), { gio_hen: '17:00' }), ['nay 17:00']);
  assert.deepEqual(await chay('Nộp báo cáo kinh phí', thu(`Hạn cuối nộp báo cáo kinh phí: ${ddmm}`, 'Đề nghị các đơn vị nộp báo cáo theo tiêu đề thư.'), {}, { cu: false }), ['nay'], 'việc mới cũng không bị xóa hạn');
  assert.deepEqual(await chay('Nộp báo cáo kinh phí', thu('V/v nộp báo cáo kinh phí trong buổi chiều', 'Đề nghị các đơn vị thực hiện.'), {}, { cu: false }), ['nay'], 'tiêu đề nói tới buổi, không ghi ngày');
  for (const t of [`Fwd: V/v nộp báo cáo kinh phí, hạn ${ddmm}`, `Chuyển tiếp: Nộp báo cáo kinh phí ${ddmm}`, `Re: Nộp báo cáo kinh phí, hạn ${ddmm}`]) {
    assert.deepEqual([await chay('Nộp báo cáo kinh phí', thu(t, 'Kính chuyển anh ạ.'), {}), await chay('Nộp báo cáo kinh phí', thu(t, 'Kính chuyển anh ạ.'), {}, { cu: false })], [['nay'], ['nay']], t);
  }
  assert.deepEqual(await chay('Nộp báo cáo kinh phí', thu('Re: Nộp báo cáo kinh phí trong chiều nay', 'Em gửi anh mẫu báo cáo ạ.'), {}), ['giữ'], 'tiêu đề thư trả lời là chữ của thư cũ');
  assert.deepEqual(await chay('Nộp báo cáo kinh phí', { ten: 'Nhóm chiều nay', noi: 'Báo cáo kinh phí anh gửi chưa ạ' }, {}), ['giữ'], 'tiêu đề tin Zalo là tên người hay nhóm');
  const hoi = 'Báo cáo kinh phí chiều anh gửi em được không ạ', ok = { noi: 'Vâng ạ, em cảm ơn anh nhiều' };
  assert.deepEqual(await chay('Nộp báo cáo kinh phí', ok, { buoi: 'chieu' }, { truoc: [hoi, nay] }), ['nay chieu']);
  assert.deepEqual(await chay('Nộp báo cáo kinh phí', ok, {}, { truoc: [hoi, congNgay(nay, -1)] }), ['giữ'], '"chiều" của tin hôm qua là chiều hôm qua');
});

// "Biên bản họp ngày 25/12", "Mẫu báo cáo (cập nhật 28/12)": ngày ở tiêu đề thư hay là ngày họp, ngày ký. AI đọc tiêu đề mà không coi là hạn thì mã cũng không.
test('ngày ở tiêu đề thư chỉ để tin ngày AI đưa, không tự thành hạn', async () => {
  const [nay, xa, truoc] = [ngayVN(), congNgay(ngayVN(), 3), congNgay(ngayVN(), -3)], ddmm = (n) => `${Number(n.slice(8))}/${Number(n.slice(5, 7))}/${n.slice(0, 4)}`;
  const chay = async (ten, tieuDe, { cu = false, han = null, gio = '17:00', phanVan = false, trich = '' } = {}) => {
    const { db, env } = moiTruong();
    if (cu) db.prepare("INSERT INTO viec (to_chuc_id, tieu_de, han_ngay, trang_thai, nguon, tao_luc, cap_nhat_luc) VALUES ('tc1', ?, ?, 'mo', 'gmail', ?, 'x')").run(ten, xa, new Date().toISOString());
    them(db, { nguon: 'gmail', ma: null, nguoi: 'vp@vi-du.vn', ten: tieuDe, noi: `Kính gửi anh, phòng gửi anh như đính kèm, anh xem giúp phòng ạ.${trich}` });
    const v = { tieu_de: ten, han_ngay: han, gio_hen: han && gio, tin_so: 1 };
    env.AI.run = async () => ({ response: JSON.stringify(phanVan ? { viec: [], phan_van: [v] } : { viec: [v] }) });
    await tachViecChoToChuc(env, 'tc1');
    const { han_ngay, gio_hen } = phanVan ? JSON.parse(db.prepare('SELECT de_xuat FROM cau_hoi_ai').get().de_xuat) : db.prepare('SELECT han_ngay, gio_hen FROM viec').get();
    return [han_ngay, gio_hen];
  };
  assert.deepEqual(await chay('Góp ý biên bản họp tổ', `Biên bản họp tổ ngày ${ddmm(truoc)}`), [null, null]);
  assert.deepEqual(await chay('Nộp báo cáo kinh phí', `Mẫu báo cáo kinh phí (cập nhật ${ddmm(nay)})`, { cu: true }), [xa, null]);
  assert.deepEqual(await chay('Góp ý biên bản họp tổ', `Biên bản họp tổ ngày ${ddmm(truoc)}`, { phanVan: true }), [null, null], 'việc AI phân vân cũng vậy');
  assert.deepEqual(await chay('Nộp báo cáo kinh phí', `Nộp báo cáo kinh phí trước 17h ngày ${ddmm(nay)}`, { phanVan: true, han: nay }), [nay, '17:00'], 'AI lấy ngày từ tiêu đề thì ô hỏi giữ ngày đó');
  assert.deepEqual(await chay('Nộp báo cáo kinh phí', 'V/v nộp báo cáo kinh phí trong buổi chiều', { phanVan: true, han: nay, gio: null }), [nay, null], 'tiêu đề chỉ nói tới buổi');
  // Thư trả lời kèm đoạn trích thư cũ: ngày giờ trong đoạn trích là của thư cũ, việc mới và việc còn phân vân đều không lấy.
  const trich = `\n\nOn Thu, Dec 24, 2026 at 2:05 PM Lan <lan@vi-du.vn> wrote:\n> Phòng họp lúc 9h ngày ${ddmm(xa)} nhé anh`;
  for (const phanVan of [false, true]) assert.deepEqual(await chay('Xem bản góp ý của phòng', 'Re: Góp ý', { phanVan, trich }), [null, null], `trích thư cũ, phân vân: ${phanVan}`);
});

test('tin nhắc tới một việc mà không nêu ngày giờ: giữ ngày giờ đang có, không lấy của tin trước', async () => {
  const [nay, mai] = [ngayVN(), congNgay(ngayVN(), 1)];
  const chay = async (truoc, noi, v, { cu = '14:00', luc = nay } = {}) => {
    const { db, env } = moiTruong();
    if (cu) db.prepare("INSERT INTO viec (to_chuc_id, tieu_de, han_ngay, gio_hen, trang_thai, nguon, tao_luc, cap_nhat_luc) VALUES ('tc1', 'Họp tổ mua sắm', ?, ?, 'mo', 'zalo', ?, 'x')").run(mai, cu, new Date().toISOString());
    for (const t of truoc) them(db, { nguoi: 'Lan', ten: 'Lan', ma: 'ca-nhan:1', noi: t, daTach: 1, luc: `${luc}T07:30:00+07:00` });
    them(db, { nguoi: 'Lan', ten: 'Lan', ma: 'ca-nhan:1', noi, luc: `${nay}T08:00:00+07:00` });
    env.AI.run = async () => ({ response: JSON.stringify({ viec: [{ tin_so: 1, ...v }] }) });
    await tachViecChoToChuc(env, 'tc1');
    return db.prepare('SELECT han_ngay, gio_hen FROM viec').all().map((x) => `${x.han_ngay === mai ? 'mai' : x.han_ngay === nay ? 'nay' : x.han_ngay} ${x.gio_hen}`);
  };
  const lich = 'Lịch mai của anh: 9h họp tổ kho sách, 14h họp tổ mua sắm ạ', nho = 'Anh nhớ mang tài liệu họp tổ mua sắm giúp em nhé', hop = { tieu_de: 'Họp tổ mua sắm' };
  assert.deepEqual(await chay([lich], nho, { ...hop, han_ngay: null }), ['mai 14:00'], 'tin trước nêu cả giờ của cuộc khác');
  assert.deepEqual(await chay([lich], nho, { ...hop, han_ngay: mai }), ['mai 14:00'], 'AI ghi ngày, bỏ trống giờ');
  assert.deepEqual(await chay(['9h mai họp tổ mua sắm nhé anh', 'Họp tổ mua sắm dời sang 14h ạ'], nho, { ...hop, han_ngay: null }), ['mai 14:00'], 'tin trước còn giờ cũ');
  assert.deepEqual(await chay(['8h sáng nay em gửi anh báo cáo kinh phí rồi ạ'], 'Anh góp ý báo cáo kinh phí giúp em nhé', { tieu_de: 'Góp ý báo cáo kinh phí', han_ngay: null }, { cu: null }), ['null null'], 'việc mới: giờ gửi báo cáo không phải hạn góp ý');
  // Ngày AI đưa mà tin này không nói tới: chỉ tin khi tin trước cùng ngày, nhắc tới đúng việc đó, có nói tới thời gian.
  const gop = { tieu_de: 'Góp ý báo cáo kinh phí', han_ngay: nay };
  assert.deepEqual(await chay(['Chiều anh góp ý báo cáo kinh phí giúp em được không ạ'], 'Vâng ạ, em cảm ơn anh nhiều', gop, { cu: null }), ['nay null']);
  assert.deepEqual(await chay(['Báo cáo kinh phí anh góp ý giúp em được không ạ'], 'Vâng ạ, em cảm ơn anh nhiều', gop, { cu: null }), ['null null'], 'tin trước không nói tới thời gian');
  assert.deepEqual(await chay(['Chiều em qua phòng khám ạ'], 'Vâng ạ, em cảm ơn anh nhiều', gop, { cu: null }), ['null null'], 'tin trước nói việc khác');
  assert.deepEqual(await chay(['Chiều em nộp báo cáo thực tập ạ'], 'Vâng ạ, em cảm ơn anh nhiều', gop, { cu: null }), ['null null'], 'việc khác có chung hai chữ "báo cáo"');
  assert.deepEqual(await chay(['Chiều anh góp ý báo cáo kinh phí giúp em được không ạ'], 'Vâng ạ, em cảm ơn anh nhiều', { tieu_de: `Góp ý báo cáo kinh phí trước ngày ${mai.split('-').reverse().join('/')}`, han_ngay: null }, { cu: null }), ['mai null'], 'tên việc ghi ngày thì vẫn lấy ngày đó');
  assert.deepEqual(await chay(['Chiều anh góp ý báo cáo kinh phí giúp em được không ạ'], 'Vâng ạ, em cảm ơn anh nhiều', gop, { cu: null, luc: congNgay(nay, -1) }), ['null null'], '"chiều" của hôm qua');
});

test('tin nhờ làm gấp kéo hạn còn xa về hôm nay, không đẩy hạn đã trễ', async () => {
  const nay = ngayVN();
  const chay = async (cu, noi) => {
    const { db, env } = moiTruong();
    db.prepare("INSERT INTO viec (to_chuc_id, tieu_de, han_ngay, trang_thai, nguon, tao_luc, cap_nhat_luc) VALUES ('tc1', 'Ký tờ trình mua kệ sách', ?, 'mo', 'zalo', ?, 'x')").run(cu, new Date().toISOString());
    env.AI.run = async () => ({ response: JSON.stringify({ viec: [{ tieu_de: 'Ký tờ trình mua kệ sách', han_ngay: nay, tin_so: 1 }] }) });
    them(db, { nguoi: 'Lan', ten: 'Lan', ma: 'ca-nhan:1', noi });
    await tachViecChoToChuc(env, 'tc1');
    return db.prepare('SELECT han_ngay FROM viec').all().map((v) => v.han_ngay);
  };
  const [xa, tre] = [congNgay(nay, 5), congNgay(nay, -3)];
  for (const c of ['Anh ký gấp tờ trình mua kệ sách giúp em ạ', 'anh ky gap to trinh giup em', 'Anh ký ngay tờ trình mua kệ sách giúp em nhé', 'Tờ trình mua kệ sách em đang cần luôn ạ', 'Trước khi về anh ký tờ trình mua kệ sách giúp em nhé']) assert.deepEqual([await chay(xa, c), await chay(tre, c)], [[nay], [tre]], c);
  for (const c of ['Tờ trình mua kệ sách không gấp đâu ạ, anh ký giúp em', 'Giá kệ sách tăng gấp đôi, anh ký tờ trình giúp em']) assert.deepEqual(await chay(xa, c), [xa], c);
});

test('báo đổi hạn trên web và lời đáp của bot nêu ngày giờ đang lưu, không nêu ngày AI đoán', async () => {
  const [nay, xa] = [ngayVN(), congNgay(ngayVN(), 5)];
  const { db, env } = moiTruong();
  db.prepare("INSERT INTO viec (to_chuc_id, tieu_de, han_ngay, gio_hen, trang_thai, nguon, tao_luc, cap_nhat_luc) VALUES ('tc1', 'Họp tổ kho sách', ?, '09:00', 'mo', 'zalo', ?, 'x')").run(xa, new Date().toISOString());
  let gio = '14:00';
  env.AI.run = async () => ({ response: JSON.stringify({ viec: [{ tieu_de: 'Họp tổ kho sách', han_ngay: nay, gio_hen: gio, tin_so: 1 }] }) });
  them(db, { nguoi: 'Lan', ten: 'Lan', ma: 'ca-nhan:1', noi: 'Họp tổ kho sách chuyển thành 14h nhé anh' });
  await tachViecChoToChuc(env, 'tc1');
  assert.deepEqual({ ...db.prepare('SELECT han_ngay, gio_hen FROM viec').get() }, { han_ngay: xa, gio_hen: '14:00' });
  const bao = db.prepare("SELECT noi_dung FROM thong_bao WHERE loai = 'doi_han'").get().noi_dung;
  assert.match(bao, new RegExp(`${Number(xa.slice(8))}/${Number(xa.slice(5, 7))}|${xa.slice(8)}/${xa.slice(5, 7)}`));
  gio = null;
  const kq = await xuLyVanBanTrucTiep(env, 'tc1', { nguon: 'telegram', noi_dung: 'Báo mọi người họp tổ kho sách' });
  assert.deepEqual([kq.viec[0].trung, kq.viec[0].han_ngay, kq.viec[0].gio_hen], [true, xa, '14:00']);
  assert.equal(cauBaoViec(kq.viec), `Việc "Họp tổ kho sách" đã có sẵn (đang ghi 14:00 ${xa.slice(8)}/${xa.slice(5, 7)}) nên không thêm lại.`);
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
  for (const coSan of [false, { han_ngay: mai, gio_hen: '17:00' }]) { // việc đã đúng ngày giờ thì không nối với tin mới, chỉ còn dòng ghi chú
    assert.equal(await conLai(hen, ['Anh gặp cô Hoa ở phòng Đào tạo trước 17h ngày mai nhé', '17h ngày mai cả khoa họp ở phòng Đào tạo ạ'], { coSan }), 1, 'tin gốc nêu hạn thì theo tin gốc');
  }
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
  // Người dùng gõ tiếp vào cuối dòng máy ghi: chỉ gỡ câu của máy. Câu ghi từ bản trước cũng gỡ.
  assert.deepEqual((await chay('Ngày mai 15h gặp cô Hoa ở phòng Đào tạo nhé', '15:00', `Tầng 9\n${GHI_HAN_CHOT} Nhớ mang hồ sơ`))[0], 'Tầng 9\nNhớ mang hồ sơ');
  assert.deepEqual((await chay('Ngày mai 15h gặp cô Hoa ở phòng Đào tạo nhé', '15:00', `Nhớ mang hồ sơ ${GHI_HAN_CHOT}`))[0], 'Nhớ mang hồ sơ', 'chữ gõ trước câu máy ghi, cùng dòng');
  assert.deepEqual((await chay('Ngày mai 15h gặp cô Hoa ở phòng Đào tạo nhé', '15:00', `  - tầng  9   phòng 2 ${GHI_HAN_CHOT} ${GHI_HAN_CHOT}`))[0], '  - tầng  9   phòng 2', 'khoảng trắng người dùng gõ thì giữ');
  assert.deepEqual((await chay('Ngày mai 15h gặp cô Hoa ở phòng Đào tạo nhé', '15:00', '[Hạn chót] Tin nhắn nêu hạn phải xong, không phải giờ hẹn.\nNhớ mang hồ sơ'))[0], 'Nhớ mang hồ sơ');
  // Dòng người dùng tự ghi, dù mở đầu giống câu máy, thì giữ nguyên.
  assert.deepEqual((await chay('Ngày mai 15h gặp cô Hoa ở phòng Đào tạo nhé', '15:00', '[Hạn chót] Tin nhắn của cô Hoa bảo nộp trước 17h'))[0], '[Hạn chót] Tin nhắn của cô Hoa bảo nộp trước 17h');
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
  const doi = async (noi, o, gioCu = '09:00') => {
    const { db, env } = moiTruong();
    db.prepare("INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, han_ngay, gio_hen, tao_luc, cap_nhat_luc) VALUES ('tc1', 'Họp giao ban khoa', 'mo', ?, ?, ?, 'x')").run(mai, gioCu, new Date().toISOString());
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
  // Chữ dời, chuyển nói về việc khác trong cùng tin: buổi đứng sau nó không phải buổi của cuộc này.
  for (const c of ['Nhắc anh mai họp giao ban khoa ạ. Em sẽ chuyển tài liệu họp vào sáng mai', 'Mai họp giao ban khoa anh nhé, em chuyển khoản cho bên in đến chiều là xong', 'Mai họp giao ban khoa nhé, lịch gặp cô Hoa dời sang chiều mai']) assert.deepEqual(await doi(c, {}), [[['09:00', null]], 0], c);
  assert.deepEqual(await doi('Chiều mai họp giao ban khoa thêm một buổi nữa anh nhé, em sẽ chuyển tài liệu vào sáng mai', { buoi: 'chieu' }), [[['09:00', null], [null, 'chieu']], 1]);
  assert.deepEqual((await doi('Sáng mai họp giao ban khoa thêm một buổi nữa anh nhé, em sẽ chuyển tài liệu vào tối nay', { buoi: 'sang' }, '14:00'))[0], [['14:00', null], [null, 'sang']]);
  assert.deepEqual(await doi('Lịch gặp cô Hoa dời sang sáng mai, cuộc họp giao ban khoa dời sang chiều mai nhé', { buoi: 'chieu' }), [[[null, 'chieu']], 1], 'xét mọi chữ dời, không chỉ chữ đầu');
  for (const c of ['Nhắc anh mai họp giao ban khoa ạ, tài liệu em chuyển qua tối nay', 'Nhắc anh mai họp giao ban khoa ạ, em sẽ chuyển slide cho anh vào tối nay', 'Mai họp giao ban khoa nhé, tiền quỹ em chuyển vào tối nay ạ', 'Mai họp giao ban khoa anh nhé, em xin đổi ca trực sang tối nay ạ',
    'Nhắc anh mai họp giao ban khoa ạ. Còn liên hoan tất niên dời sang tối thứ 6 nhé anh', 'Mai họp giao ban khoa anh nhé, đá bóng thì chuyển sang tối thứ 5 ạ', 'Mai họp giao ban khoa nhé, em chuyển vào tối nay ạ']) assert.deepEqual(await doi(c, {}), [[['09:00', null]], 0], c);
  assert.deepEqual(await doi('Họp giao ban khoa dời sang chiều mai nhé, giờ em báo sau', {}), [[[null, 'chieu']], 1], 'AI để trống buổi: lấy buổi mới trong tin');
  assert.deepEqual(await doi('Dời sang tối mai nhé anh', {}), [[[null, null]], 1], 'tin chỉ nói dời thì là cuộc AI chọn');
  // AI đọc nhầm buổi: tin nêu đích danh cuộc này thì theo tin; tin chỉ nói dời trống thì không đủ chắc để bỏ giờ cũ.
  assert.deepEqual([await doi('Họp giao ban khoa dời sang chiều mai nhé', { buoi: 'sang' }), await doi('Họp giao ban khoa dời sang tối mai nhé', { buoi: 'sang' })], [[[[null, 'chieu']], 1], [[[null, null]], 1]]);
  assert.deepEqual(await doi('Dời sang chiều mai nhé anh', { buoi: 'sang' }), [[['09:00', null]], 0]);
  assert.deepEqual(await doi('Mai họp giao ban khoa anh nhé, em xin lùi sang tối gửi bản thảo ạ', {}), [[['09:00', null]], 0], 'sau buổi còn việc khác: lùi giờ gửi bản thảo');
});

test('người nhắn dời lịch riêng của họ vì cuộc họp của mình: cuộc họp giữ nguyên giờ', async () => {
  const mai = congNgay(ngayVN(), 1);
  for (const noi of ['Mai anh họp giao ban khoa rồi nên mình dời sang chiều mai nhé anh', 'Nhắc anh mai họp giao ban khoa ạ. Lịch của em xin chuyển sang chiều mai nhé anh', 'Dạ mai anh họp giao ban khoa thì em xin dời sang chiều mai ạ', 'Mai anh họp giao ban khoa ạ, còn lịch của em xin dời sang tối mai nhé']) {
    const { db, env } = moiTruong();
    db.prepare("INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, han_ngay, gio_hen, tao_luc, cap_nhat_luc) VALUES ('tc1', 'Họp giao ban khoa', 'mo', ?, '09:00', ?, 'x')").run(mai, new Date().toISOString());
    env.AI.run = async () => ({ response: JSON.stringify({ viec: [{ tieu_de: 'Họp giao ban khoa', han_ngay: mai, tin_so: 1 }, { tieu_de: 'Gặp Bình trao đổi đề cương', han_ngay: mai, buoi: /tối/.test(noi) ? null : 'chieu', tin_so: 1 }] }) });
    them(db, { nguoi: 'Bình', ten: 'Bình', ma: 'ca-nhan:1', noi });
    await tachViecChoToChuc(env, 'tc1');
    assert.deepEqual(db.prepare('SELECT gio_hen, buoi FROM viec ORDER BY id').all().map((v) => v.gio_hen || v.buoi), ['09:00', /tối/.test(noi) ? null : 'chieu'], noi);
  }
});

test('tin chỉ đổi giờ mà AI để trống ngày: ngày máy tự điền không thay ngày của cuộc họp', async () => {
  const mai = congNgay(ngayVN(), 1);
  const { db, env } = moiTruong();
  db.prepare("INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, han_ngay, gio_hen, tao_luc, cap_nhat_luc) VALUES ('tc1', 'Họp giao ban khoa', 'mo', ?, '09:00', ?, 'x')").run(mai, new Date().toISOString());
  env.AI.run = async () => ({ response: JSON.stringify({ viec: [{ tieu_de: 'Họp giao ban khoa', han_ngay: null, gio_hen: '23:00', tin_so: 1 }] }) });
  them(db, { nguoi: 'Lan', ten: 'Lan', ma: 'ca-nhan:1', noi: 'Họp giao ban khoa chuyển sang 23h nhé, tí nữa em gửi link' });
  await tachViecChoToChuc(env, 'tc1');
  assert.deepEqual(db.prepare('SELECT han_ngay, gio_hen FROM viec').all().map((v) => ({ ...v })), [{ han_ngay: mai, gio_hen: '23:00' }]);
});

test('một tin nêu hai buổi cùng tên khác giờ thì là hai cuộc; hai dòng cùng giờ, hay tin khác đổi giờ, thì vẫn là một', async () => {
  const mai = congNgay(ngayVN(), 1);
  const chay = async (...lo) => {
    const { db, env } = moiTruong();
    for (const [noi, ...viec] of lo) {
      for (const chu of [noi].flat()) them(db, { nguoi: 'Lan', ten: 'Lan', ma: 'ca-nhan:1', noi: chu });
      env.AI.run = async () => ({ response: JSON.stringify({ viec: viec.map((v) => ({ tieu_de: 'Họp khoa Kinh tế', tin_so: 1, han_ngay: mai, ...v })) }) });
      await tachViecChoToChuc(env, 'tc1');
    }
    return db.prepare('SELECT gio_hen, ghi_chu FROM viec ORDER BY id').all().map((v) => v.gio_hen + (/Hạn chót/.test(v.ghi_chu || '') ? ' hạn' : ''));
  };
  const tin = 'Mai họp khoa Kinh tế 2 buổi: 9h và 14h thầy nhé';
  assert.deepEqual(await chay([tin, { gio_hen: '09:00' }, { gio_hen: '14:00' }]), ['09:00', '14:00']);
  assert.deepEqual(await chay([tin, { gio_hen: '09:00' }, { gio_hen: '09:00' }, { gio_hen: null }]), ['09:00']);
  assert.deepEqual(await chay(['Mai 9h họp khoa Kinh tế nhé', { gio_hen: '09:00' }], ['Họp khoa Kinh tế lùi sang 14h mai nhé', { gio_hen: '14:00' }]), ['14:00']);
  assert.deepEqual(await chay([['Mai 9h họp khoa Kinh tế nhé', 'Họp khoa Kinh tế lùi sang 14h mai nhé'], { gio_hen: '09:00' }, { gio_hen: '14:00', tin_so: 2 }]), ['14:00'], 'hai tin cùng lô');
  // Một câu đổi giờ mà AI trả cả giờ cũ lẫn giờ mới thì vẫn là một cuộc, ở giờ mới.
  const doi = 'Họp khoa Kinh tế mai 9h đổi thành 14h thầy nhé', cu = { gio_hen: '09:00' }, moi = { gio_hen: '14:00' };
  assert.deepEqual([await chay([doi, cu, moi]), await chay([doi, moi, cu]), await chay(['Mai 9h họp khoa Kinh tế nhé', cu], [doi, cu, moi]), await chay(['Mai 9h họp khoa Kinh tế nhé', cu], [doi, moi, cu])], [['14:00'], ['14:00'], ['14:00'], ['14:00']]);
  // Ba ca cùng tên: tin sau nói về đúng ca có giờ đó, không đụng ca khác.
  const baCa = ['Mai họp khoa Kinh tế 3 ca: 9h, 10h, 11h thầy nhé', { gio_hen: '09:00' }, { gio_hen: '10:00' }, { gio_hen: '11:00' }];
  assert.deepEqual(await chay(baCa, ['Nhắc thầy mai 10h họp khoa Kinh tế ạ', { gio_hen: '10:00' }]), ['09:00', '10:00', '11:00']);
  assert.deepEqual(await chay(baCa, ['Ca họp khoa Kinh tế 11h mai chuyển sang 15h thầy nhé', { gio_hen: '15:00' }]), ['09:00', '10:00', '15:00']);
  // Một tin đổi giờ hai ca: mỗi ca nhận giờ mới của mình, kể cả khi giờ mới của ca này là giờ cũ của ca kia.
  assert.deepEqual(await chay(baCa, ['Họp khoa Kinh tế mai: ca 11h chuyển sang 15h, ca 9h chuyển sang 11h thầy nhé', { gio_hen: '15:00' }, { gio_hen: '11:00' }]), ['11:00', '10:00', '15:00']);
  // "Chuyển lên tầng 5 họp tiếp lúc 14h" không phải đổi 9h thành 14h.
  assert.deepEqual(await chay(['Mai 9h họp khoa Kinh tế ở tầng 3, chuyển lên tầng 5 họp tiếp lúc 14h thầy nhé', cu, moi]), ['09:00', '14:00']);
  // AI chỉ trả giờ cũ thì không được mất cuộc họp; cuộc khác cùng giờ cũ trong tin cũng còn.
  assert.deepEqual(await chay([doi, cu]), ['09:00']);
  assert.deepEqual(await chay(['Mai 9h họp khoa Kinh tế, họp tổ kho sách 9h đổi thành 14h nhé', cu, { tieu_de: 'Họp tổ kho sách', gio_hen: '14:00' }]), ['09:00', '14:00']);
});

test('ngày mới nằm ở tin trước của cuộc trò chuyện: "dời sang thứ 5 được không", rồi "ok em, 14h nhé"', async () => {
  const nay = ngayVN();
  const [mai, kia] = [congNgay(nay, 1), congNgay(nay, 4)];
  const chay = async (truoc, noi, o, cu = mai) => {
    const { db, env } = moiTruong();
    db.prepare("INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, han_ngay, gio_hen, tao_luc, cap_nhat_luc) VALUES ('tc1', 'Họp tổ kho sách', 'mo', ?, '09:00', ?, 'x')").run(cu, new Date().toISOString());
    them(db, { nguoi: 'Lan', ten: 'Lan', ma: 'ca-nhan:1', noi: truoc, daTach: 1 });
    them(db, { nguoi: 'Tôi', ten: 'Lan', ma: 'ca-nhan:1', noi });
    env.AI.run = async () => ({ response: JSON.stringify({ viec: [{ tieu_de: 'Họp tổ kho sách', tin_so: 1, ...o }] }) });
    await tachViecChoToChuc(env, 'tc1');
    return db.prepare('SELECT han_ngay, gio_hen FROM viec').all().map((v) => `${v.han_ngay} ${v.gio_hen}`);
  };
  const ngay = `${Number(kia.slice(8))}/${Number(kia.slice(5, 7))}`;
  assert.deepEqual(await chay(`Họp tổ kho sách dời sang ${ngay} được không anh`, 'Ok em, 14h nhé', { han_ngay: kia, gio_hen: '14:00' }), [`${kia} 14:00`]);
  assert.deepEqual(await chay(`Họp tổ kho sách dời sang ngày ${Number(kia.slice(8))} được không anh`, 'Ok em, vẫn giờ đó nhé', { han_ngay: kia }), [`${kia} 09:00`]);
  assert.deepEqual(await chay(`Báo cáo hạn ${ngay} anh nhé`, 'Họp tổ kho sách chuyển thành 14h nhé', { han_ngay: nay, gio_hen: '14:00' }), [`${mai} 14:00`], 'tin trước nêu ngày khác ngày AI đưa thì không tính');
});

test('thư trả lời kèm thư cũ: ngày giờ trong đoạn trích không đổi hạn việc đã có, không thành giờ hẹn của việc mới', async () => {
  const [hanCu, mai] = [congNgay(ngayVN(), 4), congNgay(ngayVN(), 1)];
  const ngan = (n) => `${Number(n.slice(8))}/${Number(n.slice(5, 7))}`;
  const chay = async (noi, viec, tieuDe = 'Re: Dự toán kệ sách', truoc = null) => {
    const { db, env } = moiTruong();
    db.prepare("INSERT INTO viec (to_chuc_id, tieu_de, han_ngay, trang_thai, nguon, tao_luc, cap_nhat_luc) VALUES ('tc1', 'Gửi dự toán kệ sách cho chị Lan', ?, 'mo', 'gmail', ?, 'x')").run(hanCu, new Date().toISOString());
    env.AI.run = async () => ({ response: JSON.stringify({ viec: [{ tin_so: 1, nhom: 3, ...viec }] }) });
    if (truoc) them(db, { nguoi: 'Lan <lan@vi-du.vn>', noi: truoc, ten: tieuDe, daTach: 1 });
    them(db, { nguoi: 'Lan <lan@vi-du.vn>', noi, ten: tieuDe });
    db.exec("UPDATE tin_nhan SET nguon = 'gmail'");
    await tachViecChoToChuc(env, 'tc1');
    return db.prepare('SELECT tieu_de, han_ngay, gio_hen FROM viec ORDER BY id').all().map((v) => [v.han_ngay, v.gio_hen]);
  };
  const trich = `\n\nVào Th 5, 24 thg 12, 2026 vào lúc 14:05 An <an@vi-du.vn> đã viết:\n> Mai em họp rồi, ngày ${ngan(mai)} anh gửi nhé`;
  const cung = { tieu_de: 'Gửi dự toán kệ sách cho chị Lan', han_ngay: mai };
  assert.deepEqual(await chay(`Anh gửi giúp em dự toán chưa ạ.${trich}`, cung), [[hanCu, null]]);
  assert.deepEqual(await chay(`Ngày ${ngan(mai)} anh gửi giúp em nhé.${trich}`, cung), [[mai, null]]);
  // Đoạn trích không nêu ngày nào thì không che được việc máy cắt mất dòng mới viết.
  const hoi = '\n\nVào Th 5, 24 thg 12, 2026 vào lúc 14:05 An <an@vi-du.vn> đã viết:\n> Bao giờ chị cần ạ';
  assert.deepEqual(await chay(`Ngày ${ngan(mai)} anh gửi giúp em nhé.${hoi}`, cung), [[mai, null]]);
  assert.deepEqual((await chay(`Vào 9h ngày ${ngan(mai)} anh nhé.${hoi}`, { tieu_de: 'Họp tổ kho sách' }))[1], [mai, '09:00'], 'AI để trống thì đọc ở dòng mới viết');
  assert.deepEqual(await chay(`Em trả lời bên dưới ạ.${hoi}\nNgày ${ngan(mai)} anh nhé`, cung), [[mai, null]], 'trả lời xen dưới dòng trích');
  // Thư trước của cuộc trò chuyện cũng vậy: chỉ ngày do người gửi viết trong thư đó mới tính là đã nêu.
  assert.deepEqual(await chay('Anh gửi giúp em chưa ạ.', cung, undefined, `Em nhắc anh dự toán ạ.${trich}`), [[hanCu, null]]);
  assert.deepEqual(await chay('Anh gửi giúp em chưa ạ.', cung, undefined, `Ngày ${ngan(mai)} anh gửi giúp em ạ.`), [[mai, null]]);
  assert.deepEqual((await chay(`Anh ký giúp em phiếu mượn sách.${trich}`, { tieu_de: 'Ký phiếu mượn sách cho Lan' }))[1], [null, null]);
  // Thư chuyển tiếp: nội dung nằm ở đoạn trích nên vẫn đọc.
  const tiep = `Anh dự giúp em nhé.\n\n---------- Forwarded message ---------\nTừ: Hoa <hoa@vi-du.vn>\nDate: Th 5, 24 thg 12, 2026 vào lúc 14:05\nSubject: Mời\n\nMời họp 9h ngày ${ngan(mai)}.`;
  assert.deepEqual((await chay(tiep, { tieu_de: 'Dự họp tổ kho sách' }, 'Fwd: Mời họp'))[1], [mai, '09:00']);
});
