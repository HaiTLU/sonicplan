// Đẩy việc sang Google Lịch và Tasks: cuộc họp dài không bị rút còn 30 phút, việc mở lại không bị lượt kéo Tasks đóng lần nữa.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dungCsdl, d1 } from './csdl-thu.js';
import { dongBoViec, thanCapNhatSuKien } from '../src/google.js';
import { dongHenDaQua } from '../src/viec-qua-gio.js';

const gio = (ngay, bat, ket, ngayKet = ngay) => ({ start: { dateTime: `${ngay}T${bat}:00+07:00` }, end: { dateTime: `${ngayKet}T${ket}:00+07:00` } });
const HOP = { tieu_de: 'Họp nhóm', han_ngay: '2026-12-28', gio_hen: '09:00', buoi: null };
const khung = (than) => [than.start?.dateTime ?? than.start?.date, than.end?.dateTime ?? than.end?.date];

// ---- Thân cập nhật sự kiện ----

test('chỉ đổi tên hay màu: không gửi giờ lên Lịch nên cuộc họp 2 giờ giữ nguyên', () => {
  const than = thanCapNhatSuKien({ ...HOP, tieu_de: 'Họp nhóm dự án', mau: 5 }, gio('2026-12-28', '09:00', '11:00'));
  assert.deepEqual([than.summary, than.colorId, 'start' in than, 'end' in than], ['Họp nhóm dự án', '5', false, false]);
});

test('dời cuộc họp 2 giờ sang giờ khác, ngày khác: vẫn dài 2 giờ, kể cả khi qua nửa đêm', () => {
  const cu = gio('2026-12-28', '09:00', '11:00');
  assert.deepEqual(khung(thanCapNhatSuKien({ ...HOP, gio_hen: '14:15' }, cu)), ['2026-12-28T14:15:00', '2026-12-28T16:15:00']);
  assert.deepEqual(khung(thanCapNhatSuKien({ ...HOP, han_ngay: '2026-12-31', gio_hen: '23:00' }, cu)), ['2026-12-31T23:00:00', '2027-01-01T01:00:00']);
  // Lịch trả giờ UTC thì độ dài vẫn đúng.
  const utc = { start: { dateTime: '2026-12-28T02:00:00Z' }, end: { dateTime: '2026-12-28T03:30:00Z' } };
  assert.deepEqual(khung(thanCapNhatSuKien({ ...HOP, gio_hen: '10:00' }, utc)), ['2026-12-28T10:00:00', '2026-12-28T11:30:00']);
});

test('sự kiện cả ngày kéo dài nhiều ngày: đổi tên thì giữ nguyên, dời ngày thì vẫn đủ số ngày', () => {
  const hoiThao = { tieu_de: 'Hội thảo', han_ngay: '2026-12-28', gio_hen: null, buoi: null };
  const cu = { start: { date: '2026-12-28' }, end: { date: '2026-12-31' } }; // 3 ngày
  assert.equal('start' in thanCapNhatSuKien({ ...hoiThao, tieu_de: 'Hội thảo quốc tế' }, cu), false);
  assert.deepEqual(khung(thanCapNhatSuKien({ ...hoiThao, han_ngay: '2027-01-04' }, cu)), ['2027-01-04', '2027-01-07']);
});

test('đổi giữa buổi, cả ngày và giờ cụ thể: dùng khung chuẩn như trước', () => {
  const sang = gio('2026-12-28', '08:00', '12:00');
  assert.deepEqual(khung(thanCapNhatSuKien({ ...HOP, gio_hen: '08:00' }, sang)), ['2026-12-28T08:00:00', '2026-12-28T08:30:00']);
  assert.deepEqual(khung(thanCapNhatSuKien({ ...HOP, gio_hen: null, buoi: 'chieu' }, sang)), ['2026-12-28T13:00:00', '2026-12-28T17:00:00']);
  assert.equal('start' in thanCapNhatSuKien({ ...HOP, gio_hen: null, buoi: 'sang' }, sang), false);
  const caNgay = thanCapNhatSuKien(HOP, { start: { date: '2026-12-28' }, end: { date: '2026-12-29' } });
  assert.deepEqual([caNgay.start.date, ...khung(caNgay)], [null, '2026-12-28T09:00:00', '2026-12-28T09:30:00']);
  // Không đọc được giờ của sự kiện cũ thì gửi đủ như trước.
  assert.deepEqual(khung(thanCapNhatSuKien(HOP, { id: 'x' })), ['2026-12-28T09:00:00', '2026-12-28T09:30:00']);
});

