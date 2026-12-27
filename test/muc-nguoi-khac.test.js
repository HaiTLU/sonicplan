// Luồng của mục "Của người khác" (người dùng chọn 27/12/2026): tin tới, AI đọc, máy kiểm lại, ghi vào mục riêng, báo mỗi giờ, nút "Của tôi".
// Luật kiểm từng câu nằm ở test/viec-nguoi-khac.test.js. Chạy: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { d1, dungCsdl } from './csdl-thu.js';
import { chayAi } from '../src/ai.js';
import { xuLyDeXuatTroLy } from '../src/api/de-xuat-tro-ly.js';
import { dsDeXuat, dsNguoiKhac, hoanTacMayLam } from '../src/de-xuat-tro-ly.js';
import { docCaiDat, ghiCaiDat } from '../src/hop-tin.js';
import { apDungTraLoi } from '../src/hoi-y-kien.js';
import { maHoa } from '../src/ma-hoa.js';
import { CONG_CU } from '../src/mcp.js';
import { CAC_TAC_VU } from '../src/tac-vu.js';
import { biMatWebhook, nhanWebhook } from '../src/telegram.js';
import { congNgay, ngayVN } from '../src/tien-ich.js';
import { tachViecChoToChuc, xuLyVanBanTrucTiep } from '../src/viec.js';

const luc = (ngay = 0) => new Date(Date.now() - ngay * 86400000).toISOString();
const [MAI, KIA] = [congNgay(ngayVN(), 1), congNgay(ngayVN(), 3)];
const ngan = (ngay) => `${ngay.slice(8)}/${ngay.slice(5, 7)}`;
const TRUA = new Date(`${MAI}T12:00:00+07:00`).toISOString(); // giờ báo, sau mọi tin vừa tạo trong bài
const BOT = '123456:abc';
const KHOA = Buffer.alloc(32, 7).toString('base64');
const BOT_MA_HOA = await maHoa({ token: BOT, ten: 'bot' }, KHOA);

const NOI = '@Lan gửi bảng kê kho sách giúp chị nhé';
const KHAC = (o = {}) => ({ tieu_de: 'Gửi bảng kê kho sách', nguoi_lam: '@Lan', can_cu: '@Lan gửi bảng kê kho sách', tin_so: 1, ...o });

// Người dùng tên Lê Minh Hà. AI chính là trạm giả; duPhong: trạm tắt, câu trả lời tới từ Workers AI giả.
function moiTruong({ duPhong = false } = {}) {
  const db = dungCsdl();
  db.prepare("INSERT INTO cai_dat (to_chuc_id, khoa, gia_tri) VALUES ('', 'telegram_bot', ?)").run(BOT_MA_HOA);
  db.exec(`INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('t', 'T', 'x'), ('k', 'K', 'x');
    INSERT INTO nguoi_dung (id, email, ten, tao_luc) VALUES ('n', 'ha@vidu.vn', 'Lê Minh Hà', 'x');
    INSERT INTO thanh_vien (to_chuc_id, nguoi_dung_id, vai_tro, tao_luc) VALUES ('t', 'n', 'chu', 'x');
    INSERT INTO du_an (id, to_chuc_id, ten, tu_khoa, tao_luc) VALUES (1, 't', 'Khảo sát bạn đọc', '["bandoc"]', 'x')`);
  const traLoi = () => JSON.stringify({ viec: [], phan_van: [], ghi_nho: [], lien_ket: [], ...m.tra });
  const env = {
    CSDL: d1(db), KHOA_MA_HOA: KHOA,
    AI: { run: async () => ({ response: traLoi() }) },
    TRAM_NOI_BO: { phong: () => ({ xuLy: async (_h, d) => { m.loiNhac = d.loi_nhac; return duPhong ? { loi: 'trạm tắt' } : { ket_qua: traLoi() }; } }) },
  };
  let so = 0;
  const tin = ({ cuoc = 'nhom:1', nhom = 'Tổ kho sách', nguoi = 'Chị Mai', noi = NOI, nguon = 'zalo', tieuDe = null, ngay = 0 } = {}) => Number(db.prepare(
    'INSERT INTO tin_nhan (to_chuc_id, nguon, ma_goc, nguoi_gui, nhom, noi_dung, thoi_diem, tao_luc, ma_hoi_thoai, da_tach, tieu_de) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)',
  ).run('t', nguon, `m${++so}`, nguoi, nhom, noi, luc(ngay), luc(), nguon === 'zalo' ? cuoc : null, tieuDe).lastInsertRowid);
  const doc = (cau, ...t) => db.prepare(cau).all(...t).map((r) => ({ ...r }));
  const m = {
    db, env, tin, tra: {},
    viec: () => doc("SELECT * FROM viec WHERE to_chuc_id = 't' ORDER BY id"),
    khac: () => doc("SELECT * FROM de_xuat_tro_ly WHERE loai = 'may_nguoi_khac' ORDER BY id").map((r) => ({ ...r, du_lieu: JSON.parse(r.du_lieu) })),
    hoi: () => doc('SELECT * FROM cau_hoi_ai ORDER BY id').map((r) => ({ ...r, de_xuat: JSON.parse(r.de_xuat || 'null') })),
    // Các tin của một cuộc trò chuyện tới cùng lúc, AI trả các mục nguoiKhac (và tra).
    nhan: async (ds, nguoiKhac = [KHAC()], tra = {}) => {
      m.tra = { viec_nguoi_khac: nguoiKhac, ...tra };
      const id = [ds].flat().map((t) => tin(t));
      await tachViecChoToChuc(env, 't');
      return id;
    },
  };
  return m;
}
const dem = (m) => [m.viec().length, m.khac().length, m.hoi().length];

test('nhóm nhờ đích danh người khác: ghi vào mục riêng, không thành việc của người dùng, không hỏi, không báo trên web', async () => {
  const m = moiTruong();
  const [id] = await m.nhan({ noi: `@Lan gửi bảng kê kho sách cho bandoc giúp chị trước ngày ${ngan(KIA)} nhé` }, [KHAC()]);
  assert.deepEqual(dem(m), [0, 1, 0]);
  assert.equal(m.db.prepare('SELECT da_tach FROM tin_nhan WHERE id = ?').get(id).da_tach, 1, 'đọc xong bình thường, không tính là tin không tách được');
  assert.equal(m.db.prepare('SELECT COUNT(*) AS n FROM thong_bao').get().n, 0);
  const [d] = m.khac();
  assert.deepEqual([d.to_chuc_id, d.tieu_de, d.trang_thai, d.xu_ly_qua], ['t', 'Lan: Gửi bảng kê kho sách', 'duyet', 'may']);
  assert.match(d.khoa, new RegExp(`^may:nguoi_khac:${id}:`));
  const { moi, ...con } = d.du_lieu;
  assert.deepEqual([moi.tieu_de, moi.han_ngay, moi.ghi_chu], ['Gửi bảng kê kho sách', KIA, 'Nhóm Tổ kho sách. Chị Mai: "@Lan gửi bảng kê kho sách"']);
  assert.deepEqual(con, { nguoi_lam: 'Lan', nguoi_nho: 'Chị Mai', can_cu: '@Lan gửi bảng kê kho sách', tin_nhan_id: id, du_an_id: 1, du_an_cach: 'ten', nguon: 'zalo', cuoc: 'nhom:1' });
  await m.nhan({ cuoc: 'nhom:2', nhom: 'Nhóm kho sách' });
  await m.nhan({ nguon: 'gmail', nhom: null, nguoi: 'Chị Mai <mai@vidu.vn>', tieuDe: 'Bảng kê', noi: 'Dear Lan,\n\nLan gửi bảng kê kho sách giúp chị nhé' }, [KHAC({ nguoi_lam: 'Lan', can_cu: 'Lan gửi bảng kê kho sách' })]);
  assert.deepEqual(m.khac().slice(1).map((x) => [x.du_lieu.nguoi_nho, x.du_lieu.moi.ghi_chu]), [['Chị Mai', 'Nhóm kho sách. Chị Mai: "@Lan gửi bảng kê kho sách"'], ['Chị Mai', 'Chị Mai: "Lan gửi bảng kê kho sách"']]);
});

test('AI được dặn: việc của người khác ghi vào mảng riêng, không ghi vào viec', async () => {
  const m = moiTruong();
  await m.nhan({}, []);
  assert.match(m.loiNhac, /"viec_nguoi_khac":\{"type":"array"/);
  assert.match(m.loiNhac, /\n7\) [^\n]*ghi vào mảng viec_nguoi_khac/);
  assert.match(m.loiNhac, /\nviec_nguoi_khac: [^\n]*Cuộc trò chuyện riêng thì để mảng này rỗng/, 'nhắn riêng: việc người kia nhờ, kể cả nhờ nhắn lại cho ai, vẫn là việc của người dùng');
});

test('người làm là người dùng thì thành việc của họ, đi cùng đường với việc thường', async () => {
  const m = moiTruong();
  const [, id] = await m.nhan([{ noi: 'chào cả tổ' }, { noi: `anh Hà gửi bảng kê kho sách giúp em trước ngày ${ngan(KIA)} nhé` }], [KHAC({ nguoi_lam: 'anh Hà', can_cu: 'anh Hà gửi bảng kê kho sách', tin_so: null })]);
  assert.deepEqual(dem(m), [1, 0, 0]);
  const [v] = m.viec();
  assert.deepEqual([v.tieu_de, v.han_ngay, v.tin_nhan_id, v.nguon, v.trang_thai], ['Gửi bảng kê kho sách', KIA, id, 'zalo', 'mo']);
  assert.equal(m.db.prepare("SELECT COUNT(*) AS n FROM thong_bao WHERE loai = 'viec_moi'").get().n, 1);
});

