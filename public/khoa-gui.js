// Khóa nút gửi của biểu mẫu từ lúc gửi tới khi máy chủ trả lời: bấm đúp hay nhấn Enter hai lần chỉ tạo một bản ghi.
export async function khoaGui(form, lam) {
  const nut = form.querySelector('[type="submit"]');
  if (nut.disabled) return;
  nut.disabled = true;
  try { await lam(); } finally { nut.disabled = false; }
}
