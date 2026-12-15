// Giao việc cho Claude Code từ Telegram: ai giao được, trần lượt, dừng, nút trả lời, báo kết quả. Chạy: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { d1, dungCsdl } from './csdl-thu.js';
import { maHoa } from '../src/ma-hoa.js';
import { PhongTram } from '../src/tram-claude.js';
import { baoClaudeTelegram, chinhChu, dungTinClaude, khoiClaudeDem, phanTichNutClaude } from '../src/giao-claude.js';
import { biMatWebhook, nhanWebhook } from '../src/telegram.js';

const KHOA = randomBytes(32).toString('base64');
function kho() {
  const du = new Map();
  return {
    get: async (k) => (du.has(k) ? structuredClone(du.get(k)) : undefined),
    put: async (k, v) => { du.set(k, structuredClone(v)); },
    delete: async (k) => du.delete(k),
    list: async ({ prefix = '', reverse = false, limit } = {}) => {
      let ds = [...du.keys()].filter((k) => k.startsWith(prefix)).sort();
      if (reverse) ds.reverse();
      if (limit) ds = ds.slice(0, limit);
      return new Map(ds.map((k) => [k, structuredClone(du.get(k))]));
    },
  };
}

async function moi({ coTram = true } = {}) {
  const db = dungCsdl();
  db.exec("INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('t', 'T', '2026-01-01')");
  const env = { CSDL: d1(db), KHOA_MA_HOA: KHOA, PUBLIC_ORIGIN: 'https://plan.vi-du.vn' };
  const dat = db.prepare('INSERT INTO cai_dat (to_chuc_id, khoa, gia_tri) VALUES (?, ?, ?)');
  dat.run('', 'telegram_bot', await maHoa({ token: '123456:abc', ten: 'bot' }, KHOA));
  dat.run('t', 'telegram_chat_id', '99');
  const tram = { gan: { vai_tro: 'tram', xac_thuc: true }, nhan: [], send(s) { this.nhan.push(JSON.parse(s)); } };
  const o = { gio: '2026-12-13T15:00:00.000Z', bao: [] };
  const phong = new PhongTram({ kho: kho(), cacKetNoi: (v) => (v === 'tram' && coTram ? [tram] : []), docGan: (w) => w.gan, ganVao: () => {}, bayGio: () => o.gio, baoNguoi: (tb) => { o.bao.push(tb); } });
  env.TRAM_NOI_BO = { phong: () => phong };
  const gui = [];
  const nhan = async (cap) => {
    const that = globalThis.fetch;
    const cho = [];
    globalThis.fetch = async (u, x) => { gui.push({ u: String(u).split('/').pop(), b: JSON.parse(x.body) }); return new Response(JSON.stringify({ ok: true, result: {} })); };
    try {
      await nhanWebhook(new Request('https://x/nhan/telegram', { method: 'POST', headers: { 'x-telegram-bot-api-secret-token': await biMatWebhook('123456:abc') }, body: JSON.stringify(cap) }), env, { waitUntil: (p) => cho.push(p) });
      for (let i = 0; i < cho.length; i++) await cho[i];
    } finally { globalThis.fetch = that; }
    return gui.at(-1);
  };
  let ma = 0;
  const go = (text, them = {}) => nhan({ message: { message_id: ++ma, text, chat: { id: 99, type: 'private' }, from: { id: 99 }, ...them } });
  const bam = (data, them = {}) => nhan({ callback_query: { id: '1', data, from: { id: 99 }, message: { message_id: 1, text: 'Tin', chat: { id: 99, type: 'private' } }, ...them } });
  const luot = () => tram.nhan.filter((x) => x.loai === 'luot');
  const tuTram = (tin) => phong.nhanTin(tram, JSON.stringify(tin));
  return { db, env, phong, tram, o, gui, go, bam, luot, tuTram };
}

