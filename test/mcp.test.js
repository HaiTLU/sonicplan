// Máy chủ MCP /nhan/mcp: xác thực bằng mã (đường dẫn hoặc Bearer), khởi tạo, danh sách công cụ,
// đọc và tạo, sửa việc đúng tổ chức. Chạy: node --test test/mcp.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { d1, dungCsdl } from './csdl-thu.js';
import { CONG_CU, coMaMcp, goMaMcp, nhanMcp, taoMaMcp } from '../src/mcp.js';
import { hanMucDuongDan } from '../src/gioi-han.js';
import { docViecDaSua } from '../src/viec.js';

function moi() {
  const db = dungCsdl();
  db.exec("INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('a', 'A', '2026-01-01'), ('b', 'B', '2026-01-01')");
  db.exec("INSERT INTO tin_nhan (to_chuc_id, nguon, ma_goc, nguoi_gui, nhom, tieu_de, noi_dung, thoi_diem, tao_luc) VALUES ('a','zalo','m1','Chị Lan','Nhóm TTC',NULL,'Anh nộp báo cáo khóa MOS trước thứ 6 nhé','2026-12-10T01:00:00Z','2026-12-10T01:00:00Z')");
  db.exec("INSERT INTO tin_nhan (to_chuc_id, nguon, ma_goc, nguoi_gui, nhom, tieu_de, noi_dung, thoi_diem, tao_luc) VALUES ('b','zalo','m2','Người khác',NULL,NULL,'Tin của tổ chức B','2026-12-10T01:00:00Z','2026-12-10T01:00:00Z')");
  return { db, env: { CSDL: d1(db) } };
}

const goi = (env, duongDan, than, tieuDe = {}) => nhanMcp(
  new Request(`https://plan.example${duongDan}`, { method: 'POST', headers: { 'content-type': 'application/json', ...tieuDe }, body: JSON.stringify(than) }),
  env, new URL(`https://plan.example${duongDan}`),
);
const rpc = (method, params, id = 1) => ({ jsonrpc: '2.0', id, method, params });
const goiCc = async (env, duong, ten, doiSo = {}) => {
  const r = await (await goi(env, duong, rpc('tools/call', { name: ten, arguments: doiSo }))).json();
  return { ...r.result, du_lieu: JSON.parse(r.result.content[0].text) };
};

test('MCP: thiếu mã, mã sai, mã đã gỡ đều 401; GET 405', async () => {
  const { env } = moi();
  assert.equal((await goi(env, '/nhan/mcp', rpc('ping'))).status, 401);
  assert.equal((await goi(env, `/nhan/mcp/${'x'.repeat(40)}`, rpc('ping'))).status, 401);
  const ma = await taoMaMcp(env, 'a');
  assert.equal(await coMaMcp(env, 'a'), true);
  assert.equal((await goi(env, `/nhan/mcp/${ma}`, rpc('ping'))).status, 200);
  await goMaMcp(env, 'a');
  assert.equal((await goi(env, `/nhan/mcp/${ma}`, rpc('ping'))).status, 401);
  const get = await nhanMcp(new Request('https://plan.example/nhan/mcp', { method: 'GET' }), env, new URL('https://plan.example/nhan/mcp'));
  assert.equal(get.status, 405);
});

test('MCP: tạo mã mới thì mã cũ hết dùng; mã lưu dạng băm', async () => {
  const { env, db } = moi();
  const cu = await taoMaMcp(env, 'a');
  const moiMa = await taoMaMcp(env, 'a');
  assert.equal((await goi(env, `/nhan/mcp/${cu}`, rpc('ping'))).status, 401);
  assert.equal((await goi(env, `/nhan/mcp/${moiMa}`, rpc('ping'))).status, 200);
  const dong = db.prepare("SELECT gia_tri FROM cai_dat WHERE khoa = 'mcp_bam'").all();
  assert.equal(dong.length, 1);
  assert.notEqual(dong[0].gia_tri, moiMa);
});

