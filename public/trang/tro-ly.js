// Trang Trợ lý: đề xuất đang chờ duyệt và lịch sử 7 ngày. Mọi hành động chỉ chạy khi bấm Duyệt (xem src/de-xuat-tro-ly.js).
import { api, bao, h, khungLoi, luc, thay, trang, xuong } from './chung.js';

const TEN_LOAI = { nhap_tra_loi: 'Nháp trả lời', doi_han: 'Dời hạn', xep_du_an: 'Xếp dự án', tao_viec: 'Tạo việc', dat_lich: 'Đặt giờ' };
const TEN_TT = { duyet: 'Đã duyệt', bo: 'Đã bỏ', het_han: 'Hết hạn', loi: 'Chưa làm được', dang_chay: 'Đang chạy' };
const ngay = (d) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : 'chưa có');

function moKhungZalo(khoa, chu) {
  trang.zalo.nhap = { khoa, chu };
  const dich = `#zalo/${encodeURIComponent(khoa)}`;
  if (location.hash === dich) window.dispatchEvent(new HashChangeEvent('hashchange'));
  else location.hash = dich;
}

// Phần chi tiết và ô sửa của một đề xuất. Trả { nut, laySua } để nút Duyệt biết người dùng đã đổi gì.
function chiTiet(dx) {
  const d = dx.du_lieu;
  if (dx.loai === 'nhap_tra_loi') {
    const o = h('textarea', { class: 'o-nhap-dx', rows: 3, maxlength: 2000, 'aria-label': `Nháp gửi ${d.ten}` });
    o.value = d.ban_nhap || '';
    return {
      phan: [h('p', { class: 'mo-ta', text: `Gửi ${d.ten} qua ${d.kenh === 'zalo' ? 'Zalo' : 'thư'}. Duyệt chỉ lưu nháp, bạn tự bấm gửi.` }), o],
      laySua: () => (o.value.trim() !== d.ban_nhap ? { ban_nhap: o.value.trim() } : null),
    };
  }
  if (dx.loai === 'doi_han' || dx.loai === 'tao_viec' || dx.loai === 'dat_lich') {
    const cu = { doi_han: d.han_moi, tao_viec: d.han_ngay, dat_lich: d.ngay }[dx.loai];
    const gioCu = dx.loai === 'dat_lich' ? d.gio : d.gio_hen;
    const o = h('input', { type: 'date', value: cu || '', 'aria-label': 'Ngày' });
    const g = dx.loai === 'doi_han' ? null : h('input', { type: 'time', value: gioCu || '', 'aria-label': 'Giờ' });
    const ten = dx.loai === 'tao_viec' ? h('input', { type: 'text', value: d.tieu_de, maxlength: 200, 'aria-label': 'Tên việc' }) : null;
    const moTa = {
      doi_han: `Việc: ${d.viec}. Hạn cũ ${ngay(d.han_cu)}.`,
      tao_viec: `Từ tin của ${d.nguoi}: "${d.trich}"`,
      dat_lich: `Việc: ${d.viec}. Giờ cũ: ${d.gio_cu ? `${d.gio_cu} ngày ${ngay(d.ngay_cu)}` : 'chưa có'}. Duyệt thì Google Lịch đổi theo, không mời ai.`,
    }[dx.loai];
    return {
      phan: [h('p', { class: 'mo-ta', text: moTa }), h('div', { class: 'hang-sua-dx' }, ten, h('label', {}, dx.loai === 'doi_han' ? 'Hạn ' : 'Ngày ', o), g ? h('label', {}, 'Giờ ', g) : null)],
      laySua: () => {
        const s = {};
        if (o.value !== (cu || '')) s.han_moi = o.value || null;
        if (g && g.value !== (gioCu || '')) s.gio = g.value || null;
        if (ten && ten.value.trim() !== d.tieu_de) s.tieu_de = ten.value.trim();
        return Object.keys(s).length ? s : null;
      },
    };
  }
  return { phan: [h('p', { class: 'mo-ta', text: `Việc: ${d.viec} -> dự án ${d.du_an}` })], laySua: () => null };
}

