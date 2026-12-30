import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { phanDuAnChoTep, chonDuAn, ghiSuKien, kiemDuAn, lichSuDuAn, suaDuAn, taoDuAn, xoaDuAn, dsDuAnKemSo } from '../src/du-an.js';

const DU_AN = [
  { id: 1, ten: 'Đào tạo Ngắn hạn', tu_khoa: ['dao tao ngan han'] },
  { id: 2, ten: 'NCS-K5', tu_khoa: ['ncs', 'k5'] },
  { id: 4, ten: 'AI Lab Hòa Lạc', tu_khoa: ['ai lab', 'hoa lac', 'nic'] },
];

test('chọn dự án: tên AI đưa ra khớp thì dùng, từ khóa khớp nguyên từ, không khớp thì để trống', () => {
  assert.equal(chonDuAn(DU_AN, 'ncs-k5', 'gì đó').id, 2);
  assert.equal(chonDuAn(DU_AN, 'Dự án tự bịa', 'Nhóm NCS_K5_TLU\\T gửi slide').id, 2);
  assert.equal(chonDuAn(DU_AN, null, 'Tham quan NIC Hà Nội').id, 4);
  assert.equal(chonDuAn(DU_AN, null, 'Đi siêu âm').id, null);
  assert.equal(chonDuAn(DU_AN, null, 'Bảng chia nicotin').id, null); // từ khóa phải khớp nguyên từ
  assert.equal(chonDuAn([{ id: 9, ten: 'X', tu_khoa: '["abc"]' }], null, 'có abc ở đây').id, 9);
});

test('sao: kiểm dự án và việc nhận 0/1', async () => {
  const { kiemViec } = await import('../src/api.js');
  assert.deepEqual(kiemDuAn({ sao: true }, { batBuoc: false }).duAn, { sao: 1 });
  assert.deepEqual(kiemDuAn({ sao: 0 }, { batBuoc: false }).duAn, { sao: 0 });
  assert.deepEqual(kiemViec({ sao: true }, { batBuocTieuDe: false }).viec, { sao: 1 });
});

test('kiểm dự án: tên bắt buộc, từ khóa tách theo dấu phẩy và bỏ trùng', () => {
  assert.ok(kiemDuAn({}, { batBuoc: true }).loi);
  assert.deepEqual(kiemDuAn({ ten: ' A ', tu_khoa: 'x, y,x,,' }, { batBuoc: true }).duAn, { ten: 'A', tu_khoa: ['x', 'y'] });
});

