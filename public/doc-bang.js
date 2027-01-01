// Đọc tệp sao kê CSV, XLSX ngay trên trình duyệt thành mảng dòng, rồi tìm cột ngày, tiền, nội dung. Tệp gốc không gửi lên máy chủ.
const giaiChu = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#x([0-9a-f]+);/gi, (_, m) => String.fromCodePoint(parseInt(m, 16))).replace(/&#(\d+);/g, (_, m) => String.fromCodePoint(Number(m))).replace(/&amp;/g, '&');
const BUNG_TOI_DA = 50 * 1024 * 1024;

export function docCsv(chu) {
  const s = chu.replace(/^\uFEFF/, '');
  const dau = s.split('\n').slice(0, 20).join('\n');
  const ngan = [',', ';', '\t'].sort((a, b) => dau.split(b).length - dau.split(a).length)[0];
  const ra = [];
  let dong = [];
  let o = '';
  let trongNgoac = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (trongNgoac) {
      if (c === '"' && s[i + 1] === '"') { o += '"'; i++; } else if (c === '"') trongNgoac = false;
      else o += c;
    } else if (c === '"' && !o) trongNgoac = true;
    else if (c === ngan) { dong.push(o.trim()); o = ''; } else if (c === '\n') { dong.push(o.trim()); ra.push(dong); dong = []; o = ''; } else o += c;
  }
  if (o || dong.length) { dong.push(o.trim()); ra.push(dong); }
  return ra;
}

// Mở tệp zip theo mục lục ở cuối tệp; chỉ bung tệp được hỏi, chặn tệp bung ra quá lớn.
async function moZip(duLieu) {
  const b = new Uint8Array(duLieu);
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let cuoi = b.length - 22;
  while (cuoi >= 0 && v.getUint32(cuoi, true) !== 0x06054b50) cuoi--;
  if (cuoi < 0) throw new Error('Tệp không phải Excel .xlsx. Mở tệp bằng Excel rồi lưu lại dạng .xlsx.');
  const muc = new Map();
  let p = v.getUint32(cuoi + 16, true);
  for (let i = 0; i < v.getUint16(cuoi + 10, true); i++) {
    const dai = v.getUint16(p + 28, true);
    muc.set(new TextDecoder().decode(b.subarray(p + 46, p + 46 + dai)), { nen: v.getUint16(p + 10, true), co: v.getUint32(p + 20, true), bung: v.getUint32(p + 24, true), tai: v.getUint32(p + 42, true) });
    p += 46 + dai + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return async (ten) => {
    const m = muc.get(ten);
    if (!m) return null;
    if (m.bung > BUNG_TOI_DA) throw new Error('Tệp Excel quá lớn.');
    const dau = m.tai + 30 + v.getUint16(m.tai + 26, true) + v.getUint16(m.tai + 28, true);
    const tho = b.subarray(dau, dau + m.co);
    if (m.nen === 0) return new TextDecoder().decode(tho);
    const doc = new Blob([tho]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const giai = new TextDecoder();
    let chu = '';
    let tong = 0;
    for (;;) {
      const { done, value } = await doc.read();
      if (done) return chu + giai.decode();
      tong += value.length;
      if (tong > BUNG_TOI_DA) throw new Error('Tệp Excel quá lớn.');
      chu += giai.decode(value, { stream: true });
    }
  };
}

const chuTrong = (xml) => [...xml.matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g)].map((m) => giaiChu(m[1])).join('');
const soCot = (r) => [...r.replace(/\d/g, '')].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

export async function docXlsx(duLieu) {
  const lay = await moZip(duLieu);
  const chung = [...((await lay('xl/sharedStrings.xml')) || '').matchAll(/<(?:\w+:)?si>([\s\S]*?)<\/(?:\w+:)?si>/g)].map((m) => chuTrong(m[1]));
  // Trang tính đầu tiên theo thứ tự trong sổ, không phải luôn là sheet1.xml.
  const idDau = (await lay('xl/workbook.xml'))?.match(/<(?:\w+:)?sheet\s[^>]*r:id="([^"]+)"/)?.[1];
  const lienKet = ((await lay('xl/_rels/workbook.xml.rels')) || '').match(/<Relationship\s[^>]*>/g)?.find((x) => x.includes(`Id="${idDau}"`))?.match(/Target="([^"]+)"/)?.[1];
  const xml = await lay(lienKet ? (lienKet.startsWith('/') ? lienKet.slice(1) : `xl/${lienKet}`) : 'xl/worksheets/sheet1.xml');
  if (!xml) throw new Error('Không tìm thấy trang tính trong tệp Excel.');
  return [...xml.matchAll(/<(?:\w+:)?row[^>]*>([\s\S]*?)<\/(?:\w+:)?row>/g)].map((d) => {
    const dong = [];
    for (const [, thuoc, trong = ''] of d[1].matchAll(/<(?:\w+:)?c(\s[^>]*?)?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
      const cot = soCot(thuoc?.match(/\br="([A-Z]+)\d+"/)?.[1] || '') ;
      const kieu = thuoc?.match(/\bt="(\w+)"/)?.[1];
      const giaTri = trong.match(/<(?:\w+:)?v[^>]*>([\s\S]*?)<\/(?:\w+:)?v>/)?.[1] ?? '';
      dong[cot < 0 ? dong.length : cot] = kieu === 's' ? chung[Number(giaTri)] ?? '' : kieu === 'inlineStr' ? chuTrong(trong) : kieu === 'str' ? giaiChu(giaTri) : giaTri === '' ? '' : kieu && kieu !== 'n' ? giaTri : Number(giaTri);
    }
    return Array.from(dong, (o) => (typeof o === 'string' ? o.trim() : o ?? ''));
  });
}

