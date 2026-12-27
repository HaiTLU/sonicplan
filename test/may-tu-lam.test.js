// Ba bước máy tự làm rồi báo, mỗi việc một nút Hoàn tác (người dùng quyết 26/12/2026): xếp dự án, gộp tin trùng, đóng việc khi người nhờ xác nhận.
// Chạy: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { d1, dungCsdl } from './csdl-thu.js';
import { cauXacNhan, dongViecMay, chuaChac, hopTenViec } from '../src/may-tu-lam.js';
import { dsDeXuat, hoanTacMayLam } from '../src/de-xuat-tro-ly.js';
import { apDungTraLoi } from '../src/hoi-y-kien.js';
import { suaViec } from '../src/api/viec.js';
import { xuLyDeXuatTroLy } from '../src/api/de-xuat-tro-ly.js';
import { docCaiDat, ghiCaiDat } from '../src/hop-tin.js';
import { maHoa } from '../src/ma-hoa.js';
import { CAC_TAC_VU, tinViecMoi } from '../src/tac-vu.js';
import { apDungNutViec, biMatWebhook, nhanWebhook } from '../src/telegram.js';
import { duAnCuaCuoc, tachViecChoToChuc } from '../src/viec.js';
import { ngayVN, congNgay } from '../src/tien-ich.js';
import { GHI_HAN_CHOT } from '../src/viec-qua-gio.js';

const loai = (chu) => cauXacNhan(chu)?.loai ?? null;

test('câu xác nhận: cả tin chỉ có lời xác nhận, chào và cảm ơn', () => {
  for (const c of ['em nhận được rồi ạ', 'Em nhận được file rồi ạ, em cảm ơn anh', 'vâng em nhận được rồi ạ em cảm ơn anh nhiều', 'Chị nhận đủ rồi nhé', 'Dạ em đã nhận được danh sách ạ. Em cảm ơn anh!', 'e nhận đc rồi ạ',
    'Bên em đã nhận được hồ sơ của anh ạ', 'Đủ rồi ạ, cảm ơn anh', 'Em nhận được bản cứng rồi nha anh']) assert.equal(loai(c), 'nhan', c);
  for (const c of ['em thấy rồi ạ', 'okie c thấy rồi nhé', 'Em vào được rồi ạ. Em cảm ơn anh', 'dạ em mở được file rồi ạ']) assert.equal(loai(c), 'thay', c);
  for (const c of ['Em nhận được file rồi ạ. Việc kia xong rồi ạ', 'Em nhận được file rồi ạ. Việc này xong rồi ạ']) assert.equal(loai(c), null, 'hai lời xác nhận: không rõ lời nào nói về việc nào');
  for (const c of ['Việc này xong rồi em nhé', 'Thế là xong rồi ạ, cảm ơn anh', 'vụ đó xong rồi nhé']) assert.equal(loai(c), 'xong', c);
  assert.equal(cauXacNhan('Dạ vâng ạ, em nhận được file rồi ạ, em cảm ơn anh').cau, 'em nhận được file rồi ạ');
});

test('câu xác nhận: thư có lời chào, chữ ký và phần trích thư cũ', () => {
  assert.deepEqual(cauXacNhan('Nam thân\r\nTôi đã nhận được rồi\r\nThân\r\nTrần Văn Minh\r\n\r\nOn Wed, Dec 9, 2026 at 10:14 PM Nam <nam@vidu.vn> wrote:\r\n\r\n> Kính gửi thầy,\r\n> Em gửi thầy đề cương, thầy xem giúp em ạ?'), { cau: 'Tôi đã nhận được rồi', loai: 'nhan' });
  assert.equal(loai('Kính gửi anh Nam,\n\nEm đã nhận được hợp đồng ạ.\nEm cảm ơn anh.\n\nTrân trọng,\nHoa\nPhòng Kế toán\n\nVào Thứ 5, 17 thg 12, 2026 vào lúc 09:51 Nam <\nnam@vidu.vn> đã viết:\n> Gửi chị hợp đồng'), 'nhan');
  assert.equal(loai('Em đã nhận được ạ.\n\n-- \nHoa\nĐiện thoại: 0900000000'), 'nhan');
});

test('câu xác nhận: nêu món đồ nào thì trả kèm món đó, chữ gọi chung thì không; món ngoài danh sách chỉ nhận khi nơi gọi sẽ đối chiếu với tên việc', () => {
  const vat = (chu, o) => { const x = cauXacNhan(chu, o); return x && (x.vat ?? ''); };
  for (const [chu, mon] of [['Chị nhận được hợp đồng rồi nhé', 'hợp đồng'], ['Bên em đã nhận được hồ sơ của anh ạ', 'hồ sơ'], ['Chị nhận được bản scan rồi nhé', 'bản scan'], ['Chị thấy danh sách rồi nhé', 'danh sách'],
    ['Em nhận được file rồi ạ', ''], ['Em nhận được tài liệu anh gửi rồi ạ', ''], ['dạ em mở được link rồi ạ', ''], ['Chị nhận được rồi nhé', '']]) assert.equal(vat(chu), mon, chu);
  for (const [chu, mon] of [['Em nhận được danh mục sách mới rồi ạ, em cảm ơn anh', 'danh mục sách mới'], ['Đã nhận được danh mục sách mới của em, cảm ơn em', 'danh mục sách mới'], ['Hồ sơ mở lớp chị nhận được rồi nhé', 'hồ sơ mở lớp'],
    ['Chị nhận được hợp đồng rồi nhé', 'hợp đồng'], ['Chị nhận được rồi nhé', '']]) assert.equal(vat(chu, { vatLa: true }), mon, chu);
  for (const c of ['Em nhận được danh mục sách mới rồi ạ', 'Hồ sơ mở lớp chị nhận được rồi nhé']) assert.equal(cauXacNhan(c), null, c);
  for (const c of ['Chị xem được kế hoạch mới rồi nhé', 'Em nhận được danh mục sách mới rồi nhưng thiếu trang 3', 'Khi nhận được danh mục sách mới em báo anh', 'Nhận được danh mục sách mới rồi em báo anh nhé', 'Em chưa nhận được danh mục sách mới ạ',
    'Em nhận được sách rồi ạ', 'Hồ sơ mở lớp anh nhận được rồi ạ']) assert.equal(cauXacNhan(c, { vatLa: true }), null, c);
});

// "Anh nhận được file rồi ạ" là người dưới nói với người nghe. "Cô nhận được rồi em ạ" thì vẫn là lời của cô.
test('câu xác nhận: người nói "ạ" mà chủ ngữ là "anh", "chị", "thầy" thì đó là người nghe', () => {
  for (const c of ['Anh nhận được file rồi ạ', 'Thầy đã nhận được hồ sơ ạ', 'A nhận được rồi a', 'chị thấy rồi ạ']) assert.equal(loai(c), null, c);
  for (const c of ['Cô nhận được rồi em ạ', 'Anh nhận được file rồi nhé', 'Ok a, e nhận được rồi a']) assert.equal(loai(c), 'nhan', c);
});

const CHUYEN_TIEP = 'Cô nhận được rồi nhé.\n\nFrom: Bình <binh@vi-du.vn>\nSent: Thursday, December 24, 2026 2:05 PM\nTo: Hoa\n\nHợp đồng thiếu trang 3, nhờ gửi lại.';
test('câu xác nhận: phần còn lại của tin (dưới lời kết thư, dưới dòng kẻ, xen giữa đoạn trích, trong lời chào) có nói thêm thì không tính', () => {
  const TRICH = '\n\nVào Th 5, 24 thg 12, 2026 vào lúc 14:05 An <an@vi-du.vn> đã viết:\n> Em gửi hợp đồng và phụ lục';
  for (const c of ['Em đã nhận được ạ.\nTrân trọng cảm ơn!\nAnh bổ sung giúp em trang 3 còn thiếu nhé.', 'Em nhận được rồi ạ. Trân trọng. Anh gửi thêm phụ lục giúp em nhé.', 'Em đã nhận được ạ.\n\n-- \nLan\nThư viện cần thêm 2 bản nữa',
    'Em đã nhận được hợp đồng ạ.\n\nTrân trọng,\nLan\n\nTB: Hợp đồng thiếu chữ ký trang 3, anh gửi lại giúp em.', 'Em đã nhận được ạ.\nTrân trọng,\nLan\nPhòng em mai mới mở cửa', 'Em đã nhận được ạ.\nTrân trọng,\nLan\nThư viện Trường mai mới mở cửa ạ', 'Em đã nhận được ạ.\nTrân trọng,\nLan\nGỬI LẠI TRANG 3',
    'Em đã nhận được ạ.\nTừ trang 5 trở đi bị mất chữ, anh gửi lại giúp em nhé.\nTrân trọng,\nLan - lan@vi-du.vn', 'Em đã nhận được bản scan ạ.\nVào thứ 5 anh gửi em bản cứng nhé.\nTrân trọng,\nLan - lan@vi-du.vn',
    'Em nhận được rồi ạ.\n-----\nAnh gửi lại trang 3 giúp em', 'Em nhận được rồi ạ.\n_____\nCòn thiếu phụ lục nhé anh', `Em nhận được rồi ạ.${TRICH}\nPhụ lục thì em chưa thấy ạ`, 'Em nhận được rồi ạ.\n> Anh gửi hợp đồng và phụ lục\nPhụ lục thì em chưa thấy ạ',
    'Em chào thầy em cần bản gốc ạ. Em nhận được bản scan rồi ạ', 'Thưa thầy còn thiếu chữ ký ạ, em nhận được hợp đồng rồi ạ', 'Chào anh em chưa thấy phụ lục. Em nhận được hợp đồng rồi ạ.', 'Chào anh file nhòe quá ạ. Em nhận được rồi ạ',
    'Trang 3 trắng em ơi. Chị nhận được rồi nhé', 'Lỗi em ơi, chị nhận được file rồi nhé', 'Kính gửi anh Nam còn phụ lục ạ, em nhận được hợp đồng rồi ạ',
    '---------- Forwarded message ---------\nTừ: Lan <lan@vi-du.vn>\nDate: Th 5, 24 thg 12, 2026 vào lúc 14:05\nSubject: Re: Hợp đồng\nTo: Hoa <hoa@vi-du.vn>\n\nEm nhận được rồi ạ']) assert.equal(loai(c), null, c);
  for (const c of ['Kính gửi Trung tâm Thông tin thư viện,\nEm đã nhận được ạ.\nTrân trọng,\nThS. Trần Thị Lan\nChuyên viên Phòng Đọc | Thư viện\nĐịa chỉ: Số 1 đường Hoa Sen\nĐT: 0900 000 000 - Email: lan@vi-du.vn\nĐã gửi từ iPhone của tôi',
    `Dear anh Nam,\nEm nhận được rồi ạ.${TRICH}`, 'Chào chị Lan, em nhận được rồi ạ', 'anh nam ơi, em nhận được rồi ạ', 'Chào cả nhà. Em nhận được rồi ạ. Trân trọng, Lan', 'Em đã nhận được ạ.\n-----Original Message-----\nFrom: An <an@vi-du.vn>\nSent: Thursday, December 24, 2026 2:05 PM\nTo: Lan\n\nEm gửi hợp đồng ạ']) assert.equal(loai(c), 'nhan', c);
  const zalo = 'Em đã nhận được ạ.\nNgày 24/12/2026 lúc 9:00 anh Bình đã viết:\n- Hợp đồng sai số tiền';
  assert.deepEqual([loai(zalo), cauXacNhan(zalo, { nguon: 'zalo' })], ['nhan', null], 'tin Zalo không có đoạn trích thư');
  assert.deepEqual(['Re: Hợp đồng', 'Fwd: Hợp đồng', 'FW: Hợp đồng'].map((tieuDe) => cauXacNhan(CHUYEN_TIEP, { tieuDe })?.loai), ['nhan', undefined, undefined], 'thư chuyển tiếp thì phần chuyển tiếp cũng là lời nhắn');
});

// Phần lớn "xong rồi" của người khác là nói phần việc của họ.
test('câu xác nhận: câu của việc khác, câu hỏi, câu nhờ thêm, nhận một phần thì không tính', () => {
  for (const c of ['E xong rồi nhé ạ', 'Chị xử lý xong rồi nha!', 'Xong rồi chú gắn thẻ vào nhé', 'dạ được rồi ạ', 'ok rồi ạ', 'vâng ạ', 'ok a', 'đúng rồi ạ', 'dạ vâng em cảm ơn anh', '',
    'Thầy nhận được rồi chứ?', 'em nhận được rồi ạ?', 'em chưa nhận được ạ', 'chị ko nhận được thêm thông tin nào', 'Em nhận được phần đầu rồi ạ', 'em nhận được rồi ạ, còn danh sách lớp B anh gửi nốt nhé', 'em nhận được rồi nhưng thiếu trang 3',
    'anh gọi cho thư viện báo mình đã nhận được thư và xác nhận lịch nhé ạ', 'Em nhận được yêu cầu của anh rồi ạ', 'Em nhận được thông tin từ chị Lan là anh trông kho', 'Anh nhận rồi cất giúp em với nhé', 'em nhận việc này rồi ạ',
    'Sách hôm qua a gửi em nhận rồi nhỉ,\nmai qua thư viện em mang giúp a 1 cuốn nhé', 'Em gửi tờ trình rồi ạ, anh rà giúp em', 'Em đã gửi lại bản sửa rồi ạ', 'kệ cuối xong rồi bên em cần 1 cái ảnh chụp, anh chụp giúp em nhé',
    'Chúng tôi đã nhận được thư của bạn.\nTrân trọng và cảm ơn.\nThư viện', 'Tổ kho đã nhận được thông tin và sẽ cử người đến.', 'Thư viện đã nhận được lịch và xác nhận mở cửa.', 'Tổ kho đã nhận được thư mời. Do bận kiểm kê nên xin không tham dự.',
    'Gửi tệp: anh-ke-sach.jpg\nBình: Có gì anh giúp em nha | Tôi: xong rồi e nhé | Bình: em thấy rồi ạ', 'em thấy rồi nhưng bấm vào vẫn lỗi ạ', 'ảnh trong thư a là đủ rồi đấy, a gửi thêm nhé']) assert.equal(loai(c), null, c);
});

test('câu xác nhận dài bất thường không treo máy', () => {
  for (const c of ['em nhận được rồi ạ '.repeat(5000), `${'\nVào '.repeat(20000)}x`, 'a '.repeat(40000), `On ${'x'.repeat(80000)}`, `cảm ơn${' anh'.repeat(110)} x`, `em nhận được rồi${' a'.repeat(200)} x`,
    `em nhận được rồi${' em cảm ơn'.repeat(45)} x`, `dear${' anh'.repeat(110)} x`, `em đã nhận được${' a'.repeat(230)} x`, `${'a '.repeat(230)}nhận được rồi x`, `em nhận được rồi\nThân\n${'A'.repeat(450)} x`, `em nhận được rồi${'.\n \t'.repeat(110)}x`]) {
    const tu = performance.now();
    cauXacNhan(c);
    cauXacNhan(c, { vatLa: true });
    assert.ok(performance.now() - tu < 200, c.slice(0, 20));
  }
});