test('việc của người dùng nằm nhầm mảng: tên hai chữ mà tin có nêu ngày thì giữ; lô đã quá 10 việc cũng không bị cắt', async () => {
  const m = moiTruong();
  await m.nhan({ noi: `anh Hà gửi CV trước ngày ${ngan(KIA)} nhé` }, [KHAC({ tieu_de: 'Gửi CV', nguoi_lam: 'anh Hà', can_cu: 'anh Hà gửi CV' })]);
  assert.deepEqual(m.viec().map((v) => [v.tieu_de, v.han_ngay]), [['Gửi CV', KIA]]);

  const n = moiTruong();
  const viec = ['Ký giấy giới thiệu', 'Đặt lịch bảo trì máy quét', 'In nhãn giá sách', 'Sửa mục lục tạp chí', 'Kiểm lại sổ mượn', 'Dán mã vạch tầng hai', 'Soạn thông báo nghỉ lễ', 'Mua mực máy in', 'Trả lời bạn đọc', 'Khóa cửa kho', 'Tưới cây hành lang'].map((tieu_de) => ({ tieu_de, tin_so: 1 }));
  await n.nhan({ noi: 'anh Hà gửi bảng kê kho sách giúp em nhé' }, [KHAC({ nguoi_lam: 'anh Hà', can_cu: 'anh Hà gửi bảng kê kho sách' })], { viec });
  assert.deepEqual([n.viec().length, n.viec().some((v) => v.tieu_de === 'Gửi bảng kê kho sách')], [11, true]);
});

test('chưa chắc thì hỏi như ô hỏi có sẵn; bấm Thêm thì thành việc', async () => {
  const m = moiTruong();
  const [id] = await m.nhan({ noi: `@Lan gửi bảng kê kho sách trước ngày ${ngan(KIA)}, anh Hà xem lại nhé` });
  assert.deepEqual(dem(m), [0, 0, 1]);
  const [c] = m.hoi();
  assert.deepEqual([c.loai, c.tin_nhan_id, c.boi_canh, c.de_xuat.tieu_de, c.de_xuat.han_ngay, c.de_xuat.han_chot], ['them', id, 'Tổ kho sách', 'Gửi bảng kê kho sách', KIA, false]);
  m.db.exec("UPDATE cau_hoi_ai SET trang_thai = 'cho'");
  assert.match((await apDungTraLoi(m.env, 't', c.id, { chi_so: 0 })).thongbao, /^Đã thêm việc: Gửi bảng kê kho sách\./);
  assert.deepEqual([m.viec()[0].han_ngay, m.viec()[0].tin_nhan_id], [KIA, id]);
  // AI không chỉ ra tin nào, câu căn cứ cũng không có trong tin: vẫn hỏi, gắn với tin cuối của cuộc trò chuyện.
  const n = moiTruong();
  const cac = await n.nhan([{ noi: 'anh Hà xem giúp em nhé' }, { noi: 'cái này gấp ạ' }], [KHAC({ tieu_de: 'Duyệt mẫu bìa giáo trình', can_cu: 'Lan duyệt mẫu bìa', tin_so: null })]);
  assert.deepEqual([dem(n), n.hoi()[0]?.tin_nhan_id], [[0, 0, 1], cac[1]]);
});

test('không rõ nhờ ai: người dùng vừa nói ở tin ngay trước thì hỏi, không thì bỏ', async () => {
  for (const [nguoi, mong] of [['Tôi', 1], ['Bình', 0]]) {
    const m = moiTruong();
    await m.nhan({ nguoi, noi: 'ok em' }, []);
    await m.nhan({ noi: 'gửi lại bảng kê kho sách giúp chị nhé' }, [KHAC({ can_cu: 'gửi lại bảng kê kho sách' })]);
    assert.deepEqual(dem(m), [0, 0, mong], nguoi);
  }
});

test('hết chỗ hỏi thì ghi vào mục riêng kèm dấu chưa chắc, không thành việc của người dùng', async () => {
  const ten = ['Gửi bảng kê kho sách', 'Sửa mục lục tạp chí', 'In nhãn giá sách', 'Đặt lịch bảo trì máy quét'];
  const m = moiTruong();
  const id = await m.nhan(ten.map((t) => ({ noi: `Lan ${t.toLowerCase()}, anh Hà xem lại nhé` })), ten.map((t, i) => KHAC({ tieu_de: t, nguoi_lam: 'Lan', can_cu: `Lan ${t.toLowerCase()}`, tin_so: i + 1 })));
  assert.deepEqual(m.hoi().map((c) => c.tin_nhan_id), id.slice(0, 3));
  const chuaChac = (x) => x.khac().map((d) => [d.tieu_de, d.du_lieu.tin_nhan_id, d.du_lieu.chua_chac]);
  assert.deepEqual([m.viec().length, chuaChac(m)], [0, [[`Lan: ${ten[3]}`, id[3], true]]]);

  // Mỗi tin chỉ hỏi được một lần: hai lời nhờ trong một tin thì lời sau vào mục riêng.
  const n = moiTruong();
  const [tin] = await n.nhan({ noi: 'Lan gửi bảng kê kho sách và sửa mục lục tạp chí, anh Hà xem lại nhé' }, [KHAC({ nguoi_lam: 'Lan', can_cu: 'Lan gửi bảng kê kho sách' }), KHAC({ tieu_de: ten[1], nguoi_lam: 'Lan', can_cu: 'Lan gửi bảng kê kho sách và sửa mục lục tạp chí' })]);
  assert.deepEqual([n.hoi().map((c) => c.de_xuat.tieu_de), n.viec().length, chuaChac(n)], [[ten[0]], 0, [[`Lan: ${ten[1]}`, tin, true]]]);

  // Lần sau có người gọi đích danh Lan thì hết dấu chưa chắc.
  await n.nhan({ noi: '@Lan sửa mục lục tạp chí nhé' }, [KHAC({ tieu_de: ten[1], can_cu: '@Lan sửa mục lục tạp chí' })]);
  assert.deepEqual(chuaChac(n), [[`Lan: ${ten[1]}`, tin, undefined]]);
});

test('hỏi về việc của người khác chỉ dùng một nửa số ô hỏi: việc AI phân vân của người dùng vẫn còn chỗ', async () => {
  const m = moiTruong();
  const bot = await coBot(m); // có Telegram thì câu hỏi mới nằm chờ
  for (let i = 0; i < 6; i++) await bot.nhan({ cuoc: `nhom:${i}`, nhom: `Tổ ${i}`, noi: 'Lan gửi bảng kê kho sách, anh Hà xem lại nhé' }, [KHAC({ nguoi_lam: 'Lan', can_cu: 'Lan gửi bảng kê kho sách' })]);
  assert.deepEqual(dem(m), [0, 2, 4]);
  await bot.nhan({ cuoc: 'ca-nhan:an', nhom: null, nguoi: 'An', noi: 'chiều thứ ba lên gặp thầy Khôi' }, [], { phan_van: [{ tieu_de: 'Lên gặp thầy Khôi', tin_so: 1 }] });
  assert.deepEqual([dem(m), m.hoi().at(-1).de_xuat.tieu_de], [[0, 2, 5], 'Lên gặp thầy Khôi']);
});

test('AI dự phòng đọc tin: chắc là của người khác thì bỏ như trước khi có mục này; chưa chắc thì hỏi, hết chỗ hỏi thì ghi kèm dấu chưa chắc', async () => {
  const HA = ', anh Hà xem lại nhé', BA = ['Gửi bảng kê kho sách', 'Sửa mục lục tạp chí', 'In nhãn giá sách'];
  const ba = BA.map((t) => KHAC({ tieu_de: t, can_cu: `@Lan ${t.toLowerCase()}` }));
  for (const [noi, ds, mong, ten] of [[NOI, [KHAC()], [0, 0, 0], 'chắc là của người khác'], [`@Lan gửi bảng kê kho sách${HA}`, [KHAC()], [0, 0, 1], 'chưa chắc thì hỏi'],
    [`${BA.map((t) => `@Lan ${t.toLowerCase()}`).join(', ')}${HA}`, ba, [0, 2, 1], 'ba lời nhờ trong một tin: hỏi một câu, hai lời kia ghi kèm dấu chưa chắc'], [`${BA.map((t) => `@Lan ${t.toLowerCase()}`).join(', ')} nhé`, ba, [0, 0, 0], 'ba lời nhờ chắc chắn'],
    ['anh Hà gửi bảng kê kho sách giúp em nhé', [KHAC({ nguoi_lam: 'anh Hà', can_cu: 'anh Hà gửi bảng kê kho sách' })], [1, 0, 0], 'việc của người dùng nằm nhầm mảng thì vẫn giữ']]) {
    const m = moiTruong({ duPhong: true });
    await m.nhan({ noi }, ds);
    assert.deepEqual(dem(m), mong, ten);
    assert.ok(m.khac().every((d) => d.du_lieu.chua_chac), ten);
  }
});

test('AI ghi một việc ở cả hai mảng thì lấy bên việc hoặc bên phân vân; hai tin khác nhau là hai việc', async () => {
  const VIEC = { tieu_de: 'Gửi chị Mai bảng kê kho sách', tin_so: 1 };
  for (const [tra, mong, x] of [[{ viec: [VIEC] }, [1, 0, 0]], [{ viec: [{ ...VIEC, tin_so: null }] }, [1, 0, 0]], [{ viec: [VIEC] }, [1, 0, 0], { tin_so: null }], [{ phan_van: [VIEC] }, [0, 0, 1]], [{ viec: [{ ...VIEC, tin_so: 2 }] }, [1, 1, 0]],
    [{ viec: [{ ...VIEC, tieu_de: 'Đặt lịch bảo trì máy quét' }] }, [1, 1, 0]]]) {
    const m = moiTruong();
    await m.nhan([{}, { nguoi: 'Bình', noi: 'gửi chị Mai bảng kê kho sách nhé' }], [KHAC(x)], tra);
    assert.deepEqual(dem(m), mong, JSON.stringify(tra));
  }
});

