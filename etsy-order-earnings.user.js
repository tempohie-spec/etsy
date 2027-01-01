// ==UserScript==
// @name         Etsy Order Scraper + Earnings -> Excel
// @namespace    etsy-order-scraper
// @version      4.2.1
// @description  Quet don hang Etsy + Earnings tung don + xuat Excel, VA tu dong dien tracking/hang van chuyen tu Google Sheet cho cac don tren trang /your/orders/sold (gop tu script "Etsy Auto Tracking"). Giao dien co the thu nho thanh 1 bieu tuong "Order" va keo tha tu do.
// @match        https://www.etsy.com/your/orders*
// @match        https://www.etsy.com/messages*
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_deleteValue
// @grant        GM_setClipboard
// @grant        GM_xmlhttpRequest
// @connect      docs.google.com
// @connect      accounts.google.com
// @connect      raw.githubusercontent.com
// @require      https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/tempohie-spec/etsy/main/etsy-order-earnings.user.js
// @downloadURL  https://raw.githubusercontent.com/tempohie-spec/etsy/main/etsy-order-earnings.user.js
// ==/UserScript==

(function () {
  'use strict';

  // ====== CAU HINH - CHINH LAI O DAY NEU CAN ======
  // Thu tu cot phai khop dung voi file excel mau cua ban.
  // Neu header thuc te khac ten ben duoi, sua lai cho dung.
  // Cot L: "Personalization", dung de chua gia tri personalization cua san pham.
  // Da them 1 cot trong ngay ben phai cot "Personalization" (key: ' ')
  // Da them lai 2 cot "PrintingMethod" va "Account" o DAU file (xem giai thich o duoi ham
  // xacDinhPhuongPhapIn). Da them cot "Earnings" ngay ben phai "Date Fulfil".
  // Cot "Date Fulfil" duoc TU DONG dien ngay chay script (dd/mm/yyyy), khong de trong nua.
  // File Excel xuat ra KHONG co dong header.
  const HEADERS = [
    'PrintingMethod', 'Account',
    'orderNumber', 'mockUpFront', 'Image',
    'designFront', 'designBack', 'title', 'color', 'size', 'quantity',
    'Personalization', ' ', 'name', 'address1', 'address2', 'city', 'state',
    'postalCode', 'country', 'phone', 'email', 'Date Fulfil', 'Earnings'
  ];

  // ====== QUY DOI MAU GHEP ("A/B/C") THEO LOAI AO ======
  // Etsy gop nhieu mau THAT SU khac nhau vao chung 1 lua chon "Color" dang "A/B/C" (vi du
  // "Ivory/Natural/Sand") vi cung 1 listing ban nhieu loai ao khac nhau nhung dung chung 1
  // option mau tren giao dien. Muon biet MAU THAT SU can dien la gi thi so tung MANH trong
  // chuoi "A/B/C" voi BANG MAU CHUAN cua dung loai ao do (doc tu "title" - phan chu lay duoc
  // tu "Style & Size", vi du "Comfort-Adult Tee") - manh nao la 1 ten mau CO TRONG bang mau
  // cua loai ao do thi dien manh do.
  //
  // Neu KHONG manh nao khop, hoac co TU 2 MANH TRO LEN cung khop (mo ho, khong biet chon
  // manh nao) -> GIU NGUYEN chuoi goc "A/B/C", khong doan bua.
  //
  // Cap nhat bang mau: copy dung chinh ta tu anh bang mau cua nha cung cap (khong phan biet
  // hoa/thuong, khoang trang du khi so khop). Them 1 gia tri vao mang tuong ung la du, khong
  // can sua ham resolveColorForGarment ben duoi. Neu Etsy hien ten mau KHAC voi ten chinh
  // thuc trong bang mau (vd "Dark Heather" thay vi "Dark Grey Heather"), sua trong bang
  // BI_DANH_MAU ben duoi.
  const BANG_MAU_COMFORT_ADULT = [
    'White', 'Ivory', 'Banana', 'Butter', 'Mustard', 'Grey', 'Granite', 'Pepper', 'Orange',
    'Yam', 'Bay', 'Moss', 'Light Green', 'Island Reef', 'Khaki', 'Chambray', 'Espresso',
    'Blue Jean', 'Lagoon Blue', 'Chalky Mint', 'Flo Blue', 'Navy', 'Black', 'Red', 'Crimson',
    'Blossom', 'Violet', 'Crunchberry', 'Orchid', 'Berry'
  ];
  const BANG_MAU_COMFORT_YOUTH = [
    'White', 'Melon', 'Terracotta', 'Salmon', 'Orchid', 'Butter', 'Pepper', 'Grey',
    'Island Reef', 'Blossom', 'Mint', 'Topaz Blue', 'Lagoon Blue', 'Chambray', 'Heliconia',
    'Washed Denim', 'Flo Blue', 'Blue Jean', 'Granite', 'Watermelon', 'Royal', 'Denim',
    'Navy', 'Violet', 'Red'
  ];
  const BANG_MAU_BELLA_ADULT = [
    'White', 'Ash', 'Athletic Heather', 'Dark Grey Heather', 'Black', 'Sunset',
    'Heather Peach', 'Heather Mauve', 'Natural', 'Soft Cream', 'Heather Ice Blue',
    'Dusty Blue', 'Mint', 'Military Green', 'Forest', 'Baby Blue', 'Heather Columbia Blue',
    'True Royal', 'Team Purple', 'Navy', 'Yellow', 'Lilac', 'Pink', 'Heather Slate',
    'Heather Navy', 'Orange', 'Berry', 'Red', 'Teal', 'Maroon'
  ];
  const BANG_MAU_BELLA_YOUTH = [
    'White', 'Ash', 'Athletic Heather', 'Dark Grey Heather', 'Black', 'Natural',
    'Heather Mauve', 'Deep Heather', 'Black Heather', 'Vintage Black', 'Gold',
    'Heather Columbia Blue', 'True Royal', 'Heather True Royal', 'Heather Navy', 'Kelly',
    'Forest', 'Heather Team Purple', 'Team Purple', 'Navy', 'Pink', 'Berry', 'Maroon', 'Red',
    'Heather Red'
  ];
  const BANG_MAU_TODDLER = [
    'Black', 'Charcoal', 'Cobalt', 'Heather', 'Kelly', 'Lavender', 'Natural', 'Navy',
    'Orange', 'Pink', 'Red', 'Royal', 'White', 'Mauvelous', 'Caribbean', 'Vintage Burgundy',
    'Vintage Camo', 'Chill', 'Granite Heather', 'Hot Pink', 'Key Lime', 'Vintage Hot Pink',
    'Vintage Royal', 'Vintage Smoke', 'Apple', 'Butter', 'Garnet', 'Light Blue', 'Silver'
  ];
  const BANG_MAU_SWEATSHIRT_HOODIE = [
    'Charcoal', 'White', 'Black', 'Ash', 'Sand', 'Sport Grey', 'Navy', 'Gold', 'Orange',
    'Maroon', 'Dark Chocolate', 'Military Green', 'Forest Green', 'Red', 'Graphite Heather',
    'Irish Green', 'Dark Heather', 'Light Blue', 'Purple', 'Light Pink'
  ];

  // Mot so noi Etsy hien ten mau HOI KHAC voi ten CHINH THUC trong bang mau cua nha cung cap
  // (vd ghi "Dark Heather" nhung ten chinh thuc cua Bella Canvas la "Dark Grey Heather").
  // Khai bao bi danh (alias) o day: key la ten XUAT HIEN TREN ETSY (khong phan biet hoa/thuong),
  // value la ten CHINH THUC dung trong bang mau tuong ung ben tren - dien ra se dung ten CHINH
  // THUC (value), khong dung nguyen van manh doc duoc tren Etsy (key).
  //
  // BANG QUY DOI MAU: nguon DUY NHAT, dung chung cho moi shop. Can doi quy doi cho tat ca shop thi
  // sua truc tiep o day, tang @version roi bam "Cap nhat" tren tung shop (khong con sua tren panel).
  // Key la ten (hoac to hop "A/B") XUAT HIEN TREN ETSY, khong phan biet hoa/thuong; value la ten
  // CHINH THUC se dien ra.
  const BI_DANH_MAU = {
    comfort_adult: { 'orange': 'Burnt Orange', 'yam/orange': 'Yam' },
    comfort_youth: { 'navy': 'True Navy', 'red': 'Ko có' },
    bella_adult: { 'dark heather': 'Dark Grey Heather', 'blue': 'Baby Blue', 'blossom/light pink': 'Pink', 'chambray/light blue': 'Light Blue', 'espresso/vintbrown': 'Vintage Brown' },
    bella_youth: { 'dark heather': 'Dark Grey Heather', 'blossom/light pink': 'Pink' },
    toddler: {
      'violet': 'Lavender',
      'dark heather': 'Vintage Smoke',
      'blue': 'Light Blue',
      'blossom/light pink': 'Pink',
      'pepper/dark heather': 'Vintage Smoke',
      'moss/military green': 'Military Green'
    },
    sweatshirt_hoodie: { 'blue': 'Light Blue', 'pink': 'Light Pink', 'forest': 'Forest Green' },
    // Ao Gildan (Adult + Youth, title chua "Gildan"): chi quy doi to hop, chua co bang mau chuan
    gildan: { 'ivory/natural': 'Natural', 'moss/military green': 'Military Green', 'pepper/dark heather': 'Dark Heather', 'forest': 'Forest Green', 'chambray/blue': 'Light Blue', 'blossom/pink': 'Light Pink' }
  };
  // Xac dinh loai ao tu "title" (phan chu cua "Style & Size", vd "Comfort-Adult Tee",
  // "Bella-Youth Tee", "Toddler Tee", "Sweatshirt-Adult", "Hoodie-Adult"...) de chon dung
  // bang mau + bang bi danh tuong ung. Tra ve null neu khong nhan ra loai ao nao ben duoi.
  function xacDinhBangMauTheoAo(title) {
    const t = (title || '').toLowerCase();
    // apDungMauDon dang mang = CHI cac mau don nay (khong co "/") moi duoc quy doi: Toddler chi 'violet' -> Lavender (them khoa vao mang neu can).
    if (t.includes('toddler')) return { mau: BANG_MAU_TODDLER, biDanh: BI_DANH_MAU.toddler, apDungMauDon: ['violet'] };
    if (t.includes('sweatshirt') || t.includes('hoodie')) {
      return { mau: BANG_MAU_SWEATSHIRT_HOODIE, biDanh: BI_DANH_MAU.sweatshirt_hoodie, apDungMauDon: true };
    }
    if (t.includes('comfort') && t.includes('youth')) {
      return { mau: BANG_MAU_COMFORT_YOUTH, biDanh: BI_DANH_MAU.comfort_youth, apDungMauDon: true };
    }
    if (t.includes('comfort') && t.includes('adult')) {
      return { mau: BANG_MAU_COMFORT_ADULT, biDanh: BI_DANH_MAU.comfort_adult };
    }
    if (t.includes('bella') && t.includes('youth')) {
      return { mau: BANG_MAU_BELLA_YOUTH, biDanh: BI_DANH_MAU.bella_youth };
    }
    if (t.includes('bella') && t.includes('adult')) {
      return { mau: BANG_MAU_BELLA_ADULT, biDanh: BI_DANH_MAU.bella_adult };
    }
    if (t.includes('gildan')) return { mau: [], biDanh: BI_DANH_MAU.gildan, apDungMauDon: true };
    return null;
  }

  // Chuan hoa: bo khoang trang dau/cuoi, ve chu thuong, VA don khoang trang quanh dau "/"
  // (vd "Blossom / Light Pink" -> "blossom/light pink") - can thiet de bi danh CA TO HOP nhieu
  // mau (xem ben duoi) so khop duoc du Etsy co chen khoang trang quanh dau "/" hay khong.
  function chuanHoaTenMau(s) {
    return String(s || '').trim().toLowerCase().replace(/\s*\/\s*/g, '/');
  }

  // Quy doi 1 chuoi Color (co the la mau ghep "A/B/C" hoac mau don) thanh mau THAT SU can
  // dien, bang cach so tung manh voi bang mau chuan (va bang bi danh) cua dung loai ao. Xem
  // giai thich o tren.
  function resolveColorForGarment(colorRaw, title) {
    if (!colorRaw) return colorRaw;
    const thongTinAo = xacDinhBangMauTheoAo(title);
    if (!thongTinAo) return colorRaw;
    const { mau: bangMau, biDanh } = thongTinAo;
    // Mau DON (khong co "/"): mac dinh giu nguyen; chi Sweatshirt/Hoodie va Comfort Youth (apDungMauDon) moi
    // quy doi theo bang bi danh (vd "Forest" -> "Forest Green", "Blue" -> "Light Blue").
    if (!colorRaw.includes('/')) {
      if (!thongTinAo.apDungMauDon) return colorRaw;
      const chuanDon = chuanHoaTenMau(colorRaw);
      // apDungMauDon la mang -> chi quy doi cac khoa co trong mang (vd Toddler chi 'violet'), cac mau don khac giu nguyen.
      if (Array.isArray(thongTinAo.apDungMauDon) && !thongTinAo.apDungMauDon.map(chuanHoaTenMau).includes(chuanDon)) return colorRaw;
      const khoaKhop = Object.keys(biDanh).find((k) => chuanHoaTenMau(k) === chuanDon);
      return khoaKhop !== undefined ? biDanh[khoaKhop] : colorRaw;
    }

    const biDanhChuanHoa = {};
    Object.keys(biDanh).forEach((k) => { biDanhChuanHoa[chuanHoaTenMau(k)] = biDanh[k]; });

    // Uu tien so bi danh cho CA CHUOI GOC truoc khi tach theo dau "/" - cho phep dinh nghia
    // rieng cho ca 1 to hop nhieu mau (vd "Blossom/Light Pink" -> "Pink"), khong chi tung
    // manh rieng le nhu ben duoi.
    const chuanCaChuoi = chuanHoaTenMau(colorRaw);
    if (biDanhChuanHoa[chuanCaChuoi] !== undefined) {
      return biDanhChuanHoa[chuanCaChuoi];
    }

    const boMauHopLe = new Set(bangMau.map(chuanHoaTenMau));
    const parts = colorRaw.split('/').map((s) => s.trim());
    const khop = [];
    parts.forEach((p) => {
      const chuan = chuanHoaTenMau(p);
      if (biDanhChuanHoa[chuan] !== undefined) {
        khop.push(biDanhChuanHoa[chuan]);
      } else if (boMauHopLe.has(chuan)) {
        khop.push(p);
      }
    });

    // Khong manh nao khop, hoac khop nhieu hon 1 manh (mo ho) -> giu nguyen chuoi goc.
    return khop.length === 1 ? khop[0] : colorRaw;
  }

  // ====== XAC DINH PHUONG PHAP IN (COT "PrintingMethod") ======
  // TU v3.11: LUON LA DTG cho moi san pham (khong phan biet title / quoc gia). Muon quay lai luat cu
  // (DTF mac dinh, chi DTG cho Comfort Youth / Bella Adult / don ngoai US) thi dat LUON_DTG = false.
  // Luat cu: Mac dinh moi san pham la DTF. La DTG neu roi vao 1 trong 2 truong hop:
  //   - Title la "Comfort Youth" hoac "Bella Adult" (theo tu khoa, khong phan biet hoa/thuong).
  //   - Don KHONG giao o United States (dia chi "country" khac "United States").
  // Neu 1 don co NHIEU san pham ma co IT NHAT 1 san pham la DTG, thi TAT CA san pham con
  // lai trong CUNG DON DO cung phai in DTG (xu ly rieng, xem ham apDungPhuongPhapInChungChoDon
  // ben duoi, ap dung SAU KHI da xac dinh tung san pham rieng le).
  const LUON_DTG = true;
  function xacDinhPhuongPhapInTheoTitle(title, country) {
    if (LUON_DTG) return 'DTG';
    const t = (title || '').toLowerCase();
    if (country && country.trim().toLowerCase() !== 'united states') return 'DTG';
    if (t.includes('comfort') && t.includes('youth')) return 'DTG';
    if (t.includes('bella') && t.includes('adult')) return 'DTG';
    return 'DTF';
  }

  // Neu bat ky san pham nao trong 1 don la DTG, ep TAT CA san pham cua don do thanh DTG.
  function apDungPhuongPhapInChungChoDon(items) {
    const coDTG = items.some((item) => item.printingMethod === 'DTG');
    if (coDTG) {
      items.forEach((item) => { item.printingMethod = 'DTG'; });
    }
  }

  // Doc truc tiep tu metadata @version cua chinh script (GM_info luon co san, khong can
  // khai bao @grant) de hien thi tren panel (ca luc thu nho) - tranh phai sua 2 cho moi
  // lan bump version. '2.12' chi la gia tri du phong neu vi ly do nao do GM_info khong co.
  const SCRIPT_VERSION = (typeof GM_info !== 'undefined' && GM_info.script && GM_info.script.version) || '3.4';

  // Link cai dat ban moi nhat tren GitHub (cung URL voi @updateURL/@downloadURL o dau file).
  // Mo link nay, Violentmonkey tu hien hop thoai Cai dat/Cap nhat kem so phien ban moi.
  const UPDATE_URL = 'https://raw.githubusercontent.com/tempohie-spec/etsy/main/etsy-order-earnings.user.js';

  // Luu vi tri + trang thai thu nho/mo rong cua panel
  const PANEL_STATE_KEY = 'etsy_scraper_panel_state_v1';
  // Trang thai Bat/Tat rieng cho tung nut Quet don (moi trinh duyet/profile = 1 account rieng),
  // de nguoi dung tu chan bot nut khong muon dung tren account do - luu lai qua GM_setValue nen
  // vAn con sau khi tai lai trang.
  const ENABLE_SCAN_EARNINGS_KEY = 'etsy_scraper_enable_scan_earnings_v1';
  const ENABLE_SCAN_ONLY_KEY = 'etsy_scraper_enable_scan_only_v1';

  // Sinh 1 so dien thoai ao ngau nhien (10 chu so), dung de dien vao cot "phone" cho cac
  // don o ngoai United States khi khong doc duoc so that tren trang - tranh o phone bi
  // trong khi in van don. Moi don se ra 1 so khac nhau (khong dung chung 1 so co dinh).
  function taoSoDienThoaiAo() {
    let soDienThoai = '';
    for (let i = 0; i < 10; i++) {
      soDienThoai += Math.floor(Math.random() * 10);
    }
    return soDienThoai;
  }

  // ====== SELECTOR PHUC VU LAY EARNINGS (chinh neu Etsy doi giao dien) ======
  const SEL = {
    // o input tim kiem don hang (dua vao aria-label "Search your orders") - chi dung cho
    // chuc nang "Lay Earnings theo danh sach ma don nhap tay"
    searchInput: 'input[aria-label="Search your orders"]',
    // dong chu "You earned $xx.xx on this order" -> lay so trong <span>
    earningsAmountSelector: 'span.wt-text-title-large',
    // tab "Earnings" trong bang order details - tim theo text vi class hay doi
    earningsTabText: 'Earnings',
  };

  const WAIT_TIMEOUT = 15000; // 15s cho moi buoc

  // ====== TIEN ICH CHUNG ======
  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  // ====== NHIP NGAU NHIEN (v3.37) ======
  // Nghi ngau nhien QUANH 1 muc trung binh (tbMs +- doLech): TONG thoi gian gan nhu y het nhip co dinh cu (toc do khong doi)
  // nhung khoang cach giua cac thao tac/request khong con deu tung ms nhu may. doLech nho (0.2) cho cac cho nghi de trang
  // "ve lai cho kip" (khong nen ngan hon nhieu), doLech 0.5 cho khoang nghi giua cac don.
  function nhipNgauNhien(tbMs, doLech = 0.5) {
    return Math.max(0, Math.round(tbMs * (1 - doLech + Math.random() * 2 * doLech)));
  }
  function sleepNhip(tbMs, doLech = 0.5) {
    return sleep(nhipNgauNhien(tbMs, doLech));
  }

  // ====== TU KHOA GIAO DIEN ETSY (v3.37) ======
  // Moi chu dung de tim nut/nhan tren giao dien Etsy gom vao 1 cho. Script doc giao dien TIENG ANH; neu Etsy doi chu (hoac
  // shop de ngon ngu khac) thi chi can sua/them o day. Moi muc la danh sach chu (viet thuong) duoc chap nhan.
  const CHU_GIAO_DIEN = {
    completeOrder: ['complete order'],
    updateProgress: ['update progress'],
    other: ['other'],
    cancel: ['cancel'],
    close: ['close'],
    paymentProcessing: ['payment processing'],
    earnings: ['earnings'],
    quantity: ['quantity'],
  };
  const chuGon = (v) => String(v || '').replace(/\s+/g, ' ').trim().toLowerCase();
  // Chu cua phan tu khop CHINH XAC 1 trong cac chu cua khoa.
  const khopChu = (chu, khoa) => CHU_GIAO_DIEN[khoa].includes(chuGon(chu));
  // Chu cua phan tu CO CHUA 1 trong cac chu cua khoa.
  const coChu = (chu, khoa) => CHU_GIAO_DIEN[khoa].some((c) => chuGon(chu).includes(c));

  // Ngon ngu giao dien Etsy dang dung (thuoc tinh lang cua trang). Khac tieng Anh thi cac chu tren se khong khop.
  function ngonNguEtsy() {
    return String(document.documentElement.getAttribute('lang') || '').trim().toLowerCase();
  }
  function canhBaoNgonNgu() {
    const ng = ngonNguEtsy();
    if (!ng || ng.startsWith('en')) return '';
    return `Etsy đang để ngôn ngữ "${ng}". Script đọc giao diện tiếng Anh: hãy đổi Etsy sang English (cuối trang Etsy > Language) để chạy đúng.`;
  }

  // Khi nguoi dung chuyen sang tab khac, trinh duyet LAM CHAM timer (>=1s/lan, co khi dong bang
  // han) va ngung ve/animation cua trang. Neu van tinh thoi gian cho nhu binh thuong thi
  // waitFor se bao Timeout oan (hoac doc nham so tien dang dung hinh) - nen: (1) khi tab an
  // thi KHONG kiem tra va KHONG tinh vao thoi gian cho, (2) neu giua 2 lan chay timer co khoang
  // trong bat thuong (>2.5s, do bi dong bang/may ngu) thi cung bu lai vao thoi gian cho.
  function waitFor(checkFn, timeout = WAIT_TIMEOUT, label = '') {
    return new Promise((resolve, reject) => {
      let start = Date.now();
      let lastTick = start;
      const interval = setInterval(() => {
        const now = Date.now();
        const gap = now - lastTick;
        lastTick = now;
        if (document.hidden || gap > 2500) start += gap;
        if (document.hidden) return;
        const result = checkFn();
        if (result) {
          clearInterval(interval);
          resolve(result);
        } else if (now - start > timeout) {
          clearInterval(interval);
          reject(new Error(label ? `Timeout cho phan tu: ${label}` : 'Timeout cho phan tu'));
        }
      }, 100);
    });
  }

  // Dung hang cho toi khi tab Etsy hien thi lai (neu dang bi an) - goi o dau moi don trong
  // vong lap lay Earnings de tam dung gon gang thay vi chay tiep luc trinh duyet dang bop
  // nghet tab an (de bi loi/Timeout), tu dong chay tiep ngay khi nguoi dung quay lai tab.
  function choTabHienThi() {
    if (!document.hidden) return Promise.resolve();
    hienThongBao('⏸ Tab Etsy đang bị ẩn — quay lại tab này để tiếp tục lấy Earnings...', '#F59E0B');
    return new Promise((resolve) => {
      const onVis = () => {
        if (document.hidden) return;
        document.removeEventListener('visibilitychange', onVis);
        resolve();
      };
      document.addEventListener('visibilitychange', onVis);
    });
  }

  // Lay thoi diem hien tai theo DUNG GIO VIET NAM (UTC+7, khong doi theo DST) BAT KE may
  // dang chay script dat mui gio he thong la gi (vd nhieu nguoi dung VPS/RDP dat o My de
  // chay Etsy, mui gio he thong khac hoan toan gio VN that). Date.now() la epoch UTC, khong
  // phu thuoc mui gio may, nen cong them 7 tieng roi doc bang cac ham getUTC* la ra dung
  // "gio tren dong ho" o Viet Nam, khong bi anh huong boi timezone cua may.
  function getVietnamNow() {
    return new Date(Date.now() + 7 * 60 * 60 * 1000);
  }

  // Ngay hien tai (theo gio Viet Nam co dinh), dinh dang dd/mm/yyyy
  function getTodayDateStr() {
    const d = getVietnamNow();
    const dd = String(d.getUTCDate()).padStart(2, '0');
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    const yyyy = d.getUTCFullYear();
    return `${dd}/${mm}/${yyyy}`;
  }

  // Ngay hien tai dang yyyy-mm-dd (dung cho ten file), cung theo gio Viet Nam co dinh.
  function getTodayFileDateStr() {
    const d = getVietnamNow();
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(d.getUTCDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  // Etsy co 2 dang duong dan anh:
  //   Dang "c" (thumbnail cache, co kich thuoc nhung trong duong dan):
  //     .../58864821/c/1360/1360/300/223/il/409428/7541359670/il_794xN...jpg
  //   Dang "r" (anh goc, khong bi cat):
  //     .../58786000/r/il/31255a/7649361332/il_794xN...jpg
  // Neu gap dang "c", doi "c" -> "r" va xoa doan kich thuoc nam giua
  // "c" va "il" (vd "1360/1360/300/223/") de ra dung dang "r/il/...".
  function fixCFormatUrl(src) {
    if (!src) return src;
    return src.replace(/\/c\/[\d/]+\/il\//, '/r/il/');
  }

  function toBigImage(src) {
    if (!src) return '';
    // Sua dang "c" -> "r" truoc (neu co)
    let fixed = fixCFormatUrl(src);
    // vd: .../il_75x75.7875320399_d5sm.jpg  ->  .../il_794xN.7875320399_d5sm.jpg
    return fixed.replace(/il_\d+x\d+/, 'il_794xN');
  }

  function getOrderNumber(link) {
    try {
      const url = new URL(link.href, location.origin);
      const oid = url.searchParams.get('order_id');
      if (oid) return oid.trim();
    } catch (e) { /* noop */ }
    return link.textContent.trim().replace(/^#/, '');
  }

  // Tim khung chua toan bo 1 don hang (bao gom ca link order + dia chi + san pham)
  function findOrderContainer(linkEl) {
    // Moi don hang tren trang duoc Etsy bao trong dung 1 khoi ".panel-body-row" rieng (xac
    // nhan qua DOM thuc te cua trang /your/orders). Dung khoi nay lam container CHINH vi no
    // luon khop dung 1 don, khong bao gio lan sang don khac.
    //
    // TRUOC DAY dung cach leo len toi 20 cap cha, tim khoi dau tien co ca "span.name" LAN
    // "img[alt]" ben trong - cach nay co the vo tinh leo qua luon khoi bao ngoai chua NHIEU
    // don cung luc (vi du gap 1 link ma don "mo coi" khong nam trong panel-body-row nao ca,
    // con sot lai trong DOM), khien du lieu cua nhieu don khac nhau bi gop chung vao 1 dong
    // va lap lai voi sai ma don. Neu khong tim thay ".panel-body-row" bao quanh link, BO QUA
    // link do luon (tra ve null) thay vi doan mo ho, de tranh gop nham du lieu.
    const khung = linkEl.closest(SEL_KHUNG_DON);
    if (khung) return khung;
    // v3.37: chi khi CA TRANG khong con khoi ".panel-body-row" nao (Etsy doi giao dien) moi dung cach du phong ben duoi;
    // con khoi do o noi khac tren trang thi link nay la link "mo coi" -> bo qua nhu truoc.
    if (document.querySelector(SEL_KHUNG_DON)) return null;
    return timKhungDonDuPhong(linkEl);
  }

  // Khoi bao 1 don hang (class Etsy dang dung). Doi o day neu Etsy doi ten class.
  const SEL_KHUNG_DON = '.panel-body-row';

  // Du phong khi trang khong con ".panel-body-row": leo len tu link ma don, lay khoi CAO NHAT van chi chua DUNG 1 ma don
  // (dung lai ngay truoc khoi chua link cua don khac, nen khong bao gio gop 2 don) va co dia chi (span.name) hoac san pham
  // (.flag). Moi lan dung cach nay deu duoc dem de bao "Etsy da doi giao dien" sau khi quet.
  let soKhungDuPhong = 0;
  function timKhungDonDuPhong(linkEl) {
    const ma = getOrderNumber(linkEl);
    if (!ma) return null;
    let tot = null;
    for (let el = linkEl.parentElement; el && el !== document.body; el = el.parentElement) {
      const cacMa = new Set(
        Array.from(el.querySelectorAll('a[href*="order_id="]')).map((a) => getOrderNumber(a)).filter(Boolean)
      );
      if (cacMa.size > 1 || (cacMa.size === 1 && !cacMa.has(ma))) break;
      if (el.querySelector('span.name, .flag')) tot = el;
    }
    if (tot) soKhungDuPhong++;
    return tot;
  }

  // ====== TU DONG CHUYEN CHU KHONG PHAI LATIN SANG LATIN (name/address1/address2/city/state) ======
  // Khong dung thu vien ngoai (CDN) cho phan nay - lich su du an tung gap loi "XLSX is not
  // defined" khi CDN ngoai bi chan/loi mang, nen tu viet 1 bo chuyen doi gon nhe ngay trong
  // script, khong phu thuoc mang. Do la PHIEN AM GAN DUNG (unidecode-style), KHONG phai chuan
  // phien am chinh thuc cua tung ngon ngu (vd khong phai chuan Pinyin co dau thanh).
  //
  // Buoc 1: NFD + bo dau to hop -> xu ly duoc HAU HET chu Latin co dau (Viet, Phap, Tay Ban
  // Nha, Duc, Ba Lan, Sec...): é -> e, ñ -> n, ệ -> e... Day la thao tac AN TOAN, KHONG can
  // danh dau de kiem tra lai (van la chu Latin, chi mat dau).
  // Buoc 2: bang rieng cho vai chu Latin DAC BIET khong tach duoc bang NFD (khong o dang to hop).
  // Buoc 3+: bang chuyen doi cho CAC BO CHU KHONG PHAI LATIN (Cyrillic, Hy Lap, Han Quoc,
  // A Rap, Do Thai...). Nhung dong nay MOI CAN danh dau de nguoi dung kiem tra lai, vi day la
  // chuyen doi CO MAT MAT thong tin that su (khac chu viet).
  const BANG_LATIN_DAC_BIET = {
    'đ': 'd', 'Đ': 'D', 'ı': 'i', 'İ': 'I', 'ğ': 'g', 'Ğ': 'G', 'ş': 's', 'Ş': 'S',
    'ß': 'ss', 'œ': 'oe', 'Œ': 'OE', 'æ': 'ae', 'Æ': 'AE', 'ø': 'o', 'Ø': 'O',
    'ł': 'l', 'Ł': 'L', 'ð': 'd', 'Ð': 'D', 'þ': 'th', 'Þ': 'Th'
  };

  const BANG_CYRILLIC = {
    'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd', 'е': 'e', 'ё': 'e', 'ж': 'zh',
    'з': 'z', 'и': 'i', 'й': 'i', 'к': 'k', 'л': 'l', 'м': 'm', 'н': 'n', 'о': 'o',
    'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u', 'ф': 'f', 'х': 'kh', 'ц': 'ts',
    'ч': 'ch', 'ш': 'sh', 'щ': 'shch', 'ъ': '', 'ы': 'y', 'ь': '', 'э': 'e', 'ю': 'iu',
    'я': 'ia', 'і': 'i', 'ї': 'i', 'є': 'ie', 'ґ': 'g'
  };

  const BANG_GREEK = {
    'α': 'a', 'β': 'v', 'γ': 'g', 'δ': 'd', 'ε': 'e', 'ζ': 'z', 'η': 'i', 'θ': 'th',
    'ι': 'i', 'κ': 'k', 'λ': 'l', 'μ': 'm', 'ν': 'n', 'ξ': 'x', 'ο': 'o', 'π': 'p',
    'ρ': 'r', 'σ': 's', 'ς': 's', 'τ': 't', 'υ': 'y', 'φ': 'f', 'χ': 'ch', 'ψ': 'ps',
    'ω': 'o'
  };

  // Bang chu cai + nguyen am A Rap (rat gan dung, khong the hien day du dau nguyen am ngan).
  const BANG_ARABIC = {
    'ا': 'a', 'ب': 'b', 'ت': 't', 'ث': 'th', 'ج': 'j', 'ح': 'h', 'خ': 'kh', 'د': 'd',
    'ذ': 'dh', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'd', 'ط': 't',
    'ظ': 'z', 'ع': 'a', 'غ': 'gh', 'ف': 'f', 'ق': 'q', 'ك': 'k', 'ل': 'l', 'م': 'm',
    'ن': 'n', 'ه': 'h', 'و': 'w', 'ي': 'y', 'ء': '', 'ة': 'h', 'ى': 'a'
  };

  const BANG_HEBREW = {
    'א': 'a', 'ב': 'v', 'ג': 'g', 'ד': 'd', 'ה': 'h', 'ו': 'v', 'ז': 'z', 'ח': 'ch',
    'ט': 't', 'י': 'y', 'כ': 'k', 'ך': 'k', 'ל': 'l', 'מ': 'm', 'ם': 'm', 'נ': 'n',
    'ן': 'n', 'ס': 's', 'ע': 'a', 'פ': 'p', 'ף': 'f', 'צ': 'tz', 'ץ': 'tz', 'ק': 'k',
    'ר': 'r', 'ש': 'sh', 'ת': 't'
  };

  // Chu cai dau/giua/cuoi cua tieng Han Quoc (Hangul) - dung dung cong thuc giai ma Unicode
  // chinh thuc (khong can bang du lieu lon: 1 ky tu Hangul = (dau*21 + giua)*28 + cuoi + AC00).
  const HANGUL_DAU = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'];
  const HANGUL_GIUA = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'yi', 'i'];
  const HANGUL_CUOI = ['', 'g', 'kk', 'gs', 'n', 'nj', 'nh', 'd', 'l', 'lg', 'lm', 'lb', 'ls', 'lt', 'lp', 'lh', 'm', 'b', 'bs', 's', 'ss', 'ng', 'j', 'ch', 'k', 't', 'p', 'h'];

  function chuyenBangKyTu(str, bang) {
    let out = '';
    for (const ch of str) {
      const thay = bang[ch] !== undefined ? bang[ch] : bang[ch.toLowerCase()];
      if (thay === undefined) { out += ch; continue; }
      // Giu hoa/thuong theo ky tu goc khi bang chi co dang chu thuong.
      out += (ch === ch.toUpperCase() && ch !== ch.toLowerCase() && bang[ch] === undefined)
        ? thay.charAt(0).toUpperCase() + thay.slice(1)
        : thay;
    }
    return out;
  }

  function chuyenHangul(str) {
    let out = '';
    for (const ch of str) {
      const code = ch.codePointAt(0);
      if (code >= 0xac00 && code <= 0xd7a3) {
        const off = code - 0xac00;
        const cuoi = off % 28;
        const giua = ((off - cuoi) / 28) % 21;
        const dau = (((off - cuoi) / 28) - giua) / 21;
        out += HANGUL_DAU[dau] + HANGUL_GIUA[giua] + HANGUL_CUOI[cuoi];
      } else {
        out += ch;
      }
    }
    return out;
  }

  // Nhung khoi Unicode KHONG phai chu Latin - co ky tu nao roi vao day thi coi la "can kiem
  // tra lai" (Hy Lap, Cyrillic, Armenia, Georgia, Do Thai, A Rap, Devanagari, Thai, Hangul
  // (roi + ghep van), Katakana/Hiragana, chu Han...).
  const VUNG_KHONG_LATIN = /[\u0370-\u03FF\u0400-\u052F\u0530-\u058F\u0590-\u05FF\u0600-\u06FF\u0700-\u074F\u0900-\u097F\u0E00-\u0E7F\u10A0-\u10FF\u1100-\u11FF\u3040-\u30FF\u3130-\u318F\uAC00-\uD7A3\u3400-\u9FFF\uF900-\uFAFF]/;

  // Chuyen 1 chuoi ve Latin: bo dau chu Latin (an toan, khong danh dau) + doi cac bo chu khac
  // (Cyrillic/Hy Lap/Han Quoc/A Rap/Do Thai...) sang Latin gan dung (CAN danh dau kiem tra lai).
  // Tra ve { ketQua, canKiemTra } - canKiemTra = true neu chuoi GOC co chua ky tu khong phai Latin.
  function chuyenSangLatin(str) {
    if (!str) return { ketQua: str, canKiemTra: false };
    const canKiemTra = VUNG_KHONG_LATIN.test(str);

    // Chuyen Hangul TRUOC buoc NFD ben duoi: 1 ky tu Hangul da ghep san se bi NFD TACH
    // thanh cac chu cai roi (Jamo) - neu lam sau, chuyenHangul() se khong con nhan ra
    // duoc dang ky tu Hangul da ghep nua (bo qua nham, khong chuyen duoc).
    let s = chuyenHangul(str);
    s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    s = s.replace(/[đĐıİğĞşŞßœŒæÆøØłŁðÐþÞ]/g, (c) => BANG_LATIN_DAC_BIET[c] || c);
    s = chuyenBangKyTu(s, BANG_CYRILLIC);
    s = chuyenBangKyTu(s, BANG_GREEK);
    s = chuyenBangKyTu(s, BANG_ARABIC);
    s = chuyenBangKyTu(s, BANG_HEBREW);

    return { ketQua: s, canKiemTra };
  }

  // Danh sach cac truong (theo don) da bi chuyen sang Latin va CAN NGUOI DUNG KIEM TRA LAI -
  // duoc reset moi lan quet, dung de bao cao tong ket sau khi quet xong (xem scanAndExport).
  let danhSachCanKiemTraLatin = [];

  // Don dang "Payment Processing" (Etsy chua xu ly xong thanh toan, chua nen gui/in): KHONG xuat, ma don duoc
  // gom lai o day de bao cho nguoi dung (reset moi lan quet).
  let donPaymentProcessing = [];

  // Don co ghi chu (Buyer note cua khach / Private note cua minh): ghi chu duoc them vao o Personalization (xuong dong,
  // co nhan) va ma don duoc gom o day de bao sau khi xuat: [{ ma, loai: ['Private note', 'Buyer note'] }] (reset moi lan quet).
  let donCoGhiChu = [];

  // Earnings BAT THUONG: don Etsy chi co gia tri 0-1000$ nhung khi co refund Etsy co the tra so AM hoac RAT LON (hang trieu $). Van dien so do vao file
  // nhung gom ma don lai de bao cho nguoi dung kiem tra (reset moi lan lay Earnings).
  const EARNINGS_TOI_DA = 1000;
  let earningsBatThuong = []; // [{ ma, giaTri }]
  function laEarningsBatThuong(giaTri) {
    const n = Number(giaTri);
    return String(giaTri).trim() !== '' && Number.isFinite(n) && (n < 0 || n > EARNINGS_TOI_DA);
  }
  // Ma don Etsy hop le chi gom chu so (vd 4273360170); ma co hau to chu cai (12345678901a) hay ky tu la thi khong lay duoc Earnings.
  const laMaDonEtsyHopLe = (ma) => /^\d{8,}$/.test(String(ma).trim());

  // Nhieu don KHAC MA cung giao 1 dia chi giong het trong cung 1 lan xuat (thuong la khach dat tach don): [{ ma: [..], ten: [..], diaChi }]
  let donTrungDiaChi = [];
  const chuanDiaChi = (v) => String(v || '').replace(/\s+/g, ' ').trim().toLowerCase();
  function tinhDonTrungDiaChi(ds) {
    const nhom = new Map();
    ds.forEach((d) => {
      if (!d.khoa) return;
      if (!nhom.has(d.khoa)) nhom.set(d.khoa, { ma: [], ten: [], diaChi: d.diaChi });
      const g = nhom.get(d.khoa);
      if (!g.ma.includes(d.ma)) { g.ma.push(d.ma); g.ten.push(d.ten); }
    });
    return Array.from(nhom.values()).filter((g) => g.ma.length >= 2);
  }

  // Doc 1 ghi chu cua don: khoi co data-tooltip="Buyer note" / "Private note" nam trong .flag cua ghi chu, noi dung o
  // .flag-body ben canh. Ghi chu nhieu dong (Private note "Chill\nAsh\nSaltwater") duoc gop thanh 1 dong cach nhau 1 dau cach.
  function docGhiChuDon(container, tooltip) {
    const icon = container.querySelector(`[data-tooltip="${tooltip}"]`);
    if (!icon) return '';
    const flag = icon.closest('.flag');
    const body = flag ? Array.from(flag.children).find((el) => el.classList.contains('flag-body')) : null;
    if (!body) return '';
    return body.textContent.split(/\r?\n/).map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' ');
  }

  // Trang thai hien o nhan "Payment Processing" (span#payment-status-msg / nut popover cung ten) ngay trong khoi don.
  function dangPaymentProcessing(container) {
    return Array.from(container.querySelectorAll('[id="payment-status-msg"], span.strong, button.strong')).some(
      (el) => khopChu(el.textContent, 'paymentProcessing')
    );
  }

  // Ap dung chuyenSangLatin cho 1 truong dia chi, ghi lai vao danhSachCanKiemTraLatin neu
  // can kiem tra, roi tra ve gia tri Latin de dien vao o tuong ung.
  function chuanHoaTruongDiaChi(orderNumber, tenTruong, giaTri) {
    if (!giaTri) return giaTri;
    const { ketQua, canKiemTra } = chuyenSangLatin(giaTri);
    if (canKiemTra) {
      danhSachCanKiemTraLatin.push({ orderNumber, tenTruong, giaTriGoc: giaTri, giaTriMoi: ketQua });
    }
    return ketQua;
  }

  function extractAddress(container) {
    const q = (sel) => {
      const el = container.querySelector(sel);
      return el ? el.textContent.trim() : '';
    };

    const emailLink = container.querySelector('a[href^="mailto:"]');
    const email = emailLink
      ? emailLink.getAttribute('href').replace(/^mailto:/i, '').split('?')[0].trim()
      : '';

    const country = q('span.country-name');
    // CHUA CHAC CHAN: chua co vi du HTML co so dien thoai.
    // Tam thoi thu vai class pho bien, ban kiem tra lai giup minh.
    let phone = q('span.phone') || q('.phone-number') || q('[class*="phone"]');
    // Xoa dau "+" (dau ma quoc gia) trong so dien thoai, vd "+1 234-567-8900" -> "1 234-567-8900"
    phone = phone.replace(/\+/g, '');

    // Don o ngoai United States ma chua doc duoc so dien thoai that -> tu dien so ao,
    // vi mot so noi (vd dich vu in van don) yeu cau o phone khong duoc de trong.
    if (!phone && country && country.trim().toLowerCase() !== 'united states') {
      phone = taoSoDienThoaiAo();
    }

    const city = q('span.city');
    // Neu khong co state (mot so nuoc ngoai United States khong co khai niem "state"),
    // dien tam city vao cot state de o do khong bi bo trong.
    const state = q('span.state') || city;

    return {
      name: q('span.name'),
      address1: q('span.first-line'),
      address2: q('span.second-line'),
      city,
      state,
      postalCode: q('span.zip'),
      country,
      phone,
      email
    };
  }

  // Lay danh sach gia tri theo nhan (label) dang: <span>Quantity</span><span class="strong">1</span>
  // Gia tri co the nhieu dong (vd Personalization "1. Dad - Charizard\n2. Kid 1 - Charmeleon"): moi dong
  // duoc trim, bo dong trong, noi bang " | " de ra 1 dong gon (xuong dong lam le cot khi dan vao Sheet).
  function layGiaTriGon(el) {
    return el.textContent
      .split(/\r?\n/)
      .map((x) => x.replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .join(' | ');
  }

  // Nhan + gia tri co the la <span>..</span><span class="strong"> HOAC (voi 1 so tuy chon, vd
  // Personalization nhieu dong) <div class="text-gray-lighter">..</div><div class="pre-wrap strong">..</div>.
  function getLabelValues(container, labelText) {
    const els = Array.from(container.querySelectorAll('span, div.text-gray-lighter'));
    const values = [];
    els.forEach((el) => {
      if (el.textContent.trim() === labelText) {
        const strong = el.parentElement
          ? el.parentElement.querySelector('span.strong') || el.parentElement.querySelector('.strong')
          : null;
        if (strong && strong !== el) values.push(layGiaTriGon(strong));
      }
    });
    return values;
  }

  // Etsy co the hien thi nhan la "Style & Size" HOAC chi "Size" (khi listing
  // khong co tuy chon Style). Thu ca hai, uu tien "Style & Size" neu co.
  function getStyleSizeValues(container) {
    const styleAndSize = getLabelValues(container, 'Style & Size');
    if (styleAndSize.length) return styleAndSize;
    return getLabelValues(container, 'Size');
  }

  // Cac nhan CO DINH cua 1 san pham (da duoc doc rieng vao cot Quantity/size/color). Moi dong
  // "nhan + gia tri" KHAC cua san pham (vd "Personalization", "Outline Section", "Primary
  // Color"... - ten do tung listing tu dat) deu la tuy chon ca nhan hoa cua khach.
  const NHAN_SAN_PHAM_CO_DINH = new Set(['quantity', 'style & size', 'size', 'color']);

  // Lay GIA TRI cua moi dong tuy chon ca nhan hoa trong 1 khoi san pham, bat ke ten nhan la gi.
  // Truoc day chi doc dung nhan "Personalization" nen cac don dung ten khac (vd "Outline Section:
  // Minnie (with bow)") bi bo trong cot Personalization.
  function getPersonalizationValues(flagEl) {
    const out = [];
    flagEl.querySelectorAll('span.strong').forEach((strong) => {
      const cha = strong.parentElement;
      if (!cha) return;
      const nhanEl = Array.from(cha.children).find(
        (el) => el !== strong && el.tagName === 'SPAN' && !el.classList.contains('strong')
      );
      const nhan = nhanEl ? nhanEl.textContent.trim() : '';
      if (!nhan || NHAN_SAN_PHAM_CO_DINH.has(nhan.toLowerCase())) return;
      const giaTri = layGiaTriGon(strong);
      if (giaTri) out.push(giaTri);
    });
    // Kieu DOM bang <div>: <div class="text-gray-lighter">Nhan</div><div class="pre-wrap strong">Gia tri nhieu dong</div>
    flagEl.querySelectorAll('div.text-gray-lighter').forEach((nhanEl) => {
      const nhan = nhanEl.textContent.trim();
      if (!nhan || NHAN_SAN_PHAM_CO_DINH.has(nhan.toLowerCase())) return;
      const cha = nhanEl.parentElement;
      const strong = cha ? cha.querySelector('.strong') : null;
      if (!strong || strong === nhanEl) return;
      const giaTri = layGiaTriGon(strong);
      if (giaTri && !out.includes(giaTri)) out.push(giaTri);
    });
    // Du phong: cach cu doc dung nhan "Personalization" (phong khi DOM nhan/gia tri long khac).
    getLabelValues(flagEl, 'Personalization').forEach((v) => {
      if (!out.includes(v)) out.push(v);
    });
    return out;
  }

  // Ghep 1 chuoi "Style & Size" thanh { title, size }, vd "Comfort-Adult Tee L" -> title "Comfort-Adult Tee", size "L"
  function splitStyleSize(styleSize) {
    const parts = (styleSize || '').trim().split(/\s+/).filter(Boolean);
    const size = parts.length ? parts[parts.length - 1] : '';
    const title = parts.length > 1 ? parts.slice(0, -1).join(' ') : '';
    return { title, size };
  }

  function extractLineItems(container) {
    // Moi san pham trong don nam trong 1 khoi ".flag" RIENG cua no (anh + Quantity +
    // Style & Size + Color + Personalization cua rieng san pham do). Phai lay anh/nhan
    // THEO TUNG KHOI ".flag" nay, KHONG duoc gom het anh ca don lai roi loai trung theo
    // URL - vi 2 san pham KHAC NHAU (vd 1 mau thuong + 1 mau "Vintage" cua cung listing)
    // co the dung CHUNG 1 URL anh mockup; loai trung se lam mat bot 1 anh va lam lech
    // vi tri img[i] so voi san pham thu i (vd don co 4 san pham nhung chi con 2 URL anh
    // sau khi loai trung -> san pham thu 4 se bi fallback nham ve img[0] thay vi dung anh).
    // Loc bot cac phan tu ".flag" khong phai san pham (vd flag avatar/note cua nguoi mua,
    // icon co quoc gia... dung chung class "flag" o cho khac trong don hang) - chi giu lai
    // khoi co ANH ("flag-img") VA co nhan "Quantity" rieng cua no. "Quantity" la dau hieu
    // dang tin cay nhat de xac dinh day THAT SU la 1 san pham (khong phai chi can co anh +
    // 1 "strong" bat ky, vi cac khoi khac cung co the co "strong" ma khong phai san pham,
    // gay ra 1 dong "ma" thua o dau moi don voi title/color/size/quantity deu trong).
    //
    // QUAN TRONG: khoi ".flag" NGOAI CUNG cua ca dong don hang (bao quanh o checkbox chon
    // don) cung co "flag-img" (chinh la o checkbox) VA cung "chua" it nhat 1 nhan Quantity o
    // dau do rat sau ben trong no (vi no bao luon ca cac san pham that su) - neu khong loc
    // tiep, khoi bao ngoai nay bi tinh nham la 1 "san pham" nua, lay du lieu cua SAN PHAM DAU
    // TIEN tim thay ben trong -> lam sai lech: san pham dau tien cua moi don bi nhan doi.
    // San pham THAT SU luon la khoi ".flag" o SAU NHAT (khong con chua ".flag" nao khac ben
    // trong no), nen loai bo het cac khoi ".flag" nao co long 1 khoi ".flag" con khac.
    const flagEls = Array.from(container.querySelectorAll('.flag')).filter(
      (el) => el.querySelector('.flag-img') && getLabelValues(el, 'Quantity').length > 0 && !el.querySelector('.flag')
    );

    if (flagEls.length > 0) {
      return flagEls.map((flagEl) => {
        const img = flagEl.querySelector('.flag-img img[alt], img[alt][src*="etsystatic"]');
        const quantity = getLabelValues(flagEl, 'Quantity')[0] || '';
        const styleSize = getStyleSizeValues(flagEl)[0] || '';
        const { title, size } = splitStyleSize(styleSize);
        const color = resolveColorForGarment(getLabelValues(flagEl, 'Color')[0] || '', title);
        // Nhieu tuy chon ca nhan hoa trong cung 1 san pham thi noi bang " | ".
        const personalization = getPersonalizationValues(flagEl).join(' | ');
        // Personalization xuat ra cot rieng ("Personalization"), khong ghep vao title.

        return {
          mockUpFront: img ? toBigImage(img.getAttribute('src')) : '',
          title,
          size,
          quantity,
          color,
          personalization
        };
      });
    }

    // Du phong: khong tim thay khoi ".flag" nao (gap DOM khac ban thuong thay), quay ve
    // cach cu la doc cac nhan Quantity/Style & Size/Color/Personalization o cap ca don
    // hang. Cach nay co the bi lech anh khi nhieu san pham dung chung 1 URL anh (xem
    // giai thich o tren) nhung van dung neu tung don chi co dung 1 san pham.
    const imgs = Array.from(
      container.querySelectorAll('.flag-img img[alt], img[alt][src*="etsystatic"]')
    );
    const uniqueImgs = [];
    const seenSrc = new Set();
    imgs.forEach((img) => {
      const src = img.getAttribute('src');
      if (src && !seenSrc.has(src)) {
        seenSrc.add(src);
        uniqueImgs.push(img);
      }
    });

    const quantities = getLabelValues(container, 'Quantity');
    const styleSizes = getStyleSizeValues(container);
    const colors = getLabelValues(container, 'Color');
    const personalizations = getLabelValues(container, 'Personalization');

    // So san pham that su = so the "Quantity" (moi san pham co 1 the Quantity
    // rieng), day la nguon dang tin cay nhat, khong phu thuoc vao anh.
    const count = Math.max(quantities.length, styleSizes.length, 1);
    const items = [];

    for (let i = 0; i < count; i++) {
      const img = uniqueImgs[i] || uniqueImgs[0];
      const { title, size } = splitStyleSize(styleSizes[i] || styleSizes[0] || '');
      const personalization = personalizations[i] || '';

      items.push({
        mockUpFront: img ? toBigImage(img.getAttribute('src')) : '',
        title,
        size,
        quantity: quantities[i] || quantities[0] || '',
        color: resolveColorForGarment(colors[i] || colors[0] || '', title),
        personalization
      });
    }
    return items;
  }

  function extractOrdersFromPage() {
    // Reset danh sach can kiem tra lai (chu khong phai Latin) truoc moi lan quet moi.
    danhSachCanKiemTraLatin = [];
    donPaymentProcessing = [];
    donCoGhiChu = [];
    donThieuDuLieu = [];
    soKhungDuPhong = 0;
    const dsDiaChiDon = []; // dia chi tung don (moi don 1 muc) de tim don trung dia chi

    const orderLinks = Array.from(
      document.querySelectorAll('a[href*="/your/orders/sold"]')
    ).filter((a) => {
      const txt = a.textContent.trim();
      return /^#?\d+$/.test(txt) || /order_id=/.test(a.href);
    });

    const seenContainers = new Set();
    const results = [];
    const today = getTodayDateStr();

    thongKeQuet = { soLink: orderLinks.length, soDon: 0, soKhungDuPhong: 0, khongDiaChi: 0, khongSanPham: 0 };

    orderLinks.forEach((link) => {
      const container = findOrderContainer(link);
      if (!container || seenContainers.has(container)) return;
      seenContainers.add(container);
      thongKeQuet.soDon++;

      const orderNumber = getOrderNumber(link);
      if (dangPaymentProcessing(container)) {
        if (!donPaymentProcessing.includes(orderNumber)) donPaymentProcessing.push(orderNumber);
        return; // khong xuat don dang Payment Processing
      }
      // Ghi chu cua ca don -> them vao Personalization cua MOI dong cua don (moi ghi chu 1 dong, co nhan).
      const ghiChuBuyer = docGhiChuDon(container, 'Buyer note');
      const ghiChuPrivate = docGhiChuDon(container, 'Private note');
      const dongGhiChu = [];
      if (ghiChuBuyer) dongGhiChu.push(`Buyer note: ${ghiChuBuyer}`);
      if (ghiChuPrivate) dongGhiChu.push(`Private note: ${ghiChuPrivate}`);
      if (dongGhiChu.length) {
        donCoGhiChu.push({ ma: orderNumber, loai: [ghiChuPrivate ? 'Private note' : null, ghiChuBuyer ? 'Buyer note' : null].filter(Boolean) });
      }
      const addr = extractAddress(container);
      // Chuyen sang Latin cac truong dia chi co the co chu khong phai Latin (ten nguoi mua o
      // Nga, Hy Lap, Han Quoc, A Rap...) - xem chuyenSangLatin() o tren. Truong nao thuc su
      // can kiem tra lai duoc ghi vao danhSachCanKiemTraLatin de bao cao sau khi quet xong.
      addr.name = chuanHoaTruongDiaChi(orderNumber, 'name', addr.name);
      addr.address1 = chuanHoaTruongDiaChi(orderNumber, 'address1', addr.address1);
      addr.address2 = chuanHoaTruongDiaChi(orderNumber, 'address2', addr.address2);
      addr.city = chuanHoaTruongDiaChi(orderNumber, 'city', addr.city);
      addr.state = chuanHoaTruongDiaChi(orderNumber, 'state', addr.state);
      // Dia chi dung de phat hien don trung: gom dia chi 1,2, thanh pho, bang, ma buu dien, quoc gia (khong tinh ten).
      const cacTruong = [addr.address1, addr.address2, addr.city, addr.state, addr.postalCode, addr.country];
      dsDiaChiDon.push({
        ma: orderNumber,
        ten: addr.name,
        khoa: cacTruong.some((v) => String(v || '').trim()) && addr.address1 ? cacTruong.map(chuanDiaChi).join('|') : '',
        diaChi: cacTruong.filter((v) => String(v || '').trim()).join(', '),
      });
      const items = extractLineItems(container);
      ghiDonThieuDuLieu(orderNumber, addr, items);

      // Xac dinh phuong phap in TUNG san pham truoc, roi ep CA DON ve DTG neu co it nhat
      // 1 san pham la DTG (xem giai thich o ham apDungPhuongPhapInChungChoDon).
      items.forEach((item) => {
        item.printingMethod = xacDinhPhuongPhapInTheoTitle(item.title, addr.country);
      });
      apDungPhuongPhapInChungChoDon(items);

      items.forEach((item) => {
        results.push({
          PrintingMethod: item.printingMethod,
          Account: '',
          orderNumber,
          mockUpFront: item.mockUpFront,
          Image: '',
          designFront: '',
          designBack: '',
          title: item.title,
          color: item.color,
          size: item.size,
          quantity: item.quantity,
          Personalization: [item.personalization].concat(dongGhiChu).filter(Boolean).join('\n'),
          ' ': '', // cot trong ben phai "Personalization"
          name: addr.name,
          address1: addr.address1,
          address2: addr.address2,
          city: addr.city,
          state: addr.state,
          postalCode: addr.postalCode,
          country: addr.country,
          phone: addr.phone,
          email: addr.email,
          'Date Fulfil': today,
          Earnings: ''
        });
      });
    });

    donTrungDiaChi = tinhDonTrungDiaChi(dsDiaChiDon);
    thongKeQuet.soKhungDuPhong = soKhungDuPhong;
    return results;
  }

  // ====== KIEM TRA DU LIEU / GIAO DIEN SAU KHI QUET (v3.37) ======
  // Moi don thieu truong quan trong duoc ghi lai de bao 1 bang rieng, thay vi im lang de trong o trong file Excel.
  let donThieuDuLieu = []; // [{ ma, thieu: ['tên', ...] }]
  let thongKeQuet = { soLink: 0, soDon: 0, soKhungDuPhong: 0, khongDiaChi: 0, khongSanPham: 0 };

  function ghiDonThieuDuLieu(ma, addr, items) {
    const thieu = [];
    if (!addr.name) thieu.push('tên');
    if (!addr.address1) thieu.push('địa chỉ');
    if (!addr.country) thieu.push('quốc gia');
    const coSanPham = items.some((it) => it.title || it.quantity);
    if (!coSanPham) thieu.push('sản phẩm');
    else {
      if (items.some((it) => !it.quantity)) thieu.push('số lượng');
      if (items.some((it) => !it.mockUpFront)) thieu.push('ảnh');
    }
    if (!addr.name && !addr.address1) thongKeQuet.khongDiaChi++;
    if (!coSanPham) thongKeQuet.khongSanPham++;
    if (thieu.length) donThieuDuLieu.push({ ma, thieu });
  }

  // Loi giao dien NANG (khong nen xuat file): tra ve chuoi mo ta, khong co thi ''. Chay ngay sau khi doc trang, TRUOC khi lay
  // Earnings, de dung som thay vi mat ca luot roi moi thay file trong.
  function loiGiaoDienSauQuet(tk) {
    const ngonNgu = canhBaoNgonNgu();
    if (tk.soLink > 0 && tk.soDon === 0) {
      return `Etsy có thể đã đổi giao diện: thấy ${tk.soLink} mã đơn nhưng không thấy khung đơn hàng (${SEL_KHUNG_DON}).` + (ngonNgu ? ' ' + ngonNgu : '');
    }
    if (tk.soDon >= 2 && tk.khongDiaChi === tk.soDon) {
      return `Etsy có thể đã đổi giao diện: không đọc được tên/địa chỉ của đơn nào (span.name, span.first-line).` + (ngonNgu ? ' ' + ngonNgu : '');
    }
    if (tk.soDon >= 2 && tk.khongSanPham === tk.soDon) {
      return `Etsy có thể đã đổi giao diện: không đọc được sản phẩm của đơn nào (khối .flag / nhãn "Quantity").` + (ngonNgu ? ' ' + ngonNgu : '');
    }
    return '';
  }

  // Canh bao NHE (van xuat file): dang dung cach du phong / ngon ngu khac tieng Anh.
  function canhBaoGiaoDienSauQuet(tk) {
    const ds = [];
    if (tk.soKhungDuPhong > 0) ds.push(`Không thấy khung đơn ${SEL_KHUNG_DON}, đã dùng cách dự phòng cho ${tk.soKhungDuPhong} đơn (Etsy có thể đã đổi giao diện, kiểm tra kỹ file).`);
    const ngonNgu = canhBaoNgonNgu();
    if (ngonNgu) ds.push(ngonNgu);
    return ds;
  }

  // Thay dau "-" bang khoang trang trong title, vd "Comfort-Youth" -> "Comfort Youth"
  // Va bo chu "Tee" (dung rieng le HOAC dinh lien vao cuoi 1 tu, vd "AdultTee"),
  // vi du: "Comfort-Adult Tee" -> "Comfort Adult", "Comfort-AdultTee" -> "Comfort Adult"
  function cleanTitleForExport(title) {
    if (!title) return title;
    let out = title.replace(/-/g, ' ');
    // Bo "Tee" khi dinh lien ngay sau 1 chu cai khac (khong co khoang trang truoc no),
    // vd "AdultTee" -> "Adult". Giu lai chu cai ngay truoc "Tee".
    out = out.replace(/([a-zA-Z])Tee(?=[^a-zA-Z]|$)/gi, '$1');
    // Bo tu "Tee" dung rieng le (khong dinh lien voi chu khac, khong phan biet hoa/thuong)
    out = out.replace(/\bTee\b/gi, '');
    // Don lai khoang trang thua do bo chu "Tee" de lai
    out = out.replace(/\s+/g, ' ').trim();
    return out;
  }

  // Cac size dang khoang (vd size tre em "5-6T", "7-8T") dung dau "-" tren Etsy, nhung
  // muon xuat ra Excel dang "5/6T", "7/8T" (doi dau "-" thanh "/"). Chi ap dung cho dung
  // dinh dang so-so+chu (khong dung cham vao cac size khac nhu "S", "M", "XL"...).
  function cleanSizeForExport(size) {
    if (!size) return size;
    return size.replace(/^(\d+)-(\d+)([A-Za-z]*)$/, '$1/$2$3');
  }

  // Ao Gildan Youth: them "Y" vao truoc size chu (M -> YM, XL -> YXL). Khong them lai neu da co Y.
  function themYChoGildanYouth(title, size) {
    if (!size || !/gildan/i.test(title || '') || !/youth/i.test(title || '')) return size;
    return /^(XXS|XS|S|M|L|XL|XXL|[2-5]XL)$/i.test(size.trim()) ? 'Y' + size.trim().toUpperCase() : size;
  }

  // Thay dau nhay don cong (’) bang dau nhay don thang (') trong tat ca cac cot dang chu.
  function fixCurlyApostrophe(value) {
    if (typeof value !== 'string') return value;
    return value.replace(/’/g, "'");
  }

  function exportToExcelFile(data) {
    // Fix lai link anh dang "c" -> "r" ngay tai buoc xuat file, va don lai title.
    const cleanData = data.map((row) => {
      const out = {};
      HEADERS.forEach((h) => { out[h] = fixCurlyApostrophe(row[h] !== undefined ? row[h] : ''); });
      out.size = themYChoGildanYouth(out.title, out.size);
      out.title = cleanTitleForExport(out.title);
      out.size = cleanSizeForExport(out.size);
      out.mockUpFront = fixCFormatUrl(out.mockUpFront);
      return out;
    });
    // skipHeader: true -> khong ghi dong header vao file Excel
    const ws = XLSX.utils.json_to_sheet(cleanData, { header: HEADERS, skipHeader: true });
    // Ep dinh dang cot "postalCode" thanh Text ('@') - zipcode cua US doi khi co so 0 o dau
    // (vd "01234"). Ban than gia tri da la chuoi ("s") nen Excel se hien dung "01234" ngay tu
    // dau, nhung neu KHONG dat dinh dang Text san, sau nay nguoi dung SUA lai o do (go tay) se
    // bi Excel tu doi ve dang so va mat so 0 dau ngay lap tuc. Dat san dinh dang Text de tranh
    // rui ro nay ve sau, khong chi luc moi xuat file.
    const postalCodeCol = HEADERS.indexOf('postalCode');
    if (postalCodeCol !== -1 && ws['!ref']) {
      const range = XLSX.utils.decode_range(ws['!ref']);
      for (let r = range.s.r; r <= range.e.r; r++) {
        const addr = XLSX.utils.encode_cell({ r, c: postalCodeCol });
        if (ws[addr]) ws[addr].z = '@';
      }
    }
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Orders');
    const filename = `etsy_orders_${getTodayFileDateStr()}.xlsx`;
    XLSX.writeFile(wb, filename);

    // Dong thoi copy toan bo du lieu vao clipboard dang TSV (cach nhau bang Tab, xuong dong
    // giua cac hang) - dan (Ctrl+V) thang duoc vao Excel/Google Sheets thanh tung o rieng,
    // khong can mo file .xlsx vua tai ra.
    copyDataToClipboard(cleanData);
  }

  // GHI CHU VE ZIPCODE MAT SO 0 DAU KHI DAN (Ctrl+V) VAO GOOGLE SHEETS:
  // Da THU them dau nhay don "'" truoc zipcode de ep hieu la van ban (meo pho bien voi Excel),
  // nhung Google Sheets KHONG an dau nhay nay khi dan van ban thuan tu ngoai vao (chi an duoc
  // khi tu tay go truc tiep vao o) - dau nhay lai HIEN RA truoc so, gay roi hon. Da BO meo nay.
  //
  // Day la gioi han cua Google Sheets (khong doc duoc kieu o tu clipboard van ban thuan/HTML
  // ben ngoai, luon tu doan kieu theo hinh thuc gia tri), khong the sua tu phia script. Cach
  // xu ly dung: dat SAN cot postalCode trong Google Sheet ve dinh dang "Van ban thuan" (chon
  // cot -> Format > Number > Plain text) MOT LAN - sau do moi lan dan (kieu gi cung duoc,
  // khong rieng tu script nay) Sheets se giu nguyen chuoi, khong tu doi thanh so nua.
  //
  // Rieng file .xlsx tai ve VAN duoc giu dung nguyen so 0 dau (xem exportToExcelFile), vi gia
  // tri da luu dung la chuoi "s" va cot postalCode da duoc dat san dinh dang Text trong file.

  // Chuyen du lieu thanh chuoi TSV (tab-separated) roi ghi vao clipboard qua GM_setClipboard.
  // Thay tab/xuong dong CO SAN trong tung o bang khoang trang, tranh lam le cot khi dan.
  // headers mac dinh la HEADERS (bang xuat don hang chinh); truyen headers khac de dung cho
  // cac bang xuat khac (vd ket qua "Lay Earnings theo ma don" chi co 2 cot).
  function copyDataToClipboard(cleanData, headers = HEADERS) {
    if (typeof GM_setClipboard === 'undefined') return;
    // Cot Personalization co the nhieu dong (Personalization that + Buyer note + Private note): boc o trong ngoac kep (nhan doi
    // dau " ben trong) de Google Sheets/Excel hieu la 1 O nhieu dong khi dan, khong tach thanh nhieu hang. Cac cot khac giu cach cu.
    const tsv = cleanData
      .map((row) => headers.map((h) => {
        const v = String(row[h] !== undefined ? row[h] : '');
        if (h === 'Personalization' && /[\r\n]/.test(v)) {
          return '"' + v.replace(/\r/g, '').replace(/\t/g, ' ').replace(/"/g, '""') + '"';
        }
        return v.replace(/[\t\r\n]+/g, ' ');
      }).join('\t'))
      .join('\n');
    GM_setClipboard(tsv, 'text');
  }

  // ====== TIEN ICH DUNG CHUNG CHO CA 2 CACH LAY EARNINGS ======

  // Dat gia tri cho input/select theo cach React nhan duoc (dung setter goc cua dung loai phan tu). v3.37: gop ban rieng cua
  // phan Tracking vao day; phatInput = false thi khong ban su kien 'input' (phan Tracking tu ban 'change' cho o chon).
  function setNativeValue(el, value, phatInput = true) {
    const desc = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')
      || Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
    desc.set.call(el, value);
    if (phatInput) el.dispatchEvent(new Event('input', { bubbles: true }));
  }

  // Lay chuoi so tien "$xx.xx" va tra ve chi phan so (khong don vi tien te)
  function parseAmountToNumberString(amountText) {
    if (!amountText) return '';
    return amountText.replace(/[^0-9.\-]/g, '');
  }

  // Kiem tra span co dang HIEN THI tren man hinh khong (khong bi an boi CSS
  // wt-display-none/display:none). Etsy dong overlay bang cach AN di (khong xoa khoi DOM),
  // nen span "You earned $x.xx" cua don TRUOC van con trong DOM sau khi dong - neu khong loc
  // theo tinh hien thi, querySelectorAll co the tra ve dung span CU nay truoc khi span MOI
  // (cua don dang mo) kip render, khien Earnings bi dinh nham gia tri cua don truoc do.
  function isVisible(el) {
    return !!(el.offsetParent || el.getClientRects().length);
  }

  function findCandidateEarningsSpan(previousAmountText, start) {
    const spans = document.querySelectorAll(SEL.earningsAmountSelector);
    for (const s of spans) {
      const text = s.textContent.trim();
      if (!/^\$[\d,.]+$/.test(text)) continue;
      if (!isVisible(s)) continue;
      if (previousAmountText && text === previousAmountText && Date.now() - start < 2000) continue;
      return text;
    }
    return null;
  }

  // previousAmountText: chuoi "$xx.xx" da doc duoc o lan truoc (neu co). Neu span dang thay
  // van con giu nguyen gia tri cu nay trong ~2s dau, tiep tuc cho thay vi chap nhan ngay -
  // tranh doc nham gia tri Earnings cua don TRUOC con sot lai trong DOM (xem isVisible o tren).
  //
  // Sau khi tim thay 1 gia tri ung vien, KHONG chap nhan ngay: Etsy hien thi so tien bang hieu
  // ung dem chay tang dan (count-up), nen doc qua som co the bat trung 1 buoc trung gian LECH
  // 1-2 CENT so voi so tien that su. Vi vay bat buoc gia tri phai GIU NGUYEN ON DINH lien tuc
  // trong STABLE_WINDOW_MS roi moi chap nhan la gia tri cuoi cung (tinh theo THOI GIAN THUC,
  // khong theo so lan poll, de doi poll nhanh hon van dam bao du "on dinh").
  // 300ms van khong du: hieu ung dem chay co ease-out (cham dan ve cuoi), nen mot vai buoc GAN
  // CUOI (chua phai gia tri that) van co the dung yen du 300ms roi moi nhay tiep, khien script
  // chap nhan nham 1 so NHO HON so that su. Tang len 1000ms (1 giay) de chac chan hieu ung da
  // chay xong hoan toan truoc khi chap nhan.
  const STABLE_WINDOW_MS = 1000;
  async function waitForEarningsAmount(previousAmountText) {
    const start = Date.now();
    let stableText = null;
    let stableSince = 0;
    let lanKiemTraCuoi = start;
    const raw = await waitFor(() => {
      // Giua 2 lan kiem tra ma bi bo lo > 1.5s (tab tung bi an/dong bang) thi hieu ung dem
      // chay co the da dung hinh o 1 so trung gian -> bat dau dem lai "on dinh" tu dau.
      const bayGio = Date.now();
      if (bayGio - lanKiemTraCuoi > 1500) stableText = null;
      lanKiemTraCuoi = bayGio;
      const text = findCandidateEarningsSpan(previousAmountText, start);
      if (!text) {
        stableText = null;
        return null;
      }
      if (stableText !== text) {
        stableText = text;
        stableSince = Date.now();
        return null;
      }
      return Date.now() - stableSince >= STABLE_WINDOW_MS ? text : null;
    }, WAIT_TIMEOUT, 'so tien Earnings (on dinh)');
    return { raw, value: parseAmountToNumberString(raw) };
  }

  // ====== CACH 1 (MOI): LAY EARNINGS BANG CACH BAM TRUC TIEP VAO MA DON ======
  // (dung cho chuc nang "Quet don + Lay Earnings", vi don da san co tren trang,
  // khong can go vao o tim kiem nen KHONG bi mat trang danh sach dang xem)
  //
  // Bang "Order details" hien ra la 1 OVERLAY (peek panel) de tren danh sach, KHONG
  // phai dieu huong sang trang khac. Vi vay bat buoc phai dong overlay nay lai (bam nut X
  // hoac nhan ESC) truoc khi xu ly don tiep theo - neu khong overlay se giu nguyen don dau
  // tien va moi lan doc Earnings sau do deu ra cung 1 so tien (dinh vao tat ca cac don).

  // So khop CHINH XAC tham so "order_id" trong URL (phan tich bang URLSearchParams), KHONG
  // dung bo loc CSS kieu "chua chuoi con" (a[href*="order_id=123"]) - cach do co the bam NHAM
  // sang 1 don KHAC co ma don dai hon nhung TRUNG TIEN TO voi ma don can tim (vd tim "414220878"
  // van khop nham voi href chua "order_id=4142208787", vi "414220878" la 9 ky tu dau cua
  // "4142208787"). Bam nham don se lam Earnings bi gan cho SAI don, dung loi da gap truoc day.
  function findOrderLinkByOrderId(orderId) {
    const maDon = String(orderId);
    const candidates = document.querySelectorAll('a[href*="order_id="]');
    for (const a of candidates) {
      try {
        const url = new URL(a.href, location.origin);
        if (url.searchParams.get('order_id') === maDon) return a;
      } catch (e) { /* noop */ }
    }
    return null;
  }

  // Tim phan tu co the bam duoc, khop CHINH XAC theo noi dung chu (uu tien phan tu la LA -
  // khong co con - de tranh bam nham vao 1 the bao ngoai lon hon). Dung rieng cho tab
  // "Earnings" (chu ngan, khop tuyet doi, khong bi nham như truong hop tim theo "#<ma don>").
  function findClickableByText(text, root = document) {
    const candidates = root.querySelectorAll('a, button, div, span, li');
    for (const el of candidates) {
      if (el.children.length === 0 && el.textContent && el.textContent.trim() === text) {
        return el;
      }
    }
    return null;
  }

  // Nut dong overlay: <button ...><svg class="etsy-icon">...</svg><span class="screen-reader-only">Close</span></button>
  //
  // QUAN TRONG: trang Etsy con NHIEU nut "Close" khac (vd khung "Etsy Seller Support / Get Help" o goc duoi phai
  // cung co nut dong "Close"). Truoc day lay nut "Close" DAU TIEN tren ca trang -> co the bam nham nut cua khung
  // Get Help (nut bat/tat nen lam khung Get Help MO RA thay vi dong bang don). Nay chi lay nut Close dang hien thi
  // va GAN NHAT tab "Earnings" cua bang chi tiet don (cung bang voi tab do).
  function tatCaNutDong() {
    const out = [];
    document.querySelectorAll('span.screen-reader-only').forEach((span) => {
      if (!khopChu(span.textContent, 'close')) return;
      const btn = span.closest('button');
      if (btn && isVisible(btn)) out.push(btn);
    });
    return out;
  }

  function tabEarningsDangHien() {
    const candidates = document.querySelectorAll('a, button, div, span, li');
    for (const el of candidates) {
      if (el.children.length === 0 && el.textContent && el.textContent.trim() === SEL.earningsTabText && isVisible(el)) return el;
    }
    return null;
  }

  // Do sau cua to tien chung gan nhat cua 2 phan tu (cang sau = cang cung 1 khoi nho).
  function doSauToTienChung(a, b) {
    const chuoiA = [];
    for (let n = a; n; n = n.parentElement) chuoiA.unshift(n);
    const chuoiB = [];
    for (let n = b; n; n = n.parentElement) chuoiB.unshift(n);
    let d = 0;
    while (d < chuoiA.length && d < chuoiB.length && chuoiA[d] === chuoiB[d]) d++;
    return d;
  }

  function findCloseOrderDetailButton() {
    const dsNut = tatCaNutDong();
    if (!dsNut.length) return null;
    const tab = tabEarningsDangHien();
    if (!tab) return dsNut.length === 1 ? dsNut[0] : null; // chua thay tab: chi nhan khi chi co dung 1 nut Close
    let tot = null;
    let sauNhat = -1;
    dsNut.forEach((btn) => {
      const d = doSauToTienChung(btn, tab);
      if (d > sauNhat) { sauNhat = d; tot = btn; }
    });
    return tot;
  }

  function pressEscape() {
    const opts = { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true };
    document.dispatchEvent(new KeyboardEvent('keydown', opts));
    document.dispatchEvent(new KeyboardEvent('keyup', opts));
  }

  // Dong bang order details: uu tien bam nut X, khong co thi nhan ESC.
  async function closeOrderDetailPanel() {
    const closeBtn = findCloseOrderDetailButton();
    if (closeBtn) {
      closeBtn.click();
    } else {
      pressEscape();
    }
    // Doi overlay bien mat hoan toan roi moi xu ly don tiep theo. KHONG sleep co dinh truoc -
    // waitFor da tu poll (200ms/lan) cho toi khi dong xong nen khong can cho them.
    await waitFor(() => !findCloseOrderDetailButton(), 6000).catch(() => {});
  }

  // Bam vao ma don de mo bang order details roi bam sang tab "Earnings". DAM BAO bang that su
  // mo ra truoc khi di tiep: moi lan bam xong cho toi da 4s cho bang (nut dong "Close") VA tab
  // "Earnings" cung xuat hien; neu khong thi tim lai link va bam lai (toi da 3 lan) - 1 cu bam
  // co the bi "nuot" khi React ve lai danh sach dung luc do (link cu bi thay bang link moi),
  // day la nguyen nhan hay gay Timeout "khong mo duoc don" truoc day.
  async function moBangDonVaChonTabEarnings(orderId, linkTimeout = WAIT_TIMEOUT) {
    const SO_LAN_THU = 3;
    let loiCuoi;
    for (let lan = 1; lan <= SO_LAN_THU; lan++) {
      const link = await waitFor(() => findOrderLinkByOrderId(orderId), linkTimeout, `link don #${orderId}`);
      link.click();
      try {
        // Tab "Order details" la tab mac dinh, noi dung "Earnings" bi an cho toi khi bam tab nay.
        const tab = await waitFor(
          () => (findCloseOrderDetailButton() ? findClickableByText(SEL.earningsTabText) : null),
          4000,
          `bang chi tiet/tab Earnings (don #${orderId}, lan ${lan})`
        );
        tab.click();
        return;
      } catch (err) {
        loiCuoi = err;
      }
    }
    throw loiCuoi;
  }

  async function getEarningsByClickingOrder(orderId, previousAmountText) {
    // 1+2. Bam vao ma don (link) de mo bang order details roi bam sang tab "Earnings"
    await moBangDonVaChonTabEarnings(orderId);

    // 3. Lay so tien
    const amount = await waitForEarningsAmount(previousAmountText);

    // 4. BAT BUOC dong overlay lai (bam X hoac nhan ESC) truoc khi sang don tiep theo
    await closeOrderDetailPanel();

    return amount;
  }

  // ====== LAY EARNINGS THANG QUA API NOI BO CUA ETSY (nhanh hon nhieu so voi bam giao dien) ======
  // Khi mo tab Earnings, Etsy goi:
  //   GET /api/v3/ajax/shop/<shopId>/mission-control/orders/earnings/<orderId>/details/all
  // tra JSON (type "Etsy_Order_Fulfillment_EarningsDetails") co `total` NGOAI CUNG = {amount: 2875, divisor: 100, ...} la
  // so "You earned". Goi thang API nay (cookie dang nhap san co) thi khong can mo bang / bam tab / cho hieu ung dem /
  // dong bang: ~0,3s/don thay vi ~3s. Tu v3.20 KHONG con mo don dau de "hoc" nua (da biet chac duong dan).
  //
  // CHONG SAI: moi phan hoi duoc kiem tra truoc khi tin (xem kiemTraPhanHoiEarnings); khong qua kiem tra / API loi >= 3 lan /
  // bi chan (429) / khong xac dinh duoc ma shop thi don do (hoac ca luot) quay lai cach bam giao dien.
  let earningsApi = { shopId: null, loi: 0, tat: false };

  // Nhip giua cac don khi lay Earnings (v3.37): trung binh van 30ms (qua API) / 100ms (bam giao dien) nhu truoc nhung ngau
  // nhien, va cu khoang 40-60 don qua API thi "tho" 1 nhip ngan (0,6-1,2s) de khong ban request lien mot mach suot ca luot.
  // Tong thoi gian chi tang khoang 5% so voi truoc.
  let demDonApiEarnings = 0;
  let mocThoApiEarnings = 50;
  async function nghiGiuaDonEarnings() {
    if (!earningsApiSanSang()) return sleepNhip(100);
    demDonApiEarnings++;
    if (demDonApiEarnings >= mocThoApiEarnings) {
      demDonApiEarnings = 0;
      mocThoApiEarnings = 40 + Math.floor(Math.random() * 21);
      return sleepNhip(900, 0.33);
    }
    return sleepNhip(30);
  }

  function datLaiEarningsApi() {
    earningsApi = { shopId: null, loi: 0, tat: false };
  }

  function earningsApiSanSang() {
    return !earningsApi.tat;
  }

  // Ma shop dung trong URL API: lay tu cac yeu cau /api/v3/ajax/shop/<id>/ ma trang da goi, hoac tu duong dan anh
  // san pham (i.etsystatic.com/<id>/c|r/...).
  function timShopIdEtsy() {
    try {
      const entries = performance.getEntriesByType('resource') || [];
      for (const e of entries) {
        const m = /\/api\/v3\/ajax\/shop\/(\d+)\//.exec(e.name || '');
        if (m) return m[1];
      }
    } catch (e) { /* khong co Performance API */ }
    const imgs = document.querySelectorAll('img[src*="etsystatic.com/"]');
    for (const img of imgs) {
      const m = /etsystatic\.com\/(\d{6,})\/[rc]\//.exec(img.getAttribute('src') || '');
      if (m) return m[1];
    }
    return null;
  }

  // Ma CSRF (chi dung khi API tra 401/403 khi khong co): thu vai cho Etsy hay de.
  function timCsrfEtsy() {
    try {
      const meta = document.querySelector('meta[name="csrf_nonce"], meta[name="csrf-token"]');
      if (meta && meta.content) return meta.content;
      const ctx = window.Etsy && window.Etsy.Context && window.Etsy.Context.data;
      if (ctx && ctx.csrf_nonce) return ctx.csrf_nonce;
    } catch (e) { /* bo qua */ }
    return null;
  }

  async function layJsonEarnings(orderId) {
    if (!earningsApi.shopId) earningsApi.shopId = timShopIdEtsy();
    if (!earningsApi.shopId) {
      earningsApi.tat = true; // khong biet ma shop -> khong goi duoc API, ca luot dung cach bam giao dien
      throw new Error('khong xac dinh duoc ma shop');
    }
    const url = `/api/v3/ajax/shop/${earningsApi.shopId}/mission-control/orders/earnings/${encodeURIComponent(orderId)}/details/all`;
    const goi = async (csrf) => {
      const ctrl = new AbortController();
      const hen = setTimeout(() => ctrl.abort(), 15000);
      try {
        const headers = { Accept: '*/*', 'Content-Type': 'application/json' };
        if (csrf) headers['x-csrf-token'] = csrf;
        return await fetch(url, { method: 'GET', credentials: 'same-origin', headers, signal: ctrl.signal });
      } finally {
        clearTimeout(hen);
      }
    };
    let res = await goi(null);
    if ((res.status === 401 || res.status === 403) && timCsrfEtsy()) res = await goi(timCsrfEtsy());
    // v3.37: bi gioi han toc do (429) thi KHONG bo API ngay (truoc day ca luot chuyen sang bam giao dien - cham hon va
    // con nhieu thao tac hon): nghi theo Retry-After cua Etsy (hoac 2s, 4s, 8s ngau nhien) roi goi lai CHINH don do,
    // toi da 3 lan. Van 429 thi moi tat API cho ca luot.
    for (let lan = 0; res.status === 429 && lan < 3; lan++) {
      const retryAfter = Number(res.headers.get('Retry-After'));
      const choMs = Number.isFinite(retryAfter) && retryAfter > 0
        ? Math.min(retryAfter * 1000, 30000)
        : nhipNgauNhien(2000 * Math.pow(2, lan), 0.25);
      console.warn(`[Etsy Scraper] Etsy bao gui qua nhanh (429), nghi ${Math.round(choMs / 1000)}s roi thu lai don ${orderId}`);
      hienThongBao(`⏳ Etsy báo gửi quá nhanh, tạm nghỉ ${Math.round(choMs / 1000)} giây rồi lấy tiếp...`, '#F59E0B');
      for (let t = 0; t < choMs && !cancelRequested; t += 250) await sleep(Math.min(250, choMs - t));
      if (cancelRequested) break;
      res = await goi(null);
    }
    if (res.status === 429) {
      earningsApi.tat = true; // van bi gioi han sau 3 lan nghi -> thoi dung API trong lan nay
      throw new Error('API Earnings bi gioi han toc do (429)');
    }
    if (!res.ok) throw new Error('API Earnings tra ve HTTP ' + res.status);
    const json = await res.json();
    if (json && json.error) throw new Error('API Earnings bao loi');
    return json;
  }

  // {amount, divisor} -> so nguyen cent (hoac null neu khong hop le)
  function soTienTho(o) {
    if (!o || typeof o !== 'object') return null;
    const amount = Number(o.amount);
    const divisor = Number(o.divisor);
    if (!Number.isFinite(amount) || !Number.isFinite(divisor) || divisor <= 0) return null;
    return { amount, divisor };
  }

  function dinhDangTien(t) {
    return (t.amount / t.divisor).toFixed(Math.max(0, Math.round(Math.log10(t.divisor))));
  }

  // Kiem tra 1 phan hoi truoc khi tin: -> chuoi tien "28.75", hoac nem loi neu cau truc la.
  //  - type phai la Etsy_Order_Fulfillment_EarningsDetails va `total` ngoai cung phai la so hop le;
  //  - don "don gian" (khong hoan tien, khong chi phi quang cao, khong phi van chuyen rieng) thi phai dung:
  //    total == buyer_paid_details.total_paid + fees_and_credits_details.total (vd 34,46 - 5,71 = 28,75). Neu Etsy doi
  //    y nghia cua `total` thi phep cong nay lech -> khong tin, quay lai bam giao dien. Don phuc tap thi nhan `total` cua Etsy.
  function kiemTraPhanHoiEarnings(json) {
    if (!json || json.type !== 'Etsy_Order_Fulfillment_EarningsDetails') throw new Error('JSON khong dung loai Earnings');
    const total = soTienTho(json.total);
    if (!total) throw new Error('JSON khong co total hop le');
    const traTien = soTienTho(json.buyer_paid_details && json.buyer_paid_details.total_paid);
    const phi = soTienTho(json.fees_and_credits_details && json.fees_and_credits_details.total);
    const hoan = soTienTho(json.refunds_details && json.refunds_details.total);
    const qc = soTienTho(json.marketing_costs_details && json.marketing_costs_details.marketing_costs);
    const donGian = traTien && phi && hoan && hoan.amount === 0 && (!qc || qc.amount === 0) && !json.shipping_costs_details;
    if (donGian && traTien.divisor === phi.divisor && traTien.divisor === total.divisor && traTien.amount + phi.amount !== total.amount) {
      throw new Error('so total khong khop tong (da tra + phi) - cau truc JSON co the da doi');
    }
    return dinhDangTien(total);
  }

  async function layEarningsQuaApi(orderId) {
    return kiemTraPhanHoiEarnings(await layJsonEarnings(orderId));
  }

  // Uu tien API, loi thi bam giao dien (layBangGiaoDien) cho don do.
  // -> { raw, value }  (raw = chuoi "$..." doc tu giao dien, giu nguyen raw cu khi di bang API)
  async function layEarningsUuTienApi(orderId, previousRaw, layBangGiaoDien) {
    if (earningsApiSanSang()) {
      try {
        return { raw: previousRaw, value: await layEarningsQuaApi(orderId), quaApi: true };
      } catch (err) {
        earningsApi.loi++;
        if (earningsApi.loi >= 3) earningsApi.tat = true;
        console.warn('[Etsy Scraper] Earnings qua API loi cho don ' + orderId + ', dung cach bam giao dien:', err.message);
      }
    }
    return layBangGiaoDien(orderId, previousRaw);
  }

  // Chuan hoa ma don thanh chuoi, bo khoang trang thua, de tranh truong hop 1 vai dong
  // co orderNumber le kieu so / co khoang trang an... khien so khop bi lech (Set/Map
  // dung so sanh chuoi tuyet doi, "123" va "123 " la 2 gia tri khac nhau).
  function chuanHoaMaDon(orderNumber) {
    return String(orderNumber || '').trim();
  }

  // Lay earnings tuan tu cho tung ma don hang duy nhat (bang cach bam vao ma don).
  // Neu 1 don co nhieu dong (nhieu san pham) thi CHI dien Earnings vao DONG DAU TIEN
  // cua don do, cac dong sau cua cung don giu nguyen trong.
  // Tra ve true neu bi nguoi dung bam nut Dung giua chung.
  async function fillEarningsForRowsByClick(rows, onProgress) {
    const uniqueOrderNumbers = [...new Set(rows.map((r) => chuanHoaMaDon(r.orderNumber)).filter(Boolean))];
    const earningsByOrder = new Map();
    let stopped = false;
    // Gia tri "$xx.xx" tho da doc duoc o don TRUOC - truyen sang waitForEarningsAmount de
    // tranh doc nham gia tri Earnings cua don truoc con sot lai trong DOM (xem isVisible).
    let previousRaw = null;
    datLaiEarningsApi();
    earningsBatThuong = [];

    for (let i = 0; i < uniqueOrderNumbers.length; i++) {
      if (cancelRequested) {
        stopped = true;
        break;
      }
      const orderId = uniqueOrderNumbers[i];
      // Di bang API thi khong can tab dang hien thi; bam giao dien thi can (xem choTabHienThi).
      if (!earningsApiSanSang()) await choTabHienThi();
      if (typeof onProgress === 'function') {
        onProgress(`⏳ (${i + 1}/${uniqueOrderNumbers.length}) Đang lấy Earnings đơn #${orderId}${earningsApiSanSang() ? ' ⚡' : ''}...`);
      }
      try {
        const result = await layEarningsUuTienApi(orderId, previousRaw, getEarningsByClickingOrder);
        earningsByOrder.set(orderId, result.value);
        if (laEarningsBatThuong(result.value)) earningsBatThuong.push({ ma: orderId, giaTri: result.value });
        previousRaw = result.raw;
      } catch (err) {
        console.error('[Etsy Scraper] Lỗi lấy Earnings cho đơn ' + orderId + ':', err);
        earningsByOrder.set(orderId, '');
      }
      // Nghi ngan giua cac don, tranh gui request qua nhanh lien tuc, khong can lau nhu truoc
      // vi cac buoc trong getEarningsByClickingOrder da tu doi (waitFor) du roi.
      await nghiGiuaDonEarnings();
    }

    console.log('[Etsy Scraper] Bảng Earnings theo mã đơn:', Object.fromEntries(earningsByOrder));

    // Chi dien vao dong DAU TIEN cua moi ma don, cac dong sau (cung 1 don) bo qua.
    const daDienChoMaDon = new Set();
    let soDongDaDien = 0;
    rows.forEach((row) => {
      const key = chuanHoaMaDon(row.orderNumber);
      if (earningsByOrder.has(key) && !daDienChoMaDon.has(key)) {
        row.Earnings = earningsByOrder.get(key) || '';
        daDienChoMaDon.add(key);
        soDongDaDien++;
      }
    });
    console.log(`[Etsy Scraper] Đã điền Earnings cho ${soDongDaDien}/${rows.length} dòng.`);

    return stopped;
  }

  // ====== CACH 2 (CU - GIU NGUYEN NHU BAN DAU): LAY EARNINGS QUA O TIM KIEM ======
  // Dung rieng cho chuc nang "Lay Earnings theo danh sach ma don nhap tay", vi cac ma don
  // nay co the KHONG nam trong danh sach dang hien thi tren trang, nen phai tim kiem.

  // Gui lenh tim kiem cho o "Search your orders". Nut submit PHAI la nut THUOC CUNG form/khoi
  // voi o tim kiem - truoc day dung document.querySelector('button[type="submit"]') tren CA
  // TRANG nen de bam nham sang 1 nut submit khac (bo loc, menu...), tim kiem khong chay, khong
  // co ket qua nao hien ra -> Timeout "khong mo duoc don".
  function guiTimKiem(input) {
    const form = input.closest('form');
    let btn = form ? form.querySelector('button[type="submit"], input[type="submit"]') : null;
    if (!btn) {
      let anc = input.parentElement;
      for (let i = 0; i < 5 && anc && !btn; i++, anc = anc.parentElement) {
        btn = anc.querySelector('button[type="submit"], button[aria-label*="earch" i]');
      }
    }
    if (btn) {
      btn.click();
      return;
    }
    if (form && typeof form.requestSubmit === 'function') {
      form.requestSubmit();
      return;
    }
    const opts = { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true };
    input.dispatchEvent(new KeyboardEvent('keydown', opts));
    input.dispatchEvent(new KeyboardEvent('keypress', opts));
    input.dispatchEvent(new KeyboardEvent('keyup', opts));
  }

  async function timKiemMaDon(orderId) {
    const input = await waitFor(() => document.querySelector(SEL.searchInput), WAIT_TIMEOUT, 'o tim kiem don hang');
    input.focus();
    setNativeValue(input, orderId);
    // Su kien "input" cua React xu ly dong bo nen khong can nghi truoc khi gui (truoc day nghi 300ms).
    guiTimKiem(input);
  }

  // Toi da 2 lan thu cho moi ma don: lan 2 tim kiem lai tu dau (sau khi dong bang dang mo do
  // neu co) - nhieu loi Timeout chi la do 1 lan tim kiem/bam khong an, thu lai la duoc.
  async function getEarningsForOrderBySearch(orderId, previousAmountText) {
    const SO_LAN_THU = 2;
    let loiCuoi;
    for (let lan = 1; lan <= SO_LAN_THU; lan++) {
      try {
        // 1. Neu ma don DA co san tren trang (vd dang nam trong danh sach/ket qua hien tai) thi
        // bo qua buoc tim kiem cho nhanh; con lai thi nhap ma don vao o tim kiem va gui.
        if (!findOrderLinkByOrderId(orderId)) {
          await timKiemMaDon(orderId);
        }

        // 2. Doi ket qua hien ra (tim theo href order_id CHINH XAC, khong theo chu "#<ma don>"
        // vi de bam nham vao the bao ngoai), bam vao ma don mo bang order details, bam tab Earnings.
        await moBangDonVaChonTabEarnings(orderId, 10000);

        // 3. Lay so tien
        const amount = await waitForEarningsAmount(previousAmountText);

        // 4. Dong bang order details lai (cung la 1 overlay) truoc khi tim ma don tiep theo
        await closeOrderDetailPanel();

        return amount;
      } catch (err) {
        loiCuoi = err;
        console.warn(`[Etsy Scraper] Lan ${lan}/${SO_LAN_THU} lay Earnings don #${orderId} that bai:`, err.message);
        await closeOrderDetailPanel();
      }
    }
    throw loiCuoi;
  }

  // ====== CHUC NANG 1 + 2: QUET DON (CO HOAC KHONG LAY EARNINGS) ROI XUAT EXCEL ======

  // Kiem tra thu vien XLSX (nap qua @require) da san sang chua. Neu CDN bi chan/loi mang,
  // Violentmonkey se khong nap duoc thu vien nay va bien XLSX se khong ton tai - kiem tra
  // truoc khi quet/lay Earnings de bao loi ngay, khong de nguoi dung cho xong roi moi bao loi.
  function kiemTraXLSXSanSang() {
    if (typeof XLSX === 'undefined') {
      hienThongBao(
        '❌ Chưa tải được thư viện Excel (XLSX). Thử tải lại trang (F5) rồi chạy lại; ' +
        'nếu vẫn lỗi, kiểm tra AdBlock/tường lửa có đang chặn cdn.jsdelivr.net không.',
        '#DC2626'
      );
      console.error('[Etsy Scraper] Bien XLSX chua duoc nap (kiem tra @require trong script va ket noi mang toi CDN).');
      return false;
    }
    return true;
  }

  async function scanAndExport(withEarnings) {
    if (!kiemTraXLSXSanSang()) return;

    const newRows = extractOrdersFromPage();
    const dsPP = donPaymentProcessing.slice();
    const dsGhiChu = donCoGhiChu.slice();
    const dsTrung = donTrungDiaChi.slice();
    let dsEarningsLa = [];
    if (newRows.length === 0 && dsPP.length) {
      hienThongBao(`⚠️ Không có đơn nào để xuất: cả ${dsPP.length} đơn trên trang đều đang Payment Processing.`, '#D97706');
      hienBangPaymentProcessing(dsPP);
      return;
    }
    const loiGiaoDien = loiGiaoDienSauQuet(thongKeQuet);
    if (loiGiaoDien) {
      hienThongBao('⛔ ' + loiGiaoDien + ' Chưa xuất file. Báo lại để sửa script.', '#DC2626');
      console.warn('[Etsy Scraper] Loi giao dien:', loiGiaoDien, thongKeQuet);
      return;
    }
    if (newRows.length === 0) {
      const ngonNgu = canhBaoNgonNgu();
      hienThongBao('⚠️ Không tìm thấy đơn hàng nào trên trang hiện tại.' + (ngonNgu ? ' ' + ngonNgu : ' Nếu trang đang có đơn thì Etsy có thể đã đổi giao diện (không thấy link mã đơn).'), '#DC2626');
      console.log('[Etsy Scraper] Khong tim thay orderLinks. Kiem tra lai selector.');
      return;
    }
    const dsCanhBaoGiaoDien = canhBaoGiaoDienSauQuet(thongKeQuet);
    if (dsCanhBaoGiaoDien.length) console.warn('[Etsy Scraper] Canh bao giao dien:', dsCanhBaoGiaoDien);

    setRunningState(true);
    datNutDangChay(withEarnings ? btnScanEarnings : btnScanOnly, true);
    gdPhatAm('batDau');

    try {
      let stopped = false;
      if (withEarnings) {
        stopped = await fillEarningsForRowsByClick(newRows, (msg) => hienThongBao(msg, '#2563EB'));
        dsEarningsLa = earningsBatThuong.slice();
        // Don lay Earnings khong duoc (o Earnings trong) -> them vao bang "thieu du lieu".
        if (!stopped) {
          const daCo = new Set();
          newRows.forEach((r) => {
            const ma = chuanHoaMaDon(r.orderNumber);
            if (daCo.has(ma)) return;
            daCo.add(ma);
            if (r.Earnings === '' || r.Earnings == null) {
              const d = donThieuDuLieu.find((x) => x.ma === r.orderNumber);
              if (d) d.thieu.push('Earnings');
              else donThieuDuLieu.push({ ma: r.orderNumber, thieu: ['Earnings'] });
            }
          });
        }
      }

      // Xoa du lieu cu, chi giu lai du lieu vua quet duoc
      exportToExcelFile(newRows);

      // Neu co truong dia chi bi chuyen tu chu khong phai Latin sang Latin (Nga, Hy Lap,
      // Han Quoc, A Rap...), bao cho nguoi dung biet de kiem tra lai (day la phien am GAN
      // DUNG, khong phai chuan chinh thuc) - chi tiet tung dong nam trong Console (F12).
      const ghiChuLatin = danhSachCanKiemTraLatin.length > 0
        ? ` ⚠️ ${danhSachCanKiemTraLatin.length} trường địa chỉ có chữ không phải Latin đã được chuyển đổi, xem chi tiết trong Console (F12).`
        : '';
      if (danhSachCanKiemTraLatin.length > 0) {
        console.log('[Etsy Scraper] Các trường đã chuyển sang Latin (nên kiểm tra lại):', danhSachCanKiemTraLatin);
      }

      if (stopped) {
        hienThongBao(`⏹ Đã dừng theo yêu cầu. Đã xuất ${newRows.length} dòng (Earnings chưa lấy hết cho tất cả đơn). Đã copy vào clipboard, dán (Ctrl+V) thẳng vào sheet cũng được.${ghiChuLatin}`, '#F59E0B');
      } else {
        const ghiChu = withEarnings ? ' (kèm Earnings)' : '';
        hienThongBao(`✅ Đã quét ${newRows.length} dòng${ghiChu} và tải file Excel!\nĐã copy vào clipboard, dán (Ctrl+V) thẳng vào sheet cũng được.${ghiChuLatin}`, '#16A34A', 'hoanTat');
      }
      console.log('[Etsy Scraper] Scanned rows (đã thay thế toàn bộ dữ liệu cũ):', newRows);
    } catch (err) {
      console.error('[Etsy Scraper] Lỗi trong quá trình quét:', err);
      hienThongBao('❌ Lỗi: ' + err.message, '#DC2626');
    } finally {
      datNutDangChay(btnScanEarnings, false);
      datNutDangChay(btnScanOnly, false);
      setRunningState(false);
      hienCacBangSauKhiQuet(dsPP, dsGhiChu, dsTrung, dsEarningsLa, donThieuDuLieu.slice(), dsCanhBaoGiaoDien);
    }
  }

  // ====== CHUC NANG 3: LAY EARNINGS THEO DANH SACH MA DON NHAP TAY (NHU BAN DAU) ======

  async function runEarningsOnlyExport() {
    if (!kiemTraXLSXSanSang()) return;

    const raw = idsTextarea.value;
    const ids = raw
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    if (ids.length === 0) {
      hienThongBao('⚠️ Vui lòng nhập ít nhất 1 mã đơn.', '#DC2626');
      return;
    }

    setRunningState(true);
    datNutDangChay(btnEarningsOnly, true);
    gdPhatAm('batDau');

    const results = [];
    // Neu danh sach nhap tay co ma don TRUNG NHAU, chi lay Earnings cho LAN XUAT HIEN DAU
    // TIEN cua ma don do; cac dong sau cung ma don de trong Earnings (khong tim kiem lai,
    // do ket qua se giong het lan dau).
    const daXuLyMaDon = new Set();
    const dsSaiDinhDang = []; // ma don khong dung dinh dang Etsy -> dien 0, khong quet
    let stopped = false;
    // Gia tri "$xx.xx" tho da doc duoc o don TRUOC - xem ghi chu o fillEarningsForRowsByClick.
    let previousRaw = null;
    datLaiEarningsApi();
    earningsBatThuong = [];
    try {
      for (let i = 0; i < ids.length; i++) {
        if (cancelRequested) {
          stopped = true;
          break;
        }
        const id = ids[i];

        if (daXuLyMaDon.has(id)) {
          results.push({ 'Mã đơn': id, Earnings: '' });
          continue;
        }
        daXuLyMaDon.add(id);

        // Ma co hau to chu cai (vd 12345678901a) / khong dung dinh dang -> chac chan khong lay duoc: dien 0, khong quet.
        if (!laMaDonEtsyHopLe(id)) {
          results.push({ 'Mã đơn': id, Earnings: '0' });
          dsSaiDinhDang.push(id);
          continue;
        }

        if (!earningsApiSanSang()) await choTabHienThi();
        hienThongBao(`⏳ (${i + 1}/${ids.length}) Đang lấy Earnings đơn #${id}${earningsApiSanSang() ? ' ⚡' : ''}...`, '#2563EB');
        try {
          const result = await layEarningsUuTienApi(id, previousRaw, getEarningsForOrderBySearch);
          results.push({ 'Mã đơn': id, Earnings: result.value });
          if (laEarningsBatThuong(result.value)) earningsBatThuong.push({ ma: id, giaTri: result.value });
          previousRaw = result.raw;
        } catch (err) {
          console.error('[Etsy Scraper] Lỗi lấy Earnings cho đơn ' + id + ':', err);
          results.push({ 'Mã đơn': id, Earnings: 'LỖI: ' + err.message });
        }
        // Xem ghi chu o fillEarningsForRowsByClick - cac buoc ben trong da tu doi du roi.
        await nghiGiuaDonEarnings();
      }

      if (results.length === 0) {
        hienThongBao('⏹ Đã dừng, chưa lấy được Earnings nào.', '#F59E0B');
        return;
      }

      const ws = XLSX.utils.json_to_sheet(results);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Earnings');
      XLSX.writeFile(wb, 'earnings_result.xlsx');
      copyDataToClipboard(results, ['Mã đơn', 'Earnings']);

      if (stopped) {
        hienThongBao(`⏹ Đã dừng theo yêu cầu. Đã lấy Earnings cho ${results.length}/${ids.length} mã đơn và tải file Excel! Đã copy vào clipboard, dán (Ctrl+V) thẳng vào sheet cũng được.`, '#F59E0B');
      } else {
        hienThongBao(`✅ Đã lấy Earnings cho ${ids.length} mã đơn và tải file Excel!\nĐã copy vào clipboard, dán (Ctrl+V) thẳng vào sheet cũng được.`, '#16A34A', 'hoanTat');
      }
      hienCacBangEarnings(earningsBatThuong.slice(), dsSaiDinhDang);
    } catch (err) {
      console.error('[Etsy Scraper] Lỗi khi lấy Earnings theo danh sách mã đơn:', err);
      hienThongBao('❌ Lỗi: ' + err.message, '#DC2626');
    } finally {
      datNutDangChay(btnEarningsOnly, false);
      setRunningState(false);
    }
  }

  // ====== GIAO DIEN NOI (FLOATING PANEL): KEO THA + THU NHO/MO RONG ======
  let messageBox;
  let btnScanEarnings;
  let btnScanOnly;
  let btnEarningsOnly;
  let btnStop;
  let idsTextarea;

  // Co bao nguoi dung yeu cau dung tien trinh dang chay hay khong. Cac vong lap
  // lay Earnings kiem tra co nay giua moi don de dung lai som.
  let cancelRequested = false;

  function setRunningState(isRunning) {
    // Khi het chay (isRunning = false), CHI mo lai nut nao dang duoc Bat qua checkbox rieng
    // cua no - khong duoc tu dong mo lai nut ma nguoi dung da chu dong Tat.
    if (btnScanEarnings) {
      btnScanEarnings.disabled = isRunning || !GM_getValue(ENABLE_SCAN_EARNINGS_KEY, true);
    }
    if (btnScanOnly) {
      btnScanOnly.disabled = isRunning || !GM_getValue(ENABLE_SCAN_ONLY_KEY, true);
    }
    if (btnEarningsOnly) {
      btnEarningsOnly.disabled = isRunning;
    }
    if (btnStop) {
      btnStop.style.display = isRunning ? 'block' : 'none';
      btnStop.disabled = false;
      btnStop.textContent = '⏹ Dừng';
      datNutDangChay(btnStop, false);
    }
    cancelRequested = false;
  }

  // v4.0: thong bao dang THE goc duoi ben phai (icon emoji, tieu de, chi tiet, thanh tien do, nut dong) + am thanh.
  // am (tuy chon): id am thanh (xem GD_DS_AM); false = khong phat; bo trong = tu phat khi loi / canh bao.
  function hienThongBao(text, mau = '#374151', am) {
    const kieu = gdKieuTheoMau(mau);
    gdHienTheThongBao(text, mau, kieu === 'loi' || kieu === 'canh' ? 9000 : 5000, am);
  }

  // ================== GIAO DIEN CHUNG (v4.0): THONG BAO DANG THE + AM THANH ==================
  // Dung chung (ban sao) giua Auto Listing va Auto Order. Thong bao giu nguyen emoji cua tung cau: emoji dau cau
  // duoc dua vao vong tron icon, dong dau la tieu de, cac dong sau la chi tiet. Mau truyen vao quyet dinh kieu
  // (do = loi, cam = canh bao, xanh la = xong, xanh duong = dang chay, xam = tin thuong).
  const GD_HG = typeof HEN_GIO !== 'undefined' ? HEN_GIO : window;
  const GD_ID_BONG = 'eos-mini';
  const GD_KHOA_AM = 'etsy_order_am_thanh_v1';
  // [tan so Hz, bat dau (s), do dai (s), dang song, do lon]: am do trinh duyet tu tao, khong tai file nao.
  const GD_DS_AM = [
    { id: 'batDau', icon: '▶️', ten: 'Bắt đầu', khi: 'Bấm Quét đơn, Earnings theo mã đơn, Bắt đầu điền tracking', mau: '#57534E', bo: [[1046, 0, 0.07, 'sine', 0.25], [1318, 0.06, 0.09, 'sine', 0.25]] },
    { id: 'xongBuoc', icon: '📄', ten: 'Đọc xong Sheet', khi: 'Tải xong dữ liệu tracking từ Google Sheet', mau: '#0F766E', bo: [[659, 0, 0.18, 'sine', 0.3], [988, 0.1, 0.35, 'sine', 0.3]] },
    { id: 'loXong', icon: '🚚', ten: 'Xong 1 lô đơn', khi: 'Hoàn tất xong mỗi lô đơn khi điền tracking', mau: '#2563EB', bo: [[880, 0, 0.06, 'sine', 0.22], [1760, 0, 0.05, 'sine', 0.08]] },
    { id: 'hoanTat', icon: '🎉', ten: 'Hoàn tất', khi: 'Quét xong + tải file Excel, Earnings xong, điền tracking xong hết', mau: '#15803D', bo: [[523, 0, 0.2, 'sine', 0.28], [659, 0.11, 0.2, 'sine', 0.28], [784, 0.22, 0.2, 'sine', 0.28], [1046, 0.33, 0.6, 'sine', 0.3]] },
    { id: 'canBan', icon: '👋', ten: 'Cần bạn xem', khi: 'Hiện bảng cần kiểm tra: thiếu dữ liệu, Payment Processing, không có trên Sheet...', mau: '#6D28D9', bo: [[784, 0, 0.5, 'sine', 0.22], [1175, 0, 0.5, 'sine', 0.1]] },
    { id: 'canhBao', icon: '⚠️', ten: 'Cảnh báo', khi: 'Thông báo màu cam: đã dừng, có bản mới, thiếu mã đơn...', mau: '#B45309', bo: [[880, 0, 0.16, 'triangle', 0.28], [698, 0.16, 0.26, 'triangle', 0.28]] },
    { id: 'loi', icon: '⛔', ten: 'Lỗi', khi: 'Thông báo màu đỏ, Etsy không nhận lệnh gửi tracking, lỗi khi quét', mau: '#B91C1C', bo: [[196, 0, 0.16, 'square', 0.1], [196, 0.2, 0.22, 'square', 0.1]] },
  ];

  function gdDocCaiDatAm() {
    let c = {};
    try { c = JSON.parse(GM_getValue(GD_KHOA_AM, '{}') || '{}') || {}; } catch (e) { c = {}; }
    return {
      bat: c.bat !== false,
      amLuong: Number.isFinite(c.amLuong) ? Math.min(100, Math.max(0, c.amLuong)) : 50,
      tat: c.tat && typeof c.tat === 'object' ? c.tat : Object.fromEntries(GD_DS_AM.filter((a) => a.macDinhTat).map((a) => [a.id, true])),
    };
  }
  function gdLuuCaiDatAm(c) {
    try { GM_setValue(GD_KHOA_AM, JSON.stringify(c)); } catch (e) {}
  }

  let GD_ngCanhAm = null;
  const GD_lanPhat = {};
  // epPhat = true: nghe thu trong bang cai dat (bo qua bat/tat, tab an).
  function gdPhatAm(id, epPhat = false) {
    const c = gdDocCaiDatAm();
    if (!epPhat && (!c.bat || c.tat[id] || document.hidden)) return;
    const am = GD_DS_AM.find((a) => a.id === id);
    if (!am) return;
    const bay = Date.now();
    if (!epPhat && bay - (GD_lanPhat[id] || 0) < 250) return;
    GD_lanPhat[id] = bay;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = GD_ngCanhAm || (GD_ngCanhAm = new AC());
      if (ctx.state === 'suspended' && ctx.resume) ctx.resume().catch(() => {});
      const v = Math.max(0.0002, c.amLuong / 100);
      am.bo.forEach(([f, t, d, kieu, g]) => {
        const o = ctx.createOscillator();
        const gn = ctx.createGain();
        o.type = kieu;
        o.frequency.value = f;
        const s = ctx.currentTime + t;
        gn.gain.setValueAtTime(0.0001, s);
        gn.gain.exponentialRampToValueAtTime(Math.max(0.0002, g * v * 1.2), s + 0.012);
        gn.gain.exponentialRampToValueAtTime(0.0001, s + d);
        o.connect(gn);
        gn.connect(ctx.destination);
        o.start(s);
        o.stop(s + d + 0.03);
      });
    } catch (e) {}
  }

  // Kieu thong bao theo MAU truyen vao (khong phai sua tung cho goi): tinh sac do (hue) cua ma mau.
  function gdKieuTheoMau(mau) {
    const m = String(mau || '').trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (!m) return 'tin';
    let h = m[1];
    if (h.length === 3) h = h.split('').map((x) => x + x).join('');
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const d = max - min;
    if (d < 0.12) return 'tin';
    let hue = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    hue = (hue * 60 + 360) % 360;
    if (hue < 18 || hue >= 330) return 'loi';
    if (hue < 55) return 'canh';
    if (hue >= 80 && hue < 175) return 'xong';
    if (hue >= 185 && hue < 250) return 'chay';
    return 'tin';
  }
  const GD_KIEU_TB = {
    chay: { mau: '#1D4ED8', nen: '#DBEAFE', icon: '⏳' },
    xong: { mau: '#15803D', nen: '#DCFCE7', icon: '✅' },
    canh: { mau: '#B45309', nen: '#FEF3C7', icon: '⚠️' },
    loi: { mau: '#B91C1C', nen: '#FEE2E2', icon: '⛔' },
    tin: { mau: '#44403C', nen: '#F5F5F4', icon: 'ℹ️' },
  };
  const GD_RE_EMOJI_DAU = /^\s*((?:\p{Extended_Pictographic}|[☀-➿])(?:️|‍(?:\p{Extended_Pictographic}|[☀-➿])️?)*)\s*/u;

  function gdChenCssChung() {
    if (document.getElementById('eos-css-chung')) return;
    const st = document.createElement('style');
    st.id = 'eos-css-chung';
    st.textContent = `
      #eos-toast{position:fixed;bottom:24px;right:24px;z-index:2147483646;width:340px;max-width:calc(100vw - 32px);box-sizing:border-box;
        background:#fff;color:#1C1917;border-radius:14px;padding:14px 14px 16px;display:none;gap:12px;align-items:flex-start;overflow:hidden;
        box-shadow:0 12px 32px rgba(28,25,23,.22),0 0 0 1px rgba(28,25,23,.07);font:13px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;cursor:pointer}
      #eos-toast.eos-hien{display:flex;animation:eos-vao .28s cubic-bezier(.2,.9,.3,1.2)}
      @keyframes eos-vao{from{opacity:0;transform:translateY(12px) scale(.97)}to{opacity:1;transform:none}}
      #eos-toast .eos-tb-icon{width:34px;height:34px;flex:none;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:17px;line-height:1}
      #eos-toast .eos-tb-than{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
      #eos-toast .eos-tb-tieude{font-weight:700;font-size:14px;line-height:1.35;white-space:pre-line;overflow-wrap:anywhere}
      #eos-toast .eos-tb-chitiet{color:#57534E;white-space:pre-line;overflow-wrap:anywhere;user-select:text;max-height:40vh;overflow-y:auto}
      #eos-toast .eos-tb-chitiet:empty{display:none}
      #eos-toast .eos-tb-dong{width:26px;height:26px;flex:none;border:none;border-radius:7px;background:#F5F5F4;color:#57534E;cursor:pointer;font:700 14px/1 system-ui,sans-serif}
      #eos-toast .eos-tb-dong:hover{background:#E7E5E4}
      #eos-toast .eos-tb-thanh{position:absolute;left:0;bottom:0;height:4px;width:0;transition:width .35s ease}
      #eos-toast .eos-tb-thanh.eos-dem{transition-property:width;transition-timing-function:linear}
      #eos-toast .eos-tb-thanh.eos-cho{width:35%!important;animation:eos-cho 1.2s ease-in-out infinite}
      @keyframes eos-cho{from{transform:translateX(-100%)}to{transform:translateX(290%)}}
      .eos-vong{position:absolute;inset:-5px;border-radius:50%;pointer-events:none;display:none;
        -webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 5px),#000 calc(100% - 4px));mask:radial-gradient(farthest-side,transparent calc(100% - 5px),#000 calc(100% - 4px))}
      .eos-am-nen{position:fixed;inset:0;z-index:2147483647;background:rgba(28,25,23,.45);display:flex;align-items:center;justify-content:center;font:14px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#1C1917}
      .eos-am-hop{background:#fff;border-radius:16px;width:min(560px,94vw);max-height:88vh;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 18px 48px rgba(0,0,0,.35)}
      .eos-am-dau{display:flex;align-items:center;gap:10px;padding:14px 16px;background:#15803D;color:#fff;font-weight:700;font-size:15px}
      .eos-am-than{padding:14px 16px;overflow-y:auto;display:flex;flex-direction:column;gap:14px}
      .eos-am-dong{display:grid;grid-template-columns:40px minmax(0,1fr) auto;gap:12px;align-items:center;padding:8px 0;border-top:1px solid #F0EEEC}
      .eos-am-nghe{width:36px;height:36px;border:none;border-radius:50%;color:#fff;cursor:pointer;font-size:13px}
      .eos-am-nghe:active,.eos-am-nut:active{transform:scale(.95)}
      .eos-am-nut{height:38px;border:none;border-radius:10px;padding:0 14px;font:600 13px system-ui,sans-serif;cursor:pointer}
      .eos-am-chan{display:flex;gap:8px;padding:12px 16px;border-top:1px solid #F0EEEC}
    `;
    (document.head || document.documentElement).appendChild(st);
  }

  // ---- Trang thai tren bieu tuong thu nho: vong tien do khi dang chay, xanh khi xong, do khi loi ----
  function gdDatTrangThaiBong(kieu, tienDo) {
    const bong = document.getElementById(GD_ID_BONG);
    if (!bong) return;
    if (!bong.dataset.nenGoc) bong.dataset.nenGoc = bong.style.background;
    bong.style.position = 'relative';
    let vong = bong.querySelector('.eos-vong');
    if (!vong) {
      vong = document.createElement('div');
      vong.className = 'eos-vong';
      bong.appendChild(vong);
    }
    GD_HG.clearTimeout(bong._henTrangThai);
    if (kieu === 'chay') {
      const pct = tienDo ? Math.round((tienDo.a / tienDo.b) * 100) : 30;
      vong.style.background = `conic-gradient(#2563EB ${pct}%, rgba(37,99,235,.18) 0)`;
      vong.style.display = 'block';
      bong.style.background = bong.dataset.nenGoc;
    } else if (kieu === 'xong') {
      vong.style.display = 'none';
      bong.style.background = '#15803D';
      bong._henTrangThai = GD_HG.setTimeout(() => { bong.style.background = bong.dataset.nenGoc; }, 3000);
    } else if (kieu === 'loi') {
      vong.style.display = 'none';
      bong.style.background = '#B91C1C';
    } else {
      vong.style.display = 'none';
      bong.style.background = bong.dataset.nenGoc;
    }
  }

  let GD_kieuAmTuDong = '';
  let GD_lucAmTuDong = 0;
  // am: id am thanh de phat; false = khong phat; bo trong = tu phat theo kieu (loi / canh bao, khong lap lai lien tuc).
  function gdHienTheThongBao(text, mau, ms, am) {
    gdChenCssChung();
    let box = document.getElementById('eos-toast');
    if (!box) {
      box = document.createElement('div');
      box.id = 'eos-toast';
      box.setAttribute('role', 'status');
      box.title = 'Bấm để ẩn thông báo';
      box.innerHTML =
        '<div class="eos-tb-icon"></div><div class="eos-tb-than"><div class="eos-tb-tieude"></div><div class="eos-tb-chitiet"></div></div>' +
        '<button type="button" class="eos-tb-dong" aria-label="Đóng thông báo">✕</button><div class="eos-tb-thanh"></div>';
      box.addEventListener('click', () => {
        GD_HG.clearTimeout(box._timer);
        box.classList.remove('eos-hien');
        if (box._kieu === 'loi') gdDatTrangThaiBong('');
      });
      document.body.appendChild(box);
    }
    const kieu = gdKieuTheoMau(mau);
    const k = GD_KIEU_TB[kieu];
    let chu = String(text == null ? '' : text);
    let icon = k.icon;
    const mEmoji = chu.match(GD_RE_EMOJI_DAU);
    if (mEmoji) {
      icon = mEmoji[1];
      chu = chu.slice(mEmoji[0].length);
    }
    const viTriXuong = chu.indexOf('\n');
    const tieuDe = viTriXuong >= 0 ? chu.slice(0, viTriXuong) : chu;
    const chiTiet = viTriXuong >= 0 ? chu.slice(viTriXuong + 1) : '';
    const oIcon = box.querySelector('.eos-tb-icon');
    oIcon.textContent = icon;
    oIcon.style.background = k.nen;
    oIcon.style.color = k.mau;
    box.querySelector('.eos-tb-tieude').textContent = tieuDe;
    box.querySelector('.eos-tb-chitiet').textContent = chiTiet;
    const moi = !box.classList.contains('eos-hien') || box._kieu !== kieu;
    box._kieu = kieu;
    if (moi) {
      box.classList.remove('eos-hien');
      void box.offsetWidth; // chay lai hieu ung truot vao
    }
    box.classList.add('eos-hien');

    // Thanh duoi the: dang chay co "x/y" -> tien do; dang chay khong co so -> thanh chay qua lai;
    // co hen gio an -> dem nguoc; con lai an.
    const thanh = box.querySelector('.eos-tb-thanh');
    thanh.style.background = k.mau;
    thanh.classList.remove('eos-dem', 'eos-cho');
    thanh.style.transitionDuration = '';
    let tienDo = null;
    if (kieu === 'chay') {
      const mSo = String(text).match(/(\d+)\s*\/\s*(\d+)/);
      if (mSo && +mSo[2] > 0 && +mSo[2] <= 500 && +mSo[1] <= +mSo[2]) tienDo = { a: +mSo[1], b: +mSo[2] };
    }
    GD_HG.clearTimeout(box._timer);
    if (tienDo) {
      thanh.style.width = `${Math.max(3, (tienDo.a / tienDo.b) * 100)}%`;
    } else if (kieu === 'chay') {
      thanh.classList.add('eos-cho');
    } else if (ms > 0) {
      thanh.style.transitionDuration = '0s';
      thanh.style.width = '100%';
      void thanh.offsetWidth;
      thanh.classList.add('eos-dem');
      thanh.style.transitionDuration = `${ms}ms`;
      thanh.style.width = '0%';
    } else {
      thanh.style.width = '0%';
    }
    if (ms > 0) {
      box._timer = GD_HG.setTimeout(() => box.classList.remove('eos-hien'), ms);
    }
    gdDatTrangThaiBong(kieu, tienDo);

    if (typeof am === 'string') {
      gdPhatAm(am);
    } else if (am !== false && (kieu === 'loi' || kieu === 'canh')) {
      const bay = Date.now();
      if (kieu !== GD_kieuAmTuDong || bay - GD_lucAmTuDong > 4000) gdPhatAm(kieu === 'loi' ? 'loi' : 'canhBao');
      GD_kieuAmTuDong = kieu;
      GD_lucAmTuDong = bay;
    } else {
      GD_kieuAmTuDong = kieu;
      GD_lucAmTuDong = Date.now();
    }
  }

  // ---- Bang cai dat am thanh (nut 🎵 tren thanh tieu de panel) ----
  function gdMoCaiDatAmThanh() {
    gdChenCssChung();
    const cu = document.getElementById('eos-am-caidat');
    if (cu) cu.remove();
    const c = gdDocCaiDatAm();
    const nen = document.createElement('div');
    nen.id = 'eos-am-caidat';
    nen.className = 'eos-am-nen';
    const dong = GD_DS_AM.map((a) => `
      <div class="eos-am-dong">
        <button type="button" class="eos-am-nghe" data-nghe="${a.id}" style="background:${a.mau}" aria-label="Nghe thử ${a.ten}">▶</button>
        <div><div style="font-weight:700">${a.icon} ${a.ten}</div><div style="font-size:12px;color:#57534E">${a.khi}</div></div>
        <label style="display:flex;align-items:center;gap:6px;font-size:12px;color:#57534E;cursor:pointer">Bật
          <input type="checkbox" data-bat="${a.id}" ${c.tat[a.id] ? '' : 'checked'} style="width:18px;height:18px;accent-color:#15803D"></label>
      </div>`).join('');
    nen.innerHTML = `
      <div class="eos-am-hop" role="dialog" aria-modal="true" aria-label="Cài đặt âm thanh">
        <div class="eos-am-dau"><span style="font-size:18px">🎵</span><span style="flex:1">Âm thanh · Order Scraper</span>
          <button type="button" data-dong style="width:30px;height:30px;border:none;border-radius:8px;background:rgba(255,255,255,.22);color:#fff;cursor:pointer;font:700 15px system-ui">✕</button></div>
        <div class="eos-am-than">
          <label style="display:flex;align-items:center;justify-content:space-between;font-weight:600;cursor:pointer">🔊 Bật âm thanh
            <input type="checkbox" data-tong ${c.bat ? 'checked' : ''} style="width:20px;height:20px;accent-color:#15803D"></label>
          <div style="display:flex;flex-direction:column;gap:6px">
            <label for="eos-am-luong" style="display:flex;justify-content:space-between;font-weight:600">🔉 Âm lượng <span data-so>${c.amLuong}%</span></label>
            <input id="eos-am-luong" type="range" min="0" max="100" step="5" value="${c.amLuong}" style="width:100%;accent-color:#15803D">
          </div>
          <div style="font-size:12px;color:#57534E">Âm không phát khi tab đang ẩn. Bấm ▶ để nghe thử (kể cả khi đang tắt).</div>
          <div>${dong}</div>
        </div>
        <div class="eos-am-chan">
          <button type="button" class="eos-am-nut" data-tatca style="background:#F5F5F4;color:#1C1917">✅ Bật tất cả</button>
          <button type="button" class="eos-am-nut" data-ngehet style="background:#F5F5F4;color:#1C1917">▶ Nghe lần lượt</button>
          <span style="flex:1"></span>
          <button type="button" class="eos-am-nut" data-dong style="background:#15803D;color:#fff">Xong</button>
        </div>
      </div>`;
    const luu = (doi) => { const moi = gdDocCaiDatAm(); doi(moi); gdLuuCaiDatAm(moi); gdCapNhatNutLoa(); };
    nen.addEventListener('click', (e) => {
      const t = e.target;
      if (t === nen || (t.closest && t.closest('[data-dong]'))) { nen.remove(); return; }
      const nghe = t.closest && t.closest('[data-nghe]');
      if (nghe) { gdPhatAm(nghe.dataset.nghe, true); return; }
      if (t.closest && t.closest('[data-ngehet]')) {
        GD_DS_AM.forEach((a, i) => GD_HG.setTimeout(() => gdPhatAm(a.id, true), i * 1100));
        return;
      }
      if (t.closest && t.closest('[data-tatca]')) {
        luu((m) => { m.tat = {}; m.bat = true; });
        nen.querySelectorAll('[data-bat]').forEach((o) => { o.checked = true; });
        nen.querySelector('[data-tong]').checked = true;
      }
    });
    nen.addEventListener('change', (e) => {
      const t = e.target;
      if (t.dataset.bat) luu((m) => { if (t.checked) delete m.tat[t.dataset.bat]; else m.tat[t.dataset.bat] = true; });
      if (t.hasAttribute('data-tong')) luu((m) => { m.bat = t.checked; });
    });
    const truot = nen.querySelector('input[type="range"]');
    truot.addEventListener('input', () => {
      nen.querySelector('[data-so]').textContent = `${truot.value}%`;
      luu((m) => { m.amLuong = Number(truot.value); });
    });
    truot.addEventListener('change', () => gdPhatAm('xongBuoc', true));
    document.body.appendChild(nen);
  }

  // Nut 🔊/🔇 tren thanh tieu de: bam de bat/tat nhanh toan bo am thanh.
  function gdCapNhatNutLoa() {
    const nut = document.getElementById('eos-btn-loa');
    if (!nut) return;
    const bat = gdDocCaiDatAm().bat;
    nut.textContent = bat ? '🔊' : '🔇';
    nut.title = bat ? 'Âm thanh đang bật — bấm để tắt' : 'Âm thanh đang tắt — bấm để bật';
  }
  function gdGanNutAmThanh() {
    const loa = document.getElementById('eos-btn-loa');
    const caiDat = document.getElementById('eos-btn-am');
    [loa, caiDat].forEach((n) => n && n.addEventListener('mousedown', (e) => e.stopPropagation()));
    if (loa) {
      loa.onclick = (e) => {
        e.stopPropagation();
        const c = gdDocCaiDatAm();
        c.bat = !c.bat;
        gdLuuCaiDatAm(c);
        gdCapNhatNutLoa();
        if (c.bat) gdPhatAm('xongBuoc');
      };
    }
    if (caiDat) {
      caiDat.onclick = (e) => {
        e.stopPropagation();
        gdMoCaiDatAmThanh();
      };
    }
    gdCapNhatNutLoa();
  }

  // Bang thong bao chung (tieu de + goi y + cac dong chu, co nut Copy danh sach / Dong). Tra ve Promise xong khi dong bang.
  function hienBangDong({ id, tieuDe, mauDau, goiY, dong }) {
    gdPhatAm('canBan');
    return new Promise((resolve) => {
      const cu = document.getElementById(id);
      if (cu) cu.remove();
      const nen = document.createElement('div');
      nen.id = id;
      nen.style.cssText =
        'position:fixed; inset:0; z-index:2147483647; background:rgba(0,0,0,.45); display:flex; align-items:center; justify-content:center; font-family:sans-serif;';
      const hop = document.createElement('div');
      hop.style.cssText =
        'background:#fff; border-radius:10px; width:min(440px,92vw); max-height:80vh; display:flex; flex-direction:column; box-shadow:0 10px 30px rgba(0,0,0,.35); overflow:hidden;';
      const dau = document.createElement('div');
      dau.style.cssText = `background:${mauDau}; color:#fff; padding:10px 12px; font-weight:700; font-size:14px;`;
      dau.textContent = tieuDe;
      const than = document.createElement('div');
      than.style.cssText = 'padding:8px 12px; overflow-y:auto; font-size:13px; color:#111;';
      const gy = document.createElement('div');
      gy.style.cssText = 'color:#6B7280; font-size:12px; margin-bottom:6px;';
      gy.textContent = goiY;
      than.appendChild(gy);
      dong.forEach((chu) => {
        const d = document.createElement('div');
        d.style.cssText = 'padding:5px 2px; border-top:1px solid #E5E7EB; font-family:ui-monospace,monospace; user-select:text;';
        d.textContent = chu;
        than.appendChild(d);
      });
      const chan = document.createElement('div');
      chan.style.cssText = 'display:flex; gap:6px; padding:10px 12px; border-top:1px solid #E5E7EB;';
      const taoNutBang = (nhan, mau) => {
        const b = document.createElement('button');
        b.textContent = nhan;
        b.className = 'eos-btn';
        b.style.cssText = `flex:1; background:${mau};`;
        return b;
      };
      const dongBang = () => { nen.remove(); resolve(); };
      const nutChep = taoNutBang('📋 Copy danh sách', '#2563EB');
      nutChep.onclick = () => {
        if (typeof GM_setClipboard !== 'undefined') GM_setClipboard(dong.join('\n'), 'text');
        nutChep.textContent = '✓ Đã copy';
      };
      const nutDong = taoNutBang('Đóng', '#1a7f37');
      nutDong.onclick = dongBang;
      chan.appendChild(nutChep);
      chan.appendChild(nutDong);
      hop.appendChild(dau);
      hop.appendChild(than);
      hop.appendChild(chan);
      nen.appendChild(hop);
      nen.addEventListener('click', (e) => { if (e.target === nen) dongBang(); });
      (document.getElementById('etsy-order-scraper-panel') || document.body).appendChild(nen);
    });
  }

  // Don bi bo qua vi dang Payment Processing: "Ma don - Payment Processing".
  function hienBangPaymentProcessing(ds) {
    return hienBangDong({
      id: 'eos-pp-modal',
      tieuDe: `Đã bỏ qua ${ds.length} đơn đang Payment Processing`,
      mauDau: 'linear-gradient(135deg,#D97706,#F59E0B)',
      goiY: 'Các đơn này chưa được xuất vào Excel. Quét lại sau khi Etsy xử lý xong thanh toán.',
      dong: ds.map((ma) => `${ma} - Payment Processing`),
    });
  }

  // Don co ghi chu: "Ma don - Private note, Buyer note".
  function hienBangGhiChu(ds) {
    return hienBangDong({
      id: 'eos-note-modal',
      tieuDe: `${ds.length} đơn có ghi chú`,
      mauDau: 'linear-gradient(135deg,#7C3AED,#8B5CF6)',
      goiY: 'Ghi chú đã được thêm vào ô Personalization (xuống dòng, có nhãn "Buyer note:" / "Private note:").',
      dong: ds.map((d) => `${d.ma} - ${d.loai.join(', ')}`),
    });
  }

  // Nhieu don khac ma cung 1 dia chi: "Ma1 + Ma2 - Ten - dia chi".
  function hienBangTrungDiaChi(ds) {
    return hienBangDong({
      id: 'eos-dup-modal',
      tieuDe: `${ds.length} địa chỉ trùng giữa các đơn khác mã`,
      mauDau: 'linear-gradient(135deg,#DC2626,#EF4444)',
      goiY: 'Các đơn trong cùng 1 dòng giao CÙNG địa chỉ (có thể là khách đặt tách đơn). Trên Sheet nếu gộp thành 1 dòng "mã1, mã2" thì Auto Tracking vẫn nhận cả hai mã.',
      dong: ds.map((g) => `${g.ma.join(' + ')} — ${Array.from(new Set(g.ten.filter(Boolean))).join(' / ') || '(không tên)'} — ${g.diaChi}`),
    });
  }

  // Earnings am hoac > $1000 (thuong do refund): van dien vao file, bao de nguoi dung kiem tra.
  function hienBangEarningsBatThuong(ds) {
    return hienBangDong({
      id: 'eos-earn-modal',
      tieuDe: `${ds.length} đơn có Earnings bất thường`,
      mauDau: 'linear-gradient(135deg,#F59E0B,#EF4444)',
      goiY: `Earnings âm hoặc lớn hơn $${EARNINGS_TOI_DA} (đơn Etsy thường chỉ 0–${EARNINGS_TOI_DA}$) — hay gặp khi đơn có hoàn tiền (refund) làm Etsy tính sai. Số này VẪN được điền vào file, hãy kiểm tra lại các đơn dưới đây.`,
      dong: ds.map((d) => `${d.ma} — ${d.giaTri}`),
    });
  }

  // Ma don khong dung dinh dang Etsy (vd co hau to chu cai): khong quet duoc, da dien Earnings = 0.
  function hienBangMaSaiDinhDang(ds) {
    return hienBangDong({
      id: 'eos-badid-modal',
      tieuDe: `${ds.length} mã đơn không đúng định dạng`,
      mauDau: 'linear-gradient(135deg,#6B7280,#4B5563)',
      goiY: 'Mã đơn Etsy chỉ gồm chữ số. Các mã dưới đây (vd có hậu tố chữ cái) không lấy được Earnings nên đã điền 0.',
      dong: ds,
    });
  }

  async function hienCacBangEarnings(dsBatThuong, dsSaiDinhDang) {
    if (dsBatThuong.length) await hienBangEarningsBatThuong(dsBatThuong);
    if (dsSaiDinhDang.length) await hienBangMaSaiDinhDang(dsSaiDinhDang);
  }

  // Hien lan luot cac bang sau khi xuat xong (cai nay dong roi moi hien cai kia).
  // Don thieu du lieu (v3.37): "Ma don - thieu: ten, size..."; kem canh bao giao dien (neu co) o dau bang.
  function hienBangThieuDuLieu(ds, canhBao = []) {
    return hienBangDong({
      id: 'eos-missing-modal',
      tieuDe: ds.length ? `${ds.length} đơn thiếu dữ liệu` : 'Cảnh báo giao diện Etsy',
      mauDau: 'linear-gradient(135deg,#B91C1C,#F97316)',
      goiY: (canhBao.length ? canhBao.join(' ') + ' ' : '') +
        (ds.length ? 'Các ô dưới đây đang để trống trong file Excel, hãy kiểm tra lại trên Etsy. Nếu rất nhiều đơn cùng thiếu 1 trường thì có thể Etsy đã đổi giao diện.' : ''),
      dong: ds.map((d) => `${d.ma} - thiếu: ${d.thieu.join(', ')}`),
    });
  }

  async function hienCacBangSauKhiQuet(dsPP, dsGhiChu, dsTrung = [], dsEarningsLa = [], dsThieu = [], dsCanhBao = []) {
    if (dsThieu.length || dsCanhBao.length) await hienBangThieuDuLieu(dsThieu, dsCanhBao);
    if (dsPP.length) await hienBangPaymentProcessing(dsPP);
    if (dsGhiChu.length) await hienBangGhiChu(dsGhiChu);
    if (dsTrung.length) await hienBangTrungDiaChi(dsTrung);
    if (dsEarningsLa.length) await hienBangEarningsBatThuong(dsEarningsLa);
  }

  function docTrangThaiPanel() {
    try {
      return JSON.parse(GM_getValue(PANEL_STATE_KEY, '{}')) || {};
    } catch (e) {
      return {};
    }
  }

  function luuTrangThaiPanel(state) {
    const hienTai = docTrangThaiPanel();
    GM_setValue(PANEL_STATE_KEY, JSON.stringify({ ...hienTai, ...state }));
  }

  // Cho phep keo panel bang cach giu chuot vao "tayCam". Neu ha-tha chuot ma
  // KHONG di chuyen (hoac di chuyen rat it), coi la 1 cai click va goi onClick.
  function ganKeoTha(tayCam, panelEl, onClick) {
    let dangKeo = false;
    let daDiChuyen = false;
    let downX = 0;
    let downY = 0;
    let startLeft = 0;
    let startTop = 0;

    tayCam.addEventListener('mousedown', (e) => {
      dangKeo = true;
      daDiChuyen = false;
      const rect = panelEl.getBoundingClientRect();
      panelEl.style.left = `${rect.left}px`;
      panelEl.style.top = `${rect.top}px`;
      panelEl.style.right = 'auto';
      startLeft = rect.left;
      startTop = rect.top;
      downX = e.clientX;
      downY = e.clientY;
      e.preventDefault();
    });

    document.addEventListener('mousemove', (e) => {
      if (!dangKeo) return;
      const dx = e.clientX - downX;
      const dy = e.clientY - downY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) daDiChuyen = true;

      let newLeft = startLeft + dx;
      let newTop = startTop + dy;
      const maxLeft = window.innerWidth - panelEl.offsetWidth;
      const maxTop = window.innerHeight - panelEl.offsetHeight;
      newLeft = Math.min(Math.max(0, newLeft), Math.max(0, maxLeft));
      newTop = Math.min(Math.max(0, newTop), Math.max(0, maxTop));

      panelEl.style.left = `${newLeft}px`;
      panelEl.style.top = `${newTop}px`;
    });

    document.addEventListener('mouseup', () => {
      if (!dangKeo) return;
      dangKeo = false;
      luuTrangThaiPanel({ left: panelEl.style.left, top: panelEl.style.top });
      if (!daDiChuyen && typeof onClick === 'function') onClick();
    });
  }

  // =====================================================================
  // ====== AUTO TRACKING (gop tu script "Etsy Auto Tracking (from Google Sheet)") ======
  // Dien tracking + hang van chuyen tu Google Sheet vao cac don tren trang
  // /your/orders/sold. Toan bo code nam trong module rieng (tranh trung ten ham
  // voi phan Order Scraper o tren); chi giao dien duoc dua vao panel Order Scraper.
  // =====================================================================
  const AutoTracking = (function () {
    // Tham chieu toi cac phan tu giao dien (gan trong buildSection)
    let logBoxEl = null;
    let startBtnEl = null;
    let pauseBtnEl = null;
    let sheetInfoEl = null;
    let sheetCountEl = null;
    let sheetUrlInput = null;
    let canhBaoScriptCuEl = null;

    // Script cu "Etsy Auto Tracking (from Google Sheet)" (v4.8, da gop vao Order Scraper tu
    // v3.0 nhung van con trong Violentmonkey neu chua xoa) tao panel #at-panel va lay nut bang
    // document.getElementById('at-...'). Neu chay song song, 2 vong cung dien tracking vao cung
    // don, tranh nhau mo/dong modal "Complete order" -> khong dien duoc / modal tat ngay.
    function coScriptTrackingCuDangChay() {
      return !!document.getElementById('at-panel');
    }

    function kiemTraScriptCu() {
      const coCu = coScriptTrackingCuDangChay();
      if (canhBaoScriptCuEl) canhBaoScriptCuEl.style.display = coCu ? 'block' : 'none';
      return coCu;
    }

    // Manual overrides if the automatic substring match picks the wrong
    // carrier option. Key = lowercase DVVC/carrier text (or part of it) as it
    // appears in the sheet, value = exact text of the Etsy <option> to pick.
    // Leave empty if the automatic matching (see matchCarrierOption) works
    // fine for your shop.
    const CARRIER_ALIASES = {
      // 'dhl ecommerce': 'DHL',
    };

    // (v3.37: dung chung sleep/sleepNhip o dau file, khong dinh nghia lai o day)

    // Used by the order-code-first / customer-name-fallback order matching.
    function normalizeName(s) {
      return (s || '').replace(/\s+/g, ' ').trim().toLowerCase();
    }

    const RUN_KEY = 'AT_RUNNING';
    const PAUSE_KEY = 'AT_PAUSED';
    // Hop thoai hang loat chi ban su kien 'input' khi nhap o (da chay thuc te: Etsy khong can 'change', it ve lai hon). Cach cu (tung don) van ban ca hai.
    const SU_KIEN_NHAP_O_HANG_LOAT = 'input';

    // Short log lines shown inside the on-page panel (kept separate from the
    // full console log, which stays verbose for debugging).
    const MAX_UI_LOG_LINES = 12;

    function uiLog(text) {
      const box = logBoxEl;
      if (!box) return;
      const time = new Date().toLocaleTimeString('vi-VN', { hour12: false });
      const line = document.createElement('div');
      line.style.cssText =
        'white-space:pre-wrap; word-break:break-word; border-bottom:1px solid rgba(255,255,255,.06); padding:2px 0;';
      line.textContent = `${time} ${text}`;
      box.appendChild(line);
      while (box.children.length > MAX_UI_LOG_LINES) box.removeChild(box.firstChild);
      box.scrollTop = box.scrollHeight;
    }

    // Dich cac loi thuong gap sang tieng Viet ngan gon (console van giu thong bao goc).
    function dichLoi(m) {
      m = String(m || '');
      if (/^Timeout waiting for/i.test(m)) return 'quá thời gian chờ (' + m.replace(/^Timeout waiting for:\s*/i, '') + ')';
      if (/carrier select not found/i.test(m)) return 'không thấy ô chọn DVVC';
      if (/No "Other" option/i.test(m)) return 'DVVC không có mục Other';
      if (/submit button not found/i.test(m)) return 'không thấy nút gửi';
      if (/^HTTP 4(01|03)/.test(m)) return 'Sheet chưa chia sẻ công khai (' + m + ')';
      if (/^HTTP 404/.test(m)) return 'không tìm thấy Sheet (404)';
      if (/network error/i.test(m)) return 'lỗi mạng';
      if (/^timeout$/i.test(m)) return 'hết thời gian tải';
      return m;
    }

    function log(...a) {
      console.log('%c[AutoTrack]', 'color:#0ea5e9;font-weight:bold', ...a);
      let text = a.map((x) => (typeof x === 'object' ? JSON.stringify(x) : String(x))).join(' ');
      text = text.replace(/\s+/g, ' ').trim();
      if (text.length > 90) text = text.slice(0, 87) + '...';
      uiLog(text);
      // v4.0: am thanh theo cac moc chinh cua Auto Tracking
      if (/^✓ Đã hoàn tất \d+ đơn/.test(text)) gdPhatAm('loXong');
      else if (text === 'Xong hết.') gdPhatAm('hoanTat');
      else if (/^Đã tải \d+ đơn/.test(text)) gdPhatAm('xongBuoc');
      else if (/^(⛔|✗)/.test(text)) gdPhatAm('loi');
    }

    // Bam Stop phai dung NGAY, khong doi het thoi gian cho (toi 8s/buoc) cua buoc dang ket:
    // moi vong cho kiem tra co RUN_KEY (xem bamStopGiuaChung) va nem loi dac biet de thoat.
    const STOP_MSG = 'Stopped by user';
    const laLoiDung = (e) => !!e && e.message === STOP_MSG;

    // Gui that bai: bam Complete order nhung Etsy khong nhan (nut quay mai / modal khong dong, thuong do
    // yeu cau batch-complete bi cat ket noi). Cac don sau se loi day chuyen den khi F5 -> DUNG CA LUOT.
    const GUI_LOI_MSG = 'Etsy khong nhan yeu cau gui';
    const laLoiGui = (e) => !!e && e.message === GUI_LOI_MSG;

    // TONG thoi gian tu luc modal mo toi luc bam Complete order la 2 giay (TONG_THAO_TAC_MODAL_MS); 3 thao tac (chon DVVC,
    // dien tracking, bam Complete) moi thao tac bat dau o 1 thoi diem NGAU NHIEN trong khoang do (giong nguoi
    // that, tranh bi Etsy chan). Cac buoc cho khac giu nguyen; thao tac nao den som hon thoi diem thi doi,
    // tre hon thi chay luon. Chia nho de bam Dung thoat ngay.
    const TONG_THAO_TAC_MODAL_MS = 2000; // tong tu luc modal mo toi luc bam Complete (tu v3.16; truoc do ngau nhien 2-5s)
    function lapLichModal(batDau) {
      const tong = TONG_THAO_TAC_MODAL_MS;
      const t1 = tong * (0.2 + Math.random() * 0.6); // bat dau chon DVVC
      const t2 = t1 + (tong - t1) * (0.2 + Math.random() * 0.6); // bat dau dien tracking
      return { t1, t2, t3: tong, choDen: async (t) => {
        while (Date.now() - batDau < t) {
          if (!GM_getValue(RUN_KEY)) throw new Error(STOP_MSG);
          await sleep(Math.min(250, t - (Date.now() - batDau)));
        }
      } };
    }

    async function waitFor(fn, { timeout = 10000, interval = 200, desc = '' } = {}) {
      const start = Date.now();
      while (Date.now() - start < timeout) {
        if (!GM_getValue(RUN_KEY)) throw new Error(STOP_MSG);
        const v = await fn();
        if (v) return v;
        await sleep(interval);
      }
      throw new Error('Timeout waiting for: ' + desc);
    }



    function getOrderIds() {
      return Array.from(document.querySelectorAll('a[href*="order_id="]'))
        .map((a) => {
          const m = a.href.match(/order_id=(\d+)/);
          return m ? m[1] : null;
        })
        .filter((v, i, arr) => v && arr.indexOf(v) === i);
    }

    // Look the row up fresh by order id rather than keeping a DOM reference
    // captured earlier — completing an order re-renders the list (the
    // finished row disappears), which can leave previously-captured element
    // references detached/stale, causing clicks on them to silently do
    // nothing (symptom: "dropdown open" timeouts right after a completion).
    function findRowByOrderId(orderId) {
      const a = document.querySelector(`a[href*="order_id=${orderId}"]`);
      return a ? a.closest('.panel-body-row') : null;
    }

    async function waitForRow(orderId, timeout = 4000) {
      try {
        return await waitFor(() => findRowByOrderId(orderId), {
          timeout,
          interval: 200,
          desc: 'row for order ' + orderId,
        });
      } catch (e) {
        return null;
      }
    }

    // Shipping recipient's name, used as a fallback match key when an order
    // code doesn't turn up a match in the Sheet data (e.g. a cancelled order
    // redone under a different code keeps the same shipping name).
    function getOrderCustomerName(row) {
      // Prefer the "Ship to" summary name (the actual shipping recipient) — a
      // <div class="text-body-smaller strong"> beneath the Ship to accordion.
      // Whether Etsy wraps the text in an extra
      // <span data-test-id="unsanitize"> or not varies per order (confirmed:
      // some orders render it as plain text with no such span at all), so
      // just read the element's own text instead of depending on that span.
      const shipToEl = row.querySelector('.text-body-smaller.strong');
      if (shipToEl && shipToEl.textContent.trim()) return shipToEl.textContent.trim();

      // Fallback: the buyer's account name shown at the top of the order (a
      // dropdown-button holding the name + a chevron icon). The row has other
      // dropdown buttons too (e.g. "Update progress"), so explicitly skip any
      // whose container carries a clg-tooltip — only the action-menu ones do.
      const dropdownButtons = row.querySelectorAll('[data-dropdown-button="true"]');
      for (const btn of dropdownButtons) {
        const container = btn.closest('[data-dropdown-container="true"]');
        if (container && container.querySelector('clg-tooltip')) continue;
        const text = btn.textContent.trim();
        if (text) return text;
      }
      return '';
    }

    function findUpdateProgressTrigger(row) {
      const groups = row.querySelectorAll('[data-dropdown-container="true"]');
      for (const g of groups) {
        const tip = g.querySelector('clg-tooltip');
        if (tip && coChu(tip.textContent, 'updateProgress')) {
          return g.querySelector('[data-dropdown-button="true"]');
        }
      }
      return null;
    }

    async function openCompleteOrderModal(row, orderId) {
      const trigger = findUpdateProgressTrigger(row);
      if (!trigger) return false; // no "Update progress" action on this row -> skip

      // Scroll the row into view first — some pages skip/deprioritise click
      // handling on elements sitting outside the viewport.
      row.scrollIntoView({ block: 'center' });
      await sleepNhip(150, 0.3);

      const container = trigger.closest('[data-dropdown-container="true"]');
      const menu = container.querySelector('[data-dropdown-target="true"]');
      // Check multiple signals (trigger's own aria-expanded as well as the
      // menu's aria-hidden/class) since which one flips first can vary.
      const isOpen = () =>
        trigger.getAttribute('aria-expanded') === 'true' ||
        menu.getAttribute('aria-hidden') === 'false' ||
        !menu.classList.contains('is-closed');

      trigger.click();
      await sleepNhip(250, 0.3);

      try {
        await waitFor(isOpen, { timeout: 8000, desc: 'dropdown open for order ' + orderId });
      } catch (e) {
        // Dropdown never opened in time (page was busy/laggy). Try to close it
        // again so it doesn't sit open and block clicks on the next order.
        trigger.click();
        throw e;
      }

      const completeBtn = Array.from(menu.querySelectorAll('button')).find((b) => coChu(b.textContent, 'completeOrder'));
      if (!completeBtn) {
        // No "Complete order" action (already shipped / cancelled / etc.) -> skip
        trigger.click(); // close the dropdown again
        return false;
      }
      completeBtn.click();

      await waitFor(
        () => document.querySelector(`select[name="carrierNameSelect-${orderId}"]`),
        { timeout: 8000, desc: 'Complete order modal for ' + orderId }
      );
      return true;
    }

    function matchCarrierOption(select, carrierRaw) {
      const carrierNorm = carrierRaw.trim().toLowerCase();

      for (const key of Object.keys(CARRIER_ALIASES)) {
        if (carrierNorm.includes(key)) {
          const wanted = CARRIER_ALIASES[key].toLowerCase();
          const opt = Array.from(select.querySelectorAll('option')).find(
            (o) => o.textContent.trim().toLowerCase() === wanted
          );
          if (opt) return opt;
        }
      }

      const options = Array.from(select.querySelectorAll('option')).filter((o) => {
        const t = o.textContent.trim().toLowerCase();
        return t && !khopChu(t, 'other') && t !== 'select shipping carrier';
      });

      // Exact match wins; otherwise a substring match only counts when the
      // shorter side is at least 3 chars (avoids a tiny option like "US"
      // matching inside an unrelated carrier), preferring the longest option.
      const exact = options.find((o) => o.textContent.trim().toLowerCase() === carrierNorm);
      if (exact) return exact;

      const partial = options.filter((o) => {
        const t = o.textContent.trim().toLowerCase();
        if (Math.min(t.length, carrierNorm.length) < 3) return false;
        return carrierNorm.includes(t) || t.includes(carrierNorm);
      });
      partial.sort((a, b) => b.textContent.trim().length - a.textContent.trim().length);
      return partial[0];
    }

    // suKien: 'ca-hai' (mac dinh: input + change nhu truoc), 'input' (chi input), 'change' (chi change). Che do hang loat cho thu bo bot 1 su kien
    // de Etsy ve lai it hon (xem SU_KIEN_NHAP_O_HANG_LOAT); cach cu (tung don) luon dung 'ca-hai'.
    async function setClgTextInputValue(clgEl, value, suKien = 'ca-hai') {
      const input = await waitFor(
        () => clgEl.shadowRoot && clgEl.shadowRoot.querySelector('input'),
        { timeout: 4000, desc: 'inner <input> of ' + (clgEl.getAttribute('name') || clgEl.tagName) }
      );
      const proto = Object.getPrototypeOf(input);
      const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
      setter.call(input, value);
      // Only 'input' + 'change' — dispatching 'blur' too has been seen to send
      // this custom element (and Etsy's own React tree) into a heavy re-render
      // loop that can hang/crash the tab, especially with DevTools open.
      if (suKien !== 'change') input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
      if (suKien !== 'input') input.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
    }

    async function fillAndSubmit(orderId, tracking, carrierRaw) {
      const lich = lapLichModal(Date.now()); // modal vua mo xong
      const select = document.querySelector(`select[name="carrierNameSelect-${orderId}"]`);
      if (!select) throw new Error('carrier select not found for ' + orderId);

      const matched = matchCarrierOption(select, carrierRaw);

      await lich.choDen(lich.t1); // thao tac 1: chon DVVC
      if (matched) {
        log(`  DVVC: ${matched.textContent.trim()}`);
        setNativeValue(select, matched.value, false);
        select.dispatchEvent(new Event('change', { bubbles: true }));
        // Let Etsy's own React tree finish re-rendering around the select
        // before we touch anything else in the modal.
        await sleepNhip(500, 0.2);
      } else {
        const other = Array.from(select.querySelectorAll('option')).find((o) => khopChu(o.textContent, 'other'));
        if (!other) throw new Error('No "Other" option found in carrier select');
        log(`  DVVC: Other (${carrierRaw})`);
        setNativeValue(select, other.value, false);
        select.dispatchEvent(new Event('change', { bubbles: true }));
        // Selecting "Other" makes the custom carrier-name field appear/enable;
        // give the app a moment to settle before we grab and fill it — doing
        // this too fast back-to-back is what tends to freeze the tab.
        await sleepNhip(500, 0.2);

        const carrierInput = await waitFor(
          () => document.querySelector(`clg-text-input[name="carrierName-${orderId}"]`),
          { timeout: 3000, desc: 'custom carrier text input' }
        );
        await setClgTextInputValue(carrierInput, carrierRaw);
        await sleepNhip(300, 0.3);
      }

      await lich.choDen(lich.t2); // thao tac 2: dien tracking
      const trackingInput = await waitFor(
        () => document.querySelector(`clg-text-input[name="trackingCode-${orderId}"]`),
        { timeout: 3000, desc: 'tracking number input' }
      );
      await setClgTextInputValue(trackingInput, tracking);

      await sleepNhip(500, 0.2);

      // The modal's own footer button, not the dropdown menu item -> exclude
      // anything still living inside a dropdown container.
      const submitBtn = Array.from(document.querySelectorAll('button')).find(
        (b) =>
          khopChu(b.textContent, 'completeOrder') &&
          !b.closest('[data-dropdown-target="true"]')
      );
      if (!submitBtn) throw new Error('Modal submit button not found');

      try {
        await waitFor(() => !submitBtn.disabled, { timeout: 5000, desc: 'submit button enabled' });
      } catch (e) {
        if (laLoiDung(e)) throw e;
        throw new Error(GUI_LOI_MSG); // nut ket o trang thai quay/khoa
      }
      await lich.choDen(lich.t3); // thao tac 3: bam Complete order (tong 2s ke tu luc modal mo)
      submitBtn.click();

      try {
        await waitFor(
          () => !document.querySelector(`select[name="carrierNameSelect-${orderId}"]`),
          { timeout: 8000, desc: 'modal closed for ' + orderId }
        );
      } catch (e) {
        if (laLoiDung(e)) throw e;
        throw new Error(GUI_LOI_MSG); // gui xong nhung modal khong dong = Etsy khong nhan
      }
    }

    function closeModalIfOpen(orderId) {
      const select = document.querySelector(`select[name="carrierNameSelect-${orderId}"]`);
      if (!select) return;
      const cancelBtn = Array.from(document.querySelectorAll('button')).find((b) => khopChu(b.textContent, 'cancel'));
      if (cancelBtn) cancelBtn.click();
    }

    // ---------------------------------------------------------------------
    // Load tracking data straight from a Google Sheets link (no copy/paste),
    // via the CSV export endpoint. Requires the sheet's sharing set to
    // "Anyone with the link" (Viewer) — otherwise Google serves an HTML
    // sign-in page instead of CSV, which is detected and reported. The CSV
    // export always includes the real header row, so columns are matched by
    // name (ORDER CODE / FULL NAME / TRACKING / DVVC) instead of guessing a
    // fixed position.
    // ---------------------------------------------------------------------

    let sheetMap = null; // orderId -> { tracking, carrier }
    let sheetMapByName = null; // normalized customer name -> [{ code, tracking, carrier }, ...] (fallback)
    let sheetTatCaId = null; // Set moi ma don XUAT HIEN tren Sheet (ke ca dong chua co tracking)
    let sheetTatCaTen = null; // Set ten khach (chuan hoa) cua moi dong tren Sheet

    function extractSheetIdAndGid(url) {
      const idMatch = (url || '').match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
      if (!idMatch) return null;
      const gidMatch = url.match(/[?&#]gid=(\d+)/);
      return { sheetId: idMatch[1], gid: gidMatch ? gidMatch[1] : '0' };
    }

    function gmFetchTextOnce(url, anonymous, timeoutMs = 30000) {
      return new Promise((resolve, reject) => {
        GM_xmlhttpRequest({
          method: 'GET',
          url,
          anonymous: !!anonymous, // true = khong gui cookie Google (tranh 401 do dang nhap nhieu tai khoan)
          timeout: timeoutMs,
          onload: (res) => {
            if (res.status >= 200 && res.status < 300) resolve(res.responseText);
            else reject(new Error('HTTP ' + res.status));
          },
          onerror: () => reject(new Error('network error')),
          ontimeout: () => reject(new Error('timeout')),
        });
      });
    }

    // One retry on a transient failure (network blip / timeout / 5xx); a 4xx
    // (e.g. 403/404) won't get better by retrying, so it fails immediately.
    // Tai CSV cua Sheet: Sheet lon / mang cham / Google cham thi mot lan co the qua han ("timeout"), nen thu toi 3 lan, tang dan thoi gian cho
    // (30s -> 45s -> 60s) va xen ke co / khong gui cookie Google (cookie lam Google chuyen huong cham khi dang nhap nhieu tai khoan).
    // 401/403: thu ngay khong cookie 1 lan; cac loi 4xx khac (404...) khong thu lai vi khong khac di.
    async function gmFetchText(url) {
      const lan = [[false, 30000], [true, 45000], [false, 60000]];
      let loiCuoi;
      for (let i = 0; i < lan.length; i++) {
        try {
          return await gmFetchTextOnce(url, lan[i][0], lan[i][1]);
        } catch (e) {
          loiCuoi = e;
          if (/^HTTP 40[13]/.test(e.message)) {
            if (lan[i][0]) throw e; // da thu khong cookie roi van 401/403
            return gmFetchTextOnce(url, true, 45000);
          }
          if (/^HTTP 4/.test(e.message)) throw e;
          if (i < lan.length - 1) {
            log(`  Tải chậm/lỗi (${dichLoi(e.message)}), thử lại lần ${i + 2}/${lan.length}...`);
            await sleep(1500);
          }
        }
      }
      throw loiCuoi;
    }

    // Minimal RFC4180-ish CSV parser: handles quoted fields with embedded
    // commas, real newlines, and escaped "" quotes — which is exactly how
    // Google's CSV export represents a wrapped multi-line cell.
    function parseCsv(text) {
      const rows = [];
      let row = [];
      let field = '';
      let inQuotes = false;
      for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (inQuotes) {
          if (c === '"') {
            if (text[i + 1] === '"') {
              field += '"';
              i++;
            } else {
              inQuotes = false;
            }
          } else {
            field += c;
          }
        } else if (c === '"') {
          inQuotes = true;
        } else if (c === ',') {
          row.push(field);
          field = '';
        } else if (c === '\r') {
          // ignore; \n (below) is what ends the row
        } else if (c === '\n') {
          row.push(field);
          field = '';
          rows.push(row);
          row = [];
        } else {
          field += c;
        }
      }
      if (field.length || row.length) {
        row.push(field);
        rows.push(row);
      }
      return rows;
    }

    // Only orders placed within this many days are kept when loading a sheet —
    // older rows are skipped entirely (not matched, not filled).
    const RECENT_DAYS_LIMIT = 10;

    // Parses "D/M/YY", "D/M/YYYY" (day-first, matching this sheet's ORDER DATE
    // convention, e.g. "20/5/26") or an ISO "YYYY-MM-DD" date string. Returns
    // null if it doesn't look like a date at all (in which case the row is
    // kept rather than guessed away).
    function parseSheetDate(str) {
      const s = (str || '').trim();
      if (!s) return null;

      let m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
      if (m) {
        const d = parseInt(m[1], 10);
        const mo = parseInt(m[2], 10);
        let y = parseInt(m[3], 10);
        if (y < 100) y += 2000;
        const dt = new Date(y, mo - 1, d);
        return isNaN(dt.getTime()) ? null : dt;
      }

      m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
      if (m) {
        const dt = new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10));
        return isNaN(dt.getTime()) ? null : dt;
      }

      return null;
    }

    function isWithinRecentDays(date, days) {
      const cutoff = new Date();
      cutoff.setHours(0, 0, 0, 0);
      cutoff.setDate(cutoff.getDate() - days);
      return date >= cutoff;
    }

    // The TRACKING column sometimes holds a free-text note instead of a real
    // tracking code (e.g. "NGOÀI US", "Priority") — a placeholder meaning
    // "not a trackable US shipment" rather than an actual tracking number.
    // Reject anything that doesn't look like a real carrier tracking code:
    // no whitespace, long enough, and containing at least some digits (a
    // purely-alphabetic word like "Priority" is never a real tracking number).
    function looksLikeTrackingNumber(str) {
      const s = (str || '').trim();
      if (s.length < 8) return false;
      if (/\s/.test(s)) return false;
      if (!/\d/.test(s)) return false;
      return true;
    }

    // Finds a header column by trying keyword groups in priority order (all
    // header cells checked against the first group before falling back to the
    // next) — e.g. "ORDER DATE" contains the bare substring "ORDER", so a
    // single flat keyword list risked matching the date column instead of the
    // real "ORDER CODE" column whenever the date column came first.
    function findColPriority(header, tiers) {
      for (const tier of tiers) {
        const idx = header.findIndex((h) => tier.some((k) => h.includes(k)));
        if (idx !== -1) return idx;
      }
      return -1;
    }

    function parseSheetCsv(text) {
      const rows = parseCsv(text).filter((r) => r.some((c) => c.trim() !== ''));
      if (!rows.length) return { ok: false, rowCount: 0 };

      const header = rows[0].map((h) => h.trim().toUpperCase());
      const colOrder = findColPriority(header, [
        ['ORDER CODE'],
        ['ORDERNUMBER', 'ORDER NUMBER'],
        ['ORDER ID'],
        ['MA DON', 'MÃ ĐƠN'],
        ['ORDER'],
      ]);
      const colName = findColPriority(header, [['FULL NAME'], ['NAME'], ['CUSTOMER']]);
      const colTracking = findColPriority(header, [['TRACKING']]);
      const colCarrier = findColPriority(header, [
        ['DVVC'],
        ['CARRIER'],
        ['VAN CHUYEN', 'VẬN CHUYỂN'],
      ]);
      const colDate = findColPriority(header, [['ORDER DATE'], ['DATE', 'NGAY', 'NGÀY']]);

      if (colOrder === -1 || colTracking === -1) {
        return { ok: false, header, colOrder, colTracking };
      }

      const map = {};
      const mapByName = {};
      const order = [];
      const tatCaId = new Set();
      const tatCaTen = new Set();
      let count = 0;
      let skippedOld = 0;
      let skippedNotTracking = 0;
      for (let i = 1; i < rows.length; i++) {
        const cells = rows[i];
        const dsMa = tachMaDon(cells[colOrder]);
        const tracking = (cells[colTracking] || '').trim();
        const carrier = colCarrier !== -1 ? (cells[colCarrier] || '').trim() : '';
        if (dsMa.length) {
          dsMa.forEach((maDon) => {
            tatCaId.add(maDon);
            const goc = maDonGoc(maDon);
            if (goc) tatCaId.add(goc); // "12345a" cung tinh la co don 12345 tren Sheet
          });
          if (colName !== -1) {
            const tenDong = normalizeName(cells[colName]);
            if (tenDong) tatCaTen.add(tenDong);
          }
        }
        if (!dsMa.length || !tracking) continue; // order not shipped yet -> skip
        if (!looksLikeTrackingNumber(tracking)) {
          // A note like "NGOÀI US" / "Priority" instead of a real tracking
          // code -> not something we can fill into Etsy, skip it.
          skippedNotTracking++;
          continue;
        }

        if (colDate !== -1) {
          const date = parseSheetDate(cells[colDate]);
          if (date && !isWithinRecentDays(date, RECENT_DAYS_LIMIT)) {
            skippedOld++;
            continue;
          }
        }

        // Moi ma don trong o (1 hoac nhieu don gop) deu dung CHUNG tracking + hang cua dong nay.
        dsMa.forEach((orderId) => {
          if (!(orderId in map)) order.push(orderId);
          map[orderId] = { tracking, carrier };
          if (colName !== -1) {
            const name = normalizeName(cells[colName]);
            if (name) (mapByName[name] = mapByName[name] || []).push({ code: orderId, tracking, carrier });
          }
          count++;
        });
      }
      return { ok: true, map, mapByName, order, tatCaId, tatCaTen, count, rowCount: rows.length - 1, skippedOld, skippedNotTracking };
    }

    // Ma don tren Sheet co the co hau to chu cai khi 1 don tach nhieu goi: "12345", "12345a", "12345b".
    // Tra ve phan so ("12345") de so voi ma don that tren Etsy.
    function maDonGoc(code) {
      const m = String(code || '').trim().match(/^(\d+)\s*[a-z]?$/i);
      return m ? m[1] : null;
    }

    // O ORDER CODE co the GOP nhieu don cua cung 1 khach (khach dat tach don cung dia chi): "4273360170, 4268523697" (thu tu bat ky).
    // Tach thanh tung ma don (>= 8 chu so, co the kem 1 chu cai hau to); chi tach khi co tu 2 ma tro len, con lai giu nguyen nhu cu.
    function tachMaDon(cell) {
      const t = String(cell || '').trim();
      const ds = t.match(/\d{8,}[a-z]?/gi) || [];
      if (ds.length >= 2) return Array.from(new Set(ds));
      return t ? [t] : [];
    }

    function lookupTracking(orderId, customerName) {
      if (!sheetMap) return { orderId, found: false };
      let entry = sheetMap[orderId];
      let byName = false;
      // Khong khop ma don hoan toan -> so den TEN khach; trung ten thi PHAI so lai ma don tren Sheet:
      // chi nhan khi ma do la ma don Etsy + (tuy chon) 1 chu cai ("12345", "12345a", "12345b").
      // Ten trung nhung ma don khac han (don khac cua cung 1 khach) -> KHONG nhan.
      if (!entry && customerName && sheetMapByName) {
        const dsTheoTen = sheetMapByName[normalizeName(customerName)] || [];
        const khop = dsTheoTen.filter((e) => maDonGoc(e.code) === String(orderId));
        entry = khop.length ? khop[khop.length - 1] : null;
        byName = !!entry;
      }
      if (entry) return { orderId, found: true, tracking: entry.tracking, carrier: entry.carrier, byName, maSheet: entry.code };
      // Khong co tracking hop le: phan biet "co dong tren Sheet nhung chua co tracking" va "khong co tren Sheet".
      const coTrenSheet = !!(sheetTatCaId && sheetTatCaId.has(orderId));
      return { orderId, found: false, coTrenSheet };
    }

    // Returns true if a real "open modal / fill / submit" attempt happened
    // (used by runAll to decide how long to pause before the next order —
    // a quick skip shouldn't cost the same settle time as a real completion).
    async function processOrder(orderId) {
      // Fetch the row first — completing an order re-renders the list (see
      // findRowByOrderId), and we also need the customer name off of it as a
      // fallback match key in case the order code itself doesn't match.
      const row = await waitForRow(orderId);
      if (!row) {
        return false; // order no longer on page -> skip silently
      }
      const customerName = getOrderCustomerName(row);

      log(`Đơn ${orderId}${customerName ? ' (' + customerName + ')' : ''}...`);

      const result = lookupTracking(orderId, customerName);

      if (!result.found) {
        if (result.coTrenSheet) {
          log('  Chưa tìm được Tracking → bỏ qua.');
        } else {
          log('  Chưa tìm được trên Sheet → bỏ qua.');
          khongCoTrenSheet.push({ orderId, name: customerName || '' });
        }
        return false;
      }
      log(`  Thấy${result.byName ? ' (theo tên + mã đơn ' + result.maSheet + ')' : ''}: ${result.tracking} / ${result.carrier || '?'}`);

      if (!result.carrier) {
        log('  Thiếu DVVC trong Sheet → bỏ qua.');
        return false;
      }

      const opened = await openCompleteOrderModal(row, orderId);
      if (!opened) {
        log('  Đơn không có nút Complete order → bỏ qua.');
        return false;
      }

      try {
        await fillAndSubmit(orderId, result.tracking, result.carrier);
        log('  ✓ Đã điền xong.');
      } catch (e) {
        closeModalIfOpen(orderId);
        if (laLoiGui(e)) throw e; // dung ca luot, xu ly o runAllImpl
        if (!laLoiDung(e)) log('  ✗ Lỗi khi điền: ' + dichLoi(e.message));
      }
      return true;
    }

    // Co "dang co 1 vong runAll chay" - chan viec 2 vong chay SONG SONG tren cung cac don
    // (2 vong cung bam menu "Update progress" cua 1 don -> bam dong/mo chong nhau -> ket).
    let vongDangChay = false;
    let khongCoTrenSheet = []; // don chua tim thay tren Sheet trong luot chay hien tai
    let dangKhoiDong = false; // dang tai Sheet sau khi bam Start, chua vao runAll

    async function runAll() {
      if (vongDangChay) {
        log('Đang chạy rồi, bỏ qua lần bấm trùng.');
        return;
      }
      vongDangChay = true;
      try {
        // Trang co o tich chon don (clg-checkbox) -> chay HANG LOAT; khong thi chay tung don nhu cu.
        if (HANG_LOAT && coGiaoDienHangLoat()) await runAllBulkImpl();
        else await runAllImpl();
      } finally {
        vongDangChay = false;
      }
    }

    // Bang thong bao cac don chua tim thay tren Sheet sau khi chay xong toan bo.
    function hienBangKhongCoTrenSheet(ds) {
      gdPhatAm('canBan');
      const cu = document.getElementById('eos-at-modal');
      if (cu) cu.remove();
      const nen = document.createElement('div');
      nen.id = 'eos-at-modal';
      nen.style.cssText =
        'position:fixed; inset:0; z-index:2147483647; background:rgba(0,0,0,.45); display:flex; align-items:center; justify-content:center; font-family:sans-serif;';
      const hop = document.createElement('div');
      hop.style.cssText =
        'background:#fff; border-radius:10px; width:min(420px,92vw); max-height:80vh; display:flex; flex-direction:column; box-shadow:0 10px 30px rgba(0,0,0,.35); overflow:hidden;';
      const dau = document.createElement('div');
      dau.style.cssText = 'background:linear-gradient(135deg,#1a7f37,#22a745); color:#fff; padding:10px 12px; font-weight:700; font-size:14px;';
      dau.textContent = `Chưa tìm được trên Sheet (${ds.length} đơn)`;
      const than = document.createElement('div');
      than.style.cssText = 'padding:8px 12px; overflow-y:auto; font-size:13px; color:#111;';
      const bang = document.createElement('table');
      bang.style.cssText = 'width:100%; border-collapse:collapse;';
      bang.innerHTML = '<tr style="text-align:left; color:#6B7280; font-size:12px;"><th style="padding:4px 6px;">Mã đơn</th><th style="padding:4px 6px;">Tên khách</th></tr>';
      ds.forEach((d) => {
        const tr = document.createElement('tr');
        tr.style.cssText = 'border-top:1px solid #E5E7EB;';
        const td1 = document.createElement('td');
        td1.style.cssText = 'padding:5px 6px; font-family:ui-monospace,monospace; user-select:text;';
        td1.textContent = d.orderId;
        const td2 = document.createElement('td');
        td2.style.cssText = 'padding:5px 6px; user-select:text;';
        td2.textContent = d.name;
        tr.appendChild(td1);
        tr.appendChild(td2);
        bang.appendChild(tr);
      });
      than.appendChild(bang);
      const chan = document.createElement('div');
      chan.style.cssText = 'display:flex; gap:6px; padding:10px 12px; border-top:1px solid #E5E7EB;';
      const nutChep = taoNut('📋 Copy mã đơn', '#2563EB');
      nutChep.onclick = () => {
        const text = ds.map((d) => d.orderId).join('\n');
        if (typeof GM_setClipboard !== 'undefined') GM_setClipboard(text, 'text');
        nutChep.textContent = '✓ Đã copy';
      };
      const nutDong = taoNut('Đóng', '#1a7f37');
      nutDong.onclick = () => nen.remove();
      chan.appendChild(nutChep);
      chan.appendChild(nutDong);
      hop.appendChild(dau);
      hop.appendChild(than);
      hop.appendChild(chan);
      nen.appendChild(hop);
      nen.addEventListener('click', (e) => { if (e.target === nen) nen.remove(); });
      // Gan vao panel de dung chung CSS nut (.eos-btn); khung panel khong co transform nen van phu kin man hinh.
      (document.getElementById('etsy-order-scraper-panel') || document.body).appendChild(nen);
    }


    // ================== CHE DO HANG LOAT (v3.22) ==================
    // Thay vi mo modal "Complete order" cho TUNG don: quet het don tren trang, lay tracking tu Sheet, roi (theo tung lo
    // SO_DON_MOI_LO don) TICH CHON cac don co tracking -> "Update progress" -> "Complete order" -> hop thoai "Complete N orders"
    // chung: dien hang van chuyen + tracking cho tung don (ghep theo MA DON nam trong name= cua o chon) -> kiem tra lai TUNG dong
    // (ma don, ten nguoi mua, thanh pho, so tien khop danh sach) -> chi khi khop het moi bam "Complete orders".
    // Etsy gui email bao giao hang cho khach khi bam nen khong tu bam neu co bat ky dong nao lech.
    const HANG_LOAT = true; // false = quay lai cach cu (tung don mot)
    const DO_TRE_NHAP_O_MS = 400; // nghi sau moi lan nhap/chon 1 o trong hop thoai hang loat (de trang ve lai kip, khong treo tab)
    const SO_DON_MOI_LO = 50; // lo 5 don chay muot (v3.26); tang len 50 (v3.27) - dua vao choTrangYen() de tu giam toc khi trang nang // so don toi da moi lan "Complete orders" (khong ro Etsy co gioi han khong -> chia lo nho cho an toan)
    const LOI_HANG_LOAT = 'Hop thoai hang loat khong khop';
    const laLoiHangLoat = (e) => !!e && String(e.message).indexOf(LOI_HANG_LOAT) === 0;
    // Etsy hien ten/dia chi trong hop thoai hang loat bi ma hoa 2 lan (vd O'Brien -> chu "O&#39;Brien"): giai ma thuc the HTML (1 lan) va gop
    // cac dau nhay cong (’ ‘ ` ´) thanh ' truoc khi so sanh, de so voi danh sach khong bi lech.
    const giaiMaThucThe = (v) => {
      const t = document.createElement('textarea');
      t.innerHTML = String(v || '');
      return t.value;
    };
    const chuanHoaChu = (v) => giaiMaThucThe(v).replace(/[’‘`´]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();
    const laySoTienTuChu = (v) => {
      const m = /\$\s?([\d,]+\.\d{2})/.exec(String(v || ''));
      return m ? m[1].replace(/,/g, '') : '';
    };

    function coGiaoDienHangLoat() {
      return !!document.querySelector('.panel-body-row clg-checkbox');
    }

    // v3.37: kiem tra giao dien TRUOC khi tai Sheet / dien tracking. Tra ve mo ta loi (dung han), khong loi thi ''.
    // Trang khong co don nao thi khong coi la loi (vong chay tu bao "Trang nay co 0 don").
    function loiGiaoDienTracking() {
      const ids = getOrderIds();
      if (!ids.length) return '';
      const ngonNgu = canhBaoNgonNgu();
      const them = ngonNgu ? ' ' + ngonNgu : '';
      const rows = ids.map(findRowByOrderId).filter(Boolean);
      if (!rows.length) {
        return `Etsy có thể đã đổi giao diện: thấy ${ids.length} mã đơn nhưng không thấy khung đơn hàng (.panel-body-row). Chưa điền gì.${them}`;
      }
      const coOTich = rows.some((r) => r.querySelector('clg-checkbox'));
      const coNutUpdate = rows.some((r) => !!findUpdateProgressTrigger(r));
      if (!coOTich && !coNutUpdate) {
        return `Không thấy ô tích chọn đơn (clg-checkbox) lẫn nút "Update progress" ở đơn nào. Nếu đang ở tab đơn đã hoàn tất thì không có gì để điền; nếu không, Etsy có thể đã đổi giao diện. Chưa điền gì.${them}`;
      }
      return '';
    }

    // Nghi ngau nhien min..max ms (giong nguoi that); bam Dung thi thoat ngay.
    async function nghiNgauNhien(min, max) {
      const tong = min + Math.floor(Math.random() * (max - min + 1));
      for (let t = 0; t < tong; t += 250) {
        if (!GM_getValue(RUN_KEY)) throw new Error(STOP_MSG);
        await sleep(Math.min(250, tong - t));
      }
    }

    async function choTamDung() {
      while (GM_getValue(PAUSE_KEY)) {
        capNhatTrangThaiNut();
        await sleep(300);
        if (!GM_getValue(RUN_KEY)) break;
      }
      if (!GM_getValue(RUN_KEY)) throw new Error(STOP_MSG);
      capNhatTrangThaiNut();
    }

    // Dong co nut "Complete order" bam duoc (khong bi khoa nhu don Payment Processing)?
    // QUAN TRONG: trong 1 dong co NHIEU menu tha xuong (menu ten nguoi mua "View user profile..." nam TRUOC menu Update progress),
    // nen phai tim nut "Complete order" trong TAT CA menu cua dong, khong chi menu dau tien.
    function hoanTatDuocTrenDong(row) {
      const btn = Array.from(row.querySelectorAll('[data-dropdown-target="true"] button')).find((b) => coChu(b.textContent, 'completeOrder'));
      return !!btn && !btn.disabled && !btn.classList.contains('is-disabled');
    }

    // Ten nguoi mua / thanh pho / so tien cua don tren DANH SACH (de doi chieu voi hop thoai hang loat).
    function thongTinDonTrenDanhSach(row) {
      const tenBtn = row.querySelector('button.btn-link.strong[data-dropdown-button="true"]');
      const link = row.querySelector('a[href*="order_id="]');
      const khoiGia = link ? link.closest('div') : null;
      // Dong tom tat dia chi duoi ten nguoi nhan ("Riverton, NJ" o My, "Guelph, Canada" o nuoc ngoai) - chinh la chu hop thoai hien.
      const tenNhan = row.querySelector('.text-body-smaller.strong');
      const tomTatEl = tenNhan && tenNhan.parentElement ? tenNhan.parentElement.querySelector('span.text-body-smaller') : null;
      return {
        tomTat: chuanHoaChu(tomTatEl ? tomTatEl.textContent : ''),
        ten: chuanHoaChu(tenBtn ? tenBtn.textContent : getOrderCustomerName(row)),
        thanhPho: chuanHoaChu((row.querySelector('span.city') || {}).textContent),
        bang: chuanHoaChu((row.querySelector('span.state') || {}).textContent),
        tong: laySoTienTuChu(khoiGia ? khoiGia.textContent : row.textContent),
      };
    }

    function dangChonO(cb) {
      return cb.hasAttribute('checked') || cb.checked === true;
    }

    async function datChonDon(cb, bat) {
      if (dangChonO(cb) === bat) return true;
      if (cb.scrollIntoView) cb.scrollIntoView({ block: 'center' });
      const thu = async () => {
        try {
          await waitFor(() => dangChonO(cb) === bat, { timeout: 1500, interval: 100, desc: 'o tich don' });
          return true;
        } catch (e) {
          if (laLoiDung(e)) throw e;
          return false;
        }
      };
      cb.click();
      if (await thu()) return true;
      const inner = cb.shadowRoot && cb.shadowRoot.querySelector('input');
      if (inner) {
        inner.click();
        if (await thu()) return true;
      }
      return false;
    }

    async function boChonTatCa() {
      const dsDangChon = Array.from(document.querySelectorAll('.panel-body-row clg-checkbox')).filter(dangChonO);
      for (const cb of dsDangChon) await datChonDon(cb, false);
    }

    const nutBiKhoa = (b) => b.hasAttribute('disabled') || b.getAttribute('aria-disabled') === 'true' || b.classList.contains('is-disabled');

    // Moi nut "Update progress" NGOAI cac dong don (thanh chon hang loat). Tim rong (clg-chip-button / clg-button / button / [role=button]) vi
    // thanh nay doi giao dien theo do rong man hinh / so don chon; chu phai bat dau bang "Update progress".
    function timTatCaNutUpdateProgress() {
      return Array.from(document.querySelectorAll('clg-chip-button, clg-button, button, [role="button"]')).filter((b) => {
        if (b.closest('.panel-body-row')) return false;
        const chu = chuanHoaChu(b.textContent);
        return CHU_GIAO_DIEN.updateProgress.some((c) => chu.startsWith(c)) && chu.length < 40;
      });
    }

    function timNutUpdateProgressHangLoat() {
      return timTatCaNutUpdateProgress().find((b) => !nutBiKhoa(b)) || null;
    }

    function timHopThoaiHangLoat() {
      for (const m of document.querySelectorAll('.wt-overlay__modal')) {
        const h = m.querySelector('h3');
        if (h && /^Complete \d+ orders?$/i.test(h.textContent.trim()) && m.querySelector('select[name^="carrierNameSelect-"]')) return m;
      }
      return null;
    }

    function huyHopThoaiHangLoat() {
      const m = timHopThoaiHangLoat() || document.querySelector('.wt-overlay__modal');
      if (!m) return;
      const huy = Array.from(m.querySelectorAll('button')).find((b) => khopChu(b.textContent, 'cancel'));
      if (huy) huy.click();
    }

    function docGiaTriClg(el) {
      const inner = el && el.shadowRoot && el.shadowRoot.querySelector('input');
      return String(inner ? inner.value : (el && el.value) || '');
    }

    // Mo hop thoai "Complete N orders" cho cac don dang duoc tich: Update progress -> Complete order.
    async function moHopThoaiHangLoat() {
      let nut;
      try {
        // Cho toi 15s: sau khi tich nhieu don, Etsy can thoi gian cap nhat thanh chon hang loat.
        nut = await waitFor(timNutUpdateProgressHangLoat, { timeout: 15000, desc: 'nut Update progress (thanh chon hang loat)' });
      } catch (e) {
        if (laLoiDung(e)) throw e;
        const ds = timTatCaNutUpdateProgress();
        log(`  (Chẩn đoán: thấy ${ds.length} nút "Update progress", ${ds.filter(nutBiKhoa).length} nút bị khoá; đang tích ${document.querySelectorAll('.panel-body-row clg-checkbox[checked]').length} đơn.)`);
        throw e;
      }
      await nghiNgauNhien(300, 800);
      nut.click();
      const menu = nut.closest('clg-menu') || (nut.getAttribute('aria-controls') ? document.getElementById(nut.getAttribute('aria-controls')) : null);
      const laMo = () => (!!menu && menu.hasAttribute('open')) || nut.getAttribute('aria-expanded') === 'true';
      try {
        await waitFor(laMo, { timeout: 2500, interval: 100, desc: 'menu Update progress mo' });
      } catch (e) {
        if (laLoiDung(e)) throw e;
        nut.click(); // lan dau co the bi "nuot"
        await waitFor(laMo, { timeout: 3000, interval: 100, desc: 'menu Update progress mo' });
      }
      const muc = await waitFor(
        () =>
          Array.from((menu || document).querySelectorAll('clg-action-list-item')).find(
            (i) => !i.closest('.panel-body-row') && khopChu(i.textContent, 'completeOrder')
          ),
        { timeout: 4000, desc: 'muc Complete order trong menu' }
      );
      await nghiNgauNhien(300, 800);
      muc.click();
      return waitFor(timHopThoaiHangLoat, { timeout: 10000, desc: 'hop thoai Complete N orders' });
    }

    // Nghi toi thieu DO_TRE_NHAP_O_MS roi DOI TRANG "YEN": cac khung hinh (requestAnimationFrame) den nhanh (<50ms) 2 lan lien tiep.
    // Hop thoai cang nhieu don thi moi lan doi 1 o Etsy ve lai cang lau -> tu cho lau hon, khong de cac lenh don lai lam treo tab.
    // Toi da 4s moi lan; tab an (khong co khung hinh) thi chi nghi toi thieu.
    async function choTrangYen() {
      await sleepNhip(DO_TRE_NHAP_O_MS, 0.2);
      const batDau = Date.now();
      let yen = 0;
      while (yen < 2 && Date.now() - batDau < 4000 && !document.hidden) {
        if (!GM_getValue(RUN_KEY)) throw new Error(STOP_MSG);
        const t0 = performance.now();
        await Promise.race([new Promise((r) => requestAnimationFrame(() => r())), sleep(300)]);
        yen = performance.now() - t0 < 50 ? yen + 1 : 0;
      }
    }

    // Dien + kiem tra + bam Complete orders cho 1 lo. lo = [{ orderId, tracking, carrier, tt }]
    // Bo tich tat ca don dang chon, khong cho/khong kiem tra (dung khi dang loi/dung de khong de lai 27 don dang tich).
    function boChonNhanh() {
      document.querySelectorAll('.panel-body-row clg-checkbox').forEach((cb) => {
        if (dangChonO(cb)) cb.click();
      });
    }

    async function xuLyLoHangLoat(lo) {
      await boChonTatCa();
      const daChon = [];
      for (const d of lo) {
        const row = findRowByOrderId(d.orderId);
        const cb = row && (row.querySelector(`clg-checkbox[name="${d.orderId}"]`) || row.querySelector('clg-checkbox'));
        if (!cb) { log(`  Đơn ${d.orderId}: không thấy ô tích → bỏ khỏi lô.`); continue; }
        if (!(await datChonDon(cb, true))) { log(`  Đơn ${d.orderId}: tích không được → bỏ khỏi lô.`); continue; }
        daChon.push(d);
        await nghiNgauNhien(200, 600);
      }
      if (!daChon.length) return 0;

      const modal = await moHopThoaiHangLoat();
      const idTrongModal = Array.from(modal.querySelectorAll('select[name^="carrierNameSelect-"]')).map((s2) => s2.name.replace('carrierNameSelect-', ''));
      const idCan = daChon.map((d) => d.orderId);
      if (idTrongModal.length !== idCan.length || idCan.some((id) => !idTrongModal.includes(id))) {
        throw new Error(`${LOI_HANG_LOAT}: đơn trong hộp thoại (${idTrongModal.join(', ')}) khác đơn đã chọn (${idCan.join(', ')}).`);
      }

      // 1) Doi chieu tung dong truoc khi dien (ma don + ten nguoi mua + thanh pho + so tien).
      for (const d of daChon) {
        const sel = modal.querySelector(`select[name="carrierNameSelect-${d.orderId}"]`);
        const panel = sel.closest('.wt-panel');
        const ten = chuanHoaChu((panel.querySelector('h2.wt-text-title-01') || {}).textContent);
        const diaChi = chuanHoaChu((panel.querySelector('p.wt-text-body-01') || {}).textContent);
        const tong = laySoTienTuChu(panel.textContent);
        const t = d.tt;
        // Dia chi: hop thoai hien "Thanh pho, Bang" (My) hoac "Thanh pho, Nuoc" (nuoc ngoai) -> khop neu GIONG dong tom tat tren danh
        // sach, hoac it nhat co ten thanh pho (khong bat buoc ma bang vi nuoc ngoai hop thoai ghi ten nuoc thay cho bang).
        const khopDiaChi = (!t.tomTat && !t.thanhPho) || (!!t.tomTat && diaChi === t.tomTat) || (!!t.thanhPho && diaChi.includes(t.thanhPho));
        const khop = (!t.ten || ten === t.ten) && khopDiaChi && (!t.tong || tong === t.tong);
        if (!khop) {
          throw new Error(`${LOI_HANG_LOAT}: đơn ${d.orderId} lệch (hộp thoại: ${ten} / ${diaChi} / $${tong}; danh sách: ${t.ten} / ${t.tomTat || t.thanhPho} / $${t.tong}).`);
        }
      }

      // 2) Dien theo 3 PHA (v3.36): chon hang cho tat ca don -> dien ten hang (Other) -> dien tracking. Moi pha chi cho trang "yen"
      // 1 LAN o cuoi (thay vi cho sau tung o nhu v3.35); giua cac don trong cung pha van nghi ngan de khong treo tab.
      const batDauDien = Date.now();
      const ketQuaDien = [];
      const NGHI_GIUA_DON_MS = 120; // trung binh; v3.37 nghi ngau nhien 60-180ms (sleepNhip) thay vi deu 120ms
      for (const d of daChon) {
        const sel = modal.querySelector(`select[name="carrierNameSelect-${d.orderId}"]`);
        const matched = matchCarrierOption(sel, d.carrier);
        let tenHangMong = '';
        let target = matched;
        if (!matched) {
          target = Array.from(sel.querySelectorAll('option')).find((o) => khopChu(o.textContent, 'other'));
          if (!target) throw new Error(`${LOI_HANG_LOAT}: đơn ${d.orderId} — danh sách hãng không có mục Other.`);
        }
        setNativeValue(sel, target.value, false);
        sel.dispatchEvent(new Event('change', { bubbles: true }));
        tenHangMong = matched ? matched.textContent.trim() : 'other';
        ketQuaDien.push({ d, sel, tenHangMong });
        await sleepNhip(NGHI_GIUA_DON_MS);
      }
      await choTrangYen(); // het pha 1
      for (const { d, tenHangMong } of ketQuaDien) {
        if (tenHangMong !== 'other') continue;
        const oHang = await waitFor(() => modal.querySelector(`clg-text-input[name="carrierName-${d.orderId}"]`), {
          timeout: 4000, desc: 'o nhap ten hang (Other) don ' + d.orderId,
        });
        await setClgTextInputValue(oHang, d.carrier, SU_KIEN_NHAP_O_HANG_LOAT);
        await sleepNhip(NGHI_GIUA_DON_MS);
      }
      await choTrangYen(); // het pha 2
      for (const { d } of ketQuaDien) {
        const oTracking = await waitFor(() => modal.querySelector(`clg-text-input[name="trackingCode-${d.orderId}"]`), {
          timeout: 4000, desc: 'o nhap tracking don ' + d.orderId,
        });
        await setClgTextInputValue(oTracking, d.tracking, SU_KIEN_NHAP_O_HANG_LOAT);
        await sleepNhip(NGHI_GIUA_DON_MS);
      }
      await choTrangYen(); // het pha 3
      for (const { d } of ketQuaDien) log(`  Đã điền đơn ${d.orderId}.`);

      log(`  Điền ${ketQuaDien.length} đơn mất ${Math.round((Date.now() - batDauDien) / 1000)} giây.`);

      // 3) Doc lai tung o, dung het moi bam.
      await nghiNgauNhien(800, 1500);
      for (const { d, sel, tenHangMong } of ketQuaDien) {
        const chon = sel.options[sel.selectedIndex];
        const tenChon = chon ? chon.textContent.trim().toLowerCase() : '';
        const oTracking = modal.querySelector(`clg-text-input[name="trackingCode-${d.orderId}"]`);
        const oHang = modal.querySelector(`clg-text-input[name="carrierName-${d.orderId}"]`);
        const dungHang = tenChon === tenHangMong.toLowerCase() && (tenHangMong !== 'other' || docGiaTriClg(oHang).trim() === d.carrier.trim());
        if (!dungHang || docGiaTriClg(oTracking).trim() !== d.tracking.trim()) {
          throw new Error(`${LOI_HANG_LOAT}: đơn ${d.orderId} điền chưa đúng (hãng "${tenChon}", tracking "${docGiaTriClg(oTracking)}").`);
        }
      }
      const nutHoanTat = Array.from(modal.querySelectorAll('button')).find((b) => /^Complete orders?$/i.test(b.textContent.trim()));
      if (!nutHoanTat) throw new Error(`${LOI_HANG_LOAT}: không thấy nút Complete orders.`);
      try {
        await waitFor(() => !nutHoanTat.disabled && nutHoanTat.getAttribute('aria-disabled') !== 'true', { timeout: 5000, desc: 'nut Complete orders mo khoa' });
      } catch (e) {
        if (laLoiDung(e)) throw e;
        throw new Error(`${LOI_HANG_LOAT}: nút Complete orders vẫn bị khoá dù đã điền đủ.`);
      }

      // 4) Bam hoan tat (chi den day khi MOI dong da khop va dien dung).
      await nghiNgauNhien(1000, 2000);
      nutHoanTat.click();
      try {
        await waitFor(() => !timHopThoaiHangLoat(), { timeout: 20000, desc: 'hop thoai hang loat dong' });
      } catch (e) {
        if (laLoiDung(e)) throw e;
        throw new Error(GUI_LOI_MSG); // Etsy khong nhan (nut quay mai) -> dung ca luot
      }
      return daChon.length;
    }

    async function runAllBulkImpl() {
      GM_setValue(RUN_KEY, true);
      GM_setValue(PAUSE_KEY, false);
      capNhatTrangThaiNut();
      khongCoTrenSheet = [];
      let biDung = false;
      if (!sheetMap) log('Chưa có dữ liệu Sheet — dán link rồi bấm Bắt đầu.');
      try {
        const orderIds = getOrderIds();
        log(`Trang này có ${orderIds.length} đơn.`);

        // 1) Phan loai tung don (khong mo gi): co tracking + hang + hoan tat duoc -> dua vao danh sach lam.
        const dsLam = [];
        for (const orderId of orderIds) {
          await choTamDung();
          const row = findRowByOrderId(orderId);
          if (!row) continue;
          const customerName = getOrderCustomerName(row);
          log(`Đơn ${orderId}${customerName ? ' (' + customerName + ')' : ''}...`);
          const result = lookupTracking(orderId, customerName);
          if (!result.found) {
            if (result.coTrenSheet) {
              log('  Chưa tìm được Tracking → bỏ qua.');
            } else {
              log('  Chưa tìm được trên Sheet → bỏ qua.');
              khongCoTrenSheet.push({ orderId, name: customerName || '' });
            }
            continue;
          }
          log(`  Thấy${result.byName ? ' (theo tên + mã đơn ' + result.maSheet + ')' : ''}: ${result.tracking} / ${result.carrier || '?'}`);
          if (!result.carrier) { log('  Thiếu DVVC trong Sheet → bỏ qua.'); continue; }
          if (dangPaymentProcessing(row)) { log('  Payment Processing → bỏ qua.'); continue; }
          if (!hoanTatDuocTrenDong(row)) { log('  Đơn không có nút Complete order → bỏ qua.'); continue; }
          if (!row.querySelector('clg-checkbox')) { log('  Không có ô tích chọn → bỏ qua.'); continue; }
          dsLam.push({ orderId, tracking: result.tracking, carrier: result.carrier, tt: thongTinDonTrenDanhSach(row) });
        }

        // 2) Lam theo tung lo.
        const soLo = Math.ceil(dsLam.length / SO_DON_MOI_LO);
        if (!dsLam.length) log('Không có đơn nào đủ điều kiện để hoàn tất.');
        let tongXong = 0;
        for (let i = 0; i < dsLam.length; i += SO_DON_MOI_LO) {
          await choTamDung();
          const lo = dsLam.slice(i, i + SO_DON_MOI_LO);
          log(`Lô ${i / SO_DON_MOI_LO + 1}/${soLo}: ${lo.length} đơn...`);
          const xong = await xuLyLoHangLoat(lo);
          tongXong += xong;
          if (xong) log(`  ✓ Đã hoàn tất ${xong} đơn.`);
          await nghiNgauNhien(1500, 3000); // cho danh sach cap nhat lai truoc lo sau
        }
        if (dsLam.length) log(`Tổng cộng đã hoàn tất ${tongXong} đơn.`);
      } catch (e) {
        biDung = true;
        // Lech/khong khop: de NGUYEN hop thoai (chua bam gi) de nguoi dung xem va tu xu ly; cac loi khac thi dong hop thoai.
        if (!laLoiHangLoat(e)) {
          huyHopThoaiHangLoat();
          boChonNhanh();
        }
        if (laLoiDung(e)) {
          log('Đã dừng.');
        } else if (laLoiGui(e)) {
          log('⛔ Etsy không nhận lệnh gửi (nút quay mãi). Đã dừng — bấm F5 rồi Bắt đầu lại.');
          hienThongBao('⛔ Etsy không nhận lệnh gửi tracking nên đã dừng cả lượt. Bấm F5 rồi bấm Bắt đầu lại (đơn đã hoàn tất sẽ tự biến mất khỏi danh sách).', '#DC2626');
        } else if (laLoiHangLoat(e)) {
          log('⛔ ' + e.message);
          hienThongBao('⛔ Dừng, KHÔNG bấm Complete orders: ' + e.message, '#DC2626');
        } else {
          log('✗ Lỗi chế độ hàng loạt: ' + dichLoi(e.message));
        }
      } finally {
        GM_setValue(RUN_KEY, false);
        GM_setValue(PAUSE_KEY, false);
        capNhatTrangThaiNut();
      }
      log('Xong hết.');
      if (!biDung && khongCoTrenSheet.length) hienBangKhongCoTrenSheet(khongCoTrenSheet);
    }

    async function runAllImpl() {
      GM_setValue(RUN_KEY, true);
      GM_setValue(PAUSE_KEY, false);
      capNhatTrangThaiNut();
      khongCoTrenSheet = [];
      let biDung = false;

      if (!sheetMap) {
        log('Chưa có dữ liệu Sheet — dán link rồi bấm Bắt đầu.');
      }

      // Always driven by the Etsy page: scan every order currently shown on
      // this page first, then check each one against the loaded Sheet data.
      const orderIds = getOrderIds();
      log(`Trang này có ${orderIds.length} đơn.`);

      for (const orderId of orderIds) {
        if (!GM_getValue(RUN_KEY)) {
          log('Đã dừng.');
          biDung = true;
          break;
        }

        // Pause: block right here (loop position/order id list is kept,
        // nothing is re-scanned) until Resume is clicked or Stop cancels the run.
        while (GM_getValue(PAUSE_KEY)) {
          capNhatTrangThaiNut();
          await sleep(300);
          if (!GM_getValue(RUN_KEY)) break;
        }
        if (!GM_getValue(RUN_KEY)) {
          log('Đã dừng.');
          biDung = true;
          break;
        }
        capNhatTrangThaiNut();

        let attempted = false;
        try {
          attempted = await processOrder(orderId);
        } catch (e) {
          // Bam Stop giua chung khong phai la loi - chi can don dep roi vong lap tu thoat.
          if (laLoiGui(e)) {
            log('⛔ Etsy không nhận lệnh gửi (nút quay mãi). Đã dừng — bấm F5 rồi Bắt đầu lại.');
            hienThongBao('⛔ Etsy không nhận lệnh gửi tracking nên đã dừng cả lượt. Bấm F5 rồi bấm Bắt đầu lại (đơn đã điền xong sẽ tự bỏ qua).', '#DC2626');
            GM_setValue(RUN_KEY, false);
            biDung = true;
            break;
          }
          if (!laLoiDung(e)) log('Lỗi khi xử lý đơn:', e.message);
          // Best-effort cleanup: close any dropdown/modal left open by the
          // failed step so it doesn't block clicks on the next order.
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
          // Chi bam Stop thi khong can nghi 2s cho trang on dinh - thoat vong lap ngay.
          attempted = !laLoiDung(e);
        }
        // Only pay the full "let the page settle" pause after a real
        // open-modal/fill/submit attempt; a quick non-match skip doesn't need it.
        await sleepNhip(attempted ? 2000 : 150, 0.3);
      }

      GM_setValue(RUN_KEY, false);
      GM_setValue(PAUSE_KEY, false);
      capNhatTrangThaiNut();
      log('Xong hết.');
      // Chay het toan bo (khong bi bam Dung): hien bang cac don chua tim thay tren Sheet.
      if (!biDung && khongCoTrenSheet.length) hienBangKhongCoTrenSheet(khongCoTrenSheet);
    }

    // Fetches + parses a single sheet URL. Returns { ok:true, ...parseSheetCsv
    // result } or { ok:false, error } — never throws, so the caller can keep
    // going through a list of URLs even if one of them fails.
    async function fetchOneSheet(url) {
      const parsed = extractSheetIdAndGid(url);
      if (!parsed) {
        return { ok: false, error: 'link không hợp lệ (cần dạng .../spreadsheets/d/<id>/...)' };
      }

      const exportUrl = `https://docs.google.com/spreadsheets/d/${parsed.sheetId}/export?format=csv&gid=${parsed.gid}`;
      let text;
      try {
        text = await gmFetchText(exportUrl);
      } catch (e) {
        const loiQuyen = /^HTTP 40[13]/.test(e.message);
        const hetGio = e.message === 'timeout';
        return { ok: false, error: loiQuyen ? `không có quyền đọc (${e.message}) — kiểm tra Sheet đã chia sẻ "Bất kỳ ai có đường liên kết" chưa, và phải là Google Sheets gốc (không phải file Excel .xlsx tải lên Drive)` : hetGio ? 'hết thời gian chờ Google sau 3 lần thử (Sheet lớn hoặc mạng/proxy chậm) — thử lại sau ít phút, hoặc mở link xuất CSV của Sheet trong trình duyệt xem mất bao lâu' : `không tải được (${e.message})` };
      }

      if (/^\s*<(!DOCTYPE|html)/i.test(text)) {
        return { ok: false, error: 'chưa share công khai (Share -> Anyone with the link -> Viewer)' };
      }

      const result = parseSheetCsv(text);
      if (!result.ok) {
        const missing = [];
        if (result.colOrder === -1) missing.push('ORDER CODE');
        if (result.colTracking === -1) missing.push('TRACKING');
        return { ok: false, error: `thiếu cột ${missing.join(', ')}` };
      }
      if (result.count === 0) {
        const parts = [];
        if (result.skippedOld > 0) parts.push(`${result.skippedOld} đơn có tracking nhưng cũ hơn ${RECENT_DAYS_LIMIT} ngày`);
        if (result.skippedNotTracking > 0)
          parts.push(`${result.skippedNotTracking} dòng ghi chú không phải mã tracking (VD: "NGOÀI US", "Priority")`);
        const reason = parts.length
          ? parts.join('; ')
          : `đọc được ${result.rowCount} dòng nhưng không đơn nào có TRACKING`;
        return { ok: false, error: reason };
      }
      return result;
    }

    // Loads and merges sheet data from one or more Google Sheets links (one
    // per line — see fetchOneSheet/parseSheetCsv above for the "Anyone with
    // the link" requirement). A later sheet's entry for the same order code
    // overwrites an earlier one; order ids are kept in first-appearance order
    // across all sheets combined. Remembers the URLs in localStorage so Start
    // can quietly re-fetch the latest data on every run without re-entering
    // them. Keeps going through every URL even if some fail, and only reports
    // total failure if NONE of them produced usable data.
    async function loadSheetsFromUrls(urlsText) {
      const info = sheetInfoEl;
      const urls = (urlsText || '')
        .split(/\r?\n/)
        .map((u) => u.trim())
        .filter(Boolean);

      if (!urls.length) {
        if (info) info.textContent = 'Dán ít nhất 1 link Google Sheet.';
        return false;
      }

      if (info) info.textContent = `Đang tải dữ liệu từ ${urls.length} link Sheet...`;

      const combinedMap = {};
      const combinedMapByName = {};
      const combinedOrder = [];
      const combinedTatCaId = new Set();
      const combinedTatCaTen = new Set();
      const errors = [];
      let okCount = 0;
      let totalSkippedOld = 0;
      let totalSkippedNotTracking = 0;

      for (const url of urls) {
        log('Đang tải Sheet...');
        const result = await fetchOneSheet(url);
        if (!result.ok) {
          log('  ✗ Tải lỗi: ' + dichLoi(result.error));
          errors.push(`${url}\n  -> ${result.error}`);
          continue;
        }
        okCount++;
        totalSkippedOld += result.skippedOld || 0;
        totalSkippedNotTracking += result.skippedNotTracking || 0;
        log(`  Đã tải ${result.count} đơn.`);
        for (const orderId of result.order) {
          if (!(orderId in combinedMap)) combinedOrder.push(orderId);
          combinedMap[orderId] = result.map[orderId];
        }
        Object.keys(result.mapByName).forEach((k) => { combinedMapByName[k] = (combinedMapByName[k] || []).concat(result.mapByName[k]); });
        (result.tatCaId || []).forEach((x) => combinedTatCaId.add(x));
        (result.tatCaTen || []).forEach((x) => combinedTatCaTen.add(x));
      }

      if (!okCount) {
        if (info) info.textContent = `Không tải được link nào.\n${errors.join('\n')}`;
        log('Không tải được Sheet nào.');
        return false;
      }

      sheetMap = combinedMap;
      sheetMapByName = combinedMapByName;
      sheetTatCaId = combinedTatCaId;
      sheetTatCaTen = combinedTatCaTen;
      localStorage.setItem('at_sheet_urls', urlsText);

      let msg = `Đã tải ${combinedOrder.length} đơn từ ${okCount}/${urls.length} link.`;
      if (totalSkippedOld > 0) msg += ` (bỏ qua ${totalSkippedOld} đơn cũ hơn ${RECENT_DAYS_LIMIT} ngày)`;
      if (totalSkippedNotTracking > 0)
        msg += ` (bỏ qua ${totalSkippedNotTracking} dòng ghi chú không phải mã tracking, VD: "NGOÀI US", "Priority")`;
      if (errors.length) msg += `\nLỗi:\n${errors.join('\n')}`;
      if (info) info.textContent = msg;
      log(`Tổng ${combinedOrder.length} đơn từ ${okCount}/${urls.length} link.`);
      return true;
    }

    // --- giao dien (kieu Order Scraper) --------------------------------
    // Khong con dong chu "Idle/Running": nut nao dang hoat dong thi nhay sang (eos-busy).
    // Start sang khi dang chay (hoac dang tai Sheet), Tam dung sang khi dang tam dung.
    function capNhatTrangThaiNut() {
      const chay = !!GM_getValue(RUN_KEY);
      const tamDung = chay && !!GM_getValue(PAUSE_KEY);
      datNutDangChay(startBtnEl, (chay && !tamDung) || dangKhoiDong);
      datNutDangChay(pauseBtnEl, tamDung);
      if (pauseBtnEl) pauseBtnEl.textContent = tamDung ? '▶ Tiếp tục' : '⏸ Tạm dừng';
    }

    function setPauseButtonLabel() {
      capNhatTrangThaiNut();
    }

    // Live line-count so it's obvious each pasted link actually landed on its
    // own line (a paste that silently collapses everything onto one line
    // would otherwise look identical to the eye) instead of needing to click
    // a separate "load" button just to find out.
    function updateSheetUrlCount() {
      if (!sheetCountEl || !sheetUrlInput) return;
      const lines = sheetUrlInput.value
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (!lines.length) {
        sheetCountEl.textContent = '';
        return;
      }
      const validCount = lines.filter((l) => extractSheetIdAndGid(l)).length;
      let text = `${lines.length} dòng — ${validCount} link Sheet hợp lệ`;
      if (validCount !== lines.length) text += `, ${lines.length - validCount} dòng không phải link Sheet`;
      sheetCountEl.textContent = text;
    }

    function taoNut(nhan, mau) {
      const btn = document.createElement('button');
      btn.textContent = nhan;
      btn.className = 'eos-btn';
      btn.style.cssText = `flex:1; min-width:0; padding:7px 2px; background:${mau};`;
      return btn;
    }

    // Tao khoi giao dien Auto Tracking de gan vao panel Order Scraper.
    function buildSection() {
      const khoi = document.createElement('div');
      khoi.id = 'eos-at-section';
      canhBaoScriptCuEl = document.createElement('div');
      canhBaoScriptCuEl.style.cssText =
        'display:none; background:#FEF2F2; border:1px solid #DC2626; color:#991B1B; border-radius:6px; padding:5px 7px; font-size:11px; line-height:1.4; font-weight:600;';
      canhBaoScriptCuEl.textContent =
        '⚠️ Còn script cũ "Etsy Auto Tracking" — đã gộp vào đây nên 2 script sẽ tranh nhau điền. Xoá/tắt script cũ trong Violentmonkey rồi F5.';
      khoi.appendChild(canhBaoScriptCuEl);
      kiemTraScriptCu();
      // Script cu co the nap SAU script nay nen kiem tra lai vai lan.
      [1500, 4000, 8000].forEach((ms) => setTimeout(kiemTraScriptCu, ms));
      khoi.style.cssText =
        'display:flex; flex-direction:column; gap:7px; border-top:1px solid #E5E7EB; padding-top:8px; margin-top:1px;';

      const tieuDe = document.createElement('div');
      tieuDe.className = 'eos-title';
      tieuDe.textContent = '🚚 Điền tracking từ Google Sheet';
      khoi.appendChild(tieuDe);

      const hangNut = document.createElement('div');
      hangNut.style.cssText = 'display:flex; gap:5px;';
      const btnStart = taoNut('▶ Bắt đầu', '#1a7f37');
      startBtnEl = btnStart;
      pauseBtnEl = taoNut('⏸ Tạm dừng', '#D97706');
      const btnStop = taoNut('⏹ Dừng', '#DC2626');
      btnStart.id = 'eos-at-start';
      pauseBtnEl.id = 'eos-at-pause';
      btnStop.id = 'eos-at-stop';
      hangNut.appendChild(btnStart);
      hangNut.appendChild(pauseBtnEl);
      hangNut.appendChild(btnStop);
      khoi.appendChild(hangNut);

      const nhanLink = document.createElement('div');
      nhanLink.className = 'eos-hint';
      nhanLink.textContent = 'Link Google Sheet (mỗi link 1 dòng, chia sẻ "Anyone with the link")';
      khoi.appendChild(nhanLink);

      sheetUrlInput = document.createElement('textarea');
      sheetUrlInput.id = 'eos-at-sheet-url';
      sheetUrlInput.placeholder = 'https://docs.google.com/spreadsheets/d/...\nhttps://docs.google.com/spreadsheets/d/...';
      sheetUrlInput.className = 'eos-input';
      sheetUrlInput.style.height = '46px';
      sheetUrlInput.value = localStorage.getItem('at_sheet_urls') || localStorage.getItem('at_sheet_url') || '';
      sheetUrlInput.addEventListener('input', updateSheetUrlCount);
      khoi.appendChild(sheetUrlInput);

      sheetCountEl = document.createElement('div');
      sheetCountEl.id = 'eos-at-sheet-url-count';
      sheetCountEl.className = 'eos-hint';
      khoi.appendChild(sheetCountEl);

      sheetInfoEl = document.createElement('div');
      sheetInfoEl.id = 'eos-at-sheet-info';
      sheetInfoEl.className = 'eos-hint';
      sheetInfoEl.style.whiteSpace = 'pre-wrap';
      khoi.appendChild(sheetInfoEl);

      logBoxEl = document.createElement('div');
      logBoxEl.id = 'eos-at-log';
      logBoxEl.className = 'eos-log';
      khoi.appendChild(logBoxEl);

      updateSheetUrlCount();
      setPauseButtonLabel();

      // Start: begins a brand-new run (fresh scan of the current order list) if
      // idle, or resumes if currently paused. Always re-fetches the latest data
      // from the Sheet link first (so tracking added since the last run is
      // picked up automatically). Pause: temporarily halts the loop in place —
      // same in-progress list, same position, nothing re-scanned. Stop: cancels
      // the run entirely; the next Start rescans from the top.
      btnStart.addEventListener('click', async () => {
        if (kiemTraScriptCu()) {
          log('⚠️ Còn script Auto Tracking cũ — xoá/tắt nó rồi F5.');
          return;
        }
        if (GM_getValue(RUN_KEY)) {
          if (GM_getValue(PAUSE_KEY)) {
            GM_setValue(PAUSE_KEY, false);
            setPauseButtonLabel();
            log('Tiếp tục.');
          }
          return;
        }
        // RUN_KEY chi bat khi runAll() thuc su bat dau (sau khi tai xong Sheet, mat vai giay) nen
        // bam Start them lan nua TRONG LUC DO van lot qua kiem tra tren -> tai Sheet nhieu lan va
        // chay nhieu vong song song. Dung co rieng de chan ngay tu lan bam dau tien.
        if (dangKhoiDong) {
          log('Đang tải Sheet, đợi chút...');
          return;
        }
        const urlsText = sheetUrlInput ? sheetUrlInput.value : '';
        if (!urlsText.trim()) {
          log('Chưa có link Sheet — dán link vào ô trên.');
          return;
        }
        const loiGd = loiGiaoDienTracking();
        if (loiGd) {
          log('⛔ ' + loiGd);
          hienThongBao('⛔ ' + loiGd, '#DC2626');
          return;
        }
        const ngonNguGd = canhBaoNgonNgu();
        if (ngonNguGd) log('⚠️ ' + ngonNguGd);
        dangKhoiDong = true;
        capNhatTrangThaiNut();
        gdPhatAm('batDau');
        try {
          if (!(await loadSheetsFromUrls(urlsText))) {
            return;
          }
          // runAll() chay dong bo toi cho await dau tien va bat RUN_KEY ngay dau ham, nen sau
          // dong nay cac lan bam Start tiep theo se bi chan boi RUN_KEY o tren.
          runAll();
        } finally {
          dangKhoiDong = false;
          capNhatTrangThaiNut();
        }
      });
      pauseBtnEl.addEventListener('click', () => {
        if (!GM_getValue(RUN_KEY)) return; // nothing running to pause
        const nowPaused = !GM_getValue(PAUSE_KEY);
        GM_setValue(PAUSE_KEY, nowPaused);
        setPauseButtonLabel();
        log(nowPaused ? 'Tạm dừng.' : 'Tiếp tục.');
      });
      btnStop.addEventListener('click', () => {
        GM_setValue(RUN_KEY, false);
        GM_setValue(PAUSE_KEY, false);
        setPauseButtonLabel();

        // Wipe the on-page log per earlier request (the Sheet link itself is
        // kept, same as before, so Start doesn't need it re-entered).
        if (logBoxEl) logBoxEl.innerHTML = '';
      });

      log('Sẵn sàng. Dán link Sheet rồi bấm Bắt đầu.');
      return khoi;
    }

    return { buildSection };
  })();

  // CSS dung chung cho ca khoi Order Scraper lan Auto Tracking de nhin dong bo 1 giao dien.
  // Nut dang chay: .eos-busy -> vet sang chay ngang + sang hon (khong doi chu, khong them dong trang thai).
  function chenCssPanel() {
    if (document.getElementById('eos-style')) return;
    const st = document.createElement('style');
    st.id = 'eos-style';
    st.textContent = `
      #etsy-order-scraper-panel, #etsy-order-scraper-panel * { box-sizing:border-box; }
      #etsy-order-scraper-panel .eos-btn {
        position:relative; overflow:hidden; padding:10px 10px; color:#fff; border:none; border-radius:10px;
        font:600 13px/1.3 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif; cursor:pointer; transition:filter .15s, box-shadow .15s, transform .12s; white-space:nowrap;
      }
      #etsy-order-scraper-panel .eos-btn:hover:not(:disabled) { filter:brightness(1.07); box-shadow:0 2px 8px rgba(28,25,23,.16); }
      #etsy-order-scraper-panel .eos-btn:active:not(:disabled) { transform:scale(.97); }
      #etsy-order-scraper-panel .eos-dau-nut { width:30px; height:30px; flex:none; border:none; border-radius:8px; background:rgba(255,255,255,.2); color:#fff; cursor:pointer; font-size:14px; line-height:1; white-space:nowrap; }
      #etsy-order-scraper-panel .eos-dau-nut:hover { background:rgba(255,255,255,.32); }
      #etsy-order-scraper-panel .eos-dau-nut:active { transform:scale(.95); }
      #etsy-order-scraper-panel .eos-btn:disabled { opacity:.5; cursor:not-allowed; }
      #etsy-order-scraper-panel .eos-btn.eos-busy:disabled { opacity:1; cursor:progress; }
      #etsy-order-scraper-panel .eos-btn.eos-busy { box-shadow:0 0 0 2px rgba(255,255,255,.9), 0 0 0 4px currentColor; }
      #etsy-order-scraper-panel .eos-btn.eos-busy::after {
        content:''; position:absolute; inset:0; transform:translateX(-100%);
        background:linear-gradient(110deg, transparent 25%, rgba(255,255,255,.45) 50%, transparent 75%);
        animation:eos-sheen 1.1s linear infinite;
      }
      @keyframes eos-sheen { to { transform:translateX(100%); } }
      #etsy-order-scraper-panel .eos-input {
        width:100%; font:12px/1.4 system-ui,sans-serif; border:1px solid #D6D3D1; border-radius:9px; padding:7px 8px;
        resize:vertical; user-select:text; color:#111;
      }
      #etsy-order-scraper-panel .eos-input:focus { outline:none; border-color:#1a7f37; box-shadow:0 0 0 2px rgba(26,127,55,.2); }
      #etsy-order-scraper-panel .eos-hint { color:#6B7280; font-size:11px; line-height:1.4; }
      #etsy-order-scraper-panel .eos-title { font:700 11px system-ui,sans-serif; letter-spacing:.06em; text-transform:uppercase; color:#78716C; }
      #etsy-order-scraper-panel .eos-hint:empty, #etsy-order-scraper-panel .eos-log:empty { display:none; }
      #etsy-order-scraper-panel .eos-log {
        max-height:96px; overflow-y:auto; background:#1C1917; border-radius:9px; padding:6px 8px;
        font:11px/1.4 ui-monospace, monospace; color:#D1D5DB; user-select:text;
      }
    `;
    document.head.appendChild(st);
  }

  // Bat/tat hieu ung "dang chay" cho 1 nut.
  function datNutDangChay(btn, bat) {
    if (btn) btn.classList.toggle('eos-busy', !!bat);
  }

  function buildPanel() {
    chenCssPanel();
    const trangThai = docTrangThaiPanel();

    // Khung ngoai cung: dinh vi co dinh, keo tha duoc tu do
    const khung = document.createElement('div');
    khung.id = 'etsy-order-scraper-panel';
    khung.style.cssText = `
      position:fixed; z-index:999999; font-family:sans-serif; user-select:none;
      top:90px; right:20px;
    `;
    if (trangThai.left && trangThai.top) {
      khung.style.left = trangThai.left;
      khung.style.top = trangThai.top;
      khung.style.right = 'auto';
    }
    document.body.appendChild(khung);

    // ---- Giao dien THU NHO: 1 bieu tuong hop/thung hang, chu "Order" ----
    const bieuTuongThuNho = document.createElement('div');
    bieuTuongThuNho.id = 'eos-mini';
    bieuTuongThuNho.title = 'Etsy Order Scraper — giữ và kéo để di chuyển, bấm để mở rộng';
    bieuTuongThuNho.style.cssText = `
      display:flex; align-items:center; justify-content:center;
      width:64px; height:64px; border-radius:50%;
      background:#15803D; position:relative;
      color:#fff; box-shadow:0 6px 16px rgba(21,128,61,.35);
      cursor:grab; flex-direction:column; text-align:center; transition:background .25s;
    `;
    bieuTuongThuNho.innerHTML = `
      <div style="font-size:20px; line-height:1;">📦</div>
      <div style="font-size:10px; font-weight:bold; letter-spacing:.3px; margin-top:2px;">Order</div>
      <div style="font-size:8px; opacity:.85; margin-top:1px;">v${SCRIPT_VERSION}</div>
    `;
    khung.appendChild(bieuTuongThuNho);

    // ---- Giao dien MO RONG ----
    const khungMoRong = document.createElement('div');
    khungMoRong.id = 'eos-expanded';
    khungMoRong.style.cssText = `
      display:flex; flex-direction:column; width:360px;
      background:#fff; border-radius:14px; overflow:hidden;
      box-shadow:0 12px 32px rgba(28,25,23,.2), 0 0 0 1px rgba(28,25,23,.06);
    `;

    const thanhTieuDe = document.createElement('div');
    thanhTieuDe.id = 'eos-header';
    thanhTieuDe.style.cssText = `
      display:flex; align-items:center; gap:6px;
      background:#15803D; color:#fff;
      padding:9px 10px 9px 12px; cursor:grab;
    `;
    thanhTieuDe.innerHTML = `
      <span style="width:30px;height:30px;border-radius:9px;background:rgba(255,255,255,.2);display:flex;align-items:center;justify-content:center;font-size:16px;flex:none;">📦</span>
      <span style="flex:1;min-width:0;line-height:1.2;overflow:hidden;">
        <span style="display:block;font:700 14px system-ui,-apple-system,'Segoe UI',sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Order Scraper</span>
        <span style="display:block;font-size:11px;opacity:.85;">v${SCRIPT_VERSION}</span>
      </span>
      <button id="eos-btn-mau" class="eos-dau-nut" title="Mẫu trả lời khách (Ctrl+Alt+M)">💬</button>
      <button id="eos-btn-loa" class="eos-dau-nut" title="Bật/tắt âm thanh">🔊</button>
      <button id="eos-btn-am" class="eos-dau-nut" title="Cài đặt âm thanh: bật/tắt từng âm, âm lượng, nghe thử">🎵</button>
      <button id="eos-btn-update" class="eos-dau-nut" title="Cập nhật: mở link cài đặt bản mới nhất trên GitHub" style="width:auto;min-width:30px;padding:0 6px;font-size:15px;font-weight:700;">⟳</button>
      <button id="eos-btn-minimize" class="eos-dau-nut" title="Thu nhỏ" style="font-weight:700;">–</button>
    `;
    khungMoRong.appendChild(thanhTieuDe);
    // v4.2: nut mo bang Mau tra loi ngay tren tieu de panel
    thanhTieuDe.querySelector('#eos-btn-mau').addEventListener('click', (e) => {
      e.stopPropagation();
      if (mtlBatTatBang) mtlBatTatBang();
    });

    const vungNoiDung = document.createElement('div');
    vungNoiDung.style.cssText = 'padding:12px; display:flex; flex-direction:column; gap:8px; max-height:70vh; overflow-y:auto;';
    const nhanQuet = document.createElement('div');
    nhanQuet.className = 'eos-title';
    nhanQuet.textContent = '📦 Quét đơn → Excel';
    vungNoiDung.appendChild(nhanQuet);

    // Tao 1 dong gom [checkbox Bat/Tat] + [nut bam], de nguoi dung tu chan bot nut khong
    // muon dung tren account nay - tat thi nut xam di va khong bam duoc, trang thai duoc
    // luu lai qua GM_setValue nen van con sau khi tai lai trang.
    function taoDongNutCoTheBatTat(btn, storageKey) {
      const dong = document.createElement('div');
      dong.style.cssText = 'display:flex; align-items:center; gap:6px;';

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.title = 'Bật/Tắt nút này';
      checkbox.style.cssText = 'flex:none; width:16px; height:16px; cursor:pointer;';
      checkbox.checked = GM_getValue(storageKey, true);

      function apDungTrangThai() {
        btn.disabled = !checkbox.checked;
      }
      checkbox.addEventListener('change', () => {
        GM_setValue(storageKey, checkbox.checked);
        apDungTrangThai();
      });
      apDungTrangThai();

      btn.style.flex = '1';
      dong.appendChild(checkbox);
      dong.appendChild(btn);
      return dong;
    }

    btnScanEarnings = document.createElement('button');
    btnScanEarnings.textContent = '🔍 Quét đơn + Earnings → Excel';
    btnScanEarnings.className = 'eos-btn';
    btnScanEarnings.style.background = '#1a7f37';
    btnScanEarnings.onclick = () => scanAndExport(true);
    vungNoiDung.appendChild(taoDongNutCoTheBatTat(btnScanEarnings, ENABLE_SCAN_EARNINGS_KEY));

    btnScanOnly = document.createElement('button');
    btnScanOnly.textContent = '📦 Quét đơn → Excel';
    btnScanOnly.className = 'eos-btn';
    btnScanOnly.style.background = '#2563EB';
    btnScanOnly.onclick = () => scanAndExport(false);
    vungNoiDung.appendChild(taoDongNutCoTheBatTat(btnScanOnly, ENABLE_SCAN_ONLY_KEY));

    idsTextarea = document.createElement('textarea');
    idsTextarea.placeholder = 'Mỗi mã đơn 1 dòng, ví dụ:\n4127701646\n4127701647';
    idsTextarea.className = 'eos-input';
    idsTextarea.style.height = '52px';
    vungNoiDung.appendChild(idsTextarea);

    btnEarningsOnly = document.createElement('button');
    btnEarningsOnly.textContent = '💰 Earnings theo mã đơn → Excel';
    btnEarningsOnly.className = 'eos-btn';
    btnEarningsOnly.style.background = '#F56400';
    btnEarningsOnly.onclick = runEarningsOnlyExport;
    vungNoiDung.appendChild(btnEarningsOnly);

    btnStop = document.createElement('button');
    btnStop.textContent = '⏹ Dừng';
    btnStop.className = 'eos-btn';
    btnStop.style.background = '#DC2626';
    btnStop.style.display = 'none';
    btnStop.onclick = () => {
      cancelRequested = true;
      btnStop.disabled = true;
      btnStop.textContent = '⏳ Đang dừng...';
      hienThongBao('⏳ Đang dừng, vui lòng đợi đến khi xong bước hiện tại...', '#F59E0B');
    };
    vungNoiDung.appendChild(btnStop);

    // ---- Auto Tracking (gop tu script "Etsy Auto Tracking"): chi hien o trang /your/orders/sold ----
    if (/^\/your\/orders\/sold/.test(window.location.pathname)) {
      vungNoiDung.appendChild(AutoTracking.buildSection());
    }


    // Panel co the dai hon 70% chieu cao man hinh (them khoi Auto Tracking) -> cho cuon doc,
    // dong thoi khong de cac muc ben trong (vd o nhap ma don) bi ep xep lai.
    Array.from(vungNoiDung.children).forEach((c) => { c.style.flexShrink = '0'; });

    khungMoRong.appendChild(vungNoiDung);
    khung.appendChild(khungMoRong);

    function hienThiThuNho() {
      bieuTuongThuNho.style.display = 'flex';
      khungMoRong.style.display = 'none';
      luuTrangThaiPanel({ minimized: true });
    }

    function hienThiMoRong() {
      bieuTuongThuNho.style.display = 'none';
      khungMoRong.style.display = 'flex';
      luuTrangThaiPanel({ minimized: false });
      // Dam bao panel khong bi trang ra ngoai man hinh sau khi mo rong
      const rect = khung.getBoundingClientRect();
      const maxLeft = window.innerWidth - rect.width;
      const maxTop = window.innerHeight - rect.height;
      if (khung.style.left) {
        const leftHienTai = parseFloat(khung.style.left) || 0;
        const topHienTai = parseFloat(khung.style.top) || 0;
        khung.style.left = `${Math.min(Math.max(0, leftHienTai), Math.max(0, maxLeft))}px`;
        khung.style.top = `${Math.min(Math.max(0, topHienTai), Math.max(0, maxTop))}px`;
      }
    }

    // Ap dung trang thai thu nho/mo rong da luu (mac dinh: mo rong)
    if (trangThai.minimized === true) {
      hienThiThuNho();
    } else {
      hienThiMoRong();
    }

    // Keo tha: bieu tuong thu nho keo+bam de mo rong; thanh tieu de khi mo rong chi de keo
    ganKeoTha(bieuTuongThuNho, khung, hienThiMoRong);
    ganKeoTha(thanhTieuDe, khung, null);

    gdGanNutAmThanh();

    document.getElementById('eos-btn-minimize').onclick = (e) => {
      e.stopPropagation();
      hienThiThuNho();
    };

    // Bam "Cap nhat": mo link cai dat ban moi nhat (Violentmonkey tu bat hop thoai cap nhat).
    // Chan mousedown de bam nut khong bi tinh la bat dau keo panel.
    const nutCapNhat = document.getElementById('eos-btn-update');
    nutCapNhat.addEventListener('mousedown', (e) => e.stopPropagation());
    nutCapNhat.onclick = (e) => {
      e.stopPropagation();
      window.open(UPDATE_URL, '_blank', 'noopener');
      hienThongBao('🔄 Đã mở trang cập nhật — bấm "Cài đặt/Xác nhận" trong hộp thoại Violentmonkey, rồi tải lại trang (F5).', '#2563EB');
    };
    kiemTraBanMoi(nutCapNhat);

  }

  // So sanh 2 so phien ban dang "3.9.4" / "3.10" theo tung so (khong theo chu): tra ve >0 neu a moi hon b.
  function soSanhPhienBan(a, b) {
    const pa = String(a).split('.').map((x) => parseInt(x, 10) || 0);
    const pb = String(b).split('.').map((x) => parseInt(x, 10) || 0);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      const d = (pa[i] || 0) - (pb[i] || 0);
      if (d) return d;
    }
    return 0;
  }

  // Tu kiem tra ban moi tren GitHub (main) moi lan mo trang, ke ca ban nho (3.9.4 -> 3.9.5). Script
  // khong the tu cai ban moi (Violentmonkey bat buoc xac nhan), nen khi co ban moi thi doi nut
  // "Cap nhat" thanh "⬆ Co ban X" noi bat; bam vao la mo trang cai dat nhu thuong.
  function kiemTraBanMoi(nut) {
    if (typeof GM_xmlhttpRequest === 'undefined' || !nut) return;
    GM_xmlhttpRequest({
      method: 'GET',
      url: UPDATE_URL,
      timeout: 15000,
      onload: (res) => {
        if (res.status < 200 || res.status >= 300) return;
        const m = String(res.responseText || '').match(/@version\s+([0-9.]+)/);
        if (!m || soSanhPhienBan(m[1], SCRIPT_VERSION) <= 0) return;
        nut.textContent = `⬆ ${m[1]}`;
        nut.style.background = '#F59E0B';
        nut.style.color = '#111';
        nut.title = `Đang dùng v${SCRIPT_VERSION}, bản mới nhất là v${m[1]} — bấm để cập nhật`;
        hienThongBao(`⬆ Có bản mới v${m[1]} (đang dùng v${SCRIPT_VERSION}) — bấm nút vàng trên thanh tiêu đề để cập nhật.`, '#D97706');
      },
    });
  }

  // Chi hien panel tren cac trang thuoc "/your/orders" (vd trang mac dinh cua Etsy la
  // "/your/orders/sold", cac tab loc nhu "Completed" cung doi sang "/your/orders/completed"...).
  // Dung startsWith thay vi khop tuyet doi "/your/orders" vi ban than URL that cua trang don
  // hang KHONG bao gio la "/your/orders" tran trui - luon co them 1 doan nhu "/sold".
  function dangOTrangDonHang() {
    return /^\/your\/orders(\/|$)/.test(window.location.pathname);
  }

  // ====== NUT "COPY" TIEU DE SAN PHAM NGAY TREN DANH SACH DON ======
  // Moi san pham trong don co 1 nut nho "Copy" ngay sau tieu de listing; bam -> copy toan bo tieu de,
  // nut doi thanh "✓ Copied" ~2 giay roi tro lai. Tieu de la phan chu dai dau tien phia tren cac dong
  // "Quantity / Style & Size / Color..." cua khoi san pham (khong co class co dinh nen tim theo vi tri).
  function laKhoiSanPhamEtsy(el) {
    return el.querySelector('.flag-img') && getLabelValues(el, 'Quantity').length > 0 && !el.querySelector('.flag');
  }

  function timTieuDeSanPham(flagEl) {
    const body = flagEl.querySelector('.flag-body') || flagEl;
    const all = body.querySelectorAll('*');
    for (const el of all) {
      if (el.closest('.eos-copy-title') || el.closest('span.strong') || el.closest('span.text-gray-lighter')) continue;
      if (/^(SCRIPT|STYLE|BUTTON|SVG|IMG)$/i.test(el.tagName)) continue;
      const rieng = Array.from(el.childNodes).filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
      if (rieng.length >= 15) return el;
    }
    return null;
  }

  function copyChu(text) {
    try {
      if (typeof GM_setClipboard !== 'undefined') { GM_setClipboard(text, 'text'); return Promise.resolve(); }
    } catch (e) { /* thu cach duoi */ }
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    return Promise.reject(new Error('khong copy duoc'));
  }

  // Nut "Copy" nho (bam -> copy `text`, nut doi thanh "✓ Copied" 2 giay) dung chung cho tieu de san pham va ma don.
  function taoNutCopy(text, lop, goiY) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = lop;
    btn.textContent = 'Copy';
    btn.title = goiY;
    btn.style.cssText =
      'margin-left:6px; padding:1px 9px; font:600 11px/1.5 sans-serif; border:1px solid #9CA3AF; border-radius:10px; ' +
      'background:#fff; color:#111; cursor:pointer; vertical-align:middle; white-space:nowrap;';
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      copyChu(text).then(() => {
        btn.textContent = '✓ Copied';
        btn.style.background = '#16a34a';
        btn.style.color = '#fff';
        btn.style.borderColor = '#16a34a';
        clearTimeout(btn._timer);
        btn._timer = setTimeout(() => {
          btn.textContent = 'Copy';
          btn.style.background = '#fff';
          btn.style.color = '#111';
          btn.style.borderColor = '#9CA3AF';
        }, 2000);
      }).catch(() => {
        btn.textContent = '✗ Lỗi';
        clearTimeout(btn._timer);
        btn._timer = setTimeout(() => { btn.textContent = 'Copy'; }, 2000);
      });
    });
    return btn;
  }

  function maDonTuLink(a) {
    const m = /[?&]order_id=(\d+)/.exec(a.getAttribute('href') || '');
    return m ? m[1] : null;
  }

  // Nut Copy MA DON (chi con so, khong co dau #):
  //  - trang danh sach don: ngay sau gia tien cua don ("#4270944623 $40.98 [Copy]");
  //  - trang tin nhan (/messages): ngay truoc ma don o cot thong tin don ben phai ("[Copy] #4271044190 ↗").
  function chenNutCopyMaDon() {
    // Danh sach don
    document.querySelectorAll('.panel-body-row').forEach((row) => {
      if (row.querySelector('.eos-copy-id')) return;
      const link = row.querySelector('.hide-xs.hide-sm a[href*="order_id="]') || row.querySelector('a[href*="order_id="]');
      const ma = link ? maDonTuLink(link) : null;
      if (!ma) return;
      const spanMa = link.closest('span');
      const spanGia = spanMa ? spanMa.nextElementSibling : null;
      const btn = taoNutCopy(ma, 'eos-copy-id', 'Copy mã đơn');
      if (spanGia && spanGia.tagName === 'SPAN') spanGia.after(btn);
      else (spanMa || link).after(btn);
    });
    // Trang tin nhan (va cac noi khac co link toi don dang "#<ma don>" ngoai .panel-body-row)
    document.querySelectorAll('a[href*="/your/orders/"][href*="order_id="]').forEach((a) => {
      if (a.closest('.panel-body-row') || a.dataset.eosCopyId) return;
      if (!/^#?\s*\d+/.test(a.textContent.trim())) return;
      // Chi o khung thong tin don (cung hang voi tieu de "Ordered <ngay>"), khong chen vao link ma don nam trong noi dung tin nhan.
      const hang = a.parentElement && a.parentElement.parentElement;
      const tieuDeHang = hang && hang.firstElementChild;
      if (!tieuDeHang || !/^Ordered\b/.test(tieuDeHang.textContent.trim())) return;
      const ma = maDonTuLink(a);
      if (!ma) return;
      a.dataset.eosCopyId = '1';
      a.before(taoNutCopy(ma, 'eos-copy-id', 'Copy mã đơn'));
    });
  }

  function chenNutCopyTieuDe() {
    document.querySelectorAll('.flag').forEach((flagEl) => {
      if (flagEl.querySelector('.eos-copy-title') || !laKhoiSanPhamEtsy(flagEl)) return;
      const tieuDeEl = timTieuDeSanPham(flagEl);
      if (!tieuDeEl) return;
      const anchor = tieuDeEl.closest('a');
      const goc = anchor && flagEl.contains(anchor) ? anchor : tieuDeEl;
      const tieuDe = goc.textContent.replace(/\s+/g, ' ').trim();
      if (!tieuDe) return;

      const btn = taoNutCopy(tieuDe, 'eos-copy-title', 'Copy toàn bộ tiêu đề sản phẩm');
      if (goc === anchor) goc.after(btn); else goc.appendChild(btn);
    });
  }

  function laTrangTinNhan() {
    return /^\/messages(\/|$)/.test(window.location.pathname);
  }

  // Chen cac nut Copy; trang don hang: tieu de san pham + ma don; trang tin nhan: ma don.
  function chenCacNutCopy() {
    if (dangOTrangDonHang()) chenNutCopyTieuDe();
    chenNutCopyMaDon();
  }

  // ================== MAU TRA LOI KHACH (v4.1) ==================
  // Bang mau tra loi noi tren trang Messages / Orders: bam 1 mau -> chen vao o tin nhan dang soan (khong co o
  // nao thi copy). DONG BO giua cac may bang 1 Google Sheet cua nguoi dung (cot A = tieu de, cot B = noi dung,
  // chia se "Bat ky ai co duong lien ket - Nguoi xem"): moi may dan cung 1 link (luu trong kho Violentmonkey,
  // KHONG ghi vao code). Sua/them/xoa mau tren Sheet; script tu tai lai khi mo bang (qua 5 phut) hoac bam ⟳.
  // Chua noi Sheet: nhap file mau_tra_loi.json (dinh dang cua ban app may tinh) de dung rieng tren may nay.
  const MTL_KHOA_LINK = 'eos_mau_tra_loi_link_v1';
  const MTL_KHOA_DU_LIEU = 'eos_mau_tra_loi_du_lieu_v1'; // { items:[{title,text}], luc, nguon:'sheet'|'file' }
  const MTL_KHOA_GIAO_DIEN = 'eos_mau_tra_loi_giao_dien_v1'; // { mo, x, y, xemTruoc }
  const MTL_HAN_TAI_LAI = 5 * 60 * 1000;

  function mtlDoc(khoa, macDinh) {
    try {
      const v = GM_getValue(khoa, '');
      return v ? JSON.parse(v) : macDinh;
    } catch (e) {
      return macDinh;
    }
  }
  function mtlGhi(khoa, giaTri) {
    GM_setValue(khoa, JSON.stringify(giaTri));
  }

  // Bo dau + chu thuong: go "doi mau" van tim ra "Đổi màu"
  function mtlKhongDau(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase();
  }

  function mtlTachCsv(text) {
    const hang = [];
    let dong = [];
    let o = '';
    let trongNhay = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (trongNhay) {
        if (c === '"') {
          if (text[i + 1] === '"') {
            o += '"';
            i++;
          } else trongNhay = false;
        } else o += c;
      } else if (c === '"') trongNhay = true;
      else if (c === ',') {
        dong.push(o);
        o = '';
      } else if (c === '\n') {
        dong.push(o);
        hang.push(dong);
        dong = [];
        o = '';
      } else if (c !== '\r') o += c;
    }
    if (o || dong.length) {
      dong.push(o);
      hang.push(dong);
    }
    return hang;
  }

  function mtlTaiCsv(url, khongCookie) {
    return new Promise((ok, loi) => {
      GM_xmlhttpRequest({
        method: 'GET',
        url,
        anonymous: !!khongCookie,
        timeout: 30000,
        onload: (r) => (r.status >= 200 && r.status < 300 ? ok(r.responseText) : loi(new Error('HTTP ' + r.status))),
        onerror: () => loi(new Error('lỗi mạng')),
        ontimeout: () => loi(new Error('hết thời gian chờ')),
      });
    });
  }

  // Tai mau tu Sheet. Tra ve mang {title, text}; nem loi de hien cho nguoi dung.
  async function mtlTaiTuSheet(link) {
    const id = (String(link).match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/) || [])[1];
    if (!id) throw new Error('link không đúng dạng Google Sheet (.../spreadsheets/d/...)');
    const gid = (String(link).match(/[?&#]gid=(\d+)/) || [])[1] || '0';
    const url = `https://docs.google.com/spreadsheets/d/${id}/export?format=csv&gid=${gid}`;
    let text;
    try {
      text = await mtlTaiCsv(url, false);
    } catch (e) {
      text = await mtlTaiCsv(url, true); // dang nhap nhieu tai khoan Google co the bi 401: thu khong cookie
    }
    if (/^\s*<(!DOCTYPE|html)/i.test(text)) throw new Error('Sheet chưa chia sẻ "Bất kỳ ai có đường liên kết"');
    const hang = mtlTachCsv(text).filter((d) => d.some((x) => String(x).trim()));
    if (hang.length && /^(tiêu đề|tieu de|title|tên|ten|tiêu đề mẫu)$/i.test(String(hang[0][0] || '').trim())) hang.shift();
    return hang
      .map((d) => ({ title: String(d[0] || '').trim(), text: String(d[1] || '').replace(/\s+$/, '') }))
      .filter((m) => m.title && m.text.trim());
  }

  // TSV de dan thang vao Sheet (o co xuong dong/Tab/dau " thi boc trong "...", Google Sheets hieu dung)
  function mtlThanhTsv(items) {
    const o = (s) => (/[\t\n"]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s);
    return ['Tiêu đề\tNội dung', ...items.map((m) => o(m.title) + '\t' + o(m.text))].join('\n');
  }

  // o soan tin cuoi cung nguoi dung bam vao (bam vao bang mau se lam o mat focus nen phai nho lai)
  let mtlOSoanCuoi = null;
  let mtlBatTatBang = null; // gan trong khoiDongMauTraLoi, nut 💬 tren panel goi vao
  function mtlLaOSoan(el) {
    if (!el || !el.isConnected || el.closest('#eos-mtl, #etsy-order-scraper-panel')) return false;
    if (el.tagName === 'TEXTAREA') return !el.disabled && !el.readOnly;
    return el.isContentEditable;
  }
  function mtlTimOSoan() {
    const hien = (el) => el.offsetParent !== null && el.getBoundingClientRect().width > 50;
    if (mtlLaOSoan(mtlOSoanCuoi) && hien(mtlOSoanCuoi)) return mtlOSoanCuoi;
    const ds = [...document.querySelectorAll('textarea, [contenteditable="true"]')].filter((el) => mtlLaOSoan(el) && hien(el));
    return ds.length ? ds[ds.length - 1] : null;
  }

  // Chen vao o soan tai vi tri con tro (thay phan dang boi den). Tra ve true neu chen duoc.
  function mtlChenVaoOSoan(text) {
    const o = mtlTimOSoan();
    if (!o) return false;
    o.focus();
    if (o.tagName === 'TEXTAREA') {
      const dau = o.selectionStart ?? o.value.length;
      const cuoi = o.selectionEnd ?? o.value.length;
      const moi = o.value.slice(0, dau) + text + o.value.slice(cuoi);
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
      setter.call(o, moi);
      o.dispatchEvent(new Event('input', { bubbles: true }));
      o.selectionStart = o.selectionEnd = dau + text.length;
    } else {
      document.execCommand('insertText', false, text);
    }
    return true;
  }

  function mtlCopy(text) {
    try {
      GM_setClipboard(text, 'text');
      return true;
    } catch (e) {
      navigator.clipboard && navigator.clipboard.writeText(text).catch(() => {});
      return true;
    }
  }

  function khoiDongMauTraLoi() {
    if (document.getElementById('eos-mtl-nut')) return;
    document.addEventListener('focusin', (e) => {
      if (mtlLaOSoan(e.target)) mtlOSoanCuoi = e.target;
    }, true);

    const css = document.createElement('style');
    css.id = 'eos-mtl-css';
    css.textContent = `
      #eos-mtl-nut{position:fixed;left:16px;bottom:16px;z-index:2147483000;width:44px;height:44px;border-radius:50%;border:none;
        background:#15803D;color:#fff;font-size:20px;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.25);transition:transform .12s}
      #eos-mtl-nut:hover{transform:scale(1.08)}
      #eos-mtl{position:fixed;z-index:2147483001;width:290px;height:440px;min-width:230px;min-height:200px;max-height:calc(100vh - 16px);
        display:none;flex-direction:column;background:#F5F5F4;border-radius:14px;overflow:hidden;resize:both;
        box-shadow:0 12px 36px rgba(0,0,0,.28);font:13px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;color:#1C1917}
      #eos-mtl.eos-mtl-mo{display:flex}
      #eos-mtl .mtl-dau{display:flex;align-items:center;gap:6px;padding:8px 8px 8px 12px;background:#15803D;color:#fff;cursor:move;user-select:none}
      #eos-mtl .mtl-dau b{flex:1;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      #eos-mtl .mtl-dau button{width:28px;height:28px;border:none;border-radius:8px;background:rgba(255,255,255,.18);color:#fff;cursor:pointer;font-size:14px}
      #eos-mtl .mtl-dau button:hover{background:rgba(255,255,255,.3)}
      #eos-mtl .mtl-tim{display:flex;gap:6px;align-items:center;padding:8px 10px 4px}
      #eos-mtl .mtl-tim input[type=text]{flex:1;min-width:0;padding:6px 9px;border:1px solid #D6D3D1;border-radius:8px;font-size:13px;background:#fff}
      #eos-mtl .mtl-tim label{font-size:11px;color:#57534E;white-space:nowrap;cursor:pointer}
      #eos-mtl .mtl-ds{flex:1;overflow-y:auto;padding:4px 10px 6px}
      #eos-mtl .mtl-the{position:relative;background:#fff;border:1px solid #E7E5E4;border-radius:10px;padding:8px 10px;margin-bottom:6px;cursor:pointer}
      #eos-mtl .mtl-the:hover{background:#ECFDF5;border-color:#86EFAC}
      #eos-mtl .mtl-the .t{font-weight:700;font-size:13px}
      #eos-mtl .mtl-the .n{color:#57534E;font-size:12px;margin-top:2px;white-space:pre-line;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
      #eos-mtl .mtl-the .dau-xong{position:absolute;right:8px;top:8px;background:#DCFCE7;color:#14532D;font-size:11px;font-weight:700;padding:2px 7px;border-radius:6px}
      #eos-mtl .mtl-chan{padding:6px 10px 8px;font-size:11px;color:#78716C;border-top:1px solid #E7E5E4;background:#FAFAF9}
      #eos-mtl .mtl-rong{padding:18px 6px;text-align:center;color:#78716C;font-size:12px;line-height:1.6}
      #eos-mtl .mtl-cd{flex:1;overflow-y:auto;padding:10px 12px;font-size:12px;color:#44403C;line-height:1.55}
      #eos-mtl .mtl-cd input[type=text]{width:100%;box-sizing:border-box;padding:6px 8px;border:1px solid #D6D3D1;border-radius:8px;margin:4px 0 6px;font-size:12px}
      #eos-mtl .mtl-cd button{display:block;width:100%;margin:5px 0;padding:7px 8px;border:1px solid #D6D3D1;border-radius:8px;background:#fff;cursor:pointer;font-size:12px;text-align:left}
      #eos-mtl .mtl-cd button.chinh{background:#15803D;color:#fff;border-color:#15803D;font-weight:700;text-align:center}
      #eos-mtl .mtl-cd .goi-y{background:#FFFBEB;border:1px solid #FDE68A;border-radius:8px;padding:7px 9px;margin:6px 0}
    `;
    document.head.appendChild(css);

    // Nut tron noi chi o trang Messages; trang Orders da co nut 💬 tren tieu de panel
    const nut = document.createElement('button');
    nut.id = 'eos-mtl-nut';
    nut.title = 'Mẫu trả lời khách (Ctrl+Alt+M)';
    nut.textContent = '💬';
    if (!laTrangTinNhan()) nut.style.display = 'none';
    document.body.appendChild(nut);

    const khung = document.createElement('div');
    khung.id = 'eos-mtl';
    khung.innerHTML = `
      <div class="mtl-dau"><b>💬 Mẫu trả lời</b>
        <button data-l="tai" title="Tải lại mẫu từ Google Sheet">⟳</button>
        <button data-l="cd" title="Cài đặt: nối Google Sheet để đồng bộ, nhập file JSON">⚙️</button>
        <button data-l="dong" title="Đóng (Ctrl+Alt+M)">–</button></div>
      <div class="mtl-tim"><input type="text" placeholder="Tìm mẫu (không cần dấu)..." autocomplete="off">
        <label><input type="checkbox" data-l="xt"> Nội dung</label></div>
      <div class="mtl-ds"></div>
      <div class="mtl-cd" style="display:none"></div>
      <div class="mtl-chan"></div>`;
    document.body.appendChild(khung);

    const oTim = khung.querySelector('.mtl-tim input[type=text]');
    const oXemTruoc = khung.querySelector('[data-l="xt"]');
    const vungDs = khung.querySelector('.mtl-ds');
    const vungCd = khung.querySelector('.mtl-cd');
    const chan = khung.querySelector('.mtl-chan');
    let gd = mtlDoc(MTL_KHOA_GIAO_DIEN, { mo: false, xemTruoc: true });
    let dangTai = false;
    oXemTruoc.checked = gd.xemTruoc !== false;

    const luuGd = () => {
      const r = khung.getBoundingClientRect();
      gd = { ...gd, x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) };
      mtlGhi(MTL_KHOA_GIAO_DIEN, gd);
    };
    const datViTri = () => {
      const w = Math.max(230, gd.w || 290);
      const h = Math.min(window.innerHeight - 16, Math.max(200, gd.h || 440));
      const x = Math.min(Math.max(8, gd.x ?? 70), window.innerWidth - w - 8);
      const y = Math.min(Math.max(8, gd.y ?? window.innerHeight - h - 16), window.innerHeight - h - 8);
      Object.assign(khung.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
    };

    const veChan = () => {
      const dl = mtlDoc(MTL_KHOA_DU_LIEU, null);
      const link = GM_getValue(MTL_KHOA_LINK, '');
      if (dangTai) chan.textContent = '⏳ Đang tải mẫu từ Google Sheet...';
      else if (link && dl && dl.nguon === 'sheet') {
        const gio = new Date(dl.luc).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
        chan.textContent = `🔄 Đồng bộ từ Sheet lúc ${gio} · ${dl.items.length} mẫu · Bấm: chèn vào ô tin nhắn, chuột phải: copy`;
      } else if (dl && dl.items.length) chan.textContent = `📁 ${dl.items.length} mẫu chỉ ở máy này (chưa nối Sheet) · Bấm: chèn, chuột phải: copy`;
      else chan.textContent = 'Chưa có mẫu. Bấm ⚙️ để nối Google Sheet.';
    };

    const veDs = () => {
      const dl = mtlDoc(MTL_KHOA_DU_LIEU, null);
      const items = (dl && dl.items) || [];
      const q = mtlKhongDau(oTim.value.trim());
      const ds = items.map((m, i) => ({ m, i })).filter(({ m }) => !q || mtlKhongDau(m.title + ' ' + m.text).includes(q));
      vungDs.innerHTML = '';
      if (!items.length) {
        vungDs.innerHTML = '<div class="mtl-rong">Chưa có mẫu nào.<br>Bấm ⚙️ để nối Google Sheet (đồng bộ mọi máy) hoặc nhập file mau_tra_loi.json.</div>';
      } else if (!ds.length) {
        vungDs.innerHTML = '<div class="mtl-rong">Không có mẫu nào khớp.</div>';
      }
      for (const { m } of ds) {
        const the = document.createElement('div');
        the.className = 'mtl-the';
        the.title = m.text;
        const t = document.createElement('div');
        t.className = 't';
        t.textContent = m.title;
        the.appendChild(t);
        if (oXemTruoc.checked) {
          const n = document.createElement('div');
          n.className = 'n';
          n.textContent = m.text;
          the.appendChild(n);
        }
        const daXong = (chu) => {
          the.querySelector('.dau-xong')?.remove();
          const b = document.createElement('span');
          b.className = 'dau-xong';
          b.textContent = chu;
          the.appendChild(b);
          setTimeout(() => b.remove(), 1500);
        };
        the.addEventListener('mousedown', (e) => e.preventDefault()); // giu focus/con tro o o soan tin
        the.addEventListener('click', () => {
          if (mtlChenVaoOSoan(m.text)) daXong('Đã chèn');
          else {
            mtlCopy(m.text);
            daXong('Copied');
          }
        });
        the.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          mtlCopy(m.text);
          daXong('Copied');
        });
        vungDs.appendChild(the);
      }
      veChan();
    };

    const taiLai = async (baoKetQua) => {
      const link = GM_getValue(MTL_KHOA_LINK, '');
      if (!link || dangTai) return;
      dangTai = true;
      veChan();
      try {
        const items = await mtlTaiTuSheet(link);
        mtlGhi(MTL_KHOA_DU_LIEU, { items, luc: Date.now(), nguon: 'sheet' });
        if (baoKetQua) hienThongBao(`✅ Đã tải ${items.length} mẫu trả lời từ Google Sheet`, '#16A34A', false);
      } catch (e) {
        hienThongBao(`❌ Không tải được mẫu trả lời từ Sheet\n${e.message}. Đang dùng bản đã lưu trên máy.`, '#DC2626');
      } finally {
        dangTai = false;
        veDs();
      }
    };

    const moCaiDat = (mo) => {
      vungCd.style.display = mo ? '' : 'none';
      vungDs.style.display = mo ? 'none' : '';
      khung.querySelector('.mtl-tim').style.display = mo ? 'none' : '';
      if (!mo) return veDs();
      const link = GM_getValue(MTL_KHOA_LINK, '');
      vungCd.innerHTML = `
        <b>🔄 Đồng bộ bằng Google Sheet</b>
        <div>Tạo 1 Google Sheet: cột A tiêu đề, cột B nội dung (dòng 1 có thể là tiêu đề cột). Chia sẻ "Bất kỳ ai có đường liên kết, Người xem". Dán cùng 1 link ở mọi máy, sửa mẫu trên Sheet là mọi máy nhận.</div>
        <input type="text" data-l="link" placeholder="https://docs.google.com/spreadsheets/d/..." autocomplete="off">
        <button class="chinh" data-l="luu">Lưu link và tải mẫu</button>
        ${link ? '<button data-l="mosheet">✏️ Mở Sheet để thêm/sửa mẫu</button><button data-l="bo">Bỏ nối Sheet (giữ bản đã tải trên máy)</button>' : ''}
        <div style="margin-top:10px"><b>📁 Chuyển mẫu cũ lên Sheet</b></div>
        <button data-l="nhap">📥 Nhập file mau_tra_loi.json (app máy tính)</button>
        <button data-l="tsv">📋 Copy toàn bộ mẫu dạng bảng để dán vào Sheet (ô A1)</button>
        <div class="goi-y">Cách chuyển: nhập file JSON, bấm Copy dạng bảng, mở Sheet trống, bấm ô A1 rồi Ctrl+V. Sau đó dán link Sheet ở trên.</div>
        <button class="chinh" data-l="xong">Xong</button>
        <input type="file" data-l="file" accept=".json,application/json" style="display:none">`;
      vungCd.querySelector('[data-l="link"]').value = link;
      chan.textContent = 'Link Sheet chỉ lưu trong Violentmonkey của máy này, không ghi vào code.';
    };

    vungCd.addEventListener('click', async (e) => {
      const l = e.target.closest('[data-l]')?.dataset.l;
      if (l === 'luu') {
        const link = vungCd.querySelector('[data-l="link"]').value.trim();
        if (!/\/spreadsheets\/d\/[a-zA-Z0-9-_]+/.test(link)) {
          hienThongBao('⚠️ Link chưa đúng dạng Google Sheet (.../spreadsheets/d/...)', '#F59E0B');
          return;
        }
        GM_setValue(MTL_KHOA_LINK, link);
        moCaiDat(false);
        await taiLai(true);
      } else if (l === 'mosheet') {
        window.open(GM_getValue(MTL_KHOA_LINK, ''), '_blank', 'noopener');
      } else if (l === 'bo') {
        GM_setValue(MTL_KHOA_LINK, '');
        const dl = mtlDoc(MTL_KHOA_DU_LIEU, null);
        if (dl) mtlGhi(MTL_KHOA_DU_LIEU, { ...dl, nguon: 'file' });
        moCaiDat(true);
      } else if (l === 'nhap') {
        vungCd.querySelector('[data-l="file"]').click();
      } else if (l === 'tsv') {
        const dl = mtlDoc(MTL_KHOA_DU_LIEU, null);
        if (!dl || !dl.items.length) return hienThongBao('⚠️ Chưa có mẫu nào để copy. Hãy nhập file JSON trước.', '#F59E0B');
        mtlCopy(mtlThanhTsv(dl.items));
        hienThongBao(`📋 Đã copy ${dl.items.length} mẫu dạng bảng\nMở Sheet, bấm ô A1 rồi Ctrl+V.`, '#16A34A', false);
      } else if (l === 'xong') moCaiDat(false);
    });
    vungCd.addEventListener('change', async (e) => {
      if (e.target.dataset.l !== 'file' || !e.target.files[0]) return;
      try {
        const d = JSON.parse(await e.target.files[0].text());
        const items = (Array.isArray(d) ? d : d.items || [])
          .map((m) => ({ title: String(m.title || '').trim(), text: String(m.text || '') }))
          .filter((m) => m.title && m.text.trim());
        if (!items.length) throw new Error('file không có mẫu nào (cần dạng {"items":[{"title","text"}]})');
        const coSheet = !!GM_getValue(MTL_KHOA_LINK, '');
        if (!coSheet) mtlGhi(MTL_KHOA_DU_LIEU, { items, luc: Date.now(), nguon: 'file' });
        mtlCopy(mtlThanhTsv(items));
        hienThongBao(
          `✅ Đã nhập ${items.length} mẫu${coSheet ? ' (đang nối Sheet nên danh sách vẫn lấy từ Sheet)' : ''}\nĐã copy sẵn dạng bảng: mở Sheet, bấm ô A1 rồi Ctrl+V để đồng bộ mọi máy.`,
          '#16A34A',
          false
        );
      } catch (loi) {
        hienThongBao('❌ Không đọc được file mẫu\n' + loi.message, '#DC2626');
      }
      e.target.value = '';
    });

    const moBang = (mo) => {
      khung.classList.toggle('eos-mtl-mo', mo);
      gd = { ...gd, mo };
      mtlGhi(MTL_KHOA_GIAO_DIEN, gd);
      if (!mo) return;
      datViTri();
      moCaiDat(false);
      const dl = mtlDoc(MTL_KHOA_DU_LIEU, null);
      if (GM_getValue(MTL_KHOA_LINK, '') && (!dl || dl.nguon !== 'sheet' || Date.now() - dl.luc > MTL_HAN_TAI_LAI)) taiLai(false);
      oTim.focus({ preventScroll: true });
    };

    mtlBatTatBang = () => moBang(!khung.classList.contains('eos-mtl-mo'));
    nut.addEventListener('mousedown', (e) => e.preventDefault());
    nut.addEventListener('click', () => moBang(!khung.classList.contains('eos-mtl-mo')));
    khung.querySelector('.mtl-dau').addEventListener('click', (e) => {
      const l = e.target.closest('button')?.dataset.l;
      if (l === 'dong') moBang(false);
      else if (l === 'tai') {
        if (!GM_getValue(MTL_KHOA_LINK, '')) moCaiDat(true);
        else taiLai(true);
      } else if (l === 'cd') moCaiDat(vungCd.style.display === 'none');
    });
    oTim.addEventListener('input', veDs);
    oXemTruoc.addEventListener('change', () => {
      gd = { ...gd, xemTruoc: oXemTruoc.checked };
      mtlGhi(MTL_KHOA_GIAO_DIEN, gd);
      veDs();
    });
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey && e.altKey && (e.key === 'm' || e.key === 'M')) {
        e.preventDefault();
        moBang(!khung.classList.contains('eos-mtl-mo'));
      }
    }, true);

    // Keo tha bang tieu de; doi kich thuoc bang goc duoi phai (resize) -> nho lai
    khung.querySelector('.mtl-dau').addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      const r = khung.getBoundingClientRect();
      const dx = e.clientX - r.left;
      const dy = e.clientY - r.top;
      const keo = (ev) => {
        khung.style.left = Math.min(Math.max(0, ev.clientX - dx), window.innerWidth - 60) + 'px';
        khung.style.top = Math.min(Math.max(0, ev.clientY - dy), window.innerHeight - 40) + 'px';
      };
      const tha = () => {
        document.removeEventListener('pointermove', keo);
        document.removeEventListener('pointerup', tha);
        luuGd();
      };
      document.addEventListener('pointermove', keo);
      document.addEventListener('pointerup', tha);
    });
    new ResizeObserver(() => {
      if (khung.classList.contains('eos-mtl-mo')) {
        clearTimeout(khung._henLuu);
        khung._henLuu = setTimeout(luuGd, 400);
      }
    }).observe(khung);

    veDs();
    if (gd.mo) moBang(true);
  }

  if (dangOTrangDonHang()) buildPanel();
  if (dangOTrangDonHang() || laTrangTinNhan()) khoiDongMauTraLoi();
  if (dangOTrangDonHang() || laTrangTinNhan()) {
    chenCacNutCopy();
    // Danh sach don / cuoc tro chuyen doi (loc, doi trang, chuyen tin nhan...) -> chen tiep cho phan tu moi (gop nhieu thay doi lien tiep).
    let hen = null;
    new MutationObserver(() => {
      clearTimeout(hen);
      hen = setTimeout(chenCacNutCopy, 400);
    }).observe(document.body, { childList: true, subtree: true });
  }
})();
