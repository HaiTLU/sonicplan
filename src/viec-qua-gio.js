// Cuộc hẹn đã qua giờ (họp, gặp, dự, khám, sự kiện lấy từ Lịch) thì không còn gì để làm: bản tin và trợ lý không đưa lại (PM dặn 26/12/2026).
// Luật nhận cuộc hẹn chặt có chủ đích: giấu nhầm một việc phải làm hại hơn bỏ sót một cuộc hẹn. Đo ngày 26/12/2026: số ở DECISIONS.md.
// Tên là cuộc hẹn khi mở đầu bằng chữ hẹn (họp, gặp, dự...), các đoạn sau đó ngắn, và không có động từ việc, tên sản phẩm hay chữ chỉ hạn chót.

import { KHONG_PHAI_SUA_DU_LIEU, khongPhaiSuaDuLieu } from './nhat-ky-hanh-dong.js';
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
function coViecVeSau(ten) {
  const t = ten === ten.toUpperCase() ? ten.toLowerCase() : ten; // tên gõ toàn chữ hoa thì không còn dấu hiệu tên riêng
  return [...t.matchAll(MOC_TACH)].some((m) => {
    const sau = t.slice(m.index + m[0].length);
    const thuong = sau.toLowerCase();
    return /^\p{L}/u.test(sau) && (DONG_TU_THEM.test(thuong) || !(TEN_RIENG.test(sau) || VE_SAU_DUOC.test(thuong)));
  });
}
// Đoạn là chữ nằm giữa hai từ nối (với, tại, lúc, dấu phẩy...). Quanh cuộc hẹn chỉ có đoạn ngắn: người, đơn vị, nơi, giờ. Đoạn dài là có việc phải làm
// chen vào ("Gặp cô Hoa thống nhất danh sách giảng viên"), nên không cần kể hết động từ. Sau chữ nói chủ đề thì dài bao nhiêu cũng được.
// Đơn vị đứng ngay sau tên người ("cô Hoa phòng Tài chính", "anh Bình bên Viện Kinh tế") là một đoạn riêng, không có dấu cách ở đầu, tối đa 4 chữ.
// Đoạn chỉ gồm họ tên một người thì không tính độ dài.
const NGUOI = '(?:anh|chị|em|cô|chú|bác|thầy|ông|bà|ứng viên)';
const DON_VI = 'bên|phòng|ban(?! hành)|khoa|viện(?! phí)|sở(?! (?:hữu|thích))|bộ(?! (?:hồ sơ|tài liệu|slide|câu hỏi|mẫu|ảnh|quy))|cục|vụ(?! việc)|trường(?! hợp)|đại học|trung tâm|công ty|tập đoàn|ngân hàng';
const TU_NOI = 'với|cùng|và|tại|ở|trong|trên|vào|từ|đến|lúc|khoảng|tầm|sáng|trưa|chiều|tối|ngày|mai|hôm|thứ|buổi|cuối|theo|của|do|nhân|online|trực tuyến';
const NOI = new RegExp(`[,;:()]|\\s[-–]\\s|(?<!${CHU})(?:${TU_NOI})(?!${CHU})`
  + `|(?<=(?<!${CHU})${NGUOI}(?: (?!(?:${DON_VI}|${TU_NOI})(?!${CHU}))${CHU}+){0,4}(?: bên)? )(?=(?:${DON_VI})(?!${CHU}))`, 'giu');
