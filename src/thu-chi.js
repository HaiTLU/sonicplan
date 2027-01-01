// Sổ thu chi: ghi giao dịch, chống trùng, xếp nhóm, tổng theo tháng. Không gửi giao dịch cho AI, MCP, Telegram.
import { docThuGiaoDich } from './giao-dich-thu.js';
import { ghepBanTrung, khoaNganHang, loaiDung, tenNganHang } from './ghep-trung.js';
import { docCaiDat, ghiCaiDat } from './hop-tin.js';
import { bam, chuanHoa, congNgay, maNgauNhien, ngayCoThat } from './tien-ich.js';

export const NHOM_CHI = {
  chua: 'Chưa phân loại', an_uong: 'Ăn uống', di_lai: 'Đi lại', mua_sam: 'Mua sắm', hoa_don: 'Hóa đơn, điện thoại',
  phan_mem: 'Phần mềm, dịch vụ số', suc_khoe: 'Sức khỏe', gia_dinh: 'Gia đình, học tập', giai_tri: 'Giải trí, du lịch',
  rut_tien: 'Rút tiền mặt', thu_nhap: 'Thu nhập', lai_hoan: 'Lãi, hoàn tiền', khac: 'Khác', noi_bo: 'Chuyển nội bộ',
};

// Quy tắc có sẵn, so trên chữ đã bỏ dấu. Quy tắc của người dùng được xét trước.
const QUY_TAC_SAN = [
  [/\b(nap tien (vao )?vi|thanh toan (du no )?the tin dung|tra no the|rut (so )?tiet kiem|gui tiet kiem)\b/, 'noi_bo'],
  [/\b(luong|salary|thu lao)\b/, 'thu_nhap'],
  [/\b(lai tien gui|tra lai|hoan tien|cashback|refund)\b/, 'lai_hoan'],
  [/\b(google|apple|icloud|openai|chatgpt|anthropic|claude|github|cloudflare|microsoft|adobe|canva|figma|zoom|notion|envato|vercel)\b/, 'phan_mem'],
  [/\b(grab|be group|xanh sm|taxi|petrolimex|xang dau|vetc|epass|gui xe|parking)\b/, 'di_lai'],
  [/\b(evn|dien luc|tien dien|tien nuoc|nuoc sach|viettel|mobifone|vinaphone|fpt telecom|internet)\b/, 'hoa_don'],
  [/\b(nha thuoc|pharmacity|long chau|benh vien|phong kham|hospital|pharmacy)\b/, 'suc_khoe'],
  [/\b(netflix|spotify|youtube|cgv|cinema|agoda|booking|traveloka|vietnam airlines|vietjet|hotel|khach san)\b/, 'giai_tri'],
  [/\b(coffee|cafe|ca phe|highlands|starbucks|phuc long|restaurant|nha hang|pizza\w*|kfc|lotteria|shopeefood|bakery|banh)\b/, 'an_uong'],
  [/\b(shopee|lazada|tiki|tiktok shop|winmart|vinmart|vinamilk|aeon|lotte mart|big c|go mart|mega market|circle k|gs25|uniqlo)\b/, 'mua_sam'],
];

export const thuChiBat = async (env, tc) => (await docCaiDat(env, tc, 'thu_chi_bat')) === '1';
export const datThuChi = (env, tc, bat) => ghiCaiDat(env, tc, 'thu_chi_bat', bat ? '1' : '0');

// Tên dính mã cửa hàng thì giữ tên: "HNPMC1831" -> "hnpmc". Chữ khác có số (mã đơn, số điện thoại, ngày) thì bỏ vì lần sau sẽ khác.
const boMaCuaHang = (chu) => chu.replace(/\b([a-z]{4,})\d+\b/g, '$1');
export const mauNho = (noiDung) => boMaCuaHang(chuanHoa(noiDung)).split(' ').filter((t) => !/\d/.test(t)).join(' ').slice(0, 60).trim();

