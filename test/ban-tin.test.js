// Kiểm thử bản tin theo giờ, gợi ý việc và lời nhắc tách việc có danh sách "đã có sẵn".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { docGoiY, loiNhacTachViec } from '../src/ai.js';
import { banTinNgay, baoCaoTuan, dungBanTin, gioDayDuVN } from '../src/ban-tin.js';
import { maHoa } from '../src/ma-hoa.js';
import { CAC_TAC_VU } from '../src/tac-vu.js';
import { tongHopChoToChuc } from '../src/tong-hop.js';
import { d1, dungCsdl } from './csdl-thu.js';

const viec = [
  { tieu_de: 'Nộp báo cáo', han_ngay: '2026-10-09', gio_hen: null },
  { tieu_de: 'Gọi đối tác', han_ngay: '2026-10-11', gio_hen: '14:00' },
  { tieu_de: 'Duyệt kế hoạch', han_ngay: '2026-10-13', gio_hen: null },
  { tieu_de: 'Việc xa', han_ngay: '2026-10-20', gio_hen: null },
];

test('bản tin sáng gồm quá hạn, hôm nay, 3 ngày tới', () => {
  const t = dungBanTin(viec, '2026-10-11', true);
  assert.match(t, /^Bản tin sáng 11\/10/);
  assert.match(t, /\n\nQuá hạn: 1 việc, nêu ở tin riêng\.\n\n/);
  assert.doesNotMatch(t, /Nộp báo cáo/, 'việc trễ nêu tên ở tin riêng có nút');
  assert.match(t, /Hạn hôm nay \(1\):\n- Gọi đối tác \(hạn 11\/10 14:00\)/);
  assert.match(t, /Đến hạn trong 3 ngày tới \(1\):\n- Duyệt kế hoạch/);
  assert.doesNotMatch(t, /Việc xa/);
});

test('nhắc 17h bỏ khối 3 ngày tới; không có gì thì không gửi', () => {
  const t = dungBanTin(viec, '2026-10-11', false);
  assert.match(t, /^Việc còn mở cuối ngày/);
  assert.doesNotMatch(t, /3 ngày tới/);
  assert.equal(dungBanTin([{ tieu_de: 'x', han_ngay: '2026-12-01' }], '2026-10-11', true), '');
  assert.equal(dungBanTin([], '2026-10-11', false), '');
});

test('quá hạn chỉ ghi số việc: sáng thì trỏ tới tin có nút, chiều thì hẹn sáng mai; không có việc trễ thì không có dòng này', () => {
  const tre = (n) => Array.from({ length: n }, (_, i) => ({ tieu_de: `Việc ${i + 1}`, han_ngay: '2026-10-01', gio_hen: null }));
  const nay = { tieu_de: 'Gọi đối tác', han_ngay: '2026-10-11', gio_hen: null };
  assert.match(dungBanTin([...tre(8), nay], '2026-10-11', true), /\nQuá hạn: 8 việc, nêu 5 việc ở tin riêng\.\n/);
  assert.match(dungBanTin([...tre(5), nay], '2026-10-11', true), /\nQuá hạn: 5 việc, nêu ở tin riêng\.\n/);
  assert.match(dungBanTin([...tre(8), nay], '2026-10-11', false), /\nQuá hạn: 8 việc, sáng mai nêu tiếp\.$/);
  for (const sang of [true, false]) assert.doesNotMatch(dungBanTin([nay], '2026-10-11', sang), /Quá hạn/);
});

