// Lời nhờ giữa những người khác vào mục riêng "Của người khác", không vào danh sách của người dùng (người dùng chọn 27/12/2026). Chạy: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { docKetQuaLo } from '../src/ai.js';
import { cungNguoiLam, xetNguoiKhac } from '../src/viec-nguoi-khac.js';

// Tên tài khoản giả. "Hà" còn là chữ đầu của "Hà Nội", "Hà Yến" nên thử được chỗ dễ nhầm.
const TOI = 'Lê Minh Hà';
const nhom = (noi_dung, o = {}) => ({ nguon: 'zalo', nhom: 'Tổ kho sách', nguoi_gui: 'Bình', noi_dung, ...o });
// daTach: AI đã tách một việc của người dùng từ chính tin này. tenToi: tên người dùng.
const xet = (noi, x = {}, { truoc = [], them = [], daTach = false, tenToi = TOI, ...o } = {}) => {
  const tin = [nhom(noi, o), ...them];
  return xetNguoiKhac({ tieu_de: 'Gửi bảng kê kho sách', nguoi_lam: 'Lan', can_cu: noi, tin_so: 1, ...x }, { tin, truoc, tenToi, tinCoViec: new Set(daTach ? [tin[0]] : []) }).cua;
};
const RIENG = { nhom: null };
const TOI_NOI = { truoc: [{ nguoi_gui: 'Tôi', noi_dung: 'Bên anh còn thiếu bảng kê' }] };
const deu = (mong, ds, x, o) => { for (const noi of ds) assert.equal(xet(noi, x, o), mong, noi); };

test('AI trả mảng viec_nguoi_khac: đọc tối đa 5 dòng, bỏ dòng thiếu tên việc, thiếu người làm hay thiếu câu căn cứ', () => {
  const dong = (o) => ({ tieu_de: 'Gửi bảng kê', nguoi_lam: 'Lan', can_cu: 'Lan gửi bảng kê nhé', tin_so: 2, han_ngay: '2026-12-29', gio_hen: '15:00', ...o });
  assert.deepEqual(docKetQuaLo({ viec: [], viec_nguoi_khac: [dong(), dong({ tieu_de: 'Gửi' }), dong({ nguoi_lam: ' ' }), dong({ can_cu: null }), null, dong({ han_ngay: '2026-13-40', gio_hen: '25:00', tin_so: 'x' })] }).nguoi_khac, [
    { tieu_de: 'Gửi bảng kê', nguoi_lam: 'Lan', can_cu: 'Lan gửi bảng kê nhé', tin_so: 2, han_ngay: '2026-12-29', gio_hen: '15:00' },
    { tieu_de: 'Gửi bảng kê', nguoi_lam: 'Lan', can_cu: 'Lan gửi bảng kê nhé', tin_so: null, han_ngay: null, gio_hen: null },
  ]);
  assert.equal(docKetQuaLo({ viec: [], viec_nguoi_khac: Array.from({ length: 9 }, () => dong()) }).nguoi_khac.length, 5);
  assert.deepEqual(docKetQuaLo('{"viec":[]}').nguoi_khac, []);
});

// Ba mức: gọi đích danh (thẻ gọi, "Lan ơi") thì chỉ xét tin đó; chỉ viết tên thì cả lô tin phải không có dấu hiệu nào của người dùng; còn lại không tự ghi.
const GOI = [['@Lan gửi bảng kê giúp chị nhé'], ['Lan ơi em gửi bảng kê nhé'], ['@Thu Lan Tran e gửi bảng kê trước 15h', 'Thu Lan Tran'], ['@Thu Lan Tran e gửi bảng kê trước 15h'], ['@Lan TTX gửi bảng kê nhé', 'Lan TTX'], ['@Dũng A-b-c rà lại bảng kê nhé', 'Dũng A-b-c'],
  ['Anh @anh khoi ơi, bảng kê em soạn rồi, anh rà lại nhé', 'anh khoi'], ['Nhờ chị @Thu Lan xem bảng kê giúp em ạ', 'Thu Lan'], ['@Hoài và @Lan xem bảng kê nhé'], ['@anh khoi với @Lan xem bảng kê nhé'], ['@Nhã Anh và @Lan xem bảng kê nhé'], ['@Dũng A-b-c , @Lan xem bảng kê nhé'], ['@Lan @Dũng rà bảng kê nhé'], ['@Lan 97 gửi bảng kê nhé', 'Lan 97'],
  ['@Dũng ơi báo Lan gọi bên kho nhé'], ['Lan chị ơi, bảng kê tháng này đủ chưa ạ'], ['bảng kê kho @Lan bắt đầu rà từ mai nhé'], ['có cần thêm gì vào bảng kê không ạ @Lan']];
const CHI_TEN = [['Lan gửi bảng kê nhé'], ['chị Lan chuẩn bị bảng kê', 'chị Lan'], ['Anh Bùi Văn Sơn gửi bảng kê giúp em', 'Bùi Văn Sơn'], ['nhờ Lan với Dũng gửi bảng kê'], ['chị Lan nhớ gửi bảng kê nhé'], ['Lan: gửi bảng kê'], ['hôm nay để Lan gửi bảng kê'], ['Bảng kê Lan làm nhé'], ['Bảng kê giao Lan làm'],
  ['Lan gui bang ke nhe'], ['Hoa và Lan gửi bảng kê nhé'], ['Nhã Anh và Lan gửi bảng kê nhé'], ['Hoa, Lan gửi bảng kê nhé'], ['Chị duyệt rồi. Lan gửi bảng kê nhé'], ['Thu Lan gửi bảng kê nhé', 'Thu Lan'], ['Lan gửi bảng kê, chị duyệt rồi']];
const NHAC_HA = { them: [nhom('anh Hà xem giúp em hợp đồng với ạ')] };
const NOI_ROI = { them: [nhom('ok', { nguoi_gui: 'Tôi' })] };

test('trong nhóm, gọi đích danh người khác bằng thẻ gọi hay "ơi": việc của người đó, tên người dùng ở tin khác không đổi kết quả', () => {
  for (const [noi, nguoi = 'Lan'] of GOI) for (const o of [{}, NHAC_HA, TOI_NOI, NOI_ROI, { truoc: [{ noi_dung: 'anh Hà ơi' }] }]) assert.equal(xet(noi, { nguoi_lam: nguoi }, o), 'khac', noi);
});

test('có thẻ gọi mà câu nói về người đó chứ không nhờ người đó: không tự ghi', () => {
  for (const noi of ['@Lan hoặc anh gửi bảng kê giúp em', '@Lan không có ở đây thì anh gửi bảng kê giúp em', '@Lan chưa về, anh gửi bảng kê giúp em', '@Lan đi công tác, anh gửi bảng kê giúp em', '@Lan hôm nay không đi làm, anh gửi bảng kê giúp em',
    '@Lan nhờ anh kê bàn giúp em', 'Theo ý @Lan thì anh gửi bảng kê trước', '@Lan không phải gửi bảng kê, anh gửi nhé', '@Lan khỏi gửi bảng kê, anh gửi nhé', '@Lan thôi không gửi bảng kê nữa nhé', 'Giúp @Lan làm bảng kê nhé', 'Giục @Lan làm bảng kê nhé', 'Giục Lan làm bảng kê nhé',
    'Kêu @Lan làm bảng kê nhé', 'Hướng dẫn @Lan làm bảng kê nhé', '@Lan hôm qua gửi bảng kê thiếu, anh gửi lại nhé', '@Lan tuần trước gửi bảng kê thiếu, anh gửi lại nhé', 'Lan tối qua gửi bảng kê thiếu, anh gửi lại nhé', '@Lan bảng kê đến đâu rồi em', 'Vâng, @Lan bảng kê đến đâu rồi em', 'gửi bảng kê giúp chị @Lan', '@Lan bảo gửi bảng kê nhé', '@Lan bao gui bang ke nhe', '@Lan dang lam bang ke nhe', '@Lan dung gui bang ke nhe', 'Lan dung gui bang ke nhe', 'Thu Lan gửi bảng kê nhé', 'Chị duyệt rồi. Giục Lan gửi bảng kê nhé']) {
    assert.equal(xet(noi), 'bo', noi);
    assert.equal(xet(noi, {}, NHAC_HA), 'hoi', noi);
  }
});

test('câu còn một người không nêu tên sắp làm gì đó: việc có khi là của người ấy nên không tự ghi', () => {
  for (const noi of ['Lan làm không kịp đâu, anh làm đi', 'Lan nộp bảng kê hôm qua, anh xem chưa', 'Lan nộp bảng kê hôm qua, anh duyệt giúp em', 'Lan gửi anh bảng kê, anh duyệt giúp em', 'Lan gửi anh bảng kê để anh duyệt', 'Lan gửi bảng kê, chị duyệt', 'Lan in nhãn, em gửi bảng kê nhé',
    'Anh in nhãn nhé, Lan gửi bảng kê', 'Lan gửi bảng kê, còn anh in nhãn nhé', 'Lan gửi bảng kê, mình in nhãn nhé', '@Lan làm bảng kê sai, anh sửa giúp em', '@Lan gửi bảng kê thiếu rồi, nhờ thầy gửi lại giúp em', 'Lan: gửi bảng kê, anh ký',
    '@Lan in giúp anh Dũng bảng kê, anh duyệt giúp em', 'Lan gửi bảng kê, anh cho ý kiến nhé', 'Lan gửi bảng kê, sếp quyết giúp em', 'Lan gửi bảng kê, nhờ anh cấp quyền giúp em', '@Lan gửi bảng kê, anh cấp quyền giúp em', 'Lan gửi bảng kê, anh confirm giúp em', 'Lan ơi gửi bảng kê, anh duyệt giúp em', 'Lan ơi, nhớ gửi bảng kê, anh duyệt giúp em', 'Lan ơi em gửi bảng kê, anh duyệt giúp em', '@Lan, em gửi bảng kê, anh duyệt giúp em', 'Chị Lan ơi, chị gửi bảng kê, anh duyệt giúp em', 'Lan em ơi, em gửi bảng kê, anh duyệt giúp em',
    'Anh giao Lan soạn bảng kê nhé', 'Chị nhờ Lan gửi bảng kê nhé', 'Anh để @Lan gửi bảng kê nhé', 'Hôm nay anh để Lan gửi bảng kê nhé']) {
    assert.equal(xet(noi), 'bo', noi);
    assert.equal(xet(noi, {}, NHAC_HA), 'hoi', noi);
  }
  // Người ấy có tên, đã làm xong, chính là người được gọi hay người đang nhờ ("giúp chị"), hoặc AI đã tách phần của người dùng.
  deu('khac', ['Lan gửi bảng kê, anh Dũng in nhãn nhé', 'Lan gửi bảng kê nhé, chị duyệt rồi', '@Lan gửi bảng kê nhé, em in cả nhãn giúp chị', '@Lan ơi, anh gửi bảng kê giúp em nhé', 'Lan em gửi bảng kê nhé', 'Chị duyệt rồi. Lan gửi bảng kê nhé', 'em nhờ Lan gửi bảng kê ạ',
    'Lan in giúp thầy bảng kê, mai thầy qua lấy', '@Lan gửi giúp chị bảng kê nhé, chị tổng hợp chiều nay', 'Lan xem lại bản a sửa nhé', 'Lan gửi bảng kê nhé, chị cảm ơn nhiều lắm', '@Lan gửi bảng kê, báo chị nhé',
    'Lan ơi chị gửi bảng kê rồi, em in nhãn nhé', 'Lan ơi em gửi bảng kê rồi, chị in nhãn nhé', 'Lan ơi em gửi bảng kê nhé, chị duyệt rồi', 'Lan ơi chị soạn bảng kê, em gửi giúp chị nhé', 'Lan ơi em gửi bảng kê, in nhãn giúp chị']);
  for (const noi of ['Anh Dũng ơi em soạn bảng kê, anh gửi giúp em nhé', 'Anh Dũng ơi, em gửi bảng kê đây, anh duyệt giúp em']) assert.equal(xet(noi, { nguoi_lam: 'anh Dũng', can_cu: noi.split(', ').at(-1) }), 'khac', noi);
  // Gọi "chị Lan" mà câu nhờ nói "anh" thì người phải làm là người khác.
  for (const [mong, noi, can_cu] of [['bo', 'Chị Lan ơi, em gửi bảng kê rồi. Anh duyệt giúp em', 'Anh duyệt giúp em'], ['bo', 'Chị Lan ơi, em soạn bảng kê rồi, anh duyệt giúp em nhé', 'anh duyệt giúp em nhé'], ['bo', 'Lan em ơi, kho đang hỏi, anh gửi bảng kê giúp chị nhé', 'anh gửi bảng kê giúp chị nhé'],
    ['khac', 'Chị Lan ơi, sếp hỏi bảng kê, chị gửi giúp em nhé', 'chị gửi giúp em nhé'], ['khac', 'Lan em ơi, kho hỏi bảng kê, em gửi giúp chị', 'em gửi giúp chị'], ['khac', 'Chị Lan ơi, em soạn bảng kê rồi. Gửi giúp em nhé', 'Gửi giúp em nhé']]) assert.equal(xet(noi, { nguoi_lam: 'chị Lan', can_cu }), mong, noi);
  assert.equal(xet('Lan gửi bảng kê, anh rà hợp đồng giúp em', {}, { daTach: true }), 'khac');
  assert.equal(xet('Lan gửi bảng kê nhé. Anh rà hợp đồng giúp em', { can_cu: 'Lan gửi bảng kê nhé' }), 'khac', 'người ấy ở câu khác');
});

