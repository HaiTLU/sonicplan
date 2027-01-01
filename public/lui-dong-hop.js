// Hộp thoại (ngăn việc, bảng Ctrl K, xem tệp...) và nút lùi của trình duyệt.
// Mở hộp thì thêm một mục vào lịch sử, nên lần lùi đầu chỉ đóng hộp, trang phía sau đứng yên.
// Mọi chỗ gọi hop.showModal() phải gọi tiếp luiThiDong(hop). Sửa địa chỉ mà không thêm mục lịch sử thì gọi suaDiaChi, không gọi thẳng history.replaceState.

let so = Date.now(); // tăng dần, luôn lớn hơn số của lần mở trang trước còn nằm trong lịch sử
const dangMo = []; // { hop, so }, hộp trên cùng ở cuối
let viTri = 0; // số thứ tự của mục lịch sử đang đứng, để biết người dùng đang lùi hay tiến
let cuoi = 0; // số thứ tự của mục cuối lịch sử
let diaChi; // địa chỉ của mục đang đứng

// Ghi vị trí vào chính mục đang đứng, tải lại trang vẫn đọc được.
function ghiViTri(url = '') {
  history.replaceState({ ...history.state, viTri, cuoi }, '', url);
  diaChi = location.href;
}
export const suaDiaChi = ghiViTri;

export function luiThiDong(hop) {
  const muc = { hop, so: ++so };
  dangMo.push(muc);
  cuoi = ++viTri;
  history.pushState({ hop: muc.so, viTri, cuoi }, '');
  // Đóng bằng nút, Esc hay bấm ra ngoài thì bỏ mục vừa thêm. Đã sang trang khác hoặc mở hộp khác thì mục đó nằm giữa lịch sử, theoLichSu bước qua khi đi tới.
  hop.addEventListener('close', () => {
    dangMo.splice(dangMo.indexOf(muc), 1);
    if (history.state?.hop === muc.so) history.back();
  }, { once: true });
}

// Hộp nào mở sau mục lịch sử đang đứng thì đóng. Đứng ở mục của một hộp đã đóng thì đi tiếp một bước theo chiều đang đi,
// không để lần bấm nào trông như không chạy; hết đường tiến thì lùi lại.
function theoLichSu({ state }) {
  const truoc = viTri;
  if (state?.viTri !== undefined) viTri = state.viTri;
  else if (location.href !== diaChi) cuoi = ++viTri; // vừa sang mục mới; bấm liên kết trùng địa chỉ đang đứng thì trình duyệt thay mục cũ, số giữ nguyên
  ghiViTri();
  const dang = state?.hop || 0;
  for (const m of [...dangMo].reverse()) if (m.so > dang) m.hop.close();
  if (dang && !dangMo.some((m) => m.so === dang)) history.go(viTri > truoc && viTri < cuoi ? 1 : -1);
}
export function batLuiDong() {
  ({ viTri = 0, cuoi = viTri } = history.state || {});
  ghiViTri();
  addEventListener('popstate', theoLichSu);
  if (history.state.hop) history.back(); // tải lại trang lúc hộp đang mở: hộp không còn
}
