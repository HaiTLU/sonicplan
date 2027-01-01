// Sổ thu chi: tách khỏi hộp tin, chống trùng, tổng, quyền, sao kê.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deflateRawSync } from 'node:zlib';
import { docCsv, docXlsx, dongSaoKe, ngaySaoKe, tienSaoKe } from '../public/doc-bang.js';
import { xuLyApi } from '../src/api.js';
import { dongBoGoogle } from '../src/google.js';
import { ghepBanTrung } from '../src/ghep-trung.js';
import { nhanThu } from '../src/nhan-thu.js';
import { CAC_TAC_VU } from '../src/tac-vu.js';
import { luuTichHop } from '../src/tich-hop.js';
import { boGiaoDich, datThuChi, ghiGiaoDich, nhanThuGiaoDich, nhapSaoKe, suaGiaoDich, xemThang, xepNhom } from '../src/thu-chi.js';
import { d1, dungCsdl } from './csdl-thu.js';
import { BIDV } from './thu-ngan-hang-mau.js';

function moi() {
  const db = dungCsdl();
  for (const t of ['a', 'b']) db.exec(`INSERT INTO to_chuc (id, ten, ma_nhan, tao_luc) VALUES ('${t}', '${t}', 'nhan${t}', '2026-01-01T00:00:00Z')`);
  return { db, env: { CSDL: d1(db), EMAIL_DOMAIN: 'vi-du.vn' } };
}
const dem = (db, b) => db.prepare(`SELECT COUNT(*) AS n FROM ${b}`).get().n;
const GD = { ngan_hang: 'BIDV', so_cuoi: '4321', loai: 'tai_khoan', chieu: 'ra', so_tien: 100000, ngay: '2026-12-10', gio: '10:00', noi_dung: 'CUA HANG X', nguon: 'thu' };
const TIN = (ma, them = {}) => ({ nguon: 'gmail', ma_goc: ma, nguoi_gui: 'bidvcare@bidv.com.vn', tieu_de: 'BIDV - THÔNG BÁO GIAO DỊCH THÀNH CÔNG ACCOUNT PAY', noi_dung: BIDV(), thoi_diem: '2026-12-27T11:18:45Z', ...them });
const thang = (env, t = '2026-12') => xemThang(env, 'a', t);
const goi = (env, method, duongDan, than, { tc = 'a', vai = 'chu' } = {}) => {
  const url = new URL(`https://x${duongDan}`);
  return xuLyApi(new Request(url, { method, ...(than ? { body: JSON.stringify(than) } : {}) }), env, { email: 'a@vi-du.vn', to_chuc: { id: tc, ten: tc, vai_tro: vai } }, url);
};

test('thư chuyển tiếp: bật thì vào sổ và không để lại dòng nào ở tin_nhan; chưa bật thì đi đường cũ', async () => {
  for (const bat of [true, false]) {
    const { db, env } = moi();
    await datThuChi(env, 'a', bat);
    const raw = `From: bidvcare@bidv.com.vn\r\nTo: nhana@vi-du.vn\r\nSubject: =?utf-8?B?${Buffer.from(TIN().tieu_de).toString('base64')}?=\r\nMessage-ID: <t1@bidv>\r\nDate: Sun, 27 Dec 2026 11:18:45 +0000\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${Buffer.from(BIDV()).toString('base64')}\r\n`;
    const cho = [];
    await nhanThu({ to: 'nhana@vi-du.vn', from: 'x@vi-du.vn', raw: new TextEncoder().encode(raw), setReject: assert.fail }, env, { waitUntil: (p) => cho.push(p) });
    await Promise.allSettled(cho);
    assert.deepEqual([dem(db, 'giao_dich'), dem(db, 'tin_nhan')], bat ? [1, 0] : [0, 1]);
    if (bat) assert.equal(cho.length, 0, 'không được gọi khâu tách việc');
  }
});

test('thư đọc lại không ghi hai lần; thư hỏng vào mục chờ, không lưu nội dung', async () => {
  const { db, env } = moi();
  await datThuChi(env, 'a', true);
  assert.equal(await nhanThuGiaoDich(env, 'a', TIN('m1')), 'moi');
  assert.equal(await nhanThuGiaoDich(env, 'a', TIN('m1')), 'da_co');
  assert.equal(await nhanThuGiaoDich(env, 'a', TIN('m2', { noi_dung: 'mẫu mới 999' })), 'cho');
  assert.equal(await nhanThuGiaoDich(env, 'a', TIN('m3', { noi_dung: BIDV('Không thành công') })), 'bo');
  assert.equal(await nhanThuGiaoDich(env, 'b', TIN('m1')), null);
  assert.equal(dem(db, 'giao_dich'), 1);
  assert.doesNotMatch(JSON.stringify(db.prepare('SELECT * FROM thu_ngan_hang_cho').all()), /999/);
});

test('trùng giữa email và sao kê: đánh dấu, chưa tính; hai lần mua cùng giá vẫn đủ hai', async () => {
  const { env } = moi();
  await ghiGiaoDich(env, 'a', { ...GD, ma_goc: '1' });
  const tk = { ngan_hang: 'BIDV', so_cuoi: '4321' };
  const dong = [{ ngay: '2026-12-11', chieu: 'ra', so_tien: 100000, noi_dung: 'POS X' }, { ngay: '2026-12-11', chieu: 'ra', so_tien: 100000, noi_dung: 'POS X' }];
  assert.deepEqual(await nhapSaoKe(env, 'a', { tai_khoan: tk, dong }), { moi: 2, da_co: 0, nghi_trung: 1 });
  assert.equal((await thang(env)).ra, 200000);
  assert.deepEqual(await nhapSaoKe(env, 'a', { tai_khoan: tk, dong }), { moi: 0, da_co: 2, nghi_trung: 0 });
  const nghi = (await thang(env)).giao_dich.find((g) => g.trung === 1);
  await suaGiaoDich(env, 'a', nghi.id, { trung: 'khac' });
  assert.equal((await thang(env)).ra, 300000);
});