test('câu kể về người đó (cần, hỏi, báo, xác nhận, chuyện hôm qua), hay vế trước đang nhờ người không nêu tên: không tự ghi', () => {
  for (const noi of ['Lan cần báo cáo gấp', 'Lan hỏi bảng kê đâu', 'Lan báo bảng kê thiếu', 'Lan xác nhận tham gia buổi kiểm kho', 'Lan nhận bảng kê', 'Lan nộp bảng kê hôm qua', 'Lan gửi bảng kê tuần trước', 'Lan gửi bảng kê lúc nãy',
    'Xem giúp em hợp đồng, Lan gửi bảng kê', 'Anh trưởng phòng xem giúp, Lan gửi bảng kê', 'Lan gửi bảng kê, trưởng phòng duyệt giúp em', '@Lan gửi bảng kê, phó phòng ký nhé',
    'Anh Dũng bảo là "Lan gửi bảng kê", nhưng chị thấy chưa ổn', 'Dũng nhắn “Lan gửi bảng kê nhé” nhưng chưa rõ']) {
    assert.equal(xet(noi), 'bo', noi);
    assert.equal(xet(noi, {}, NHAC_HA), 'hoi', noi);
  }
  deu('khac', ['Lan hỏi lại bên kho nhé', 'Lan báo lại bên kho giúp chị', 'Dũng in nhãn giúp chị, Lan gửi bảng kê nhé', 'Kho báo thiếu bảng kê, Lan gửi lại nhé', '@Lan gửi lại bảng kê hôm qua giúp chị', 'Lan gửi bảng kê, nhớ ghi số giúp chị', 'Lan gửi bảng kê, trưởng phòng duyệt rồi']);
  for (const noi of ['hôm qua em gửi bảng kê ạ', 'em gửi bảng kê hôm qua ạ', 'lúc nãy em gửi bảng kê ạ']) assert.equal(xet(noi, { nguoi_lam: 'Bình' }), 'bo', noi);
  assert.equal(xet('hôm qua em bận, hôm nay em gửi bảng kê ạ', { nguoi_lam: 'Bình' }), 'khac');
});

test('câu hỏi thăm người khác đã làm chưa: việc vẫn là của người đó; hỏi thăm cả người dùng thì không tự ghi', () => {
  deu('khac', ['Lan ơi em gửi bảng kê xong chưa ạ', '@Lan gửi bảng kê chưa em', '@Lan gửi bảng kê được không em?']);
  deu('hoi', ['Lan gửi bảng kê nhé, anh Hà duyệt chưa ạ']);
  deu('bo', ['Lan gửi bảng kê nhé, anh duyệt chưa ạ']); // còn một người không nêu tên phải duyệt
});

test('"Lan ơi" là hết lời gọi, dù sau đó không có dấu phẩy: câu nhờ ở vế sau là nói với Lan', () => {
  for (const [noi, can_cu, nguoi_lam = 'Lan'] of [['Lan ơi cô quên mật khẩu rồi, em gửi lại bảng kê giúp cô nhé', 'em gửi lại bảng kê giúp cô nhé'], ['Lan ơi kho đang thiếu sách, nhớ gửi bảng kê trước thứ Sáu nhé', 'nhớ gửi bảng kê trước thứ Sáu'],
    ['Anh Dũng ơi máy in hỏng rồi, anh gọi thợ giúp em với ạ', 'anh gọi thợ giúp em với ạ', 'anh Dũng'], ['@Lan ơi bên kho hỏi bảng kê, em gửi giúp chị', 'em gửi giúp chị']]) assert.equal(xet(noi, { can_cu, nguoi_lam }), 'khac', noi);
  deu('bo', ['chị ơi Lan gửi bảng kê nhé', 'Em ơi Lan gửi bảng kê nhé']);
  deu('khac', ['Lan ơi in bảng kê giúp em với mấy bạn nhé', '@Lan chị ơi kiểm tra bảng kê giúp em với cả tổ nhé']);
  deu('hoi', ['Lan ơi bên mình gửi bảng kê nhé', 'Lan ơi mọi người gửi bảng kê nhé', 'Lan ơi gửi bảng kê nhé, các thầy cô xem lại giúp em']);
  deu('khac', ['Lan update bảng kê nhé', '@Lan xuất bảng kê giúp chị', 'Lan photo bảng kê nhé', '@Lan kiểm kê kho giúp chị nhé']);
});

test('giữa tên và động từ có chữ chỉ giờ sắp tới, chữ đệm, hay tên đứng riêng một vế: vẫn là lời nhờ người đó', () => {
  deu('khac', ['@Lan chiều nay gửi bảng kê nhé', '@Lan mai em gửi bảng kê nhé', 'Lan mai gửi bảng kê nhé', '@Lan trước 5h gửi bảng kê nhé', 'Lan sáng thứ Hai tuần sau gửi bảng kê nhé', '@Lan vui lòng gửi bảng kê giúp chị', '@Lan chieu nay gui bang ke nhe',
    'gửi bảng kê giúp chị nhé @Lan', '@Lan nhé, gửi bảng kê trước 5h', '@Lan: gửi bảng kê', '@Lan\nGửi bảng kê trước 5h', 'Lan ới, gửi bảng kê giúp chị']);
  // Người dùng tên Mai: "Lan Mai gửi" có khi là hai người.
  assert.equal(xet('Lan Mai gửi bảng kê nhé', {}, { tenToi: 'Lê Thị Mai' }), 'bo');
});

test('gọi tên người dùng bằng chữ thường, không có chữ xưng hô, ở đầu câu', () => {
  deu('hoi', ['này hà, @Lan gửi bảng kê chưa', 'ê hà, để Lan gửi bảng kê nhé', 'hà ui, bảo Lan gửi lại bảng kê nhé', 'hà nhờ Lan gửi bảng kê nhé', 'hà để Lan gửi bảng kê nhé', 'ok hà, Lan gửi bảng kê nhé', 'hà bảo Lan gửi bảng kê nhé']);
  assert.equal(xet('Lan tuần này thu bảng kê nhé', {}, { tenToi: 'Phạm Thu' }), 'bo', '"thu" ở đây là động từ');
});

test('người được nhờ chuyển lời nhờ cho người dùng, hay người dùng nhận làm, ở tin sau: hỏi', () => {
  const sau = (noi, tu, x = {}, o = {}) => xet('@Lan gửi bảng kê giúp chị nhé', x, { them: [nhom(noi, { nguoi_gui: tu })], ...o });
  for (const noi of ['em bận mất rồi, nhờ anh Hà giúp em với ạ', 'Hà gửi giúp em nhé']) assert.equal(sau(noi, 'Thu Lan'), 'hoi', noi);
  for (const noi of ['để anh gửi cho', 'ok, để anh', 'De anh gui cho', 'thôi để mình làm']) assert.equal(sau(noi, 'Tôi'), 'hoi', noi);
  assert.equal(xet('Anh Dũng ơi in giúp em nhãn', { nguoi_lam: 'Dũng' }, { them: [nhom('nhờ Hà nhé, anh đang ngoài đường', { nguoi_gui: 'Dũng' })] }), 'hoi');
  // Lời người dùng chép trong tin tệp gộp cũng tính.
  for (const [loi, mong] of [['để anh gửi', 'hoi'], ['ok em', 'khac']]) assert.equal(xet(`Gửi tệp: ke.xlsx\nBình: @Lan gửi bảng kê nhé | Tôi: ${loi}`, { can_cu: '@Lan gửi bảng kê nhé' }), mong, loi);
  // Người khác nhắc tên người dùng về chuyện khác, người dùng chỉ đáp lời, hay lời đó ở tin trước lời nhờ: vẫn là việc của Lan.
  for (const [noi, tu] of [['anh Hà xem hợp đồng nhé', 'Bình'], ['vâng ạ', 'Thu Lan'], ['để em gửi ạ', 'Thu Lan'], ['ok em', 'Tôi'], ['cảm ơn em', 'Tôi']]) assert.equal(sau(noi, tu), 'khac', noi);
  for (const [noi, tu] of [['anh Hà ơi, em gửi anh hợp đồng', 'Thu Lan'], ['để anh gửi hợp đồng', 'Tôi']]) {
    const tin = [nhom(noi, { nguoi_gui: tu }), nhom('@Lan gửi bảng kê giúp chị nhé')];
    assert.equal(xetNguoiKhac({ tieu_de: 'Gửi bảng kê', nguoi_lam: 'Lan', can_cu: '@Lan gửi bảng kê', tin_so: 2 }, { tin, tenToi: TOI }).cua, 'khac', noi);
  }
  // AI đã tách việc của người dùng từ tin sau thì phần của họ đã có.
  const hai = [nhom('@Lan gửi bảng kê giúp chị nhé'), nhom('em bận mất rồi, nhờ anh Hà giúp em với ạ', { nguoi_gui: 'Thu Lan' })];
  assert.equal(xetNguoiKhac({ tieu_de: 'Gửi bảng kê', nguoi_lam: 'Lan', can_cu: '@Lan gửi bảng kê', tin_so: 1 }, { tin: hai, tenToi: TOI, tinCoViec: new Set([hai[1]]) }).cua, 'khac');
});

test('"Lan gửi rồi" là lời báo đã làm, không phải lời nhờ', () => {
  for (const noi of ['Lan gửi bảng kê rồi ạ', 'Lan gửi bảng kê rồi', '@Lan gửi bảng kê rồi nhé', 'Lan gửi thiếu bảng kê rồi, anh gửi lại giúp em', 'Lan gui bang ke roi a', 'Lan gửi bảng kê rồi a', 'Lan gửi bảng kê rồi anh ạ']) {
    assert.equal(xet(noi), 'bo', noi);
    assert.equal(xet(noi, {}, NHAC_HA), 'hoi', noi);
  }
  deu('khac', ['Lan gửi bảng kê rồi báo chị nhé', 'Lan in nhãn rồi anh Dũng dán nhé', '@Lan, bảng kê gửi rồi, em in nhãn nhé', '@Lan gửi bảng kê đi, muộn rồi']);
});

