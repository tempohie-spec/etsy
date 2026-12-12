# Bàn giao: `etsy-auto.user.js` (Etsy Auto — "Listing Tools")

Ghi chú cho phiên làm việc mới, không có lịch sử trò chuyện cũ. Ghi tại v9.97 (12/2026).
Chi tiết từng phiên bản nằm trong [`README.md`](../README.md) (mỗi bản một mục, mới nhất ở trên);
file này chỉ tóm tắt để vào việc nhanh. **Repo này PUBLIC** — xem mục 7 về những thứ không được ghi.

## 1. Script làm gì, luồng chính

Userscript (Violentmonkey) chạy trên `etsy.com`, ~7.500 dòng, một file. Mục đích: **chép listing từ
một shop nguồn sang các listing mới (nhiều shop, nhiều máy ảo) nhanh nhất có thể.**

Chỉ bật trên 3 loại trang: `/search`, `/listing/…` (nguồn), `/your/shops/me/listing-editor…` (đích).

| Phím | Việc |
|---|---|
| `Alt+G` | Trang nguồn: lấy tiêu đề + tag + ô cá nhân hoá + danh sách ảnh vào **Clipboard hệ thống**, tải ảnh full size |
| `Alt+C` | Như trên nhưng không tải ảnh |
| `Alt+X` / `Alt+Shift+X` | 🤖 Claude Desktop viết lại tiêu đề (mở app qua `claude://`) / dùng tiêu đề đã copy từ Claude |
| `Alt+V` | Trang đích: dán tiêu đề + tag, tạo Custom options, mở hộp chọn ảnh, upload ảnh (`Alt+Shift+V` ép hiện hộp thoại làm sạch tiêu đề) |
| 🎨 Copy / Dán, 💲 Giá | Chép khối Variations (tên, option, giá, Visible); dán từ Google Sheets cũng được |
| 📐 Ảnh bảng size | Thư viện ảnh bảng size riêng, tự thêm vào SAU CÙNG mỗi lần upload |
| 🏷️ Đánh dấu listing | Đồng bộ "đã xem / đã lấy / đã đăng ở máy nào" qua Google Apps Script + Sheet của người dùng |

Luồng: nguồn (`Alt+G`) → Clipboard (chuỗi `title|||SRC|||id|||ORIG|||…|||TAGS|||…|||PERSO_LIST|||…|||IMGS|||…`,
hàm `taoGoiDuLieu` / `tachDuLieu`) → máy ảo `Alt+V` → hộp thoại chọn ảnh + tiêu đề + Custom options →
upload từng lô nhỏ → (tuỳ chọn) bấm Publish copy → ghi "đã đăng" lên Sheet.

Cấu trúc file (tìm bằng `// ================== `): hẹn giờ sạch → hàm chung → tìm/tải ảnh → lấy dữ liệu nguồn →
tag qua Open API → Claude Desktop → dán dữ liệu → làm sạch tiêu đề → **upload ảnh** → chỉnh thumbnail →
**Variations** (IIFE `BienThe`, có bộ hàm riêng trùng tên) → đánh dấu listing → panel nổi → thẻ thống kê.

## 2. Lý do của các cách làm quan trọng

- **Clipboard hệ thống** chứ không chỉ `GM_setValue`: kho GM riêng từng trình duyệt; Clipboard dùng chung
  giữa Chrome/Firefox/máy ảo. Gói có dấu hiệu nhận biết, máy còn bản cũ vẫn dán được.
- **`HEN_GIO` (timer lấy từ iframe sạch):** tab ẩn bị trình duyệt kìm `setTimeout`; đồng hồ lấy từ iframe không bị kìm.
  Mọi chờ/timeout quan trọng dùng `HEN_GIO` + `cho(ms)`.
- **Nhồi file bằng `DataTransfer` vào `<input type=file>`** rồi bắn `input` + `change` (`nhoiFileVaoO`): trình duyệt coi như
  chọn file tay. **Chỉ bắn input/change**; bắn thêm sự kiện "thả" gây upload TRÙNG ảnh (xem mục 4).