// Tên nơi chi: bỏ cổng thanh toán đứng đầu và địa danh đứng cuối, "payoo mcdonalds ha noi" -> "mcdonalds". Không bỏ ở chỗ khác vì
// có thể là tên riêng ("Hà Nội Mart", "Phở Huế"). Không còn gì ("payoo ha noi") thì không nhớ, không áp, vì sẽ kéo theo mọi nơi khác.
const CONG_DAU = /^( (payoo|vnpay|vnpayqr|qr|mpos|alipay|alp|momo|zalopay|zlp|shopeepay|pos|py|vcb|mbvcb))+(?= )/;
const DIA_DANH_CUOI = /( (tp|hn|hno|hni|hcm|tphcm|dng|vn|(tp )?(ha noi|hanoi|ho chi minh|da nang|hai phong|can tho|binh duong|nha trang)|tp hue|hue thua thien( hu)?|(q |quan )?((nam|bac) tu liem|ba dinh|ha dong|hoan kiem|cau giay|dong da|thanh xuan|hai ba trung|hoang mai|tay ho|long bien)|(h )?hoa vang|viet nam|vietnam|singapore|shanghai|beijing|guangzhou))+ $/;
const tenRieng = (mau) => ` ${mau} `.replace(CONG_DAU, '').replace(DIA_DANH_CUOI, ' ').trim();
const coTenRieng = (mau) => tenRieng(mau).replace(/ /g, '').length >= 2;
const khopMau = (mau, noiDung) => coTenRieng(mau) && tenRieng(mauNho(noiDung)) === tenRieng(mau);

// quyTac xếp mới trước: người dùng đổi ý thì lựa chọn sau cùng thắng.
export function xepNhom(noiDung, quyTac = []) {
  const r = quyTac.find((q) => khopMau(q.mau, noiDung));
  if (r) return r.nhom;
  const chu = boMaCuaHang(chuanHoa(noiDung));
  return QUY_TAC_SAN.find(([mau]) => mau.test(chu))?.[1] || 'chua';
}

const docQuyTac = async (env, tc) => (await env.CSDL.prepare('SELECT mau, nhom FROM quy_tac_chi WHERE to_chuc_id = ?1 ORDER BY tao_luc DESC').bind(tc).all()).results;

async function layTaiKhoan(env, tc, { ngan_hang: nganHang, so_cuoi: soCuoi = '', loai = 'tai_khoan' }) {
  const tim = async () => (await env.CSDL.prepare('SELECT id, loai, ngan_hang FROM tai_khoan_tien WHERE to_chuc_id = ?1 AND so_cuoi = ?2').bind(tc, soCuoi).all())
    .results.find((t) => khoaNganHang(t.ngan_hang) === khoaNganHang(nganHang));
  const co = await tim();
  if (co) return co;
  const ten = `${nganHang}${loai === 'the' ? ' thẻ' : ''}${soCuoi ? ` ${soCuoi}` : ''}`;
  await env.CSDL.prepare(
    `INSERT INTO tai_khoan_tien (to_chuc_id, ngan_hang, so_cuoi, loai, ten, tao_luc) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
     ON CONFLICT (to_chuc_id, ngan_hang, so_cuoi) DO NOTHING`,
  ).bind(tc, nganHang, soCuoi, loai, ten, new Date().toISOString()).run();
  return tim();
}

// Xếp lại nhóm trùng cho mọi giao dịch cùng chiều, cùng số tiền (src/ghep-trung.js). Gọi sau mỗi lần thêm hoặc đổi số tiền.
async function ghepLai(env, tc, chieu, soTien, moi) {
  const { results } = await env.CSDL.prepare(
    `SELECT g.id, g.nguon, g.lo, g.tai_khoan_id, g.ngay, g.gio, g.noi_dung, g.nhom, g.nhom_tay, g.an, g.trung, g.trung_voi, t.loai, t.ngan_hang
     FROM giao_dich g JOIN tai_khoan_tien t ON t.id = g.tai_khoan_id WHERE g.to_chuc_id = ?1 AND g.chieu = ?2 AND g.so_tien = ?3`,
  ).bind(tc, chieu, soTien).all();
  const kq = ghepBanTrung(results, moi);
  const doi = results.filter((g) => kq.has(g.id) && (kq.get(g.id).trung !== g.trung || kq.get(g.id).trung_voi !== g.trung_voi));
  if (doi.length) {
    await env.CSDL.batch(doi.map((g) => env.CSDL.prepare('UPDATE giao_dich SET trung = ?3, trung_voi = ?4 WHERE id = ?1 AND to_chuc_id = ?2')
      .bind(g.id, tc, kq.get(g.id).trung, kq.get(g.id).trung_voi)));
  }
  return kq;
}