const HO_TEN = new RegExp(`^\\s*${NGUOI}(?: \\p{Lu}\\p{L}*)+\\s*$`, 'u');
const CHU_DE = 'về|vv|v\\/v|bàn|trao đổi|trình bày';
const SAU_CHU_DE = new RegExp(`(?<!${CHU})(?:${CHU_DE}|để)(?!${CHU})`, 'iu');
const coDoanDai = (duoi) => duoi.split(SAU_CHU_DE)[0].split(NOI).some((doan, i) => (doan.match(/\S+/g) || []).length > (i && /^\s/.test(doan) ? 5 : 4) && !HO_TEN.test(doan));
// Tên sản phẩm phải làm ra, trừ khi cuộc hẹn là để bàn về nó: "Họp BGH slide tổng kết", "Đi công tác Nhật hồ sơ visa".
const BAN_VE = tu(`${CHU_DE}|xem xét|thảo luận|góp ý|thẩm định|xét|chấm|nghiệm thu`);
const SAN_PHAM = 'danh sách|kịch bản|slide|tài liệu|biên bản|hồ sơ|giấy mời|thư mời|backdrop|maket|poster|banner|giáo trình|kỷ yếu|minh chứng|bản (?:cuối|nháp|cứng|in|dịch|word|tiếng)';
const coSanPham = (mau) => { const re = tu(mau); return (duoi) => re.test(duoi.split(BAN_VE)[0]); };
const SAN_PHAM_HOP = coSanPham(SAN_PHAM);
const SAN_PHAM_GAP = coSanPham(`${SAN_PHAM}|số liệu|báo cáo|kế hoạch|dự toán|kinh phí|nội dung|phương án|dự thảo|phân công|tiết mục|phông|quà|vé`); // tên cuộc họp hay có các chữ này
const LICH_CA_KY = /^lịch .*(?:tháng|quý|tuần|kỳ|năm) (?:\d|này|tới|sau)/; // "Lịch họp tháng 1": bảng lịch phải lập, không phải một cuộc họp
const NHAN_DUOC = /^(?:\[(?:gấp|khẩn|quan trọng|zalo|gmail|email|mail|thư|telegram|lịch)\]\s*)*$/; // nhãn khác hay là sản phẩm: "[Slide] Họp BGH"
// Chữ báo đây là hạn chót. "Lần trước", "như tuần trước 9h" là chuyện đã qua, không phải hạn; "gặp trong tuần trước 17h thứ Sáu" thì là hạn.
const MOC_HAN = `(?<!(?:lần|hôm|bữa|kỳ|buổi|đợt|như (?:tuần|tháng)) )(?:(?<!(?:tuần|tháng) )trước|trước(?=\\s*\\d))|trc|truoc|(?<!ngắn )(?<!dài )(?<!trung )hạn(?: chót| cuối)?|muộn nhất|chậm nhất|không quá|deadline`;
const HAN_CHOT = tu(`${MOC_HAN}|đến kỳ|chưa`);

export function laCuocHen(tieuDe) {
  const [, nhan, ten] = /^((?:\[[^\]]*\]\s*)*)([^]*)$/.exec(String(tieuDe || '').slice(0, 300).normalize('NFC').trim());
  const s = ten.toLowerCase();
  if (!s || HAN_CHOT.test(`${nhan}${ten}`.toLowerCase()) || !NHAN_DUOC.test(nhan.toLowerCase()) || LICH_CA_KY.test(s)) return false;
  if (!s.startsWith('invitation:') && coViecVeSau(ten)) return false; // sau "Invitation:" là tên sự kiện do Lịch ghi
  if (s.startsWith('lên ') && !LEN_NOI.test(s) && !LEN_TEN_RIENG.test(ten)) return false;
  const hop = HOP.exec(s);
  if (hop) return !DONG_TU_VIEC.test(s.slice(hop[0].length)) && !SAN_PHAM_HOP(s.slice(hop[0].length));
  const suKien = SU_KIEN.exec(s);
  const mo = suKien || GAP.exec(s);
  const duoi = mo && s.slice(mo[0].length);
  if (!mo || coDoanDai(ten.slice(mo[0].length)) || SAN_PHAM_GAP(duoi) || DONG_TU_VIEC.test(s) || DONG_TU_THEM.test(s)) return false; // xét cả tên: "Lên cơ quan làm slide họp"
  return !suKien || !/[,;:]| - /.test(s);
}