test('trong nhóm, chỉ viết tên: tự ghi khi cả lô không có dấu hiệu nào của người dùng, có thì hỏi', () => {
  for (const [noi, nguoi = 'Lan'] of CHI_TEN) {
    assert.equal(xet(noi, { nguoi_lam: nguoi }), 'khac', noi);
    for (const o of [NHAC_HA, TOI_NOI, NOI_ROI, { truoc: [{ noi_dung: 'anh Hà ơi' }] }, { them: [nhom('mọi người nộp báo cáo nhé')] }]) assert.equal(xet(noi, { nguoi_lam: nguoi }, o), 'hoi', noi);
    assert.equal(xet(noi, { nguoi_lam: nguoi }, { truoc: [{ noi_dung: 'anh Hà ơi' }, { noi_dung: 'ok' }] }), 'khac', `${noi}: ở tin trước nữa thì không tính`);
  }
});

test('tên không đứng ở chỗ người phải làm: chưa rõ ai làm nên không tự ghi', () => {
  const ds = ['gửi Lan bảng kê nhé', 'gửi cho Lan bảng kê nhé', 'gửi cho @Lan bảng kê nhé', 'anh gửi @Lan bảng kê nhé', 'gửi cho chị Lan kiểm tra bảng kê nhé', 'gửi cho Hoa, Lan bảng kê nhé', 'báo Lan gọi bên kho nhé', 'nhắc @Lan gửi bảng kê nhé', 'chị nhắc Lan gửi bảng kê nhé',
    'cảm ơn @Lan, gửi lại bảng kê giúp em nhé', 'bảng kê của Lan gửi lại giúp em nhé', 'Lan đang giữ bảng kê đấy ạ', 'gửi bảng kê trước 5h nhé, cc @Lan', 'gửi bảng kê đi, Lan chờ từ sáng', 'xin Lan số liệu rồi gửi bảng kê nhé', 'xem lại bảng kê Lan gửi nhé', 'nếu Lan gửi bảng kê thì làm tiếp nhé',
    'chờ @Lan gửi bảng kê rồi làm tiếp nhé', 'trao đổi với @Lan rồi gửi bảng kê nhé', 'theo Lan: gửi bảng kê trước', 'chị ơi, Lan gửi bảng kê nhé', 'ok em, @Lan gửi bảng kê nhé', 'Chị đưa sách cho @Lan rồi, gửi lại bảng kê nhé'];
  deu('bo', ds);
  for (const o of [NHAC_HA, TOI_NOI, NOI_ROI]) deu('hoi', ds, {}, o);
  // Câu căn cứ AI trích bắt đầu ngay từ tên, hay "Lan:" là lời của Lan trong tin tệp gộp.
  for (const [noi, can_cu] of [['gửi cho Lan kiểm tra bảng kê nhé', 'Lan kiểm tra bảng kê'], ['Gửi tệp: ke.xlsx\nLan: gửi bảng kê nhé | An: vâng', 'Lan: gửi bảng kê nhé']]) {
    assert.equal(xet(noi, { can_cu }), 'bo', noi);
    assert.equal(xet(noi, { can_cu }, NHAC_HA), 'hoi', noi);
  }
  assert.equal(xet('em nhờ @Lan gửi bảng kê nhé'), 'khac');
  assert.equal(xet('em nhờ @Lan gửi bảng kê nhé', {}, TOI_NOI), 'hoi', '"em" có thể là người dùng: được bảo đi nhờ Lan');
});

test('làm cùng một người không nêu tên thì luôn hỏi: người đó có thể là người dùng', () => {
  deu('hoi', ['anh và Lan gửi bảng kê nhé', 'anh và @Lan gửi bảng kê nhé', 'anh với Lan gửi bảng kê nhé', 'Lan với anh gửi bảng kê nhé', '@Lan và em gửi bảng kê nhé', 'anh cùng Lan rà bảng kê nhé', 'nhờ anh với @Lan rà bảng kê nhé', 'hà với Lan gửi bảng kê nhé', 'Lan với hà gửi bảng kê nhé', 'Lan với mọi người gửi bảng kê nhé',
    '@Lan với cả nhóm làm bảng kê nhé', 'Lan và những người còn lại gửi bảng kê nhé', 'Lan và hai bạn còn lại gửi bảng kê nhé', 'Lan và các thành viên gửi bảng kê nhé', 'bọn mình với Lan làm bảng kê nhé', 'các anh chị và Lan gửi bảng kê nhé', 'cac anh chi va Lan gui bang ke nhe', 'Lan cung moi nguoi ra lai bang ke nhe',
    'Lan và ai chưa nộp thì gửi bảng kê nhé', 'Lan phối hợp với cả nhóm làm bảng kê nhé', 'Lan gửi bảng kê cùng cả nhà nhé', 'Hoa, Lan và em gửi bảng kê nhé']);
  deu('khac', ['Lan và Dũng gửi bảng kê nhé', '@Lan với @Dũng A-b-c gửi bảng kê nhé', 'Lan, Dũng và Hoa gửi bảng kê nhé', '@Lan gửi bảng kê cho chị với nhé', 'Nhờ @Lan với ạ, bảng kê gấp lắm']);
});

test('tên của người dùng ở bất kỳ kiểu gõ nào trong cùng tin thì hỏi', () => {
  deu('hoi', ['a hà với Lan gửi bảng kê giúp e nhé', 'anh ha với Lan gửi bảng kê giúp e nhé', '@Ha @Lan gửi bảng kê nhé', '@Hà TTX, Lan gửi bảng kê nhé', 'Hà ơi, Lan gửi bảng kê nhé', 'Minh Hà và Lan gửi bảng kê nhé', 'minh ha và Lan gửi bảng kê nhé',
    'sếp Hà với Lan gửi bảng kê nhé', 'thầy Hà, Lan gửi bảng kê nhé', 'Dear Hà, Lan gửi bảng kê nhé', 'Mr Ha, Lan gửi bảng kê nhé', '@Hà Gửi em bảng kê, Lan kiểm nhé', 'ANH HÀ XÁC NHẬN BẢNG KÊ, Lan gửi nhé', 'anh Minh với Lan gửi bảng kê nhé', '@Hà Lê Lan gửi bảng kê nhé',
    'Lan gửi bảng kê cho @hà nhé', 'dear hà, Lan gửi bảng kê nhé', 'Lan gửi bảng kê. Nhờ Hà xem giúp', '@Lan gửi bảng kê cho Hà ký nhé', '@Lan gửi bảng kê nhé anh Hà', 'Lan+Hà gửi bảng kê nhé', 'Lan/Hà gửi bảng kê nhé', 'Lan-Hà gửi bảng kê nhé', 'Lan Hà Dũng gửi bảng kê nhé', '@Lan @Thầy Hà Dự Án gửi bảng kê nhé',
    '@Lan @HaLM gửi bảng kê nhé', '@Lan @minhha gửi bảng kê nhé', '@Lan @LeMinhHa gửi bảng kê nhé', '@Lan @ha.le gửi bảng kê nhé']);
  // Viết thường: có "ơi" đi sau, hoặc đúng dấu và đứng ở chỗ của một tên.
  deu('hoi', ['hà ơi, gửi bảng kê cho Lan nhé', 'hà ơi, Lan gửi bảng kê nhé', 'ha oi, Lan gui bang ke nhe', '@Lan gửi bảng kê rồi hà xem nhé', '@Lan gửi bảng kê cho hà nhé', '@Lan, hà gửi bảng kê nhé', 'hà nhé, bảng kê gửi cho Lan', '@Lan nhắc hà gửi bảng kê nhé']);
  deu('khac', ['Lan gửi bảng kê ra Hà Nội nhé', 'Lan gửi bảng kê cho em Hà Yến nhé', 'Lan gửi bảng kê cho chị Thu Hà nhé', '@Hà Yến @Lan gửi bảng kê nhé', 'Lan gửi bảng kê, sinh viên năm hà rầm', 'Lan gửi bảng kê vào ha@vi-du.vn nhé', 'Lan gửi bảng kê vào kho@ha.vn nhé', 'Lan gửi bảng kê hàng ngày nhé',
    'Lan gửi bảng kê cho Ngọc Hà nhé', 'Lan gửi bảng kê cho Minh nhé', 'Lan gửi bảng kê cho chị Hạ nhé', 'Lan gui bang ke ha nhe', '@Lan gửi bảng kê cho Lê Minh Tuấn nhé']);
  // "@Nhã Anh gửi" có thể là gọi người dùng tên Nhã rồi xưng "anh"; "Nguyễn Minh Hà" trùng cả đệm lẫn tên. Không chắc thì hỏi.
  for (const [nguoi, tenToi] of [['Nhã Anh', 'Phạm Nhã'], ['Nguyễn Minh Hà', TOI]]) assert.equal(xet(`@${nguoi} gửi bảng kê nhé`, { nguoi_lam: nguoi }, { tenToi }), 'hoi', nguoi);
});

test('cùng tin có nhắc người dùng hay gọi cả nhóm: AI đã tách phần của người dùng từ tin đó thì chỉ xét vế có tên người làm', () => {
  const cau = 'Lan gửi bảng kê';
  for (const [noi, can_cu = cau, nguoi_lam = 'Lan'] of [['Lan gửi bảng kê, Dũng in nhãn, anh Hà rà hợp đồng nhé'], ['Lan gửi bảng kê, Dũng in nhãn, anh Hà rà hợp đồng nhé', 'Dũng in nhãn', 'Dũng'], ['@Lan gửi bảng kê, @Dũng in nhãn, @Hà rà hợp đồng nhé', '@Dũng in nhãn', 'Dũng'],
    [`Chị duyệt rồi. ${cau} nhé. Anh Hà xem hợp đồng giúp em`], [`Phân công:\n- ${cau}\n- Hà rà hợp đồng`], [`Anh Hà ơi, ${cau} nhé, anh rà hợp đồng giúp em`], [`${cau} còn anh Hà rà hợp đồng nhé`], [`${cau} rồi anh Hà ký nhé`], [`${cau} nhé. Cả nhà nộp báo cáo trước 15h`], [`${cau}, mọi người góp ý nhé`],
    ['Lan gửi bảng kê, Dũng in nhãn, anh Hà rà hợp đồng nhé', 'Lan gửi bảng kê, Dũng in nhãn, anh Hà rà hợp đồng']]) {
    assert.equal(xet(noi, { can_cu, nguoi_lam }), 'hoi', noi);
    for (const o of [{}, TOI_NOI]) assert.equal(xet(noi, { can_cu, nguoi_lam }, { ...o, daTach: true }), 'khac', noi);
  }
  // Cùng làm với người dùng thì vẫn hỏi, dù AI đã tách cho họ một việc khác.
  for (const noi of ['anh Hà với Lan gửi bảng kê, anh Hà rà hợp đồng nhé', 'Hà, Lan gửi bảng kê, Hà rà hợp đồng nhé', '@Lan ơi, bảng kê này em và anh Hà rà lại nhé']) assert.equal(xet(noi, {}, { daTach: true }), 'hoi', noi);
  // AI trích đúng câu nhờ Lan nhưng tên việc lại là việc nhờ người dùng ở câu khác.
  assert.equal(xet('@Lan in nhãn nhé\n@Hà soạn tờ trình mua giá sách', { can_cu: '@Lan in nhãn', tieu_de: 'Soạn tờ trình mua giá sách' }), 'hoi');
  // Dấu hiệu ở tin khác của lô cũng vậy: tin đó đã sinh việc cho người dùng thì không tính nữa.
  const tin = [nhom('Lan gửi bảng kê nhé'), nhom('anh Hà rà hợp đồng nhé')];
  const hai = (co) => xetNguoiKhac({ tieu_de: 'Gửi bảng kê', nguoi_lam: 'Lan', can_cu: 'Lan gửi bảng kê nhé', tin_so: 1 }, { tin, tenToi: TOI, tinCoViec: new Set(co) }).cua;
  assert.deepEqual([hai([]), hai([tin[1]])], ['hoi', 'khac']);
});

