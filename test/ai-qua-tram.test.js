// PM quyết 17/12/2026: lượt quét đề xuất và hỏi đáp gọi AI qua trạm Claude (gói Claude của PM) trước,
// trạm tắt, lỗi hay quá giờ thì quay về đường cũ. Chạy: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PhongTram } from '../src/tram-claude.js';
import { chayAi, loiNhacTram } from '../src/ai.js';
import { xuLyAiHoi } from '../public/tram-claude.mjs';

function kho() {
  const m = new Map();
  return { get: async (k) => m.get(k), put: async (k, v) => { m.set(k, v); }, delete: async (k) => m.delete(k), list: async ({ prefix = '' } = {}) => new Map([...m].filter(([k]) => k.startsWith(prefix))) };
}

function phongThu({ coTram = true } = {}) {
  const tram = { gan: { vai_tro: 'tram', xac_thuc: true }, nhan: [], send(s) { this.nhan.push(JSON.parse(s)); } };
  const phong = new PhongTram({ kho: kho(), cacKetNoi: (v) => (v === 'tram' && coTram ? [tram] : []), docGan: (w) => w.gan, ganVao: () => {}, bayGio: () => '2026-12-17T05:00:00.000Z' });
  return { phong, tram, tuTram: (tin) => phong.nhanTin(tram, JSON.stringify(tin)) };
}

test('hoi-ai: trạm tắt thì trả lỗi ngay', async () => {
  const { phong } = phongThu({ coTram: false });
  const kq = await phong.xuLy('hoi-ai', { loi_nhac: 'x' });
  assert.ok(kq.loi);
});

test('hoi-ai: gửi ai_hoi cho trạm và trả đúng kết quả theo rid, chữ lạ không lẫn', async () => {
  const { phong, tram, tuTram } = phongThu();
  const cho1 = phong.xuLy('hoi-ai', { loi_nhac: 'hỏi một', model: 'sonnet' });
  const cho2 = phong.xuLy('hoi-ai', { loi_nhac: 'hỏi hai', model: 'gpt-lạ' });
  await new Promise((r) => setTimeout(r, 5));
  const [h1, h2] = tram.nhan.filter((x) => x.loai === 'ai_hoi');
  assert.equal(h1.loi_nhac, 'hỏi một');
  assert.equal(h2.model, 'sonnet', 'model lạ thì về sonnet');
  assert.notEqual(h1.rid, h2.rid);
  await tuTram({ loai: 'ai_tra', rid: 'khong-co', ket_qua: 'lạ' });
  await tuTram({ loai: 'ai_tra', rid: h2.rid, loi: 'hết hạn mức' });
  await tuTram({ loai: 'ai_tra', rid: h1.rid, ket_qua: 'trả lời một' });
  assert.deepEqual(await cho1, { ket_qua: 'trả lời một' });
  assert.deepEqual(await cho2, { loi: 'hết hạn mức' });
});

test('hoi-ai: quá giờ thì trả lỗi, không treo', async () => {
  const { phong } = phongThu();
  const kq = await phong.xuLy('hoi-ai', { loi_nhac: 'x', hen: 30 });
  assert.match(kq.loi, /quá giờ/);
});

test('hoi-ai chạy ngoài hàng đợi: lệnh khác của phòng không phải chờ', async () => {
  const { phong } = phongThu();
  const cho = phong.xuLy('hoi-ai', { loi_nhac: 'x', hen: 2000 });
  const t0 = Date.now();
  const tt = await phong.xuLy('trang-thai');
  assert.ok(tt && !tt.loi);
  assert.ok(Date.now() - t0 < 500, 'trang-thai không bị chặn bởi hoi-ai');
  await cho;
});

const msgs = [{ role: 'system', content: 'Bạn là trợ lý.' }, { role: 'user', content: 'Câu hỏi?' }];

test('chayAi có tram: trạm trả lời thì dùng, không gọi Workers AI', async () => {
  const { phong, tram, tuTram } = phongThu();
  let goiCf = 0;
  const env = { TRAM_NOI_BO: { phong: () => phong }, AI: { run: async () => { goiCf++; return { response: 'cf' }; } } };
  const cho = chayAi(env, { tram: { tc: 't', hen: 1000 } }, msgs, { maxTokens: 100, nhietDo: 0.2 });
  await new Promise((r) => setTimeout(r, 5));
  const h = tram.nhan.find((x) => x.loai === 'ai_hoi');
  assert.match(h.loi_nhac, /Bạn là trợ lý\.[\s\S]*Câu hỏi\?/);
  await tuTram({ loai: 'ai_tra', rid: h.rid, ket_qua: 'từ gói Claude' });
  assert.equal(await cho, 'từ gói Claude');
  assert.equal(goiCf, 0);
});