test('tin gốc: tin có câu căn cứ, rồi tới tin AI chỉ ra, tin nói đúng tên việc; việc của người dùng mà không rõ từ tin nào thì để trống', async () => {
  const BIA = { tieu_de: 'Duyệt mẫu bìa giáo trình', tin_so: null }, HA = { ...BIA, nguoi_lam: 'anh Hà' };
  for (const [ten, tin, x, bang, mong] of [
    ['AI chỉ nhầm tin', [{}, { nguoi: 'Bình', noi: 'ok chị' }], { tin_so: 2 }, 'khac', 0],
    ['câu căn cứ không có, tên việc có', [{ noi: 'anh Hà duyệt mẫu bìa giáo trình giúp em nhé' }, { noi: 'cái này gấp ạ' }], { ...BIA, can_cu: 'Lan duyệt mẫu bìa' }, 'hoi', 0],
    ['của người dùng, tên việc không giống câu trong tin', [{ noi: 'chào cả tổ' }, { noi: 'anh Hà xem giúp em cái này nhé' }], { ...HA, can_cu: 'anh Hà xem giúp em cái này' }, 'viec', 1],
    ['của người dùng, không rõ từ tin nào', [{ noi: 'anh Hà xem giúp em nhé' }, { noi: 'cái này gấp ạ' }], { ...HA, can_cu: 'câu không có trong tin' }, 'viec', undefined],
  ]) {
    const m = moiTruong();
    const id = await m.nhan(tin, [KHAC(x)]);
    const cac = m[bang]();
    assert.deepEqual([cac.length, (cac[0].du_lieu || cac[0]).tin_nhan_id ?? undefined], [1, id[mong]], ten);
  }
  const m = moiTruong();
  await m.nhan({ noi: '@Lan gửi bảng kê kho sách ngày mai nhé', ngay: 1 });
  assert.equal(m.khac()[0].du_lieu.moi.han_ngay, ngayVN(), '"ngày mai" tính từ lúc nhắn, không phải lúc máy đọc');
  await m.nhan({ cuoc: 'nhom:2', nguoi: null });
  assert.deepEqual([m.khac()[1].du_lieu.nguoi_nho, m.khac()[1].du_lieu.moi.ghi_chu], ['', 'Nhóm Tổ kho sách. Không rõ người gửi: "@Lan gửi bảng kê kho sách"']);
});

test('chuyện vặt, việc chưa rõ của người khác thì bỏ; phân công trong biên bản họp thì bỏ; người dùng tự nhắn cho trợ lý thì là việc của họ', async () => {
  const m = moiTruong();
  await m.nhan({ noi: 'Lan mua trà sữa cho chị nhé' }, [KHAC({ tieu_de: 'Mua trà sữa cho chị Mai', nguoi_lam: 'Lan', can_cu: 'Lan mua trà sữa cho chị' })]);
  await m.nhan({ noi: '@Lan gửi lại nhé' }, [KHAC({ tieu_de: 'Gửi lại', can_cu: '@Lan gửi lại nhé' })]);
  await m.nhan({ nguon: 'hop', nhom: null, nguoi: null, tieuDe: 'Họp tổ', noi: 'Lan gửi bảng kê kho sách trong tuần' }, [KHAC({ nguoi_lam: 'Lan', can_cu: 'Lan gửi bảng kê kho sách' })]);
  assert.deepEqual(dem(m), [0, 0, 0]);
  m.tra = { viec_nguoi_khac: [KHAC({ nguoi_lam: 'Lan', can_cu: 'nhờ Lan gửi bảng kê kho sách' })] };
  const kq = await xuLyVanBanTrucTiep(m.env, 't', { nguon: 'telegram', noi_dung: 'nhờ Lan gửi bảng kê kho sách' });
  assert.deepEqual([kq.viec.map((v) => v.tieu_de), dem(m)], [['Gửi bảng kê kho sách'], [1, 0, 0]]);
});

test('ghi mục riêng hay câu hỏi gặp lỗi cơ sở dữ liệu thì báo lỗi như việc thường, lượt sau đọc lại không mất', async () => {
  for (const [bang, noi, mong] of [['de_xuat_tro_ly', NOI, [0, 1, 0]], ['cau_hoi_ai', '@Lan gửi bảng kê kho sách, anh Hà xem lại nhé', [0, 0, 1]]]) {
    const m = moiTruong();
    m.db.exec(`CREATE TRIGGER khoa BEFORE INSERT ON ${bang} BEGIN SELECT RAISE(ABORT, 'database is locked'); END`);
    await assert.rejects(m.nhan({ noi }), /locked/, bang);
    assert.equal(m.db.prepare('SELECT COUNT(*) AS n FROM tin_nhan WHERE da_tach = 1').get().n, 0, 'tin chưa được coi là đã đọc');
    m.db.exec('DROP TRIGGER khoa; UPDATE tin_nhan SET da_tach = 0');
    await tachViecChoToChuc(m.env, 't');
    assert.deepEqual(dem(m), mong, bang);
  }
});

test('lời nhờ chưa chắc được nhắc lại: câu hỏi còn chờ, đã trả lời Không, hay việc đang trong danh sách thì không hỏi lại; tên gần giống thì ghi vào mục; câu hỏi quá 3 ngày, có ngày giờ mới, việc nằm trong Để sau, đã xong hay người khác làm thì hỏi', async () => {
  const HOI = (ai = 'Lan', them = {}, chu = '') => [{ noi: `@${ai} gửi bảng kê kho sách${chu}, anh Hà xem lại nhé` }, [KHAC({ nguoi_lam: ai, can_cu: `@${ai} gửi bảng kê kho sách`, ...them })]];
  const [NGAY, GIO] = [HOI('Lan', { han_ngay: KIA }, ` trước ngày ${ngan(KIA)}`), HOI('Lan', { han_ngay: KIA, gio_hen: '09:00' }, ` trước 9h ngày ${ngan(KIA)}`)];
  const GAN = [{ noi: '@Lan gửi bảng kê kho tranh, anh Hà xem lại nhé' }, [KHAC({ tieu_de: 'Gửi bảng kê kho tranh', can_cu: '@Lan gửi bảng kê kho tranh' })]];
  const THEM_CHU = [{ noi: '@Lan gửi bảng kê kho sách mất, anh Hà xem lại nhé' }, [KHAC({ tieu_de: 'Gửi bảng kê kho sách mất', can_cu: '@Lan gửi bảng kê kho sách mất' })]];
  const hoiTu = (ngay, tt = 'cho') => `UPDATE cau_hoi_ai SET trang_thai = '${tt}', tao_luc = '${luc(ngay)}'`;
  for (const [ten, sua, mong, lan2 = HOI()] of [['đang chờ', "UPDATE cau_hoi_ai SET trang_thai = 'cho'", 1],
    ['đang chờ, việc khác tên gần giống', hoiTu(0), [1, 1], GAN], ['đã trả lời Không, việc khác tên gần giống', 1, [1, 1], GAN], ['đã thêm, việc khác tên gần giống', 0, [1, 1], GAN], ['đã thêm rồi cất vào Để sau, việc khác tên gần giống', [0, "UPDATE viec SET de_sau_luc = 'x'"], 2, GAN], ['người khác làm, việc khác tên gần giống', 1, 2, [{ noi: '@Dũng gửi bảng kê kho tranh, anh Hà xem lại nhé' }, [KHAC({ tieu_de: 'Gửi bảng kê kho tranh', nguoi_lam: 'Dũng', can_cu: '@Dũng gửi bảng kê kho tranh' })]]],
    ['đang chờ, tên thêm chữ', hoiTu(0), [1, 1], THEM_CHU], ['đã trả lời Không, tên thêm chữ', 1, [1, 1], THEM_CHU], ['đã thêm, tên thêm chữ', 0, [1, 1], THEM_CHU],
    ['gửi gần 3 ngày, chưa ai trả lời', hoiTu(2.9), 1], ['gửi quá 3 ngày, chưa ai trả lời', hoiTu(3.1), 2], ['tạo rồi mà máy tắt trước khi gửi', hoiTu(0, 'moi'), 2],
    ['đang chờ, AI viết hoa khác', hoiTu(0), 1, [HOI()[0], [KHAC({ tieu_de: 'gửi Bảng kê Kho Sách', can_cu: '@Lan gửi bảng kê kho sách' })]]], ['trả lời Không đã 10 ngày', [1, `UPDATE cau_hoi_ai SET tao_luc = '${luc(10)}'`], 1], ['đã trả lời Không', 1, 1], ['đã thêm, việc đang mở', 0, 1], ['đã thêm, việc nằm trong Để sau', [0, "UPDATE viec SET de_sau_luc = 'x'"], 2],
    ['đang chờ, có ngày mới', "UPDATE cau_hoi_ai SET trang_thai = 'cho'", 2, NGAY], ['đã trả lời Không, có ngày mới', 1, 1, NGAY], ['đã thêm, có ngày mới', 0, 2, NGAY], ['đã thêm, ngày như cũ', [0, `UPDATE viec SET han_ngay = '${KIA}'`], 1, NGAY], ['đã thêm, có giờ mới', [0, `UPDATE viec SET han_ngay = '${KIA}'`], 2, GIO],
    ['đã thêm, việc có ngày mà lần sau không nêu', [0, `UPDATE viec SET han_ngay = '${KIA}'`], 1], ['đã trả lời Không, lần sau chắc là việc của Lan', 1, [1, 1], [{}, [KHAC()]]], ['đang chờ, lần sau kèm tin nhờ Dũng', "UPDATE cau_hoi_ai SET trang_thai = 'cho'", [1, 1], [[HOI()[0], { noi: '@Dũng in nhãn sách nhé' }], [...HOI()[1], KHAC({ tieu_de: 'In nhãn sách', nguoi_lam: 'Dũng', can_cu: '@Dũng in nhãn sách nhé', tin_so: 2 })]]],
    ['đã thêm, việc đã xong', [0, "UPDATE viec SET trang_thai = 'xong', xong_luc = '2020-01-01'"], 2], ['đã ghi là hết hạn', "UPDATE cau_hoi_ai SET trang_thai = 'het_han'", 2], ['trả lời Không quá 30 ngày', [1, `UPDATE cau_hoi_ai SET tao_luc = '${luc(31)}'`], 2],
    ['người khác làm', 1, 2, HOI('Dũng')], ['cuộc trò chuyện khác', 1, 2, [{ ...HOI()[0], cuoc: 'nhom:2' }, HOI()[1]]], ['việc khác', 1, 2, [{ noi: '@Lan sửa mục lục tạp chí, anh Hà xem lại nhé' }, [KHAC({ tieu_de: 'Sửa mục lục tạp chí', can_cu: '@Lan sửa mục lục tạp chí' })]]]]) {
    const m = moiTruong();
    await (await coBot(m)).nhan(...HOI());
    assert.equal(m.hoi().length, 1, ten);
    for (const buoc of [sua].flat()) {
      if (typeof buoc === 'string') m.db.exec(buoc);
      else assert.ok((await apDungTraLoi(m.env, 't', m.hoi()[0].id, { chi_so: buoc })).thongbao, ten);
    }
    await (await coBot(m)).nhan(...lan2);
    const [soHoi, soMuc = 0] = [mong].flat();
    assert.deepEqual([m.hoi().length, m.khac().length], [soHoi, soMuc], ten);
  }
});