test('lời gọi cả nhóm thì người dùng cũng nằm trong đó; cả nhóm chỉ là người nhận hay đối tượng của việc thì không', () => {
  deu('hoi', ['mọi người gửi bảng kê nhé, Lan tổng hợp', 'Lan và cả nhà gửi bảng kê nhé', '@All Lan gửi bảng kê nhé', 'mn ơi, Lan gửi bảng kê nhé', 'Lan và các anh chị gửi bảng kê nhé', 'Dear all, Lan gửi bảng kê nhé', 'Kính gửi Trung tâm, Lan gửi bảng kê nhé', 'các bạn và Lan gửi bảng kê nhé', 'Lan và thầy cô gửi bảng kê nhé', 'nhắc @All, Lan gửi bảng kê nhé',
    'moi nguoi va Lan gui bang ke nhe', 'ca nha oi Lan gui bang ke nhe', 'a/c nộp báo cáo nhé, @Lan gửi bảng kê', 'mọi ng nộp báo cáo nhé, @Lan gửi bảng kê', 'cả khoa nộp báo cáo nhé, @Lan gửi bảng kê', '@Lan gửi bảng kê, nhắc cả nhà nộp báo cáo nhé', '@Lan để bên mình gửi bảng kê nhé', '@Lan nhờ phòng mình gửi bảng kê nhé'],
  );
  // AI ghi tên người nhận: chưa rõ ai làm, mà câu lại nói với cả nhóm.
  deu('hoi', ['Từng người gửi bảng kê cho Lan nhé', 'mỗi người gửi Lan một bảng kê nhé', 'Phòng mình gửi bảng kê cho Lan nhé', 'team mình gửi Lan bảng kê nhé', 'Ai chưa có thì gửi bảng kê cho Lan nhé', 'Nhắc cả nhà gửi bảng kê cho Lan nhé', 'mấy bạn gửi bảng kê cho Lan nhé', 'cả trung tâm gửi bảng kê cho Lan nhé']);
  for (const nguoi_lam of ['Ai', 'Ai chưa có']) assert.equal(xet('Ai chưa có bảng kê thì gửi nhé', { nguoi_lam }), 'hoi', nguoi_lam);
  deu('khac', ['Lan gửi bảng kê cho mọi người nhé', 'Lan nhắc cả nhà nộp bảng kê nhé', 'Lan báo các anh chị là đã có bảng kê nhé', '@Lan tổng hợp số liệu các phòng vào bảng kê nhé', '@Lan xin ý kiến các anh chị rồi gửi bảng kê nhé', '@Lan đôn đốc các khoa nộp bảng kê nhé', 'Lan gọi điện mời các thầy cô rồi làm bảng kê nhé',
    '@Lan gửi bảng kê lên nhóm để mọi người xem nhé', '@Lan đối chiếu giúp chị với các thầy cô nhé', '@Lan gửi bảng kê bên mình nhé', 'Tôi thấy có bảng kê rồi, @Lan gửi nhé', 'Kể cả trường hợp thiếu thì @Lan cứ gửi bảng kê nhé']);
});

test('AI ghi người làm chính là người dùng thì là việc của người dùng', () => {
  for (const nguoi of ['Hà', 'anh Hà', '@Minh Hà', 'Minh Ha', 'ha', 'Lê Minh Hà', 'thầy Hà', 'Hà Lê', 'Tôi', 'người dùng']) assert.equal(xet('anh Hà gửi bảng kê giúp em', { nguoi_lam: nguoi }), 'toi', nguoi);
  assert.equal(xet('em Nhã Anh gửi bảng kê giúp chị', { nguoi_lam: 'Nhã Anh' }, { tenToi: 'Phạm Nhã' }), 'khac');
  assert.equal(xet('Minh gửi bảng kê giúp chị', { nguoi_lam: 'Minh' }), 'hoi', 'chỉ trùng tên đệm');
});

test('đồng nghiệp trùng tên với người dùng tự nhận việc thì là việc của đồng nghiệp', () => {
  for (const nguoi_gui of ['Hà', 'Hà Trần', 'Nguyễn Hà']) {
    assert.equal(xet('dạ để em gửi bảng kê ạ', { nguoi_lam: nguoi_gui }, { nguoi_gui }), 'khac', nguoi_gui);
    assert.equal(xet('anh Hà gửi bảng kê giúp em nhé', { nguoi_lam: 'Hà' }, { nguoi_gui }), 'toi', `${nguoi_gui} nhờ người dùng`);
  }
  assert.equal(xet('để em gửi bảng kê ạ', { nguoi_lam: 'Hà' }, { nguoi_gui: 'Tôi' }), 'toi', 'chính người dùng nhận');
});

test('gọi người dùng kèm đơn vị, chức danh viết hoa, hay bằng tên tài khoản viết liền có dấu: vẫn là người dùng, không phải người khác có tên dài hơn', () => {
  for (const nguoi_lam of ['anh Hà Trung tâm', 'anh Hà Dự án', 'anh Hà Quản lý dự án', 'thầy Hà Khoa Sử', 'anh Hà Phòng Đọc', '@Hà Phòng Đọc', '@Thầy Hà Toán', '@Hà Trung tâm', 'Hà Trung tâm', 'Hà Dự Án', 'anh Hà Đào tạo', '@HàLM', 'MinhHà']) deu('hoi', [`${nguoi_lam} gửi bảng kê giúp em nhé`, `Nhờ ${nguoi_lam} gửi bảng kê`], { nguoi_lam });
  deu('hoi', ['@Lan gửi bảng kê cho thầy Hà Khoa Sử nhé', '@Lan gửi bảng kê, có gì hỏi anh Hà Dự án nhé']);
  assert.equal(xet('Kính gửi anh Hà Trung tâm,\nNhờ anh gửi bảng kê.', { nguoi_lam: 'anh Hà Trung tâm', can_cu: 'Nhờ anh gửi bảng kê.' }, { nguon: 'gmail', nhom: null, nguoi_gui: 'Bình <b@vi-du.vn>', tieu_de: 'Bảng kê' }), 'hoi');
  deu('khac', ['@Lan gửi bảng kê về Hà Trung nhé', '@Lan gửi bảng kê cho anh Hà Yến nhé']);
  deu('khac', ['@Lan gửi bảng kê đi Hải Phòng nhé'], {}, { tenToi: 'Phạm Hải' });
  deu('khac', ['@Lan gửi bảng kê đúng hạn nhé'], {}, { tenToi: 'Nguyễn Hà' }); // "han" là tên tài khoản của Hà N., "hạn" thì không
});

test('tên người viết giống tên đơn vị khi bỏ dấu ("Nhung", "Phong"): tin có dấu thì là tên người, tin gõ không dấu thì hỏi', () => {
  for (const [mong, noi, nguoi_lam] of [['khac', 'Nhung gửi bảng kê nhé', 'Nhung'], ['khac', 'Phong gửi bảng kê nhé', 'Phong'], ['hoi', 'Phong gui bang ke nhe', 'Phong'], ['hoi', 'Phòng gửi bảng kê nhé', 'Phòng'], ['hoi', 'Phòng Đọc gửi bảng kê nhé', 'Phong Doc'], ['hoi', 'Khoa gửi bảng kê nhé', 'Khoa']]) assert.equal(xet(noi, { nguoi_lam }), mong, noi);
});

test('tên tài khoản viết tên trước họ sau, không dấu, kèm chức danh, hoặc hai đầu đều có thể là họ', () => {
  for (const [ten, goi] of [['Khôi Nguyễn', 'Khôi'], ['Hà Nguyễn', 'Hà'], ['Nguyễn Hà', 'Hà'], ['Phạm Khôi', 'Khôi'], ['Khôi', 'Khôi'], ['Phạm Khôi (Kho)', 'Khôi'], ['Phạm Khôi - Kho sách', 'Khôi'], ['Minh Khoi Pham', 'Khôi']]) {
    const cua = (noi, nguoi_lam) => xet(noi, { nguoi_lam }, { tenToi: ten });
    assert.deepEqual([cua(`anh ${goi} gửi bảng kê nhé`, goi), cua(`${goi} ơi, Lan gửi bảng kê nhé`, 'Lan'), cua('Lan gửi bảng kê nhé', 'Lan'), cua(`Lan gui bang ke ${goi === 'Hà' ? 'ha' : 'khoi'} nhe`, 'Lan')], ['toi', 'hoi', 'khac', 'khac'], ten);
    if (/^Khôi N|^Phạm Khôi$/.test(ten)) assert.equal(cua(`Lan gửi bảng kê cho TS. ${/Phạm|Nguyễn/.exec(ten)[0].toUpperCase()} THỊ HOA nhé`, 'Lan'), 'khac', `${ten}: chỉ trùng họ`);
  }
  // Đồng nghiệp chung họ và đệm ("Nguyễn Văn") là người khác.
  for (const noi of ['@Nguyễn Văn Bình gửi bảng kê nhé', 'anh Nguyễn Văn Bình gửi bảng kê giúp em']) assert.equal(xet(noi, { nguoi_lam: 'Nguyễn Văn Bình' }, { tenToi: 'Nguyễn Văn An' }), 'khac', noi);
});

