// Tách việc hỏi AI bằng gói ChatGPT qua Codex trên trạm trước (thầy quyết 21/12/2026); trạm tắt, chưa có Codex,
// lỗi, trả chữ không có JSON thì quay về đường cũ (khóa API, Workers AI). Chạy: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PhongTram } from '../src/tram-claude.js';
import { chayAi } from '../src/ai.js';
import { chayCodexMotLan, chayCodexTietKiem, datLaiMoHinhCodex, laLoiMoHinh, thamSoCodex, xuLyAiHoi } from '../public/tram-claude.mjs';
import { d1, dungCsdl } from './csdl-thu.js';
import { tachViecChoToChuc } from '../src/viec.js';

function kho() {
  const m = new Map();
  return { get: async (k) => m.get(k), put: async (k, v) => { m.set(k, v); }, delete: async (k) => m.delete(k), list: async ({ prefix = '' } = {}) => new Map([...m].filter(([k]) => k.startsWith(prefix))) };
}

function phongThu({ codex = 'codex-cli 0.179.0' } = {}) {
  const tram = { gan: { vai_tro: 'tram', xac_thuc: true, codex }, nhan: [], send(s) { this.nhan.push(JSON.parse(s)); } };
  const phong = new PhongTram({ kho: kho(), cacKetNoi: (v) => (v === 'tram' ? [tram] : []), docGan: (w) => w.gan, ganVao: () => {}, bayGio: () => '2026-12-21T05:00:00.000Z' });
  return { phong, tram, tuTram: (tin) => phong.nhanTin(tram, JSON.stringify(tin)) };
}

const csdlGia = { prepare: () => ({ bind: () => ({ first: async () => null, run: async () => ({}) }), first: async () => null }) };
const msgs = [{ role: 'system', content: 'Tách việc.' }, { role: 'user', content: 'Tin 1' }];
const khuon = { type: 'object', properties: { viec: { type: 'array' } } };
const cho = async (tram) => { for (let i = 0; i < 100 && !tram.nhan.some((x) => x.loai === 'ai_hoi'); i++) await new Promise((r) => setTimeout(r, 5)); return tram.nhan.find((x) => x.loai === 'ai_hoi'); };

test('tham số codex exec: chỉ đọc, tắt lệnh máy và ứng dụng, không lưu phiên, lời nhắc từ stdin', () => {
  const a = thamSoCodex('/tmp/ra.txt');
  assert.equal(a[0], 'exec');
  assert.deepEqual(a.slice(a.indexOf('--sandbox'), a.indexOf('--sandbox') + 2), ['--sandbox', 'read-only']);
  for (const t of ['shell_tool', 'unified_exec', 'apps', 'plugins', 'browser_use', 'computer_use']) assert.ok(a.some((x, i) => x === t && a[i - 1] === '--disable'), `phải tắt ${t}`);
  for (const c of ['--ephemeral', '--skip-git-repo-check', '--ignore-user-config', '--no-subagents']) assert.ok(a.includes(c), c);
  assert.ok(!a.some((x) => /dangerously|full-access|workspace-write/.test(x)));
  assert.equal(a[a.indexOf('web_search="disabled"') - 1], '-c', 'phải tắt tìm web');
  assert.equal(a[a.indexOf('-o') + 1], '/tmp/ra.txt');
  assert.equal(a.at(-1), '-');
  assert.equal(a[a.indexOf('-m') + 1], 'gpt-6-luna', 'mặc định mô hình tiết kiệm');
  assert.equal(a[a.indexOf('model_reasoning_effort="low"') - 1], '-c', 'suy nghĩ ít');
  const b = thamSoCodex('/tmp/ra.txt', 'gpt-5.6-luna');
  assert.equal(b[b.indexOf('-m') + 1], 'gpt-5.6-luna');
  const c = thamSoCodex('/tmp/ra.txt', '');
  assert.ok(!c.includes('-m') && !c.includes('model_reasoning_effort="low"'), 'mô hình rỗng thì dùng mặc định của gói');
});