test('/lam chuyển đúng yêu cầu tới trạm, mỗi tin một lần, /tiep nối phiên cũ', async () => {
  const s = await moi();
  const tra = await s.go('/lam rà chính tả README\ndòng hai');
  assert.match(tra.b.text, /Đã giao cho Claude: rà chính tả[\s\S]*1\/20/);
  assert.deepEqual(s.luot().map((l) => [l.noi_dung, l.che_do]), [['rà chính tả README\ndòng hai', 'acceptEdits']]);
  await s.go('/lam rà chính tả README', { message_id: 1 }); // Telegram gửi lại cùng một tin
  assert.equal(s.luot().length, 1);
  const { phien, luot } = s.luot()[0];
  assert.match((await s.go('/tiep ngắn lại')).b.text, /đang làm lượt trước/);
  await s.tuTram({ loai: 'su_kien', phien, luot, ds: [{ loai: 'chu', noi_dung: 'Đã sửa 3 lỗi.' }] });
  await s.tuTram({ loai: 'xong', phien, luot, thanh_cong: true, claude_session: 'cs1' });
  assert.equal(s.o.bao.at(-1).su_kien.ket_qua, 'Đã sửa 3 lỗi.');
  await s.go('/tiep ngắn lại');
  assert.deepEqual([s.luot()[1].phien, s.luot()[1].claude_session], [phien, 'cs1']);
});

test('chỉ người đã nối bot, gõ tay trong trò chuyện riêng, mới giao được', async () => {
  const s = await moi();
  for (const them of [{ from: { id: 5 } }, { from: undefined }, { chat: { id: 99, type: 'group' } }, { forward_origin: { type: 'user' } }, { forward_date: 1 }, { via_bot: { id: 3 } }]) {
    await s.go('/lam xóa hết', them);
    assert.match(s.gui.at(-1).b.text, /chỉ nhận lệnh do chính người/, JSON.stringify(them));
  }
  await s.go('/lam xóa hết', { chat: { id: 5, type: 'private' }, from: { id: 5 } });
  assert.match(s.gui.at(-1).b.text, /chưa nối với Sonicplan/);
  assert.equal(s.luot().length, 0);
  assert.equal(chinhChu({ from: { id: 99 }, chat: { id: 99, type: 'private' } }), true);
});

