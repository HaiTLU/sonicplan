// Đọc giờ hẹn viết bằng tiếng Việt: 18:15, 18h15, 18h, 6 giờ chiều, 8h rưỡi, 9g30, 8-10h. Tách chữ thành các mốc giờ, tìm buổi đi với mốc đầu tiên
// ("8h tối", "Tối nay 8h", "2h-4h chiều") rồi trả mốc đó. Chạy bằng code, không phụ thuộc AI.

const HET = '(?!\\p{L})'; // hết chữ
const BUOI = { sáng: 'sang', sang: 'sang', trưa: 'trua', trua: 'trua', chiều: 'chieu', chieu: 'chieu', tối: 'toi', toi: 'toi', đêm: 'dem', dem: 'dem', khuya: 'dem' };
const TEN_BUOI = Object.keys(BUOI).join('|');
const KHONG_DAU = ['sang', 'trua', 'chieu', 'toi', 'dem'];
const DON_VI = '(?:h|giờ|gio)';
const SO = '(?:[01]?\\d|2[0-3])';
// Cụm chỉ ngày đứng sau buổi hoặc sau giờ: "nay", "mai", "thứ 7", "ngày 29/12".
const NGAY = `(?:nay|mai|mốt|kia|qua|sớm|som|hôm (?:nay|qua)|hom (?:nay|qua)|(?:thứ|thu) ?(?:hai|ba|tư|tu|năm|nam|sáu|sau|bảy|bẩy|bay|[2-7])|t[2-7]|cn|chủ nhật|chu nhat|(?:ngày |ngay )?\\d{1,2} ?[/.-] ?\\d{1,2}(?: ?[/.-] ?\\d{2,4})?|(?:ngày|ngay) \\d{1,2}(?: (?:tháng|thang) \\d{1,2})?|(?:tuần|tuan) (?:này|nay|sau|tới|toi))`;

// Số của ngày, thứ và khoảng thời gian ("thứ 4", "28/12", "trong 2h", "2h nữa", "8h/ngày") không phải giờ hẹn; "cả ngày 8h-17h", "8h00/ngày 28/12" thì phải.
const MOC_GIO = new RegExp(
  `(?<![\\p{L}\\d]|\\d[/.:,]|(?:thứ|thu|(?<!(?:cả|ca) )(?:ngày|ngay)|trong|suốt|vòng|mất) )(${SO})(?:`
  + `:([0-5]\\d)(?!\\d|\\s*${DON_VI}${HET})`
  + `|\\s*(?:hh?|giờ|gio)${HET}(?:(?::|\\s*)(?:([0-5]\\d)(?!\\d|[/.]\\d{1,2}(?!\\d|\\s*${DON_VI}${HET})|\\s*${DON_VI}${HET})|(rưỡi|ruoi)${HET}))?`
  + `|g(?:([0-5]\\d)(?!\\d)|(?=\\s*(?:${TEN_BUOI})${HET}))`
  + `|\\s*(rưỡi|ruoi)(?=\\s+(?:${TEN_BUOI}|${NGAY}|họp|hop|gặp|gap|có mặt|co mat)${HET}|\\s*(?:-|đến|tới|den|toi)\\s*${SO}(?:\\s*(?:${DON_VI}|rưỡi|ruoi)${HET}|:[0-5]\\d|h\\d))|(?<=(?:trước|truoc|lúc|luc|hẹn|hen|họp|hop|gặp|gap) \\d{1,2})\\s*(rưỡi|ruoi)${HET}`
  + `|(?=\\s*-\\s*${SO}(?:\\s*${DON_VI}${HET}|:[0-5]\\d))|(?<=(?:từ|tu) \\d{1,2})(?=\\s+(?:đến|tới|den|toi)\\s+${SO}(?:\\s*${DON_VI}${HET}|:[0-5]\\d))`
  + `)(?!\\s*(?:\\d{2})?\\s*(?:nữa|nua|đồng hồ|dong ho|/\\s*(?:ngày|tuần|buổi|ngay|tuan|buoi)(?!\\s*\\d)))`, 'gu');