test('trong nhóm, người gửi xưng "em" mà nhận làm thì là việc của họ', () => {
  const tu = (noi, o = {}, x = {}) => xet(noi, { nguoi_lam: 'Bình', ...x }, o);
  const RO = ['dạ để em làm bảng kê ạ', 'em gửi bảng kê ngay đây ạ', 'Vâng, em chuẩn bị bảng kê luôn ạ', 'vâng anh để em gửi lại bảng kê ạ', 'dạ anh, để em làm lại bảng kê ạ', 'Dạ em cảm ơn anh, em gửi lại bảng kê ạ', 'chiều em gửi bảng kê ạ', 'tí nữa em gửi bảng kê cho anh ạ', '10h em gửi bảng kê ạ', 'Bảng kê để em làm ạ',
    'phần bảng kê em làm ạ', 'Em check lại bảng kê rồi báo anh ạ', 'Em làm bảng kê xong gửi anh ạ', 'em tranh thủ làm bảng kê ạ', 'em nhận làm bảng kê ạ', 'em gửi bảng kê trước nhé ạ', 'dạ bên em sẽ gửi bảng kê sớm ạ', 'em sẽ gửi bảng kê sau khi chị Hoa xác nhận ạ', 'dạ, sáng mai em sẽ lên kho lấy bảng kê ạ', 'Bảng kê thì em/cháu sẽ nộp ở thư viện ạ', '@Hà em sẽ gửi bảng kê chiều nay ạ', 'Anh Hà ơi, chiều em sẽ gửi bảng kê ạ'];
  for (const noi of RO) for (const o of [{}, NHAC_HA, TOI_NOI]) assert.equal(tu(noi, o), 'khac', noi);
  // Không có chữ "ạ" thì chỉ chắc khi nói "sẽ", "để em" và người dùng không vừa nói: cấp trên cũng nói "em sẽ làm phần này".
  for (const noi of ['sáng mai em sẽ lên kho lấy bảng kê', 'để em gửi lại bảng kê']) assert.deepEqual([tu(noi), tu(noi, NHAC_HA), tu(noi, TOI_NOI)], ['khac', 'khac', 'hoi'], noi);
  // Giống lời giao việc, còn nhờ ai đó, báo đã làm, hay còn nhắc người dùng: chưa chắc.
  for (const noi of ['để em gửi lại bảng kê nhé', 'Em làm bảng kê trước 5h nhé', 'em sẽ phụ trách bảng kê nhé', 'anh gửi em số liệu thì em sẽ làm bảng kê ạ', 'em sẽ gửi bảng kê ạ, anh duyệt giúp em nhé', 'em sẽ gửi bảng kê được không ạ?', 'chị sẽ gửi bảng kê ạ', 'em gửi bảng kê rồi ạ', 'em làm xong bảng kê ạ', 'anh gửi em xem bảng kê ạ', 'em nhờ anh gửi bảng kê ạ', 'mình gửi lại bảng kê ạ'])
    assert.deepEqual([tu(noi), tu(noi, NHAC_HA), tu(noi, TOI_NOI)], ['bo', 'hoi', 'hoi'], noi);
  for (const noi of ['em sẽ bảo Hà gửi bảng kê ạ', 'để em báo anh Hà gửi bảng kê ạ', 'em gửi bảng kê cho Hà ký ạ']) assert.equal(tu(noi), 'hoi', noi);
  assert.equal(tu('anh Hà với em sẽ làm bảng kê ạ'), 'hoi');
  assert.equal(tu('Mọi người chờ chút, em sẽ gửi bảng kê ạ', {}, { can_cu: 'em sẽ gửi bảng kê ạ' }), 'khac', 'gọi cả nhóm nhưng người gửi nhận làm');
  assert.equal(tu('Anh chờ để em gửi bảng kê ạ'), 'khac');
  assert.equal(tu('để em gửi lại bảng kê ạ. Anh duyệt giúp em nhé', {}, { can_cu: 'để em gửi lại bảng kê ạ' }), 'bo', 'câu sau còn nhờ ai đó');
  assert.equal(tu('mai em sẽ họp với tổ kho ạ', {}, { tieu_de: 'Họp với tổ kho' }), 'hoi', 'cuộc họp có thể có người dùng');
});

test('"em xin", "em hỏi", "em nhắc" là lời xin, lời nhắc người khác, không phải lời nhận việc, trừ khi nói "để em", "em sẽ"', () => {
  const x = { nguoi_lam: 'Bình' };
  for (const noi of ['em xin chữ ký anh vào bảng kê ạ', 'em xin ý kiến anh về bảng kê ạ', 'em xin bảng kê bản mới ạ', 'em nhắc lại bảng kê ạ', 'em hỏi về bảng kê ạ', 'em nhận bảng kê ạ', 'em báo cáo tiến độ bảng kê ạ', 'em mời cô xem bảng kê ạ', 'em đề xuất bỏ bảng kê ạ', 'em góp ý bảng kê ạ']) {
    assert.equal(xet(noi, x), 'bo', noi);
    assert.equal(xet(noi, x, TOI_NOI), 'hoi', noi);
  }
  deu('khac', ['để em hỏi lại bên kho ạ', 'em sẽ nhắc Dũng gửi bảng kê ạ', 'em xin gửi lại bảng kê ạ', 'em nhận làm bảng kê ạ'], x);
});

test('nhắn riêng: không bao giờ tự ghi, vì lời giao việc và lời tự nhận viết giống nhau', () => {
  // "em" là người gửi mà cũng là người dùng: "Em làm bảng kê nhé" do cấp trên nhắn là việc của người dùng.
  deu('hoi', ['anh gửi em bảng kê nhé', 'Anh xem lại bảng kê nhé', 'a nộp bảng kê cho phòng Tài chính nhé', 'Vâng anh gửi em bảng kê nhé', 'em gửi chị bảng kê nhé', 'Em làm bảng kê trước 5h nhé', 'ok em làm bảng kê đi', 'em sẽ phụ trách bảng kê nhé', 'Em tổng hợp bảng kê gửi cô trước thứ Sáu', 'cháu gửi chú bảng kê nhé', 'mình gửi lại bảng kê nhé',
    'em nhờ anh gửi bảng kê', 'em cần bảng kê ạ', 'em gửi bảng kê rồi, anh xem giúp em', 'để em gửi anh ký bảng kê nhé', 'em gửi bảng kê được không ạ?', 'em chưa có bảng kê', 'em sẽ gửi anh Hà ký bảng kê ạ'], { nguoi_lam: 'Bình' }, RIENG);
  deu('hoi', ['anh bảo Lan gửi bảng kê giúp em', 'Lan gửi bảng kê giúp em', '@Lan gửi bảng kê giúp em', 'Lan ơi gửi bảng kê nhé'], {}, RIENG);
  // Lời hứa rõ của người kia thì bỏ như trước nay, không ghi mà cũng không hỏi.
  deu('bo', ['dạ để em làm bảng kê ạ', 'chiều em gửi anh bảng kê ạ', 'vâng anh, để em gửi lại bảng kê ạ', 'em sẽ gửi anh bảng kê trong chiều nay ạ', 'Em check lại bảng kê rồi báo anh ạ'], { nguoi_lam: 'Bình' }, RIENG);
  assert.equal(xet('em sẽ lên gặp anh lúc 3h ạ', { nguoi_lam: 'Bình', tieu_de: 'Gặp Bình' }, RIENG), 'hoi', 'cuộc hẹn với người dùng');
});

test('thư: chỉ tự ghi khi lời chào đầu thư gọi đúng tên người làm; còn lại coi như đang nói với người dùng', () => {
  const thu = (noi_dung, can_cu, o = {}, nguoi_lam = 'Lan') => xet(noi_dung, { tieu_de: 'Gửi lại báo giá', nguoi_lam, can_cu }, { nguon: 'gmail', nhom: null, nguoi_gui: 'Bình <binh@vi-du.vn>', tieu_de: 'Báo giá', ...o });
  assert.equal(thu('Dear Lan,\n\nEm gửi lại chị báo giá trước thứ Sáu nhé.', 'Em gửi lại chị báo giá'), 'khac');
  assert.equal(thu('Dear Lan,\n\nLan gửi lại chị báo giá trước thứ Sáu nhé.', 'Lan gửi lại chị báo giá'), 'khac', 'nhắc lại tên ngay dòng sau');
  assert.equal(thu('Kính gửi: Chị Lan\n\nNhờ chị gửi lại báo giá.', 'Nhờ chị gửi lại báo giá'), 'khac');
  assert.equal(thu('Lan ơi, em gửi lại báo giá giúp chị', 'Lan ơi, em gửi lại báo giá'), 'khac');
  assert.equal(thu('Dear Lan và Dũng,\n\nNhờ hai bạn gửi lại báo giá.', 'Nhờ hai bạn gửi lại báo giá'), 'khac');
  for (const [noi, can_cu] of [['Dear anh,\n\nAnh nhắc Lan gửi lại báo giá giúp em nhé.', 'Anh nhắc Lan gửi lại báo giá'], ['Em chào anh ạ,\n\nNhờ anh báo Lan gửi báo giá.', 'Nhờ anh báo Lan gửi báo giá'], ['Dear anh,\n\nLan gửi lại báo giá trước thứ Sáu nhé.', 'Lan gửi lại báo giá'], ['Kính gửi: Anh Hà,\n\nLan gửi báo giá rồi ạ.', 'Lan gửi báo giá'],
    ['To: Anh Hà\nCc: Lan\n\nLan gửi lại báo giá theo mẫu mới.', 'Lan gửi lại báo giá theo mẫu mới'], ['Kính gửi TS. Hà,\n\nLan gửi lại báo giá nhé.', 'Lan gửi lại báo giá'], ['Dear Lan và Thầy cô,\n\nNhờ gửi lại báo giá.', 'Nhờ gửi lại báo giá'], ['Dear Lan,\n\nEm và anh Hà gửi lại báo giá nhé.', 'Em và anh Hà gửi lại báo giá'], ['Gửi lại giúp chị nhé.', 'Gửi lại giúp chị nhé'],
    ['Dear Lan,\n\nChị @Hoa đã duyệt. Nhờ anh Hà ký.', 'Nhờ anh Hà ký']]) assert.equal(thu(noi, can_cu), 'hoi', noi);
  assert.equal(thu('Xem giúp chị nhé.', 'Nhờ Lan gửi lại báo giá', { tieu_de: 'Nhờ Lan gửi lại báo giá' }), 'hoi', 'lời nhờ chỉ nằm ở tiêu đề thư');
  assert.equal(thu('Dear Lan,\n\nEm gửi lại chị báo giá nhé.', 'Em gửi lại chị báo giá', { tieu_de: 'Gửi anh Hà báo giá' }), 'hoi', 'tiêu đề thư gọi tên người dùng');
  for (const [noi, can_cu] of [['Dear anh,\n\nAnh gửi em báo giá nhé.', 'Anh gửi em báo giá nhé'], ['Chào em,\n\nEm chuẩn bị báo giá và gửi chị trước thứ Sáu.', 'Em chuẩn bị báo giá']]) assert.equal(thu(noi, can_cu, {}, 'Bình'), 'hoi', noi);
  assert.equal(thu('Dear anh,\n\nEm sẽ gửi lại báo giá trong hôm nay ạ.', 'Em sẽ gửi lại báo giá trong hôm nay ạ', {}, 'Bình'), 'bo', 'lời hứa của người gửi');
});

test('không kiểm được ai làm: có dấu hiệu là việc của người dùng thì hỏi, không thì bỏ như trước khi có mục này', () => {
  const tran = 'gửi lại bảng kê giúp em nhé';
  assert.equal(xet(tran), 'bo');
  assert.equal(xet(tran, { can_cu: 'gửi bảng kê hôm nay' }), 'bo', 'câu căn cứ không có trong tin');
  for (const [vi, o] of [['tin khác gọi tên người dùng', NHAC_HA], ['người dùng vừa nói trong lô', NOI_ROI], ['tin ngay trước là của người dùng', TOI_NOI], ['nhắn riêng', RIENG], ['thư', { nguon: 'gmail', nhom: null }]]) {
    assert.equal(xet(tran, {}, o), 'hoi', vi);
    assert.equal(xet(tran, { can_cu: 'gửi bảng kê hôm nay' }, o), 'hoi', vi);
  }
  assert.equal(xet(`mọi người ${tran}`), 'hoi', 'gọi cả nhóm');
  assert.equal(xet(tran, {}, { truoc: [{ noi_dung: 'ok', nguoi_gui: 'Tôi' }, { noi_dung: 'vâng ạ', nguoi_gui: 'An' }] }), 'bo', 'người dùng nói ở tin trước nữa');
});

