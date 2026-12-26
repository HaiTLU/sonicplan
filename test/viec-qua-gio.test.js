// Nhận ra cuộc hẹn đã qua giờ (src/viec-qua-gio.js). Luật chặt có chủ đích: giấu nhầm một việc phải làm hại hơn bỏ sót một cuộc hẹn.
// Mọi tên việc ở đây là tên giả. Chạy: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gioLaHanChot, henDaQua, laCuocHen } from '../src/viec-qua-gio.js';

const HEN = [
  'Họp giao ban đầu tuần', 'Họp với khoa Tin về lịch học kỳ 2', 'Dự lễ bế giảng khóa 34', 'Tham dự hội thảo chuyển đổi số', 'Gặp anh Bình ở quán Cộng',
  'Ăn trưa với cô Mai', 'Đón con ở trường', 'Đi khám răng', 'Lịch khám bác sĩ da liễu', 'Tập gym với Dũng', 'Tiếp đoàn trường bạn',
  'Tham gia buổi tọa đàm nghề nghiệp', 'Dự sinh nhật cháu An', 'Lịch gặp nhà thầu điện', 'Đi họp phụ huynh lớp 2A', 'Hẹn gặp luật sư Tâm', 'Có mặt ở sân bay',
  'Lên Bộ họp về đề án', 'Đến nhà bác Tư ăn giỗ', 'Họp trao đổi về chương trình đào tạo ngắn hạn', 'Tham dự cuộc họp giao ban khối', '[Zalo] Họp nhóm 3 lúc 9:00',
  'Họp trao đổi về lời mời hợp tác', 'Họp báo cáo tiến độ quý', 'THAM DỰ LỄ KHAI GIẢNG',
];
const VIEC = `Đi rút tiền|Đi photo hồ sơ|Đi trả sách|Đi công chứng giấy tờ|Lên kịch bản|Lên dự toán|Lên khung chương trình|Lên bảng lương|Qua phòng TCKT nộp hồ sơ
Lên phòng HC ký giấy|Đến ngân hàng nộp tiền|Gặp chị Hà xin chữ ký|Họp xong gửi biên bản cho phòng|Hẹn chị Lan chốt ngày họp|Trao đổi về báo giá với NCC|Tiếp cận khách hàng mới
Tập làm slide|Tập đoàn X: gửi báo giá|Dự báo doanh thu quý 1|Dự chi tháng 1|Tham gia đấu thầu|Đến kỳ đóng học phí|Họp: gửi tài liệu cho mọi người|Tham dự hội nghị: đăng ký chỗ
Gặp anh Bình đưa hồ sơ|Lịch họp tuần sau gửi cô Mai|Đi giặt áo vest|Lên mạng tra giá máy chiếu|Qua kho kiểm kê ghế|Đến cửa hàng xem máy in|Ăn trưa: đặt bàn 6 người|Đón đoàn: chuẩn bị xe
Lịch khám sức khỏe: thông báo cho cả phòng|Dự lớp: nộp bài tập 2|Dự toán kinh phí hội thảo|Dự thảo quyết định thành lập ban|Tham gia khảo sát của phòng Khảo thí|Tập hợp hồ sơ ứng viên
Tiếp nhận bàn giao máy tính|Tiếp tục sửa bản dịch|Đi chợ mua đồ cúng|Lên lịch họp với khoa|Lên danh sách khách mời|Gặp bên in chốt mẫu áo|Họp phụ huynh: đóng tiền quỹ
Lịch gặp đối tác: xác nhận giờ|Hẹn gặp chị Thu để lấy hóa đơn|Có mặt để ký biên bản|Tham gia lớp: hoàn thành bài kiểm tra|Đi khám: lấy kết quả xét nghiệm|Gặp thầy Long nhờ viết thư giới thiệu
Họp nhóm 3: tổng hợp ý kiến|Tập với nhóm: quay video gửi thầy|Dự lễ: đặt hoa|Đi công tác: làm giấy đi đường|Đi thăm chị Hoa, mua quà|Họp giao việc cho nhóm|Họp với NCC rồi chốt giá
Đi ăn cưới: chuyển tiền mừng|Nộp báo cáo trước buổi họp|Họp trước 10h để chốt|Gặp cô Mai muộn nhất thứ Sáu|Họp lớp chưa có ngày|Tham dự hội thảo, hạn đăng ký 20/12|Gửi thư mời họp|Chuẩn bị họp giao ban|`.split(/[|\n]/).filter(Boolean);