function csdlGia() {
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE du_an (id INTEGER PRIMARY KEY AUTOINCREMENT, to_chuc_id TEXT, ten TEXT, tu_khoa TEXT DEFAULT '[]', thu_tu INTEGER DEFAULT 0, tao_luc TEXT, mau TEXT, sao INTEGER DEFAULT 0, drive_link TEXT, drive_duong_dan TEXT, drive_kho_id TEXT, ngung_luc TEXT, icon TEXT, anh_khoa TEXT, UNIQUE (to_chuc_id, ten));
    CREATE TABLE viec (id INTEGER PRIMARY KEY, to_chuc_id TEXT, tieu_de TEXT, trang_thai TEXT, du_an_id INTEGER, tin_nhan_id INTEGER, nguon TEXT, mau TEXT, can_dong_bo INTEGER DEFAULT 0, lich_event_id TEXT, han_ngay TEXT, xong_luc TEXT, de_sau_luc TEXT);
    CREATE TABLE viec_su_kien (id INTEGER PRIMARY KEY AUTOINCREMENT, to_chuc_id TEXT, viec_id INTEGER, du_an_id INTEGER, loai TEXT, noi_dung TEXT, tin_nhan_id INTEGER, luc TEXT, ly_do TEXT);
    CREATE TABLE tep (id INTEGER PRIMARY KEY, to_chuc_id TEXT, ten TEXT, nguon TEXT, nguoi_gui TEXT, tao_luc TEXT, tin_nhan_id INTEGER, thu_muc TEXT, du_an_id INTEGER, du_an_nguon TEXT);
    CREATE TABLE tin_nhan (id INTEGER PRIMARY KEY, nhom TEXT);`);
  const chay = (sql, tham) => {
    const th = [...sql.matchAll(/\?(\d+)/g)].map((m) => tham[m[1] - 1]);
    return { q: db.prepare(sql.replace(/\?(\d+)/g, '?')), th };
  };
  return {
    db,
    CSDL: { prepare: (sql) => ({ bind: (...tham) => {
      const { q, th } = chay(sql, tham);
      return { all: async () => ({ results: q.all(...th) }), first: async () => q.get(...th) ?? null, run: async () => ({ meta: { changes: Number(q.run(...th).changes) } }) };
    } }) },
  };
}

test('dự án: thêm, trùng tên bị từ chối, sửa, đếm việc, gỡ không xóa việc', async () => {
  const env = csdlGia();
  const a = await taoDuAn(env, 't', { ten: 'Hợp tác', tu_khoa: 'hop tac' });
  assert.ok(a.id);
  assert.match((await taoDuAn(env, 't', { ten: 'Hợp tác' })).loi, /Đã có/);
  env.db.exec(`INSERT INTO viec (id, to_chuc_id, tieu_de, trang_thai, du_an_id, tin_nhan_id, nguon) VALUES (1,'t','Việc một','mo',${a.id},NULL,NULL),(2,'t','Việc hai','xong',${a.id},NULL,NULL),(3,'x','Của người khác','mo',${a.id},NULL,NULL)`);
  const ds = await dsDuAnKemSo(env, 't');
  assert.equal(ds[0].dang_mo, 1);
  assert.equal(ds[0].da_xong, 1);
  assert.deepEqual((await suaDuAn(env, 't', a.id, { tu_khoa: 'a, b' })), {});
  assert.equal((await suaDuAn(env, 't', 999, { ten: 'Z' })).ma, 404);
  assert.deepEqual(await xoaDuAn(env, 't', a.id), {});
  assert.equal(env.db.prepare('SELECT COUNT(*) c FROM viec WHERE du_an_id IS NULL AND to_chuc_id = ?').get('t').c, 2);
});

test('dự án: tên chỉ khác chữ hoa, khoảng trắng hoặc cách gõ dấu cũng là trùng, khi tạo và khi đổi tên', async () => {
  const env = csdlGia();
  const a = await taoDuAn(env, 't', { ten: 'Cá nhân' });
  const b = await taoDuAn(env, 't', { ten: 'Kho sách mới' });
  for (const ten of ['cá nhân', ' CÁ   NHÂN ', 'Cá nhân'.normalize('NFD')]) {
    assert.deepEqual(await taoDuAn(env, 't', { ten }), { loi: 'Đã có dự án tên này.' });
    assert.deepEqual(await suaDuAn(env, 't', b.id, { ten, tu_khoa: 'giấy tờ nhà' }), { loi: 'Đã có dự án tên này.' });
  }
  assert.deepEqual(env.db.prepare('SELECT ten, tu_khoa FROM du_an ORDER BY id').all().map((d) => ({ ...d })), [{ ten: 'Cá nhân', tu_khoa: '[]' }, { ten: 'Kho sách mới', tu_khoa: '[]' }]);
  assert.deepEqual(await suaDuAn(env, 't', a.id, { ten: 'CÁ NHÂN' }), {}, 'đổi chữ hoa của chính nó');
  assert.ok((await taoDuAn(env, 'x', { ten: 'cá nhân' })).id, 'tổ chức khác có tên giống');
  // Hai dự án đã trùng từ trước: ngăn sửa luôn gửi cả tên, nên giữ nguyên tên thì vẫn lưu được phần khác.
  env.db.exec("INSERT INTO du_an (id, to_chuc_id, ten) VALUES (50, 't', 'cá nhân')");
  assert.deepEqual(await suaDuAn(env, 't', 50, { ten: 'cá nhân', tu_khoa: 'giấy tờ nhà' }), {});
  assert.deepEqual(await suaDuAn(env, 't', 50, { ten: 'Cá  nhân' }), { loi: 'Đã có dự án tên này.' });
});

test('lịch sử dự án: sự kiện theo thời gian mới nhất trước, kèm tệp, không lẫn tổ chức khác', async () => {
  const env = csdlGia();
  const a = await taoDuAn(env, 't', { ten: 'IPSOS' });
  env.db.exec(`INSERT INTO viec (id, to_chuc_id, tieu_de, trang_thai, du_an_id, tin_nhan_id, nguon) VALUES (1,'t','Liên hệ IPSOS','mo',${a.id},900,'zalo')`);
  env.db.exec(`INSERT INTO tep (id, to_chuc_id, ten, nguon, nguoi_gui, tao_luc, tin_nhan_id) VALUES (1,'t','261013_Gmail_Proposal.pdf','gmail','IPSOS','2026-10-13T01:00:00Z',900)`);
  await ghiSuKien(env, 't', 1, 'tao', 'Liên hệ IPSOS', null);
  await ghiSuKien(env, 't', 1, 'tien_do', 'Thư của IPSOS: đã gửi Proposal', 900);
  const r = await lichSuDuAn(env, 't', a.id);
  assert.equal(r.su_kien.length, 2);
  assert.equal(r.su_kien[0].loai, 'tien_do');
  assert.equal(r.tep[0].ten, '261013_Gmail_Proposal.pdf');
  assert.equal(r.dang_mo, 1);
  assert.equal(await lichSuDuAn(env, 'khac', a.id), null);
});

test('sắp xếp việc: lưu thứ tự theo danh sách, chỉ đúng tổ chức, từ chối danh sách sai', async () => {
  const { sapXepViec } = await import('../src/api.js');
  const env = csdlGia();
  env.db.exec("ALTER TABLE viec ADD COLUMN thu_tu INTEGER");
  env.db.exec(`INSERT INTO viec (id, to_chuc_id, tieu_de, trang_thai) VALUES (1,'t','A','mo'),(2,'t','B','mo'),(3,'x','C','mo')`);
  const ok = await sapXepViec(env, 't', { ids: [2, 1, 3] });
  assert.equal(ok.status, 200);
  const ds = env.db.prepare('SELECT id, thu_tu FROM viec ORDER BY id').all();
  assert.deepEqual(ds.map((r) => r.thu_tu), [2, 1, null]);
  assert.equal((await sapXepViec(env, 't', { ids: ['a'] })).status, 400);
  assert.equal((await sapXepViec(env, 't', {})).status, 400);
});

test('sắp xếp dự án: lưu thứ tự, bỏ qua dự án của tổ chức khác, từ chối danh sách sai', async () => {
  const { sapXepDuAn } = await import('../src/du-an.js');
  const env = csdlGia();
  env.db.exec(`INSERT INTO du_an (id, to_chuc_id, ten, thu_tu, tao_luc) VALUES (1,'t','A',1,'x'),(2,'t','B',2,'x'),(3,'t','C',3,'x'),(4,'k','D',1,'x')`);
  assert.deepEqual(await sapXepDuAn(env, 't', [3, 1, 2, 4]), {});
  const o = (id) => env.db.prepare('SELECT thu_tu FROM du_an WHERE id = ?').get(id).thu_tu;
  assert.deepEqual([o(3), o(1), o(2), o(4)], [1, 2, 3, 1]);
  assert.ok((await sapXepDuAn(env, 't', ['x'])).loi);
  assert.ok((await sapXepDuAn(env, 't', [])).loi);
});

test('màu dự án: tự gán màu chưa dùng, sửa màu, từ chối màu sai, báo việc có sự kiện Lịch cần đổi màu', async () => {
  const env = csdlGia();
  const a = await taoDuAn(env, 't', { ten: 'A' });
  const b = await taoDuAn(env, 't', { ten: 'B' });
  const c = await taoDuAn(env, 't', { ten: 'C', mau: '9' });
  const mau = (id) => env.db.prepare('SELECT mau FROM du_an WHERE id = ?').get(id).mau;
  assert.deepEqual([mau(a.id), mau(b.id), mau(c.id)], ['1', '2', '9']);
  assert.match((await taoDuAn(env, 't', { ten: 'D', mau: '99' })).loi, /Màu/);
  env.db.exec(`INSERT INTO viec (id, to_chuc_id, tieu_de, trang_thai, du_an_id, lich_event_id) VALUES (1,'t','Có lịch','mo',${a.id},'ev1'),(2,'t','Màu riêng','mo',${a.id},'ev2')`);
  env.db.exec("UPDATE viec SET mau = '4' WHERE id = 2");
  assert.deepEqual(await suaDuAn(env, 't', a.id, { mau: '11' }), {});
  assert.equal(mau(a.id), '11');
  assert.equal(env.db.prepare('SELECT can_dong_bo FROM viec WHERE id = 1').get().can_dong_bo, 1);
  assert.equal(env.db.prepare('SELECT can_dong_bo FROM viec WHERE id = 2').get().can_dong_bo, 0);
  assert.deepEqual(await suaDuAn(env, 't', a.id, { mau: null }), {});
  assert.equal(mau(a.id), null);
});

test('phân dự án cho tệp: theo từ khóa, theo việc cùng tin, theo nhóm; không đụng tệp chọn tay', async () => {
  const env = csdlGia();
  const a = await taoDuAn(env, 't', { ten: 'NCS-K5', tu_khoa: 'ncs k5' });
  const b = await taoDuAn(env, 't', { ten: 'Hợp tác', tu_khoa: 'nic' });
  env.db.exec(`INSERT INTO tin_nhan (id, nhom) VALUES (1,'Nhóm NCS K5 TLU'),(2,'Nhóm lạ'),(3,'Nhóm lạ'),(4,'Nhóm khác'),(5,'Nhóm lạ')`);
  env.db.exec(`INSERT INTO viec (id, to_chuc_id, tieu_de, trang_thai, du_an_id, tin_nhan_id) VALUES (9,'t','x','mo',${b.id},3)`);
  env.db.exec(`INSERT INTO tep (id, to_chuc_id, ten, tin_nhan_id, du_an_id, du_an_nguon) VALUES
    (1,'t','anh_1.jpg',1,NULL,NULL), (2,'t','bai.docx',2,NULL,NULL), (3,'t','khac.pdf',3,NULL,NULL),
    (4,'t','NIC x TLU.jpg',4,NULL,NULL), (5,'t','chon-tay.jpg',1,NULL,'tay'), (6,'t','cung-nhom.jpg',5,NULL,NULL)`);
  env.db.exec(`UPDATE tep SET du_an_id = ${b.id}, du_an_nguon = 'tay' WHERE id = 6`);
  env.db.exec(`INSERT INTO tep (id, to_chuc_id, ten, tin_nhan_id) VALUES (7,'t','mo-coi.jpg',5), (8,'t','bai-khac.docx',4)`);
  assert.equal(await phanDuAnChoTep(env, 't'), 5);
  const du = (id) => ({ ...env.db.prepare('SELECT du_an_id d, du_an_nguon n FROM tep WHERE id = ?').get(id) });
  assert.deepEqual(du(1), { d: a.id, n: 'tu_dong' }); // từ khóa trong tên nhóm
  assert.equal(du(2).d, b.id); // nhóm đã có tệp chọn tay thuộc Hợp tác
  assert.equal(du(8).d, null); // không có gì để đoán
  assert.equal(du(3).d, b.id); // theo việc cùng tin nhắn
  assert.equal(du(4).d, b.id); // từ khóa trong tên tệp
  assert.deepEqual(du(5), { d: null, n: 'tay' }); // chọn tay thì giữ nguyên
  assert.equal(du(7).d, b.id); // theo dự án phổ biến của cùng nhóm
});

// Tên tệp hay viết thường, không dấu nên cách so có dấu, đúng chữ hoa của tin (chonDuAn) không áp cho tệp.
test('phân dự án cho tệp: so chữ đã bỏ dấu, không phân biệt hoa thường', async () => {
  const env = csdlGia();
  await taoDuAn(env, 't', { ten: 'Lớp đêm', tu_khoa: ['AI', 'học viên'] });
  env.db.exec("INSERT INTO tep (id, to_chuc_id, ten) VALUES (1,'t','Tổ kho - ds hoc vien.xlsx'), (2,'t','bai giang ai.pdf'), (3,'t','bao gia.pdf')");
  assert.equal(await phanDuAnChoTep(env, 't'), 2);
});

test('thư mục Drive của dự án: link phải là Google, đường dẫn tương đối không có ..', async () => {
  const { chuanLinkDrive, chuanDuongDanDrive } = await import('../src/du-an.js');
  assert.equal(chuanLinkDrive(''), null);
  assert.equal(chuanLinkDrive('https://drive.google.com/drive/folders/abc'), 'https://drive.google.com/drive/folders/abc');
  assert.equal(chuanLinkDrive('http://drive.google.com/x'), undefined);
  assert.equal(chuanLinkDrive('https://evil.example.com/drive.google.com/x'), undefined);
  assert.equal(chuanDuongDanDrive(' /01_Projects/IPSOS/ '), '01_Projects/IPSOS');
  assert.equal(chuanDuongDanDrive(''), null);
  for (const xau of ['../etc', 'a/../b', 'a//b', 'a\\b', './a', 'a/\u0000b']) assert.equal(chuanDuongDanDrive(xau), undefined, xau);
  assert.ok(kiemDuAn({ drive_duong_dan: '../x' }, { batBuoc: false }).loi);
  assert.deepEqual(kiemDuAn({ drive_link: 'https://docs.google.com/a', drive_duong_dan: 'A/B' }, { batBuoc: false }).duAn, { drive_link: 'https://docs.google.com/a', drive_duong_dan: 'A/B' });
});

test('thư mục Drive: tạo, sửa, đọc lại và xóa trắng', async () => {
  const { dungCsdl, d1 } = await import('./csdl-thu.js');
  const env = { CSDL: d1(dungCsdl()) };
  const t = await taoDuAn(env, 1, { ten: 'IPSOS', drive_link: 'https://drive.google.com/drive/folders/abc', drive_duong_dan: '01_Projects/IPSOS' });
  assert.ok(t.id, JSON.stringify(t));
  let ds = await dsDuAnKemSo(env, 1);
  assert.equal(ds[0].drive_duong_dan, '01_Projects/IPSOS');
  assert.equal((await suaDuAn(env, 1, t.id, { drive_duong_dan: '../x' })).loi?.includes('không hợp lệ'), true);
  assert.deepEqual(await suaDuAn(env, 1, t.id, { drive_link: '', drive_duong_dan: '' }), {});
  ds = await dsDuAnKemSo(env, 1);
  assert.equal(ds[0].drive_link, null);
  assert.equal(ds[0].drive_duong_dan, null);
});

test('ảnh đại diện: icon phải nằm trong danh sách, ảnh kiểm loại và cỡ, xóa dự án thì xóa ảnh', async () => {
  const { dungCsdl, d1 } = await import('./csdl-thu.js');
  const { datAnhDuAn, docAnhDuAn, xoaAnhDuAn, ICON_DU_AN } = await import('../src/du-an.js');
  const kho = new Map();
  const env = { CSDL: d1(dungCsdl()), TEP: {
    put: async (k, v, o) => kho.set(k, { v, o }), delete: async (k) => kho.delete(k),
    get: async (k) => (kho.has(k) ? { body: kho.get(k).v, httpMetadata: kho.get(k).o.httpMetadata } : null) } };
  const tc = 'tc1';
  await env.CSDL.prepare("INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('tc1', 'T', '2026-01-01')").run().catch(() => {});
  const { id } = await taoDuAn(env, tc, { ten: 'Dự án A' });
  assert.ok(ICON_DU_AN.includes('🎓'));
  assert.deepEqual(kiemDuAn({ icon: '🎓' }, { batBuoc: false }).duAn, { icon: '🎓' });
  assert.deepEqual(kiemDuAn({ icon: null }, { batBuoc: false }).duAn, { icon: null });
  assert.ok(kiemDuAn({ icon: 'x' }, { batBuoc: false }).loi);
  assert.deepEqual(await suaDuAn(env, tc, id, { icon: '🎓' }), {});
  assert.equal((await dsDuAnKemSo(env, tc))[0].icon, '🎓');

  assert.equal((await datAnhDuAn(env, tc, id, 'image/svg+xml', new Uint8Array(10))).ma, 415);
  assert.equal((await datAnhDuAn(env, tc, id, 'image/png', new Uint8Array(400 * 1024))).ma, 413);
  assert.equal((await datAnhDuAn(env, tc, 999, 'image/png', new Uint8Array(10))).ma, 404);
  assert.equal(await docAnhDuAn(env, tc, id), null);
  const kq = await datAnhDuAn(env, tc, id, 'image/webp', new Uint8Array(1000));
  assert.ok(kq.anh_khoa);
  assert.ok(await docAnhDuAn(env, tc, id));
  assert.equal((await dsDuAnKemSo(env, tc))[0].anh_khoa, kq.anh_khoa);
  assert.equal(await docAnhDuAn(env, 'tc-khac', id), null); // dự án của tổ chức khác không đọc được

  assert.deepEqual(await xoaAnhDuAn(env, tc, id), {});
  assert.equal(await docAnhDuAn(env, tc, id), null);
  await datAnhDuAn(env, tc, id, 'image/jpeg', new Uint8Array(10));
  await xoaDuAn(env, tc, id);
  assert.equal(kho.size, 0);
});

test('số liệu dự án: việc quá hạn và xong trong 7 ngày qua', async () => {
  const { dungCsdl, d1 } = await import('./csdl-thu.js');
  const env = { CSDL: d1(dungCsdl()) };
  const { id } = await taoDuAn(env, 'tc1', { ten: 'Dự án B' });
  const gan = new Date(Date.now() - 2 * 864e5).toISOString();
  const xa = new Date(Date.now() - 30 * 864e5).toISOString();
  const ins = (tieu, tt, han, xl) => env.CSDL.prepare("INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, du_an_id, han_ngay, xong_luc, tao_luc, cap_nhat_luc) VALUES ('tc1', ?1, ?2, ?3, ?4, ?5, '2026-01-01', '2026-01-01')").bind(tieu, tt, id, han, xl).run();
  await ins('a', 'mo', '2000-01-01', null);
  await ins('b', 'mo', '2999-01-01', null);
  await ins('c', 'xong', null, gan);
  await ins('d', 'xong', null, xa);
  const d = (await dsDuAnKemSo(env, 'tc1'))[0];
  assert.deepEqual([d.dang_mo, d.da_xong, d.qua_han, d.xong_7_ngay], [2, 2, 1, 1]);
  // Việc đóng khi dọn dữ liệu là việc đã xong từ trước: vẫn là việc đã xong của dự án, nhưng không phải xong trong 7 ngày qua.
  await ins('e', 'mo', null, null);
  const { suaViec } = await import('../src/api/viec.js');
  await suaViec(env, 'tc1', 5, { trang_thai: 'xong', ly_do: '[Sửa dữ liệu] Đã xong từ tháng trước' });
  const sau = (await dsDuAnKemSo(env, 'tc1'))[0];
  assert.deepEqual([sau.dang_mo, sau.da_xong, sau.xong_7_ngay], [2, 3, 1]);
  // Việc lượt dọn 23h từng tự ghi xong (12 đến 25/12/2026) cũng vậy.
  await ins('g', 'xong', null, gan);
  await ghiSuKien(env, 'tc1', 6, 'xong', 'Tự xong sau 3 lần dời: g', null, null, gan);
  const cuoi = (await dsDuAnKemSo(env, 'tc1'))[0];
  assert.deepEqual([cuoi.dang_mo, cuoi.da_xong, cuoi.xong_7_ngay], [2, 4, 1]);
});
