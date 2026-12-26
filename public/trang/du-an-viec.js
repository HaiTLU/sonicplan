// Ô chọn dự án ở ngăn thêm, sửa việc. Danh sách dự án có thể chưa tải xong, tải lỗi hoặc đã cũ:
// khi đó ô vẫn giữ dự án đang có của việc, và lưu việc không gửi du_an_id để khỏi ghi đè trống.
// Dự án đã ngừng nhận việc chỉ còn trong danh sách khi việc đang ở đó.
export const duAnDeChon = (ds, dangCo) => ds.filter((d) => !d.ngung_luc || d.id === dangCo);
export const tenDuAn = (d) => (d.ngung_luc ? `${d.ten} (đã ngừng)` : d.ten);
export const DA_NGUNG = 'Dự án đã ngừng nhận việc mới. Việc đang có giữ nguyên.';
export const DA_NHAN_LAI = 'Dự án nhận việc trở lại.';
let luot = 0;

// goc: mã dự án lúc mở ngăn. tai: hàm tải danh sách, chỉ gọi khi ds trống. Trả về hàm lấy phần { du_an_id } cần gửi.
export function ganOChonDuAn(chon, { goc, ds, tai, laSua, h, thay }) {
  const toi = ++luot;
  const ma = goc ? Number(goc) : null;
  const ve = (d, chu = 'Dự án hiện tại') => {
    thay(chon,
      h('option', { value: '', text: 'Chưa xếp dự án' }),
      ma && !d.some((x) => x.id === ma) ? h('option', { value: String(ma), text: chu }) : null,
      ...duAnDeChon(d, ma).map((x) => h('option', { value: String(x.id), text: tenDuAn(x) })));
    chon.value = ma ? String(ma) : '';
  };
  ve(ds);
  chon.disabled = !ds.length;
  chon.title = '';
  if (!ds.length) {
    chon.title = 'Đang tải danh sách dự án';
    // Mở sang việc khác rồi thì bỏ kết quả của lượt trước.
    tai().then((d) => { if (toi === luot) { ve(d); chon.disabled = false; chon.title = ''; } })
      .catch(() => { if (toi === luot) chon.title = `Chưa tải được danh sách dự án.${ma ? ' Lưu việc vẫn giữ dự án đang có.' : ''} Đóng rồi mở lại để tải lại.`; });
  }
  return () => {
    const moi = chon.value ? Number(chon.value) : null;
    return laSua && moi === ma ? {} : { du_an_id: moi };
  };
}