// Tin gốc ghi "trước 17h" (hay "chậm nhất 17h", "hạn chiều nay 17h", "17h hết hạn") mà giờ hẹn là 17:00 thì đó là hạn chót, không phải giờ diễn ra.
// Việc chỉ ghi buổi thì xét "trước chiều nay".
const DEM = '(?:là|giờ nghỉ|vào|lúc|khoảng|tầm|buổi|cuối|sáng|trưa|chiều|tối|nay|mai|hôm|ngày|thứ (?:\\d|hai|ba|tư|năm|sáu|bảy)|chủ nhật|\\d{1,2}/\\d{1,2}(?:/\\d{2,4})?)\\s+';
const SAU_MOC = `(?<!${CHU})(?:${MOC_HAN}|cham nhat|muon nhat|han(?: chot)?|(?:khong|ko|k) qu[áa]|dl|(?:(?:đến|tới) )?hết|từ giờ (?:đến|tới))(?:\\s*:\\s*|\\s+)(?:${DEM})*`;
const GIO_VIET = '(\\d{1,2})\\s*(?:(?:h|g|giờ)(?!\\p{L})|:\\d|\\.(?:00|15|30|45)(?![.\\d])|(?:rưỡi\\s+)?(?:sáng|trưa|chiều|tối)(?!\\p{L}))';
const HAN_THEO_GIO = new RegExp(`(?<!(?:có mặt|tập trung) )${SAU_MOC}${GIO_VIET}|(?<![\\d.,:/])${GIO_VIET}\\d{0,2}\\s*(?:là\\s+)?(?:hết(?: hạn)?|hạn|chốt|deadline)(?!${CHU})`, 'gu'); // "có mặt trước 8h" là dặn đến sớm
// Giờ đứng liền chữ hẹn ("họp nhóm lúc 14h", "14h chiều mai họp") mới là giờ diễn ra. "Trước 17h nhé, 17h cô ấy về" chỉ nói lý do của hạn.
const CHU_HEN = '(?:họp|gặp|dự|hẹn|khám|ăn|khai mạc|khai giảng|bế giảng|phỏng vấn|làm việc)';
const HEN_DUNG_GIO = new RegExp(`(?<!${CHU})${CHU_HEN}(?:\\s+(?!(?:trước|trc|truoc|sau|đến|tới|từ|hạn|han|xong|khoảng|tầm|trong|mất|chậm|cham|muộn|muon|không|khong|ko|k|quá|dl|deadline)(?!${CHU}))\\p{L}+){0,5}\\s+${GIO_VIET}`
  + `|(?<![\\d.,:/])${GIO_VIET}\\d{0,2}(?:\\s+(?:sáng|trưa|chiều|tối|nay|mai|hôm|ngày))*(?:\\s+(?:anh|chị|em|cô|thầy|mình))?\\s+${CHU_HEN}(?!${CHU})`, 'gu');
// "Trước 14h" gắn với chính cuộc hẹn ("gặp cô Hoa trước 14h", "trước 14h anh gặp cô Hoa") thì là hạn, dù tin còn nói 14h có việc khác ("cô ấy họp lúc 14h").
const HEN_LIEN_TRUOC = new RegExp(`(?<!${CHU})(?:họp|gặp|dự|hẹn|khám|phỏng vấn|làm việc|qua|lên|ghé|sang)(?!${CHU})\\D*$`, 'u');
const HEN_LIEN_SAU = new RegExp(`^\\d{0,2}\\s+(?:\\p{L}+\\s+){0,3}${CHU_HEN}(?!${CHU})`, 'u');
function ganVoiHen(chu, m) {
  const truoc = chu.slice(Math.max(0, m.index - 200), m.index).split(/[,.;!?\n]/).pop();
  const lien = HEN_LIEN_TRUOC.exec(truoc);
  return lien ? !DONG_TU_VIEC.test(lien[0]) : HEN_LIEN_SAU.test(chu.slice(m.index + m[0].length)) && !DONG_TU_VIEC.test(truoc);
}
// Câu đòi kết quả vào giờ đó ("17h phải xong", "anh cần phụ lục lúc 15h", "hạn gửi báo cáo là 16h", "9h em gửi nhé") thì giờ đó cũng là hạn chót.
// Trong câu có cả chữ hẹn thì chữ nào gần giờ hơn là nghĩa của giờ đó: "họp 14h anh cần slide" vẫn là giờ họp. Cần người ("cần có mặt lúc 9h") thì không phải đòi kết quả.
const GIO = new RegExp(`(?<![\\d.,:/])${GIO_VIET}\\d{0,2}`, 'gu');
const DOI_KET_QUA = new RegExp(`(?<!${CHU})(?:(?:phải|cần)(?! (?:có mặt|đến|tới|đi|ở|qua|tham gia|tham dự|trao đổi|em|anh|chị|thầy|cô|mọi người|cả nhà)(?!${CHU}))|kịp|xong)(?!${CHU})`, 'gu');
const GUI_VAO_GIO = new RegExp(`^(?:\\s+(?:sáng|trưa|chiều|tối|nay|mai|hôm|ngày|là))*(?:\\s+(?:em|anh|chị|thầy|cô|mình|các đơn vị))?\\s+(?:gửi|nộp|thu|đóng)(?!${CHU})`, 'u');
const HAN_DAU_CAU = new RegExp(`(?<!${CHU})(?:(?<!(?:ngắn|dài|trung|giới|quyền|vô) )hạn(?! (?:chế|mức))|deadline)(?!${CHU})`, 'u');
const MOI_CHU_HEN = new RegExp(`(?<!${CHU})${CHU_HEN}(?!${CHU})`, 'gu');
const HET_CAU = /[,;!?\n]|\.(?!\d)/;
const cauQuanh = (chu, m) => [chu.slice(Math.max(0, m.index - 200), m.index).split(HET_CAU).pop(), chu.slice(m.index + m[0].length, m.index + m[0].length + 200).split(HET_CAU)[0]];
const xaNhat = (mau, truoc, sau) => Math.min(...[...truoc.matchAll(mau)].map((m) => truoc.length - m.index - m[0].length), ...[...sau.matchAll(mau)].map((m) => m.index));
const doiKetQua = ([truoc, sau]) => Math.min(xaNhat(DOI_KET_QUA, truoc, sau), GUI_VAO_GIO.exec(sau)?.[0].length ?? Infinity) < xaNhat(MOI_CHU_HEN, truoc, sau);
const theoBuoi = (dau, co) => ({ sang: new RegExp(`${dau}(?:sáng|trưa)(?!${CHU})`, co), chieu: new RegExp(`${dau}(?:chiều|tối)(?!${CHU})`, co) });
const HAN_THEO_BUOI = theoBuoi(SAU_MOC, 'u');
const CHU_BUOI = theoBuoi(`(?<!${CHU})`, 'gu');
const chuTin = (tinGoc) => String(tinGoc || '').normalize('NFC').toLowerCase();

