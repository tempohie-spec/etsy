/**
 * Dashboard tiền Etsy - Google Apps Script
 * @version 1.6
 *
 * Dán toàn bộ file này vào Extensions > Apps Script của file Google Sheet ff (file có các tab account),
 * Lưu, rồi tải lại Sheet. Menu "Dashboard tiền" xuất hiện trên thanh menu.
 *
 * Nguồn số liệu:
 * - Các tab account (bố cục giống Worker/merchize-order-sender): C orderNumber, W Date Fulfill,
 *   X Earnings (tiền nhận ước tính), Y Base Cost (tiền fulfill). Mỗi đơn chỉ lấy 1 giá trị Earnings và
 *   1 giá trị Base Cost (ô có số đầu tiên của đơn), nên đơn nhiều dòng không bị cộng trùng.
 * - Tab "Funds": số tiền thực nhận. Script tự đọc email trong Gmail của chủ Sheet (câu tìm kiếm đặt ở tab
 *   "Cài đặt Dashboard"), ghi mỗi email 1 dòng, không ghi trùng (theo Message ID). Có thể gõ tay thêm dòng.
 *
 * Kết quả: tab "Dashboard" (lọc theo Năm và Account, bảng theo tháng, theo account, biểu đồ) và tab ẩn
 * "_DuLieuDashboard" (số liệu đã gộp theo tháng + account để Dashboard tính bằng công thức).
 */

const PHIEN_BAN = '1.6';
// Chỉ cần quyền ĐỌC Gmail. Project có appsscript.json khai báo "oauthScopes" thì phải thêm dòng này vào danh sách đó.
const QUYEN_GMAIL = 'https://www.googleapis.com/auth/gmail.readonly';

// Hỏi lại quyền Gmail nếu người dùng đã bỏ tích. Không làm gì nếu manifest chưa khai báo quyền này
// (khi đó phần Gmail báo hướng dẫn thêm quyền vào appsscript.json).
function hoiQuyenGmail_() {
  if (!ScriptApp.requireScopes) return;
  try {
    ScriptApp.requireScopes(ScriptApp.AuthMode.FULL, [QUYEN_GMAIL]);
  } catch (e) {
    if (!/requireScopes|phạm vi|scope/i.test(e.message)) throw e;
  }
}
const TAB_DASH = 'Dashboard';
const TAB_FUNDS = 'Funds';
const TAB_CAI_DAT = 'Cài đặt Dashboard';
const TAB_DU_LIEU = '_DuLieuDashboard';
const TAB_DAC_BIET = [TAB_DASH, TAB_FUNDS, TAB_CAI_DAT, TAB_DU_LIEU];

// Vị trí cột (0-based) trong tab account: C orderNumber, W Date Fulfill, X Earnings, Y Base Cost.
const COT = { order: 2, dateFulfill: 22, earnings: 23, baseCost: 24 };
const SO_COT_DOC = 25;

const TAT_CA = 'Tất cả';
const CHUA_RO = 'Chưa rõ';
const CHUA_CO_NGAY = 'Chưa có ngày';
const MA_DON_RE = /^\d{6,}[a-z]*$/i;

const MAC_DINH = {
  // Email Etsy: "Your funds of ₫9,608,870 VND are on the way!" (gửi từ support@etsy.com).
  // Không lọc người gửi để lấy cả email chuyển tiếp (FW:). Email FW trùng khoản đã có thì tự bỏ.
  query: 'subject:(funds "on the way")',
  tuNgay: '01/01/2026'
};

// Tab Funds: A Ngày | B Account | C Số tiền (USD) | D Bỏ qua | E Tiêu đề / Ghi chú | F Người nhận | G Message ID |
// H Số tiền gốc | I Tiền tệ | J Tỉ giá (1 USD = ? tiền gốc). Dòng từ Gmail: C = H / J (USD thì C = H). Sửa J để đổi tỉ giá.
const FUNDS_HEADER = ['Ngày', 'Account', 'Số tiền (USD)', 'Bỏ qua (x)', 'Tiêu đề email / Ghi chú', 'Người nhận', 'Message ID',
  'Số tiền gốc', 'Tiền tệ', 'Tỉ giá (1 USD =)'];
const CONG_THUC_TI_GIA = '=GOOGLEFINANCE("CURRENCY:USDVND")';

let TZ = 'Asia/Ho_Chi_Minh';

// ===================== MENU =====================

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Dashboard tiền')
    .addItem('Làm mới tất cả (đơn + Funds từ Gmail)', 'menuLamMoiTatCa')
    .addItem('Chỉ làm mới số liệu đơn (không đọc Gmail)', 'menuLamMoiDon')
    .addSeparator()
    .addItem('Quét lại Gmail từ đầu', 'menuQuetLaiGmail')
    .addItem('Bật tự làm mới mỗi giờ', 'batTuLamMoi')
    .addItem('Tắt tự làm mới', 'tatTuLamMoi')
    .addToUi();
}

