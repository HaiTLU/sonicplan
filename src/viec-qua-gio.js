// Cuộc hẹn đã qua giờ (họp, gặp, dự, khám, sự kiện lấy từ Lịch) thì không còn gì để làm: bản tin và trợ lý không đưa lại (PM dặn 26/12/2026).
// Luật nhận cuộc hẹn chặt có chủ đích: giấu nhầm một việc phải làm hại hơn bỏ sót một cuộc hẹn. Đo ngày 26/12/2026: số ở DECISIONS.md.
// Tên là cuộc hẹn khi mở đầu bằng chữ hẹn (họp, gặp, dự...), các đoạn sau đó ngắn, và không có động từ việc, tên sản phẩm hay chữ chỉ hạn chót.

import { khongCoNhan, KHONG_PHAI_SUA_DU_LIEU, khongPhaiSuaDuLieu } from './nhat-ky-hanh-dong.js';
import { BUOI, congNgay, khungGio, ngayCoThat, ngayVN, sangUTC } from './tien-ich.js';

const CHU = '[\\p{L}\\p{N}_]'; // \w của JavaScript không nhận chữ có dấu
const dau = (mau) => new RegExp(`^(?:${mau})(?!${CHU})`, 'u');
const tu = (mau) => new RegExp(`(?<!${CHU})(?:${mau})(?!${CHU})`, 'u');

// Nhóm họp: phần sau không có động từ việc thì là cuộc hẹn.
const HOP = dau('tham dự(?! (?:đấu )?thầu| khảo sát| cuộc thi| giải)|dự (?:họp|buổi|lễ|hội|liên hoan|tiệc|lớp|khai|sinh nhật|tọa đàm|toạ đàm|workshop)|họp|cuộc họp|lịch (?:họp|làm việc với)'
  + '|tham gia (?:cuộc họp|họp|buổi|lớp|hội nghị|hội thảo|tọa đàm|toạ đàm|workshop|lễ|phỏng vấn)|invitation(?=\\s*:)');
// Nhóm gặp: cả tên không có động từ việc mới là cuộc hẹn, vì "gặp", "đi", "lên" hay đứng đầu một việc phải làm.
const DU = `dự(?! (?:án|toán|thảo|thầu|kiến|trù|phòng|báo|chi)(?!${CHU}))`; // dự họp, dự lễ; không phải dự án, dự toán
const GAP = dau('hẹn gặp|gặp(?! (?:lỗi|sự cố|vấn đề|trục trặc|khó khăn|vướng mắc))|có mặt(?! bằng)|ăn (?:sáng|trưa|tối|cơm|cưới|tiệc)|tập (?:với|cùng|lúc|gym|luyện|yoga|bơi)|đón(?! đầu)|(?:tái )?khám(?! phá| nghiệm)'
  + '|tiếp (?:đoàn|khách|đối tác)|tiếp(?= (?:anh|chị|thầy|cô) )|lịch (?:hẹn|gặp|làm việc|khám)|đi (?:dự|họp|gặp|ăn|khám|tiêm|thăm|đón|công tác|tập|học|xe (?:cơ quan|trường))|(?:qua|đến|lên)(?=(?: \\S+){1,3} lúc \\d)'
  + `|(?:qua|đến|lên) (?!lịch|dự |kế hoạch|danh sách|phương án|nội dung|báo|kịch|khung|bảng|đề|ý|chương|mẫu|đơn|bài|thư)(?:\\S+ ){0,4}(?:(?<!(?:phòng|tài liệu|biên bản) )họp|gặp|${DU}|ăn|chúc mừng|thăm|khám)`);
// "Lên" hay đứng đầu việc soạn thảo (lên kinh phí, lên hồ sơ): theo sau phải là nơi chốn, động từ hẹn hoặc tên riêng mới là đi tới đó.
const LEN_NOI = dau('lên (?:họp|gặp|ăn|thăm|khám|bộ(?! (?:hồ sơ|tài liệu|slide|câu hỏi|mẫu|ảnh|quy))|vụ|cục|sở|ubnd|ủy ban|uỷ ban|quận|phường|tỉnh|trường|khoa|phòng|ban|viện|trung tâm|công ty'
  + '|tầng|lầu|nhà|chỗ|quán|khách sạn|cơ quan|văn phòng|hội trường|hà nội|hòa lạc|hoà lạc)');
const LEN_TEN_RIENG = /^Lên \p{Lu}\p{Ll}/u;
// Tên mở đầu bằng chính sự kiện. Chỉ nhận khi cả tên không có động từ việc và không có phần tách bằng dấu câu, vì phần đó hay là sản phẩm phải làm ("Hội thảo: bản nháp").
const SU_KIEN = dau('giao ban|hội nghị|hội thảo|tọa đàm|toạ đàm|seminar|workshop|webinar|(?:zoom|meeting) (?:với|cùng)|phỏng vấn|coi thi|tập huấn|làm việc (?:với|cùng|tại)|(?:tham gia |tập trung )?đá bóng'
  + '|buổi (?:họp|gặp|làm việc|lễ|tập huấn|giao lưu|tọa đàm|toạ đàm)|lễ (?:khai|bế|ký|kí|trao|tốt nghiệp|kỷ niệm|kỉ niệm|công bố|ra mắt|cưới|khánh thành|khởi công|tổng kết|sơ kết)');

const DONG_TU_VIEC = tu('nộp|lấy|k[ýí](?! kết)|gửi|trả|nhận|rút|mua|xin|photo|in|công chứng|chuẩn bị|soạn|lập|chốt|đăng ký|hoàn thành|hoàn thiện|thanh toán|bảo dưỡng|sửa'
  + '|(?<!trao )(?<!chuyển )đổi(?! mới)|duyệt|kiểm tra|rà soát|rà|tổng hợp|cập nhật|xác nhận|phản hồi|(?<!bài )báo(?! cáo)|nhắn|gọi|hỏi|nhờ|đặt|đưa|chuyển(?! đổi)|tìm|bổ sung|điền|đăng'
  + '|theo dõi|xong|rồi|đóng|giao(?! ban| lưu)|lùi|dời|huỷ|hủy|mang|nhắc|(?<!(?:lời|giấy|thư) )mời|thông báo');
// Chỉ xét với nhóm gặp, vì tên cuộc họp hay có các chữ này ("Họp bố trí nhân sự"). Chừa "làm việc", người tên Thu, "Đào tạo", "vận tải".
const DONG_TU_THEM = tu('viết|ghi|làm(?! việc)|xem|quyết toán|(?:hoàn|tạm) ứng|thanh l[ýí]|đối chiếu|đối soát|mượn|thuê|cài|lắp|tắt|dọn|xử l[ýí]|khắc phục|giải quyết|scan|chọn|bố trí|sắp xếp|chỉnh|so sánh|góp ý'
  + '|cung cấp|liên hệ|tóm tắt|book|chụp ảnh|thu (?:tiền|học phí|phí|nợ|lại|hồi)|(?<!(?:chương|quy|công|lịch|tiến|giáo|lộ|hành|quá) )trình(?! (?:bày|độ))|đòi|giục|kê|phát(?! (?:triển|động|biểu|hiện))|mở (?:tài khoản|lớp|thẻ|khóa|khoá)|kiểm (?:kê|đếm|hàng)|(?<!vận )tải|(?<!đào )(?<!sáng )tạo');
// Phần sau dấu câu hoặc chữ "và" hay là việc phải làm ("Họp BGH: làm slide", "Dự hội thảo và viết báo cáo"). Chỉ coi cả tên là cuộc hẹn khi phần đó
// là nơi chốn, giờ giấc, người dự, việc cùng loại, tên dự án hoặc tên riêng (chữ viết tắt in hoa, hai chữ hoa liền nhau, một chữ hoa đứng cuối).
const MOC_TACH = new RegExp(`[:,;]\\s*|\\s[-–]\\s+|(?<!${CHU})và\\s+`, 'gu');
const TEN_RIENG = new RegExp(`^(?:\\p{Lu}[\\p{Lu}\\p{N}&]+(?!${CHU})|\\p{Lu}${CHU}*(?:\\s+\\p{Lu}|$))`, 'u');
const VE_SAU_DUOC = dau('phòng|tầng|tại|ở|hội trường|sảnh|tòa|toà|nhà|khu|cơ sở|quán|khách sạn|link(?!.* cho )|zoom|online|trực tuyến|lúc|từ|khoảng|sáng|trưa|chiều|tối|ngày|mai|thứ|ca|buổi|kỳ|học kỳ|kh(?:óa|oá)(?= \\d)|với|cùng|có|gồm|cả'
  + '|anh|chị|em|cô|chú|bác|thầy|ông|bà|bạn|đoàn|nhóm|khoa|ban(?! hành)|bộ môn|lớp|viện|trường|trung tâm|công ty|đối tác|khách|họp|gặp|ăn|dự (?:án|lễ|họp|buổi|tiệc|lớp|giờ)|đề án|thăm|chúc mừng|giao lưu|học|đào tạo|về');
