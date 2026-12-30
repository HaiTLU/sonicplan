// Lịch nhiệt ở trang Hiệu suất (PM chọn 30/12/2026): mỗi ô là một ngày, càng đậm càng nhiều việc xong. Bấm một ô thì mở danh sách việc của ngày đó.
// Phần tính ngày là hàm thuần, kiểm thử bằng node ở test/lich-nhiet.test.js.
import { cotThu, TEN_THU, THU_NGAN, themNgay } from './lich-ngay.js';

const IT_NHAT = 12; // mới có vài tuần dữ liệu thì vẫn vẽ chừng này cột, để lịch không bị cụt
const NHIEU_NHAT = 26;
const COT = 24; // bề ngang nhỏ nhất của một cột kể cả khe: đủ chỗ chạm bằng tay (WCAG 2.5.8)
const NHAN = 28; // cột tên thứ
const HIEN_TRUOC = 6; // số việc hiện ngay, còn lại bấm mới mở
const so = new Intl.NumberFormat('vi-VN');

// Bốn bậc màu: số việc từ bao nhiêu trở lên, và chữ ở chú thích. Mốc cố định nên cùng một màu luôn là cùng số việc.
export const MUC = [[1, '1-2'], [3, '3-5'], [6, '6-9'], [10, '10 trở lên']];
export const mucCua = (n) => MUC.filter(([tu]) => n >= tu).length;

// Các tuần từ cũ tới mới. Ô null là ngày chưa tới; so null là ngày chưa có dữ liệu.
export function tuanLich({ hom_nay: homNay, tu, ds }) {
  const theoNgay = new Map(ds.map((o) => [o.ngay, o.so]));
  const nay = themNgay(homNay, -cotThu(homNay));
  const coTu = tu ? Math.round((Date.parse(nay) - Date.parse(themNgay(tu, -cotThu(tu)))) / 604800000) + 1 : 0;
  const n = Math.min(NHIEU_NHAT, Math.max(IT_NHAT, coTu));
  const tuan = Array.from({ length: n }, (_, i) => {
    const dau = themNgay(nay, 7 * (i - n + 1));
    const ngay = Array.from({ length: 7 }, (_, j) => themNgay(dau, j)).map((d) => (d > homNay ? null : { ngay: d, so: !tu || d < tu ? null : theoNgay.get(d) || 0 }));
    const mung1 = ngay.find((o) => o?.ngay.endsWith('-01'));
    return { dau, ngay, thang: mung1 ? Number(mung1.ngay.slice(5, 7)) : null };
  });
  // Cột đầu cũng cần tên tháng, trừ khi tháng sau bắt đầu ngay cạnh thì hai tên chồng lên nhau.
  if (!tuan.slice(0, 3).some((t) => t.thang)) tuan[0].thang = Number(tuan[0].dau.slice(5, 7));
  return tuan;
}

// Khung hẹp thì bớt tuần cũ, không thu cột nhỏ tới mức khó chạm và không phải cuộn ngang.
export const tuanVua = (tuan, rong) => tuan.slice(-Math.max(1, Math.floor((rong - NHAN) / COT)));
// Số việc của các tuần đang hiện, và ngày có dữ liệu đầu tiên trong đó.
export function tongHien(tuan) {
  const o = tuan.flatMap((t) => t.ngay).filter((x) => x && x.so != null);
  return { tu: o[0].ngay, so: o.reduce((n, x) => n + x.so, 0) };
}
// Danh sách việc của một ngày: cùng điều kiện đếm với số trên ô, trả tối đa 100 việc.
const TOI_DA = 100;
export const duongNgay = (ngay) => `/api/dashboard/details?kind=xong&ngay=${ngay}`;

// Ngày nhận con trỏ khi bấm phím. ds: các ngày đang hiện, theo thứ tự.
const BUOC = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 };
export function oDen(ds, ngay, phim) {
  if (phim === 'Home') return ds[0];
  if (phim === 'End') return ds.at(-1);
  if (!BUOC[phim]) return null;
  const den = themNgay(ngay, BUOC[phim]);
  return den < ds[0] || den > ds.at(-1) ? ngay : den;
}

