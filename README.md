# Etsy Auto — Lấy tiêu đề, tag & tải ảnh full size

Userscript (Violentmonkey / Tampermonkey) cho trang Etsy.

- File script: [`etsy-auto.user.js`](etsy-auto.user.js)
- Cài đặt: mở Violentmonkey → **Create a new script** → dán toàn bộ nội dung file → **Save**.

## Chức năng

| Nút / Phím tắt | Việc làm |
|---|---|
| `Alt + G` | Lấy tiêu đề + tag + ô cá nhân hoá vào Clipboard **và** tải toàn bộ ảnh full size của listing |
| `Alt + C` | Chỉ lấy tiêu đề + tag + ô cá nhân hoá (không tải ảnh) |
| `Alt + X` | 🤖 **Claude Desktop viết lại tiêu đề** (trang listing nguồn): mở app Claude Desktop kèm ảnh + tiêu đề gốc; `Alt + Shift + X` = *Dùng tiêu đề đã copy* (xem mục v9.76–v9.79) |
| `Alt + V` | Dán tiêu đề + tag, tạo ô cá nhân hoá, bấm tab **Photo & Video**, rồi **tự upload luôn ảnh** của listing nguồn (xem mục dưới) — không còn nút/phím tắt upload riêng |
| 🎨 Copy / Dán variations, 💲 Chỉ điền giá | Chép khối Variations (tên, option, giá, Visible) sang listing mới (xem mục Variations bên dưới) |
| 📐 Ảnh bảng size | Quản lý danh sách ảnh bảng size của riêng bạn, tự thêm vào **sau cùng** mỗi lần upload (xem mục dưới) |

Giao diện nổi có thể thu nhỏ thành biểu tượng tròn "Listing" và kéo thả tự do; vị trí được nhớ lại
qua `localStorage`. Số phiên bản hiện ngay trên card, kể cả khi thu nhỏ.

**Chỉ hiện trên 3 dạng trang** (trang khác trên etsy.com — trang chủ, giỏ hàng, tin nhắn... — script
không làm gì cả):
- `www.etsy.com/search` — trang tìm kiếm/lưới sản phẩm
- `www.etsy.com/listing/...` — trang chi tiết 1 listing (nguồn cho `Alt+G`/`Alt+X`; `Alt+C` = 💻 Claude Code)
- `www.etsy.com/your/shops/me/listing-editor` — trang tạo/sửa listing (đích cho `Alt+V`)

## Lấy tag qua Etsy Open API (v6.1)

Trang listing của Etsy **không chứa tag trong HTML** — Etsy đã bỏ hiển thị tag công khai từ lâu.
Kiểm chứng: không một tag nào của listing xuất hiện trong `outerHTML` của trang. Ba thứ dễ bị
nhầm là tag nhưng không phải:

- `click_queries` trong `Listzilla_ApiSpecs_Tags_Landing` — là **truy vấn tìm kiếm** dẫn tới click,
  không phải tag người bán đặt.
- Khối đó khi tải xong hiển thị "related searches", vẫn không phải tag.
- JSON-LD chỉ có `name`, `description`, `image`, `category`, `brand`, `offers`, `material`.

Tag hiển thị trên màn hình là do tiện ích **HeyEtsy** chèn, nằm trong iframe `heyetsy.com` khác
domain nên userscript không đọc được — đó là lý do bản cũ phải bấm nút Copy rồi đọc clipboard.

Cách chính thống duy nhất là **Etsy Open API v3**:

```
GET https://openapi.etsy.com/v3/application/listings/{listing_id}
Header: x-api-key: <keystring>
```

Đây là endpoint **cấp ứng dụng**: chỉ cần API key, không cần OAuth, không cần đăng nhập, đọc được
listing của bất kỳ shop nào. Giới hạn thực tế: **5 QPS** và **5.000 request/ngày**. Lấy key tại
https://www.etsy.com/developers/register

Script lấy tag theo thứ tự ưu tiên:

| Ưu tiên | Nguồn | Điều kiện |
|---|---|---|
| 1 | Etsy Open API v3 | Đã nhập API key |
| 2 | Nút "Copy" của HeyEtsy | Chưa có key, hoặc API lỗi/hết quota |

Toast báo rõ nguồn đã dùng, ví dụ `✅ Đã lấy tiêu đề + tag [API Etsy] + cá nhân hoá!`

### Keystring, Shared secret, hay cả hai? (v6.4)

App Etsy cho 2 giá trị: **Keystring** và **Shared secret**. Tài liệu bảo chỉ cần Keystring, nhưng
một số app đòi **cả hai trong cùng một header**, nối bằng dấu hai chấm:

```
x-api-key: <keystring>:<shared secret>
```

Bằng chứng nằm ở chính 2 thông báo lỗi của Etsy khi thử từng giá trị riêng lẻ:

| Gửi | Etsy trả lời | Nghĩa là |
|---|---|---|
| Chỉ Keystring | `Shared secret is required in x-api-key header` | header còn thiếu nửa sau |
| Chỉ Shared secret | `API key not found or not active, or incorrect shared secret for API key` | Etsy đọc nó như một API key nên không tìm thấy |

Không đoán trước được app nào cần dạng nào, nên script lưu cả 2 giá trị rồi **thử lần lượt 4 tổ hợp**
theo thứ tự:

```
Keystring:Shared secret → Keystring → Shared secret → Shared secret:Keystring
```

(tổ hợp cuối phòng khi dán nhầm thứ tự 2 ô). Tổ hợp nào chạy được thì ghi nhớ vào
`etsy_api_uu_tien` để lần sau gọi thẳng — chỉ tốn đúng 1 request.

Console cho biết đang dùng tổ hợp nào: `[Etsy Auto] API OK bằng Keystring:Shared secret`

### Nút 📊 Xem dữ liệu API (v6.5, xoá ở v8.1)

Từng gọi `getListing` cho listing đang mở rồi in nguyên văn phản hồi ra Console, để biết tận mắt
app đọc được những trường nào (Etsy khoá bớt một số trường tuỳ loại app). Đây là công cụ debug lúc
làm rõ khả năng của API (mục trên) — sau khi đã xác định xong bộ trường khả dụng, nút này không còn
tác dụng gì trong vận hành hàng ngày nên đã bỏ khỏi giao diện để panel gọn hơn.

Bảng phân biệt rõ **`0`** với **`(API không trả về)`** — hai thứ này khác hẳn nhau khi cần biết
Etsy có công bố chỉ số đó hay không.

### Lấy được chỉ số gì? (đã kiểm chứng thực tế)

| Chỉ số | Nguồn | Kết quả |
|---|---|---|
| 👁️ **Lượt xem listing** | API — `views` | ✅ **Có**, số thật |
| ❤️ **Lượt thích listing** | API — `num_favorers` | ✅ **Có**, số chính xác |
| 🛒 **Lượt bán listing** | — | ❌ **Không có ở bất kỳ đâu** |
| 🏪 Tổng đơn của shop | API — `shop.transaction_sold_count` | ✅ Có |
| 🏪 Người theo dõi shop | API — `shop.num_favorers` | ✅ Có |
| 🏪 Đánh giá shop | API — `shop.review_average` / `review_count` | ✅ Có |
| 🏪 Số listing đang bán | API — `shop.listing_active_count` | ✅ Có |

Phản hồi `getListing` kèm sẵn object `shop`, nên các chỉ số cấp shop lấy được **trong cùng một
request**, không cần gọi `getShop` riêng.

**Về lượt bán của từng listing:** Etsy không có trường này — không trong API, không trong HTML
trang, và **không có trường ẩn nào**. Đường duy nhất cho số chính xác là `getShopReceipts` rồi tự
đếm, mà nó cần **OAuth** và chỉ đọc được đơn của **chính shop bạn**.

### HeyEtsy ước lượng lượt bán bằng cách nào?

Không phải bằng trường ẩn — họ **không đọc được gì hơn**. Cách làm là chụp dữ liệu theo thời gian
rồi lấy hiệu số:

| Trường | Theo dõi qua thời gian cho ra |
|---|---|
| `quantity` | Giảm bao nhiêu = bán bấy nhiêu (999 → 996 tức bán 3 cái) |
| `views` | Chênh lệch = lượt xem/ngày → chính là "Views 7 (Avg)" của HeyEtsy |
| `shop.transaction_sold_count` | Chênh lệch = số đơn cả shop trong kỳ |
| `num_favorers` | Tốc độ tăng lượt thích |

Họ có server quét hàng loạt listing liên tục và tích luỹ nhiều tháng. Badge "7+ Sold" là suy ra từ
đó, không phải số Etsy công bố.

Điểm yếu của cách này: nếu người bán nạp thêm hàng (`quantity` tăng trở lại) thì phép trừ sai, nên
con số chỉ là ước lượng.

### Card thống kê tự hiện (v6.8)

Mở bất kỳ trang listing nào, một card tím tự hiện ở góc trái — kéo thả được, vị trí được nhớ:

```
┌──────────────────────────────┐
│ 📊 Thống kê listing        × │
├──────────────────────────────┤
│ 👁️ Lượt xem     397  14.2/ngày│
│ ❤️ Yêu thích     27  6.8% xem │
│ 📝 Review         7  đơn thật │
│ 🛒 Ước tính bán  24 – 70      │
│                720–2.099 USD  │
│ 📅 Tạo lúc  17/07/2026 28 ngày│
│ 🔄 Sửa lúc  11/08/2026  6 ngày│
│ 📦 Còn lại      999  29.99 USD│
└──────────────────────────────┘
```

Các chỉ số suy ra:

| Chỉ số | Công thức |
|---|---|
| Lượt xem/ngày | `views ÷ số ngày kể từ khi tạo` |
| % yêu thích | `num_favorers ÷ views × 100` |
| Ước tính bán | `review ÷ 0.30` đến `review ÷ 0.10` |
| Ước tính doanh thu | khoảng lượt bán × giá |

**Vì sao là một khoảng chứ không phải một số?** Thực tế chỉ 10–30% người mua để lại đánh giá, và
tỷ lệ đó thay đổi theo ngành hàng, theo shop. Quy về một số duy nhất sẽ tạo cảm giác chính xác giả
tạo. 7 review nghĩa là "gần như chắc chắn đã bán trong khoảng 24–70 cái", không phải "đã bán 35".

Listing chưa có review nào thì ghi `chưa đủ dữ liệu` thay vì đoán bừa.

Nút **📊 Tự hiện: BẬT/TẮT** trong panel để tắt hẳn nếu không muốn tốn quota (mỗi lần mở listing
tốn 2 request: 1 cho listing, 1 cho review). Nút **📊 Thống kê listing** để gọi lại thủ công.

Lần tự chạy không bung toast đỏ khi chưa nhập khoá hoặc API tạm lỗi — vì bạn đâu có chủ động yêu
cầu gì; lỗi chỉ ghi vào Console.

### Thẻ mini trên lưới sản phẩm (v6.9)

Mọi trang có lưới listing — tìm kiếm, shop, danh mục, gợi ý cuối trang listing — đều được gắn thẻ
tím nhỏ vào **từng sản phẩm**:

```
👁️ 397        14.2/ngày
❤️ 27              6.8%
📅 28 ngày   🔄 6 ngày
🛒 rê chuột để ước tính bán
```

Rê chuột giữ **0,4 giây** vào thẻ thì dòng cuối mới gọi API và đổi thành:

```
🛒 24 – 70 (7 review) · 720–2.099 USD
```

**Chi phí request** — đã đo bằng mô phỏng:

| Tình huống | Request |
|---|---|
| Trang tìm kiếm 48 sản phẩm | **1** |
| Mở lại đúng trang đó | **0** (cache 24h) |
| Trang sau, trùng 24 sản phẩm | **1** (chỉ gọi 24 id mới) |
| Trang 250 sản phẩm | **3** (chia lô 100) |
| Lướt 50 trang tìm kiếm | ~50 = **1%** quota ngày |

Ba cơ chế giữ chi phí thấp:

1. **Endpoint gộp** `listings/batch?listing_ids=...` nhận tối đa 100 id trong 1 request — 48 sản
   phẩm tốn đúng 1 request thay vì 48.
2. **Bộ nhớ đệm 24 giờ** theo `listing_id`, lưu bằng `GM_setValue`. Cuộn qua cuộn lại, quay về
   trang trước, mở lại listing đã xem đều không gọi lại API. Mục quá hạn tự bị dọn.
3. **Ước tính bán chỉ gọi khi rê chuột.** Endpoint review không gộp được (mỗi listing 1 request),
   nên chỉ trả tiền cho sản phẩm bạn thực sự quan tâm. Kết quả cũng được cache.

Etsy nạp thêm thẻ khi cuộn hoặc chuyển trang bằng AJAX, nên script dùng `MutationObserver` để gắn
tiếp — gom thay đổi lại rồi quét một lần sau 600ms, không gọi API liên tục.

Nếu một lô thất bại thì dừng luôn các lô sau, tránh nướng quota vào lỗi lặp lại.

Nút **📊 Tự hiện: BẬT/TẮT** điều khiển cả card lớn lẫn thẻ mini.

## Tự giới hạn theo hạn mức Etsy — 5 QPS / 5.000 ngày (v7.0)

Hạn mức thật của Etsy là **5 request/giây** và **5.000 request/ngày**.

**Vì sao phải tự giới hạn thay vì cứ gọi rồi để Etsy chặn:** vượt 5 QPS thì Etsy trả `429`,
request đó **mất không** — vẫn tính vào hạn mức ngày mà không lấy được dữ liệu gì. Càng gọi dồn
càng lãng phí.

**Rủi ro lớn nhất là nhiều tab.** Mở 5 tab Etsy cùng lúc thì mỗi tab tự bắn request của nó, cộng
lại vượt 5 QPS ngay. Nên mốc thời gian gọi cuối và bộ đếm ngày đều lưu bằng `GM_setValue` — đây là
kho dùng chung giữa mọi tab của cùng một script, nên các tab **tự điều phối lẫn nhau**.

Cách làm:

| Cơ chế | Chi tiết |
|---|---|
| Hàng đợi | Mọi request xếp hàng chạy lần lượt, cách nhau ≥ 250ms (4 QPS, chừa biên an toàn) |
| Bộ đếm ngày | Đủ 5.000 thì chặn tại chỗ, không gửi đi nữa |
| Gặp 429 | Chờ 3 giây rồi thử lại đúng 1 lần |
| Lỗi | Không làm đứt hàng đợi — request sau vẫn chạy |

Đã kiểm chứng bằng mô phỏng 20 request bắn đồng thời:

```
20 request đồng thời → xong trong 4.8s
Nhiều nhất trong 1 giây bất kỳ: 4 request (giới hạn Etsy: 5) → ✅ KHÔNG vi phạm
```

Panel có đồng hồ hạn mức, đổi màu khi sắp hết:

```
API hôm nay: 127/5.000 · còn 4.873
```

### Số review — cận dưới chắc chắn của lượt bán

Mỗi review ứng với một đơn hàng thật, nên số review là **cận dưới** đáng tin của lượt bán (thực tế
chỉ khoảng 10–30% người mua để lại đánh giá). Nút 📊 gọi thêm:

```
GET /v3/application/listings/{listing_id}/reviews?limit=1   →   { count: N, results: [...] }
```

`limit=1` để payload nhỏ, chỉ cần lấy `count`. Endpoint này thất bại thì bỏ qua, không làm hỏng
phần còn lại của nút.

### Nhập khoá

Bấm nút **🔑** ở cuối panel → nhập Keystring (bước 1) → nhập Shared secret (bước 2). Có thể để
trống một trong hai. Nhập xong script gọi ngay endpoint `openapi-ping` để kiểm tra và báo kết quả
luôn, không phải đợi tới lúc lấy tag mới biết khoá hỏng.

Nhãn trên nút cho biết đang có khoá hay chưa. Xoá cả hai giá trị là quay về dùng nút Copy.

> ⚠️ **Không bao giờ ghi khoá vào file script.** Repo này public — khoá ghi trong code là ai cũng
> đọc được và dùng hết quota của bạn. Shared secret còn nhạy cảm hơn Keystring. Cả hai được lưu
> bằng `GM_setValue`, tức nằm trong Violentmonkey trên máy bạn, không đi kèm file khi chia sẻ.

## Logic tải ảnh (v5.0)

Trước đây script quét regex trên **toàn bộ HTML của trang**, nên hay dính ảnh không thuộc listing (ảnh gợi ý, ảnh shop khác) và phải "bỏ bớt ảnh cuối" cho hên xui.

Bây giờ:

1. Tìm khối `data-carousel-pagination-list` (danh sách thumbnail của listing) trong DOM.
   - Thử lần lượt `[data-carousel-pagination-list]`, `ul[data-carousel-pagination-list]`,
     `[data-carousel-pagination-list-container]`, `.carousel-pagination-list`.
   - Dự phòng cuối: quét mọi phần tử tìm thuộc tính có tên chứa `carousel-pagination-list`.
2. Trong khối đó, bắt mọi link `https://i.etsystatic.com/.../il_75x75.<id>_xxxx.jpg` — lấy cả từ
   `src`, `data-src`, `srcset`, `style="background-image:url(...)"`.
3. Đổi `75x75` → `fullxfull`, giữ nguyên phần còn lại của URL, loại trùng, giữ đúng thứ tự thumbnail.
4. Tải **từng ảnh một** (không nén zip), tên file: `<tiêu đề listing> - 01.jpg`, `... - 02.jpg`, …

Nếu **không** tìm thấy khối carousel, script quay về chế độ quét cả trang như cũ (có bỏ 1 ảnh cuối,
bật/tắt bằng hằng số `BO_ANH_CUOI_KHI_QUET_CA_TRANG`) và hiện cảnh báo màu vàng.

### Tự bỏ qua ảnh bảng size khi tải xuống (v8.2)

Cùng điều kiện nhận diện `laAnhBangSize()` dùng để tự bỏ tick sẵn ở bảng chọn ảnh upload (mục dưới)
giờ áp dụng luôn cho `Alt+G` (tải ảnh xuống máy): ảnh có `alt` khớp `size chart`, `sizing chart`,
`size guide`, `sizing guide`, `measurement`, hoặc từ `chart` đứng riêng — bị **loại thẳng khỏi danh
sách tải**, không tạo ra file trên máy. Khác với bảng chọn ảnh upload (chỉ bỏ tick, người dùng tick
lại được), tải xuống không có bước chọn lại nên loại hẳn thay vì để tuỳ chọn.

Toast báo rõ đã bỏ qua bao nhiêu ảnh: `⏳ Đang tải 5 ảnh (từng file riêng) (đã bỏ qua 2 ảnh bảng
size)...`. Ở chế độ dự phòng (quét cả trang, không có `alt` theo từng ảnh) thì không lọc được gì —
việc lọc chỉ có tác dụng khi tìm thấy khối carousel.

## Tự upload ảnh nguồn lên trang chỉnh sửa — gộp vào `Alt + V` (v7.4, gộp ở v8.1)

Thay vì tải 10 file xuống máy rồi mở hộp thoại chọn file của hệ điều hành, script giữ luôn danh sách
ảnh của listing nguồn và tự đẩy vào ô upload của Etsy.

**Chi phí: 0 request API Etsy.** Ảnh lấy thẳng từ CDN `i.etsystatic.com` bằng `GM_xmlhttpRequest`,
không đụng tới hạn mức 5 QPS / 5.000 request mỗi ngày. Chỉ tốn băng thông tải ảnh.

### Luồng chạy

1. **Trang nguồn** — `Alt+G` *hoặc* `Alt+X` (trước v9.89 là `Alt+C`) đều đóng danh sách ảnh vào **gói Clipboard**, cùng chỗ với
   tiêu đề và tag (xem mục dưới). Không cần lưu file xuống đĩa.
2. **Trang chỉnh sửa** — `Alt+V` dán tiêu đề/tag/cá nhân hoá, bấm tab *Photos & video*, rồi
   (nếu gói Clipboard có ảnh) **tự mở luôn** bảng chọn ảnh có thumbnail (dùng `il_180x135` cho nhẹ,
   không tải ảnh gốc vài MB) — không cần bấm gì thêm.
3. Ảnh nghi là **bảng size** bị **bỏ tick sẵn** — nhận diện qua `alt`:
   `size chart`, `sizing chart`, `size guide`, `sizing guide`, `measurement`, hoặc từ `chart` đứng
   riêng (`\bchart\b`, nên `Charter` không bị dính). Đây chỉ là gợi ý — tick lại được.
4. **Sắp xếp thứ tự ngay trong bảng chọn:** ảnh đã chọn hiện trước, đánh số `#1, #2...` theo đúng
   thứ tự sẽ upload; ảnh chưa chọn hiện sau, không đánh số. Hai cách đổi thứ tự, dùng song song:
   nút `◀`/`▶` để đổi chỗ với ảnh liền kề (v9.5), hoặc **kéo-thả trực tiếp** ảnh đã chọn tới vị trí
   mong muốn (v9.6) — ảnh được thả sẽ chèn vào ngay trước ảnh đích. Tick vào 1 ảnh sẽ thêm nó vào
   **cuối** danh sách đã chọn; bỏ tick thì rút nó ra, các ảnh còn lại giữ nguyên thứ tự tương đối.
   Vì listing đích lúc này gần như trống, thứ tự chọn ở đây chính là thứ tự cuối cùng trên Etsy —
   không cần sắp xếp lại sau khi upload.
5. Bảng chọn tự chặn khi tổng số ảnh vượt chỗ trống còn lại (nút *Bắt đầu upload* mờ đi).
6. Script tải bytes ảnh sản phẩm **trước** (song song, xem mục dưới), rồi tới ảnh trong **thư viện
   ảnh bảng size** của bạn nếu có (mục ngay dưới đây) → tạo `File` cho từng ảnh, ghép **đúng thứ tự
   sản phẩm trước – bảng size sau** → nhồi vào `<input type="file">` bằng `DataTransfer` theo
   **từng lô nhỏ** (xem mục dưới) rồi bắn `input` + `change`. Trình duyệt coi đây y hệt như vừa
   chọn file bằng tay.
7. Chờ Etsy xử lý xong (tối đa 180s mỗi lô). Ảnh mới nằm ở **cuối** lưới — script **không tự đưa lên
   đầu được** (xem mục dưới), nên nếu listing đã có sẵn ảnh, bạn cần tự kéo tay trước khi lưu.
8. Nếu listing đang **trống ảnh** (`soAnhCu = 0`, ảnh mới nghiễm nhiên đã ở đúng vị trí đầu — kể cả
   ảnh bảng size ở cuối cùng), có thêm tuỳ chọn: bấm hộ **Publish copy with changes** (mặc định,
   tự bấm xuyên suốt các hộp thoại xác nhận thật của Etsy — xem mục dưới) hoặc **dừng lại, tự bấm
   lưu**. Khi listing đã có ảnh sẵn, bảng chọn chỉ cho *dừng lại* — tự động đăng lúc ảnh còn sai
   thứ tự không có ý nghĩa gì.

### Nhồi ảnh theo từng lô nhỏ + phát hiện lỗi upload THẬT của Etsy (v9.7)

Log thực tế: nhồi 8 ảnh cùng lúc vào ô upload, ảnh xem trước (thumbnail) vẫn hiện bình thường trên
cả 8 ô, nhưng Console lại có 4 dòng `POST .../api/v3/ajax/shop/{id}/listings/images 400 (Bad
Request)` và Etsy tự bung toast đỏ **"File not uploaded"**.

Nguyên nhân: ảnh xem trước là một **Blob URL trình duyệt tự vẽ ngay lập tức** từ chính `File` object
mình đưa vào `<input>` — hoàn toàn không cần đợi Etsy thật sự nhận được file ở backend. `<input>`
chỉ là nơi *trình duyệt* giữ danh sách file đã chọn; việc thật sự tải file đó lên server là **do
chính JavaScript của Etsy tự làm**, POST tới API `listings/images` của họ, sau khi đọc thấy sự kiện
`change`. Vì vậy bước `choEtsyXuLyAnh()` cũ (chỉ kiểm tra `<img>` xem trước đã xuất hiện chưa) đang
đo nhầm tín hiệu: nó xác nhận trình duyệt đã vẽ preview, chứ không xác nhận Etsy đã thật sự nhận
xong file — nên script tưởng nhầm là xong hết, trong khi một số ảnh đã bị backend của Etsy từ chối
(400) mà không hề hay biết.

Hai thay đổi:

1. **Nhồi theo lô nhỏ** (`KICH_THUOC_LO_UPLOAD` ảnh/lô — ban đầu 3, đổi thành **5** ở v9.13) thay vì
   nhồi hết 1 lần — nghi ngờ nhồi quá nhiều file cùng lúc làm quá tải backend upload của Etsy. Mỗi lô
   đợi Etsy xử lý xong mới nhồi lô tiếp theo.
2. **`timThongBaoLoiUploadEtsy()`** — quét các phần tử `[role="alert"]`, `[role="status"]`,
   `[aria-live]`, hoặc class/`data-clg-id` chứa "toast", tìm chữ khớp `not uploaded` / `upload
   failed` / `couldn't upload`. Đây là tín hiệu **đáng tin hơn hẳn** ảnh xem trước, vì nó là chính
   Etsy tự báo lỗi thật. Thấy tín hiệu này giữa chừng, script **dừng ngay lô đang chạy**, không
   nhồi tiếp các lô sau, và báo rõ trong toast Etsy nói gì — thay vì lặng lẽ báo "xong" trong khi
   một phần ảnh chưa thật sự lên được.

Nếu 1 lô lỗi giữa chừng, toast cuối cùng báo rõ đã upload được bao nhiêu/tổng số, và bạn tự upload
nốt phần còn thiếu — không đoán bừa là mọi ảnh đều ổn.

### Tự thử lại khi Etsy báo lỗi 500, mở rộng nhận diện toast (v9.8)

Sau v9.7, log thực tế cho thấy lỗi **vẫn xảy ra** nhưng đổi dạng: lần này là
`POST .../listings/images 500 (Internal Server Error)` — **lỗi phía server Etsy**, không phải lỗi
dữ liệu gửi lên sai như 400 trước đó — kèm toast **"Hm, we're having trouble uploading those files.
Try again..."**. Toast này dùng chữ khác hẳn "File not uploaded" nên lọt qua `timThongBaoLoiUploadEtsy()`
của v9.7 — script không phát hiện được, cứ đợi hết `THOI_HAN_CHO_ETSY_XU_LY_ANH` (180s) mới báo lỗi.

Bằng chứng quan trọng từ người dùng: **upload ảnh trực tiếp từ máy tính (chọn file qua hộp thoại hệ
điều hành) thì nhanh, không lỗi** — loại trừ được khả năng do mạng/CDN hay do bản thân file quá
nặng/sai định dạng. Kết hợp với việc chính Etsy tự nhắn **"Try again"** trong toast lỗi 500 (khác
hẳn giọng điệu của lỗi 400 "Bad Request" — vốn thường là lỗi cố định, thử lại cũng vô ích), hướng xử
lý hợp lý nhất là: **coi đây là lỗi tạm thời phía Etsy, tự động thử lại** thay vì cố tìm nguyên nhân
sâu hơn ở phía dữ liệu gửi lên (vì bằng chứng đã chỉ ra dữ liệu không phải vấn đề).

Hai thay đổi:

1. `timThongBaoLoiUploadEtsy()` nhận thêm mẫu `trouble uploading` (khớp cả câu "we're having
   trouble uploading those files").
2. Mỗi lô giờ **tự thử lại tối đa 2 lần** (`SO_LAN_THU_LAI_LO = 2`, tổng 3 lần/lô) nếu gặp lỗi thật
   hoặc hết giờ — nhồi lại **đúng bộ file của lô đó** vào `<input>` (một `DataTransfer` mới, dispatch
   lại `input`/`change`, trông y hệt một lần chọn file mới với Etsy), cách nhau 3 giây. Chỉ báo lỗi
   dừng hẳn khi **cả 3 lần** đều thất bại.

⚠️ **Đánh đổi:** không có cách nào chắc chắn biết liệu lần thử trước đó có ảnh nào đã thật sự lên
thành công một phần hay không (chỉ biết "lô này bị báo lỗi", không biết chính xác ảnh nào trong lô).
Nếu có, thử lại nguyên lô có thể khiến ảnh đó **lên trùng 1 bản**. Đây là đánh đổi hợp lý: chấp nhận
khả năng dư 1-2 ảnh trùng (xoá tay rất nhanh) đổi lấy việc không phải bỏ dở giữa chừng khi Etsy chỉ
đơn thuần bị lỗi tạm thời.

Cũng thêm log kích thước từng ảnh (`console.log` dạng `Ảnh <tên>: <n> KB`) trong `taiAnhThanhFile()`
— chưa có bằng chứng cho thấy dung lượng file là nguyên nhân, nhưng nếu lỗi còn tái diễn, log này
cho dữ liệu cụ thể để kiểm tra thay vì phải đoán lại từ đầu.

### "Không tìm thấy nút Publish copy with changes" dù ảnh đã lên đủ (v9.19)

Log + ảnh chụp thực tế: toast báo `✅ Đã upload 10/10 ảnh ... ⚠️ không tìm thấy nút "Publish copy
with changes"`, nhưng lưới ảnh lúc đó **vẫn còn vài thẻ đang hiện spinner xoay** (Etsy chưa xử lý
xong hẳn) — `choEtsyXuLyAnh()` cũ chỉ kiểm tra **có `<img>` xem trước hay chưa**, mà `<img>` đó là
Blob URL trình duyệt tự vẽ ngay lập tức nên có thể xuất hiện **trước** khi Etsy hoàn tất bước xử lý
riêng của họ (thẻ vẫn phủ spinner đè lên trên). Script tưởng nhầm là đã "xong" ngay khi thấy đủ
`<img>`, tiến luôn tới bước tìm nút Publish — nhưng nút đó vẫn đang **disabled** vì Etsy chưa xử lý
xong, nên `timNutTheoNhan()` (chỉ chấp nhận nút không disabled) không tìm thấy.

Hai thay đổi:

1. `choEtsyXuLyAnh()` thêm kiểm tra **không còn spinner** trên từng thẻ ảnh mới (`dangXuLyRieng()`,
   selector rộng kiểu `[role="progressbar"]`, `[aria-busy="true"]`, `[class*="spinner" i]`... — cùng
   cách "dò rộng, không phụ thuộc 1 class cụ thể của Etsy" như `timThongBaoLoiUploadEtsy()`), và bắt
   trạng thái "xong" phải **giữ nguyên qua 2 lần kiểm tra liên tiếp** (~1s/lần) mới tin — phòng khi
   selector spinner đoán không khớp đúng markup thật của Etsy, 2 lần ổn định vẫn là một lớp bảo hiểm.
2. Bước tìm nút **"Publish copy with changes"** đầu tiên đổi từ chờ cố định 600ms rồi kiểm tra
   đúng 1 lần, sang chờ có polling tối đa 8s (`doiVaTimNutTheoNhan()`, giống 2 bước xác nhận sau
   đó) — chấp nhận việc nút có thể còn disabled thêm vài giây sau khi ảnh cuối cùng đã xử lý xong.

### Sửa lỗi "spinner rất lâu" do chính v9.19 gây ra + thêm log đo tốc độ (v9.20)

Ngay sau v9.19, người dùng báo ảnh đứng spinner **rất lâu** so với tự upload từ thư viện ảnh trên
máy. Nguyên nhân: `dangXuLyRieng()` ở v9.19 chỉ kiểm tra `querySelector()` có **tìm thấy** phần tử
spinner hay không, **không kiểm tra phần tử đó có đang thật sự hiển thị không**. Nhiều khung giao
diện (nhiều khả năng cả của Etsy) giữ sẵn phần tử spinner/progressbar trong DOM ngay cả khi đã **ẩn**
(`display:none` hoặc tương đương) — `querySelector()` vẫn "tìm thấy" nó, nên `dangXuLyRieng()` có
thể trả về `true` **mãi mãi** dù ảnh đã xử lý xong từ lâu, khiến `choEtsyXuLyAnh()` chờ hết veo
`THOI_HAN_CHO_ETSY_XU_LY_ANH` (180s) **cho mỗi lô**, rồi còn thử lại thêm `SO_LAN_THU_LAI_LO` lần
nữa — nhân lên thành vài phút "spinner" mỗi lô, đúng như người dùng mô tả.

Sửa: `dangXuLyRieng()` giờ bắt buộc kiểm tra thêm `dangHienThi()` trên chính phần tử spinner tìm
được — chỉ tính là "đang xử lý" khi spinner đó **thật sự đang hiện trên màn hình**, không chỉ đơn
thuần tồn tại trong DOM.

Nhân dịp sửa, thêm luôn **log đo tốc độ** trong `choEtsyXuLyAnh()` để tự kiểm tra được từ Console
(F12) mà không cần đoán mò:

- Mỗi ~5 giây trong lúc chờ, in 1 dòng tình trạng: số thẻ đã xuất hiện / số thẻ có ảnh xem trước /
  số thẻ còn spinner — ví dụ `... đã chờ 10s cho 5 ảnh: 5/5 thẻ xuất hiện, 5/5 có ảnh xem trước, 1
  thẻ còn spinner`. Nhìn dãy log này biết ngay đang **chờ Etsy xử lý thật** (số liệu đổi dần) hay
  **bị kẹt ở đúng 1 thẻ** (số liệu đứng yên không đổi qua nhiều lần log).
- Khi xử lý xong 1 lô, in tổng thời gian: `Etsy xử lý xong 5 ảnh sau 8.4s`.
- Nếu hết hẳn thời hạn mà vẫn chưa xong, in cảnh báo rõ số giây đã chờ.

### Log lần đầu cho thấy 2 kiểu chậm khác nhau — thêm log chi tiết phần tử spinner (v9.21)

Nhờ log v9.20, lần thử tiếp theo của người dùng cho thấy **2 kiểu chậm khác hẳn nhau**, cả hai đều
KHÔNG phải do lỗi selector "kẹt mãi mãi" của v9.19 (log số liệu có thay đổi theo thời gian, không
đứng yên):

- **Lô đầu tiên** (lưới đích đang trống — `soAnhCu = 0`): `0/5 thẻ mới xuất hiện` liên tục suốt
  **85 giây** trước khi thẻ nào hiện ra, tổng cộng **89.4s** mới xong. Khi lưới đích còn trống, Etsy
  gộp khu vực upload thành 1 ô "Drag and drop" duy nhất (xem mục "Chọn đúng ô upload" ở dưới) — nhiều
  khả năng khung `[aria-roledescription="sortable"]` chỉ được Etsy dựng lên **sau khi** ảnh đầu tiên
  đã thật sự lên xong ở backend, nên script không có gì để đếm trong lúc đó. Đây là thời gian Etsy
  xử lý + dựng lại giao diện, không phải script bị kẹt.
- **Lô sau** (lưới đã có ảnh): thẻ + ảnh xem trước hiện đủ **ngay từ giây thứ 5**, nhưng cả 5 thẻ
  vẫn báo **"còn spinner" liên tục suốt 30 giây** trước khi hết, tổng **34.4s**.

Vì chưa chắc chắn 100% "còn spinner" ở lô sau là spinner THẬT (Etsy đang xử lý thật) hay là script
bắt nhầm 1 phần tử không liên quan (selector `[class*="spinner" i]`... vốn cố tình "dò rộng" nên có
rủi ro khớp nhầm), thêm 1 log CHI TIẾT: lần đầu tiên bắt được 1 phần tử bị coi là spinner trong mỗi
lượt `choEtsyXuLyAnh()`, in thẳng chính phần tử DOM đó ra Console (`console.log(..., spinner)`) —
bấm vào để xem tag/class thật, thay vì chỉ đếm số lượng như log của v9.20. Nếu phần tử đó **không
phải** spinner thật, sẽ biết ngay để thu hẹp lại selector.

Thêm log này giúp lần báo lỗi tiếp theo (nếu spinner vẫn còn "lâu") có đủ dữ liệu để kết luận dứt
điểm: do Etsy xử lý chậm thật (không sửa được từ script), hay do script đang bắt nhầm phần tử.

### Lần thử tiếp theo: 0 thẻ ảnh xuất hiện suốt 2 lần thử liên tiếp (180s x 2) — thêm log xác nhận input nhận đủ file (v9.22)

Log kế tiếp cho thấy tình huống **nặng hơn hẳn** 2 lần trước: `choEtsyXuLyAnh()` báo
`0 thẻ đang có trên lưới` liên tục suốt **toàn bộ 180 giây**, rồi lô đó tự động **thử lại** (theo cơ
chế đã có từ v9.7/v9.8) — và lần thử lại vẫn tiếp tục `0 thẻ` từ đầu, nghĩa là script đã chờ tổng
cộng hơn 6 phút mà lưới ảnh không hề nhúc nhích. Đây không phải kiểu chậm "Etsy đang xử lý" như 2
lần trước (số liệu ổn định, không tăng dần) — cần xác nhận file có thực sự vào được `<input>` hay
không trước khi kết luận gì thêm.

Đáng chú ý: log cùng lần đó cho thấy trong bước lấy ảnh, **3/5 ảnh sản phẩm gốc bị lỗi
`GM_xmlhttpRequest không phản hồi sau 12s` ở CẢ 2 lần thử** (hết cả `SO_LAN_THU_LAI = 2`) và bị loại
hẳn khỏi lô upload — cùng một kiểu lỗi mạng/CDN đã gặp nhiều lần trước đó trong quá trình phát triển
(xem mục "Lỗi treo GM_xmlhttpRequest" phía trên), nhiều khả năng vẫn là mạng/CDN chập chờn phía
người dùng tại thời điểm đó chứ không phải lỗi script.

Thêm 1 log xác nhận ngay sau khi nhồi file vào `<input>`: in ra `id` của input, tên field cha (qua
`timTruongChaTheoId()`), và **`input.files.length` đọc lại ngay sau khi gán** — để xác nhận chắc
chắn (1) script có nhồi đúng `<input>` ảnh sản phẩm (không phải input video hay input sai do React
vẽ lại) và (2) trình duyệt có thực sự ghi nhận đủ số file vào input hay không, NGAY TẠI THỜI ĐIỂM
nhồi — tách bạch rõ 2 khả năng: nếu input nhận đúng đủ file mà sau đó vẫn không thẻ nào xuất hiện,
nguyên nhân chắc chắn nằm ở phía Etsy (không đọc được sự kiện `change`, hoặc backend không xử lý),
không còn là nghi vấn "nhồi sai/nhồi hỏng" từ phía script nữa.

### Kết luận sau chuỗi log v9.19 → v9.22: cơ chế hoạt động đúng, bỏ log gây hoang mang (v9.23)

Log tiếp theo (cùng listing, thử lại) mang tin tốt: **cả 9 ảnh (4 sản phẩm + 5 bảng size) upload
thành công**, tổng thời gian chờ Etsy xử lý chỉ khoảng **45s** — không còn kiểu "0 thẻ suốt 180s"
như lần trước. Log này còn xác nhận dứt điểm 2 nghi vấn còn treo lại:

1. **`input.files.length` đọc ngay sau khi gán luôn ra `0`, kể cả ở lô THÀNH CÔNG** — chứng minh đây
   chỉ là hiện tượng bình thường của Etsy (React tự xoá trắng `FileList` hiển thị của input ngay sau
   khi nhận sự kiện `change`, để cho phép chọn lại đúng file đó ở lần sau), **không phải dấu hiệu
   lỗi** như nghi ngờ ban đầu ở v9.22. Bỏ hẳn số liệu này khỏi log (chỉ giữ lại `id`/field cha của
   input) vì nó chỉ gây hoang mang mỗi lần xem log mà không nói lên điều gì.
2. **Phần tử bị coi là "còn spinner" đúng là spinner THẬT của Etsy**: log in ra
   `<div data-clg-id="WtSpinner" role="alert" aria-live="assertive" class="wt-spinner wt-spinner--01">`
   — `data-clg-id="WtSpinner"` là tên component nội bộ (Wonderland UI) của chính Etsy dùng cho
   spinner, không phải phần tử bắt nhầm. Xác nhận các thay đổi ở v9.19–v9.21 đang hoạt động đúng.

Kết luận: trường hợp cực đoan ở v9.22 (0 thẻ suốt 2×180s, đồng thời 3/5 ảnh fetch bị timeout ở cả 2
lần thử) nhiều khả năng là **mạng/CDN của người dùng thực sự chập chờn nặng đúng lúc đó**, không
phải lỗi trong script — cơ chế thử lại theo lô (v9.7/v9.8) đã hoạt động đúng thiết kế: tự thử lại
thay vì bỏ cuộc ngay, và log tiến độ (v9.20/v9.21) cho thấy rõ chuyện gì đang xảy ra thay vì im lặng.

### Phương án dự phòng: tự tải ảnh còn thiếu xuống máy khi upload tự động thất bại hẳn (v9.24)

Một lần chạy khác cho thêm bằng chứng: batch cuối gặp đúng **3 lần liên tiếp lỗi 500 thật từ Etsy**
(`POST .../listings/images 500`, kèm toast chính chủ "Hm, we're having trouble uploading those
files..."). Script đã xử lý đúng — dừng lại sau khi thử hết `SO_LAN_THU_LAI_LO + 1` lần, báo rõ số
ảnh còn thiếu — nhưng người dùng vẫn phải tự tìm cách hoàn tất phần còn lại. Nhân dịp này, hỏi thêm:
tải hết ảnh xuống máy rồi tự chọn qua "Add photos" thật của Etsy có nhanh/ổn định hơn không?

Câu trả lời: **có khả năng cao là có** — bằng chứng chính là phát hiện đã dẫn tới cơ chế thử lại ở
v9.7/v9.8: người dùng từng test và xác nhận "upload ảnh trực tiếp từ máy tính thì rất nhanh, không
lỗi". Lý do kỹ thuật: lỗi 500 xảy ra ở chính server Etsy khi xử lý file — xảy ra như nhau dù file
được chọn bằng tay hay do script nhồi vào `<input>` — nhưng khi người dùng chọn tay **toàn bộ ảnh
cùng lúc**, JS của Etsy tự điều phối/thử lại theo cách riêng của họ, có vẻ ổn định hơn hẳn cách
script chia nhỏ 5 ảnh/lô rồi tiêm liên tục nhiều lần. Việc chọn lại file qua hộp thoại hệ điều hành
thì KHÔNG script hoá được (giới hạn bảo mật trình duyệt, giống lý do không tự kéo-thả sắp xếp được).

Vì file đã tải xuống máy được đặt tên kèm số thứ tự 2 chữ số (`... - 01.jpg`, `... - 02.jpg`...),
sắp xếp theo Tên trong Explorer/Finder sẽ luôn đúng thứ tự carousel gốc, nên người dùng chỉ cần chọn
hết rồi thả vào là ảnh lên đúng thứ tự, không cần kéo sắp xếp lại.

Từ đó, thêm **phương án dự phòng tự động**: khi `tuUploadAnh()` phải dừng hẳn giữa chừng
(`dungGiuaChung`, đã thử hết số lần cho phép), script **tự tải ngay các ảnh CHƯA upload được xuống
máy** bằng `taiCacFileConLaiXuongMay()` — dùng lại chính các `File` đã có sẵn trong bộ nhớ (từ bước
lấy ảnh song song trước đó), **không tốn thêm request nào**, đặt tên kèm `"... - con thiếu - 01..."`
theo đúng thứ tự còn thiếu. Toast cuối cùng đổi từ "tự upload nốt phần còn thiếu" (không rõ làm sao)
thành hướng dẫn cụ thể: mở "Add photos" thật của Etsy, sắp Downloads theo Tên, chọn hết rồi thả vào.

### KHÔNG nhồi lại khi chỉ HẾT GIỜ (chưa chắc là lỗi thật) — tránh vượt giới hạn 20 ảnh (v9.25)

Log tiếp theo lộ ra một lỗi thật: 1 lô hết giờ chờ (180s, không phải lỗi Etsy báo — chỉ là script tự
bỏ cuộc), script vẫn **nhồi lại y hệt các file đó** như khi gặp lỗi thật, rồi lô "thử lại" đó thành
công rất nhanh (5.2s). Điều này cho thấy nhiều khả năng ảnh của lần đầu **vẫn đang được Etsy xử lý
phía sau hậu trường** khi script bỏ cuộc chờ — nhồi lại là nhồi **thêm một lượt chọn file mới**, trong
khi Etsy có thể vẫn đang đếm cả lượt cũ vào tổng số ảnh của listing. Hậu quả thực tế: script tiếp tục
chạy hết các lô sau, nhưng đến gần cuối thì Etsy chặn hẳn bằng thông báo gốc **"You can only add 20
photos and 2 videos per listing. Select fewer files and try again."** — vừa có nguy cơ ảnh lên trùng,
vừa bị chặn vượt hạn mức, dù tổng số ảnh thực người dùng chọn chưa hề vượt 20.

Sửa 2 chỗ:

1. **Chỉ nhồi lại khi Etsy TỰ BÁO LỖI THẬT** (`lyDo === 'loi_that'`, tức bắt được đúng toast lỗi của
   Etsy — tín hiệu đáng tin, biết chắc lô đó bị từ chối). **Không còn nhồi lại khi chỉ HẾT GIỜ**
   (`lyDo === 'het_gio'`) — trường hợp này script chỉ đang *nghi ngờ*, không có gì xác nhận ảnh đã
   thật sự thất bại; nhồi thêm 1 lượt chọn file mới lúc này rủi ro cao hơn lợi ích. Gặp hết giờ ->
   dừng lô đó ngay, chuyển sang phương án dự phòng tải-về-máy (v9.24) để người dùng tự kiểm tra và
   hoàn tất bằng tay — an toàn hơn là tự ý đoán và nhồi lại.
2. **Giảm `THOI_HAN_CHO_ETSY_XU_LY_ANH` từ 180s xuống 120s** — dữ liệu thực tế qua nhiều lần chạy
   cho thấy các lô xử lý xong thật sự đều dưới 90s (thường chỉ vài giây, trường hợp lâu nhất quan
   sát được là ~89s); 180s chỉ kéo dài thời gian chờ vô ích cho trường hợp thật sự bị kẹt.

Toast báo lỗi cuối cùng cũng đổi từ "Đã thử lại N lần" (giả định luôn thử đủ số lần) thành đếm đúng
**số lần đã thử thực tế** (`lanThuCuoi`), vì giờ có thể dừng chỉ sau 1 lần nếu gặp hết giờ ngay từ đầu.

### Lô đầu tiên khi lưới đích còn trống hay bị kẹt — giảm xuống 1 ảnh để "khởi động" lưới (v9.26)

Soát lại TẤT CẢ các log lỗi "kẹt" đã thu thập được từ v9.19 tới giờ (nhiều phiên chạy khác nhau,
nhiều listing khác nhau), lộ ra một quy luật rất rõ: **lỗi kẹt (ảnh không hiện xem trước, không báo
lỗi, không spinner — chỉ đứng im tới hết giờ) chỉ từng xảy ra ở đúng LÔ ĐẦU TIÊN của một lượt upload,
và chỉ khi lưới đích đang HOÀN TOÀN TRỐNG lúc bắt đầu** (`soAnhCu === 0`). Log lúc đó luôn cho thấy
input được nhồi vào có `id="(không id)"` — tức là ô `<input>` gộp chung "Drag and drop" mà Etsy dùng
riêng khi lưới chưa có ảnh nào (xem mục "Chọn đúng ô upload" bên dưới). **Mọi lô sau đó** (lưới đã có
ít nhất 1 ảnh, Etsy đã chuyển sang ô riêng `id="thumbnail-upload-..."`) — dù cùng kích thước 5 ảnh,
cùng listing, cùng phiên chạy — **luôn ổn định**, kể cả khi phải đợi lâu vẫn luôn có tiến triển
(spinner giảm dần, ảnh xem trước tăng dần), chưa từng đứng im hoàn toàn.

Suy ra: bản thân cái ô `<input>` gộp chung lúc lưới trống có vẻ xử lý một lô nhiều file (5 ảnh) kém
tin cậy hơn hẳn so với ô riêng dùng cho các lần sau — có thể do đây là ô dùng chung cho cả luồng kéo-
thả lẫn chọn file, chưa được Etsy tối ưu cho việc nhận nhiều file cùng lúc qua sự kiện `change` giả
lập.

Sửa: khi `soAnhCu === 0`, **lô đầu tiên chỉ nhồi đúng 1 ảnh** (`KICH_THUOC_LO_KHOI_TAO = 1`) thay vì
`KICH_THUOC_LO_UPLOAD` (5) như bình thường — đủ để Etsy chuyển lưới ra khỏi trạng thái "ô gộp chung"
sang ô riêng ổn định. Từ lô thứ 2 trở đi (lưới đã có ít nhất 1 ảnh) mới dùng lại đúng kích thước 5
ảnh/lô như cũ. Chỉ ảnh hưởng listing đích đang trống hoàn toàn lúc bắt đầu Alt+V — không đổi gì với
các trường hợp lưới đích đã có sẵn ảnh từ trước.

### `soAnhCu === 0` không phải điều kiện đúng — kiểm tra lại chính cái `<input>` mỗi lô (v9.27)

Ngay lần chạy kế tiếp, giả định ở v9.26 (chỉ ô gộp chung lúc lưới TRỐNG mới không ổn định, chỉ lô
ĐẦU TIÊN mới cần lô nhỏ) bị chứng minh sai: log cho thấy lưới đích **đã có sẵn 5 ảnh từ trước** (đợt
upload trước đó trong cùng phiên), vậy mà lô kế tiếp (5 ảnh) **vẫn** bị nhồi vào đúng ô gộp chung
`id="(không id)"` và **vẫn kẹt y hệt** kiểu cũ (`3/5 có ảnh xem trước, 0 thẻ còn spinner`, đứng im).
Tức là: ô gộp chung không chỉ xuất hiện khi lưới trống, và không chỉ ở lô đầu tiên — `soAnhCu === 0`
chỉ là sự trùng hợp quan sát được trong các log trước đó, không phải nguyên nhân thật.

Sửa lại theo đúng tín hiệu quan sát trực tiếp thay vì suy đoán gián tiếp: **trước MỖI lô** (không chỉ
lô đầu), tự hỏi lại `timOChonAnhSanPham()` xem ô hiện tại có `id` hay không — hễ **không có `id`**
(ô gộp chung) thì lô đó chỉ nhồi **1 ảnh**, bất kể đang là lô thứ mấy hay lưới đã có sẵn bao nhiêu
ảnh. Ngay khi ô có `id` ổn định (`thumbnail-upload-...`) trở lại thì lô tiếp theo mới quay về đúng
kích thước 5 ảnh như cũ. Cách này tự thích ứng theo đúng trạng thái thật của trang tại từng thời
điểm, không còn dựa vào một điều kiện gián tiếp (`soAnhCu`) có thể sai trong các tình huống khác.

### Batch 1 ảnh vẫn kẹt — nghi ô gộp chung dùng cơ chế "Drag and drop" riêng, bắn thêm sự kiện thả (v9.28)

Log kế tiếp phá luôn giả thuyết "do kích thước lô" của v9.26/v9.27: đã giảm xuống **đúng 1 ảnh** cho
lô đó (xác nhận qua log `Đã nhồi 1 file vào <input id="(không id)"...>`), nhưng ảnh đó **vẫn không
hiện xem trước**, số thẻ trên lưới còn tụt dần (3 → 1) theo thời gian chờ — tức là vấn đề chưa bao
giờ nằm ở việc nhồi *bao nhiêu* file, mà nằm ở chính **cách ô gộp chung này phản ứng (hay không phản
ứng) với việc nhồi file qua `<input>.files` + sự kiện `input`/`change`**.

Giả thuyết mới: ô này tên là **"Drag and drop"** — rất có thể Etsy nối nó với một trình nghe sự kiện
**`drop`** riêng (thả file kéo vào), khác với `change` thông thường của input — và trình nghe đó mới
là con đường THẬT SỰ để đăng ký lượt chọn ảnh cho ô này, còn `change` có thể chỉ là lối dự phòng khi
người dùng bấm để mở hộp thoại chọn file hệ điều hành (không áp dụng được khi script tự gán `.files`).

`nhoiFileVaoO()` giờ bắn **thêm** (không thay thế) một chuỗi sự kiện kéo-thả đầy đủ
(`dragenter` → `dragover` → `drop`) mang theo **cùng 1 `DataTransfer`** chứa các file, ngay sau
`input`/`change` như cũ. An toàn với ô RIÊNG (`thumbnail-upload-...`) — nếu ở đó không có trình nghe
`drop`, các sự kiện này không làm gì cả, đường `input`/`change` cũ vẫn hoạt động như trước.

⚠️ Đây là một thay đổi **thử nghiệm dựa trên suy luận hợp lý** (giống hướng dẫn kéo-thả sắp xếp ảnh
trong bảng chọn ở script — dùng đúng HTML5 Drag and Drop API), chưa có bằng chứng xác nhận 100% đây
là nguyên nhân — cần chạy thực tế lần nữa mới biết chắc có giải quyết được hay không.

### RÚT LẠI v9.28: bắn cả 2 sự kiện gây LÊN TRÙNG ảnh — quay về chỉ dùng input/change (v9.29)

Lần chạy kế tiếp: mọi lô đều báo "Etsy xử lý xong" thành công, **không hề có lô nào lỗi/hết giờ/thử
lại** — nhưng người dùng báo ảnh **bị lên trùng**, và Etsy chặn hẳn bằng thông báo gốc "You can only
add 20 photos and 2 videos per listing" dù số ảnh người dùng chọn không hề vượt 20.

Nguyên nhân gần như chắc chắn: ô đó (dù gộp chung hay riêng) rất có thể nghe **CẢ HAI** sự kiện
`change` LẪN `drop` cùng lúc (không phải chỉ 1 trong 2 như giả thuyết ở v9.28) — bắn cả 2 sự kiện
mang cùng 1 `DataTransfer` khiến Etsy **đăng ký file đó 2 lần**, mỗi lô 5 ảnh thành 10 ảnh trên
lưới. Đây là hậu quả nghiêm trọng hơn hẳn vấn đề ban đầu (1 lô thỉnh thoảng bị kẹt/chậm) — ảnh trùng
phải tự dọn tay, còn tệ hơn là dừng lại chờ.

Rút lại toàn bộ thay đổi của v9.28: `nhoiFileVaoO()` quay về **chỉ** bắn `input` + `change` như từ
đầu, không còn bắn thêm chuỗi `dragenter`/`dragover`/`drop` nữa. Đánh đổi: ô gộp chung "(không id)"
có thể vẫn thỉnh thoảng bị kẹt ở lô đầu như trước v9.28 — nhưng đã có sẵn 2 lớp bảo vệ để giảm thiệt
hại: giảm lô đó xuống 1 ảnh (v9.26/v9.27, ít nhất chỉ mất 1 ảnh mỗi lần kẹt thay vì cả 5), và tự tải
phần còn thiếu xuống máy khi upload tự động thất bại hẳn (v9.24) — an toàn hơn nhiều so với rủi ro
lên trùng ảnh + bị Etsy chặn vượt hạn mức.

Người dùng còn nêu giả thuyết riêng: lỗi liên quan tới sản phẩm có **2 Custom option** (không bị khi
thử sản phẩm khác không có custom option). Chưa có cơ sở kỹ thuật rõ ràng để giải thích mối liên hệ
này (ô upload ảnh và Custom options là 2 phần độc lập của form, không chung DOM/logic) — ghi nhận lại
đây, cần thêm dữ liệu (ví dụ thử đúng listing đó sau khi rút lại v9.28) mới kết luận được có phải
trùng hợp hay không.

### Có thể liên quan Custom options thật — chờ lâu hơn theo số ô đã tạo trước khi upload (v9.30)

Sau v9.29, người dùng chạy lại đúng cặp so sánh (2 listing khác nhau, cùng 1 phiên): listing **có 2
ô Custom options** ("Choose your favorite character" — List of options, và "Show Some Love to Our
Shop" — Text box) **kẹt lại đúng ở lô đầu tiên** (đứng im hơn 60s, giống các lần trước); listing
**không cần tạo Custom option nào** thì **chạy trơn tru toàn bộ**, không lô nào kẹt/lỗi/thử lại. Kết
quả này khớp với giả thuyết người dùng nêu ở v9.29 — không còn là trùng hợp ngẫu nhiên nữa.

Cơ chế nghi ngờ: `danTieuDeVaTag()` (luồng Alt+V) tạo TỪNG ô cá nhân hoá xong mới chuyển tab "Photo
& Video" rồi bắt đầu upload — nhưng khoảng nghỉ trước đó chỉ cố định 300ms (trước khi bấm tab) và
500ms (trước khi upload), KHÔNG PHỤ THUỘC vào việc vừa tạo bao nhiêu ô. Mỗi ô Custom option là 1 chu
kỳ "Add field → điền → Done" riêng, có thể kéo theo request lưu/validate riêng phía Etsy — nếu vừa
tạo XONG 2 ô mà lập tức chuyển tab + nhồi ảnh ngay, Etsy có thể vẫn còn đang xử lý/ổn định lại giao
diện phía sau, đúng lúc đó gặp phải batch ảnh đầu tiên nên bị "kẹt" ở đúng thời điểm nhạy cảm này.

Sửa (thay đổi AN TOÀN — chỉ làm chậm thêm vài giây, không đổi hành vi/thứ tự gì khác, để kiểm chứng
giả thuyết mà không risk như v9.28): thời gian nghỉ trước khi chuyển tab và trước khi bắt đầu upload
giờ **tăng theo đúng số ô Custom option vừa tạo được** (`ketQuaPerso.thanhCong`) — thêm 500ms mỗi ô:

| Số ô Custom option đã tạo | Đợi trước khi bấm tab | Đợi trước khi bắt đầu upload |
|---|---|---|
| 0 (như trước) | 300ms | 500ms |
| 1 | 800ms | 1000ms |
| 2 | 1300ms | 1500ms |

Console log thêm dòng `Đã tạo N ô cá nhân hoá — đợi thêm Xms trước khi chuyển tab...` khi có ít nhất
1 ô, để dễ đối chiếu lần chạy tới xem có còn kẹt ở đúng listing nhiều Custom option hay không.

### v9.30 KHÔNG đủ — chuyển hướng: nhờ người dùng tự thêm 1 ảnh trước khi script bắt đầu (v9.31)

Người dùng thử lại đúng listing đó với v9.30: **vẫn kẹt y hệt** ở lô đầu (`0/1 có ảnh xem trước`,
đứng im). Đợi lâu hơn không đủ để giải quyết — thời gian không phải (hoặc không phải toàn bộ)
nguyên nhân thật. Tính đến đây, ô "(không id)" gộp chung đã "sống sót" qua **4 cách sửa khác nhau**
(giảm batch xuống 1 ảnh, bắn thêm sự kiện drop, đợi lâu hơn theo Custom options) mà không cách nào
giải quyết dứt điểm — trong khi **chính người dùng tương tác tay với đúng ô đó luôn thành công 100%**
xuyên suốt cả quá trình debug.

Nhân tiện, người dùng hỏi thêm: bảng chọn ảnh của listing này không hiện 2 lựa chọn "Sau khi upload
xong" (Publish/Dừng) như bình thường — có liên quan không? Lúc đó trả lời "không liên quan" dựa trên
dòng "Listing này đang có 2 ảnh" hiện trong bảng chọn — **nhưng người dùng khẳng định lại: listing
đích thực tế đang HOÀN TOÀN TRỐNG, không hề có ảnh nào**. Nghĩa là chính con số "2 ảnh" đó mới là
**sai** — và đây chính là đầu mối dẫn tới nguyên nhân gốc thật sự, xem mục v9.32 ngay dưới đây.

Đổi hướng hẳn thay vì tiếp tục đoán thêm cách sửa code: **khi phát hiện ô upload đang ở dạng gộp
chung ngay từ đầu (trước khi làm bất cứ điều gì khác)**, script dừng lại và hiện hộp thoại nhờ
**chính người dùng tự tay thêm 1 ảnh bất kỳ** (bấm "Add photos" thật của Etsy, chọn 1 ảnh tuỳ ý —
nội dung không quan trọng, có thể xoá/thay sau) — chỉ cần đủ để Etsy chuyển lưới ra khỏi ô gộp chung
sang ô riêng ổn định. Bấm "Đã thêm, tiếp tục" thì script tự xác nhận lại ô đã có `id` ổn định rồi
mới tiếp tục toàn bộ phần còn lại (mở bảng chọn ảnh, tải, upload...) hoàn toàn tự động như trước.

Đây là hướng đi khác hẳn 4 lần sửa trước: **không cố script hoá thêm nữa**, mà đưa đúng 1 bước duy
nhất (thêm 1 ảnh) — bước nhỏ nhất có thể — sang cho người dùng làm bằng tay, dựa trên bằng chứng
chắc chắn nhất đã có: tương tác tay luôn thành công.

### TÌM RA NGUYÊN NHÂN GỐC THẬT SỰ: `layCacTheAnh()` đếm nhầm cả phần tử "sortable" của Custom options (v9.32)

Người dùng phản bác đúng chỗ: listing đích **thực tế đang trống hoàn toàn** (không phải "đã có 2
ảnh" như dòng chữ trong bảng chọn), và chỉ ra mốc thời gian quan trọng — **lỗi này chỉ xuất hiện sau
khi thêm tính năng điền nhiều Custom option cùng lúc (v9.18)**. Đặt 2 dữ kiện cạnh nhau — soi lại
`layCacTheAnh()` (hàm đếm số ảnh đang có trên lưới, dùng
`document.querySelectorAll('[aria-roledescription="sortable"]')`) — lộ ra đúng là hàm này **quét
trên TOÀN BỘ `document`, không giới hạn trong khu vực lưới ảnh**.

Listing của người dùng có 1 trường Custom option kiểu **"List of options"** với **2 lựa chọn**
("Choose your favorite character"). Danh sách lựa chọn của trường này (nằm ở tab *Item Options*,
không phải *Photo & Video*) **cũng được Etsy dựng bằng dnd-kit** (cho phép kéo sắp xếp lại thứ tự
lựa chọn) nên **cũng mang `aria-roledescription="sortable"`** — giống hệt thuộc tính dùng để nhận
diện thẻ ảnh. Etsy là SPA và rất có thể **không gỡ hẳn nội dung tab khác khỏi DOM khi chuyển tab**
(chỉ ẩn bằng CSS) — nên khi đang ở tab Photo & Video, `document.querySelectorAll(...)` vẫn quét
trúng cả 2 phần tử "sortable" đó từ tab Item Options đang ẩn, đếm nhầm thành **"2 ảnh"** dù thực tế
listing chưa có ảnh nào. Đây chính là gốc rễ khiến `soAnhCu` sai — kéo theo lệch cả vị trí lát cắt
(`slice`) khi kiểm tra thẻ ảnh mới trong `choEtsyXuLyAnh()`, tạo ra đúng triệu chứng "kẹt" đã thấy
xuyên suốt (kiểm tra nhầm phần tử không phải ảnh, nên mãi mãi không thấy `<img>` xem trước).

Mốc thời gian khớp hoàn toàn: trước v9.18, script vẫn tạo được 1 Custom option kiểu "List of
options" (tính năng có từ v7.2), nhưng có lẽ các listing người dùng test trước đó chỉ dùng kiểu
*Text box* (không có danh sách lựa chọn nào để đếm nhầm) — sự cố chỉ thật sự lộ ra khi bắt đầu test
với listing có Custom option kiểu *List of options*.

Sửa đúng gốc: thêm `timKhoiAnhSanPham()` — tìm khối cha mang id liên quan tới ảnh (ví dụ
`field-listingImages`, dùng lại đúng cách dò của `timTruongChaTheoId()`) từ chính `<input>` ảnh sản
phẩm đã xác định được. `layCacTheAnh()` giờ **quét bên trong khối đó**, không còn quét cả
`document` — loại hẳn khả năng đếm nhầm phần tử sortable từ Custom options, Variations, hay bất kỳ
khu vực nào khác của trang. Dự phòng: nếu không xác định được khối (ví dụ chưa mở đúng tab), vẫn
quét cả trang như cũ — thà thừa còn hơn thiếu, giữ nguyên triết lý gốc của hàm này.

Giữ nguyên hộp thoại "nhờ thêm 1 ảnh tay" của v9.31 làm lớp bảo vệ dự phòng — không rõ liệu ô
"(không id)" gộp chung có phải hoàn toàn do lỗi đếm này gây ra hay là một vấn đề thật sự riêng biệt,
nên chưa vội gỡ bỏ; nếu sau bản sửa này không còn gặp lại hộp thoại đó nữa, xem như xác nhận đây
đúng là nguyên nhân duy nhất.

### Bỏ hộp thoại "nhờ thêm 1 ảnh tay" (v9.33)

Sau khi xác nhận v9.32 sửa đúng gốc, bỏ hẳn `moYeuCauThemAnhThuCong()` và phần gọi nó trong
`tuUploadAnh()` (thêm tạm ở v9.31 làm lớp bảo vệ khi chưa rõ nguyên nhân) — quay lại đúng luồng tự
động hoàn toàn: chỉ còn kiểm tra "có tìm thấy ô upload ảnh hay không" như trước v9.31, không còn bắt
người dùng thêm ảnh tay trước khi bắt đầu nữa.

### Dọn 2 lớp vá tạm không còn cần: lô 1 ảnh khởi động + chờ theo Custom options (v9.34)

Sau khi xác nhận v9.32 sửa đúng gốc (đếm nhầm phần tử sortable của Custom options) không còn kẹt
nữa, dọn nốt 2 thay đổi tạm thời từng thêm vào lúc chưa tìm ra nguyên nhân thật, để code gọn lại
đúng bằng mức cần thiết:

1. **Bỏ logic "lô đầu tiên nhồi 1 ảnh"** (`KICH_THUOC_LO_KHOI_TAO`, thêm ở v9.26/v9.27) — quay lại
   nhồi cố định `KICH_THUOC_LO_UPLOAD` (5 ảnh/lô) cho mọi lô như từ v9.7, không còn kiểm tra `id`
   của ô upload trước mỗi lô nữa.
2. **Bỏ thời gian chờ tăng theo số ô Custom option** (`choSauKhiDanTruocTab`/`soOPersoDaTao`, thêm ở
   v9.30) — quay lại đúng 300ms trước khi bấm tab Photo & Video và 500ms trước khi bắt đầu upload,
   không phụ thuộc số ô cá nhân hoá vừa tạo nữa.

### Vì sao nhồi theo lô nhỏ (5, nay là 7 ảnh) thay vì nhồi hết 1 lần? (nhắc lại)

Đây là câu hỏi người dùng hỏi lại giữa lúc dọn dẹp ở trên — nhắc lại nguyên nhân gốc (đã có từ v9.7,
xem mục "Nhồi ảnh theo từng lô nhỏ..." phía dưới): **không liên quan gì đến lỗi ô gộp chung vừa sửa
ở trên** — đây là một vấn đề hoàn toàn khác, đã xác nhận bằng log thực tế từ rất sớm trong quá trình
phát triển.

Log thực tế khi đó: nhồi **8 ảnh cùng lúc** vào ô upload, ảnh xem trước (blob URL, trình duyệt tự vẽ
ngay lập tức) vẫn hiện bình thường trên cả 8 ô — nhưng Console lại có nhiều dòng
`POST .../api/v3/ajax/shop/{id}/listings/images 400 (Bad Request)` và Etsy tự bung toast đỏ **"File
not uploaded"**. Tức là: ảnh xem trước chỉ là trình duyệt tự vẽ từ chính `File` object đưa vào —
hoàn toàn không cần đợi Etsy thật sự nhận được file ở backend. Việc thật sự tải file lên server là
**request POST riêng do JavaScript của Etsy tự thực hiện**, và backend đó của Etsy có vẻ **quá tải
khi nhận quá nhiều file trong 1 lần chọn** — dẫn tới một số ảnh bị từ chối (400) mà không hề hay
biết nếu chỉ nhìn ảnh xem trước.

Giải pháp: chia nhỏ ra **từng lô 5 ảnh** (`KICH_THUOC_LO_UPLOAD`), đợi Etsy xử lý xong hẳn lô này
(qua `choEtsyXuLyAnh()`, kiểm tra ảnh xem trước THẬT + không còn spinner) rồi mới nhồi lô tiếp theo
— giảm tải cho backend upload của Etsy, tránh đúng kiểu lỗi 400 nói trên. Chi tiết đầy đủ xem mục
"Nhồi ảnh theo từng lô nhỏ + phát hiện lỗi upload THẬT của Etsy (v9.7)" phía dưới.

### Lô 7 ảnh + sửa 3 lỗi ở vòng thử lại upload (v9.35)

**Lô 5 → 7 ảnh** (`KICH_THUOC_LO_UPLOAD = 7`): vẫn dưới ngưỡng 8 ảnh/lần đã từng gặp lỗi 400, nhưng
20 ảnh giờ chỉ còn 3 lô (7+7+6) thay vì 4. Nếu thấy toast "File not uploaded" xuất hiện thường xuyên
hơn thì hạ lại 6 hoặc 5.

Rà soát lại luồng upload tìm ra 3 lỗi (đều chỉ lộ ra khi một lô **bị lỗi rồi thử lại**):

1. **Toast lỗi cũ làm lần thử lại "thất bại" ngay lập tức.** Toast đỏ của lần hỏng trước vẫn còn trên
   màn hình vài giây, nên lần thử lại vừa nhồi xong đã "thấy lỗi" trong 0 giây → đốt sạch cả 3 lượt
   thử trong ~6s và nhồi trùng cả lô 3 lần mà chưa lần nào thật sự được chờ (khớp với log lỗi 500 trước
   đây: các lần thử lại đều báo lỗi tức thì). Giờ trước mỗi lần nhồi, script bấm nút đóng (X) của toast
   lỗi đang hiện (nếu có) và ghi nhớ những toast còn sót lại để **bỏ qua** — chỉ toast lỗi **mới** mới
   tính là lỗi của lần nhồi này.
2. **Đếm thẻ mới bị lệch sau lần thử hỏng.** Trước đây vị trí thẻ mới được tính cộng dồn
   (`soAnhCu + số ảnh đã xong`). Nếu lần hỏng vẫn để lại vài ảnh đã lên được, phép cộng dồn lệch → script
   lấy nhầm thẻ cũ làm "thẻ mới" và có thể báo xong khi các thẻ cuối vẫn còn đang xử lý. Giờ số thẻ được
   **đo ngay trước mỗi lần nhồi**. Trước khi thử lại, script cũng chờ lưới "yên" (hết spinner, số thẻ
   đứng yên, tối đa 20s) thay vì chờ cứng 3s, và log số thẻ chênh lệch để biết có ảnh bị lên trùng
   không.
3. **Toast "You can only add 20 photos and 2 videos per listing" không được nhận ra** → script ngồi chờ
   tới hết 120s. Giờ câu này được bắt ngay (lý do `het_cho`, **không** thử lại vì vô ích), và trước mỗi
   lần nhồi script kiểm tra listing còn đủ chỗ cho cả lô không — thiếu chỗ thì dừng luôn, tải phần ảnh
   còn thiếu xuống máy như phương án dự phòng và nhắc kiểm tra ảnh bị trùng.

### Sửa lỗi chỉnh thumbnail "không kéo được ảnh" khi tab đang ẩn (v9.66)

**Nguyên nhân (đã tái hiện bằng đúng thư viện react-zoom-pan-pinch 2.x mà Etsy dùng):** thanh zoom của hộp thoại "Adjust thumbnail" phóng ảnh bằng hiệu ứng chạy trên `requestAnimationFrame` — Chrome **dừng hẳn** thứ này ở tab ẩn. Ảnh không được phóng, và khi script kéo thì thư viện còn huỷ luôn lần phóng đang chờ → ảnh kẹt ở zoom 1, bị chặn ở mép → "đã đặt độ phóng nhưng không kéo được ảnh", không Publish.

- Đến bước chỉnh thumbnail mà tab đang ẩn: script **chờ** bạn quay lại tab (thông báo vàng + tiêu đề tab đổi thành **"⏸ Quay lại tab này — ..."** để dễ tìm), quay lại là tự chỉnh tiếp, Apply và Publish như bình thường. Tab bị ẩn giữa chừng (lúc đang zoom/kéo) cũng chờ rồi làm lại bước đó.
- Sau khi đặt zoom, script **chờ ảnh phóng xong thật** (đọc lại scale) rồi mới kéo, thay vì chờ cố định 0,4s.
- Sửa thêm 1 lỗi khi tab đang hiện: lúc thả chuột, ảnh có thể **trôi thêm theo quán tính** (thư viện tính vận tốc của nhịp kéo cuối) → lệch vị trí đã chọn. Giờ có 1 nhịp dừng trước khi thả nên vận tốc = 0.
- Giới hạn: không có cách ép trình duyệt chạy hiệu ứng zoom khi tab ẩn, nên bước thumbnail bắt buộc cần tab hiện (các bước upload trước đó vẫn chạy nền như cũ). Listing không chỉnh thumbnail thì không bị ảnh hưởng.

### Dán variations từ Sheet: chọn variation muốn dán (v11.3)

- Hộp thoại "Dán variations từ Google Sheets" có ô tick cho từng variation. Bỏ tick Variation 1 thì chỉ dán Variation 2 (vd chỉ Color).
- Copy riêng 1 cột (vd chỉ cột Color, có hoặc không có dòng tiêu đề) cũng dán được: script nhận thành 1 variation không đặt giá, tên mặc định "Color" (sửa được).
- Variation đã có sẵn trên listing (cùng tên) thì không tạo lại, chỉ tạo variation còn thiếu. Vd listing đã có "Style & Size", copy cột Color rồi bấm Dán thì chỉ thêm "Color".
- Đã kiểm tra hộp thoại và dữ liệu tạo ra trên trang giả lập (1 cột có/không tiêu đề, bỏ tick Variation 1, đủ 2 variation). Chưa thử tạo variation thật trên Etsy.

### Nút bảng size chia 2 phần: Dán + Chỉnh sửa (v11.2)

Khi thư viện ảnh bảng size có ảnh, nút "📐 Bảng size" trong nhóm Công cụ chia thành 2 phần: "📐 Dán (n)" dán thẳng các ảnh bảng size vào listing đang sửa (thêm vào cuối lưới ảnh, không tự Publish, không chỉnh thumbnail), và "✏️" mở hộp chỉnh sửa thư viện như cũ. Thư viện trống thì chỉ còn 1 nút "📐 Bảng size (0)" để thêm ảnh. Cần mở trang sửa listing (tab Photos & video có ô upload); nếu không thấy ô upload script sẽ báo.

- Đã kiểm tra trên trang giả lập (hiện 2 phần, báo khi không có ô upload). Chưa thử upload thật trên Etsy.

### Nút "Bỏ chọn tất cả ảnh" khi dán, vẫn dán bảng size (v11.1)

Hộp thoại chọn ảnh khi dán (Alt+V) và khi tự upload có thêm nút "☐ Bỏ chọn tất cả ảnh" (bấm lại thành "☑ Chọn lại ảnh" để chọn lại như mặc định). Khi không chọn ảnh sản phẩm nào, script vẫn upload ảnh bảng size trong thư viện 📐, không tự Publish, không chỉnh thumbnail; dòng đếm ghi "Không dán ảnh sản phẩm, vẫn dán N ảnh bảng size". Thư viện bảng size trống thì như cũ: chỉ dán tiêu đề, tag, Custom options.

- Lưu ý: trước đây bỏ chọn hết ảnh thì không upload gì; giờ vẫn dán bảng size nếu thư viện có ảnh.
- Đã kiểm tra hộp thoại trên trang giả lập, chưa thử trên Etsy thật.

### Giao diện mới + âm thanh (v11.0)

Panel và thông báo được làm lại theo bản xem trước, giữ nguyên các emoji trên nút.

- Panel: đầu cam đậm có tên "Listing Tool" + số phiên bản, nút 🔊 (bật/tắt nhanh âm thanh), 🎵 (mở bảng cài đặt âm thanh), ⟳ (cập nhật script), – (thu nhỏ). Nút chia nhóm Lấy dữ liệu, Sửa listing (📝 Dán, 🎨 Variations), Công cụ. Nhóm không dùng được ở trang hiện tại được làm mờ (rê chuột vào vẫn bấm được).
- Thông báo dạng thẻ ở góc màn hình: biểu tượng, tiêu đề, chi tiết, thanh tiến độ (khi có dạng x/y như "Lô 3/10"), nút ✕ để đóng.
- Bong bóng thu nhỏ có vòng sáng khi đang chạy, xanh khi xong, đỏ khi lỗi.
- Âm thanh tạo bằng trình duyệt (không cần file): bắt đầu, xong 1 bước, dán xong, xong 1 lô ảnh, hoàn tất, cần bạn chọn, cảnh báo, lỗi. Bảng 🎵 cho bật/tắt từng âm, chỉnh âm lượng, nghe thử. Cài đặt lưu riêng theo trình duyệt. Tab ẩn thì không kêu.
- Đã kiểm tra trên trang giả lập (panel, thông báo, bảng âm thanh, lưu cài đặt). Chưa thử trên Etsy thật.

### Lấy bằng Alt+G thì Alt+V không upload ảnh sản phẩm (v10.5)

Alt+G đã tải ảnh về máy, nên khi dán (Alt+V) script bỏ qua ảnh sản phẩm để bạn tự upload từ máy. Ảnh bảng size trong thư viện (nút 📐) vẫn được upload như cũ (không tự Publish, không chỉnh thumbnail). Lấy bằng Alt+C thì vẫn tự upload ảnh như trước.

- Gói dữ liệu từ Alt+G có thêm dấu "m" ở mỗi ảnh. Bản cũ chỉ đọc 2 trường đầu nên vẫn dán được như trước. Cần cập nhật cả máy lấy dữ liệu lẫn máy dán.
- Ảnh bảng size lên trước, ảnh bạn tự upload sẽ nằm sau nó trên lưới.
- Đã thử trên mô phỏng: gói Alt+G có dấu, gói Alt+C không có, bản cũ đọc gói mới vẫn đúng cờ bảng size. Chưa thử trên Etsy thật.

### Nhận đúng định dạng ảnh thật trước khi upload (v10.4)

Theo log thật ở v10.2/10.3: yêu cầu upload ảnh lên Etsy (`/listings/images`) treo khoảng 78s rồi Etsy trả mã 500, kể cả khi chỉ 1 ảnh/lô. Trước v10.0 ảnh gốc thường trên 1 MB nên luôn được vẽ lại thành JPEG trước khi upload; từ v10.0 ảnh 2000px nhẹ hơn nên dữ liệu tải từ CDN được gửi thẳng, và script đặt định dạng theo đuôi `.jpg` trong URL chứ không kiểm tra.

- Đọc vài byte đầu file để biết định dạng thật (JPEG, PNG, GIF, WebP, AVIF, HEIC, hoặc không phải ảnh) và ghi ra Console: "Ảnh tải về: X KB, định dạng thật: ...".
- JPEG/PNG/GIF gửi như cũ. Định dạng khác (WebP, AVIF...) thì vẽ lại thành JPEG (chất lượng 0.9) rồi mới upload.
- Đã thử trên mô phỏng với ảnh JPEG, WebP, PNG thật: WebP được vẽ lại thành JPEG, JPEG và PNG giữ nguyên. Chưa thử trên Etsy thật, chưa chắc đây là nguyên nhân lỗi 500.

### Dán variations: tắt "Link photos to this variation" (v10.3)

Etsy bật sẵn công tắc "Link photos to this variation" trong hộp thoại Custom variation. Khi dán variations, sau khi điền Name script tắt công tắc này đi rồi mới thêm option. Nếu Etsy hỏi lại "Turn off photo linking?" thì script bấm nút xác nhận. Không tắt được thì báo trong danh sách lỗi để bạn tắt tay, các bước còn lại vẫn chạy.

- Đã thử trên mô phỏng: tắt thẳng, và tắt có hộp thoại xác nhận. Chưa thử trên Etsy thật.

### Nhật ký yêu cầu upload ảnh lên Etsy (v10.2)

Theo log thật: lô 1 có đủ ảnh xem trước nhưng vòng xoay chạy 90s không xong, mà không biết kẹt ở đâu. Ảnh xem trước do trình duyệt tự tạo từ file, vòng xoay là lúc Etsy đang gửi ảnh lên máy chủ.

- Trên trang tạo/sửa listing, script ghi lại các yêu cầu XHR/fetch của chính trang Etsy có dữ liệu gửi đi từ 20 KB trở lên (gần như chắc chắn là ảnh): địa chỉ (bỏ phần `?...`), số KB, số KB đã gửi (với yêu cầu cùng trang), mã trả về, lỗi mạng/hết giờ/bị huỷ, thời gian. Chỉ đọc, không sửa yêu cầu nào. Cần thêm quyền `@grant unsafeWindow`.
- Console in một dòng khi mỗi yêu cầu bắt đầu và khi xong hoặc lỗi. Dòng "... đã chờ Xs" mỗi 5s có thêm tóm tắt, ví dụ "Upload: 3 yêu cầu, 3 đang chạy (lâu nhất 40s, đã gửi 900/1300 KB)" hoặc "CHƯA thấy yêu cầu gửi ảnh nào lên Etsy".
- Khi dừng vì hết giờ: Console liệt kê từng yêu cầu, thông báo đỏ có thêm dòng tóm tắt upload.
- Nếu script không nghe được yêu cầu của trang (Violentmonkey chạy script ở chế độ tách biệt) thì ghi rõ "không nghe được", không báo nhầm là chưa có yêu cầu nào.
- Đã thử trên mô phỏng: yêu cầu treo hiện "đang chạy", yêu cầu xong hiện mã 200, yêu cầu lỗi hiện "mã 500", yêu cầu nhỏ bị bỏ qua, phần `?token=...` bị bỏ khỏi log. Chưa thử trên Etsy thật.

### Tên hiển thị ngắn gọn "Etsy Auto - Listing Tool" (v10.1.1)

Chỉ đổi tên hiển thị, không đổi chức năng. Thêm `@name:vi` và `@name:en` = "Etsy Auto - Listing Tool" nên Violentmonkey hiển thị tên ngắn (trình duyệt tiếng Việt hoặc tiếng Anh). Dòng `@name` gốc giữ nguyên, vì Violentmonkey nhận diện script theo `@name` + `@namespace`: đổi dòng này thì bấm "Cập nhật" sẽ cài thành một script MỚI chạy song song và không mang theo dữ liệu đã lưu (link Sheet, thư viện ảnh bảng size...).

### Ảnh 2000px bị treo thì chuyển sang bản 1000px, log rõ số byte đã nhận (v10.1)

Theo log thật ở v10.0: có ảnh bản 2000px treo 3 lần liền ("không nhận thêm dữ liệu sau 20s") rồi bị bỏ, vì bản gốc chỉ được dùng khi Etsy báo mã lỗi.

- Bản 2000px chỉ thử 1 lần. Nếu treo hoặc lỗi mạng, chuyển ngay sang bản 1000px (`il_1000xN`, có thử lại như thường). Nếu Etsy báo mã lỗi (bản 2000 hoặc 1000 không có), tải bản gốc.
- Chờ byte đầu tiên tối đa 40s (mở kết nối chậm, CDN tạo cỡ ảnh lần đầu); đã bắt đầu nhận mà dừng 20s mới coi là treo.
- Thông báo treo ghi rõ "chưa nhận byte nào" hay "đã nhận X KB rồi dừng", để phân biệt kết nối không mở được với tải giữa chừng bị đứng.
- Đã thử trên mô phỏng: bình thường chỉ tải bản 2000; 2000 lỗi 404 thì tải bản gốc; 2000 treo (0 byte hoặc dừng giữa chừng) thì tải bản 1000; 2000 treo và 1000 lỗi 404 thì tải bản gốc; byte đầu đến chậm nhưng dưới ngưỡng thì vẫn tải bình thường. Chưa thử trên Etsy thật, và chưa xác nhận Etsy có phục vụ cỡ `il_1000xN` (nếu không có thì vẫn tự về bản gốc).

### Dán ảnh (Alt+V) tải bản 2000px thay vì bản gốc (v10.0)

- Ảnh để upload giờ tải bản `il_2000xN` (rộng 2000px, cỡ Etsy khuyên dùng) thay vì bản gốc `il_fullxfull` nặng vài MB. Script vốn nén ảnh xuống cỡ này trước khi upload, nên tải bản gốc chỉ tốn băng thông. Người dùng đã thử trên máy ảo: bản 2000 hiện nhanh hơn rõ và đúng rộng 2000px.
- Etsy báo lỗi cho bản 2000 thì tự tải bản gốc. Lỗi 4xx (trừ 429) không còn thử lại vô ích 3 lần.
- Tải ảnh xuống máy (Alt+G) vẫn lấy bản gốc.
- Đã thử trên trang giả lập (tải bản 2000; Etsy trả 404 cho bản 2000 thì tải bản gốc). Chưa thử upload thật trên Etsy.

### Mạng/proxy chậm: ảnh tải dở bị cắt, thử lại vẫn tải 4 ảnh cùng lúc (v9.99)

**Tình huống:** máy ảo mạng chậm, mở 1 ảnh full size trong tab thường mất khoảng 40 giây; Alt+V không tải được ảnh. Script tải 4 ảnh cùng lúc nên mỗi ảnh mất khoảng 160 giây, bị cắt ở trần 120 giây dù vẫn đang nhận dữ liệu. Khi thử lại, cơ chế "tự giảm số ảnh tải cùng lúc" chỉ chặn ảnh MỚI, còn ảnh đang thử lại vẫn chạy đủ 4 cùng lúc nên lại hết giờ.

**Đã sửa:** ảnh thử lại cũng xếp hàng theo số luồng đã giảm (mạng chậm thì thử lại lần lượt từng ảnh); trần tổng thời gian tải 1 ảnh nâng từ 120 lên 300 giây (ảnh treo thật vẫn bị cắt sau 20 giây không nhận thêm dữ liệu như trước). Thử trên mạng giả lập chậm (băng thông dùng chung, thời gian thu nhỏ 20 lần): bản v9.98 chỉ lấy được 4/8 ảnh, bản v9.99 lấy đủ 8/8. Chưa thử trên máy ảo thật. Tải ảnh xuống máy (Alt+G) vốn tải lần lượt từng ảnh nên chỉ được lợi từ trần 300 giây.

### Nhịp thao tác tự nhiên hơn + kiểm tra trang trước khi dán (v9.98)

- Các nhịp nghỉ giữa 2 thao tác trên trang (dán tag, tạo Custom option, dán variations, kéo thumbnail...) giờ ngẫu nhiên quanh đúng mức cũ (±25%) thay vì cố định tới từng ms. Tổng thời gian không đổi.
- API bị 429 (quá nhanh): thử lại tối đa 3 lần, nghỉ tăng dần khoảng 3s, 6s, 12s (trước: 1 lần 3s).
- Alt+V: nếu không thấy cả ô Tiêu đề lẫn ô Tag thì dừng ngay, chưa dán gì, báo có thể Etsy đã đổi giao diện (kèm nhắc đổi Etsy sang English nếu đang để ngôn ngữ khác).

### 💲 Variations: điền giá / Copy không nhận ra tên option ở bảng giao diện mới (v9.97)

**Tình huống:** sau v9.96 tạo được variation nhưng **không điền được giá**: thông báo *"Đã điền 0 giá… Không tìm thấy: Comfort Adult Tee S, …"*. Ở giao diện mới, ô `<th scope="row">` của mỗi dòng chỉ còn icon ảnh; **tên option nằm ở một `<td><span>` bên cạnh** nên script đọc ra tên rỗng, không khớp được dòng nào (nút Copy variations cũng đọc không ra option).

**Đã sửa:** nếu `<th scope="row">` không có chữ thì lấy tên ở ô đầu tiên có chữ trong dòng (bỏ qua ô checkbox, ô giá, switch). Bảng kiểu cũ vẫn đọc như trước. Test dựng theo đúng HTML hàng bảng người dùng gửi: điền đúng giá + Visible, Copy đọc đúng tên (bản v9.96 thất bại cả ba).

**Giới hạn:** thử trên trang giả lập, chưa thử Etsy thật. Etsy có thể còn đổi chỗ khác (vd ô báo lỗi giá, switch Visible); nếu vẫn thiếu thì gửi lại thông báo đỏ.

### 🎨 Dán variations: nút "Add variation" mới của Etsy (menu "Create new") (v9.96)

**Tình huống:** một số shop Etsy vừa đổi giao diện. Bấm **🎨 Dán** báo *"Không thấy nút 'Add variation'"*. Hai thay đổi của Etsy: (1) nút "Add variation" giờ là web component `<clg-button>` — nút thật nằm trong shadow DOM nên script không tìm/bấm được; (2) bấm vào nút không còn hiện hộp "Create your own" mà mở **menu "Recently used"** kèm mục **"Create new"** (`data-testid="create-new-variation"`).

**Đã sửa:** script nhận `clg-button` và bấm vào nút thật bên trong shadow DOM; sau khi bấm "Add variation" thì chọn **"Create new"** trong menu. Nếu sau "Create new" Etsy còn hiện thêm hộp có nút "Create your own" thì bấm thêm đúng một lần. Giao diện cũ (nút "Add variation" thường + "Create your own") vẫn chạy như trước.

**Giới hạn:** đã thử trên trang giả lập dựng theo HTML bạn gửi (cả giao diện mới lẫn cũ), chưa thử trên Etsy thật. Nếu shadow DOM của Etsy ở chế độ đóng (closed) thì script không chạm được nút bên trong — khi đó hãy báo lại.

### 📦 Upload ảnh theo lô nhỏ, số ảnh mỗi lô tự chỉnh được (mặc định 3) (v9.95)

**Tình huống (Console sau bản v9.94):** 7 ảnh nhồi một lần, cả 7 thẻ cùng quay spinner tới ~70s rồi mới xong (80.6s). Người dùng nhận xét: *tự upload tay thì nhanh hơn, nhất là khi chia lô nhỏ*. Đường UPLOAD của máy ảo/proxy chậm nên mọi ảnh trong một lô chia chung băng thông — không ảnh nào xong sớm.

**Đã sửa:** script giờ đẩy ảnh **theo từng lô nhỏ, tuần tự** (đẩy lô → đợi Etsy xử lý xong → mới đẩy lô kế tiếp). Số ảnh mỗi lô **mặc định 3** và chỉnh được ở ô **"Ảnh/lô"** ngay chân hộp thoại chọn ảnh (số nguyên 1–20; nhập sai thì báo lỗi và không chạy). Giá trị được nhớ cho các lần sau. Đặt **20** để quay lại kiểu đẩy hết một lần như trước.

**Giới hạn:** chưa đo thực tế trên máy ảo/proxy — lô nhỏ có nhanh hơn không còn tuỳ mạng; nếu thấy chậm hơn thì tăng/giảm ô "Ảnh/lô" để thử. Lô lỗi vẫn dừng, không tự thử lại (tránh trùng ảnh).

### ⏱️ Upload ảnh chậm ở máy ảo: chờ Etsy theo tiến triển, không cắt cứng ở 90s; thông báo không còn nói "không phải do mạng" (v9.94)

**Tình huống (Console sau bản v9.93):** tải ảnh về đã ổn (mở thẳng một link ảnh ở tab thường chỉ ~5s), nhưng sau `Lô 1: đã nhồi 6 ảnh` Etsy xử lý rất chậm: 6 thẻ cùng quay spinner tới giây 45, rồi spinner giảm dần 6 → 5 (giây 50) → 4 (giây 55) và đứng ở 4; tới giây 90 script báo *"Dừng ở lô 1: quá 90s Etsy chưa xử lý xong… Đã upload xong 0/6 ảnh"* và dòng *"Mạng tới Etsy ổn… không phải do mạng"*. Ảnh trong lưới sau đó vẫn lên đủ — tức script **bỏ cuộc quá sớm**, không phải ảnh hỏng.

**Vì sao 90s không đủ:** 6 ảnh sau khi nén ~0,9MB/ảnh (~5,5MB). Với đường **upload** của máy ảo/proxy chậm (khác với tốc độ tải xuống), cả lô có thể mất hơn 1,5 phút. Lịch sử cũ ghi lô bình thường chỉ vài giây đến ~89s; máy ảo hiện tại nằm ngoài khoảng đó.

**Sửa:**
- **90s chỉ còn là mốc cơ bản, không phải hạn cứng.** Quá mốc này script **vẫn chờ tiếp chừng nào còn thấy tiến triển**: thêm thẻ trên lưới, thêm ảnh xem trước, số ảnh xong tăng, **spinner giảm**, hoặc số ảnh Etsy tự đếm tăng — mỗi lần như vậy được chờ thêm **75 giây** nữa. Chỉ dừng khi **không có tiến triển nào trong 75s** (và đã qua mốc cơ bản), hoặc chạm trần tổng **8 phút**. Trong tình huống trên, mỗi lần spinner giảm kéo dài thời gian chờ, nên các ảnh còn lại có thể kịp xong thay vì bị bỏ.
- Thông báo tiến độ ghi *"(đang chờ thêm vì Etsy vẫn đang xử lý)"* khi vượt mốc; Console ghi *"Quá 90s nhưng Etsy vẫn đang xử lý thêm ảnh — tiếp tục chờ"*.
- **Thông báo dừng chính xác hơn:** ghi số giây thực tế đã chờ và *"không thấy tiến triển thêm trong Ns"*; thay câu *"Mạng tới Etsy ổn… không phải do mạng"* bằng: *"Ping nhỏ tới Etsy ổn… nhưng ping KHÔNG đo được tốc độ upload (lô này ~5,5 MB): nếu đường lên của máy ảo/proxy chậm thì ảnh vẫn lên lâu dù ping ổn."* (ping chỉ đo độ trễ của request nhỏ nên không phát hiện được đường lên chậm).
- Cách script vẫn **không nhồi lại / không tải bù** khi dừng giữa chừng (tránh trùng ảnh) — giữ nguyên.

**Nếu vẫn chậm sau bản này:** kiểm tra **tốc độ upload** của máy ảo/proxy (speedtest trên máy ảo, hoặc tự kéo 1 ảnh ~1MB vào ô upload của Etsy và bấm giờ). Ở tab *Network* của DevTools, lúc upload hãy xem các request tới `etsy.com/api/…/images` (đang *pending* lâu, hay đỏ/failed như `ERR_TUNNEL_CONNECTION_FAILED`?) — nếu proxy làm đứt kết nối thì Etsy tự thử lại và lô chậm hơn nhiều.

**Đã kiểm tra** (DOM giả lập lưới ảnh Etsy, ngưỡng rút ngắn 3s/2,5s/9s): xong trước mốc thì như cũ; quá mốc nhưng spinner vẫn giảm → chờ tiếp và xong; có tiến triển rồi đứng yên → bỏ sau đúng khoảng không tiến triển, không chờ tới trần; không có gì xảy ra → bỏ ở mốc cơ bản; thẻ xuất hiện dần; không tiến triển thật thì không bị kéo dài vô hạn; nội dung thông báo kết luận mạng; 11 kiểm tra mới + các kiểm tra cũ (tải ảnh, Claude Desktop, làm sạch tiêu đề, chọn ảnh, panel) vẫn pass. **Chưa kiểm tra** trên Etsy/proxy thật.

### 🐌 Tải ảnh ở máy ảo bị "treo 12s" liên tục: đổi sang chờ theo dữ liệu, huỷ request cũ, tự giảm số ảnh tải cùng lúc (v9.93)

**Triệu chứng (Console máy ảo):** hàng loạt dòng `[Etsy Auto] Lỗi/treo khi tải ảnh, thử lại lần 1/2 … GM_xmlhttpRequest không phản hồi sau 12s` cho các ảnh `il_fullxfull…` (có dòng `ERR_TUNNEL_CONNECTION_FAILED` của quảng cáo cùng lúc), upload ảnh rất chậm hoặc thiếu ảnh.

**Nguyên nhân tìm thấy trong code (3 điểm):**
1. Mỗi lần tải bị **cắt cứng sau đúng 12 giây tổng**, dù ảnh vẫn đang về đều. Ảnh full size vài MB qua mạng chậm / proxy, lại **4 ảnh tải cùng lúc chia nhau băng thông**, nên ảnh nào cũng "chưa xong sau 12s" rồi bị tải lại **từ đầu** — không bao giờ xong.
2. Khi hết giờ, script chỉ **bỏ qua** request (request vẫn chạy ngầm tối đa 30s) rồi mở request thứ hai cho cùng ảnh → các request "ma" tiếp tục chiếm băng thông, **càng thử lại càng chậm**.
3. Vẫn giữ 4 luồng song song dù mạng đang rõ ràng chậm.

**Sửa:**
- **Chờ theo dữ liệu, không theo tổng thời gian:** script theo dõi tiến độ tải (`onprogress`). Chỉ khi **20 giây không nhận thêm byte nào** (tính cả lúc chờ byte đầu tiên) mới coi là treo; ảnh đang về chậm nhưng đều thì **được chờ tiếp**. Có trần tổng **120 giây** để không bao giờ chờ vô hạn.
- **Huỷ hẳn request khi hết giờ** (`abort()`) trước khi thử lại, không để chạy ngầm. Đồng hồ vẫn dùng bộ hẹn giờ riêng của script (không bị tab ẩn làm chậm). Nếu tiện ích không có `abort()` thì vẫn báo lỗi và thử lại như cũ.
- **Tự giảm số ảnh tải cùng lúc:** mỗi lần có ảnh phải thử lại thì giảm 1 luồng (tối thiểu 1) để mỗi ảnh có nhiều băng thông hơn; thông báo vàng ghi "Mạng/proxy đang chậm… tự giảm số ảnh tải cùng lúc".
- Áp dụng cho mọi chỗ tải ảnh qua `GM_xmlhttpRequest` (upload sang listing mới, tải ảnh về máy, ảnh đưa vào Clipboard của luồng Claude Desktop). Cách tải bằng `GM_download` giữ nguyên.

**Các dòng còn lại trong ảnh Console không phải lỗi của script:** `applovin … ERR_TUNNEL_CONNECTION_FAILED / ERR_TOO_MANY_REDIRECTS`, `Third-party cookie is blocked`, `preloaded font … not used` là quảng cáo/theo dõi và font của chính trang Etsy. **Riêng `ERR_TUNNEL_CONNECTION_FAILED` cho thấy proxy của máy ảo đang đứt kết nối với một số host** — nếu proxy cũng làm chậm `i.etsystatic.com` thì bản sửa chỉ giúp "chịu được" chứ không thay được việc đổi/kiểm tra proxy (thử mở thẳng một link ảnh `il_fullxfull…` ở tab thường xem mất bao lâu, hoặc đổi proxy khác).

**Đã kiểm tra** (giả lập `GM_xmlhttpRequest`, ngưỡng rút ngắn còn 1,5s/6s): tải chậm 4s nhưng còn nhận dữ liệu → không bị cắt; treo hẳn → huỷ request rồi thử lại thành công, request cũ không còn chạy khi lần sau bắt đầu; nhận dữ liệu mãi → chặn ở trần tổng; HTTP 404; tiện ích không có `abort()`; tải song song 6 ảnh có ảnh phải thử lại → ảnh 5 và 6 tự chạy từng ảnh một; 13 kiểm tra mới + các kiểm tra cũ (Claude Desktop, làm sạch tiêu đề, chọn ảnh, panel) vẫn pass. **Chưa kiểm tra** trên máy ảo/proxy thật và với Violentmonkey thật (có gọi `abort()` và phát `onprogress` với `arraybuffer` như tài liệu mô tả hay không).

### 🗑️ Bỏ Claude Code (💻, helper, gói A/B); Claude Desktop = Alt+X, Chỉ lấy dữ liệu = Alt+C (v9.92)

**Đã bỏ:** nút 💻 Claude Code, file `etsy-title-helper.js` (helper, cập nhật ⬆, `--tu-khoi-dong`), **gói A/B** (gói chỉ tiêu đề `TITLE_ONLY`, cờ `AB`), hộp thoại so sánh tiêu đề + giới hạn 140 ký tự của 💻, và toàn bộ phần **quy tắc tiêu đề trên repo** (nút 📚, token GitHub, cache quy tắc) vì chỉ phục vụ Claude API/Claude Code. Các mục README v9.81–v9.91 mô tả những tính năng này giờ là lịch sử. Script cũng **bỏ các quyền kết nối** không còn cần: `127.0.0.1`, `localhost`, `api.github.com`, `raw.githubusercontent.com` (bản cập nhật của Violentmonkey vẫn chạy bình thường).

**Giữ lại:** 🤖 **Claude Desktop** (mở app kèm ảnh + tiêu đề gốc, dùng Project hoặc chat dùng chung) và 📥 *Dùng tiêu đề đã copy*, ⚙️ cài đặt Project/chat. Giờ ⚙️ mở **thẳng** hộp cài đặt Claude Desktop (không còn menu).

**Phím tắt mới:**

| Phím | Chức năng |
|---|---|
| `Alt + X` | 🤖 Claude Desktop viết lại tiêu đề (trước là `Alt + T`) |
| `Alt + Shift + X` | 📥 Dùng tiêu đề đã copy từ Claude (trước là `Alt + Shift + T`) |
| `Alt + C` | 📋 Chỉ lấy dữ liệu (không tải ảnh), như trước v9.89 |
| `Alt + V` | Dán (trang tạo/sửa listing), như cũ |
| `Alt + G` | Lấy dữ liệu + tải ảnh, như cũ |
| `Alt + T`, `Alt + J`, `Alt + H` | không còn dùng |

**Panel:** hàng Claude còn `🤖 Claude Desktop (Alt+X)` · `📥` · `⚙️`; các nút khác như v9.87.

**Dọn dữ liệu cũ tự động:** khi nạp v9.92, script **xoá khỏi kho riêng của Violentmonkey** (nếu còn): API key Claude, GitHub token của repo quy tắc (cả token cũ v9.81), cài đặt/mã bí mật helper, cache quy tắc, thống kê API — và hiện thông báo nhắc **thu hồi (Revoke)** các khoá đó (Anthropic Console → API keys; GitHub → Settings → Developer settings). Script không thu hồi hộ được.

**Dọn trên máy Windows của bạn (làm tay, nếu đã cài helper):**
1. Nếu đã bật tự khởi động: chạy `node etsy-title-helper.js --bo-tu-khoi-dong` **bằng bản helper còn trong thư mục `etsy-title-rules`** (hoặc xoá tay tệp `etsy-title-helper-khoi-dong.cmd` trong `%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup`).
2. Đóng cửa sổ helper đang chạy (Ctrl+C). Nếu còn tiến trình `node` chạy ngầm thì kết thúc trong Task Manager.
3. Xoá file mã bí mật `%USERPROFILE%\.etsy-title-helper-token` và (tuỳ chọn) xoá thư mục `etsy-title-helper.js`, `inbox`, `outbox`, `_etsy-he-thong.txt` trong thư mục clone.
4. Repo riêng `etsy-title-rules` (quy tắc, ví dụ tiêu đề) là dữ liệu của bạn, **giữ hay xoá tuỳ bạn**; script không còn đọc nó. Thu hồi token GitHub đã tạo cho repo đó.
5. Claude Code (lệnh `claude`) và Node.js cài trên máy không bị ảnh hưởng, gỡ nếu không dùng nữa.

**Đã kiểm tra:** 14 kiểm tra panel/phím tắt/dọn dữ liệu mới (script không còn từ khoá helper/gói A/B, bỏ quyền kết nối, khoá cũ bị xoá và không lộ trong DOM/thông báo, nhãn nút và phím Alt+X/Alt+C/Alt+V/Alt+Shift+X, Alt+T/Alt+J hết tác dụng, ⚙️ mở thẳng hộp cài đặt Desktop, không gọi mạng ra ngoài) và các kiểm tra cũ của luồng Claude Desktop (21 + 14 + 2), làm sạch tiêu đề (18), hộp chọn ảnh (17) vẫn pass. **Chưa kiểm tra** với app Claude Desktop thật sau đổi phím (giống các phiên bản trước chỉ test bằng mô phỏng).

### 📏 Giới hạn 140 ký tự cho tiêu đề Claude Code: tự kiểm tra, tự rút gọn (v9.91, helper v1.3) — đã bỏ ở v9.92

Lỗi gặp: Claude Code viết tiêu đề **141 ký tự**, Etsy báo "Please enter a title between 1 and 140 characters long". Nguyên nhân: mô hình hay **đếm sai** ký tự (chỉ có công cụ Read, không chạy code để đếm).

- **Helper v1.3 tự đếm bằng code** (tính cả dấu phẩy và khoảng trắng), không tin số Claude tự báo. Quá 140 thì **nhờ Claude rút gọn tối đa 2 lần** bằng một prompt riêng (chỉ chữ, không gửi ảnh nên nhanh): đưa tiêu đề quá dài + tiêu đề gốc + quy tắc, yêu cầu còn **≤ 130 ký tự**, bỏ từ ít quan trọng trước (như *Inspired*, *Cute*), không chỉ cắt đuôi. Vẫn quá dài sau 2 lần thì **bỏ bớt từng cụm cuối** (cách nhau dấu phẩy) cho tới khi ≤ 140 và báo rõ.
- **Prompt chính** thêm dòng giới hạn cứng 140 ký tự, nhắm 120–130 để có dư địa, và **không còn bắt Claude ghi số ký tự/số từ** trong `ly_do` (số đó có thể sai; hộp thoại tự đếm).
- **Hộp thoại so sánh:** bộ đếm đổi thành `n/140 ký tự · m từ`; quá 140 thì **chữ đỏ** + "QUÁ DÀI, Etsy sẽ từ chối". Bấm *Dùng…* với tiêu đề > 140 (kể cả do bạn sửa tay) thì **hỏi xác nhận**. Có dòng ghi chú khi helper đã tự rút gọn (*"↻ Claude viết 141 ký tự, đã tự nhờ rút gọn 1 lần → 127 ký tự"*) hoặc phải tự cắt (*"⚠️ … TỰ CẮT cụm cuối — kiểm tra lại nội dung"*). Tiêu đề rút gọn tốn thêm 1 lần gọi (khoảng 6–10 giây, token tính cộng dồn).
- **Chế độ `--tuong-tac`** (phiên `claude` mở sẵn) không tự rút gọn được; lệnh `/title` đã nhắc giới hạn cứng, và hộp thoại báo đỏ nếu vẫn dài.
- Script cần helper **≥ 1.3** (hộp ⚙️ → Claude Code → ⬆ Cập nhật helper).
- **Đã kiểm tra:** `claude` thật rút tiêu đề 141 ký tự trong báo lỗi của bạn xuống **127 ký tự** (3/3 lần, giữ `Comfort Colors` ở cuối, bỏ *Inspired*/*Cute*, ~6 giây); 16 kiểm tra helper (đếm, rút gọn 1 lần, cắt cụm, token cộng dồn, chế độ tương tác) và 8 kiểm tra e2e hộp thoại (màu đỏ, xác nhận, ghi chú). **Chưa chạy** lại toàn bộ bộ kiểm tra cũ sau thay đổi này (bị ngắt giữa chừng).

### 🔒 Không ghi tên shop thật vào repo (v9.90)

Repo này **public**, nên từ v9.90 không còn tên shop thật trong code, comment hay README: các ví dụ dùng tên chung (`Shop A`, `Shop B`, `VM1 – Shop A`, `Shop <tên shop>`). Chỉ đổi chữ ví dụ/chú thích (ô gợi ý của hộp 🏷️ Đánh dấu, README, 1 comment trong `etsy-money-dashboard.gs`), **không đổi chức năng**. Quy ước này đã ghi vào `CLAUDE.md` để mọi phiên làm việc theo. Lưu ý: tên shop đã có trong **lịch sử** git cũ (commit/PR trước v9.90) — không xoá được nếu không viết lại lịch sử.

### ⌨️ Đổi phím tắt: 💻 Claude Code = Alt+C, Chỉ lấy dữ liệu = Alt+X (v9.89) — thay bằng bảng phím ở mục v9.92

| Phím | Trước (v9.88) | Từ v9.89 |
|---|---|---|
| `Alt + C` | Chỉ lấy dữ liệu (không tải ảnh) | **💻 Claude Code viết lại tiêu đề** (trang listing nguồn; gói A/B như mục v9.88) |
| `Alt + X` | — | **Chỉ lấy dữ liệu** (không tải ảnh) |
| `Alt + V` | Dán (máy ảo); ở trang nguồn cũng chạy 💻 | **Chỉ dán** ở mọi trang (không còn chạy 💻) |
| `Alt + J` | không còn dùng | không còn dùng |

- `Alt+G` (lấy dữ liệu + tải ảnh), `Alt+T` / `Alt+Shift+T` (Claude Desktop) giữ nguyên.
- Panel đổi theo: `💻 Claude Code (Alt+C)`, `📋 Chỉ lấy dữ liệu (Alt+X)`, `📝 Dán dữ liệu + upload ảnh (Alt+V)`; các thông báo/tooltip nhắc "Alt+C" cho việc lấy dữ liệu (nhãn 📋, cảnh báo thiếu ảnh) đã đổi thành Alt+X.
- Các mục README cũ ghi "Alt+C" cho *chỉ lấy dữ liệu* hoặc "Alt+V/Alt+J" cho 💻 là lịch sử của từng phiên bản; bảng ở đầu file là bản hiện hành.
- **Đã kiểm tra:** 30 kiểm tra e2e gói A/B chạy lại với phím mới (gồm Alt+X cho ra gói thường không có cờ AB và không gọi Claude; Alt+V ở trang nguồn chỉ dán, không chạy 💻; Alt+J hết tác dụng; nhãn nút khớp phím) và các kiểm tra cũ vẫn pass.

### 📦 Gói A/B: dán dữ liệu sang máy ảo ngay, tiêu đề Claude đến sau; phím tắt 💻 đổi Alt+J → Alt+V (v9.88) — đã bỏ ở v9.92

Mục tiêu: trong lúc Claude Code (💻) nghĩ tiêu đề (~12 giây), máy ảo đã dán xong mọi thứ khác (tag, ô cá nhân hoá, ảnh), rồi chỉ phải điền thêm ô Title khi tiêu đề tới.

**Cách dùng (trang listing nguồn = máy chính; trang tạo/sửa listing = máy ảo):**
1. Máy chính, trang listing nguồn: bấm **Alt+C** (hoặc nút 💻; v9.88 là Alt+V). Script **lập tức** đưa **GÓI A** vào Clipboard (giống `Alt+X`: tiêu đề **gốc** + tag + ô cá nhân hoá + ảnh) và đồng thời gửi ảnh + tiêu đề cho Claude Code.
2. Máy ảo: bấm **Alt+V** → hộp thoại chọn ảnh → *Bắt đầu dán + upload*. Việc này chạy trong lúc Claude đang viết.
3. Máy chính: Claude xong thì hiện hộp thoại **1 đề xuất + bản gốc** (có dòng nhắc *"bấm Dùng… sẽ thay Clipboard bằng gói B — hãy dán gói A sang máy ảo trước"*). Chọn / sửa rồi *Dùng tiêu đề đã chọn* → **GÓI B** (chỉ tiêu đề Claude) vào Clipboard.
4. Máy ảo: bấm **Alt+V** lần nữa → script **chỉ điền ô Title** (không động tới tag, ảnh, cá nhân hoá) rồi báo số ký tự/từ; Clipboard giữ lại chính tiêu đề đó (Ctrl+V dán được).
- Chọn **Bản gốc** thì **không có gói B** (gói A đã chứa tiêu đề gốc). **Huỷ** hoặc **Claude lỗi / helper tắt** thì gói A vẫn trong Clipboard, dán bình thường bằng Alt+V.

**Phím tắt (đổi ở v9.89, xem mục v9.89):** 💻 Claude Code là **Alt+C** (v9.88 từng là Alt+V, trước đó Alt+J — hai phím cũ không còn chạy 💻); *Chỉ lấy dữ liệu* nhường phím cũ, đổi sang **Alt+X**; **Alt+V** quay về chỉ là **dán** (máy ảo, trang tạo/sửa listing).

**Chi tiết kỹ thuật và các lớp bảo vệ:**
- Định dạng Clipboard: gói A = gói thường + `|||AB|||1` ngay sau mã nguồn (báo máy ảo **không ghi đè Clipboard bằng tiêu đề** sau khi dán, nếu không gói B vừa vào sẽ mất); gói B = `tiêu đề|||TITLE_ONLY|||1|||SRC|||<id>|||TAGS|||`.
- **Gói B chỉ được dán khi gói A đã dán xong phần chữ** (hộp thoại, tiêu đề, tag, ô cá nhân hoá) — chưa xong thì báo "vẫn đang được dán chữ, bấm Alt+V lần nữa" và giữ nguyên Clipboard; **không đợi** bước upload ảnh (lâu nhất). Nhờ vậy gói A không ghi đè tiêu đề gốc lên tiêu đề Claude.
- **Chống dán nhầm:** gói B mang mã listing nguồn; nếu tab này đang soạn từ listing khác, hoặc chưa dán gói A nào, script **hỏi xác nhận** trước khi điền. Không thấy ô Title thì báo rõ và không mất Clipboard.
- **Tương thích bản cũ:** máy ảo còn chạy script cũ (≤ v9.87) gặp gói B sẽ **từ chối dán** ("Clipboard tạo bởi bản script MỚI HƠN") thay vì xoá tag; gặp gói A thì vẫn dán bình thường (chỉ mất mã nguồn như `ORIG`). Vẫn nên **cập nhật script ở cả máy chính và máy ảo**.
- Hạn chế: Clipboard chỉ chứa một thứ nên **gói B thay gói A** — phải dán gói A sang máy ảo **trước** khi bấm *Dùng…* (hộp thoại có nhắc), và mỗi listing thêm 1 lần bấm Alt+V ở máy ảo. Lợi ích chỉ đáng kể nếu bước dán + upload ảnh ở máy ảo lâu hơn thời gian Claude nghĩ.

**Đã kiểm tra** (helper thật + `claude` giả, hai trang dùng chung 1 Clipboard giả lập máy ảo): 30 kiểm tra gói A/B — gói A vào Clipboard ngay (khi Claude còn nghĩ), hộp thoại, gói B đúng định dạng, gói B bị hoãn khi gói A còn đang dán chữ, A không ghi đè gói B, B điền đúng ô Title, hỏi xác nhận khi sai listing/tab chưa dán, không có ô Title, Bản gốc / Huỷ / Claude lỗi / helper tắt vẫn còn gói A, Alt+J hết tác dụng, và máy ảo chạy **script v9.86 thật** (từ chối gói B, vẫn dán gói A). **Chưa kiểm tra:** Clipboard chia sẻ giữa máy thật và máy ảo thật (độ trễ đồng bộ), upload ảnh thật chạy song song với việc điền tiêu đề, và Etsy editor thật.

### 🧹 Panel gọn hơn: gom nút cài đặt và các nút nhỏ (v9.87) — hàng Claude đã đổi ở v9.92 (💻 và menu ⚙️ đã bỏ)

Panel giảm từ **16 xuống 14 nút** trên trang listing (và từ 19 xuống 17 trên trang tạo/sửa listing), không bỏ chức năng nào:

- **3 nút cài đặt ⚙️ / 🔌 / 📚 → 1 nút ⚙️** cạnh 💻: bấm mở menu nhỏ gồm *Claude Code* (cổng, mã bí mật, kiểm tra kết nối, ⬆ cập nhật helper — trước là 🔌), *Claude Desktop* (Project / chat dùng chung — trước là ⚙️ cạnh 🤖) và *Quy tắc tiêu đề* (đẩy từ Project lên repo — trước là 📚). Các mục trong README cũ nhắc "bấm 🔌" / "nút 📚" giờ hiểu là: bấm ⚙️ rồi chọn mục tương ứng.
- **Hai nút Claude xếp 2 hàng cân nhau:** `💻 Claude Code (Alt+V, trước v9.88 là Alt+J)` + ⚙️; `🤖 Claude Desktop (Alt+T)` + 📥 (*Dùng tiêu đề đã copy*, vẫn là **Alt+Shift+T**; rê chuột vào 📥 và ⚙️ để xem mô tả). Nút 🤖 không còn cao 3 dòng.
- **Variations (chỉ trang tạo/sửa listing):** 3 nút dọc → **1 hàng 3 nút** `🎨 Copy` · `🎨 Dán` · `💲 Giá` (khi đang dán, nút giữa đổi thành `⏹ Dừng`; rê chuột để xem mô tả đầy đủ).
- **Bảng size:** `🔎 Link size` và `📐 Bảng size (n)` chung 1 hàng.
- **Trạng thái:** khoá API Etsy + số request hôm nay (`🔑 ⚡ 13/5.000`; chưa có khoá thì ghi `chưa có`) và công tắc thống kê (`📊 BẬT/TẮT`) chung 1 hàng; `🏷️ Đánh dấu` giữ 1 hàng riêng vì nhãn máy dài.
- Phím tắt không đổi (Alt+G, C, V, T, Shift+T, J). Id các nút giữ nguyên, chỉ 3 mục cài đặt nằm trong menu ⚙️ nên chỉ tồn tại khi menu mở.
- **Đã kiểm tra:** 17 kiểm tra panel mới (số nút, menu ⚙️ mở đúng 3 hộp thoại, nhãn ngắn, hàng Variations trên trang editor, không lỗi JS) + chụp ảnh panel; các kiểm tra cũ (Desktop, quy tắc, helper, e2e 💻) đã chỉnh theo menu và vẫn pass.

### ⬆ Helper tự cập nhật bằng nút trong 🔌 + `--tu-khoi-dong` cho Windows (v9.86, helper v1.2) — đã bỏ ở v9.92

Trước đây mỗi lần helper có bản mới bạn phải tải lại file bằng `Invoke-WebRequest`, dừng và chạy lại. Giờ làm trong 1 cú bấm; userscript **không** tải file hay chạy lệnh được, nên việc do **chính helper** làm, script chỉ ra lệnh qua `127.0.0.1`.

- **Nút ⬆ Cập nhật helper (hộp 🔌):** script gửi `POST /cap-nhat` (kèm mã bí mật). Helper tải `etsy-title-helper.js` từ **đúng 1 địa chỉ** (`raw.githubusercontent.com/tempohie-spec/etsy/main/…`, có `?t=` chống cache), rồi kiểm tra: đúng là file helper (có tiêu đề + `'use strict'` + số phiên bản), nhỏ hơn 400KB, phiên bản **lớn hơn** bản đang chạy (không bao giờ hạ cấp), và `node --check` báo cú pháp hợp lệ. Qua hết mới ghi đè, **giữ bản cũ ở `etsy-title-helper.js.bak`**, đẩy nốt ví dụ chưa push, rồi thoát để chạy lại. Chỉ cập nhật khi **bạn bấm nút**, không chạy ngầm; không cập nhật khi helper đang xử lý yêu cầu viết tiêu đề.
- **Lớp giám sát (tự chạy lại trong cùng cửa sổ):** lệnh `node etsy-title-helper.js` giờ khởi động 1 tiến trình giám sát nhỏ, rồi chạy helper thật làm tiến trình con trong cùng cửa sổ PowerShell. Sau khi cập nhật, helper thoát với mã 75 và giám sát chạy lại **file mới**; mã bí mật, cổng, tùy chọn giữ nguyên nên không phải nhập lại gì. Nếu bản mới **chết ngay khi khởi động** (trong 20 giây, mã lỗi khác 0/2/3), giám sát **khôi phục `.bak` và chạy lại bản cũ**, và hộp 🔌 báo "chạy lại nhưng vẫn là vX (đã tự khôi phục)". Ctrl+C vẫn dừng hẳn; cổng đang bị dùng hoặc tham số sai thì dừng luôn, không lặp vô hạn.
- **Hộp 🔌 báo phiên bản:** script biết phiên bản helper nó cần (v1.2). Helper cũ hơn thì *Kiểm tra kết nối* cảnh báo và gợi ý bấm ⬆; helper không chạy qua lớp giám sát (chạy kiểu cũ) thì báo cần chạy lại bằng `node etsy-title-helper.js`.
- **Lần đầu vẫn phải tải tay MỘT lần:** helper v1.1 đang chạy chưa có `/cap-nhat`. Bấm ⬆ trên helper cũ sẽ hiện đúng 2 lệnh cần chạy (Ctrl+C ở cửa sổ helper, rồi `Invoke-WebRequest … -OutFile etsy-title-helper.js` và `node etsy-title-helper.js`). Từ v1.2 trở đi chỉ cần bấm ⬆.
- **`--tu-khoi-dong` (Windows):** chạy `node etsy-title-helper.js --tu-khoi-dong` **một lần** (kèm các tùy chọn bạn muốn giữ như `--thu-muc`, `--cong`, `--model`, `--effort`, `--tuong-tac`, `--khong-git`). Helper tạo `etsy-title-helper-khoi-dong.cmd` trong thư mục Startup của bạn (`%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup`), rồi thoát. Từ lần đăng nhập Windows sau, helper tự chạy trong **1 cửa sổ thu nhỏ trên taskbar** (mở ra để xem log, đóng là dừng). Không dùng Task Scheduler/quyền Administrator. Gỡ bằng `node etsy-title-helper.js --bo-tu-khoi-dong` (hoặc xoá tệp trên). Đường dẫn Node/thư mục được ghi cố định vào tệp: sau khi cài lại Node.js sang chỗ khác hoặc đổi tùy chọn, chạy lại `--tu-khoi-dong`. Mã bí mật **không** ghi vào tệp khởi động (helper đọc `~/.etsy-title-helper-token`; `--token` kèm theo bị bỏ qua). Đường dẫn có `"`, `%` hoặc kết thúc bằng `\` bị từ chối (cmd hiểu sai). Chỉ Windows; Mac/Linux báo "chưa hỗ trợ". Nếu đang chạy helper bằng tay mà cũng bật tự khởi động, lần đăng nhập sau chỉ cần đóng bản chạy tay (hai bản cùng cổng sẽ báo "cổng đang được dùng").

**An toàn — đánh đổi cần biết:** helper chạy với **toàn quyền tài khoản Windows của bạn** (userscript thì chỉ trong trình duyệt). Vì cập nhật tải code từ repo `etsy` rồi chạy, **ai sửa được `main` của repo `etsy` (ví dụ lộ GitHub token có quyền ghi) cũng chạy được code trên máy bạn khi bạn bấm ⬆**. Việc kiểm tra (đúng file, phiên bản tăng, `node --check`) chỉ chặn file hỏng, không chống được file độc hại. Vì vậy cập nhật **chỉ chạy khi bạn bấm**, chỉ tải từ 1 địa chỉ cố định, và các token GitHub dùng cho repo `etsy` nên giữ chặt (token cho nút 📚 vốn chỉ có quyền repo `etsy-title-rules`, không đụng repo này).

**Đã kiểm tra** (helper thật, `claude` giả): giám sát chạy 2 tiến trình, `/cap-nhat` (sai token, tải OK 1.2→9.9 rồi helper tự chạy lại cùng cổng, giữ `.bak`, gọi lại không ghi đè, trang HTML/404/lỗi cú pháp/thiếu số phiên bản/file >400KB đều bị từ chối và **file không đổi**, không hạ cấp, bản chết lúc khởi động được **khôi phục**, không giám sát → 409, đang viết tiêu đề → hoãn), Ctrl+C dừng sạch, cổng bận không lặp vô hạn; `--tu-khoi-dong` (nội dung tệp `.cmd`, từ chối đường dẫn xấu, gỡ, báo "chỉ Windows" trên Linux); 14 kiểm tra e2e hộp 🔌 ↔ helper (gồm **helper v1.1 đã phát hành thật** → hướng dẫn tải tay) và các kiểm tra cũ vẫn pass. **Chưa kiểm tra trên Windows thật:** `rename` ghi đè file, `start /min` trong tệp `.cmd`, thư mục Startup thật, Ctrl+C với 2 tiến trình, và việc cập nhật khi Windows Defender/antivirus can thiệp.

### 🧹 Bỏ tính năng viết lại tiêu đề bằng API; helper mặc định Sonnet + `--effort low` (v9.85, helper v1.1) — phần helper sau đó cũng bỏ ở v9.92

- **Bỏ ✨ Claude API (Alt+H) và nút 🔑:** gỡ toàn bộ code gọi `api.anthropic.com` (bảng giá/tỷ giá/tổng chi, key, tool use), bỏ `@connect api.anthropic.com`. Còn lại 3 cách: 🤖 **Alt+T** (Claude Desktop, Project), 💻 **Alt+J** (Claude Code trên terminal), 📚 (đẩy quy tắc từ Project vào repo). Nút 📚 giờ nằm cùng hàng với 💻 và 🔌. Hộp thoại so sánh với bản gốc vẫn dùng cho 💻.
- **API key cũ được dọn:** khi nạp v9.85, nếu kho của script còn API key / cài đặt / thống kê của ✨ thì bị **xoá**, và hiện thông báo nhắc bạn vào Anthropic Console → API keys → **thu hồi (Revoke)** key đó nếu không dùng ở nơi khác (script không thu hồi hộ được).
- **Helper v1.1:** thêm `--effort <low|medium|high|xhigh|max|mac-dinh>` (mặc định **`low`**: Claude suy nghĩ ít hơn nên nhanh hơn và ít token ra hơn; `mac-dinh` = không truyền cờ, dùng mức mặc định của Claude Code), và `--model` mặc định đổi từ `haiku` sang **`sonnet`**. Giá trị chỉ nhận đúng danh sách trên (vì đi vào dòng lệnh). `/ping` và hộp 🔌 hiện thêm model + effort đang dùng.
- **Số liệu đo thật (`claude` 2.1.334/2.1.335, cùng ảnh và tiêu đề, mỗi chế độ 2 lần):**

  | Chế độ | Token vào | Token ra | Thời gian |
  |---|---|---|---|
  | Haiku, effort mặc định (`medium`) | 9.700–15.100 | 2.990–4.200 | 18–22 s |
  | Haiku, `--effort low` | ~9.700 | 1.770–2.060 | 13–14 s |
  | **Sonnet, `--effort low` (mặc định mới)** | ~9.650 | 1.110–1.270 | ~12 s |

  Mẫu rất nhỏ nên chỉ để tham khảo. **Chưa so sánh chất lượng tiêu đề** giữa các mức/model, và Sonnet có thể tốn hạn mức gói Pro nhiều hơn Haiku cho cùng số token. Nếu thấy tiêu đề hay vượt 140 ký tự, thử `--effort medium`; muốn tiết kiệm hạn mức, thử `--model haiku`.
- **Chế độ `--tuong-tac`:** phiên `claude` mở tay nên cờ của helper không áp dụng — mở bằng `claude --model sonnet --effort low` (hoặc model/mức bạn muốn).
- **Đã kiểm tra:** `claude -p` thật với Sonnet + `--effort low` qua helper; 48 kiểm tra tự động cho helper (thêm `--effort`/`--model`), 27 e2e script ↔ helper, 10 kiểm tra việc gỡ API (key cũ bị xoá + thông báo, Alt+H không còn tác dụng, 💻 và 📚 vẫn chạy), các kiểm tra 📚 (lưu quy tắc, xung đột 409) và Desktop vẫn pass. Chưa kiểm tra trên Windows thật phiên bản mới.

### 💻 Claude Code trên terminal viết lại tiêu đề: nút 💻 (Alt+J, từ v9.88 là Alt+V) + `etsy-title-helper.js` (v9.84) — đã bỏ ở v9.92

Cách thứ 3 để viết lại tiêu đề, **dùng gói Pro (không tính tiền API)** và **có "học" từ lựa chọn của bạn**
(thay cho Project, vì API / `claude -p` không dùng được Project). Script không tự gọi được terminal, nên có thêm
1 chương trình nhỏ [`etsy-title-helper.js`](etsy-title-helper.js) chạy trên **máy chính**:

```
Etsy (nút 💻 / Alt+V)  →  helper (127.0.0.1)  →  claude -p (Sonnet, effort low, chỉ được đọc file)  →  1 tiêu đề
        ↑                                                                                   │
        └──────────── hộp thoại so sánh với bản gốc  ←──────────────────────────────────────┘
```

**Cài đặt (Windows):**
1. Cài **Node.js** (bản LTS, nodejs.org) và **Claude Code** (xem hướng dẫn cài chính thức của Anthropic). Mở PowerShell gõ `claude` và đăng nhập 1 lần bằng tài khoản Pro.
2. Clone repo riêng **`etsy-title-rules`** về máy (có `title-rules.md`), tải [`etsy-title-helper.js`](https://raw.githubusercontent.com/tempohie-spec/etsy/main/etsy-title-helper.js) (chuột phải → *Lưu liên kết*) bỏ vào thư mục đó.
3. Mở PowerShell tại thư mục đó, chạy `node etsy-title-helper.js`. Helper in ra **mã bí mật**; giữ cửa sổ này mở (Ctrl+C để dừng). Từ v1.2: muốn helper tự chạy khi mở máy thì chạy thêm `node etsy-title-helper.js --tu-khoi-dong` một lần, và cập nhật helper bằng nút **⬆** trong 🔌 (xem mục v9.86).
4. Trên Etsy bấm **🔌** → dán mã bí mật vào ô Token → **Lưu** → **🔎 Kiểm tra kết nối** (phải hiện ✅ kèm phiên bản Claude Code). Lần đầu Violentmonkey có thể hỏi cho phép kết nối `127.0.0.1` — chọn cho phép.
5. Ở trang listing nguồn bấm **💻 Claude Code viết lại tiêu đề** hoặc **Alt+V** (Alt+J trước v9.88) → đợi 10–30 giây → hộp thoại **1 đề xuất + bản gốc** (giống ✨ Alt+H) → *Dùng tiêu đề đã chọn*.

**Học từ lựa chọn của bạn (`title-examples.md`):** hộp thoại có ô *"Lưu lựa chọn này vào kho ví dụ"* (mặc định bật). Khi bấm *Dùng…*, helper ghi 1 khối `ORIGINAL / CLAUDE / FINAL` vào `title-examples.md` trong thư mục của nó, **tự commit** và **đẩy lên repo** `etsy-title-rules` (gom lại 60 giây sau lần chốt cuối, và đẩy nốt khi bấm Ctrl+C; có `git pull --rebase` trước nếu máy khác đã đẩy). Mỗi lần viết sau, helper nạp **30 ví dụ gần nhất** (tối đa 6.000 ký tự) cùng `title-rules.md` vào prompt. Bỏ tích = không lưu lần đó. File là Markdown thường — mở ra xoá/sửa tay khối nào chọn nhầm. Đây là **học theo ngữ cảnh**, không phải train mô hình: ví dụ nhiều thì chỉ 30 cái gần nhất được dùng, và Claude có thể bắt chước máy móc nếu ví dụ lệch.

**Chế độ phiên `claude` mở sẵn (tuỳ chọn):** chạy `node etsy-title-helper.js --tuong-tac`. Helper ghi gói vào `inbox/` (kèm ảnh) và chờ; trong **phiên `claude` mở ở cùng thư mục** gõ **`/title`** (helper tự tạo lệnh này), Claude đọc gói, viết tiêu đề, ghi vào `outbox/` và hộp thoại trên Etsy tự hiện. Phiên nhớ cả buổi làm việc nên chat chỉnh sửa qua lại được, nhưng mỗi listing phải gõ `/title` (chờ tối đa 10 phút).

**Tuỳ chọn dòng lệnh:** `--thu-muc <đường dẫn>` (thư mục chứa `title-rules.md`, mặc định thư mục hiện tại) · `--cong <số>` (mặc định 8765, phải khớp ô *Cổng* trong 🔌) · `--model <tên>` (mặc định `sonnet` từ v9.85, trước đó `haiku`; có thể `haiku`, `opus`) · `--effort <mức>` (mặc định `low` từ v9.85; `medium`/`high`/`xhigh`/`max`, hoặc `mac-dinh` = không truyền cờ) · `--thoi-gian <giây>` · `--khong-git` · `--giu-api-key` · `--giup`.

**Chi phí / tốc độ (đo thật với `claude` 2.1.334, lúc v9.84 mặc định còn là Haiku; số liệu bản mới xem mục v9.85):** lệnh dùng `--model haiku --tools Read --system-prompt-file …` nên mỗi lần chỉ ~6–10 nghìn token (mặc định của Claude Code là ~70 nghìn token cho 1 câu hỏi nhỏ) và khoảng 10–15 giây. Vẫn **trừ vào hạn mức gói Pro**; chưa biết hạn mức này cho phép bao nhiêu lần gọi liên tục mỗi ngày. Helper **bỏ biến `ANTHROPIC_API_KEY`** khi gọi `claude` (nếu máy có biến này, `claude -p` sẽ tính tiền API thay vì dùng gói Pro; thêm `--giu-api-key` nếu muốn giữ).

**Bảo mật:**
- Helper chỉ lắng nghe **127.0.0.1**, mỗi yêu cầu phải kèm **mã bí mật** (so sánh hằng thời gian) và đúng `Host` (chống DNS rebinding); không cấp quyền CORS cho trang web. Mã bí mật lưu ở `~/.etsy-title-helper-token` (helper) và kho riêng của Violentmonkey (script), ô nhập kiểu mật khẩu, chỉ hiện 4 ký tự cuối.
- Claude chỉ được dùng công cụ **Read**; `Bash`, `Edit`, `Write`, `WebFetch`, `WebSearch` bị chặn. Tiêu đề và ảnh lấy từ Etsy chỉ là **dữ liệu** (đã dặn trong system prompt). Tiêu đề đi qua **stdin**, không qua dòng lệnh (không chèn lệnh được); `--model` chỉ nhận ký tự an toàn.
- Thư mục tạm `inbox/`, `outbox/` và file hệ thống được thêm vào `.git/info/exclude` (chỉ trên máy bạn, không sửa `.gitignore` của repo).
- Helper chạy từng yêu cầu **lần lượt**, quá hạn thì dừng hẳn tiến trình `claude`.

**Đã kiểm tra:** `claude -p` thật (2.1.334, Haiku 5.5) đọc được ảnh và trả JSON qua đúng bộ cờ trên; 43 kiểm tra tự động cho helper (xác thực, Host lạ, dữ liệu sai, ký tự đặc biệt trong tiêu đề, hàng đợi, hết giờ, chế độ tương tác, ghi ví dụ, commit + pull --rebase + push với repo từ xa) và 27 kiểm tra e2e script ↔ helper bằng `claude` giả. **Chưa kiểm tra:** chạy trên **Windows thật** (cách tìm `claude.exe`/`claude.cmd` qua shell, `taskkill` khi hết giờ, `Ctrl+C` đẩy git), phiên `claude` tương tác với lệnh `/title` thật, và hạn mức gói Pro khi gọi nhiều lần. Nếu lỗi, hộp 🔌 → *Kiểm tra kết nối* và cửa sổ helper hiện thông báo cụ thể.

### ✨ Claude API chỉ trả 1 tiêu đề + so sánh với bản gốc; sửa lỗi "xung đột" khi lưu quy tắc (v9.83) — phần Claude API đã bỏ ở v9.85

- **1 phương án + bản gốc:** ✨ Claude API giờ chỉ trả **đúng 1 tiêu đề** (tool use 1 trường `tieu_de`). System prompt dặn bỏ qua mọi chỉ dẫn "nhiều phương án" / định dạng trả lời / học từ chỉnh sửa / luồng việc nằm trong quy tắc (vốn viết cho chat), nên file `title-rules.md` có thể giữ nguyên câu chữ dùng cho Project. Hộp thoại hiện **2 ô tích chọn**: **Claude đề xuất** (mặc định, kèm 1 dòng lý do) và **Bản gốc**, mỗi ô có số ký tự/số từ để so sánh (không cảnh báo, không chặn) và sửa tay được. Chọn **Bản gốc** thì lấy dữ liệu như Alt+C thường (thông báo "dùng tiêu đề gốc"), không gắn tiêu đề gốc kèm.
- **Lỗi "File vừa bị đổi ở nơi khác (xung đột)" khi bấm 💾 Lưu vào repo lần thứ 2:** lần lưu đầu **đã thành công** (có commit trong repo), nhưng API GitHub cache các lệnh GET khoảng 60 giây nên lần bấm sau lấy nhầm mã `sha` cũ của file → GitHub báo 409. Giờ GET kèm tham số chống cache, và nếu vẫn gặp xung đột thì tự lấy lại `sha` mới nhất rồi ghi lại 1 lần. Lệnh đọc quy tắc qua API cũng chống cache nên "Tải quy tắc hiện tại" luôn ra bản mới nhất.
- Chat Claude Desktop (🤖 Alt+T) giữ nguyên cách cũ (3 phương án).

### 🔐 Quy tắc tiêu đề chuyển sang repo riêng `etsy-title-rules` (v9.82) — đã bỏ ở v9.92

**Vì sao:** repo `etsy` chứa chính file script (`@updateURL` trỏ vào `main`). GitHub token có quyền ghi repo đó sửa được **cả code chạy trên mọi máy** (các máy tự cập nhật). Token của repo quy tắc thì chỉ sửa được 1 file văn bản.

- Script giờ đọc/ghi `title-rules.md` ở repo **`tempohie-spec/etsy-title-rules`** (nhánh `main`).
- **Đọc:** có token thì đọc qua API GitHub (dùng được cả khi repo là **private**), lỗi/không có token thì thử đọc công khai (`raw.githubusercontent.com`); lỗi hết thì dùng bản đã lưu, rồi bản có sẵn trong script. File dài quá **12.000 ký tự** bị bỏ qua (tránh prompt khổng lồ tốn token mỗi lần).
- **Token cũ của v9.81 bị xoá khỏi script** ngay khi nạp v9.82 (kèm thông báo nhắc thu hồi). Token mới chỉ cần cho **repo quy tắc**.
- Nút **⬇ Tải quy tắc hiện tại** trong 📚: nếu repo mới chưa có file thì **điền sẵn nội dung ở vị trí cũ** (`etsy/title-rules.md`), bấm **💾 Lưu vào repo** để chuyển sang repo mới.

**Cách chuyển (làm 1 lần):**
1. Trên GitHub tạo repo **`etsy-title-rules`** (nên để **Private**; tích *Add a README* để có nhánh `main`).
2. GitHub → Settings → Developer settings → Fine-grained tokens → tạo token **chỉ cho repo `etsy-title-rules`**, quyền **Contents: Read and write**, đặt ngày hết hạn. **Thu hồi token cũ** của v9.81 (nếu có).
3. Ở máy chính: 📚 → dán token → (quy tắc sẽ tự điền từ vị trí cũ) → **💾 Lưu vào repo**.
4. ✅ `title-rules.md` đã được chép sang repo `etsy-title-rules` và **đã xoá khỏi repo `etsy`** (nội dung ban đầu giống bản có sẵn trong script), nên bước 3 chỉ cần khi bạn muốn sửa quy tắc bằng nút 📚; chỉ đọc quy tắc từ repo private thì cần token ở máy chính.

### 📚 Quy tắc tiêu đề lấy từ file `title-rules.md` trong repo + nút cập nhật (v9.81) — đã bỏ ở v9.92

- **Nguồn quy tắc chính thức** là file [`title-rules.md`](title-rules.md) trên nhánh `main`. Mỗi lần bấm ✨ Claude API (Alt+H),
  script tải file này (cache 5 phút; lỗi mạng thì dùng bản đã lưu; chưa từng tải được thì dùng bản có sẵn trong script) và
  gửi làm chỉ dẫn cho Claude. **Sửa file là script dùng quy tắc mới ngay, không cần tăng phiên bản hay cập nhật từng shop.**
  Thông báo sau khi Claude trả lời ghi rõ quy tắc đang dùng là bản nào.
- **Nút 📚** (cạnh 🔑): script **không đọc được Project Claude "Etsy title"** (Anthropic không có API cho Project). Cách cập nhật:
  mở Project → copy nội dung *Instructions* → bấm 📚 → dán (nút "Dán từ Clipboard") → **💾 Lưu vào repo** → script tạo 1 commit lên
  `main` sửa `title-rules.md` (có lịch sử trên GitHub). Nút "Tải quy tắc hiện tại" để lấy lại bản đang có trên repo.
- **GitHub token** (nhập 1 lần, **chỉ ở máy chính**): tạo *fine-grained personal access token* (GitHub → Settings → Developer settings),
  chọn **chỉ repo `tempohie-spec/etsy`**, quyền **Contents: Read and write**, đặt ngày hết hạn. Token lưu trong kho riêng của
  Violentmonkey, chỉ gửi tới `api.github.com` qua header; thu hồi ngay nếu nghi bị lộ. Nếu `main` bật bảo vệ nhánh thì cần cho phép
  token này ghi trực tiếp, nếu không sẽ báo lỗi 403.
- File chỉ nên chứa **phần quy tắc** (không cần câu mở đầu "You write Etsy listing titles"); các dòng bắt đầu bằng `Reply with,` bị bỏ
  khi gọi API vì API trả kết quả qua công cụ riêng.

### ✨ Gọi Claude API (Haiku) từ script: 1 nút, có tính token và tiền (v9.80) — đã bỏ ở v9.85

Ở **máy chính**, trang listing nguồn, bấm **✨ Claude API viết lại tiêu đề** (hoặc **Alt+H**): script gửi **ảnh sản phẩm đầu tiên + tiêu đề gốc** tới Claude API (mặc định `claude-haiku-5-5`), nhận **2–3 phương án** (có ⭐ đề xuất + 1 dòng lý do tiếng Việt), bạn chọn/sửa tay rồi bấm **Dùng tiêu đề đã chọn** → script chạy như Alt+C với tiêu đề đó (tiêu đề gốc đi kèm, dán ở máy ảo như phần v9.76).

- **Không tự kiểm tra/lọc bằng code:** các phương án hiện **nguyên văn** như Claude trả về (kể cả khi dài hơn 140 ký tự), bạn tự chọn và sửa. Rule Etsy nằm trong system prompt (cùng bộ rule với 🤖 Claude Desktop, giữ nguyên tên thương hiệu/nhân vật trong tiêu đề gốc); kết quả lấy qua *tool use* nên luôn đúng cấu trúc JSON.
- **Thông báo token + tiền:** mỗi lần chạy hiện *"Lần này: X vào + Y ra = Z token ≈ $… (≈ …đ) · Tổng N lần: … token ≈ $… (≈ …đ)"* trong hộp chọn và toast cuối. Số token lấy từ `usage` của API (đã gồm token của ảnh); tiền = token × giá. **Tính tiền cả khi bạn bấm Huỷ** (API đã chạy).
- **🔑 Cài đặt** (nút cạnh ✨): API key, model, giá vào/ra ($/1 triệu token, mặc định 0,10 / 0,50 theo trang giá Anthropic cho Haiku 5.5, prompt ≤ 100K token), tỷ giá (mặc định 26.000 đ/$), xem tổng chi, **Đặt lại tổng chi**, **Xoá key**. Giá đổi thì tự sửa.

**Bảo mật API key**
- Key lưu bằng `GM_setValue` (kho riêng của script trong Violentmonkey, trang Etsy không đọc được), **không** dùng localStorage/cookie; chỉ gửi trong header `x-api-key` của `GM_xmlhttpRequest` tới `api.anthropic.com` (`anonymous: true`, không cookie). Key không nằm trong URL, thông báo, Console, Clipboard, gói dữ liệu hay Google Sheet; thông báo lỗi chỉ in nội dung lỗi của API (đã che mọi chuỗi `sk-ant-…`).
- Ô nhập là kiểu mật khẩu; lưu xong chỉ hiện `sk-ant-…xxxx` (4 ký tự cuối), không điền lại key vào ô.
- **Giới hạn trung thực:** lúc bạn gõ/dán key vào hộp thoại, nó đi qua trang Etsy một lúc. Cách kín hơn: nhập trong Violentmonkey → script → tab **Values** (nếu có), thêm khoá `etsy_auto_claude_api_key_v1`. Máy bị nhiễm mã độc/tiện ích xấu thì không script nào giữ được key.
- Chỉ nhập key ở **máy chính**. Nên tạo **key riêng trong 1 workspace có hạn mức chi tiêu tháng thấp** (Anthropic Console → Spend limits), thu hồi key ngay nếu nghi bị lộ.
- Header script có thêm `@connect api.anthropic.com`: Violentmonkey sẽ hỏi cho phép kết nối lần đầu.

### Nhận link Project của Claude Code (`claude.ai/code/project/chan_…`) (v9.79)

Hộp ⚙️ của 🤖 trước đây chỉ nhận link dạng `https://claude.ai/project/<uuid>` hoặc `.../chat/<uuid>`, nên báo "chưa đúng dạng" với link Project của **Claude Code** (có Threads/Context, id dạng `chan_…`). Giờ nhận thêm `https://claude.ai/code/project/<id>` (id giữ nguyên hoa/thường) và mở bằng `claude://claude.ai/code/project/<id>?q=…`.

- Cách ghép link `claude://claude.ai` + đường dẫn web đúng như Anthropic ghi cho project/chat thường; riêng đường dẫn `/code/project/…` **chưa có tài liệu xác nhận** Claude Desktop mở được — dùng nút **🔗 Thử mở link** để kiểm tra.
- Không mở đúng Project cũng không sao: bấm Alt+T là ảnh (có tiêu đề gốc ở trên) đã nằm trong Clipboard, bạn tự mở Project rồi Ctrl+V. Thông báo của Alt+T nhắc điều này.
- Project của Claude Code dùng nhiều tài nguyên hơn chat thường (đang chọn Opus, có điều phối luồng); nên thêm vào Project instructions dòng `Answer directly in this conversation. Do not create threads or tasks.` Nếu thấy chậm/tốn hạn mức, dùng Project chat thường hoặc 1 chat riêng.

### 🤖 Dùng chung 1 Project (hoặc 1 chat) Claude cho việc viết tiêu đề (v9.78)

Trước đây mỗi lần bấm 🤖 là 1 chat mới kèm cả bộ rule. Giờ có thể **dán rule 1 lần vào 1 Project** rồi mỗi lần chỉ gửi ảnh.

**Cài 1 lần** (nút **⚙️** cạnh 🤖 trong panel):
1. Trong Claude tạo 1 **Project** (vd "Etsy title"). Bấm **📋 Copy bộ rule** trong hộp ⚙️ rồi dán vào *Instructions* của Project.
2. Mở Project đó trên **claude.ai (web)**, copy link trên thanh địa chỉ (`https://claude.ai/project/<id>`; chat thì `https://claude.ai/chat/<id>`) dán vào ô **Link Project / chat dùng chung** → **Lưu**. Nút **🔗 Thử mở link** để kiểm tra Claude Desktop có mở đúng chỗ không.

**Mỗi lần dùng:** Alt+T như cũ — script mở đúng Project/chat đó (`claude://claude.ai/project/<id>`) và đưa vào Clipboard **ảnh đầu tiên có dải chữ "ORIGINAL TITLE: …" (tiêu đề gốc) ở phía trên**. Trong Claude (với Project: bấm ô chat mới) chỉ cần **Ctrl+V → Enter**, copy tiêu đề ưng ý rồi **Alt+Shift+T** ở trang nguồn như cũ. Tiêu đề gốc nằm ngay trong ảnh nên vẫn chạy được dù app không tự điền sẵn chữ vào ô chat (link có kèm `?q=ORIGINAL TITLE: …` để điền sẵn nếu app hỗ trợ — Anthropic chỉ ghi rõ `?q=` cho chat mới).

- **Khuyên dùng Project** (mỗi tiêu đề là 1 chat mới trong Project, context gọn). Dùng 1 chat duy nhất thì lịch sử và ảnh dồn dần, chậm và tốn hạn mức hơn.
- Để trống link = hành vi cũ (chat mới mỗi lần, prompt đầy đủ, ảnh không có dải chữ).
- Chưa kiểm chứng với Claude Desktop thật: mở được `claude://claude.ai/project/<id>` đúng Project không, và `?q=` có điền sẵn được ở Project/chat không (nút Thử mở link giúp kiểm tra).

### Prompt Claude: giữ nguyên tên thương hiệu/nhân vật trong tiêu đề gốc (v9.77)

Bỏ yêu cầu "không dùng tên thương hiệu, nhân vật, phim, tác giả" khỏi prompt của 🤖 Nhờ Claude (cả bản đầy đủ lẫn bản rút gọn). Giờ prompt dặn Claude **giữ nguyên** các tên đó nếu đã có trong tiêu đề gốc (không viết lại, không thêm tên mới). Các rule còn lại (≤ 140 ký tự, < 15 từ, danh từ sản phẩm 1 lần, không lặp, không từ chủ quan/quà tặng/giá-ship/màu phôi, không bịa thông tin) giữ nguyên.

### 🤖 Nhờ Claude Desktop viết lại tiêu đề (v9.76, dùng ở MÁY CHÍNH)

Không gọi API, không cần key: script mở **Claude Desktop** với prompt + ảnh đầu tiên, Claude đưa 2–3 phương án tiêu đề theo rule Etsy (Seller Handbook) và skill `etsy-title-tag`; bạn chọn 1 phương án rồi script đưa nó vào dữ liệu listing để các máy ảo dán.

**Cách dùng (ở trang listing NGUON, máy chính có cài Claude Desktop):**
1. Bấm **🤖 Nhờ Claude viết lại tiêu đề** (hoặc **Alt+T**). Script copy **ảnh sản phẩm đầu tiên** (bỏ ảnh nghi là bảng size, bản 794px) vào Clipboard dạng ảnh và mở link `claude://claude.ai/new?q=…` — Claude Desktop hiện lên với prompt đã điền sẵn (tiêu đề gốc + rule).
2. Trong Claude: **Ctrl+V** (dán ảnh) → **Enter** (gửi).
3. Claude trả lời 2–3 phương án (⭐ đề xuất), mỗi phương án 1 dòng lý do (số ký tự/số từ, rule áp dụng) + tiêu đề trong **khối code**. Bấm nút **Copy** ở tiêu đề ưng ý.
4. Quay lại trang listing nguồn, bấm **📥 Dùng tiêu đề đã copy** (hoặc **Alt+Shift+T**). Script kiểm tra (1 dòng, ≤ 140 ký tự; tự bỏ khối code ```` ``` ````, dấu ngoặc kép, số thứ tự) rồi chạy như **Alt+C** (chỉ lấy dữ liệu, không tải ảnh) nhưng dùng tiêu đề Claude. Dữ liệu nằm trong Clipboard, dán ở máy ảo bằng Alt+V như thường.

**Ở máy ảo (Alt+V):** hộp thoại có 2 ô — **Claude viết lại (mặc định)** và **Bản gốc** (tiêu đề gốc của listing nguồn). Cột "Tên sản phẩm" trên Sheet vẫn ghi tiêu đề gốc. Tag giữ nguyên như listing nguồn.

**Prompt gửi Claude** (rút từ `etsy-title-tag`): 3 phương án khác chiến lược (loại sản phẩm lên đầu / câu chữ thiết kế lên đầu / mùa vụ-dịp lên đầu), ≤ 140 ký tự, < 15 từ, danh từ sản phẩm đúng 1 lần trong 60 ký tự đầu, chỉ dùng thông tin thấy trên ảnh/tiêu đề gốc (không bịa chất liệu/size/cá nhân hoá), không lặp từ, không từ chủ quan/cụm quà tặng/giá-ship/màu phôi, đếm ký tự bằng code. (Từ v9.77: **giữ nguyên** tên thương hiệu/nhân vật/phim có sẵn trong tiêu đề gốc, không thêm tên mới — không còn yêu cầu Claude bỏ chúng.) Viết bằng tiếng Anh (ít ký tự mã hoá nên link ngắn); lời giải thích trả lời bằng tiếng Việt. Link dài quá ~2.000 ký tự (tiêu đề rất dài/nhiều dấu) thì tự dùng bản prompt rút gọn.

**Lưu ý**
- Cần Claude Desktop (đã đăng nhập) và cho phép trình duyệt mở link `claude://` (lần đầu trình duyệt hỏi; có thể tích "luôn cho phép").
- Không copy được ảnh vào Clipboard thì script **tải ảnh về thư mục Tải xuống** và báo — kéo ảnh vào ô chat.
- Dùng hạn mức gói của bạn trên Claude Desktop (không tính tiền API).
- Thay đổi định dạng gói dữ liệu: có thêm `|||ORIG|||<tiêu đề gốc>` sau mã nguồn (`|||SRC|||<id>`), chỉ khi dùng tiêu đề Claude. Máy ảo còn bản cũ vẫn dán được (dán tiêu đề Claude), chỉ mất mã nguồn nên chưa đánh dấu "đã đăng" — cập nhật lên 9.76 ở các máy ảo.

### Hộp thoại gọn hơn: tiêu đề luôn có 2 ô, bỏ phần Tag và các cảnh báo (v9.75)

- **Tiêu đề luôn có 2 ô** để tích chọn: **Tự sửa theo rule** (mặc định) và **Bản gốc**, kể cả khi rule không đổi gì (khi đó 2 ô giống nhau). Hộp thoại **chọn ảnh / Custom options** luôn có phần này; nếu không có ảnh/Custom options thì hộp thoại riêng chỉ hiện khi rule thật sự đổi tiêu đề (không đổi gì thì dán thẳng như cũ).
- **Tag giữ nguyên** đúng như listing nguồn: không xử lý, không hiển thị trong hộp thoại (bỏ toàn bộ phần xử lý tag của v9.72: cắt 13 tag/20 ký tự, bỏ trùng, chuyển cụm `gift for …` xuống tag). Cụm `Gift for …` vẫn bị bỏ khỏi tiêu đề nhưng không còn được thêm vào tag.
- **Bỏ mọi cảnh báo ⚠️** trong hộp thoại: cảnh báo tiêu đề (số từ, từ lặp, nhiều danh từ, thương hiệu), cảnh báo tag, và chữ ⚠️ ở nhãn "nghi là bảng size". Vẫn giữ các dòng 🧹 cho biết rule đã bỏ gì khỏi tiêu đề.
- **Bỏ 2 thông báo** "Listing này đang có N ảnh, còn chỗ cho M ảnh…" và "Thư viện của bạn có N ảnh bảng size…". Chỉ còn **1 cảnh báo ngắn khi vượt giới hạn**: `Quá 20 ảnh: chọn N, chỉ còn chỗ cho M` (nút dán bị khoá tới khi chọn lại cho đủ chỗ). Khung "Ảnh mới thêm vào cuối lưới…" (khi listing đích đã có ảnh) được rút còn 1 dòng.

### Hộp thoại chọn ảnh: sửa lỗi không thấy ảnh, tiêu đề 2 ô chọn, link listing nguồn (v9.74)

- **Sửa lỗi không hiện ảnh:** từ v9.72, phần "Tiêu đề & Tag" + "Custom options" chiếm gần hết chiều cao hộp thoại nên lưới ảnh bị ép còn vài pixel (chỉ thấy các viền cam). Giờ cả phần thân hộp thoại **cuộn được** (từ thông tin listing đến lưới ảnh), còn dòng "Sau khi upload xong" và nút **Bắt đầu dán + upload / Huỷ** luôn nằm cố định ở đáy. Đã thử ở màn hình 800×860 và 1000×600.
- **Tiêu đề: 2 ô, tích chọn dùng bản nào:** **Tự sửa theo rule** (mặc định) và **Bản gốc**, mỗi ô sửa tay được, có đếm ký tự riêng. Bấm hoặc gõ vào ô nào thì tự tích ô đó. Nếu rule không đổi gì ở tiêu đề thì chỉ hiện 1 ô. Phần **Tag giữ nguyên** như cũ (ô sửa tay + nút ↩ Bản gốc).
- **"Listing nguồn" là link** mở trang listing nguồn (`https://www.etsy.com/listing/<id>`) ở tab mới.
- Bỏ dòng hướng dẫn "Bấm nút ✂️ trên ảnh #1…" (nút ✂️ trên ảnh #1 vẫn còn).

### Cột "Tên sản phẩm" trên Sheet luôn là tiêu đề gốc (v9.73)

Từ v9.72, tiêu đề dán vào Etsy có thể đã được làm sạch/sửa tay. Cột F của Google Sheet vẫn ghi **tiêu đề gốc của listing nguồn** (đúng như trên trang nguồn), để dễ đối chiếu sản phẩm. Chỉ ảnh hưởng tên ghi lên Sheet, không đổi gì ở tiêu đề dán vào Etsy.

### Tự làm sạch tiêu đề + tag theo rule Etsy khi dán (v9.72)

> **Từ v9.75 chỉ còn xử lý TIÊU ĐỀ, tag giữ nguyên** — phần Tag và cảnh báo bên dưới đã bỏ, xem mục v9.75.

Khi **Alt+V**, script áp các rule của Etsy (Seller Handbook "New Guidance for Listing Titles" + Help Center) lên tiêu đề/tag lấy từ listing nguồn. **Không gọi API, không tốn tiền**, và chỉ là *đề xuất* — bạn xem/sửa trong hộp thoại trước khi dán.

**Tiêu đề**
- Bỏ cụm bán hàng: `free shipping`, `on sale`, `30% off`, `discount`, `bestseller`, `trending`...
- Bỏ từ chủ quan: `perfect`, `beautiful`, `amazing`, `stunning`...
- Bỏ cụm quà tặng (`Gift for Him`, `Gift for Dog Lovers`, chữ `Gift` lẻ); `gift box/card/bag...` là sản phẩm nên giữ. Cụm `gift for …` (≤ 20 ký tự) được chuyển xuống thành tag nếu còn chỗ.
- Bỏ đoạn lặp (đoạn mà mọi từ đã có trong 1 đoạn trước đó), tự cắt nếu quá **140 ký tự** (bỏ dần đoạn cuối).
- Chỉ **cảnh báo, không tự sửa**: từ 15 từ trở lên, từ lặp, nhiều danh từ sản phẩm (`shirt, tee, hoodie`), tên thương hiệu/nhân vật dễ dính bản quyền (script không tự thay/viết lại những từ này).

**Tag**
- Tối đa **13** tag, mỗi tag ≤ **20 ký tự** (dài hơn thì rút gọn bớt từ cuối, không được thì bỏ), bỏ tag trùng (không phân biệt hoa/thường, số ít/số nhiều), bỏ ký tự Etsy không cho phép, không để tag bắt đầu bằng `'` hay `-`.
- Cảnh báo tag 1 từ và khi chưa đủ 13 tag.

**Hộp thoại**
- Chung hộp thoại chọn ảnh/Custom options nếu có (không thêm hộp thoại thứ hai); không có ảnh/Custom options thì hiện hộp thoại riêng. Có ô sửa tay tiêu đề + tag (đếm ký tự/tag trực tiếp), nút **↩ Bản gốc**, và danh sách việc đã làm / cảnh báo.
- Dữ liệu đã sạch và không có cảnh báo tiêu đề thì **không hiện gì**, dán thẳng như cũ.
- Bỏ tick **Luôn hiện phần này khi dán** → lần sau tự dán bản đã làm sạch (thông báo ghi "🧹 đã tự làm sạch"); **Alt+Shift+V** vẫn ép hiện hộp thoại.
- Tên sản phẩm ghi vào cột F của Google Sheet là **tiêu đề gốc** của listing nguồn, không phải bản đã làm sạch/sửa tay (xem v9.73).
- Chưa làm (mức 2): nhờ AI viết lại câu chữ — cần Claude API và tốn phí.

### Dọn code: bỏ phần kiểm tra tạm đã xong (v9.71)

Bỏ các thứ chỉ dùng cho đợt chuyển đổi Sheet vừa rồi (không đổi chức năng đang dùng):

- **Bỏ cảnh báo "mã Apps Script cũ"** (v9.70): thông báo vàng, chữ "mã Sheet cũ" trên panel, dòng cảnh báo trong hộp 🏷️ và số `phienBanMa` trong mã Apps Script. Cảnh báo này còn báo nhầm khi mã dán đã có cột "Tên sản phẩm" nhưng thiếu số phiên bản.
- **Bỏ hàm `doiIdThanhLink`** khỏi mã Apps Script (chỉ chạy 1 lần để đổi các dòng cũ từ số ID thành link). Script vẫn đọc được cả dòng cũ (số ID) lẫn dòng mới (link).
- Vẫn giữ: nút **Kiểm tra kết nối**, cột **Tên sản phẩm**, thông báo lỗi Google chi tiết và tự giãn nhịp khi đồng bộ lỗi (v9.61).
- Mã Apps Script đã triển khai trên Sheet **không cần dán lại**: bỏ số phiên bản chỉ làm mã gọn hơn, bản đang chạy vẫn tương thích.

### Tự báo khi mã Apps Script trên Sheet còn bản cũ (v9.70)

Cập nhật userscript **không** tự cập nhật mã Apps Script trên Google (2 thứ riêng) — nên sau v9.69 có thể Sheet vẫn chạy mã cũ, không có cột "Tên sản phẩm". Mã Apps Script giờ trả về số phiên bản (`phienBanMa`), script so với số cần có:

- Mã cũ: hiện thông báo vàng kèm cách cập nhật (1 lần mỗi lần tải trang), nút trên panel đổi thành **"· ⚠️ mã Sheet cũ"**, và hộp 🏷️ Đánh dấu listing ghi rõ cảnh báo.
- Bấm **Kiểm tra** trong hộp 🏷️: báo "Mã Apps Script là bản mới (có cột "Tên sản phẩm")" nếu đã đúng bản.
- Lưu ý: phải dán **mã copy từ bản script ≥ 9.70** (nút 📋 Copy mã Apps Script) rồi **Triển khai → Phiên bản mới**; copy từ bản script cũ thì vẫn ra mã cũ.

### Thêm cột "Tên sản phẩm" vào Sheet (v9.69)

- Mỗi dòng ✅ "đã đăng" ghi thêm **cột F: Tên sản phẩm** (tiêu đề listing lúc dán, gọn khoảng trắng, tối đa 300 ký tự). Các cột A–E giữ nguyên nên script đọc Sheet không bị ảnh hưởng.
- Tên bắt đầu bằng `=`, `+`, `-` hoặc `@` được thêm dấu `'` phía trước để Google Sheets không hiểu nhầm là công thức.
- **Cần cập nhật mã Apps Script** (1 lần): 🏷️ Đánh dấu listing → **📋 Copy mã Apps Script** → dán đè mã cũ → Lưu → Triển khai → Quản lý các bản triển khai → ✏️ → Phiên bản mới → Triển khai (giữ nguyên URL). Mã mới tự thêm tiêu đề "Tên sản phẩm" vào ô F1 của Sheet đang có.
- Các dòng đã ghi trước đó **không có tên** (script không biết tên của chúng); chỉ các lần đăng từ bản 9.69 trở đi mới có. Chưa cập nhật mã Apps Script thì Sheet vẫn chạy như cũ, chỉ thiếu cột F.

### Sheet chỉ ghi "đã đăng", cột B là link sản phẩm (v9.65)

- **📋 "đã lấy" cũng chỉ lưu ở máy này** (giống 👁 từ v9.64). Google Sheet giờ chỉ nhận ✅ "đã đăng" — thứ duy nhất cần chia sẻ giữa các máy. Sự kiện xem/lấy còn trong hàng chờ từ bản cũ được bỏ.
- **Cột B ghi link sản phẩm** `https://www.etsy.com/listing/<id>` thay vì chỉ số ID (bấm vào là mở listing). Script đọc được cả dòng cũ (số ID) lẫn dòng mới (link).
- **Cần cập nhật mã Apps Script** (chỉ 1 lần): 🏷️ Đánh dấu listing → **📋 Copy mã Apps Script** → dán đè toàn bộ mã trong Apps Script → Lưu → Triển khai → Quản lý các bản triển khai → ✏️ → Phiên bản: **Phiên bản mới** → Triển khai (giữ nguyên URL). Chưa cập nhật thì Sheet vẫn chạy như cũ (cột B là số ID).
- **Đổi các dòng cũ thành link** (tuỳ chọn): trong trình soạn thảo Apps Script chọn hàm `doiIdThanhLink` → **Chạy** 1 lần.

### Sheet gọn hơn, ít gọi Google hơn: không gửi "đã xem", đọc thưa khi ngồi yên (v9.64)

- **👁 "đã xem" chỉ lưu ở máy này**, không gửi lên Google Sheet nữa (chiếm phần lớn số dòng mà chỉ có ích ở máy nguồn). 📋 "đã lấy" và ✅ "đã đăng" vẫn gửi như cũ. Sự kiện "xem" còn sót trong hàng chờ từ bản cũ được bỏ, không gửi. Các dòng "xem" đã có trên Sheet vẫn đọc bình thường.
- **Nhịp đọc Sheet theo thao tác:** trong 2 phút sau lần thao tác cuối (chuột, phím, cuộn) đọc mỗi 10s; ngồi yên quá 2 phút thì 60s/lần; thao tác lại là về 10s ngay ở lượt kế tiếp. Mở trang, quay lại tab, bấm Publish vẫn đồng bộ ngay.

### Rà lỗi: tạm nghỉ đồng bộ, tên file, nút tải ảnh (v9.63)

- **Tạm nghỉ đồng bộ (v9.61) không còn phạt nhầm:** request bị huỷ vì chuyển trang không bị tính là lỗi nữa (trước đó trang kế tiếp có thể phải chờ tới 10s mới đồng bộ). Lỗi lần đầu chưa nghỉ; từ lần 2 mới nghỉ 20s → 40s → … tối đa 3 phút.
- **Lỗi 403 "Access Denied / You need access"** giờ báo thẳng cách sửa: Triển khai → Quản lý các bản triển khai → ✏️ → Thực thi "Tôi", truy cập "Bất kỳ ai" → Phiên bản mới.
- **Tên file:** bỏ thêm dấu `\`, ký tự điều khiển và dấu chấm/khoảng trắng ở cuối tên (Windows không cho), áp dụng cho mọi lần tải ảnh.
- **Nút ⬇ tải ảnh:** không quét toàn bộ trang mỗi 500ms khi trang không có dải thumbnail, và không tính lại vị trí khi tab đang ẩn.

### Pop-up cảnh báo khi máy chưa đặt nhãn (v9.62)

Mỗi lần ghi nhận **xem / lấy dữ liệu / đăng** mà máy này chưa đặt "Nhãn máy" trong 🏷️ Đánh dấu listing, trên cùng màn hình hiện pop-up vàng **"⚠️ Máy này CHƯA ĐẶT NHÃN"** (nói rõ vừa ghi nhận hành động nào).

- Có nút **🏷️ Đặt nhãn ngay** (mở thẳng hộp cài đặt) và **Đóng**; pop-up không chặn thao tác, ghi nhận liên tiếp chỉ cập nhật nội dung chứ không chồng nhiều cái.
- Thay cho thông báo nhỏ 8 giây trước đây (chỉ hiện khi bấm Publish).
- Đã đặt nhãn thì không hiện.

### Lỗi đồng bộ Sheet (403): hiện lý do thật + tự giãn nhịp (v9.61)

Khi Google trả về trang HTML thay vì JSON (403/429...), thông báo lỗi giờ kèm **đoạn chữ đầu trang lỗi của Google** (vd "Google nói: ...vượt quá hạn mức...") và ghi ra Console, để biết đúng nguyên nhân thay vì chỉ "dữ liệu lạ".

- Đồng bộ lỗi thì **tạm nghỉ tăng dần** 10s → 20s → 40s ... tối đa 3 phút (lưu chung nên mọi tab/trình duyệt cùng nghỉ), không dập Google mỗi 10s nữa. Có kết nối lại thì trở về nhịp 10s.
- Nút **Đồng bộ ngay** và lúc bấm **Publish** vẫn gửi ngay, không bị chặn bởi thời gian nghỉ.
- Sự kiện chưa gửi vẫn nằm trong hàng chờ của máy và tự gửi khi Sheet dùng lại được.

### Nút ⬇ tải ảnh đang xem ở góc ảnh chính (v9.60)

Trên trang `/listing/...`, góc trên-trái của ảnh chính có nút **⬇**. Bấm vào là tải **ảnh đang hiển thị** (bản full size `il_fullxfull`), tên file = **tiêu đề sản phẩm** (đã bỏ ký tự cấm như `/ : * ? " < > |`, tối đa 100 ký tự).

- Ảnh chính được tìm theo hình học (ảnh lớn nhất nằm trong khung carousel, không tính dải thumbnail) nên vẫn đúng khi bấm mũi tên hoặc chọn thumbnail khác; ảnh được xác định lúc **bấm** nút.
- Nếu đang hiện video thì nút ẩn / báo không có ảnh chính.
- Dùng lại cơ chế tải sẵn có (blob → GM_download, có dự phòng), nên không cần cấp thêm quyền.
- Tải nhiều ảnh cùng 1 listing sẽ trùng tên: trình duyệt tự thêm `(1)`, `(2)`... vào cuối.

### Nhãn hiện nhanh hơn: đồng bộ Sheet 10s, ngay khi mở trang/quay lại tab, gửi ngay khi Publish (v9.59)

Nguyên nhân nhãn chậm dù Sheet đã có dữ liệu: chu kỳ đọc Sheet 60s, trang mới chờ ~2s mới đọc, khoá đồng bộ 20s bị kẹt khi chuyển trang giữa lúc đang đồng bộ, lệnh gửi khi Publish bị hoãn 1,5s (và mất nếu chuyển trang), và vẽ lại nhãn trễ 500ms.

- Đọc Sheet mỗi **10s** (chỉ khi tab đang hiển thị), khoá chống đồng bộ trùng rút còn 8s, có chủ khoá và tự nhả khi rời trang.
- Đọc Sheet **ngay** khi mở trang, khi quay lại tab (`visibilitychange`) hoặc lấy lại tiêu điểm cửa sổ.
- Nút **Publish** gửi sự kiện "đã đăng" lên Sheet **ngay lập tức** (đo thực tế ~0,2s).
- Vẽ lại nhãn sau 100ms khi lưới thay đổi; nếu có yêu cầu đồng bộ lúc đang đồng bộ thì tự chạy lại ngay sau đó.
- Giới hạn: Google Apps Script không đẩy dữ liệu về máy khác được, nên nhãn từ máy khác hiện tối đa sau ~10s (hoặc ngay khi mở/quay lại tab, sau 1 lượt gọi Sheet ~1–3s). Nhãn do chính máy này ghi hiện tức thì.

### Sửa lỗi: thẻ trùng listing không có nhãn (v9.58)

Triệu chứng: một số listing (vd đơn 4493811737) **không hiện nhãn "đã đăng ở shop nào" trên thumbnail** dù trang listing của chính nó vẫn
ghi đủ "Đã đăng ở Shop A, Shop B" (tức dữ liệu có, chỉ nhãn trên lưới thiếu). Nguyên nhân: `timCacTheListing()` chỉ lấy **thẻ đầu
tiên của mỗi mã listing trên cả trang**. Etsy hay hiện cùng 1 listing ở nhiều chỗ (shop: hàng "Featured/Popular items" rồi lại "All items";
kết quả tìm kiếm: quảng cáo + kết quả thường) nên thẻ đầu nhận nhãn, các thẻ trùng phía sau không.

Sửa:
- Hàm mới `timMoiTheListing()`: lấy **mọi thẻ** của mỗi listing (vẫn chỉ phần tử ngoài cùng trong mỗi thẻ; bỏ phần tử lồng bên trong cùng mã như
  nút tim/khối ảnh), nhãn gắn lên **tất cả** các thẻ. Mini thống kê của Etsy API vẫn dùng hàm cũ.
- **Vẽ lại định kỳ 2,5s** (chỉ khi tab đang hiện, chỉ thêm nhãn còn thiếu): Etsy/HeyEtsy có thể vẽ lại nội dung thẻ (rê chuột, tải ảnh) làm mất nhãn
  mà không có node mới nào mang `data-listing-id` để bộ theo dõi DOM nhận ra.
- Đo vị trí nhãn chỉ khi nội dung hoặc bề rộng thẻ đổi (tránh đo layout mỗi lần vẽ lại).

Đã thử bằng Chromium với trang shop có hàng Featured + All items trùng listing, thẻ lồng nhiều phần tử cùng mã, xoá nhãn rồi chờ tự vẽ lại; bản 9.57
chạy cùng bài thử cho đúng triệu chứng trên (thẻ trùng ở "All items" không có nhãn).

### Nhãn chỉ hiện tên tài khoản đã đăng, sát mép phải ảnh (v9.57)

- **Chỉ còn tên các tài khoản đã đăng** (mỗi tài khoản một dòng, "✅ Tên"). Bỏ dòng 📋👁 và các nhãn "Đã xem" / "Đã lấy" trên lưới; listing chưa
  đăng ở tài khoản nào thì **không có nhãn**. Thông tin 👁 / 📋 vẫn có ở tooltip (rê chuột vào nhãn) và ở dòng tóm tắt dưới tiêu đề trang listing.
- Nhãn **dính sát mép phải** của ảnh (lề 0, chỉ bo góc bên trái). Không còn né nút tim nữa: nút tim của Etsy hiện lên **trên** nhãn khi rê chuột
  nên có thể che đuôi vài ký tự của 1–2 dòng đầu lúc đó. Vẫn tránh tag bên trái ("Popular now"…): tên vừa chỗ thì ở góc trên, dài hơn thì tự
  hạ xuống dưới tag để không bị cắt.

### Nhãn hiện đủ tên mọi tài khoản đã đăng, mỗi tài khoản một dòng (v9.56)

Trước đây nhãn gộp "✅ A, B +1" (chỉ 2 tên đầu). Giờ **mỗi tài khoản đã đăng một dòng riêng** (mới đăng nhất ở trên), tối đa 10 dòng, quá thì
dòng cuối ghi "+N tài khoản nữa". Dưới các dòng tài khoản có 1 dòng nhỏ 📋👁 (đã lấy dữ liệu / đã xem) nếu có; chưa đăng ở đâu thì vẫn là nhãn
đơn "📋 Đã lấy 👁" (xanh dương) hoặc "👁 Đã xem" (xám). Rê chuột vào nhãn vẫn thấy thời điểm đầy đủ.

Vị trí tự tránh các thứ của Etsy (`datViTriNhanDanhDau()`): đo vị trí thật của **nút tim** và **tag bên trái** ("Popular now"…) trên từng thẻ:
- nhãn dời sang trái đủ để không đè nút tim, giới hạn bề rộng để không tràn sang tag / ra ngoài ảnh;
- tên **vừa chỗ bên cạnh** tag + tim thì giữ ở góc trên-phải; tên **dài không vừa** thì tự **hạ xuống dưới hàng tag + tim** để hiện đủ bề rộng
  (chỉ khi tên dài hơn cả bề rộng thẻ mới bị cắt "…").
Chuyển trang / thẻ nạp thêm khi cuộn thì vẽ lại, không bị nhân đôi dòng.

### Ghi chú "đang đăng listing nào" theo từng tab + nghe Publish trên mọi trang (v9.55)

Triệu chứng: dùng Alt+V nhưng đôi khi listing không được ghi "✅ đã đăng" (đã điền đủ URL, mã, nhãn). Hai nguyên nhân đã sửa:

1. **Ghi chú dùng chung cho cả trình duyệt.** Alt+V lưu ghi chú "listing nguồn X đang được soạn" vào 1 chỗ chung (`GM_setValue`). Mở 2 tab
   soạn, Alt+V listing A ở tab 1 rồi Alt+V listing B ở tab 2 thì ghi chú bị ghi đè thành B → bấm Publish ở tab 1 đánh dấu **nhầm B** (rồi xoá
   ghi chú), A và B đều không được đánh dấu đúng. Giờ ghi chú lưu **theo từng tab** (`sessionStorage`: riêng mỗi tab, giữ qua F5 và chuyển
   trang nội bộ của Etsy). Không dùng được `sessionStorage` thì quay lại kho chung cũ để vẫn chạy.
2. **Chỉ nghe click Publish khi trang soạn được tải trực tiếp.** Userscript chạy 1 lần mỗi lần tải trang; Etsy chuyển trang nội bộ (không tải
   lại) thì không chạy lại — vào trang soạn bằng "Copy listing" từ trang danh sách sẽ không có ai nghe click. Giờ phần nghe click gắn trên
   **mọi trang etsy.com**, và kiểm tra đường dẫn (`/your/shops/me/listing-editor`) **ngay lúc click**; nút "Publish" ở trang khác hoặc nút
   "Publish copy with changes" không bị tính, chỉ nút "Publish" cuối cùng.

Thử bằng Chromium với 2 tab chung 1 trình duyệt: Alt+V A (tab 1), Alt+V B (tab 2) → Publish tab 1 đánh dấu đúng A, tab 2 đánh dấu đúng B;
Alt+V → F5 → Publish vẫn đúng; vào trang soạn bằng `pushState` (không tải lại) vẫn nghe được; Publish ở trang khác không bị tính. Bản 9.54 chạy
cùng bài thử đó cho kết quả sai (tab 1 đánh dấu nhầm B).

Chưa sửa (có thể làm tiếp): vẫn ghi nhận **ngay lúc click Publish**, chưa đợi Etsy báo đăng thành công (Etsy báo lỗi thiếu thông tin rồi bạn
bấm Publish lần 2 thì lần 2 không có ghi chú). Dấu 👁 "đã xem" cũng chỉ ghi khi tải trang trực tiếp, chưa theo dõi chuyển trang nội bộ.

### Chọn ảnh + chọn/sửa Custom options trong MỘT hộp thoại (v9.54)

Trước đây Alt+V hỏi 2 lần: hộp thoại Custom options (v9.53) lúc bắt đầu dán, rồi hộp thoại chọn ảnh ở bước upload. Giờ gộp thành
**một hộp thoại mở ngay lúc bắt đầu Alt+V**, trước khi dán bất cứ thứ gì:

- Phần **⚙️ Custom options** ở trên (có thể thu gọn): tick/sửa/đổi thứ tự/xoá/thêm ô như v9.53.
- Phần **chọn ảnh** ở dưới: tick, đổi thứ tự, ✂️ thumbnail ảnh #1, "Sau khi upload xong: Publish / dừng lại" như trước.
- Nút **"Bắt đầu dán + upload"**: dán tiêu đề + tag + các Custom options đã chọn/sửa → mở tab Photo & Video → upload đúng các ảnh đã
  chọn, **không hỏi lại**. **"Huỷ (không dán)"** = không dán gì.
- **Chọn 0 ảnh** vẫn bấm được: chỉ dán tiêu đề + tag + Custom options, không upload.
- Kiểm tra trước khi bắt đầu: ô Custom option được tick phải có tên; ô List of options phải có ít nhất 1 lựa chọn (lỗi hiện ngay
  trong phần Custom options).
- Số chỗ trống ảnh trong hộp thoại là **ước lượng lúc bắt đầu** (Etsy giữ sẵn nội dung các tab trong DOM). Tới bước upload script đo lại
  thật; nếu số ảnh đã chọn không còn vừa thì báo và mở lại hộp chọn ảnh thường. Nếu lúc upload listing thực tế đã có ảnh thì không
  tự Publish và không chỉnh thumbnail.
- Listing **không có Custom options**: hộp thoại chỉ có phần chọn ảnh. Clipboard **không có ảnh** (chỉ có Custom options): vẫn dùng hộp
  thoại Custom options riêng của v9.53. Ô "Luôn hiện phần này khi dán" (trong phần Custom options): tắt thì Custom options dán thẳng,
  không hỏi (hộp chọn ảnh vẫn hiện); Alt+Shift+V luôn hiện lại phần Custom options.

Đã thử trên một trang soạn listing giả (ô tiêu đề/tag, Add field → Text box / List of options, khung upload ảnh có thẻ "đang upload"):
1 hộp thoại chung với 3 ảnh + 2 ô Custom; sửa tên ô, bỏ tick 1 ô, bỏ chọn 1 ảnh → dán đúng 1 ô đã sửa + upload đúng 2 ảnh, không hiện hộp
thoại lần 2; huỷ, 0 ảnh, tên ô trống, không có Custom/không có ảnh đều đúng.

### Chọn / sửa Custom options trước khi dán (v9.53)

Khi dán (Alt+V hoặc nút 📝) mà Clipboard có Custom options (ô cá nhân hoá), một hộp thoại hiện ra **trước khi script bắt đầu dán**:
- **Tick** ô nào sẽ được tạo (bỏ tick = bỏ qua ô đó); bỏ tick hết thì vẫn dán tiêu đề + tag, không tạo Custom option nào.
- **Sửa** tên ô (tối đa 45 ký tự), hướng dẫn (tối đa 120 ký tự), đổi kiểu **Text box ↔ List of options**, sửa các lựa chọn
  (mỗi dòng 1 lựa chọn, tối đa 45 ký tự/lựa chọn, dòng trống bị bỏ).
- **Đổi thứ tự** (▲▼), **xoá** (✕), **➕ thêm ô mới**.
- Kiểm tra trước khi dán: ô được tick phải có tên; ô List of options phải có ít nhất 1 lựa chọn.
- **Huỷ** = không dán gì cả (Clipboard giữ nguyên, không ghi nhớ listing nguồn). Chỉnh sửa chỉ áp dụng cho lần dán này, không đổi
  Clipboard hay listing nguồn.
- Ô **"Luôn hỏi trước khi dán"** (mặc định bật): tắt thì Alt+V dán thẳng như trước; **Alt+Shift+V** (hoặc Shift + bấm nút 📝) luôn hiện lại
  hộp thoại. Listing không có Custom options thì không hiện hộp thoại.

### Không tự tắt Visible dòng "Sold out" khi dán variations/giá từ Google Sheets (v9.52)

Dán variations và "Chỉ điền giá" từ bảng Google Sheets trước đây tự tắt Visible những dòng có chữ "Sold out" (vd "Onesie (Sold out)").
Giờ **mọi dòng có giá đều để Visible**, dòng "Sold out" được xử lý như các dòng khác; dòng nào không có giá ở cột đã chọn vẫn bị bỏ qua
(Etsy khoá Visible khi giá trống). Dòng thông báo "🙈 Tạo nhưng tắt Visible" trong hộp xem trước cũng bỏ. "Copy variations" từ listing
nguồn thì vẫn giữ nguyên trạng thái Visible của từng option ở nguồn — chỉ có đường dán từ Sheets thay đổi.

### Ảnh thiếu/lỗi thì không tự Publish (v9.51)

Khi chọn "Bấm hộ Publish", script giờ **kiểm tra lần cuối trên trang** ngay trước khi bấm (sau khi chờ thêm 1,5s để Etsy kịp
hiện toast lỗi của ảnh cuối), có bất kỳ dấu hiệu nào thì **không Publish** (`kiemTraAnhTruocPublish()`):

| Dấu hiệu | Ví dụ thông báo |
|---|---|
| Có ảnh không lấy được từ listing nguồn (mạng lỗi lúc tải) | "1 ảnh không lấy được từ listing nguồn" |
| Số ảnh Etsy đếm ít hơn số cần có (ảnh cũ + ảnh vừa upload) | "Etsy chỉ có 12/14 ảnh" |
| Etsy đang hiện toast lỗi upload | "Etsy đang báo lỗi "File not uploaded…"" |
| Còn ảnh đang quay spinner | "còn 2 ảnh đang xử lý" |
| Chỉnh thumbnail chưa xong (đã có từ v9.45) | "thumbnail chưa chỉnh xong" |

Thông báo cuối chuyển đỏ, ghi "⛔ KHÔNG bấm Publish vì: …" và hiện tới khi bấm ẩn; bạn kiểm tra ảnh rồi tự bấm Publish. Trước
đây, ảnh nguồn tải lỗi vẫn upload phần còn lại rồi Publish luôn, chỉ ghi "(lỗi N ảnh)". Lô upload lỗi/quá giờ thì vẫn như cũ:
dừng ngay, không Publish.

### Nhãn đánh dấu sang góc phải + dọn code chẩn đoán đã dùng xong (v9.50)

Đồng bộ Google Sheet đã chạy (nguyên nhân cuối cùng: web app phải để **"Người có quyền truy cập: Bất kỳ ai"**). Không cần chia sẻ
chính Google Sheet công khai — web app "Thực thi dưới dạng: Tôi" đã ghi bằng quyền của chủ Sheet.

**Nhãn chuyển sang góc trên-PHẢI ảnh**: góc trái là tag của Etsy ("Popular now", "Bestseller"...) bị nhãn che mất. Nhãn rộng tối
đa 60% ảnh và nằm dưới nút tim của Etsy (cùng góc phải, hiện khi rê chuột) nên nút tim vẫn bấm được.

**Bỏ các đoạn chẩn đoán** (vấn đề tương ứng đã giải quyết/kiểm chứng xong), giữ log vận hành (tiến độ 5s, "xử lý xong sau Xs",
lỗi lô, kiểm tra mạng, nén ảnh, đánh dấu):
- log phần tử spinner (đã xác nhận là `WtSpinner`); in HTML mục ảnh khi không thấy thẻ (đã sửa bằng thẻ tạm `thumbnail-loading`);
  in HTML các thẻ khi số ảnh lệch (lỗi đếm video đã sửa); cảnh báo "Gom nhóm thẻ ảnh không chắc chắn" (lưới mới luôn hiện, vô hại);
- log id/field-cha của ô upload mỗi lô (rút còn "Lô N: đã nhồi X ảnh"); log dung lượng từng ảnh (đã có log "Nén X KB → Y KB");
  log toạ độ thumbnail (đã kiểm chứng trên Etsy thật, lệch 0,47px);
- hàm `chuKyThe` không còn ai gọi (sót lại từ tính năng tự sắp xếp ảnh đã bỏ);
- gửi Sheet chỉ còn 1 cách: GM **không cookie**. Bỏ "GM có cookie" (đăng nhập nhiều tài khoản Google → Google chuyển sang `/u/1/` →
  404) và "fetch trang" (Etsy chặn CORS) — cả hai đã chứng minh không dùng được. Lỗi vẫn báo thẳng cách sửa: 401/đòi đăng nhập →
  đổi quyền "Bất kỳ ai"; bị chuyển `/u/N/` → nhầm tài khoản; 404 → kiểm tra URL; "Sai mã bí mật".

### Gọi Google Sheet thử lần lượt 3 cách, nhớ cách chạy được (v9.49)

v9.48 vẫn lỗi: mở thẳng URL web app trên trình duyệt trả `{"ok":true}` (URL, Sheet, mã bí mật đều đúng) nhưng `GM_xmlhttpRequest`
của script nhận 401/404 — kể cả không kèm cookie. Thay vì đoán tầng nào gây ra, `goiSheetDanhDau()` giờ thử lần lượt:
**GM không cookie → GM có cookie → `fetch` của chính trang** (`credentials: 'omit'`; Apps Script trả CORS `*`). Cách nào chạy được
thì nhớ lại (`etsy_auto_danh_dau_cach_gui_v1`) để lần sau dùng trước. Apps Script tự báo lỗi (vd sai mã bí mật) thì dừng luôn,
không thử cách khác. Cả 3 đều lỗi thì thông báo ghi chi tiết từng cách — mã HTTP, máy chủ cuối, tiêu đề trang lỗi — và Console in
300 ký tự đầu phản hồi, để chẩn đoán bằng dữ liệu thật.

### Sửa lỗi 404 khi kết nối Google Sheet (v9.48)

Lần cài đầu tiên báo "Sheet trả về dữ liệu lạ (mã 404)". Một nguyên nhân hay gặp của Apps Script: trình duyệt đăng nhập **nhiều
tài khoản Google**, request mang cookie khiến Google chuyển nhầm sang tài khoản không sở hữu Sheet và trả 404. Web app đã mở cho
"Bất kỳ ai" nên không cần đăng nhập → request tới Sheet giờ gửi **không kèm cookie** (`anonymous: true`). Thông báo lỗi cũng chỉ rõ
hơn: 404 → kiểm tra URL (ô "URL ứng dụng web", đuôi `/exec`, không phải `/dev` hay mã triển khai); bị đòi đăng nhập → đổi quyền truy
cập thành "Bất kỳ ai".

### Đánh dấu listing: 👁 đã xem · 📋 đã lấy dữ liệu · ✅ đã đăng ở máy nào — đồng bộ qua Google Sheet (v9.47)

Nhãn ở góc ảnh (từ v9.50: **góc trên-phải**) của từng thẻ sản phẩm trên mọi lưới etsy.com (tìm kiếm, shop, danh mục...), kèm 1 dòng tóm tắt
ngay dưới tiêu đề trang listing. Rê chuột lên nhãn để xem đầy đủ thời điểm.

| Nhãn | Ghi khi nào | Ở máy nào |
|---|---|---|
| 👁 Đã xem (xám) | mở trang `/listing/<mã>` và ở lại ≥ 3s | máy duyệt nguồn |
| 📋 Đã lấy (xanh dương) | bấm Alt+G / Alt+C trên listing đó | máy duyệt nguồn |
| ✅ *nhãn máy* (xanh lá) | bấm **Publish** trên trang tạo/sửa listing sau khi dán (Alt+V) dữ liệu của listing đó | máy đích (máy ảo) |

- Gói dữ liệu Alt+G/Alt+C giờ mang theo **mã listing nguồn** (`tiêu đề|||SRC|||<mã>|||TAGS|||...`), máy đích nhờ đó biết đang
  đăng lại listing nào. Bản script cũ gặp dấu này sẽ chặn dán và nhắc cập nhật (cơ chế có sẵn) — **mọi máy cần lên 9.47**.
- "Đã đăng" bắt cả lần bấm "Publish" của bạn lẫn của script (Bấm hộ Publish); 1 lần dán chỉ tính 1 lần đăng; dán xong quá 12
  giờ mới Publish thì không tính.
- **Nhãn máy tự đặt** cho từng máy ảo (vd "VM1 – Shop A") trong nút **🏷️ Đánh dấu** trên panel.

**Đồng bộ giữa các máy (Google Sheet)** — kho của script là riêng từng trình duyệt, máy ảo không ghi thẳng được vào máy chính,
nên mọi sự kiện được gửi lên 1 Google Sheet chung (Apps Script web app do bạn tạo) và mỗi máy đọc về mỗi 60s (khi tab đang hiện):
1. Tạo Google Sheet → Extensions → Apps Script. Trong hộp 🏷️ bấm **Tạo mã** rồi **📋 Copy mã Apps Script** (đã điền sẵn mã bí mật),
   dán thay toàn bộ mã mẫu, Save.
2. Deploy → New deployment → Web app: Execute as **Me**, Who has access **Anyone** → copy Web app URL (đuôi `/exec`).
3. Trên **mọi máy**: mở 🏷️, nhập nhãn máy riêng + **cùng URL và mã bí mật** → Kiểm tra kết nối → Lưu.

Sheet (tab "DanhDau") chỉ lưu thời điểm, mã listing, loại, nhãn máy. Script đọc tiếp theo **số dòng** — đừng xoá/sắp xếp lại dòng.
Chưa cài Sheet vẫn dùng được, chỉ là nhãn giới hạn trong trình duyệt đó. Gửi lỗi (mất mạng) thì sự kiện nằm chờ và tự gửi lại lần sau;
nhiều tab mở cùng lúc chỉ 1 tab đồng bộ mỗi 20s. Kho giữ tối đa 30.000 listing (bỏ mục cũ nhất). Thêm `@connect script.google.com`
và `script.googleusercontent.com` (Violentmonkey có thể hỏi quyền lần đầu).

Đã thử: mã Apps Script chạy trên Google Sheet giả lập (từ chối sai mã bí mật, bỏ sự kiện sai, đọc tiếp theo con trỏ); Chromium với 2
"máy" tách biệt — máy chính xem 3s → 👁, Alt+C → 📋 + gói có mã nguồn; máy ảo Alt+V → bấm Publish → ✅ "VM1 – Shop A" lên Sheet;
máy chính mở trang tìm kiếm → nhãn "✅ VM1 – Shop A 👁📋" đúng góc trên-trái ảnh, thẻ nạp thêm khi cuộn cũng tự có nhãn.

### Nhồi tối đa 20 ảnh một lần (v9.46)

Đo thực tế 14 ảnh (đều dưới 1MB): script chia 2 lô × 7 ảnh mất 9,5s + 12,2s ≈ 22s; thả tay cả 14 ảnh một lần ≈ 15s. Phần
chậm hơn đến từ việc chia lô: cuối mỗi lô đường truyền gần như rảnh (chờ ảnh chậm nhất), cộng ~1–2s xác nhận mỗi lô.

- `KICH_THUOC_LO_UPLOAD` **7 → 20** (Etsy cho tối đa 20 ảnh/listing ⇒ thực tế là nhồi hết một lần).
- Thời hạn chờ **tăng theo số ảnh của lô** (`thoiHanChoLo()`): 90s là cho lô 7 ảnh (~13s/ảnh), lô lớn hơn được chia thêm
  tương ứng — 14 ảnh 180s, 20 ảnh 258s. Thông báo tiến độ hiện đúng thời hạn của lô.
- Rủi ro đã biết: lỗi 400 "File not uploaded" từng gặp khi nhồi 8 ảnh **nặng** (1,1–1,6MB) — nay ảnh đã được nén dưới 1MB.
  Nếu Etsy lại báo lỗi này, script dừng ngay (không thử lại); khi đó hạ `KICH_THUOC_LO_UPLOAD` xuống lại.

### Chỉnh thumbnail ảnh đầu ngay trong bảng chọn ảnh (v9.45)

Hộp thoại "Adjust thumbnail" của Etsy (HTML thật người dùng gửi) dùng thư viện `react-zoom-pan-pinch`: ảnh phủ kín khung ở
zoom 1, vị trí ghi ở `transform: translate3d(tx, ty, 0) scale(s)`, thanh zoom là `<input type="range" min=1 max=2>`; ba khung
xem trước Square/Portrait/Landscape đều tính từ cùng một vùng. Người dùng đã thử trực tiếp trên trang thật: script đặt thanh
zoom → scale đổi; giả lập kéo chuột +60/+40px → vị trí đổi đúng +60/+40px. Vì vậy làm được trọn vẹn, **ảnh gốc không bị cắt**:

1. Trong bảng chọn ảnh (chỉ khi listing đích chưa có ảnh), ảnh **#1** có nút **✂️**. Bấm vào mở khung chỉnh: kéo ảnh, thanh
   zoom 1–2 (giống Etsy), cuộn chuột để phóng, "Về giữa", xem trước Square/Portrait/Landscape. Lưu xong nút thành **✂️✓**.
   Cấu hình lưu dạng chuẩn hoá `{zoom, cx, cy}` (tâm khung rơi vào điểm nào của ảnh) nên không phụ thuộc kích thước khung.
   Đổi thứ tự làm ảnh khác lên #1 thì chỉ cấu hình của ảnh đang ở #1 lúc bấm upload được dùng.
2. Upload xong, **trước khi Publish**: script bấm "Adjust thumbnails" (`data-testid="adjust_thumbnail_button"`), đặt zoom,
   tính khoảng cần kéo từ `transform` hiện tại rồi giả lập kéo, đọc lại và chỉnh tối đa 3 lần, rồi bấm **Apply**.
3. Nếu kéo không có tác dụng: để hộp thoại mở (zoom đã đặt) cho bạn kéo nốt. Chỉnh thumbnail chưa xong thì **không tự Publish**
   (tránh đăng bán với thumbnail sai); thông báo cuối ghi rõ và hiện tới khi bấm ẩn.

Thử trên Chromium: khung chỉnh dùng chuột thật trả về `{zoom: 1.6, cx: 0.41, cy: 0.57}`; hộp thoại Etsy giả lập (khung 456px,
kéo 1:1, zoom quanh tâm, kẹp biên) nhận đúng vị trí, lệch 0,3px, rồi bấm Apply.

### Tự nhận ra lỗi mạng tới Etsy + thông báo hiện liên tục suốt quá trình upload (v9.44)

Giữ nguyên cấu hình (lô 7 ảnh, chờ tối đa 90s/lô, nén ảnh dưới 1MB). Phân tích log trước cho thấy lần kẹt trùng với lúc chính
request của Etsy (`nav-badge-counts`) bị `ERR_TIMED_OUT` liên tục — mạng tới etsy.com chập chờn, không phải lỗi script.

**Tự kiểm tra mạng** (`taoTheoDoiMang()`): suốt quá trình upload, cứ 10s script gửi 1 request rất nhỏ
(`HEAD /robots.txt`, cùng nguồn etsy.com, không cache, không cookie):
- phản hồi dưới 3s → 🌐 ổn; 3–8s → ⚠️ chậm; quá 8s không phản hồi → ⚠️ chập chờn; lỗi kết nối hoặc máy mất mạng → ⚠️.
- `fetch` chỉ báo lỗi khi lỗi mạng thật — mọi mã HTTP (kể cả 404) vẫn tính là mạng thông.
- Khi một lô bị dừng, thông báo dừng kèm **kết luận có phải do mạng không**, ví dụ "4/9 lần kiểm tra mạng tới Etsy bị lỗi/không
  phản hồi — nhiều khả năng do mạng (thử tắt VPN/proxy hoặc đổi mạng rồi chạy lại)" hoặc "Mạng tới Etsy ổn trong suốt quá
  trình — không phải do mạng". Mỗi lần kiểm tra xấu cũng được ghi vào Console.

**Thông báo hiện liên tục**: từ lúc lấy ảnh tới khi xong, thông báo không tự ẩn sau 4s nữa mà cập nhật liên tục:
- lúc lấy ảnh: "Đã lấy x/y ảnh..."; lúc chờ Etsy: "Lô 2/3: Etsy đã xử lý 5/7 ảnh — 25s/90s · Tổng: xong 7/20 ảnh" (cập nhật mỗi giây);
- dòng cuối luôn là tình trạng mạng tới Etsy; mạng xấu thì thông báo chuyển sang màu cam.
- Thông báo dừng/lỗi hiện tới khi **bấm vào để ẩn**; thông báo hoàn tất hiện 15s. Các tính năng khác vẫn tự ẩn sau 4s như cũ.

### Chờ mỗi lô tối đa 90s + tự nén ảnh xuống dưới 1MB trước khi upload (v9.43)

Log v9.42 xác nhận 30s ngắn hơn thời gian upload thật (tới giây 30 cả 7 ảnh 1,1–1,6MB vẫn "Image is uploading").
Người dùng chọn dùng cả 2 cách:

- `THOI_HAN_CHO_ETSY_XU_LY_ANH` **30s → 90s** (khớp dữ liệu cũ: lô xong thật lâu nhất ~89s). Vẫn giữ quy tắc v9.39: lô nào
  lỗi/quá giờ thì dừng luôn, không thử lại, không tải ảnh xuống máy.
- **Nén ảnh trước khi upload** (`nenAnhChoEtsy()`, chỉ trong luồng upload, không ảnh hưởng tính năng tải ảnh xuống máy):
  - Ảnh ≤ 1MB hoặc GIF → **giữ nguyên file gốc** (không nén lại vô ích).
  - Ảnh nặng hơn → thu về cạnh ngắn **2000px** (mức Etsy khuyên), nền trắng (PNG trong suốt), lưu JPEG chất lượng 0.9,
    hạ dần tới 0.7; vẫn nặng thì thu nhỏ thêm 15%/lần. Lỗi gì cũng giữ ảnh gốc, không làm hỏng bước upload.
  - Thử trên ảnh giống ảnh nguồn thật: 1399KB → 755KB, 1336KB → 724KB (2000×2000, chất lượng 0.9). Console in
    "Nén ...: X KB → Y KB" cho từng ảnh.

### Đếm cả thẻ "đang upload" của Etsy (v9.42)

HTML thật người dùng gửi (log tự in của v9.40) cho thấy: lúc đang upload, Etsy vẽ **thẻ tạm**
`data-testid="thumbnail-loading"` (ảnh blob mờ `opacity: 0.4` + `WtSpinner` "Image is uploading"), thẻ này **chưa có**
`aria-roledescription="sortable"` — nên log luôn báo "0 thẻ mới xuất hiện" trong lúc upload. Giờ thẻ ảnh gồm cả 2 loại
(`SELECTOR_THE_MEDIA`), mỗi thẻ chỉ đếm 1 lần (`locTheNgoaiCung()`).

Cùng log đó xác nhận cách nhận biết dự phòng của v9.40 chạy đúng: "Etsy đếm 7 ảnh (trước lô: 0), **7 spinner** trong
mục ảnh" suốt 30s → tới giây thứ 30 Etsy **thật sự vẫn đang upload** cả 7 ảnh (mỗi ảnh 1,1–1,6MB; Etsy khuyên dưới 1MB).
Dừng ở lô 1 lúc đó là do mốc 30s ngắn hơn thời gian upload thật, không phải script đếm sai.

### Sửa lỗi của v9.40: listing trống bị báo "đã đầy 20 ảnh" (v9.41)

v9.40 thêm luật "không thấy ô *Add photos N remaining* thì coi như listing đã đầy" (cho lô cuối làm đầy 20 ảnh, lúc Etsy
có thể ẩn ô đó). Sai: listing **trống** cũng không có ô này — Etsy hiện khung "Drag and drop files or Upload" thay thế —
nên script báo "Lưới đang có 20 ảnh, còn chỗ cho 0 ảnh" và không upload.

Sửa:
- `soAnhTheoTrang()` bỏ luật đoán đó. Thay bằng luật chắc chắn ngược lại: thấy khung "Drag and drop" và không có thẻ nào
  → listing đang có **0 ảnh**.
- Trường hợp lô cuối làm đầy listing chỉ được xử lý **bên trong** bước chờ lô: không đọc được số của Etsy, lô này đúng
  bằng phần còn thiếu tới giới hạn, và khung "Drag and drop" không hiện → mới coi là Etsy đã đếm đủ.
- Đã chạy thử 4 trạng thái: listing trống, lô đầu trên listing trống, listing đang có 7 ảnh, lô cuối làm đầy 20 ảnh.

### Lưới ảnh kiểu mới: script đếm "0 thẻ" dù Etsy đã nhận ảnh (v9.40)

Log thực tế: nhồi lô 1 (7 ảnh), suốt 30s script báo "0 thẻ đang có trên lưới, 0/7 thẻ mới xuất hiện" rồi dừng vì hết
giờ — trong khi màn hình có **7 thẻ đang quay spinner** và ô Etsy ghi "Add photos **13 remaining**" (đã nhận 7 ảnh).
Layout trang lúc này khác trước: ô "Add videos" và "Add photos" nằm **xen trong lưới** ảnh. Khối có id image/photo bao
quanh `<input>` (vùng quét thẻ từ v9.32) không còn chứa các thẻ ảnh, nên đếm ra 0.

Sửa:
- **Mở rộng vùng tìm thẻ**: khối quanh `<input>` không có thẻ nào thì tìm trong **cả mục "Photo and video"**
  (`timKhoiMucAnh()`: tổ tiên nhỏ nhất của ô chọn ảnh có chứa dòng "Add up to N photos"). Vẫn không quét cả trang,
  để không dính danh sách Options của Custom options (lỗi v9.32).
- **Thêm cách nhận biết "xong" không phụ thuộc thẻ**: số ảnh Etsy tự đếm (từ "N remaining") đã tăng đủ số ảnh của lô
  **và** không còn spinner nào đang hiện trong mục ảnh (giữ ổn định qua 2 lần kiểm tra). Kể cả khi Etsy đổi markup làm
  script không nhận ra thẻ ảnh, lô vẫn được nhận là xong đúng lúc.
- Log tiến độ mỗi 5s in thêm "Etsy đếm X ảnh (trước lô: Y), Z spinner trong mục ảnh". Nếu sau 10s Etsy đã nhận ảnh mà
  script vẫn không thấy thẻ mới, Console in HTML mục ảnh (một lần) để gửi lại sửa selector.

### Chờ mỗi lô tối đa 30s, lỗi là dừng luôn, bỏ tải ảnh thiếu xuống máy (v9.39)

Theo yêu cầu người dùng:
- `THOI_HAN_CHO_ETSY_XU_LY_ANH` giảm **120s → 30s**. Lô nào sau 30s Etsy chưa xử lý xong thì coi là lỗi. Đánh đổi: dữ liệu
  cũ cho thấy có lô xong thật mất tới ~50–89s; những lô đó giờ sẽ bị dừng dù ảnh có thể vẫn đang lên tiếp phía Etsy —
  thông báo dừng nhắc chờ một chút rồi kiểm tra lưới trước khi tự thêm ảnh, tránh trùng.
- **Không thử lại nữa**: lô nào lỗi (Etsy báo lỗi thật, hết chỗ, hoặc quá 30s) thì **dừng luôn**, không nhồi các lô sau
  (bỏ `SO_LAN_THU_LAI_LO` và bước chờ lưới yên `choLuoiYenLang()`).
- **Bỏ phương án dự phòng tải ảnh còn thiếu xuống máy** (`taiCacFileConLaiXuongMay()`, có từ v9.24).
- Thông báo dừng ghi rõ lô số mấy, lý do, đã lên bao nhiêu/tổng, và hiện **15s** thay vì 4s. `hienThongBao()` nhận thêm
  tham số thời gian hiện (mặc định 4s) — 2 thông báo cũ của thư viện bảng size vốn truyền 8–9s nhưng trước đây bị bỏ qua,
  giờ hiện đúng thời lượng đó.

Bước tải ảnh từ listing nguồn (12s/lần, tự thử lại 2 lần khi mạng chậm) và các bước chờ nút Publish giữ nguyên.

### Nhận bảng size cả khi alt không ghi "size chart" (v9.38)

Trước đây script chỉ nhận bảng size qua **alt** của ảnh (`size chart`, `size guide`, `measurement`, `chart`...).
Gặp thực tế: listing có 5 ảnh bảng size liền nhau, nhưng chỉ 3 ảnh có alt kiểu "May include: ... color chart ... size
chart" (Etsy tự mô tả); 2 ảnh còn lại alt chỉ là "*tiêu đề listing* image 9" / "image 10" nên bị tick nhầm.

Không dùng cách "nhớ mặt ảnh" vì listing nguồn lấy từ nhiều shop, mỗi shop một kiểu bảng size. Thay vào đó xét
**cả danh sách ảnh** của listing nguồn (`danhDauBangSize()`), thêm 2 luật áp dụng được cho mọi shop:

1. **Kẹp giữa** (`kep`): ảnh nằm giữa 2 ảnh đã biết là bảng size, cách nhau tối đa 3 ảnh → cũng là bảng size (shop gom
   bảng size thành 1 cụm). Giới hạn 3 để 1 alt nhận nhầm (vd áo "birth chart" khớp chữ "chart") không kéo cả
   listing vào.
2. **Cùng kích thước** (`kichthuoc`): chiều rộng gốc (`data-original-image-width` trên ảnh lớn của carousel) **trùng**
   với một bảng size đã biết **và khác** chiều rộng phổ biến nhất của ảnh sản phẩm → bảng size (bảng size làm từ
   template riêng nên kích thước khác ảnh mockup; ví dụ trên: áo đều 2000px, bảng size 3000/2700px).

Hai luật chỉ chạy khi listing có **ít nhất 1 ảnh** được alt nhận là bảng size. Kết quả chỉ là bỏ tick sẵn, vẫn tick lại
được. Console in rõ ảnh nào được nhận thêm và vì sao. Việc chấm điểm diễn ra ở **trang nguồn** (lúc Alt+G/Alt+C), nên trang
nguồn cần chạy bản 9.38. Áp dụng cho cả bảng chọn ảnh upload, tải ảnh xuống máy và hộp thoại lấy link bảng size.

### Video bị đếm nhầm thành ảnh (v9.37)

Listing chỉ có **1 video, 0 ảnh** nhưng bảng chọn ảnh báo "Listing này đang có **1** ảnh" và khoá luôn lựa chọn
"Bấm hộ Publish" (lựa chọn đó chỉ mở khi lưới đích trống). Nguyên nhân: thẻ video nằm **chung lưới kéo-thả** với
ảnh (cùng `aria-roledescription="sortable"`), nên `layCacTheAnh()` đếm cả video.

Sửa:
- **Số ảnh đang có lấy theo con số chính Etsy tính**: "Add up to 20 photos" trừ "N remaining" của ô *Add photos*
  (ô này chỉ đếm ảnh, không đếm video). Không đọc được hai số đó thì mới đếm thẻ trên lưới như cũ. Nếu hai cách lệch
  nhau, Console in cảnh báo kèm HTML các thẻ để gửi lại.
- **Bỏ thẻ video khỏi lưới khi đếm/chờ ảnh mới**: thẻ có `<video>`/`<source>`, ảnh có src `.mp4`/`/video/`, hoặc
  nút/nhãn (không phải `<img>`) có aria-label/title/data-testid chứa "video"/"play". Không xét `alt` của ảnh vì
  Etsy có thể lấy tiêu đề listing làm alt (vd "Video Game Shirt" sẽ làm mọi ảnh bị coi là video).
- **Chốt an toàn**: nếu số thẻ bị coi là video nhiều hơn số video Etsy báo (đọc từ "and 2 videos" trừ "N remaining"
  của ô *Add video*; không đọc được thì tối đa 2), coi như nhận diện nhầm và đếm tất cả như trước v9.37.

### Trình duyệt tự "nhớ" lại lựa chọn Publish/Dừng lần trước — ép lại bằng JS (v9.12)

Sau v9.11, người dùng báo: chọn **"Bấm hộ Publish..."** một lần, thì **lần mở bảng chọn kế tiếp** tự
động tích sẵn **"Bấm hộ Publish..."** làm mặc định — dù HTML vẫn ghi `checked` ở "Dừng lại, tôi tự
bấm lưu" như v9.11 đã đổi. Nguyên nhân: đây không phải là trang được tải lại thực sự (Etsy là SPA,
chuyển trang bằng `pushState`), và tính năng "nhớ lại giá trị form" của trình duyệt có thể áp dụng
theo `name` của input NGAY CẢ KHI các phần tử radio đó được tạo mới hoàn toàn ở lần mở hộp thoại sau
— thuộc tính `checked` ghi trong chuỗi HTML chỉ set `defaultChecked`, không đảm bảo thắng được giá
trị trình duyệt tự phục hồi.

Sửa bằng cách **ép lại bằng JavaScript ngay sau khi chèn HTML** (`oRadio.checked = true` trên đúng
input `value="khong"`), không chỉ dựa vào thuộc tính `checked` trong chuỗi HTML — gán trực tiếp
thuộc tính `.checked` của phần tử luôn thắng mọi giá trị trình duyệt tự phục hồi. Đồng thời thêm
`autocomplete="off"` cho cả 2 input để giảm khả năng trình duyệt can thiệp từ đầu.

### Đổi mặc định về "Dừng lại, tôi tự bấm lưu" (v9.11)

2 lựa chọn sau khi upload (xem mục "Publish tự động xuyên suốt" bên dưới) trước đây mặc định chọn
sẵn **"Bấm hộ Publish copy with changes"** — tức nếu không để ý bấm đổi, script sẽ tự đăng bán công
khai ngay, một hành động khó lùi lại. Đổi mặc định sang **"Dừng lại, tôi tự bấm lưu"** để an toàn
hơn: sau khi upload xong script luôn dừng lại chờ, người dùng phải **chủ động** tick sang Publish
nếu thực sự muốn đăng ngay, thay vì phải chủ động tick RA để tránh đăng nhầm.

### Copy link ảnh bảng size ngay trong bảng chọn, dán thẳng vào thư viện (v9.9)

Trước đây, muốn thêm một ảnh vào **thư viện ảnh bảng size của riêng bạn** (mục "Thư viện ảnh bảng
size" phía dưới), phải tự mở ảnh đó ra, copy link bằng tay rồi gõ/dán vào ô nhập của hộp thoại quản
lý (nút "📐 Ảnh bảng size" trên panel). Với những ảnh script đã tự nhận ra là "nghi là bảng size"
ngay trong bảng chọn ảnh upload (`moBangChonAnh`), việc đó là thừa vì link đã có sẵn trong tay script.

Hai chỗ được thêm:

1. **Bảng chọn ảnh upload**: mỗi ảnh đang bị bỏ tick vì nghi là bảng size giờ có thêm nút nhỏ 📋 ở
   góc trên-phải. Bấm vào để copy link ảnh đó (link full size gốc, không phải link thumbnail đang
   hiển thị) vào Clipboard hệ thống, dùng chung đường `ghiClipboard()` đã có sẵn (thử cả
   `GM_setClipboard` lẫn `navigator.clipboard.writeText`).
2. **Hộp thoại "Quản lý ảnh bảng size"**: thêm nút **"📋 Dán"** cạnh ô nhập link. Bấm vào sẽ đọc
   thẳng Clipboard hệ thống (`docClipboard()`), điền vào ô rồi tự bấm "Thêm" luôn — không cần tự
   click vào ô và bấm Ctrl+V bằng tay.

Luồng dùng: mở bảng chọn ảnh upload → thấy ảnh nghi là bảng size ưng ý → bấm 📋 trên ảnh đó → mở nút
"Ảnh bảng size" trên panel → bấm "📋 Dán" → ảnh được thêm ngay vào thư viện, dùng lại cho mọi lần
upload sau này.


### Sắp xếp bằng kéo-thả trong bảng chọn (v9.6)

Khác hẳn với việc kéo-thả trên **lưới ảnh thật của Etsy** (không làm được — xem mục "KHÔNG tự động
hoá được từ userscript" phía dưới), kéo-thả **trong chính hộp thoại của script** không hề dính giới
hạn `isTrusted`: đây là hộp thoại do script tự vẽ, người dùng thật sự cầm chuột kéo, không phải sự
kiện giả lập gửi vào trang Etsy — nên dùng thẳng HTML5 Drag and Drop API (`dragstart`/`dragover`/
`drop`) là an toàn.

Chỉ ảnh **đã chọn** mới kéo được (`draggable="true"`). Thả 1 ảnh lên ảnh khác sẽ chèn ảnh đang kéo
vào **ngay trước** vị trí ảnh đích (sau khi đã rút ảnh đang kéo ra khỏi danh sách) — nên thả lên
đúng người hàng xóm liền sau nó (theo hướng kéo xuống) sẽ không thấy đổi gì, vì "chèn trước đích"
lúc đó trùng khớp vị trí cũ; muốn hoán đổi 2 ảnh liền kề thì dùng nút `◀`/`▶` sẽ trực quan hơn. Nút
`◀`/`▶` vẫn giữ nguyên song song, không bớt đi khi có kéo-thả.

### Publish tự động xuyên suốt, bỏ Save as draft và hộp thoại xác nhận riêng (v9.5 → v9.6)

Bảng chọn giờ chỉ còn **2** lựa chọn sau khi upload (trước là 3): **Bấm hộ Publish copy with changes**
(mặc định, tick sẵn) và **Dừng lại, tôi tự bấm lưu**. Bỏ hẳn lựa chọn "Save as draft" riêng, và bỏ
luôn hộp thoại `window.confirm()` riêng của script trước khi bấm Publish (v9.6) — theo yêu cầu của
người dùng khi đã tin tưởng vào toàn bộ luồng (nguồn ảnh + thư viện bảng size + sắp xếp thứ tự).

Etsy tự có **chuỗi hộp thoại xác nhận thật của riêng nó** sau khi bấm "Publish copy with changes",
nên bấm 1 nút là chưa đủ:

1. Bấm nút **"Publish copy with changes"** trên trang chỉnh sửa.
2. **(Tuỳ chọn, không phải lúc nào cũng hiện)** Nếu Etsy phát hiện vấn đề với listing (ví dụ "A wide
   price range" — giá bán chênh lệch quá rộng), hiện hộp thoại "There is 1 factor that may affect
   this listing's performance" với 2 nút: nút phụ **"Skip and continue"** (bỏ qua, tiếp tục đăng) và
   nút chính **"Edit listing"** (quay lại sửa). Script chờ tối đa 3s xem hộp thoại này có xuất hiện
   không; nếu có, bấm đúng **"Skip and continue"** — bấm nhầm "Edit listing" sẽ đưa bạn ra khỏi luồng
   đăng bán.
3. Hộp thoại xác nhận cuối cùng "You are about to publish a new listing" (có nhắc phí $0.20/listing)
   — script chờ tối đa 8s rồi bấm nút **"Publish"**.

⚠️ **Cả 2 nút ở bước 2 và 3 đều mang chung `id="shop-manager--listing-publish"`** trên trang thật
(Etsy tái sử dụng id cho nút chính của mỗi hộp thoại, bất kể nhãn) — nên `timNutTheoNhan()` **tuyệt
đối không được dùng `id` để tìm**, chỉ tìm theo đúng chữ hiển thị (`textContent` khớp chính xác,
không phải khớp một phần) mới phân biệt được "Edit listing" và "Publish".

Nếu ở bước nào không tìm thấy đúng nút (Etsy đổi giao diện, hộp thoại chưa kịp hiện...), script dừng
lại và báo rõ trong toast — không đoán bừa hay bấm nhầm nút khác.

### Thư viện ảnh bảng size của riêng bạn — nút 📐 (v9.0)

Vì bước "đưa ảnh mới lên đầu" không tự động hoá được (xem mục dưới), cách duy nhất để ảnh bảng size
luôn nằm **đúng ở cuối** lưới mà không cần kéo tay là: xoá hết ảnh bảng size cũ trong listing đích
trước (đưa `soAnhCu` về càng gần 0 càng tốt, lý tưởng là đúng 0), rồi để script nhồi ảnh theo
**đúng thứ tự mong muốn ngay từ đầu** — không cần sắp xếp lại sau đó nữa.

Nút **📐 Ảnh bảng size (N)** trên panel mở bảng quản lý một danh sách URL ảnh **dùng chung cho mọi
lần upload sau này** (không gắn với 1 listing cụ thể):

- Dán link ảnh vào ô, bấm **Thêm** (hoặc Enter). Ảnh hiện thumbnail ngay để kiểm tra link đúng.
- Nút **↑ / ↓** đổi thứ tự, **✕** xoá — mọi thay đổi lưu ngay lập tức (`GM_setValue`), không cần bấm
  "Lưu" riêng.
- Cố tình dùng nút Lên/Xuống thay vì kéo-thả: đây là bài học từ chính bước sắp xếp lưới ảnh chính —
  kéo-thả cần giả lập sự kiện mà trình duyệt chặn (xem mục "KHÔNG tự động hoá được" bên dưới); nút
  Lên/Xuống là thao tác bấm chuột thật của người dùng nên không dính giới hạn đó.

Khi `Alt+V` có ảnh để upload: nếu thư viện đang có N ảnh, script trừ luôn N khỏi số chỗ còn lại
**trước khi** cho bạn chọn ảnh sản phẩm (báo rõ trong bảng chọn), rồi tự tải + nhồi N ảnh đó vào
**sau cùng** ảnh sản phẩm bạn chọn, đúng thứ tự đã sắp trong thư viện. Nếu chỗ trống trên listing
còn ít hơn số ảnh trong thư viện, script báo lỗi ngay từ đầu thay vì để bạn chọn ảnh sản phẩm rồi
mới phát hiện không đủ chỗ.

### Thêm ảnh bảng size từ máy tính, không chỉ từ link (v9.17)

Trước v9.17, thư viện 📐 chỉ nhận **link URL** (dán vào ô hoặc bấm 📋 Dán) — ảnh bảng size tự thiết
kế/chụp màn hình nằm sẵn trong máy tính, không có ở đâu trên mạng, thì không thêm vào được.

Nút **📁 Thêm ảnh từ máy tính...** trong hộp thoại "Quản lý ảnh bảng size" mở hộp thoại chọn file hệ
điều hành (chọn được nhiều ảnh cùng lúc). Mỗi ảnh được đọc bằng `FileReader.readAsDataURL()` thành
chuỗi **base64 (`data:` URL)** rồi lưu thẳng vào thư viện — khác với ảnh dán link (chỉ lưu 1 chuỗi
URL ngắn), ảnh từ máy tính lưu **toàn bộ nội dung ảnh** ngay trong thư viện, nên:

- **Không cần `@connect`**: khi upload, script nhận ra `url` bắt đầu bằng `data:` thì đọc thẳng bằng
  `fetch()` (không phải request mạng thật, trình duyệt xử lý ngay tại chỗ) thay vì qua
  `GM_xmlhttpRequest` — không bị giới hạn domain như link dán tay.
- **Giới hạn 8MB/ảnh** khi chọn từ máy — chặn sớm để tránh 1 ảnh quá nặng làm đầy bộ nhớ lưu trữ
  dùng chung (`GM_setValue`, thường chỉ vài MB) và hỏng luôn cả thư viện. Ảnh bảng size thường là
  ảnh chụp màn hình/thiết kế, hiếm khi cần vượt mức này.
- Nếu lưu thất bại (hết chỗ lưu trữ), toast báo rõ ngay thay vì âm thầm mất ảnh mới thêm sau khi
  tải lại trang.

Danh sách hiện tên file gốc (kèm biểu tượng 📁) thay vì cả chuỗi base64 dài dằng dặc như link URL.
Ảnh từ link và ảnh từ máy tính trộn chung 1 danh sách, sắp xếp bằng nút ↑/↓ như nhau.

### Lấy link ảnh bảng size ngay trên trang listing đang mở — nút 🔎 (v9.10)

Cách thêm ảnh vào thư viện ở trên (v9.0) bắt bạn phải có sẵn link ảnh từ trước. Nhưng thường thì
ảnh bảng size lại nằm ngay trong listing bạn đang xem (ví dụ ảnh bảng size chart trong carousel ảnh
sản phẩm) — trước v9.10 phải tự mở ảnh to, bấm chuột phải "Copy image address" thủ công.

Nút **🔎 Lấy link bảng size (trang này)** trên panel quét **ngay trang đang mở** (dùng lại đúng
đường `layDanhSachAnhFullSize()` đã có sẵn — đọc khối `data-carousel-pagination-list`, đổi
`il_75x75` → `il_fullxfull`), rồi hiện một lưới thumbnail của TẤT CẢ ảnh tìm được:

- Ảnh nào bị nghi là bảng size (theo `alt`, xem `RE_ANH_BANG_SIZE`) được đẩy lên đầu danh sách và
  viền tím để dễ nhận ra — nhưng vẫn hiện đủ mọi ảnh khác, vì nhận diện qua `alt` có thể sót (Etsy
  không phải lúc nào cũng đặt `alt` chuẩn).
- Mỗi ảnh có 2 nút: **📋** copy link ảnh đó vào Clipboard hệ thống, hoặc **＋** thêm thẳng vào thư
  viện "Ảnh bảng size" (mục v9.0 ở trên) — không cần thoát ra rồi mở lại hộp thoại quản lý và dán
  bằng tay. Ảnh đã có sẵn trong thư viện thì nút **＋** đổi thành **✓** và khoá lại, tránh thêm trùng.

Nhờ vậy chỉ cần mở đúng trang listing có ảnh bảng size ưng ý, bấm 🔎 → bấm ＋ trên đúng ảnh, xong —
không phải chạy qua bảng chọn ảnh của luồng Alt+G/Alt+V.

### `@connect *` gây treo TOÀN BỘ request, kể cả tới `i.etsystatic.com` — đã rút lại (v9.2)

Bản v9.0 từng thêm `@connect *` vào header để ảnh trong thư viện không bị giới hạn phải lấy từ
`i.etsystatic.com`. Ngay lần thử tiếp theo, **toàn bộ** request `GM_xmlhttpRequest` — kể cả tới
`i.etsystatic.com` vốn đã chạy ổn định qua rất nhiều phiên bản trước — treo đúng 20s rồi báo lỗi
`GM_xmlhttpRequest không phản hồi sau 20s`, không sót ảnh nào. Đổi `@connect` là thay đổi PHẠM VI
QUYỀN của script; nhiều khả năng trình quản lý userscript coi đây là thay đổi cần xác nhận lại và
chặn ngầm mọi request cho tới khi được duyệt — chặn ngầm (không gọi lại `onerror`) khớp chính xác
với kiểu "treo rồi timeout" quan sát được, thay vì báo lỗi ngay.

Vì lúc đó thư viện ảnh bảng size còn chưa dùng domain nào ngoài Etsy, cách sửa an toàn nhất là
**rút hẳn `@connect *`**, chỉ giữ lại đúng 2 domain đã dùng ổn định từ đầu
(`i.etsystatic.com`, `openapi.etsy.com`) — loại bỏ hoàn toàn nghi vấn thay vì để người dùng tự dò
trong cài đặt quyền của extension.

**Cập nhật:** sau khi rút `@connect *`, lỗi **vẫn tái diễn y hệt** ở lần thử kế tiếp — nên giả
thuyết "đổi quyền cần duyệt lại" chỉ là một phần, không phải toàn bộ nguyên nhân. Bằng chứng quan
trọng: đây không phải lỗi Etsy *từ chối* request (không có mã trạng thái HTTP nào cả — `onload`,
`onerror` đều không được gọi), mà là **im lặng hoàn toàn** trong đúng 20 giây (`THOI_HAN_MOI_CACH_TAI`),
nhiều khả năng là bị chặn ngầm ở tầng mạng/tiện ích khi gọi liên tiếp quá nhiều request tới cùng
1 CDN trong thời gian ngắn — đúng như ghi chú đã có sẵn từ trước ở `taiMotAnhVoiRetry()` (viết cho
luồng tải xuống, hoá ra áp dụng luôn cho luồng upload). Việc debug dồn dập trong ngày lặp đi lặp lại
trên cùng vài listing rất có thể là nguyên nhân trực tiếp kích hoạt chặn ngầm này.

### Giảm tải để né bị chặn ngầm (v9.3) — hoá ra không cần, trả lại tốc độ cũ (v9.4)

v9.3 từng đưa ra 2 thay đổi phòng vệ dựa trên giả thuyết "bị chặn ngầm do gọi request dồn dập tới
cùng 1 CDN":

- `DO_SONG_SONG_TAI_ANH` giảm từ 4 xuống 2.
- Thời gian đợi giữa các lần thử lại trong `taiMotAnhVoiRetry()` đổi từ cố định 800ms thành tăng
  dần (800ms, rồi 3200ms).

Chẩn đoán ngay sau đó (dán thẳng URL ảnh đang lỗi vào một tab trình duyệt bình thường, không qua
script) cho kết quả: **ảnh tải được bình thường** — tức là không phải CDN/tiện ích chặn ngầm gì cả,
mà đơn giản là mạng của người dùng chậm/chập chờn đúng lúc test. Giả thuyết "chặn ngầm do gọi dồn
dập" bị loại bỏ.

Vì `DO_SONG_SONG_TAI_ANH = 2` không giải quyết được vấn đề gì có thật, mà lại làm **mọi lần upload**
(kể cả khi mạng hoàn toàn ổn định) chậm hơn khoảng 60–70% so với 4 luồng — số "đợt" tải xấp xỉ
`⌈N/độ_song_song⌉`, nên giảm một nửa độ song song gần như tăng gấp đôi số đợt — v9.4 **trả lại 4**.
Phần tăng dần thời gian chờ giữa các lần thử lại (800ms → 3200ms) thì **giữ nguyên**: đoạn code đó
chỉ chạy khi có lỗi/timeout thật, không đụng tới khi mạng ổn định, nên không có lý do bỏ.

Bài học chung: khi gặp lỗi im lặng 20s (không có mã lỗi HTTP, không phải `onerror`), cách chẩn đoán
nhanh và đáng tin nhất vẫn là dán thẳng URL vào 1 tab trình duyệt bình thường — tải được ở đó thì
vấn đề nằm ở extension/script, không tải được thì là mạng/CDN thật, ngoài tầm kiểm soát của script.

**Hệ quả: thư viện ảnh bảng size giờ chỉ chắc chắn tải được ảnh từ `i.etsystatic.com`.** Dán link
domain khác vào bảng quản lý (nút 📐) vẫn được — chỉ hiện cảnh báo vàng, không chặn — nhưng lúc
upload nhiều khả năng sẽ lỗi tải ảnh đó cho tới khi thêm đúng domain đó vào `@connect` trong header
script (cách an toàn hơn `@connect *`: liệt kê rõ từng domain cần dùng).

### Tải ảnh song song để tăng tốc (v8.3)

Trước v8.3, bước 5 tải **từng ảnh một, tuần tự** — chờ ảnh trước tải xong mới bắt đầu ảnh sau, dù
đây hoàn toàn là việc I/O (chờ mạng) chứ không tốn CPU, có thể chồng lấp được.

`taiCacAnhSongSong()` dùng mô hình hàng đợi (`DO_SONG_SONG_TAI_ANH = 4` luồng): 4 "worker" cùng rút
ảnh tiếp theo từ một con trỏ chung (`chiSoTiepTheo`) và tải song song, ghi kết quả vào đúng ô theo
**chỉ số gốc** trong mảng kết quả — nên dù ảnh nào tải xong trước (tuỳ tốc độ mạng, không theo thứ
tự yêu cầu), thứ tự cuối cùng vẫn khớp đúng thứ tự đã chọn (quan trọng vì thứ tự này quyết định tên
file `- 01`, `- 02`... và thứ tự ảnh xuất hiện trong lưới sau khi upload). Ảnh lỗi bị bỏ qua
(`.filter(Boolean)`) mà không làm lệch vị trí các ảnh còn lại.

Đã mô phỏng 4 kịch bản trong Node: giữ đúng thứ tự dù hoàn thành lệch nhịp, bỏ đúng ảnh lỗi không
lệch vị trí, độ song song vượt số ảnh vẫn chạy đúng, và đo thời gian thực tế nhanh hơn hẳn so với
chạy tuần tự (xấp xỉ 4 lần với `DO_SONG_SONG_TAI_ANH = 4`).

**Giới hạn tốc độ tổng thể — phần KHÔNG tối ưu được:** sau khi ảnh đã nhồi vào ô upload
(bước 5), bước 6 (chờ Etsy xử lý xong) là **Etsy tự tải ảnh lên máy chủ của họ và tạo ảnh xem
trước** — đây là tốc độ phía server Etsy, script chỉ đứng chờ (`choEtsyXuLyAnh()` kiểm tra mỗi
giây), không có cách nào làm nhanh hơn từ userscript.

### Giảm thời hạn chờ mỗi lượt tải + báo popup khi mạng chậm cần thử lại (v9.16)

Log thực tế: nhiều dòng `GM_xmlhttpRequest không phản hồi sau 20s`, thử lại 2/2 lần — mỗi ảnh gặp
tình huống này có thể tốn tới `20s × 3 lần thử + (800ms + 3200ms) đợi giữa các lần` ≈ hơn 1 phút,
trong khi suốt thời gian đó toast tiến độ `⏳ Đã lấy 1/6 ảnh...` chỉ đứng yên — nhìn như script bị
treo thật, vì việc thử lại trước đây chỉ ghi vào Console (`console.warn`, phải mở F12 mới thấy).

Hai thay đổi:

1. **`THOI_HAN_MOI_CACH_TAI`** (thời hạn chờ mỗi lượt gọi `GM_xmlhttpRequest`/`GM_download`) giảm từ
   **20 giây xuống 12 giây** — phát hiện treo và chuyển sang thử lại nhanh hơn 40%, thay vì cứ đợi
   đủ 20s cho một request rất có thể đã treo hẳn ngay từ đầu.
2. **`taiMotAnhVoiRetry()`** nhận thêm tham số `baoDangThuLai` (tuỳ chọn): gọi mỗi khi phải thử lại,
   để nơi gọi tự hiện popup cho người dùng biết — thay vì im lặng chỉ log Console. Áp dụng cho cả
   2 luồng tải ảnh:
   - **`taiCacAnhSongSong()`** (dùng khi Alt+G lấy ảnh và Alt+V upload): hiện đúng **1 lần**
     `⚠️ Mạng đang chậm, một số ảnh cần thử lại...` cho cả lô — dù `DO_SONG_SONG_TAI_ANH = 4` luồng
     chạy song song có thể cùng gặp chậm gần như đồng thời, tránh spam nhiều toast chồng nhau.
   - **`luuAnhXuongMay()`** (dùng khi tải từng ảnh riêng lẻ xuống máy — nút "Chỉ lấy dữ liệu" không
     kèm ảnh, hoặc tải ảnh listing gốc): dùng lại đúng cờ `baoTreo` đã có sẵn (vốn chỉ báo khi bước
     `GM_download` treo), giờ báo thêm cả khi bước tải dữ liệu ảnh (fetch bytes) phải thử lại.

Không đổi số lần thử lại (`soLanThuLai = 2`, tức tối đa 3 lần/ảnh) hay công thức đợi giữa các lần
(800ms, 3200ms) — chỉ giảm phần chiếm nhiều thời gian nhất (20s → 12s mỗi lượt) và thêm phản hồi
trực quan, để người dùng luôn biết script vẫn đang chạy chứ không phải bị treo.

### Ảnh đi đường Clipboard, không đi `GM_setValue` (v7.5)

Bản 7.4 lưu danh sách ảnh vào `GM_setValue`. **Sai** khi trang nguồn và trang chỉnh sửa nằm ở
**hai trình duyệt khác nhau** — đúng cách dùng thật: `GM_setValue` là kho riêng của từng trình duyệt,
Chrome ghi thì Edge không bao giờ đọc được. Toast báo "chưa có ảnh nào được nhớ" dù cả hai bên đều
đã cập nhật script.

Clipboard hệ thống là đường duy nhất đi được giữa 2 trình duyệt — cũng chính là lý do cả script này
dùng Clipboard ngay từ đầu. Nên từ 7.5, ảnh đi chung gói với tiêu đề và tag:

```
tiêu đề |||TAGS||| tag [|||PERSO_LABEL||| … ] [|||IMGS||| url|>|1 |;| url|>|0 |;| … ]
```

- Mục `|||IMGS|||` đặt **cuối gói** và được `tachDuLieu()` cắt ra **trước tiên**, để đoạn URL không bị
  nuốt vào hướng dẫn cá nhân hoá hay danh sách lựa chọn.
- Mỗi ảnh chỉ gửi `url` + **cờ 1/0** "nghi là bảng size", không gửi nguyên chữ `alt` — bên nhận chỉ
  cần biết có bỏ tick sẵn hay không, mà `alt` của Etsy có thể dài cả đoạn.
- Mọi mục không khớp `^https://i\.etsystatic\.com/` bị loại, để chuỗi lạ trong Clipboard không lọt
  vào luồng upload.

Đường đi của danh sách ảnh:

1. `Alt+V` nhận gói → **cất ảnh vào kho của trình duyệt đích** *trước khi* Clipboard bị rút gọn lại
   còn mỗi tiêu đề, rồi tự gọi luôn bước upload (`tuUploadAnh()`) bên dưới.
2. Bước upload đọc kho trước; kho trống thì **đọc thẳng Clipboard** — vẫn là lớp phòng hờ hữu ích
   nếu ai đó gọi `tuUploadAnh()` tay qua Console mà chưa từng bấm `Alt+V` ở trình duyệt này.

Gói của bản cũ (không có `|||IMGS|||`) vẫn đọc bình thường.

> ⚠️ Ngược lại thì không: bản 7.4 nhận gói của 7.5 sẽ thấy dấu `|||IMGS|||` lạ và **từ chối dán**
> (đúng theo cơ chế chống lệch phiên bản ở dưới). Phải cập nhật **cả hai** trình duyệt lên 7.5.

### Còn bao nhiêu chỗ cho ảnh? — đọc từ trang, không hard-code

Giới hạn ảnh/listing của Etsy **đã đổi** (trước là 10, nay là 20) nên hard-code số này trong script
sẽ sai âm thầm. `laySoAnhConLai()` đọc thẳng từ trang, theo thứ tự:

1. Ô **"Add photos"** tự ghi `N remaining` — lấy phần tử có `textContent` **ngắn nhất** trong số các
   phần tử khớp cả `add photos` lẫn `N remaining`, để bắt đúng ô đó chứ không dính khối cha to
   đang chứa cả `Add videos … 2 remaining`.
2. Dòng **"Add up to N photos and M videos"** ở đầu mục, trừ đi số ảnh đang có.
   (Chuỗi này *không* khớp bước 1 vì `add up to 20 photos` ≠ `add photos`.)
3. Phao cuối: hằng số `GIOI_HAN_ANH_MAC_DINH = 20`.

Nếu không còn chỗ nào, script báo luôn và không mở bảng chọn.

### Đưa ảnh mới lên đầu — KHÔNG tự động hoá được từ userscript (v7.6 → v8.0)

Đã thử nhiều vòng giả lập bàn phím theo đúng đường điều khiển chính thức mà dnd-kit (thư viện kéo
thả của lưới ảnh Etsy) tự công bố trong khối hướng dẫn trợ năng của nó:

> To pick up a draggable item, press the space bar. While dragging, use the arrow keys to move the
> item. Press space again to drop the item in its new position, or press escape to cancel.

Script tự tạo `KeyboardEvent('keydown'/'keyup')` với `key`/`code`/`keyCode` đúng chuẩn rồi
`dispatchEvent()` vào đúng thẻ ảnh. Qua nhiều bản vá (xác minh bằng chính vùng thông báo ẩn của
dnd-kit — `[id^="DndLiveRegion-"]`, đọc to "Picked up...", "...was moved into position..." cho
trình đọc màn hình — dùng cố định một tay cầm cho cả chuỗi phím, rồi viết lại thuật toán di chuyển
để xử lý đúng lưới nhiều cột thay vì coi là danh sách 1 chiều), kết quả **luôn ổn định giống nhau**:
phím `Space` (nhấc lên) *luôn* kích hoạt được dnd-kit, nhưng **không một phím mũi tên nào** — dù
hướng nào, dù thử bao nhiêu lần — từng khiến ảnh dịch chuyển.

Phép thử quyết định: nhờ người dùng tự tay (không qua script) bấm chọn 1 ảnh, bấm `Space`, bấm phím
mũi tên **thật** trên bàn phím — ảnh nhảy vị trí bình thường. Vậy bản thân tính năng kéo-thả-bằng-
bàn-phím của Etsy hoạt động tốt; chỉ riêng **phím giả lập từ JavaScript là không có tác dụng**.

**Nguyên nhân:** mọi `KeyboardEvent` tạo bằng `new KeyboardEvent(...)` rồi `dispatchEvent()` luôn có
`isTrusted: false` — đây là giới hạn bảo mật **cứng của nền tảng web**, không một API nào (kể cả
`GM_*` của Violentmonkey/Tampermonkey) cho phép script tạo ra sự kiện "đáng tin" như từ bàn phím
thật. Phím `Space` (nhấc lên) đi qua `onKeyDown` của React — React không lọc theo `isTrusted` nên
vẫn gọi được handler. Nhưng bước xử lý tiếp theo khi đang kéo (phím mũi tên) được dnd-kit gắn bằng
`addEventListener()` **trực tiếp vào `document`** — loại listener này rất có thể chủ động bỏ qua mọi
sự kiện `isTrusted: false` để chặn thao túng bằng script, khớp hoàn toàn với kết quả kiểm chứng ở
trên. Vì đây là giới hạn của chính trình duyệt, đổi sang giả lập chuột (`PointerEvent`/`MouseEvent`)
cũng sẽ dính đúng giới hạn này nên không đáng thử.

**Kết luận:** bước "đưa ảnh mới lên đầu" không thể tự động hoá an toàn từ userscript. Từ v8.0, script
chỉ còn tự động phần **upload** (gán `File` vào `<input>` không đi qua sự kiện bàn phím/chuột nên
không dính giới hạn này) — bước sắp xếp để người dùng tự kéo tay, thường chỉ mất vài giây.

### Chọn đúng ô upload

Trang chỉnh sửa có thể có **2** ô `input[type="file"]` (ảnh riêng, video riêng) hoặc **1 ô gộp**
tuỳ trạng thái lưới. Script chấm điểm để chọn đúng ô ảnh: `accept` chứa `video` → −100, chứa
`image`/`jpeg`/`png` → +50, có `multiple` → +20, vùng bao quanh có chữ "photo" → +10, và (mạnh
nhất) `id` của một tổ tiên chứa `image`/`photo` → +200, chứa `video` → −200.

#### Lưới trống đổi hẳn giao diện upload — vá bằng tín hiệu `id`, không dùng `accept`/class (v9.1)

Khi listing **chưa có ảnh nào** (ví dụ sau khi tự xoá hết ảnh bảng size cũ để dùng thư viện ảnh bảng
size ở trên), Etsy gộp khu vực Photo & Video thành **1 ô "Drag and drop files or [+ Upload]" duy
nhất** thay vì lưới + các ô "Add photos"/"Add videos" riêng như lúc đã có ảnh. Lúc này:

- `<input type="file">` **không còn `accept`** — mọi điểm cộng/trừ dựa vào `accept` đều bằng 0.
- Thẻ cha **gần nhất** có class lại mang tên `le-video-multiple-upload-area` — component upload
  dùng chung cho cả 2 loại field, tình cờ giữ tên cũ có chữ "video" **dù đang nằm trong field ảnh**.
  Đây chính là cái bẫy: dò theo class/chữ xung quanh ở tổ tiên gần nhất sẽ hiểu nhầm là ô video.

Sửa bằng cách ưu tiên tín hiệu ổn định hơn: `timTruongChaTheoId()` đi lên tối đa 10 cấp tổ tiên,
tìm phần tử có thuộc tính `id` (không phải class) chứa `image`/`photo` hoặc `video`. Etsy đặt id này
**có chủ đích** cho từng field (ví dụ `id="field-listingImages"`) ở một tổ tiên **xa hơn** — nằm
ngoài phạm vi cái div class gây nhầm lẫn ở trên — nên đi đủ xa sẽ luôn gặp đúng id thật, bỏ qua được
class dùng lại gây nhiễu ở giữa đường.

Đã mô phỏng bằng cây DOM giả trong Node cho 3 tình huống: lưới có sẵn ảnh (2 ô riêng, có `accept`,
cách cũ vẫn đúng), lưới trống chỉ có 1 ô gộp không `accept` với class gây hiểu lầm (đúng tình huống
gặp phải), và trường hợp khó nhất — cả 2 ô đều thiếu `accept` và mang class giống hệt nhau, chỉ phân
biệt được nhờ `id` của tổ tiên xa hơn.

### Tìm ô ảnh trong lưới — đếm sai vì mỗi ảnh nằm trong `<li>` riêng (v7.7)

`layCacTheAnh()` lấy mọi `[aria-roledescription="sortable"]` rồi nhóm lại để không dính các vùng
sortable khác của trang. Bản đầu nhóm theo **cha trực tiếp** (`el.parentElement`) — sai trên thực tế:
Console log ra *"Lưới đang có 1 ảnh"* trong khi ảnh chụp cho thấy rõ ràng nhiều hơn, lặp lại y hệt
trên hai listing khác nhau.

Nguyên nhân: lưới ảnh của Etsy bọc **mỗi ảnh trong một `<li>` riêng**, nên cha trực tiếp của từng thẻ
`sortable` là khác nhau cho từng ảnh — mọi "nhóm" chỉ có đúng 1 phần tử, và hàm tình cờ trả về nhóm
đầu tiên tìm thấy (1 ảnh bất kỳ). Số `soAnhCu` sai kéo theo toàn bộ phép tính "bước sang trái bao
nhiêu lần" ở bước sắp xếp cũng sai theo — đây chính là lý do 7 ảnh Star Wars/Mickey Mouse trước đó
tưởng "sắp xếp mà không chạy" thật ra chạy với dữ liệu sai từ đầu.

Sửa bằng cách nhóm theo **container danh sách gần nhất** thay vì cha trực tiếp — `timChaDanhSach()`
đi lên tối đa 6 cấp tìm `<ul>`/`<ol>`/`[role="list"]`/`[role="grid"]`. Nếu việc gom nhóm vẫn không
chắc chắn (nhóm lớn nhất chưa tới 60% tổng số thẻ tìm được), hàm **bỏ qua bộ lọc và trả về toàn bộ**
thay vì một con số sai lệch — thừa còn hơn thiếu, vì thiếu sẽ phá hỏng cả phép tính giới hạn ảnh lẫn
bước sắp xếp phía sau. Đã mô phỏng bằng cây DOM giả trong Node cho 3 kịch bản: mỗi ảnh 1 `<li>` riêng
(đúng lỗi thực tế), các ảnh chung 1 cha trực tiếp (cách cũ vẫn đúng), và có 1 vùng sortable lạ dính
vào trang (phải bị loại bỏ).

## Ô cá nhân hoá — "Add personalization" (v5.1)

**Trang nguồn** (`Alt+G` / `Alt+C`): script chỉ lấy khi listing **thật sự có** mục *Add personalization*.
Nó tìm khu vực `#enhanced-perso-content` (dự phòng: `[data-appears-component-name="personalization"]`,
`li[id^="perso-field-"]`, `[data-selector="perso-text-field-content"]`), xác nhận bên trong có
`[id^="perso-input-"]` / `[data-instructions]` / `li[id^="perso-field-"]`, rồi mới lấy:

- `[data-label]` → tiêu đề ô cá nhân hoá (dự phòng: thuộc tính `data-label-translation`)
- `[data-instructions]` → phần hướng dẫn, `<br>` được đổi thành xuống dòng thật

Dữ liệu được gộp chung vào Clipboard theo dạng:

```
tiêu đề |||TAGS||| tag |||PERSO_LABEL||| nhãn |||PERSO_INSTR||| hướng dẫn
```

Listing không có cá nhân hoá thì 2 đoạn sau không xuất hiện, và chuỗi vẫn đọc được bởi bản 5.0 cũ.

> **Không dùng `[data-label]` làm selector dự phòng.** Các ô chọn biến thể của listing thường
> (*Style and Size*, *Color*…) cũng dùng `data-label`, nên bắt theo thuộc tính này sẽ tưởng nhầm
> tên biến thể là ô cá nhân hoá trên những listing hoàn toàn không có cá nhân hoá.

### Hai kiểu ô cá nhân hoá (v7.2)

Etsy có 2 kiểu, phải điền theo 2 cách khác hẳn nhau:

| | `text_input` | `dropdown` |
|---|---|---|
| Người mua | Gõ chữ tự do | Chọn sẵn từ danh sách |
| Dấu hiệu ở nguồn | có `[data-instructions]` | có `<select id="perso-dropdown-…">` |
| Mục menu ở đích | **Text box** | **List of options** |
| Ô phải điền | Field title + Instructions | Field title + từng Option (bấm *Add*) |

Nhận diện ưu tiên theo `data-field-type` trên `<li id="perso-field-…">`; không có thuộc tính đó
thì cứ thấy `<select>` là biết kiểu dropdown.

Khi đọc danh sách lựa chọn, dòng `Select an option` bị loại — nó là placeholder
(`value=""`, `disabled`), không phải lựa chọn thật.

Chuỗi Clipboard phân biệt bằng dấu xuất hiện sau `|||PERSO_LABEL|||`:

```
… |||PERSO_LABEL||| Please write the character |||PERSO_INSTR||| Examples: Pikachu…
… |||PERSO_LABEL||| Please choose the design   |||PERSO_OPTS|||  Chip|;|Dale
```

Lựa chọn ngăn nhau bằng `|;|` chứ không phải dấu phẩy, vì bản thân lựa chọn có thể chứa dấu phẩy.
Chuỗi của bản 6.x cũ (chỉ có `PERSO_INSTR`) vẫn đọc được như trước.

**Trang đích** (`Alt+V`): sau khi dán tiêu đề + tag, nếu Clipboard có phần cá nhân hoá thì script:

1. Tìm nút **"+ Add field"** ở mục *Custom options* rồi bấm.
2. Đợi menu xổ ra, chọn **"Text box"** hoặc **"List of options"** tuỳ kiểu. Khớp **chính xác** chữ
   hiển thị để không bắt nhầm các mục *reusable field* phía trên (chúng hay có tên gần giống).
3. Đợi hộp thoại, điền nhãn vào `#field-personalizationQuestions-questionText`, rồi:
   - **Text box** — điền hướng dẫn vào `#field-personalizationQuestions-instructions`
   - **List of options** — gõ từng lựa chọn vào `#field-personalizationQuestions-options` rồi bấm
     *Add*. Etsy tự xoá trắng ô nhập sau mỗi lần thêm thành công, script dùng đúng dấu hiệu đó để
     xác nhận đã thêm được, thay vì chờ mò một khoảng thời gian cố định. Tối đa 30 lựa chọn.
4. Bấm **Done**, rồi mới chuyển sang tab *Photo & Video* như cũ.

Toast báo rõ số lựa chọn đã thêm: `✅ Đã dán tiêu đề + 13 tag + ô cá nhân hoá (2 lựa chọn)`

### Nhiều Custom options cùng lúc (v9.18)

Trước v9.18, script chỉ đọc và tạo **đúng 1** ô cá nhân hoá — nhưng Etsy cho phép 1 listing có
**nhiều** ô cùng lúc (mỗi ô là 1 `<li id="perso-field-…">` riêng, ví dụ 1 listing có cả 3 ô
"Character" (text box), "Text under Design" (text box) và "Text Color" (list of options)). Kết
quả: listing có từ 2 ô trở lên thì chỉ ô đầu tiên được tạo bên trang đích, các ô còn lại **bị mất
hoàn toàn** mà không có cảnh báo gì.

**Trang nguồn**: `layTatCaCaNhanHoa()` quét **tất cả** `li[id^="perso-field-"]` trên trang (trước
đây chỉ lấy đúng 1 phần tử đầu tiên tìm được), trả về một mảng — giữ nguyên logic đọc từng ô
(`[data-label]`/`[data-instructions]`/`<select>`) như trước, chỉ đổi từ "lấy 1" sang "lấy hết".
Nếu trang không có cấu trúc `li[id^="perso-field-"]` (một số cấu trúc trang khác), vẫn giữ đường dự
phòng cũ (dò khu vực rộng hơn, đọc đúng 1 ô) để không mất hẳn khả năng tương thích.

**Định dạng Clipboard đổi hẳn** sang 1 khối JSON duy nhất, thay vì 3 dấu ngăn cách rời rạc:

```
tiêu đề |||TAGS||| tag |||PERSO_LIST||| [{"nhan":"Character","huongDan":"...","loai":"text_input","cacLuaChon":[]}, ...]
```

Dấu `|||PERSO_LABEL|||`/`|||PERSO_INSTR|||`/`|||PERSO_OPTS|||` (bản 7.2 trở về trước, chỉ chứa được
1 ô) vẫn được **đọc** (đường dự phòng trong `tachDuLieu()`) để Clipboard tạo bởi bản cũ hơn không bị
mất trắng, nhưng bản 9.18 trở đi **luôn ghi** theo định dạng JSON mới.

**Trang đích**: lặp qua từng phần tử trong danh sách, mỗi vòng lặp là 1 lượt "Add field" → chọn
đúng kiểu (Text box/List of options) → điền → bấm Done **hoàn tất** rồi mới mở "Add field" tiếp cho
ô kế — vì Etsy chỉ cho mở 1 hộp thoại tại 1 thời điểm. 1 ô lỗi (ví dụ không tìm thấy nút "Add field"
vì đã đạt giới hạn số Custom option của Etsy) không làm hỏng các ô còn lại — script vẫn chạy tiếp
hết danh sách rồi báo tổng kết, ví dụ:

```
✅ Đã dán tiêu đề + 13 tag + 3 ô cá nhân hoá
⚠️ ... + 2/3 ô cá nhân hoá (lỗi: "Text Color": Không tìm thấy nút "Add field")
```

### Chống lệch phiên bản giữa các trình duyệt (v7.3)

Script dùng Clipboard hệ thống để chuyển dữ liệu giữa các trình duyệt, nên **hai bên có thể chạy
hai phiên bản khác nhau**. Khi bên lấy dữ liệu mới hơn bên dán, bên dán gặp dấu ngăn cách nó chưa
biết và **nuốt cả cụm vào làm giá trị**:

```
Bên lấy (7.2) tạo:  …|||PERSO_LABEL|||Please choose the design|||PERSO_OPTS|||Mickey|;|Minnie
Bên dán (7.1) hiểu: nhãn = "Please choose the design|||PERSO_OPTS|||Micke"   ← nhồi thẳng vào Etsy
```

Kết quả: mở nhầm "Text box" thay vì "List of options", và chuỗi kỹ thuật lọt vào ô Field title của
listing thật.

Từ 7.3, bên dán quét mọi giá trị bằng `/\|\|\|[A-Z_]+\|\|\|/` — bắt được **cả dấu của phiên bản
tương lai chưa tồn tại**. Thấy dấu lạ thì **dừng hẳn, không dán gì cả**, và báo:

```
❌ Clipboard tạo bởi bản script MỚI HƠN bản đang chạy ở trang này (7.3).
   Hãy cập nhật script ở đây rồi lấy lại dữ liệu.
```

Thà không dán còn hơn dán hỏng vào listing thật.

Etsy giới hạn **45 ký tự** cho Field title và **120 ký tự** cho Instructions, nên script tự cắt bớt
cho vừa và ghi cảnh báo ra Console nếu có cắt. Sửa bằng 2 hằng số `GIOI_HAN_NHAN_FIELD`
và `GIOI_HAN_HUONG_DAN_FIELD`.

Lưu ý: nút "Add field" nằm ở tab **Item Options** — nếu tab đó chưa mở thì script báo
"Không tìm thấy nút Add field", mở tab rồi bấm `Alt+V` lại.

## Không bị AdBlock / uBlock Origin chặn khi tải nhiều ảnh

Script tải theo 3 cách, ưu tiên từ trên xuống — 2 cách đầu gần như miễn nhiễm với adblock
(thứ tự này đã đổi ở bản 5.6, xem mục 4b bên dưới):

| Ưu tiên | Cách tải | Ai thực hiện request? | Bị adblock / popup "download multiple files"? |
|---|---|---|---|
| 1 | `GM_xmlhttpRequest` → Blob → `GM_download` | Tiện ích userscript | Không bị adblock lọc |
| 2 | `GM_download` với **URL gốc** của ảnh | Tiện ích userscript | Không — request không đi qua trang web |
| 3 | Thẻ `<a download>` với Blob URL | Chính trang web | Có thể bị chặn / hiện popup |

Điểm mấu chốt: mọi request đều đi qua tiện ích userscript, **không phải** qua ngữ cảnh trang
`www.etsy.com`, nên bộ lọc của uBlock Origin (vốn chỉ chặn request phát sinh từ trang) không đụng tới.
Vì vậy `@connect i.etsystatic.com` trong header là bắt buộc — đừng xoá.

Nếu vẫn gặp trục trặc, xử lý theo thứ tự:

1. **Chrome / Edge — bật tải nhiều file**
   Bấm ổ khoá 🔒 cạnh thanh địa chỉ → *Site settings* → **Automatic downloads** → **Allow**.
   (Hoặc `chrome://settings/content/automaticDownloads` → thêm `https://www.etsy.com`.)
   Đây mới là thứ hay chặn "tải multi", không phải adblock.

2. **uBlock Origin — cho etsy.com qua**
   Bấm icon uBlock trên tab Etsy → bấm nút nguồn lớn để **tắt trên trang này** (trusted site).
   Hoặc thêm vào *My filters*:
   ```
   @@||i.etsystatic.com^$domain=etsy.com
   ```
   Cũng nên kiểm tra *Settings → Filtering behavior*: nếu bật **"Block media elements larger than …"**
   thì tắt đi, vì ảnh `fullxfull` thường vượt ngưỡng đó.

3. **AdBlock / AdBlock Plus** — thêm `www.etsy.com` vào danh sách website loại trừ (allowlist).

4. **Tải bị mất giữa chừng** — tăng `KHOANG_CACH_GIUA_CAC_LAN_TAI` trong script từ `700` lên
   `1000`–`1500` (ms) để trình duyệt không bóp bớt các bản tải liên tiếp.

4b. **Tải bị đứng ở "Đã tải 1/8..." rồi không nhúc nhích nữa (v5.5+)** — `GM_download` bị treo
   vĩnh viễn, không bao giờ gọi lại `onload`/`onerror`/`ontimeout` cho ảnh tiếp theo. Vài nguyên
   nhân có thể gặp:

   - Chrome bật **"Ask where to save each file before downloading"** (`chrome://settings/downloads`)
     → mỗi lần `GM_download` bật 1 hộp thoại Save As gốc, hộp sau xếp hàng chờ mà không ai bấm.
   - Chrome tạm chặn tải nhiều file tự động — để ý 1 icon nhỏ (chồng file, góc đỏ) xuất hiện ở
     thanh địa chỉ, bấm vào và chọn **Allow**.
   - CDN của Etsy (`i.etsystatic.com`) treo kết nối khi tải trực tiếp bằng `chrome.downloads`
     (khác với tải bằng `GM_xmlhttpRequest` rồi mới lưu — cách này ít khi bị treo hơn).

   **Cách chẩn đoán:** lúc script đang đứng, mở `chrome://downloads` xem mục ảnh đang tải là
   *In progress* (treo thật, do 1 trong các lý do trên) hay hoàn toàn không xuất hiện (script còn
   chưa gửi được request).

   Từ bản 5.5, script tự đặt đồng hồ riêng (`THOI_HAN_MOI_CACH_TAI`, mặc định 20 giây) cho mỗi
   lần gọi `GM_download`, không còn phụ thuộc vào việc `GM_download` có tự báo lại hay không —
   nên vòng lặp không còn bị treo vĩnh viễn nữa, tối đa dừng lại 20s ở 1 bước rồi tự rớt xuống
   cách tiếp theo. Bản 5.6 đổi lại **thứ tự ưu tiên**: mặc định tải theo đúng cách bản gốc 4.8
   đã chạy ổn định (`GM_xmlhttpRequest` lấy dữ liệu → `GM_download` lưu từ blob), chỉ thử
   "`GM_download` tải thẳng từ URL" làm phương án dự phòng nếu cách trên thất bại.

   Bản 5.7 bọc thêm đồng hồ riêng cho chính bước **lấy dữ liệu ảnh** (`GM_xmlhttpRequest`), vì
   trên Edge có trường hợp request bị treo ngay từ bước này (trước cả khi chạm tới `GM_download`)
   — `edge://downloads` không hề có entry nào cho ảnh bị kẹt, chứng tỏ request chưa từng tới được
   trình duyệt. Option `timeout` của `GM_xmlhttpRequest` gặp đúng vấn đề như `GM_download`: chỉ
   tính giờ sau khi request đã bắt đầu, vô dụng nếu nó bị treo trước đó.

4c. **`window.setTimeout` bị vô hiệu hoá trên trang listing (nguyên nhân thật, sửa ở 5.9)**

   Triệu chứng quan sát được trên Edge, với bộ đo nhịp của bản 5.8:

   ```
   [Etsy Auto] Đã lưu ảnh 01 (gm_download_blob): ...
   [Etsy Auto] ⏱ Nhịp 5s   — đang xử lý: nghỉ 700ms trước ảnh kế tiếp
   [Etsy Auto] ⏱ Nhịp 115s — đang xử lý: nghỉ 700ms trước ảnh kế tiếp
   ```

   Nhịp (chạy bằng `setInterval`) vẫn đều đặn, nhưng một lệnh chờ **700 mili-giây**
   (`setTimeout`) kéo dài hơn 115 giây và không bao giờ kết thúc. Nghĩa là trên trang này
   `window.setTimeout` đã bị ghi đè bởi code khác — nhiều khả năng từ một tiện ích mở rộng khác
   chạy cùng lúc — và không bao giờ gọi lại callback, trong khi `setInterval` vẫn nguyên vẹn.

   Điều này giải thích ngược lại mọi triệu chứng trước đó: các lớp timeout thêm ở bản 5.5–5.7
   đều xây trên `setTimeout` nên **chưa từng có cơ hội chạy** — đó là lý do Console im lặng tuyệt
   đối, không có cả log timeout. Toast `⏳ Đã tải x/y ảnh...` không tự ẩn sau 4 giây cũng vì lý do
   này (hàm ẩn toast cũng dùng `setTimeout`) — đây là dấu hiệu nhận biết nhanh nhất bằng mắt.

   **Cách sửa ở bản 5.9:** lấy bản **nguyên gốc** của `setTimeout`/`setInterval` từ một iframe
   cùng nguồn tạo mới (`HEN_GIO`) — iframe có `window` riêng chưa bị ai vá. Ngoài ra hàm `cho()`
   chạy song song 2 cơ chế (`setTimeout` gốc **và** `setInterval` tự kiểm tra đồng hồ), cái nào
   xong trước thì kết thúc, nên kể cả khi `setTimeout` vẫn hỏng thì việc chờ vẫn kết thúc đúng
   hạn. `voiThoiHan()` xây trên chính `cho()` để thừa hưởng cùng độ bền.

   Lúc nạp script, Console in ra nguồn hẹn giờ đang dùng:
   `[Etsy Auto] Đã nạp script phiên bản 6.0 | Nguồn hẹn giờ: iframe (bản gốc)`.
   Nếu thấy `window (có thể đã bị ghi đè)` thì iframe không tạo được, lúc đó lớp `setInterval`
   dự phòng trong `cho()` là thứ giữ cho script không treo.

   Bộ đo nhịp dùng để chẩn đoán lỗi này đã được gỡ ở bản 6.0 sau khi xác nhận chạy ổn. Nếu cần
   dựng lại để soi một sự cố tương tự, xem commit `447d836`.

5. **Violentmonkey** — vào *Settings* của script, kiểm tra `GM_download` và `GM_xmlhttpRequest`
   được cấp quyền, và `i.etsystatic.com` nằm trong danh sách `@connect`.

Mở Console (F12) khi chạy để xem log `[Etsy Auto]`: số ảnh tìm được, danh sách URL full size,
và cách tải nào đã dùng cho từng file (`gm_download_url`, `gm_download_blob`, hay `a_tag`).

---

## Variations: Copy / Dán / Chỉ điền giá (v9.14)

Gộp từ script riêng "Etsy Variations Copy/Paste" (đã bỏ). 3 nút chỉ hiện trong panel Listing Tools khi đang ở
trang tạo/sửa listing (`/your/shops/me/listing-editor/...`). Nếu trước đó đã cài script riêng, hãy xoá hoặc tắt nó
trong Violentmonkey.

| Nút | Việc làm |
|---|---|
| Copy variations | Đọc các bảng Variations (tên variation, tên option, giá, Visible) ở listing nguồn, ghi vào **Clipboard hệ thống** và lưu GM_setValue |
| Dán variations | Ở listing mới: bấm "Add variation" → "Create your own" → điền Name, thêm từng option bằng nút "Add" → "Done"; lặp lại qua "Add a variation" cho variation tiếp theo; bật "Prices vary for each" + chọn variation có giá → "Apply"; sau đó điền giá rồi mới bật/tắt Visible (switch Visible bị khoá khi giá chưa hợp lệ) |
| Chỉ điền giá | Khi variations đã có sẵn (tạo tay hoặc bước tự tạo bị dừng): chỉ điền giá + Visible, khớp theo tên option |

Script dùng đúng id của Etsy: `#le-unstructured-variation-name-input`, `#le-unstructured-variation-option-input`,
`#variations-select-controlsPrice`. Nếu một bước bị dừng, toast báo bước lỗi: làm tay phần còn lại, bấm Apply rồi bấm "Chỉ điền giá".

### Bấm "Dán variations" lần 2 để dừng giữa chừng (v9.15)

"Dán variations" có thể chạy khá lâu nếu variation có nhiều option (mỗi option là 1 lượt gõ + bấm
"Add" chờ Etsy xử lý), nên trước v9.15 nếu bấm nhầm hoặc muốn dừng lại giữa chừng thì không có cách
nào ngoài tải lại trang (mất luôn phần đã tạo dở, phải kiểm tra tay xem đã lỡ tạo tới đâu).

Từ v9.15: **bấm đúng nút đó lần thứ 2 trong lúc đang chạy sẽ dừng lại** — nút tự đổi nhãn thành
**"⏹ Dán variations - Dừng"** (nền đỏ) ngay khi bắt đầu chạy, đổi lại thành **"🎨 Dán variations"**
(nền xanh) khi xong hoặc đã dừng, để luôn biết rõ bấm tiếp sẽ dừng hay chạy lại từ đầu.

Cách làm: không có API huỷ giữa chừng một `Promise`/`await` đang chờ, nên bấm lần 2 chỉ **đặt một cờ**
(`yeuCauDung`); các vòng lặp dài (từng variation, từng option trong 1 variation, từng dòng điền giá/
Visible) tự kiểm tra cờ này ở đầu mỗi bước lặp và thoát ra ngay bằng cách ném một lỗi đánh dấu riêng —
script dừng ở **bước lặp gần nhất** (không dừng ngay lập tức giữa chừng một thao tác đang gõ/bấm dở,
tránh để Etsy ở trạng thái nửa vời khó đoán), không phải dừng ngay tức khắc. Phần đã tạo trước khi
dừng (variation/option/giá đã điền) vẫn giữ nguyên trên trang — dùng "Chỉ điền giá" để hoàn tất nốt
phần còn thiếu nếu cần.

### Copy sang trình duyệt khác qua Clipboard

GM_setValue là kho riêng của từng trình duyệt, nên Copy ở Chrome thì Firefox/Edge không thấy. "Copy variations" ghi thêm dữ liệu vào Clipboard hệ thống (dòng đầu `ETSY_VARIATIONS_V1`), còn "Dán variations"
và "Chỉ điền giá" ưu tiên đọc Clipboard, không có mới dùng dữ liệu đã lưu trong trình duyệt. Lần đầu trình duyệt
có thể hỏi quyền đọc Clipboard: bấm Cho phép. Không Copy thứ khác vào Clipboard giữa lúc Copy và Dán.

### Dán thẳng từ Google Sheets (v9.36)

Không cần listing nguồn nữa: bảng giá/size/màu nằm trên Google Sheets thì copy thẳng từ đó.

1. Trên Sheets, bôi chọn vùng bảng **kèm dòng tiêu đề** (vd `A2:E60` — dòng "Type & Size | Giá Sale 30% |
   Giá List Etsy | 2-sided | Color"; dòng tiêu đề lớn kiểu "Tshirt 2D" chọn lẫn vào cũng được) → `Ctrl+C`.
2. Sang trang tạo/sửa listing, bấm **🎨 Dán variations**. Script nhận ra Clipboard là bảng (TSV) và mở hộp thoại:
   - **Variation 1** (mặc định tên `Style & Size`) lấy từ cột tên (tiêu đề có size/style/type).
   - **Giá lấy từ cột**: chọn 1 trong các cột số (Giá Sale / Giá List Etsy / 2-sided...). Mặc định là cột
     chọn lần trước, lần đầu là cột có chữ "List"/"Etsy".
   - **Variation 2** (mặc định `Color`) lấy từ cột màu, không đặt giá. Bỏ tick nếu không cần.
   - Phần xem trước báo số option, khoảng giá, các dòng **bị bỏ qua vì cột giá đang trống** (vd các dòng
     Gildan chưa có giá — Etsy khoá switch Visible khi giá trống nên không tạo dòng ẩn không giá được), các
     dòng có chữ "Sold out" (từ v9.52 **không còn tự tắt Visible**), và **chặn dán** nếu có tên dài quá
     **20 ký tự** hoặc bị trùng (Etsy sẽ cắt/từ chối, làm lệch bước điền giá).
3. Bấm **Dán vào Etsy** → chạy đúng luồng "Dán variations" cũ (tạo variation → Prices vary → Apply → điền giá).

Đổi giá trên sheet sau này: copy lại bảng rồi bấm **💲 Chỉ điền giá** ở listing đã có variations — chỉ ghi đè
giá, khớp theo tên option. Tên variation và cột giá đã chọn được nhớ cho lần sau; dữ liệu lần dán gần nhất cũng được
lưu như "Copy variations" nên lần sau Clipboard không còn bảng thì vẫn dán lại được.

**Gợi ý cho gọn sheet:** giá trong bảng hiện tại theo đúng công thức `List = Sale / 0.7` và
`2-sided = (Sale + 6) / 0.7` (làm tròn 2 số) — chỉ cần nhập tay cột Giá Sale, 2 cột kia để công thức
(`=ROUND(B3/(1-$H$1),2)`, `=ROUND((B3+$H$2)/(1-$H$1),2)` với `H1 = 30%`, `H2 = 6`), đổi % giảm giá hay phụ
thu 2 mặt chỉ sửa 1 ô.

# Etsy Auto Tracking — Tự động điền tracking từ Google Sheet

Userscript thứ hai trong repo này, độc lập với script phía trên.

- File script: [`etsy-auto-tracking.user.js`](etsy-auto-tracking.user.js)
- Cài đặt: mở Violentmonkey → **Create a new script** → dán toàn bộ nội dung file → **Save**.

## Chức năng

Tự động hoàn tất các đơn Etsy chưa có tracking bằng cách lấy tracking number + shipping carrier
tương ứng từ **1 link Google Sheet** — không cần copy/paste thủ công mỗi lần.

**Khớp đơn theo 2 bước**: mỗi đơn Etsy được so khớp trước tiên theo **mã đơn** (order id ↔ cột
ORDER CODE bên Sheet, kể cả các mã có hậu tố 1 chữ cái như `...342a` — trường hợp đơn bị huỷ rồi
làm lại dưới mã mới). Nếu không tìm thấy mã trùng, script tự **thử lại bằng tên khách nhận hàng**
(tên trong mục "Ship to" của đơn Etsy, so với cột FULL NAME bên Sheet) trước khi kết luận là không
khớp. Khi có nhiều đơn cùng khớp (VD do mã đơn có hậu tố), script ưu tiên chọn đơn nào **có sẵn
tracking**. Log sẽ ghi rõ `found (by customer name)` khi khớp qua tên thay vì mã đơn.

**Cách nạp dữ liệu:**
1. Trên (từng) Google Sheet: **Share** → đổi chế độ chia sẻ thành **"Anyone with the link"** —
   quyền **Viewer**. (Không cần cấp quyền Editor, chỉ cần xem được.)
2. Copy link của sheet (bất kỳ dạng link Share/Address bar nào có `/spreadsheets/d/<id>/` là dùng
   được — link kèm `#gid=...` sẽ tự chọn đúng tab/sheet con).
3. Dán vào ô "Link Google Sheet" trong panel — **có thể dán nhiều link, mỗi link 1 dòng** (VD nếu
   bạn tách tracking ra nhiều sheet riêng theo tháng/xưởng). Ngay dưới ô nhập có dòng đếm tự động
   (VD "3 dòng — 3 link Sheet hợp lệ") để biết ngay có đang tách đúng mỗi link 1 dòng hay không,
   không cần bấm nút nào để kiểm tra. Script tải và gộp dữ liệu từ tất cả các link lại thành 1
   danh sách trước khi so khớp; nếu 1 link lỗi (không public, thiếu cột...) script vẫn tiếp tục
   với các link còn lại và báo rõ link nào lỗi, chỉ báo lỗi hẳn khi **không** link nào tải được.
   Bấm **Start** là script tự tải dữ liệu mới nhất từ các link đó rồi mới chạy — không cần dán lại,
   kể cả sau khi tracking trong sheet được cập nhật thêm.
4. Script tải trực tiếp bản CSV của từng sheet (có đủ header thật), nên tự dò cột theo **tên cột**
   (`ORDER CODE`, `FULL NAME`, `TRACKING`, `DVVC`, `ORDER DATE`) thay vì đoán vị trí cố định —
   không phụ thuộc thứ tự cột hay sheet có ô xuống dòng (Alt+Enter) trong tên/địa chỉ. Nếu cùng 1
   mã đơn xuất hiện ở nhiều sheet, dữ liệu từ sheet dán **sau** sẽ ghi đè sheet dán trước.
5. **Chỉ xét đơn trong 10 ngày gần nhất** (theo cột `ORDER DATE`, định dạng `ngày/tháng/năm` như
   `20/9/26`) — đơn cũ hơn bị bỏ qua hoàn toàn, không nạp vào danh sách so khớp. Đổi hằng số
   `RECENT_DAYS_LIMIT` ở đầu file nếu muốn khác 10 ngày. Dòng nào không đọc được ngày (sai định
   dạng, ô trống, hoặc sheet không có cột ngày) thì vẫn được giữ lại như bình thường.

Trên tab Etsy sẽ có panel nổi góc dưới phải với nút **Start / Pause / Stop**. Bấm **Stop** sẽ xoá
log trong panel (các link Sheet đã lưu thì vẫn được giữ nguyên, không cần dán lại).

Panel có thể **thu gọn / xổ ra**: bấm vào dòng tiêu đề "Etsy Auto Tracking" để đóng panel lại chỉ
còn thanh tiêu đề, bấm lại để mở ra như cũ. Trạng thái thu gọn và vị trí kéo thả đều được nhớ qua
`localStorage`, giữ nguyên giữa các lần load lại trang. Kéo thả vẫn hoạt động bình thường (chỉ coi
là "bấm" khi con trỏ gần như không di chuyển).

## Logic xử lý (theo từng đơn trên trang Etsy)

1. Quét toàn bộ đơn đang hiển thị trên trang Etsy (order id trong link `?order_id=...`).
2. **Trước khi mở bất kỳ ô nhập nào**, tra cứu mã đơn này trong dữ liệu Sheet đã tải:
   - Nếu **không tìm thấy** mã khớp (kể cả thử theo tên khách) → bỏ qua đơn này hoàn toàn, không
     đụng vào Update progress/Complete order bên Etsy.
   - Nếu **tìm thấy** → có tracking number + tên carrier (VD: `USPS`, `DHL eCommerce`).
3. Chỉ khi có kết quả, mới bấm **Update progress → Complete order** để mở modal, sau đó:
   - Chọn carrier trong dropdown bằng cách so khớp text (VD: `DHL eCommerce` → chọn `DHL`).
   - Nếu không có carrier tương ứng trong dropdown → chọn **Other** rồi gõ tay tên carrier gốc
     (VD: `USPS` → Other → gõ `USPS`).
   - Điền tracking number.
   - Bấm **Complete order** để hoàn tất.
4. Lặp lại cho từng đơn trên trang Etsy hiện tại. Có thể **Pause** để tạm dừng đúng vị trí đang
   chạy (bấm lại Start để tiếp tục), hoặc **Stop** để huỷ hẳn — lần Start sau sẽ quét lại từ đầu
   danh sách đơn hiện có trên trang.

## Ghi chú

- Danh sách carrier trong dropdown "Shipping carrier" khác nhau tuỳ tài khoản Etsy; có thể chỉnh
  `CARRIER_ALIASES` ở đầu file nếu việc so khớp tự động (`matchCarrierOption`) chọn sai carrier.
- Mở Console (F12) để xem log `[AutoTrack]` khi debug.
- Nếu Google trả về trang đăng nhập thay vì dữ liệu, sheet chưa được share công khai — xem lại
  bước 1 ở trên (Share → Anyone with the link → Viewer).


---

# Etsy Order Scraper + Earnings -> Excel

Userscript riêng cho trang `https://www.etsy.com/your/orders*`.

- File script: [`etsy-order-earnings.user.js`](etsy-order-earnings.user.js)
- Cài đặt: mở Violentmonkey → **Create a new script** → dán toàn bộ nội dung file → **Save**.

Panel nổi có thể thu nhỏ thành biểu tượng tròn "Order" và kéo thả tự do; vị trí được nhớ qua
`GM_setValue`/`GM_getValue`. Có 3 chức năng tách riêng:

| Nút | Việc làm |
|---|---|
| 🔍 Quét đơn + Earnings & tải Excel | Quét toàn bộ đơn đang hiển thị trên trang, sau đó với mỗi mã đơn: **bấm trực tiếp vào mã đơn** để mở bảng order details (không gõ vào ô tìm kiếm), bấm tab Earnings để lấy số tiền, rồi quay lại danh sách cho đơn tiếp theo. Nhờ không dùng ô tìm kiếm nên trang danh sách hiện tại không bị mất, xuất được đầy đủ các đơn còn lại. |
| 📦 Quét đơn & tải Excel | Chỉ quét đơn và xuất Excel ngay, không lấy Earnings (cột `Earnings` để trống) — dùng khi cần xuất nhanh. |
| 💰 Lấy Earnings theo mã đơn & tải Excel | Nhập tay danh sách mã đơn (mỗi dòng 1 mã), script dùng ô tìm kiếm để tra từng mã (giữ nguyên cách làm của bản gốc, vì các mã này có thể không nằm trong danh sách đang hiển thị), xuất file `earnings_result.xlsx` gồm 2 cột Mã đơn + Earnings. Nếu danh sách nhập có **mã đơn trùng nhau**, chỉ lấy Earnings cho lần xuất hiện đầu tiên, các dòng trùng sau đó để trống Earnings (không tra lại). |

So với bản gốc (chỉ quét đơn, không có Earnings):

- Đã bỏ 2 cột `Printing` và `Account`.
- Đã thêm cột `Earnings` ngay bên phải cột `Date Fulfil` (chỉ số tiền, không kèm ký hiệu `$`).
  Nếu 1 đơn có nhiều sản phẩm (ra nhiều dòng), Earnings chỉ được điền vào **dòng đầu tiên**
  của đơn đó, các dòng sau để trống.
- Cột `size` dạng khoảng số (vd size trẻ em `5-6T`, `7-8T`) được đổi dấu `-` thành `/` khi
  xuất Excel (`5-6T` → `5/6T`). Các size khác (`L`, `XL`, `2T`...) giữ nguyên.
- Đơn giao ra **ngoài United States** mà không đọc được số điện thoại thật trên trang sẽ được
  tự động điền 1 số điện thoại ảo (10 chữ số **ngẫu nhiên**, khác nhau cho từng đơn mỗi lần
  chạy) vào cột `phone` — tránh để trống khi in vận đơn.
- Cột `Date Fulfil` được **tự động điền ngày chạy script** theo định dạng `dd/mm/yyyy`.
- File Excel xuất ra (2 chức năng đầu) **không có dòng header**.
- Nếu đơn không có `state` (một số nước ngoài United States không có khái niệm "state"),
  cột `state` sẽ tự điền tạm giá trị `city` thay vì để trống.
- Tên file (`etsy_orders_yyyy-mm-dd.xlsx`) và cột `Date Fulfil` đều tính theo **giờ Việt Nam
  cố định (UTC+7)**, không phụ thuộc múi giờ hệ thống của máy đang chạy script. Nhiều người
  dùng VPS/RDP đặt ở Mỹ để chạy Etsy — nếu tính theo giờ hệ thống của máy đó, ngày xuất ra có
  thể lệch cả nửa ngày so với ngày thực tế ở Việt Nam.

## Bấm sang tab Earnings trước khi đọc số tiền

Trước đây script bỏ qua bước bấm tab "Earnings" vì cho rằng Etsy render sẵn nội dung cả 2 tab
("Order details" và "Earnings") ngay khi mở bảng, chỉ ẩn/hiện bằng CSS. Thực tế đúng là cả 2 tab
đều có sẵn trong DOM, nhưng **tab "Order details" mới là tab mặc định đang hiển thị** — nội dung
tab "Earnings" vẫn bị ẩn (`display: none`) cho tới khi bấm chọn tab đó. Vì script sau đó có thêm
bước chỉ chấp nhận span **đang thực sự hiển thị** (để tránh đọc nhầm số tiền cũ còn sót lại, xem
mục bên dưới), nếu không bấm tab thì sẽ không bao giờ tìm thấy span nào hợp lệ và bị timeout.

Script đã bấm lại tab "Earnings" (tìm theo đúng chữ "Earnings", khớp tuyệt đối) ngay sau khi mở
bảng order details, trước khi đọc số tiền — chậm hơn một chút nhưng chắc chắn lấy đúng.

## Chỉ hiện panel trên đúng trang danh sách đơn hàng

`@match` khớp theo dạng `https://www.etsy.com/your/orders*` (có dấu `*` ở cuối) nên về mặt kỹ
thuật script cũng chạy trên các trang con khác cùng tiền tố, ví dụ `/your/orders/completed`.
Script giờ kiểm tra thêm `location.pathname` và chỉ tạo panel khi đang ở trang thuộc
`/your/orders` (vd `/your/orders/sold` — URL thật của trang đơn hàng mặc định, các tab lọc như
"Completed" cũng đổi sang `/your/orders/completed`), không hiện ở các trang hoàn toàn khác.

*(Bản đầu yêu cầu khớp tuyệt đối `/your/orders` không có đoạn nào theo sau — bị lỗi ẩn mất
panel vì URL thật của trang đơn hàng không bao giờ trần trụi như vậy, luôn có thêm `/sold` hay
tên tab. Đã sửa lại dùng `startsWith` thay vì khớp tuyệt đối.)*

## Hiển thị số phiên bản trên panel

Panel giờ hiện số phiên bản đang chạy (vd `v2.13`) ở cả 2 dạng: dưới biểu tượng 📦 khi thu nhỏ,
và cạnh tiêu đề "Order Scraper" khi mở rộng — để biết đang chạy đúng bản mới nhất mà không cần
mở Violentmonkey ra kiểm tra `@version`.

**Nút "⟳ Cập nhật"** nằm ngay cạnh số phiên bản ở thanh tiêu đề (khi panel mở rộng). Bấm vào sẽ
mở link cài đặt bản mới nhất trên GitHub (`@updateURL`/`@downloadURL`, nhánh `main`); Violentmonkey
tự hiện hộp thoại **Cài đặt/Cập nhật** kèm số phiên bản mới — bấm xác nhận rồi tải lại trang (F5).
Bản mới chỉ có trên link này **sau khi đã merge vào `main`**.

## Tối ưu tốc độ quét/lấy Earnings

Trước đây mỗi bước (bấm mã đơn, bấm tab Earnings, đóng overlay...) đều có 1 khoảng nghỉ CỐ ĐỊNH
600ms trước khi kiểm tra kết quả, dù trang có render nhanh hơn hay không — cộng dồn lại làm mỗi
đơn tốn thêm khoảng 2 giây nghỉ vô ích. Đã tối ưu:

- Bỏ các khoảng nghỉ cố định đứng ngay trước một bước tự chờ (`waitFor`) — bước chờ đó đã tự
  kiểm tra liên tục cho tới khi phần tử xuất hiện, nên nghỉ thêm trước đó chỉ làm chậm vô ích.
- Giảm chu kỳ kiểm tra của `waitFor` từ 200ms xuống 100ms, giúp bắt được kết quả sớm hơn.
- Giảm khoảng nghỉ giữa các đơn (chỉ để tránh gửi yêu cầu dồn dập) từ 400ms xuống 200ms.
- Riêng bước chờ số tiền Earnings **ổn định** (không bắt trúng số đang chạy hiệu ứng đếm) vẫn
  giữ đúng độ an toàn — tính theo thời gian thực (300ms không đổi giá trị), không bị ảnh hưởng
  bởi việc kiểm tra nhanh hơn.

Kết quả: quét nhanh hơn rõ rệt với đơn hàng nhiều, mà không đánh đổi độ chính xác.

## Sửa lỗi mất số 0 đầu ở postalCode

Một số zipcode của Mỹ (và vài nước khác) có số 0 ở đầu, ví dụ `"01234"`. Nếu chỉ để nguyên,
số 0 đầu có thể bị mất khi:

1. **Dán (Ctrl+V) trực tiếp** dữ liệu TSV vào Excel/Google Sheets — dán văn bản thuần không
   mang theo kiểu ô, nên Excel/Sheets tự đoán đây là SỐ và bỏ số 0 đầu (`"01234"` → `1234`).
2. **Sửa tay lại ô đó** trong file `.xlsx` sau khi đã tải về — nếu cột không được đặt sẵn định
   dạng Text, gõ lại số sẽ bị Excel tự chuyển về dạng số và mất số 0 đầu ngay lập tức.

**File `.xlsx` tải về**: đã sửa triệt để — cột `postalCode` được đặt sẵn định dạng **Text**
trong file, nên số 0 đầu luôn được giữ, kể cả khi bạn sửa tay lại sau này.

**Dán (Ctrl+V) trực tiếp vào Google Sheets**: đây là giới hạn của Google Sheets, không sửa được
từ phía script. Bản đầu có thử thêm dấu nháy đơn `'` trước zipcode (mẹo hay dùng với Excel), nhưng
Google Sheets **không ẩn dấu nháy khi dán văn bản từ nguồn ngoài vào** (chỉ ẩn khi tự gõ trực
tiếp) — dấu nháy lại hiện ra trước số, rối hơn, nên đã **bỏ mẹo này**.

Cách xử lý đúng cho Google Sheets: chọn cột `postalCode` trong sheet của bạn → **Format → Number
→ Plain text** (chỉ cần làm 1 lần cho cột đó). Sau đó mọi lần dán (không riêng gì từ script này)
Sheets sẽ giữ nguyên chuỗi dán vào, không tự chuyển thành số nữa.

## Tự động chuyển chữ không phải Latin sang Latin

Các trường `name`, `address1`, `address2`, `city`, `state` được tự động kiểm tra và chuyển sang
chữ Latin nếu chứa chữ không phải Latin (tên người mua ở Nga, Hy Lạp, Hàn Quốc, Ả Rập, Do Thái,
Trung Quốc...), để phiếu in vận đơn không bị lỗi font/không đọc được. Không dùng thư viện CDN
ngoài cho phần này (tránh rủi ro CDN lỗi mạng như từng gặp với XLSX) — toàn bộ bảng chuyển đổi
nằm ngay trong file script.

Xử lý theo 2 mức, tuỳ mức độ "mất thông tin" của việc chuyển đổi:

- **Chữ Latin có dấu** (tiếng Việt, Pháp, Tây Ban Nha, Đức, Ba Lan, Thổ Nhĩ Kỳ...) — vd
  `"Nguyễn Văn Đệ"` → `"Nguyen Van De"`, `"İstanbul Şişli"` → `"Istanbul Sisli"`: chuyển **âm
  thầm**, không cần xem lại, vì đây vẫn là đúng chữ đó chỉ bỏ dấu.
- **Chữ không phải hệ Latin** (Cyrillic - Nga, Hy Lạp, Hàn Quốc, Ả Rập, Do Thái...) — vd
  `"Владимир Путин"` → `"Vladimir Putin"`: đây là **phiên âm gần đúng** (kiểu unidecode), không
  phải chuẩn phiên âm chính thức của từng ngôn ngữ, nên các dòng này được **đánh dấu để bạn kiểm
  tra lại** — sau khi quét xong, panel sẽ báo số trường đã chuyển, và Console (F12) có bảng chi
  tiết từng dòng (mã đơn, tên trường, giá trị gốc, giá trị mới).
- Chữ Hán/Nhật Kanji không có bảng chuyển đổi riêng (không khả thi khi không dùng thư viện lớn)
  nên được **giữ nguyên** nhưng vẫn nằm trong danh sách cần kiểm tra lại.

## Auto Tracking: xung đột với script cũ "Etsy Auto Tracking (from Google Sheet)"

**Triệu chứng**: tìm thấy tracking nhưng không điền; modal "Complete order" mở ra rồi tắt rất nhanh;
console có log từ **2 file** cùng lúc (`Etsy Order Scraper + Earnings -> Excel.user.js` và
`Etsy Auto Tracking (from Google Sheet).user.js`), có khi cùng 1 đơn bị báo "found" ở script này
nhưng "not found" ở script kia.

**Nguyên nhân**: từ bản 3.0 Auto Tracking đã được **gộp vào Order Scraper** và script riêng bị xoá
khỏi repo, nhưng bản cũ vẫn **còn cài trong Violentmonkey** (cập nhật không tự xoá nó). Cả hai dùng
cùng ID phần tử (`at-start`, `at-pause`, `at-stop`, `at-log`...) và script cũ lấy nút bằng
`document.getElementById('at-start')` nên bám luôn vào nút của panel Order Scraper → **1 lần bấm
Start chạy 2 vòng cùng lúc**, 2 vòng tranh nhau mở/đóng modal của cùng 1 đơn.

**Cách xử lý (bạn làm ở MỖI shop)**: mở Violentmonkey → xoá (hoặc tắt) script
**"Etsy Auto Tracking (from Google Sheet)"** → F5 trang đơn hàng.

**Script này đã được chặn xung đột**: phần Auto Tracking dùng ID riêng (`eos-at-...`) nên script cũ
không còn bám vào nút của nó được; và nếu phát hiện script cũ còn chạy (có `#at-panel`) thì hiện
khung đỏ cảnh báo và **khoá nút Start** cho tới khi bạn xoá script cũ.

## Auto Tracking: không chạy trùng khi bấm Start nhiều lần, Stop dừng ngay

Phát hiện từ video lỗi: log hiện **"Fetching Sheet" 2 lần** và **"Stopped by user" / "All done" 2 lần**
— tức đã có **2 vòng chạy song song** trên cùng các đơn. Nguyên nhân: cờ "đang chạy" chỉ bật khi
`runAll()` bắt đầu, tức **sau khi tải xong Sheet (mất vài giây)**; bấm Start thêm lần nữa trong lúc
đó vẫn lọt qua kiểm tra → tải Sheet nhiều lần và chạy nhiều vòng cùng lúc. Hai vòng cùng bấm menu
"Update progress" của 1 đơn sẽ đóng/mở chồng nhau nên dropdown không mở → đứng yên chờ hết 8 giây.

Đã sửa:

- Bấm Start lúc đang tải Sheet chỉ báo "Đang tải Sheet để bắt đầu..." và bỏ qua; `runAll()` cũng
  từ chối chạy khi đã có 1 vòng đang chạy.
- **Stop dừng ngay** (vài trăm ms), không còn phải đợi hết 8 giây của bước đang chờ, và không còn ghi
  `ERROR` giả khi chỉ bấm Stop.

Nếu đơn vẫn đứng yên sau dòng `found ...`, log sẽ báo rõ `ERROR processing row: Timeout waiting for:
dropdown open for order ...` — gửi dòng đó để xác định tiếp.

## Cột Personalization lấy mọi tuỳ chọn cá nhân hoá, không chỉ nhãn "Personalization"

Mỗi listing tự đặt tên cho ô tuỳ chọn của khách (vd `Personalization`, `Outline Section`,
`Primary Color`...). Trước đây script chỉ đọc đúng nhãn **"Personalization"** nên đơn dùng tên khác
(vd `Outline Section: Minnie (with bow)`) bị bỏ trống cột Personalization.

Giờ script lấy **giá trị của mọi dòng tuỳ chọn khác** trong khối sản phẩm — trừ các dòng cố định
đã có cột riêng (`Quantity`, `Style & Size`/`Size`, `Color`). Nếu 1 sản phẩm có nhiều tuỳ chọn thì
nối bằng ` | ` (vd `Minnie (with bow) | Emma`). Chỉ xuất **giá trị**, không kèm tên nhãn.

## Cột PrintingMethod và Account

Thêm 2 cột ở ĐẦU file Excel xuất ra:

- **PrintingMethod**: mặc định là `DTF` cho mọi sản phẩm. Là `DTG` nếu rơi vào 1 trong 2
  trường hợp: (1) `title` chứa **"Comfort Youth"** hoặc **"Bella Adult"** (không phân biệt
  hoa/thường), hoặc (2) đơn **không giao ở United States** (địa chỉ `country` khác
  "United States"). Nếu 1 đơn có nhiều sản phẩm mà có **ít nhất 1** sản phẩm là `DTG`, thì
  **toàn bộ sản phẩm còn lại trong CÙNG đơn đó** cũng được điền `DTG` theo (không in lẫn 2
  phương pháp trong 1 đơn).
- **Account**: luôn để trống, bạn tự điền tay.

## Quy đổi màu ghép ("A/B/C") theo loại áo

Một số listing gộp nhiều màu THẬT SỰ khác nhau vào chung 1 lựa chọn "Color" dạng
`"Ivory/Natural/Sand"`, vì cùng 1 listing bán nhiều loại áo (Comfort Colors, Bella Canvas,
Sweatshirt/Hoodie, Toddler...) nhưng dùng chung 1 option màu trên giao diện Etsy. Script xác
định loại áo từ cột `title` (vd `"Comfort-Adult Tee"`, `"Bella-Youth Tee"`, `"Toddler Tee"`,
`"Sweatshirt-Adult"`, `"Hoodie-Adult"`), rồi so từng mảnh trong chuỗi `A/B/C` với **bảng màu
chuẩn** của đúng loại áo đó (copy từ bảng màu do xưởng in cung cấp) — mảnh nào là 1 tên màu có
thật trong bảng màu của loại áo đó thì điền mảnh đó.

Các bảng màu hiện có: Comfort Colors Adult, Comfort Colors Youth, Bella Canvas Adult, Bella
Canvas Youth, Toddler, Sweatshirt/Hoodie (Gildan Adult) — mỗi bảng là 1 mảng tên màu ở đầu file
`etsy-order-earnings.user.js` (mục "QUY DOI MAU GHEP...").

Nếu **không mảnh nào khớp**, hoặc **từ 2 mảnh trở lên cùng khớp** (mơ hồ, không biết chọn mảnh
nào) — script **giữ nguyên chuỗi gốc** `A/B/C`, không đoán bừa. Màu không có dấu `/` (màu đơn)
cũng giữ nguyên, không áp dụng logic này.

### Cập nhật bảng màu

Khi bảng màu của xưởng in thay đổi, hoặc thiếu 1 tên màu nào đó khiến script không nhận diện
được (giữ nguyên `A/B/C`), chỉ cần thêm/sửa tên màu (đúng chính tả, không phân biệt hoa/thường)
vào đúng mảng tương ứng — không cần sửa logic so khớp (`resolveColorForGarment`).

### Bí danh khi Etsy ghi tên màu khác với tên chính thức

Có trường hợp Etsy hiển thị 1 mảnh trong chuỗi `A/B/C` KHÁC với tên chính thức trong bảng màu —
ví dụ áo Bella Canvas, Etsy ghi mảnh là `"Dark Heather"` nhưng tên chính thức của Bella Canvas
lại là `"Dark Grey Heather"`. Nếu chỉ so khớp tên chính xác thì mảnh này sẽ không khớp được với
bảng màu, script sẽ giữ nguyên `A/B/C` thay vì điền đúng màu.

Đã thêm 1 bảng "bí danh" cho mỗi loại áo để xử lý đúng trường hợp này: key là tên mà Etsy hiển
thị, value là tên CHÍNH THỨC trong bảng màu — khớp được bí danh nào thì điền ra đúng tên chính
thức đó, không điền nguyên văn tên Etsy ghi.

**Chỉ sửa trong code** (từ v3.5): đã bỏ nút "🎨 Sửa quy đổi màu" và hộp thoại trên panel — bảng bí danh nằm cứng trong `BI_DANH_MAU` (đầu file script), dùng chung cho mọi shop.

Phần "Tên Etsy" của 1 dòng có thể là:

- **1 mảnh màu đơn** (vd `Dark Heather=Dark Grey Heather`) — áp dụng khi mảnh đó xuất hiện
  trong chuỗi màu ghép `A/B/C`, dù đứng ở vị trí nào.
- **Cả một tổ hợp nhiều màu, có dấu `/`** (vd `Blossom/Light Pink=Pink`) — áp dụng khi TOÀN BỘ
  chuỗi Color của sản phẩm đúng bằng tổ hợp đó (khoảng trắng quanh dấu `/` không quan trọng,
  `"Blossom / Light Pink"` và `"Blossom/Light Pink"` đều khớp). Cách này được kiểm tra TRƯỚC,
  nên nếu vừa có bí danh cho cả tổ hợp vừa có bí danh cho từng mảnh riêng, bí danh cho **cả tổ
  hợp** sẽ được ưu tiên dùng.

Các bí danh trong **bảng chuẩn** hiện tại (bản 1):

| Loại áo | Etsy ghi | Điền ra |
|---|---|---|
| Comfort Colors Adult | `Orange` | `Burnt Orange` |
| Bella Canvas Adult | `Blue` | `Baby Blue` |
| Bella Canvas Adult | `Dark Heather` | `Dark Grey Heather` |
| Bella Canvas Youth | `Dark Heather` | `Dark Grey Heather` |
| Toddler | `Violet` | `Lavender` |
| Toddler | `Dark Heather` | `Vintage Smoke` |
| Toddler | `Blue` | `Light Blue` |
| Toddler | `Blossom/Light Pink` (cả tổ hợp) | `Pink` |
| Toddler | `Pepper/Dark Heather` (cả tổ hợp) | `Vintage Smoke` |
| Toddler | `Moss/Military Green` (cả tổ hợp) | `Military Green` |
| Comfort Colors Adult | `Yam/Orange` (cả tổ hợp) | `Yam` |
| Bella Canvas Youth | `Blossom/Light Pink` (cả tổ hợp) | `Pink` |
| Sweatshirt/Hoodie | `Blue` | `Light Blue` |
| Sweatshirt/Hoodie | `Pink` | `Light Pink` |
| Sweatshirt/Hoodie | `Forest` | `Forest Green` (v3.8) |

Từ v3.9, riêng **Sweatshirt/Hoodie** các bí danh trên áp dụng cả cho **màu đơn không có `/`** (vd `Forest` → `Forest Green`, `Blue` → `Light Blue`, `Pink` → `Light Pink`). Các loại áo khác vẫn giữ nguyên màu đơn.

### Dùng chung 1 bảng cho nhiều shop (mỗi shop 1 trình duyệt)

Bảng `BI_DANH_MAU` đặt cứng trong code nên mọi shop luôn giống nhau. Cần đổi quy đổi màu: nhờ sửa
`BI_DANH_MAU`, tăng `@version`, merge vào `main`, rồi ở **mỗi shop** bấm **"⟳ Cập nhật"** → xác nhận
→ F5. Số phiên bản trên panel giúp kiểm tra shop nào chưa cập nhật. (Bảng cũ đã lưu trong trình
duyệt từ các bản trước không còn được dùng.)

## Tự động copy dữ liệu vào clipboard

Mỗi lần tải file Excel xuống (cả 2 chức năng "Quét đơn..." và "Lấy Earnings theo mã đơn"), script
đồng thời copy luôn toàn bộ dữ liệu vào clipboard dưới dạng TSV (các cột cách nhau bằng Tab). Bạn
có thể mở sẵn sheet đích rồi bấm `Ctrl+V` dán thẳng vào, không cần mở file `.xlsx` vừa tải ra. Dữ
liệu copy giống hệt dữ liệu trong file (không có dòng header, đúng thứ tự cột).

## Bật/Tắt riêng từng nút Quét đơn

Đã bỏ ô ghi chú, thay bằng 1 ô tích (checkbox) đứng ngay bên cạnh mỗi nút **"🔍 Quét đơn +
Earnings"** và **"📦 Quét đơn"**. Bỏ tích ô nào thì nút tương ứng sẽ xám đi và không bấm được
nữa — dùng để tự chặn bớt nút không muốn dùng trên account/máy đó (mỗi trình duyệt/profile chạy
script coi như 1 account riêng). Trạng thái được lưu lại qua `GM_setValue` nên vẫn còn khi tải
lại trang, và không bị bật nhầm lại sau khi quét xong.

Dòng hướng dẫn "Lấy Earnings theo danh sách mã đơn (nhập tay)" phía trên ô nhập mã đơn cũng đã
được bỏ.

## Gọn lại giao diện panel, nút chạy có hiệu ứng, log tiếng Việt (v3.5)

- Bỏ dòng "Đã lưu: xx dòng" và nút "🎨 Sửa quy đổi màu" (panel ngắn hơn, ~430px thay vì dài hơn).
- Bỏ dòng trạng thái "Idle / Running…". Thay vào đó **nút đang chạy sẽ có vệt sáng chạy ngang +
  viền sáng** (quét đơn, Earnings theo mã đơn, Bắt đầu điền tracking); khi tạm dừng thì nút
  "Tạm dừng" sáng lên và đổi thành "▶ Tiếp tục". Các nút khác vẫn bị khoá khi đang chạy.
- Khối Auto Tracking dùng chung kiểu nút/ô nhập/màu với Order Scraper (trước trông như 2 script
  ghép lại); nhãn nút: Bắt đầu / Tạm dừng / Dừng.
- Dòng log trong panel Auto Tracking chuyển sang tiếng Việt ngắn gọn (vd `Đơn 4222… (Tên)...`,
  `Thấy: mã / DVVC`, `✓ Đã điền xong.`, `✗ Lỗi khi điền: …`). Console (F12) vẫn giữ thông báo
  kỹ thuật gốc cho việc debug.

## Auto Tracking: lỗi HTTP 401 dù Sheet đã chia sẻ công khai (v3.6)

Script đọc Sheet bằng `GM_xmlhttpRequest`, mặc định gửi kèm cookie Google của trình duyệt. Khi trình
duyệt đang đăng nhập (nhiều) tài khoản Google không có quyền, Google trả **401** kể cả với Sheet đã
để "Anyone with the link". Từ v3.6, gặp 401/403 script **tự thử lại không gửi cookie** (nặc danh);
Sheet hạn chế vẫn đọc được ở lần đầu nhờ cookie. Nếu vẫn lỗi, thông báo nói rõ cần kiểm tra chia sẻ
và Sheet phải là Google Sheets gốc (không phải file `.xlsx` tải lên Drive).

## Gildan: thêm "Y" cho size Youth + quy đổi màu Ivory/Natural (v3.7)

- Title có **Gildan** và **Youth** (vd `Gildan Youth`, `Gildan-Youth Tee`): size chữ tự thêm `Y`
  phía trước khi xuất Excel/clipboard — `M` → `YM`, `XL` → `YXL` (không thêm lại nếu đã có `Y`;
  size không phải dạng chữ như `5-6T` giữ nguyên; Gildan Adult không đổi).
- Quy đổi màu mới cho áo Gildan (Adult và Youth): `Ivory/Natural` → `Natural` (bảng `BI_DANH_MAU.gildan`).
- v3.9.1 (chỉ đổi màu): Gildan thêm `Moss/Military Green` → `Military Green`.
- v3.9.2 (chỉ đổi màu): Comfort Colors Youth `Navy` → `True Navy` (áp dụng cả màu đơn lẫn từng mảnh trong màu ghép).
- v3.9.3 (chỉ đổi màu): Comfort Colors Youth `Red` → `Ko có` (xưởng không có màu này).
- v3.9.4 (chỉ đổi màu): Bella Canvas Adult thêm `Blossom/Light Pink` → `Pink` (Bella Youth đã có từ trước).
- v3.9.5 (chỉ đổi màu): Gildan thêm `Pepper/Dark Heather` → `Dark Heather`.
- v3.13.1 (chỉ đổi màu): Bella Canvas Adult thêm `Chambray/Light Blue` → `Light Blue`.
- v3.21.1 (chỉ đổi màu): Gildan thêm `Forest` → `Forest Green` (áp dụng cả màu đơn không có `/`; các bí danh Gildan khác đều là tổ hợp nên không đổi).
- v3.31.1 (chỉ đổi màu): Toddler `Violet` → `Lavender` áp dụng cả khi là **màu đơn** (không có `/`); trước đó chỉ đổi được khi `Violet` là 1 mảnh trong màu ghép. Với Toddler chỉ riêng `Violet` được quy đổi màu đơn, các màu đơn khác (`Blue`, `Dark Heather`…) giữ nguyên.

## Tự báo có bản mới, kể cả bản nhỏ (v3.10)

Mỗi lần mở trang đơn hàng, script tự đọc `@version` mới nhất trên GitHub (`main`) và so với bản đang chạy
theo từng số (3.9.4 < 3.9.5 < 3.10). Có bản mới thì nút **⟳ Cập nhật** đổi thành nút vàng **⬆ 3.9.5**
kèm thông báo; bấm vào để mở trang cài đặt rồi xác nhận trong Violentmonkey + F5. Script KHÔNG thể tự cài
thầm lặng (Violentmonkey bắt buộc xác nhận). Muốn Violentmonkey tự cập nhật nền: Violentmonkey → Settings →
đặt "Auto update interval" (số ngày, mặc định 1) và bấm "Check for updates" khi cần. Thêm
`@connect raw.githubusercontent.com` để đọc được phiên bản (Violentmonkey có thể hỏi cho phép 1 lần).

## PrintingMethod luôn là DTG (v3.11)

Cột `PrintingMethod` khi xuất Excel/clipboard giờ **luôn là `DTG`** cho mọi sản phẩm, không còn phân biệt
title hay quốc gia (luật cũ: mặc định DTF, chỉ DTG với Comfort Youth / Bella Adult / đơn ngoài US). Muốn
quay lại luật cũ, đặt `LUON_DTG = false` trong `xacDinhPhuongPhapInTheoTitle`.

## Điền tracking: phân biệt "chưa có tracking" / "không có trên Sheet" + bảng tổng kết (v3.12)

- Đơn **có dòng trên Sheet nhưng chưa có tracking** (ô trống, hoặc chỉ là ghi chú như `NGOÀI US`, hoặc cũ quá hạn):
  log ghi **"Chưa tìm được Tracking → bỏ qua."**
- Đơn **không có trên Sheet** (không khớp mã đơn lẫn tên khách): log ghi **"Chưa tìm được trên Sheet → bỏ qua."**
- Khi chạy **xong toàn bộ** (không bị bấm Dừng), nếu có đơn không tìm thấy trên Sheet thì hiện **1 bảng**
  liệt kê mã đơn + tên khách, có nút **📋 Copy mã đơn** và **Đóng**. Đơn chỉ thiếu tracking không vào bảng này.

## Điền tracking: so khớp tên phải kèm mã đơn dạng 12345 / 12345a / 12345b (v3.13)

Thứ tự khớp: (1) mã đơn Etsy khớp **hoàn toàn** mã đơn trên Sheet → dùng luôn; (2) không khớp thì so **tên khách**,
và nếu trùng tên thì **phải so lại mã đơn trên Sheet**: chỉ nhận khi mã đó là mã đơn Etsy + tuỳ chọn 1 chữ cái
(`12345`, `12345a`, `12345b`). Trùng tên nhưng mã đơn khác hẳn (đơn khác của cùng 1 khách) thì **không nhận** và
báo "Chưa tìm được trên Sheet". Nếu có nhiều dòng thoả (vd `12345a` và `12345b`), lấy dòng nằm **sau cùng** trên
Sheet. Log ghi rõ mã đơn trên Sheet đã khớp, vd `Thấy (theo tên + mã đơn 12345a): ...`.

## Nút Copy tiêu đề sản phẩm ngay trên danh sách đơn (v3.14)

Mỗi sản phẩm trong danh sách đơn có 1 nút nhỏ **Copy** ngay sau tiêu đề listing. Bấm vào copy **toàn bộ tiêu
đề** vào clipboard, nút đổi thành **✓ Copied** (nền xanh) khoảng 2 giây rồi trở lại "Copy". Nút tự thêm cho cả
sản phẩm mới hiện ra khi lọc/đổi trang. Tiêu đề được nhận diện theo vị trí (đoạn chữ dài đầu tiên phía trên các
dòng Quantity / Style & Size / Color của khối sản phẩm), nên nếu Etsy đổi cấu trúc trang mà nút không hiện hoặc
copy sai đoạn chữ thì cần chỉnh lại hàm `timTieuDeSanPham`.

## Sửa lỗi Personalization nhiều dòng không ra cột Personalization (v3.14.1)

**Nguyên nhân**: với 1 số listing Etsy hiển thị Personalization bằng thẻ **`<div>`** thay vì `<span>`
(`<div class="text-gray-lighter">Personalization</div><div class="pre-wrap strong">1. Dad - Charizard⏎2. Kid 1 - …</div>`),
trong khi script chỉ đọc nhãn/giá trị dạng `<span>` → bỏ trống cột. Lỗi không nằm ở việc xuống dòng.

**Sửa**: đọc được cả kiểu `<div>` (cả nhãn "Personalization" lẫn nhãn tuỳ ý khác như "Outline Section"). Giá trị nhiều
dòng được trim từng dòng, bỏ dòng trống và nối bằng ` | ` thành 1 dòng
(vd `1. Dad - Charizard | 2. Kid 1 - Charmeleon | 3. Est. 2026`) — để khi dán vào Google Sheets không bị xuống
dòng làm lệch cột. Nhiều tuỳ chọn cá nhân hoá trong cùng 1 sản phẩm vẫn nối bằng ` | ` như trước.

## Auto Tracking: dừng cả lượt khi Etsy không nhận lệnh gửi + nghỉ ngẫu nhiên giữa các đơn (v3.15)

**Hiện tượng**: modal điền tracking vẫn điền được nhưng nút **Complete order quay mãi**, modal bị đóng, các đơn
sau lỗi giống hệt cho đến khi F5. Console có `net::ERR_CONNECTION_CLOSED` ở `/api/v3/ajax/bespoke…/batch-complete`
(kết nối gửi bị Etsy cắt; dòng `"undefined" is not valid JSON` là code của Etsy đọc phản hồi rỗng).

**Sửa**:
1. Nếu sau khi bấm Complete order mà modal **không đóng** (hoặc nút gửi kẹt ở trạng thái quay/khoá) → script coi là
   Etsy không nhận lệnh, **dừng cả lượt ngay**, đóng modal và báo đỏ "bấm F5 rồi Bắt đầu lại" (không còn chạy tiếp
   các đơn sau để chúng lỗi dây chuyền). Sau F5 bấm Bắt đầu lại: đơn đã điền xong không còn nút Complete order nên tự bỏ qua.
2. (v3.16) **Tổng thời gian từ lúc modal mở tới lúc bấm Complete order là 2 giây** (trước đó ngẫu nhiên 2–5 giây;
   đổi hằng số `TONG_THAO_TAC_MODAL_MS`), và 3 thao tác (chọn DVVC, điền tracking, bấm Complete) mỗi cái bắt đầu ở 1
   thời điểm **ngẫu nhiên** trong 2 giây đó. Các bước khác — quét đơn, tra tracking, nghỉ giữa các đơn (2 giây sau mỗi
   đơn đã điền, 0,15 giây với đơn bỏ qua) — **giữ nguyên như trước**. Bấm Dừng trong lúc chờ vẫn thoát ngay.

## Bỏ qua đơn "Payment Processing" khi quét và báo mã đơn (v3.17)

Đơn Etsy đang ở trạng thái **Payment Processing** (chưa xử lý xong thanh toán, chưa nên gửi/in) **không được xuất**
vào Excel/clipboard (cả nút "Quét đơn" lẫn "Quét đơn + Earnings"). Sau khi quét xong hiện **1 bảng** liệt kê từng đơn bị
bỏ qua dạng `Mã đơn - Payment Processing`, có nút **📋 Copy danh sách** và **Đóng**. Nếu cả trang đều là đơn Payment
Processing thì không xuất gì, chỉ hiện bảng này. Nhận diện bằng nhãn trạng thái `Payment Processing` ngay trong khối
đơn (`span#payment-status-msg` / nút popover cùng tên); các đơn khác không bị ảnh hưởng.

## Sửa lỗi quét Earnings bấm nhầm nút Get Help (v3.17.1)

**Hiện tượng**: đang quét "Quét đơn + Earnings" thì khung **Etsy Seller Support / Get Help** ở góc dưới phải bị mở ra.

**Nguyên nhân (nghi nhất, đã tái hiện bằng test)**: để đóng bảng chi tiết đơn, script bấm nút có chữ ẩn "Close" — nhưng lấy
nút **đầu tiên trên cả trang**. Khung Get Help cũng có nút "Close" (nút bật/tắt) và nằm trước bảng đơn trong DOM nên bị bấm
nhầm → khung mở ra thay vì đóng bảng đơn.

**Sửa**: chỉ xét các nút Close đang **hiển thị** và chọn nút **gần tab "Earnings" nhất** (cùng khối bảng chi tiết đơn),
không còn bấm các nút Close khác trên trang. Chưa thử trên Etsy thật; nếu vẫn thấy Get Help mở ra thì gửi lại ảnh/HTML
của nút Close để kiểm tra tiếp.

## Lấy Earnings nhanh bằng API nội bộ của Etsy (v3.18)

Khi mở tab Earnings, Etsy gọi `GET /api/v3/ajax/shop/<shopId>/mission-control/orders/earnings/<orderId>/details/all`
trả JSON chứa `{ amount: 2875, divisor: 100, … }` = số tiền "You earned" ($28.75). Từ v3.18 script gọi thẳng API này (dùng
đăng nhập sẵn có của trang) thay vì mở bảng → bấm tab → chờ hiệu ứng đếm → đóng bảng: khoảng **0,3 giây/đơn** thay vì ~3 giây,
và chạy được cả khi tab bị ẩn. Áp dụng cho cả "Quét đơn + Earnings" lẫn "Earnings theo mã đơn" (không cần tìm kiếm nữa).

**Chống sai**: không biết chắc đường dẫn của số "earned" trong JSON nên script **tự học ở đơn đầu tiên**: đơn đó vẫn lấy bằng cách
bấm giao diện như cũ (số thật trên màn hình), rồi tìm trong JSON đối tượng `{amount, divisor}` cho ra **đúng số đó**
(log Console: `Earnings qua API: dùng đường dẫn …`). Khớp thì các đơn sau mới dùng API. Tự quay lại cách bấm giao diện khi: JSON
không có số khớp ở đơn đầu, API lỗi ≥ 3 lần, bị giới hạn tốc độ (HTTP 429), hoặc không xác định được mã shop. Mỗi lần xuất học
lại từ đầu. Mã shop lấy từ các yêu cầu `/api/v3/ajax/shop/<id>/` mà trang đã gọi (hoặc từ đường dẫn ảnh sản phẩm).
Thanh thông báo hiện dấu ⚡ khi đang đi bằng API.

**v3.20 — bỏ bước mở đơn đầu để "học"**: đã biết chắc số "You earned" nằm ở `total` ngoài cùng nên cả lượt quét đi bằng API
**từ đơn đầu tiên** (không còn mở bảng đơn nào). Thay vào đó mỗi phản hồi được **kiểm tra trước khi tin**: `type` phải là
`Etsy_Order_Fulfillment_EarningsDetails`, `total` phải là số hợp lệ, và với đơn "đơn giản" (không hoàn tiền, không chi phí quảng
cáo, không phí vận chuyển riêng) phải đúng `total = buyer_paid_details.total_paid + fees_and_credits_details.total` (vd
34,46 − 5,71 = 28,75). Đơn phức tạp thì nhận `total` của Etsy. Phản hồi không qua kiểm tra → đơn đó bấm giao diện; API lỗi ≥ 3 lần,
bị 429 hoặc không xác định được mã shop → cả lượt quay lại cách bấm giao diện.

**v3.19 — đã xem JSON thật**: số "You earned" nằm ở khoá **`total` ngoài cùng** (`total.amount = 2875`, `divisor = 100`). Các khoá
`total` lồng bên trong (`fees_and_credits_details.total` = tổng phí, `refunds_details.total` = hoàn tiền, …) là số khác — script ưu
tiên đường dẫn `total` ngoài cùng nếu nó khớp số trên giao diện ở đơn đầu (tránh nhầm với 1 khoá `total` lồng cùng ra `0.00`),
không khớp thì mới đi tìm. Số này đã gồm hoàn tiền/phí/thuế đúng như tab Earnings (vd đơn 4257504007: 34,46 − 5,71 = 28,75).

## Ghi chú của đơn (Buyer note / Private note) xuất vào cột Personalization (v3.21)

Khi quét ("Quét đơn" / "Quét đơn + Earnings"), ghi chú của đơn được thêm vào ô **Personalization**, **mỗi ghi chú 1 dòng riêng** (xuống dòng
thật trong ô) và **có nhãn** để không lẫn với Personalization thật:

```
charmander                                  ← Personalization thật (nếu có)
Buyer note: Please use DTF (Direct-to-Film) printing. Thanks!
Private note: Chill Ash Saltwater
```

- **Nhận diện**: khối có `data-tooltip="Buyer note"` (ghi chú của khách) và `data-tooltip="Private note"` (ghi chú riêng của bạn), nội dung ở
  `.flag-body` bên cạnh. Ghi chú nhiều dòng (vd `Chill⏎Ash⏎Saltwater`) được gộp thành 1 dòng, cách nhau 1 dấu cách.
- **Đơn nhiều sản phẩm**: ghi chú thuộc cả đơn nên được thêm vào Personalization của **tất cả các dòng** của đơn đó.
- **File Excel** giữ xuống dòng trong ô (muốn thấy rõ thì bật *Wrap text* cho cột). **Clipboard**: ô Personalization có xuống dòng được bọc
  trong ngoặc kép nên khi dán (Ctrl+V) vào Google Sheets vẫn là **1 ô nhiều dòng**, không tách thành nhiều hàng.
- **Thông báo**: sau khi xuất hiện bảng `N đơn có ghi chú` với từng dòng dạng `Mã đơn - Private note, Buyer note` (có nút 📋 Copy danh
  sách / Đóng). Nếu có cả đơn Payment Processing thì bảng Payment Processing hiện trước, đóng xong mới hiện bảng ghi chú.
- Lưu ý: vì ghi chú nằm chung trong cột Personalization nên các script/quy trình đọc cột này (vd gửi đơn lên Merchize/ZooTop) cũng sẽ thấy ghi chú.

## Auto Tracking chế độ HÀNG LOẠT: tích chọn nhiều đơn → Complete order → điền chung (v3.22)

Thay vì mở modal "Complete order" cho từng đơn, nút **Bắt đầu** giờ làm theo luồng của bạn khi trang có ô tích chọn đơn:
1. Quét hết đơn trên trang, tra tracking + hãng từ Sheet (như cũ). Chỉ giữ đơn **đã có tracking và hãng**; bỏ qua đơn không có
   trên Sheet, chưa có tracking, Payment Processing, hoặc nút Complete order bị khoá.
2. Chia **lô, mỗi lô tối đa 10 đơn** (hằng số `SO_DON_MOI_LO`; chưa rõ Etsy có giới hạn số đơn mỗi lần không nên chia nhỏ cho an toàn).
3. Mỗi lô: bỏ tích mọi đơn đang chọn → **tích** các đơn của lô (`clg-checkbox name=<mãĐơn>`) → bấm **Update progress** trên thanh công cụ
   → **Complete order** → hộp thoại **"Complete N orders"**.
4. Ghép từng dòng của hộp thoại theo **mã đơn** (nằm trong `name="carrierNameSelect-<mãĐơn>"` / `trackingCode-<mãĐơn>`), **đối chiếu thêm tên người mua,
   thành phố/bang, số tiền** với dòng trên danh sách. Điền hãng (so khớp theo **tên hãng trong danh sách của từng tài khoản** — danh sách này khác nhau
   giữa các shop; không có thì chọn `Other` và nhập tên hãng vào ô riêng) rồi tracking. Giữ nguyên Ship date / Note to buyer.
5. Đọc lại từng ô, chỉ khi **mọi dòng khớp và nút `Complete orders` đã mở khoá** mới tự bấm. **Chỉ cần 1 dòng lệch** (đơn khác lô, sai tên/thành phố/số tiền,
   điền chưa đúng, nút vẫn khoá): **không bấm**, để nguyên hộp thoại và báo đỏ để bạn tự xem. (Etsy gửi email báo giao hàng cho khách khi bấm nên rất khó thu hồi.)
6. Bấm xong mà hộp thoại không đóng (nút quay mãi) → dừng cả lượt như cũ, bấm F5 rồi Bắt đầu lại.

**v3.23 sửa lỗi**: chạy thật báo hàng loạt `Đơn không có nút Complete order → bỏ qua` cho mọi đơn dù có tracking. Nguyên nhân: mỗi dòng đơn có
NHIỀU menu thả xuống, menu tên người mua ("View user profile…") nằm TRƯỚC menu Update progress, mà code chỉ xét menu đầu tiên nên không thấy nút
`Complete order`. Nay tìm nút này trong tất cả menu của dòng.

**v3.24 sửa lỗi**: đơn **nước ngoài** bị coi là lệch (vd hộp thoại ghi `Guelph, Canada` còn danh sách có bang `ON`) nên script dừng cả lô. Hộp thoại hiện
`Thành phố, Bang` với đơn Mỹ nhưng `Thành phố, Nước` với đơn nước ngoài. Nay đối chiếu địa chỉ bằng **dòng tóm tắt dưới tên người nhận** (đúng chữ hộp thoại hiện),
hoặc ít nhất khớp tên thành phố, không còn bắt buộc khớp bang. Vẫn đối chiếu mã đơn, tên người mua và số tiền.

**v3.27 — lô 50 đơn**: `SO_DON_MOI_LO = 50` (lô 5 đơn đã chạy mượt). Hộp thoại càng nhiều đơn thì mỗi lần đổi 1 ô Etsy vẽ lại càng lâu, nên sau mỗi lần nhập ô script nghỉ tối thiểu 0,4 giây
**rồi đợi trang "yên"** (khung hình đến nhanh < 50ms, 2 lần liên tiếp; tối đa 4 giây) — tự giảm tốc khi trang nặng thay vì dồn lệnh gây treo tab. Lô 50 đơn mất khoảng 1–2 phút ở bước điền.
Nếu vẫn treo thì giảm `SO_DON_MOI_LO` (vd 20).

**v3.26 — hoàn tác v3.25**: bỏ độ trễ khi nhập ô làm **treo tab** ("Page Unresponsive") ở bước chọn hãng/nhập tracking, vì mỗi lần đổi 1 ô Etsy vẽ lại cả hộp
thoại (nhiều đơn) nên nhập liên tiếp không nghỉ là quá tải. Nay nghỉ **0,4 giây** (`DO_TRE_NHAP_O_MS`) sau mỗi lần chọn hãng / nhập tên hãng / nhập tracking, và **mỗi lô còn tối đa 5 đơn**
(`SO_DON_MOI_LO`, trước là 10) để mỗi lần vẽ lại nhẹ hơn. Muốn nhanh hơn thì tăng dần `SO_DON_MOI_LO` hoặc giảm `DO_TRE_NHAP_O_MS`, thử từng bước.

**v3.25**: bỏ độ trễ giữa các thao tác **nhập ô** (chọn hãng, nhập tên hãng, nhập tracking) trong hộp thoại hàng loạt — điền liền tay. Vẫn còn nghỉ ngắn khi tích chọn đơn, mở menu, và trước lúc đọc lại/bấm Complete orders.

**v3.31 — bỏ ô chọn "Sự kiện nhập ô"**: đã chốt dùng *Chỉ input* (chạy được trên Etsy thật), nên **bỏ hẳn ô chọn** và chế độ thử trên panel cho gọn. Hộp thoại hàng loạt luôn chỉ bắn
sự kiện `input` khi nhập tracking/tên hãng (hằng số `SU_KIEN_NHAP_O_HANG_LOAT`). Log vẫn ghi `Điền N đơn mất X giây.` Cách cũ từng đơn một vẫn bắn cả `input` và `change`.

**v3.30 — mặc định "Chỉ input"**: đã chạy thử trên Etsy thật, chế độ *Chỉ input* điền và hoàn tất đơn bình thường (log `Điền 2 đơn mất 2 giây (sự kiện nhập ô: input)`), nên đặt làm
mặc định (shop nào chưa tự chọn sẽ dùng *Chỉ input*). Ô chọn vẫn còn để đổi sang *Cả hai* hoặc *Chỉ change* nếu cần.

**v3.29 — thử giảm số lần Etsy phải vẽ lại**: mỗi lần nhập tracking/tên hãng script bắn 2 sự kiện (`input` rồi `change`), mỗi sự kiện có thể làm Etsy vẽ lại cả hộp thoại.
Trong khối Auto Tracking có ô chọn **"Sự kiện nhập ô"**: *Cả hai* (mặc định, như cũ) / *Chỉ input* / *Chỉ change*. Chọn thử chế độ 1 sự kiện trên **lô nhỏ**: nếu nút `Complete orders`
vẫn mở khoá sau khi điền thì Etsy chỉ cần sự kiện đó và số lần vẽ lại giảm một nửa. Nếu nút không mở khoá, script **dừng an toàn, không bấm gì** và gợi ý đổi lại "Cả hai".
Sau mỗi lô log ghi `Điền N đơn mất X giây (sự kiện nhập ô: …)` để so sánh các chế độ. Cách cũ từng đơn một luôn dùng cả hai sự kiện.

**v3.32 — lỗi "quá thời gian chờ (nút Update progress (thanh chọn hàng loạt))"** (tích 27 đơn xong nhưng script không tìm được/không bấm được nút `Update progress` trên thanh công cụ): chưa xác định
chắc nguyên nhân (thanh này đổi giao diện theo độ rộng cửa sổ / số đơn chọn), nên làm 3 việc: (1) tìm nút **rộng hơn** (`clg-chip-button`, `clg-button`, `button`, `role=button` nằm ngoài các dòng đơn, chữ bắt đầu bằng "Update progress");
(2) chờ **tối đa 15 giây** (trước là 8) để Etsy cập nhật thanh chọn sau khi tích nhiều đơn; (3) nếu vẫn lỗi thì ghi **log chẩn đoán**
`(Chẩn đoán: thấy N nút "Update progress", M nút bị khoá; đang tích K đơn.)` và **tự bỏ tích hết** các đơn (không để lại 27 đơn đang tích). Nếu còn lỗi, gửi HTML của thanh công cụ lúc đó + dòng chẩn đoán.
Cũng tìm menu qua `aria-controls` nếu nút không nằm trong `clg-menu`.

**v3.35 sửa lỗi lệch nhầm do ký tự đặc biệt trong tên**: hộp thoại hàng loạt của Etsy hiện tên bị mã hoá 2 lần (vd `O'Brien` thành chữ `O&#39;Brien`) nên so với danh sách (`O'Brien`) báo lệch
và dừng cả lô (`hannah o&#39;brien` ≠ `hannah o'brien`). Nay khi so sánh tên/địa chỉ script giải mã thực thể HTML (`&#39;`, `&amp;`…) và gộp các dấu nháy cong (`’` `‘`) thành `'` ở cả 2 phía.

Trang không có ô tích chọn (hoặc đặt `HANG_LOAT = false`) thì chạy **cách cũ từng đơn một**. Có độ trễ ngẫu nhiên giữa các thao tác; bấm Dừng/Tạm dừng vẫn hoạt động.

## Nút Copy mã đơn ở trang danh sách đơn và trang tin nhắn (v3.28)

- **Trang đơn hàng** (`/your/orders…`): mỗi đơn có nút nhỏ **Copy** ngay sau giá tiền (`#4270944623 $40.98 [Copy]`, đúng chỗ khoanh đỏ).
- **Trang tin nhắn** (`/messages/…`, script thêm `@match https://www.etsy.com/messages*`): nút **Copy** nằm ngay trước mã đơn ở cột thông tin đơn bên phải
  (`[Copy] #4271044190 ↗`). Chỉ gắn vào khung thông tin đơn (cùng hàng với tiêu đề "Ordered <ngày>"), không gắn vào link mã đơn nằm trong nội dung tin nhắn.
  Trang tin nhắn chỉ có nút Copy, **không hiện panel Order Scraper**.
- Bấm = copy **chỉ phần số** của mã đơn (không có dấu `#`), nút đổi thành **✓ Copied** 2 giây rồi trở lại "Copy" (giống nút copy tiêu đề). Tự thêm cho đơn/cuộc trò chuyện mới khi trang đổi.

## Sheet gộp nhiều đơn của cùng khách + báo trùng địa chỉ khi xuất đơn (v3.33)

**Auto Tracking — ô ORDER CODE gộp nhiều mã đơn**: khách đặt tách đơn cùng địa chỉ, trên Sheet gộp thành 1 dòng, ví dụ `4273360170, 4268523697` (thứ tự bất kỳ,
ngăn cách dấu phẩy/xuống dòng/khoảng trắng). Script tách thành từng mã (mỗi mã ≥ 8 chữ số, có thể kèm 1 chữ cái hậu tố như `12345678901a`) và **mỗi đơn đều
dùng chung tracking + hãng của dòng đó**. Dòng chỉ có 1 mã vẫn xử lý như cũ. Chế độ hàng loạt: cả 2 đơn nằm trong cùng lô và cùng điền 1 tracking.

**Xuất đơn — cảnh báo trùng địa chỉ**: nếu trong **cùng 1 lần xuất** có từ 2 đơn **khác mã** mà địa chỉ giao giống hệt nhau (địa chỉ 1, 2, thành phố, bang, mã bưu điện, quốc gia;
không phân biệt hoa/thường và khoảng trắng thừa; **không tính tên**) thì sau khi xuất hiện bảng `N địa chỉ trùng giữa các đơn khác mã`, mỗi dòng dạng
`mã1 + mã2 — Tên — địa chỉ` (có nút Copy / Đóng). Thứ tự các bảng sau khi xuất: Payment Processing → Ghi chú → Trùng địa chỉ. Một đơn nhiều sản phẩm không bị tính là trùng với chính nó.

## Earnings theo mã đơn: bỏ qua mã sai định dạng + cảnh báo Earnings bất thường (v3.34)

- **Mã sai định dạng**: mã đơn Etsy chỉ gồm chữ số (vd `4273360170`). Mã có **hậu tố chữ cái** (`12345678901a`) hoặc ký tự lạ thì chắc chắn không quét được → **không quét**, điền **Earnings = 0**,
  rồi hiện bảng `N mã đơn không đúng định dạng` liệt kê các mã đó.
- **Earnings bất thường**: đơn Etsy thường chỉ có giá trị 0–1000$, nhưng khi có **hoàn tiền (refund)** Etsy có thể trả số **âm** hoặc **rất lớn** (hàng triệu $). Script **vẫn điền** số đó vào file,
  nhưng nếu Earnings **< 0 hoặc > $1000** (`EARNINGS_TOI_DA`) thì gom lại và hiện bảng `N đơn có Earnings bất thường` (mã đơn — số tiền, có nút Copy) để bạn kiểm tra.
  Áp dụng cho cả "Earnings theo mã đơn" lẫn "Quét đơn + Earnings". Đúng $1000.00 và 0 không bị coi là bất thường.
- Thứ tự bảng khi quét đơn: Payment Processing → Ghi chú → Trùng địa chỉ → Earnings bất thường.

## Tải Sheet bị "timeout": thử lại 3 lần, chờ lâu hơn (v3.37)

Lỗi `✗ Tải lỗi: không tải được (timeout)` / `Không tải được Sheet nào` khi bấm Bắt đầu: Google trả file CSV của Sheet quá chậm (Sheet lớn, mạng/proxy chậm), trước đây chỉ chờ 15 giây và thử lại đúng 1 lần.
Nay thử **tối đa 3 lần**, thời gian chờ tăng dần **30 → 45 → 60 giây**, xen kẽ **có / không gửi cookie Google** (cookie có thể làm Google chuyển hướng chậm khi trình duyệt đăng nhập nhiều tài khoản), giữa các lần log ghi
`Tải chậm/lỗi (hết thời gian tải), thử lại lần 2/3...`. Vẫn lỗi cả 3 lần thì báo rõ "hết thời gian chờ Google sau 3 lần thử" kèm gợi ý. Lỗi 401/403 vẫn thử không cookie 1 lần; các lỗi 4xx khác (vd 404) không thử lại.
Nếu vẫn thất bại: mở link xuất CSV của Sheet (`…/spreadsheets/d/<ID>/export?format=csv&gid=<gid>`) trong 1 tab trình duyệt xem mất bao lâu / có bị chặn (proxy, VPN, tường lửa) không.

## Đóng bảng "Order details" sau mỗi đơn

Bảng "Order details" mà Etsy hiện ra khi bấm vào mã đơn là một **overlay nổi đè lên danh
sách**, không phải điều hướng sang trang khác. Nếu không đóng lại, overlay sẽ giữ nguyên đơn
đầu tiên và mọi lần đọc Earnings sau đó đều ra cùng 1 số tiền (bị điền nhầm cho tất cả các đơn).
Script tự động bấm nút đóng (✕, nút có `<span class="screen-reader-only">Close</span>`) sau khi
đọc xong Earnings của mỗi đơn; nếu không tìm thấy nút thì gửi phím `ESC` để đóng.

## Lỗi "XLSX is not defined"

Script nạp thư viện đọc/ghi Excel (SheetJS) qua `@require` từ CDN. Nếu thấy thông báo đỏ
"Chưa tải được thư viện Excel (XLSX)" (hoặc lỗi Console `XLSX is not defined`), nghĩa là
Violentmonkey chưa tải được file đó — thường do mạng chặn CDN hoặc AdBlock. Cách khắc phục:

1. Tải lại trang (F5) rồi thử lại — nhiều khi chỉ là lỗi mạng tạm thời.
2. Kiểm tra AdBlock/uBlock Origin/tường lửa có đang chặn `cdn.jsdelivr.net` không, cho qua nếu có.
3. Vào Violentmonkey → mở script này → **Save** lại 1 lần để buộc tải lại các tài nguyên `@require`.

Script đã có kiểm tra trước khi chạy: nếu XLSX chưa sẵn sàng sẽ báo lỗi ngay, không để bạn
đợi hết cả quá trình quét/lấy Earnings rồi mới báo lỗi lúc xuất file.

## Sửa lỗi Earnings bị dính nhầm giữa các đơn

Trước đây, một số đơn xuất ra Earnings **giống hệt số tiền của đơn ngay trước đó** (đặc biệt
dễ thấy khi 2 đơn liên tiếp có tổng tiền chênh lệch lớn nhưng Earnings lại bằng nhau). Nguyên
nhân: khi đóng overlay "Order details", Etsy chỉ **ẩn đi bằng CSS** chứ không xoá khỏi DOM, nên
dòng "You earned $x.xx" của đơn cũ vẫn còn nằm trong trang. Nếu script đọc Earnings ngay khi vừa
mở đơn mới mà nội dung mới chưa kịp render, `querySelectorAll` có thể vô tình khớp trúng dòng
tiền **ẩn** còn sót lại của đơn trước, dẫn tới Earnings bị "dính" sai đơn.

Đã sửa bằng 2 lớp kiểm tra khi đọc Earnings:

1. Chỉ chấp nhận span **đang thực sự hiển thị** trên màn hình (bỏ qua span bị ẩn bởi CSS).
2. So sánh với số tiền đã đọc được ở đơn ngay trước đó — nếu trong ~2 giây đầu span vẫn đang
   hiện đúng số tiền cũ, script sẽ đợi thêm cho tới khi nội dung thực sự cập nhật rồi mới đọc,
   thay vì chấp nhận ngay giá trị có thể vẫn là của đơn trước.

## Sửa lỗi Earnings bị lấy thấp hơn số thật (hiệu ứng đếm chạy)

Etsy hiển thị số tiền "You earned $x.xx" bằng hiệu ứng **đếm chạy tăng dần** (count-up), không
hiện ngay số cuối cùng. Nếu script đọc đúng lúc số đang chạy, nó sẽ bắt trúng một bước trung
gian — luôn **NHỎ HƠN** số tiền thật (vì đếm từ 0 tăng dần lên). Script đã có cơ chế đợi giá trị
**giữ nguyên ổn định một khoảng thời gian liên tục** rồi mới chấp nhận, nhưng thời gian chờ ban
đầu (300ms) vẫn chưa đủ: hiệu ứng đếm có kiểu **ease-out** (chạy chậm dần về cuối), nên có những
bước GẦN cuối (chưa phải số cuối cùng) vẫn có thể đứng yên đủ 300ms trước khi nhảy tiếp, khiến
script chấp nhận nhầm. Đã tăng thời gian chờ ổn định lên **1 giây (1000ms)** để chắc chắn hiệu
ứng đã chạy xong hẳn — chậm hơn một chút nhưng đáng tin cậy hơn nhiều cho dữ liệu tiền bạc.

## Sửa lỗi bấm nhầm sang đơn khác khi lấy Earnings

Khi tìm link để bấm vào 1 mã đơn cụ thể, script trước đây lọc theo kiểu "href có CHỨA chuỗi
`order_id=<mã đơn>`" — cách này có thể **bấm nhầm sang đơn khác** nếu mã đơn cần tìm trùng với
**tiền tố** của 1 mã đơn khác dài hơn (vd tìm mã đơn `414220878` vẫn khớp nhầm với href chứa
`order_id=4142208787`, vì `414220878` đúng là 9 ký tự đầu của `4142208787`). Bấm nhầm đơn như
vậy sẽ khiến Earnings bị gán cho SAI đơn — cùng dạng lỗi đã từng gặp trước đây.

Đã sửa: giờ script phân tích đúng tham số `order_id` trong URL (qua `URLSearchParams`) và so
khớp **chính xác tuyệt đối**, không còn dựa vào kiểu so khớp "chứa chuỗi con" nữa.

## Lấy Earnings theo mã đơn: bớt Timeout, chịu được chuyển tab, nhanh hơn

**Hay bị Timeout "không mở được đơn"** (`Timeout cho phan tu: link don #... trong ket qua tim kiem`):

- Nút gửi tìm kiếm trước đây lấy bằng `document.querySelector('button[type="submit"]')` trên
  **cả trang** → dễ bấm nhầm sang 1 nút submit khác (menu, bộ lọc...) đứng trước ô tìm kiếm,
  tìm kiếm không chạy, không có đơn nào hiện ra. Giờ chỉ bấm nút **thuộc cùng form/khối** với ô
  "Search your orders" (hoặc `form.requestSubmit()` / Enter nếu không có nút).
- Mỗi lần bấm vào mã đơn, script chờ tối đa 4 giây cho bảng chi tiết **thật sự mở ra** (có nút
  Close + tab Earnings); không mở thì tìm lại link và bấm lại (tối đa 3 lần) — 1 cú bấm có thể bị
  "nuốt" khi Etsy vẽ lại danh sách đúng lúc đó.
- Mỗi mã đơn được thử tối đa 2 lần (tìm kiếm lại từ đầu ở lần 2) trước khi ghi `LỖI: ...`.
  Lỗi vẫn nêu rõ **bước nào** bị timeout để dễ chẩn đoán.

**Bị dừng khi chuyển sang tab khác**: trình duyệt làm chậm hẳn timer và ngưng vẽ/animation của
tab bị ẩn nên trước đây script báo Timeout oan hoặc đọc nhầm số đang dừng hình. Giờ khi tab bị ẩn
script **tạm dừng và không tính vào thời gian chờ**, hiện thông báo "⏸ Tab Etsy đang bị ẩn", và tự
chạy tiếp (đếm lại "số ổn định" từ đầu) ngay khi bạn quay lại tab. Lưu ý đây là giới hạn của
trình duyệt: để **chạy liên tục không phải chờ**, hãy kéo tab Etsy ra thành **cửa sổ riêng** đặt
cạnh cửa sổ đang làm việc (không bị che hoàn toàn/thu nhỏ) thay vì để chung 1 cửa sổ rồi đổi tab.

**Nhanh hơn**: bỏ khoảng nghỉ 300ms trước khi gửi tìm kiếm, giảm nghỉ giữa các đơn 200ms → 100ms,
và **bỏ qua bước tìm kiếm** nếu mã đơn đã có sẵn trên trang.

## Nút Dừng

Khi đang chạy bất kỳ chức năng nào (quét + Earnings, hoặc lấy Earnings theo danh sách mã đơn),
panel sẽ hiện thêm nút **"⏹ Dừng"**. Bấm nút này để dừng giữa chừng — script sẽ dừng sau khi xử
lý xong đơn hiện tại, rồi vẫn xuất file Excel với dữ liệu đã lấy được đến thời điểm đó.

# Google Sheets - Gửi đơn lên Merchize

Userscript chạy trên Google Sheets (cùng kiểu với script "Import Cost/Earnings"): đọc đơn trên
trang tính đang mở, tự tra Merchize SKU, gộp các dòng cùng orderNumber thành 1 đơn rồi gửi lên
Merchize qua API `POST /order/external/orders`. Thay cho bước import file trên Merchize.

- File script: [`merchize-order-sender.user.js`](merchize-order-sender.user.js)
- Cài đặt: Violentmonkey → **Create a new script** → dán toàn bộ nội dung file → **Save**.
- Mỗi tab account là 1 store Merchize riêng, có **Base URL** và **Access Token** riêng, lưu theo
  **tên tab** (đổi tên tab thì phải cài lại).

## Cài đặt lần đầu

1. Mở Google Sheet, **mở tab account cần cài**, bấm nút cam **Merchize** (kéo thả được).
2. Điền **Base URL** của store đó và dán **Access Token** (trang API documents của store, tab
   ACCESS TOKEN) → **Lưu store Merchize cho tab này**. Làm lại cho từng tab account.
   - Tìm Base URL: đăng nhập đúng store trên seller.merchize.com → F12 → Network → Fetch/XHR →
     F5 → bấm 1 dòng bất kỳ → copy **Request URL** dán vào ô Base URL, script tự cắt tới
     `/bo-api` (vd `https://bo-group-1-2.merchize.com/zoi24ff/bo-api`).
   - Token chỉ lưu trong Violentmonkey trên máy này, không nằm trong Sheet hay GitHub.
   - Khi panel đang mở, dòng trạng thái tự đổi theo tab đang chọn: **✅ store Merchize <mã store>**
     hoặc **❌ chưa có store Merchize**; tab dùng ZooTop hiện thêm **✅ ZooTop: <tên file>**. Nút
     store hiện luôn mã store (vd `Store Merchize: e36qbb2`), bấm để làm mới khi dòng trạng thái
     chưa hiện.
3. Bấm **1. Cập nhật catalog** (catalog dùng chung cho mọi store, chỉ cần làm 1 lần).
   Bấm lại khi Merchize thêm màu mới.
4. Ở **mỗi tab account**, điền `Cũ` vào cột AC của các đơn cũ để không bị gửi lên Merchize lần nữa.

## Dùng hàng ngày

1. Copy đơn từ file Excel dán vào tab account như bình thường, dán link design vào cột F/G.
2. Bấm **2. Kiểm tra**: điền SKU vào cột AB và liệt kê đơn lỗi, chưa gửi gì lên Merchize.
3. Sửa lỗi nếu có, bấm **3. Gửi đơn (ZooTop / Merchize)**: đơn đủ SKU ZooTop thì ghi vào sheet fulfill
   ZooTop (tab đã gắn sheet), còn lại gửi lên Merchize. Cost thật do Worker tự điền vào Y.

Đơn chờ gửi = dòng có orderNumber (cột C) và cột AC còn trống. Dòng tổng màu xanh (không có
orderNumber) bị bỏ qua.

Từ v1.28, Kiểm tra / Gửi đơn chỉ đọc **200 dòng cuối** của tab (tính theo
cột C, không cắt ngang đơn nhiều dòng). Đơn chờ gửi nằm cao hơn thì không được gửi; muốn đổi số
dòng thì sửa `SO_DONG_CUOI` đầu script.

| Cột | Nội dung |
|---|---|
| AB | Merchize SKU tự tra |
| AC | Tên nhà cung cấp khi gửi thành công (`Merchize` / `ZooTop`) / `Cũ` / `Lỗi: ...` |
| AD | Mã đơn Merchize (ID nội bộ, dùng khi hỏi hỗ trợ). Mã đơn Etsy gửi lên thành External number |

Đơn bị lỗi: sửa dữ liệu rồi **xoá ô AC** của các dòng đơn đó để gửi lại. Gửi lại đơn đã bị
cancel: thêm hậu tố chữ vào orderNumber (vd `4181764944a`) vì Merchize không nhận trùng
External number. Mã trong Sheet phải giống hệt mã đã gửi lên Merchize (Worker khớp đúng mã,
không tự bỏ hậu tố), nên sửa luôn orderNumber trong Sheet thành `4181764944a`.

## Bảng điều khiển (v1.32)

- Tab đã cài đủ chỉ hiện 2 dòng: `✅ Tab "<tab>": <tên store> (đã có token)` và (nếu tab dùng ZooTop)
  `✅ ZooTop: <tên file>`. Bấm vào dòng để hiện ô sửa. Tab chưa cài thì hiện sẵn các ô nhập.
- Tên store: script tự hỏi API Merchize `bo-master-1-eks.merchize.store/api/seller/stores/by-slug/<mã>/authorize`
  (lấy `name`) bằng Access Token của store. Chưa lấy được tên thì hiện mã store.
- Bỏ store của 1 tab: bấm dòng ✅ store > **Bỏ store của tab này**. Script xoá store + sheet ZooTop của tab trên máy và
  báo Worker (kể cả mục trong biến `STORES`), Worker thôi tra tracking, Request update cho tab đó.
- Nút 3 hiện hộp xác nhận: số đơn sẽ gửi Merchize / ZooTop, nhắc điền `Cũ` vào cột AC cho đơn cũ.
- **1. Catalog SKU** mở một mục gồm: **Xem catalog SKU các nhà cung cấp** (thứ tự gửi, link sheet SKU / sheet
  fulfill, quy chuẩn tra SKU của ZooTop và Merchize cho tab đang mở) và nút **Cập nhật catalog Merchize**. Gildan
  được cố định trong code (v1.56): title chứa `gildan` + `youth` → `500BUS`, `gildan` + `adult` → `5000US`
  (`MA_SAN_PHAM` / `xacDinhMaSanPham`); sau khi cập nhật script bấm **Cập nhật catalog Merchize** một lần.
- Đã bỏ nút Đánh dấu dòng cũ và Điền cost thật (Worker vẫn tự điền cost thật).

## Thêm account / file Sheet mới (không cần sửa Cloudflare)

Cài 1 lần trên mỗi máy: bấm **Cài Worker (link + key, 1 lần)** (hoặc menu Violentmonkey > Cài / đổi
Worker), nhập link Worker và 1 key trong `SECRET_KEYS`.

Mỗi tab account mới: dán Base URL, Access Token và **Secret key webhook** của store (Merchize >
Webhook), bấm **Lưu store Merchize cho tab này**; tab dùng ZooTop thì dán link sheet fulfill rồi bấm
**Lưu sheet ZooTop cho tab này**. Script tự gửi lên Worker (Worker nhận webhook bằng secret key riêng
của từng store, không cần thêm vào `SECRET_KEYS`). Tab đã cài từ trước được tự gửi lên Worker khi
mở tab. Nếu script báo `⚠️ Worker chưa vào được file`: share file cho email service account trong
thông báo (Sheet đơn: Editor, file ZooTop: quyền xem). Worker lưu trong KV `cfg` (`GET/POST /config`),
ghi đè lên mục cùng tên trong biến `STORES` / `ZOOTOP`.

## Đơn thiếu link design không còn bị "dính" Merchize (v1.58)

Trước đây đơn đủ SKU ZooTop nhưng thiếu link design bị báo lỗi, đồng thời nút **2. Kiểm tra** vẫn điền
SKU **Merchize** vào cột AB. Dán link design xong bấm gửi thì AB đã có SKU Merchize nên đơn bị ép sang
Merchize dù có SKU ZooTop. Từ v1.58, đơn thiếu link design **không bị điền SKU vào AB** (giữ nguyên ô AB),
nên sau khi dán link design script tra lại bình thường và đơn đi ZooTop. Đơn ĐÃ bị điền SKU Merchize từ
trước: xoá ô AB của các dòng đó rồi Kiểm tra / Gửi lại.

## Chỉ định bằng dấu # (v1.57)

Chỉ định nhà cung cấp ở cột AC giờ dùng `#ZooTop` / `#Merchize` (gõ `@` trong Google Sheets hay bật menu smart chip).
Dòng đã ghi `@...` từ trước vẫn được nhận. Lỗi "đơn này đã có dòng được gửi/đánh dấu trước đó" nghĩa là một dòng khác
cùng mã đơn đã có trạng thái ở AC (không phải `#...`): tìm mã đơn bằng Ctrl+F, xoá trạng thái đó hoặc gõ chỉ định cho
đủ mọi dòng.

## Gỡ Teb, cố định Gildan (v1.56)

- Gỡ toàn bộ Teb: nút / ô nhập sheet Teb, danh sách Ghép Teb, đọc SKU LIST, ghi sheet Teb, `@Teb`; Worker không còn đọc
  sheet Teb, không còn biến `TEB`, Telegram không còn dòng Teb. Biến `TEB` cũ trên Cloudflare có thể xoá.
- Danh sách **Loại áo thêm** bỏ khỏi giao diện, thay bằng mã cố định: Gildan youth → `500BUS`, Gildan adult → `5000US`.

## Cập nhật script và chặn đơn thiếu link design (v1.53)

- Nút **Cập nhật script (đang dùng vX)** (cũng có trong menu Violentmonkey): đọc bản mới nhất trên GitHub
  (`LINK_CAP_NHAT`, nhánh `main`); mới hơn thì mở tab cài đặt của Violentmonkey, bấm xác
  nhận rồi tải lại trang Sheet. Script cũng có `@updateURL` / `@downloadURL` nên Violentmonkey tự kiểm tra định kỳ.
  Worker không tự cập nhật: dán code mới vào Cloudflare rồi Deploy.
- Đơn nào cũng không được đẩy (ZooTop, Merchize) nếu có dòng thiếu cả design front lẫn design back: bị ghi
  `Lỗi: thiếu link design (dòng N)`. Trước đây đơn ZooTop không bị kiểm tra này.

## Chỉ định nhà cung cấp cho từng đơn (v1.47)

Gõ `#ZooTop` hoặc `#Merchize` (không phân biệt hoa thường) vào cột AC của đơn trước khi bấm Kiểm tra / Gửi
đơn. Đơn đó vẫn tính là chờ gửi và chỉ đi đúng nhà cung cấp đã chọn (bỏ qua thứ tự ưu tiên ZooTop > Merchize).
Không tìm được SKU của bên đó (hoặc tab chưa gắn sheet) thì đơn bị đánh dấu `Lỗi: chỉ định ...`, không tự chuyển bên.
Gửi xong AC ghi tên nhà cung cấp như bình thường. Đơn nhiều dòng chỉ cần ghi ở 1 dòng.

## Tự điền SKU trước (v1.50)

Điền SKU vào cột **AB** của dòng chờ gửi (AC trống hoặc `@...`) thì dòng đó gửi đúng SKU này, không tra bảng.
Nhà cung cấp theo SKU: có trong bảng SKU ZooTop → ZooTop, có trong catalog Merchize → Merchize. SKU không có ở đâu
thì ghi thêm `#ZooTop` / `#Merchize` ở AC để ép. Đơn nhiều dòng: dòng có SKU dùng SKU đó, dòng trống tự tra theo
nhà cung cấp của đơn. Lưu ý: nút Kiểm tra cũng điền SKU vào AB, nên nếu sau đó sửa màu / size thì xoá ô AB của
dòng đó để script tra lại.

## ZooTop ngoài US, đoán hãng vận chuyển (v1.49)

- Thứ tự: **ZooTop → Merchize** (Teb đã gỡ hoàn toàn từ v1.56).
- Đơn **ngoài US**: tra bảng SKU quốc tế (`ZOOTOP_QT`, file `1wsnF3NT...`, gid 0) trước: cột B `G5000-DTG` (mã loại áo
  - kiểu in; `G5000` = Gildan Adult, `C1717` = Comfort Adult, ở `ZOOTOP_QT_MA`), E Color, F Size, H SKU. Không có thì
  tra các bảng ZooTop khác. Đơn ngoài US chỉ nhận SKU bắt đầu bằng **G** hoặc **C** (mã `UT...` chỉ đi trong US); không
  có thì đơn đi Merchize.
- Worker: tracking không có tên hãng thì đoán theo đầu mã: `92...` / `94...` / `42...` = USPS, `20...` / `GM...` = DHL (cho mọi nguồn).
- Tracking từ sheet ZooTop chỉ lấy mã thật (8+ ký tự chữ/số, ít nhất 6 chữ số); chữ ghi chú như `NGOÀI US`, `Priority` bị bỏ qua.
- `GET /debug?key=<SECRET_KEY>&ma=<mã đơn Etsy>`: các trường tiền của đơn từ API tracking và search/v3 của Merchize, cost Worker
  đang tính, mẫu webhook fulfillment cost gần nhất (không kèm thông tin khách). Dùng khi cost lệch với Merchize.
- Webhook `Order payment fulfillment cost` và `... cost paid` đều ghi `price` vào Base Cost (Y).
- Telegram: gõ `/update` để cập nhật ngay (giống mở `/run?key=`), kết quả là tin tóm tắt như mỗi lần chạy; `/help` xem lệnh.

## ZooTop (v1.43)

- Gắn sheet fulfill: mở tab, bấm dòng **ZooTop** trên bảng, dán link sheet fulfill ZooTop (mở đúng tab, link có
  `#gid=`) rồi bấm **Lưu sheet ZooTop cho tab này** (tự gửi lên Worker). Để trống rồi bấm Lưu = bỏ dùng ZooTop.
- Chọn đơn: tab đã gắn sheet ZooTop, đơn mà **mọi dòng** đều tìm được SKU ZooTop thì đi ZooTop (ưu tiên hơn
  Merchize), mỗi sản phẩm 1 dòng. Tra SKU trong file SKU ZooTop (`ZOOTOP_FILE_SKU`, 3 tab theo gid):
  - gid 193554855: Product Name (I), Type (K, so với cột A PrintingMethod), Color (L), Size (M), SKU (N) cho
    Gildan Adult (Gildan Unisex T-Shirt 5000) và Comfort Adult (Comfort Colors Unisex T-Shirt 1717).
  - gid 1487135370 (DTF) và gid 2135860525 (DTG): Product Name (B), Color (E), Size (F), SKU (G) cho Adult Hoodie,
    Adult Sweatshirt, Bella Adult, Gildan Youth (tên sản phẩm ở `ZOOTOP_TEN`).
  - Màu so không phân biệt hoa thường; size chuẩn hoá (XXL = 2XL).
  - Title (cột H) khớp theo cụm tên loại áo, bỏ dấu và ký tự lạ (v1.55): `Comfort-Adult Tee`, `COMFORT ADULT T-Shirt` đều là `comfort adult`.
- Sheet fulfill (v1.45): A DATE, B trạng thái, C Tracking Number, D order_id ... AA note, AB tracking_number, AC
  tracking_carrier, AF Total Cost. Ghi nối tiếp (dòng trống kế tiếp theo cột D), chỉ cột D đến AA: order_id, store_code trống,
  shipping_type `SELLER` (đổi ở `ZOOTOP_SHIPPING_TYPE`), buyer_first_name = tên đầy đủ, phone, email, country,
  state, city, address 1/2, postcode, quantity, sku, design_front/back (F/G), mockup_front (D). Sheet đơn: AB = SKU
  ZooTop, AC = `ZooTop` cho mọi dòng của đơn.
- Worker: đọc sheet ZooTop của tab (share cho service account, quyền xem), với mọi đơn trong 10 ngày có mã trong sheet ZooTop (không xét cột AC):
  tracking (AB, trống thì C) + hãng (AC) vào AE/AF, Base Cost (Y) = tổng Total Cost (AF) các dòng của đơn. Telegram
  báo `Tracking ZooTop mới` / `Cost ZooTop`.

## Luật AU (v1.21)

- **SKU Merchize tra thẳng catalog.** Luật AU: Comfort Adult (1717US) gửi **Australia** dùng **1717AU**
  (Comfort Colors 1717 Made in AU) nếu có đúng màu + size, không có thì dùng 1717US. Bấm **1. Catalog SKU** >
  **Cập nhật catalog Merchize** một lần để tải thêm 1717AU.
- Teb Print đã được gỡ khỏi script và Worker ở v1.56 (không còn ghi sheet Teb, không còn biến `TEB`). Dòng cũ có AC =
  `Teb` vẫn được giữ nguyên và Worker bỏ qua chúng khi tra Merchize.

## /fullupdate, /update rút gọn và đơn bị huỷ ở nhà cung cấp

- **`/update` và lịch tự động** chỉ báo bản rút gọn: các shop quét được / lỗi, tracking mới, cost, đơn cần xử lý, "Đã tra N đơn, còn N đơn thiếu tracking" (sau lệnh `/update` có nhắc gõ `/fullupdate`).
- **`/fullupdate`** chạy giống `/update` nhưng báo đầy đủ: phân loại đơn theo Date Fulfill từng tab, thời gian từng bước, và một tin riêng liệt kê các đơn đang chờ tra tracking kèm trạng thái trên Merchize (`order_progress_status`, `tracking_status`; đơn tách thì liệt kê từng đơn mã + chữ cái; không thấy trong 100 đơn mới nhất thì ghi rõ). Link `/run?key=...&full=1` cũng cho bản đầy đủ.
- **Đơn bị huỷ ở nhà cung cấp này rồi fulfill ở nhà cung cấp kia** (đều có base cost nên bị ghi đè qua lại): nhà cung cấp hiện tại do cột AC quyết định. AC = `Merchize` thì Worker không lấy tracking/cost từ sheet ZooTop; AC = `ZooTop` thì Worker không lấy tracking/cost từ Merchize (cả lịch chạy lẫn webhook). Dòng ZooTop có cột B (trạng thái) chứa cancel/huỷ cũng bị bỏ qua. Khi đổi nhà cung cấp, nhớ đổi AC cho đúng.

## Xóa shop từ xa và đổi tên tab mà không mất cấu hình

- **`/xoashop <số hoặc tên>`** (số theo danh sách `/shops`, vd `/xoashop 2` hoặc `/xoashop Sheet6`): bot hỏi lại, gõ lại kèm `ok` ở cuối (vd `/xoashop Sheet6 ok`) mới xóa. Xóa khỏi Worker mục shop đó (kể cả mục khai báo trong biến `STORES` trên Cloudflare, vì KV ghi đè bằng giá trị rỗng), kèm token và webhook key của nó. Muốn dùng lại phải cài lại ở panel Merchize.
- **Đổi tên tab (userscript v1.81):** đổi tên tab trong Google Sheets như bình thường, rồi mở tab đó, panel Merchize hiện nút **"Tab vừa đổi tên? Chuyển cấu hình từ tên cũ"** (chỉ hiện khi tab chưa có store mà máy còn cấu hình của tab khác). Bấm nút, chọn tên cũ (script gợi ý các tab có cấu hình nhưng không còn trong file), xác nhận: script chuyển store, token, sheet ZooTop sang tên mới, đồng thời Worker đổi tên mục tương ứng và giữ nguyên token, webhook key, sheet ZooTop (Worker nhớ tên cũ để webhook vẫn khớp đơn). Không phải nhập lại Base URL, token hay key. Nếu bạn dùng nhiều máy, mỗi máy bấm nút này một lần ở tab đã đổi tên (hoặc lưu lại store cho tab đó).

## Lệnh /shops: xem các shop Worker đang theo dõi nằm ở file / tab nào

Nhắn `/shops` cho bot: liệt kê từng shop (tên trong tin cập nhật là tên tab ở Sheet) kèm tên file Sheet, tên tab thật và link mở thẳng tab đó (`...#gid=...`). Dòng nào ghi "không thấy tab này trong file" là tab đã bị xóa hoặc đổi tên; "service account chưa được chia sẻ file này" là Worker chưa có quyền đọc file đó. Muốn bỏ một shop: mở đúng tab đó (link trong tin), bấm "Bỏ store của tab này" trong panel Merchize. Cũng xem được bằng `GET /config?key=<key>` (trường `spreadsheetId` và `sheet` của từng shop).

## Lệnh /update trên Telegram

Bot trả lời ngay "Đang cập nhật, kết quả sẽ gửi khi xong..." rồi mới chạy. Lệnh chạy trong thời gian Cloudflare cho phép sau khi trả lời (khoảng 30 giây), nên Worker giới hạn 20 giây: quá hạn thì dừng tra thêm, ghi Sheet và gửi tin tóm tắt kèm dòng "Dừng sớm ...", nhắn /update lần nữa để chạy tiếp (các đơn chưa tra được xoay vòng tiếp nối). Lệnh `statistic-issues` của các store được gọi song song để chạy nhanh hơn. Lịch tự động (cron) và link /run không bị giới hạn này. Để nhanh hơn: các sheet ZooTop được đọc cùng lúc và chỉ đọc các cột cần dùng (C:D, AB:AC, AF), các thông báo chờ trong KV đọc song song. Tin /update còn có mục "Phân loại đơn theo Date Fulfill" cho từng tab: số đơn trong 10 ngày, đã có tracking, chờ tra, ZooTop, AC trống/chỉ định, lỗi, đánh dấu Cũ (AC = "Cũ", không có ngày), thiếu ngày (có trạng thái khác nhưng không đọc được Date Fulfill nên bị bỏ qua, kèm vài mã đơn mẫu), quá 10 ngày; dùng để biết vì sao đơn không được tra tracking. Tin /update có dòng "Thời gian (giây)" cho biết từng bước mất bao lâu (đọc Sheet, thông báo chờ, ZooTop, Request update, tra tracking Merchize, ghi Sheet).

## /debug chẩn đoán đơn không có tracking

`/debug?key=<key>&ma=<mã đơn Etsy>` (kể cả đơn chỉ có trên Merchize dưới dạng mã + chữ cái) in thêm: `top100` (số đơn trong danh sách 100 đơn mới nhất của store mà lịch chạy dùng, thời điểm đơn cũ nhất trong đó, và các đơn Merchize cùng mã), `dongTrenSheet` (AC, AD, AE, AF, ngày fulfill, base cost của các dòng đơn trên Sheet), `workerSeTraTracking` (đơn có đủ điều kiện để Worker tra tracking không) và `apiTrackingTheoAD` (kết quả API tracking theo các mã RX trong cột AD).

## Tự điền lại "Merchize" khi đã xử lý lỗi (Worker)

Đơn có AC dạng `Lỗi...` do Merchize báo (vd `Lỗi địa chỉ: ...`) nhưng đã nằm trên Merchize (AD có mã RX, Date Fulfill trong 10 ngày): khi đã có tracking ở AE, hoặc Merchize đã chuyển đơn sang sản xuất / giao hàng (`order_progress_status` chứa production, shipp, deliver hoặc complet), Worker tự điền lại `Merchize` cho các dòng AC đang là `Lỗi...` của đơn, rồi tra tracking bình thường ở các lần sau. Tin Telegram có mục "Tự điền lại "Merchize" (đã xử lý lỗi)". Lỗi do script báo trước khi gửi (chưa có mã RX, vd `Lỗi: thiếu tên người nhận`) không bị đụng tới. Từ ngày 28/11 cùng cơ chế áp dụng cho AC dạng `Cần xử lý: ...` (yêu cầu Request update, vd `out of stock`): có tracking ở AE, hoặc yêu cầu trên Merchize không còn mở (`order_request_attention_status` khác `open`), thì tự điền lại `Merchize`; yêu cầu còn mở thì giữ nguyên dù đơn đã sản xuất.

## Telegram: shop quét được / shop lỗi

Dưới dòng "Cập nhật tự động lúc ..." của tin tóm tắt có thêm 2 mục: "Quét được các shop" (liệt kê tab gọi API Merchize thành công, không có lỗi nào) và "Các shop lỗi" (kèm lỗi cụ thể, vd `Merchize 403: Something went wrong. Please sign in again.` là token hết hạn; hoặc `chưa có Base URL hoặc token`). Lỗi được giải thích bằng tiếng Việt kèm lỗi gốc trong ngoặc: 401/403 là token hết hạn hoặc không hợp lệ; 404 là sai Base URL; 400/422 là yêu cầu không hợp lệ; 429 là quá nhiều request; 5xx là lỗi máy chủ Merchize; lỗi mạng; vượt giới hạn request của Cloudflare. Shop lỗi token: cập nhật lại Access Token trong panel Merchize của tab đó. Kết quả `/run` cũng có trường `shop`.

## Khoá kiểu in bằng #DTF / #DTG ở cột A (v1.80)

Cột A (Printing method) ghi `#DTF` hoặc `#DTG` (không phân biệt hoa thường) thì kiểu in của cả đơn được cố định: đơn gửi đúng kiểu in đó (Merchize gửi `printing_method`, ZooTop tra SKU theo kiểu in đó), không xuất hiện trong hộp thoại gợi ý đổi kiểu in và không bị bộ nhớ kiểu in tự đổi. Ô cột A trên Sheet giữ nguyên `#DTF` / `#DTG`. Đơn nhiều dòng: chỉ cần 1 dòng có `#...` là cả đơn dùng kiểu in đó; nếu có cả `#DTG` và `#DTF` thì DTG thắng.

## Giao diện mới của hộp thoại gợi ý kiểu in (v1.78)

Hộp thoại "Gợi ý đổi kiểu in để tối ưu chi phí" được làm lại:
- **Chia nhóm theo mức tiết kiệm:** "Nên đổi" (từ 1$, mặc định đã tích), "Cân nhắc" (0.5$ đến dưới 1$) và "Ít đáng kể" (dưới 0.5$, thu gọn, bấm tiêu đề nhóm để mở). Mỗi nhóm có ô tích cả nhóm và tổng tiết kiệm của nhóm.
- **Giao diện bảng:** mỗi đơn 1 hàng gồm ảnh mockup, link design (F, G), mã đơn kèm nhãn ZooTop / Merchize, giá DTG và DTF trên từng nút, nút chọn `DTG | DTF` (kiểu đang chọn màu xanh), số tiền tiết kiệm (xám khi chưa đổi, xanh khi đổi) và nút Nhớ.
- **Nút chọn kiểu in `DTG | DTF`:** kiểu in hiện tại màu xám, bấm kiểu in đích (xanh) để đổi, bấm lại kiểu hiện tại để giữ nguyên.
- **Thanh công cụ:** lọc Tất cả / ZooTop / Merchize, "Chọn tất cả" / "Bỏ chọn tất cả", "Chọn đơn tiết kiệm từ X$ trở lên".
- **Thanh dưới cố định:** "Đã chọn k/N đơn, tiết kiệm X$", liên kết "Danh sách các mockup đã nhớ kiểu in", nút "Chốt và Gửi đơn". ✕ hoặc Esc để tắt bảng (không gửi đơn nào).
- **Nhớ kiểu in:** nút `Nhớ` trên từng đơn (tích thì lần sau đơn có mockup đó tự dùng kiểu in đã chọn), như v1.73.
- **v1.79:** hàng trong chế độ Bảng to hơn 1,5 lần (ảnh mockup 72px, chữ lớn hơn). Bấm vào ảnh mockup (ở Bảng và ở danh sách mockup đã nhớ) mở ảnh lớn: link ảnh Etsy `il_794xN` được đổi thành `il_fullxN`.

## Gợi ý kiểu in DTG / DTF cho đơn Merchize (v1.66)

Khi bấm "3. Gửi đơn" (hoặc Bước 2), các đơn gửi Merchize hợp lệ (cột A là DTG hoặc DTF) cũng được gợi ý kiểu in như đơn ZooTop, chung 1 hộp thoại "Gợi ý đổi kiểu in để tối ưu chi phí" (mỗi dòng ghi `[Merchize]` hoặc `[ZooTop]`, kèm ảnh mockup, mặc định không đổi). Từ v1.71 gợi ý cho mọi đơn có kiểu in còn lại rẻ hơn (không còn ngưỡng 0.5$, và theo cả 2 chiều DTG sang DTF hoặc DTF sang DTG); mỗi dòng ghi số tiền tiết kiệm, và thông báo sau khi gửi có tổng tiền tiết kiệm của các đơn đã đổi. Hai kiểu bằng giá thì không gợi ý. Đơn gửi Merchize có nước nhận ngoài US mặc định in DTG nên không được gợi ý đổi kiểu in (v1.72; đơn ZooTop vẫn gợi ý như cũ). Dưới ô tích luôn có chữ kiểu in: chưa tích thì hiện kiểu in hiện tại (màu xám), tích thì hiện kiểu in đích DTF hoặc DTG (màu xanh) (v1.75). **Nhớ kiểu in theo link mockup (v1.73):** mỗi đơn có ô "Nhớ kiểu in của mockup này". Tích ô này rồi bấm "Chốt và Gửi đơn": đơn được tích đổi thì nhớ kiểu in mới, đơn không tích đổi thì nhớ giữ kiểu hiện tại, gắn với link mockup (cột D). Lần sau đơn có đúng link mockup đó (đơn nhiều link thì tất cả link đều đã nhớ cùng một kiểu) sẽ tự dùng kiểu đã nhớ, không còn hiện trong hộp thoại, thông báo ghi "Tự áp dụng kiểu in đã nhớ" kèm mã đơn. **Đơn nhiều áo (v1.74):** cả đơn dùng chung 1 kiểu in, và DTG thắng: chỉ cần 1 áo bất kỳ có mockup đã nhớ là DTG, hoặc các dòng của đơn đang lẫn DTG và DTF ở cột A, thì cả đơn tự đổi sang DTG (không hỏi, thông báo ghi "Tự áp dụng kiểu in đã nhớ"). Cả đơn tự đổi sang DTF khi mọi link mockup của đơn đều đã nhớ là DTF. Các trường hợp khác vẫn gợi ý theo giá như bình thường. Kiểu đã nhớ chỉ áp dụng khi kiểu đó có giá (Merchize) hoặc có SKU (ZooTop). Dưới hộp thoại có liên kết "Danh sách các mockup đã nhớ kiểu in (N)" (v1.76) mở bảng gồm kiểu in (chọn lại DTG hoặc DTF), ảnh mockup, link, và nút Xóa từng mockup; thay đổi lưu ngay và áp dụng từ lần gửi sau; dữ liệu nhớ lưu trong Violentmonkey của từng máy (GM "mz_nho_kieu_in"). Giá lấy từ file `merchize-gia.json` trên GitHub (tạo từ 8 file "SKU information" của Merchize: Bella 3001, Youth 3001Y, Comfort 1717, Youth 9018, Gildan 18000, Gildan 18500, Toddler 3321, Gildan 5000 (thêm ngày 14/12/2026, trước đó đơn Gildan Adult đi Merchize không bao giờ được gợi ý đổi kiểu in); Tier 1, 0 đến 999 sản phẩm), script tự tải và nhớ 6 giờ.
- Hộp thoại (v1.67, rút gọn ở v1.71): ô "Chọn tất cả" nằm đầu cột tích, chỉ có 1 nút "Chốt và Gửi đơn" (đơn nào không tích thì giữ nguyên kiểu in). Đơn có nhiều link mockup khác nhau (cột D của các dòng) thì hiện ảnh của tất cả, bỏ link trùng, tối đa 8 ảnh (v1.69). Nút ✕ (hoặc phím Esc) ở góc trên để tắt bảng: tắt bảng nghĩa là không gửi đơn nào (v1.68).
- Chi phí 1 đơn = sản phẩm đầu: base + phí ship sản phẩm đầu; sản phẩm tiếp theo (và mỗi cái thêm khi số lượng lớn hơn 1): base + phí ship thêm. Vùng ship: US, EU (27 nước EU), còn lại là ROW. Phí ship giống nhau giữa DTG và DTF nên chênh lệch chính là chênh base cost.
- Chưa có giá cho Gildan 5000 (`5000US`, `500BUS`) và 1717 Made in AU (`1717AU`), nên các đơn này không được gợi ý. File chưa có phí mặt thứ 2 (design_back) nên chưa tính. Đơn có dòng cột A không phải DTG/DTF cũng bỏ qua.
- Đơn nào được tích sẽ đổi kiểu in, ghi lại vào cột A rồi gửi với `printing_method` mới. Khi Merchize đổi giá hoặc có thêm sản phẩm: gửi file "SKU information" mới để cập nhật `merchize-gia.json`.

## Đơn Etsy bị tách thành nhiều đơn Merchize (Worker)

Merchize có thể tách 1 đơn Etsy thành nhiều đơn với mã Etsy + 1 chữ cái (`4238855261a`, `4238855261b`...). Quy tắc khớp mã đơn trên Sheet với Merchize:
- **Khớp chính xác từng ký tự trước.** Có đơn Merchize trùng đúng mã (vd `4238855261`) thì chỉ dùng đơn đó, không xét các đơn có thêm chữ cái.
- **Đơn khớp chính xác mà đã bị huỷ** (Merchize hiện "Canceled fulfillment", đã được thay bằng đơn mã + chữ cái, vd `4240248424` huỷ và `4240248424a` thay thế) coi như không có: Worker bỏ qua đơn huỷ khi khớp mã, tracking và cost, rồi dùng các đơn mã + chữ cái đang hoạt động. AD đang giữ mã RX của đơn huỷ sẽ được đổi sang mã của đơn thay thế. Nhận biết đơn huỷ bằng trường trạng thái có chữ cancel trong dữ liệu Merchize; mở `/debug?key=<key>&ma=<mã đơn>` để xem `daHuy`, `trangThaiCuaDon` và `donMaCongChuCai`.
- **Chỉ khi không có đơn khớp chính xác** mới tìm các đơn Merchize có mã = mã Sheet + 1 chữ cái. Mã nào đã là một đơn riêng trên Sheet (vd Sheet có cả `4238855261` và `4238855261a`) thì không bị gộp vào đơn gốc.
- **Cột AD là gốc:** AD được điền/cập nhật theo logic khớp mã ở trên, rồi tracking được tra theo các mã RX trong AD.
- Với đơn tách: AD ghi các mã RX cách nhau `, `; AE ghi tracking của các đơn con (cách nhau `, `); AF ghi hãng vận chuyển; Y ghi tổng cost các đơn con. Đơn con nào có tracking sau thì lần chạy sau tự bổ sung (đơn tách được tra lại trong 10 ngày).
- Dữ liệu lấy từ 100 đơn mới nhất của store (đã dùng sẵn cho ma RX và cost), webhook vẫn chỉ khớp chính xác mã đơn.

## Đơn ngoài US chỉ đi Merchize (v1.77)

Từ v1.77 đơn có nước nhận ngoài US không còn đi ZooTop: bấm "3. Gửi đơn" (kể cả Bước 1 và Bước 2) các đơn này đều gửi thẳng lên Merchize, không tra bảng SKU quốc tế ZooTop. Đơn ngoài US mà AC ghi `#ZooTop`, hoặc cột AB điền SKU của ZooTop, sẽ báo lỗi `đơn ngoài US chỉ đi Merchize` (đổi sang `#Merchize` hoặc xóa chỉ định). Đơn US không đổi. Đơn ngoài US mặc định in DTG nên không có gợi ý đổi kiểu in. (Các mục về bảng SKU ngoài US của ZooTop ở phần dưới chỉ còn là lịch sử.)

## Bảng SKU ngoài US mới + gợi ý kiểu in (v1.63)

- **Đơn ZooTop ngoài US** chỉ tra [bảng SKU quốc tế](https://docs.google.com/spreadsheets/d/1mCPCCleDu4GuYZhmWr_-BAPdkUiuhvo2rqKYk9hELtI/edit?gid=1986553200) (tab gid 1986553200, Made In US), không dùng các tab SKU thường nữa. Mẫu có sẵn: Gildan 5000 (`G5000`), Comfort 1717 (`C1717`), sweatshirt Gildan 18000, hoodie Gildan 18500, size S đến 3XL. Cột B: `<mã>-DTG` là DTG, `<mã>-DTF` hoặc `<mã>` (không hậu tố) là DTF. Mẫu/size khác (Bella, Youth, XS, 4XL, 5XL...) báo lỗi.
- **Gợi ý kiểu in** khi bấm "3. Gửi đơn" / Bước 2, cho mọi đơn ZooTop tự tra SKU (đơn có SKU điền tay ở AB thì bỏ qua): so chi phí cả đơn theo [bảng giá](https://docs.google.com/spreadsheets/d/1rEn1FYVfS9RW8Of8mL-262vQj6GDehYPhfJD2wRSBD0/edit?gid=445207736) (ship by sellers): sản phẩm đầu dùng cột tổng, sản phẩm tiếp theo (và mỗi cái thêm khi số lượng > 1) dùng base + ship thêm, mỗi sản phẩm có design_back cộng phí mặt thứ 2. Gợi ý kiểu in rẻ hơn (từ v1.71 không còn ngưỡng 0.5$, cả 2 chiều). Dùng dòng Promotion cho Gildan 5000 và Comfort 1717. Chỉ gợi ý kiểu mà SKU và giá đều có.
- Hộp thoại liệt kê đơn gợi ý đổi (mặc định không đổi), mỗi đơn kèm ảnh mockup (cột D) thu nhỏ, bấm vào ảnh để xem lớn (v1.64). Thông báo sau khi gửi liệt kê mã các đơn gửi thành công (Merchize và ZooTop). Đơn nào được tích sẽ đổi kiểu in, ghi lại vào cột A của sheet rồi tra SKU theo kiểu mới. Không đọc được bảng giá thì giữ nguyên kiểu in.

## Mockup front và back cho đơn ZooTop (v1.70)

Đơn ZooTop: dòng có link design_front (cột F) thì điền mockup_front (cột W của sheet ZooTop); dòng có link design_back (cột G) thì điền mockup_back (cột X). Dòng có cả front và back thì điền cả W và X. Ảnh dùng là mockup ở cột D của sheet đơn (sheet đơn chỉ có 1 cột mockup nên W và X cùng ảnh). Dòng chỉ có design_back thì chỉ điền X.

## Đơn nhiều dòng đã có dòng được gửi (v1.65)

Đơn nào đã có ít nhất một dòng có trạng thái ở AC (đã gửi/đánh dấu) thì các dòng còn lại (AC trống) của đơn đó được bỏ qua, không còn ghi `Lỗi: đơn này đã có dòng được gửi/đánh dấu trước đó` và không bị đưa vào danh sách đơn lỗi của Bước 2. Thông báo chỉ ghi chú "Bỏ qua N đơn đã có dòng được gửi/đánh dấu trước đó (không báo lỗi): <mã đơn>".

## Gửi đơn 2 bước (v1.58)

- **3. Gửi đơn - Bước 1:** đơn chưa chỉ định gì được coi như `#ZooTop` (chỉ khi tab đã gắn sheet ZooTop; tab không có ZooTop thì chạy như cũ). Đơn có `#Merchize` hoặc SKU tự điền vẫn đi đúng nhà cung cấp đã chỉ định. Đơn lỗi (thiếu SKU ZooTop, thiếu link design, Merchize/ZooTop từ chối...) được ghi `Lỗi: ...` ở AC và lưu lại danh sách theo từng tab.
- Khi báo "không có đơn nào chờ gửi", script nhắc thêm rằng chỉ quét 200 dòng cuối có mã đơn và cho biết đang đọc từ dòng nào đến dòng nào (v1.60).
- **4. Bước 2: gửi lại đơn lỗi** (chỉ hiện sau khi Bước 1 lưu đơn lỗi, nằm cạnh nút 3; nút đang chạy có viền và vệt sáng chạy ngang như Auto Tracking)**:** sau khi sửa xong các đơn lỗi, bấm nút này. Chỉ các đơn đã lưu ở Bước 1 được xét lại, dòng đang ghi `Lỗi: ...` được coi như đã sửa, ưu tiên ZooTop rồi mới đến Merchize. Đơn nào vẫn lỗi thì bỏ qua, báo rõ lỗi gì và xóa danh sách chờ.

## Quy tắc tra SKU

| Title (viết kiểu nào cũng được) | Mã Merchize |
|---|---|
| Bella Adult | 3001US |
| Bella Youth | 301YUS |
| Comfort Adult | 1717US |
| Comfort Youth | 9018US |
| Toddler | 3321US |
| Sweatshirt Adult | 1800US |
| Hoodie Adult | 1850US |

SKU = mã sản phẩm + màu (cột I) + size (cột J) tra trong catalog. Màu ghép `A/B` (vd
`Pepper/Dark Heather`) sẽ thử từng mảnh, chỉ nhận khi đúng 1 mảnh khớp. `XXL` được hiểu là `2XL`.
Tên màu/size trên Sheet phải đúng tên trong catalog Merchize (quy đổi làm ở bước xuất đơn từ Etsy).
Mã màu/size của Merchize khác nhau theo từng sản phẩm nên không tự sinh SKU mà luôn tra catalog.

## Dữ liệu gửi lên

- `order_id` = orderNumber, `identifier` = cột Account (trống thì dùng tên tab).
- `shipping_info` từ cột N-V; country "United States" tự đổi thành `US`.
- Mỗi dòng là 1 item: `image` = mockUpFront (D), `design_front`/`design_back` = link ở F/G (chỉ
  nhận ô bắt đầu bằng `http`), `printing_method` = cột A (DTG/DTF), `quantity` = cột K.
- Không gửi nếu thiếu: tên/địa chỉ/city/postalCode, quốc gia không nhận ra, thiếu mockUp, thiếu
  cả 2 link design, hoặc không tra được SKU.

## Tracking + cost thật

Không có nút riêng trên Sheet: **Worker** tự tra tracking, mã RX và cost thật qua API 30 phút/lần
(và khi mở `/run`), xem phần Worker bên dưới. Cost từ API = tổng `fulfillment_cost` × số lượng −
giảm giá + `shipping_cost`, cộng 3.5$ thuế nhập khẩu nếu nước nhận thuộc danh sách châu Âu (đã đối
chiếu: đơn 4181224261 API 37.58 + 3.5 = 41.08 đúng cost thật), chỉ điền khi ô Y đang trống.

# Merchize Webhook - Cloudflare Worker (tự ghi vào Google Sheet)

Chạy 24/7, **không cần mở Sheet**:

- **Webhook (real time):** Merchize gửi thông báo → Worker gửi Telegram (lỗi địa chỉ, lỗi import,
  ticket) và **ghi ngay vào Google Sheet** trong vài giây.
- **Lịch 30 phút/lần:** chạy lại thông báo chưa ghi được (đơn chưa có trong Sheet, lỗi tạm thời), và
  tra API tracking cho đơn 10 ngày gần nhất còn thiếu tracking để bù thông báo bị sót.

- File code: [`merchize-webhook-worker.js`](merchize-webhook-worker.js)
- Đơn chưa có mã RX (AD trống): mỗi store 1 request `search/v3` lấy 100 đơn mới nhất, ghi mã RX vào AD rồi
  tra tracking theo lô 50 đơn/request; chỉ đơn không có trong 100 đơn đó mới tra từng đơn.
- Tối ưu mỗi lần chạy: tra tracking song song 6 đơn/lần; đơn cũ tra trước; bỏ qua đơn fulfill
  hôm nay (chưa thể có tracking); hạn mức request tính trước nên không bao giờ vượt 50. Muốn cập nhật nhanh hơn: đặt lịch
  `*/15 * * * *` (15 phút/lần, Telegram 96 tin/ngày).
- Miễn phí trên gói Free của Cloudflare. Giới hạn: tối đa 50 request ra ngoài mỗi lần chạy, nên
  mỗi giờ tra khoảng 40 đơn chưa có mã RX (đơn đã có mã RX tra gộp 50 đơn/1 request), lần sau tra
  tiếp các đơn còn lại.

## Ghi vào Sheet

Tìm dòng trong các tab khai báo ở biến `STORES` theo mã đơn Etsy (cột C) và Account (cột B, nếu
thông báo có gửi). Ticket tìm theo mã RX ở cột AD.
Tin Telegram của webhook (ticket, địa chỉ lỗi...) có thêm dòng `Shop: <tên tab>`: lấy theo secret key riêng của shop, nếu không có thì tìm theo mã RX/mã đơn trong các tab.

| Nguồn | Ghi vào |
|---|---|
| Order invalid address | AC = `Lỗi địa chỉ: <loại lỗi> - <chi tiết>` |
| Order importer error | AC = `Lỗi import: <lỗi>` |
| Order changed tracking / API tracking | AE = tracking, AF = hãng vận chuyển (AC giữ nguyên) |
| Order payment fulfillment cost | Y (dòng đầu của đơn) = cost thật |
| API tracking | Y (chỉ khi ô Y trống) = giá sản phẩm + phí ship (+3.5$ thuế nếu gửi đi châu Âu) |
| Order issue updated | AG = `<trạng thái> [vấn đề]: <tin nhắn mới nhất>` |
| Lịch: đơn "Request update" trên Merchize | AC = `Cần xử lý: <note>` (vd màu không ship Worldwide), AD = mã RX; Telegram báo 1 lần mỗi yêu cầu |
| Mọi nguồn có mã Merchize | AD = mã `RX-...` thật |

Khớp đơn theo đúng mã đơn Etsy trong cột C (đơn gửi lại có hậu tố như `4181764944a` thì cột C
cũng phải ghi `4181764944a`). API tracking không trả về tên khách hàng nên không đối chiếu theo
tên. **Mã đơn Merchize (AD), Tracking (AE), Hãng vận chuyển (AF), Ticket (AG) chỉ ghi ở dòng đầu**
của đơn nhiều dòng (dòng sau nếu còn giá trị cũ sẽ bị xoá); AC ghi cho mọi dòng của đơn.
Cost Merchize ưu tiên **`ffm_cost.total`** của đơn (API search/v3, 1 request/store lấy 100 đơn mới nhất): đây là tổng
Merchize trừ thật, gồm cả phụ phí như `usps_peak_surcharge`. Đơn trong 10 ngày có số này thì ô Y được ghi đè khi khác
(cả đơn đã có tracking). Đơn không có trong 100 đơn đó thì dùng cách cũ: cost từ API: ô Y trống thì điền. Đơn Merchize trong 10 ngày đã có tracking vẫn được tra lại theo lô (50 đơn/request)
để bắt cost Merchize cập nhật sau: Worker nhớ cost API lần trước của từng đơn (KV `apicost:<tab>`) và chỉ ghi đè ô Y
khi cost API thay đổi, nên số thực trừ từ webhook hoặc số sửa tay được giữ nếu Merchize không đổi gì.

**Chỉ đơn có tag `api`:** Worker chỉ xét đơn Request update có tag `api` trên Merchize, đơn CSV (tag `csv_merchize`) bị bỏ qua.

**Đơn cần xử lý (Request update, chỉ đơn tạo trong 10 ngày gần nhất):** mỗi lần chạy, với từng store Worker gọi
`GET <baseUrl>/order/orders/statistic-issues` (API nội bộ trang Orders). Có đơn `issue_request_update`
thì lấy danh sách qua `search/v3?order_issue_type=issue_request_update`, yêu cầu mới thì lấy nội
dung qua `/order/orders/<id>/require-attention`, ghi AC và nhắn Telegram `🛑 Đơn cần xử lý trên
Merchize` (mỗi yêu cầu 1 lần). Tin tóm tắt mỗi lần chạy có dòng số đơn đang cần xử lý.

**Báo đã xử lý qua bot Telegram:** cài 1 lần bằng cách mở
`https://merchize-webhook.<subdomain>.workers.dev/telegram-setup?key=<SECRET_KEY>` (thấy
`"ok":true` là xong). Sau đó trong nhóm/chat Telegram (đúng `TELEGRAM_CHAT_ID`):

- Trả lời (reply) tin `🛑 Đơn cần xử lý` bằng `xong`, hoặc
- Gõ `/xong <mã đơn>` (nhiều mã cách nhau dấu cách), `/help` để xem hướng dẫn.

Bot trả lời `✅`, ghi AC = `Đã xử lý request` và không liệt kê yêu cầu đó nữa. Nếu Merchize mở
yêu cầu mới cho cùng đơn thì vẫn báo lại. Trong nhóm, bot cần tắt Group Privacy (BotFather >
/setprivacy > Disable) hoặc dùng lệnh `/xong`, vì mặc định bot chỉ nhận lệnh và tin reply.

Ghi Sheet thất bại (sai quyền, sai khoá...) thì thông báo được giữ lại để lịch chạy lại, và
Telegram báo lỗi (tối đa 1 tin/giờ).

Sau **mỗi lần** lịch chạy (kể cả khi không có gì mới), Telegram gửi 1 tin tóm tắt, vd:

```
🔄 Cập nhật tự động lúc 12:30
Tracking mới: 1 đơn (4179216794)
Cost thật: 2 đơn (4179216794, 4181224261)
Đã tra 2 đơn, còn 5 đơn thiếu tracking. Lần chạy tiếp theo: 13:00
```

Không có gì mới thì tin ghi `Không có giá trị mới để điền.` kèm số đơn đã tra / còn thiếu.

Tin không còn dòng số dư từng store (đã bỏ từ v1.58, Worker cũng không gọi API số dư nữa nên mỗi lần chạy
tiết kiệm được 1 lượt gọi cho mỗi store).

**Chạy ngay không cần đợi lịch:** mở `https://merchize-webhook.<subdomain>.workers.dev/run?key=<SECRET_KEY>`
(`<SECRET_KEY>` là 1 key bất kỳ trong `SECRET_KEYS`). Trang trả về số đơn đã tra / có tracking mới /
cost mới, hoặc nội dung lỗi.

Giờ theo giờ Việt Nam. Lịch `*/30 * * * *` chạy vào phút 00 và 30 mỗi giờ; lịch `0 */2 * * *` chạy 2 tiếng/lần
(giờ UTC chẵn = giờ lẻ Việt Nam: 01:00, 03:00, ...). Gõ `/update` trên Telegram để chạy ngay. Lịch sử các lần chạy
xem ở Worker → **Observability** (hoặc **Logs**) trên Cloudflare.

## Bước 1: Tạo bot Telegram

1. Trong Telegram, nhắn cho **@BotFather** → gõ `/newbot` → đặt tên → nhận **Bot token**.
2. Mở bot vừa tạo, bấm **Start** và gửi 1 tin nhắn bất kỳ.
3. Mở `https://api.telegram.org/bot<BOT_TOKEN>/getUpdates`, tìm `"chat":{"id":...` → **Chat ID**.

## Bước 2: Tạo Service Account Google (để Worker ghi vào Sheet)

1. Vào https://console.cloud.google.com (đăng nhập tài khoản Google nào cũng được) → chọn
   project có sẵn hoặc **New Project**.
2. Ô tìm kiếm trên cùng gõ **Google Sheets API** → **Enable**.
3. Menu **IAM & Admin** → **Service Accounts** → **Create service account** → đặt tên
   `merchize-worker` → **Create and continue** → **Done** (bỏ qua phần cấp quyền).
4. Bấm vào service account vừa tạo → tab **Keys** → **Add key** → **Create new key** → **JSON**
   → tải về file `.json`. Giữ bí mật file này.
5. Copy email của service account (dạng `merchize-worker@<project>.iam.gserviceaccount.com`).
6. Mở Google Sheet → **Share** → dán email đó → quyền **Editor** → bỏ tick "Notify" → **Share**.
   Nếu Sheet có vùng bảo vệ (**Data** → **Protect sheets and ranges**), mở từng vùng →
   **Change permissions** → **Custom** → thêm email service account, nếu không Worker sẽ bỏ qua
   các ô bị khoá và báo Telegram.
7. Lấy **SPREADSHEET_ID** từ link Sheet: `https://docs.google.com/spreadsheets/d/<SPREADSHEET_ID>/edit`.

## Bước 3: Tạo Worker và KV trên Cloudflare

1. **Compute** → **Workers & Pages** → **Create application** → **Start with Hello World!** →
   tên `merchize-webhook` → **Deploy**.
2. **Edit code** → xoá hết → dán toàn bộ [`merchize-webhook-worker.js`](merchize-webhook-worker.js)
   → **Deploy**.
3. **Storage & databases** → **Workers KV** → **Create** → tên `merchize-events`.
4. Worker → tab **Bindings** → **Add binding** → **KV namespace** → Variable name `EVENTS`,
   namespace `merchize-events`.

## Bước 4: Khai báo biến bí mật

Worker → **Settings** → **Variables and Secrets** → **Add**, Type **Secret**:

| Tên biến | Giá trị |
|---|---|
| `SECRET_KEYS` | Secret key webhook của các store, cách nhau dấu phẩy |
| `TELEGRAM_BOT_TOKEN` | Bot token ở bước 1 |
| `TELEGRAM_CHAT_ID` | Chat ID ở bước 1 |
| `GOOGLE_SERVICE_ACCOUNT` | Mở file `.json` ở bước 2 bằng Notepad, copy **toàn bộ** nội dung dán vào |
| `SPREADSHEET_ID` | ID của Google Sheet ở bước 2 |
| `STORES` | Danh sách tab account và store Merchize tương ứng, dạng JSON (xem dưới) |

Mẫu `STORES` (tên tab phải **đúng từng ký tự**, kể cả khoảng trắng; Base URL và Access Token lấy
giống lúc cài trong userscript):

```json
{
  "ETSY_ US 04 (PAKISTAN 01)": { "baseUrl": "https://bo-group-1-2.merchize.com/zoi24ff/bo-api", "token": "ACCESS_TOKEN_STORE_1" },
  "ETSY_ INDIA 02": { "baseUrl": "https://bo-group-1-2.merchize.com/yum7lr1/bo-api", "token": "ACCESS_TOKEN_STORE_2" }
}
```

**Tab nằm ở file Google Sheet khác** (vd 1 store quản lý ở file riêng): thêm `spreadsheetId` (ID
file đó) và `sheet` (tên tab thật trong file, bỏ qua nếu trùng tên mục) vào mục của store đó:

```json
"Store Rieng": { "baseUrl": "https://bo-group-1-2.merchize.com/<store>/bo-api", "token": "TOKEN", "spreadsheetId": "ID_FILE_KHAC", "sheet": "Tên tab trong file" }
```

File đó phải **Share cho email service account (Editor)**. Tab phải có cùng bố cục cột với tab
account hiện tại (C orderNumber ... W Date Fulfill, Y Base Cost, AB-AG). Mỗi file tốn thêm 1 request
đọc mỗi lần chạy.

Biến `READ_KEY` của bản cũ không còn dùng, có thể xoá.

## Bước 5: Bật lịch chạy

Worker → **Settings** → **Trigger Events** (hoặc **Triggers**) → **Add** → **Cron Triggers** →
nhập `0 */2 * * *` (2 tiếng/lần), `0 * * * *` (mỗi giờ) hoặc `*/30 * * * *` (30 phút/lần) → **Add**. Mỗi lần chạy
tiếp nối danh sách đơn của lần trước nên đặt lịch nào cũng tra lần lượt hết.

## Bước 6: Cài webhook trên từng store Merchize

Merchize → **Settings** → **Webhook** → **Add webhook**: Endpoint = URL Worker, Events: **Order
invalid address**, **Order importer error**, **Order changed tracking**, **Order payment
fulfillment cost**, **Order issue updated**. Thử bằng **More action** → **Webhook simulator**
(tin Telegram có chữ `[TEST]`).

# Etsy Deposit Tracker

Userscript cho trang sao kê `https://www.etsy.com/your/account/payments/monthly-statement*`.

- File script: [`etsy-deposit-tracker.user.js`](etsy-deposit-tracker.user.js)
- Cài đặt: mở link raw của file trên GitHub (hoặc bấm "Cập nhật" trên panel), Violentmonkey/Tampermonkey
  sẽ hỏi cài đặt. Cài theo cách này thì script **tự cập nhật** nhờ `@updateURL`/`@downloadURL` trỏ về
  nhánh `main`.

Chọn khoảng ngày rồi bấm **Bắt đầu**: script quét các dòng Deposit "sent to your bank account" /
"sent to your Payoneer Wallet", tự tải thêm dữ liệu (Load more / phân trang / cuộn), tự lùi tháng,
in Date + số tiền ra Console và cho tải CSV.

## v1.7: tự cập nhật + tối ưu

- Thêm `@updateURL`/`@downloadURL` và link "Cập nhật" trên panel. Số phiên bản đọc từ `GM_info`.
- Nếu tháng đang mở mới hơn tháng của "Đến ngày", nhảy thẳng tới tháng đó thay vì quét từng tháng.
- Nút **Dừng** có tác dụng ngay cả khi đang cuộn tải thêm; chặn bấm **Bắt đầu** 2 lần.
- Chỉ ghi storage và vẽ lại bảng khi có dòng mới; tra trùng bằng `Set`.
- Hỗ trợ thêm tên tháng đầy đủ ("August 3, 2026") và số tiền kiểu EU ("1.234,56").
- Sửa lỗi CSV lệch cột do ngày có dấu phẩy ("Aug 3, 2026"); thêm cột Date ISO và BOM cho Excel.
- Chỉ tìm nút phân trang trong khung phân trang thật (không bấm nhầm thanh điều hướng của Etsy).

## v1.8: sửa lỗi quét thiếu, dừng sớm ở giữa tháng

Thực tế: sao kê tháng 10 có 34 trang, script dừng ở khoảng trang 10 với log "Không tải thêm được
dữ liệu", bỏ sót khoản deposit ngày Oct 5 ở các trang sau. Nguyên nhân và cách sửa:

- Bước "Load more" bắt cả chữ "Show more" (nút mở rộng mô tả trong từng dòng). Bấm nhầm nút này
  làm đổi nội dung bảng, khiến script tưởng đã sang trang. Giờ chỉ bắt nút "Load more" thật nằm
  ngoài bảng.
- Chữ ký nhận biết "đã sang trang" chỉ dựa vào 80 ký tự đầu của dòng đầu, dễ nhận nhầm. Giờ băm
  toàn bộ nội dung bảng.
- Bấm sang trang mà bảng không đổi trong 8s là bỏ cuộc, rồi coi như hết tháng. Giờ chờ tới 15s,
  thử lại 3 lần; nếu vẫn không được thì dừng và báo CẢNH BÁO "kết quả có thể thiếu" thay vì báo
  hoàn tất.
- Đọc số trang đang active từ DOM (nếu xác định được) để bộ đếm trang không bị lệch.
- Trang có thanh phân trang thì không cuộn trang nữa (không có tác dụng, chỉ tốn thời gian).
- Dừng sớm dựa trên ngày của MỌI dòng (không chỉ dòng Deposit), nên khoảng ngày giữa tháng quét
  nhanh hơn.
- Console in thêm `Đã sang trang N (x dòng, ngày A -> ngày B)` cho từng trang để dễ kiểm tra.

## v1.9: bấm tên tool để Ẩn/Hiện

Bấm vào thanh tiêu đề "Etsy Deposit Tracker" để thu gọn/mở rộng panel (mũi tên ▾/▸ cho biết
trạng thái). Trạng thái được nhớ qua `GM_setValue`, tải lại trang hay chuyển tháng vẫn giữ nguyên.
Bấm link "Cập nhật" không làm ẩn/hiện panel. Khi thu gọn, script vẫn chạy bình thường.

## v2.0: kéo thả panel

Giữ chuột vào thanh tiêu đề rồi kéo để đưa panel ra chỗ khác. Bấm nhanh (không di chuột) vẫn là
Ẩn/Hiện; kéo xong không bị ẩn/hiện nhầm (ngưỡng 5px). Vị trí được nhớ qua `GM_setValue`, và panel
luôn được giữ trong màn hình khi thu nhỏ cửa sổ.

## v2.1: quét qua API của Etsy (nhanh, chính xác hơn)

Trang sao kê tự gọi 2 API nội bộ; script gọi lại y hệt từ chính trang Etsy (tự mang cookie đăng
nhập, không cần nhập khoá gì):

- `/api/v3/ajax/bespoke/shop/{id}/payments/monthly-statement-data?month&year&summary=true&statements=false`
  trả trang đầu và tổng số dòng của tháng (`number_of_ledger_entries`).
- `/api/v3/ajax/shop/{id}/payments/ledger-entries?limit&max_sequence&offset&month_range=true&month&year`
  trả các trang tiếp theo.

Shop id tự lấy từ request mà trang đã gọi. Deposit nhận diện bằng `parent_category = "deposit"`
(hoặc `type_raw` bắt đầu bằng `DISBURSE`) thay vì dò chữ trên bảng; số tiền vẫn tách từ chữ
("₪14,259.99 sent to your bank account") vì `netMoney` của dòng deposit là `null`; đơn vị tiền lấy
từ `currencyCode`. Cột "Trang" là trang tương ứng trên web (30 dòng/trang).

Kiểm tra đủ dữ liệu: số dòng tải được phải bằng tổng Etsy báo (trừ khi đã đi qua ngày bắt đầu).
Không đủ, hoặc API lỗi, hoặc không tìm thấy shop id thì script tự chuyển sang cách quét bảng như cũ.

## v2.2: chỉ quét qua API, bỏ cách quét bảng

Bỏ hẳn cách quét bảng trên trang (bấm phân trang, cuộn, chuyển tháng bằng tải lại trang); script
chỉ còn lấy dữ liệu qua API (xem v2.1), file gọn từ ~1050 xuống ~580 dòng. Quét nhiều tháng không
còn tải lại trang: mọi tháng được lấy ngay tại trang đang mở.

Không còn phương án dự phòng, nên khi có vấn đề script báo thẳng trên panel:
- Không tìm thấy shop id hoặc API lỗi: hiện "Lỗi: ..." và dừng.
- Số dòng tải được ít hơn tổng Etsy báo: vẫn hiện kết quả, kèm "CẢNH BÁO: kết quả có thể thiếu"
  và tháng bị thiếu.

# Dashboard tiền Etsy (Google Apps Script)

Dashboard trên chính file Google Sheet ff, thống kê 3 khoản tiền:

| Khoản | Lấy từ |
|---|---|
| Earnings (tiền nhận ước tính) | Cột X của các tab account |
| Base Cost (tiền fulfill) | Cột Y của các tab account |
| Funds (tiền thực nhận) | Email trong Gmail của chủ Sheet, ghi vào tab `Funds` |

- File code: [`etsy-money-dashboard.gs`](etsy-money-dashboard.gs) (v2.1) + [`etsy-money-dashboard-ui.html`](etsy-money-dashboard-ui.html) (giao diện)
- Tháng của đơn tính theo cột W (Date Fulfill). Mỗi đơn chỉ lấy 1 Earnings và 1 Base Cost (ô có số đầu tiên của đơn),
  nên đơn nhiều dòng không bị cộng trùng. Funds tính theo ngày nhận email.

## Cài đặt

1. Mở file Sheet ff → **Extensions → Apps Script** → xoá code mẫu, dán toàn bộ `etsy-money-dashboard.gs` → **Lưu**.
2. Tải lại Sheet, menu **Dashboard tiền** hiện trên thanh menu → **Làm mới tất cả**. Lần đầu Google hỏi quyền
   (đọc Sheet, đọc Gmail) → cho phép.
3. Script tự tạo các tab:
   - `Cài đặt Dashboard`: câu tìm kiếm Gmail, ngày bắt đầu đọc email, danh sách tab đơn (tự dò các tab có mã đơn ở cột C).
     Tab ở file khác thì điền **File ID**. Cột **Từ khoá nhận diện Funds**: email nhận tiền hoặc tên shop có trong email,
     cách nhau dấu phẩy, để biết khoản Funds thuộc account nào.
   - `Funds`: mỗi email 1 dòng (Ngày, Account, Số tiền, Bỏ qua, Tiêu đề, Người nhận, Message ID). Có thể gõ tay thêm dòng.
     Dòng sai thì ghi `x` vào cột **Bỏ qua**, không xoá dòng (xoá thì lần sau email đó được ghi lại).
   - `Dashboard`: chọn **Năm** và **Account** ở ô vàng, số liệu đổi ngay. Có thẻ tổng, bảng theo tháng, bảng theo account
     (kèm số đơn thiếu Earnings / Base Cost, tô đỏ) và 2 biểu đồ.
   - `_DuLieuDashboard` (ẩn): số liệu đã gộp theo tháng + account, Dashboard tính từ tab này.
4. **Bật tự làm mới mỗi giờ** trong menu nếu muốn tự cập nhật (đọc cả Gmail).

## Câu tìm kiếm Gmail

Mặc định: `(from:etsy.com OR from:payoneer.com) (deposit OR funds OR "payment received" OR "sent you")`.
Nên dán thử câu này vào ô tìm kiếm Gmail: chỉ nên ra email báo tiền về, nếu lẫn email khác thì sửa câu ở ô B3 tab
`Cài đặt Dashboard` (vd thêm `subject:"..."` theo đúng tiêu đề email báo tiền). Số tiền lấy từ số đứng sau các từ
deposit / funds / received / sent / payment... (dạng `$1,234.56`, `USD 12.30`, `12.30 USD`). Email không có số tiền
thì bỏ qua và báo số lượng sau khi làm mới. Mỗi lần chỉ đọc lại từ 3 ngày trước lần quét gần nhất.

## Công thức

- Lãi ước tính = Earnings - Base Cost
- Lãi thực = Funds - Base Cost (Funds về chậm hơn đơn nên so theo tháng chỉ mang tính tương đối)
- Funds - Earnings: chênh lệch giữa tiền thực nhận và tiền ước tính

## Lỗi thiếu quyền Gmail (v1.1)

Báo `Specified permissions are not sufficient ... https://mail.google.com/`: lúc cấp quyền đã bỏ tích ô Gmail (màn hình cấp
quyền của Google cho chọn từng quyền). Từ v1.1, bấm **Làm mới tất cả** sẽ tự hỏi lại quyền Gmail. Nếu không hiện hộp hỏi:
Extensions → Apps Script → chọn hàm `capQuyenGmail` → **Chạy** → tích ô Gmail (hoặc **Chọn tất cả**) → Tiếp tục, rồi làm mới lại.
Nếu project có file `appsscript.json` khai báo `oauthScopes` thì phải thêm `https://mail.google.com/` vào danh sách đó.

## Project có `appsscript.json` khai báo quyền (v1.2)

Project Apps Script dùng chung với script khác có file `appsscript.json` liệt kê sẵn `oauthScopes` thì Google chỉ cấp đúng
các quyền trong danh sách đó, nên báo `Specified permissions are not sufficient` hoặc `Phạm vi không hợp lệ`. Cách sửa:
mở `appsscript.json`, thêm `"https://www.googleapis.com/auth/gmail.readonly"` vào mảng `oauthScopes` (chỉ quyền đọc Gmail),
Lưu, chọn hàm `capQuyenGmail` → **Chạy** → cho phép. Từ v1.2 script dùng quyền `gmail.readonly` thay vì `mail.google.com`
và không còn báo lỗi `requireScopes` khi manifest chưa có quyền này.

## Funds bằng VND, tự nhận shop (v1.3)

- Email Etsy báo tiền có dạng `Your funds of ₫9,608,870 VND are on the way!` (từ `support@etsy.com`). Câu tìm kiếm mặc định
  đổi thành `from:support@etsy.com subject:(funds "on the way")`. Gmail tìm cụm trong ngoặc kép phải liền nhau, nên câu
  `"Your funds of VND are on the way!"` không khớp (ở giữa còn số tiền).
- Đọc được số tiền VND (`₫9,608,870 VND`, `9.608.870 VND`). Tab `Funds` thêm cột H Số tiền gốc, I Tiền tệ, J Tỉ giá;
  cột C (USD) = H / J. Tỉ giá lấy từ ô B5 tab `Cài đặt Dashboard` (mặc định `GOOGLEFINANCE("CURRENCY:USDVND")`, tỉ giá
  hiện tại, gõ số cố định cũng được). Sửa cột J của từng dòng nếu muốn đúng tỉ giá ngày nhận.
- Tự nhận account theo dòng `Shop <tên shop>` trong email (tab có tên chứa tên shop đó), không cần điền từ khoá.
- Đổi câu tìm kiếm hoặc ngày bắt đầu thì lần làm mới sau quét lại Gmail từ đầu.

## Không tìm thấy email Funds (v1.4)

Script chỉ đọc được Gmail của **tài khoản Google đang mở Sheet** (người bấm menu / chủ trigger). Email báo tiền của shop
gửi về Gmail khác (vd mỗi shop 1 Gmail) thì ở Gmail của shop: **Cài đặt → Chuyển tiếp và POP/IMAP → Thêm địa chỉ chuyển
tiếp** (địa chỉ Gmail đang mở Sheet, xác nhận mã), rồi tạo **bộ lọc** `from:support@etsy.com subject:(funds "on the way")`
→ **Chuyển tiếp tới** địa chỉ đó. Email cũ thì chọn và bấm Chuyển tiếp tay. Email chuyển tiếp tay có tiêu đề `Fwd: ...` và
người gửi là Gmail của shop, nên câu tìm kiếm khi đó bỏ `from:support@etsy.com` (vd `subject:(funds "on the way")`).
Từ v1.4, khi không tìm thấy email nào, thông báo in ra câu tìm kiếm đã dùng và tài khoản Gmail đang đọc.

## Chỉ lấy được vài khoản Funds gần nhất (v1.5)

- Nguyên nhân: mốc "lần quét gần nhất" lưu chung cho cả file. Lần chạy bằng tài khoản Google không có email đã đặt mốc,
  nên khi đổi sang đúng tài khoản thì chỉ đọc 3 ngày gần nhất. Từ v1.5 mốc lưu **riêng theo từng tài khoản Google** (và
  theo câu tìm kiếm + ngày bắt đầu), thêm menu **Quét lại Gmail từ đầu** để đọc lại mọi email từ ngày ở ô B4.
- Câu tìm kiếm mặc định đổi thành `subject:(funds "on the way")` (bỏ `from:support@etsy.com`) để lấy cả email chuyển tiếp
  `FW: Your funds of ...`. Email FW trùng khoản đã có (cùng account, tiền tệ, số tiền, cách nhau tối đa 3 ngày) tự bỏ qua.
- Account lấy theo dòng `Your funds for your shop <Tên shop>`. Shop không có tab đơn thì Account là chính tên shop
  (vd `Shop C`), không còn ghi `Chưa rõ`.

## Chỉ thống kê đơn có đủ Earnings và Base Cost (v1.6)

Số đơn, Earnings, Base Cost (và các cột Lãi tính từ đó) chỉ tính những đơn có **cả** ô X (Earnings) và ô Y (Base Cost).
Đơn thiếu 1 trong 2 không cộng vào, chỉ đếm ở 2 cột **Đơn thiếu Earnings** / **Đơn thiếu Base Cost** của bảng theo account.
Funds không đổi (vẫn tính mọi khoản).

## Tiền tệ theo email Funds + thống kê nhà cung cấp fulfill (v1.7)

- **Tiền tệ theo account:** mỗi account dùng loại tiền của email Funds (vd Shop A nhận VND, Shop B nhận USD).
  Funds hiện đúng số tiền trong email; Earnings, Base Cost (USD) quy ra VND theo tỉ giá ô B5 tab `Cài đặt Dashboard`.
  Muốn ép loại tiền thì điền `USD`/`VND` ở cột E (Tiền tệ hiển thị) của tab `Cài đặt Dashboard`.
- Dashboard thêm ô **Đơn vị tiền** (I4): `Theo account` (mặc định: theo account đang chọn, chọn Tất cả thì USD), `USD`, `VND`.
  Ô J4 hiện đơn vị đang dùng, tiêu đề cột ghi kèm đơn vị. Bảng theo account: mỗi dòng theo tiền tệ của account đó
  (có cột Tiền tệ, bỏ dòng Tổng vì khác loại tiền).
- **Thống kê nhà cung cấp fulfill** theo cột AC của đơn: ZooTop, Merchize (gồm cả các dòng Worker ghi `Lỗi địa chỉ`,
  `Cần xử lý`, `Đã xử lý request`), Teb, Cũ, Khác, trống = Chưa rõ. Bảng **Theo nhà cung cấp** (lọc theo Năm, Account):
  Đơn, % số đơn, Earnings, Base Cost, Lãi ước tính, **Lãi TB / đơn**, **Base Cost TB / đơn**, **Biên lãi** (Lãi / Earnings),
  kèm biểu đồ tròn số đơn và biểu đồ cột lãi / base cost trung bình mỗi đơn.
- Thẻ tổng thêm **Lãi TB / đơn** và **Biên lãi ước tính**.

## Tỉ giá Etsy và tỉ giá riêng từng nhà cung cấp (v1.8)

Tab `Cài đặt Dashboard`:

- **Ô B5 - Tỉ giá Etsy** (1 USD = ? VND): dùng cho **Earnings** và **Funds** (Funds USD ↔ VND). Mặc định là tỉ giá Google
  Finance, gõ đè số tỉ giá Etsy áp dụng.
- **Cột G:H - Tỉ giá nhà cung cấp**: dùng cho **Base Cost** của đơn fulfill ở nhà cung cấp đó. Script tự thêm tên nhà cung cấp
  (ZooTop, Merchize, ...) khi gặp lần đầu, bạn chỉ điền tỉ giá. Để trống thì dùng tỉ giá Etsy.
- Tab `Funds`: cột J đổi thành **Tỉ giá riêng (trống = tỉ giá Etsy)**. Các tỉ giá Google Finance do bản cũ tự điền vào cột J
  được xoá 1 lần khi cập nhật, cột C tính lại theo tỉ giá Etsy. Muốn 1 khoản dùng tỉ giá khác thì điền vào cột J của dòng đó.
- `_DuLieuDashboard` thêm cột K Earnings VND, L Base Cost VND (đã quy đổi sẵn theo tỉ giá trên).

## Ẩn tháng bằng 0 (v1.9)

Bảng **Theo tháng** chỉ hiện tháng có số liệu với Account đang chọn (có đơn đủ Earnings + Base Cost hoặc có Funds).
Tháng chỉ có số liệu ở account khác, hoặc chỉ có đơn thiếu số liệu, không hiện nữa (kể cả dòng "Chưa có ngày").

## Giao diện Dashboard mới (v2.0)

Menu **Dashboard tiền → Mở giao diện Dashboard** mở cửa sổ giao diện tối (dark), cùng số liệu với tab `Dashboard`:

- Đầu trang: 3 tab **Tổng quan / Theo tháng / Nhà cung cấp & Account**, nút **i** (cách tính), **Làm mới số liệu**
  (đọc lại tab đơn + Gmail, giống menu Làm mới tất cả), **Đặt lại** (bộ lọc về mặc định).
- Bộ lọc **Năm, Account, Đơn vị tiền** (giống tab Dashboard, ban đầu lấy theo ô B4/E4/I4 của tab Dashboard).
- Tổng quan: 5 thẻ Earnings, Base Cost, Lãi ước tính, Số đơn, Funds (kèm Earnings TB / đơn, Base Cost / Earnings,
  Biên lãi, Lãi TB / đơn, Lãi thực); biểu đồ xu hướng theo tháng (cột Earnings, đổi được sang Funds / Lãi / Base Cost, đường
  biên lãi); **Cấu trúc lợi nhuận** (Earnings → trừ Base Cost → Lãi ước tính → chênh lệch Funds → Lãi thực); biểu đồ theo
  account và theo nhà cung cấp (đường biên lãi so với biên lãi chung).
- Theo tháng: bảng đủ cột kèm dòng Tổng. Nhà cung cấp & Account: 2 bảng như tab Dashboard (account tô đỏ đơn thiếu số liệu).

Cài đặt (1 lần): trong Apps Script bấm **+ → HTML**, đặt tên đúng `DashboardUI`, xoá nội dung mẫu, dán toàn bộ
`etsy-money-dashboard-ui.html` → Lưu. Biểu đồ dùng Chart.js tải từ cdnjs nên máy cần có mạng.

Lỗi `Các quyền được chỉ định không đủ để gọi Ui.showModalDialog ... script.container.ui` (v2.0.1): project có
`appsscript.json` tự khai báo `oauthScopes`, cần thêm `"https://www.googleapis.com/auth/script.container.ui"` vào danh sách đó,
Lưu, mở lại giao diện và cho phép. Từ v2.0.1 menu tự báo hướng dẫn này thay vì hiện lỗi.

### Tự điền link design (F, G)

Bấm nút "Tự fill link design (F, G)" (riêng, không chạy khi Kiểm tra/Gửi đơn): dòng nào thiếu link ở cột F hoặc G sẽ được script tự điền từ dòng gần nhất phía trên (cùng tab) có cột D (link mockup) giống hệt từng ký tự, cột H (title), cột I (color) và cột L giống nhau (H, I, L không phân biệt hoa thường). Chỉ điền ô đang trống, không ghi đè ô đã nhập. Ô tự điền được tô vàng nhạt để bạn kiểm tra lại.

**v3.36 điền hàng loạt theo 3 pha**: trong hộp thoại "Complete N orders", script chọn hãng cho tất cả đơn, rồi điền tên hãng cho các đơn "Other", rồi điền tracking cho tất cả; mỗi pha chỉ chờ trang yên 1 lần ở cuối (trước đó chờ sau từng ô). Giữa các đơn trong cùng pha vẫn nghỉ ngắn để không treo tab. Thứ tự trong từng đơn không đổi, bước kiểm tra lại trước khi bấm Complete giữ nguyên. Đơn lẻ (cách cũ) không đổi. Chưa thử trên Etsy thật, chỉ kiểm tra cú pháp.

**v3.38 bền hơn khi Etsy đổi giao diện + nhịp tự nhiên hơn (tốc độ như cũ)**:
- Nhịp nghỉ ngẫu nhiên quanh đúng mức cũ: giữa các đơn khi lấy Earnings (trung bình 30ms qua API / 100ms khi bấm giao diện), giữa các ô khi điền tracking hàng loạt (trung bình 120ms), các chờ trong hộp thoại Complete order. Khi lấy Earnings qua API, cứ khoảng 40 đến 60 đơn nghỉ thêm khoảng 1 giây (cả lượt chậm hơn khoảng 5%).
- Etsy báo 429 (gửi quá nhanh) khi lấy Earnings: nghỉ theo Etsy yêu cầu (hoặc 2s, 4s, 8s) rồi lấy lại đúng đơn đó, tối đa 3 lần, thay vì bỏ API và chuyển sang bấm giao diện cả lượt.
- Kiểm tra giao diện trước khi chạy: Quét đơn dừng trước khi lấy Earnings/xuất file nếu thấy mã đơn mà không thấy khung đơn, hoặc không đọc được địa chỉ/sản phẩm của đơn nào. Auto Tracking kiểm tra khung đơn, ô tích, nút Update progress trước khi tải Sheet. Cả hai báo rõ nếu Etsy đang để ngôn ngữ khác tiếng Anh.
- Khung đơn dự phòng: nếu cả trang không còn khối `.panel-body-row`, script tự tìm khối bao đúng 1 mã đơn và báo đang dùng cách dự phòng.
- Bảng mới "đơn thiếu dữ liệu" sau khi quét: liệt kê đơn thiếu tên, địa chỉ, quốc gia, sản phẩm, số lượng, ảnh hoặc Earnings (trước đây để trống mà không báo).
- Gom các chữ dùng để tìm nút (Complete order, Update progress, Other, Cancel, Close...) vào 1 bảng `CHU_GIAO_DIEN`; gộp hàm trùng `sleep`/`setNativeValue` của phần Tracking.

**v4.0 giao diện mới + âm thanh**: panel làm lại (đầu xanh "Order Scraper" + phiên bản, nút 🔊 bật/tắt nhanh âm thanh, 🎵 mở bảng cài đặt âm thanh, ⟳ cập nhật, – thu nhỏ), giữ nguyên emoji trên nút. Thông báo chuyển thành thẻ ở góc màn hình (có thanh tiến độ khi có dạng "(3/12)", nút ✕), không còn hiện trong panel. Âm thanh cho: bắt đầu, đọc xong Sheet, xong 1 lô đơn, hoàn tất, cần bạn xem (bảng đơn đóng/không có trên Sheet), cảnh báo, lỗi; bảng 🎵 cho bật/tắt từng âm, chỉnh âm lượng, nghe thử. Đã kiểm tra trên trang giả lập, chưa thử trên Etsy thật.
- Đã thử trên trang giả lập (đọc đơn, khung dự phòng, kiểm tra giao diện, nhịp), chưa thử trên Etsy thật.

## Mất menu Dashboard khi project có script khác dùng `onOpen` (v2.1)

Một project Apps Script chỉ có **1 hàm `onOpen`**. Script khác trong cùng project (vd công cụ link) cũng có `onOpen` thì
2 bên đè nhau, một menu biến mất. Từ v2.1 file Dashboard **không còn `onOpen`**, menu chạy bằng trigger riêng:

1. Dán đè code mới → Lưu.
2. Chọn hàm `caiMenuDashboard` → **Chạy** (1 lần, cho phép nếu được hỏi). Tải lại Sheet là có cả 2 menu.

Cách khác: thêm dòng `themMenuDashboard();` vào trong hàm `onOpen` sẵn có của script kia. Nếu đã dùng cách này thì không cần
chạy `caiMenuDashboard` (chạy cả 2 sẽ hiện 2 menu Dashboard giống nhau).

Lỗi 5xx từ máy chủ Merchize (vd 502) được ghi rõ ở cột AC là lỗi tạm thời phía Merchize, đơn chưa được tạo, cần xóa ô và gửi lại sau.

Khi Merchize báo "Order not found" trong lúc tra tracking theo lô, Worker tự chia nhỏ lô để tìm đúng mã RX sai (cột AD sai hoặc thuộc shop khác). Các mã đúng vẫn được cập nhật, tin Telegram ghi rõ mã sai và đơn Etsy tương ứng.