const timMaGoc = (env, tc, nguon, maGoc) => env.CSDL.prepare('SELECT id FROM giao_dich WHERE to_chuc_id = ?1 AND nguon = ?2 AND ma_goc = ?3').bind(tc, nguon, maGoc).first();

// Ghi dòng, chưa ghép trùng. Trả id hoặc null nếu đã có (cùng nguồn, cùng mã gốc).
async function chenGiaoDich(env, tc, gd, quyTac) {
  if (await timMaGoc(env, tc, gd.nguon, gd.ma_goc)) return null;
  const tk = await layTaiKhoan(env, tc, gd);
  const r = await env.CSDL.prepare(
    `INSERT INTO giao_dich (to_chuc_id, tai_khoan_id, nguon, ma_goc, lo, chieu, so_tien, so_goc, tien_te, ngay, gio, noi_dung, nhom, nhom_tay, tao_luc)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15)
     ON CONFLICT (to_chuc_id, nguon, ma_goc) DO NOTHING RETURNING id`,
  ).bind(tc, tk.id, gd.nguon, gd.ma_goc, gd.lo || null, gd.chieu, gd.so_tien, gd.so_goc || null, gd.tien_te || 'VND', gd.ngay, gd.gio || null,
    gd.noi_dung, gd.nhom || xepNhom(gd.noi_dung, quyTac), gd.nhom_tay ? 1 : 0, new Date().toISOString()).first();
  return r?.id ?? null;
}

// Ghi một giao dịch. Trả { id, trung } hoặc null nếu đã có. trung: còn bản khác nghi là cùng một lần chi.
export async function ghiGiaoDich(env, tc, gd) {
  const id = await chenGiaoDich(env, tc, gd, await docQuyTac(env, tc));
  if (!id) return null;
  if (gd.so_tien == null) return { id, trung: false };
  return { id, trung: (await ghepLai(env, tc, gd.chieu, gd.so_tien, new Set([id]))).get(id).co_ban_khac };
}

// Gọi trước luuTin ở mọi đường thư vào. Trả null nếu thư đi đường cũ; khác null thì thư đã xử lý, không lưu vào tin_nhan.
export async function nhanThuGiaoDich(env, tc, tin) {
  // Hai đường thư vào ghi mã thư khác nhau (có và không có dấu <>): quy về một để cùng một thư chỉ vào sổ một lần.
  const maGoc = String(tin.ma_goc || '').replace(/^<|>$/g, '');
  const r = docThuGiaoDich({ ...tin, ma_goc: maGoc });
  if (!r || !(await thuChiBat(env, tc))) return null;
  if (r.bo) return 'bo';
  if (r.cho) {
    await env.CSDL.prepare(
      `INSERT INTO thu_ngan_hang_cho (to_chuc_id, ma_goc, nguoi_gui, tieu_de, thoi_diem) VALUES (?1, ?2, ?3, ?4, ?5)
       ON CONFLICT (to_chuc_id, ma_goc) DO NOTHING`,
    ).bind(tc, maGoc, String(tin.nguoi_gui).slice(0, 200), String(tin.tieu_de).slice(0, 300), tin.thoi_diem).run();
    return 'cho';
  }
  return (await ghiGiaoDich(env, tc, { ...r.gd, nguon: 'thu' })) ? 'moi' : 'da_co';
}