// Bản tin chạy thật trên cơ sở dữ liệu thử; AI và Telegram là bản giả. Trả { tin: chữ đã gửi Telegram, ai: chữ đã đưa AI lập kế hoạch ngày }.
async function guiThu(luc, ds, chay = banTinNgay) {
  const db = dungCsdl();
  const khoa = Buffer.alloc(32, 7).toString('base64');
  db.exec("INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('t', 'T', '2026-01-01')");
  const dat = db.prepare('INSERT INTO cai_dat (to_chuc_id, khoa, gia_tri) VALUES (?, ?, ?)');
  dat.run('', 'telegram_bot', await maHoa({ token: '123456:abc', ten: 'bot' }, khoa));
  dat.run('t', 'telegram_chat_id', '99');
  ds.forEach((v, i) => {
    const cot = { id: i + 1, to_chuc_id: 't', tieu_de: v.ten, trang_thai: 'mo', han_ngay: v.han ?? null, gio_hen: v.gio ?? null, buoi: v.buoi ?? null, nguon: 'zalo', sao: v.sao ? 1 : 0, tin_nhan_id: v.goc ? i + 1 : null, tao_luc: v.tao || '2026-12-01T00:00:00.000Z', cap_nhat_luc: 'x', ...v.cot };
    db.prepare(`INSERT INTO viec (${Object.keys(cot)}) VALUES (${Object.keys(cot).map(() => '?')})`).run(...Object.values(cot));
    if (v.goc) db.prepare(`INSERT INTO tin_nhan (id, to_chuc_id, nguon, ma_goc, noi_dung, thoi_diem, tao_luc) VALUES (?, ?, 'zalo', ?, ?, 'x', 'x')`).run(i + 1, v.goc_tc || 't', `g${i}`, v.goc);
    for (const [loai, luc, o = {}] of v.su_kien || []) {
      if (o.tin) db.prepare(`INSERT INTO tin_nhan (id, to_chuc_id, nguon, ma_goc, noi_dung, thoi_diem, tao_luc) VALUES (?, ?, 'zalo', ?, ?, 'x', 'x')`).run(100 + i, o.tc || 't', `s${i}`, o.tin);
      db.prepare(`INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, luc, ly_do, noi_dung, tin_nhan_id) VALUES ('t', ?, ?, ?, ?, ?, ?)`).run(i + 1, loai, luc, o.ly_do ?? null, o.nd ?? null, o.tin ? 100 + i : null);
    }
  });
  const tin = [];
  const ai = [];
  const env = { CSDL: d1(db), KHOA_MA_HOA: khoa, AI: { run: async (_m, o) => { ai.push(o.messages.at(-1).content); return { response: '- Làm việc này trước' }; } } };
  const that = globalThis.fetch;
  globalThis.fetch = async (u, o) => { tin.push(JSON.parse(o.body).text || ''); return new Response('{"ok":true,"result":{}}'); };
  try { await chay(env, luc); } finally { globalThis.fetch = that; }
  return { tin: tin.join('\n===\n'), ai: ai.join('\n===\n') };
}
const H17 = '2026-12-14T10:00:00.000Z';
const H8 = '2026-12-14T01:00:00.000Z';

test('17h: cuộc hẹn đã qua không hiện nữa; việc phải làm cùng giờ, cuộc hẹn tối và hạn chót vẫn hiện', async () => {
  const { tin } = await guiThu(H17, [
    { ten: 'Họp giao ban', han: '2026-12-14', gio: '09:00' },
    { ten: 'Dự lễ khai giảng', han: '2026-12-14', buoi: 'sang' },
    { ten: 'Nộp báo cáo quý', han: '2026-12-14', gio: '09:00' },
    { ten: 'Gặp anh Bình', han: '2026-12-14', gio: '19:00' },
    { ten: 'Gặp cô Hoa', han: '2026-12-14', gio: '15:00', goc: 'Anh gặp cô Hoa trước 15h nhé' },
    { ten: 'Có mặt ở hội trường', han: '2026-12-14', gio: '15:00', goc: 'Mọi người có mặt trước 15h nhé' },
    { ten: 'Gặp bác Tư', han: '2026-12-14', buoi: 'sang', goc: 'Anh gặp bác Tư trước trưa nay nhé' },
    { ten: 'Họp nhóm mở lại', han: '2026-12-14', gio: '08:00', su_kien: [['mo_lai', '2026-12-14T05:00:00.000Z']] },
  ]);
  assert.doesNotMatch(tin, /Họp giao ban|Dự lễ|Có mặt/);
  for (const ten of ['Nộp báo cáo quý', 'Gặp anh Bình', 'Gặp cô Hoa', 'Gặp bác Tư', 'Họp nhóm mở lại']) assert.match(tin, new RegExp(ten));
  assert.match(tin, /Hạn hôm nay \(5\)/);
  assert.equal((await guiThu(H17, [{ ten: 'Họp giao ban', han: '2026-12-14', gio: '09:00' }])).tin, '', 'chỉ còn cuộc hẹn đã qua thì không gửi tin');
});