test('ví trả bằng tài khoản ngân hàng: cùng lúc thì nghi trùng, cách xa thì không', async () => {
  const { env } = moi();
  await ghiGiaoDich(env, 'a', { ...GD, ma_goc: '1' });
  const vi = { ...GD, ngan_hang: 'MoMo', so_cuoi: '', loai: 'vi' };
  assert.equal((await ghiGiaoDich(env, 'a', { ...vi, ma_goc: '2', gio: '15:00' })).trung, false);
  assert.equal((await ghiGiaoDich(env, 'a', { ...vi, ma_goc: '3', gio: '10:04' })).trung, true);
});

test('bỏ bản gốc thì bản nghi trùng được tính lại; bản đã bỏ không quay lại', async () => {
  const { env } = moi();
  const a = await ghiGiaoDich(env, 'a', { ...GD, ma_goc: '1' });
  await ghiGiaoDich(env, 'a', { ...GD, ma_goc: '2', nguon: 'sao_ke' });
  assert.equal(await boGiaoDich(env, 'b', [a.id]), 0);
  assert.equal(await boGiaoDich(env, 'a', [a.id]), 1);
  assert.equal((await thang(env)).ra, 100000);
  assert.equal(await ghiGiaoDich(env, 'a', { ...GD, ma_goc: '1' }), null);
});

test('tổng không gồm chuyển nội bộ và ngoại tệ chưa có tiền Việt; nhập tiền Việt thì tính', async () => {
  const { env } = moi();
  await ghiGiaoDich(env, 'a', { ...GD, ma_goc: '1' });
  await ghiGiaoDich(env, 'a', { ...GD, ma_goc: '2', so_tien: 5000000, chieu: 'vao', nhom: 'noi_bo' });
  const usd = await ghiGiaoDich(env, 'a', { ...GD, ma_goc: '3', so_tien: null, so_goc: '1.00', tien_te: 'USD', noi_dung: 'GOOGLE' });
  let t = await thang(env);
  assert.deepEqual([t.ra, t.vao, t.thieu_tien_viet], [100000, 0, 1]);
  await suaGiaoDich(env, 'a', usd.id, { so_tien: 26000 });
  t = await thang(env);
  assert.equal(t.ra, 126000);
  assert.equal(t.theo_nhom.reduce((a, n) => a + n.so_tien, 0), t.ra);
  assert.equal((await thang(env, '2027-01')).thang_truoc.ra, 126000);
});

test('nhóm: quy tắc sẵn có; sửa một lần thì nhớ, áp cho giao dịch cũ, không đè nhóm đã tự xếp', async () => {
  assert.equal(xepNhom('Google One 650-2530000'), 'phan_mem');
  assert.equal(xepNhom('NGUYEN VAN A chuyen tien'), 'chua');
  const { env } = moi();
  const a = await ghiGiaoDich(env, 'a', { ...GD, ma_goc: '1', noi_dung: 'CH1121 TAM AN 156' });
  const b = await ghiGiaoDich(env, 'a', { ...GD, ma_goc: '2', noi_dung: 'CH1121 TAM AN 777' });
  const c = await ghiGiaoDich(env, 'a', { ...GD, ma_goc: '3', noi_dung: 'TAM AN 1', nhom: 'khac', nhom_tay: true });
  const kq = await suaGiaoDich(env, 'a', a.id, { nhom: 'an_uong', nho: true });
  assert.deepEqual([kq.doi_them, kq.da_nho], [1, true]);
  await ghiGiaoDich(env, 'a', { ...GD, ma_goc: '4', noi_dung: 'TAM AN 999' });
  const nhom = Object.fromEntries((await thang(env)).giao_dich.map((g) => [g.id, g.nhom]));
  assert.deepEqual([nhom[b.id], nhom[c.id], nhom[c.id + 1]], ['an_uong', 'khac', 'an_uong']);
  const ck = await ghiGiaoDich(env, 'a', { ...GD, ma_goc: '5', noi_dung: 'NGUYEN VAN A chuyen tien' });
  assert.equal((await suaGiaoDich(env, 'a', ck.id, { nhom: 'gia_dinh', nho: true })).da_nho, false);
});