- **Upload theo lô nhỏ, tuần tự** (`chiaThanhCacLo`, ô "Ảnh/lô" ở chân hộp thoại, mặc định 3, nhớ lại, 1–20): backend upload
  của Etsy trả 400 "File not uploaded" khi nhồi nhiều file cùng lúc; trên máy ảo qua proxy, đường UPLOAD chậm nên các
  ảnh trong cùng lô chia chung băng thông, không ảnh nào xong sớm. Lô lỗi thì **dừng, không tự thử lại** (thử lại làm trùng ảnh).
- **Chờ Etsy xử lý ảnh theo tiến triển** (`choEtsyXuLyAnh`): theo dõi thẻ ảnh, spinner, "Add photos N remaining"; chỉ bỏ cuộc
  khi quá hạn cơ sở **và** 75s không có tiến triển (hoặc 8 phút tổng). Hạn cứng 90s từng làm bỏ cuộc oan khi ảnh vẫn đang lên.
- **Tải ảnh song song thích nghi** (`taiCacAnhSongSong`): 4 luồng, tự giảm khi gặp retry; mỗi ảnh chờ theo *dữ liệu nhận được*
  (20s không có byte mới thì `abort()` + thử lại), có trần tổng 120s.
- **Đếm ảnh chỉ trong lưới ảnh** (`layCacTheAnh`): Etsy ẩn chứ không gỡ tab khác khỏi DOM; phần tử `sortable` của Custom options
  từng bị đếm nhầm thành ảnh.
- **Làm sạch tiêu đề bằng luật cố định** (v9.72+, không API, không tốn tiền): bỏ cụm bán hàng/từ chủ quan/cụm quà tặng, cắt ≤ 140 ký tự.
  Tag giữ nguyên. Hộp thoại luôn có 2 ô: bản đã sửa (mặc định) và bản gốc. Cột "Tên sản phẩm" trên Sheet luôn ghi **tiêu đề gốc**.
- **Claude Desktop thay vì API:** không cần key, dùng hạn mức gói của người dùng. Prompt nằm trong hằng `RULE_TIEU_DE_CLAUDE`.
- **Không tự kéo ảnh lên đầu lưới:** trình duyệt chặn sự kiện giả lập khi đang kéo. Vì vậy có thư viện ảnh bảng size (tự thêm sau cùng
  đúng thứ tự) và khi listing trống thì ảnh mới đã ở đúng chỗ.
- **Dọn dữ liệu khi nâng cấp:** `donDuLieuTinhNangDaBo()` chạy lúc nạp, xoá khoá/token của tính năng đã bỏ khỏi kho Violentmonkey và nhắc thu hồi.

## 3. Các lần Etsy đổi giao diện và cách đã sửa

| Bản | Etsy đổi gì | Cách sửa |
|---|---|---|
| v9.32 | (phát hiện muộn) phần tử `sortable` của Custom options bị đếm như ảnh | `layCacTheAnh` giới hạn trong lưới ảnh |
| v9.19–9.27 | Nút Publish copy, spinner, lô đầu kẹt | nhận diện lại nút/spinner; kiểm tra `<input>` mỗi lô; không nhồi lại khi chỉ hết giờ |
| v9.66 | Kéo thumbnail không chạy khi tab ẩn | dùng timer sạch |
| v9.96 | "Add variation" thành `<clg-button>` (nút thật nằm trong shadow DOM) và mở menu "Recently used" + **Create new** (`data-testid="create-new-variation"`) | `bam()` bấm vào `<button>` trong `shadowRoot`; chọn Create new; nếu còn bước "Create your own" thì bấm thêm đúng 1 lần; giao diện cũ vẫn chạy |
| v9.97 | Bảng Variations: `<th scope="row">` chỉ còn icon ảnh, **tên option nằm ở `<td><span>` bên cạnh** | `tenDong()` lấy ô đầu tiên có chữ (bỏ ô có input/nút, bỏ chữ `wt-screen-reader-only`) |

Mẹo chung: khi Etsy đổi, người dùng gửi **ảnh Console + đoạn HTML** của phần tử lỗi. Dựng lại đúng HTML đó trong trang giả lập,
chứng minh bản cũ thất bại, rồi sửa. Đã làm vậy ở v9.96/9.97.

## 4. Hướng đã thử rồi bỏ, và vì sao

