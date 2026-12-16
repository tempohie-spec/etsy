# Bàn giao: `etsy-order-earnings.user.js` (Auto Order)

Ghi chú cho phiên làm việc mới. Tình trạng tại `@version 3.38`. Không có key/ID/tên shop thật trong file này (repo PUBLIC).

## 1. Script làm gì

Userscript Violentmonkey chạy trên `etsy.com/your/orders*` và `/messages*`. Panel nổi, kéo thả, thu nhỏ thành biểu tượng "Order". Ba nhóm việc:

1. **Quét đơn → Excel**: đọc từng `.panel-body-row`, xuất bảng theo `HEADERS` (khớp file Excel mẫu). Có Earnings từng đơn, ghi chú Buyer/Private note nối vào Personalization, PrintingMethod luôn DTG (`LUON_DTG`), quy đổi màu/size theo bảng.
2. **Earnings**: ưu tiên gọi API nội bộ của Etsy (`.../mission-control/orders/earnings/<orderId>/details/all`), kiểm tra tổng khớp; lỗi/429/3 lần sai thì quay về cách bấm UI.
3. **Auto Tracking**: tải Google Sheet (CSV) → ghép theo mã đơn → điền hãng vận chuyển + mã tracking → bấm Complete. Có chế độ **hàng loạt** (`HANG_LOAT = true`, mặc định) và chế độ **từng đơn** (cũ, dùng khi không có `clg-checkbox`).

Phụ: nút Copy tiêu đề / mã đơn (trang đơn + trang tin nhắn), thông báo cập nhật (nút vàng ⬆), các bảng cảnh báo (Payment Processing, ghi chú, trùng địa chỉ, Earnings bất thường, mã đơn sai định dạng).

## 2. Luồng chính của Auto Tracking hàng loạt (`runAllBulkImpl`)

1. Tải Sheet, phân loại đơn trên trang: có tracking+hãng / thiếu / không có trong Sheet / Payment Processing.
2. Chia **lô** tối đa `SO_DON_MOI_LO` (50) đơn.
3. Mỗi lô: bỏ tick hết → tick các đơn của lô → Update progress → Complete order → hộp thoại "Complete N orders".
4. **Đối chiếu từng dòng hộp thoại** theo mã đơn (thuộc tính `name=`): tên người mua / thành phố+bang hoặc dòng ship-to / tổng tiền. **Lệch là dừng, KHÔNG bấm, để nguyên hộp thoại** cho người dùng xem.
5. Điền theo **3 pha** (hãng → tracking → kiểm tra lại), mỗi pha chờ trang yên 1 lần (`choTrangYen`), đọc lại toàn bộ ô, chờ nút `Complete orders` mở khoá rồi mới bấm.
6. Bấm xong mà hộp thoại không đóng → ném `GUI_LOI_MSG`, đóng hộp thoại, dừng cả lượt.

Cột ORDER CODE trong Sheet có thể gộp nhiều đơn ("111…, 222…"): `tachMaDon` tách id (≥8 chữ số, có thể có 1 chữ cái đuôi). So tên dự phòng chỉ chấp nhận mã Sheet = id Etsy + tối đa 1 chữ cái (`maDonGoc`).

## 3. Lý do cho các cách làm quan trọng

- **Hàng loạt thay vì từng đơn**: nhanh hơn nhiều; an toàn nhờ đối chiếu mã đơn/tên/địa chỉ/tổng tiền trước khi bấm.
- **Chỉ bắn sự kiện `input`** khi nhập ô trong hộp thoại hàng loạt (`SU_KIEN_NHAP_O_HANG_LOAT`): thử thực tế trên Etsy thật thấy đủ, ít sự kiện hơn → ít treo tab. Giao diện chọn chế độ đã bỏ (v3.31).
- **`choTrangYen()` thích ứng** thay vì sleep cố định: chờ tối thiểu 0,4 s rồi đến khi `requestAnimationFrame` ổn (<50 ms hai lần, tối đa 4 s). Tránh "Page Unresponsive" mà vẫn nhanh khi trang nhẹ.
- **Earnings qua API + kiểm tra**: nhanh hơn mở từng đơn; mỗi phản hồi phải thoả `total == buyer_paid.total_paid + fees_and_credits.total` (đơn đơn giản). Không bước "mở đơn đầu" nữa (v3.20). Shop id lấy từ `performance.getEntriesByType('resource')` hoặc đường dẫn ảnh etsystatic.
- **Giải mã thực thể HTML + chuẩn hoá dấu nháy cong** khi so tên/địa chỉ (`giaiMaThucThe`, `chuanHoaChu`, v3.35): hộp thoại Etsy hiện tên bị mã hoá đôi (`O&#39;Brien`).
- **Đơn nước ngoài** hiển thị "City, Country" thay vì bang → so với dòng ship-to hoặc chỉ so thành phố (v3.24).
- **Tải Sheet thử 3 lần** 30/45/60 s, xen kẽ có/không cookie Google (v3.37): cookie nhiều tài khoản có thể làm Google chuyển hướng chậm; 401/403 thử lại ẩn danh; 4xx khác không thử lại.
- **Bảng quy đổi màu `BI_DANH_MAU`** viết cứng trong code, dùng chung mọi shop; `apDungMauDon` cho phép alias áp cả màu đơn (true hoặc danh sách khoá, vd Toddler chỉ `violet`).
- **Bảng cảnh báo dùng chung** `hienBangDong({id, tieuDe, mauDau, goiY, dong})`; các wrapper nối chuỗi qua `hienCacBangSauKhiQuet` / `hienCacBangEarnings`.
- **Kiểm tra giao diện trước khi chạy** (v3.37 của phiên khác): chữ giao diện gom vào `CHU_GIAO_DIEN`; báo rõ nếu Etsy đổi giao diện hoặc không ở tiếng Anh. Khung đơn dự phòng khi mất `.panel-body-row`.

