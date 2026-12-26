// Ba bước máy tự làm rồi báo, mỗi việc một nút Hoàn tác (người dùng quyết 26/12/2026): xếp dự án, gộp tin trùng, đóng việc khi người nhờ xác nhận.
// Chạy: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { d1, dungCsdl } from './csdl-thu.js';
import { cauXacNhan, hopTenViec } from '../src/may-tu-lam.js';
import { dsDeXuat, hoanTacMayLam } from '../src/de-xuat-tro-ly.js';
import { apDungTraLoi } from '../src/hoi-y-kien.js';
import { suaViec } from '../src/api/viec.js';
import { duAnCuaCuoc, tachViecChoToChuc } from '../src/viec.js';
import { ngayVN, congNgay } from '../src/tien-ich.js';

const loai = (chu) => cauXacNhan(chu)?.loai ?? null;

test('câu xác nhận: cả tin chỉ có lời xác nhận, chào và cảm ơn', () => {
  for (const c of ['em nhận được rồi ạ', 'Em nhận được file rồi ạ, em cảm ơn anh', 'vâng em nhận được rồi ạ em cảm ơn anh nhiều', 'Chị nhận đủ rồi nhé', 'Dạ em đã nhận được danh sách ạ. Em cảm ơn anh!', 'e nhận đc rồi ạ',
    'Bên em đã nhận được hồ sơ của anh ạ', 'Đủ rồi ạ, cảm ơn anh', 'Em nhận được bản cứng rồi nha anh']) assert.equal(loai(c), 'nhan', c);
  for (const c of ['em thấy rồi ạ', 'okie c thấy rồi nhé', 'Em vào được rồi ạ. Em cảm ơn anh', 'dạ em mở được file rồi ạ']) assert.equal(loai(c), 'thay', c);
  for (const c of ['Việc này xong rồi em nhé', 'Thế là xong rồi ạ, cảm ơn anh', 'vụ đó xong rồi nhé']) assert.equal(loai(c), 'xong', c);
  assert.equal(cauXacNhan('Dạ vâng ạ, em nhận được file rồi ạ, em cảm ơn anh').cau, 'em nhận được file rồi ạ');
});

test('câu xác nhận: thư có lời chào, chữ ký và phần trích thư cũ', () => {
  assert.deepEqual(cauXacNhan('Nam thân\r\nTôi đã nhận được rồi\r\nThân\r\nTrần Văn Minh\r\n\r\nOn Wed, Dec 9, 2026 at 10:14 PM Nam <nam@vidu.vn> wrote:\r\n\r\n> Kính gửi thầy,\r\n> Em gửi thầy đề cương, thầy xem giúp em ạ?'), { cau: 'Tôi đã nhận được rồi', loai: 'nhan' });
  assert.equal(loai('Kính gửi anh Nam,\n\nEm đã nhận được hợp đồng ạ.\nEm cảm ơn anh.\n\nTrân trọng,\nHoa\nPhòng Kế toán\n\nVào Thứ 5, 17 thg 12, 2026 vào lúc 09:51 Nam <\nnam@vidu.vn> đã viết:\n> Gửi chị hợp đồng'), 'nhan');
  assert.equal(loai('Em đã nhận được ạ.\n\n-- \nHoa\nĐiện thoại: 0900000000'), 'nhan');
});

