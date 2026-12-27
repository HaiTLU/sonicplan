// Trang Trợ lý: đề xuất đang chờ duyệt (chỉ chạy khi bấm Duyệt), việc máy đã tự làm kèm nút Hoàn tác, lịch sử 7 ngày. Xem src/de-xuat-tro-ly.js và
// src/may-tu-lam.js.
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

// Một việc máy đã tự làm. nut: chữ của nút, rỗng khi đã hoàn tác. lam: gọi API, trả câu báo.
export function dongMayLam({ ten, phu, nut, lam }, veLai) {
  const bam = nut && h('button', { class: 'nut nut-phu nut-nho', type: 'button', 'aria-label': `${nut}: ${ten}`, onclick: async () => {
    bam.disabled = true;
    try { bao(await lam()); } catch (e) { bao(e.message, { loi: true }); }
    veLai();
  } }, nut);
  return h('li', { class: 'bang dong-dx' }, h('div', {}, h('strong', { text: ten }), h('small', { text: phu })), bam || null);
}

function veMayLam(r, veLai) {
  const may = r.may_lam.map((d) => dongMayLam({
    ten: d.tieu_de, phu: [d.trang_thai === 'bo' ? d.ket_qua : null, luc(d.tao_luc)].filter(Boolean).join(' · '), nut: d.trang_thai === 'duyet' ? 'Hoàn tác' : '',
    lam: async () => (await api(`/api/de-xuat-tro-ly/${d.id}/hoan-tac`, { method: 'POST' })).chu,
  }, veLai));
  const hen = r.hen_dong.map((v) => dongMayLam({
    ten: v.tieu_de, phu: `Hẹn ${luc(v.xong_luc)}`, nut: 'Mở lại',
    lam: async () => { await api(`/api/viec/${v.id}`, { method: 'PATCH', body: JSON.stringify({ trang_thai: 'mo' }) }); return 'Đã mở lại việc.'; },
  }, veLai));
  return [
    h('h2', { text: `Máy đã tự làm (${may.length})` }),
    h('p', { class: 'mo-ta', text: 'Trong 7 ngày qua: xếp dự án cho việc mới, gộp tin trùng việc đã có, đóng việc khi chính người nhờ xác nhận.' }),
    may.length ? h('ul', { class: 'ds-lich-su-dx' }, ...may) : null,
    ...(hen.length ? [
      h('h2', { text: `Cuộc hẹn máy tự đóng (${hen.length})` }),
      h('p', { class: 'mo-ta', text: 'Đã qua giờ hẹn mà chưa bấm Xong. Còn việc phải làm thì bấm Mở lại.' }),
      h('ul', { class: 'ds-lich-su-dx' }, ...hen),
    ] : []),
  ];
}

// Mốc trong tương lai (luc() chỉ dành cho mốc đã qua): "14:00 hôm nay" hoặc "08:00 16/12".
const GIO_VN = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', hour12: false });
const NGAY_VN = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
function gioToi(iso) {
  const d = new Date(iso);
  const n = NGAY_VN.format(d);
  return `${GIO_VN.format(d)} ${n === NGAY_VN.format(new Date()) ? 'hôm nay' : ngay(n)}`;
}

const TEN_CLAUDE = { dang_chay: 'đang chạy', cho_tram: 'chờ trạm bật', cho_ban: 'chờ bạn trả lời' };

function oDangLam(tieuDe, dem, noiDung, lienKet) {
  return h('section', { class: 'bang o-dang-lam' },
    h('div', { class: 'dau-dx' }, h('h3', { text: tieuDe }), dem === null ? null : h('span', { class: 'nhan-dx', text: String(dem) })),
    ...noiDung,
    lienKet ? h('a', { class: 'lien-ket-dl', href: lienKet[0] }, lienKet[1]) : null);
}