function menuLamMoiTatCa() {
  // Màn hình cấp quyền của Google cho bỏ tích từng quyền: thiếu quyền Gmail thì hỏi lại ngay.
  hoiQuyenGmail_();
  const kq = lamMoi_(true);
  SpreadsheetApp.getUi().alert(kq);
}

// Xoá mốc quét Gmail rồi làm mới: đọc lại mọi email từ ngày ở ô B4 (không ghi trùng).
function menuQuetLaiGmail() {
  hoiQuyenGmail_();
  PropertiesService.getUserProperties().deleteProperty('funds_moc');
  const kq = lamMoi_(true);
  SpreadsheetApp.getUi().alert(kq);
}

function menuLamMoiDon() {
  const kq = lamMoi_(false);
  SpreadsheetApp.getUi().alert(kq);
}

// Chạy theo lịch (trigger), không hiện hộp thoại.
function lamMoiTuDong() {
  lamMoi_(true);
}

// Chạy hàm này trong trình soạn thảo Apps Script (chọn capQuyenGmail > Chạy) nếu menu báo thiếu quyền Gmail.
function capQuyenGmail() {
  GmailApp.search('in:inbox', 0, 1);
  Logger.log('Đã có quyền Gmail.');
}

function batTuLamMoi() {
  hoiQuyenGmail_();
  tatTuLamMoi_();
  ScriptApp.newTrigger('lamMoiTuDong').timeBased().everyHours(1).create();
  SpreadsheetApp.getUi().alert('Đã bật tự làm mới mỗi giờ (đọc cả Gmail).');
}

function tatTuLamMoi() {
  const n = tatTuLamMoi_();
  SpreadsheetApp.getUi().alert(n ? 'Đã tắt tự làm mới.' : 'Chưa bật tự làm mới.');
}

function tatTuLamMoi_() {
  let n = 0;
  ScriptApp.getProjectTriggers().forEach((t) => {
    if (t.getHandlerFunction() === 'lamMoiTuDong') { ScriptApp.deleteTrigger(t); n++; }
  });
  return n;
}

// ===================== LUỒNG CHÍNH =====================

function lamMoi_(docGmail) {
  const ss = SpreadsheetApp.getActive();
  TZ = ss.getSpreadsheetTimeZone() || TZ;
  const cfg = docCaiDat_(ss);
  const thongBao = [];

  if (docGmail) {
    try {
      const g = capNhatFundsTuGmail_(ss, cfg);
      if (!g.soThread) {
        thongBao.push(`Gmail${g.hopThu ? ' (' + g.hopThu + ')' : ''}: không tìm thấy email nào với câu: ${g.query}. ` +
          'Script chỉ đọc được hộp thư của tài khoản Google đang mở Sheet: email báo tiền gửi về Gmail khác thì cần ' +
          'tự động chuyển tiếp (forward) về hộp thư này.');
      }
      thongBao.push(`Gmail: ${g.moi} khoản Funds mới` + (g.trung ? `, bỏ ${g.trung} email trùng khoản đã có (FW)` : '') + (g.khongSo ? `, ${g.khongSo} email không đọc được số tiền` : '') +
        (g.thieuTiGia ? `, ${g.thieuTiGia} khoản chưa có tỉ giá (điền ô B5 tab "${TAB_CAI_DAT}" hoặc cột J tab "${TAB_FUNDS}")` : ''));
    } catch (e) {
      thongBao.push(/permission|quyền/i.test(e.message)
        ? 'Gmail: chưa có quyền đọc Gmail. Mở Extensions > Apps Script > file appsscript.json, thêm "' + QUYEN_GMAIL +
          '" vào danh sách "oauthScopes" > Lưu, rồi chọn hàm capQuyenGmail > Chạy > tích ô Gmail > Tiếp tục.'
        : 'Gmail lỗi: ' + e.message);
    }
  }

  const gop = {}; // key "thang|account" -> số liệu
  const lay = (thang, acc) => {
    const k = thang + '|' + acc;
    if (!gop[k]) gop[k] = { thang, acc, don: 0, earn: 0, cost: 0, funds: 0, thieuEarn: 0, thieuCost: 0 };
    return gop[k];
  };

  cfg.tabs.forEach((t) => {
    try {
      const n = docTabDon_(ss, t, lay);
      thongBao.push(`${t.ten}: ${n} đơn đủ Earnings + Base Cost`);
    } catch (e) {
      thongBao.push(`${t.ten}: lỗi ${e.message}`);
    }
  });

  const nFunds = docFunds_(ss, lay);
  thongBao.push(`Funds: ${nFunds} khoản`);

  const dong = Object.keys(gop).map((k) => gop[k]).sort((a, b) =>
    a.thang === b.thang ? a.acc.localeCompare(b.acc) : a.thang.localeCompare(b.thang));
  const tenTab = cfg.tabs.map((t) => t.ten);
  ghiDuLieu_(ss, dong);
  veDashboard_(ss, dong, tenTab);

  return 'Đã làm mới Dashboard.\n' + thongBao.join('\n');
}

// ===================== CÀI ĐẶT =====================