test('lời nhờ có tên gần giống việc đã hỏi, có khi là việc khác: không hỏi thêm, ghi vào mục kèm dấu chưa chắc, nhắc nhiều lần vẫn một dòng; bấm Của tôi thì có cả hai việc', async () => {
  const m = moiTruong();
  const bot = await coBot(m);
  await bot.nhan({ noi: '@Lan gửi bảng kê kho sách, anh Hà xem lại nhé' });
  await apDungTraLoi(m.env, 't', m.hoi()[0].id, { chi_so: 0 });
  for (let i = 0; i < 3; i++) await bot.nhan({ noi: '@Lan gửi bảng kê kho tranh, anh Hà xem lại nhé' }, [KHAC({ tieu_de: 'Gửi bảng kê kho tranh', can_cu: '@Lan gửi bảng kê kho tranh' })]);
  await bot.nhan({ noi: '@Lan gửi bảng kê các kho tranh, anh Hà xem lại nhé' }, [KHAC({ tieu_de: 'Gửi bảng kê các kho tranh', can_cu: '@Lan gửi bảng kê các kho tranh' })]);
  assert.deepEqual([dem(m), m.khac()[0]?.du_lieu.chua_chac], [[1, 1, 1], true], 'AI đặt tên khác đi mà lời nhắc không nêu ngày thì vẫn một dòng');
  await hoanTacMayLam(m.env, 't', m.khac()[0].id);
  assert.deepEqual(m.viec().map((v) => [v.tieu_de, v.trang_thai]), [['Gửi bảng kê kho sách', 'mo'], ['Gửi bảng kê kho tranh', 'mo']]);
});

test('tên việc chỉ gần giống thì không sửa ngày của việc hay dòng đã có: lời nhờ mới là một dòng riêng, đúng ngày của nó', async () => {
  const XA = congNgay(ngayVN(), 6);
  const nho = (ten, ngay, ai = '@Lan', duoi = 'nhé') => [{ noi: `${ai} ${ten.toLowerCase()} trước ngày ${ngan(ngay)} ${duoi}` }, [KHAC({ tieu_de: ten, nguoi_lam: ai, can_cu: `${ai} ${ten.toLowerCase()}`, han_ngay: ngay })]];
  const muc = (m) => m.khac().filter((d) => d.trang_thai === 'duyet').map(({ du_lieu: d }) => [d.moi.tieu_de, d.moi.han_ngay, Boolean(d.chua_chac)]);
  const viec = (m) => m.viec().map((v) => [v.tieu_de, v.han_ngay]);

  // Đã bấm Của tôi ở "kho sách". "Kho tranh" tới sau, chưa chắc hay chắc là việc của Lan, đều không được dời hạn việc của người dùng.
  for (const [duoi, ngo] of [[', anh Hà xem lại nhé', true], ['nhé', false]]) {
    const a = moiTruong();
    const bot = await coBot(a);
    await bot.nhan(...nho('Gửi bảng kê kho sách', MAI));
    await hoanTacMayLam(a.env, 't', a.khac()[0].id);
    await bot.nhan(...nho('Gửi bảng kê kho tranh', XA, '@Lan', duoi));
    assert.deepEqual([viec(a), muc(a), a.hoi().length], [[['Gửi bảng kê kho sách', MAI]], [['Gửi bảng kê kho tranh', XA, ngo]], 0], duoi);
  }

  const b = moiTruong();
  const botB = await coBot(b);
  for (const [ten, ngay] of [['Ký hợp đồng thuê xe', MAI], ['Ký hợp đồng thuê phòng', KIA], ['Ký hợp đồng thuê loa', XA]]) await botB.nhan(...nho(ten, ngay, 'Phòng Đọc', 'giúp em nhé'));
  assert.deepEqual([b.hoi().map((h) => [h.de_xuat.tieu_de, h.de_xuat.han_ngay]), muc(b)], [[['Ký hợp đồng thuê xe', MAI]], [['Ký hợp đồng thuê phòng', KIA, true], ['Ký hợp đồng thuê loa', XA, true]]], 'ba lời nhờ chưa chắc');

  await botB.nhan(...nho('Ký hợp đồng thuê phòng', XA, 'Phòng Đọc', 'giúp em nhé'));
  assert.deepEqual(muc(b), [['Ký hợp đồng thuê phòng', XA, true], ['Ký hợp đồng thuê loa', XA, true]], 'trùng hẳn tên thì sửa đúng dòng đó');
});

test('lời nhắc sau cùng ngày mà không nêu giờ thì dòng giữ giờ và câu trích của chính nó; khác giờ thì là dòng riêng', async () => {
  const m = moiTruong();
  const bot = await coBot(m);
  const nho = (ten, ngay, gio) => bot.nhan({ noi: `Phòng Đọc ${ten.toLowerCase()} lúc ${Number(gio?.slice(0, 2))}h ngày ${ngan(ngay)} giúp em nhé`.replace(' lúc NaNh', '') },
    [KHAC({ tieu_de: ten, nguoi_lam: 'Phòng Đọc', can_cu: `Phòng Đọc ${ten.toLowerCase()}`, han_ngay: ngay, gio_hen: gio })]);
  const muc = () => m.khac().filter((d) => d.trang_thai === 'duyet').map(({ du_lieu: { moi } }) => [moi.tieu_de, moi.han_ngay, moi.gio_hen]);
  await nho('Ký hợp đồng thuê xe', KIA);
  await nho('Ký hợp đồng thuê phòng', MAI, '09:00');
  const dau = m.khac()[0].du_lieu.moi;
  await nho('Ký hợp đồng thuê loa', MAI);
  await nho('Ký hợp đồng thuê phòng', MAI);
  assert.deepEqual(m.khac().map((d) => d.du_lieu.moi), [dau]);
  await nho('Ký hợp đồng thuê loa', MAI, '14:00');
  assert.deepEqual(muc(), [['Ký hợp đồng thuê phòng', MAI, '09:00'], ['Ký hợp đồng thuê loa', MAI, '14:00']]);
  await nho('Ký hợp đồng thuê phòng', MAI, '10:00');
  assert.deepEqual(muc()[0], ['Ký hợp đồng thuê phòng', MAI, '10:00'], 'trùng hẳn tên, đổi giờ thì lấy giờ mới');
  await nho('Ký hợp đồng thuê phòng', KIA);
  assert.deepEqual(muc()[0], ['Ký hợp đồng thuê phòng', KIA, undefined], 'sang ngày khác mà không nêu giờ thì giờ cũ không còn đúng');
  await hoanTacMayLam(m.env, 't', m.khac()[1].id);
  assert.deepEqual(m.viec().map((v) => [v.tieu_de, v.han_ngay, v.gio_hen]), [['Ký hợp đồng thuê loa', MAI, '14:00']]);
});

test('dòng chắc và dòng chưa chắc có tên gần giống không lẫn vào nhau; có dòng trùng hẳn tên thì sửa dòng đó', async () => {
  const m = moiTruong();
  const nho = (ten, ngay) => m.nhan({ noi: `@Lan ${ten.toLowerCase()} trước ngày ${ngan(ngay)} nhé` }, [KHAC({ tieu_de: ten, can_cu: `@Lan ${ten.toLowerCase()}` })]);
  const muc = () => m.khac().map(({ du_lieu: d }) => [d.moi.tieu_de, d.moi.han_ngay, Boolean(d.chua_chac)]);
  await nho('Gửi bảng kê kho tranh', KIA);
  m.db.exec("UPDATE de_xuat_tro_ly SET du_lieu = json_set(du_lieu, '$.chua_chac', json('true'))");
  await nho('Gửi bảng kê kho sách', MAI);
  assert.deepEqual(muc(), [['Gửi bảng kê kho tranh', KIA, true], ['Gửi bảng kê kho sách', MAI, false]]);
  m.db.exec("UPDATE de_xuat_tro_ly SET du_lieu = json_set(du_lieu, '$.chua_chac', json('false'))");
  await nho('Gửi bảng kê kho tranh', MAI);
  assert.deepEqual(muc(), [['Gửi bảng kê kho tranh', MAI, false], ['Gửi bảng kê kho sách', MAI, false]]);
  for (let i = 0; i < 4; i++) m.db.prepare("INSERT INTO cau_hoi_ai (to_chuc_id, viec_id, loai, cau_hoi, lua_chon, trang_thai, tao_luc) VALUES ('t', 0, 'them', 'x', '[]', 'cho', ?)").run(luc());
  await m.nhan({ noi: '@Lan gửi bảng kê kho báo, anh Hà xem lại nhé' }, [KHAC({ tieu_de: 'Gửi bảng kê kho báo', can_cu: '@Lan gửi bảng kê kho báo' })]);
  assert.deepEqual(muc(), [['Gửi bảng kê kho tranh', MAI, false], ['Gửi bảng kê kho sách', MAI, false], ['Gửi bảng kê kho báo', undefined, true]], 'hết chỗ hỏi');
  // Người dùng đang bấm Của tôi ở các dòng cũ đúng lúc lời nhờ khác tới: không thành việc của họ theo.
  m.db.prepare("UPDATE de_xuat_tro_ly SET trang_thai = 'dang_chay', xu_ly_luc = ?").run(luc());
  await nho('Gửi bảng kê kho ảnh', KIA);
  assert.deepEqual([m.viec().length, m.khac().filter((d) => d.trang_thai === 'duyet').map((d) => d.du_lieu.moi.tieu_de)], [0, ['Gửi bảng kê kho ảnh']]);
});

