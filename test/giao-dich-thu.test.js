// Đọc thư báo giao dịch. Cấu trúc thư lấy từ thư thật ngày 30/12/2026, số tiền, số thẻ, tên và nơi mua đã thay.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chieuTheoLoai, diaChiChac, docNgayGio, docThuGiaoDich, docTien, mienXacThuc } from '../src/giao-dich-thu.js';
import { BIDV } from './thu-ngan-hang-mau.js';

const thu = (nguoiGui, tieuDe, noiDung) => ({ nguon: 'gmail', ma_goc: 'm1', nguoi_gui: nguoiGui, tieu_de: tieuDe, noi_dung: noiDung, thoi_diem: '2026-12-27T17:30:00.000Z' });
const THE = (tien) => `Kính gửi Quý khách,\nSố thẻ:\n470970******9999\nLoại thẻ:\nTPBank Visa Platinum\nThời gian thực hiện giao dịch:\n19/12/2026 12:54:39\nGiá trị giao dịch:\n${tien}\nLoại giao dịch:\nOnline\nNội dung giao dịch:\nGoogle One  650-2530000\nHạn mức thẻ còn lại:\n64,000,000VND`;

test('số tiền: đồng Việt Nam bỏ dấu ngăn nghìn, ngoại tệ giữ số gốc, không đoán', () => {
  assert.deepEqual(docTien('442,000 VND'), { so: 442000, tien_te: 'VND', goc: null });
  assert.equal(docTien('89.000').so, 89000);
  assert.equal(docTien('500,000 ₫ VND').so, 500000);
  assert.deepEqual(docTien('1.00USD'), { so: null, tien_te: 'USD', goc: '1.00' });
  assert.equal(docTien('12.34 VND'), null);
  assert.equal(docTien('0'), null);
  assert.equal(docTien('abc'), null);
});

test('ngày giờ: hai kiểu viết, ngày không có thật thì bỏ', () => {
  assert.deepEqual(docNgayGio('27/12/2026 18:18:40'), { ngay: '2026-12-27', gio: '18:18' });
  assert.deepEqual(docNgayGio('2026-12-15 18:55:22'), { ngay: '2026-12-15', gio: '18:55' });
  assert.equal(docNgayGio('31/02/2026 10:00:00'), null);
});

test('BIDV: đọc đủ, giao dịch hỏng thì bỏ, thiếu trạng thái thì chờ xem', () => {
  const t = (nd, td = 'BIDV - THÔNG BÁO GIAO DỊCH THÀNH CÔNG ACCOUNT PAY') => docThuGiaoDich(thu('<bidvcare@bidv.com.vn>', td, nd));
  const { gd } = t(BIDV());
  assert.deepEqual([gd.ngan_hang, gd.so_cuoi, gd.chieu, gd.so_tien, gd.ngay, gd.gio, gd.noi_dung], ['BIDV', '4321', 'ra', 442000, '2026-12-27', '18:18', "C'EST THU NGHIEM"]);
  assert.deepEqual(t(BIDV('Không thành công')), { bo: true });
  assert.deepEqual(t(BIDV(), 'BIDV - THÔNG BÁO GIAO DỊCH THẺ KHÔNG THÀNH CÔNG'), { bo: true });
  assert.deepEqual(t('thư đổi mẫu'), { cho: true });
  assert.equal(t(BIDV('Thành công', 'Hoan tien/Refund')).gd.chieu, 'vao');
});

