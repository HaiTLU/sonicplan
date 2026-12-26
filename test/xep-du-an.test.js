// Xếp dự án cho việc mới (PM quyết 26/12/2026): tên nêu trong tin, dự án người dùng đã xếp cho cuộc trò chuyện, tên nhóm hoặc người gửi, cuối cùng mới tới AI.
// Dự án đã ngừng giữ nguyên việc cũ nhưng không nhận việc mới. Chạy: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { d1, dungCsdl } from './csdl-thu.js';
import { chonDuAn, docDuAn, dsDuAnKemSo, suaDuAn, taoDuAn, xoaDuAn } from '../src/du-an.js';
import { duyetDeXuat, gomDauVao, hoanTacMayLam, luuDeXuat } from '../src/de-xuat-tro-ly.js';
import { apDungTraLoi } from '../src/hoi-y-kien.js';
import { suaViec } from '../src/api/viec.js';
import { docViecDaSua, duAnCuaCuoc, tachViecChoToChuc } from '../src/viec.js';

const DA = [
  { id: 1, ten: 'Khảo sát bạn đọc 2031', tu_khoa: ['khaosat', 'reader survey'] },
  { id: 2, ten: 'Kho sách mới', tu_khoa: ['minh long'] },
  { id: 3, ten: 'Cá nhân', tu_khoa: [] },
  { id: 4, ten: 'LOP-K2', tu_khoa: [] },
];

test('chọn dự án: tên nêu trong tin thắng cuộc trò chuyện, cuộc trò chuyện thắng tên AI đưa', () => {
  assert.deepEqual(chonDuAn(DA, 'Kho sách mới', 'Gửi bảng khảo sát bạn đọc 2031 cho chị Hoa', 2), { id: 1, cach: 'ten' });
  assert.deepEqual(chonDuAn(DA, 'Kho sách mới', 'Bên Reader Survey nhờ xem giúp', 2), { id: 1, cach: 'ten' });
  assert.deepEqual(chonDuAn(DA, 'Khảo sát bạn đọc 2031', 'Gửi lại bản đã ký', 2), { id: 2, cach: 'cuoc' });
  assert.deepEqual(chonDuAn(DA, 'kho sach moi', 'Gửi lại bản đã ký'), { id: 2, cach: 'ai' });
  assert.deepEqual(chonDuAn(DA, 'Dự án tự bịa', 'Gửi lại bản đã ký'), { id: null, cach: null });
});

test('chọn dự án: tin nhắc hai dự án thì tên không quyết được, đi tiếp sang cuộc trò chuyện rồi AI', () => {
  const tin = 'So báo giá Minh Long với bản khaosat';
  assert.deepEqual(chonDuAn(DA, 'Cá nhân', tin, 4), { id: 4, cach: 'cuoc' });
  assert.deepEqual(chonDuAn(DA, 'Cá nhân', tin), { id: 3, cach: 'ai' });
});

// Tên nhóm và tên người gửi không phải lời của tin: tính là "tin nêu" thì người dùng sửa bao nhiêu lần máy vẫn xếp theo tên nhóm.
test('chọn dự án: tên nhóm, tên người gửi xét sau dự án của cuộc trò chuyện, trước tên AI đưa', () => {
  const nhom = ['Nhóm Reader Survey', 'Cô Hoa'];
  assert.deepEqual(chonDuAn(DA, 'Kho sách mới', 'Xem giúp', 4, { nhom }), { id: 4, cach: 'cuoc' });
  assert.deepEqual(chonDuAn(DA, 'Kho sách mới', 'Xem giúp', null, { nhom }), { id: 1, cach: 'nhom' });
  assert.deepEqual(chonDuAn(DA, 'Kho sách mới', 'Bên Minh Long gửi báo giá', null, { nhom }), { id: 2, cach: 'ten' });
  assert.deepEqual(chonDuAn(DA, 'Cá nhân', 'Xem giúp', null, { nhom: ['Reader Survey', 'Minh Long'] }), { id: 3, cach: 'ai' }, 'nêu hai dự án');
});

test('chọn dự án: tin nhắc hai dự án mà AI đưa tên một trong hai thì theo AI', () => {
  assert.deepEqual(chonDuAn(DA, 'Kho sách mới', 'So báo giá Minh Long với bản khaosat', 4), { id: 2, cach: 'ten' });
});

