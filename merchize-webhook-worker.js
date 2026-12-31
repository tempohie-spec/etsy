// Cloudflare Worker cho Merchize (dung chung cho moi store). Tu ghi thang vao Google Sheet,
// khong can mo Sheet.
//
// - POST /    : Merchize gui webhook. Kiem tra header "merchize-webhook-key", gui Telegram voi
//               su kien loi/ticket, roi ghi ngay vao Google Sheet (tim dong theo ma don).
//               Ghi loi hoac chua tim thay don thi luu KV de lich chay lai.
// - Lich (Cron Trigger, vd moi 30 phut hoac moi gio):
//     1. Chay lai cac thong bao con cho trong KV.
//     2. Tra API tracking cho don 10 ngay gan nhat chua co tracking -> dien tracking, ma RX, cost.
//     4. Don Merchize "Request update" (can xu ly, tao trong 10 ngay): ghi AC "Can xu ly: <note>" + Telegram 1 lan.
//     3. Don di ZooTop: lay tracking + DVVC + Total Cost tu sheet fulfill ZooTop cua tab.
// - GET /run?key=<1 trong SECRET_KEYS>: chay lich ngay lap tuc.
// - GET/POST /config?key=<1 trong SECRET_KEYS>: userscript gui store + sheet ZooTop cua tung tab (luu KV
//   "cfg", ghi de len bien STORES / ZOOTOP), khong can sua bien tren Cloudflare khi them account.
// - GET /telegram-setup?key=<1 trong SECRET_KEYS>: cai 1 lan de tra loi bot ("xong") tat nhac don
//   can xu ly; POST /telegram nhan tin nhan tu Telegram.
//
// Bien moi truong (Settings > Variables and Secrets, loai Secret):
//   SECRET_KEYS             Secret key webhook cua cac store, cach nhau dau phay
//   TELEGRAM_BOT_TOKEN      Token bot Telegram
//   TELEGRAM_CHAT_ID        Chat ID nhan tin
//   GOOGLE_SERVICE_ACCOUNT  Toan bo noi dung file JSON khoa Service Account
//   SPREADSHEET_ID          ID cua Google Sheet (doan giua /d/ va /edit trong link)
//   STORES                  JSON: {"<ten tab>": {"baseUrl": "https://...merchize.com/<store>/bo-api", "token": "<Access Token>"}}
//                           Tab nam o file Sheet khac: them "spreadsheetId": "<ID file>" (va "sheet": "<ten tab
//                           that trong file>" neu ten muc khac ten tab), file do phai share cho service account.
//   ZOOTOP (tuy chon)       JSON: {"<ten tab>": {"spreadsheetId": "<ID file>", "sheet": "<ten tab>"}}: sheet fulfill ZooTop (userscript tu gui len, khong can khai bao)
// KV binding: EVENTS

const LUU_TOI_DA_GIAY = 30 * 24 * 3600;
const SO_NGAY_CAP_NHAT = 10;
// Goi Free cua Cloudflare cho toi da 50 request ra ngoai moi lan chay -> chua lai vai request.
const GIOI_HAN_REQUEST = 45;

// Vi tri cot (0-based) - giong userscript merchize-order-sender.user.js.
const COL = {
  account: 1, orderNumber: 2, country: 19, dateFulfill: 22, baseCost: 24,
  status: 28, merchizeId: 29, tracking: 30, carrier: 31, ticket: 32
};
// Cot (0-based) sheet fulfill ZooTop: A DATE, B trang thai, C Tracking Number, D order_id, AB tracking_number,
// AC tracking_carrier, AF Total Cost.
const ZOO_COT = { trangThai: 1, trackingA: 2, orderId: 3, trackingNumber: 27, carrier: 28, totalCost: 31 };
const TEN_COT = { 24: 'Y', 28: 'AC', 29: 'AD', 30: 'AE', 31: 'AF', 32: 'AG' };

// Thue nhap khau 3.5$ moi kien tu kho US toi 50 nuoc chau Au (tu 26/06/2026).
const THUE_NHAP_KHAU_CHAU_AU = 3.5;
const NUOC_THUE_CHAU_AU = new Set(['AL', 'AD', 'AM', 'AT', 'AZ', 'BY', 'BE', 'BA', 'BG', 'HR', 'CY', 'CZ',
  'DK', 'EE', 'FI', 'FR', 'GE', 'DE', 'GR', 'HU', 'IS', 'IE', 'IT', 'KZ', 'XK', 'LV', 'LI', 'LT', 'LU',
  'MT', 'MD', 'MC', 'ME', 'NL', 'MK', 'NO', 'PL', 'PT', 'RO', 'SM', 'RS', 'SK', 'SI', 'ES', 'SE', 'CH',
  'TR', 'UA', 'VA']);
  // UK (GB) co trong thong bao cua Merchize nhung thuc te khong bi thu (da doi chieu 4 don UK) -> bo ra.

const SU_KIEN_TELEGRAM = new Set(['ORDER.INVALID.ADDRESS', 'ORDER.ISSUE.UPDATED']);

const MO_TA_LOI_DIA_CHI = {
  invalid: 'địa chỉ không hợp lệ',
  inactive: 'địa chỉ không còn hoạt động',
  missing_secondary: 'thiếu số căn hộ/phòng',
  street_undefined: 'không xác định được tên đường',
  vacant: 'địa chỉ bỏ trống',
  zipcode_undefined: 'không xác định được ZIP code',
  spelling: 'sai chính tả địa chỉ'
};

// ============ HAM DUNG CHUNG ============
function str(v) {
  return v === null || v === undefined ? '' : String(v).trim();
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
}

function cell(row, idx) {
  return str((row || [])[idx]);
}

function loaiSuKien(ev) {
  // Tai lieu ghi "event_type" nhung simulator cua Merchize gui "event".
  return str(ev.event_type || ev.event).toUpperCase();
}

const BI_DANH_QUOC_GIA = {
  'usa': 'US', 'united states': 'US', 'united states of america': 'US', 'uk': 'GB', 'united kingdom': 'GB',
  'england': 'GB', 'scotland': 'GB', 'wales': 'GB', 'great britain': 'GB', 'turkey': 'TR', 'türkiye': 'TR',
  'russia': 'RU', 'south korea': 'KR', 'czech republic': 'CZ', 'czechia': 'CZ', 'netherlands': 'NL',
  'the netherlands': 'NL', 'germany': 'DE', 'france': 'FR', 'italy': 'IT', 'spain': 'ES', 'canada': 'CA',
  'australia': 'AU', 'ireland': 'IE', 'switzerland': 'CH', 'norway': 'NO', 'sweden': 'SE', 'denmark': 'DK'
};
let bangQuocGia = null;
function maQuocGia(ten) {
  const v = str(ten);
  // "UK" khong phai ma ISO (Merchize bao "Country is invalid"), ma dung la "GB".
  if (/^[A-Za-z]{2}$/.test(v)) return v.toUpperCase() === 'UK' ? 'GB' : v.toUpperCase();
  const key = v.toLowerCase();
  if (BI_DANH_QUOC_GIA[key]) return BI_DANH_QUOC_GIA[key];
  if (!bangQuocGia) {
    bangQuocGia = {};
    try {
      const dn = new Intl.DisplayNames(['en'], { type: 'region' });
      for (let a = 65; a <= 90; a++) {
        for (let b = 65; b <= 90; b++) {
          const code = String.fromCharCode(a) + String.fromCharCode(b);
          const name = dn.of(code);
          // Giu ma dau tien (vd GB), khong de ma cu nhu "UK" ghi de.
          if (name && name !== code && !bangQuocGia[name.toLowerCase()]) bangQuocGia[name.toLowerCase()] = code;
        }
      }
    } catch (e) { /* khong co Intl.DisplayNames - chi dung bang bi danh */ }
  }
  return bangQuocGia[key] || '';
}

// Nua dem hom nay theo gio Viet Nam, cung he quy chieu voi ngayTuO().
function homNayVN() {
  const d = new Date(Date.now() + 7 * 3600000);
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

function ngayTuO(v) {
  const m = str(v).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  return m ? new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])) : null;
}

// Ma don, tracking, hang van chuyen, ticket chi ghi o DONG DAU cua don (don nhieu dong); cac dong
// sau neu dang co gia tri (ghi tu ban cu) thi xoa di.
// Khong co ten hang van chuyen: doan theo dau ma tracking (92.../94.../42... = USPS, 20.../GM... = DHL).
function hangVanChuyen(tracking, carrier) {
  if (str(carrier)) return str(carrier);
  const t = str(tracking).split(',')[0].trim();
  if (/^(92|94|42)/.test(t)) return 'USPS';
  if (/^(20|GM)/i.test(t)) return 'DHL';
  return '';
}

// Chi nhan ma tracking that (bo chu ghi chu nhu "NGOAI US", "Priority"): 8+ ky tu chu/so, it nhat 6 chu so.
function laTracking(v) {
  const t = str(v).replace(/\s+/g, '');
  return /^[A-Za-z0-9-]{8,}$/.test(t) && (t.match(/\d/g) || []).length >= 6 ? t : '';
}

function datDongDau(boGhi, tab, rowNumber, row, laDongDau, col, value) {
  if (laDongDau) boGhi.dat(tab, rowNumber, col, value);
  else if (cell(row, col)) boGhi.dat(tab, rowNumber, col, '');
}

// Dem so request ra ngoai trong 1 lan chay de khong vuot gioi han cua Cloudflare.
function taoBoDem() {
  return { n: 0 };
}

async function goi(dem, url, opts) {
  dem.n++;
  return fetch(url, opts);
}

// ============ TELEGRAM ============
function noiDungTicket(ev, shop, etsy) {
  const r = ev.resource || {};
  const msg = r.last_message || {};
  const dong = [
    `💬 ${ev.test ? '[TEST] ' : ''}Ticket cập nhật: ${r.ticket_status || '?'}`,
    ...(shop ? [`Shop: ${shop}`] : []),
    `Đơn Etsy: ${etsy || '?'}`,
    `Mã Merchize: ${(r.orders || []).join(', ') || '?'}`
  ];
  if ((r.category || []).length) dong.push(`Vấn đề: ${r.category.join(', ')}`);
  if (r.prefer_solution) dong.push(`Hướng xử lý: ${r.prefer_solution}`);
  const noiDung = str(msg.body_text || msg.body);
  if (noiDung) dong.push(`Tin nhắn mới nhất: ${noiDung.slice(0, 1000)}`);
  return dong.join('\n');
}

function noiDungTelegram(ev, shop, etsy) {
  if (loaiSuKien(ev) === 'ORDER.ISSUE.UPDATED') return noiDungTicket(ev, shop, etsy);
  const r = ev.resource || {};
  const dong = [
    `⚠️ ${ev.test ? '[TEST] ' : ''}${loaiSuKien(ev)}`,
    ...(shop ? [`Shop: ${shop}`] : []),
    `Account: ${r.identifier || '?'}`,
    `Đơn Etsy: ${r.external_number || '?'}`,
    `Mã Merchize: ${r.code || r.order_code || '?'}`
  ];
  if (r.type_invalid) dong.push(`Lỗi: ${MO_TA_LOI_DIA_CHI[r.type_invalid] || r.type_invalid}`);
  if (r.message_invalid) dong.push(`Chi tiết: ${r.message_invalid}`);
  if (r.error) dong.push(`Lỗi: ${r.error}`);
  return dong.join('\n');
}

function canGuiTelegram(ev) {
  const t = loaiSuKien(ev);
  return SU_KIEN_TELEGRAM.has(t) || t.includes('INVALID') || t.includes('ERROR');
}

async function guiTelegram(env, dem, text) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return;
  await goi(dem, `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text })
  });
}

// Bao loi he thong (ghi Sheet that bai...) qua Telegram, toi da 1 lan moi gio.
async function baoLoiHeThong(env, dem, text) {
  if (await env.EVENTS.get('alert:recent')) return;
  await env.EVENTS.put('alert:recent', '1', { expirationTtl: 3600 });
  await guiTelegram(env, dem, '❗ merchize-webhook: ' + text.slice(0, 1500));
}

// ============ GOOGLE SHEETS (Service Account) ============
function b64url(input) {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : new Uint8Array(input);
  let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// Token Google song 1 gio, luu KV 55 phut de khong phai ky lai moi lan.
async function layGoogleToken(env, dem) {
  const cache = await env.EVENTS.get('gtoken');
  if (cache) return cache;
  if (!env.GOOGLE_SERVICE_ACCOUNT) throw new Error('Chưa khai báo GOOGLE_SERVICE_ACCOUNT.');
  const sa = JSON.parse(env.GOOGLE_SERVICE_ACCOUNT);
  const now = Math.floor(Date.now() / 1000);
  const dauVao = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' })) + '.' + b64url(JSON.stringify({
    iss: sa.client_email,
    scope: 'https://www.googleapis.com/auth/spreadsheets',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600
  }));
  const pem = sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const chuKy = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(dauVao));
  const res = await goi(dem, 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=' + dauVao + '.' + b64url(chuKy)
  });
  const data = await res.json();
  if (!data.access_token) throw new Error('Đăng nhập Google (Service Account) lỗi: ' + JSON.stringify(data).slice(0, 300));
  await env.EVENTS.put('gtoken', data.access_token, { expirationTtl: 3300 });
  return data.access_token;
}

async function sheetsFetch(env, dem, path, opts = {}, spreadsheetId = env.SPREADSHEET_ID) {
  const token = await layGoogleToken(env, dem);
  const res = await goi(dem, `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}${path}`, {
    ...opts,
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }
  });
  if (!res.ok) throw new Error(`Sheets API lỗi ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res.json();
}

