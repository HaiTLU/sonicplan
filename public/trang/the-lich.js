// Thẻ Lịch việc ở Tổng quan: xem việc theo tuần hoặc tháng, bấm một ngày thì thấy việc của ngày đó.
import { api, h, homNay, icon, thay } from './chung.js';
import { TEN_THU, THU_NGAN, cotThu, gomTheoNgay, luoiThang, themNgay, themThang } from '../lich-ngay.js';
import { moNganViec } from './viec.js';

const KHOA_KIEU = 'sp.lich.kieu';
const TOI_DA_VIEC = 4;
const ngayDoc = (ngay) => ngay.split('-').reverse().join('/');
const BUOI = { sang: 'Buổi sáng', chieu: 'Buổi chiều', ca_ngay: 'Cả ngày' };

// Lưu xong một việc thì Tổng quan dựng lại cả trang: giữ ngày đang chọn và kiểu xem ở đây để thẻ không nhảy về hôm nay.
const nho = { chon: null, kieu: 'tuan' };
try { if (localStorage.getItem(KHOA_KIEU) === 'thang') nho.kieu = 'thang'; } catch { /* trình duyệt chặn lưu trữ */ }

// layDuAn trả bộ lọc dự án đang chọn ở Tổng quan. Phần tử `el` dùng lại qua các lần tự làm mới nên không mất hiệu ứng.
export function taoTheLich(layDuAn) {
  let luoi = null;
  let theoNgay = new Map();
  let luotTai = 0;
  let daTai = null; // khoảng ngày và bộ lọc dự án của dữ liệu đang có
  let loiTai = null;
  let dauDs = null; // nội dung danh sách đang hiện, giống thì không dựng lại
  let moHet = false;
  const chon = () => nho.chon || homNay();
  const coDuLieu = (ngay) => Boolean(daTai) && daTai.duAn === layDuAn() && ngay >= daTai.tu && ngay <= daTai.den;
  // Đang lọc một dự án thì việc thêm từ thẻ thuộc luôn dự án đó, nếu không lưu xong sẽ không thấy việc vừa thêm.
  const themViec = () => moNganViec(null, { han_ngay: chon(), ...(/^\d+$/.test(layDuAn()) ? { du_an_id: Number(layDuAn()) } : {}) });

  const nutKieu = (ma, nhan) => h('button', { type: 'button', class: 'lich-kieu-nut', dataset: { kieu: ma }, onclick: () => doiKieu(ma) }, nhan);
  const kieu = h('div', { class: 'lich-kieu', role: 'group', 'aria-label': 'Kiểu xem lịch' }, h('span', { class: 'lich-kieu-nen', 'aria-hidden': 'true' }), nutKieu('tuan', 'Tuần'), nutKieu('thang', 'Tháng'));
  const nutLui = h('button', { type: 'button', class: 'lich-nut lich-lui', onclick: () => dich(-1) }, icon('mui-ten'));
  const nutToi = h('button', { type: 'button', class: 'lich-nut', onclick: () => dich(1) }, icon('mui-ten'));
  const nutNay = h('button', { type: 'button', class: 'lich-nay', onclick: () => chonNgay(homNay()) }, 'Hôm nay');
  const so = h('span', { class: 'lich-so' });
  const thu = h('strong', {});
  const thang = h('span', {});
  const oChon = h('span', { class: 'lich-o', 'aria-hidden': 'true' });
  const truot = h('div', { class: 'lich-truot' });
  const khay = h('div', { class: 'lich-khay' },
    h('div', { class: 'lich-thu', 'aria-hidden': 'true' }, ...THU_NGAN.map((t) => h('span', {}, t))),
    h('div', { class: 'lich-cua' }, truot));
  const dsViec = h('div', { class: 'lich-ds' });
  const nutThem = h('button', { type: 'button', class: 'lich-them', onclick: themViec }, icon('cong'), h('span', {}));
  const el = h('div', { class: 'lich' },
    h('div', { class: 'lich-dau' }, kieu, h('div', { class: 'lich-di' }, nutNay, nutLui, nutToi)),
    h('div', { class: 'lich-ngay' }, so, h('div', { class: 'lich-ten' }, thu, thang)),
    khay, dsViec, nutThem);
  truot.addEventListener('keydown', khiPhim);

  const nhanNgay = (ngay) => {
    const o = theoNgay.get(ngay);
    return `${TEN_THU[cotThu(ngay)]} ${ngayDoc(ngay)}${ngay === homNay() ? ', hôm nay' : ''}, ${o?.mo ? `${o.mo} việc còn mở${o.tre ? ', quá hạn' : ''}` : 'không có việc mở'}`;
  };

  function dungLuoi() {
    truot.replaceChildren(oChon, ...luoi.tuan.map((tuan) => h('div', { class: 'lich-tuan' }, ...tuan.map((ngay) => h('button', {
      type: 'button', class: `lich-o-ngay${ngay.slice(0, 7) === luoi.thang ? '' : ' ngoai'}`, dataset: { ngay }, onclick: () => chonNgay(ngay),
    }, h('span', { class: 'lich-o-so' }, String(Number(ngay.slice(8)))), h('span', { class: 'lich-cham' }))))));
  }

  // Cập nhật mọi phần theo ngày đang chọn, không dựng lại lưới để ô nổi trượt được.
  function ve() {
    const ngay = chon();
    const nay = homNay();
    const laTuan = nho.kieu === 'tuan';
    el.dataset.kieu = nho.kieu;
    el.style.setProperty('--so-hang', luoi.tuan.length);
    el.style.setProperty('--hang', luoi.hang);
    el.style.setProperty('--cot', cotThu(ngay));
    so.textContent = String(Number(ngay.slice(8)));
    thu.textContent = TEN_THU[cotThu(ngay)];
    thang.textContent = `Tháng ${Number(ngay.slice(5, 7))}, ${ngay.slice(0, 4)}`;
    nutNay.hidden = ngay === nay;
    nutLui.setAttribute('aria-label', laTuan ? 'Tuần trước' : 'Tháng trước');
    nutToi.setAttribute('aria-label', laTuan ? 'Tuần sau' : 'Tháng sau');
    nutThem.lastChild.textContent = `Thêm việc ngày ${ngayDoc(ngay).slice(0, 5)}`;
    kieu.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.kieu === nho.kieu)));
    truot.querySelectorAll('.lich-tuan').forEach((t, i) => { t.inert = laTuan && i !== luoi.hang; });
    truot.querySelectorAll('.lich-o-ngay').forEach((b) => {
      const d = b.dataset.ngay;
      const o = theoNgay.get(d);
      b.tabIndex = d === ngay ? 0 : -1;
      b.setAttribute('aria-pressed', String(d === ngay));
      b.setAttribute('aria-label', nhanNgay(d));
      if (d === nay) b.setAttribute('aria-current', 'date'); else b.removeAttribute('aria-current');
      b.lastChild.classList.toggle('tre', Boolean(o?.tre));
      b.lastChild.replaceChildren(...Array.from({ length: Math.min(o?.mo || 0, 3) }, () => h('i')));
    });
    veDanhSach(ngay, nay);
  }

  function veDanhSach(ngay, nay) {
    const co = coDuLieu(ngay);
    const ds = (co && theoNgay.get(ngay)?.ds) || [];
    // Tự làm mới 30 giây mà việc không đổi thì để nguyên, người đang đọc hay đang đi bằng phím không bị mất chỗ.
    const dau = JSON.stringify([ngay, nay, moHet, co, loiTai, ds]);
    if (dau === dauDs) return;
    dauDs = dau;
    const dangO = dsViec.contains(document.activeElement) ? document.activeElement.dataset.viec : null;
    dsViec.classList.toggle('mo-het', moHet);
    const baoLoi = loiTai && h('p', { class: 'lich-trong', role: 'alert' }, `Chưa tải được lịch: ${loiTai} `, h('button', { type: 'button', class: 'lich-them-nua', onclick: tai }, 'Thử lại'));
    if (!ds.length) { thay(dsViec, baoLoi || h('p', { class: 'lich-trong' }, co ? 'Chưa có việc nào trong ngày này.' : 'Đang tải việc...')); return; }
    const hien = moHet ? ds : ds.slice(0, TOI_DA_VIEC);
    thay(dsViec, baoLoi, ...hien.map((v) => {
      const xong = v.trang_thai === 'xong';
      const tre = !xong && v.han_ngay < nay;
      const luc = [xong ? 'Đã xong' : tre ? 'Quá hạn' : null, v.gio_hen || BUOI[v.buoi]].filter(Boolean).join(', ');
      return h('button', { type: 'button', class: `lich-viec${xong ? ' xong' : ''}`, dataset: { viec: v.id }, onclick: () => moNganViec(v) },
        h('span', { class: 'lich-viec-ten' }, v.tieu_de),
        h('span', { class: `lich-viec-phu${tre ? ' tre' : ''}` }, [luc, v.du_an_ten || 'Chưa xếp dự án'].filter(Boolean).join(' · ')));
    }), ds.length > hien.length ? h('button', { type: 'button', class: 'lich-them-nua', onclick: () => { moHet = true; veDanhSach(ngay, nay); dsViec.querySelectorAll('.lich-viec')[TOI_DA_VIEC]?.focus(); } }, `Xem thêm ${ds.length - hien.length} việc`) : null);
    if (dangO) dsViec.querySelector(`[data-viec="${dangO}"]`)?.focus({ preventScroll: true });
  }

  async function tai() {
    const luot = ++luotTai;
    const { tu, den } = luoi;
    const duAn = layDuAn();
    try {
      const r = await api(`/api/dashboard/lich?tu=${tu}&den=${den}&du_an=${encodeURIComponent(duAn)}`);
      if (luot !== luotTai) return; // đã sang tháng khác hoặc đổi bộ lọc
      theoNgay = gomTheoNgay(r.viec, r.hom_nay);
      daTai = { tu, den, duAn };
      loiTai = null;
      ve();
    } catch (e) {
      if (luot === luotTai) { loiTai = e.message; ve(); }
    }
  }

  function chonNgay(ngay, { giuFocus = false } = {}) {
    nho.chon = ngay === homNay() ? null : ngay;
    moHet = false;
    const moi = luoiThang(ngay);
    if (moi.thang !== luoi.thang) {
      luoi = moi;
      loiTai = null;
      // Lưới mới thì ô nổi và hàng tuần đứng ngay vào chỗ, không trượt từ vị trí của tháng cũ.
      el.classList.add('khong-truot');
      dungLuoi();
      ve();
      requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('khong-truot')));
      tai();
    } else {
      luoi = moi;
      ve();
    }
    if (giuFocus) truot.querySelector(`[data-ngay="${ngay}"]`)?.focus({ preventScroll: true });
  }
  const dich = (n) => chonNgay(nho.kieu === 'tuan' ? themNgay(chon(), n * 7) : themThang(chon(), n));
  function doiKieu(ma) {
    nho.kieu = ma;
    try { localStorage.setItem(KHOA_KIEU, ma); } catch { /* không lưu được thì thôi */ }
    ve();
  }
  function khiPhim(e) {
    const n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!n || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    chonNgay(themNgay(chon(), n), { giuFocus: true });
  }

  luoi = luoiThang(chon());
  dungLuoi();
  ve();
  return {
    el,
    // Gọi ở mỗi lần Tổng quan làm mới: sang ngày mới mà chưa chọn ngày nào thì lưới theo ngày hôm nay.
    lamMoi() {
      if (daTai && daTai.duAn !== layDuAn()) { theoNgay = new Map(); daTai = null; loiTai = null; ve(); }
      const moi = luoiThang(chon());
      if (moi.thang !== luoi.thang) { luoi = moi; dungLuoi(); ve(); } else if (moi.hang !== luoi.hang) { luoi = moi; ve(); }
      return tai();
    },
  };
}
