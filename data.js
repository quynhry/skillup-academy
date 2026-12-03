/* ==========================================================================
   SkillUp Academy – Data Model, Seed Data & LocalStorage Persistence
   Tuân thủ đầy đủ BR01 – BR15 (Quy trình Điểm danh AS-IS & TO-BE)
   ========================================================================== */

var STORAGE_KEY = "skillup_attendance_db_v8";
var DAY_MS = 86400000;
var HOUR_MS = 3600000;

var ROLE_LABELS = {
  gv: "Nhân sự lớp (Giảng viên)",
  tg: "Nhân sự lớp (Trợ giảng)",
  hv: "Học viên",
  gvu: "Giáo vụ",
  gvt: "Giáo vụ trưởng",
  coo: "Giám đốc vận hành (COO)",
  system: "Hệ thống"
};

var ROLE_SHORT = {
  gv: "Giảng viên",
  tg: "Trợ giảng",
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
    { id: "GVT001", email: "trang.lm@skillup.edu.vn", pass: "Abc12345", role: "gvt", name: "Lê Minh Trang", phone: "0912345678", status: "active", courses: [] },
    { id: "GVU001", email: "nam.dp@skillup.edu.vn", pass: "Abc12345", role: "gvu", name: "Đặng Phương Nam", phone: "0912668899", status: "active", courses: [] },
    { id: "GV001", email: "lan.nh@skillup.edu.vn", pass: "Abc12345", role: "gv", name: "ThS. Nguyễn Hoàng Lan", phone: "0983112233", status: "active", courses: ["Khóa 4: Tiền nâng cao", "Khóa 3: Trung cấp"] },
    { id: "TG001", email: "huy.pg@skillup.edu.vn", pass: "Abc12345", role: "tg", name: "Phạm Gia Huy", phone: "0974556677", status: "active", courses: ["Khóa 4: Tiền nâng cao", "Khóa 1: Foundation"] },
    { id: "HV001", email: "an.nm@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Nguyễn Minh An", phone: "0365112244", status: "active", courses: [] },
    { id: "HV002", email: "chau.tb@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Trần Bảo Châu", phone: "0389223355", status: "active", courses: [] },
    { id: "HV003", email: "dung.ld@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Lê Đức Dũng", phone: "0357334466", status: "active", courses: [] },
    { id: "HV004", email: "linh.pk@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Phạm Khánh Linh", phone: "0394445577", status: "active", courses: [] },
    { id: "HV005", email: "ha.vt@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Võ Thanh Hà", phone: "0372556688", status: "active", courses: [] },
    { id: "HV006", email: "huy.dq@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Đặng Quang Huy", phone: "0348667799", status: "active", courses: [] },
    { id: "HV007", email: "mai.bn@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Bùi Ngọc Mai", phone: "0336778800", status: "active", courses: [] },
    { id: "HV008", email: "khanh.hg@student.skillup.edu.vn", pass: "Abc12345", role: "hv", name: "Hoàng Gia Khánh", phone: "0325889911", status: "active", courses: [] },
    { id: "COO001", email: "huong.tt@skillup.edu.vn", pass: "Abc12345", role: "coo", name: "Trần Thu Hương", phone: "0904001122", status: "active", courses: [] },
    { id: "SYSTEM", email: "system@skillup.edu.vn", pass: "", role: "system", name: "Hệ thống", phone: "", status: "active", courses: [] }
  ];

  // droppedAt: timestamp khi học viên ngừng học (BR11)
  var classes = [
    {
      id: "IELTS-65-K12",
      name: "IELTS Intensive 6.5 – K12",
      level: "Khóa 4: Tiền nâng cao",
      schedule: "2–4–6",
      timeSlot: "18:30 – 20:30",
      room: "P302 – Cơ sở Chùa Bộc",
      staff: ["GV001", "TG001"],
      ended: false,
      students: [
        { id: "HV001", droppedAt: null },
        { id: "HV002", droppedAt: null },
        { id: "HV003", droppedAt: null },
        { id: "HV004", droppedAt: now - 8 * DAY_MS }, // Ngừng học sau Buổi 2 (BR11)
        { id: "HV005", droppedAt: null },
        { id: "HV008", droppedAt: null }
      ]
    },
    {
      id: "PRE-IELTS-K08",
      name: "Pre-IELTS 5.0 – K08",
      level: "Khóa 3: Trung cấp",
      schedule: "3–5–7",
      timeSlot: "19:00 – 21:00",
      room: "P204 – Cơ sở Chùa Bộc",
      staff: ["GV001"], // Chỉ GV001 phụ trách (test BR06)
      ended: false,
      students: [
        { id: "HV001", droppedAt: null },
        { id: "HV006", droppedAt: null },
        { id: "HV007", droppedAt: null }
      ]
    },
    {
      id: "FOUND-K05",
      name: "IELTS Foundation – K05",
      level: "Khóa 1: Foundation",
      schedule: "3–5–7",
      timeSlot: "18:00 – 20:00",
      room: "P105 – Cơ sở Chùa Bộc",
      staff: ["TG001"], // Chỉ TG001 phụ trách (test BR06)
      ended: false,
      students: [
        { id: "HV003", droppedAt: null },
        { id: "HV005", droppedAt: null },
        { id: "HV006", droppedAt: null },
        { id: "HV008", droppedAt: null }
      ]
    },
    {
      id: "FOUND-K02",
      name: "IELTS Foundation – K02",
      level: "Khóa 1: Foundation",
      schedule: "2–4–6",
      timeSlot: "18:30 – 20:30",
      room: "P201 – Cơ sở Chùa Bộc",
      staff: ["GV001", "TG001"],
      ended: true, // Lớp đã kết thúc (test BR09)
      students: [
        { id: "HV001", droppedAt: null },
        { id: "HV002", droppedAt: null },
        { id: "HV007", droppedAt: null }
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
    savedBy: "TG001",
    version: 2,
    results: { HV001: "P", HV002: "P", HV003: "P", HV004: "A", HV005: "P", HV008: "P" },
    auditLogs: [
      {
        id: "LOG-INIT-1",
        studentId: "HV003",
        from: "A",
        to: "P",
        reason: "Học viên vào lớp muộn 10 phút sau khi gọi tên, đã nhận phiếu mã trực tiếp từ trợ giảng.",
        by: "TG001",
        at: now - 9 * DAY_MS + 3 * HOUR_MS
      }
    ]
  }));

  sessions.push(buildSession(c1, {
    no: 3,
    offsetDays: -6,
    topic: "Listening – Section 3 & 4 Practice",
    status: "cancelled",
    cancelReason: "Trung tâm thông báo nghỉ lịch do bảo trì điện cơ sở Chùa Bộc."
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

  // Lớp 3: FOUND-K05 (Chỉ TG001 phụ trách)
  var c3 = classes[2];
  sessions.push(buildSession(c3, {
    no: 1,
    offsetDays: -4,
    topic: "Vocabulary – Academic Collocations",
    status: "saved",
    savedBy: "TG001",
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
    {
      id: "NT-1",
      to: "HV001",
      type: "info",
      title: "Kết quả điểm danh – IELTS Intensive 6.5 – K12 (Buổi 4)",
      body: "Bạn được ghi nhận trạng thái Vắng tại Buổi 4 (Speaking Part 2 – Cue Card Structuring).",
      at: now - 2 * DAY_MS + 2 * HOUR_MS,
      read: false
    },
    {
      id: "NT-2",
      to: "HV002",
      type: "warn",
      title: "Cảnh báo số buổi vắng – IELTS Intensive 6.5 – K12",
      body: "Bạn đã đạt 2 buổi Vắng tại lớp IELTS Intensive 6.5 – K12 (Buổi 1 và Buổi 4). Vui lòng chú ý chuyên cần để bảo đảm điều kiện cam kết đầu ra tại SkillUp Academy.",
      at: now - 2 * DAY_MS + 2 * HOUR_MS + 5000,
      read: false
    },
    {
      id: "NT-3",
      to: "HV003",
      type: "info",
      title: "Điều chỉnh điểm danh – IELTS Intensive 6.5 – K12 (Buổi 2)",
      body: "Kết quả điểm danh Buổi 2 của bạn đã được Trợ giảng Phạm Gia Huy điều chỉnh từ Vắng sang Có mặt.",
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
    }
  ];

  return {
    users: users,
    classes: classes,
    sessions: sessions,
    exams: exams,
    notifications: notifications,
    complaints: complaints,
    fails: {},
    lockedUntil: {},
    fpFails: {},
    fpLockedUntil: {},
    fpDailyAccess: { date: new Date().toISOString().slice(0, 10), count: 0 },
    nextComplaintSeq: 7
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
