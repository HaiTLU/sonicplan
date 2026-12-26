// Kiểm thử bản tin theo giờ, gợi ý việc và lời nhắc tách việc có danh sách "đã có sẵn".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { docGoiY, loiNhacTachViec } from '../src/ai.js';
import { banTinNgay, baoCaoTuan, dungBanTin, gioDayDuVN } from '../src/ban-tin.js';
import { maHoa } from '../src/ma-hoa.js';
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
  assert.match(t, /Quá hạn \(1\):\n- Nộp báo cáo \(hạn 09\/10\)/);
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

test('quá hạn: nêu tối đa 5 việc, có sao đứng trước, rồi việc mới trễ; số còn lại chỉ đếm', () => {
  const ds = Array.from({ length: 8 }, (_, i) => ({ tieu_de: `Việc ${i + 1}`, han_ngay: `2026-10-0${i + 1}`, gio_hen: null, sao: i === 1 ? 1 : 0 }));
  for (const sang of [true, false]) {
    const t = dungBanTin(ds, '2026-10-11', sang);
    assert.deepEqual(t.split('\n').filter((d) => d.startsWith('- ')).map((d) => d.replace(/ \(hạn.*/, '')), ['- Việc 2', '- Việc 8', '- Việc 7', '- Việc 6', '- Việc 5', '- và 3 việc khác, xem trang Việc']);
    assert.match(t, /Quá hạn \(8\):/);
  }
  assert.doesNotMatch(dungBanTin(ds.slice(0, 5), '2026-10-11', true), /việc khác/);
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
    if (v.goc) db.prepare(`INSERT INTO tin_nhan (id, to_chuc_id, nguon, ma_goc, noi_dung, thoi_diem, tao_luc) VALUES (?, 't', 'zalo', ?, ?, 'x', 'x')`).run(i + 1, `g${i}`, v.goc);
    for (const [loai, luc, lyDo] of v.su_kien || []) db.prepare(`INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, luc, ly_do) VALUES ('t', ?, ?, ?, ?)`).run(i + 1, loai, luc, lyDo ?? null);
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
    { ten: 'Gặp cô Hoa phòng Đào tạo', han: '2026-12-14', gio: '15:00', goc: 'Anh gặp cô Hoa trước 15h nhé' },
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
  assert.match(tin, /Quá hạn \(8\):\n- Việc gắn sao/);
  assert.match(ai, /Việc hôm nay 1 \| hạn 2026-12-14 \| ưu tiên cao/);
  assert.match(ai, /Việc chưa có hạn/);
});

test('cuộc hẹn cũ mà người dùng tự kéo sang hôm nay sau giờ hẹn thì vẫn nêu; lần dọn dữ liệu trả hạn thật thì không', async () => {
  const { tin } = await guiThu(H17, [
    { ten: 'Họp nhóm A', han: '2026-12-14', gio: '09:00', su_kien: [['sua_han', '2026-12-14T07:00:00.000Z']] },
    { ten: 'Họp nhóm B', han: '2026-12-14', gio: '09:00', su_kien: [['sua_han', '2026-12-12T07:00:00.000Z']] },
    { ten: 'Họp nhóm C', han: '2026-12-12', gio: '09:00', su_kien: [['sua_han', '2026-12-14T07:00:00.000Z', '[Sửa dữ liệu] Trả hạn thật']] },
  ]);
  assert.match(tin, /Họp nhóm A/);
  assert.doesNotMatch(tin, /Họp nhóm [BC]/);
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

test('bản tổng hợp: dữ liệu đưa AI không có cuộc hẹn đã qua, việc hôm nay đứng trước việc trễ', async () => {
  const { ai } = await guiThu(H8, [
    { ten: 'Họp giao ban', han: '2026-12-12', gio: '09:00' }, { ten: 'Nộp hồ sơ thầu', han: '2026-12-10' }, { ten: 'Soạn đề cương', han: '2026-12-14' },
  ], (env, luc) => tongHopChoToChuc(env, 't', luc));
  const du = JSON.parse(ai);
  assert.deepEqual(du.viecMo.map((v) => v.tieu_de), ['Soạn đề cương', 'Nộp hồ sơ thầu']);
  assert.deepEqual(du.viecQuaHan, ['Nộp hồ sơ thầu']);
  assert.deepEqual(Object.keys(du.viecMo[0]).sort(), ['gio_hen', 'han_ngay', 'nhom', 'tieu_de', 'uu_tien'], 'không đưa cột nội bộ hay tin gốc cho AI');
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
  assert.match(tin, /Quá hạn \(45\):/);
  assert.match(tin, /Kế hoạch hôm nay:\n- Làm việc này trước/);
  const dong = ai.split('\n').filter((d) => /^- .* \| hạn /.test(d)).map((d) => d.split(' |')[0]);
  assert.deepEqual(dong.slice(0, 2).sort(), ['- Họp khoa', '- Soạn đề cương']);
  const tre = tin.split('\n').filter((d) => /^- Việc trễ \d+/.test(d)).map((d) => d.split(' (hạn')[0]);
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
