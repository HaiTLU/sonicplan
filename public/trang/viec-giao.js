// Việc giao người khác ở trang Việc: ô nhập người được giao, nhãn trên thẻ, và mở khung soạn Zalo có sẵn câu hỏi tiến độ.
// Trang chỉ đặt chữ vào khung soạn; người dùng đọc, sửa rồi tự bấm gửi.
import { api, bao, h, icon, ngayHienThi, thay, trang } from './chung.js';

// Gắn ô "Giao cho" của ngăn sửa việc. Trả hàm lấy dữ liệu lúc lưu: chưa đụng tới hai ô này thì trả rỗng, để lưu tên việc
// từ một danh sách thiếu cột không xóa mất người được giao. Máy chủ tự nối cuộc trò chuyện Zalo theo tên.
let luot = 0;
export function ganOGiao(form, v) {
  const toi = ++luot;
  const oTen = form.elements.giao_cho;
  const oNgay = form.elements.hoi_lai_ngay;
  const goiY = document.getElementById('goi-y-giao');
  const dsTen = document.getElementById('ds-nguoi-giao');
  let goc = v || {};
  let daDoi = false;
  let hen = null;
  const noi = ({ khoa, trung }) => {
    goiY.textContent = khoa ? 'Đã nối với cuộc trò chuyện Zalo này: tới ngày hỏi lại, tin nhắc có nút mở khung soạn.'
      : trung ? 'Có nhiều cuộc trò chuyện Zalo trùng tên này nên chưa nối. Tới ngày vẫn nhắc, bạn tự chọn người để hỏi.'
        : 'Chưa thấy cuộc trò chuyện Zalo trùng tên. Tới ngày vẫn nhắc, kèm câu hỏi soạn sẵn để chép.';
  };
  const ve = () => {
    const ten = oTen.value.trim();
    oNgay.disabled = !ten;
    clearTimeout(hen);
    if (!ten) { goiY.textContent = 'Để trống nếu bạn tự làm.'; return; }
    if (goc.giao_khoa && ten === goc.giao_cho) { noi({ khoa: goc.giao_khoa }); return; }
    goiY.textContent = 'Đang tìm cuộc trò chuyện Zalo trùng tên…';
    hen = setTimeout(() => api(`/api/zalo/tim-khoa?ten=${encodeURIComponent(ten)}`)
      .then((r) => { if (toi === luot && oTen.value.trim() === ten) noi(r); }).catch(() => { if (toi === luot) goiY.textContent = ''; }), 300);
  };
  const dat = () => { oTen.value = goc.giao_cho || ''; oNgay.value = goc.hoi_lai_ngay || ''; ve(); };
  oTen.oninput = () => { daDoi = true; ve(); };
  oNgay.oninput = () => { daDoi = true; };
  dat();
  if (goc.id && !('giao_cho' in goc)) {
    api(`/api/viec/${goc.id}`).then((r) => { if (toi === luot && !daDoi) { goc = r.viec; dat(); } }).catch(() => {});
  }
  api('/api/zalo/hoi-thoai').then((r) => {
    if (toi === luot) thay(dsTen, ...[...new Set((r.ds || []).filter((x) => /:\d+$/.test(x.khoa)).map((x) => x.ten))].slice(0, 200).map((t) => h('option', { value: t })));
  }).catch(() => {});
  return () => {
    const ten = oTen.value.trim() || null;
    if (!daDoi) return {};
    return { giao_cho: ten, hoi_lai_ngay: ten ? oNgay.value || null : null };
  };
}

// Nhãn người được giao trên thẻ việc; bấm là mở khung soạn hỏi tiến độ.
export function nhanGiao(v, hn) {
  if (!v.giao_cho) return null;
  const den = v.trang_thai === 'mo' && v.hoi_lai_ngay && v.hoi_lai_ngay <= hn;
  const chu = `Giao ${v.giao_cho}${v.hoi_lai_ngay ? `, hỏi lại ${ngayHienThi(v.hoi_lai_ngay)}` : ''}`;
  if (v.trang_thai !== 'mo') return h('span', {}, chu);
  return h('button', { class: `nhan-giao${den ? ' den-hen' : ''}`, type: 'button', title: 'Soạn sẵn tin hỏi tiến độ, bạn xem rồi mới gửi', onclick: (ev) => { ev.stopPropagation(); moHoiViec(v.id); } }, icon('gui'), chu);
}

export async function moHoiViec(id) {
  let r;
  try { r = await api(`/api/viec/${id}/nhap-hoi`); } catch (e) { bao(e.message, { loi: true }); return; }
  if (r.khoa) {
    trang.zalo.nhap = { khoa: r.khoa, chu: r.chu };
    const dich = `#zalo/${encodeURIComponent(r.khoa)}`;
    if (location.hash === dich) window.dispatchEvent(new HashChangeEvent('hashchange'));
    else location.hash = dich;
    return;
  }
  try {
    await navigator.clipboard.writeText(r.chu);
    bao(`Đã chép câu hỏi. ${r.giao_cho} chưa nối với cuộc trò chuyện Zalo nào nên bạn mở Zalo và dán.`);
  } catch {
    bao(`${r.giao_cho} chưa nối với Zalo. Câu hỏi: ${r.chu}`, { loi: true });
  }
}