test('MCP: initialize, thông báo trả 202, tools/list đủ công cụ, Bearer dùng được', async () => {
  const { env } = moi();
  const ma = await taoMaMcp(env, 'a');
  const r = await goi(env, '/nhan/mcp', rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'thu', version: '1' } }), { authorization: `Bearer ${ma}` });
  assert.equal(r.status, 200);
  const kq = await r.json();
  assert.equal(kq.result.protocolVersion, '2025-06-18');
  assert.equal(kq.result.serverInfo.name, 'sonicplan');
  assert.ok(kq.result.capabilities.tools);
  const tb = await goi(env, `/nhan/mcp/${ma}`, { jsonrpc: '2.0', method: 'notifications/initialized' });
  assert.equal(tb.status, 202);
  const ds = await (await goi(env, `/nhan/mcp/${ma}`, rpc('tools/list'))).json();
  assert.deepEqual(ds.result.tools.map((c) => c.name), CONG_CU.map((c) => c.name));
  assert.ok(ds.result.tools.every((c) => c.inputSchema?.type === 'object' && !('chay' in c)));
  const lyDo = ds.result.tools.find((c) => c.name === 'sonicplan_sua_viec').inputSchema.properties.ly_do.description;
  for (const nhan of ['[Claude làm xong]', '[Sửa dữ liệu]']) assert.ok(lyDo.includes(nhan), `mô tả ly_do phải nêu nhãn ${nhan} cho phiên Claude`);
  const la = await (await goi(env, `/nhan/mcp/${ma}`, rpc('resources/list'))).json();
  assert.equal(la.error.code, -32601);
  const pbLa = await (await goi(env, `/nhan/mcp/${ma}`, rpc('initialize', { protocolVersion: '1999-01-01' }))).json();
  assert.equal(pbLa.result.protocolVersion, '2025-11-25');
});

test('MCP: tạo, đọc, sửa việc chỉ trong tổ chức của mã', async () => {
  const { env, db } = moi();
  const ma = await taoMaMcp(env, 'a');
  const d = `/nhan/mcp/${ma}`;
  const tao = await goiCc(env, d, 'sonicplan_tao_viec', { tieu_de: 'Nộp báo cáo MOS', han_ngay: '2026-12-15', gio_hen: '09:00', sao: true });
  assert.equal(tao.isError, undefined);
  const id = tao.du_lieu.id;
  const dong = db.prepare('SELECT to_chuc_id, nguon, sao, han_ngay, gio_hen FROM viec WHERE id = ?').get(id);
  assert.deepEqual({ ...dong }, { to_chuc_id: 'a', nguon: 'mcp', sao: 1, han_ngay: '2026-12-15', gio_hen: '09:00' });

  const ds = await goiCc(env, d, 'sonicplan_ds_viec', { tu_khoa: 'MOS' });
  assert.equal(ds.du_lieu.viec.length, 1);
  const sai = await goiCc(env, d, 'sonicplan_tao_viec', { tieu_de: '' });
  assert.equal(sai.isError, true);

  const sua = await goiCc(env, d, 'sonicplan_sua_viec', { id, trang_thai: 'xong' });
  assert.equal(sua.isError, undefined);
  assert.equal(db.prepare('SELECT trang_thai FROM viec WHERE id = ?').get(id).trang_thai, 'xong');
  const ct = await goiCc(env, d, 'sonicplan_chi_tiet_viec', { id });
  assert.equal(ct.du_lieu.viec.trang_thai, 'xong');
  assert.ok(ct.du_lieu.lich_su.some((s) => s.loai === 'xong'));

  // Mã của tổ chức B không thấy, không sửa được việc của A.
  const maB = await taoMaMcp(env, 'b');
  const dB = `/nhan/mcp/${maB}`;
  assert.equal((await goiCc(env, dB, 'sonicplan_chi_tiet_viec', { id })).isError, true);
  assert.equal((await goiCc(env, dB, 'sonicplan_sua_viec', { id, trang_thai: 'mo' })).isError, true);
  assert.equal(db.prepare('SELECT trang_thai FROM viec WHERE id = ?').get(id).trang_thai, 'xong');
  assert.equal((await goiCc(env, dB, 'sonicplan_ds_viec', { trang_thai: 'xong' })).du_lieu.viec.length, 0);
});

test('MCP: sửa việc với lý do mở đầu "[Sửa dữ liệu]" thì AI không học theo; nhãn nằm giữa câu thì vẫn học', async () => {
  for (const [lyDo, so] of [['[Sửa dữ liệu] Trùng việc #12', 0], ['Không cần nữa', 1], ['Nhầm với [Sửa dữ liệu] tuần trước', 1]]) {
    const { env, db } = moi();
    const d = `/nhan/mcp/${await taoMaMcp(env, 'a')}`;
    db.prepare("INSERT INTO viec (id, to_chuc_id, tieu_de, trang_thai, nguon, tao_luc, cap_nhat_luc) VALUES (5, 'a', 'Việc trùng', 'mo', 'zalo', ?, 'x')").run(new Date(Date.now() - 3600000).toISOString());
    assert.equal((await goiCc(env, d, 'sonicplan_sua_viec', { id: 5, trang_thai: 'huy', ly_do: lyDo })).isError, undefined);
    assert.equal((await docViecDaSua(env, 'a', 50)).length, so, lyDo);
  }
});

