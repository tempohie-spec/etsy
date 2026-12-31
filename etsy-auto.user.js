// ==UserScript==
// @name         Etsy Auto - Lay Tieu De, Tag, Ca Nhan Hoa & Tai Anh Full Size (quet tu data-carousel-pagination-list, tai rieng le, khong nen zip, dung Clipboard he thong)
// @name:vi      Etsy Auto - Listing Tool
// @name:en      Etsy Auto - Listing Tool
// @namespace    etsy-auto-local
// @version      11.4
// @description  Lay tieu de + tag + o ca nhan hoa (Add personalization) (co hoac khong tai anh full size, luu tung file rieng - khong nen zip) tren trang nguon, luu vao Clipboard he thong (dung chung duoc giua nhieu trinh duyet), tu dong tim va dan gop tieu de + tag + tao TAT CA Custom option (Add field > Text box hoac List of options, nhieu truong cung luc) tren trang chinh sua Etsy, sau do tu dong bam vao tab Photo & Video, tu upload anh cua listing nguon (bo tick san anh bang size) va giu lai tieu de trong Clipboard de dan rieng noi khac. Anh duoc lay tu khoi "data-carousel-pagination-list" (dung anh cua listing), doi il_75x75 -> il_fullxfull roi tai tung file. Dua anh len dau luoi KHONG lam duoc tu script (trinh duyet chan moi su kien ban phim/chuot gia lap khi dang keo) nen ban tu keo tay sau khi upload — hoac dat truoc mot thu vien anh bang size cua rieng ban (nut "Ảnh bảng size") de script tu nhoi vao SAU CUNG anh san pham theo dung thu tu da luu, khong can dua len dau khi luoi dich con trong. Tren trang tao/sua listing con co 3 nut Variations: Copy variations (ghi ca Clipboard), Dan variations (tu tao variation + dien gia + Visible), Chi dien gia. Giao dien chi hien tren trang tim kiem, trang listing va trang tao/sua listing; co the thu nho thanh 1 bieu tuong "Listing" va keo tha tu do.
// @match        https://www.etsy.com/*
// @grant        GM_setClipboard
// @grant        GM_xmlhttpRequest
// @grant        GM_download
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        unsafeWindow
// @grant        window.close
// @connect      i.etsystatic.com
// @connect      openapi.etsy.com
// @connect      script.google.com
// @connect      script.googleusercontent.com
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/tempohie-spec/etsy/main/etsy-auto.user.js
// @downloadURL  https://raw.githubusercontent.com/tempohie-spec/etsy/main/etsy-auto.user.js
// ==/UserScript==

(function () {
  'use strict';

  // Phien ban dang chay — in ra Console luc nap de biet chac trinh duyet dang dung ban nao
  const PHIEN_BAN = '11.4';

  // Link cai dat ban moi nhat tren GitHub (cung URL voi @updateURL/@downloadURL o dau file).
  // Mo link nay, Violentmonkey tu hien hop thoai Cai dat/Cap nhat kem so phien ban moi.
  const UPDATE_URL = 'https://raw.githubusercontent.com/tempohie-spec/etsy/main/etsy-auto.user.js';

  // Ky tu dung de noi Tieu de va Tag lai thanh 1 chuoi duy nhat khi luu vao clipboard
  const NGAN_CACH = '|||TAGS|||';
  // v9.47: ma listing NGUON gan ngay sau tieu de ("tieu de|||SRC|||123|||TAGS|||...") de may dich biet
  // dang dang lai listing nao (danh dau "da dang"). Ban script cu gap dau la nay se tu cat bo (catBoDauLa)
  // nen tieu de van sach.
  const NGAN_CACH_NGUON = '|||SRC|||';
  // v9.76: khi tieu de trong goi la ban do CLAUDE viet lai (may chinh), tieu de GOC cua listing nguon di kem sau ma nguon:
  // "tieu de claude|||SRC|||<id>|||ORIG|||tieu de goc|||TAGS|||..." — dat SAU ma nguon de ban script cu chi mat ma nguon
  // (khong chan dan) thay vi bao "Clipboard tu ban moi hon".
  const NGAN_CACH_GOC = '|||ORIG|||';

  // Ky tu ngan cach cho phan "Add personalization" lay tu trang nguon.
  // Etsy cho phep MOT listing co NHIEU o ca nhan hoa (moi o la 1 <li id="perso-field-...">, vd
  // "Character" + "Text under Design" + "Text Color") — v9.18 tro di goi CA DANH SACH duoi dang
  // 1 khoi JSON duy nhat sau dau NGAN_CACH_PERSO_DS: tieuDe |||TAGS||| tag |||PERSO_LIST||| [json...]
  // Moi phan tu trong json: { nhan, huongDan, loai: 'text_input'|'dropdown', cacLuaChon }
  const NGAN_CACH_PERSO_DS = '|||PERSO_LIST|||';

  // Cac dau CU (chi cho 1 truong duy nhat) — GIU LAI de doc duoc Clipboard tao boi ban script cu
  // hon truoc khi co ho tro nhieu truong (xem tachDuLieu). Khong con dung khi GHI Clipboard moi.
  const NGAN_CACH_PERSO_NHAN = '|||PERSO_LABEL|||';
  const NGAN_CACH_PERSO_HUONG_DAN = '|||PERSO_INSTR|||';
  const NGAN_CACH_PERSO_LUA_CHON = '|||PERSO_OPTS|||';
  const NGAN_CACH_GIUA_LUA_CHON = '|;|'; // lua chon co the chua dau phay nen khong dung dau phay
  const GIOI_HAN_LUA_CHON = 30; // Etsy cho toi da 30 option moi field

  // Danh sach anh cua listing nguon, di CHUNG DUONG CLIPBOARD voi tieu de/tag.
  // LY DO: GM_setValue la kho rieng cua TUNG TRINH DUYET — mo trang nguon o Chrome roi mo trang
  // chinh sua o Edge thi ben Edge doc mai cung khong thay gi. Clipboard he thong la duong duy nhat
  // di duoc giua 2 trinh duyet, va do cung la ly do ca script nay dung Clipboard ngay tu dau.
  // Dat O CUOI goi du lieu de khong lam roi phan tach cua tag va o ca nhan hoa.
  const NGAN_CACH_ANH = '|||IMGS|||';
  const NGAN_CACH_GIUA_ANH = '|;|';
  const NGAN_CACH_TRONG_ANH = '|>|'; // url |>| 1 (nghi la bang size) hoac 0

  // Chi nhan link anh that cua Etsy tu Clipboard, khong nhan chuoi la
  const RE_LINK_ANH_ETSY = /^https:\/\/i\.etsystatic\.com\/\S+$/;

  // Gioi han ky tu cua o "Add text box" ben trang chinh sua Etsy
  const GIOI_HAN_NHAN_FIELD = 45;
  const GIOI_HAN_HUONG_DAN_FIELD = 120;

  // Khoang cach (ms) giua 2 lan tai file lien tiep, de trinh duyet khong chan cac ban tai lien tuc.
  // Neu bi mat anh giua chung (trinh duyet bop bot), tang len 1000-1500.
  const KHOANG_CACH_GIUA_CAC_LAN_TAI = 700;

  // Thoi han TOI DA (ms) cho MOI CACH tai 1 anh (GM_download tu blob / tu URL).
  // GM_download co the treo VINH VIEN (khong bao gio goi lai onload/onerror/ontimeout) vi nhieu
  // ly do ngoai tam kiem soat cua script: Chrome bat "Ask where to save each file" (bat hop thoai
  // Save As goc xep hang), Chrome tam chan tai nhieu file tu dong, CDN treo ket noi, loi noi bo cua
  // Violentmonkey/Tampermonkey... Option "timeout" cua GM_download KHONG cuu duoc vi no chi tinh gio
  // SAU KHI request da bat dau. Phai tu dat 1 dong ho rieng o tang code de chac chan khong bao gio
  // treo qua thoi han nay, bat ke ly do treo la gi.
  const THOI_HAN_MOI_CACH_TAI = 12000;

  // Khi KHONG tim thay khoi carousel va phai quet ca trang (che do du phong),
  // bo bot 1 anh cuoi cung tim thay (thuong la anh khong thuoc listing).
  const BO_ANH_CUOI_KHI_QUET_CA_TRANG = true;

  // ---- Tu dong tai anh nguon LEN trang chinh sua listing ----

  // Kho luu danh sach anh cua listing nguon (kem alt) de trang chinh sua doc lai.
  // Dung GM_setValue nen dung duoc giua 2 tab khac nhau, khong can luu file xuong dia.
  const KHOA_ANH_NGUON = 'etsy_auto_anh_nguon';

  // Thu vien anh bang size CUA RIENG NGUOI DUNG — khac han voi anh bang size cua listing nguon
  // (thu nay bi LOAI ra luc upload, xem RE_ANH_BANG_SIZE). Day la danh sach URL nguoi dung tu
  // quan ly (nut "Ảnh bảng size" tren panel), dung CHUNG cho MOI lan upload: sau khi ket thuc
  // buoc chon anh san pham, cac anh trong thu vien nay duoc TU DONG NHOI THEM vao CUOI, dung
  // thu tu da luu — vi luoi dich luc do trong (nguoi dung tu xoa het anh bang size cu di truoc),
  // nen chi can nhoi dung thu tu vao 1 lan la ra dung vi tri, KHONG can buoc "dua len dau" (buoc
  // do khong lam duoc tu script — xem ghi chu o tren).
  const KHOA_THU_VIEN_BANG_SIZE = 'etsy_thu_vien_bang_size';

  // Anh bang size / bang do thuong co alt chua cac tu nay -> tu bo tick san trong bang chon.
  // Nguoi dung van tick lai duoc neu muon giu.
  const RE_ANH_BANG_SIZE = /(size\s*chart|sizing\s*chart|size\s*guide|sizing\s*guide|measurement|\bchart\b)/i;

  // Gioi han so anh moi listing cua Etsy da tung la 10, nay la 20, va co the con doi tiep.
  // -> KHONG han so cung, luon co doc tu chinh trang truoc; so nay chi la phao cuoi cung.
  const GIOI_HAN_ANH_MAC_DINH = 20;

  // Thoi han (ms) cho Etsy xu ly xong cac anh vua nhoi vao o upload. Da giam tu 180000 (v9.24 tro
  // ve truoc) xuong 120000 o v9.25: du lieu thuc te qua nhieu lan chay cho thay cac lo XONG THAT
  // (khong phai bi ket) deu hoan tat trong duoi 90s (thuong chi vai giay den ~50s, ca truong hop
  // lau nhat quan sat duoc la ~89s) — 180s chi keo dai thoi gian vo ich cho truong hop THAT SU bi
  // ket, ma khong giup ich gi cho cac lo dang xu ly binh thuong.
  // v9.39: giam xuong 30000 theo yeu cau nguoi dung. v9.43: nang len 90000 — HTML that (v9.42)
  // xac nhan toi giay 30 ca 7 anh (1,1-1,6MB/anh) VAN dang "Image is uploading", tuc 30s ngan hon
  // thoi gian upload that. Di kem nen anh xuong duoi 1MB (nenAnhChoEtsy) de upload nhanh hon.
  const THOI_HAN_CHO_ETSY_XU_LY_ANH = 90000;
  // v9.94: THOI_HAN_CHO_ETSY_XU_LY_ANH chi con la moc "co ban", KHONG phai han cung nua. Da gap: may ao qua proxy co duong UPLOAD
  // cham, 6 anh (~5,5MB) mat >90s — Etsy van xu ly tung anh mot (spinner 6 -> 5 -> 4 ...) nhung script ngung dung o giay 90 roi bao
  // "Etsy chua xu ly xong" (anh sau do van len du). Gio: qua moc co ban van CHO TIEP chung nao con thay tien trien (them the,
  // them anh xem truoc, giam spinner, tang so anh Etsy dem) trong THOI_GIAN_DUNG_TIEN_TRIEN_ETSY gan day; chi dung khi khong co
  // tien trien nao tu chung do, hoac cham tran tong TONG_TOI_DA_CHO_ETSY.
  const THOI_GIAN_DUNG_TIEN_TRIEN_ETSY = 75000;
  const TONG_TOI_DA_CHO_ETSY = 8 * 60 * 1000;

  // Nen anh truoc khi upload (v9.43): Etsy khuyen "Keep it under 1MB for faster uploading" va canh
  // ngan nhat ~2000px. Anh nguon thuong 1,1-1,6MB -> lo 7 anh ~9MB, upload > 30s.
  const DUNG_LUONG_TOI_DA_UPLOAD = 1000 * 1000; // byte — duoi muc nay giu nguyen file goc
  const CANH_NGAN_TOI_DA_UPLOAD = 2000; // px — kich thuoc Etsy khuyen dung

  // So anh nhoi vao o upload MOI LAN — thay vi nhoi TAT CA anh da chon cung 1 luc. Da gap thuc te:
  // nhoi 8 anh cung luc, backend upload that cua Etsy (POST /api/v3/ajax/shop/.../listings/images)
  // tra ve 400 Bad Request cho mot vai anh (toast do "File not uploaded" cua chinh Etsy), du anh
  // xem truoc (blob URL, ve ngay tren trinh duyet, khong can doi server) van hien binh thuong.
  // Nhoi tung lo nho, cho Etsy xu ly xong lo nay roi moi nhoi lo tiep theo, giam tai cho backend.
  // v9.35 nang tu 5 len 7 (van duoi nguong 8 da gap loi): 20 anh chi con 3 lo thay vi 4.
  // v9.46 (theo yeu cau nguoi dung) nang len 20 = nhoi het 1 lan (Etsy cho toi da 20 anh/listing):
  // do thuc te 14 anh — 2 lo 7 anh mat ~22s, tha tay ca 14 anh 1 lan ~15s; cham hon vi cuoi moi lo
  // duong truyen gan nhu ranh (cho anh cham nhat). Loi 400 khi nhoi 8 anh tung gap la voi anh NANG
  // (1,1-1,6MB); tu v9.43 anh da duoc nen duoi 1MB. Neu Etsy lai bao "File not uploaded" thi script
  // dung ngay (lyDo 'loi_that') — luc do ha so nay xuong lai.
  const KICH_THUOC_LO_TOI_DA = 20;
  // v9.95: SO ANH MOI LO do NGUOI DUNG chon (o "So anh moi lo" trong hop thoai chon anh, nho lai), MAC DINH 3. Da gap thuc te o may ao
  // qua proxy: nhoi 6-7 anh cung luc thi ca lo cung quay spinner (cac anh chia nhau duong UPLOAD, khong anh nao xong som) va mat
  // ~80s moi xong; tu upload tay tung lo nho thi NHANH HON ro ret. Lo nho: moi lo xong som, loi chi anh huong 1 lo (cac lo truoc da
  // len that), con moi lo ton them ~3s doi Etsy xac nhan. May chinh co mang tot muon thao het 1 lan thi dat 20.
  const SO_ANH_MOI_LO_MAC_DINH = 3;
  const KHOA_SO_ANH_MOI_LO = 'etsy_auto_so_anh_moi_lo_v1';
  const KHOA_DONG_TAB_SAU_PUBLISH = 'etsy_auto_dong_tab_sau_publish_v1'; // v11.4: '1' = tu dong tab sau khi script Publish

  function chuanHoaSoAnhMoiLo(v) {
    const n = parseInt(v, 10);
    return Number.isInteger(n) && n >= 1 && n <= KICH_THUOC_LO_TOI_DA ? n : null;
  }

  function docSoAnhMoiLo() {
    return chuanHoaSoAnhMoiLo(docGiaTriLuu(KHOA_SO_ANH_MOI_LO)) || SO_ANH_MOI_LO_MAC_DINH;
  }

  // Chia danh sach thanh cac lo <= kichThuoc (giu nguyen thu tu)
  function chiaThanhCacLo(ds, kichThuoc) {
    const kt = chuanHoaSoAnhMoiLo(kichThuoc) || SO_ANH_MOI_LO_MAC_DINH;
    const cacLo = [];
    for (let dau = 0; dau < ds.length; dau += kt) cacLo.push(ds.slice(dau, dau + kt));
    return cacLo;
  }
  // Thoi han cho TANG THEO SO ANH cua lo: THOI_HAN_CHO_ETSY_XU_LY_ANH la cho lo SO_ANH_CHUAN_THOI_HAN anh
  // (~13s/anh), lo lon hon duoc chia them tuong ung — giu nguyen muc chiu dung moi anh nhu cu.
  const SO_ANH_CHUAN_THOI_HAN = 7;

  // Key luu trang thai giao dien (vi tri + thu nho hay khong) vao localStorage cua trang Etsy,
  // de giu nguyen giua cac lan tai lai trang.
  const PANEL_STATE_KEY = 'etsy_auto_panel_state_v1';

  // ================== HEN GIO "SACH" ==================

  // VAN DE THUC TE da gap: tren trang listing cua Etsy, window.setTimeout bi mot doan code khac
  // (trang, hoac mot tien ich khac dang chay cung luc) ghi de va KHONG BAO GIO goi lai callback,
  // trong khi window.setInterval van chay binh thuong. Hau qua: moi "await cho(...)" dung hinh
  // vinh vien, moi lop timeout deu vo hieu (vi chung cung xay tren setTimeout), va toast khong tu an.
  //
  // Cach xu ly: lay ban GOC cua cac ham hen gio tu mot iframe cung nguon moi tao ra.
  // Iframe do co window rieng, chua he bi ai va, nen setTimeout trong do luon nguyen ban.
  // LUU Y: phai GIU LAI iframe trong DOM — go bo iframe se giet toan bo timer thuoc ve no.
  const HEN_GIO = (function layHenGioSach() {
    const banDuPhong = {
      setTimeout: window.setTimeout.bind(window),
      clearTimeout: window.clearTimeout.bind(window),
      setInterval: window.setInterval.bind(window),
      clearInterval: window.clearInterval.bind(window),
      nguon: 'window (có thể đã bị ghi đè)',
    };

    try {
      const khung = document.createElement('iframe');
      khung.setAttribute('aria-hidden', 'true');
      khung.setAttribute('tabindex', '-1');
      khung.style.cssText = 'display:none!important;width:0;height:0;border:0;position:absolute;';
      (document.body || document.documentElement).appendChild(khung);

      const w = khung.contentWindow;
      if (w && typeof w.setTimeout === 'function' && typeof w.setInterval === 'function') {
        return {
          setTimeout: w.setTimeout.bind(w),
          clearTimeout: w.clearTimeout.bind(w),
          setInterval: w.setInterval.bind(w),
          clearInterval: w.clearInterval.bind(w),
          nguon: 'iframe (bản gốc)',
        };
      }
    } catch (e) {
      console.warn('[Etsy Auto] Không lấy được setTimeout gốc từ iframe, dùng bản của trang:', e);
    }

    return banDuPhong;
  })();

  // ================== HAM DUNG CHUNG ==================

  function setNativeValue(element, value) {
    const proto = Object.getPrototypeOf(element);
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (setter) {
      setter.call(element, value);
    } else {
      element.value = value;
    }
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
  }

  // "ms" (tuy chon): bao lau thi tu an, mac dinh 4s — thong bao quan trong (vd dung upload) de lau hon.
  // ms = 0: hien LIEN TUC (dung cho thong bao tien do upload, cap nhat lien tuc) toi khi co thong bao
  // khac thay the hoac nguoi dung bam vao de tat. Chu "\n" duoc xuong dong.
  // v11.0: thong bao dang THE (icon emoji, tieu de, chi tiet, thanh tien do, nut dong) + am thanh — xem gdHienTheThongBao.
  // am (tuy chon): id am thanh (xem GD_DS_AM); false = khong phat; bo trong = tu phat khi loi / canh bao.
  function hienThongBao(text, mau = '#1F2937', ms = 4000, am) {
    gdHienTheThongBao(text, mau, ms, am);
  }

  // ================== GIAO DIEN CHUNG (v11.0): THONG BAO DANG THE + AM THANH ==================
  // Dung chung (ban sao) giua Auto Listing va Auto Order. Thong bao giu nguyen emoji cua tung cau: emoji dau cau
  // duoc dua vao vong tron icon, dong dau la tieu de, cac dong sau la chi tiet. Mau truyen vao quyet dinh kieu
  // (do = loi, cam = canh bao, xanh la = xong, xanh duong = dang chay, xam = tin thuong).
  const GD_HG = typeof HEN_GIO !== 'undefined' ? HEN_GIO : window;
  const GD_ID_BONG = 'ea-mini';
  const GD_KHOA_AM = 'etsy_auto_am_thanh_v1';
  // [tan so Hz, bat dau (s), do dai (s), dang song, do lon]: am do trinh duyet tu tao, khong tai file nao.
  const GD_DS_AM = [
    { id: 'batDau', icon: '▶️', ten: 'Bắt đầu', khi: 'Bấm Alt+G, Alt+C, Alt+V, Claude', mau: '#57534E', bo: [[1046, 0, 0.07, 'sine', 0.25], [1318, 0.06, 0.09, 'sine', 0.25]] },
    { id: 'xongBuoc', icon: '📋', ten: 'Lấy dữ liệu xong', khi: 'Alt+G / Alt+C đã ghi vào Clipboard, Copy variations xong', mau: '#0F766E', bo: [[659, 0, 0.18, 'sine', 0.3], [988, 0.1, 0.35, 'sine', 0.3]] },
    { id: 'danXong', icon: '📝', ten: 'Dán xong', khi: 'Dán xong tiêu đề + tag + Custom option, Dán variations, điền giá', mau: '#1D4ED8', bo: [[523, 0, 0.14, 'triangle', 0.3], [659, 0.09, 0.14, 'triangle', 0.3], [784, 0.18, 0.3, 'triangle', 0.3]] },
    { id: 'loXong', icon: '🖼️', ten: 'Xong 1 lô ảnh', khi: 'Etsy nhận xong mỗi lô ảnh khi upload', mau: '#2563EB', bo: [[880, 0, 0.06, 'sine', 0.22], [1760, 0, 0.05, 'sine', 0.08]] },
    { id: 'hoanTat', icon: '🎉', ten: 'Hoàn tất', khi: 'Upload xong toàn bộ ảnh (và Publish / Save draft nếu đã chọn)', mau: '#15803D', bo: [[523, 0, 0.2, 'sine', 0.28], [659, 0.11, 0.2, 'sine', 0.28], [784, 0.22, 0.2, 'sine', 0.28], [1046, 0.33, 0.6, 'sine', 0.3]] },
    { id: 'canBan', icon: '👋', ten: 'Cần bạn thao tác', khi: 'Mở hộp thoại chọn ảnh / Custom options / tiêu đề', mau: '#6D28D9', bo: [[784, 0, 0.5, 'sine', 0.22], [1175, 0, 0.5, 'sine', 0.1]] },
    { id: 'canhBao', icon: '⚠️', ten: 'Cảnh báo', khi: 'Thông báo màu cam: thiếu tag, mạng chậm, Clipboard trống...', mau: '#B45309', bo: [[880, 0, 0.16, 'triangle', 0.28], [698, 0.16, 0.26, 'triangle', 0.28]] },
    { id: 'loi', icon: '⛔', ten: 'Lỗi / dừng', khi: 'Thông báo màu đỏ: dừng giữa chừng, Etsy báo lỗi upload...', mau: '#B91C1C', bo: [[196, 0, 0.16, 'square', 0.1], [196, 0.2, 0.22, 'square', 0.1]] },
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
    if (document.getElementById('ea-css-chung')) return;
    const st = document.createElement('style');
    st.id = 'ea-css-chung';
    st.textContent = `
      #ea-toast{position:fixed;bottom:24px;right:24px;z-index:2147483646;width:340px;max-width:calc(100vw - 32px);box-sizing:border-box;
        background:#fff;color:#1C1917;border-radius:14px;padding:14px 14px 16px;display:none;gap:12px;align-items:flex-start;overflow:hidden;
        box-shadow:0 12px 32px rgba(28,25,23,.22),0 0 0 1px rgba(28,25,23,.07);font:13px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;cursor:pointer}
      #ea-toast.ea-hien{display:flex;animation:ea-vao .28s cubic-bezier(.2,.9,.3,1.2)}
      @keyframes ea-vao{from{opacity:0;transform:translateY(12px) scale(.97)}to{opacity:1;transform:none}}
      #ea-toast .ea-tb-icon{width:34px;height:34px;flex:none;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:17px;line-height:1}
      #ea-toast .ea-tb-than{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
      #ea-toast .ea-tb-tieude{font-weight:700;font-size:14px;line-height:1.35;white-space:pre-line;overflow-wrap:anywhere}
      #ea-toast .ea-tb-chitiet{color:#57534E;white-space:pre-line;overflow-wrap:anywhere;user-select:text;max-height:40vh;overflow-y:auto}
      #ea-toast .ea-tb-chitiet:empty{display:none}
      #ea-toast .ea-tb-dong{width:26px;height:26px;flex:none;border:none;border-radius:7px;background:#F5F5F4;color:#57534E;cursor:pointer;font:700 14px/1 system-ui,sans-serif}
      #ea-toast .ea-tb-dong:hover{background:#E7E5E4}
      #ea-toast .ea-tb-thanh{position:absolute;left:0;bottom:0;height:4px;width:0;transition:width .35s ease}
      #ea-toast .ea-tb-thanh.ea-dem{transition-property:width;transition-timing-function:linear}
      #ea-toast .ea-tb-thanh.ea-cho{width:35%!important;animation:ea-cho 1.2s ease-in-out infinite}
      @keyframes ea-cho{from{transform:translateX(-100%)}to{transform:translateX(290%)}}
      .ea-vong{position:absolute;inset:-5px;border-radius:50%;pointer-events:none;display:none;
        -webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 5px),#000 calc(100% - 4px));mask:radial-gradient(farthest-side,transparent calc(100% - 5px),#000 calc(100% - 4px))}
      .ea-am-nen{position:fixed;inset:0;z-index:2147483647;background:rgba(28,25,23,.45);display:flex;align-items:center;justify-content:center;font:14px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#1C1917}
      .ea-am-hop{background:#fff;border-radius:16px;width:min(560px,94vw);max-height:88vh;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 18px 48px rgba(0,0,0,.35)}
      .ea-am-dau{display:flex;align-items:center;gap:10px;padding:14px 16px;background:#C2410C;color:#fff;font-weight:700;font-size:15px}
      .ea-am-than{padding:14px 16px;overflow-y:auto;display:flex;flex-direction:column;gap:14px}
      .ea-am-dong{display:grid;grid-template-columns:40px minmax(0,1fr) auto;gap:12px;align-items:center;padding:8px 0;border-top:1px solid #F0EEEC}
      .ea-am-nghe{width:36px;height:36px;border:none;border-radius:50%;color:#fff;cursor:pointer;font-size:13px}
      .ea-am-nghe:active,.ea-am-nut:active{transform:scale(.95)}
      .ea-am-nut{height:38px;border:none;border-radius:10px;padding:0 14px;font:600 13px system-ui,sans-serif;cursor:pointer}
      .ea-am-chan{display:flex;gap:8px;padding:12px 16px;border-top:1px solid #F0EEEC}
    `;
    (document.head || document.documentElement).appendChild(st);
  }

  // ---- Trang thai tren bieu tuong thu nho: vong tien do khi dang chay, xanh khi xong, do khi loi ----
  function gdDatTrangThaiBong(kieu, tienDo) {
    const bong = document.getElementById(GD_ID_BONG);
    if (!bong) return;
    if (!bong.dataset.nenGoc) bong.dataset.nenGoc = bong.style.background;
    bong.style.position = 'relative';
    let vong = bong.querySelector('.ea-vong');
    if (!vong) {
      vong = document.createElement('div');
      vong.className = 'ea-vong';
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
    let box = document.getElementById('ea-toast');
    if (!box) {
      box = document.createElement('div');
      box.id = 'ea-toast';
      box.setAttribute('role', 'status');
      box.title = 'Bấm để ẩn thông báo';
      box.innerHTML =
        '<div class="ea-tb-icon"></div><div class="ea-tb-than"><div class="ea-tb-tieude"></div><div class="ea-tb-chitiet"></div></div>' +
        '<button type="button" class="ea-tb-dong" aria-label="Đóng thông báo">✕</button><div class="ea-tb-thanh"></div>';
      box.addEventListener('click', () => {
        GD_HG.clearTimeout(box._timer);
        box.classList.remove('ea-hien');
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
    const oIcon = box.querySelector('.ea-tb-icon');
    oIcon.textContent = icon;
    oIcon.style.background = k.nen;
    oIcon.style.color = k.mau;
    box.querySelector('.ea-tb-tieude').textContent = tieuDe;
    box.querySelector('.ea-tb-chitiet').textContent = chiTiet;
    const moi = !box.classList.contains('ea-hien') || box._kieu !== kieu;
    box._kieu = kieu;
    if (moi) {
      box.classList.remove('ea-hien');
      void box.offsetWidth; // chay lai hieu ung truot vao
    }
    box.classList.add('ea-hien');

    // Thanh duoi the: dang chay co "x/y" -> tien do; dang chay khong co so -> thanh chay qua lai;
    // co hen gio an -> dem nguoc; con lai an.
    const thanh = box.querySelector('.ea-tb-thanh');
    thanh.style.background = k.mau;
    thanh.classList.remove('ea-dem', 'ea-cho');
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
      thanh.classList.add('ea-cho');
    } else if (ms > 0) {
      thanh.style.transitionDuration = '0s';
      thanh.style.width = '100%';
      void thanh.offsetWidth;
      thanh.classList.add('ea-dem');
      thanh.style.transitionDuration = `${ms}ms`;
      thanh.style.width = '0%';
    } else {
      thanh.style.width = '0%';
    }
    if (ms > 0) {
      box._timer = GD_HG.setTimeout(() => box.classList.remove('ea-hien'), ms);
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
    const cu = document.getElementById('ea-am-caidat');
    if (cu) cu.remove();
    const c = gdDocCaiDatAm();
    const nen = document.createElement('div');
    nen.id = 'ea-am-caidat';
    nen.className = 'ea-am-nen';
    const dong = GD_DS_AM.map((a) => `
      <div class="ea-am-dong">
        <button type="button" class="ea-am-nghe" data-nghe="${a.id}" style="background:${a.mau}" aria-label="Nghe thử ${a.ten}">▶</button>
        <div><div style="font-weight:700">${a.icon} ${a.ten}</div><div style="font-size:12px;color:#57534E">${a.khi}</div></div>
        <label style="display:flex;align-items:center;gap:6px;font-size:12px;color:#57534E;cursor:pointer">Bật
          <input type="checkbox" data-bat="${a.id}" ${c.tat[a.id] ? '' : 'checked'} style="width:18px;height:18px;accent-color:#C2410C"></label>
      </div>`).join('');
    nen.innerHTML = `
      <div class="ea-am-hop" role="dialog" aria-modal="true" aria-label="Cài đặt âm thanh">
        <div class="ea-am-dau"><span style="font-size:18px">🎵</span><span style="flex:1">Âm thanh · Listing Tool</span>
          <button type="button" data-dong style="width:30px;height:30px;border:none;border-radius:8px;background:rgba(255,255,255,.22);color:#fff;cursor:pointer;font:700 15px system-ui">✕</button></div>
        <div class="ea-am-than">
          <label style="display:flex;align-items:center;justify-content:space-between;font-weight:600;cursor:pointer">🔊 Bật âm thanh
            <input type="checkbox" data-tong ${c.bat ? 'checked' : ''} style="width:20px;height:20px;accent-color:#C2410C"></label>
          <div style="display:flex;flex-direction:column;gap:6px">
            <label for="ea-am-luong" style="display:flex;justify-content:space-between;font-weight:600">🔉 Âm lượng <span data-so>${c.amLuong}%</span></label>
            <input id="ea-am-luong" type="range" min="0" max="100" step="5" value="${c.amLuong}" style="width:100%;accent-color:#C2410C">
          </div>
          <div style="font-size:12px;color:#57534E">Âm không phát khi tab đang ẩn. Bấm ▶ để nghe thử (kể cả khi đang tắt).</div>
          <div>${dong}</div>
        </div>
        <div class="ea-am-chan">
          <button type="button" class="ea-am-nut" data-tatca style="background:#F5F5F4;color:#1C1917">✅ Bật tất cả</button>
          <button type="button" class="ea-am-nut" data-ngehet style="background:#F5F5F4;color:#1C1917">▶ Nghe lần lượt</button>
          <span style="flex:1"></span>
          <button type="button" class="ea-am-nut" data-dong style="background:#C2410C;color:#fff">Xong</button>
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
    const nut = document.getElementById('ea-btn-loa');
    if (!nut) return;
    const bat = gdDocCaiDatAm().bat;
    nut.textContent = bat ? '🔊' : '🔇';
    nut.title = bat ? 'Âm thanh đang bật — bấm để tắt' : 'Âm thanh đang tắt — bấm để bật';
  }
  function gdGanNutAmThanh() {
    const loa = document.getElementById('ea-btn-loa');
    const caiDat = document.getElementById('ea-btn-am');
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

  // Cho "ms" mili giay. Dung DONG THOI 2 co che de chac chan luon ket thuc:
  //   - setTimeout (ban goc lay tu iframe)
  //   - setInterval tu kiem tra dong ho (phong khi setTimeout van bi vo hieu hoa)
  // Cai nao xong truoc thi ket thuc, cai con lai bi huy. Day la ham then chot: neu no treo
  // thi CA vong lap tai anh dung hinh, va truoc day da tung xay ra dung nhu vay.
  function cho(ms) {
    return new Promise((resolve) => {
      const hetHan = Date.now() + ms;
      let xong = false;
      let hen = null;
      let dongHo = null;

      const ketThuc = () => {
        if (xong) return;
        xong = true;
        if (hen !== null) HEN_GIO.clearTimeout(hen);
        if (dongHo !== null) HEN_GIO.clearInterval(dongHo);
        resolve();
      };

      hen = HEN_GIO.setTimeout(ketThuc, ms);
      dongHo = HEN_GIO.setInterval(() => {
        if (Date.now() >= hetHan) ketThuc();
      }, Math.max(50, Math.min(ms, 250)));
    });
  }

  // v9.98: nghi ngau nhien QUANH muc trung binh ms (+-25%) cho cac nhip giua 2 thao tac tren trang (bam, dien o, mo hop
  // thoai...): tong thoi gian nhu cu (toc do khong doi) nhung khoang cach khong con deu tung ms nhu may. Cac vong cho/kiem tra
  // dieu kien van dung cho() binh thuong.
  function choNhip(ms, doLech = 0.25) {
    return cho(Math.max(0, Math.round(ms * (1 - doLech + Math.random() * 2 * doLech))));
  }

  // Boc 1 promise trong dong ho rieng: neu qua "ms" ma promise chua xong (chua resolve/reject),
  // TU DAY reject bang loi timeout, khong can biet ben trong promise co bao gio phan hoi hay khong.
  // Dung khi goi cac API cua tien ich (GM_download...) co the treo vinh vien vi ly do ngoai tam
  // kiem soat cua trang (vi du: hop thoai Save As goc cua he dieu hanh dang cho nguoi dung).
  // Dung chinh cho() lam dong ho dem nguoc, de thua huong luon co che 2 lop cua no
  // (neu chi dung setTimeout thi khi setTimeout bi vo hieu, timeout nay cung khong bao gio chay).
  function voiThoiHan(promise, ms, thongDiepTimeout) {
    return new Promise((resolve, reject) => {
      let daXong = false;

      cho(ms).then(() => {
        if (daXong) return;
        daXong = true;
        reject(new Error(thongDiepTimeout || `Hết ${ms}ms mà không có phản hồi`));
      });

      promise.then(
        (giaTri) => {
          if (daXong) return;
          daXong = true;
          resolve(giaTri);
        },
        (loi) => {
          if (daXong) return;
          daXong = true;
          reject(loi);
        }
      );
    });
  }

  function timTheoChuHienThi(danhSachThe, chu) {
    return [...document.querySelectorAll(danhSachThe)].find(
      (el) => el.textContent.trim().toLowerCase() === chu.toLowerCase() && el.children.length === 0
    );
  }

  // Goi ham "hamTim" lien tuc cho toi khi no tra ve mot gia tri that (phan tu tim duoc),
  // hoac het thoi gian cho. Dung de doi menu / hop thoai cua Etsy hien ra.
  function doiPhanTu(hamTim, thoiGianToiDa = 5000, buoc = 150) {
    return new Promise((resolve) => {
      const batDau = Date.now();
      (function thu() {
        let ketQua = null;
        try {
          ketQua = hamTim();
        } catch (e) {
          ketQua = null;
        }
        if (ketQua) return resolve(ketQua);
        if (Date.now() - batDau >= thoiGianToiDa) return resolve(null);
        HEN_GIO.setTimeout(thu, buoc);
      })();
    });
  }

  // Doc text cua 1 phan tu nhung GIU LAI xuong dong do the <br> tao ra
  // (phan Instructions cua Etsy dung <br> de xuong dong giua cac vi du)
  function docTextGiuXuongDong(el) {
    if (!el) return '';
    const ban = el.cloneNode(true);
    ban.querySelectorAll('br').forEach((br) => br.replaceWith('\n'));
    return ban.textContent
      .split('\n')
      .map((dong) => dong.trim())
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  // Doc chuoi hien co trong clipboard he thong (dung chung giua cac trinh duyet)
  async function docClipboard() {
    try {
      return await navigator.clipboard.readText();
    } catch (e) {
      hienThongBao('⚠️ Không đọc được Clipboard. Hãy cho phép quyền Clipboard cho trang này.', '#DC2626');
      return '';
    }
  }

  // Bat moi dau ngan cach dang |||CHU_HOA||| — ke ca dau cua phien ban script MOI HON
  // ma ban dang chay chua biet.
  const RE_DAU_NGAN_CACH = /\|\|\|[A-Z_]+\|\|\|/;

  // Neu con sot dau ngan cach trong mot gia tri thi Clipboard duoc tao boi ban script moi hon:
  // ban nay khong hieu dau do nen da nuot ca cum vao lam gia tri. Cat bo tu cho do tro di,
  // vi tha thieu du lieu con hon nhoi chuoi ky thuat "|||PERSO_OPTS|||..." thang vao o cua Etsy.
  let coDauLa = false;
  function catBoDauLa(chuoi, tenTruong) {
    const khop = String(chuoi || '').match(RE_DAU_NGAN_CACH);
    if (!khop) return chuoi;
    coDauLa = true;
    console.warn(
      `[Etsy Auto] Thấy dấu lạ "${khop[0]}" trong ${tenTruong} — Clipboard được tạo bởi bản script ` +
        'mới hơn bản đang chạy ở trang này. Hãy cập nhật script ở đây rồi lấy lại dữ liệu.'
    );
    return chuoi.slice(0, khop.index);
  }

  // Tach chuoi lam 2 phan tai LAN XUAT HIEN DAU TIEN cua dau ngan cach
  function tachMotLan(chuoi, dauNganCach) {
    const viTri = chuoi.indexOf(dauNganCach);
    if (viTri === -1) return [chuoi, null];
    return [chuoi.slice(0, viTri), chuoi.slice(viTri + dauNganCach.length)];
  }

  // Gop tieu de + tag + ca nhan hoa (CO THE NHIEU truong) + danh sach anh thanh 1 chuoi duy nhat
  // de luu vao clipboard. "dsPerso" la mang { nhan, huongDan, loai, cacLuaChon }.
  // v10.5: daTaiXuongMay = goi tao bang Alt+G (anh da tai ve may) -> them truong thu 3 "m" vao moi anh. Ban cu chi doc 2 truong
  // dau nen van dan duoc nhu truoc; ban moi thay "m" thi KHONG upload anh san pham (nguoi dung tu upload tu may), chi anh bang size.
  function taoGoiDuLieu(tieuDe, tagText, dsPerso, danhSachAnh, idNguon, tieuDeGoc, daTaiXuongMay = false) {
    const coId = /^\d+$/.test(String(idNguon || ''));
    const phanNguon = coId ? `${NGAN_CACH_NGUON}${idNguon}${tieuDeGoc && tieuDeGoc !== tieuDe ? NGAN_CACH_GOC + tieuDeGoc : ''}` : '';
    let goi = `${tieuDe || ''}${phanNguon}${NGAN_CACH}${tagText || ''}`;
    if (dsPerso && dsPerso.length) {
      goi += `${NGAN_CACH_PERSO_DS}${JSON.stringify(dsPerso)}`;
    }
    if (danhSachAnh && danhSachAnh.length) {
      // Chi gui URL + co "nghi la bang size" (1/0), KHONG gui nguyen chu alt:
      // alt cua Etsy co the dai ca doan, ma ben nhan chi can biet co bo tick san hay khong.
      const cum = danhSachAnh
        .map((a) => `${a.url}${NGAN_CACH_TRONG_ANH}${laBangSizeCuaAnh(a) ? '1' : '0'}${daTaiXuongMay ? NGAN_CACH_TRONG_ANH + 'm' : ''}`)
        .join(NGAN_CACH_GIUA_ANH);
      goi += `${NGAN_CACH_ANH}${cum}`;
    }
    return goi;
  }

  // Chuan hoa 1 phan tu doc tu JSON cua danh sach ca nhan hoa — phong khi JSON co truong la/thieu
  // (vi du Clipboard bi sua tay, hoac ban ghi la ban tuong lai co them truong moi chua biet).
  function chuanHoaMotTruongPerso(t) {
    return {
      nhan: String((t && t.nhan) || '').trim(),
      huongDan: String((t && t.huongDan) || '').trim(),
      loai: t && t.loai === 'dropdown' ? 'dropdown' : 'text_input',
      cacLuaChon: Array.isArray(t && t.cacLuaChon)
        ? t.cacLuaChon.map((x) => String(x).trim()).filter(Boolean)
        : [],
    };
  }

  // Tach chuoi da luu trong clipboard thanh { tieuDe, tagText, dsPerso, danhSachAnh, dauLa }
  function tachDuLieu(chuoi) {
    const rong = { tieuDe: '', tagText: '', dsPerso: [], danhSachAnh: [], idNguon: '', tieuDeGoc: '' };
    if (!chuoi || !chuoi.includes(NGAN_CACH)) return rong;

    const [phanTieuDe, phanSauTieuDe] = tachMotLan(chuoi, NGAN_CACH);
    const [tieuDe, phanNguonVaGoc] = tachMotLan(phanTieuDe, NGAN_CACH_NGUON);
    const [phanIdNguon, phanTieuDeGoc] = tachMotLan(phanNguonVaGoc || '', NGAN_CACH_GOC);
    const idNguon = /^\d+$/.test(String(phanIdNguon || '').trim()) ? String(phanIdNguon).trim() : '';
    let tagText = phanSauTieuDe || '';

    // Cat phan ANH ra TRUOC TIEN (no nam cuoi goi), de doan URL khong bi nuot vao
    // danh sach ca nhan hoa.
    let danhSachAnh = [];
    const [truocAnh, phanAnh] = tachMotLan(tagText, NGAN_CACH_ANH);
    if (phanAnh !== null) {
      tagText = truocAnh;
      danhSachAnh = phanAnh
        .split(NGAN_CACH_GIUA_ANH)
        .map((muc) => {
          const [url, co, may] = muc.split(NGAN_CACH_TRONG_ANH);
          return { url: (url || '').trim(), bang: co === '1', taiMay: may === 'm' };
        })
        // Bo moi thu khong phai link anh Etsy — khong dua chuoi la vao luong upload
        .filter((a) => RE_LINK_ANH_ETSY.test(a.url));
    }

    let dsPerso = [];
    const [tagThoiMoi, phanPersoDs] = tachMotLan(tagText, NGAN_CACH_PERSO_DS);
    if (phanPersoDs !== null) {
      // Dinh dang MOI (v9.18+): 1 khoi JSON chua CA danh sach nhieu truong.
      tagText = tagThoiMoi;
      try {
        const parsed = JSON.parse(phanPersoDs);
        if (Array.isArray(parsed)) {
          dsPerso = parsed.map(chuanHoaMotTruongPerso).filter((t) => t.nhan);
        }
      } catch (e) {
        console.warn('[Etsy Auto] Không đọc được danh sách cá nhân hoá (JSON lỗi), bỏ qua:', e);
      }
    } else {
      // Du phong: dinh dang CU (truoc v9.18), chi 1 truong duy nhat — de Clipboard tao boi ban
      // script cu hon van dan duoc, khong bi mat trang tay.
      const [tagThoiCu, phanPerso] = tachMotLan(tagText, NGAN_CACH_PERSO_NHAN);
      if (phanPerso !== null) {
        tagText = tagThoiCu;
        const [nhanDrop, phanLuaChon] = tachMotLan(phanPerso, NGAN_CACH_PERSO_LUA_CHON);
        if (phanLuaChon !== null) {
          const nhan = catBoDauLa(nhanDrop, 'nhãn cá nhân hoá').trim();
          const cacLuaChon = phanLuaChon
            .split(NGAN_CACH_GIUA_LUA_CHON)
            .map((x) => catBoDauLa(x, 'lựa chọn').trim())
            .filter(Boolean);
          if (nhan) dsPerso.push({ nhan, huongDan: '', loai: 'dropdown', cacLuaChon });
        } else {
          const [nhan, huongDan] = tachMotLan(phanPerso, NGAN_CACH_PERSO_HUONG_DAN);
          const nhanSach = catBoDauLa(nhan, 'nhãn cá nhân hoá').trim();
          if (nhanSach) {
            dsPerso.push({
              nhan: nhanSach,
              huongDan: catBoDauLa(huongDan || '', 'hướng dẫn cá nhân hoá').trim(),
              loai: 'text_input',
              cacLuaChon: [],
            });
          }
        }
      }
    }

    coDauLa = false;
    const ketQua = {
      tieuDe: catBoDauLa(tieuDe, 'tiêu đề').trim(),
      tagText: catBoDauLa(tagText, 'tag').trim(),
      dsPerso,
      danhSachAnh,
      idNguon,
      tieuDeGoc: phanTieuDeGoc === null ? '' : catBoDauLa(phanTieuDeGoc, 'tiêu đề gốc').trim(),
      daTaiXuongMay: danhSachAnh.some((a) => a.taiMay),
      dauLa: false,
    };
    ketQua.dauLa = coDauLa;
    return ketQua;
  }

  // Ghi chuoi vao clipboard he thong. Thu CA HAI duong (GM_setClipboard va
  // navigator.clipboard.writeText) vi tuy trinh duyet / tuy ban Violentmonkey ma mot trong hai
  // co the im lang khong an gi. Ca hai cung ghi mot chuoi nen khong so xung dot.
  async function ghiClipboard(chuoi) {
    let daGhi = false;

    if (typeof GM_setClipboard === 'function') {
      try {
        GM_setClipboard(chuoi, 'text');
        daGhi = true;
      } catch (e) {
        console.warn('[Etsy Auto] GM_setClipboard lỗi:', e);
      }
    }

    try {
      await navigator.clipboard.writeText(chuoi);
      daGhi = true;
    } catch (e) {
      if (!daGhi) console.warn('[Etsy Auto] navigator.clipboard.writeText lỗi:', e);
    }

    return daGhi;
  }

  // ================== TIM ANH TRONG KHOI "data-carousel-pagination-list" ==================

  // Bat cac link anh thumbnail 75x75 cua Etsy, vi du:
  // https://i.etsystatic.com/66228119/r/il/72db80/8293315887/il_75x75.8293315887_nmw7.jpg
  // Nhom 1 = phan dau (den truoc "75x75"), nhom 2 = phan duoi (tu dau "." sau kich thuoc).
  // Doi "75x75" thanh "fullxfull" la ra link anh full size.
  const RE_ANH_75 = /(https:\/\/i\.etsystatic\.com\/[^\s"'()\\<>]*?il_)75x75(\.[^\s"'()\\<>]*?\.(?:jpg|jpeg|png|gif|webp))/gi;

  // Tim khoi chua danh sach thumbnail cua listing (thuong la <ul data-carousel-pagination-list>)
  function timKhoiCarousel() {
    const cacSelector = [
      '[data-carousel-pagination-list]',
      'ul[data-carousel-pagination-list]',
      '[data-carousel-pagination-list-container]',
      '.carousel-pagination-list',
    ];
    for (const sel of cacSelector) {
      const el = document.querySelector(sel);
      if (el) return el;
    }

    // Du phong: quet moi phan tu, tim phan tu co TEN THUOC TINH chua "carousel-pagination-list"
    for (const el of document.querySelectorAll('*')) {
      for (const attr of el.attributes) {
        if (attr.name.toLowerCase().includes('carousel-pagination-list')) return el;
      }
    }
    return null;
  }

  // Rut cac link anh full size tu 1 doan HTML, giu nguyen thu tu xuat hien va loai trung
  function rutLinkFullSize(html) {
    const daThay = new Set();
    const danhSach = [];
    let ket;
    RE_ANH_75.lastIndex = 0;
    while ((ket = RE_ANH_75.exec(html)) !== null) {
      const urlFull = `${ket[1]}fullxfull${ket[2]}`;
      if (!daThay.has(urlFull)) {
        daThay.add(urlFull);
        danhSach.push(urlFull);
      }
    }
    return danhSach;
  }

  // Rut anh tu khoi carousel, GIU LAI ca chu "alt" cua tung anh.
  // Alt la thu duy nhat tren trang cho biet anh do la anh san pham hay anh bang size
  // ("...size chart", "Sizing guide"...), nen phai lay kem de con tu bo tick khi upload lai.
  // Cach lam: duyet TUNG MUC con (moi thumbnail la 1 <li>) de gan dung alt cho dung link,
  // sau do quet lai ca khoi mot lan de khong bo sot anh nam ngoai cac muc con.
  function rutAnhCoAlt(khoi) {
    const daThay = new Set();
    const danhSach = [];

    const rongTheoId = layKichThuocGocTheoId();
    const them = (url, alt) => {
      if (daThay.has(url)) return;
      daThay.add(url);
      const id = idAnhTuUrl(url);
      danhSach.push({ url, alt: (alt || '').trim(), rong: (id && rongTheoId.get(id)) || 0 });
    };

    const cacMuc = khoi.querySelectorAll('li, [data-carousel-pagination-item]');
    for (const muc of cacMuc) {
      const anh = muc.querySelector('img');
      const alt = anh ? anh.getAttribute('alt') || '' : '';
      for (const url of rutLinkFullSize(muc.outerHTML)) them(url, alt);
    }

    for (const url of rutLinkFullSize(khoi.outerHTML)) them(url, '');

    return danhSach;
  }

  // Lay danh sach anh full size cua listing, moi phan tu la { url, alt }.
  // Uu tien: chi doc trong khoi "data-carousel-pagination-list" (dung 100% anh cua listing,
  // khong dinh anh gia hang / anh shop khac). Neu khong tim thay khoi nay moi quet ca trang.
  function layDanhSachAnhFullSize() {
    const khoi = timKhoiCarousel();

    if (khoi) {
      const danhSach = rutAnhCoAlt(khoi);
      console.log(
        `[Etsy Auto] Tìm thấy khối carousel (<${khoi.tagName.toLowerCase()}>), số ảnh trong khối:`,
        danhSach.length,
        danhSach
      );
      if (danhSach.length > 0) {
        danhDauBangSize(danhSach);
        return { danhSach, nguon: 'carousel' };
      }
      console.warn('[Etsy Auto] Khối carousel không chứa link ảnh 75x75 nào, chuyển sang quét cả trang');
    } else {
      console.warn('[Etsy Auto] KHÔNG tìm thấy khối "data-carousel-pagination-list", chuyển sang quét cả trang');
    }

    // Che do du phong: quet toan bo HTML cua trang (khong biet duoc alt cua tung anh)
    const danhSach = rutLinkFullSize(document.documentElement.outerHTML).map((url) => ({ url, alt: '' }));
    if (BO_ANH_CUOI_KHI_QUET_CA_TRANG && danhSach.length > 0) {
      danhSach.pop();
    }
    console.log('[Etsy Auto] (Dự phòng) Số ảnh full size lấy được khi quét cả trang:', danhSach.length, danhSach);
    return { danhSach, nguon: 'ca_trang' };
  }

  // ================== TAI ANH FULL SIZE (TUNG FILE RIENG - KHONG NEN ZIP) ==================

  // Lay phan duoi file (jpg/png/...) tu url
  function laySoDuoiFile(url) {
    const m = url.match(/\.([a-zA-Z0-9]+)(?:\?.*)?$/);
    return m ? m[1].toLowerCase() : 'jpg';
  }

  function laMimeTheoDuoi(duoi) {
    if (duoi === 'png') return 'image/png';
    if (duoi === 'gif') return 'image/gif';
    if (duoi === 'webp') return 'image/webp';
    return 'image/jpeg';
  }

  // Anh bang size lay tu MAY TINH (thu vien 📐) duoc luu duoi dang "data: URL" (base64) ngay trong
  // thu vien — khong phai link http(s) nen KHONG di qua GM_xmlhttpRequest/@connect nhu anh thuong.
  function laDataUrl(url) {
    return /^data:/i.test(url || '');
  }

  // "data:image/png;base64,...." -> "image/png". Dang tin cay hon laySoDuoiFile() (von doan qua
  // duoi trong URL) vi day la mime THAT do chinh trinh duyet ghi luc doc file.
  function mimeTuDataUrl(url) {
    const m = /^data:([^;,]+)[;,]/.exec(url || '');
    return m ? m[1] : '';
  }

  function duoiTheoMime(mime) {
    if (mime === 'image/png') return 'png';
    if (mime === 'image/gif') return 'gif';
    if (mime === 'image/webp') return 'webp';
    return 'jpg';
  }

  // Doc bytes tu 1 data: URL — KHONG can mang, fetch() xu ly data: URL hoan toan o phia trinh
  // duyet (khong phai request that), nen dung duoc luon ca khi @connect chua cap quyen domain nao.
  async function duLieuTuDataUrl(url) {
    const res = await fetch(url);
    return await res.arrayBuffer();
  }

  // Lam sach ten file (bo cac ky tu khong hop le tren Windows/Mac)
  function lamSachTenFile(ten) {
    // v9.63: bo ca dau "\" va ky tu dieu khien (Windows cam), va dau cham / khoang trang o CUOI ten
    // (Windows tu cat -> "Abc." thanh "Abc", co the trung file khac)
    return (ten || 'etsy-images')
      .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 100)
      .replace(/[.\s]+$/, '') || 'etsy-images';
  }

  // Tai THANG tu URL goc bang GM_download (khong tu fetch du lieu truoc).
  // Van la request do TIEN ICH thuc hien (khong phai trang web) nen uBlock/AdBlock khong loc duoc,
  // nhung dung lam PHUONG AN DU PHONG (khong phai mac dinh) vi it duoc kiem chung hon voi CDN cua
  // Etsy so voi duong "fetch bytes roi GM_download tu blob" - xem luuAnhXuongMay() de biet thu tu uu tien.
  function taiBangGmDownloadTuUrl(url, tenFile) {
    return new Promise((resolve, reject) => {
      if (typeof GM_download !== 'function') {
        reject(new Error('GM_download không khả dụng'));
        return;
      }
      let daXong = false;
      GM_download({
        url,
        name: tenFile,
        saveAs: false,
        timeout: 60000,
        onload: () => {
          if (daXong) return;
          daXong = true;
          resolve('gm_download_url');
        },
        onerror: (loi) => {
          if (daXong) return;
          daXong = true;
          reject(new Error('GM_download (URL) báo lỗi: ' + JSON.stringify(loi)));
        },
        ontimeout: () => {
          if (daXong) return;
          daXong = true;
          reject(new Error('GM_download (URL) timeout'));
        },
      });
    });
  }

  // Tai 1 anh ve dang ArrayBuffer (dung GM_xmlhttpRequest de tranh loi CORS,
  // va cung de request KHONG di qua trang web nen khong bi adblock loc)
  //
  // v9.93: THAY "tong 12 giay" bang "KHONG NHAN THEM DU LIEU": truoc day moi lan tai bi cat sau dung 12s du anh dang
  // ve deu (anh full size vai MB qua mang cham / proxy, lai 4 anh tai cung luc chia nhau bang thong) -> lan nao cung
  // "treo 12s" roi tai lai tu dau, khong bao gio xong. Hon nua request cu KHONG bi huy khi het gio nen cac request "ma"
  // van chiem bang thong trong luc lan thu lai da chay (cang thu lai cang cham). Gio:
  //   - doi tien do bang onprogress: con nhan du lieu la KHONG cat, chi cat khi THOI_GIAN_DUNG_DU_LIEU_TAI_ANH khong
  //     co them byte nao (tinh ca luc cho byte dau tien) -> tai that su treo thi bao som, tai cham ma van chay thi cho;
  //   - tran tong TONG_THOI_GIAN_TOI_DA_TAI_ANH de khong bao gio cho vo han;
  //   - het gio thi GOI abort() huy han request (khong de chay ngam), roi moi tinh toi lan thu lai.
  // Dong ho dung HEN_GIO (khong bi tab an lam cham) nhu cac cho khac, khong dung chung timeout cua GM_xmlhttpRequest
  // vi no co the khong bao gio goi lai khi ket noi treo truoc luc bat dau.
  const THOI_GIAN_DUNG_DU_LIEU_TAI_ANH = 20000;
  // v10.1: cho BYTE DAU TIEN lau hon (mo ket noi qua proxy cham, CDN tao co anh lan dau...); da bat dau nhan ma dung 20s moi cat.
  const THOI_GIAN_CHO_BYTE_DAU_TAI_ANH = 40000;
  // v9.99: 120s -> 300s. Mang/proxy cham (1 anh full size ~40s khi tai MOT MINH, 4 anh cung luc ~160s/anh) thi 120s cat
  // ngang ca 4 anh du van dang nhan du lieu deu -> khong anh nao xong. Treo that da co THOI_GIAN_DUNG_DU_LIEU_TAI_ANH bat.
  const TONG_THOI_GIAN_TOI_DA_TAI_ANH = 300000;

  function taiMotAnh(url) {
    return new Promise((resolve, reject) => {
      if (typeof GM_xmlhttpRequest !== 'function') {
        reject(new Error('Thiếu quyền GM_xmlhttpRequest (kiểm tra lại @grant trong script)'));
        return;
      }
      let daXong = false;
      let yeuCau = null;
      let henDung = null;
      let henTong = null;
      const ketThuc = (hanhDong, giaTri) => {
        if (daXong) return;
        daXong = true;
        HEN_GIO.clearTimeout(henDung);
        HEN_GIO.clearTimeout(henTong);
        hanhDong(giaTri);
      };
      const huyVaBao = (thongDiep) => {
        if (daXong) return;
        try {
          if (yeuCau && typeof yeuCau.abort === 'function') yeuCau.abort(); // khong de request chay ngam chiem bang thong
        } catch (e) {
          /* khong huy duoc thi thoi */
        }
        ketThuc(reject, new Error(thongDiep));
      };
      // v10.1: dem so byte da nhan de log phan biet "chua nhan byte nao" (ket noi khong mo duoc) voi "dang tai thi dung".
      let daNhan = 0;
      const moTaDaNhan = () => (daNhan > 0 ? `đã nhận ${Math.round(daNhan / 1024)} KB rồi dừng` : 'chưa nhận byte nào');
      const datHenDung = () => {
        HEN_GIO.clearTimeout(henDung);
        const ms = daNhan > 0 ? THOI_GIAN_DUNG_DU_LIEU_TAI_ANH : THOI_GIAN_CHO_BYTE_DAU_TAI_ANH;
        henDung = HEN_GIO.setTimeout(
          () => huyVaBao(`GM_xmlhttpRequest không phản hồi sau ${ms / 1000}s (không nhận thêm dữ liệu, ${moTaDaNhan()}): ${url}`),
          ms
        );
      };
      henTong = HEN_GIO.setTimeout(
        () => huyVaBao(`GM_xmlhttpRequest không phản hồi sau ${TONG_THOI_GIAN_TOI_DA_TAI_ANH / 1000}s (quá tổng thời gian tối đa, ${moTaDaNhan()}): ${url}`),
        TONG_THOI_GIAN_TOI_DA_TAI_ANH
      );
      datHenDung();
      yeuCau = GM_xmlhttpRequest({
        method: 'GET',
        url,
        responseType: 'arraybuffer',
        timeout: TONG_THOI_GIAN_TOI_DA_TAI_ANH,
        onprogress: (e) => {
          if (daXong) return;
          const loaded = e && Number(e.loaded);
          if (Number.isFinite(loaded) && loaded > 0) {
            if (loaded <= daNhan) return; // khong co byte moi -> khong tinh la con chay
            daNhan = loaded;
          }
          datHenDung(); // con nhan du lieu -> chua treo
        },
        onload: (res) => {
          if (res.status >= 200 && res.status < 300) {
            ketThuc(resolve, res.response);
          } else {
            ketThuc(reject, new Error(`Lỗi tải ảnh (mã ${res.status}): ${url}`));
          }
        },
        onerror: () => ketThuc(reject, new Error(`Không tải được ảnh: ${url}`)),
        ontimeout: () => ketThuc(reject, new Error(`Hết thời gian chờ khi tải ảnh: ${url}`)),
      });
    });
  }

  // Thu tai 1 anh, neu loi thi thu lai them vai lan truoc khi bo cuoc.
  // MOI LAN THU deu boc trong voiThoiHan() rieng: option "timeout" cua GM_xmlhttpRequest
  // co the KHONG duoc goi lai (giong y het van de gap voi GM_download) neu ket noi bi treo
  // truoc khi request thuc su bat dau (vi du: bi trinh duyet/tien ich chan ngam khi goi lien
  // tiep nhieu request cheo goc toi cung 1 CDN). Khong co dong ho rieng nay thi ca vong lap tai
  // anh se dung hinh vinh vien tu ngay o BUOC LAY DU LIEU, truoc ca khi cham toi GM_download.
  // "baoDangThuLai" (tuy chon): goi moi khi PHAI thu lai (mang cham/CDN treo), de noi goi hien
  // popup cho nguoi dung biet — truoc day chi co console.warn (F12), nen luc mang cham nguoi dung
  // chi thay toast tien do dung im khong nhuc nhich, tuong nhu script bi treo that.
  // "truocKhiThuLai" (tuy chon, v9.99): async, goi ngay truoc moi lan thu lai (sau khi da doi) — taiCacAnhSongSong dung de
  // tra "luot tai" roi xep hang lai theo han muc luong da GIAM, thay vi ca 4 anh cung thu lai mot luc.
  async function taiMotAnhVoiRetry(url, soLanThuLai = 2, baoDangThuLai, truocKhiThuLai) {
    let loiCuoi;
    for (let lan = 0; lan <= soLanThuLai; lan++) {
      try {
        return await taiMotAnh(url); // tu canh gio (khong nhan them du lieu) va tu huy request khi het gio — xem taiMotAnh()
      } catch (loi) {
        loiCuoi = loi;
        // v10.0: Etsy tra loi 4xx (vd 404 anh khong co co do) thi thu lai cung vo ich -> bao loi ngay (429 van thu lai).
        if (/Lỗi tải ảnh \(mã 4(?!29)\d\d\)/.test(loi.message)) throw loi;
        if (lan < soLanThuLai) {
          // Doi CANG LUC CANG LAU giua cac lan thu (800ms, 2000ms, ...) thay vi co dinh 800ms —
          // neu nguyen nhan treo la bi chan ngam do goi qua nhieu request lien tiep toi cung 1
          // CDN (rat de xay ra khi thu di thu lai cung 1 listing nhieu lan trong thoi gian ngan
          // luc debug), doi lau hon giup tang co hoi CDN/tien ich da het "nguoi lanh" roi cho qua.
          const doiMs = 800 * (lan + 1) ** 2;
          console.warn(
            `[Etsy Auto] Lỗi/treo khi tải ảnh, thử lại lần ${lan + 1}/${soLanThuLai} (đợi ${doiMs}ms):`,
            url, loi.message
          );
          if (typeof baoDangThuLai === 'function') baoDangThuLai(lan + 1, soLanThuLai);
          await cho(doiMs);
          if (typeof truocKhiThuLai === 'function') await truocKhiThuLai();
        }
      }
    }
    throw loiCuoi;
  }

  // Da co san du lieu anh (blob) -> nho GM_download luu xuong may.
  // Day la CACH MAC DINH (uu tien nhat) trong luuAnhXuongMay(), giong het cach ban script goc 4.8
  // da dung va chay on dinh: fetch bytes qua GM_xmlhttpRequest roi moi GM_download tu blob.
  function taiBangGmDownloadTuBlob(blob, tenFile) {
    return new Promise((resolve, reject) => {
      if (typeof GM_download !== 'function') {
        reject(new Error('GM_download không khả dụng'));
        return;
      }
      const urlTaiVe = URL.createObjectURL(blob);
      GM_download({
        url: urlTaiVe,
        name: tenFile,
        saveAs: false,
        onload: () => {
          HEN_GIO.setTimeout(() => URL.revokeObjectURL(urlTaiVe), 5000);
          resolve('gm_download_blob');
        },
        onerror: (loi) => {
          HEN_GIO.setTimeout(() => URL.revokeObjectURL(urlTaiVe), 5000);
          reject(new Error('GM_download (blob) báo lỗi: ' + JSON.stringify(loi)));
        },
        ontimeout: () => {
          HEN_GIO.setTimeout(() => URL.revokeObjectURL(urlTaiVe), 5000);
          reject(new Error('GM_download (blob) timeout'));
        },
      });
    });
  }

  // CACH 3 (cuoi cung): the <a download> chay ngay trong trang.
  // Day la cach DE bi trinh duyet chan nhat khi tai nhieu file lien tiep
  // (popup "This site wants to download multiple files"), nen chi dung khi 2 cach tren that bai.
  function taiBangTheA(blob, tenFile) {
    return new Promise((resolve, reject) => {
      try {
        const urlTaiVe = URL.createObjectURL(blob);
        const theA = document.createElement('a');
        theA.href = urlTaiVe;
        theA.download = tenFile;
        document.body.appendChild(theA);
        theA.click();
        theA.remove();
        HEN_GIO.setTimeout(() => URL.revokeObjectURL(urlTaiVe), 8000);
        resolve('a_tag');
      } catch (loi) {
        reject(loi);
      }
    });
  }

  // Luu 1 anh xuong may. Thu tu uu tien (doi lai so voi ban 5.0-5.5):
  //   1) GM_xmlhttpRequest tu lay du lieu anh -> GM_download tu BLOB
  //      (dung cach nay lam MAC DINH vi day la cach ban script goc 4.8 da chay on dinh)
  //   2) GM_download tai THANG tu URL goc (nhanh hon nhung it duoc kiem chung hon voi CDN cua Etsy)
  //   3) The <a download> chay ngay trong trang (de bi trinh duyet chan nhat, chi dung khi bi dong)
  // MOI cach qua GM_download deu boc trong voiThoiHan() de khong bao gio treo qua THOI_HAN_MOI_CACH_TAI,
  // du GM_download co goi lai hay khong (vi du: hop thoai he dieu hanh, CDN treo ket noi, v.v.)
  // "baoTreo" (tuy chon) duoc goi khi mot buoc GM_download bi TIMEOUT (khong phai loi khac).
  async function luuAnhXuongMay(url, tenFile, baoTreo) {
    let blob = null;

    // Buoc 1: lay du lieu anh + luu tu blob (uu tien, giong cach ban goc 4.8 da chay on dinh)
    try {
      const duLieu = await taiMotAnhVoiRetry(url, 2, baoTreo);
      const duoi = laySoDuoiFile(url);
      blob = new Blob([duLieu], { type: laMimeTheoDuoi(duoi) });

      return await voiThoiHan(
        taiBangGmDownloadTuBlob(blob, tenFile),
        THOI_HAN_MOI_CACH_TAI,
        'GM_download (blob) không phản hồi sau ' + THOI_HAN_MOI_CACH_TAI / 1000 + 's'
      );
    } catch (loi) {
      console.warn('[Etsy Auto] Lấy dữ liệu / GM_download từ blob thất bại/treo, thử tải thẳng từ URL:', loi.message);
      if (loi.message.includes('không phản hồi sau') && typeof baoTreo === 'function') {
        baoTreo();
      }
    }

    // Buoc 2: du phong - GM_download tai thang tu URL (khong can blob da fetch o buoc 1)
    try {
      return await voiThoiHan(
        taiBangGmDownloadTuUrl(url, tenFile),
        THOI_HAN_MOI_CACH_TAI,
        'GM_download (URL) không phản hồi sau ' + THOI_HAN_MOI_CACH_TAI / 1000 + 's'
      );
    } catch (loi) {
      console.warn('[Etsy Auto] GM_download từ URL cũng thất bại/treo:', loi.message);
      if (loi.message.includes('không phản hồi sau') && typeof baoTreo === 'function') {
        baoTreo();
      }
    }

    // Buoc 3 (cuoi cung): the <a download> - CHI dung duoc neu buoc 1 da fetch thanh cong du lieu.
    // Neu ca viec fetch du lieu cung that bai thi khong co gi de dan qua the <a> -> bao loi anh nay.
    if (blob) {
      console.warn('[Etsy Auto] Thử phương án cuối: thẻ <a download>');
      return taiBangTheA(blob, tenFile);
    }
    throw new Error('Cả 3 cách tải đều thất bại/treo (không lấy được dữ liệu ảnh)');
  }

  // Tai TUNG anh full size mot, luu thanh file rieng le xuong may (KHONG nen zip)
  // "ketQuaAnhCoSan" (tuy chon) de dung lai ket qua da quet o noi goi, khong quet lai trang lan nua.
  async function taiTungAnhRieng(tieuDe, ketQuaAnhCoSan) {
    const { danhSach: danhSachGoc, nguon } = ketQuaAnhCoSan || layDanhSachAnhFullSize();

    // Bo qua ngay tu dau nhung anh nghi la bang size (cung dieu kien "tu bo tick san" o buoc
    // upload — xem laAnhBangSize()), vi day la tai xuong may nen khong co buoc chon lai nhu
    // bang chon anh upload — bo hang truoc, chu khong bo tick de nguoi dung tu chon.
    const danhSachUrl = danhSachGoc.filter((a) => !laBangSizeCuaAnh(a));
    const soBoQuaBangSize = danhSachGoc.length - danhSachUrl.length;

    if (danhSachUrl.length === 0) {
      hienThongBao(
        soBoQuaBangSize > 0
          ? '⚠️ Chỉ tìm thấy ảnh nghi là bảng size — không còn ảnh nào để tải'
          : '⚠️ Không tìm thấy ảnh nào trên trang này',
        '#DC2626'
      );
      return;
    }

    if (nguon === 'ca_trang') {
      hienThongBao('⚠️ Không thấy khối carousel ảnh, đang quét cả trang (có thể dính ảnh thừa)', '#F59E0B');
      await cho(1200);
    }

    const ghiChuBoQua = soBoQuaBangSize > 0 ? ` (đã bỏ qua ${soBoQuaBangSize} ảnh bảng size)` : '';
    hienThongBao(`⏳ Đang tải ${danhSachUrl.length} ảnh (từng file riêng)${ghiChuBoQua}...`, '#2563EB');

    const tenGoc = lamSachTenFile(tieuDe);
    let soLuongThanhCong = 0;
    const danhSachLoi = [];

    // Chi hien canh bao ve viec tai bi treo DUNG 1 LAN cho ca lo anh,
    // tranh spam toast neu nhieu anh lien tiep cung gap.
    let daCanhBaoTreo = false;
    const baoTreo = () => {
      if (daCanhBaoTreo) return;
      daCanhBaoTreo = true;
      hienThongBao('⚠️ Một bước tải bị treo quá lâu, script đang tự chuyển sang cách khác...', '#F59E0B');
    };

    for (let i = 0; i < danhSachUrl.length; i++) {
      const url = danhSachUrl[i].url;
      const soThuTu = String(i + 1).padStart(2, '0');
      try {
        const duoi = laySoDuoiFile(url);
        const tenFile = `${tenGoc} - ${soThuTu}.${duoi}`;
        const cachTai = await luuAnhXuongMay(url, tenFile, baoTreo);
        soLuongThanhCong++;
        console.log(`[Etsy Auto] Đã lưu ảnh ${soThuTu} (${cachTai}):`, tenFile);
        hienThongBao(`⏳ Đã tải ${soLuongThanhCong}/${danhSachUrl.length} ảnh...`, '#2563EB');
      } catch (loi) {
        console.error(`[Etsy Auto] Lỗi ở ảnh ${soThuTu}:`, url, loi);
        danhSachLoi.push(soThuTu);
      }
      // Cho 1 chut giua cac lan tai de trinh duyet khong chan bot cac ban tai lien tuc
      await cho(KHOANG_CACH_GIUA_CAC_LAN_TAI);
    }

    if (soLuongThanhCong === 0) {
      hienThongBao('❌ Không tải được ảnh nào. Xem Console (F12) để biết chi tiết lỗi.', '#DC2626');
      return;
    }

    if (danhSachLoi.length > 0) {
      hienThongBao(
        `⚠️ Đã tải ${soLuongThanhCong}/${danhSachUrl.length} ảnh${ghiChuBoQua}. Lỗi ảnh số: ${danhSachLoi.join(', ')}`,
        '#F59E0B'
      );
    } else {
      hienThongBao(
        `✅ Đã tải xong tất cả ${soLuongThanhCong} ảnh (file riêng lẻ, không nén zip)${ghiChuBoQua}`,
        '#16A34A'
      );
    }

  }

  // ================== BUOC 1: LAY DU LIEU (chay tren trang nguon) ==================

  function layTieuDe() {
    const cacSelector = [
      'h1[data-buy-box-listing-title="true"]',
      'h1[data-listing-id-title]',
      'h1[itemprop="name"]',
      'main h1',
      'h1',
    ];
    for (const sel of cacSelector) {
      const h1 = document.querySelector(sel);
      if (h1 && h1.textContent.trim()) {
        return h1.textContent.trim();
      }
    }
    return null;
  }

  // Lay MOT truong ca nhan hoa tu 1 phan tu <li id="perso-field-xxxx" data-field-type="...">.
  // Trong Elements, moi truong co dang:
  //   <li id="perso-field-xxxx" data-field-type="text_input">
  //     <label data-label-translation="Please write the Pokemon character you'd like">
  //        <span data-label>Please write the Pokemon character you'd like</span>
  //     <div data-selector="perso-text-field-content">
  //        <p data-instructions>Examples:<br>• Pikachu<br>• Eevee ...</p>
  // (hoac data-field-type="dropdown" kem <select id="perso-dropdown-xxxx">)
  // -> lay chu trong [data-label] va [data-instructions]/<select>
  function docMotTruongCaNhanHoa(oField) {
    let nhan = docTextGiuXuongDong(oField.querySelector('[data-label]'));
    if (!nhan) {
      const elDich = oField.querySelector('[data-label-translation]');
      if (elDich) nhan = (elDich.getAttribute('data-label-translation') || '').trim();
    }

    // Phan biet 2 kieu o ca nhan hoa. Uu tien doc data-field-type tren chinh <li>,
    // neu khong co thi cu thay <select> la biet day la kieu chon tu danh sach.
    const loaiField = oField.getAttribute('data-field-type') || '';
    const oChon = oField.querySelector('select[id^="perso-dropdown-"], select[id*="perso-dropdown" i]');

    if (loaiField === 'dropdown' || oChon) {
      let cacLuaChon = [];
      if (oChon) {
        // Bo dong "Select an option": no la placeholder (value rong / disabled), khong phai lua chon that
        cacLuaChon = [...oChon.options]
          .filter((o) => o.value && !o.disabled)
          .map((o) => o.textContent.trim())
          .filter(Boolean)
          .slice(0, GIOI_HAN_LUA_CHON);
      }
      return { nhan, huongDan: '', loai: 'dropdown', cacLuaChon };
    }

    const huongDan = docTextGiuXuongDong(oField.querySelector('[data-instructions]'));
    return { nhan, huongDan, loai: 'text_input', cacLuaChon: [] };
  }

  // Lay TAT CA o "Add personalization" tren trang nguon — 1 listing co the co NHIEU truong cung
  // luc (vi du "Character" + "Text under Design" + "Text Color"), moi truong la 1
  // <li id="perso-field-xxxx"> rieng. Truoc day chi lay dung truong DAU TIEN tim thay, nen listing
  // co tu 2 truong tro len bi thieu mat cac truong con lai khi dan sang trang dich.
  //
  // CHI dung selector rieng cua khu vuc ca nhan hoa (id bat dau "perso-field-").
  // Tuyet doi KHONG dung selector chung nhu [data-label] lam du phong: cac o chon bien the
  // (Style and Size, Color...) cua listing binh thuong cung dung data-label, se bi hieu nham
  // thanh o ca nhan hoa.
  function layTatCaCaNhanHoa() {
    const cacO = [...document.querySelectorAll('li[id^="perso-field-"]')];

    if (cacO.length) {
      const ketQua = cacO.map(docMotTruongCaNhanHoa).filter((t) => t.nhan || t.huongDan || t.cacLuaChon.length);
      console.log(`[Etsy Auto] Tìm thấy ${ketQua.length} trường cá nhân hoá:`, ketQua);
      return ketQua;
    }

    // Du phong: mot so cau truc trang co the khong bao cac truong trong <li id="perso-field-...">
    // — thu tim 1 khu vuc ca nhan hoa rong hon va doc DUNG 1 truong (hanh vi truoc khi ho tro
    // nhieu truong), con hon la bo qua hoan toan.
    const cacSelectorVung = [
      '#enhanced-perso-content',
      '[data-appears-component-name="personalization"]',
      '[data-selector="perso-text-field-content"]',
    ];
    let vung = null;
    for (const sel of cacSelectorVung) {
      vung = document.querySelector(sel);
      if (vung) break;
    }
    if (!vung) {
      console.log('[Etsy Auto] Listing này KHÔNG có "Add personalization" — bỏ qua phần cá nhân hoá');
      return [];
    }
    const dungLaVungPerso = !!vung.querySelector('[id^="perso-input-"], [data-instructions]');
    if (!dungLaVungPerso) {
      console.log('[Etsy Auto] Có khối cá nhân hoá nhưng rỗng — bỏ qua phần cá nhân hoá');
      return [];
    }
    const t = docMotTruongCaNhanHoa(vung);
    if (!t.nhan && !t.huongDan && !t.cacLuaChon.length) {
      console.warn('[Etsy Auto] Thấy khu vực cá nhân hoá nhưng không đọc được data-label / data-instructions');
      return [];
    }
    console.log('[Etsy Auto] Tìm thấy 1 trường cá nhân hoá (cấu trúc dự phòng):', t);
    return [t];
  }

  // ================== LAY TAG QUA ETSY OPEN API v3 ==================

  // Trang listing cua Etsy KHONG he chua tag trong HTML (Etsy da bo hien thi tag cong khai
  // tu lau). Cach chinh thong duy nhat de lay tag cua bat ky listing nao la goi Etsy Open API v3:
  //   GET https://openapi.etsy.com/v3/application/listings/{listing_id}   (header: x-api-key)
  // Day la endpoint cap ung dung: chi can khoa xac thuc, KHONG can OAuth, khong can dang nhap.
  //
  // LUU Y QUAN TRONG ve gia tri dat vao header x-api-key:
  // App cua Etsy cho 2 gia tri — "Keystring" va "Shared secret". Tai lieu bao chi can Keystring,
  // nhung mot so app doi CA HAI trong CUNG 1 header, noi bang dau hai cham:
  //     x-api-key: <keystring>:<shared secret>
  // Bang chung tu 2 thong bao loi cua chinh Etsy khi thu tung gia tri rieng le:
  //   - Gui rieng Keystring     -> 403 "Shared secret is required in x-api-key header"
  //     (tuc la header con thieu nua sau)
  //   - Gui rieng Shared secret -> 403 "API key not found or not active, or incorrect shared
  //     secret for API key" (Etsy doc no nhu mot API key nen khong tim thay)
  // Vi khong doan truoc duoc app nao can dang nao, script luu ca 2 gia tri roi thu lan luot cac
  // to hop; to hop nao chay duoc thi nho lai de lan sau goi thang, khoi ton them request.
  const KHOA_LUU_KEYSTRING = 'etsy_api_key'; // giu nguyen ten cu de key da luu truoc do khong mat
  const KHOA_LUU_SHARED_SECRET = 'etsy_shared_secret';
  const KHOA_LUU_UU_TIEN = 'etsy_api_uu_tien'; // ten loai khoa da tung goi thanh cong

  function docGiaTriLuu(ten) {
    try {
      return (typeof GM_getValue === 'function' ? GM_getValue(ten, '') : '') || '';
    } catch (e) {
      console.warn('[Etsy Auto] Không đọc được giá trị đã lưu:', ten, e);
      return '';
    }
  }

  function luuGiaTri(ten, giaTri) {
    try {
      if (typeof GM_setValue === 'function') GM_setValue(ten, giaTri);
      return true;
    } catch (e) {
      console.warn('[Etsy Auto] Không lưu được:', ten, e);
      return false;
    }
  }

  function coKhoaXacThuc() {
    return !!(docGiaTriLuu(KHOA_LUU_KEYSTRING) || docGiaTriLuu(KHOA_LUU_SHARED_SECRET));
  }

  // Danh sach cac to hop se thu, dat to hop tung chay duoc len dau tien
  function layDanhSachKhoaThu() {
    const keystring = docGiaTriLuu(KHOA_LUU_KEYSTRING);
    const secret = docGiaTriLuu(KHOA_LUU_SHARED_SECRET);
    const danhSach = [];

    // Dang ghep dat truoc vi thong bao loi cua Etsy chi thang vao no
    if (keystring && secret) {
      danhSach.push({ ten: 'Keystring:Shared secret', giaTri: `${keystring}:${secret}` });
    }
    if (keystring) danhSach.push({ ten: 'Keystring', giaTri: keystring });
    if (secret) danhSach.push({ ten: 'Shared secret', giaTri: secret });
    // Phong truong hop nguoi dung dan nham thu tu 2 o
    if (keystring && secret) {
      danhSach.push({ ten: 'Shared secret:Keystring', giaTri: `${secret}:${keystring}` });
    }

    // Neu da tung goi thanh cong bang to hop nao thi dua no len dau, khoi thu lai tu dau
    const uuTien = docGiaTriLuu(KHOA_LUU_UU_TIEN);
    const viTri = danhSach.findIndex((k) => k.ten === uuTien);
    if (viTri > 0) danhSach.unshift(danhSach.splice(viTri, 1)[0]);

    return danhSach;
  }

  // Dich ma loi HTTP cua Etsy thanh cau tieng Viet de hieu, kem nguyen van thong bao tu API
  function moTaLoiApi(res) {
    let chiTiet = '';
    try {
      const j = JSON.parse(res.responseText);
      chiTiet = j.error || j.message || '';
    } catch (e) {
      chiTiet = (res.responseText || '').slice(0, 200);
    }
    const them = chiTiet ? ` — ${chiTiet}` : '';

    if (res.status === 401) return `khoá sai hoặc chưa kích hoạt (401)${them}`;
    if (res.status === 403) return `bị từ chối (403)${them}`;
    if (res.status === 404) return `không tìm thấy (404)${them}`;
    if (res.status === 429) return `hết quota, thử lại sau (429)${them}`;
    return `API trả về mã ${res.status}${them}`;
  }

  // ---- Tu gioi han tan suat theo han muc that cua Etsy: 5 QPS va 5.000 request/ngay ----
  //
  // Vi sao phai tu gioi han thay vi cu goi roi de Etsy tu chan:
  //   - Vuot 5 QPS thi Etsy tra 429, request do MAT KHONG — van tinh vao han muc ngay ma khong
  //     lay duoc du lieu gi. Cang goi don cang lang phi.
  //   - Nguoi dung mo NHIEU TAB Etsy cung luc thi moi tab tu ban request cua no; cong lai rat de
  //     vuot 5 QPS. Nen moc thoi gian goi cuoi va bo dem ngay deu luu bang GM_setValue —
  //     day la kho dung chung giua moi tab cua cung mot script, nen cac tab tu dieu phoi lan nhau.
  const GIOI_HAN_QPS = 4; // de bien an toan duoi 5
  const GIOI_HAN_QPD = 5000;
  const KHOA_MOC_GOI_CUOI = 'etsy_api_moc_goi_cuoi';
  const KHOA_DEM_NGAY = 'etsy_api_dem_ngay';

  function ngayHomNay() {
    const d = new Date();
    const hai = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${hai(d.getMonth() + 1)}-${hai(d.getDate())}`;
  }

  function docDemNgay() {
    try {
      const j = JSON.parse(docGiaTriLuu(KHOA_DEM_NGAY) || '{}');
      if (j.ngay !== ngayHomNay()) return { ngay: ngayHomNay(), so: 0 };
      return { ngay: j.ngay, so: j.so || 0 };
    } catch (e) {
      return { ngay: ngayHomNay(), so: 0 };
    }
  }

  function tangDemNgay() {
    const d = docDemNgay();
    d.so += 1;
    luuGiaTri(KHOA_DEM_NGAY, JSON.stringify(d));
    return d.so;
  }

  let hangDoiApi = Promise.resolve();

  // Xep moi request vao mot hang doi: chay lan luot, cach nhau du de khong vuot QPS,
  // va dung han khi da het han muc ngay.
  function xepHangGoiApi(thucHien) {
    const ketQua = hangDoiApi.then(async () => {
      const dem = docDemNgay();
      if (dem.so >= GIOI_HAN_QPD) {
        throw new Error(`đã dùng hết ${GIOI_HAN_QPD} request của hôm nay — chờ sang ngày mới`);
      }

      const cachToiThieu = Math.ceil(1000 / GIOI_HAN_QPS);
      const moc = Number(docGiaTriLuu(KHOA_MOC_GOI_CUOI)) || 0;
      const phaiCho = moc + cachToiThieu - Date.now();
      if (phaiCho > 0) await cho(phaiCho);

      luuGiaTri(KHOA_MOC_GOI_CUOI, String(Date.now()));
      tangDemNgay();
      return thucHien();
    });

    // Mot request hong khong duoc lam dut ca hang doi cho nhung request sau
    hangDoiApi = ketQua.catch(() => {});
    return ketQua;
  }

  // Boc them 1 lop: bi 429 thi nghi roi thu lai, thay vi bao hong ngay. v9.98: thu toi da 3 lan, nghi tang dan
  // (khoang 3s, 6s, 12s, ngau nhien +-25%) thay vi 1 lan 3s co dinh, de khong goi don dap khi Etsy dang chan.
  async function goiApiMotLan(url, khoaXacThuc) {
    for (let lan = 0; ; lan++) {
      try {
        return await xepHangGoiApi(() => thucHienGoiApi(url, khoaXacThuc));
      } catch (loi) {
        if (!/\(429\)/.test(loi.message) || lan >= 3) throw loi;
        const tb = 3000 * Math.pow(2, lan);
        console.warn(`[Etsy Auto] Bị giới hạn tần suất (429), nghỉ khoảng ${tb / 1000} giây rồi thử lại (lần ${lan + 1}/3)`);
        await choNhip(tb);
      }
    }
  }

  function thucHienGoiApi(url, khoaXacThuc) {
    return new Promise((resolve, reject) => {
      if (typeof GM_xmlhttpRequest !== 'function') {
        reject(new Error('Thiếu quyền GM_xmlhttpRequest'));
        return;
      }
      GM_xmlhttpRequest({
        method: 'GET',
        url,
        headers: { 'x-api-key': khoaXacThuc },
        timeout: 15000,
        onload: (res) => {
          if (res.status === 200) {
            try {
              resolve(res.responseText ? JSON.parse(res.responseText) : {});
            } catch (e) {
              reject(new Error('API trả về dữ liệu không đọc được: ' + e.message));
            }
            return;
          }
          reject(new Error(moTaLoiApi(res)));
        },
        onerror: () => reject(new Error('Không gọi được API (kiểm tra @connect / mạng)')),
        ontimeout: () => reject(new Error('API không phản hồi')),
      });
    });
  }

  // Goi API, tu thu lan luot cac khoa da luu. Tra ve { duLieu, tenKhoa } neu thanh cong.
  async function goiApi(url) {
    const cacKhoa = layDanhSachKhoaThu();
    if (cacKhoa.length === 0) throw new Error('chưa nhập Keystring / Shared secret');

    const cacLoi = [];
    for (const khoa of cacKhoa) {
      try {
        const duLieu = await voiThoiHan(
          goiApiMotLan(url, khoa.giaTri),
          THOI_HAN_MOI_CACH_TAI,
          `API Etsy không phản hồi sau ${THOI_HAN_MOI_CACH_TAI / 1000}s`
        );
        console.log(`[Etsy Auto] API OK bằng ${khoa.ten}`);
        luuGiaTri(KHOA_LUU_UU_TIEN, khoa.ten);
        return { duLieu, tenKhoa: khoa.ten };
      } catch (loi) {
        console.warn(`[Etsy Auto] API thất bại với ${khoa.ten}:`, loi.message);
        // Gom loi theo noi dung: nhieu to hop thuong cung mot thong bao, gop lai cho gon
        const daCo = cacLoi.find((x) => x.thongDiep === loi.message);
        if (daCo) daCo.cacTen.push(khoa.ten);
        else cacLoi.push({ thongDiep: loi.message, cacTen: [khoa.ten] });
      }
    }
    throw new Error(cacLoi.map((x) => `${x.cacTen.join(' / ')}: ${x.thongDiep}`).join(' | '));
  }

  // Mo hop thoai nhap / doi khoa, roi kiem tra ngay bang endpoint ping
  async function hoiApiKey() {
    if (typeof GM_setValue !== 'function' || typeof GM_getValue !== 'function') {
      hienThongBao(
        '❌ Thiếu quyền GM_setValue/GM_getValue — mở script trong Violentmonkey và bấm Save lại',
        '#DC2626'
      );
      console.error('[Etsy Auto] Thiếu @grant GM_setValue / GM_getValue');
      return;
    }

    const keystring = prompt(
      'Bước 1/2 — KEYSTRING của app Etsy\n' +
        'Lấy tại: https://www.etsy.com/developers/your-apps\n\n' +
        'Để trống rồi OK nếu muốn bỏ qua / xoá giá trị này.',
      docGiaTriLuu(KHOA_LUU_KEYSTRING)
    );
    if (keystring === null) return; // Cancel -> khong doi gi
    luuGiaTri(KHOA_LUU_KEYSTRING, keystring.trim());

    const secret = prompt(
      'Bước 2/2 — SHARED SECRET của app Etsy\n\n' +
        'Nhiều app Etsy đòi cả 2 giá trị trong cùng header, dạng "keystring:shared secret".\n' +
        'Nhập đủ cả hai để script tự thử các tổ hợp và nhớ lại cái nào chạy được.\n\n' +
        '⚠️ Shared secret là thông tin nhạy cảm, chỉ lưu trên máy bạn, đừng chia sẻ.',
      docGiaTriLuu(KHOA_LUU_SHARED_SECRET)
    );
    if (secret !== null) luuGiaTri(KHOA_LUU_SHARED_SECRET, secret.trim());

    luuGiaTri(KHOA_LUU_UU_TIEN, ''); // nhap lai thi bo ghi nho cu, thu lai tu dau

    if (!coKhoaXacThuc()) {
      hienThongBao('🗑️ Đã xoá khoá API (quay lại lấy tag bằng nút Copy)', '#F59E0B');
      return;
    }

    hienThongBao('⏳ Đang kiểm tra khoá...', '#2563EB');
    try {
      const { tenKhoa } = await goiApi('https://openapi.etsy.com/v3/application/openapi-ping');
      hienThongBao(`✅ Khoá hợp lệ (dùng ${tenKhoa}), đã lưu`, '#16A34A');
    } catch (loi) {
      hienThongBao('❌ Khoá không dùng được — ' + loi.message, '#DC2626');
    }
  }

  // Lay listing id tu duong dan: https://www.etsy.com/listing/4550390920/...
  function layListingId() {
    const khop = location.pathname.match(/\/listing\/(\d+)/);
    return khop ? khop[1] : null;
  }

  // Tra ve { tagText, loi }:
  //   tagText = "tag1, tag2, ..." neu lay duoc
  //   loi     = ly do that bai, de ben ngoai HIEN RA cho nguoi dung thay.
  // KHONG tu hien toast o day: toast tong ket chay ngay sau se ghi de len, khien nguoi dung
  // chi thay dong chung chung "khong lay duoc tag" ma khong bao gio biet nguyen nhan that.
  async function layTagQuaApi() {
    if (typeof GM_getValue !== 'function') {
      return { tagText: '', loi: 'thiếu quyền GM_getValue — mở script trong Violentmonkey rồi bấm Save lại' };
    }
    if (!coKhoaXacThuc()) {
      console.log('[Etsy Auto] Chưa lưu khoá API nên bỏ qua API, dùng nút Copy');
      return { tagText: '', loi: 'chưa nhập khoá API' };
    }

    const listingId = layListingId();
    if (!listingId) {
      return { tagText: '', loi: 'không đọc được listing id từ URL (trang này không phải trang listing?)' };
    }

    try {
      const { duLieu } = await goiApi(`https://openapi.etsy.com/v3/application/listings/${listingId}`);
      const danhSachTag = Array.isArray(duLieu.tags) ? duLieu.tags : [];
      if (danhSachTag.length === 0) {
        return { tagText: '', loi: 'API chạy được nhưng listing này không có tag nào' };
      }
      return { tagText: danhSachTag.join(', '), loi: '' };
    } catch (loi) {
      return { tagText: '', loi: loi.message };
    }
  }

  function timNutCopyTag() {
    const nhan = timTheoChuHienThi('dt, span, div, h2, h3, label', 'tags');
    if (!nhan) return null;

    let khuVuc = nhan.parentElement;
    for (let i = 0; i < 4 && khuVuc; i++) {
      const nutCopy = [...khuVuc.querySelectorAll('button, a, span')].find(
        (el) => el.textContent.trim().toLowerCase() === 'copy'
      );
      if (nutCopy) return nutCopy;
      khuVuc = khuVuc.parentElement;
    }
    return null;
  }

  // Lay tag bang nut "Copy" cua tien ich HeyEtsy (phuong an du phong).
  // Nut nay ghi tag vao clipboard, phai doi no chay xong roi moi doc lai duoc.
  async function layTagQuaNutCopy() {
    const nutCopy = timNutCopyTag();
    if (!nutCopy) return '';

    nutCopy.click();
    await choNhip(400);
    try {
      return (await navigator.clipboard.readText()) || '';
    } catch (e) {
      console.warn('[Etsy Auto] Không đọc được clipboard sau khi bấm Copy:', e);
      return '';
    }
  }

  // Lay tag theo thu tu uu tien:
  //   1) Etsy Open API v3 — chinh thong, chinh xac, khong phu thuoc tien ich nao
  //   2) Nut "Copy" cua HeyEtsy — du phong khi chua nhap API key hoac API loi
  async function layTag() {
    const ketQuaApi = await layTagQuaApi();
    if (ketQuaApi.tagText) return { tagText: ketQuaApi.tagText, nguon: 'API Etsy', loiApi: '' };

    const tagCopy = await layTagQuaNutCopy();
    if (tagCopy) return { tagText: tagCopy, nguon: 'nút Copy', loiApi: ketQuaApi.loi };

    return { tagText: '', nguon: '', loiApi: ketQuaApi.loi };
  }

  // Ham dung chung: lay tieu de + tag, va CHI tai anh full size (tung file rieng) neu coTaiAnh = true
  // tuyChon.tieuDeClaude (v9.76): tieu de do Claude viet lai — dua vao goi thay tieu de goc (tieu de goc di kem de may dich
  // van chon duoc "Ban goc" va ghi dung ten san pham len Sheet)
  async function layVaLuuDuLieu(coTaiAnh = true, tuyChon = {}) {
    gdPhatAm('batDau');
    const tieuDeGoc = layTieuDe() || '';
    const khacGoc = !!tuyChon.tieuDeClaude && tuyChon.tieuDeClaude !== tieuDeGoc; // chon lai ban goc = Alt+C thuong
    const tieuDe = khacGoc ? tuyChon.tieuDeClaude : tieuDeGoc;
    const daLuuTieuDe = !!tieuDe;
    if (daLuuTieuDe) {
      console.log('[Etsy Auto] Tiêu đề lấy được:', tieuDe);
    } else {
      console.warn('[Etsy Auto] KHÔNG tìm thấy tiêu đề trên trang này (kiểm tra lại selector h1)');
    }

    // Lay them (TAT CA) o ca nhan hoa (neu listing co) — dung cho ca Alt+G va Alt+C
    const dsPerso = layTatCaCaNhanHoa();
    const coPerso = dsPerso.length > 0;
    const ghiChuPerso = coPerso ? ` + ${dsPerso.length} cá nhân hoá` : '';

    // Quet anh MOT LAN roi dung chung cho ca 2 viec: tai xuong may va luu lai de trang chinh sua
    // tu upload lai. Ca Alt+G va Alt+C deu luu, nen chi "Chỉ lấy dữ liệu" van upload anh duoc.
    const ketQuaAnh = layDanhSachAnhFullSize();
    luuAnhNguon(tieuDe, ketQuaAnh.danhSach);

    // Chi tai anh full size (tung file rieng) neu coTaiAnh = true (chay nen, khong lien quan clipboard)
    if (coTaiAnh) {
      taiTungAnhRieng(tieuDe, ketQuaAnh).catch((loi) => {
        console.error('[Etsy Auto] Lỗi khi tải ảnh:', loi);
        hienThongBao('❌ Lỗi khi tải ảnh: ' + loi.message, '#DC2626');
      });
    }

    const { tagText, nguon: nguonTag, loiApi } = await layTag();
    if (tagText) {
      console.log(`[Etsy Auto] Tag lấy được (${nguonTag}):`, tagText);
    }

    const ok = await ghiClipboard(
      taoGoiDuLieu(tieuDe, tagText, dsPerso, ketQuaAnh.danhSach, layListingId(), khacGoc ? tieuDeGoc : '', coTaiAnh)
    );
    if (!ok) {
      hienThongBao('❌ Không ghi được vào Clipboard', '#DC2626');
      return;
    }
    // 📋 Danh dau "da lay du lieu" cho listing nguon nay
    if (layListingId()) ghiDanhDau('lay', layListingId());

    const soAnhNho = ketQuaAnh.danhSach.length;
    const ghiChuAnh =
      (coTaiAnh ? ', đang tải ảnh full size' : '') + (soAnhNho ? ` (đã nhớ ${soAnhNho} ảnh để tự upload)` : '');
    const ghiChuNguon = tagText ? ` [${nguonTag}]` : '';
    const ghiChuClaude =
      (khacGoc ? ` · tiêu đề Claude (${tieuDe.length} ký tự, ${cacTuCua(tieuDe).length} từ) — tiêu đề gốc đi kèm` : tuyChon.tieuDeClaude ? ' · dùng tiêu đề gốc' : '') +
      (tuyChon.ghiChuThem ? '\n' + tuyChon.ghiChuThem : '');

    if (daLuuTieuDe && tagText) {
      hienThongBao(`✅ Đã lấy tiêu đề + tag${ghiChuNguon}${ghiChuPerso}${ghiChuAnh}${ghiChuClaude}!`, '#16A34A', 4000, 'xongBuoc');
    } else if (daLuuTieuDe) {
      // Hien DUNG ly do API that bai thay vi doan mo "chua co API key?"
      hienThongBao(
        `⚠️ Đã lấy tiêu đề${ghiChuPerso}${ghiChuAnh}${ghiChuClaude} nhưng KHÔNG lấy được tag — ${loiApi || 'không rõ nguyên nhân, xem Console'}`,
        '#F59E0B'
      );
    } else if (tagText) {
      hienThongBao(`⚠️ Đã lấy tag${ghiChuNguon}${ghiChuPerso}${ghiChuAnh}, nhưng KHÔNG tìm thấy tiêu đề!`, '#DC2626');
    } else {
      hienThongBao('❌ Không tìm thấy tiêu đề/tag trên trang này', '#DC2626');
    }
  }

  // Nut "Lay du lieu + tai anh": co tai anh full size (tung file rieng, khong nen zip)
  function layVaTaiAnh() {
    return layVaLuuDuLieu(true);
  }

  // Nut "Chi lay tieu de + tag": KHONG tai anh
  function chiLayTieuDeVaTag() {
    return layVaLuuDuLieu(false);
  }

  // ================== NHO CLAUDE VIET LAI TIEU DE (v9.76, chay o MAY CHINH, trang listing NGUON) ==================
  // Khong goi API: mo Claude Desktop qua link "claude://claude.ai/new?q=<prompt>" (dien san prompt, nguoi dung xem va gui),
  // con ANH SAN PHAM dau tien duoc dua vao Clipboard dang anh de Ctrl+V gan vao chat (link chi mang duoc chu).
  // Claude tra loi 2-3 phuong an trong app; nguoi dung bam Copy o tieu de ung y, quay lai trang nay bam Alt+Shift+X ->
  // script lay tieu de do, dua vao goi du lieu (tieu de goc di kem) va ghi vao Clipboard nhu Alt+C.
  const TIEN_TO_LINK_CLAUDE = 'claude://claude.ai/new?q=';
  const GIOI_HAN_LINK_CLAUDE = 2000; // Windows co the cat link ngoai ~2.000 ky tu khi chuyen cho ung dung

  // Phan RULE (dung chung: prompt tung lan o che do "chat moi" va noi dung dan vao Project instructions o che do dung chung)
  const RULE_TIEU_DE_CLAUDE = `Give 3 genuinely different options (2 if there is no valid 3rd strategy) and star the best: (1) product type first; (2) design wording first, only if short and not trademarked; (3) season or occasion first, only if the design is made for it.
Rules for every title (Etsy Seller Handbook): max 140 characters, aim for under 15 words (60-110 chars); product noun (shirt, mug...) exactly once, within the first 60 chars; most important feature first; write for buyers, separate phrases with commas; describe only what the photo or original title shows (technique, design, style), never invent material, size or personalization; no repeated words; no subjective words (perfect, beautiful), gift phrases, sale or shipping info, or garment color; keep any brand, character or franchise names that already appear in the original title exactly as written (do not add new ones). Count characters and words with code.
Reply with, per option: one short Vietnamese line (counts + rule used), then the title alone in a \`\`\`text block. End with one line of missing info that would help. Do not write tags.`;

  function taoPromptClaude(tieuDeGoc) {
    return `Rewrite this Etsy listing title. The product photo is attached (paste it into this chat with Ctrl+V before sending).
ORIGINAL TITLE: ${tieuDeGoc}
${RULE_TIEU_DE_CLAUDE}`;
  }

  // Noi dung dan 1 LAN vao Project instructions (hoac tin nhan dau cua chat dung chung): moi lan chi can gui anh co ban tieu de gop o tren
  const HUONG_DAN_PROJECT_CLAUDE = `You write Etsy listing titles. Each time I send a product photo that has a banner on top saying "ORIGINAL TITLE: ..." (the same title may also be in my message). Rewrite that title using the photo.
${RULE_TIEU_DE_CLAUDE}`;

  // Ban rut gon, dung khi link ban day du dai qua gioi han (tieu de goc rat dai / nhieu ky tu co dau)
  function taoPromptClaudeNgan(tieuDeGoc) {
    return `Rewrite this Etsy title using the attached photo (Ctrl+V it first): 3 different options, star the best. ORIGINAL: ${tieuDeGoc}
Rules: max 140 chars, under 15 words, product noun once in the first 60 chars, no repeats, no subjective/gift/sale/shipping words, no garment color; keep brand/character names from the original as written; invent nothing. Per option: one short Vietnamese line, then the title alone in a \`\`\`text block.`;
  }

  // v9.78: DUNG CHUNG 1 Project (hoac 1 chat) cho viec viet tieu de: rule dan 1 lan vao Project instructions, moi lan script
  // chi mo dung Project/chat do + dua anh co BAN TIEU DE GOC ve o tren vao Clipboard (khong phu thuoc link co dien san chu hay
  // khong: tieu de nam ngay trong anh; link van them ?q=<tieu de> phong khi app dien san duoc).
  const KHOA_CAI_DAT_CLAUDE = 'etsy_auto_claude_cai_dat_v1'; // { link } — link Project/chat Claude dung chung

  // Nhan link web hoac link claude://: https://claude.ai/project/<id>, .../chat/<id> va project cua Claude Code
  // (https://claude.ai/code/project/chan_...). Link claude:// duoc ghep theo CHINH duong dan web do ("claude://claude.ai" + duong dan,
  // dung cach Anthropic ghi cho project/chat) -> { loai: 'project'|'chat', duong: 'code/project'|..., id }
  function phanTichLinkClaude(link) {
    const khop = /claude\.ai\/((?:code\/)?(project|chat))\/([A-Za-z0-9_-]{8,})/i.exec(String(link || ''));
    if (!khop) return null;
    const laUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(khop[3]);
    return { loai: khop[2].toLowerCase(), duong: khop[1].toLowerCase(), id: laUuid ? khop[3].toLowerCase() : khop[3] };
  }

  function docCaiDatClaude() {
    const c = docJsonLuu(KHOA_CAI_DAT_CLAUDE, {});
    return { link: String(c.link || '') };
  }

  function taoLinkClaude(tieuDeGoc) {
    const dungChung = phanTichLinkClaude(docCaiDatClaude().link);
    if (dungChung) {
      return `claude://claude.ai/${dungChung.duong}/${dungChung.id}?q=${encodeURIComponent('ORIGINAL TITLE: ' + tieuDeGoc)}`;
    }
    let link = TIEN_TO_LINK_CLAUDE + encodeURIComponent(taoPromptClaude(tieuDeGoc));
    if (link.length > GIOI_HAN_LINK_CLAUDE) link = TIEN_TO_LINK_CLAUDE + encodeURIComponent(taoPromptClaudeNgan(tieuDeGoc));
    return link;
  }

  // Anh san pham DAU TIEN (bo qua anh nghi la bang size), ban 794px la du de Claude nhin thiet ke
  function layUrlAnhDauChoClaude() {
    const { danhSach } = layDanhSachAnhFullSize();
    const anh = danhSach.find((a) => !laBangSizeCuaAnh(a)) || danhSach[0];
    return anh ? linhAnhVuaXem(anh.url) : '';
  }

  // Anh -> PNG -> Clipboard (Clipboard chi nhan anh dang PNG on dinh). Can goi trong luc con "thao tac cua nguoi dung".
  // tieuBanner (v9.78): ve "ORIGINAL TITLE: ..." tren 1 dai trang o phia tren anh (che do Project/chat dung chung, nen anh
  // mang theo tieu de goc, khong can chu dien san trong o chat)
  async function chepAnhVaoClipboard(url, tieuBanner = '') {
    const duLieu = await taiMotAnhVoiRetry(url, 1);
    const bm = await createImageBitmap(new Blob([duLieu]));
    const cv = document.createElement('canvas');
    cv.width = bm.width;
    let caoBanner = 0;
    let cacDong = [];
    const font = (dam) => `${dam ? 'bold ' : ''}${Math.max(18, Math.round(bm.width / 36))}px sans-serif`;
    if (tieuBanner) {
      const ctx0 = cv.getContext('2d');
      const rong = bm.width - 24;
      let dong = 'ORIGINAL TITLE:';
      for (const tu of tieuBanner.split(/\s+/)) {
        const thu = dong ? `${dong} ${tu}` : tu;
        ctx0.font = font(cacDong.length === 0); // dong dau in dam (rong hon) nen do bang dung kieu chu se ve
        if (dong && ctx0.measureText(thu).width > rong) {
          cacDong.push(dong);
          dong = tu;
        } else {
          dong = thu;
        }
      }
      if (dong) cacDong.push(dong);
      const cao1 = Math.round(bm.width / 36) * 1.45;
      caoBanner = Math.round(cacDong.length * cao1 + 20);
    }
    cv.height = bm.height + caoBanner;
    const ctx = cv.getContext('2d');
    if (caoBanner) {
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, cv.width, caoBanner);
      ctx.fillStyle = '#111';
      ctx.textBaseline = 'top';
      const co = Math.round(bm.width / 36);
      cacDong.forEach((d, i) => {
        ctx.font = font(i === 0);
        ctx.fillText(d, 12, 10 + i * co * 1.45);
      });
    }
    ctx.drawImage(bm, 0, caoBanner);
    const png = await new Promise((xong) => cv.toBlob(xong, 'image/png'));
    if (!png) throw new Error('không chuyển được ảnh sang PNG');
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
  }

  function moLinkNgoai(link) {
    const a = document.createElement('a');
    a.href = link;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  // Hop thoai ⚙️: dan link Project/chat Claude dung chung + copy bo rule de dan vao Project instructions
  function moCaiDatClaude() {
    const c = docCaiDatClaude();
    const lop = document.createElement('div');
    lop.style.cssText =
      'position:fixed;inset:0;z-index:1000002;background:rgba(17,24,39,.6);display:flex;align-items:center;justify-content:center;font-family:sans-serif;';
    const nutPhu = 'padding:6px 10px;border:1px solid #D1D5DB;border-radius:6px;background:#fff;cursor:pointer;font-size:12px;';
    lop.innerHTML = `
      <div style="background:#fff;border-radius:12px;padding:16px 18px;width:min(560px,94vw);max-height:90vh;overflow:auto;box-shadow:0 12px 40px rgba(0,0,0,.35);font-size:13px;color:#111827;line-height:1.5;">
        <div style="font-weight:bold;font-size:15px;margin-bottom:6px;">🤖 Claude dùng chung 1 Project / 1 chat để viết tiêu đề</div>
        <div style="color:#374151;margin-bottom:8px;">Để trống = mỗi lần mở 1 chat mới kèm cả bộ rule. Có link = rule dán <b>1 lần</b> vào Project, mỗi lần script mở đúng Project/chat đó và đưa vào Clipboard <b>ảnh có tiêu đề gốc ghi ở trên</b> (chỉ cần Ctrl+V + Enter).</div>
        <ol style="margin:0 0 8px;padding-left:18px;color:#374151;">
          <li>Trong Claude tạo 1 <b>Project</b> (vd "Etsy title"), mục <i>Instructions</i> dán bộ rule — bấm nút bên dưới để copy.</li>
          <li>Mở Project đó trên <b>claude.ai (web)</b>, copy link trên thanh địa chỉ (dạng <code>https://claude.ai/project/…</code>, Project của Claude Code là <code>https://claude.ai/code/project/…</code>; chat thì <code>…/chat/…</code>) dán vào ô dưới.</li>
        </ol>
        <button id="ea-cl-copyrule" style="${nutPhu}">📋 Copy bộ rule (dán vào Project instructions)</button>
        <label style="display:block;font-weight:bold;margin-top:10px;">Link Project / chat dùng chung
          <input id="ea-cl-link" style="width:100%;box-sizing:border-box;padding:6px 8px;border:1px solid #D1D5DB;border-radius:6px;margin-top:3px;font-size:13px;" placeholder="https://claude.ai/project/xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" value="">
        </label>
        <div id="ea-cl-tt" style="margin-top:6px;font-size:12px;color:#374151;white-space:pre-line;"></div>
        <div style="display:flex;justify-content:space-between;gap:8px;margin-top:12px;">
          <button id="ea-cl-thu" style="${nutPhu}">🔗 Thử mở link</button>
          <div style="display:flex;gap:8px;">
            <button id="ea-cl-dong" style="${nutPhu}">Đóng</button>
            <button id="ea-cl-luu" style="padding:6px 14px;border:none;border-radius:6px;background:#7C3AED;color:#fff;font-weight:bold;cursor:pointer;">Lưu</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(lop);
    const $ = (id) => lop.querySelector('#' + id);
    $('ea-cl-link').value = c.link;
    const tt = (chu) => ($('ea-cl-tt').textContent = chu);
    $('ea-cl-copyrule').onclick = async () => tt((await ghiClipboard(HUONG_DAN_PROJECT_CLAUDE)) ? '✅ Đã copy bộ rule — dán vào Project instructions.' : '❌ Không copy được.');
    $('ea-cl-thu').onclick = () => {
      const k = phanTichLinkClaude($('ea-cl-link').value);
      if (!k) return tt('❌ Link chưa đúng dạng https://claude.ai/project/<id>, https://claude.ai/code/project/<id> hoặc https://claude.ai/chat/<id>.');
      moLinkNgoai(`claude://claude.ai/${k.duong}/${k.id}?q=${encodeURIComponent('ORIGINAL TITLE: (thử) — nếu ô chat có sẵn dòng này thì link điền sẵn chữ được')}`);
      tt('Đã mở Claude Desktop. Nếu mở đúng Project/chat thì link dùng được (không mở đúng cũng không sao: khi bấm Alt+X ảnh vẫn nằm trong Clipboard, bạn tự mở Project rồi Ctrl+V); ô chat có sẵn chữ "ORIGINAL TITLE: (thử)…" nghĩa là app còn điền sẵn được chữ, còn trống cũng không sao vì tiêu đề đã nằm trong ảnh.');
    };
    $('ea-cl-dong').onclick = () => lop.remove();
    lop.addEventListener('click', (e) => {
      if (e.target === lop) lop.remove();
    });
    $('ea-cl-luu').onclick = () => {
      const chu = $('ea-cl-link').value.trim();
      if (chu && !phanTichLinkClaude(chu)) return tt('❌ Link chưa đúng dạng https://claude.ai/project/<id>, https://claude.ai/code/project/<id> hoặc https://claude.ai/chat/<id>.');
      luuGiaTri(KHOA_CAI_DAT_CLAUDE, JSON.stringify({ link: chu }));
      lop.remove();
      hienThongBao(chu ? '🤖 Đã lưu — 🤖 sẽ mở Project/chat dùng chung.' : '🤖 Đã xoá — 🤖 mở chat mới mỗi lần.', '#7C3AED');
    };
  }

  // Alt+X: mo Claude Desktop voi prompt + dua anh dau vao Clipboard
  async function nhoClaudeVietLaiTieuDe() {
    const tieuDeGoc = layTieuDe();
    if (!layListingId() || !tieuDeGoc) {
      hienThongBao('🤖 Chỉ dùng được ở trang listing nguồn (cần thấy tiêu đề listing).', '#DC2626');
      return;
    }
    hienThongBao('🤖 Đang chuẩn bị ảnh đầu tiên + prompt cho Claude...', '#2563EB', 0, 'batDau');
    const urlAnh = layUrlAnhDauChoClaude();
    let daCoAnh = false;
    if (urlAnh) {
      try {
        await chepAnhVaoClipboard(urlAnh, phanTichLinkClaude(docCaiDatClaude().link) ? tieuDeGoc : '');
        daCoAnh = true;
      } catch (loi) {
        console.warn('[Etsy Auto] Không copy được ảnh vào Clipboard, tải ảnh về máy:', loi);
        try {
          await luuAnhXuongMay(urlAnh, `${lamSachTenFile(tieuDeGoc)} - claude.${laySoDuoiFile(urlAnh)}`);
        } catch (loi2) {
          console.warn('[Etsy Auto] Cũng không tải được ảnh:', loi2);
        }
      }
    }
    const dungChung = phanTichLinkClaude(docCaiDatClaude().link);
    moLinkNgoai(taoLinkClaude(tieuDeGoc));
    hienThongBao(
      (daCoAnh
        ? dungChung
          ? `🤖 Đã mở ${dungChung.loai === 'project' ? 'Project' : 'chat'} dùng chung. (1) ${dungChung.loai === 'project' ? 'Bấm ô chat mới trong Project, ' : ''}Ctrl+V để dán ảnh (đã có tiêu đề gốc ở trên)  (2) Enter để gửi  (3) bấm Copy ở tiêu đề ưng ý  (4) quay lại tab này, bấm Alt+Shift+X\n(Không mở đúng Project? Tự mở Project rồi Ctrl+V — ảnh đã nằm trong Clipboard.)`
          : '🤖 Claude Desktop đang mở. (1) Ctrl+V để dán ảnh  (2) Enter để gửi  (3) bấm Copy ở tiêu đề ưng ý  (4) quay lại tab này, bấm Alt+Shift+X'
        : '🤖 Claude Desktop đang mở, nhưng KHÔNG copy được ảnh vào Clipboard — ảnh đã tải về thư mục Tải xuống, kéo vào ô chat. Rồi gửi, bấm Copy ở tiêu đề ưng ý, quay lại tab này bấm Alt+Shift+X') +
        '\n(Claude không bật lên? Cho phép trình duyệt mở link "claude://" và kiểm tra đã cài Claude Desktop.)',
      '#7C3AED',
      0
    );
  }

  // Tieu de Claude tra ve -> 1 dong sach: bo khoi code, dau ngoac kep, so thu tu / gach dau dong
  function chuanHoaTieuDeClaude(chuoi) {
    let t = String(chuoi || '').replace(/\r/g, '').trim();
    t = t.replace(/^```[a-z]*\s*\n?/i, '').replace(/\n?```\s*$/, '').trim();
    const cacDong = t.split('\n').map((d) => d.trim()).filter(Boolean);
    if (cacDong.length !== 1) return { ok: false, loi: cacDong.length ? 'Clipboard có nhiều dòng — hãy bấm nút Copy của KHỐI CODE chứa đúng 1 tiêu đề trong câu trả lời của Claude.' : 'Clipboard đang trống.' };
    t = cacDong[0].replace(/^(?:[-*•⭐★]|\d+[.)])\s*/u, '').replace(/^["“”'`]+|["“”'`]+$/g, '').replace(/\s+/g, ' ').trim();
    if (!t) return { ok: false, loi: 'Clipboard đang trống.' };
    if (t.includes('|||')) return { ok: false, loi: 'Clipboard đang là dữ liệu listing, không phải tiêu đề — hãy bấm Copy ở tiêu đề trong câu trả lời của Claude trước.' };
    if (t.length > GIOI_HAN_TIEU_DE) return { ok: false, loi: `Tiêu đề dài ${t.length} ký tự, vượt giới hạn ${GIOI_HAN_TIEU_DE} của Etsy — chọn phương án khác hoặc nhờ Claude rút gọn.` };
    return { ok: true, tieuDe: t };
  }

  // Alt+Shift+X: lay tieu de vua Copy tu Claude, gop vao goi du lieu (nhu Alt+C) de may dich dan
  async function dungTieuDeTuClaude() {
    if (!layListingId()) {
      hienThongBao('📥 Chỉ dùng được ở trang listing nguồn.', '#DC2626');
      return;
    }
    const kq = chuanHoaTieuDeClaude(await docClipboard());
    if (!kq.ok) {
      hienThongBao('📥 ' + kq.loi, '#DC2626', 8000);
      return;
    }
    await layVaLuuDuLieu(false, { tieuDeClaude: kq.tieuDe });
  }

  // ---- Don du lieu cua cac tinh nang da BO (v9.85: Claude API; v9.92: Claude Code + helper + quy tac tren repo) ----
  // Xoa khoi kho RIENG cua script cac khoa / cai dat da luu (neu con) va nhac nguoi dung thu hoi cac khoa tren dich vu goc.
  function donDuLieuTinhNangDaBo() {
    const khoaNhay = [
      ['etsy_auto_claude_api_key_v1', 'API key Claude (Anthropic Console → API keys → Revoke)'],
      ['etsy_auto_github_token_quytac_v2', 'GitHub token của repo quy tắc (GitHub → Settings → Developer settings → Revoke)'],
      ['etsy_auto_github_token_v1', 'GitHub token cũ (v9.81, có thể ghi được repo chứa script)'],
    ];
    const khoaKhac = ['etsy_auto_claude_api_cai_dat_v1', 'etsy_auto_claude_api_thong_ke_v1', 'etsy_auto_terminal_cai_dat_v1', 'etsy_auto_quy_tac_cache_v1'];
    const canThuHoi = [];
    for (const [k, ten] of khoaNhay) {
      if (String(docGiaTriLuu(k) || '').trim()) {
        luuGiaTri(k, '');
        canThuHoi.push(ten);
      }
    }
    khoaKhac.forEach((k) => {
      if (docGiaTriLuu(k)) luuGiaTri(k, '');
    });
    if (canThuHoi.length) {
      hienThongBao(
        '🔐 v9.92: đã bỏ Claude Code / Claude API và xoá khỏi script: ' + canThuHoi.join('; ') + '. Nếu không dùng ở nơi khác, hãy thu hồi (Revoke) các khoá đó. Mã bí mật của helper (nếu từng cài) nằm ở file ~/.etsy-title-helper-token trên máy — xoá file đó.',
        '#B45309',
        0
      );
    }
  }

  // ================== BUOC 2: TU DONG TIM O TIEU DE / O TAG / TAB PHOTO & VIDEO (trang draft) ==================

  function timOTieuDe() {
    let el = document.querySelector(
      '#listing-title-input, input[name="title"], textarea[name="title"], input[id*="title-input" i], textarea[id*="title-input" i]'
    );
    if (el) return el;

    const label = [...document.querySelectorAll('label')].find((l) => {
      const t = l.textContent.trim().toLowerCase();
      return t === 'title' || t === 'add title';
    });
    if (label) {
      const forId = label.getAttribute('for');
      if (forId) {
        el = document.getElementById(forId);
        if (el) return el;
      }
    }

    const nhan = [...document.querySelectorAll('h2, h3, label, span, div')].find(
      (x) => x.children.length === 0 && /^title\s*\*?$/i.test(x.textContent.trim())
    );
    if (nhan) {
      let khuVuc = nhan.parentElement;
      for (let i = 0; i < 4 && khuVuc; i++) {
        const input = khuVuc.querySelector('input[type="text"], textarea');
        if (input) return input;
        khuVuc = khuVuc.parentElement;
      }
    }
    return null;
  }

  function timOTag() {
    const input =
      document.getElementById('listing-tags-input') ||
      document.querySelector('input[id*="tags-input" i], input[placeholder*="Shape, color, style" i]');
    if (!input) return { input: null, nutAdd: null };

    let khuVuc = input.closest('fieldset') || input.parentElement;
    let nutAdd = null;
    for (let i = 0; i < 4 && khuVuc && !nutAdd; i++) {
      nutAdd = [...khuVuc.querySelectorAll('button, a, span')].find(
        (el) => el.textContent.trim().toLowerCase() === 'add'
      );
      khuVuc = khuVuc.parentElement;
    }
    return { input, nutAdd };
  }

  // v9.98: kiem tra nhanh trang tao/sua listing truoc khi dan. Tra ve mo ta loi (dung han), on thi ''.
  function kiemTraGiaoDienTrangSua() {
    const coTieuDe = !!timOTieuDe();
    const coTag = !!timOTag().input;
    if (coTieuDe || coTag) {
      if (!coTieuDe) console.warn('[Etsy Auto] Không thấy ô Tiêu đề (có thể Etsy đã đổi giao diện)');
      if (!coTag) console.warn('[Etsy Auto] Không thấy ô Tag (có thể Etsy đã đổi giao diện)');
      return '';
    }
    const ng = String(document.documentElement.getAttribute('lang') || '').toLowerCase();
    const ngonNgu = ng && !ng.startsWith('en') ? ` Etsy đang để ngôn ngữ "${ng}", hãy đổi sang English.` : '';
    return 'Không thấy ô Tiêu đề lẫn ô Tag nên chưa dán gì. Hãy mở trang tạo/sửa listing (tab Details). ' +
      'Nếu đang đúng trang thì có thể Etsy đã đổi giao diện, báo lại để sửa script.' + ngonNgu;
  }

  // ---- Cac phan tu cua luong "Custom options > Add field > Text box" ----

  // Nut "+ Add field" o muc Custom options
  function timNutAddField() {
    return [...document.querySelectorAll('button')].find(
      (b) => /^\+?\s*add field$/i.test(b.textContent.trim()) && !b.disabled
    );
  }

  // Muc trong menu vua xo ra o phan "Create new" — "Text box" hoac "List of options".
  // Khop CHINH XAC chu hien thi de khong bat nham cac muc "reusable field" phia tren
  // (nhung muc do hay co ten gan giong nhu "Personalization").
  function timMucTaoMoi(tenMuc) {
    const ten = tenMuc.toLowerCase();
    const cacMuc = [...document.querySelectorAll('[role="menuitem"], button.wt-options__item')];
    return cacMuc.find(
      (muc) =>
        muc.getAttribute('aria-disabled') !== 'true' &&
        [...muc.querySelectorAll('*')].some(
          (x) => x.children.length === 0 && x.textContent.trim().toLowerCase() === ten
        )
    );
  }

  // O nhap tung lua chon trong hop thoai "List of options"
  function timOLuaChon() {
    return document.querySelector(
      '#field-personalizationQuestions-options, input[name="label"], [data-testid="personalization-questions-question-options-textarea"]'
    );
  }

  // Nut "Add" ben canh o nhap lua chon (bi khoa khi o con trong)
  function timNutThemLuaChon() {
    const o = timOLuaChon();
    if (!o) return null;
    const nhom = o.closest('.wt-input__btn-input-group') || o.parentElement;
    for (let khuVuc = nhom, i = 0; khuVuc && i < 3; khuVuc = khuVuc.parentElement, i++) {
      const nut = [...khuVuc.querySelectorAll('button')].find(
        (b) => b.textContent.trim().toLowerCase() === 'add' && !b.disabled
      );
      if (nut) return nut;
    }
    return null;
  }

  // Go 1 lua chon vao o roi bam Add. Tra ve true neu Etsy da nhan (o tu xoa trang sau khi them).
  async function themMotLuaChon(giaTri) {
    const o = timOLuaChon();
    if (!o) return false;

    o.focus();
    setNativeValue(o, giaTri);
    await choNhip(200);

    const nut = timNutThemLuaChon();
    if (nut) nut.click();
    else guiPhimEnter(o); // du phong khi khong thay nut Add

    // Etsy xoa trang o nhap sau khi them thanh cong -> dung lam dau hieu xac nhan
    const daThem = await doiPhanTu(() => (timOLuaChon() && timOLuaChon().value === '' ? true : null), 2000);
    if (!daThem) {
      console.warn('[Etsy Auto] Có thể chưa thêm được lựa chọn:', giaTri);
      return false;
    }
    return true;
  }

  // O "Field title" trong hop thoai "Add text box"
  function timOFieldTitle() {
    return document.querySelector(
      '#field-personalizationQuestions-questionText, input[name="questionText"], [data-testid="personalization-questions-question-text-textarea"]'
    );
  }

  // O "Instructions" trong hop thoai "Add text box"
  function timOInstructions() {
    return document.querySelector(
      '#field-personalizationQuestions-instructions, textarea[name="instructions"], [data-testid="personalization-questions-instructions-textarea"]'
    );
  }

  // Phan tu co dang hien tren man hinh khong.
  // Dung getClientRects thay cho offsetParent vi hop thoai thuong la position:fixed
  // -> offsetParent cua no luon la null du dang hien ro rang.
  function dangHienThi(el) {
    return !!el && el.getClientRects().length > 0;
  }

  // Danh sach CAC hop thoai dang mo. Trang chinh sua Etsy co san nhieu hop thoai an san,
  // neu chi lay cai dau tien bang querySelector thi rat de bat nham cai an -> khong thay nut Done.
  function layCacHopThoaiDangMo() {
    const cacHopThoai = [...document.querySelectorAll('[data-clg-id="WtDialog"], [role="dialog"], .wt-dialog')];
    return cacHopThoai.filter(dangHienThi);
  }

  // Nut "Done" o cuoi hop thoai (bi khoa cho toi khi Field title co chu)
  function timNutDone() {
    const cacHopThoai = layCacHopThoaiDangMo();
    const cacGoc = cacHopThoai.length ? cacHopThoai : [document];

    // 1) Uu tien nut primary nam trong phan footer cua hop thoai (theo dung cau truc DOM cua Etsy)
    for (const goc of cacGoc) {
      const nut = goc.querySelector(
        '[data-clg-id="WtDialogFooter"] button.wt-btn--primary, .wt-dialog__footer__container__buttons button.wt-btn--primary'
      );
      if (nut && !nut.disabled) return nut;
    }

    // 2) Du phong: bat ky nut nao hien chu "Done"
    for (const goc of cacGoc) {
      const nut = [...goc.querySelectorAll('button')].find(
        (b) => b.textContent.trim().toLowerCase() === 'done' && !b.disabled
      );
      if (nut) return nut;
    }
    return null;
  }

  // Hop thoai "Add text box" con dang mo hay khong (dua vao o Field title)
  function hopThoaiTextBoxDangMo() {
    return dangHienThi(timOFieldTitle());
  }

  // Bam nut bang CHUOI SU KIEN CHUOT day du. Mot so nut cua Etsy nghe pointerdown/mousedown
  // chu khong chi nghe click, nen goi .click() don thuan co the khong an gi.
  function bamBangChuoiSuKien(el) {
    const chung = { bubbles: true, cancelable: true, view: window, button: 0, buttons: 1 };
    try {
      el.scrollIntoView({ block: 'center', behavior: 'instant' });
    } catch (e) {
      /* noop */
    }
    const coPointer = typeof PointerEvent === 'function';
    if (coPointer) el.dispatchEvent(new PointerEvent('pointerdown', chung));
    el.dispatchEvent(new MouseEvent('mousedown', chung));
    if (typeof el.focus === 'function') el.focus();
    if (coPointer) el.dispatchEvent(new PointerEvent('pointerup', { ...chung, buttons: 0 }));
    el.dispatchEvent(new MouseEvent('mouseup', { ...chung, buttons: 0 }));
    el.dispatchEvent(new MouseEvent('click', { ...chung, buttons: 0 }));
  }

  // Bam "Done" va KIEM TRA hop thoai da dong that chua. Neu chua, thu tiep cach khac.
  // Chi leo thang sang cach manh hon khi cach truoc that bai -> khong bao gio bam Done 2 lan.
  async function bamNutDoneChacChan() {
    const cacCachBam = [
      (nut) => nut.click(),
      (nut) => bamBangChuoiSuKien(nut),
      (nut) => {
        const benTrong = nut.querySelector('*');
        (benTrong || nut).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
      },
    ];

    for (const cachBam of cacCachBam) {
      const nut = await doiPhanTu(timNutDone, 3000);
      if (!nut) break;
      cachBam(nut);
      const daDong = await doiPhanTu(() => (hopThoaiTextBoxDangMo() ? null : true), 2500);
      if (daDong) {
        return true;
      }
      console.warn('[Etsy Auto] Hộp thoại vẫn mở sau khi bấm Done, thử cách bấm khác...');
    }
    return !hopThoaiTextBoxDangMo();
  }

  // Tim va bam vao tab "Photo & Video" (thuong la tab dau tien, co href chua #media)
  function timVaBamTabPhotoVideo() {
    // Uu tien tim theo href chua #media trong khu vuc menu tab
    let tab = document.querySelector('nav[data-clg-id="WtExternalTabList"] a[href*="#media"]');

    // Du phong: tim theo chu hien thi la "Photo & Video" ben trong cac tab
    if (!tab) {
      tab = [...document.querySelectorAll('nav a, li a')].find(
        (el) => el.textContent.trim().toLowerCase() === 'photo & video'
      );
    }

    if (tab) {
      tab.click();
      return true;
    }
    console.warn('[Etsy Auto] KHÔNG tìm thấy tab Photo & Video');
    return false;
  }

  function guiPhimEnter(el) {
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
    el.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
  }

  // ================== BUOC 3: DAN DU LIEU (doc lai tu Clipboard) ==================

  // Dan tieu de. Tra ve true/false de ham gop biet co thanh cong khong.
  function danTieuDeNoiBo(tieuDe) {
    const el = timOTieuDe();
    if (!el) {
      return { ok: false, ly_do: '⚠️ Không tìm thấy ô Tiêu đề trên trang này' };
    }
    if (!tieuDe) {
      return { ok: false, ly_do: '⚠️ Clipboard chưa có tiêu đề' };
    }
    el.focus();
    setNativeValue(el, tieuDe);
    return { ok: true };
  }

  // Dan tag. Tra ve true/false de ham gop biet co thanh cong khong.
  async function danTagNoiBo(tagText) {
    const { input, nutAdd } = timOTag();
    if (!input) {
      return { ok: false, ly_do: '⚠️ Không tìm thấy ô Tag trên trang này' };
    }
    if (!tagText) {
      return { ok: false, ly_do: '⚠️ Clipboard chưa có tag' };
    }

    // Chuan hoa lai chuoi tag (bo khoang trang thua giua cac tag, gioi han 13 tag)
    // roi dan CA CUM vao o 1 lan, Etsy se tu tach thanh nhieu tag khi bam Add
    const danhSachTag = tagText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 13);

    if (danhSachTag.length === 0) {
      return { ok: false, ly_do: '⚠️ Dữ liệu tag trong Clipboard bị rỗng' };
    }

    const cumTag = danhSachTag.join(', ');

    input.focus();
    setNativeValue(input, cumTag);
    await choNhip(200);

    if (nutAdd) {
      nutAdd.click();
    } else {
      guiPhimEnter(input);
    }
    await choNhip(300);

    return { ok: true, soLuong: danhSachTag.length };
  }

  // Dan phan ca nhan hoa: bam "Add field" -> chon "Text box" -> dien Field title + Instructions -> bam "Done"
  async function danCaNhanHoaNoiBo(nhan, huongDan, cacLuaChon) {
    if (!nhan) {
      return { boQua: true, ok: false, ly_do: 'ℹ️ Clipboard không có dữ liệu cá nhân hoá' };
    }

    // Co danh sach lua chon -> ben nguon la dropdown -> ben dich phai chon "List of options"
    const laDropdown = Array.isArray(cacLuaChon) && cacLuaChon.length > 0;
    const tenMuc = laDropdown ? 'List of options' : 'Text box';

    const nutAddField = timNutAddField();
    if (!nutAddField) {
      return { ok: false, ly_do: '⚠️ Không tìm thấy nút "Add field" (mở tab Item Options trước)' };
    }
    nutAddField.click();

    const muc = await doiPhanTu(() => timMucTaoMoi(tenMuc), 5000);
    if (!muc) {
      return { ok: false, ly_do: `⚠️ Không tìm thấy mục "${tenMuc}" trong menu Add field` };
    }
    muc.click();

    const oNhan = await doiPhanTu(timOFieldTitle, 5000);
    if (!oNhan) {
      return { ok: false, ly_do: `⚠️ Không mở được hộp thoại "${tenMuc}"` };
    }

    // Etsy gioi han 45 ky tu cho Field title -> cat bot cho vua
    const nhanCat = nhan.slice(0, GIOI_HAN_NHAN_FIELD);
    if (nhanCat.length < nhan.length) {
      console.warn(`[Etsy Auto] Field title bị cắt còn ${GIOI_HAN_NHAN_FIELD} ký tự:`, nhanCat);
    }
    oNhan.focus();
    setNativeValue(oNhan, nhanCat);
    await choNhip(250);

    let ghiChu = '';

    if (laDropdown) {
      // Hop thoai "List of options" KHONG co o Instructions, thay vao do la o nhap tung lua chon:
      // go 1 lua chon roi bam Add, lap lai cho tung cai.
      const oLuaChon = await doiPhanTu(timOLuaChon, 4000);
      if (!oLuaChon) {
        return { ok: false, daDien: true, ly_do: '⚠️ Không tìm thấy ô nhập Options' };
      }

      const danhSach = cacLuaChon.slice(0, GIOI_HAN_LUA_CHON);
      let daThem = 0;
      for (const luaChon of danhSach) {
        if (await themMotLuaChon(luaChon.slice(0, GIOI_HAN_NHAN_FIELD))) daThem++;
      }
      console.log(`[Etsy Auto] Đã thêm ${daThem}/${danhSach.length} lựa chọn`);

      if (daThem === 0) {
        return { ok: false, daDien: true, ly_do: '⚠️ Không thêm được lựa chọn nào' };
      }
      ghiChu = ` (${daThem} lựa chọn)`;
    } else {
      const oHuongDan = timOInstructions();
      if (oHuongDan && huongDan) {
        const huongDanCat = huongDan.slice(0, GIOI_HAN_HUONG_DAN_FIELD);
        if (huongDanCat.length < huongDan.length) {
          console.warn(`[Etsy Auto] Instructions bị cắt còn ${GIOI_HAN_HUONG_DAN_FIELD} ký tự:`, huongDanCat);
        }
        oHuongDan.focus();
        setNativeValue(oHuongDan, huongDanCat);
        await choNhip(250);
      }
    }

    const daBamDone = await bamNutDoneChacChan();
    if (!daBamDone) {
      return { ok: false, daDien: true, ly_do: '⚠️ Đã điền xong nhưng KHÔNG bấm được "Done", hãy bấm tay' };
    }
    await choNhip(300);

    return { ok: true, laDropdown, ghiChu };
  }

  // Ham gop: doc Clipboard 1 lan roi dan ca tieu de va tag, sau do tu dong bam tab Photo & Video
  // ================== CHON / SUA CUSTOM OPTIONS TRUOC KHI DAN (v9.53) ==================
  // Hop thoai hien khi dan (Alt+V) ma Clipboard co o ca nhan hoa (Custom options): tick chon o nao se tao,
  // sua nhan (toi da GIOI_HAN_NHAN_FIELD ky tu), huong dan (toi da GIOI_HAN_HUONG_DAN_FIELD), doi kieu
  // Text box / List of options, sua cac lua chon (moi dong 1 lua chon), doi thu tu, xoa, them o moi.
  // Chi ap dung cho LAN DAN nay (khong sua Clipboard hay listing nguon). Tra ve Promise<mang o | null>:
  // null = bam Huy (khong dan gi ca), mang rong = khong tao o nao nhung van dan tieu de + tag.
  const KHOA_HOI_CUSTOM_OPTIONS = 'etsy_auto_hoi_custom_options_v1'; // '0' = dan thang, khong hoi

  function dangHoiCustomOptions() {
    return docGiaTriLuu(KHOA_HOI_CUSTOM_OPTIONS) !== '0';
  }

  function thoatHtml(chuoi) {
    return String(chuoi).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  }

  // ================== LAM SACH TIEU DE KHI DAN (v9.72, "muc 1": quy tac co dinh, KHONG goi API) ==================
  // Ap cac rule cua Etsy (Seller Handbook "New Guidance for Listing Titles") len TIEU DE lay tu listing nguon truoc khi
  // dan: bo gia/ship/khuyen mai, tu chu quan, cum qua tang, doan lap, cat 140 ky tu. KHONG viet lai cau chu (viec cua
  // AI) va KHONG tu y them thong tin. v9.75: TAG giu nguyen nhu listing nguon (khong xu ly, khong hien trong hop thoai).
  // Nguoi dung chon "Tu sua theo rule" hoac "Ban goc" trong hop thoai truoc khi dan (hoac bat "tu ap dung").
  const GIOI_HAN_TIEU_DE = 140;
  const KHOA_HOI_LAM_SACH = 'etsy_auto_hoi_lam_sach_v1'; // '0' = tu ap dung ban lam sach, khong hoi

  function dangHoiLamSach() {
    return docGiaTriLuu(KHOA_HOI_LAM_SACH) !== '0';
  }

  // Cum "ban hang": gia, ship, khuyen mai (Etsy tu gan badge trong search) va tu chu quan -> xoa khoi tieu de
  const RE_TIEU_DE_BAN_HANG = [
    /\bfree\s+(?:us\s+|usa\s+)?(?:fast\s+)?(?:shipping|delivery)\b/gi,
    /\b(?:fast|quick|express)\s+(?:shipping|delivery)\b/gi,
    /\bships?\s+(?:free|fast)\b/gi,
    /\bon\s+sale\b/gi,
    /\b(?:flash|clearance|hot|big|summer|holiday)\s+sale\b/gi,
    /\bSALE\b/g,
    /\b\d{1,3}\s*%\s*off\b/gi,
    /\b(?:discount(?:ed)?|cheap|coupon|best\s+price|limited\s+time|best[-\s]?seller|trending)\b/gi,
  ];
  const RE_TIEU_DE_CHU_QUAN =
    /\b(?:perfect|beautiful|amazing|stunning|gorgeous|awesome|wonderful|fantastic|high[-\s]quality|top[-\s]quality|must[-\s]have)\b/gi;
  // "Gift for him", "Gift for Dog Lovers"... (Etsy: cum qua tang khong de o tieu de, dua xuong tag)
  const RE_TIEU_DE_QUA_TANG_CHO =
    /\bgifts?\s+(?:for|to)\s+(?:the\s+)?(?:[a-z'’-]+\s+(?:lovers?|owners?|moms?|dads?|fans?|girls?|boys?|friends?|teachers?|nurses?|addicts?|enthusiasts?|mamas?|mothers?|fathers?)|[a-z'’-]+)\b/gi;
  const RE_TIEU_DE_QUA_TANG_RIENG = /\bgift\s+ideas?\b|\bgifts?\b(?!\s+(?:card|box|bag|tag|wrap|basket|set|certificate|sleeve))/gi;
  function gonKhoangTrang(chuoi) {
    return String(chuoi || '').replace(/\s+/g, ' ').trim();
  }

  function cacTuCua(chuoi) {
    return (String(chuoi).toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []).filter((t) => t.length > 0);
  }

  // Don dau cau thua sau khi xoa cum tu: ", ," / " ," / dau phan cach o dau-cuoi
  function donDauCauTieuDe(chuoi) {
    return gonKhoangTrang(
      String(chuoi)
        .replace(/\(\s*\)|\[\s*\]/g, ' ')
        .replace(/\s+([,;:])/g, '$1')
        .replace(/([,;])(?:\s*[,;])+/g, '$1')
        .replace(/(\|)(?:\s*\|)+/g, '$1')
        .replace(/^[\s,;:|/\-–—]+|[\s,;:|/\-–—]+$/g, '')
    );
  }

  function lamSachTieuDe(tieuDeGoc) {
    const thayDoi = [];
    let td = gonKhoangTrang(tieuDeGoc);

    // 1) gia / ship / khuyen mai
    const boBanHang = [];
    for (const re of RE_TIEU_DE_BAN_HANG) {
      td = td.replace(re, (m) => (boBanHang.push(m.trim()), ' '));
    }
    if (boBanHang.length) thayDoi.push(`Bỏ cụm bán hàng (giá/ship/khuyến mãi): ${boBanHang.join(', ')}`);

    // 2) tu chu quan
    const boChuQuan = [];
    td = td.replace(RE_TIEU_DE_CHU_QUAN, (m) => (boChuQuan.push(m.trim()), ' '));
    if (boChuQuan.length) thayDoi.push(`Bỏ từ chủ quan: ${boChuQuan.join(', ')}`);

    // 3) cum qua tang -> dua xuong tag
    const boQuaTang = [];
    td = td.replace(RE_TIEU_DE_QUA_TANG_CHO, (m) => (boQuaTang.push(gonKhoangTrang(m)), ' '));
    td = td.replace(RE_TIEU_DE_QUA_TANG_RIENG, (m) => (boQuaTang.push(gonKhoangTrang(m)), ' '));
    if (boQuaTang.length) thayDoi.push(`Bỏ cụm quà tặng: ${boQuaTang.join(', ')}`);
    td = donDauCauTieuDe(td);

    // 4) doan lap: doan nao tat ca cac tu da co trong 1 doan truoc do -> bo
    const manh = td.split(/(\s*[,|;]\s*|\s+[-–—/]\s+)/);
    const doan = [];
    const boLap = [];
    for (let i = 0; i < manh.length; i += 2) {
      const noiDung = manh[i];
      const tu = cacTuCua(noiDung);
      const phanCachTruoc = i > 0 ? manh[i - 1] : '';
      const trung =
        tu.length > 0 && doan.some((d) => d.tu.length > 0 && tu.every((x) => d.tu.includes(x)));
      if (!tu.length || trung) {
        if (tu.length) boLap.push(gonKhoangTrang(noiDung));
        continue;
      }
      doan.push({ noiDung, tu, phanCachTruoc: doan.length ? phanCachTruoc : '' });
    }
    if (boLap.length) {
      thayDoi.push(`Bỏ đoạn lặp: ${boLap.join(' | ')}`);
      td = donDauCauTieuDe(doan.map((d) => d.phanCachTruoc + d.noiDung).join(''));
    }

    // 5) qua 140 ky tu: bo dan cac doan cuoi, con 1 doan van dai thi cat o khoang trang gan nhat
    if (td.length > GIOI_HAN_TIEU_DE) {
      const truoc = td;
      const d2 = td.split(/(\s*[,|;]\s*|\s+[-–—/]\s+)/);
      while (d2.length > 1 && d2.join('').length > GIOI_HAN_TIEU_DE) d2.splice(-2, 2);
      td = donDauCauTieuDe(d2.join(''));
      if (td.length > GIOI_HAN_TIEU_DE) {
        td = td.slice(0, GIOI_HAN_TIEU_DE + 1);
        td = donDauCauTieuDe(td.slice(0, Math.max(td.lastIndexOf(' '), 1)));
      }
      thayDoi.push(`Cắt tiêu đề từ ${truoc.length} xuống ${td.length} ký tự (giới hạn ${GIOI_HAN_TIEU_DE})`);
    }

    return { goc: tieuDeGoc || '', moi: td, thayDoi };
  }

  function lamSachTieuDeListing(tieuDe) {
    const td = lamSachTieuDe(tieuDe);
    return { tieuDe: td, coThayDoi: gonKhoangTrang(td.goc) !== td.moi };
  }

  // Phan "Tieu de" trong hop thoai truoc khi dan: 2 o (Tu sua theo rule = mac dinh / Ban goc), tich chon o se dung, sua
  // tay duoc ca hai. Dung chung cho hop thoai rieng va hop thoai chon anh. Tra ve { el, docKetQua(), luuCaiDat() }.
  function taoBoChonTieuDe(kq) {
    const el = document.createElement('div');
    el.style.cssText = 'padding:4px 0 6px;font-size:13px;color:#111827;';
    const oNhap = 'width:100%;box-sizing:border-box;padding:6px 8px;border:1px solid #D1D5DB;border-radius:6px;font:13px/1.4 sans-serif;resize:vertical;';
    const idChon = 'ea-td-chon-' + Math.random().toString(36).slice(2, 8); // name rieng moi lan mo (tranh trinh duyet nho radio cu)
    const oChon = (giaTri, nhan) => `
      <div style="margin-top:6px;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <label style="cursor:pointer;font-weight:bold;"><input type="radio" name="${idChon}" value="${giaTri}" autocomplete="off"> ${nhan}</label>
          <span data-dem-${giaTri} style="font-size:12px;"></span>
        </div>
        <textarea data-td-${giaTri} rows="2" style="${oNhap}"></textarea>
      </div>`;
    const ghiChu = kq.tieuDe.thayDoi.map((x) => `<li style="margin:2px 0;">🧹 ${thoatHtml(x)}</li>`).join('');
    el.innerHTML = `
      <div><b>Tiêu đề</b> <span style="font-size:12px;color:#6B7280;">— tích chọn bản sẽ dùng (sửa tay được cả hai)</span></div>
      ${oChon('sua', `${kq.tuClaude ? 'Claude viết lại' : 'Tự sửa theo rule'} <span style="font-weight:normal;color:#047857;">(mặc định)</span>`)}
      ${oChon('goc', 'Bản gốc')}
      ${ghiChu ? `<ul style="margin:8px 0 2px;padding-left:4px;list-style:none;font-size:12px;color:#374151;line-height:1.5;">${ghiChu}</ul>` : ''}
      <label style="display:block;margin-top:6px;font-size:12px;color:#374151;cursor:pointer;"><input type="checkbox" data-luonhoi checked> Luôn hiện phần này khi dán <span style="color:#6B7280;">(tắt thì tự dán bản đã sửa theo rule không hỏi; Alt+Shift+V vẫn hiện)</span></label>`;
    const oSua = el.querySelector('[data-td-sua]');
    const oGoc = el.querySelector('[data-td-goc]');
    oSua.value = kq.tieuDe.moi;
    oGoc.value = gonKhoangTrang(kq.tieuDe.goc);
    // Ep lai bang tay (khong chi dua vao HTML) de mac dinh luon la "Tu sua theo rule"
    const radios = [...el.querySelectorAll(`input[name="${idChon}"]`)];
    const radioGoc = radios.find((r) => r.value === 'goc');
    radios.find((r) => r.value === 'sua').checked = true;
    const veDem = () => {
      [[oSua, 'sua'], [oGoc, 'goc']].forEach(([o, giaTri]) => {
        const td = gonKhoangTrang(o.value);
        const soDem = el.querySelector(`[data-dem-${giaTri}]`);
        soDem.textContent = `${td.length}/${GIOI_HAN_TIEU_DE} ký tự · ${cacTuCua(td).length} từ`;
        soDem.style.color = td.length > GIOI_HAN_TIEU_DE ? '#B91C1C' : '#6B7280';
      });
    };
    // Bam / go vao o nao thi tu tich chon o do
    [[oSua, 'sua'], [oGoc, 'goc']].forEach(([o, giaTri]) => {
      o.addEventListener('input', veDem);
      o.addEventListener('focus', () => {
        radios.find((x) => x.value === giaTri).checked = true;
      });
    });
    veDem();
    return {
      el,
      // Rong thi giu ban goc (khong dan o trong)
      docKetQua: () => ({ tieuDe: gonKhoangTrang((radioGoc.checked ? oGoc : oSua).value) || gonKhoangTrang(kq.tieuDe.goc) }),
      luuCaiDat: () => luuGiaTri(KHOA_HOI_LAM_SACH, el.querySelector('[data-luonhoi]').checked ? '1' : '0'),
    };
  }


  // Bo sua Custom options dung chung cho 2 noi (v9.54): hop thoai rieng (khong co anh) va phan
  // "Custom options" nam CHUNG hop thoai chon anh. Tra ve { el, kiemTra(), docKetQua(), khiDoi }.
  function taoBoSuaCustomOptions(dsBanDau) {
    let ds = dsBanDau.map((t, i) => ({
      id: i,
      chon: true,
      nhan: t.nhan,
      huongDan: t.huongDan || '',
      kieu: t.cacLuaChon && t.cacLuaChon.length ? 'dropdown' : 'text_input',
      luaChon: (t.cacLuaChon || []).join('\n'),
    }));
    let idTiep = ds.length;
    const oNhap = 'width:100%;box-sizing:border-box;padding:5px 8px;border:1px solid #D1D5DB;border-radius:6px;font-size:13px;';
    const nutPhu = 'padding:5px 9px;border:1px solid #D1D5DB;border-radius:6px;background:#fff;cursor:pointer;font-size:12px;';
    const goc = document.createElement('div');
    goc.style.cssText = 'font-size:13px;color:#111827;';
    goc.innerHTML = `
      <div data-vung="ds"></div>
      <div style="padding:4px 0;"><button data-vung="them" style="${nutPhu}">➕ Thêm ô Custom option</button></div>
      <div data-vung="loi" style="color:#B91C1C;min-height:18px;"></div>`;
    const vung = goc.querySelector('[data-vung="ds"]');
    const oLoi = goc.querySelector('[data-vung="loi"]');
    const laCacLuaChon = (chuoi) => String(chuoi).split('\n').map((x) => x.trim()).filter(Boolean);
    const bo = { el: goc, khiDoi: () => {} };

    function ve() {
      vung.innerHTML = ds
        .map((o, i) => {
          const la = o.kieu === 'dropdown';
          return `
        <div data-id="${o.id}" style="border:1px solid ${o.chon ? '#93C5FD' : '#E5E7EB'};background:${o.chon ? '#F8FAFF' : '#F9FAFB'};border-radius:8px;padding:8px 10px;margin:6px 0;${o.chon ? '' : 'opacity:.6;'}">
          <div style="display:flex;align-items:center;gap:8px;">
            <input type="checkbox" data-f="chon" ${o.chon ? 'checked' : ''} style="width:17px;height:17px;cursor:pointer;">
            <input data-f="nhan" maxlength="${GIOI_HAN_NHAN_FIELD}" placeholder="Tên ô (bắt buộc)" value="${thoatHtml(o.nhan)}" style="${oNhap}flex:1;font-weight:bold;">
            <select data-f="kieu" style="${oNhap}width:auto;"><option value="text_input" ${la ? '' : 'selected'}>Text box</option><option value="dropdown" ${la ? 'selected' : ''}>List of options</option></select>
            <button data-act="len" ${i === 0 ? 'disabled' : ''} title="Lên" style="${nutPhu}padding:3px 7px;">▲</button>
            <button data-act="xuong" ${i === ds.length - 1 ? 'disabled' : ''} title="Xuống" style="${nutPhu}padding:3px 7px;">▼</button>
            <button data-act="xoa" title="Xoá ô này" style="${nutPhu}padding:3px 7px;color:#B91C1C;">✕</button>
          </div>
          <div style="margin-top:6px;">
            <input data-f="huongDan" maxlength="${GIOI_HAN_HUONG_DAN_FIELD}" placeholder="Hướng dẫn cho khách (tuỳ chọn, tối đa ${GIOI_HAN_HUONG_DAN_FIELD} ký tự)" value="${thoatHtml(o.huongDan)}" style="${oNhap}">
          </div>
          ${
            la
              ? `<div style="margin-top:6px;"><textarea data-f="luaChon" rows="${Math.min(8, Math.max(3, o.luaChon.split('\n').length + 1))}" placeholder="Mỗi dòng 1 lựa chọn (tối đa ${GIOI_HAN_NHAN_FIELD} ký tự/lựa chọn)" style="${oNhap}resize:vertical;font-family:inherit;">${thoatHtml(o.luaChon)}</textarea><div data-vung="dem" style="color:#6B7280;font-size:11px;margin-top:2px;">${laCacLuaChon(o.luaChon).length} lựa chọn</div></div>`
              : ''
          }
        </div>`;
        })
        .join('');
      bo.khiDoi();
    }

    const timO = (el) => ds.find((x) => x.id === Number(el.closest('[data-id]').dataset.id));
    // Go chu: cap nhat du lieu, KHONG ve lai ca danh sach (de khong mat con tro/focus)
    vung.addEventListener('input', (e) => {
      const f = e.target.dataset.f;
      if (!f || f === 'chon' || f === 'kieu') return;
      const o = timO(e.target);
      o[f] = e.target.value;
      if (f === 'luaChon') {
        const dem = e.target.parentElement.querySelector('[data-vung="dem"]');
        if (dem) dem.textContent = `${laCacLuaChon(o.luaChon).length} lựa chọn`;
      }
      oLoi.textContent = '';
    });
    vung.addEventListener('change', (e) => {
      const f = e.target.dataset.f;
      if (f !== 'chon' && f !== 'kieu') return;
      const o = timO(e.target);
      if (f === 'chon') o.chon = e.target.checked;
      else o.kieu = e.target.value;
      ve();
    });
    vung.addEventListener('click', (e) => {
      const nut = e.target.closest('button[data-act]');
      if (!nut) return;
      const o = timO(nut);
      const i = ds.indexOf(o);
      if (nut.dataset.act === 'len' && i > 0) [ds[i - 1], ds[i]] = [ds[i], ds[i - 1]];
      else if (nut.dataset.act === 'xuong' && i < ds.length - 1) [ds[i + 1], ds[i]] = [ds[i], ds[i + 1]];
      else if (nut.dataset.act === 'xoa') ds.splice(i, 1);
      ve();
    });
    goc.querySelector('[data-vung="them"]').onclick = () => {
      ds.push({ id: idTiep++, chon: true, nhan: '', huongDan: '', kieu: 'text_input', luaChon: '' });
      ve();
      const oCuoi = vung.querySelector('[data-id]:last-child [data-f="nhan"]');
      if (oCuoi) oCuoi.focus();
    };

    bo.soDaChon = () => ds.filter((o) => o.chon).length;
    // Tra ve chuoi loi ('' = hop le) va hien loi ngay duoi danh sach
    bo.kiemTra = () => {
      let loi = '';
      for (const o of ds.filter((x) => x.chon)) {
        if (!o.nhan.trim()) loi = 'Có ô Custom option được tick nhưng chưa có tên — nhập tên hoặc bỏ tick.';
        else if (o.kieu === 'dropdown' && !laCacLuaChon(o.luaChon).length)
          loi = `Ô "${o.nhan}" kiểu List of options cần ít nhất 1 lựa chọn (hoặc đổi sang Text box).`;
        if (loi) break;
      }
      oLoi.textContent = loi;
      return loi;
    };
    bo.docKetQua = () =>
      ds
        .filter((o) => o.chon)
        .map((o) => ({
          nhan: o.nhan.trim().slice(0, GIOI_HAN_NHAN_FIELD),
          huongDan: o.huongDan.trim().slice(0, GIOI_HAN_HUONG_DAN_FIELD),
          loai: o.kieu,
          cacLuaChon: o.kieu === 'dropdown' ? laCacLuaChon(o.luaChon).map((x) => x.slice(0, GIOI_HAN_NHAN_FIELD)) : [],
        }));
    ve();
    return bo;
  }

  // Hop thoai RIENG chi cho Custom options — dung khi Clipboard khong co anh (co anh thi Custom options
  // nam chung hop thoai chon anh, xem moBangChonAnh). Tra ve Promise<mang o | null> (null = Huy).
  // v9.72: dsBanDau co the rong/null (chi co phan Tieu de) va them tham so lamSach (ket qua lamSachTieuDeListing).
  // Tra ve Promise<{ customOptions, tieuDe } | null>.
  function moHopThoaiCustomOptions(dsBanDau, tieuDe, lamSach = null) {
    gdPhatAm('canBan');
    const coCo = !!(dsBanDau && dsBanDau.length);
    return new Promise((resolve) => {
      const lop = document.createElement('div');
      lop.style.cssText =
        'position:fixed;inset:0;z-index:1000002;background:rgba(17,24,39,.6);display:flex;align-items:center;justify-content:center;font-family:sans-serif;';
      const nutPhu = 'padding:5px 9px;border:1px solid #D1D5DB;border-radius:6px;background:#fff;cursor:pointer;font-size:12px;';
      lop.innerHTML = `
        <div style="background:#fff;border-radius:12px;width:min(640px,94vw);max-height:90vh;display:flex;flex-direction:column;box-shadow:0 12px 40px rgba(0,0,0,.35);color:#111827;font-size:13px;">
          <div style="padding:14px 18px 8px;">
            <div style="font-weight:bold;font-size:15px;">${coCo ? '⚙️ Chọn / sửa Custom options' : '🧹 Chọn tiêu đề'}${coCo && lamSach ? ' + tiêu đề' : ''} trước khi dán</div>
            <div style="color:#6B7280;margin-top:4px;line-height:1.5;">${coCo ? 'Tick ô nào sẽ được tạo, sửa nội dung nếu cần. ' : 'Đã áp các rule của Etsy lên tiêu đề, bạn chọn bản dùng. '}Chỉ áp dụng cho lần dán này${tieuDe ? ` — listing: <b>${thoatHtml(tieuDe).slice(0, 80)}</b>` : ''}.</div>
          </div>
          <div data-vung="lamsach" style="padding:0 18px;overflow:auto;flex-shrink:0;max-height:48vh;"></div>
          <div data-vung="thanh" style="padding:4px 18px;overflow:auto;flex:1;"></div>
          <div style="padding:6px 18px 14px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            ${coCo ? '<label style="cursor:pointer;color:#374151;"><input type="checkbox" id="ea-co-luonhoi" checked> Luôn hỏi trước khi dán <span style="color:#6B7280;">(tắt thì dán thẳng; Alt+Shift+V vẫn hỏi)</span></label>' : '<span></span>'}
            <div style="display:flex;gap:8px;">
              <button id="ea-co-huy" style="${nutPhu}">Huỷ (không dán)</button>
              <button id="ea-co-dan" style="padding:6px 16px;border:none;border-radius:6px;background:#2563EB;color:#fff;font-weight:bold;cursor:pointer;"></button>
            </div>
          </div>
        </div>`;
      document.body.appendChild(lop);
      const $ = (id) => lop.querySelector('#' + id);
      const bo = coCo ? taoBoSuaCustomOptions(dsBanDau) : null;
      const boTdTag = lamSach ? taoBoChonTieuDe(lamSach) : null;
      if (boTdTag) lop.querySelector('[data-vung="lamsach"]').appendChild(boTdTag.el);
      if (bo) lop.querySelector('[data-vung="thanh"]').appendChild(bo.el);
      const capNhatNut = () => {
        $('ea-co-dan').textContent = !bo
          ? 'Dán'
          : bo.soDaChon()
            ? `Dán (${bo.soDaChon()} ô Custom option)`
            : 'Dán (không tạo Custom option)';
      };
      if (bo) bo.khiDoi = capNhatNut;
      capNhatNut();
      const dong = (kq) => {
        lop.remove();
        resolve(kq);
      };
      $('ea-co-huy').onclick = () => dong(null);
      $('ea-co-dan').onclick = () => {
        if (bo && bo.kiemTra()) return;
        if (bo) luuGiaTri(KHOA_HOI_CUSTOM_OPTIONS, $('ea-co-luonhoi').checked ? '1' : '0');
        if (boTdTag) boTdTag.luuCaiDat();
        dong({ customOptions: bo ? bo.docKetQua() : null, tieuDe: boTdTag ? boTdTag.docKetQua().tieuDe : null });
      };
    });
  }

  // epHoi = true (Alt+Shift+V): luon hien hop thoai Custom options du da tat "Luon hoi"
  async function danTieuDeVaTag(epHoi = false) {
    let { tieuDe, tagText, dsPerso, danhSachAnh, idNguon, dauLa, tieuDeGoc: tieuDeGocTrongGoi, daTaiXuongMay } = tachDuLieu(await docClipboard());
    // v10.5: du lieu lay bang Alt+G (anh da tai ve may) -> bo qua anh san pham, nguoi dung tu upload tu may; anh bang size van dan.
    if (daTaiXuongMay && danhSachAnh.length) {
      console.log(`[Etsy Auto] Dữ liệu lấy bằng Alt+G (ảnh đã tải về máy): bỏ qua ${danhSachAnh.length} ảnh sản phẩm, chỉ dán ảnh bảng size`);
      danhSachAnh = [];
    }
    // v9.76: goi co "tieu de goc" di kem nghia la tieu de trong goi do CLAUDE viet lai o may chinh.
    // Tieu de GOC cua listing nguon (v9.73) luon la "Ten san pham" ghi len Sheet va la o "Ban goc" trong hop thoai.
    const tuClaude = !!tieuDeGocTrongGoi && tieuDeGocTrongGoi !== tieuDe;
    const tieuDeGoc = tuClaude ? tieuDeGocTrongGoi : tieuDe;

    // Chan ngay: dan tiep se nhoi chuoi ky thuat vao o cua Etsy, hong du lieu that
    if (dauLa) {
      hienThongBao(
        `❌ Clipboard tạo bởi bản script MỚI HƠN bản đang chạy ở trang này (${PHIEN_BAN}). ` +
          'Hãy cập nhật script ở đây rồi lấy lại dữ liệu — xem Console để biết chi tiết.',
        '#DC2626'
      );
      return;
    }

    if (!tieuDe && !tagText) {
      hienThongBao('⚠️ Clipboard chưa có dữ liệu. Hãy chạy Alt+G trên trang nguồn trước rồi copy sang trình duyệt này', '#DC2626');
      return;
    }

    // v9.98: kiem tra giao dien TRUOC khi hoi/dan gi: khong thay ca o Tieu de lan o Tag thi dung ngay (chua danh dau nguon,
    // chua doi Clipboard), bao ro co the Etsy da doi giao dien thay vi dan dang do roi moi bao loi tung phan.
    const loiGiaoDienDan = kiemTraGiaoDienTrangSua();
    if (loiGiaoDienDan) {
      hienThongBao('⛔ ' + loiGiaoDienDan, '#DC2626');
      return;
    }

    // v9.72: lam sach tieu de + tag theo rule Etsy (khong goi API). Co thay doi/canh bao thi hien trong hop thoai
    // duoi day de xem/sua; tat "Luon hien" thi tu ap dung ban lam sach (Alt+Shift+V van hien).
    // v9.75: chi xu ly TIEU DE (tag giu nguyen nhu listing nguon). Hop thoai chon anh / Custom options luon co phan
    // "Tieu de" (2 o: tu sua theo rule / ban goc); hop thoai rieng chi hien khi rule that su doi tieu de.
    const lamSach = tuClaude
      ? { tieuDe: { goc: tieuDeGocTrongGoi, moi: tieuDe, thayDoi: ['Tiêu đề do Claude viết lại ở máy chính'] }, coThayDoi: true, tuClaude: true }
      : lamSachTieuDeListing(tieuDe);
    const hienLamSach = !!tieuDe && (epHoi === true || dangHoiLamSach());
    let ghiChuLamSach = '';
    if (lamSach.coThayDoi && !hienLamSach) {
      tieuDe = lamSach.tieuDe.moi || tieuDe;
      ghiChuLamSach = tuClaude ? ' · 🤖 dùng tiêu đề Claude' : ' · 🧹 đã tự sửa tiêu đề theo rule';
      console.log('[Etsy Auto] Tiêu đề tự áp dụng:', lamSach.tieuDe.thayDoi);
    }

    // v9.54: MOT hop thoai duy nhat de chon anh + chon/sua Custom options truoc khi dan (Huy = khong dan
    // gi ca). Khong co anh trong Clipboard thi chi hien phan Custom options (hop thoai rieng, v9.53).
    // Chon anh xong thi buoc upload o cuoi khong hoi lai nua (luaChonSan).
    let luaChonSan = null;
    const hienCustom = !!(dsPerso && dsPerso.length) && (epHoi === true || dangHoiCustomOptions());
    if (danhSachAnh && danhSachAnh.length) {
      const goiAnh = {
        tieuDe,
        listingId: idNguon,
        anh: danhSachAnh.map((a) => ({
          url: a.url,
          alt: a.alt || '',
          bang: typeof a.bang === 'boolean' ? a.bang : laAnhBangSize(a.alt),
        })),
      };
      const uoc = uocLuongAnhDich();
      const thuVien = docThuVienBangSize();
      luaChonSan = await moBangChonAnh(goiAnh, uoc.soAnhDangCo, Math.max(0, uoc.conLai - thuVien.length), thuVien.length, {
        dsPerso: hienCustom ? dsPerso : null,
        lamSach: hienLamSach ? lamSach : null,
        truocKhiDan: true,
      });
      if (luaChonSan === null) {
        hienThongBao('Đã huỷ dán — chưa dán gì vào listing', '#6B7280');
        return;
      }
      if (luaChonSan.customOptions) dsPerso = luaChonSan.customOptions;
      if (luaChonSan.tieuDe) tieuDe = luaChonSan.tieuDe;
    } else if (hienCustom || (hienLamSach && lamSach.coThayDoi)) {
      const daSua = await moHopThoaiCustomOptions(hienCustom ? dsPerso : null, tieuDe, hienLamSach ? lamSach : null);
      if (daSua === null) {
        hienThongBao('Đã huỷ dán — chưa dán gì vào listing', '#6B7280');
        return;
      }
      if (daSua.customOptions) dsPerso = daSua.customOptions;
      if (daSua.tieuDe) tieuDe = daSua.tieuDe;
    }

    hienThongBao('⏳ Đang dán tiêu đề + tag...', '#2563EB', 4000, 'batDau');
    // ✅ Nho listing nguon dang duoc dan o may nay — bam Publish se danh dau "da dang" kem nhan may
    if (idNguon) ghiNguonDangSoan(idNguon, tieuDeGoc);

    // Chuyen danh sach anh tu Clipboard sang kho cua TRINH DUYET NAY, truoc khi Clipboard bi
    // rut gon lai con moi tieu de o cuoi ham. Nho vay Alt+U sau do van co anh de upload
    // du trang nguon mo o mot trinh duyet khac.
    if (danhSachAnh && danhSachAnh.length) {
      luuAnhNguon(tieuDe, danhSachAnh, idNguon);
      console.log(`[Etsy Auto] Đã nhận ${danhSachAnh.length} ảnh từ Clipboard, sẵn sàng cho Alt+U`);
    }

    const ketQuaTieuDe = danTieuDeNoiBo(tieuDe);
    const ketQuaTag = await danTagNoiBo(tagText);

    // Neu clipboard co du lieu ca nhan hoa (CO THE NHIEU truong) thi tao lan luot TUNG Custom
    // option — moi truong 1 luot "Add field" rieng (Etsy chi cho mo 1 hop thoai tai 1 thoi diem,
    // nen phai doi truong truoc DONG hop thoai xong moi mo hop thoai tiep theo).
    // Boc trong try/catch de loi o 1 TRUONG khong lam hong ca luot (van chay tiep cac truong con
    // lai va bam tab/upload anh), truoc day loi o buoc nay se lam bo qua het phan sau.
    let ketQuaPerso = { boQua: true, ok: false, tongSo: 0, thanhCong: 0, loiChiTiet: [] };
    if (dsPerso && dsPerso.length) {
      let thanhCong = 0;
      const loiChiTiet = [];
      for (let i = 0; i < dsPerso.length; i++) {
        const t = dsPerso[i];
        const tenKieu = t.cacLuaChon && t.cacLuaChon.length ? 'List of options' : 'Text box';
        hienThongBao(
          `⏳ Đang tạo ô cá nhân hoá ${i + 1}/${dsPerso.length} (Add field → ${tenKieu}): "${t.nhan}"...`,
          '#2563EB'
        );
        try {
          const kq = await danCaNhanHoaNoiBo(t.nhan, t.huongDan, t.cacLuaChon);
          if (kq.ok) thanhCong++;
          else if (!kq.boQua) loiChiTiet.push(`"${t.nhan}": ${kq.ly_do}`);
        } catch (loi) {
          console.error('[Etsy Auto] Lỗi khi tạo ô cá nhân hoá:', t.nhan, loi);
          loiChiTiet.push(`"${t.nhan}": ${loi.message}`);
        }
        // 1 nhip nho giua cac truong de Etsy on dinh DOM (hop thoai vua dong) truoc khi mo hop
        // thoai "Add field" tiep theo — bam qua nhanh de gap hop thoai cu chua kip dong hoan toan.
        if (i < dsPerso.length - 1) await choNhip(300);
      }
      ketQuaPerso = {
        boQua: false,
        ok: thanhCong === dsPerso.length,
        tongSo: dsPerso.length,
        thanhCong,
        loiChiTiet,
      };
    }

    // Ghi de Clipboard he thong: chi con lai TIEU DE (bo tag + ca nhan hoa + cac ky tu ngan cach),
    // de sau do bam Ctrl+V thuong o bat ky o nao khac se dan duoc rieng tieu de.
    // Chay NGAY sau khi da dan xong du lieu (tag va ca nhan hoa deu doc tu bien trong bo nho,
    // khong con can Clipboard nua), de buoc nay khong bao gio bi bo qua vi loi o cac buoc sau.
    let daGiuLaiTieuDe = false;
    if (tieuDe) {
      daGiuLaiTieuDe = await ghiClipboard(tieuDe);
      if (!daGiuLaiTieuDe) console.warn('[Etsy Auto] KHÔNG ghi lại được Clipboard');
    }

    // Sau khi dan xong (it nhat 1 phan thanh cong), doi 1 chut roi tu dong bam vao tab "Photo & Video".
    // Neu hop thoai ca nhan hoa con dang mo (chua bam duoc Done) thi KHONG bam tab,
    // vi hop thoai dang chan ca trang -> bam cung khong an gi.
    let daBamTab = false;
    if (ketQuaTieuDe.ok || ketQuaTag.ok || ketQuaPerso.ok) {
      if (hopThoaiTextBoxDangMo()) {
        console.warn('[Etsy Auto] Hộp thoại cá nhân hoá còn mở nên KHÔNG bấm tab Photo & Video');
      } else {
        await choNhip(300);
        daBamTab = timVaBamTabPhotoVideo();
      }
    }

    // Ghi chu them ve phan ca nhan hoa (chi hien khi clipboard co du lieu ca nhan hoa)
    const ghiChuPerso = ketQuaPerso.boQua
      ? ''
      : ketQuaPerso.ok
        ? ` + ${ketQuaPerso.thanhCong} ô cá nhân hoá`
        : ` + ${ketQuaPerso.thanhCong}/${ketQuaPerso.tongSo} ô cá nhân hoá (lỗi: ${ketQuaPerso.loiChiTiet.slice(0, 3).join('; ')}${ketQuaPerso.loiChiTiet.length > 3 ? '...' : ''})`;
    const ghiChuTab = daBamTab ? ' → đã mở Photo & Video' : '';
    const ghiChuAnhNhan = danhSachAnh && danhSachAnh.length ? ` (có ${danhSachAnh.length} ảnh, bấm Alt+U để upload)` : '';
    const ghiChuClipboard =
      (daGiuLaiTieuDe ? ' (Clipboard giữ lại tiêu đề)' : '') + ghiChuLamSach;
    const persoOn = ketQuaPerso.boQua || ketQuaPerso.ok;

    if (ketQuaTieuDe.ok && ketQuaTag.ok) {
      hienThongBao(
        `✅ Đã dán tiêu đề + ${ketQuaTag.soLuong} tag${ghiChuPerso}${ghiChuTab}${ghiChuClipboard}${ghiChuAnhNhan}`,
        persoOn ? '#16A34A' : '#F59E0B',
        4000,
        persoOn ? 'danXong' : undefined
      );
    } else if (ketQuaTieuDe.ok) {
      hienThongBao(`✅ Đã dán tiêu đề${ghiChuPerso}${ghiChuTab}. ${ketQuaTag.ly_do}`, '#DC2626');
    } else if (ketQuaTag.ok) {
      hienThongBao(`✅ Đã dán ${ketQuaTag.soLuong} tag${ghiChuPerso}${ghiChuTab}. ${ketQuaTieuDe.ly_do}`, '#DC2626');
    } else {
      hienThongBao(`❌ ${ketQuaTieuDe.ly_do} | ${ketQuaTag.ly_do}${ghiChuPerso}`, '#DC2626');
    }

    // Dan xong thi tu chay luon buoc upload anh (gop chung vao Alt+V, khong con nut/phim rieng).
    // Doi them 1 chut de tab "Photo & Video" (vua bam o tren, neu co) kip ve xong o upload.
    // Chon 0 anh trong hop thoai chung = khong upload anh san pham (van dan anh bang size neu thu vien co, xem duoi).
    if (danhSachAnh && danhSachAnh.length && !(luaChonSan && luaChonSan.cacAnh.length === 0)) {
      await choNhip(500);
      try {
        await tuUploadAnh(luaChonSan);
      } catch (loi) {
        console.error('[Etsy Auto] Lỗi khi upload ảnh:', loi);
        hienThongBao('❌ Lỗi khi upload ảnh: ' + loi.message, '#DC2626');
      }
    } else if ((daTaiXuongMay || (luaChonSan && luaChonSan.cacAnh.length === 0)) && docThuVienBangSize().length) {
      // v10.5: Alt+G -> chi upload anh bang size (thu vien 📐), khong Publish, khong chinh thumbnail.
      // v11.1: bam "Bo chon tat ca anh" (0 anh san pham) cung vay.
      await choNhip(500);
      try {
        await tuUploadAnh({ cacAnh: [], hanhDong: 'khong', thumbnail: null, chiBangSize: true, tieuDe });
      } catch (loi) {
        console.error('[Etsy Auto] Lỗi khi upload ảnh bảng size:', loi);
        hienThongBao('❌ Lỗi khi upload ảnh bảng size: ' + loi.message, '#DC2626');
      }
    }
  }

  // ================== TU DONG UPLOAD ANH NGUON LEN TRANG CHINH SUA ==================

  // Y tuong: o trang nguon (Alt+G / Alt+C) script da biet dung danh sach anh full size cua listing.
  // Thay vi bat nguoi dung tai 10 file xuong may roi tu chon lai tung file trong hop thoai He dieu
  // hanh, script GIU danh sach do lai, sang trang chinh sua thi tu tai bytes ve (GM_xmlhttpRequest,
  // khong ton request API cua Etsy) va NHOI THANG vao <input type="file"> bang DataTransfer.
  // Trinh duyet coi day y het nhu nguoi dung vua chon file, nen Etsy upload binh thuong.

  // Nhan danh sach anh tu 2 nguon co dinh dang khac nhau:
  //   - trang nguon      -> { url, alt }        (co chu alt, tu suy ra co bang size)
  //   - goi tu Clipboard -> { url, bang: bool } (chi con co, alt da bo di cho gon)
  // nen chuan hoa ve mot dang duy nhat { url, alt, bang } truoc khi luu.
  function luuAnhNguon(tieuDe, danhSach, idNguon) {
    if (!danhSach || !danhSach.length) return;
    try {
      luuGiaTri(
        KHOA_ANH_NGUON,
        JSON.stringify({
          tieuDe: tieuDe || '',
          listingId: idNguon || layListingId() || '',
          thoiDiem: Date.now(),
          anh: danhSach.map((a) => ({
            url: a.url,
            alt: a.alt || '',
            bang: typeof a.bang === 'boolean' ? a.bang : laAnhBangSize(a.alt),
          })),
        })
      );
    } catch (e) {
      console.warn('[Etsy Auto] Không lưu được danh sách ảnh nguồn:', e);
    }
  }

  // Lay danh sach anh cho Alt+U: uu tien kho cua trinh duyet nay, khong co thi doc thang Clipboard.
  // Duong Clipboard la cai cuu duoc truong hop trang nguon va trang chinh sua o HAI TRINH DUYET
  // khac nhau va nguoi dung chua bam Alt+V o day.
  async function layAnhNguonMoiNoi() {
    const daCo = docAnhNguon();
    if (daCo) return daCo;

    const { tieuDe, danhSachAnh } = tachDuLieu(await docClipboard());
    if (danhSachAnh && danhSachAnh.length) {
      console.log(`[Etsy Auto] Kho ảnh trống, lấy ${danhSachAnh.length} ảnh thẳng từ Clipboard`);
      luuAnhNguon(tieuDe, danhSachAnh);
      return docAnhNguon();
    }
    return null;
  }

  function docAnhNguon() {
    try {
      const goi = JSON.parse(docGiaTriLuu(KHOA_ANH_NGUON) || 'null');
      if (goi && Array.isArray(goi.anh) && goi.anh.length) return goi;
    } catch (e) {
      console.warn('[Etsy Auto] Không đọc được danh sách ảnh nguồn:', e);
    }
    return null;
  }

  // Doan alt cua Etsy cho anh bang size, vi du "... size chart", "Sizing guide".
  // Chi la GOI Y (tu bo tick san) — nguoi dung van tick lai duoc trong bang chon.
  function laAnhBangSize(alt) {
    return RE_ANH_BANG_SIZE.test(alt || '');
  }

  // Anh da duoc danhDauBangSize() cham (co .bang) thi dung ket qua do, khong thi chi xet alt
  function laBangSizeCuaAnh(a) {
    return typeof a.bang === 'boolean' ? a.bang : laAnhBangSize(a.alt);
  }

  // "https://i.etsystatic.com/.../il_fullxfull.7910169490_p63x.jpg" -> "7910169490"
  function idAnhTuUrl(url) {
    const m = /\/il_[^/.]+\.(\d+)_/.exec(url || '');
    return m ? m[1] : '';
  }

  // id anh -> chieu rong GOC (data-original-image-width) — chi co tren cac <img> cua khung anh lon
  // (data-carousel-pane), khong co tren thumbnail 75x75 cua khoi phan trang.
  function layKichThuocGocTheoId() {
    const ketQua = new Map();
    for (const img of document.querySelectorAll('img[data-original-image-width]')) {
      const id =
        img.closest('[data-image-id]')?.getAttribute('data-image-id') ||
        idAnhTuUrl(img.getAttribute('data-src-zoom-image') || img.getAttribute('src'));
      const rong = Number(img.getAttribute('data-original-image-width'));
      if (id && rong) ketQua.set(id, rong);
    }
    return ketQua;
  }

  // Cham co .bang cho TUNG anh cua listing nguon, xet CA DANH SACH chu khong chi tung alt rieng le
  // (v9.38). Alt khong du: nhieu shop de alt = "tieu de listing + image N" cho ca anh bang size —
  // da gap: 5 anh bang size lien nhau, 3 anh co alt "size chart" (Etsy tu mo ta), 2 anh chi co
  // "... image 9"/"... image 10". Them 2 luat dua tren dac diem chung cua moi shop:
  //   - 'kep'      : anh nam KEP GIUA 2 anh da biet la bang size, cach nhau toi da 3 anh — shop
  //                  gom bang size thanh 1 cum lien nhau (thuong o cuoi). Gioi han 3 de 1 alt nham
  //                  (vd ao "birth chart" khop chu "chart") khong keo ca listing vao.
  //   - 'kichthuoc': chieu rong goc TRUNG voi 1 anh bang size da biet VA KHAC chieu rong pho bien
  //                  nhat cua anh san pham — bang size lam tu template rieng nen kich thuoc khac
  //                  anh mockup (da gap: ao deu 2000px, bang size 3000/2700px).
  // Chi la goi y bo tick san — nguoi dung van tick lai duoc trong bang chon.
  function danhDauBangSize(danhSach) {
    danhSach.forEach((a) => {
      a.bang = laAnhBangSize(a.alt);
      if (a.bang) a.lyDoBang = 'alt';
    });
    const viTriBang = danhSach.map((a, i) => (a.bang ? i : -1)).filter((i) => i >= 0);
    if (!viTriBang.length) return danhSach;

    for (let k = 1; k < viTriBang.length; k++) {
      const khoangTrong = viTriBang[k] - viTriBang[k - 1] - 1;
      if (khoangTrong < 1 || khoangTrong > 3) continue;
      for (let i = viTriBang[k - 1] + 1; i < viTriBang[k]; i++) {
        danhSach[i].bang = true;
        danhSach[i].lyDoBang = 'kep';
      }
    }

    const rongBangSize = new Set(danhSach.filter((a) => a.bang && a.rong).map((a) => a.rong));
    const demRongSanPham = new Map();
    danhSach.filter((a) => !a.bang && a.rong).forEach((a) => demRongSanPham.set(a.rong, (demRongSanPham.get(a.rong) || 0) + 1));
    if (rongBangSize.size && demRongSanPham.size) {
      const rongSanPham = [...demRongSanPham.entries()].sort((x, y) => y[1] - x[1])[0][0];
      danhSach.forEach((a) => {
        if (!a.bang && a.rong && a.rong !== rongSanPham && rongBangSize.has(a.rong)) {
          a.bang = true;
          a.lyDoBang = 'kichthuoc';
        }
      });
    }

    const themMoi = danhSach.filter((a) => a.lyDoBang && a.lyDoBang !== 'alt');
    if (themMoi.length) {
      console.log(
        `[Etsy Auto] Nhận thêm ${themMoi.length} ảnh bảng size không có chữ "size chart" trong alt:`,
        themMoi.map((a) => `#${danhSach.indexOf(a) + 1} (${a.lyDoBang === 'kep' ? 'kẹp giữa các bảng size' : `cùng kích thước ${a.rong}px với bảng size`})`)
      );
    }
    return danhSach;
  }

  // Doi link full size -> link thumbnail nho de ve bang chon cho nhe (khong tai anh goc nhieu MB)
  function linhThuNho(url) {
    return url.replace('il_fullxfull', 'il_180x135');
  }

  // So "N remaining" ghi trong o "Add photos" (chi tinh anh, khong tinh video). null neu khong thay.
  // Lay phan tu co text NGAN NHAT trong so cac phan tu khop, de bat dung o do chu khong phai mot
  // khoi cha to dung chua ca "Add videos ... 1 remaining".
  function docSoConLaiTuOAddPhotos() {
    const cacUngVien = [...document.querySelectorAll('div, button, label, span')].filter(
      (el) => /add\s+photos/i.test(el.textContent) && /\d+\s*remaining/i.test(el.textContent)
    );
    if (!cacUngVien.length) return null;
    const goNhat = cacUngVien.reduce((a, b) => (b.textContent.length < a.textContent.length ? b : a));
    const khop = goNhat.textContent.match(/(\d+)\s*remaining/i);
    return khop ? Number(khop[1]) : null;
  }

  // Con bao nhieu cho trong cho anh moi? Doc thang tu trang, vi Etsy da doi gioi han
  // (10 -> 20 anh) va co the con doi nua — han so cung trong script se sai am tham.
  function laySoAnhConLai(soAnhDangCo) {
    // Cach 1 (chac nhat): o "Add photos" tu ghi "N remaining".
    const soConLai = docSoConLaiTuOAddPhotos();
    if (soConLai !== null) return soConLai;

    // Cach 2: dong "Add up to N photos and M videos" o dau muc
    const khopTong = document.body.textContent.match(/add\s+up\s+to\s+(\d+)\s+photos?/i);
    if (khopTong) return Math.max(0, Number(khopTong[1]) - soAnhDangCo);

    // Cach 3: phao cuoi
    return Math.max(0, GIOI_HAN_ANH_MAC_DINH - soAnhDangCo);
  }

  // ---- Thu vien anh bang size cua nguoi dung ----

  function docThuVienBangSize() {
    try {
      const ds = JSON.parse(docGiaTriLuu(KHOA_THU_VIEN_BANG_SIZE) || '[]');
      return Array.isArray(ds) ? ds.filter((x) => x && typeof x.url === 'string') : [];
    } catch (e) {
      console.warn('[Etsy Auto] Không đọc được thư viện ảnh bảng size:', e);
      return [];
    }
  }

  // Tra ve true/false de noi goi (dac biet luc them anh tu MAY TINH — chuoi base64 nang hon
  // nhieu so voi 1 link URL) biet duoc co bi day quota luu tru hay khong ma canh bao ngay,
  // thay vi tuong da luu xong nhung thuc ra mat trang khi tai lai.
  function luuThuVienBangSize(danhSach) {
    return luuGiaTri(KHOA_THU_VIEN_BANG_SIZE, JSON.stringify(danhSach));
  }

  // Hop thoai lay nhanh link anh bang size TU CHINH TRANG LISTING DANG MO — khong can chay het
  // luong Alt+G/Alt+V. Quet lai y het duong layDanhSachAnhFullSize() (khoi carousel, co kem alt),
  // uu tien hien anh nghi la bang size len dau (vien tim), nhung VAN CHO copy/them BAT KY anh nao
  // trong danh sach — vi viec nhan dien qua alt co the sot (Etsy khong phai luc nao cung dat alt
  // chuan cho anh bang size).
  function moLayLinkBangSizeTrangNay() {
    return new Promise((resolve) => {
      const { danhSach } = layDanhSachAnhFullSize();
      if (!danhSach.length) {
        hienThongBao(
          '⚠️ Không tìm thấy ảnh nào trên trang này. Hãy mở đúng trang chi tiết 1 listing rồi thử lại.',
          '#DC2626'
        );
        resolve();
        return;
      }

      const nghi = danhSach.filter((a) => laBangSizeCuaAnh(a));
      const conLai = danhSach.filter((a) => !laBangSizeCuaAnh(a));
      const danhSachHienThi = [...nghi, ...conLai];

      const lop = document.createElement('div');
      lop.style.cssText = `
        position:fixed; inset:0; z-index:1000002; background:rgba(17,24,39,.6);
        display:flex; align-items:center; justify-content:center; font-family:sans-serif;
      `;

      const hop = document.createElement('div');
      hop.style.cssText = `
        background:#fff; border-radius:12px; width:min(640px,94vw); max-height:88vh;
        display:flex; flex-direction:column; overflow:hidden; box-shadow:0 12px 40px rgba(0,0,0,.35);
      `;

      hop.innerHTML = `
        <div style="background:linear-gradient(135deg,#7C3AED,#A78BFA);color:#fff;padding:12px 16px;font-weight:bold;font-size:15px;">
          📐 Lấy link ảnh bảng size — trang đang mở
        </div>
        <div style="padding:10px 16px;font-size:12px;color:#374151;border-bottom:1px solid #E5E7EB;line-height:1.6;">
          Tìm thấy <b>${danhSach.length}</b> ảnh trên trang này${
        nghi.length ? `, trong đó <b>${nghi.length}</b> ảnh nghi là bảng size (viền tím)` : ''
      }.
          Bấm <b>📋</b> để copy link ảnh, hoặc <b>＋</b> để thêm thẳng vào thư viện "Ảnh bảng size" của bạn.
        </div>
        <div id="ea-lls-luoi" style="padding:12px 16px;display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:10px;overflow:auto;flex:1;"></div>
        <div style="padding:12px 16px;border-top:1px solid #E5E7EB;text-align:right;">
          <button id="ea-lls-dong" style="padding:8px 16px;background:#F56400;color:#fff;border:none;border-radius:6px;font-weight:bold;cursor:pointer;">Xong</button>
        </div>
      `;

      lop.appendChild(hop);
      document.body.appendChild(lop);

      const luoi = hop.querySelector('#ea-lls-luoi');

      const daCoTrongThuVien = (url) => docThuVienBangSize().some((a) => a.url === url);

      function ve() {
        luoi.innerHTML = danhSachHienThi
          .map((a, i) => {
            const laBangSize = laBangSizeCuaAnh(a);
            const daCo = daCoTrongThuVien(a.url);
            return `
          <div style="border:2px solid ${laBangSize ? '#A78BFA' : '#E5E7EB'};border-radius:8px;overflow:hidden;position:relative;background:#F9FAFB;">
            <img src="${linhThuNho(a.url)}" style="width:100%;height:100px;object-fit:cover;display:block;" loading="lazy">
            <div style="display:flex;gap:4px;padding:4px;">
              <button data-act="copy" data-i="${i}" title="Copy link ảnh này" style="flex:1;padding:4px 0;border:1px solid #D1D5DB;border-radius:4px;background:#fff;cursor:pointer;font-size:11px;">📋</button>
              <button data-act="them" data-i="${i}" title="${daCo ? 'Đã có trong thư viện' : 'Thêm vào thư viện Ảnh bảng size'}" ${daCo ? 'disabled' : ''} style="flex:1;padding:4px 0;border:1px solid ${daCo ? '#A7F3D0' : '#D1D5DB'};border-radius:4px;background:${daCo ? '#ECFDF5' : '#fff'};color:${daCo ? '#059669' : '#374151'};cursor:${daCo ? 'default' : 'pointer'};font-size:11px;">${daCo ? '✓' : '＋'}</button>
            </div>
          </div>`;
          })
          .join('');
      }
      ve();

      luoi.addEventListener('click', async (e) => {
        const nut = e.target.closest('button[data-act]');
        if (!nut) return;
        const i = Number(nut.dataset.i);
        const anh = danhSachHienThi[i];
        if (!anh) return;
        if (nut.dataset.act === 'copy') {
          const ok = await ghiClipboard(anh.url);
          hienThongBao(ok ? '📋 Đã copy link ảnh vào Clipboard' : '❌ Không copy được link', ok ? '#059669' : '#DC2626');
        } else if (nut.dataset.act === 'them') {
          if (daCoTrongThuVien(anh.url)) return;
          const ds = docThuVienBangSize();
          ds.push({ url: anh.url });
          luuThuVienBangSize(ds);
          hienThongBao('✅ Đã thêm vào thư viện Ảnh bảng size', '#059669');
          ve();
        }
      });

      const dong = () => {
        lop.remove();
        resolve();
      };
      hop.querySelector('#ea-lls-dong').onclick = dong;
      lop.addEventListener('click', (e) => {
        if (e.target === lop) dong();
      });
    });
  }

  // Hop thoai them/xoa/sap xep danh sach anh bang size. Sap xep bang nut Len/Xuong (khong dung
  // keo-tha) vi day la thao tac tay, khong can dnd-kit — tranh moi lien quan toi gioi han
  // isTrusted da gap o buoc sap xep luoi anh chinh.
  function moQuanLyBangSize() {
    return new Promise((resolve) => {
      let danhSach = docThuVienBangSize();

      const lop = document.createElement('div');
      lop.style.cssText = `
        position:fixed; inset:0; z-index:1000001; background:rgba(17,24,39,.6);
        display:flex; align-items:center; justify-content:center; font-family:sans-serif;
      `;

      const hop = document.createElement('div');
      hop.style.cssText = `
        background:#fff; border-radius:12px; width:min(520px,94vw); max-height:88vh;
        display:flex; flex-direction:column; overflow:hidden; box-shadow:0 12px 40px rgba(0,0,0,.35);
      `;

      hop.innerHTML = `
        <div style="background:linear-gradient(135deg,#7C3AED,#A78BFA);color:#fff;padding:12px 16px;font-weight:bold;font-size:15px;">
          📐 Quản lý ảnh bảng size
        </div>
        <div style="padding:10px 16px;font-size:12px;color:#374151;border-bottom:1px solid #E5E7EB;line-height:1.6;">
          Danh sách này dùng chung cho <b>mọi lần upload</b> sau này. Mỗi khi dán dữ liệu (Alt+V) có
          kèm ảnh, các ảnh dưới đây sẽ được tự thêm vào <b>sau cùng</b> ảnh sản phẩm, đúng theo thứ
          tự đã sắp ở đây.
        </div>
        <div id="ea-bs-luoi" style="padding:10px 16px;overflow:auto;flex:1;"></div>
        <div style="padding:10px 16px 0 16px;">
          <button id="ea-bs-tumay" style="width:100%;padding:8px 12px;background:#fff;color:#7C3AED;border:1px dashed #7C3AED;border-radius:6px;font-weight:bold;cursor:pointer;font-size:12px;">📁 Thêm ảnh từ máy tính...</button>
          <input id="ea-bs-file" type="file" accept="image/*" multiple style="display:none;">
        </div>
        <div style="padding:10px 16px;border-top:1px solid #E5E7EB;display:flex;gap:8px;">
          <input id="ea-bs-input" type="text" placeholder="Dán link ảnh (https://...)" style="flex:1;padding:8px 10px;border:1px solid #D1D5DB;border-radius:6px;font-size:12px;">
          <button id="ea-bs-dan" title="Dán link vừa copy từ Clipboard hệ thống" style="padding:8px 12px;background:#fff;color:#7C3AED;border:1px solid #7C3AED;border-radius:6px;font-weight:bold;cursor:pointer;white-space:nowrap;">📋 Dán</button>
          <button id="ea-bs-them" style="padding:8px 14px;background:#7C3AED;color:#fff;border:none;border-radius:6px;font-weight:bold;cursor:pointer;">Thêm</button>
        </div>
        <div style="padding:12px 16px;border-top:1px solid #E5E7EB;text-align:right;">
          <button id="ea-bs-dong" style="padding:8px 16px;background:#F56400;color:#fff;border:none;border-radius:6px;font-weight:bold;cursor:pointer;">Xong</button>
        </div>
      `;

      lop.appendChild(hop);
      document.body.appendChild(lop);

      const luoi = hop.querySelector('#ea-bs-luoi');
      const oInput = hop.querySelector('#ea-bs-input');

      function ve() {
        if (!danhSach.length) {
          luoi.innerHTML = `<div style="padding:24px 8px;text-align:center;color:#9CA3AF;font-size:12px;">
            Chưa có ảnh bảng size nào. Thêm từ máy tính hoặc dán link vào ô dưới rồi bấm "Thêm".
          </div>`;
          return;
        }
        luoi.innerHTML = danhSach
          .map((a, i) => {
            const laAnhTuMay = laDataUrl(a.url);
            const nhan = laAnhTuMay
              ? `📁 ${(a.ten || 'ảnh từ máy tính').replace(/</g, '&lt;')}`
              : a.url.replace(/</g, '&lt;');
            return `
          <div style="display:flex;align-items:center;gap:8px;padding:6px;border:1px solid #E5E7EB;border-radius:8px;margin-bottom:6px;">
            <img src="${a.url.replace(/"/g, '&quot;')}" style="width:44px;height:44px;object-fit:cover;border-radius:4px;flex-shrink:0;background:#F3F4F6;" loading="lazy" onerror="this.style.opacity='.25'">
            <div style="flex:1;min-width:0;font-size:11px;color:#374151;word-break:break-all;">${nhan}</div>
            <button data-act="len" data-i="${i}" title="Lên" ${i === 0 ? 'disabled' : ''} style="width:24px;height:24px;border:1px solid #D1D5DB;border-radius:4px;background:#fff;cursor:pointer;flex-shrink:0;">↑</button>
            <button data-act="xuong" data-i="${i}" title="Xuống" ${i === danhSach.length - 1 ? 'disabled' : ''} style="width:24px;height:24px;border:1px solid #D1D5DB;border-radius:4px;background:#fff;cursor:pointer;flex-shrink:0;">↓</button>
            <button data-act="xoa" data-i="${i}" title="Xoá" style="width:24px;height:24px;border:1px solid #FCA5A5;border-radius:4px;background:#FEF2F2;color:#DC2626;cursor:pointer;flex-shrink:0;">✕</button>
          </div>`;
          })
          .join('');
      }
      ve();

      luoi.addEventListener('click', (e) => {
        const nut = e.target.closest('button[data-act]');
        if (!nut) return;
        const i = Number(nut.dataset.i);
        if (nut.dataset.act === 'xoa') {
          danhSach.splice(i, 1);
        } else if (nut.dataset.act === 'len' && i > 0) {
          [danhSach[i - 1], danhSach[i]] = [danhSach[i], danhSach[i - 1]];
        } else if (nut.dataset.act === 'xuong' && i < danhSach.length - 1) {
          [danhSach[i + 1], danhSach[i]] = [danhSach[i], danhSach[i + 1]];
        }
        luuThuVienBangSize(danhSach);
        ve();
      });

      function themTuO() {
        const url = oInput.value.trim();
        if (!url) return;
        if (!/^https?:\/\//i.test(url)) {
          hienThongBao('⚠️ Link ảnh phải bắt đầu bằng http:// hoặc https://', '#DC2626');
          return;
        }
        // Script chi duoc cap quyen GM_xmlhttpRequest toi i.etsystatic.com va openapi.etsy.com
        // (xem @connect trong header) — anh o domain khac se tai LOI khi upload. Chi canh bao,
        // van cho them (nguoi dung co the dang chuan bi danh sach truoc khi xin them quyen).
        if (!/^https?:\/\/i\.etsystatic\.com\//i.test(url)) {
          hienThongBao(
            '⚠️ Đã thêm, nhưng link này không thuộc i.etsystatic.com — script chưa được cấp quyền ' +
              'tải ảnh từ domain khác nên lúc upload có thể sẽ lỗi. Xem README nếu muốn dùng domain khác.',
            '#F59E0B'
          );
        }
        danhSach.push({ url });
        luuThuVienBangSize(danhSach);
        oInput.value = '';
        ve();
      }
      hop.querySelector('#ea-bs-them').onclick = themTuO;
      oInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          themTuO();
        }
      });

      // Nut "Dan": doc thang tu Clipboard he thong (nut 📋 o bang chon anh da copy san link vao
      // day) roi them luon, khong bat nguoi dung phai tu bam vao o roi Ctrl+V bang tay.
      hop.querySelector('#ea-bs-dan').onclick = async () => {
        const chuoi = (await docClipboard()).trim();
        if (!chuoi) return;
        oInput.value = chuoi;
        themTuO();
      };

      // Doc 1 File thanh data: URL (base64) — day la cach DUY NHAT de luu duoc anh tu may tinh
      // vao thu vien dung chung (GM_setValue), vi luu tru chi nhan duoc chuoi, khong nhan File/Blob.
      function docFileThanhDataUrl(file) {
        return new Promise((resolve, reject) => {
          const fr = new FileReader();
          fr.onload = () => resolve(fr.result);
          fr.onerror = () => reject(fr.error || new Error('Không đọc được file'));
          fr.readAsDataURL(file);
        });
      }

      // Gioi han kich thuoc 1 anh khi them tu may — anh bang size la anh chup man hinh/thiet ke,
      // hiem khi can qua vai MB; chan som de tranh 1 file qua nang lam day quota luu tru dung chung
      // (GM_setValue/localStorage thuong chi vai MB) roi lam HONG ca thu vien cho nhung anh khac.
      const GIOI_HAN_ANH_TU_MAY_MB = 8;

      hop.querySelector('#ea-bs-tumay').onclick = () => hop.querySelector('#ea-bs-file').click();
      hop.querySelector('#ea-bs-file').addEventListener('change', async (e) => {
        const cacFile = [...e.target.files].filter((f) => f.type.startsWith('image/'));
        e.target.value = ''; // cho phep chon lai dung file do lan sau (change moi tu bao)
        if (!cacFile.length) return;

        let soDaThem = 0;
        const boQua = [];
        for (const file of cacFile) {
          if (file.size > GIOI_HAN_ANH_TU_MAY_MB * 1024 * 1024) {
            boQua.push(`${file.name} (quá ${GIOI_HAN_ANH_TU_MAY_MB}MB)`);
            continue;
          }
          try {
            const dataUrl = await docFileThanhDataUrl(file);
            danhSach.push({ url: dataUrl, ten: file.name });
            soDaThem++;
          } catch (err) {
            boQua.push(`${file.name} (${err.message})`);
          }
        }

        const daLuu = luuThuVienBangSize(danhSach);
        ve();

        if (!daLuu) {
          hienThongBao(
            '❌ Không lưu được thư viện — có thể đã đầy bộ nhớ lưu trữ (ảnh từ máy tính khá nặng). ' +
              'Hãy bớt ảnh hoặc dùng ảnh nhỏ hơn.',
            '#DC2626',
            9000
          );
        } else if (boQua.length) {
          hienThongBao(`✅ Đã thêm ${soDaThem} ảnh. Bỏ qua ${boQua.length}: ${boQua.join(', ')}`, '#F59E0B', 8000);
        } else if (soDaThem) {
          hienThongBao(`✅ Đã thêm ${soDaThem} ảnh từ máy tính vào thư viện`, '#16A34A');
        }
      });

      const dong = () => {
        lop.remove();
        resolve();
      };
      hop.querySelector('#ea-bs-dong').onclick = dong;
      lop.addEventListener('click', (e) => {
        if (e.target === lop) dong();
      });
    });
  }

  // ---- Bang chon anh ----

  // Mo hop thoai cho nguoi dung tick lai truoc khi upload. Tra ve:
  //   { cacAnh: [{url, alt}], hanhDong: 'khong' | 'nhap' | 'publish' }  hoac null neu bam Huy.
  // ================== CHINH THUMBNAIL ANH DAU (v9.45) ==================
  // Hop thoai "Adjust thumbnail" cua Etsy dung thu vien react-zoom-pan-pinch: anh PHU KIN khung
  // (cover) o zoom 1, vi tri ghi o style "transform: translate3d(tx, ty, 0) scale(s)" (goc toa do
  // tren-trai), thanh zoom la <input type="range" min=1 max=2>. Ba khung xem truoc (Square/Portrait/
  // Landscape) deu tinh tu CUNG 1 vung nay. Nguoi dung da kiem chung truc tiep tren trang that:
  // dat gia tri thanh zoom bang script -> scale doi; gia lap keo chuot (mousedown/move/up) +60/+40px
  // -> translate doi DUNG +60/+40px. Nen script tai hien duoc chinh xac vung nguoi dung chon truoc.
  //
  // Cau hinh luu dang CHUAN HOA { zoom, cx, cy }: tam khung roi vao diem (cx, cy) (0..1) cua anh —
  // khong phu thuoc kich thuoc khung (khung cua script va cua Etsy khac nhau).

  // Anh vua xem cho khung chinh (giu dung ti le anh, khong bi cat nhu thumbnail 180x135)
  function linhAnhVuaXem(url) {
    return laDataUrl(url) ? url : url.replace('il_fullxfull', 'il_794xN');
  }

  // Tu cau hinh chuan hoa -> transform trong 1 khung W x H, anh hien thi (o zoom 1) dispW x dispH.
  // Kep trong bien giong thu vien cua Etsy (anh luon phu kin khung, khong lo vien trong).
  function tinhTransformThumbnail(W, H, dispW, dispH, cfg) {
    const s = cfg.zoom;
    const tx = Math.min(0, Math.max(W - dispW * s, W / 2 - cfg.cx * dispW * s));
    const ty = Math.min(0, Math.max(H - dispH * s, H / 2 - cfg.cy * dispH * s));
    return { tx, ty, s };
  }

  function cauHinhTuTransform(W, H, dispW, dispH, tx, ty, s) {
    return { zoom: s, cx: (W / 2 - tx) / s / dispW, cy: (H / 2 - ty) / s / dispH };
  }

  // Kich thuoc anh "phu kin" khung W x H o zoom 1
  function kichThuocPhuKin(W, H, iw, ih) {
    const k = Math.max(W / iw, H / ih);
    return { dispW: iw * k, dispH: ih * k };
  }

  // Khung chinh thumbnail trong bang chon anh. Tra ve Promise<{zoom,cx,cy} | 'xoa' | null(huy)>.
  function moKhungThumbnail(url, cfgCu) {
    return new Promise((resolve) => {
      const K = 360; // khung vuong giong khung cua Etsy
      const lop = document.createElement('div');
      lop.style.cssText =
        'position:fixed;inset:0;z-index:1000001;background:rgba(17,24,39,.65);display:flex;align-items:center;justify-content:center;font-family:sans-serif;';
      const nutNho = 'width:30px;height:30px;border:1px solid #D1D5DB;border-radius:6px;background:#fff;cursor:pointer;font-size:16px;';
      const xemTruoc = (ten, w, h) =>
        `<div style="text-align:center;font-size:11px;color:#6B7280;"><div data-xem="${w}x${h}" style="width:${w}px;height:${h}px;overflow:hidden;position:relative;border-radius:6px;background:#F3F4F6;margin:0 auto 4px;"><img style="position:absolute;left:0;top:0;transform-origin:0 0;max-width:none;"></div>${ten}</div>`;
      lop.innerHTML = `
        <div style="background:#fff;border-radius:12px;padding:16px;width:min(640px,94vw);box-shadow:0 12px 40px rgba(0,0,0,.35);">
          <div style="font-weight:bold;font-size:15px;margin-bottom:4px;">✂️ Chỉnh thumbnail ảnh đầu</div>
          <div style="font-size:12px;color:#6B7280;margin-bottom:10px;">Kéo ảnh để chọn vùng hiển thị, chỉnh độ phóng bằng thanh trượt. Ảnh gốc KHÔNG bị cắt — sau khi upload, script tự áp vùng này vào "Adjust thumbnails" của Etsy.</div>
          <div style="display:flex;gap:16px;flex-wrap:wrap;align-items:flex-start;">
            <div>
              <div id="ea-tb-khung" style="width:${K}px;height:${K}px;overflow:hidden;position:relative;border-radius:8px;background:#F3F4F6;cursor:grab;touch-action:none;user-select:none;">
                <img id="ea-tb-anh" draggable="false" style="position:absolute;left:0;top:0;transform-origin:0 0;max-width:none;pointer-events:none;">
                <div id="ea-tb-cho" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#6B7280;font-size:13px;">Đang tải ảnh...</div>
              </div>
              <div style="display:flex;align-items:center;gap:8px;margin-top:8px;">
                <button id="ea-tb-nho" style="${nutNho}">−</button>
                <input id="ea-tb-zoom" type="range" min="1" max="2" step="0.01" value="1" style="flex:1;">
                <button id="ea-tb-to" style="${nutNho}">+</button>
              </div>
            </div>
            <div style="display:flex;flex-direction:column;gap:10px;">
              <div style="font-size:12px;font-weight:bold;color:#374151;">Khách sẽ thấy</div>
              <div style="display:flex;gap:10px;align-items:flex-end;">${xemTruoc('Square', 96, 96)}${xemTruoc('Portrait', 80, 100)}</div>
              ${xemTruoc('Landscape', 120, 96)}
            </div>
          </div>
          <div style="display:flex;justify-content:space-between;gap:8px;margin-top:14px;">
            <div style="display:flex;gap:8px;">
              <button id="ea-tb-datlai" style="padding:7px 12px;border:1px solid #D1D5DB;border-radius:6px;background:#fff;cursor:pointer;">Về giữa</button>
              ${cfgCu ? '<button id="ea-tb-xoa" style="padding:7px 12px;border:1px solid #FCA5A5;color:#B91C1C;border-radius:6px;background:#fff;cursor:pointer;">Bỏ chỉnh</button>' : ''}
            </div>
            <div style="display:flex;gap:8px;">
              <button id="ea-tb-huy" style="padding:7px 14px;border:1px solid #D1D5DB;border-radius:6px;background:#fff;cursor:pointer;">Huỷ</button>
              <button id="ea-tb-luu" disabled style="padding:7px 16px;border:none;border-radius:6px;background:#F56400;color:#fff;font-weight:bold;cursor:pointer;opacity:.5;">Lưu</button>
            </div>
          </div>
        </div>`;
      document.body.appendChild(lop);

      const $ = (id) => lop.querySelector('#' + id);
      const anh = $('ea-tb-anh');
      const oZoom = $('ea-tb-zoom');
      let iw = 0;
      let ih = 0;
      let cfg = cfgCu ? { ...cfgCu } : { zoom: 1, cx: 0.5, cy: 0.5 };

      const veKhung = (img, W, H) => {
        const { dispW, dispH } = kichThuocPhuKin(W, H, iw, ih);
        const t = tinhTransformThumbnail(W, H, dispW, dispH, cfg);
        img.style.width = `${dispW}px`;
        img.style.height = `${dispH}px`;
        img.style.transform = `translate(${t.tx}px, ${t.ty}px) scale(${t.s})`;
        return { dispW, dispH, t };
      };
      const ve = () => {
        if (!iw) return;
        // Kep lai cau hinh theo khung chinh (de cac khung xem truoc cung dung vung da kep)
        const { dispW, dispH, t } = veKhung(anh, K, K);
        cfg = cauHinhTuTransform(K, K, dispW, dispH, t.tx, t.ty, t.s);
        lop.querySelectorAll('[data-xem]').forEach((o) => {
          const [w, h] = o.dataset.xem.split('x').map(Number);
          veKhung(o.querySelector('img'), w, h);
        });
        oZoom.value = String(cfg.zoom);
      };
      const datZoom = (z) => {
        cfg.zoom = Math.min(2, Math.max(1, Math.round(z * 100) / 100));
        ve();
      };

      anh.onload = () => {
        iw = anh.naturalWidth;
        ih = anh.naturalHeight;
        $('ea-tb-cho').remove();
        lop.querySelectorAll('[data-xem] img').forEach((x) => (x.src = anh.src));
        const nutLuu = $('ea-tb-luu');
        nutLuu.disabled = false;
        nutLuu.style.opacity = '1';
        ve();
      };
      anh.onerror = () => ($('ea-tb-cho').textContent = '❌ Không tải được ảnh');
      anh.src = linhAnhVuaXem(url);

      // Keo bang chuot/that (su kien THAT cua nguoi dung, khong lien quan gioi han isTrusted)
      const khung = $('ea-tb-khung');
      let keo = null;
      khung.addEventListener('pointerdown', (e) => {
        if (!iw) return;
        const { dispW, dispH } = kichThuocPhuKin(K, K, iw, ih);
        const t = tinhTransformThumbnail(K, K, dispW, dispH, cfg);
        keo = { x: e.clientX, y: e.clientY, tx: t.tx, ty: t.ty, dispW, dispH };
        khung.setPointerCapture(e.pointerId);
        khung.style.cursor = 'grabbing';
      });
      khung.addEventListener('pointermove', (e) => {
        if (!keo) return;
        const tx = keo.tx + (e.clientX - keo.x);
        const ty = keo.ty + (e.clientY - keo.y);
        cfg = cauHinhTuTransform(K, K, keo.dispW, keo.dispH, tx, ty, cfg.zoom);
        ve();
      });
      const thaKeo = () => {
        keo = null;
        khung.style.cursor = 'grab';
      };
      khung.addEventListener('pointerup', thaKeo);
      khung.addEventListener('pointercancel', thaKeo);
      khung.addEventListener(
        'wheel',
        (e) => {
          e.preventDefault();
          datZoom(cfg.zoom + (e.deltaY < 0 ? 0.05 : -0.05));
        },
        { passive: false }
      );
      oZoom.addEventListener('input', () => datZoom(Number(oZoom.value)));
      $('ea-tb-nho').onclick = () => datZoom(cfg.zoom - 0.1);
      $('ea-tb-to').onclick = () => datZoom(cfg.zoom + 0.1);
      $('ea-tb-datlai').onclick = () => {
        cfg = { zoom: 1, cx: 0.5, cy: 0.5 };
        ve();
      };

      const dong = (kq) => {
        lop.remove();
        resolve(kq);
      };
      $('ea-tb-huy').onclick = () => dong(null);
      if ($('ea-tb-xoa')) $('ea-tb-xoa').onclick = () => dong('xoa');
      $('ea-tb-luu').onclick = () => dong({ zoom: cfg.zoom, cx: cfg.cx, cy: cfg.cy });
    });
  }

  async function choDieuKien(hamKiemTra, thoiHanMs, buocMs = 250) {
    const moc = Date.now();
    while (Date.now() - moc < thoiHanMs) {
      const kq = hamKiemTra();
      if (kq) return kq;
      await cho(buocMs);
    }
    return null;
  }

  function docTransformThumbnail(el) {
    const m = /translate3d\(\s*(-?[\d.]+)px,\s*(-?[\d.]+)px[^)]*\)\s*scale\(\s*([\d.]+)\s*\)/.exec(el.style.transform || '');
    return m ? { tx: Number(m[1]), ty: Number(m[2]), s: Number(m[3]) } : null;
  }

  // Gia lap keo chuot tren anh trong hop thoai Etsy (da kiem chung: dich chuyen dung 1:1 theo pixel)
  async function keoAnhThumbnail(el, dx, dy) {
    const r = el.parentElement.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const ban = (loai, cx, cy, nut) =>
      el.dispatchEvent(new MouseEvent(loai, { bubbles: true, cancelable: true, clientX: cx, clientY: cy, button: 0, buttons: nut }));
    ban('mousedown', x, y, 1);
    const SO_BUOC = 12;
    for (let i = 1; i <= SO_BUOC; i++) {
      ban('mousemove', x + (dx * i) / SO_BUOC, y + (dy * i) / SO_BUOC, 1);
      await cho(16);
    }
    // v9.66: 1 nhip "dung yen" (cung toa do) ngay truoc khi tha -> van toc = 0. Khong co nhip nay thu vien
    // react-zoom-pan-pinch tinh van toc cua nhip cuoi va cho anh TROI THEM theo quan tinh sau khi tha chuot
    // (lech khoi vi tri da tinh, co khi troi tan mep).
    ban('mousemove', x + dx, y + dy, 1);
    ban('mouseup', x + dx, y + dy, 0);
  }

  // v9.66: Chrome DUNG HAN requestAnimationFrame o tab AN. Thanh zoom cua Etsy phong anh bang hieu ung (chay
  // tren requestAnimationFrame) nen o tab an anh KHONG BAO GIO duoc phong; luc script keo, thu vien con HUY
  // luon lan phong dang cho -> anh ket o zoom 1, keo bi chan o mep -> "khong keo duoc anh". Khong co cach
  // ep trang chay hieu ung khi tab an, nen buoc nay CHO toi khi nguoi dung quay lai tab roi tu lam tiep
  // (ca Publish) — thay vi bo do giua chung. Tieu de tab doi thanh "⏸ ..." de de nhan ra tab dang cho.
  async function choTabHien(thongBao) {
    if (document.visibilityState !== 'hidden') return;
    const tieuDeCu = document.title;
    document.title = '⏸ Quay lại tab này — ' + tieuDeCu;
    hienThongBao(thongBao, '#F59E0B', 0);
    console.log('[Etsy Auto] Tab đang ẩn — chờ quay lại tab để chỉnh thumbnail');
    await new Promise((xong) => {
      const kiemTra = () => {
        if (document.visibilityState === 'hidden') return;
        document.removeEventListener('visibilitychange', kiemTra);
        xong();
      };
      document.addEventListener('visibilitychange', kiemTra);
    });
    if (document.title.startsWith('⏸ Quay lại tab này — ')) document.title = tieuDeCu;
    await cho(300);
  }

  const THONG_BAO_CHO_TAB_THUMBNAIL =
    '⏸ Đã upload xong — đang CHỜ bạn quay lại tab này để chỉnh thumbnail (Chrome tạm dừng hiệu ứng zoom ở tab ẩn). ' +
    'Quay lại là script tự chỉnh tiếp và Publish.';

  // Sau khi upload xong: mo "Adjust thumbnails", dat zoom + vi tri theo cfg, kiem tra lai, bam Apply.
  // Tra ve { ok, chiTiet }. Neu buoc keo khong co tac dung thi DE MO hop thoai (zoom da dat) cho
  // nguoi dung tu keo not — khong bam Apply mot vung sai.
  async function apDungThumbnailEtsy(cfg) {
    const nut = await choDieuKien(() => {
      const n = document.querySelector('[data-testid="adjust_thumbnail_button"]');
      return n && !n.disabled && n.getAttribute('aria-disabled') !== 'true' && dangHienThi(n) ? n : null;
    }, 15000);
    if (!nut) return { ok: false, chiTiet: 'không thấy nút "Adjust thumbnails" (hoặc nút vẫn bị khoá)' };
    await choTabHien(THONG_BAO_CHO_TAB_THUMBNAIL);
    nut.click();

    const hop = await choDieuKien(() => {
      const thanh = document.querySelector('input[aria-label="Adjust thumbnail zoom level"]');
      const dlg = thanh && thanh.closest('[role="dialog"]');
      const vo = dlg && dlg.querySelector('.react-transform-wrapper');
      const noiDung = vo && vo.querySelector('.react-transform-component');
      const img = noiDung && noiDung.querySelector('img');
      return img && img.complete && img.naturalWidth && img.offsetWidth && docTransformThumbnail(noiDung)
        ? { thanh, dlg, vo, noiDung, img }
        : null;
    }, 15000);
    if (!hop) return { ok: false, chiTiet: 'hộp thoại "Adjust thumbnail" không mở/không tải xong ảnh' };
    const { thanh, dlg, vo, noiDung, img } = hop;

    // 1) Zoom: dat gia tri thanh truot (React nhan qua setter goc + su kien input/change), roi CHO toi khi anh
    // thuc su phong xong (hieu ung zoom). Tab bi an giua chung -> cho quay lai tab, dat lai zoom.
    const datZoom = () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(thanh, String(cfg.zoom));
      thanh.dispatchEvent(new Event('input', { bubbles: true }));
      thanh.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const daPhongXong = () => {
      const t = docTransformThumbnail(noiDung);
      return t && Math.abs(t.s - cfg.zoom) < 0.02;
    };
    let phongXong = false;
    for (let lan = 0; lan < 3 && !phongXong; lan++) {
      await choTabHien(THONG_BAO_CHO_TAB_THUMBNAIL);
      datZoom();
      phongXong = !!(await choDieuKien(daPhongXong, 3000, 100));
    }
    if (!phongXong) console.warn('[Etsy Auto] Zoom thumbnail chưa đạt', cfg.zoom, docTransformThumbnail(noiDung));
    await cho(150);

    // 2) Vi tri: tinh dich chuyen can thiet tu transform hien tai, keo, doc lai, lap toi da 3 lan
    let keoDuoc = true;
    let lech = Infinity;
    for (let lan = 0; lan < 3; lan++) {
      const hienTai = docTransformThumbnail(noiDung);
      if (!hienTai) break;
      const W = vo.clientWidth;
      const H = vo.clientHeight;
      const dich = tinhTransformThumbnail(W, H, img.offsetWidth, img.offsetHeight, { ...cfg, zoom: hienTai.s });
      const dx = dich.tx - hienTai.tx;
      const dy = dich.ty - hienTai.ty;
      lech = Math.max(Math.abs(dx), Math.abs(dy));
      if (lech < 1.5) break;
      await choTabHien(THONG_BAO_CHO_TAB_THUMBNAIL);
      await keoAnhThumbnail(noiDung, dx, dy);
      await choNhip(400);
      const sau = docTransformThumbnail(noiDung);
      if (sau && Math.abs(sau.tx - hienTai.tx) < 0.5 && Math.abs(sau.ty - hienTai.ty) < 0.5) {
        keoDuoc = false;
        break;
      }
    }
    if (!keoDuoc) {
      return { ok: false, chiTiet: 'đã đặt độ phóng nhưng không kéo được ảnh — bạn kéo tay rồi bấm Apply (hộp thoại đang mở)' };
    }

    // 3) Apply
    const nutApply = [...dlg.querySelectorAll('button')].find((b) => b.textContent.trim().toLowerCase() === 'apply' && !b.disabled);
    if (!nutApply) return { ok: false, chiTiet: 'không thấy nút "Apply" — bạn kiểm tra rồi bấm Apply (hộp thoại đang mở)' };
    nutApply.click();
    const daDong = await choDieuKien(() => !thanh.isConnected || !dangHienThi(thanh), 5000);
    return daDong
      ? { ok: true, chiTiet: `zoom ${cfg.zoom.toFixed(2)}` }
      : { ok: false, chiTiet: 'đã bấm Apply nhưng hộp thoại chưa đóng — bạn kiểm tra giúp' };
  }

  // tuyChon (v9.54): { dsPerso } — co thi them phan sua Custom options NGAY TRONG hop thoai nay;
  // { truocKhiDan: true } — hop thoai mo luc BAT DAU Alt+V (chua dan gi) nen cho phep khong chon anh.
  // Ket qua them: customOptions (mang o da sua, neu co dsPerso).
  function moBangChonAnh(goi, soAnhDangCo, conLai, soBangSizeCoDinh = 0, tuyChon = {}) {
    gdPhatAm('canBan');
    const coCustom = !!(tuyChon.dsPerso && tuyChon.dsPerso.length);
    const coLamSach = !!tuyChon.lamSach; // v9.72: phan "Tieu de" (ket qua lamSachTieuDeListing)
    const truocKhiDan = !!tuyChon.truocKhiDan;
    return new Promise((resolve) => {
      const lop = document.createElement('div');
      lop.style.cssText = `
        position:fixed; inset:0; z-index:1000000; background:rgba(17,24,39,.6);
        display:flex; align-items:center; justify-content:center; font-family:sans-serif;
      `;

      const hop = document.createElement('div');
      hop.style.cssText = `
        background:#fff; border-radius:12px; width:min(760px,94vw); max-height:88vh;
        display:flex; flex-direction:column; overflow:hidden; box-shadow:0 12px 40px rgba(0,0,0,.35);
      `;

      hop.innerHTML = `
        <div style="background:linear-gradient(135deg,#F56400,#FF8C42);color:#fff;padding:12px 16px;font-weight:bold;font-size:15px;">
          ${truocKhiDan ? `📝 Chọn ảnh${coCustom ? ' + Custom options' : ''}${coLamSach ? ' + tiêu đề' : ''} trước khi dán` : '🖼️ Chọn ảnh để tự upload'}
        </div>
        <div id="ea-up-than" style="flex:1 1 auto;min-height:0;overflow:auto;">
        <div style="padding:10px 16px;font-size:12px;color:#374151;border-bottom:1px solid #E5E7EB;line-height:1.6;">
          Listing nguồn: ${
            /^\d+$/.test(String(goi.listingId || ''))
              ? `<a href="https://www.etsy.com/listing/${goi.listingId}" target="_blank" rel="noopener noreferrer" style="color:#1D4ED8;font-weight:bold;">${thoatHtml((goi.tieuDe || '(không rõ tiêu đề)').slice(0, 90))}</a>`
              : `<b>${thoatHtml((goi.tieuDe || '(không rõ tiêu đề)').slice(0, 90))}</b>`
          }
        </div>
        ${
          coLamSach
            ? `<details id="ea-up-lamsach" open style="border-bottom:1px solid #E5E7EB;">
                 <summary style="padding:8px 16px;cursor:pointer;font-weight:bold;font-size:13px;color:#047857;">🧹 Tiêu đề theo rule Etsy — chọn bản dùng</summary>
                 <div id="ea-up-lamsach-thanh" style="padding:0 16px 4px;"></div>
               </details>`
            : ''
        }
        ${
          coCustom
            ? `<details id="ea-up-custom" open style="border-bottom:1px solid #E5E7EB;">
                 <summary style="padding:8px 16px;cursor:pointer;font-weight:bold;font-size:13px;color:#1D4ED8;">⚙️ Custom options (<span id="ea-up-custom-dem"></span>) — tick ô nào sẽ tạo, sửa nếu cần</summary>
                 <div id="ea-up-custom-thanh" style="padding:0 16px 4px;"></div>
                 <label style="display:block;padding:2px 16px 8px;font-size:12px;color:#374151;cursor:pointer;"><input type="checkbox" id="ea-up-luonhoi" checked> Luôn hiện phần này khi dán <span style="color:#6B7280;">(tắt thì Custom options dán thẳng không hỏi; Alt+Shift+V vẫn hiện)</span></label>
               </details>`
            : ''
        }
        <div id="ea-up-luoi" style="padding:12px 16px;display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:10px;"></div>
        </div>
        <div style="padding:10px 16px;border-top:1px solid #E5E7EB;font-size:12px;color:#374151;flex-shrink:0;">
          ${
            soAnhDangCo > 0
              ? `<div style="margin-bottom:6px;padding:8px;background:#FFFBEB;border:1px solid #FDE68A;border-radius:6px;line-height:1.5;">
                   Ảnh mới được thêm vào <b>cuối</b> lưới — upload xong bạn tự kéo lên đầu rồi mới lưu.
                 </div>
                 <label style="display:block;cursor:pointer;"><input type="radio" name="ea-up-xong" value="khong" checked disabled autocomplete="off"> Dừng lại sau khi upload, tôi tự kéo ảnh + tự lưu</label>`
              : `<div style="margin-bottom:6px;font-weight:bold;">Sau khi upload xong:</div>
                 <label style="display:block;margin-bottom:3px;cursor:pointer;"><input type="radio" name="ea-up-xong" value="publish" autocomplete="off"> Bấm hộ <b>Publish copy with changes</b> — đăng bán công khai ngay, khó lùi lại</label>
                 <label style="display:block;margin:0 0 3px 22px;cursor:pointer;color:#57534E;"><input type="checkbox" id="ea-up-dongtab" autocomplete="off"${docGiaTriLuu(KHOA_DONG_TAB_SAU_PUBLISH) === '1' ? ' checked' : ''}> Publish xong thì tự đóng tab (đếm ngược 5s, bấm để huỷ)</label>
                 <label style="display:block;cursor:pointer;"><input type="radio" name="ea-up-xong" value="khong" checked autocomplete="off"> Dừng lại, tôi tự bấm lưu</label>`
          }
        </div>
 <div style="padding:12px 16px;border-top:1px solid #E5E7EB;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-shrink:0;">
          <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;min-width:0;">
            <div id="ea-up-dem" style="font-size:12px;font-weight:bold;color:#374151;"></div>
            <button id="ea-up-bochon" type="button" title="Bỏ chọn hết ảnh sản phẩm để tự upload từ máy. Ảnh bảng size trong thư viện 📐 vẫn được dán." style="padding:4px 10px;background:#fff;color:#374151;border:1px solid #D1D5DB;border-radius:6px;cursor:pointer;font-size:12px;white-space:nowrap;">☐ Bỏ chọn tất cả ảnh</button>
            <label title="Số ảnh mỗi lô upload: nhỏ hơn thì ổn định hơn khi mạng/proxy chậm (đẩy từng lô, đợi Etsy xong mới đẩy lô tiếp); ${KICH_THUOC_LO_TOI_DA} = đẩy hết một lần. Được nhớ lại cho lần sau." style="font-size:12px;color:#374151;cursor:pointer;white-space:nowrap;">Ảnh/lô <input id="ea-up-lo" type="number" min="1" max="${KICH_THUOC_LO_TOI_DA}" value="${docSoAnhMoiLo()}" autocomplete="off" style="width:48px;padding:2px 4px;border:1px solid #D1D5DB;border-radius:6px;"></label>
          </div>
          <div style="display:flex;gap:8px;">
            <button id="ea-up-huy" style="padding:8px 14px;background:#fff;color:#374151;border:1px solid #D1D5DB;border-radius:6px;cursor:pointer;">${truocKhiDan ? 'Huỷ (không dán)' : 'Huỷ'}</button>
            <button id="ea-up-ok" style="padding:8px 16px;background:#F56400;color:#fff;border:none;border-radius:6px;font-weight:bold;cursor:pointer;">${truocKhiDan ? 'Bắt đầu dán + upload' : 'Bắt đầu upload'}</button>
          </div>
        </div>
      `;

      lop.appendChild(hop);
      document.body.appendChild(lop);

      // Etsy (trang SPA, khong reload trang thuc su) cung voi tinh nang "nho lai gia tri form" cua
      // trinh duyet co the giu lai radio da chon o LAN TRUOC (cung "name") va tu tich san no vao
      // lan mo hop thoai KE TIEP, du HTML vua nhoi vao luon ghi "khong" la checked. Ep lai bang tay
      // (gan .checked THAY VI chi dua vao thuoc tinh checked trong chuoi HTML) de dam bao luon dung
      // mac dinh "Dừng lại, tôi tự bấm lưu" (hoac "khong" disabled khi listing dich da co san anh).
      const oRadioMacDinh = hop.querySelector('input[name="ea-up-xong"][value="khong"]');
      if (oRadioMacDinh) oRadioMacDinh.checked = true;

      const luoi = hop.querySelector('#ea-up-luoi');
      const oDem = hop.querySelector('#ea-up-dem');
      const nutOk = hop.querySelector('#ea-up-ok');
      // v11.1: 0 anh san pham = chi dan anh bang size (thu vien 📐) neu co, khong Publish/thumbnail
      const choPhepKhongChon = truocKhiDan || soBangSizeCoDinh > 0;
      const nutBoChon = hop.querySelector('#ea-up-bochon');

      // Phan Tieu de & Tag (neu co)
      let boTdTag = null;
      if (coLamSach) {
        boTdTag = taoBoChonTieuDe(tuyChon.lamSach);
        hop.querySelector('#ea-up-lamsach-thanh').appendChild(boTdTag.el);
      }

      // Phan Custom options (neu co): thanh phan dung chung voi hop thoai rieng
      let boCustom = null;
      if (coCustom) {
        boCustom = taoBoSuaCustomOptions(tuyChon.dsPerso);
        hop.querySelector('#ea-up-custom-thanh').appendChild(boCustom.el);
        const capNhatDemCustom = () => {
          hop.querySelector('#ea-up-custom-dem').textContent = `${boCustom.soDaChon()} ô sẽ tạo`;
        };
        boCustom.khiDoi = capNhatDemCustom;
        capNhatDemCustom();
      }

      // Trang thai thu tu: mang cac CHI SO GOC (trong goi.anh) theo DUNG thu tu se upload.
      // Mac dinh: chon san moi anh KHONG nghi la bang size, giu nguyen thu tu carousel ban dau.
      let thuTu = [];
      goi.anh.forEach((anh, i) => {
        const nghiBangSize = typeof anh.bang === 'boolean' ? anh.bang : laAnhBangSize(anh.alt);
        if (!nghiBangSize) thuTu.push(i);
      });
      const thuTuMacDinh = [...thuTu];

      // Cau hinh thumbnail theo CHI SO ANH (v9.45). Chi ap dung khi listing dich dang trong (anh
      // vua upload moi la anh dau cua Etsy) va chi lay cau hinh cua anh dang dung #1 luc bam upload.
      const choPhepThumbnail = soAnhDangCo === 0;
      const cauHinhThumbnail = new Map();

      // Ve lai toan bo luoi: anh DA CHON hien truoc (theo dung thu tu upload, danh so #1, #2...
      // kem nut ◀▶ de doi cho), anh CHUA CHON hien sau (giu nguyen thu tu carousel goc).
      function ve() {
        const daChon = new Set(thuTu);
        const chuaChon = goi.anh.map((_, i) => i).filter((i) => !daChon.has(i));
        const thuTuHienThi = [...thuTu, ...chuaChon];

        luoi.innerHTML = thuTuHienThi
          .map((i) => {
            const anh = goi.anh[i];
            const daDuocChon = daChon.has(i);
            const viTri = daDuocChon ? thuTu.indexOf(i) : -1;
            const nghiBangSize = typeof anh.bang === 'boolean' ? anh.bang : laAnhBangSize(anh.alt);
            return `
          <div data-i="${i}" draggable="${daDuocChon ? 'true' : 'false'}" style="display:block; border:2px solid ${daDuocChon ? '#F56400' : '#E5E7EB'}; border-radius:8px; overflow:hidden; position:relative; background:#F9FAFB; cursor:${daDuocChon ? 'grab' : 'default'};">
            <img src="${linhThuNho(anh.url)}" style="width:100%;height:110px;object-fit:cover;display:block;pointer-events:none;" loading="lazy">
            ${
              !daDuocChon && nghiBangSize
                ? `<button data-act="copy" data-i="${i}" title="Copy link ảnh này (rồi dán vào thư viện Ảnh bảng size)" style="position:absolute;top:6px;right:6px;width:22px;height:22px;border:1px solid #D1D5DB;border-radius:4px;background:#fff;cursor:pointer;font-size:11px;padding:0;line-height:1;z-index:2;">📋</button>`
                : ''
            }
            ${
              choPhepThumbnail && viTri === 0
                ? `<button data-act="thumb" data-i="${i}" title="${cauHinhThumbnail.has(i) ? 'Đã chỉnh thumbnail — bấm để sửa' : 'Chỉnh thumbnail (vùng hiển thị) của ảnh đầu'}" style="position:absolute;top:6px;right:6px;height:22px;padding:0 5px;border:1px solid ${cauHinhThumbnail.has(i) ? '#16A34A' : '#D1D5DB'};border-radius:4px;background:${cauHinhThumbnail.has(i) ? '#DCFCE7' : '#fff'};cursor:pointer;font-size:11px;line-height:1;z-index:2;">✂️${cauHinhThumbnail.has(i) ? '✓' : ''}</button>`
                : ''
            }
            <div style="padding:4px 4px;font-size:10px;color:#6B7280;line-height:1.3;height:22px;display:flex;align-items:center;justify-content:center;gap:3px;">
              ${
                daDuocChon
                  ? `<button data-act="lui" data-i="${i}" ${viTri === 0 ? 'disabled' : ''} title="Đưa lên trước" style="width:20px;height:18px;border:1px solid #D1D5DB;border-radius:3px;background:#fff;cursor:pointer;font-size:10px;padding:0;line-height:1;">◀</button>
                     <b style="color:#F56400;white-space:nowrap;">#${viTri + 1}</b>
                     <button data-act="toi" data-i="${i}" ${viTri === thuTu.length - 1 ? 'disabled' : ''} title="Đưa xuống sau" style="width:20px;height:18px;border:1px solid #D1D5DB;border-radius:3px;background:#fff;cursor:pointer;font-size:10px;padding:0;line-height:1;">▶</button>`
                  : nghiBangSize
                    ? 'nghi là bảng size'
                    : 'chưa chọn'
              }
            </div>
            <label style="position:absolute;top:6px;left:6px;width:18px;height:18px;cursor:pointer;">
              <input type="checkbox" data-i="${i}" ${daDuocChon ? 'checked' : ''} style="width:18px;height:18px;cursor:pointer;margin:0;">
            </label>
          </div>`;
          })
          .join('');

        capNhatDem();
      }
      ve();

      // Uy quyen su kien vao container luoi (thay vi gan tung the), vi luoi duoc VE LAI toan bo
      // moi lan doi trang thai — gan rieng le se mat het listener sau moi lan render.
      luoi.addEventListener('change', (e) => {
        if (e.target.type !== 'checkbox') return;
        const i = Number(e.target.dataset.i);
        if (e.target.checked) {
          if (!thuTu.includes(i)) thuTu.push(i);
        } else {
          thuTu = thuTu.filter((x) => x !== i);
        }
        ve();
      });

      luoi.addEventListener('click', async (e) => {
        const nut = e.target.closest('button[data-act]');
        if (!nut) return;
        const i = Number(nut.dataset.i);
        if (nut.dataset.act === 'thumb') {
          const kq = await moKhungThumbnail(goi.anh[i].url, cauHinhThumbnail.get(i));
          if (kq === 'xoa') cauHinhThumbnail.delete(i);
          else if (kq) cauHinhThumbnail.set(i, kq);
          ve();
          return;
        }
        if (nut.dataset.act === 'copy') {
          const ok = await ghiClipboard(goi.anh[i].url);
          hienThongBao(
            ok
              ? '📋 Đã copy link ảnh bảng size — mở nút "Ảnh bảng size" trên panel rồi bấm "Dán"'
              : '❌ Không copy được link',
            ok ? '#059669' : '#DC2626'
          );
          return;
        }
        const p = thuTu.indexOf(i);
        if (p === -1) return;
        if (nut.dataset.act === 'lui' && p > 0) {
          [thuTu[p - 1], thuTu[p]] = [thuTu[p], thuTu[p - 1]];
          ve();
        } else if (nut.dataset.act === 'toi' && p < thuTu.length - 1) {
          [thuTu[p + 1], thuTu[p]] = [thuTu[p], thuTu[p + 1]];
          ve();
        }
      });

      // Keo-tha de sap xep — day la hop thoai CUA CHINH SCRIPT, nguoi dung that su cam chuot keo
      // (khong phai su kien gia lap gui vao trang Etsy), nen KHONG dinh gioi han isTrusted da gap
      // o buoc sap xep luoi anh chinh. Van giu nut ◀▶ song song — keo-tha chi la them lua chon.
      let dangKeoChiSo = null;
      luoi.addEventListener('dragstart', (e) => {
        const the = e.target.closest('[data-i]');
        const i = the ? Number(the.dataset.i) : NaN;
        if (!the || !thuTu.includes(i)) {
          e.preventDefault();
          return;
        }
        dangKeoChiSo = i;
        the.style.opacity = '.4';
        try {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', String(i));
        } catch (err) {
          /* mot so trinh duyet cu khong ho tro setData voi 'text/plain' — bo qua, van keo duoc */
        }
      });
      luoi.addEventListener('dragover', (e) => {
        if (dangKeoChiSo === null) return;
        const the = e.target.closest('[data-i]');
        const i = the ? Number(the.dataset.i) : NaN;
        if (!the || !thuTu.includes(i)) return;
        e.preventDefault(); // bat buoc de trinh duyet cho phep tha
      });
      luoi.addEventListener('drop', (e) => {
        if (dangKeoChiSo === null) return;
        e.preventDefault();
        const the = e.target.closest('[data-i]');
        const iDich = the ? Number(the.dataset.i) : NaN;
        const iNguon = dangKeoChiSo;
        dangKeoChiSo = null;
        if (!the || iDich === iNguon || !thuTu.includes(iDich)) return;

        // Chen iNguon vao NGAY TRUOC vi tri hien tai cua iDich (sau khi da bo iNguon ra) —
        // de tha "len" mot anh la anh nguon nhay ra dung truoc no.
        const pNguon = thuTu.indexOf(iNguon);
        thuTu.splice(pNguon, 1);
        const pDich = thuTu.indexOf(iDich);
        thuTu.splice(pDich, 0, iNguon);
        ve();
      });
      luoi.addEventListener('dragend', () => {
        // Neu tha ra ngoai vung hop le (khong qua 'drop'), ve() lai de xoa hieu ung mo the dang keo
        dangKeoChiSo = null;
        ve();
      });

      nutBoChon.onclick = () => {
        thuTu = thuTu.length ? [] : thuTuMacDinh.length ? [...thuTuMacDinh] : goi.anh.map((_, i) => i);
        ve();
      };
      function capNhatDem() {
        const soChon = thuTu.length;
        const quaNhieu = soChon > conLai;
        oDem.textContent = quaNhieu
          ? `Quá 20 ảnh: chọn ${soChon}, chỉ còn chỗ cho ${conLai}`
          : soChon === 0 && soBangSizeCoDinh > 0
            ? `Không dán ảnh sản phẩm, vẫn dán ${soBangSizeCoDinh} ảnh bảng size`
            : soChon === 0 && truocKhiDan
              ? 'Không upload ảnh nào'
              : `Đang chọn ${soChon} ảnh`;
        oDem.style.color = quaNhieu ? '#DC2626' : soChon === 0 && !choPhepKhongChon ? '#DC2626' : soChon === 0 ? '#1D4ED8' : '#374151';
        nutBoChon.textContent = soChon ? '☐ Bỏ chọn tất cả ảnh' : '☑ Chọn lại ảnh';
        nutOk.disabled = quaNhieu || (soChon === 0 && !choPhepKhongChon);
        nutOk.style.opacity = nutOk.disabled ? '.5' : '1';
        nutOk.style.cursor = nutOk.disabled ? 'not-allowed' : 'pointer';
      }

      const dong = (ketQua) => {
        lop.remove();
        resolve(ketQua);
      };

      hop.querySelector('#ea-up-huy').onclick = () => dong(null);
      lop.addEventListener('click', (e) => {
        if (e.target === lop) dong(null);
      });
      nutOk.onclick = () => {
        if (boCustom && boCustom.kiemTra()) {
          hop.querySelector('#ea-up-custom').open = true; // mo phan Custom options de thay loi
          return;
        }
        // Khong chon anh san pham thi khong tu Publish (chi dan anh bang size)
        const hanhDong = thuTu.length ? hop.querySelector('input[name="ea-up-xong"]:checked').value : 'khong';
        const oLo = hop.querySelector('#ea-up-lo');
        const soLo = oLo ? chuanHoaSoAnhMoiLo(oLo.value) : null;
        if (oLo && !soLo) {
          oLo.focus();
          oLo.style.borderColor = '#DC2626';
          hienThongBao(`⚠️ "Số ảnh mỗi lô" phải là số nguyên từ 1 đến ${KICH_THUOC_LO_TOI_DA}.`, '#DC2626');
          return;
        }
        if (soLo) luuGiaTri(KHOA_SO_ANH_MOI_LO, String(soLo));
        const oDongTab = hop.querySelector('#ea-up-dongtab');
        if (oDongTab) luuGiaTri(KHOA_DONG_TAB_SAU_PUBLISH, oDongTab.checked ? '1' : '0');
        const cacAnh = thuTu.map((i) => goi.anh[i]);
        const thumbnail = choPhepThumbnail && thuTu.length ? cauHinhThumbnail.get(thuTu[0]) || null : null;
        let customOptions = null;
        if (boCustom) {
          customOptions = boCustom.docKetQua();
          luuGiaTri(KHOA_HOI_CUSTOM_OPTIONS, hop.querySelector('#ea-up-luonhoi').checked ? '1' : '0');
        }
        let tieuDeChon = null;
        if (boTdTag) {
          tieuDeChon = boTdTag.docKetQua().tieuDe;
          boTdTag.luuCaiDat();
        }
        dong({ cacAnh, hanhDong, thumbnail, customOptions, tieuDe: tieuDeChon });
      };
    });
  }

  // ---- Tim o upload anh (khong phai o upload video) ----

  // Di len toi da 10 cap tim to tien co ID chua "image"/"photo" hoac "video" — dung ID vi no ON
  // DINH HON NHIEU so voi class: khi luoi anh CON TRONG (chua co anh nao), Etsy gop khu vuc upload
  // thanh 1 o "Drag and drop" duy nhat, input luc do KHONG CON thuoc tinh "accept" de phan biet
  // anh/video, va the CHA GAN NHAT co the mang class ten gay hieu lam (vi du class
  // "...video-multiple-upload-area" dung chung cho ca 2 loai field, khong co id). Di tiep len tren
  // se gap khoi CHA XA HON mang id rieng cho tung field (vi du id="field-listingImages"), dang tin
  // cay hon nhieu vi Etsy dat co chu dich, khong bi anh huong boi viec tai su dung component.
  function timTruongChaTheoId(el) {
    let vc = el.parentElement;
    for (let buoc = 0; vc && buoc < 10; buoc++) {
      if (vc.id) {
        const id = vc.id.toLowerCase();
        if (/video/.test(id)) return 'video';
        if (/image|photo/.test(id)) return 'image';
      }
      vc = vc.parentElement;
    }
    return null;
  }

  function timOChonAnhSanPham() {
    const cacO = [...document.querySelectorAll('input[type="file"]')];
    if (!cacO.length) return null;

    // Trang chinh sua co the co 2 o file (1 cho anh, 1 cho video) hoac chi 1 o gop chung (luc
    // luoi con trong). Cham diem de chon dung o anh trong ca 2 truong hop.
    let totNhat = null;
    let diemTotNhat = -Infinity;
    for (const o of cacO) {
      const accept = (o.getAttribute('accept') || '').toLowerCase();
      let diem = 0;
      if (/video|\.mp4|\.mov/.test(accept)) diem -= 100;
      if (/image|jpe?g|png|\.gif/.test(accept)) diem += 50;
      if (o.hasAttribute('multiple')) diem += 20;

      // Tin hieu MANH nhat: id cua khoi cha bao quanh (vd "field-listingImages"), uu tien hon
      // han class/chu xung quanh vi khong bi nham lan boi component tai su dung.
      const truongTheoId = timTruongChaTheoId(o);
      if (truongTheoId === 'image') diem += 200;
      if (truongTheoId === 'video') diem -= 200;

      const quanhDay = (o.closest('section, fieldset, div[class]')?.textContent || '').toLowerCase();
      if (quanhDay.includes('photo')) diem += 10;

      if (diem > diemTotNhat) {
        diemTotNhat = diem;
        totNhat = o;
      }
    }
    return diemTotNhat > -100 ? totNhat : null;
  }

  // ---- Tai anh ve thanh File de nhoi vao o upload ----

  // v10.0: anh de UPLOAD tai ban rong 2000px (il_2000xN) thay vi ban goc il_fullxfull (vai MB): 2000px la co Etsy khuyen dung
  // va la co script van nen xuong truoc khi upload (CANH_NGAN_TOI_DA_UPLOAD), nen tai ban goc chi ton bang thong.
  // v10.1 (theo log that: cung 1 anh ban 2000 treo 3 lan lien, "khong nhan them du lieu"):
  //   - ban 2000 TREO / loi mang -> chuyen sang ban 1000px (il_1000xN) ngay, khong thu lai ban 2000 nua;
  //   - Etsy bao MA LOI (ban 2000 hoac 1000 khong co) -> tai ban goc.
  // Tai anh xuong may (Alt+G) van lay ban goc.
  const CO_ANH_UPLOAD = 'il_2000xN';
  const CO_ANH_UPLOAD_KHI_TREO = 'il_1000xN';
  const laLoiMaHttp = (loi) => /Lỗi tải ảnh \(mã \d+\)/.test(String(loi && loi.message));
  async function taiAnhCoUploadUuTien2000(url, baoDangThuLai, truocKhiThuLai) {
    const url2000 = url.replace('il_fullxfull', CO_ANH_UPLOAD);
    if (url2000 === url) return taiMotAnhVoiRetry(url, 2, baoDangThuLai, truocKhiThuLai);
    const taiBanGoc = (lyDo) => {
      console.warn(`[Etsy Auto] ${lyDo}, tải bản gốc:`, url);
      return taiMotAnhVoiRetry(url, 2, baoDangThuLai, truocKhiThuLai);
    };
    try {
      return await taiMotAnhVoiRetry(url2000, 0, baoDangThuLai, truocKhiThuLai); // 1 lan: treo thi doi sang ban 1000 luon
    } catch (loi) {
      if (laLoiMaHttp(loi)) return taiBanGoc(`Ảnh ${CO_ANH_UPLOAD} lỗi (${loi.message})`);
      const url1000 = url.replace('il_fullxfull', CO_ANH_UPLOAD_KHI_TREO);
      console.warn(`[Etsy Auto] Ảnh ${CO_ANH_UPLOAD} treo/lỗi mạng (${loi.message}), chuyển sang bản ${CO_ANH_UPLOAD_KHI_TREO}:`, url1000);
      // Coi nhu 1 lan "thu lai": giam so luong tai cung luc + xep hang lai (xem taiCacAnhSongSong) roi moi tai ban 1000.
      if (typeof baoDangThuLai === 'function') baoDangThuLai(1, 3);
      if (typeof truocKhiThuLai === 'function') await truocKhiThuLai();
      try {
        return await taiMotAnhVoiRetry(url1000, 2, baoDangThuLai, truocKhiThuLai);
      } catch (loi2) {
        if (laLoiMaHttp(loi2)) return taiBanGoc(`Ảnh ${CO_ANH_UPLOAD_KHI_TREO} lỗi (${loi2.message})`);
        throw loi2;
      }
    }
  }

  async function taiAnhThanhFile(url, ten, baoDangThuLai, truocKhiThuLai) {
    // Anh bang size tu may tinh: data: URL, doc thang tai cho khong qua GM_xmlhttpRequest/retry
    // (khong phai request mang, khong bao gio "treo" hay can @connect).
    if (laDataUrl(url)) {
      const duLieu = await duLieuTuDataUrl(url);
      const mime = mimeTuDataUrl(url);
      const duoi = duoiTheoMime(mime);
      const file = new File([duLieu], `${lamSachTenFile(ten)}.${duoi}`, { type: mime || laMimeTheoDuoi(duoi) });
      return await nenAnhChoEtsy(file);
    }

    const duLieu = await taiAnhCoUploadUuTien2000(url, baoDangThuLai, truocKhiThuLai);
    // v10.4: KHONG tin duoi trong URL. Truoc v10.0 anh goc thuong > 1MB nen LUON duoc ve lai thanh JPEG
    // (nenAnhChoEtsy); tu v10.0 anh 2000px nhe hon nen bytes CDN duoc gui THANG len Etsy. Doc "chu ky"
    // dau file de biet dinh dang that; khong phai JPEG/PNG/GIF thi ve lai thanh JPEG truoc khi upload.
    const dinhDang = dinhDangAnhTuByte(duLieu);
    const duoi = DUOI_THEO_DINH_DANG[dinhDang] || laySoDuoiFile(url);
    const file = new File([duLieu], `${lamSachTenFile(ten)}.${duoi}`, { type: laMimeTheoDuoi(duoi) });
    console.log(`[Etsy Auto] Ảnh tải về: ${(duLieu.byteLength / 1024).toFixed(0)} KB, định dạng thật: ${dinhDang}`);
    if (!DINH_DANG_GUI_THANG.has(dinhDang)) return await veLaiThanhJpeg(file, dinhDang);
    return await nenAnhChoEtsy(file);
  }

  // v10.4: nhan dien dinh dang anh qua vai byte dau file
  const DUOI_THEO_DINH_DANG = { jpeg: 'jpg', png: 'png', gif: 'gif', webp: 'webp' };
  const DINH_DANG_GUI_THANG = new Set(['jpeg', 'png', 'gif']);
  function dinhDangAnhTuByte(duLieu) {
    try {
      const b = new Uint8Array(duLieu, 0, Math.min(32, duLieu.byteLength));
      const chu = (dau, dai) => String.fromCharCode(...b.slice(dau, dau + dai));
      if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
      if (b[0] === 0x89 && chu(1, 3) === 'PNG') return 'png';
      if (chu(0, 4) === 'GIF8') return 'gif';
      if (chu(0, 4) === 'RIFF' && chu(8, 4) === 'WEBP') return 'webp';
      if (chu(4, 4) === 'ftyp') {
        const nhan = chu(8, 4);
        if (/^avi[fs]$/.test(nhan)) return 'avif';
        if (/^(heic|heix|hevc|mif1|msf1)$/.test(nhan)) return 'heic';
      }
      if (/^\s*</.test(chu(0, 16))) return 'html (không phải ảnh)';
    } catch (e) {}
    return 'không rõ';
  }

  async function veLaiThanhJpeg(file, dinhDang) {
    try {
      const bmp = await createImageBitmap(file);
      const tiLe = Math.min(1, CANH_NGAN_TOI_DA_UPLOAD / Math.min(bmp.width, bmp.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bmp.width * tiLe);
      canvas.height = Math.round(bmp.height * tiLe);
      const g = canvas.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, canvas.width, canvas.height);
      g.drawImage(bmp, 0, 0, canvas.width, canvas.height);
      const blob = await canvasThanhBlob(canvas, 0.9);
      if (!blob) throw new Error('canvas.toBlob trả về rỗng');
      const ten = file.name.replace(/\.[a-z0-9]+$/i, '') + '.jpg';
      console.log(`[Etsy Auto] Vẽ lại ${dinhDang} → JPEG: ${(file.size / 1024).toFixed(0)} KB → ${(blob.size / 1024).toFixed(0)} KB (${canvas.width}×${canvas.height})`);
      return await nenAnhChoEtsy(new File([blob], ten, { type: 'image/jpeg' }));
    } catch (loi) {
      console.warn(`[Etsy Auto] Không vẽ lại được ảnh ${dinhDang} thành JPEG, gửi nguyên file:`, loi && loi.message);
      return file;
    }
  }

  function canvasThanhBlob(canvas, chatLuong) {
    return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', chatLuong));
  }

  // Nen 1 anh xuong DUOI DUNG_LUONG_TOI_DA_UPLOAD (JPEG) de upload nhanh hon. Anh da du nhe -> giu
  // nguyen (khong nen lai lam giam chat luong vo ich). GIF bo qua (co the la anh dong). Ha chat
  // luong dan 0.9 -> 0.7; van nang thi thu nho kich thuoc 15%/lan. Moi loi -> tra ve file goc,
  // khong bao gio lam hong buoc upload chi vi buoc nen.
  async function nenAnhChoEtsy(file) {
    if (file.size <= DUNG_LUONG_TOI_DA_UPLOAD || /gif/i.test(file.type)) return file;
    try {
      const bmp = await createImageBitmap(file);
      let tiLe = Math.min(1, CANH_NGAN_TOI_DA_UPLOAD / Math.min(bmp.width, bmp.height));
      for (let lanThuNho = 0; lanThuNho < 4; lanThuNho++) {
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(bmp.width * tiLe);
        canvas.height = Math.round(bmp.height * tiLe);
        const g = canvas.getContext('2d');
        g.fillStyle = '#fff'; // PNG nen trong suot -> nen trang thay vi den khi doi sang JPEG
        g.fillRect(0, 0, canvas.width, canvas.height);
        g.drawImage(bmp, 0, 0, canvas.width, canvas.height);
        for (const chatLuong of [0.9, 0.85, 0.8, 0.75, 0.7]) {
          const blob = await canvasThanhBlob(canvas, chatLuong);
          if (blob && blob.size <= DUNG_LUONG_TOI_DA_UPLOAD) {
            const ten = file.name.replace(/\.[a-z0-9]+$/i, '') + '.jpg';
            console.log(
              `[Etsy Auto] Nén ${file.name}: ${(file.size / 1024).toFixed(0)} KB → ${(blob.size / 1024).toFixed(0)} KB ` +
                `(${canvas.width}×${canvas.height}, chất lượng ${chatLuong})`
            );
            return new File([blob], ten, { type: 'image/jpeg' });
          }
        }
        tiLe *= 0.85;
      }
      console.warn(`[Etsy Auto] Không nén được ${file.name} xuống dưới 1MB — giữ nguyên ảnh gốc`);
    } catch (loi) {
      console.warn(`[Etsy Auto] Lỗi khi nén ${file.name} — giữ nguyên ảnh gốc:`, loi);
    }
    return file;
  }

  // So anh tai CUNG LUC toi da — GM_xmlhttpRequest khong bi gioi han 6 ket noi/goc nhu fetch
  // thuong cua trang, nhung van chon so vua phai de khong lam CDN/Etsy nghi la spam.
  //
  // v9.3 tung giam xuong 2 vi nghi bi chan ngam do goi qua nhieu/qua nhanh, sau khi gap hang loat
  // request treo hoan toan khong loi khong phan hoi. Nguoi dung sau do tu kiem chung: dan THANG
  // URL dang loi vao 1 tab thuong (khong qua script) thi anh TAI DUOC BINH THUONG — chung to
  // khong phai bi CDN/tien ich chan, ma chi la mang cua nguoi dung cham/chap chon dung luc test.
  // Gia thuyet "chan ngam do goi dong dap" bi loai bo, nen tra lai 4 (giam xuong 2 chi lam moi
  // lan upload cham hon ~60-70% ma khong giai quyet duoc van de gi thuc su ton tai).
  const DO_SONG_SONG_TAI_ANH = 4;

  // Tai NHIEU anh CUNG LUC (thay vi tung anh mot lan luot) de tang toc buoc lay du lieu truoc
  // khi nhoi vao o upload — day la phan DUY NHAT script kiem soat duoc ve toc do, con buoc Etsy
  // tu xu ly anh sau khi nhan duoc (choEtsyXuLyAnh) la toc do may chu cua Etsy, khong lam nhanh
  // hon duoc tu phia script.
  // Dung "hang doi" (worker) thay vi Promise.all() thang de GIU DUNG THU TU ket qua trong mang
  // dau ra (khop voi thu tu chon anh, dung cho ten file/thu tu upload), du cac lan tai xong khong
  // theo dung thu tu do toc do mang khac nhau.
  async function taiCacAnhSongSong(cacAnh, tenGoc, capNhatTienDo) {
    const ketQua = new Array(cacAnh.length).fill(null);
    let chiSoTiepTheo = 0;
    let daXong = 0;

    // Chi hien popup canh bao "mang dang cham" DUNG 1 LAN cho ca lo — tranh spam toast khi nhieu
    // luong tai song song cung gap cham gan nhu cung luc (DO_SONG_SONG_TAI_ANH luong chay chung).
    let daCanhBaoCham = false;
    // v9.93: moi lan co anh phai thu lai (mang / proxy cham) thi GIAM 1 luong tai cung luc (toi thieu 1): it anh hon thi
    // moi anh duoc nhieu bang thong hon va co co hoi xong, thay vi 4 anh cung chia nho bang thong roi cung het gio.
    let hanMuc = DO_SONG_SONG_TAI_ANH;
    let dangTai = 0;
    const baoDangThuLai = (lanThu, tongSoLan) => {
      hanMuc = Math.max(1, hanMuc - 1);
      if (daCanhBaoCham) return;
      daCanhBaoCham = true;
      hienThongBao(
        `⚠️ Mạng/proxy đang chậm, một số ảnh cần thử lại (lần ${lanThu}/${tongSoLan}) — tự giảm số ảnh tải cùng lúc để mỗi ảnh có nhiều băng thông hơn... vẫn đang tiếp tục, chờ thêm chút.`,
        '#F59E0B',
        0 // hien lien tuc toi khi thong bao tien do ke tiep thay the
      );
    };

    // v9.99: anh phai THU LAI cung xep hang theo han muc (truoc day chi anh MOI bi chan, anh dang thu lai van chay du 4 luong
    // cung luc -> mang cham thi ca 4 lan thu lai lai cung het gio). Tra luot dang giu, cho toi khi so luong dang tai < han muc.
    const nhuongLuotRoiXepHang = async () => {
      dangTai--;
      while (dangTai >= hanMuc) await cho(300);
      dangTai++;
    };

    async function motLuongTai() {
      while (chiSoTiepTheo < cacAnh.length) {
        while (dangTai >= hanMuc && chiSoTiepTheo < cacAnh.length) await cho(300); // dang bi giam toc: cho het luot
        if (chiSoTiepTheo >= cacAnh.length) break;
        const i = chiSoTiepTheo++;
        dangTai++;
        try {
          ketQua[i] = await taiAnhThanhFile(
            cacAnh[i].url,
            `${tenGoc} - ${String(i + 1).padStart(2, '0')}`,
            baoDangThuLai,
            nhuongLuotRoiXepHang
          );
        } catch (loi) {
          console.error('[Etsy Auto] Không lấy được ảnh để upload:', cacAnh[i].url, loi);
        }
        dangTai--;
        daXong++;
        capNhatTienDo(daXong, cacAnh.length);
      }
    }

    const soLuong = Math.min(DO_SONG_SONG_TAI_ANH, cacAnh.length);
    await Promise.all(Array.from({ length: soLuong }, motLuongTai));
    return ketQua.filter(Boolean);
  }

  // Nhoi danh sach File vao <input type="file"> y het nhu nguoi dung vua chon trong hop thoai.
  // DataTransfer la cach duy nhat: thuoc tinh .files chi nhan doi tuong FileList, khong nhan mang.
  //
  // v9.28 tung THEM chuoi su kien keo-tha (dragenter/dragover/drop) song song voi input/change,
  // doan la o "(không id)" nghe rieng su kien drop. Da RUT LAI o v9.29: nguoi dung bao anh bi len
  // TRUNG (dem vuot ca gioi han 20 anh/listing) ngay sau khi doi len v9.28 — nhieu kha nang chinh
  // o do nghe CA HAI su kien (change LAN drop) nen bi dang ky file 2 LAN khi ban ca 2 cung luc.
  // Quay lai CHI dung input/change nhu truoc v9.28 — an toan hon, danh doi lai kha nang o gop chung
  // van con bi ket luc dau (co phuong an du phong tai-ve-may cua v9.24 xu ly truong hop do).
  function nhoiFileVaoO(o, cacFile) {
    const kho = new DataTransfer();
    cacFile.forEach((f) => kho.items.add(f));
    o.files = kho.files;
    o.dispatchEvent(new Event('input', { bubbles: true }));
    o.dispatchEvent(new Event('change', { bubbles: true }));
  }

  // ---- Cac the anh trong luoi (dnd-kit) ----

  // Tim to tien GAN NHAT trong dan la container danh sach (ul/ol/role=list|grid), toi da 6 buoc.
  function timChaDanhSach(el) {
    let vc = el.parentElement;
    for (let buoc = 0; vc && buoc < 6; buoc++) {
      if (/^(UL|OL)$/.test(vc.tagName) || vc.getAttribute('role') === 'list' || vc.getAttribute('role') === 'grid') {
        return vc;
      }
      vc = vc.parentElement;
    }
    return el.parentElement;
  }

  // Tim khoi CHA mang id lien quan toi anh (vd "field-listingImages", cung cach doan nhu
  // timTruongChaTheoId) — dung de GIOI HAN vung tim the anh CHI trong khu vuc nay, KHONG duoc quet
  // ca document. Ly do: cac vung sortable KHAC cua trang (vi du danh sach Options cua 1 truong
  // Custom option kieu "List of options", cung dung dnd-kit nen cung mang
  // aria-roledescription="sortable") co the con NAM AN trong DOM — Etsy la SPA, rat co the giu cac
  // tab khac (Item Options...) o dang an (CSS) khi dang o tab Photo & Video, khong go han khoi DOM.
  // Da xac nhan thuc te: 1 truong "List of options" co 2 lua chon lam soAnhCu (dem tu layCacTheAnh
  // khi CHUA loc khu vuc) bao sai la "2 ảnh" du listing dich dang HOAN TOAN TRONG (0 anh that), keo
  // theo toan bo phep tinh vi tri lo / cho o dung / kiem tra hoan tat o buoc sau deu lech theo.
  function timKhoiAnhSanPham() {
    const o = timOChonAnhSanPham();
    if (!o) return null;
    let vc = o.parentElement;
    for (let buoc = 0; vc && buoc < 10; buoc++) {
      if (vc.id) {
        const id = vc.id.toLowerCase();
        if (/video/.test(id)) return null;
        if (/image|photo/.test(id)) return vc;
      }
      vc = vc.parentElement;
    }
    return null;
  }

  // Ca MUC "Photo and video": to tien chung NHO NHAT cua dong tieu de "Add up to N photos" va o chon
  // anh. Luoi anh/video, o "Add photos"/"Add videos" va spinner deu nam trong muc nay, con Custom
  // options o muc khac han nen khong bi lan vao.
  function timKhoiMucAnh() {
    const o = timOChonAnhSanPham();
    if (!o) return null;
    for (let vc = o.parentElement, buoc = 0; vc && vc !== document.body && buoc < 15; vc = vc.parentElement, buoc++) {
      if (/add\s+up\s+to\s+\d+\s+photos?/i.test(vc.textContent)) return vc;
    }
    return null;
  }

  // The anh trong luoi: the da xong la phan tu keo-tha aria-roledescription="sortable"; the DANG
  // UPLOAD la the tam data-testid="thumbnail-loading" (anh blob mo + WtSpinner "Image is uploading")
  // CHUA co aria-roledescription — truoc v9.42 bo sot loai nay nen log luon bao "0 thẻ" trong luc
  // Etsy dang upload (xac nhan qua HTML that nguoi dung gui).
  const SELECTOR_THE_MEDIA = '[aria-roledescription="sortable"], [data-testid="thumbnail-loading"]';

  // Bo phan tu nam LONG trong 1 phan tu khac cung danh sach (vd the tam nam trong the sortable) —
  // moi the chi dem 1 lan.
  function locTheNgoaiCung(ds) {
    return ds.filter((el) => !ds.some((khac) => khac !== el && khac.contains(el)));
  }

  // Moi anh trong luoi la mot phan tu co aria-roledescription="sortable".
  // Loc theo container danh sach dung nhat de khong dinh cac vung sortable khac cua trang.
  //
  // LUU Y quan trong: KHONG the gom nhom theo CHA TRUC TIEP — nhieu luoi boc moi the trong 1 <li>
  // RIENG, khi do parentElement cua moi the KHAC NHAU va gom nhom se vo tinh tra ve dung 1 phan tu
  // (da tung xay ra thuc te: Console log "Lưới đang có 1 ảnh" trong khi anh chup cho thay ro co
  // nhieu hon). Vi vay tim CHA GAN NHAT dang la container danh sach (timChaDanhSach) roi moi gom
  // nhom theo container do. Neu nhom "lon nhat" van chi chiem mot phan nho trong tong so the tim
  // duoc, coi nhu gom nhom that bai — tra ve TAT CA thay vi mot con so sai lech: thua con hon
  // thieu, vi thieu se pha hong ca phep tinh soAnhCu / gioi han anh / buoc sap xep phia sau.
  function layCacTheMedia() {
    // Uu tien quet TRONG khoi anh san pham (loai bo hoan toan cac vung sortable khac cua trang —
    // vi du Custom options). Neu khong tim duoc khoi (vd chua mo dung tab), du phong quet ca
    // document nhu truoc — thua con hon thieu, giu nguyen triet ly cu cua ham nay.
    //
    // v9.40: da gap layout ma o "Add photos"/"Add videos" nam XEN TRONG luoi anh — khoi co id
    // image/photo bao quanh <input> luc do KHONG chua cac the anh (log bao "0 thẻ" suot 30s trong khi
    // man hinh co 7 the dang spinner va Etsy bao "13 remaining"). Khoi hep khong co the nao thi thu
    // tiep CA MUC "Photo and video" (timKhoiMucAnh) — van khong quet ca document de khong dinh
    // danh sach Options cua Custom options (loi v9.32).
    const cacVung = [timKhoiAnhSanPham(), timKhoiMucAnh()].filter(Boolean);
    let tatCa = null;
    for (const vung of cacVung) {
      const ds = locTheNgoaiCung([...vung.querySelectorAll(SELECTOR_THE_MEDIA)]);
      if (ds.length) {
        tatCa = ds;
        break;
      }
    }
    if (!tatCa) tatCa = cacVung.length ? [] : locTheNgoaiCung([...document.querySelectorAll(SELECTOR_THE_MEDIA)]);
    if (tatCa.length < 2) return tatCa;

    const nhomTheoCha = new Map();
    for (const el of tatCa) {
      const cha = timChaDanhSach(el);
      if (!cha) continue;
      if (!nhomTheoCha.has(cha)) nhomTheoCha.set(cha, []);
      nhomTheoCha.get(cha).push(el);
    }
    let lonNhat = [];
    for (const ds of nhomTheoCha.values()) {
      if (ds.length > lonNhat.length) lonNhat = ds;
    }

    // Luoi kieu moi boc moi the trong 1 o rieng nen gom nhom luon "khong chac" -> dung tat ca
    if (lonNhat.length < tatCa.length * 0.6) return tatCa;
    return lonNhat;
  }

  // The VIDEO nam CHUNG luoi keo-tha voi anh (cung aria-roledescription="sortable") — da gap thuc
  // te (v9.37): listing chi co 1 video, 0 anh, script bao "đang có 1 ảnh" va khoa luon lua chon
  // "Bấm hộ Publish". Chua co HTML that cua the video nen nhan dien theo dau hieu:
  //   - co <video>/<source>, hoac <img> co src kieu .mp4 / duong dan /video
  //   - phan tu KHONG phai <img> (nut Play, nhan the...) co aria-label/title/data-testid chua
  //     video/play. KHONG xet alt/title cua <img>: Etsy co the lay tieu de listing lam alt, vd
  //     "Video Game Shirt" se lam MOI anh bi coi la video.
  function laTheVideo(the) {
    if (the.querySelector('video, source')) return true;
    if ([...the.querySelectorAll('img')].some((img) => /\.mp4|\/videos?\//i.test(img.getAttribute('src') || ''))) return true;
    const cacEl = [the, ...the.querySelectorAll('[aria-label], [title], [data-testid]')].filter((el) => el.tagName !== 'IMG');
    return cacEl.some((el) =>
      ['aria-label', 'title', 'data-testid'].some((a) => /\bvideos?\b|\bplay\b/i.test(el.getAttribute(a) || ''))
    );
  }

  // So video Etsy tu bao = "and N videos" - "M remaining" cua o "Add video". null neu khong doc duoc.
  function soVideoTheoTrang() {
    const khopTong = document.body.textContent.match(/add\s+up\s+to\s+\d+\s+photos?\s+and\s+(\d+)\s+videos?/i);
    const cacO = [...document.querySelectorAll('div, button, label, span')].filter(
      (el) => /add\s+videos?/i.test(el.textContent) && /\d+\s*remaining/i.test(el.textContent)
    );
    if (!khopTong || !cacO.length) return null;
    const goNhat = cacO.reduce((a, b) => (b.textContent.length < a.textContent.length ? b : a));
    const khop = goNhat.textContent.match(/(\d+)\s*remaining/i);
    return khop ? Math.max(0, Number(khopTong[1]) - Number(khop[1])) : null;
  }

  // Chi cac the ANH (bo the video). Dung cho moi phep dem/cat lat the anh moi ben duoi.
  // CHOT AN TOAN: neu so the bi coi la video NHIEU HON so video Etsy bao (khong doc duoc thi lay
  // toi da 2 — gioi han video/listing), coi nhu nhan dien nham -> tra ve tat ca nhu truoc v9.37.
  function layCacTheAnh() {
    const tatCa = layCacTheMedia();
    const chiAnh = tatCa.filter((t) => !laTheVideo(t));
    if (chiAnh.length === tatCa.length) return tatCa; // khong co video: khoi quet trang (ham nay goi moi giay)
    const toiDaVideo = soVideoTheoTrang() ?? 2;
    return tatCa.length - chiAnh.length > toiDaVideo ? tatCa : chiAnh;
  }

  // Gioi han anh/listing doc tu dong "Add up to N photos" (null neu khong thay)
  function gioiHanAnhTheoTrang() {
    const khop = document.body.textContent.match(/add\s+up\s+to\s+(\d+)\s+photos?/i);
    return khop ? Number(khop[1]) : null;
  }

  // So anh Etsy TU BAO tren trang = "Add up to N photos" - "M remaining" (o "Add photos" chi dem
  // anh, khong dem video). null neu khong doc duoc ca 2 con so.
  function soAnhTheoTrang() {
    const khopTong = document.body.textContent.match(/add\s+up\s+to\s+(\d+)\s+photos?/i);
    // KHONG doan "mat o Add photos = da day": luoi TRONG cung khong co o nay (Etsy hien khung
    // "Drag and drop files or Upload" thay the) — v9.40 doan nhu vay nen bao listing trong la "đã đầy 20 ảnh".
    // Nguoc lai thi CHAC CHAN: con khung "Drag and drop" va khong co the nao -> listing dang trong (0 anh).
    if (!khopTong) return null;
    const conLai = docSoConLaiTuOAddPhotos();
    if (conLai === null) {
      const muc = timKhoiMucAnh();
      return muc && /drag\s+and\s+drop/i.test(muc.textContent) && !layCacTheMedia().length ? 0 : null;
    }
    return Math.max(0, Number(khopTong[1]) - conLai);
  }

  // So anh dang co: uu tien con so CHINH Etsy tinh (soAnhTheoTrang), khong doc duoc moi dem the tren luoi
  function demSoAnhDangCo() {
    const theoTrang = soAnhTheoTrang();
    return theoTrang !== null ? theoTrang : layCacTheAnh().length;
  }

  // Tim thong bao LOI THAT cua chinh Etsy (vi du toast do "File not uploaded", hoac "we're having
  // trouble uploading those files" khi Etsy tra ve 500 Internal Server Error). Day la tin hieu
  // dang tin cay HON HAN so voi kiem tra <img> xem truoc trong choEtsyXuLyAnh(): anh xem truoc
  // chi la mot Blob URL trinh duyet tu ve NGAY LAP TUC tu chinh File object minh dua vao, hoan
  // toan KHONG can doi Etsy that su nhan duoc file o backend — nen no van hien binh thuong ke ca
  // khi POST that len /api/v3/ajax/shop/.../listings/images cua Etsy that bai (da gap ca 400 Bad
  // Request lan 500 Internal Server Error tren thuc te, voi 2 cau toast khac nhau). Neu khong kiem
  // tra rieng tin hieu nay, script se tuong nham la upload xong roi tien luon toi buoc Publish
  // trong khi mot so anh chua he len duoc that su.
  //
  // Bat ca toast "You can only add 20 photos and 2 videos per listing" (HET CHO) — truoc v9.35 cau
  // nay khong khop regex nen script cu ngoi cho toi het THOI_HAN_CHO_ETSY_XU_LY_ANH moi dung.
  const REGEX_LOI_UPLOAD_ETSY = /not uploaded|upload failed|couldn.?t upload|trouble uploading|only add \d+ photos/i;
  const REGEX_LOI_HET_CHO_ETSY = /only add \d+ photos/i;

  function timCacThongBaoLoiUploadEtsy() {
    return [
      ...document.querySelectorAll('[role="alert"], [role="status"], [aria-live], [class*="toast" i], [data-clg-id*="toast" i]'),
    ].filter((el) => REGEX_LOI_UPLOAD_ETSY.test(el.textContent) && dangHienThi(el));
  }

  // "boQua" (tuy chon): Set cac phan tu toast loi CU (con sot lai tu lan nhoi truoc) — khong tinh.
  function timThongBaoLoiUploadEtsy(boQua) {
    return timCacThongBaoLoiUploadEtsy().find((el) => !(boQua && boQua.has(el)));
  }

  // Goi NGAY TRUOC moi lan nhoi: dong (neu co nut X) cac toast loi upload dang hien, roi tra ve
  // Set nhung toast loi VAN con hien sau do de choEtsyXuLyAnh() bo qua. Ly do (loi that, thay trong
  // log loi 500 truoc v9.35): toast loi cua lan thu truoc van con tren man hinh vai giay, lan thu
  // lai vua nhoi xong da "thay loi" NGAY LAP TUC -> tra 'loi_that' trong 0s, dot sach ca 3 luot thu
  // trong ~6s va nhoi trung ca lo 3 lan ma chua lan nao that su duoc cho.
  async function donThongBaoLoiCu() {
    const cacLoi = timCacThongBaoLoiUploadEtsy();
    if (!cacLoi.length) return new Set();
    for (const el of cacLoi) {
      const nutDong = el.querySelector(
        'button[aria-label*="close" i], button[aria-label*="dismiss" i], button[aria-label*="đóng" i]'
      );
      if (nutDong) nutDong.click();
    }
    await choNhip(400);
    return new Set(timCacThongBaoLoiUploadEtsy());
  }

  // 1 the anh con dang duoc Etsy XU LY RIENG (spinner/progressbar de tren anh xem truoc) hay
  // khong. <img> xem truoc co the da hien (tu Blob URL cua trinh duyet) trong khi Etsy VAN con
  // 1 buoc hoan tat rieng phia sau (vd tao ban thumbnail cuoi cung) — the van hien spinner de tren
  // luc do. Selector co tinh chat "do rong" (khong dua vao 1 class/id cu the cua Etsy, vi de doi)
  // giong cach timThongBaoLoiUploadEtsy() da lam.
  // QUAN TRONG: phai kiem tra CA dangHienThi() chu khong chi querySelector() tim thay hay khong —
  // nhieu template UI (kha nang cao gom ca cua Etsy) giu san phan tu spinner/progressbar trong DOM
  // ke ca khi da AN (display:none / rong buoc CSS khac), chi de "san" cho lan sau can hien lai. Neu
  // chi kiem tra querySelector() tim thay ma khong loc theo hien thi, 1 the co the bi coi la "vAn
  // dang xu ly" MAI MAI (phan tu spinner "chet" van nam trong DOM) — khien choEtsyXuLyAnh() cho tro
  // het THOI_HAN_CHO_ETSY_XU_LY_ANH (180s) MOI LO, nhan them SO_LAN_THU_LAI_LO+1 lan thu lai, tao
  // cam giac "spinner rat lau" du anh that ra da xong tu som.
  const SELECTOR_SPINNER =
    '[role="progressbar"], [aria-busy="true"], [class*="spinner" i], [data-clg-id*="spinner" i], [data-clg-id*="loading" i]';

  function dangXuLyRieng(the) {
    const spinner = the.querySelector(SELECTOR_SPINNER);
    return !!spinner && dangHienThi(spinner);
  }

  // Cho Etsy upload + ve xong cac the anh moi. Tra ve { ok, lyDo, chiTiet }:
  //   ok=true                      -> du so the, moi the moi deu da co anh xem truoc VA het spinner,
  //                                   ON DINH qua it nhat 2 lan kiem tra lien tiep
  //   ok=false, lyDo='loi_that'    -> chinh Etsy tu bao loi upload that (dang tin nhat, dung lai ngay)
  //   ok=false, lyDo='het_cho'     -> Etsy bao "You can only add N photos" (thu lai vo ich)
  //   ok=false, lyDo='het_gio'     -> qua THOI_HAN_CHO_ETSY_XU_LY_ANH ma van chua du the
  // soAnhCu = so the tren luoi DO NGAY TRUOC lan nhoi nay (khong phai cong don tu dau), loiCanBoQua
  // = Set toast loi cu tu donThongBaoLoiCu().
  //
  // Co LOG TIEN DO dinh ky (moi ~5s) + log thoi gian xu ly khi xong, de nguoi dung tu kiem tra toc
  // do va nguyen nhan cham qua Console (F12) thay vi phai doan mo — vi du phan biet duoc "Etsy that
  // su xu ly cham" (so the/spinner tang dan theo thoi gian) voi "bi ket mai o 1 the" (so lieu dung
  // yen khong doi qua nhieu lan log).
  // Spinner/progressbar DANG HIEN trong ca muc anh (khong can biet the nao) — dung cho tieu chi du phong
  function demSpinnerTrongMucAnh() {
    const muc = timKhoiMucAnh();
    if (!muc) return null;
    return [...muc.querySelectorAll(SELECTOR_SPINNER)].filter(dangHienThi).length;
  }

  // ---- v10.2: NHAT KY YEU CAU UPLOAD ANH CUA ETSY ----
  // Anh xem truoc tren luoi do trinh duyet tu tao tu file; vong xoay la luc Etsy dang GUI anh len may chu.
  // De biet ket o dau (chua gui, gui cham, loi mang, Etsy tra ma loi), script "nghe len" cac yeu cau
  // XHR/fetch cua chinh trang Etsy co than du lieu lon (>= 20 KB = gan nhu chac chan la anh) va ghi lai:
  // dia chi (bo phan ?query), so KB, so KB da gui (XHR cung trang), ma tra ve, loi, thoi gian.
  // Chi DOC, khong sua yeu cau nao. Neu khong cai duoc (trinh duyet chan) thi im lang bo qua.
  const NGUONG_BYTE_YEU_CAU_UPLOAD = 20 * 1024;
  const NHAT_KY_UPLOAD = [];
  const theoDoiUpload = { daCai: false, soYeuCauThay: 0, mocCai: 0 };
  const kb = (b) => Math.round((b || 0) / 1024);

  function kichThuocThanYeuCau(than) {
    if (!than) return 0;
    if (typeof than === 'string') return than.length;
    if (typeof than.size === 'number') return than.size; // Blob/File
    if (typeof than.byteLength === 'number') return than.byteLength; // ArrayBuffer/TypedArray
    if (typeof than.entries === 'function' && typeof than.append === 'function') {
      let n = 0;
      for (const [, v] of than.entries()) n += v && typeof v.size === 'number' ? v.size : String(v).length;
      return n; // FormData
    }
    return 0;
  }

  function rutGonUrlUpload(u) {
    try {
      const x = new URL(u, location.href);
      return (x.host === location.host ? '' : x.host) + x.pathname.slice(0, 90);
    } catch (e) {
      return String(u).split('?')[0].slice(0, 90);
    }
  }

  function moTaYeuCauUpload(r) {
    const giay = (((r.ketThuc || Date.now()) - r.batDau) / 1000).toFixed(1);
    const gui = r.tong ? `, đã gửi ${kb(r.daGui)}/${kb(r.tong)} KB` : '';
    const kq = r.loi ? `LỖI: ${r.loi}` : r.ketThuc ? `xong, mã ${r.ma}` : 'đang chạy';
    return `${r.kieu} ${r.phuongThuc} ${r.url} (${kb(r.byte)} KB${gui}) ${kq} sau ${giay}s`;
  }

  function taoBanGhiUpload(kieu, phuongThuc, url, byte) {
    const r = { kieu, phuongThuc, url: rutGonUrlUpload(url), byte, batDau: Date.now(), daGui: 0, tong: 0, ketThuc: 0, ma: null, loi: '' };
    NHAT_KY_UPLOAD.push(r);
    if (NHAT_KY_UPLOAD.length > 200) NHAT_KY_UPLOAD.shift();
    console.log(`[Etsy Auto] Upload bắt đầu: ${r.kieu} ${r.phuongThuc} ${r.url} (${kb(byte)} KB)`);
    return r;
  }

  function ketThucBanGhiUpload(r, ma, loi) {
    if (r.ketThuc) return;
    r.ketThuc = Date.now();
    r.ma = ma;
    if (loi) r.loi = loi;
    else if (ma != null && (ma < 200 || ma >= 300)) r.loi = `mã ${ma}`;
    (r.loi ? console.warn : console.log)(`[Etsy Auto] Upload ${r.loi ? 'LỖI' : 'xong'}: ${moTaYeuCauUpload(r)}`);
  }

  function caiTheoDoiUpload() {
    if (theoDoiUpload.daCai) return;
    let w = window;
    try {
      if (typeof unsafeWindow !== 'undefined' && unsafeWindow) w = unsafeWindow;
    } catch (e) {}
    try {
      if (w.__eaTheoDoiUpload) return;
      w.__eaTheoDoiUpload = true;
      const P = w.XMLHttpRequest && w.XMLHttpRequest.prototype;
      if (P) {
        const open0 = P.open;
        const send0 = P.send;
        P.open = function (phuongThuc, url) {
          try { this.__eaYeuCau = { phuongThuc: String(phuongThuc || 'GET').toUpperCase(), url: String(url) }; } catch (e) {}
          return open0.apply(this, arguments);
        };
        P.send = function (than) {
          try {
            theoDoiUpload.soYeuCauThay++;
            const byte = kichThuocThanYeuCau(than);
            const tt = this.__eaYeuCau;
            if (tt && byte >= NGUONG_BYTE_YEU_CAU_UPLOAD) {
              const r = taoBanGhiUpload('XHR', tt.phuongThuc, tt.url, byte);
              // Chi nghe tien do GUI voi yeu cau CUNG TRANG: gan listener vao xhr.upload cua yeu cau
              // khac trang se bat trinh duyet gui them yeu cau preflight (CORS) -> co the lam hong upload.
              let cungTrang = false;
              try { cungTrang = new URL(tt.url, location.href).origin === location.origin; } catch (e) {}
              if (cungTrang && this.upload) {
                this.upload.addEventListener('progress', (e) => { r.daGui = e.loaded; r.tong = e.total || r.byte; });
              }
              this.addEventListener('error', () => ketThucBanGhiUpload(r, null, 'lỗi mạng (không gửi/nhận được)'));
              this.addEventListener('timeout', () => ketThucBanGhiUpload(r, null, 'hết thời gian chờ'));
              this.addEventListener('abort', () => ketThucBanGhiUpload(r, null, 'bị huỷ'));
              this.addEventListener('loadend', () => ketThucBanGhiUpload(r, this.status));
            }
          } catch (e) {}
          return send0.apply(this, arguments);
        };
      }
      const fetch0 = w.fetch;
      if (typeof fetch0 === 'function') {
        w.fetch = function (input, init) {
          let r = null;
          try {
            theoDoiUpload.soYeuCauThay++;
            const byte = kichThuocThanYeuCau(init && init.body);
            if (byte >= NGUONG_BYTE_YEU_CAU_UPLOAD) {
              const url = typeof input === 'string' ? input : (input && input.url) || String(input);
              const phuongThuc = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
              r = taoBanGhiUpload('fetch', phuongThuc, url, byte);
            }
          } catch (e) {}
          const p = fetch0.apply(this, arguments);
          if (r) {
            p.then(
              (res) => ketThucBanGhiUpload(r, res.status),
              (e) => ketThucBanGhiUpload(r, null, (e && e.name === 'AbortError') ? 'bị huỷ' : `lỗi mạng (${(e && e.message) || 'không rõ'})`)
            );
          }
          return p;
        };
      }
      theoDoiUpload.daCai = true;
      theoDoiUpload.mocCai = Date.now();
    } catch (e) {
      console.warn('[Etsy Auto] Không bật được nhật ký upload:', e && e.message);
    }
  }

  // Tom tat cac yeu cau upload bat dau tu moc (ms). Neu Performance API thay trang co gui XHR/fetch ma
  // script khong bat duoc cai nao -> script dang chay o vung tach biet, khong nghe duoc (noi ro, khong doan).
  function tomTatUpload(tuMoc) {
    if (!theoDoiUpload.daCai) return 'Nhật ký upload: không bật được';
    const ds = NHAT_KY_UPLOAD.filter((r) => r.batDau >= tuMoc);
    if (!ds.length) {
      let soTrangGui = 0;
      try {
        soTrangGui = performance.getEntriesByType('resource').filter(
          (e) => (e.initiatorType === 'xmlhttprequest' || e.initiatorType === 'fetch') && performance.timeOrigin + e.startTime >= theoDoiUpload.mocCai
        ).length;
      } catch (e) {}
      if (!theoDoiUpload.soYeuCauThay && soTrangGui) {
        return 'Nhật ký upload: không nghe được yêu cầu của trang (script chạy ở chế độ tách biệt), xem tab Network';
      }
      return 'Upload: CHƯA thấy yêu cầu gửi ảnh nào lên Etsy';
    }
    const dang = ds.filter((r) => !r.ketThuc);
    const xong = ds.filter((r) => r.ketThuc && !r.loi);
    const loi = ds.filter((r) => r.loi);
    const phan = [`Upload: ${ds.length} yêu cầu`];
    if (dang.length) {
      const coTienDo = dang.filter((r) => r.tong);
      const tienDo = coTienDo.length
        ? `, đã gửi ${kb(coTienDo.reduce((a, r) => a + r.daGui, 0))}/${kb(coTienDo.reduce((a, r) => a + r.tong, 0))} KB`
        : '';
      phan.push(`${dang.length} đang chạy (lâu nhất ${Math.round((Date.now() - Math.min(...dang.map((r) => r.batDau))) / 1000)}s${tienDo})`);
    }
    if (xong.length) phan.push(`${xong.length} xong`);
    if (loi.length) phan.push(`${loi.length} lỗi (${[...new Set(loi.map((r) => r.loi))].join('; ')})`);
    return phan.join(', ');
  }

  // soAnhTrangTruoc (tuy chon): so anh Etsy tu bao (soAnhTheoTrang) do NGAY TRUOC khi nhoi lo nay.
  // baoTienDo (tuy chon): goi MOI GIAY voi { giay, soXong } de cap nhat thong bao hien lien tuc.
  function thoiHanChoLo(soAnh) {
    const theoSoAnh = Math.ceil((THOI_HAN_CHO_ETSY_XU_LY_ANH * soAnh) / SO_ANH_CHUAN_THOI_HAN / 1000) * 1000;
    return Math.max(THOI_HAN_CHO_ETSY_XU_LY_ANH, theoSoAnh);
  }

  async function choEtsyXuLyAnh(soAnhCu, soAnhThem, loiCanBoQua, soAnhTrangTruoc, baoTienDo) {
    const moc = Date.now();
    const thoiHan = thoiHanChoLo(soAnhThem);
    let soLanOnDinhLienTiep = 0;
    let giayLogCuoi = 0;
    // Tien trien tot nhat da thay (v9.94): chi coi la tien trien khi 1 chi so TOT HON hon moi nhat da thay
    let tienTrienCuoi = moc;
    const tot = { the: 0, theTrenLuoi: 0, anh: 0, xong: 0, trang: 0, spMuc: Infinity };

    for (;;) {
      const troi = Date.now() - moc;
      if (troi >= thoiHan && (Date.now() - tienTrienCuoi >= THOI_GIAN_DUNG_TIEN_TRIEN_ETSY || troi >= TONG_TOI_DA_CHO_ETSY)) break;
      const loiThat = timThongBaoLoiUploadEtsy(loiCanBoQua);
      if (loiThat) {
        const chiTiet = loiThat.textContent.trim().slice(0, 200);
        return { ok: false, lyDo: REGEX_LOI_HET_CHO_ETSY.test(chiTiet) ? 'het_cho' : 'loi_that', chiTiet };
      }
      const cacThe = layCacTheAnh();
      const theMoi = cacThe.length >= soAnhCu + soAnhThem ? cacThe.slice(soAnhCu, soAnhCu + soAnhThem) : [];
      const soDaCoAnh = theMoi.filter((t) => t.querySelector('img')).length;
      const soConSpinner = theMoi.filter((t) => dangXuLyRieng(t)).length;
      // Da du so the, moi the moi deu da co anh xem truoc VA khong con spinner rieng -> coi nhu
      // Etsy xu ly xong the do.
      const xongTheoThe = theMoi.length === soAnhThem && soDaCoAnh === soAnhThem && soConSpinner === 0;
      // Tieu chi DU PHONG (v9.40), khong phu thuoc viec tim dung the anh: o "Add photos" cua Etsy da
      // tru du so anh cua lo VA khong con spinner nao dang hien trong ca muc anh.
      let soAnhTrang = soAnhTheoTrang();
      // Lo lam DAY listing (vd 7+7+6 = 20): Etsy co the an luon o "Add photos" -> khong doc duoc so.
      // CHI trong dung truong hop nay (va khung "Drag and drop" cua luoi trong cung khong hien) moi coi
      // nhu Etsy da dem du gioi han.
      if (soAnhTrang == null && soAnhTrangTruoc != null) {
        const gioiHan = gioiHanAnhTheoTrang();
        const muc = timKhoiMucAnh();
        if (gioiHan && soAnhTrangTruoc + soAnhThem === gioiHan && muc && !/drag\s+and\s+drop/i.test(muc.textContent)) {
          soAnhTrang = gioiHan;
        }
      }
      const soSpinnerMuc = demSpinnerTrongMucAnh();
      {
        const xongThe = theMoi.length === soAnhThem ? soAnhThem - soConSpinner : 0;
        let coTienTrien = false;
        if (cacThe.length > tot.theTrenLuoi) { tot.theTrenLuoi = cacThe.length; coTienTrien = true; }
        if (theMoi.length > tot.the) { tot.the = theMoi.length; coTienTrien = true; }
        if (soDaCoAnh > tot.anh) { tot.anh = soDaCoAnh; coTienTrien = true; }
        if (xongThe > tot.xong) { tot.xong = xongThe; coTienTrien = true; }
        if (soAnhTrang != null && soAnhTrang > tot.trang) { tot.trang = soAnhTrang; coTienTrien = true; }
        if (soSpinnerMuc != null && soSpinnerMuc < tot.spMuc) { tot.spMuc = soSpinnerMuc; coTienTrien = true; }
        if (coTienTrien) {
          tienTrienCuoi = Date.now();
          if (troi > thoiHan) console.log(`[Etsy Auto] Quá ${thoiHan / 1000}s nhưng Etsy vẫn đang xử lý thêm ảnh — tiếp tục chờ (đã ${Math.round(troi / 1000)}s)`);
        }
      }
      const xongTheoTrang =
        soAnhTrangTruoc != null && soAnhTrang != null && soAnhTrang >= soAnhTrangTruoc + soAnhThem && soSpinnerMuc === 0;
      const xong = xongTheoThe || xongTheoTrang;

      if (xong) {
        soLanOnDinhLienTiep++;
        // Doi trang thai "xong" GIU NGUYEN qua 2 lan kiem tra lien tiep (~1s/lan) truoc khi tin —
        // phong khi selector spinner o tren khong khop dung markup that cua Etsy (doan "do rong"
        // van co the doan sai): 2 lan on dinh giup giam rui ro tuong xong qua som luc nut Publish
        // van con dang disabled o phia Etsy.
        if (soLanOnDinhLienTiep >= 2) {
          console.log(`[Etsy Auto] Etsy xử lý xong ${soAnhThem} ảnh sau ${((Date.now() - moc) / 1000).toFixed(1)}s`);
          return { ok: true };
        }
      } else {
        soLanOnDinhLienTiep = 0;
      }

      const giayDaTroi = Math.round((Date.now() - moc) / 1000);
      if (typeof baoTienDo === 'function') {
        // So anh da xong: uu tien dem theo the (khi da thay du the moi), khong thi theo spinner con lai
        // trong ca muc anh (anh cua cac lo truoc da xong nen spinner con lai la cua lo nay).
        const soXong =
          theMoi.length === soAnhThem
            ? soAnhThem - soConSpinner
            : soSpinnerMuc != null && soAnhTrang != null && soAnhTrangTruoc != null && soAnhTrang >= soAnhTrangTruoc + soAnhThem
              ? Math.max(0, soAnhThem - soSpinnerMuc)
              : 0;
        baoTienDo({ giay: giayDaTroi, soXong });
      }
      if (giayDaTroi - giayLogCuoi >= 5) {
        giayLogCuoi = giayDaTroi;
        console.log(
          `[Etsy Auto] ... đã chờ ${giayDaTroi}s cho ${soAnhThem} ảnh: ${cacThe.length} thẻ đang có trên lưới, ` +
            `${theMoi.length}/${soAnhThem} thẻ mới xuất hiện, ${soDaCoAnh}/${soAnhThem} có ảnh xem trước, ` +
            `${soConSpinner} thẻ còn spinner | Etsy đếm ${soAnhTrang ?? '?'} ảnh (trước lô: ${soAnhTrangTruoc ?? '?'}), ` +
            `${soSpinnerMuc ?? '?'} spinner trong mục ảnh | ${tomTatUpload(moc)}`
        );
      }

      await cho(1000);
    }
    const giayTong = Math.round((Date.now() - moc) / 1000);
    const giayTuTienTrien = Math.round((Date.now() - tienTrienCuoi) / 1000);
    const tomTat = tomTatUpload(moc);
    console.warn(`[Etsy Auto] Hết ${giayTong}s vẫn chưa xử lý xong ${soAnhThem} ảnh (không thấy tiến triển thêm trong ${giayTuTienTrien}s) | ${tomTat}`);
    NHAT_KY_UPLOAD.filter((r) => r.batDau >= moc).forEach((r) => console.warn('[Etsy Auto]   ' + moTaYeuCauUpload(r)));
    return { ok: false, lyDo: 'het_gio', giay: giayTong, giayTuTienTrien, tomTatUpload: tomTat };
  }

  // ---- Sap xep len dau: KHONG kha thi tu userscript, xem ghi chu duoi day ----
  //
  // Da thu giai lap ban phim (Space nhac len -> phim huong -> Space tha xuong) qua nhieu phien
  // ban, dung ca vung thong bao dnd-kit ("DndLiveRegion") de xac minh tung buoc. Ket qua thuc te
  // ON DINH qua nhieu lan thu: phim Space (nhac len) LUON kich hoat duoc dnd-kit (vung thong bao
  // doi dung), nhung KHONG MOT PHIM HUONG NAO (Trai/Phai/Len/Xuong), du gui bao nhieu lan hay
  // theo thu tu nao, tung lam anh dich chuyen — cho toi khi nguoi dung tu tay kiem chung TRUC TIEP
  // tren trang (khong qua script): bam Tab chon 1 anh, bam Space that, bam phim mui ten that ->
  // anh nhay vi tri BINH THUONG. Nghia la ban than tinh nang keo-tha-bang-ban-phim cua Etsy hoat
  // dong tot — chi rieng phim GIA LAP TU JAVASCRIPT la khong co tac dung.
  //
  // NGUYEN NHAN: moi KeyboardEvent tao bang `new KeyboardEvent(...)` roi `dispatchEvent()` LUON
  // co `isTrusted: false` — day la gioi han bao mat CUNG cua nen tang web, khong co API nao (kho
  // ke ca GM_* cua Violentmonkey/Tampermonkey) cho phep script tao ra su kien "dang tin" nhu tu
  // ban phim that. Nut Space (nhac len) di qua props onKeyDown cua React (React KHONG loc theo
  // isTrusted nen van goi duoc), nhung buoc XU LY TIEP theo khi dang keo (phim huong) duoc dnd-kit
  // gan bang addEventListener() TRUC TIEP vao document — loai listener nay rat co the (va ket qua
  // kiem chung khop voi gia thuyet nay) CHU DONG BO QUA moi su kien co isTrusted=false de chan
  // thao tung bang script. Vi day la gioi han cua CHINH TRINH DUYET, doi sang gia lap chuot
  // (PointerEvent/MouseEvent) cung se dinh y het gioi han nay nen khong dang thu.
  //
  // KET LUAN: buoc "dua anh moi len dau" khong the tu dong hoa an toan tu userscript. Script chi
  // con lam duoc phan UPLOAD (khong dinh gioi han nay vi gan File vao input khong phai su kien ban
  // phim/chuot), con buoc sap xep de nguoi dung tu keo tay — thuong chi mat vai giay.

  // ---- Nut ket thuc (Publish copy with changes) ----

  function timNutTheoNhan(chu) {
    const can = chu.toLowerCase();
    return [...document.querySelectorAll('button, a[role="button"]')].find(
      (b) => b.textContent.trim().toLowerCase() === can && !b.disabled && dangHienThi(b)
    );
  }

  // Doi toi da timeoutMs de MOT hop thoai/overlay MOI xuat hien roi tim nut co dung nhan trong do.
  // Dung cho chuoi hop thoai xac nhan cua Etsy sau khi bam "Publish copy with changes" — moi hop
  // thoai can vai tram ms de Etsy ve xong, kiem tra 1 lan duy nhat se hay bo lo.
  async function doiVaTimNutTheoNhan(nhan, timeoutMs) {
    const moc = Date.now();
    while (Date.now() - moc < timeoutMs) {
      const nut = timNutTheoNhan(nhan);
      if (nut) return nut;
      await cho(300);
    }
    return null;
  }

  // ---- Theo doi mang toi Etsy trong luc upload (v9.44) ----
  // Lan ket upload truoc do trung voi luc chinh request cua Etsy bi ERR_TIMED_OUT lien tuc — tuc la
  // mang toi etsy.com chap chon, khong phai loi script. Script tu kiem tra dinh ky bang 1 request
  // NHO (HEAD /robots.txt cung nguon, khong cache, khong cookie) de bao ngay tren thong bao. fetch
  // chi bao loi khi LOI MANG that (moi ma HTTP ke ca 404 deu tinh la mang thong).
  const THOI_HAN_KIEM_TRA_MANG = 8000; // khong phan hoi sau chung nay = mang co van de
  const NGUONG_MANG_CHAM = 3000; // phan hoi cham hon chung nay = mang cham
  const KHOANG_KIEM_TRA_MANG = 10000;

  async function kiemTraMangEtsy() {
    if (navigator.onLine === false) return { tot: false, loai: 'mat_mang', ms: 0 };
    const moc = Date.now();
    const huy = typeof AbortController === 'function' ? new AbortController() : null;
    try {
      await voiThoiHan(
        fetch(`${location.origin}/robots.txt?ea_kiem_tra_mang=${moc}`, {
          method: 'HEAD',
          cache: 'no-store',
          credentials: 'omit',
          signal: huy ? huy.signal : undefined,
        }),
        THOI_HAN_KIEM_TRA_MANG,
        'het_gio'
      );
      const ms = Date.now() - moc;
      return { tot: ms < NGUONG_MANG_CHAM, loai: ms < NGUONG_MANG_CHAM ? 'tot' : 'cham', ms };
    } catch (loi) {
      if (huy) huy.abort();
      const ms = Date.now() - moc;
      return { tot: false, loai: loi && loi.message === 'het_gio' ? 'khong_phan_hoi' : 'loi', ms };
    }
  }

  // Vong kiem tra mang chay nen: cuoi() = ket qua moi nhat (null khi chua co), tomTat() de ket luan
  // luc dung, dung() de tat (vong lap tu thoat o lan lap ke tiep).
  function taoTheoDoiMang() {
    const cacLan = [];
    let daDung = false;
    (async () => {
      while (!daDung) {
        const kq = await kiemTraMangEtsy();
        if (daDung) break;
        cacLan.push(kq);
        if (!kq.tot) console.warn('[Etsy Auto] Kiểm tra mạng tới Etsy:', moTaMang(kq));
        await cho(KHOANG_KIEM_TRA_MANG);
      }
    })();
    return {
      cuoi: () => cacLan[cacLan.length - 1] || null,
      dung: () => {
        daDung = true;
      },
      tomTat: () => ({
        soLan: cacLan.length,
        soCham: cacLan.filter((k) => k.loai === 'cham').length,
        soLoi: cacLan.filter((k) => k.loai !== 'tot' && k.loai !== 'cham').length,
      }),
    };
  }

  function moTaMang(kq) {
    if (!kq) return '🌐 Đang kiểm tra mạng tới Etsy...';
    if (kq.loai === 'tot') return `🌐 Mạng tới Etsy: ổn (${kq.ms}ms)`;
    if (kq.loai === 'cham') return `⚠️ Mạng tới Etsy chậm: phản hồi sau ${(kq.ms / 1000).toFixed(1)}s`;
    if (kq.loai === 'mat_mang') return '⚠️ Máy đang mất kết nối mạng';
    if (kq.loai === 'khong_phan_hoi') return `⚠️ Etsy không phản hồi sau ${THOI_HAN_KIEM_TRA_MANG / 1000}s — mạng đang chập chờn`;
    return '⚠️ Không kết nối được tới Etsy (lỗi mạng)';
  }

  // Ket luan cho thong bao DUNG: co phai do mang khong
  function ketLuanMang({ soLan, soCham, soLoi }, tongByte = 0) {
    if (!soLan) return '🌐 Chưa kịp kiểm tra mạng tới Etsy.';
    if (soLoi) {
      return (
        `🌐 ${soLoi}/${soLan} lần kiểm tra mạng tới Etsy bị lỗi/không phản hồi — nhiều khả năng do mạng ` +
        '(thử tắt VPN/proxy hoặc đổi mạng rồi chạy lại).'
      );
    }
    if (soCham) return `🌐 ${soCham}/${soLan} lần kiểm tra mạng tới Etsy bị chậm — có thể do mạng yếu.`;
    // v9.94: ping nho chi do DO TRE, khong do duoc toc do UPLOAD — noi "khong phai do mang" la sai khi duong len cham
    return (
      `🌐 Ping nhỏ tới Etsy ổn suốt quá trình (${soLan} lần kiểm tra) nên không phải mất mạng — nhưng ping KHÔNG đo được tốc độ upload` +
      `${tongByte ? ` (lô này ~${(tongByte / 1048576).toFixed(1)} MB)` : ''}: nếu đường lên của máy ảo/proxy chậm thì ảnh vẫn lên lâu dù ping ổn.`
    );
  }

  // ---- Luong chinh ----

  // Uoc luong cho trong cua listing dich LUC BAT DAU Alt+V (tab Photo & Video co the chua mo nhung
  // Etsy giu san noi dung cac tab trong DOM). Chi de hien trong hop thoai chon — buoc upload do lai
  // so that va chon lai bang bang chon thuong neu so anh da chon khong con vua.
  function uocLuongAnhDich() {
    if (!timOChonAnhSanPham()) return { soAnhDangCo: 0, conLai: GIOI_HAN_ANH_MAC_DINH };
    const so = demSoAnhDangCo();
    return { soAnhDangCo: so, conLai: Math.max(0, laySoAnhConLai(so)) };
  }

  // luaChonSan (tuy chon): ket qua da chon trong hop thoai chung luc dan (cacAnh, hanhDong, thumbnail).
  async function tuUploadAnh(luaChonSan = null) {
    const goi = luaChonSan && luaChonSan.chiBangSize ? { tieuDe: luaChonSan.tieuDe || '', anh: [] } : await layAnhNguonMoiNoi();
    if (!goi) {
      hienThongBao(
        `⚠️ Chưa có ảnh nào. Hãy sang trang listing nguồn bấm Alt+G (hoặc Alt+C) bằng bản ${PHIEN_BAN}, ` +
          'rồi quay lại đây — Clipboard sẽ mang theo danh sách ảnh.',
        '#DC2626'
      );
      return;
    }

    if (!timOChonAnhSanPham()) {
      hienThongBao('⚠️ Không thấy ô upload ảnh. Hãy mở tab "Photos & video" của trang chỉnh sửa listing rồi thử lại.', '#DC2626');
      return;
    }

    const soAnhCu = demSoAnhDangCo();
    const conLai = laySoAnhConLai(soAnhCu);
    console.log(`[Etsy Auto] Lưới đang có ${soAnhCu} ảnh, trang báo còn chỗ cho ${conLai} ảnh nữa`);
    if (conLai === 0) {
      hienThongBao('⚠️ Listing này đã đầy ảnh, không còn chỗ để upload thêm.', '#DC2626');
      return;
    }

    // Thu vien anh bang size cua nguoi dung: LUON duoc them vao SAU CUNG, dung thu tu da luu.
    // Vi khong con buoc "dua len dau" (khong lam duoc tu script), cach duy nhat de co dung thu
    // tu [anh san pham... , anh bang size...] la nhoi dung thu tu do ngay tu dau — chi hoat dong
    // dung khi luoi dich con it/khong co anh cu lan vao giua (nguoi dung tu don truoc).
    const thuVienBangSize = docThuVienBangSize();
    if (conLai < thuVienBangSize.length) {
      hienThongBao(
        `⚠️ Chỉ còn chỗ cho ${conLai} ảnh, nhưng thư viện ảnh bảng size đang có ` +
          `${thuVienBangSize.length} ảnh cố định. Bớt ảnh trong thư viện (nút 📐) hoặc dọn chỗ trên listing.`,
        '#DC2626'
      );
      return;
    }
    const conLaiChoSanPham = conLai - thuVienBangSize.length;

    let luaChon = null;
    if (luaChonSan && luaChonSan.cacAnh.length <= conLaiChoSanPham) {
      luaChon = { ...luaChonSan };
      // Hop thoai chung uoc luong luc dau; neu thuc te listing da co anh thi khong Publish tu dong, khong chinh thumbnail
      if (soAnhCu > 0) {
        luaChon.hanhDong = 'khong';
        luaChon.thumbnail = null;
      }
    } else {
      if (luaChonSan) {
        hienThongBao(
          `⚠️ Chỉ còn chỗ cho ${conLaiChoSanPham} ảnh sản phẩm nhưng đã chọn ${luaChonSan.cacAnh.length} — mở lại hộp chọn ảnh.`,
          '#F59E0B'
        );
      }
      luaChon = await moBangChonAnh(goi, soAnhCu, conLaiChoSanPham, thuVienBangSize.length);
    }
    if (!luaChon) return;

    const { cacAnh, hanhDong, thumbnail } = luaChon;
    // Theo doi mang toi Etsy CHAY NEN suot qua trinh upload (v9.44); luon tat khi ket thuc du dung o
    // buoc nao (finally) de khong de lai vong lap kiem tra mang chay mai.
    const theoDoiMang = taoTheoDoiMang();
    try {
      await uploadCacAnhDaChon({ goi, cacAnh, hanhDong, thumbnail, thuVienBangSize, soAnhCu, theoDoiMang });
    } finally {
      theoDoiMang.dung();
    }
  }

  // Danh sach ly do KHONG nen tu Publish (rong = on): anh khong lay duoc tu nguon, Etsy dem thieu anh,
  // Etsy dang hien toast loi upload, hoac con anh dang quay spinner.
  function kiemTraAnhTruocPublish(soAnhCanCo, soAnhLayLoi) {
    const lyDo = [];
    if (soAnhLayLoi > 0) lyDo.push(`${soAnhLayLoi} ảnh không lấy được từ listing nguồn`);
    const soDem = soAnhTheoTrang() ?? layCacTheAnh().length;
    if (soDem < soAnhCanCo) lyDo.push(`Etsy chỉ có ${soDem}/${soAnhCanCo} ảnh`);
    const loi = timThongBaoLoiUploadEtsy();
    if (loi) lyDo.push(`Etsy đang báo lỗi "${loi.textContent.trim().slice(0, 80)}"`);
    const soSpinner = demSpinnerTrongMucAnh();
    if (soSpinner) lyDo.push(`còn ${soSpinner} ảnh đang xử lý`);
    return lyDo;
  }

  async function uploadCacAnhDaChon({ goi, cacAnh, hanhDong, thumbnail, thuVienBangSize, soAnhCu, theoDoiMang }) {
    const tongSoAnhChon = cacAnh.length + thuVienBangSize.length;
    // Thong bao tien do HIEN LIEN TUC (ms = 0), dong cuoi luon la tinh trang mang toi Etsy; mang
    // xau thi doi sang mau cam de de nhin thay.
    const baoTienDo = (dong) => {
      const mang = theoDoiMang.cuoi();
      hienThongBao(`${dong}\n${moTaMang(mang)}`, mang && !mang.tot ? '#F59E0B' : '#2563EB', 0);
    };

    // Buoc 1: tai bytes cua tung anh ve (khong ton request API Etsy, chi ton bang thong).
    // Tai SONG SONG (toi da DO_SONG_SONG_TAI_ANH anh cung luc) thay vi tung anh mot — day la
    // phan chinh quyet dinh toc do tong the, vi buoc Etsy tu xu ly anh o buoc sau la toc do
    // may chu cua ho, khong lam nhanh hon duoc. Anh san pham va anh bang size tai THANH 2 DOT
    // rieng (khong tron chung) de GIU DUNG THU TU cuoi cung: san pham truoc, bang size sau.
    baoTienDo(`⏳ Đang lấy ${tongSoAnhChon} ảnh (song song)...`);
    const tenGoc = lamSachTenFile(goi.tieuDe || 'etsy-image');
    const capNhatTienDo = (daXong, tong, nhan) => baoTienDo(`⏳ Đã lấy ${daXong}/${tong} ảnh${nhan} (nén ảnh > 1MB)...`);

    const cacFileSanPham = await taiCacAnhSongSong(cacAnh, tenGoc, (daXong, tong) =>
      capNhatTienDo(daXong, tong, ' sản phẩm')
    );
    const cacFileBangSize = thuVienBangSize.length
      ? await taiCacAnhSongSong(thuVienBangSize, `${tenGoc} - bang-size`, (daXong, tong) =>
          capNhatTienDo(daXong, tong, ' bảng size')
        )
      : [];
    const cacFile = [...cacFileSanPham, ...cacFileBangSize];

    if (!cacFile.length) {
      hienThongBao('❌ Không lấy được ảnh nào. Xem Console (F12) để biết chi tiết.', '#DC2626', 0);
      return;
    }

    // Buoc 2+3: nhoi anh vao o upload theo TUNG LO nho (so anh/lo: docSoAnhMoiLo()), cho Etsy
    // xu ly xong lo nay roi moi nhoi lo tiep theo — thay vi nhoi TAT CA cung 1 luc (de gap loi
    // tu chinh backend upload cua Etsy khi qua tai, xem ghi chu tai
    // choEtsyXuLyAnh()/timThongBaoLoiUploadEtsy()).
    //
    // v9.39 (theo yeu cau nguoi dung): KHONG thu lai, KHONG tai anh con thieu xuong may. Lo nao
    // loi (Etsy bao loi that / het cho / qua THOI_HAN_CHO_ETSY_XU_LY_ANH chua xong) thi DUNG LUON,
    // khong nhoi cac lo sau, bao ro da len bao nhieu anh de nguoi dung tu xu ly phan con lai.
    let soAnhDaXuLyXong = 0;
    let dungGiuaChung = null; // { lyDo, chiTiet, soLo } khi 1 lo loi

    const cacLo = chiaThanhCacLo(cacFile, docSoAnhMoiLo());
    console.log(`[Etsy Auto] Upload ${cacFile.length} ảnh theo ${cacLo.length} lô (${docSoAnhMoiLo()} ảnh/lô)`);
    for (let chiSoLo = 0; chiSoLo < cacLo.length; chiSoLo++) {
      const lo = cacLo[chiSoLo];
      const soLo = chiSoLo + 1;

      // Dong/ghi nho toast loi cu TRUOC khi nhoi, de lan cho nay khong "thay loi" cu.
      const loiCanBoQua = await donThongBaoLoiCu();
      // Query lai o ngay truoc khi nhoi vi React co the da ve lai <input> khac giua chung
      const oChonAnh = timOChonAnhSanPham();
      if (!oChonAnh) {
        hienThongBao('❌ Ô upload ảnh biến mất giữa chừng. Hãy tải lại trang chỉnh sửa rồi thử lại.', '#DC2626', 0);
        return;
      }
      // Do so the NGAY TRUOC lan nhoi nay (khong cong don tu dau) de cat dung cac the moi.
      const soTheTruoc = layCacTheAnh().length;
      const soAnhTrangTruoc = soAnhTheoTrang();
      // Kiem tra con du cho cho CA lo — nhoi vuot gioi han chi nhan ve toast "You can only add 20 photos".
      const soChoConLai = laySoAnhConLai(soTheTruoc);
      let ketQuaLo;
      if (soChoConLai < lo.length) {
        ketQuaLo = { ok: false, lyDo: 'het_cho', chiTiet: `listing chỉ còn chỗ cho ${soChoConLai} ảnh, lô này cần ${lo.length}` };
      } else {
        nhoiFileVaoO(oChonAnh, lo);
        console.log(`[Etsy Auto] Lô ${soLo}: đã nhồi ${lo.length} ảnh`);
        const tongSoLo = cacLo.length;
        ketQuaLo = await choEtsyXuLyAnh(soTheTruoc, lo.length, loiCanBoQua, soAnhTrangTruoc, ({ giay, soXong }) =>
          baoTienDo(
            `⏳ Lô ${soLo}/${tongSoLo}: Etsy đã xử lý ${soXong}/${lo.length} ảnh — ${giay}s` +
              (giay > thoiHanChoLo(lo.length) / 1000 ? ' (đang chờ thêm vì Etsy vẫn đang xử lý)' : `/${thoiHanChoLo(lo.length) / 1000}s`) +
              '\n' +
              `Tổng: xong ${soAnhDaXuLyXong}/${cacFile.length} ảnh`
          )
        );
      }

      if (!ketQuaLo.ok) {
        console.warn(`[Etsy Auto] Lô ${soLo} lỗi (${ketQuaLo.lyDo}${ketQuaLo.chiTiet ? ': ' + ketQuaLo.chiTiet : ''}) — dừng luôn, không thử lại.`);
        dungGiuaChung = { ...ketQuaLo, soLo, soAnhLo: lo.length, tongByteLo: lo.reduce((a, f) => a + (f.size || 0), 0) };
        break;
      }
      soAnhDaXuLyXong += lo.length;
      if (chiSoLo < cacLo.length - 1) gdPhatAm('loXong'); // lo cuoi: am "Hoan tat" o thong bao ket thuc
    }

    if (dungGiuaChung) {
      const lyDoChu =
        dungGiuaChung.lyDo === 'loi_that'
          ? `Etsy báo lỗi: "${dungGiuaChung.chiTiet}"`
          : dungGiuaChung.lyDo === 'het_cho'
            ? `hết chỗ (${dungGiuaChung.chiTiet})`
            : `quá ${dungGiuaChung.giay || thoiHanChoLo(dungGiuaChung.soAnhLo) / 1000}s Etsy chưa xử lý xong${dungGiuaChung.giayTuTienTrien != null ? ` (không thấy tiến triển thêm trong ${dungGiuaChung.giayTuTienTrien}s)` : ''} — ảnh của lô này có thể vẫn đang lên tiếp, chờ một chút rồi kiểm tra lưới trước khi tự thêm ảnh để tránh trùng`;
      hienThongBao(
        `⛔ Dừng ở lô ${dungGiuaChung.soLo}: ${lyDoChu}. Đã upload xong ${soAnhDaXuLyXong}/${cacFile.length} ảnh, ` +
          `${cacFile.length - soAnhDaXuLyXong} ảnh còn lại chưa upload — bạn tự thêm phần còn lại.\n` +
          ketLuanMang(theoDoiMang.tomTat(), dungGiuaChung.tongByteLo) +
          (dungGiuaChung.tomTatUpload ? `\n📤 ${dungGiuaChung.tomTatUpload}` : '') +
          '\n(Bấm vào thông báo để ẩn)',
        '#DC2626',
        0
      );
      return;
    }

    // Buoc 4: dua anh moi len dau luoi — KHONG lam duoc tu script (xem ghi chu tai
    // "Sap xep len dau: KHONG kha thi tu userscript" o tren: gia lap phim/chuot deu bi dnd-kit
    // bo qua vi khong phai su kien "dang tin" tu ban phim/chuot that — gioi han cua trinh duyet,
    // khong phai loi script). Neu luoi dich dang trong (soAnhCu=0) thi thu tu vua nhoi vao da
    // dung san (san pham truoc, bang size sau) — khong can dua len dau nua.
    const ghiChuSapXep =
      soAnhCu > 0
        ? ' — ảnh mới nằm ở CUỐI lưới, bạn tự kéo lên đầu (không tự động hoá được, xem README)'
        : '';

    // Buoc 5: hanh dong ket thuc (chi khi nguoi dung chon "Publish" trong bang chon — lua chon
    // "Save as draft" rieng da bo, vi hanhDong gio chi con 'khong' hoac 'publish').
    //
    // Bam "Publish copy with changes" CHUA XONG NGAY — Etsy con hien them 1-2 hop thoai xac nhan
    // truoc khi that su dang ban:
    //   1) (Tuy chon, chi hien khi Etsy phat hien van de nhu "gia ban chenh lech qua rong") Hop
    //      thoai "There is 1 factor that may affect this listing's performance" — phai bam
    //      "Skip and continue" (nut phu, KHONG phai nut chinh "Edit listing" — bam nham no se
    //      chuyen huong sang sua listing thay vi tiep tuc dang ban).
    //   2) Hop thoai xac nhan cuoi cung "You are about to publish a new listing" — bam nut chinh
    //      "Publish" (id="shop-manager--listing-publish" nhung KHONG dung id de tim, vi id nay
    //      Etsy tai su dung cho ca nut "Edit listing" o hop thoai (1) — chi tin duoc nhan chu).
    // Buoc 4b (v9.45): chinh thumbnail anh dau theo vung nguoi dung da chon trong bang chon anh.
    // Lam TRUOC Publish; chinh khong xong thi KHONG tu Publish (tranh dang ban voi thumbnail sai).
    let ghiChuThumbnail = '';
    let thumbnailChuaXong = false;
    if (thumbnail) {
      baoTienDo('🖼️ Đang chỉnh thumbnail ảnh đầu ("Adjust thumbnails")...');
      const kq = await apDungThumbnailEtsy(thumbnail);
      thumbnailChuaXong = !kq.ok;
      ghiChuThumbnail = kq.ok ? ' → đã chỉnh thumbnail' : ` — ⚠️ thumbnail: ${kq.chiTiet}`;
    }

    // Buoc 4c (v9.51): KIEM TRA LAN CUOI TREN TRANG truoc khi tu Publish. Anh thieu/loi ma van dang
    // ban thi phai sua listing sau, nen co bat ky dau hieu nao la KHONG Publish, de nguoi dung tu xem.
    const thieu = tongSoAnhChon - cacFile.length;
    const lyDoKhongPublish = [];
    if (hanhDong === 'publish') {
      await cho(1500); // cho Etsy kip hien toast loi (neu co) cua anh cuoi cung
      lyDoKhongPublish.push(...kiemTraAnhTruocPublish(soAnhCu + cacFile.length, thieu));
      if (thumbnailChuaXong) lyDoKhongPublish.push('thumbnail chưa chỉnh xong');
      if (lyDoKhongPublish.length) console.warn('[Etsy Auto] Không tự Publish vì:', lyDoKhongPublish);
    }

    let ghiChuKetThuc = '';
    let daBamPublishCuoi = false;
    if (hanhDong === 'publish' && lyDoKhongPublish.length) {
      ghiChuKetThuc = ` — ⛔ KHÔNG bấm Publish vì: ${lyDoKhongPublish.join('; ')}. Kiểm tra lại ảnh rồi tự bấm Publish.`;
    } else if (hanhDong === 'publish') {
      // Doi (khong chi cho 1 nhip co dinh roi kiem tra 1 lan) vi nut nay co the con DISABLED vai
      // giay sau khi <img> xem truoc da hien du — Etsy con 1 buoc hoan tat rieng (vd tao thumbnail
      // cuoi cung) truoc khi cho phep bam Publish, tung gap thuc te: toast bao "khong tim thay nut"
      // trong khi 1 vai the anh vAN con spinner dang xu ly tren man hinh.
      const nutBatDau = await doiVaTimNutTheoNhan('Publish copy with changes', 8000);
      if (!nutBatDau) {
        ghiChuKetThuc = ' — ⚠️ không tìm thấy nút "Publish copy with changes", bạn bấm giúp';
      } else {
        nutBatDau.click();

        // Hop thoai canh bao hieu suat: KHONG PHAI luc nao cung hien, nen cho ngan (3s) roi bo
        // qua neu khong thay, khong coi la loi.
        const nutSkip = await doiVaTimNutTheoNhan('Skip and continue', 3000);
        if (nutSkip) nutSkip.click();

        const nutXacNhan = await doiVaTimNutTheoNhan('Publish', 8000);
        if (nutXacNhan) {
          nutXacNhan.click();
          daBamPublishCuoi = true;
          ghiChuKetThuc = nutSkip
            ? ' → đã bấm "Publish copy with changes" → "Skip and continue" → "Publish"'
            : ' → đã bấm "Publish copy with changes" → "Publish"';
        } else {
          ghiChuKetThuc = ' — ⚠️ đã bấm "Publish copy with changes" nhưng không thấy hộp thoại xác nhận "Publish", bạn tự kiểm tra và bấm giúp';
        }
      }
    }

    const ghiChuBangSize = thuVienBangSize.length
      ? ` (gồm ${cacFileSanPham.length} sản phẩm + ${cacFileBangSize.length} bảng size)`
      : '';
    const khongPublish = ghiChuKetThuc.includes('⛔');
    hienThongBao(
      `${khongPublish ? '⚠️' : '✅'} Đã upload ${cacFile.length}/${tongSoAnhChon} ảnh${ghiChuBangSize}${thieu ? ` (lỗi ${thieu} ảnh)` : ''}` +
        `${ghiChuSapXep}${ghiChuThumbnail}${ghiChuKetThuc}`,
      khongPublish
        ? '#DC2626'
        : soAnhCu > 0 || ghiChuKetThuc.includes('⚠️') || ghiChuThumbnail.includes('⚠️') || thieu
          ? '#F59E0B'
          : '#16A34A',
      khongPublish || ghiChuThumbnail.includes('⚠️') ? 0 : 15000,
      !khongPublish && !(soAnhCu > 0 || ghiChuKetThuc.includes('⚠️') || ghiChuThumbnail.includes('⚠️') || thieu) ? 'hoanTat' : undefined
    );
    // v11.4: chi khi SCRIPT da bam "Publish" cuoi cung va nguoi dung tick "tu dong tab"
    if (daBamPublishCuoi && docGiaTriLuu(KHOA_DONG_TAB_SAU_PUBLISH) === '1') await dongTabSauPublish();
  }

  // ---- Tu dong tab sau khi script bam Publish (v11.4) ----
  // Doi Etsy bao dang thanh cong ("Your listing has been successfully ...") hoac roi trang soan, doi gui
  // xong danh dau ✅ len Sheet, roi dem nguoc 5s (bam vao thong bao / Esc de huy) moi window.close().
  async function dongTabSauPublish() {
    const daDangThanhCong = () =>
      !location.pathname.includes('/listing-editor') ||
      [...document.querySelectorAll('[role="status"], [class*="wt-toast--success"]')].some(
        (e) => !e.closest('#etsy-auto-panel, #ea-toast') && /successfully|has been (published|updated)/i.test(e.textContent || '')
      );
    let thanhCong = false;
    for (const het = Date.now() + 30000; Date.now() < het; ) {
      if (daDangThanhCong()) {
        thanhCong = true;
        break;
      }
      await cho(300);
    }
    if (!thanhCong) {
      hienThongBao('⚠️ Chưa thấy Etsy báo đăng thành công sau 30s nên KHÔNG tự đóng tab. Bạn kiểm tra giúp.', '#F59E0B', 0, 'canhBao');
      return;
    }
    // Cho gui xong su kien "da dang" len Sheet (toi da 15s) de khong mat danh dau khi dong tab
    const henGui = Date.now() + 15000;
    while (Date.now() < henGui && (dangDongBoTrangNay || docJsonLuu(KHOA_DANH_DAU_CHO_GUI, []).length)) await cho(300);
    let huy = false;
    const huyDong = (e) => {
      if (e.type === 'keydown' ? e.key === 'Escape' : e.target && e.target.closest && e.target.closest('#ea-toast')) huy = true;
    };
    document.addEventListener('pointerdown', huyDong, true);
    document.addEventListener('keydown', huyDong, true);
    try {
      for (let giay = 5; giay > 0 && !huy; giay--) {
        hienThongBao(`🚪 Đã đăng xong, sẽ đóng tab sau ${giay}s\nBấm vào thông báo này hoặc Esc để giữ tab lại`, '#16A34A', 0);
        await cho(1000);
      }
    } finally {
      document.removeEventListener('pointerdown', huyDong, true);
      document.removeEventListener('keydown', huyDong, true);
    }
    if (huy) {
      hienThongBao('Đã huỷ tự đóng tab', '#6B7280', 3000);
      return;
    }
    window.close();
    // Trinh duyet tu choi dong (vd ban Violentmonkey cu chua co quyen window.close)
    await cho(800);
    hienThongBao('⚠️ Trình duyệt không cho đóng tab này, bạn đóng tay giúp. Hãy bấm ⟳ Cập nhật để script nhận quyền đóng tab.', '#F59E0B', 0, 'canhBao');
  }

  // ================== VARIATIONS: COPY / DAN / CHI DIEN GIA ==================
  // Gop tu script rieng "Etsy Variations Copy/Paste" (v1.3). Boc trong 1 IIFE rieng de cac ham tro
  // giup cung ten (dangHienThi, setNativeValue, bam...) KHONG de len ham cua phan con lai.
  //   - Copy variations : doc cac bang Variations (ten variation, ten option, gia, Visible) o listing
  //                        nguon, ghi vao Clipboard he thong (dan duoc sang trinh duyet khac) + GM_setValue
  //   - Dan variations  : Add variation -> Create your own -> Name + tung option (Add) -> Done,
  //                        lap lai qua "Add a variation"; bat Prices vary + chon variation co gia -> Apply;
  //                        roi dien gia va bat/tat Visible
  //   - Chi dien gia    : variations da co san -> chi dien gia + Visible, khop theo ten option
  const BienThe = (function () {
    const log = (...a) => console.log('[Etsy Auto][Variations]', ...a);
    const canhBao = (...a) => console.warn('[Etsy Auto][Variations]', ...a);
    const KHOA_LUU = 'etsy_variations_data_v1';

    // ================== HAM DUNG CHUNG ==================

    const cho = (ms) => new Promise((r) => setTimeout(r, ms));

    function chuan(s) {
      return (s || '').replace(/\s+/g, ' ').trim().toLowerCase();
    }

    function dangHienThi(el) {
      if (!el || !el.isConnected) return false;
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return false;
      const st = getComputedStyle(el);
      return st.visibility !== 'hidden' && st.display !== 'none';
    }

    async function doi(hamTim, ms = 8000, buoc = 150) {
      const het = Date.now() + ms;
      while (Date.now() < het) {
        try {
          const kq = hamTim();
          if (kq) return kq;
        } catch (e) {
          /* thu lai */
        }
        await cho(buoc);
      }
      return null;
    }

    // O input cua Etsy dung React -> phai goi setter goc roi ban su kien, gan .value thuong se bi bo qua
    function setNativeValue(el, value) {
      const proto = Object.getPrototypeOf(el);
      const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
      if (setter) setter.call(el, value);
      else el.value = value;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }

    function roiKhoiO(el) {
      el.dispatchEvent(new FocusEvent('blur', { bubbles: false }));
      el.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    }

    // Bam bang chuoi su kien day du (mot so nut Etsy nghe pointerdown/mousedown).
    // KHONG truyen "view: window": trong sandbox Violentmonkey, window la doi tuong boc chu khong
    // phai Window that cua trang -> new PointerEvent/MouseEvent nem TypeError. Moi su kien boc
    // try/catch rieng de 1 loai loi khong chan ca chuoi, va luon ket thuc bang el.click().
    function bam(el) {
      // v9.96: <clg-button> (nut moi cua Etsy, vd "Add variation") la web component: nut that nam trong shadow DOM,
      // su kien ban len the boc ngoai khong toi duoc handler cua nut that -> bam thang vao <button> ben trong.
      if (el && el.shadowRoot) {
        const trong = el.shadowRoot.querySelector('button');
        if (trong) el = trong;
      }
      try {
        el.scrollIntoView({ block: 'center', behavior: 'instant' });
      } catch (e) {
        /* noop */
      }
      const chung = { bubbles: true, cancelable: true, button: 0, buttons: 1 };
      const ban = (Loai, ten, them = {}) => {
        try {
          if (typeof Loai === 'function') el.dispatchEvent(new Loai(ten, { ...chung, ...them }));
        } catch (e) {
          canhBao(`Khong ban duoc ${ten}:`, e);
        }
      };
      ban(window.PointerEvent, 'pointerdown');
      ban(MouseEvent, 'mousedown');
      if (typeof el.focus === 'function') el.focus();
      ban(window.PointerEvent, 'pointerup', { buttons: 0 });
      ban(MouseEvent, 'mouseup', { buttons: 0 });
      el.click();
    }

    function guiEnter(el) {
      const o = { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true };
      el.dispatchEvent(new KeyboardEvent('keydown', o));
      el.dispatchEvent(new KeyboardEvent('keypress', o));
      el.dispatchEvent(new KeyboardEvent('keyup', o));
    }

    function hienThongBao(text, mau = '#1F2937', ms = 4000, am) {
      gdHienTheThongBao(text, mau, ms, am); // v11.0: dung chung the thong bao + am thanh
    }
    const XANH = '#15803D';
    const DO = '#B91C1C';
    const VANG = '#B45309';

    function docLuu() {
      try {
        const s = typeof GM_getValue === 'function' ? GM_getValue(KHOA_LUU, '') : localStorage.getItem(KHOA_LUU);
        return s ? JSON.parse(s) : null;
      } catch (e) {
        return null;
      }
    }

    function ghiLuu(duLieu) {
      const s = JSON.stringify(duLieu);
      if (typeof GM_setValue === 'function') GM_setValue(KHOA_LUU, s);
      else localStorage.setItem(KHOA_LUU, s);
    }

    // ================== BUOC 1: DOC VARIATIONS TREN TRANG NGUON ==================

    function layCacBang() {
      return [...document.querySelectorAll('[data-testid="variations-table"]')];
    }

    function tenBang(bang) {
      return bang.querySelector('[data-id="le-variations-table"]')?.textContent.trim() || '';
    }

    function oGiaCuaDong(tr) {
      return tr.querySelector('input[data-testid="price-input"]');
    }

    function congTacCuaDong(tr) {
      return tr.querySelector('[data-clg-id="WtSwitch"] input[type="checkbox"], input.wt-switch');
    }

    function tenDong(tr) {
      const th = tr.querySelector('th[scope="row"]')?.textContent.trim();
      if (th) return th;
      // v9.97: giao dien moi cua Etsy — <th scope="row"> chi chua icon anh (khong co chu), TEN option nam o 1 <td> ke ben
      // (<td><span>Comfort Adult Tee S</span></td>). Lay o dau tien co chu, bo qua o co input/nut (checkbox, o gia, switch).
      for (const o of tr.querySelectorAll('td, th')) {
        if (o.querySelector('input, select, textarea, button')) continue;
        const c = o.cloneNode(true);
        c.querySelectorAll('.wt-screen-reader-only, svg').forEach((e) => e.remove());
        const t = (c.textContent || '').replace(/\s+/g, ' ').trim();
        if (t) return t;
      }
      return '';
    }

    function docVariations() {
      return layCacBang()
        .map((bang) => {
          const luaChon = [...bang.querySelectorAll('tbody tr')]
            .map((tr) => {
              const sw = congTacCuaDong(tr);
              return {
                ten: tenDong(tr),
                gia: (oGiaCuaDong(tr)?.value || '').trim(),
                hien: sw ? sw.checked : true,
              };
            })
            .filter((o) => o.ten);
          return {
            ten: tenBang(bang),
            coGia: !!bang.querySelector('input[data-testid="price-input"]'),
            luaChon,
          };
        })
        .filter((b) => b.ten && b.luaChon.length);
    }

    async function copyVariations() {
      const ds = docVariations();
      if (!ds.length) {
        hienThongBao('Không tìm thấy bảng Variations trên trang này', DO);
        return;
      }
      const thieuGia = ds.flatMap((b) => (b.coGia ? b.luaChon.filter((o) => !o.gia).map((o) => o.ten) : []));
      ghiLuu({ luc: Date.now(), variations: ds });
      const daGhiClipboard = await ghiClipboard(taoChuoiClipboard(ds));
      log('Da luu:', ds, 'clipboard:', daGhiClipboard);
      const tomTat = ds.map((b) => `${b.ten}: ${b.luaChon.length} option${b.coGia ? ' (có giá)' : ''}`).join('\n');
      if (thieuGia.length) {
        hienThongBao(`Đã copy, nhưng ${thieuGia.length} option chưa có giá:\n${thieuGia.slice(0, 5).join(', ')}`, VANG, 7000);
      } else {
        hienThongBao(
          `Đã copy Variations${daGhiClipboard ? ' (cả vào Clipboard)' : ''}\n${tomTat}`,
          daGhiClipboard ? XANH : VANG,
          4000,
          daGhiClipboard ? 'xongBuoc' : undefined
        );
      }
    }

    // ================== BUOC 2: TAO VARIATIONS TREN TRANG DICH ==================
    // Luong that cua Etsy:
    //   "Add variation" -> hop thoai chon (Size, Primary color...) -> "Create your own"
    //   -> hop thoai "Custom variation": o Name (#le-unstructured-variation-name-input),
    //      o option (#le-unstructured-variation-option-input) + nut "Add" cho TUNG option -> "Done"
    //   -> man hinh tong: "Add a variation" de them variation tiep theo (lai qua "Create your own")
    //   -> bat switch "Prices vary", chon variation trong #variations-select-controlsPrice -> "Apply"

    const ID_O_TEN = 'le-unstructured-variation-name-input';
    const ID_O_OPTION = 'le-unstructured-variation-option-input';
    const ID_SELECT_GIA = 'variations-select-controlsPrice';

    // Hop thoai dang mo tren cung. Khong co thi dung ca trang.
    function vungHopThoai() {
      const ds = [
        ...document.querySelectorAll(
          '.wt-overlay__modal, [role="dialog"], [aria-modal="true"], [data-clg-id="WtDialog"], [data-clg-id="WtOverlay"]'
        ),
      ].filter((el) => dangHienThi(el) && !el.closest('#etsy-auto-panel'));
      return ds[ds.length - 1] || document.body;
    }

    function cacNutHienThi(goc) {
      return [...goc.querySelectorAll('button, [role="button"], [role="menuitem"], [role="option"], clg-button')].filter(
        (b) => dangHienThi(b) && !b.disabled && b.getAttribute('aria-disabled') !== 'true' && !b.closest('#etsy-auto-panel')
      );
    }

    // Uu tien <button> that (vd "Add variation" nam trong 1 <span role="button"> boc ngoai)
    function timNut(goc, regex) {
      const khop = cacNutHienThi(goc).filter((b) => {
        const t = chuan(b.textContent || b.getAttribute('aria-label'));
        return t.length < 60 && regex.test(t);
      });
      return khop.find((b) => b.tagName === 'BUTTON') || khop[0] || null;
    }

    function oHienThi(id) {
      const o = document.getElementById(id);
      return dangHienThi(o) ? o : null;
    }

    function soOptionDaThem() {
      const badge = oHienThi(ID_O_TEN)?.closest('.wt-overlay__modal')?.querySelector('h2 .wt-badge');
      return badge ? parseInt(badge.textContent, 10) || 0 : -1;
    }

    async function themMotOption(ten) {
      const o = await doi(() => oHienThi(ID_O_OPTION), 4000);
      if (!o) return false;
      const truoc = soOptionDaThem();
      o.focus();
      setNativeValue(o, ten);

      // Nut "Add" chi het disabled sau khi React nhan gia tri
      const nutAdd = await doi(() => {
        const n = o.closest('.le-variation-options-input, .wt-form--group')?.querySelector('button');
        return n && !n.disabled && n.getAttribute('aria-disabled') !== 'true' ? n : null;
      }, 2500);
      if (nutAdd) bam(nutAdd);
      else guiEnter(o);

      const xong = await doi(() => {
        const oMoi = oHienThi(ID_O_OPTION);
        if (!oMoi || oMoi.value !== '') return null;
        return truoc < 0 || soOptionDaThem() > truoc ? true : null;
      }, 3000);
      return !!xong;
    }

    // v10.3: Etsy BAT SAN switch "Link photos to this variation" trong hop thoai Custom variation -> tat di.
    // Neu Etsy hoi lai "Turn off photo linking?" thi bam nut xac nhan (khong phai Cancel).
    async function tatLienKetAnhVariation(oTen, v, loi) {
      const modal = oTen.closest('.wt-overlay__modal') || vungHopThoai();
      const sw = [...modal.querySelectorAll('[data-clg-id="WtSwitch"] input[type="checkbox"], input.wt-switch[type="checkbox"]')].find(
        (o) => /link photos/.test(chuan(o.closest('.wt-switch__wrapper')?.textContent || nhanCuaO(o)))
      );
      if (!sw) return; // Etsy khong hien switch nay (vd variation khong ho tro anh) -> bo qua
      if (!sw.checked) return;
      sw.click();
      const daTat = await doi(() => {
        if (!sw.checked) return true;
        const hoi = [...document.querySelectorAll('[role="alertdialog"], [role="dialog"]')].find(
          (d) => dangHienThi(d) && /turn off photo linking/.test(chuan(d.getAttribute('aria-label') || d.textContent))
        );
        if (hoi) {
          const nut = cacNutHienThi(hoi).find((b) => !/^(cancel|keep|close)/.test(chuan(b.textContent || b.getAttribute('aria-label'))));
          if (nut) bam(nut);
        }
        return null;
      }, 3000);
      if (!daTat) loi.push(`Không tắt được "Link photos to this variation" (${v.ten}), hãy tắt tay`);
      await choNhip(150);
    }

    async function taoMotVariation(v, laDauTien, loi) {
      // Variation thu 2 tro di: bam "Add a variation" o man hinh tong
      if (!laDauTien) {
        const nut = await doi(() => timNut(vungHopThoai(), /^\+?\s*add (a |another )?variation$/), 6000);
        if (!nut) {
          loi.push(`Không thấy nút "Add a variation" (${v.ten})`);
          return false;
        }
        bam(nut);
      }

      // v9.96: Etsy doi "Add variation" thanh MENU ("Recently used" + muc "Create new", data-testid="create-new-variation");
      // ban cu thi hien thang hop thoai co nut "Create your own". Chap nhan ca hai; neu sau "Create new" con 1 buoc
      // "Create your own" thi bam them dung 1 lan.
      const timNutTaoMoi = () =>
        [...document.querySelectorAll('[data-testid="create-new-variation"]')].find(
          (e) => dangHienThi(e) && !e.closest('#etsy-auto-panel')
        ) ||
        timNut(document.body, /^\+?\s*create your own$/) ||
        timNut(document.body, /^\+?\s*create new( variation)?$/);
      const nutTaoMoi = await doi(timNutTaoMoi, 6000);
      if (!nutTaoMoi) {
        loi.push(`Không thấy nút "Create new" / "Create your own" (${v.ten})`);
        return false;
      }
      const daLaCreateOwn = /create your own/.test(chuan(nutTaoMoi.textContent));
      bam(nutTaoMoi);

      let daBamThem = daLaCreateOwn;
      const oTen = await doi(() => {
        const o = oHienThi(ID_O_TEN);
        if (o) return o;
        if (!daBamThem) {
          const nut = timNut(document.body, /^\+?\s*create your own$/);
          if (nut) {
            daBamThem = true;
            bam(nut);
          }
        }
        return null;
      }, 6000);
      if (!oTen) {
        loi.push(`Không thấy ô Name của Custom variation (${v.ten})`);
        return false;
      }
      oTen.focus();
      setNativeValue(oTen, v.ten);
      roiKhoiO(oTen);
      await choNhip(150);
      await tatLienKetAnhVariation(oTen, v, loi);

      let soLoi = 0;
      for (let i = 0; i < v.luaChon.length; i++) {
        kiemTraDung();
        const op = v.luaChon[i];
        hienThongBao(`Đang tạo "${v.ten}" (${i + 1}/${v.luaChon.length}): ${op.ten}`, '#1F2937', 0);
        if (!(await themMotOption(op.ten))) {
          soLoi++;
          canhBao('Khong them duoc option:', op.ten);
        }
      }
      if (soLoi) loi.push(`${soLoi} option của "${v.ten}" không thêm được`);

      const nutDone = await doi(() => {
        const modal = oHienThi(ID_O_TEN)?.closest('.wt-overlay__modal') || vungHopThoai();
        return timNut(modal, /^done$/);
      }, 4000);
      if (!nutDone) {
        loi.push(`Nút "Done" của "${v.ten}" vẫn bị khoá`);
        return false;
      }
      bam(nutDone);
      if (!(await doi(() => (oHienThi(ID_O_TEN) ? null : true), 5000))) {
        loi.push(`Bấm "Done" nhưng hộp thoại "${v.ten}" chưa đóng`);
        return false;
      }
      await choNhip(400);
      return true;
    }

    // Bat "Prices vary" va chon dung variation co gia rieng
    async function batGiaRieng(ds) {
      const coGia = ds.filter((v) => v.coGia);
      if (!coGia.length) return true;

      const sw = [...document.querySelectorAll('input.wt-switch[type="checkbox"]')].find(
        (o) => dangHienThi(o.closest('.wt-switch__wrapper')) && /^prices vary/.test(nhanCuaO(o))
      );
      if (!sw) return false;
      if (!sw.checked) sw.click();

      const sel = await doi(() => oHienThi(ID_SELECT_GIA) || document.getElementById(ID_SELECT_GIA), 3000);
      if (!sel) return false;
      let op;
      if (coGia.length > 1) op = [...sel.options].find((x) => x.value === 'unified');
      else op = [...sel.options].find((x) => chuan(x.textContent) === chuan(coGia[0].ten));
      if (!op) return false;
      if (sel.value !== op.value) setNativeValue(sel, op.value);
      return true;
    }

    // Lay chu mo ta cua 1 o input: aria-label, placeholder, <label for>, aria-labelledby
    function nhanCuaO(o) {
      const phan = [o.getAttribute('aria-label'), o.getAttribute('placeholder')];
      if (o.id) {
        const lb = document.querySelector(`label[for="${CSS.escape(o.id)}"]`);
        if (lb) phan.push(lb.textContent);
      }
      return chuan(phan.filter(Boolean).join(' '));
    }

    async function taoVariations(dsDayDu) {
      const loi = [];
      // v11.3: variation da co bang tren listing thi khong tao lai (vd listing da co Size, chi dan them Color)
      const daCo = layCacBang().map((b) => chuan(tenBang(b)));
      const ds = dsDayDu.filter((v) => !daCo.includes(chuan(v.ten)));
      if (!ds.length) return { ok: true, loi };
      const nutMo = timNut(document.body, /^\+?\s*add variations?$/) || timNut(document.body, /^\+?\s*manage variations?$/);
      if (!nutMo) return { ok: false, loi: ['Không thấy nút "Add variation"'] };
      const laThemMoi = /^\+?\s*add/.test(chuan(nutMo.textContent));
      bam(nutMo);

      for (let i = 0; i < ds.length; i++) {
        kiemTraDung();
        // "Manage variations" mo thang man hinh tong -> ca variation dau cung phai bam "Add a variation"
        if (!(await taoMotVariation(ds[i], i === 0 && laThemMoi, loi))) return { ok: false, loi };
      }

      if (!(await batGiaRieng(ds))) loi.push('Không bật được "Prices vary" (hãy bật tay rồi bấm Apply)');
      await choNhip(300);

      const nutApply = await doi(() => timNut(vungHopThoai(), /^apply$/), 5000);
      if (!nutApply) {
        loi.push('Không thấy nút "Apply"');
        return { ok: false, loi };
      }
      bam(nutApply);

      const daCoBang = await doi(() => (daCoDuBang(ds) ? true : null), 15000);
      if (!daCoBang) loi.push('Đã bấm Apply nhưng chưa thấy bảng Variations xuất hiện');
      return { ok: !!daCoBang, loi };
    }

    // ================== BUOC 3: DIEN GIA + VISIBLE ==================

    // Switch Visible bi khoa (aria-disabled) khi gia chua hop le -> dien HET gia truoc, roi moi bat/tat Visible
    async function dienGiaVaHienThi(ds) {
      const bangs = layCacBang();
      let soGia = 0;
      let soAn = 0;
      const thieu = [];
      const canDoiVisible = [];

      for (const v of ds) {
        kiemTraDung();
        const bang = bangs.find((b) => chuan(tenBang(b)) === chuan(v.ten));
        if (!bang) {
          thieu.push(`bảng "${v.ten}"`);
          continue;
        }
        const dong = [...bang.querySelectorAll('tbody tr')];
        for (const op of v.luaChon) {
          kiemTraDung();
          const tr = dong.find((d) => chuan(tenDong(d)) === chuan(op.ten));
          if (!tr) {
            thieu.push(op.ten);
            continue;
          }
          const oGia = oGiaCuaDong(tr);
          if (oGia && op.gia && oGia.value !== op.gia) {
            oGia.focus();
            setNativeValue(oGia, op.gia);
            roiKhoiO(oGia);
            soGia++;
            await cho(30);
          }
          canDoiVisible.push({ tr, hien: op.hien });
        }
      }

      await choNhip(500);
      for (const { tr, hien } of canDoiVisible) {
        kiemTraDung();
        const sw = await doi(() => {
          const x = congTacCuaDong(tr);
          return x && x.getAttribute('aria-disabled') !== 'true' ? x : null;
        }, 2000);
        if (sw && sw.checked !== hien) {
          sw.click();
          if (!hien) soAn++;
          await cho(30);
        }
      }
      return { soGia, soAn, thieu };
    }

    function daCoDuBang(ds) {
      const ten = layCacBang().map((b) => chuan(tenBang(b)));
      return ds.every((v) => ten.includes(chuan(v.ten)));
    }

    function baoKetQuaDien(kq) {
      let msg = `Đã điền ${kq.soGia} giá, ẩn ${kq.soAn} option`;
      if (kq.thieu.length) {
        msg += `\nKhông tìm thấy: ${kq.thieu.slice(0, 6).join(', ')}${kq.thieu.length > 6 ? '...' : ''}`;
        hienThongBao(msg, VANG, 9000);
      } else {
        hienThongBao(msg + '\nKiểm tra lại rồi bấm Save/Publish', XANH, 7000, 'danXong');
      }
    }

    let dangChay = false;
    // Bam nut "Dan variations" LAN 2 trong luc dang chay se yeu cau dung: khong ngat ngang duoc
    // await dang cho (khong co API huy cho Promise thuong), nen chi DAT CO, cac vong lap dai
    // (tung variation, tung option, tung dong dien gia) tu kiem tra co nay o dau moi buoc va tu
    // thoat ra bang cach nem 1 loi danh dau rieng (kiemTraDung), khong phai loi that.
    let yeuCauDung = false;
    const DANH_DAU_DA_DUNG = '__ETSY_VAR_DA_DUNG_THEO_YEU_CAU__';
    function kiemTraDung() {
      if (yeuCauDung) throw new Error(DANH_DAU_DA_DUNG);
    }

    // Doi nhan + mau nut "Dan variations" theo dung trang thai dang chay hay khong, de nguoi dung
    // biet bam lai la se DUNG chu khong phai chay lai tu dau.
    function capNhatNutDan() {
      const nut = document.getElementById('ea-btn-var-paste');
      if (!nut) return;
      nut.textContent = dangChay ? '⏹ Dừng' : '🎨 Dán';
      nut.style.background = dangChay ? '#B91C1C' : '#15803D';
    }

    async function danVariations(ds) {
      dangChay = true;
      yeuCauDung = false;
      capNhatNutDan();
      try {
        if (!daCoDuBang(ds)) {
          hienThongBao('Đang tạo Variations... (bấm lại nút để dừng)', '#1F2937', 0);
          const kq = await taoVariations(ds);
          if (!kq.ok) {
            log('Loi tao variations:', kq.loi);
            hienThongBao(
              `Chưa tạo tự động được:\n${kq.loi.join('\n')}\n\nHãy tạo tay trong "Manage variations" (đúng tên variation/option), bấm Apply rồi bấm "Chỉ điền giá".`,
              DO,
              15000
            );
            return;
          }
          await choNhip(800);
        }
        baoKetQuaDien(await dienGiaVaHienThi(ds));
      } catch (e) {
        if (e && e.message === DANH_DAU_DA_DUNG) {
          hienThongBao('⏹ Đã dừng theo yêu cầu.', VANG, 6000);
        } else {
          console.error('[Etsy Variations]', e);
          hienThongBao('Lỗi: ' + e.message, DO, 8000);
        }
      } finally {
        dangChay = false;
        yeuCauDung = false;
        capNhatNutDan();
      }
    }

    // Nut "Dan variations" tren panel goi thang ham nay: dang ranh -> bat dau dan; dang chay ->
    // coi la bam lan 2, chi dat co yeu cau dung (khong khoi dong lai tu dau).
    async function xuLyBamNutDan() {
      if (dangChay) {
        yeuCauDung = true;
        hienThongBao('⏹ Đã yêu cầu dừng, script sẽ dừng ở bước gần nhất...', VANG, 4000);
        return;
      }
      const ds = await layDuLieuDeDan();
      if (!ds) return;
      await danVariations(ds);
    }

    async function chiDienGia() {
      if (!layCacBang().length) {
        hienThongBao('Chưa có bảng Variations trên trang này', DO);
        return;
      }
      const ds = await layDuLieuDeDan();
      if (!ds) return;
      baoKetQuaDien(await dienGiaVaHienThi(ds));
    }

    // ================== CLIPBOARD (DUNG CHUNG GIUA CAC TRINH DUYET) ==================
    // GM_setValue la kho rieng cua TUNG trinh duyet (va tung ban Violentmonkey), nen Copy o Chrome
    // thi Firefox/Edge khong thay. Clipboard he thong thi moi trinh duyet tren cung may deu doc duoc,
    // nen Copy ghi ca 2 noi, con Dan uu tien doc Clipboard, khong co moi dung GM_setValue.
    // Chuoi co dau DAU_CLIPBOARD o dong dau de khong nham voi chu binh thuong dang nam trong Clipboard.

    const DAU_CLIPBOARD = 'ETSY_VARIATIONS_V1';

    function taoChuoiClipboard(ds) {
      return DAU_CLIPBOARD + '\n' + JSON.stringify(ds);
    }

    // Nhan ca chuoi co dau lan JSON tran (mang variations). Sai dinh dang -> null
    function tachChuoiClipboard(s) {
      s = String(s || '').trim();
      if (s.startsWith(DAU_CLIPBOARD)) s = s.slice(DAU_CLIPBOARD.length).trim();
      else if (!s.startsWith('[')) return null;
      try {
        const ds = JSON.parse(s);
        const hopLe =
          Array.isArray(ds) && ds.length && ds.every((v) => v && typeof v.ten === 'string' && Array.isArray(v.luaChon));
        if (!hopLe) return null;
        return ds.map((v) => ({
          ten: v.ten,
          coGia: !!v.coGia,
          luaChon: v.luaChon.map((o) => ({ ten: String(o.ten), gia: String(o.gia ?? ''), hien: o.hien !== false })),
        }));
      } catch (e) {
        return null;
      }
    }

    // ================== DAN THANG TU GOOGLE SHEETS (v9.36) ==================
    // Boi chon vung bang tren Google Sheets (co dong tieu de cang tot) -> Ctrl+C -> bam "Dan
    // variations" (hoac "Chi dien gia"). Sheets chep ra dang TSV (o cach nhau bang Tab, dong cach
    // nhau bang xuong dong). Script tu nhan:
    //   - cot TEN (option co gia, vd "Type & Size"): cot chu, uu tien tieu de co size/style/type
    //   - cac cot GIA: cot ma >= 80% o co gia tri la so -> nguoi dung chon 1 cot trong hop thoai
    //   - cot MAU (vd "Color"): cot chu con lai, uu tien tieu de co color/mau — doc lap voi cot ten
    // Dong khong co gia o cot gia da chon thi BO QUA (Etsy khoa switch Visible khi gia trong, nen
    // khong tao duoc dong "an" khong gia). Moi dong co gia deu de Visible (khong tu tat "Sold out").

    const KHOA_TUY_CHON_SHEET = 'etsy_variations_sheet_prefs_v1';
    const DO_DAI_TOI_DA_TEN = 20; // gioi han ky tu ten option cua Etsy

    function docTuyChonSheet() {
      try {
        const s =
          typeof GM_getValue === 'function' ? GM_getValue(KHOA_TUY_CHON_SHEET, '') : localStorage.getItem(KHOA_TUY_CHON_SHEET);
        return s ? JSON.parse(s) : {};
      } catch (e) {
        return {};
      }
    }

    // Chi la tien ich nho lua chon lan sau — loi ghi khong duoc chan viec dan
    function ghiTuyChonSheet(o) {
      try {
        const s = JSON.stringify(o);
        if (typeof GM_setValue === 'function') GM_setValue(KHOA_TUY_CHON_SHEET, s);
        else localStorage.setItem(KHOA_TUY_CHON_SHEET, s);
      } catch (e) {
        canhBao('Khong luu duoc lua chon dan tu Sheets:', e);
      }
    }

    // "$24.99" / "24,99" / "1,234.50" -> "24.99"; khong phai so -> ''
    function chuanGia(s) {
      let t = String(s || '').replace(/[\s$€£₫]/g, '');
      if (!t) return '';
      if (t.includes(',') && t.includes('.')) t = t.replace(/,/g, '');
      else if (t.includes(',')) t = t.replace(',', '.');
      if (!/^\d+(\.\d+)?$/.test(t)) return '';
      return Number(t).toFixed(2);
    }

    // TSV cua Google Sheets: o chua Tab/xuong dong/dau " duoc boc trong "..." (" ben trong nhan doi)
    function tachTsv(s) {
      const hang = [];
      let dong = [];
      let o = '';
      let trongNhay = false;
      for (let i = 0; i < s.length; i++) {
        const c = s[i];
        if (trongNhay) {
          if (c !== '"') o += c;
          else if (s[i + 1] === '"') {
            o += '"';
            i++;
          } else trongNhay = false;
        } else if (c === '"' && o === '') trongNhay = true;
        else if (c === '\t') {
          dong.push(o);
          o = '';
        } else if (c === '\n' || c === '\r') {
          if (c === '\r' && s[i + 1] === '\n') i++;
          dong.push(o);
          hang.push(dong);
          dong = [];
          o = '';
        } else o += c;
      }
      if (o !== '' || dong.length) {
        dong.push(o);
        hang.push(dong);
      }
      return hang.map((d) => d.map((x) => x.replace(/\s+/g, ' ').trim()));
    }

    // Tra ve { cacTen:[{ten, gia:{cot: '24.99'}}], cacCotGia:[{j, ten}], cacMau:[], tieuDeCotTen,
    // tieuDeCotMau } hoac null neu chuoi khong giong 1 bang copy tu Sheets.
    function tachBangTuSheet(chuoi) {
      const s = String(chuoi || '');
      // v11.3: nhan ca vung 1 cot (vd chi copy cot Color, khong co Tab): >= 2 dong ngan, khong phai link
      if (!s.includes('\t')) {
        const cacDong = s.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
        if (cacDong.length < 2 || cacDong.length > 100) return null;
        if (cacDong.some((x) => x.length > 40 || /https?:|[{}[\]<>]/.test(x))) return null;
        if (cacDong.every((x) => chuanGia(x))) return null;
      }
      const hang = tachTsv(s).filter((d) => d.some(Boolean));
      if (hang.length < 2) return null;
      const soCot = Math.max(...hang.map((d) => d.length));

      // Dong tieu de: >= 2 o chu (khong phai so) va co tu khoa size/style/type/color. Dong tieu de
      // lon kieu "Tshirt 2D" (o gop) chi co 1 o nen khong bi nham.
      const iTieuDe = hang.findIndex(
        (d) =>
          d.filter((x) => x && !chuanGia(x)).length >= (soCot === 1 ? 1 : 2) &&
          (soCot === 1 ? /^(size|style|type|kiểu|colou?rs?|màu( sắc)?)\b/i : /size|style|type|kiểu|colou?r|màu/i).test(d.join(' '))
      );
      const tieuDe = iTieuDe >= 0 ? hang[iTieuDe] : [];
      const duLieu = hang.slice(iTieuDe + 1);
      const giaTriCot = (j) => duLieu.map((d) => d[j] || '').filter(Boolean);
      const tenCot = (j) => tieuDe[j] || `Cột ${String.fromCharCode(65 + j)}`;

      const cotSo = [];
      const cotChu = [];
      for (let j = 0; j < soCot; j++) {
        const gt = giaTriCot(j);
        if (!gt.length) continue;
        (gt.filter(chuanGia).length >= gt.length * 0.8 ? cotSo : cotChu).push(j);
      }
      if (!cotChu.length) return null;

      let jTen = cotChu.find((j) => /size|style|type|kiểu/i.test(tieuDe[j] || ''));
      if (jTen === undefined) jTen = cotChu[0];
      let jMau = cotChu.find((j) => j !== jTen && /colou?r|màu/i.test(tieuDe[j] || ''));
      if (jMau === undefined) jMau = cotChu.filter((j) => j !== jTen).pop();

      const cacTen = duLieu
        .filter((d) => d[jTen])
        .map((d) => ({ ten: d[jTen], gia: Object.fromEntries(cotSo.map((j) => [j, chuanGia(d[j])])) }));
      if (!cacTen.length) return null;
      return {
        cacTen,
        cacCotGia: cotSo.map((j) => ({ j, ten: tenCot(j) })),
        cacMau: jMau === undefined ? [] : giaTriCot(jMau),
        tieuDeCotTen: tenCot(jTen),
        // Cot ten la cot mau (tieu de Color) hoac chi co 1 cot chu, khong gia, khong tieu de size -> mac dinh ten "Color"
        cotTenLaMau:
          /colou?r|màu/i.test(tieuDe[jTen] || '') ||
          (!cotSo.length && jMau === undefined && !/size|style|type|kiểu/i.test(tieuDe[jTen] || '')),
        tieuDeCotMau: jMau === undefined ? '' : tenCot(jMau),
      };
    }

    // Tu bang + lua chon trong hop thoai -> danh sach variations dung dinh dang cua Copy variations,
    // kem cac canh bao/loi de hien truoc khi dan.
    function taoDsTuSheet(bang, chon) {
      const boQua = [];
      const loi = [];
      const coGia = chon.jGia !== null;

      const luaChonTen = [];
      for (const r of bang.cacTen) {
        const gia = coGia ? r.gia[chon.jGia] : '';
        if (coGia && !gia) {
          boQua.push(r.ten);
          continue;
        }
        // Dong nao co gia thi luon de Visible (v9.52: bo viec tu tat dong ghi "Sold out")
        luaChonTen.push({ ten: r.ten, gia, hien: true });
      }

      const ds = chon.co1 === false ? [] : [{ ten: chon.tenBien1.trim(), coGia, luaChon: luaChonTen }];
      if (chon.coMau && bang.cacMau.length) {
        ds.push({ ten: chon.tenBien2.trim(), coGia: false, luaChon: bang.cacMau.map((ten) => ({ ten, gia: '', hien: true })) });
      }

      for (const v of ds) {
        if (!v.ten) loi.push('Tên variation đang để trống');
        if (!v.luaChon.length) loi.push(`"${v.ten}" không còn option nào`);
        const daGap = new Set();
        for (const o of v.luaChon) {
          const doDai = [...o.ten].length;
          if (doDai > DO_DAI_TOI_DA_TEN) loi.push(`"${o.ten}" dài ${doDai} ký tự (tối đa ${DO_DAI_TOI_DA_TEN})`);
          if (daGap.has(chuan(o.ten))) loi.push(`"${o.ten}" bị trùng trong "${v.ten}"`);
          daGap.add(chuan(o.ten));
        }
      }
      if (ds.length > 1 && chuan(ds[0].ten) === chuan(ds[1].ten)) loi.push('2 variation đang trùng tên');
      if (!ds.length) loi.push('Chưa chọn variation nào để dán');
      return { ds, boQua, loi };
    }

    function escHtml(s) {
      return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
    }

    // Hop thoai xem truoc + chon cot gia. Tra ve Promise<ds | null> (null = huy).
    function moHopThoaiSheet(bang) {
      return new Promise((xong) => {
        const tc = docTuyChonSheet();
        const cotGiaMacDinh =
          bang.cacCotGia.find((c) => chuan(c.ten) === chuan(tc.tieuDeCotGia)) ||
          bang.cacCotGia.find((c) => /list|etsy/i.test(c.ten)) ||
          bang.cacCotGia[0];

        const nen = document.createElement('div');
        nen.id = 'ea-var-sheet-modal';
        nen.style.cssText =
          'position:fixed;inset:0;z-index:2147483646;background:rgba(0,0,0,.45);display:flex;align-items:center;' +
          'justify-content:center;font:14px sans-serif;color:#111827';
        const radioGia = bang.cacCotGia
          .map(
            (c) =>
              `<label style="display:block;margin:2px 0;cursor:pointer"><input type="radio" name="ea-sheet-gia" value="${c.j}"` +
              `${c === cotGiaMacDinh ? ' checked' : ''}> ${escHtml(c.ten)}</label>`
          )
          .join('');
        const oNhap = 'width:100%;box-sizing:border-box;padding:5px 8px;border:1px solid #D1D5DB;border-radius:6px;margin-top:3px';
        nen.innerHTML = `
          <div style="background:#fff;border-radius:10px;padding:18px 20px;width:min(460px,calc(100vw - 32px));max-height:calc(100vh - 40px);overflow:auto;box-shadow:0 10px 30px rgba(0,0,0,.3)">
            <div style="font-size:16px;font-weight:bold;margin-bottom:10px">📋 Dán variations từ Google Sheets</div>
            <div style="font-size:12px;color:#6B7280;margin-bottom:8px">Tick variation nào thì dán variation đó. Variation đã có sẵn trên listing sẽ không tạo lại.</div>
            <label style="display:block;font-weight:bold;cursor:pointer"><input type="checkbox" id="ea-sheet-co1" checked> Variation 1 — ${bang.cacTen.length} dòng từ cột "${escHtml(bang.tieuDeCotTen)}"</label>
            <div id="ea-sheet-khung1">
            <input id="ea-sheet-ten1" autocomplete="off" style="${oNhap}" value="${escHtml(bang.cotTenLaMau && !bang.cacMau.length ? tc.tenBien2 || 'Color' : tc.tenBien1 || 'Style & Size')}">
            <div style="margin:10px 0 4px;font-weight:bold">Giá lấy từ cột</div>
            ${radioGia}
            <label style="display:block;margin:2px 0;cursor:pointer"><input type="radio" name="ea-sheet-gia" value=""${cotGiaMacDinh ? '' : ' checked'}> Không đặt giá theo variation</label>
            </div>
            ${
              bang.cacMau.length
                ? `<label style="display:block;margin-top:10px;font-weight:bold;cursor:pointer"><input type="checkbox" id="ea-sheet-comau"${tc.coMau === false ? '' : ' checked'}> Variation 2 — ${bang.cacMau.length} lựa chọn từ cột "${escHtml(bang.tieuDeCotMau)}"</label>
                   <input id="ea-sheet-ten2" autocomplete="off" style="${oNhap}" value="${escHtml(tc.tenBien2 || 'Color')}">`
                : ''
            }
            <div id="ea-sheet-xemtruoc" style="margin-top:12px;padding:8px 10px;background:#F3F4F6;border-radius:6px;font-size:13px;line-height:1.5;white-space:pre-line"></div>
            <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px">
              <button id="ea-sheet-huy" style="padding:7px 14px;border:1px solid #D1D5DB;background:#fff;border-radius:6px;cursor:pointer">Huỷ</button>
              <button id="ea-sheet-dan" style="padding:7px 14px;border:none;background:#15803D;color:#fff;font-weight:bold;border-radius:6px;cursor:pointer">Dán vào Etsy</button>
            </div>
          </div>`;
        document.body.appendChild(nen);

        const $ = (id) => nen.querySelector('#' + id);
        const docChon = () => {
          const r = nen.querySelector('input[name="ea-sheet-gia"]:checked');
          return {
            jGia: r && r.value !== '' && $('ea-sheet-co1').checked ? Number(r.value) : null,
            co1: $('ea-sheet-co1').checked,
            tenBien1: $('ea-sheet-ten1').value,
            tenBien2: $('ea-sheet-ten2')?.value || 'Color',
            coMau: !!$('ea-sheet-comau')?.checked,
          };
        };

        let ketQua = null;
        const capNhat = () => {
          const chon = docChon();
          ketQua = taoDsTuSheet(bang, chon);
          const khung1 = $('ea-sheet-khung1');
          khung1.style.opacity = chon.co1 ? '1' : '.45';
          khung1.querySelectorAll('input').forEach((o) => (o.disabled = !chon.co1));
          if ($('ea-sheet-ten2')) $('ea-sheet-ten2').disabled = !chon.coMau;
          const dong = ketQua.ds.map((v) => {
            const cacGia = v.luaChon.map((o) => Number(o.gia)).filter((n) => n > 0);
            return (
              `✅ "${v.ten}": ${v.luaChon.length} option` +
              (cacGia.length ? `, giá ${Math.min(...cacGia).toFixed(2)} → ${Math.max(...cacGia).toFixed(2)}` : ' (không đặt giá)')
            );
          });
          if (ketQua.boQua.length) {
            dong.push(`⏭ Bỏ qua ${ketQua.boQua.length} dòng không có giá ở cột này: ${ketQua.boQua.slice(0, 4).join(', ')}${ketQua.boQua.length > 4 ? '...' : ''}`);
          }
          ketQua.loi.slice(0, 6).forEach((l) => dong.push('❌ ' + l));
          if (ketQua.loi.length > 6) dong.push(`❌ ... và ${ketQua.loi.length - 6} lỗi khác`);
          $('ea-sheet-xemtruoc').textContent = dong.join('\n');
          const nut = $('ea-sheet-dan');
          nut.disabled = ketQua.loi.length > 0;
          nut.style.opacity = nut.disabled ? '0.5' : '1';
          nut.style.cursor = nut.disabled ? 'not-allowed' : 'pointer';
        };
        nen.addEventListener('input', capNhat);
        nen.addEventListener('change', capNhat);
        capNhat();

        const dong = (kq) => {
          nen.remove();
          xong(kq);
        };
        $('ea-sheet-huy').onclick = () => dong(null);
        nen.addEventListener('mousedown', (e) => {
          if (e.target === nen) dong(null);
        });
        $('ea-sheet-dan').onclick = () => {
          if (!ketQua || ketQua.loi.length) return;
          const chon = docChon();
          const cot = bang.cacCotGia.find((c) => c.j === chon.jGia);
          const tcCu = docTuyChonSheet();
          ghiTuyChonSheet({
            tenBien1: chon.co1 && !(bang.cotTenLaMau && !bang.cacMau.length) ? chon.tenBien1.trim() : tcCu.tenBien1 || '',
            tenBien2: bang.cacMau.length ? chon.tenBien2.trim() : tcCu.tenBien2 || '',
            coMau: bang.cacMau.length ? chon.coMau : tcCu.coMau,
            tieuDeCotGia: cot ? cot.ten : tcCu.tieuDeCotGia || '',
          });
          dong(ketQua.ds);
        };
      });
    }

    // Thu CA HAI duong: tuy trinh duyet / ban Violentmonkey ma 1 trong 2 co the im lang khong an
    async function ghiClipboard(chuoi) {
      let daGhi = false;
      if (typeof GM_setClipboard === 'function') {
        try {
          GM_setClipboard(chuoi, 'text');
          daGhi = true;
        } catch (e) {
          canhBao('GM_setClipboard loi:', e);
        }
      }
      try {
        await navigator.clipboard.writeText(chuoi);
        daGhi = true;
      } catch (e) {
        if (!daGhi) canhBao('navigator.clipboard.writeText loi:', e);
      }
      return daGhi;
    }

    async function docClipboard() {
      try {
        return await navigator.clipboard.readText();
      } catch (e) {
        canhBao('Khong doc duoc Clipboard:', e);
        return null;
      }
    }

    // Clipboard co du lieu variations -> dung va luu lai vao GM_setValue; khong thi dung du lieu da luu
    async function layDuLieuDeDan() {
      const chuoi = await docClipboard();
      const tuClipboard = tachChuoiClipboard(chuoi);
      if (tuClipboard) {
        ghiLuu({ luc: Date.now(), variations: tuClipboard });
          log('Dung du lieu tu Clipboard');
        return tuClipboard;
      }
      // Clipboard dang la 1 vung bang copy tu Google Sheets -> hop thoai chon cot gia roi dan
      const tuSheet = tachBangTuSheet(chuoi);
      if (tuSheet) {
        log('Clipboard la bang Google Sheets:', tuSheet);
        const ds = await moHopThoaiSheet(tuSheet);
        if (!ds) {
          hienThongBao('Đã huỷ dán từ Google Sheets', VANG);
          return null;
        }
        ghiLuu({ luc: Date.now(), variations: ds });
        return ds;
      }
      const luu = docLuu();
      if (luu?.variations?.length) {
        log('Clipboard khong co du lieu variations, dung du lieu da luu trong trinh duyet');
        return luu.variations;
      }
      hienThongBao(
        chuoi === null
          ? 'Không đọc được Clipboard (hãy cho phép quyền Clipboard cho etsy.com) và trình duyệt này chưa có dữ liệu.\nHãy bấm "Copy variations" lại ở listing nguồn.'
          : 'Chưa có dữ liệu. Hãy bấm "Copy variations" ở listing nguồn trước',
        DO,
        9000
      );
      return null;
    }

    return { copy: copyVariations, dan: xuLyBamNutDan, chiDienGia };
  })();

  // ================== DANH DAU LISTING: DA XEM / DA LAY DU LIEU / DA DANG O MAY NAO (v9.47) ==================
  // 3 muc, hien bang nhan o GOC TREN-PHAI anh moi the san pham tren luoi (tim kiem, shop, danh muc...)
  // va 1 dong tom tat ngay duoi tieu de trang listing:
  //   👁 da xem         — mo trang /listing/<id> va o lai >= THOI_GIAN_TINH_DA_XEM
  //   📋 da lay du lieu — bam Alt+G / Alt+C tren listing do
  //   ✅ da dang o dau  — tren MAY DICH (vd may ao), bam "Publish" sau khi dan du lieu cua listing do;
  //                       ghi kem NHAN MAY nguoi dung tu dat (vd "VM1 – Shop A")
  // Kho cua script (GM_setValue) la RIENG tung trinh duyet/may — may ao khong ghi thang duoc vao
  // trinh duyet nguon. Nen moi su kien duoc gui len 1 GOOGLE SHEET chung (Apps Script web app do
  // nguoi dung tu tao, ma nam trong MA_APPS_SCRIPT_DANH_DAU) va moi may dinh ky doc ve. Chua cai
  // Sheet thi van danh dau duoc trong pham vi trinh duyet hien tai.
  const KHOA_DANH_DAU = 'etsy_auto_danh_dau_v1'; // { id: { x: ts, l: ts, d: { nhanMay: ts } } }
  const KHOA_DANH_DAU_CHO_GUI = 'etsy_auto_danh_dau_cho_gui_v1'; // [su kien chua gui len Sheet]
  const KHOA_DANH_DAU_CAI_DAT = 'etsy_auto_danh_dau_cai_dat_v1'; // { nhanMay, urlSheet, biMat }
  const KHOA_DANH_DAU_CON_TRO = 'etsy_auto_danh_dau_con_tro_v1'; // { dong, luc } — da doc toi dong nao cua Sheet
  const KHOA_DANH_DAU_DANG_DONG_BO = 'etsy_auto_danh_dau_khoa_v1'; // moc thoi gian, tranh 2 tab dong bo cung luc
  const KHOA_NGUON_DANG_SOAN = 'etsy_auto_nguon_dang_soan_v1'; // kho CHUNG cu (chi dung khi sessionStorage khong dung duoc)
  const SO_LISTING_DANH_DAU_TOI_DA = 30000;
  const THOI_GIAN_TINH_DA_XEM = 3000;
  const CHU_KY_DONG_BO_DANH_DAU = 10000; // v9.59: 60s -> 10s (chi khi tab dang hien)
  // v9.64: chi doc nhanh 10s trong 2 phut sau lan thao tac cuoi (chuot, phim, cuon); ngoi yen thi 60s/lan
  const CHU_KY_DONG_BO_KHI_RANH = 60000;
  const THOI_GIAN_CON_TINH_DANG_THAO_TAC = 120000;
  const HAN_KHOA_DONG_BO = 8000; // khoa chong 2 tab dong bo cung luc (v9.59: 20s -> 8s)
  const ID_TRANG_DANH_DAU = Math.random().toString(36).slice(2, 10);
  const HAN_NGUON_DANG_SOAN = 12 * 3600 * 1000; // dan xong qua 12h moi Publish thi khong tinh nua
  const thoiDiemMoTrang = Date.now(); // de dong tom tat chi bao lan xem TRUOC lan mo nay

  function docJsonLuu(khoa, macDinh) {
    try {
      const gt = JSON.parse(docGiaTriLuu(khoa) || 'null');
      return gt == null ? macDinh : gt;
    } catch (e) {
      return macDinh;
    }
  }

  // Doc kho co bo nho dem: chi giai ma JSON lai khi chuoi luu thay doi (luoi doi lien tuc khi cuon trang)
  let khoDemDanhDau = { chuoi: null, kho: {} };
  function docKhoDanhDau() {
    const chuoi = docGiaTriLuu(KHOA_DANH_DAU) || '';
    if (chuoi !== khoDemDanhDau.chuoi) {
      let kho = {};
      try {
        kho = chuoi ? JSON.parse(chuoi) || {} : {};
      } catch (e) {
        kho = {};
      }
      khoDemDanhDau = { chuoi, kho };
    }
    return khoDemDanhDau.kho;
  }

  function docCaiDatDanhDau() {
    const c = docJsonLuu(KHOA_DANH_DAU_CAI_DAT, {});
    return { nhanMay: String(c.nhanMay || ''), urlSheet: String(c.urlSheet || ''), biMat: String(c.biMat || '') };
  }

  function coSheetDanhDau(c = docCaiDatDanhDau()) {
    return /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(c.urlSheet) && !!c.biMat;
  }

  // Gop 1 su kien vao kho (lay thoi diem MOI NHAT cho tung muc — ap lai bao nhieu lan cung khong sai)
  function apSuKienDanhDau(kho, sk) {
    const id = String(sk.id || '');
    const t = Number(sk.t) || 0;
    if (!/^\d+$/.test(id) || !t) return;
    const m = kho[id] || (kho[id] = {});
    if (sk.loai === 'xem') m.x = Math.max(m.x || 0, t);
    else if (sk.loai === 'lay') m.l = Math.max(m.l || 0, t);
    else if (sk.loai === 'dang') {
      const nhan = String(sk.nhan || '').trim() || '(chưa đặt nhãn máy)';
      m.d = m.d || {};
      m.d[nhan] = Math.max(m.d[nhan] || 0, t);
    }
  }

  function moiNhatCua(m) {
    return Math.max(m.x || 0, m.l || 0, ...Object.values(m.d || {}), 0);
  }

  function ghiKhoDanhDau(kho) {
    const ids = Object.keys(kho);
    if (ids.length > SO_LISTING_DANH_DAU_TOI_DA) {
      ids
        .sort((a, b) => moiNhatCua(kho[a]) - moiNhatCua(kho[b]))
        .slice(0, ids.length - SO_LISTING_DANH_DAU_TOI_DA)
        .forEach((id) => delete kho[id]);
    }
    luuGiaTri(KHOA_DANH_DAU, JSON.stringify(kho));
  }

  // v9.62: ghi xem/lay/dang ma may nay CHUA DAT NHAN thi hien pop-up canh bao (khong chan thao tac, bam X hoac
  // "Dat nhan ngay" de tat). Cac lan ghi lien tiep chi cap nhat noi dung pop-up dang co, khong chong nhieu cai.
  const ID_POPUP_CHUA_DAT_NHAN = 'ea-popup-chua-dat-nhan';
  function canhBaoChuaDatNhan(loai) {
    const ten = { xem: '👁 xem', lay: '📋 lấy dữ liệu', dang: '✅ đăng' }[loai] || loai;
    let hop = document.getElementById(ID_POPUP_CHUA_DAT_NHAN);
    if (!hop) {
      hop = document.createElement('div');
      hop.id = ID_POPUP_CHUA_DAT_NHAN;
      hop.style.cssText =
        'position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:1000001;width:min(440px,92vw);' +
        'background:#FEF3C7;border:2px solid #F59E0B;border-radius:10px;padding:12px 14px;font:13px/1.5 sans-serif;' +
        'color:#78350F;box-shadow:0 8px 28px rgba(0,0,0,.35);';
      hop.innerHTML =
        '<div style="font-weight:bold;font-size:14px;margin-bottom:4px;">⚠️ Máy này CHƯA ĐẶT NHÃN</div>' +
        '<div data-noi-dung></div>' +
        '<div style="display:flex;gap:8px;margin-top:10px;justify-content:flex-end;">' +
        '<button data-dong style="padding:6px 12px;border:1px solid #D97706;border-radius:6px;background:#fff;cursor:pointer;">Đóng</button>' +
        '<button data-dat style="padding:6px 12px;border:0;border-radius:6px;background:#D97706;color:#fff;font-weight:bold;cursor:pointer;">🏷️ Đặt nhãn ngay</button></div>';
      hop.querySelector('[data-dong]').onclick = () => hop.remove();
      hop.querySelector('[data-dat]').onclick = () => {
        hop.remove();
        moCaiDatDanhDau();
      };
      document.body.appendChild(hop);
    }
    hop.querySelector('[data-noi-dung]').textContent =
      `Vừa ghi nhận ${ten} nhưng chưa có tên máy/tài khoản, nên nhãn ✅ trên các máy khác sẽ không biết là máy nào. ` +
      'Đặt nhãn trong 🏷️ Đánh dấu listing (mỗi máy ảo 1 tên riêng).';
  }

  // Ghi 1 su kien: vao kho ngay (hien nhan tuc thi) + xep hang gui len Sheet (neu da cai)
  function ghiDanhDau(loai, id, nhanRieng, tenSanPham) {
    if (!/^\d+$/.test(String(id || ''))) return;
    const caiDat = docCaiDatDanhDau();
    if (!caiDat.nhanMay && !nhanRieng) canhBaoChuaDatNhan(loai);
    const sk = { id: String(id), loai, nhan: nhanRieng || caiDat.nhanMay || '', t: Date.now() };
    // v9.69: kem TEN SAN PHAM (tieu de luc dan) de Sheet co cot "Ten san pham"; chi gui len Sheet nen chi can voi 'dang'
    const ten = String(tenSanPham || '').replace(/\s+/g, ' ').trim().slice(0, 300);
    if (loai === 'dang' && ten) sk.ten = ten;
    const kho = docKhoDanhDau();
    apSuKienDanhDau(kho, sk);
    ghiKhoDanhDau(kho);
    console.log(`[Etsy Auto] Đánh dấu listing ${sk.id}: ${loai}${loai === 'dang' ? ` (${sk.nhan || 'chưa đặt nhãn máy'})` : ''}`);
    // v9.64-9.65: 👁 "da xem" va 📋 "da lay" chi giu o MAY NAY — Sheet chi nhan ✅ "da dang" (thu duy nhat
    // can chia se giua cac may)
    if (loai === 'dang' && coSheetDanhDau(caiDat)) {
      const hangCho = docJsonLuu(KHOA_DANH_DAU_CHO_GUI, []);
      hangCho.push(sk);
      luuGiaTri(KHOA_DANH_DAU_CHO_GUI, JSON.stringify(hangCho.slice(-5000)));
      // Gui NGAY (Etsy chuyen trang ngay sau khi bam Publish nen hen gio se bi dut)
      dongBoDanhDau({ batBuoc: true }).catch((loi) => console.warn('[Etsy Auto] Đồng bộ đánh dấu lỗi:', loi.message));
    }
    veLaiDanhDau();
  }

  // "vua xong" / "5 phut truoc" / "3 gio truoc" / "2 ngay truoc" / ngay thang
  function moTaThoiDiem(ms) {
    const giay = Math.max(0, (Date.now() - ms) / 1000);
    if (giay < 60) return 'vừa xong';
    if (giay < 3600) return `${Math.floor(giay / 60)} phút trước`;
    if (giay < 86400) return `${Math.floor(giay / 3600)} giờ trước`;
    if (giay < 30 * 86400) return `${Math.floor(giay / 86400)} ngày trước`;
    const d = new Date(ms);
    return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
  }

  function cacMayDaDang(m) {
    return Object.entries(m.d || {}).sort((a, b) => b[1] - a[1]); // moi nhat truoc
  }

  function moTaDayDuDanhDau(m) {
    const dong = [];
    for (const [nhan, t] of cacMayDaDang(m)) dong.push(`✅ Đã đăng ở ${nhan} — ${moTaThoiDiem(t)}`);
    if (m.l) dong.push(`📋 Đã lấy dữ liệu — ${moTaThoiDiem(m.l)}`);
    if (m.x) dong.push(`👁 Đã xem — ${moTaThoiDiem(m.x)}`);
    return dong.join('\n');
  }

  // Nhan o goc tren-PHAI anh cua 1 the san pham: goc tren-trai danh cho tag cua Etsy ("Popular now",
  // "Bestseller"...). z-index thap hon nut tim cua Etsy (cung goc phai, hien khi re chuot) de khong che no.
  // v9.56: moi TAI KHOAN da dang 1 dong rieng (khong gop "A, B +1" nua) de nhin ra ngay da dang o
  // nhung tai khoan nao; toi da SO_DONG_TAI_KHOAN_TOI_DA dong, du thi gop thanh "+N".
  const SO_DONG_TAI_KHOAN_TOI_DA = 10;
  const KIEU_DONG_NHAN =
    'padding:2px 6px;border-radius:4px 0 0 4px;font:bold 11px/1.4 sans-serif;color:#fff;white-space:nowrap;overflow:hidden;' +
    'text-overflow:ellipsis;max-width:100%;box-sizing:border-box;box-shadow:0 1px 3px rgba(0,0,0,.35);';

  // Cac dong cua nhan: [{ chu, nen }] — v9.57: CHI ten cac tai khoan da dang (khong con nhan "da xem" / "da lay"
  // tren luoi; 2 muc do van xem duoc o tooltip va dong tom tat duoi tieu de trang listing). Chua dang o dau
  // thi khong co dong nao -> khong ve nhan.
  function cacDongNhanDanhDau(m) {
    const may = cacMayDaDang(m).map(([n]) => n);
    const dong = may.slice(0, SO_DONG_TAI_KHOAN_TOI_DA).map((ten) => ({ chu: `✅ ${ten}`, nen: '#15803D' }));
    if (may.length > SO_DONG_TAI_KHOAN_TOI_DA) {
      dong.push({ chu: `+${may.length - SO_DONG_TAI_KHOAN_TOI_DA} tài khoản nữa`, nen: '#15803D' });
    }
    return dong;
  }

  // Nhan nam SAT MEP PHAI anh, goc tren (v9.57: khong con ne nut tim — nut tim cua Etsy hien len tren khi re
  // chuot). Chi tranh tag ben trai ("Popular now", "Bestseller"...): do vi tri that cua tag, ten vua chu thi
  // giu o goc tren-phai, khong vua thi HA XUONG duoi tag de duoc dung het chieu rong (khong bi cat).
  function datViTriNhanDanhDau(nhan, vung, the) {
    nhan.style.right = '0';
    nhan.style.top = '6px';
    nhan.style.maxWidth = '100%';
    const rv = vung.getBoundingClientRect();
    if (!rv.width) return;
    const tim = [...the.querySelectorAll('button, [role="button"]')].find((b) =>
      /favou?rite|yêu thích/i.test(`${b.getAttribute('aria-label') || ''} ${b.getAttribute('data-ui') || ''} ${b.textContent}`)
    );
    let tagPhai = 0;
    let tagDuoi = 0;
    for (const el of vung.querySelectorAll('div, span, a')) {
      if (nhan.contains(el) || el === nhan || el.contains(nhan) || (tim && (el === tim || tim.contains(el) || el.contains(tim)))) continue;
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.width < 0.7 * rv.width && r.height < 60 && r.left - rv.left < 30 && r.top - rv.top < 30 && r.right > tagPhai) {
        tagPhai = r.right;
        tagDuoi = Math.max(tagDuoi, r.bottom - rv.top);
      }
    }
    const conLai = Math.floor(rv.width - (tagPhai ? tagPhai - rv.left + 4 : 0));
    nhan.style.width = 'max-content';
    nhan.style.maxWidth = 'none';
    const rongTuNhien = nhan.offsetWidth;
    nhan.style.width = '';
    if (rongTuNhien <= conLai) {
      nhan.style.maxWidth = `${Math.max(90, conLai)}px`;
    } else {
      nhan.style.top = `${Math.round(tagDuoi + 4)}px`;
      nhan.style.maxWidth = `${Math.floor(rv.width)}px`;
    }
  }

  function veNhanDanhDau(the, m) {
    const anh = the.querySelector('img');
    const vung = (anh && anh.parentElement) || the;
    let nhan = the.querySelector('.ea-danh-dau');
    const dong = m ? cacDongNhanDanhDau(m) : [];
    if (!dong.length) {
      if (nhan) nhan.remove();
      return;
    }
    if (!nhan) {
      if (getComputedStyle(vung).position === 'static') vung.style.position = 'relative';
      nhan = document.createElement('div');
      nhan.className = 'ea-danh-dau';
      nhan.style.cssText =
        'position:absolute;top:6px;right:0;z-index:1;max-width:100%;display:flex;flex-direction:column;' +
        'align-items:flex-end;gap:2px;pointer-events:auto;';
      vung.appendChild(nhan);
    }
    const chuKy = JSON.stringify(dong);
    if (nhan.dataset.chuKy !== chuKy) {
      nhan.dataset.chuKy = chuKy;
      nhan.textContent = '';
      for (const d of dong) {
        const o = document.createElement('div');
        o.style.cssText = `${KIEU_DONG_NHAN}background:${d.nen};`;
        o.textContent = d.chu;
        nhan.appendChild(o);
      }
    }
    nhan.title = moTaDayDuDanhDau(m);
    // Do vi tri chi khi noi dung hoac be rong the doi (ve lai dinh ky nen tranh do layout moi lan)
    const rongVung = Math.round(vung.getBoundingClientRect().width);
    const khoaViTri = `${chuKy}|${rongVung}`;
    if (rongVung && nhan.dataset.viTri !== khoaViTri) {
      datViTriNhanDanhDau(nhan, vung, the);
      nhan.dataset.viTri = khoaViTri;
    }
  }

  function ganNhanDanhDauVaoLuoi(kho = docKhoDanhDau()) {
    for (const [id, cacThe] of timMoiTheListing()) {
      for (const the of cacThe) veNhanDanhDau(the, kho[id]);
    }
  }

  // Dong tom tat duoi tieu de trang listing: trang thai TRUOC lan mo nay (lan xem nay chi ghi sau 3s)
  function veDongTomTatListing(kho = docKhoDanhDau()) {
    const id = layListingId();
    if (!id || !/\/listing\//.test(location.pathname)) return;
    const h1 = document.querySelector('h1');
    if (!h1) return;
    let o = document.getElementById('ea-danh-dau-trang');
    const m = kho[id];
    const coGi = m && (m.l || Object.keys(m.d || {}).length || (m.x && m.x < thoiDiemMoTrang));
    if (!coGi) {
      if (o) o.remove();
      return;
    }
    if (!o) {
      o = document.createElement('div');
      o.id = 'ea-danh-dau-trang';
      o.style.cssText =
        'margin:6px 0;padding:6px 10px;border-radius:6px;font:13px/1.5 sans-serif;white-space:pre-line;border:1px solid;';
      h1.insertAdjacentElement('afterend', o);
    }
    const daDang = Object.keys(m.d || {}).length > 0;
    o.style.background = daDang ? '#DCFCE7' : m.l ? '#DBEAFE' : '#F3F4F6';
    o.style.borderColor = daDang ? '#86EFAC' : m.l ? '#93C5FD' : '#D1D5DB';
    o.style.color = '#111827';
    // Khong dem lan xem HIEN TAI vao dong "da xem" (chi bao lan xem truoc do)
    const mHienThi = { ...m, x: m.x && m.x < thoiDiemMoTrang ? m.x : 0 };
    o.textContent = moTaDayDuDanhDau(mHienThi);
  }

  function veLaiDanhDau() {
    const kho = docKhoDanhDau();
    ganNhanDanhDauVaoLuoi(kho);
    veDongTomTatListing(kho);
    capNhatNutDanhDau();
  }

  // ---- Dong bo voi Google Sheet ----

  // Goi web app Google Sheet bang GM_xmlhttpRequest KHONG kem cookie. Da kiem chung thuc te (v9.47-9.49):
  //   - web app phai de "Người có quyền truy cập: Bất kỳ ai" — de "co tai khoan Google" thi goi khong
  //     dang nhap nhan 401;
  //   - goi KEM cookie khi trinh duyet dang nhap nhieu tai khoan Google -> Google chuyen sang
  //     /macros/u/1/... (nham tai khoan) -> 404;
  //   - fetch tu chinh trang Etsy bi chan CORS.
  // Nen chi giu 1 cach, va khi loi thi bao thang cach sua theo dung dau hieu da gap.
  // v9.61: khi Google tra ve trang HTML (403/429...) thi lay doan chu dau trang do (bo the, script, style)
  // dua vao thong bao loi — chinh doan chu do cho biet ly do that (vuot han muc, khong co quyen...).
  function chiTietTrangLoi(text) {
    const chu = String(text || '')
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 200);
    if (chu) console.warn('[Etsy Auto] Google trả về trang lỗi:', chu);
    return chu ? ` — Google nói: "${chu}"` : '';
  }

  function goiSheetDanhDau(phuongThuc, url, duLieu) {
    return new Promise((resolve, reject) => {
      if (typeof GM_xmlhttpRequest !== 'function') {
        reject(new Error('Thiếu quyền GM_xmlhttpRequest'));
        return;
      }
      GM_xmlhttpRequest({
        method: phuongThuc,
        url,
        anonymous: true,
        // text/plain: Apps Script doc qua e.postData.contents, khong can CORS preflight
        headers: duLieu ? { 'Content-Type': 'text/plain;charset=utf-8' } : undefined,
        data: duLieu ? JSON.stringify(duLieu) : undefined,
        timeout: 30000,
        onload: (res) => {
          const text = res.responseText || '';
          let kq = null;
          try {
            kq = JSON.parse(text);
          } catch (e) {
            /* khong phai JSON -> xu ly ben duoi */
          }
          if (kq && typeof kq.ok === 'boolean') {
            if (kq.ok) resolve(kq);
            else reject(new Error(kq.loi || 'Sheet báo lỗi'));
            return;
          }
          const cuoi = res.finalUrl || '';
          reject(
            new Error(
              res.status === 401 || /accounts\.google\.com|ServiceLogin/i.test(cuoi + text.slice(0, 2000))
                ? `Web app đòi đăng nhập (mã ${res.status}) — Triển khai → Quản lý các bản triển khai → ✏️ → Người có quyền truy cập: "Bất kỳ ai" → Phiên bản mới`
                : /\/macros\/u\/\d+\//.test(cuoi)
                  ? `Google chuyển nhầm tài khoản (mã ${res.status}) — đặt quyền truy cập web app thành "Bất kỳ ai"`
                  : /Access Denied|You need access|cần có quyền truy cập|Bạn cần quyền/i.test(text.slice(0, 5000))
                    ? `Google chặn truy cập web app (mã ${res.status}) — Triển khai → Quản lý các bản triển khai → ✏️ → Thực thi: "Tôi", Người có quyền truy cập: "Bất kỳ ai" → Phiên bản mới → Triển khai`
                  : res.status === 404
                    ? 'Không tìm thấy web app (mã 404) — kiểm tra URL copy từ ô "URL ứng dụng web" (đuôi /exec) và bản triển khai còn hoạt động'
                    : `Sheet trả về dữ liệu lạ (mã ${res.status})${chiTietTrangLoi(text)}`
            )
          );
        },
        onerror: () => reject(new Error('Không kết nối được tới Google Sheet')),
        ontimeout: () => reject(new Error('Google Sheet không phản hồi sau 30s')),
      });
    });
  }

  let henDongBo = null;
  function henDongBoDanhDau(ms) {
    if (henDongBo !== null) HEN_GIO.clearTimeout(henDongBo);
    henDongBo = HEN_GIO.setTimeout(() => {
      henDongBo = null;
      dongBoDanhDau().catch((loi) => console.warn('[Etsy Auto] Đồng bộ đánh dấu lỗi:', loi.message));
    }, ms);
  }

  let loiDongBoCuoi = '';

  // v9.61: dong bo loi (Google 403/429, mat mang...) thi TAM NGHI tang dan (xem ghiKetQuaDongBo) toi da 3 phut thay vi
  // dap lai Google moi 10s (de lam het han muc hon). Luu trong kho chung nen MOI tab / MOI trinh duyet cung nghi.
  // Nguoi dung bam "Dong bo ngay" hoac vua bam Publish (batBuoc) van thu ngay.
  const KHOA_DANH_DAU_TAM_NGHI = 'etsy_auto_danh_dau_tam_nghi_v1';
  const TAM_NGHI_TOI_DA = 180000;
  let dangRoiTrangDanhDau = false;
  function dangTamNghiDongBo() {
    return Date.now() < Number(docJsonLuu(KHOA_DANH_DAU_TAM_NGHI, {}).den || 0);
  }
  function ghiKetQuaDongBo(thanhCong) {
    if (thanhCong) {
      if (docJsonLuu(KHOA_DANH_DAU_TAM_NGHI, null)) luuGiaTri(KHOA_DANH_DAU_TAM_NGHI, JSON.stringify({ n: 0, den: 0 }));
      return;
    }
    if (dangRoiTrangDanhDau) return; // request bi huy vi chuyen trang — khong phai Google loi, khong bat trang sau phai nghi
    const n = (Number(docJsonLuu(KHOA_DANH_DAU_TAM_NGHI, {}).n) || 0) + 1;
    // v9.63: loi LAN DAU chua nghi (co the chi la chap chon mang), tu lan 2 moi nghi 20s -> 40s -> ... -> 3 phut
    const nghi = n < 2 ? 0 : Math.min(CHU_KY_DONG_BO_DANH_DAU * Math.pow(2, n - 1), TAM_NGHI_TOI_DA);
    luuGiaTri(KHOA_DANH_DAU_TAM_NGHI, JSON.stringify({ n, den: Date.now() + nghi }));
  }

  // Khoa dong bo: "<id trang>|<thoi diem>". Tab khac thay khoa cua trang KHAC con moi (< HAN_KHOA_DONG_BO) thi bo
  // qua lan dong bo nay. v9.59: khoa co chu so huu va duoc GIAI PHONG khi roi trang (pagehide) — truoc day
  // chuyen trang giua luc dang dong bo de lai khoa 20s chan lan dong bo o trang ke tiep.
  function khoaDongBoDangGiu() {
    return String(docGiaTriLuu(KHOA_DANH_DAU_DANG_DONG_BO) || '').startsWith(`${ID_TRANG_DANH_DAU}|`);
  }

  let dangDongBoTrangNay = false;
  let canDongBoLai = false;

  // Gui cac su kien dang cho len Sheet, roi doc ve cac dong moi (cua MOI may) tu con tro da luu
  async function dongBoDanhDau({ batBuoc = false } = {}) {
    const c = docCaiDatDanhDau();
    if (!coSheetDanhDau(c)) return { boQua: true };
    if (dangDongBoTrangNay) {
      canDongBoLai = true; // co viec moi luc dang dong bo -> chay lai ngay sau khi xong, khong doi chu ky sau
      return { boQua: true };
    }
    const [chuKhoa, lucKhoa] = String(docGiaTriLuu(KHOA_DANH_DAU_DANG_DONG_BO) || '').split('|');
    if (!batBuoc && dangTamNghiDongBo()) return { boQua: true };
    if (!batBuoc && chuKhoa && chuKhoa !== ID_TRANG_DANH_DAU && Date.now() - Number(lucKhoa) < HAN_KHOA_DONG_BO) {
      return { boQua: true };
    }
    dangDongBoTrangNay = true;
    luuGiaTri(KHOA_DANH_DAU_DANG_DONG_BO, `${ID_TRANG_DANH_DAU}|${Date.now()}`);
    try {
      // Su kien "xem"/"lay" con sot trong hang cho tu ban cu (truoc v9.65) -> bo, khong gui
      const hangChoGoc = docJsonLuu(KHOA_DANH_DAU_CHO_GUI, []);
      const choGui = hangChoGoc.filter((s) => s.loai === 'dang');
      if (choGui.length !== hangChoGoc.length) luuGiaTri(KHOA_DANH_DAU_CHO_GUI, JSON.stringify(choGui));
      if (choGui.length) {
        await goiSheetDanhDau('POST', c.urlSheet, { biMat: c.biMat, suKien: choGui });
        const daGui = new Set(choGui.map((s) => `${s.t}|${s.loai}|${s.id}|${s.nhan}`));
        const conLai = docJsonLuu(KHOA_DANH_DAU_CHO_GUI, []).filter(
          (s) => s.loai === 'dang' && !daGui.has(`${s.t}|${s.loai}|${s.id}|${s.nhan}`)
        );
        luuGiaTri(KHOA_DANH_DAU_CHO_GUI, JSON.stringify(conLai));
      }
      const conTro = docJsonLuu(KHOA_DANH_DAU_CON_TRO, { dong: 1 });
      const kq = await goiSheetDanhDau(
        'GET',
        `${c.urlSheet}?biMat=${encodeURIComponent(c.biMat)}&tuDong=${Number(conTro.dong) || 1}`
      );
      const ds = Array.isArray(kq.suKien) ? kq.suKien : [];
      if (ds.length) {
        const kho = docKhoDanhDau();
        ds.forEach((sk) => apSuKienDanhDau(kho, sk));
        ghiKhoDanhDau(kho);
      }
      luuGiaTri(KHOA_DANH_DAU_CON_TRO, JSON.stringify({ dong: Number(kq.dongCuoi) || conTro.dong, luc: Date.now() }));
      loiDongBoCuoi = '';
      ghiKetQuaDongBo(true);
      if (ds.length) veLaiDanhDau();
      return { daGui: choGui.length, daNhan: ds.length };
    } catch (loi) {
      loiDongBoCuoi = loi.message;
      ghiKetQuaDongBo(false);
      throw loi;
    } finally {
      dangDongBoTrangNay = false;
      if (khoaDongBoDangGiu()) luuGiaTri(KHOA_DANH_DAU_DANG_DONG_BO, '0');
      capNhatNutDanhDau();
      if (canDongBoLai) {
        canDongBoLai = false;
        henDongBoDanhDau(0);
      }
    }
  }

  // ---- Ghi nhan 3 muc ----

  // May dich: nho listing nguon dang duoc dan o TAB NAY, de luc bam Publish biet danh dau listing nao.
  // v9.55: luu theo TUNG TAB (sessionStorage — rieng moi tab, song qua F5 va chuyen trang noi bo cua
  // Etsy). Truoc day chi co 1 cho chung cho CA TRINH DUYET (GM_setValue): mo 2 tab soan, Alt+V
  // listing A o tab 1 roi Alt+V listing B o tab 2 thi ghi chu bi ghi de thanh B -> bam Publish o tab 1
  // danh dau NHAM listing B (xoa ghi chu), con A va B deu khong duoc danh dau dung. Khong dung duoc
  // sessionStorage (bi chan) thi quay lai cho chung cu (GM) de chuc nang van chay.
  const KHOA_NGUON_DANG_SOAN_TAB = 'etsy_auto_nguon_dang_soan_tab_v1';

  function docNguonDangSoan() {
    try {
      // sessionStorage dung duoc thi CHI tin no (tab chua dan gi => null), khong doc kho chung cu cua ban truoc
      const chuoi = sessionStorage.getItem(KHOA_NGUON_DANG_SOAN_TAB);
      return chuoi === null ? null : JSON.parse(chuoi);
    } catch (e) {
      /* sessionStorage khong dung duoc -> thu kho chung */
    }
    return docJsonLuu(KHOA_NGUON_DANG_SOAN, null);
  }

  function luuNguonDangSoan(giaTri) {
    try {
      if (giaTri) sessionStorage.setItem(KHOA_NGUON_DANG_SOAN_TAB, JSON.stringify(giaTri));
      else sessionStorage.removeItem(KHOA_NGUON_DANG_SOAN_TAB);
      return;
    } catch (e) {
      /* roi xuong kho chung */
    }
    luuGiaTri(KHOA_NGUON_DANG_SOAN, JSON.stringify(giaTri));
  }

  function ghiNguonDangSoan(id, tieuDe) {
    if (!/^\d+$/.test(String(id || ''))) return;
    luuNguonDangSoan({ id: String(id), tieuDe: tieuDe || '', t: Date.now() });
  }

  const DUONG_TRANG_SOAN_LISTING = '/your/shops/me/listing-editor';

  // Bat ca click THAT cua nguoi dung lan click script tu bam (nut "Publish" cuoi cung / nut "Publish"
  // cua listing moi). Pha capture de bat duoc truoc khi Etsy dong hop thoai.
  // v9.55: gan tren MOI trang etsy.com (khong chi khi tai thang trang soan) va kiem tra duong dan LUC CLICK:
  // Etsy chuyen trang noi bo khong tai lai nen script khong chay lai — neu chi gan luc tai trang
  // thi vao trang soan bang "Copy listing" tu trang danh sach se KHONG co ai nghe click.
  function batGhiNhanPublish() {
    document.addEventListener(
      'click',
      (e) => {
        if (!location.pathname.includes(DUONG_TRANG_SOAN_LISTING)) return;
        const nut = e.target && e.target.closest && e.target.closest('button, a[role="button"]');
        if (!nut || nut.closest('#etsy-auto-panel')) return;
        if (nut.textContent.trim().toLowerCase() !== 'publish') return;
        const nguon = docNguonDangSoan();
        if (!nguon || !nguon.id || Date.now() - nguon.t > HAN_NGUON_DANG_SOAN) return;
        ghiDanhDau('dang', nguon.id, undefined, nguon.tieuDe);
        luuNguonDangSoan(null); // 1 lan dan = 1 lan dang, khong danh dau trung
      },
      true
    );
  }

  function khoiDongDanhDau() {
    // 👁 Da xem: o lai trang listing >= 3s
    const id = layListingId();
    if (id && /\/listing\//.test(location.pathname)) {
      HEN_GIO.setTimeout(() => {
        if (layListingId() === id) ghiDanhDau('xem', id);
      }, THOI_GIAN_TINH_DA_XEM);
    }
    batGhiNhanPublish();

    veLaiDanhDau();
    // Luoi nap them the khi cuon / sang trang -> gan nhan tiep (gom thay doi, 100ms 1 lan)
    let hen = null;
    new MutationObserver((cacThayDoi) => {
      for (const td of cacThayDoi) {
        for (const nut of td.addedNodes) {
          if (nut.nodeType !== 1) continue;
          if (nut.matches('h1') || nut.hasAttribute('data-listing-id') || nut.querySelector('[data-listing-id], h1')) {
            if (hen !== null) HEN_GIO.clearTimeout(hen);
            hen = HEN_GIO.setTimeout(() => {
              hen = null;
              veLaiDanhDau();
            }, 100);
            return;
          }
        }
      }
    }).observe(document.body, { childList: true, subtree: true });

    // Ve lai nhan dinh ky (2,5s, chi khi tab dang hien): Etsy/HeyEtsy co the ve lai noi dung the (khi re chuot,
    // tai anh...) lam mat nhan ma khong co the moi nao co data-listing-id de MutationObserver o tren bat duoc.
    // Rat nhe: chi them nhan con thieu, nhan con nguyen thi khong lam gi.
    (function lapVeLai() {
      HEN_GIO.setTimeout(() => {
        if (document.visibilityState === 'visible') veLaiDanhDau();
        lapVeLai();
      }, 2500);
    })();

    // Dong bo: ngay khi mo trang, khi tab hien lai / lay lai tieu diem, roi moi 10s khi dang thao tac
    // (60s khi ngoi yen qua 2 phut) va chi khi tab dang hien
    if (coSheetDanhDau()) {
      henDongBoDanhDau(0); // v9.59: khong cho 2s nua
      const dongBoKhiQuayLai = () => {
        if (document.visibilityState === 'visible') henDongBoDanhDau(0);
      };
      document.addEventListener('visibilitychange', dongBoKhiQuayLai);
      window.addEventListener('focus', dongBoKhiQuayLai);
      window.addEventListener('pagehide', () => {
        dangRoiTrangDanhDau = true;
        if (khoaDongBoDangGiu()) luuGiaTri(KHOA_DANH_DAU_DANG_DONG_BO, '0');
      });
      let lanThaoTacCuoi = Date.now();
      const ghiThaoTac = () => {
        lanThaoTacCuoi = Date.now();
      };
      for (const loaiSk of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'scroll']) {
        window.addEventListener(loaiSk, ghiThaoTac, { capture: true, passive: true });
      }
      (async () => {
        let lanDocCuoi = Date.now();
        for (;;) {
          await cho(CHU_KY_DONG_BO_DANH_DAU);
          if (document.visibilityState !== 'visible') continue;
          const dangThaoTac = Date.now() - lanThaoTacCuoi < THOI_GIAN_CON_TINH_DANG_THAO_TAC;
          if (!dangThaoTac && Date.now() - lanDocCuoi < CHU_KY_DONG_BO_KHI_RANH - 500) continue;
          lanDocCuoi = Date.now();
          henDongBoDanhDau(0);
        }
      })();
    }
  }

  // ---- Cai dat (nut 🏷️ tren panel) ----

  const MA_APPS_SCRIPT_DANH_DAU = `// Etsy Auto — kho danh dau listing dung chung cho nhieu may (Google Apps Script)
// Doi BI_MAT thanh dung "Mã bí mật" da nhap trong script tren MOI may.
const BI_MAT = '__BI_MAT__';

const LINK_LISTING = 'https://www.etsy.com/listing/';

function laySheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('DanhDau');
  if (!sh) {
    sh = ss.insertSheet('DanhDau');
    sh.appendRow(['Thời điểm (ms)', 'Link sản phẩm', 'Loại (xem/lay/dang)', 'Máy / tài khoản', 'Thời gian', 'Tên sản phẩm']);
  } else if (!sh.getRange(1, 6).getValue()) {
    sh.getRange(1, 6).setValue('Tên sản phẩm'); // sheet cu (5 cot) -> them tieu de cot F
  }
  return sh;
}

// Ten bat dau bang = + - @ se bi Google Sheets hieu la cong thuc -> them dau ' phia truoc de luon la chu
function tenAnToan_(v) {
  const t = String(v || '').slice(0, 300);
  return /^[=+\\-@]/.test(t) ? "'" + t : t;
}

// Cot B: dong moi ghi link "https://www.etsy.com/listing/<id>", dong cu co the chi la so id -> doc ca 2
function layId_(v) {
  const m = String(v).match(/listing\\/(\\d+)/) || String(v).match(/^(\\d+)$/);
  return m ? m[1] : '';
}

function traVe_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  const d = JSON.parse((e.postData && e.postData.contents) || '{}');
  if (d.biMat !== BI_MAT) return traVe_({ ok: false, loi: 'Sai mã bí mật' });
  const ds = (d.suKien || []).filter(function (s) {
    return /^\\d+$/.test(String(s.id)) && ['xem', 'lay', 'dang'].indexOf(s.loai) >= 0 && Number(s.t) > 0;
  });
  const khoa = LockService.getScriptLock();
  khoa.waitLock(20000);
  try {
    const sh = laySheet_();
    if (ds.length) {
      sh.getRange(sh.getLastRow() + 1, 1, ds.length, 6).setValues(ds.map(function (s) {
        return [Number(s.t), LINK_LISTING + String(s.id), s.loai, String(s.nhan || ''), new Date(Number(s.t)), tenAnToan_(s.ten)];
      }));
    }
  } finally {
    khoa.releaseLock();
  }
  return traVe_({ ok: true, them: ds.length });
}

function doGet(e) {
  const p = e.parameter || {};
  if (p.biMat !== BI_MAT) return traVe_({ ok: false, loi: 'Sai mã bí mật' });
  const sh = laySheet_();
  const dongCuoi = sh.getLastRow();
  const tuDong = Math.max(1, Number(p.tuDong || 1)); // dong 1 la tieu de
  if (dongCuoi <= tuDong) return traVe_({ ok: true, suKien: [], dongCuoi: dongCuoi });
  const vals = sh.getRange(tuDong + 1, 1, dongCuoi - tuDong, 4).getValues();
  return traVe_({
    ok: true,
    dongCuoi: dongCuoi,
    suKien: vals.map(function (r) { return { t: Number(r[0]), id: layId_(r[1]), loai: r[2], nhan: r[3] }; }),
  });
}
`;

  function capNhatNutDanhDau() {
    const o = document.getElementById('ea-danhdau-nhan');
    if (!o) return;
    const c = docCaiDatDanhDau();
    const choGui = docJsonLuu(KHOA_DANH_DAU_CHO_GUI, []).length;
    o.textContent =
      (c.nhanMay || 'chưa đặt nhãn') +
      (coSheetDanhDau(c) ? (loiDongBoCuoi ? ' · ⚠️ lỗi đồng bộ' : choGui ? ` · ⏳ ${choGui} chờ gửi` : ' · ☁️') : ' · chỉ máy này');
  }

  function taoMaBiMat() {
    const so = new Uint8Array(12);
    crypto.getRandomValues(so);
    return [...so].map((x) => x.toString(16).padStart(2, '0')).join('');
  }

  function moCaiDatDanhDau() {
    const c = docCaiDatDanhDau();
    const lop = document.createElement('div');
    lop.style.cssText =
      'position:fixed;inset:0;z-index:1000002;background:rgba(17,24,39,.6);display:flex;align-items:center;justify-content:center;font-family:sans-serif;';
    const oNhap = 'width:100%;box-sizing:border-box;padding:6px 8px;border:1px solid #D1D5DB;border-radius:6px;margin-top:3px;font-size:13px;';
    const nutPhu = 'padding:6px 10px;border:1px solid #D1D5DB;border-radius:6px;background:#fff;cursor:pointer;font-size:12px;';
    lop.innerHTML = `
      <div style="background:#fff;border-radius:12px;padding:16px 18px;width:min(560px,94vw);max-height:90vh;overflow:auto;box-shadow:0 12px 40px rgba(0,0,0,.35);font-size:13px;color:#111827;">
        <div style="font-weight:bold;font-size:15px;margin-bottom:6px;">🏷️ Đánh dấu listing</div>
        <div style="color:#6B7280;margin-bottom:10px;line-height:1.5;">Nhãn ở góc ảnh: 👁 đã xem · 📋 đã lấy dữ liệu (Alt+G/Alt+C) · ✅ đã đăng ở máy nào (bấm Publish sau khi dán dữ liệu). 👁 và 📋 chỉ lưu ở máy này; để các máy (kể cả máy ảo) thấy chung ✅ đã đăng, cài 1 Google Sheet bên dưới và nhập cùng URL + mã bí mật trên mọi máy.</div>
        <label style="display:block;font-weight:bold;">Nhãn máy này
          <input id="ea-dd-nhan" style="${oNhap}" placeholder="VD: VM1 – Shop A" value="">
        </label>
        <div style="color:#6B7280;font-size:12px;margin:3px 0 10px;">Ghi vào nhãn ✅ khi bấm Publish trên máy này. Mỗi máy ảo đặt 1 tên riêng.</div>
        <label style="display:block;font-weight:bold;">URL web app Google Sheet
          <input id="ea-dd-url" style="${oNhap}" placeholder="https://script.google.com/macros/s/.../exec" value="">
        </label>
        <label style="display:block;font-weight:bold;margin-top:8px;">Mã bí mật (giống nhau trên mọi máy)
          <div style="display:flex;gap:6px;"><input id="ea-dd-bimat" style="${oNhap}" value=""><button id="ea-dd-taoma" style="${nutPhu}margin-top:3px;white-space:nowrap;">Tạo mã</button></div>
        </label>
        <details style="margin-top:10px;">
          <summary style="cursor:pointer;font-weight:bold;">Cách cài Google Sheet (làm 1 lần)</summary>
          <ol style="margin:6px 0 0 18px;padding:0;line-height:1.6;color:#374151;">
            <li>Tạo 1 Google Sheet mới → menu <b>Extensions → Apps Script</b>.</li>
            <li>Bấm <b>Tạo mã</b> ở trên (hoặc tự gõ), rồi bấm <b>📋 Copy mã Apps Script</b> — mã đã điền sẵn mã bí mật. Xoá hết mã mẫu trong Apps Script, dán vào, bấm Save.</li>
            <li>Bấm <b>Deploy → New deployment</b> → loại <b>Web app</b>: Execute as <b>Me</b>, Who has access <b>Anyone</b> → Deploy, cấp quyền.</li>
            <li>Copy <b>Web app URL</b> (đuôi <code>/exec</code>) dán vào ô URL ở trên → <b>Kiểm tra kết nối</b> → <b>Lưu</b>.</li>
            <li>Trên mỗi máy ảo: cài cùng bản script, mở hộp này, nhập <b>nhãn riêng</b> + <b>cùng URL và mã bí mật</b>.</li>
          </ol>
          <div style="color:#6B7280;margin-top:6px;">Sheet chỉ lưu: thời điểm, mã listing, loại, nhãn máy. Đừng xoá/sắp xếp lại dòng trong tab "DanhDau" (script đọc tiếp theo số dòng).</div>
        </details>
        <div id="ea-dd-trangthai" style="margin-top:10px;padding:8px 10px;background:#F3F4F6;border-radius:6px;white-space:pre-line;line-height:1.5;"></div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;justify-content:space-between;margin-top:12px;">
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            <button id="ea-dd-copyma" style="${nutPhu}">📋 Copy mã Apps Script</button>
            <button id="ea-dd-kiemtra" style="${nutPhu}">🔌 Kiểm tra kết nối</button>
            <button id="ea-dd-dongbo" style="${nutPhu}">🔄 Đồng bộ ngay</button>
          </div>
          <div style="display:flex;gap:6px;">
            <button id="ea-dd-dong" style="${nutPhu}">Đóng</button>
            <button id="ea-dd-luu" style="padding:6px 14px;border:none;border-radius:6px;background:#F56400;color:#fff;font-weight:bold;cursor:pointer;">Lưu</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(lop);
    const $ = (id) => lop.querySelector('#' + id);
    $('ea-dd-nhan').value = c.nhanMay;
    $('ea-dd-url').value = c.urlSheet;
    $('ea-dd-bimat').value = c.biMat;

    const oTrangThai = $('ea-dd-trangthai');
    const veTrangThai = (them) => {
      const kho = docKhoDanhDau();
      const ds = Object.values(kho);
      const conTro = docJsonLuu(KHOA_DANH_DAU_CON_TRO, null);
      oTrangThai.textContent =
        `Đang nhớ ${ds.length} listing: ${ds.filter((m) => m.x).length} đã xem · ${ds.filter((m) => m.l).length} đã lấy · ` +
        `${ds.filter((m) => Object.keys(m.d || {}).length).length} đã đăng\n` +
        `Chờ gửi lên Sheet: ${docJsonLuu(KHOA_DANH_DAU_CHO_GUI, []).length}` +
        (conTro && conTro.luc ? ` · Đồng bộ lần cuối: ${moTaThoiDiem(conTro.luc)}` : '') +
        (loiDongBoCuoi ? `\n⚠️ Lỗi đồng bộ gần nhất: ${loiDongBoCuoi}` : '') +
        (them ? `\n${them}` : '');
    };
    veTrangThai();

    const docO = () => ({
      nhanMay: $('ea-dd-nhan').value.trim(),
      urlSheet: $('ea-dd-url').value.trim(),
      biMat: $('ea-dd-bimat').value.trim(),
    });
    const luu = () => {
      const moi = docO();
      const cu = docCaiDatDanhDau();
      // Doi sang Sheet KHAC thi doc lai tu dau Sheet do
      if (moi.urlSheet !== cu.urlSheet) luuGiaTri(KHOA_DANH_DAU_CON_TRO, JSON.stringify({ dong: 1 }));
      luuGiaTri(KHOA_DANH_DAU_CAI_DAT, JSON.stringify(moi));
      capNhatNutDanhDau();
    };

    $('ea-dd-taoma').onclick = () => ($('ea-dd-bimat').value = taoMaBiMat());
    $('ea-dd-copyma').onclick = async () => {
      const biMat = $('ea-dd-bimat').value.trim();
      if (!biMat) {
        veTrangThai('⚠️ Nhập hoặc bấm "Tạo mã" cho mã bí mật trước, để mã Apps Script điền sẵn mã này.');
        return;
      }
      const ok = await ghiClipboard(MA_APPS_SCRIPT_DANH_DAU.replace('__BI_MAT__', biMat.replace(/'/g, '')));
      veTrangThai(ok ? '✅ Đã copy mã Apps Script — dán vào Extensions → Apps Script của Google Sheet.' : '❌ Không copy được.');
    };
    $('ea-dd-kiemtra').onclick = async () => {
      const o = docO();
      if (!coSheetDanhDau(o)) {
        veTrangThai('⚠️ URL phải có dạng https://script.google.com/macros/s/.../exec và phải có mã bí mật.');
        return;
      }
      veTrangThai('⏳ Đang kiểm tra...');
      try {
        const kq = await goiSheetDanhDau('GET', `${o.urlSheet}?biMat=${encodeURIComponent(o.biMat)}&tuDong=999999999`);
        veTrangThai(`✅ Kết nối được — Sheet đang có ${Math.max(0, (Number(kq.dongCuoi) || 1) - 1)} dòng đánh dấu. Bấm Lưu để dùng.`);
      } catch (loi) {
        veTrangThai(`❌ ${loi.message}`);
      }
    };
    $('ea-dd-dongbo').onclick = async () => {
      luu();
      veTrangThai('⏳ Đang đồng bộ...');
      try {
        const kq = await dongBoDanhDau({ batBuoc: true });
        veTrangThai(kq.boQua ? '⚠️ Chưa cài Sheet (URL/mã bí mật).' : `✅ Đã gửi ${kq.daGui}, nhận ${kq.daNhan} sự kiện mới.`);
      } catch (loi) {
        veTrangThai(`❌ ${loi.message}`);
      }
    };
    const dong = () => lop.remove();
    $('ea-dd-dong').onclick = dong;
    lop.addEventListener('click', (e) => {
      if (e.target === lop) dong();
    });
    $('ea-dd-luu').onclick = () => {
      const truoc = coSheetDanhDau();
      luu();
      dong();
      hienThongBao('✅ Đã lưu cài đặt đánh dấu listing', '#16A34A');
      // Vua cai Sheet lan dau: dong bo ngay (khong can tai lai trang)
      if (!truoc && coSheetDanhDau()) henDongBoDanhDau(500);
    };
  }

  // ================== GIAO DIEN NOI: KEO THA + THU NHO/MO RONG ==================

  function docTrangThaiPanel() {
    try {
      return JSON.parse(localStorage.getItem(PANEL_STATE_KEY)) || {};
    } catch (e) {
      return {};
    }
  }

  function luuTrangThaiPanel(state) {
    try {
      const hienTai = docTrangThaiPanel();
      localStorage.setItem(PANEL_STATE_KEY, JSON.stringify({ ...hienTai, ...state }));
    } catch (e) {
      /* noop */
    }
  }

  // Cho phep keo panel bang cach giu chuot vao "tayCam". Neu ha-tha chuot ma KHONG
  // di chuyen (hoac di chuyen rat it), coi la 1 cai click va goi onClick (dung de
  // bam mo/dong panel ma khong bi coi nham la keo).
  // "luuViTri" (tuy chon) cho phep moi khung tu chon noi luu toa do cua rieng no;
  // khong truyen thi mac dinh luu vao trang thai cua panel chinh.
  function ganKeoTha(tayCam, panelEl, onClick, luuViTri) {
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
      panelEl.style.bottom = 'auto';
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
      const viTri = { left: panelEl.style.left, top: panelEl.style.top };
      if (typeof luuViTri === 'function') luuViTri(viTri);
      else luuTrangThaiPanel(viTri);
      if (!daDiChuyen && typeof onClick === 'function') onClick();
    });
  }

  // ================== THE THONG KE LISTING (tu hien khi mo listing) ==================

  const KHOA_TU_HIEN_THONG_KE = 'etsy_tu_hien_thong_ke';
  const KHOA_VI_TRI_THONG_KE = 'etsy_vi_tri_the_thong_ke';

  // Etsy KHONG cong bo luot ban cua tung listing. Chi so cung duy nhat lien quan la SO REVIEW:
  // moi review ung voi mot don hang that, nen no la CAN DUOI cua luot ban.
  // Thuc te chi khoang 10-30% nguoi mua de lai danh gia, nen suy nguoc ra duoc mot KHOANG:
  //     luot ban ~ soReview / 0.30  ...  soReview / 0.10
  // Luon hien duoi dang khoang, khong bao gio quy ve 1 con so co dinh — vi day la uoc luong,
  // dua ra so don le se tao cam giac chinh xac gia tao.
  const TY_LE_REVIEW_CAO = 0.3; // nhieu nguoi chiu review -> luot ban thuc thap
  const TY_LE_REVIEW_THAP = 0.1; // it nguoi chiu review -> luot ban thuc cao

  function dinhDangNgay(giay) {
    if (!giay) return '—';
    const d = new Date(giay * 1000);
    const hai = (n) => String(n).padStart(2, '0');
    return `${hai(d.getDate())}/${hai(d.getMonth() + 1)}/${d.getFullYear()}`;
  }

  function moTaKhoangCach(giay) {
    if (!giay) return '';
    const soNgay = Math.max(0, Math.floor((Date.now() / 1000 - giay) / 86400));
    if (soNgay === 0) return 'hôm nay';
    if (soNgay < 30) return `${soNgay} ngày trước`;
    if (soNgay < 365) return `${Math.floor(soNgay / 30)} tháng trước`;
    return `${Math.floor(soNgay / 365)} năm trước`;
  }

  function soNgayTuKhi(giay) {
    if (!giay) return 0;
    return Math.max(1, (Date.now() / 1000 - giay) / 86400);
  }

  function dinhDangSo(n) {
    return typeof n === 'number' ? n.toLocaleString('vi-VN') : '—';
  }

  // Tinh cac chi so suy ra tu du lieu API
  function tinhThongKe(duLieu, soReview) {
    const taoLuc = duLieu.original_creation_timestamp || duLieu.creation_timestamp || duLieu.created_timestamp;
    const suaLuc = duLieu.last_modified_timestamp || duLieu.updated_timestamp;
    const tuoiNgay = soNgayTuKhi(taoLuc);

    const xem = typeof duLieu.views === 'number' ? duLieu.views : null;
    const thich = typeof duLieu.num_favorers === 'number' ? duLieu.num_favorers : null;

    const donGia = duLieu.price ? duLieu.price.amount / duLieu.price.divisor : null;
    const tienTe = duLieu.price ? duLieu.price.currency_code : '';

    let banToiThieu = null;
    let banToiDa = null;
    if (typeof soReview === 'number' && soReview > 0) {
      banToiThieu = Math.ceil(soReview / TY_LE_REVIEW_CAO);
      banToiDa = Math.ceil(soReview / TY_LE_REVIEW_THAP);
    }

    return {
      xem,
      thich,
      soReview,
      taoLuc,
      suaLuc,
      tuoiNgay,
      donGia,
      tienTe,
      conLai: typeof duLieu.quantity === 'number' ? duLieu.quantity : null,
      xemMoiNgay: xem === null ? null : xem / tuoiNgay,
      tyLeThich: xem && thich !== null ? (thich / xem) * 100 : null,
      banToiThieu,
      banToiDa,
      doanhThuToiThieu: banToiThieu !== null && donGia !== null ? banToiThieu * donGia : null,
      doanhThuToiDa: banToiDa !== null && donGia !== null ? banToiDa * donGia : null,
    };
  }

  function xoaTheThongKe() {
    const cu = document.getElementById('etsy-auto-stats');
    if (cu) cu.remove();
  }

  const RONG_THE_THONG_KE = 260;

  // Vi tri mac dinh cua the thong ke: NGAY DUOI panel "Listing Tools" (du dang thu nho hay mo
  // rong), de khi xo ra no dinh lien vao card chinh thay vi hien o goc khac man hinh. Chi dung
  // khi nguoi dung CHUA TUNG tu keo the nay di dau (xem noi goi ham nay) — da keo roi thi tu
  // trong vi tri da luu.
  function viTriMacDinhTheThongKe() {
    const panel = document.getElementById('etsy-auto-panel');
    if (!panel) return { top: '120px', left: '16px' };
    const rect = panel.getBoundingClientRect();
    const traiToiDa = window.innerWidth - RONG_THE_THONG_KE - 8;
    const trai = Math.min(Math.max(8, rect.left), Math.max(8, traiToiDa));
    return { top: `${Math.round(rect.bottom + 8)}px`, left: `${Math.round(trai)}px` };
  }

  function veTheThongKe(tk) {
    xoaTheThongKe();

    const khung = document.createElement('div');
    khung.id = 'etsy-auto-stats';
    khung.style.cssText = `
      position:fixed; z-index:999998; top:120px; left:16px; width:${RONG_THE_THONG_KE}px;
      background:#fff; border-radius:10px; overflow:hidden; font-family:sans-serif;
      box-shadow:0 6px 20px rgba(0,0,0,.25); user-select:none;
    `;

    const viTri = docTrangThaiPanel()[KHOA_VI_TRI_THONG_KE];
    const viTriDat = viTri && viTri.left && viTri.top ? viTri : viTriMacDinhTheThongKe();
    khung.style.left = viTriDat.left;
    khung.style.top = viTriDat.top;

    // Mot dong so lieu: nhan ben trai, gia tri chinh ben phai, gia tri phu mo hon o duoi
    const dong = (bieuTuong, nhan, giaTri, phu) => `
      <div style="display:flex;justify-content:space-between;align-items:baseline;padding:6px 10px;border-bottom:1px solid #F3F4F6;">
        <span style="font-size:12px;color:#6B7280;">${bieuTuong} ${nhan}</span>
        <span style="text-align:right;">
          <span style="font-size:13px;font-weight:bold;color:#111827;">${giaTri}</span>
          ${phu ? `<span style="display:block;font-size:11px;color:#9CA3AF;">${phu}</span>` : ''}
        </span>
      </div>`;

    const uocTinhBan =
      tk.banToiThieu !== null
        ? `${dinhDangSo(tk.banToiThieu)} – ${dinhDangSo(tk.banToiDa)}`
        : 'chưa đủ dữ liệu';
    const uocTinhDoanhThu =
      tk.doanhThuToiThieu !== null
        ? `${dinhDangSo(Math.round(tk.doanhThuToiThieu))} – ${dinhDangSo(Math.round(tk.doanhThuToiDa))} ${tk.tienTe}`
        : '';

    khung.innerHTML = `
      <div id="ea-stats-header" style="display:flex;align-items:center;justify-content:space-between;
        background:linear-gradient(135deg,#7C3AED,#A78BFA);color:#fff;padding:8px 10px;
        cursor:grab;font-weight:bold;font-size:13px;">
        <span>📊 Thống kê listing</span>
        <button id="ea-stats-close" title="Đóng" style="background:rgba(255,255,255,.25);border:none;
          color:#fff;width:22px;height:22px;border-radius:6px;cursor:pointer;font-weight:bold;
          line-height:1;font-size:14px;">×</button>
      </div>
      ${dong('👁️', 'Lượt xem', dinhDangSo(tk.xem), tk.xemMoiNgay === null ? '' : `${tk.xemMoiNgay.toFixed(1)}/ngày`)}
      ${dong('❤️', 'Yêu thích', dinhDangSo(tk.thich), tk.tyLeThich === null ? '' : `${tk.tyLeThich.toFixed(1)}% lượt xem`)}
      ${dong('📝', 'Review', dinhDangSo(tk.soReview), 'đơn hàng có thật')}
      ${dong('🛒', 'Ước tính bán', uocTinhBan, uocTinhDoanhThu)}
      ${dong('📅', 'Tạo lúc', dinhDangNgay(tk.taoLuc), moTaKhoangCach(tk.taoLuc))}
      ${dong('🔄', 'Sửa lúc', dinhDangNgay(tk.suaLuc), moTaKhoangCach(tk.suaLuc))}
      ${dong('📦', 'Còn lại', dinhDangSo(tk.conLai), tk.donGia === null ? '' : `${tk.donGia.toFixed(2)} ${tk.tienTe}`)}
      <div style="padding:8px 10px;font-size:10px;color:#9CA3AF;line-height:1.4;">
        Ước tính bán suy từ số review (thường chỉ 10–30% người mua đánh giá) nên là một khoảng,
        không phải số chính xác. Etsy không công bố lượt bán của từng listing.
      </div>
    `;

    document.body.appendChild(khung);

    document.getElementById('ea-stats-close').onclick = xoaTheThongKe;
    ganKeoTha(document.getElementById('ea-stats-header'), khung, null, (vt) =>
      luuTrangThaiPanel({ [KHOA_VI_TRI_THONG_KE]: vt })
    );
  }

  function dangBatTuHien() {
    return docTrangThaiPanel()[KHOA_TU_HIEN_THONG_KE] !== false; // mac dinh: bat
  }

  // Goi API roi ve the. Dung chung cho ca luc tu chay va luc bam nut.
  async function hienThongKeListing({ imLangKhiLoi = false } = {}) {
    const listingId = layListingId();
    if (!listingId) {
      if (!imLangKhiLoi) hienThongBao('⚠️ Trang này không phải trang listing', '#F59E0B');
      return;
    }
    if (!coKhoaXacThuc()) {
      if (!imLangKhiLoi) hienThongBao('⚠️ Chưa có khoá API — bấm 🔑 để nhập trước', '#F59E0B');
      return;
    }

    try {
      const { duLieu } = await goiApi(`https://openapi.etsy.com/v3/application/listings/${listingId}`);

      // So review goi rieng; hong thi van ve the, chi thieu phan uoc tinh ban
      let soReview = null;
      try {
        const kq = await goiApi(
          `https://openapi.etsy.com/v3/application/listings/${listingId}/reviews?limit=1`
        );
        if (kq.duLieu && typeof kq.duLieu.count === 'number') soReview = kq.duLieu.count;
      } catch (loi) {
        console.warn('[Etsy Auto] Không lấy được số review:', loi.message);
      }

      veTheThongKe(tinhThongKe(duLieu, soReview));
    } catch (loi) {
      console.warn('[Etsy Auto] Không hiện được thống kê:', loi.message);
      if (!imLangKhiLoi) hienThongBao('❌ Không lấy được thống kê — ' + loi.message, '#DC2626');
    }
  }

  // ================== THE THONG KE MINI TREN LUOI SAN PHAM ==================

  // Gan the thong ke nho vao TUNG the san pham tren moi trang co luoi listing
  // (tim kiem, shop, danh muc, goi y cuoi trang listing...).
  //
  // Chi phi request duoc giu rat thap nho 3 co che:
  //   1. Endpoint GOP: /listings/batch?listing_ids=... nhan toi da 100 id trong 1 request,
  //      nen ca trang tim kiem 48 san pham chi ton DUNG 1 request thay vi 48.
  //   2. Bo nho dem 24 gio theo listing_id: cuon di cuon lai, quay ve trang truoc, mo lai
  //      listing da xem — deu khong goi lai API.
  //   3. Uoc tinh ban (can goi endpoint review, KHONG gop duoc, moi listing 1 request)
  //      chi chay khi nguoi dung RE CHUOT vao dung the do. Thuong chi quan tam vai san pham
  //      trong 48 cai, nen tra dung phan minh xem.
  const KHOA_CACHE_LISTING = 'etsy_cache_listing';
  const HAN_CACHE_MS = 24 * 60 * 60 * 1000;
  const SO_ID_MOI_LO = 100; // gioi han cua endpoint batch
  const CHO_TRUOC_KHI_UOC_TINH = 400; // ms giu chuot, tranh goi API khi luot chuot ngang qua

  let boNhoDem = null;

  function napCache() {
    if (boNhoDem) return boNhoDem;
    try {
      boNhoDem = JSON.parse(docGiaTriLuu(KHOA_CACHE_LISTING) || '{}');
    } catch (e) {
      boNhoDem = {};
    }
    const nay = Date.now();
    for (const id of Object.keys(boNhoDem)) {
      if (!boNhoDem[id] || nay - boNhoDem[id].t > HAN_CACHE_MS) delete boNhoDem[id];
    }
    return boNhoDem;
  }

  function ghiCache() {
    luuGiaTri(KHOA_CACHE_LISTING, JSON.stringify(boNhoDem || {}));
  }

  // Tim cac the san pham tren trang. Moi listing_id chi lay phan tu NGOAI CUNG
  // (duyet theo thu tu tai lieu nen cha luon den truoc con).
  function timCacTheListing() {
    const theo = new Map();
    for (const el of document.querySelectorAll('[data-listing-id]')) {
      const id = el.getAttribute('data-listing-id');
      if (!id || !/^\d+$/.test(id) || theo.has(id)) continue;

      // Loai cac phan tu khong phai the san pham (nut yeu thich, form them vao gio...)
      if (['BUTTON', 'INPUT', 'FORM', 'IMG', 'SELECT'].includes(el.tagName)) continue;
      const laThe =
        el.tagName === 'LI' ||
        /listing-card/.test(String(el.className || '')) ||
        el.querySelector('a[href*="/listing/"]');
      if (!laThe) continue;

      theo.set(id, el);
    }
    return theo;
  }

  // v9.58: TAT CA cac the cua moi listing_id (khong chi the dau tien). Etsy hay hien cung 1 listing o nhieu
  // cho tren 1 trang (hang "Featured/Popular items" roi lai "All items" cua shop, ket qua tim kiem co ca
  // quang cao lan ket qua thuong...) — timCacTheListing() chi tra ve the dau nen cac the trung phia sau
  // khong co nhan. Van chi lay phan tu NGOAI CUNG trong moi the (bo cac phan tu long ben trong cung id,
  // vd nut tim, khoi anh) bang cach bo phan tu nam trong 1 the cung id da nhan.
  function timMoiTheListing() {
    const theoId = new Map();
    for (const el of document.querySelectorAll('[data-listing-id]')) {
      const id = el.getAttribute('data-listing-id');
      if (!id || !/^\d+$/.test(id)) continue;
      if (['BUTTON', 'INPUT', 'FORM', 'IMG', 'SELECT'].includes(el.tagName)) continue;
      const laThe =
        el.tagName === 'LI' ||
        /listing-card/.test(String(el.className || '')) ||
        el.querySelector('a[href*="/listing/"]');
      if (!laThe) continue;
      const ds = theoId.get(id) || [];
      if (ds.some((daNhan) => daNhan.contains(el))) continue;
      ds.push(el);
      theoId.set(id, ds);
    }
    return theoId;
  }

  // Rut gon du lieu API xuong dung nhung truong can luu, cho cache nho gon
  function rutGonChoCache(duLieu) {
    return {
      v: duLieu.views,
      f: duLieu.num_favorers,
      c: duLieu.original_creation_timestamp || duLieu.creation_timestamp || duLieu.created_timestamp,
      u: duLieu.last_modified_timestamp || duLieu.updated_timestamp,
      q: duLieu.quantity,
      p: duLieu.price ? duLieu.price.amount / duLieu.price.divisor : null,
      m: duLieu.price ? duLieu.price.currency_code : '',
    };
  }

  function veTheMini(elThe, id, muc) {
    if (elThe.querySelector(':scope > .ea-mini-stats')) return;

    const tuoiNgay = soNgayTuKhi(muc.c);
    const xemMoiNgay = typeof muc.v === 'number' ? (muc.v / tuoiNgay).toFixed(1) : '—';
    const tyLeThich =
      typeof muc.v === 'number' && muc.v > 0 && typeof muc.f === 'number'
        ? ((muc.f / muc.v) * 100).toFixed(1) + '%'
        : '—';

    const mini = document.createElement('div');
    mini.className = 'ea-mini-stats';
    mini.dataset.listingId = id;
    mini.style.cssText = `
      margin-top:6px; padding:6px 8px; border-radius:8px; background:#F5F3FF;
      border:1px solid #DDD6FE; font-family:sans-serif; font-size:11px; color:#4C1D95;
      line-height:1.5; cursor:default;
    `;
    mini.innerHTML = `
      <div style="display:flex;justify-content:space-between;">
        <span>👁️ <b>${dinhDangSo(muc.v)}</b></span><span style="color:#7C3AED;">${xemMoiNgay}/ngày</span>
      </div>
      <div style="display:flex;justify-content:space-between;">
        <span>❤️ <b>${dinhDangSo(muc.f)}</b></span><span style="color:#7C3AED;">${tyLeThich}</span>
      </div>
      <div style="display:flex;justify-content:space-between;color:#6D28D9;">
        <span>📅 ${moTaKhoangCach(muc.c)}</span><span>🔄 ${moTaKhoangCach(muc.u)}</span>
      </div>
      <div class="ea-uoc-tinh" style="margin-top:3px;padding-top:3px;border-top:1px dashed #C4B5FD;color:#7C3AED;">
        🛒 rê chuột để ước tính bán
      </div>
    `;
    elThe.appendChild(mini);

    // Chi goi API review khi giu chuot du lau — luot ngang qua thi khong ton request
    let hen = null;
    mini.addEventListener('mouseenter', () => {
      hen = HEN_GIO.setTimeout(() => hienUocTinhBan(mini, id, muc), CHO_TRUOC_KHI_UOC_TINH);
    });
    mini.addEventListener('mouseleave', () => {
      if (hen !== null) HEN_GIO.clearTimeout(hen);
    });
  }

  async function hienUocTinhBan(mini, id, muc) {
    const o = mini.querySelector('.ea-uoc-tinh');
    if (!o || o.dataset.xong === '1' || o.dataset.dangChay === '1') return;

    const veKetQua = (soReview) => {
      o.dataset.xong = '1';
      if (typeof soReview !== 'number') {
        o.textContent = '🛒 không lấy được số review';
        return;
      }
      if (soReview === 0) {
        o.textContent = '🛒 chưa có review — chưa ước tính được';
        return;
      }
      const min = Math.ceil(soReview / TY_LE_REVIEW_CAO);
      const max = Math.ceil(soReview / TY_LE_REVIEW_THAP);
      const doanhThu =
        muc.p != null ? ` · ${dinhDangSo(Math.round(min * muc.p))}–${dinhDangSo(Math.round(max * muc.p))} ${muc.m}` : '';
      o.innerHTML = `🛒 <b>${dinhDangSo(min)} – ${dinhDangSo(max)}</b> (${soReview} review)${doanhThu}`;
    };

    // Da hoi roi thi dung lai cache, khong goi lai
    const dem = napCache();
    if (dem[id] && typeof dem[id].r === 'number') {
      veKetQua(dem[id].r);
      return;
    }

    o.dataset.dangChay = '1';
    o.textContent = '🛒 đang tính...';
    try {
      const kq = await goiApi(`https://openapi.etsy.com/v3/application/listings/${id}/reviews?limit=1`);
      const soReview = kq.duLieu && typeof kq.duLieu.count === 'number' ? kq.duLieu.count : null;
      if (typeof soReview === 'number') {
        dem[id] = { ...(dem[id] || { t: Date.now() }), r: soReview };
        ghiCache();
      }
      veKetQua(soReview);
    } catch (loi) {
      console.warn('[Etsy Auto] Không lấy được review cho listing', id, ':', loi.message);
      o.textContent = '🛒 lỗi khi lấy review';
    } finally {
      o.dataset.dangChay = '0';
    }
  }

  let dangQuetLuoi = false;

  async function ganThongKeVaoLuoi() {
    if (dangQuetLuoi || !coKhoaXacThuc() || !dangBatTuHien()) return;

    const cacThe = timCacTheListing();
    if (cacThe.size === 0) return;

    const dem = napCache();

    // Ve ngay nhung the da co trong cache, phan con lai moi goi API
    const canGoi = [];
    for (const [id, el] of cacThe) {
      if (el.querySelector(':scope > .ea-mini-stats')) continue;
      if (dem[id]) veTheMini(el, id, dem[id]);
      else canGoi.push(id);
    }
    if (canGoi.length === 0) return;

    dangQuetLuoi = true;
    try {
      for (let i = 0; i < canGoi.length; i += SO_ID_MOI_LO) {
        const lo = canGoi.slice(i, i + SO_ID_MOI_LO);
        try {
          const kq = await goiApi(
            `https://openapi.etsy.com/v3/application/listings/batch?listing_ids=${lo.join(',')}`
          );
          const ketQua = kq.duLieu && Array.isArray(kq.duLieu.results) ? kq.duLieu.results : [];
          console.log(`[Etsy Auto] Lấy thống kê ${ketQua.length}/${lo.length} listing trong 1 request`);

          for (const duLieu of ketQua) {
            const id = String(duLieu.listing_id);
            dem[id] = { t: Date.now(), ...rutGonChoCache(duLieu), ...(dem[id] || {}) };
            dem[id].t = Date.now();
            const el = cacThe.get(id);
            if (el) veTheMini(el, id, dem[id]);
          }
          ghiCache();
        } catch (loi) {
          console.warn('[Etsy Auto] Gọi lô thống kê thất bại:', loi.message);
          break; // hong lo dau thi cac lo sau cung hong, dung lai cho do ton quota
        }
      }
    } finally {
      dangQuetLuoi = false;
    }
  }

  // Trang Etsy nap them the khi cuon / doi trang bang AJAX, nen phai theo doi DOM.
  // Gom cac thay doi lai roi quet 1 lan de khong goi API lien tuc.
  function theoDoiLuoiSanPham() {
    let hen = null;
    const quetLai = () => {
      if (hen !== null) HEN_GIO.clearTimeout(hen);
      hen = HEN_GIO.setTimeout(() => ganThongKeVaoLuoi(), 600);
    };

    new MutationObserver((cacThayDoi) => {
      for (const td of cacThayDoi) {
        for (const nut of td.addedNodes) {
          if (nut.nodeType !== 1) continue;
          if (nut.hasAttribute('data-listing-id') || nut.querySelector('[data-listing-id]')) {
            quetLai();
            return;
          }
        }
      }
    }).observe(document.body, { childList: true, subtree: true });
  }

  function xoaTatCaTheMini() {
    document.querySelectorAll('.ea-mini-stats').forEach((el) => el.remove());
  }

  function taoGiaoDien() {
    const trangThai = docTrangThaiPanel();

    // Khung ngoai cung: 1 khoi duy nhat, dinh vi co dinh, keo tha duoc tu do
    const khung = document.createElement('div');
    khung.id = 'etsy-auto-panel';
    khung.style.cssText = `
      position:fixed; z-index:999999; font-family:sans-serif; user-select:none;
      top:120px; right:16px;
    `;
    if (trangThai.left && trangThai.top) {
      khung.style.left = trangThai.left;
      khung.style.top = trangThai.top;
      khung.style.right = 'auto';
    }
    document.body.appendChild(khung);

    // ---- Giao dien THU NHO: 1 bieu tuong tron, chu "Listing" ----
    const bieuTuongThuNho = document.createElement('div');
    bieuTuongThuNho.id = 'ea-mini';
    bieuTuongThuNho.title = 'Etsy Listing Tools — giữ và kéo để di chuyển, bấm để mở rộng';
    bieuTuongThuNho.style.cssText = `
      display:flex; align-items:center; justify-content:center; gap:6px;
      width:64px; height:64px; border-radius:50%;
      background:#C2410C; position:relative;
      color:#fff; box-shadow:0 6px 16px rgba(194,65,12,.35);
      cursor:grab; flex-direction:column; text-align:center; transition:background .25s;
    `;
    bieuTuongThuNho.innerHTML = `
      <div style="font-size:20px; line-height:1;">🏷️</div>
      <div style="font-size:10px; font-weight:bold; letter-spacing:.3px; margin-top:2px;">Listing</div>
      <div style="font-size:8px; opacity:.85; line-height:1;">v${PHIEN_BAN}</div>
    `;
    khung.appendChild(bieuTuongThuNho);

    // ---- Giao dien MO RONG: thanh tieu de (tay cam keo) + cac nut chuc nang ----
    const khungMoRong = document.createElement('div');
    khungMoRong.id = 'ea-expanded';
    khungMoRong.style.cssText = `
      display:flex; flex-direction:column; width:300px;
      background:#fff; border-radius:14px; overflow:hidden;
      box-shadow:0 12px 32px rgba(28,25,23,.2), 0 0 0 1px rgba(28,25,23,.06);
    `;

    const thanhTieuDe = document.createElement('div');
    thanhTieuDe.id = 'ea-header';
    thanhTieuDe.style.cssText = `
      display:flex; align-items:center; gap:8px;
      background:#C2410C; color:#fff;
      padding:9px 10px 9px 12px; cursor:grab;
    `;
    thanhTieuDe.innerHTML = `
      <span style="width:30px;height:30px;border-radius:9px;background:rgba(255,255,255,.2);display:flex;align-items:center;justify-content:center;font-size:16px;flex:none;">🏷️</span>
      <span style="flex:1;min-width:0;line-height:1.2;overflow:hidden;">
        <span style="display:block;font:700 14px system-ui,-apple-system,'Segoe UI',sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Listing Tool</span>
        <span style="display:block;font-size:11px;opacity:.85;">v${PHIEN_BAN}</span>
      </span>
      <button id="ea-btn-loa" class="ea-dau-nut" title="Bật/tắt âm thanh">🔊</button>
      <button id="ea-btn-am" class="ea-dau-nut" title="Cài đặt âm thanh: bật/tắt từng âm, âm lượng, nghe thử">🎵</button>
      <button id="ea-btn-update" class="ea-dau-nut" title="Cập nhật: mở link cài đặt bản mới nhất trên GitHub" style="width:auto;min-width:30px;padding:0 6px;font-size:15px;font-weight:700;">⟳</button>
      <button id="ea-btn-minimize" class="ea-dau-nut" title="Thu nhỏ" style="font-weight:700;">–</button>
    `;
    khungMoRong.appendChild(thanhTieuDe);

    // v11.0: chia 3 nhom theo trang (Trang nguon / Trang sua / Cong cu); nhom khong dung duoc o trang dang mo thi mo di.
    if (!document.getElementById('ea-css-panel')) {
      const css = document.createElement('style');
      css.id = 'ea-css-panel';
      css.textContent = `
        #etsy-auto-panel, #etsy-auto-panel button { font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif; }
        #etsy-auto-panel .ea-dau-nut { width:30px; height:30px; flex:none; border:none; border-radius:8px; background:rgba(255,255,255,.2); color:#fff; cursor:pointer; font-size:14px; line-height:1; white-space:nowrap; }
        #etsy-auto-panel .ea-dau-nut:hover { background:rgba(255,255,255,.32); }
        #etsy-auto-panel .ea-nhom { display:flex; flex-direction:column; gap:7px; padding:11px 12px 3px; transition:opacity .2s; }
        #etsy-auto-panel .ea-nhom.ea-mo { opacity:.62; }
        #etsy-auto-panel .ea-nhom.ea-mo:hover { opacity:1; }
        #etsy-auto-panel .ea-nhan-nhom { font:700 11px system-ui,sans-serif; letter-spacing:.08em; text-transform:uppercase; color:#78716C; }
        #etsy-auto-panel .ea-nut { display:flex; align-items:center; gap:8px; width:100%; height:40px; border:none; border-radius:10px; padding:0 11px; font-weight:600; font-size:13px; color:#fff; cursor:pointer; text-align:left; transition:transform .12s, filter .12s, box-shadow .12s; }
        #etsy-auto-panel .ea-nut:hover, #etsy-auto-panel .ea-o:hover { filter:brightness(1.06); box-shadow:0 2px 8px rgba(28,25,23,.16); }
        #etsy-auto-panel .ea-nut:active, #etsy-auto-panel .ea-o:active, #etsy-auto-panel .ea-dau-nut:active { transform:scale(.96); }
        #etsy-auto-panel .ea-nut.ea-chinh { height:44px; font-size:14px; }
        #etsy-auto-panel .ea-chu { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
        #etsy-auto-panel kbd { font:600 11px system-ui,sans-serif; background:rgba(255,255,255,.24); padding:3px 6px; border-radius:5px; flex:none; }
        #etsy-auto-panel .ea-o { height:36px; border:1px solid #E7E5E4; border-radius:9px; background:#FAFAF9; color:#44403C; font-size:12px; font-weight:500; cursor:pointer; padding:0 8px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; transition:transform .12s, filter .12s; }
        #etsy-auto-panel .ea-tim { background:#EDE9FE; color:#5B21B6; }
        #etsy-auto-panel .ea-tim kbd { background:#DDD6FE; }
        #etsy-auto-panel .ea-doan { display:flex; flex:1; border:1px solid #D6D3D1; border-radius:10px; overflow:hidden; }
        #etsy-auto-panel .ea-doan button { flex:1; height:36px; border:none; background:#fff; font-size:12px; font-weight:600; color:#44403C; cursor:pointer; }
        #etsy-auto-panel .ea-doan button + button { border-left:1px solid #D6D3D1; }
        #etsy-auto-panel .ea-doan button:hover { background:#F5F5F4; }
      `;
      document.head.appendChild(css);
    }

    const vungNut = document.createElement('div');
    vungNut.style.cssText = 'display:flex; flex-direction:column;';
    vungNut.innerHTML = `
      <div id="ea-nhom-nguon" class="ea-nhom">
        <div class="ea-nhan-nhom">Trang nguồn</div>
        <button id="ea-btn-get" class="ea-nut ea-chinh" style="background:#C2410C;">📋 <span class="ea-chu">Lấy dữ liệu + tải ảnh</span><kbd>Alt G</kbd></button>
        <button id="ea-btn-get-notag" class="ea-nut" style="background:#F0FDFA;color:#115E59;border:1.5px solid #0F766E;">📋 <span class="ea-chu">Chỉ lấy dữ liệu</span><kbd style="background:#CCFBF1;">Alt C</kbd></button>
        <div style="display:flex;gap:6px;">
          <button id="ea-btn-claude" class="ea-nut ea-tim" title="Mở Claude Desktop với prompt + ảnh đầu tiên (Ctrl+V để dán ảnh) để viết lại tiêu đề theo rule Etsy — dùng ở máy chính, trang listing nguồn" style="flex:1;font-size:12px;">🤖 <span class="ea-chu">Claude viết tiêu đề</span><kbd>Alt X</kbd></button>
          <button id="ea-btn-claude-dung" class="ea-nut ea-tim" title="Dùng tiêu đề đã copy (Alt+Shift+X): Sau khi bấm Copy tiêu đề ưng ý trong Claude: lấy tiêu đề đó vào dữ liệu listing (như Alt+C)" style="width:40px;padding:0;justify-content:center;">📥</button>
          <button id="ea-btn-claude-cai" class="ea-nut ea-tim" title="Cài đặt: dùng chung 1 Project / 1 chat Claude cho việc viết tiêu đề" style="width:40px;padding:0;justify-content:center;">⚙️</button>
        </div>
      </div>
      <div id="ea-nhom-sua" class="ea-nhom">
        <div class="ea-nhan-nhom">Trang sửa listing</div>
        <button id="ea-btn-paste" class="ea-nut ea-chinh" style="background:#1D4ED8;">📝 <span class="ea-chu">Dán dữ liệu + upload ảnh</span><kbd>Alt V</kbd></button>
        <div id="ea-bienthe-khung" style="display:flex;align-items:center;gap:6px;">
          <span style="font-size:12px;font-weight:600;color:#57534E;white-space:nowrap;">🎨 Variations</span>
          <div class="ea-doan">
            <button id="ea-btn-var-copy" title="Copy variations (tên, option, giá, Visible) của listing nguồn">Copy</button>
            <button id="ea-btn-var-paste" title="Dán variations đã Copy, hoặc dán thẳng vùng bảng vừa copy (Ctrl+C) từ Google Sheets" style="color:#15803D;">Dán</button>
            <button id="ea-btn-var-price" title="Variations đã có sẵn: chỉ điền lại giá (cũng nhận bảng copy từ Google Sheets — dùng khi đổi giá trên sheet)">💲 Giá</button>
          </div>
        </div>
      </div>
      <div class="ea-nhom" style="padding-bottom:12px;">
        <div class="ea-nhan-nhom">Công cụ</div>
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;">
          <button id="ea-btn-lls" class="ea-o" title="Lấy link ảnh bảng size từ chính trang đang mở (không cần chạy Alt+G/Alt+V)">🔎 Link size</button>
          <div id="ea-bangsize-khung" style="display:flex;gap:4px;min-width:0;">
            <button id="ea-btn-dan-bangsize" class="ea-o" style="flex:1 1 auto;min-width:0;" title="Dán thẳng các ảnh bảng size (thư viện 📐) vào listing đang sửa (thêm vào cuối lưới ảnh, không tự Publish)">📐 Dán (<span id="ea-bangsize-dem">0</span>)</button>
            <button id="ea-btn-bangsize" class="ea-o" style="flex:0 0 34px;padding:0;" title="Chỉnh sửa thư viện ảnh bảng size (tự thêm vào sau cùng mỗi lần upload)">✏️</button>
          </div>
          <button id="ea-btn-danhdau" class="ea-o" title="Nhãn góc ảnh: 👁 đã xem · 📋 đã lấy dữ liệu · ✅ đã đăng ở máy nào — đồng bộ qua Google Sheet">🏷️ <span id="ea-danhdau-nhan"></span></button>
          <button id="ea-btn-autostats" class="ea-o" title="Bật/tắt tự hiện thẻ thống kê mỗi khi mở một listing"></button>
        </div>
      </div>
      <button id="ea-btn-apikey" title="Khoá API Etsy (bấm để nhập) · ⚡ số request đã dùng hôm nay / giới hạn 5.000" style="display:flex;align-items:center;gap:8px;width:100%;padding:9px 12px;border:none;border-top:1px solid #F0EEEC;background:#FAFAF9;color:#57534E;font-size:11px;font-weight:600;cursor:pointer;text-align:left;">
        <span style="white-space:nowrap;">🔑 <span id="ea-apikey-label"></span>API</span>
        <span style="flex:1;height:6px;border-radius:3px;background:#E7E5E4;overflow:hidden;"><span id="ea-quota-thanh" style="display:block;height:100%;width:0;background:#C2410C;transition:width .3s;"></span></span>
        <span id="ea-quota-inline" style="white-space:nowrap;">⚡ …</span>
      </button>
    `;
    khungMoRong.appendChild(vungNut);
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
      // Sau khi mo rong, dam bao panel khong bi trang ra ngoai man hinh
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

    // Ap dung trang thai thu nho/mo rong da luu (mac dinh: thu nho)
    if (trangThai.minimized === false) {
      hienThiMoRong();
    } else {
      hienThiThuNho();
    }

    // Keo tha: bieu tuong thu nho keo+bam de mo rong; thanh tieu de khi mo rong chi de keo
    ganKeoTha(bieuTuongThuNho, khung, hienThiMoRong);
    ganKeoTha(thanhTieuDe, khung, null);

    document.getElementById('ea-btn-minimize').onclick = (e) => {
      e.stopPropagation();
      hienThiThuNho();
    };

    // Bam "Cap nhat": mo link cai dat ban moi nhat (Violentmonkey tu bat hop thoai cap nhat).
    // Chan mousedown de bam nut khong bi tinh la bat dau keo panel.
    const nutCapNhat = document.getElementById('ea-btn-update');
    nutCapNhat.addEventListener('mousedown', (e) => e.stopPropagation());
    nutCapNhat.onclick = (e) => {
      e.stopPropagation();
      window.open(UPDATE_URL, '_blank', 'noopener');
      hienThongBao('🔄 Đã mở trang cập nhật — bấm "Cài đặt/Xác nhận" trong hộp thoại Violentmonkey, rồi tải lại trang (F5).', '#2563EB', 8000);
    };

    document.getElementById('ea-btn-get').onclick = layVaTaiAnh;
    document.getElementById('ea-btn-get-notag').onclick = chiLayTieuDeVaTag;
    document.getElementById('ea-btn-paste').onclick = (e) => danTieuDeVaTag(!!(e && e.shiftKey));
    document.getElementById('ea-btn-claude').onclick = nhoClaudeVietLaiTieuDe;
    document.getElementById('ea-btn-claude-dung').onclick = dungTieuDeTuClaude;
    document.getElementById('ea-btn-claude-cai').onclick = moCaiDatClaude;

    // v11.0: nhom nut khong dung duoc o trang dang mo thi mo di (van bam duoc, di chuot vao thi ro lai)
    const laTrangSuaListing = location.pathname.includes('/listing-editor');
    document.getElementById('ea-nhom-nguon').classList.toggle('ea-mo', laTrangSuaListing);
    document.getElementById('ea-nhom-sua').classList.toggle('ea-mo', !laTrangSuaListing);
    gdGanNutAmThanh();
    document.getElementById('ea-btn-var-copy').onclick = BienThe.copy;
    document.getElementById('ea-btn-var-paste').onclick = BienThe.dan;
    document.getElementById('ea-btn-var-price').onclick = BienThe.chiDienGia;

    // Nut mo thu vien anh bang size cua nguoi dung — dem so anh dang co ngay tren nhan nut
    const nhanSoBangSize = document.getElementById('ea-bangsize-dem');
    // v11.2: thu vien co anh thi chia 2 phan: [📐 Dan size (n)] dan thang + [✏️] chinh sua thu vien;
    // thu vien trong thi chi con 1 nut "📐 Bảng size (0)" de mo chinh sua.
    const nutDanBangSize = document.getElementById('ea-btn-dan-bangsize');
    const nutSuaBangSize = document.getElementById('ea-btn-bangsize');
    const capNhatSoBangSize = () => {
      const n = docThuVienBangSize().length;
      nhanSoBangSize.textContent = n;
      nutDanBangSize.style.display = n ? '' : 'none';
      nutSuaBangSize.textContent = n ? '✏️' : '📐 Bảng size (0)';
      nutSuaBangSize.style.flex = n ? '0 0 34px' : '1 1 auto';
      nutSuaBangSize.style.padding = n ? '0' : '0 8px';
    };
    capNhatSoBangSize();
    nutSuaBangSize.onclick = async () => {
      await moQuanLyBangSize();
      capNhatSoBangSize();
    };
    let dangDanBangSize = false;
    nutDanBangSize.onclick = async () => {
      if (dangDanBangSize) return;
      dangDanBangSize = true;
      nutDanBangSize.style.opacity = '.6';
      try {
        await tuUploadAnh({ cacAnh: [], hanhDong: 'khong', thumbnail: null, chiBangSize: true, tieuDe: '' });
      } catch (loi) {
        console.error('[Etsy Auto] Lỗi khi dán ảnh bảng size:', loi);
        hienThongBao('❌ Lỗi khi dán ảnh bảng size: ' + loi.message, '#DC2626');
      } finally {
        dangDanBangSize = false;
        nutDanBangSize.style.opacity = '';
        capNhatSoBangSize();
      }
    };

    // Nut lay nhanh link anh bang size TU CHINH TRANG DANG MO (khong can chay Alt+G/Alt+V)
    document.getElementById('ea-btn-lls').onclick = async () => {
      await moLayLinkBangSizeTrangNay();
      capNhatSoBangSize();
    };

    // Nut gop: nhan/doi khoa API (bam de mo hop thoai nhap) + dong ho han muc hom nay,
    // cho biet hom nay da dung bao nhieu trong 5.000 request, doi mau khi sap het.
    const nhanApiKey = document.getElementById('ea-apikey-label');
    const oQuota = document.getElementById('ea-quota-inline');
    const capNhatNhanApiKey = () => {
      nhanApiKey.textContent = coKhoaXacThuc() ? '' : 'chưa có · ';
      nhanApiKey.parentElement.title = (coKhoaXacThuc() ? 'Đã có khoá API Etsy' : 'Chưa có khoá API Etsy') + ' — bấm để nhập/đổi · ⚡ số request đã dùng hôm nay / giới hạn 5.000';
    };
    const capNhatQuota = () => {
      if (!oQuota) return;
      const { so } = docDemNgay();
      const conLai = Math.max(0, GIOI_HAN_QPD - so);
      oQuota.textContent = `⚡ ${so.toLocaleString('vi-VN')}/${GIOI_HAN_QPD.toLocaleString('vi-VN')}`;
      oQuota.style.color = conLai === 0 ? '#DC2626' : conLai < 500 ? '#D97706' : 'inherit';
      const thanhQuota = document.getElementById('ea-quota-thanh');
      if (thanhQuota) {
        thanhQuota.style.width = `${Math.min(100, (so / GIOI_HAN_QPD) * 100)}%`;
        thanhQuota.style.background = conLai === 0 ? '#DC2626' : conLai < 500 ? '#D97706' : '#C2410C';
      }
      oQuota.title = `Còn ${conLai.toLocaleString('vi-VN')} request cho hôm nay (giới hạn Etsy: ${GIOI_HAN_QPD.toLocaleString('vi-VN')}/ngày, 5 QPS)`;
    };
    capNhatNhanApiKey();
    capNhatQuota();
    HEN_GIO.setInterval(capNhatQuota, 5000);
    document.getElementById('ea-btn-apikey').onclick = async () => {
      await hoiApiKey();
      capNhatNhanApiKey();
    };

    // Nut gop: bat/tat tu hien the thong ke moi khi mo mot listing (bam BAT se hien luon
    // the cua listing dang mo, giong nhu nut "Thong ke listing" rieng truoc day).
    document.getElementById('ea-btn-danhdau').onclick = moCaiDatDanhDau;
    capNhatNutDanhDau();

    const nutTuHien = document.getElementById('ea-btn-autostats');
    const capNhatNhanTuHien = () => {
      nutTuHien.textContent = dangBatTuHien() ? '📊 Thống kê: BẬT' : '📊 Thống kê: TẮT';
    };
    capNhatNhanTuHien();
    nutTuHien.onclick = () => {
      const batMoi = !dangBatTuHien();
      luuTrangThaiPanel({ [KHOA_TU_HIEN_THONG_KE]: batMoi });
      capNhatNhanTuHien();
      if (batMoi) {
        hienThongKeListing();
        ganThongKeVaoLuoi();
      } else {
        xoaTheThongKe();
        xoaTatCaTheMini();
      }
    };
  }

  // ================== NUT TAI ANH DANG XEM (goc tren-trai anh chinh, trang /listing/) ==================
  // v9.60: bam nut la tai ANH DANG HIEN o khung chinh (full size), ten file = tieu de san pham.
  // Anh chinh duoc tim theo HINH HOC (anh to nhat dang nam trong vung khung carousel, khong tinh
  // dai thumbnail) nen chay dung du Etsy doi cau truc the, va luon lay dung anh dang hien sau khi
  // bam mui ten / chon thumbnail (anh duoc xac dinh luc BAM, khong phai luc dung nut).
  const ID_NUT_TAI_ANH_HIEN_TAI = 'ea-btn-tai-anh-hien-tai';

  // Hinh chu nhat cua anh sau khi bi cat boi cac khung cha co overflow an/cuon (khung carousel)
  function hinhNhatSauKhiCat(img) {
    const r0 = img.getBoundingClientRect();
    let [t, l, b, rr] = [r0.top, r0.left, r0.bottom, r0.right];
    let el = img.parentElement;
    for (let i = 0; el && el !== document.body && i < 10; i++, el = el.parentElement) {
      const cs = getComputedStyle(el);
      if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
      const r = el.getBoundingClientRect();
      t = Math.max(t, r.top); l = Math.max(l, r.left); b = Math.min(b, r.bottom); rr = Math.min(rr, r.right);
    }
    return { top: t, left: l, width: Math.max(0, rr - l), height: Math.max(0, b - t) };
  }

  function timAnhChinhListing() {
    // Chi dung selector nhanh: ham nay chay moi 500ms, khong duoc goi nhanh du phong quet MOI phan tu cua timKhoiCarousel()
    const thumb = document.querySelector('[data-carousel-pagination-list]');
    let tot = null;
    let diemTot = 0;
    for (const img of document.querySelectorAll('img')) {
      if (thumb && thumb.contains(img)) continue;
      const src = img.currentSrc || img.src || '';
      if (!/etsystatic\.com/.test(src)) continue;
      const r0 = img.getBoundingClientRect();
      if (r0.width < 300 || r0.height < 300) continue;
      if (r0.top + window.scrollY > 1400) continue; // anh chinh nam o dau trang, bo qua anh goi y phia duoi
      const v = hinhNhatSauKhiCat(img);
      const diem = v.width * v.height;
      if (diem > diemTot) { diemTot = diem; tot = { img, v }; }
    }
    return diemTot >= 300 * 300 ? tot : null;
  }

  function urlAnhFullSize(url) {
    return url.replace(/il_(?:\d+x(?:\d+|N)|fullxfull)(\.)/, 'il_fullxfull$1');
  }

  let dangTaiAnhHienTai = false;
  async function taiAnhDangXem() {
    if (dangTaiAnhHienTai) return;
    const kq = timAnhChinhListing();
    if (!kq) { hienThongBao('⚠️ Không tìm thấy ảnh chính (có thể đang hiện video).', '#F59E0B'); return; }
    const nut = document.getElementById(ID_NUT_TAI_ANH_HIEN_TAI);
    const url = urlAnhFullSize(kq.img.currentSrc || kq.img.src);
    const tenFile = `${lamSachTenFile(layTieuDe() || 'etsy-image')}.${laySoDuoiFile(url)}`;
    dangTaiAnhHienTai = true;
    if (nut) nut.textContent = '⏳';
    try {
      const cach = await luuAnhXuongMay(url, tenFile);
      console.log(`[Etsy Auto] Đã lưu ảnh đang xem (${cach}):`, tenFile, url);
      hienThongBao('✅ Đã tải ảnh: ' + tenFile, '#16A34A');
    } catch (loi) {
      console.error('[Etsy Auto] Lỗi tải ảnh đang xem:', url, loi);
      hienThongBao('❌ Không tải được ảnh. Xem Console (F12).', '#DC2626');
    } finally {
      dangTaiAnhHienTai = false;
      if (nut) nut.textContent = '⬇';
    }
  }

  function capNhatNutTaiAnhHienTai() {
    if (document.visibilityState === 'hidden') return; // tab an: khong can tinh lai vi tri
    let nut = document.getElementById(ID_NUT_TAI_ANH_HIEN_TAI);
    const kq = layListingId() ? timAnhChinhListing() : null;
    if (!kq) { if (nut) nut.style.display = 'none'; return; }
    if (!nut) {
      nut = document.createElement('button');
      nut.id = ID_NUT_TAI_ANH_HIEN_TAI;
      nut.type = 'button';
      nut.textContent = '⬇';
      nut.title = 'Tải ảnh đang xem (full size) — tên file = tiêu đề sản phẩm';
      nut.style.cssText = `
        position:absolute; z-index:99998; width:40px; height:36px; padding:0; cursor:pointer;
        background:rgba(255,255,255,.92); color:#222; border:1px solid rgba(0,0,0,.25);
        border-radius:8px; font-size:20px; line-height:34px; text-align:center;
        box-shadow:0 1px 4px rgba(0,0,0,.35);
      `;
      nut.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); taiAnhDangXem(); });
      document.body.appendChild(nut);
    }
    nut.style.display = 'block';
    nut.style.left = Math.round(kq.v.left + window.scrollX + 10) + 'px';
    nut.style.top = Math.round(kq.v.top + window.scrollY + 10) + 'px';
  }

  function khoiDongNutTaiAnhHienTai() {
    capNhatNutTaiAnhHienTai();
    HEN_GIO.setInterval(capNhatNutTaiAnhHienTai, 500);
    window.addEventListener('resize', capNhatNutTaiAnhHienTai);
  }

  // Chi kich hoat giao dien + tinh nang tren dung 3 dang trang lam viec, khong hien tool o
  // nhung trang khong lien quan (trang chu, gio hang, tin nhan, tai khoan...):
  //   - /search                        trang tim kiem / luoi san pham
  //   - /listing/...                   trang chi tiet 1 listing — nguon de Alt+G / Alt+C
  //   - /your/shops/me/listing-editor  trang tao/sua listing — dich de Alt+V
  function trangDuocHoTro() {
    const duong = location.pathname;
    return (
      /\/search(\/|$)/.test(duong) ||
      /\/listing\//.test(duong) ||
      duong.includes('/your/shops/me/listing-editor')
    );
  }

  donDuLieuTinhNangDaBo(); // v9.92: xoa khoa/cai dat cua Claude API, Claude Code, quy tac tren repo (neu con)

  if (trangDuocHoTro()) {
    if (location.pathname.includes('/your/shops/me/listing-editor')) caiTheoDoiUpload(); // v10.2
    taoGiaoDien();

    console.log(
      `%c[Etsy Auto] Đã nạp script phiên bản ${PHIEN_BAN}`,
      'background:#F56400;color:#fff;padding:2px 6px;border-radius:4px;font-weight:bold;',
      `| Nguồn hẹn giờ: ${HEN_GIO.nguon} | API hôm nay: ${docDemNgay().so}/${GIOI_HAN_QPD}`
    );

    // Tu hien the thong ke khi dang o trang listing (co the tat bang nut trong panel).
    // "imLangKhiLoi" de lan chay tu dong khong bung toast do khi chua nhap khoa hay API tam loi —
    // nguoi dung dau co chu dong yeu cau gi.
    if (layListingId() && dangBatTuHien()) {
      hienThongKeListing({ imLangKhiLoi: true });
    }

    khoiDongNutTaiAnhHienTai();

    // Gan the mini vao luoi san pham tren MOI trang, va theo doi de gan tiep khi trang nap them the
    ganThongKeVaoLuoi();
    theoDoiLuoiSanPham();

    document.addEventListener('keydown', (e) => {
      if (!e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === 'g') { e.preventDefault(); layVaTaiAnh(); }
      if (key === 'c') { e.preventDefault(); chiLayTieuDeVaTag(); }
      if (key === 'v') { e.preventDefault(); danTieuDeVaTag(e.shiftKey); }
      // v9.92: Claude Desktop = Alt+X (truoc la Alt+T), 'Chi lay du lieu' tro lai Alt+C
      if (key === 'x') { e.preventDefault(); if (e.shiftKey) dungTieuDeTuClaude(); else nhoClaudeVietLaiTieuDe(); }
    });
  }

  // Danh dau listing chay tren MOI trang etsy.com (luoi shop, danh muc, yeu thich... cung hien nhan),
  // khong phu thuoc trang co panel hay khong.
  khoiDongDanhDau();
})();