function theCho(dx, veLai) {
  const { phan, laySua } = chiTiet(dx);
  const nutDuyet = h('button', { class: 'nut nut-chinh nut-nho', type: 'button' }, 'Duyệt');
  const nutBo = h('button', { class: 'nut nut-phu nut-nho', type: 'button' }, 'Bỏ');
  const lam = async (viec) => {
    nutDuyet.disabled = nutBo.disabled = true;
    try {
      const kq = await api(`/api/de-xuat-tro-ly/${dx.id}/${viec}`, { method: 'POST', body: JSON.stringify(viec === 'duyet' ? { sua: laySua() } : {}) });
      bao(kq.chu);
      if (kq.zalo) { moKhungZalo(kq.zalo.khoa, kq.zalo.chu); return; }
    } catch (e) {
      bao(e.message, { loi: true });
    }
    veLai();
  };
  nutDuyet.onclick = () => lam('duyet');
  nutBo.onclick = () => lam('bo');
  return h('article', { class: 'bang the-dx', id: `dx-${dx.id}` },
    h('div', { class: 'dau-dx' }, h('span', { class: 'nhan-dx', text: TEN_LOAI[dx.loai] || dx.loai }), h('small', { text: luc(dx.tao_luc) })),
    h('h3', { text: dx.tieu_de }),
    dx.ly_do ? h('p', { class: 'ly-do-dx', text: `Vì: ${dx.ly_do}` }) : null,
    ...phan,
    h('div', { class: 'nut-dx' }, nutDuyet, nutBo));
}

function dongLichSu(dx) {
  const d = dx.du_lieu;
  const moZalo = dx.trang_thai === 'duyet' && dx.loai === 'nhap_tra_loi' && d.kenh === 'zalo'
    ? h('button', { class: 'nut nut-phu nut-nho', type: 'button', onclick: () => moKhungZalo(d.ma, d.ban_nhap) }, 'Mở khung soạn Zalo')
    : null;
  return h('li', { class: 'bang dong-dx', id: `dx-${dx.id}` },
    h('div', {}, h('strong', { text: dx.tieu_de }), h('small', { text: [TEN_TT[dx.trang_thai] || dx.trang_thai, dx.ket_qua, luc(dx.xu_ly_luc || dx.tao_luc)].filter(Boolean).join(' · ') })),
    moZalo);
}

export async function veTroLy(goc, thamSo) {
  thay(goc, h('div', { class: 'bang' }, xuong(16, '40%'), xuong(14, '80%')));
  let r;
  try { r = await api('/api/de-xuat-tro-ly'); } catch (e) { thay(goc, khungLoi(e, () => veTroLy(goc, thamSo))); return; }
  const veLai = () => veTroLy(goc);
  thay(goc, h('div', { class: 'vao trang-tro-ly' },
    h('p', { class: 'mo-ta', text: `Trợ lý đọc tin Zalo, người đang chờ trả lời và việc quá hạn mỗi 3 giờ rồi đề xuất ở đây và trên Telegram. Không có gì chạy khi bạn chưa bấm Duyệt; nháp thư và Zalo không tự gửi. Lần quét gần nhất: ${r.lan_quet ? luc(r.lan_quet) : 'chưa có'}.` }),
    h('h2', { text: `Đang chờ duyệt (${r.cho.length})` }),
    r.cho.length ? h('div', { class: 'ds-dx' }, ...r.cho.map((dx) => theCho(dx, veLai))) : h('p', { class: 'mo-ta', text: 'Không có đề xuất nào đang chờ.' }),
    h('h2', { text: '7 ngày qua' }),
    r.lich_su.length ? h('ul', { class: 'ds-lich-su-dx' }, ...r.lich_su.map(dongLichSu)) : h('p', { class: 'mo-ta', text: 'Chưa có đề xuất nào được xử lý.' })));
  // Mở từ nút "Xem, sửa trên web" trên Telegram: cuộn tới đúng đề xuất.
  if (/^\d+$/.test(thamSo || '')) goc.querySelector(`#dx-${thamSo}`)?.scrollIntoView({ block: 'center' });
}