test('hai tin tới cùng lúc nhờ cùng một việc: hỏi một câu', async () => {
  const m = moiTruong();
  const nho = (chu, tin_so) => [{ noi: `@Lan gửi bảng kê kho sách${chu}, anh Hà xem lại nhé` }, KHAC({ tin_so })];
  const [a, b] = [nho('', 1), nho(' giúp chị', 2)];
  await (await coBot(m)).nhan([a[0], b[0]], [a[1], b[1]]);
  assert.deepEqual(dem(m), [0, 0, 1]);
});

test('câu hỏi được gửi ngay sau cuộc trò chuyện sinh ra nó: cuộc sau trong cùng lượt gặp lỗi thì câu hỏi vẫn tới', async () => {
  const m = moiTruong();
  const bot = await coBot(m);
  const chay = m.env.TRAM_NOI_BO.phong;
  m.env.AI.run = async () => { throw new Error('quá giờ'); };
  m.env.TRAM_NOI_BO.phong = () => ({ xuLy: async (h, d) => (d.loi_nhac.includes('ký giấy giới thiệu') ? { loi: 'quá giờ' } : chay().xuLy(h, d)) });
  const goi = await bot.nhan([{ noi: '@Lan gửi bảng kê kho sách, anh Hà xem lại nhé' }, { cuoc: 'ca-nhan:an', nhom: null, nguoi: 'An', noi: 'anh ký giấy giới thiệu giúp em' }]).catch((e) => e);
  assert.match(String(goi), /quá giờ/);
  assert.deepEqual(m.hoi().map((c) => c.trang_thai), ['cho'], 'đã gửi, đang chờ trả lời');
});

test('cùng cuộc trò chuyện nhắc lại trong 30 ngày: giữ một dòng, lấy ngày mới, không báo lại', async () => {
  const m = moiTruong();
  await m.nhan({ noi: `@Lan gửi bảng kê kho sách trước 9h ngày ${ngan(KIA)} nhé` });
  m.db.prepare("UPDATE de_xuat_tro_ly SET tao_luc = ?, xu_ly_luc = ?").run(luc(45), luc(20)); // tạo đã lâu, 30 ngày tính từ lần nhắc cuối
  await m.nhan({ noi: 'Lan ơi, gửi bảng kê của kho sách chưa em', nguoi: 'Bình' }, [KHAC({ tieu_de: 'Gửi bảng kê của kho sách', nguoi_lam: 'em Lan', can_cu: 'Lan ơi, gửi bảng kê của kho sách' })]);
  const [giu, ...thua] = m.khac();
  assert.equal(thua.length, 0);
  assert.deepEqual([giu.du_lieu.moi.han_ngay, giu.du_lieu.moi.gio_hen], [KIA, '09:00'], 'tin nhắc không nêu ngày thì giữ ngày cũ');
  await m.nhan({ noi: `Lan gửi bảng kê kho sách trước ngày ${ngan(MAI)} nhé` }, [KHAC({ tieu_de: 'Gửi bảng kê của kho sách', nguoi_lam: 'Lan', can_cu: 'Lan gửi bảng kê kho sách' })]);
  const [d, ...con] = m.khac();
  assert.equal(con.length, 0);
  assert.deepEqual([d.du_lieu.moi.tieu_de, d.du_lieu.moi.han_ngay, d.du_lieu.moi.gio_hen, d.du_lieu.tin_nhan_id], ['Gửi bảng kê kho sách', MAI, undefined, giu.du_lieu.tin_nhan_id]);
  assert.ok(d.tao_luc < luc(44) && d.xu_ly_luc > luc(1), 'giờ tạo giữ nguyên nên tin mỗi giờ không báo lại');
  assert.deepEqual([m.viec().length, m.hoi().length], [0, 0]);
});

test('không phải nhắc lại: người khác làm, việc khác, cuộc trò chuyện khác, tổ chức khác, hoặc đã quá 30 ngày', async () => {
  for (const [ten, tin, x, cu = 1, tc = 't'] of [['người khác', { noi: '@Dũng gửi bảng kê kho sách nhé' }, { nguoi_lam: 'Dũng', can_cu: '@Dũng gửi bảng kê kho sách' }], ['việc khác', { noi: '@Lan sửa mục lục tạp chí nhé' }, { tieu_de: 'Sửa mục lục tạp chí', can_cu: '@Lan sửa mục lục tạp chí' }],
    ['khác số', { noi: '@Lan gửi bảng kê kho sách 2 nhé' }, { tieu_de: 'Gửi bảng kê kho sách 2', can_cu: '@Lan gửi bảng kê kho sách 2' }], ['cuộc khác', { cuoc: 'nhom:2', nhom: 'Tổ in' }, {}], ['quá 30 ngày', {}, {}, 31], ['tổ chức khác', {}, {}, 1, 'k']]) {
    const m = moiTruong();
    await m.nhan({ noi: '@Lan gửi bảng kê kho sách 1 nhé' }, [KHAC({ tieu_de: 'Gửi bảng kê kho sách 1', can_cu: '@Lan gửi bảng kê kho sách 1' })]);
    m.db.prepare('UPDATE de_xuat_tro_ly SET tao_luc = ?, xu_ly_luc = ?, to_chuc_id = ?').run(luc(cu), luc(cu), tc);
    await m.nhan(tin, [KHAC(x)]);
    assert.equal(m.khac().length, 2, ten);
  }
});

test('nút Của tôi: việc vào danh sách của người dùng kèm ngày, dự án và tin gốc; bấm lần hai không tạo thêm; tổ chức khác không bấm được', async () => {
  const m = moiTruong();
  const [id] = await m.nhan({ noi: `@Lan gửi bảng kê kho sách cho bandoc trước ngày ${ngan(KIA)} nhé` });
  const [d] = m.khac();
  assert.equal((await hoanTacMayLam(m.env, 'k', d.id)).ma, 404);
  assert.deepEqual(await hoanTacMayLam(m.env, 't', d.id), { ok: true, chu: 'Đã chuyển thành việc của anh: Gửi bảng kê kho sách.' });
  const [v] = m.viec();
  assert.deepEqual([v.tieu_de, v.han_ngay, v.du_an_id, v.tin_nhan_id, v.nguon, v.trang_thai], ['Gửi bảng kê kho sách', KIA, 1, id, 'zalo', 'mo']);
  assert.match(v.ghi_chu, /^Nhóm Tổ kho sách\. Chị Mai: "@Lan gửi bảng kê kho sách"/);
  assert.equal(m.db.prepare("SELECT json_extract(du_lieu, '$.cach') AS c FROM de_xuat_tro_ly WHERE loai = 'may_xep_du_an'").get()?.c, 'ten', 'máy xếp dự án nên có dòng để gỡ');
  assert.deepEqual(await hoanTacMayLam(m.env, 't', d.id), { loi: 'Việc này đã nằm trong danh sách của anh.', ma: 409 });
  assert.equal(m.viec().length, 1);

  // Đã nhận về mình thì lần nhắc sau cũng là việc của họ: việc vừa có nhận ngày mới.
  await m.nhan({ noi: `Lan gửi bảng kê kho sách trước ngày ${ngan(MAI)} nhé` }, [KHAC({ nguoi_lam: 'Lan', can_cu: 'Lan gửi bảng kê kho sách' })]);
  assert.deepEqual([dem(m), m.viec()[0].han_ngay], [[1, 1, 0], MAI]);
});

test('bấm nhầm Của tôi rồi bỏ việc: người ta nhắc lại thì dòng trở lại mục, không thêm việc mỗi lần; bấm lại thì lại là việc của họ', async () => {
  const m = moiTruong();
  const nhac = (ngay) => m.nhan({ noi: `@Lan gửi bảng kê kho sách trước ngày ${ngan(ngay)} nhé` });
  await nhac(KIA);
  const [d] = m.khac();
  await hoanTacMayLam(m.env, 't', d.id);
  m.db.prepare("UPDATE viec SET trang_thai = 'huy', han_ngay = ?").run(MAI); // đổi ngày bằng nút rồi mới bỏ
  for (let i = 0; i < 2; i++) await nhac(MAI);
  assert.deepEqual([dem(m), m.khac()[0].trang_thai, m.khac()[0].du_lieu.moi.han_ngay, m.khac()[0].tao_luc], [[1, 1, 0], 'duyet', MAI, d.tao_luc]);
  assert.match((await hoanTacMayLam(m.env, 't', d.id)).chu, /^Đã chuyển thành việc của anh/);
  await nhac(KIA);
  assert.deepEqual([dem(m), m.viec()[1].han_ngay], [[2, 1, 0], KIA], 'việc đang mở nhận ngày mới');
});

