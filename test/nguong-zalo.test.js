// Đèn Zalo (Tổng quan, Kết nối) và báo cáo tuần phải dùng cùng ngưỡng phút với cảnh báo Telegram (canh-zalo).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { d1, dungCsdl } from './csdl-thu.js';
import { xuLyApi } from '../src/api.js';
import { baoCaoTuan } from '../src/ban-tin.js';
import { ghiCaiDat } from '../src/hop-tin.js';
import { maHoa } from '../src/ma-hoa.js';
import { CAC_TAC_VU } from '../src/tac-vu.js';

const KHOA = Buffer.alloc(32, 7).toString('base64');
const phien = { email: 'a@vi-du.vn', nguoi_dung: { id: 'nd' }, to_chuc: { id: 't', vai_tro: 'chu' }, cac_to_chuc: [{ id: 't' }] };
const PHUT = 60000;

async function dung(t, { luc, phutIm, nguong }) {
  const db = dungCsdl();
  const env = { CSDL: d1(db), KHOA_MA_HOA: KHOA };
  db.exec("INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('t', 'T', '2026-01-01')");
  db.exec("INSERT INTO khoa_truy_cap (ma_bam, to_chuc_id, loai, tao_luc) VALUES ('x', 't', 'zalo', '2026-01-01')");
  db.prepare("INSERT INTO tin_hieu (to_chuc_id, nguon, lan_cuoi, ghi_chu) VALUES ('t', 'zalo', ?, '')").run(new Date(luc - phutIm * PHUT).toISOString());
  if (nguong) await ghiCaiDat(env, 't', 'luong_zalo_im_phut', String(nguong));
  await ghiCaiDat(env, '', 'telegram_bot', await maHoa({ token: '12345:giả', ten: 'thu' }, KHOA));
  await ghiCaiDat(env, 't', 'telegram_chat_id', '1');
  const tin = [];
  t.mock.method(globalThis, 'fetch', async (url, o) => {
    assert.match(String(url), /^https:\/\/api\.telegram\.org\//);
    tin.push(JSON.parse(o.body).text);
    return Response.json({ ok: true, result: {} });
  });
  const goi = async (duong) => {
    const url = new URL(`http://x${duong}`);
    return (await xuLyApi(new Request(url), env, phien, url)).json();
  };
  return { env, tin, goi };
}

// Thứ Hai 28/12/2026, 08:00 giờ Việt Nam: giờ gửi báo cáo tuần, ngoài giờ yên lặng.
const T2 = Date.parse('2026-12-28T01:00:00Z');

for (const [phutIm, nguong, mat, chu] of [
  [4, null, false, '4 phút'],
  [5, null, true, '5 phút'],
  [7, null, true, '7 phút'],
  [45, 60, false, '45 phút'],
  [150, 60, true, '2 giờ'],
]) {
  test(`mất ${phutIm} phút, ngưỡng ${nguong || 'mặc định 5'} phút: đèn, báo cáo tuần và cảnh báo cùng nói ${mat ? 'mất' : 'ổn'}`, async (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: T2 });
    const { env, tin, goi } = await dung(t, { luc: T2, phutIm, nguong });

    const den = (await goi('/api/tong-quan')).tinh_trang.thanh_phan.find((k) => k.ma === 'zalo');
    assert.equal(den.den, mat ? 'do' : 'xanh');
    assert.equal(den.mo_ta, mat ? `Mất tín hiệu ${chu}` : `Tín hiệu ${chu} trước`);

    assert.equal((await goi('/api/ket-noi')).zalo.mat_tin_hieu, mat);

    const bayGio = new Date(T2).toISOString();
    await baoCaoTuan(env, bayGio);
    const dong = tin[0].split('\n').find((d) => d.startsWith('Zalo:'));
    assert.match(dong, mat ? new RegExp(`\\(đã ${chu}, `) : /\(bình thường\)$/);

    tin.length = 0;
    await CAC_TAC_VU['canh-zalo'](env, bayGio);
    assert.equal(tin.length, mat ? 1 : 0);
  });
}

test('đèn ở trang Kết nối theo kết quả máy chủ xét, không tự đặt mốc giờ riêng', () => {
  const trang = readFileSync(new URL('../public/trang/ket-noi.js', import.meta.url), 'utf8');
  const dong = trang.split('\n').find((d) => d.includes('const zaloIm ='));
  assert.match(dong, /kn\.zalo\.mat_tin_hieu/);
  assert.doesNotMatch(dong, /Date\.now|3600000/);
});