test('tên viết thường, hay "Mai" đứng đầu câu, có khi chỉ là một chữ: phải có người tên đó trong cuộc trò chuyện', () => {
  const noi = 'dũng check lại bảng kê 1 lượt';
  for (const nguoi_lam of ['Dũng', 'dũng']) {
    assert.equal(xet(noi, { nguoi_lam }), 'bo', nguoi_lam);
    assert.equal(xet(noi, { nguoi_lam }, { them: [nhom('vâng ạ', { nguoi_gui: 'Trần Dũng' })] }), 'khac', nguoi_lam);
    assert.equal(xet(noi, { nguoi_lam }, { truoc: [{ noi_dung: 'vâng ạ', nguoi_gui: 'Trần Dũng' }, { noi_dung: 'ok', nguoi_gui: 'An' }] }), 'khac', nguoi_lam);
  }
  const mai = { nguoi_lam: 'Mai' };
  deu('bo', ['mai gửi em bảng kê nhé', 'Mai gửi em bảng kê nhé', 'Mai xem lại bảng kê nhé', 'Mai Lan nghỉ, gửi bảng kê nhé'], mai);
  deu('hoi', ['Mai gửi em bảng kê nhé', 'Mai làm nốt bảng kê nhé'], mai, { truoc: [{ noi_dung: 'anh Hà ơi' }] });
  deu('khac', ['@Mai gửi em bảng kê nhé', 'Mai ơi gửi em bảng kê nhé', 'chị Mai gửi em bảng kê nhé', 'Trần Mai gửi em bảng kê nhé'], mai);
  assert.equal(xet('Mai gửi em bảng kê nhé', mai, { truoc: [{ noi_dung: 'vâng ạ', nguoi_gui: 'Mai' }] }), 'khac');
});

test('đội, đơn vị, chức danh được gọi bằng "ơi", "@" hay chữ xưng hô thì vẫn hỏi: người dùng có khi ở trong đó, hay chính là người giữ chức đó', () => {
  for (const nguoi of ['Team', 'Nhóm', 'Đội', 'Tổ kho', 'Phòng Đọc', 'Khoa Sử', 'Bộ phận kho', 'TTX', 'PM', 'Trưởng phòng', 'trưởng nhóm', 'Trưởng dự án', 'Phó phòng', 'thư ký', 'Giám đốc Trung tâm', 'Quản lý dự án', 'Kế toán', 'admin']) {
    for (const goi of [`${nguoi} ơi`, `@${nguoi}`, `anh ${nguoi}`, `Chị ${nguoi} ơi,`]) assert.equal(xet(`${goi} gửi bảng kê nhé`, { nguoi_lam: nguoi }), 'hoi', goi);
    assert.equal(xet(`Kính gửi Anh ${nguoi},\n\nĐề nghị gửi lại bảng kê trước thứ Sáu.`, { nguoi_lam: nguoi, can_cu: 'Đề nghị gửi lại bảng kê trước thứ Sáu' }, { nguon: 'gmail', nhom: null, nguoi_gui: 'Bình <b@vi-du.vn>', tieu_de: 'Bảng kê' }), 'hoi', `thư gửi ${nguoi}`);
  }
  for (const nguoi of ['To kho', 'Phong Doc', 'Truong phong', 'Ke toan']) assert.equal(xet(`${nguoi} oi gui bang ke nhe`, { nguoi_lam: nguoi }), 'hoi', nguoi);
  deu('hoi', ['nhà mình ơi gửi bảng kê nhé', 'nhóm mình ơi gửi bảng kê nhé'], { nguoi_lam: 'nhà mình' });
});

test('người làm không phải tên riêng, hoặc không có trong câu căn cứ thì không tự xếp', () => {
  for (const nguoi of ['Thầy', 'anh', 'Trung tâm', 'Trung Tâm', 'Phòng Đọc', 'Khoa', 'TTX', 'Team', 'mọi người', 'Mọi người', 'Bạn phụ trách', 'chị kế toán', 'Kế toán', 'Cả nhà', '@All', 'Sếp', 'Bên kho', 'Bên Kho']) assert.equal(xet(`${nguoi} gửi bảng kê giúp em nhé`, { nguoi_lam: nguoi }), 'hoi', nguoi);
  // Tên người trùng chữ chỉ đơn vị: có thẻ gọi, chữ xưng hô, "ơi" hay người gửi tên đó thì là người, khi đứng một mình hay kèm họ.
  for (const [noi, nguoi] of [['@Toàn gửi bảng kê nhé', 'Toàn'], ['anh Toàn gửi bảng kê nhé', 'anh Toàn'], ['Toàn ơi gửi bảng kê nhé', 'Toàn'], ['@Khoa Trần gửi bảng kê nhé', 'Khoa Trần'], ['anh Khoa Trần gửi bảng kê nhé', 'Khoa Trần'], ['chị Viên gửi bảng kê nhé', 'Viên'], ['@Khoa gui bang ke nhe', 'Khoa'], ['Phong oi gui bang ke nhe', 'Phong'], ['@Lan TTX gửi bảng kê nhé', 'Lan TTX']]) assert.equal(xet(noi, { nguoi_lam: nguoi }), 'khac', noi);
  assert.equal(xet('Khoa gửi bảng kê nhé', { nguoi_lam: 'Khoa' }, { them: [nhom('vâng ạ', { nguoi_gui: 'Khoa Trần' })] }), 'khac');
  assert.equal(xet('Gửi bảng kê giúp em nhé, Lan đang chờ', { can_cu: 'Gửi bảng kê giúp em nhé' }), 'bo', 'tên nằm ngoài câu căn cứ');
  assert.equal(xet('Hoa gửi bảng kê giúp em nhé', { nguoi_lam: 'Lan' }), 'bo', 'AI bịa tên');
  assert.equal(xet('Thu, Lan gửi bảng kê nhé', { nguoi_lam: 'Thu Lan' }), 'bo', 'hai người bị ghép thành một');
  assert.equal(xet('@Lan và anh gửi bảng kê nhé', { can_cu: 'anh gửi bảng kê' }), 'hoi', 'AI trích thiếu tên, cùng vế có người không nêu tên');
  // Tên không nằm trong câu căn cứ thì phải là lời gọi ở đầu tin hay đầu câu đó.
  const cau = 'gửi lại bảng kê giúp chị nhé';
  for (const [dau, mong] of [['@Lan ', 'khac'], ['Lan ơi ', 'khac'], ['em @Lan ', 'khac'], ['@lan.kho ', 'khac'], ['Chị duyệt rồi. @Lan ơi, ', 'khac'], ['Hôm qua Lan nghỉ, ', 'bo'], ['Chị đưa sách cho @Lan rồi, ', 'bo'], ['Ai rảnh, ', 'hoi']]) assert.equal(xet(dau + cau, { can_cu: cau }), mong, dau);
});

test('câu căn cứ phải có nguyên văn trong tin; thiếu số tin hay sai số tin thì tìm tin có câu đó', () => {
  const tin = [nhom('chào chị'), nhom('Lan  gửi bảng kê\nnhé!', { nguoi_gui: 'An' })];
  const o = { tin, truoc: [], tenToi: TOI };
  for (const so of [2, null, 1, 9]) {
    const kq = xetNguoiKhac({ tieu_de: 'Gửi bảng kê', nguoi_lam: 'Lan', can_cu: '"Lan gửi bảng kê nhé"', tin_so: so }, o);
    assert.deepEqual([kq.cua, kq.tin], ['khac', tin[1]], String(so));
  }
  assert.equal(xetNguoiKhac({ tieu_de: 'Gửi bảng kê', nguoi_lam: 'Lan', can_cu: 'Lan gửi bảng kê hôm nay', tin_so: 2 }, o).cua, 'bo');
  assert.equal(xetNguoiKhac({ tieu_de: 'Gửi bảng kê', nguoi_lam: 'Lan', can_cu: 'Lan', tin_so: 2 }, o).cua, 'bo', 'chỉ có tên thì chưa phải lời nhờ');
  // Câu có ở hai tin thì đọc tin AI chỉ ra. Không tin nào có câu đó thì vẫn trả tin AI chỉ ra, để câu hỏi gắn đúng tin; số tin sai mà lô chỉ có một tin thì là tin đó.
  const hai = [nhom('@Lan gửi bảng kê nhé'), nhom('@Lan gửi bảng kê nhé, anh Hà xem lại')], o2 = { tin: hai, tenToi: TOI };
  assert.deepEqual([1, 2].map((tin_so) => xetNguoiKhac({ tieu_de: 'Gửi bảng kê', nguoi_lam: 'Lan', can_cu: '@Lan gửi bảng kê nhé', tin_so }, o2).cua), ['khac', 'hoi']);
  for (const [ds, tin_so, mong] of [[hai, 2, hai[1]], [hai, 9, null], [[hai[0]], 9, hai[0]]]) assert.equal(xetNguoiKhac({ tieu_de: 'Gửi bảng kê', nguoi_lam: 'Lan', can_cu: 'câu không có', tin_so }, { tin: ds, tenToi: TOI }).tin, mong);
  // Câu có dấu ngoặc, cách nhau hai khoảng trắng; tin tệp gộp nhiều lời.
  for (const [noi, can_cu] of [['Số liệu đủ rồi. Lan gửi bảng kê (bản 2 nhé', 'Lan gửi bảng kê (bản 2'], ['Số liệu đủ rồi. Lan gửi  bảng kê nhé', 'Lan gửi bảng kê nhé'], ['Gửi tệp: ke.xlsx\nBình: Lan gửi bảng kê nhé | An: vâng', 'Lan gửi bảng kê nhé']]) assert.equal(xet(noi, { can_cu }), 'khac', noi);
});

test('lời của chính người dùng, cuộc hẹn, lời dời lịch: không tự xếp', () => {
  assert.equal(xet('@Lan gửi bảng kê nhé', {}, { nguoi_gui: 'Tôi' }), 'hoi');
  assert.equal(xet('Gửi tệp: ke.xlsx\nBình: ok | Tôi: Lan gửi bảng kê nhé | Bình: vâng', { can_cu: 'Lan gửi bảng kê nhé' }), 'hoi', 'tin tệp gộp nhiều lời, câu này do người dùng nói');
  assert.equal(xet('Gửi tệp: ke.xlsx\nBình: Lan gửi bảng kê nhé | Tôi: ok', { can_cu: 'Lan gửi bảng kê nhé' }), 'hoi', 'người dùng vừa nói trong chính tin gộp');
  assert.equal(xet('Gửi tệp: ke.xlsx\nBình: @Lan gửi bảng kê nhé | Tôi: ok', { can_cu: '@Lan gửi bảng kê nhé' }), 'khac');
  // Tin tệp chép lại các lời ngay trước. Câu có cả ở tin gốc thì đọc tin gốc, dù AI chỉ vào tin tệp: tin tệp có khi lẫn lời nhắc người dùng và sai người nhờ.
  const goc = nhom('@Lan gửi bảng kê nhé', { nguoi_gui: 'Chị Mai' });
  const kq = xetNguoiKhac({ tieu_de: 'Gửi bảng kê', nguoi_lam: 'Lan', can_cu: '@Lan gửi bảng kê nhé', tin_so: 1 }, { tin: [nhom('Gửi tệp: ke.xlsx\nAn: @Hà xem hợp đồng nhé | Chị Mai: @Lan gửi bảng kê nhé'), goc], tenToi: TOI });
  assert.deepEqual([kq.cua, kq.tin], ['khac', goc]);
  assert.equal(xet('@Lan họp với tổ kho lúc 14h', { tieu_de: 'Họp với tổ kho' }), 'hoi');
  assert.equal(xet('@Lan báo tổ kho dời họp sang 14h nhé', { tieu_de: 'Báo tổ kho dời họp sang 14h' }), 'hoi');
  assert.equal(xet('@Lan gửi bảng kê nhé. Họp dời sang 14h', { can_cu: '@Lan gửi bảng kê nhé' }), 'khac', 'lời dời lịch ở câu khác');
});