test('TPBank: thẻ tiền Việt, thẻ ngoại tệ, nạp điện thoại, rút sổ tiết kiệm', () => {
  const the = (tien) => docThuGiaoDich(thu('tpbank@tpb.com.vn', '[Thông tin thẻ] Thông báo giao dịch thẻ tín dụng TPBank Visa Platinum', THE(tien))).gd;
  assert.deepEqual([the('176,000VND').so_tien, the('176,000VND').so_cuoi, the('176,000VND').loai], [176000, '9999', 'the']);
  assert.deepEqual([the('1.00USD').so_tien, the('1.00USD').so_goc, the('1.00USD').tien_te], [null, '1.00', 'USD']);
  const nap = docThuGiaoDich(thu('ebank@tpb.com.vn', '(TPBank) Nạp tiền điện thoại trả trước thành công!', 'Số tài khoản/Số thẻ nạp:\n0380 1111 222\nNhà cung cấp:\nMobifone\nSố điện thoại:\n0900000000\nSố tiền giao dịch:\n500,000 ₫ VND\nThời gian thực hiện:\n11/12/2026 11:55:41')).gd;
  assert.deepEqual([nap.so_tien, nap.so_cuoi, nap.nhom, nap.noi_dung], [500000, '1222', 'hoa_don', 'Nạp điện thoại Mobifone']);
  const dien = docThuGiaoDich(thu('ebank@tpb.com.vn', '(TPBank) Thanh toán tiền điện thành công!', 'Số tài khoản/Số thẻ:\n0380 1111 222\nNhà cung cấp:\nĐiện lực TP Hà Nội\nMã khách hàng:\nPD0000\nSố tiền giao dịch:\n300,000 VND\nThời gian thực hiện:\n03/03/2026 20:15:12')).gd;
  assert.deepEqual([dien.so_tien, dien.so_cuoi, dien.chieu, dien.nhom, dien.noi_dung, dien.ngay, dien.gio], [300000, '1222', 'ra', 'hoa_don', 'Hóa đơn Điện lực TP Hà Nội', '2026-03-03', '20:15']);
  for (const t of ['(TPBank) Thanh toán thẻ tín dụng thành công!', '(TPBank) Thanh toán hóa đơn thẻ tín dụng thành công!', '(TPBank) Mã OTP xác thực thanh toán hóa đơn', '(TPBank) Đăng ký thanh toán tiền điện tự động thành công!'])
    assert.equal(docThuGiaoDich(thu('ebank@tpb.com.vn', t, 'Số tiền giao dịch:\n300,000 VND')), null, t);
  const rut = docThuGiaoDich(thu('ebank@tpb.com.vn', 'TPBank – Rút gốc một phần sổ tiết kiệm thành công.', 'Số tài khoản nhận tiền:\n03801111222\nSố tiền rút gốc:\n5,000,000 VND\nSố tiền còn lại:\n44,000,000 VND')).gd;
  // Thư không ghi giờ: lấy giờ nhận thư theo giờ Việt Nam (17:30 UTC là 00:30 hôm sau).
  assert.deepEqual([rut.so_tien, rut.chieu, rut.nhom, rut.ngay, rut.gio], [5000000, 'vao', 'noi_bo', '2026-12-28', '00:30']);
});

test('MoMo: phần chữ thường là HTML thô vẫn đọc được', () => {
  const html = '<!DOCTYPE html><html><head><style>.a{color:red}</style></head><body><table><tr>\n<td>Dịch vụ</td>\n<td>Apple Services</td></tr><tr>\n<td>Nguồn tiền</td>\n<td>Ví MoMo</td></tr><tr>\n<td>Thời gian</td>\n<td>2026-12-15 18:55:22</td></tr><tr>\n<td>Số tiền</td>\n<td>89.000</td></tr><tr>\n<td>Tổng cộng</td>\n<td>89.000</td></tr></table></body></html>';
  const { gd } = docThuGiaoDich(thu('MoMo <no-reply@momo.vn>', 'Giao dịch thành công', html));
  assert.deepEqual([gd.so_tien, gd.noi_dung, gd.gio, gd.loai], [89000, 'Apple Services', '18:55', 'vi']);
});

test('thư khác đi đường cũ: sao kê, OTP, quảng cáo, người giả tên ngân hàng', () => {
  assert.equal(docThuGiaoDich(thu('tpbank@tpb.com.vn', 'Thông báo sao kê thẻ tín dụng tháng 12/2026', 'x')), null);
  assert.equal(docThuGiaoDich(thu('ebank@tpb.com.vn', 'Mã OTP của Quý khách', 'x')), null);
  assert.equal(docThuGiaoDich(thu('"bidvcare@bidv.com.vn" <ke-gian@vi-du.vn>', 'BIDV - THÔNG BÁO GIAO DỊCH THÀNH CÔNG', BIDV())), null);
});