// Phần lớn "xong rồi" của người khác là nói phần việc của họ.
test('câu xác nhận: câu của việc khác, câu hỏi, câu nhờ thêm, nhận một phần thì không tính', () => {
  for (const c of ['E xong rồi nhé ạ', 'Chị xử lý xong rồi nha!', 'Xong rồi chú gắn thẻ vào nhé', 'dạ được rồi ạ', 'ok rồi ạ', 'vâng ạ', 'ok a', 'đúng rồi ạ', 'dạ vâng em cảm ơn anh', '',
    'Thầy nhận được rồi chứ?', 'em nhận được rồi ạ?', 'em chưa nhận được ạ', 'chị ko nhận được thêm thông tin nào', 'Em nhận được phần đầu rồi ạ', 'em nhận được rồi ạ, còn danh sách lớp B anh gửi nốt nhé', 'em nhận được rồi nhưng thiếu trang 3',
    'anh gọi cho thư viện báo mình đã nhận được thư và xác nhận lịch nhé ạ', 'Em nhận được yêu cầu của anh rồi ạ', 'Em nhận được thông tin từ chị Lan là anh trông kho', 'Anh nhận rồi cất giúp em với nhé', 'em nhận việc này rồi ạ',
    'Sách hôm qua a gửi em nhận rồi nhỉ,\nmai qua thư viện em mang giúp a 1 cuốn nhé', 'Em gửi tờ trình rồi ạ, anh rà giúp em', 'Em đã gửi lại bản sửa rồi ạ', 'kệ cuối xong rồi bên em cần 1 cái ảnh chụp, anh chụp giúp em nhé',
    'Chúng tôi đã nhận được thư của bạn.\nTrân trọng và cảm ơn.\nThư viện', 'Tổ kho đã nhận được thông tin và sẽ cử người đến.', 'Thư viện đã nhận được lịch và xác nhận mở cửa.', 'Tổ kho đã nhận được thư mời. Do bận kiểm kê nên xin không tham dự.',
    'Gửi tệp: anh-ke-sach.jpg\nBình: Có gì anh giúp em nha | Tôi: xong rồi e nhé | Bình: em thấy rồi ạ', 'em thấy rồi nhưng bấm vào vẫn lỗi ạ', 'ảnh trong thư a là đủ rồi đấy, a gửi thêm nhé']) assert.equal(loai(c), null, c);
});

test('câu xác nhận dài bất thường không treo máy', () => {
  for (const c of ['em nhận được rồi ạ '.repeat(5000), `${'\nVào '.repeat(20000)}x`, 'a '.repeat(40000), `On ${'x'.repeat(80000)}`, `cảm ơn${' anh'.repeat(110)} x`, `em nhận được rồi${' a'.repeat(200)} x`,
    `em nhận được rồi${' em cảm ơn'.repeat(45)} x`, `dear${' anh'.repeat(110)} x`]) {
    const tu = performance.now();
    cauXacNhan(c);
    assert.ok(performance.now() - tu < 200, c.slice(0, 20));
  }
});

test('loại câu phải hợp với tên việc: "nhận được rồi" chỉ đóng việc gửi, trả, báo', () => {
  for (const t of ['Gửi danh sách lớp A cho chị Hoa', '[Zalo] Trả lời thư của chị Hoa', 'Cung cấp số liệu mượn sách', 'Soạn công văn rồi gửi chị Hoa', 'Báo chị Hoa sau khi ký xong']) assert.equal(hopTenViec('nhan', t), true, t);
  for (const t of ['Rà soát phiếu nhập chị Hoa gửi', 'Kiểm tra lại mẫu phiếu trước khi gửi nhà sách', 'Theo dõi ý kiến chị Hoa', 'Nhờ chị Hoa gửi số liệu', 'Giao Dũng gửi báo cáo']) assert.equal(hopTenViec('nhan', t), false, t);
  assert.equal(hopTenViec('thay', 'Mở quyền truy cập web cho Dũng'), true);
  assert.equal(hopTenViec('thay', 'Gửi lại đường dẫn cho Dũng'), true);
  assert.equal(hopTenViec('thay', 'Rà soát danh mục'), false);
  assert.equal(hopTenViec('xong', 'Rà soát danh mục'), true);
});

// --- Cả luồng: tin tới, AI trả kết quả, máy tự làm rồi báo, người dùng hoàn tác ---

const luc = (ngay = 0) => new Date(Date.now() - ngay * 86400000).toISOString();
const MAI = congNgay(ngayVN(), 1);

