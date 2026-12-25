# Nội dung khai báo trên Chrome Web Store

Sao chép từng phần vào Developer Dashboard. Ngôn ngữ chính: Tiếng Việt.

## Store listing

**Tên:** lấy từ manifest: `Quick Lookup for ZAC`

**Mô tả ngắn:** lấy từ manifest

**Mô tả chi tiết (Tiếng Việt)**

```
Đăng ký công việc trên ZAC mà không phải tìm trong danh mục dự án dài.

• Chọn trước short list các dự án bạn tham gia.
• Điền dự án vào form Đăng ký Công việc bằng một cú bấm.
• Xem dự án nào bạn đã hoặc chưa ghi giờ trong 3, 6 hoặc 12 tháng.
• Tìm theo mã JOB, tên dự án, khách hàng, không cần gõ dấu.

Danh sách chỉ lưu trên máy bạn và chỉ cập nhật khi bạn bấm nút. Tiện ích không bấm Đăng ký, Lưu hay Xác nhận thay bạn.

Cần có tài khoản ZAC của công ty bạn (*.zac.ai). Đây là công cụ không chính thức, không liên kết với nhà phát triển ZAC.
```

**Detailed description (English)**

```
Register time entries in ZAC without searching a long project catalogue.

• Build a short list of the projects you work on.
• Fill the project into the time entry form with one click.
• See which projects you have or have not logged time to in the last 3, 6 or 12 months.
• Search by job code, project or client name.

The list is stored only on your computer and updates only when you ask. The extension never submits, saves or confirms an entry for you.

Requires a ZAC account from your company (*.zac.ai). Unofficial tool, not affiliated with the developer of ZAC. The interface is in Vietnamese.
```

**Danh mục:** chọn nhóm về công việc hoặc năng suất

**Icon:** `extension/icons/icon128.png`

**Ảnh màn hình (1280×800):** `store/screenshots/form.png`, `store/screenshots/list.png`

## Privacy

**Single purpose**

```
Help users of the ZAC timesheet site pick a project from their own short list and fill it into the time entry form.
```

**Justification: storage**

```
Stores the project list, the user's short list and the chosen period locally, so the user does not have to reload them from ZAC every time.
```

**Justification: host access (content script on https://*.zac.ai/*/b/daily_report*)**

```
Each company using ZAC has its own zac.ai subdomain, so a wildcard is needed. The extension runs only on the timesheet page of those sites. It reads the project catalogue and the user's own time entries when the user clicks the update button, and fills the project field in the page's form when the user picks a project.
```

**Remote code (nếu được hỏi):** No. All code is included in the package.

**Data usage:** đánh dấu **Website content** (dự án, khách hàng, giờ công đọc từ trang). Đọc kỹ mô tả từng loại trên form trước khi chọn, vì khai báo phải khớp với PRIVACY.md. Xác nhận cả ba cam kết về sử dụng dữ liệu.

**Privacy policy URL**

```
https://github.com/tubeoism/zac-project-quicklookup/blob/main/PRIVACY.md
```

## Hướng dẫn cho người duyệt

```
The extension runs only on the timesheet page of ZAC, a business system where each company has a private site that requires an employee account. We cannot share an account because it would expose confidential client data.

To see all features without an account, use the demo included in the public source repository. It loads the same extension source files against fake data:
1. Download https://github.com/tubeoism/zac-project-quicklookup
2. Run: node tests/demo/serve.js
3. Open http://127.0.0.1:8765/demo/b/daily_report?shot=list

"Cập nhật danh sách" = update list, the star = add to short list, "Đăng ký Công việc" = open the time entry form. Clicking a short-listed project fills the form. The extension never submits it.

Without an account, the toolbar icon stays disabled, because the extension is active only on the daily report page.
```