test('đã nhận về mình thì lần nhắc sau dòng không trở lại mục: việc có sẵn từ trước, việc khác cùng tin bị bỏ, hay vừa bấm lúc máy đang ghi', async () => {
  const conTrongMuc = (m) => m.khac().filter((d) => d.trang_thai === 'duyet').map((d) => d.du_lieu.nguoi_lam);
  const a = moiTruong();
  a.db.prepare("INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, tao_luc, cap_nhat_luc) VALUES ('t', 'Gửi bảng kê kho sách', 'mo', ?1, ?1)").run(luc());
  await a.nhan({});
  assert.match((await hoanTacMayLam(a.env, 't', a.khac()[0].id)).chu, /^Việc này đã có sẵn/);
  await a.nhan({});
  assert.deepEqual([dem(a), conTrongMuc(a)], [[1, 1, 0], []], 'việc có sẵn');

  const b = moiTruong();
  const HAI = [{ noi: '@Lan gửi bảng kê kho sách nhé. @Dũng in nhãn sách nhé' }, [KHAC(), KHAC({ tieu_de: 'In nhãn sách', nguoi_lam: 'Dũng', can_cu: '@Dũng in nhãn sách' })]];
  await b.nhan(...HAI);
  for (const d of b.khac()) await hoanTacMayLam(b.env, 't', d.id);
  b.db.exec("UPDATE viec SET trang_thai = 'huy' WHERE tieu_de = 'In nhãn sách'");
  await b.nhan(...HAI);
  assert.deepEqual([b.viec().map((v) => [v.tieu_de, v.trang_thai]), conTrongMuc(b)], [[['Gửi bảng kê kho sách', 'mo'], ['In nhãn sách', 'huy']], ['Dũng']], 'chỉ dòng của việc bị bỏ trở lại');

  const c = moiTruong();
  await c.nhan({});
  const goc = c.env.CSDL.prepare.bind(c.env.CSDL);
  let bam;
  c.env.CSDL.prepare = (cau) => {
    if (!bam && cau.startsWith('UPDATE de_xuat_tro_ly SET du_lieu')) { bam = true; c.db.exec("UPDATE de_xuat_tro_ly SET trang_thai = 'bo'"); }
    return goc(cau);
  };
  await c.nhan({ noi: `@Lan gửi bảng kê kho sách trước ngày ${ngan(MAI)} nhé` });
  assert.deepEqual([bam, conTrongMuc(c)], [true, []], 'vừa bấm Của tôi');
});

test('dòng đã báo là của người khác, lần nhắc sau có thể là việc của người dùng mà hết chỗ hỏi: báo lại một lần', async () => {
  const m = moiTruong();
  const bot = await coBot(m);
  const viec = (tieu_de) => ({ viec: [{ tieu_de, tin_so: 1, han_ngay: KIA }] });
  // Báo xong thì lùi giờ tạo mọi dòng về trước mốc báo: lượt sau chỉ thấy dòng mới.
  const bao = async () => {
    await ghiCaiDat(m.env, 't', 'bao_viec_luc', luc(1 / 48));
    const [tin] = await bot.bao();
    m.db.prepare('UPDATE viec SET tao_luc = ?').run(luc(1 / 24));
    m.db.prepare('UPDATE de_xuat_tro_ly SET tao_luc = ?').run(luc(1 / 24));
    return tin.text.split('Của người khác:\n')[1]?.split('\n')[0];
  };
  const chung = () => m.nhan({ noi: '@Lan với anh Hà gửi bảng kê kho sách nhé' }, [KHAC({ can_cu: '@Lan với anh Hà gửi bảng kê kho sách' })]);
  await m.nhan({}, [KHAC()], viec('Ký giấy giới thiệu'));
  assert.equal(await bao(), '2. Lan: Gửi bảng kê kho sách. Chị Mai nhờ');
  for (let i = 0; i < 4; i++) m.db.prepare("INSERT INTO cau_hoi_ai (to_chuc_id, viec_id, loai, cau_hoi, lua_chon, trang_thai, tao_luc) VALUES ('t', 0, 'them', 'x', '[]', 'cho', ?)").run(luc());
  await chung();
  await m.nhan({ cuoc: 'ca-nhan:an', nhom: null, nguoi: 'An', noi: 'anh khóa cửa kho giúp em' }, [], viec('Khóa cửa kho sách'));
  assert.equal(await bao(), '2. Lan: Gửi bảng kê kho sách. Chị Mai nhờ. Có thể là việc của anh');
  await chung();
  await m.nhan({ cuoc: 'ca-nhan:an', nhom: null, nguoi: 'An', noi: 'anh tưới cây giúp em' }, [], viec('Tưới cây hành lang'));
  assert.equal(await bao(), undefined, 'vẫn chưa chắc như lần trước thì không báo lại');
  assert.equal(m.khac().length, 1);
});

test('nút Của tôi: chỉ khi có việc đang mở trùng hẳn tên và ngày mới không tạo thêm; dự án đã ngừng thì để trống', async () => {
  const TEN = 'Gửi bảng kê kho sách';
  for (const [ten, viec, sua, mong, noi = `@Lan gửi bảng kê kho sách trước ngày ${ngan(MAI)} nhé`] of [['trùng hẳn tên và ngày, đang mở', TEN, `han_ngay = '${MAI}'`, [1, `Việc này đã có sẵn: ${TEN}.`, MAI]], ['gõ khác hoa thường', 'gửi bảng kê Kho sách', `han_ngay = '${MAI}'`, [1, 'Việc này đã có sẵn: gửi bảng kê Kho sách.', MAI]], ['trùng tên, khác ngày', TEN, '', [2]], ['trùng tên, lời nhờ không nêu ngày', TEN, '', [1, `Việc này đã có sẵn: ${TEN}.`], NOI],
    ['vừa xong hôm qua', TEN, `trang_thai = 'xong', xong_luc = '${luc(1)}'`, [2]], ['đang nằm trong Để sau', TEN, `de_sau_luc = '${luc(1)}'`, [2]], ['tên gần giống, là việc khác', 'Gửi bảng kê kho tranh', '', [2]], ['tên gần giống', `${TEN} cho chị Mai`, '', [2]]]) {
    const m = moiTruong();
    await m.nhan({ cuoc: 'ca-nhan:an', nhom: null, nguoi: 'An', noi: 'việc này anh làm nhé' }, [], { viec: [{ tieu_de: viec, tin_so: 1, han_ngay: KIA }] });
    if (sua) m.db.exec(`UPDATE viec SET ${sua}`);
    await m.nhan({ noi });
    const { chu } = await hoanTacMayLam(m.env, 't', m.khac()[0].id);
    assert.deepEqual([m.viec().length, chu], [mong[0], mong[1] || `Đã chuyển thành việc của anh: ${TEN}.`], ten);
    assert.equal(m.viec()[0].han_ngay, mong[2] || KIA, `${ten}: không đổi hạn việc cũ`);
  }

  const n = moiTruong();
  await n.nhan({ noi: '@Lan gửi bảng kê kho sách cho bandoc nhé' });
  n.db.exec("UPDATE du_an SET ngung_luc = 'x'");
  await hoanTacMayLam(n.env, 't', n.khac()[0].id);
  assert.equal(n.viec()[0].du_an_id, null);
});

test('nút Của tôi gặp lỗi: dòng trở lại như trước khi bấm, câu báo nói đúng nút', async () => {
  const m = moiTruong();
  await m.nhan({});
  m.db.prepare('UPDATE de_xuat_tro_ly SET tao_luc = ?, xu_ly_luc = ?').run(luc(40), luc(3));
  const [truoc] = m.khac();
  m.db.exec("CREATE TRIGGER khoa BEFORE INSERT ON viec BEGIN SELECT RAISE(ABORT, 'database is locked'); END");
  assert.deepEqual(await hoanTacMayLam(m.env, 't', truoc.id), { loi: 'Chưa đưa việc về danh sách của anh được: database is locked', ma: 422 });
  assert.deepEqual(m.khac(), [truoc]);
  m.db.prepare("UPDATE de_xuat_tro_ly SET trang_thai = 'dang_chay', xu_ly_luc = ?").run(luc());
  assert.equal((await hoanTacMayLam(m.env, 't', truoc.id)).loi, 'Đang đưa việc về danh sách của anh, anh chờ vài phút rồi xem lại.');
});

// --- Tin mỗi giờ và nút trên Telegram ---------------------------------------

async function coBot(m) {
  await ghiCaiDat(m.env, 't', 'telegram_chat_id', '99');
  await ghiCaiDat(m.env, 't', 'bao_viec_luc', luc(1 / 24));
  const ghiLai = async (f) => {
    const goi = [];
    const that = globalThis.fetch;
    globalThis.fetch = async (u, o) => { goi.push({ p: String(u).split('/').at(-1), ...JSON.parse(o.body) }); return Response.json({ ok: true, result: { message_id: 7 } }); };
    try { await f(); } finally { globalThis.fetch = that; }
    return goi;
  };
  return {
    nhan: (...x) => ghiLai(() => m.nhan(...x)),
    bao: () => ghiLai(() => CAC_TAC_VU['bao-viec-moi'](m.env, TRUA)),
    bam: (tin, data) => ghiLai(async () => {
      const cho = [];
      await nhanWebhook(new Request('https://x/nhan/telegram', { method: 'POST', headers: { 'x-telegram-bot-api-secret-token': await biMatWebhook(BOT) },
        body: JSON.stringify({ callback_query: { id: '1', data, from: { id: 99 }, message: { message_id: 7, date: Math.floor(Date.now() / 1000) - 60, text: tin.text, reply_markup: tin.reply_markup, chat: { id: 99, type: 'private' } } } }) }), m.env, { waitUntil: (p) => cho.push(p) });
      await Promise.all(cho);
    }),
  };
}
const nut = (tin) => tin.reply_markup.inline_keyboard.flat().map((n) => [n.text, n.callback_data]);