test('loại câu phải hợp với tên việc: "nhận được rồi" chỉ đóng việc gửi, trả, báo', () => {
  for (const t of ['Gửi danh sách lớp A cho chị Hoa', '[Zalo] Trả lời thư của chị Hoa', 'Cung cấp số liệu mượn sách', 'Soạn công văn rồi gửi chị Hoa', 'Báo chị Hoa sau khi ký xong']) assert.equal(hopTenViec('nhan', t), true, t);
  for (const t of ['Rà soát phiếu nhập chị Hoa gửi', 'Kiểm tra lại mẫu phiếu trước khi gửi nhà sách', 'Theo dõi ý kiến chị Hoa', 'Nhờ chị Hoa gửi số liệu', 'Giao Dũng gửi báo cáo', 'Rà soát hồ sơ và báo cáo của chị Hoa']) assert.equal(hopTenViec('nhan', t), false, t);
  for (const t of ['Gửi danh mục cho chị Hoa duyệt rồi đặt mua', 'Gửi danh mục cho chị Hoa duyệt rồi báo kho', 'Gửi chị Hoa hồ sơ, sau đó đặt lịch họp', 'Soạn công văn rồi gửi chị Hoa rồi lưu hồ sơ']) for (const loaiCau of ['nhan', 'thay']) assert.equal(hopTenViec(loaiCau, t), false, `${t}: gửi xong còn bước nữa`);
  assert.equal(hopTenViec('thay', 'Mở quyền truy cập web cho Dũng'), true);
  assert.equal(hopTenViec('thay', 'Gửi lại đường dẫn cho Dũng'), true);
  for (const t of ['Rà soát danh mục', 'Kiểm tra số liệu mượn sách giúp chị Hoa', 'Cập nhật số liệu mượn sách']) assert.equal(hopTenViec('thay', t), false, `${t}: mới mở được tệp, việc chưa làm`);
  assert.equal(hopTenViec('xong', 'Rà soát danh mục'), true);
});

test('"xem được rồi" mới là mở được tệp: việc sửa, xử lý tài liệu và việc gửi bản giấy thì chưa đủ chắc để đóng', () => {
  const chac = (ten, chu) => { const x = cauXacNhan(chu); return hopTenViec(x.loai, ten, x.vat) && !chuaChac(x.loai, ten, x.cau); };
  for (const t of ['Sửa lỗi đăng nhập giúp cô Hoa', 'Xử lý lỗi trang mượn sách', 'Tạo tài khoản thư viện cho cô Hoa', 'Đổi mật khẩu web cho Dũng', 'Thêm cô Hoa vào nhóm Drive', 'Hỗ trợ cô Hoa vào thư mục chung', 'Mở quyền truy cập web cho Dũng', 'Khôi phục tệp cho cô Hoa', 'Sửa hợp đồng rồi gửi cô Hoa']) assert.equal(chac(t, 'Cô xem được rồi nhé'), true, t);
  for (const t of ['Sửa hợp đồng cho cô Hoa', 'Sửa danh sách lớp A theo góp ý', 'Xử lý đơn của cô Hoa', 'Đổi lịch trực giúp cô Hoa', 'Thêm hai mục vào báo cáo', 'Hỗ trợ cô Hoa soạn báo cáo', 'Tạo danh sách lớp A']) assert.equal(chac(t, 'Cô xem được rồi nhé'), false, t);
  for (const c of ['Cô nhận được file rồi nhé', 'Cô xem được link rồi nhé', 'Cô nhận được tệp rồi nhé', 'Cô xem được rồi nhé', 'Cô mở được rồi nhé', 'Cô tải được rồi nhé', 'Cô xem đc rồi nhé', 'Cô mở dc rồi nhé', 'Cô vào được rồi nhé']) {
    for (const t of ['Gửi bản cứng hợp đồng cho cô Hoa', 'Gửi hợp đồng bản giấy cho cô Hoa', 'Gửi hợp đồng bản in cho cô Hoa', 'Gửi hợp đồng bản chính cho cô Hoa', 'Gửi hồ sơ giấy cho cô Hoa', 'Gửi hợp đồng có dấu đỏ cho cô Hoa', 'Gửi văn bản gốc cho cô Hoa']) assert.equal(chac(t, c), false, `${t} | ${c}`);
    for (const t of ['Gửi hợp đồng cho cô Hoa', 'Gửi văn bản chính thức cho cô Hoa']) assert.equal(chac(t, c), true, `${t} | ${c}`);
  }
  for (const c of ['Cô nhận được bản cứng rồi nhé', 'Cô nhận được rồi nhé']) assert.equal(chac('Gửi bản cứng hợp đồng cho cô Hoa', c), true, c);
});

test('câu nêu món đồ thì tên việc phải có đúng món đó, và chỉ có món đó', () => {
  for (const [ten, vat] of [['Gửi hợp đồng bản cứng cho chị Hoa', 'bản cứng'], ['Gửi báo cáo tháng 12 cho chị Hoa', 'báo cáo'], ['Gửi danh sách khóa hè cho chị Hoa', 'danh sách khoá hè'], ['Soạn công văn và gửi chị Hoa', 'công văn'], ['Gửi phiếu mượn và phiếu trả cho chị Hoa', 'phiếu mượn và phiếu trả']]) assert.equal(hopTenViec('nhan', ten, vat), true, `${ten} | ${vat}`);
  for (const [ten, vat] of [['Gửi hợp đồng bản cứng cho chị Hoa', 'bản scan'], ['Gửi báo cáo tháng 12 cho chị Hoa', 'hợp đồng'], ['Gửi báo cáo tiến độ cho chị Hoa', 'tiền'], ['Gửi danh sách khóa hè', 'danh sách khóa hè cũ'], ['Gửi hợp đồng và phụ lục cho chị Hoa', 'hợp đồng'],
    ['Gửi phiếu mượn, phiếu trả cho chị Hoa', 'phiếu mượn'], ['Rà soát hợp đồng chị Hoa gửi', 'hợp đồng']]) assert.equal(hopTenViec('nhan', ten, vat), false, `${ten} | ${vat}`);
});

// Tên việc có chữ "báo cáo" chưa đủ: "Gửi góp ý báo cáo" là gửi góp ý, "Nhắn chị Hoa gửi báo cáo" là chị Hoa gửi.
test('câu nêu món đồ: món đó phải là thứ việc ấy gửi, không phải chữ nằm trong tên một thứ khác', () => {
  for (const [ten, vat] of [['Gửi góp ý báo cáo cho chị Hoa', 'báo cáo'], ['Gửi góp ý danh mục sách mới cho chị Hoa', 'danh mục sách mới'], ['Gửi danh sách hồ sơ còn thiếu cho chị Hoa', 'hồ sơ'], ['Gửi mẫu báo cáo cho chị Hoa', 'báo cáo'], ['Gửi lịch nộp báo cáo cho chị Hoa', 'báo cáo'],
    ['Gửi bản góp ý hợp đồng cho chị Hoa', 'hợp đồng'], ['Nhắn chị Hoa gửi báo cáo', 'báo cáo'], ['Báo chị Hoa nộp hồ sơ', 'hồ sơ'], ['Báo chị Hoa lịch nhận tiền', 'tiền'], ['Đưa chị Hoa ký hợp đồng', 'hợp đồng'], ['Gửi thông tin tài khoản cho chị Hoa để chuyển tiền', 'tiền'], ['Làm mẫu báo cáo rồi gửi chị Hoa', 'báo cáo'],
    ['Gửi góp ý bản kế hoạch năm cho chị Hoa', 'bản kế hoạch năm'], ['Gửi hồ sơ và báo cáo cho chị Hoa', 'hồ sơ'], ['Gửi hợp đồng và báo giá cho chị Hoa', 'hợp đồng']]) assert.equal(hopTenViec('nhan', ten, vat), false, `${ten} | ${vat}`);
  for (const [ten, vat] of [['Gửi chị Hoa báo cáo tháng 12', 'báo cáo'], ['Gửi lại cho chị Hoa file danh sách lớp A', 'danh sách'], ['Gửi bản sửa hợp đồng cho chị Hoa', 'hợp đồng'], ['Gửi Lan Hoa bộ hồ sơ mở lớp', 'hồ sơ'], ['[Zalo] Chuyển tiền thù lao cho chị Hoa', 'tiền'], ['Kiểm tra và gửi báo cáo cho chị Hoa', 'báo cáo'],
    ['Hoàn thiện khoá hè mới rồi gửi chị Hoa', 'khóa hè mới']]) assert.equal(hopTenViec('nhan', ten, vat), true, `${ten} | ${vat}`);
  assert.equal(hopTenViec('thay', 'Tạo tài khoản thư viện cho chị Hoa', 'tài khoản'), true);
});

// --- Cả luồng: tin tới, AI trả kết quả, máy tự làm rồi báo, người dùng hoàn tác ---

const luc = (ngay = 0) => new Date(Date.now() - ngay * 86400000).toISOString();
const [MAI, KIA] = [congNgay(ngayVN(), 1), congNgay(ngayVN(), 3)];

const BOT = '123456:abc';
const KHOA = Buffer.alloc(32, 7).toString('base64');
const BOT_MA_HOA = await maHoa({ token: BOT, ten: 'bot' }, KHOA);