test('tên cuộc hẹn được nhận ra', () => {
  assert.deepEqual(HEN.filter((t) => !laCuocHen(t)), []);
  assert.equal(laCuocHen('Họp giao ban'.normalize('NFD')), true, 'chữ dạng tách dấu vẫn nhận');
});

test('tên việc phải làm không bao giờ bị nhận là cuộc hẹn', () => {
  assert.ok(VIEC.length >= 60, `cần nhiều mẫu, đang có ${VIEC.length}`);
  assert.deepEqual(VIEC.filter((t) => laCuocHen(t)), []);
  for (const t of ['', null, undefined, '[Zalo]']) assert.equal(laCuocHen(t), false);
});

test('tin gốc ghi "trước" ngay trước giờ hẹn thì giờ đó là hạn chót', () => {
  assert.equal(gioLaHanChot('Anh gửi giúp em trước 17h ngày 25/12 nhé', '17:00'), true);
  assert.equal(gioLaHanChot('Mọi người có mặt trước 8 giờ 30', '08:30'), true);
  assert.equal(gioLaHanChot('Xong trước 5h chiều nhé', '17:00'), true);
  assert.equal(gioLaHanChot('Họp lúc 9h, gửi tài liệu trước 7h', '09:00'), false);
  assert.equal(gioLaHanChot('Trước đây họp 9h', '09:00'), false);
  assert.equal(gioLaHanChot(null, '09:00'), false);
  assert.equal(gioLaHanChot('trước 9h', null), false);
});

// 17:00 giờ Việt Nam ngày 14/12.
const CHIEU = '2026-12-14T10:00:00.000Z';
const viec = (o = {}) => ({ tieu_de: 'Họp giao ban', han_ngay: '2026-12-14', gio_hen: '09:00', buoi: null, nguon: 'zalo', tao_luc: '2026-12-13T02:00:00.000Z', ...o });

test('cuộc hẹn đã qua: có giờ thì qua 30 phút, có buổi thì hết buổi, cả ngày thì hết ngày', () => {
  assert.equal(henDaQua(viec(), CHIEU), true);
  assert.equal(henDaQua(viec({ gio_hen: '16:29' }), CHIEU), true);
  assert.equal(henDaQua(viec({ gio_hen: '16:45' }), CHIEU), false, 'đang diễn ra');
  assert.equal(henDaQua(viec({ gio_hen: '19:00' }), CHIEU), false);
  assert.equal(henDaQua(viec({ gio_hen: '08:00' }), '2026-12-14T01:00:30.000Z'), false, 'bản tin 8h vẫn nêu cuộc họp 8h');
  assert.equal(henDaQua(viec({ gio_hen: null, buoi: 'sang' }), CHIEU), true);
  assert.equal(henDaQua(viec({ gio_hen: null, buoi: 'chieu' }), CHIEU), false);
  assert.equal(henDaQua(viec({ gio_hen: null, buoi: 'chieu' }), '2026-12-14T10:00:01.000Z'), true);
  assert.equal(henDaQua(viec({ gio_hen: null, buoi: 'ca_ngay' }), '2026-12-14T16:59:00.000Z'), false);
  assert.equal(henDaQua(viec({ gio_hen: null, buoi: 'ca_ngay' }), '2026-12-14T17:01:00.000Z'), true);
  assert.equal(henDaQua(viec({ han_ngay: '2026-12-12', tao_luc: '2026-12-11T02:00:00.000Z' }), CHIEU), true, 'hôm trước còn sót');
  assert.equal(henDaQua(viec({ gio_hen: '23:45' }), '2026-12-14T17:10:00.000Z'), false, 'khung 30 phút sang ngày sau');
});