test('chọn dự án: tên ngắn có nguyên văn trong tin, hoặc dự án nêu ở tin khác cùng lô, thì phải khớp tên AI đưa', () => {
  const tin = 'Bên cá nhân chị Lan nhờ xem giúp';
  assert.deepEqual(chonDuAn(DA, 'Cá nhân', tin, 2), { id: 3, cach: 'ten' });
  assert.deepEqual(chonDuAn(DA, null, tin, 2), { id: 2, cach: 'cuoc' });
  const tinKhac = ['Vụ khảo sát bạn đọc 2031 nhé anh'];
  assert.deepEqual(chonDuAn(DA, 'Khảo sát bạn đọc 2031', 'Gửi em bản dự toán', 2, { tinKhac }), { id: 1, cach: 'ten' });
  assert.deepEqual(chonDuAn(DA, 'Cá nhân', 'Gửi em bản dự toán', 2, { tinKhac }), { id: 2, cach: 'cuoc' });
  assert.deepEqual(chonDuAn(DA, 'Khảo sát bạn đọc 2031', 'Bên Minh Long gửi báo giá', 4, { tinKhac }), { id: 2, cach: 'ten' }, 'tin nguồn đã nêu một dự án');
});

test('chọn dự án: AI đưa đúng tên mà tin gõ tên đó khác kiểu chữ hay thiếu dấu thì theo AI', () => {
  const ds = [...DA, { id: 5, ten: 'NCB', tu_khoa: [] }];
  for (const [ten, tin, id] of [['NCB', 'Anh gửi em danh sách lớp ncb nhé', 5], ['Khảo sát bạn đọc 2031', 'Anh gửi em bản Khảo sát ban đọc 2031 nhé', 1]]) {
    assert.deepEqual(chonDuAn(ds, ten, tin, 2), { id, cach: 'ten' }, tin);
    assert.deepEqual(chonDuAn(ds, null, tin, 2), { id: 2, cach: 'cuoc' }, 'AI không xác nhận thì vẫn so chặt');
  }
});

test('chọn dự án: cụm nằm trong cụm dài hơn thì chỉ tính cụm dài ở chỗ đó, kể cả cụm dài của dự án đã ngừng', () => {
  const ds = [{ id: 1, ten: 'Kho sách', tu_khoa: ['kho sách', 'hồ sơ'] }, { id: 2, ten: 'Kho sách mới', tu_khoa: ['hồ sơ thầu'] }];
  const ra = (chu, d = ds) => chonDuAn(d, null, chu).id;
  assert.equal(ra('Xem giúp em hồ sơ thầu'), 2);
  assert.equal(ra('Xem giúp em hồ sơ'), 1);
  assert.equal(ra('Kho sách mới gửi báo giá'), 2);
  assert.equal(ra('Chuyển sách từ kho sách sang kho sách mới'), null, 'nêu riêng cả hai');
  const ngung = ds.map((d) => (d.id === 2 ? { ...d, ngung_luc: '2026-01-01' } : d));
  assert.equal(ra('Kho sách mới gửi báo giá', ngung), null);
  assert.equal(ra('Kho sách gửi báo giá', ngung), 1);
});

test('chọn dự án: tin có dấu thì so có dấu, đoạn viết không dấu thì so chữ bỏ dấu, tên tệp là một đoạn riêng', () => {
  const ds = [{ id: 1, ten: 'Lớp đêm', tu_khoa: ['học viên'] }, { id: 2, ten: 'Kho sách mới', tu_khoa: ['hoa lac', 'hoa'] }, { id: 3, ten: 'Tòa nhà Bờ Hồ', tu_khoa: [] }];
  const ra = (chu) => chonDuAn(ds, null, chu).id;
  assert.equal(ra('Anh xem giúp em bản vẽ toà nhà bờ hồ nhé'), 3, 'dấu thanh đặt ở chữ nào cũng là một tiếng');
  // Gõ không dấu mà lẫn một chữ có dấu, hay một biểu tượng kèm ký tự biến thể: xét dấu ở đúng chỗ khớp, không theo cả đoạn.
  assert.equal(ra('anh gui em bao gia kho sach moi nhé'), 2);
  assert.equal(ra('anh gui em bao gia kho sach moi nhe \u2764\uFE0F'), 2);
  assert.equal(ra('Gửi em danh sach hoc vien nhé'), 1);
  assert.equal(ra('Lên hoa lac nhé'), 2, 'từ khóa người dùng gõ không dấu');
  assert.equal(ra('Gửi báo giá kho sach moi nhé'), 2, 'cụm từ ba tiếng thì không xét tiếng liền kề');
  assert.equal(ra('Học viện gửi công văn'), null);
  // Cụm hai tiếng không dấu nằm giữa hai chữ có dấu thường là chữ khác: "thông tin chi tiết" không nêu từ khóa "tín chỉ".
  const tc = (chu) => chonDuAn([{ id: 5, ten: 'Lớp đêm', tu_khoa: ['tín chỉ'] }], null, chu).id;
  assert.deepEqual([tc('Em gửi thông tin chi tiết ạ'), tc('Anh gửi tin chi tiết giúp em'), tc('Đăng ký tín chỉ kỳ này'), tc('dang ky tin chi ky nay nhé'), tc('Dang ky tin chi')], [null, null, 5, 5, 5]);
  assert.equal(ra('Gửi danh sách Học viên'), 1);
  assert.equal(ra('Gui danh sach hoc vien'), 1);
  assert.equal(ra('Gui bao gia kho sach moi\n\nTrân trọng cảm ơn'), 2, 'chữ ký có dấu, lời nhắn thì không');
  assert.equal(ra('Gửi tệp: Bao gia kho sach moi.docx\nAnh xem giúp em'), 2);
  assert.equal(ra('Anh xem giúp em tệp Kho_sach_moi_v2.docx'), 2);
  // Người dùng gõ từ khóa không dấu thì vẫn khớp chữ có dấu; từ khóa một tiếng thì không, vì trùng nhiều chữ khác.
  assert.equal(ra('Họp ở Hoà Lạc'), 2);
  assert.equal(ra('Xuất hóa đơn'), null);
});

