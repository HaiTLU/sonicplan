import test from 'node:test';
import assert from 'node:assert/strict';
import { boSungHan, canNgay, chuMoi, docNgayGio, gioTuChu, laNgayTrongTin, ngayChoGio, nhacGio } from '../src/ngay-viet.js';

const T2 = '2026-10-12T05:12:00Z'; // thứ Hai 12/10/2026, 12:12 giờ Việt Nam

test('các dạng ngày tuyệt đối', () => {
  for (const [chu, han] of [
    ['Đi siêu âm lúc 18:15 ngày 13/10 tại 125 Thái Thịnh', '2026-10-13'],
    ['nộp báo cáo 13-10', '2026-10-13'],
    ['họp ngày 13 tháng 10', '2026-10-13'],
    ['họp 5 tháng 11 lúc 9h', '2026-11-05'],
    ['hạn 15/10/2026', '2026-10-15'],
    ['hạn 15.10', '2026-10-15'],
    ['nộp ngày 3/1', '2027-01-03'], // đã qua quá lâu, lấy năm sau
  ]) assert.equal(docNgayGio(chu, T2).han_ngay, han, chu);
  assert.equal(docNgayGio('ngày 31/2', T2).han_ngay, null);
  assert.equal(docNgayGio('lúc 18:15 xong', T2).han_ngay, null);
});

test('các dạng ngày tương đối', () => {
  for (const [chu, han] of [
    ['gọi lại sáng mai', '2026-10-13'],
    ['ngày mai nộp', '2026-10-13'],
    ['ngày kia họp', '2026-10-14'],
    ['mốt đi công tác', '2026-10-14'],
    ['chiều nay gửi', '2026-10-12'],
    ['thứ 3 họp', '2026-10-13'],
    ['thứ Sáu nộp', '2026-10-16'],
    ['thứ hai họp', '2026-10-19'],
    ['chủ nhật đi', '2026-10-18'],
    ['thứ 3 tuần sau họp', '2026-10-20'],
    ['thứ Sáu tuần sau', '2026-10-23'],
    ['chủ nhật tuần sau', '2026-10-25'],
  ]) assert.equal(docNgayGio(chu, T2).han_ngay, han, chu);
});

test('các dạng giờ', () => {
  for (const [chu, gio] of [['lúc 18:15', '18:15'], ['18h15', '18:15'], ['18h', '18:00'], ['6 giờ chiều', '18:00'], ['6h30 tối', '18:30'], ['9 giờ sáng', '09:00'], ['14 giờ', '14:00'], ['trước 14h chiều nay', '14:00'], ['2h chiều', '14:00'], ['12h trưa', '12:00']]) assert.equal(gioTuChu(chu), gio, chu);
  assert.equal(gioTuChu('có 3 việc'), null);
  for (const [chu, gio] of [['Meeting at 2:30 PM, Monday', '14:30'], ['9:00 AM - 11:30 AM', '09:00'], ['12:15 p.m. tomorrow', '12:15'], ['12:15am', '00:15'], ['họp 8h30 pm tối mai', '20:30'], ['14:30 PM', '14:30'], ['9:30 PMO họp', '09:30'],
    ['Họp 8h30 PM Khoa trình bày', '08:30'], ['Họp 10h00 PM và BA cùng dự', '10:00'], ['Time: Dec 30, 2026 08:00 PM Hanoi', '20:00'], ['Họp 8h30PM tối nay', '20:30'], ['Họp 8h30 PM', '20:30'], ['họp 8h30 pm mai nhé', '20:30'], ['Họp 2:30 PM hôm nay', '14:30'], ['Họp 14:00 AM', '14:00'], ['Sent 2:30:15 PM', '14:30']]) assert.equal(gioTuChu(chu), gio, chu);
});

test('chữ bắt đầu bằng "h" đứng sau một số không phải là giờ: "thứ 3 họp" không phải 3h', () => {
  for (const chu of ['Sáng thứ 3 họp khoa nhé', 'Chiều thứ 7 hẹn gặp thầy', 'Sáng 4/1 họp khoa nhé', 'mời 3 học viên', 'gửi 2 hồ sơ', 'còn 5 hôm nữa', '2hs vắng']) assert.equal(gioTuChu(chu), null, chu);
  for (const [chu, gio] of [['9h sáng thứ 3 họp', '09:00'], ['thứ 3 họp lúc 9h', '09:00'], ['Sáng 4/1 8h30 họp', '08:30'], ['thứ 3 giờ họp là 14h', '14:00'], ['28/12 giờ họp vẫn là 9h', '09:00'], ['8hsáng họp', '08:00'], ['7htối họp', '19:00'], ['3 h chiều', '15:00'], ['9-10h họp', '09:00']]) assert.equal(gioTuChu(chu), gio, chu);
  assert.deepEqual(boSungHan({ tieu_de: 'Họp khoa' }, 'Sáng thứ 3 họp khoa nhé', '2026-12-27T02:00:00Z'), { tieu_de: 'Họp khoa', han_ngay: '2026-12-29' });
});

test('có giờ mà không có ngày: hôm nay, hoặc mai nếu giờ đã qua', () => {
  assert.equal(ngayChoGio('18:15', T2), '2026-10-12');
  assert.equal(ngayChoGio('09:00', T2), '2026-10-13');
  assert.equal(boSungHan({ tieu_de: 'Gọi khách', gio_hen: '16:00' }, '', T2).han_ngay, '2026-10-12');
  assert.equal(boSungHan({ tieu_de: 'Gọi khách lúc 9h' }, '', T2).han_ngay, '2026-10-13');
});

test('việc "Đi siêu âm lúc 18:15 ngày 13/10": AI chỉ trả giờ vẫn có hạn; ngày ghi rõ thắng ngày AI đoán', () => {
  const v = boSungHan({ tieu_de: 'Đi siêu âm lúc 18:15 ngày 13/10 tại 125 Thái Thịnh', han_ngay: null, gio_hen: '18:15' }, '', T2);
  assert.deepEqual([v.han_ngay, v.gio_hen], ['2026-10-13', '18:15']);
  assert.equal(boSungHan({ tieu_de: 'Nộp báo cáo 15/10', han_ngay: '2026-10-12' }, '', T2).han_ngay, '2026-10-15');
  assert.equal(boSungHan({ tieu_de: 'Gọi lại thầy Khẩn', han_ngay: null }, 'Chắc sáng mai a gọi lại', T2).han_ngay, '2026-10-13');
  assert.equal(boSungHan({ tieu_de: 'Xem lại hồ sơ' }, 'không có ngày', T2).han_ngay, undefined);
  // Dễ đọc nhầm: "2-3 bên", phân số, thư dài, ghi chú nhắc ngày khác
  assert.equal(boSungHan({ tieu_de: 'Tìm 2-3 đơn vị tương đương để lấy báo giá' }, '', T2).han_ngay, undefined);
  assert.equal(boSungHan({ tieu_de: 'Review tờ trình', ghi_chu: 'hội thảo ngày 28/10' }, 'x'.repeat(400) + ' 15/10 11:33', T2).han_ngay, undefined);
  assert.equal(boSungHan({ tieu_de: 'Họp', han_ngay: '2026-10-20', gio_hen: '09:00' }, '', T2).han_ngay, '2026-10-20');
});

test('giờ 1-6 viết trống không là buổi chiều: "a 5h30 nhé" gửi 11:39 là 17:30 hôm đó', () => {
  const luc = '2026-10-18T04:39:00Z'; // 11:39 giờ Việt Nam
  for (const [chu, gio] of [['a 5h30 nhé', '17:30'], ['4 giờ họp', '16:00'], ['6h sáng', '06:00'], ['sáng mai 5h', '05:00'], ['9h', '09:00'], ['0h', '00:00']]) assert.equal(gioTuChu(chu), gio, chu);
  assert.deepEqual(boSungHan({ tieu_de: 'Qua tập với Văn' }, 'a 5h30 nhé', luc), { tieu_de: 'Qua tập với Văn', gio_hen: '17:30', han_ngay: '2026-10-18' });
  // AI đọc thành 05:30 thì sửa theo chữ gốc, không đẩy sang 5h30 sáng mai.
  assert.deepEqual(boSungHan({ tieu_de: 'Qua tập với Văn', gio_hen: '05:30' }, 'a 5h30 nhé', luc), { tieu_de: 'Qua tập với Văn', gio_hen: '17:30', han_ngay: '2026-10-18' });
  assert.equal(boSungHan({ tieu_de: 'Chạy bộ', gio_hen: '05:30' }, '5h30 sáng mai chạy', luc).gio_hen, '05:30');
});