function coViecVeSau(t) {
  return [...t.matchAll(MOC_TACH)].some((m) => {
    const sau = t.slice(m.index + m[0].length);
    const thuong = sau.toLowerCase();
    return /^\p{L}/u.test(sau) && (DONG_TU_THEM.test(thuong) || !(TEN_RIENG.test(sau) || VE_SAU_DUOC.test(thuong)));
  });
}
// Đoạn là chữ nằm giữa hai từ nối (với, tại, lúc, dấu phẩy...). Quanh cuộc hẹn chỉ có đoạn ngắn: người, đơn vị, nơi, giờ. Đoạn dài là có việc phải làm
// chen vào ("Gặp cô Hoa thống nhất danh sách giảng viên"), nên không cần kể hết động từ. Sau chữ nói chủ đề thì dài bao nhiêu cũng được.
// Các chữ viết hoa liền nhau là một tên riêng, tính là một chữ. Từ nối viết hoa cũng là tên: cô Mai, anh Sáng, phòng Nhân sự. Đơn vị đứng ngay sau tên
// ("cô Hoa phòng Tài chính", "anh Bình bên Viện Kinh tế") là một đoạn riêng, không có dấu cách ở đầu, tối đa 4 chữ.
const NGUOI = '(?:anh|chị|em|cô|chú|bác|thầy|ông|bà|ứng viên)';
const DON_VI = 'bên|phòng|ban(?! hành)|khoa|viện(?! phí)|sở(?! (?:hữu|thích))|bộ(?! (?:hồ sơ|tài liệu|slide|câu hỏi|mẫu|ảnh|quy))|cục|vụ(?! việc)|trường(?! hợp)|đại học|trung tâm|công ty|tập đoàn|ngân hàng';
const KEM_GIO = '(?= (?:\\d|này|sau|tới|mai|kia|hôm|sáng|trưa|chiều|tối|ngày|tuần|tháng|giờ|buổi))'; // "buổi sáng" là giờ, "xếp buổi thi" là việc
const TU_NOI = `với|cùng|và|tại|ở|trong|trên|vào|từ|đến|lúc|khoảng|tầm|(?<!${NGUOI} )(?:mai|sáng|nhân(?! sự))|trưa|chiều|tối|hôm|thứ(?! tự)|theo|của|do|online|trực tuyến|(?:ngày|buổi|cuối)${KEM_GIO}`;
const TEN = `\\p{Lu}${CHU}*(?: \\p{Lu}${CHU}*)*`;
const NOI = new RegExp(`[,;:()]|\\s[-–]\\s|(?<!${CHU})(?:${TU_NOI})(?!${CHU})|(?<=(?<!${CHU})${TEN} (?:bên )?)(?=(?:${DON_VI})(?!${CHU}))`, 'gu');
const SO_CHU = new RegExp(`${TEN}|\\S+`, 'gu');
// Sau tên riêng còn hai chữ thường ("cô Hoa khớp điểm", "phòng CNTT nghiệm thu") thì đó là việc. Sau tên người, một chữ rồi tới từ nối cũng vậy ("cô Hoa nhập vào sổ").
// Chừa chức danh, đơn vị ("thầy Hiệu trưởng", "cô Hoa giáo vụ", "giao ban Trung tâm"), việc cùng gặp nhau ("đoàn Hàn Quốc thăm trường") và chữ tả sự kiện ("hội thảo AI quốc tế").
const SAU_TEN = `họp|gặp|ăn|dùng bữa|cà phê|${DU}|thăm|tham quan|làm việc|cho (?:(?:giảng|sinh|học|nhân) viên|cán bộ)|ứng dụng|quốc tế|cấp trường|sinh viên|cơ bản|nâng cao|(?:tuần|tháng|đầu|giữa)${KEM_GIO}|(?:giáo vụ|kế toán|trưởng phòng|trưởng khoa)(?=\\s*$)`;
const TEN_THAT = `(?!(?:Giám|Hiệu|Chủ|Trưởng|Phó|Viện|Trung tâm|Đại học) )${TEN}(?! (?:${SAU_TEN})(?!${CHU}))`;
const TEN_ROI_VIEC = new RegExp(`(?<!${CHU})${TEN_THAT}(?: \\p{Ll}${CHU}*){2}|(?<=${NGUOI} )${TEN_THAT} \\p{Ll}${CHU}* $`, 'u');
const LA_NGUOI = new RegExp(`^ (?:${NGUOI}|đoàn|công ty|đối tác|khách)(?!${CHU})`, 'iu'), VIET_TAT = /^ \p{Lu}{2}/u;
const CHU_DE = 'về|vv|v\\/v|bàn|trao đổi|trình bày';
const SAU_CHU_DE = new RegExp(`(?<!${CHU})(?:${CHU_DE}|để)(?!${CHU})`, 'iu');
const coDoanDai = (duoi) => duoi.split(SAU_CHU_DE)[0].split(NOI).some((doan, i) => {
  const sauNoi = i > 0 && /^\s/.test(doan); // sau từ nối hay là tên nơi chốn ("ở khoa Công nghệ thông tin") nên chỉ xét khi là người, đoàn khách hoặc tên viết tắt
  return doan.match(SO_CHU)?.length > (sauNoi ? 5 : 4) || ((!sauNoi || LA_NGUOI.test(doan) || VIET_TAT.test(doan)) && TEN_ROI_VIEC.test(doan));
});
// Tên sản phẩm phải làm ra, trừ khi cuộc hẹn là để bàn về nó: "Họp BGH slide tổng kết", "Đi công tác Nhật hồ sơ visa".
const BAN_VE = tu(`${CHU_DE}|xem xét|thảo luận|góp ý|thẩm định|xét|chấm|nghiệm thu`);
const SAN_PHAM = 'danh sách|kịch bản|slide|tài liệu|biên bản|hồ sơ|giấy mời|thư mời|backdrop|maket|poster|banner|giáo trình|kỷ yếu|minh chứng|bản (?:cuối|nháp|cứng|in|dịch|word|tiếng)';
const coSanPham = (mau) => { const re = tu(mau); return (duoi) => re.test(duoi.split(BAN_VE)[0]); };
const SAN_PHAM_HOP = coSanPham(SAN_PHAM);
const SAN_PHAM_GAP = coSanPham(`${SAN_PHAM}|số liệu|báo cáo|kế hoạch|dự toán|kinh phí|nội dung|phương án|dự thảo|phân công|tiết mục|phông|quà|vé`); // tên cuộc họp hay có các chữ này
const LICH_CA_KY = /^lịch .*(?:tháng|quý|tuần|kỳ|năm) (?:\d|này|tới|sau)/; // "Lịch họp tháng 1": bảng lịch phải lập, không phải một cuộc họp
const NHAN_DUOC = /^(?:\[(?:gấp|khẩn|quan trọng|zalo|gmail|email|mail|thư|telegram|lịch)\]\s*)*$/; // nhãn khác hay là sản phẩm: "[Slide] Họp BGH"
// Chữ báo đây là hạn chót. "Lần trước", "như tuần trước 9h" là chuyện đã qua, không phải hạn; "gặp trong tuần trước 17h thứ Sáu" thì là hạn.
const MOC_HAN = `(?<!(?:lần|hôm|bữa|kỳ|buổi|đợt|như (?:tuần|tháng)) )(?:(?<!(?:tuần|tháng) )trước(?! (?:đây|mắt|tiên))|trước(?=\\s*\\d))|trc|truoc|(?<!ngắn )(?<!dài )(?<!trung )hạn(?: chót| cuối)?|(?:muộn|chậm|trễ) (?:nhất|lắm)|(?:không|ko|k|đừng) (?:quá|(?:muộn|chậm|trễ) hơn)|deadline`;
const TEN_BUOI = 'sáng|trưa|chiều|tối';
const HAN_CHOT = tu(`${MOC_HAN}|đến kỳ|chưa|kịp|trong (?:${TEN_BUOI}|hôm|ngày|tuần|tháng)`);
const CO_CHU_THUONG = new RegExp(`(?<!${CHU})\\p{Ll}`, 'u');

