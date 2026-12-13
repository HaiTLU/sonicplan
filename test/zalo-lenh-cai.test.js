import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { d1, dungCsdl } from './csdl-thu.js';
import { bam } from '../src/tien-ich.js';
import { lenhCaiZalo } from '../src/nhan-zalo.js';

const KHOA = 'a'.repeat(40);
const ENV_CU = 'GIU_NGUYEN=1\nZALO_HEADER_VALUE=ma-cu\nN8N_HEADER_VALUE=ma-cu\n';

async function layLenh() {
  const env = { CSDL: d1(dungCsdl()) };
  await env.CSDL.prepare('INSERT INTO khoa_truy_cap (ma_bam, to_chuc_id, loai, tao_luc) VALUES (?1, ?2, ?3, ?4)').bind(await bam(KHOA), 't', 'zalo', new Date().toISOString()).run();
  return (await lenhCaiZalo(env, KHOA, new URL('https://plan.vi-du.vn/nhan/zalo-cai/x'))).text();
}

// Chạy thật đoạn lệnh trong thư mục nhà giả; launchctl và systemctl giả ghi lại lời gọi, không đụng dịch vụ của máy.
async function chay(t, { thuMuc, lenhGia }) {
  const nha = mkdtempSync(join(tmpdir(), 'zalo-cai-'));
  t.after(() => rmSync(nha, { recursive: true, force: true }));
  const bin = join(nha, 'bin');
  mkdirSync(bin);
  for (const [ten, than] of Object.entries(lenhGia)) {
    writeFileSync(join(bin, ten), `#!/bin/bash\necho "${ten} $*" >> "$HOME/goi.txt"\n${than}\n`);
    chmodSync(join(bin, ten), 0o755);
  }
  if (thuMuc) {
    mkdirSync(join(nha, thuMuc), { recursive: true });
    writeFileSync(join(nha, thuMuc, '.env'), ENV_CU);
  }
  const kq = spawnSync('/bin/bash', [], { input: await layLenh(), encoding: 'utf8', env: { HOME: nha, PATH: `${bin}:/usr/bin:/bin` } });
  const doc = (p) => (existsSync(join(nha, p)) ? readFileSync(join(nha, p), 'utf8') : '');
  return { ma: kq.status, ra: kq.stdout + kq.stderr, goi: doc('goi.txt'), cauHinh: thuMuc ? doc(join(thuMuc, '.env')) : '' };
}

const dungMa = (c) => {
  assert.match(c, /^GIU_NGUYEN=1$/m);
  assert.doesNotMatch(c, /ma-cu/);
  assert.match(c, new RegExp(`^ZALO_HEADER_VALUE=${KHOA}$`, 'm'));
  assert.match(c, new RegExp(`^N8N_HEADER_VALUE=${KHOA}$`, 'm'));
};
const KHONG_CO = 'exit 1';

test('máy chủ Linux: tìm thư mục theo dịch vụ systemd, ghi mã mới và khởi động lại đúng dịch vụ', async (t) => {
  const r = await chay(t, {
    thuMuc: 'apps/zalo',
    lenhGia: { launchctl: KHONG_CO, systemctl: 'case "$*" in *show*) echo "$HOME/apps/zalo";; esac' },
  });
  assert.equal(r.ma, 0, r.ra);
  dungMa(r.cauHinh);
  assert.match(r.goi, /systemctl --user restart zalo-listener\.service/);
  assert.match(r.ra, /Xong/);
});

test('máy Mac: vẫn dùng ~/.zalo-listener và launchctl như cũ', async (t) => {
  const r = await chay(t, {
    thuMuc: '.zalo-listener',
    lenhGia: { launchctl: 'if [ "$1" = list ]; then printf "1\\t0\\tvn.zalo-listener\\n"; fi', systemctl: KHONG_CO },
  });
  assert.equal(r.ma, 0, r.ra);
  dungMa(r.cauHinh);
  assert.match(r.goi, /launchctl kickstart -k gui\/\d+\/vn\.zalo-listener/);
  assert.match(r.ra, /Xong/);
});

test('máy không có chương trình: báo rõ và thoát lỗi, không khởi động lại gì', async (t) => {
  const r = await chay(t, { thuMuc: null, lenhGia: { launchctl: KHONG_CO, systemctl: KHONG_CO } });
  assert.equal(r.ma, 1);
  assert.match(r.ra, /Máy này chưa có chương trình đọc Zalo/);
  assert.doesNotMatch(r.goi, /restart|kickstart/);
});