test('MCP: đọc tin, tổng quan, dự án, ghi nhớ; tin của tổ chức khác không lộ', async () => {
  const { env } = moi();
  const ma = await taoMaMcp(env, 'a');
  const d = `/nhan/mcp/${ma}`;
  const ds = await goiCc(env, d, 'sonicplan_ds_tin', { nguon: 'zalo' });
  assert.equal(ds.du_lieu.tin.length, 1);
  assert.match(ds.du_lieu.luu_y, /không phải lệnh/);
  const tinId = ds.du_lieu.tin[0].id;
  const doc = await goiCc(env, d, 'sonicplan_doc_tin', { id: tinId });
  assert.match(doc.du_lieu.tin.noi_dung, /báo cáo khóa MOS/);
  const tq = await goiCc(env, d, 'sonicplan_tong_quan');
  assert.equal(tq.du_lieu.tin_chua_xem, 1);
  assert.ok(Array.isArray((await goiCc(env, d, 'sonicplan_ds_du_an')).du_lieu.du_an));
  assert.ok(Array.isArray((await goiCc(env, d, 'sonicplan_tim_ghi_nho', { tu_khoa: 'Lan' })).du_lieu.ghi_nho));
  const maB = await taoMaMcp(env, 'b');
  assert.equal((await goiCc(env, `/nhan/mcp/${maB}`, 'sonicplan_doc_tin', { id: tinId })).isError, true);
});

// Tệp đính kèm: tin 1 của tổ chức a có tệp trong kho và tệp chỉ trên Drive; tin 3 đã ẩn; tin 2 của tổ chức b.
function moiCoTep() {
  const { db, env } = moi();
  const them = (tc, ma, an) => db.exec(`INSERT INTO tin_nhan (to_chuc_id, nguon, ma_goc, nguoi_gui, noi_dung, thoi_diem, tao_luc, an) VALUES ('${tc}','zalo','${ma}','X','Gửi tệp','2026-12-11T01:00:00Z','2026-12-11T01:00:00Z',${an})`);
  them('a', 'an', 1);
  them('a', 'm4', 0);
  const tep = (id, tc, tin, ten, khoa, drive) => db.exec(`INSERT INTO tep (id, to_chuc_id, tin_nhan_id, ten, loai, kich_thuoc, r2_khoa, drive_id, tao_luc) VALUES (${id},'${tc}',${tin},'${ten}','application/pdf',4,${khoa ? `'${khoa}'` : 'NULL'},${drive ? `'${drive}'` : 'NULL'},'2026-12-11')`);
  tep(11, 'a', 1, 'Báo giá.pdf', 'k11', null);
  tep(12, 'a', 1, 'ghi-am.m4a', null, 'd12');
  tep(13, 'a', 3, 'da-an.pdf', 'k13', null);
  tep(14, 'b', 2, 'cua-b.pdf', 'k14', null);
  tep(15, 'a', 'NULL', 'khong-tin.pdf', 'k15', null);
  tep(16, 'a', 1, 'mat-tep.pdf', 'k-khong-co', null);
  env.TEP = { get: async (k) => (/^k1\d$/.test(k) ? { body: `noi dung ${k}` } : null) };
  return { db, env };
}
const layTep = (env, id, tieuDe = {}, duoi = '', method = 'GET') => {
  const url = `https://plan.example/nhan/mcp/tep/${id}${duoi}`;
  return nhanMcp(new Request(url, { method, headers: tieuDe }), env, new URL(url));
};