export function kiemGiaoDich(v) {
  const soTien = Number(v?.so_tien);
  if (!Number.isSafeInteger(soTien) || soTien <= 0) return { loi: 'Số tiền phải là số nguyên lớn hơn 0.' };
  if (!['vao', 'ra'].includes(v.chieu)) return { loi: 'Thiếu chiều tiền vào hoặc tiền ra.' };
  if (!ngayCoThat(v.ngay)) return { loi: 'Ngày không đúng.' };
  if (v.gio && !/^([01]\d|2[0-3]):[0-5]\d$/.test(v.gio)) return { loi: 'Giờ không đúng.' };
  if (v.nhom && !Object.hasOwn(NHOM_CHI, v.nhom)) return { loi: 'Nhóm không hợp lệ.' };
  const nganHang = tenNganHang(String(v.ngan_hang || '').trim().slice(0, 40));
  if (!nganHang) return { loi: 'Thiếu tên ngân hàng hoặc ví.' };
  return {
    gd: {
      ngan_hang: nganHang, so_cuoi: String(v.so_cuoi || '').replace(/\D/g, '').slice(-4), loai: loaiDung(nganHang, ['the', 'vi'].includes(v.loai) ? v.loai : 'tai_khoan'),
      chieu: v.chieu, so_tien: soTien, ngay: v.ngay, gio: v.gio || null, noi_dung: String(v.noi_dung || '').replace(/\s+/g, ' ').trim().slice(0, 200),
      nhom: v.nhom || null,
    },
  };
}

export const SAO_KE_TOI_DA = 2000;

// Nhập sao kê: kiểm hết rồi mới ghi. Mã gốc dựng từ nội dung dòng kèm thứ tự trong các dòng giống hệt,
// nên nhập lại cùng tệp không thêm dòng, mà hai giao dịch giống nhau trong một tệp vẫn giữ đủ hai.
export async function nhapSaoKe(env, tc, { tai_khoan: tk, dong } = {}) {
  if (!Array.isArray(dong) || !dong.length) return { loi: 'Tệp không có giao dịch nào.' };
  if (dong.length > SAO_KE_TOI_DA) return { loi: `Mỗi lần nhập tối đa ${SAO_KE_TOI_DA} giao dịch.` };
  if (loaiDung(tk?.ngan_hang, tk?.loai) !== 'vi' && !/^\d{4}$/.test(tk?.so_cuoi || '')) return { loi: 'Nhập 4 số cuối của tài khoản hoặc thẻ.' };
  const ds = [];
  for (const [i, d] of dong.entries()) {
    const k = kiemGiaoDich({ ...d, ngan_hang: tk?.ngan_hang, so_cuoi: tk?.so_cuoi, loai: tk?.loai });
    if (k.loi) return { loi: `Dòng ${i + 1}: ${k.loi}` };
    ds.push({ ...k.gd, ma: String(d.ma || '').slice(0, 80) });
  }
  const quyTac = await docQuyTac(env, tc);
  const dem = new Map();
  const kq = { moi: 0, da_co: 0, nghi_trung: 0 };
  const lo = maNgauNhien(12);
  const moi = new Set();
  const soTien = new Set();
  for (const { ma, ...gd } of ds) {
    const goc = JSON.stringify([gd.ngan_hang, gd.so_cuoi, gd.ngay, gd.gio, gd.chieu, gd.so_tien, gd.noi_dung, ma]);
    const lan = (dem.get(goc) || 0) + 1;
    dem.set(goc, lan);
    const maGoc = await bam(`${goc}#${lan}`);
    const id = await chenGiaoDich(env, tc, { ...gd, nguon: 'sao_ke', ma_goc: maGoc, lo }, quyTac);
    if (id) { moi.add(id); kq.moi++; } else {
      // Dòng có cả ở lần trước và lần này: tính là của lần này, để không bị ghép với dòng khác trong cùng tệp.
      await env.CSDL.prepare("UPDATE giao_dich SET lo = ?3 WHERE to_chuc_id = ?1 AND nguon = 'sao_ke' AND ma_goc = ?2").bind(tc, maGoc, lo).run();
      kq.da_co++;
    }
    soTien.add(`${gd.chieu}|${gd.so_tien}`);
  }
  for (const s of soTien) {
    const [chieu, so] = s.split('|');
    for (const [id, g] of await ghepLai(env, tc, chieu, Number(so), moi)) if (moi.has(id) && g.co_ban_khac) kq.nghi_trung++;
  }
  return kq;
}