// ---- Sửa 26/12/2026: đọc trên chữ còn dấu, tên người, năm gõ nhầm, giờ đã qua, ngày AI tự điền ----

test('chữ khác dấu không bị đọc thành ngày: một, thương mại, khuyến mãi, thu hai khoản', () => {
  for (const chu of [
    'nhờ xác nhận thêm một số điểm về tiêu chí', 'gửi một bản cho phòng', 'có hai mươi mốt người', 'rà chương trình Thương mại điện tử', 'làm bài khuyến mãi',
    'để mãi chưa xong', 'lợp lại mái nhà', 'gửi thư ba mẹ học sinh', 'thu hai khoản phí', 'thu 3 triệu tiền cọc', 'thuong mai dien tu', 'chi can mot ban',
    'sinh viên năm thứ 3 cần nộp', 'gửi bên thứ ba rà', 'nhắc lần thứ hai', 'mấy hôm nay chưa thấy anh gửi',
  ]) assert.equal(docNgayGio(chu, T2).han_ngay, null, chu);
  for (const [chu, han] of [
    ['mốt anh qua', '2026-10-14'], ['chieu nay gui', '2026-10-12'], ['sang mai hop', '2026-10-13'], ['hop thu 3', '2026-10-13'], ['họp T5 nhé', '2026-10-15'], ['chieu mai gửi nhé', '2026-10-13'],
    ['mọi người thứ 5 họp nhé', '2026-10-15'], ['a tập thứ 5 nhé', '2026-10-15'], ['chi Lan thu 3 hop nhe', '2026-10-13'], ['đổi buổi thứ 3 tuần sau', '2026-10-20'],
  ]) assert.equal(docNgayGio(chu, T2).han_ngay, han, chu);
  assert.equal(docNgayGio('các lỗi phát hiện hnay em ghi trong bảng', T2).han_ngay, null, '"hnay" hay dùng để kể chuyện, không đọc thành hạn');
});

test('"Mai" viết hoa giữa câu là tên người; đầu câu hoặc sau chữ chỉ buổi thì vẫn là ngày mai', () => {
  for (const chu of ['gửi chị Mai bản kế hoạch', 'Nhờ cô Mai ký giúp', 'Báo lại cho Mai', 'Họp với Thanh Mai về hồ sơ', 'Phường Hoàng Mai, Hà Nội']) assert.equal(docNgayGio(chu, T2).han_ngay, null, chu);
  for (const chu of ['Mai họp nhé', 'Vâng ạ. Mai em gửi', 'Em chào chị\nMai em nộp', 'Lan: Mai 10h chị qua nhé', 'Sáng Mai họp', 'MAI HỌP GẤP', 'chị mai gửi nhé']) assert.equal(docNgayGio(chu, T2).han_ngay, '2026-10-13', chu);
});

test('ngày nằm trong đường dẫn không phải là hạn', () => {
  assert.equal(docNgayGio('Nhắc báo cáo - Thứ Năm, 22 tháng 10 lúc 15:00 - https://vi.du/media/2018/8/3/anh.png', T2).han_ngay, '2026-10-22');
  assert.equal(docNgayGio('Xem tệp https://vi.du/2026/8/3/a.pdf', T2).han_ngay, null);
});

test('gõ nhầm năm quanh Tết dương: thứ trong tuần khớp năm sau thì lấy năm sau', () => {
  const luc = '2026-12-25T02:46:00Z'; // thứ Sáu 25/12/2026
  for (const [chu, han] of [
    ['sáng thứ Sáu 08/01/2026 từ 10h35-11h35', '2027-01-08'], // 08/01/2026 là thứ Năm, 08/01/2027 là thứ Sáu
    ['08/01/2026 (thứ Sáu) phỏng vấn', '2027-01-08'],
    ['Chủ nhật, ngày 3/1/2026', '2027-01-03'],
    ['thứ Hai 28/12 họp', '2026-12-28'],
    ['thứ Ba 28/12 họp', '2026-12-28'], // gõ nhầm thứ của một ngày sắp tới (28/12/2027 mới là thứ Ba): giữ năm nay
    ['thứ Sáu 24/12 đã họp', '2026-12-24'], // vừa hôm qua
    ['đổi quà chiều 24/12 thứ sáu, 25 Tháng 12, 2026', '2026-12-24'], // thứ thuộc ngày viết sau
    ['08/01/2026 thứ Sáu, 25/12/2026', '2026-01-08'],
    ['thứ Năm 08/01/2026', '2026-01-08'], // thứ khớp đúng năm đã ghi: giữ
    ['thứ Ba 08/01/2026', '2026-01-08'], // không năm nào khớp: giữ như đã ghi
  ]) assert.equal(docNgayGio(chu, luc).han_ngay, han, chu);
  // AI trả đúng ngày tháng nhưng sai năm: lấy năm đọc từ tin.
  assert.deepEqual(boSungHan({ tieu_de: 'Tham gia phỏng vấn', han_ngay: '2026-01-08', gio_hen: '10:35' }, 'Lịch phỏng vấn: sáng thứ Sáu 08/01/2026 từ 10h35-11h35', luc), { tieu_de: 'Tham gia phỏng vấn', han_ngay: '2027-01-08', gio_hen: '10:35' });
  // Thư dài không đọc bằng mã: hạn AI đưa lùi gần một năm so với ngày gửi là quên sang năm mới.
  assert.equal(boSungHan({ tieu_de: 'Nộp hồ sơ', han_ngay: '2026-01-15' }, 'x'.repeat(400), luc).han_ngay, '2027-01-15');
  assert.equal(boSungHan({ tieu_de: 'Nộp hồ sơ', han_ngay: '2026-11-15' }, 'x'.repeat(400), luc).han_ngay, '2026-11-15');
});

test('giờ hẹn đã qua lúc gửi: quá 3 giờ và không ai nêu ngày thì mới là ngày mai', () => {
  const luc = '2026-10-12T14:00:00Z'; // 21:00 giờ Việt Nam
  const v = { tieu_de: 'Có mặt ở sân trường', han_ngay: '2026-10-12', gio_hen: '07:00' }; // AI điền ngày gửi
  assert.equal(boSungHan(v, 'mọi người có mặt 7h nhé', luc).han_ngay, '2026-10-13');
  assert.equal(boSungHan(v, 'hôm nay mọi người có mặt 7h mà thiếu nhiều quá', luc).han_ngay, '2026-10-12');
  assert.equal(boSungHan(v, 'hnay mọi người có mặt 7h mà thiếu nhiều quá', luc).han_ngay, '2026-10-12');
  assert.equal(boSungHan(v, 'mọi người có mặt 7h nhé', luc, 'Chốt hôm nay tập trung ở sân trường').han_ngay, '2026-10-12', 'tin trước đã nêu ngày');
  assert.equal(boSungHan({ ...v, gio_hen: '19:30' }, 'họp 19h30', luc).han_ngay, '2026-10-12', 'mới qua 1 giờ rưỡi: tin đến muộn, vẫn là hôm nay');
  assert.equal(boSungHan({ ...v, han_ngay: '2026-10-15' }, 'có mặt 7h nhé', luc).han_ngay, '2026-10-15', 'AI đọc ra ngày khác thì giữ');
  // Không có ngày nào: trong 3 giờ thì hôm nay, quá 3 giờ thì mai. Người dùng tự nhập giờ đã qua thì là mai.
  assert.equal(boSungHan({ tieu_de: 'Họp nhóm' }, 'họp 19h30', luc).han_ngay, '2026-10-12');
  assert.equal(boSungHan({ tieu_de: 'Họp nhóm' }, 'họp 15h', luc).han_ngay, '2026-10-13');
  assert.equal(boSungHan({ tieu_de: 'Họp nhóm' }, 'họp 15h nhé', luc, 'mai họp nhé').han_ngay, '2026-10-13', 'AI không đưa ngày: chỉ xét giờ, tin trước có nêu ngày cũng không giữ hôm nay');
  assert.equal(ngayChoGio('19:30', luc), '2026-10-13');
});