function moiTruong() {
  const db = dungCsdl();
  db.exec("INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('t', 'T', 'x'), ('k', 'K', 'x')");
  db.exec("INSERT INTO du_an (id, to_chuc_id, ten, tu_khoa, tao_luc) VALUES (1, 't', 'Khảo sát bạn đọc', '[\"bandoc\"]', 'x'), (2, 't', 'Kho sách mới', '[]', 'x')");
  const env = { CSDL: d1(db), AI: { run: async (_m, { messages }) => { env.loiNhac = messages.map((x) => x.content).join('\n'); return { response: JSON.stringify({ viec: [], phan_van: [], ghi_nho: [], lien_ket: [], ...env.tra }) }; } } };
  let so = 0;
  const tin = ({ cuoc = 'ca-nhan:hoa', nhom = null, nguoi = 'Cô Hoa', noi = 'Nhờ em gửi danh sách', nguon = 'zalo', da_tach = 1 } = {}) => Number(db.prepare(
    'INSERT INTO tin_nhan (to_chuc_id, nguon, ma_goc, nguoi_gui, nhom, noi_dung, thoi_diem, tao_luc, ma_hoi_thoai, da_tach) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  ).run('t', nguon, `m${++so}`, nguoi, nhom, noi, luc(), luc(), nguon === 'zalo' ? cuoc : null, da_tach).lastInsertRowid);
  const viec = ({ ten, han = null, gio = null, giao = null, tt = 'mo', truoc = 1, tay = false, ...t }) => Number(db.prepare(
    `INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, han_ngay, gio_hen, giao_cho, tin_nhan_id, nguon, tao_luc, cap_nhat_luc, xong_luc) VALUES ('t', ?, ?, ?, ?, ?, ?, 'zalo', ?, ?, ?)`,
  ).run(ten, tt, han, gio, giao, tay ? null : tin(t), luc(truoc), luc(truoc), tt === 'xong' ? luc(0.5) : null).lastInsertRowid);
  return {
    db, env, tin, viec,
    doc: (id) => ({ ...db.prepare('SELECT * FROM viec WHERE id = ?').get(id) }),
    theoTen: (ten) => db.prepare("SELECT * FROM viec WHERE to_chuc_id = 't' AND tieu_de = ? ORDER BY id").all(ten).map((r) => ({ ...r })),
    may: () => db.prepare("SELECT * FROM de_xuat_tro_ly WHERE khoa LIKE 'may:%' ORDER BY id").all().map((r) => ({ ...r, du_lieu: JSON.parse(r.du_lieu) })),
    suKien: (id, loaiSk) => db.prepare('SELECT noi_dung FROM viec_su_kien WHERE viec_id = ? AND loai = ? ORDER BY id').all(id, loaiSk).map((r) => r.noi_dung),
    // Một tin mới tới và AI trả kết quả tra.
    nhan: async (t, tra) => { env.tra = tra; const id = tin({ ...t, da_tach: 0 }); await tachViecChoToChuc(env, 't'); return id; },
    ao: (id, o = {}) => ({ lien_ket: [{ viec: `V${id}`, tin_so: 1, tien_do: 'Bên kia đã nhận được', xong: true, ...o }] }),
  };
}

test('đóng việc: người nhờ nhắn riêng là đã nhận được thì đóng, báo kèm câu trích, hoàn tác được, đóng lại được', async () => {
  const m = moiTruong();
  const v = m.viec({ ten: 'Gửi danh sách lớp A cho cô Hoa' });
  const tinId = await m.nhan({ noi: 'Cô nhận được danh sách rồi nhé, cảm ơn em' }, m.ao(v));
  assert.equal(m.doc(v).trang_thai, 'xong');
  assert.ok(m.doc(v).xong_luc);
  assert.match(m.doc(v).ghi_chu, /Bên kia đã nhận được \(máy đã đóng việc\)/);
  assert.doesNotMatch(m.doc(v).ghi_chu, /có vẻ đã đủ/);
  assert.equal(m.suKien(v, 'xong').length, 1);
  const [d] = m.may();
  assert.deepEqual([d.loai, d.trang_thai, d.xu_ly_qua, d.du_lieu.viec_id, d.du_lieu.tin_nhan_id], ['may_dong', 'duyet', 'may', v, tinId]);
  assert.equal(d.tieu_de, 'Đóng "Gửi danh sách lớp A cho cô Hoa": Cô Hoa nhắn "Cô nhận được danh sách rồi nhé"');

  assert.equal((await hoanTacMayLam(m.env, 'k', d.id)).ma, 404, 'tổ chức khác không hoàn tác được');
  m.db.prepare("UPDATE viec SET cap_nhat_luc = '2030-01-01' WHERE id = ?").run(v); // tác vụ gợi ý sửa cột này mỗi giờ, không được cản hoàn tác
  const kq = await hoanTacMayLam(m.env, 't', d.id, { qua: 'telegram' });
  assert.deepEqual(kq, { ok: true, chu: 'Đã mở lại: Gửi danh sách lớp A cho cô Hoa.' });
  assert.deepEqual([m.doc(v).trang_thai, m.doc(v).xong_luc, m.doc(v).can_dong_bo], ['mo', null, 1]);
  assert.equal(m.suKien(v, 'mo_lai').length, 1);
  assert.deepEqual([m.may()[0].trang_thai, m.may()[0].xu_ly_qua], ['bo', 'telegram']);
  assert.equal((await hoanTacMayLam(m.env, 't', d.id)).ma, 409);
  assert.equal(m.suKien(v, 'mo_lai').length, 1, 'bấm hai lần chỉ chạy một lần');

  await m.nhan({ noi: 'Em ơi cô nhận được file rồi nhé' }, m.ao(v, { tien_do: 'Cô Hoa đã nhận được file' }));
  assert.equal(m.doc(v).trang_thai, 'xong');
  assert.equal(m.may().length, 2, 'mỗi lần máy làm có một dòng riêng');
  assert.equal((await hoanTacMayLam(m.env, 't', m.may()[1].id)).ok, true);
});

test('đóng việc: thư trả lời của chính người đang chờ', async () => {
  const m = moiTruong();
  const thu = { nguon: 'gmail', nguoi: '"Trần Minh" <minh@vidu.vn>' };
  const v = m.viec({ ten: 'Gửi đề cương cho thầy Minh', ...thu });
  await m.nhan({ ...thu, noi: 'Nam thân\r\nTôi đã nhận được rồi\r\nThân\r\nTrần Minh\r\n\r\nOn Wed, Dec 9, 2026 at 10:14 PM Nam <nam@vidu.vn> wrote:\r\n> Em gửi thầy đề cương' }, m.ao(v));
  assert.equal(m.doc(v).trang_thai, 'xong');
  assert.equal(m.may()[0].tieu_de, 'Đóng "Gửi đề cương cho thầy Minh": Trần Minh viết "Tôi đã nhận được rồi"');
});

test('đóng việc: thiếu một điều kiện thì chỉ gợi ý như trước, không đóng', async () => {
  const RO = 'Cô nhận được rồi nhé';
  const ca = {
    'nhóm nhiều người': [{ cuoc: 'nhom:1', nhom: 'Nhóm A' }, { cuoc: 'nhom:1', nhom: 'Nhóm A', noi: RO }],
    'tin do chính mình gửi': [{}, { nguoi: 'Tôi', noi: 'em nhận được rồi ạ' }],
    'việc sinh từ cuộc trò chuyện khác': [{ cuoc: 'ca-nhan:binh', nguoi: 'Bình' }, { noi: RO }],
    'việc không có tin gốc': [{ tay: true }, { noi: RO }],
    'việc đã giao cho người đó': [{ giao: 'Cô Hoa' }, { noi: RO }],
    'tên việc không phải việc gửi': [{ ten: 'Rà soát danh sách cô Hoa gửi' }, { noi: RO }],
    'câu chưa rõ': [{}, { noi: 'Cô nhận được rồi nhé, còn danh sách lớp B em gửi nốt' }],
    'AI chưa coi là đủ': [{}, { noi: RO }, { xong: false }],
  };
  for (const [ten, [cu, moi, o]] of Object.entries(ca)) {
    const m = moiTruong();
    const v = m.viec({ ten: 'Gửi danh sách lớp A cho cô Hoa', ...cu });
    await m.nhan(moi, m.ao(v, o));
    assert.equal(m.doc(v).trang_thai, 'mo', ten);
    assert.equal(m.may().length, 0, ten);
    assert.equal(/có vẻ đã đủ/.test(m.doc(v).ghi_chu), o?.xong !== false, ten);
  }
});

test('đóng việc: cùng cuộc trò chuyện còn hai việc hợp với câu đó thì không đoán', async () => {
  const m = moiTruong();
  const a = m.viec({ ten: 'Gửi danh sách lớp A cho cô Hoa' });
  const b = m.viec({ ten: 'Gửi biên bản họp cho cô Hoa' });
  await m.nhan({ noi: 'Cô nhận được rồi nhé' }, m.ao(a));
  assert.deepEqual([m.doc(a).trang_thai, m.doc(b).trang_thai], ['mo', 'mo']);
  await suaViec(m.env, 't', b, { trang_thai: 'xong' });
  await m.nhan({ noi: 'Cô nhận được danh sách rồi nhé' }, m.ao(a, { tien_do: 'Cô Hoa đã nhận được danh sách' }));
  assert.equal(m.doc(a).trang_thai, 'xong');
});

// Dựng theo 12 lần AI ghi "có vẻ đã đủ" mà việc còn phải làm (26/12/2026); tên và lời tin viết mới.
test('đóng việc: 12 kiểu AI từng báo đủ nhầm, máy không đóng ca nào', async () => {
  const ca = [
    ['Tham gia phỏng vấn bạn đọc', 'Thông báo: Tham gia phỏng vấn bạn đọc lúc 9:15 hôm nay'],
    ['Làm trang tra cứu cho nửa số kệ sách', 'Từ mai các tổ làm trên web để phòng em theo dõi tiến độ a nhé'],
    ['Chuẩn bị nút gửi bản nháp để góp ý', 'Đợt sau a chuẩn bị nút để các tổ gửi góp ý cho nhau nhé'],
    ['Hỏi trưởng phòng tên phòng đọc mới rồi báo chị Lan', 'Chị xác nhận lại là 10 người em nhé'],
    ['Theo dõi ý kiến chị Lan về phiếu mượn máy', 'Chị bỏ số điện thoại rồi, khi nào hỏng máy thì điền vào phiếu gửi bên cho mượn'],
    ['Kiểm tra lại mẫu phiếu trước khi gửi bên cho mượn', 'Chị sửa xong rồi, em gửi lại cho tổ kho giúp chị nhé'],
    ['Phản hồi thư của phòng đọc về đề cương', 'Em đã gửi đề cương cho thầy rồi ạ'],
    ['Chốt cách ký nhận danh mục sách', 'Các tổ ký nhận tên và số lượng sách trên phần mềm, xong rồi xuất file nhé a'],
    ['Báo Loan thay bảng tên phòng đọc', 'Thay bảng tên phòng đọc bằng bảng tên phòng máy - báo Loan'],
    ['Phản hồi câu hỏi về tiêu chí chọn sách', 'Cô gửi phản hồi về tiêu chí rồi nhé, em xem'],
    ['Rà soát phiếu nhập và danh sách thẻ', 'Em gửi danh sách xong rồi ạ, anh rà soát giúp em'],
    ['Cập nhật danh mục sách lên hệ thống mới', 'Tổ kho đã nhận được thông tin, xin gửi lại nội dung cập nhật'],
  ];
  for (const [ten, noi] of ca) {
    const m = moiTruong();
    const v = m.viec({ ten });
    await m.nhan({ noi }, m.ao(v));
    assert.equal(m.doc(v).trang_thai, 'mo', ten);
    assert.match(m.doc(v).ghi_chu, /có vẻ đã đủ, anh xem rồi đóng việc/);
  }
});

const VIEC_MOI = (o = {}) => ({ viec: [{ tieu_de: 'Gửi lại bản đã ký', nhom: 3, tin_so: 1, ...o }] });

test('xếp dự án: việc mới ghi lại dự án máy đã xếp và vì sao; hoàn tác là một lần người dùng sửa', async () => {
  for (const [cach, viSao, tra] of [['ten', 'tin nêu tên dự án', {}], ['cuoc', 'theo cuộc trò chuyện', {}], ['ai', 'AI đoán, anh xem lại', { du_an: 'Kho sách mới' }]]) {
    const m = moiTruong();
    if (cach === 'cuoc') await suaViec(m.env, 't', m.viec({ ten: 'Việc trước đó' }), { du_an_id: 2 });
    await m.nhan({ noi: cach === 'ten' ? 'Bên bandoc nhờ em gửi lại bản đã ký' : 'Nhờ em gửi lại bản đã ký' }, VIEC_MOI(tra));
    const [v] = m.theoTen('Gửi lại bản đã ký');
    const da = cach === 'ten' ? 1 : 2;
    assert.equal(v.du_an_id, da, cach);
    const [d] = m.may();
    assert.deepEqual([d.loai, d.du_lieu.viec_id, d.du_lieu.du_an_id, d.du_lieu.cach], ['may_xep_du_an', v.id, da, cach]);
    assert.equal(d.tieu_de, `Xếp "Gửi lại bản đã ký" vào dự án ${da === 1 ? 'Khảo sát bạn đọc' : 'Kho sách mới'} (${viSao})`);
    if (cach === 'cuoc') assert.equal(await duAnCuaCuoc(m.env, 't', 'ca-nhan:hoa'), 2);
    assert.equal((await hoanTacMayLam(m.env, 't', d.id)).ok, true);
    assert.deepEqual([m.doc(v.id).du_an_id, m.doc(v.id).can_dong_bo], [null, 1]);
    assert.deepEqual(m.suKien(v.id, 'doi_du_an'), ['Gỡ khỏi dự án']);
    assert.equal(await duAnCuaCuoc(m.env, 't', 'ca-nhan:hoa'), null, 'cuộc trò chuyện này không còn dự án mặc định');
  }
});

test('xếp dự án: việc không có dự án hoặc người dùng tự thêm thì không ghi là máy làm', async () => {
  const m = moiTruong();
  await m.nhan({}, VIEC_MOI());
  assert.equal(m.theoTen('Gửi lại bản đã ký')[0].du_an_id, null);
  assert.equal(m.may().length, 0);
});

test('xếp dự án: người dùng đã đổi dự án sau đó thì hoàn tác không ghi đè, nút vẫn dùng được khi trả lại', async () => {
  const m = moiTruong();
  await m.nhan({ noi: 'Bên bandoc nhờ em gửi lại bản đã ký' }, VIEC_MOI());
  const [v] = m.theoTen('Gửi lại bản đã ký');
  await suaViec(m.env, 't', v.id, { du_an_id: 2 });
  const kq = await hoanTacMayLam(m.env, 't', m.may()[0].id);
  assert.equal(kq.ma, 409);
  assert.match(kq.loi, /đã đổi sau đó/);
  assert.equal(m.doc(v.id).du_an_id, 2);
  assert.equal(m.may()[0].trang_thai, 'duyet');
});

test('xếp dự án: việc AI phân vân, người dùng bấm Thêm thì dự án máy chọn cũng được ghi để hoàn tác', async () => {
  const m = moiTruong();
  await m.nhan({ noi: 'Bên bandoc chắc cần em gửi lại bản đã ký' }, { phan_van: [{ tieu_de: 'Gửi lại bản đã ký', tin_so: 1, ly_do: 'chưa rõ' }] });
  const hoi = m.db.prepare("UPDATE cau_hoi_ai SET trang_thai = 'cho' WHERE loai = 'them' RETURNING id").get(); // như sau khi bot gửi ô hỏi
  await apDungTraLoi(m.env, 't', hoi.id, { chi_so: 0 });
  assert.equal(m.theoTen('Gửi lại bản đã ký')[0].du_an_id, 1);
  assert.equal(m.may()[0]?.du_lieu.cach, 'ten');
});

test('gộp: tin của người khác trùng việc đã có thì báo; hai tin gộp vào một việc hoàn tác riêng từng tin', async () => {
  const m = moiTruong();
  const v = m.viec({ ten: 'Gửi lại bản đã ký', han: MAI });
  const b = await m.nhan({ cuoc: 'ca-nhan:binh', nguoi: 'Bình', noi: 'Mai em gửi lại bản đã ký giúp anh nhé' }, VIEC_MOI({ han_ngay: MAI, ghi_chu: 'Bình nhờ' }));
  await m.nhan({ cuoc: 'ca-nhan:chi', nguoi: 'Chi', noi: 'Mai anh gửi lại bản đã ký cho em với' }, VIEC_MOI({ han_ngay: MAI }));
  assert.equal(m.theoTen('Gửi lại bản đã ký').length, 1);
  const [x, y] = m.may();
  assert.deepEqual([x.loai, x.tieu_de], ['may_gop', 'Gộp tin của Bình vào việc "Gửi lại bản đã ký"']);
  assert.equal(y.tieu_de, 'Gộp tin của Chi vào việc "Gửi lại bản đã ký"');
  assert.deepEqual(await hoanTacMayLam(m.env, 't', x.id), { ok: true, chu: 'Đã tách thành việc riêng: Gửi lại bản đã ký.' });
  const [cu, moi, ...thua] = m.theoTen('Gửi lại bản đã ký');
  assert.equal(thua.length, 0);
  assert.equal(cu.id, v);
  assert.deepEqual([moi.tin_nhan_id, moi.han_ngay, moi.nguon, moi.trang_thai], [b, MAI, 'zalo', 'mo']);
  assert.match(moi.ghi_chu, /Bình nhờ/);
  assert.equal((await hoanTacMayLam(m.env, 't', y.id)).ok, true);
  assert.equal(m.theoTen('Gửi lại bản đã ký').length, 3);
});

test('gộp: cùng cuộc trò chuyện là nhắc lại việc cũ, chỉ ghi lịch sử việc, không báo', async () => {
  const m = moiTruong();
  const v = m.viec({ ten: 'Gửi lại bản đã ký', han: MAI });
  await m.nhan({ noi: 'Em nhớ mai gửi lại bản đã ký nhé' }, VIEC_MOI({ han_ngay: MAI }));
  assert.equal(m.suKien(v, 'tin_trung').length, 1);
  assert.equal(m.may().length, 0);
});

test('gộp: tin gộp vào có thêm giờ thì hoàn tác trả giờ cũ, trừ khi giờ đã bị đổi tiếp', async () => {
  for (const doiTiep of [false, true]) {
    const m = moiTruong();
    const v = m.viec({ ten: 'Gửi lại bản đã ký', han: MAI });
    await m.nhan({ cuoc: 'ca-nhan:binh', nguoi: 'Bình', noi: 'Mai 15h em gửi lại bản đã ký giúp anh nhé' }, VIEC_MOI({ han_ngay: MAI, gio_hen: '15:00' }));
    assert.equal(m.doc(v).gio_hen, '15:00');
    if (doiTiep) await suaViec(m.env, 't', v, { gio_hen: '16:00' });
    assert.equal((await hoanTacMayLam(m.env, 't', m.may()[0].id)).ok, true);
    assert.deepEqual([m.doc(v).han_ngay, m.doc(v).gio_hen], [MAI, doiTiep ? '16:00' : null]);
    assert.equal(m.theoTen('Gửi lại bản đã ký')[1].gio_hen, '15:00');
  }
});

test('gộp: tin của người khác bị bỏ vì việc cùng tên vừa xong cũng được báo, hoàn tác thì thành việc mới', async () => {
  const m = moiTruong();
  m.viec({ ten: 'Gửi lại bản đã ký', tt: 'xong' });
  await m.nhan({ cuoc: 'ca-nhan:binh', nguoi: 'Bình', noi: 'Em gửi lại bản đã ký cho anh nhé' }, VIEC_MOI());
  assert.equal(m.theoTen('Gửi lại bản đã ký').length, 1);
  assert.equal(m.may()[0].tieu_de, 'Không thêm việc từ tin của Bình, vì "Gửi lại bản đã ký" vừa xong');
  await hoanTacMayLam(m.env, 't', m.may()[0].id);
  assert.equal(m.theoTen('Gửi lại bản đã ký')[1].trang_thai, 'mo');
});

test('trang Trợ lý: việc máy làm và cuộc hẹn tự đóng nằm riêng, không lẫn vào lịch sử đề xuất', async () => {
  const m = moiTruong();
  await m.nhan({ noi: 'Bên bandoc nhờ em gửi lại bản đã ký' }, VIEC_MOI());
  const hen = m.viec({ ten: 'Họp khoa', tt: 'xong' });
  m.db.prepare("INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, noi_dung, luc) VALUES ('t', ?, 'dong_hen', 'x', ?)").run(hen, luc());
  const ds = await dsDeXuat(m.env, 't');
  assert.deepEqual([ds.cho.length, ds.lich_su.length], [0, 0]);
  assert.deepEqual(ds.may_lam.map((r) => [r.loai, r.trang_thai]), [['may_xep_du_an', 'duyet']]);
  assert.deepEqual(ds.hen_dong.map((r) => [r.id, r.tieu_de]), [[hen, 'Họp khoa']]);
  await suaViec(m.env, 't', hen, { trang_thai: 'mo' });
  assert.deepEqual((await dsDeXuat(m.env, 't')).hen_dong, [], 'đã mở lại thì không nêu nữa');
});

test('AI nhận mọi việc mở của chính cuộc trò chuyện, kể cả việc cũ ngoài 60 việc mới nhất', async () => {
  const m = moiTruong();
  const cu = m.viec({ ten: 'Gửi danh sách lớp A cho cô Hoa' });
  for (let i = 0; i < 70; i++) m.viec({ ten: `Việc khác số ${i}`, cuoc: `ca-nhan:x${i}` });
  await m.nhan({ noi: 'Cô nhận được rồi nhé' }, m.ao(cu));
  assert.match(m.env.loiNhac, new RegExp(`\\[V${cu}\\] Gửi danh sách lớp A`));
  assert.doesNotMatch(m.env.loiNhac, /Việc khác số 3\b/);
  assert.equal(m.doc(cu).trang_thai, 'xong');
});