// ---- dongBoViec với Google giả có trạng thái ----

// Google giả: giữ sự kiện và Task, PATCH gộp từng trường như bản thật (start, end gộp thêm một tầng).
function googleGia({ suKien = {}, task = {} } = {}) {
  const goi = [];
  const tra = (x, status = 200) => Response.json(x, { status });
  const mat = () => tra({ error: { message: 'Not Found' } }, 404);
  const goiThat = async (url, o = {}) => {
    const u = new URL(String(url));
    const m = o.method || 'GET';
    const than = o.body ? JSON.parse(o.body) : null;
    goi.push({ m, duong: u.pathname, than });
    const ev = u.pathname.match(/\/events\/([^/]+)$/)?.[1];
    if (ev) {
      const sk = suKien[ev];
      if (!sk) return mat();
      if (m === 'PATCH') { for (const [k, x] of Object.entries(than)) sk[k] = k === 'start' || k === 'end' ? { ...sk[k], ...x } : x; sk.updated = new Date().toISOString(); }
      if (m === 'DELETE') delete suKien[ev];
      return tra(sk);
    }
    if (u.pathname.endsWith('/events')) { const id = `moi${Object.keys(suKien).length}`; suKien[id] = { id, ...than }; return tra(suKien[id]); }
    const t = u.pathname.match(/\/tasks\/([^/]+)$/)?.[1];
    if (t) {
      if (!task[t]) return mat();
      Object.assign(task[t], than);
      return tra(task[t]);
    }
    if (m === 'POST') { const id = `t${Object.keys(task).length}`; task[id] = { id, status: 'needsAction', ...than }; return tra(task[id]); }
    return tra({ items: Object.values(task) });
  };
  const chay = async (env) => {
    const that = globalThis.fetch;
    globalThis.fetch = goiThat;
    try { return await dongBoViec(env, 'tc1', 'tok'); } finally { globalThis.fetch = that; }
  };
  return { goi, suKien, task, chay, goiThat };
}
function dung(viec) {
  const db = dungCsdl();
  db.exec("INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('tc1', 'Thử', '2026-11-01T00:00:00Z')");
  const day = { to_chuc_id: 'tc1', tieu_de: 'Họp nhóm', han_ngay: '2026-12-28', gio_hen: '09:00', trang_thai: 'mo', tao_luc: '2026-12-01T01:00:00Z', cap_nhat_luc: '2026-12-01T01:00:00Z', google_task_id: 'gt', lich_event_id: 'ev', can_dong_bo: 1, ...viec };
  const cot = Object.keys(day);
  const id = Number(db.prepare(`INSERT INTO viec (${cot.join(', ')}) VALUES (${cot.map(() => '?').join(', ')})`).run(...Object.values(day)).lastInsertRowid);
  return { db, env: { CSDL: d1(db) }, id, doc: () => db.prepare('SELECT * FROM viec WHERE id = ?').get(id) };
}

test('đồng bộ: đổi tên việc thì cuộc họp 2 giờ trên Lịch giữ nguyên giờ kết thúc', async () => {
  const { env, doc } = dung({ tieu_de: 'Họp nhóm dự án' });
  const g = googleGia({ suKien: { ev: { id: 'ev', summary: 'Họp nhóm', ...gio('2026-12-28', '09:00', '11:00') } }, task: { gt: { id: 'gt', status: 'needsAction' } } });
  await g.chay(env);
  assert.equal(g.suKien.ev.summary, 'Họp nhóm dự án');
  assert.deepEqual([g.suKien.ev.start.dateTime, g.suKien.ev.end.dateTime], ['2026-12-28T09:00:00+07:00', '2026-12-28T11:00:00+07:00']);
  assert.deepEqual([doc().can_dong_bo, doc().lich_cap_nhat], [0, g.suKien.ev.updated]);
});