// Bot có sẵn từ đầu vì mã nguồn nhớ thiết lập bot 60 giây; bài không nối chat (coBot) thì không tin nào được gửi.
function moiTruong() {
  const db = dungCsdl();
  db.prepare("INSERT INTO cai_dat (to_chuc_id, khoa, gia_tri) VALUES ('', 'telegram_bot', ?)").run(BOT_MA_HOA);
  db.exec("INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('t', 'T', 'x'), ('k', 'K', 'x')");
  db.exec("INSERT INTO du_an (id, to_chuc_id, ten, tu_khoa, tao_luc) VALUES (1, 't', 'Khảo sát bạn đọc', '[\"bandoc\"]', 'x'), (2, 't', 'Kho sách mới', '[]', 'x')");
  const env = { CSDL: d1(db), KHOA_MA_HOA: KHOA, AI: { run: async (_m, { messages }) => { env.loiNhac = messages.map((x) => x.content).join('\n'); return { response: JSON.stringify({ viec: [], phan_van: [], ghi_nho: [], lien_ket: [], ...env.tra }) }; } } };
  let so = 0;
  const tin = ({ cuoc = 'ca-nhan:hoa', nhom = null, nguoi = 'Cô Hoa', noi = 'Nhờ em gửi danh sách', nguon = 'zalo', da_tach = 1, tieuDe = null, gui = luc() } = {}) => Number(db.prepare(
    'INSERT INTO tin_nhan (to_chuc_id, nguon, ma_goc, nguoi_gui, nhom, noi_dung, thoi_diem, tao_luc, ma_hoi_thoai, da_tach, tieu_de) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  ).run('t', nguon, `m${++so}`, nguoi, nhom, noi, gui, luc(), nguon === 'zalo' ? cuoc : null, da_tach, tieuDe).lastInsertRowid);
  const viec = ({ ten, han = null, gio = null, giao = null, tt = 'mo', truoc = 1, tay = false, ...t }) => Number(db.prepare(
    `INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, han_ngay, gio_hen, giao_cho, tin_nhan_id, nguon, tao_luc, cap_nhat_luc, xong_luc) VALUES ('t', ?, ?, ?, ?, ?, ?, 'zalo', ?, ?, ?)`,
  ).run(ten, tt, han, gio, giao, tay ? null : tin(t), luc(truoc), luc(truoc), tt === 'xong' ? luc(0.5) : null).lastInsertRowid);
  return {
    db, env, tin, viec,
    doc: (id) => ({ ...db.prepare('SELECT * FROM viec WHERE id = ?').get(id) }),
    theoTen: (ten) => db.prepare("SELECT * FROM viec WHERE to_chuc_id = 't' AND tieu_de = ? ORDER BY id").all(ten).map((r) => ({ ...r })),
    may: () => db.prepare("SELECT * FROM de_xuat_tro_ly WHERE khoa LIKE 'may:%' ORDER BY id").all().map((r) => ({ ...r, du_lieu: JSON.parse(r.du_lieu) })),
    suKien: (id, loaiSk) => db.prepare('SELECT noi_dung FROM viec_su_kien WHERE viec_id = ? AND loai = ? ORDER BY id').all(id, loaiSk).map((r) => r.noi_dung),
    // Một tin mới tới và AI trả kết quả tra.
    nhan: async (t, tra) => { env.tra = tra; const id = tin({ ...t, da_tach: 0 }); await tachViecChoToChuc(env, 't'); return id; },
    ao: (id, o = {}) => ({ lien_ket: [{ viec: `V${id}`, tin_so: 1, tien_do: 'Bên kia đã nhận được', xong: true, ...o }] }),
  };
}

test('đóng việc: người nhờ nhắn riêng là đã nhận được thì đóng, báo kèm câu trích, hoàn tác được, đóng lại được', async () => {
  const m = moiTruong();
  const v = m.viec({ ten: 'Gửi danh sách lớp A cho cô Hoa' });
  const tinId = await m.nhan({ noi: 'Cô nhận được danh sách rồi nhé, cảm ơn em' }, m.ao(v));
  assert.equal(m.doc(v).trang_thai, 'xong');
  assert.ok(m.doc(v).xong_luc);
  assert.match(m.doc(v).ghi_chu, /Bên kia đã nhận được \(máy đã đóng việc\)/);
  assert.doesNotMatch(m.doc(v).ghi_chu, /có vẻ đã đủ/);
  assert.equal(m.suKien(v, 'xong').length, 1);
  const [d] = m.may();
  assert.deepEqual([d.loai, d.trang_thai, d.xu_ly_qua, d.du_lieu.viec_id, d.du_lieu.tin_nhan_id], ['may_dong', 'duyet', 'may', v, tinId]);
  assert.equal(d.tieu_de, 'Đóng "Gửi danh sách lớp A cho cô Hoa": Cô Hoa nhắn "Cô nhận được danh sách rồi nhé"');

  assert.equal((await hoanTacMayLam(m.env, 'k', d.id)).ma, 404, 'tổ chức khác không hoàn tác được');
  m.db.prepare("UPDATE viec SET cap_nhat_luc = '2030-01-01' WHERE id = ?").run(v); // tác vụ gợi ý sửa cột này mỗi giờ, không được cản hoàn tác
  const kq = await hoanTacMayLam(m.env, 't', d.id, { qua: 'telegram' });
  assert.deepEqual(kq, { ok: true, chu: 'Đã mở lại: Gửi danh sách lớp A cho cô Hoa.' });
  assert.deepEqual([m.doc(v).trang_thai, m.doc(v).xong_luc, m.doc(v).can_dong_bo], ['mo', null, 1]);
  assert.equal(m.suKien(v, 'mo_lai').length, 1);
  assert.deepEqual([m.may()[0].trang_thai, m.may()[0].xu_ly_qua], ['bo', 'telegram']);
  assert.equal((await hoanTacMayLam(m.env, 't', d.id)).ma, 409);
  assert.equal(m.suKien(v, 'mo_lai').length, 1, 'bấm hai lần chỉ chạy một lần');

  await m.nhan({ noi: 'Em ơi cô nhận được file rồi nhé' }, m.ao(v, { tien_do: 'Cô Hoa đã nhận được file' }));
  assert.equal(m.doc(v).trang_thai, 'xong');
  assert.equal(m.may().length, 2, 'mỗi lần máy làm có một dòng riêng');
  assert.equal((await hoanTacMayLam(m.env, 't', m.may()[1].id)).ok, true);
});

test('đóng việc: người dùng đã mở lại rồi tự bấm xong thì nút Hoàn tác cũ không mở việc ra nữa; việc đã đóng thì máy không ghi gì', async () => {
  const m = moiTruong();
  const v = m.viec({ ten: 'Gửi danh sách lớp A cho cô Hoa' });
  await m.nhan({ noi: 'Cô nhận được danh sách rồi nhé' }, m.ao(v));
  await suaViec(m.env, 't', v, { trang_thai: 'mo' });
  await suaViec(m.env, 't', v, { trang_thai: 'xong' });
  m.db.prepare("UPDATE viec SET xong_luc = '2030-01-01T00:00:00.000Z' WHERE id = ?").run(v); // lần bấm sau có giờ khác, không phụ thuộc máy chạy nhanh chậm
  assert.equal((await hoanTacMayLam(m.env, 't', m.may()[0].id)).ma, 409);
  assert.equal(m.doc(v).trang_thai, 'xong');
  await dongViecMay(m.env, 't', { id: v, tieu_de: 'x' }, { id: null, nguoi_gui: 'Cô Hoa', nguon: 'zalo' }, 'x');
  assert.deepEqual([m.may().length, m.suKien(v, 'xong').length], [1, 2]);
});

test('đóng việc: thư trả lời của chính người đang chờ', async () => {
  const m = moiTruong();
  const thu = { nguon: 'gmail', nguoi: '"Trần Minh" <minh@vidu.vn>' };
  const v = m.viec({ ten: 'Gửi đề cương cho thầy Minh', ...thu });
  await m.nhan({ ...thu, noi: 'Nam thân\r\nTôi đã nhận được rồi\r\nThân\r\nTrần Minh\r\n\r\nOn Wed, Dec 9, 2026 at 10:14 PM Nam <nam@vidu.vn> wrote:\r\n> Em gửi thầy đề cương' }, m.ao(v));
  assert.equal(m.doc(v).trang_thai, 'xong');
  assert.equal(m.may()[0].tieu_de, 'Đóng "Gửi đề cương cho thầy Minh": Trần Minh viết "Tôi đã nhận được rồi"');
});

test('đóng việc: thiếu một điều kiện thì chỉ gợi ý như trước, không đóng', async () => {
  const RO = 'Cô nhận được rồi nhé';
  const ca = {
    'nhóm nhiều người': [{ cuoc: 'nhom:1', nhom: 'Nhóm A' }, { cuoc: 'nhom:1', nhom: 'Nhóm A', noi: RO }],
    'tin do chính mình gửi': [{}, { nguoi: 'Tôi', noi: 'em nhận được rồi ạ' }],
    'việc sinh từ cuộc trò chuyện khác': [{ cuoc: 'ca-nhan:binh', nguoi: 'Bình' }, { noi: RO }],
    'việc không có tin gốc': [{ tay: true }, { noi: RO }],
    'việc đã giao cho người đó': [{ giao: 'Cô Hoa' }, { noi: RO }],
    'tên việc không phải việc gửi': [{ ten: 'Rà soát danh sách cô Hoa gửi' }, { noi: RO }],
    'câu chưa rõ': [{}, { noi: 'Cô nhận được rồi nhé, còn danh sách lớp B em gửi nốt' }],
    'AI chưa coi là đủ': [{}, { noi: RO }, { xong: false }],
  };
  for (const [ten, [cu, moi, o]] of Object.entries(ca)) {
    const m = moiTruong();
    const v = m.viec({ ten: 'Gửi danh sách lớp A cho cô Hoa', ...cu });
    await m.nhan(moi, m.ao(v, o));
    assert.equal(m.doc(v).trang_thai, 'mo', ten);
    assert.equal(m.may().length, 0, ten);
    assert.equal(/có vẻ đã đủ/.test(m.doc(v).ghi_chu), o?.xong !== false, ten);
  }
});

test('đóng việc: cùng cuộc trò chuyện còn hai việc hợp với câu đó thì không đoán', async () => {
  const m = moiTruong();
  const a = m.viec({ ten: 'Gửi danh sách lớp A cho cô Hoa' });
  const b = m.viec({ ten: 'Gửi biên bản họp cho cô Hoa' });
  await m.nhan({ noi: 'Cô nhận được rồi nhé' }, m.ao(a));
  assert.deepEqual([m.doc(a).trang_thai, m.doc(b).trang_thai], ['mo', 'mo']);
  await suaViec(m.env, 't', b, { trang_thai: 'xong' });
  await m.nhan({ noi: 'Cô nhận được danh sách rồi nhé' }, m.ao(a, { tien_do: 'Cô Hoa đã nhận được danh sách' }));
  assert.equal(m.doc(a).trang_thai, 'xong');
});

// Người dùng Zalo hay gửi liền mấy tin ngắn: "nhận được rồi" rồi mới mở tệp ra xem.
test('đóng việc: cùng lô còn tin báo thiếu, xin gửi lại thì chỉ gợi ý, dù AI ghi tin đó kiểu nào; sau câu xác nhận chỉ có lời chào, cảm ơn thì vẫn đóng', async () => {
  const TEN = 'Gửi danh sách lớp A cho cô Hoa';
  const NHAN = { noi: 'Cô nhận được danh sách rồi nhé', gui: luc(0.02) };
  const THIEU = { noi: 'À thiếu trang 2 em ơi, em gửi lại giúp cô', gui: luc(0.01) };
  const chuaXong = (v) => ({ viec: `V${v}`, tin_so: 2, tien_do: 'Thiếu trang 2, xin gửi lại', xong: false });
  const ca = {
    'AI tách thành việc gửi lại, máy gộp vào việc cũ': [[NHAN, THIEU], (_v, ao) => ({ ...ao, viec: [{ tieu_de: 'Gửi lại danh sách lớp A cho cô Hoa', tin_so: 2, nhom: 3 }] }), 'mo'],
    'AI ghi tin sau là chưa xong': [[NHAN, THIEU], (v, ao) => ({ lien_ket: [...ao.lien_ket, chuaXong(v)] }), 'mo'],
    'AI ghi tin chưa xong lên trước': [[NHAN, THIEU], (v, ao) => ({ lien_ket: [chuaXong(v), ...ao.lien_ket] }), 'mo'],
    'AI bỏ qua tin sau': [[NHAN, THIEU], (_v, ao) => ao, 'mo'],
    'hai tin gửi cùng một giây': [[NHAN, { ...THIEU, gui: NHAN.gui }], (_v, ao) => ao, 'mo'],
    'tin báo thiếu gửi trước câu xác nhận, AI ghi là chưa xong': [[{ noi: 'Thiếu trang 2 em ơi', gui: luc(0.03) }, NHAN], (v, ao) => ({ lien_ket: [{ ...chuaXong(v), tin_so: 1 }, { ...ao.lien_ket[0], tin_so: 2 }] }), 'mo'],
    'tin báo thiếu gửi sau nhưng về trước': [[THIEU, NHAN], (v, ao) => ({ lien_ket: [{ ...ao.lien_ket[0], tin_so: 2 }] }), 'mo'],
    'gửi thêm ảnh sau câu xác nhận': [[NHAN, { noi: '[chat.photo] https://vidu.vn/a.jpg' }], (_v, ao) => ao, 'mo'],
    'câu xác nhận đứng sau tin nhờ gửi lại, máy vừa gộp tin đó': [[{ noi: 'Em gửi lại danh sách lớp A cho cô nhé', gui: luc(0.03) }, NHAN], (_v, ao) => ({ viec: [{ tieu_de: 'Gửi lại danh sách lớp A cho cô Hoa', tin_so: 1, nhom: 3 }], lien_ket: [{ ...ao.lien_ket[0], tin_so: 2 }] }), 'mo'],
    'lời cảm ơn, chào, nhãn dán và câu trả lời của mình': [[NHAN, { noi: 'ok em, cảm ơn em nhé' }, { noi: 'chào em' }, { noi: '[chat.sticker] 123' }, { nguoi: 'Tôi', noi: 'Vâng, có gì cô báo em ạ' }], (_v, ao) => ao, 'xong'],
    'tin khác gửi trước câu xác nhận': [[{ noi: 'Mạng bên cô hôm nay chậm quá', gui: luc(0.03) }, NHAN], (_v, ao) => ({ lien_ket: [{ ...ao.lien_ket[0], tin_so: 2 }] }), 'xong'],
  };
  for (const [ten, [cacTin, tra, tt]] of Object.entries(ca)) {
    const m = moiTruong();
    const v = m.viec({ ten: TEN, gui: luc(1) });
    for (const t of cacTin) m.tin({ ...t, da_tach: 0 });
    m.env.tra = tra(v, m.ao(v));
    await tachViecChoToChuc(m.env, 't');
    assert.equal(m.doc(v).trang_thai, tt, ten);
    assert.deepEqual([m.theoTen(TEN).length, m.may().length], [1, tt === 'xong' ? 1 : 0], ten);
    assert.equal(/có vẻ đã đủ, anh xem rồi đóng việc/.test(m.doc(v).ghi_chu), tt === 'mo', ten);
    assert.equal(/máy đã đóng việc/.test(m.doc(v).ghi_chu), tt === 'xong', ten);
  }
});

test('đóng việc: máy vừa đóng mà lô sau người nhờ xin gửi lại thì thành việc mới; việc người dùng tự bấm xong thì vẫn là nhắc lại', async () => {
  const TEN = 'Gửi danh sách lớp A cho cô Hoa';
  const guiLai = (m) => m.nhan({ noi: 'À thiếu trang 2 em ơi, em gửi lại giúp cô' }, VIEC_MOI({ tieu_de: 'Gửi lại danh sách lớp A cho cô Hoa' }));
  const m = moiTruong();
  const v = m.viec({ ten: TEN });
  await m.nhan({ noi: 'Cô nhận được danh sách rồi nhé' }, m.ao(v));
  assert.equal(m.doc(v).trang_thai, 'xong');
  await guiLai(m);
  assert.deepEqual([m.doc(v).trang_thai, m.theoTen('Gửi lại danh sách lớp A cho cô Hoa').map((r) => r.trang_thai)], ['xong', ['mo']]);
  assert.doesNotMatch(m.env.loiNhac, /\[đã xong\] Gửi danh sách lớp A/, 'AI không được dặn là việc này đã có sẵn');

  for (const dong of ['tự bấm xong', 'hoàn tác rồi tự bấm xong', 'mở lại trên web rồi tự bấm xong']) {
    const n = moiTruong();
    const w = n.viec({ ten: TEN });
    if (dong !== 'tự bấm xong') {
      await n.nhan({ noi: 'Cô nhận được danh sách rồi nhé' }, n.ao(w));
      if (dong.startsWith('hoàn tác')) assert.equal((await hoanTacMayLam(n.env, 't', n.may()[0].id)).ok, true);
      else await suaViec(n.env, 't', w, { trang_thai: 'mo' });
    }
    await suaViec(n.env, 't', w, { trang_thai: 'xong' });
    n.db.prepare('UPDATE viec SET xong_luc = ? WHERE id = ?').run(luc(0.001), w); // giờ bấm khác giờ máy đóng, không phụ thuộc máy chạy nhanh chậm
    await guiLai(n);
    assert.equal(n.theoTen('Gửi lại danh sách lớp A cho cô Hoa').length, 0, dong);
    assert.equal(n.suKien(w, 'tin_trung_xong').length, 1, dong);
    assert.match(n.env.loiNhac, /\[đã xong\] Gửi danh sách lớp A/, dong);
  }
});

test('việc đóng kèm nhãn "[Claude làm xong]" hay "[Sửa dữ liệu]" không nhận tin mới: người nhờ xin lại thì thành việc mới; người dùng tự bấm Xong sau đó, trên web hay ở tin Telegram cũ, thì lại nhận', async () => {
  const [TEN, LAI] = ['Gửi danh sách lớp A cho cô Hoa', 'Gửi lại danh sách lớp A cho cô Hoa'];
  for (const nhan of ['[Claude làm xong] https://vi-du.vn/ket-qua', '[CLAUDE LÀM XONG] viết hoa', '[Sửa dữ liệu] Đã gửi từ tuần trước']) for (const tuBam of ['', 'web', 'telegram']) {
    const m = moiTruong();
    const v = m.viec({ ten: TEN });
    await suaViec(m.env, 't', v, { trang_thai: 'xong', ly_do: nhan });
    if (tuBam === 'web') for (const tt of ['mo', 'xong']) await suaViec(m.env, 't', v, { trang_thai: tt });
    if (tuBam === 'telegram') for (const _ of [1, 2]) assert.equal(await apDungNutViec(m.env, 't', { viec_id: v, hanh_dong: 'xong' }), 'Đã đánh dấu xong.');
    assert.equal(m.suKien(v, 'xong').length, tuBam ? 2 : 1, 'bấm lại lần nữa không ghi thêm');
    await m.nhan({ noi: 'Em gửi lại danh sách giúp cô' }, VIEC_MOI({ tieu_de: LAI }));
    const ten = `${nhan}, ${tuBam ? `tự bấm xong ở ${tuBam}` : 'để nguyên'}`;
    assert.deepEqual([m.theoTen(LAI).length, m.suKien(v, 'tin_trung_xong').length], tuBam ? [0, 1] : [1, 0], ten);
    assert.equal(/\[đã xong\] Gửi danh sách lớp A/.test(m.env.loiNhac), Boolean(tuBam), ten);
  }
});

test('đóng việc: ghi chú chỉ nói "máy đã đóng việc" khi đã đóng thật, hoàn tác thì bỏ câu đó', async () => {
  const m = moiTruong();
  const v = m.viec({ ten: 'Gửi danh sách lớp A cho cô Hoa' });
  m.db.exec("CREATE TRIGGER dong_loi BEFORE UPDATE OF trang_thai ON viec BEGIN SELECT RAISE(ABORT, 'đĩa đầy'); END");
  await m.nhan({ noi: 'Cô nhận được danh sách rồi nhé' }, m.ao(v));
  m.db.exec('DROP TRIGGER dong_loi');
  assert.equal(m.doc(v).trang_thai, 'mo');
  assert.match(m.doc(v).ghi_chu, /có vẻ đã đủ/);
  assert.doesNotMatch(m.doc(v).ghi_chu, /máy đã đóng việc/);
  await m.nhan({ noi: 'Cô nhận được file rồi nhé' }, m.ao(v, { tien_do: 'Cô Hoa đã nhận được file' }));
  assert.match(m.doc(v).ghi_chu, /nhận được \(có vẻ đã đủ, anh xem rồi đóng việc\)[^\n]*\n.*nhận được file \(máy đã đóng việc\)/);
  assert.equal((await hoanTacMayLam(m.env, 't', m.may()[0].id)).ok, true);
  assert.doesNotMatch(m.doc(v).ghi_chu, /máy đã đóng việc/);
  assert.match(m.doc(v).ghi_chu, /Cô Hoa đã nhận được file - Zalo của Cô Hoa/);
});

// Đóng nhầm một việc còn phải làm hại hơn bỏ sót, nên câu phải nói đúng món đồ, đúng người nhận của việc.
test('đóng việc: câu nói về món khác, việc còn người nhận khác, cuộc hẹn, tin xác nhận có trước lời nhờ thì chỉ gợi ý', async () => {
  const RO = 'Cô nhận được rồi nhé';
  const ca = [
    ['Gửi hợp đồng cho chị Lan bên nhà sách', RO], ['Gửi hợp đồng cho Lan', RO], ['Gửi anh Bình danh sách lớp A', RO], ['Báo anh Bình lịch trực', RO], ['Gửi danh sách lớp A cho cô Hoa và anh Bình', RO], ['Gửi danh sách lớp A cho cô Hoa, Phòng Đọc', RO],
    ['Gửi lịch trực cho cô Hoa và các tổ', RO], ['Gửi thông báo nghỉ lễ cho cô Hoa, cả lớp', RO], ['Báo cô Hoa và phòng đọc lịch trực', RO], ['Gửi hồ sơ cho cô Hoa và đặt lịch họp', RO], ['Gửi hợp đồng cho cô Hoa rồi báo kế toán', RO], ['Soạn công văn gửi cô Hoa rồi báo kế toán', RO], ['Gửi Hoa và Bình danh sách lớp A', RO], ['Gửi phòng đọc và anh Bình lịch trực', RO], ['Gửi danh mục cho cô Hoa duyệt rồi đặt mua', RO], ['Gửi danh mục cho cô Hoa kiểm tra và đặt mua', RO],
    ['Gửi thông báo nghỉ lễ cho cả lớp', RO], ['Gửi thư mời cho bạn đọc', RO], ['Gửi thư mời cho thầy cô', RO], ['Gửi hợp đồng cho cô giáo chủ nhiệm', RO], ['Chuyển tiền thù lao cho anh Nguyễn Văn Bình', RO, { nguoi: 'Nguyễn Thị Hoa' }], ['Gửi báo giá cho anh Bình', RO, { nguoi: 'Bính Trần' }],
    ['Gửi hợp đồng bản cứng cho cô Hoa', 'Cô nhận được bản scan rồi nhé'], ['Gửi báo cáo tháng 12 cho cô Hoa', 'Cô nhận được hợp đồng rồi nhé'], ['Gửi danh mục sách mới cho cô Hoa', 'Cô nhận được danh mục sách cũ rồi nhé'], ['Gửi phiếu mượn và phiếu trả cho cô Hoa', 'Cô nhận được phiếu mượn rồi nhé'],
    ['Gửi góp ý kế hoạch cho cô Hoa', 'Cô nhận được kế hoạch rồi nhé'], ['Gửi danh sách hồ sơ còn thiếu cho cô Hoa', 'Cô nhận được hồ sơ rồi nhé'], ['Gửi danh mục cho cô Hoa duyệt rồi đặt mua', 'Cô nhận được danh mục rồi nhé'],
    ['Kiểm tra số liệu mượn sách giúp cô Hoa', 'Cô thấy file rồi nhé'], ['Cập nhật số liệu mượn sách giúp cô Hoa', 'Cô xem được rồi nhé'], ['Rà soát danh mục sách cho cô Hoa', 'Việc kia xong rồi em nhé'], ['Gửi danh sách lớp A cho cô Hoa', 'Anh nhận được file rồi ạ'],
    ['Họp với cô Hoa về hợp đồng', 'Việc này xong rồi em nhé', { han: MAI, gio: '14:00' }],
    ['Gửi danh sách lớp A cho cô Hoa', RO, { gui: luc(0.01) }, { gui: luc(0.05) }],
    ['Gửi hợp đồng cho cô Hoa', CHUYEN_TIEP, { nguon: 'gmail' }, { nguon: 'gmail', tieuDe: 'Fwd: Hợp đồng' }],
  ];
  for (const [ten, noi, cu, moi] of ca) {
    const m = moiTruong();
    const v = m.viec({ ten, ...cu });
    await m.nhan({ noi, ...(cu?.nguoi && { nguoi: cu.nguoi }), ...moi }, m.ao(v));
    assert.deepEqual([m.doc(v).trang_thai, m.may().length], ['mo', 0], `${ten} <- ${noi}`);
    assert.match(m.doc(v).ghi_chu, /có vẻ đã đủ, anh xem rồi đóng việc/, ten);
  }
});

// Đếm việc có thể được nói tới thì đếm rộng: bỏ bớt một việc ở bước đếm là việc còn lại thành duy nhất và bị đóng nhầm.
test('đóng việc: hai việc cùng hợp với câu thì không đoán, kể cả khi một việc chưa đủ chắc để đóng', async () => {
  for (const [gui, kia, noi] of [
    ['Gửi báo cáo tháng 11 cho cô Hoa', 'Sửa danh sách lớp A cho cô Hoa', 'Cô xem được rồi nhé'], ['Gửi báo cáo tháng 11 cho cô Hoa', 'Tạo phòng họp trực tuyến cho cô Hoa', 'Cô vào được rồi nhé'],
    ['Gửi báo cáo tháng 11 cho cô Hoa', 'Gửi hợp đồng bản in cho cô Hoa', 'Cô nhận được file rồi nhé'], ['Gửi báo cáo tháng 11 cho cô Hoa', 'Gửi bản cứng hợp đồng cho cô Hoa', 'Cô xem được rồi nhé'],
  ]) {
    const m = moiTruong();
    const [a, b] = [gui, kia].map((ten) => m.viec({ ten }));
    await m.nhan({ noi }, m.ao(a));
    assert.deepEqual([a, b].map((v) => m.doc(v).trang_thai), ['mo', 'mo'], `${gui} | ${kia} <- ${noi}`);
  }
  for (const [ten, noi] of [['Sửa danh sách lớp A cho cô Hoa', 'Cô xem được rồi nhé'], ['Gửi hợp đồng bản in cho cô Hoa', 'Cô nhận được file rồi nhé']]) {
    const m = moiTruong();
    const v = m.viec({ ten });
    await m.nhan({ noi }, m.ao(v));
    assert.deepEqual([m.doc(v).trang_thai, m.may().length], ['mo', 0], `${ten} <- ${noi}`);
  }
});

test('đóng việc: câu gọi đúng món đồ, đúng người nhận thì đóng, kể cả khi cuộc trò chuyện còn việc gửi khác', async () => {
  const ca = [
    ['Gửi danh mục sách mới cho cô Hoa', 'Cô nhận được danh mục sách mới rồi nhé, cảm ơn em'], ['Gửi danh sách khóa hè cho cô Hoa', 'Danh sách khoá hè cô nhận được rồi nhé'], ['Gửi hợp đồng bản cứng cho cô Hoa', 'Cô nhận được bản cứng rồi em ạ'],
    ['Soạn công văn rồi gửi cô Hoa', 'Cô nhận được công văn rồi nhé'], ['Gửi cô Hoa bản sửa hợp đồng', 'Cô nhận được hợp đồng rồi nhé'], ['Gửi hợp đồng và phụ lục cho cô Hoa duyệt', 'Cô nhận được rồi nhé'],
    ['Gửi lại báo giá cho cô', 'Cô nhận được rồi nhé'], ['Gửi danh sách lớp A và B cho cô Hoa (Phòng Đọc)', 'Cô nhận được rồi nhé'], ['Nộp hồ sơ mở lớp', 'Cô nhận đủ hồ sơ rồi nhé'], ['Gửi cô Hoa hợp đồng của anh Bình', 'Cô nhận được hợp đồng rồi nhé'], ['Gửi báo giá cho anh Bình', 'Anh nhận được rồi nhé', 'Tran Binh'], ['Gửi báo giá cho anh Nguyễn Văn Bình', 'Anh nhận được rồi nhé', 'Bình Nguyễn'],
  ];
  for (const [ten, noi, nguoi = 'Cô Hoa'] of ca) {
    const m = moiTruong();
    const v = m.viec({ ten, nguoi });
    await m.nhan({ noi, nguoi }, m.ao(v));
    assert.equal(m.doc(v).trang_thai, 'xong', `${ten} <- ${noi}`);
  }
  const m = moiTruong();
  const [a, b] = ['Gửi hợp đồng cho cô Hoa', 'Gửi danh mục sách mới cho cô Hoa'].map((ten) => m.viec({ ten }));
  await m.nhan({ noi: 'Cô nhận được hợp đồng rồi nhé' }, m.ao(b));
  assert.deepEqual([a, b].map((v) => m.doc(v).trang_thai), ['mo', 'mo'], 'AI chỉ nhầm việc');
  await m.nhan({ noi: 'Cô nhận được danh mục sách mới rồi nhé' }, m.ao(b, { tien_do: 'Cô Hoa đã nhận danh mục' }));
  assert.deepEqual([a, b].map((v) => m.doc(v).trang_thai), ['mo', 'xong']);
});

test('đóng việc: việc đang gộp lời nhờ của người khác thì một người xác nhận chưa đủ; đã hoàn tác lần gộp thì đóng được', async () => {
  const m = moiTruong();
  const v = m.viec({ ten: 'Gửi danh sách lớp A' });
  await m.nhan({ cuoc: 'ca-nhan:binh', nguoi: 'Bình', noi: 'Em gửi anh danh sách lớp A nhé' }, VIEC_MOI({ tieu_de: 'Gửi danh sách lớp A' }));
  assert.equal(m.may()[0].loai, 'may_gop');
  await m.nhan({ noi: 'Cô nhận được danh sách rồi nhé' }, m.ao(v));
  assert.equal(m.doc(v).trang_thai, 'mo');
  assert.equal((await hoanTacMayLam(m.env, 't', m.may()[0].id)).ok, true);
  await m.nhan({ noi: 'Cô nhận được file rồi nhé' }, m.ao(v, { tien_do: 'Cô Hoa đã nhận được file' }));
  assert.equal(m.doc(v).trang_thai, 'xong');
});

// Dựng theo 12 lần AI ghi "có vẻ đã đủ" mà việc còn phải làm (26/12/2026); tên và lời tin viết mới.
test('đóng việc: 12 kiểu AI từng báo đủ nhầm, máy không đóng ca nào', async () => {
  const ca = [
    ['Tham gia phỏng vấn bạn đọc', 'Thông báo: Tham gia phỏng vấn bạn đọc lúc 9:15 hôm nay'],
    ['Làm trang tra cứu cho nửa số kệ sách', 'Từ mai các tổ làm trên web để phòng em theo dõi tiến độ a nhé'],
    ['Chuẩn bị nút gửi bản nháp để góp ý', 'Đợt sau a chuẩn bị nút để các tổ gửi góp ý cho nhau nhé'],
    ['Hỏi trưởng phòng tên phòng đọc mới rồi báo chị Lan', 'Chị xác nhận lại là 10 người em nhé'],
    ['Theo dõi ý kiến chị Lan về phiếu mượn máy', 'Chị bỏ số điện thoại rồi, khi nào hỏng máy thì điền vào phiếu gửi bên cho mượn'],
    ['Kiểm tra lại mẫu phiếu trước khi gửi bên cho mượn', 'Chị sửa xong rồi, em gửi lại cho tổ kho giúp chị nhé'],
    ['Phản hồi thư của phòng đọc về đề cương', 'Em đã gửi đề cương cho thầy rồi ạ'],
    ['Chốt cách ký nhận danh mục sách', 'Các tổ ký nhận tên và số lượng sách trên phần mềm, xong rồi xuất file nhé a'],
    ['Báo Loan thay bảng tên phòng đọc', 'Thay bảng tên phòng đọc bằng bảng tên phòng máy - báo Loan'],
    ['Phản hồi câu hỏi về tiêu chí chọn sách', 'Cô gửi phản hồi về tiêu chí rồi nhé, em xem'],
    ['Rà soát phiếu nhập và danh sách thẻ', 'Em gửi danh sách xong rồi ạ, anh rà soát giúp em'],
    ['Cập nhật danh mục sách lên hệ thống mới', 'Tổ kho đã nhận được thông tin, xin gửi lại nội dung cập nhật'],
  ];
  for (const [ten, noi] of ca) {
    const m = moiTruong();
    const v = m.viec({ ten });
    await m.nhan({ noi }, m.ao(v));
    assert.equal(m.doc(v).trang_thai, 'mo', ten);
    assert.match(m.doc(v).ghi_chu, /có vẻ đã đủ, anh xem rồi đóng việc/);
  }
});

const VIEC_MOI = (o = {}) => ({ viec: [{ tieu_de: 'Gửi lại bản đã ký', nhom: 3, tin_so: 1, ...o }] });

test('xếp dự án: việc mới ghi lại dự án máy đã xếp và vì sao; hoàn tác là một lần người dùng sửa', async () => {
  for (const [cach, viSao, tra] of [['ten', 'tin nêu tên dự án', {}], ['cuoc', 'theo cuộc trò chuyện', {}], ['ai', 'AI đoán, anh xem lại', { du_an: 'Kho sách mới' }]]) {
    const m = moiTruong();
    if (cach === 'cuoc') await suaViec(m.env, 't', m.viec({ ten: 'Việc trước đó' }), { du_an_id: 2 });
    await m.nhan({ noi: cach === 'ten' ? 'Bên bandoc nhờ em gửi lại bản đã ký' : 'Nhờ em gửi lại bản đã ký' }, VIEC_MOI(tra));
    const [v] = m.theoTen('Gửi lại bản đã ký');
    const da = cach === 'ten' ? 1 : 2;
    assert.equal(v.du_an_id, da, cach);
    const [d] = m.may();
    assert.deepEqual([d.loai, d.du_lieu.viec_id, d.du_lieu.du_an_id, d.du_lieu.cach], ['may_xep_du_an', v.id, da, cach]);
    assert.equal(d.tieu_de, `Xếp "Gửi lại bản đã ký" vào dự án ${da === 1 ? 'Khảo sát bạn đọc' : 'Kho sách mới'} (${viSao})`);
    if (cach === 'cuoc') assert.equal(await duAnCuaCuoc(m.env, 't', 'ca-nhan:hoa'), 2);
    assert.equal((await hoanTacMayLam(m.env, 't', d.id)).ok, true);
    assert.deepEqual([m.doc(v.id).du_an_id, m.doc(v.id).can_dong_bo], [null, 1]);
    assert.deepEqual(m.suKien(v.id, 'doi_du_an'), ['Gỡ khỏi dự án']);
    assert.equal(await duAnCuaCuoc(m.env, 't', 'ca-nhan:hoa'), null, 'cuộc trò chuyện này không còn dự án mặc định');
  }
});

test('xếp dự án: việc không có dự án hoặc người dùng tự thêm thì không ghi là máy làm', async () => {
  const m = moiTruong();
  await m.nhan({}, VIEC_MOI());
  assert.equal(m.theoTen('Gửi lại bản đã ký')[0].du_an_id, null);
  assert.equal(m.may().length, 0);
});

test('xếp dự án: người dùng đã đổi dự án sau đó thì hoàn tác không ghi đè, nút vẫn dùng được khi trả lại', async () => {
  const m = moiTruong();
  await m.nhan({ noi: 'Bên bandoc nhờ em gửi lại bản đã ký' }, VIEC_MOI());
  const [v] = m.theoTen('Gửi lại bản đã ký');
  await suaViec(m.env, 't', v.id, { du_an_id: 2 });
  const kq = await hoanTacMayLam(m.env, 't', m.may()[0].id);
  assert.equal(kq.ma, 409);
  assert.match(kq.loi, /đã đổi sau đó/);
  assert.equal(m.doc(v.id).du_an_id, 2);
  assert.equal(m.may()[0].trang_thai, 'duyet');
});

test('xếp dự án: việc AI phân vân, người dùng bấm Thêm thì dự án máy chọn cũng được ghi để hoàn tác', async () => {
  const m = moiTruong();
  await m.nhan({ noi: 'Bên bandoc chắc cần em gửi lại bản đã ký' }, { phan_van: [{ tieu_de: 'Gửi lại bản đã ký', tin_so: 1, ly_do: 'chưa rõ' }] });
  const hoi = m.db.prepare("UPDATE cau_hoi_ai SET trang_thai = 'cho' WHERE loai = 'them' RETURNING id").get(); // như sau khi bot gửi ô hỏi
  await apDungTraLoi(m.env, 't', hoi.id, { chi_so: 0 });
  assert.equal(m.theoTen('Gửi lại bản đã ký')[0].du_an_id, 1);
  assert.equal(m.may()[0]?.du_lieu.cach, 'ten');
});

test('gộp: tin của người khác trùng việc đã có thì báo kèm giờ cũ, giờ mới; hai tin gộp vào một việc hoàn tác riêng từng tin, thứ tự nào việc gốc cũng về đúng giờ cũ', async () => {
  const ngay = `${MAI.slice(8)}/${MAI.slice(5, 7)}`;
  for (const nguoc of [false, true]) {
    const m = moiTruong();
    const v = m.viec({ ten: 'Gửi lại bản đã ký', han: MAI, gio: '09:00' });
    const b = await m.nhan({ cuoc: 'ca-nhan:binh', nguoi: 'Bình', noi: 'Mai 14h em gửi lại bản đã ký giúp anh nhé' }, VIEC_MOI({ han_ngay: MAI, gio_hen: '14:00', ghi_chu: 'Bình nhờ' }));
    const c = await m.nhan({ cuoc: 'ca-nhan:chi', nguoi: 'Chi', noi: 'Mai 16h anh gửi lại bản đã ký cho em với' }, VIEC_MOI({ han_ngay: MAI, gio_hen: '16:00' }));
    assert.deepEqual(m.theoTen('Gửi lại bản đã ký').map((r) => r.gio_hen), ['16:00']);
    const [x, y] = m.may();
    assert.deepEqual([x.loai, x.tieu_de], ['may_gop', `Gộp tin của Bình vào việc "Gửi lại bản đã ký", đổi từ 09:00 ${ngay} sang 14:00 ${ngay}`]);
    assert.equal(y.tieu_de, `Gộp tin của Chi vào việc "Gửi lại bản đã ký", đổi từ 14:00 ${ngay} sang 16:00 ${ngay}`);
    const [truoc, sau] = nguoc ? [y, x] : [x, y];
    assert.deepEqual(await hoanTacMayLam(m.env, 't', truoc.id), { ok: true, chu: 'Đã tách thành việc riêng: Gửi lại bản đã ký.' });
    assert.deepEqual([m.doc(v).han_ngay, m.doc(v).gio_hen], [MAI, nguoc ? '14:00' : '16:00'], 'tin còn lại vẫn giữ giờ của nó');
    assert.equal((await hoanTacMayLam(m.env, 't', sau.id)).ok, true);
    assert.equal((await hoanTacMayLam(m.env, 't', sau.id)).ma, 409, 'bấm lần hai không tạo thêm việc');
    const [cu, ...tach] = m.theoTen('Gửi lại bản đã ký');
    assert.deepEqual([cu.id, cu.han_ngay, cu.gio_hen], [v, MAI, '09:00'], nguoc ? 'hoàn tác tin sau trước' : 'hoàn tác tin trước trước');
    assert.deepEqual(tach.sort((p, q) => p.tin_nhan_id - q.tin_nhan_id).map((r) => [r.tin_nhan_id, r.han_ngay, r.gio_hen, r.nguon, r.trang_thai]), [[b, MAI, '14:00', 'zalo', 'mo'], [c, MAI, '16:00', 'zalo', 'mo']]);
    assert.match(tach[0].ghi_chu, /Bình nhờ/);
  }
});

test('gộp: ba tin đổi giờ qua lại, có tin thêm rồi gỡ dòng hạn chót: hoàn tác theo mọi thứ tự, việc gốc về đúng giờ và ghi chú cũ', async () => {
  const CO_HOA = 'Gặp cô Hoa ở phòng Kho';
  const hoanVi = (ds) => (ds.length < 2 ? [ds] : ds.flatMap((x, i) => hoanVi([...ds.slice(0, i), ...ds.slice(i + 1)]).map((con) => [x, ...con])));
  for (const thuTu of hoanVi([0, 1, 2])) {
    const m = moiTruong();
    const v = m.viec({ ten: CO_HOA, han: MAI, gio: '09:00' });
    m.db.prepare("UPDATE viec SET ghi_chu = 'Mang theo phiếu' WHERE id = ?").run(v);
    for (const [i, noi, gio] of [[1, `Anh gặp cô Hoa ở phòng Kho trước 14h mai nhé`, '14:00'], [2, '9h mai anh gặp cô Hoa ở phòng Kho nhé', '09:00'], [3, 'Anh gặp cô Hoa ở phòng Kho trước 14h mai nhé', '14:00']]) {
      await m.nhan({ cuoc: `ca-nhan:n${i}`, nguoi: ['', 'Bình', 'Chi', 'Dũng'][i], noi }, VIEC_MOI({ tieu_de: CO_HOA, han_ngay: MAI, gio_hen: gio }));
    }
    assert.deepEqual([m.theoTen(CO_HOA).length, m.doc(v).gio_hen, /\[Hạn chót\]/.test(m.doc(v).ghi_chu)], [1, '14:00', true]);
    const ds = m.may();
    assert.equal(ds.length, 3);
    for (const i of thuTu) assert.equal((await hoanTacMayLam(m.env, 't', ds[i].id)).ok, true);
    assert.deepEqual([m.doc(v).han_ngay, m.doc(v).gio_hen, m.doc(v).ghi_chu], [MAI, '09:00', 'Mang theo phiếu'], thuTu.join());
  }
});

test('gộp: cùng cuộc trò chuyện là nhắc lại việc cũ, chỉ ghi lịch sử việc, không báo', async () => {
  const m = moiTruong();
  const v = m.viec({ ten: 'Gửi lại bản đã ký', han: MAI });
  await m.nhan({ noi: 'Em nhớ mai gửi lại bản đã ký nhé' }, VIEC_MOI({ han_ngay: MAI }));
  assert.equal(m.suKien(v, 'tin_trung').length, 1);
  assert.equal(m.may().length, 0);
});

test('gộp: người dùng đáp trong nhóm về việc vừa xong thì vẫn báo, vì lời nhờ của người thứ hai không còn việc nào giữ', async () => {
  for (const [ten, trangThai, cuoc, bao] of [['việc cũ còn mở', 'mo', 'nhom:1', 0], ['việc cũ đã xong', 'xong', 'nhom:1', 1], ['việc cũ đã xong, nhắn riêng', 'xong', 'ca-nhan:an', 0]]) {
    const m = moiTruong();
    m.viec({ ten: 'Gửi lại bản đã ký', cuoc, nhom: cuoc === 'nhom:1' ? 'Tổ kho sách' : null, nguoi: 'An', tt: trangThai });
    await m.nhan({ cuoc, nhom: cuoc === 'nhom:1' ? 'Tổ kho sách' : null, nguoi: 'Tôi', noi: 'Vâng để anh gửi lại bản đã ký' }, VIEC_MOI());
    assert.deepEqual([m.theoTen('Gửi lại bản đã ký').length, m.may().length], [1, bao], ten);
  }
});

// Trước đây cùng tiêu đề thư hay cùng tên nhóm đã tính là cùng một người: lời nhờ của người thứ hai mất mà không ai biết.
test('gộp: hai người trả lời cùng một chuỗi thư, hay hai người trong một nhóm nhờ cùng việc, thì báo; một người nhắc lại thì không', async () => {
  const thu = (nguoi, tieuDe = 'Re: Phiếu mượn sách') => ({ nguon: 'gmail', nguoi: `"${nguoi}" <${nguoi === 'An' ? 'an' : 'binh'}@vidu.vn>`, tieuDe });
  const nhom = (nguoi) => ({ cuoc: 'nhom:1', nhom: 'Tổ kho sách', nguoi });
  const rieng = (nguoi) => ({ cuoc: 'ca-nhan:an', tieuDe: 'An', nguoi });
  for (const [ten, cu, moi, bao] of [
    ['cùng tiêu đề thư, hai người', thu('An'), thu('Bình'), 1],
    ['cùng nhóm, hai người', nhom('An'), nhom('Bình'), 1],
    ['cùng tên hiển thị, hai cuộc nhắn riêng', { ...rieng('An'), cuoc: 'ca-nhan:an2' }, rieng('An'), 1],
    ['cùng nhóm, một người nhắc lại', nhom('An'), nhom('An'), 0],
    ['cùng người, thư khác tiêu đề', thu('An', 'Phiếu mượn sách tháng này'), thu('An'), 0],
    ['nhắn riêng: người dùng tự nhắc lại lời đã hứa', rieng('An'), rieng('Tôi'), 0],
    ['trong nhóm: người dùng tự hẹn ngày cho việc người khác nhờ', nhom('An'), nhom('Tôi'), 0],
    ['trong nhóm: người khác nhờ việc người dùng đã tự hứa', nhom('Tôi'), nhom('Bình'), 1],
  ]) {
    const m = moiTruong();
    const v = m.viec({ ten: 'Gửi lại bản đã ký', han: MAI, ...cu });
    const id = await m.nhan({ ...moi, noi: `Ngày ${Number(KIA.slice(8))}/${Number(KIA.slice(5, 7))} gửi lại bản đã ký nhé` }, VIEC_MOI({ han_ngay: KIA }));
    assert.deepEqual([m.theoTen('Gửi lại bản đã ký').length, m.doc(v).han_ngay], [1, KIA], ten);
    assert.equal(m.may().length, bao, ten);
    if (bao) assert.deepEqual([m.may()[0].loai, m.may()[0].du_lieu.tin_nhan_id, m.may()[0].tieu_de.split(' vào ')[0]], ['may_gop', id, `Gộp tin của ${moi.nguoi.match(/[^"<]+/)[0]}`], ten);
  }
});

test('gộp: tin gộp vào có thêm giờ thì hoàn tác trả giờ, buổi cũ, báo đồng bộ và nhắc lại theo giờ cũ; giờ đã bị đổi tiếp thì giữ', async () => {
  for (const doiTiep of [false, true]) {
    const m = moiTruong();
    const v = m.viec({ ten: 'Gửi lại bản đã ký', han: MAI });
    m.db.prepare("UPDATE viec SET buoi = 'sang' WHERE id = ?").run(v);
    await m.nhan({ cuoc: 'ca-nhan:binh', nguoi: 'Bình', noi: 'Mai 15h em gửi lại bản đã ký giúp anh nhé' }, VIEC_MOI({ han_ngay: MAI, gio_hen: '15:00' }));
    assert.deepEqual([m.doc(v).gio_hen, m.doc(v).buoi], ['15:00', null]);
    if (doiTiep) await suaViec(m.env, 't', v, { gio_hen: '16:00' });
    m.db.prepare('UPDATE viec SET can_dong_bo = 0 WHERE id = ?').run(v); // như sau khi đã đẩy sang Google và đã nhắc theo giờ 15:00
    m.db.prepare("INSERT INTO nhac_da_gui (viec_id, loai, luc) VALUES (?, 'gio', 'x')").run(v);
    assert.equal((await hoanTacMayLam(m.env, 't', m.may()[0].id)).ok, true);
    assert.deepEqual([m.doc(v).han_ngay, m.doc(v).gio_hen, m.doc(v).buoi, m.doc(v).can_dong_bo], [MAI, ...(doiTiep ? ['16:00', null, 0] : [null, 'sang', 1])]);
    assert.equal(m.db.prepare('SELECT COUNT(*) AS n FROM nhac_da_gui WHERE viec_id = ?').get(v).n, doiTiep ? 1 : 0);
    assert.equal(m.theoTen('Gửi lại bản đã ký')[1].gio_hen, '15:00');
  }
});

test('gộp: người dùng đã đặt giờ khác và viết lại ghi chú thì hoàn tác không chèn dòng hạn chót vào ghi chú mới', async () => {
  const m = moiTruong();
  const v = m.viec({ ten: 'Gặp cô Hoa ở phòng Kho', han: MAI, gio: '15:00' });
  m.db.prepare('UPDATE viec SET ghi_chu = ? WHERE id = ?').run(GHI_HAN_CHOT, v);
  await m.nhan({ cuoc: 'ca-nhan:binh', nguoi: 'Bình', noi: '16h mai anh gặp cô Hoa ở phòng Kho nhé' }, VIEC_MOI({ tieu_de: 'Gặp cô Hoa ở phòng Kho', han_ngay: MAI, gio_hen: '16:00' }));
  await suaViec(m.env, 't', v, { gio_hen: '17:00', ghi_chu: 'Hẹn ở cửa' });
  assert.equal((await hoanTacMayLam(m.env, 't', m.may()[0].id)).ok, true);
  assert.deepEqual([m.doc(v).gio_hen, m.doc(v).ghi_chu], ['17:00', 'Hẹn ở cửa']);
});

test('gộp: tin gộp vào làm mất hoặc thêm dòng ghi hạn chót thì hoàn tác trả ghi chú như cũ', async () => {
  for (const [ghiChu, noi] of [[`Mang theo phiếu\n${GHI_HAN_CHOT}`, '15h mai anh gặp cô Hoa ở phòng Kho nhé'], ['Mang theo phiếu', 'Anh gặp cô Hoa ở phòng Kho trước 15h mai nhé']]) {
    const m = moiTruong();
    const v = m.viec({ ten: 'Gặp cô Hoa ở phòng Kho', han: MAI, gio: '15:00' });
    m.db.prepare('UPDATE viec SET ghi_chu = ? WHERE id = ?').run(ghiChu, v);
    await m.nhan({ cuoc: 'ca-nhan:binh', nguoi: 'Bình', noi }, VIEC_MOI({ tieu_de: 'Gặp cô Hoa ở phòng Kho', han_ngay: MAI, gio_hen: '15:00' }));
    assert.notEqual(m.doc(v).ghi_chu, ghiChu);
    assert.equal((await hoanTacMayLam(m.env, 't', m.may()[0].id)).ok, true);
    assert.equal(m.doc(v).ghi_chu, ghiChu);
  }
});

test('gộp: tin của người khác bị bỏ vì việc cùng tên vừa xong cũng được báo, hoàn tác thì thành việc mới', async () => {
  const m = moiTruong();
  m.viec({ ten: 'Gửi lại bản đã ký', tt: 'xong' });
  await m.nhan({ cuoc: 'ca-nhan:binh', nguoi: 'Bình', noi: 'Em gửi lại bản đã ký cho anh nhé' }, VIEC_MOI());
  assert.equal(m.theoTen('Gửi lại bản đã ký').length, 1);
  assert.equal(m.may()[0].tieu_de, 'Không thêm việc từ tin của Bình, vì "Gửi lại bản đã ký" vừa xong');
  await hoanTacMayLam(m.env, 't', m.may()[0].id);
  assert.equal(m.theoTen('Gửi lại bản đã ký')[1].trang_thai, 'mo');
});

test('gộp: giờ mới đã qua nên máy đóng cuộc họp, hoàn tác trả về giờ cũ còn ở phía trước thì mở lại; người dùng tự bấm xong thì để nguyên', async () => {
  for (const [dong, tt] of [['dong_hen', 'mo'], ['xong', 'xong']]) {
    const m = moiTruong();
    const v = m.viec({ ten: 'Họp khoa', han: MAI, gio: '09:00', cuoc: 'ca-nhan:an', nguoi: 'An' });
    await m.nhan({ cuoc: 'ca-nhan:binh', nguoi: 'Bình', noi: `Họp khoa dời sang 14h ngày ${Number(KIA.slice(8))}/${Number(KIA.slice(5, 7))} nhé` }, VIEC_MOI({ tieu_de: 'Họp khoa', han_ngay: KIA, gio_hen: '14:00' }));
    assert.equal(m.doc(v).han_ngay, KIA);
    m.db.prepare("UPDATE viec SET trang_thai = 'xong', xong_luc = ? WHERE id = ?").run(luc(), v);
    m.db.prepare("INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, noi_dung, luc) VALUES ('t', ?, ?, 'x', ?)").run(v, dong, luc());
    assert.equal((await hoanTacMayLam(m.env, 't', m.may()[0].id)).ok, true);
    assert.deepEqual([m.doc(v).han_ngay, m.doc(v).trang_thai], [MAI, tt], dong);
  }
});

test('gộp: dự án của tin đã ngừng hoặc đã xóa trước lúc hoàn tác thì việc tách ra để trống dự án', async () => {
  for (const [cau, da] of [["UPDATE du_an SET ngung_luc = 'x' WHERE id = 1", null], ['DELETE FROM du_an WHERE id = 1', null], ['SELECT 1', 1]]) {
    const m = moiTruong();
    m.viec({ ten: 'Gửi lại bản đã ký' });
    await m.nhan({ cuoc: 'ca-nhan:binh', nguoi: 'Bình', noi: 'Bên bandoc nhờ em gửi lại bản đã ký' }, VIEC_MOI());
    assert.equal(m.may()[0].du_lieu.du_an_id, 1);
    m.db.exec(cau);
    assert.equal((await hoanTacMayLam(m.env, 't', m.may()[0].id)).chu, `Đã tách thành việc riêng: Gửi lại bản đã ký${da ? ' (dự án Khảo sát bạn đọc)' : ''}.`);
    assert.equal(m.theoTen('Gửi lại bản đã ký')[1].du_an_id, da, cau);
    assert.deepEqual(m.may().slice(1).map((d) => d.loai), da ? ['may_xep_du_an'] : [], cau);
  }
});

// Máy chủ khởi động lại đúng lúc đang hoàn tác: dòng nằm mãi ở "đang chạy", bấm lại thì bot nói đã hoàn tác dù việc chưa đổi.
test('hoàn tác bị ngắt giữa chừng: quá 5 phút thì bấm lại được, trang Trợ lý có lại nút; chưa quá thì báo đang làm và giữ nút', async () => {
  const m = moiTruong();
  await m.nhan({ noi: 'Bên bandoc nhờ em gửi lại bản đã ký' }, VIEC_MOI());
  const [d] = m.may();
  const ket = (phut) => m.db.prepare("UPDATE de_xuat_tro_ly SET trang_thai = 'dang_chay', xu_ly_luc = ? WHERE id = ?").run(luc(phut / 1440), d.id);
  ket(1);
  const kq = await hoanTacMayLam(m.env, 't', d.id);
  assert.equal(kq.ma, 422);
  assert.match(kq.loi, /Đang hoàn tác/);
  assert.equal((await dsDeXuat(m.env, 't')).may_lam[0].trang_thai, 'dang_chay');
  assert.equal(m.theoTen('Gửi lại bản đã ký')[0].du_an_id, 1);
  ket(6);
  assert.equal((await dsDeXuat(m.env, 't')).may_lam[0].trang_thai, 'duyet');
  assert.equal((await hoanTacMayLam(m.env, 't', d.id)).ok, true);
  assert.equal(m.theoTen('Gửi lại bản đã ký')[0].du_an_id, null);
  assert.equal((await hoanTacMayLam(m.env, 't', d.id)).ma, 409);
});

test('hoàn tác gộp bị ngắt sau khi đã tạo việc: chạy lại không tạo việc thứ hai, giờ cũ đã trả thì để yên', async () => {
  const m = moiTruong();
  const v = m.viec({ ten: 'Gửi lại bản đã ký', han: MAI, gio: '09:00' });
  await m.nhan({ cuoc: 'ca-nhan:binh', nguoi: 'Bình', noi: 'Mai 14h em gửi lại bản đã ký giúp anh nhé' }, VIEC_MOI({ han_ngay: MAI, gio_hen: '14:00' }));
  const [d] = m.may();
  assert.equal((await hoanTacMayLam(m.env, 't', d.id)).ok, true);
  m.db.prepare("UPDATE de_xuat_tro_ly SET trang_thai = 'dang_chay', xu_ly_luc = ? WHERE id = ?").run(luc(0.1), d.id);
  assert.deepEqual(await hoanTacMayLam(m.env, 't', d.id), { ok: true, chu: 'Đã tách thành việc riêng: Gửi lại bản đã ký.' });
  assert.deepEqual(m.theoTen('Gửi lại bản đã ký').map((r) => [r.id === v, r.gio_hen]), [[true, '09:00'], [false, '14:00']]);
});

test('trang Trợ lý: việc máy làm và cuộc hẹn tự đóng nằm riêng, không lẫn vào lịch sử đề xuất', async () => {
  const m = moiTruong();
  await m.nhan({ noi: 'Bên bandoc nhờ em gửi lại bản đã ký' }, VIEC_MOI());
  const hen = m.viec({ ten: 'Họp khoa', tt: 'xong' });
  m.db.prepare("INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, noi_dung, luc) VALUES ('t', ?, 'dong_hen', 'x', ?)").run(hen, luc());
  const ds = await dsDeXuat(m.env, 't');
  assert.deepEqual([ds.cho.length, ds.lich_su.length], [0, 0]);
  assert.deepEqual(ds.may_lam.map((r) => [r.loai, r.trang_thai]), [['may_xep_du_an', 'duyet']]);
  assert.deepEqual(ds.hen_dong.map((r) => [r.id, r.tieu_de]), [[hen, 'Họp khoa']]);
  await suaViec(m.env, 't', hen, { trang_thai: 'mo' });
  assert.deepEqual((await dsDeXuat(m.env, 't')).hen_dong, [], 'đã mở lại thì không nêu nữa');
});

test('trang Trợ lý: nhiều dòng xếp dự án không đẩy mất dòng máy gộp, máy đóng; dòng mới vẫn đứng trên', async () => {
  const m = moiTruong();
  const them = m.db.prepare("INSERT INTO de_xuat_tro_ly (to_chuc_id, loai, tieu_de, du_lieu, khoa, trang_thai, tao_luc) VALUES ('t', ?, ?, '{\"viec_id\":1}', ?, 'duyet', ?)");
  them.run('may_dong', 'Đóng', 'may:dong:1:a', luc(3));
  for (let i = 1; i <= 120; i++) them.run('may_xep_du_an', `Xếp ${i}`, `may:xep_du_an:1:${i}`, luc(2));
  them.run('may_gop', 'Gộp', 'may:gop:1:a', luc(1));
  const ds = (await dsDeXuat(m.env, 't')).may_lam.map((d) => d.tieu_de);
  assert.deepEqual([ds[0], ds[1], ds.at(-1)], ['Gộp', 'Xếp 120', 'Đóng']);
  assert.ok(ds.length < 122, 'vẫn có giới hạn');
});

test('AI nhận mọi việc mở của chính cuộc trò chuyện, kể cả việc cũ ngoài 60 việc mới nhất', async () => {
  const m = moiTruong();
  const cu = m.viec({ ten: 'Gửi danh sách lớp A cho cô Hoa' });
  for (let i = 0; i < 70; i++) m.viec({ ten: `Việc khác số ${i}`, cuoc: `ca-nhan:x${i}` });
  await m.nhan({ noi: 'Cô nhận được rồi nhé' }, m.ao(cu));
  assert.match(m.env.loiNhac, new RegExp(`\\[V${cu}\\] Gửi danh sách lớp A`));
  assert.doesNotMatch(m.env.loiNhac, /Việc khác số 3\b/);
  assert.equal(m.doc(cu).trang_thai, 'xong');
});

// --- Báo mỗi giờ và nút Hoàn tác -------------------------------------------

const TRUA = new Date(`${MAI}T12:00:00+07:00`).toISOString(); // giờ báo, ngoài giờ yên lặng và sau mọi việc vừa tạo trong bài

// Nối bot giả. bao(): chạy tác vụ báo việc mới, kết quả để ở m.kq; bam(): bấm một nút trên tin đã gửi. Cả hai trả các lần gọi Telegram.
// hong(g): trả mã lỗi thì Telegram từ chối lần gọi đó; lần bị từ chối không nằm trong danh sách trả về.
async function coBot(m) {
  await ghiCaiDat(m.env, 't', 'telegram_chat_id', '99');
  await ghiCaiDat(m.env, 't', 'bao_viec_luc', luc(1 / 24));
  const ghiLai = async (f, hong) => {
    const goi = [];
    const that = globalThis.fetch;
    globalThis.fetch = async (u, o) => {
      const g = { p: String(u).split('/').at(-1), ...JSON.parse(o.body) };
      const ma = hong?.(g);
      if (ma) return Response.json({ ok: false, description: 'bị từ chối' }, { status: ma });
      goi.push(g);
      return Response.json({ ok: true, result: { message_id: 7 } });
    };
    try { await f(); } finally { globalThis.fetch = that; }
    return goi;
  };
  return {
    bao: (bayGio = TRUA, hong) => ghiLai(async () => { m.kq = await CAC_TAC_VU['bao-viec-moi'](m.env, bayGio); }, hong),
    // Các nút trong ds được bấm liền nhau trên cùng một bản của tin, như khi bấm nhanh hơn lúc tin kịp sửa.
    bam: (tin, ds, from = 99) => ghiLai(async () => {
      const cho = [];
      for (const data of [ds].flat()) {
        await nhanWebhook(new Request('https://x/nhan/telegram', { method: 'POST', headers: { 'x-telegram-bot-api-secret-token': await biMatWebhook(BOT) },
          body: JSON.stringify({ callback_query: { id: '1', data, from: { id: from }, message: { message_id: 7, date: Math.floor(Date.now() / 1000) - 60, text: tin.text, reply_markup: tin.reply_markup, chat: { id: 99, type: 'private' } } } }) }), m.env, { waitUntil: (p) => cho.push(p) });
      }
      await Promise.all(cho);
    }),
  };
}
const cacNut = (tin) => (tin.reply_markup?.inline_keyboard || []).map((h) => h.map((n) => n.text));
// Việc mới chưa có ngày: một hàng nút chọn ngày và một câu chú thích cuối tin.
const HOI_NGAY = '\n\nViệc chưa có ngày: bấm nút cùng số để chọn. Không bấm thì việc nằm lại.';
const nutNgay = (so) => [`${so}. Mai`, 'Tuần sau', 'Để sau', 'Bỏ'];
const maNut = (tin) => (tin.reply_markup?.inline_keyboard || []).map((h) => h.map((n) => n.callback_data));
const ngan = (ngay) => `${ngay.slice(8)}/${ngay.slice(5, 7)}`;
const lanSua = (goi) => goi.filter((g) => g.p === 'editMessageText').at(-1);
const sauTrua = (gio) => new Date(Date.parse(TRUA) + gio * 3600000).toISOString();

test('tin mỗi giờ: việc mới kèm dự án và cờ trùng, rồi việc máy tự gộp, tự đóng; mỗi việc máy làm một nút, số trên nút là số của dòng', async () => {
  const m = moiTruong();
  const bot = await coBot(m);
  const dong = m.viec({ ten: 'Gửi danh sách lớp A cho cô Hoa' });
  m.viec({ ten: 'Gửi lại bản đã ký', cuoc: 'ca-nhan:an', nguoi: 'An' });
  m.viec({ ten: 'Soạn thông báo mượn sách đợt này', cuoc: 'ca-nhan:an', nguoi: 'An' });
  await m.nhan({ cuoc: 'ca-nhan:d', nguoi: 'Dũng', noi: 'Bên bandoc nhờ anh lập bảng câu hỏi' }, VIEC_MOI({ tieu_de: 'Lập bảng câu hỏi', han_ngay: MAI, gio_hen: '15:00' }));
  await m.nhan({ cuoc: 'ca-nhan:e', nguoi: 'Em', noi: 'Anh soạn thông báo mượn sách giúp em' }, VIEC_MOI({ tieu_de: 'Soạn thông báo mượn sách cho lớp' }));
  await m.nhan({ cuoc: 'ca-nhan:binh', nguoi: 'Bình', noi: 'Em gửi lại bản đã ký giúp anh' }, VIEC_MOI());
  await m.nhan({ noi: 'Cô nhận được danh sách rồi nhé' }, m.ao(dong));
  const [tin, ...thua] = await bot.bao();
  assert.equal(thua.length, 0);
  assert.equal(tin.text, `2 việc mới từ tin nhắn:
1. Lập bảng câu hỏi (hạn ${MAI.slice(8)}/${MAI.slice(5, 7)} 15:00): bạn tự làm. Dự án Khảo sát bạn đọc (tin nêu tên dự án)
2. Soạn thông báo mượn sách cho lớp: bạn tự làm. Có thể trùng việc "Soạn thông báo mượn sách đợt này"

Máy đã tự làm:
3. Gộp tin của Bình vào việc "Gửi lại bản đã ký"
4. Đóng "Gửi danh sách lớp A cho cô Hoa": Cô Hoa nhắn "Cô nhận được danh sách rồi nhé"

Bấm Hoàn tác để gỡ việc khỏi dự án, tách thành việc riêng hoặc mở lại việc.
Việc chưa có ngày: bấm nút cùng số để chọn. Không bấm thì việc nằm lại.`);
  assert.deepEqual(cacNut(tin), [nutNgay(2), ['Hoàn tác 1', 'Hoàn tác 3', 'Hoàn tác 4']]);
  assert.deepEqual(maNut(tin)[1], m.may().map((d) => `dx:${d.id}:ht`));
  assert.deepEqual(await bot.bao(new Date(Date.parse(TRUA) + 3600000).toISOString()), [], 'giờ sau không báo lại');
});

test('tin mỗi giờ: không có việc mới mà máy vừa đóng việc thì vẫn báo; đã hoàn tác trên web thì thôi', async () => {
  const m = moiTruong();
  const bot = await coBot(m);
  const v = m.viec({ ten: 'Gửi danh sách lớp A cho cô Hoa' });
  await m.nhan({ noi: 'Cô nhận được rồi nhé' }, m.ao(v));
  const [tin] = await bot.bao();
  assert.match(tin.text, /^Máy đã tự làm:\n1\. Đóng "Gửi danh sách lớp A cho cô Hoa"[^\n]*\n\nBấm Hoàn tác để mở lại việc\.$/);

  const n = moiTruong();
  const bot2 = await coBot(n);
  await n.nhan({ noi: 'Cô nhận được rồi nhé' }, n.ao(n.viec({ ten: 'Gửi danh sách lớp A cho cô Hoa' })));
  await hoanTacMayLam(n.env, 't', n.may()[0].id);
  assert.deepEqual(await bot2.bao(), []);
});

test('tin mỗi giờ: việc vừa tách ra do người dùng bấm Hoàn tác không báo lại là việc mới; việc mới khác vẫn báo', async () => {
  const m = moiTruong();
  const bot = await coBot(m);
  m.viec({ ten: 'Gửi lại bản đã ký', cuoc: 'ca-nhan:an', nguoi: 'An' });
  await m.nhan({ cuoc: 'ca-nhan:binh', nguoi: 'Bình', noi: 'Bên bandoc nhờ em gửi lại bản đã ký giúp anh' }, VIEC_MOI());
  assert.equal((await hoanTacMayLam(m.env, 't', m.may()[0].id)).ok, true);
  assert.equal(m.theoTen('Gửi lại bản đã ký').length, 2);
  assert.deepEqual(await bot.bao(), []);
  await m.nhan({ noi: 'Nhờ em lập bảng câu hỏi' }, VIEC_MOI({ tieu_de: 'Lập bảng câu hỏi' }));
  m.db.prepare("UPDATE viec SET trang_thai = 'xong', xong_luc = ? WHERE tieu_de = 'Gửi lại bản đã ký'").run(luc(40));
  await m.nhan({ noi: 'Em gửi lại bản đã ký giúp cô' }, VIEC_MOI());
  assert.deepEqual((await bot.bao()).map((t) => t.text), [`2 việc mới từ tin nhắn:\n1. Lập bảng câu hỏi: bạn tự làm\n2. Gửi lại bản đã ký: bạn tự làm${HOI_NGAY}`], 'tin khác nhờ việc cùng tên cũng là việc mới');

  const n = moiTruong();
  const bot2 = await coBot(n);
  n.viec({ ten: 'Gửi lại bản đã ký', cuoc: 'ca-nhan:an', nguoi: 'An' });
  await n.nhan({ cuoc: 'ca-nhan:binh', nguoi: 'Bình', noi: 'Em gửi lại bản đã ký và lập bảng câu hỏi giúp anh' }, { viec: [VIEC_MOI().viec[0], VIEC_MOI({ tieu_de: 'Lập bảng câu hỏi' }).viec[0]] });
  assert.match((await bot2.bao())[0].text, /^1 việc mới từ tin nhắn:\n1\. Lập bảng câu hỏi: bạn tự làm\n\nMáy đã tự làm:\n2\. Gộp tin của Bình vào việc "Gửi lại bản đã ký"/, 'tin nhờ hai việc, một việc được gộp: việc kia vẫn báo');
});

// Hai buổi nêu trong một tin có chung mã tin và tên việc, nên phải so cả ngày, giờ, buổi mới biết buổi nào đã gộp, đã tách.
test('một tin nêu hai buổi cùng tên: buổi không gộp vẫn báo là việc mới; hoàn tác tạo lại đúng từng buổi đã gộp', async () => {
  for (const [noi, a, b] of [['9h và 14h', { gio_hen: '09:00' }, { gio_hen: '14:00' }], ['sáng và chiều', { buoi: 'sang' }, { buoi: 'chieu' }]]) {
    const m = moiTruong();
    const bot = await coBot(m);
    const cu = m.viec({ ten: 'Họp khoa', han: MAI, cuoc: 'ca-nhan:an', nguoi: 'An' });
    await m.nhan({ cuoc: 'ca-nhan:binh', nguoi: 'Bình', noi: `Mai họp khoa 2 buổi: ${noi} em nhé` }, { viec: [a, b].map((o) => ({ tieu_de: 'Họp khoa', han_ngay: MAI, nhom: 3, tin_so: 1, ...o })) });
    const cac = () => m.theoTen('Họp khoa').filter((v) => v.id !== cu).map((v) => v.gio_hen || v.buoi).sort();
    if (a.gio_hen) assert.deepEqual([cac(), /^1 việc mới/.test((await bot.bao())[0]?.text)], [['14:00'], true]);
    for (const d of m.may()) assert.equal((await hoanTacMayLam(m.env, 't', d.id)).ok, true);
    assert.deepEqual(cac(), [a, b].map((o) => o.gio_hen || o.buoi).sort(), noi);
    assert.deepEqual((await bot.bao(sauTrua(1))).map((t) => t.text), [], 'buổi vừa tách ra không báo lại');
  }
});

test('tin mỗi giờ: việc và việc máy làm ghi sau giờ báo để dành cho lượt sau, không báo hai lần', async () => {
  const m = moiTruong();
  const bot = await coBot(m);
  const truoc = luc(0.01);
  await m.nhan({ noi: 'Bên bandoc nhờ em gửi lại bản đã ký' }, VIEC_MOI());
  assert.deepEqual(await bot.bao(truoc), []);
  assert.deepEqual((await bot.bao()).map((t) => cacNut(t)), [[nutNgay(1), ['Hoàn tác 1']]]);

  const n = moiTruong();
  const bot2 = await coBot(n);
  n.viec({ ten: 'Gửi lại bản đã ký', cuoc: 'ca-nhan:an', nguoi: 'An' });
  await n.nhan({ cuoc: 'ca-nhan:binh', nguoi: 'Bình', noi: 'Em gửi lại bản đã ký giúp anh' }, VIEC_MOI());
  await n.nhan({ noi: 'Cô nhận được rồi nhé' }, n.ao(n.viec({ ten: 'Gửi danh sách lớp A cho cô Hoa' })));
  n.db.prepare('UPDATE de_xuat_tro_ly SET tao_luc = ?').run(sauTrua(0.1));
  assert.deepEqual(await bot2.bao(), [], 'việc máy gộp, máy đóng cũng vậy');
  assert.deepEqual((await bot2.bao(sauTrua(1))).map((t) => cacNut(t)), [[['Hoàn tác 1', 'Hoàn tác 2']]]);
});

test('tin mỗi giờ: Telegram lỗi thì giờ sau gửi lại cả lượt; chưa nối Telegram thì không tính là đã báo', async () => {
  const m = moiTruong();
  const bot = await coBot(m);
  await m.nhan({ noi: 'Bên bandoc nhờ em gửi lại bản đã ký' }, VIEC_MOI());
  const that = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ ok: false, description: 'bị từ chối' }, { status: 400 });
  try { await assert.rejects(CAC_TAC_VU['bao-viec-moi'](m.env, TRUA)); } finally { globalThis.fetch = that; }
  const [tin] = await bot.bao(new Date(Date.parse(TRUA) + 3600000).toISOString());
  assert.match(tin.text, /^1 việc mới từ tin nhắn:\n1\. Gửi lại bản đã ký/);

  const n = moiTruong();
  await coBot(n);
  await n.env.CSDL.prepare("DELETE FROM cai_dat WHERE khoa = 'telegram_chat_id'").run();
  await n.nhan({ noi: 'Bên bandoc nhờ em gửi lại bản đã ký' }, VIEC_MOI());
  assert.deepEqual(await CAC_TAC_VU['bao-viec-moi'](n.env, TRUA), { bo_qua: true });
});

