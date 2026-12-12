// Máy chủ MCP /nhan/mcp: xác thực bằng mã (đường dẫn hoặc Bearer), khởi tạo, danh sách công cụ,
// đọc và tạo, sửa việc đúng tổ chức. Chạy: node --test test/mcp.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { d1, dungCsdl } from './csdl-thu.js';
import { CONG_CU, coMaMcp, goMaMcp, nhanMcp, taoMaMcp } from '../src/mcp.js';
import { hanMucDuongDan } from '../src/gioi-han.js';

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

test('MCP: gói nhiều lệnh, JSON hỏng, hạn mức riêng', async () => {
  const { env } = moi();
  const ma = await taoMaMcp(env, 'a');
  const r = await (await goi(env, `/nhan/mcp/${ma}`, [rpc('ping', {}, 1), { jsonrpc: '2.0', method: 'notifications/initialized' }, rpc('tools/list', {}, 2)])).json();
  assert.equal(r.length, 2);
  const hong = await nhanMcp(new Request(`https://plan.example/nhan/mcp/${ma}`, { method: 'POST', body: '{x' }), env, new URL(`https://plan.example/nhan/mcp/${ma}`));
  assert.equal(hong.status, 400);
  assert.deepEqual(hanMucDuongDan(`/nhan/mcp/${ma}`), { nhom: 'mcp', toiDa: 120 });
});