test('gói không có mô hình tiết kiệm: thử lại bằng mô hình mặc định một lần, nhớ cho các lượt sau', async () => {
  datLaiMoHinhCodex();
  assert.equal(laLoiMoHinh(new Error("Codex thoát mã 1: ERROR: The 'gpt-6-luna' model is not supported when using Codex with a ChatGPT account.")), true);
  assert.equal(laLoiMoHinh(new Error('Codex thoát mã 1: unknown model gpt-6-luna')), true);
  assert.equal(laLoiMoHinh(new Error('Codex thoát mã 1: Unsupported value: reasoning.effort low')), true);
  assert.equal(laLoiMoHinh(new Error('Codex thoát mã 1: ERROR: Your workspace is out of credits.')), false);
  const goi = [];
  const chayMot = async (_l, t) => {
    goi.push(t.moHinh);
    if (t.moHinh !== '') throw new Error("Codex thoát mã 1: The 'gpt-6-luna' model is not supported"); // undefined = mô hình tiết kiệm mặc định
    return '{"viec":[]}';
  };
  assert.equal(await chayCodexTietKiem('x', { cwd: '/tmp' }, chayMot), '{"viec":[]}');
  assert.equal(await chayCodexTietKiem('x', { cwd: '/tmp' }, chayMot), '{"viec":[]}');
  assert.deepEqual(goi, [undefined, '', ''], 'lượt sau đi thẳng mô hình mặc định');
  datLaiMoHinhCodex();
  // Lỗi khác (hết credits) thì không thử lại, để máy chủ tạm dừng.
  const goi2 = [];
  await assert.rejects(chayCodexTietKiem('x', { cwd: '/tmp' }, async (_l, t) => { goi2.push(t.moHinh); throw new Error('Codex thoát mã 1: out of credits'); }), /credits/);
  assert.equal(goi2.length, 1);
});

function sinhGia({ ma = 0, ghi = 'kết quả', loiRa = '' } = {}) {
  const goi = [];
  const sinh = (lenh, thamSo) => {
    const con = new EventEmitter();
    con.stdout = new EventEmitter();
    con.stderr = new EventEmitter();
    con.kill = () => {};
    let vao = '';
    con.stdin = { end: (s) => {
      vao = s;
      goi.push({ lenh, thamSo, vao });
      setImmediate(() => {
        if (ghi !== null) writeFileSync(thamSo[thamSo.indexOf('-o') + 1], ghi);
        if (loiRa) con.stderr.emit('data', loiRa);
        con.emit('close', ma);
      });
    } };
    return con;
  };
  return { sinh, goi };
}

test('chayCodexMotLan: đưa lời nhắc qua stdin, đọc câu trả lời cuối từ tệp -o', async () => {
  const cwd = mkdtempSync(join(tmpdir(), 'codex-'));
  const { sinh, goi } = sinhGia({ ghi: '{"viec":[]}' });
  assert.equal(await chayCodexMotLan('hỏi', { cwd, codex: '/x/codex', sinh }), '{"viec":[]}');
  assert.equal(goi[0].lenh, '/x/codex');
  assert.equal(goi[0].vao, 'hỏi');
});

test('chayCodexMotLan: thoát lỗi (chưa đăng nhập, hết hạn mức) thì báo lỗi kèm dòng cuối', async () => {
  const cwd = mkdtempSync(join(tmpdir(), 'codex-'));
  const { sinh } = sinhGia({ ma: 1, ghi: null, loiRa: 'Error: Not logged in' });
  await assert.rejects(() => chayCodexMotLan('hỏi', { cwd, sinh }), /Codex thoát mã 1: .*Not logged in/);
});

test('trạm: ai_hoi có may codex thì chạy Codex, không chạy Claude', async () => {
  const gui = [];
  let claude = 0;
  await xuLyAiHoi({ rid: 'r1', loi_nhac: 'hỏi', may: 'codex' }, { chay: async () => { claude++; return 'claude'; }, chayCodex: async (l) => `codex:${l}`, gui: (t) => gui.push(t), cwd: '/tmp/x' });
  assert.deepEqual(gui[0], { loai: 'ai_tra', rid: 'r1', ket_qua: 'codex:hỏi' });
  assert.equal(claude, 0);
});