test('không đường nào khác trong mã giao được việc cho Claude', () => {
  const tep = [...readdirSync('src').map((t) => `src/${t}`), ...readdirSync('src/api').map((t) => `src/api/${t}`), ...readdirSync('may-chu').map((t) => `may-chu/${t}`)].filter((t) => t.endsWith('.js'));
  const co = (re) => tep.filter((t) => re.test(readFileSync(t, 'utf8'))).sort();
  assert.deepEqual(co(/'giao', \{/), ['src/giao-claude.js']);
  assert.deepEqual(co(/lenhClaude\(env/), ['src/giao-claude.js', 'src/telegram.js']);
  assert.deepEqual(co(/from '\.{1,2}\/(src\/)?giao-claude\.js'/), ['may-chu/chay.js', 'src/ban-tin.js', 'src/telegram.js']);
  assert.equal(readFileSync('src/telegram.js', 'utf8').match(/lenhClaude\(env/g).length, 1);
});

test('trần lượt mỗi ngày, trần phiên cùng lúc, khóa bằng /tran 0; hai lệnh cùng lúc không lọt', async () => {
  const s = await moi();
  await s.go('/tran 2');
  const kq = await Promise.all([1, 2, 3].map((i) => s.phong.xuLy('giao', { noi_dung: `việc ${i}`, ma_tin: `m${i}` })));
  assert.deepEqual(kq.map((k) => Boolean(k.loi)), [false, false, true]);
  s.o.gio = '2026-12-13T17:30:00.000Z'; // sang ngày 14/12 giờ Việt Nam
  assert.equal((await s.phong.xuLy('giao', { noi_dung: 'việc 4' })).da_dung, 1);
  assert.match((await s.phong.xuLy('giao', { noi_dung: 'việc 5' })).loi, /3 phiên chạy cùng lúc/);
  await s.go('/tran 0');
  assert.match((await s.phong.xuLy('giao', { noi_dung: 'x' })).loi, /đang khóa/);
  assert.match((await s.phong.xuLy('dat-tran', { tran: '999' })).loi, /0 đến 100/);
});

test('/dung dừng mọi phiên; trạm tắt thì hủy ngay lượt đang chờ', async () => {
  const s = await moi();
  await s.go('/lam a'); await s.go('/lam b');
  assert.match((await s.go('/dung')).b.text, /2 phiên/);
  assert.equal(s.tram.nhan.filter((x) => x.loai === 'dung').length, 2);
  const t = await moi({ coTram: false });
  assert.match((await t.go('/lam c')).b.text, /Trạm Claude đang tắt/);
  await t.go('/dung');
  // /phien lọc 24 giờ theo giờ thật (Date.now) còn phòng giả dừng ở 13/12: ghim giờ thật về cùng lúc để kiểm thử không hỏng theo ngày chạy.
  const that = Date.now;
  Date.now = () => Date.parse('2026-12-13T15:00:00.000Z');
  try { assert.match((await t.go('/phien')).b.text, /c: đã dừng/); } finally { Date.now = that; }
});

test('xin phép và câu hỏi: bấm nút trả lời được, người khác bấm thì không, bấm lại sau khi xong thì hết hạn', async () => {
  const s = await moi();
  await s.go('/lam a');
  const { phien, luot } = s.luot()[0];
  await s.tuTram({ loai: 'su_kien', phien, luot, ds: [{ loai: 'xin_phep', id: 'x-1', ten: 'Bash', mo_ta: 'Chạy lệnh', chi_tiet: 'npm test' }] });
  const t = dungTinClaude(s.o.bao.at(-1), 'https://p.vn');
  assert.match(t.chu, /npm test/);
  const duyet = t.nut[0][0].callback_data;
  assert.ok(phanTichNutClaude(duyet) && Buffer.byteLength(duyet) <= 64);
  const traLoi = () => s.tram.nhan.filter((x) => x.loai === 'tra_loi');
  await s.bam(duyet, { from: { id: 5 } });
  await s.bam(duyet.replace(/y$/, '0'));
  assert.equal(traLoi().length, 0);
  await s.bam(duyet);
  assert.deepEqual([traLoi()[0].id, traLoi()[0].cho_phep], ['x-1', true]);
  await s.tuTram({ loai: 'su_kien', phien, luot, ds: [{ loai: 'da_tra_loi', id: 'x-1' }, { loai: 'hoi', id: 'h-1', cau_hoi: [{ question: 'Chọn màu?', options: [{ label: 'Xanh' }, { label: 'Đỏ' }] }] }] });
  await s.bam(duyet);
  assert.equal(traLoi().length, 1);
  await s.bam(dungTinClaude(s.o.bao.at(-1)).nut[1][0].callback_data);
  assert.deepEqual(traLoi()[1].tra_loi, { 'Chọn màu?': 'Đỏ' });
});

test('lời xin phép quá dài thì không có nút Cho phép; nhiều câu hỏi thì trả lời trên web', () => {
  const tb = (su_kien) => ({ tieu_de: 'T', phien: 'abcdefghijkl', duong_dan: '#claude/a', nguon: 'telegram', su_kien: { seq: 1, ...su_kien } });
  const nut = (t) => t.nut.flat().map((n) => n.text);
  const dai = dungTinClaude(tb({ loai: 'xin_phep', chi_tiet: 'a'.repeat(3000) }), 'https://p.vn');
  assert.deepEqual(nut(dai), ['Không', 'Mở trang Claude']);
  assert.ok(dai.chu.length <= 3900);
  assert.ok(!nut(dungTinClaude(tb({ loai: 'xin_phep', chi_tiet: '' }))).includes('Cho phép'));
  const q = { question: 'Q', options: [{ label: 'A' }] };
  assert.deepEqual(nut(dungTinClaude(tb({ loai: 'hoi', cau_hoi: [q, q] }))), ['Bỏ qua, để Claude tự quyết']);
});

test('phiên mở trên web không báo Telegram; bản tin sáng chỉ kể phiên từ 18h hôm trước', async () => {
  const s = await moi();
  assert.equal(await baoClaudeTelegram(s.env, 't', { nguon: 'web', su_kien: {} }), false);
  s.o.gio = '2026-12-13T09:00:00.000Z'; // 16h
  await s.go('/lam việc chiều');
  await s.tuTram({ loai: 'xong', phien: s.luot()[0].phien, luot: s.luot()[0].luot, thanh_cong: true });
  assert.equal(await khoiClaudeDem(s.env, 't', '2026-12-14T01:00:00.000Z'), '');
  s.o.gio = '2026-12-13T15:00:00.000Z'; // 22h
  await s.go('/lam việc đêm');
  await s.tuTram({ loai: 'xong', phien: s.luot()[1].phien, luot: s.luot()[1].luot, thanh_cong: false, loi: 'Chưa đăng nhập' });
  assert.equal(await khoiClaudeDem(s.env, 't', '2026-12-14T01:00:00.000Z'), 'Claude đã làm đêm qua:\n- việc đêm: lỗi (Chưa đăng nhập)');
  assert.equal(await khoiClaudeDem({}, 't', '2026-12-14T01:00:00.000Z'), '');
});

const xin = (id, lenh) => ({ loai: 'xin_phep', id, ten: 'Bash', mo_ta: 'Chạy lệnh', chi_tiet: lenh });
const traLoi = (s) => s.tram.nhan.filter((x) => x.loai === 'tra_loi').map((x) => [x.id, x.cho_phep]);

test('nhiều tin tới sát nhau: mỗi nút chỉ duyệt đúng lệnh của nó, xong thì không kẹt phiên', async () => {
  const s = await moi();
  await s.go('/lam a');
  const { phien, luot } = s.luot()[0];
  const sk = (ds) => s.tuTram({ loai: 'su_kien', phien, luot, ds });
  await Promise.all([sk([xin('A', 'npm test')]), sk([xin('B', 'xoa het')]), sk([{ loai: 'cong_cu', ten: 'Read' }])]);
  const [a, b] = s.o.bao.map((x) => dungTinClaude(x).nut[0][0].callback_data);
  assert.notEqual(a, b);
  await s.bam(a);
  await s.bam(a.replace(/y$/, 'n')); // đổi ý sau khi đã cho phép: báo hết hạn, không gửi câu trả lời thứ hai
  assert.deepEqual(traLoi(s), [['A', true]]);
  await Promise.all([sk([{ loai: 'chu', noi_dung: '1' }]), sk([{ loai: 'chu', noi_dung: '2' }]), s.tuTram({ loai: 'xong', phien, luot, thanh_cong: true })]);
  assert.equal((await s.phong.docPhien(phien)).dang_chay, null);
  await s.go('/tiep b');
  await s.bam(b); // nút của lượt cũ không duyệt cho lượt mới
  assert.equal(traLoi(s).length, 1);
});

test('/dung khi trạm rớt mạng: nối lại thì trạm được bảo dừng, tin của lượt cũ không đóng lượt mới', async () => {
  const s = await moi();
  const { khoa } = await s.phong.xuLy('tao-khoa');
  await s.go('/lam a');
  const { phien, luot } = s.luot()[0];
  const ketNoi = s.phong.mt.cacKetNoi;
  s.phong.mt.cacKetNoi = () => [];
  await s.go('/dung');
  await s.go('/tiep b');
  const tram2 = { gan: { vai_tro: 'tram' }, nhan: [], send(x) { this.nhan.push(JSON.parse(x)); }, close() {} };
  s.phong.mt.ganVao = (w, g) => { w.gan = g; };
  s.phong.mt.cacKetNoi = (v) => (v === 'tram' ? [tram2] : []);
  const gui = (tin) => s.phong.nhanTin(tram2, JSON.stringify(tin));
  await gui({ loai: 'chao', khoa, dang_lam: [luot] });
  assert.deepEqual(tram2.nhan.filter((x) => x.loai === 'dung'), [{ loai: 'dung', phien, luot }]);
  const moiLuot = tram2.nhan.find((x) => x.loai === 'luot').luot;
  await gui({ loai: 'xong', phien, luot, da_dung: true });
  assert.equal((await s.phong.docPhien(phien)).dang_chay, moiLuot);
  s.phong.mt.cacKetNoi = ketNoi;
});

test('trình duyệt không tự gắn được nguồn Telegram; thành viên không thấy mã nối Telegram', async () => {
  const s = await moi();
  const nguoi = { gan: { vai_tro: 'nguoi' }, send() {} };
  await s.phong.nhanTin(nguoi, JSON.stringify({ loai: 'gui', noi_dung: 'x', nguon: 'telegram' }));
  assert.equal((await s.phong.docPhien(s.luot()[0].phien)).nguon, undefined);
  const { xuLyKetNoi } = await import('../src/api/ket-noi.js');
  const xem = async (vai) => (await (await xuLyKetNoi(new Request('https://x/api/ket-noi'), s.env, { email: 'a@b.vn', to_chuc: { id: 't', vai_tro: vai } }, new URL('https://x/api/ket-noi'))).json()).telegram.duong_dan;
  assert.match(await xem('chu'), /start=/);
  assert.equal(await xem('thanh_vien'), null);
});

test('có khóa hay mật khẩu thì không gửi nội dung qua Telegram; nút web bị từ chối thì gửi lại không kèm nút đó', async () => {
  const s = await moi();
  const tb = { tieu_de: 'T', phien: 'abcdefghijkl', duong_dan: '#claude/a', nguon: 'telegram', su_kien: { seq: 1, ...xin('A', 'mật khẩu là 12345') } };
  const t = dungTinClaude(tb);
  assert.doesNotMatch(t.chu, /12345/);
  assert.deepEqual(t.nut.flat().map((n) => n.text), ['Không']);
  const that = globalThis.fetch;
  const gui = [];
  globalThis.fetch = async (u, x) => { const b = JSON.parse(x.body); gui.push(b); return b.reply_markup.inline_keyboard.flat().some((n) => n.url) ? new Response(JSON.stringify({ ok: false, description: 'BUTTON_URL_INVALID' }), { status: 400 }) : new Response(JSON.stringify({ ok: true, result: {} })); };
  try { assert.equal(await baoClaudeTelegram(s.env, 't', { ...tb, su_kien: { seq: 1, ...xin('A', 'npm test') } }), true); } finally { globalThis.fetch = that; }
  assert.deepEqual(gui.at(-1).reply_markup.inline_keyboard.flat().map((n) => n.text), ['Cho phép', 'Không']);
});

test('kết nối chết ngầm: nối lại thì nhắc lại lệnh dừng và câu trả lời; dòng bộ nhớ sau khi xong vẫn lưu; giữ mã hội thoại', async () => {
  const s = await moi();
  const { khoa } = await s.phong.xuLy('tao-khoa');
  await s.go('/lam a');
  const { phien, luot } = s.luot()[0];
  await s.tuTram({ loai: 'su_kien', phien, luot, ds: [xin('A', 'npm test')] });
  await s.bam(dungTinClaude(s.o.bao.at(-1)).nut[0][0].callback_data);
  await s.go('/dung'); // cả hai tin rơi vào kết nối đã chết
  const noiLai = async (dangLam) => {
    const w = { gan: { vai_tro: 'tram' }, nhan: [], send(x) { this.nhan.push(JSON.parse(x)); }, close() {} };
    s.phong.mt.ganVao = (k, g) => { k.gan = g; };
    s.phong.mt.cacKetNoi = (v) => (v === 'tram' ? [w] : []);
    await s.phong.nhanTin(w, JSON.stringify({ loai: 'chao', khoa, dang_lam: dangLam }));
    return { w, loai: w.nhan.map((x) => x.loai), gui: (tin) => s.phong.nhanTin(w, JSON.stringify({ phien, luot, ...tin })) };
  };
  const a = await noiLai([luot]);
  assert.deepEqual(a.loai, ['da_nhan', 'dung', 'tra_loi']);
  await a.gui({ loai: 'su_kien', ds: [{ loai: 'da_tra_loi', id: 'A' }] });
  await a.gui({ loai: 'xong', da_dung: true });
  await a.gui({ loai: 'xong', claude_session: 'cs' }); // tin muộn của lượt đã đóng
  assert.equal((await s.phong.docPhien(phien)).claude_session, 'cs');
  await a.gui({ loai: 'su_kien', ds: [{ loai: 'bo_nho', noi_dung: 'Đã ghi 1 ý' }] });
  assert.equal((await s.phong.lichSu(phien)).at(-1).noi_dung, 'Đã ghi 1 ý');
  assert.equal(a.w.nhan.filter((x) => x.loai === 'dung').length, 1);
  assert.deepEqual((await noiLai([])).loai, ['da_nhan']);
});