## 4. Các lần Etsy đổi/khác giao diện và cách đã sửa

| Hiện tượng | Cách sửa |
|---|---|
| Menu tên người mua (`[data-dropdown-target]` đầu tiên) che mất menu Update progress thật | Tìm trong **mọi** dropdown của dòng (v3.23) |
| Nút "Get Help" bị bấm nhầm khi đóng chi tiết đơn | Chọn nút Close gần tab "Earnings" nhất (v3.17.1) |
| Không thấy nút Update progress trên thanh công cụ sau khi tick 27 đơn (timeout) | Mở rộng bộ tìm, chờ 15 s, log chẩn đoán, bỏ tick khi lỗi (v3.32). **Nguyên nhân gốc chưa xác nhận** |
| Danh sách hãng vận chuyển khác nhau theo từng tài khoản; "Other" mới hiện ô `carrierName-<id>` | Chọn theo tên; nếu không có thì chọn Other rồi điền ô tên hãng |
| Đơn Payment Processing không hoàn tất được | Bỏ qua, báo "Mã đơn - Payment Processing" (v3.17) |
| Ghi chú đơn dùng `[data-tooltip="Buyer note"/"Private note"]`, chữ ở `.flag-body` kế bên | Đọc và nối vào Personalization, xuống dòng thật; clipboard bọc nháy kép (v3.21) |

Chọn đơn bằng `clg-checkbox name=<orderId>` (thuộc tính `checked`); thanh hàng loạt là `clg-chip-button` "Update progress" trong `clg-menu` (thuộc tính `open`) với các `clg-action-list-item`; hộp thoại là `.wt-overlay__modal`, mỗi đơn một `.wt-panel`.

## 5. Hướng đã thử rồi bỏ

- **Bỏ hẳn độ trễ nhập ô** (yêu cầu tốc độ): tab treo "Page Unresponsive" → quay lại 0,4 s + lô nhỏ (v3.26), sau đó nâng lô 50 nhờ `choTrangYen` (v3.27).
- **Bắn đủ chuỗi sự kiện nhập** (input/change/blur…): thử các chế độ, "chỉ input" chạy được trên Etsy thật → bỏ giao diện chọn (v3.30, v3.31).
- **Sửa bảng màu trên panel** → chuyển hẳn sang sửa trực tiếp trong code (bảng viết cứng, comment ở đầu `BI_DANH_MAU`).
- **Điền tracking qua API nội bộ Etsy**: đã phân tích rủi ro chính sách, không làm; vẫn thao tác qua giao diện như người dùng.
- **Tăng tốc bằng cách bỏ kiểm tra/đối chiếu**: không làm, ưu tiên đúng đơn hơn tốc độ.

## 6. Yêu cầu và thói quen của người dùng

- Làm việc bằng **tiếng Việt**. Câu "chỉ trả lời" / "chưa sửa code vội" = chỉ trả lời, không sửa. "Nếu cần thêm gì hãy hỏi trước" = hỏi bằng AskUserQuestion rồi mới làm.
- **Quy trình (đã cho phép lâu dài)**: sửa → test → commit → push nhánh phiên → tạo PR → **squash-merge vào `main` luôn**, không hỏi. Sau đó báo link file trên `main` (`https://github.com/tempohie-spec/etsy/blob/main/etsy-order-earnings.user.js`, `README.md`) và nhắc **bấm "⟳ Cập nhật" (hoặc nút vàng ⬆) ở từng shop rồi F5**.
- **Đánh số `@version`**: luôn tăng mỗi lần (giữ nguyên thì Violentmonkey không nhận bản mới). Chỉ sửa bảng màu → tăng số phụ (`3.9` → `3.9.1`), README ghi "chỉ đổi màu". Có thay đổi chức năng → tăng `3.10`, `4.0`... **Không** dùng hậu tố chữ (`3.9a`). Panel hiển thị đủ `@version`.
- **README**: mỗi phiên bản thêm một mục tiếng Việt, mới nhất ở đầu/cuối theo mạch hiện có; nêu rõ phần nào đã thử giả lập, phần nào chưa thử trên Etsy thật.
- **Repo PUBLIC**: không ghi tên shop/account Etsy thật (dùng `Shop A`, `Shop B`), không token/API key/ID Google Sheet/Apps Script/email cá nhân. Tên shop thật chỉ nhập qua giao diện script (lưu trong kho riêng của Violentmonkey).
- Sau mỗi lần push, **trả lời kèm link GitHub của file đã đổi** (quy ước trong `CLAUDE.md`).
- Dùng `gh api` REST (GraphQL/`gh pr` bị chặn): tạo PR `gh api repos/tempohie-spec/etsy/pulls -X POST ...`, merge `gh api repos/tempohie-spec/etsy/pulls/<n>/merge -X PUT -f merge_method=squash`. Sau merge: `git fetch origin main && git checkout -B <nhánh phiên> origin/main` rồi `git push --force-with-lease -u origin <nhánh phiên>`. Hook Stop báo "N unpushed commits" thường chỉ là commit đã merge, xử lý bằng lệnh push trên.
- Commit kết thúc bằng dòng `Co-Authored-By` và `Claude-Session`; mô tả PR kết thúc bằng dòng "Generated with Claude Code" + link phiên.

