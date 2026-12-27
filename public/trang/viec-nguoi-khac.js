// Mục "Của người khác" ở cuối trang Việc: lời nhờ giữa những người khác trong 30 ngày, gập sẵn, mỗi dòng một nút "Của tôi"; dòng máy chưa chắc đứng đầu. Chỉ chủ tổ chức đọc được
// (src/api/de-xuat-tro-ly.js) nên người khác không thấy mục này. Không có dòng nào thì ẩn cả mục.
import { api, h, khungLoi, luc, ngayHienThi, thay, trang } from './chung.js';
import { dongMayLam } from './tro-ly.js';

const chuHan = (v) => (v.han_ngay ? `Hạn ${ngayHienThi(v.han_ngay)}${v.gio_hen ? ` ${v.gio_hen}` : ''}` : '');
// "Mai vừa nhờ", "Mai nhờ 45 phút trước", "Tự nhận làm lúc 09:05 21/12/26". nguoi_nho: null là tự nhận, '' là không rõ ai nhờ.
const chuNho = (v) => {
  const t = luc(v.luc);
  if (v.nguoi_nho === '') return t.endsWith('phút') ? `${t} trước` : t;
  if (t === 'vừa xong') return v.nguoi_nho ? `${v.nguoi_nho} vừa nhờ` : 'Vừa tự nhận làm';
  return `${v.nguoi_nho ? `${v.nguoi_nho} nhờ` : 'Tự nhận làm'} ${t.endsWith('phút') ? `${t} trước` : `lúc ${t}`}`;
};
export const chuPhu = (v) => [v.chua_chac ? 'Có thể là việc của bạn' : '', chuHan(v), chuNho(v)].filter(Boolean).join(' · ');
// Máy chủ trả tối đa 100 dòng. Mục gập sẵn nên tiêu đề nói luôn có mấy dòng cần xem.
export const chuMuc = (ds) => {
  const ngo = ds.filter((v) => v.chua_chac).length;
  return `Của người khác (${ds.length < 100 ? ds.length : 'hiện 100 dòng'})${ngo ? `, ${ngo} việc có thể là của bạn` : ''}`;
};

// khiNhan: gọi sau mỗi lần bấm "Của tôi", kể cả khi lỗi, để trang tải lại các cột việc.
export function veNguoiKhac(khung, khiNhan) {
  const v = trang.viec;
  const nap = async () => {
    try {
      const { viec: ds } = await api('/api/de-xuat-tro-ly/nguoi-khac');
      if (!ds.length) { thay(khung); return; }
      const muc = h('details', { class: 'bang khoi-gap', ...(v.moNguoiKhac ? { open: true } : {}) },
        h('summary', { text: chuMuc(ds) }),
        h('p', { class: 'mo-ta', text: 'Lời nhờ giữa những người khác trong 30 ngày qua, máy đọc từ tin nhắn. Việc nào của bạn thì bấm Của tôi.' }),
        h('ul', { class: 'ds-lich-su-dx' }, ...ds.map((x) => dongMayLam({
          ten: `${x.nguoi_lam}: ${x.tieu_de}`, phu: chuPhu(x), nut: 'Của tôi',
          lam: async () => (await api(`/api/de-xuat-tro-ly/${x.id}/hoan-tac`, { method: 'POST' })).chu,
        }, () => { nap(); khiNhan(); }))));
      muc.addEventListener('toggle', () => { v.moNguoiKhac = muc.open; });
      thay(khung, muc);
    } catch (e) {
      thay(khung, khungLoi(e, nap));
    }
  };
  nap();
}
