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
  // Gần giống các ca nhầm ở danh sách VIEC dưới đây, nhưng đúng là cuộc hẹn.
  'Lên phòng 902 họp BGH', 'Lên nhà bà ngoại ăn cơm', 'Lên tầng 10 dự lễ khánh thành', 'Lên Viettel gặp chị Hoa', 'Lên Sở họp dự án khu mới', 'Lên gặp cô hiệu trưởng',
  'Lên Bộ làm việc và ăn trưa với Vụ', 'Qua khoa Tin dự giờ thầy Nam', 'Qua Sở làm việc và gặp anh Bình', 'Qua nhà bác Tư ăn giỗ', 'Qua chỗ anh Sơn lúc 17:30',
  'Đến hội trường dự lễ trao bằng', 'Đến quán Cộng gặp nhóm dự án', 'Đi xe cơ quan đến Bộ Giáo dục và Đào tạo', 'Gặp chị Thu ở phòng Đào tạo', 'Đón đoàn ở công ty vận tải Sao Mai',
  'Họp về đổi mới sáng tạo', 'Họp viết hướng dẫn ra đề', 'Họp bố trí nhân sự học kỳ 2', 'Họp BGH: dự án khu mới', 'Họp nhóm, có mặt đủ', 'Tham dự hội thảo viết bài báo quốc tế',
  'Invitation: Họp tuần @ Mon Dec 28', '[Gấp] Họp BGH',
  // Tên mở đầu bằng chính sự kiện.
  'Giao ban tuần', 'Làm việc với Viettel', 'Làm việc với khoa Tin về hợp đồng', 'Buổi làm việc với đoàn trường bạn', 'Hội thảo AI trong giáo dục', 'Hội nghị cán bộ viên chức', 'Tọa đàm khởi nghiệp',
  'Phỏng vấn ứng viên trợ giảng', 'Coi thi giữa kỳ ca 2', 'Zoom với nhóm Nhật', 'Meeting với đối tác', 'Seminar bộ môn Toán', 'Workshop thiết kế dịch vụ', 'Lễ ký kết với Viettel', 'Lễ tốt nghiệp khóa 34',
  'Tập huấn phần mềm chấm công', 'Đá bóng với khoa Tin', 'Tham gia đá bóng giải sinh viên', 'Qua phòng anh Sơn lúc 10:00', 'Lên tầng 5 lúc 14h', 'Họp ký kết với Viettel',
];
const VIEC = `Đi rút tiền|Đi photo hồ sơ|Đi trả sách|Đi công chứng giấy tờ|Lên kịch bản|Lên dự toán|Lên khung chương trình|Lên bảng lương|Qua phòng TCKT nộp hồ sơ
Lên phòng HC ký giấy|Đến ngân hàng nộp tiền|Gặp chị Hà xin chữ ký|Họp xong gửi biên bản cho phòng|Hẹn chị Lan chốt ngày họp|Trao đổi về báo giá với NCC|Tiếp cận khách hàng mới
Tập làm slide|Tập đoàn X: gửi báo giá|Dự báo doanh thu quý 1|Dự chi tháng 1|Tham gia đấu thầu|Đến kỳ đóng học phí|Họp: gửi tài liệu cho mọi người|Tham dự hội nghị: đăng ký chỗ
Gặp anh Bình đưa hồ sơ|Lịch họp tuần sau gửi cô Mai|Đi giặt áo vest|Lên mạng tra giá máy chiếu|Qua kho kiểm kê ghế|Đến cửa hàng xem máy in|Ăn trưa: đặt bàn 6 người|Đón đoàn: chuẩn bị xe
Lịch khám sức khỏe: thông báo cho cả phòng|Dự lớp: nộp bài tập 2|Dự toán kinh phí hội thảo|Dự thảo quyết định thành lập ban|Tham gia khảo sát của phòng Khảo thí|Tập hợp hồ sơ ứng viên
Tiếp nhận bàn giao máy tính|Tiếp tục sửa bản dịch|Đi chợ mua đồ cúng|Lên lịch họp với khoa|Lên danh sách khách mời|Gặp bên in chốt mẫu áo|Họp phụ huynh: đóng tiền quỹ
Lịch gặp đối tác: xác nhận giờ|Hẹn gặp chị Thu để lấy hóa đơn|Có mặt để ký biên bản|Tham gia lớp: hoàn thành bài kiểm tra|Đi khám: lấy kết quả xét nghiệm|Gặp thầy Long nhờ viết thư giới thiệu
Họp nhóm 3: tổng hợp ý kiến|Tập với nhóm: quay video gửi thầy|Dự lễ: đặt hoa|Đi công tác: làm giấy đi đường|Đi thăm chị Hoa, mua quà|Họp giao việc cho nhóm|Họp với NCC rồi chốt giá
Lên hồ sơ dự án|Lên kinh phí dự án nghiên cứu|Lên timeline dự án|Lên tờ trình dự toán khóa 35|Lên hồ sơ dự thầu|Lên tài liệu họp giao ban|Lên biên bản họp giao ban|Lên slide họp BGH
Lên KH họp BGH|Lên thiệp chúc mừng năm mới|Lên thực đơn ăn trưa cho đoàn|Lên hồ sơ khám sức khỏe|LÊN HỒ SƠ DỰ ÁN|Lên bộ câu hỏi dự thi|Qua phòng dự án đối chiếu số liệu
Đến ngân hàng mở tài khoản dự án|Lên cơ quan làm slide họp giao ban|Lên văn phòng viết biên bản họp|Qua phòng Khảo thí xem danh sách dự thi|Đến văn phòng làm tờ trình dự toán
Gặp phòng TCKT quyết toán kinh phí|Gặp thầy Bình kí tờ trình|Gặp bảo vệ mượn chìa khóa|Gặp anh Dũng xử lý lỗi máy chủ|Gặp học viên thu học phí|Gặp chị Lan bàn giao tài sản
Gặp sự cố máy chiếu phòng 302|Gặp lỗi khi xuất điểm|Đi gặp phòng Đào tạo đối chiếu danh sách|Đón đoàn: bố trí xe 16 chỗ|Tiếp khách: dọn phòng họp|Tham dự thầu gói thiết bị
Tham dự hội thảo: viết bài tham luận|Họp BGH: làm slide|Họp BGH, viết biên bản|Họp giao ban và viết báo cáo tuần|Dự lớp bồi dưỡng: viết bài thu hoạch|HỌP GIAO BAN: LÀM SLIDE
Invitation to review: Manuscript 118|Invitation to submit full paper|Invitation letter cho khách mời|[Chuẩn bị] Họp BGH|[Soạn slide] Họp giao ban|[Hạn 17h] Gặp chị Hà|[Nộp bài] Tham dự hội thảo
Đi ăn cưới: chuyển tiền mừng|Nộp báo cáo trước buổi họp|Họp trước 10h để chốt|Gặp cô Mai muộn nhất thứ Sáu|Họp lớp chưa có ngày|Tham dự hội thảo, hạn đăng ký 20/12|Gửi thư mời họp|Chuẩn bị họp giao ban
Họp BGH: trình đề án|Hội thảo: bản nháp đầy đủ|Hội thảo quốc tế: rà soát trích dẫn|Hội thảo khoa học - bài tham luận|Hội nghị khách hàng: danh sách khách|Giao ban: số liệu tuyển sinh|Làm việc với kế toán quyết toán khóa 34
Làm việc với Lan: gửi hợp đồng|Phỏng vấn: soạn câu hỏi|Phỏng vấn ứng viên, chốt danh sách|Tập huấn: làm slide|Coi thi: nộp danh sách cán bộ|Lễ tốt nghiệp: đặt hoa|Lễ tân khách sạn|Meeting minutes tuần 3|Workshop: thuê hội trường
Buổi họp tới gửi tài liệu|Buổi sáng dọn kho|Lên phòng HC ký giấy lúc 10h|Qua ngân hàng rút tiền lúc 9h|Seminar bộ môn, viết tóm tắt
Họp khoa: viết biên bản|Họp: ghi biên bản|Họp giao ban: làm slide báo cáo|Họp dự án: xem lại hợp đồng|Dự hội thảo: viết bài tham luận|Tham dự hội nghị, viết báo cáo|Họp phụ huynh: tạm ứng tiền quỹ
Đi công tác: thuê xe|Đón đoàn: dọn phòng họp|Gặp anh Bình, ghi biên bản|Họp online: tạo link Zoom|Gặp chị Thu thu tiền quỹ|Tham dự hội thảo và viết báo cáo thu hoạch|Họp khoa và ghi biên bản`.split(/[|\n]/).filter(Boolean);