// Trước đây lượt ba tin mà tin cuối bị từ chối thì mỗi giờ gửi lại cả hai tin đầu.
test('tin mỗi giờ: một tin bị từ chối thì các tin khác vẫn tới và không gửi lặp; giờ sau chỉ gửi phần chưa tới, kèm việc mới có thêm', async () => {
  const m = moiTruong();
  const bot = await coBot(m);
  for (let i = 1; i <= 23; i++) m.viec({ ten: `Soạn mục ${i}`, truoc: 0.01 });
  await m.nhan({ noi: 'Cô nhận được rồi nhé' }, m.ao(m.viec({ ten: 'Gửi danh sách lớp A cho cô Hoa' })));
  const muc = (ds) => ds.map((t) => t.text.match(/Soạn mục \d+|Đóng/g).map((x) => Number(x.slice(9)) || x));
  const tuDen = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  const hong = (g) => /Soạn mục 15\b/.test(g.text) && 400;
  assert.deepEqual(muc(await bot.bao(TRUA, hong)), [tuDen(1, 10), [21, 22, 23, 'Đóng']]);
  assert.match(m.kq.ghi_chu, /^Báo 1 tổ chức, 1 lỗi: .*bị từ chối$/);
  m.db.prepare('UPDATE viec SET tao_luc = ? WHERE id = ?').run(sauTrua(0.5), m.viec({ ten: 'Soạn mục 24' }));
  assert.deepEqual(muc(await bot.bao(sauTrua(1), hong)), [[24]]);
  const cuoi = await bot.bao(sauTrua(2));
  assert.deepEqual(muc(cuoi), [tuDen(11, 20)]);
  assert.match(cuoi[0].text, /^10 việc mới từ tin nhắn:\n/);
  assert.deepEqual(await bot.bao(sauTrua(3)), []);
  assert.equal(await docCaiDat(m.env, 't', 'bao_viec_da_gui'), '[]', 'gửi đủ rồi thì xóa danh sách, không để dài mãi');
});

