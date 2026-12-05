/* ==========================================================================
   SkillUp Academy – Data Model, Seed Data & LocalStorage Persistence
   Tuân thủ đầy đủ BR01 – BR15 (Quy trình Điểm danh AS-IS & TO-BE)
   ========================================================================== */

var STORAGE_KEY = "skillup_attendance_db_v30";
var DAY_MS = 86400000;
var HOUR_MS = 3600000;

var ROLE_LABELS = {
  gv: "Nhân sự lớp",
  tg: "Nhân sự lớp",
  hv: "Học viên",
  gvu: "Giáo vụ",
  gvt: "Giáo vụ trưởng",
  coo: "Giám đốc vận hành (COO)",
  system: "Hệ thống"
};

var ROLE_SHORT = {
  gv: "Nhân sự lớp",
  tg: "Nhân sự lớp",
  hv: "Học viên",
  gvu: "Giáo vụ",
  gvt: "Giáo vụ trưởng",
  coo: "COO",
  system: "Hệ thống"
};

var SKILLUP_COURSES = [
  "Khóa 1: Foundation",
  "Khóa 2: Nền tảng",
  "Khóa 3: Trung cấp",
  "Khóa 4: Tiền nâng cao",
  "Khóa 5: Nâng cao"
];

var BUSINESS_RULES = [
  { code: "BR01", name: "Phân nhóm buổi học", desc: "Căn cứ lịch học và trạng thái để phân 3 nhóm: Cần điểm danh (đã đến/qua giờ bắt đầu, chưa lưu), Buổi học sắp tới (chưa đến giờ), Lịch sử điểm danh (đã lưu). Buổi hủy không đưa vào thống kê." },
  { code: "BR02", name: "Sinh mã điểm danh", desc: "Tự động sinh mã 6 ký tự riêng cho từng học viên ở nhóm Cần điểm danh và Buổi học sắp tới. Giữ nguyên mã khi chuyển từ Sắp tới sang Cần điểm danh. Tự sinh mã khi bổ sung buổi học mới theo lịch." },
  { code: "BR03", name: "Xuất phiếu mã PDF", desc: "Xuất toàn bộ phiếu mã của buổi học thành 1 file PDF duy nhất, bố trí 2 phiếu A6 trên 1 trang A4. Xuất lại phiếu không làm thay đổi mã đã sinh." },
  { code: "BR04", name: "Quyền thao tác theo nhóm buổi học", desc: "Cần điểm danh: xem, xuất PDF, tích Có mặt & lưu lần đầu. Sắp tới: chỉ xem & xuất PDF (khóa tích chọn/lưu). Lịch sử: xem kết quả & điều chỉnh (bắt buộc lý do + lưu vết)." },
  { code: "BR05", name: "Lưu lịch sử điều chỉnh", desc: "Lưu đầy đủ: trạng thái trước, trạng thái sau, lý do, người thực hiện, thời gian. Không ghi đè hoặc xóa lịch sử cũ khi có điều chỉnh mới." },
  { code: "BR06", name: "Phân quyền theo lớp", desc: "Giảng viên & Trợ giảng chỉ truy cập, xem và thao tác trên lớp được phân công. Cả hai có quyền xem lịch sử toàn lớp và điều chỉnh. Giáo vụ không tham gia quy trình điểm danh." },
  { code: "BR07", name: "Ghi nhận kết quả điểm danh", desc: "Chỉ gồm 2 trạng thái: Có mặt và Vắng (xin nghỉ hay không đều là Vắng). Tích chọn = Có mặt, không tích = Vắng. Mỗi buổi chỉ 1 người thực hiện điểm danh ban đầu." },
  { code: "BR08", name: "Kiểm soát chỉnh sửa đồng thời", desc: "Nếu dữ liệu đã bị người khác sửa kể từ lần tải gần nhất, hiển thị cảnh báo, chặn lưu dữ liệu cũ và yêu cầu tải lại dữ liệu mới nhất." },
  { code: "BR09", name: "Hiển thị lịch sử cho học viên", desc: "Học viên xem tất cả lớp đã và đang tham gia (kể cả đã kết thúc). Hiển thị: Tổng buổi đã diễn ra, Có mặt, Vắng và chi tiết từng buổi. KHÔNG tính/hiển thị tỷ lệ % chuyên cần." },
  { code: "BR10", name: "Mã định danh và khiếu nại", desc: "Mã 6 ký tự chữ và số, hiệu lực 7 ngày. Hết hạn = hết hiệu lực sử dụng (không xóa khỏi CSDL để đối soát). Không phải bằng chứng có mặt. Khiếu nại gửi thành công có trạng thái Chờ tiếp nhận." },
  { code: "BR11", name: "Học viên ngừng học", desc: "Giữ thông tin trong danh sách lớp và bảo toàn lịch sử đã phát sinh. Không tiếp tục sinh mã hoặc ghi nhận điểm danh ở các buổi sau thời điểm ngừng học." },
  { code: "BR12", name: "Quản lý danh sách học viên", desc: "Danh sách học viên lấy từ nghiệp vụ Quản lý lớp học riêng; không cho phép thêm/xóa học viên hay chuyển lớp tại màn hình điểm danh." },
  { code: "BR13", name: "Buổi học bị hủy", desc: "Không mở phiên điểm danh, không ghi nhận Vắng, không tính vào tổng số buổi đã diễn ra." },
  { code: "BR14", name: "Thời hạn gửi khiếu nại", desc: "Học viên chỉ được gửi khiếu nại trong 7 ngày kể từ khi nhận thông báo kết quả điểm danh." },
  { code: "BR15", name: "Cảnh báo số buổi vắng", desc: "Khi học viên đạt 2 buổi Vắng trong 1 lớp (không tính buổi hủy), tự động gửi thông báo cảnh báo. Cập nhật số liệu khi kết quả được điều chỉnh." }
];