test('giờ trong tin trái với buổi AI đã đọc ra là giờ cũ của lịch bị dời: không điền', () => {
  const gio = (buoi, chu) => boSungHan({ tieu_de: 'Họp giao ban khoa', han_ngay: '2026-10-13', buoi }, chu, T2).gio_hen || null;
  assert.equal(gio('chieu', 'Cuộc họp 9h sáng mai dời sang chiều mai nhé'), null);
  assert.equal(gio('sang', 'Cuộc họp 14h hôm nay dời sang sáng mai nhé'), null);
  assert.deepEqual([gio('chieu', '3h chiều mai họp nhé'), gio('sang', '9h mai họp nhé'), gio('ca_ngay', '9h mai họp nhé')], ['15:00', '09:00', '09:00']);
});

test('AI tự điền ngày gửi mà không ai nêu thời gian thì để trống hạn', () => {
  const v = { tieu_de: 'Xác nhận thư về thanh toán', han_ngay: '2026-10-12' };
  assert.equal(boSungHan(v, 'Anh xem rồi xác nhận giúp em thư về thanh toán nhé', T2).han_ngay, null);
  assert.equal(boSungHan({ ...v, buoi: 'chieu' }, 'Anh xem giúp em nhé', T2).buoi, null, 'không còn ngày thì bỏ luôn buổi');
  for (const chu of ['Anh xác nhận trong hôm nay nhé', 'gấp anh ơi', 'anh xem ngay giúp em', 'chiều anh xác nhận nhé', '16h anh gửi em', 'nay anh xem nhé', 'hạn 12/10', 'please confirm ASAP', 'mai họp rồi, anh gửi trước giúp em',
    'thứ 2 này anh gửi nhé', '12/10 anh gửi', 'Please reply by Monday', `${'Nội dung thư. '.repeat(30)} Anh dự lúc 16h30 giúp em`]) {
    assert.equal(boSungHan(v, chu, T2).han_ngay, '2026-10-12', chu);
  }
  for (const truoc of ['Em cần trong chiều nay ạ', 'hnay bên em chốt', 'gấp lắm ạ', '16h họp rồi']) assert.equal(boSungHan(v, 'Anh xem giúp em nhé', T2, truoc).han_ngay, '2026-10-12', `tin trước đã nêu: ${truoc}`);
  assert.equal(boSungHan(v, 'Anh xem giúp em nhé', T2, 'Em gửi luôn vào nhóm rồi, trước giờ vẫn thế').han_ngay, null, 'chữ chung chung ở tin khác không tính');
  assert.equal(boSungHan(v, '', T2).han_ngay, '2026-10-12', 'không rõ tin gốc thì giữ ngày AI đưa');
  assert.equal(boSungHan({ ...v, tieu_de: 'Xác nhận thư hôm nay' }, 'Anh xem giúp em nhé', T2).han_ngay, '2026-10-12');
  assert.equal(boSungHan({ ...v, han_ngay: '2026-10-14' }, 'Anh xem giúp em nhé', T2).han_ngay, '2026-10-14', 'AI đưa ngày khác ngày gửi thì giữ');
});

// Đọc trên chữ đã bỏ dấu câu thì giờ dính sang ý bên cạnh: 8h thành 20h, rồi thắng cả giờ đúng của AI.
test('giờ không dính sang ngày hay ý bên cạnh', () => {
  for (const [cau, gio] of [
    ['Họp giao ban 8h thứ 2, chiều đi cơ sở mới nhé anh', '08:00'],
    ['Lịch họp: 9h thứ 3, 14h thứ 5', '09:00'],
    ['Mai họp khoa 9h, chiều gặp cô Hoa', '09:00'],
    ['Họp 9h 30/12 chiều nộp bản thảo', '09:00'],
    ['2h thứ 5 sang phòng em nhé', '14:00'],
    ['9h thứ 3 tối gửi lại bản sửa', '09:00'],
    ['Họp 9h-11h thứ 3', '09:00'],
    ['Hẹn 8h30/9h anh nhé', '08:30'],
    ['8h tối thứ 2 họp lớp', '20:00'],
    ['8h (tối) họp lớp', '20:00'],
    ['9h30 họp, chiều nghỉ', '09:30'],
    ['14h28 ngày 30/12', '14:28'],
    ['9 giờ 30 họp khoa', '09:30'],
    ['9giờ30 họp khoa', '09:30'],
  ]) assert.equal(gioTuChu(cau), gio, cau);
});

test('giờ viết liền với chữ sau vẫn đọc ra giờ; số đứng trước một chữ khác thì không', () => {
  for (const [cau, gio] of [['9hmai họp khoa nhé', '09:00'], ['8hsáng thứ 3', '08:00'], ['9hnhé anh', '09:00'], ['10hhọp ở tầng 9', '10:00']]) assert.equal(gioTuChu(cau), gio, cau);
  for (const cau of ['Nộp 3 hồ sơ', 'thu 3 hop khoa', 'Lớp 5 học bù', '2 học viên xin nghỉ', 'Sáng 4/1 hẹn cô Hoa']) assert.equal(gioTuChu(cau), null, cau);
});

test('tin có hai cuộc: cuộc chỉ ghi buổi chiều không nhận giờ sáng của cuộc kia', () => {
  const tin = 'Mai 9h họp khoa, chiều gặp cô Hoa nhé anh';
  const gui = '2026-12-28T02:00:00Z';
  const gap = boSungHan({ tieu_de: 'Gặp cô Hoa', han_ngay: '2026-12-29', gio_hen: null, buoi: 'chieu' }, tin, gui);
  assert.deepEqual([gap.gio_hen, gap.buoi, gap.han_ngay], [null, 'chieu', '2026-12-29']);
  assert.equal(boSungHan({ tieu_de: 'Họp khoa', han_ngay: '2026-12-29', gio_hen: null, buoi: 'sang' }, tin, gui).gio_hen, '09:00');
  assert.equal(boSungHan({ tieu_de: 'Họp khoa', han_ngay: '2026-12-29', gio_hen: null, buoi: null }, tin, gui).gio_hen, '09:00');
  assert.equal(boSungHan({ tieu_de: 'Gặp cô Hoa', han_ngay: '2026-12-29', gio_hen: null, buoi: 'sang' }, 'Mai 14h gặp cô Hoa', gui).gio_hen, null);
});

// ---- Mỗi mốc giờ đi với một buổi: buổi đứng trước, đứng sau, hoặc của khoảng giờ ----

test('buổi đứng trước giờ cũng tính, trừ khi nó thuộc ý khác hoặc ngày khác', () => {
  for (const [cau, gio] of [
    ['Tối nay 8h họp online', '20:00'], ['tối thứ 7 lúc 8h liên hoan', '20:00'], ['Tối 7h ăn cơm', '19:00'], ['toi nay 8h hop', '20:00'], ['Tối nay, 8h họp nhé', '20:00'],
    ['Liên hoan tối thứ 7, 8h ở nhà hàng', '20:00'], ['Tối nay họp online lúc 8h', '20:00'], ['Sáng thứ 7 lúc 6h chạy bộ', '06:00'], ['Sáng 2/1, 6h dâng hương', '06:00'], ['Trưa mai 1h ăn cơm', '13:00'], ['1:30 trưa mai ăn cơm', '13:30'],
    ['Chiều nay em gửi, 9h họp', '09:00'], ['Tối nay anh gửi trước 9h mai nhé', '09:00'], ['Tối em gửi. 9h mai họp', '09:00'], ['Tối nay em gửi bài. 8h họp nhé', '08:00'], ['Em gửi tối qua, 8h họp nhé', '08:00'], ['Họp 9h chiều gặp cô Hoa', '09:00'],
  ]) assert.equal(gioTuChu(cau), gio, cau);
});