function docCauHinhStores(env) {
  try { return JSON.parse(env.STORES || '{}') || {}; } catch (e) { throw new Error('Biến STORES không phải JSON hợp lệ.'); }
}

// Vi tri that cua moi muc trong STORES: file (spreadsheetId, mac dinh SPREADSHEET_ID) va ten tab
// trong file do (sheet, mac dinh chinh la ten muc). Nho vay 1 Worker phuc vu duoc nhieu file Sheet.
function viTriTab(env, stores) {
  const vt = {};
  Object.keys(stores).forEach((k) => {
    const st = stores[k] || {};
    vt[k] = { id: str(st.spreadsheetId) || env.SPREADSHEET_ID, sheet: str(st.sheet) || k };
  });
  return vt;
}

// Doc A:AG cua moi muc trong STORES -> { tenMuc: rows }. Gom theo file, moi file 1 request.
// File nao doc loi (chua share cho service account...) thi bao Telegram va coi nhu rong.
async function docCacTab(env, dem, viTri) {
  const kq = {};
  const theoFile = {};
  Object.keys(viTri).forEach((k) => { (theoFile[viTri[k].id] = theoFile[viTri[k].id] || []).push(k); });
  for (const id of Object.keys(theoFile)) {
    const keys = theoFile[id];
    const q = keys.map((k) => 'ranges=' + encodeURIComponent(`'${viTri[k].sheet}'!A1:AG`)).join('&');
    try {
      const data = await sheetsFetch(env, dem, `/values:batchGet?${q}&valueRenderOption=FORMATTED_VALUE`, {}, id);
      keys.forEach((k, i) => { kq[k] = ((data.valueRanges || [])[i] || {}).values || []; });
    } catch (e) {
      keys.forEach((k) => { kq[k] = []; });
      await baoLoiHeThong(env, dem, `Không đọc được file Sheet ${id} (${keys.join(', ')}): ${e.message}`).catch(() => {});
    }
  }
  return kq;
}

// Bo ghi: gom cac o can ghi (theo file), dong thoi sua ngay trong bo nho de cac buoc sau thay gia
// tri moi.
function taoBoGhi(duLieu, viTri) {
  const text = new Map();
  const so = new Map();
  return {
    text,
    so,
    dat(tab, rowNumber, col, value, laSo) {
      const vt = viTri[tab];
      const range = `'${vt.sheet}'!${TEN_COT[col]}${rowNumber}`;
      (laSo ? so : text).set(vt.id + '|' + range, { id: vt.id, range, value });
      const rows = duLieu[tab];
      if (!rows[rowNumber - 1]) rows[rowNumber - 1] = [];
      rows[rowNumber - 1][col] = String(value);
    },
    tieuDe(tab, col, value) {
      const rows = duLieu[tab];
      if (!cell(rows[0], col)) this.dat(tab, 1, col, value, false);
    },
    soLuong() { return text.size + so.size; }
  };
}