test('tin mỗi giờ: khối Của người khác đứng cuối, hạn gần đứng trước, tối đa 5 dòng rồi ghi còn bao nhiêu', async () => {
  const m = moiTruong();
  const bot = await coBot(m);
  const ten = ['Gửi bảng kê kho sách', 'Sửa mục lục tạp chí', 'In nhãn giá sách', 'Đặt lịch bảo trì máy quét', 'Kiểm lại sổ mượn', 'Dán mã vạch tầng hai', 'Soạn thông báo nghỉ lễ'];
  for (const [i, t] of ten.entries()) {
    await m.nhan({ cuoc: `nhom:${i}`, noi: `@Lan ${t.toLowerCase()}${{ 3: ` trước ngày ${ngan(KIA)}`, 5: ` trước 9h ngày ${ngan(MAI)}`, 6: ` trước 8h ngày ${ngan(MAI)}` }[i] || ''} nhé` }, [KHAC({ tieu_de: t, can_cu: `@Lan ${t.toLowerCase()}` })]);
  }
  await m.nhan({ cuoc: 'ca-nhan:an', nhom: null, nguoi: 'An', noi: 'anh ký giấy giới thiệu giúp em' }, [], { viec: [{ tieu_de: 'Ký giấy giới thiệu', tin_so: 1, han_ngay: KIA }] });
  assert.equal(m.khac().length, 7);
  const [tin, ...thua] = await bot.bao();
  assert.equal(thua.length, 0);
  assert.equal(tin.text, `1 việc mới từ tin nhắn:
1. Ký giấy giới thiệu (hạn ${ngan(KIA)})

Của người khác:
2. Lan: ${ten[6]} (hạn ${ngan(MAI)} 08:00). Chị Mai nhờ
3. Lan: ${ten[5]} (hạn ${ngan(MAI)} 09:00). Chị Mai nhờ
4. Lan: ${ten[3]} (hạn ${ngan(KIA)}). Chị Mai nhờ
5. Lan: ${ten[0]}. Chị Mai nhờ
6. Lan: ${ten[1]}. Chị Mai nhờ
Còn 2 việc nữa ở mục Của người khác, trang Việc.

Bấm Của tôi để đưa việc vào danh sách của anh.`);
  const ma = Object.fromEntries(m.khac().map((d) => [d.du_lieu.moi.tieu_de, `dx:${d.id}:ht`]));
  assert.deepEqual(nut(tin), [6, 5, 3, 0, 1].map((i, k) => [`Của tôi ${k + 2}`, ma[ten[i]]]));
  assert.deepEqual(await bot.bao(), [], 'lượt sau không báo lại, kể cả hai việc chưa nêu tên');
});

test('tin mỗi giờ: chỉ có việc của người khác thì chưa gửi, giờ sau có việc khác thì gửi cùng; người gửi tự nhận thì không ghi ai nhờ', async () => {
  const m = moiTruong();
  const bot = await coBot(m);
  const moc = await docCaiDat(m.env, 't', 'bao_viec_luc');
  await m.nhan({ nguoi: 'Bình', noi: 'để em gửi lại bảng kê kho sách ạ' }, [KHAC({ nguoi_lam: 'Bình', can_cu: 'để em gửi lại bảng kê kho sách' })]);
  assert.equal(m.khac().length, 1);
  assert.deepEqual(await bot.bao(), []);
  assert.equal(await docCaiDat(m.env, 't', 'bao_viec_luc'), moc);
  await m.nhan({ cuoc: 'ca-nhan:an', nhom: null, nguoi: 'An', noi: 'anh ký giấy giới thiệu giúp em' }, [], { viec: [{ tieu_de: 'Ký giấy giới thiệu', tin_so: 1, han_ngay: KIA }] });
  const [tin] = await bot.bao();
  assert.match(tin.text, /\n\nCủa người khác:\n2\. Bình: Gửi bảng kê kho sách\n\nBấm Của tôi để đưa việc vào danh sách của anh\.$/);
});

test('tin mỗi giờ: dòng máy chưa chắc đứng trước và ghi rõ có thể là việc của người dùng; vừa đủ 5 dòng thì không ghi còn việc nào', async () => {
  const m = moiTruong();
  const bot = await coBot(m);
  const viec = ['Gửi bảng kê kho sách', 'Sửa mục lục tạp chí', 'In nhãn giá sách', 'Kiểm lại sổ mượn'];
  for (const [i, t] of viec.entries()) await m.nhan({ cuoc: `nhom:${i}`, noi: `@Lan ${t.toLowerCase()} trước ngày ${ngan(MAI)} nhé` }, [KHAC({ tieu_de: t, can_cu: `@Lan ${t.toLowerCase()}` })]);
  const HAI = ['Đặt lịch bảo trì máy quét', 'Dán mã vạch tầng hai'];
  await bot.nhan({ cuoc: 'nhom:9', noi: 'Lan đặt lịch bảo trì máy quét và dán mã vạch tầng hai, anh Hà xem lại nhé' }, HAI.map((t) => KHAC({ tieu_de: t, nguoi_lam: 'Lan', can_cu: 'Lan đặt lịch bảo trì máy quét và dán mã vạch tầng hai' })));
  await m.nhan({ cuoc: 'ca-nhan:an', nhom: null, nguoi: 'An', noi: 'anh ký giấy giới thiệu giúp em' }, [], { viec: [{ tieu_de: 'Ký giấy giới thiệu', tin_so: 1, han_ngay: KIA }] });
  assert.deepEqual(dem(m), [1, 5, 1]);
  const [tin] = (await bot.bao()).filter((g) => g.text.includes('Của người khác:'));
  assert.equal(tin.text.split('Của người khác:\n')[1], `2. Lan: ${HAI[1]}. Chị Mai nhờ. Có thể là việc của anh
${viec.map((t, i) => `${i + 3}. Lan: ${t} (hạn ${ngan(MAI)}). Chị Mai nhờ`).join('\n')}

Bấm Của tôi để đưa việc vào danh sách của anh.`);
  assert.deepEqual((await dsNguoiKhac(m.env, 't')).map((v) => v.chua_chac), [true, false, false, false, false]);
});

test('tin mỗi giờ: việc của người khác chờ nhiều ngày rồi vẫn được báo cùng tin sau; việc thường quá 2 ngày thì không', async () => {
  const m = moiTruong();
  const bot = await coBot(m);
  await ghiCaiDat(m.env, 't', 'bao_viec_luc', luc(40));
  for (const [i, ngay] of [[1, 31], [2, 5]]) {
    await m.nhan({ cuoc: `nhom:${i}`, noi: `@Lan gửi bảng kê kho sách ${i} nhé` }, [KHAC({ tieu_de: `Gửi bảng kê kho sách ${i}`, can_cu: `@Lan gửi bảng kê kho sách ${i}` })]);
    m.db.prepare('UPDATE de_xuat_tro_ly SET tao_luc = ?1, xu_ly_luc = ?1 WHERE id = (SELECT MAX(id) FROM de_xuat_tro_ly)').run(luc(ngay));
  }
  await m.nhan({ cuoc: 'ca-nhan:an', nhom: null, nguoi: 'An', noi: 'anh ký giấy giới thiệu giúp em' }, [], { viec: [{ tieu_de: 'Ký giấy giới thiệu', tin_so: 1, han_ngay: KIA }] });
  await m.nhan({ cuoc: 'ca-nhan:an', nhom: null, nguoi: 'An', noi: 'anh khóa cửa kho giúp em' }, [], { viec: [{ tieu_de: 'Khóa cửa kho sách', tin_so: 1, han_ngay: KIA }] });
  m.db.prepare("UPDATE viec SET tao_luc = ? WHERE tieu_de = 'Khóa cửa kho sách'").run(luc(3));
  const [tin] = await bot.bao();
  assert.deepEqual(tin.text.match(/^\d+\. .+$/gm), [`1. Ký giấy giới thiệu (hạn ${ngan(KIA)})`, '2. Lan: Gửi bảng kê kho sách 2. Chị Mai nhờ']);
});

test('bấm Của tôi trên Telegram: ghi kết quả kèm số của dòng, nút của dòng khác còn nguyên', async () => {
  const m = moiTruong();
  const bot = await coBot(m);
  await m.nhan({});
  await m.nhan({ cuoc: 'ca-nhan:an', nhom: null, nguoi: 'An', noi: 'anh ký giấy giới thiệu cho bandoc giúp em' }, [], { viec: [{ tieu_de: 'Ký giấy giới thiệu', tin_so: 1, han_ngay: KIA }] });
  const [tin] = await bot.bao();
  assert.deepEqual(nut(tin).map(([chu]) => chu), ['Hoàn tác 1', 'Của tôi 2']);
  const sua = (await bot.bam(tin, `dx:${m.khac()[0].id}:ht`)).find((g) => g.p === 'editMessageText');
  assert.equal(sua.text, `${tin.text}\n2. Đã chuyển thành việc của anh: Gửi bảng kê kho sách.`);
  assert.deepEqual(nut(sua).map(([chu]) => chu), ['Hoàn tác 1']);
  assert.equal(m.viec().length, 2);
});

// --- Trang Việc, trang Trợ lý, MCP -------------------------------------------