- **Đưa ảnh lên đầu lưới bằng script / bắn thêm sự kiện "thả"** (v9.28) → lên TRÙNG ảnh. Rút lại ở v9.29.
- **Nhờ người dùng tự thêm 1 ảnh tay trước** (v9.31) và các lớp vá tạm (lô 1 ảnh khởi động, chờ theo Custom options): chỉ che triệu chứng, bỏ sau khi tìm ra nguyên nhân gốc (v9.32–9.34).
- **Gọi Claude API (Haiku)** (v9.80–9.85): tốn tiền, phải giữ key trong script → bỏ.
- **Claude Code trên terminal + `etsy-title-helper.js` + gói A/B** (v9.84–9.91): phức tạp (máy chủ cục bộ, mã bí mật, quyền mạng). Người dùng chọn giữ Claude Desktop → **gỡ hết ở v9.92** (gồm `@connect` 127.0.0.1/localhost/api.github.com/raw.githubusercontent.com).
- **Quy tắc tiêu đề đọc từ file trong repo (v9.81) rồi sang repo riêng `etsy-title-rules` (v9.82)** kèm GitHub token trong script: bỏ ở v9.92, script không còn đọc repo đó (dữ liệu của người dùng, giữ hay xoá tuỳ họ). Hiện quy tắc tiêu đề = hằng trong script + skill `etsy-title-tag` / Project bên Claude Desktop. Lý do tách repo từng có: token ghi repo `etsy` sửa được cả code chạy trên mọi máy.
- **Tải ảnh nén zip**: không dùng; mỗi ảnh một file riêng.
- **Cắt cứng 90s khi chờ Etsy xử lý ảnh** → thay bằng chờ theo tiến triển (v9.94).
- **Tự động hoá giao diện claude.ai** (để lấy tiêu đề từ Project): đã khuyên không làm (rủi ro điều khoản dịch vụ). Hiện Claude Desktop mở qua `claude://` và người dùng bấm gửi/copy tay.
- Không vượt qua chống bot / trang trả phí.

## 5. Yêu cầu và thói quen của người dùng

- **Ngôn ngữ:** tiếng Việt, **ngắn gọn, thẳng, nói rõ giới hạn** (cái nào chưa thử trên Etsy thật thì nói). Hỏi để biết thì chỉ trả lời, **không sửa code**.
- **Quy trình phát hành (đã cho phép lâu dài, ghi trong `CLAUDE.md`):** sửa → `node --check` → commit → push nhánh phiên → tạo PR → **squash-merge vào `main` luôn, không hỏi** →
  đưa nhánh phiên về `origin/main` (`--force-with-lease`). GitHub MCP đã tắt: dùng `gh api` REST (GraphQL/`gh pr` không chạy).
  Nếu merge báo "Base branch was modified" thì đợi vài giây rồi merge lại.
- **Sau mỗi lần push code:** trả lời kèm **link file trên `main`** (`https://github.com/<owner>/etsy/blob/main/etsy-auto.user.js`, `README.md`) và nhắc **bấm "⟳ Cập nhật" ở từng shop** (Violentmonkey trên mỗi máy/shop tự nhận bản mới khi `@version` tăng).
- **`@version`:** luôn tăng, và `// @version` phải khớp `const PHIEN_BAN`. Đổi chức năng thì tăng số phụ (9.96 → 9.97). Không dùng hậu tố chữ (Violentmonkey coi `9.3a` là cũ hơn). Quy ước riêng "chỉ đổi màu thì tăng số thứ ba" áp dụng cho `etsy-order-earnings.user.js` (xem `CLAUDE.md`), không áp cho file này.
- **README:** mỗi bản thêm một mục `### … (vX.Y)` ngay **trên** mục mới nhất cũ: tình huống, đã sửa, giới hạn.
- **Commit/PR:** trailer `Co-Authored-By` và `Claude-Session` theo nhắc của hệ thống; PR kết bằng dòng "Generated with Claude Code" + link phiên.
- Máy ảo của người dùng qua proxy: tải trực tiếp một ảnh ~5s, upload chậm. Lỗi Console `ERR_TUNNEL_CONNECTION_FAILED` (applovin, pinterest…) và cảnh báo cookie bên thứ ba là **nhiễu quảng cáo của Etsy**, không phải lỗi script.
- Cập nhật mã **Apps Script** trên Sheet là việc riêng (userscript không tự cập nhật nó); script có cảnh báo "mã Sheet cũ" (v9.70).

## 6. Chạy test và trang giả lập

