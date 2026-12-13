import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { spawnSync, execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const MAY_CHU = resolve(import.meta.dirname, '../may-chu');
const BAN = /^sonicplan-\d{8}-\d{6}-\d+\.sqlite$/;

function duLieu() {
  const d = join(mkdtempSync(join(tmpdir(), 'sao luu-')), 'du-lieu');
  mkdirSync(d);
  return { d, csdl: join(d, 'sonicplan.sqlite'), kho: join(d, 'sao-luu-trien-khai') };
}
function taoMau(csdl) {
  const db = new DatabaseSync(csdl);
  db.exec("PRAGMA journal_mode = WAL; CREATE TABLE viec (id INTEGER PRIMARY KEY, ten TEXT); INSERT INTO viec (ten) VALUES ('một'), ('hai')");
  return db;
}
const chay = (csdl, env = {}) => spawnSync('bash', [join(MAY_CHU, 'sao-luu-csdl.sh'), csdl], { encoding: 'utf8', env: { ...process.env, ...env } });

for (const [ten, env] of [['lệnh sqlite3', {}], ['Node khi máy không có sqlite3', { SQLITE3_CLI: 'khong-co-sqlite3' }]]) {
  test(`sao lưu bằng ${ten}: đủ dữ liệu cả khi cơ sở dữ liệu đang mở, integrity_check ok`, () => {
    const { csdl, kho } = duLieu();
    const dangMo = taoMau(csdl);
    const kq = chay(csdl, env);
    dangMo.close();
    assert.equal(kq.status, 0, kq.stderr);
    const tep = readdirSync(kho);
    assert.equal(tep.length, 1, 'không để lại tệp tạm');
    assert.match(tep[0], BAN);
    const sao = new DatabaseSync(join(kho, tep[0]));
    assert.equal(sao.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
    assert.equal(sao.prepare('SELECT count(*) AS n FROM viec').get().n, 2);
    sao.close();
  });

  test(`sao lưu bằng ${ten}: tệp hỏng thì thoát khác 0, giữ nguyên các bản cũ`, () => {
    const { csdl, kho } = duLieu();
    writeFileSync(csdl, 'không phải sqlite '.repeat(500));
    mkdirSync(kho);
    writeFileSync(join(kho, 'sonicplan-20260101-000000-1.sqlite'), 'bản cũ');
    assert.notEqual(chay(csdl, env).status, 0);
    assert.deepEqual(readdirSync(kho), ['sonicplan-20260101-000000-1.sqlite']);
  });
}

test('sao lưu: giữ 7 bản mới nhất, không đụng tệp khác', () => {
  const { csdl, kho } = duLieu();
  taoMau(csdl).close();
  mkdirSync(kho);
  for (let i = 1; i <= 9; i++) writeFileSync(join(kho, `sonicplan-2026010${i}-000000-1.sqlite`), 'bản cũ');
  writeFileSync(join(kho, 'giu-lai.sqlite'), 'tệp của người dùng');
  assert.equal(chay(csdl).status, 0);
  const ban = readdirSync(kho).filter((f) => BAN.test(f)).sort();
  assert.equal(ban.length, 7);
  assert.equal(ban[0], 'sonicplan-20260104-000000-1.sqlite');
  assert.equal(readFileSync(join(kho, 'giu-lai.sqlite'), 'utf8'), 'tệp của người dùng');
});

test('sao lưu: bản cũ mang ngày tương lai thì vẫn giữ bản vừa tạo; tệp tạm bỏ dở từ trước được dọn', () => {
  const { csdl, kho } = duLieu();
  taoMau(csdl).close();
  mkdirSync(kho);
  for (let i = 1; i <= 7; i++) writeFileSync(join(kho, `sonicplan-2099010${i}-000000-1.sqlite`), 'bản cũ');
  const boDo = join(kho, 'dang-chep-1.tmp');
  writeFileSync(boDo, 'dở');
  utimesSync(boDo, new Date(Date.now() - 2 * 3600e3), new Date(Date.now() - 2 * 3600e3));
  assert.equal(chay(csdl).status, 0);
  const tep = readdirSync(kho).sort();
  assert.equal(tep.length, 7);
  assert.ok(tep.every((f) => BAN.test(f)));
  assert.doesNotMatch(tep[0], /2099/, 'bản vừa tạo còn nguyên');
});

test('sao lưu: thiếu tệp gốc thì thoát khác 0, không tạo tệp rỗng', () => {
  const { d, csdl } = duLieu();
  assert.notEqual(chay(csdl).status, 0);
  assert.deepEqual(readdirSync(d), []);
});

for (const hong of [true, false]) test(`cap-nhat.sh: ${hong ? 'sao lưu lỗi thì dừng trước khi kéo mã mới' : 'sao lưu đạt thì kéo mã mới'}`, () => {
  const goc = mkdtempSync(join(tmpdir(), 'cap-nhat-'));
  const git = (...a) => execFileSync('git', ['-c', 'user.name=thu', '-c', 'user.email=thu@example.com', ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  const nguon = join(goc, 'nguon');
  const cai = join(goc, 'cai');
  git('init', '-q', '-b', 'main', nguon);
  git('-C', nguon, 'commit', '-q', '--allow-empty', '-m', 'bản cũ');
  git('clone', '-q', nguon, cai);
  git('-C', nguon, 'commit', '-q', '--allow-empty', '-m', 'bản mới');
  mkdirSync(join(cai, 'du-lieu'));
  const csdl = join(cai, 'du-lieu', 'sonicplan.sqlite');
  if (hong) writeFileSync(csdl, 'hỏng '.repeat(500));
  else taoMau(csdl).close();
  const env = { ...process.env, SONICPLAN_DIR: cai, SONICPLAN_LAUNCHD: 'khong-co-dich-vu-nay' };
  delete env.DB_FILE;
  delete env.DU_LIEU;
  const kq = spawnSync('bash', [join(MAY_CHU, 'cap-nhat.sh')], { encoding: 'utf8', env });
  // Kho giả không có migrate.js nên nhánh sao lưu đạt cũng dừng sau khi kéo mã, không chạm dịch vụ nào.
  assert.notEqual(kq.status, 0);
  assert.equal(/Đã sao lưu/.test(kq.stdout), !hong);
  assert.equal(git('-C', cai, 'log', '-1', '--format=%s'), hong ? 'bản cũ' : 'bản mới');
});