test('buổi đứng sau dấu câu chỉ đi với giờ khi kèm ngày và hai bên không phải hai việc', () => {
  for (const [cau, gio] of [
    ['8h, tối thứ 7 họp lớp', '20:00'], ['7h30, tối nay họp online nhé', '19:30'], ['7h\ntối nay ăn cơm', '19:00'], ['Họp lúc 7h, tối thứ 3 ngày 29/12', '19:00'], ['8h, toi thu 7 hop lop', '20:00'],
    ['Họp khoa 9h, tối mai ăn cơm với đoàn', '09:00'], ['Mai 9h. Chiều em gửi biên bản', '09:00'], ['Mai 9h. Tối nay em gửi biên bản', '09:00'], ['9h! Chiều nghỉ', '09:00'], ['Họp 9h (chiều đi cơ sở 2)', '09:00'], ['Họp 8h - tối gửi biên bản', '08:00'],
    ['8h nhé. Tối em gửi biên bản', '08:00'], ['Mai 7h, chiều em nghỉ', '07:00'], ['8h, tối mai 7h gặp nhau nhé', '08:00'],
  ]) assert.equal(gioTuChu(cau), gio, cau);
});

test('chữ giống tên buổi: tôi, tới, sang phòng, sáng tạo, tối đa, anh Sáng', () => {
  for (const [cau, gio] of [
    ['Mai 9h tôi họp', '09:00'], ['8h tới 10h họp giao ban', '08:00'], ['9h tới nhé em', '09:00'], ['3h sang phòng em', '15:00'], ['3h sang phong em', '15:00'], ['Họp nhóm Sáng tạo 3h thứ 4', '15:00'],
    ['Gặp anh Sáng 3h', '15:00'], ['Họp tối đa 8h xong', '08:00'], ['Mai 2h họp, sáng em đi thi', '14:00'], ['Xe đón 5h30 nhé. Sáng mai đi sớm', '05:30'], ['8h toi nay họp nhé', '20:00'], ['2h đêm xe chạy', '02:00'], ['Nộp trước 12h đêm nay', '23:59'], ['12h tối nay khóa sổ', '23:59'],
    ['Mai 3h sáng kiến cải tiến họp ở tầng 9', '15:00'], ['Họp 8h tối đa 30 phút', '08:00'], ['Đúng 8h toi đến nhé', '08:00'],
  ]) assert.equal(gioTuChu(cau), gio, cau);
});

test('khoảng giờ: giờ đầu theo giờ cuối; 6h-17h là 6 giờ sáng, 2h-4h chiều là 14 giờ', () => {
  for (const [cau, gio] of [
    ['Thứ 7 đi chơi 6h-17h nhé cả nhà', '06:00'], ['Trực 6h30 đến 14h thứ 7', '06:30'], ['Cắt điện 5h-12h chủ nhật', '05:00'], ['4h-11h ngày 2/1 trực thi', '04:00'], ['Xe đón 6h, 17h về', '06:00'], ['Xe đi 6h, về 17h', '06:00'],
    ['2h-17h thi thử', '14:00'], ['2h-4h chiều thứ 5 tập huấn', '14:00'], ['8h-10h tối nay học online', '20:00'], ['10h-2h chiều họp', '10:00'], ['từ 8 đến 10h thứ 3', '08:00'], ['8-10h sáng mai họp', '08:00'], ['8\u201310h sáng mai họp', '08:00'], ['3-4h chiều nay', '15:00'],
    ['5h họp, 19h ăn tối', '17:00'], ['5h họp nhé, 10h mai nộp báo cáo', '17:00'], ['thứ 2-4h họp', '16:00'],
  ]) assert.equal(gioTuChu(cau), gio, cau);
});

test('giờ viết kiểu khác: rưỡi, 9g30, dấu hai chấm kèm buổi; nhãn và khoảng thời gian không phải giờ hẹn', () => {
  for (const [cau, gio] of [
    ['8h rưỡi tối nay họp', '20:30'], ['2 giờ rưỡi chiều thứ 4 gặp', '14:30'], ['8 rưỡi tối nay họp', '20:30'], ['họp 9g30 sáng mai', '09:30'], ['3g chiều gặp', '15:00'], ['7:30 tối nay họp', '19:30'], ['2:30 chiều thứ 5 gặp', '14:30'], ['Xe chạy 4:30 ngày 2/1', '04:30'],
    ['Thứ 4: 14h họp khoa', '14:00'], ['28/12: 15h ký hợp đồng', '15:00'], ['14h 30.12 họp', '14:00'], ['10hh họp nhé', '10:00'], ['14 giờ 15 phút họp', '14:15'], ['Lịch tuần:\n- Thứ 2: 8h giao ban\n- Thứ 4: 14h họp khoa', '08:00'],
    ['làm trong 2h là xong', null], ['2h nữa họp nhé', null], ['làm 8h/ngày', null], ['Phòng 5: 10 ghế', null], ['Nâng cấp mạng 5G', null], ['giá 3 rưỡi', null], ['1 - 2 hôm tới em gửi', null], ['từ 2 đến 3 học viên', null],
  ]) assert.equal(gioTuChu(cau), gio, cau);
});

test('hai giờ viết liền dấu gạch chéo không thành ngày: "2h30/3h"', () => {
  assert.deepEqual(docNgayGio('2h30/3h thứ 3 nhé', T2), { han_ngay: '2026-10-13', gio_hen: '14:30' });
  assert.equal(docNgayGio('Họp 30/3 nhé', T2).han_ngay, '2027-03-30');
});

test('AI đã đọc ra 6 giờ sáng và tin có nhiều mốc giờ thì không tự đổi thành 18 giờ', () => {
  const gio = (g, chu) => boSungHan({ tieu_de: 'Đi chơi xa', han_ngay: '2026-10-17', gio_hen: g }, chu, T2).gio_hen;
  assert.equal(gio('06:00', '6h tập trung, 7h xuất phát'), '06:00');
  assert.equal(gio('06:00', 'Thứ 7 đi 6h-17h'), '06:00');
  assert.equal(gio('05:30', 'a 5h30 nhé'), '17:30', 'một mốc giờ thì vẫn theo cách nói quen: buổi chiều');
  assert.equal(gio('03:00', '3h họp, 5h về'), '15:00', '3 giờ sáng gần như không ai hẹn');
  assert.equal(gio('06:00', '6h chiều tập trung, 7h xuất phát'), '18:00', 'chữ ghi rõ buổi thì theo chữ');
  assert.equal(gio('08:00', '8h tối nay học online, 8h sáng mai giao ban'), '08:00', 'giờ AI đọc ra có ghi trong tin ở mốc sau');
  assert.equal(boSungHan({ tieu_de: 'Ăn cơm', han_ngay: '2026-10-17', buoi: 'chieu' }, '11h30 trưa ăn cơm', T2).gio_hen, '11:30');
});

// ---- Giờ AI đã đọc đúng thì mã không được sửa sai: đổi 07:30 thành 19:30 là người dùng lỡ buổi tập huấn, lỡ chuyến xe ----