test('nhóm: chỉ nhớ tên nơi chi, không nhớ địa danh hay cổng thanh toán rồi kéo nơi khác theo', async () => {
  assert.deepEqual([xepNhom('VNPAY*PHARMACITY162 TP HUE'), xepNhom('PY-VCB-STARBUCKS17073 HA NOI')], ['suc_khoe', 'an_uong']);
  const { env } = moi();
  const them = async (ma, noiDung) => (await ghiGiaoDich(env, 'a', { ...GD, ma_goc: ma, noi_dung: noiDung })).id;
  const khac = await them('1', 'PAYOO-SACH MOI HA NOI');
  for (const [ma, ten] of [['2', '7ELEVEN_3002 HA NOI'], ['3', 'PAYOO 0021A HA NOI'], ['4', 'VNPAY*25D Q HOAN KIEM']]) {
    const kq = await suaGiaoDich(env, 'a', await them(ma, ten), { nhom: 'an_uong', nho: true });
    assert.deepEqual([kq.ok, kq.da_nho, kq.doi_them], [true, false, 0], ten);
  }
  const kq = await suaGiaoDich(env, 'a', await them('5', 'HNPMC1831 HA NOI'), { nhom: 'suc_khoe', nho: true });
  const sau = await them('6', 'HNPMC432 HA NOI');
  const nhom = Object.fromEntries((await thang(env)).giao_dich.map((g) => [g.id, g.nhom]));
  assert.deepEqual([kq.da_nho, nhom[sau], nhom[khac]], [true, 'suc_khoe', 'chua']);
  assert.equal((await suaGiaoDich(env, 'a', await them('7', 'H&M HA NOI'), { nhom: 'mua_sam', nho: true })).da_nho, true);
  // Nhớ xong thì giao dịch cũ cùng nơi, qua cổng khác, được đổi theo; đổi ý thì lựa chọn sau cùng thắng, kể cả khi lưu lại mẫu cũ.
  const [hn, kd] = [await them('8', 'PAYOO MCDONALDS 0021A HA NOI'), await them('9', 'VNPAY*MCDONALDS')];
  const nhomCua = async (id) => (await thang(env)).giao_dich.find((g) => g.id === id).nhom;
  await suaGiaoDich(env, 'a', hn, { nhom: 'an_uong', nho: true });
  assert.equal(await nhomCua(kd), 'an_uong');
  const luc = (ngay) => env.CSDL.prepare("UPDATE quy_tac_chi SET tao_luc = ?1 WHERE mau LIKE '%mcdonalds%'").bind(ngay).run();
  await luc('2026-12-01');
  await suaGiaoDich(env, 'a', kd, { nhom: 'khac', nho: true });
  assert.equal(await nhomCua(await them('10', 'MCDONALDS')), 'khac');
  await luc('2026-12-02');
  await env.CSDL.prepare("UPDATE quy_tac_chi SET tao_luc = '2026-12-03' WHERE mau = 'vnpay mcdonalds'").run();
  await suaGiaoDich(env, 'a', hn, { nhom: 'gia_dinh', nho: true });
  assert.equal(await nhomCua(await them('11', 'MCDONALDS 5')), 'gia_dinh');
  // Quy tắc chỉ áp khi trùng hẳn tên nơi chi; địa danh và cổng thanh toán không phải tên, trừ khi nằm trong tên.
  for (const [mau, noiDung, dung] of [
    ['ha noi', 'PAYOO 0021A HA NOI', false], ['payoo', 'PAYOO 12 NHA TRANG', false], ['sach moi', 'SACH MOI ROYAL', false],
    ['payoo times city ha noi', 'WINCOM1234 TIMES CITY', false], ['pho hue', 'PHO SAI GON', false], ['ha noi book', 'HUE BOOK', false],
    ['facebk', 'FACEBK *QKVBX7J5J2', true], ['c est sibon thai ha', "C'EST SIBON THAI HA HA NOI", true], ['hnpmc', 'HNPMC432 TP. HA NOI', true],
  ]) assert.equal(xepNhom(noiDung, [{ mau, nhom: 'khac' }]) === 'khac', dung, `${mau} / ${noiDung}`);
  assert.equal(xepNhom('PAYOO-PIZZA4PS 25D HA NOI'), 'an_uong');
  assert.equal(xepNhom('NAP TIEN 0912345678 VI'), 'chua');
});

test('API: không phải chủ thì 403, tổ chức khác không thấy, dữ liệu sai bị từ chối', async () => {
  const { env } = moi();
  await ghiGiaoDich(env, 'a', { ...GD, ma_goc: '1' });
  assert.equal((await goi(env, 'GET', '/api/thu-chi', null, { vai: 'thanh_vien' })).status, 403);
  assert.equal((await (await goi(env, 'GET', '/api/thu-chi?thang=2026-12', null, { tc: 'b' })).json()).giao_dich.length, 0);
  assert.equal((await goi(env, 'PATCH', '/api/thu-chi/giao-dich/1', { nhom: 'khac' }, { tc: 'b' })).status, 404);
  assert.equal((await goi(env, 'PATCH', '/api/thu-chi/giao-dich/1', { nhom: 'constructor' })).status, 400);
  assert.equal((await goi(env, 'GET', '/api/thu-chi?thang=2026-13')).status, 400);
  const them = { ngan_hang: 'Tiền mặt', chieu: 'ra', so_tien: 50000, ngay: '2026-12-01', noi_dung: 'Gửi xe' };
  assert.equal((await goi(env, 'POST', '/api/thu-chi/giao-dich', them)).status, 201);
  for (const sai of [{ so_tien: 1.5 }, { so_tien: -1 }, { ngay: '2026-02-31' }, { chieu: 'x' }]) assert.equal((await goi(env, 'POST', '/api/thu-chi/giao-dich', { ...them, ...sai })).status, 400);
  assert.equal((await goi(env, 'POST', '/api/thu-chi/nap-thu', {})).status, 400);
});