test('phòng: trạm chưa có Codex thì trả lỗi ngay, không gửi gì', async () => {
  const { phong, tram } = phongThu({ codex: '' });
  const kq = await phong.xuLy('hoi-ai', { loi_nhac: 'x', may: 'codex' });
  assert.match(kq.loi, /chưa có Codex/);
  assert.equal(tram.nhan.length, 0);
});

test('phòng: may lạ thì vẫn gửi như Claude, không gắn codex', async () => {
  const { phong, tram, tuTram } = phongThu();
  const c = phong.xuLy('hoi-ai', { loi_nhac: 'x', may: 'gpt-la', hen: 1000 });
  const h = await cho(tram);
  assert.equal(h.may, undefined);
  await tuTram({ loai: 'ai_tra', rid: h.rid, ket_qua: 'ok' });
  assert.deepEqual(await c, { ket_qua: 'ok' });
});

test('chayAi tram codex: trạm trả JSON thì dùng, không gọi Workers AI', async () => {
  const { phong, tram, tuTram } = phongThu();
  let goiCf = 0;
  const env = { TRAM_NOI_BO: { phong: () => phong }, AI: { run: async () => { goiCf++; return { response: '{}' }; } }, CSDL: csdlGia };
  const c = chayAi(env, { tram: { tc: 't', hen: 1000, may: 'codex' } }, msgs, { maxTokens: 100, nhietDo: 0.1, khuon });
  const h = await cho(tram);
  assert.equal(h.may, 'codex');
  assert.match(h.loi_nhac, /JSON/);
  await tuTram({ loai: 'ai_tra', rid: h.rid, ket_qua: '{"viec":[{"tieu_de":"A"}]}' });
  assert.equal(await c, '{"viec":[{"tieu_de":"A"}]}');
  assert.equal(goiCf, 0);
});

test('chayAi tram codex: cần JSON mà trạm trả chữ không có JSON thì quay về Workers AI', async () => {
  const { phong, tram, tuTram } = phongThu();
  const env = { TRAM_NOI_BO: { phong: () => phong }, AI: { run: async () => ({ response: 'cf' }) }, CSDL: csdlGia };
  const c = chayAi(env, { tram: { tc: 't', hen: 1000, may: 'codex' } }, msgs, { maxTokens: 100, nhietDo: 0.1, khuon });
  const h = await cho(tram);
  await tuTram({ loai: 'ai_tra', rid: h.rid, ket_qua: 'Tôi không làm được việc này.' });
  assert.equal(await c, 'cf');
});

test('chayAi tram codex: có dấu { nhưng JSON hỏng hay cụt thì quay về Workers AI', async () => {
  const { phong, tram, tuTram } = phongThu();
  const env = { TRAM_NOI_BO: { phong: () => phong }, AI: { run: async () => ({ response: 'cf' }) }, CSDL: csdlGia };
  const c = chayAi(env, { tram: { tc: 't', hen: 1000, may: 'codex' } }, msgs, { maxTokens: 100, nhietDo: 0.1, khuon });
  const h = await cho(tram);
  await tuTram({ loai: 'ai_tra', rid: h.rid, ket_qua: '{"viec":[{"tieu_de":"A"}, }' });
  assert.equal(await c, 'cf');
});

test('chayCodexMotLan: hạn dừng Codex ngắn hơn 150 giây máy chủ chờ', async () => {
  const { HAN_CODEX_MS } = await import('../public/tram-claude.mjs');
  assert.ok(HAN_CODEX_MS < 150000);
  const cwd = mkdtempSync(join(tmpdir(), 'codex-'));
  let giet = 0;
  const sinh = () => {
    const con = new EventEmitter();
    con.stdout = new EventEmitter(); con.stderr = new EventEmitter();
    con.kill = () => { giet++; setImmediate(() => con.emit('close', null)); };
    con.stdin = { end: () => {} };
    return con;
  };
  await assert.rejects(() => chayCodexMotLan('x', { cwd, sinh, han: 20 }), /Codex thoát/);
  assert.equal(giet, 1);
});