// Phần "Trợ lý đang làm": những gì trợ lý đang theo dõi, chỉ để xem.
function veDangLam(dl) {
  const q = dl.quet;
  const dsNho = (ds, f, rong) => (ds.length ? [h('ul', { class: 'ds-dang-lam' }, ...ds.slice(0, 6).map(f))] : [h('p', { class: 'mo-ta', text: rong })]);
  const quet = oDangLam('Lượt đọc tin', null, q.bat
    ? [h('p', { class: 'mo-ta', text: `Gần nhất: ${q.lan_truoc ? luc(q.lan_truoc) : 'chưa có'}.` }), h('p', { class: 'mo-ta', text: `Kế tiếp: ${q.lan_tiep ? gioToi(q.lan_tiep) : 'chưa định được'}.` })]
    : [h('p', { class: 'mo-ta', text: 'Đang tắt. Bật lại ở trang Luồng, khâu "Quét đề xuất".' })], ['#luong', 'Mở trang Luồng']);
  const cho = oDangLam('Người đang chờ trả lời', dl.cho.length, dsNho(dl.cho, (c) => h('li', {},
    c.kenh === 'zalo' ? h('a', { href: `#zalo/${encodeURIComponent(c.ma)}`, text: c.ten }) : h('span', { text: c.ten }),
    h('small', { text: `${c.kenh === 'zalo' ? 'Zalo' : 'Thư'} · chờ ${c.cho_bao_lau}` })), 'Không ai đang chờ.'));
  const giao = oDangLam('Việc đã giao người khác', dl.giao.length, dsNho(dl.giao, (v) => h('li', {},
    h('a', { href: `#viec/${v.id}`, text: v.tieu_de }),
    h('small', { text: [v.giao_cho, v.hoi_lai_ngay ? `hỏi lại ${ngay(v.hoi_lai_ngay)}` : null, v.han_ngay ? `hạn ${ngay(v.han_ngay)}` : null].filter(Boolean).join(' · ') })), 'Chưa giao việc nào.'));
  const cl = dl.claude;
  const claude = oDangLam('Claude đang làm', cl ? cl.dang_chay.length : null, !cl
    ? [h('p', { class: 'mo-ta', text: 'Máy chủ này chưa bật trang Claude.' })]
    : [...(cl.tram_mo ? [] : [h('p', { class: 'mo-ta', text: 'Trạm Claude đang tắt.' })]),
      ...dsNho(cl.dang_chay, (p) => h('li', {}, h('span', { text: p.tieu_de || 'Phiên không tên' }), h('small', { text: TEN_CLAUDE[p.trang_thai] || p.trang_thai })), 'Không có phiên nào đang chạy.')], ['#claude', 'Mở trang Claude']);
  return h('div', { class: 'luoi-dang-lam' }, quet, cho, giao, claude);
}

// laLai: vẽ lại sau khi bấm nút thì giữ nội dung cũ tới khi có nội dung mới, để trang không nhảy về đầu.
export async function veTroLy(goc, thamSo, { laLai = false } = {}) {
  if (!laLai) thay(goc, h('div', { class: 'bang' }, xuong(16, '40%'), xuong(14, '80%')));
  let r;
  try { r = await api('/api/de-xuat-tro-ly'); } catch (e) { thay(goc, khungLoi(e, () => veTroLy(goc, thamSo))); return; }
  const veLai = () => veTroLy(goc, '', { laLai: true });
  thay(goc, h('div', { class: 'vao trang-tro-ly' },
    h('p', { class: 'mo-ta', text: `Mỗi 3 giờ trợ lý đọc tin Zalo, người đang chờ trả lời và việc chưa có dự án rồi đề xuất ở đây và trên Telegram. Đề xuất chỉ chạy khi bạn bấm Duyệt; nháp thư và Zalo không tự gửi.` }),
    h('h2', { text: 'Trợ lý đang làm' }),
    r.dang_lam ? veDangLam(r.dang_lam) : null,
    h('h2', { text: `Đang chờ duyệt (${r.cho.length})` }),
    r.cho.length ? h('div', { class: 'ds-dx' }, ...r.cho.map((dx) => theCho(dx, veLai))) : h('p', { class: 'mo-ta', text: 'Không có đề xuất nào đang chờ.' }),
    ...veMayLam(r, veLai),
    h('h2', { text: 'Đề xuất trong 7 ngày qua' }),
    r.lich_su.length ? h('ul', { class: 'ds-lich-su-dx' }, ...r.lich_su.map(dongLichSu)) : h('p', { class: 'mo-ta', text: 'Chưa có đề xuất nào được xử lý.' })));
  // Mở từ nút "Xem, sửa trên web" trên Telegram: cuộn tới đúng đề xuất.
  if (/^\d+$/.test(thamSo || '')) goc.querySelector(`#dx-${thamSo}`)?.scrollIntoView({ block: 'center' });
}