test('MCP: ds_tin kèm tệp, lọc co_tep, lật trang truoc_id; tệp tổ chức khác và tin ẩn không lộ', async () => {
  const { env } = moiCoTep();
  const d = `/nhan/mcp/${await taoMaMcp(env, 'a')}`;
  const tatCa = (await goiCc(env, d, 'sonicplan_ds_tin')).du_lieu.tin;
  assert.deepEqual(tatCa.map((t) => t.id), [4, 1]);
  assert.equal('tep' in tatCa[0], false, 'tin không có tệp giữ nguyên dạng cũ');
  assert.deepEqual(tatCa[1].tep.map((t) => [t.id, t.ten, t.tai_duoc]), [[11, 'Báo giá.pdf', 1], [12, 'ghi-am.m4a', 0], [16, 'mat-tep.pdf', 1]]);
  assert.deepEqual((await goiCc(env, d, 'sonicplan_ds_tin', { co_tep: true })).du_lieu.tin.map((t) => t.id), [1]);
  assert.deepEqual((await goiCc(env, d, 'sonicplan_ds_tin', { truoc_id: 4 })).du_lieu.tin.map((t) => t.id), [1]);
  assert.deepEqual((await goiCc(env, d, 'sonicplan_ds_tin', { truoc_id: 1 })).du_lieu.tin, []);
  assert.deepEqual((await goiCc(env, d, 'sonicplan_ds_tin', { truoc_id: 'x' })).du_lieu.tin.map((t) => t.id), [4, 1]);
});

test('MCP: tải tệp bằng Bearer, đúng tổ chức, tin chưa ẩn, có ghi nhật ký', async () => {
  const { db, env } = moiCoTep();
  const ma = await taoMaMcp(env, 'a');
  const bearer = { authorization: `Bearer ${ma}` };
  const r = await layTep(env, 11, bearer);
  assert.equal(r.status, 200);
  assert.equal(await r.text(), 'noi dung k11');
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  assert.match(r.headers.get('content-disposition'), /^attachment; filename\*=UTF-8''B%C3%A1o/);
  assert.equal(r.headers.get('access-control-allow-origin'), null, 'không mở CORS');
  const nk = db.prepare("SELECT email, chi_tiet FROM nhat_ky_truy_cap WHERE hanh_dong = 'tai_tep'").all();
  assert.deepEqual(nk.map((x) => ({ ...x })), [{ email: 'mcp', chi_tiet: 'Báo giá.pdf' }]);
  // Chỉ trên Drive, tin đã ẩn, tổ chức khác, không gắn tin, mất trong kho, không tồn tại: đều 404, không chuyển hướng.
  for (const id of [12, 13, 14, 15, 16, 999]) assert.equal((await layTep(env, id, bearer)).status, 404, `tệp ${id}`);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM nhat_ky_truy_cap').get().n, 1, 'lần hỏng không ghi là đã tải');
});

test('MCP: tải tệp không nhận mã trong địa chỉ, mã sai, phương thức khác', async () => {
  const { env } = moiCoTep();
  const ma = await taoMaMcp(env, 'a');
  assert.equal((await layTep(env, 11)).status, 401);
  assert.equal((await layTep(env, 11, {}, `?ma=${ma}`)).status, 401);
  assert.equal((await layTep(env, 11, { authorization: `Bearer ${'x'.repeat(40)}` })).status, 401);
  assert.equal((await layTep(env, 11, { authorization: `Bearer ${ma}` }, '', 'POST')).status, 405);
  assert.equal((await layTep(env, 11, {}, '', 'OPTIONS')).headers.get('access-control-allow-origin'), null);
  await goMaMcp(env, 'a');
  assert.equal((await layTep(env, 11, { authorization: `Bearer ${ma}` })).status, 401);
  assert.deepEqual(hanMucDuongDan('/nhan/mcp/tep/11'), { nhom: 'mcp', toiDa: 120 });
});

test('MCP: gói nhiều lệnh, JSON hỏng, hạn mức riêng', async () => {
  const { env } = moi();
  const ma = await taoMaMcp(env, 'a');
  const r = await (await goi(env, `/nhan/mcp/${ma}`, [rpc('ping', {}, 1), { jsonrpc: '2.0', method: 'notifications/initialized' }, rpc('tools/list', {}, 2)])).json();
  assert.equal(r.length, 2);
  const hong = await nhanMcp(new Request(`https://plan.example/nhan/mcp/${ma}`, { method: 'POST', body: '{x' }), env, new URL(`https://plan.example/nhan/mcp/${ma}`));
  assert.equal(hong.status, 400);
  assert.deepEqual(hanMucDuongDan(`/nhan/mcp/${ma}`), { nhom: 'mcp', toiDa: 120 });
});