export function gioLaHanChot(tinGoc, gioHen) {
  if (!tinGoc || !gioHen) return false;
  const gio = Number(String(gioHen).slice(0, 2));
  const cungGio = (so) => so === gio || (so <= 12 && so % 12 === gio % 12);
  const chu = chuTin(tinGoc);
  const choNhac = (mau) => [...chu.matchAll(mau)].filter((m) => cungGio(Number(m[1] ?? m[2])));
  const han = choNhac(HAN_THEO_GIO);
  const cau = choNhac(GIO).map((m) => cauQuanh(chu, m));
  return han.some((m) => ganVoiHen(chu, m)) || cau.some(([truoc]) => HAN_DAU_CAU.test(truoc)) || ((han.length > 0 || cau.some(doiKetQua)) && choNhac(HEN_DUNG_GIO).length === 0);
}
function buoiLaHanChot(tinGoc, buoi) {
  if (!HAN_THEO_BUOI[buoi]) return false;
  const chu = chuTin(tinGoc);
  return HAN_THEO_BUOI[buoi].test(chu) || [...chu.matchAll(CHU_BUOI[buoi])].map((m) => cauQuanh(chu, m)).some((c) => HAN_DAU_CAU.test(c[0]) || doiKetQua(c));
}
export const laHanChot = (v) => Boolean(v.han_chot) || (v.gio_hen ? gioLaHanChot(v.tin_goc, v.gio_hen) : buoiLaHanChot(v.tin_goc, v.buoi));
// Hạn chót hay nằm ngoài tin gốc: ở tin gửi ngay sau, hoặc ở câu nhắn thẳng cho bot (tin này không lưu). Lúc tạo việc thấy thì ghi dòng này vào ghi chú để nhớ.
export const GHI_HAN_CHOT = '[Hạn chót] Tin nhắn nêu hạn phải xong, không phải giờ hẹn.';

const LA_LICH = new Set(['lich', 'lich_tlu']);
const AI_LO = new Set(['claude_tu_lam', 'claude_chuan_bi']); // AI đã xếp là việc soạn thảo: không phải cuộc hẹn, dù tên trông giống
const GIO_MS = 3600000;

// Lúc cuộc hẹn kết thúc (ms): giờ hẹn cộng 30 phút, hoặc hết buổi, như khung giờ đẩy sang Lịch. Cả ngày thì hết ngày. Không rõ giờ: null.
function hetLuc(v) {
  if (!ngayCoThat(v.han_ngay)) return null;
  const k = khungGio(v);
  if (k) return sangUTC(k.sang_ngay_sau ? congNgay(v.han_ngay, 1) : v.han_ngay, k.ket_thuc).getTime();
  return v.buoi === 'ca_ngay' || LA_LICH.has(v.nguon) ? sangUTC(congNgay(v.han_ngay, 1), '00:00').getTime() : null;
}