test('chayAi có tram: trạm lỗi hoặc tắt thì quay về Workers AI', async () => {
  const { phong } = phongThu({ coTram: false });
  const env = { TRAM_NOI_BO: { phong: () => phong }, AI: { run: async () => ({ response: 'cf' }) }, CSDL: null };
  env.CSDL = { prepare: () => ({ bind: () => ({ first: async () => null, run: async () => ({}) }), first: async () => null }) };
  assert.equal(await chayAi(env, { tram: { tc: 't', hen: 50 } }, msgs, { maxTokens: 100, nhietDo: 0.2 }), 'cf');
});

test('chayAi không có tram: không gửi gì cho trạm', async () => {
  const { phong, tram } = phongThu();
  const env = { TRAM_NOI_BO: { phong: () => phong }, AI: { run: async () => ({ response: 'cf' }) } };
  env.CSDL = { prepare: () => ({ bind: () => ({ first: async () => null, run: async () => ({}) }), first: async () => null }) };
  assert.equal(await chayAi(env, {}, msgs, { maxTokens: 100, nhietDo: 0.2 }), 'cf');
  assert.equal(tram.nhan.length, 0);
});

test('loiNhacTram: có khuôn thì đòi JSON đúng khuôn', () => {
  const p = loiNhacTram(msgs, { type: 'object', properties: { de_xuat: { type: 'array' } } });
  assert.match(p, /JSON/);
  assert.match(p, /"de_xuat"/);
  assert.ok(p.indexOf('Bạn là trợ lý') < p.indexOf('Câu hỏi?'));
});

test('trạm: ai_hoi gọi Claude một lần không công cụ và gửi ai_tra; lỗi thì gửi loi', async () => {
  const gui = [];
  const goi = [];
  const chay = async (loiNhac, tuy) => { goi.push({ loiNhac, tuy }); return 'kết quả'; };
  await xuLyAiHoi({ loai: 'ai_hoi', rid: 'r1', loi_nhac: 'hỏi', model: 'sonnet' }, { chay, gui: (t) => gui.push(t), cwd: '/tmp/x' });
  assert.deepEqual(gui[0], { loai: 'ai_tra', rid: 'r1', ket_qua: 'kết quả' });
  assert.equal(goi[0].tuy.model, 'sonnet');
  await xuLyAiHoi({ loai: 'ai_hoi', rid: 'r2', loi_nhac: 'hỏi', model: 'opus' }, { chay: async () => { throw new Error('hết hạn mức'); }, gui: (t) => gui.push(t), cwd: '/tmp/x' });
  assert.deepEqual(gui[1], { loai: 'ai_tra', rid: 'r2', loi: 'hết hạn mức' });
});

test('trạm: quá 2 lượt cùng lúc thì báo bận, không chạy thêm', async () => {
  const gui = [];
  let mo;
  const treo = new Promise((r) => { mo = r; });
  const chay = async () => { await treo; return 'ok'; };
  const tuy = { chay, gui: (t) => gui.push(t), cwd: '/tmp/x' };
  const a = xuLyAiHoi({ rid: 'a', loi_nhac: 'x' }, tuy);
  const b = xuLyAiHoi({ rid: 'b', loi_nhac: 'x' }, tuy);
  await xuLyAiHoi({ rid: 'c', loi_nhac: 'x' }, tuy);
  assert.equal(gui[0].rid, 'c');
  assert.match(gui[0].loi, /bận/);
  mo(); await a; await b;
});