export function laCuocHen(tieuDe) {
  const [, nhan, ten] = /^((?:\[[^\]]*\]\s*)*)([^]*)$/.exec(String(tieuDe || '').slice(0, 300).normalize('NFC').replace(/\s+/g, ' ').trim());
  const s = ten.toLowerCase(), t = CO_CHU_THUONG.test(ten) ? ten : s; // tên gõ toàn chữ hoa, hay Hoa Đầu Mỗi Chữ, thì không còn dấu hiệu tên riêng
  if (!s || HAN_CHOT.test(`${nhan}${ten}`.toLowerCase()) || !NHAN_DUOC.test(nhan.toLowerCase()) || LICH_CA_KY.test(s)) return false;
  if (!s.startsWith('invitation:') && coViecVeSau(t)) return false; // sau "Invitation:" là tên sự kiện do Lịch ghi
  if (s.startsWith('lên ') && !LEN_NOI.test(s) && !LEN_TEN_RIENG.test(ten)) return false;
  const hop = HOP.exec(s);
  if (hop) return !DONG_TU_VIEC.test(s.slice(hop[0].length)) && !SAN_PHAM_HOP(s.slice(hop[0].length));
  const suKien = SU_KIEN.exec(s);
  const mo = suKien || GAP.exec(s);
  const duoi = mo && s.slice(mo[0].length);
  if (!mo || coDoanDai(t.slice(mo[0].length)) || SAN_PHAM_GAP(duoi) || DONG_TU_VIEC.test(s) || DONG_TU_THEM.test(s)) return false; // xét cả tên: "Lên cơ quan làm slide họp"
  return !suKien || !/[,;:]| - /.test(s);
}

// Tin gốc nhắc giờ hẹn theo nghĩa nào: giờ diễn ra ("họp lúc 14h"), hạn của cuộc hẹn ("gặp cô Hoa trước 14h"), hay không rõ ("phòng đóng cửa lúc 16h30", "11h thầy đi rồi")?
// Chỉ là giờ diễn ra khi gắn với chữ hẹn trong cùng mệnh đề. Không rõ thì coi như hạn chót: nêu thừa một cuộc hẹn đỡ hại hơn giấu một việc phải làm.
// Việc chỉ ghi buổi thì xét chữ chỉ buổi. Tin không nhắc giờ đó thì tin vào giờ hẹn.
const CHU_GIO = `(?<!${CHU})(?:${TEN_BUOI}|nay|mai|mốt|hôm|ngày|thứ|hai|ba|tư|năm|sáu|bảy|chủ nhật|cn|tuần|tháng|này|tới|đúng|khoảng|tầm|lúc|vào|hồi|từ|cuối|đầu|giữa|buổi|\\d{1,4}(?:[/.]\\d{1,4})*(?![/.]\\d))(?!${CHU})`; // chặn hai đầu để mỗi chữ, mỗi ngày chỉ khớp một cách, không thì chuỗi "1/12 2/12 3/12..." làm treo
const GIO = `(?<![\\d.,:/])(\\d{1,2})\\s*(?:(?:h|g|giờ)(?!\\p{L})|:\\d|\\.(?:00|15|30|45)(?![.\\d])|(?:rưỡi|${TEN_BUOI})(?!\\p{L}))\\d{0,2}`;
const MOI_GIO = new RegExp(GIO, 'gu'), CO_GIO = new RegExp(GIO, 'u');
const GIO_CUOI = new RegExp(`^\\s*(?:[-–]|đến|tới)\\s*${GIO}`, 'u'); // "14h đến 16h họp": 14h mới là giờ hẹn
const MOI_BUOI = { sang: new RegExp(`(?<!${CHU})(?:sáng|trưa)(?!${CHU})`, 'gu'), chieu: new RegExp(`(?<!${CHU})(?:chiều|tối)(?!${CHU})`, 'gu') };
const HET_CAU = new RegExp(`[,;!?\\n]|\\.(?!\\d)|(?<!${CHU})(?:nên|vì|kẻo|nhưng|rồi|nhé|nha|nhá|ạ)(?!${CHU})`, 'u'); // tin Zalo hay thiếu dấu phẩy

const XUNG = 'anh|chị|em|a|e|c|ae|mn|mình|bạn|tôi|ta|con|cháu|sếp|mọi người|cả nhà|chúng ta'; // cả lối viết tắt của Zalo
// "Qua, lên, sang" là đi tới cuộc hẹn khi người đi là người nói, người nghe hoặc khách; "11h thầy sang Hòa Lạc" là thầy đi mất.
const DI_TOI = `(?<=(?:^|${CHU_GIO}|(?<!${CHU})(?:${XUNG}|thầy cô|sẽ|phải|cần|nhớ|cứ|mới|mời|hẹn|(?:bên|đoàn|công ty|đối tác|khách)(?: \\S+){0,3}))\\s*)(?:(?<!(?:hôm|đêm) )qua|lên|xuống|ghé|sang)`;
const CHU_HEN = tu(`(?<!(?:phòng|không|ko|chưa) )(?:(?:họp|gặp|${DU}|(?:có (?:cuộc )?)?hẹn|(?<!đoàn )khám|(?<!nhịn )ăn|phỏng vấn|làm việc(?! từ)|giao ban|hội thảo|hội nghị|đại hội|tọa đàm|toạ đàm|seminar|workshop|webinar|zoom|meeting|call|tập huấn|(?<!nghỉ )lễ(?! (?:tân|phục))|(?<!(?:lịch|đề|kỳ|điểm) )thi(?! (?:công|đua|hành))`
  + '|tập(?! (?:tin|thể|đoàn|hợp))|(?<!trực )tiếp(?! (?:tục|theo|nhận|cận))|đón|(?<!(?:thư|giấy|lời) )mời|tham gia|tiệc|tất niên|cà phê|trao đổi|bắt đầu|khai mạc|khai giảng|bế giảng|diễn ra|(?<!ban )tổ chức|sinh hoạt|liên hoan|chúc mừng|sinh nhật|cưới|đá bóng'
  + `|bảo vệ (?:luận|đồ án|đề tài)|có mặt|tập trung|rảnh|có bận|đi công tác|xe chạy|xuất phát|hạ cánh|buổi(?! (?:${TEN_BUOI}))|(?:chờ|đợi) (?:${XUNG}|ở|tại)|(?:đến|tới)(?! (?:hạn|kỳ|khi|hết|nay|giờ|khoảng|tầm|\\d))`
  + `|(?:(?<!(?:kín|hết|kẹt|vướng|trùng|đầy) )(?:lịch trống|(?<!có )lịch)|thời gian|(?:dời|đổi|chuyển|lùi|hoãn)(?: (?:lịch|giờ|lại|sang|xuống|lên|qua|về|thành))*)(?=(?:[^\\p{L}\\p{N}]|${CHU_GIO})*$))|${DI_TOI})`);