test('khoảng giờ từ sáng tới chiều: buổi của giờ cuối không kéo giờ đầu qua giờ cuối', () => {
  for (const [cau, gio] of [
    ['Thứ 4 tập huấn từ 7h30 đến 5h chiều nhé', '07:30'], ['Khám sức khỏe từ 7h đến 16h chiều mai', '07:00'], ['Sáng mai 7h - 5h chiều tập huấn', '07:00'], ['Coi thi 7h - 1h chiều ngày 28/12', '07:00'], ['Hội thảo 8h-5h chiều ngày 28/12', '08:00'],
    ['5h-7h chiều thứ 5 đá bóng', '17:00'], ['1h-3h chiều mai họp', '13:00'], ['7h-9h tối nay học online', '19:00'], ['Trực từ 10h đến 2h đêm thứ 7', '22:00'],
  ]) {
    assert.equal(gioTuChu(cau), gio, cau);
    if (gio < '12:00') assert.equal(boSungHan({ tieu_de: 'Việc cần làm', han_ngay: '2026-10-14', gio_hen: gio }, cau, T2).gio_hen, gio, `AI đọc đúng: ${cau}`);
  }
});

test('buổi nói về việc trước hoặc ngày trước không đi với giờ của việc sau, kể cả khi tin không có dấu câu', () => {
  for (const [cau, gio] of [
    ['Tối qua em gửi file rồi ạ 9h mình họp anh nhé', '09:00'], ['Đêm qua mưa ngập đường nên 9h30 mới họp nhé', '09:30'], ['Tối nay em gửi tài liệu mai 8h họp ạ', '08:00'], ['Chiều nay họp xong rồi ạ mai 7h thầy ra sân bay', '07:00'],
    ['Tối thứ 4 em về Hà Nội thứ 5 9h em qua trường', '09:00'], ['Chiều nay anh Bình báo 28/12 7h xe đón nhé thầy', '07:00'], ['Tối nay họp online lúc 8h', '20:00'], ['Tối qua lúc 8h em gửi rồi', '20:00'],
  ]) assert.equal(gioTuChu(cau), gio, cau);
  // Buổi ở xa giờ mà ngày của nó khác ngày AI đọc ra thì giờ thuộc việc khác: giữ giờ AI.
  const gio = (han_ngay, chu) => boSungHan({ tieu_de: 'Việc cần làm', han_ngay, gio_hen: '08:00' }, chu, T2).gio_hen;
  assert.equal(gio('2026-10-13', 'Tối nay em gửi file 8h họp nhé anh'), '08:00');
  assert.equal(gio('2026-10-12', 'Tối nay họp online lúc 8h'), '20:00');
});

test('giờ đi sớm: tin có nói buổi sáng thì giữ 4h30, 6h sáng AI đã đọc ra', () => {
  const gio = (g, chu) => boSungHan({ tieu_de: 'Việc cần làm', han_ngay: '2026-10-13', gio_hen: g }, chu, T2).gio_hen;
  for (const [g, cau] of [
    ['04:30', 'Sáng mai xe đón thầy ra sân bay lúc 4h30 ạ'], ['04:30', 'Sáng thứ 3 đoàn xuất phát lúc 4h30 tại cổng trường'], ['04:00', 'Sáng mai bay sớm, xe đón thầy lúc 4h nhé'], ['04:30', '4h30 xe đón thầy ở nhà sáng mai nhé'],
    ['03:00', 'Xe đón thầy 3h sáng mai ạ'], ['06:00', 'Mai 6h xe đón thầy, mình ăn sáng dọc đường nhé'], ['06:00', 'Mai đi khảo sát ạ, sáng xe đón thầy lúc 6h'], ['06:30', 'Thầy ơi mai 6h30 xe đón ạ, sáng họp luôn'], ['05:30', 'Thứ 3 đi xa, 5h30 xe chạy, buổi sáng họp, buổi chiều về'],
  ]) assert.equal(gio(g, cau), g, cau);
  assert.equal(gio('03:00', 'Sáng em gửi rồi, 3h họp nhé anh'), '15:00', 'sáng nói về việc khác: 3 giờ là buổi chiều');
  assert.equal(gio('03:00', 'Họp nhóm Sáng tạo 3h nhé'), '15:00');
  assert.equal(gio('06:00', 'Mai 6h ăn cơm nhé'), '18:00', 'không nói buổi nào thì theo cách nói quen');
  assert.equal(gioTuChu('Sáng mai xe đón thầy ra sân bay lúc 4h30 ạ'), '04:30');
});

test('giờ họp đứng đầu câu rồi tới việc của buổi khác: buổi sau không đổi giờ họp', () => {
  for (const [cau, gio] of [['Mai 8h, tối nay em gửi tài liệu trước nhé', '08:00'], ['mai 8h, toi nay em gui tai lieu truoc nhe', '08:00'], ['15/10 8h30, tối 14/10 em gửi tài liệu', '08:30'], ['Mai 8h (tối nay em gửi tài liệu trước)', '08:00'],
    ['Họp khoa 9h, tối mai ăn cơm', '09:00'], ['Họp khoa 8h, tối mai nhé', '20:00'], ['8h, tối nay họp online nhé', '20:00']]) assert.equal(gioTuChu(cau), gio, cau);
  // Buổi đứng sau dấu phẩy kèm một việc là cách đọc kém chắc: AI đưa ngày khác thì giữ giờ của AI.
  const gio = (han_ngay) => boSungHan({ tieu_de: 'Họp online', han_ngay, gio_hen: '08:00' }, '8h, tối mai họp online nhé', T2).gio_hen;
  assert.deepEqual([gio('2026-10-13'), gio('2026-10-15')], ['20:00', '08:00']);
});

test('"5 rưỡi", "8 rưỡi họp" là giờ; không dấu "8h toi nha" là 8 giờ tối', () => {
  const gio = (chu) => docNgayGio(chu, T2).gio_hen;
  assert.deepEqual(['Gửi em trước 5 rưỡi nhé', 'Em qua lấy lúc 4 rưỡi', '8 rưỡi họp khoa nhé', 'mai 8 ruoi hop khoa nhe', 'Gửi em trước 9 rưỡi tối nhé', 'Suất cơm 3 rưỡi một hộp'].map(gio), ['17:30', '16:30', '08:30', '08:30', '21:30', null]);
  assert.deepEqual(['Báo giá phòng hội thảo khoảng 3 rưỡi anh xem giúp em', 'Bài của Bình anh cho 8 rưỡi nhé', 'Đầu vào tiếng Anh từ 6 rưỡi ạ'].map(gio), [null, null, null], 'tiền, điểm: không đủ chắc thì để trống');
  assert.deepEqual(['Mai 8 rưỡi đến 10 rưỡi họp nhé', '8 rưỡi - 9 rưỡi mai họp nhé', 'Mai họp từ 8 rưỡi tới 11h nhé'].map(gio), ['08:30', '08:30', '08:30'], 'khoảng giờ: lấy giờ bắt đầu');
  assert.deepEqual(['hop khoa 8h toi nha', 'gui bao cao truoc 9h toi nha', 'an toi 7h toi nha hang Sen', '8h toi cho em nhe', 'mai 8h toi phong em nhe'].map(gio), ['20:00', '21:00', '19:00', '20:00', '08:00']);
});

// "Mai 6 rưỡi có mặt ở phòng thi", "mai 8h toi ben khoa hop" (tới bên khoa): chữ gốc hiểu được hai cách thì giữ giờ AI đã đọc cả tin.
test('chữ gốc không đủ rõ là sáng hay tối thì giữ giờ của AI', () => {
  const gio = (cau, ai) => boSungHan({ tieu_de: 'Coi thi cuối kỳ', han_ngay: '2026-10-13', gio_hen: ai }, cau, T2).gio_hen;
  for (const [cau, ai] of [['Mai 6 rưỡi có mặt ở phòng thi nhé', '06:30'], ['Mai xe chạy lúc 5 rưỡi nhé', '05:30'], ['Mai trước 6 rưỡi có mặt nhé', '06:30'], ['mai 8h toi ben khoa coi thi nhe', '08:00'], ['mai 8h toi day coi thi nhe', '08:00'], ['mai luc 8 ruoi toi qua don anh nhe', '08:30']]) assert.equal(gio(cau, ai), ai, cau);
  for (const [cau, ai, dung] of [['Mai 2 rưỡi họp nhé', '02:30', '14:30'], ['Mai 6 rưỡi tối có mặt nhé', '06:30', '18:30'], ['8h toi mai coi thi nhe', '08:00', '20:00']]) assert.equal(gio(cau, ai), dung, cau);
});