Repo **không có thư mục test**: các test của phiên trước nằm ở thư mục tạm của phiên và **đã mất**. Phương pháp (viết lại mất ~10 phút):

- Playwright có sẵn ở môi trường cloud: `require('/opt/node22/lib/node_modules/playwright')`; `chromium.launch()` không cần tuỳ chọn.
- Mỗi test dựng **trang HTML giả** bằng `http.createServer` (DOM tối thiểu của trang sửa listing: `#listing-title-input`, `#listing-tags-input`, `#field-listingImages` + `<input type=file>`, bảng Variations…), nạp script bằng `page.addScriptTag({content: SRC})`.
- Trước khi nạp, `ctx.addInitScript` giả `GM_getValue/GM_setValue` (qua `localStorage`), `GM_setClipboard`, `GM_xmlhttpRequest` (gọi `fetch`), `navigator.clipboard.readText/writeText`. Ảnh `i.etsystatic.com` chặn bằng `ctx.route` và trả SVG.
- Lấy hàm nội bộ để kiểm tra: chèn `window.__t = {…}` **trước dòng `\n})();` cuối cùng** của nội dung script. Rút ngắn hằng thời gian bằng `String.replace` trên nội dung script.
- Gọi chức năng bằng phím giả: `document.dispatchEvent(new KeyboardEvent('keydown',{key:'v',altKey:true,bubbles:true}))`, hoặc `document.getElementById('ea-btn-var-paste').click()` (nút panel có thể ẩn: dùng `waitForSelector(..., {state:'attached'})`).
- Quy tắc quan trọng: **mỗi lần sửa lỗi Etsy, dựng lại đúng HTML người dùng gửi, chạy bản cũ (phải FAIL) và bản mới (phải PASS)** rồi mới phát hành.
- Phủ sóng hiện có (khi còn): lô upload & ô Ảnh/lô, chờ Etsy theo tiến triển, tải ảnh treo/giảm luồng, panel/phím tắt/dọn dữ liệu, hộp chọn ảnh (kể cả ở màn hình thấp), luồng Claude Desktop, làm sạch tiêu đề, tạo variation (giao diện mới/cũ), điền giá bảng mới.

## 7. Không được ghi vào repo này (PUBLIC)

- **Tên shop/tài khoản Etsy thật**, ở bất cứ đâu (code, comment, README, commit, PR, tên file). Dùng `Shop A`, `Shop B`. Tên shop thật chỉ nhập qua giao diện script (kho riêng Violentmonkey).
- Token, API key, ID Google Sheet / Apps Script, email cá nhân. Đã rà toàn bộ lịch sử: không có token/API key. Người dùng **chấp nhận** việc `merchize-gia.json` (bảng giá Merchize) và một số ID Sheet cũ đã công khai; quyết định hiện tại chỉ là *từ nay* không lộ token, API và tên shop.

## 8. Việc còn dở / rủi ro đã biết

- **v9.97 chưa xác nhận trên Etsy thật:** điền giá và Copy ở bảng mới mới chỉ chạy trên trang giả. Người dùng đã thấy variation tạo được ở v9.96. Các điểm có thể lệch tiếp: switch Visible, công tắc "Prices vary", `#variations-select-controlsPrice`, nút Apply.
- **v9.96:** nếu shadow DOM của `<clg-button>` ở chế độ `closed` thì không bấm được nút bên trong (hiện giả định `open`).
- **v9.95 (lô nhỏ mặc định 3) chưa đo trên máy ảo thật:** người dùng nhận xét tự upload tay theo lô nhỏ nhanh hơn, nhưng số tối ưu chưa biết. Mỗi lô tốn thêm ~3s chờ Etsy xác nhận. Cần số đo thật rồi chỉnh mặc định.
- Hai test cũ (`lamsach_e2e`, `ten_goc_test`) đã **timeout từ trước v9.87** vì selector cũ — không phải lỗi mới, chưa sửa (và không còn trong repo).
- `README.md` dài hơn 3.600 dòng (nhật ký); script ~7.500 dòng một file. Cân nhắc tách khi cần, nhưng người dùng chưa yêu cầu.
- Repo còn các script khác (`etsy-order-earnings`, `merchize-order-sender`, deposit tracker, dashboard, worker): số phiên bản riêng, không thuộc ghi chú này.
