// Thư BIDV mẫu dùng chung: cấu trúc như thư thật, số và tên đã thay.
export const BIDV = (trangThai = 'Thành công', loai = 'Thanh toan hang hoa, dich vu/Retail') => `Thông báo giao dịch thành công\r\n   \n  Ngày thông báo: 27/12/2026\n Date
Thẻ số hóa/Digital Card\n      \r\n     1234xx5678\nTài khoản dịch vụ thanh toán di động/Mobile Payment\r\n     Account\n   ******4321\nTên khách hàng/Customer Name\n NGUYEN VAN A
Giao dịch/Transaction Type\n  ${loai}\nSố tiền giao dịch gốc/Original Amount\n 442,000 VND\nTrạng thái giao dịch/Transaction Status\n ${trangThai}
Vào lúc/Time\n 27/12/2026 18:18:40\nTại/At\n C'EST THU NGHIEM\nMã giao dịch/Approval Code\n 111222`;