// Chữ hẹn không tính khi nằm trong câu nói về việc khác: "16h em lập danh sách dự họp", "danh sách dự lễ nộp lúc 16h", "họp xong gửi biên bản lúc 16h".
// Nói về chính cuộc hẹn: "nhắc anh họp lúc 9h", "dời họp sang 9h", "xác nhận lịch họp 9h".
const LOI_NOI = 'báo|nhắn|gọi|hỏi|nhờ|xin|nhắc|mời|thông báo|đổi|chuyển|lùi|dời|đặt lịch|xác nhận(?=(?: giúp (?:anh|chị|em|mình))? (?:lịch|cuộc|buổi|giờ|có mặt))';
const VIEC_KHAC = `(?<!(?:tổng|nhà|xác) )(?!(?:${LOI_NOI})(?!${CHU}))(?:${DONG_TU_VIEC.source}|${DONG_TU_THEM.source})`;
const TEN_VIEC = `${SAN_PHAM}|số liệu|báo cáo|kết luận|kết quả|phiếu|bài|nội dung|bảng|file|tệp`;
// "Chốt lịch họp 15h", "họp chốt 15h" là báo giờ họp. "15h chốt lịch họp giúp anh", "phòng Đào tạo chốt lịch lúc 16h", "thực đơn ăn trưa chốt lúc 9h" thì không,
// nên chỉ chừa khi chữ chốt đứng trước giờ và đi liền với chữ họp, gặp.
const CHOT_HEN = new RegExp(`(?<!${CHU})(?:chốt(?=(?: (?:lại|luôn))?(?: (?:lịch|giờ))? (?:họp|gặp|hẹn|phỏng vấn|cuộc|buổi)(?!${CHU}))|(?<=(?<!${CHU})(?:họp|gặp|hẹn) )chốt(?=(?: (?:là|lúc|vào))?\\s*$))`, 'gu');
const boChot = (chu) => chu.replace(CHOT_HEN, ' ');
const CAN_AI = (chu, cuoi = '$|') => `cần(?! (?:${cuoi}(?:${chu})(?!${CHU})))`; // "anh cần em qua" là cần người; "anh cần công văn họp" là cần một thứ
const CHAN_TRUOC = new RegExp(`${VIEC_KHAC}|${tu(`${TEN_VIEC}|${CAN_AI(XUNG)}`).source}`, 'u');
const CHAN_GIUA = new RegExp(`${VIEC_KHAC}(?:\\s+${CHU_GIO})*\\s*$|${tu(`gửi|nộp|trả|đóng|xong|(?<!giờ )nghỉ|phải(?! (?:có mặt|họp|gặp|dự|đến|tới|là|đúng))|${CAN_AI(`có mặt|họp|gặp|đi|đến|qua|lên|${XUNG}`, '')}`).source}|${GIO}`, 'u');
const CHAN_SAU = new RegExp(`${VIEC_KHAC}|${tu(`${TEN_VIEC}|không|ko|bận|nghỉ|về|để|phải có(?! mặt)|${CAN_AI(XUNG)}`).source}|${GIO}`, 'u');
const HAN_TRUOC = new RegExp(`${tu(`${MOC_HAN}|(?:cham|muon|tre) nhat|han(?: chot)?|khong quá|dl|kip`).source}|(?<!${CHU})(?:đến|tới|hết|sau|qua|quá|kịp|trong|nội|hơn|den|het)(?: (?:tận|hết|vòng))?:?\\s+(?:(?:trước|là|giờ nghỉ|(?!lúc|vào)${CHU_GIO}):?\\s+)*$`, 'u');
const HAN_SAU = new RegExp(`^(?:\\s+${CHU_GIO})*\\s+(?:là\\s+)?(?:hết|hạn|(?<=là )chốt|đóng|kh(?:óa|oá) (?:form|link|sổ|cổng|đăng ký|danh sách)|nghỉ|deadline|(?:muộn|chậm|trễ) (?:nhất|lắm)|(?<=là )cùng|đổ lại|trở (?:đi|lại|về)|(?:phải|cần) (?:xong|nộp|gửi))(?!${CHU})`, 'u');
const DEM = `${XUNG}|thầy|cô|các|dạ|vâng|ok|vậy|thế|đó|là|thì|nhớ|vẫn|được(?: không)?|ơi|à|alo`;
const MO_DAU = new RegExp(`(?:^|(?<!${CHU})(?:${DEM}|bảo|dặn|nói|${LOI_NOI}))$`, 'u');
const CHI_GIO = new RegExp(`^(?:[^\\p{L}\\p{N}]|${CHU_GIO}|(?<!${CHU})(?:${DEM}|chốt|như|(?:lần|hôm|bữa) trước)(?!${CHU}))*$`, 'u');
const O_DAU = new RegExp(`^(?:\\s*${CHU_GIO})*\\s*(?:ở|tại)\\s`, 'u');
const MOI_CHU_GIO = new RegExp(`${CHU_GIO}|[\\s:-]+`, 'gu');
const boGio = (chu) => chu.replace(MOI_CHU_GIO, ' ').replace(/ +/g, ' ').trim();
// Câu nhờ gặp không kèm giờ thì giờ ở câu bên là của việc người kia: "9h thầy họp, anh gặp thầy nhé". Trừ khi giờ đó gắn với chữ nói về chính cuộc gặp.
const NHO_GAP = new RegExp(`(?<!(?:không|ko|chưa) )gặp|(?:(?<!(?:hôm|đêm) )qua|lên|ghé|sang) (?:(?:phòng |chỗ |nhà )?(?:${XUNG}|cô|thầy|chú|bác)|sớm|trước|ngay|luôn)(?!${CHU})`, 'u');
const NOI_NHAN = /^(?:qua|lên|xuống|ghé|sang|đến|tới)$/u;
const HEN_GAP = /^(?:gặp|hẹn|qua|lên|xuống|ghé|sang|đến|tới|chờ|đợi|rảnh|lịch|mời|thời gian|dời|đổi|chuyển|lùi|hoãn|có mặt|có bận)/u;

// Hai giờ kể liền nhau thì cùng một nghĩa: "họp khoa 9h và 14h", "9h sáng và 14h chiều mai họp khoa".
const GIO_TRUOC_DO = new RegExp(`${GIO}(?:\\s+${CHU_GIO})*\\s+(?:và|hoặc|hay)\\s+(?:${CHU_GIO}\\s+)*$`, 'u');
const GIO_DUOI = new RegExp(`${GIO}(?:\\s+${CHU_GIO})*\\s*$`, 'u'); // "3 ca: 9h, 10h, 11h"
const GIO_KE_TIEP = new RegExp(`^(?:\\s+${CHU_GIO})*\\s+(?:và|hoặc|hay)\\s+(?:${CHU_GIO}\\s+)*${GIO}`, 'u');

// Tin về một buổi họp hay kèm hạn của việc quanh nó: giờ mở đầu một ý mới (sau " - ", ":", "(") rồi tới việc phải làm ("Tối nay họp chi bộ - 15h nộp báo cáo"),
// hay giờ đi với chữ chốt ("Ai đi họp thì nhắn cô, 15h chốt nhé"). "Họp giao ban 15h chốt nhé" thì vẫn là giờ họp.
const Y_MOI = new RegExp(`(?:\\s[-–]|:|\\()\\s*(?:${CHU_GIO}\\s+)*$`, 'u');
const VIEC_LIEN_SAU = new RegExp(`^(?:\\s+${CHU_GIO})*(?:\\s+(?:(?:${XUNG}|cô|thầy|các)(?: \\S+){0,2}))?\\s+(?:${VIEC_KHAC}|xong|phải(?! có mặt)|${CAN_AI(XUNG)})(?!${CHU})`, 'u');
const CHOT_SAU = new RegExp(`^(?:\\s+${CHU_GIO})*\\s+chốt(?!${CHU})(\\s+(?!(?:luôn|vậy|thế)(?!${CHU}))\\p{L})?`, 'u');
const HOI_AI = tu('ai|nào|danh sách|khách mời|số người|thành phần|vé|suất');
const laHanQuanhHen = (truoc, sau) => {
  const chot = CHOT_SAU.exec(sau);
  return (Y_MOI.test(truoc) && VIEC_LIEN_SAU.test(sau)) || Boolean(chot && (chot[1] || CHI_GIO.test(truoc) || HOI_AI.test(truoc)));
};
// "Họp khoa 9h đổi thành 14h": chữ đổi đứng ngay trước giờ mới thì xét từ chữ đổi, bỏ qua giờ cũ nằm giữa nó và chữ họp.
const DOI_SAT = tu(`(?:dời|đổi|chuyển|lùi|hoãn)(?: (?:lịch|giờ|lại|sang|xuống|lên|qua|về|thành))+(?=(?:[^\\p{L}\\p{N}]|${CHU_GIO})*$)`);

// "Chuyển từ 14h sang 15h30", "dời lịch họp khoa 9h sang 15h": bỏ giờ cũ đi thì chữ họp, chữ đổi mới đứng gần giờ mới.
const GIO_CU = new RegExp(`\\s+từ\\s+${GIO}(?:\\s+${CHU_GIO})*(?=\\s+(?:sang|thành)(?!${CHU}))|(?<=(?<!${CHU})(?:dời|đổi|chuyển|lùi|hoãn)(?: \\S+){0,4})\\s+(?:từ\\s+)?${GIO}(?:\\s+${CHU_GIO})*(?=\\s+(?:sang|xuống|lên|qua|về|thành|đến|tới)(?!${CHU}))`, 'gu');
// "Phỏng vấn mai: 9h bạn An, 10h bạn Bình, 15h bạn Chi": ca sau chỉ có giờ và tên thì cùng nghĩa với ca trước.
const CHI_TEN = new RegExp(`^(?:\\s+${CHU_GIO})*\\s+(?:bạn|anh|chị|em|thầy|cô|ông|bà|khối|khoa|lớp|nhóm|tổ|ca|phòng|đoàn|ban|bên|ứng viên)(?: (?!(?:đi|về|ra|rời|bay|phải|có)(?!${CHU}))\\S+){1,4}\\s*$`, 'u');
// Tin gõ không dấu: các danh sách trên chỉ có chữ có dấu, nên xét gọn cả mệnh đề. Có chữ hẹn mà không có chữ chỉ hạn hay việc phải làm thì là giờ hẹn.
const HEN_KD = tu('hop|gap|hen|an (?:sang|trua|toi|com|tiec)|tap|kham|phong van|giao ban|hoi (?:thao|nghi)|dai hoi|toa dam|du|co mat|lich|tiep|don|le|thi|sinh hoat|(?:qua|len|den) (?:cho|phong|gap)');
const VIEC_KD = tu('nop|gui|ky (?:giup|to|cong|hop dong|quyet|van ban|nhay|duyet)|duyet|xong|han|(?<!(?:co mat|lan|hom|bua|tuan) )(?:truoc|trc)|deadline|tra|nhan|in|lay|bao cao|tai lieu|danh sach|slide|file|ho so|bien ban|cham|muon|tre|dong cua|khoa so|kip|can|phai(?! (?:co mat|hop|gap|du|den))|di roi|(?:co|bi|dang) ban|ban (?:roi|hop|day|viec)|nghi|(?:den|toi|het)(?= \\d)|bat buoc|chuan bi|dang ky|so (?:luong|lieu)');
const CHOT_KD = tu('chot'); // "15h chot nhe" là hạn, "chot 15h gap khach nhe" là giờ gặp
// Chữ chỉ hạn đứng ngay trước giờ thì giờ đó là hạn, dù chỗ khác trong tin nó đi với chữ hẹn: "gap co Hoa truoc 15h nhe, 15h co hop". "Nhu lan truoc 15h" là như lần trước.
const HAN_KD = new RegExp(`(?<!${CHU})(?:(?<!(?:co mat|(?:nhu|giong) (?:lan|hom|bua|tuan)) )(?:truoc|trc)|dl|deadline|han(?: chot)?|(?:cham|muon|tre) nhat|(?:ko|k|khong) qua)(?: (?:la|luc|vao|sang|trua|chieu|toi|nay|mai))*\\s+$`, 'u');
const KHOANG_KD = /(?<=\d\s*(?:h|g|gio)\d{0,2})\s*(?:den|toi)\s+\d{1,2}\s*(?:h|g|gio)\d{0,2}/g; // "hop tu 9h den 11h"
const nghiaKhongDau = (cau, i, m) => {
  if (HAN_KD.test(cau[i].slice(0, m.index).slice(-200))) return 'han';
  const c = [cau[i], cau[i - 1], cau[i + 1]].find((x) => x && [VIEC_KD, HEN_KD, CHOT_KD].some((re) => re.test(x)));
  return c && HEN_KD.test(c) && !VIEC_KD.test(c.replace(KHOANG_KD, ' ')) ? 'hen' : '';
};

