import test from 'node:test';
import assert from 'node:assert/strict';
import { boSungHan, docNgayGio, gioTuChu, ngayChoGio } from '../src/ngay-viet.js';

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
});

test('chữ bắt đầu bằng "h" đứng sau một số không phải là giờ: "thứ 3 họp" không phải 3h', () => {
  for (const chu of ['Sáng thứ 3 họp khoa nhé', 'Chiều thứ 7 hẹn gặp thầy', 'Sáng 4/1 họp khoa nhé', 'mời 3 học viên', 'gửi 2 hồ sơ', 'còn 5 hôm nữa', '2hs vắng']) assert.equal(gioTuChu(chu), null, chu);
  for (const [chu, gio] of [['9h sáng thứ 3 họp', '09:00'], ['thứ 3 họp lúc 9h', '09:00'], ['Sáng 4/1 8h30 họp', '08:30'], ['thứ 3 giờ họp là 14h', '14:00'], ['28/12 giờ họp vẫn là 9h', '09:00'], ['8hsáng họp', '08:00'], ['7htối họp', '19:00'], ['3 h chiều', '15:00'], ['9-10h họp', '10:00']]) assert.equal(gioTuChu(chu), gio, chu);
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
    'sinh viên năm thứ 3 cần nộp', 'gửi bên thứ ba rà', 'nhắc lần thứ hai',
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
