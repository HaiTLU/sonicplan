// Đọc thư báo giao dịch của ngân hàng và ví. Hàm thuần, không đụng CSDL.
// Mẫu lấy từ thư thật trong Gmail của PM ngày 30/12/2026 (test/giao-dich-thu.test.js giữ bản đã thay số).
// Chỉ nhận đúng địa chỉ gửi và đúng loại tiêu đề. Thư khác của ngân hàng (sao kê đến hạn, quảng cáo, OTP) đi đường cũ.

import { chuTuHtml } from './nhan-thu.js';
import { chuanHoa, ngayCoThat, ngayVN } from './tien-ich.js';

// Biên lai hóa đơn của TPBank: tiêu đề bắt đầu bằng "Thanh toán". Trả nợ thẻ tín dụng không phải khoản chi mới.
const HOA_DON = /^(tpbank )?thanh toan (tien (dien|nuoc)|hoa don|cuoc)\b(?!.*\bthe tin dung\b)/;
const TIEU_DE_EBANK = new RegExp(`nap tien dien thoai|${HOA_DON.source}|rut goc|tat toan`);

export const NGUOI_GUI = {
  'bidvcare@bidv.com.vn': { ngan_hang: 'BIDV', tieu_de: /thong bao giao dich/, doc: docBidv },
  'tpbank@tpb.com.vn': { ngan_hang: 'TPBank', tieu_de: /thong bao giao dich the/, doc: docTheTpbank },
  'ebank@tpb.com.vn': { ngan_hang: 'TPBank', tieu_de: TIEU_DE_EBANK, doc: docTpbankEbank },
  'no-reply@momo.vn': { ngan_hang: 'MoMo', tieu_de: /^giao dich thanh cong/, doc: docMomo },
};

// "442,000 VND", "89.000", "1.00USD", "500,000 ₫ VND" -> { so, tien_te, goc }. Đồng Việt Nam không có phần lẻ,
// nên dấu chấm và phẩy đều là dấu ngăn nghìn. Ngoại tệ thì giữ nguyên chữ số gốc, không tự đổi tỷ giá.
export function docTien(chu) {
  const m = String(chu || '').replace(/₫|đ(?![a-z])/gi, ' ').match(/(\d[\d.,]*)\s*([A-Za-z]{3})?/);
  if (!m) return null;
  const goc = m[1].replace(/[.,]+$/, '');
  const tienTe = (m[2] || 'VND').toUpperCase();
  if (tienTe !== 'VND') return Number(goc.replace(/,/g, '')) > 0 ? { so: null, tien_te: tienTe, goc } : null;
  if (!/^\d+$|^\d{1,3}([.,]\d{3})+$/.test(goc)) return null;
  const so = Number(goc.replace(/[.,]/g, ''));
  return so > 0 && Number.isSafeInteger(so) ? { so, tien_te: 'VND', goc: null } : null;
}

// "27/12/2026 18:18:40" hoặc "2026-12-15 18:55:22" (giờ Việt Nam).
export function docNgayGio(chu) {
  const s = String(chu || '');
  let m = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{2}:\d{2}))?/);
  let ngay = m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null;
  if (!m) {
    m = s.match(/(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}:\d{2}))?/);
    ngay = m ? `${m[1]}-${m[2]}-${m[3]}` : null;
  }
  return ngay && ngayCoThat(ngay) ? { ngay, gio: m[4] || null } : null;
}

const cuoi4 = (s) => String(s || '').replace(/\D/g, '').slice(-4);

// Thân thư thành các dòng có chữ. MoMo để nguyên HTML trong phần chữ thường nên phải bỏ thẻ ở đây.
function cacDong(noiDung) {
  let s = String(noiDung || '');
  if (/<(html|body|table|div)[\s>]/i.test(s)) s = chuTuHtml(s);
  return s.split('\n').map((d) => d.replace(/\s+/g, ' ').trim()).filter(Boolean);
}

// Giá trị của một nhãn: phần sau dấu hai chấm trên cùng dòng, hoặc dòng kế tiếp.
function giaTri(dong, nhan) {
  const i = dong.findIndex((d) => nhan.test(chuanHoa(d)));
  if (i < 0) return '';
  const cung = dong[i].match(/:\s*(\S.*)$/);
  return cung ? cung[1] : dong[i + 1] || '';
}