// Nghĩa của một lần nhắc giờ trong mệnh đề thứ i: 'hen' là giờ diễn ra, 'han' là hạn của cuộc hẹn, '' là không rõ. lui: số mệnh đề đã lùi về trước để tìm nghĩa.
function nghiaGio(cau, i, m, lui = 0) {
  let truoc = cau[i].slice(0, m.index).slice(-200), sau = cau[i].slice(m.index + m[0].length).slice(0, 200).replace(GIO_CUOI, '');
  const benTrai = cau.slice(Math.max(0, i - 3), i), benPhai = cau.slice(i + 1, i + 4);
  truoc = truoc.replace(GIO_TRUOC_DO, '').replace(GIO_CU, '');
  if (laHanQuanhHen(truoc, sau)) return '';
  if (CHI_GIO.test(truoc)) sau = sau.replace(GIO_KE_TIEP, '');
  if (CHI_GIO.test(truoc) && O_DAU.test(sau)) return 'hen'; // "14h ở phòng 302 nhé"
  if (CHI_GIO.test(truoc) && CHI_GIO.test(sau)) { // mệnh đề chỉ có giờ: nghĩa nằm ở mệnh đề kề bên
    const coNghia = (c) => !CHI_GIO.test(c.replace(MOI_GIO, ' ')), trai = benTrai.findLast(coNghia), phai = benPhai.find(coNghia);
    if (!trai && !phai && cau.length < 4 && !HAN_SAU.test(sau)) return 'hen'; // cả tin chỉ có giờ: "15h nhé anh"
    truoc = `${(trai || '').slice(-200).replace(GIO_DUOI, ' ')} ${truoc}`;
    sau = `${sau} ${(phai || '').slice(0, 200)}`;
  }
  const tr = HOI_AI.test(truoc) ? truoc : boChot(truoc); // "số người dự họp chốt 15h nhé" là hạn báo số người
  const trai = DOI_SAT.exec(tr) || CHU_HEN.exec(tr), phai = CHU_HEN.exec(sau);
  const xa = phai && boGio(sau.slice(0, phai.index)); // chữ chen giữa giờ và chữ hẹn
  const noi = trai && !CHAN_TRUOC.test(tr.slice(0, trai.index)) ? tr.slice(trai.index + trai[0].length) : null; // chữ giữa chữ hẹn và giờ
  const ganTrai = noi !== null && !CHAN_GIUA.test(noi);
  const ganPhai = phai && !CHAN_SAU.test(sau.slice(0, phai.index));
  if (HAN_TRUOC.test(truoc) || HAN_SAU.test(sau)) {
    const viec = DONG_TU_VIEC.test(truoc);
    // Dặn đến sớm; "nộp hồ sơ trước 14h họp", chữ họp đứng liền sau giờ. Còn "gửi trước 17h qua email", "trước 9h lên nhóm này" là nơi nhận.
    if (/(?:có mặt|tập trung) trước\s*$/u.test(truoc) || (viec && ganPhai && !sau.slice(0, phai.index).trim() && !NOI_NHAN.test(phai[0]))) return 'hen';
    // "Gặp cô Hoa xong trước 15h" là hạn của cuộc gặp, nên "15h cô có họp" ở sau không thành giờ gặp.
    const henXong = noi !== null && !CHAN_GIUA.test(noi.replace(/ xong (?=\S+ *$)/u, ' '));
    return (henXong && !/^(?:đến|tới)$/u.test(trai[0])) || (ganPhai && !viec) ? 'han' : '';
  }
  const gan = ganTrai ? trai[0] : ganPhai && (!xa || (xa.split(' ').length < 5 && MO_DAU.test(boGio(truoc)))) ? phai[0] : '';
  const nhoGapBen = [...benTrai, ...benPhai].some((c) => NHO_GAP.test(c) && !CO_GIO.test(c)), nhoGap = nhoGapBen || NHO_GAP.test(sau);
  if (!gan && i && lui < 30 && CHI_GIO.test(truoc) && CHI_TEN.test(sau) && !CHAN_SAU.test(sau)) { const ke = [...cau[i - 1].matchAll(MOI_GIO)].at(-1); return ke ? nghiaGio(cau, i - 1, ke, lui + 1) : ''; }
  // "Em qua gặp thầy sớm nhé, 10h thầy phải lên lớp", "10h thầy phải gặp đoàn": người kia bận lúc 10h, không phải giờ gặp.
  const diMat = nhoGapBen && !ganTrai && (NOI_NHAN.test(gan) || /^(?:gặp|hẹn)$/u.test(gan)) && /(?:^| )phải$/u.test(xa || '');
  return gan && ((HEN_GAP.test(gan) && !diMat) || !nhoGap) ? 'hen' : '';
}
// Thư chữ thuần tự ngắt dòng ở khoảng 72 đến 78 ký tự, giữa câu; tin Zalo xuống dòng là hết ý. Không biết là kiểu nào nên đọc cả hai cách,
// chỉ cần một cách đọc ra hạn chót hay không rõ là nêu việc. Trả 'han', 'hen', '?' khi tin có nhắc giờ đó mà không rõ nghĩa, '' khi không nhắc.
const NGAT_DONG = /\n(?<=(?:^|\n)[^\n]{64,79}\n)(?=[\p{Ll}\d])/gu;
function nghiaTin(tinGoc, mau, cungGio) {
  const tin = String(tinGoc || '').normalize('NFC').replace(/[^\S\n]+/g, ' ');
  const ds = [tin, tin.replace(NGAT_DONG, ' ')].map((t) => {
    const cau = t.toLowerCase().split(HET_CAU).filter((c) => c.trim());
    const nhac = cau.flatMap((c, i) => [...c.matchAll(mau)].filter((m) => cungGio(m[1])).map((m) => [i, m]));
    if (nhac.length > 50) return '?'; // tin lặp bất thường: không đoán
    const nghia = nhac.map(([i, m]) => (/[à-ỹđ]/.test(t.toLowerCase()) ? nghiaGio(cau, i, m) : nghiaKhongDau(cau, i, m)));
    return ['han', 'hen'].find((x) => nghia.includes(x)) || (nghia.length ? '?' : '');
  });
  return ['han', '?'].find((x) => ds.includes(x)) || ds[0];
}
function nghiaLuc({ gio_hen: gioHen, buoi, tin_goc: tin }) {
  if (!gioHen) return MOI_BUOI[buoi] ? nghiaTin(tin, MOI_BUOI[buoi], () => true) : '';
  const gio = Number(String(gioHen).slice(0, 2));
  return nghiaTin(tin, MOI_GIO, (so) => Number(so) === gio || (so <= 12 && so % 12 === gio % 12));
}
const HAN_HOAC_KHONG_RO = new Set(['han', '?']);
export const gioLaHanChot = (tin, gio) => Boolean(gio) && HAN_HOAC_KHONG_RO.has(nghiaLuc({ gio_hen: gio, tin_goc: tin }));
export const laHanChot = (v) => Boolean(v.han_chot) || HAN_HOAC_KHONG_RO.has(nghiaLuc(v));
// Hạn chót hay nằm ngoài tin gốc: ở tin gửi ngay sau, hoặc ở câu nhắn thẳng cho bot (tin này không lưu). Lúc tạo việc thấy thì ghi dòng này vào ghi chú để nhớ.
// Tin không rõ là giờ gì cũng được ghi, nên lời ghi không khẳng định tin có nêu hạn.
export const GHI_HAN_CHOT = '[Hạn chót] Tin nhắn không nói rõ đây là giờ hẹn nên coi là hạn phải xong.';
export const ghiHanChot = (env, tc, id) => env.CSDL.prepare(
  "UPDATE viec SET ghi_chu = COALESCE(ghi_chu || char(10), '') || ?3 WHERE id = ?1 AND to_chuc_id = ?2 AND COALESCE(ghi_chu, '') NOT LIKE '%[Hạn chót]%'",
).bind(id, tc, GHI_HAN_CHOT).run();
const CAU_MAY_GHI = [GHI_HAN_CHOT, '[Hạn chót] Tin nhắn nêu hạn phải xong, không phải giờ hẹn.']; // câu sau: bản trước từng ghi
// Tin sau nói rõ giờ hẹn thì gỡ đúng câu máy đã ghi, không đụng tới chữ người dùng tự ghi, kể cả chữ gõ tiếp trên cùng dòng.
export async function boGhiHanChot(env, tc, id) {
  const { ghi_chu } = await env.CSDL.prepare('SELECT ghi_chu FROM viec WHERE id = ?1 AND to_chuc_id = ?2').bind(id, tc).first() || {};
  const moi = String(ghi_chu || '').split('\n').flatMap((dong) => {
    const cau = CAU_MAY_GHI.find((c) => dong.includes(c));
    return cau ? [dong.split(cau).map((x, i) => (i ? x.replace(/^ /, '') : x)).join('').trimEnd()].filter((x) => x.trim()) : [dong];
  }).join('\n');
  if (moi !== (ghi_chu || '')) await env.CSDL.prepare('UPDATE viec SET ghi_chu = ?3 WHERE id = ?1 AND to_chuc_id = ?2').bind(id, tc, moi || null).run();
}

