// Giao diện Sonicplan, Trang từng người và trang Tìm mọi nơi.
import { api, bao, h, icon, khungLoi, luc, thay, xuong } from './chung.js';
import { nhanLoi, phuNho } from './ghi-nho.js';

const ngayNgan = (n) => (n ? `${n.slice(8, 10)}/${n.slice(5, 7)}` : '');
export const duongDanNguoi = (ten) => `#nguoi/${encodeURIComponent(ten)}`;
const dem = (n, chu) => (n ? `${n} ${chu}` : null);
const khoi = (ten, ds) => (ds.length ? h('section', { class: 'bang khoi-nguoi' }, h('h2', { text: `${ten} (${ds.length})` }), h('ul', { class: 'ds-lien-quan' }, ...ds)) : null);
const dong = (href, tieuDe, phu, trich, them = null) => h('li', {}, h('a', { href }, h('strong', { text: tieuDe }), phu ? h('small', { text: phu }) : null), trich ? h('p', { text: trich }) : null, them);
const dongNho = (g) => h('li', {}, h('div', { class: 'dau-nho' }, nhanLoi(g)), h('strong', { text: g.tieu_de }), h('p', { class: 'noi-nho', text: g.noi_dung }), ...phuNho(g));

function giaiMa(s) {
  try { return decodeURIComponent(s || '').trim(); } catch { return ''; }
}

export async function veNguoi(goc, thamSo) {
  const ten = giaiMa(thamSo);
  if (ten) return veMotNguoi(goc, ten);
  thay(goc, h('div', { class: 'bang' }, xuong(16, '40%'), xuong(14, '80%')));
  let r;
  try { r = await api('/api/nguoi'); } catch (e) { thay(goc, khungLoi(e, () => veNguoi(goc, thamSo))); return; }
  const ds = h('ul', { class: 'ds-nguoi' });
  const ve = (q) => {
    const khop = r.nguoi.filter((x) => x.ten.toLowerCase().includes(q.toLowerCase()));
    thay(ds, ...(khop.length ? khop.map((x) => h('li', {}, h('a', { class: 'bang', href: duongDanNguoi(x.ten) }, h('strong', { text: x.ten }),
      h('small', { text: [dem(x.so_viec, 'việc đang giao'), dem(x.so_nho, 'ghi nhớ'), dem(x.so_tin, 'tin Zalo'), x.luc ? `gần nhất ${luc(x.luc)}` : null].filter(Boolean).join(' · ') })))) : [h('li', { class: 'mo-ta', text: r.nguoi.length ? 'Không có người nào khớp.' : 'Chưa có người nào. Người xuất hiện khi có tin Zalo cá nhân, việc đã giao hoặc ghi nhớ loại Người.' })]));
  };
  const o = h('input', { type: 'search', placeholder: 'Tìm theo tên…', 'aria-label': 'Tìm người', oninput: () => ve(o.value.trim()) });
  thay(goc, h('div', { class: 'vao' }, h('div', { class: 'thanh-loc' }, h('label', { class: 'o-tim' }, icon('tim'), o)), ds));
  ve('');
}

async function veMotNguoi(goc, ten) {
  thay(goc, h('div', { class: 'bang' }, xuong(20, '40%'), xuong(14, '80%')));
  let r;
  try { r = await api(`/api/nguoi/ho-so?ten=${encodeURIComponent(ten)}`); } catch (e) { thay(goc, khungLoi(e, () => veMotNguoi(goc, ten))); return; }
  const viec = r.viec.map((v) => dong(`#viec/${v.id}`, v.tieu_de, [
    v.trang_thai === 'xong' ? 'đã xong' : null, v.han_ngay ? `hạn ${ngayNgan(v.han_ngay)}` : null,
    v.vi === 'giao' ? 'đã giao người này' : v.vi === 'tu_tin' ? 'từ tin của người này' : 'nhắc tên', v.vi === 'giao' && v.hoi_lai_ngay ? `hỏi lại ${ngayNgan(v.hoi_lai_ngay)}` : null].filter(Boolean).join(' · ')));
  const trong = !viec.length && !r.quyet_dinh.length && !r.ghi_nho.length && !r.tin.length;
  thay(goc, h('div', { class: 'vao trang-nguoi' },
    h('div', { class: 'dau-nguoi' }, h('a', { class: 'nut nut-phu nut-nho', href: '#nguoi' }, 'Mọi người'), h('h2', { text: r.ten }),
      ...(r.hoi_thoai.length === 1 ? [h('a', { class: 'nut nut-chinh nut-nho', href: `#zalo/${encodeURIComponent(r.hoi_thoai[0])}` }, 'Mở chat Zalo')] : [])),
    r.hoi_thoai.length > 1 ? h('p', { class: 'mo-ta', text: `Có ${r.hoi_thoai.length} cuộc trò chuyện Zalo cùng tên này, có thể là nhiều người khác nhau.` }) : null,
    r.dia_chi?.length > 1 ? h('p', { class: 'mo-ta', text: `Có ${r.dia_chi.length} địa chỉ thư cùng tên này (${r.dia_chi.join(', ')}), có thể là nhiều người khác nhau.` }) : null,
    trong ? h('p', { class: 'mo-ta', text: 'Chưa có gì về người này.' }) : null,
    h('div', { class: 'luoi-nguoi' },
      khoi('Việc', viec), khoi('Quyết định nhắc tới', r.quyet_dinh.map(dongNho)), khoi('Điều đã nhớ', r.ghi_nho.map(dongNho)),
      khoi('Tin gần đây', r.tin.map((t) => dong(`#hop-tin/${t.id}`, t.nhom || t.tieu_de || (t.nguon === 'zalo' ? 'Zalo' : 'Thư'), luc(t.thoi_diem), t.trich))))));
}

