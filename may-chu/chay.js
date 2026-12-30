// Máy chủ Node chạy nguyên Worker Sonicplan ngoài Cloudflare: D1 thành SQLite, R2 thành thư mục, ASSETS thành public/.
// Chạy: node may-chu/chay.js   (cấu hình qua biến môi trường hoặc tệp may-chu/.env, xem may-chu/README.md)
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';
import worker from '../src/index.js';
import { moCsdl } from './lop-d1.js';
import { chayMigration } from './migrate.js';
import { moR2 } from './lop-r2.js';
import { moTinh } from './lop-tinh.js';
import { moSecondBrain } from './second-brain.js';
import { moAi } from './lop-ai.js';
import { batHenGio } from './lich.js';
import { moTram } from './lop-tram.js';
import { batTay, boc } from './lop-ws.js';
import { xacDinhPhien } from '../src/phien.js';
import { taoThongBao } from '../src/thong-bao.js';
import { baoClaudeTelegram } from '../src/giao-claude.js';

const GOC = resolve(fileURLToPath(import.meta.url), '../..');
const TOI_DA_THAN = 55 * 1024 * 1024; // kho hồ sơ nhận tệp tới 50 MB, cộng phần đầu multipart

export function docEnv(duongDan) {
  const ra = {};
  if (!existsSync(duongDan)) return ra;
  for (const dong of readFileSync(duongDan, 'utf8').split('\n')) {
    const m = dong.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) ra[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return ra;
}

// Đọc vars trong wrangler.jsonc làm giá trị mặc định (bỏ chú thích // ngoài chuỗi).
export function docBienWrangler(duongDan) {
  let chu = '';
  try {
    chu = readFileSync(duongDan, 'utf8');
  } catch {
    return {};
  }
  let ra = '';
  let trongChuoi = false;
  for (let i = 0; i < chu.length; i++) {
    const c = chu[i];
    if (trongChuoi) {
      ra += c;
      if (c === '\\') ra += chu[++i];
      else if (c === '"') trongChuoi = false;
    } else if (c === '"') {
      trongChuoi = true;
      ra += c;
    } else if (c === '/' && chu[i + 1] === '/') {
      while (i < chu.length && chu[i] !== '\n') i++;
      ra += '\n';
    } else {
      ra += c;
    }
  }
  try {
    return JSON.parse(ra.replace(/,(\s*[}\]])/g, '$1')).vars || {};
  } catch {
    return {};
  }
}

const NGUONG_CHAM_MS = 300;
// Đường dẫn rút gọn để ghi log: /api/viec/12?x=1 -> /api/viec; /lich/<khóa>.ics -> /lich.
export function tenDuongDan(url) {
  const [goc, ...phan] = new URL(url, 'http://x').pathname.split('/').filter(Boolean);
  if (!goc) return '/';
  return goc === 'lich' || goc === 'nhan' ? `/${goc}` : `/${[goc, phan[0]].filter(Boolean).join('/')}`;
}

const laVongLap = (a = '') => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(a);