test('lượt quét đề xuất thật đi qua trạm: AI giả ở trạm trả JSON, đề xuất được lưu', async () => {
  const { d1, dungCsdl } = await import('./csdl-thu.js');
  const { quetMotToChuc } = await import('../src/de-xuat-tro-ly.js');
  const db = dungCsdl();
  db.exec("INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('t', 'T', '2026-01-01')");
  const bay = '2026-12-15T03:00:00.000Z';
  const tinId = db.prepare(`INSERT INTO tin_nhan (to_chuc_id, nguon, ma_goc, nguoi_gui, tieu_de, noi_dung, thoi_diem, tao_luc, ma_hoi_thoai, an)
    VALUES ('t', 'zalo', 'm1', 'Lan', null, 'Anh gửi giúp em danh sách học viên trước thứ Sáu', '2026-12-15T02:00:00.000Z', '2026-12-15T02:00:00.000Z', 'ca-nhan:2', 0) RETURNING id`).get().id;
  const { phong, tram, tuTram } = phongThu();
  let goiCf = 0;
  const env = { CSDL: d1(db), TRAM_NOI_BO: { phong: () => phong }, AI: { run: async () => { goiCf++; return { response: '{}' }; } } };
  const that = globalThis.fetch;
  globalThis.fetch = async (u) => { assert.match(String(u), /^https:\/\/api\.telegram\.org\//); return new Response('{"ok":true,"result":{}}'); };
  try {
    const cho = quetMotToChuc(env, 't', bay);
    for (let i = 0; i < 50 && !tram.nhan.some((x) => x.loai === 'ai_hoi'); i++) await new Promise((r) => setTimeout(r, 5));
    const h = tram.nhan.find((x) => x.loai === 'ai_hoi');
    assert.ok(h, 'lượt quét phải hỏi trạm');
    assert.equal(h.may, undefined, 'lượt quét đề xuất giữ trạm Claude, không đi Codex');
    assert.match(h.loi_nhac, /JSON/);
    await tuTram({ loai: 'ai_tra', rid: h.rid, ket_qua: `Đây là kết quả:\n${JSON.stringify({ de_xuat: [{ loai: 'tao_viec', tieu_de: 'Gửi danh sách học viên cho Lan', ly_do: 'Lan nhờ', tin_id: tinId, han_moi: '2026-12-19' }] })}` });
    const kq = await cho;
    assert.equal(kq.moi?.length, 1);
  } finally { globalThis.fetch = that; }
  assert.equal(goiCf, 0, 'trạm trả lời thì không gọi Workers AI');
  assert.equal(db.prepare("SELECT COUNT(*) n FROM de_xuat_tro_ly WHERE trang_thai = 'cho'").get().n, 1);
});

test('hỏi đáp truyền tram theo tổ chức; tachViec trong ai.js không tự bật trạm (viec.js mới bật, xem tach-viec-codex)', async () => {
  const { traLoiHoiDap } = await import('../src/hoi-dap.js');
  let o;
  const tim = async (env, tc, q) => ({ q, nhom: [{ ma: 'tin', ds: [{ id: 5, tieu_de: 'Lan', trich: 'Em gửi danh sách', nguon: 'zalo', luc: '2026-12-14T08:00:00Z' }] }], chua: [] });
  await traLoiHoiDap({}, 't', 'Chị Lan gửi danh sách học viên chưa?', { ngoai: null }, { goiAi: async (env, tuy) => { o = tuy; return 'Có [1].'; }, tim });
  assert.deepEqual(o.tram, { tc: 't', hen: 60000 });
  const nguon = (await import('node:fs')).readFileSync(new URL('../src/ai.js', import.meta.url), 'utf8');
  const tach = nguon.slice(nguon.indexOf('export async function tachViec'), nguon.indexOf('export async function tachViec') + 1500);
  assert.doesNotMatch(tach, /tram/);
});

test('chayAi có tram: trạm trả chuỗi rỗng thì vẫn quay về Workers AI', async () => {
  const { phong, tram, tuTram } = phongThu();
  const env = { TRAM_NOI_BO: { phong: () => phong }, AI: { run: async () => ({ response: 'cf' }) } };
  env.CSDL = { prepare: () => ({ bind: () => ({ first: async () => null, run: async () => ({}) }), first: async () => null }) };
  const cho = chayAi(env, { tram: { tc: 't', hen: 1000 } }, msgs, { maxTokens: 100, nhietDo: 0.2 });
  await new Promise((r) => setTimeout(r, 5));
  const h = tram.nhan.find((x) => x.loai === 'ai_hoi');
  await tuTram({ loai: 'ai_tra', rid: h.rid, ket_qua: '   ' });
  assert.equal(await cho, 'cf');
});