test('không coi là đã qua: việc phải làm, việc không ghi giờ, việc chưa có ngày', () => {
  assert.equal(henDaQua(viec({ tieu_de: 'Nộp báo cáo quý' }), CHIEU), false);
  assert.equal(henDaQua(viec({ gio_hen: null }), '2026-12-20T01:00:00.000Z'), false, 'không ghi giờ thì để ở Quá hạn cho người dùng bấm');
  assert.equal(henDaQua(viec({ han_ngay: null }), CHIEU), false);
  assert.equal(henDaQua(viec({ han_ngay: '2026-02-30' }), CHIEU), false);
  assert.equal(henDaQua(viec({ tin_goc: 'Mọi người có mặt trước 9h' }), CHIEU), false);
});

test('không giấu: việc con, việc đã giao còn hẹn hỏi lại, việc tạo sau giờ hẹn, việc mở lại sau giờ hẹn', () => {
  assert.equal(henDaQua(viec({ viec_cha_id: 5 }), CHIEU), false);
  assert.equal(henDaQua(viec({ giao_cho: 'Lan', hoi_lai_ngay: '2026-12-16' }), CHIEU), false);
  assert.equal(henDaQua(viec({ giao_cho: 'Lan', hoi_lai_ngay: '2026-12-12', hoi_lai_nhac: '2026-12-13' }), CHIEU), true, 'đã nhắc sau ngày hẹn thì hết chờ');
  // Tin tới 14:00 mà hẹn 9:00 cùng ngày: nhiều khả năng máy đọc nhầm ngày, phải để người dùng thấy.
  assert.equal(henDaQua(viec({ tao_luc: '2026-12-14T07:00:00.000Z' }), CHIEU), false);
  assert.equal(henDaQua(viec({ tao_luc: '2026-12-14T03:00:00.000Z' }), CHIEU), true, 'tin tới muộn một giờ vẫn là cuộc hẹn thật');
  assert.equal(henDaQua(viec({ mo_lai_luc: '2026-12-14T05:00:00.000Z' }), CHIEU), false);
  assert.equal(henDaQua(viec({ mo_lai_luc: '2026-12-13T05:00:00.000Z' }), CHIEU), true);
  assert.equal(henDaQua(viec({ mo_lai_luc: '2026-12-14T02:10:00.000Z' }), CHIEU), false, 'mở lại ngay trong lúc họp (9:10) cũng là còn việc');
  // Sự kiện cả ngày: mở lại lúc 23:30 cùng ngày, sau khi máy vừa đóng, thì hôm sau vẫn phải hiện.
  assert.equal(henDaQua(viec({ nguon: 'lich', gio_hen: null, mo_lai_luc: '2026-12-14T16:30:00.000Z' }), '2026-12-15T01:00:00.000Z'), false);
});

test('sự kiện lấy từ Lịch: không cần nhận theo tên, không ghi giờ thì tính hết ngày', () => {
  assert.equal(henDaQua(viec({ tieu_de: 'Bảo vệ luận văn', nguon: 'lich' }), CHIEU), true);
  assert.equal(henDaQua(viec({ tieu_de: 'Ngày hội việc làm', nguon: 'lich_tlu', gio_hen: null }), CHIEU), false);
  assert.equal(henDaQua(viec({ tieu_de: 'Ngày hội việc làm', nguon: 'lich_tlu', gio_hen: null }), '2026-12-15T01:00:00.000Z'), true);
});

test('chờ thêm vài giờ sau khi kết thúc (dùng cho bước tự đóng)', () => {
  assert.equal(henDaQua(viec({ gio_hen: '15:00' }), CHIEU, 3), false);
  assert.equal(henDaQua(viec({ gio_hen: '13:00' }), CHIEU, 3), true);
});
