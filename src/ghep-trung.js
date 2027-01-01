// Ghép các bản báo của cùng một lần chi. Hàm thuần: kết quả chỉ phụ thuộc tập giao dịch, không phụ thuộc nguồn nào nạp trước.
// Đầu vào là mọi giao dịch cùng tổ chức, cùng chiều, cùng số tiền. Cùng một lần chi có thể được báo từ email ngân hàng, email ví,
// sao kê và tự thêm; các bản đó vào một nhóm, mỗi nhóm chỉ tính một dòng. Nhiều lần chi cùng giá thì mỗi nguồn báo đủ từng lần,
// nên trong một nhóm mỗi nguồn của mỗi ngân hàng chỉ có một dòng.
import { chuanHoa } from './tien-ich.js';

const VI = new Set(['momo', 'zalopay', 'shopeepay', 'viettelmoney', 'vnpay']);
const TEN_NGAN_HANG = {
  bidv: 'BIDV', mb: 'MB', mbbank: 'MB', acb: 'ACB', tpb: 'TPBank', tpbank: 'TPBank', tienphong: 'TPBank', vietinbank: 'VietinBank', vietin: 'VietinBank', ctg: 'VietinBank',
  vpbank: 'VPBank', vpb: 'VPBank', vietcombank: 'Vietcombank', vcb: 'Vietcombank', momo: 'MoMo', zalopay: 'ZaloPay',
};
const khoaTho = (ten) => chuanHoa(ten).replace(/^(ngan hang|nh|vi) /, '').replace(/ /g, '');
// Tên gõ tay có nhiều cách viết, quy về một tên; không thì cùng một nơi thành hai tài khoản.
export const tenNganHang = (ten) => (Object.hasOwn(TEN_NGAN_HANG, khoaTho(ten)) ? TEN_NGAN_HANG[khoaTho(ten)] : ten);
export const khoaNganHang = (ten) => khoaTho(tenNganHang(ten));
// MoMo, ZaloPay luôn là ví và ngân hàng đã biết không bao giờ là ví, dù người dùng để loại nào.
export const loaiDung = (ten, loai) => {
  const k = khoaNganHang(ten);
  if (VI.has(k)) return 'vi';
  return loai === 'vi' && Object.hasOwn(TEN_NGAN_HANG, k) ? 'tai_khoan' : loai;
};

const soNgay = (g) => Date.parse(`${g.ngay}T00:00:00Z`) / 86400000;
const soPhut = (g) => { const [h, p] = g.gio.split(':').map(Number); return soNgay(g) * 1440 + h * 60 + p; };
const lechNgay = (a, b) => Math.min(...a.flatMap((x) => b.map((y) => Math.abs(soNgay(x) - soNgay(y)))));

const banCua = (x, y) => (x.trung === 1 && x.trung_voi === y.id) || (y.trung === 1 && y.trung_voi === x.id);
// Người dùng đã xác nhận là giao dịch riêng (trung = 2): khác mọi dòng đã được so lúc đó, tức các dòng có id không quá trung_voi,
// trừ bản trùng của chính nó và dòng vừa đưa vào so (moi; dòng ngoại tệ mới có số tiền Việt thì id cũ mà chưa từng được so).
const daTach = (a, b, moi) => a.some((x) => b.some((y) => ((x.trung === 2 && y.id <= x.trung_voi) || (y.trung === 2 && x.id <= y.trung_voi))
  && !banCua(x, y) && !moi.has(x.id) && !moi.has(y.id)));

// Ghép từng cặp giữa hai danh sách nhóm sao cho được nhiều cặp nhất, ưu tiên cặp gần nhất.
// Phải tìm nhiều cặp nhất: email ngày 10 và 11, sao kê ngày 11 và 12 mà ghép 11 với 11 thì hai dòng còn lại bị tính thừa.
function ghepCap(a, b, gia, moi) {
  const canh = [];
  a.forEach((x, i) => b.forEach((y, j) => {
    const g = daTach(x, y, moi) ? null : gia(x, y);
    if (g !== null) canh.push([g, i, j]);
  }));
  canh.sort((x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2]);
  const ke = a.map(() => []);
  const cuaB = new Map();
  const daCo = new Set();
  for (const [, i, j] of canh) {
    ke[i].push(j);
    if (!daCo.has(i) && !cuaB.has(j)) { cuaB.set(j, i); daCo.add(i); }
  }
  const doi = (i, qua) => ke[i].some((j) => {
    if (qua.has(j)) return false;
    qua.add(j);
    if (cuaB.has(j) && !doi(cuaB.get(j), qua)) return false;
    cuaB.set(j, i);
    return true;
  });
  a.forEach((_, i) => { if (!daCo.has(i)) doi(i, new Set()); });
  return [...a.map((x, i) => [...x, ...b.filter((_, j) => cuaB.get(j) === i).flat()]), ...b.filter((_, j) => !cuaB.has(j))];
}