test('chayAi tram codex: trạm báo lỗi (hết hạn mức gói) thì quay về Workers AI', async () => {
  const { phong, tram, tuTram } = phongThu();
  const env = { TRAM_NOI_BO: { phong: () => phong }, AI: { run: async () => ({ response: 'cf' }) }, CSDL: csdlGia };
  const c = chayAi(env, { tram: { tc: 't', hen: 1000, may: 'codex' } }, msgs, { maxTokens: 100, nhietDo: 0.1, khuon });
  const h = await cho(tram);
  await tuTram({ loai: 'ai_tra', rid: h.rid, loi: 'Codex thoát mã 1: usage limit' });
  assert.equal(await c, 'cf');
});

test('tách việc thật: lô tin hỏi trạm bằng Codex, việc từ Codex được lưu, không gọi Workers AI', async () => {
  const db = dungCsdl();
  db.exec("INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('tc1', 'T', '2026-01-01')");
  const bay = new Date().toISOString();
  db.prepare(`INSERT INTO tin_nhan (to_chuc_id, nguon, ma_goc, nguoi_gui, tieu_de, noi_dung, thoi_diem, tao_luc, ma_hoi_thoai, da_tach)
    VALUES ('tc1', 'zalo', 'm1', 'Lan', 'Lan', 'Anh gửi giúp em báo giá khóa MOS trước thứ Sáu nhé', ?, ?, 'ca-nhan:1', 0)`).run(bay, bay);
  const { phong, tram, tuTram } = phongThu();
  let goiCf = 0;
  const env = { CSDL: d1(db), TRAM_NOI_BO: { phong: () => phong }, AI: { run: async () => { goiCf++; return { response: '{"viec":[]}' }; } } };
  const c = tachViecChoToChuc(env, 'tc1');
  const h = await cho(tram);
  assert.ok(h, 'tách việc phải hỏi trạm');
  assert.equal(h.may, 'codex');
  await tuTram({ loai: 'ai_tra', rid: h.rid, ket_qua: JSON.stringify({ viec: [{ tieu_de: 'Gửi báo giá khóa MOS cho Lan', han_ngay: null, gio_hen: null, buoi: null, ghi_chu: null, tin_so: 1, uu_tien: null, nhom: 3, du_an: null, ly_do: 'Lan nhờ' }] }) });
  await c;
  assert.equal(goiCf, 0);
  assert.deepEqual(db.prepare("SELECT tieu_de FROM viec WHERE to_chuc_id = 'tc1'").all().map((r) => r.tieu_de), ['Gửi báo giá khóa MOS cho Lan']);
});

// Thầy quyết 21/12/2026: mọi tác vụ AI còn lại cũng hỏi Codex trước. Lượt quét đề xuất và hỏi đáp giữ trạm Claude.
test('tramCodex: có tổ chức thì ra đường Codex, không có thì không bật trạm', async () => {
  const { tramCodex } = await import('../src/ai.js');
  assert.deepEqual(tramCodex('tc1'), { tc: 'tc1', hen: 120000, may: 'codex' });
  assert.deepEqual(tramCodex('tc1', 60000), { tc: 'tc1', hen: 60000, may: 'codex' });
  assert.equal(tramCodex(''), undefined);
});