test('tên cuộc hẹn được nhận ra', () => {
  assert.deepEqual(HEN.filter((t) => !laCuocHen(t)), []);
  assert.equal(laCuocHen('Họp giao ban'.normalize('NFD')), true, 'chữ dạng tách dấu vẫn nhận');
});

test('tên việc phải làm không bao giờ bị nhận là cuộc hẹn', () => {
  assert.ok(VIEC.length >= 60, `cần nhiều mẫu, đang có ${VIEC.length}`);
  assert.deepEqual(VIEC.filter((t) => laCuocHen(t)), []);
  for (const t of ['', null, undefined, '[Zalo]']) assert.equal(laCuocHen(t), false);
});

// Danh sách viết tay, không lấy từ src: xóa nhầm chữ nào khỏi luật là biết ngay.
const tach = (chu) => chu.split(/[|\n]/);
const DONG_TU = tach(`nộp|lấy|ký|kí|gửi|trả|nhận|rút|mua|xin|photo|in|công chứng|chuẩn bị|soạn|lập|chốt|đăng ký|hoàn thành|hoàn thiện|thanh toán|bảo dưỡng|sửa|đổi|duyệt|kiểm tra|rà soát|rà|tổng hợp|cập nhật
xác nhận|phản hồi|báo|nhắn|gọi|hỏi|nhờ|đặt|đưa|chuyển|tìm|bổ sung|điền|đăng|theo dõi|xong|rồi|đóng|giao|lùi|dời|huỷ|hủy|mang|nhắc|mời|thông báo`);
const DONG_TU_NHOM_GAP = tach(`viết|ghi|làm|xem|quyết toán|hoàn ứng|tạm ứng|thanh lý|đối chiếu|đối soát|mượn|thuê|cài|lắp|tắt|dọn|xử lý|khắc phục|giải quyết|scan|chọn|bố trí|sắp xếp|chỉnh|so sánh|góp ý|cung cấp|liên hệ
tóm tắt|book|chụp ảnh|thu tiền|thu học phí|thu phí|thu nợ|thu lại|thu hồi|trình hồ sơ|trình văn bản|trình ký|trình duyệt|mở tài khoản|mở lớp|mở thẻ|mở khóa|kiểm kê|kiểm đếm|tải|tạo`);
const DONG_TU_SAU_DAU = tach(`viết|ghi|làm|xem|đọc|hoàn ứng|tạm ứng|tạo|tải|scan|thu tiền|thu học phí|thu phí|thu quỹ|bố trí|sắp xếp|dựng|tính|xử lý|dọn|thuê|book|chọn|quay|up|liên hệ|góp ý|tóm tắt|cài|chỉnh|dịch|cung cấp|so sánh|thiết kế
phân ca|phân công|nhập|thay|thêm|đánh giá|tra cứu|review|trình`);
const CHU_HAN = tach('trước|trc|truoc|hạn|hạn chót|hạn cuối|muộn nhất|chậm nhất|không quá|deadline|đến kỳ|chưa');