const LA_LICH = new Set(['lich', 'lich_tlu']);
const AI_LO = new Set(['claude_tu_lam', 'claude_chuan_bi']); // AI đã xếp là việc soạn thảo: không phải cuộc hẹn, dù tên trông giống
const GIO_MS = 3600000;

// Lúc cuộc hẹn kết thúc (ms): giờ hẹn cộng 30 phút, hoặc hết buổi, như khung giờ đẩy sang Lịch. Cả ngày thì hết ngày. Không rõ giờ: null.
function hetLuc(v) {
  if (!ngayCoThat(v.han_ngay)) return null;
  const k = khungGio(v);
  if (k && Number.isNaN(sangUTC(v.han_ngay, k.bat_dau).getTime())) return null; // giờ sai dạng ("9h") còn trong dữ liệu cũ: không đoán, chỉ bỏ qua việc này
  if (k) return sangUTC(k.sang_ngay_sau ? congNgay(v.han_ngay, 1) : v.han_ngay, k.ket_thuc).getTime();
  return v.buoi === 'ca_ngay' || LA_LICH.has(v.nguon) ? sangUTC(congNgay(v.han_ngay, 1), '00:00').getTime() : null;
}

// Việc này là một cuộc hẹn, đã qua hay chưa.
export const laHen = (v) => LA_LICH.has(v.nguon) || (!AI_LO.has(v.nhom) && laCuocHen(v.tieu_de) && !laHanChot(v));
// Dùng khi quyết định gộp một tin vào việc cũ: giờ không rõ nghĩa thì coi là cuộc hẹn. Hiểu là hạn chót thì tin về buổi sau bị coi là nhắc lại việc đã xong.
export const coTheLaHen = (v) => LA_LICH.has(v.nguon) || (laCuocHen(v.tieu_de) && nghiaLuc(v) !== 'han');

// Việc đã giao còn được chờ, máy không tự đóng, không tự cất: ngày hỏi lại ở phía trước, tới ngày mà chưa nhắc được, hoặc mới nhắc đúng
// ngày hẹn. Nhắc thêm hôm sau mà vẫn không bấm gì thì hết chờ, theo quy tắc chung. Hai dòng dưới là cùng một điều kiện, cho JS và cho SQL.
const conHenHoi = (v) => Boolean(v.giao_cho && v.hoi_lai_ngay && (v.hoi_lai_nhac || '') <= v.hoi_lai_ngay);
const CON_HEN_HOI = "(giao_cho IS NOT NULL AND hoi_lai_ngay IS NOT NULL AND COALESCE(hoi_lai_nhac, '') <= hoi_lai_ngay)";

// v cần các cột của COT_HEN. choGio: chờ thêm mấy giờ sau khi kết thúc.
export function henDaQua(v, bayGio, choGio = 0) {
  const het = hetLuc(v);
  if (het === null || Date.parse(bayGio) <= het + choGio * GIO_MS) return false;
  if (v.viec_cha_id) return false; // việc con tách từ cuộc họp là việc phải làm
  if (conHenHoi(v)) return false;
  // Tạo sau giờ hẹn đã lâu: nhiều khả năng máy đọc nhầm ngày trong tin. Sự kiện từ Lịch có ngày giờ thật nên vào muộn vẫn là đã qua.
  if (!LA_LICH.has(v.nguon) && v.tao_luc && Date.parse(v.tao_luc) > het + 3 * GIO_MS) return false;
  // Người dùng mở lại, hoặc tự kéo sang ngày này, từ giờ hẹn trở đi: còn việc phải làm.
  if (v.mo_lai_luc && Date.parse(v.mo_lai_luc) >= sangUTC(v.han_ngay, khungGio(v)?.bat_dau || '00:00').getTime()) return false;
  return laHen(v);
}

// Cột và bảng cho henDaQua. Tin gốc gồm tin sinh ra việc và tin gần nhất làm đổi hạn, chỉ cần khi việc có giờ hoặc buổi, cắt ngắn để không kéo cả thư dài.
export const COT_HEN = `v.id, v.tieu_de, v.han_ngay, v.gio_hen, v.buoi, v.nguon, v.nhom, v.viec_cha_id, v.giao_cho, v.hoi_lai_ngay, v.hoi_lai_nhac, v.tao_luc,
  COALESCE(v.ghi_chu, '') LIKE '%[Hạn chót]%' AS han_chot, CASE WHEN v.gio_hen IS NOT NULL OR v.buoi IN ('sang', 'chieu') THEN substr(COALESCE(t.noi_dung, ''), 1, 4000) || char(10) || substr(COALESCE(td.noi_dung, ''), 1, 4000) END AS tin_goc,
  ml.luc AS mo_lai_luc`;
// Lịch sử gom một lượt cho mọi việc: viec_su_kien không có chỉ mục theo việc, hỏi riêng từng việc là đọc cả bảng mỗi lần. Chỉ lần kéo hạn về sau
// ("2026-12-24 -> 2026-12-26") mới là còn việc phải làm; sửa lại cho đúng ngày giờ đã diễn ra thì không. Loại doi_han có hai nguồn: người dùng chọn hạn
// bằng nút (doiHanViec, không kèm tin) thì tính như trên; tin mới dời cuộc hẹn ("Tin mới đổi hạn: ...") thì không, vì đó là giờ mới của chính cuộc hẹn.
const KEO_VE_SAU = 'substr(e.noi_dung, 1, 10) < substr(e.noi_dung, -10)';
export const TU_VIEC = `viec v LEFT JOIN tin_nhan t ON t.id = v.tin_nhan_id AND t.to_chuc_id = v.to_chuc_id
  LEFT JOIN (SELECT e.to_chuc_id AS tc, e.viec_id, MAX(CASE WHEN e.loai <> 'doi_han' OR (e.tin_nhan_id IS NULL AND ${KEO_VE_SAU}) THEN e.luc END) AS luc, MAX(CASE WHEN e.loai = 'doi_han' THEN e.tin_nhan_id END) AS tin_doi
    FROM viec_su_kien e WHERE e.loai IN ('mo_lai', 'doi_han') OR (e.loai = 'sua_han' AND ${KHONG_PHAI_SUA_DU_LIEU} AND ${KEO_VE_SAU})
    GROUP BY e.to_chuc_id, e.viec_id) ml ON ml.tc = v.to_chuc_id AND ml.viec_id = v.id
  LEFT JOIN tin_nhan td ON td.id = ml.tin_doi AND td.to_chuc_id = v.to_chuc_id`;