test('chiều tiền so theo từ: "khoản" không phải "hoàn", loại lạ thì để người dùng xem', () => {
  for (const l of ['chuyen khoan transfer', 'thanh toan khoan vay loan', 'tru tien tu tai khoan', 'thanh toan khoan phi', 'thanh toan hang hoa dich vu retail', 'online']) assert.equal(chieuTheoLoai(l), 'ra', l);
  for (const l of ['hoan tien refund', 'hoan tra thanh toan', 'hoan phi']) assert.equal(chieuTheoLoai(l), 'vao', l);
  for (const l of ['huy giao dich thanh toan void', 'nhan chuyen khoan', 'chuyen khoan den', 'chuyen tien den incoming transfer', 'payment received', 'nop tien cash deposit', 'hoan tat thanh toan', 'loai moi', '']) assert.equal(chieuTheoLoai(l), null, l);
  assert.deepEqual(docThuGiaoDich(thu('bidvcare@bidv.com.vn', 'BIDV - THÔNG BÁO GIAO DỊCH', BIDV('Thành công', 'Loai moi'))), { cho: true });
});

test('người gửi: tên hiển thị chứa địa chỉ ngân hàng không qua được', () => {
  for (const s of ['<bidvcare@bidv.com.vn>', 'bidvcare@bidv.com.vn', 'BIDV <bidvcare@bidv.com.vn>', '"BIDV, Care" <BIDVcare@bidv.com.vn>']) assert.equal(diaChiChac(s), 'bidvcare@bidv.com.vn', s);
  for (const s of ['"<bidvcare@bidv.com.vn>" <ke@vi-du.vn>', '<bidvcare@bidv.com.vn> <ke@vi-du.vn>', 'ke@vi-du.vn (<bidvcare@bidv.com.vn>)', 'ke@vi-du.vn, <bidvcare@bidv.com.vn>', '"a\\" <bidvcare@bidv.com.vn>" <ke@vi-du.vn>', '']) assert.notEqual(diaChiChac(s), 'bidvcare@bidv.com.vn', s);
});

test('xác thực của Gmail: chỉ nhận dmarc đạt do mx.google.com ghi, chữ người gửi chèn vào không tính', () => {
  const dat = 'mx.google.com; dkim=pass header.i=@momo.vn; spf=pass (google.com: domain of x@momo.vn designates 1.2.3.4 as permitted sender) smtp.mailfrom="bounce+a=gmail.com@momo.vn"; dmarc=pass (p=NONE sp=NONE dis=NONE) header.from=momo.vn';
  assert.equal(mienXacThuc(dat), 'momo.vn');
  assert.equal(mienXacThuc(dat.replace('dmarc=pass', 'dmarc=fail')), '');
  assert.equal(mienXacThuc(dat.replace('mx.google.com', 'mx.ke-gian.vn')), '');
  assert.equal(mienXacThuc('mx.google.com; spf=pass smtp.mailfrom="a; dmarc=pass header.from=momo.vn; b"@ke-gian.vn'), '');
  assert.equal(mienXacThuc(undefined), '');
});

test('MoMo: nạp điện thoại là tiền chi, nạp vào ví là chuyển nội bộ; TPBank báo thẻ không thành công thì bỏ', () => {
  const momo = (dichVu) => docThuGiaoDich(thu('MoMo <no-reply@momo.vn>', 'Giao dịch thành công', `Dịch vụ\n${dichVu}\nThời gian\n2026-12-15 18:55:22\nTổng cộng\n89.000`)).gd.nhom;
  for (const d of ['Nạp tiền Viettel', 'Nạp tiền Vinaphone', 'Nạp tiền Vietnamobile', 'VinaPhone trả sau']) assert.equal(momo(d), null, d);
  for (const d of ['Nạp tiền vào ví', 'Nạp tiền ví MoMo', 'Rút tiền về ngân hàng']) assert.equal(momo(d), 'noi_bo', d);
  assert.deepEqual(docThuGiaoDich(thu('tpbank@tpb.com.vn', 'Thông báo giao dịch thẻ không thành công', THE('176,000VND'))), { bo: true });
});

test('TPBank tất toán sổ tiết kiệm: mẫu thư thật ghi "Số tiền nhận (bằng số)"', () => {
  const { gd } = docThuGiaoDich(thu('<ebank@tpb.com.vn>', 'TPBank – Tất toán sổ tiết kiệm thành công.', 'Số tài khoản nhận tiền:\n03801111222\nSố tài khoản tiết kiệm:\n0380111133Y\nLãi suất áp dụng:\n6.2%/năm\nSố tiền nhận (bằng số):\n5,300,000 VND\nSố tiền nhận (bằng chữ):\nNăm triệu ba trăm nghìn đồng'));
  assert.deepEqual([gd.so_tien, gd.so_cuoi, gd.chieu, gd.nhom], [5300000, '1222', 'vao', 'noi_bo']);
});