test('tin mỗi giờ: một tổ chức chặn bot thì các tổ chức khác vẫn được báo, và chỉ được báo một lần', async () => {
  for (const [chan, con, ten] of [['99', '77', 'Việc của K'], ['77', '99', 'Soạn mục 1']]) {
    const m = moiTruong();
    const bot = await coBot(m);
    await ghiCaiDat(m.env, 'k', 'telegram_chat_id', '77');
    await ghiCaiDat(m.env, 'k', 'bao_viec_luc', luc(1 / 24));
    for (const [tc, chu, so] of [['t', 'Soạn mục 1', chan === '99' ? 23 : 1], ['k', 'Việc của K', chan === '77' ? 23 : 1]]) for (let i = 0; i < so; i++) {
      m.db.prepare("INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, nguon, tao_luc, cap_nhat_luc) VALUES (?, ?, 'mo', 'zalo', ?, ?)").run(tc, chu, luc(0.01), luc(0.01));
    }
    let thu = 0;
    const hong = (g) => g.chat_id === chan && ++thu && 403;
    assert.deepEqual((await bot.bao(TRUA, hong)).map((g) => [g.chat_id, g.text]), [[con, `1 việc mới từ tin nhắn:\n1. ${ten}${HOI_NGAY}`]]);
    assert.equal(thu, 1, 'bot bị chặn thì không thử nốt các tin sau');
    await assert.rejects(bot.bao(sauTrua(1), hong), /bị từ chối/, 'không còn tổ chức nào nhận được thì tác vụ báo lỗi, tổ chức kia không bị báo lại');
    assert.deepEqual((await bot.bao(sauTrua(2))).map((g) => g.chat_id), [chan, chan, chan], 'bỏ chặn thì nhận đủ');
  }
});