test('đồng bộ: dời giờ thì cuộc họp vẫn dài 2 giờ', async () => {
  const { env } = dung({ gio_hen: '14:00' });
  const g = googleGia({ suKien: { ev: { id: 'ev', ...gio('2026-12-28', '09:00', '11:00') } } });
  await g.chay(env);
  assert.deepEqual([g.suKien.ev.start.dateTime, g.suKien.ev.end.dateTime], ['2026-12-28T14:00:00', '2026-12-28T16:00:00']);
});

test('đồng bộ: sự kiện vừa bị xóa trên Lịch thì không ghi đè, để lần kéo về hủy việc; sự kiện không còn (404) thì tạo lại', async () => {
  const huy = dung({});
  const g = googleGia({ suKien: { ev: { id: 'ev', status: 'cancelled' } } });
  await g.chay(huy.env);
  assert.deepEqual(g.goi.filter((x) => x.duong.includes('/events') && x.m !== 'GET'), []);
  assert.equal(huy.doc().lich_event_id, 'ev');

  const mat = dung({});
  const g2 = googleGia();
  await g2.chay(mat.env);
  assert.deepEqual(Object.keys(g2.suKien), [mat.doc().lich_event_id]);
  assert.equal(g2.suKien[mat.doc().lich_event_id].summary, 'Họp nhóm');
});

// ---- Cuộc hẹn máy tự đóng ----

test('cuộc hẹn máy tự đóng: sự kiện trên Lịch còn nguyên, Task ghi xong; mở lại rồi người dùng bấm xong thì gỡ như việc thường', async () => {
  const { db, env, id, doc } = dung({ can_dong_bo: 0, tieu_de: 'Họp nhóm' });
  const g = googleGia({ suKien: { ev: { id: 'ev', summary: 'Họp nhóm', ...gio('2026-12-28', '09:00', '11:00') } }, task: { gt: { id: 'gt', status: 'needsAction' } } });
  assert.equal(await dongHenDaQua(env, 'tc1', '2026-12-28T06:00:00.000Z'), 1);
  await g.chay(env);
  await g.chay(env);
  assert.deepEqual([doc().trang_thai, doc().lich_event_id, g.task.gt.status], ['xong', 'ev', 'completed']);
  assert.deepEqual([g.suKien.ev.start.dateTime, g.suKien.ev.end.dateTime], ['2026-12-28T09:00:00+07:00', '2026-12-28T11:00:00+07:00']);

  db.prepare("UPDATE viec SET trang_thai = 'xong' WHERE id = ?").run(id);
  db.prepare("INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, luc) VALUES ('tc1', ?, 'mo_lai', '2026-12-28T07:00:00.000Z'), ('tc1', ?, 'xong', '2026-12-28T08:00:00.000Z')").run(id, id);
  await g.chay(env);
  assert.deepEqual([doc().lich_event_id, g.suKien.ev], [null, undefined]);
});

test('hủy việc máy đã đóng thì vẫn gỡ sự kiện Sonicplan tạo', async () => {
  const { db, env, id, doc } = dung({ can_dong_bo: 0 });
  const g = googleGia({ suKien: { ev: { id: 'ev', ...gio('2026-12-28', '09:00', '11:00') } } });
  await dongHenDaQua(env, 'tc1', '2026-12-28T06:00:00.000Z');
  db.prepare("UPDATE viec SET trang_thai = 'huy' WHERE id = ?").run(id);
  await g.chay(env);
  assert.deepEqual([doc().lich_event_id, g.suKien.ev], [null, undefined]);
});

// ---- Việc mở lại ----