export function taoMayChu(cauHinh = {}) {
  const cfg = { ...docBienWrangler(resolve(GOC, 'wrangler.jsonc')), ...docEnv(resolve(GOC, 'may-chu/.env')), ...process.env, ...cauHinh };
  const congKhai = cfg.PUBLIC_ORIGIN ? new URL(cfg.PUBLIC_ORIGIN).origin : '';
  if (cfg.EMAIL_THU && congKhai) {
    throw new Error('EMAIL_THU (bỏ qua đăng nhập) không được đặt cùng PUBLIC_ORIGIN. Gỡ EMAIL_THU khỏi bản chạy thật.');
  }

  const thuMucDuLieu = resolve(GOC, cfg.DU_LIEU || 'du-lieu');
  const csdl = moCsdl(cfg.DB_FILE || resolve(thuMucDuLieu, 'sonicplan.sqlite'), cfg.MIGRATIONS ? { migrations: cfg.MIGRATIONS } : {});
  // Mã mới mà cơ sở dữ liệu chưa áp migration (kéo mã bằng git pull, máy khởi động lại...) thì lỗi "no such column".
  // Nên mỗi lần khởi động tự áp migration còn thiếu. Lỗi thì dừng hẳn: chạy tiếp với schema lệch chỉ sinh lỗi rải rác và dữ liệu sai.
  if (!cfg.MIGRATIONS) {
    try {
      const kq = chayMigration(csdl.db, resolve(GOC, 'migrations'));
      if (kq.da_ap.length) console.log(`Đã áp migration: ${kq.da_ap.join(', ')}`);
    } catch (e) {
      console.error('Áp migration lúc khởi động lỗi, dừng máy chủ.', e.message);
      throw e;
    }
  }
  // Tác vụ đang chạy mà tiến trình bị tắt giữa chừng thì dòng nhật ký kẹt ở "dang_chay" mãi: đóng lại thành lỗi.
  try {
    const luc = new Date().toISOString();
    const dong = csdl.db.prepare(`UPDATE nhat_ky_chay SET trang_thai = 'loi', ket_thuc = ?1, ghi_chu = 'Bị ngắt giữa chừng (máy chủ khởi động lại)' WHERE trang_thai = 'dang_chay'`).run(luc);
    if (dong.changes) console.log(`Đã đóng ${dong.changes} dòng nhật ký tác vụ bị ngắt giữa chừng`);
  } catch (e) {
    console.error('Dọn nhật ký tác vụ lỗi', e.message);
  }
  const env = {
    CSDL: csdl,
    MAY_RIENG: '1',
    KHOI_DONG: new Date().toISOString(), // tác vụ canh-zalo chờ trình đọc Zalo báo về sau khi máy chủ chạy lại
    TEP: moR2(cfg.TEP_DIR || resolve(thuMucDuLieu, 'tep')),
    ASSETS: moTinh(resolve(GOC, 'public')),
    ...(congKhai ? { PUBLIC_ORIGIN: congKhai } : {}), // để nút trong tin Telegram mở đúng trang
    ...Object.fromEntries(
      ['ACCESS_TEAM_DOMAIN', 'ACCESS_AUD', 'ACCESS_UNG_DUNG', 'EMAIL_DOMAIN', 'QUAN_TRI', 'AI_MODEL', 'KHOA_MA_HOA', 'KHOA_MA_HOA_CU', 'EMAIL_THU', 'THU_MA', 'PHIEN_BAN']
        .filter((k) => cfg[k] !== undefined && cfg[k] !== '')
        .map((k) => [k, cfg[k]]),
    ),
  };
  // Phòng chat của trang Claude: chạy ngay trong tiến trình này, lưu ở du-lieu/tram/.
  const tram = moTram(resolve(thuMucDuLieu, 'tram'), { baoNguoi: (tc, tb) => Promise.all([
    taoThongBao(env, tc, { loai: 'claude', ...tb }),
    baoClaudeTelegram(env, tc, tb).catch((e) => console.error('Báo Claude qua Telegram lỗi', e.message)),
  ]) });
  env.TRAM_NOI_BO = tram;
  // Không khởi tạo thợ Claude Code: phần AI của Sonicplan không dùng gói Max. Trạm Claude chỉ chạy khi chủ tổ chức tự giao việc.
  env.SECOND_BRAIN = moSecondBrain({ thuMuc: cfg.SECOND_BRAIN_DIR, toChucId: cfg.SECOND_BRAIN_TO_CHUC });
  const ai = moAi({ taiKhoan: cfg.CF_ACCOUNT_ID, token: cfg.CF_AI_TOKEN });
  if (ai) env.AI = ai;
  const dangCho = new Set();
  const ctx = {
    waitUntil: (p) => {
      const q = Promise.resolve(p).catch((e) => console.error('waitUntil lỗi', e)).finally(() => dangCho.delete(q));
      dangCho.add(q);
    },
    passThroughOnException: () => {},
  };

  const maychu = createServer(async (req, res) => {
    try {
      if (cfg.EMAIL_THU && !laVongLap(req.socket.remoteAddress)) {
        res.writeHead(403).end('Chế độ thử chỉ nhận yêu cầu từ chính máy này.');
        return;
      }
      if (Number(req.headers['content-length'] || 0) > TOI_DA_THAN) {
        res.writeHead(413).end('Tệp quá lớn.');
        return;
      }
      const goc = congKhai || `http://${req.headers.host || 'localhost'}`;
      const coThan = !['GET', 'HEAD'].includes(req.method);
      const yeuCau = new Request(new URL(req.url, goc), {
        method: req.method,
        headers: Object.fromEntries(Object.entries(req.headers).filter(([k]) => k !== 'host' && k !== 'content-length' || false)),
        body: coThan ? Readable.toWeb(req) : undefined,
        duplex: coThan ? 'half' : undefined,
      });
      const batDau = performance.now();
      const ra = await worker.fetch(yeuCau, env, ctx);
      const mili = Math.round(performance.now() - batDau);
      // Số đo thật: thời gian xử lý (chưa gồm truyền tải) hiện ở tab Network (cột Server Timing),
      // và yêu cầu chậm ghi vào log để biết điểm nghẽn. Chỉ ghi phần đầu đường dẫn, không ghi mã bí mật trong /lich và /nhan.
      if (mili >= NGUONG_CHAM_MS) console.warn(`Yêu cầu chậm ${mili}ms ${req.method} ${tenDuongDan(req.url)} -> ${ra.status}`);
      const dau = {};
      for (const [k, v] of ra.headers) if (k !== 'set-cookie') dau[k] = v;
      dau['server-timing'] = `app;dur=${mili}`;
      const cookie = ra.headers.getSetCookie?.() || [];
      if (cookie.length) dau['set-cookie'] = cookie;
      res.writeHead(ra.status, dau);
      if (!ra.body || req.method === 'HEAD') res.end();
      else Readable.fromWeb(ra.body).on('error', () => res.destroy()).pipe(res);
    } catch (e) {
      console.error('Máy chủ lỗi', req.url, e);
      if (!res.headersSent) res.writeHead(500).end('Lỗi máy chủ.');
      else res.destroy();
    }
  });

  // WebSocket của trang Claude: trình duyệt ở /api/tram/ws (qua đăng nhập), trạm ở /nhan/tram/ws (kiểm mã trong tin đầu).
  maychu.on('upgrade', async (req, socket) => {
    try {
      if (cfg.EMAIL_THU && !laVongLap(req.socket.remoteAddress)) return socket.destroy();
      const goc = congKhai || `http://${req.headers.host || 'localhost'}`;
      const url = new URL(req.url, goc);
      let tc = null;
      let vaiTro = null;
      if (url.pathname === '/api/tram/ws') {
        const nguon = req.headers.origin;
        if (nguon && nguon !== new URL(goc).origin) return socket.destroy();
        const phien = await xacDinhPhien(new Request(url, { headers: Object.fromEntries(Object.entries(req.headers).filter(([k]) => k !== 'host')) }), env);
        if (!phien.duoc) { socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n'); return socket.destroy(); }
        tc = phien.to_chuc.id;
        vaiTro = 'nguoi';
      } else if (url.pathname === '/nhan/tram/ws') {
        tc = url.searchParams.get('tc') || '';
        if (!/^[\w-]{1,64}$/.test(tc)) return socket.destroy();
        vaiTro = 'tram';
      } else return socket.destroy();
      if (!batTay(req, socket)) return socket.destroy();
      const ws = boc(socket, {
        khiTin: (w, chu) => tram.phong(tc).nhanTin(w, chu).catch((e) => console.error('Trạm Claude lỗi', e)),
        khiDong: (w) => tram.bo(tc, w),
      });
      tram.them(tc, ws, { vai_tro: vaiTro, xac_thuc: false });
    } catch (e) {
      console.error('WebSocket lỗi', e);
      socket.destroy();
    }
  });

  let dungHen = () => {};
  return {
    maychu,
    env,
    ctx,
    cfg,
    batHenGio: () => { dungHen = batHenGio(worker, env, ctx); env.THO_CLAUDE?.bat(); },
    dong: async () => {
      dungHen();
      await env.THO_CLAUDE?.dong();
      tram.dong();
      await new Promise((xong) => maychu.close(xong));
      await Promise.allSettled([...dangCho]);
      csdl.dong();
    },
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const m = taoMayChu();
  const cong = Number(m.cfg.PORT || 8787);
  const may = m.cfg.HOST || '127.0.0.1';
  m.maychu.listen(cong, may, () => {
    console.log(`Sonicplan chạy ở ${may}:${cong}${m.cfg.PUBLIC_ORIGIN ? ` (địa chỉ công khai ${m.cfg.PUBLIC_ORIGIN})` : ''}${m.env.AI ? ', có Workers AI' : ', dùng API đã cấu hình'}`);
    if (m.cfg.HEN_GIO !== '0') m.batHenGio();
  });
  for (const tin of ['SIGINT', 'SIGTERM']) process.on(tin, () => m.dong().finally(() => process.exit(0)));
}