test('tin mỗi giờ: tắt mục này lâu ngày rồi bật lại thì chỉ báo việc của 2 ngày gần nhất', async () => {
  const m = moiTruong();
  const bot = await coBot(m);
  await ghiCaiDat(m.env, 't', 'bao_viec_luc', luc(40));
  for (const gio of [900, 49, 47, 1]) m.db.prepare('UPDATE viec SET tao_luc = ? WHERE id = ?').run(sauTrua(-gio), m.viec({ ten: `Soạn mục ${gio}` }));
  for (const gio of [49, 47]) {
    await m.nhan({ noi: 'Cô nhận được rồi nhé', cuoc: `ca-nhan:${gio}` }, m.ao(m.viec({ ten: `Gửi danh sách lớp ${gio} cho cô Hoa`, cuoc: `ca-nhan:${gio}` })));
    m.db.prepare('UPDATE de_xuat_tro_ly SET tao_luc = ? WHERE id = ?').run(sauTrua(-gio), m.may().at(-1).id);
  }
  assert.deepEqual((await bot.bao()).map((t) => t.text.match(/Soạn mục \d+|lớp \d+/g)), [['Soạn mục 47', 'Soạn mục 1', 'lớp 47']]);
});

test('tin mỗi giờ: người dùng đã đổi dự án thì không nêu dự án máy xếp, không có nút Hoàn tác', async () => {
  const m = moiTruong();
  const bot = await coBot(m);
  await m.nhan({ noi: 'Bên bandoc nhờ em gửi lại bản đã ký' }, VIEC_MOI());
  await suaViec(m.env, 't', m.theoTen('Gửi lại bản đã ký')[0].id, { du_an_id: 2 });
  const [tin] = await bot.bao();
  assert.equal(tin.text, `1 việc mới từ tin nhắn:\n1. Gửi lại bản đã ký: bạn tự làm${HOI_NGAY}`);
  assert.deepEqual(cacNut(tin), [nutNgay(1)]);
});