test('nguồn: người dùng tự nhắn cho trợ lý thì luôn là việc của họ; trong biên bản họp thì chỉ giữ phần của người dùng', () => {
  for (const nguon of ['telegram', 'api', 'mcp']) assert.equal(xet('nhắc Lan gửi bảng kê', {}, { nguon, nhom: null }), 'toi', nguon);
  for (const nguoi_lam of ['Lan', 'em']) assert.equal(xet('Lan gửi bảng kê', { nguoi_lam }, { nguon: 'hop', nhom: null }), 'bo', nguoi_lam);
  assert.equal(xet('Kết luận:\n- Anh Hà: rà hợp đồng\n- Lan: gửi bảng kê', { nguoi_lam: 'Hà', can_cu: 'Anh Hà: rà hợp đồng' }, { nguon: 'hop', nhom: null, nguoi_gui: null }), 'toi');
});

test('cùng một người làm: thêm chữ xưng hô, thẻ gọi hay họ thì vẫn là một; chung mỗi họ thì không', () => {
  for (const [a, b] of [['Lan', 'chị Lan'], ['@Thu Lan Tran', 'Lan'], ['Trần Thu Lan', 'thu lan'], ['Dũng', 'dung']]) assert.ok(cungNguoiLam(a, b) && cungNguoiLam(b, a), `${a} ${b}`);
  for (const [a, b] of [['Lan', 'Dũng'], ['Nguyễn Lan', 'Nguyễn Dũng'], ['Lan', 'Loan'], ['anh', 'Lan'], ['', 'Lan'], ['', '']]) assert.ok(!cungNguoiLam(a, b) && !cungNguoiLam(b, a), `${a} ${b}`);
});

// Tên gọi trùng với một chữ hay gặp: "thứ Tư" là ngày, không phải người.
test('tên người dùng là chữ hay gặp', () => {
  const tu = (noi, x) => xet(noi, x, { tenToi: 'Phạm Văn Tư' });
  for (const noi of ['Lan gửi bảng kê trước thứ Tư nhé', 'Lan gửi bảng kê trước Thứ Tư nhé', 'Lan gui bang ke truoc thu tu nhe', 'Lan gửi bảng kê từ kho sách nhé']) assert.equal(tu(noi), 'khac', noi);
  for (const noi of ['Lan gửi bảng kê cho anh Tư nhé', 'Tư với Lan gửi bảng kê nhé', 'Lan với tư gửi bảng kê nhé', 'tư ơi, gửi bảng kê cho Lan nhé', '@TuPV Lan gửi bảng kê nhé', '@TuPV @Lan gửi bảng kê nhé']) assert.equal(tu(noi), 'hoi', noi);
  for (const nguoi of ['Tư', 'anh Tư', 'Văn Tư']) assert.equal(tu('anh Tư gửi bảng kê nhé', { nguoi_lam: nguoi }), 'toi', nguoi);
});

// Các câu dưới đây tìm ra khi phá thử từng điều kiện của luật.
test('tên được gọi hay đứng trước động từ, nhưng người phải làm là người khác: không tự ghi', () => {
  // Lan chỉ là người nhắn, người đang chờ; người gửi bảng kê là "anh".
  const nhan = ['Lan nhắn anh gửi bảng kê nhé', 'Lan báo anh gửi lại bảng kê nhé', 'chị Lan hỏi anh gửi bảng kê chưa', 'Lan nhắc em gửi bảng kê nhé', '@Lan nhờ anh gửi bảng kê kho nhé', '@Lan bảo chị gửi bảng kê', '@Lan chờ anh ký bảng kê', '@Lan cần chị gửi lại bảng kê ạ',
    '@Lan để anh gửi bảng kê cho', '@Lan giao anh kiểm tra bảng kê nhé', '@Lan đề nghị anh gửi bảng kê', '@Lan yêu cầu anh sẽ gửi bảng kê'];
  // Vế trước gọi Dũng nhưng đã có việc của Dũng, nên "anh" ở vế sau là ai thì chưa rõ.
  const veTruoc = ['@Dũng in nhãn nhé, anh báo Lan gọi bên kho', '@Dũng in nhãn rồi, anh nhắc Lan gửi bảng kê nhé', 'Dũng ơi nhãn in rồi, anh báo Lan gửi bảng kê nhé'];
  deu('bo', [...nhan, ...veTruoc, 'Được em, Lan gửi bảng kê nhé', 'Thôi anh, Lan gửi bảng kê nhé']);
  for (const o of [NHAC_HA, TOI_NOI, NOI_ROI]) deu('hoi', [...nhan, ...veTruoc], {}, o);
  deu('khac', ['@Lan báo anh kết quả bảng kê nhé', '@Lan nhắc Dũng gửi bảng kê nhé', '@Lan nhắc anh Dũng gửi bảng kê nhé', '@Lan gửi anh ký bảng kê nhé', 'Lan ơi, cần bảng kê thì gọi bên kho nhé', 'Lan mời các thầy cô xem bảng kê nhé', '@Dũng ơi, báo Lan gọi bên kho nhé', '@Dũng anh ơi, báo Lan gọi bên kho nhé',
    'Dũng ơi, báo Lan gọi bên kho nhé', 'Dũng ơi báo Lan gọi bên kho nhé']);
  // Lan được gọi ở đầu tin cho một việc khác, hay đang nghỉ; câu căn cứ nói với "anh".
  const goi = 'anh gọi bên kho giúp em', bao = 'Anh báo Lan gọi bên kho', nghi = `@Lan nghỉ hôm nay, ${goi}`;
  for (const [noi, can_cu] of [[`@Lan in nhãn nhé. ${goi}`, goi], [`@Lan in nhãn nhé. ${bao}`, bao], [nghi, goi], [nghi, nghi], ['@Lan mai bận rồi, gửi bảng kê kho giúp chị', 'gửi bảng kê kho giúp chị'], ['Nhờ anh, và @Lan gửi bảng kê nhé', 'Nhờ anh, và @Lan gửi bảng kê nhé']]) {
    assert.equal(xet(noi, { can_cu }), 'bo', noi);
    for (const o of [NHAC_HA, TOI_NOI, NOI_ROI]) assert.equal(xet(noi, { can_cu }, o), 'hoi', noi);
  }
  for (const [noi, can_cu] of [['@Lan ơi, kho báo thiếu sách. Em gọi bên kho nhé', 'Em gọi bên kho nhé'], ['@Lan em ơi, kho báo thiếu sách. Gọi bên kho nhé', 'Gọi bên kho nhé'],
    ['Chị duyệt rồi. @Lan ơi em gửi bảng kê giúp chị nhé', 'em gửi bảng kê giúp chị']]) assert.equal(xet(noi, { can_cu }), 'khac', noi);
});

test('chữ đệm hai tiếng giữa tên và động từ ("cố gắng", "trực tiếp") đọc như chữ đệm một tiếng', () => {
  deu('khac', ['Lan cố gắng gửi bảng kê trước 5h nhé', 'chị Lan tranh thủ gửi bảng kê nhé', 'Lan em cũng nên trực tiếp gửi bảng kê nhé', 'Lan chủ động liên hệ bên kho nhé']);
  deu('hoi', ['@Lan gửi bảng kê để hà trực tiếp ký', '@Lan gửi bảng kê để hà ký', '@Lan gửi bảng kê cho hà, gấp ạ', '@Lan gửi bảng kê cho hà']);
});

test('tin gõ không dấu: tên người dùng viết thường, đứng đúng chỗ của một tên thì vẫn nhận ra', () => {
  deu('hoi', ['@Lan gui bang ke cho ha nhe', '@Lan nhac ha gui bang ke nhe', '@Lan gui bang ke roi ha xem']);
  const hai = { tenToi: 'Phạm Hải' };
  deu('hoi', ['@Lan gui bang ke cho hai nhe', '@Lan nhac hai gui bang ke nhe'], {}, hai);
  deu('khac', ['@Lan gui hai bang ke nhe', '@Lan in nhan cho hai khoa nhe', '@Lan gui ca hai nhe'], {}, hai);
});

test('"em" chỉ là người chờ nhận: "gửi bảng kê để em xem ạ" là lời nhờ, không phải lời tự nhận', () => {
  const ds = ['gửi bảng kê để em xem ạ', 'chuyển lại bảng kê kho để em làm ạ', 'Dũng gửi bảng kê em xem ạ', 'gửi để em xem ạ'], x = { nguoi_lam: 'Bình' };
  deu('bo', ds, x);
  for (const o of [NHAC_HA, TOI_NOI, RIENG]) deu('hoi', ds, x, o);
  deu('khac', ['bảng kê để em gửi ạ', 'em đọc rồi, để em sửa bảng kê ạ', 'họp xong em gửi bảng kê ạ', 'kiểm tra rồi em gửi lại bảng kê ạ'], x);
});