export async function suaGiaoDich(env, tc, id, v) {
  const gd = await env.CSDL.prepare('SELECT * FROM giao_dich WHERE id = ?1 AND to_chuc_id = ?2 AND an = 0').bind(id, tc).first();
  if (!gd) return { loi: 'Không tìm thấy giao dịch.', ma: 404 };
  const lenh = [];
  let soTien = null;
  const dat = (cot, giaTri) => lenh.push(env.CSDL.prepare(`UPDATE giao_dich SET ${cot} WHERE id = ?1 AND to_chuc_id = ?2`).bind(id, tc, ...giaTri));
  if (v.so_tien !== undefined) {
    if (gd.tien_te === 'VND' || gd.so_tien != null) return { loi: 'Chỉ nhập số tiền Việt cho giao dịch ngoại tệ chưa có số tiền.', ma: 400 };
    if (!Number.isSafeInteger(v.so_tien) || v.so_tien <= 0) return { loi: 'Số tiền phải là số nguyên lớn hơn 0.', ma: 400 };
    // Có số tiền Việt rồi mới so được với sao kê đã nhập trước đó.
    dat('so_tien = ?3', [v.so_tien]);
    soTien = v.so_tien;
  }
  if (v.trung === 'khac') {
    // Dòng này và các dòng cùng số tiền đang được tính là những lần chi riêng, về sau không ghép lại với nhau nữa.
    // Giao dịch nạp sau này vẫn được so với từng dòng.
    lenh.push(env.CSDL.prepare(
      `UPDATE giao_dich SET trung = 2, trung_voi = (SELECT MAX(id) FROM giao_dich WHERE to_chuc_id = ?2)
       WHERE to_chuc_id = ?2 AND chieu = ?3 AND so_tien = ?4 AND an = 0 AND (id = ?1 OR trung <> 1)`,
    ).bind(id, tc, gd.chieu, gd.so_tien));
  }
  else if (v.trung !== undefined) return { loi: 'Lựa chọn không hợp lệ.', ma: 400 };
  let doiThem = 0;
  let daNho = false;
  if (v.nhom !== undefined) {
    if (!Object.hasOwn(NHOM_CHI, v.nhom)) return { loi: 'Nhóm không hợp lệ.', ma: 400 };
    dat('nhom = ?3, nhom_tay = 1', [v.nhom]);
    const mau = mauNho(gd.noi_dung);
    // Nội dung mặc định kiểu "NGUYEN VAN A chuyen tien" không nói được khoản đó là gì, nhớ thì lần sau xếp nhầm.
    if (v.nho && coTenRieng(mau) && !/\b(chuyen (tien|khoan)|ck|transfer)\b/.test(mau)) {
      daNho = true;
      lenh.push(env.CSDL.prepare(
        `INSERT INTO quy_tac_chi (to_chuc_id, mau, nhom, tao_luc) VALUES (?1, ?2, ?3, ?4)
         ON CONFLICT (to_chuc_id, mau) DO UPDATE SET nhom = excluded.nhom, tao_luc = excluded.tao_luc`,
      ).bind(tc, mau, v.nhom, new Date().toISOString()));
      // Áp luôn cho giao dịch cũ cùng nơi nhận mà người dùng chưa tự xếp.
      const { results } = await env.CSDL.prepare('SELECT id, noi_dung FROM giao_dich WHERE to_chuc_id = ?1 AND an = 0 AND nhom_tay = 0 AND id <> ?2').bind(tc, id).all();
      for (const g of results.filter((x) => khopMau(mau, x.noi_dung))) {
        lenh.push(env.CSDL.prepare('UPDATE giao_dich SET nhom = ?3 WHERE id = ?1 AND to_chuc_id = ?2').bind(g.id, tc, v.nhom));
        doiThem++;
      }
    }
  }
  if (!lenh.length) return { loi: 'Không có gì để sửa.', ma: 400 };
  await env.CSDL.batch(lenh);
  const trung = soTien != null && (await ghepLai(env, tc, gd.chieu, soTien, new Set([id]))).get(id).co_ban_khac;
  return { ok: true, doi_them: doiThem, da_nho: daNho, trung };
}

