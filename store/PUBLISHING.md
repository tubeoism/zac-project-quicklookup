# Phát hành lên Chrome Web Store (Unlisted)

Unlisted: tiện ích không hiện trong tìm kiếm của Store, nhưng ai có link đều cài được. Bản Unlisted vẫn được duyệt như bản Public.

## Trước khi gửi

- [ ] `node --test tests/*.test.js` đạt
- [ ] Cài bằng **Load unpacked**, thử cập nhật danh sách và điền form trên ZAC
- [ ] Mở được [PRIVACY.md](https://github.com/tubeoism/zac-project-quicklookup/blob/main/PRIVACY.md) trong cửa sổ ẩn danh
- [ ] Chạy `pwsh scripts/package.ps1`, có file `dist/quick-lookup-for-zac-<phiên bản>.zip`

## Lần đầu

1. Vào [Developer Dashboard](https://chrome.google.com/webstore/devconsole), đăng ký tài khoản nhà phát triển và trả phí một lần. Email của tài khoản không đổi được về sau, nên cân nhắc dùng email chung của nhóm.
2. Tạo mục mới, tải file ZIP lên.
3. Điền **Store listing** và **Privacy** theo [listing.md](listing.md).
4. Ở phần **Distribution**, chọn **Unlisted**.
5. Thêm hướng dẫn cho người duyệt từ [listing.md](listing.md).
6. Gửi duyệt. Khi được duyệt, sao chép link của tiện ích và gửi cho đồng nghiệp.

## Bản cập nhật

1. Tăng `version` trong `extension/manifest.json`. Store không nhận lại số phiên bản cũ.
2. Làm lại phần **Trước khi gửi**.
3. Tải ZIP mới vào mục có sẵn rồi gửi duyệt. Chrome tự cập nhật cho người đã cài.

Nếu bản mới lưu thêm dữ liệu hoặc cần thêm quyền, hãy cập nhật `PRIVACY.md` và phần Privacy trên Dashboard cùng lúc.