// Việc này là một cuộc hẹn, đã qua hay chưa.
export const laHen = (v) => LA_LICH.has(v.nguon) || (!AI_LO.has(v.nhom) && laCuocHen(v.tieu_de) && !laHanChot(v));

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
  if (v.tao_luc && Date.parse(v.tao_luc) > het + 3 * GIO_MS) return false; // tạo sau giờ hẹn đã lâu: nhiều khả năng máy đọc nhầm ngày
  // Người dùng mở lại, hoặc tự kéo sang ngày này, từ giờ hẹn trở đi: còn việc phải làm.
  if (v.mo_lai_luc && Date.parse(v.mo_lai_luc) >= sangUTC(v.han_ngay, khungGio(v)?.bat_dau || '00:00').getTime()) return false;
  return laHen(v);
}

// Cột và bảng cho henDaQua. Tin gốc gồm tin sinh ra việc và tin gần nhất làm đổi hạn, chỉ cần khi việc có giờ hoặc buổi, cắt ngắn để không kéo cả thư dài.
export const COT_HEN = `v.id, v.tieu_de, v.han_ngay, v.gio_hen, v.buoi, v.nguon, v.nhom, v.viec_cha_id, v.giao_cho, v.hoi_lai_ngay, v.hoi_lai_nhac, v.tao_luc,
  COALESCE(v.ghi_chu, '') LIKE '%[Hạn chót]%' AS han_chot, CASE WHEN v.gio_hen IS NOT NULL OR v.buoi IN ('sang', 'chieu') THEN substr(COALESCE(t.noi_dung, ''), 1, 4000) || char(10) || substr(COALESCE(td.noi_dung, ''), 1, 4000) END AS tin_goc,
  ml.luc AS mo_lai_luc`;
