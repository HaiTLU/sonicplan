// Lời nhờ giữa những người khác ("@Lan gửi bảng kê giúp chị"): AI đọc tin rồi đề nghị, ở đây máy kiểm lại bằng luật cố định trước khi ghi vào mục riêng
// "Của người khác" (người dùng chọn 27/12/2026). Nhầm việc của người dùng sang mục này là mất việc, nên mặc định là không ghi: chỉ ghi khi tên người khác đứng đúng
// chỗ người phải làm và không còn dấu hiệu nào của người dùng. Còn lại, có dấu hiệu là việc của người dùng thì hỏi, không có thì bỏ như trước khi có mục này.
// Tệp này chỉ đọc chữ, không đụng cơ sở dữ liệu.

import { chuMoi, noiDoiLich } from './ngay-viet.js';
import { laCuocHen } from './viec-qua-gio.js';

const gon = (s) => String(s || '').normalize('NFC');
const khongDau = (s) => gon(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

// Danh sách chữ. Tin có dấu thì phải đúng dấu ("cung cấp" không phải "cùng"), tin gõ không dấu thì so với bản không dấu.
const tap = (...ds) => {
  const chu = ds.join('|').split('|');
  return Object.assign(new Set(chu), { kd: new Set(chu.map(khongDau)) });
};
const la = (t, x) => Boolean(x) && (t.has(x.thuong) || (x.kd && t.kd.has(x.thuong)));
// Chữ thứ k, hay chữ đó cùng chữ liền sau, có trong danh sách ("rà", "kiểm tra").
const laCum = (t, ds, k) => la(t, ds[k]) || Boolean(ds[k] && ds[k + 1] && lien(ds[k + 1].noi) && la(t, { thuong: `${ds[k].thuong} ${ds[k + 1].thuong}`, kd: ds[k].kd }));

const XUNG_EM = 'em|e|cháu|con|tôi|tớ';
const CHU_XUNG_HO = 'anh|a|chị|c|em|e|thầy|cô|sếp|bác|chú|ông|bà|cậu|bạn|mr|mrs|ms|miss|gs|pgs|ts|ths|đc';
const CHU_CHAO = 'dear|hi|hello|chào|kính|thân|gửi|to';
const CHU_VIEC = 'gửi|cập nhật|xem|làm|sửa|soạn|kiểm tra|kiểm|check|báo|liên hệ|gọi|chuyển|up|đăng|in|chuẩn bị|hoàn thiện|hoàn thành|bổ sung|chỉnh|rà|tổng hợp|viết|đặt|mua|nộp|trình|xử lý|lo|phụ trách|theo dõi|nhắn|lấy|điền|tạo|gom'
  + '|đọc|review|xác nhận|phản hồi|trả lời|phối hợp|hỗ trợ|đối chiếu|dịch|tìm|tải|nhập|quét|scan|ký|duyệt|mời|hỏi|nhắc|bắt đầu|triển khai|tham gia|thống kê|lập|đề xuất|góp ý|xin|thu thập|đôn đốc|ghi|vẽ|thiết kế|cài|đổi|thêm|bỏ|xóa|tách|gộp|tính|chốt|chạy|test|mang|đưa|đón|dự|họp|nhận|giữ lại|chụp|quay|dán|treo|dọn|sắp xếp|rút|trả|thanh toán|đo|thử|update|confirm|send|photo|kiểm kê|xuất|mở|dựng|thuê|chia|khảo sát';
const CHU_DAN_VAO = 'nhờ|để|giao|phần|riêng|còn|vậy|thế|ok|oke|vâng|dạ|rồi|thì|thôi|dear|hi|hello|chào|mời|phiền';
const CHU_THOI = 'hôm|nay|mai|sáng|trưa|chiều|tối|ngày|thứ|tuần|tháng|này|sau|tới|cn|đầu|cuối|trong|trước|lúc|giờ|tí|lát|nữa';
const XUNG_HO = tap(CHU_XUNG_HO);
const CHAO = tap(CHU_CHAO);
const VIEC = tap(CHU_VIEC);
for (const c of ['bao', 'dang', 'dung']) VIEC.kd.delete(c); // gõ không dấu thì có khi là "bảo", "đang", "đừng": "@Lan dung gui bang ke"
const XUNG_NGUOI_GUI = tap(XUNG_EM);
const PHU = tap('sẽ|cũng|hãy|nhớ|giúp|hộ|giùm|cố gắng|tiếp tục|đi|lên|qua|sang|xuống|về|ra|cứ|nên|phải|tranh thủ|chủ động|chịu khó|trực tiếp|vui lòng|làm ơn'); // đứng giữa tên và động từ
const NOI = tap('và|với|cùng');
const DEM = tap('ạ|nhé|nha|nhá|nhe|nào|đi|luôn|ngay|à|nhỉ'); // "nhờ Lan với ạ": "với" chỉ là tiếng đệm
const HET_Y = tap('nhé|nha|nhá|nhe|ạ|nhỉ|còn|nhưng|thì'); // hết một ý, chữ sau mở ý khác
const OI = tap('ơi|ới|ui|oi'); // hết lời gọi: "Lan ơi kho đang thiếu sách, em gửi giúp chị"
const SANG_Y = tap('rồi|nên|xong'); // sang ý khác khi chữ sau chỉ người: "gửi bảng kê rồi anh Hà ký"
const HOC_HAM = tap('gs|pgs|ts|ths|dr|mr|mrs|ms');
const NHOM_DAU = tap('mọi|cả|các|mn|mng|tất|toàn|mấy|những|mỗi|ace|ae|ai');
// Chữ hay viết hoa vì đứng đầu câu, không phải một phần của tên: "Nhờ Hà", "@Hà Gửi em".
const DAU_CAU = tap(CHU_XUNG_HO, CHU_CHAO, CHU_VIEC.replace(/ [^|]*/g, '').replace(/\|(?:thu|thanh)(?=\|)/g, ''), CHU_DAN_VAO, CHU_THOI, 'gặp|chờ|đợi|hẹn|với|cho|của|về|và|cùng|do|là|nếu|khi|có|bên|vẫn|đã|đang|sẽ|cần|giúp|cảm|nhé|tôi|mình|bảng|không|chưa|theo');
DAU_CAU.kd.delete('dung'); // "Dung gui bang ke": thường là tên Dũng

const lien = (noi) => /^[ \u00a0]+$/.test(noi);
const duoiGoi = (noi) => /@\s?$/.test(noi);
const vietHoa = (c) => /^\p{Lu}/u.test(c);
const kieuTen = (c) => /^\p{Lu}\p{Ll}/u.test(c); // hoa rồi thường; "TTX", "XÁC" không phải kiểu này
const DIA_CHI = /(?:https?:\/\/|www\.)\S+|(?<![\w.+-])[\w.+-]{1,64}@[a-z\d-]+(?:\.[a-z\d-]+)+/g; // địa chỉ thư, đường dẫn: không phải lời gọi ai
const RANH_VE = /[,;:.!?…\n|()[\]{}"“”]|(?:^|\s)[-–—•*]+\s/;
const RANH_CAU = /\n|[.!?…;](?:\s|$)|\s\|\s/;

// Tách tin thành từng chữ. noi: khoảng nối với chữ liền trước; tu, den: vị trí trong tin; the: chữ đầu của thẻ gọi "@..." chứa chữ này (-1 khi không có);
// rieng: chữ của một tên riêng; ve, cau: chữ đầu của vế và của câu chứa chữ này. ds.chu: tin đã bỏ địa chỉ, giữ nguyên vị trí.
function tachChu(chu) {
  const s = gon(chu).replace(DIA_CHI, (x) => ';'.padEnd(x.length));
  const kd = khongDau(s) === s.toLowerCase();
  const ds = [];
  let het = 0;
  for (const m of s.matchAll(/[\p{L}\p{N}]+/gu)) {
    ds.push({ chu: m[0], thuong: m[0].toLowerCase(), noi: s.slice(het, m.index), tu: m.index, den: m.index + m[0].length, kd });
    het = m.index + m[0].length;
  }
  ds.forEach((x, k) => {
    const t = ds[k - 1], hoa = vietHoa(x.chu) && !la(DAU_CAU, x);
    const noiTen = t && (/^[-._]$/.test(x.noi) || (lien(x.noi) && (hoa || /^\d/.test(x.chu) || t.chiXung || /^[-._]$/.test(ds[k + 1]?.noi))));
    x.the = duoiGoi(x.noi) ? k : noiTen ? t.the : -1;
    x.chiXung = x.the === k && la(XUNG_HO, x); // "@anh khoi": tên tài khoản mở đầu bằng chữ xưng hô, phần sau có khi viết thường
    x.rieng = x.the >= 0 || (hoa && kieuTen(x.chu));
    const hocHam = la(HOC_HAM, t) && /^\.\s?$/.test(x.noi); // "TS. Hà" chưa hết câu
    const nguoi = x.rieng || la(XUNG_HO, x) || la(NHOM_DAU, x);
    x.ve = !t || (RANH_VE.test(x.noi) && !hocHam && (x.the < 0 || x.the === k)) || la(HET_Y, t) || la(OI, t) || (la(SANG_Y, t) && nguoi) ? k : t.ve;
    x.cau = !t || RANH_CAU.test(x.noi) ? k : t.cau;
  });
  return Object.assign(ds, { chu: s, kd });
}

// Họ hay gặp: để biết trong tên người dùng đâu là họ, kể cả khi viết tên trước họ sau. Không ai gọi nhau bằng họ.
const HO = tap('nguyễn|trần|lê|phạm|hoàng|huỳnh|phan|vũ|võ|đặng|bùi|đỗ|hồ|ngô|dương|lý|đinh|trương|đào|đoàn|lương|mai|trịnh|tạ|hà|lưu|cao|phùng|tô|tống|lâm|thái');
function tenCua(ten) {
  // Tên tài khoản có khi kèm chức danh: "Phạm Khôi (Kho)", "Phạm Khôi - Kho sách".
  const chuCua = (s) => gon(s).toLowerCase().match(/\p{L}+/gu) || [];
  const chu = chuCua(gon(ten).replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').split(/\s[-–|]\s/)[0]);
  if (!chu.length) return null;
  const kd = chu.every((c) => c === khongDau(c)); // tên tài khoản gõ không dấu: "Khôi" trong tin vẫn là "Khoi"
  const laHo = (c) => HO.has(c) || (kd && HO.kd.has(c));
  const [hoDau, hoCuoi] = [laHo(chu[0]), laHo(chu.at(-1))];
  // Tên gọi hằng ngày: chữ cuối. Họ viết sau ("Khôi Nguyễn", "Minh Khoi Pham") thì chữ đầu và chữ áp chót; hai đầu đều có thể là họ ("Hà Nguyễn") thì nhận cả hai.
  const goi = !hoCuoi ? [chu.at(-1)] : hoDau ? [chu.at(-1), chu[0]] : [chu[0], chu.at(-2)];
  const dem = chu.slice(hoDau ? 1 : 0, -1); // chữ đệm; có khi lẫn tên gọi, không lẫn họ
  // Chữ trong tin là chữ của tên: đúng dấu, hoặc gõ không dấu. "há", "hạ" không phải "Hà".
  const khop = (trongTin, c) => trongTin === c || trongTin === khongDau(c) || (kd && khongDau(trongTin) === c);
  // Tên tài khoản viết liền: "HaLM" là tên gọi kèm chữ đầu của họ và đệm, "minhha", "LeMinhHa" là các chữ của tên.
  const tat = goi.map((g) => khongDau(g) + chu.filter((c) => c !== g).map((c) => khongDau(c)[0]).join(''));
  const ghep = (s, con) => con.some((c, i) => s.startsWith(c) && (s === c || ghep(s.slice(c.length), con.filter((_, j) => j !== i))));
  const chuKd = chu.map(khongDau).slice(0, 5);
  return { chu, goi, dem, laHo, khop, taiKhoan: (s) => chu.length > 1 && (tat.includes(s) || (!chuKd.includes(s) && ghep(s, chuKd))) };
}

// Tên viết thường, không có chữ xưng hô, thì phải đứng ở chỗ của một tên: "@Lan nhắc hà gửi", "cho hà nhé". "Năm hà rầm", "hải quan" thì không.
const TRUOC_TEN = tap('với|và|cùng|cho|nhắc|nhờ|báo|bảo|nhắn|hỏi|gọi|gửi|để|rồi|thì|còn|giao|của|gặp|mời|đợi|chờ|trả|đưa');
const SAU_TEN = tap('nhé|nha|nhá|nhe|ạ|à|với|và|cùng|không|ko|chưa|này|đang|đã|rồi');
const ketTen = (ds, i) => !ds[i + 1] || RANH_VE.test(ds[i + 1].noi) || la(SAU_TEN, ds[i + 1]) || [PHU, VIEC, NHO_NGUOI].some((t) => laCum(t, ds, i + 1));
const THU = tap('thứ');

// Tin có gọi, có nhắc người dùng không. Rộng có chủ đích: nhầm thì chỉ thừa một câu hỏi. Vẫn bỏ tên người khác và tên đất có chung chữ ("Hà Yến", "Thu Hà", "Hà Nội").
function nhacToi(ds, toi) {
  const cua = (nhom, x) => nhom.some((c) => toi.khop(x.thuong, c));
  for (let i = 0; i < ds.length; i++) {
    const x = ds[i], truoc = ds[i - 1];
    if (toi.taiKhoan(/\p{Ll}\p{Lu}/u.test(x.chu) ? khongDau(x.chu) : x.thuong)) return true; // "HàLM" là tên viết liền, "hạn" thì không
    if (!cua(toi.chu, x)) continue;
    let j = i;
    while (ds[j + 1] && lien(ds[j + 1].noi) && cua(toi.chu, ds[j + 1])) j++;
    const sau = ds[j + 1], tenDaiHon = sau && lien(sau.noi) && kieuTen(sau.chu);
    if (j > i) { // từ hai chữ trong tên trở lên đứng liền nhau; "Lê Minh Tuấn" chung họ và đệm thì là người khác
      if (!tenDaiHon || ds.slice(i + (toi.laHo(x.thuong) ? 1 : 0), j + 1).some((y) => cua(toi.goi, y))) return true;
      i = j;
      continue;
    }
    const dungChu = vietHoa(x.chu) || toi.goi.includes(x.thuong); // "hai" viết thường, không dấu có khi là số hai, không phải Hải
    const xung = /^[\s.]*$/.test(x.noi) && (la(XUNG_HO, truoc) || (la(CHAO, truoc) && (dungChu || ketTen(ds, i))));
    // Chữ viết hoa liền sau là tên dài hơn của người khác, trừ câu mới mở đầu ngay sau thẻ gọi ("@Hà Gửi em"), thẻ gọi kèm chức danh ("@Thầy Hà Dự Án"), và nơi làm,
    // chức danh của người được gọi ("anh Hà Trung tâm"). "Hải Phòng" là tên đất khi không có chữ gọi đứng trước.
    const laNoiLam = (n) => laDonVi(ds.slice(j + 1, j + 1 + n).map((y) => y.chu), ds.kd, true);
    const noiLam = laNoiLam(2) && (xung || duoiGoi(x.noi) || !laNoiLam(1));
    if (tenDaiHon && !noiLam && !(duoiGoi(x.noi) && la(DAU_CAU, sau)) && !(xung && truoc.the >= 0)) continue;
    const laGoi = cua(toi.goi, x);
    if (duoiGoi(x.noi) || xung) {
      if (laGoi || cua(toi.dem, x)) return true;
      continue;
    }
    if (!laGoi) continue;
    if (la(OI, sau)) return true;
    // Viết hoa mà chữ liền trước là họ, đệm của người khác hay chữ "thứ" ("thứ Tư") thì không phải.
    if (vietHoa(x.chu) ? !(truoc && lien(x.noi) && (la(THU, truoc) || (vietHoa(truoc.chu) && !la(DAU_CAU, truoc)))) : (dungChu || x.kd) && (x.ve === i || la(TRUOC_TEN, truoc) || (x.ve === i - 1 && la(GOI_TRONG, truoc))) && ketTen(ds, i)) return true;
  }
  return false;
}

// Tên người làm AI trả về, bỏ "@" và chữ gọi người đứng trước.
function chuTenNguoiLam(ten) {
  const chu = gon(ten).match(/[\p{L}\p{N}]+/gu) || [];
  while (chu.length && XUNG_HO.has(chu[0].toLowerCase())) chu.shift();
  return chu;
}

// "chị Lan", "@Thu Lan Tran" và "Lan" là một người; "Nguyễn Lan" và "Nguyễn Dũng" thì không.
export function cungNguoiLam(a, b) {
  const [x, y] = [a, b].map((ten) => chuTenNguoiLam(ten).map(khongDau)).sort((p, q) => p.length - q.length);
  return x.length > 0 && x.every((c) => y.includes(c));
}
const nguoiGui = (t) => String(t?.nguoi_gui || '').split('<')[0];

// Đơn vị, đội, chức danh: không biết đích danh ai nên không tự xếp, mà có khi người dùng ở trong đó hay chính là người giữ chức đó. Tin có dấu thì so đúng dấu:
// "Nhung", "Phong" là tên người, không phải "những", "phòng". kd: tin gõ không dấu. duocGoi: có "@", "ơi", chữ xưng hô, hay có người tên đó trong cuộc trò chuyện.
const DON_VI = 'ai|bên|trung tâm|phòng|ban|khoa|viện|bộ|tổ|nhóm|đội|team|group|công ty|dự án|đào tạo|trưởng (?:phòng|khoa|nhóm|ban|bộ|đơn vị|dự án)|trường đại|nhà (?:trường|mình)|hội đồng|văn phòng|kế toán|nhân (?:sự|viên)|hành chính|thư (?:ký|kí|viện)|giám đốc|hiệu (?:trưởng|phó)|phó|chủ (?:tịch|nhiệm)|giảng viên|sinh viên|cán bộ|chuyên viên|đối tác|khách|đơn vị|bộ phận|quản (?:lý|lí|trị)|phụ trách|lãnh đạo|cả|mọi|tất cả|các|những|toàn|all|everyone|mn|mng|admin|support|it|hr';
const [LA_DON_VI, LA_DON_VI_KD] = [DON_VI, khongDau(DON_VI)].map((ds) => new RegExp(`^(?:${ds})(?: |$)`));
const CUNG_LA_TEN = tap('khoa|toàn|viên|phong|nhung'); // được gọi, đứng một mình hay kèm họ thì là người: "@Khoa", "anh Khoa Trần"; "@Khoa Sử" thì không
function laDonVi(ten, kd, duocGoi) {
  const chu = ten.map((c) => ({ thuong: c.toLowerCase(), kd })), ca = chu.map((x) => x.thuong).join(' ');
  if (duocGoi && la(CUNG_LA_TEN, chu[0]) && (ten.length === 1 || la(HO, chu[1]))) return false;
  return (kd ? LA_DON_VI_KD.test(khongDau(ca)) : LA_DON_VI.test(ca)) || ten.slice(0, duocGoi ? 1 : ten.length).some((c) => /^\p{Lu}{2,}$/u.test(c)); // tên viết tắt: "TTX", "PM"; "@Lan TTX" là người
}

// Vị trí của tên trong một đoạn chữ đã tách. Tên tài khoản có khi có dấu nối ở giữa ("Dũng A-b-c").
const laTenO = (ds, i, ten) => ten.every((c, k) => ds[i + k] && (ds[i + k].thuong === c.toLowerCase() || ds[i + k].thuong === khongDau(c)) && (k === 0 || lien(ds[i + k].noi) || /^[-._]$/.test(ds[i + k].noi)));

// Cụm người quanh tên ở ds[i..i+n): các tên nối nhau bằng "và, với, cùng", dấu phẩy, "+", "/" hay thẻ gọi liền nhau.
// chung: có người không nêu tên ("anh và Lan", "Lan với mọi người"), người đó có thể là người dùng. lienTen: các chữ viết liền với tên ("Lan Hà Dũng").
// ngo: liền trước tên là chữ viết hoa ở đầu câu ("Giục Lan làm", "Thu Lan làm"), không rõ có phải một phần của tên.
const VIEC_VOI = tap('trao đổi|liên hệ|làm việc|phối hợp|kết hợp|họp|nói|nói chuyện|thống nhất|thảo luận|bàn|xác nhận|hỏi|check|đối chiếu|gặp|hẹn|chia sẻ|kết nối');
const CUNG = tap('cùng');
const truocVoi = (ds, r) => la(VIEC_VOI, ds[r]) || (lien(ds[r]?.noi) && laCum(VIEC_VOI, ds, r - 1));
const canh = (noi) => /^[ \u00a0]*@?[ \u00a0]?$/.test(noi);
const noiTrongTen = (noi) => /^(?:[ \u00a0]+|[-._])$/.test(noi);
function cumNguoi(ds, i, n) {
  let dau = i, cuoi = i + n - 1, chung = false;
  const moTrai = () => {
    while (ds[dau - 1]?.rieng && noiTrongTen(ds[dau].noi)) dau--;
    while (la(XUNG_HO, ds[dau - 1]) && canh(ds[dau].noi)) dau--;
  };
  const moPhai = () => { while (ds[cuoi + 1]?.rieng && noiTrongTen(ds[cuoi + 1].noi)) cuoi++; };
  moTrai();
  moPhai();
  const lienTen = [dau, cuoi];
  for (;;) {
    let k = cuoi + 1;
    const noi = ds[k]?.noi, chu = la(NOI, ds[k]) && lien(noi);
    if (chu) {
      k += la(NOI, ds[k + 1]) ? 2 : 1; // "cùng với"
      if (!ds[k] || RANH_VE.test(ds[k].noi) || la(DEM, ds[k])) break;
    } else if (!/^[^\S\n]*[,+&/][^\S\n]*@?\s?$/.test(noi) && (ds[k]?.the !== k || ds[cuoi].the < 0)) break; // "Dear Lan," rồi xuống dòng thì tên ở dòng sau không cùng cụm
    while (la(XUNG_HO, ds[k]) && ds[k + 1] && canh(ds[k + 1].noi)) k++;
    if (!ds[k]?.rieng) {
      chung ||= chu || /[+&/]/.test(noi);
      break;
    }
    cuoi = k;
    moPhai();
  }
  while (dau > 0) {
    const { noi } = ds[dau];
    let r = dau - 1, chu = /^\s*[+&/]\s*@?\s?$/.test(noi);
    if (la(NOI, ds[r]) && canh(noi)) {
      if (la(NOI, ds[r - 1])) r--;
      if (ds[r].ve === r || truocVoi(ds, r - 1)) break; // "trao đổi với Lan": Lan là người nhận, không cùng cụm với ai
      chu = true;
      r--;
    } else if (/^\s*,\s*@?\s?$/.test(noi)) {
      if (ds.slice(ds[r].ve, dau).every((x) => la(XUNG_HO, x))) chung = true; // "anh, Lan gửi bảng kê nhé"
      if (/\n/.test(noi)) break;
    } else if (!chu) break;
    if (la(XUNG_HO, ds[r]) && vietHoa(ds[r].chu) && lien(ds[r].noi)) r--; // "Nhã Anh và Lan": "Anh" là chữ cuối của tên
    if (!ds[r].rieng) {
      chung ||= chu;
      break;
    }
    dau = r;
    moTrai();
  }
  const ngo = dau < i && ds[dau].cau === dau && ds[dau].rieng && ds[dau].the < 0 && ds[dau + 1].rieng && noiTrongTen(ds[dau + 1].noi);
  return { dau, cuoi, chung, lienTen, ngo };
}

// Tên đứng ở chỗ nào. 2: được gọi đích danh ("Lan ơi", "Dear Lan,", "@Lan" đứng riêng một vế hay ngay trước động từ); 1: chỉ viết tên, đứng ngay trước động từ
// ("Lan gửi bảng kê") hay mở dòng phân việc ("Lan: gửi bảng kê"); 0: là người nhận, người được nhắc tới, hay chưa rõ ai phải làm.
const TRUOC_NGUOI_NHAN = tap('cho|tới|đến|với|cùng|và|của|gửi|từ|về|gặp|đưa|chuyển|trả|chờ|đợi|ơn|thanks|thank|tks|cc|theo|qua|xin|nếu|khi|vì|do|thấy|mà|bản|tệp|file|hẹn|báo|nhắc|nhắn|bảo|dặn|hỏi|gọi|nói|là|có|đã|chưa');
const DAN_VAO = tap(CHU_DAN_VAO, CHU_THOI);
const THOI = tap(CHU_THOI);
const GOI_TRONG = tap('ok|oke|okie|okay|vâng|dạ|ừ|ừm|được|thôi|thế|vậy|đúng|rồi|ơi|à|ạ|này|ê|nhé|hi|hello|chào|dear|alo|kính|gửi|thân');
// Người đứng sau các chữ này mới là người làm: "Lan nhắn anh gửi bảng kê", "@Lan cần chị gửi lại".
const NHO_NGUOI = tap('nhờ|nhắn|báo|nhắc|bảo|nói|kêu|hỏi|gọi|mời|xin|hẹn|cần|muốn|chờ|đợi|để|giao|cử|thấy|tưởng|nghĩ|nghe|biết|đề nghị|yêu cầu|phân công|đề xuất|chỉ định');
const laGoiTrong = (ds, a, b) => ds.slice(a, b).every((x) => la(GOI_TRONG, x) || la(XUNG_HO, x)) && ds.slice(a, b).some((x) => la(XUNG_HO, x)); // "chị ơi", "ok em": gọi ai đó mà không nêu tên
const hetVe = (ds, k) => { while (k < ds.length && ds[k].ve !== k) k++; return k; };
const laDem = (ds, k) => la(DEM, ds[k]) || (la(NOI, ds[k]) && (la(DEM, ds[k + 1]) || hetVe(ds, k + 1) === k + 1)); // "nhờ Lan với", "nhờ Lan với ạ"
const hetGoi = (ds, k) => { while (lien(ds[k]?.noi) && (la(OI, ds[k]) || la(XUNG_HO, ds[k]) || laDem(ds, k))) k++; return k; }; // chữ đầu tiên sau lời gọi: "Lan ạ", "Lan em ơi"
const coOi = (ds, k) => ds.slice(k, hetGoi(ds, k)).some((x) => la(OI, x));
// Số chữ chỉ giờ kể từ k: "5h", "T5", "mai" là 1; "thứ Hai", "chủ nhật" là 2; không phải thì 0. "Mai" viết hoa có khi là tên người.
const HAI_CHU = tap('chủ');
const soChuGio = (ds, k) => (la(THU, ds[k]) || (la(HAI_CHU, ds[k]) && ds[k + 1]?.thuong.startsWith('nh')) ? 2 : /^(?:\d|t[2-7]$|cn$)/i.test(ds[k]?.chu) || (la(THOI, ds[k]) && !vietHoa(ds[k].chu)) ? 1 : 0);
// Chuyện đã qua, chữ thứ k là chữ cuối: "hôm qua", "tuần trước", "lúc nãy". "sáng trước 9h" thì chưa.
const BUOI = tap('hôm|sáng|trưa|chiều|tối|đêm|tuần|tháng|năm');
const QUA = tap('qua|kia|nọ');
const TRUOC = tap('trước');
const daQua = (ds, k) => ds[k].thuong === 'nãy' || (la(BUOI, ds[k - 1]) && (la(QUA, ds[k]) || (la(TRUOC, ds[k]) && !soChuGio(ds, k + 1))));
const coDaQua = (ds, a, b) => ds.slice(a, b).some((_, j) => daQua(ds, a + j));
// Chữ đầu tiên từ k trở đi, còn trong vế, mà không phải chữ xưng hô, chữ đệm hay chữ chỉ giờ sắp tới: "Lan chiều nay em sẽ cố gắng gửi" ra "gửi". -1 khi hết vế.
function boDem(ds, k) {
  for (const het = k + 12; k < het && ds[k] && !RANH_VE.test(ds[k].noi);) {
    const gio = soChuGio(ds, k);
    if (gio) {
      if (ds[k + 1] && daQua(ds, k + 1)) return k;
      k += gio;
    } else if (la(XUNG_HO, ds[k]) || la(PHU, ds[k])) k++;
    else if (laCum(PHU, ds, k)) k += 2;
    else return k;
  }
  return -1;
}
const viecSau = (ds, k) => laCum(VIEC, ds, boDem(ds, k));
// Vế bắt đầu từ k kết bằng "rồi" ("gửi bảng kê rồi ạ", "gửi bảng kê rồi anh"): báo đã làm. "gửi bảng kê rồi anh Dũng in" thì "rồi" chỉ nối sang việc sau.
const LOI_NOI = tap('xin|hỏi|nhắc|mời|nhận|báo|đề xuất|góp ý|xác nhận|confirm|phản hồi|trả lời|dự|họp|tham gia'); // "Lan hỏi bảng kê đâu", "Lan nhận bảng kê": thường là lời kể
const NHO_VA = tap('nhé|nha|nhá|nhe|giúp|hộ|giùm'); // có chữ này thì là lời nhờ: "Lan hỏi lại bên kho nhé"
const ROI = tap('rồi');
function daXong(ds, k) {
  const het = hetVe(ds, k);
  let c = het - 1;
  while (la(DEM, ds[c])) c--;
  return la(ROI, ds[c]) && (c < het - 1 || RANH_VE.test(ds[het]?.noi) || ds.slice(het, hetVe(ds, het + 1)).every((x) => la(XUNG_HO, x) || la(DEM, x)));
}
// Từ chữ a đến trước chữ b có người không nêu tên sắp làm gì không: "anh duyệt giúp em". Không tính chuyện đã xong ("chị duyệt rồi"), cả nhóm ("các thầy cô", xét riêng),
// "bản anh sửa", lời cảm ơn, và người đang nhờ (nguoiNho: "giúp chị"). Việc gì không có trong danh sách động từ thì nhận qua chữ nhờ vả: "anh cho ý kiến nhé".
// dauVe: chỉ tính người đứng đầu vế.
const NGUOI_AN = tap(CHU_XUNG_HO, 'mình');
const CHUC_DANH = tap('trưởng|phó|giám đốc|hiệu trưởng|lãnh đạo|chủ nhiệm|chủ tịch');
const GIUP = tap('giúp|hộ|giùm');
const BAN = tap('bản|mẫu');
const CAM_ON = tap('cảm|cám|thanks|thank|tks');
function nguoiAn(ds, a, b, nguoiNho, dauVe) {
  for (let k = a; k < b; k++) {
    const x = ds[k], t = ds[k - 1];
    if (laCum(CHUC_DANH, ds, k) && !daXong(ds, k + 1) && ds.slice(k, Math.min(k + 12, hetVe(ds, k + 1))).some((_, j) => laCum(VIEC, ds, k + j))) return true; // "trưởng phòng duyệt giúp em"
    if (!la(NGUOI_AN, x) || nguoiNho.has(x.thuong) || la(BAN, t) || (la(XUNG_HO, x) && (la(XUNG_HO, t) || la(NHOM_DAU, t))) || la(DEM, ds[k + 1])) continue;
    const oDau = k - x.ve < 12 && ds.slice(x.ve, k).every((y) => la(DAN_VAO, y));
    if (dauVe && (!oDau || la(XUNG_NGUOI_GUI, x))) continue;
    if (!viecSau(ds, k + 1) && !(oDau && !ds[k + 1]?.rieng && !la(CAM_ON, ds[k + 1]) && ds.slice(k + 1, hetVe(ds, k + 1)).some((y) => la(NHO_VA, y)))) continue;
    if (!daXong(ds, k + 1)) return true;
  }
  return false;
}
// Vế trước đang nhờ mà không nêu tên ai: "Xem giúp em hợp đồng, Lan gửi bảng kê".
const nhoKhongTen = (ds, a, b) => ds.slice(a, b).some((x, j) => {
  const truoc = la(NHO_VA, x) ? ds.slice(Math.max(x.ve, a + j - 30), a + j) : [];
  return truoc.some((_, i) => laCum(VIEC, truoc, i)) && !truoc.some((y) => y.rieng);
});
function nhoNguoi(ds, k) {
  for (const het = boDem(ds, k); k <= het; k++) if (laCum(NHO_NGUOI, ds, k) && [k + 1, k + 2].some((j) => la(XUNG_HO, ds[j]) && !la(NHOM_DAU, ds[j - 1]) && viecSau(ds, j))) return true;
  return false;
}
function choDung(ds, { dau, cuoi, ngo }, { chuTen, laGop, dauThu }) {
  const { ve, cau } = ds[dau], trai = ds.slice(Math.max(ve, dau - 30), dau), het = hetVe(ds, cuoi + 1);
  // Lời chào ở đầu thư, đầu tin, chỉ có tên: "Kính gửi: chị Lan,".
  if (dauThu > 0 && dau <= dauThu && het === cuoi + 1) return 2;
  if (ve > 0 && ds[ve - 1].cau === cau && laGoiTrong(ds, ds[ve - 1].ve, ve)) return 0;
  if (ngo || la(TRUOC_NGUOI_NHAN, trai.at(-1)) || nhoNguoi(ds, cuoi + 1)) return 0;
  if (!trai.every((x, k) => la(DAN_VAO, x) || la(XUNG_HO, x) || /^\d/.test(x.chu) || (chuTen.has(x.thuong) && !laCum(VIEC, trai, k)))) return 0;
  if (trai.some((x) => la(XUNG_HO, x) && !la(XUNG_NGUOI_GUI, x)) || coDaQua(ds, dau - trai.length, dau)) return 0; // "Anh giao Lan gửi bảng kê nhé": người được nhờ là "anh"
  const viec = viecSau(ds, cuoi + 1);
  if (viec && daXong(ds, cuoi + 1)) return 0;
  const the = ds.slice(dau, cuoi + 1).some((x) => x.the >= 0);
  if ((coOi(ds, cuoi + 1) || (the && (viec || hetGoi(ds, cuoi + 1) >= het))) && !trai.some((x) => la(XUNG_HO, x))) return 2;
  const phanViec = !laGop && /^\s*:/.test(ds[cuoi + 1]?.noi) && (dau === 0 || /\n/.test(ds[dau].noi));
  if (!viec && !phanViec) return 0;
  if (laGoiTrong(ds, 0, hetVe(ds, 1)) || /["“]/.test(ds[ve].noi) || coDaQua(ds, ve, het)) return 0;
  return viec && laCum(LOI_NOI, ds, boDem(ds, cuoi + 1)) && !ds.slice(cuoi + 1, het).some((x) => la(NHO_VA, x)) ? 0 : 1;
}

// Gọi chung cả nhóm: người dùng cũng nằm trong đó. Cả nhóm chỉ là người nhận hay đối tượng của việc người khác làm ("Lan nhắc cả nhà", "gửi cho mọi người") thì không.
const CA_NHOM = '(?:tất cả |toàn bộ )?(?:mọi (?:người|ng)|mng|mn|cả (?:nhà|nhóm|tổ|team|lớp|phòng|ban|đội|hội|khoa|viện|trung tâm|trường(?! hợp)|bộ phận|đơn vị|công ty)|(?:các|quý|mấy|những|từng|mỗi) (?:anh|chị|bạn|em|thầy|cô|bác|sếp|đồng chí|người|thành viên|đơn vị|phòng|khoa|ban|bộ phận)'
  + '|thầy cô|thầy và cô|anh chị em|anh chị|anh em|chị em|ace|ae|a/c|toàn (?:thể|đội|trường|khoa|phòng|nhóm|tổ|trung tâm)|chúng (?:ta|mình)|everyone|all|ai)';
const BEN_MINH = '(?:bên|phòng|team|nhóm|tổ|khoa|ban|bọn|tụi|đội|trung tâm|chỗ) mình';
const [NHOM, NHOM_KD] = [[CA_NHOM, BEN_MINH], [khongDau(CA_NHOM), khongDau(BEN_MINH)]].map(([a, b]) => new RegExp(`(?<![\\p{L}\\p{N}])(?:(${a})|${b})(?![\\p{L}\\p{N}])`, 'giu'));
const CHAO_DON_VI = /^[^\S\n]*(?:kính gửi|kính chào|thân gửi|dear|gửi|hi|hello|chào)(?:\s*:)?\s+(?:@?all|team|quý|các|toàn|ban|phòng|khoa|viện|trung tâm|trường|tổ|nhóm|bộ phận|đơn vị|anh chị|thầy cô|cả nhà|mọi người)(?!\p{L})/imu;
const TRUOC_CA_NHOM = tap(CHU_CHAO, 'nhờ|nhắc|báo|nhắn|mời|phiền|để|giao|và|với|cùng|còn|thì|rồi|dạ|vâng|ok|hỏi|gọi|yêu|nghị|cầu');
const CHI_NHAN = tap('cho|tới|đến|của|từ');
const NHO_CA_NHOM = tap('nhờ|nhắc|mời|phiền|nghị|cầu'); // người gửi nhờ cả nhóm: "em nhắc cả nhà nộp báo cáo ạ"
function goiCaNhom(ds) {
  if (CHAO_DON_VI.test(ds.chu)) return true;
  const nhom = new Map([...ds.chu.matchAll(ds.kd ? NHOM_KD : NHOM)].map((m) => [m.index, m]));
  let chuThe = null, coViec = false; // trong vế đang đọc: người làm ('gui' là chính người gửi), đã có việc của người đó chưa
  for (let k = 0; k < ds.length; k++) {
    const x = ds[k], t = ds[k - 1], m = nhom.get(x.tu);
    if (x.ve === k) [chuThe, coViec] = [la(OI, t) ? chuThe : null, false]; // "Lan ơi in nhãn giúp em với mấy bạn": người làm vẫn là Lan
    if (m) {
      if (x.the === k) return true; // "@All"
      let sau = k;
      while (ds[sau]?.tu < m.index + m[0].length) sau++;
      if (coViec) {
        if (la(CUNG, t) || (la(NOI, t) && truocVoi(ds, k - 2)) || (chuThe === 'gui' && la(NHO_CA_NHOM, t))) return true;
      } else if (m[1] || !chuThe || x.ve === k || la(TRUOC_CA_NHOM, t)) { // "@Lan bên mình": Lan ở bên mình; "@Lan để bên mình gửi": cả bên mình gửi
        if (x.ve === k) return true;
        if (/^ai$/i.test(m[0])) {
          if (la(NOI, t)) return true;
        } else if (!la(CHI_NHAN, t) && (la(TRUOC_CA_NHOM, t) || la(OI, ds[sau]) || la(DEM, ds[sau]) || viecSau(ds, sau))) return true;
      }
      k = sau - 1;
      continue;
    }
    if (chuThe && laCum(VIEC, ds, k)) coViec = true;
    if (!chuThe && (x.rieng || la(XUNG_NGUOI_GUI, x))) chuThe = x.rieng ? 'ten' : 'gui';
  }
  return false;
}

// Người gửi tự nhận làm: "để em gửi lại bảng kê ạ", "sáng mai em sẽ lên kho". Lời giao việc cũng mở đầu bằng "em" ("Em làm bảng kê nhé"), nên chỉ chắc khi câu
// kết bằng "ạ" (chac), hay có "để em", "em sẽ" mà không kết bằng "nhé". Câu còn nhờ ai đó, câu hỏi, câu báo đã làm thì không phải. sau: phần sau lời nhận.
const NGUOI_KIA = 'anh|a|chị|c|cô|thầy|bác|chú|ông|bà|sếp|bạn|mình|mọi người|cả nhà';
const TU_NHAN = new RegExp(`(?<![\\p{L}/])((?:(?:chờ|đợi)\\s+)?để\\s+)?(?:(?:bên|phía|bọn|tụi)\\s+)?(?:${XUNG_EM})(?:/(?:${XUNG_EM}))?\\s+(?:(sẽ)\\s+(?=\\p{L})|(?:(?:xin phép|xin|tranh thủ|nhận|cố gắng|cũng|đang)\\s+){0,2}(${CHU_VIEC})(?!\\p{L}))`, 'giu');
const CUNG_NHAN = new RegExp(`(?<!\\p{L})(?:(?:và|với|cùng)\\s+(?:${XUNG_EM})|(?:${XUNG_EM})\\s+(?:và|với|cùng)\\s+\\p{L}+(?:\\s+\\p{L}+)?)\\s+(?:sẽ|${CHU_VIEC})(?!\\p{L})`, 'iu');
const DA_CO_VIEC = new RegExp(`(?<!\\p{L})(?:cho|giúp|hộ|nhờ|của|chờ|đợi|bảo|${CHU_VIEC})(?!\\p{L})(?!.*\\s(?:xong|rồi)\\s+$)`, 'iu'); // trước lời nhận, trong cùng vế: "gửi bảng kê để em xem ạ" là lời nhờ
const CON_NHO = new RegExp(`\\?|(?<!\\p{L})(?:giúp|hộ|nhờ|chưa|(?:được|đc) (?:không|ko|k)|(?:${NGUOI_KIA})\\s+(?:${CHU_VIEC}|cho|quyết|nhớ))(?!\\p{L})`, 'iu');
const DA_LAM = /(?<!\p{L})(?:rồi|xong)(?:\s+(?:ạ|nhé|nha))*[^\p{L}]*$/iu;
function tuNhanLam(cau, conLai) {
  if (CUNG_NHAN.test(cau)) return { chung: true };
  if (DA_LAM.test(cau) || CON_NHO.test(conLai)) return null;
  const chac = /ạ[^\p{L}]*(?::[dp])?$/iu.test(cau), giaoViec = /(?<!\p{L})(?:nhé|nha|nhá|nhe|đi)[^\p{L}]*$/iu.test(cau);
  let lan = 0;
  for (const m of cau.matchAll(TU_NHAN)) {
    if (++lan > 5) break;
    if (!m[1] && !m[2] && LOI_NOI.has(m[3].toLowerCase())) continue; // "em xin chữ ký anh ạ", "em nhắc lại ạ": xin, nhắc người khác, trừ khi nói "để em", "em sẽ"
    const truoc = cau.slice(0, m.index), sau = cau.slice(m.index + m[0].length), veTruoc = truoc.slice(-120).split(RANH_VE).at(-1);
    const ve = tachChu(`${veTruoc}${m[0]}${sau.split(RANH_VE)[0]}`);
    if (coDaQua(ve, 0, ve.length) || DA_CO_VIEC.test(veTruoc) || /^\s+xong(?!\p{L})/iu.test(sau) || CON_NHO.test(truoc) || CON_NHO.test(sau)) continue;
    if (chac || ((m[1] || m[2]) && !giaoViec)) return { chac, sau: cau.slice(m.index) };
  }
  return null;
}

// Tin tệp gộp nhiều lời: "Gửi tệp: ke.xlsx\nBình: ok | Tôi: Lan gửi bảng kê nhé".
const LA_TIN_GOP = /^Gửi tệp:|\s\|\s/;
// Câu căn cứ có nguyên văn trong tin nào: tin AI chỉ ra trước, rồi các tin khác trong lô; tin tệp chỉ chép lại lời cũ nên xét sau cùng. Không phân biệt hoa thường,
// dấu ngoặc bao ngoài và khoảng trắng.
const motDong = (s) => gon(s).replace(/\s+/g, ' ').trim().toLowerCase();
const BAO_NGOAI = /^["'“”‘’.…\s]+|["'“”‘’.…\s]+$/g;
function tinCoCau(cau, tin, tinSo) {
  const c = motDong(cau).replace(BAO_NGOAI, '');
  if (!c) return null;
  const co = (t) => t && [t.noi_dung, t.tieu_de].some((x) => motDong(x).includes(c));
  const ds = [tin[tinSo - 1], ...tin].filter(co);
  return ds.find((t) => !LA_TIN_GOP.test(t.noi_dung)) || ds[0];
}

// Các chữ của câu căn cứ trong tin: chữ đầu, chữ cuối, và chữ của trọn câu có căn cứ. null khi câu chỉ nằm ở tiêu đề hay phần thư cũ.
const thoatMau = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function vungCanCu(ds, chu, canCu) {
  const m = new RegExp(motDong(canCu).replace(BAO_NGOAI, '').split(' ').map(thoatMau).join('\\s+'), 'iu').exec(gon(chu));
  const dau = m ? ds.findIndex((x) => x.den > m.index) : -1;
  if (dau < 0) return null;
  let cuoi = dau;
  while (ds[cuoi + 1]?.tu < m.index + m[0].length) cuoi++;
  let het = cuoi + 1;
  while (het < ds.length && ds[het].cau !== het) het++;
  return { dau, cuoi, tu: ds[dau].cau, den: het, chu: ds.chu.slice(ds[ds[dau].cau].tu, ds[het]?.tu), con: `${ds.chu.slice(0, ds[ds[dau].cau].tu)}\n${ds[het] ? ds.chu.slice(ds[het].tu) : ''}` };
}

// Người dùng nhận làm: "để anh gửi cho".
const DE = tap('để');
const XUNG_TOI = tap(CHU_XUNG_HO, 'tôi|mình|tớ');
const nhanLam = (ds) => ds.some((x, k) => la(DE, x) && la(XUNG_TOI, ds[k + 1]));

// Lời của chính người dùng trong tin gộp thì không tự xếp.
const CO_LOI_TOI = /(?:^|\n|\s\|\s)[^\S\n]*Tôi\s*:/;
const doToiNoi = (chu, cau) => gon(chu).split(/\s\|\s|\n/).some((doan) => /^\s*Tôi\s*:/.test(doan) && motDong(doan).includes(motDong(cau).slice(0, 80)));

// Một mục AI xếp cho người khác. tin: cả lô tin của một cuộc trò chuyện; truoc: các tin trước đó, cũ trước; tenToi: tên người dùng; tinCoViec: các tin mà AI đã
// tách việc của người dùng. Trả { cua, tin }: 'khac' ghi vào mục riêng, 'toi' là việc của người dùng, 'hoi' phải hỏi, 'bo' bỏ. tin: tin có câu căn cứ (có thể không rõ).
export function xetNguoiKhac({ tieu_de: tieuDe, nguoi_lam: nguoiLam, can_cu: canCu, tin_so: tinSo }, { tin, truoc = [], tenToi, tinCoViec = new Set() }) {
  const goc = tinCoCau(canCu, tin, tinSo);
  const cua = (kq) => ({ cua: kq, tin: goc || tin[tinSo - 1] || (tin.length === 1 ? tin[0] : null) });
  const { nguon, nhom } = tin[0] || {}; // các tin trong lô cùng một cuộc trò chuyện
  if (['telegram', 'api', 'mcp'].includes(nguon)) return cua('toi'); // người dùng tự nhắn cho trợ lý
  const toi = tenCua(tenToi);
  const ten = chuTenNguoiLam(nguoiLam);
  if (!toi) return cua('hoi');
  if (['tôi', 'người dùng'].includes(motDong(nguoiLam))) return cua('toi');

  const chu = goc ? chuMoi(goc) : '', ds = tachChu(chu), vung = vungCanCu(ds, chu, canCu);
  const loiToi = goc && (goc.nguoi_gui === 'Tôi' || doToiNoi(goc.noi_dung, canCu));
  const toiVuaNoi = () => [...tin, truoc.at(-1)].some((t) => t?.nguoi_gui === 'Tôi') || CO_LOI_TOI.test(chu);
  const laHen = () => laCuocHen(tieuDe) || noiDoiLich([tieuDe, vung.chu]);

  // Người gửi tự nhận: xét trước khi so tên, vì đồng nghiệp có thể trùng tên với người dùng. Nhắn riêng, thư: lời hứa của người kia thì bỏ như trước nay.
  const nhan = vung && !loiToi && cungNguoiLam(ten.join(' '), nguoiGui(goc)) ? tuNhanLam(vung.chu, vung.con) : null;
  if (nhan) {
    if (nhan.chung || laHen() || nhacToi(tachChu(nhan.sau), toi)) return cua('hoi');
    return cua(nhom ? (nhan.chac || !toiVuaNoi() ? 'khac' : 'hoi') : nhan.chac ? 'bo' : 'hoi');
  }
  // Mọi chữ đều có trong tên người dùng: có tên gọi thì là họ, chỉ có họ hay đệm ("Minh") thì có thể là người khác.
  const trongTen = (ds2) => (c) => ds2.some((x) => toi.khop(c.toLowerCase(), x));
  if (ten.length && ten.every(trongTen(toi.chu))) return cua(ten.some(trongTen(toi.goi)) ? 'toi' : 'hoi');
  if (nguon === 'hop') return cua('bo'); // phân công trong biên bản họp: bỏ như trước nay
  if (loiToi || !ten.length) return cua('hoi'); // người dùng nhờ người khác thì còn cần theo kết quả

  // Dấu hiệu việc có thể là của người dùng: tin nhắc tên họ hay gọi cả nhóm, họ vừa nói, hoặc tin ngay trước nhắc tên họ. Tin mà AI đã tách phần của họ thì không tính.
  const coDauHieu = (d) => nhacToi(d, toi) || goiCaNhom(d);
  const ngoaiTin = () => toiVuaNoi() || tin.some((t) => !tinCoViec.has(t) && coDauHieu(tachChu(chuMoi(t)))) || nhacToi(tachChu(truoc.at(-1)?.noi_dung), toi);
  const chuaRo = () => cua(!nhom || coDauHieu(ds) || ngoaiTin() ? 'hoi' : 'bo');
  if (!vung) return chuaRo();
  // Nhắn riêng là nói với người dùng. Thư cũng vậy, trừ khi lời chào đầu thư gọi đúng tên người làm ("Dear Lan,").
  const laThu = nguon === 'gmail';
  let dauThu = 0;
  while (la(CHAO, ds[dauThu]) || (la(XUNG_HO, ds[dauThu]) && la(CHAO, ds[dauThu + 1]))) dauThu++;
  const o = { chuTen: new Set(tachChu(tieuDe).map((x) => x.thuong)), laGop: LA_TIN_GOP.test(chu), dauThu };
  const xetCho = (i, n = ten.length) => {
    const c = cumNguoi(ds, i, n);
    return { ...c, i, n, muc: choDung(ds, c, o) };
  };
  const tenO = (tu, den) => Array.from({ length: Math.max(0, den - tu) }, (_, k) => tu + k).filter((k) => laTenO(ds, k, ten)).slice(0, 4).map((k) => xetCho(k));
  // Tên không nằm trong câu căn cứ thì phải được gọi ở cùng vế, hay ở một vế chỉ có lời gọi, đầu câu đó hoặc đầu tin ("@Lan ơi, ...", "Dear Lan,").
  const trongCau = nhom ? tenO(vung.dau, vung.cuoi + 1) : [];
  const loiGoi = trongCau.length || !(nhom || laThu) ? [] : [...tenO(vung.tu, vung.dau), ...tenO(dauThu, hetVe(ds, dauThu + 1))]
    .filter((c) => (c.muc === 2 || c.chung) && (ds[c.dau].ve === ds[vung.dau].ve || hetVe(ds, c.cuoi + 1) <= hetGoi(ds, c.cuoi + 1)));
  let cho = [...trongCau, ...loiGoi].sort((a, b) => b.muc - a.muc)[0];
  if (cho && vung.cuoi - vung.dau + 1 - (trongCau.length ? ten.length : 0) < 2) return chuaRo(); // chỉ có tên, chưa thấy việc

  // Có đúng là một người không: đơn vị, chức danh thì hỏi; tên viết thường, hay "Mai" mở đầu câu, có khi chỉ là một chữ nên phải có người tên đó trong cuộc trò chuyện.
  const x = cho && ds[cho.i];
  const duocGoi = x?.the >= 0 || (la(XUNG_HO, ds[cho?.i - 1]) && lien(x.noi) && vietHoa(x.chu)) || coOi(ds, cho?.cuoi + 1) || [...tin, ...truoc].some((t) => cungNguoiLam(ten.join(' '), nguoiGui(t)));
  if (laDonVi(ten, ds.kd || !cho, duocGoi)) return cua('hoi');
  if (!cho) return chuaRo();
  const vietHoaCa = ten.every((c, k) => kieuTen(c) && vietHoa(ds[cho.i + k].chu));
  const laNgay = ten.length === 1 && /^(?:mai|sáng|trưa|chiều|tối)$/i.test(ten[0]) && cho.dau === cho.i;
  if (!duocGoi && (!vietHoaCa || laNgay)) return chuaRo();
  if (laHen() || cho.chung) return cua('hoi');

  // Người khác được gọi đích danh trong cùng vế, hay vế trước chỉ là lời gọi người đó, thì lời nhờ là nói với người đó: "@Dũng ơi báo Lan gọi bên kho".
  const { ve } = ds[cho.dau];
  for (let k = ve > 0 && ds[ve - 1].cau === ds[cho.dau].cau ? ds[ve - 1].ve : ve; k < cho.dau; k++) {
    if (!ds[k].rieng) continue;
    const c = xetCho(k, 1);
    if (c.muc === 2 && !nhacToi(ds.slice(c.dau, c.cuoi + 2), toi) && (k >= ve || hetGoi(ds, c.cuoi + 1) >= ve)) { cho = c; break; }
    k = Math.max(k, c.cuoi);
  }
  const [dauTen, cuoiTen] = cho.lienTen;
  const lanTen = ds.slice(dauTen, cuoiTen + 1).some((y, k) => (dauTen + k < cho.i || dauTen + k >= cho.i + cho.n) && toi.goi.some((c) => toi.khop(y.thuong, c))); // "Lan Hà Dũng": ba người viết liền
  if (cho.chung || lanTen) return cua('hoi');
  if (!cho.muc) return chuaRo();
  // Câu còn một người không nêu tên sắp làm gì đó ("Lan nộp bảng kê hôm qua, anh duyệt giúp em") thì việc có khi là của người ấy. het: hết vế nói việc của người có
  // tên, có khi là vế ngay sau lời gọi ("Lan ơi, gửi bảng kê, anh duyệt"). xungGoi: chữ xưng hô chỉ chính người được gọi ("Anh Dũng ơi", "Lan em ơi"). Chữ đứng sau
  // "ơi" thì phải là người còn phải làm: "Lan ơi em gửi bảng kê nhé" là Lan, "Lan ơi em gửi rồi" là người gửi tin.
  const [sauTen, goiTen] = [cho.cuoi + 1, cho.muc === 2];
  const xungGoi = new Set(goiTen ? [canh(ds[cho.i].noi) && ds[cho.i - 1], ...ds.slice(sauTen, Math.min(hetGoi(ds, sauTen), hetVe(ds, sauTen)))].filter((y) => la(XUNG_HO, y)).map((y) => y.thuong) : []);
  let het = hetVe(ds, sauTen), coViec = !goiTen || viecSau(ds, sauTen);
  const xung = !coViec && la(XUNG_HO, ds[het]) && (!xungGoi.size || xungGoi.has(ds[het].thuong)) && !daXong(ds, het + 1);
  if (!coViec && (laCum(VIEC, ds, het) || ((xung || la(PHU, ds[het])) && viecSau(ds, het + 1)))) {
    if (xung) xungGoi.add(ds[het].thuong);
    [het, coViec] = [hetVe(ds, het + 1), true];
  }
  if (!coViec) het = Math.max(het, ds[vung.dau].ve); // hai vế đầu chưa nói việc thì chỉ xét câu căn cứ, khi đã biết xưng hô: "Chị Lan ơi, em gửi rồi. Anh duyệt giúp em"
  if ((coViec || xungGoi.size) && !tinCoViec.has(goc)) {
    const nguoiNho = new Set([...xungGoi, ...ds.slice(sauTen, het).filter((_, j) => la(GIUP, ds[sauTen + j - 1]) && !ds[sauTen + j + 1]?.rieng).map((y) => y.thuong)]);
    if (nguoiAn(ds, vung.tu, ds[cho.dau].ve, nguoiNho, goiTen) || (!goiTen && nhoKhongTen(ds, vung.tu, ds[cho.dau].ve)) || nguoiAn(ds, goiTen ? het : Math.max(sauTen, boDem(ds, sauTen)), vung.den, nguoiNho, goiTen)) return chuaRo();
  }
  if (nhacToi(tachChu(goc.tieu_de), toi)) return cua('hoi');
  // Người dùng nhận làm (ở tin sau, hay lời họ chép trong tin gộp), hoặc ở tin sau người được nhờ chuyển lời nhờ sang họ ("em bận, nhờ anh Hà").
  const chuyenSang = (t) => !tinCoViec.has(t) && (t.nguoi_gui === 'Tôi' ? nhanLam(tachChu(chuMoi(t))) : cungNguoiLam(ten.join(' '), nguoiGui(t)) && nhacToi(tachChu(chuMoi(t)), toi));
  if ((CO_LOI_TOI.test(chu) && nhanLam(ds)) || tin.slice(tin.indexOf(goc) + 1).some(chuyenSang)) return cua('hoi');
  // AI đã tách phần của người dùng từ tin này thì chỉ xét vế có tên người làm (và vế ngay sau khi vế đó chỉ là lời gọi). Chưa tách thì xét cả tin.
  if (tinCoViec.has(goc)) {
    let het = hetVe(ds, cho.cuoi + 1);
    if (het <= cho.cuoi + 2) het = hetVe(ds, het + 1);
    return cua(coDauHieu(tachChu(ds.chu.slice(ds[cho.dau].tu, ds[het]?.tu))) ? 'hoi' : 'khac');
  }
  return cua(coDauHieu(ds) || (cho.muc === 1 && ngoaiTin()) ? 'hoi' : 'khac');
}