test('sao kê CSV: dòng tiêu đề ở giữa tệp, cột nợ và có, dấu ngoặc kép, dòng tổng', () => {
  const csv = '\uFEFFSAO KE TAI KHOAN\nTu ngay 01/12/2026\nSTT,Ngày giao dịch,Số tham chiếu,Ghi nợ,Ghi có,Nội dung\n1,01/12/2026 08:30:00,FT1,"1,200,000",,"MUA HANG, SO ""1"""\n2,02/12/2026,FT2,,"2,000,000.00",Luong\n3,03/12/2026,FT3,abc,,Loi\n,Tổng cộng,,"1,200,000","2,000,000",\n';
  const { dong, bo_qua: boQua } = dongSaoKe(docCsv(csv));
  assert.equal(boQua, 1);
  assert.deepEqual(dong, [
    { ngay: '2026-12-01', gio: '08:30', chieu: 'ra', so_tien: 1200000, noi_dung: 'MUA HANG, SO "1"', ma: 'FT1' },
    { ngay: '2026-12-02', gio: null, chieu: 'vao', so_tien: 2000000, noi_dung: 'Luong', ma: 'FT2' },
  ]);
  assert.ok(dongSaoKe([['a', 'b']]).loi);
});

test('sao kê thẻ: số dương là tiền ra; số và ngày kiểu Excel', () => {
  const bang = [['Ngày giao dịch', 'Diễn giải', 'Số tiền'], [46357, 'MUA', 300000], [46358, 'HOAN TIEN', -50000]];
  assert.deepEqual(dongSaoKe(bang, { laThe: true }).dong.map((d) => [d.ngay, d.chieu, d.so_tien]), [['2026-12-01', 'ra', 300000], ['2026-12-02', 'vao', 50000]]);
  assert.equal(dongSaoKe(bang).dong[0].chieu, 'vao');
  assert.deepEqual([tienSaoKe('1.234.567 VND'), tienSaoKe('-1,000'), tienSaoKe('(500)'), tienSaoKe('1,23'), tienSaoKe('')], [1234567, -1000, -500, null, 0]);
  assert.equal(ngaySaoKe('31/02/2026'), null);
});

test('tệp không phải xlsx thì báo rõ', async () => {
  await assert.rejects(docXlsx(new TextEncoder().encode('khong phai zip'.repeat(5)).buffer), /xlsx/);
});

// Zip tối thiểu (không tính CRC vì bộ đọc không dùng), đủ để thử đọc .xlsx.
function zip(tep) {
  const cuc = [];
  const muc = [];
  let tai = 0;
  for (const [ten, chu] of Object.entries(tep)) {
    const t = Buffer.from(ten);
    const du = deflateRawSync(Buffer.from(chu));
    const dau = Buffer.alloc(30);
    dau.writeUInt32LE(0x04034b50, 0); dau.writeUInt16LE(8, 8); dau.writeUInt16LE(t.length, 26);
    const m = Buffer.alloc(46);
    m.writeUInt32LE(0x02014b50, 0); m.writeUInt16LE(8, 10); m.writeUInt32LE(du.length, 20); m.writeUInt32LE(chu.length, 24); m.writeUInt16LE(t.length, 28); m.writeUInt32LE(tai, 42);
    cuc.push(dau, t, du); muc.push(m, t); tai += 30 + t.length + du.length;
  }
  const c = Buffer.alloc(22);
  c.writeUInt32LE(0x06054b50, 0); c.writeUInt16LE(Object.keys(tep).length, 10); c.writeUInt32LE(tai, 16);
  return new Uint8Array(Buffer.concat([...cuc, ...muc, c])).buffer;
}

test('xlsx: ô ngày kiểu số (t="n"), chữ dùng chung, trang đầu không phải sheet1; ngày hỏng được báo', async () => {
  const o = (r, c, kieu, v) => `<c r="${c}${r}" t="${kieu}"><v>${v}</v></c>`;
  const bang = await docXlsx(zip({
    'xl/workbook.xml': '<workbook><sheets><sheet name="A" sheetId="1" r:id="rId7"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="rId7" Target="worksheets/sheet3.xml"/></Relationships>',
    'xl/sharedStrings.xml': '<sst><si><t>Ngày giao dịch</t></si><si><t>Phát sinh nợ</t></si><si><t>Phát sinh có</t></si><si><t>Diễn giải</t></si><si><r><t>MUA &amp;amp; </t></r><r><t>BAN</t></r></si></sst>'.replace('&amp;amp;', '&amp;'),
    'xl/worksheets/sheet3.xml': `<worksheet><sheetData><row r="1">${o(1, 'A', 's', 0)}${o(1, 'B', 's', 1)}${o(1, 'C', 's', 2)}${o(1, 'D', 's', 3)}</row>
      <row r="2">${o(2, 'A', 'n', 46357.3541666)}${o(2, 'B', 'n', 1200000)}<c r="C2"/>${o(2, 'D', 's', 4)}</row><row r="3">${o(3, 'A', 'str', '99/99/2026')}${o(3, 'B', 'n', 5)}</row></sheetData></worksheet>`,
  }));
  assert.deepEqual(dongSaoKe(bang), { dong: [{ ngay: '2026-12-01', gio: '08:30', chieu: 'ra', so_tien: 1200000, noi_dung: 'MUA & BAN', ma: '' }], bo_qua: 1 });
});