// Bỏ khỏi sổ: ẩn chứ không xóa, để nguồn khác nạp lại giao dịch này thì được hỏi, không tự cộng.
export async function boGiaoDich(env, tc, ids) {
  let so = 0;
  for (const id of ids) {
    const r = await env.CSDL.prepare('UPDATE giao_dich SET an = 1 WHERE id = ?1 AND to_chuc_id = ?2 AND an = 0').bind(id, tc).run();
    if (!r.meta.changes) continue;
    so++;
    // Bỏ dòng đang được tính mà còn bản khác: bản đó lên thay, dòng vừa bỏ thành bản trùng của nó.
    const thay = await env.CSDL.prepare('SELECT id FROM giao_dich WHERE to_chuc_id = ?1 AND trung = 1 AND trung_voi = ?2 AND an = 0 ORDER BY id LIMIT 1').bind(tc, id).first();
    if (!thay) continue;
    await env.CSDL.batch([
      env.CSDL.prepare('UPDATE giao_dich SET trung = 1, trung_voi = ?3 WHERE to_chuc_id = ?1 AND ((trung = 1 AND trung_voi = ?2) OR id = ?2)').bind(tc, id, thay.id),
      env.CSDL.prepare('UPDATE giao_dich SET trung = 0, trung_voi = NULL WHERE to_chuc_id = ?1 AND id = ?2').bind(tc, thay.id),
    ]);
  }
  return so;
}

// Tính vào tổng: đã biết số tiền Việt, không nghi trùng, không phải chuyển nội bộ.
const tinhTong = (ds) => {
  const t = { vao: 0, ra: 0 };
  for (const g of ds) if (g.so_tien != null && g.trung !== 1 && g.nhom !== 'noi_bo') t[g.chieu] += g.so_tien;
  return t;
};

export async function xemThang(env, tc, thang) {
  const truoc = congNgay(`${thang}-01`, -1).slice(0, 7);
  const cot = 'g.id, g.nguon, g.chieu, g.so_tien, g.so_goc, g.tien_te, g.ngay, g.gio, g.noi_dung, g.nhom, g.trung, g.tai_khoan_id, (SELECT k.an FROM giao_dich k WHERE k.id = g.trung_voi AND g.trung = 1) AS goc_da_bo, t.ten AS tai_khoan';
  const lay = (th) => env.CSDL.prepare(
    `SELECT ${cot} FROM giao_dich g LEFT JOIN tai_khoan_tien t ON t.id = g.tai_khoan_id
     WHERE g.to_chuc_id = ?1 AND g.an = 0 AND g.ngay >= ?2 AND g.ngay <= ?3 ORDER BY g.ngay DESC, g.gio DESC, g.id DESC`,
  ).bind(tc, `${th}-01`, `${th}-31`);
  const [nay, cu, cho, tk] = await env.CSDL.batch([
    lay(thang), lay(truoc),
    env.CSDL.prepare('SELECT id, nguoi_gui, tieu_de, thoi_diem FROM thu_ngan_hang_cho WHERE to_chuc_id = ?1 AND da_xem = 0 ORDER BY thoi_diem DESC LIMIT 50').bind(tc),
    env.CSDL.prepare('SELECT id, ngan_hang, so_cuoi, loai, ten FROM tai_khoan_tien WHERE to_chuc_id = ?1 ORDER BY ten').bind(tc),
  ]);
  const nhom = new Map();
  for (const g of nay.results) if (g.chieu === 'ra' && g.so_tien != null && g.trung !== 1 && g.nhom !== 'noi_bo') nhom.set(g.nhom, (nhom.get(g.nhom) || 0) + g.so_tien);
  return {
    thang, ten_nhom: NHOM_CHI, ...tinhTong(nay.results), thang_truoc: tinhTong(cu.results),
    theo_nhom: [...nhom].map(([ma, so_tien]) => ({ ma, so_tien })).sort((a, b) => b.so_tien - a.so_tien),
    nghi_trung: nay.results.filter((g) => g.trung === 1).length,
    thieu_tien_viet: nay.results.filter((g) => g.so_tien == null).length,
    giao_dich: nay.results, cho: cho.results, tai_khoan: tk.results,
  };
}
