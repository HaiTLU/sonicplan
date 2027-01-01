// Giao diện Sonicplan, Trang Thu chi: tổng tháng, theo nhóm, danh sách giao dịch, nhập sao kê, thêm tay.
import { docTepSaoKe } from '../doc-bang.js';
import { luiThiDong } from '../lui-dong-hop.js';
import { api, bao, fmt, h, homNay, icon, khungLoi, thay, xuong } from './chung.js';

const TEN_NGUON = { thu: 'Email', sao_ke: 'Sao kê', tay: 'Tự thêm', sepay: 'SePay' };
const NGAN_HANG = ['MB', 'ACB', 'TPBank', 'VietinBank', 'BIDV', 'VPBank', 'Vietcombank', 'MoMo', 'ZaloPay'];
const tien = (n) => `${fmt.so.format(n)} đ`;
const ngayVN = (n) => `${n.slice(8, 10)}/${n.slice(5, 7)}`;
const tenThang = (t) => `Tháng ${Number(t.slice(5))}/${t.slice(0, 4)}`;
const doiThang = (t, n) => { const d = new Date(`${t}-15T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 7); };
const gui = (duongDan, method, than) => api(duongDan, { method, body: JSON.stringify(than || {}) });
const nut = (chu, lam, kieu = 'nut-phu') => h('button', { class: `nut ${kieu} nut-nho`, type: 'button', onclick: lam }, chu);
const truong = (ten, o) => h('label', { class: 'truong' }, h('span', { text: ten }), o);
const chon = (ds, thuoc = {}) => h('select', thuoc, ...ds.map(([ma, ten, dangChon]) => h('option', { value: ma, selected: dangChon }, ten)));

const xem = { thang: null, q: '', nhom: '', tk: '' };

export async function veThuChi(goc) {
  xem.thang ||= homNay().slice(0, 7);
  if (!goc.firstElementChild) thay(goc, h('div', { class: 'bang tc-than' }, xuong(28, '40%'), xuong(14, '80%')));
  let r;
  try { r = await api(`/api/thu-chi?thang=${xem.thang}`); } catch (e) { thay(goc, khungLoi(e, () => veThuChi(goc))); return; }
  const lai = () => veThuChi(goc);
  thay(goc, h('div', { class: 'vao tc' },
    veDau(r, lai), r.bat ? null : veBat(lai), veCho(r, lai), veNhom(r, lai), veDanhSach(r, lai)));
}

const chay = (lam, lai) => async (e) => {
  const n = e.currentTarget;
  const chu = n.textContent;
  n.disabled = true;
  try { await lam(e); await lai(); } catch (loi) { bao(loi.message, { loi: true }); } finally { n.disabled = false; n.textContent = chu; }
};

function veDau(r, lai) {
  const sang = (n) => () => { xem.thang = doiThang(xem.thang, n); lai(); };
  const o = (ten, so, truoc) => h('div', { class: 'tc-o' }, h('span', { text: ten }), h('strong', { text: tien(so) }), h('small', { text: `Tháng trước ${tien(truoc)}` }));
  return h('section', { class: 'bang tc-than', 'aria-label': 'Tổng tháng' },
    h('div', { class: 'tc-hang' },
      nut('Tháng trước', sang(-1)), h('h2', { 'aria-live': 'polite', text: tenThang(r.thang) }),
      h('button', { class: 'nut nut-phu nut-nho', type: 'button', disabled: r.thang >= homNay().slice(0, 7), onclick: sang(1) }, 'Tháng sau'),
      h('span', { class: 'tc-gian' }), r.bat ? nut('Đọc lại email 12 tháng', chay(napThu, lai)) : null,
      nut('Nhập sao kê', () => moSaoKe(lai)), nut('Thêm giao dịch', () => moThem(r, lai), 'nut-chinh')),
    h('div', { class: 'tc-tong' }, o('Tiền ra', r.ra, r.thang_truoc.ra), o('Tiền vào', r.vao, r.thang_truoc.vao)),
    h('p', { class: 'mo-ta', text: 'Tổng không gồm chuyển nội bộ, giao dịch nghi trùng và giao dịch ngoại tệ chưa có số tiền Việt.' }));
}

function veBat(lai) {
  return h('section', { class: 'bang tc-than' }, h('h2', { text: 'Tự đọc email báo giao dịch' }),
    h('p', { class: 'mo-ta', text: 'Đọc email của BIDV, TPBank và MoMo trong Gmail đã nối. Email báo giao dịch sẽ vào sổ này, không còn hiện ở Hộp tin và không gửi cho AI. Email sao kê, khuyến mại vẫn ở Hộp tin như trước.' }),
    h('div', { class: 'hang-nut' }, nut('Bật và đọc 12 tháng gần đây', chay(async (e) => { await gui('/api/thu-chi/bat', 'POST', { bat: true }); await napThu(e); }, lai), 'nut-chinh')));
}

async function napThu(e) {
  const n = e.currentTarget || e.target;
  const tong = { moi: 0, da_co: 0, bo: 0, cho: 0 };
  let trang = null;
  let dem = 0;
  let lanCho = 0;
  for (;;) {
    const r = await gui('/api/thu-chi/nap-thu', 'POST', { trang });
    if (r.cho_giay) {
      // Trang này sẽ đọc lại từ đầu nên chỉ cộng giao dịch mới; lần sau các giao dịch đó tính là đã có.
      tong.moi += r.dem.moi;
      if (++lanCho > 10) throw new Error('Gmail đang giới hạn lượt đọc. Các email đã đọc vẫn được giữ, bấm đọc lại sau ít phút.');
      if (n) n.textContent = `Đã đọc ${dem} email, chờ Gmail ${r.cho_giay} giây…`;
      await new Promise((xong) => setTimeout(xong, r.cho_giay * 1000));
      continue;
    }
    lanCho = 0; // chỉ dừng khi chờ 10 lần liền mà không đọc thêm được trang nào
    for (const k of Object.keys(tong)) tong[k] += r.dem[k];
    trang = r.trang;
    dem += Object.values(r.dem).reduce((a, b) => a + b, 0);
    if (n) n.textContent = `Đã đọc ${dem} email…`;
    if (!trang) break;
  }
  bao(`Thêm ${tong.moi} giao dịch, ${tong.cho} email cần xem tay, bỏ qua ${tong.bo} giao dịch không thành công.`);
}

function veCho(r, lai) {
  const trung = r.giao_dich.filter((g) => g.trung === 1);
  const ngoaiTe = r.giao_dich.filter((g) => g.so_tien == null);
  if (!trung.length && !ngoaiTe.length && !r.cho.length) return null;
  const dong = (chu, phu, ...con) => h('li', {}, h('div', {}, h('strong', { text: chu }), h('small', { text: phu })), h('div', { class: 'tc-nut' }, ...con));
  const moTa = (g) => `${ngayVN(g.ngay)}${g.gio ? ` ${g.gio}` : ''} · ${g.tai_khoan || ''} · ${TEN_NGUON[g.nguon]}`;
  return h('section', { class: 'bang tc-than' },
    h('div', { class: 'tc-hang' }, h('h2', { text: 'Cần xem lại' }), h('span', { class: 'tc-gian' }),
      trung.length > 1 ? nut(`Bỏ cả ${trung.length} bản trùng`, chay(async () => { if (confirm(`Bỏ ${trung.length} giao dịch nghi trùng khỏi sổ?`)) await gui('/api/thu-chi/bo', 'POST', { ids: trung.map((g) => g.id) }); }, lai)) : null),
    h('ul', { class: 'tc-cho' },
      ...trung.map((g) => dong(`${g.noi_dung || 'Không có nội dung'}, ${tien(g.so_tien)}`, `${g.goc_da_bo ? 'Giống một giao dịch đã bỏ trước đây' : 'Nghi trùng với giao dịch đã có'} · ${moTa(g)}`,
        nut('Bỏ bản này', chay(() => gui('/api/thu-chi/bo', 'POST', { ids: [g.id] }), lai)),
        nut('Là giao dịch khác', chay(() => gui(`/api/thu-chi/giao-dich/${g.id}`, 'PATCH', { trung: 'khac' }), lai)))),
      ...ngoaiTe.map((g) => {
        const o = h('input', { type: 'text', inputmode: 'numeric', placeholder: 'Số tiền Việt', 'aria-label': `Số tiền Việt của ${g.noi_dung}` });
        return dong(`${g.noi_dung}, ${g.so_goc} ${g.tien_te}`, `Ngoại tệ, xem số tiền Việt trên sao kê · ${moTa(g)}`, o,
          nut('Lưu', chay(async () => {
            const kq = await gui(`/api/thu-chi/giao-dich/${g.id}`, 'PATCH', { so_tien: Number(o.value.replace(/\D/g, '')) });
            if (kq.trung) bao('Đã lưu. Số tiền này giống một giao dịch đã có nên chỉ tính một lần, xem ở mục Cần xem lại.');
          }, lai)));
      }),
      ...r.cho.map((c) => dong(c.tieu_de, `Không đọc được số tiền, mở email để xem · ${fmt.ngayGio.format(new Date(c.thoi_diem))}`,
        nut('Đã xem', chay(() => gui(`/api/thu-chi/cho/${c.id}`, 'PATCH'), lai))))));
}

function veNhom(r, lai) {
  if (!r.theo_nhom.length) return null;
  const max = r.theo_nhom[0].so_tien;
  return h('section', { class: 'bang tc-than' }, h('h2', { text: 'Tiền ra theo nhóm' }),
    h('ul', { class: 'tc-nhom' }, ...r.theo_nhom.map((n) => h('li', {},
      h('button', { type: 'button', 'aria-pressed': String(xem.nhom === n.ma), onclick: () => { xem.nhom = xem.nhom === n.ma ? '' : n.ma; lai(); } },
        h('span', { text: r.ten_nhom[n.ma] }), h('span', { class: 'tc-ray', 'aria-hidden': 'true' }, h('i', { style: `width:${Math.max(1, (n.so_tien / max) * 100)}%` })),
        h('strong', { text: tien(n.so_tien) }), h('small', { text: `${Math.round((n.so_tien / r.ra) * 100)}%` }))))));
}

function veDanhSach(r, lai) {
  const than = h('ul', { class: 'tc-ds' });
  const loc = () => {
    const q = xem.q.toLowerCase();
    const ds = r.giao_dich.filter((g) => (!q || g.noi_dung.toLowerCase().includes(q)) && (!xem.nhom || g.nhom === xem.nhom) && (!xem.tk || String(g.tai_khoan_id) === xem.tk));
    thay(than, ...(ds.length ? ds.map((g) => dongGd(g, r, lai)) : [h('li', { class: 'mo-ta', text: r.giao_dich.length ? 'Không có giao dịch nào khớp bộ lọc.' : 'Tháng này chưa có giao dịch.' })]));
  };
  const dat = (k) => (e) => { xem[k] = e.target.value; loc(); };
  loc();
  return h('section', { class: 'bang tc-than' }, h('h2', { text: 'Giao dịch' }),
    h('div', { class: 'thanh-loc' },
      chon([['', 'Mọi nhóm'], ...Object.entries(r.ten_nhom).map(([m, t]) => [m, t, m === xem.nhom])], { 'aria-label': 'Lọc theo nhóm', onchange: dat('nhom') }),
      chon([['', 'Mọi tài khoản'], ...r.tai_khoan.map((t) => [String(t.id), t.ten, String(t.id) === xem.tk])], { 'aria-label': 'Lọc theo tài khoản', onchange: dat('tk') }),
      h('label', { class: 'o-tim' }, icon('tim'), h('input', { type: 'search', value: xem.q, placeholder: 'Tìm nội dung…', 'aria-label': 'Tìm giao dịch', oninput: dat('q') }))),
    than);
}

function dongGd(g, r, lai) {
  const doiNhom = async (e) => {
    const nhom = e.target.value;
    try {
      const kq = await gui(`/api/thu-chi/giao-dich/${g.id}`, 'PATCH', { nhom, nho: true });
      bao(`Đã xếp vào ${r.ten_nhom[nhom]}.${kq.da_nho ? ' Lần sau tự xếp.' : ''}${kq.doi_them ? ` Đã đổi thêm ${kq.doi_them} giao dịch cùng nơi nhận.` : ''}`);
      await lai();
    } catch (loi) { e.target.value = g.nhom; bao(loi.message, { loi: true }); }
  };
  return h('li', { class: g.trung === 1 || g.nhom === 'noi_bo' ? 'tc-ngoai' : null },
    h('div', { class: 'tc-nd' }, h('strong', { text: g.noi_dung || 'Không có nội dung' }),
      h('small', { text: [`${ngayVN(g.ngay)}${g.gio ? ` ${g.gio}` : ''}`, g.tai_khoan, TEN_NGUON[g.nguon], g.trung === 1 ? 'nghi trùng, chưa tính' : null].filter(Boolean).join(' · ') })),
    chon(Object.entries(r.ten_nhom).map(([m, t]) => [m, t, m === g.nhom]), { 'aria-label': `Nhóm của ${g.noi_dung}`, onchange: doiNhom }),
    h('span', { class: `tc-so ${g.chieu}`, text: g.so_tien == null ? `${g.so_goc} ${g.tien_te}` : `${g.chieu === 'vao' ? '+' : '-'}${tien(g.so_tien)}` }),
    h('button', { class: 'nut-icon', type: 'button', 'aria-label': `Bỏ ${g.noi_dung} khỏi sổ`, onclick: async () => {
      if (!confirm(`Bỏ "${g.noi_dung}" khỏi sổ thu chi?`)) return;
      try { await gui('/api/thu-chi/bo', 'POST', { ids: [g.id] }); await lai(); } catch (e) { bao(e.message, { loi: true }); }
    } }, icon('xoa')));
}

function hop(tieuDe, ...con) {
  const d = h('dialog', { class: 'tc-hop', 'aria-label': tieuDe }, h('h2', { text: tieuDe }), ...con);
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
  luiThiDong(d);
  return d;
}
const oNganHang = () => {
  const o = h('input', { name: 'ngan_hang', required: true, list: 'tc-ngan-hang', maxlength: '40', autocomplete: 'off' });
  return [o, h('datalist', { id: 'tc-ngan-hang' }, ...NGAN_HANG.map((n) => h('option', { value: n })))];
};
const oLoai = () => chon([['tai_khoan', 'Tài khoản'], ['the', 'Thẻ tín dụng'], ['vi', 'Ví điện tử']], { name: 'loai' });
const oCuoi = () => h('input', { name: 'so_cuoi', inputmode: 'numeric', pattern: '\\d{4}', maxlength: '4', placeholder: '4 số cuối', autocomplete: 'off' });

function moThem(r, lai) {
  const [nh, ds] = oNganHang();
  const nutLuu = h('button', { class: 'nut nut-chinh', type: 'submit' }, 'Lưu');
  const f = h('form', { class: 'tc-form', onsubmit: async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(f));
    nutLuu.disabled = true; // bấm hai lần sẽ thành hai giao dịch
    try {
      await gui('/api/thu-chi/giao-dich', 'POST', { ...v, so_tien: Number(v.so_tien.replace(/\D/g, '')), nhom: v.nhom === 'chua' ? null : v.nhom });
      d.close();
      await lai();
    } catch (loi) { nutLuu.disabled = false; bao(loi.message, { loi: true }); }
  } },
  truong('Loại', chon([['ra', 'Tiền ra'], ['vao', 'Tiền vào']], { name: 'chieu' })), truong('Số tiền (đồng)', h('input', { name: 'so_tien', required: true, inputmode: 'numeric', autocomplete: 'off' })),
  truong('Ngày', h('input', { type: 'date', name: 'ngay', required: true, value: homNay() })), truong('Nhóm', chon(Object.entries(r.ten_nhom), { name: 'nhom' })),
  truong('Nội dung', h('input', { name: 'noi_dung', required: true, maxlength: '200' })), truong('Ngân hàng, ví hoặc tiền mặt', nh), ds,
  truong('Loại nguồn tiền', oLoai()), truong('4 số cuối (nếu có)', oCuoi()),
  h('div', { class: 'hang-nut' }, nutLuu, h('button', { class: 'nut nut-phu', type: 'button', onclick: () => d.close() }, 'Đóng')));
  const d = hop('Thêm giao dịch', f);
}

function moSaoKe(lai) {
  const [nh, ds] = oNganHang();
  const loai = oLoai();
  const tep = h('input', { type: 'file', accept: '.csv,.xlsx', required: true });
  const xemTruoc = h('div', { 'aria-live': 'polite' });
  const nutGhi = h('button', { class: 'nut nut-chinh', type: 'submit', disabled: true }, 'Ghi vào sổ');
  let dong = null;
  const doc = async () => {
    dong = null;
    nutGhi.disabled = true;
    if (!tep.files[0]) return;
    try {
      const kq = await docTepSaoKe(tep.files[0], { laThe: loai.value === 'the' });
      if (kq.loi || !kq.dong.length) { thay(xemTruoc, h('p', { class: 'tc-loi', role: 'alert', text: kq.loi || 'Không đọc được giao dịch nào.' })); return; }
      dong = kq.dong;
      nutGhi.disabled = false;
      const tong = (c) => dong.filter((x) => x.chieu === c).reduce((a, x) => a + x.so_tien, 0);
      thay(xemTruoc, h('p', { text: `${dong.length} giao dịch, tiền ra ${tien(tong('ra'))}, tiền vào ${tien(tong('vao'))}. So với dòng tổng trên sao kê trước khi ghi.` }),
        kq.bo_qua ? h('p', { class: 'tc-loi', role: 'alert', text: `${kq.bo_qua} dòng không đọc được ngày hoặc số tiền, sẽ không được ghi.` }) : null,
        h('div', { class: 'cuon-bang', tabindex: '0', role: 'region', 'aria-label': 'Xem trước 20 dòng đầu' }, h('table', {},
          h('thead', {}, h('tr', {}, ...['Ngày', 'Tiền ra', 'Tiền vào', 'Nội dung'].map((t) => h('th', { scope: 'col', text: t })))),
          h('tbody', {}, ...dong.slice(0, 20).map((x) => h('tr', {}, h('td', { text: ngayVN(x.ngay) }), h('td', { text: x.chieu === 'ra' ? tien(x.so_tien) : '' }), h('td', { text: x.chieu === 'vao' ? tien(x.so_tien) : '' }), h('td', { text: x.noi_dung })))))));
    } catch (e) { thay(xemTruoc, h('p', { class: 'tc-loi', role: 'alert', text: e.message })); }
  };
  tep.addEventListener('change', doc);
  loai.addEventListener('change', doc);
  const cuoi = oCuoi();
  const batSoCuoi = () => { cuoi.required = loai.value !== 'vi'; };
  loai.addEventListener('change', batSoCuoi);
  batSoCuoi();
  const f = h('form', { class: 'tc-form', onsubmit: async (e) => {
    e.preventDefault();
    if (!dong) return;
    nutGhi.disabled = true;
    try {
      const kq = await gui('/api/thu-chi/sao-ke', 'POST', { tai_khoan: { ngan_hang: nh.value, so_cuoi: cuoi.value, loai: loai.value }, dong });
      bao(`Thêm ${kq.moi} giao dịch, ${kq.nghi_trung} nghi trùng, ${kq.da_co} đã có từ trước.`);
      xem.thang = dong.map((x) => x.ngay).sort().at(-1).slice(0, 7);
      d.close();
      await lai();
    } catch (loi) { nutGhi.disabled = false; bao(loi.message, { loi: true }); }
  } },
  truong('Ngân hàng hoặc ví', nh), ds, truong('Loại', loai), truong('4 số cuối của tài khoản hoặc thẻ', cuoi), truong('Tệp sao kê (.xlsx, .csv)', tep),
  h('p', { class: 'mo-ta', text: 'Tệp được đọc trên máy này. Chỉ các dòng giao dịch được gửi lên Sonicplan.' }), xemTruoc,
  h('div', { class: 'hang-nut' }, nutGhi, h('button', { class: 'nut nut-phu', type: 'button', onclick: () => d.close() }, 'Đóng')));
  const d = hop('Nhập sao kê', f);
}