test('Gmail đọc qua Google: thư giao dịch vào sổ, thư khác vào hộp tin; đọc lại 12 tháng theo từng trang', async (t) => {
  const { db, env } = moi();
  env.KHOA_MA_HOA = Buffer.alloc(32, 7).toString('base64');
  await luuTichHop(env, 'a', 'google_client', { client_id: 'x', client_secret: 'y' });
  await luuTichHop(env, 'a', 'google', { truy_cap: 't', het_han: Date.now() + 3600000, refresh_token: 'r' });
  await datThuChi(env, 'a', true);
  const DAT = 'mx.google.com; dkim=pass header.i=@bidv.com.vn; dmarc=pass (p=NONE sp=NONE dis=NONE) header.from=bidv.com.vn';
  const thu = (id, tu, tieuDe, nd, xacThuc = DAT) => ({ id, internalDate: String(Date.parse('2026-12-27T11:18:45Z')), payload: { mimeType: 'text/plain', headers: [{ name: 'From', value: tu }, { name: 'Subject', value: tieuDe }, { name: 'Message-ID', value: `<${id}@x>` }, ...(xacThuc ? [{ name: 'Authentication-Results', value: xacThuc }] : [])], body: { data: Buffer.from(nd).toString('base64url') } } });
  const hop = { g1: thu('g1', TIN().nguoi_gui, TIN().tieu_de, BIDV()), g2: thu('g2', 'lan@vi-du.vn', 'Chào anh', 'Nội dung thường'), g3: thu('g3', TIN().nguoi_gui, TIN().tieu_de, BIDV()), g4: thu('g4', TIN().nguoi_gui, TIN().tieu_de, BIDV(), DAT.replace('dmarc=pass', 'dmarc=fail')), g5: thu('g5', TIN().nguoi_gui, TIN().tieu_de, BIDV(), '') };
  const cauHoi = [];
  let loiGmail = null;
  t.mock.method(globalThis, 'fetch', async (dia) => {
    const u = new URL(String(dia));
    const id = u.pathname.match(/messages\/(\w+)$/)?.[1];
    if (id && loiGmail) return Response.json({ error: { message: loiGmail[1] } }, { status: loiGmail[0] });
    if (id) return Response.json(hop[id]);
    cauHoi.push(u.searchParams.get('q'));
    if (/newer_than/.test(cauHoi.at(-1))) return Response.json(u.searchParams.get('pageToken') ? { messages: [{ id: 'g3' }] } : { messages: [{ id: 'g1' }], nextPageToken: 'p2' });
    return Response.json({ messages: [{ id: 'g5' }, { id: 'g4' }, { id: 'g2' }, { id: 'g1' }] });
  });
  await dongBoGoogle(env, 'a', { viec: false });
  // g4 không qua xác thực, g5 không có kết quả xác thực: vào hộp tin như thư thường, không vào sổ.
  assert.deepEqual([dem(db, 'giao_dich'), dem(db, 'tin_nhan')], [1, 3]);
  // Cùng thư g1 đi thêm đường chuyển tiếp, mã thư giữ dấu <>: không ghi lần hai.
  assert.equal(await nhanThuGiaoDich(env, 'a', TIN('<g1@x>')), 'da_co');
  const l1 = await (await goi(env, 'POST', '/api/thu-chi/nap-thu', {})).json();
  assert.deepEqual([l1.dem.da_co, l1.dem.moi, l1.trang], [1, 0, 'p2']);
  // Chạm hạn mức mỗi phút: báo chờ và giữ nguyên trang đang đọc. Lỗi 403 khác (thiếu quyền) thì vẫn là lỗi.
  for (const loi of [[403, "Quota exceeded for quota metric 'Total Query Cost'"], [429, 'Too many requests']]) {
    loiGmail = loi;
    const c = await (await goi(env, 'POST', '/api/thu-chi/nap-thu', { trang: l1.trang })).json();
    assert.deepEqual([c.cho_giay, c.trang, c.dem.moi], [60, 'p2', 0]);
  }
  loiGmail = [403, 'Insufficient Permission'];
  await assert.rejects(goi(env, 'POST', '/api/thu-chi/nap-thu', {}), /Insufficient/);
  loiGmail = null;
  const l2 = await (await goi(env, 'POST', '/api/thu-chi/nap-thu', { trang: l1.trang })).json();
  assert.deepEqual([l2.dem.moi, l2.trang], [1, null]);
  assert.match(cauHoi.at(-1), /from:bidvcare@bidv\.com\.vn/);
  assert.equal(dem(db, 'tin_nhan'), 3);
});

const ghi = (env, them) => ghiGiaoDich(env, 'a', { ...GD, ma_goc: 'm1', ...them });
const saoKe = (env, dong, tk = {}) => nhapSaoKe(env, 'a', { tai_khoan: { ngan_hang: 'BIDV', so_cuoi: '4321', loai: 'tai_khoan', ...tk }, dong });
const D = { ngay: '2026-12-10', chieu: 'ra', so_tien: 100000, noi_dung: 'MOMO thanh toan' };
const VI = { ngan_hang: 'MoMo', so_cuoi: '', loai: 'vi', gio: '10:02', ma_goc: 'vi' };

// Mọi cách chọn và mọi thứ tự của các phần tử.
const hoanVi = (ds) => (ds.length < 2 ? [ds] : ds.flatMap((x, i) => hoanVi([...ds.slice(0, i), ...ds.slice(i + 1)]).map((r) => [x, ...r])));
const tapCon = (ds) => ds.reduce((r, x) => [...r, ...r.map((t) => [...t, x])], [[]]);
const NH = { ngan_hang: 'BIDV', loai: 'tai_khoan', tai_khoan_id: 1, ngay: '2026-12-10', gio: null, noi_dung: '', nhom: 'chua', nhom_tay: 0, an: 0, trung: 0, trung_voi: null };
const VI_MO = { ...NH, ngan_hang: 'MoMo', loai: 'vi', tai_khoan_id: 2 };