// "8hsáng", "9hmai": viết liền giờ với chữ sau.
const VIET_LIEN = new RegExp(`(\\d\\s?hh?)(?=(?:${TEN_BUOI}|mai|nay|nhé|nhe|nha|rưỡi|ruoi|thứ|thu|họp|hop)${HET})`, 'gu');
// "2:30 PM", "8h30 pm" trong thư tiếng Anh: đổi ra giờ 24 trước khi đọc. "2 PM" không có phút thì để AI đọc, vì "3 PM" còn là ba quản lý dự án.
// Giờ viết kiểu Việt từ 7h đến 11h mà sau chữ PM viết hoa còn chữ ("8h30 PM Khoa trình bày") thì PM có thể là người, nên giữ giờ, buổi do chữ đi kèm nói
// ("8h30 PM tối nay"). Thư mời kiểu "08:00 PM Hanoi" thì là buổi tối.
const GIO_ANH = /(\d{1,2})[:h]([0-5]\d)(?::\d\d)?[^\S\n]*(?:(a)|p)\.?m(?!\p{L})\.?(?=([^\S\n]+\p{L})?)/giu;
const doiGioAnh = (cu, g, p, am, chu) => `${g > 12 || (g > 6 && g < 12 && chu && /[hH].*P/.test(cu)) ? g : (g % 12) + (am ? 0 : 12)}:${p}`;
const NOI_KHOANG = /^\s*(?:-|đến|tới|den|toi)\s*$/;

const NGAY_DAU = new RegExp(`^(?:[\\s(]*${NGAY}${HET})+`, 'u');
const NGAY_GIUA = new RegExp(`(?<!\\p{L})${NGAY}${HET}`, 'u');
const BUOI_SAU = new RegExp(`^((?:['’′]|\\s?(?:p|ph|phút|phut)${HET})?[\\s,;:(-]*)(${TEN_BUOI})${HET}`, 'u');
const BUOI_CUOI = new RegExp(`(?<!\\p{L})(?:${TEN_BUOI})${HET}`, 'gu');
const CO_SANG = new RegExp(`(?<!\\p{L})(?:buổi sáng|buoi sang|(?:sáng|sang)\\s+${NGAY})${HET}`, 'u');
const HET_CAU = /[!?\n]|\.(?!\d)/;
// Chữ đệm quanh giờ, không phải nội dung một việc: "ok em 7h nhé".
const CHU_DEM = new RegExp(`(?<!\\p{L})(?:${NGAY}|nhé|nhe|nha|ạ|anh|em|chị|chi|a|e|c|ơi|oi|ok|dạ|vâng|lúc|luc|tầm|tam|khoảng|khoang|vào|vao|hẹn|hen|từ|tu|thời gian|thoi gian|là|la|thì|thi)${HET}`, 'gu');
const coViec = (chu) => /\p{L}/u.test(chu.replace(CHU_DEM, ' '));
const coDau = (t) => /[à-ỹđ]/.test(t);

// Giờ của một buổi; null khi hai bên không đi với nhau ("họp 9h chiều gặp cô Hoa": chiều thuộc việc sau).
function gioTheoBuoi(buoi, g) {
  if (buoi === 'sang') return g < 12 ? g : null;
  if (buoi === 'trua') return g >= 10 && g <= 13 ? g : (g === 1 || g === 2 ? g + 12 : null);
  if (buoi === 'chieu') return g >= 12 && g <= 18 ? g : (g >= 1 && g <= 7 ? g + 12 : null);
  if (buoi === 'toi') return g >= 17 ? g : (g >= 5 && g <= 12 ? g + 12 : null);
  return g >= 19 || g <= 4 ? g : (g >= 7 && g <= 12 ? g + 12 : null);
}

// Chữ ở vị trí này có đúng là tên buổi không: "sáng tạo", "tối đa", "sang phòng", "anh Sáng" thì không.
function docBuoi(t, dau, ten) {
  const sau = t.slice(dau + ten.length, dau + ten.length + 40);
  const ngay = sau.match(NGAY_DAU);
  if (BUOI[ten] === 'sang' && /^ (?:kiến|tạo|lập|tác|chế|kien|tao|lap|tac|che)(?!\p{L})/u.test(sau)) return null;
  if (BUOI[ten] === 'toi' && /^ (?:đa|thiểu|ưu|giản|da|thieu|uu|gian)(?!\p{L})/u.test(sau)) return null;
  if (ten === 'toi' && /^ (?:phong|truong|khoa|tang|hoi truong|van phong|co quan)(?!\p{L})/u.test(sau)) return null; // "toi phong em": tới phòng; "8h toi nha" là 8 giờ tối nha
  if (!ngay && KHONG_DAU.includes(ten) && coDau(t)) return null;
  if (!ngay && ten === 'sáng' && /(?<!\p{L})(?:anh|em|chú|bác|ông|thầy|cậu|bạn) $/u.test(t.slice(Math.max(0, dau - 6), dau))) return null;
  const qua = / qua$/.test(ngay?.[0] || '');
  return { ten: BUOI[ten], ngay: Boolean(ngay), qua, mo: (!ngay || qua) && KHONG_DAU.includes(ten), cuoi: dau + ten.length }; // "8 ruoi toi qua don anh": tôi qua
}