test('tin mỗi giờ: quá 10 dòng thì chia nhiều tin, số chạy liền, không bỏ sót việc nào, không quá dài', () => {
  const viec = Array.from({ length: 23 }, (_, i) => ({ id: i + 1, tieu_de: `Việc ${i + 1}`, du_an_id: 1 }));
  const may = [{ id: 501, loai: 'may_xep_du_an', du_lieu: { viec_id: 2, du_an_id: 1, du_an: 'Kho sách', cach: 'cuoc' } }, { id: 502, loai: 'may_gop', tieu_de: 'Gộp tin của Lan vào việc "A"', du_lieu: {} }];
  const tin = tinViecMoi('23 việc mới từ tin nhắn:', viec, may);
  assert.deepEqual(tin.map((t) => t.chu.match(/^\d+\. /gm).length), [10, 10, 4]);
  assert.match(tin[0].chu, /^23 việc mới từ tin nhắn:\n1\. Việc 1\n2\. Việc 2\. Dự án Kho sách \(theo cuộc trò chuyện\)\n/);
  assert.match(tin[1].chu, /^23 việc mới từ tin nhắn \(tiếp\):\n11\. Việc 11\n[^]*20\. Việc 20\n\nViệc chưa có ngày: [^\n]*$/);
  assert.match(tin[2].chu, /\n23\. Việc 23\n\nMáy đã tự làm:\n24\. Gộp tin của Lan[^\n]*\n\nBấm Hoàn tác để tách thành việc riêng\.\nViệc chưa có ngày: [^\n]*$/);
  assert.deepEqual(tin.map((t) => t.nut.flat().filter((n) => n.callback_data.endsWith(':ht')).map((n) => [n.text, n.callback_data])), [[['Hoàn tác 2', 'dx:501:ht']], [], [['Hoàn tác 24', 'dx:502:ht']]]);
  assert.deepEqual(tin.map((t) => t.nut.filter((h) => h.length === 4).map((h) => [h[0].text, h[0].callback_data])), [[1, 10], [11, 20], [21, 23]].map(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => [`${a + i}. Mai`, `v:${a + i}:nmai`])));
  const nhieuNut = tinViecMoi('x', [], Array.from({ length: 7 }, (_, i) => ({ ...may[1], id: i })));
  assert.deepEqual(nhieuNut[0].nut.map((h) => h.length), [3, 3, 1]);
  const dai = tinViecMoi('x', Array.from({ length: 10 }, (_, i) => ({ id: i, tieu_de: 'a'.repeat(200), ghi_chu: `[Gợi ý] Nhóm 2\n1. ${'b'.repeat(400)}` })), []);
  assert.ok(dai.length > 1 && dai.every((t) => t.chu.length < 3900));
  assert.deepEqual(tinViecMoi('x', [], []), []);
});