// Nạp từng dòng một như chạy thật, trả số dòng được tính.
function nap(cac) {
  const ds = [];
  for (const g of cac) {
    ds.push({ ...g, id: ds.length + 1 });
    for (const [id, k] of ghepBanTrung(ds, new Set([ds.length]))) Object.assign(ds[id - 1], { trung: k.trung, trung_voi: k.trung_voi });
  }
  return ds.filter((g) => g.trung !== 1).length;
}

test('một lần chi báo từ nhiều nơi chỉ tính một lần, với mọi tổ hợp nguồn và mọi thứ tự', () => {
  for (const noiDung of ['MOMO thanh toan', 'SIEU THI']) {
    for (const ngaySk of ['2026-12-10', '2026-12-12']) {
      const nguon = [
        { ...NH, nguon: 'thu', gio: '10:00' }, { ...VI_MO, nguon: 'thu', gio: '10:02' }, { ...NH, nguon: 'tay' },
        { ...NH, nguon: 'sao_ke', lo: 'a', ngay: ngaySk, noi_dung: noiDung }, { ...NH, nguon: 'sao_ke', lo: 'b', ngay: ngaySk, gio: '10:00', noi_dung: noiDung },
      ];
      for (const t of tapCon(nguon).filter((x) => x.length)) for (const v of hoanVi(t)) assert.equal(nap(v), 1, JSON.stringify(v.map((g) => [g.ngan_hang, g.nguon, g.lo, g.ngay, g.noi_dung])));
    }
  }
});

test('hai lần chi cùng giá ở hai ngày liền nhau, sao kê ghi trễ một ngày: luôn tính hai, theo mọi thứ tự', () => {
  const nguon = [
    { ...NH, nguon: 'thu', gio: '10:00' }, { ...NH, nguon: 'thu', ngay: '2026-12-11', gio: '09:00' },
    { ...NH, nguon: 'sao_ke', lo: 'a', ngay: '2026-12-11' }, { ...NH, nguon: 'sao_ke', lo: 'a', ngay: '2026-12-12' }, { ...VI_MO, nguon: 'thu', gio: '10:02' },
  ];
  for (const v of hoanVi(nguon)) assert.equal(nap(v), 2, JSON.stringify(v.map((g) => [g.ngan_hang, g.nguon, g.ngay])));
});

test('ghép được nhiều cặp nhất, không ghép tham cặp gần nhất', () => {
  const nguon = [
    { ...NH, nguon: 'thu' }, { ...NH, nguon: 'thu', ngay: '2026-12-11' }, { ...NH, nguon: 'sao_ke', lo: 'a', ngay: '2026-12-11' }, { ...NH, nguon: 'sao_ke', lo: 'a', ngay: '2026-12-14' },
  ];
  for (const v of hoanVi(nguon)) assert.equal(nap(v), 2);
});

test('dòng được tính: khoản mua bằng ví không mất khi sao kê ghi nạp ví; ngày theo thư, không theo sao kê', async () => {
  for (const dao of [false, true]) {
    for (const [dichVu, nhom, ra] of [['QUAN THU NGHIEM', null, 100000], ['Nạp tiền vào ví', 'noi_bo', 0]]) {
      const { env } = moi();
      const buoc = [() => ghi(env, { ...VI, noi_dung: dichVu, nhom }), () => saoKe(env, [{ ...D, noi_dung: 'NAP TIEN VAO VI MOMO' }])];
      for (const b of dao ? buoc.reverse() : buoc) await b();
      assert.deepEqual([(await thang(env)).ra, (await thang(env)).nghi_trung], [ra, 1]);
    }
    const { env } = moi();
    const buoc = [() => ghi(env, { ngay: '2026-12-31', noi_dung: 'HL' }), () => saoKe(env, [{ ...D, ngay: '2027-01-02', noi_dung: 'THANH TOAN HIGHLANDS' }])];
    for (const b of dao ? buoc.reverse() : buoc) await b();
    assert.deepEqual([(await thang(env)).ra, (await thang(env, '2027-01')).ra], [100000, 0]);
  }
});

test('không ghép: hai email có giờ cách xa, tiền mặt với ví, quá hạn ngày', () => {
  for (const [a, b] of [
    [{ ...NH, nguon: 'thu', gio: '10:00' }, { ...VI_MO, nguon: 'thu', gio: '15:00' }],
    [{ ...NH, ngan_hang: 'Tiền mặt', nguon: 'tay' }, { ...VI_MO, nguon: 'thu', gio: '15:00' }],
    [{ ...NH, nguon: 'thu' }, { ...NH, nguon: 'sao_ke', lo: 'a', ngay: '2026-12-14' }],
    [{ ...NH, nguon: 'sao_ke', lo: 'a', ngay: '2026-12-14' }, { ...VI_MO, nguon: 'thu', gio: '15:00' }],
    [{ ...NH, nguon: 'tay' }, { ...NH, nguon: 'tay' }],
  ]) for (const v of [[a, b], [b, a]]) assert.equal(nap(v), 2, JSON.stringify(v));
});

test('hai lần mua cùng giá, mỗi lần báo từ hai nơi: tính đủ hai', async () => {
  const { env } = moi();
  await ghi(env, {});
  await ghi(env, { ma_goc: 'm2', gio: '15:00' });
  await saoKe(env, [D, D]);
  assert.deepEqual([(await thang(env)).ra, (await thang(env)).nghi_trung], [200000, 2]);
});