// Cùng ngân hàng. So theo ngân hàng, không theo 4 số cuối: email có thể ghi số của tài khoản thanh toán di động.
// Sao kê hay ghi ngày hạch toán, trễ tới 3 ngày. Hai lần nhập sao kê thì chỉ là một khi cùng ngày.
function giaCungNoi(nhom, [g]) {
  const khacTk = nhom.some((x) => x.tai_khoan_id === g.tai_khoan_id) ? 0 : 5;
  const saoKe = nhom.filter((x) => x.nguon === 'sao_ke');
  if (saoKe.length) return saoKe.some((x) => x.ngay === g.ngay) ? khacTk : null;
  const lech = lechNgay(nhom, [g]);
  return lech <= (g.nguon === 'sao_ke' ? 3 : 1) ? lech + khacTk : null;
}

// Ví trả bằng tiền trong ngân hàng thì hai nơi cùng báo. Hai email có giờ thì so giờ; còn lại so ngày và tên ví trong nội dung.
// Không đủ căn cứ thì vẫn ghép để hỏi: dòng nghi trùng người dùng thấy và sửa được, còn cộng hai lần thì không ai biết.
function giaViNganHang(vi, nh) {
  let xa = false;
  for (const x of vi) for (const y of nh) {
    if (!x.gio || !y.gio) continue;
    if (Math.abs(soPhut(x) - soPhut(y)) <= 10) return 0;
    if (x.nguon !== 'sao_ke' && y.nguon !== 'sao_ke') xa = true;
  }
  if (xa) return null;
  const coTen = nh.some((y) => chuanHoa(y.noi_dung).replace(/ /g, '').includes(khoaNganHang(vi[0].ngan_hang)));
  const lech = lechNgay(vi, nh);
  return lech <= (coTen || nh.some((y) => y.nguon === 'sao_ke') ? 3 : 1) ? lech + (coTen ? 1 : 5) : null;
}

const THU_TU = ['thu', 'sepay', 'tay', 'sao_ke'];
const thuTu = (g) => THU_TU.indexOf(g.nguon);

// ds: { id, ngan_hang, loai, tai_khoan_id, nguon, lo, ngay, gio, noi_dung, nhom, nhom_tay, an, trung, trung_voi }. moi: id các dòng vừa ghi.
// Trả Map id -> { trung, trung_voi, co_ban_khac }.
export function ghepBanTrung(ds, moi = new Set()) {
  const xep = [...ds].sort((a, b) => soNgay(a) - soNgay(b) || (a.gio || '').localeCompare(b.gio || '') || a.noi_dung.localeCompare(b.noi_dung) || a.id - b.id);
  const noi = new Map();
  for (const g of xep) {
    const k = khoaNganHang(g.ngan_hang);
    if (!noi.has(k)) noi.set(k, new Map());
    // Mỗi lần nhập sao kê là một nguồn: cùng sao kê xuất lại ở dạng khác vẫn có thể là bản trùng.
    const nguon = `${thuTu(g)}|${g.nguon === 'sao_ke' ? g.lo || '' : ''}`;
    noi.get(k).set(nguon, [...(noi.get(k).get(nguon) || []), [g]]);
  }
  const [vi, nganHang, rieng] = [[], [], []];
  for (const [k, cacNguon] of noi) {
    const nhom = [...cacNguon].sort(([a], [b]) => (a < b ? -1 : 1)).reduce((n, [, dong]) => ghepCap(n, dong, giaCungNoi, moi), []);
    (k === 'tienmat' ? rieng : nhom.some((n) => n.some((g) => g.loai === 'vi')) ? vi : nganHang).push(...nhom);
  }
  const kq = new Map();
  for (const nhom of [...ghepCap(vi, nganHang, giaViNganHang, moi), ...rieng]) {
    const hien = nhom.filter((g) => !g.an);
    // Người dùng đã bỏ hẳn giao dịch này (không phải bỏ một bản trùng) thì nguồn khác nạp lại phải hỏi, trừ khi tự tay thêm.
    const daBo = nhom.find((g) => g.an && g.trung !== 1);
    const duoc = daBo ? hien.filter((g) => (moi.has(g.id) ? g.nguon === 'tay' : g.trung !== 1)) : hien;
    // Dòng được tính: ví trước ngân hàng vì ví ghi nơi mua, còn ngân hàng có khi chỉ ghi "nạp tiền vào ví" (chuyển nội bộ, không tính);
    // rồi thư trước sao kê vì thư ghi đúng ngày mua.
    const hang = (g) => [g.trung === 2 ? 0 : 1, g.nhom_tay ? 0 : 1, g.loai === 'vi' ? 0 : 1, thuTu(g), g.id];
    const goc = [...duoc].sort((a, b) => { const [x, y] = [hang(a), hang(b)]; const i = x.findIndex((v, k) => v !== y[k]); return x[i] - y[i]; })[0] || daBo;
    for (const g of nhom) {
      if (g === goc) kq.set(g.id, { trung: g.trung === 2 ? 2 : 0, trung_voi: g.trung === 2 ? g.trung_voi : null, co_ban_khac: hien.length > 1 });
      else if (g.an && g.trung !== 1) kq.set(g.id, { trung: g.trung, trung_voi: g.trung_voi, co_ban_khac: false });
      else if (goc) kq.set(g.id, { trung: 1, trung_voi: goc.id, co_ban_khac: true });
    }
  }
  return kq;
}
