// Đọc ngày và giờ viết bằng tiếng Việt trong tiêu đề hoặc nội dung tin: "13/10", "ngày 13 tháng 10", "mai", "thứ 3 tuần sau",
// "18h15", "6 giờ chiều"... Chạy bằng code, không phụ thuộc AI, để việc có ngày giờ không bao giờ rơi vào "Chưa có hạn".

import { chuanHoa, congNgay, ngayCoThat, ngayVN } from './tien-ich.js';

const THU = { hai: 1, ba: 2, tư: 3, tu: 3, năm: 4, nam: 4, sáu: 5, sau: 5, bảy: 6, bay: 6, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 7: 6 };
const TEN_THU = 'hai|ba|tư|tu|năm|nam|sáu|sau|bảy|bay|[2-7]';
// "lần thứ hai", "bên thứ ba", "năm thứ 3" là số thứ tự, không phải thứ trong tuần.
const SO_THU_TU = 'lần|bên|đợt|kỳ|năm|vòng|phần|điểm|cái';

// Ngày trong đường dẫn (".../2018/8/3/anh.png") không phải ngày trong tin.
const boLienKet = (chu) => String(chu || '').replace(/https?:\/\/\S+/gi, ' ');
// "Mai" viết hoa giữa câu là tên người ("chị Mai", "gửi Mai"); đứng sau chữ chỉ ngày, buổi thì vẫn là ngày mai.
const boTenMai = (chu) => chu.replace(/(\p{L}+)([^\S\n]+)Mai(?!\p{L})/gu, (ca, truoc, cach) => (/^(?:ngày|sáng|trưa|chiều|tối|đêm)$/i.test(truoc) ? ca : `${truoc}${cach}_`));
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
  let m = t.match(/(?:^|[^\d])(\d{1,2})\s*\/\s*(\d{1,2})(?:\s*\/\s*(\d{2,4}))?(?![\d:])/)
    || t.match(/(?:ngay|han|truoc|den|vao|toi|het)\s+(\d{1,2})\s*[.\-]\s*(\d{1,2})(?:\s*[.\-]\s*(\d{2,4}))?(?![\d:])/)
    || t.match(/(?:^|[^\d])(\d{1,2})[.\-](\d{1,2})[.\-](\d{4})(?!\d)/);
  // "13-10" (ngày lớn hơn tháng) chỉ có thể là ngày; "2-3" tăng dần thường là khoảng số lượng nên bỏ qua.
  if (!m) {
    const g = t.match(/(?:^|[^\d.\-])(\d{1,2})\s*[.\-]\s*(\d{1,2})(?![\d:.\-])/);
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
  if (!khop.nam && kq < congNgay(homNay, -60)) { nam += 1; if (hopLe(nam, khop.thang, khop.ngay)) kq = dinhDang(nam, khop.thang, khop.ngay); }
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
  if (/ (?:(?:hôm|hom|sáng|sang|chiều|chieu|tối|toi|trưa|trua|đêm|dem|h) nay) /.test(t)) return homNay;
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

// Giờ hẹn "HH:MM": 18:15, 18h15, 18h, 6 giờ chiều, 6h30 tối, 14 giờ.
// Giờ 1-6 viết trống không ("a 5h30 nhé", "4h họp") là buổi chiều: hẹn 5 giờ sáng thì người ta ghi rõ "sáng".
// Ngày, thứ và dấu câu thành một chữ chặn trước khi đọc, để số của ngày không thành giờ ("Sáng thứ 3 họp khoa" không phải 3h) và giờ không dính sang ý
// bên cạnh ("8h thứ 2, chiều đi cơ sở mới" không phải 20h). Sau chữ h không được là chữ khác ("2 học viên"), trừ buổi và vài chữ hay viết liền ("9hmai").
const CHAN_GIO = /\d{1,2}\/\d{1,2}(?:\/\d{2,4})?(?![\dh])|thứ\s+[2-7]|[,;\n]/giu;
export function gioTuChu(chu) {
  const t = chuanHoa(String(chu).normalize('NFC').replace(CHAN_GIO, ' x ')).replace(/ gio /g, ' h ').replace(/(\d)\s*gio(?![a-z])/g, '$1h');
  let m = String(chu).match(/(?:^|[^\d])([01]?\d|2[0-3])\s*:\s*([0-5]\d)(?!\d)/);
  let g;
  let p;
  if (m) { g = Number(m[1]); p = Number(m[2]); } else {
    m = t.match(/(?:^|\s)([01]?\d|2[0-3])\s*h(?:(?![a-z])|(?=(?:sang|trua|chieu|toi|dem|mai|nay|nhe|nha|ruoi|thu|hop)(?![a-z])))(?:\s*([0-5]\d)(?!\d|\s*h(?![a-z])))?(?:\s*(sang|trua|chieu|toi|dem)(?![a-z]))?/);
    if (!m) return null;
    g = Number(m[1]); p = m[2] ? Number(m[2]) : 0;
    if (m[3] && g < 12 && (m[3] === 'chieu' || m[3] === 'toi' || m[3] === 'dem') && g !== 0) g += 12;
    if (m[3] === 'trua' && g < 11) g += 12;
    if (!m[3] && g >= 1 && g <= 6 && !/sáng/i.test(String(chu).normalize('NFC')) && !/\bsang (som|mai|nay)\b/.test(t)) g += 12;
  }
  return `${String(g).padStart(2, '0')}:${String(p).padStart(2, '0')}`;
}

// Trả { han_ngay, gio_hen } đọc được từ chữ (null nếu không thấy). mocGui: thời điểm gửi tin (để hiểu "mai", "thứ 3").
export function docNgayGio(chu, mocGui = new Date()) {
  const homNay = ngayVN(mocGui);
  const sach = boLienKet(chu);
  const t = ` ${chuanHoa(sach)} `;
  const tho = ` ${sach.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd')} `;
  const han = ngayTuyetDoi(tho, homNay) ?? ngayTuyetDoi(t, homNay) ?? ngayTuongDoi(tachTu(chu), homNay);
  return { han_ngay: han, gio_hen: gioTuChu(sach) };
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
// Chữ cho biết tin có nói tới thời gian. Danh sách rộng có chủ đích: chỉ dùng để giữ ngày AI đưa, không dùng để đọc ra ngày.
const CHU_ANH = 'deadline|asap|urgent|today|tonight|tomorrow|now|immediately|eod|week|month|(?:mon|tues|wednes|thurs|fri|satur|sun)day';
const CHU_THOI_GIAN = new RegExp(` (?:nay|hnay|mai|mốt|sáng|trưa|chiều|tối|đêm|khuya|hôm|ngày|tuần|tháng|giờ|phút|lát|gấp|khẩn|ngay|luôn|liền|sớm|kịp|(?<!(?:ngắn|dài|trung|giới|quyền|hữu) )hạn|trước|muộn|chậm|${CHU_ANH}) `);
const CHU_THOI_GIAN_KHONG_DAU = new RegExp(` (?:nay|hnay|mai|sang|trua|chieu|toi|dem|hom|ngay|tuan|thang|gio|phut|gap|khan|luon|som|kip|han|truoc|muon|${CHU_ANH}) `);
const coThoiGian = (chu) => { const t = tachTu(chu); return (coDau(t) ? CHU_THOI_GIAN : CHU_THOI_GIAN_KHONG_DAU).test(t); };

// Điền hạn và giờ còn thiếu của một việc từ tiêu đề và tin gốc, sửa ngày AI đoán sai. Ngày ghi rõ dạng dd/mm trong tiêu đề thắng ngày AI đoán.
// nguCanh: chữ của các tin khác trong cùng cuộc trò chuyện, chỉ để biết đã có ai nêu thời gian chưa.
export function boSungHan(viec, nguonChu = '', mocGui = new Date(), nguCanh = '') {
  const ra = { ...viec };
  const homNay = ngayVN(mocGui);
  // Hạn AI đưa lùi gần một năm so với ngày gửi: quên sang năm mới.
  if (ra.han_ngay && ra.han_ngay < congNgay(homNay, -300)) {
    const namSau = `${Number(ra.han_ngay.slice(0, 4)) + 1}${ra.han_ngay.slice(4)}`;
    if (ngayCoThat(namSau) && namSau >= homNay) ra.han_ngay = namSau;
  }
  const trongTieuDe = docNgayGio(viec.tieu_de || '', mocGui);
  const coDdMm = /\d{1,2}\s*[/.-]\s*\d{1,2}|\d{1,2}\s+thang\s+\d{1,2}/i.test(chuanHoa(viec.tieu_de || '').replace(/\s+/g, ' ')) || /\d{1,2}\s*[/.-]\s*\d{1,2}/.test(viec.tieu_de || '');
  if (coDdMm && trongTieuDe.han_ngay) ra.han_ngay = trongTieuDe.han_ngay;
  // Chỉ đọc tiêu đề và tin gốc ngắn (chat). Thư dài và ghi chú AI nhắc nhiều ngày khác nhau nên dễ đọc nhầm.
  for (const chu of [viec.tieu_de, String(nguonChu || '').length <= 300 ? nguonChu : '']) {
    if (!chu) continue;
    const d = docNgayGio(chu, mocGui);
    // AI đọc "5h30" thành 05:30 trong khi chữ gốc là buổi chiều: lấy 17:30 theo chữ gốc.
    if (ra.gio_hen && d.gio_hen && gioCong12(ra.gio_hen) === d.gio_hen) ra.gio_hen = d.gio_hen;
    if (ra.han_ngay && ra.gio_hen) continue;
    if (!ra.han_ngay && d.han_ngay) ra.han_ngay = d.han_ngay;
    if (!ra.gio_hen && d.gio_hen && !traiBuoi(d.gio_hen, ra.buoi)) ra.gio_hen = d.gio_hen;
  }
  if (ra.gio_hen && !ra.han_ngay) {
    ra.han_ngay = ngayChoGio(ra.gio_hen, mocGui, TRE_GIO);
  } else if (ra.han_ngay === homNay) {
    const tinNay = `${viec.tieu_de || ''}\n${nguonChu || ''}`;
    const caTin = `${tinNay}\n${nguCanh || ''}`;
    const neu = docNgayGio(caTin, mocGui);
    if (neu.han_ngay || / hnay /.test(tachTu(caTin))) return ra; // có người nêu ngày: tin ngày AI đọc ra
    if (ra.gio_hen) {
      // AI hay lấy ngày gửi làm ngày hẹn: "7h có mặt nhé" gửi lúc 21:00 là 7h sáng mai.
      ra.han_ngay = ngayChoGio(ra.gio_hen, mocGui, TRE_GIO);
    } else if (nguonChu && !neu.gio_hen && !coThoiGian(tinNay) && !/ gấp /.test(tachTu(caTin))) {
      // AI tự lấy ngày gửi làm hạn trong khi không ai nói tới thời gian: để trống, không bịa hạn.
      ra.han_ngay = null;
      if (ra.buoi) ra.buoi = null;
    }
  }
  return ra;
}
