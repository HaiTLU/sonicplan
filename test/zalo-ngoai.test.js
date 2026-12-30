import test from 'node:test';
import assert from 'node:assert/strict';
import { napTepNgoai } from '../src/zalo-ngoai.js';

// CSDL và kho tệp giả: chỉ đủ các câu lệnh napTepNgoai và luuTep dùng.
function moiTruong() {
  const daLuu = { r2: [], tep: [] };
  const tin = { id: 5, nguoi_gui: 'Lan', nhom: null, noi_dung: '[chat.photo] https://photo-stal-1.zdn.vn/gr/jpg/a/b.jpg', thoi_diem: '2026-12-30T01:00:00.000Z' };
  return { daLuu, env: {
    TEP: { put: async (khoa, _du, tuy) => { daLuu.r2.push({ khoa, loai: tuy.httpMetadata.contentType }); } },
    CSDL: { prepare: (sql) => ({
      bind: (...a) => ({ first: async () => { if (sql.includes('FROM tin_nhan')) return tin; if (sql.startsWith('INSERT INTO tep')) { daLuu.tep.push({ ten: a[2], loai: a[3] }); return { id: 9 }; } return null; } }),
      first: async () => ({ tong: 0 }),
    }) },
  } };
}

async function nap(kieu) {
  const that = globalThis.fetch;
  globalThis.fetch = async () => new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': kieu } });
  try { const { env, daLuu } = moiTruong(); return { kq: await napTepNgoai(env, 't', 5), daLuu }; } finally { globalThis.fetch = that; }
}

for (const kieu of ['image/jpg', 'image/jpeg', 'IMAGE/JPG; charset=binary']) {
  test(`ảnh Zalo trả kiểu ${kieu}: lưu được, ghi kiểu chuẩn image/jpeg`, async () => {
    const { kq, daLuu } = await nap(kieu);
    assert.deepEqual(kq, { id: 9, ten: 'anh-zalo-5.jpg', loai: 'image/jpeg', kich_thuoc: 3 });
    assert.equal(daLuu.r2[0].loai, 'image/jpeg');
    assert.deepEqual(daLuu.tep, [{ ten: 'anh-zalo-5.jpg', loai: 'image/jpeg' }]);
  });
}

for (const [kieu, duoi] of [['image/png', 'png'], ['image/webp', 'webp']]) {
  test(`ảnh kiểu ${kieu}: giữ đúng kiểu và đuôi, không đổi thành jpeg`, async () => {
    const { kq, daLuu } = await nap(kieu);
    assert.equal(kq.ten, `anh-zalo-5.${duoi}`);
    assert.equal(kq.loai, kieu);
    assert.equal(daLuu.r2[0].loai, kieu);
  });
}

test('đường dẫn ảnh trả về trang web thì vẫn từ chối, không lưu', async () => {
  await assert.rejects(nap('text/html'), /không trả về ảnh/);
});
