/**
 * Dashboard tiền Etsy - Google Apps Script
 * @version 2.1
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

const PHIEN_BAN = '2.1';
// File HTML giao diện (etsy-money-dashboard-ui.html) trong project Apps Script phải đặt tên đúng như sau.
const TEN_FILE_GIAO_DIEN = 'DashboardUI';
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
// AC: nhà cung cấp fulfill (Merchize / ZooTop / ...).
const COT = { order: 2, dateFulfill: 22, earnings: 23, baseCost: 24, ncc: 28 };
const SO_COT_DOC = 29;

const TAT_CA = 'Tất cả';
const CHUA_RO = 'Chưa rõ';
const CHUA_CO_NGAY = 'Chưa có ngày';
const THEO_ACC = 'Theo account';
const MA_DON_RE = /^\d{6,}[a-z]*$/i;

const MAC_DINH = {
  // Email Etsy: "Your funds of ₫9,608,870 VND are on the way!" (gửi từ support@etsy.com).
  // Không lọc người gửi để lấy cả email chuyển tiếp (FW:). Email FW trùng khoản đã có thì tự bỏ.
  query: 'subject:(funds "on the way")',
  tuNgay: '01/01/2026'
};

// Tab Funds: A Ngày | B Account | C Số tiền (USD) | D Bỏ qua | E Tiêu đề / Ghi chú | F Người nhận | G Message ID |
// H Số tiền gốc | I Tiền tệ | J Tỉ giá riêng của dòng (trống = tỉ giá Etsy ô B5 tab Cài đặt). C = H / tỉ giá (USD thì C = H).
const FUNDS_HEADER = ['Ngày', 'Account', 'Số tiền (USD)', 'Bỏ qua (x)', 'Tiêu đề email / Ghi chú', 'Người nhận', 'Message ID',
  'Số tiền gốc', 'Tiền tệ', 'Tỉ giá riêng (trống = tỉ giá Etsy)'];
const FUNDS_J_CU = 'Tỉ giá (1 USD =)';
const NHAN_TI_GIA_ETSY = 'Tỉ giá Etsy (Funds, Earnings): 1 USD = ? VND';
const CONG_THUC_TI_GIA = '=GOOGLEFINANCE("CURRENCY:USDVND")';

let TZ = 'Asia/Ho_Chi_Minh';

// ===================== MENU =====================

// KHÔNG dùng onOpen: 1 project Apps Script chỉ có 1 hàm onOpen, script khác (vd công cụ link) cũng có onOpen thì
// 2 bên đè nhau và mất menu. Menu Dashboard chạy bằng trigger "khi mở file" riêng: chạy hàm caiMenuDashboard 1 lần
// trong trình soạn thảo. Hoặc gọi themMenuDashboard() bên trong hàm onOpen sẵn có của project.
function caiMenuDashboard() {
  const ss = SpreadsheetApp.getActive();
  ScriptApp.getProjectTriggers().forEach((t) => {
    if (t.getHandlerFunction() === 'menuDashboardKhiMo') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('menuDashboardKhiMo').forSpreadsheet(ss).onOpen().create();
  themMenuDashboard();
  Logger.log('Đã cài menu Dashboard tiền: tải lại Sheet là thấy menu.');
}

function menuDashboardKhiMo() {
  themMenuDashboard();
}

function themMenuDashboard() {
  SpreadsheetApp.getUi().createMenu('Dashboard tiền')
    .addItem('Mở giao diện Dashboard', 'moGiaoDien')
    .addSeparator()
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

  const gop = {}; // key "thang|account|nhà cung cấp" -> số liệu
  const lay = (thang, acc, ncc) => {
    const k = thang + '|' + acc + '|' + ncc;
    if (!gop[k]) gop[k] = { thang, acc, ncc, don: 0, earn: 0, cost: 0, fundsUsd: 0, fundsVnd: 0, thieuEarn: 0, thieuCost: 0 };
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

  const demTe = {}; // account -> { USD: số khoản, VND: số khoản }
  const nFunds = docFunds_(ss, lay, cfg.tiGia, demTe);
  thongBao.push(`Funds: ${nFunds} khoản`);

  const dong = Object.keys(gop).map((k) => gop[k]).sort((a, b) =>
    a.thang === b.thang ? a.acc.localeCompare(b.acc) : a.thang.localeCompare(b.thang));

  // Tiền tệ hiển thị của account: ô cột E tab Cài đặt, trống thì theo loại tiền nhiều nhất trong email Funds, không có thì USD.
  const accTe = {};
  cfg.tabs.concat(Object.keys(demTe).map((a) => ({ ten: a }))).forEach((t) => {
    if (accTe[t.ten]) return;
    const d = demTe[t.ten] || {};
    accTe[t.ten] = t.te || ((d.VND || 0) > (d.USD || 0) ? 'VND' : 'USD');
  });
  dong.forEach((g) => { if (!accTe[g.acc]) accTe[g.acc] = 'USD'; });
  if (Object.values(accTe).includes('VND') && !cfg.tiGia) thongBao.push('Chưa có tỉ giá Etsy ở ô B5: Earnings VND sẽ ra 0.');

  // Nhà cung cấp: xếp theo số đơn giảm dần.
  const demNcc = {};
  dong.forEach((g) => { if (g.ncc) demNcc[g.ncc] = (demNcc[g.ncc] || 0) + g.don; });
  const nccs = Object.keys(demNcc).sort((a, b) => demNcc[b] - demNcc[a]);
  ghiNccCaiDat_(ss, nccs, cfg);

  // Quy ra VND: Earnings theo tỉ giá Etsy, Base Cost theo tỉ giá riêng của nhà cung cấp (trống thì dùng tỉ giá Etsy).
  dong.forEach((g) => {
    g.earnVnd = g.earn * (cfg.tiGia || 0);
    g.costVnd = g.cost * (cfg.tiGiaNcc[g.ncc] || cfg.tiGia || 0);
  });

  const info = ghiDuLieu_(ss, dong, accTe, nccs);
  veDashboard_(ss, info, accTe, nccs);

  PropertiesService.getDocumentProperties().setProperty('dashboard_cap_nhat',
    Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm'));
  return 'Đã làm mới Dashboard.\n' + thongBao.join('\n');
}

// ===================== CÀI ĐẶT =====================

function docCaiDat_(ss) {
  let sh = ss.getSheetByName(TAB_CAI_DAT);
  if (!sh) sh = taoCaiDat_(ss);
  const query = String(sh.getRange('B3').getValue() || '').trim() || MAC_DINH.query;
  const tuNgay = parseNgay_(sh.getRange('B4').getValue()) || parseNgay_(MAC_DINH.tuNgay);
  // B5: tỉ giá Etsy (Funds, Earnings). Mặc định lấy tỉ giá Google Finance, gõ số Etsy áp dụng để chính xác hơn.
  if (!String(sh.getRange('B5').getValue()).trim()) {
    sh.getRange('B5').setFormula(CONG_THUC_TI_GIA).setNumberFormat('#,##0');
    SpreadsheetApp.flush();
  }
  if (sh.getRange('A5').getValue() !== NHAN_TI_GIA_ETSY) sh.getRange('A5').setValue(NHAN_TI_GIA_ETSY);
  // G:H: tỉ giá riêng từng nhà cung cấp (Base Cost). Trống = dùng tỉ giá Etsy.
  if (String(sh.getRange('G7').getValue()).trim() === '') {
    sh.getRange('G6').setValue('Tỉ giá nhà cung cấp (áp dụng cho Base Cost, trống = tỉ giá Etsy)').setFontStyle('italic');
    sh.getRange('G7:H7').setValues([['Nhà cung cấp', 'Tỉ giá: 1 USD = ? VND']]).setFontWeight('bold').setBackground('#e8eaed');
    sh.setColumnWidth(7, 160);
    sh.setColumnWidth(8, 200);
  }
  const tiGiaNcc = {};
  if (sh.getLastRow() >= 8) {
    sh.getRange(8, 7, sh.getLastRow() - 7, 2).getValues().forEach((r) => {
      const ten = String(r[0] || '').trim();
      const tg = soTien_(r[1]);
      if (ten && tg > 1000) tiGiaNcc[ten] = tg;
    });
  }
  if (String(sh.getRange('E7').getValue()).trim() === '') {
    sh.getRange('E7').setValue('Tiền tệ hiển thị (USD/VND, trống = theo email Funds)').setFontWeight('bold').setBackground('#e8eaed');
    sh.setColumnWidth(5, 320);
  }
  let tiGia = soTien_(sh.getRange('B5').getValue());
  if (!(tiGia > 1000)) tiGia = null;
  const tienQuery = String(sh.getRange('B3').getValue() || '').trim();
  const tabs = [];
  const last = sh.getLastRow();
  if (last >= 8) {
    sh.getRange(8, 1, last - 7, 5).getValues().forEach((r) => {
      const tab = String(r[0] || '').trim();
      if (!tab) return;
      tabs.push({
        tab,
        fileId: String(r[1] || '').trim(),
        ten: String(r[2] || '').trim() || tab,
        tuKhoa: String(r[3] || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
        te: /^(USD|VND)$/i.test(String(r[4]).trim()) ? String(r[4]).trim().toUpperCase() : ''
      });
    });
  }
  return { query, tuNgay, tabs, tiGia, tiGiaNcc, khoaQuet: tienQuery + '|' + (tuNgay ? tuNgay.getTime() : '') };
}

function taoCaiDat_(ss) {
  const sh = ss.insertSheet(TAB_CAI_DAT);
  sh.getRange('A1').setValue('Cài đặt Dashboard tiền').setFontWeight('bold').setFontSize(14);
  sh.getRange('A3:A5').setValues([['Gmail: câu tìm kiếm Funds'], ['Gmail: chỉ đọc email từ ngày (dd/mm/yyyy)'],
    [NHAN_TI_GIA_ETSY]]);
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
    if (!o) { o = { thang: null, earn: null, cost: null, ncc: null }; don.set(ma, o); }
    if (!o.ncc) o.ncc = tenNcc_(r[COT.ncc]);
    if (!o.thang) o.thang = thangCua_(r[COT.dateFulfill], tz);
    if (o.earn === null) o.earn = soTien_(r[COT.earnings]);
    if (o.cost === null) o.cost = soTien_(r[COT.baseCost]);
  });

  // Chỉ thống kê đơn có đủ cả Earnings và Base Cost. Đơn thiếu 1 trong 2 chỉ đếm vào cột "Đơn thiếu ...".
  let du = 0;
  don.forEach((o) => {
    const g = lay(o.thang || CHUA_CO_NGAY, t.ten, o.ncc || CHUA_RO);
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

// Thêm nhà cung cấp mới vào bảng tỉ giá ở tab Cài đặt (để trống tỉ giá cho người dùng điền).
function ghiNccCaiDat_(ss, nccs, cfg) {
  const sh = ss.getSheetByName(TAB_CAI_DAT);
  const vals = sh.getRange('G8:G').getValues().map((r) => String(r[0]).trim());
  const daCo = new Set(vals.filter(Boolean));
  const moi = nccs.filter((x) => !daCo.has(x));
  if (!moi.length) return;
  const dau = 8 + vals.filter(Boolean).length;
  sh.getRange(dau, 7, moi.length, 1).setValues(moi.map((x) => [x]));
  sh.getRange(8, 8, dau - 8 + moi.length, 1).setNumberFormat('#,##0');
}

// Nhà cung cấp theo cột AC. Worker ghi "Lỗi địa chỉ...", "Cần xử lý...", "Đã xử lý request" cho đơn Merchize.
function tenNcc_(v) {
  const s = String(v == null ? '' : v).trim();
  if (!s) return null;
  const l = s.toLowerCase();
  if (l.includes('zootop')) return 'ZooTop';
  if (/merchize|lỗi địa chỉ|lỗi import|cần xử lý|đã xử lý request/.test(l)) return 'Merchize';
  if (/\bteb\b/.test(l)) return 'Teb';
  if (l === 'cũ') return 'Cũ';
  return 'Khác';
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
  // Bản <= 1.7 tự điền tỉ giá Google Finance vào cột J: xoá đi để dùng tỉ giá Etsy, viết lại công thức cột C.
  if (String(sh.getRange(1, 10).getValue()).trim() === FUNDS_J_CU) {
    sh.getRange(1, 10).setValue(FUNDS_HEADER[9]);
    const last = sh.getLastRow();
    if (last >= 2) {
      const te = sh.getRange(2, 9, last - 1, 1).getValues();
      sh.getRange(2, 10, last - 1, 1).clearContent();
      te.forEach((r, i) => {
        if (String(r[0]).trim()) sh.getRange(i + 2, 3).setFormula(congThucFundsUsd_(i + 2));
      });
    }
  }
  sh.getRange('H:H').setNumberFormat('#,##0.##');
  sh.getRange('J:J').setNumberFormat('#,##0.##');
  return sh;
}

// Cột C tab Funds: USD giữ nguyên, tiền khác chia cho tỉ giá riêng (cột J) hoặc tỉ giá Etsy (ô B5 tab Cài đặt).
function congThucFundsUsd_(d) {
  return `=IF(I${d}="USD",H${d},IFERROR(ROUND(H${d}/IF(N(J${d})>0,J${d},'${TAB_CAI_DAT}'!$B$5),2),""))`;
}

function docFunds_(ss, lay, tiGia, demTe) {
  const sh = layTabFunds_(ss);
  SpreadsheetApp.flush();
  const last = sh.getLastRow();
  if (last < 2) return 0;
  let n = 0;
  sh.getRange(2, 1, last - 1, 10).getValues().forEach((r) => {
    if (String(r[3] || '').trim()) return; // đã đánh dấu Bỏ qua
    const usd = soTien_(r[2]);
    const goc = soTien_(r[7]);
    const te = String(r[8] || '').trim().toUpperCase() || 'USD';
    if (usd === null && goc === null) return;
    const acc = String(r[1] || '').trim() || CHUA_RO;
    const g = lay(thangCua_(r[0], TZ) || CHUA_CO_NGAY, acc, '');
    g.fundsUsd += usd !== null ? usd : (te === 'USD' ? goc : 0);
    g.fundsVnd += te === 'VND' && goc !== null ? goc : (usd || 0) * (tiGia || 0);
    if (!demTe[acc]) demTe[acc] = {};
    demTe[acc][te] = (demTe[acc][te] || 0) + 1;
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
      moi.push([m.getDate(), k.acc, '', '', tieuDe, nguoiNhan, id, tien.so, tien.te, '']);
    }));
    if (threads.length < 100) break;
  }

  if (moi.length) {
    moi.sort((a, b) => a[0] - b[0]);
    const dau = sh.getLastRow() + 1;
    moi.forEach((r, i) => {
      const d = dau + i;
      r[2] = congThucFundsUsd_(d);
    });
    sh.getRange(dau, 1, moi.length, FUNDS_HEADER.length).setValues(moi);
  }
  props.setProperty('funds_moc', JSON.stringify({ khoa: cfg.khoaQuet, t: batDau }));
  const thieuTiGia = cfg.tiGia ? 0 : moi.filter((r) => r[8] !== 'USD').length;
  let hopThu = '';
  try { hopThu = Session.getEffectiveUser().getEmail(); } catch (e) { /* thiếu quyền xem email, bỏ qua */ }
  return { moi: moi.length, khongSo, thieuTiGia, soThread, query, hopThu, trung };
}