test('17h: đọc đủ cột từ cơ sở dữ liệu, nên không giấu việc con, việc giao còn hẹn hỏi, việc máy đọc nhầm ngày, việc mở lại lần hai', async () => {
  const hen = (ten, o) => ({ ten, han: '2026-12-14', gio: '09:00', ...o });
  const con = [
    hen('Họp với nhà thầu', { cot: { viec_cha_id: 99 } }),
    hen('Gặp đối tác', { cot: { giao_cho: 'Lan', hoi_lai_ngay: '2026-12-16' } }),
    hen('Họp nhóm C', { cot: { giao_cho: 'Lan', hoi_lai_ngay: '2026-12-14', hoi_lai_nhac: '2026-12-14' } }),
    hen('Họp khoa', { tao: '2026-12-14T07:00:00.000Z' }),
    hen('Họp nhóm B', { su_kien: [['mo_lai', '2026-12-14T05:00:00.000Z'], ['mo_lai', '2026-12-13T05:00:00.000Z']] }),
  ];
  const het = [
    hen('Bảo vệ luận văn', { cot: { nguon: 'lich' } }),
    hen('Họp nhóm A', { su_kien: [['sua_ten', '2026-12-14T05:00:00.000Z']] }),
    hen('Họp hết chờ', { cot: { giao_cho: 'Lan', hoi_lai_ngay: '2026-12-12', hoi_lai_nhac: '2026-12-13' } }),
  ];
  const { tin } = await guiThu(H17, [...con, ...het]);
  const neu = [...tin.matchAll(/^- (.+) \(hạn/gm)].map((m) => m[1]).sort();
  assert.deepEqual(neu, con.map((v) => v.ten).sort());
});

test('8h: việc hôm nay và việc 3 ngày tới nêu đủ; việc gắn sao trễ nhất vẫn đứng đầu Quá hạn; AI thấy mức ưu tiên và việc chưa có hạn', async () => {
  const bay = (ten, o) => Array.from({ length: 7 }, (_, i) => ({ ten: `${ten} ${i + 1}`, ...o }));
  const { tin, ai } = await guiThu(H8, [
    ...bay('Việc hôm nay', { han: '2026-12-14', cot: { uu_tien: 'cao' } }), ...bay('Việc sắp tới', { han: '2026-12-16' }), ...bay('Việc trễ', { han: '2026-12-10' }),
    { ten: 'Việc gắn sao', han: '2026-12-01', sao: 1 }, { ten: 'Việc chưa có hạn' },
  ]);
  assert.equal(tin.match(/^- Việc hôm nay \d/gm).length, 7);
  assert.equal(tin.match(/^- Việc sắp tới \d/gm).length, 7);
  assert.match(tin, /Quá hạn: 8 việc/);
  assert.match(tin, /\n1\. Việc gắn sao /);
  assert.match(ai, /Việc hôm nay 1 \| hạn 2026-12-14 \| ưu tiên cao/);
  assert.match(ai, /Việc chưa có hạn/);
});

test('cuộc hẹn cũ mà người dùng tự kéo sang hôm nay sau giờ hẹn thì vẫn nêu; sửa lại cho đúng ngày giờ thật, hay lần dọn dữ liệu, thì không', async () => {
  const sua = (nd, luc = '2026-12-14T07:00:00.000Z', o = {}) => [['sua_han', luc, { nd, ...o }]];
  const { tin } = await guiThu(H17, [
    { ten: 'Họp nhóm A', han: '2026-12-14', gio: '09:00', su_kien: sua('2026-12-12 -> 2026-12-14') },
    { ten: 'Họp nhóm B', han: '2026-12-14', gio: '09:00', su_kien: sua('2026-12-10 -> 2026-12-14', '2026-12-12T07:00:00.000Z') },
    { ten: 'Họp nhóm C', han: '2026-12-14', gio: '09:00', su_kien: sua('2026-12-12 -> 2026-12-14', undefined, { ly_do: '[Sửa dữ liệu] Trả hạn thật' }) },
    { ten: 'Họp nhóm D', han: '2026-12-14', gio: '09:00', su_kien: sua('2026-12-16 -> 2026-12-14') },
    { ten: 'Họp nhóm E', han: '2026-12-14', gio: '09:00', su_kien: sua('giờ trống -> 09:00') },
    { ten: 'Họp nhóm G', han: '2026-12-14', gio: '09:00', su_kien: sua('trống -> 2026-12-14') },
    { ten: 'Họp nhóm H', han: '2026-12-14', gio: '09:00', su_kien: [['mo_lai', '2026-12-14T07:00:00.000Z', { ly_do: '[Sửa dữ liệu] Mở lại' }]] },
  ]);
  assert.deepEqual([...tin.matchAll(/Họp nhóm ./g)].map((m) => m[0]).sort(), ['Họp nhóm A', 'Họp nhóm H'], 'mở lại thì luôn là còn việc, kể cả khi Claude mở theo lệnh');
});

test('tin sau đổi giờ hẹn thành hạn chót thì tính theo tin sau; tin của tổ chức khác không được đọc', async () => {
  const doi = (tin, o = {}, luc = '2026-12-13T07:00:00.000Z') => [['doi_han', luc, { nd: 'Tin mới đổi hạn: 2026-12-14 15:00', tin, ...o }]];
  const { tin } = await guiThu(H17, [
    { ten: 'Gặp cô Hoa', han: '2026-12-14', gio: '15:00', goc: 'Mai 10h anh gặp cô Hoa nhé', su_kien: doi('Anh gặp cô Hoa trước 15h nhé') },
    { ten: 'Gặp anh Bình', han: '2026-12-14', gio: '15:00', goc: 'Mai 10h anh gặp anh Bình nhé', su_kien: doi('Dời sang 15h anh nhé', {}, '2026-12-14T09:45:00.000Z') }, // tin đọc muộn sau giờ hẹn: không phải người dùng mở lại
    { ten: 'Gặp bác Tư', han: '2026-12-14', gio: '15:00', goc: 'Mai 10h anh gặp bác Tư nhé', su_kien: doi('Anh gặp bác Tư trước 15h nhé', { tc: 'k' }) },
    { ten: 'Gặp chú Năm', han: '2026-12-14', gio: '15:00', goc: 'Anh gặp chú Năm trước 15h nhé', goc_tc: 'k' },
  ]);
  assert.match(tin, /Gặp cô Hoa/);
  assert.doesNotMatch(tin, /Gặp anh Bình|Gặp bác Tư|Gặp chú Năm/);
});

test('báo cáo tuần: đếm và nêu tên việc quá hạn như bản tin, không tính cuộc hẹn đã diễn ra', async () => {
  const { tin, ai } = await guiThu(H8, [
    ...Array.from({ length: 9 }, (_, i) => ({ ten: `Họp với đơn vị ${i + 1}`, han: `2026-12-0${i + 1}`, gio: '09:00', tao: '2026-11-20T00:00:00.000Z' })),
    { ten: 'Nộp hồ sơ thầu', han: '2026-12-10' }, { ten: 'Soạn đề cương', han: '2026-12-11' }, { ten: 'Ký hợp đồng', han: '2026-12-20' },
  ], baoCaoTuan);
  assert.match(tin, /trong đó quá hạn: 2\n/);
  assert.match(ai, /Nộp hồ sơ thầu/);
  assert.doesNotMatch(ai, /Họp với đơn vị/);
});

test('báo cáo tuần: mục "AI không soạn được gợi ý" không nêu cuộc hẹn đã diễn ra', async () => {
  const cot = { ghi_chu: '[Gợi ý: lỗi 1]\n[Gợi ý: lỗi 2]' };
  const { tin } = await guiThu(H8, [{ ten: 'Họp khoa', han: '2026-12-11', gio: '09:00', cot }, { ten: 'Soạn đề cương', han: '2026-12-20', cot }, { ten: 'Ký hợp đồng', han: '2026-12-20' }], baoCaoTuan);
  assert.match(tin, /AI không soạn được gợi ý \(1\): Soạn đề cương/);
});

test('bản tổng hợp: dữ liệu đưa AI không có cuộc hẹn đã qua, việc hôm nay đứng trước việc trễ', async () => {
  const { ai } = await guiThu(H8, [
    { ten: 'Họp giao ban', han: '2026-12-12', gio: '09:00' }, { ten: 'Nộp hồ sơ thầu', han: '2026-12-10' }, { ten: 'Soạn đề cương', han: '2026-12-14' },
  ], (env, luc) => tongHopChoToChuc(env, 't', luc));
  const du = JSON.parse(ai);
  assert.deepEqual(du.viecMo.map((v) => v.tieu_de), ['Soạn đề cương', 'Nộp hồ sơ thầu']);
  assert.deepEqual(du.viecQuaHan, ['Nộp hồ sơ thầu']);
  assert.deepEqual(Object.keys(du.viecMo[0]).sort(), ['gio_hen', 'han_ngay', 'nhom', 'tieu_de', 'uu_tien'], 'không đưa cột nội bộ hay tin gốc cho AI');
  const nhieu = await guiThu(H8, Array.from({ length: 70 }, (_, i) => ({ ten: `Việc ${i}`, han: '2026-12-20' })), (env, luc) => tongHopChoToChuc(env, 't', luc));
  assert.equal(JSON.parse(nhieu.ai).viecMo.length, 60, 'tối đa 60 việc');
});

test('bản tổng hợp: việc đóng khi dọn dữ liệu không kể là việc xong trong tuần', async () => {
  const xong = { trang_thai: 'xong', xong_luc: '2026-12-13T03:00:00.000Z' };
  const { ai } = await guiThu(H8, [
    { ten: 'Soạn đề cương', han: '2026-12-14' },
    { ten: 'Ký hợp đồng', cot: xong, su_kien: [['xong', '2026-12-13T03:00:00.000Z']] },
    { ten: 'Nộp hồ sơ thầu', cot: xong, su_kien: [['xong', '2026-12-13T03:00:00.000Z', { ly_do: '[Sửa dữ liệu] Đã xong từ tháng trước' }]] },
  ], (env, luc) => tongHopChoToChuc(env, 't', luc));
  assert.deepEqual(JSON.parse(ai).viecXongTuan, ['Ký hợp đồng']);
});

test('báo việc mới: không báo cuộc hẹn đã qua giờ, và không để nó chiếm chỗ của việc mới khác', async () => {
  const tao = '2026-12-14T09:30:00.000Z'; // tin về muộn: tạo lúc 16:30, hẹn 14:00 cùng ngày
  const chay = async (env, luc) => { await env.CSDL.prepare("INSERT INTO cai_dat (to_chuc_id, khoa, gia_tri) VALUES ('t', 'bao_viec_luc', '2026-12-14T09:00:00.000Z')").run(); return CAC_TAC_VU['bao-viec-moi'](env, luc); };
  const { tin } = await guiThu(H17, [...Array.from({ length: 15 }, (_, i) => ({ ten: `Họp ca ${i + 1}`, han: '2026-12-14', gio: '14:00', tao })), { ten: 'Soạn đề cương', han: '2026-12-14', tao }], chay);
  assert.match(tin, /^1 việc mới từ tin nhắn:\n.*Soạn đề cương/);
  assert.doesNotMatch(tin, /Họp ca/);
  assert.equal((await guiThu(H17, [{ ten: 'Họp ca', han: '2026-12-14', gio: '14:00', tao }], chay)).tin, '');
});

test('8h: cuộc hẹn hôm trước không nằm ở Quá hạn, không vào kế hoạch ngày; việc hôm nay đứng đầu, việc trễ chỉ gồm các việc bản tin đã nêu', async () => {
  const { tin, ai } = await guiThu(H8, [
    ...Array.from({ length: 45 }, (_, i) => ({ ten: `Việc trễ ${i + 1}`, han: '2026-12-10' })),
    { ten: 'Tập gym với Dũng', han: '2026-12-13', gio: '18:30' },
    { ten: 'Việc chưa có hạn' },
    { ten: 'Soạn đề cương', han: '2026-12-14' },
    { ten: 'Họp khoa', han: '2026-12-14', gio: '14:00' },
    { ten: 'Ký hợp đồng', han: '2026-12-16' },
  ]);
  assert.doesNotMatch(tin + ai, /Tập gym/);
  assert.match(tin, /Quá hạn: 45 việc/);
  assert.match(tin, /Kế hoạch hôm nay:\n- Làm việc này trước/);
  const dong = ai.split('\n').filter((d) => /^- .* \| hạn /.test(d)).map((d) => d.split(' |')[0]);
  assert.deepEqual(dong.slice(0, 2).sort(), ['- Họp khoa', '- Soạn đề cương']);
  const tre = [...tin.matchAll(/^\d\. (Việc trễ \d+) \(hạn/gm)].map((m) => `- ${m[1]}`);
  assert.equal(tre.length, 5);
  assert.deepEqual(dong.filter((d) => /Việc trễ/.test(d)), tre, 'kế hoạch ngày không nêu thêm việc trễ ngoài 5 việc bản tin đã nêu');
  assert.ok(dong.includes('- Ký hợp đồng') && dong.includes('- Việc chưa có hạn'));
});

test('giờ Việt Nam dạng HH:mm dd/MM', () => {
  assert.equal(gioDayDuVN('2026-10-11T01:05:00.000Z'), '08:05 11/10');
});

test('đọc gợi ý ba nhóm, nhóm lạ về 2, tối đa 5 bước', () => {
  const kq = docGoiY('{"nhom":9,"lyDo":"Cần ký.","cacBuoc":["a","b","c","d","e","f"],"banNhap":"Chào anh"}');
  assert.equal(kq.nhom, 2);
  assert.match(kq.ghi_them, /^\[Gợi ý\] Nhóm 2: AI chuẩn bị, bạn quyết định\. Cần ký\.\n1\. a\n/);
  assert.equal(kq.ghi_them.split('\n').filter((d) => /^\d\. /.test(d)).length, 5);
  assert.match(kq.ghi_them, /Bản nháp: Chào anh$/);
  assert.throws(() => docGoiY('{"nhom":1,"cacBuoc":[]}'));
});

test('lời nhắc tách việc kèm tối đa 80 việc đã có', () => {
  const daCo = Array.from({ length: 100 }, (_, i) => `Việc ${i}`);
  const [he, nd] = loiNhacTachViec([{ so: 1, nguon: 'zalo', noi_dung: 'x', thoi_diem: 't' }], '2026-10-11', 'Hải', daCo);
  assert.match(he.content, /KHÔNG trích lại/);
  assert.match(nd.content, /Đã có sẵn \(80 việc/);
  assert.match(nd.content, /Việc 79/);
  assert.doesNotMatch(nd.content, /Việc 80"/);
});

test('việc đang mở chỉ nằm một chỗ, kèm mã V và hạn', () => {
  const [, nd] = loiNhacTachViec([{ so: 1, nguon: 'zalo', noi_dung: 'x', thoi_diem: 't' }], '2026-10-11', 'Hải', ['[đã xong] Việc cũ'], [], [], [{ id: 7, tieu_de: 'Gửi báo giá', han_ngay: '2026-10-12' }]);
  assert.match(nd.content, /\[V7\] Gửi báo giá \(hạn 2026-10-12\)/);
  assert.match(nd.content, /Đã có sẵn \(1 việc/);
});

test('nhóm 3 không cần bước và bản nháp nhưng vẫn có dấu gợi ý để khỏi gọi AI lần nữa', async () => {
  const { ghiChuKeHoach } = await import('../src/ai.js');
  const g = ghiChuKeHoach({ nhom: 3, ly_do: 'Phải gặp trực tiếp', cac_buoc: [] });
  assert.match(g, /^\[Gợi ý\] Nhóm 3: .*Phải gặp trực tiếp$/);
  assert.equal(ghiChuKeHoach({ nhom: 1, ly_do: 'x', cac_buoc: [] }), '');
});

test('tin Zalo vài chữ không số không gọi AI, tin có giờ hay có "@" thì gọi', async () => {
  const { laTinVun } = await import('../src/viec.js');
  for (const c of ['ok', 'Dạ', 'được', 'haha']) assert.equal(laTinVun({ nguon: 'zalo', noi_dung: c }), true, c);
  for (const c of ['a 5h30 nhé', '@Hải gửi file', 'Gửi báo giá cho chị Lan']) assert.equal(laTinVun({ nguon: 'zalo', noi_dung: c }), false, c);
  assert.equal(laTinVun({ nguon: 'telegram', noi_dung: 'ok' }), false);
  assert.equal(laTinVun({ nguon: 'zalo', tieu_de: 'Biên bản', noi_dung: 'ok' }), false);
});

// Zalo ghi mỗi cuộc gọi thành một tin. Cuộc gọi do người dùng gọi đi thì đã gọi xong: đưa cho AI chỉ sinh ra việc "Gọi cho ...".
test('thông báo cuộc gọi do chính người dùng gọi đi không gọi AI; người khác gọi tới, hay chữ người dùng tự viết thì vẫn đọc', async () => {
  const { laTinVun } = await import('../src/viec.js');
  const goi = (o) => laTinVun({ nguon: 'zalo', nguoi_gui: 'Tôi', tieu_de: 'Lan', noi_dung: '[chat.recommended] sendBubbleMessage - Cuộc gọi', ...o });
  assert.deepEqual([goi(), goi({ noi_dung: '[chat.recommended] sendBubbleMessage - Cuộc gọi thoại' }), goi({ tieu_de: null })], [true, true, true]);
  for (const o of [{ nguoi_gui: 'Lan' }, { nguoi_gui: 'Lan', noi_dung: '[chat.recommended] sendBubbleMessage - Cuộc gọi nhỡ' }, { noi_dung: 'Cuộc gọi lúc 3h chiều mai với chị Lan' }, { noi_dung: '[chat.recommended] https://vi-du.vn - Cuộc gọi vốn đợt 2' }, { nguon: 'gmail' }]) assert.equal(goi(o), false, JSON.stringify(o));
});
