// Đọc ngày và giờ viết bằng tiếng Việt trong tiêu đề hoặc nội dung tin: "13/10", "ngày 13 tháng 10", "mai", "thứ 3 tuần sau",
// "18h15", "6 giờ chiều"... Chạy bằng code, không phụ thuộc AI, để việc có ngày giờ không bao giờ rơi vào "Chưa có hạn".

import { cacGio, docGio } from './gio-viet.js';
import { chuanHoa, congNgay, ngayCoThat, ngayVN } from './tien-ich.js';

const THU = { hai: 1, ba: 2, tư: 3, tu: 3, năm: 4, nam: 4, sáu: 5, sau: 5, bảy: 6, bẩy: 6, bay: 6, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 7: 6 };
const TEN_THU = 'hai|ba|tư|tu|năm|nam|sáu|sau|bảy|bẩy|bay|[2-7]';
// "lần thứ hai", "bên thứ ba", "năm thứ 3" là số thứ tự, không phải thứ trong tuần.
const SO_THU_TU = 'lần|bên|đợt|kỳ|năm|vòng|phần|điểm|cái';

// Ngày trong đường dẫn (".../2018/8/3/anh.png") không phải ngày trong tin.
const boLienKet = (chu) => String(chu || '').replace(/https?:\/\/\S+/gi, ' ');
// "Mai" viết hoa giữa câu là tên người ("chị Mai", "gửi Mai"); đứng sau chữ chỉ ngày, buổi hay lời thưa ("Dạ Mai 8h") thì vẫn là ngày mai.
const TRUOC_NGAY_MAI = /^(?:ngày|sáng|trưa|chiều|tối|đêm|sang|trước|hết|dạ|vâng|ok|oke|ạ|ơi|nhé)$/i;
const boTenMai = (chu) => chu.replace(/(?<!\p{L})(\p{L}+)([^\S\n]+)Mai(?!\p{L})/gu, (ca, truoc, cach) => (TRUOC_NGAY_MAI.test(truoc) ? ca : `${truoc}${cach}_`));
// Tách thành các từ còn dấu, cách nhau một dấu cách: bỏ dấu thì "một", "thương mại" lẫn với "mốt", "mai".
const tachTu = (chu) => ` ${boTenMai(boLienKet(chu).normalize('NFC')).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
const coDau = (t) => /[à-ỹđ]/.test(t);

const homDo = (ngay) => new Date(`${ngay}T00:00:00Z`).getUTCDay(); // 0 = Chủ nhật
const hopLe = (nam, thang, ngay) => {
  const d = new Date(Date.UTC(nam, thang - 1, ngay));
  return thang >= 1 && thang <= 12 && d.getUTCMonth() === thang - 1 && d.getUTCDate() === ngay;
};
const dinhDang = (nam, thang, ngay) => `${nam}-${String(thang).padStart(2, '0')}-${String(ngay).padStart(2, '0')}`;

// Thứ trong tuần ghi sát ngày: "thứ Sáu 08/01", "08/01 (thứ Sáu)", "Chủ nhật, ngày 3/1". Trả 0 (Chủ nhật) đến 6, không có thì null.
function thuGanNgay(t, dau, cuoi) {
  const mau = '(?:thu\\s*(hai|ba|tu|nam|sau|bay|[2-7])|t([2-7])|(chu nhat))';
  const cach = '[\\s,.:(-]*(?:ngay\\s*)?';
  const m = t.slice(0, dau).match(new RegExp(`(?:^|[^a-z])${mau}${cach}$`))
    // Thứ viết sau ngày, trừ khi nó mở đầu một ngày khác: "24/12 thứ sáu, 25 tháng 12".
    || t.slice(cuoi).match(new RegExp(`^[\\s,.:(-]*${mau}(?![a-z\\d])(?!${cach}\\d{1,2}\\s*(?:[/.-]|thang))`));
  return m ? (m[3] ? 0 : THU[m[1] || m[2]]) : null;
}

// Ngày cụ thể ghi trong chữ (dd/mm, dd-mm, dd/mm/yyyy, "ngày 13 tháng 10"); chưa ghi năm thì lấy lần tới gần nhất.
function ngayTuyetDoi(t, homNay) {
  const [namNay] = homNay.split('-').map(Number);
  // Dấu / luôn là ngày tháng; dấu - và . dễ nhầm ("2-3 bên", "1.5 giờ") nên cần có năm hoặc chữ ngày, hạn, trước... đứng trước.
  let m = t.match(/(?:^|[^\d])(\d{1,2})\s*\/\s*(\d{1,2})(?:\s*\/\s*(\d{2,4}))?(?![\d:]|h)/)
    || t.match(/(?:ngay|han|truoc|den|vao|toi|het)\s+(\d{1,2})\s*[.\-]\s*(\d{1,2})(?:\s*[.\-]\s*(\d{2,4}))?(?![\d:]|\s*(?:h|gio)(?![a-z]))/)
    || t.match(/(?:^|[^\d])(\d{1,2})[.\-](\d{1,2})[.\-](\d{4})(?!\d)/);
  // "13-10" (ngày lớn hơn tháng) chỉ có thể là ngày; "2-3" tăng dần thường là khoảng số lượng nên bỏ qua. "7h30 - 5h chiều" là khoảng giờ.
  if (!m) {
    const g = t.match(/(?:^|[^\d.\-h:])(\d{1,2})\s*[.\-]\s*(\d{1,2})(?![\d:.\-]|\s*(?:h|gio)(?![a-z]))/);
    if (g && Number(g[1]) > Number(g[2])) m = g;
  }
  let khop = m && { ngay: Number(m[1]), thang: Number(m[2]), nam: m[3] };
  if (!khop) {
    m = t.match(/(?:^|\s)(?:ngay\s+)?(\d{1,2})\s+thang\s+(\d{1,2})(?:\s+(?:nam\s+)?(\d{4}))?/);
    khop = m && { ngay: Number(m[1]), thang: Number(m[2]), nam: m[3] };
  }
  if (!khop) return null;
  let nam = khop.nam ? (khop.nam.length === 2 ? 2000 + Number(khop.nam) : Number(khop.nam)) : namNay;
  if (!hopLe(nam, khop.thang, khop.ngay)) return null;
  let kq = dinhDang(nam, khop.thang, khop.ngay);
  // Chưa ghi năm: từ 60 ngày trước tới 305 ngày sau. "30/12" nhắc ngày 2/1 là hạn vừa qua, không phải hạn của cuối năm nay.
  const lech = khop.nam ? 0 : kq < congNgay(homNay, -60) ? 1 : kq > congNgay(homNay, 305) ? -1 : 0;
  if (lech && hopLe(nam + lech, khop.thang, khop.ngay)) kq = dinhDang(nam + lech, khop.thang, khop.ngay);
  // Quanh Tết dương hay gõ nhầm năm cũ: "thứ Sáu 08/01/2026" gửi cuối tháng 12/2026. Ngày đã lùi xa, thứ không khớp năm ghi mà khớp năm sau thì là năm sau.
  if (khop.nam && kq < congNgay(homNay, -60) && hopLe(nam + 1, khop.thang, khop.ngay)) {
    const thu = thuGanNgay(t, m.index + m[0].search(/\d/), m.index + m[0].length);
    const sau = dinhDang(nam + 1, khop.thang, khop.ngay);
    if (thu !== null && homDo(kq) !== thu && homDo(sau) === thu && sau >= homNay) kq = sau;
  }
  return kq;
}

// t: chuỗi từ tachTu (còn dấu, mỗi từ cách nhau một dấu cách).
function ngayTuongDoi(t, homNay) {
  if (/ ng[àa]y kia | (?<!(?:mươi|hai|ba|bốn|năm|sáu|bảy|tám|chín) )mốt /.test(t)) return congNgay(homNay, 2);
  if (/ (?<!(?:thuong|khuyen) )mai /.test(t)) return congNgay(homNay, 1);
  if (/ (?<!(?:mấy|may|vài|vai) )(?:hôm|hom|sáng|sang|chiều|chieu|tối|toi|trưa|trua|đêm|dem|h) nay /.test(t)) return homNay;
  const tuan = '(?: ((?:tuần|tuan) (?:sau|tới|toi|nay)))?';
  // Tin không dấu thì "thu 3" là thứ Ba; tin có dấu thì "thu" là thu tiền, phải viết "thứ".
  const th = t.match(new RegExp(` (?<!(?:${SO_THU_TU}) )(?:${coDau(t) ? 'thứ' : 'thu'} ?(${TEN_THU})|t ?([2-7]))(?! 20\\d\\d )${tuan} `)) || t.match(new RegExp(` ch[ủu] nh[ậa]t()()${tuan} `));
  if (th) {
    const muc = THU[th[1] || th[2]] ?? 0; // không có nhóm nào: Chủ nhật
    const dang = homDo(homNay);
    const toiThu = (muc - dang + 7) % 7; // 0 nếu trùng hôm nay
    if (/ (?:sau|tới|toi)$/.test(th[3] || '')) {
      const dauTuanSau = congNgay(homNay, 8 - (dang === 0 ? 7 : dang)); // thứ Hai tuần sau
      return congNgay(dauTuanSau, muc === 0 ? 6 : muc - 1);
    }
    return congNgay(homNay, toiThu === 0 ? 7 : toiThu);
  }
  return null;
}

// Giờ hẹn "HH:MM" đầu tiên trong chữ, không có thì null.
export const gioTuChu = (chu) => docGio(chu)?.gio ?? null;

// Ngày và mốc giờ (kết quả của docGio) đọc được từ chữ, null nếu không thấy. mocGui: thời điểm gửi tin (để hiểu "mai", "thứ 3").
function docChu(chu, mocGui) {
  const homNay = ngayVN(mocGui);
  const sach = boLienKet(chu);
  const t = ` ${chuanHoa(sach)} `;
  const tho = ` ${sach.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd')} `;
  const han = ngayTuyetDoi(tho, homNay) ?? ngayTuyetDoi(t, homNay) ?? ngayTuongDoi(tachTu(chu), homNay);
  return { han_ngay: han, moc: docGio(sach) };
}

export function docNgayGio(chu, mocGui = new Date()) {
  const { han_ngay, moc } = docChu(chu, mocGui);
  return { han_ngay, gio_hen: moc?.gio ?? null };
}

// Việc có giờ mà không có ngày: hôm nay, hoặc ngày mai nếu giờ đó đã qua (theo giờ Việt Nam lúc gửi) quá treGio giờ.
export function ngayChoGio(gio, mocGui = new Date(), treGio = 0) {
  const homNay = ngayVN(mocGui);
  const bay = new Date(new Date(mocGui).getTime() + 7 * 3600 * 1000);
  const phutNay = bay.getUTCHours() * 60 + bay.getUTCMinutes();
  const [g, p] = gio.split(':').map(Number);
  return (g + treGio) * 60 + p > phutNay ? homNay : congNgay(homNay, 1);
}

const gioCong12 = (gio) => {
  const [g, p] = String(gio).split(':').map(Number);
  return g >= 1 && g <= 11 ? `${g + 12}:${String(p).padStart(2, '0')}` : null;
};

// Giờ đọc được trái với buổi AI đã đọc ra thì là giờ của cuộc khác trong tin ("Mai 9h họp khoa, chiều gặp cô Hoa") hoặc giờ cũ của lịch bị dời
// ("Cuộc họp 9h sáng nay dời sang chiều nay").
const traiBuoi = (gio, buoi) => (buoi === 'sang' ? gio >= '12:00' : buoi === 'chieu' && gio < '12:00');

// Tin nhắn hay đến muộn vài giờ so với giờ hẹn ghi trong đó ("10h họp" gửi lúc 10:20), nên chờ chừng này giờ mới coi là hẹn ngày mai.
const TRE_GIO = 3;
// Chữ cho biết tin có nói tới thời gian. Các danh sách dưới đây rộng có chủ đích: chỉ dùng để tin ngày AI đưa, không dùng để đọc ra ngày.
const CHU_ANH = 'deadline|tomorrow|now|week|month|(?:mon|tues|wednes|thurs|fri|satur|sun)day';
// Cần ngay: "gấp" (không phải "không cần gấp", "gấp đôi"), "ký ngay giúp em".
const CHU_GAP = '(?<!(?:không|chưa|đỡ|bớt|ko|k) (?:(?:cần|phải|quá|vội|có gì|việc gì) )?)gấp(?! (?:đôi|ba|nhiều|mấy|rưỡi|[0-9]+) )|khẩn|h[ỏo][ảa] tốc|lập tức|asap|urgent|immediately'
  + '|(?:làm|gửi|nộp|ký|duyệt|xem|sửa|báo|trả lời|xử lý) ngay|ngay (?:giúp|cho|nhé|nha|ạ|đi|bây)';
// "Gửi luôn giúp em", "nộp liền nha": cũng là cần ngay, nhưng chỉ với việc phải làm ("họp ở phòng cũ luôn nhé" thì không).
const CHU_LIEN = '(?:làm|gửi|nộp|ký|duyệt|xem|sửa|báo|trả lời|xử lý) (?:luôn(?! cả )|liền)|liền (?:giúp|cho|nhé|nha|ạ|đi)';
// Hôm nay: "nay" đứng riêng (không phải "lâu nay", "hiện nay").
const CHU_NAY = '(?<!(?:hiện|xưa|lâu|hồi|đến|tới|ngày|năm|tháng|tuần|từ|trước|bữa|hôm) )nay|(?<!(?:mấy|vài) )(?:hôm|bữa) nay|hnay|today|tonight';
// Trong hôm nay, nhưng hay nói về một việc kèm theo ("tí nữa em gửi link"): "trong ngày", "30p nữa", "lát anh gửi".
const CHU_LAT_NUA = 'bh|bgio|bây giờ|(?:trong|cuối|hết) ngày(?! (?:mai|mốt|kia|thứ|chủ|[0-9]+) )|cuối giờ|buổi này|eod|giờ (?:phải|cần)|[0-9]+ ?(?:p|ph|phút|h|giờ|tiếng) nữa'
  + '|(?:tí|tý|chút|xíu|lúc|lát|tiếng|chốc) nữa|lát(?! (?:gạch|nền|sàn|đường|đá|cắt) )';
const CHU_NGAY_KHAC = `mai|mốt|kia|cn|mùng|mồng|tết|nữa|(?:một|hai|ba|bốn|năm|mấy|vài|ít) (?:ngày|hôm|bữa|tuần|tháng)|(?:ngày|hôm|bữa|tuần|tháng|năm|quý|kỳ|đợt) (?:sau|tới|khác|này|mới|kế)`
  + `|(?:đầu|giữa|cuối|trong|sang|qua) (?:tuần|tháng|năm|quý|kỳ)|${CHU_ANH}`;
const CHU_THOI_GIAN = 'nay|mai|mốt|sáng|trưa|chiều|tối|đêm|khuya|hôm|ngày|tuần|tháng|giờ|phút|lát|gấp|khẩn|ngay|luôn|liền|sớm|kịp|(?<!(?:ngắn|dài|trung|giới|quyền|hữu) )hạn|trước|muộn|chậm'
  + `|[0-9]+ ?(?:p|ph|h|tiếng)|(?:một|hai|ba|vài|nửa) tiếng|đang (?:chờ|đợi|cần)|${CHU_NAY}|${CHU_LAT_NUA}|${CHU_GAP}|${CHU_ANH}`;
// Dời lịch, đổi giờ: ngày mới hay giờ mới là của chính cuộc đang có.
const CHU_DOI = '(?:dời|lùi|hoãn)|(?:chuyển|đổi|đẩy)(?: [^ ]+){0,3} (?:sang|thành|về|xuống|qua|lên|lại|tới|đến)|(?:đổi|chuyển) (?:giờ|lịch)|(?:sang|thành) [0-9]+ ?(?:h|giờ)';
const boDau = (chu) => chu.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
const mauChu = (ds) => { const [dau, khongDau] = [ds, boDau(ds)].map((x) => new RegExp(` (?:${x})(?= )`)); return (t) => (coDau(t) ? dau : khongDau).test(t); };
const [coGapTu, coLien, coNay, coLatNua, coNgayKhac, coThoiGian, coDoi] = [CHU_GAP, CHU_LIEN, CHU_NAY, CHU_LAT_NUA, CHU_NGAY_KHAC, CHU_THOI_GIAN, CHU_DOI].map(mauChu);
// Buổi nói trống, không kèm ngày nào: "chiều anh gửi nhé" là chiều nay. Không tính "chiều mai", "mai chiều", "chiều 29/12", "ăn trưa", "chiều hướng", "tối đa", "sáng kiến".
const NGAY_CANH_BUOI = 'mai|mốt|kia|kìa|qua(?! (?:phòng|nhà|chỗ|bên|đây|trường|khoa|em|anh|chị|thầy|cô|lấy|gặp|họp|đón|xem|ký) )|hôm|ngày|thứ|t ?[2-7]|cn|chủ nhật|mùng|mồng|(?:đầu|cuối) tuần';
const BUOI_TRONG = `(?<! (?:${NGAY_CANH_BUOI}|(?:thứ|ngày|mùng|mồng) [^ ]+|[0-9]+ [0-9]+|ăn|cơm|bữa|tiệc|ánh|chiếu|thắp|tươi|theo|(?:một|hai|nhiều|đa)(?= chiều)) )`
  + `(?:chiều(?! (?:dài|cao|rộng|sâu|ngang|dọc|hướng|chuộng|ý|lòng|theo) )|tối(?! (?:đa|thiểu|ưu|giản|hậu|mật|tân|cao|kỵ|nghĩa) )|(?<! (?:trong|anh|chú|bác|ông|cậu|bạn) )sáng(?! (?:tạo|kiến|lập|tác|chế|suốt|sủa|tỏ|giá|mắt|rõ) )|trưa|đêm(?! (?:nhạc|hội|diễn|gala|thơ) )|khuya)`
  + `(?! (?:${NGAY_CANH_BUOI}|[0-9]+(?! giờ| h | rưỡi)) )`;
// Tin không dấu: "toi", "sang" còn là "tôi", "tới", "sang" (đi sang) nên chỉ nhận ở đầu câu, trước người làm: "toi a gui e nhe".
const BUOI_KHONG_DAU = `(?<! (?:${boDau(NGAY_CANH_BUOI)}|(?:thu|ngay) [^ ]+|[0-9]+ [0-9]+|an|com|bua|theo|mot|hai|nhieu) )(?:chieu(?! (?:dai|cao|rong|huong|theo) )|trua)(?! (?:${boDau(NGAY_CANH_BUOI)}|[0-9]+(?! gio| h | ruoi)) )|(?<=^ )(?:toi|sang) (?:a|anh|e|em|c|chi|thay|co)`;
const [MAU_BUOI, MAU_BUOI_KHONG_DAU] = [BUOI_TRONG, BUOI_KHONG_DAU].map((x) => new RegExp(`(?<= )(?:${x})(?= )`, 'g'));
// Với cuộc họp thì "dời sang chiều" là chiều của chính ngày họp, "3h chiều" là một giờ (xét riêng), nên cả hai không phải là buổi nói trống.
const DICH_DOI = / (?:sang|xuống|qua|về|thành|xuong|ve|thanh)(?: (?:cuối|đầu|buổi|giờ|cuoi|dau|buoi|gio))* $/, SAU_GIO = /(?:[0-9] ?h[0-9]*|[0-9] (?:giờ|gio)|rưỡi|ruoi) $/;
const buoiTrong = (t, laHen) => [...t.matchAll(coDau(t) ? MAU_BUOI : MAU_BUOI_KHONG_DAU)].some((m) => { const truoc = t.slice(Math.max(0, m.index - 40), m.index); return !laHen || !(DICH_DOI.test(truoc) || SAU_GIO.test(truoc)); });
// Số của đúng ngày đó ghi trống không: "chuyển sang 29 nhé", "ngày 29", "họp 29 lúc 9h". Số đi với giờ, phút, hay số của thứ khác ("quý 3", "tổ 3") thì không.
const TRUOC_SO_NGAY = 'ngày|hôm|bữa|mùng|mồng', TRUOC_SO_TRONG = `${TRUOC_SO_NGAY}|sang|qua|đến|tới|vào|xuống|lên|về|lại|hết|hạn|trước|kịp|để|họp|gặp|hẹn`;
const coSoNgay = (t, ngay, dau = TRUOC_SO_TRONG) => new RegExp(` (?:${dau}|${boDau(dau)}) 0?${Number(ngay.slice(8))} (?!(?:h|g|giờ|gio|p|phút|phut|tiếng|tieng) )`).test(t);

// Phần người gửi viết lần này của một thư. Thư trả lời kéo theo thư cũ: ngày ở đó đã đọc từ thư trước, còn dòng đầu đoạn trích ghi lúc gửi thư cũ ("Vào Th 5,
// 24 thg 12, 2026 vào lúc 14:05 ... đã viết:"), đọc vào thì ra giờ hẹn sai. Thư chuyển tiếp, hoặc thư chỉ có đoạn trích, thì nội dung nằm ở đoạn trích đầu tiên:
// giữ đoạn đó, bỏ dòng ghi lúc gửi. Đoạn trích đánh dấu ">" ở đầu dòng (Gmail) mà có dòng không đánh dấu thì đó là câu trả lời viết xen vào, cũng là chữ mới;
// Outlook không đánh dấu nên không phân biệt được. Tin không có đoạn trích, và tin không phải thư, thì trả nguyên văn.
// Người ta cũng hay trả lời bằng câu mở đầu y như dòng đầu đoạn trích ("Ngày 29/12 em nhé."), nên dòng đó phải ghi năm, kèm giờ gửi hoặc địa chỉ thư; tên và địa
// chỉ dài thì xuống tối đa hai dòng nữa, không qua dòng trống hay một dòng khác cũng mở đầu như vậy.
const DAU_TRICH = /(?:^|\n)(?:_{5,40}[ \t]*\n|[ \t>]*-{5,20} ?Forwarded message ?-{5,20}[ \t]*\n)?[ \t>*]*(?:(?:Vào|Ngày|On) (?=[^\n]{0,80}(?:\d{4}|\d\/\d\d?\/\d\d))(?=[^\n]{0,200}(?:@|\d:\d\d))[^\n]{0,200}(?:\n(?![ \t>*]*(?:Vào|Ngày|On) )[^\n]{1,200}){0,2}?(?:đã viết|wrote)\s*:[ \t]*(?=\n|$)|(?:From|Từ)\s*:[^\n]{0,300}(?:\n[ \t>*]*(?:Sent|Đã gửi)|@[^\n]{0,300}\n[ \t>*]*(?:Date|Ngày))\s*:(?=[^\n]{0,80}(?:\d{4}|\d\/\d\d?\/\d\d))[^\n]*)/iu;
export function chuMoi({ nguon = 'gmail', tieu_de: tieuDe = '', noi_dung: noiDung = '' } = {}) {
  const chu = String(noiDung || '').replace(/\r\n?/g, '\n');
  const dau = nguon === 'gmail' ? DAU_TRICH.exec(chu) : null;
  if (!dau) return String(noiDung || '');
  const dauThu = chu.slice(0, dau.index).trim();
  const trich = chu.slice(dau.index + dau[0].length);
  if (!/Forwarded message/i.test(dau[0]) && !/^\s*(?:fwd?|chuyển tiếp)\s*:/iu.test(tieuDe || '')) {
    const xen = /^\s*>/.test(trich) ? trich.split('\n').filter((d) => d.trim() && !/^[ \t]*>/.test(d)) : [];
    const moi = [dauThu, ...xen].join('\n').trim();
    if (/\p{L}/u.test(moi)) return moi;
  }
  return `${dauThu}\n${trich.slice(0, DAU_TRICH.exec(trich)?.index)}`.trim();
}

// Nhiều đoạn chữ (tên việc, các tin) thì đọc riêng từng đoạn: tên việc AI viết luôn có dấu còn tin có khi không dấu, ghép lại thì chữ không dấu không nhận ra.
const cacDoan = (...chu) => chu.flat().filter(Boolean).map(String);

// Tin nhờ làm ngay: chỉ được kéo hạn về hôm nay, không đẩy hạn đã trễ đi.
const coGap = (chu) => cacDoan(chu).map(tachTu).some(coGapTu);
export const canNgay = (chu, laHen = false) => coGap(chu) || (!laHen && cacDoan(chu).map(tachTu).some(coLien));

// Tin có nói dời lịch, đổi giờ không.
export const noiDoiLich = (chu) => cacDoan(chu).map(tachTu).some(coDoi);

// Tin chỉ hỏi lại ("anh gửi chưa ạ") trong khi cả cuộc trò chuyện không có con số, chữ chỉ thời gian hay lời dời lịch nào: ngày AI đưa chắc chắn là tự đặt.
const [laHoiLai, coHen] = ['chưa|(?:đến|tới) đâu|(?:thế nào|sao|đâu) rồi|nhắc', 'để|hẹn|sang|sau|lễ|khi|dịp|chờ|đợi'].map(mauChu);
const chiHoiLai = (lo, khac) => lo.some(laHoiLai) && ![...lo, ...khac].some((t) => /[0-9]/.test(t) || [coThoiGian, coNgayKhac, coDoi, coHen].some((co) => co(t)));

// Ngày sắp ghi vào một việc đã có hạn là do tin nói ra, hay do AI tự đặt cho một tin nhắc lại? Theo lời nhắc, AI chỉ tự điền đúng NGÀY GỬI, nên:
// - AI đưa ngày khác ngày gửi: tin. Có nhiều cách nói ngày mã không đọc được ("sau lễ", "như tiêu đề thư"), bỏ qua là người dùng tới họp nhầm ngày.
// - Ngày gửi (hoặc ngày mã tự điền theo giờ, aiDua = false): trong tin phải có chữ nói tới hôm nay. Không có thì giữ hạn cũ.
// lo: các tin đang xét { noi_dung, thoi_diem } (hoặc chữ, coi như gửi lúc mocGui). tinTruoc: các tin trước của cuộc trò chuyện, chỉ tính khi nêu đúng ngày đó.
// gio: giờ của việc. laHen: là cuộc hẹn, khi đó tin chỉ nói giờ ("chuyển sang 14h nhé") là giờ mới của cuộc đang có, không phải của hôm nay.
export function laNgayTrongTin(ngay, lo, { tieuDe = '', mocGui = new Date(), bayGio = mocGui, tinTruoc = [], aiDua = true, laHen = false, gio = null } = {}) {
  if (!ngay) return false;
  const tin = [lo].flat().filter(Boolean).map((t) => (t.noi_dung === undefined ? { noi_dung: String(t), thoi_diem: mocGui } : t));
  const chu = tin.map((t) => tachTu(t.noi_dung));
  if (aiDua && ![ngayVN(mocGui), ngayVN(bayGio)].includes(ngay)) return !chiHoiLai(chu, [tachTu(tieuDe), ...tin.map((t) => tachTu(t.tieu_de)), ...tinTruoc.map((t) => tachTu(t.noi_dung))]);
  const dungNgay = (t) => docNgayGio(t.noi_dung, t.thoi_diem).han_ngay === ngay;
  if (docNgayGio(tieuDe, mocGui).han_ngay === ngay || tin.some(dungNgay) || tinTruoc.some((t) => dungNgay(t) || coSoNgay(tachTu(t.noi_dung), ngay, TRUOC_SO_NGAY))) return true;
  return tin.some((t, i) => {
    const c = chu[i], doi = coDoi(c);
    if (coNay(c) || coSoNgay(c, ngay) || (coLatNua(c) && !(laHen && doi)) || buoiTrong(c, laHen)) return true;
    // Dời cuộc họp mà tin nêu cả ngày khác ("họp mai dời lên chiều nhé") mà AI vẫn chọn hôm nay thì là AI đọc ra.
    if (laHen) return doi && aiDua && Boolean(docNgayGio(t.noi_dung, t.thoi_diem).han_ngay);
    return Boolean(gio) && !doi && cacGio(t.noi_dung).includes(gio); // "gửi em trước 17h nhé"
  });
}

// Điền hạn và giờ còn thiếu của một việc từ tiêu đề và tin gốc, sửa ngày AI đoán sai. Ngày ghi rõ dạng dd/mm trong tiêu đề thắng ngày AI đoán.
// nguCanh: các tin khác trong cùng cuộc trò chuyện (một đoạn hoặc mảng), chỉ để biết đã có ai nêu thời gian chưa.
export function boSungHan(viec, nguonChu = '', mocGui = new Date(), nguCanh = '') {
  const ra = { ...viec };
  const homNay = ngayVN(mocGui);
  // Hạn AI đưa lùi gần một năm so với ngày gửi: quên sang năm mới.
  if (ra.han_ngay && ra.han_ngay < congNgay(homNay, -300)) {
    const namSau = `${Number(ra.han_ngay.slice(0, 4)) + 1}${ra.han_ngay.slice(4)}`;
    if (ngayCoThat(namSau) && namSau >= homNay) ra.han_ngay = namSau;
  }
  const trongTieuDe = docNgayGio(viec.tieu_de || '', mocGui);
  // Tên việc ghi ngày không kèm năm thì năm mã chọn chỉ là đoán: AI đưa đúng ngày tháng đó thì giữ năm của AI ("31/12" nhắc hồi tháng 1 có khi là cuối năm nay).
  const cungNgay = ra.han_ngay && trongTieuDe.han_ngay && ra.han_ngay.slice(5) === trongTieuDe.han_ngay.slice(5) && !/(?:^|\D)20\d\d(?!\d)|[/.-]\s*\d{1,2}\s*[/.-]\s*\d\d(?!\d)/.test(viec.tieu_de);
  const coDdMm = /\d{1,2}\s*[/.-]\s*\d{1,2}|\d{1,2}\s+thang\s+\d{1,2}/i.test(chuanHoa(viec.tieu_de || '').replace(/\s+/g, ' ')) || /\d{1,2}\s*[/.-]\s*\d{1,2}/.test(viec.tieu_de || '');
  if (coDdMm && trongTieuDe.han_ngay && !cungNgay) ra.han_ngay = trongTieuDe.han_ngay;
  // Chỉ đọc tiêu đề và tin gốc ngắn (chat). Thư dài và ghi chú AI nhắc nhiều ngày khác nhau nên dễ đọc nhầm.
  for (const chu of [viec.tieu_de, String(nguonChu || '').length <= 300 ? nguonChu : '']) {
    if (!chu) continue;
    const { han_ngay: ngay, moc } = docChu(chu, mocGui);
    // AI đọc "5h30" thành 05:30 trong khi chữ gốc là buổi chiều: lấy 17:30 theo chữ gốc. Giữ giờ AI khi chữ gốc chưa đủ chắc: không ghi buổi mà có nói tới
    // buổi sáng hoặc có nhiều mốc giờ ("6h tập trung, 7h xuất phát" thì 5-6 giờ có thể là sáng thật); buổi ở xa giờ mà thuộc một ngày khác.
    const nhamBuoi = ra.gio_hen && moc && gioCong12(ra.gio_hen) === moc.gio && !moc.khac.includes(ra.gio_hen);
    const chuaChac = nhamBuoi && (moc.doan ? Number(ra.gio_hen.slice(0, 2)) >= Math.min(moc.sangTu, moc.khac.length ? 5 : 24) : moc.xa && ngay && ngay !== ra.han_ngay);
    if (nhamBuoi && !chuaChac) ra.gio_hen = moc.gio;
    if (ra.han_ngay && ra.gio_hen) continue;
    if (!ra.han_ngay && ngay) ra.han_ngay = ngay;
    if (!ra.gio_hen && moc && (moc.buoi === 'trua' || !traiBuoi(moc.gio, ra.buoi))) ra.gio_hen = moc.gio;
  }
  if (ra.gio_hen && !ra.han_ngay) {
    ra.han_ngay = ngayChoGio(ra.gio_hen, mocGui, TRE_GIO);
  } else if (ra.han_ngay === homNay) {
    const tinNay = cacDoan(viec.tieu_de, nguonChu);
    const caTin = cacDoan(tinNay, nguCanh);
    // Có người nêu ngày: tin ngày AI đọc ra. Với giờ đã qua thì "tí nữa em gửi địa chỉ" không phải là nêu ngày.
    if (caTin.some((c) => { const t = tachTu(c); return docNgayGio(c, mocGui).han_ngay || coNay(t) || coSoNgay(t, homNay) || (!ra.gio_hen && coLatNua(t)); })) return ra;
    if (ra.gio_hen) {
      // AI hay lấy ngày gửi làm ngày hẹn: "7h có mặt nhé" gửi lúc 21:00 là 7h sáng mai.
      ra.han_ngay = ngayChoGio(ra.gio_hen, mocGui, TRE_GIO);
    } else if (nguonChu && !tinNay.map(tachTu).some(coThoiGian) && !coGap(caTin) && !caTin.some(gioTuChu)) {
      // AI tự lấy ngày gửi làm hạn trong khi không ai nói tới thời gian: để trống, không bịa hạn.
      ra.han_ngay = null;
      if (ra.buoi) ra.buoi = null;
    }
  }
  return ra;
}