test('8h30\' tối mai, 8h30p tối: phút có dấu vẫn nhận buổi; "8h-10h toi phong em" không dấu là tới phòng', () => {
  for (const [cau, gio] of [["8h30' tối mai họp online", '20:30'], ['8h30p tối mai họp online', '20:30'], ['8h30 phút tối nay nhé', '20:30'], ['mai 8h-10h toi phong em hop nhe', '08:00'], ['mai 8h den 10h toi phong 302 hop a nhe', '08:00'], ['8h toi mai hop online nhe', '20:00']]) assert.equal(gioTuChu(cau), gio, cau);
});

test('cả ngày 8h-17h, 8h00/ngày 28/12, 9h:30, Thứ Bẩy, Dạ Mai', () => {
  for (const [cau, gio] of [['Thứ 7 tập huấn cả ngày 8h-17h tại hội trường', '08:00'], ['Thời gian: 8h00/ngày 28/12/2026', '08:00'], ['9h:30 mai họp nhé', '09:30'], ['làm 8h/ngày', null], ['ngày 8 h', null], ['9h: 30 bạn có mặt', '09:00']]) assert.equal(gioTuChu(cau), gio, cau);
  for (const [cau, han] of [['Thứ Bẩy họp khoa', '2026-10-17'], ['thứ bẩy tuần sau 9h họp', '2026-10-24'], ['Dạ Mai 8h họp khoa ạ', '2026-10-13'], ['Họp dời sang Mai nhé cả nhà', '2026-10-13'], ['Gửi Mai bản kế hoạch', null], ['Chuyển sang cô Mai ký', null]]) assert.equal(docNgayGio(cau, T2).han_ngay, han, cau);
  assert.equal(gioTuChu('Tối thứ Bẩy lúc 8h liên hoan'), '20:00');
});

test('"7h30 - 5h chiều" không phải ngày 30/5; "30/12" nhắc vào đầu tháng 1 là của năm vừa qua', () => {
  assert.equal(docNgayGio('Họp hội đồng 7h30 - 5h chiều thứ 5', T2).han_ngay, '2026-10-15');
  assert.equal(docNgayGio('từ 7h15 - 10 giờ thứ 5', T2).han_ngay, '2026-10-15');
  assert.equal(docNgayGio('nộp trước 13-10 nhé', T2).han_ngay, '2026-10-13');
  const dauNam = '2027-01-02T02:00:00Z';
  for (const [cau, han] of [['Nộp báo cáo năm hạn 30/12', '2026-12-30'], ['họp ngày 15 tháng 12', '2026-12-15'], ['họp 1/1', '2027-01-01'], ['nộp trước 30/6', '2027-06-30']]) assert.equal(docNgayGio(cau, dauNam).han_ngay, han, cau);
  assert.equal(boSungHan({ tieu_de: 'Nộp báo cáo năm hạn 30/12', han_ngay: '2026-12-30' }, '', dauNam).han_ngay, '2026-12-30');
});

test('việc nhờ làm ngay trong hôm nay: 30p nữa, 1 tiếng nữa, tí nữa, đang chờ thì giữ hạn hôm nay', () => {
  const han = (chu) => boSungHan({ tieu_de: 'Ký tờ trình mua sắm', han_ngay: '2026-10-12' }, chu, T2).han_ngay;
  for (const cau of ['30p nữa em qua lấy tờ trình, anh ký giúp em nhé', 'Anh ký giúp em trong 1 tiếng nữa nhé', 'Tí nữa em qua lấy tờ trình ạ', 'Chút nữa em qua lấy ạ', 'Anh ký giúp em trong buổi này nhé', 'Thầy đang chờ, anh ký giúp em nhé', 'Anh ký giúp em cái này bh nhé',
    'anh ky giup em trong 1 tieng nua nhe', 'ti nua em qua lay to trinh', 'thay dang cho anh ky giup em']) assert.equal(han(cau), '2026-10-12', cau);
  for (const cau of ['Anh ký giúp em chút ạ', 'Anh dịch giúp em bản tiếng Anh nhé', 'Anh gửi em thêm bản nữa nhé', 'anh giup em ti nhe']) assert.equal(han(cau), null, cau);
  // Ghi số ngày trống không ("họp 12 lúc 9h") vẫn là có nêu ngày: giờ đã qua cũng không đẩy sang mai.
  assert.equal(boSungHan({ tieu_de: 'Họp khoa', han_ngay: '2026-10-12', gio_hen: '09:00' }, 'Họp 12 lúc 9h, anh gửi biên bản giúp em', '2026-10-12T08:00:00Z').han_ngay, '2026-10-12');
});

// Chỉ đúng ngày gửi mới cần tìm chữ trong tin (T2 là ngày 12): ngày khác thì AI đã đọc ra từ đâu đó.
test('số ghi trống không là số của ngày gửi; số đi với giờ, phút, hay số của quý, tổ thì không', () => {
  const co = (chu) => laNgayTrongTin('2026-10-12', chu, { mocGui: T2, laHen: true });
  for (const chu of ['Họp tổ kho sách chuyển sang 12 nhé', 'họp ngày 12 lúc 9h nhé', 'hop to kho sach doi sang 12 nhe']) assert.equal(co(chu), true, chu);
  for (const chu of ['Họp tổ kho sách chuyển thành 12 giờ nhé', 'Họp tổ kho sách lùi 12 phút nhé', 'hop to kho sach luc 12 h nhe', 'Họp tổ 12 anh báo chưa ạ', 'Họp lớp K12 anh nhé']) assert.equal(co(chu), false, chu);
  assert.equal(laNgayTrongTin('2026-10-15', 'Họp tổ kho sách như đã bàn nhé', { mocGui: T2 }), true);
});

test('tin chỉ hỏi lại thì ngày AI đưa là tự đặt, trừ khi tên việc, tiêu đề thư hay tin trước có nêu thời gian', () => {
  const luc = T2, hoi = { noi_dung: 'Anh ơi xong chưa ạ', thoi_diem: luc };
  const co = (o = {}, tin = hoi) => laNgayTrongTin('2026-10-15', [tin], { mocGui: T2, ...o });
  assert.deepEqual([co(), co({ tieuDe: 'Nộp báo cáo trước 15/10' }), co({}, { ...hoi, tieu_de: 'Góp ý hợp đồng trước 15/10' }), co({ tinTruoc: [{ noi_dung: 'Thứ 5 anh nộp giúp em nhé', thoi_diem: luc }] })], [false, true, true, true]);
});

test('AI đưa đúng ngày gửi hay ngày xử lý thì phải có tin nói tới ngày đó, tính theo giờ gửi của từng tin', () => {
  const co = (ngay, tin, o = {}) => laNgayTrongTin(ngay, tin, { mocGui: T2, ...o });
  const nho = 'Anh nộp báo cáo giúp em nhé';
  assert.equal(co('2026-10-13', nho, { bayGio: new Date('2026-10-13T01:00:00Z') }), false, 'tin hôm trước, sáng hôm sau mới xử lý');
  assert.equal(co('2026-10-12', [{ noi_dung: 'Mai anh họp khoa nhé', thoi_diem: '2026-10-11T02:00:00Z' }, { noi_dung: 'Phòng 302 ạ', thoi_diem: T2 }], { laHen: true }), true, '"mai" của tin gửi hôm qua');
  assert.deepEqual([co('2026-10-12', nho), co('2026-10-12', nho, { tieuDe: 'Nộp báo cáo ngày 12/10' }), co('2026-10-12', nho, { tieuDe: 'Nộp báo cáo trong hôm nay' })], [false, true, true]);
  const truoc = (noi_dung) => ({ laHen: true, tinTruoc: [{ noi_dung, thoi_diem: '2026-10-10T02:00:00Z' }] });
  assert.deepEqual([co('2026-10-12', 'ok anh, 14h nhé', truoc('Thứ 2 họp được không anh')), co('2026-10-12', 'ok anh, 14h nhé', truoc('Họp ngày 12 được không anh')), co('2026-10-12', 'ok anh, 14h nhé', truoc('Phòng họp 12 người được không anh'))], [true, true, false]);
});