// Lịch sử gom một lượt cho mọi việc: viec_su_kien không có chỉ mục theo việc, hỏi riêng từng việc là đọc cả bảng mỗi lần. Chỉ lần kéo hạn về sau
// ("2026-12-24 -> 2026-12-26") mới là còn việc phải làm; sửa lại cho đúng ngày giờ đã diễn ra thì không.
export const TU_VIEC = `viec v LEFT JOIN tin_nhan t ON t.id = v.tin_nhan_id AND t.to_chuc_id = v.to_chuc_id
  LEFT JOIN (SELECT e.to_chuc_id AS tc, e.viec_id, MAX(CASE WHEN e.loai <> 'doi_han' THEN e.luc END) AS luc, MAX(CASE WHEN e.loai = 'doi_han' THEN e.tin_nhan_id END) AS tin_doi
    FROM viec_su_kien e WHERE e.loai IN ('mo_lai', 'doi_han') OR (e.loai = 'sua_han' AND ${KHONG_PHAI_SUA_DU_LIEU} AND substr(e.noi_dung, 1, 10) < substr(e.noi_dung, -10))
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

// ---- Máy tự dọn: đóng cuộc hẹn đã diễn ra, cất việc trễ lâu ----
// Chạy lúc dọn cuối ngày và ngay trước bản tin 8h, 17h, nên lỡ một lượt thì lượt sau làm bù.

// Đóng cuộc hẹn 3 giờ sau giờ hẹn (theo buổi: 3 giờ sau khi hết buổi), ở đúng giờ hẹn thật, không báo. Loại dong_hen là máy đóng,
// tách khỏi 'xong' của người dùng: các chỉ số học không tính, và sự kiện trên Lịch Google được giữ lại.
export async function dongHenDaQua(env, tc, bayGio) {
  const { results } = await env.CSDL.prepare(`SELECT ${COT_HEN} FROM ${TU_VIEC} WHERE v.to_chuc_id = ?1 AND v.trang_thai = 'mo' AND v.han_ngay <= ?2`).bind(tc, ngayVN(bayGio)).all();
  const qua = results.filter((v) => henDaQua(v, bayGio, v.gio_hen ? 2.5 : 3)); // henDaQua đã tính sẵn 30 phút của cuộc hẹn có giờ
  if (!qua.length) return 0;
  await env.CSDL.batch(qua.flatMap((v) => {
    const xong = sangUTC(v.han_ngay, v.gio_hen || BUOI[v.buoi]?.[1] || '17:00').toISOString();
    return [
      env.CSDL.prepare("INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, noi_dung, luc) SELECT to_chuc_id, id, 'dong_hen', 'Cuộc hẹn đã qua: ' || tieu_de, ?3 FROM viec WHERE id = ?1 AND to_chuc_id = ?2 AND trang_thai = 'mo'").bind(v.id, tc, bayGio),
      env.CSDL.prepare("UPDATE viec SET trang_thai = 'xong', xong_luc = ?3, cap_nhat_luc = ?4 WHERE id = ?1 AND to_chuc_id = ?2 AND trang_thai = 'mo'").bind(v.id, tc, xong < v.tao_luc ? v.tao_luc : xong, bayGio),
    ];
  }));
  return qua.length;
}
// Điều kiện SQL trên bảng viec: lần đóng gần nhất là máy đóng cuộc hẹn đã qua, không phải người dùng bấm xong.
export const MAY_DONG_HEN = `(SELECT s.loai FROM viec_su_kien s WHERE s.viec_id = viec.id AND s.to_chuc_id = viec.to_chuc_id AND s.loai IN ('xong', 'dong_hen') ORDER BY s.id DESC LIMIT 1) IS 'dong_hen'`;

// Điều kiện SQL chung của mọi danh sách hằng ngày: việc đã cất vào Để sau thì không nêu, không đếm. So trùng, nối tin, đồng bộ Google,
// canh việc mất và sao lưu vẫn tính việc đó.
export const KHONG_DE_SAU = 'de_sau_luc IS NULL';
const NGAY_CAT = 7;

// Điều kiện SQL: trong 7 ngày qua không ai động tới việc, tức người dùng không bấm hay sửa gì, không có tin nào nhắc tới, việc cũng không mới
// tạo hay đang làm dở. Việc có sao và việc đã giao còn hẹn hỏi không tính là bỏ quên. ?1 là tổ chức, moc là tham số giờ của 7 ngày trước.
const khongAiDong = (moc) => `COALESCE(sao, 0) = 0 AND NOT ${CON_HEN_HOI} AND tao_luc < ${moc} AND COALESCE(bat_dau_luc, '') < ${moc}
  AND id NOT IN (SELECT h.viec_id FROM nhat_ky_hanh_dong h WHERE h.to_chuc_id = ?1 AND h.luc >= ${moc} AND h.viec_id IS NOT NULL AND h.nguon IN ('telegram', 'web') AND ${khongPhaiSuaDuLieu('h')})
  AND id NOT IN (SELECT e.viec_id FROM viec_su_kien e WHERE e.to_chuc_id = ?1 AND e.luc >= ${moc} AND e.loai NOT IN ('tao', 'nghi_trung', 'de_sau') AND ${KHONG_PHAI_SUA_DU_LIEU})`;
const mocCat = (bayGio) => new Date(Date.parse(bayGio) - NGAY_CAT * 86400000).toISOString();

// Cất vào Để sau việc trễ quá 7 ngày mà trong 7 ngày đó không ai động tới. Việc vẫn mở, không tính là xong.
// Có người động tới thì việc tự rời Để sau (hai trigger viec_roi_de_sau, migration 0061).
export async function catDeSau(env, tc, bayGio) {
  const { results } = await env.CSDL.prepare(
    `SELECT id FROM viec WHERE to_chuc_id = ?1 AND trang_thai = 'mo' AND ${KHONG_DE_SAU} AND han_ngay < ?2 AND ${khongAiDong('?3')}`,
  ).bind(tc, congNgay(ngayVN(bayGio), -NGAY_CAT), mocCat(bayGio)).all();
  if (!results.length) return 0;
  await env.CSDL.batch(results.flatMap(({ id }) => [
    env.CSDL.prepare("INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, noi_dung, luc) SELECT to_chuc_id, id, 'de_sau', tieu_de, ?3 FROM viec WHERE id = ?1 AND to_chuc_id = ?2").bind(id, tc, bayGio),
    env.CSDL.prepare('UPDATE viec SET de_sau_luc = ?3 WHERE id = ?1 AND to_chuc_id = ?2').bind(id, tc, bayGio),
  ]));
  return results.length;
}

// Số việc chưa có hạn bị bỏ quên: không trễ nên không vào Để sau, báo cáo tuần chỉ nêu số lượng.
export const demChuaCoHan = (env, tc, bayGio) => env.CSDL.prepare(
  `SELECT COUNT(*) AS n FROM viec WHERE to_chuc_id = ?1 AND trang_thai = 'mo' AND ${KHONG_DE_SAU} AND han_ngay IS NULL AND ${khongAiDong('?2')}`,
).bind(tc, mocCat(bayGio)).first().then((r) => r.n);

export const donViecQua = async (env, tc, bayGio) => ({ hen: await dongHenDaQua(env, tc, bayGio), cat: await catDeSau(env, tc, bayGio) });