test('mọi chỗ đọc khóa AI để gọi AI đều gắn tramCodex (trừ đề xuất, hỏi đáp dùng trạm Claude)', async () => {
  const { readdirSync, readFileSync } = await import('node:fs');
  const goc = new URL('../src/', import.meta.url);
  const tep = [...readdirSync(goc).map((t) => t), ...readdirSync(new URL('api/', goc)).map((t) => `api/${t}`)].filter((t) => t.endsWith('.js'));
  const thieu = [];
  for (const t of tep) {
    if (['api/luong.js', 'de-xuat-tro-ly.js', 'tich-hop.js', 'ai.js'].includes(t)) continue;
    const s = readFileSync(new URL(t, goc), 'utf8');
    if (/docTichHop\(env,\s*[\w.]+,\s*'ai'\)/.test(s) && !/tramCodex\(/.test(s)) thieu.push(t);
  }
  assert.deepEqual(thieu, []);
});

test('phân luồng thư (luong-thu) hỏi Codex qua trạm, trạm trả lời thì không gọi Workers AI', async () => {
  const { hoiAi } = await import('../src/luong-thu.js');
  const { phong, tram, tuTram } = phongThu();
  let goiCf = 0;
  const env = { TRAM_NOI_BO: { phong: () => phong }, AI: { run: async () => { goiCf++; return { response: 'cf' }; } }, CSDL: csdlGia };
  const c = hoiAi(env, 'tc1')([{ role: 'user', content: 'Thư này thuộc luồng nào?' }]);
  const h = await cho(tram);
  assert.equal(h.may, 'codex');
  await tuTram({ loai: 'ai_tra', rid: h.rid, ket_qua: 'chung' });
  assert.equal(await c, 'chung');
  assert.equal(goiCf, 0);
});

test('trạm: Codex dừng theo hạn phòng chờ (trừ 5 giây), không quá 140 giây', async () => {
  const han = [];
  const tuy = { chay: async () => 'c', chayCodex: async (l, o) => { han.push(o.han); return '{}'; }, gui: () => {}, cwd: '/tmp/x' };
  await xuLyAiHoi({ rid: 'a', loi_nhac: 'x', may: 'codex', han: 45000 }, tuy);
  await xuLyAiHoi({ rid: 'b', loi_nhac: 'x', may: 'codex', han: 900000 }, tuy);
  await xuLyAiHoi({ rid: 'c', loi_nhac: 'x', may: 'codex' }, tuy);
  assert.deepEqual(han, [40000, 140000, 140000]);
});

test('trạm: lượt Claude cũng dừng theo hạn phòng chờ (trừ 5 giây), không quá 5 phút; không có hạn thì 5 phút như cũ', async () => {
  const han = [];
  const tuy = { chay: async (l, o) => { han.push(o.han); return 'c'; }, chayCodex: async () => '{}', gui: () => {}, cwd: '/tmp/x' };
  await xuLyAiHoi({ rid: 'a', loi_nhac: 'x', han: 150000 }, tuy);
  await xuLyAiHoi({ rid: 'b', loi_nhac: 'x', han: 900000 }, tuy);
  await xuLyAiHoi({ rid: 'c', loi_nhac: 'x' }, tuy);
  await xuLyAiHoi({ rid: 'd', loi_nhac: 'x', han: 2000 }, tuy);
  assert.deepEqual(han, [145000, 300000, 300000, 5000]);
});

test('phòng: gửi hạn chờ cho trạm cùng lượt hỏi', async () => {
  const { phong, tram, tuTram } = phongThu();
  const c = phong.xuLy('hoi-ai', { loi_nhac: 'x', may: 'codex', hen: 45000 });
  const h = await cho(tram);
  assert.equal(h.han, 45000);
  await tuTram({ loai: 'ai_tra', rid: h.rid, ket_qua: 'ok' });
  await c;
});

test('trạm: Codex có khe riêng 3 lượt, không chiếm khe Claude', async () => {
  const gui = [];
  let mo;
  const treo = new Promise((r) => { mo = r; });
  const tuy = { chay: async () => 'claude', chayCodex: async () => { await treo; return '{}'; }, gui: (t) => gui.push(t), cwd: '/tmp/x' };
  const dang = [1, 2, 3].map((i) => xuLyAiHoi({ rid: `k${i}`, loi_nhac: 'x', may: 'codex' }, tuy));
  await xuLyAiHoi({ rid: 'k4', loi_nhac: 'x', may: 'codex' }, tuy);
  assert.match(gui.find((t) => t.rid === 'k4').loi, /ba lượt Codex/);
  await xuLyAiHoi({ rid: 'cl', loi_nhac: 'x' }, tuy);
  assert.deepEqual(gui.find((t) => t.rid === 'cl'), { loai: 'ai_tra', rid: 'cl', ket_qua: 'claude' });
  mo(); await Promise.all(dang);
});

test('yêu cầu web đang chờ (soạn prompt, gợi ý tay, hiệu suất, dashboard) dùng hạn 45 giây', async () => {
  const { readFileSync } = await import('node:fs');
  for (const t of ['api/viec.js', 'hieu-suat.js', 'api/dashboard.js']) {
    const s = readFileSync(new URL(`../src/${t}`, import.meta.url), 'utf8');
    assert.ok(/tramCodex\(tc,\s*45000\)/.test(s), t);
  }
});