// Ghi 1 lo. O bi khoa (Protected range) thi bo o do ra roi ghi lai phan con lai, toi da 8 lan.
async function ghiLo(env, dem, valueInputOption, data, biKhoa, spreadsheetId) {
  let conLai = data;
  for (let lan = 0; lan < 8 && conLai.length; lan++) {
    try {
      await sheetsFetch(env, dem, '/values:batchUpdate', {
        method: 'POST', body: JSON.stringify({ valueInputOption, data: conLai })
      }, spreadsheetId);
      return;
    } catch (e) {
      const m = String(e.message).match(/Invalid data\[(\d+)\][^"]*protected/i);
      if (!m || !conLai[Number(m[1])]) throw e;
      biKhoa.push(conLai[Number(m[1])].range);
      conLai = conLai.filter((_, i) => i !== Number(m[1]));
    }
  }
}

async function ghiSheet(env, dem, boGhi) {
  // Gom theo file: { id: [{ range, values }] }.
  const theoFile = (m) => {
    const g = {};
    m.forEach(({ id, range, value }) => { (g[id] = g[id] || []).push({ range, values: [[value]] }); });
    return g;
  };
  const biKhoa = [];
  // RAW cho chu (tracking dai khong bi doi thanh so), USER_ENTERED cho cost (de la so).
  const text = theoFile(boGhi.text);
  const so = theoFile(boGhi.so);
  for (const id of Object.keys(text)) await ghiLo(env, dem, 'RAW', text[id], biKhoa, id);
  for (const id of Object.keys(so)) await ghiLo(env, dem, 'USER_ENTERED', so[id], biKhoa, id);
  if (biKhoa.length) {
    await baoLoiHeThong(env, dem, `Không ghi được ${biKhoa.length} ô vì đang bị khoá (Protected range): ` +
      biKhoa.slice(0, 10).join(', ') + '. Thêm email service account vào quyền sửa của vùng bảo vệ đó.').catch(() => {});
  }
}

// ============ AP DUNG 1 THONG BAO WEBHOOK VAO SHEET ============
// Tu 1 thong bao -> nhung gi can ghi. null = loai su kien khong xu ly.
function noiDungTuSuKien(ev) {
  const r = ev.resource || {};
  const loai = loaiSuKien(ev);
  const co = { maRx: str(r.code || r.order_code) };
  if (loai === 'ORDER.INVALID.ADDRESS') {
    const mt = MO_TA_LOI_DIA_CHI[r.type_invalid] || str(r.type_invalid);
    co.status = `Lỗi địa chỉ: ${mt}${r.message_invalid ? ' - ' + str(r.message_invalid) : ''}`;
  } else if (loai === 'ORDER.IMPORTER.ERROR') {
    co.status = `Lỗi import: ${str(r.error) || str(r.status)}`;
  } else if (loai === 'ORDER.CHANGED.TRACKING') {
    if (!str(r.tracking_number)) return co.maRx ? co : null;
    // Co tracking: chi dien AE/AF, khong doi trang thai (AC giu ten nha cung cap).
    co.tracking = str(r.tracking_number);
    co.carrier = str(r.tracking_company);
  } else if (loai.startsWith('ORDER.PAYMENT.FULFILLMENT_COST')) {
    // Ca "fulfillment cost" va "fulfillment cost paid": price = so tien Merchize tru.
    const gia = Number(r.price);
    if (!isNaN(gia) && str(r.price) !== '') co.cost = gia;
  } else if (loai === 'ORDER.REQUEST.DONE') {
    // Nguoi dung bao "xong" qua bot Telegram.
    co.status = 'Đã xử lý request';
  } else if (loai === 'ORDER.REQUIRE.ATTENTION') {
    // Tu tao trong lich chay (khong phai webhook): don Merchize can xu ly (Request update).
    co.status = `Cần xử lý: ${str(r.note) || 'xem trên Merchize'}`;
  } else if (loai === 'ORDER.ISSUE.UPDATED') {
    const msg = r.last_message || {};
    const noiDung = str(msg.body_text || msg.body).replace(/\s+/g, ' ').slice(0, 300);
    co.maRx = '';
    co.cacRx = (r.orders || []).map(str).filter(Boolean);
    co.ticket = `${str(r.ticket_status) || '?'}${(r.category || []).length ? ' [' + r.category.join(', ') + ']' : ''}` +
      (noiDung ? ': ' + noiDung : '');
  } else {
    return null;
  }
  return co;
}

// Tra ve 'xong' (da ghi / khong can ghi), 'chuaThay' (chua co don trong Sheet) hoac 'boQua'.
function apDungSuKien(ev, duLieu, boGhi) {
  const co = noiDungTuSuKien(ev);
  if (!co) return 'boQua';
  const r = ev.resource || {};
  const ma = str(r.external_number);
  const idf = str(r.identifier);
  // Khop DUNG ma don (hau to nhu "a" do nguoi dung tu cap nhat trong Sheet cho khop Merchize).
  const tim = [];
  Object.keys(duLieu).forEach((t) => {
    duLieu[t].forEach((row, i) => {
      if (i === 0) return;
      if (co.cacRx) {
        if (co.cacRx.includes(cell(row, COL.merchizeId))) tim.push({ t, rowNumber: i + 1, row });
        return;
      }
      const maDong = cell(row, COL.orderNumber);
      if (!ma || !maDong) return;
      if (idf && idf !== t && idf !== cell(row, COL.account) && !(bietDanhTab[t] || []).includes(idf)) return;
      if (maDong === ma) tim.push({ t, rowNumber: i + 1, row });
    });
  });
  // Ticket cua don chua co ma RX trong Sheet: da bao Telegram, khong cho nua.
  if (tim.length === 0) return co.cacRx ? 'boQua' : 'chuaThay';
  // Dong dang fulfill o ZooTop (AC = "ZooTop"): su kien tu Merchize (don da huy...) khong duoc ghi de.
  for (let i = tim.length - 1; i >= 0; i--) if (cell(tim[i].row, COL.status) === 'ZooTop') tim.splice(i, 1);
  if (tim.length === 0) return 'boQua';

  const dongDau = {};
  tim.forEach(({ t, rowNumber }) => {
    if (dongDau[t] === undefined || rowNumber < dongDau[t]) dongDau[t] = rowNumber;
  });
  tim.forEach(({ t, rowNumber, row }) => {
    const dau = rowNumber === dongDau[t];
    if (co.status) {
      boGhi.dat(t, rowNumber, COL.status, co.status);
    }
    if (co.maRx) datDongDau(boGhi, t, rowNumber, row, dau, COL.merchizeId, co.maRx);
    if (co.tracking) {
      datDongDau(boGhi, t, rowNumber, row, dau, COL.tracking, co.tracking);
      datDongDau(boGhi, t, rowNumber, row, dau, COL.carrier, hangVanChuyen(co.tracking, co.carrier));
      boGhi.tieuDe(t, COL.tracking, 'Tracking');
      boGhi.tieuDe(t, COL.carrier, 'Hãng vận chuyển');
    }
    if (co.ticket) {
      datDongDau(boGhi, t, rowNumber, row, dau, COL.ticket, co.ticket);
      boGhi.tieuDe(t, COL.ticket, 'Ticket');
    }
  });
  if (typeof co.cost === 'number') {
    Object.keys(dongDau).forEach((t) => {
      boGhi.dat(t, dongDau[t], COL.baseCost, Math.round(co.cost * 100) / 100, true);
    });
  }
  return 'xong';
}

// ============ NHAN WEBHOOK ============
// Ten shop (tab) cua su kien webhook, tim theo ma RX (ticket: resource.orders), ma don Etsy hoac ma Merchize trong cac tab.
function timShopTheoSuKien(ev, duLieu) {
  const r = ev.resource || {};
  const rx = new Set((r.orders || []).concat([r.code, r.order_code]).map(str).filter(Boolean));
  const ma = str(r.external_number);
  const tabs = [], etsy = [];
  Object.keys(duLieu).forEach((t) => {
    let thay = false;
    duLieu[t].forEach((row, i) => {
      if (i === 0) return;
      const m = cell(row, COL.orderNumber);
      if ((ma && m === ma) || (rx.size && cell(row, COL.merchizeId).split(/[\s,]+/).some((c) => rx.has(c)))) { thay = true; if (m && !etsy.includes(m)) etsy.push(m); }
    });
    if (thay) tabs.push(t);
  });
  return { shop: tabs.join(', '), etsy: etsy.join(', ') };
}

async function xuLyNgay(env, ev, shopTheoKey) {
  const dem = taoBoDem();
  try {
    let duLieu = null;
    const stores = docCauHinhStores(env);
    const viTri = viTriTab(env, stores);
    if (canGuiTelegram(ev)) {
      // Ten shop: theo secret key webhook rieng cua store; khong co thi do theo ma don / ma RX trong cac tab.
      let shop = shopTheoKey || '', etsy = '', boQuaTicket = false;
      try {
        duLieu = await docCacTab(env, dem, viTri);
        const kq = timShopTheoSuKien(ev, duLieu);
        shop = shop || kq.shop; etsy = kq.etsy;
        // Ticket cua don khong co trong sheet nao (don nhap tay / CSV, khong co tag api) thi khong bao.
        // Chi ap dung khi doc duoc sheet (co du lieu) va khong phai tin thu.
        const docDuoc = Object.keys(duLieu).some((t) => duLieu[t].length > 1);
        if (loaiSuKien(ev) === 'ORDER.ISSUE.UPDATED' && !ev.test && docDuoc && !kq.shop) boQuaTicket = true;
      } catch (e) { /* gui tin khong co ten shop */ }
      if (!boQuaTicket) await guiTelegram(env, dem, noiDungTelegram(ev, shop, etsy));
    }
    if (!noiDungTuSuKien(ev)) return;
    duLieu = duLieu || await docCacTab(env, dem, viTri);
    const boGhi = taoBoGhi(duLieu, viTri);
    const kq = apDungSuKien(ev, duLieu, boGhi);
    await ghiSheet(env, dem, boGhi);
    if (kq === 'chuaThay') await luuCho(env, ev);
  } catch (e) {
    await luuCho(env, ev);
    await baoLoiHeThong(env, dem, 'Ghi Google Sheet thất bại, sẽ thử lại theo lịch. ' + e.message).catch(() => {});
  }
}

async function luuCho(env, ev) {
  const id = str(ev.event_id) || crypto.randomUUID();
  await env.EVENTS.put('ev:' + id, JSON.stringify({ id, received: new Date().toISOString(), ...ev }),
    { expirationTtl: LUU_TOI_DA_GIAY });
}

async function nhanWebhook(request, env, ctx) {
  const key = request.headers.get('merchize-webhook-key') || '';
  const cacKey = str(env.SECRET_KEYS).split(',').map(str).filter(Boolean).concat(env.WEBHOOK_KEYS || []);
  if (!key || !cacKey.includes(key)) return json({ ok: false, error: 'invalid key' }, 401);
  let ev;
  try {
    ev = await request.json();
  } catch (e) {
    return json({ ok: false, error: 'invalid json' }, 400);
  }
  // Tra 200 ngay de Merchize khong gui lai, phan ghi Sheet chay nen.
  // Secret key rieng cua tung store -> ten shop (khoa duy nhat); key dung chung nhieu store thi de xuLyNgay tu do theo ma don.
  const theoShop = env.WEBHOOK_KEYS_THEO_SHOP || {};
  const khop = Object.keys(theoShop).filter((k) => str(theoShop[k]) === key);
  ctx.waitUntil(xuLyNgay(env, ev, khop.length === 1 ? khop[0] : ''));
  // Luu mau payload moi loai su kien (7 ngay) de /debug xem cau truc.
  ctx.waitUntil(env.EVENTS.put('mau:' + loaiSuKien(ev), JSON.stringify(ev).slice(0, 6000), { expirationTtl: 7 * 86400 }).catch(() => {}));
  return json({ ok: true });
}

// ============ LICH CHAY (CRON) ============
// Giai thich loi goi API Merchize bang tieng Viet de bao len Telegram: "<nguyen nhan> (<loi goc>)".
function moTaLoiMerchize(e) {
  const goc = str(e && e.message ? e.message : e).replace(/\s+/g, ' ').slice(0, 120);
  const ma = (goc.match(/^Merchize (\d{3})/) || [])[1];
  let nguyenNhan = '';
  if (ma === '401' || ma === '403') nguyenNhan = 'Token hết hạn hoặc không hợp lệ, cần lấy Access Token mới';
  else if (ma === '404') nguyenNhan = 'Không tìm thấy, kiểm tra lại Base URL của store';
  else if (ma === '400' || ma === '422') nguyenNhan = 'Merchize báo yêu cầu không hợp lệ';
  else if (ma === '429') nguyenNhan = 'Merchize giới hạn tần suất gọi API (quá nhiều request), lần sau sẽ thử lại';
  else if (/^5\d\d$/.test(ma || '')) nguyenNhan = 'Lỗi phía máy chủ Merchize, thường tự hết, thử lại sau';
  else if (/order not found/i.test(goc)) nguyenNhan = 'Merchize không tìm thấy 1 mã đơn trong lô (mã RX ở cột AD sai hoặc thuộc shop khác)';
  else if (/too many subrequests/i.test(goc)) nguyenNhan = 'Vượt giới hạn số request của Cloudflare trong 1 lần chạy';
  else if (/fetch failed|network|connection|timeout|timed out|dns/i.test(goc)) nguyenNhan = 'Không kết nối được tới Merchize (lỗi mạng)';
  else if (/json|unexpected token/i.test(goc)) nguyenNhan = 'Merchize trả dữ liệu không đọc được';
  return nguyenNhan ? `${nguyenNhan} (${goc})` : goc;
}

// Doc sheet fulfill ZooTop: chi cac cot can dung (C:D, AB:AC, AF) cho nhe va nhanh, ghep lai thanh dong theo chi so
// cot cua ZOO_COT.
async function docSheetZooTop(env, dem, cfg) {
  const q = ['B:B', 'C:D', 'AB:AC', 'AF:AF'].map((r) => 'ranges=' + encodeURIComponent(`'${cfg.sheet}'!${r}`)).join('&');
  const data = await sheetsFetch(env, dem, `/values:batchGet?${q}&valueRenderOption=FORMATTED_VALUE`, {}, cfg.spreadsheetId);
  const vr = data.valueRanges || [];
  const t = (vr[0] || {}).values || [];
  const a = (vr[1] || {}).values || [];
  const b = (vr[2] || {}).values || [];
  const c = (vr[3] || {}).values || [];
  const rows = [];
  for (let i = 0; i < Math.max(t.length, a.length, b.length, c.length); i++) {
    const w = t[i] || [];
    const x = a[i] || [];
    const y = b[i] || [];
    const z = c[i] || [];
    const r = [];
    r[1] = w[0]; r[2] = x[0]; r[3] = x[1]; r[27] = y[0]; r[28] = y[1]; r[31] = z[0];
    rows.push(r);
  }
  return rows;
}

// Don bi huy fulfillment tren Merchize (vd "Canceled fulfillment", da duoc thay bang don ma + chu cai):
// truong trang thai nao co chu cancel, hoac co ngay huy (canceled_at...). Don huy khong dung de khop ma / tracking / cost.
function donBiHuy(o) {
  return Object.keys(o || {}).some((k) => {
    const v = o[k];
    if (/(cancel+ed)_(at|date|time)/i.test(k)) return !!v;
    if (!/status/i.test(k) || /payment|tracking|shipment|artwork|attention|issue/i.test(k)) return false;
    return /cancel/i.test(typeof v === 'string' ? v : JSON.stringify(v || ''));
  });
}

// Ma RX trong o AD: 1 ma, hoac nhieu ma cach nhau ", " khi don Etsy bi tach thanh nhieu don Merchize
// (ma Merchize = ma Etsy + 1 chu cai: 4238855261a, 4238855261b...).
const laRxNhieu = (v) => /^[A-Z]{2}-\d+-\d+(, [A-Z]{2}-\d+-\d+)*$/.test(str(v));
const tachRx = (v) => str(v).split(',').map((x) => x.trim()).filter(Boolean);

// Tu ket qua API tracking -> { maRx, tracking[], carrier[], cost } (cost chua gom thue chau Au).
function tomTatApiTracking(goiHang) {
  const kq = { maRx: '', tracking: [], carrier: [], cost: 0, coGoi: goiHang.length > 0 };
  goiHang.forEach((g) => {
    if (!kq.maRx && g.name) kq.maRx = str(g.name).replace(/-F\d+$/i, '');
    if (str(g.tracking_number)) {
      kq.tracking.push(str(g.tracking_number));
      if (str(g.tracking_company) && !kq.carrier.includes(str(g.tracking_company))) kq.carrier.push(str(g.tracking_company));
    }
    kq.cost += Number(g.shipping_cost) || 0;
    (g.items || []).forEach((it) => {
      kq.cost += (Number(it.fulfillment_cost) || 0) * (Number(it.quantity) || 1) - (Number(it.ffm_discount_amount) || 0);
    });
  });
  return kq;
}

// Tra ve { tracking, cost }: co ghi tracking moi / cost moi hay khong (de bao cao).
// API tra theo ma don (external_number) nen tin ket qua; ma RX/tracking chi ghi o dong dau.
function apDungKetQuaApi(tab, dong, kq, boGhi, costCu, boQua) {
  const kqGhi = { tracking: false, cost: false };
  if (!kq.coGoi) return kqGhi;
  dong.forEach(({ rowNumber, row }, i) => {
    const dau = i === 0;
    if (kq.maRx && (!dau || cell(row, COL.merchizeId) !== kq.maRx)) {
      datDongDau(boGhi, tab, rowNumber, row, dau, COL.merchizeId, kq.maRx);
    }
    if (kq.tracking.length) {
      datDongDau(boGhi, tab, rowNumber, row, dau, COL.tracking, kq.tracking.join(', '));
      datDongDau(boGhi, tab, rowNumber, row, dau, COL.carrier, hangVanChuyen(kq.tracking[0], kq.carrier.join(', ')));
      boGhi.tieuDe(tab, COL.tracking, 'Tracking');
      boGhi.tieuDe(tab, COL.carrier, 'Hãng vận chuyển');
    }
  });
  kqGhi.tracking = kq.tracking.length > 0;
  kqGhi.cost = datCostApi(tab, dong, kq, boGhi, costCu, boQua);
  return kqGhi;
}

// So tien ca 2 kieu: "13.24" / "1,234.56" va "13,24" / "1.234,56" (dau phay thap phan, vd sheet ZooTop).
function docSoTien(v) {
  let t = str(v).replace(/[^0-9.,\-]/g, '');
  const phay = t.lastIndexOf(',');
  if (phay > t.lastIndexOf('.') && /,\d{1,2}$/.test(t)) t = t.replace(/\./g, '').replace(/,(?=\d{1,2}$)/, '.');
  t = t.replace(/,/g, '');
  return t === '' || isNaN(Number(t)) ? null : Math.round(Number(t) * 100) / 100;
}

// Cost Merchize tu API vao Y (dong dau). costCu = { ma don: cost API lan truoc } (KV "apicost:<tab>").
// O Y trong -> dien. O Y da co so -> chi ghi de khi cost API THAY DOI so voi lan truoc (Merchize cap nhat
// cost sau), de khong de len so thuc tru tu webhook hay so sua tay khi Merchize khong doi gi.
function datCostApi(tab, dong, kq, boGhi, costCu, boQua) {
  if (!kq.coGoi) return false;
  const r0 = dong[0].row;
  // Da co cost that (ffm_cost.total tu search/v3) -> khong dung cost tinh tu API tracking.
  if (boQua && boQua.has(cell(r0, COL.orderNumber))) return false;
  let cost = kq.cost;
  if (NUOC_THUE_CHAU_AU.has(maQuocGia(cell(r0, COL.country)))) cost += THUE_NHAP_KHAU_CHAU_AU;
  cost = Math.round(cost * 100) / 100;
  if (!(cost > 0)) return false;
  const ma = cell(r0, COL.orderNumber);
  const truoc = costCu ? costCu[ma] : undefined;
  if (costCu) costCu[ma] = cost;
  const y = cell(r0, COL.baseCost);
  const doi = truoc !== undefined && truoc !== cost && docSoTien(y) !== cost;
  if (y && !doi) return false;
  boGhi.dat(tab, dong[0].rowNumber, COL.baseCost, cost, true);
  return true;
}

// Don Merchize trong SO_NGAY_CAP_NHAT ngay DA co tracking va ma RX: tra lai theo lo de bat cost cap nhat sau.
function donKiemCost(rows) {
  const moc = new Date();
  moc.setDate(moc.getDate() - SO_NGAY_CAP_NHAT);
  const map = new Map();
  rows.forEach((row, i) => {
    const ma = cell(row, COL.orderNumber);
    if (i === 0 || !ma) return;
    if (!map.has(ma)) map.set(ma, []);
    map.get(ma).push({ rowNumber: i + 1, row });
  });
  return Array.from(map.entries()).filter(([, dong]) => {
    const r0 = dong[0].row;
    const st = cell(r0, COL.status);
    if (!dong.some(({ row }) => cell(row, COL.tracking))) return false;
    if (!laRxNhieu(cell(r0, COL.merchizeId))) return false;
    if (!st || /^[#@]/.test(st) || /^Lỗi/.test(st) || ['Teb', 'ZooTop'].includes(st)) return false; // "Teb": dong cu, khong co tren Merchize
    const ngay = ngayTuO(cell(r0, COL.dateFulfill));
    return ngay && ngay >= moc;
  });
}

// Don co AC "Loi..." (vd "Loi dia chi: ...", webhook Merchize ghi) hoac "Can xu ly: ..." (yeu cau Request update) nhung da nam tren Merchize
// (AD co ma RX) trong SO_NGAY_CAP_NHAT ngay: khi da xu ly xong (co tracking; don "Loi" con khi Merchize da chuyen sang san xuat / giao hang;
// don "Can xu ly" con khi yeu cau tren Merchize khong con mo) thi tu dien lai "Merchize".
function donLoiDaCoRx(rows) {
  const moc = new Date();
  moc.setDate(moc.getDate() - SO_NGAY_CAP_NHAT);
  const map = new Map();
  rows.forEach((row, i) => {
    const ma = cell(row, COL.orderNumber);
    if (i === 0 || !ma) return;
    if (!map.has(ma)) map.set(ma, []);
    map.get(ma).push({ rowNumber: i + 1, row });
  });
  return Array.from(map.entries()).filter(([, dong]) => {
    if (!dong.some(({ row }) => /^(Lỗi|Cần xử lý)/.test(cell(row, COL.status)))) return false;
    if (!laRxNhieu(cell(dong[0].row, COL.merchizeId))) return false;
    const ngay = ngayTuO(cell(dong[0].row, COL.dateFulfill));
    return ngay && ngay >= moc;
  });
}

// Gio Viet Nam (UTC+7) dang HH:MM.
function gioVN(ms) {
  const d = new Date(ms + 7 * 3600000);
  return String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0');
}

// Lan chay tiep theo tu bieu thuc cron dang "*/N * * * *" hoac "0 * * * *". Khong doan duoc thi ''.
function lanChayTiep(cron, luc) {
  // Lich theo gio: "M */N * * *" (vd "0 */2 * * *" = moi 2 tieng, gio UTC chia het cho N, phut M).
  const g = str(cron).match(/^(\d+) \*\/(\d+) \* \* \*$/);
  if (g) {
    const t = new Date(luc);
    t.setUTCSeconds(0, 0);
    t.setUTCMinutes(Number(g[1]));
    let ms = t.getTime();
    while (ms <= luc || new Date(ms).getUTCHours() % Number(g[2])) ms += 3600000;
    return gioVN(ms);
  }
  const m = str(cron).match(/^\*\/(\d+) \* \* \* \*$/);
  const phut = m ? Number(m[1]) : /^0 \* \* \* \*$/.test(str(cron)) ? 60 : 0;
  if (!phut) return '';
  const buoc = phut * 60000;
  return gioVN(Math.floor(luc / buoc) * buoc + buoc);
}

// GET API noi bo cua trang seller Merchize, tra ve data nguyen ban (object hoac mang).
async function merchizeGetRaw(dem, store, path) {
  const res = await goi(dem, store.baseUrl.replace(/\/+$/, '') + path, {
    headers: { Authorization: 'Bearer ' + store.token }
  });
  const data = await res.json().catch(() => null);
  if (!data || !data.success) throw new Error(`Merchize ${res.status}: ${(data && data.message) || 'lỗi'}`);
  return data.data;
}

// Bo tham so giong trang Orders cua Merchize, loc don "Request update" (can nguoi ban xu ly).
const QUERY_CAN_XU_LY = 'artwork_status=&external_number=&fulfillment_created_at_from=&fulfillment_created_at_to=' +
  '&fulfillment_status=&isOrderIssues=false&isPersonalized=&isRequireAttention=false&isTapShippedOrder=false' +
  '&limit=100&order_issue_type=issue_request_update&order_status=&page=1&paid_at_from=&paid_at_to=' +
  '&payment_status=&push_to_fulfillment_progress=&shipment_status=&shipped_at_from=&shipped_at_to=' +
  '&tracking_status=&validate_shipping_address=';
// 100 don moi nhat cua store (khong loc), de lay ma RX theo ma don Etsy.
const QUERY_DON_MOI = QUERY_CAN_XU_LY.replace('order_issue_type=issue_request_update', 'order_issue_type=');

// Tra tracking nhieu ma RX 1 request. Merchize bao "Order not found" cho CA lo neu co 1 ma khong ton tai o store nay,
// nen gap loi do thi chia doi lo de tim ma sai (ghi vao maLoi), cac ma dung van duoc tra binh thuong.
async function trackingNhieuMa(dem, store, codes, maLoi) {
  try {
    return await merchizeFetch(dem, store, 'POST', '/order/external/orders/list-orders-tracking', {
      orders: codes.map((code) => ({ code, external_number: '', identifier: '' }))
    });
  } catch (e) {
    if (!/not found/i.test(e.message)) throw e;
    if (codes.length === 1) { maLoi.push(codes[0]); return []; }
    if (dem.n >= GIOI_HAN_REQUEST - 4) throw e;
    const h = Math.ceil(codes.length / 2);
    const a = await trackingNhieuMa(dem, store, codes.slice(0, h), maLoi);
    const b = await trackingNhieuMa(dem, store, codes.slice(h), maLoi);
    return a.concat(b);
  }
}

async function merchizeFetch(dem, store, method, path, body) {
  const res = await goi(dem, store.baseUrl.replace(/\/+$/, '') + path, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + store.token },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => null);
  if (!data || !data.success) throw new Error(`Merchize ${res.status}: ${(data && data.message) || 'lỗi'}`);
  return Array.isArray(data.data) ? data.data : [];
}

// Don can tra: Date Fulfill (dong dau) trong SO_NGAY_CAP_NHAT ngay, chua dong nao co tracking,
// khong phai "Loi import". Gom du cac dong cua don truoc roi moi loc (tracking chi o dong dau).
function donCanTra(rows) {
  const moc = new Date();
  moc.setDate(moc.getDate() - SO_NGAY_CAP_NHAT);
  const map = new Map();
  rows.forEach((row, i) => {
    const ma = cell(row, COL.orderNumber);
    if (i === 0 || !ma) return;
    if (!map.has(ma)) map.set(ma, []);
    map.get(ma).push({ rowNumber: i + 1, row });
  });
  return Array.from(map.entries()).filter(([, dong]) => {
    if (dong.some(({ row }) => cell(row, COL.tracking))) return false;
    // Don chua gui (AC trong), don loi (chua gui duoc / loi import) va dong cu AC = "Teb" khong co tren Merchize.
    // AC "#ZooTop" / "#Merchize": don chi dinh nha cung cap nhung chua gui.
    if (!cell(dong[0].row, COL.status) || cell(dong[0].row, COL.status).match(/^[#@]/)) return false;
    if (dong.some(({ row }) => /^Lỗi/.test(cell(row, COL.status)) || ['Teb', 'ZooTop'].includes(cell(row, COL.status)))) return false;
    const ngay = ngayTuO(cell(dong[0].row, COL.dateFulfill));
    return ngay && ngay >= moc;
  });
}

// tuyChon.gioiHanMs: lenh /update chay trong ctx.waitUntil (Cloudflare chi cho ~30 giay sau khi tra loi), nen qua
// han thi dung tra them, ghi Sheet va gui Telegram luon (tranh bi cat ngang, im lang).
// Trang thai don Merchize (tu search/v3): tien trinh + tracking, de /fullupdate liet ke don cho tracking.
function moTaTrangThaiMerchize(o) {
  const tt = str(o.order_progress_status) || str(o.fulfillment_status) || '?';
  return `${tt}${str(o.tracking_status) ? ', tracking ' + str(o.tracking_status) : ''}`;
}

// Phan loai don cua tab theo Date Fulfill (10 ngay gan nhat) de bao len Telegram vi sao nhieu don khong duoc tra tracking.
function phanLoaiDonTab(rows) {
  const moc = new Date();
  moc.setDate(moc.getDate() - SO_NGAY_CAP_NHAT);
  const map = new Map();
  rows.forEach((row, i) => {
    const ma = cell(row, COL.orderNumber);
    if (i === 0 || !ma) return;
    if (!map.has(ma)) map.set(ma, []);
    map.get(ma).push(row);
  });
  const k = { tong: map.size, cu: 0, daCu: 0, maThieuNgay: [], thieuNgay: 0, trong10ngay: 0, coTracking: 0, loi: 0, zoo: 0, acTrong: 0, choTra: 0 };
  map.forEach((dong) => {
    const r0 = dong[0];
    const st = cell(r0, COL.status);
    const ngay = ngayTuO(cell(r0, COL.dateFulfill));
    if (!ngay) {
      if (/^cũ$/i.test(st)) k.daCu++; // don danh dau "Cu" (khong gui nua)
      else if (st) { k.thieuNgay++; if (k.maThieuNgay.length < 5) k.maThieuNgay.push(cell(r0, COL.orderNumber)); }
      return;
    }
    if (ngay < moc) { k.cu++; return; }
    k.trong10ngay++;
    if (dong.some((r) => cell(r, COL.tracking))) { k.coTracking++; return; }
    if (!st || /^[#@]/.test(st)) { k.acTrong++; return; }
    if (dong.some((r) => /^Lỗi/.test(cell(r, COL.status)))) { k.loi++; return; }
    if (dong.some((r) => ['Teb', 'ZooTop'].includes(cell(r, COL.status)))) { k.zoo++; return; }
    k.choTra++;
  });
  return k;
}

async function chayLich(env, event, tuyChon = {}) {
  const batDauMs = Date.now();
  let dungSom = false;
  const kiemHetGio = () => {
    if (tuyChon.gioiHanMs && Date.now() - batDauMs > tuyChon.gioiHanMs) { dungSom = true; return true; }
    return false;
  };
  const thoiGian = {}; // thoi gian tung buoc (giay), in ra tin /update de biet buoc nao cham
  const batDauBuoc = () => Date.now();
  const ketBuoc = (ten, t0) => { thoiGian[ten] = Math.round((Date.now() - t0) / 100) / 10; };
  const dem = taoBoDem();
  const thongKe = { tracking: [], cost: [], cho: 0, daTra: 0, zoo: [], zooCost: [], canXuLy: [], khoiPhuc: [] };
  // Moi muc thong ke: { tab, ma } (canXuLy them note) de tin Telegram ghi ro don nao cua tab nao.
  const daTraMa = new Set();
  const ghiNhan = (tab, ma, kq) => {
    thongKe.daTra++;
    daTraMa.add(tab + '|' + ma);
    if (kq.tracking) thongKe.tracking.push({ tab, ma });
    if (kq.cost) thongKe.cost.push({ tab, ma });
  };
  const stores = docCauHinhStores(env);
  const tabs = Object.keys(stores);
  // Tinh trang goi API Merchize cua tung shop (tab) lan chay nay, de bao len Telegram: { ok, loi }.
  const trangThaiShop = {};
  const mucShop = (tab) => (trangThaiShop[tab] = trangThaiShop[tab] || { ok: false, loi: '' });
  const shopOk = (tab) => { mucShop(tab).ok = true; };
  const shopLoi = (tab, e) => { const m = mucShop(tab); if (!m.loi) m.loi = moTaLoiMerchize(e); };
  tabs.forEach((tab) => { const st = stores[tab]; if (!st || !st.baseUrl || !st.token) shopLoi(tab, 'chưa có Base URL hoặc token'); });
  const viTri = viTriTab(env, stores);
  let tBuoc = batDauBuoc();
  const duLieu = await docCacTab(env, dem, viTri);
  ketBuoc('đọc Sheet', tBuoc);
  const boGhi = taoBoGhi(duLieu, viTri);

  // 1. Chay lai cac thong bao con cho.
  tBuoc = batDauBuoc();
  const list = await env.EVENTS.list({ prefix: 'ev:' });
  const daXong = [];
  const giaTriEv = await Promise.all(list.keys.map((k) => env.EVENTS.get(k.name)));
  for (let ik = 0; ik < list.keys.length; ik++) {
    const k = list.keys[ik];
    const v = giaTriEv[ik];
    if (!v) continue;
    let ev;
    try { ev = JSON.parse(v); } catch (e) { daXong.push(k.name); continue; }
    const kqSk = apDungSuKien(ev, duLieu, boGhi);
    if (kqSk !== 'chuaThay') daXong.push(k.name);
    if (kqSk === 'xong') thongKe.cho++;
  }
  ketBuoc('thông báo chờ', tBuoc);

  // 3. Don di ZooTop (AC = "ZooTop"): sheet fulfill ZooTop cua tab (D order_id, AB tracking_number hoac
  //     C Tracking Number, AC tracking_carrier, AF Total Cost; A DATE, B trang thai). Moi san pham 1 dong -> cost = tong AD cac
  //     dong cua don. Ghi tracking/DVVC (AE/AF) va Base Cost (Y) o dong dau cua don.
  const soTien = docSoTien;
  const zooInfo = {};
  let cauHinhZoo = {};
  try { cauHinhZoo = JSON.parse(env.ZOOTOP || '{}') || {}; } catch (e) { zooInfo.loi = 'biến ZOOTOP không phải JSON hợp lệ'; }
  tBuoc = batDauBuoc();
  // Doc sheet ZooTop cua cac tab cung luc (nhanh hon doc tuan tu), roi xu ly lan luot.
  const viecZoo = [];
  for (const tab of Object.keys(cauHinhZoo)) {
    const cfg = cauHinhZoo[tab];
    const rows = duLieu[tab];
    if (!rows || !cfg || !cfg.spreadsheetId || !cfg.sheet) { zooInfo[tab] = 'tab không có trong STORES hoặc thiếu sheet'; continue; }
    const moc = new Date();
    moc.setDate(moc.getDate() - SO_NGAY_CAP_NHAT);
    // Khong xet cot AC: don nao (trong 10 ngay) co ma trong sheet ZooTop thi lay tracking / cost tu do.
    const canZoo = new Map();
    rows.forEach((row, i) => {
      const ma = cell(row, COL.orderNumber);
      if (i === 0 || !ma) return;
      if (!canZoo.has(ma)) canZoo.set(ma, []);
      canZoo.get(ma).push({ rowNumber: i + 1, row });
    });
    canZoo.forEach((dong, ma) => {
      const ngay = ngayTuO(cell(dong[0].row, COL.dateFulfill));
      if (!ngay || ngay < moc) canZoo.delete(ma);
      // Don dang fulfill o Merchize (AC = "Merchize"): khong lay tracking / cost tu ZooTop (don ZooTop da huy cung co cost,
      // neu lay se ghi de qua lai voi cost Merchize).
      else if (dong.some(({ row }) => cell(row, COL.status) === 'Merchize')) canZoo.delete(ma);
    });
    if (!canZoo.size) { zooInfo[tab] = `không có đơn nào trong ${SO_NGAY_CAP_NHAT} ngày gần nhất`; continue; }
    viecZoo.push({ tab, canZoo, p: docSheetZooTop(env, dem, cfg).then((v) => ({ v }), (e) => ({ e })) });
  }
  for (const { tab, canZoo, p } of viecZoo) {
    if (kiemHetGio()) break;
    try {
      const kqDoc = await p;
      if (kqDoc.e) throw kqDoc.e;
      const data = { values: kqDoc.v };
      const theoMa = {};
      (data.values || []).forEach((r) => {
        const ma = cell(r, ZOO_COT.orderId);
        if (!ma) return;
        if (/cancel|huỷ|hủy/i.test(cell(r, ZOO_COT.trangThai))) return; // dong ZooTop da huy: bo qua
        const t = theoMa[ma] || (theoMa[ma] = { tracking: '', dvvc: '', total: 0, coCost: false });
        const tk = laTracking(cell(r, ZOO_COT.trackingNumber)) || laTracking(cell(r, ZOO_COT.trackingA));
        if (tk && !t.tracking) { t.tracking = tk; t.dvvc = cell(r, ZOO_COT.carrier); }
        const c = soTien(r[ZOO_COT.totalCost]);
        if (c !== null) { t.total = Math.round((t.total + c) * 100) / 100; t.coCost = true; }
      });
      zooInfo[tab] = { soDongSheetZooTop: (data.values || []).length, khopMaDon: Array.from(canZoo.keys()).filter((m) => theoMa[m]).length };
      canZoo.forEach((dong, ma) => {
        const tk = theoMa[ma];
        if (!tk) return;
        const { rowNumber, row } = dong[0];
        if (tk.tracking && !dong.some(({ row: r }) => cell(r, COL.tracking))) {
          boGhi.dat(tab, rowNumber, COL.tracking, tk.tracking);
          boGhi.dat(tab, rowNumber, COL.carrier, hangVanChuyen(tk.tracking, tk.dvvc));
          boGhi.tieuDe(tab, COL.tracking, 'Tracking');
          boGhi.tieuDe(tab, COL.carrier, 'Hãng vận chuyển');
          // Da co tracking: buoc tra Merchize phia sau khong tra lai don nay.
          row[COL.tracking] = tk.tracking;
          thongKe.zoo.push({ tab, ma });
        }
        if (tk.coCost && tk.total > 0 && soTien(cell(row, COL.baseCost)) !== tk.total) {
          boGhi.dat(tab, rowNumber, COL.baseCost, tk.total, true);
          thongKe.zooCost.push({ tab, ma });
        }
      });
    } catch (e) {
      zooInfo[tab] = 'lỗi đọc sheet ZooTop: ' + e.message.slice(0, 200);
      await baoLoiHeThong(env, dem, `Không đọc được sheet ZooTop của tab "${tab}": ${e.message}`).catch(() => {});
    }
  }

  ketBuoc('ZooTop', tBuoc);

  // 4. Don Merchize can xu ly (Request update): statistic-issues (1 request/store) -> neu co thi
  //    search/v3 lay danh sach -> yeu cau MOI thi lay note (require-attention), ghi AC + Telegram.
  //    Moi yeu cau chi bao 1 lan (KV "att:<id>", giu 30 ngay).
  tBuoc = batDauBuoc();
  // Goi statistic-issues cua tat ca store cung luc (nhanh hon goi tuan tu tung store).
  const duDoanThongKe = {};
  tabs.forEach((tab) => {
    const st = stores[tab];
    if (st && st.baseUrl && st.token) {
      duDoanThongKe[tab] = merchizeGetRaw(dem, st, '/order/orders/statistic-issues?' + QUERY_CAN_XU_LY).then((v) => ({ v }), (e) => ({ e }));
    }
  });
  for (const tab of tabs) {
    const store = stores[tab];
    if (!store || !store.baseUrl || !store.token) continue;
    if (kiemHetGio()) break;
    try {
      const tk = await duDoanThongKe[tab];
      if (tk.e) throw tk.e;
      const thongKeLoi = tk.v;
      shopOk(tab);
      const muc = (Array.isArray(thongKeLoi) ? thongKeLoi : []).find((x) => x.key === 'issue_request_update');
      if (!muc || !Number(muc.total)) continue;
      const kq = await merchizeGetRaw(dem, store, '/order/orders/search/v3?' + QUERY_CAN_XU_LY);
      for (const o of (kq && kq.orders) || []) {
        if (o.order_request_attention_status && o.order_request_attention_status !== 'open') continue;
        // Chi xet don co tag "api" (bo qua don CSV, tag csv_merchize...).
        if (!((o.tags || []).some((t) => str(t && (t.title || t)).trim().toLowerCase() === 'api'))) continue;
        // Chi xet don tao trong SO_NGAY_CAP_NHAT ngay gan nhat.
        const taoLuc = Date.parse(o.created || o.paid_at || '');
        if (!isNaN(taoLuc) && taoLuc < Date.now() - SO_NGAY_CAP_NHAT * 86400000) continue;
        const maEtsy = str(o.external_order_number || (o.external_order_id || {}).id);
        const khoa = 'att:' + ((o.order_request_attentions || []).join(',') || o._id);
        // Nguoi dung da bao "xong" qua bot Telegram cho dung yeu cau nay -> khong nhac nua.
        if (await env.EVENTS.get('done:' + khoa)) {
          if (maEtsy && (await env.EVENTS.get('donema:' + maEtsy))) await env.EVENTS.delete('donema:' + maEtsy);
          continue;
        }
        // Bao "xong" truoc khi lich kip luu attma (vd ngay sau khi deploy): tat yeu cau dang mo nay.
        if (maEtsy && (await env.EVENTS.get('donema:' + maEtsy))) {
          await env.EVENTS.put('done:' + khoa, '1', { expirationTtl: LUU_TOI_DA_GIAY });
          await env.EVENTS.delete('donema:' + maEtsy);
          apDungSuKien({ event_type: 'ORDER.REQUEST.DONE', resource: { external_number: maEtsy } }, duLieu, boGhi);
          continue;
        }
        // Ma don -> yeu cau dang mo, de lenh "xong <ma don>" tren Telegram biet tat yeu cau nao.
        const lienKet = JSON.stringify({ khoa, tab });
        if (maEtsy && (await env.EVENTS.get('attma:' + maEtsy)) !== lienKet) {
          await env.EVENTS.put('attma:' + maEtsy, lienKet, { expirationTtl: LUU_TOI_DA_GIAY });
        }
        // KV luu lai note de cac lan sau van hien noi dung ma khong goi lai API.
        const daBao = await env.EVENTS.get(khoa);
        if (daBao) {
          let noteCu = '';
          try { noteCu = JSON.parse(daBao).note || ''; } catch (e) { /* ban luu cu chi co "1" */ }
          thongKe.canXuLy.push({ tab, ma: maEtsy || str(o.code), note: noteCu });
          continue;
        }
        if (dem.n >= GIOI_HAN_REQUEST - 6 - tabs.length) break;
        const dsYeuCau = await merchizeGetRaw(dem, store, `/order/orders/${o._id}/require-attention?status=open&limit=50`);
        const note = (Array.isArray(dsYeuCau) ? dsYeuCau : []).map((x) => str(x.note)).filter(Boolean).join(' | ');
        thongKe.canXuLy.push({ tab, ma: maEtsy || str(o.code), note });
        apDungSuKien({
          event_type: 'ORDER.REQUIRE.ATTENTION',
          resource: { external_number: maEtsy, code: str(o.code), note }
        }, duLieu, boGhi);
        await guiTelegram(env, dem, [
          '🛑 Đơn cần xử lý trên Merchize',
          `Shop: ${tab}`,
          `Đơn Etsy: ${maEtsy || '?'}`,
          `Mã Merchize: ${str(o.code) || '?'}`,
          `Nội dung: ${note || 'xem trên Merchize'}`,
          'Xử lý xong thì trả lời (reply) tin này: xong'
        ].join('\n'));
        await env.EVENTS.put(khoa, JSON.stringify({ note }), { expirationTtl: LUU_TOI_DA_GIAY });
      }
    } catch (e) { shopLoi(tab, e); /* loi tam thoi, lan sau kiem tra lai */ }
  }

  ketBuoc('Request update', tBuoc);
  tBuoc = batDauBuoc();
  // 2. Tra API tracking. Don da co ma RX: gop 50 don/1 request. Don chua co ma RX: tra tung don,
  //    trong gioi han request con lai, xoay vong theo gio de lan luot tra het.
  const donLe = [];
  let tongCanTra = 0;
  const tatCaCanTra = [];
  // Cost API lan truoc theo tab (KV "apicost:<tab>"), va cac ma don can giu lai trong do.
  const costApi = {};
  const giuCost = {};
  const trangThaiMerchize = {}; // tab -> ma don Merchize (ke ca ma + chu cai) -> trang thai (cho /fullupdate)
  for (const tab of tabs) {
    const store = stores[tab];
    if (!store || !store.baseUrl || !store.token) continue;
    if (kiemHetGio()) break;
    const ds = donCanTra(duLieu[tab] || []);
    tongCanTra += ds.length;
    try { costApi[tab] = JSON.parse((await env.EVENTS.get('apicost:' + tab)) || '{}') || {}; } catch (e) { costApi[tab] = {}; }
    const dsCost = donKiemCost(duLieu[tab] || []);
    // Don co AC "Loi..." nhung da co ma RX: da co tracking thi coi nhu xu ly xong, tu dien lai "Merchize".
    const khoiPhucDong = (ma, dong) => {
      dong.forEach(({ rowNumber, row }) => {
        if (/^(Lỗi|Cần xử lý)/.test(cell(row, COL.status))) { boGhi.dat(tab, rowNumber, COL.status, 'Merchize'); row[COL.status] = 'Merchize'; }
      });
      thongKe.khoiPhuc.push({ tab, ma });
    };
    const dsLoiCho = [];
    donLoiDaCoRx(duLieu[tab] || []).forEach(([ma, dong]) => {
      if (dong.some(({ row }) => cell(row, COL.tracking))) khoiPhucDong(ma, dong); else dsLoiCho.push([ma, dong]);
    });
    giuCost[tab] = new Set(ds.concat(dsCost).map(([ma]) => ma));
    tatCaCanTra.push(...ds.map(([ma, dong]) => ({ tab, ma, r0: dong[0].row })));
    const laRx = (v) => /^[A-Z]{2}-\d+-\d+$/.test(v);
    // 1 request search/v3 lay 100 don moi nhat cua store (khi tab co don Merchize trong 10 ngay):
    // - ma RX theo ma don Etsy -> ghi AD cho don chua co, de tra tracking theo lo 50 don;
    // - ffm_cost.total = tong Merchize tru that (gom ca phu phi nhu usps_peak_surcharge) -> Base Cost.
    const coFfm = new Set();
    const donTach = new Set(); // don Etsy tach thanh nhieu don Merchize (ma + chu cai): luon tra lai tracking de bat don con moi
    if ((ds.length || dsCost.length || dsLoiCho.length) && dem.n < GIOI_HAN_REQUEST - 10) {
      try {
        const kq = await merchizeGetRaw(dem, store, '/order/orders/search/v3?' + QUERY_DON_MOI);
        shopOk(tab);
        // Don loi chua co tracking nhung Merchize da chuyen sang san xuat / giao hang: loi da xu ly xong.
        if (dsLoiCho.length) {
          const tienTrinh = {};
          const yeuCau = {}; // ma RX -> trang thai yeu cau Request update ("open" = dang mo)
          ((kq && kq.orders) || []).forEach((o) => {
            if (donBiHuy(o)) return;
            tienTrinh[str(o.code)] = str(o.order_progress_status);
            yeuCau[str(o.code)] = str(o.order_request_attention_status);
          });
          dsLoiCho.forEach(([ma, dong]) => {
            const codes = tachRx(cell(dong[0].row, COL.merchizeId));
            const canXuLy = dong.some(({ row }) => /^Cần xử lý/.test(cell(row, COL.status)));
            const xong = canXuLy
              ? codes.some((c) => yeuCau[c] && yeuCau[c] !== 'open')
              : codes.some((c) => /production|shipp|deliver|complet/i.test(tienTrinh[c] || ''));
            if (xong) khoiPhucDong(ma, dong);
          });
        }
        const rxTheoMa = {};
        const ffmTheoMa = {};
        // Don Etsy bi tach thanh nhieu don Merchize: ma Etsy + 1 chu cai (4238855261a, ...b). Chi dung khi KHONG co
        // don Merchize trung khop tung ky tu voi ma tren Sheet, va bo qua ma da la 1 don rieng tren Sheet.
        trangThaiMerchize[tab] = {};
        const bienThe = {};
        const huyRx = new Set(); // ma RX cua cac don da huy (AD con giu ma nay thi coi la cu)
        const maTrenSheet = new Set((duLieu[tab] || []).map((row) => cell(row, COL.orderNumber)).filter(Boolean));
        ((kq && kq.orders) || []).forEach((o) => {
          const ma = str(o.external_order_number || (o.external_order_id || {}).id);
          if (donBiHuy(o)) { huyRx.add(str(o.code)); return; } // don huy: bo qua (co don ma + chu cai thay the)
          if (ma && laRx(str(o.code))) rxTheoMa[ma] = str(o.code);
          if (ma) trangThaiMerchize[tab][ma] = moTaTrangThaiMerchize(o);
          const tong = docSoTien((o.ffm_cost || {}).total);
          if (ma && o.has_fulfillment_cost !== false && tong !== null && tong > 0) ffmTheoMa[ma] = tong;
          if (ma && ma.length > 1 && /[a-z]$/i.test(ma) && laRx(str(o.code))) {
            (bienThe[ma.slice(0, -1)] = bienThe[ma.slice(0, -1)] || []).push({ ma, code: str(o.code), tong: o.has_fulfillment_cost !== false && tong !== null && tong > 0 ? tong : 0 });
          }
        });
        const bienTheCuaDon = (ma) => (rxTheoMa[ma] ? [] : (bienThe[ma] || []).filter((v) => !maTrenSheet.has(v.ma)).sort((a, b) => (a.ma < b.ma ? -1 : 1)));
        // Cost cua don tach = tong cost cac don con (khi chua co don Merchize khop chinh xac).
        ds.concat(dsCost).forEach(([ma]) => {
          if (ffmTheoMa[ma] !== undefined) return;
          const tong = Math.round(bienTheCuaDon(ma).reduce((t, v) => t + v.tong, 0) * 100) / 100;
          if (tong > 0) ffmTheoMa[ma] = tong;
        });
        // Cost that: ghi Y khi khac (don trong 10 ngay, ca don da co tracking).
        ds.concat(dsCost).forEach(([ma, dong]) => {
          if (ffmTheoMa[ma] === undefined) return;
          coFfm.add(ma);
          const r0 = dong[0].row;
          if (docSoTien(cell(r0, COL.baseCost)) === ffmTheoMa[ma]) return;
          boGhi.dat(tab, dong[0].rowNumber, COL.baseCost, ffmTheoMa[ma], true);
          r0[COL.baseCost] = String(ffmTheoMa[ma]);
          thongKe.cost.push({ tab, ma });
        });
        // Cot AD = ma RX cua don Merchize ung voi don tren Sheet (tracking duoc tra theo cot AD):
        // 1. don Merchize trung chinh xac ma (khong bi huy) -> ma RX do (chi dien khi AD trong hoac con giu ma don da huy);
        // 2. khong co (hoac don da huy) -> cac don ma + chu cai (4238855261a, b...): "RX-1, RX-2", cap nhat khi co don con moi.
        ds.concat(dsCost).forEach(([ma, dong]) => {
          const r0 = dong[0].row;
          const ad = cell(r0, COL.merchizeId);
          let chuoi = '';
          if (rxTheoMa[ma]) {
            if (ad && !huyRx.has(ad)) return;
            chuoi = rxTheoMa[ma];
          } else {
            const vs = bienTheCuaDon(ma);
            if (!vs.length) return; // khong co don thay the (hoac chi co don huy): giu nguyen
            donTach.add(ma);
            chuoi = vs.map((v) => v.code).join(', ');
          }
          if (ad === chuoi || (ad && !laRxNhieu(ad))) return;
          boGhi.dat(tab, dong[0].rowNumber, COL.merchizeId, chuoi);
          r0[COL.merchizeId] = chuoi;
        });
      } catch (e) { shopLoi(tab, e); /* loi tam thoi, tra tung don nhu cu */ }
    }
    const coRx = ds.filter(([, dong]) => laRxNhieu(cell(dong[0].row, COL.merchizeId)));
    const chuaRx = ds.filter((d) => !coRx.includes(d));
    // Tra theo lo 50 don/request: don chua co tracking (co ma RX) va don da co tracking can kiem tra lai
    // cost (chua co ffm_cost.total) di chung 1 lo de tiet kiem request.
    const dsCostCon = dsCost.filter(([ma]) => !coFfm.has(ma) || donTach.has(ma));
    const lo = coRx.map((x) => ({ x, chiCost: false })).concat(dsCostCon.map((x) => ({ x, chiCost: true })));
    // Moi request toi da 50 ma RX (don tach co nhieu ma RX).
    const maCuaDon = (dong) => tachRx(cell(dong[0].row, COL.merchizeId));
    for (let i = 0; i < lo.length && dem.n < GIOI_HAN_REQUEST - 4;) {
      const phan = [];
      let soMa = 0;
      while (i < lo.length) {
        const n = maCuaDon(lo[i].x[1]).length || 1;
        if (phan.length && soMa + n > 50) break;
        phan.push(lo[i]);
        soMa += n;
        i++;
      }
      try {
        const maLoi = [];
        const goiHang = await trackingNhieuMa(dem, store, phan.flatMap(({ x: [, dong] }) => maCuaDon(dong)), maLoi);
        shopOk(tab);
        if (maLoi.length) {
          const donSai = phan.filter(({ x: [, dong] }) => maCuaDon(dong).some((c) => maLoi.includes(c))).map(({ x: [ma] }) => ma);
          shopLoi(tab, new Error(`Merchize không tìm thấy mã ${maLoi.join(', ')} (đơn Etsy ${donSai.join(', ')}): sai mã ở cột AD hoặc mã thuộc shop khác, cần sửa/xóa mã đó`));
        }
        phan.forEach(({ x: [ma, dong], chiCost }) => {
          const codes = maCuaDon(dong);
          const kq = tomTatApiTracking(codes.flatMap((c) => goiHang.filter((g) => str(g.name).replace(/-F\d+$/i, '') === c)));
          if (codes.length > 1) kq.maRx = codes.join(', ');
          // Don tach: don con co the co tracking dan dan -> cap nhat khi danh sach tracking thay doi.
          const doiTracking = codes.length > 1 && kq.tracking.length && kq.tracking.join(', ') !== cell(dong[0].row, COL.tracking);
          if (!chiCost || doiTracking) ghiNhan(tab, ma, apDungKetQuaApi(tab, dong, kq, boGhi, costApi[tab], coFfm));
          else if (datCostApi(tab, dong, kq, boGhi, costApi[tab])) thongKe.cost.push({ tab, ma });
        });
      } catch (e) { shopLoi(tab, e); /* loi tam thoi, lan sau tra lai */ }
    }
    // Don fulfill hom nay (gio VN) chua the co tracking -> khong ton request tra tung don.
    chuaRx.forEach(([ma, dong]) => {
      const ngay = ngayTuO(cell(dong[0].row, COL.dateFulfill));
      if (ngay && ngay >= homNayVN()) return;
      donLe.push({ tab, store, ma, dong, ngay: ngay ? ngay.getTime() : 0, coFfm });
    });
  }
  // Chua lai request cho: ghi Sheet (2), Telegram (1).
  // Don cu hon truoc (de co tracking hon), roi xoay vong tiep noi lan truoc.
  donLe.sort((a, b) => a.ngay - b.ngay);
  const conLai = Math.max(0, GIOI_HAN_REQUEST - 4 - dem.n);
  if (donLe.length && conLai) {
    // Moi lan chay tiep noi vi tri lan truoc (luu KV), dat lich 30 phut hay 1 gio deu tra lan luot het.
    const viTriXoay = Number(await env.EVENTS.get('cron:vitri')) || 0;
    const batDau = viTriXoay % donLe.length;
    const lanNay = [];
    for (let i = 0; i < Math.min(conLai, donLe.length); i++) lanNay.push(donLe[(batDau + i) % donLe.length]);
    // Han muc request dat truoc (an toan khi chay song song): het han muc thi dung, khong vuot 50.
    let hanMuc = conLai;
    const layHanMuc = () => (hanMuc > 0 ? (hanMuc--, true) : false);
    let daXet = 0;
    const traMotDon = async ({ tab, store, ma, dong, coFfm }) => {
      if (kiemHetGio() || !layHanMuc()) return;
      daXet++;
      try {
        const url = (m) => '/order/external/orders/tracking?external_number=' + encodeURIComponent(m);
        const goiHang = await merchizeFetch(dem, store, 'GET', url(ma));
        shopOk(tab);
        ghiNhan(tab, ma, apDungKetQuaApi(tab, dong, tomTatApiTracking(goiHang), boGhi, costApi[tab], coFfm));
      } catch (e) { /* bo qua, lan sau tra lai */ }
    };
    // Goi song song 6 don/lan (gioi han ket noi dong thoi cua Cloudflare) cho nhanh.
    for (let i = 0; i < lanNay.length && hanMuc > 0 && !kiemHetGio(); i += 6) await Promise.all(lanNay.slice(i, i + 6).map(traMotDon));
    // Lan sau tiep noi dung sau don cuoi cung da xet.
    await env.EVENTS.put('cron:vitri', String(batDau + daXet));
  }

  ketBuoc('tra tracking Merchize', tBuoc);
  tBuoc = batDauBuoc();
  await ghiSheet(env, dem, boGhi);
  ketBuoc('ghi Sheet', tBuoc);
  await Promise.all(daXong.map((k) => env.EVENTS.delete(k)));
  // Luu cost API (chi giu don con trong 10 ngay), chi ghi KV khi co thay doi.
  await Promise.all(Object.keys(costApi).map(async (tab) => {
    const moi = {};
    Object.keys(costApi[tab]).forEach((ma) => { if (giuCost[tab] && giuCost[tab].has(ma)) moi[ma] = costApi[tab][ma]; });
    const cu = await env.EVENTS.get('apicost:' + tab);
    const chuoi = JSON.stringify(moi);
    if (cu !== chuoi) await env.EVENTS.put('apicost:' + tab, chuoi, { expirationTtl: LUU_TOI_DA_GIAY });
  })).catch(() => {});

  // Nhan Telegram sau MOI lan chay, ke ca khi khong co gi moi.
  const conThieu = Math.max(0, tongCanTra - thongKe.tracking.length);
  // Cho /run: tung don con thieu tracking (AC, AD, lan nay co tra khong) de xem vi sao.
  const coTracking = new Set(thongKe.tracking.map((x) => x.tab + '|' + x.ma));
  const donThieu = tatCaCanTra.filter((x) => !coTracking.has(x.tab + '|' + x.ma)).slice(0, 80).map((x) => ({
    tab: x.tab, ma: x.ma, ngay: cell(x.r0, COL.dateFulfill), AC: cell(x.r0, COL.status), AD: cell(x.r0, COL.merchizeId),
    lanNayDaTra: daTraMa.has(x.tab + '|' + x.ma)
  }));

  const luc = (event && event.scheduledTime) || Date.now();
  const tiep = lanChayTiep(event && event.cron, luc);
  // Nhom theo tab: "  • <tab>: ma1, ma2 ..." (toi da 15 ma moi tab).
  const theoTab = (arr) => {
    const nhom = {};
    arr.forEach(({ tab, ma }) => { (nhom[tab] = nhom[tab] || []).push(ma); });
    return Object.keys(nhom).map((t) => {
      const m = nhom[t];
      return `  • ${t}: ${m.slice(0, 15).join(', ')}${m.length > 15 ? ` ... (+${m.length - 15})` : ''}`;
    }).join('\n');
  };
  const muc = (tieuDe, arr) => (arr.length ? `${tieuDe}: ${arr.length} đơn\n${theoTab(arr)}` : '');
  const coMoi = thongKe.tracking.length || thongKe.cost.length || thongKe.cho || thongKe.zoo.length || thongKe.zooCost.length ||
    thongKe.canXuLy.length || thongKe.khoiPhuc.length;
  const dsShopLoi = tabs.filter((t) => trangThaiShop[t] && trangThaiShop[t].loi);
  const dsShopOk = tabs.filter((t) => trangThaiShop[t] && trangThaiShop[t].ok && !trangThaiShop[t].loi);
  await guiTelegram(env, dem, [
    `🔄 Cập nhật tự động lúc ${gioVN(luc)}` + (tiep ? `. Lần chạy tiếp theo: ${tiep}` : ''),
    dsShopOk.length ? 'Quét được các shop:\n' + dsShopOk.map((t) => `  • ${t}`).join('\n') : '',
    dsShopLoi.length ? 'Các shop lỗi:\n' + dsShopLoi.map((t) => `  • ${t}: ${trangThaiShop[t].loi}`).join('\n') : '',
    muc('Tracking mới', thongKe.tracking),
    muc('Cost thật', thongKe.cost),
    muc('Tracking ZooTop mới', thongKe.zoo),
    muc('Cost ZooTop', thongKe.zooCost),
    muc('Tự điền lại "Merchize" (đã xử lý lỗi)', thongKe.khoiPhuc),
    thongKe.canXuLy.length ? `🛑 Đơn cần xử lý trên Merchize: ${thongKe.canXuLy.length}\n` +
      thongKe.canXuLy.map((x) => `  • ${x.tab} | ${x.ma}: ${x.note || 'xem trên Merchize'}`).join('\n') : '',
    thongKe.cho ? `Ghi bù thông báo chờ: ${thongKe.cho}` : '',
    tuyChon.day ? 'Phân loại đơn theo Date Fulfill (10 ngày gần nhất):\n' + tabs.filter((t) => duLieu[t] && duLieu[t].length).map((t) => {
      const k = phanLoaiDonTab(duLieu[t]);
      return `  • ${t}: trong 10 ngày ${k.trong10ngay}, đã có tracking ${k.coTracking}, chờ tra ${k.choTra}, ZooTop ${k.zoo}, AC trống/chỉ định ${k.acTrong}, lỗi ${k.loi}, đánh dấu Cũ ${k.daCu}, thiếu ngày ${k.thieuNgay}, quá 10 ngày ${k.cu}` +
        (k.maThieuNgay.length ? `\n      thiếu ngày (mẫu): ${k.maThieuNgay.join(', ')}` : '');
    }).join('\n') : '',
    tuyChon.day || dungSom ? 'Thời gian (giây): ' + Object.entries(thoiGian).map(([k, v]) => `${k} ${v}`).join(', ') : '',
    dungSom ? 'Dừng sớm vì sắp hết thời gian cho phép của lệnh /update (Cloudflare). Nhắn /update lần nữa để chạy tiếp phần còn lại.' : '',
    coMoi ? '' : 'Không có giá trị mới để điền.',
    `Đã tra ${thongKe.daTra} đơn, còn ${conThieu} đơn thiếu tracking.` + (tuyChon.day ? '' : (tuyChon.gioiHanMs ? ' Gõ /fullupdate để xem chi tiết.' : '')),
  ].filter(Boolean).join('\n'));
  // Ban day du: liet ke don cho tracking kem trang thai tren Merchize (tin rieng vi gioi han do dai cua Telegram).
  if (tuyChon.day) {
    const dong = tatCaCanTra.filter((x) => !coTracking.has(x.tab + '|' + x.ma)).slice(0, 60).map((x) => {
      const ttMa = trangThaiMerchize[x.tab] || {};
      const bien = Object.keys(ttMa).filter((m) => m.length === x.ma.length + 1 && m.startsWith(x.ma) && /^[a-z]$/i.test(m.slice(x.ma.length))).sort();
      const tt = ttMa[x.ma] || (bien.length ? bien.map((m) => `${m}: ${ttMa[m]}`).join(' | ') : 'không thấy trong 100 đơn mới nhất của store');
      return `  • ${x.tab} | ${x.ma}: ${tt}`;
    });
    await guiTelegram(env, dem, dong.length ? `Đơn chờ tra tracking (${tatCaCanTra.filter((x) => !coTracking.has(x.tab + '|' + x.ma)).length}) và trạng thái trên Merchize:\n` + dong.join('\n') : 'Không có đơn nào đang chờ tra tracking.').catch(() => {});
  }

  return {
    tracking: thongKe.tracking, cost: thongKe.cost,
    ghiBuThongBaoCho: thongKe.cho, daTra: thongKe.daTra, canXuLy: thongKe.canXuLy, zootop: zooInfo, trackingZooTop: thongKe.zoo, costZooTop: thongKe.zooCost, conThieuTracking: conThieu, donThieu, shop: trangThaiShop
  };
}


// ============ CAU HINH TU USERSCRIPT (KV "cfg") ============
// Userscript gui store / sheet ZooTop cua tung tab len day (POST /config), khoi sua bien STORES, ZOOTOP
// tren Cloudflare. KV ghi de len muc cung ten trong bien; gia tri null = xoa muc do.
async function docCfgKv(env) {
  try { return JSON.parse((await env.EVENTS.get('cfg')) || '{}') || {}; } catch (e) { return {}; }
}

// Ten cu cua cac tab da doi ten: { ten tab hien tai: [ten cu, ...] } (de webhook van khop don gui luc tab con ten cu).
let bietDanhTab = {};

async function napCauHinh(env) {
  const kv = await docCfgKv(env);
  bietDanhTab = kv.bietDanh || {};
  const gop = (bien, them) => {
    let goc = {};
    try { goc = JSON.parse(env[bien] || '{}') || {}; } catch (e) { return env[bien]; }
    const kq = { ...goc, ...(them || {}) };
    Object.keys(kq).forEach((k) => { if (!kq[k]) delete kq[k]; });
    return JSON.stringify(kq);
  };
  const e2 = Object.create(env);
  e2.STORES = gop('STORES', kv.stores);
  if (env.ZOOTOP || Object.keys(kv.zootop || {}).length) e2.ZOOTOP = gop('ZOOTOP', kv.zootop);
  // Secret key webhook rieng cua tung store (nhap tren userscript), dung them voi SECRET_KEYS.
  e2.WEBHOOK_KEYS = Object.values(kv.webhookKeys || {}).map(str).filter(Boolean);
  e2.WEBHOOK_KEYS_THEO_SHOP = kv.webhookKeys || {};
  return e2;
}

function emailServiceAccount(env) {
  try { return JSON.parse(env.GOOGLE_SERVICE_ACCOUNT).client_email || ''; } catch (e) { return ''; }
}

// Thu doc 1 o de biet service account co vao duoc file khong.
async function thuQuyen(env, dem, spreadsheetId, sheet) {
  try {
    await sheetsFetch(env, dem, `/values/${encodeURIComponent(`'${sheet}'!A1`)}`, {}, spreadsheetId);
    return 'ok';
  } catch (e) {
    return /\b403\b|PERMISSION/.test(e.message) ? 'chưa share' : e.message.slice(0, 200);
  }
}

async function xuLyConfig(request, env) {
  const dem = taoBoDem();
  const envGop = await napCauHinh(env);
  const stores = docCauHinhStores(envGop);
  const viTri = viTriTab(env, stores);
  const kv = await docCfgKv(env);
  if (request.method === 'GET') {
    const ds = {};
    Object.keys(stores).forEach((k) => {
      ds[k] = { baseUrl: str(stores[k].baseUrl), coToken: !!str(stores[k].token), coWebhookKey: !!(kv.webhookKeys || {})[k], spreadsheetId: viTri[k].id, sheet: viTri[k].sheet };
    });
    return json({ ok: true, serviceAccount: emailServiceAccount(env), stores: ds });
  }
  const body = await request.json().catch(() => null);
  const spreadsheetId = str(body && body.spreadsheetId);
  const sheet = str(body && body.sheet);
  if (!spreadsheetId || !sheet) return json({ ok: false, error: 'thiếu spreadsheetId / sheet' }, 400);
  // Doi ten tab (giu nguyen store, token, webhook key, sheet ZooTop): { doiTen: { tuSheet: "<ten tab cu>" } }, sheet = ten tab moi.
  if (body && body.doiTen) {
    const tu = str(body.doiTen.tuSheet);
    const khoaCu = tu && Object.keys(viTri).find((k) => viTri[k].id === spreadsheetId && viTri[k].sheet === tu);
    if (!khoaCu) return json({ ok: false, error: `Worker chưa có tab "${tu}" của file này` }, 400);
    if (Object.keys(viTri).some((k) => viTri[k].id === spreadsheetId && viTri[k].sheet === sheet)) {
      return json({ ok: false, error: `Worker đã có tab "${sheet}" của file này` }, 400);
    }
    const khoaMoi = stores[sheet] ? `${sheet} (${spreadsheetId.slice(0, 6)})` : sheet;
    kv.stores = kv.stores || {};
    kv.zootop = kv.zootop || {};
    kv.webhookKeys = kv.webhookKeys || {};
    kv.bietDanh = kv.bietDanh || {};
    let zooCu = null;
    try { zooCu = (JSON.parse(envGop.ZOOTOP || '{}') || {})[khoaCu] || null; } catch (e) { zooCu = null; }
    kv.stores[khoaMoi] = { ...stores[khoaCu], spreadsheetId, sheet };
    if (zooCu) kv.zootop[khoaMoi] = zooCu;
    if (kv.webhookKeys[khoaCu]) kv.webhookKeys[khoaMoi] = kv.webhookKeys[khoaCu];
    kv.bietDanh[khoaMoi] = Array.from(new Set((kv.bietDanh[khoaCu] || []).concat([khoaCu])));
    kv.stores[khoaCu] = null;
    kv.zootop[khoaCu] = null;
    delete kv.webhookKeys[khoaCu];
    delete kv.bietDanh[khoaCu];
    await env.EVENTS.put('cfg', JSON.stringify(kv));
    return json({ ok: true, khoa: khoaMoi, daDoiTen: true, serviceAccount: emailServiceAccount(env) });
  }
  // Ten muc: muc dang tro toi dung file + tab nay; chua co thi dung ten tab (trung ten tab o file
  // khac thi them duoi ma file).
  let khoa = Object.keys(viTri).find((k) => viTri[k].id === spreadsheetId && viTri[k].sheet === sheet);
  if (!khoa) khoa = stores[sheet] ? `${sheet} (${spreadsheetId.slice(0, 6)})` : sheet;
  kv.stores = kv.stores || {};
  kv.zootop = kv.zootop || {};
  kv.webhookKeys = kv.webhookKeys || {};
  const ketQua = { ok: true, khoa, serviceAccount: emailServiceAccount(env) };
  if (body.store === null) {
    kv.stores[khoa] = null;
    kv.zootop[khoa] = null;
    delete kv.webhookKeys[khoa];
  } else if (body.store) {
    const cu = stores[khoa] || {};
    const token = str(body.store.token) || str(cu.token);
    const baseUrl = str(body.store.baseUrl);
    if (!/^https:\/\/[a-z0-9.-]+\.merchize\.com\/[^/]+\/bo-api$/i.test(baseUrl) || !token) {
      return json({ ok: false, error: 'baseUrl hoặc token không hợp lệ' }, 400);
    }
    kv.stores[khoa] = { baseUrl, token, spreadsheetId, sheet };
    if (str(body.store.webhookKey)) kv.webhookKeys[khoa] = str(body.store.webhookKey);
    ketQua.quyenSheet = await thuQuyen(env, dem, spreadsheetId, sheet);
  }
  if (body.zootop === null) {
    kv.zootop[khoa] = null;
  } else if (body.zootop) {
    const z = { spreadsheetId: str(body.zootop.spreadsheetId), sheet: str(body.zootop.sheet) };
    if (!z.spreadsheetId || !z.sheet) return json({ ok: false, error: 'thiếu thông tin sheet ZooTop' }, 400);
    kv.zootop[khoa] = z;
    ketQua.quyenZooTop = await thuQuyen(env, dem, z.spreadsheetId, z.sheet);
  }
  await env.EVENTS.put('cfg', JSON.stringify(kv));
  return json(ketQua);
}

// Xoa 1 shop (tab) khoi cau hinh Worker (ke ca muc khai bao trong bien STORES: KV dat gia tri null de ghi de).
async function xoaShopTuXa(env, khoa) {
  const kv = await docCfgKv(env);
  kv.stores = kv.stores || {};
  kv.zootop = kv.zootop || {};
  kv.webhookKeys = kv.webhookKeys || {};
  kv.stores[khoa] = null;
  kv.zootop[khoa] = null;
  delete kv.webhookKeys[khoa];
  if (kv.bietDanh) delete kv.bietDanh[khoa];
  await env.EVENTS.put('cfg', JSON.stringify(kv));
  await env.EVENTS.delete('apicost:' + khoa).catch(() => {});
}

// Lenh /xoashop <ten hoac so thu tu trong /shops> [ok]: lan dau chi hoi lai, them "ok" o cuoi moi xoa that.
async function lenhXoaShop(env, arg) {
  const envGop = await napCauHinh(env);
  const stores = docCauHinhStores(envGop);
  const viTri = viTriTab(env, stores);
  const khoaDs = Object.keys(stores);
  const xacNhan = /(^|\s)ok$/i.test(arg);
  const ten = arg.replace(/(^|\s)ok$/i, '').trim();
  if (!ten) return 'Cách dùng: /xoashop <tên shop hoặc số thứ tự trong /shops>. Gõ /shops để xem danh sách.';
  const khoa = /^\d+$/.test(ten) ? khoaDs[Number(ten) - 1]
    : khoaDs.find((k) => k === ten) || khoaDs.find((k) => k.trim().toLowerCase() === ten.toLowerCase());
  if (!khoa) return `Không tìm thấy shop "${ten}". Gõ /shops để xem danh sách.`;
  if (!xacNhan) {
    return `Sẽ xóa shop "${khoa}" (tab "${viTri[khoa].sheet}") khỏi Worker: Worker thôi tra tracking, cost và báo đơn cần xử lý cho shop này, token và webhook key của shop bị xóa. Muốn dùng lại phải cài lại ở panel Merchize.\nXác nhận: /xoashop ${ten} ok`;
  }
  await xoaShopTuXa(env, khoa);
  return `Đã xóa shop "${khoa}" khỏi Worker.`;
}

// Lenh /shops: liet ke cac shop (tab) Worker dang theo doi, kem ten file Sheet, ten tab that va link mo thang toi tab do.
async function moTaDanhSachShop(env) {
  const dem = taoBoDem();
  const envGop = await napCauHinh(env);
  const stores = docCauHinhStores(envGop);
  const viTri = viTriTab(env, stores);
  const khoa = Object.keys(stores);
  if (!khoa.length) return 'Chưa có shop nào được cài cho Worker.';
  const theoFile = {};
  khoa.forEach((k) => { (theoFile[viTri[k].id] = theoFile[viTri[k].id] || []).push(k); });
  const meta = {};
  await Promise.all(Object.keys(theoFile).map(async (id) => {
    try {
      const d = await sheetsFetch(env, dem, '?fields=properties.title,sheets.properties(sheetId,title)', {}, id);
      meta[id] = { ten: str((d.properties || {}).title), tabs: Object.fromEntries((d.sheets || []).map((x) => [x.properties.title, x.properties.sheetId])) };
    } catch (e) {
      meta[id] = { loi: /\b403\b|PERMISSION/.test(e.message) ? 'service account chưa được chia sẻ file này' : e.message.slice(0, 80) };
    }
  }));
  const dong = [`Worker đang theo dõi ${khoa.length} shop (tên trong tin cập nhật = tên tab ở Sheet):`];
  khoa.forEach((k, i) => {
    const { id, sheet } = viTri[k];
    const m = meta[id] || {};
    const gid = m.tabs ? m.tabs[sheet] : undefined;
    const link = `https://docs.google.com/spreadsheets/d/${id}/edit` + (gid !== undefined ? `#gid=${gid}` : '');
    const ghiChu = m.loi ? ` (${m.loi})` : (m.tabs && gid === undefined ? ' (không thấy tab này trong file, có thể đã bị xóa hoặc đổi tên)' : '');
    dong.push(`${i + 1}. ${k}: ${m.ten ? `file "${m.ten}", ` : ''}tab "${sheet}"${ghiChu}`, `   ${link}`);
  });
  dong.push('Xóa một shop khỏi Worker: /xoashop <số thứ tự hoặc tên>.');
  return dong.join('\n');
}

// Lay cac truong lien quan tien (so, hoac ten co fee/cost/price/total...) tu 1 object, bo thong tin khach.
function chonTruongTien(obj) {
  const kq = {};
  const di = (o, duong) => {
    if (Object.keys(kq).length >= 200 || o === null || o === undefined) return;
    if (Array.isArray(o)) { o.slice(0, 10).forEach((x, i) => di(x, `${duong}[${i}]`)); return; }
    if (typeof o === 'object') { Object.keys(o).forEach((k) => di(o[k], duong ? `${duong}.${k}` : k)); return; }
    if (/name|phone|email|address|city|state|zip|post|country|image|design|mockup|url|link|note/i.test(duong)) return;
    const laSo = typeof o === 'number' || (/^-?\d+(\.\d+)?$/.test(String(o)) && String(o).length < 12);
    if (laSo || /fee|cost|price|total|amount|tax|discount|ship|surcharge|charge|paid|payment/i.test(duong)) kq[duong] = o;
  };
  di(obj, '');
  return kq;
}

// GET /debug?key=...&ma=<ma don Etsy>: cac truong tien + tag cua don tu API tracking va search/v3, va mau
// webhook fulfillment cost gan nhat. Dung de doi chieu cost (vd lech phi so voi Merchize).
async function xuLyDebug(env, url) {
  const dem = taoBoDem();
  const ma = str(url.searchParams.get('ma'));
  const stores = docCauHinhStores(env);
  const kq = { ma };
  for (const tab of Object.keys(stores)) {
    const store = stores[tab];
    if (!ma || !store || !store.baseUrl || !store.token) continue;
    try {
      // Tim don trong 100 don moi nhat cua store (ke ca don CSV khong co tren API tracking).
      const tim = await merchizeGetRaw(dem, store, '/order/orders/search/v3?' + QUERY_DON_MOI.replace('external_number=', 'external_number=' + encodeURIComponent(ma)));
      const o = ((tim && tim.orders) || []).find((x) => str(x.external_order_number || (x.external_order_id || {}).id) === ma);
      const goiHang = await merchizeFetch(dem, store, 'GET', '/order/external/orders/tracking?external_number=' + encodeURIComponent(ma)).catch(() => []);
      const coBienThe = ((tim && tim.orders) || []).some((x) => { const m = str(x.external_order_number || (x.external_order_id || {}).id); return m.length > ma.length && m.startsWith(ma) && /^[a-z]$/i.test(m.slice(ma.length)); });
      if (!o && !goiHang.length && !coBienThe) continue;
      kq.tab = tab;
      if (goiHang.length) {
        kq.apiTracking = chonTruongTien(goiHang);
        kq.costWorkerTinh = tomTatApiTracking(goiHang).cost;
      }
      kq.searchV3 = o ? chonTruongTien(o) : 'không tìm thấy';
      // Tag cua don (vd "api", "csv_merchize"): cac truong co chu "tag" va ten tat ca truong cap 1 (khong kem gia tri).
      if (o) {
        kq.tagCuaDon = {};
        Object.keys(o).filter((k) => /tag/i.test(k)).forEach((k) => { kq.tagCuaDon[k] = o[k]; });
        kq.cacTruongCuaDon = Object.keys(o);
        kq.trangThaiCuaDon = {};
        Object.keys(o).filter((k) => /status|cancel/i.test(k)).forEach((k) => { kq.trangThaiCuaDon[k] = o[k]; });
        kq.daHuy = donBiHuy(o);
      }
      // Cac don Merchize co ma = ma + chu cai (don tach / don thay the).
      const bienThe = ((tim && tim.orders) || []).filter((x) => { const m = str(x.external_order_number || (x.external_order_id || {}).id); return m.length > ma.length && m.startsWith(ma) && /^[a-z]$/i.test(m.slice(ma.length)); });
      if (bienThe.length) {
        kq.donMaCongChuCai = bienThe.map((x) => ({ ma: str(x.external_order_number), code: str(x.code), daHuy: donBiHuy(x), ffm: (x.ffm_cost || {}).total }));
      }
      // Chan doan lich chay: don co nam trong 100 don moi nhat (cron chi nhin danh sach nay) khong, dong tren Sheet,
      // Worker co tra tracking cho don nay khong, va ket qua tra tracking theo cac ma RX trong cot AD.
      try {
        const dsMoi = await merchizeGetRaw(dem, store, '/order/orders/search/v3?' + QUERY_DON_MOI);
        const dsDon = (dsMoi && dsMoi.orders) || [];
        const maCua = (x) => str(x.external_order_number || (x.external_order_id || {}).id);
        const ngay = dsDon.map((x) => Date.parse(x.created || '')).filter((n) => !isNaN(n));
        kq.top100 = {
          soDon: dsDon.length,
          donCuNhat: ngay.length ? new Date(Math.min(...ngay)).toISOString() : '',
          cungMa: dsDon.filter((x) => maCua(x) === ma || (maCua(x).startsWith(ma) && /^[a-z]$/i.test(maCua(x).slice(ma.length))))
            .map((x) => ({ ma: maCua(x), code: str(x.code), daHuy: donBiHuy(x), tao: str(x.created) }))
        };
        const duLieu = await docCacTab(env, dem, viTriTab(env, { [tab]: stores[tab] }));
        const rows = duLieu[tab] || [];
        const dong = rows.map((r, i) => ({ r, i })).filter(({ r, i }) => i > 0 && cell(r, COL.orderNumber) === ma);
        kq.dongTrenSheet = dong.map(({ r, i }) => ({ dong: i + 1, AC: cell(r, COL.status), AD: cell(r, COL.merchizeId), AE: cell(r, COL.tracking),
          AF: cell(r, COL.carrier), ngayFulfill: cell(r, COL.dateFulfill), baseCost: cell(r, COL.baseCost) }));
        kq.workerSeTraTracking = donCanTra(rows).some(([m]) => m === ma) ? 'có' : 'không (đã có tracking, hoặc AC / Date Fulfill không đủ điều kiện)';
        const codes = dong.length ? tachRx(cell(dong[0].r, COL.merchizeId)) : [];
        if (codes.length) {
          const goi2 = await merchizeFetch(dem, store, 'POST', '/order/external/orders/list-orders-tracking', { orders: codes.map((code) => ({ code, external_number: '', identifier: '' })) });
          kq.apiTrackingTheoAD = goi2.map((g) => ({ name: str(g.name), tracking: str(g.tracking_number), hang: str(g.tracking_company) }));
        }
      } catch (e) { kq.loiChanDoan = moTaLoiMerchize(e); }
      break;
    } catch (e) { kq['loi_' + tab] = e.message.slice(0, 200); }
  }
  for (const loai of ['ORDER.PAYMENT.FULFILLMENT_COST', 'ORDER.PAYMENT.FULFILLMENT_COST_PAID']) {
    const mau = await env.EVENTS.get('mau:' + loai);
    if (mau) { try { kq['webhook_' + loai] = chonTruongTien(JSON.parse(mau)); } catch (e) { /* bo qua */ } }
  }
  const cacLoai = (await env.EVENTS.list({ prefix: 'mau:' })).keys.map((k) => k.name.slice(4));
  kq.cacLoaiWebhookDaNhan = cacLoai;
  return json(kq);
}

function dungKey(env, url) {
  return str(env.SECRET_KEYS).split(',').map(str).filter(Boolean).includes(url.searchParams.get('key') || '');
}

// ============ BOT TELEGRAM: bao "xong" de tat nhac don can xu ly ============
// Chuoi bi mat cho webhook Telegram, sinh tu bot token (khong can them bien moi truong).
async function bimatTelegram(env) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('mz-tg:' + str(env.TELEGRAM_BOT_TOKEN)));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 40);
}

async function traLoiTelegram(env, dem, chatId, replyTo, text) {
  await goi(dem, `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, reply_to_message_id: replyTo })
  });
}

// Lenh: tra loi tin 🛑 bang "xong", hoac "/xong 4185372830 4185372831".
async function xuLyTinTelegram(env, msg) {
  const dem = taoBoDem();
  const chatId = String((msg.chat || {}).id || '');
  if (!chatId || chatId !== str(env.TELEGRAM_CHAT_ID)) return;
  const text = str(msg.text);
  const lenhXong = /^\/?(xong|done|ok|đã xử lý|da xu ly)\b/i.test(text);
  const lenhXoa = text.match(/^\/xoashop(?:@\S+)?(?:\s+([\s\S]*))?$/i);
  if (lenhXoa) {
    await traLoiTelegram(env, dem, chatId, msg.message_id, await lenhXoaShop(env, str(lenhXoa[1])).catch((e) => 'Không xóa được: ' + e.message.slice(0, 150)));
    return;
  }
  if (/^\/(shops|danhsach)\b/i.test(text)) {
    await traLoiTelegram(env, dem, chatId, msg.message_id, await moTaDanhSachShop(env).catch((e) => 'Không lấy được danh sách shop: ' + e.message.slice(0, 150)));
    return;
  }
  if (/^\/(help|start)\b/i.test(text)) {
    await traLoiTelegram(env, dem, chatId, msg.message_id, [
      '/update: cập nhật ngay, báo rút gọn.',
      '/shops: liệt kê các shop (tab) Worker đang theo dõi kèm tên file Sheet, tên tab và link mở thẳng tab đó.',
      '/xoashop <số hoặc tên>: xóa 1 shop khỏi Worker (hỏi lại, thêm "ok" ở cuối để xác nhận).',
      '/fullupdate: cập nhật ngay, báo đầy đủ (phân loại đơn theo Date Fulfill, đơn chờ tra kèm trạng thái Merchize, thời gian từng bước).',
      'Tắt nhắc đơn cần xử lý: trả lời (reply) tin 🛑 bằng "xong", hoặc gõ /xong <mã đơn> (nhiều mã cách nhau dấu cách).'
    ].join('\n'));
    return;
  }
  // /update: chay lich ngay; ket qua gui bang tin tom tat nhu moi lan chay (khong tra loi them de
  // danh het request cho lan chay).
  if (/^\/(fullupdate|update|run)\b/i.test(text)) {
    const day = /^\/fullupdate\b/i.test(text);
    // Bao ngay de biet bot da nhan lenh (ket qua gui khi chay xong; qua ~20 giay thi dung som va bao).
    await traLoiTelegram(env, dem, chatId, msg.message_id, 'Đang cập nhật, kết quả sẽ gửi khi xong...').catch(() => {});
    await chayLich(env, null, { gioiHanMs: 20000, day }).catch((e) => baoLoiHeThong(env, taoBoDem(), 'Lệnh /update lỗi: ' + e.message));
    return;
  }
  if (!lenhXong) return;
  let cacMa = text.replace(/^\/?\S+/, '').split(/[\s,]+/).map(str).filter(Boolean);
  if (!cacMa.length && msg.reply_to_message) {
    const m = str(msg.reply_to_message.text).match(/Đơn Etsy:\s*(\S+)/);
    if (m) cacMa = [m[1]];
  }
  if (!cacMa.length) {
    await traLoiTelegram(env, dem, chatId, msg.message_id, 'Chưa có mã đơn. Trả lời đúng tin 🛑, hoặc gõ /xong <mã đơn>.');
    return;
  }
  const ketQua = [];
  const theoTab = {};
  for (const ma of cacMa) {
    const v = await env.EVENTS.get('attma:' + ma);
    if (!v) {
      // Chua co lien ket (lich chua chay toi don nay): ghi nho, lan chay toi se tat nhac.
      await env.EVENTS.put('donema:' + ma, '1', { expirationTtl: 3 * 86400 });
      ketQua.push(`• ${ma}: đã ghi nhận, lần cập nhật tới sẽ tắt nhắc và ghi AC`);
      continue;
    }
    const { khoa, tab } = JSON.parse(v);
    await env.EVENTS.put('done:' + khoa, '1', { expirationTtl: LUU_TOI_DA_GIAY });
    (theoTab[tab] = theoTab[tab] || []).push(ma);
    ketQua.push(`• ${ma} (${tab}): đã ghi nhận, không nhắc lại`);
  }
  // Ghi AC = "Da xu ly request" cho cac don do (chi doc cac tab lien quan).
  try {
    const stores = docCauHinhStores(env);
    const viTriTatCa = viTriTab(env, stores);
    const viTri = {};
    Object.keys(theoTab).forEach((t) => { if (viTriTatCa[t]) viTri[t] = viTriTatCa[t]; });
    if (Object.keys(viTri).length) {
      const duLieu = await docCacTab(env, dem, viTri);
      const boGhi = taoBoGhi(duLieu, viTri);
      Object.values(theoTab).flat().forEach((ma) => {
        apDungSuKien({ event_type: 'ORDER.REQUEST.DONE', resource: { external_number: ma } }, duLieu, boGhi);
      });
      await ghiSheet(env, dem, boGhi);
    }
  } catch (e) {
    ketQua.push('(Không ghi được cột AC: ' + e.message.slice(0, 150) + ')');
  }
  await traLoiTelegram(env, dem, chatId, msg.message_id, '✅ ' + ketQua.join('\n'));
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    // Store / sheet ZooTop tung tab do userscript gui len: GET xem, POST luu (?key=<1 trong SECRET_KEYS>).
    if (url.pathname === '/config' && (request.method === 'GET' || request.method === 'POST')) {
      if (!dungKey(env, url)) return json({ ok: false, error: 'invalid key' }, 401);
      try { return await xuLyConfig(request, env); } catch (e) { return json({ ok: false, error: e.message }, 500); }
    }
    env = await napCauHinh(env);
    if (request.method === 'POST' && url.pathname === '/') return nhanWebhook(request, env, ctx);
    if (request.method === 'GET' && url.pathname === '/') return json({ ok: true, service: 'merchize-webhook' });
    // Telegram gui tin nhan cua ban toi bot ve day (sau khi mo /telegram-setup 1 lan).
    if (request.method === 'POST' && url.pathname === '/telegram') {
      if (request.headers.get('X-Telegram-Bot-Api-Secret-Token') !== await bimatTelegram(env)) {
        return json({ ok: false }, 401);
      }
      const update = await request.json().catch(() => ({}));
      if (update.message) ctx.waitUntil(xuLyTinTelegram(env, update.message).catch(() => {}));
      return json({ ok: true });
    }
    // Cai dat 1 lan: /telegram-setup?key=<1 trong cac SECRET_KEYS> -> bot gui tin nhan ve Worker.
    if (request.method === 'GET' && url.pathname === '/telegram-setup') {
      const cacKey = str(env.SECRET_KEYS).split(',').map(str).filter(Boolean);
      if (!cacKey.includes(url.searchParams.get('key') || '')) return json({ ok: false, error: 'invalid key' }, 401);
      const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/setWebhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: url.origin + '/telegram',
          secret_token: await bimatTelegram(env),
          allowed_updates: ['message']
        })
      });
      return json({ ok: true, telegram: await res.json().catch(() => null) });
    }
    // Chay lich ngay lap tuc: /run?key=<1 trong cac SECRET_KEYS>
    if (request.method === 'GET' && url.pathname === '/debug') {
      if (!dungKey(env, url)) return json({ ok: false, error: 'invalid key' }, 401);
      try { return await xuLyDebug(env, url); } catch (e) { return json({ ok: false, error: e.message }, 500); }
    }
    if (request.method === 'GET' && url.pathname === '/run') {
      const cacKey = str(env.SECRET_KEYS).split(',').map(str).filter(Boolean);
      if (!cacKey.includes(url.searchParams.get('key') || '')) return json({ ok: false, error: 'invalid key' }, 401);
      try {
        return json({ ok: true, ketQua: await chayLich(env, null, { day: url.searchParams.get('full') === '1' }) });
      } catch (e) {
        return json({ ok: false, error: e.message }, 500);
      }
    }
    return json({ ok: false, error: 'not found' }, 404);
  },

  async scheduled(event, env, ctx) {
    env = await napCauHinh(env);
    ctx.waitUntil(chayLich(env, event).catch((e) => baoLoiHeThong(env, taoBoDem(), 'Lịch chạy lỗi: ' + e.message)));
  }
};