function docCaiDat_(ss) {
  let sh = ss.getSheetByName(TAB_CAI_DAT);
  if (!sh) sh = taoCaiDat_(ss);
  const query = String(sh.getRange('B3').getValue() || '').trim() || MAC_DINH.query;
  const tuNgay = parseNgay_(sh.getRange('B4').getValue()) || parseNgay_(MAC_DINH.tuNgay);
  // B5: tỉ giá VND (mặc định lấy tỉ giá hiện tại từ Google Finance, gõ số cố định cũng được).
  if (!String(sh.getRange('A5').getValue()).trim()) {
    sh.getRange('A5').setValue('Tỉ giá quy đổi Funds VND: 1 USD = ? VND');
    sh.getRange('B5').setFormula(CONG_THUC_TI_GIA).setNumberFormat('#,##0');
    SpreadsheetApp.flush();
  }
  let tiGia = soTien_(sh.getRange('B5').getValue());
  if (!(tiGia > 1000)) tiGia = null;
  const tienQuery = String(sh.getRange('B3').getValue() || '').trim();
  const tabs = [];
  const last = sh.getLastRow();
  if (last >= 8) {
    sh.getRange(8, 1, last - 7, 4).getValues().forEach((r) => {
      const tab = String(r[0] || '').trim();
      if (!tab) return;
      tabs.push({
        tab,
        fileId: String(r[1] || '').trim(),
        ten: String(r[2] || '').trim() || tab,
        tuKhoa: String(r[3] || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
      });
    });
  }
  return { query, tuNgay, tabs, tiGia, khoaQuet: tienQuery + '|' + (tuNgay ? tuNgay.getTime() : '') };
}

function taoCaiDat_(ss) {
  const sh = ss.insertSheet(TAB_CAI_DAT);
  sh.getRange('A1').setValue('Cài đặt Dashboard tiền').setFontWeight('bold').setFontSize(14);
  sh.getRange('A3:A5').setValues([['Gmail: câu tìm kiếm Funds'], ['Gmail: chỉ đọc email từ ngày (dd/mm/yyyy)'],
    ['Tỉ giá quy đổi Funds VND: 1 USD = ? VND']]);
  sh.getRange('B5').setFormula(CONG_THUC_TI_GIA).setNumberFormat('#,##0');
  sh.getRange('B4').setNumberFormat('@');
  sh.getRange('B3:B4').setValues([[MAC_DINH.query], [MAC_DINH.tuNgay]]);
  sh.getRange('A6').setValue('Danh sách tab đơn (thêm/xoá dòng tuỳ ý; tab ở file khác thì điền File ID). ' +
    'Từ khoá nhận diện Funds: email nhận tiền hoặc tên shop có trong email, cách nhau dấu phẩy.')
    .setFontStyle('italic');
  sh.getRange('A7:D7').setValues([['Tab đơn', 'File ID (trống = file này)', 'Tên hiển thị', 'Từ khoá nhận diện Funds']])
    .setFontWeight('bold').setBackground('#e8eaed');
  const tabs = ss.getSheets().filter(laTabDon_).map((s) => [s.getName(), '', s.getName(), '']);
  if (tabs.length) sh.getRange(8, 1, tabs.length, 4).setValues(tabs);
  sh.setColumnWidth(1, 260);
  sh.setColumnWidth(2, 420);
  sh.setColumnWidth(3, 200);
  sh.setColumnWidth(4, 320);
  return sh;
}

// Tab đơn: không phải tab đặc biệt, và cột C có ít nhất 1 mã đơn trong 30 dòng đầu.
function laTabDon_(sh) {
  const ten = sh.getName();
  if (TAB_DAC_BIET.includes(ten) || ten.startsWith('_')) return false;
  const last = Math.min(sh.getLastRow(), 30);
  if (last < 1 || sh.getLastColumn() < 3) return false;
  return sh.getRange(1, 3, last, 1).getValues().some((r) => MA_DON_RE.test(String(r[0]).trim()));
}

// ===================== ĐỌC TAB ĐƠN =====================

function docTabDon_(ss, t, lay) {
  const file = t.fileId ? SpreadsheetApp.openById(t.fileId) : ss;
  const sh = file.getSheetByName(t.tab);
  if (!sh) throw new Error('không tìm thấy tab "' + t.tab + '"');
  const last = sh.getLastRow();
  if (last < 1) return 0;
  const tz = file.getSpreadsheetTimeZone() || TZ;
  const values = sh.getRange(1, 1, last, Math.min(SO_COT_DOC, sh.getMaxColumns())).getValues();

  const don = new Map();
  values.forEach((r) => {
    const ma = String(r[COT.order] == null ? '' : r[COT.order]).trim();
    if (!MA_DON_RE.test(ma)) return;
    let o = don.get(ma);
    if (!o) { o = { thang: null, earn: null, cost: null }; don.set(ma, o); }
    if (!o.thang) o.thang = thangCua_(r[COT.dateFulfill], tz);
    if (o.earn === null) o.earn = soTien_(r[COT.earnings]);
    if (o.cost === null) o.cost = soTien_(r[COT.baseCost]);
  });

  // Chỉ thống kê đơn có đủ cả Earnings và Base Cost. Đơn thiếu 1 trong 2 chỉ đếm vào cột "Đơn thiếu ...".
  let du = 0;
  don.forEach((o) => {
    const g = lay(o.thang || CHUA_CO_NGAY, t.ten);
    if (o.earn === null) g.thieuEarn++;
    if (o.cost === null) g.thieuCost++;
    if (o.earn === null || o.cost === null) return;
    g.don++;
    g.earn += o.earn;
    g.cost += o.cost;
    du++;
  });
  return du;
}

// ===================== FUNDS =====================

function layTabFunds_(ss) {
  let sh = ss.getSheetByName(TAB_FUNDS);
  if (!sh) {
    sh = ss.insertSheet(TAB_FUNDS);
    sh.getRange(1, 1, 1, FUNDS_HEADER.length).setValues([FUNDS_HEADER]).setFontWeight('bold').setBackground('#e8eaed');
    sh.setFrozenRows(1);
    sh.getRange('A:A').setNumberFormat('dd/mm/yyyy');
    sh.getRange('C:C').setNumberFormat('$#,##0.00');
    sh.setColumnWidth(5, 380);
  }
  // Tab tạo từ bản cũ (7 cột): thêm cột H-J.
  if (String(sh.getRange(1, 8).getValue()).trim() !== FUNDS_HEADER[7]) {
    sh.getRange(1, 8, 1, 3).setValues([FUNDS_HEADER.slice(7)]).setFontWeight('bold').setBackground('#e8eaed');
  }
  sh.getRange('H:H').setNumberFormat('#,##0.##');
  sh.getRange('J:J').setNumberFormat('#,##0.##');
  return sh;
}

function docFunds_(ss, lay) {
  const sh = layTabFunds_(ss);
  SpreadsheetApp.flush();
  const last = sh.getLastRow();
  if (last < 2) return 0;
  let n = 0;
  sh.getRange(2, 1, last - 1, 4).getValues().forEach((r) => {
    if (String(r[3] || '').trim()) return; // đã đánh dấu Bỏ qua
    const tien = soTien_(r[2]);
    if (tien === null) return;
    const g = lay(thangCua_(r[0], TZ) || CHUA_CO_NGAY, String(r[1] || '').trim() || CHUA_RO);
    g.funds += tien;
    n++;
  });
  return n;
}

function capNhatFundsTuGmail_(ss, cfg) {
  const sh = layTabFunds_(ss);
  const last = sh.getLastRow();
  const cu = last >= 2 ? sh.getRange(2, 1, last - 1, 10).getValues() : [];
  const daCo = new Set(cu.map((r) => String(r[6])));
  // Khoản đã có (để bỏ email FW trùng): account + tiền tệ + số tiền, cách nhau tối đa 3 ngày.
  const khoan = cu.filter((r) => r[7] !== '' && r[0] instanceof Date)
    .map((r) => ({ acc: String(r[1]), te: String(r[8]), so: Number(r[7]), t: r[0].getTime() }));
  const trungKhoan = (k) => khoan.some((x) => x.acc === k.acc && x.te === k.te && Math.abs(x.so - k.so) < 0.005 &&
    Math.abs(x.t - k.t) <= 3 * 864e5);

  // Chỉ đọc lại 3 ngày trước lần quét gần nhất (không ghi trùng nhờ Message ID). Mốc lưu riêng theo từng tài khoản
  // Google (mỗi người đọc Gmail của chính mình) và theo câu tìm kiếm + ngày bắt đầu: đổi 1 trong 2 thì quét lại từ đầu.
  const props = PropertiesService.getUserProperties();
  const moc = JSON.parse(props.getProperty('funds_moc') || '{}');
  const lanTruoc = moc.khoa === cfg.khoaQuet ? Number(moc.t || 0) : 0;
  let tu = cfg.tuNgay ? cfg.tuNgay.getTime() : 0;
  if (lanTruoc) tu = Math.max(tu, lanTruoc - 3 * 864e5);
  const query = cfg.query + (tu ? ' after:' + Utilities.formatDate(new Date(tu), TZ, 'yyyy/MM/dd') : '');
  const batDau = Date.now();

  const moi = [];
  let khongSo = 0;
  let soThread = 0;
  let trung = 0;
  for (let start = 0; start < 5000; start += 100) {
    const threads = GmailApp.search(query, start, 100);
    if (!threads.length) break;
    soThread += threads.length;
    GmailApp.getMessagesForThreads(threads).forEach((msgs) => msgs.forEach((m) => {
      const id = m.getId();
      if (daCo.has(id)) return;
      daCo.add(id);
      const tieuDe = m.getSubject() || '';
      const noiDung = (m.getPlainBody() || '').slice(0, 6000);
      const tien = timSoTienVaTe_(tieuDe) || timSoTienVaTe_(noiDung);
      if (!tien) { khongSo++; return; }
      const nguoiNhan = [m.getTo(), m.getCc()].filter(Boolean).join(', ');
      const goc = [nguoiNhan, m.getFrom(), tieuDe, noiDung].join('\n');
      const k = { acc: timAccount_(goc, cfg.tabs), te: tien.te, so: tien.so, t: m.getDate().getTime() };
      if (trungKhoan(k)) { trung++; return; }
      khoan.push(k);
      moi.push([m.getDate(), k.acc, '', '', tieuDe, nguoiNhan, id, tien.so, tien.te,
        tien.te === 'USD' ? '' : (tien.te === 'VND' && cfg.tiGia) || '']);
    }));
    if (threads.length < 100) break;
  }

  if (moi.length) {
    moi.sort((a, b) => a[0] - b[0]);
    const dau = sh.getLastRow() + 1;
    moi.forEach((r, i) => {
      const d = dau + i;
      r[2] = `=IF(I${d}="USD",H${d},IF(N(J${d})>0,ROUND(H${d}/J${d},2),""))`;
    });
    sh.getRange(dau, 1, moi.length, FUNDS_HEADER.length).setValues(moi);
  }
  props.setProperty('funds_moc', JSON.stringify({ khoa: cfg.khoaQuet, t: batDau }));
  const thieuTiGia = moi.filter((r) => r[8] !== 'USD' && !r[9]).length;
  let hopThu = '';
  try { hopThu = Session.getEffectiveUser().getEmail(); } catch (e) { /* thiếu quyền xem email, bỏ qua */ }
  return { moi: moi.length, khongSo, thieuTiGia, soThread, query, hopThu, trung };
}

function timAccount_(goc, tabs) {
  const hay = goc.toLowerCase();
  for (const t of tabs) {
    if (t.tuKhoa.some((k) => hay.includes(k))) return t.ten;
  }
  // Email Etsy ghi "Your funds for your shop OlavenStore" / "Shop OlavenStore: View Balance" -> tab có tên chứa
  // "olavenstore". Shop không có tab thì dùng luôn tên shop làm Account.
  const m = goc.match(/your shop\s+([A-Za-z0-9]{3,})/i) || goc.match(/\bshop\s+([A-Za-z0-9]{3,})\s*:/i);
  if (m) {
    const shop = m[1].toLowerCase();
    const t = tabs.find((x) => x.ten.toLowerCase().includes(shop) || x.tab.toLowerCase().includes(shop));
    return t ? t.ten : m[1];
  }
  return tabs.length === 1 ? tabs[0].ten : CHUA_RO;
}

// Số tiền trong email: ưu tiên số đứng ngay sau từ khoá (deposit, funds, received...), không có thì lấy số đầu tiên.
// Nhận "$1,234.56", "US$ 12.30", "USD 12.30", "12.30 USD".
function timSoTien_(text) {
  const re = /(?:US\$|USD|\$)\s?(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)|(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)\s?USD\b/gi;
  const tuKhoa = /deposit|funds|received|receive|sent|amount|payment|transfer|payout|số tiền/gi;
  const viTriKhoa = [];
  let k;
  while ((k = tuKhoa.exec(text))) viTriKhoa.push(k.index);
  let dau = null;
  let m;
  while ((m = re.exec(text))) {
    const n = parseFloat((m[1] || m[2]).replace(/,/g, ''));
    if (!isFinite(n) || n <= 0) continue;
    if (dau === null) dau = n;
    if (viTriKhoa.some((p) => p <= m.index && m.index - p <= 150)) return n;
  }
  return dau;
}

// Số tiền + tiền tệ: "₫9,608,870 VND", "9.608.870 VND", "$1,234.56", "USD 12.30". Trả { so, te } hoặc null.
function timSoTienVaTe_(text) {
  const vnd = text.match(/(?:₫|VND|VNĐ)\s?(\d{1,3}(?:[.,]\d{3})+|\d+)|(\d{1,3}(?:[.,]\d{3})+|\d+)\s?(?:₫|VND\b|VNĐ)/i);
  if (vnd) {
    const so = Number((vnd[1] || vnd[2]).replace(/[.,]/g, ''));
    if (so > 0) return { so, te: 'VND' };
  }
  const usd = timSoTien_(text);
  return usd ? { so: usd, te: 'USD' } : null;
}

// ===================== TIỆN ÍCH =====================

// Số tiền: số thật, hoặc chữ "$12.34", "1,234.56", "12,34" (kiểu châu Âu). Ô trống/không có số -> null.
function soTien_(v) {
  if (typeof v === 'number') return isFinite(v) ? v : null;
  let s = String(v == null ? '' : v).trim();
  if (!s) return null;
  const am = /^-|^\(.*\)$/.test(s);
  s = s.replace(/[^\d.,]/g, '');
  if (!/\d/.test(s)) return null;
  if (/,\d{1,2}$/.test(s) && !/\.\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(/,/g, '');
  const n = parseFloat(s);
  return isNaN(n) ? null : (am ? -n : n);
}

// Ngày: ô Date, số serial, hoặc chữ "dd/mm/yyyy" / "yyyy-mm-dd".
function parseNgay_(v) {
  if (v instanceof Date) return isNaN(v.getTime()) ? null : v;
  if (typeof v === 'number' && v > 20000 && v < 80000) return new Date(Math.round((v - 25569) * 864e5));
  const s = String(v == null ? '' : v).trim();
  let m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/);
  if (m) return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return null;
}

// "yyyy-MM" của ô ngày. Chữ "dd/mm/yyyy" đọc thẳng, không qua múi giờ.
function thangCua_(v, tz) {
  const s = String(v == null ? '' : v).trim();
  let m = !(v instanceof Date) && s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/);
  if (m) return m[3] + '-' + ('0' + m[2]).slice(-2);
  m = !(v instanceof Date) && s.match(/^(\d{4})-(\d{1,2})/);
  if (m) return m[1] + '-' + ('0' + m[2]).slice(-2);
  const d = parseNgay_(v);
  return d ? Utilities.formatDate(d, tz, 'yyyy-MM') : null;
}