const ngayDu = (n) => n.split('-').reverse().join('/');
const tenNgay = (n) => `${TEN_THU[cotThu(n)]}, ${ngayDu(n)}`;
const soViec = (n) => (n ? `${so.format(n)} việc xong` : 'không có việc nào xong');

// lich: kết quả của /api/hieu-suat/lich, hoặc { loi } khi không đọc được.
export function bangLich(t, lich, thuLai) {
  const { h, icon, api, thay, xuong } = t;
  const vo = (phu, ...con) => h('section', { class: 'bang hs-lich' },
    h('div', { class: 'bang-dau' }, h('h2', {}, icon('lich'), 'Lịch việc xong'), phu),
    h('div', { class: 'hs-than' }, ...con));
  if (lich.loi) return vo(null, h('p', { class: 'mo-ta', text: `Chưa đọc được lịch: ${lich.loi}` }), h('button', { class: 'nut nut-phu nut-nho', type: 'button', onclick: thuLai }, 'Thử lại'));
  if (!lich.tu) return vo(null, h('p', { class: 'mo-ta', text: 'Chưa có việc nào. Khi có việc xong, mỗi ngày là một ô, càng nhiều việc xong thì ô càng đậm.' }));

  const chiTiet = h('div', { class: 'hs-lich-ct' }, h('p', { class: 'mo-ta', text: 'Chọn một ô để xem các việc đã xong trong ngày đó.' }));
  const nut = new Map(); // ngày -> nút, chỉ các ngày có dữ liệu
  let dangChon = null;

  const veDanhSach = (ds, tong) => {
    const dong = (v) => h('li', {}, h('a', { href: `#viec/${v.id}`, text: v.tieu_de }));
    const ul = h('ul', {}, ...ds.slice(0, HIEN_TRUOC).map(dong));
    const conLai = ds.slice(HIEN_TRUOC);
    const nutHet = conLai.length ? h('button', { class: 'nut nut-phu nut-nho', type: 'button', onclick: () => { const them = conLai.map(dong); ul.append(...them); nutHet.remove(); them[0].firstChild.focus(); } }, `Xem thêm ${so.format(conLai.length)} việc`) : null;
    return [ul, tong > ds.length ? h('p', { class: 'mo-ta', text: `Danh sách này chỉ có ${so.format(ds.length)} việc xong sau cùng.` }) : null, nutHet].filter(Boolean);
  };
  const chon = async (o) => {
    const { ngay } = o;
    if (dangChon) nut.get(dangChon).setAttribute('aria-pressed', 'false');
    dangChon = ngay;
    nut.get(ngay).setAttribute('aria-pressed', 'true');
    const dau = () => h('p', { class: 'hs-lich-ngay', role: 'status' }, h('b', { text: tenNgay(ngay) }), `: ${soViec(o.so)}`);
    if (!o.so) { thay(chiTiet, dau()); return; }
    thay(chiTiet, dau(), xuong(14, '80%'), xuong(14, '65%'), xuong(14, '72%'));
    let con;
    try {
      const { ds } = await api(duongNgay(ngay));
      // Có việc vừa xong hay vừa mở lại từ lúc nạp trang: lấy số mới, để ô, dòng đầu và danh sách khớp nhau.
      if (ds.length < TOI_DA && ds.length !== o.so) { o.so = ds.length; ghiSo(o); ghiTong(); }
      con = veDanhSach(ds, o.so);
    } catch (e) { con = [h('p', { class: 'mo-ta', text: `Chưa đọc được danh sách: ${e.message}` }), h('button', { class: 'nut nut-phu nut-nho', type: 'button', onclick: () => chon(o) }, 'Thử lại')]; }
    if (dangChon === ngay) thay(chiTiet, dau(), ...con); // bấm ô khác trong lúc chờ thì bỏ kết quả này
  };

  const ghiSo = (o) => {
    const b = nut.get(o.ngay);
    const chu = `${tenNgay(o.ngay)}: ${soViec(o.so)}`;
    b.className = `muc-${mucCua(o.so)}`;
    b.textContent = o.so ? so.format(o.so) : '';
    b.setAttribute('aria-label', chu);
    b.setAttribute('data-meo', chu);
    return b;
  };
  const ve = (o) => {
    if (!o) return h('i', {});
    if (o.so == null) return h('i', { class: 'chua-co', 'data-meo': `${tenNgay(o.ngay)}: chưa có dữ liệu` });
    nut.set(o.ngay, h('button', { type: 'button', tabindex: '-1', 'aria-pressed': 'false', 'data-ngay': o.ngay, onclick: () => chon(o) }));
    return ghiSo(o);
  };
  const tuan = tuanLich(lich);
  const cot = tuan.map((t) => h('div', { class: 'tuan' }, h('span', { class: 'thang', 'aria-hidden': 'true', text: t.thang ? `Tháng ${t.thang}` : '' }), ...t.ngay.map(ve)));
  const luoi = h('div', { class: 'hs-lich-luoi', role: 'group', 'aria-label': 'Số việc xong mỗi ngày. Dùng phím mũi tên để đi giữa các ngày, Enter để xem việc.' },
    h('div', { class: 'tuan thu', 'aria-hidden': 'true' }, h('span', { class: 'thang' }), ...THU_NGAN.map((x) => h('span', { text: x }))), ...cot);

  // Cả lịch chỉ là một điểm dừng của phím Tab; phím mũi tên đi giữa các ô.
  const dangHien = () => [...nut].filter(([, b]) => !b.closest('.tuan').hidden).map(([ngay]) => ngay);
  const datTab = (ngay) => nut.forEach((b, k) => b.setAttribute('tabindex', k === ngay ? '0' : '-1'));
  datTab([...nut.keys()].at(-1));
  luoi.addEventListener('focusin', (e) => { if (e.target.dataset.ngay) datTab(e.target.dataset.ngay); });
  luoi.addEventListener('keydown', (e) => {
    const den = e.target.dataset.ngay && !e.ctrlKey && !e.metaKey && !e.altKey && oDen(dangHien(), e.target.dataset.ngay, e.key);
    if (den) { e.preventDefault(); nut.get(den).focus(); }
  });

  let hienTuan = tuan;
  const phu = h('span', { class: 'phu' });
  const ghiTong = () => { const t = tongHien(hienTuan); phu.textContent = `${so.format(t.so)} việc từ ${ngayDu(t.tu)}`; };
  ghiTong();
  const khung = h('div', { class: 'hs-lich-khung' }, luoi,
    h('div', { class: 'hs-lich-chu', 'aria-hidden': 'true' }, h('span', {}, h('i', { class: 'chua-co' }), 'Chưa có dữ liệu'), h('span', {}, h('i', { class: 'muc-0' }), '0 việc'), ...MUC.map(([, chu], i) => h('span', {}, h('i', { class: `muc-${i + 1}` }), chu))));
  new ResizeObserver(([e]) => {
    if (!e.contentRect.width) return; // trang đang ẩn
    hienTuan = tuanVua(tuan, e.contentRect.width);
    const dangDung = luoi.contains(document.activeElement);
    cot.forEach((c, i) => { c.hidden = !hienTuan.includes(tuan[i]); });
    ghiTong();
    const hien = dangHien();
    if (hien.includes(luoi.querySelector('[tabindex="0"]').dataset.ngay)) return;
    datTab(hien.at(-1));
    if (dangDung) nut.get(hien.at(-1)).focus({ preventScroll: true }); // ô đang đứng vừa bị ẩn
  }).observe(khung);

  return vo(phu,
    h('div', { class: 'hs-lich-hai', style: `--tuan:${cot.length}` }, khung, chiTiet),
    h('p', { class: 'mo-ta', text: 'Tính theo ngày bấm Xong, nên hôm nào bấm dồn thì ô đậm hơn. Cuộc hẹn máy tự đóng tính vào ngày hẹn. Không tính việc máy từng tự ghi xong sau nhiều lần dời và việc ghi xong khi dọn dữ liệu.' }));
}
