// Nhận ra cuộc hẹn đã qua giờ (src/viec-qua-gio.js). Luật chặt có chủ đích: giấu nhầm một việc phải làm hại hơn bỏ sót một cuộc hẹn.
// Mọi tên việc ở đây là tên giả. Chạy: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coTheLaHen, gioLaHanChot, henDaQua, laCuocHen, laHanChot } from '../src/viec-qua-gio.js';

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
  // Sau dấu câu hoặc chữ "và" là nơi chốn, giờ giấc, người dự, việc cùng loại hoặc tên riêng.
  'Họp khoa, phòng 302', 'Họp giao ban: sáng thứ hai', 'Họp tổ, cô lan, thầy minh', 'Dự lễ khai giảng, hội trường A', 'Invitation: ABC x Truong Mau: Khởi động', 'Họp tại Hà Nội với BGH, TCKT và Lan',
  'Tập cùng anh Bình và cô Mai lúc 17:30', 'Họp về hệ thống dạy và học tiếng Anh', 'Họp với Minh Tran và Lan Anh Vu', 'Họp với khoa Tin và khoa Toán', 'Họp về kết quả tháng trước', 'Họp khoa: 14h tại tầng 5', 'HỌP KHOA, PHÒNG 302',
  // Tên mở đầu bằng chính sự kiện.
  'Giao ban tuần', 'Làm việc với Viettel', 'Làm việc với khoa Tin về hợp đồng', 'Buổi làm việc với đoàn trường bạn', 'Hội thảo AI trong giáo dục', 'Hội nghị cán bộ viên chức', 'Tọa đàm khởi nghiệp',
  'Phỏng vấn ứng viên trợ giảng', 'Coi thi giữa kỳ ca 2', 'Zoom với nhóm Nhật', 'Meeting với đối tác', 'Seminar bộ môn Toán', 'Workshop thiết kế dịch vụ', 'Lễ ký kết với Viettel', 'Lễ tốt nghiệp khóa 34',
  'Tập huấn phần mềm chấm công', 'Đá bóng với khoa Tin', 'Tham gia đá bóng giải sinh viên', 'Qua phòng anh Sơn lúc 10:00', 'Lên tầng 5 lúc 14h', 'Họp ký kết với Viettel',
  // Người kèm đơn vị, người ghi đủ họ tên.
  'Gặp anh Bình bên Viện Kinh tế', 'Gặp cô Hoa phòng Tài chính', 'Làm việc với anh Minh bên Sở Giáo dục', 'Hẹn gặp em Mai Anh bên trung tâm Ngoại ngữ', 'Đón thầy Khôi khoa Du lịch', 'Gặp anh Bình ở khoa Công nghệ thông tin',
  'Tiếp chị Lan bên công ty Minh Long', 'Tiếp đoàn trường bạn ở phòng 902', 'Ăn trưa với chị Hạnh bên phòng Đào tạo', 'Phỏng vấn ứng viên Trần Văn Dũng', 'Gặp chị Nguyễn Thị Lan Anh', 'Gặp cô Hoa trường ĐH Sao Mai',
  'Gặp chị Nguyễn Thị Phương Hoa phòng Tài chính', 'GẶP CÔ HOA VỀ ĐỀ ÁN PHÁT TRIỂN TRUNG TÂM NĂM HỌC TỚI',
  // Các đoạn quanh người, nơi, giờ đều ngắn; phần nói về chủ đề ("về", "để", "trình bày") thì dài bao nhiêu cũng được.
  'Khám răng', 'Khám sức khỏe định kỳ', 'Tái khám mắt', 'Lịch làm việc với đối tác nghiên cứu thị trường Sao Mai', 'Họp phân công nhiệm vụ trực Tết', 'Họp trình phương án kiến trúc với thầy hiệu trưởng',
  'Họp đối chiếu số liệu cuối năm', 'Có mặt tại hội trường Sao Mai cơ sở', 'Họp tiếp nội dung lần trước', 'Gặp thầy Giám đốc trình bày kế hoạch 2027', 'Họp online ABC - Sao Mai',
  'Gặp chị Tâm - CEO Sao Mai vào chiều 12/9', '[Quan trọng] [Zalo] Họp khoa', 'Gặp chị Hà lúc 10h sáng mai tại trung tâm để tư vấn dùng AI cho phòng', 'Họp xem xét hồ sơ mở ngành',
  'Lên phòng hiệu trưởng họp về tiến độ với nhóm dự án', 'Gặp cô Mai về danh sách học viên khóa 34 và khóa 35', 'Lên tầng 9 ăn trưa theo lời mời của thầy hiệu trưởng',
  'Gặp nhóm chương trình', 'Hội thảo quy trình đào tạo', 'Hội thảo phát triển chương trình', 'Gặp thầy Bình trình bày đề án', 'Hội thảo lịch trình 2027', 'Gặp đội công trình', 'Hội nghị phát động thi đua',
];
const VIEC = `Gặp cô Hoa phòng CNTT thống nhất lịch|Gặp cô Hoa phòng CNTT giữ phòng cho đoàn|Gặp cô Hoa phòng TCKT giải trình khoản chi|Gặp cô Hoa phòng Đào tạo thống nhất danh sách giảng viên|Gặp cô Hoa ban hành quy chế
Tiếp chị Lan bên công ty Minh Long chốt giá|Phỏng vấn ứng viên Trần Văn Dũng ghi hình lại|Gặp anh Nam sở hữu trí tuệ|Gặp em Hoa trường hợp nghỉ học|Gặp cô Hoa viện phí tháng 12|Gặp cô Hoa bộ mẫu phiếu|Gặp anh Nam vụ việc thang máy
Đi rút tiền|Đi photo hồ sơ|Đi trả sách|Đi công chứng giấy tờ|Lên kịch bản|Lên dự toán|Lên khung chương trình|Lên bảng lương|Qua phòng TCKT nộp hồ sơ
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
Đi công tác: thuê xe|Đón đoàn: dọn phòng họp|Gặp anh Bình, ghi biên bản|Họp online: tạo link Zoom|Gặp chị Thu thu tiền quỹ|Tham dự hội thảo và viết báo cáo thu hoạch|Họp khoa và ghi biên bản
Họp dự án: triển khai kế hoạch quý 1|Họp dự án: Triển khai kế hoạch quý 1|Họp online: gộp ý kiến các khoa|Họp khoa: thống kê số học viên|Họp khoa và thống kê số học viên|HỌP KHOA: THỐNG KÊ SỐ HỌC VIÊN
Dự lớp tập huấn, chấm bài cho học viên|Họp khoa; nhân bản phiếu khảo sát|Họp khoa, em viết biên bản|Họp khoa: dự toán kinh phí|Họp khoa: ban hành quy chế|Họp giao ban: số liệu tuyển sinh
Làm việc với phòng CTSV thống nhất danh sách học bổng|Làm việc với phòng Đào tạo khớp số liệu tuyển sinh|Làm việc với cô Hoa hoàn tất hồ sơ mở ngành|Làm việc với anh Nam ra đề thi|Làm việc với các khoa thu thập minh chứng
Làm việc với nhà mạng nâng cấp máy chủ|Làm việc với khoa Toán để có danh sách giảng viên|Làm việc với khách sạn giữ phòng cho đoàn Nhật|Phỏng vấn 3 cựu sinh viên cho bài truyền thông|Phỏng vấn 5 chuyên gia cho luận án
Lên phòng đào tạo nhập điểm lúc 9h|Qua phòng đào tạo chụp bảng điểm lúc 9h|Lên phòng CNTT cấp lại mật khẩu lúc 10h|Qua phòng kế toán giải trình chứng từ lúc 9h30|Đến phường chứng thực giấy tờ lúc 9h|Đến bưu điện phát chứng chỉ lúc 15h
Qua kho kiểm hàng lúc 9h|Lên trường khóa phòng máy lúc 21h|Qua phòng 902 bật máy chiếu lúc 8h|Qua phòng 301 bật điều hòa cho buổi họp|Đến hội trường treo phông cho buổi gặp mặt|Lên phòng A5 kê bàn ghế cho buổi họp|Lên bộ tiêu chí cho buổi họp
Hội thảo AI danh sách diễn giả|Lễ khai giảng K37 kịch bản MC|Lễ khai giảng thiết kế backdrop|Lễ ký kết MOU bản tiếng Anh|Giao ban tháng 12 số liệu tuyển sinh|Giao ban tuần 52 báo cáo của phòng|Coi thi K37 danh sách giám thị
Buổi họp hội đồng slide tổng kết|Buổi tập huấn giáo trình bản cuối|Tập huấn phần mềm tài liệu cho giảng viên|Seminar tháng 1 phân công người trình bày|Hội nghị viên chức dự thảo nghị quyết|Hội nghị khoa học trẻ tập kỷ yếu
Gặp cô Hoa thống nhất danh sách giảng viên|Gặp phòng TCKT giải trình khoản chi|Gặp anh Nam thu hồ sơ nhập học|Gặp nhà thầu nghiệm thu phòng lab|Gặp khách hàng demo phần mềm|Gặp lớp trưởng K37 phát giáo trình
Họp BGH slide tổng kết năm|Họp hội đồng trường tài liệu bản cuối|Họp phụ huynh kịch bản MC|Họp khoa - biên bản|Họp giao ban - báo cáo tuần của phòng|Họp hội đồng: 7 bộ hồ sơ bản cứng|Họp trực tuyến: link Zoom cho các khoa
Lịch họp tháng 1 của phòng|Lịch họp giao ban quý 1/2027|Lịch làm việc tuần 52 của BGH|Lịch làm việc tuần tới|Lịch khám sức khỏe cho cán bộ phòng|Gặp cô Hoa thứ Năm trước 17h|Gặp cô Hoa trong tuần trước 17h thứ Sáu|Tham dự khảo sát online của Bộ|Tham dự cuộc thi thiết kế logo|Tham dự đấu thầu gói thiết bị
Đi công tác Đà Nẵng vé máy bay và phòng|Đi gặp nhà thầu nghiệm thu thang máy|Đi xe trường lên Hòa Lạc nghiệm thu phòng học|Đi công tác Nhật hồ sơ visa|Tiếp đoàn kiểm định minh chứng tiêu chuẩn 5|Đón tân sinh viên phân công cán bộ trực
Đón đoàn Nhật phương án xe|Ăn trưa cho đoàn Nhật 20 suất|Tập luyện văn nghệ 20/11 danh sách tiết mục|Khám phá tính năng mới|Khám sức khỏe định kỳ cho cán bộ khoa Tin
[Slide] Họp BGH tháng 12|[Biên bản] Họp giao ban tuần 51|[Hậu cần] Lễ khai giảng K37|[Kịch bản] Lễ bế giảng K36|[Báo cáo] Giao ban tháng 12|[Kinh phí] Tập huấn giảng viên
Gặp chị Hoa đòi nợ|Gặp thầy Bình trình đề án|Gặp cô Mai giục đề thi|Qua hội trường họp kê bàn ghế|Lên trường họp phát phiếu|Đón đầu xu hướng AI|Khám nghiệm hiện trường`.split(/[|\n]/).filter(Boolean);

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
tóm tắt|book|chụp ảnh|thu tiền|thu học phí|thu phí|thu nợ|thu lại|thu hồi|trình hồ sơ|trình văn bản|trình ký|trình duyệt|mở tài khoản|mở lớp|mở thẻ|mở khóa|kiểm kê|kiểm đếm|tải|tạo|đòi|giục|kê|phát|trình`);
const DONG_TU_SAU_DAU = tach(`viết|ghi|làm|xem|đọc|hoàn ứng|tạm ứng|tạo|tải|scan|thu tiền|thu học phí|thu phí|thu quỹ|bố trí|sắp xếp|dựng|tính|xử lý|dọn|thuê|book|chọn|quay|up|liên hệ|góp ý|tóm tắt|cài|chỉnh|dịch|cung cấp|so sánh|thiết kế
phân ca|phân công|nhập|thay|thêm|đánh giá|tra cứu|review|trình`);
const CHU_HAN = tach('trước|trc|truoc|hạn|hạn chót|hạn cuối|muộn nhất|chậm nhất|trễ nhất|không quá|không muộn hơn|không trễ hơn|deadline|đến kỳ|chưa|cho kịp|trong ngày');

const SAN_PHAM = tach(`danh sách|kịch bản|slide|tài liệu|biên bản|hồ sơ|giấy mời|thư mời|backdrop|maket|poster|banner|giáo trình|kỷ yếu|minh chứng|bản cuối|bản nháp|bản cứng|bản dịch`);
const SAN_PHAM_NHOM_GAP = tach(`số liệu|báo cáo|kế hoạch|dự toán|kinh phí|nội dung|phương án|dự thảo|phân công|tiết mục|phông|quà|vé`);

test('mỗi động từ việc, mỗi chữ hạn chót, mỗi tên sản phẩm tự nó đã đủ chặn', () => {
  // Khung câu tự nó là cuộc hẹn, nên chữ thêm vào mới là chữ chặn.
  assert.deepEqual(['Họp khoa', 'Họp khoa: phòng đồ', 'Gặp cô Mai', 'Gặp cô Mai khoa đồ', 'Hội thảo', 'Hội thảo khoa đồ'].filter((t) => !laCuocHen(t)), []);
  const ten = [
    ...DONG_TU.flatMap((d) => [`Họp khoa ${d} đồ`, `Gặp cô ${d} đồ`, `Hội thảo ${d} đồ`]),
    ...DONG_TU_NHOM_GAP.flatMap((d) => [`Gặp cô ${d} đồ`, `Hội thảo ${d} đồ`]),
    ...DONG_TU_SAU_DAU.flatMap((d) => [`Họp khoa: ${d} đồ`, `Họp khoa, ${d} đồ`, `Họp khoa - ${d} đồ`]),
    ...SAN_PHAM.flatMap((x) => [`Họp khoa ${x}`, `Gặp cô Mai ${x}`, `Hội thảo ${x}`]),
    ...SAN_PHAM_NHOM_GAP.flatMap((x) => [`Gặp cô Mai ${x}`, `Hội thảo ${x}`]),
    ...CHU_HAN.flatMap((h) => [`Họp khoa ${h} 20/12`, `Gặp cô Mai ${h} 20/12`, `Hội thảo ${h} 20/12`]),
    ...['Chuẩn bị', 'Soạn', 'Nộp', 'Gửi', 'Làm', 'Viết', 'In', 'Đăng ký'].map((n) => `[${n}] Họp khoa`),
  ];
  assert.deepEqual(ten.filter((t) => laCuocHen(t)), []);
  // Bàn về sản phẩm đó thì vẫn là cuộc hẹn.
  assert.deepEqual([...SAN_PHAM, ...SAN_PHAM_NHOM_GAP].flatMap((x) => [`Họp khoa về ${x}`, `Gặp cô Mai về ${x}`]).filter((t) => !laCuocHen(t)), []);
});

test('đoạn dài hơn 4 từ ngay sau chữ hẹn, hoặc hơn 5 từ sau một từ nối, thì là việc phải làm', () => {
  for (const [t, hen] of [['Gặp a b c d', true], ['Gặp a b c d e', false], ['Gặp a b c d lúc 9h', true], ['Gặp cô Hoa tại a b c d e', true], ['Gặp cô Hoa tại a b c d e g', false], ['Gặp cô Hoa về a b c d e g h i', true],
    ['Làm việc với a b c d', true], ['Làm việc với a b c d e', false], ['Qua a b c lúc 9h', true], ['Qua a b c d lúc 9h', false], ['Lên phòng a b c họp', true], ['Lên phòng a b c d họp', false]]) assert.equal(laCuocHen(t), hen, t);
});

test('chữ viết hoa là tên riêng, không phải từ nối: cô Mai, anh Sáng, anh Nhân, phòng Nhân sự', () => {
  const viec = ['Gặp cô Mai thống nhất lịch dạy bù', 'Gặp chị Mai khảo sát phòng học', 'Gặp anh Sáng nghiệm thu nhà xe', 'Gặp anh Nhân đàm phán giá điều hòa', 'Gặp chị Hoa phòng Nhân sự xếp lại bậc lương',
    'Làm việc với phòng Nhân sự tính lại lương', 'gặp cô mai thống nhất lịch dạy bù', 'GẶP CÔ MAI THỐNG NHẤT LỊCH DẠY BÙ', 'Gặp cô Hoa phòng nhân sự xếp lại lương', 'Gặp cô Hoa xếp thứ tự thi', 'Gặp cô Hoa xếp buổi thi'];
  assert.deepEqual(viec.filter((t) => laCuocHen(t)), []);
  const hen = ['Gặp cô Mai', 'Gặp cô Mai sáng mai', 'Gặp cô Hoa mai nhé', 'Gặp anh Sáng ở phòng 302', 'Gặp anh Nhân lúc 9h', 'Gặp chị Hoa phòng Nhân sự', 'Gặp chị Hoa phòng Nhân sự về lương', 'GẶP CÔ MAI LÚC 9H', 'gặp cô mai lúc 9h',
    'Ăn trưa nhân sinh nhật cô Hoa', 'Gặp cô Hoa tuần sau', 'Gặp cô Hoa đầu giờ chiều', 'Gặp cô Hoa ngày mai'];
  assert.deepEqual(hen.filter((t) => !laCuocHen(t)), []);
});

test('đơn vị chỉ tách ra khi đứng ngay sau tên; sau tên người mà còn chữ thường thì đó là việc phải làm', () => {
  const viec = ['Gặp anh Hùng nghiệm thu phòng lab', 'Gặp chị Hoa giữ phòng họp', 'Gặp cô Hoa giáo vụ khớp điểm', 'Gặp cô Hoa giáo vụ xếp phòng thi', 'Gặp cô Hoa khớp điểm', 'Gặp cô Hoa khoa Toán ra đề', 'Gặp anh Bình phòng CNTT nghiệm thu',
    'Gặp chị Nguyễn Thị Hoa đàm phán giá', 'Làm việc với công ty Minh Long nghiệm thu', 'Ăn trưa với cô Hoa tính tiền', 'Gặp cô Hoa nhập vào sổ', 'Gặp anh Bình treo ở hội trường', 'Gặp cô Hoa dự trù', 'Gặp anh Hùng nghiệm thu phòng lab'.toUpperCase(),
    'Gặp Cô Hoa Khớp Điểm Cuối Kỳ', 'Gặp  cô Hoa  khớp điểm', 'Gặp nhà thầu tính tiền tháng 12', 'Ăn trưa với công ty Minh Long khớp điểm', 'Gặp TCKT và CNTT thống nhất lịch'];
  assert.deepEqual(viec.filter((t) => laCuocHen(t)), []);
  const hen = ['Gặp Cô Hoa Phòng Tài chính', 'Gặp cô Hoa phòng Tài chính lúc 9h', 'Gặp chị Nguyễn Thị Mai phòng Đào tạo', 'Gặp anh Bình bên công ty Minh Long', 'Gặp cô Hiệu trưởng lúc 9h', 'Gặp thầy Phó hiệu trưởng', 'Ăn trưa với cô Hoa và anh Bình',
    'Gặp cô Hoa giáo vụ', 'Gặp cô Hoa ăn trưa', 'Đón đoàn Hàn Quốc thăm trường', 'Hội thảo AI quốc tế', 'Tập huấn LMS cho giảng viên', 'Gặp  cô Hoa', 'Giao ban Trung tâm tuần 52'];
  assert.deepEqual(hen.filter((t) => !laCuocHen(t)), []);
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

test('đã có "trước 17h" thì là hạn chót, dù tin còn nhắc 17h để nói lý do; chỉ giờ đứng liền chữ họp, gặp mới là giờ diễn ra', () => {
  for (const [t, gio] of [
    ['Anh gặp cô Hoa trước 17h nhé, sau 17h cô ấy về', '17:00'], ['Anh gặp cô Hoa trước 17h nhé, 17h cô ấy về rồi', '17:00'], ['9h cô Hoa có tiết, a gặp cô ấy trước 9h nhé', '09:00'],
    ['Chiều 14h cô Hoa đi họp, anh qua gặp trước 14h nhé', '14:00'], ['Phòng làm việc đến 17h, anh gặp cô Hoa trước 17h nhé', '17:00'], ['Anh gặp cô Hoa trước 14h nhé, 2h cô ấy họp', '14:00'],
    ['Anh gặp cô Hoa trước 14h, họp khoảng 2 giờ', '14:00'], ['Mai trước 17h30 anh gặp cô Hoa nhé, em rảnh từ 17h', '17:30'], ['Gặp trước 14h nhé, cô ấy rảnh tầm 2h đồng hồ', '14:00'],
    ['9h mai gặp cô Hoa\ngặp cô trước 17h mai là được', '17:00'], ['Hạn: 5h chiều gặp cô Hoa', '17:00'], ['hạn là 17h chiều nay gặp cô Hoa', '17:00'],
    ['trước 17h30 gặp cô Hoa nhé, em rảnh từ 17h', '17:30'], ['Gặp cô Hoa trước giờ nghỉ 17h', '17:00'],
    // "Trước 14h" gắn với chính cuộc gặp: hạn chót, dù 14h có cuộc họp khác.
    ['Anh gặp cô Hoa trước 14h nhé, cô ấy họp lúc 14h', '14:00'], ['Trước 14h anh gặp cô Hoa nhé, cô họp 14h', '14:00'], ['Anh qua phòng cô Hoa trước 14h nhé, cô ấy họp lúc 14h', '14:00'],
    // "Năm" là thứ Năm hay tên người, "trong tuần" không phải tuần trước.
    ['Anh gặp cô Hoa thứ năm trước 17h nhé', '17:00'], ['Anh gặp chú Năm trước 15h nhé', '15:00'], ['Anh gặp cô Hoa trong tuần trước 17h thứ sáu nhé', '17:00'],
  ]) assert.equal(gioLaHanChot(t, gio), true, t);
  for (const [t, gio] of [
    ['Anh họp với phòng Đào tạo lúc 14h, gửi em tài liệu trước 14h nhé', '14:00'], ['14h chiều mai họp nhóm, nộp bài trước 14h', '14:00'], ['Nộp trước 14h, 2h chiều nay gặp nhau ở quán cũ', '14:00'],
    ['Họp nhóm 14h mai gửi tài liệu trước 14h nhé', '14:00'], ['Họp lúc 14h mọi người đến trước 14h nhé', '14:00'], ['Khám ở bệnh viện 8h, nhịn ăn trước 8h', '08:00'],
    ['Nộp hồ sơ trước 14h chiều nay anh nhé, 14h họp luôn', '14:00'], ['Chiều mai họp nhóm anh gửi tài liệu trước 14h nhé, 14h họp luôn', '14:00'],
    ['Anh nộp hồ sơ trước 14h rồi họp nhé, 14h họp luôn', '14:00'], ['Anh nộp hồ sơ trước 14h họp nhé', '14:00'], ['Hôm trước 9h họp mà nhiều bạn muộn, mai vẫn 9h nhé', '09:00'], ['Như tuần trước 9h họp nhé', '09:00'], ['Như lần trước 14h ở quán cũ nhé', '14:00'], ['Như hôm trước 14h họp nhé', '14:00'],
  ]) assert.equal(gioLaHanChot(t, gio), false, t);
});

test('hạn chót viết cách khác cũng nhận: trc, chậm nhất, muộn nhất, hạn, deadline, không quá', () => {
  for (const t of ['gap co Hoa cham nhat 17h', 'gap co Hoa muon nhat 17h', 'gap co Hoa han chot 17h', 'gặp cô Hoa ko quá 17h nha', 'gặp cô Hoa dl 17h', 'gặp cô trước 5 chiều', 'gặp cô hạn chiều nay 17h', 'gặp cô hạn hôm nay 17h',
    'gặp cô hạn thứ 6 17h', 'gặp cô trước chiều nay 5h', 'gặp cô trước 25/12 lúc 17h', '17h là hạn chót gặp cô Hoa', 'gặp cô Hoa, 17h hết hạn', '17h là chốt anh nhé', 'gặp cô Hoa đến hết 17h', 'gặp cô từ giờ đến 17h']) assert.equal(gioLaHanChot(t, '17:00'), true, t);
  assert.equal(gioLaHanChot('gặp cô trước 4 rưỡi chiều', '16:30'), true);
  assert.equal(gioLaHanChot('Anh gặp cô Hoa trước 17h nhé'.normalize('NFD'), '17:00'), true, 'điện thoại Apple hay gửi chữ có dấu rời');
  for (const t of ['A gặp cô Hoa trc 17h nhé', 'gặp chị ấy truoc 17h', 'chậm nhất 17h', 'chậm nhất là 17h', 'muộn nhất vào 17h', 'hạn 17h chiều nay', 'Hạn: 17h', 'hạn chót 17h', 'deadline 17h', 'Deadline: 17:00',
    'không quá 17h', 'trước 17.00', 'trước tầm 17h', 'trước 17h30', 'trước 17 giờ', 'gặp cô trước lúc 17h', 'gặp cô trước khoảng 17 giờ', 'gặp cô trước 17:00', 'gặp cô trước 17g',
    'Gửi tài liệu trước 7h, gặp cô trước 17h', 'gặp cô trước 17 giờ'.normalize('NFD')]) assert.equal(gioLaHanChot(t, '17:00'), true, t);
  // Số giờ của việc khác, hoặc không phải giờ, thì không tính.
  for (const [t, gio] of [['gửi tài liệu trước 21h tối nay', '09:00'], ['đăng ký trước 22h thứ Năm', '10:00'], ['báo trước 2 hôm', '14:00'], ['trước 2 giảng viên phản biện', '14:00'], ['nộp trước 14.12', '14:00'],
    ['trước ngày 9', '09:00'], ['đến trước 15p', '15:00'], ['Khóa ngắn hạn 9h khai giảng', '09:00']]) assert.equal(gioLaHanChot(t, gio), false, t);
});

test('câu đòi kết quả vào giờ đó ("17h phải xong", "anh cần phụ lục lúc 15h", "hạn gửi báo cáo là 16h") cũng là hạn chót', () => {
  for (const [t, gio] of [
    ['17h phải xong tài liệu họp em ơi', '17:00'], ['Em hoàn thiện slide, 14h phải có nhé', '14:00'], ['Bản dịch cần gấp, 14h em phải xong', '14:00'], ['Sáng nay 9h em phải có danh sách nhé', '09:00'],
    ['10h anh cần bản chào giá nhé', '10:00'], ['Chiều nay 5h anh cần số liệu cho họp giao ban', '17:00'], ['5h chiều ban lãnh đạo cần tờ trình', '17:00'],
    ['Anh cần phụ lục lúc 15h, đừng trễ', '15:00'], ['Dự toán cần xong lúc 15h', '15:00'], ['Phiếu khảo sát phải in xong lúc 17h', '17:00'], ['Kịp 14h gửi slide nhé em', '14:00'], ['Đến 16h mà chưa gửi là không kịp đâu', '16:00'],
    ['Hạn gửi báo cáo họp giao ban là 16h hôm nay', '16:00'], ['Deadline hồ sơ nghiệm thu 14h nay', '14:00'], ['Hạn chốt CV là 17h', '17:00'], ['Hạn nộp bài: 17h chiều nay', '17:00'], ['Hạn đăng ký đến 16h', '16:00'], ['Thời hạn nộp bài họp là 9h sáng mai', '09:00'],
    ['Tối nay 9h em gửi nhé', '21:00'], ['17h thu bản kiểm điểm', '17:00'], ['11h đóng góp ý', '11:00'], ['14h chiều mai nộp hồ sơ nghiệm thu nhé', '14:00'], ['Hết 17h hôm nay là đóng cổng nộp bài', '17:00'], ['Đề cương nộp đến 13h là hết', '13:00'],
    ['10h khai mạc nên 8h phải xong backdrop', '08:00'], ['Hết 17h hôm nay cô mới về', '17:00'], ['Bản dịch 14h xong giúp em nhé', '14:00'],
  ]) assert.equal(gioLaHanChot(t, gio), true, t);
  // Trong câu có cả chữ hẹn thì chữ nào gần giờ hơn là nghĩa của giờ đó; cần người có mặt thì vẫn là giờ diễn ra.
  for (const [t, gio] of [
    ['Họp 14h anh cần chuẩn bị slide', '14:00'], ['14h có cuộc họp cần chuẩn bị slide', '14:00'], ['Các đơn vị phải cử người dự họp lúc 14h', '14:00'], ['Em cần gặp anh lúc 15h', '15:00'], ['Anh cần trao đổi với em lúc 15h', '15:00'],
    ['15h anh cần em qua phòng', '15:00'], ['Sáng mai 9h thầy cần có mặt tại hội trường', '09:00'], ['14h em phải đi họp ở Sở', '14:00'], ['14h mọi người phải có mặt đầy đủ', '14:00'], ['10h khai mạc nên 8h phải xong backdrop', '10:00'],
    ['Link họp 20h anh gửi ở nhóm', '20:00'], ['Buổi nghiệm thu bắt đầu 15h, em cần gửi hồ sơ trước', '15:00'], ['Anh cần tài liệu gấp, 15h họp rồi', '15:00'], ['Khóa ngắn hạn khai giảng lúc 9h', '09:00'], ['Thầy hẹn 16h ở văn phòng', '16:00'],
    ['Anh cần phụ lục lúc 15h, 15h họp luôn', '15:00'], ['Anh phải ký hợp đồng.\n14h ở phòng 302 nhé', '14:00'], ['Anh phải ký hợp đồng\n14h ở phòng 302 nhé', '14:00'], ['Anh phải ký hợp đồng. 14h ở phòng 302 nhé', '14:00'],
  ]) assert.equal(gioLaHanChot(t, gio), false, t);
});

test('việc chỉ ghi buổi: câu đòi kết quả trong buổi đó cũng là hạn chót', () => {
  const sau = '2026-12-14T12:00:00.000Z';
  const buoi = (b, tin_goc) => henDaQua(viec({ gio_hen: null, buoi: b, tin_goc }), sau);
  for (const [b, t] of [['chieu', 'Chiều nay anh cần số liệu cho họp giao ban'], ['sang', 'Sáng nay phải xong tài liệu họp nhé'], ['chieu', 'Hạn gửi báo cáo họp giao ban là chiều nay'], ['chieu', 'Trước chiều nay gửi anh nhé']]) assert.equal(buoi(b, t), false, t);
  for (const [b, t] of [['chieu', 'Chiều nay họp giao ban nhé'], ['sang', 'Sáng nay họp giao ban, anh cần slide'], ['chieu', 'Chiều nay cần mọi người họp giao ban']]) assert.equal(buoi(b, t), true, t);
});

test('hạn kèm nơi nhận ("trước 17h qua email", "trước 9h lên nhóm này") và câu đòi một thứ cho cuộc họp thì không phải giờ họp', () => {
  for (const [t, luc] of [
    ['Em gửi báo cáo họp trước 17h qua email nhé', '17:00'], ['Thầy xác nhận dự hội nghị giúp em trước 9h sáng mai qua Zalo này nhé', '09:00'], ['Khám xong báo em trước 17h ngày 29/12 qua Zalo nhé', '17:00'], ['Các phòng gửi báo cáo trước 8h sáng mai lên nhóm này nhé', '08:00'],
    ['Đề nghị các đơn vị gửi danh sách trước 16h30 ngày 27/12 đến phòng Tổ chức', '16:30'], ['Các khoa chuyển minh chứng trước 17h ngày 28/12 xuống phòng Khảo thí', '17:00'], ['Phỏng vấn xong gửi kết quả trước 17h thứ 2 sang tuần nhé em', '17:00'],
    ['8h phải có dự toán họp trên bàn anh', '08:00'], ['9h mai anh cần kế hoạch hội thảo AI', '09:00'], ['Anh cần công văn họp giao ban lúc 10h', '10:00'], ['Anh cần chương trình hội thảo lúc 10h', '10:00'], ['9h mai em nhắc giúp anh cả phòng đi khám sức khỏe', '09:00'],
    ['Hạn nộp hồ sơ: 17h ngày 28/12 - họp giao ban', '17:00'], ['Nộp hồ sơ trước 17h hôm nay họp giao ban khoa', '17:00'], ['17h khóa form họp giao ban nhé', '17:00'],
  ]) assert.equal(gioLaHanChot(t, luc), true, t);
  assert.equal(laHanChot({ buoi: 'chieu', tin_goc: 'Xác nhận giúp em trước chiều nay qua email' }), true);
  for (const [t, luc] of [['8h phải có mặt ở hội trường', '08:00'], ['Anh nộp hồ sơ trước 14h họp luôn nhé', '14:00'], ['9h mai anh cần họp với em', '09:00'], ['9h mai anh cần mọi người dự hội thảo', '09:00']]) assert.equal(gioLaHanChot(t, luc), false, t);
});

test('"chốt lịch họp 15h", "chốt họp 9h", "họp 15h chốt nhé" là giờ họp; "15h chốt lịch họp giúp anh", "chốt lịch họp trước 15h" thì không', () => {
  for (const [t, luc] of [['Chốt lịch họp dự án với nhà thầu 15h chiều nay nhé', '15:00'], ['Ok em chốt họp dự án 9h sáng thứ 3 nhé', '09:00'], ['Chốt giờ gặp cô Hoa là 10h anh nhé', '10:00'], ['Lịch họp chốt 15h nhé', '15:00'], ['Họp dự án 15h chốt nhé cả nhà', '15:00']]) assert.equal(gioLaHanChot(t, luc), false, t);
  for (const [t, luc] of [['15h anh chốt lịch họp giúp em', '15:00'], ['Anh chốt lịch họp trước 15h nhé', '15:00'], ['Họp xong chốt danh sách lúc 15h nhé', '15:00'], ['17h là chốt anh nhé', '17:00'], ['17h chốt danh sách họp', '17:00'], ['Phòng Đào tạo chốt lịch lúc 16h, anh qua gặp họ trước nhé', '16:00'], ['Họp xong em chốt lúc 15h nhé', '15:00']]) assert.equal(gioLaHanChot(t, luc), true, t);
});

// Tin về buổi họp tối hay kèm hạn trả lời vào chiều. Đọc hạn đó thành giờ họp thì cuộc họp biến mất trước khi diễn ra.
test('"15h chốt", "- 15h nộp báo cáo", "(15h phải có danh sách)" trong tin về buổi họp là hạn, không phải giờ họp', () => {
  for (const [t, luc] of [['Ai đi họp phụ huynh tối nay thì nhắn cô nhé, 15h chốt ạ', '15:00'], ['Tối nay họp chi bộ - 15h chốt danh sách vắng nhé các đồng chí', '15:00'], ['Tối nay gặp đối tác Nhật: 15h chốt nội dung trao đổi nhé em', '15:00'],
    ['Tập huấn AI thứ 4, 17h nay chốt danh sách ạ', '17:00'], ['Tọa đàm hướng nghiệp chiều nay, khách mời 10h chốt nhé', '10:00'], ['Tối nay họp chi bộ: 15h nộp báo cáo', '15:00'], ['Họp phụ huynh tối nay (15h phải có danh sách)', '15:00'],
    ['Phỏng vấn ứng viên chiều nay - 10h duyệt câu hỏi', '10:00'], ['Họp với Sở chiều nay - 10h in tài liệu', '10:00'], ['Thực đơn ăn trưa chốt lúc 9h', '09:00'], ['Ai đi họp lớp chốt 15h nhé', '15:00'], ['Nội dung họp chốt lúc 11h', '11:00'],
    ['Họp BGH chiều nay cần công văn vào lúc 10h sáng', '10:00'], ['Họp phụ huynh tối nay - 15h cô chốt sĩ số', '15:00'], ['Tối nay họp chi bộ 15h chốt danh sách vắng nhé các đồng chí', '15:00'], ['Tối nay họp chi bộ với Đảng ủy: 15h chốt nhé', '15:00'], ['Hạn nộp hồ sơ họp khoa dời sang 15h nhé', '15:00'], ['Họp chi bộ tối nay - 15h chị Lan chốt danh sách', '15:00']]) assert.equal(gioLaHanChot(t, luc), true, t);
  for (const [t, luc] of [['Họp giao ban 15h chốt nhé cả nhà', '15:00'], ['Họp giao ban khoa chiều nay - 15h ở phòng 302 nhé', '15:00'], ['Họp khoa Kinh tế mai: 9h, phòng 302', '09:00'], ['Lịch họp chốt lúc 15h nhé', '15:00'],
    ['Họp khoa Kinh tế mai 9h đổi thành 14h thầy nhé', '14:00'], ['Ca phỏng vấn 11h mai chuyển sang 15h thầy nhé', '15:00'], ['Họp khoa: 15h cô Hoa trình bày', '15:00'], ['Họp khoa - 15h các thầy cô có mặt nhé', '15:00']]) assert.equal(gioLaHanChot(t, luc), false, t);
});

test('một tin nêu hai buổi, hay mở đầu bằng "hôm qua em nhắn": vẫn là giờ họp', () => {
  for (const [t, luc] of [['Mai họp khoa 2 buổi: 9h và 14h thầy nhé', '09:00'], ['Mai họp khoa 2 buổi: 9h và 14h thầy nhé', '14:00'], ['9h sáng và 14h chiều mai họp khoa nhé', '09:00'], ['Hôm qua em nhắn thầy rồi ạ, họp khoa chuyển sang 14h mai nhé thầy', '14:00']]) assert.equal(gioLaHanChot(t, luc), false, `${luc} ${t}`);
  for (const [t, luc] of [['Gặp cô Hoa trước 9h hoặc 14h', '09:00'], ['9h thầy họp, anh qua thầy sớm nhé', '09:00'], ['Em nộp hồ sơ 9h và 14h họp nhé', '09:00'], ['15h hôm qua phòng Đào tạo báo rồi, anh gặp họ nhé', '15:00'],
    ['Họp khoa 9h nhé\n'.repeat(60), '09:00']]) assert.equal(gioLaHanChot(t, luc), true, t); // câu cuối: tin lặp bất thường thì không đoán
});

test('"từ 14h sang 15h30", danh sách ca chỉ có giờ và tên: giờ mới, giờ ca sau vẫn là giờ hẹn', () => {
  for (const [t, luc] of [['Họp bộ môn chuyển từ 14h sang 15h30 nhé', '15:30'], ['Dời lịch họp khoa từ 9h sang 15h nhé', '15:00'], ['Đổi giờ họp khoa từ 9h thứ 3 thành 15h thứ 5 nhé', '15:00'], ['Họp khoa dời từ 9h xuống 15h nhé', '15:00'],
    ['Phỏng vấn mai: 9h bạn An, 10h bạn Bình, 15h bạn Chi', '15:00'], ['Họp khoa 2 ca: 9h khối A, 15h khối B', '15:00'], ['Khám sức khỏe: 8h khoa Kinh tế, 15h khoa Toán', '15:00'], ['Họp khoa 15h chốt luôn nhé', '15:00']]) assert.equal(gioLaHanChot(t, luc), false, t);
  for (const [t, luc] of [['Hạn nộp hồ sơ họp khoa dời từ 9h sang 15h nhé', '15:00'], ['Họp khoa 9h, 15h cô Hoa phải có danh sách', '15:00'], ['Họp khoa 9h, 15h phòng Đào tạo nộp báo cáo', '15:00'], ['Hạn nộp: 9h khối A, 15h khối B', '15:00'], ['Họp khoa mai nhé, 15h phòng Tài vụ', '15:00'],
    ['Số người dự họp chốt 15h nhé các phòng', '15:00'], ['Họp khoa 15h chốt danh sách nhé', '15:00'], ['Phỏng vấn mai: 9h bạn An, 15h bạn Chi phải về', '15:00'],
    ['Họp khoa 9h, 15h thầy bay Huế', '15:00'], ['Họp khoa 9h, 15h em cần báo cáo', '15:00'], ['Họp khoa 9h, 15h anh chị gửi báo cáo', '15:00'], ['Vé dự hội thảo 15h chốt luôn nhé', '15:00'], ['Thành phần họp khoa 15h chốt nhé', '15:00']]) assert.equal(gioLaHanChot(t, luc), true, t);
});

test('"phải", "cần" chen giữa chữ hẹn và giờ là đòi một thứ; "10h thầy phải lên lớp" là giờ người kia đi', () => {
  for (const [t, luc] of [['Em qua gặp thầy sớm nhé, 10h thầy phải lên lớp', '10:00'], ['Em xuống gặp chị Hoa nhé, 15h chị ấy phải sang kho bạc', '15:00'], ['Em gặp thầy trước nhé, 9h30 thầy phải sang Hòa Lạc', '09:30'],
    ['Em qua gặp thầy sớm nhé, 10h thầy phải gặp đoàn kiểm định', '10:00'], ['Em lên gặp thầy sớm nhé, 15h thầy phải hẹn khách', '15:00'],
    ['Cuộc họp hội đồng trường: tài liệu phải lên hệ thống lúc 15h chiều nay', '15:00'], ['Họp khoa thứ 5 cô cần 15h nay có danh sách', '15:00'], ['Chiều nay họp BGH em phải in tài liệu cho thầy lúc 13h30', '13:30']]) assert.equal(gioLaHanChot(t, luc), true, t);
  for (const [t, luc] of [['15h anh phải qua phòng cô Hoa họp nhé', '15:00'], ['Họp khoa các thầy cô phải có mặt lúc 9h nhé', '09:00'], ['Họp khoa các thầy cô cần có mặt lúc 9h nhé', '09:00'], ['Mai em gặp cô Hoa nhé, 15h em sang phòng cô', '15:00']]) assert.equal(gioLaHanChot(t, luc), false, t);
});

test('tin gõ không dấu: có chữ hẹn thì là giờ hẹn, có chữ hạn hay việc phải làm thì không', () => {
  for (const [t, luc] of [['Mai 8h hop giao ban nhe', '08:00'], ['Hop khoa doi sang 14h nhe', '14:00'], ['Mai hop khoa tu 9h den 11h nhe', '09:00'], ['Hop khoa 9h co mat truoc 15 phut nhe', '09:00'], ['Mai hop khoa, moi nguoi co mat truoc 8h nhe', '08:00'], ['chot 15h gap khach nhe em', '15:00'], ['14h a nhe, hop to kho sach', '14:00'], ['Chieu nay 16h30 sinh hoat chi bo cac dong chi nhe', '16:30']]) assert.equal(gioLaHanChot(t, luc), false, t);
  for (const [t, luc] of [['Toi nay hop chi bo, 15h nop bao cao nhe', '15:00'], ['Hop phu huynh toi nay, 15h chot nhe', '15:00'], ['Gap co Hoa truoc 15h nhe', '15:00'], ['a gap co Hoa trc 15h nhe', '15:00'], ['Gap co Hoa ko qua 15h nhe', '15:00'], ['Gap co Hoa cham nhat la 15h nhe', '15:00'],
    ['a gap co Hoa truoc 15h nhe, 15h co hop', '15:00'], ['e gap thay truoc 15h nhe, 15h thay di hop BGH', '15:00'], ['Gap co Hoa dl 15h chieu nay, 15h co tiep doan', '15:00'],
    ['15h chot danh sach hop khoa nhe', '15:00'], ['Em qua gap thay som nhe, 10h thay phai len lop', '10:00'],
    ['a gap anh Tuan truoc 15h nhe', '15:00'], ['Gap chi Lan trc 15h nhe', '15:00'], ['a gap Lan truoc 15h nhe, 15h co hop', '15:00'], ['a gap anh Tuan ky giay truoc 15h nhe', '15:00']]) assert.equal(gioLaHanChot(t, luc), true, t);
  for (const [t, luc] of [['Hop khoa nhu lan truoc 15h nhe', '15:00'], ['Hop khoa giong bua truoc 15h nhe', '15:00'], ['15h mai gap lai doi tac lan truoc nhe', '15:00'], ['hom truoc a hen 15h gap nhe', '15:00']]) assert.equal(gioLaHanChot(t, luc), false, t);
});

test('một giờ nhắc hai lần: "gặp xong trước 15h" là hạn của cuộc gặp, lần sau có chữ họp cũng không đổi nghĩa', () => {
  for (const [t, luc] of [['Anh gặp cô Hoa xong trước 15h nhé, 15h cô có họp', '15:00'], ['Họp xong trước 11h nhé, 11h đón đoàn', '11:00']]) assert.equal(gioLaHanChot(t, luc), true, t);
  for (const [t, luc] of [['Họp khoa xong em lên phòng trước 15h nhé, 15h gặp thầy', '15:00'], ['Các thầy cô nộp phiếu trước 15h nhé, 15h họp khoa', '15:00'], ['Gửi danh sách dự họp trước 15h nhé, 15h họp khoa', '15:00'], ['Mai họp khoa 15h, các bạn nộp phiếu trước 15h nhé', '15:00'], ['Mai họp khoa 15h các bạn nộp phiếu trước 15h nhé', '15:00']]) assert.equal(gioLaHanChot(t, luc), false, t);
});

// Khi quyết định gộp tin vào việc cũ thì "không rõ" phải hiểu ngược lại: coi là cuộc hẹn, để tin về buổi khác không bị nuốt.
test('giờ không rõ nghĩa: nêu việc thì coi là hạn chót, gộp tin thì coi là cuộc hẹn; hạn nói rõ thì hai bên như nhau', () => {
  const v = (tin_goc, o = {}) => ({ tieu_de: 'Gặp đối tác Nhật', gio_hen: '15:00', tin_goc, ...o });
  assert.deepEqual([laHanChot, coTheLaHen].map((f) => f(v('Phòng họp 2 mở cửa đến 15h'))), [true, true]);
  assert.deepEqual([laHanChot, coTheLaHen].map((f) => f(v('Gặp đối tác Nhật trước 15h'))), [true, false]);
  assert.deepEqual([laHanChot, coTheLaHen].map((f) => f(v('15h gặp đối tác Nhật'))), [false, true]);
  assert.equal(coTheLaHen(v('15h', { tieu_de: 'Gửi hồ sơ cho đối tác Nhật' })), false);
});

// Giờ hoặc buổi được nhắc trong tin mà không gắn với chữ hẹn thì không rõ là giờ gì: vẫn nêu việc, không coi là cuộc hẹn đã qua.
const khongGiau = (ds) => ds.filter(([t, luc]) => !laHanChot(luc.includes(':') ? { gio_hen: luc, tin_goc: t } : { buoi: luc, tin_goc: t }));
const conGiau = (ds) => ds.filter(([t, luc]) => laHanChot(luc.includes(':') ? { gio_hen: luc, tin_goc: t } : { buoi: luc, tin_goc: t }));

test('hạn viết ngoài mẫu: trễ nhất, cho kịp, trong chiều nay, trước giờ họp, là muộn nhất, không trễ hơn', () => {
  assert.deepEqual(khongGiau([
    ['Anh gặp cô Hoa trễ nhất 10h nhé', '10:00'], ['Anh gặp cô Hoa cho kịp 15h nhé', '15:00'], ['Anh gặp cô Hoa trước 9 rưỡi nhé', '09:30'], ['Anh gặp cô Hoa trước giờ họp 14h nhé', '14:00'],
    ['Anh gặp chị Hoa trước khi chị ấy đi ngân hàng lúc 14h nhé', '14:00'], ['Gặp cô Hoa 11h30 là muộn nhất anh nhé', '11:30'], ['Gặp anh Bình không trễ hơn 11h nhé', '11:00'], ['Gặp cô Hoa trong vòng 16h chiều nay nhé', '16:00'],
    ['Anh gặp cô Hoa cham nhat 17h nhé', '17:00'], ['Anh gặp cô Hoa han chot là 17h nhé', '17:00'], ['Anh gặp cô Hoa cho kip 17h', '17:00'], // gõ lẫn không dấu
    ['Anh gặp cô Hoa trong chiều nay nhé', 'chieu'], ['Gặp anh Bình trong sáng nay giúp em', 'sang'], ['Gặp cô Hoa muộn nhất là chiều nay', 'chieu'], ['Họp nhóm chiều nay phải xong', 'chieu'], ['Họp nhóm anh cần phụ lục lúc 17h', '17:00'],
  ]), []);
});

test('giờ đóng cửa, giờ người kia đi, giờ người kia bận: không phải giờ hẹn', () => {
  assert.deepEqual(khongGiau([
    ['Anh gặp cô Hoa nhé, phòng Tài vụ đóng cửa lúc 16h30', '16:30'], ['Anh gặp thầy giúp em, thầy ở phòng đến 11h', '11:00'], ['Anh gặp thầy nhé, 11h thầy đi rồi', '11:00'], ['Anh gặp cô Hoa nhé, sau 16h không giải quyết nữa', '16:00'],
    ['15h chị Lan ra sân bay, anh gặp chị ấy nhé', '15:00'], ['Văn phòng khoa nghỉ trưa lúc 11h30, anh gặp anh Bình nhé', '11:30'], ['Cô Hoa có tiết lúc 9h anh gặp cô nhé', '09:00'], ['14h anh Bình sang Hòa Lạc, anh gặp anh ấy nhé', '14:00'],
    ['Chiều nay phòng Tài vụ nghỉ, anh gặp cô Hoa nhé', 'chieu'],
    // Việc của người kia cũng có chữ hẹn (họp, tiếp khách, đi công tác), còn câu nhờ gặp thì không kèm giờ.
    ['9h thầy họp, anh gặp thầy nhé', '09:00'], ['Chị Lan đi công tác lúc 14h, anh qua phòng chị ấy nhé', '14:00'], ['Cô Hoa tiếp khách lúc 10h anh gặp cô nhé', '10:00'], ['16h chị Lan đi đón con rồi, anh qua sớm nhé', '16:00'],
    ['Thầy tiếp sinh viên từ 14h đến 16h', '16:00'],
    // Thư hay có dấu cách cứng và tự ngắt dòng dài ở giữa câu; hai tin Zalo liền nhau thì xuống dòng là hết ý.
    ['Anh ghé phòng cô Hoa nhé. Cô Hoa có cuộc họp lúc 10 giờ'.replace(/ /g, '\u00a0'), '10:00'], ['Trời mấy hôm nay lạnh quá, cả nhà giữ sức khỏe. 15h cô Hoa đi ăn anh ghé\nphòng cô Hoa nhé.', '15:00'],
    ['Anh rảnh thì gặp chị Lan hỏi giúp em chuyện lịch phòng máy 302 tuần này\n15h chị Lan tiếp khách', '15:00'],
    ['14h c Hoa họp, a ghé phòng c nhé', '14:00'], ['Anh ơi 15h thầy họp, anh gặp thầy sớm nhé', '15:00'],
    ['Cô Hoa kín lịch từ 10h, mình gặp sớm hơn nhé', '10:00'], ['Cô Hoa rảnh từ 10h trở đi, anh gặp cô nhé', '10:00'], ['Cô Hoa nghỉ lễ từ 15h nhé', '15:00'], ['Phòng Tài vụ làm việc từ 8h nhé', '08:00'], ['15h thi công điện ở phòng cô Hoa', '15:00'], ['Hạn nộp dời sang 15h nhé', '15:00'],
  ]), []);
});

test('giờ gắn với chữ hẹn hoặc chữ đi tới thì vẫn là giờ diễn ra; tin không nhắc giờ đó cũng vậy', () => {
  assert.deepEqual(conGiau([
    ['Anh gặp cô Hoa lúc 10h nhé, phòng đóng cửa lúc 16h30', '10:00'], ['Anh gặp cô Hoa nhé, phòng đóng cửa lúc 16h30', '10:00'], ['15h anh qua phòng cô Hoa nhé', '15:00'], ['Thầy rảnh lúc 14h, anh gặp thầy nhé', '14:00'],
    ['14h khai mạc ở hội trường A, anh có mặt sớm nhé', '14:00'], ['Dời họp sang 9h nhé', '09:00'], ['Dời sang 15h anh nhé', '15:00'], ['Công ty Minh Long qua lúc 15h nhé', '15:00'], ['Em đón đoàn ở sân bay lúc 17h', '17:00'], ['Cô Hoa hẹn anh 9h sáng mai', '09:00'],
    ['Họp từ 14h đến 16h nhé', '14:00'], ['14h - 16h họp hội đồng', '14:00'], ['Thời gian: 14h00 - 16h00, ngày 16/12', '14:00'], ['Gặp cô Hoa\nThứ Hai, 14/12, 14:00 - 14:30', '14:00'], ['15h nhé anh', '15:00'], ['Chiều nay anh qua gặp cô Hoa nhé', 'chieu'],
    // Lối nhắn Zalo: lời gọi, lời báo đứng trước giờ; viết tắt a, e, c.
    ['Anh ơi 15h mình họp nhé', '15:00'], ['Thông báo 9h cả khoa họp nhé', '09:00'], ['15h a qua phòng cô Hoa nhé', '15:00'], ['15h nhé a', '15:00'],
    ['Có gì báo em,  phỏng  vấn  ứng  viên  lúc  10  giờ', '10:00'],
    ['Em xác nhận cuộc họp lúc 9h mai ạ', '09:00'], ['Anh xác nhận giúp em lịch họp 9h sáng mai nhé', '09:00'],
  ]), []);
});

test('"phải", "cần" đứng ngay trước chữ hẹn thì vẫn là cuộc hẹn', () => {
  assert.deepEqual(conGiau([
    ['Chiều mai anh phải họp hội đồng', 'chieu'], ['Anh cần họp gấp lúc 9h', '09:00'], ['Sáng mai 9h em phải gặp thầy hướng dẫn', '09:00'], ['14h cần họp nhóm nhé', '14:00'], ['Sáng nay cần gặp cô Hoa', 'sang'], ['Em phải đón đoàn lúc 15h', '15:00'],
  ]), []);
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

test('tin dài lặp chữ không làm luật chạy chậm', () => {
  const luc = performance.now();
  gioLaHanChot('gặp '.repeat(1500) + '1 trước 14h '.repeat(400), '14:00');
  assert.ok(performance.now() - luc < 2000, `mất ${Math.round(performance.now() - luc)} ms`);
  const lap = ['14h ', 'hop khoa truoc 9h ', 'họp lúc 14h ', 'gặp cô Hoa ', 'mai, ', '11 11/11 ', 'Hoa ', '14h - 16h ', 'trước chiều nay '].map((mau) => `họp ${mau.repeat(80000 / mau.length)}14h`);
  lap.push(`họp ${'9h bạn An\n'.repeat(8000)}14h bạn Bình`); // ca nào cũng chỉ có giờ và tên: lùi về ca trước có giới hạn, không thì tràn ngăn xếp
  for (const t of [...lap, `${'1/12 2/12 '.repeat(20)}trực 14h`]) { // một dãy ngày ngắn cũng đủ làm biểu thức viết ẩu chạy mãi không xong
    for (const chay of [() => gioLaHanChot(t, '14:00'), () => laHanChot({ buoi: 'chieu', tin_goc: t }), () => laCuocHen(`Gặp ${t}`)]) {
      // Lấy lần nhanh nhất trong ba lần: máy chạy nhiều tệp thử cùng lúc thì một lần đo có thể chậm vì phải chờ.
      const mat = [];
      do { const dau = performance.now(); chay(); mat.push(performance.now() - dau); } while (mat.length < 3 && mat.at(-1) >= 200);
      assert.ok(Math.min(...mat) < 200, `"${t.slice(0, 30)}..." dài ${t.length} ký tự mất ${Math.round(Math.min(...mat))} ms`);
    }
  }
});