test('việc mở lại mà Google Tasks còn ghi xong: mở lại bên Tasks, lượt kéo không đóng lại việc', async () => {
  const { db, env, doc } = dung({ google_task_xong: 1, can_dong_bo: 0 });
  const g = googleGia({ suKien: { ev: { id: 'ev', ...gio('2026-12-28', '09:00', '09:30') } }, task: { gt: { id: 'gt', status: 'completed', completed: '2026-12-20T01:00:00Z' } } });
  await g.chay(env);
  assert.deepEqual([doc().trang_thai, doc().google_task_xong], ['mo', 0]);
  assert.deepEqual([g.task.gt.status, g.task.gt.completed], ['needsAction', null]);
  // Bấm xong bên Tasks sau đó vẫn đóng việc như thường.
  Object.assign(g.task.gt, { status: 'completed', completed: '2026-12-21T01:00:00Z' });
  await g.chay(env);
  assert.deepEqual([doc().trang_thai, doc().google_task_xong], ['xong', 1]);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM viec_su_kien WHERE loai = 'xong'").get().n, 1);
});

test('việc mở lại: Tasks trả danh sách chưa kịp đổi thì vẫn không đóng; Task không còn thì bỏ qua', async () => {
  const { env, doc } = dung({ google_task_xong: 1, can_dong_bo: 0 });
  const g = googleGia({ suKien: { ev: { id: 'ev', ...gio('2026-12-28', '09:00', '09:30') } } });
  const that = globalThis.fetch;
  // PATCH báo 404 (Task đã bị xóa), danh sách vẫn còn bản cũ ghi xong.
  globalThis.fetch = async (u, o = {}) => (String(u).endsWith('/tasks/gt') ? Response.json({ error: { message: 'Not Found' } }, { status: 404 })
    : Response.json(String(u).includes('/events/') ? g.suKien.ev : { items: [{ id: 'gt', status: 'completed' }] }));
  try { await dongBoViec(env, 'tc1', 'tok'); } finally { globalThis.fetch = that; }
  assert.deepEqual([doc().trang_thai, doc().google_task_xong], ['mo', 0]);
});

test('việc mở lại: một Task lỗi thì giữ cờ để lượt sau thử lại, không chặn việc khác; việc của tổ chức khác thì không đụng', async () => {
  const { db, env, id, doc } = dung({ google_task_xong: 1, can_dong_bo: 0 });
  const them = (tc, task) => Number(db.prepare("INSERT INTO viec (to_chuc_id, tieu_de, han_ngay, trang_thai, tao_luc, cap_nhat_luc, google_task_id, google_task_xong, can_dong_bo) VALUES (?, 'Họp nhóm', '2026-12-28', 'mo', 'x', 'x', ?, 1, ?)").run(tc, task, tc === 'tc1' ? 1 : 0).lastInsertRowid);
  db.exec("INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('tc2', 'K', 'x')");
  const hai = them('tc1', 'gt2'), khac = them('tc2', 'gt3');
  const g = googleGia({ suKien: { ev: { id: 'ev', ...gio('2026-12-28', '09:00', '09:30') } }, task: { gt: { id: 'gt', status: 'completed' }, gt2: { id: 'gt2', status: 'completed' }, gt3: { id: 'gt3', status: 'completed' } } });
  const that = globalThis.fetch;
  const loi = async (u, o = {}) => (String(u).endsWith('/tasks/gt') && o.method === 'PATCH' ? Response.json({ error: { message: 'Yêu cầu hỏng' } }, { status: 400 }) : g.goiThat(u, o));
  globalThis.fetch = loi;
  try { await dongBoViec(env, 'tc1', 'tok').catch(() => {}); } finally { globalThis.fetch = that; }
  const co = (x) => { const v = db.prepare('SELECT trang_thai, google_task_xong AS co, can_dong_bo AS day FROM viec WHERE id = ?').get(x); return [v.trang_thai, v.co, v.day]; };
  assert.deepEqual(co(id), ['mo', 1, 0], 'chưa mở được bên Tasks thì còn cờ, lượt kéo cũng không đóng việc');
  assert.deepEqual(co(hai), ['mo', 0, 0], 'việc khác vẫn mở lại và vẫn được đẩy sang Google');
  assert.deepEqual([co(khac)[1], g.task.gt3.status], [1, 'completed']);
  await g.chay(env);
  assert.deepEqual([doc().trang_thai, doc().google_task_xong, g.task.gt.status], ['mo', 0, 'needsAction']);
});