// Chiều tiền theo loại giao dịch, so theo từ. Loại chưa biết thì null để vào mục chờ xem, không đoán:
// "Hủy giao dịch", "Chuyển khoản đến", "Nộp tiền/Cash deposit" mà ghi thành tiền ra là sai tổng.
export function chieuTheoLoai(loai) {
  if (/\b(huy|void|cancel|dao|dieu chinh)\b/.test(loai)) return null;
  if (/\b(hoan (tien|tra|phi)|refund|reversal)\b/.test(loai)) return 'vao';
  if (/\b(nhan|den|nop|vao|hoan|credit|deposit|received|incoming)\b/.test(loai)) return null;
  if (/\b(thanh toan|mua|retail|purchase|payment|rut tien|cash|chuyen (khoan|tien)|transfer|tru tien|phi|fee|online|pos|ecom|atm)\b/.test(loai)) return 'ra';
  return null;
}

function docBidv(dong) {
  const trangThai = chuanHoa(giaTri(dong, /^trang thai giao dich/));
  if (/khong thanh cong/.test(trangThai)) return { bo: true };
  if (!/^thanh cong/.test(trangThai)) return null;
  const loai = chuanHoa(giaTri(dong, /^giao dich transaction type/));
  // "Tài khoản/Mobile Payment Account" có thể xuống dòng giữa nhãn, nên tìm theo dạng số che.
  const tk = dong.find((d) => /^\*{3,}\d{4}$/.test(d));
  return {
    tien: docTien(giaTri(dong, /^so tien giao dich goc/)), luc: docNgayGio(giaTri(dong, /^vao luc/)),
    noi_dung: giaTri(dong, /^tai at$/), so_cuoi: cuoi4(tk), loai: 'tai_khoan',
    chieu: chieuTheoLoai(loai),
    ...(/\b(rut tien|cash)\b/.test(loai) ? { nhom: 'rut_tien' } : {}),
  };
}

function docTheTpbank(dong) {
  const loai = chuanHoa(giaTri(dong, /^loai giao dich/));
  return {
    tien: docTien(giaTri(dong, /^gia tri giao dich/)), luc: docNgayGio(giaTri(dong, /^thoi gian thuc hien/)),
    noi_dung: giaTri(dong, /^noi dung giao dich/), so_cuoi: cuoi4(giaTri(dong, /^so the/)), loai: 'the',
    chieu: chieuTheoLoai(loai),
  };
}

function docTpbankEbank(dong, tin) {
  const tieuDe = chuanHoa(tin.tieu_de);
  if (/nap tien dien thoai/.test(tieuDe) || HOA_DON.test(tieuDe)) {
    return {
      tien: docTien(giaTri(dong, /^so tien giao dich/)), luc: docNgayGio(giaTri(dong, /^thoi gian thuc hien/)),
      noi_dung: `${/nap tien/.test(tieuDe) ? 'Nạp điện thoại' : 'Hóa đơn'} ${giaTri(dong, /^nha cung cap/)}`.trim(), so_cuoi: cuoi4(giaTri(dong, /^so tai khoan so the/)),
      loai: 'tai_khoan', chieu: 'ra', nhom: 'hoa_don',
    };
  }
  // Rút sổ tiết kiệm: tiền của chính mình về tài khoản, không phải thu nhập. Thư không ghi giờ nên lấy giờ thư.
  return {
    tien: docTien(giaTri(dong, /^so tien (rut goc|goc|tat toan|nhan bang so)/)), luc: null,
    noi_dung: 'Rút sổ tiết kiệm', so_cuoi: cuoi4(giaTri(dong, /^so tai khoan nhan tien/)), loai: 'tai_khoan', chieu: 'vao', nhom: 'noi_bo',
  };
}