test('chọn dự án: từ khóa viết tắt từ 3 chữ cái trở xuống chỉ khớp chữ viết hoa trong tin', () => {
  const ds = [{ id: 1, ten: 'Lớp đêm', tu_khoa: ['AI'] }, { id: 2, ten: 'Kho sách mới', tu_khoa: ['NCKH', 'nic'] }];
  const ra = (chu) => chonDuAn(ds, null, chu).id;
  assert.equal(ra('Có ai rảnh chiều nay không'), null);
  assert.equal(ra('Ai rảnh thì gửi về hoa@ai.vidu.vn'), null);
  assert.equal(ra('Soạn bài nói về AI'), 1);
  assert.equal(ra('Nộp đề tài nckh'), 2);
  assert.equal(ra('Đi thăm NIC'), 2);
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
  assert.deepEqual(chonDuAn(DA, null, 'Gửi slide của LOP-K2 cho chị Hoa'), { id: 4, cach: 'ten' });
  assert.deepEqual(chonDuAn(DA, null, 'Gửi slide', null, { nhom: ['Nhóm LOP_K2_TV'] }), { id: 4, cach: 'nhom' });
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
  const tin = ({ tc = 't', cuoc = 'nguoi:hoa', nhom = null, nguoi = 'Cô Hoa', tieuDe = null, noi = 'Nhờ anh gửi lại bản đã ký', nguon = 'zalo', da_tach = 1 } = {}) => Number(db.prepare(
    `INSERT INTO tin_nhan (to_chuc_id, nguon, ma_goc, nguoi_gui, nhom, tieu_de, noi_dung, thoi_diem, tao_luc, ma_hoi_thoai, da_tach) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(tc, nguon, `m${++so}`, nguoi, nhom, tieuDe, noi, luc(), luc(), nguon === 'zalo' ? cuoc : null, da_tach).lastInsertRowid);
  const viec = (o = {}) => {
    const { tc = 't', ten = `Việc giả ${++so}`, duAn = null, truoc = 1, trangThai = 'mo', ...t } = o;
    return Number(db.prepare(`INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, du_an_id, tin_nhan_id, nguon, tao_luc, cap_nhat_luc) VALUES (?, ?, ?, ?, ?, 'zalo', ?, ?)`)
      .run(tc, ten, trangThai, duAn, tin({ tc, ...t }), luc(truoc), luc(truoc)).lastInsertRowid);
  };
  // Tin mới vào hộp, AI giả trả đúng tra, rồi tách việc bằng đường thật.
  const tach = async (tinMoi, tra) => {
    for (const t of [tinMoi].flat()) tin({ da_tach: 0, ...t });
    env.AI = { run: async () => ({ response: JSON.stringify({ viec: [], phan_van: [], ghi_nho: [], ...tra }) }) };
    await tachViecChoToChuc(env, 't');
  };
  // Dự án của việc tên này và lý do máy báo khi xếp.
  const xep = (ten) => {
    const v = db.prepare('SELECT id, du_an_id FROM viec WHERE tieu_de = ?').get(ten);
    return [v.du_an_id, db.prepare('SELECT tieu_de FROM de_xuat_tro_ly WHERE khoa LIKE ?').get(`may:xep_du_an:${v.id}:%`)?.tieu_de.match(/\(([^()]*)\)$/)[1] ?? null];
  };
  const maViec = (ten) => db.prepare('SELECT id FROM viec WHERE tieu_de = ?').get(ten).id;
  // Bấm Hoàn tác ở dòng máy báo đã xếp dự án cho việc tên này.
  const hoanTac = async (ten) => assert.equal((await hoanTacMayLam(env, 't', db.prepare('SELECT id FROM de_xuat_tro_ly WHERE khoa LIKE ?').get(`may:xep_du_an:${maViec(ten)}:%`).id)).ok, true);
  // Người dùng đổi dự án của một việc; sau: cách lần sửa trước mấy phút.
  const tayXep = async (id, duAn, { sau = 0 } = {}) => {
    if (sau) db.prepare("UPDATE viec_su_kien SET luc = strftime('%Y-%m-%dT%H:%M:%fZ', luc, ?)").run(`-${sau} minutes`);
    assert.equal((await suaViec(env, 't', id, { du_an_id: duAn })).status, 200);
  };
  return { db, env, tin, viec, tach, xep, maViec, hoanTac, tayXep, macDinh: (khoa = 'nguoi:hoa', tc = 't') => duAnCuaCuoc(env, tc, khoa) };
}

const VIEC = (tieu_de, o = {}) => ({ viec: [{ tieu_de, nhom: 3, tin_so: 1, ...o }] });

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

test('cuộc trò chuyện: hoàn tác lần máy xếp theo tên, theo nhóm hay do AI đoán thì vẫn nhớ dự án đã xếp tay', async () => {
  const m = moiTruong();
  const nhom = { nhom: 'Tổ khaosat', cuoc: 'nhom:5' };
  // AI đoán rồi bị hoàn tác, sau đó người dùng xếp một việc khác: một lần là đủ.
  await m.tach({}, VIEC('Gửi lại bản đã ký', { du_an: 'Khảo sát bạn đọc 2031' }));
  assert.deepEqual(m.xep('Gửi lại bản đã ký'), [1, 'AI đoán, anh xem lại']);
  await m.hoanTac('Gửi lại bản đã ký');
  assert.equal(await m.macDinh(), null);
  await m.tayXep(m.viec(), 2);
  assert.equal(await m.macDinh(), 2);
  await m.tach({ noi: 'Bên khaosat nhờ anh in phiếu' }, VIEC('In phiếu cho chị Lan'));
  await m.hoanTac('In phiếu cho chị Lan');
  assert.equal(await m.macDinh(), 2);
  await m.tach({ ...nhom, noi: 'Nhờ anh đặt phòng họp' }, VIEC('Đặt phòng họp tầng năm'));
  await m.hoanTac('Đặt phòng họp tầng năm');
  await m.tayXep(m.viec(nhom), 2);
  assert.equal(await m.macDinh('nhom:5'), 2);
  // Máy xếp theo chính trí nhớ này mà bị hoàn tác thì quên, tới khi người dùng xếp tay lần nữa.
  await m.tach({ noi: 'Nhờ anh in thẻ gửi xe' }, VIEC('In thẻ gửi xe'));
  assert.deepEqual(m.xep('In thẻ gửi xe'), [2, 'theo cuộc trò chuyện']);
  await m.hoanTac('In thẻ gửi xe');
  assert.equal(await m.macDinh(), null);
  await m.tayXep(m.viec(), 1);
  assert.equal(await m.macDinh(), 1);
});

test('cuộc trò chuyện: chỉ tính các lần xếp tay sau lần gỡ gần nhất; dự án bị xóa hẳn không phải là gỡ', async () => {
  const m = moiTruong();
  const [a, b, c] = [m.viec(), m.viec(), m.viec()];
  await m.tayXep(a, 1);
  await m.tayXep(b, 1);
  await m.tayXep(a, null, { sau: 10 });
  assert.equal(await m.macDinh(), null, 'việc b xếp trước lần gỡ');
  await m.tayXep(c, 2);
  assert.equal(await m.macDinh(), 2, 'việc a trống, việc b ở dự án khác nhưng xếp trước lần gỡ');
  const { id } = await taoDuAn(m.env, 't', { ten: 'Lớp đêm' });
  await m.tayXep(m.viec(), id);
  assert.equal(await m.macDinh(), null);
  await xoaDuAn(m.env, 't', id);
  assert.equal(await m.macDinh(), 2);
});

test('cuộc trò chuyện: kéo nhầm trên web rồi bấm Hoàn tác thì nhớ như trước khi kéo', async () => {
  const m = moiTruong();
  // Chưa nhớ gì, việc đang ở dự án AI đoán: kéo sang chỗ khác rồi trả lại không phải là người dùng xếp vào dự án đó.
  const ai = m.viec({ duAn: 1 });
  await m.tayXep(ai, 2);
  await m.tayXep(ai, 1);
  assert.equal(await m.macDinh(), null);
  await m.tayXep(m.viec(), 2);
  for (const v of [m.viec(), ai, m.viec({ duAn: 2 })]) {
    const cu = m.db.prepare('SELECT du_an_id FROM viec WHERE id = ?').get(v).du_an_id;
    for (const nham of [1, 2, null].filter((x) => x !== cu)) {
      await m.tayXep(v, nham, { sau: 10 });
      await m.tayXep(v, cu);
      assert.equal(await m.macDinh(), 2, `việc ở ${cu} kéo nhầm sang ${nham}`);
    }
  }
  // Hai việc khác nhau sửa liền nhau thì không phải là hoàn tác.
  const [x, y] = [m.viec(), m.viec({ duAn: 2 })];
  await m.tayXep(x, 2);
  await m.tayXep(y, null);
  assert.equal(await m.macDinh(), null);
  await m.tayXep(y, 2);
  assert.equal(await m.macDinh(), 2);
  // Trả lại sau vài phút thì là người dùng đổi ý.
  const v = m.viec();
  await m.tayXep(v, 2);
  await m.tayXep(v, null, { sau: 5 });
  assert.equal(await m.macDinh(), null);
});

test('cuộc trò chuyện: việc xếp tay rồi được dọn dữ liệu sang dự án khác thì lấy dự án hiện tại, trừ khi việc khác của cuộc ở dự án khác nữa', async () => {
  const m = moiTruong();
  const [a, b] = [m.viec(), m.viec()];
  const don = (id, duAn) => suaViec(m.env, 't', id, { du_an_id: duAn, ly_do: '[Sửa dữ liệu] xếp lại dự án' });
  await m.tayXep(a, 1);
  await don(a, 2);
  assert.equal(await m.macDinh(), 2);
  await don(b, 1);
  assert.equal(await m.macDinh(), null);
  await m.tayXep(b, 2);
  assert.equal(await m.macDinh(), 2);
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

test('tách việc: nhóm mang từ khóa của một dự án thì người dùng xếp tay một lần là đủ, trước đó máy báo là theo tên nhóm', async () => {
  const m = moiTruong();
  const nhom = { nhom: 'Tổ khaosat tầng 5', cuoc: 'nhom:5' };
  await m.tach({ ...nhom, noi: 'Nhờ anh đặt phòng họp giúp em' }, VIEC('Đặt phòng họp tầng năm'));
  assert.deepEqual(m.xep('Đặt phòng họp tầng năm'), [1, 'theo tên nhóm hoặc người gửi']);
  await suaViec(m.env, 't', m.db.prepare('SELECT MAX(id) AS id FROM viec').get().id, { du_an_id: 2 });
  await m.tach({ ...nhom, noi: 'Nhờ anh in thẻ gửi xe giúp em' }, VIEC('In thẻ gửi xe'));
  assert.deepEqual(m.xep('In thẻ gửi xe'), [2, 'theo cuộc trò chuyện']);
  // Tin trong nhóm nêu nguyên tên dự án khác thì theo tin, không bị tên nhóm làm thành hai dự án.
  await suaViec(m.env, 't', m.viec({ nhom: 'Tổ khaosat', cuoc: 'nhom:6' }), { du_an_id: 1 });
  await m.tach({ nhom: 'Tổ khaosat', cuoc: 'nhom:6', noi: 'Bên Kho sách mới nhờ anh xem báo giá' }, VIEC('Xem báo giá'));
  assert.deepEqual(m.xep('Xem báo giá'), [2, 'tin nêu tên dự án']);
});

test('tách việc: chỉ tên người gửi nêu dự án, hay AI không chỉ ra tin nguồn trong lô của một nhóm, thì theo tên người, tên nhóm', async () => {
  const m = moiTruong();
  const nguoi = { nguoi: 'Tổ khaosat', cuoc: 'nguoi:to' }, nhom = { nhom: 'Tổ khaosat tầng 5', cuoc: 'nhom:5' };
  await m.tach({ ...nguoi, noi: 'Nhờ anh đặt phòng họp giúp em' }, VIEC('Đặt phòng họp tầng năm'));
  assert.deepEqual(m.xep('Đặt phòng họp tầng năm'), [1, 'theo tên nhóm hoặc người gửi']);
  await m.tach([{ ...nhom, noi: 'Mọi người xem giúp em nhé' }, { ...nhom, noi: 'Em cảm ơn cả nhà ạ' }], VIEC('Chuẩn bị nước uống tiếp khách', { tin_so: null }));
  assert.deepEqual(m.xep('Chuẩn bị nước uống tiếp khách'), [1, 'theo tên nhóm hoặc người gửi']);
});

test('tách việc: từ khóa ở chữ ký thư không phải lời của tin', async () => {
  const m = moiTruong();
  const thu = { nguon: 'gmail', nguoi: 'Hoa <hoa@vidu.vn>', tieuDe: 'Nhờ anh hỗ trợ' };
  await suaViec(m.env, 't', m.viec(thu), { du_an_id: 2 });
  for (const [ten, ky] of [['Đặt phòng họp', 'Trân trọng,\nHoa'], ['In thẻ gửi xe', 'Best regards\nHoa'], ['Mượn máy chiếu', '--\nHoa'], ['Dọn kệ sách', 'Thân,\nHoa'], ['Đặt thêm ghế', 'Thân chào,\nHoa']]) {
    await m.tach({ ...thu, noi: `Nhờ anh giúp em việc này ạ.\n\n${ky} - Tổ khaosat` }, VIEC(ten));
    assert.deepEqual(m.xep(ten), [2, 'theo cuộc trò chuyện'], ky);
  }
  await m.tach({ ...thu, noi: 'Kính gửi anh,\nTrân trọng kính mời anh tới xem bản khaosat.\nTrân trọng.' }, VIEC('Xem bản mới'));
  assert.deepEqual(m.xep('Xem bản mới'), [1, 'tin nêu tên dự án'], '"Trân trọng kính mời" là lời của thư');
});

test('tách việc: tên cuộc trò chuyện Zalo không phải lời của tin, tiêu đề thư thì phải', async () => {
  const m = moiTruong();
  const zalo = { nguoi: 'Lan khaosat', tieuDe: 'Lan khaosat', cuoc: 'nguoi:lan' };
  const thu = { nguon: 'gmail', nguoi: 'Lan <lan@vidu.vn>', tieuDe: 'Re: khaosat tuần này' };
  for (const t of [zalo, thu]) await suaViec(m.env, 't', m.viec(t), { du_an_id: 2 });
  await m.tach({ ...zalo, noi: 'Nhờ anh gửi ảnh buổi liên hoan' }, VIEC('Gửi ảnh buổi liên hoan'));
  assert.deepEqual(m.xep('Gửi ảnh buổi liên hoan'), [2, 'theo cuộc trò chuyện']);
  await m.tach({ ...thu, noi: 'Nhờ anh gửi biên bản buổi làm việc' }, VIEC('Gửi biên bản buổi làm việc'));
  assert.deepEqual(m.xep('Gửi biên bản buổi làm việc'), [1, 'tin nêu tên dự án']);
});

const CHAO = `Kính gửi anh,\n\n${'Tuần trước bên em đã gặp chị Lan để thống nhất các đầu việc, chị nhờ em viết thư này báo lại cho anh nắm. '.repeat(4)}\n\n`;

test('tách việc: tên dự án nằm sau đoạn chào dài vẫn tính là tin nêu; tên chỉ có trong thư cũ trích lại, hoặc do AI viết vào tên việc, thì không', async () => {
  const m = moiTruong();
  await suaViec(m.env, 't', m.viec(), { du_an_id: 2 });
  assert.ok(CHAO.length > 400);
  await m.tach({ noi: `${CHAO}Phần khảo sát bạn đọc 2031 còn thiếu bản dự toán, nhờ anh gửi em.` }, VIEC('Gửi bản dự toán'));
  assert.deepEqual(m.xep('Gửi bản dự toán'), [1, 'tin nêu tên dự án']);
  await m.tach({ noi: 'Nhờ anh duyệt giúp em bản mượn phòng' }, VIEC('Duyệt bản khaosat mượn phòng'));
  assert.deepEqual(m.xep('Duyệt bản khaosat mượn phòng'), [2, 'theo cuộc trò chuyện']);
  const thu = { nguon: 'gmail', nguoi: 'Hoa <hoa@vidu.vn>', tieuDe: 'Nhờ anh hỗ trợ' };
  await suaViec(m.env, 't', m.viec(thu), { du_an_id: 2 });
  await m.tach({ ...thu, noi: 'Nhờ anh ký giúp em biên nhận.\n\nVào Th 5, 24 thg 12, 2026 vào lúc 14:05 Bình <binh@vidu.vn> đã viết:\n> Bản khaosat đây em' }, VIEC('Ký biên nhận cho Hoa'));
  assert.deepEqual(m.xep('Ký biên nhận cho Hoa'), [2, 'theo cuộc trò chuyện']);
});

test('tách việc: tin đầu nêu dự án, tin sau mới nhờ việc: AI đưa đúng dự án đó thì theo AI', async () => {
  const m = moiTruong();
  await suaViec(m.env, 't', m.viec(), { du_an_id: 2 });
  const lo = [{ noi: 'Vụ khaosat hôm qua ấy anh' }, { noi: 'Nhờ anh gửi bản dự toán cho chị Lan' }];
  await m.tach(lo, VIEC('Gửi bản dự toán cho chị Lan', { tin_so: 2, du_an: 'Khảo sát bạn đọc 2031' }));
  assert.deepEqual(m.xep('Gửi bản dự toán cho chị Lan'), [1, 'tin nêu tên dự án']);
});

test('tách việc: việc AI phân vân cũng xếp theo thứ tự đó', async () => {
  const m = moiTruong();
  const nhom = { nhom: 'Tổ khaosat', cuoc: 'nhom:5' };
  const hoi = async (t, tieu_de) => {
    await m.tach({ ...nhom, ...t }, { phan_van: [{ tieu_de, tin_so: 1, ly_do: 'chưa rõ' }] });
    const { du_an_id: da, du_an_cach: cach } = JSON.parse(m.db.prepare("SELECT de_xuat FROM cau_hoi_ai WHERE loai = 'them' ORDER BY id DESC").get().de_xuat);
    return [da, cach];
  };
  assert.deepEqual(await hoi({ noi: 'Chắc phải đặt phòng họp anh ạ' }, 'Đặt phòng họp'), [1, 'nhom']);
  await suaViec(m.env, 't', m.viec(nhom), { du_an_id: 2 });
  assert.deepEqual(await hoi({ noi: 'Chắc phải in thẻ gửi xe anh ạ' }, 'In thẻ gửi xe'), [2, 'cuoc']);
  assert.deepEqual(await hoi({ noi: `${CHAO}Bên khaosat chắc cần thêm bản dự toán` }, 'Gửi thêm bản dự toán'), [1, 'ten']);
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

test('ngừng dự án: tin nêu tên dự án đã ngừng thì không rơi sang dự án có từ khóa nằm trong tên đó', async () => {
  const m = moiTruong();
  await taoDuAn(m.env, 't', { ten: 'Lớp đêm', tu_khoa: ['kho sách'] });
  await suaDuAn(m.env, 't', 2, { ngung: true });
  await m.tach({ noi: 'Kho sách mới nhờ anh xem báo giá' }, VIEC('Xem báo giá'));
  assert.deepEqual(m.xep('Xem báo giá'), [null, null]);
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

test('ngừng dự án: bấm Thêm ở ô hỏi khi dự án của đề xuất đã ngừng hoặc đã xóa thì việc mới để trống dự án', async () => {
  const m = moiTruong();
  for (const [ten, boDuAn] of [['Đọc bản thảo phiếu hỏi', () => suaDuAn(m.env, 't', 1, { ngung: true })], ['Gửi phiếu cho anh Bình', () => xoaDuAn(m.env, 't', 1)]]) {
    await suaDuAn(m.env, 't', 1, { ngung: false });
    await m.tach({ noi: 'Bên khaosat vừa gửi bản mới' }, { phan_van: [{ tieu_de: ten, tin_so: 1 }] });
    const q = m.db.prepare('SELECT id, de_xuat FROM cau_hoi_ai ORDER BY id DESC').get();
    assert.equal(JSON.parse(q.de_xuat).du_an_id, 1);
    await boDuAn();
    m.db.prepare("UPDATE cau_hoi_ai SET trang_thai = 'cho' WHERE id = ?").run(q.id);
    assert.match((await apDungTraLoi(m.env, 't', q.id, { chi_so: 0 })).thongbao, /Đã thêm việc/);
    assert.deepEqual(m.xep(ten), [null, null]);
  }
});

test('ngừng dự án: nút của dự án đã ngừng hoặc đã xóa không chuyển việc sang dự án có tên nằm trong tên đó', async () => {
  const m = moiTruong();
  const { id: khoSach } = await taoDuAn(m.env, 't', { ten: 'Kho sách' });
  const hoi = async (tra) => {
    const v = m.viec();
    const q = Number(m.db.prepare(`INSERT INTO cau_hoi_ai (to_chuc_id, viec_id, loai, cau_hoi, lua_chon, trang_thai, tao_luc) VALUES ('t', ?, 'du_an', 'Thuộc dự án nào?', '["Kho sách mới","Kho sách"]', 'cho', ?)`).run(v, luc()).lastInsertRowid);
    const { thongbao } = await apDungTraLoi(m.env, 't', q, tra);
    return [m.db.prepare('SELECT du_an_id FROM viec WHERE id = ?').get(v).du_an_id, thongbao];
  };
  assert.equal((await hoi({ chi_so: 0 }))[0], 2);
  assert.equal((await hoi({ chi_so: 1 }))[0], khoSach);
  await suaDuAn(m.env, 't', 2, { ngung: true });
  for (const tra of [{ chi_so: 0 }, { chu: 'kho sách mới' }]) {
    const [da, bao] = await hoi(tra);
    assert.equal(da, null);
    assert.match(bao, /Kho sách mới không còn nhận việc/);
  }
  assert.equal((await hoi({ chu: 'cho vào kho sách nhé' }))[0], khoSach, 'gõ một câu có tên dự án đang dùng thì vẫn hiểu');
  await xoaDuAn(m.env, 't', 2);
  assert.equal((await hoi({ chi_so: 0 }))[0], null);
});

test('đổi tên dự án: nút ở ô hỏi đang chờ vẫn chuyển việc vào đúng dự án đó', async () => {
  const m = moiTruong();
  const v = m.viec();
  const q = (tc, viec) => Number(m.db.prepare(`INSERT INTO cau_hoi_ai (to_chuc_id, viec_id, loai, cau_hoi, lua_chon, trang_thai, tao_luc) VALUES (?, ?, 'du_an', 'Thuộc dự án nào?', '["Kho sách mới","Kho sách mới tầng 2"]', 'cho', ?)`).run(tc, viec, luc()).lastInsertRowid);
  const [hoi, noiKhac] = [q('t', v), q('k', 0)];
  assert.deepEqual(await suaDuAn(m.env, 't', 2, { ten: 'Thư viện tầng 5' }), {});
  assert.match((await apDungTraLoi(m.env, 't', hoi, { chi_so: 0 })).thongbao, /Đã chuyển vào dự án Thư viện tầng 5/);
  assert.equal(m.db.prepare('SELECT du_an_id FROM viec WHERE id = ?').get(v).du_an_id, 2);
  assert.deepEqual([hoi, noiKhac].map((id) => JSON.parse(m.db.prepare('SELECT lua_chon FROM cau_hoi_ai WHERE id = ?').get(id).lua_chon)), [['Thư viện tầng 5', 'Kho sách mới tầng 2'], ['Kho sách mới', 'Kho sách mới tầng 2']]);
});

test('ngừng dự án: ví dụ sửa tay đưa cho AI chỉ bỏ đúng dự án đã ngừng, không bỏ dự án có tên chứa tên đó', async () => {
  const m = moiTruong();
  const { id: khoSach } = await taoDuAn(m.env, 't', { ten: 'Kho sách' });
  await m.tayXep(m.viec(), 2);
  await m.tayXep(m.viec(), khoSach);
  await suaViec(m.env, 't', m.viec(), { du_an_id: khoSach, ly_do: 'việc của kho' });
  m.db.prepare(`INSERT INTO cau_hoi_ai (id, to_chuc_id, viec_id, loai, cau_hoi, lua_chon, trang_thai, tao_luc) VALUES (9, 't', ?, 'du_an', 'Thuộc dự án nào?', '["Kho sách"]', 'cho', ?)`).run(m.viec(), luc());
  await apDungTraLoi(m.env, 't', 9, { chi_so: 0 });
  const viDu = async () => (await docViecDaSua(m.env, 't')).filter((d) => d.startsWith('- Đổi dự án')).map((d) => d.match(/Chuyển vào dự án ([^"]*)"/)[1]);
  assert.deepEqual(await viDu(), ['Kho sách', 'Kho sách', 'Kho sách', 'Kho sách mới']);
  await suaDuAn(m.env, 't', khoSach, { ngung: true });
  assert.deepEqual(await viDu(), ['Kho sách mới']);
  await suaDuAn(m.env, 't', khoSach, { ngung: false });
  await suaDuAn(m.env, 't', 2, { ngung: true });
  assert.deepEqual(await viDu(), ['Kho sách', 'Kho sách', 'Kho sách']);
});

test('dự án mới tạo thì đang nhận việc', async () => {
  const m = moiTruong();
  const r = await taoDuAn(m.env, 't', { ten: 'Dự án vừa mở' });
  assert.equal((await docDuAn(m.env, 't')).find((d) => d.id === r.id).ngung_luc, null);
});