test('tin chỉ đáp "vâng ạ" thì ngày nằm ở tin trước gửi trong chính ngày đó; tin đã tự nêu lúc khác thì tin trước không tính', () => {
  const co = (chu, lucTruoc) => laNgayTrongTin('2026-10-12', chu, { mocGui: T2, tinTruoc: [{ noi_dung: 'Báo cáo chiều anh gửi em nhé', thoi_diem: lucTruoc }] });
  assert.deepEqual([co('Vâng ạ, em cảm ơn anh', '2026-10-12T00:30:00Z'), co('Vâng ạ, em cảm ơn anh', '2026-10-11T00:30:00Z'), co('Thứ 6 anh gửi cũng được ạ', '2026-10-12T00:30:00Z')], [true, false, false]);
});

test('tên thứ của chính ngày gửi: "trong thứ 2 này" gửi vào thứ Hai là hôm nay', () => {
  const co = (chu, o = {}) => laNgayTrongTin('2026-10-12', chu, { mocGui: T2, ...o });
  for (const chu of ['Anh nộp trong thứ 2 này giúp em nhé', 'thu 2 nay anh nop giup em', 'Thứ hai này họp khoa nhé anh', 'T2 này anh nộp giúp em nhé']) assert.equal(co(chu), true, chu);
  for (const chu of ['Thứ 3 anh nộp giúp em nhé', 'Anh thu hai khoản giúp em nhé', 'Thứ 2 tuần sau anh nộp giúp em nhé', 'thu 2 tuan truoc em gui anh roi']) assert.equal(co(chu), false, chu);
});

test('tin có nhắc giờ này không: đọc ra giờ khác thì không, có số mà không đọc ra giờ nào thì tin AI', () => {
  assert.deepEqual([nhacGio('Họp 14h nhé', '14:00'), nhacGio('Họp 9h nhé', '14:00'), nhacGio('Họp 2pm nhé', '14:00'), nhacGio('Họp như đã bàn nhé', '14:00')], [true, false, true, false]);
});

test('"gửi luôn", "nộp liền" là cần ngay với việc phải làm, không phải với cuộc họp', () => {
  assert.deepEqual([canNgay('Anh gửi luôn giúp em nhé'), canNgay('Em gửi luôn link họp nhé', true), canNgay('Họp gấp nhé anh', true)], [true, false, true]);
});

test('việc phải làm có giờ mà không nêu ngày là hôm nay; cuộc họp chỉ nói giờ mới thì chưa phải', () => {
  const co = (chu, gio, o = {}) => laNgayTrongTin('2026-10-12', chu, { mocGui: T2, gio, ...o });
  assert.deepEqual([co('Anh gửi em trước 17h nhé', '17:00'), co('Anh gửi em trước 17h nhé', '09:00'), co('Hạn nộp chuyển sang 17h anh nhé', '17:00'), co('Anh họp lúc 17h nhé', '17:00', { laHen: true })], [true, false, false, false]);
  assert.deepEqual([co('Chiều họp nhé, 14h ạ', '14:00', { laHen: true, aiDua: false }), co('Họp mai dời lên chiều nhé', null, { laHen: true }), co('Họp dời sang chiều nhé', null, { laHen: true })], [true, true, false]);
  assert.deepEqual([co('Họp mai dời sang chiều nhé', null, { laHen: true }), co('Họp mai dời sang chiều nhé', null, { laHen: true, aiDua: false }), co('Họp nhóm 3h chiều nhé', '15:00', { laHen: true })], [true, false, false]);
});

test('"mai", "31/12" ghi trong tên: giữ năm AI đọc ra khi cùng ngày tháng, không giữ khi tên ghi rõ năm', () => {
  const han = (tieu_de, han_ngay) => boSungHan({ tieu_de, han_ngay }, '', '2027-01-20T02:00:00Z').han_ngay;
  assert.equal(han('Giải ngân kinh phí đề tài trước 31/12', '2027-12-31'), '2027-12-31');
  assert.equal(han('Giải ngân kinh phí đề tài trước 31/12/2026', '2027-12-31'), '2026-12-31');
  assert.equal(han('Giải ngân kinh phí đề tài trước 31/12', '2027-12-30'), '2026-12-31');
});

test('"Thầy ơi Mai 8h họp" là ngày mai', () => {
  assert.equal(docNgayGio('Thầy ơi Mai 8h họp khoa nhé', T2).han_ngay, '2026-10-13');
});

test('giờ đã qua mà tin chỉ có "lát em gửi địa chỉ" thì vẫn là sáng mai', () => {
  const v = { tieu_de: 'Có mặt ở sân trường', han_ngay: '2026-10-12', gio_hen: '07:00' };
  assert.equal(boSungHan(v, 'mọi người có mặt 7h nhé, lát em gửi địa chỉ', '2026-10-12T14:00:00Z').han_ngay, '2026-10-13');
});

test('thư trả lời: chỉ đọc ngày giờ ở phần mới viết, không lấy lúc gửi thư cũ', () => {
  const VIET = 'Dạ em gửi anh bản sửa ạ.\r\n\r\nVào Th 5, 24 thg 12, 2026 vào lúc 14:05 Lan Lê <\r\nlan@vi-du.vn> đã viết:\r\n\r\n> Anh gửi giúp em trước 17h ngày 25/12 nhé';
  const ANH = 'Em nhận được rồi ạ.\n\nOn Thu, Dec 24, 2026 at 2:05 PM Lan Le <lan@vi-du.vn> wrote:\n> Họp 9h ngày 28/12';
  const OUTLOOK = 'Anh ký giúp em nhé.\r\n\r\n________________________________\r\nFrom: Lan Le <lan@vi-du.vn>\r\nSent: 24 December 2026 14:05\r\nTo: An\r\nSubject: Du toan\r\n\r\nHạn 30/12';
  assert.equal(chuMoi({ noi_dung: VIET }), 'Dạ em gửi anh bản sửa ạ.');
  // Ứng dụng thư trên điện thoại ghi năm hai số.
  assert.equal(chuMoi({ nguon: 'gmail', noi_dung: 'Dạ em nhận được rồi ạ.\n\n-------- Original message --------\nFrom: Lan Le <lan@vi-du.vn>\nDate: 12/24/26 2:05 PM (GMT+07:00)\nTo: An\nSubject: Du toan\n\nHạn 30/12' }).split('\n')[0], 'Dạ em nhận được rồi ạ.');
  assert.doesNotMatch(chuMoi({ nguon: 'gmail', noi_dung: 'Dạ em nhận được rồi ạ.\n\nFrom: Lan Le <lan@vi-du.vn>\nDate: 12/24/26 2:05 PM (GMT+07:00)\nTo: An\n\nHạn 30/12' }), /2:05|30\/12/);
  assert.equal(chuMoi({ noi_dung: ANH }), 'Em nhận được rồi ạ.');
  assert.equal(chuMoi({ noi_dung: OUTLOOK }), 'Anh ký giúp em nhé.');
  // Thư chuyển tiếp: nội dung chính nằm ở phần trích nên giữ, chỉ bỏ dòng ghi lúc gửi; đoạn trích sâu hơn bên trong thì bỏ.
  const CHUYEN = 'Anh xem giúp em.\n\n---------- Forwarded message ---------\nTừ: Lan Lê <lan@vi-du.vn>\nDate: Th 5, 24 thg 12, 2026 vào lúc 14:05\nSubject: Mời họp\n\nMời anh họp lúc 9h ngày 29/12.\n\nVào Th 4, 23 thg 12, 2026 vào lúc 08:43 An <an@vi-du.vn> đã viết:\n> họp 15h ngày 25/12';
  assert.match(chuMoi({ noi_dung: CHUYEN }), /9h ngày 29\/12/);
  assert.doesNotMatch(chuMoi({ noi_dung: CHUYEN }), /14:05|08:43|15h/);
  assert.match(chuMoi({ tieu_de: 'Fwd: Mời họp', noi_dung: OUTLOOK }), /Hạn 30\/12/);
  assert.doesNotMatch(chuMoi({ tieu_de: 'FW: Mời họp', noi_dung: OUTLOOK }), /14:05/);
  // Cả thư chỉ có đoạn trích thì đọc đoạn trích. Tin thường, và thông báo có dòng "Từ", "Ngày" thì giữ nguyên.
  assert.match(chuMoi({ noi_dung: 'Vào Th 5, 24 thg 12, 2026 vào lúc 14:05 Lan <lan@vi-du.vn> đã viết:\n> họp 9h ngày 28/12' }), /9h ngày 28\/12/);
  for (const chu of ['Từ: 28/12\nNgày: 30/12 nghỉ', 'Vào thứ 5 anh họp lúc 9h nhé\nem Lan', 'Họp 9h\n- nội dung 1\n- nội dung 2']) assert.equal(chuMoi({ noi_dung: chu }), chu);
  assert.equal(chuMoi({}), '');
  assert.equal(boSungHan({ tieu_de: 'Gửi bản sửa' }, chuMoi({ noi_dung: VIET }), '2026-12-25T03:00:00Z').han_ngay ?? null, null);
});