const boDau = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function ngaySaoKe(o) {
  if (typeof o === 'number') {
    if (o < 40000 || o > 80000) return null; // số ngày của Excel, từ năm 2009
    const s = new Date(Math.round((o - 25569) * 1440) * 60000).toISOString();
    return { ngay: s.slice(0, 10), gio: o % 1 ? s.slice(11, 16) : null };
  }
  const s = String(o || '');
  const vn = s.match(/(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
  const iso = s.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (!vn && !iso) return null;
  const [n, t, d] = vn ? [vn[3], vn[2], vn[1]] : iso.slice(1);
  const ngay = `${n}-${t.padStart(2, '0')}-${d.padStart(2, '0')}`;
  const that = new Date(`${ngay}T00:00:00Z`);
  if (Number.isNaN(that.getTime()) || that.toISOString().slice(0, 10) !== ngay) return null;
  return { ngay, gio: s.match(/\b([01]\d|2[0-3]):[0-5]\d/)?.[0] || null };
}

// Tiền đồng: dấu chấm, phẩy đều ngăn nghìn; phần ".00" ở cuối là số lẻ thừa. Không đọc được thì null, không đoán.
export function tienSaoKe(o) {
  if (typeof o === 'number') return Number.isFinite(o) ? Math.round(o) : null;
  let s = String(o || '').replace(/\s|VND|₫|đ/gi, '');
  if (!s || s === '-') return 0;
  const am = /^-|^\(.*\)$/.test(s);
  s = s.replace(/^[+-]|^\(|\)$/g, '').replace(/[.,]00?$/, '');
  if (!/^\d+$|^\d{1,3}([.,]\d{3})+$/.test(s)) return null;
  return (am ? -1 : 1) * Number(s.replace(/[.,]/g, ''));
}

const COT = {
  ngay: /^(ngay|thoi gian|date|transaction date|tnx date)/,
  chieu: /^(d c|c d|dc|dr cr|cr dr|debit credit|credit debit|no co|ghi no (ghi )?co)$/,
  ra: /(ghi no|phat sinh no|^ps no\b|tien ra|^(tien )?chi( vnd)?$|^no( vnd| tktt)?$|debit|rut ra)/,
  vao: /(ghi co|phat sinh co|^ps co\b|tien vao|^(tien )?thu( vnd)?$|^co( vnd| tktt)?$|credit|gui vao)/,
  tien: /^(so tien|gia tri|amount|phat sinh)/,
  noi_dung: /(noi dung|dien giai|mo ta|description|chi tiet|remark)/,
  ma: /(so tham chieu|ma giao dich|so but toan|so chung tu|reference|transaction no|so ct|ma gd)/,
};

// Tìm dòng tiêu đề rồi đọc các dòng dưới. Trả { dong, bo_qua } hoặc { loi }. bo_qua là số dòng giao dịch không đọc được ngày hoặc tiền.
// theThe: sao kê thẻ tín dụng ghi khoản chi là số dương trong một cột, ngược với sao kê tài khoản.
export function dongSaoKe(bang, { laThe = false } = {}) {
  let cot = null;
  let dau = -1;
  for (let i = 0; i < Math.min(bang.length, 60); i++) {
    const c = {};
    let noKhongDau; // "No." là số thứ tự, "Nợ" là tiền ra, bỏ dấu thì giống nhau
    bang[i].forEach((o, j) => {
      const t = boDau(o);
      if (!t || t.length > 60) return;
      if (t === 'no' && !/ợ/i.test(String(o).normalize('NFC'))) { if (!/\./.test(String(o))) noKhongDau = j; return; }
      const ten = Object.keys(COT).find((k) => c[k] === undefined && COT[k].test(t));
      if (ten) c[ten] = j;
    });
    // Tiêu đề viết không dấu "No", "Co": chỉ nhận khi chưa có cột tiền ra nào khác và cột tiền vào ghi đúng "Co".
    if (c.ra === undefined && c.vao !== undefined && noKhongDau !== undefined && boDau(bang[i][c.vao]) === 'co' && !/ó/i.test(String(bang[i][c.vao]).normalize('NFC'))) c.ra = noKhongDau;
    if (c.ngay !== undefined && c.noi_dung !== undefined && (c.tien !== undefined || (c.ra !== undefined && c.vao !== undefined))) { cot = c; dau = i; break; }
  }
  if (!cot) return { loi: 'Không tìm thấy dòng tiêu đề có ngày, số tiền và nội dung.' };
  const dong = [];
  let boQua = 0;
  let coDau = false;
  for (const d of bang.slice(dau + 1)) {
    const luc = ngaySaoKe(d[cot.ngay]);
    if (!luc) {
      // Ô ngày có chữ số mà không đọc được thì báo; dòng tổng cộng, dòng trống, chữ cuối trang thì thôi.
      if (/\d/.test(String(d[cot.ngay] ?? '')) && [cot.ra, cot.vao, cot.tien].some((c) => c !== undefined && tienSaoKe(d[c]))) boQua++;
      continue;
    }
    let so = null;
    if (cot.ra !== undefined && cot.vao !== undefined) {
      const [r, v] = [tienSaoKe(d[cot.ra]), tienSaoKe(d[cot.vao])];
      if (r !== null && v !== null && !(r && v)) so = v ? Math.abs(v) : -Math.abs(r);
    } else {
      so = tienSaoKe(d[cot.tien]);
      if (/^\s*[+(-]/.test(String(d[cot.tien] ?? ''))) coDau = true;
      if (cot.chieu !== undefined) {
        const k = boDau(d[cot.chieu]);
        const ra = /^(d|dr|debit|no|ghi no)$/.test(k);
        so = so === null || !(ra || /^(c|cr|credit|co|ghi co)$/.test(k)) ? null : ra ? -Math.abs(so) : Math.abs(so);
      } else if (so !== null && laThe) so = -so;
    }
    if (!so) { boQua++; continue; }
    dong.push({ ...luc, chieu: so > 0 ? 'vao' : 'ra', so_tien: Math.abs(so), noi_dung: String(d[cot.noi_dung] ?? '').replace(/\s+/g, ' ').slice(0, 200), ma: cot.ma === undefined ? '' : String(d[cot.ma] ?? '') });
  }
  // Một cột tiền, không dấu, không cột nợ/có: không biết khoản nào là tiền ra, ghi bừa là sai tổng.
  if ((cot.ra === undefined || cot.vao === undefined) && cot.chieu === undefined && !laThe && dong.length && !coDau) {
    return { loi: 'Sao kê chỉ có một cột tiền và không ghi dấu cộng, trừ nên không biết khoản nào là tiền ra. Hãy tải bản có hai cột ghi nợ và ghi có.' };
  }
  return { dong, bo_qua: boQua };
}

export async function docTepSaoKe(tep, tuyChon) {
  if (tep.size > 10 * 1024 * 1024) throw new Error('Tệp quá 10 MB.');
  const bang = /\.csv$/i.test(tep.name) ? docCsv(await tep.text()) : await docXlsx(await tep.arrayBuffer());
  return dongSaoKe(bang, tuyChon);
}