test('mỗi động từ việc, mỗi chữ hạn chót tự nó đã đủ chặn', () => {
  const ten = [
    ...DONG_TU.flatMap((d) => [`Họp khoa: ${d} hồ sơ`, `Gặp cô Mai ${d} hồ sơ`, `Hội thảo ${d} hồ sơ`]),
    ...DONG_TU_NHOM_GAP.flatMap((d) => [`Gặp cô Mai ${d} hồ sơ`, `Hội thảo ${d} hồ sơ`]),
    ...DONG_TU_SAU_DAU.flatMap((d) => [`Họp khoa: ${d} hồ sơ`, `Họp khoa, ${d} hồ sơ`]),
    ...CHU_HAN.flatMap((h) => [`Họp khoa ${h} 20/12`, `Gặp cô Mai ${h} 20/12`, `Hội thảo ${h} 20/12`]),
    ...['Chuẩn bị', 'Soạn', 'Nộp', 'Gửi', 'Làm', 'Viết', 'In', 'Đăng ký'].map((n) => `[${n}] Họp khoa`),
  ];
  assert.deepEqual(ten.filter((t) => laCuocHen(t)), []);
});

test('tin gốc ghi "trước" ngay trước giờ hẹn thì giờ đó là hạn chót', () => {
  assert.equal(gioLaHanChot('Anh gửi giúp em trước 17h ngày 25/12 nhé', '17:00'), true);
  assert.equal(gioLaHanChot('Anh gặp cô Mai trước 8 giờ 30', '08:30'), true);
  assert.equal(gioLaHanChot('Xong trước 5h chiều nhé', '17:00'), true);
  assert.equal(gioLaHanChot('Họp lúc 9h, gửi tài liệu trước 7h', '09:00'), false);
  assert.equal(gioLaHanChot('Trước đây họp 9h', '09:00'), false);
  assert.equal(gioLaHanChot(null, '09:00'), false);
  assert.equal(gioLaHanChot('trước 9h', null), false);
});