// Hỏi "Hôm nào họp được ạ" thì người ta trả lời ngay bằng "Ngày 29/12 em nhé", "Vào thứ 5 nhé": cùng chữ mở đầu với dòng đầu đoạn trích.
test('thư trả lời: dòng mới viết mở đầu bằng "Ngày", "Vào", "On" được giữ, đoạn trích vẫn bị bỏ', () => {
  const DAU = {
    'Gmail tiếng Việt': 'Vào Th 5, 24 thg 12, 2026 vào lúc 14:05 An <an@vi-du.vn> đã viết:',
    'Gmail tiếng Việt, tên dài nên xuống dòng': 'Vào Th 5, 24 thg 12, 2026 vào lúc 14:05 Phòng Đọc Thư Viện Lớn <\nphongdoc@vi-du.vn> đã viết:',
    'Gmail tiếng Anh': 'On Thu, Dec 24, 2026 at 2:05 PM An <an@vi-du.vn> wrote:',
    'Apple Mail': 'Vào 24 thg 12, 2026, lúc 14:05, An <an@vi-du.vn> đã viết:',
    'Thunderbird, năm hai chữ số': 'On 12/24/26 2:05 PM, An wrote:',
    'chỉ có ngày và địa chỉ thư': 'On December 24, 2026, An <an@vi-du.vn> wrote:',
    'Outlook tiếng Anh': 'From: An <an@vi-du.vn>\nSent: Thursday, December 24, 2026 2:05 PM\nTo: Lan\nSubject: Lich hop',
    'Outlook tiếng Việt': 'Từ: An <an@vi-du.vn>\nĐã gửi: Thứ Năm, 24 Tháng Mười Hai 2026 2:05 CH\nĐến: Lan',
  };
  for (const [ten, dau] of Object.entries(DAU)) {
    for (const moi of ['Ngày 29/12 lúc 9h em nhé.', 'Vào thứ 5 lúc 9h em nhé.', 'Chị bận mất rồi.\nVào ngày 29/12 em nhé.', 'On Monday 28/12 at 9am please.', 'Ngày 29/12/2026 lúc 9:00 em nhé.', 'Ngày 29/12 em nhé.\nLan']) {
      for (const noi of ['\n\n', '\n']) {
        const chu = `${moi}${noi}${dau}\n\n${ten.startsWith('Outlook') ? '' : '> '}Hôm nào chị họp được ạ`;
        assert.equal(chuMoi({ noi_dung: chu }), moi, `${ten}: ${JSON.stringify(chu)}`);
      }
    }
  }
  // Câu thường có chữ "đã viết", thông báo có dòng "Từ", "Ngày" không phải đầu đoạn trích.
  for (const chu of ['Ngày 29/12 họp lúc 9:00.\nNội dung như anh Bình đã viết:\n- Chốt danh mục', 'Ngày 29/12/2026 lúc 9:00 em nhé.\n\nPhần còn lại như anh Bình đã viết:\n- Chốt danh mục', 'Vào ngày 29/12/2026 tổ kho họp, nội dung như anh Bình đã viết:\n- Chốt danh mục', 'Từ: phòng đọc (phongdoc@vi-du.vn)\nNgày: 29/12 lúc 9h họp giao ban', 'Từ: phòng đọc\nĐã gửi: 29/12']) {
    assert.equal(chuMoi({ noi_dung: chu }), chu);
  }
});

test('thư trả lời xen giữa các dòng trích: giữ dòng mới viết, bỏ dòng mở đầu bằng ">"', () => {
  const DAU = 'Vào Th 5, 24 thg 12, 2026 vào lúc 14:05 An <an@vi-du.vn> đã viết:';
  assert.equal(chuMoi({ noi_dung: `Chị trả lời bên dưới nhé.\r\n\r\n${DAU}\r\n\r\n> Họp hôm nào ạ, em đang để 5/1 lúc 14h\r\nNgày 29/12 em nhé\r\n>\r\n> Họp phòng nào ạ\r\n\r\nPhòng 501` }), 'Chị trả lời bên dưới nhé.\nNgày 29/12 em nhé\nPhòng 501');
  assert.equal(chuMoi({ noi_dung: `${DAU}\n> Họp hôm nào ạ\nNgày 29/12 em nhé` }), 'Ngày 29/12 em nhé', 'phần đầu để trống');
  // Outlook trích thư cũ không đánh dấu: dòng ">" sâu bên trong là của thư cũ hơn, không được coi phần còn lại là chữ mới.
  assert.equal(chuMoi({ noi_dung: `Chị đồng ý nhé.\n\nFrom: An <an@vi-du.vn>\nSent: Thursday, December 24, 2026 2:05 PM\nTo: Lan\n\nEm để lịch họp 5/1 lúc 14h ạ.\n\n${DAU}\n> Họp hôm nào ạ` }), 'Chị đồng ý nhé.');
});

test('tin Zalo, tin Telegram không có đoạn trích thư: giữ nguyên văn', () => {
  const chu = 'Vào Th 5, 24 thg 12, 2026 vào lúc 14:05 An <an@vi-du.vn> đã viết:\n> Họp 9h ngày 29/12\nchị xem thư này nhé';
  for (const nguon of ['zalo', 'telegram', 'api', 'hop']) assert.equal(chuMoi({ nguon, noi_dung: chu }), chu);
  assert.equal(chuMoi({ nguon: 'gmail', noi_dung: chu }), 'chị xem thư này nhé');
});

test('chuỗi rất dài đọc xong ngay: chữ liền không dấu cách, khoảng trắng dài', () => {
  for (const chu of ['a'.repeat(80000), 'ấ'.repeat(80000), `8h${' '.repeat(80000)}x`, `8h${' \n'.repeat(40000)}x`, `Mai${' '.repeat(80000)}`, '8 '.repeat(40000), 'thứ '.repeat(20000), 'tối '.repeat(20000), '8h '.repeat(26000), '8-'.repeat(40000), '1/'.repeat(40000), 'chiều '.repeat(16000), 'chieu '.repeat(16000), 'đổi a b '.repeat(10000), 'ngày 1 '.repeat(12000), `đổi ${'ab '.repeat(27000)}`]) {
    const luc = performance.now();
    docNgayGio(chu, T2);
    for (const laHen of [true, false]) laNgayTrongTin('2026-10-12', chu, { mocGui: T2, laHen, gio: '09:00' });
    chuMoi({ noi_dung: chu });
    assert.ok(performance.now() - luc < 1000, `${JSON.stringify(chu.slice(0, 12))}: ${Math.round(performance.now() - luc)} ms`);
  }
});