test('bấm "Là giao dịch khác" thì giữ riêng cả khi nạp thêm nguồn; dòng nạp sau vẫn được so', async () => {
  const { env } = moi();
  await ghi(env, {});
  await saoKe(env, [D, D]);
  const cho = async () => (await thang(env)).giao_dich.filter((g) => g.trung === 1);
  await suaGiaoDich(env, 'a', (await cho())[0].id, { trung: 'khac' });
  assert.equal((await thang(env)).ra, 300000);
  await ghi(env, { nguon: 'tay', ma_goc: 't', gio: null });
  assert.deepEqual([(await thang(env)).ra, (await cho()).length], [300000, 1]);
});

test('thư đến sau không lấn dòng người dùng đã xác nhận hoặc đã tự xếp nhóm', async () => {
  const { env } = moi();
  await ghi(env, { nguon: 'tay', ma_goc: 't', gio: null });
  await saoKe(env, [D]);
  const cho = async () => (await thang(env)).giao_dich.filter((g) => g.trung === 1);
  const xacNhan = (await cho())[0].id;
  await suaGiaoDich(env, 'a', xacNhan, { trung: 'khac' });
  const thu = await ghi(env, {});
  assert.deepEqual([(await cho()).map((g) => g.id), (await thang(env)).ra], [[thu.id], 200000]);
  const { env: e2 } = moi();
  await saoKe(e2, [D]);
  await suaGiaoDich(e2, 'a', (await thang(e2)).giao_dich[0].id, { nhom: 'noi_bo' });
  await ghi(e2, {});
  await ghi(e2, VI);
  assert.deepEqual([(await thang(e2)).ra, (await thang(e2)).nghi_trung], [0, 2]);
});

test('thêm tay "MoMo" để loại tài khoản vẫn là ví; tên lạ kiểu "constructor" không làm hỏng', async () => {
  const { db, env } = moi();
  const k = await goi(env, 'POST', '/api/thu-chi/giao-dich', { ngan_hang: 'momo', loai: 'tai_khoan', chieu: 'ra', so_tien: 100000, ngay: '2026-12-10', noi_dung: 'x' });
  assert.equal(k.status, 201);
  assert.deepEqual({ ...db.prepare('SELECT ngan_hang, loai FROM tai_khoan_tien').get() }, { ngan_hang: 'MoMo', loai: 'vi' });
  await ghi(env, VI);
  await ghi(env, {});
  assert.equal((await thang(env)).ra, 100000);
  assert.equal((await saoKe(env, [{ ...D, so_tien: 7 }], { ngan_hang: 'constructor' })).moi, 1);
});

test('bỏ dòng gốc: một bản lên thay, bản còn lại vẫn là bản trùng; bỏ hết rồi nguồn khác nạp lại thì hỏi', async () => {
  const { env } = moi();
  const goc = await ghi(env, {});
  await ghi(env, VI);
  await saoKe(env, [D]);
  await boGiaoDich(env, 'a', [goc.id]);
  assert.deepEqual([(await thang(env)).ra, (await thang(env)).nghi_trung], [100000, 1]);
  const { env: e2 } = moi();
  await boGiaoDich(e2, 'a', [(await ghi(e2, {})).id]);
  await saoKe(e2, [D]);
  const t = await thang(e2);
  assert.deepEqual([t.ra, t.nghi_trung, t.giao_dich[0].goc_da_bo], [0, 1, 1]);
  await suaGiaoDich(e2, 'a', t.giao_dich[0].id, { trung: 'khac' });
  assert.equal((await thang(e2)).ra, 100000);
  // Cùng nguồn cũng vậy: bỏ dòng sao kê rồi nhập bản xuất khác dạng thì hỏi. Tự tay thêm lại thì tính luôn.
  const { env: e3 } = moi();
  await saoKe(e3, [D]);
  await boGiaoDich(e3, 'a', [(await thang(e3)).giao_dich[0].id]);
  await saoKe(e3, [{ ...D, gio: '10:00' }]);
  assert.deepEqual([(await thang(e3)).ra, (await thang(e3)).nghi_trung], [0, 1]);
  await ghi(e3, { nguon: 'tay', ma_goc: 't' });
  assert.equal((await thang(e3)).ra, 100000);
});

test('ngoại tệ: nhập số tiền Việt sau khi đã có sao kê thì được so trùng', async () => {
  const { env } = moi();
  const the = { ngan_hang: 'TPBank', so_cuoi: '9999', loai: 'the' };
  const usd = await ghi(env, { ...the, so_tien: null, so_goc: '1.00', tien_te: 'USD' });
  await saoKe(env, [{ ...D, so_tien: 26000 }], the);
  assert.equal((await suaGiaoDich(env, 'a', usd.id, { so_tien: 26000 })).trung, true);
  assert.deepEqual([(await thang(env)).ra, (await thang(env)).nghi_trung], [26000, 1]);
  assert.equal((await suaGiaoDich(env, 'a', usd.id, { so_tien: 5 })).ma, 400);
  // Đã bấm "khác" ở cặp cùng số tiền trước khi dòng ngoại tệ có số tiền: dòng này vẫn phải được so.
  const { env: e2 } = moi();
  const u2 = await ghi(e2, { ...the, so_tien: null, so_goc: '1.00', tien_te: 'USD' });
  await saoKe(e2, [{ ...D, so_tien: 26000 }], the);
  await ghi(e2, { ma_goc: 'x1', so_tien: 26000 });
  const x2 = await ghi(e2, { nguon: 'tay', ma_goc: 'x2', so_tien: 26000, gio: null });
  await suaGiaoDich(e2, 'a', x2.id, { trung: 'khac' });
  assert.equal((await suaGiaoDich(e2, 'a', u2.id, { so_tien: 26000 })).trung, true);
  assert.equal((await thang(e2)).ra, 78000);
});