## 7. Cách chạy test và trang giả lập

Không có test trong repo; bộ test nằm ở thư mục tạm của phiên (mất khi dọn dẹp) nên **cần dựng lại**:

1. `npm i jsdom` trong một thư mục tạm riêng (ngoài repo).
2. Mỗi test: đọc nguyên file `.user.js` thành chuỗi, tạo `new JSDOM(html, { url: 'https://www.etsy.com/your/orders/sold', runScripts: 'outside-only', pretendToBeVisual: true })`, gán stub `GM_getValue/GM_setValue/GM_setClipboard/GM_xmlhttpRequest/GM_info`, `window.XLSX = {}`, `Element.prototype.scrollIntoView = () => {}`, rồi `window.eval(src)`.
3. Dựng DOM giả đúng cấu trúc ở mục 4: `clg-checkbox`, `clg-menu` + `clg-chip-button`, `clg-action-list-item`, hộp thoại `.wt-overlay__modal` với `select[name="carrierNameSelect-<id>"]` / `clg-text-input[name="trackingCode-<id>"]`. `GM_xmlhttpRequest` trả CSV giả (cột `ORDER CODE, FULL NAME, TRACKING, DVVC`).
4. Các nhóm đã từng có: hàng loạt (10 ca: khớp/lệch tên/không có tracking/Payment Processing/đơn nước ngoài/Complete không đóng...), tải Sheet thử lại (6 ca), nút Update progress chậm mở khoá (5 ca), tách ORDER CODE gộp, trùng địa chỉ, Earnings bất thường/mã sai (5 ca), thực thể HTML (O'Brien), copy mã đơn (11 ca).
5. Chromium + Playwright có sẵn trong môi trường cloud (`require('playwright')`) nếu cần chụp màn hình trang giả lập; dùng `deviceScaleFactor: 2` cho ảnh người dùng xem.
6. Kiểm tra cú pháp nhanh: `node --check etsy-order-earnings.user.js`.

**Giới hạn**: mọi thứ phụ thuộc DOM Etsy chỉ được kiểm chứng trên trang giả lập, trừ những gì người dùng xác nhận trên Etsy thật (hàng loạt với "chỉ input" chạy được; Earnings API "đúng toàn bộ các đơn").

## 8. Lỗi / việc còn dở

- **Không tìm thấy nút Update progress** sau khi tick nhiều đơn (ca 27 đơn): chưa rõ nguyên nhân. Nếu tái diễn, xin người dùng gửi HTML thanh công cụ + dòng log chẩn đoán.
- **Tải Sheet timeout** (v3.37): chưa biết do Google chậm hay proxy/VPN không áp cho tiện ích. Nếu còn lỗi: nhờ mở link xuất CSV trong tab trình duyệt để bấm giờ. Hướng dự phòng (chưa làm): lưu bản Sheet tải thành công gần nhất, dùng khi lỗi kèm cảnh báo "dữ liệu cũ".
- **Số phiên bản**: v3.37 đã bị hai phiên dùng (tải Sheet #165 và nhịp/kiểm tra giao diện #166); phiên khác đã đổi lên v3.38 (#167). Lần tới tăng từ 3.38, kiểm tra `@version` trên `main` trước khi sửa.
- Nhiều phiên cùng sửa một file: luôn `git fetch` và rebase/merge từ `main` trước khi sửa, đọc lại `@version` và README để tránh trùng số.
- Bảng màu `BI_DANH_MAU` luôn có thể cần thêm alias mới theo từng đợt hàng; ghi chú ví dụ gần nhất: Gildan (`ivory/natural`, `moss`, `pepper`, `forest`), Comfort Youth `navy`, Bella `blossom/chambray`, Toddler `violet`.