// ===================== GHI DỮ LIỆU GỘP =====================

// _DuLieuDashboard: A Tháng | B Account | C Đơn | D Earnings | E Base Cost | F Funds | G Thiếu Earnings | H Thiếu Base Cost
function ghiDuLieu_(ss, dong) {
  let sh = ss.getSheetByName(TAB_DU_LIEU);
  if (!sh) sh = ss.insertSheet(TAB_DU_LIEU);
  sh.clear();
  sh.getRange('A:A').setNumberFormat('@');
  const rows = [['Tháng', 'Account', 'Đơn', 'Earnings', 'Base Cost', 'Funds', 'Thiếu Earnings', 'Thiếu Base Cost']];
  dong.forEach((g) => rows.push([g.thang, g.acc, g.don, lamTron_(g.earn), lamTron_(g.cost), lamTron_(g.funds), g.thieuEarn, g.thieuCost]));
  if (rows.length === 1) rows.push(['', '', 0, 0, 0, 0, 0, 0]);
  sh.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
  sh.hideSheet();
}

function lamTron_(n) {
  return Math.round(n * 100) / 100;
}

// ===================== VẼ DASHBOARD =====================

function veDashboard_(ss, dong, tenTab) {
  let sh = ss.getSheetByName(TAB_DASH);
  let namCu = TAT_CA;
  let accCu = TAT_CA;
  if (sh) {
    namCu = sh.getRange('B4').getValue() || TAT_CA;
    accCu = sh.getRange('E4').getValue() || TAT_CA;
  } else {
    sh = ss.insertSheet(TAB_DASH, 0);
  }
  sh.getCharts().forEach((c) => sh.removeChart(c));
  sh.getBandings().forEach((b) => b.remove());
  sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).breakApart();
  sh.clear();
  sh.getDataRange().clearDataValidations();
  sh.setHiddenGridlines(true);

  const n = Math.max(dong.length, 1);
  const q = `'${TAB_DU_LIEU}'!`;
  const A = `${q}$A$2:$A$${n + 1}`;
  const B = `${q}$B$2:$B$${n + 1}`;
  const col = (c) => `${q}$${c}$2:$${c}$${n + 1}`;

  const thang = [...new Set(dong.map((g) => g.thang))].sort();
  const nam = [...new Set(thang.filter((t) => /^\d{4}-/.test(t)).map((t) => t.slice(0, 4)))].sort().reverse();
  const accs = [...new Set(tenTab.concat(dong.map((g) => g.acc)))];
  // Danh sách tháng (cột J của tab dữ liệu) cho công thức FILTER.
  const shDL = ss.getSheetByName(TAB_DU_LIEU);
  shDL.getRange('J:J').setNumberFormat('@');
  shDL.getRange(1, 10, thang.length + 1, 1).setValues([['Danh sách tháng']].concat(thang.map((t) => [t])));
  const dsThang = `${q}$J$2:$J$${Math.max(thang.length, 1) + 1}`;

  // Điều kiện lọc dùng chung.
  const dkNam = `(($B$4="${TAT_CA}")+(LEFT(${A},4)=$B$4&"")>0)`;
  const dkAcc = `(($E$4="${TAT_CA}")+(${B}=$E$4)>0)`;

  // --- Tiêu đề + bộ lọc ---
  sh.getRange('A1').setValue('DASHBOARD TIỀN ETSY').setFontSize(18).setFontWeight('bold').setFontColor('#1a73e8');
  sh.getRange('A2').setValue(`Cập nhật: ${Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm')} · v${PHIEN_BAN} · ` +
    'Earnings, Base Cost tính theo tháng Date Fulfill; Funds tính theo ngày nhận tiền.').setFontColor('#5f6368');
  sh.getRange('A4').setValue('Năm').setFontWeight('bold');
  sh.getRange('D4').setValue('Account').setFontWeight('bold');
  const chonNam = [TAT_CA].concat(nam);
  const chonAcc = [TAT_CA].concat(accs);
  sh.getRange('B4').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(chonNam, true).build())
    .setValue(chonNam.map(String).includes(String(namCu)) ? namCu : TAT_CA);
  sh.getRange('E4:F4').merge().setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(chonAcc, true).build())
    .setValue(chonAcc.includes(accCu) ? accCu : TAT_CA);
  sh.getRange('B4').setBackground('#fef7e0').setFontWeight('bold');
  sh.getRange('E4:F4').setBackground('#fef7e0').setFontWeight('bold');

  // --- Thẻ KPI (dòng 6-7) ---
  const tong = (c) => `SUMPRODUCT(${col(c)}*${dkNam}*${dkAcc})`;
  // Cột A..H: Đơn, Earnings, Base Cost, Lãi ước tính, Funds, Lãi thực, Funds - Earnings, Base Cost / Earnings
  const kpi = [
    ['Số đơn', '#,##0'],
    ['Earnings (ước tính)', '$#,##0.00'],
    ['Base Cost (fulfill)', '$#,##0.00'],
    ['Lãi ước tính', '$#,##0.00'],
    ['Funds (thực nhận)', '$#,##0.00'],
    ['Lãi thực', '$#,##0.00'],
    ['Funds - Earnings', '$#,##0.00'],
    ['Base Cost / Earnings', '0.0%']
  ];
  sh.getRange(6, 1, 1, kpi.length).setValues([kpi.map((k) => k[0])])
    .setFontColor('#5f6368').setFontSize(9).setFontWeight('bold').setBackground('#f1f3f4');
  const oKpi = sh.getRange(7, 1, 1, kpi.length);
  oKpi.setFormulas([[`=${tong('C')}`, `=${tong('D')}`, `=${tong('E')}`, '=B7-C7', `=${tong('F')}`, '=E7-C7', '=E7-B7', '=IFERROR(C7/B7,"")']]);
  oKpi.setNumberFormats([kpi.map((k) => k[1])]).setFontSize(15).setFontWeight('bold').setBackground('#f1f3f4');
  sh.getRange(6, 1, 2, kpi.length).setBorder(true, true, true, true, true, false, '#dadce0', SpreadsheetApp.BorderStyle.SOLID);

  // --- Bảng theo tháng ---
  const hdr = ['Tháng', 'Đơn', 'Earnings', 'Base Cost', 'Lãi ước tính', 'Funds', 'Lãi thực', 'Funds - Earnings', 'Biên lãi ước tính'];
  const fmt = ['@', '#,##0', '$#,##0.00', '$#,##0.00', '$#,##0.00', '$#,##0.00', '$#,##0.00', '$#,##0.00', '0.0%'];
  let r0 = 9;
  sh.getRange(r0, 1).setValue('THEO THÁNG').setFontWeight('bold').setFontSize(12);
  sh.getRange(r0 + 1, 1, 1, hdr.length).setValues([hdr]);
  dinhDangHeader_(sh.getRange(r0 + 1, 1, 1, hdr.length));
  const soThang = Math.max(thang.length, 1);
  const dauT = r0 + 2;
  sh.getRange(dauT, 1).setFormula(`=IFERROR(FILTER(${dsThang},($B$4="${TAT_CA}")+(LEFT(${dsThang},4)=$B$4&"")),"")`);
  const fThang = [];
  for (let i = 0; i < soThang; i++) {
    const r = dauT + i;
    const tg = (c) => `IF($A${r}="","",SUMPRODUCT(${col(c)}*(${A}=$A${r})*${dkAcc}))`;
    fThang.push([`=${tg('C')}`, `=${tg('D')}`, `=${tg('E')}`, `=IF($A${r}="","",C${r}-D${r})`, `=${tg('F')}`,
      `=IF($A${r}="","",F${r}-D${r})`, `=IF($A${r}="","",F${r}-C${r})`, `=IF($A${r}="","",IFERROR(E${r}/C${r},""))`]);
  }
  sh.getRange(dauT, 2, soThang, 8).setFormulas(fThang);
  sh.getRange(dauT, 1, soThang, hdr.length).setNumberFormats(Array(soThang).fill(fmt));
  sh.getRange(dauT, 1, soThang, hdr.length).applyRowBanding(SpreadsheetApp.BandingTheme.LIGHT_GREY, false, false);
  const cuoiT = dauT + soThang - 1;

  // --- Bảng theo account ---
  r0 = cuoiT + 3;
  const hdrA = ['Account', 'Đơn', 'Earnings', 'Base Cost', 'Lãi ước tính', 'Funds', 'Lãi thực', 'Funds - Earnings',
    'Đơn thiếu Earnings', 'Đơn thiếu Base Cost'];
  const fmtA = ['@', '#,##0', '$#,##0.00', '$#,##0.00', '$#,##0.00', '$#,##0.00', '$#,##0.00', '$#,##0.00', '#,##0', '#,##0'];
  sh.getRange(r0, 1).setValue('THEO ACCOUNT (lọc theo Năm)').setFontWeight('bold').setFontSize(12);
  sh.getRange(r0 + 1, 1, 1, hdrA.length).setValues([hdrA]);
  dinhDangHeader_(sh.getRange(r0 + 1, 1, 1, hdrA.length));
  const dauA = r0 + 2;
  const fAcc = accs.map((a, i) => {
    const r = dauA + i;
    const ta = (c) => `=SUMPRODUCT(${col(c)}*(${B}=$A${r})*${dkNam})`;
    return [ta('C'), ta('D'), ta('E'), `=C${r}-D${r}`, ta('F'), `=F${r}-D${r}`, `=F${r}-C${r}`, ta('G'), ta('H')];
  });
  sh.getRange(dauA, 1, accs.length, 1).setValues(accs.map((a) => [a]));
  sh.getRange(dauA, 2, accs.length, 9).setFormulas(fAcc);
  const cuoiA = dauA + accs.length - 1;
  const rTong = cuoiA + 1;
  sh.getRange(rTong, 1).setValue('Tổng');
  sh.getRange(rTong, 2, 1, 9).setFormulas([['B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'].map((c) => `=SUM(${c}${dauA}:${c}${cuoiA})`)]);
  sh.getRange(dauA, 1, accs.length + 1, hdrA.length).setNumberFormats(Array(accs.length + 1).fill(fmtA));
  sh.getRange(dauA, 1, accs.length, hdrA.length).applyRowBanding(SpreadsheetApp.BandingTheme.LIGHT_GREY, false, false);
  sh.getRange(rTong, 1, 1, hdrA.length).setFontWeight('bold').setBorder(true, null, null, null, null, null, '#202124', SpreadsheetApp.BorderStyle.SOLID);
  // Tô đỏ số đơn thiếu số liệu.
  const oThieu = sh.getRange(dauA, 9, accs.length, 2);
  sh.setConditionalFormatRules([
    SpreadsheetApp.newConditionalFormatRule().whenNumberGreaterThan(0).setFontColor('#d93025').setRanges([oThieu]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenNumberLessThan(0).setFontColor('#d93025')
      .setRanges([sh.getRange('D7:G7'), sh.getRange(dauT, 5, soThang, 4), sh.getRange(dauA, 5, accs.length + 1, 4)]).build()
  ]);

  sh.getRange(rTong + 2, 1).setValue('Ghi chú: Số đơn, Earnings, Base Cost chỉ tính đơn có đủ cả Earnings và Base Cost (đơn thiếu được đếm ở 2 cột cuối). ' +
    'Lãi ước tính = Earnings - Base Cost. Lãi thực = Funds - Base Cost (Funds về chậm hơn ' +
    'đơn nên so theo tháng chỉ mang tính tương đối). Funds của email chưa nhận ra account nằm ở dòng "' + CHUA_RO +
    '": điền Từ khoá nhận diện Funds ở tab "' + TAB_CAI_DAT + '" hoặc sửa cột Account ở tab "' + TAB_FUNDS + '".')
    .setFontColor('#5f6368').setFontStyle('italic');

  // --- Biểu đồ ---
  const bd1 = sh.newChart().asComboChart()
    .addRange(sh.getRange(dauT - 1, 1, soThang + 1, 1)) // Tháng (gồm header)
    .addRange(sh.getRange(dauT - 1, 3, soThang + 1, 2)) // Earnings, Base Cost
    .addRange(sh.getRange(dauT - 1, 6, soThang + 1, 2)) // Funds, Lãi thực
    .setNumHeaders(1)
    .setOption('title', 'Tiền theo tháng')
    .setOption('series', { 0: { type: 'bars', color: '#1a73e8' }, 1: { type: 'bars', color: '#e8710a' },
      2: { type: 'bars', color: '#188038' }, 3: { type: 'line', color: '#a142f4', lineWidth: 3, pointSize: 6 } })
    .setOption('legend', { position: 'bottom' })
    .setOption('vAxis', { format: '$#,##0' })
    .setPosition(9, 11, 0, 0)
    .setOption('width', 720).setOption('height', 340)
    .build();
  sh.insertChart(bd1);
  const bd2 = sh.newChart().asBarChart()
    .addRange(sh.getRange(dauA - 1, 1, accs.length + 1, 1))
    .addRange(sh.getRange(dauA - 1, 3, accs.length + 1, 2))
    .addRange(sh.getRange(dauA - 1, 6, accs.length + 1, 2))
    .setNumHeaders(1)
    .setOption('title', 'Theo account')
    .setOption('colors', ['#1a73e8', '#e8710a', '#188038', '#a142f4'])
    .setOption('legend', { position: 'bottom' })
    .setOption('hAxis', { format: '$#,##0' })
    .setPosition(28, 11, 0, 0)
    .setOption('width', 720).setOption('height', Math.max(300, 60 * accs.length + 100))
    .build();
  sh.insertChart(bd2);

  sh.setColumnWidth(1, 170);
  for (let c = 2; c <= 10; c++) sh.setColumnWidth(c, 125);
  sh.setFrozenRows(4);
}

function dinhDangHeader_(range) {
  range.setFontWeight('bold').setFontColor('#ffffff').setBackground('#1a73e8').setWrap(true).setVerticalAlignment('middle');
}