test('tên ngân hàng gõ khác, 4 số cuối khác vẫn so trùng; sao kê tài khoản phải có 4 số cuối', async () => {
  for (const tk of [{ ngan_hang: 'bidv' }, { ngan_hang: 'Ngân hàng BIDV' }, { so_cuoi: '8888' }]) {
    const { env } = moi();
    await ghi(env, {});
    assert.equal((await saoKe(env, [D], tk)).nghi_trung, 1, JSON.stringify(tk));
  }
  const { db, env } = moi();
  await saoKe(env, [D], { ngan_hang: 'Ngân hàng Thử' });
  await saoKe(env, [{ ...D, so_tien: 5 }], { ngan_hang: 'NGAN HANG THU' });
  assert.equal(dem(db, 'tai_khoan_tien'), 1);
  assert.match((await saoKe(env, [D], { so_cuoi: '' })).loi, /4 số cuối/);
});

test('nhập lại sao kê xuất ở dạng khác thì nghi trùng; hai kỳ chồng ngày không nghi nhầm', async () => {
  const { env } = moi();
  await saoKe(env, [D]);
  assert.deepEqual(await saoKe(env, [{ ...D, gio: '10:00' }]), { moi: 1, da_co: 0, nghi_trung: 1 });
  const { env: e2 } = moi();
  await saoKe(e2, [D]);
  assert.deepEqual(await saoKe(e2, [{ ...D, noi_dung: 'QUAN AN' }, D]), { moi: 1, da_co: 1, nghi_trung: 0 });
});

test('sao kê: cột số thứ tự, chi tiết, cột nợ/có một cột tiền; không phân biệt được chiều thì từ chối', () => {
  const doc = (...bang) => dongSaoKe(bang);
  const tien = (kq) => kq.dong.map((d) => [d.chieu, d.so_tien]);
  assert.deepEqual(tien(doc(['No.', 'Date', 'Debit', 'Credit', 'Description'], ['1', '01/12/2026', '500,000', '', 'a'], ['2', '02/12/2026', '', '2,000,000', 'b'])), [['ra', 500000], ['vao', 2000000]]);
  assert.deepEqual(tien(doc(['Thứ tự', 'Ngày', 'Ghi nợ', 'Ghi có', 'Nội dung'], ['2', '01/12/2026', '500,000', '', 'a'])), [['ra', 500000]]);
  assert.deepEqual(tien(doc(['Ngày', 'Chi tiết giao dịch', 'Ghi nợ', 'Ghi có'], ['01/12/2026', 'a', '500,000', ''])), [['ra', 500000]]);
  assert.deepEqual(tien(doc(['No.', 'Ngày/Date', 'Nợ/Debit', 'Có/Credit', 'Diễn giải'], ['1', '01/12/2026', '900,000', '', 'a'], ['2', '02/12/2026', '', '7,000', 'b'])), [['ra', 900000], ['vao', 7000]]);
  assert.deepEqual(tien(doc(['No', 'Ngay', 'No', 'Co', 'Noi dung'], ['1', '01/12/2026', '900,000', '', 'a'])), [['ra', 900000]]);
  assert.deepEqual(tien(doc(['Ngày', 'Nợ', 'Có', 'Nội dung'], ['01/12/2026', '500,000', '', 'a'])), [['ra', 500000]]);
  assert.deepEqual(tien(doc(['Ngày', 'Số tiền', 'D/C', 'Nội dung'], ['01/12/2026', '500,000', 'D', 'a'], ['01/12/2026', '7,000', 'C', 'b'])), [['ra', 500000], ['vao', 7000]]);
  assert.deepEqual(tien(doc(['Ngày', 'Số tiền', 'Nội dung'], ['01/12/2026', '-500,000', 'a'], ['01/12/2026', '7,000', 'b'])), [['ra', 500000], ['vao', 7000]]);
  assert.match(doc(['No.', 'Ngay', 'Co', 'Noi dung'], ['1', '01/12/2026', '500,000', 'a']).loi, /Không tìm thấy dòng tiêu đề/);
  assert.match(doc(['Ngày', 'Số tiền', 'Nội dung'], ['01/12/2026', '500,000', 'a']).loi, /không biết khoản nào là tiền ra/);
  assert.equal(dongSaoKe([['Ngày', 'Số tiền', 'Nội dung'], ['01/12/2026', '500,000', 'a']], { laThe: true }).dong[0].chieu, 'ra');
});

test('sao lưu đêm có đủ bốn bảng thu chi', async () => {
  const { env } = moi();
  await datThuChi(env, 'a', true);
  const { id } = await ghi(env, { noi_dung: 'QUAN THU NGHIEM' });
  await suaGiaoDich(env, 'a', id, { nhom: 'an_uong', nho: true });
  await nhanThuGiaoDich(env, 'a', TIN('hong', { noi_dung: 'mẫu mới' }));
  const luu = new Map();
  env.TEP = { put: async (k, v) => { luu.set(k, v); }, list: async () => ({ objects: [], truncated: false }), delete: async () => {} };
  await CAC_TAC_VU['sao-luu'](env, '2026-12-30T01:00:00.000Z');
  const ban = JSON.parse([...luu].find(([k]) => k.startsWith('sao-luu/a/'))[1]);
  for (const b of ['tai_khoan_tien', 'giao_dich', 'quy_tac_chi', 'thu_ngan_hang_cho']) assert.equal(ban[b].length, 1, b);
});
