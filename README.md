# Quick Lookup for ZAC

Tiện ích Chrome giúp đăng ký công việc trên ZAC nhanh hơn: chọn trước short list các dự án bạn tham gia, sau đó điền dự án vào form bằng một cú bấm.

> Công cụ không chính thức, không liên kết với nhà phát triển ZAC. Tiện ích chạy trên trang Báo cáo Công việc của các địa chỉ `*.zac.ai` và cần tài khoản ZAC của bạn.

![Danh sách dự án, dữ liệu giả](store/screenshots/list.png)

## Tính năng

- Đọc danh mục dự án từ ZAC, gắn nhãn **Đã ghi giờ** hoặc **Chưa ghi giờ** theo giờ công của chính bạn.
- Mặc định chỉ hiện dự án có tên kết thúc bằng `_Time Entry_<năm>`; bật **Hiện tất cả dự án** ở đầu danh sách để xem cả loại khác.
- Trong form, dự án Time Entry chỉ hiện khi đúng năm của ngày đang ghi. Ví dụ ngày trong năm 2026 chỉ hiện `_Time Entry_2026`.
- Short list trong form xếp 3 cột, chỉ hiện tên ngắn; rê chuột để xem mã JOB và tên đầy đủ.
- Short list chia nhóm theo năm, bấm tiêu đề năm để thu gọn hoặc mở ra.
- Tìm theo mã JOB, tên dự án hoặc khách hàng, không cần gõ dấu.
- Short list hiện ngay trong form **Đăng ký Công việc**.
- Dữ liệu chỉ lưu trên máy bạn và chỉ cập nhật khi bạn bấm nút.
- Tiện ích không bao giờ bấm **Đăng ký**, **Lưu** hay **Xác nhận** thay bạn.

## Cài đặt

**Từ Chrome Web Store:** mở link được chia sẻ nội bộ rồi bấm **Thêm vào Chrome**. Tiện ích ở chế độ Unlisted nên không tìm thấy bằng ô tìm kiếm của Store.

**Từ mã nguồn:**

1. Tải repository này về máy.
2. Mở `chrome://extensions`, bật **Developer mode**.
3. Bấm **Load unpacked**, chọn thư mục `extension`.

Nếu trang ZAC đang mở sẵn, hãy tải lại trang sau khi cài.

## Sử dụng

1. Mở trang **Báo cáo Công việc** của ZAC, bấm icon tiện ích. Ngăn **Danh sách dự án** hiện bên phải.
2. Bấm **Cập nhật danh sách**. Với khoảng 440 dự án, việc này mất chừng 40 giây.
3. Bấm ☆ ở các dự án bạn tham gia, hoặc bấm **Thêm tất cả dự án đã ghi giờ**.
4. Mở **Đăng ký Công việc**, bấm một dự án trong short list. Có thể gõ để lọc rồi nhấn Enter để chọn dòng đầu.
5. Bấm hạng mục ở hàng **Doanh thu** (BKP, Tax, Retainer, Retainer Extra, PJ) và mức ở hàng **Giờ công**, hoặc tự nhập trong form. Kiểm tra lại rồi bấm **Đăng ký**.

Dự án **Indirect** luôn đứng đầu với nút màu vàng, không cần thêm vào short list. Khi chọn dự án này, hàng **Doanh thu** đổi thành Admin, Meeting, Training, Proposal, Leave/Moving, và hàng **Giờ công** có thêm nút **Remaining** để điền 8 tiếng trừ giờ của các công việc khác đã ghi trong ngày.

Muốn đổi 5 mức giờ công (mặc định 30', 1h, 2h, 4h, 8h), bấm chữ **Giờ công** ở đầu hàng nút.

### Ý nghĩa các nhãn

| Nhãn | Ý nghĩa |
|---|---|
| Đã ghi giờ | Bạn đã ghi giờ cho dự án trong khoảng thời gian đã chọn (3, 6 hoặc 12 tháng) |
| Chưa ghi giờ | Bạn chưa ghi giờ trong khoảng đó. Đồng nghiệp có thể đã ghi |
| Mới | Xuất hiện lần đầu ở lần cập nhật gần nhất |
| Ngoài danh mục | Có trong lịch sử hoặc short list của bạn nhưng ZAC không còn trả về khi tìm |

### Short list và năm

Danh sách dự án hiện Time Entry của mọi năm để bạn chọn trước cho năm sau. Form tự lọc theo năm của ngày đang ghi. Dự án loại khác, ví dụ Contract, mà bạn đã đưa vào short list thì luôn hiện.

### Cập nhật danh sách

Bấm **Cập nhật danh sách** bất cứ khi nào bạn muốn. Short list được giữ nguyên. Nếu bấm **Dừng** hoặc gặp lỗi, danh sách cũ không thay đổi.

## Quyền riêng tư

Dữ liệu nằm trong bộ nhớ của Chrome trên máy bạn, không gửi đi đâu khác. Để xóa, bấm **Xóa dữ liệu trên máy** hoặc gỡ tiện ích. Xem [PRIVACY.md](PRIVACY.md).

## Xử lý sự cố

| Hiện tượng | Cách xử lý |
|---|---|
| Báo “Tiện ích vừa được cập nhật” | Bấm **Tải lại trang** hoặc nhấn F5. Dữ liệu đã lưu không mất |
| Icon bị mờ, bấm không có tác dụng | Tiện ích chỉ hoạt động ở trang **Báo cáo Công việc** (địa chỉ có `/b/daily_report`). Nếu đang ở đúng trang đó, hãy tải lại trang |
| Báo hết phiên đăng nhập | Tải lại trang ZAC, đăng nhập rồi cập nhật lại |
| Báo ZAC không có dự án cho ngày này | Dự án có thể không còn hiệu lực vào ngày đang nhập |
| Thiếu dự án trong form | Dự án Time Entry thuộc năm khác với ngày đang ghi. Hãy thêm dự án đúng năm vào short list |
| Không thấy dự án trong danh sách | Bật **Hiện tất cả dự án** ở đầu danh sách |
| Form không hiện short list | ZAC có thể đã đổi giao diện. Hãy [báo lỗi](https://github.com/tubeoism/zac-project-quicklookup/issues), không kèm tên dự án hay khách hàng thật |

## Phát triển

JavaScript thuần, Manifest V3, không cần cài thư viện hay build.

```
extension/        Mã nguồn tiện ích
  src/core.js     Logic thuần: quét danh mục, gộp dữ liệu, lọc
  src/api.js      Đọc dữ liệu từ ZAC, chỉ dùng GET
  src/filler.js   Điền form
  src/ui.js       Giao diện trong Shadow DOM
  src/content.js  Kết nối các phần, lưu trữ
tests/            Test và trang demo dùng dữ liệu giả
store/            Tài liệu và ảnh cho Chrome Web Store
```

Chạy test (cần Node.js 20 trở lên):

```
node --test tests/*.test.js
```

Mở trang demo, không cần tài khoản ZAC:

```
node tests/demo/serve.js
```

rồi vào `http://127.0.0.1:8765/demo/b/daily_report`.

Đóng gói ZIP để tải lên Store (cần PowerShell 7):

```
pwsh scripts/package.ps1
```

Các bước phát hành nằm trong [store/PUBLISHING.md](store/PUBLISHING.md).

## Giấy phép

[MIT](LICENSE)