test('danh sách của mục: 30 ngày, mới nhắc trước, đã nhận về mình thì không còn; trang Trợ lý không liệt kê loại này', async () => {
  const m = moiTruong();
  const ten = ['Gửi bảng kê kho sách', 'Sửa mục lục tạp chí', 'In nhãn giá sách', 'Kiểm lại sổ mượn'];
  for (const t of ten) await m.nhan({ noi: `@Lan ${t.toLowerCase()} trước ngày ${ngan(KIA)} nhé` }, [KHAC({ tieu_de: t, can_cu: `@Lan ${t.toLowerCase()}` })]);
  const id = m.khac().map((d) => d.id);
  const dat = (i, ngay) => m.db.prepare('UPDATE de_xuat_tro_ly SET tao_luc = ?, xu_ly_luc = ? WHERE id = ?').run(luc(ngay), luc(ngay), id[i]);
  dat(0, 29); dat(1, 31); dat(2, 3);
  m.db.prepare('UPDATE de_xuat_tro_ly SET tao_luc = ? WHERE id = ?').run(luc(40), id[0]); // tạo đã lâu nhưng mới nhắc lại
  await hoanTacMayLam(m.env, 't', id[3]);
  const ds = await dsNguoiKhac(m.env, 't');
  assert.deepEqual(ds.map((x) => x.tieu_de), [ten[2], ten[0]]);
  const { luc: lucNhac, ...x } = ds[0];
  assert.deepEqual(x, { id: id[2], tieu_de: ten[2], nguoi_lam: 'Lan', nguoi_nho: 'Chị Mai', han_ngay: KIA, gio_hen: null, can_cu: '@Lan in nhãn giá sách', tin_nhan_id: m.khac()[2].du_lieu.tin_nhan_id, chua_chac: false });
  assert.equal(lucNhac.slice(0, 10), luc(3).slice(0, 10));
  assert.deepEqual(await dsNguoiKhac(m.env, 'k'), []);
  assert.deepEqual((await dsDeXuat(m.env, 't')).may_lam, []);

  const n = moiTruong();
  await n.nhan({ noi: `@Lan gửi bảng kê kho sách trước 9h ngày ${ngan(MAI)} nhé` });
  assert.deepEqual((await dsNguoiKhac(n.env, 't')).map((v) => [v.han_ngay, v.gio_hen]), [[MAI, '09:00']]);

  // Dòng máy chưa chắc, có thể là việc của người dùng, đứng đầu dù cũ hơn.
  const chuaChac = (gia) => m.db.prepare("UPDATE de_xuat_tro_ly SET du_lieu = json_set(du_lieu, '$.chua_chac', json(?)) WHERE id = ?").run(gia, id[0]);
  chuaChac('true');
  assert.deepEqual((await dsNguoiKhac(m.env, 't')).map((v) => [v.tieu_de, v.chua_chac]), [[ten[0], true], [ten[2], false]]);
  chuaChac('false');

  // Máy chủ tắt giữa lúc bấm: dòng kẹt ở "đang chạy" quá 5 phút thì hiện lại để bấm tiếp.
  m.db.prepare("UPDATE de_xuat_tro_ly SET trang_thai = 'dang_chay', xu_ly_luc = ? WHERE id = ?").run(luc(1 / 24), id[2]);
  assert.deepEqual((await dsNguoiKhac(m.env, 't')).map((v) => v.tieu_de), [ten[2], ten[0]]);
});

test('chữ của mục trên trang Việc: ai nhờ, khi nào, dòng nào có thể là việc của người dùng, đủ 100 dòng thì nói rõ', async () => {
  // Trình duyệt giả, chỉ để nạp được mã giao diện.
  const gia = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => '' : k === Symbol.iterator ? function* () {} : k === 'then' ? undefined : gia), set: () => true, apply: () => gia, construct: () => gia });
  const them = ['document', 'window', 'localStorage', 'location', 'addEventListener'].filter((k) => !(k in globalThis));
  for (const k of them) globalThis[k] = gia;
  const { chuMuc, chuPhu } = await import('../public/trang/viec-nguoi-khac.js');
  for (const k of them) delete globalThis[k];

  const v = (o) => ({ nguoi_nho: 'Chị Mai', han_ngay: null, gio_hen: null, chua_chac: false, luc: luc(), ...o });
  assert.equal(chuPhu(v()), 'Chị Mai vừa nhờ');
  assert.equal(chuPhu(v({ nguoi_nho: null })), 'Vừa tự nhận làm');
  assert.deepEqual([luc(), luc(5 / 1440)].map((t) => chuPhu(v({ nguoi_nho: '', luc: t }))), ['vừa xong', '5 phút trước'], 'không rõ ai nhờ thì không ghi là tự nhận');
  assert.equal(chuPhu(v({ luc: luc(5 / 1440) })), 'Chị Mai nhờ 5 phút trước');
  assert.match(chuPhu(v({ nguoi_nho: null, luc: luc(3) })), /^Tự nhận làm lúc \d\d:\d\d/);
  assert.match(chuPhu(v({ chua_chac: true, han_ngay: KIA, gio_hen: '14:00' })), /^Có thể là việc của bạn · Hạn .+ 14:00 · Chị Mai vừa nhờ$/);
  assert.doesNotMatch(chuPhu(v({ han_ngay: KIA })), /null/);
  assert.deepEqual([[v(), v()], [v(), v({ chua_chac: true })], Array(100).fill(v())].map(chuMuc), ['Của người khác (2)', 'Của người khác (2), 1 việc có thể là của bạn', 'Của người khác (hiện 100 dòng)']);
});

test('API và MCP của mục: chỉ chủ tổ chức đọc trên web; MCP chỉ đọc, không lẫn với việc của người dùng', async () => {
  const m = moiTruong();
  await m.nhan({});
  const goi = async (vaiTro, tc = 't') => {
    const url = new URL('http://x/api/de-xuat-tro-ly/nguoi-khac');
    const r = await xuLyDeXuatTroLy(new Request(url), m.env, { email: 'a@b', to_chuc: { id: tc, vai_tro: vaiTro } }, url);
    return [r.status, (await r.json()).viec?.map((v) => v.tieu_de)];
  };
  assert.deepEqual([await goi('chu'), await goi('thanh_vien'), await goi('chu', 'k')], [[200, ['Gửi bảng kê kho sách']], [403, undefined], [200, []]]);
  const url = new URL('http://x/api/de-xuat-tro-ly/nguoi-khac');
  assert.equal(await xuLyDeXuatTroLy(new Request(url, { method: 'POST' }), m.env, { email: 'a@b', to_chuc: { id: 't', vai_tro: 'chu' } }, url), null, 'mục này chỉ để đọc');
  const ds = CONG_CU.find((c) => c.name === 'sonicplan_ds_viec');
  assert.equal(ds.inputSchema.properties.cua_nguoi_khac.type, 'boolean');
  assert.deepEqual((await ds.chay(m.env, 't', { cua_nguoi_khac: true })).viec.map((v) => [v.nguoi_lam, v.tieu_de]), [['Lan', 'Gửi bảng kê kho sách']]);
  assert.deepEqual((await ds.chay(m.env, 't', {})).viec, []);
});

// --- AI dự phòng trả JSON bị cắt ---------------------------------------------

test('AI có sẵn trả JSON bị cắt giữa chừng: hỏi lại một lần với giới hạn gấp đôi; vẫn cắt, hay lần hỏi lại lỗi, thì trả câu đang có để tính là câu hỏng', async () => {
  const goi = [];
  const chay = (tra, duJson = true) => { goi.length = 0; return chayAi({ CSDL: d1(dungCsdl()), AI: { run: async (_m, o) => { goi.push(o.max_tokens); const kq = tra[goi.length - 1]; if (kq instanceof Error) throw kq; return { response: kq }; } } }, {}, [{ role: 'user', content: 'x' }], { maxTokens: 100, nhietDo: 0, khuon: { type: 'object' }, duJson }); };
  const CAT = '{"viec":[{"tieu_de":"A"},{"tieu';
  assert.equal(await chay([CAT, '{"viec":[]}']), '{"viec":[]}');
  assert.deepEqual(goi, [100, 200]);
  assert.equal(await chay(['{"viec":[]}']), '{"viec":[]}');
  assert.deepEqual(goi, [100], 'đủ ngay lần đầu thì không hỏi lại');
  assert.deepEqual(await chay([{ viec: [] }]), { viec: [] }, 'trả sẵn đối tượng thì không phải đọc lại');
  assert.equal(await chay([CAT], false), CAT, 'nơi không đòi đủ JSON thì trả nguyên để tự nhặt phần đọc được');
  assert.deepEqual(goi, [100]);
  assert.equal(await chay([CAT, CAT]), CAT);
  assert.equal(await chay(['', new Error('quá giờ')]), '', 'lần hỏi lại lỗi thì không ném lỗi, để cuộc trò chuyện khác không phải chờ');
  assert.deepEqual(goi, [100, 200]);
  await assert.rejects(chay([new Error('quá giờ')]), /quá giờ/, 'lỗi ngay lần đầu thì vẫn báo lỗi để đọc lại sau');
  await assert.rejects(chay([CAT, new Error('4006: you have used up your daily free allocation of 10,000 neurons')]), /4006/, 'hết hạn mức ngày thì tin nằm lại hàng chờ tới lúc có hạn mức');
});

test('câu trả lời hỏng hẳn ở một cuộc trò chuyện: tin đó được đếm là không tách được, các cuộc khác vẫn đọc trong cùng lượt', async () => {
  const m = moiTruong({ duPhong: true });
  const hong = ['{"viec":[{"tieu_de":"Gửi bảng', '', 'Không có việc nào.'];
  const id = hong.map((_, i) => m.tin({ cuoc: `ca-nhan:${i}`, nguoi: `An ${i}`, nhom: null, noi: `anh gửi bảng kê ${i} giúp em` }));
  const lanh = m.tin({ cuoc: 'ca-nhan:binh', nguoi: 'Bình', nhom: null, noi: 'anh ký giấy giới thiệu giúp em' });
  m.env.AI.run = async (_m, { messages }) => ({ response: hong[hong.findIndex((_, i) => messages[1].content.includes(`bảng kê ${i} giúp`))] ?? { viec: [{ tieu_de: 'Ký giấy giới thiệu', tin_so: 1 }] } }); // AI có sẵn có khi trả thẳng đối tượng
  await tachViecChoToChuc(m.env, 't');
  const daTach = (so) => m.db.prepare('SELECT da_tach FROM tin_nhan WHERE id = ?').get(so).da_tach;
  assert.deepEqual([id.map(daTach), daTach(lanh), m.viec().map((v) => v.tieu_de)], [[3, 3, 3], 1, ['Ký giấy giới thiệu']]);

  // Cuộc trò chuyện đó có tin mới: AI vẫn được xem các tin của lô hỏng.
  m.tin({ cuoc: 'ca-nhan:0', nguoi: 'Tôi', nhom: null, noi: 'ok em, chiều mai anh gửi' });
  m.env.AI.run = async () => ({ response: { viec: [] } });
  await tachViecChoToChuc(m.env, 't');
  assert.match(m.loiNhac, /anh gửi bảng kê 0 giúp em/);

  // Người dùng tự nhắn cho trợ lý: coi như không thấy việc để trợ lý trả lời tiếp, không báo lỗi.
  m.env.AI.run = async () => ({ response: hong[0] });
  assert.deepEqual((await xuLyVanBanTrucTiep(m.env, 't', { nguon: 'telegram', noi_dung: 'gửi bảng kê kho sách cho chị Mai' })).viec, []);
});