// Buổi đứng sau mốc giờ. Qua dấu câu thì phải kèm ngày, và hai bên không phải hai việc ("Họp khoa 9h, tối mai ăn cơm").
function buoiSau(t, moc, ke) {
  const m = t.slice(moc.cuoi, moc.cuoi + 60).match(BUOI_SAU);
  const b = m && docBuoi(t, moc.cuoi + m[1].length, m[2]);
  if (!b || (ke && b.cuoi > ke.dau)) return null;
  if (/^(?:['’′]|\s?\p{L}+)?[^\S\n]*$/u.test(m[1])) return b;
  const duoi = t.slice(b.cuoi);
  if (/^\s*(?:\)|$)/.test(duoi)) return b;
  if (!b.ngay) return null;
  const sauNgay = duoi.replace(NGAY_DAU, '');
  if (ke && !coViec(t.slice(t.length - sauNgay.length, ke.dau))) return null; // "8h, tối mai 7h": buổi của mốc sau
  // Sau dấu phẩy là một việc: buổi thuộc việc đó khi trước giờ cũng có việc ("Họp khoa 9h, tối mai ăn cơm") hoặc giờ đã có ngày riêng ("Mai 8h, tối nay em gửi
  // tài liệu"). Đứng trước giờ không có gì thì cả câu nói về một việc ("8h, tối nay họp online"), nhưng kém chắc hơn.
  const truocGio = t.slice(0, moc.dau).split(HET_CAU).pop(), viecSau = coViec(sauNgay.split(HET_CAU)[0]);
  return viecSau && (coViec(truocGio) || NGAY_GIUA.test(truocGio)) ? null : { ...b, xa: viecSau };
}

// Buổi đứng trước mốc giờ trong cùng câu: "Tối nay 8h", "tối thứ 7 lúc 8h", "Tối nay, 8h họp". Giữa hai bên có việc khác ("Tối nay họp online lúc 8h") thì
// buổi phải kèm ngày và là ngày gần giờ nhất: "Tối nay em gửi tài liệu mai 8h họp" là 8 giờ sáng. xa: đọc được theo cách này, kém chắc hơn.
function buoiTruoc(t, moc, tu) {
  const truoc = t.slice(Math.max(tu, moc.dau - 200), moc.dau);
  const cuoi = [...truoc.matchAll(BUOI_CUOI)].pop();
  const b = cuoi && docBuoi(t, moc.dau - truoc.length + cuoi.index, cuoi[0]);
  if (!b) return null;
  const giua = t.slice(b.cuoi, moc.dau).replace(NGAY_DAU, '');
  if (/[!?]|\.(?!\d)/.test(giua)) return null;
  const sat = !coViec(giua);
  if (/[,;:\n]/.test(giua) && (!sat || b.qua)) return null; // "Tối em gửi, 9h họp": hai ý
  if (b.ngay && NGAY_DAU.test(t.slice(moc.cuoi))) return null; // "Tối nay gửi trước 9h mai": hai ngày
  if (sat) return b;
  if (!b.ngay || b.qua || NGAY_GIUA.test(giua)) return null;
  // "Sáng mai em nộp bài 3h họp": 3 giờ chiều. "Sáng mai xe đón lúc 4h30": 4 rưỡi sáng.
  const hopGio = b.ten !== 'sang' || moc.g >= 5 || (moc.g === 4 && /(?:lúc|luc|vào|vao|tầm|tam|khoảng|khoang)\s*$/.test(giua));
  return hopGio ? { ...b, xa: true } : null;
}

const dinhDang = (g, p) => (g === 24 && !p ? '23:59' : `${String(g % 24).padStart(2, '0')}:${String(p).padStart(2, '0')}`);

// Giờ của mốc thứ i. doan: chữ không nói buổi, máy tự cộng 12.
// Giờ 1-6 viết trống không ("a 5h30 nhé", "4h họp") là buổi chiều: hẹn 5 giờ sáng thì người ta ghi rõ "sáng", trừ khi giờ kế tiếp cho thấy là buổi
// sáng ("6h-17h", "Xe đi 6h, về 17h").
function doMoc(t, cacMoc, i) {
  const [moc, ke, ba] = cacMoc.slice(i);
  const khoang = ke && NOI_KHOANG.test(t.slice(moc.cuoi, ke.dau));
  const buoiKe = ke && buoiSau(t, ke, ba);
  // Giờ đầu theo buổi của giờ cuối ("2h-4h chiều"), trừ khi vì thế mà nó qua giờ cuối: "7h30 đến 5h chiều" bắt đầu lúc 7h30 sáng.
  const quaGioCuoi = (g) => { const het = gioTheoBuoi(buoiKe.ten, ke.g) ?? ke.g; return g * 60 + moc.p >= (buoiKe.ten === 'dem' && het <= 4 ? het + 24 : het) * 60 + ke.p; };
  for (const b of [buoiSau(t, moc, ke), khoang ? buoiKe : null, buoiTruoc(t, moc, cacMoc[i - 1]?.cuoi || 0)]) {
    if (!b || (b.mo && b.ten === 'sang' && moc.g <= 4)) continue; // "3h sang phong em": sang là đi sang
    const g = gioTheoBuoi(b.ten, moc.g);
    if (g === null || (khoang && b === buoiKe && quaGioCuoi(g))) continue;
    return { gio: dinhDang(g, moc.p), buoi: b.ten, doan: false, xa: Boolean(b.xa), mo: b.mo };
  }
  let doan = !moc.haiCham && moc.g >= 1 && moc.g <= 6;
  if (doan) {
    const gioKe = ke && (khoang || !NGAY_DAU.test(t.slice(ke.cuoi))) ? (gioTheoBuoi(buoiKe?.ten || 'sang', ke.g) ?? ke.g) : 0;
    const laSang = moc.g >= 5 && (CO_SANG.test(t) || (!coDau(t) && / sang /.test(` ${t} `)));
    if (laSang || ((khoang || moc.g >= 5) && gioKe >= 10 && moc.g + 12 > gioKe)) doan = false;
  }
  return { gio: dinhDang(doan ? moc.g + 12 : moc.g, moc.p), buoi: null, doan, xa: false };
}

// Mốc giờ đầu tiên trong chữ: { gio: 'HH:MM', buoi, doan, xa, mo, khac, sangTu }, không có thì null. khac: giờ của các mốc còn lại (tối đa 5 mốc). mo: buổi đọc
// từ chữ không dấu hiểu được hai cách ("8h toi": tối hay tới). sangTu: từ giờ này trở đi có thể là giờ sáng ("sáng mai", "buổi sáng": mọi giờ; chỉ có chữ
// "sáng", hay viết "6 rưỡi": từ 5 giờ); không có gì nói tới buổi sáng thì 24.
export function docGio(chu) {
  const t = String(chu || '').normalize('NFC').replace(GIO_ANH, doiGioAnh).toLowerCase().replace(/[–—]/g, '-').replace(/\s+/g, (c) => (c.includes('\n') ? '\n' : ' ')).replace(VIET_LIEN, '$1 ');
  const cacMoc = [];
  for (const m of t.matchAll(MOC_GIO)) {
    cacMoc.push({ dau: m.index, cuoi: m.index + m[0].length, g: Number(m[1]), p: m[4] || m[6] || m[7] ? 30 : Number(m[2] || m[3] || m[5] || 0), haiCham: m[2] !== undefined, tran: Boolean(m[6] || m[7]) });
    if (cacMoc.length === 6) break;
  }
  if (!cacMoc.length) return null;
  const [dau, ...khac] = cacMoc.map((_, i) => doMoc(t, cacMoc, i));
  const sangTu = CO_SANG.test(t) ? 1 : [...t.matchAll(/(?<!\p{L})sáng(?!\p{L})/gu)].some((m) => docBuoi(t, m.index, 'sáng')) || cacMoc[0].tran ? 5 : 24;
  return { ...dau, khac: khac.map((x) => x.gio), sangTu };
}

// Mọi giờ nêu trong chữ, tối đa 6 mốc đầu.
export const cacGio = (chu) => { const moc = docGio(chu); return moc ? [moc.gio, ...moc.khac] : []; };