// Thứ tự đọc: việc hôm nay, việc trễ (có sao trước, rồi mới trễ trước), việc sắp tới, việc chưa có hạn. Danh sách có giới hạn dòng thì xếp trước rồi mới cắt.
export function xepDeDoc(viec, homNay) {
  const nhom = (v) => (!v.han_ngay ? 3 : v.han_ngay === homNay ? 0 : v.han_ngay < homNay ? 1 : 2);
  return [...viec].sort((a, b) => nhom(a) - nhom(b)
    || (nhom(a) === 1 ? Number(Boolean(b.sao)) - Number(Boolean(a.sao)) || b.han_ngay.localeCompare(a.han_ngay) : (a.han_ngay || '').localeCompare(b.han_ngay || ''))
    || (a.gio_hen || '99').localeCompare(b.gio_hen || '99') || b.id - a.id);
}
// Việc đang mở của một tổ chức theo thứ tự đọc, đã bỏ cuộc hẹn đã qua giờ và việc trong Để sau. them: cột cần thêm, ví dụ "v.uu_tien".
// caDeSau: lấy cả việc trong Để sau, chỉ cho bước gắn tin mới vào việc cũ.
export async function docViecMo(env, tc, bayGio, them = '', caDeSau = false) {
  const { results } = await env.CSDL.prepare(`SELECT ${COT_HEN}, v.sao${them && `, ${them}`} FROM ${TU_VIEC} WHERE v.to_chuc_id = ?1 AND v.trang_thai = 'mo'${caDeSau ? '' : ` AND ${KHONG_DE_SAU}`}`).bind(tc).all();
  return xepDeDoc(results.filter((v) => !henDaQua(v, bayGio)), ngayVN(bayGio));
}
// Danh sách đưa cho AI có giới hạn dòng: việc trễ chỉ chiếm quá một nửa khi còn chỗ trống, để câu "mai anh có việc gì" vẫn có việc ngày mai.
export function catChoAi(viec, homNay, toiDa) {
  const laTre = (v) => Boolean(v.han_ngay) && v.han_ngay < homNay;
  const tre = viec.filter(laTre);
  const giu = new Set(tre.slice(0, Math.max(Math.floor(toiDa / 2), toiDa - (viec.length - tre.length))));
  return viec.filter((v) => !laTre(v) || giu.has(v)).slice(0, toiDa);
}
// Cùng thứ tự đó cho câu SQL có LIMIT. ngay: tham số ngày hôm nay ("?2"), v: tên bảng kèm dấu chấm nếu có.
export const thuTuDoc = (ngay, v = '') => `CASE WHEN ${v}han_ngay = ${ngay} THEN 0 WHEN ${v}han_ngay < ${ngay} THEN 1 WHEN ${v}han_ngay IS NULL THEN 3 ELSE 2 END,
  CASE WHEN ${v}han_ngay < ${ngay} THEN ${v}sao END DESC, CASE WHEN ${v}han_ngay < ${ngay} THEN ${v}han_ngay END DESC, ${v}han_ngay, ${v}gio_hen IS NULL, ${v}gio_hen, ${v}id DESC`;

// ---- Máy tự dọn: đóng cuộc hẹn đã diễn ra, cất việc lâu không ai động tới ----
// Chạy lúc dọn cuối ngày và ngay trước bản tin 8h, 17h, nên lỡ một lượt thì lượt sau làm bù.

// Hai câu đóng một cuộc hẹn ở đúng giờ hẹn thật. Loại dong_hen là máy đóng, tách khỏi 'xong' của người dùng: các chỉ số học không tính, và sự kiện trên
// Lịch Google được giữ lại. Chỉ đóng khi ngày giờ vẫn như lúc đọc: người dùng vừa đổi sang lúc khác thì cuộc hẹn chưa qua.
function cauDong(env, tc, v, bayGio) {
  const conNguyen = "id = ?1 AND to_chuc_id = ?2 AND trang_thai = 'mo' AND han_ngay IS ?3 AND gio_hen IS ?4 AND buoi IS ?5";
  const xong = sangUTC(v.han_ngay, v.gio_hen || BUOI[v.buoi]?.[1] || '17:00').toISOString();
  const khoa = [v.id, tc, v.han_ngay, v.gio_hen, v.buoi];
  return [
    env.CSDL.prepare(`INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, noi_dung, luc) SELECT to_chuc_id, id, 'dong_hen', 'Cuộc hẹn đã qua: ' || tieu_de, ?6 FROM viec WHERE ${conNguyen}`).bind(...khoa, bayGio),
    env.CSDL.prepare(`UPDATE viec SET trang_thai = 'xong', xong_luc = ?6, cap_nhat_luc = ?7 WHERE ${conNguyen}`).bind(...khoa, xong < v.tao_luc ? v.tao_luc : xong, bayGio),
  ];
}

// Đóng cuộc hẹn 3 giờ sau giờ hẹn (theo buổi: 3 giờ sau khi hết buổi), không báo.
export async function dongHenDaQua(env, tc, bayGio) {
  const { results } = await env.CSDL.prepare(`SELECT ${COT_HEN} FROM ${TU_VIEC} WHERE v.to_chuc_id = ?1 AND v.trang_thai = 'mo' AND v.han_ngay <= ?2`).bind(tc, ngayVN(bayGio)).all();
  const qua = results.filter((v) => henDaQua(v, bayGio, v.gio_hen ? 2.5 : 3)); // henDaQua đã tính sẵn 30 phút của cuộc hẹn có giờ
  if (!qua.length) return 0;
  const kq = await env.CSDL.batch(qua.flatMap((v) => cauDong(env, tc, v, bayGio)));
  return kq.filter((r, i) => i % 2 && r.meta.changes).length; // câu lẻ là câu đóng
}
// Điều kiện SQL xét dòng lịch sử s của lần đóng gần nhất; việc chưa đóng lần nào thì sai.
const lanDong = (bang, dieuKien) => `COALESCE((SELECT ${dieuKien} FROM viec_su_kien s WHERE s.viec_id = ${bang}.id AND s.to_chuc_id = ${bang}.to_chuc_id AND s.loai IN ('xong', 'dong_hen') ORDER BY s.id DESC LIMIT 1), 0)`;
// Điều kiện SQL trên bảng viec: lần đóng gần nhất là máy đóng cuộc hẹn đã qua, không phải người dùng bấm xong.
export const MAY_DONG_HEN = lanDong('viec', "s.loai = 'dong_hen'");
// PM chọn 30/12/2026: từ 12 đến 25/12/2026 lượt dọn 23h tự ghi xong việc đã dời nhiều lần. Nay thôi ghi, nhưng các dòng này còn trong lịch sử và không nói lên việc đã làm, nên không tính.
// Lượt dọn ghi dòng lịch sử và xong_luc cùng một giờ. Giờ khác nhau là sau đó có người xác nhận xong (nút trên tin cũ, trang cũ) mà không thêm dòng mới, nên vẫn tính.
const tuXongKhiDon = (bang) => `(s.noi_dung LIKE 'Tự xong sau % lần dời: %' AND s.luc = ${bang}.xong_luc)`;
// Lần đóng gần nhất là do dọn (dọn dữ liệu, hay lượt dọn 23h ở trên): không biết việc xong ngày nào, nên không tính vào số xong theo ngày, theo tuần.
// bang: tên bảng viec trong câu truy vấn.
export const dongDoDon = (bang) => lanDong(bang, `NOT (${khongPhaiSuaDuLieu('s')}) OR ${tuXongKhiDon(bang)}`);
// Lần đóng gần nhất có nhãn (dọn dữ liệu, phiên Claude làm xong): người dùng không tự bấm, nên ai nhờ lại thì phải thành việc mới.
export const dongCoNhan = (bang) => lanDong(bang, `NOT (${khongCoNhan('s')})`);

// Lúc này đã qua chưa: chỉ xét ngày giờ, như một sự kiện trên Lịch. Tên việc, lúc tạo việc hay thiếu giờ không nói lên là chưa qua.
export const lucDaQua = ({ han_ngay, gio_hen, buoi }, bayGio) => henDaQua({ han_ngay, gio_hen, buoi, nguon: 'lich' }, bayGio);

// Cuộc hẹn máy đã đóng mà nay có ngày giờ mới (moi) chưa qua thì mở lại, nếu không nó vẫn 'xong' và không ai thấy. Người dùng tự bấm xong thì để nguyên.
// Ghi loại riêng, không phải mo_lai: mo_lai là người dùng còn việc phải làm nên cuộc hẹn không tự đóng nữa, còn ở đây giờ mới có khi vừa bắt đầu và hết
// giờ đó thì vẫn phải đóng.
export const moLaiHen = async (env, tc, id, moi, bayGio) => !lucDaQua(moi, bayGio) && moHen(env, tc, id, bayGio);
// Lúc máy đóng, xong_luc là giờ hẹn thật. keoToi: chỉ mở khi ngày này muộn hơn ngày đã họp, kéo nhầm về hôm trước rồi Hoàn tác thì không.
async function moHen(env, tc, id, bayGio, keoToi = null) {
  const mayDong = `id = ?1 AND to_chuc_id = ?2 AND trang_thai = 'xong' AND (?4 IS NULL OR date(xong_luc, '+7 hours') < ?4) AND ${MAY_DONG_HEN}`;
  const [, kq] = await env.CSDL.batch([
    env.CSDL.prepare(`INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, noi_dung, luc) SELECT to_chuc_id, id, 'mo_lai_hen', 'Có ngày giờ mới: ' || tieu_de, ?3 FROM viec WHERE ${mayDong}`).bind(id, tc, bayGio, keoToi),
    env.CSDL.prepare(`UPDATE viec SET trang_thai = 'mo', xong_luc = NULL, can_dong_bo = 1, cap_nhat_luc = ?3 WHERE ${mayDong}`).bind(id, tc, bayGio, keoToi),
  ]);
  return kq.meta.changes > 0;
}