function genCode(existingSet) {
  var chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  var code = "";
  do {
    code = "";
    for (var i = 0; i < 6; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
  } while (existingSet && existingSet[code]);
  if (existingSet) existingSet[code] = true;
  return code;
}

function createInitialDB() {
  var now = Date.now();
  var usedCodes = {};

  var users = [
    { id: "GVT001", email: "trang.lm@skillup.edu.vn", pass: "Abc12345", role: "gvt", name: "Lê Minh Trang", phone: "0912345678", dob: "1992-04-12", gender: "Nữ", address: "Cơ sở Chùa Bộc, Đống Đa, Hà Nội", status: "active", courses: [] },
    { id: "GVT002", email: "yen.nh@skillup.edu.vn", pass: "Abc12345", role: "gvt", name: "Nguyễn Hải Yến", phone: "0918456789", dob: "1990-09-25", gender: "Nữ", address: "Cơ sở Cầu Giấy, Hà Nội", status: "active", courses: [] },
    { id: "GVU001", email: "nam.dp@skillup.edu.vn", pass: "Abc12345", role: "gvu", name: "Đặng Phương Nam", phone: "0912668899", dob: "1996-08-21", gender: "Nam", address: "Cơ sở Chùa Bộc, Đống Đa, Hà Nội", status: "active", courses: [] },
    { id: "GVU002", email: "my.vtt@skillup.edu.vn", pass: "Abc12345", role: "gvu", name: "Vũ Thị Thảo My", phone: "0963221144", dob: "1998-03-14", gender: "Nữ", address: "Đống Đa, Hà Nội", status: "active", courses: [] },
    { id: "GVU003", email: "khanh.bq@skillup.edu.vn", pass: "Abc12345", role: "gvu", name: "Bùi Quốc Khánh", phone: "0934887766", dob: "1997-11-09", gender: "Nam", address: "Cầu Giấy, Hà Nội", status: "active", courses: [] },
    { id: "GV001", email: "lan.nh@skillup.edu.vn", pass: "Abc12345", role: "gv", name: "ThS. Nguyễn Hoàng Lan", phone: "0983112233", dob: "1991-11-05", gender: "Nữ", address: "Cầu Giấy, Hà Nội", status: "active", maxCourse: "Khóa 5: Nâng cao", courses: ["Khóa 1: Foundation", "Khóa 2: Nền tảng", "Khóa 3: Trung cấp", "Khóa 4: Tiền nâng cao", "Khóa 5: Nâng cao"] },
    { id: "GV002", email: "huy.pg@skillup.edu.vn", pass: "Abc12345", role: "gv", name: "Phạm Gia Huy", phone: "0974556677", dob: "2001-03-19", gender: "Nam", address: "Thanh Xuân, Hà Nội", status: "active", maxCourse: "Khóa 4: Tiền nâng cao", courses: ["Khóa 1: Foundation", "Khóa 2: Nền tảng", "Khóa 3: Trung cấp", "Khóa 4: Tiền nâng cao"] },
    { id: "GV003", email: "khoi.tm@skillup.edu.vn", pass: "Abc12345", role: "gv", name: "ThS. Trần Minh Khôi", phone: "0988345612", dob: "1989-07-18", gender: "Nam", address: "Ba Đình, Hà Nội", status: "active", maxCourse: "Khóa 5: Nâng cao", courses: ["Khóa 1: Foundation", "Khóa 2: Nền tảng", "Khóa 3: Trung cấp", "Khóa 4: Tiền nâng cao", "Khóa 5: Nâng cao"] },
    { id: "GV004", email: "ha.lt@skillup.edu.vn", pass: "Abc12345", role: "gv", name: "Lê Thu Hà", phone: "0976123987", dob: "1995-02-27", gender: "Nữ", address: "Hai Bà Trưng, Hà Nội", status: "active", maxCourse: "Khóa 3: Trung cấp", courses: ["Khóa 1: Foundation", "Khóa 2: Nền tảng", "Khóa 3: Trung cấp"] },
    { id: "GV005", email: "vinh.dq@skillup.edu.vn", pass: "Abc12345", role: "gv", name: "Đỗ Quang Vinh", phone: "0945789321", dob: "1997-06-11", gender: "Nam", address: "Đống Đa, Hà Nội", status: "active", maxCourse: "Khóa 2: Nền tảng", courses: ["Khóa 1: Foundation", "Khóa 2: Nền tảng"] },
    { id: "GV006", email: "diep.hn@skillup.edu.vn", pass: "Abc12345", role: "gv", name: "Hoàng Ngọc Diệp", phone: "0968452310", dob: "1999-12-03", gender: "Nữ", address: "Hoàng Mai, Hà Nội", status: "active", maxCourse: "Khóa 1: Foundation", courses: ["Khóa 1: Foundation"] },
    { id: "HV001", email: "an.nm@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Nguyễn Minh An", phone: "0365112244", dob: "2008-05-14", gender: "Nam", address: "Số 42 Chùa Bộc, Đống Đa, Hà Nội", parentName: "", parentEmail: "", status: "active", courses: [] },
    { id: "HV002", email: "chau.tb@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Trần Bảo Châu", phone: "0389223355", dob: "2012-09-20", gender: "Nữ", address: "Số 18 Thái Hà, Đống Đa, Hà Nội", parentName: "Trần Quốc Tuấn", parentEmail: "tuan.tq@gmail.com", status: "active", courses: [] },
    { id: "HV003", email: "dung.ld@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Lê Đức Dũng", phone: "0357334466", dob: "2007-11-02", gender: "Nam", address: "Ba Đình, Hà Nội", parentName: "", parentEmail: "", status: "active", courses: [] },
    { id: "HV004", email: "linh.pk@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Phạm Khánh Linh", phone: "0394445577", dob: "2009-02-11", gender: "Nữ", address: "Hai Bà Trưng, Hà Nội", parentName: "", parentEmail: "", status: "active", courses: [] },
    { id: "HV005", email: "ha.vt@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Võ Thanh Hà", phone: "0372556688", dob: "2011-07-15", gender: "Nữ", address: "Hoàng Mai, Hà Nội", parentName: "Võ Văn Hải", parentEmail: "hai.vv@gmail.com", status: "active", courses: [] },
    { id: "HV006", email: "huy.dq@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Đặng Quang Huy", phone: "0348667799", dob: "2006-10-08", gender: "Nam", address: "Cầu Giấy, Hà Nội", parentName: "", parentEmail: "", status: "active", courses: [] },
    { id: "HV007", email: "mai.bn@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Bùi Ngọc Mai", phone: "0336778800", dob: "2008-01-29", gender: "Nữ", address: "Tây Hồ, Hà Nội", parentName: "", parentEmail: "", status: "active", courses: [] },
    { id: "HV008", email: "khanh.hg@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Hoàng Gia Khánh", phone: "0325889911", dob: "2012-03-17", gender: "Nam", address: "Nam Từ Liêm, Hà Nội", parentName: "Hoàng Thị Lan", parentEmail: "lan.ht.ph@gmail.com", status: "active", courses: [] },
    { id: "HV009", email: "phuong.nt@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Nguyễn Thảo Phương", phone: "0382451122", dob: "2007-08-22", gender: "Nữ", address: "Thanh Xuân, Hà Nội", parentName: "", parentEmail: "", status: "active", courses: [] },
    { id: "HV010", email: "minh.tq@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Trịnh Quang Minh", phone: "0391774422", dob: "2011-11-30", gender: "Nam", address: "Cầu Giấy, Hà Nội", parentName: "Trịnh Văn Hùng", parentEmail: "hung.tv@gmail.com", status: "active", courses: [] },
    { id: "HV011", email: "nhi.dy@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Dương Yến Nhi", phone: "0354998811", dob: "2006-04-09", gender: "Nữ", address: "Đống Đa, Hà Nội", parentName: "", parentEmail: "", status: "active", courses: [] },
    { id: "HV012", email: "nam.vh@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Vũ Hoàng Nam", phone: "0379332211", dob: "2008-12-19", gender: "Nam", address: "Long Biên, Hà Nội", parentName: "", parentEmail: "", status: "active", courses: [] },
    { id: "HV013", email: "anh.ntv@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Nguyễn Thị Vân Anh", phone: "0384112233", dob: "2007-03-14", gender: "Nữ", address: "Đống Đa, Hà Nội", parentName: "", parentEmail: "", status: "active", courses: [] },
    { id: "HV014", email: "bao.tg@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Trần Gia Bảo", phone: "0392223344", dob: "2011-08-22", gender: "Nam", address: "Cầu Giấy, Hà Nội", parentName: "Trần Văn Minh", parentEmail: "minh.tv.ph@gmail.com", status: "active", courses: [] },
    { id: "HV015", email: "chi.lm@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Lê Mai Chi", phone: "0361334455", dob: "2008-10-05", gender: "Nữ", address: "Ba Đình, Hà Nội", parentName: "", parentEmail: "", status: "active", courses: [] },
    { id: "HV016", email: "dat.pt@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Phạm Tiến Đạt", phone: "0374445566", dob: "2006-07-19", gender: "Nam", address: "Thanh Xuân, Hà Nội", parentName: "", parentEmail: "", status: "active", courses: [] },
    { id: "HV017", email: "giang.nh@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Nguyễn Hương Giang", phone: "0358556677", dob: "2009-01-12", gender: "Nữ", address: "Hai Bà Trưng, Hà Nội", parentName: "", parentEmail: "", status: "active", courses: [] },
    { id: "HV018", email: "hieu.dm@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Đỗ Minh Hiếu", phone: "0386667788", dob: "2012-04-27", gender: "Nam", address: "Hoàng Mai, Hà Nội", parentName: "Đỗ Thị Hương", parentEmail: "huong.dt.ph@gmail.com", status: "active", courses: [] },
    { id: "HV019", email: "khue.vm@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Vũ Minh Khuê", phone: "0347778899", dob: "2007-11-30", gender: "Nữ", address: "Tây Hồ, Hà Nội", parentName: "", parentEmail: "", status: "active", courses: [] },
    { id: "HV020", email: "long.bh@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Bùi Hoàng Long", phone: "0395889900", dob: "2008-06-03", gender: "Nam", address: "Nam Từ Liêm, Hà Nội", parentName: "", parentEmail: "", status: "active", courses: [] },
    { id: "HV021", email: "my.ht@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Hoàng Trà My", phone: "0369990011", dob: "2011-12-16", gender: "Nữ", address: "Cầu Giấy, Hà Nội", parentName: "Hoàng Văn Dũng", parentEmail: "dung.hv.ph@gmail.com", status: "active", courses: [] },
    { id: "HV022", email: "ngoc.nb@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Nguyễn Bảo Ngọc", phone: "0371102233", dob: "2007-02-24", gender: "Nữ", address: "Đống Đa, Hà Nội", parentName: "", parentEmail: "", status: "active", courses: [] },
    { id: "HV023", email: "phong.td@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Trần Đức Phong", phone: "0383213344", dob: "2006-09-08", gender: "Nam", address: "Long Biên, Hà Nội", parentName: "", parentEmail: "", status: "active", courses: [] },
    { id: "HV024", email: "quynh.ln@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Lê Như Quỳnh", phone: "0352324455", dob: "2008-05-21", gender: "Nữ", address: "Thanh Xuân, Hà Nội", parentName: "", parentEmail: "", status: "active", courses: [] },
    { id: "HV025", email: "son.pt@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Phạm Thái Sơn", phone: "0396435566", dob: "2012-06-11", gender: "Nam", address: "Ba Đình, Hà Nội", parentName: "Phạm Quốc Cường", parentEmail: "cuong.pq.ph@gmail.com", status: "active", courses: [] },
    { id: "HV026", email: "tam.nm@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Nguyễn Minh Tâm", phone: "0364546677", dob: "2007-08-15", gender: "Nữ", address: "Hai Bà Trưng, Hà Nội", parentName: "", parentEmail: "", status: "active", courses: [] },
    { id: "HV027", email: "thao.dp@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Đặng Phương Thảo", phone: "0377657788", dob: "2009-04-02", gender: "Nữ", address: "Đống Đa, Hà Nội", parentName: "", parentEmail: "", status: "active", courses: [] },
    { id: "HV028", email: "tuan.va@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Vũ Anh Tuấn", phone: "0388768899", dob: "2006-12-28", gender: "Nam", address: "Cầu Giấy, Hà Nội", parentName: "", parentEmail: "", status: "active", courses: [] },
    { id: "HV029", email: "uyen.bt@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Bùi Thảo Uyên", phone: "0345879900", dob: "2008-09-10", gender: "Nữ", address: "Tây Hồ, Hà Nội", parentName: "", parentEmail: "", status: "active", courses: [] },
    { id: "HV030", email: "viet.hq@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Hoàng Quốc Việt", phone: "0359980011", dob: "2011-10-04", gender: "Nam", address: "Hoàng Mai, Hà Nội", parentName: "Hoàng Thị Hoa", parentEmail: "hoa.ht.ph@gmail.com", status: "active", courses: [] },
    { id: "HV031", email: "vy.nt@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Nguyễn Tường Vy", phone: "0367091122", dob: "2007-07-07", gender: "Nữ", address: "Thanh Xuân, Hà Nội", parentName: "", parentEmail: "", status: "active", courses: [] },
    { id: "HV032", email: "khanh.tn@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Trần Nam Khánh", phone: "0378102233", dob: "2008-03-19", gender: "Nam", address: "Đống Đa, Hà Nội", parentName: "", parentEmail: "", status: "active", courses: [] },
    { id: "HV033", email: "linh.dg@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Dương Gia Linh", phone: "0389213344", dob: "2009-05-25", gender: "Nữ", address: "Nam Từ Liêm, Hà Nội", parentName: "", parentEmail: "", status: "active", courses: [] },
    { id: "HV034", email: "hung.lm@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Lê Mạnh Hùng", phone: "0391324455", dob: "2006-11-13", gender: "Nam", address: "Long Biên, Hà Nội", parentName: "", parentEmail: "", status: "active", courses: [] },
    { id: "HV035", email: "anh.pm@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Phạm Minh Anh", phone: "0356435566", dob: "2012-01-29", gender: "Nữ", address: "Cầu Giấy, Hà Nội", parentName: "Phạm Văn Thắng", parentEmail: "thang.pv.ph@gmail.com", status: "active", courses: [] },
    { id: "HV036", email: "duc.nt@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Nguyễn Trọng Đức", phone: "0368546677", dob: "2007-06-17", gender: "Nam", address: "Ba Đình, Hà Nội", parentName: "", parentEmail: "", status: "active", courses: [] },
    { id: "COO001", email: "huong.tt@skillup.edu.vn", pass: "Abc12345", role: "coo", name: "Trần Thu Hương", phone: "0904001122", dob: "1986-06-10", gender: "Nữ", address: "Trụ sở chính SkillUp Academy", status: "active", courses: [] },
    { id: "SYSTEM", email: "system@skillup.edu.vn", pass: "", role: "system", name: "Hệ thống", phone: "", dob: "", gender: "", address: "", status: "active", courses: [] }
  ];

  // droppedAt: timestamp khi học viên ngừng học (BR11)
  var classes = [
    {
      id: "IELTS-65-K12",
      name: "IELTS Intensive 6.5 – K12",
      level: "Khóa 4: Tiền nâng cao",
      levelCode: "B2",
      courseId: "CRS-004",
      campus: "Cơ sở Chùa Bộc",
      schedule: "2–4–6",
      timeSlot: "18:30 – 20:30",
      room: "P302 – Cơ sở Chùa Bộc",
      startDate: "2026-11-23",
      endDate: "2027-03-08",
      totalSessions: 42,
      gvuId: "GVU001",
      staff: ["GV001", "GV002"],
      status: "active",
      ended: false,
      privateHolidays: [
        { id: "PHOL-001", date: "2026-11-27", startDate: "2026-11-27", endDate: "2026-11-27", reason: "Bảo trì hệ thống điện phòng P302", note: "", createdBy: "GVU001", createdAt: now - 10 * DAY_MS },
        { id: "PHOL-002", date: "2026-12-18", startDate: "2026-12-18", endDate: "2026-12-18", reason: "Giảng viên tham dự hội thảo chuyên môn IELTS", note: "", createdBy: "GVU001", createdAt: now - 2 * DAY_MS }
      ],
      students: [
        { id: "HV001", droppedAt: null },
        { id: "HV002", droppedAt: null },
        { id: "HV003", droppedAt: null },
        { id: "HV004", droppedAt: now - 8 * DAY_MS }, // Ngừng học sau Buổi 2 (BR11)
        { id: "HV005", droppedAt: null },
        { id: "HV008", droppedAt: null },
        { id: "HV028", droppedAt: null },
        { id: "HV029", droppedAt: null },
        { id: "HV030", droppedAt: null },
        { id: "HV031", droppedAt: null },
        { id: "HV032", droppedAt: null },
        { id: "HV033", droppedAt: null },
        { id: "HV034", droppedAt: null }
      ]
    },
    {
      id: "PRE-IELTS-K08",
      name: "Pre-IELTS 5.0 – K08",
      level: "Khóa 3: Trung cấp",
      levelCode: "B1",
      courseId: "CRS-003",
      campus: "Cơ sở Chùa Bộc",
      schedule: "3–5–7",
      timeSlot: "19:00 – 21:00",
      room: "P204 – Cơ sở Chùa Bộc",
      startDate: "2026-11-24",
      endDate: "2027-02-23",
      totalSessions: 36,
      gvuId: "GVU001",
      staff: ["GV001"], // Chỉ GV001 phụ trách (test BR06)
      status: "active",
      ended: false,
      privateHolidays: [],
      students: [
        { id: "HV001", droppedAt: null },
        { id: "HV006", droppedAt: null },
        { id: "HV007", droppedAt: null },
        { id: "HV013", droppedAt: null },
        { id: "HV014", droppedAt: null },
        { id: "HV015", droppedAt: null },
        { id: "HV016", droppedAt: null },
        { id: "HV017", droppedAt: null },
        { id: "HV018", droppedAt: null },
        { id: "HV019", droppedAt: null },
        { id: "HV020", droppedAt: null }
      ]
    },
    {
      id: "FOUND-K05",
      name: "IELTS Foundation – K05",
      level: "Khóa 1: Foundation",
      levelCode: "A1",
      courseId: "CRS-001",
      campus: "Cơ sở Chùa Bộc",
      schedule: "3–5–7",
      timeSlot: "18:00 – 20:00",
      room: "P105 – Cơ sở Chùa Bộc",
      startDate: "2026-11-26",
      endDate: "2027-02-11",
      totalSessions: 30,
      gvuId: "GVU002",
      staff: ["GV002"], // Chỉ GV002 phụ trách (test BR06)
      status: "active",
      ended: false,
      privateHolidays: [],
      students: [
        { id: "HV003", droppedAt: null },
        { id: "HV005", droppedAt: null },
        { id: "HV006", droppedAt: null },
        { id: "HV008", droppedAt: null },
        { id: "HV010", droppedAt: null },
        { id: "HV025", droppedAt: null },
        { id: "HV026", droppedAt: null },
        { id: "HV027", droppedAt: null },
        { id: "HV028", droppedAt: null },
        { id: "HV029", droppedAt: null },
        { id: "HV030", droppedAt: null },
        { id: "HV031", droppedAt: null },
        { id: "HV032", droppedAt: null },
        { id: "HV033", droppedAt: null },
        { id: "HV034", droppedAt: null }
      ]
    },
    {
      id: "FOUND-K02",
      name: "IELTS Foundation – K02",
      level: "Khóa 1: Foundation",
      levelCode: "A1",
      courseId: "CRS-001",
      campus: "Cơ sở Chùa Bộc",
      schedule: "2–4–6",
      timeSlot: "18:30 – 20:30",
      room: "P201 – Cơ sở Chùa Bộc",
      startDate: "2026-09-07",
      endDate: "2026-11-20",
      totalSessions: 30,
      gvuId: "GVU002",
      staff: ["GV001", "GV002"],
      status: "ended",
      ended: true, // Lớp đã kết thúc (test BR09)
      privateHolidays: [],
      students: [
        { id: "HV001", droppedAt: null },
        { id: "HV002", droppedAt: null },
        { id: "HV007", droppedAt: null },
        { id: "HV013", droppedAt: null },
        { id: "HV014", droppedAt: null },
        { id: "HV015", droppedAt: null },
        { id: "HV016", droppedAt: null },
        { id: "HV017", droppedAt: null },
        { id: "HV018", droppedAt: null },
        { id: "HV019", droppedAt: null },
        { id: "HV020", droppedAt: null },
        { id: "HV021", droppedAt: null }
      ]
    },
    {
      id: "NENTANG-K10",
      name: "IELTS Nền tảng 4.5 – K10",
      level: "Khóa 2: Nền tảng",
      levelCode: "A2",
      courseId: "CRS-002",
      campus: "Cơ sở Chùa Bộc",
      schedule: "2–4–6",
      timeSlot: "19:00 – 21:00",
      room: "P206 – Cơ sở Chùa Bộc",
      startDate: "2026-11-25",
      endDate: "2027-02-10",
      totalSessions: 30,
      gvuId: "GVU003",
      staff: ["GV004", "GV005"],
      status: "active",
      ended: false,
      privateHolidays: [],
      students: [
        { id: "HV009", droppedAt: null },
        { id: "HV010", droppedAt: null },
        { id: "HV011", droppedAt: null },
        { id: "HV012", droppedAt: null },
        { id: "HV021", droppedAt: null },
        { id: "HV022", droppedAt: null },
        { id: "HV023", droppedAt: null },
        { id: "HV024", droppedAt: null },
        { id: "HV025", droppedAt: null },
        { id: "HV026", droppedAt: null },
        { id: "HV027", droppedAt: null },
        { id: "HV028", droppedAt: null },
        { id: "HV029", droppedAt: null },
        { id: "HV030", droppedAt: null }
      ]
    },
    {
      id: "B1-SK006-161226-170227",
      name: "Pre-IELTS 5.0 – K14",
      level: "Khóa 3: Trung cấp",
      levelCode: "B1",
      courseId: "CRS-003",
      campus: "Cơ sở Chùa Bộc",
      schedule: "2–4–6",
      timeSlot: "18:30 – 20:30",
      room: "P205 – Cơ sở Chùa Bộc",
      startDate: "2026-12-16",
      endDate: "2027-03-22",
      totalSessions: 36,
      gvuId: "GVU001",
      staff: ["GV004"],
      status: "draft",
      ended: false,
      privateHolidays: [],
      students: []
    },
    {
      id: "B2-SK007-221226-230227",
      name: "IELTS Intensive 6.5 – K15",
      level: "Khóa 4: Tiền nâng cao",
      levelCode: "B2",
      courseId: "CRS-004",
      campus: "Cơ sở Chùa Bộc",
      schedule: "3–5–7",
      timeSlot: "18:00 – 20:00",
      room: "P304 – Cơ sở Chùa Bộc",
      startDate: "2026-12-22",
      endDate: "2027-04-06",
      totalSessions: 42,
      gvuId: "GVU001",
      staff: ["GV002"],
      status: "waiting",
      ended: false,
      privateHolidays: [],
      students: [
        { id: "HV013", droppedAt: null }, { id: "HV014", droppedAt: null },
        { id: "HV015", droppedAt: null }, { id: "HV016", droppedAt: null },
        { id: "HV017", droppedAt: null }, { id: "HV018", droppedAt: null },
        { id: "HV019", droppedAt: null }, { id: "HV020", droppedAt: null },
        { id: "HV021", droppedAt: null }, { id: "HV022", droppedAt: null },
        { id: "HV023", droppedAt: null }, { id: "HV024", droppedAt: null }
      ]
    },
    {
      id: "B2-SK008-211226-220227",
      name: "IELTS Intensive 6.5 – K16",
      level: "Khóa 4: Tiền nâng cao",
      levelCode: "B2",
      courseId: "CRS-004",
      campus: "Cơ sở Cầu Giấy",
      schedule: "2–4–6",
      timeSlot: "18:30 – 20:30",
      room: "P306 – Cơ sở Cầu Giấy",
      startDate: "2026-12-21",
      endDate: "2027-04-07",
      totalSessions: 42,
      gvuId: "GVU002",
      staff: ["GV002"],
      status: "waiting",
      ended: false,
      privateHolidays: [],
      students: [
        { id: "HV013", droppedAt: null }, { id: "HV014", droppedAt: null },
        { id: "HV015", droppedAt: null }, { id: "HV016", droppedAt: null },
        { id: "HV017", droppedAt: null }, { id: "HV018", droppedAt: null },
        { id: "HV019", droppedAt: null }, { id: "HV020", droppedAt: null },
        { id: "HV021", droppedAt: null }, { id: "HV022", droppedAt: null },
        { id: "HV023", droppedAt: null }, { id: "HV024", droppedAt: null },
        { id: "HV025", droppedAt: null }, { id: "HV026", droppedAt: null },
        { id: "HV027", droppedAt: null }
      ]
    },
    {
      id: "B2-SK009-261226-270227",
      name: "IELTS Intensive 6.5 – K17",
      level: "Khóa 4: Tiền nâng cao",
      levelCode: "B2",
      courseId: "CRS-004",
      campus: "Cơ sở Cầu Giấy",
      schedule: "T7–CN",
      timeSlot: "08:30 – 10:30",
      room: "P301 – Cơ sở Cầu Giấy",
      startDate: "2026-12-26",
      endDate: "2027-05-30",
      totalSessions: 42,
      gvuId: "GVU003",
      staff: ["GV001"],
      status: "waiting",
      ended: false,
      privateHolidays: [],
      students: [
        { id: "HV013", droppedAt: null }, { id: "HV014", droppedAt: null },
        { id: "HV015", droppedAt: null }, { id: "HV016", droppedAt: null },
        { id: "HV017", droppedAt: null }, { id: "HV018", droppedAt: null },
        { id: "HV019", droppedAt: null }, { id: "HV020", droppedAt: null },
        { id: "HV021", droppedAt: null }, { id: "HV022", droppedAt: null },
        { id: "HV023", droppedAt: null }, { id: "HV024", droppedAt: null },
        { id: "HV025", droppedAt: null }, { id: "HV026", droppedAt: null },
        { id: "HV027", droppedAt: null }, { id: "HV028", droppedAt: null },
        { id: "HV029", droppedAt: null }
      ]
    },
    {
      id: "B1-SK010-201226-210327",
      name: "Pre-IELTS 5.0 – K15",
      level: "Khóa 3: Trung cấp",
      levelCode: "B1",
      courseId: "CRS-003",
      campus: "Cơ sở Chùa Bộc",
      schedule: "T7–CN",
      timeSlot: "14:00 – 16:00",
      room: "P202 – Cơ sở Chùa Bộc",
      startDate: "2026-12-20",
      endDate: "2027-05-02",
      totalSessions: 36,
      gvuId: "GVU001",
      staff: ["GV004"],
      status: "waiting",
      ended: false,
      privateHolidays: [],
      students: [
        { id: "HV001", droppedAt: null, isRetake: true },
        { id: "HV013", droppedAt: null }, { id: "HV014", droppedAt: null },
        { id: "HV015", droppedAt: null }, { id: "HV016", droppedAt: null },
        { id: "HV017", droppedAt: null }, { id: "HV018", droppedAt: null },
        { id: "HV019", droppedAt: null }, { id: "HV020", droppedAt: null },
        { id: "HV021", droppedAt: null }, { id: "HV022", droppedAt: null }
      ]
    },
    {
      id: "B1-SK011-261226-280327",
      name: "Pre-IELTS 5.0 – K16",
      level: "Khóa 3: Trung cấp",
      levelCode: "B1",
      courseId: "CRS-003",
      campus: "Cơ sở Cầu Giấy",
      schedule: "T7–CN",
      timeSlot: "08:30 – 10:30",
      room: "P208 – Cơ sở Cầu Giấy",
      startDate: "2026-12-26",
      endDate: "2027-05-09",
      totalSessions: 36,
      gvuId: "GVU002",
      staff: ["GV004"],
      status: "waiting",
      ended: false,
      privateHolidays: [],
      students: [
        { id: "HV015", droppedAt: null }, { id: "HV016", droppedAt: null },
        { id: "HV017", droppedAt: null }, { id: "HV018", droppedAt: null },
        { id: "HV019", droppedAt: null }, { id: "HV020", droppedAt: null },
        { id: "HV021", droppedAt: null }, { id: "HV022", droppedAt: null },
        { id: "HV023", droppedAt: null }, { id: "HV024", droppedAt: null },
        { id: "HV025", droppedAt: null }, { id: "HV026", droppedAt: null },
        { id: "HV027", droppedAt: null }, { id: "HV028", droppedAt: null }
      ]
    }
  ];

  function isStudentActiveAt(stuObj, ts) {
    return !stuObj.droppedAt || ts <= stuObj.droppedAt;
  }

  function buildSession(clsObj, cfg) {
    var ts = cfg.offsetDays === 0 ? (now - 15 * 60000) : (now + cfg.offsetDays * DAY_MS);
    var s = {
      id: clsObj.id + "-B" + cfg.no,
      classId: clsObj.id,
      no: cfg.no,
      topic: cfg.topic,
      startTime: ts,
      status: cfg.status, // "saved" | "pending" | "cancelled"
      cancelReason: cfg.cancelReason || "",
      codes: {},
      results: {}, // { HV001: "P" | "A" }
      savedAt: cfg.status === "saved" ? (ts + 2 * HOUR_MS) : null,
      savedBy: cfg.status === "saved" ? (cfg.savedBy || clsObj.staff[0]) : null,
      version: cfg.version || 1,
      auditLogs: cfg.auditLogs || []
    };

    if (cfg.status !== "cancelled") {
      clsObj.students.forEach(function (stu) {
        if (isStudentActiveAt(stu, ts)) {
          s.codes[stu.id] = (cfg.fixedCodes && cfg.fixedCodes[stu.id]) ? cfg.fixedCodes[stu.id] : genCode(usedCodes);
          usedCodes[s.codes[stu.id]] = true;
          if (cfg.status === "saved") {
            s.results[stu.id] = (cfg.results && cfg.results[stu.id]) ? cfg.results[stu.id] : "P";
          }
        }
      });
    }
    return s;
  }

  var sessions = [];

  // Lớp 1: IELTS-65-K12
  var c1 = classes[0];
  sessions.push(buildSession(c1, {
    no: 1,
    offsetDays: -11,
    topic: "Writing Task 1 – Dynamic Charts & Trends",
    status: "saved",
    savedBy: "GV001",
    fixedCodes: { HV001: "EX91K2" }, // Mã đã hết hạn > 7 ngày (test BR10/BR14)
    results: { HV001: "P", HV002: "A", HV003: "P", HV004: "P", HV005: "P", HV008: "P" }
  }));

  sessions.push(buildSession(c1, {
    no: 2,
    offsetDays: -9,
    topic: "Reading – True / False / Not Given",
    status: "saved",
    savedBy: "GV002",
    version: 2,
    results: { HV001: "P", HV002: "P", HV003: "P", HV004: "A", HV005: "P", HV008: "P" },
    auditLogs: [
      {
        id: "LOG-INIT-1",
        studentId: "HV003",
        from: "A",
        to: "P",
        reason: "Học viên vào lớp muộn 10 phút sau khi gọi tên, đã nhận phiếu mã trực tiếp từ nhân sự lớp.",
        by: "GV002",
        at: now - 9 * DAY_MS + 3 * HOUR_MS
      }
    ]
  }));

  sessions.push(buildSession(c1, {
    no: 3,
    offsetDays: -4,
    topic: "Listening – Section 3 & 4 Practice",
    status: "saved",
    savedBy: "GV002",
    results: { HV001: "P", HV002: "P", HV003: "P", HV005: "P", HV008: "P" } // Buổi 3 được dời từ ngày nghỉ 29/11 sang buổi học tiếp theo
  }));

  sessions.push(buildSession(c1, {
    no: 4,
    offsetDays: -2,
    topic: "Speaking Part 2 – Cue Card Structuring",
    status: "saved",
    savedBy: "GV001",
    fixedCodes: { HV001: "SK26A8", HV002: "CH74M9" }, // Mã còn hạn 5 ngày (test BR10/BR14)
    results: { HV001: "A", HV002: "A", HV003: "P", HV005: "P", HV008: "P" } // HV004 đã ngừng học
  }));

  sessions.push(buildSession(c1, {
    no: 5,
    offsetDays: 0,
    topic: "Writing Task 2 – Opinion & Discussion Essays",
    status: "pending" // Cần điểm danh (hôm nay, đã đến giờ bắt đầu)
  }));

  sessions.push(buildSession(c1, {
    no: 6,
    offsetDays: 2,
    topic: "Reading – Matching Headings & Summary",
    status: "pending" // Buổi học sắp tới
  }));

  sessions.push(buildSession(c1, {
    no: 7,
    offsetDays: 4,
    topic: "Listening – Map Labelling & Multiple Choice",
    status: "pending" // Buổi học sắp tới
  }));

  // Lớp 2: PRE-IELTS-K08
  var c2 = classes[1];
  sessions.push(buildSession(c2, {
    no: 1,
    offsetDays: -5,
    topic: "Grammar Foundation – Complex Sentences",
    status: "saved",
    savedBy: "GV001",
    fixedCodes: { HV001: "PR58D4" },
    results: { HV001: "P", HV006: "P", HV007: "A" }
  }));
  sessions.push(buildSession(c2, {
    no: 2,
    offsetDays: -1,
    topic: "Pronunciation & Connected Speech",
    status: "pending" // Cần điểm danh (đã qua giờ bắt đầu hôm qua, chưa lưu)
  }));
  sessions.push(buildSession(c2, {
    no: 3,
    offsetDays: 1,
    topic: "Reading Skimming & Scanning Drills",
    status: "pending"
  }));

  // Lớp 3: FOUND-K05 (Chỉ GV002 phụ trách)
  var c3 = classes[2];
  sessions.push(buildSession(c3, {
    no: 1,
    offsetDays: -4,
    topic: "Vocabulary – Academic Collocations",
    status: "saved",
    savedBy: "GV002",
    results: { HV003: "P", HV005: "A", HV006: "P", HV008: "P" }
  }));
  sessions.push(buildSession(c3, {
    no: 2,
    offsetDays: 0,
    topic: "Speaking Part 1 – Everyday Topics",
    status: "pending"
  }));
  sessions.push(buildSession(c3, {
    no: 3,
    offsetDays: 2,
    topic: "Listening Note Completion",
    status: "pending"
  }));

  // Lớp 4: FOUND-K02 (Đã kết thúc)
  var c4 = classes[3];
  sessions.push(buildSession(c4, {
    no: 1, offsetDays: -44, topic: "Orientation & Diagnostic Assessment", status: "saved", savedBy: "GV001",
    results: { HV001: "P", HV002: "P", HV007: "P" }
  }));
  sessions.push(buildSession(c4, {
    no: 2, offsetDays: -42, topic: "Core Tenses & Sentence Structure", status: "saved", savedBy: "GV001",
    results: { HV001: "P", HV002: "P", HV007: "A" }
  }));
  sessions.push(buildSession(c4, {
    no: 3, offsetDays: -39, topic: "Listening & Reading Basics", status: "saved", savedBy: "TG001",
    results: { HV001: "A", HV002: "P", HV007: "P" }
  }));
  sessions.push(buildSession(c4, {
    no: 4, offsetDays: -37, topic: "End-of-Course Review & Wrap-up", status: "saved", savedBy: "GV001",
    results: { HV001: "P", HV002: "P", HV007: "P" }
  }));

  var notifications = [
    /* --- Học viên (HV001) --- */
    {
      id: "NT-HV-1",
      to: "HV001",
      category: "retake",
      type: "ok",
      title: "Mở đợt Đăng ký học lại (DOT-DK-001)",
      body: "Trung tâm đã mở đợt Đăng ký học lại từ 03/12/2026 đến 06/12/2026. Vui lòng truy cập mục Đăng ký học lại để chọn lớp phù hợp cùng trình độ.",
      at: now - 3 * HOUR_MS,
      read: false
    },
    {
      id: "NT-HV-2",
      to: "HV001",
      category: "schedule",
      type: "warn",
      title: "Điều chỉnh lịch học (Ngày nghỉ riêng) – IELTS Intensive 6.5 – K12",
      body: "Lớp nghỉ ngày 18/12/2026 (Giảng viên tham dự hội thảo chuyên môn IELTS). Buổi học được tự động dời sang lịch kế tiếp và đã đồng bộ điểm danh.",
      at: now - 1 * DAY_MS + 4 * HOUR_MS,
      read: false
    },
    {
      id: "NT-HV-3",
      to: "HV001",
      category: "schedule",
      type: "warn",
      title: "Điều chỉnh lịch học (Ngày nghỉ chung) – Nghỉ Tết Nguyên đán 2027",
      body: "Toàn trung tâm nghỉ Tết từ 15/02/2027 đến 21/02/2027 (7 ngày). Lịch học các buổi chưa diễn ra và ngày kết thúc dự kiến của lớp IELTS Intensive 6.5 – K12 đã được cập nhật.",
      at: now - 2 * DAY_MS + 5 * HOUR_MS,
      read: false
    },
    {
      id: "NT-HV-4",
      to: "HV001",
      category: "retake",
      type: "ok",
      title: "Xác nhận đăng ký lớp học lại – Pre-IELTS 5.0 – K15",
      body: "Bạn đã đăng ký thành công vào lớp học lại Pre-IELTS 5.0 – K15 (Thứ 7–CN · 14:00 – 16:00, khai giảng 20/12/2026).",
      at: now - 2 * DAY_MS + 3 * HOUR_MS,
      read: true
    },
    {
      id: "NT-1",
      to: "HV001",
      category: "attendance",
      type: "info",
      title: "Kết quả điểm danh – IELTS Intensive 6.5 – K12 (Buổi 4)",
      body: "Bạn được ghi nhận trạng thái Vắng tại Buổi 4 (Speaking Part 2 – Cue Card Structuring).",
      at: now - 2 * DAY_MS + 2 * HOUR_MS,
      read: true
    },
    /* --- Giáo vụ thường (GVU001) --- */
    {
      id: "NT-GVU-1",
      to: "GVU001",
      category: "class",
      type: "ok",
      title: "Phân công phụ trách lớp mới – IELTS Intensive 6.5 – K15",
      body: "Giáo vụ trưởng Lê Minh Trang đã phân công bạn làm Giáo vụ phụ trách lớp IELTS Intensive 6.5 – K15 (B2-SK007-221226-230227 · Khai giảng 22/12/2026 · 12/17 HV).",
      at: now - 2 * HOUR_MS,
      read: false
    },
    {
      id: "NT-GVU-2",
      to: "GVU001",
      category: "schedule",
      type: "warn",
      title: "Điều chỉnh lịch học (Ngày nghỉ chung) – Nghỉ Tết Nguyên đán 2027",
      body: "Ngày nghỉ chung 15/02/2027 → 21/02/2027 đã tự động dời lịch các buổi chưa diễn ra và đồng bộ điểm danh cho lớp IELTS Intensive 6.5 – K12 và Pre-IELTS 5.0 – K08.",
      at: now - 1 * DAY_MS + 3 * HOUR_MS,
      read: false
    },
    {
      id: "NT-GVU-3",
      to: "GVU001",
      category: "class",
      type: "info",
      title: "Học viên ngừng học – IELTS Intensive 6.5 – K12",
      body: "Học viên Phạm Khánh Linh (HV004) đã được cập nhật trạng thái Ngừng học (sĩ số còn 12/17 HV). Email xác nhận đã được gửi tới học viên.",
      at: now - 3 * DAY_MS,
      read: true
    },
    {
      id: "NT-GVU-4",
      to: "GVU001",
      category: "class",
      type: "info",
      title: "Thay đổi phân công Nhân sự lớp – IELTS Intensive 6.5 – K12",
      body: "Giáo vụ trưởng đã cập nhật Nhân sự lớp phụ trách và cấp quyền truy cập danh sách lớp, điểm danh, BTVN cho nhân sự mới.",
      at: now - 5 * DAY_MS,
      read: true
    },
    {
      id: "NT-GVU-0",
      to: "GVU001",
      category: "class",
      type: "warn",
      title: "Nhắc khẩn cấp: Khiếu nại KN-2026-008 đã quá hạn 2 ngày",
      body: "Hồ sơ KN-2026-008 (Đề nghị cấp lại tài khoản thư viện trực tuyến IELTS bổ sung – lớp IELTS Intensive 6.5 – K12) đã quá thời hạn xử lý quy định và được báo vượt cấp lên Giáo vụ trưởng.",
      at: now - 4 * HOUR_MS,
      read: false
    },
    /* --- Nhân sự lớp (GV001) --- */
    {
      id: "NT-NSL-0",
      to: "GV001",
      category: "class",
      type: "warn",
      title: "Nhắc khẩn cấp: Khiếu nại KN-2026-007 đã quá hạn 2 ngày",
      body: "Khiếu nại Điểm thi KN-2026-007 (Placement Test đầu khóa – Trần Bảo Châu) đã quá hạn xử lý quy định và được báo vượt cấp lên Giáo vụ trưởng. Vui lòng hoàn tất xử lý ngay.",
      at: now - 5 * HOUR_MS,
      read: false
    },
    {
      id: "NT-NSL-1",
      to: "GV001",
      category: "class",
      type: "ok",
      title: "Phân công giảng dạy lớp mới – IELTS Intensive 6.5 – K17",
      body: "Bạn vừa được phân công làm Nhân sự lớp phụ trách lớp IELTS Intensive 6.5 – K17 (B2-SK009-261226-270227 · Thứ 7–CN · 08:30 – 10:30 · 17/17 HV).",
      at: now - 4 * HOUR_MS,
      read: false
    },
    {
      id: "NT-NSL-2",
      to: "GV001",
      category: "schedule",
      type: "warn",
      title: "Điều chỉnh lịch học (Ngày nghỉ riêng) – IELTS Intensive 6.5 – K12",
      body: "Giáo vụ Đặng Phương Nam đã thêm ngày nghỉ riêng 18/12/2026 (Giảng viên tham dự hội thảo chuyên môn IELTS). Lịch học và danh sách buổi điểm danh đã tự động cập nhật.",
      at: now - 1 * DAY_MS + 4 * HOUR_MS,
      read: false
    },
    {
      id: "NT-NSL-3",
      to: "GV001",
      category: "schedule",
      type: "warn",
      title: "Điều chỉnh lịch học (Ngày nghỉ chung) – Nghỉ Tết Nguyên đán 2027",
      body: "Lịch nghỉ chung 15/02/2027 → 21/02/2027 đã tự động đẩy lịch các buổi học của lớp IELTS Intensive 6.5 – K12 và Pre-IELTS 5.0 – K08.",
      at: now - 2 * DAY_MS + 5 * HOUR_MS,
      read: false
    },
    {
      id: "NT-NSL-4",
      to: "GV001",
      category: "class",
      type: "info",
      title: "Cập nhật sĩ số lớp – IELTS Intensive 6.5 – K12",
      body: "Học viên Phạm Khánh Linh (HV004) chuyển trạng thái Ngừng học (bảo toàn lịch sử điểm danh các buổi trước đó). Sĩ số hiện tại: 12/17 HV.",
      at: now - 3 * DAY_MS,
      read: true
    },
    /* --- Giáo vụ trưởng (GVT001) --- */
    {
      id: "NT-GVT-0",
      to: "GVT001",
      category: "class",
      type: "warn",
      title: "Cảnh báo vượt cấp: 2 khiếu nại đã quá hạn xử lý 2 ngày",
      body: "Hồ sơ KN-2026-007 (Nhân sự lớp phụ trách – quá hạn 7 giờ) và KN-2026-008 (Giáo vụ phụ trách – quá hạn 5 giờ) đã vượt hạn xử lý quy định. Vui lòng đôn đốc bộ phận liên quan giải quyết ngay.",
      at: now - 4 * HOUR_MS,
      read: false
    },
    {
      id: "NT-GVT-1",
      to: "GVT001",
      category: "class",
      type: "warn",
      title: "Cảnh báo gửi email kích hoạt thất bại – IELTS Intensive 6.5 – K15",
      body: "Có 1 trường hợp gửi email kích hoạt tài khoản thất bại (HV018) và 3 tài khoản chưa kích hoạt. Vui lòng kiểm tra tab Kích hoạt tài khoản để gửi lại hoặc tải DS chuyển CSKH.",
      at: now - 1 * HOUR_MS,
      read: false
    },
    {
      id: "NT-GVT-2",
      to: "GVT001",
      category: "class",
      type: "ok",
      title: "Lớp mới sẵn sàng khai giảng – IELTS Intensive 6.5 – K15",
      body: "Lớp B2-SK007-221226-230227 đã hoàn tất nhập 12/17 học viên, chuyển sang trạng thái Chờ khai giảng và đồng bộ sang Điểm danh & BTVN.",
      at: now - 6 * HOUR_MS,
      read: false
    },
    {
      id: "NT-GVT-3",
      to: "GVT001",
      category: "schedule",
      type: "info",
      title: "Đồng bộ lịch nghỉ chung toàn trung tâm – Nghỉ Tết Nguyên đán 2027",
      body: "Đã tự động điều chỉnh lịch học chưa diễn ra và gửi thông báo tới Giáo vụ phụ trách, Nhân sự lớp và toàn bộ học viên của các lớp bị ảnh hưởng.",
      at: now - 2 * DAY_MS,
      read: false
    },
    {
      id: "NT-GVT-4",
      to: "GVT001",
      category: "retake",
      type: "ok",
      title: "Đã mở đợt Đăng ký học lại (DOT-DK-001)",
      body: "Đợt đăng ký học lại từ 03/12/2026 đến 06/12/2026 đã mở và gửi thông báo tới danh sách học viên không đạt đầu ra đủ điều kiện.",
      at: now - 3 * DAY_MS,
      read: true
    },
    /* --- Các HV khác --- */
    {
      id: "NT-2",
      to: "HV002",
      category: "attendance",
      type: "warn",
      title: "Cảnh báo số buổi vắng – IELTS Intensive 6.5 – K12",
      body: "Bạn đã đạt 2 buổi Vắng tại lớp IELTS Intensive 6.5 – K12 (Buổi 1 và Buổi 4). Vui lòng chú ý chuyên cần để bảo đảm điều kiện cam kết đầu ra tại SkillUp Academy.",
      at: now - 2 * DAY_MS + 2 * HOUR_MS + 5000,
      read: false
    },
    {
      id: "NT-3",
      to: "HV003",
      category: "attendance",
      type: "info",
      title: "Điều chỉnh điểm danh – IELTS Intensive 6.5 – K12 (Buổi 2)",
      body: "Kết quả điểm danh Buổi 2 của bạn đã được Nhân sự lớp Phạm Gia Huy điều chỉnh từ Vắng sang Có mặt.",
      at: now - 9 * DAY_MS + 3 * HOUR_MS,
      read: true
    }
  ];

  var exams = [
    {
      id: "EX-K12-01",
      classId: "IELTS-65-K12",
      name: "Placement Test đầu khóa",
      examDate: now - 13 * DAY_MS,
      publishedAt: now - 12 * DAY_MS,
      scores: { HV001: "5.5", HV002: "5.5", HV003: "6.0", HV005: "5.5", HV008: "5.5" }
    },
    {
      id: "EX-K12-02",
      classId: "IELTS-65-K12",
      name: "Mini Test Writing Task 1 & 2",
      examDate: now - 4 * DAY_MS,
      publishedAt: now - 3 * DAY_MS,
      scores: { HV001: "6.0", HV002: "5.5", HV003: "6.5", HV005: "6.0", HV008: "6.0" }
    },
    {
      id: "EX-K12-03",
      classId: "IELTS-65-K12",
      name: "Speaking Mock Test – Giữa kỳ",
      examDate: now - 2 * DAY_MS,
      publishedAt: now - 1 * DAY_MS,
      scores: { HV001: "6.5", HV002: "6.0", HV003: "7.0", HV005: "6.5", HV008: "6.0" }
    },
    {
      id: "EX-K08-01",
      classId: "PRE-IELTS-K08",
      name: "Kiểm tra Ngữ pháp & Từ vựng Unit 1–3",
      examDate: now - 3 * DAY_MS,
      publishedAt: now - 2 * DAY_MS,
      scores: { HV001: "7.5", HV006: "7.0", HV007: "6.5" }
    },
    {
      id: "EX-K05-01",
      classId: "FOUND-K05",
      name: "Listening & Vocabulary Progress Test",
      examDate: now - 2 * DAY_MS,
      publishedAt: now - 1 * DAY_MS,
      scores: { HV003: "7.0", HV005: "6.5", HV006: "7.0", HV008: "6.5" }
    }
  ];

  var complaints = [
    {
      code: "KN-2026-001",
      studentId: "HV001",
      classId: "IELTS-65-K12",
      className: "IELTS Intensive 6.5 – K12",
      type: "attendance",
      sessionId: "IELTS-65-K12-B2",
      sessionNo: 2,
      sessionTopic: "Reading – True / False / Not Given",
      sessionDate: now - 9 * DAY_MS,
      attendanceCode: "RD28M5",
      detail: "Em muốn kiểm tra lại trạng thái điểm danh Buổi 2 do cuối buổi có trao đổi bài với trợ giảng.",
      attachments: [],
      status: "Đã xử lý",
      assigneeRole: "system",
      createdAt: now - 8 * DAY_MS,
      dueAt: now - 8 * DAY_MS,
      handledBy: "SYSTEM",
      handledAt: now - 8 * DAY_MS + 15000,
      resultOutcome: "Kết quả điểm danh đã chính xác (Có mặt)",
      responseText: "Hệ thống đã đối chiếu mã định danh hợp lệ. Trạng thái điểm danh của học viên tại Buổi 2 hiện đã được ghi nhận là Có mặt và được giữ nguyên."
    },
    {
      code: "KN-2026-002",
      studentId: "HV001",
      classId: "IELTS-65-K12",
      className: "IELTS Intensive 6.5 – K12",
      type: "exam",
      examId: "EX-K12-02",
      examName: "Mini Test Writing Task 1 & 2",
      examScore: "6.0",
      examPublishedAt: now - 3 * DAY_MS,
      detail: "Em nhận thấy điểm tiêu chí Task Achievement ở phiếu chấm tay là 6.5 nhưng điểm tổng hợp hiển thị trên hệ thống là 6.0. Nhờ thầy/cô kiểm tra và đối soát lại giúp em.",
      attachments: [
        { name: "phieu-cham-writing-task1.jpg", size: "420 KB" }
      ],
      status: "Chờ xử lý",
      assigneeRole: "staff",
      createdAt: now - 10 * HOUR_MS,
      dueAt: now - 10 * HOUR_MS + 2 * DAY_MS,
      handledBy: null,
      handledAt: null,
      resultOutcome: "",
      responseText: ""
    },
    {
      code: "KN-2026-003",
      studentId: "HV001",
      classId: "IELTS-65-K12",
      className: "IELTS Intensive 6.5 – K12",
      type: "other",
      title: "Đề nghị kiểm tra âm thanh loa tại phòng học P302",
      detail: "Trong buổi luyện nghe gần nhất, loa góc trái phòng P302 bị rè nhẹ khiến các bạn ngồi dãy cuối nghe hơi khó. Mong trung tâm hỗ trợ kiểm tra trước buổi học tới.",
      attachments: [],
      status: "Đã xử lý",
      assigneeRole: "gvu",
      createdAt: now - 5 * DAY_MS,
      dueAt: now - 3 * DAY_MS,
      handledBy: "GVU001",
      handledAt: now - 4 * DAY_MS + 3 * HOUR_MS,
      resultOutcome: "Đã tiếp nhận và khắc phục thiết bị",
      responseText: "Cảm ơn bạn đã phản ánh. Bộ phận Giáo vụ đã phối hợp với kỹ thuật cơ sở Chùa Bộc thay dây tín hiệu và kiểm tra lại hệ thống loa phòng P302, đảm bảo chất lượng âm thanh ổn định cho buổi học tiếp theo."
    },
    {
      code: "KN-2026-004",
      studentId: "HV002",
      classId: "IELTS-65-K12",
      className: "IELTS Intensive 6.5 – K12",
      type: "exam",
      examId: "EX-K12-03",
      examName: "Speaking Mock Test – Giữa kỳ",
      examScore: "6.0",
      examPublishedAt: now - 1 * DAY_MS,
      detail: "Em nhờ giảng viên xem lại phần nhận xét Fluency và điểm tổng Speaking Mock Test giữa kỳ, vì hôm thi em có bổ sung phần Part 3 đầy đủ nhưng bảng điểm ghi thiếu nhận xét Part 3.",
      attachments: [
        { name: "bang-diem-speaking-giua-ky.pdf", size: "285 KB" }
      ],
      status: "Chờ xử lý",
      assigneeRole: "staff",
      createdAt: now - 6 * HOUR_MS,
      dueAt: now - 6 * HOUR_MS + 2 * DAY_MS,
      handledBy: null,
      handledAt: null,
      resultOutcome: "",
      responseText: ""
    },
    {
      code: "KN-2026-005",
      studentId: "HV003",
      classId: "IELTS-65-K12",
      className: "IELTS Intensive 6.5 – K12",
      type: "other",
      title: "Chưa nhận được bộ tài liệu luyện đề Reading tuần 4",
      detail: "Buổi trước em đến nhận tài liệu nhưng đã hết bản in bộ đề Reading tuần 4. Em gửi phản ánh để trung tâm chuẩn bị bổ sung cho em vào buổi học thứ 6 tới.",
      attachments: [],
      status: "Chờ xử lý",
      assigneeRole: "gvu",
      createdAt: now - 14 * HOUR_MS,
      dueAt: now - 14 * HOUR_MS + 2 * DAY_MS,
      handledBy: null,
      handledAt: null,
      resultOutcome: "",
      responseText: ""
    },
    {
      code: "KN-2026-006",
      studentId: "HV005",
      classId: "FOUND-K05",
      className: "IELTS Foundation – K05",
      type: "other",
      title: "Đề nghị xác nhận lại phòng học của buổi học bù",
      detail: "Em chưa rõ buổi học bù tuần tới của lớp Foundation K05 sẽ học tại phòng P105 hay chuyển sang phòng P204. Nhờ bộ phận Giáo vụ xác nhận giúp lớp.",
      attachments: [],
      status: "Chờ xử lý",
      assigneeRole: "gvu",
      createdAt: now - 4 * HOUR_MS,
      dueAt: now - 4 * HOUR_MS + 2 * DAY_MS,
      handledBy: null,
      handledAt: null,
      resultOutcome: "",
      responseText: ""
    },
    {
      code: "KN-2026-007",
      studentId: "HV002",
      classId: "IELTS-65-K12",
      className: "IELTS Intensive 6.5 – K12",
      type: "exam",
      examId: "EX-K12-01",
      examName: "Placement Test đầu khóa",
      examScore: "5.5",
      examPublishedAt: now - 6 * DAY_MS,
      detail: "Em nhờ Nhân sự lớp kiểm tra lại điểm phần Listening của bài Placement Test đầu khóa vì phiếu chấm tay của em đạt 6.0 nhưng hệ thống đang hiển thị 5.5.",
      attachments: [
        { name: "phieu-diem-placement-test.jpg", size: "310 KB" }
      ],
      status: "Chờ xử lý",
      assigneeRole: "staff",
      createdAt: now - 2 * DAY_MS - 7 * HOUR_MS,
      dueAt: now - 7 * HOUR_MS,
      overdueNotified: true,
      escalatedTo: "GVT001",
      escalatedAt: now - 7 * HOUR_MS,
      handledBy: null,
      handledAt: null,
      resultOutcome: "",
      responseText: ""
    },
    {
      code: "KN-2026-008",
      studentId: "HV001",
      classId: "IELTS-65-K12",
      className: "IELTS Intensive 6.5 – K12",
      type: "other",
      title: "Đề nghị cấp lại tài khoản thư viện trực tuyến IELTS bổ sung",
      detail: "Tài khoản truy cập kho đề luyện tập bổ sung trên hệ thống của em báo chưa kích hoạt quyền từ đầu tuần. Nhờ Giáo vụ kiểm tra và hỗ trợ mở lại quyền truy cập.",
      attachments: [],
      status: "Chờ xử lý",
      assigneeRole: "gvu",
      createdAt: now - 2 * DAY_MS - 5 * HOUR_MS,
      dueAt: now - 5 * HOUR_MS,
      overdueNotified: true,
      escalatedTo: "GVT001",
      escalatedAt: now - 5 * HOUR_MS,
      handledBy: null,
      handledAt: null,
      resultOutcome: "",
      responseText: ""
    }
  ];

  function noonOffset(days) {
    var d = new Date(now + days * DAY_MS);
    d.setHours(12, 0, 0, 0);
    return d.getTime();
  }

  var homeworks = [
    {
      id: "HW-001",
      classId: "IELTS-65-K12",
      title: "Reading Practice – Academic Passage: Urban Green Architecture",
      skill: "Reading",
      creationMode: "manual",
      durationMin: 30,
      openAt: now - 2 * DAY_MS,
      dueAt: noonOffset(2),
      maxAttempts: 2,
      showAnswerMode: "after_submit",
      proctorEnabled: true,
      maxTabSwitches: 3,
      audioName: "",
      passageTitle: "Urban Green Architecture & Microclimate Resilience",
      passageText: "Over the past two decades, metropolitan planners have increasingly turned to biophilic design to counter the urban heat island effect. Rather than treating vegetation as decorative landscaping, contemporary architects integrate vertical forests, permeable pavements, and rooftop wetlands directly into structural load calculations.\n\nA longitudinal study conducted across twelve coastal cities between 2016 and 2024 revealed that districts with at least 28% canopy and facade coverage experienced summer peak temperatures 3.4°C lower than comparable concrete-dense zones. Equally notable was a 19% decline in peak-hour air-conditioning electricity demand during July and August.\n\nHowever, researchers caution that green infrastructure cannot simply be transplanted without local adaptation. In arid climates, high-maintenance ornamental turf often increases municipal water consumption, offsetting energy savings. Consequently, urban ecologists recommend selecting drought-tolerant native species and pairing facade greenery with rainwater harvesting cisterns.",
      createdBy: "GV001",
      createdAt: now - 2 * DAY_MS,
      questions: [
        {
          id: "Q1",
          type: "mcq",
          prompt: "According to the passage, how do contemporary architects treat urban vegetation?",
          options: [
            "As purely decorative landscaping around buildings",
            "As integrated elements within structural design and load calculations",
            "As a temporary solution only for coastal cities",
            "As a replacement for municipal electricity grids"
          ],
          correct: "1",
          points: 2.5,
          image: ""
        },
        {
          id: "Q2",
          type: "mcq",
          prompt: "What risk do researchers highlight regarding green infrastructure in arid climates?",
          options: [
            "It reduces air-conditioning efficiency in summer",
            "High-maintenance ornamental turf can raise municipal water usage",
            "Native drought-tolerant plants cannot grow on building facades",
            "Rainwater cisterns increase summer peak temperatures"
          ],
          correct: "1",
          points: 2.5,
          image: ""
        },
        {
          id: "Q3",
          type: "fill",
          prompt: "Districts with at least 28% canopy and facade coverage recorded summer peak temperatures lower by ______ °C. (Nhập số thập phân)",
          options: [],
          correct: "3.4",
          points: 2.5,
          image: ""
        },
        {
          id: "Q4",
          type: "fill",
          prompt: "Peak-hour air-conditioning electricity demand dropped by ______ % in July and August. (Nhập số nguyên)",
          options: [],
          correct: "19",
          points: 2.5,
          image: ""
        }
      ]
    },
    {
      id: "HW-002",
      classId: "IELTS-65-K12",
      title: "Writing Task 2 – Opinion & Discussion: Remote Work vs Office Culture",
      skill: "Writing",
      creationMode: "manual",
      durationMin: 40,
      openAt: now - 3 * DAY_MS,
      dueAt: noonOffset(1),
      maxAttempts: 1,
      showAnswerMode: "after_due",
      proctorEnabled: true,
      maxTabSwitches: 3,
      audioName: "",
      passageTitle: "IELTS Academic Writing Task 2",
      passageText: "You should spend about 40 minutes on this task.\n\nMany companies now allow employees to work from home several days a week. Some people believe this improves productivity and work-life balance, while others argue that it weakens teamwork and company culture.\n\nDiscuss both views and give your own opinion.\n\nWrite at least 250 words.",
      createdBy: "GV001",
      createdAt: now - 3 * DAY_MS,
      questions: [
        {
          id: "Q1",
          type: "writing",
          prompt: "Viết bài luận IELTS Writing Task 2 (tối thiểu 250 từ) trình bày cả hai quan điểm và nêu quan điểm cá nhân của bạn.",
          options: [],
          correct: "",
          points: 9.0,
          image: ""
        }
      ]
    },
    {
      id: "HW-003",
      classId: "IELTS-65-K12",
      title: "Speaking Part 2 – Cue Card: Describe a Skill You Learned Recently",
      skill: "Speaking",
      creationMode: "manual",
      durationMin: 15,
      openAt: now - 1 * DAY_MS,
      dueAt: noonOffset(3),
      maxAttempts: 2,
      showAnswerMode: "none",
      proctorEnabled: false,
      maxTabSwitches: 3,
      audioName: "",
      passageTitle: "IELTS Speaking Part 2 – Cue Card",
      passageText: "Describe a useful skill you learned recently.\n\nYou should say:\n• What the skill is\n• How and where you learned it\n• Why you decided to learn it\n• And explain how this skill has helped you in daily life or study.\n\nGhi âm phần trả lời dài từ 1 phút 30 giây đến 2 phút.",
      createdBy: "GV002",
      createdAt: now - 1 * DAY_MS,
      questions: [
        {
          id: "Q1",
          type: "speaking",
          prompt: "Thực hiện ghi âm câu trả lời Speaking Part 2 (1:30 – 2:00) đầy đủ 4 gợi ý trên Cue Card.",
          options: [],
          correct: "",
          points: 9.0,
          image: ""
        }
      ]
    },
    {
      id: "HW-004",
      classId: "IELTS-65-K12",
      title: "Listening Section 2 & 3 – Campus Library Map & Research Project",
      skill: "Listening",
      creationMode: "ai",
      durationMin: 25,
      openAt: now + 1 * DAY_MS,
      dueAt: noonOffset(4),
      maxAttempts: 1,
      showAnswerMode: "after_due",
      proctorEnabled: true,
      maxTabSwitches: 2,
      audioName: "cambridge18_test2_section2_3.mp3",
      passageTitle: "Listening Audio – Campus Library Orientation",
      passageText: "Nghe tệp âm thanh đính kèm và hoàn thành câu hỏi bản đồ (Map Labelling) và trắc nghiệm bên dưới. Bạn chỉ được nghe một lần liên tục theo đúng chuẩn phòng thi IELTS.",
      createdBy: "GV001",
      createdAt: now - 6 * HOUR_MS,
      questions: [
        {
          id: "Q1",
          type: "map",
          prompt: "Dựa vào sơ đồ thư viện đính kèm, khu vực Quiet Study Pods nằm ở vị trí ký hiệu nào (A, B, C hay D)?",
          options: ["Khu vực A – Cánh Bắc tầng 1", "Khu vực B – Gần sảnh chính", "Khu vực C – Cánh Đông tầng 2", "Khu vực D – Đối diện phòng Multimedia"],
          correct: "2",
          points: 5.0,
          image: "campus_library_map.png"
        },
        {
          id: "Q2",
          type: "mcq",
          prompt: "What must students bring to reserve a group seminar room?",
          options: ["A printed syllabus", "Their student ID card", "A lecturer's signed letter", "A refundable deposit"],
          correct: "1",
          points: 5.0,
          image: ""
        }
      ]
    },
    {
      id: "HW-005",
      classId: "IELTS-65-K12",
      title: "Reading – True / False / Not Given: History of Timekeeping",
      skill: "Reading",
      creationMode: "ai",
      durationMin: 25,
      openAt: now - 7 * DAY_MS,
      dueAt: noonOffset(-1),
      maxAttempts: 1,
      showAnswerMode: "after_submit",
      proctorEnabled: true,
      maxTabSwitches: 3,
      audioName: "",
      passageTitle: "The Evolution of Mechanical Timekeeping",
      passageText: "Long before pocket watches became commonplace, monastic communities in medieval Europe developed weight-driven turret clocks to regulate daily prayer bells. By the 17th century, Christiaan Huygens introduced the pendulum clock, reducing daily error from fifteen minutes to less than fifteen seconds.",
      createdBy: "GV001",
      createdAt: now - 7 * DAY_MS,
      questions: [
        {
          id: "Q1",
          type: "mcq",
          prompt: "Medieval turret clocks were initially created to help merchants schedule ship departures.",
          options: ["TRUE", "FALSE", "NOT GIVEN"],
          correct: "1",
          points: 5.0,
          image: ""
        },
        {
          id: "Q2",
          type: "mcq",
          prompt: "Christiaan Huygens' pendulum clock improved accuracy to under fifteen seconds per day.",
          options: ["TRUE", "FALSE", "NOT GIVEN"],
          correct: "0",
          points: 5.0,
          image: ""
        }
      ]
    },
    {
      id: "HW-006",
      classId: "PRE-IELTS-K08",
      title: "Reading Foundation – Skimming & Scanning Practice (Unit 4)",
      skill: "Reading",
      creationMode: "manual",
      durationMin: 20,
      openAt: now - 1 * DAY_MS,
      dueAt: noonOffset(2),
      maxAttempts: 2,
      showAnswerMode: "after_submit",
      proctorEnabled: false,
      maxTabSwitches: 3,
      audioName: "",
      passageTitle: "Why Public Parks Matter in Growing Cities",
      passageText: "Urban parks provide free spaces for exercise, social connection, and biodiversity. Studies show that residents living within 500 metres of a park walk an average of 35 minutes more per week than those without nearby green space.",
      createdBy: "GV001",
      createdAt: now - 1 * DAY_MS,
      questions: [
        {
          id: "Q1",
          type: "fill",
          prompt: "Residents living within ______ metres of a park walk more each week.",
          options: [],
          correct: "500",
          points: 5.0,
          image: ""
        },
        {
          id: "Q2",
          type: "fill",
          prompt: "On average, they walk ______ minutes more per week.",
          options: [],
          correct: "35",
          points: 5.0,
          image: ""
        }
      ]
    }
  ];

  var hwSubmissions = [
    {
      id: "SUB-001",
      hwId: "HW-001",
      classId: "IELTS-65-K12",
      studentId: "HV002",
      attemptNo: 1,
      submittedAt: now - 10 * HOUR_MS,
      status: "Đã chấm",
      tabSwitches: 0,
      flagged: false,
      answers: { Q1: "1", Q2: "1", Q3: "3.4", Q4: "19" },
      autoScore: 10.0,
      maxScore: 10.0,
      totalScore: 10.0,
      manualGrades: {},
      generalFeedback: "Hoàn thành xuất sắc, nắm chắc kỹ năng đọc định vị số liệu.",
      gradedBy: "SYSTEM",
      gradedAt: now - 10 * HOUR_MS
    },
    {
      id: "SUB-002",
      hwId: "HW-001",
      classId: "IELTS-65-K12",
      studentId: "HV003",
      attemptNo: 1,
      submittedAt: now - 7 * HOUR_MS,
      status: "Đã chấm",
      tabSwitches: 4,
      flagged: true,
      answers: { Q1: "1", Q2: "0", Q3: "3.4", Q4: "19" },
      autoScore: 7.5,
      maxScore: 10.0,
      totalScore: 7.5,
      manualGrades: {},
      generalFeedback: "",
      gradedBy: "SYSTEM",
      gradedAt: now - 7 * HOUR_MS
    },
    {
      id: "SUB-003",
      hwId: "HW-002",
      classId: "IELTS-65-K12",
      studentId: "HV001",
      attemptNo: 1,
      submittedAt: now - 3 * HOUR_MS,
      status: "Chờ chấm",
      tabSwitches: 1,
      flagged: false,
      answers: {
        Q1: "In recent years, hybrid and remote working arrangements have become standard practice across numerous industries. While critics warn that physical separation can erode organizational cohesion, I firmly believe that flexible home-working policies generate stronger long-term benefits when managed thoughtfully.\n\nOn the one hand, opponents of remote work raise valid concerns regarding collaboration and workplace culture. Spontaneous conversations in shared offices frequently spark creative problem-solving and help junior employees absorb professional norms from experienced mentors. Without regular face-to-face interaction, misunderstandings in digital messages may arise more easily, and new hires might feel isolated from team objectives.\n\nOn the other hand, working from home offers substantial gains in both individual efficiency and personal well-being. Eliminating daily commutes saves employees up to two hours each day, allowing them to start tasks with higher mental energy and devote more time to family or health. Moreover, quieter home environments often enable deeper concentration on analytical work compared to noisy open-plan offices. Companies also benefit from reduced overhead expenses and access to broader talent pools beyond a single city.\n\nIn conclusion, although full-time isolation can challenge team bonding, adopting a balanced model where staff work remotely several days a week combines the best of both worlds. By scheduling intentional in-office collaboration days alongside focused remote work, businesses can sustain a vibrant culture while empowering employees to thrive."
      },
      autoScore: 0,
      maxScore: 9.0,
      totalScore: null,
      manualGrades: {},
      generalFeedback: "",
      gradedBy: null,
      gradedAt: null
    },
    {
      id: "SUB-004",
      hwId: "HW-002",
      classId: "IELTS-65-K12",
      studentId: "HV002",
      attemptNo: 1,
      submittedAt: now - 5 * HOUR_MS,
      status: "Chờ chấm",
      isDraft: true,
      tabSwitches: 0,
      flagged: false,
      answers: {
        Q1: "Nowadays, remote work is becoming very popular in many companies around the world. Some people think it helps workers save time and stay productive, whereas others believe office attendance is essential for teamwork. This essay will discuss both perspectives before presenting my own opinion.\n\nFirst of all, working from home allows staff to avoid traffic jams and organize their daily schedule more flexibly. As a result, many employees report lower stress levels and better concentration when completing independent reports. Nevertheless, working remotely can make quick discussions harder because team members have to wait for emails or online meetings, which may slow down urgent projects and weaken social relationships among colleagues.\n\nIn my view, a hybrid working policy of two to three days at home each week is the most practical approach for modern enterprises."
      },
      autoScore: 0,
      maxScore: 9.0,
      totalScore: null,
      manualGrades: {
        Q1: {
          criteria: { c1: 6.5, c2: 6.0, c3: "", c4: "" },
          band: null,
          comment: "Bố cục rõ ràng, cần mở rộng thêm ví dụ ở thân bài 2."
        }
      },
      generalFeedback: "Đang chấm nháp, sẽ bổ sung nhận xét ngữ pháp và từ vựng.",
      gradedBy: "GV001",
      gradedAt: null
    },
    {
      id: "SUB-005",
      hwId: "HW-002",
      classId: "IELTS-65-K12",
      studentId: "HV003",
      attemptNo: 1,
      submittedAt: now - 14 * HOUR_MS,
      status: "Đã chấm",
      tabSwitches: 0,
      flagged: false,
      answers: {
        Q1: "Remote work policies have reshaped modern employment. While working in a shared office strengthens spontaneous teamwork, working from home increases autonomy and reduces commuting fatigue. Overall, combining scheduled office days with remote flexibility enables companies to preserve culture while boosting productivity."
      },
      autoScore: 0,
      maxScore: 9.0,
      totalScore: 6.5,
      manualGrades: {
        Q1: {
          criteria: { c1: 6.5, c2: 6.5, c3: 6.0, c4: 6.5 },
          band: 6.5,
          comment: "Trả lời đúng trọng tâm đề bài, liên kết đoạn mượt mà. Cần đa dạng hóa collocations học thuật hơn."
        }
      },
      generalFeedback: "Bài làm tốt, đạt mục tiêu Band 6.5. Chú ý mở rộng độ dài lập luận cho mỗi quan điểm.",
      gradedBy: "GV001",
      gradedAt: now - 8 * HOUR_MS
    },
    {
      id: "SUB-006",
      hwId: "HW-002",
      classId: "IELTS-65-K12",
      studentId: "HV005",
      attemptNo: 1,
      submittedAt: now - 2 * HOUR_MS,
      status: "Chờ chấm",
      tabSwitches: 5,
      flagged: true,
      answers: {
        Q1: "Working from home has become increasingly common since digital communication tools improved rapidly. Supporters highlight better work-life balance and higher productivity, while critics emphasize the importance of face-to-face collaboration for maintaining a strong corporate identity. In my opinion, flexible hybrid schedules provide the strongest long-term outcomes for both employers and staff."
      },
      autoScore: 0,
      maxScore: 9.0,
      totalScore: null,
      manualGrades: {},
      generalFeedback: "",
      gradedBy: null,
      gradedAt: null
    },
    {
      id: "SUB-007",
      hwId: "HW-003",
      classId: "IELTS-65-K12",
      studentId: "HV001",
      attemptNo: 1,
      submittedAt: now - 4 * HOUR_MS,
      status: "Chờ chấm",
      tabSwitches: 0,
      flagged: false,
      answers: {
        Q1: {
          audioName: "speaking_hv001_part2_skill.webm",
          durationSec: 114,
          note: "Em đã ghi âm đủ 4 ý trên Cue Card về kỹ năng lập trình phân tích dữ liệu Python học trong 2 tháng gần đây."
        }
      },
      autoScore: 0,
      maxScore: 9.0,
      totalScore: null,
      manualGrades: {},
      generalFeedback: "",
      gradedBy: null,
      gradedAt: null
    },
    {
      id: "SUB-008",
      hwId: "HW-005",
      classId: "IELTS-65-K12",
      studentId: "HV001",
      attemptNo: 1,
      submittedAt: now - 2 * DAY_MS,
      status: "Đã chấm",
      tabSwitches: 0,
      flagged: false,
      answers: { Q1: "1", Q2: "0" },
      autoScore: 10.0,
      maxScore: 10.0,
      totalScore: 10.0,
      manualGrades: {},
      generalFeedback: "Chính xác tuyệt đối cả 2 câu True/False/Not Given.",
      gradedBy: "SYSTEM",
      gradedAt: now - 2 * DAY_MS
    }
  ];

  var courses = [
    {
      id: "CRS-001",
      name: "Khóa 1: Foundation",
      level: "Foundation (Mục tiêu 3.5 IELTS)",
      levelKey: "Foundation",
      targetScore: "3.5",
      totalSessions: 30,
      totalHomeworks: 28,
      maxAbsences: 3,
      maxMakeups: 3,
      minHomeworkPct: 80,
      minHomeworks: 23,
      maxMissingHomeworks: 5,
      version: 1,
      description: "Xây dựng nền tảng ngữ pháp cốt lõi, phát âm chuẩn IPA và từ vựng giao tiếp học thuật cơ bản.",
      updatedAt: now - 30 * DAY_MS,
      updatedBy: "GVT001",
      materials: [
        { id: "MAT-101", name: "Giáo trình Foundation Grammar & Vocab.pdf", type: "PDF", category: "textbook", categoryLabel: "Giáo trình / Sách giáo khoa", size: "4.2 MB" },
        { id: "MAT-102", name: "Bộ bài tập Phát âm IPA cơ bản.pdf", type: "PDF", category: "practice", categoryLabel: "Bộ đề luyện tập / Đáp án", size: "1.8 MB" },
        {
          id: "MAT-103",
          name: "Thư mục Slide & Audio Foundation Unit 1-10",
          type: "Folder",
          isFolder: true,
          category: "lecture",
          categoryLabel: "Tài liệu học tập / Bài giảng",
          size: "28.5 MB",
          fileCount: 4,
          files: [
            { name: "Unit01_IPA_Vowels.pptx", relativePath: "Slide/Unit01_IPA_Vowels.pptx", type: "Slide", size: "3.4 MB" },
            { name: "Unit02_Basic_Tenses.pptx", relativePath: "Slide/Unit02_Basic_Tenses.pptx", type: "Slide", size: "2.9 MB" },
            { name: "Listening_Unit01_05.mp3", relativePath: "Audio/Listening_Unit01_05.mp3", type: "Audio", size: "11.2 MB" },
            { name: "Listening_Unit06_10.mp3", relativePath: "Audio/Listening_Unit06_10.mp3", type: "Audio", size: "11.0 MB" }
          ]
        }
      ]
    },
    {
      id: "CRS-002",
      name: "Khóa 2: Nền tảng",
      level: "Nền tảng (Mục tiêu 4.5 IELTS)",
      levelKey: "Nền tảng",
      targetScore: "4.5",
      totalSessions: 30,
      totalHomeworks: 28,
      maxAbsences: 3,
      maxMakeups: 3,
      minHomeworkPct: 80,
      minHomeworks: 23,
      maxMissingHomeworks: 5,
      version: 1,
      description: "Làm quen cấu trúc đề thi IELTS 4 kỹ năng, kỹ thuật đọc hiểu cơ bản và viết đoạn văn học thuật.",
      updatedAt: now - 25 * DAY_MS,
      updatedBy: "GVT001",
      materials: [
        {
          id: "MAT-201",
          name: "Thư mục Bài giảng Pre-IELTS 4 Kỹ năng",
          type: "Folder",
          isFolder: true,
          category: "lecture",
          categoryLabel: "Tài liệu học tập / Bài giảng",
          size: "14.6 MB",
          fileCount: 4,
          files: [
            { name: "Bai_giang_Skimming_Scanning.pptx", relativePath: "Reading/Bai_giang_Skimming_Scanning.pptx", type: "Slide", size: "3.8 MB" },
            { name: "Bai_giang_Form_Completion.pptx", relativePath: "Listening/Bai_giang_Form_Completion.pptx", type: "Slide", size: "3.2 MB" },
            { name: "Cau_truc_Doan_van_Hoc_thuat.pdf", relativePath: "Writing/Cau_truc_Doan_van_Hoc_thuat.pdf", type: "PDF", size: "2.1 MB" },
            { name: "Part1_Common_Topics.docx", relativePath: "Speaking/Part1_Common_Topics.docx", type: "DOCX", size: "5.5 MB" }
          ]
        },
        { id: "MAT-203", name: "Giáo trình Mindset for IELTS Level 1.pdf", type: "PDF", category: "textbook", categoryLabel: "Giáo trình / Sách giáo khoa", size: "8.2 MB" },
        { id: "MAT-202", name: "Workbook Reading & Listening Nền tảng.pdf", type: "PDF", category: "practice", categoryLabel: "Bộ đề luyện tập / Đáp án", size: "3.9 MB" }
      ]
    },
    {
      id: "CRS-003",
      name: "Khóa 3: Trung cấp",
      level: "Trung cấp (Mục tiêu 5.5 IELTS)",
      levelKey: "Trung cấp",
      targetScore: "5.5",
      totalSessions: 36,
      totalHomeworks: 34,
      maxAbsences: 3,
      maxMakeups: 3,
      minHomeworkPct: 80,
      minHomeworks: 28,
      maxMissingHomeworks: 6,
      version: 2,
      description: "Phát triển chiến thuật làm bài Reading/Listening tốc độ, cấu trúc Writing Task 1 & 2 và Speaking Part 1-2.",
      updatedAt: now - 14 * DAY_MS,
      updatedBy: "GVT001",
      materials: [
        { id: "MAT-301", name: "Tài liệu chiến thuật Reading Skimming & Scanning.pdf", type: "PDF", category: "lecture", categoryLabel: "Tài liệu học tập / Bài giảng", size: "5.1 MB" },
        { id: "MAT-302", name: "Sổ tay cấu trúc Writing Task 1 Charts.pdf", type: "PDF", category: "textbook", categoryLabel: "Giáo trình / Sách giáo khoa", size: "2.7 MB" },
        {
          id: "MAT-303",
          name: "Thư mục Bộ đề Luyện tập Trung cấp & Đáp án",
          type: "Folder",
          isFolder: true,
          category: "practice",
          categoryLabel: "Bộ đề luyện tập / Đáp án",
          size: "11.4 MB",
          fileCount: 3,
          files: [
            { name: "Bo_de_Speaking_Cue_Card_Quy_4.docx", relativePath: "Speaking/Bo_de_Speaking_Cue_Card_Quy_4.docx", type: "DOCX", size: "1.2 MB" },
            { name: "Practice_Test_01_04.pdf", relativePath: "Reading_Listening/Practice_Test_01_04.pdf", type: "PDF", size: "6.4 MB" },
            { name: "Dap_an_va_Giai_thich_Chi_tiet.pdf", relativePath: "Answer_Key/Dap_an_va_Giai_thich_Chi_tiet.pdf", type: "PDF", size: "3.8 MB" }
          ]
        }
      ]
    },
    {
      id: "CRS-004",
      name: "Khóa 4: Tiền nâng cao",
      level: "Tiền nâng cao (Mục tiêu 6.5 IELTS)",
      levelKey: "Tiền nâng cao",
      targetScore: "6.5",
      totalSessions: 42,
      totalHomeworks: 40,
      maxAbsences: 3,
      maxMakeups: 3,
      minHomeworkPct: 80,
      minHomeworks: 32,
      maxMissingHomeworks: 8,
      version: 2,
      description: "Luyện chuyên sâu đề thi IELTS Intensive, tối ưu hóa 4 tiêu chí chấm điểm Writing & Speaking mục tiêu 6.5+.",
      updatedAt: now - 7 * DAY_MS,
      updatedBy: "GVT001",
      materials: [
        {
          id: "MAT-401",
          name: "Giáo trình Cambridge IELTS 18 (Sách & Audio)",
          type: "Folder",
          isFolder: true,
          category: "textbook",
          categoryLabel: "Giáo trình / Sách giáo khoa",
          size: "36.2 MB",
          fileCount: 4,
          files: [
            { name: "Cambridge_IELTS_18_Academic.pdf", relativePath: "Cambridge_IELTS_18_Academic.pdf", type: "PDF", size: "9.8 MB" },
            { name: "Test1_Listening_Section1_4.mp3", relativePath: "Audio/Test1_Listening_Section1_4.mp3", type: "Audio", size: "9.1 MB" },
            { name: "Test2_Listening_Section1_4.mp3", relativePath: "Audio/Test2_Listening_Section1_4.mp3", type: "Audio", size: "8.8 MB" },
            { name: "Test3_4_Transcripts_Full.pdf", relativePath: "Audio/Test3_4_Transcripts_Full.pdf", type: "PDF", size: "8.5 MB" }
          ]
        },
        { id: "MAT-405", name: "Giáo trình Mindset for IELTS Level 3 (Band 6.5+).pdf", type: "PDF", category: "textbook", categoryLabel: "Giáo trình / Sách giáo khoa", size: "11.4 MB" },
        {
          id: "MAT-402",
          name: "Bộ đề Writing & Reading Band 6.5–7.0+",
          type: "Folder",
          isFolder: true,
          category: "practice",
          categoryLabel: "Bộ đề luyện tập / Đáp án",
          size: "8.9 MB",
          fileCount: 3,
          files: [
            { name: "Writing_Task2_Band7_Essay_Bank.pdf", relativePath: "Writing_Task2_Band7_Essay_Bank.pdf", type: "PDF", size: "3.4 MB" },
            { name: "Reading_Passage3_TrueFalseNG.pdf", relativePath: "Reading_Passage3_TrueFalseNG.pdf", type: "PDF", size: "3.1 MB" },
            { name: "Answer_Key_va_Sample_Chua_bai.docx", relativePath: "Answer_Key_va_Sample_Chua_bai.docx", type: "DOCX", size: "2.4 MB" }
          ]
        },
        { id: "MAT-406", name: "Bộ đề Kiểm tra Giữa khóa & Cuối khóa (Kèm đáp án).pdf", type: "PDF", category: "practice", categoryLabel: "Bộ đề luyện tập / Đáp án", size: "4.1 MB" },
        { id: "MAT-403", name: "Audio Listening Intensive Section 3 & 4.mp3", type: "Audio", category: "lecture", categoryLabel: "Tài liệu học tập / Bài giảng", size: "19.2 MB" },
        { id: "MAT-404", name: "Slide Phân tích Tiêu chí Chấm điểm Writing Task 2.pptx", type: "Slide", category: "lecture", categoryLabel: "Tài liệu học tập / Bài giảng", size: "4.5 MB" },
        {
          id: "MAT-407",
          name: "Thư mục Handout Reading & Paraphrasing (Tuần 1–6)",
          type: "Folder",
          isFolder: true,
          category: "lecture",
          categoryLabel: "Tài liệu học tập / Bài giảng",
          size: "12.8 MB",
          fileCount: 4,
          files: [
            { name: "Week01_Matching_Headings.pdf", relativePath: "Week01_Matching_Headings.pdf", type: "PDF", size: "3.1 MB" },
            { name: "Week02_Paraphrasing_Techniques.pptx", relativePath: "Week02_Paraphrasing_Techniques.pptx", type: "Slide", size: "3.6 MB" },
            { name: "Week03_Summary_Completion.pdf", relativePath: "Week03_Summary_Completion.pdf", type: "PDF", size: "2.9 MB" },
            { name: "Week04_Academic_Vocab_List.xlsx", relativePath: "Week04_Academic_Vocab_List.xlsx", type: "XLSX", size: "3.2 MB" }
          ]
        },
        { id: "MAT-408", name: "Tài liệu Ngữ pháp Phức & Mệnh đề Quan hệ Band 6.5+.pdf", type: "PDF", category: "lecture", categoryLabel: "Tài liệu học tập / Bài giảng", size: "2.6 MB" }
      ]
    },
    {
      id: "CRS-005",
      name: "Khóa 5: Nâng cao",
      level: "Nâng cao (Mục tiêu 7.0 IELTS)",
      levelKey: "Nâng cao",
      targetScore: "7.0",
      totalSessions: 36,
      totalHomeworks: 34,
      maxAbsences: 3,
      maxMakeups: 3,
      minHomeworkPct: 80,
      minHomeworks: 28,
      maxMissingHomeworks: 6,
      version: 1,
      description: "Chinh phục band 7.0 – 7.5+ với tư duy phản biện học thuật, từ vựng C1-C2 và luyện thi thử chuẩn phòng thi.",
      updatedAt: now - 3 * DAY_MS,
      updatedBy: "GVT001",
      materials: [
        { id: "MAT-501", name: "Giáo trình Academic Collocations & C1-C2 Lexicon.pdf", type: "PDF", category: "textbook", categoryLabel: "Giáo trình / Sách giáo khoa", size: "4.6 MB" },
        {
          id: "MAT-502",
          name: "Thư mục Mock Test IELTS 7.0+ (4 Kỹ năng)",
          type: "Folder",
          isFolder: true,
          category: "practice",
          categoryLabel: "Bộ đề luyện tập / Đáp án",
          size: "24.8 MB",
          fileCount: 4,
          files: [
            { name: "MockTest_01_Reading_Writing.pdf", relativePath: "MockTest_01_Reading_Writing.pdf", type: "PDF", size: "4.9 MB" },
            { name: "MockTest_01_Listening.mp3", relativePath: "Audio/MockTest_01_Listening.mp3", type: "Audio", size: "13.6 MB" },
            { name: "MockTest_Speaking_Part3_Chuyen_sau.pdf", relativePath: "Speaking/MockTest_Speaking_Part3_Chuyen_sau.pdf", type: "PDF", size: "2.3 MB" },
            { name: "Band_Descriptors_va_Dap_an.pdf", relativePath: "Answer_Key/Band_Descriptors_va_Dap_an.pdf", type: "PDF", size: "4.0 MB" }
          ]
        }
      ]
    }
  ];

  var profileAuditLogs = [
    {
      id: "PLOG-004",
      userId: "GV001",
      actorId: "GVT001",
      at: now - 12 * HOUR_MS,
      parentConfirmed: false,
      parentEmail: "",
      notifiedEmail: "lan.nh@skillup.edu.vn",
      changes: [
        { field: "Khóa học phụ trách", oldVal: "Khóa 4: Tiền nâng cao", newVal: "Khóa 5: Nâng cao" }
      ]
    },
    {
      id: "PLOG-003",
      userId: "HV002",
      actorId: "GVT001",
      at: now - 1 * DAY_MS,
      parentConfirmed: false,
      parentEmail: "tuan.tq@gmail.com",
      notifiedEmail: "chau.tb@student.skillup.edu.vn, tuan.tq@gmail.com (phụ huynh)",
      changes: [
        { field: "Email phụ huynh", oldVal: "tuantran@gmail.com", newVal: "tuan.tq@gmail.com" }
      ]
    },
    {
      id: "PLOG-005",
      userId: "GV001",
      actorId: "GV001",
      at: now - 3 * DAY_MS,
      parentConfirmed: false,
      parentEmail: "",
      notifiedEmail: "lan.nh@skillup.edu.vn",
      changes: [
        { field: "Số điện thoại", oldVal: "0983112200", newVal: "0983112233" },
        { field: "Địa chỉ", oldVal: "Thanh Xuân, Hà Nội", newVal: "Cầu Giấy, Hà Nội" }
      ]
    },
    {
      id: "PLOG-001",
      userId: "HV002",
      actorId: "HV002",
      at: now - 5 * DAY_MS,
      parentConfirmed: true,
      parentEmail: "tuan.tq@gmail.com",
      notifiedEmail: "chau.tb@student.skillup.edu.vn",
      changes: [
        { field: "Số điện thoại", oldVal: "0389223300", newVal: "0389223355" },
        { field: "Địa chỉ", oldVal: "Số 12 Thái Hà, Đống Đa, Hà Nội", newVal: "Số 18 Thái Hà, Đống Đa, Hà Nội" }
      ]
    },
    {
      id: "PLOG-002",
      userId: "HV001",
      actorId: "HV001",
      at: now - 9 * DAY_MS,
      parentConfirmed: false,
      parentEmail: "",
      notifiedEmail: "an.nm@student.skillup.edu.vn",
      changes: [
        { field: "Số điện thoại", oldVal: "0365112200", newVal: "0365112244" }
      ]
    }
  ];

  var commonHolidays = [
    { id: "CHOL-001", date: "2026-11-20", startDate: "2026-11-20", endDate: "2026-11-20", name: "Ngày Nhà giáo Việt Nam 20/11", note: "Toàn trung tâm nghỉ lịch dạy tối 20/11", createdBy: "GVT001", createdAt: now - 30 * DAY_MS },
    { id: "CHOL-002", date: "2027-01-01", startDate: "2027-01-01", endDate: "2027-01-01", name: "Tết Dương lịch 2027", note: "Nghỉ lễ theo quy định Nhà nước", createdBy: "GVT001", createdAt: now - 15 * DAY_MS },
    { id: "CHOL-003", date: "2027-02-15", startDate: "2027-02-15", endDate: "2027-02-21", name: "Nghỉ Tết Nguyên đán 2027", note: "Lịch nghỉ Tết Nguyên đán toàn hệ thống SkillUp Academy (7 ngày)", createdBy: "GVT001", createdAt: now - 12 * DAY_MS }
  ];

  var scheduleAuditLogs = [
    {
      id: "SLOG-001",
      scope: "common",
      classId: "IELTS-65-K12",
      className: "IELTS Intensive 6.5 – K12",
      reason: "Thêm ngày nghỉ chung: Tết Dương lịch 2027 (01/01/2027)",
      beforeText: "Buổi 17: 01/01/2027 · Kết thúc dự kiến: 22/01/2027",
      afterText: "Buổi 17: 04/01/2027 · Kết thúc dự kiến: 25/01/2027",
      by: "GVT001",
      at: now - 15 * DAY_MS,
      notifiedRoles: "Giáo vụ phụ trách, Nhân sự lớp, Học viên (12 HV)"
    },
    {
      id: "SLOG-002",
      scope: "private",
      classId: "IELTS-65-K12",
      className: "IELTS Intensive 6.5 – K12",
      reason: "Thêm ngày nghỉ riêng: Giảng viên tham dự hội thảo chuyên môn IELTS (18/12/2026)",
      beforeText: "Buổi 11: 18/12/2026 · Kết thúc dự kiến: 22/01/2027",
      afterText: "Buổi 11: 21/12/2026 · Kết thúc dự kiến: 25/01/2027",
      by: "GVU001",
      at: now - 2 * DAY_MS,
      notifiedRoles: "Nhân sự lớp, Học viên (12 HV)"
    }
  ];

  var retakeWindows = [
    {
      id: "DOT-DK-001",
      type: "register",
      startDate: "2026-12-03",
      endDate: "2026-12-06",
      note: "Đợt đăng ký học lại đầu tháng 12 cho các lớp khai giảng cuối tháng 12/2026",
      createdBy: "GVT001",
      createdAt: now - 2 * DAY_MS,
      notifiedInApp: true,
      deliveries: [
        { studentId: "HV001", name: "Nguyễn Minh An", email: "an.nm@student.skillup.edu.vn", parentEmail: "", status: "sent", attempts: 1, sentAt: now - 2 * DAY_MS },
        { studentId: "HV002", name: "Trần Bảo Châu", email: "chau.tb@student.skillup.edu.vn", parentEmail: "tuan.tq@gmail.com", status: "sent", attempts: 1, sentAt: now - 2 * DAY_MS },
        { studentId: "HV006", name: "Đặng Quang Huy", email: "huy.dq@student.skillup.edu.vn", parentEmail: "", status: "failed", attempts: 1, error: "Hộp thư người nhận đầy hoặc tạm từ chối kết nối", sentAt: now - 2 * DAY_MS }
      ]
    },
    {
      id: "DOT-CL-001",
      type: "transfer",
      startDate: "2026-12-04",
      endDate: "2026-12-06",
      note: "Đợt hỗ trợ học viên học lại chuyển đổi ca/lớp cùng trình độ trước khai giảng",
      createdBy: "GVT001",
      createdAt: now - 2 * DAY_MS,
      notifiedInApp: true,
      deliveries: [
        { studentId: "HV001", name: "Nguyễn Minh An", email: "an.nm@student.skillup.edu.vn", parentEmail: "", status: "sent", attempts: 1, sentAt: now - 2 * DAY_MS },
        { studentId: "HV003", name: "Lê Đức Dũng", email: "dung.ld@student.skillup.edu.vn", parentEmail: "", status: "sent", attempts: 1, sentAt: now - 2 * DAY_MS }
      ]
    },
    {
      id: "DOT-HL-001",
      type: "cancel",
      startDate: "2026-12-04",
      endDate: "2026-12-06",
      note: "Đợt tiếp nhận yêu cầu hủy lớp học lại trước ngày khai giảng tối thiểu 5 ngày",
      createdBy: "GVT001",
      createdAt: now - 2 * DAY_MS,
      notifiedInApp: true,
      deliveries: [
        { studentId: "HV001", name: "Nguyễn Minh An", email: "an.nm@student.skillup.edu.vn", parentEmail: "", status: "sent", attempts: 1, sentAt: now - 2 * DAY_MS }
      ]
    },
    {
      id: "DOT-DK-002",
      type: "register",
      startDate: "2026-12-20",
      endDate: "2026-12-23",
      note: "Đợt đăng ký học lại cho các lớp khai giảng tháng 01/2027",
      createdBy: "GVT001",
      createdAt: now - 1 * DAY_MS,
      notifiedInApp: false,
      deliveries: []
    },
    {
      id: "DOT-DK-000",
      type: "register",
      startDate: "2026-11-10",
      endDate: "2026-11-13",
      note: "Đợt đăng ký học lại tháng 11/2026",
      createdBy: "GVT001",
      createdAt: now - 26 * DAY_MS,
      notifiedInApp: true,
      deliveries: [
        { studentId: "HV007", name: "Bùi Ngọc Mai", email: "mai.bn@student.skillup.edu.vn", parentEmail: "", status: "sent", attempts: 1, sentAt: now - 26 * DAY_MS }
      ]
    }
  ];

  var retakeEntitlements = [
    {
      id: "RET-001",
      studentId: "HV001",
      courseName: "Khóa 4: Tiền nâng cao",
      levelCode: "B2",
      reason: "Thi thử cuối khóa đạt 6.0 / mục tiêu 6.5 · Đủ điều kiện cam kết (vắng 1/3 buổi, BTVN 92%)",
      reserveUntil: "2027-02-28",
      status: "waiting_register", // waiting_register | registered | studying | completed | expired
      registeredClassId: null,
      cancelUsed: 0,
      maxCancels: 3
    },
    {
      id: "RET-002",
      studentId: "HV001",
      courseName: "Khóa 3: Trung cấp",
      levelCode: "B1",
      reason: "IELTS chính thức đạt 5.0 / mục tiêu 5.5 · Đủ điều kiện cam kết (vắng 2/3 buổi, BTVN 88%)",
      reserveUntil: "2027-02-20",
      status: "registered",
      registeredClassId: "B1-SK010-201226-210327",
      cancelUsed: 1,
      maxCancels: 3
    },
    {
      id: "RET-003",
      studentId: "HV001",
      courseName: "Khóa 1: Foundation",
      levelCode: "A1",
      reason: "Đã hoàn thành lớp học lại miễn phí IELTS Foundation – K02",
      reserveUntil: "2026-11-15",
      status: "completed",
      registeredClassId: "FOUND-K02",
      cancelUsed: 0,
      maxCancels: 3
    },
    {
      id: "RET-004",
      studentId: "HV002",
      courseName: "Khóa 4: Tiền nâng cao",
      levelCode: "B2",
      reason: "Thi thử cuối khóa đạt 6.0 / mục tiêu 6.5 · Đủ điều kiện cam kết",
      reserveUntil: "2027-02-25",
      status: "waiting_register",
      registeredClassId: null,
      cancelUsed: 0,
      maxCancels: 3
    },
    {
      id: "RET-005",
      studentId: "HV006",
      courseName: "Khóa 3: Trung cấp",
      levelCode: "B1",
      reason: "Thi thử cuối khóa chưa đạt mục tiêu · Đủ điều kiện cam kết",
      reserveUntil: "2027-03-01",
      status: "waiting_register",
      registeredClassId: null,
      cancelUsed: 0,
      maxCancels: 3
    }
  ];

  var activationBatches = [
    {
      id: "ACT-001",
      classId: "B2-SK007-221226-230227",
      createdAt: now - 3 * DAY_MS,
      createdBy: "GVU001",
      items: [
        { studentId: "HV013", name: "Nguyễn Văn Khánh", dob: "2007-04-12", recipientEmail: "khanh.nv@student.skillup.edu.vn", isParentRecipient: false, isExistingAccount: false, activationStatus: "activated", emailStatus: "sent", sentAt: now - 3 * DAY_MS },
        { studentId: "HV014", name: "Trần Thị Minh Thư", dob: "2008-06-18", recipientEmail: "thu.ttm@student.skillup.edu.vn", isParentRecipient: false, isExistingAccount: false, activationStatus: "pending", emailStatus: "sent", sentAt: now - 3 * DAY_MS },
        { studentId: "HV015", name: "Lê Hoàng Gia Bảo", dob: "2012-03-25", recipientEmail: "tuan.lh.ph@gmail.com", isParentRecipient: true, isExistingAccount: false, activationStatus: "pending", emailStatus: "failed", sentAt: now - 3 * DAY_MS, error: "Địa chỉ email tạm thời không phản hồi" },
        { studentId: "HV016", name: "Phạm Quỳnh Chi", dob: "2007-11-08", recipientEmail: "chi.pq@student.skillup.edu.vn", isParentRecipient: false, isExistingAccount: true, activationStatus: "activated", emailStatus: "sent", sentAt: now - 3 * DAY_MS },
        { studentId: "HV017", name: "Hoàng Nhật Minh", dob: "2008-09-14", recipientEmail: "minh.hn@student.skillup.edu.vn", isParentRecipient: false, isExistingAccount: false, activationStatus: "pending", emailStatus: "not_sent", sentAt: null }
      ]
    }
  ];

  var classAuditLogs = [
    {
      id: "CLOG-010",
      classId: "IELTS-65-K12",
      category: "staff",
      badgeLabel: "Thay đổi NSL phụ trách",
      action: "Bổ sung Nhân sự lớp phụ trách",
      detail: "Cập nhật phân quyền điểm danh, BTVN và gửi thông báo tới nhân sự liên quan",
      changes: [
        { field: "Nhân sự lớp phụ trách", oldVal: "ThS. Nguyễn Hoàng Lan (GV001)", newVal: "ThS. Nguyễn Hoàng Lan (GV001), Phạm Gia Huy (GV002)" }
      ],
      by: "GVT001",
      at: now - 5 * DAY_MS
    },
    {
      id: "CLOG-009",
      classId: "IELTS-65-K12",
      category: "student",
      badgeLabel: "Học viên ngừng học",
      action: "Cập nhật trạng thái học viên ngừng học",
      detail: "Học viên Phạm Khánh Linh (HV004) ngừng học giữa khóa · Bảo toàn toàn bộ lịch sử điểm danh trước đó",
      changes: [
        { field: "Trạng thái HV004", oldVal: "Đang học", newVal: "Ngừng học" },
        { field: "Sĩ số đang học", oldVal: "13 / 17 học viên", newVal: "12 / 17 học viên" }
      ],
      by: "GVU001",
      at: now - 8 * DAY_MS
    },
    {
      id: "CLOG-008",
      classId: "IELTS-65-K12",
      category: "staff",
      badgeLabel: "Thay đổi Giáo vụ",
      action: "Bàn giao Giáo vụ phụ trách lớp",
      detail: "Chuyển quyền điều phối lớp, lịch nghỉ riêng và hỗ trợ học viên sang Đặng Phương Nam (GVU001)",
      changes: [
        { field: "Giáo vụ phụ trách", oldVal: "Vũ Thị Thảo My (GVU002)", newVal: "Đặng Phương Nam (GVU001)" }
      ],
      by: "GVT001",
      at: now - 11 * DAY_MS
    },
    {
      id: "CLOG-007",
      classId: "IELTS-65-K12",
      category: "student",
      badgeLabel: "Thêm học viên mới",
      action: "Thêm bổ sung 1 học viên vào lớp",
      detail: "Học viên mới: Hoàng Gia Khánh (HV008) · Đồng bộ danh sách sang Điểm danh và BTVN",
      changes: [
        { field: "Danh sách học viên", oldVal: "12 học viên", newVal: "13 học viên (+ Hoàng Gia Khánh · HV008)" }
      ],
      by: "GVU001",
      at: now - 13 * DAY_MS
    },
    {
      id: "CLOG-006",
      classId: "B2-SK007-221226-230227",
      category: "staff",
      badgeLabel: "Thay đổi NSL & Giáo vụ",
      action: "Cập nhật phân công phụ trách lớp",
      detail: "Điều phối nhân sự phụ trách lớp trước ngày khai giảng và gửi thông báo bàn giao",
      changes: [
        { field: "Giáo vụ phụ trách", oldVal: "Bùi Quốc Khánh (GVU003)", newVal: "Đặng Phương Nam (GVU001)" },
        { field: "Nhân sự lớp phụ trách", oldVal: "ThS. Nguyễn Hoàng Lan (GV001)", newVal: "Phạm Gia Huy (GV002)" }
      ],
      by: "GVT001",
      at: now - 1 * DAY_MS
    },
    {
      id: "CLOG-005",
      classId: "B2-SK007-221226-230227",
      category: "student",
      badgeLabel: "Thêm học viên mới",
      action: "Thêm bổ sung 2 học viên vào lớp",
      detail: "Học viên mới: Trần Quốc Bảo (HV023), Lê Khánh Chi (HV024) · Đã tạo danh sách gửi email kích hoạt",
      changes: [
        { field: "Sĩ số lớp", oldVal: "10 / 17 học viên", newVal: "12 / 17 học viên (Ưu tiên xếp lớp)" }
      ],
      by: "GVU001",
      at: now - 2 * DAY_MS
    },
    {
      id: "CLOG-001",
      classId: "B2-SK007-221226-230227",
      category: "class",
      badgeLabel: "Khởi tạo & Mở lớp",
      action: "Tạo lớp mới (Nháp) & nhập danh sách 10 học viên ban đầu",
      detail: "Đồng bộ danh sách học viên sang Điểm danh, BTVN và Quản lý người dùng",
      changes: [
        { field: "Trạng thái lớp", oldVal: "Nháp", newVal: "Chờ khai giảng" }
      ],
      by: "GVU001",
      at: now - 3 * DAY_MS
    },
    {
      id: "CLOG-002",
      classId: "B1-SK006-161226-170227",
      category: "class",
      badgeLabel: "Tạo lớp mới",
      action: "Khởi tạo lớp mới ở trạng thái Nháp",
      detail: "Sinh mã lớp B1-SK006-161226-170227 · Phân công GVU001 & GV004",
      changes: [
        { field: "Trạng thái lớp", oldVal: "Chưa khởi tạo", newVal: "Nháp" }
      ],
      by: "GVT001",
      at: now - 1 * DAY_MS
    }
  ];

  var courseAuditLogs = [
    {
      id: "CRSLOG-004",
      courseId: "CRS-004",
      courseName: "Khóa 4: Tiền nâng cao",
      actionType: "edit",
      versionLabel: "v1 → v2",
      summary: "Cập nhật số buổi học, số BTVN và bổ sung tài liệu nghe chuyên sâu (áp dụng cho lớp mở mới)",
      changes: [
        { field: "Số buổi học", oldVal: "36 buổi", newVal: "42 buổi" },
        { field: "Số BTVN", oldVal: "34 bài (tối thiểu 28)", newVal: "40 bài (tối thiểu 32)" },
        { field: "Tài liệu khóa học", oldVal: "2 tài liệu", newVal: "3 tài liệu (+ Audio Listening Intensive Section 3 & 4.mp3)" }
      ],
      by: "GVT001",
      at: now - 7 * DAY_MS
    },
    {
      id: "CRSLOG-003",
      courseId: "CRS-003",
      courseName: "Khóa 3: Trung cấp",
      actionType: "edit",
      versionLabel: "v1 → v2",
      summary: "Bổ sung bộ đề Speaking Cue Card Quý 4 và chuẩn hóa số buổi học của level (áp dụng cho lớp mở mới)",
      changes: [
        { field: "Số buổi học", oldVal: "30 buổi", newVal: "36 buổi" },
        { field: "Số BTVN", oldVal: "28 bài", newVal: "34 bài (tối thiểu 28 · 80%)" },
        { field: "Tài liệu khóa học", oldVal: "2 tài liệu", newVal: "3 tài liệu (+ Bộ đề Speaking Cue Card Quý 4.docx)" }
      ],
      by: "GVT001",
      at: now - 14 * DAY_MS
    },
    {
      id: "CRSLOG-002",
      courseId: "CRS-005",
      courseName: "Khóa 5: Nâng cao",
      actionType: "create",
      versionLabel: "v1",
      summary: "Khởi tạo khóa học mới theo lộ trình IELTS 7.0 (36 buổi · 34 BTVN · 80% tối thiểu · 2 tài liệu)",
      changes: [],
      by: "GVT001",
      at: now - 3 * DAY_MS
    },
    {
      id: "CRSLOG-001",
      courseId: "CRS-001",
      courseName: "Khóa 1: Foundation",
      actionType: "create",
      versionLabel: "v1",
      summary: "Khởi tạo khóa học nền tảng mục tiêu 3.5 IELTS (30 buổi · 28 BTVN · 80% tối thiểu · 3 tài liệu)",
      changes: [],
      by: "GVT001",
      at: now - 30 * DAY_MS
    }
  ];

  return {
    users: users,
    courses: courses,
    courseAuditLogs: courseAuditLogs,
    classes: classes,
    sessions: sessions,
    exams: exams,
    homeworks: homeworks,
    hwSubmissions: hwSubmissions,
    notifications: notifications,
    complaints: complaints,
    profileAuditLogs: profileAuditLogs,
    commonHolidays: commonHolidays,
    scheduleAuditLogs: scheduleAuditLogs,
    retakeWindows: retakeWindows,
    retakeEntitlements: retakeEntitlements,
    activationBatches: activationBatches,
    classAuditLogs: classAuditLogs,
    fails: {},
    lockedUntil: {},
    fpFails: {},
    fpLockedUntil: {},
    fpDailyAccess: { date: new Date().toISOString().slice(0, 10), count: 0 },
    parentOtpLockedUntil: {},
    parentOtpDailySend: {},
    nextComplaintSeq: 9,
    nextHwSeq: 7,
    nextSubSeq: 9,
    nextCourseSeq: 6,
    nextClassSeq: 12,
    nextHolidaySeq: 4,
    nextWindowSeq: 3
  };
}

function loadDB() {
  try {
    var raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      var parsed = JSON.parse(raw);
      if (parsed && parsed.users && parsed.classes && parsed.sessions) {
        return parsed;
      }
    }
  } catch (e) {
    // fallback to fresh seed
  }
  var fresh = createInitialDB();
  saveDB(fresh);
  return fresh;
}

function saveDB(db) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch (e) {
    // ignore quota errors
  }
}

function resetDB() {
  var fresh = createInitialDB();
  saveDB(fresh);
  return fresh;
}