test('nút Hoàn tác trên Telegram: làm đúng việc đó, chỉ gỡ nút đã bấm, ghi kết quả kèm số; bấm nhanh hai nút không mất kết quả nào', async () => {
  const m = moiTruong();
  const bot = await coBot(m);
  const dong = m.viec({ ten: 'Gửi danh sách lớp A cho cô Hoa' });
  m.viec({ ten: 'Gửi lại bản đã ký', cuoc: 'ca-nhan:an', nguoi: 'An' });
  await m.nhan({ cuoc: 'ca-nhan:d', nguoi: 'Dũng', noi: 'Bên bandoc nhờ anh lập bảng câu hỏi' }, VIEC_MOI({ tieu_de: 'Lập bảng câu hỏi', han_ngay: MAI }));
  await m.nhan({ cuoc: 'ca-nhan:binh', nguoi: 'Bình', noi: 'Em gửi lại bản đã ký giúp anh' }, VIEC_MOI());
  await m.nhan({ noi: 'Cô nhận được danh sách rồi nhé' }, m.ao(dong));
  const [tin] = await bot.bao();
  const [n1, n2, n3] = tin.reply_markup.inline_keyboard.flat().map((n) => n.callback_data);

  assert.equal((await bot.bam(tin, n3, 5)).find((g) => g.p === 'answerCallbackQuery').text, 'Chỉ người đã nối bot mới bấm được nút này.');
  assert.equal(m.doc(dong).trang_thai, 'xong');

  const goi = await bot.bam(tin, [n3, n1]);
  assert.equal(m.doc(dong).trang_thai, 'mo');
  assert.equal(m.theoTen('Lập bảng câu hỏi')[0].du_an_id, null);
  assert.equal(m.theoTen('Gửi lại bản đã ký').length, 1, 'nút không bấm thì không làm gì');
  assert.deepEqual(goi.filter((g) => g.p === 'answerCallbackQuery').map((g) => g.text), ['Đã mở lại: Gửi danh sách lớp A cho cô Hoa.', 'Đã gỡ "Lập bảng câu hỏi" khỏi dự án Khảo sát bạn đọc.']);
  const sua = goi.filter((g) => g.p === 'editMessageText').at(-1);
  assert.equal(sua.text, `${tin.text}\n1. Đã gỡ "Lập bảng câu hỏi" khỏi dự án Khảo sát bạn đọc.\n3. Đã mở lại: Gửi danh sách lớp A cho cô Hoa.`);
  assert.deepEqual(sua.reply_markup.inline_keyboard.flat().map((n) => n.callback_data), [n2]);

  // Bấm tiếp trên tin đã sửa: không ghi lặp dòng cũ. Việc đã đổi sau đó thì cũng gỡ nút, kèm lý do.
  const cuoi = (await bot.bam(sua, n2)).at(-1);
  assert.equal(cuoi.text, `${sua.text}\n2. Đã tách thành việc riêng: Gửi lại bản đã ký.`);
  assert.deepEqual(cuoi.reply_markup.inline_keyboard, []);
});

test('nút Hoàn tác: việc đã đổi sau đó thì nói rõ và gỡ nút; lỗi tạm thời thì giữ nút để bấm lại', async () => {
  const m = moiTruong();
  const bot = await coBot(m);
  await m.nhan({ noi: 'Bên bandoc nhờ em gửi lại bản đã ký' }, VIEC_MOI({ han_ngay: MAI }));
  const [tin] = await bot.bao();
  const [n] = tin.reply_markup.inline_keyboard.flat().map((x) => x.callback_data);
  m.db.exec("CREATE TRIGGER hong BEFORE UPDATE OF du_an_id ON viec BEGIN SELECT RAISE(ABORT, 'hỏng'); END");
  const loi = await bot.bam(tin, n);
  assert.match(loi.find((g) => g.p === 'answerCallbackQuery').text, /^Chưa hoàn tác được/);
  assert.equal(loi.some((g) => g.p === 'editMessageText'), false);
  m.db.exec('DROP TRIGGER hong');
  await suaViec(m.env, 't', m.theoTen('Gửi lại bản đã ký')[0].id, { du_an_id: 2 });
  const sua = (await bot.bam(tin, n)).at(-1);
  assert.match(sua.text, /\n1\. Việc này đã đổi sau đó nên không hoàn tác nữa\.$/);
  assert.deepEqual(sua.reply_markup.inline_keyboard, []);
  assert.equal(m.theoTen('Gửi lại bản đã ký')[0].du_an_id, 2);
});

// Tin gửi đã lâu: Telegram báo có người bấm nút mà không gửi kèm chữ và nút của tin, nên bot không biết phải giữ lại gì.
test('nút Hoàn tác trên tin quá cũ: việc vẫn được hoàn tác, tin để nguyên; nút không còn trên tin thì ghi kết quả không kèm số', async () => {
  const m = moiTruong();
  const bot = await coBot(m);
  await m.nhan({ noi: 'Bên bandoc nhờ em gửi lại bản đã ký' }, VIEC_MOI({ han_ngay: MAI }));
  const [tin] = await bot.bao();
  const [n] = tin.reply_markup.inline_keyboard.flat().map((x) => x.callback_data);
  assert.deepEqual((await bot.bam({}, n)).map((g) => [g.p, g.text]), [['answerCallbackQuery', 'Đã gỡ "Gửi lại bản đã ký" khỏi dự án Khảo sát bạn đọc.']]);
  assert.equal(m.theoTen('Gửi lại bản đã ký')[0].du_an_id, null);
  const khac = { text: 'Tin khác', reply_markup: { inline_keyboard: [[{ text: 'Hoàn tác 2', callback_data: 'dx:999:ht' }]] } };
  const sua = (await bot.bam(khac, n)).at(-1);
  assert.deepEqual([sua.p, sua.text, sua.reply_markup], ['editMessageText', 'Tin khác\nViệc này đã được hoàn tác.', khac.reply_markup]);
});

test('API hoàn tác: chỉ chủ tổ chức; đề xuất thường và việc của tổ chức khác thì không', async () => {
  const m = moiTruong();
  await m.nhan({ noi: 'Bên bandoc nhờ em gửi lại bản đã ký' }, VIEC_MOI());
  const id = m.may()[0].id;
  const goi = (so, tc = 't', vaiTro = 'chu') => {
    const url = new URL(`http://x/api/de-xuat-tro-ly/${so}/hoan-tac`);
    return xuLyDeXuatTroLy(new Request(url, { method: 'POST', body: '{}' }), m.env, { email: 'a@b', to_chuc: { id: tc, vai_tro: vaiTro } }, url);
  };
  assert.deepEqual([(await goi(id, 't', 'thanh_vien')).status, (await goi(id, 'k')).status], [403, 404]);
  const thuong = m.db.prepare("INSERT INTO de_xuat_tro_ly (to_chuc_id, loai, tieu_de, du_lieu, khoa, trang_thai, tao_luc) VALUES ('t', 'xep_du_an', 'x', '{}', 'k1', 'duyet', 'x') RETURNING id").get().id;
  assert.equal((await goi(thuong)).status, 404);
  assert.equal(m.theoTen('Gửi lại bản đã ký')[0].du_an_id, 1);
  const kq = await goi(id);
  assert.deepEqual([kq.status, await kq.json()], [200, { ok: true, chu: 'Đã gỡ "Gửi lại bản đã ký" khỏi dự án Khảo sát bạn đọc.' }]);
  assert.equal(m.theoTen('Gửi lại bản đã ký')[0].du_an_id, null);
  assert.equal((await goi(id)).status, 409);
});

// ---- Hỏi ngày cho việc mới (PM chọn 27/12/2026) ----

test('tin mỗi giờ: việc mới chưa có ngày có một hàng nút Mai, Tuần sau, Để sau, Bỏ mang số của dòng; việc có hạn, việc con thì không', async () => {
  const m = moiTruong();
  const bot = await coBot(m);
  const cha = m.viec({ ten: 'Tổ chức hội thảo', truoc: 3 });
  m.viec({ ten: 'Nộp báo cáo', han: MAI, truoc: 0.01 });
  const a = m.viec({ ten: 'Soạn thông báo mượn sách', truoc: 0.01 });
  m.db.prepare('UPDATE viec SET viec_cha_id = ? WHERE id = ?').run(cha, m.viec({ ten: 'Đặt hội trường', truoc: 0.01 }));
  const b = m.viec({ ten: 'Lập bảng câu hỏi', truoc: 0.01 });
  const [tin, ...thua] = await bot.bao();
  assert.equal(thua.length, 0);
  assert.equal(tin.text, `4 việc mới từ tin nhắn:\n1. Nộp báo cáo (hạn ${ngan(MAI)})\n2. Soạn thông báo mượn sách\n3. Đặt hội trường\n4. Lập bảng câu hỏi${HOI_NGAY}`);
  assert.deepEqual(cacNut(tin), [nutNgay(2), nutNgay(4)]);
  assert.deepEqual(maNut(tin), [a, b].map((id) => ['nmai', 'ntuan', 'sau', 'bo'].map((x) => `v:${id}:${x}`)));
});

test('tin mỗi giờ: mọi việc mới đều có hạn và máy không làm gì thì vẫn là danh sách gạch đầu dòng, không có nút', async () => {
  const m = moiTruong();
  const bot = await coBot(m);
  m.viec({ ten: 'Nộp báo cáo', han: MAI, truoc: 0.01 });
  const [tin] = await bot.bao();
  assert.deepEqual([tin.text, tin.reply_markup], [`1 việc mới từ tin nhắn:\n- Nộp báo cáo (hạn ${ngan(MAI)})`, undefined]);
});

test('nút chọn ngày và nút Hoàn tác trong cùng một tin: bấm loại này không làm mất nút và kết quả của loại kia', async () => {
  const m = moiTruong();
  const bot = await coBot(m);
  m.viec({ ten: 'Gửi lại bản đã ký', cuoc: 'ca-nhan:an', nguoi: 'An' });
  await m.nhan({ cuoc: 'ca-nhan:d', nguoi: 'Dũng', noi: 'Bên bandoc nhờ anh lập bảng câu hỏi' }, VIEC_MOI({ tieu_de: 'Lập bảng câu hỏi' }));
  await m.nhan({ cuoc: 'ca-nhan:e', nguoi: 'Em', noi: 'Anh in thẻ thư viện giúp em' }, VIEC_MOI({ tieu_de: 'In thẻ thư viện' }));
  await m.nhan({ cuoc: 'ca-nhan:binh', nguoi: 'Bình', noi: 'Em gửi lại bản đã ký giúp anh' }, VIEC_MOI());
  const [tin] = await bot.bao();
  const [v1, v2] = ['Lập bảng câu hỏi', 'In thẻ thư viện'].map((ten) => m.theoTen(ten)[0].id);
  assert.deepEqual(cacNut(tin), [nutNgay(1), nutNgay(2), ['Hoàn tác 1', 'Hoàn tác 3']]);
  const [hang1, hang2, [ht1, ht3]] = maNut(tin);
  assert.match(tin.text, /Bấm Hoàn tác để gỡ việc khỏi dự án hoặc tách thành việc riêng\.\nViệc chưa có ngày: bấm nút cùng số để chọn\. Không bấm thì việc nằm lại\.$/);

  // Lần lượt: chọn ngày cho việc 1, hoàn tác dự án của việc 1, rồi cất việc 2.
  const mai = congNgay(ngayVN(), 1);
  const lan1 = lanSua(await bot.bam(tin, `v:${v1}:nmai`));
  assert.equal(lan1.text, `${tin.text}\n1. Đã đặt hạn ${ngan(mai)}.`);
  assert.deepEqual(maNut(lan1), [hang2, [ht1, ht3]]);
  const lan2 = lanSua(await bot.bam(lan1, ht1));
  assert.equal(lan2.text, `${lan1.text}\n1. Đã gỡ "Lập bảng câu hỏi" khỏi dự án Khảo sát bạn đọc.`);
  assert.deepEqual(maNut(lan2), [hang2, [ht3]]);
  const lan3 = lanSua(await bot.bam(lan2, `v:${v2}:sau`));
  assert.equal(lan3.text, `${lan2.text}\n2. Đã cất vào Để sau.`);
  assert.deepEqual(maNut(lan3), [[ht3]]);
  assert.deepEqual([m.doc(v1).han_ngay, m.doc(v1).du_an_id, m.doc(v2).trang_thai, Boolean(m.doc(v2).de_sau_luc)], [mai, null, 'mo', true]);
  assert.equal(hang1.length, 4);
});

test('bấm nhanh nút chọn ngày và nút Hoàn tác khi tin chưa kịp sửa: lần sửa cuối có đủ mọi kết quả, chỉ còn nút chưa bấm', async () => {
  const m = moiTruong();
  const bot = await coBot(m);
  await m.nhan({ cuoc: 'ca-nhan:d', nguoi: 'Dũng', noi: 'Bên bandoc nhờ anh lập bảng câu hỏi' }, VIEC_MOI({ tieu_de: 'Lập bảng câu hỏi' }));
  await m.nhan({ cuoc: 'ca-nhan:e', nguoi: 'Em', noi: 'Anh in thẻ thư viện giúp em' }, VIEC_MOI({ tieu_de: 'In thẻ thư viện' }));
  await m.nhan({ cuoc: 'ca-nhan:g', nguoi: 'Giang', noi: 'Anh dán nhãn kệ sách giúp em' }, VIEC_MOI({ tieu_de: 'Dán nhãn kệ sách' }));
  const [tin] = await bot.bao();
  const [v1, v2, v3] = ['Lập bảng câu hỏi', 'In thẻ thư viện', 'Dán nhãn kệ sách'].map((ten) => m.theoTen(ten)[0].id);
  const ht1 = maNut(tin).at(-1)[0];
  for (const thuTu of [[`v:${v1}:nmai`, ht1, `v:${v2}:sau`], [ht1, `v:${v2}:sau`, `v:${v1}:nmai`]]) {
    const sua = lanSua(await bot.bam(tin, thuTu));
    assert.deepEqual(sua.text.slice(tin.text.length + 1).split('\n').sort(), [`1. Đã gỡ "Lập bảng câu hỏi" khỏi dự án Khảo sát bạn đọc.`, `1. Đã đặt hạn ${ngan(congNgay(ngayVN(), 1))}.`, '2. Đã cất vào Để sau.'].sort());
    assert.deepEqual(maNut(sua), [['nmai', 'ntuan', 'sau', 'bo'].map((x) => `v:${v3}:${x}`)]);
    m.db.exec(`UPDATE viec SET han_ngay = NULL, de_sau_luc = NULL, du_an_id = 1; UPDATE de_xuat_tro_ly SET trang_thai = 'duyet', ket_qua = NULL; DELETE FROM nhat_ky_hanh_dong`);
  }
});

test('nút chọn ngày trên tin quá cũ: việc vẫn có hạn, chỉ trả lời nhanh, không sửa tin', async () => {
  const m = moiTruong();
  const bot = await coBot(m);
  const id = m.viec({ ten: 'In thẻ thư viện', truoc: 0.01 });
  assert.deepEqual((await bot.bam({}, `v:${id}:nmai`)).map((g) => [g.p, g.text]), [['answerCallbackQuery', `Đã đặt hạn ${ngan(congNgay(ngayVN(), 1))}.`]]);
  assert.equal(m.doc(id).han_ngay, congNgay(ngayVN(), 1));
});