// Ngày giờ của một việc vừa được sửa trên web hay qua MCP thành moi. hanCu: hạn trước khi người dùng tự kéo; null khi ngày giờ đến từ việc được gộp.
export async function xetLaiHen(env, tc, id, moi, bayGio, hanCu = null) {
  // Tự kéo sang hôm nay là còn việc phải làm, kể cả khi giờ hẹn cũ đã qua: chọn "Hôm nay" chỉ đổi ngày, giờ vẫn còn đó.
  const conLam = hanCu && hanCu < moi.han_ngay && moi.han_ngay >= ngayVN(bayGio);
  if (!lucDaQua(moi, bayGio)) return moHen(env, tc, id, bayGio);
  if (conLam) return moHen(env, tc, id, bayGio, moi.han_ngay);
  // Về lại lúc đã qua mà lần mở gần nhất là của máy (bấm Hoàn tác, sửa về ngày đã họp): máy đóng như trước. Người dùng tự mở lại thì để mở, và ngày muộn hơn
  // lúc máy đóng là ngày người dùng đã kéo tới vì còn việc.
  const v = await env.CSDL.prepare(`SELECT ${COT_HEN} FROM ${TU_VIEC} WHERE v.id = ?1 AND v.to_chuc_id = ?2 AND v.trang_thai = 'mo'
    AND v.han_ngay <= (SELECT date(MAX(s.luc), '+7 hours') FROM viec_su_kien s WHERE s.viec_id = v.id AND s.to_chuc_id = v.to_chuc_id AND s.loai = 'dong_hen')
    AND (SELECT s.loai FROM viec_su_kien s WHERE s.viec_id = v.id AND s.to_chuc_id = v.to_chuc_id AND s.loai IN ('xong', 'dong_hen', 'mo_lai', 'mo_lai_hen') ORDER BY s.id DESC LIMIT 1) = 'mo_lai_hen'`).bind(id, tc).first();
  // Bỏ qua mo_lai_luc: lần kéo về sau trước đó vừa được chính người dùng rút lại.
  if (v && henDaQua({ ...v, mo_lai_luc: null }, bayGio)) await env.CSDL.batch(cauDong(env, tc, v, bayGio));
}

// Điều kiện SQL chung của mọi danh sách hằng ngày: việc đã cất vào Để sau thì không nêu, không đếm. So trùng, nối tin, đồng bộ Google,
// canh việc mất và sao lưu vẫn tính việc đó.
export const KHONG_DE_SAU = 'de_sau_luc IS NULL';
// Như trên nhưng giữ lại việc con đang cất khi việc cha còn trong danh sách (?1 là tổ chức), cho nơi đếm việc con: thiếu nó thì "2/3 việc con" thành
// "Xong cả 2 việc con" và người dùng đóng việc cha khi còn một việc chưa làm.
export const KHONG_DE_SAU_TRU_CON = `(${KHONG_DE_SAU} OR viec_cha_id IN (SELECT c.id FROM viec c WHERE c.to_chuc_id = ?1 AND c.trang_thai = 'mo' AND c.de_sau_luc IS NULL))`;
const NGAY_CAT = 7;
const NGAY_CAT_KHONG_HAN = 30; // việc chưa có hạn (người dùng chọn 27/12/2026)

// Câu SQL lấy mã các việc có người động tới từ giờ moc: người dùng bấm hay sửa, hoặc có tin nhắc tới. Lần dọn dữ liệu không phải người dùng động tới, trừ
// đưa về và mở lại: việc vừa trả về danh sách mà cất ngay đêm đó thì trả về vô ích. ?1 là tổ chức.
const coNguoiDong = (moc) => `SELECT h.viec_id FROM nhat_ky_hanh_dong h WHERE h.to_chuc_id = ?1 AND h.luc >= ${moc} AND h.viec_id IS NOT NULL AND h.nguon IN ('telegram', 'web') AND ${khongPhaiSuaDuLieu('h')}
  UNION ALL SELECT e.viec_id FROM viec_su_kien e WHERE e.to_chuc_id = ?1 AND e.luc >= ${moc} AND e.loai NOT IN ('tao', 'nghi_trung', 'de_sau')
    AND (e.loai IN ('dua_ve', 'mo_lai') OR ${KHONG_PHAI_SUA_DU_LIEU})`;
// Điều kiện SQL: từ giờ moc tới nay không ai động tới việc hay việc con của nó, việc cũng không mới tạo hay đang làm dở. Việc có sao và việc đã giao còn
// hẹn hỏi không tính là bỏ quên. ?1 là tổ chức, moc là tham số giờ.
const khongAiDong = (moc) => `COALESCE(sao, 0) = 0 AND NOT ${CON_HEN_HOI} AND tao_luc < ${moc} AND COALESCE(bat_dau_luc, '') < ${moc} AND id NOT IN (${coNguoiDong(moc)})
  AND id NOT IN (SELECT c.viec_cha_id FROM viec c WHERE c.to_chuc_id = ?1 AND c.viec_cha_id IS NOT NULL AND c.id IN (${coNguoiDong(moc)}))`;
const mocCat = (bayGio, soNgay = NGAY_CAT) => new Date(Date.parse(bayGio) - soNgay * 86400000).toISOString();

// Hai câu cất một việc đang mở vào Để sau, dùng chung cho máy và nút Telegram. Có người động tới thì việc tự rời Để sau (hai trigger viec_roi_de_sau,
// migration 0061).
export const cauCat = (env, tc, id, bayGio) => {
  const conNguyen = `id = ?1 AND to_chuc_id = ?2 AND trang_thai = 'mo' AND ${KHONG_DE_SAU}`;
  return [`INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, noi_dung, luc) SELECT to_chuc_id, id, 'de_sau', tieu_de, ?3 FROM viec WHERE ${conNguyen}`, `UPDATE viec SET de_sau_luc = ?3 WHERE ${conNguyen}`]
    .map((cau) => env.CSDL.prepare(cau).bind(id, tc, bayGio));
};

// Cất vào Để sau việc trễ quá 7 ngày mà trong 7 ngày đó không ai động tới, và việc chưa có hạn mà 30 ngày không ai động tới. Việc vẫn mở, không tính là xong.
// Việc chưa có hạn thì xét cả nhà: việc con chờ việc cha được cất hay đóng trước; việc cha chờ khi còn việc con có hạn hoặc mới thêm.
export async function catDeSau(env, tc, bayGio) {
  const conMo = "c.to_chuc_id = ?1 AND c.trang_thai = 'mo' AND c.de_sau_luc IS NULL";
  const { results } = await env.CSDL.prepare(
    `SELECT id FROM viec WHERE to_chuc_id = ?1 AND trang_thai = 'mo' AND ${KHONG_DE_SAU} AND ((han_ngay < ?2 AND ${khongAiDong('?3')})
       OR (han_ngay IS NULL AND ${khongAiDong('?4')} AND NOT EXISTS (SELECT 1 FROM viec c WHERE c.id = viec.viec_cha_id AND ${conMo})
         AND NOT EXISTS (SELECT 1 FROM viec c WHERE c.viec_cha_id = viec.id AND ${conMo} AND (c.han_ngay IS NOT NULL OR c.tao_luc >= ?4))))`,
  ).bind(tc, congNgay(ngayVN(bayGio), -NGAY_CAT), mocCat(bayGio), mocCat(bayGio, NGAY_CAT_KHONG_HAN)).all();
  if (results.length) await env.CSDL.batch(results.flatMap(({ id }) => cauCat(env, tc, id, bayGio)));
  return results.length;
}

// Số việc chưa có hạn mà 7 ngày qua không ai động tới, cho báo cáo tuần. Đủ 30 ngày thì catDeSau cất.
export const demChuaCoHan = (env, tc, bayGio) => env.CSDL.prepare(
  `SELECT COUNT(*) AS n FROM viec WHERE to_chuc_id = ?1 AND trang_thai = 'mo' AND ${KHONG_DE_SAU} AND han_ngay IS NULL AND ${khongAiDong('?2')}`,
).bind(tc, mocCat(bayGio)).first().then((r) => r.n);

export const donViecQua = async (env, tc, bayGio) => ({ hen: await dongHenDaQua(env, tc, bayGio), cat: await catDeSau(env, tc, bayGio) });