test('giờ diễn ra: tin còn nhắc giờ đó mà không kèm chữ "trước", hoặc chỉ dặn có mặt trước giờ', () => {
  for (const [t, gio] of [
    ['Kính mời thầy dự họp giao ban lúc 8h ngày 14/12 tại A501, đề nghị có mặt trước 8h.', '08:00'],
    ['Họp nhóm 14h chiều mai, gửi tài liệu trước 14h nhé', '14:00'],
    ['7h30 họp phụ huynh, anh đến trước 7h15 nhé', '07:30'],
    ['Mọi người có mặt trước 15h tại hội trường', '15:00'],
    ['Đoàn tập trung trước 6h ở cổng trường', '06:00'],
  ]) assert.equal(gioLaHanChot(t, gio), false, t);
  assert.equal(gioLaHanChot('Anh gặp chị Hà trước 17h, sau 18h chị ấy về', '17:00'), true, 'giờ khác không tính');
  assert.equal(gioLaHanChot('nộp trước 14/12, gặp cô trước 14h', '14:00'), true, 'ngày tháng không phải giờ');
});

test('hạn chót viết cách khác cũng nhận: trc, chậm nhất, muộn nhất, hạn, deadline, không quá', () => {
  for (const t of ['A gặp cô Hoa trc 17h nhé', 'gặp chị ấy truoc 17h', 'chậm nhất 17h', 'chậm nhất là 17h', 'muộn nhất vào 17h', 'hạn 17h chiều nay', 'Hạn: 17h', 'hạn chót 17h', 'deadline 17h', 'Deadline: 17:00',
    'không quá 17h', 'trước 17.00', 'trước tầm 17h', 'trước 17h30', 'trước 17 giờ', 'gặp cô trước lúc 17h', 'gặp cô trước khoảng 17 giờ', 'gặp cô trước 17:00', 'gặp cô trước 17g',
    'Gửi tài liệu trước 7h, gặp cô trước 17h', 'gặp cô trước 17 giờ'.normalize('NFD')]) assert.equal(gioLaHanChot(t, '17:00'), true, t);
  // Số giờ của việc khác, hoặc không phải giờ, thì không tính.
  for (const [t, gio] of [['gửi tài liệu trước 21h tối nay', '09:00'], ['đăng ký trước 22h thứ Năm', '10:00'], ['báo trước 2 hôm', '14:00'], ['trước 2 giảng viên phản biện', '14:00'], ['nộp trước 14.12', '14:00'],
    ['trước ngày 9', '09:00'], ['đến trước 15p', '15:00'], ['Khóa ngắn hạn 9h khai giảng', '09:00']]) assert.equal(gioLaHanChot(t, gio), false, t);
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
  assert.equal(henDaQua(viec({ tin_goc: 'Anh họp xong với nhóm trước 9h nhé' }), CHIEU), false);
  assert.equal(henDaQua(viec({ tin_goc: 'Mời thầy họp lúc 9h, có mặt trước 9h' }), CHIEU), true);
  // Việc chỉ ghi buổi mà tin gốc ghi "trước sáng nay" thì buổi đó là hạn chót.
  assert.equal(henDaQua(viec({ tieu_de: 'Gặp bác Tư', gio_hen: null, buoi: 'sang', tin_goc: 'Anh gặp bác Tư trước trưa nay nhé' }), CHIEU), false);
  assert.equal(henDaQua(viec({ tieu_de: 'Gặp bác Tư', gio_hen: null, buoi: 'sang', tin_goc: 'Sáng nay anh gặp bác Tư nhé, hôm trước bác nhắc' }), CHIEU), true);
});

test('AI đã xếp là việc AI làm hoặc AI chuẩn bị thì không phải cuộc hẹn, dù tên trông giống', () => {
  assert.equal(henDaQua(viec({ nhom: 'claude_tu_lam' }), CHIEU), false);
  assert.equal(henDaQua(viec({ nhom: 'claude_chuan_bi' }), CHIEU), false);
  assert.equal(henDaQua(viec({ nhom: 'anh_tu_lam' }), CHIEU), true);
  assert.equal(henDaQua(viec({ nguon: 'lich', nhom: 'claude_chuan_bi' }), CHIEU), true, 'sự kiện từ Lịch thì luôn là cuộc hẹn');
});

test('không giấu: việc con, việc đã giao còn hẹn hỏi lại, việc tạo sau giờ hẹn, việc mở lại sau giờ hẹn', () => {
  assert.equal(henDaQua(viec({ viec_cha_id: 5 }), CHIEU), false);
  assert.equal(henDaQua(viec({ giao_cho: 'Lan', hoi_lai_ngay: '2026-12-16' }), CHIEU), false);
  assert.equal(henDaQua(viec({ giao_cho: 'Lan', hoi_lai_ngay: '2026-12-14', hoi_lai_nhac: '2026-12-14' }), CHIEU), false, 'sáng nay vừa nhắc thì mai còn nhắc lần cuối');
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
