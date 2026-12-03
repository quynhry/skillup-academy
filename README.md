# SkillUp Academy – Hệ thống Quản lý Đào tạo & Cam kết Đầu ra

Ứng dụng web phục vụ báo cáo Phân tích Nghiệp vụ (BA – Nhóm 5) cho **SkillUp Academy**, chạy thuần HTML/CSS/JS + Node.js không cần cài thêm thư viện ngoài.

## Cách chạy dự án cho thành viên trong nhóm

1. Cài đặt [Node.js](https://nodejs.org/) (phiên bản 18 trở lên).
2. Mở terminal tại thư mục dự án và chạy:

```bash
node server.js
```

3. Mở trình duyệt truy cập: `http://localhost:8080`

## Tài khoản đăng nhập mẫu (Mật khẩu chung: `Abc12345`)

| Mã đăng nhập | Vai trò | Họ và tên | Ghi chú |
|---|---|---|---|
| `GVT001` | Giáo vụ trưởng | Lê Minh Trang | Quản lý người dùng, khóa học, lớp học, khiếu nại |
| `GVU001` | Giáo vụ | Đặng Phương Nam | Quản lý học viên, lớp học, khiếu nại loại Khác |
| `GV001` | Nhân sự lớp | ThS. Nguyễn Hoàng Lan | Phụ trách tối đa Khóa 5 (dạy Khóa 1 → 5), điểm danh, BTVN |
| `GV002` | Nhân sự lớp | Phạm Gia Huy | Phụ trách tối đa Khóa 4 (dạy Khóa 1 → 4) |
| `HV001` | Học viên (≥ 16 tuổi) | Nguyễn Minh An | Tự chỉnh sửa tài khoản, làm BTVN Ebook, xem điểm danh, khiếu nại |
| `HV002` | Học viên (< 16 tuổi) | Trần Bảo Châu | Chỉnh sửa tài khoản cần mã xác nhận phụ huynh qua email |
| `COO001` | Giám đốc vận hành (COO) | Trần Thu Hương | Báo cáo tổng hợp toàn trung tâm |

## Cấu trúc thư mục

- `index.html` – Trang gốc khởi chạy hệ thống
- `styles.css` – Hệ thống giao diện SkillUp Academy (Light/Dark mode & bản in A4/2×A6)
- `data.js` – Mô hình dữ liệu & dữ liệu khởi tạo (lưu trên `localStorage`)
- `app.js` – Đăng nhập, Quên mật khẩu, Đổi mật khẩu, Đăng xuất/Quản lý phiên, Điểm danh, Khiếu nại, Quản lý người dùng & Lớp học
- `homework.js` – Module Quản lý Bài tập về nhà (Tạo thủ công, Bóc tách AI, Làm bài Ebook, Chấm điểm 4 tiêu chí IELTS)
- `courses.js` – Module Quản lý Khóa học & Tài liệu
- `profile.js` – Module Thông tin tài khoản & xác nhận phụ huynh cho học viên dưới 16 tuổi
- `server.js` – Máy chủ HTTP nội bộ chạy tại cổng `8080`
