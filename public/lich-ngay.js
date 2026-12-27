// Tính ngày cho thẻ Lịch việc: hàm thuần, không chạm trang, để kiểm thử bằng node.
// Mọi ngày là chuỗi YYYY-MM-DD, tính theo UTC nên không lệch múi giờ của trình duyệt.
const MS_NGAY = 86400000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const ms = (ngay) => Date.parse(`${ngay}T00:00:00Z`);

export const TEN_THU = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ nhật'];
export const THU_NGAN = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

// 0 là thứ Hai, 6 là Chủ nhật.
export const cotThu = (ngay) => (new Date(ms(ngay)).getUTCDay() + 6) % 7;
export const themNgay = (ngay, n) => iso(ms(ngay) + n * MS_NGAY);

// Sang tháng khác giữ số ngày; tháng đích ngắn hơn thì lấy ngày cuối tháng (31/01 thêm 1 tháng là 28/02 hoặc 29/02).
export function themThang(ngay, n) {
  const [nam, thang, so] = ngay.split('-').map(Number);
  const cuoi = new Date(Date.UTC(nam, thang - 1 + n + 1, 0)).getUTCDate();
  return iso(Date.UTC(nam, thang - 1 + n, Math.min(so, cuoi)));
}

// Các tuần (thứ Hai tới Chủ nhật) phủ hết tháng chứa ngày này, kèm vị trí tuần của ngày đó.
export function luoiThang(ngay) {
  const [nam, thang] = ngay.split('-').map(Number);
  const dau = iso(Date.UTC(nam, thang - 1, 1));
  const cuoi = iso(Date.UTC(nam, thang, 0));
  const batDau = themNgay(dau, -cotThu(dau));
  const soTuan = Math.ceil((cotThu(dau) + Number(cuoi.slice(8))) / 7);
  const tuan = Array.from({ length: soTuan }, (_, i) => Array.from({ length: 7 }, (_, j) => themNgay(batDau, i * 7 + j)));
  return { thang: ngay.slice(0, 7), tuan, tu: batDau, den: tuan.at(-1)[6], hang: tuan.findIndex((t) => t.includes(ngay)) };
}

// Gom việc theo ngày hạn: số việc còn mở, có việc quá hạn không, và danh sách để hiện.
export function gomTheoNgay(ds, homNay) {
  const ra = new Map();
  for (const v of ds) {
    if (!ra.has(v.han_ngay)) ra.set(v.han_ngay, { mo: 0, tre: false, ds: [] });
    const o = ra.get(v.han_ngay);
    o.ds.push(v);
    if (v.trang_thai === 'mo') { o.mo++; o.tre = v.han_ngay < homNay; }
  }
  return ra;
}