function docMomo(dong) {
  const dichVu = giaTri(dong, /^dich vu$/);
  return {
    tien: docTien(giaTri(dong, /^tong cong$/)), luc: docNgayGio(giaTri(dong, /^thoi gian$/)),
    noi_dung: dichVu, so_cuoi: '', loai: 'vi', chieu: 'ra',
    ...(/\b(nap tien (vao )?vi|rut tien)\b/.test(chuanHoa(dichVu)) ? { nhom: 'noi_bo' } : {}),
  };
}

// Địa chỉ người gửi, đọc chặt: chỉ nhận "tên <địa chỉ>" với đúng một cặp ngoặc ở cuối, hoặc địa chỉ trần.
// Tên hiển thị do người gửi tự đặt nên có thể chứa địa chỉ ngân hàng: "<bidvcare@bidv.com.vn>" <ke-gian@vi-du.vn>.
export function diaChiChac(chu) {
  const s = String(chu || '').replace(/"(?:\\.|[^"\\])*"/g, ' ').trim();
  const m = s.match(/^[^<>@]*<([^<>\s,]+@[^<>\s,]+)>$/) || s.match(/^([^\s<>,()]+@[^\s<>,()]+)$/);
  return m ? m[1].toLowerCase() : null;
}

// Tên miền người gửi mà Gmail đã xác thực (DMARC đạt), đọc từ tiêu đề Authentication-Results do Gmail ghi. Không đạt thì ''.
// Bỏ chuỗi trong nháy và chú thích trước khi đọc vì hai phần đó chứa chữ của người gửi.
export function mienXacThuc(tieuDe) {
  const s = String(tieuDe || '').replace(/"(?:\\.|[^"\\])*"/g, '').replace(/\([^()]*\)/g, '');
  const phan = s.split(';').map((p) => p.trim().toLowerCase());
  const dmarc = phan.filter((p) => p.startsWith('dmarc='));
  if (phan[0] !== 'mx.google.com' || dmarc.length !== 1) return '';
  return dmarc[0].match(/^dmarc=pass\s+header\.from=(\S+)$/)?.[1] || '';
}

// Trả null nếu không phải thư báo giao dịch (đi đường cũ); { bo: true } nếu giao dịch không thành công;
// { cho: true } nếu đúng loại thư mà không đọc được số tiền, nội dung hoặc chiều tiền; còn lại là { gd }.
export function docThuGiaoDich(tin) {
  const diaChi = diaChiChac(tin.nguoi_gui);
  const mau = Object.hasOwn(NGUOI_GUI, diaChi || '') ? NGUOI_GUI[diaChi] : null;
  const tieuDe = chuanHoa(tin.tieu_de);
  if (!mau || !mau.tieu_de.test(tieuDe)) return null;
  // Thư đọc thẳng từ Gmail phải qua xác thực của Gmail, không thì là thư giả tên ngân hàng: để ở Hộp tin như thư thường.
  // Thư chuyển tiếp không có kết quả này (mien_xac_thuc không khai), xem SECURITY.md.
  if (tin.mien_xac_thuc !== undefined && tin.mien_xac_thuc !== diaChi.split('@')[1]) return null;
  if (/\b(khong thanh cong|that bai|bi tu choi)\b/.test(tieuDe)) return { bo: true };
  let r = null;
  try { r = mau.doc(cacDong(tin.noi_dung), tin); } catch { r = null; }
  if (r?.bo) return { bo: true };
  if (!r?.tien || !r.noi_dung || !r.chieu) return { cho: true };
  // Giờ trong thư đọc không ra thì lấy giờ nhận thư: thư đến ngay sau giao dịch.
  const luc = r.luc || { ngay: ngayVN(new Date(tin.thoi_diem)), gio: new Date(Date.parse(tin.thoi_diem) + 7 * 3600000).toISOString().slice(11, 16) };
  return {
    gd: {
      ngan_hang: mau.ngan_hang, so_cuoi: r.so_cuoi, loai: r.loai, chieu: r.chieu,
      so_tien: r.tien.so, so_goc: r.tien.goc, tien_te: r.tien.tien_te, ngay: luc.ngay, gio: luc.gio,
      noi_dung: r.noi_dung.slice(0, 200), nhom: r.nhom || null, ma_goc: tin.ma_goc,
    },
  };
}