const TEN_NHOM = { ghi_nho: 'Ghi nhớ', viec: 'Việc', tin: 'Tin nhắn và thư', telegram: 'Hỏi đáp trên Telegram', claude: 'Phiên chat với Claude' };

export async function veTim(goc, thamSo) {
  const q = giaiMa(thamSo);
  const ra = h('div', { class: 'luoi-nguoi', 'aria-live': 'polite' });
  const o = h('input', { type: 'search', value: q, placeholder: 'Tìm ghi nhớ, việc, tin, thư, chat…', 'aria-label': 'Tìm mọi nơi', maxlength: '80' });
  const form = h('form', { class: 'thanh-loc', role: 'search' }, h('label', { class: 'o-tim' }, icon('tim'), o), h('button', { class: 'nut nut-chinh', type: 'submit' }, 'Tìm'));
  form.addEventListener('submit', (e) => { e.preventDefault(); const moi = `#tim/${encodeURIComponent(o.value.trim())}`; if (location.hash === moi) veTim(goc, encodeURIComponent(o.value.trim())); else location.hash = moi; });
  thay(goc, h('div', { class: 'vao' }, form, ra));
  if (!q) { o.focus(); return; }
  thay(ra, h('div', { class: 'bang' }, xuong(16, '40%'), xuong(14, '80%')));
  let r;
  try { r = await api(`/api/tim?q=${encodeURIComponent(q)}`); } catch (e) { thay(ra, khungLoi(e, () => veTim(goc, thamSo))); return; }
  const mot = {
    ghi_nho: (x) => h('li', {}, h('div', { class: 'dau-nho' }, nhanLoi({ ...x, nguon: 'ai' })), h('a', { href: x.loai === 'nguoi' ? duongDanNguoi(x.tieu_de) : '#ghi-nho' }, h('strong', { text: x.tieu_de })), h('p', { text: x.trich })),
    viec: (x) => dong(`#viec/${x.id}`, x.tieu_de, [x.trang_thai === 'xong' ? 'đã xong' : null, x.han_ngay ? `hạn ${ngayNgan(x.han_ngay)}` : null].filter(Boolean).join(' · ')),
    tin: (x) => dong(`#hop-tin/${x.id}`, x.tieu_de || 'Tin', `${x.nguon === 'zalo' ? 'Zalo' : 'Thư'} · ${luc(x.luc)}`, x.trich),
    telegram: (x) => {
      const li = h('li', {}, h('strong', { text: x.tieu_de }), h('small', { text: ` ${luc(x.luc)}` }), h('p', { text: `AI trả lời: ${x.trich}` }),
        h('button', { class: 'nut-chu', type: 'button', onclick: async () => { try { await api(`/api/chat-telegram/${x.id}`, { method: 'DELETE' }); li.remove(); bao('Đã xóa đoạn hỏi đáp.'); } catch (e) { bao(e.message, { loi: true }); } } }, 'Xóa'));
      return li;
    },
    claude: (x) => dong(`#claude/${x.id}`, x.tieu_de, `${x.vai === 'ban' ? 'bạn viết' : 'Claude viết'} · ${luc(x.luc)}`, x.trich),
  };
  thay(ra, ...r.nhom.map((n) => khoi(TEN_NHOM[n.ma], n.ds.map(mot[n.ma]))),
    r.nhom.length ? null : h('p', { class: 'mo-ta', text: q.length < 2 ? 'Gõ từ 2 chữ trở lên.' : `Không thấy "${q}" ở đâu.` }),
    r.chua.length ? h('p', { class: 'mo-ta', text: `Chưa tìm được trong: ${r.chua.join(', ')}.` }) : null);
}