function timAccount_(goc, tabs) {
  const hay = goc.toLowerCase();
  for (const t of tabs) {
    if (t.tuKhoa.some((k) => hay.includes(k))) return t.ten;
  }
  // Email Etsy ghi "Your funds for your shop <tên shop>" / "Shop <tên shop>: View Balance" -> tab có tên chứa
  // "<tên shop viết thường>". Shop không có tab thì dùng luôn tên shop làm Account.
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

// _DuLieuDashboard: A Tháng | B Account | C Nhà cung cấp | D Đơn | E Earnings (USD) | F Base Cost (USD) | G Funds (USD) |
// H Funds (VND) | I Thiếu Earnings | J Thiếu Base Cost | K Earnings (VND, tỉ giá Etsy) | L Base Cost (VND, tỉ giá nhà cung cấp).
// Cột N: danh sách tháng; P:Q: account + tiền tệ hiển thị; S: danh sách nhà cung cấp.
function ghiDuLieu_(ss, dong, accTe, nccs) {
  let sh = ss.getSheetByName(TAB_DU_LIEU);
  if (!sh) sh = ss.insertSheet(TAB_DU_LIEU);
  sh.clear();
  sh.getRange('A:A').setNumberFormat('@');
  sh.getRange('N:N').setNumberFormat('@');
  const rows = [['Tháng', 'Account', 'Nhà cung cấp', 'Đơn', 'Earnings USD', 'Base Cost USD', 'Funds USD', 'Funds VND',
    'Thiếu Earnings', 'Thiếu Base Cost', 'Earnings VND', 'Base Cost VND']];
  dong.forEach((g) => rows.push([g.thang, g.acc, g.ncc, g.don, lamTron_(g.earn), lamTron_(g.cost), lamTron_(g.fundsUsd),
    Math.round(g.fundsVnd), g.thieuEarn, g.thieuCost, Math.round(g.earnVnd || 0), Math.round(g.costVnd || 0)]));
  if (rows.length === 1) rows.push(['', '', '', 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  sh.getRange(1, 1, rows.length, rows[0].length).setValues(rows);

  const thang = [...new Set(dong.map((g) => g.thang))].sort();
  sh.getRange(1, 14, thang.length + 1, 1).setValues([['Danh sách tháng']].concat(thang.map((t) => [t])));
  const accs = Object.keys(accTe);
  sh.getRange(1, 16, accs.length + 1, 2).setValues([['Account', 'Tiền tệ']].concat(accs.map((a) => [a, accTe[a]])));
  sh.getRange(1, 19, nccs.length + 1, 1).setValues([['Nhà cung cấp']].concat(nccs.map((x) => [x])));
  sh.hideSheet();
  return { n: rows.length - 1, thang, accs };
}

function lamTron_(n) {
  return Math.round(n * 100) / 100;
}

// ===================== VẼ DASHBOARD =====================

// Số tiền >= 100.000 (thường là VND) không hiện số lẻ.
const FMT_TIEN = '[>=100000]#,##0;#,##0.00';

function veDashboard_(ss, info, accTe, nccs) {
  let sh = ss.getSheetByName(TAB_DASH);
  let namCu = TAT_CA;
  let accCu = TAT_CA;
  let dvCu = THEO_ACC;
  if (sh) {
    namCu = sh.getRange('B4').getValue() || TAT_CA;
    accCu = sh.getRange('E4').getValue() || TAT_CA;
    dvCu = sh.getRange('I4').getValue() || THEO_ACC;
  } else {
    sh = ss.insertSheet(TAB_DASH, 0);
  }
  sh.getCharts().forEach((c) => sh.removeChart(c));
  sh.getBandings().forEach((b) => b.remove());
  sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).breakApart();
  sh.clear();
  sh.getDataRange().clearDataValidations();
  sh.setHiddenGridlines(true);

  const n = Math.max(info.n, 1);
  const q = `'${TAB_DU_LIEU}'!`;
  const col = (c) => `${q}$${c}$2:$${c}$${n + 1}`;
  const A = col('A');
  const B = col('B');
  const C = col('C');
  const dsThang = `${q}$N$2:$N$${Math.max(info.thang.length, 1) + 1}`;
  const bangTe = `${q}$P$2:$Q$${Math.max(info.accs.length, 1) + 1}`;
  const accs = info.accs;

  // Điều kiện lọc và quy đổi dùng chung. $J$4 = đơn vị đang xem (USD / VND).
  const dkNam = `(($B$4="${TAT_CA}")+(LEFT(${A},4)=$B$4&"")>0)`;
  const dkAcc = `(($E$4="${TAT_CA}")+(${B}=$E$4)>0)`;
  // Chọn cột theo đơn vị: VND lấy cột đã quy đổi sẵn (Earnings K, Base Cost L, Funds H), USD lấy E, F, G.
  const theoDv = (te, f, cUsd, cVnd) => `IF(${te}="VND",${f(cVnd)},${f(cUsd)})`;

  // --- Tiêu đề + bộ lọc ---
  sh.getRange('A1').setValue('DASHBOARD TIỀN ETSY').setFontSize(18).setFontWeight('bold').setFontColor('#1a73e8');
  sh.getRange('A2').setValue(`Cập nhật: ${Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm')} · v${PHIEN_BAN} · ` +
    'Earnings, Base Cost tính theo tháng Date Fulfill, chỉ đơn có đủ cả 2; Funds tính theo ngày nhận tiền.').setFontColor('#5f6368');
  sh.getRange('A4').setValue('Năm').setFontWeight('bold');
  sh.getRange('D4').setValue('Account').setFontWeight('bold');
  sh.getRange('H4').setValue('Đơn vị tiền').setFontWeight('bold');
  const nam = [...new Set(info.thang.filter((t) => /^\d{4}-/.test(t)).map((t) => t.slice(0, 4)))].sort().reverse();
  const chonNam = [TAT_CA].concat(nam);
  const chonAcc = [TAT_CA].concat(accs);
  const chonDv = [THEO_ACC, 'USD', 'VND'];
  const dsChon = (ds) => SpreadsheetApp.newDataValidation().requireValueInList(ds, true).build();
  sh.getRange('B4').setDataValidation(dsChon(chonNam)).setValue(chonNam.map(String).includes(String(namCu)) ? namCu : TAT_CA);
  sh.getRange('E4:F4').merge().setDataValidation(dsChon(chonAcc)).setValue(chonAcc.includes(accCu) ? accCu : TAT_CA);
  sh.getRange('I4').setDataValidation(dsChon(chonDv)).setValue(chonDv.includes(dvCu) ? dvCu : THEO_ACC);
  sh.getRangeList(['B4', 'E4:F4', 'I4']).setBackground('#fef7e0').setFontWeight('bold');
  // Đơn vị đang xem: "Theo account" = tiền tệ email Funds của account đang chọn (Tất cả thì USD).
  sh.getRange('J4').setFormula(`=IF($I$4="${THEO_ACC}",IF($E$4="${TAT_CA}","USD",IFERROR(VLOOKUP($E$4,${bangTe},2,FALSE),"USD")),$I$4)`)
    .setFontWeight('bold').setFontColor('#188038');

  // --- Thẻ KPI (dòng 6-7) ---
  const tong = (c) => `SUMPRODUCT(${col(c)}*${dkNam}*${dkAcc})`;
  const kpiTen = ['Số đơn', '="Earnings ("&$J$4&")"', '="Base Cost ("&$J$4&")"', '="Lãi ước tính ("&$J$4&")"',
    '="Funds ("&$J$4&")"', '="Lãi thực ("&$J$4&")"', '="Lãi TB / đơn ("&$J$4&")"', 'Biên lãi ước tính'];
  sh.getRange(6, 1, 1, 8).setValues([kpiTen])
    .setFontColor('#5f6368').setFontSize(9).setFontWeight('bold').setBackground('#f1f3f4').setWrap(true);
  const oKpi = sh.getRange(7, 1, 1, 8);
  oKpi.setFormulas([[`=${tong('D')}`, `=${theoDv('$J$4', tong, 'E', 'K')}`, `=${theoDv('$J$4', tong, 'F', 'L')}`, '=B7-C7',
    `=${theoDv('$J$4', tong, 'G', 'H')}`, '=E7-C7', '=IFERROR(D7/A7,"")', '=IFERROR(D7/B7,"")']]);
  oKpi.setNumberFormats([['#,##0', FMT_TIEN, FMT_TIEN, FMT_TIEN, FMT_TIEN, FMT_TIEN, FMT_TIEN, '0.0%']])
    .setFontSize(15).setFontWeight('bold').setBackground('#f1f3f4');
  sh.getRange(6, 1, 2, 8).setBorder(true, true, true, true, true, false, '#dadce0', SpreadsheetApp.BorderStyle.SOLID);

  // --- Bảng theo tháng ---
  const dv = (ten) => `="${ten} ("&$J$4&")"`;
  const hdr = ['Tháng', 'Đơn', dv('Earnings'), dv('Base Cost'), dv('Lãi ước tính'), dv('Funds'), dv('Lãi thực'),
    dv('Funds - Earnings'), 'Biên lãi ước tính'];
  const fmt = ['@', '#,##0', FMT_TIEN, FMT_TIEN, FMT_TIEN, FMT_TIEN, FMT_TIEN, FMT_TIEN, '0.0%'];
  sh.getRange(9, 1).setValue('THEO THÁNG').setFontWeight('bold').setFontSize(12);
  sh.getRange(10, 1, 1, hdr.length).setValues([hdr]);
  dinhDangHeader_(sh.getRange(10, 1, 1, hdr.length));
  const soThang = Math.max(info.thang.length, 1);
  const dauT = 11;
  // Chỉ hiện tháng có số liệu với Account đang chọn (có đơn đủ Earnings + Base Cost hoặc có Funds).
  const coSo = `MAP(${dsThang},LAMBDA(m,SUMPRODUCT((${A}=m)*${dkAcc}*(${col('D')}+ABS(${col('G')})+ABS(${col('H')})))))>0`;
  sh.getRange(dauT, 1).setFormula(`=IFERROR(FILTER(${dsThang},(($B$4="${TAT_CA}")+(LEFT(${dsThang},4)=$B$4&""))*${coSo}),"")`);
  const fThang = [];
  for (let i = 0; i < soThang; i++) {
    const r = dauT + i;
    const tg = (c) => `SUMPRODUCT(${col(c)}*(${A}=$A${r})*${dkAcc})`;
    const neu = (f) => `=IF($A${r}="","",${f})`;
    fThang.push([neu(tg('D')), neu(theoDv('$J$4', tg, 'E', 'K')), neu(theoDv('$J$4', tg, 'F', 'L')), neu(`C${r}-D${r}`),
      neu(theoDv('$J$4', tg, 'G', 'H')), neu(`F${r}-D${r}`), neu(`F${r}-C${r}`), neu(`IFERROR(E${r}/C${r},"")`)]);
  }
  sh.getRange(dauT, 2, soThang, 8).setFormulas(fThang);
  sh.getRange(dauT, 1, soThang, hdr.length).setNumberFormats(Array(soThang).fill(fmt));
  sh.getRange(dauT, 1, soThang, hdr.length).applyRowBanding(SpreadsheetApp.BandingTheme.LIGHT_GREY, false, false);
  const cuoiT = dauT + soThang - 1;

  // --- Bảng theo nhà cung cấp (lọc theo Năm + Account) ---
  const r0N = cuoiT + 3;
  sh.getRange(r0N, 1).setValue('THEO NHÀ CUNG CẤP FULFILL (lọc theo Năm, Account)').setFontWeight('bold').setFontSize(12);
  const hdrN = ['Nhà cung cấp', 'Đơn', '% số đơn', dv('Earnings'), dv('Base Cost'), dv('Lãi ước tính'), dv('Lãi TB / đơn'),
    dv('Base Cost TB / đơn'), 'Biên lãi ước tính'];
  const fmtN = ['@', '#,##0', '0.0%', FMT_TIEN, FMT_TIEN, FMT_TIEN, FMT_TIEN, FMT_TIEN, '0.0%'];
  sh.getRange(r0N + 1, 1, 1, hdrN.length).setValues([hdrN]);
  dinhDangHeader_(sh.getRange(r0N + 1, 1, 1, hdrN.length));
  const dauN = r0N + 2;
  const soN = Math.max(nccs.length, 1);
  const cuoiN = dauN + soN - 1;
  const fN = [];
  for (let i = 0; i < soN; i++) {
    const r = dauN + i;
    const tn = (c) => `SUMPRODUCT(${col(c)}*(${C}=$A${r})*${dkNam}*${dkAcc})`;
    fN.push([`=${tn('D')}`, `=IFERROR(B${r}/SUM($B$${dauN}:$B$${cuoiN}),"")`, `=${theoDv('$J$4', tn, 'E', 'K')}`,
      `=${theoDv('$J$4', tn, 'F', 'L')}`,
      `=D${r}-E${r}`, `=IFERROR(F${r}/B${r},"")`, `=IFERROR(E${r}/B${r},"")`, `=IFERROR(F${r}/D${r},"")`]);
  }
  sh.getRange(dauN, 1, soN, 1).setValues(nccs.length ? nccs.map((x) => [x]) : [['']]);
  sh.getRange(dauN, 2, soN, 8).setFormulas(fN);
  sh.getRange(dauN, 1, soN, hdrN.length).setNumberFormats(Array(soN).fill(fmtN));
  sh.getRange(dauN, 1, soN, hdrN.length).applyRowBanding(SpreadsheetApp.BandingTheme.LIGHT_GREY, false, false);

  // --- Bảng theo account: mỗi account tính theo tiền tệ email Funds của account đó ---
  const r0A = cuoiN + 3;
  sh.getRange(r0A, 1).setValue('THEO ACCOUNT (lọc theo Năm, mỗi dòng theo tiền tệ Funds của account)').setFontWeight('bold').setFontSize(12);
  const hdrA = ['Account', 'Tiền tệ', 'Đơn', 'Earnings', 'Base Cost', 'Lãi ước tính', 'Funds', 'Lãi thực', 'Funds - Earnings',
    'Đơn thiếu Earnings', 'Đơn thiếu Base Cost'];
  const fmtA = ['@', '@', '#,##0', FMT_TIEN, FMT_TIEN, FMT_TIEN, FMT_TIEN, FMT_TIEN, FMT_TIEN, '#,##0', '#,##0'];
  sh.getRange(r0A + 1, 1, 1, hdrA.length).setValues([hdrA]);
  dinhDangHeader_(sh.getRange(r0A + 1, 1, 1, hdrA.length));
  const dauA = r0A + 2;
  const soA = Math.max(accs.length, 1);
  const fAcc = [];
  for (let i = 0; i < soA; i++) {
    const r = dauA + i;
    const ta = (c) => `SUMPRODUCT(${col(c)}*(${B}=$A${r})*${dkNam})`;
    fAcc.push([`=${ta('D')}`, `=${theoDv(`$B${r}`, ta, 'E', 'K')}`, `=${theoDv(`$B${r}`, ta, 'F', 'L')}`, `=D${r}-E${r}`,
      `=${theoDv(`$B${r}`, ta, 'G', 'H')}`, `=G${r}-E${r}`, `=G${r}-D${r}`, `=${ta('I')}`, `=${ta('J')}`]);
  }
  sh.getRange(dauA, 1, soA, 2).setValues(accs.length ? accs.map((a) => [a, accTe[a]]) : [['', '']]);
  sh.getRange(dauA, 3, soA, 9).setFormulas(fAcc);
  sh.getRange(dauA, 1, soA, hdrA.length).setNumberFormats(Array(soA).fill(fmtA));
  sh.getRange(dauA, 1, soA, hdrA.length).applyRowBanding(SpreadsheetApp.BandingTheme.LIGHT_GREY, false, false);
  const cuoiA = dauA + soA - 1;

  sh.setConditionalFormatRules([
    SpreadsheetApp.newConditionalFormatRule().whenNumberGreaterThan(0).setFontColor('#d93025')
      .setRanges([sh.getRange(dauA, 10, soA, 2)]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenNumberLessThan(0).setFontColor('#d93025')
      .setRanges([sh.getRange('D7:G7'), sh.getRange(dauT, 5, soThang, 4), sh.getRange(dauN, 6, soN, 2),
        sh.getRange(dauA, 6, soA, 4)]).build()
  ]);

  sh.getRange(cuoiA + 2, 1).setValue('Ghi chú: Số đơn, Earnings, Base Cost chỉ tính đơn có đủ cả Earnings và Base Cost (đơn thiếu ' +
    'được đếm ở 2 cột cuối bảng account). Quy ra VND: Earnings và Funds USD theo tỉ giá Etsy (ô B5 tab "' + TAB_CAI_DAT +
    '"), Base Cost theo tỉ giá riêng của từng nhà cung cấp (cột G:H tab đó, trống = tỉ giá Etsy); Funds VND là số tiền đúng trong email. Lãi ước tính = Earnings - Base Cost. Lãi thực = Funds - Base Cost (Funds về chậm ' +
    'hơn đơn nên so theo tháng chỉ mang tính tương đối). Nhà cung cấp lấy theo cột AC của đơn.')
    .setFontColor('#5f6368').setFontStyle('italic');

  // --- Biểu đồ (cột M trở đi) ---
  const bd1 = sh.newChart().asComboChart()
    .addRange(sh.getRange(dauT - 1, 1, soThang + 1, 1))
    .addRange(sh.getRange(dauT - 1, 3, soThang + 1, 2))
    .addRange(sh.getRange(dauT - 1, 6, soThang + 1, 2))
    .setNumHeaders(1)
    .setOption('title', 'Tiền theo tháng')
    .setOption('series', { 0: { type: 'bars', color: '#1a73e8' }, 1: { type: 'bars', color: '#e8710a' },
      2: { type: 'bars', color: '#188038' }, 3: { type: 'line', color: '#a142f4', lineWidth: 3, pointSize: 6 } })
    .setOption('legend', { position: 'bottom' })
    .setPosition(6, 13, 0, 0)
    .setOption('width', 720).setOption('height', 340)
    .build();
  sh.insertChart(bd1);
  const bd2 = sh.newChart().asPieChart()
    .addRange(sh.getRange(dauN - 1, 1, soN + 1, 2))
    .setNumHeaders(1)
    .setOption('title', 'Số đơn theo nhà cung cấp')
    .setOption('pieHole', 0.4)
    .setOption('legend', { position: 'right' })
    .setPosition(24, 13, 0, 0)
    .setOption('width', 360).setOption('height', 300)
    .build();
  sh.insertChart(bd2);
  const bd3 = sh.newChart().asColumnChart()
    .addRange(sh.getRange(dauN - 1, 1, soN + 1, 1))
    .addRange(sh.getRange(dauN - 1, 7, soN + 1, 2))
    .setNumHeaders(1)
    .setOption('title', 'Lãi và Base Cost trung bình mỗi đơn theo nhà cung cấp')
    .setOption('colors', ['#188038', '#e8710a'])
    .setOption('legend', { position: 'bottom' })
    .setPosition(24, 19, 0, 0)
    .setOption('width', 360).setOption('height', 300)
    .build();
  sh.insertChart(bd3);

  sh.setColumnWidth(1, 190);
  for (let c = 2; c <= 11; c++) sh.setColumnWidth(c, 120);
  sh.setRowHeight(6, 36);
  sh.setFrozenRows(4);
}

function dinhDangHeader_(range) {
  range.setFontWeight('bold').setFontColor('#ffffff').setBackground('#1a73e8').setWrap(true).setVerticalAlignment('middle');
}

// ===================== GIAO DIỆN HTML =====================

function moGiaoDien() {
  const html = HtmlService.createHtmlOutputFromFile(TEN_FILE_GIAO_DIEN).setWidth(1440).setHeight(900);
  try {
    SpreadsheetApp.getUi().showModalDialog(html, 'Dashboard tiền Etsy');
  } catch (e) {
    if (!/script\.container\.ui/.test(e.message)) throw e;
    // Project có appsscript.json tự khai báo "oauthScopes" mà thiếu quyền mở cửa sổ trong Sheet.
    SpreadsheetApp.getUi().alert('Thiếu quyền mở cửa sổ giao diện. Mở Extensions > Apps Script > file appsscript.json, thêm ' +
      '"https://www.googleapis.com/auth/script.container.ui" vào danh sách "oauthScopes" > Lưu, rồi mở lại giao diện và cho phép.');
  }
}

// Số liệu cho giao diện: đọc tab _DuLieuDashboard (chưa có thì làm mới số liệu đơn trước).
function layDuLieuGiaoDien() {
  const ss = SpreadsheetApp.getActive();
  TZ = ss.getSpreadsheetTimeZone() || TZ;
  let sh = ss.getSheetByName(TAB_DU_LIEU);
  if (!sh) {
    lamMoi_(false);
    sh = ss.getSheetByName(TAB_DU_LIEU);
  }
  const v = sh.getDataRange().getValues();
  const so = (x) => (typeof x === 'number' && isFinite(x) ? x : 0);
  const rows = [];
  const accTe = {};
  const nccs = [];
  for (let i = 1; i < v.length; i++) {
    const r = v[i];
    if (String(r[0]).trim()) {
      rows.push({ thang: String(r[0]), acc: String(r[1]), ncc: String(r[2]), don: so(r[3]), eUsd: so(r[4]), cUsd: so(r[5]),
        fUsd: so(r[6]), fVnd: so(r[7]), tE: so(r[8]), tC: so(r[9]), eVnd: so(r[10]), cVnd: so(r[11]) });
    }
    if (r.length > 16 && String(r[15]).trim()) accTe[String(r[15])] = String(r[16]) === 'VND' ? 'VND' : 'USD';
    if (r.length > 18 && String(r[18]).trim()) nccs.push(String(r[18]));
  }
  // Bộ lọc ban đầu lấy theo tab Dashboard.
  const dash = ss.getSheetByName(TAB_DASH);
  const loc = dash ? { nam: String(dash.getRange('B4').getValue()), acc: String(dash.getRange('E4').getValue()),
    dv: String(dash.getRange('I4').getValue()) } : {};
  return { rows, accTe, nccs, loc, phienBan: PHIEN_BAN,
    capNhat: PropertiesService.getDocumentProperties().getProperty('dashboard_cap_nhat') || '' };
}

function lamMoiTuGiaoDien() {
  const thongBao = lamMoi_(true);
  return { thongBao, duLieu: layDuLieuGiaoDien() };
}
