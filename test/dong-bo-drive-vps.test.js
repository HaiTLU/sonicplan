import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, chmodSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SCRIPT = new URL('../may-chu/dong-bo-drive-vps.sh', import.meta.url).pathname;

// Dựng HOME giả có rclone giả (ghi lại tham số) để kiểm đích chép mà không gọi mạng.
function dung(dich, maThoat = 0) {
  const nha = mkdtempSync(join(tmpdir(), 'dbdv-'));
  mkdirSync(join(nha, '.local/bin'), { recursive: true });
  const rclone = join(nha, '.local/bin/rclone');
  writeFileSync(rclone, `#!/bin/bash\nprintf '%s\\n' "$@" > "$HOME/goi.txt"\nexit ${maThoat}\n`);
  chmodSync(rclone, 0o755);
  const hop = join(nha, 'tho/drive-cho/luot-1');
  mkdirSync(join(hop, 'noi-dung'), { recursive: true });
  writeFileSync(join(hop, 'noi-dung/a.txt'), 'a');
  writeFileSync(join(hop, 'dich.txt'), dich);
  const kq = spawnSync('bash', [SCRIPT], { env: { HOME: nha, THO_DIR: join(nha, 'tho'), PATH: process.env.PATH }, encoding: 'utf8' });
  const goi = existsSync(join(nha, 'goi.txt')) ? readFileSync(join(nha, 'goi.txt'), 'utf8').split('\n') : null;
  return { nha, kq, goi };
}

test('chép kết quả sang gd-ghi, không dùng kết nối toàn quyền Drive', () => {
  const { nha, kq, goi } = dung('Sonicplan Claude/viec-1');
  assert.equal(kq.status, 0);
  assert.equal(goi[0], 'copy');
  assert.equal(goi[2], 'gd-ghi:Kết quả Claude (VPS)/Sonicplan Claude/viec-1');
  assert.ok(existsSync(join(nha, 'tho/drive-xong/luot-1')));
  assert.doesNotMatch(readFileSync(SCRIPT, 'utf8'), /gdrive:/);
});

test('chép lỗi thì giữ hộp trong hàng chờ để thử lại', () => {
  const { nha } = dung('x/y', 1);
  assert.ok(existsSync(join(nha, 'tho/drive-cho/luot-1')));
});

test('đường dẫn đích có .. thì không chép', () => {
  const { goi } = dung('../ngoai');
  assert.equal(goi, null);
});