test('bảng câu tìm ra khi phá thử từng điều kiện của luật', () => {
  deu('bo', [
    '@Lan TTX vừa gửi bảng kê nhé', 'Anh ơi, @Lan gửi bảng kê nhé', 'Hình như Lan gửi bảng kê cho bên kho', '@Lan 88 vừa gửi bảng kê nhé', 'Lan, với em xem bảng kê nhé', 'nhờ Lan với, gửi bảng kê kho giúp em', 'Vâng em. Lan gửi bảng kê nhé', '@Dũng xem nhãn nhé. Nhờ anh báo Lan gọi bên kho',
    'Báo TS. Lan gọi bên kho nhé', 'chiều họp với Lan gửi bảng kê nhé', 'Gửi bảng kê kho nhờ Lan với', '@Lan @Dũng vừa gửi bảng kê nhé', 'Cùng Lan gửi bảng kê nhé', 'Nhờ Lan. Em ơi gửi bảng kê nhé', 'xem lại bảng kê @Lan gửi', 'gửi bảng kê Lan soạn nhé', 'ok, Lan: gửi bảng kê kho',
    ' @Lan', '@Lan nhắn anh gửi bảng kê nhé', '@Lan nhắc anh gửi bảng kê', '@Lan nhắc sếp ký hợp đồng nhé', 'tuần trước @Lan gửi bảng kê thiếu, gửi lại giúp em nhé', 'Anh ký hợp đồng giúp em, @Lan in ra nhé', 'Lan gửi bảng kê rồi ạ Dũng in nhé', 'Lan gửi bảng kê nhé, anh mình duyệt giúp em ạ', 'Hôm qua @Lan gửi bảng kê thiếu hai dòng']);
  deu('hoi', [
    'Lan gửi bảng kê rồi mọi người góp ý nhé', '@Lan gửi bảng kê xong cả nhà in nhãn nhé', '@Lan gửi bảng kê cho Hà Lê nhé', '@Lan gửi bảng kê cho @Thầy Hà Dự Án nhé', '@Thầy Hà Dự Án xem nhé, @Lan gửi bảng kê', '@Lan gửi bảng kê nhé, và ai chưa nộp báo cáo thì nộp luôn',
    'Chiều mọi người ơi, @Lan gửi bảng kê nhé', 'Em nhờ Dũng nhắc mọi người nộp báo cáo, @Lan gửi bảng kê nhé', 'Lan Hà gửi bảng kê nhé', 'xem giúp em mọi người nhé, @Lan gửi bảng kê', '@Lan @Minh Hà Kho gửi bảng kê nhé', '@Dũng anh và Lan gửi bảng kê nhé', 'gửi bảng kê kho cho Lan và chị',
    'Lan và chị, Dũng gửi bảng kê nhé', 'Phòng TTX và Lan gửi bảng kê nhé', 'Em nhắc cả nhà nộp báo cáo ạ, @Lan gửi bảng kê nhé', '@Lan gửi bảng kê cho Dũng. Hà xem giúp nhé', 'Theo bảng kê Hà soạn, @Lan gửi bên kho nhé', 'Sau buổi họp, em với Lan gửi bảng kê nhé', 'Lan + anh gửi bảng kê nhé',
    'anh, Lan gửi bảng kê nhé', 'Cảm ơn Dũng. Anh và Lan gửi bảng kê nhé', '@Lan gửi bảng kê kho @All', 'Dũng và mọi người in nhãn nhé, @Lan gửi bảng kê', 'Chiều mọi người nộp báo cáo, @Lan gửi bảng kê', 'Hà Lan gửi bảng kê nhé',
    '@Lan gửi bảng kê cho Lê Minh nhé', 'Dear Minh,\n@Lan gửi bảng kê nhé', 'chào hà em gửi lại bảng kê, @Lan in nhãn nhé', '  Hà gửi bảng kê, Lan in nhãn nhé', 'Anh/Lan gửi bảng kê nhé', 'anh + Lan gửi bảng kê nhé', 'Hôm nay bên mình gửi bảng kê, Lan in nhãn nhé',
    'Phiền mọi người chút, Lan gửi bảng kê nhé', '@Dũng ơi Lan với anh đi kiểm kho nhé', '@Dũng + anh báo Lan gọi bên kho nhé']);
  deu('khac', [
    'Lan cùng Dũng gửi bảng kê nhé', 'Cảm ơn Dũng,\nLan gửi bảng kê nhé', 'Vâng anh. @Lan gửi bảng kê nhé', '@Lan, đang cần bảng kê, gửi chị nhé', '@Lan hỏi giúp mọi người bảng kê kho nhé', 'Bảng kê cũ của Dũng. Lan gửi bản mới nhé', 'Chưa rõ ai gửi bảng kê cũ, @Lan xem lại giúp chị',
    '@Lan gửi bảng kê cho anh mình nhé', '@Lan gửi bảng kê cho chị, Minh in nhãn nhé', 'Em gửi cả nhà bảng kê cũ, @Lan cập nhật giúp chị nhé', '@Lan cập nhật bảng kê, gửi cho mọi người nhé', '@Lan @bominh gửi bảng kê nhé', '@Lan gửi bảng kê cho ha nhé', '@Lan gửi bảng kê cho Minh. Hà Nội đang mưa',
    'Lan cùng với Dũng gửi bảng kê nhé', 'Chị đi cùng. Lan gửi bảng kê nhé', 'Dũng cùng với Lan gửi bảng kê nhé', '10h Lan gửi bảng kê nhé', 'Phân công:\nLan: gửi bảng kê kho',
    '  @Lan gửi bảng kê nhé', 'Dũng/Lan gửi bảng kê nhé', 'Nhờ Thu Lan gửi bảng kê nhé', 'Ok, Lan gửi bảng kê nhé', 'Lan chủ nhật này gửi bảng kê nhé', 'Lan gửi bảng kê chiều trước 5h nhé', 'Lan gửi bảng kê cho trưởng phòng nhé', 'Lan gửi bảng kê nhé, chị đang ở kho',
    'Lan gửi bảng kê nhé, anh hôm qua xem thiếu', '@Lan gửi bảng kê nhé, xong thì chuyển anh duyệt', '@Lan gửi bảng kê để chị tổng hợp nhé', 'Thấy mọi người chưa có bảng kê, Lan gửi nhé']);
  for (const [mong, noi, x, o] of [
    ['bo', 'Cảm ơn @Lan. Dũng có bảng kê rồi ạ', { nguoi_lam: 'Dũng' }],
    ['bo', 'Thu lan gửi bảng kê nhé', { nguoi_lam: 'Thu Lan' }],
    ['bo', 'Dạ để em gửi bảng kê ạ', { can_cu: '"..."' }, { nguoi_gui: 'Lan' }],
    ['hoi', '@Lan gửi bảng kê cho Hải Phạm Kho nhé', undefined, { tenToi: 'Phạm Hải' }],
    ['khac', '@Lan gửi bảng kê cho anh Lê nhé', undefined, { tenToi: 'Lê Thanh Lam' }],
    ['khac', 'Kho báo rồi. @Lan em ơi, gửi bảng kê giúp chị', { can_cu: 'gửi bảng kê giúp chị' }],
    ['khac', 'Kho báo rồi. @Lan ạ, gửi bảng kê giúp chị', { can_cu: 'gửi bảng kê giúp chị' }],
    ['bo', '@Dũng A-b-c vừa rà bảng kê nhé', { nguoi_lam: 'Dũng' }],
    ['khac', 'Kính gửi: Lan,\nGửi lại bảng kê kho nhé', { can_cu: 'Gửi lại bảng kê kho nhé' }],
    ['hoi', 'Gửi tệp: ke.xlsx\nLan: ok | Tôi: để em gửi bảng kê ạ', { can_cu: 'để em gửi bảng kê ạ' }, { nguoi_gui: 'Lan' }],
    ['khac', '@Lan ơi, xem lại bảng kê của Lan nhé', { can_cu: 'xem lại bảng kê của Lan nhé' }],
    ['hoi', 'gửi cho em xem bảng kê ạ', { nguoi_lam: 'Bình' }, { nhom: null, nguoi_gui: 'Bình' }],
    ['hoi', 'Bảng kê em xem rồi.', { can_cu: 'Em gửi bảng kê ạ' }, { nguon: 'gmail', nhom: null, nguoi_gui: 'Lan <l@vi-du.vn>', tieu_de: 'Em gửi bảng kê ạ' }],
    ['khac', 'Em chào chị Lan,\nGửi lại bảng kê giúp em nhé.', { can_cu: 'Gửi lại bảng kê giúp em nhé.' }, { nguon: 'gmail', nhom: null, nguoi_gui: 'Bình <b@vi-du.vn>', tieu_de: 'Bảng kê' }],
    ['khac', 'Lan gửi bảng kê rồi Hà ký nhé', undefined, { daTach: true }],
    ['hoi', '@Lan gửi bảng kê rồi báo Hà nhé', undefined, { daTach: true }],
    ['hoi', '@Lan gửi bảng kê cho anh Khôi nhé', undefined, { tenToi: 'Khôi Quách' }],
    ['hoi', 'Lan TTX gửi bảng kê nhé', { nguoi_lam: 'Lan TTX' }],
    ['khac', '@Dung gui bang ke nhe', { nguoi_lam: 'Dũng' }],
    ['bo', 'em gửi bảng kê', undefined, { nguoi_gui: 'Lan' }],
    ['hoi', 'em sẽ gửi bảng kê', { nguoi_lam: 'Bình' }, { nhom: null, nguoi_gui: 'Bình' }],
    ['bo', '@Lan gửi bảng kê nhé', { can_cu: '"..."' }],
    ['bo', 'em sẽ gửi bảng kê kho nhé', { can_cu: 'em sẽ gửi bảng kê kho' }, { nguoi_gui: 'Lan' }],
    ['hoi', 'Dear Lan,\nGửi lại bảng kê nhé', { can_cu: 'Lan' }, { nguon: 'gmail', nhom: null, nguoi_gui: 'Bình <b@vi-du.vn>', tieu_de: 'Bảng kê' }],
    ['hoi', 'Chị Lan,\nGửi lại bảng kê giúp em nhé.', { can_cu: 'Gửi lại bảng kê giúp em nhé.' }, { nguon: 'gmail', nhom: null, nguoi_gui: 'Bình <b@vi-du.vn>', tieu_de: 'Bảng kê' }],
    ['bo', 'Lan: gửi bảng kê kho', { can_cu: 'gửi bảng kê kho' }],
    ['bo', '@Lan gửi', { can_cu: '@Lan gửi' }],
    ['khac', '@Lan ơi, gửi luôn', { can_cu: 'gửi luôn' }],
    ['bo', 'Cảm ơn chị. Mai gửi bảng kê nhé', { nguoi_lam: 'Mai' }],
    ['khac', 'Mai Lan gửi bảng kê nhé', { nguoi_lam: 'Mai Lan' }],
    ['bo', 'Lan gửi bảng kê nhé', { nguoi_lam: 'lan' }],
    ['bo', 'Nhờ @Lan', { nguoi_lam: 'Lan Anh' }],
    ['khac', 'Bảng kê kho chưa có. Nhờ @Lan với ạ', { can_cu: 'Nhờ @Lan với ạ' }],
    ['khac', 'Bảng kê kho chưa có. Nhờ @Lan với', { can_cu: 'Nhờ @Lan với' }],
    ['bo', 'Bảng kê của Lan gửi lại cho chị nhé', { tieu_de: 'Gửi lại bảng kê của Lan' }],
    ['bo', '@Lan xem bảng kê nhé. Gửi lại nhãn cho chị ạ', { can_cu: 'Gửi lại nhãn cho chị ạ' }],
    ['bo', '@Lan in nhãn nhé, gửi bảng kê giúp em với', { can_cu: 'gửi bảng kê giúp em với' }],
    ['bo', 'Để em gửi bảng kê, anh duyệt giúp em ạ', undefined, { nguoi_gui: 'Lan' }],
    ['hoi', 'Lan nhắn anh gửi bảng kê, anh Hà ký giấy nhé', { can_cu: 'Lan nhắn anh gửi bảng kê' }, { daTach: true }],
    ['hoi', 'Lan nhắn cho anh gửi bảng kê, anh Hà ký giấy nhé', { can_cu: 'Lan nhắn cho anh gửi bảng kê' }, { daTach: true }],
    ['hoi', 'Anh Hà ký giấy nhé, bảng kê gửi lại cho Lan', { can_cu: 'bảng kê gửi lại cho Lan' }, { daTach: true }],
    ['khac', '@Lan gửi bảng kê giúp chị', undefined, { them: [nhom('Gửi sớm để kịp họp nhé', { nguoi_gui: 'Tôi' })] }],
  ]) assert.equal(xet(noi, x, o), mong, noi);
});

test('không biết tên người dùng thì không tự xếp', () => {
  assert.equal(xet('@Lan gửi bảng kê', {}, { tenToi: null }), 'hoi');
});

test('tin rất dài không làm treo máy', () => {
  const cau = 'Lan gửi bảng kê';
  const dai = [...['anh a ', '@', 'Hà ', 'hà ', 'và ', 'Lan và ', 'Lan, ', '@Lan ', 'em ', 'em sẽ ', 'các ', 'a.b-c+', '\n', ' ', '…'].map((x) => `${cau} ${x.repeat(30000 / x.length)}x`), `${'em '.repeat(10000)}${cau}`, `${'Lan và '.repeat(4300)}${cau}`, `${'thứ Tư '.repeat(4300)}${cau}`, `Gửi${' '.repeat(30000)}x\n${cau}`];
  // Giờ máy chạy của riêng tiến trình này. Máy bận việc khác thì số vẫn có lúc tăng gấp đôi, nên quá giới hạn thì đo lại, lấy lần nhanh nhất trong ba.
  const do1 = (noi) => {
    const tu = process.cpuUsage();
    xet(noi, { can_cu: cau });
    xet(noi, { can_cu: 'gửi bảng kê' });
    xet(noi, { can_cu: cau, nguoi_lam: 'Bình' });
    xet(noi, { can_cu: cau, tieu_de: noi.slice(0, 40) }); // tên việc chép lại chữ trong tin
    xet(noi, { can_cu: cau }, { nguoi_gui: 'Lan' }); // người gửi tự nhận
    return process.cpuUsage(tu).user;
  };
  for (const noi of dai) assert.ok([1, 2, 3].some(() => do1(noi) < 1e6), JSON.stringify(noi.slice(0, 24))); // dưới 1 giây
});