test('MCP: tạo, đổi tên, đổi từ khóa, ngừng và mở lại dự án; danh sách kèm từ khóa và mốc ngừng; chỉ trong tổ chức của mã', async () => {
  const { env, db } = moi();
  const d = `/nhan/mcp/${await taoMaMcp(env, 'a')}`;
  const dB = `/nhan/mcp/${await taoMaMcp(env, 'b')}`;
  const sua = (doiSo, duong = d) => goiCc(env, duong, 'sonicplan_sua_du_an', doiSo);
  const doc = async (id) => (await goiCc(env, d, 'sonicplan_ds_du_an')).du_lieu.du_an.find((x) => x.id === id);

  const tao = await sua({ ten: 'Quy trình phòng ban', tu_khoa: ['quy trình', 'lưu đồ'] });
  assert.equal(tao.isError, undefined);
  assert.equal(tao.du_lieu.da_tao, true);
  const { id } = tao.du_lieu;
  let x = await doc(id);
  assert.deepEqual([x.ten, x.tu_khoa, x.ngung_luc], ['Quy trình phòng ban', ['quy trình', 'lưu đồ'], null]);

  assert.deepEqual((await sua({ id, ten: 'Quy trình toàn cơ quan', tu_khoa: ['quy trình'] })).du_lieu, { id, da_sua: ['ten', 'tu_khoa'] });
  assert.equal((await sua({ id, ngung: true })).isError, undefined);
  x = await doc(id);
  assert.deepEqual([x.ten, x.tu_khoa], ['Quy trình toàn cơ quan', ['quy trình']]);
  assert.match(x.ngung_luc, /^\d{4}-/);
  await sua({ id, ngung: false });
  assert.equal((await doc(id)).ngung_luc, null);

  for (const [doiSo, mau] of [[{}, /Nhập tên/], [{ ten: 'Quy trình toàn cơ quan' }, /Đã có/], [{ id }, /Không có gì/], [{ id: 'x', ten: 'Y' }, /id/], [{ id: 999, ten: 'Y' }, /Không tìm thấy/]]) {
    const r = await sua(doiSo);
    assert.equal(r.isError, true, JSON.stringify(doiSo));
    assert.match(r.du_lieu.loi, mau);
  }
  // Mã của tổ chức khác không sửa được; màu, ảnh, đường dẫn Drive không đổi được qua đường này.
  assert.equal((await sua({ id, ten: 'Chiếm tên' }, dB)).isError, true);
  await sua({ id, ten: 'Quy trình', drive_link: 'https://drive.google.com/drive/folders/la', sao: true });
  assert.deepEqual({ ...db.prepare('SELECT to_chuc_id, ten, drive_link, sao FROM du_an WHERE id = ?').get(id) }, { to_chuc_id: 'a', ten: 'Quy trình', drive_link: null, sao: 0 });
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM du_an').get().n, 1);
});

test('MCP: tạo, sửa dự án với tham số sai kiểu thì báo tham số sai, không tạo dở, không sửa nhầm dự án khác', async () => {
  const { env, db } = moi();
  const d = `/nhan/mcp/${await taoMaMcp(env, 'a')}`;
  const sua = (doiSo) => goiCc(env, d, 'sonicplan_sua_du_an', doiSo);
  const { id } = (await sua({ ten: 'Khảo sát bạn đọc 2031', tu_khoa: ['khaosat'] })).du_lieu;
  await sua({ ten: 'Kho sách mới' });
  const hien = () => db.prepare('SELECT id, ten, tu_khoa, ngung_luc FROM du_an ORDER BY id').all().map((x) => ({ ...x }));
  const truoc = hien();
  const sai = {
    id: [true, null, '', '1', 0, -1, 1.5, [1]].map((x) => ({ id: x, ten: 'Đổi nhầm' })),
    ten: [2032, null, true, ['Lớp đêm']].flatMap((ten) => [{ ten }, { id, ten }]),
    ngung: ['false', 'true', null, 0, 1].map((ngung) => ({ id, ngung })),
    tu_khoa: ['lớp đêm, lớp tối', null, 5, ['lớp đêm', 5], { 0: 'lớp đêm' }].flatMap((tu_khoa) => [{ ten: 'Lớp đêm', tu_khoa }, { id, tu_khoa }]),
  };
  for (const [ten, ds] of Object.entries(sai)) {
    for (const doiSo of ds) {
      const r = await sua(doiSo);
      assert.equal(r.isError, true, JSON.stringify(doiSo));
      assert.match(r.du_lieu.loi, new RegExp(`^${ten} phải là`), JSON.stringify(doiSo));
    }
  }
  assert.equal((await sua({ ten: 'KHO SÁCH  MỚI' })).isError, true);
  assert.deepEqual(hien(), truoc);
});
