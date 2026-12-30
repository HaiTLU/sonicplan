import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { vaMa } from '../may-chu/zalo-listener/va-hoi-thoai.mjs';

// Rút gọn từ zalo-to-n8n.mjs bản gốc: giữ nguyên các dòng mà bản vá tìm và cả đoạn ghi tin trong addMessage.
const GOC = `async function threadName(api, msg) {
  if (msg.type !== ThreadType.Group) return msg.data.dName || msg.threadId;
  return 'Nhóm';
}
async function addMessage(api, msg) {
  const id = String(msg.data.msgId);
  const key = msg.type === ThreadType.Group ? "group" : "user";
  const thread = await threadName(api, msg);
  buffer.push({
    id,
    thread,
    type: key === "group" ? "nhom" : "ca-nhan",
    sender: msg.isSelf ? "Tôi" : msg.data.dName,
    time: new Date(Number(msg.data.ts)).toISOString(),
    text: msg.data.content,
  });
  tinLog.push(buffer[buffer.length - 1]);
  const han = Date.now() - LOG_HOURS * 3600000;
  tinLog = tinLog.filter((x) => Date.parse(x.time) >= han);
  const info = !msg.isSelf && tep?.thongTinTep(msg.data.msgType, msg.data.content);
  if (info) tep.luu({ ...info, id, thread, type: buffer[buffer.length - 1].type, sender: msg.data.dName, time: buffer[buffer.length - 1].time });
  return true;
}
async function main() {
  setInterval(async () => { await flush({ heartbeat: true }); saveSession(api); }, FLUSH_MIN * 60_000);
  setInterval(pollLenh, 60_000);
}
`;
const DONG_LOI = '    ...(await anhDaiDien(api, msg)),\n';

// Bản đang chạy trên VPS trước 30/12/2026: đã gắn ảnh đại diện nhưng còn chờ ảnh ngay trong buffer.push.
const banLoi = () => vaMa(GOC).ma
  .replace(/  \/\/ Hỏi ảnh TRƯỚC[^\n]*\n  const anh = await anhDaiDien\(api, msg\);\n  const tin = \{\n/, '  buffer.push({\n')
  .replace('    ...anh,\n', DONG_LOI)
  .replace('  };\n  buffer.push(tin);\n  tinLog.push(tin);', '  });\n  tinLog.push(buffer[buffer.length - 1]);')
  .replace('type: tin.type', 'type: buffer[buffer.length - 1].type')
  .replace('time: tin.time', 'time: buffer[buffer.length - 1].time');

// Chạy addMessage của mã đã vá; flush() giả thay buffer đúng lúc đang chờ hỏi ảnh đại diện.
async function chay(ma, flushGia) {
  const than = ma.slice(ma.indexOf('async function addMessage'), ma.indexOf('async function main()'));
  const bo = vm.createContext({ flushGia });
  vm.runInContext(`const ThreadType = { Group: 1, User: 0 }, LOG_HOURS = 48;
    let tinLog = [], buffer = [{ id: 'cu', time: new Date().toISOString() }], daLuu = [];
    const threadName = async () => 'Lan';
    const tep = { thongTinTep: () => ({ kieu: 'anh' }), luu: (t) => daLuu.push(t) };
    const anhDaiDien = async () => { await null; buffer = flushGia(buffer); return { thread_avatar: 'https://anh' }; };
    ${than.replace(/\nasync function (?!addMessage)[\s\S]*$/, '\n')}
    globalThis.ketQua = addMessage({}, { type: 0, threadId: '9', isSelf: false, data: { msgId: 'moi', dName: 'Lan', ts: Date.now(), content: 'chào', msgType: 'chat.photo' } })
      .then(() => JSON.stringify({ buffer, tinLog, daLuu }));`, bo);
  return JSON.parse(await bo.ketQua);
}

for (const [ten, flushGia] of [
  ['flush gửi hết, buffer mới rỗng', (b) => b.slice(1)],
  ['flush xong lại có tin khác vào trước', () => [{ id: 'khac', time: new Date().toISOString(), type: 'nhom' }]],
]) {
  for (const [nguon, layMa] of [['bản gốc', () => vaMa(GOC).ma], ['bản đã vá còn lỗi', () => vaMa(banLoi()).ma]]) {
    test(`vá ${nguon}: ${ten} thì không sập, không mất tin`, async () => {
      const kq = await chay(layMa(), flushGia);
      assert.equal(kq.buffer.at(-1).id, 'moi');
      assert.equal(kq.buffer.at(-1).thread_avatar, 'https://anh');
      assert.deepEqual(kq.tinLog.map((t) => t.id), ['moi']);
      assert.equal(kq.daLuu[0].type, 'ca-nhan');
      assert.equal(kq.daLuu[0].time, kq.buffer.at(-1).time);
    });
  }
}

test('bản còn lỗi được vá thêm một lần, chạy lại thì không đổi', () => {
  const loi = banLoi();
  assert.ok(loi.includes(DONG_LOI), 'bản dựng lại phải còn dòng lỗi');
  const lan1 = vaMa(loi);
  assert.ok(lan1.doi);
  assert.equal(lan1.ma, vaMa(GOC).ma);
  assert.ok(!lan1.ma.includes('buffer[buffer.length - 1]'));
  assert.deepEqual(vaMa(lan1.ma), { ma: lan1.ma, doi: false });
});

test('còn dòng lỗi mà không nhận ra đoạn ghi tin thì từ chối, không vá nửa vời', () => {
  assert.throws(() => vaMa(banLoi().replace('tinLog.push(buffer[buffer.length - 1]);', 'ghiKhac();')), /Không nhận ra/);
});
