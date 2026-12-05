/* ==========================================================================
   SkillUp Academy – Hệ thống Quản lý Điểm danh
   ========================================================================== */

var DB = loadDB();
if (typeof crsSyncGlobalCourseNames === "function") crsSyncGlobalCourseNames();

var REMEMBER_KEY = "skillup_remembered_user";

function getInitialRememberedId() {
  try {
    if (typeof window !== "undefined" && window.location && window.location.search) {
      var p = new URLSearchParams(window.location.search).get("saved");
      if (p) return p.trim().toUpperCase();
    }
  } catch (e) {}
  return localStorage.getItem(REMEMBER_KEY) || null;
}

function genCaptchaCode() {
  var chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  var s = "";
  for (var i = 0; i < 5; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

function renderCaptchaSvg(code) {
  var rots = [-10, 8, -6, 11, -8];
  var ys = [29, 31, 28, 32, 29];
  var colors = ["#184e39", "#245d46", "#133f2e", "#2b6b50", "#184e39"];
  var letters = code.split("").map(function (ch, idx) {
    var x = 18 + idx * 23;
    return '<text x="' + x + '" y="' + ys[idx] + '" fill="' + colors[idx] + '" font-family="JetBrains Mono, monospace" font-size="21" font-weight="800" transform="rotate(' + rots[idx] + ' ' + x + ' ' + ys[idx] + ')">' + esc(ch) + '</text>';
  }).join("");
  return (
    '<svg width="132" height="44" viewBox="0 0 132 44" aria-label="Mã CAPTCHA">' +
      '<path d="M4,14 Q36,4 68,22 T128,12" fill="none" stroke="#9ac2ab" stroke-width="1.3" opacity="0.7"/>' +
      '<path d="M6,34 Q46,20 84,36 T126,26" fill="none" stroke="#b5d6c3" stroke-width="1.2" opacity="0.8"/>' +
      letters +
    '</svg>'
  );
}

var UI = {
  view: "login", // "login" | "forgot" | "app"
  userId: null,
  rememberedId: getInitialRememberedId(),
  loginDraft: { id: "", pw: "", remember: false, captcha: "" },
  logoutNotice: false,
  sessionNotice: null, // null | { kind: "ok" | "warn", text: "" }
  sessionWarnTimerId: null,
  sessionWarnSec: 0,
  requireCaptcha: false,
  captchaCode: genCaptchaCode(),
  nav: "attendance", // "overview" | "attendance" | "complaints" | "audit" | "password"
  theme: localStorage.getItem("skillup_theme") || "light",
  sidebarCollapsed: localStorage.getItem("skillup_sidebar_collapsed") === "1",
  fp: {
    step: "form",
    userId: "",
    email: "",
    captcha: "",
    requireCaptcha: false,
    captchaCode: "",
    fails: 0,
    otp: "",
    otpExpiresAt: 0,
    otpExpired: false,
    otpInput: "",
    resendWaitSec: 0,
    tempPass: ""
  },
  fpTimerId: null,
  cpDraft: { op: "", np: "", cp: "" },
  staff: {
    classId: null,
    classSearch: "",
    classFilter: "all",
    tab: "need", // "need" | "soon" | "hist"
    histMode: "session", // "session" | "student"
    sessionId: null,
    studentId: null,
    ticks: {},
    search: ""
  },
  student: {
    classId: null,
    classSearch: "",
    classFilter: "all",
    statusFilter: "all"
  },
  complaint: {
    mode: "list", // "list" | "create" | "detail"
    selectedCode: null,
    search: "",
    filterType: "all",
    filterStatus: "all",
    draft: {
      classId: "",
      type: "attendance", // "attendance" | "exam" | "other"
      sessionId: "",
      attendanceCode: "",
      examId: "",
      title: "",
      detail: "",
      attachments: []
    },
    attemptMap: {}
  },
  userMgmt: {
    mode: "list", // "list" | "create"
    search: "",
    filterRole: "all",
    draft: {
      role: "gvu", // "gvt" | "gvu" | "staff"
      staffSubRole: "gv", // "gv" | "tg"
      name: "",
      email: "",
      phone: "",
      courses: []
    }
  },
  classMgmt: {
    courseFilter: "all"
  },
  hw: null,
  courses: null,
  prof: null,
  modal: null,
  drawer: null,
  adjDraft: null
};

document.documentElement.setAttribute("data-theme", UI.theme);

/* ==================== Crisp SVG Icons ==================== */
function ic(name, cls) {
  var c = "ic" + (cls ? " " + cls : "");
  var map = {
    home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
    clipboard: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    key: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    file: '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
    printer: '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    checkBox: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="m9 12 2 2 4-4"/>',
    edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
    search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
    arrowLeft: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
    arrowRight: '<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>',
    history: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/>',
    flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>',
    ban: '<circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/>',
    book: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
    msg: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    award: '<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>',
    video: '<polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/>',
    barChart: '<line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/><line x1="6" y1="20" x2="6" y2="16"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
    repeat: '<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
    panelLeft: '<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="9" y1="3" x2="9" y2="21"/>',
    menu: '<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    send: '<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>',
    folder: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
    chevronDown: '<polyline points="6 9 12 15 18 9"/>'
  };
  return '<svg class="' + c + '" viewBox="0 0 24 24" aria-hidden="true">' + (map[name] || "") + '</svg>';
}

/* ==================== Helpers ==================== */
function $(id) { return document.getElementById(id); }

function esc(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getUser(id) { return DB.users.find(function (u) { return u.id === id; }) || null; }
function currentUser() { return getUser(UI.userId); }
function isStaffRole(role) { return role === "gv" || role === "tg"; }
function getClass(id) { return DB.classes.find(function (c) { return c.id === id; }) || null; }
function getSession(id) { return DB.sessions.find(function (s) { return s.id === id; }) || null; }
function getStudentEntry(cls, studentId) { return cls.students.find(function (st) { return st.id === studentId; }) || null; }
function getStudentClasses(studentId) { return (DB.classes || []).filter(function (c) { return c.status !== "draft" && !!getStudentEntry(c, studentId); }); }
function getStaffClasses(staffId) { return (DB.classes || []).filter(function (c) { return c.status !== "draft" && (c.staff || []).indexOf(staffId) !== -1; }); }
function isStudentActiveAt(stuEntry, timestamp) { return !stuEntry.droppedAt || timestamp <= stuEntry.droppedAt; }

function getSessionGroup(s) {
  if (s.status === "cancelled") return "cancelled";
  if (s.status === "saved") return "hist";
  return s.startTime <= Date.now() ? "need" : "soon";
}

function formatDate(ts) {
  return new Date(ts).toLocaleDateString("vi-VN", {
    weekday: "short", day: "2-digit", month: "2-digit", year: "numeric"
  });
}

function formatDateShort(ts) {
  return new Date(ts).toLocaleDateString("vi-VN", {
    day: "2-digit", month: "2-digit", year: "numeric"
  });
}

function formatDateTime(ts) {
  return new Date(ts).toLocaleString("vi-VN", {
    hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric"
  });
}

function dateTileParts(ts) {
  var d = new Date(ts);
  var wdays = ["CHỦ NHẬT", "THỨ HAI", "THỨ BA", "THỨ TƯ", "THỨ NĂM", "THỨ SÁU", "THỨ BẢY"];
  return {
    month: "THÁNG " + (d.getMonth() + 1),
    day: String(d.getDate()).padStart(2, "0"),
    weekday: wdays[d.getDay()]
  };
}

function maskEmail(email) {
  var parts = String(email || "").split("@");
  if (parts.length !== 2) return email;
  var name = parts[0];
  return (name.length > 2 ? name.slice(0, 2) + "***" : name[0] + "***") + "@" + parts[1];
}

function firstName(full) {
  var parts = String(full || "").trim().split(/\s+/);
  return parts[parts.length - 1] || full;
}

function initials(name) {
  var parts = String(name || "").trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[parts.length - 2][0] + parts[parts.length - 1][0]).toUpperCase();
}

function isCodeExpired(session) {
  if (!session || session.status !== "saved" || !session.savedAt) return false;
  return (session.savedAt + 7 * DAY_MS) < Date.now();
}

function daysLeftForCode(session) {
  if (!session || !session.savedAt) return 0;
  var diff = (session.savedAt + 7 * DAY_MS) - Date.now();
  return Math.max(0, Math.ceil(diff / DAY_MS));
}

function countStudentClassStats(studentId, classId) {
  var list = DB.sessions.filter(function (s) {
    return s.classId === classId && s.status === "saved" && (s.results[studentId] === "P" || s.results[studentId] === "A");
  });
  var present = 0;
  var absent = 0;
  list.forEach(function (s) {
    if (s.results[studentId] === "P") present++;
    else if (s.results[studentId] === "A") absent++;
  });
  return { total: list.length, present: present, absent: absent };
}

function pushNotification(toUserId, title, body, type) {
  DB.notifications.unshift({
    id: "NT-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
    to: toUserId,
    type: type || "info",
    title: title,
    body: body,
    at: Date.now(),
    read: false
  });
}

function checkAbsenceWarningBR15(studentId, classId, prevAbsentCount) {
  var stats = countStudentClassStats(studentId, classId);
  var cls = getClass(classId);
  if (stats.absent === 2 && prevAbsentCount < 2) {
    pushNotification(
      studentId,
      "Cảnh báo số buổi vắng – " + cls.name,
      "Bạn đã đạt 2 buổi Vắng tại lớp " + cls.name + ". Vui lòng lưu ý chuyên cần để bảo đảm điều kiện cam kết đầu ra tại SkillUp Academy.",
      "warn"
    );
    return "warned";
  }
  if (prevAbsentCount >= 2 && stats.absent < 2) {
    pushNotification(
      studentId,
      "Cập nhật số buổi vắng – " + cls.name,
      "Sau khi điều chỉnh kết quả điểm danh, số buổi Vắng của bạn tại lớp " + cls.name + " đã cập nhật còn " + stats.absent + " buổi.",
      "info"
    );
    return "cleared";
  }
  return null;
}

function toast(text) {
  var c = $("toast-container");
  if (!c) return;
  var el = document.createElement("div");
  el.className = "toast";
  el.textContent = text;
  c.appendChild(el);
  setTimeout(function () { el.remove(); }, 3600);
}

function setFormMsg(text, kind) {
  var m = $("form-msg");
  if (!m) return;
  m.className = "alert form-msg show " + (kind === "ok" ? "alert-ok" : "alert-er");
  m.innerHTML = ic(kind === "ok" ? "check" : "alert") + '<div>' + esc(text) + '</div>';
}

function checkPasswordRules(pw) {
  return {
    len: pw.length >= 8,
    let: /[A-Za-z]/.test(pw),
    num: /\d/.test(pw),
    spec: /[^A-Za-z0-9]/.test(pw)
  };
}

function validateNewPassword(np, cp, oldPass) {
  var r = checkPasswordRules(np);
  if (!r.len || !r.let || !r.num || !r.spec) return "Mật khẩu mới phải có ít nhất 8 ký tự, gồm chữ cái, chữ số và 1 ký tự đặc biệt.";
  if (np !== cp) return "Mật khẩu nhập lại không khớp với mật khẩu mới.";
  if (np === oldPass) return "Mật khẩu mới không được trùng mật khẩu hiện tại.";
  return "";
}

function toggleTheme() {
  UI.theme = UI.theme === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", UI.theme);
  localStorage.setItem("skillup_theme", UI.theme);
  render();
}

if (typeof window !== "undefined" && window.addEventListener) {
  window.addEventListener("keydown", function (e) {
    if (e.ctrlKey && e.shiftKey && (e.key === "R" || e.key === "r")) {
      e.preventDefault();
      DB = resetDB();
      UI.staff = { classId: null, tab: "need", histMode: "session", sessionId: null, studentId: null, ticks: {}, search: "" };
      UI.student = { classId: null, lookupCode: "", foundSessionId: null };
      UI.modal = null;
      UI.drawer = null;
      toast("Đã đặt lại dữ liệu ban đầu.");
      render();
    }
  });
}

/* ==================== Schedule Helper (BR02 / Step 17) ==================== */
function getAllExistingCodesSet() {
  var map = {};
  DB.sessions.forEach(function (s) {
    Object.keys(s.codes || {}).forEach(function (k) { map[s.codes[k]] = true; });
  });
  return map;
}

function computeNextSessionDate(cls) {
  var clsSessions = DB.sessions.filter(function (s) { return s.classId === cls.id; });
  var maxTime = clsSessions.reduce(function (m, s) { return Math.max(m, s.startTime); }, Date.now());
  var d = new Date(maxTime + 2 * DAY_MS);
  if (d.getDay() === 0) d = new Date(d.getTime() + DAY_MS);
  return d.getTime();
}

function addUpcomingSessionForClass(classId, silent) {
  var cls = getClass(classId);
  if (!cls || cls.ended) return null;
  var clsSessions = DB.sessions.filter(function (s) { return s.classId === classId; });
  var nonCancelled = clsSessions.filter(function (s) { return s.status !== "cancelled"; }).length;
  var maxSessions = cls.totalSessions || 24;
  if (nonCancelled >= maxSessions) return null;
  var nextNo = clsSessions.reduce(function (m, s) { return Math.max(m, s.no); }, 0) + 1;
  var nextTime = computeNextSessionDate(cls);
  var used = getAllExistingCodesSet();
  var sampleTopics = [
    "Writing Task 2 – Problem & Solution Essays",
    "Speaking Part 3 – Abstract Discussion & Fluency",
    "Reading – Sentence Completion & Inference",
    "Listening – Academic Lecture Note-taking",
    "Grammar & Lexical Resource Consolidation"
  ];
  var s = {
    id: cls.id + "-B" + nextNo,
    classId: cls.id,
    no: nextNo,
    topic: sampleTopics[(nextNo - 1) % sampleTopics.length],
    startTime: nextTime,
    status: "pending",
    cancelReason: "",
    codes: {},
    results: {},
    savedAt: null,
    savedBy: null,
    version: 1,
    auditLogs: []
  };

  cls.students.forEach(function (stu) {
    if (isStudentActiveAt(stu, nextTime)) s.codes[stu.id] = genCode(used);
  });

  DB.sessions.push(s);
  saveDB(DB);
  if (!silent) {
    toast("Đã cập nhật Buổi " + nextNo + " vào danh sách Buổi học sắp tới và sinh mã điểm danh tự động.");
    render();
  }
  return s;
}

function ensureUpcomingSessionsForClass(classId, targetCount) {
  var cls = getClass(classId);
  if (!cls || cls.ended) return 0;
  var goal = typeof targetCount === "number" ? targetCount : 3;
  var maxSessions = cls.totalSessions || 24;
  var addedCount = 0;
  var guard = 0;
  while (guard < 10) {
    var clsSessions = DB.sessions.filter(function (x) { return x.classId === cls.id; });
    var upcomingCount = clsSessions.filter(function (x) { return getSessionGroup(x) === "soon"; }).length;
    var nonCancelled = clsSessions.filter(function (x) { return x.status !== "cancelled"; }).length;
    if (upcomingCount >= goal || nonCancelled >= maxSessions) break;
    var added = addUpcomingSessionForClass(cls.id, true);
    if (!added) break;
    addedCount++;
    guard++;
  }
  return addedCount;
}

/* ==================== Auth Actions ==================== */
function loginAs(u) {
  fpStopTimer();
  if (typeof hwStopTimer === "function") hwStopTimer();
  if (typeof profStopTimer === "function") profStopTimer();
  UI.hw = typeof hwDefaultState === "function" ? hwDefaultState() : null;
  UI.courses = typeof crsDefaultState === "function" ? crsDefaultState() : null;
  UI.prof = typeof profDefaultState === "function" ? profDefaultState() : null;
  UI.userId = u.id;
  UI.view = "app";
  UI.nav = u.mustChangePass
    ? "password"
    : (u.role === "gvt") ? "users" : (u.role === "gvu") ? "complaints" : (u.role === "coo") ? "reports" : "overview";
  UI.modal = null;
  UI.drawer = null;
  UI.staff = { classId: null, classSearch: "", classFilter: "all", tab: "need", histMode: "session", sessionId: null, studentId: null, ticks: {}, search: "" };
  UI.student = { classId: null, classSearch: "", classFilter: "all", statusFilter: "all" };
  UI.complaint = {
    mode: "list",
    selectedCode: null,
    search: "",
    filterType: "all",
    filterStatus: "all",
    draft: { classId: "", type: "attendance", sessionId: "", attendanceCode: "", examId: "", title: "", detail: "", attachments: [] },
    attemptMap: {}
  };
  UI.userMgmt = {
    mode: "list",
    search: "",
    filterRole: "all",
    draft: { role: "gvu", staffSubRole: "gv", name: "", email: "", phone: "", courses: [] }
  };
  render();
}

function setFieldError(inputId, msg) {
  var el = $(inputId);
  var errEl = $(inputId + "-err");
  if (el) el.classList.add("is-error");
  if (errEl) {
    errEl.innerHTML = '<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg><span>' + esc(msg) + '</span>';
    errEl.className = "field-error show";
  }
}

function clearFieldError(inputId) {
  var el = $(inputId);
  var errEl = $(inputId + "-err");
  if (el) el.classList.remove("is-error");
  if (errEl) {
    errEl.innerHTML = "";
    errEl.className = "field-error";
  }
}

function clearFormMsg() {
  var m = $("form-msg");
  if (m) {
    m.className = "form-msg";
    m.innerHTML = "";
  }
}

function openAuthErrorPopup(title, message, lockedUserId, kind) {
  var isWarn = kind === "warn";
  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="popup-alert-box">' +
        '<button type="button" class="popup-close-x" onclick="closeModal()" aria-label="Đóng">' + ic("x") + '</button>' +
        '<div class="popup-icon-circle ' + (isWarn ? "warn" : "") + '">' + ic(isWarn ? "alert" : "x", "ic-lg") + '</div>' +
        '<h3>' + esc(title) + '</h3>' +
        '<p>' + esc(message) + '</p>' +
        '<div class="popup-alert-actions">' +
          (lockedUserId
            ? '<button type="button" class="btn btn-ghost" onclick="closeModal()">Đóng</button>' +
              '<button type="button" class="btn btn-primary" onclick="openForgotPassword(\'' + esc(lockedUserId) + '\')">Quên mật khẩu</button>'
            : '<button type="button" class="btn btn-primary" style="min-width:140px;" onclick="closeModal()">Đóng</button>') +
        '</div>' +
      '</div>' +
    '</div>';
  render();
}

function refreshCaptcha() {
  UI.captchaCode = genCaptchaCode();
  var box = $("captcha-visual");
  if (box) box.innerHTML = renderCaptchaSvg(UI.captchaCode);
  var inp = $("login-captcha");
  if (inp) inp.value = "";
  UI.loginDraft.captcha = "";
  clearFieldError("login-captcha");
}

function doLogin(e) {
  if (e) e.preventDefault();
  clearFormMsg();
  var rememberedUser = UI.rememberedId ? getUser(UI.rememberedId) : null;
  var id = rememberedUser ? rememberedUser.id : ((($("login-id") && $("login-id").value) || "").trim().toUpperCase());
  var pw = ($("login-pw") && $("login-pw").value) || "";
  var cap = ($("login-captcha") && $("login-captcha").value || "").trim().toUpperCase();
  var rememberChecked = !!($("login-remember") && $("login-remember").checked);
  UI.loginDraft = { id: rememberedUser ? "" : (($("login-id") && $("login-id").value) || ""), pw: pw, remember: rememberChecked, captcha: cap };

  var hasMissing = false;
  if (!rememberedUser) {
    if (!id) {
      setFieldError("login-id", "Trường này là bắt buộc");
      hasMissing = true;
    } else {
      clearFieldError("login-id");
    }
  }
  if (!pw) {
    setFieldError("login-pw", "Trường này là bắt buộc");
    hasMissing = true;
  } else {
    clearFieldError("login-pw");
  }
  if (UI.requireCaptcha) {
    if (!cap) {
      setFieldError("login-captcha", "Trường này là bắt buộc");
      hasMissing = true;
    } else {
      clearFieldError("login-captcha");
    }
  }
  if (hasMissing) return;

  if (UI.requireCaptcha && cap !== UI.captchaCode) {
    UI.captchaCode = genCaptchaCode();
    return openAuthErrorPopup(
      "Lỗi",
      "Mã CAPTCHA không chính xác. Vui lòng kiểm tra và thử lại",
      null
    );
  }

  var u = DB.users.find(function (x) { return x.id.toUpperCase() === id; });
  if (u && (u.status === "deleted" || u.status === "inactive")) {
    return openAuthErrorPopup(
      "Tài khoản không khả dụng",
      "Tài khoản này đã bị xóa hoặc thu hồi quyền truy cập khỏi hệ thống.",
      null
    );
  }
  DB.lockedUntil = DB.lockedUntil || {};
  if (u && DB.lockedUntil[u.id] && Date.now() >= DB.lockedUntil[u.id]) {
    delete DB.lockedUntil[u.id];
    DB.fails[u.id] = 0;
    saveDB(DB);
  }

  if (u && DB.lockedUntil[u.id] && Date.now() < DB.lockedUntil[u.id]) {
    return openAuthErrorPopup(
      "Lỗi",
      "Bạn đã vượt quá số lần thử cho phép (5 lần). Vui lòng thử lại sau 15 phút hoặc sử dụng chức năng Quên mật khẩu để đặt lại mật khẩu mới.",
      u.id
    );
  }
  if (!u || u.pass !== pw) {
    var failKey = u ? u.id : ("_UNKNOWN_" + id);
    var nextFails = (DB.fails[failKey] || 0) + 1;
    DB.fails[failKey] = nextFails;
    if (nextFails >= 3) {
      UI.requireCaptcha = true;
      UI.captchaCode = genCaptchaCode();
      UI.loginDraft.captcha = "";
    }
    if (u && nextFails >= 5) {
      DB.lockedUntil[u.id] = Date.now() + 15 * 60 * 1000;
      saveDB(DB);
      return openAuthErrorPopup(
        "Lỗi",
        "Bạn đã vượt quá số lần thử cho phép (5 lần). Vui lòng thử lại sau 15 phút hoặc sử dụng chức năng Quên mật khẩu để đặt lại mật khẩu mới.",
        u.id
      );
    }
    saveDB(DB);
    if (nextFails >= 3) {
      var remaining = Math.max(1, 5 - nextFails);
      return openAuthErrorPopup(
        "Chú ý",
        "Bạn đã nhập sai thông tin đăng nhập " + nextFails + " lần. Còn " + remaining + " lần thử trước khi tài khoản của bạn bị khóa trong 15 phút.",
        null,
        "warn"
      );
    }
    return openAuthErrorPopup(
      "Lỗi",
      "Thông tin đăng nhập không chính xác. Vui lòng kiểm tra thông tin của bạn và thử lại",
      null
    );
  }

  if (!rememberedUser) {
    if (rememberChecked) {
      UI.rememberedId = u.id;
      localStorage.setItem(REMEMBER_KEY, u.id);
    } else {
      UI.rememberedId = null;
      localStorage.removeItem(REMEMBER_KEY);
    }
  }

  DB.fails[u.id] = 0;
  if (DB.lockedUntil) delete DB.lockedUntil[u.id];
  UI.requireCaptcha = false;
  UI.logoutNotice = false;
  UI.sessionNotice = null;
  UI.loginDraft = { id: "", pw: "", remember: false, captcha: "" };
  saveDB(DB);
  loginAs(u);
}

function useOtherAccount() {
  UI.rememberedId = null;
  UI.loginDraft = { id: "", pw: "", remember: false };
  localStorage.removeItem(REMEMBER_KEY);
  try {
    if (typeof window !== "undefined" && window.history && window.location && window.location.search) {
      window.history.replaceState({}, "", window.location.pathname);
    }
  } catch (e) {}
  render();
}

function sessionStopWarnTimer() {
  if (UI.sessionWarnTimerId) {
    clearInterval(UI.sessionWarnTimerId);
    UI.sessionWarnTimerId = null;
  }
}

function hasUnsavedSessionData() {
  if (UI.staff && UI.staff.ticks && Object.keys(UI.staff.ticks).length > 0) return true;
  if (UI.hw && (UI.hw.mode === "take" || UI.hw.mode === "create_manual" || UI.hw.mode === "create_ai" || UI.hw.mode === "grade")) return true;
  if (UI.prof && UI.prof.mode === "edit") return true;
  if (UI.courses && (UI.courses.mode === "create" || UI.courses.mode === "edit")) return true;
  if (UI.complaint && UI.complaint.mode === "create") return true;
  if (UI.userMgmt && UI.userMgmt.mode === "create") return true;
  return false;
}

function openLogoutConfirmModal() {
  var u = currentUser();
  if (!u) return doLogout();

  // HĐ2: Kiểm tra có dữ liệu chưa lưu
  if (!hasUnsavedSessionData()) {
    return confirmLogout("Bạn đã đăng xuất khỏi hệ thống thành công.");
  }

  // HĐ2-HĐ3: Có dữ liệu chưa lưu -> cảnh báo mất dữ liệu ("Quay lại" / "Xác nhận")
  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="popup-alert-box">' +
        '<button type="button" class="popup-close-x" onclick="closeModal()" aria-label="Đóng">' + ic("x") + '</button>' +
        '<div class="popup-icon-circle warn">' + ic("alert", "ic-lg") + '</div>' +
        '<h3>Cảnh báo mất dữ liệu chưa lưu</h3>' +
        '<p>Bạn đang có thay đổi hoặc bài làm chưa được lưu trên màn hình. Nếu đăng xuất ngay bây giờ, toàn bộ dữ liệu tạm chưa lưu sẽ bị xóa.</p>' +
        '<div class="popup-alert-actions">' +
          '<button type="button" class="btn btn-ghost" style="min-width:115px;" onclick="closeModal()">Quay lại</button>' +
          '<button type="button" class="btn btn-primary" style="min-width:125px;" onclick="confirmLogout(\'Đã hủy phiên làm việc và xóa dữ liệu tạm. Vui lòng đăng nhập lại để tiếp tục.\')">Xác nhận</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  render();
}

function openSessionExpiringModal(startSec) {
  sessionStopWarnTimer();
  UI.sessionWarnSec = startSec != null ? startSec : 119;
  var mm = String(Math.floor(UI.sessionWarnSec / 60)).padStart(2, "0");
  var ss = String(UI.sessionWarnSec % 60).padStart(2, "0");
  UI.modal =
    '<div class="modal-backdrop">' +
      '<div class="popup-alert-box">' +
        '<div class="popup-icon-circle warn">' + ic("clock", "ic-lg") + '</div>' +
        '<h3>Cảnh báo sắp hết phiên làm việc</h3>' +
        '<p>Hệ thống ghi nhận bạn không có thao tác trong thời gian quy định. Phiên làm việc sẽ tự động kết thúc sau <b id="sess-warn-clock" style="font-family:var(--font-mono);color:#b25319;">' + mm + ':' + ss + '</b>.</p>' +
        '<div class="popup-alert-actions">' +
          '<button type="button" class="btn btn-ghost" onclick="confirmLogout(\'Phiên làm việc đã hết hạn do không có thao tác. Vui lòng đăng nhập lại.\',\'warn\')">Đăng xuất</button>' +
          '<button type="button" class="btn btn-primary" style="min-width:155px;" onclick="extendActiveSession()">Tiếp tục làm việc</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  if (typeof setInterval !== "undefined") {
    UI.sessionWarnTimerId = setInterval(function () {
      if (!UI.modal || UI.view !== "app") {
        sessionStopWarnTimer();
        return;
      }
      UI.sessionWarnSec -= 1;
      if (UI.sessionWarnSec <= 0) {
        sessionStopWarnTimer();
        confirmLogout("Phiên làm việc đã hết hạn do không có thao tác. Vui lòng đăng nhập lại.", "warn");
        return;
      }
      var el = $("sess-warn-clock");
      if (el) {
        el.textContent = String(Math.floor(UI.sessionWarnSec / 60)).padStart(2, "0") + ":" + String(UI.sessionWarnSec % 60).padStart(2, "0");
      }
    }, 1000);
  }
  render();
}

function extendActiveSession() {
  sessionStopWarnTimer();
  UI.modal = null;
  render();
  toast("Đã gia hạn phiên làm việc thành công.");
}

function openSessionInvalidModal(reasonType) {
  sessionStopWarnTimer();
  var isPw = reasonType === "password";
  var msg = isPw
    ? "Mật khẩu của tài khoản này vừa được thay đổi thành công. Để đảm bảo an toàn, phiên làm việc hiện tại đã bị chấm dứt. Vui lòng đăng nhập lại bằng mật khẩu mới."
    : "Tài khoản của bạn vừa được đăng nhập thành công trên một thiết bị khác. Phiên làm việc trên thiết bị này không còn hiệu lực và đã bị vô hiệu hóa.";
  UI.modal =
    '<div class="modal-backdrop">' +
      '<div class="popup-alert-box">' +
        '<div class="popup-icon-circle">' + ic("lock", "ic-lg") + '</div>' +
        '<h3>Phiên làm việc không còn hiệu lực</h3>' +
        '<p>' + esc(msg) + '</p>' +
        '<div class="popup-alert-actions">' +
          '<button type="button" class="btn btn-primary" style="min-width:170px;" onclick="confirmLogout(\'' + (isPw ? "Phiên trước đã bị hủy do đổi mật khẩu. Vui lòng đăng nhập bằng mật khẩu mới." : "Phiên trên thiết bị cũ đã bị vô hiệu do đăng nhập ở thiết bị khác.") + '\',\'warn\')">Về trang đăng nhập ' + ic("arrowRight", "ic-sm") + '</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  render();
}

function confirmLogout(noticeText, noticeKind) {
  sessionStopWarnTimer();
  if (typeof fpStopTimer === "function") fpStopTimer();
  if (typeof hwStopTimer === "function") hwStopTimer();
  if (typeof profStopTimer === "function") profStopTimer();
  // HĐ4: Hủy phiên hiện tại, xóa toàn bộ dữ liệu tạm, chuyển về màn hình đăng nhập
  UI.userId = null;
  UI.view = "login";
  UI.loginDraft = { id: "", pw: "", remember: false, captcha: "" };
  UI.staff = { classId: null, classSearch: "", classFilter: "all", tab: "need", histMode: "session", sessionId: null, studentId: null, ticks: {}, search: "" };
  UI.hw = typeof hwDefaultState === "function" ? hwDefaultState() : null;
  UI.prof = typeof profDefaultState === "function" ? profDefaultState() : null;
  UI.courses = typeof crsDefaultState === "function" ? crsDefaultState() : null;
  UI.cpDraft = { op: "", np: "", cp: "" };
  UI.logoutNotice = true;
  UI.sessionNotice = {
    kind: noticeKind === "warn" ? "warn" : "ok",
    text: noticeText || "Bạn đã đăng xuất khỏi hệ thống thành công. Vui lòng đăng nhập lại để tiếp tục."
  };
  UI.modal = null;
  UI.drawer = null;
  render();
}

function doLogout() {
  sessionStopWarnTimer();
  if (typeof fpStopTimer === "function") fpStopTimer();
  if (typeof hwStopTimer === "function") hwStopTimer();
  if (typeof profStopTimer === "function") profStopTimer();
  UI.userId = null;
  UI.view = "login";
  UI.loginDraft = { id: "", pw: "", remember: false, captcha: "" };
  UI.logoutNotice = false;
  UI.sessionNotice = null;
  UI.modal = null;
  UI.drawer = null;
  render();
}

function togglePw(inputId, btn) {
  var el = $(inputId);
  if (!el) return;
  var showing = el.type === "text";
  el.type = showing ? "password" : "text";
  btn.innerHTML = ic(showing ? "eyeOff" : "eye");
}

function bindPasswordChecklist(inputId) {
  var el = $(inputId);
  if (!el) return;
  el.addEventListener("input", function () {
    cpUpdateFeState();
  });
}

function cpIsFeReady(op, np, cp) {
  var r = checkPasswordRules(np || "");
  return !!(op && op.length > 0 && r.len && r.let && r.num && r.spec && cp && cp === np && np !== op);
}

function cpUpdateFeState() {
  var opEl = $("cp-op");
  var npEl = $("cp-np");
  var cpEl = $("cp-cp");
  var op = opEl ? opEl.value : (UI.cpDraft.op || "");
  var np = npEl ? npEl.value : (UI.cpDraft.np || "");
  var cp = cpEl ? cpEl.value : (UI.cpDraft.cp || "");
  UI.cpDraft = { op: op, np: np, cp: cp };

  var r = checkPasswordRules(np);
  [
    ["pw-r1", "len", "Ít nhất 8 ký tự"],
    ["pw-r2", "let", "Có ít nhất 1 chữ cái"],
    ["pw-r3", "num", "Có ít nhất 1 chữ số"],
    ["pw-r4", "spec", "Có ít nhất 1 ký tự đặc biệt"]
  ].forEach(function (item) {
    var li = $(item[0]);
    if (!li) return;
    li.className = r[item[1]] ? "met" : "";
    li.textContent = (r[item[1]] ? "✓ " : "") + item[2];
  });

  if (cp.length > 0) {
    if (cp !== np) {
      setFieldError("cp-cp", "Mật khẩu nhập lại không khớp với mật khẩu mới.");
    } else {
      clearFieldError("cp-cp");
    }
  } else {
    clearFieldError("cp-cp");
  }

  var btn = $("cp-submit-btn");
  if (btn) {
    if (cpIsFeReady(op, np, cp)) btn.classList.add("is-ready");
    else btn.classList.remove("is-ready");
  }
}

function fpTodayKey() {
  var d = new Date();
  var y = d.getFullYear();
  var m = String(d.getMonth() + 1).padStart(2, "0");
  var day = String(d.getDate()).padStart(2, "0");
  return y + "-" + m + "-" + day;
}

function fpIncrementDailyAccess() {
  var today = fpTodayKey();
  if (!DB.fpDailyAccess || DB.fpDailyAccess.date !== today) {
    DB.fpDailyAccess = { date: today, count: 0 };
  }
  DB.fpDailyAccess.count += 1;
  saveDB(DB);
  return DB.fpDailyAccess.count;
}

function genNumericOtp() {
  var s = "";
  for (var i = 0; i < 6; i++) s += String(Math.floor(Math.random() * 10));
  return s;
}

function genTempPassword() {
  var digits = "23456789";
  var letters = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz";
  var specials = "@#$%&!";
  var p = "Sk";
  for (var i = 0; i < 3; i++) p += digits[Math.floor(Math.random() * digits.length)];
  p += specials[Math.floor(Math.random() * specials.length)];
  for (var j = 0; j < 2; j++) p += letters[Math.floor(Math.random() * letters.length)];
  return p;
}

function fpStopTimer() {
  if (UI.fpTimerId) {
    clearInterval(UI.fpTimerId);
    UI.fpTimerId = null;
  }
}

function fpFormatRemaining(ms) {
  var sec = Math.max(0, Math.ceil(ms / 1000));
  var mm = String(Math.floor(sec / 60)).padStart(2, "0");
  var ss = String(sec % 60).padStart(2, "0");
  return mm + ":" + ss;
}

function fpStartTimer() {
  fpStopTimer();
  if (typeof setInterval === "undefined") return;
  UI.fpTimerId = setInterval(function () {
    if (UI.view !== "forgot" || UI.fp.step !== "otp") {
      fpStopTimer();
      return;
    }
    if (UI.fp.resendWaitSec > 0) {
      UI.fp.resendWaitSec -= 1;
      var rBtn = $("fp-resend-btn");
      if (rBtn) {
        if (UI.fp.resendWaitSec > 0) {
          rBtn.disabled = true;
          rBtn.textContent = "Gửi lại mã (" + UI.fp.resendWaitSec + "s)";
        } else {
          rBtn.disabled = false;
          rBtn.textContent = "Gửi lại mã";
        }
      }
    }
    var rem = UI.fp.otpExpiresAt - Date.now();
    if (rem <= 0) {
      UI.fp.otpExpired = true;
      UI.fp.otp = "";
      UI.fp.resendWaitSec = 0;
      fpStopTimer();
      render();
      return;
    }
    var badge = $("fp-timer-badge");
    if (badge) badge.textContent = fpFormatRemaining(rem);
  }, 1000);
}

function fpGenerateCaptcha(forceFail) {
  if (forceFail) return { ok: false, code: "" };
  var code = genCaptchaCode();
  if (!code || code.length < 5) return { ok: false, code: "" };
  UI.fp.captchaCode = code;
  return { ok: true, code: code };
}

function openForgotPassword(prefillUserId) {
  fpStopTimer();
  UI.modal = null;
  var count = fpIncrementDailyAccess();
  var preId = prefillUserId ? String(prefillUserId).trim().toUpperCase() : "";
  UI.fp = {
    step: count >= 6 ? "limit_exceeded" : "form",
    userId: preId,
    email: "",
    captcha: "",
    requireCaptcha: false,
    captchaCode: "",
    fails: 0,
    otp: "",
    otpExpiresAt: 0,
    otpExpired: false,
    otpInput: "",
    resendWaitSec: 0,
    tempPass: ""
  };
  UI.view = "forgot";
  render();
}

function fpBackToLogin() {
  fpStopTimer();
  UI.modal = null;
  UI.view = "login";
  render();
}

function fpRefreshCaptcha() {
  var res = fpGenerateCaptcha(false);
  if (!res.ok) {
    UI.fp.step = "captcha_sys_err";
    render();
    return;
  }
  var box = $("fp-captcha-visual");
  if (box) box.innerHTML = renderCaptchaSvg(UI.fp.captchaCode);
  var inp = $("fp-captcha");
  if (inp) inp.value = "";
  UI.fp.captcha = "";
  clearFieldError("fp-captcha");
}

function openFpPopup(title, message, kind, actionHtml) {
  var isWarn = kind === "warn";
  var isOk = kind === "ok";
  var iconName = isOk ? "check" : isWarn ? "alert" : "x";
  var circleCls = isOk ? "ok" : isWarn ? "warn" : "";
  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="popup-alert-box">' +
        '<button type="button" class="popup-close-x" onclick="closeModal()" aria-label="Đóng">' + ic("x") + '</button>' +
        '<div class="popup-icon-circle ' + circleCls + '">' + ic(iconName, "ic-lg") + '</div>' +
        '<h3>' + esc(title) + '</h3>' +
        '<p>' + esc(message) + '</p>' +
        '<div class="popup-alert-actions">' +
          (actionHtml || '<button type="button" class="btn btn-primary" style="min-width:140px;" onclick="closeModal()">Đóng</button>') +
        '</div>' +
      '</div>' +
    '</div>';
  render();
}

function fpSubmitInfo(e) {
  if (e) e.preventDefault();
  clearFormMsg();
  var idVal = (($("fp-id") && $("fp-id").value) || "").trim().toUpperCase();
  var emailVal = (($("fp-email") && $("fp-email").value) || "").trim();
  var capVal = (($("fp-captcha") && $("fp-captcha").value) || "").trim().toUpperCase();

  UI.fp.userId = idVal;
  UI.fp.email = emailVal;
  UI.fp.captcha = capVal;

  var missing = false;
  if (!idVal) {
    setFieldError("fp-id", "Trường này là bắt buộc");
    missing = true;
  } else {
    clearFieldError("fp-id");
  }
  if (!emailVal) {
    setFieldError("fp-email", "Trường này là bắt buộc");
    missing = true;
  } else {
    clearFieldError("fp-email");
  }
  if (UI.fp.requireCaptcha) {
    if (!capVal) {
      setFieldError("fp-captcha", "Trường này là bắt buộc");
      missing = true;
    } else {
      clearFieldError("fp-captcha");
    }
  }
  if (missing) return;

  DB.fpLockedUntil = DB.fpLockedUntil || {};
  DB.fpFails = DB.fpFails || {};
  var u = DB.users.find(function (x) { return x.id.toUpperCase() === idVal && x.status !== "inactive" && x.status !== "deleted"; });
  var lockKey = u ? u.id : ("_FP_" + idVal);

  if (DB.fpLockedUntil[lockKey] && Date.now() >= DB.fpLockedUntil[lockKey]) {
    delete DB.fpLockedUntil[lockKey];
    DB.fpFails[lockKey] = 0;
    UI.fp.fails = 0;
    UI.fp.requireCaptcha = false;
    saveDB(DB);
  }
  if (DB.fpLockedUntil[lockKey] && Date.now() < DB.fpLockedUntil[lockKey]) {
    return openFpPopup(
      "Tài khoản đang bị tạm khóa",
      "Bạn đã nhập sai thông tin xác minh 5 lần. Tài khoản đã bị khóa tạm thời trong 15 phút. Sau 15 phút, vui lòng thực hiện lại chức năng Quên mật khẩu.",
      "er",
      '<button type="button" class="btn btn-primary" onclick="fpBackToLogin()">Về trang đăng nhập</button>'
    );
  }

  var infoMatch = !!(u && u.email && u.email.toLowerCase() === emailVal.toLowerCase());
  var captchaOk = !UI.fp.requireCaptcha || (capVal === UI.fp.captchaCode);

  if (infoMatch && captchaOk) {
    UI.fp.fails = 0;
    UI.fp.requireCaptcha = false;
    UI.fp.captcha = "";
    UI.fp.userId = u.id;
    UI.fp.email = u.email;
    UI.fp.otp = genNumericOtp();
    UI.fp.otpExpiresAt = Date.now() + 5 * 60 * 1000;
    UI.fp.otpExpired = false;
    UI.fp.otpInput = "";
    UI.fp.resendWaitSec = 60;
    UI.fp.step = "otp";
    DB.fpFails[u.id] = 0;
    saveDB(DB);
    fpStartTimer();
    render();
    return;
  }

  var nextFails = Math.max(UI.fp.fails || 0, DB.fpFails[lockKey] || 0) + 1;
  UI.fp.fails = nextFails;
  DB.fpFails[lockKey] = nextFails;

  if (nextFails >= 5) {
    var until = Date.now() + 15 * 60 * 1000;
    DB.fpLockedUntil[lockKey] = until;
    if (u) {
      DB.lockedUntil = DB.lockedUntil || {};
      DB.lockedUntil[u.id] = until;
    }
    saveDB(DB);
    return openFpPopup(
      "Tài khoản bị tạm khóa 15 phút",
      "Bạn đã nhập sai thông tin 5 lần liên tiếp. Tài khoản đã bị tạm khóa trong 15 phút. Sau 15 phút, vui lòng quay lại thực hiện chức năng Quên mật khẩu.",
      "er",
      '<button type="button" class="btn btn-primary" onclick="fpBackToLogin()">Về trang đăng nhập</button>'
    );
  }

  if (nextFails > 3 && nextFails < 5) {
    var capRes = fpGenerateCaptcha(false);
    saveDB(DB);
    if (!capRes.ok) {
      UI.fp.step = "captcha_sys_err";
      render();
      return;
    }
    UI.fp.requireCaptcha = true;
    UI.fp.captcha = "";
    return openFpPopup(
      "Chú ý",
      "Thông tin xác minh không chính xác (" + nextFails + "/5 lần). Hệ thống yêu cầu bổ sung mã xác thực CAPTCHA. Bạn còn 1 lần thử trước khi tài khoản bị tạm khóa 15 phút.",
      "warn"
    );
  }

  if (UI.fp.requireCaptcha) {
    var refreshRes = fpGenerateCaptcha(false);
    if (!refreshRes.ok) {
      UI.fp.step = "captcha_sys_err";
      render();
      return;
    }
    UI.fp.captcha = "";
  }
  saveDB(DB);
  return openFpPopup(
    "Thông tin không hợp lệ",
    UI.fp.requireCaptcha
      ? "Email, mã đăng nhập hoặc mã CAPTCHA không chính xác. Vui lòng kiểm tra và thử lại."
      : "Email hoặc mã đăng nhập không chính xác. Vui lòng kiểm tra thông tin và thử lại.",
    "er"
  );
}

function fpVerifyOtp(e) {
  if (e) e.preventDefault();
  clearFormMsg();
  var val = (($("fp-otp") && $("fp-otp").value) || "").trim();
  UI.fp.otpInput = val;

  if (!val) {
    setFieldError("fp-otp", "Trường này là bắt buộc");
    return;
  }
  clearFieldError("fp-otp");

  if (UI.fp.otpExpired || !UI.fp.otp || Date.now() > UI.fp.otpExpiresAt) {
    UI.fp.otpExpired = true;
    UI.fp.otp = "";
    fpStopTimer();
    return openFpPopup(
      "Mã xác thực đã hết hạn",
      "Mã xác thực bạn nhập đã hết thời gian hiệu lực và đã được hệ thống vô hiệu hóa. Vui lòng yêu cầu gửi lại mã xác thực mới.",
      "warn",
      '<button type="button" class="btn btn-ghost" onclick="closeModal()">Đóng</button>' +
      '<button type="button" class="btn btn-primary" onclick="fpResendFromExpired()">Gửi lại mã mới</button>'
    );
  }

  if (val !== UI.fp.otp) {
    fpStopTimer();
    UI.fp.otp = "";
    var capRes = fpGenerateCaptcha(false);
    if (!capRes.ok) {
      UI.fp.step = "captcha_sys_err";
      render();
      return;
    }
    UI.fp.requireCaptcha = true;
    UI.fp.captcha = "";
    UI.fp.step = "form";
    return openFpPopup(
      "Mã xác thực không chính xác",
      "Mã xác thực bạn nhập không đúng. Vui lòng nhập lại thông tin cùng mã CAPTCHA để xác minh và nhận mã mới.",
      "er"
    );
  }

  fpStopTimer();
  var u = getUser(UI.fp.userId);
  if (!u) {
    UI.fp.step = "form";
    render();
    return;
  }
  var tempPass = genTempPassword();
  u.pass = tempPass;
  u.mustChangePass = true;
  DB.fails[u.id] = 0;
  if (DB.lockedUntil) delete DB.lockedUntil[u.id];
  if (DB.fpFails) DB.fpFails[u.id] = 0;
  if (DB.fpLockedUntil) delete DB.fpLockedUntil[u.id];
  UI.requireCaptcha = false;
  saveDB(DB);

  UI.fp.otp = "";
  UI.fp.tempPass = tempPass;
  UI.fp.step = "temp_sent";
  render();
}

function fpResendFromExpired() {
  fpStopTimer();
  UI.modal = null;
  UI.fp.otp = "";
  UI.fp.otpExpired = true;
  var count = fpIncrementDailyAccess();
  if (count >= 6) {
    UI.fp.step = "limit_exceeded";
    render();
    return;
  }
  UI.fp.step = "form";
  UI.fp.otpInput = "";
  render();
  toast("Đã vô hiệu hóa mã xác thực cũ. Vui lòng xác nhận lại thông tin để nhận mã mới.");
}

function openFpEmailModal(kind) {
  var u = getUser(UI.fp.userId);
  var recipientName = u ? u.name : "Học viên / Nhân sự SkillUp";
  var recipientEmail = (u && u.email) || UI.fp.email || "user@skillup.edu.vn";
  var isE03 = kind === "E03";
  var subject = isE03
    ? "[SkillUp Academy] Mã xác thực khôi phục mật khẩu"
    : "[SkillUp Academy] Mật khẩu tạm thời cho tài khoản của bạn";
  var codeLabel = isE03 ? "MÃ XÁC THỰC (HIỆU LỰC 05 PHÚT)" : "MẬT KHẨU TẠM THỜI";
  var codeValue = isE03 ? (UI.fp.otp || "Đã vô hiệu") : (UI.fp.tempPass || "");
  var bodyIntro = isE03
    ? "Hệ thống SkillUp Academy vừa nhận được yêu cầu khôi phục mật khẩu cho tài khoản <b>" + esc(UI.fp.userId) + "</b>. Vui lòng sử dụng mã xác thực dưới đây để tiếp tục:"
    : "Yêu cầu khôi phục mật khẩu cho tài khoản <b>" + esc(UI.fp.userId) + "</b> đã được xác thực thành công. Hệ thống cấp mật khẩu tạm thời dưới đây để bạn đăng nhập:";
  var bodyNote = isE03
    ? "Mã xác thực có hiệu lực trong vòng <b>5 phút</b> kể từ thời điểm gửi. Không chia sẻ mã này cho bất kỳ ai."
    : "Vì lý do bảo mật, ngay sau khi đăng nhập bằng mật khẩu tạm thời này, hệ thống sẽ tự động chuyển bạn sang màn hình <b>Đổi mật khẩu</b> để thiết lập mật khẩu mới.";

  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="modal-box">' +
        '<div class="modal-head">' +
          '<div><h3>' + (isE03 ? "Email mã xác thực (E03)" : "Email nhận mật khẩu tạm (E07)") + '</h3><div class="text-muted">Hộp thư đến của ' + esc(recipientEmail) + '</div></div>' +
          '<button type="button" class="icon-btn" onclick="closeModal()">' + ic("x") + '</button>' +
        '</div>' +
        '<div class="fp-email-card">' +
          '<div class="fp-email-card-head">' +
            '<b>SkillUp Academy</b>' +
            '<span class="fp-email-tag">' + (isE03 ? "Biểu mẫu E03" : "Biểu mẫu E07") + '</span>' +
          '</div>' +
          '<div class="fp-email-meta">' +
            '<div><span>Từ:</span> <b>no-reply@skillup.edu.vn</b></div>' +
            '<div><span>Đến:</span> <b>' + esc(recipientName) + ' &lt;' + esc(recipientEmail) + '&gt;</b></div>' +
            '<div><span>Tiêu đề:</span> <b>' + esc(subject) + '</b></div>' +
          '</div>' +
          '<div class="fp-email-body">' +
            '<p style="margin:0 0 8px;">Xin chào <b>' + esc(recipientName) + '</b>,</p>' +
            '<p style="margin:0;">' + bodyIntro + '</p>' +
            '<div class="fp-email-code-box">' +
              '<span>' + codeLabel + '</span>' +
              '<strong>' + esc(codeValue) + '</strong>' +
            '</div>' +
            '<p style="margin:0;font-size:12px;color:#546a60;">' + bodyNote + '</p>' +
          '</div>' +
        '</div>' +
        '<div class="modal-foot">' +
          '<button type="button" class="btn btn-primary" onclick="closeModal()">Đóng</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  render();
}

function fpGoToLoginWithTemp() {
  fpStopTimer();
  UI.modal = null;
  UI.rememberedId = null;
  UI.requireCaptcha = false;
  UI.loginDraft = { id: UI.fp.userId || "", pw: "", remember: false, captcha: "" };
  UI.view = "login";
  render();
}

function cpFinishToLogin() {
  UI.modal = null;
  UI.cpDraft = { op: "", np: "", cp: "" };
  var lastId = UI.userId || "";
  UI.userId = null;
  UI.view = "login";
  UI.loginDraft = { id: UI.rememberedId ? "" : lastId, pw: "", remember: false, captcha: "" };
  UI.drawer = null;
  render();
}

function openCpSuccessModal(u) {
  var emailMasked = u && u.email ? maskEmail(u.email) : "";
  UI.modal =
    '<div class="modal-backdrop">' +
      '<div class="popup-alert-box">' +
        '<div class="popup-icon-circle ok">' + ic("check", "ic-lg") + '</div>' +
        '<h3>Cập nhật mật khẩu thành công</h3>' +
        '<p>Mật khẩu của bạn đã được thay đổi thành công' + (emailMasked ? ' và thông báo xác nhận đã được gửi tới email ' + esc(emailMasked) : '') + '. Vui lòng đăng nhập lại bằng mật khẩu mới.</p>' +
        '<div class="popup-alert-actions">' +
          '<button type="button" class="btn btn-primary" style="min-width:170px;" onclick="cpFinishToLogin()">Về trang đăng nhập ' + ic("arrowRight", "ic-sm") + '</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  render();
}

function openCpEmailE05Modal(u) {
  var recipientName = (u && u.name) || "Nguyễn Minh An";
  var recipientEmail = (u && u.email) || "an.nm@student.skillup.edu.vn";
  var uid = (u && u.id) || "HV001";
  var changedTime = formatDateTime(Date.now());
  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="modal-box">' +
        '<div class="modal-head">' +
          '<div><h3>Email thông báo đã đổi mật khẩu (E05)</h3><div class="text-muted">Hộp thư đến của ' + esc(recipientEmail) + '</div></div>' +
          '<button type="button" class="icon-btn" onclick="closeModal()">' + ic("x") + '</button>' +
        '</div>' +
        '<div class="fp-email-card">' +
          '<div class="fp-email-card-head">' +
            '<b>SkillUp Academy</b>' +
            '<span class="fp-email-tag">Biểu mẫu E05</span>' +
          '</div>' +
          '<div class="fp-email-meta">' +
            '<div><span>Từ:</span> <b>no-reply@skillup.edu.vn</b></div>' +
            '<div><span>Đến:</span> <b>' + esc(recipientName) + ' &lt;' + esc(recipientEmail) + '&gt;</b></div>' +
            '<div><span>Tiêu đề:</span> <b>[SkillUp Academy] Thông báo thay đổi mật khẩu thành công</b></div>' +
          '</div>' +
          '<div class="fp-email-body">' +
            '<p style="margin:0 0 10px;">Xin chào <b>' + esc(recipientName) + '</b>,</p>' +
            '<p style="margin:0 0 12px;">Mật khẩu tài khoản <b>' + esc(uid) + '</b> trên hệ thống SkillUp Academy của bạn vừa được cập nhật thành công vào lúc <b>' + esc(changedTime) + '</b>.</p>' +
            '<div class="alert alert-ok mb-12">' + ic("check") + '<div>Tài khoản của bạn đã được bảo vệ bằng mật khẩu mới. Vui lòng sử dụng mật khẩu mới cho lần đăng nhập tiếp theo.</div></div>' +
            '<p style="margin:0;font-size:12px;color:#546a60;">Nếu bạn không thực hiện thay đổi này, vui lòng sử dụng chức năng <b>Quên mật khẩu</b> ngay lập tức để bảo vệ tài khoản.</p>' +
          '</div>' +
        '</div>' +
        '<div class="modal-foot">' +
          '<button type="button" class="btn btn-primary" onclick="closeModal()">Đóng</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  render();
}

function doChangePassword(e) {
  if (e) e.preventDefault();
  clearFormMsg();
  var u = currentUser();
  if (!u) return;
  var op = ($("cp-op") && $("cp-op").value) || "";
  var np = ($("cp-np") && $("cp-np").value) || "";
  var cp = ($("cp-cp") && $("cp-cp").value) || "";
  UI.cpDraft = { op: op, np: np, cp: cp };

  var missing = false;
  if (!op) {
    setFieldError("cp-op", "Trường này là bắt buộc");
    missing = true;
  } else {
    clearFieldError("cp-op");
  }
  if (!np) {
    setFieldError("cp-np", "Trường này là bắt buộc");
    missing = true;
  } else {
    clearFieldError("cp-np");
  }
  if (!cp) {
    setFieldError("cp-cp", "Trường này là bắt buộc");
    missing = true;
  } else {
    clearFieldError("cp-cp");
  }
  if (missing) return;

  if (op !== u.pass) {
    setFieldError("cp-op", "Mật khẩu hiện tại không chính xác");
    return openFpPopup(
      "Lỗi",
      "Mật khẩu hiện tại không chính xác. Vui lòng kiểm tra thông tin và thử lại.",
      "er"
    );
  }

  var r = checkPasswordRules(np);
  if (!r.len || !r.let || !r.num || !r.spec) {
    setFieldError("cp-np", "Mật khẩu mới phải có ít nhất 8 ký tự, gồm chữ cái, chữ số và 1 ký tự đặc biệt.");
    return;
  }
  if (np === u.pass) {
    setFieldError("cp-np", "Mật khẩu mới không được trùng với mật khẩu hiện tại.");
    return;
  }
  if (np !== cp) {
    setFieldError("cp-cp", "Mật khẩu nhập lại không khớp với mật khẩu mới.");
    return;
  }

  u.pass = np;
  u.mustChangePass = false;
  pushNotification(
    u.id,
    "Đổi mật khẩu thành công",
    "Mật khẩu tài khoản " + u.id + " đã được cập nhật thành công. Email xác nhận đã được gửi tới " + u.email + ".",
    "info"
  );
  saveDB(DB);
  UI.cpDraft = { op: "", np: "", cp: "" };
  openCpSuccessModal(u);
}

function navigateTo(key) {
  var u = currentUser();
  if (u && u.mustChangePass && key !== "password") {
    UI.nav = "password";
    toast("Vui lòng đổi mật khẩu mới trước khi tiếp tục sử dụng hệ thống.", "warn");
    render();
    return;
  }
  UI.nav = key;
  if (key === "attendance") {
    UI.staff.classId = null;
    UI.staff.sessionId = null;
    UI.staff.studentId = null;
    UI.staff.ticks = {};
    UI.staff.search = "";
    UI.student.classId = null;
    UI.student.statusFilter = "all";
  } else if (key === "complaints") {
    UI.complaint.mode = "list";
    UI.complaint.selectedCode = null;
    UI.complaint.filterType = "all";
    UI.complaint.filterStatus = "all";
  } else if (key === "users") {
    UI.userMgmt.mode = "list";
    UI.userMgmt.search = "";
    UI.userMgmt.filterRole = "all";
  } else if (key === "homework") {
    if (typeof hwStopTimer === "function") hwStopTimer();
    UI.hw = typeof hwDefaultState === "function" ? hwDefaultState() : null;
  } else if (key === "courses") {
    UI.courses = typeof crsDefaultState === "function" ? crsDefaultState() : null;
  } else if (key === "profile") {
    if (typeof profStopTimer === "function") profStopTimer();
    UI.prof = typeof profDefaultState === "function" ? profDefaultState() : null;
  } else if (key === "classes") {
    if (typeof clsInitState === "function") {
      clsInitState();
      UI.cls.mode = "list";
      UI.cls.topTab = "list";
    }
  } else if (key === "retake") {
    if (typeof clsInitState === "function") {
      clsInitState();
      UI.retake.gvtMode = "list";
      UI.retake.selectedEntId = null;
    }
  }
  render();
}

/* ==================== Staff Actions ==================== */
function staffSelectClass(classId) {
  UI.nav = "attendance";
  UI.staff.classId = classId;
  var cls = getClass(classId);
  UI.staff.tab = (cls && cls.ended) ? "hist" : "need";
  UI.staff.histMode = "session";
  UI.staff.sessionId = null;
  UI.staff.studentId = null;
  UI.staff.ticks = {};
  UI.staff.search = "";
  render();
}

function staffBackToClasses() {
  UI.staff.classId = null;
  UI.staff.sessionId = null;
  UI.staff.studentId = null;
  UI.staff.ticks = {};
  UI.staff.search = "";
  render();
}

function staffJumpToSession(classId, sessionId) {
  UI.nav = "attendance";
  UI.staff.classId = classId;
  UI.staff.sessionId = sessionId;
  UI.staff.studentId = null;
  UI.staff.ticks = {};
  UI.staff.search = "";
  render();
}

function staffOpenSession(sessionId) {
  UI.staff.sessionId = sessionId;
  UI.staff.studentId = null;
  UI.staff.ticks = {};
  UI.staff.search = "";
  render();
}

function staffBackToSessions() {
  UI.staff.sessionId = null;
  UI.staff.studentId = null;
  UI.staff.ticks = {};
  render();
}

function staffSetTab(tab) {
  UI.staff.tab = tab;
  UI.staff.sessionId = null;
  UI.staff.studentId = null;
  render();
}

function staffSetHistMode(mode) {
  UI.staff.histMode = mode;
  UI.staff.studentId = null;
  render();
}

function staffOpenStudentHistory(studentId) {
  UI.staff.studentId = studentId;
  render();
}

function staffToggleTick(studentId, checked) {
  UI.staff.ticks[studentId] = checked;
  render();
}

function staffTickAll(checked) {
  var s = getSession(UI.staff.sessionId);
  var cls = getClass(s.classId);
  cls.students.forEach(function (stu) {
    if (isStudentActiveAt(stu, s.startTime)) UI.staff.ticks[stu.id] = checked;
  });
  render();
}

function openExportPDFModal(sessionId) {
  var s = getSession(sessionId);
  var cls = getClass(s.classId);
  var activeStudents = cls.students.filter(function (stu) {
    return isStudentActiveAt(stu, s.startTime) && s.codes[stu.id];
  });

  var pagesHtml = "";
  var totalPages = Math.ceil(activeStudents.length / 2);

  for (var i = 0; i < activeStudents.length; i += 2) {
    var pair = activeStudents.slice(i, i + 2);
    var pageIndex = Math.floor(i / 2) + 1;

    var ticketHtml = function (stu) {
      var u = getUser(stu.id);
      return (
        '<div class="a6-ticket">' +
          '<div>' +
            '<div class="a6-head">' +
              '<div class="a6-brand">SKILLUP ACADEMY</div>' +
              '<div class="a6-tag">PHIẾU MÃ ĐỊNH DANH</div>' +
            '</div>' +
            '<div class="a6-info">' +
              '<div><span>Lớp học</span><b>' + esc(cls.name) + '</b></div>' +
              '<div><span>Buổi học</span><b>Buổi ' + s.no + ' · ' + esc(formatDateShort(s.startTime)) + '</b></div>' +
              '<div><span>Học viên</span><b>' + esc(u.name) + '</b></div>' +
              '<div><span>Mã học viên / Ca học</span><b>' + esc(u.id) + ' · ' + esc(cls.timeSlot) + '</b></div>' +
            '</div>' +
          '</div>' +
          '<div>' +
            '<div class="a6-code-box">' +
              '<div class="a6-code-label">Mã định danh điểm danh cá nhân</div>' +
              '<div class="a6-code-val">' + esc(s.codes[stu.id]) + '</div>' +
            '</div>' +
            '<div class="a6-note">Phiếu mã định danh cá nhân của buổi học. Học viên vui lòng bảo quản phiếu mã để đối soát kết quả điểm danh khi cần thiết.</div>' +
          '</div>' +
        '</div>'
      );
    };

    pagesHtml +=
      '<div class="a4-page">' +
        ticketHtml(pair[0]) +
        '<div class="cut-line"><span>Đường cắt giữa 2 phiếu A6 · Trang ' + pageIndex + '/' + totalPages + ' (Khổ A4)</span></div>' +
        (pair[1] ? ticketHtml(pair[1]) : '<div style="border:1px dashed #cbd5e1;border-radius:12px;display:grid;place-items:center;color:#94a3b8;font-size:12px;">Phiếu trống</div>') +
      '</div>';
  }

  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="modal-box wide print-area">' +
        '<div class="modal-head noprint">' +
          '<div>' +
            '<h3>Xuất phiếu mã định danh (PDF)</h3>' +
            '<div class="text-muted">' + esc(cls.name) + ' · Buổi ' + s.no + ' · ' + activeStudents.length + ' phiếu A6 trên ' + totalPages + ' trang A4</div>' +
          '</div>' +
          '<button class="icon-btn" onclick="closeModal()">' + ic("x") + '</button>' +
        '</div>' +
        '<div class="pdf-preview-wrap">' + pagesHtml + '</div>' +
        '<div class="modal-foot noprint">' +
          '<button class="btn btn-ghost" onclick="closeModal()">Đóng</button>' +
          '<button class="btn btn-primary" onclick="window.print()">' + ic("printer") + ' In / Lưu file PDF</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  render();
}

function openSaveAttendanceConfirm(sessionId) {
  var s = getSession(sessionId);
  var cls = getClass(s.classId);
  var active = cls.students.filter(function (stu) { return isStudentActiveAt(stu, s.startTime); });
  var presentList = active.filter(function (stu) { return !!UI.staff.ticks[stu.id]; });
  var absentList = active.filter(function (stu) { return !UI.staff.ticks[stu.id]; });
  var u = currentUser();

  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="modal-box">' +
        '<div class="modal-head">' +
          '<div><h3>Xác nhận lưu điểm danh</h3><div class="text-muted">' + esc(cls.name) + ' · Buổi ' + s.no + ' (' + esc(formatDate(s.startTime)) + ')</div></div>' +
          '<button class="icon-btn" onclick="closeModal()">' + ic("x") + '</button>' +
        '</div>' +
        '<div class="stat-grid" style="margin-bottom:14px;">' +
          '<div class="stat-card ok"><div class="stat-val">' + String(presentList.length).padStart(2, "0") + '</div><div class="stat-label">Có mặt</div></div>' +
          '<div class="stat-card er"><div class="stat-val">' + String(absentList.length).padStart(2, "0") + '</div><div class="stat-label">Vắng</div></div>' +
        '</div>' +
        '<div class="alert alert-info mb-12">' +
          ic("info") +
          '<div>Người thực hiện: <b>' + esc(u.name) + ' (' + ROLE_SHORT[u.role] + ')</b>. Sau khi lưu, hệ thống sẽ cập nhật trạng thái buổi học thành Đã điểm danh và gửi thông báo tới học viên.</div>' +
        '</div>' +
        (absentList.length
          ? '<div class="text-sm mb-12"><b>Học viên ghi nhận Vắng (' + absentList.length + '):</b> ' +
            absentList.map(function (st) { return esc(getUser(st.id).name); }).join(", ") + '</div>'
          : '<div class="text-sm mb-12"><b>Tất cả học viên đều có mặt.</b></div>') +
        '<div class="modal-foot">' +
          '<button class="btn btn-ghost" onclick="closeModal()">Kiểm tra lại</button>' +
          '<button class="btn btn-primary" onclick="confirmSaveAttendance(\'' + s.id + '\')">' + ic("check") + ' Xác nhận lưu</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  render();
}

function confirmSaveAttendance(sessionId) {
  var s = getSession(sessionId);
  var cls = getClass(s.classId);
  var u = currentUser();
  if (!s || s.status !== "pending") return;

  var active = cls.students.filter(function (stu) { return isStudentActiveAt(stu, s.startTime); });
  var prevAbsMap = {};
  active.forEach(function (stu) { prevAbsMap[stu.id] = countStudentClassStats(stu.id, cls.id).absent; });

  active.forEach(function (stu) { s.results[stu.id] = UI.staff.ticks[stu.id] ? "P" : "A"; });

  s.status = "saved";
  s.savedAt = Date.now();
  s.savedBy = u.id;
  s.version = (s.version || 1) + 1;

  active.forEach(function (stu) {
    var stText = s.results[stu.id] === "P" ? "Có mặt" : "Vắng";
    pushNotification(
      stu.id,
      "Kết quả điểm danh – " + cls.name + " (Buổi " + s.no + ")",
      "Bạn được ghi nhận trạng thái " + stText + " tại Buổi " + s.no + " (" + s.topic + ").",
      "info"
    );
    if (s.results[stu.id] === "A") checkAbsenceWarningBR15(stu.id, cls.id, prevAbsMap[stu.id]);
  });

  ensureUpcomingSessionsForClass(cls.id, 3);

  saveDB(DB);
  UI.modal = null;
  UI.staff.sessionId = null;
  UI.staff.ticks = {};
  UI.staff.tab = "hist";

  toast("Đã lưu kết quả điểm danh Buổi " + s.no + " và gửi thông báo đến học viên.");
  render();
}

function openAttendanceDetailModal(sessionId, studentId) {
  var s = getSession(sessionId);
  if (!s) return;
  var cls = getClass(s.classId);
  var stuUser = getUser(studentId);
  var curStatus = s.results ? s.results[studentId] : "";
  var saver = s.savedBy ? getUser(s.savedBy) : null;
  var code = s.codes ? s.codes[studentId] : "";
  var logs = (s.auditLogs || []).filter(function (l) { return l.studentId === studentId; }).slice().reverse();
  var canAdjust = !!cls && !!stuUser && (curStatus === "P" || curStatus === "A");

  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="modal-box" style="max-width:560px;">' +
        '<div class="modal-head">' +
          '<div><h3>Chi tiết điểm danh</h3><div class="text-muted">' + esc(cls ? cls.name : s.classId) + ' · Buổi ' + String(s.no).padStart(2, "0") + ' (' + esc(formatDateShort(s.startTime)) + ')</div></div>' +
          '<button type="button" class="icon-btn" onclick="closeModal()">' + ic("x") + '</button>' +
        '</div>' +
        '<div class="kn-summary-box mb-12">' +
          '<div class="kn-summary-row"><span>Học viên</span><b>' + esc(stuUser ? (stuUser.name + " (" + stuUser.id + ")") : studentId) + '</b></div>' +
          '<div class="kn-summary-row"><span>Buổi học</span><b>Buổi ' + String(s.no).padStart(2, "0") + ' · ' + esc(s.topic) + '</b></div>' +
          '<div class="kn-summary-row"><span>Thời gian học</span><b>' + esc(formatDate(s.startTime)) + (cls ? ' · ' + esc(cls.timeSlot) : '') + '</b></div>' +
          '<div class="kn-summary-row"><span>Mã định danh</span>' + (code ? '<span class="code-pill ' + (isCodeExpired(s) ? 'expired' : '') + '">' + esc(code) + '</span>' : '<span>—</span>') + '</div>' +
          '<div class="kn-summary-row"><span>Trạng thái hiện tại</span>' + (curStatus === "P" ? '<span class="status-pill ok">Có mặt</span>' : curStatus === "A" ? '<span class="status-pill er">Vắng</span>' : '<span class="chip chip-muted">Chưa điểm danh</span>') + '</div>' +
          '<div class="kn-summary-row"><span>Người lưu điểm danh</span><b>' + esc(saver ? (saver.name + ' (' + ROLE_SHORT[saver.role] + ')') : "—") + (s.savedAt ? ' · ' + esc(formatDateTime(s.savedAt)) : '') + '</b></div>' +
        '</div>' +
        '<div style="font-size:12.5px;font-weight:700;margin-bottom:8px;color:var(--text);">Lịch sử điều chỉnh tại buổi học (' + logs.length + ')</div>' +
        (logs.length
          ? '<div class="audit-list" style="max-height:175px;overflow-y:auto;">' + logs.map(function (l) {
              var by = getUser(l.by);
              return (
                '<div class="audit-item">' +
                  '<div class="audit-head">' +
                    '<div class="flex items-center gap-6"><span class="chip ' + (l.from === "P" ? "chip-ok" : "chip-er") + '">' + (l.from === "P" ? "Có mặt" : "Vắng") + '</span>' + ic("arrowRight", "ic-sm") + '<span class="chip ' + (l.to === "P" ? "chip-ok" : "chip-er") + '">' + (l.to === "P" ? "Có mặt" : "Vắng") + '</span></div>' +
                    '<span class="text-muted" style="font-size:11.5px;">' + esc(formatDateTime(l.at)) + '</span>' +
                  '</div>' +
                  '<div><b>Lý do:</b> ' + esc(l.reason) + '</div>' +
                  '<div class="audit-meta mt-8">Thực hiện bởi <b>' + esc(by ? by.name : l.by) + '</b>' + (by && ROLE_SHORT[by.role] ? ' (' + ROLE_SHORT[by.role] + ')' : '') + '</div>' +
                '</div>'
              );
            }).join("") + '</div>'
          : '<div class="text-muted" style="font-size:12.5px;padding:10px 12px;border-radius:10px;background:var(--bg-subtle);">Chưa có lịch sử điều chỉnh nào cho học viên này tại buổi học.</div>') +
        '<div class="modal-foot">' +
          '<button type="button" class="btn btn-ghost" onclick="closeModal()">Đóng</button>' +
          (canAdjust ? '<button type="button" class="btn btn-primary" onclick="openAdjustModal(\'' + esc(s.id) + '\',\'' + esc(studentId) + '\')">' + ic("edit", "ic-sm") + ' Điều chỉnh</button>' : '') +
        '</div>' +
      '</div>' +
    '</div>';
  render();
}

function openAdjustModal(sessionId, studentId) {
  var s = getSession(sessionId);
  var cls = getClass(s.classId);
  var stuUser = getUser(studentId);
  var curStatus = s.results[studentId];

  UI.adjDraft = { sessionId: sessionId, studentId: studentId, loadedVersion: s.version };

  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="modal-box">' +
        '<div class="modal-head">' +
          '<div><h3>Điều chỉnh kết quả điểm danh</h3><div class="text-muted">' + esc(cls.name) + ' · Buổi ' + s.no + ' (' + esc(formatDateShort(s.startTime)) + ')</div></div>' +
          '<button class="icon-btn" onclick="closeModal()">' + ic("x") + '</button>' +
        '</div>' +
        '<div class="soft-row mb-12">' +
          '<div class="student-cell">' +
            '<div class="avatar">' + esc(initials(stuUser.name)) + '</div>' +
            '<div><b>' + esc(stuUser.name) + '</b><div class="text-muted" style="font-size:11.5px;">' + esc(stuUser.id) + '</div></div>' +
          '</div>' +
          '<div>Hiện tại: <span class="chip chip-dot ' + (curStatus === "P" ? "chip-ok" : "chip-er") + '">' + (curStatus === "P" ? "Có mặt" : "Vắng") + '</span></div>' +
        '</div>' +
        '<label class="field-label" for="adj-status">Trạng thái mới</label>' +
        '<select id="adj-status" class="input">' +
          '<option value="P"' + (curStatus === "P" ? " selected" : "") + '>Có mặt</option>' +
          '<option value="A"' + (curStatus === "A" ? " selected" : "") + '>Vắng</option>' +
        '</select>' +
        '<label class="field-label" for="adj-reason">Lý do điều chỉnh <span style="color:var(--danger)">*</span></label>' +
        '<textarea id="adj-reason" class="input" placeholder="Nhập lý do điều chỉnh kết quả điểm danh..."></textarea>' +
        '<div id="form-msg" class="form-msg"></div>' +
        '<div class="modal-foot">' +
          '<button class="btn btn-ghost" onclick="closeModal()">Hủy</button>' +
          '<button class="btn btn-primary" onclick="saveAdjustment()">Lưu điều chỉnh</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  render();
}

function saveAdjustment() {
  var draft = UI.adjDraft;
  if (!draft) return;
  var s = getSession(draft.sessionId);
  var cls = getClass(s.classId);
  var stuId = draft.studentId;
  var newStatus = $("adj-status").value;
  var reason = ($("adj-reason").value || "").trim();

  if (s.version !== draft.loadedVersion) {
    var latestLog = s.auditLogs[s.auditLogs.length - 1];
    var latestBy = latestLog ? getUser(latestLog.by) : null;
    UI.modal =
      '<div class="modal-backdrop">' +
        '<div class="modal-box">' +
          '<div class="modal-head">' +
            '<h3>Dữ liệu đã được cập nhật</h3>' +
            '<button class="icon-btn" onclick="closeModal()">' + ic("x") + '</button>' +
          '</div>' +
          '<div class="alert alert-er mb-16">' +
            ic("alert") +
            '<div><b>Không thể lưu thay đổi trên phiên bản cũ.</b><br>Dữ liệu điểm danh của buổi học này đã được người khác cập nhật kể từ lần tải gần nhất.' +
            (latestBy ? '<br>Cập nhật mới nhất bởi <b>' + esc(latestBy.name) + '</b> – trạng thái hiện tại: <b>' + (s.results[stuId] === "P" ? "Có mặt" : "Vắng") + '</b>.' : '') +
            '</div>' +
          '</div>' +
          '<p class="text-muted">Vui lòng tải lại dữ liệu mới nhất trước khi tiếp tục chỉnh sửa.</p>' +
          '<div class="modal-foot">' +
            '<button class="btn btn-ghost" onclick="closeModal()">Đóng</button>' +
            '<button class="btn btn-primary" onclick="openAdjustModal(\'' + s.id + '\',\'' + stuId + '\')">Tải lại dữ liệu mới nhất</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    render();
    return;
  }

  if (!reason) return setFormMsg("Vui lòng nhập lý do điều chỉnh điểm danh.", "er");
  if (newStatus === s.results[stuId]) return setFormMsg("Trạng thái mới phải khác trạng thái hiện tại.", "er");

  var prevAbsent = countStudentClassStats(stuId, cls.id).absent;
  var oldStatus = s.results[stuId];
  var actor = currentUser();

  s.results[stuId] = newStatus;
  s.version = (s.version || 1) + 1;
  s.auditLogs.push({
    id: "LOG-" + Date.now(),
    studentId: stuId,
    from: oldStatus,
    to: newStatus,
    reason: reason,
    by: actor.id,
    at: Date.now()
  });

  pushNotification(
    stuId,
    "Điều chỉnh kết quả điểm danh – " + cls.name + " (Buổi " + s.no + ")",
    "Kết quả điểm danh Buổi " + s.no + " đã được " + ROLE_SHORT[actor.role] + " " + actor.name +
      " điều chỉnh từ " + (oldStatus === "P" ? "Có mặt" : "Vắng") +
      " sang " + (newStatus === "P" ? "Có mặt" : "Vắng") + ". Lý do: " + reason,
    "info"
  );

  checkAbsenceWarningBR15(stuId, cls.id, prevAbsent);
  saveDB(DB);
  UI.modal = null;
  UI.adjDraft = null;
  toast("Đã cập nhật điều chỉnh và lưu lịch sử thay đổi.");
  render();
}

function openClassAuditLogModal(classId) {
  var cls = getClass(classId);
  var logs = [];
  DB.sessions.forEach(function (s) {
    if (s.classId === classId && s.auditLogs && s.auditLogs.length) {
      s.auditLogs.forEach(function (l) { logs.push({ session: s, log: l }); });
    }
  });
  logs.sort(function (a, b) { return b.log.at - a.log.at; });

  var body = logs.length
    ? '<div class="audit-list">' + logs.map(function (item) {
        var stu = getUser(item.log.studentId);
        var by = getUser(item.log.by);
        return (
          '<div class="audit-item">' +
            '<div class="audit-head">' +
              '<div><b>Buổi ' + item.session.no + '</b> · ' + esc(stu.name) + ' <span class="text-muted">(' + esc(stu.id) + ')</span></div>' +
              '<div class="flex items-center gap-6"><span class="chip ' + (item.log.from === "P" ? "chip-ok" : "chip-er") + '">' + (item.log.from === "P" ? "Có mặt" : "Vắng") + '</span>' + ic("arrowRight", "ic-sm") + '<span class="chip ' + (item.log.to === "P" ? "chip-ok" : "chip-er") + '">' + (item.log.to === "P" ? "Có mặt" : "Vắng") + '</span></div>' +
            '</div>' +
            '<div><b>Lý do:</b> ' + esc(item.log.reason) + '</div>' +
            '<div class="audit-meta mt-8">Thực hiện bởi <b>' + esc(by.name) + '</b> (' + ROLE_SHORT[by.role] + ') · ' + esc(formatDateTime(item.log.at)) + '</div>' +
          '</div>'
        );
      }).join("") + '</div>'
    : '<div class="empty-state">Chưa phát sinh điều chỉnh điểm danh nào tại lớp này.</div>';

  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="modal-box wide">' +
        '<div class="modal-head">' +
          '<div><h3>Lịch sử điều chỉnh điểm danh</h3><div class="text-muted">' + esc(cls.name) + '</div></div>' +
          '<button class="icon-btn" onclick="closeModal()">' + ic("x") + '</button>' +
        '</div>' +
        body +
        '<div class="modal-foot"><button class="btn btn-primary" onclick="closeModal()">Đóng</button></div>' +
      '</div>' +
    '</div>';
  render();
}

/* ==================== Student Actions ==================== */
function studentSelectClass(classId) {
  UI.nav = "attendance";
  UI.student.classId = classId;
  UI.student.statusFilter = "all";
  render();
}

function studentBackToClasses() {
  UI.student.classId = null;
  UI.student.statusFilter = "all";
  render();
}

function notifResolveCategory(n) {
  if (n && n.category) return n.category;
  var txt = ((n && n.title) ? n.title : "") + " " + ((n && n.body) ? n.body : "");
  var low = txt.toLowerCase();
  if (low.indexOf("học lại") !== -1 || low.indexOf("chuyển lớp") !== -1 || low.indexOf("hủy lớp") !== -1) return "retake";
  if (low.indexOf("lịch học") !== -1 || low.indexOf("ngày nghỉ") !== -1 || low.indexOf("dời lịch") !== -1) return "schedule";
  if (low.indexOf("lớp mới") !== -1 || low.indexOf("phân công") !== -1 || low.indexOf("ngừng học") !== -1 || low.indexOf("kích hoạt") !== -1 || low.indexOf("sĩ số") !== -1 || low.indexOf("bàn giao") !== -1) return "class";
  return "attendance";
}

function notifCategoryMeta(cat) {
  if (cat === "class") return { label: "Lớp & Phân công", chip: "chip-pr" };
  if (cat === "schedule") return { label: "Lịch học & Ngày nghỉ", chip: "chip-warn" };
  if (cat === "retake") return { label: "Học lại", chip: "chip-ok" };
  return { label: "Điểm danh & Khác", chip: "chip-info" };
}

function openNotifDrawer() {
  UI.drawer = "notif";
  if (!UI.notifFilter) UI.notifFilter = "all";
  render();
}

function openNotificationsPage() {
  UI.drawer = null;
  if (!UI.notifFilter) UI.notifFilter = "all";
  navigateTo("notifications");
}

function markAllNotifsRead() {
  var u = currentUser();
  if (!u) return;
  DB.notifications.forEach(function (n) { if (n.to === u.id) n.read = true; });
  saveDB(DB);
  toast("Đã đánh dấu tất cả thông báo là đã đọc.");
  render();
}

function markOneNotifRead(notifId) {
  var n = (DB.notifications || []).find(function (x) { return x.id === notifId; });
  if (n && !n.read) {
    n.read = true;
    saveDB(DB);
    render();
  }
}

function closeDrawer() { UI.drawer = null; render(); }
function closeModal() { UI.modal = null; UI.adjDraft = null; render(); }

/* ==================== Auth Scene (Pastel Mint & Peach Wave) ==================== */
function renderChalkboardWrapper(innerCardHtml) {
  return (
    '<div class="auth-scene">' +
      '<div class="auth-board-card">' +
        '<div class="auth-brand-row">' +
          '<div class="auth-brand-badge">S</div>' +
          '<div><div class="auth-brand-title">SkillUp Academy</div><div class="auth-brand-sub">TRUNG TÂM ANH NGỮ · LEARNING HUB</div></div>' +
        '</div>' +
        innerCardHtml +
      '</div>' +
    '</div>'
  );
}

function renderCaptchaField() {
  if (!UI.requireCaptcha) return "";
  return (
    '<label class="field-label" for="login-captcha">Mã CAPTCHA</label>' +
    '<div class="captcha-row">' +
      '<div id="captcha-visual" class="captcha-visual">' + renderCaptchaSvg(UI.captchaCode) + '</div>' +
      '<button type="button" class="captcha-refresh" onclick="refreshCaptcha()" title="Đổi mã CAPTCHA" aria-label="Đổi mã CAPTCHA">' + ic("history") + '</button>' +
      '<input id="login-captcha" name="skillup_captcha" class="input" maxlength="5" autocomplete="off" style="text-transform:uppercase;font-family:var(--font-mono);font-weight:700;letter-spacing:2px;" placeholder="Nhập mã" value="' + esc(UI.loginDraft.captcha || "") + '" oninput="clearFieldError(\'login-captcha\')">' +
    '</div>' +
    '<div id="login-captcha-err" class="field-error"></div>'
  );
}

function renderLoginView() {
  var savedUser = UI.rememberedId ? getUser(UI.rememberedId) : null;
  var sn = UI.sessionNotice;
  var logoutBanner = sn
    ? '<div class="alert ' + (sn.kind === "warn" ? "alert-warn" : "alert-ok") + ' mb-16">' + ic(sn.kind === "warn" ? "alert" : "check") + '<div>' + esc(sn.text) + '</div></div>'
    : (UI.logoutNotice
      ? '<div class="alert alert-ok mb-16">' + ic("check") + '<div>Bạn đã đăng xuất khỏi hệ thống thành công. Vui lòng đăng nhập lại để tiếp tục.</div></div>'
      : '');

  if (savedUser) {
    return renderChalkboardWrapper(
      logoutBanner +
      '<div class="auth-saved-hello">' +
        '<div class="auth-saved-avatar">' + esc(initials(savedUser.name)) + '</div>' +
        '<div class="auth-saved-greet">Xin chào,</div>' +
        '<div class="auth-saved-name">' + esc(savedUser.name) + '</div>' +
        '<div class="auth-saved-meta">' + esc(savedUser.id) + ' · ' + ROLE_SHORT[savedUser.role] + '</div>' +
        '<p class="auth-saved-sub">Chào mừng bạn trở lại SkillUp Academy.</p>' +
      '</div>' +
      '<form onsubmit="doLogin(event)" autocomplete="off">' +
        '<label class="field-label" for="login-pw">Mật khẩu</label>' +
        '<div class="pw-wrap">' +
          '<input id="login-pw" name="skillup_login_pass" class="input" type="password" placeholder="Nhập mật khẩu" value="' + esc(UI.loginDraft.pw) + '" autocomplete="new-password" oninput="clearFieldError(\'login-pw\')">' +
          '<button type="button" class="pw-toggle" onclick="togglePw(\'login-pw\',this)" aria-label="Hiện/Ẩn mật khẩu">' + ic("eyeOff") + '</button>' +
        '</div>' +
        '<div id="login-pw-err" class="field-error"></div>' +
        renderCaptchaField() +
        '<div id="form-msg" class="form-msg"></div>' +
        '<button type="submit" class="btn btn-primary btn-lg btn-block mt-20">Đăng nhập ' + ic("arrowRight", "ic-sm") + '</button>' +
        '<div class="flex justify-between items-center mt-16">' +
          '<button type="button" class="btn-link" onclick="useOtherAccount()">Tài khoản khác</button>' +
          '<button type="button" class="btn-link" onclick="openForgotPassword(\'' + esc(savedUser.id) + '\')">Quên mật khẩu?</button>' +
        '</div>' +
      '</form>'
    );
  }

  return renderChalkboardWrapper(
    logoutBanner +
    '<div class="auth-kicker">CHÀO MỪNG BẠN TRỞ LẠI</div>' +
    '<h2>Đăng nhập</h2>' +
    '<p class="sub">Nhập thông tin tài khoản để tiếp tục.</p>' +
    '<form onsubmit="doLogin(event)" autocomplete="off">' +
      '<label class="field-label" for="login-id">Mã đăng nhập</label>' +
      '<input id="login-id" name="skillup_login_code" class="input" autocomplete="off" placeholder="VD: GV001, HV001" value="' + esc(UI.loginDraft.id) + '" oninput="clearFieldError(\'login-id\')">' +
      '<div id="login-id-err" class="field-error"></div>' +
      '<label class="field-label" for="login-pw">Mật khẩu</label>' +
      '<div class="pw-wrap">' +
        '<input id="login-pw" name="skillup_login_pass" class="input" type="password" placeholder="Nhập mật khẩu" value="' + esc(UI.loginDraft.pw) + '" autocomplete="new-password" oninput="clearFieldError(\'login-pw\')">' +
        '<button type="button" class="pw-toggle" onclick="togglePw(\'login-pw\',this)" aria-label="Hiện/Ẩn mật khẩu">' + ic("eyeOff") + '</button>' +
      '</div>' +
      '<div id="login-pw-err" class="field-error"></div>' +
      renderCaptchaField() +
      '<div class="flex justify-between items-center mt-16">' +
        '<label class="checkbox-row"><input id="login-remember" type="checkbox"' + (UI.loginDraft.remember ? " checked" : "") + '><span>Ghi nhớ đăng nhập</span></label>' +
        '<button type="button" class="btn-link" onclick="openForgotPassword()">Quên mật khẩu?</button>' +
      '</div>' +
      '<div id="form-msg" class="form-msg"></div>' +
      '<button type="submit" class="btn btn-primary btn-lg btn-block mt-20">Đăng nhập ' + ic("arrowRight", "ic-sm") + '</button>' +
    '</form>' +
    '<div class="auth-notice">' +
      ic("lock", "ic-sm") +
      '<div>Sử dụng tài khoản do trung tâm cấp. Liên hệ quản trị viên nếu bạn chưa có tài khoản.</div>' +
    '</div>'
  );
}

function renderFpCaptchaField() {
  if (!UI.fp.requireCaptcha) return "";
  return (
    '<label class="field-label" for="fp-captcha">Mã CAPTCHA</label>' +
    '<div class="captcha-row">' +
      '<div id="fp-captcha-visual" class="captcha-visual">' + renderCaptchaSvg(UI.fp.captchaCode || "K7M4P") + '</div>' +
      '<button type="button" class="captcha-refresh" onclick="fpRefreshCaptcha()" title="Đổi mã CAPTCHA" aria-label="Đổi mã CAPTCHA">' + ic("history") + '</button>' +
      '<input id="fp-captcha" name="skillup_fp_captcha" class="input" maxlength="5" autocomplete="off" style="text-transform:uppercase;font-family:var(--font-mono);font-weight:700;letter-spacing:2px;" placeholder="Nhập mã" value="' + esc(UI.fp.captcha || "") + '" oninput="clearFieldError(\'fp-captcha\')">' +
    '</div>' +
    '<div id="fp-captcha-err" class="field-error"></div>'
  );
}

function renderForgotView() {
  var fp = UI.fp;
  var step = fp.step;
  var fpUser = fp.userId ? getUser(fp.userId) : null;
  var stepIndex = step === "form" ? 1 : step === "otp" ? 2 : step === "temp_sent" ? 3 : 0;
  var body = "";

  if (step === "limit_exceeded") {
    body =
      '<div class="fp-state-icon warn">' + ic("ban", "ic-lg") + '</div>' +
      '<div class="auth-kicker">GIỚI HẠN TRUY CẬP TRONG NGÀY</div>' +
      '<h2>Đã hết lượt hôm nay</h2>' +
      '<p class="sub">Bạn đã sử dụng hết số lượt truy cập chức năng Quên mật khẩu trong ngày hôm nay (tối đa 5 lần/ngày). Vui lòng quay lại vào ngày mai.</p>' +
      '<button type="button" class="btn btn-primary btn-lg btn-block mt-16" onclick="fpBackToLogin()">Về trang đăng nhập</button>';
  } else if (step === "captcha_sys_err") {
    body =
      '<div class="fp-state-icon er">' + ic("alert", "ic-lg") + '</div>' +
      '<div class="auth-kicker">SỰ CỐ HỆ THỐNG</div>' +
      '<h2>Không thể khởi tạo CAPTCHA</h2>' +
      '<p class="sub">Hệ thống gặp lỗi khi tạo mã xác thực CAPTCHA nên chưa thể tiếp tục quy trình khôi phục mật khẩu. Vui lòng thử lại sau ít phút.</p>' +
      '<button type="button" class="btn btn-primary btn-lg btn-block mt-16" onclick="fpBackToLogin()">Về trang đăng nhập</button>';
  } else if (step === "form") {
    body =
      '<div class="auth-kicker">KHÔI PHỤC TÀI KHOẢN</div>' +
      '<h2>Quên mật khẩu</h2>' +
      '<p class="sub">Nhập mã đăng nhập và địa chỉ email đã đăng ký để nhận mã xác thực.</p>' +
      '<form onsubmit="fpSubmitInfo(event)" novalidate autocomplete="off">' +
        '<label class="field-label" for="fp-id">Mã đăng nhập</label>' +
        '<input id="fp-id" class="input" autocomplete="off" placeholder="VD: GV001, HV001" value="' + esc(fp.userId || "") + '" oninput="clearFieldError(\'fp-id\')">' +
        '<div id="fp-id-err" class="field-error"></div>' +
        '<label class="field-label" for="fp-email">Email đã đăng ký</label>' +
        '<input id="fp-email" class="input" type="email" autocomplete="off" placeholder="VD: an.nm@student.skillup.edu.vn" value="' + esc(fp.email || "") + '" oninput="clearFieldError(\'fp-email\')">' +
        '<div id="fp-email-err" class="field-error"></div>' +
        renderFpCaptchaField() +
        '<div id="form-msg" class="form-msg"></div>' +
        '<button type="submit" class="btn btn-primary btn-lg btn-block mt-20">Gửi mã xác thực ' + ic("arrowRight", "ic-sm") + '</button>' +
      '</form>';
  } else if (step === "otp") {
    var remMs = fp.otpExpired ? 0 : Math.max(0, (fp.otpExpiresAt || 0) - Date.now());
    var isExp = fp.otpExpired || remMs <= 0;
    body =
      '<div class="auth-kicker">XÁC THỰC EMAIL</div>' +
      '<h2>Nhập mã xác thực</h2>' +
      '<p class="sub">Mã xác thực gồm 6 chữ số đã được gửi tới email <b>' + esc(fpUser ? maskEmail(fpUser.email) : maskEmail(fp.email)) + '</b>.</p>' +
      '<div class="fp-meta-bar">' +
        '<span>' + (isExp ? "Mã xác thực đã hết hiệu lực" : "Thời gian hiệu lực còn lại") + '</span>' +
        '<span id="fp-timer-badge" class="fp-timer-pill ' + (isExp ? "expired" : "") + '">' + ic("clock", "ic-sm") + ' ' + (isExp ? "00:00" : fpFormatRemaining(remMs)) + '</span>' +
      '</div>' +
      (isExp
        ? '<div class="alert alert-warn mb-16">' + ic("alert") + '<div>Mã xác thực đã hết hạn và đã bị vô hiệu hóa. Vui lòng chọn <b>Gửi lại mã mới</b> để thực hiện lại xác minh.</div></div>'
        : '') +
      '<form onsubmit="fpVerifyOtp(event)" autocomplete="off">' +
        '<label class="field-label" for="fp-otp">Mã xác thực</label>' +
        '<input id="fp-otp" class="input" maxlength="6" inputmode="numeric" autocomplete="off" style="font-family:var(--font-mono);letter-spacing:6px;font-weight:700;text-align:center;" placeholder="• • • • • •" value="' + esc(fp.otpInput || "") + '" oninput="clearFieldError(\'fp-otp\')">' +
        '<div id="fp-otp-err" class="field-error"></div>' +
        '<div class="fp-inline-actions" style="justify-content:flex-end;">' +
          '<button id="fp-resend-btn" type="button" class="btn-link" ' + (!isExp && fp.resendWaitSec > 0 ? "disabled" : "") + ' onclick="fpResendFromExpired()">' + (!isExp && fp.resendWaitSec > 0 ? ("Gửi lại mã (" + fp.resendWaitSec + "s)") : "Gửi lại mã") + '</button>' +
        '</div>' +
        '<div id="form-msg" class="form-msg"></div>' +
        '<button type="submit" class="btn btn-primary btn-lg btn-block mt-20">Xác nhận ' + ic("arrowRight", "ic-sm") + '</button>' +
      '</form>';
  } else {
    body =
      '<div class="fp-state-icon ok">' + ic("check", "ic-lg") + '</div>' +
      '<div class="auth-kicker">CẤP MẬT KHẨU TẠM THÀNH CÔNG</div>' +
      '<h2>Đã gửi mật khẩu tạm</h2>' +
      '<p class="sub">Hệ thống đã gửi mật khẩu tạm thời đến email <b>' + esc(fpUser ? maskEmail(fpUser.email) : maskEmail(fp.email)) + '</b> của tài khoản <b>' + esc(fp.userId) + '</b>.</p>' +
      '<button type="button" class="btn btn-primary btn-lg btn-block" onclick="fpGoToLoginWithTemp()">Đăng nhập ngay ' + ic("arrowRight", "ic-sm") + '</button>';
  }

  return renderChalkboardWrapper(
    (stepIndex > 0
      ? '<div class="steps-bar">' +
          [1, 2, 3].map(function (i) { return '<span class="' + (i <= stepIndex ? "on" : "") + '"></span>'; }).join("") +
        '</div>'
      : '') +
    body +
    ((step === "form" || step === "otp")
      ? '<button type="button" class="btn btn-ghost btn-block mt-12" onclick="fpBackToLogin()">' + ic("arrowLeft", "ic-sm") + ' Quay lại đăng nhập</button>'
      : '')
  );
}

/* ==================== Overview Views (Matching SkillUp Dashboard Mockup) ==================== */
function renderStaffOverview(u) {
  var assigned = DB.classes.filter(function (c) { return c.status !== "draft" && c.staff.indexOf(u.id) !== -1; });
  var mySessions = DB.sessions.filter(function (s) {
    return assigned.some(function (c) { return c.id === s.classId; });
  });
  var needList = mySessions.filter(function (s) { return getSessionGroup(s) === "need"; }).sort(function (a, b) { return a.startTime - b.startTime; });
  var soonList = mySessions.filter(function (s) { return getSessionGroup(s) === "soon"; }).sort(function (a, b) { return a.startTime - b.startTime; });
  var histList = mySessions.filter(function (s) { return getSessionGroup(s) === "hist"; });

  var featured = needList[0] || soonList[0] || null;
  var bannerHtml = "";
  if (featured) {
    var fCls = getClass(featured.classId);
    var dp = dateTileParts(featured.startTime);
    var isNeed = getSessionGroup(featured) === "need";
    bannerHtml =
      '<div class="mint-banner">' +
        '<div class="banner-left">' +
          '<div class="date-tile"><span class="dt-m">' + dp.month + '</span><span class="dt-d">' + dp.day + '</span><span class="dt-w">' + dp.weekday + '</span></div>' +
          '<div>' +
            '<div class="banner-kicker">' + (isNeed ? "CẦN ĐIỂM DANH · " : "BUỔI HỌC TIẾP THEO · ") + esc(fCls.name) + '</div>' +
            '<div class="banner-title">Buổi ' + String(featured.no).padStart(2, "0") + ' · ' + esc(featured.topic) + '</div>' +
            '<div class="banner-meta">' + esc(fCls.timeSlot) + ' · ' + esc(fCls.room) + ' · ' + Object.keys(featured.codes || {}).length + ' học viên</div>' +
          '</div>' +
        '</div>' +
        '<button class="btn btn-white" onclick="staffJumpToSession(\'' + fCls.id + '\',\'' + featured.id + '\')">' + (isNeed ? 'Thực hiện điểm danh' : 'Xem chi tiết') + ' ' + ic("arrowRight", "ic-sm") + '</button>' +
      '</div>';
  }

  var recentLogs = [];
  mySessions.forEach(function (s) {
    (s.auditLogs || []).forEach(function (l) { recentLogs.push({ session: s, log: l }); });
  });
  recentLogs.sort(function (a, b) { return b.log.at - a.log.at; });

  return (
    '<div class="kicker">KHÔNG GIAN NHÂN SỰ LỚP / ĐIỂM DANH</div>' +
    '<div class="page-header">' +
      '<div><h1>Tổng quan điểm danh</h1><p>Chào ' + esc(firstName(u.name)) + ', dưới đây là lịch điểm danh và các lớp bạn đang phụ trách.</p></div>' +
    '</div>' +
    bannerHtml +
    '<div class="stat-grid">' +
      '<div class="stat-card"><div class="stat-top"><div class="stat-val">' + String(assigned.length).padStart(2, "0") + '</div><div class="stat-icon">' + ic("book") + '</div></div><div class="stat-label">Lớp được phân công</div><div class="stat-sub">Phạm vi phụ trách</div></div>' +
      '<div class="stat-card ok"><div class="stat-top"><div class="stat-val">' + String(histList.length).padStart(2, "0") + '</div><div class="stat-icon">' + ic("checkBox") + '</div></div><div class="stat-label">Buổi đã điểm danh</div><div class="stat-sub">Kết quả đã được lưu</div></div>' +
      '<div class="stat-card warn"><div class="stat-top"><div class="stat-val">' + String(needList.length).padStart(2, "0") + '</div><div class="stat-icon">' + ic("calendar") + '</div></div><div class="stat-label">Buổi cần điểm danh</div><div class="stat-sub">Chờ hoàn tất điểm danh</div></div>' +
    '</div>' +
    '<div class="dash-two-col">' +
      '<div class="card">' +
        '<div class="card-header"><h3 class="card-title">Buổi học cần xử lý &amp; sắp tới</h3><button class="btn-link" onclick="UI.nav=\'attendance\';UI.staff.classId=null;render()">Xem tất cả ' + ic("arrowRight", "ic-sm") + '</button></div>' +
        (needList.concat(soonList).slice(0, 4).map(function (s) {
          var c = getClass(s.classId);
          var isNeed = getSessionGroup(s) === "need";
          return (
            '<div class="soft-row">' +
              '<div><b>' + esc(c.name) + ' · Buổi ' + String(s.no).padStart(2, "0") + '</b><div class="text-muted">' + esc(s.topic) + ' · ' + esc(formatDateShort(s.startTime)) + '</div></div>' +
              '<button class="btn ' + (isNeed ? "btn-soft" : "btn-white") + ' btn-sm" onclick="staffJumpToSession(\'' + c.id + '\',\'' + s.id + '\')">' + (isNeed ? "Điểm danh" : "Xem phiếu mã") + '</button>' +
            '</div>'
          );
        }).join("") || '<div class="empty-state">Không có buổi học cần xử lý.</div>') +
      '</div>' +
      '<div class="card">' +
        '<div class="card-header"><h3 class="card-title">Điều chỉnh gần đây</h3><button class="btn-link" onclick="UI.nav=\'audit\';render()">Xem tất cả ' + ic("arrowRight", "ic-sm") + '</button></div>' +
        (recentLogs.length
          ? recentLogs.slice(0, 2).map(function (item) {
              var stu = getUser(item.log.studentId);
              var c = getClass(item.session.classId);
              return (
                '<div class="notif-card mb-12">' +
                  '<span class="chip chip-ok" style="margin-bottom:6px;">Điều chỉnh</span>' +
                  '<div style="font-weight:700;">' + esc(stu.name) + ' · Buổi ' + item.session.no + '</div>' +
                  '<div class="text-muted mt-8">' + esc(c.name) + ' · ' + (item.log.from === "P" ? "Có mặt" : "Vắng") + ' → <b>' + (item.log.to === "P" ? "Có mặt" : "Vắng") + '</b></div>' +
                  '<div class="text-muted mt-8" style="font-size:11.5px;">' + esc(formatDateTime(item.log.at)) + '</div>' +
                '</div>'
              );
            }).join("")
          : '<div class="empty-state">Chưa có lịch sử điều chỉnh.</div>') +
      '</div>' +
    '</div>'
  );
}

function renderStudentOverview(u) {
  var myClasses = DB.classes.filter(function (c) {
    return c.status !== "draft" && c.students.some(function (st) { return st.id === u.id; });
  });
  var activeClass = myClasses.find(function (c) {
    var st = getStudentEntry(c, u.id);
    return !c.ended && !st.droppedAt;
  }) || myClasses[0];

  var stats = activeClass ? countStudentClassStats(u.id, activeClass.id) : { total: 0, present: 0, absent: 0 };
  var nextSession = activeClass
    ? DB.sessions.filter(function (s) { return s.classId === activeClass.id && s.status === "pending"; }).sort(function (a, b) { return a.startTime - b.startTime; })[0]
    : null;

  var bannerHtml = "";
  if (nextSession && activeClass) {
    var dp = dateTileParts(nextSession.startTime);
    var teacher = getUser(activeClass.staff[0]);
    bannerHtml =
      '<div class="mint-banner">' +
        '<div class="banner-left">' +
          '<div class="date-tile"><span class="dt-m">' + dp.month + '</span><span class="dt-d">' + dp.day + '</span><span class="dt-w">' + dp.weekday + '</span></div>' +
          '<div>' +
            '<div class="banner-kicker">BUỔI HỌC TIẾP THEO · ' + esc(activeClass.name) + '</div>' +
            '<div class="banner-title">Buổi ' + String(nextSession.no).padStart(2, "0") + ' · ' + esc(nextSession.topic) + '</div>' +
            '<div class="banner-meta">' + esc(activeClass.timeSlot) + ' · ' + esc(activeClass.room) + (teacher ? ' · Giảng viên: ' + esc(teacher.name) : '') + '</div>' +
          '</div>' +
        '</div>' +
        '<button class="btn btn-white" onclick="studentSelectClass(\'' + activeClass.id + '\')">Xem điểm danh ' + ic("arrowRight", "ic-sm") + '</button>' +
      '</div>';
  }

  var myNotifs = DB.notifications.filter(function (n) { return n.to === u.id; }).slice(0, 2);

  return (
    '<div class="kicker">KHÓA HỌC CỦA TÔI' + (activeClass ? ' / ' + esc(activeClass.name.toUpperCase()) : '') + '</div>' +
    '<div class="page-header">' +
      '<div><h1>Tổng quan học tập</h1><p>Chào ' + esc(firstName(u.name)) + ', sẵn sàng cho buổi học hôm nay?</p></div>' +
    '</div>' +
    bannerHtml +
    '<div class="stat-grid">' +
      '<div class="stat-card"><div class="stat-top"><div class="stat-val">' + String(stats.total).padStart(2, "0") + '</div><div class="stat-icon">' + ic("calendar") + '</div></div><div class="stat-label">Buổi học đã diễn ra</div><div class="stat-sub">Đã lưu kết quả điểm danh</div></div>' +
      '<div class="stat-card ok"><div class="stat-top"><div class="stat-val">' + String(stats.present).padStart(2, "0") + '</div><div class="stat-icon">' + ic("checkBox") + '</div></div><div class="stat-label">Buổi có mặt</div><div class="stat-sub">Kết quả đã được lưu</div></div>' +
      '<div class="stat-card er"><div class="stat-top"><div class="stat-val">' + String(stats.absent).padStart(2, "0") + '</div><div class="stat-icon">' + ic("calendar") + '</div></div><div class="stat-label">Buổi vắng</div><div class="stat-sub"><button class="btn-link" style="font-size:11.5px;color:var(--peach-text);" onclick="studentSelectClass(\'' + (activeClass ? activeClass.id : '') + '\')">Xem chi tiết điểm danh ' + ic("arrowRight", "ic-sm") + '</button></div></div>' +
    '</div>' +
    '<div class="dash-two-col">' +
      '<div class="card">' +
        '<div class="card-header"><h3 class="card-title">Các lớp học của tôi</h3><button class="btn-link" onclick="UI.nav=\'attendance\';UI.student.classId=null;render()">Xem tất cả ' + ic("arrowRight", "ic-sm") + '</button></div>' +
        myClasses.map(function (cls) {
          var st = countStudentClassStats(u.id, cls.id);
          var entry = getStudentEntry(cls, u.id);
          return (
            '<div class="soft-row">' +
              '<div><b>' + esc(cls.name) + '</b><div class="text-muted">Lịch ' + esc(cls.schedule) + ' · Đã diễn ra ' + st.total + ' buổi · Có mặt ' + st.present + ' · Vắng ' + st.absent + (entry.droppedAt ? ' · Đã ngừng học' : cls.ended ? ' · Đã kết thúc' : '') + '</div></div>' +
              '<button class="btn ' + (!cls.ended && !entry.droppedAt ? "btn-soft" : "btn-white") + ' btn-sm" onclick="studentSelectClass(\'' + cls.id + '\')">Xem lịch sử</button>' +
            '</div>'
          );
        }).join("") +
      '</div>' +
      '<div class="card">' +
        '<div class="card-header"><h3 class="card-title">Thông báo mới</h3></div>' +
        (myNotifs.length
          ? myNotifs.map(function (n) {
              return (
                '<div class="notif-card ' + (n.type === "warn" ? "warn-card" : "") + ' mb-12">' +
                  '<span class="chip ' + (n.type === "warn" ? "chip-warn" : "chip-ok") + '" style="margin-bottom:6px;">Điểm danh</span>' +
                  '<div style="font-weight:700;">' + esc(n.title) + '</div>' +
                  '<div class="text-muted mt-8">' + esc(n.body) + '</div>' +
                  '<div class="text-muted mt-8" style="font-size:11px;">' + esc(formatDateTime(n.at)) + '</div>' +
                '</div>'
              );
            }).join("")
          : '<div class="empty-state">Chưa có thông báo mới.</div>') +
      '</div>' +
    '</div>'
  );
}

/* ==================== Staff Attendance Views ==================== */
function renderStaffView() {
  var u = currentUser();
  var assigned = DB.classes.filter(function (c) { return c.status !== "draft" && c.staff.indexOf(u.id) !== -1; });
  if (!assigned.length) {
    return '<div class="card"><div class="empty-state">Bạn chưa được phân công phụ trách lớp học nào.</div></div>';
  }
  if (!UI.staff.classId || !assigned.some(function (c) { return c.id === UI.staff.classId; })) {
    UI.staff.classId = null;
    return renderStaffClassList(assigned, u);
  }
  var cls = getClass(UI.staff.classId);
  if (UI.staff.sessionId) return renderStaffSessionDetail(cls, getSession(UI.staff.sessionId));
  if (UI.staff.studentId) return renderStaffStudentHistoryDetail(cls, UI.staff.studentId);
  return renderStaffClassDetail(cls, assigned, u);
}

function copyCode(code, ev) {
  if (ev) ev.stopPropagation();
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code);
    }
  } catch (e) {}
  toast("Đã sao chép mã " + code);
}

function renderStaffClassList(assigned, u) {
  var q = (UI.staff.classSearch || "").trim().toLowerCase();
  var flt = UI.staff.classFilter || "all";
  var activeCount = assigned.filter(function (c) { return !c.ended; }).length;
  var endedCount = assigned.length - activeCount;

  var filtered = assigned.filter(function (c) {
    if (flt === "active" && c.ended) return false;
    if (flt === "ended" && !c.ended) return false;
    if (q && c.name.toLowerCase().indexOf(q) === -1 && c.id.toLowerCase().indexOf(q) === -1 && c.room.toLowerCase().indexOf(q) === -1) return false;
    return true;
  });

  var cardsHtml = filtered.length ? filtered.map(function (c) {
    ensureUpcomingSessionsForClass(c.id, 3);
    var clsSessions = DB.sessions.filter(function (s) { return s.classId === c.id; });
    var needN = clsSessions.filter(function (s) { return getSessionGroup(s) === "need"; }).length;
    var soonN = clsSessions.filter(function (s) { return getSessionGroup(s) === "soon"; }).length;
    var histN = clsSessions.filter(function (s) { return getSessionGroup(s) === "hist"; }).length;
    var activeStu = c.students.filter(function (st) { return !st.droppedAt; }).length;
    var statusChip = c.ended
      ? '<span class="chip chip-muted">Đã kết thúc</span>'
      : '<span class="chip chip-dot chip-ok">Đang diễn ra</span>';

    return (
      '<div class="class-card" onclick="staffSelectClass(\'' + c.id + '\')">' +
        '<div class="class-card-top">' +
          '<div>' +
            '<h3>' + esc(c.name) + '</h3>' +
            '<div class="class-code-sub">' + esc(c.id) + '</div>' +
          '</div>' +
          statusChip +
        '</div>' +
        '<div class="class-meta">' +
          '<div class="meta-item">' + ic("calendar", "ic-sm") + '<span>Thứ ' + esc(c.schedule) + '</span></div>' +
          '<div class="meta-item">' + ic("clock", "ic-sm") + '<span>' + esc(c.timeSlot) + '</span></div>' +
          '<div class="meta-item">' + ic("pin", "ic-sm") + '<span>' + esc(c.room) + '</span></div>' +
          '<div class="meta-item">' + ic("users", "ic-sm") + '<span>' + activeStu + ' học viên' + (c.ended ? '' : ' đang học') + '</span></div>' +
        '</div>' +
        '<div class="class-divider"></div>' +
        '<div class="class-stats-mini">' +
          (needN ? '<span class="chip chip-warn">Cần điểm danh: ' + needN + '</span>' : '') +
          (soonN ? '<span class="chip chip-pr">Sắp tới: ' + soonN + '</span>' : '') +
          '<span class="chip chip-ok">Đã điểm danh: ' + histN + '</span>' +
        '</div>' +
        '<div class="class-card-foot">' +
          '<span class="text-muted">' + (c.ended ? 'Tra cứu lịch sử điểm danh' : 'Quản lý buổi học &amp; điểm danh') + '</span>' +
          '<button type="button" class="btn ' + (needN ? 'btn-primary' : 'btn-soft') + ' btn-xs" onclick="event.stopPropagation();staffSelectClass(\'' + c.id + '\')">' + (c.ended ? 'Xem lịch sử' : 'Chọn lớp') + ' ' + ic("arrowRight", "ic-sm") + '</button>' +
        '</div>' +
      '</div>'
    );
  }).join("") : '<div class="card" style="grid-column:1/-1;"><div class="empty-state">Không tìm thấy lớp học phù hợp bộ lọc.</div></div>';

  return (
    '<div class="kicker">ĐÀO TẠO / ĐIỂM DANH</div>' +
    '<div class="page-header">' +
      '<div><h1>Danh sách lớp học phụ trách</h1><p>Chọn một lớp học được phân công để xem lịch buổi học, xuất phiếu mã và thực hiện điểm danh.</p></div>' +
    '</div>' +
    '<div class="toolbar-row">' +
      '<div class="kn-pill-tabs">' +
        '<button type="button" class="kn-pill-tab ' + (flt === "all" ? "active" : "") + '" onclick="UI.staff.classFilter=\'all\';render()">Tất cả (' + assigned.length + ')</button>' +
        '<button type="button" class="kn-pill-tab ' + (flt === "active" ? "active" : "") + '" onclick="UI.staff.classFilter=\'active\';render()">Đang diễn ra (' + activeCount + ')</button>' +
        '<button type="button" class="kn-pill-tab ' + (flt === "ended" ? "active" : "") + '" onclick="UI.staff.classFilter=\'ended\';render()">Đã kết thúc (' + endedCount + ')</button>' +
      '</div>' +
      '<div class="search-box"><span class="search-ic">' + ic("search", "ic-sm") + '</span><input id="class-search" class="input" placeholder="Tìm tên lớp, mã lớp, phòng..." value="' + esc(UI.staff.classSearch) + '" oninput="UI.staff.classSearch=this.value;render()"></div>' +
    '</div>' +
    '<div class="class-grid">' + cardsHtml + '</div>'
  );
}

function renderStaffClassDetail(cls, assigned, u) {
  ensureUpcomingSessionsForClass(cls.id, 3);
  var all = DB.sessions.filter(function (s) { return s.classId === cls.id; }).sort(function (a, b) { return a.no - b.no; });
  var groups = { need: [], soon: [], hist: [], cancelled: [] };
  all.forEach(function (s) { groups[getSessionGroup(s)].push(s); });

  var tab = UI.staff.tab;
  var bodyHtml = "";
  var activeStu = cls.students.filter(function (st) { return !st.droppedAt; }).length;
  var classStatusChip = cls.ended
    ? '<span class="chip chip-muted">Đã kết thúc</span>'
    : '<span class="chip chip-dot chip-ok">Đang diễn ra</span>';

  var segmentedTabsHtml =
    '<div class="segmented-tabs">' +
      '<button class="seg-btn ' + (tab === "need" ? "active" : "") + '" onclick="staffSetTab(\'need\')"><span>Cần điểm danh</span><span class="seg-num">' + String(groups.need.length).padStart(2, "0") + '</span></button>' +
      '<button class="seg-btn ' + (tab === "soon" ? "active" : "") + '" onclick="staffSetTab(\'soon\')"><span>Buổi học sắp tới</span><span class="seg-num">' + String(groups.soon.length).padStart(2, "0") + '</span></button>' +
      '<button class="seg-btn ' + (tab === "hist" ? "active" : "") + '" onclick="staffSetTab(\'hist\')"><span>Lịch sử điểm danh</span><span class="seg-num">' + String(groups.hist.length).padStart(2, "0") + '</span></button>' +
    '</div>';

  if (tab === "need") {
    var needHtml = groups.need.length
      ? groups.need.map(function (s) {
          var codeCount = Object.keys(s.codes || {}).length;
          return (
            '<div class="need-hero-card">' +
              '<div>' +
                '<div class="need-hero-kicker">CẦN ĐIỂM DANH · ' + esc(formatDate(s.startTime).toUpperCase()) + '</div>' +
                '<div class="need-hero-title">Buổi ' + String(s.no).padStart(2, "0") + ' · ' + esc(s.topic) + '</div>' +
                '<div class="need-hero-meta">' +
                  esc(cls.timeSlot) + ' · ' + esc(cls.room) + ' · Phụ trách: ' + esc(u.name) + '<br>' +
                  'Mã cá nhân đã được sinh tự động cho ' + codeCount + ' học viên.' +
                '</div>' +
              '</div>' +
              '<div class="need-hero-cta">' +
                '<button class="btn btn-white" onclick="staffOpenSession(\'' + s.id + '\')">Thực hiện điểm danh ' + ic("arrowRight", "ic-sm") + '</button>' +
                '<div class="flex justify-between items-center" style="width:100%;">' +
                  '<span class="need-hero-sub">Chưa lưu kết quả điểm danh</span>' +
                  '<button class="btn-link" style="font-size:11.5px;" onclick="openExportPDFModal(\'' + s.id + '\')">Xuất phiếu PDF</button>' +
                '</div>' +
              '</div>' +
            '</div>'
          );
        }).join("")
      : '<div class="card"><div class="empty-state">Hiện không có buổi học nào thuộc nhóm Cần điểm danh.</div></div>';

    var soonPreview = groups.soon.length
      ? '<div class="section-heading">Buổi học sắp tới</div>' +
        '<div class="soon-cards-grid">' +
          groups.soon.map(function (s) {
            var codeCount = Object.keys(s.codes || {}).length;
            return (
              '<div class="soon-card">' +
                '<div class="flex justify-between items-center gap-8"><span class="chip chip-pr">Buổi ' + String(s.no).padStart(2, "0") + '</span><span class="text-muted">' + esc(formatDateShort(s.startTime)) + '</span></div>' +
                '<b style="font-size:14.5px;">' + esc(s.topic) + '</b>' +
                '<div class="text-muted">' + esc(cls.timeSlot) + ' · Đã sinh ' + codeCount + ' mã định danh</div>' +
                '<div class="flex gap-8 mt-8">' +
                  '<button class="btn btn-ghost btn-sm" style="flex:1;" onclick="openExportPDFModal(\'' + s.id + '\')">' + ic("file", "ic-sm") + ' Phiếu PDF</button>' +
                  '<button class="btn btn-soft btn-sm" style="flex:1;" onclick="staffOpenSession(\'' + s.id + '\')">Xem chi tiết</button>' +
                '</div>' +
              '</div>'
            );
          }).join("") +
        '</div>'
      : '';

    bodyHtml = needHtml + soonPreview;
  } else if (tab === "soon") {
    bodyHtml =
      '<div class="flex justify-between items-center wrap gap-12 mb-16">' +
        '<div class="text-muted">Chỉ cho phép xem thông tin, xem mã và xuất trước phiếu mã PDF cho học viên.</div>' +
      '</div>' +
      (groups.soon.length
        ? '<div class="soon-cards-grid">' +
            groups.soon.map(function (s) {
              var codeCount = Object.keys(s.codes || {}).length;
              return (
                '<div class="soon-card">' +
                  '<div class="flex justify-between items-center gap-8"><span class="chip chip-pr">Buổi ' + String(s.no).padStart(2, "0") + '</span><span class="text-muted">' + esc(formatDate(s.startTime)) + '</span></div>' +
                  '<b style="font-size:15px;">' + esc(s.topic) + '</b>' +
                  '<div class="text-muted">' + esc(cls.timeSlot) + ' · ' + esc(cls.room) + ' · ' + codeCount + ' mã đã sinh</div>' +
                  '<div class="flex gap-8 mt-8">' +
                    '<button class="btn btn-ghost btn-sm" style="flex:1;" onclick="openExportPDFModal(\'' + s.id + '\')">' + ic("file", "ic-sm") + ' Xuất phiếu PDF</button>' +
                    '<button class="btn btn-soft btn-sm" style="flex:1;" onclick="staffOpenSession(\'' + s.id + '\')">Xem chi tiết</button>' +
                  '</div>' +
                '</div>'
              );
            }).join("") +
          '</div>'
        : '<div class="card"><div class="empty-state">Không có buổi học sắp tới.</div></div>');
  } else {
    var modeSwitch =
      '<div class="flex justify-between items-center wrap gap-12" style="width:100%;">' +
        '<div class="flex gap-8 wrap">' +
          '<button class="btn btn-sm ' + (UI.staff.histMode === "session" ? "btn-primary" : "btn-ghost") + '" onclick="staffSetHistMode(\'session\')">' + ic("calendar", "ic-sm") + ' Theo buổi học</button>' +
          '<button class="btn btn-sm ' + (UI.staff.histMode === "student" ? "btn-primary" : "btn-ghost") + '" onclick="staffSetHistMode(\'student\')">' + ic("users", "ic-sm") + ' Theo học viên</button>' +
        '</div>' +
        '<button class="btn btn-ghost btn-sm" onclick="openClassAuditLogModal(\'' + cls.id + '\')">' + ic("history", "ic-sm") + ' Nhật ký điều chỉnh</button>' +
      '</div>';

    if (UI.staff.histMode !== "student") {
      UI.staff.histMode = "session";
      bodyHtml = '<div class="card"><div class="mb-16">' + modeSwitch + '</div>' + (groups.hist.length
        ? groups.hist.slice().reverse().map(function (s) {
            var ids = Object.keys(s.results || {});
            var pCount = ids.filter(function (id) { return s.results[id] === "P"; }).length;
            var aCount = ids.length - pCount;
            var saver = s.savedBy ? getUser(s.savedBy) : null;
            return (
              '<div class="soft-row">' +
                '<div>' +
                  '<div class="flex items-center gap-8 wrap"><b>Buổi ' + String(s.no).padStart(2, "0") + ' · ' + esc(s.topic) + '</b><span class="chip chip-ok">Có mặt: ' + pCount + '</span><span class="chip ' + (aCount ? 'chip-er' : 'chip-muted') + '">Vắng: ' + aCount + '</span>' + (s.auditLogs && s.auditLogs.length ? '<span class="chip chip-pr">' + s.auditLogs.length + ' điều chỉnh</span>' : '') + '</div>' +
                  '<div class="text-muted mt-8">' + esc(formatDate(s.startTime)) + ' · Điểm danh: <b>' + (saver ? esc(saver.name) : "—") + '</b> · ' + esc(formatDateTime(s.savedAt)) + '</div>' +
                '</div>' +
                '<button class="btn btn-white btn-sm" onclick="staffOpenSession(\'' + s.id + '\')">Chi tiết &amp; Điều chỉnh ' + ic("arrowRight", "ic-sm") + '</button>' +
              '</div>'
            );
          }).join("")
        : '<div class="empty-state">Chưa có buổi học nào được lưu điểm danh.</div>') + '</div>';
    } else {
      bodyHtml =
        '<div class="card-table-shell">' +
          '<div class="card-table-head">' + modeSwitch + '</div>' +
          '<div class="table-wrap">' +
            '<table class="data-table">' +
              '<thead><tr><th>Học viên</th><th>Tình trạng</th><th>Đã diễn ra</th><th>Có mặt</th><th>Vắng</th><th>Cảnh báo</th><th></th></tr></thead>' +
              '<tbody>' +
                cls.students.map(function (stu) {
                  var su = getUser(stu.id);
                  var st = countStudentClassStats(stu.id, cls.id);
                  return (
                    '<tr class="' + (stu.droppedAt ? 'row-dropped' : st.absent >= 2 ? 'row-absent' : '') + '">' +
                      '<td><div class="student-cell"><div class="avatar ' + (stu.droppedAt ? 'avatar-muted' : '') + '">' + esc(initials(su.name)) + '</div><div><b>' + esc(su.name) + '</b><div class="text-muted" style="font-size:11.5px;">' + esc(su.id) + '</div></div></div></td>' +
                      '<td>' + (stu.droppedAt ? '<span class="chip chip-muted">Ngừng học từ ' + esc(formatDateShort(stu.droppedAt)) + '</span>' : '<span class="chip chip-dot chip-ok">Đang học</span>') + '</td>' +
                      '<td><b>' + st.total + '</b></td>' +
                      '<td><span class="status-pill ok">' + st.present + '</span></td>' +
                      '<td><span class="status-pill ' + (st.absent > 0 ? 'er' : 'ok') + '">' + st.absent + '</span></td>' +
                      '<td>' + (st.absent >= 2 ? '<span class="chip chip-warn">Đã vắng ' + st.absent + ' buổi</span>' : '<span class="text-muted">—</span>') + '</td>' +
                      '<td style="text-align:right;"><button class="btn btn-soft btn-xs" onclick="staffOpenStudentHistory(\'' + stu.id + '\')">Xem lịch sử</button></td>' +
                    '</tr>'
                  );
                }).join("") +
              '</tbody>' +
            '</table>' +
          '</div>' +
        '</div>';
    }
  }

  return (
    '<div class="mb-12"><button class="btn-link" onclick="staffBackToClasses()">' + ic("arrowLeft", "ic-sm") + ' Danh sách lớp học</button></div>' +
    '<div class="page-header">' +
      '<div>' +
        '<div class="flex items-center gap-12 wrap"><h1>' + esc(cls.name) + '</h1>' + classStatusChip + '</div>' +
        '<p>Mã lớp: ' + esc(cls.id) + ' · Thứ ' + esc(cls.schedule) + ' (' + esc(cls.timeSlot) + ') · ' + esc(cls.room) + ' · ' + activeStu + ' học viên' + (cls.ended ? '' : ' đang học') + '</p>' +
      '</div>' +
    '</div>' +
    segmentedTabsHtml +
    bodyHtml
  );
}

function renderStaffSessionDetail(cls, s) {
  var g = getSessionGroup(s);
  var activeStudents = cls.students.filter(function (stu) { return isStudentActiveAt(stu, s.startTime); });
  var q = (UI.staff.search || "").trim().toLowerCase();
  var visibleStudents = cls.students.filter(function (stu) {
    if (!q) return true;
    var u = getUser(stu.id);
    return u.name.toLowerCase().indexOf(q) !== -1 || u.id.toLowerCase().indexOf(q) !== -1;
  });

  var headerBadge = g === "need"
    ? '<span class="chip chip-dot chip-warn">Cần điểm danh</span>'
    : g === "soon"
      ? '<span class="chip chip-dot chip-pr">Buổi học sắp tới</span>'
      : '<span class="chip chip-dot chip-ok">Đã điểm danh</span>';

  var summaryBar = "";
  if (g === "need") {
    var tickedN = activeStudents.filter(function (stu) { return !!UI.staff.ticks[stu.id]; }).length;
    var untickedN = activeStudents.length - tickedN;
    var pctDone = activeStudents.length ? Math.round((tickedN / activeStudents.length) * 100) : 0;
    summaryBar =
      '<div class="stat-grid">' +
        '<div class="stat-card"><div class="stat-top"><div class="stat-val">' + String(activeStudents.length).padStart(2, "0") + '</div><div class="stat-icon">' + ic("users") + '</div></div><div class="stat-label">Sĩ số điểm danh</div><div class="stat-sub">Học viên đang học</div></div>' +
        '<div class="stat-card ok"><div class="stat-top"><div class="stat-val">' + String(tickedN).padStart(2, "0") + '</div><div class="stat-icon">' + ic("checkBox") + '</div></div><div class="stat-label">Đã chọn Có mặt</div><div class="stat-sub">Đã nhận phiếu mã</div></div>' +
        '<div class="stat-card er"><div class="stat-top"><div class="stat-val">' + String(untickedN).padStart(2, "0") + '</div><div class="stat-icon">' + ic("calendar") + '</div></div><div class="stat-label">Chưa chọn (Vắng)</div><div class="stat-sub">Ghi nhận Vắng khi lưu</div></div>' +
      '</div>' +
      '<div class="att-progress-card">' +
        '<div class="flex justify-between items-center gap-8 wrap">' +
          '<div style="font-size:13px;font-weight:700;color:var(--text);">Tiến độ gọi tên: <span style="color:var(--primary);">' + tickedN + ' / ' + activeStudents.length + ' học viên có mặt</span></div>' +
          '<span class="text-muted" style="font-size:12px;">Nhấn trực tiếp vào từng dòng học viên để đánh dấu Có mặt</span>' +
        '</div>' +
        '<div class="att-progress-track"><div class="att-progress-fill" style="width:' + pctDone + '%;"></div></div>' +
      '</div>';
  } else if (g === "soon") {
    summaryBar = '<div class="alert alert-info mb-16">' + ic("lock") + '<div>Buổi học chưa đến thời điểm bắt đầu. Bạn có thể xem danh sách học viên, xem mã định danh và xuất phiếu mã PDF để chuẩn bị trước giờ học.</div></div>';
  } else {
    var pN = Object.keys(s.results).filter(function (k) { return s.results[k] === "P"; }).length;
    var aN = Object.keys(s.results).length - pN;
    var saver = s.savedBy ? getUser(s.savedBy) : null;
    summaryBar =
      '<div class="stat-grid">' +
        '<div class="stat-card ok"><div class="stat-top"><div class="stat-val">' + String(pN).padStart(2, "0") + '</div><div class="stat-icon">' + ic("checkBox") + '</div></div><div class="stat-label">Có mặt</div><div class="stat-sub">Kết quả đã lưu</div></div>' +
        '<div class="stat-card er"><div class="stat-top"><div class="stat-val">' + String(aN).padStart(2, "0") + '</div><div class="stat-icon">' + ic("calendar") + '</div></div><div class="stat-label">Vắng</div><div class="stat-sub">Cập nhật theo điều chỉnh</div></div>' +
        '<div class="stat-card"><div class="stat-top"><div class="stat-val">' + String((s.auditLogs || []).length).padStart(2, "0") + '</div><div class="stat-icon">' + ic("history") + '</div></div><div class="stat-label">Lần điều chỉnh</div><div class="stat-sub">Điểm danh: ' + (saver ? esc(saver.name) : '—') + '</div></div>' +
      '</div>';
  }

  var rowsHtml = visibleStudents.map(function (stu, idx) {
    var u = getUser(stu.id);
    var active = isStudentActiveAt(stu, s.startTime);
    var code = s.codes[stu.id];
    var expired = g === "hist" && isCodeExpired(s);
    var codeCell = !active
      ? '<span class="text-muted">—</span>'
      : '<div><span class="code-pill ' + (expired ? 'expired' : '') + '">' + esc(code) + '</span></div>' +
        (g === "hist"
          ? '<div class="text-muted" style="font-size:11px;margin-top:3px;">' + (expired ? 'Hết hạn tra cứu (>7 ngày)' : 'Còn hiệu lực ' + daysLeftForCode(s) + ' ngày') + '</div>'
          : '');

    var actionCell = "";
    if (!active) {
      actionCell = '<span class="chip chip-muted">Ngừng học từ ' + esc(formatDateShort(stu.droppedAt)) + '</span>';
    } else if (g === "need") {
      var checked = !!UI.staff.ticks[stu.id];
      actionCell = '<label class="att-check ' + (checked ? 'checked' : '') + '" onclick="event.stopPropagation()"><input type="checkbox" ' + (checked ? 'checked' : '') + ' onchange="staffToggleTick(\'' + stu.id + '\', this.checked)"><span>Có mặt</span></label>';
    } else if (g === "soon") {
      actionCell = '<span class="text-muted">Chưa mở điểm danh</span>';
    } else {
      var res = s.results[stu.id];
      var stStats = countStudentClassStats(stu.id, cls.id);
      actionCell =
        '<div class="flex items-center gap-8 wrap">' +
          '<button type="button" class="att-status-btn" onclick="openAttendanceDetailModal(\'' + s.id + '\',\'' + stu.id + '\')" title="Xem chi tiết điểm danh"><span class="status-pill ' + (res === "P" ? "ok" : "er") + '">' + (res === "P" ? "Có mặt" : "Vắng") + '</span></button>' +
          (stStats.absent >= 2 ? '<span class="chip chip-warn">' + stStats.absent + ' buổi vắng</span>' : '') +
          '<button class="btn btn-ghost btn-xs" onclick="openAdjustModal(\'' + s.id + '\',\'' + stu.id + '\')">' + ic("edit", "ic-sm") + ' Điều chỉnh</button>' +
        '</div>';
    }

    var rowCls = !active ? "row-dropped" : (g === "hist" && s.results[stu.id] === "A" ? "row-absent" : g === "need" ? "tr-clickable" : "");
    var rowClickAttr = (active && g === "need") ? ' onclick="staffToggleTick(\'' + stu.id + '\', ' + (!UI.staff.ticks[stu.id] ? 'true' : 'false') + ')"' : '';
    return (
      '<tr class="' + rowCls + '"' + rowClickAttr + '>' +
        '<td class="text-muted">' + (idx + 1) + '</td>' +
        '<td><div class="student-cell"><div class="avatar ' + (!active ? 'avatar-muted' : '') + '">' + esc(initials(u.name)) + '</div><div><b>' + esc(u.name) + '</b><div class="text-muted" style="font-size:11.5px;">' + esc(u.id) + (!active ? ' · Đã ngừng học' : '') + '</div></div></div></td>' +
        '<td>' + codeCell + '</td>' +
        '<td>' + actionCell + '</td>' +
      '</tr>'
    );
  }).join("");

  var auditHtml = "";
  if (g === "hist") {
    var logs = (s.auditLogs || []).slice().reverse();
    auditHtml =
      '<div class="card">' +
        '<div class="card-header"><h3 class="card-title">' + ic("history") + ' Lịch sử điều chỉnh buổi học (' + logs.length + ')</h3></div>' +
        (logs.length
          ? '<div class="audit-list">' + logs.map(function (l) {
              var su = getUser(l.studentId);
              var by = getUser(l.by);
              return (
                '<div class="audit-item">' +
                  '<div class="audit-head"><div><b>' + esc(su.name) + '</b> <span class="text-muted">(' + esc(su.id) + ')</span></div><div class="flex items-center gap-6"><span class="chip ' + (l.from === "P" ? "chip-ok" : "chip-er") + '">' + (l.from === "P" ? "Có mặt" : "Vắng") + '</span>' + ic("arrowRight", "ic-sm") + '<span class="chip ' + (l.to === "P" ? "chip-ok" : "chip-er") + '">' + (l.to === "P" ? "Có mặt" : "Vắng") + '</span></div></div>' +
                  '<div><b>Lý do:</b> ' + esc(l.reason) + '</div>' +
                  '<div class="audit-meta mt-8">Thực hiện bởi <b>' + esc(by.name) + '</b> (' + ROLE_SHORT[by.role] + ') · ' + esc(formatDateTime(l.at)) + '</div>' +
                '</div>'
              );
            }).join("") + '</div>'
          : '<div class="text-muted">Chưa có điều chỉnh nào cho buổi học này.</div>') +
      '</div>';
  }

  return (
    '<div class="mb-12"><button class="btn-link" onclick="staffBackToSessions()">' + ic("arrowLeft", "ic-sm") + ' Danh sách buổi học</button></div>' +
    '<div class="page-header">' +
      '<div><div class="flex items-center gap-12 wrap"><h1>' + esc(cls.name) + ' · Buổi ' + s.no + '</h1>' + headerBadge + '</div><p>' + esc(s.topic) + ' · ' + esc(formatDate(s.startTime)) + ' · ' + esc(cls.timeSlot) + '</p></div>' +
      '<div class="flex gap-8 wrap">' +
        (g !== "hist" ? '<button class="btn btn-ghost" onclick="openExportPDFModal(\'' + s.id + '\')">' + ic("file", "ic-sm") + ' Xuất phiếu mã định danh (PDF)</button>' : '') +
        (g === "need" ? '<button class="btn btn-primary" onclick="openSaveAttendanceConfirm(\'' + s.id + '\')">' + ic("check", "ic-sm") + ' Lưu điểm danh</button>' : '') +
      '</div>' +
    '</div>' +
    summaryBar +
    '<div class="card-table-shell">' +
      '<div class="card-table-head">' +
        '<h3 class="card-title">Danh sách học viên (' + cls.students.length + ')</h3>' +
        '<div class="flex items-center gap-8 wrap">' +
          '<div class="input-icon-wrap" style="width:230px;"><span class="input-left-ic">' + ic("search", "ic-sm") + '</span><input id="staff-search" class="input" style="padding-top:7px;padding-bottom:7px;" placeholder="Tìm tên hoặc mã HV..." value="' + esc(UI.staff.search) + '" oninput="UI.staff.search=this.value;render()"></div>' +
          (g === "need" ? '<button class="btn btn-soft btn-xs" onclick="staffTickAll(true)">Chọn tất cả</button><button class="btn btn-ghost btn-xs" onclick="staffTickAll(false)">Bỏ chọn</button>' : '') +
        '</div>' +
      '</div>' +
      '<div class="table-wrap"><table class="data-table"><thead><tr><th style="width:54px;">STT</th><th>Học viên</th><th>Mã định danh</th><th>' + (g === "hist" ? "Kết quả điểm danh" : "Trạng thái") + '</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div>' +
    '</div>' +
    auditHtml
  );
}

function renderStaffStudentHistoryDetail(cls, studentId) {
  var stuUser = getUser(studentId);
  var stuEntry = getStudentEntry(cls, studentId);
  var stats = countStudentClassStats(studentId, cls.id);
  var sessions = DB.sessions.filter(function (s) {
    return s.classId === cls.id && s.status === "saved" && (s.results[studentId] === "P" || s.results[studentId] === "A");
  }).sort(function (a, b) { return a.startTime - b.startTime; });

  var studentLogs = [];
  sessions.forEach(function (s) {
    (s.auditLogs || []).forEach(function (l) { if (l.studentId === studentId) studentLogs.push({ session: s, log: l }); });
  });
  studentLogs.sort(function (a, b) { return b.log.at - a.log.at; });

  return (
    '<div class="mb-12"><button class="btn-link" onclick="UI.staff.studentId=null;render()">' + ic("arrowLeft", "ic-sm") + ' Danh sách học viên lớp ' + esc(cls.name) + '</button></div>' +
    '<div class="page-header">' +
      '<div><div class="flex items-center gap-12 wrap"><h1>' + esc(stuUser.name) + '</h1>' + (stuEntry.droppedAt ? '<span class="chip chip-muted">Ngừng học từ ' + esc(formatDateShort(stuEntry.droppedAt)) + '</span>' : '<span class="chip chip-dot chip-ok">Đang học</span>') + '</div><p>Mã học viên: ' + esc(stuUser.id) + ' · Lớp ' + esc(cls.name) + '</p></div>' +
    '</div>' +
    (stats.absent >= 2 ? '<div class="alert alert-warn mb-16">' + ic("alert") + '<div>Học viên đã đạt <b>' + stats.absent + ' buổi Vắng</b> tại lớp ' + esc(cls.name) + '. Hệ thống đã gửi cảnh báo chuyên cần đến học viên.</div></div>' : '') +
    '<div class="stat-grid">' +
      '<div class="stat-card"><div class="stat-top"><div class="stat-val">' + String(stats.total).padStart(2, "0") + '</div><div class="stat-icon">' + ic("calendar") + '</div></div><div class="stat-label">Buổi học đã diễn ra</div><div class="stat-sub">Đã lưu kết quả điểm danh</div></div>' +
      '<div class="stat-card ok"><div class="stat-top"><div class="stat-val">' + String(stats.present).padStart(2, "0") + '</div><div class="stat-icon">' + ic("checkBox") + '</div></div><div class="stat-label">Buổi có mặt</div><div class="stat-sub">Kết quả đã được lưu</div></div>' +
      '<div class="stat-card er"><div class="stat-top"><div class="stat-val">' + String(stats.absent).padStart(2, "0") + '</div><div class="stat-icon">' + ic("calendar") + '</div></div><div class="stat-label">Buổi vắng</div><div class="stat-sub">Cập nhật theo điều chỉnh</div></div>' +
    '</div>' +
    '<div class="card-table-shell">' +
      '<div class="card-table-head"><h3 class="card-title">Lịch sử điểm danh theo từng buổi</h3></div>' +
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>Buổi</th><th>Ngày học</th><th>Nội dung buổi học</th><th>Mã định danh</th><th>Kết quả</th><th></th></tr></thead><tbody>' +
        sessions.map(function (s) {
          var r = s.results[studentId];
          var isAbs = r === "A";
          return '<tr class="' + (isAbs ? "row-absent" : "") + '"><td class="text-muted">' + String(s.no).padStart(2, "0") + '</td><td><b>' + esc(formatDateShort(s.startTime)) + '</b></td><td>' + esc(s.topic) + '</td><td><span class="code-pill ' + (isCodeExpired(s) ? 'expired' : '') + '">' + esc(s.codes[studentId]) + '</span></td><td><button type="button" class="att-status-btn" onclick="openAttendanceDetailModal(\'' + s.id + '\',\'' + studentId + '\')" title="Xem chi tiết điểm danh"><span class="status-pill ' + (isAbs ? "er" : "ok") + '">' + (isAbs ? "Vắng" : "Có mặt") + '</span></button></td><td style="text-align:right;"><button class="btn btn-ghost btn-xs" onclick="openAdjustModal(\'' + s.id + '\',\'' + studentId + '\')">' + ic("edit", "ic-sm") + ' Điều chỉnh</button></td></tr>';
        }).join("") +
      '</tbody></table></div>' +
    '</div>' +
    '<div class="card">' +
      '<div class="card-header"><h3 class="card-title">' + ic("history") + ' Lịch sử điều chỉnh (' + studentLogs.length + ')</h3></div>' +
      (studentLogs.length
        ? '<div class="audit-list">' + studentLogs.map(function (x) {
            var by = getUser(x.log.by);
            return '<div class="audit-item"><div class="audit-head"><b>Buổi ' + x.session.no + '</b><div class="flex items-center gap-6"><span class="chip ' + (x.log.from === "P" ? "chip-ok" : "chip-er") + '">' + (x.log.from === "P" ? "Có mặt" : "Vắng") + '</span>' + ic("arrowRight", "ic-sm") + '<span class="chip ' + (x.log.to === "P" ? "chip-ok" : "chip-er") + '">' + (x.log.to === "P" ? "Có mặt" : "Vắng") + '</span></div></div><div><b>Lý do:</b> ' + esc(x.log.reason) + '</div><div class="audit-meta mt-8">Bởi <b>' + esc(by.name) + '</b> (' + ROLE_SHORT[by.role] + ') · ' + esc(formatDateTime(x.log.at)) + '</div></div>';
          }).join("") + '</div>'
        : '<div class="text-muted">Chưa có lần điều chỉnh nào cho học viên này.</div>') +
    '</div>'
  );
}

function renderStaffAllAuditView(u) {
  var assignedIds = DB.classes.filter(function (c) { return c.status !== "draft" && c.staff.indexOf(u.id) !== -1; }).map(function (c) { return c.id; });
  var logs = [];
  DB.sessions.forEach(function (s) {
    if (assignedIds.indexOf(s.classId) !== -1 && s.auditLogs && s.auditLogs.length) {
      s.auditLogs.forEach(function (l) { logs.push({ session: s, log: l }); });
    }
  });
  logs.sort(function (a, b) { return b.log.at - a.log.at; });

  return (
    '<div class="kicker">ĐỐI SOÁT DỮ LIỆU</div>' +
    '<div class="page-header"><div><h1>Lịch sử điều chỉnh điểm danh</h1><p>Lưu vết đầy đủ mọi thay đổi kết quả điểm danh thuộc các lớp được phân công.</p></div></div>' +
    '<div class="card">' +
      (logs.length
        ? '<div class="audit-list">' + logs.map(function (item) {
            var c = getClass(item.session.classId);
            var stu = getUser(item.log.studentId);
            var by = getUser(item.log.by);
            return '<div class="audit-item"><div class="audit-head"><div><b>' + esc(c.name) + ' · Buổi ' + item.session.no + '</b> · ' + esc(stu.name) + ' <span class="text-muted">(' + esc(stu.id) + ')</span></div><div class="flex items-center gap-6"><span class="chip ' + (item.log.from === "P" ? "chip-ok" : "chip-er") + '">' + (item.log.from === "P" ? "Có mặt" : "Vắng") + '</span>' + ic("arrowRight", "ic-sm") + '<span class="chip ' + (item.log.to === "P" ? "chip-ok" : "chip-er") + '">' + (item.log.to === "P" ? "Có mặt" : "Vắng") + '</span></div></div><div><b>Lý do:</b> ' + esc(item.log.reason) + '</div><div class="audit-meta mt-8">Thực hiện bởi <b>' + esc(by.name) + '</b> (' + ROLE_SHORT[by.role] + ') · ' + esc(formatDateTime(item.log.at)) + '</div></div>';
          }).join("") + '</div>'
        : '<div class="empty-state">Chưa phát sinh lịch sử điều chỉnh điểm danh nào.</div>') +
    '</div>'
  );
}

/* ==================== Student Attendance Views ==================== */
function renderStudentAttendanceView() {
  var u = currentUser();
  var myClasses = DB.classes.filter(function (c) {
    return c.status !== "draft" && c.students.some(function (st) { return st.id === u.id; });
  });
  if (!myClasses.length) {
    return '<div class="card"><div class="empty-state">Bạn chưa tham gia lớp học nào tại trung tâm.</div></div>';
  }

  if (!UI.student.classId || !myClasses.some(function (c) { return c.id === UI.student.classId; })) {
    UI.student.classId = null;
    return renderStudentClassList(myClasses, u);
  }

  return renderStudentAttendanceDetail(getClass(UI.student.classId), myClasses, u);
}

function renderStudentClassList(myClasses, u) {
  var q = (UI.student.classSearch || "").trim().toLowerCase();
  var flt = UI.student.classFilter || "all";
  var activeN = myClasses.filter(function (c) { var st = getStudentEntry(c, u.id); return !c.ended && !st.droppedAt; }).length;
  var pastN = myClasses.length - activeN;

  var filtered = myClasses.filter(function (c) {
    var st = getStudentEntry(c, u.id);
    var isPast = c.ended || !!st.droppedAt;
    if (flt === "active" && isPast) return false;
    if (flt === "ended" && !isPast) return false;
    if (q && c.name.toLowerCase().indexOf(q) === -1 && c.id.toLowerCase().indexOf(q) === -1) return false;
    return true;
  });

  var cardsHtml = filtered.length ? filtered.map(function (c) {
    var stuEntry = getStudentEntry(c, u.id);
    var st = countStudentClassStats(u.id, c.id);
    var teacher = c.staff.length ? getUser(c.staff[0]) : null;
    var statusChip = stuEntry.droppedAt
      ? '<span class="chip chip-muted">Đã ngừng học</span>'
      : c.ended
        ? '<span class="chip chip-muted">Đã kết thúc</span>'
        : '<span class="chip chip-dot chip-ok">Đang học</span>';

    return (
      '<div class="class-card" onclick="studentSelectClass(\'' + c.id + '\')">' +
        '<div class="class-card-top">' +
          '<div>' +
            '<h3>' + esc(c.name) + '</h3>' +
            '<div class="class-code-sub">' + esc(c.id) + '</div>' +
          '</div>' +
          statusChip +
        '</div>' +
        '<div class="class-meta">' +
          '<div class="meta-item">' + ic("calendar", "ic-sm") + '<span>Thứ ' + esc(c.schedule) + '</span></div>' +
          '<div class="meta-item">' + ic("clock", "ic-sm") + '<span>' + esc(c.timeSlot) + '</span></div>' +
          '<div class="meta-item">' + ic("pin", "ic-sm") + '<span>' + esc(c.room) + '</span></div>' +
          '<div class="meta-item">' + ic("users", "ic-sm") + '<span>' + (teacher ? esc(teacher.name) : '—') + '</span></div>' +
        '</div>' +
        '<div class="class-divider"></div>' +
        '<div class="class-stats-mini">' +
          '<span class="chip chip-pr">Đã diễn ra: ' + st.total + ' buổi</span>' +
          '<span class="chip chip-ok">Có mặt: ' + st.present + '</span>' +
          '<span class="chip ' + (st.absent > 0 ? 'chip-er' : 'chip-muted') + '">Vắng: ' + st.absent + '</span>' +
          (st.absent >= 2 ? '<span class="chip chip-warn">Cảnh báo vắng</span>' : '') +
        '</div>' +
        '<div class="class-card-foot">' +
          '<span class="text-muted">' + (stuEntry.droppedAt ? 'Ngừng học từ ' + esc(formatDateShort(stuEntry.droppedAt)) : c.ended ? 'Lớp học đã hoàn thành' : 'Đang theo học') + '</span>' +
          '<button type="button" class="btn btn-soft btn-xs" onclick="event.stopPropagation();studentSelectClass(\'' + c.id + '\')">Xem lịch sử ' + ic("arrowRight", "ic-sm") + '</button>' +
        '</div>' +
      '</div>'
    );
  }).join("") : '<div class="card" style="grid-column:1/-1;"><div class="empty-state">Không tìm thấy lớp học phù hợp.</div></div>';

  return (
    '<div class="kicker">KHÓA HỌC CỦA TÔI / ĐIỂM DANH</div>' +
    '<div class="page-header">' +
      '<div><h1>Danh sách lớp học của tôi</h1><p>Chọn lớp học bạn đã và đang tham gia để tra cứu chi tiết lịch sử điểm danh cá nhân.</p></div>' +
    '</div>' +
    '<div class="toolbar-row">' +
      '<div class="kn-pill-tabs">' +
        '<button type="button" class="kn-pill-tab ' + (flt === "all" ? "active" : "") + '" onclick="UI.student.classFilter=\'all\';render()">Tất cả (' + myClasses.length + ')</button>' +
        '<button type="button" class="kn-pill-tab ' + (flt === "active" ? "active" : "") + '" onclick="UI.student.classFilter=\'active\';render()">Đang học (' + activeN + ')</button>' +
        '<button type="button" class="kn-pill-tab ' + (flt === "ended" ? "active" : "") + '" onclick="UI.student.classFilter=\'ended\';render()">Đã kết thúc / Ngừng học (' + pastN + ')</button>' +
      '</div>' +
      '<div class="search-box"><span class="search-ic">' + ic("search", "ic-sm") + '</span><input id="class-search" class="input" placeholder="Tìm tên lớp, mã lớp..." value="' + esc(UI.student.classSearch) + '" oninput="UI.student.classSearch=this.value;render()"></div>' +
    '</div>' +
    '<div class="class-grid">' + cardsHtml + '</div>'
  );
}

function renderStudentAttendanceDetail(cls, myClasses, u) {
  var stuEntry = getStudentEntry(cls, u.id);
  var stats = countStudentClassStats(u.id, cls.id);
  var teacher = cls.staff.length ? getUser(cls.staff[0]) : null;
  var statusChip = stuEntry.droppedAt
    ? '<span class="chip chip-muted">Đã ngừng học</span>'
    : cls.ended
      ? '<span class="chip chip-muted">Đã kết thúc</span>'
      : '<span class="chip chip-dot chip-ok">Đang học</span>';

  var allSaved = DB.sessions.filter(function (s) {
    return s.classId === cls.id && s.status === "saved" && (s.results[u.id] === "P" || s.results[u.id] === "A");
  }).sort(function (a, b) { return a.startTime - b.startTime; });

  var filterVal = UI.student.statusFilter || "all";
  var sessions = allSaved.filter(function (s) {
    if (filterVal === "P") return s.results[u.id] === "P";
    if (filterVal === "A") return s.results[u.id] === "A";
    return true;
  });

  var cancelledList = DB.sessions.filter(function (s) { return s.classId === cls.id && s.status === "cancelled"; });

  return (
    '<div class="mb-12"><button class="btn-link" onclick="studentBackToClasses()">' + ic("arrowLeft", "ic-sm") + ' Danh sách lớp học</button></div>' +
    '<div class="page-header">' +
      '<div>' +
        '<div class="flex items-center gap-12 wrap"><h1>' + esc(cls.name) + '</h1>' + statusChip + '</div>' +
        '<p>Mã lớp: ' + esc(cls.id) + ' · Lịch thứ ' + esc(cls.schedule) + ' (' + esc(cls.timeSlot) + ')' + (teacher ? ' · Giảng viên ' + esc(teacher.name) : '') + '</p>' +
      '</div>' +
    '</div>' +
    (stats.absent >= 2 ? '<div class="alert alert-warn mb-16">' + ic("alert") + '<div><b>Cảnh báo số buổi vắng:</b> Bạn đã đạt <b>' + stats.absent + ' buổi Vắng</b> trong lớp học này. Vui lòng theo dõi chuyên cần để đảm bảo điều kiện cam kết đầu ra.</div></div>' : '') +
    (stuEntry.droppedAt ? '<div class="alert alert-info mb-16">' + ic("info") + '<div>Bạn đã ngừng học lớp này từ ngày ' + esc(formatDateShort(stuEntry.droppedAt)) + '. Toàn bộ lịch sử điểm danh trước đó vẫn được bảo toàn đầy đủ.</div></div>' : '') +
    '<div class="stat-grid">' +
      '<div class="stat-card"><div class="stat-top"><div class="stat-val">' + String(stats.total).padStart(2, "0") + '</div><div class="stat-icon">' + ic("calendar") + '</div></div><div class="stat-label">Buổi học đã diễn ra</div><div class="stat-sub">Đã lưu kết quả điểm danh</div></div>' +
      '<div class="stat-card ok"><div class="stat-top"><div class="stat-val">' + String(stats.present).padStart(2, "0") + '</div><div class="stat-icon">' + ic("checkBox") + '</div></div><div class="stat-label">Buổi có mặt</div><div class="stat-sub">Kết quả đã được lưu</div></div>' +
      '<div class="stat-card er"><div class="stat-top"><div class="stat-val">' + String(stats.absent).padStart(2, "0") + '</div><div class="stat-icon">' + ic("calendar") + '</div></div><div class="stat-label">Buổi vắng</div><div class="stat-sub">Cập nhật khi có điều chỉnh</div></div>' +
    '</div>' +
    '<div class="card-table-shell">' +
      '<div class="card-table-head">' +
        '<h3 class="card-title">Lịch sử điểm danh</h3>' +
        '<div class="flex items-center gap-8 wrap">' +
          '<select class="filter-pill" onchange="UI.student.statusFilter=this.value;render()">' +
            '<option value="all"' + (filterVal === "all" ? " selected" : "") + '>Tất cả trạng thái</option>' +
            '<option value="P"' + (filterVal === "P" ? " selected" : "") + '>Có mặt</option>' +
            '<option value="A"' + (filterVal === "A" ? " selected" : "") + '>Vắng</option>' +
          '</select>' +
        '</div>' +
      '</div>' +
      (sessions.length
        ? '<div class="table-wrap"><table class="data-table"><thead><tr><th style="width:72px;">Buổi</th><th style="width:140px;">Ngày học</th><th>Nội dung buổi học</th><th style="width:140px;">Kết quả</th><th style="width:130px;text-align:right;">Thao tác</th></tr></thead><tbody>' +
            sessions.map(function (s) {
              var r = s.results[u.id];
              var isAbs = r === "A";
              var canComplain = isAbs && knIsWithin7Days(s.savedAt);
              var isAttLocked = canComplain && knIsAttSessionLocked(u.id, s.id);
              return (
                '<tr class="' + (isAbs ? "row-absent" : "") + '">' +
                  '<td class="text-muted">' + String(s.no).padStart(2, "0") + '</td>' +
                  '<td><b>' + esc(formatDateShort(s.startTime)) + '</b></td>' +
                  '<td>' + esc(s.topic) + '</td>' +
                  '<td><span class="status-pill ' + (isAbs ? "er" : "ok") + '">' + (isAbs ? "Vắng" : "Có mặt") + '</span></td>' +
                  '<td style="text-align:right;">' +
                    (canComplain
                      ? (isAttLocked
                          ? '<button type="button" class="btn btn-ghost btn-xs" disabled title="Đã hết 3/3 lượt đối chiếu mã định danh">Khiếu nại</button>'
                          : '<button type="button" class="btn btn-soft btn-xs" onclick="knOpenAttVerifyModal(\'' + esc(cls.id) + '\',\'' + esc(s.id) + '\')">Khiếu nại</button>')
                      : '<span class="text-muted text-sm">—</span>') +
                  '</td>' +
                '</tr>'
              );
            }).join("") +
          '</tbody></table></div>'
        : '<div class="empty-state">Không có buổi học phù hợp bộ lọc.</div>') +
      '<div class="card-table-foot">Hiển thị ' + sessions.length + ' / ' + allSaved.length + ' buổi đã lưu kết quả</div>' +
    '</div>' +
    '<div class="sage-callout">' +
      '<div>Thông tin điểm danh được cập nhật khi nhân sự lớp lưu hoặc điều chỉnh kết quả. Khi phát sinh ngày nghỉ theo lịch, buổi học được dời sang buổi kế tiếp mà không bỏ bài.</div>' +
    '</div>'
  );
}

function renderGiaoVuNoticeView() {
  var u = currentUser();
  return (
    '<div class="kicker">PHÂN QUYỀN HỆ THỐNG</div>' +
    '<div class="page-header"><div><h1>Phân hệ Điểm danh</h1><p>Tài khoản ' + esc(u.name) + ' · Vai trò Giáo vụ</p></div></div>' +
    '<div class="card" style="max-width:660px;">' +
      '<div class="alert alert-info">' + ic("lock") + '<div>Theo quy định phân quyền của SkillUp Academy, bộ phận <b>Giáo vụ</b> không tham gia quy trình điểm danh. Hoạt động điểm danh, xuất phiếu mã và điều chỉnh kết quả do <b>Giảng viên</b> và <b>Trợ giảng</b> phụ trách lớp thực hiện.</div></div>' +
    '</div>'
  );
}

/* ==================== Complaint Workflow (Giai đoạn 1, 2, 3) ==================== */
var KN_TYPE_LABEL = {
  attendance: "Điểm danh",
  exam: "Điểm thi",
  other: "Khác"
};

function knIsWithin7Days(ts) {
  return !!ts && (Date.now() - ts) <= 7 * DAY_MS;
}

function knDaysLeft7(ts) {
  if (!ts) return 0;
  return Math.max(1, Math.ceil((7 * DAY_MS - (Date.now() - ts)) / DAY_MS));
}

function knIsOverdue(c) {
  return !!(c && c.status === "Chờ xử lý" && c.dueAt && Date.now() > c.dueAt);
}

function knIsCompletedLate(c) {
  return !!(c && c.status === "Đã xử lý" && c.dueAt && c.handledAt && c.handledAt > c.dueAt);
}

function knFormatOverdueDuration(dueAt, refTs) {
  if (!dueAt) return "Quá hạn xử lý";
  var diff = (refTs || Date.now()) - dueAt;
  if (diff <= 0) return "Đã đến hạn";
  var hrs = Math.max(1, Math.ceil(diff / HOUR_MS));
  if (hrs >= 24) {
    var d = Math.floor(hrs / 24);
    var remH = hrs % 24;
    return "Quá hạn " + d + " ngày" + (remH ? " " + remH + " giờ" : "");
  }
  return "Quá hạn " + hrs + " giờ";
}

function knFormatSLA(dueAt) {
  if (!dueAt) return "Trong vòng 2 ngày";
  var diff = dueAt - Date.now();
  if (diff <= 0) return knFormatOverdueDuration(dueAt);
  var hrs = Math.ceil(diff / HOUR_MS);
  if (hrs >= 24) {
    var d = Math.floor(hrs / 24);
    var remH = hrs % 24;
    return "Còn " + d + " ngày" + (remH ? " " + remH + " giờ" : "");
  }
  return "Còn " + hrs + " giờ";
}

function knSyncOverdueAlerts() {
  if (!DB || !DB.complaints) return;
  var changed = false;
  var nowTs = Date.now();
  DB.complaints.forEach(function (c) {
    if (c.status === "Chờ xử lý" && c.dueAt && nowTs > c.dueAt && !c.overdueNotified) {
      c.overdueNotified = true;
      c.escalatedTo = "GVT001";
      c.escalatedAt = nowTs;
      changed = true;

      if (c.assigneeRole === "staff") {
        var cls = getClass(c.classId);
        (cls ? cls.staff : []).forEach(function (stId) {
          pushNotification(
            stId,
            "Nhắc khẩn cấp: Khiếu nại " + c.code + " đã quá hạn 2 ngày",
            "Khiếu nại Điểm thi " + c.code + " (" + c.className + ") đã quá thời hạn xử lý quy định và được báo vượt cấp lên Giáo vụ trưởng.",
            "warn"
          );
        });
      } else if (c.assigneeRole === "gvu") {
        DB.users.filter(function (x) { return x.role === "gvu" && x.status !== "deleted" && x.status !== "inactive"; }).forEach(function (gu) {
          pushNotification(
            gu.id,
            "Nhắc khẩn cấp: Khiếu nại " + c.code + " đã quá hạn 2 ngày",
            "Khiếu nại " + c.code + " (" + c.className + ") đã quá thời hạn xử lý quy định và được báo vượt cấp lên Giáo vụ trưởng.",
            "warn"
          );
        });
      }
      pushNotification(
        "GVT001",
        "Cảnh báo vượt cấp: Khiếu nại " + c.code + " quá hạn 2 ngày",
        "Hồ sơ khiếu nại " + c.code + " (" + KN_TYPE_LABEL[c.type] + " · " + c.className + ") đã vượt hạn xử lý 2 ngày. Vui lòng đôn đốc bộ phận phụ trách giải quyết ngay.",
        "warn"
      );
    }
  });
  if (changed) saveDB(DB);
}

function knStatusChip(status, c) {
  if (status === "Đã xử lý") return '<span class="chip chip-dot chip-ok">Đã xử lý</span>';
  if (status === "Xử lý không thành công") return '<span class="chip chip-dot chip-er">Xử lý không thành công</span>';
  if (c && knIsOverdue(c)) return '<span class="chip chip-dot chip-er">Quá hạn xử lý</span>';
  return '<span class="chip chip-dot chip-warn">Chờ xử lý</span>';
}

function knTypeChip(type) {
  if (type === "attendance") return '<span class="chip chip-pr">Điểm danh</span>';
  if (type === "exam") return '<span class="chip chip-ok">Điểm thi</span>';
  return '<span class="chip chip-muted">Khác</span>';
}

function knIsAttSessionLocked(studentId, sessionId) {
  if (!studentId || !sessionId) return false;
  if (DB.attVerifyLocked && DB.attVerifyLocked[studentId + "_" + sessionId]) return true;
  if ((DB.complaints || []).some(function (c) {
    return c.studentId === studentId &&
      c.type === "attendance" &&
      c.sessionId === sessionId &&
      c.status === "Xử lý không thành công";
  })) return true;
  return (UI.complaint && UI.complaint.attemptMap && UI.complaint.attemptMap[sessionId] >= 3);
}

function knGetEligibleSessions(studentId, classId) {
  return DB.sessions.filter(function (s) {
    return s.classId === classId &&
      s.status === "saved" &&
      s.results[studentId] === "A" &&
      knIsWithin7Days(s.savedAt) &&
      !knIsAttSessionLocked(studentId, s.id);
  }).sort(function (a, b) { return b.startTime - a.startTime; });
}

function knGetEligibleExams(studentId, classId) {
  return (DB.exams || []).filter(function (ex) {
    return ex.classId === classId &&
      ex.scores && ex.scores[studentId] != null &&
      knIsWithin7Days(ex.publishedAt);
  }).sort(function (a, b) { return b.publishedAt - a.publishedAt; });
}

function knGetVisibleComplaints(u) {
  if (!u) return [];
  if (u.role === "hv") {
    return (DB.complaints || []).filter(function (c) { return c.studentId === u.id; });
  }
  if (isStaffRole(u.role)) {
    var assignedIds = DB.classes.filter(function (cl) { return cl.status !== "draft" && cl.staff.indexOf(u.id) !== -1; }).map(function (cl) { return cl.id; });
    return (DB.complaints || []).filter(function (c) {
      return c.type === "exam" && assignedIds.indexOf(c.classId) !== -1;
    });
  }
  if (u.role === "gvu") {
    return (DB.complaints || []).filter(function (c) { return c.type === "other"; });
  }
  if (u.role === "gvt") {
    return (DB.complaints || []).filter(function (c) {
      return c.type === "other" || knIsOverdue(c) || c.escalatedTo === "GVT001";
    });
  }
  return [];
}

function knFindByCode(code) {
  return (DB.complaints || []).find(function (c) { return c.code === code; });
}

function knOpenCreateForm(presetType) {
  var u = currentUser();
  var myClasses = DB.classes.filter(function (c) {
    return c.status !== "draft" && c.students.some(function (st) { return st.id === u.id; });
  });
  var defaultClsId = myClasses.length ? myClasses[0].id : "";
  var elSess = defaultClsId ? knGetEligibleSessions(u.id, defaultClsId) : [];
  var elEx = defaultClsId ? knGetEligibleExams(u.id, defaultClsId) : [];

  UI.nav = "complaints";
  UI.complaint.mode = "create";
  UI.complaint.selectedCode = null;
  UI.complaint.draft = {
    classId: defaultClsId,
    type: presetType || "attendance",
    sessionId: elSess.length ? elSess[0].id : "",
    attendanceCode: "",
    examId: elEx.length ? elEx[0].id : "",
    title: "",
    detail: "",
    attachments: []
  };
  render();
}

function knBackToList() {
  UI.complaint.mode = "list";
  UI.complaint.selectedCode = null;
  render();
}

function knOpenDetail(code) {
  UI.nav = "complaints";
  UI.complaint.mode = "detail";
  UI.complaint.selectedCode = code;
  render();
}

function knSyncDraftFromDom() {
  var d = UI.complaint.draft;
  if ($("kn-class")) d.classId = $("kn-class").value;
  if ($("kn-session")) d.sessionId = $("kn-session").value;
  if ($("kn-att-code")) d.attendanceCode = ($("kn-att-code").value || "").toUpperCase();
  if ($("kn-exam")) d.examId = $("kn-exam").value;
  if ($("kn-title")) d.title = $("kn-title").value;
  if ($("kn-detail")) d.detail = $("kn-detail").value;
}

function knSelectClass(classId) {
  knSyncDraftFromDom();
  var u = currentUser();
  UI.complaint.draft.classId = classId;
  var elSess = knGetEligibleSessions(u.id, classId);
  var elEx = knGetEligibleExams(u.id, classId);
  UI.complaint.draft.sessionId = elSess.length ? elSess[0].id : "";
  UI.complaint.draft.examId = elEx.length ? elEx[0].id : "";
  UI.complaint.draft.attendanceCode = "";
  render();
}

function knSelectType(type) {
  knSyncDraftFromDom();
  UI.complaint.draft.type = type;
  render();
}

function knHandleFiles(input) {
  knSyncDraftFromDom();
  if (!input || !input.files || !input.files.length) return;
  for (var i = 0; i < input.files.length; i++) {
    var f = input.files[i];
    var sizeStr = f.size >= 1048576
      ? (f.size / 1048576).toFixed(1) + " MB"
      : Math.max(1, Math.round(f.size / 1024)) + " KB";
    UI.complaint.draft.attachments.push({ name: f.name, size: sizeStr });
  }
  render();
}

function knRemoveAttachment(idx) {
  knSyncDraftFromDom();
  UI.complaint.draft.attachments.splice(idx, 1);
  render();
}

function knOpenResultPopup(kind, title, message, openCode) {
  var iconName = kind === "ok" ? "check" : kind === "warn" ? "alert" : "x";
  var circleCls = kind === "ok" ? "ok" : kind === "warn" ? "warn" : "";
  var closeAction = openCode
    ? "UI.modal=null;knOpenDetail(\'" + esc(openCode) + "\')"
    : "closeModal()";

  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this){' + closeAction + '}">' +
      '<div class="popup-alert-box">' +
        '<button type="button" class="popup-close-x" onclick="' + closeAction + '" aria-label="Đóng">' + ic("x") + '</button>' +
        '<div class="popup-icon-circle ' + circleCls + '">' + ic(iconName, "ic-lg") + '</div>' +
        '<h3>' + esc(title) + '</h3>' +
        '<p>' + esc(message) + '</p>' +
        '<div class="popup-alert-actions">' +
          '<button type="button" class="btn btn-primary" style="min-width:150px;" onclick="' + closeAction + '">' + (openCode ? "Xem chi tiết khiếu nại" : "Nhập lại mã") + '</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  render();
}

function knOpenAttVerifyModal(classId, sessionId, opts) {
  opts = opts || {};
  var u = currentUser();
  var cls = getClass(classId);
  var sess = getSession(sessionId);
  if (!u || !cls || !sess) return;
  if (knIsAttSessionLocked(u.id, sessionId)) {
    toast("Buổi học này đã hết 3/3 lượt đối chiếu mã định danh và không thể khiếu nại lại.", "error");
    return;
  }

  var failedCount = UI.complaint.attemptMap[sessionId] || 0;
  var remTries = Math.max(0, 3 - failedCount);
  var isAbs = sess.results && sess.results[u.id] === "A";

  UI.complaint.verifyCtx = {
    classId: cls.id,
    sessionId: sess.id,
    detail: opts.detail || ("Yêu cầu đối chiếu điểm danh Buổi " + String(sess.no).padStart(2, "0") + " (" + sess.topic + ")."),
    attachments: opts.attachments ? opts.attachments.slice() : []
  };
  var preCode = (opts.code || "").toUpperCase();
  var warnMsg = opts.warnMsg || "";

  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="modal-box" style="max-width:520px;">' +
        '<div class="modal-head">' +
          '<h3>Đối chiếu mã định danh điểm danh</h3>' +
          '<button type="button" class="popup-close-x" style="position:static;" onclick="closeModal()">' + ic("x") + '</button>' +
        '</div>' +
        '<div class="kn-summary-box mt-12">' +
          '<div class="kn-summary-row"><span>Lớp học</span><b>' + esc(cls.name) + '</b></div>' +
          '<div class="kn-summary-row"><span>Buổi học</span><b>Buổi ' + String(sess.no).padStart(2, "0") + ' · ' + esc(sess.topic) + '</b></div>' +
          '<div class="kn-summary-row"><span>Ngày học</span><b>' + esc(formatDateShort(sess.startTime)) + '</b></div>' +
          '<div class="kn-summary-row"><span>Kết quả hiện tại</span><span class="status-pill ' + (isAbs ? "er" : "ok") + '">' + (isAbs ? "Vắng" : "Có mặt") + '</span></div>' +
        '</div>' +
        (warnMsg
          ? '<div class="alert alert-warn mt-12" style="padding:10px 12px;font-size:12.5px;">' + ic("alert", "ic-sm") + '<div>' + esc(warnMsg) + '</div></div>'
          : '') +
        '<form class="mt-12" onsubmit="knSubmitAttVerifyModal(event)" novalidate>' +
          '<label class="field-label" for="kn-verify-code" style="margin-top:0;">Mã định danh điểm danh (6 ký tự) <span style="color:var(--danger)">*</span></label>' +
          '<div class="code-input-bar">' +
            '<div class="code-input-box">' +
              '<input id="kn-verify-code" class="input" maxlength="6" autocomplete="off" placeholder="Nhập mã 6 ký tự..." value="' + esc(preCode) + '" oninput="knUpdateVerifyCodeCounter(this)">' +
              '<span id="kn-verify-cnt" class="code-char-count">' + preCode.length + '/6</span>' +
            '</div>' +
            '<div class="tries-indicator">' +
              '<span>Lượt đối chiếu còn lại:</span>' +
              [0, 1, 2].map(function (i) { return '<span class="try-dot ' + (i < failedCount ? "used" : "") + '"></span>'; }).join("") +
              '<b>' + remTries + '/3</b>' +
            '</div>' +
          '</div>' +
          '<div id="kn-verify-code-err" class="field-error"></div>' +
          '<div class="flex justify-end gap-8 mt-16">' +
            '<button type="button" class="btn btn-ghost" onclick="closeModal()">Hủy</button>' +
            '<button type="submit" class="btn btn-primary">' + ic("check", "ic-sm") + ' Xác nhận đối chiếu</button>' +
          '</div>' +
        '</form>' +
      '</div>' +
    '</div>';
  render();
}

function knUpdateVerifyCodeCounter(el) {
  var val = String(el.value || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
  el.value = val;
  var cnt = $("kn-verify-cnt");
  if (cnt) cnt.textContent = val.length + "/6";
  clearFieldError("kn-verify-code");
}

function knSubmitAttVerifyModal(e) {
  if (e) e.preventDefault();
  var u = currentUser();
  var ctx = UI.complaint.verifyCtx;
  if (!u || !ctx) return;

  var codeEl = $("kn-verify-code");
  var trimmedCode = (codeEl ? codeEl.value : "").trim().toUpperCase();
  if (!trimmedCode) {
    setFieldError("kn-verify-code", "Vui lòng nhập mã định danh điểm danh");
    return;
  }
  if (!/^[A-Z0-9]{6}$/.test(trimmedCode)) {
    setFieldError("kn-verify-code", "Mã định danh phải gồm đúng 6 ký tự chữ và số");
    return;
  }
  clearFieldError("kn-verify-code");

  var cls = getClass(ctx.classId);
  var sess = getSession(ctx.sessionId);
  var nowTs = Date.now();
  var expectedCode = sess && sess.codes ? sess.codes[u.id] : "";
  var maxAttempts = 3;

  if (!sess || trimmedCode !== expectedCode) {
    var usedFails = (UI.complaint.attemptMap[ctx.sessionId] || 0) + 1;
    UI.complaint.attemptMap[ctx.sessionId] = usedFails;
    var remAttempts = maxAttempts - usedFails;

    if (remAttempts > 0) {
      return knOpenAttVerifyModal(ctx.classId, ctx.sessionId, {
        detail: ctx.detail,
        attachments: ctx.attachments,
        code: "",
        warnMsg: "Mã định danh không chính xác. Vui lòng kiểm tra lại phiếu mã định danh và nhập lại (còn " + remAttempts + "/3 lượt)."
      });
    }

    UI.complaint.attemptMap[ctx.sessionId] = maxAttempts;
    if (!DB.attVerifyLocked) DB.attVerifyLocked = {};
    DB.attVerifyLocked[u.id + "_" + ctx.sessionId] = true;
    var failCode = "KN-2026-" + String(DB.nextComplaintSeq++).padStart(3, "0");
    var failTicket = {
      code: failCode,
      studentId: u.id,
      classId: cls.id,
      className: cls.name,
      type: "attendance",
      sessionId: sess.id,
      sessionNo: sess.no,
      sessionTopic: sess.topic,
      sessionDate: sess.startTime,
      attendanceCode: trimmedCode,
      detail: ctx.detail,
      attachments: ctx.attachments.slice(),
      status: "Xử lý không thành công",
      assigneeRole: "system",
      createdAt: nowTs,
      dueAt: nowTs,
      handledBy: "SYSTEM",
      handledAt: nowTs,
      resultOutcome: "Đối chiếu mã định danh không hợp lệ",
      responseText: "Mã định danh điểm danh không chính xác và đã hết số lượt nhập cho phép (3/3). Hệ thống kết thúc đối chiếu và ghi nhận kết quả xử lý không thành công."
    };
    DB.complaints.unshift(failTicket);
    pushNotification(
      u.id,
      "Kết quả khiếu nại " + failCode,
      "Khiếu nại điểm danh Buổi " + sess.no + " (" + cls.name + ") xử lý không thành công do mã định danh không hợp lệ và đã hết lượt nhập.",
      "warn"
    );
    saveDB(DB);
    return knOpenResultPopup(
      "er",
      "Xử lý không thành công",
      "Mã định danh không chính xác và bạn đã hết 3/3 lượt nhập cho buổi học này. Hệ thống đã ghi nhận khiếu nại " + failCode + " với trạng thái Xử lý không thành công.",
      failCode
    );
  }

  UI.complaint.attemptMap[ctx.sessionId] = 0;
  var okCode = "KN-2026-" + String(DB.nextComplaintSeq++).padStart(3, "0");
  var curRes = sess.results[u.id];
  var needAdjust = curRes === "A";

  if (needAdjust) {
    var prevAbs = countStudentClassStats(u.id, cls.id).absent;
    sess.results[u.id] = "P";
    sess.version = (sess.version || 1) + 1;
    sess.auditLogs = sess.auditLogs || [];
    sess.auditLogs.push({
      id: "LOG-SYS-" + nowTs,
      studentId: u.id,
      from: "A",
      to: "P",
      reason: "Hệ thống tự động điều chỉnh từ khiếu nại điểm danh " + okCode + " (đối chiếu mã định danh hợp lệ).",
      by: "SYSTEM",
      at: nowTs
    });
    checkAbsenceWarningBR15(u.id, cls.id, prevAbs);

    var adjTicket = {
      code: okCode,
      studentId: u.id,
      classId: cls.id,
      className: cls.name,
      type: "attendance",
      sessionId: sess.id,
      sessionNo: sess.no,
      sessionTopic: sess.topic,
      sessionDate: sess.startTime,
      attendanceCode: trimmedCode,
      detail: ctx.detail,
      attachments: ctx.attachments.slice(),
      status: "Đã xử lý",
      assigneeRole: "system",
      createdAt: nowTs,
      dueAt: nowTs,
      handledBy: "SYSTEM",
      handledAt: nowTs,
      resultOutcome: "Tự động cập nhật điểm danh từ Vắng sang Có mặt",
      responseText: "Hệ thống đã đối chiếu mã định danh hợp lệ. Kết quả điểm danh Buổi " + sess.no + " đã được tự động điều chỉnh từ Vắng sang Có mặt, lưu lịch sử điều chỉnh và thông báo tới Nhân sự lớp."
    };
    DB.complaints.unshift(adjTicket);

    pushNotification(
      u.id,
      "Đã xử lý khiếu nại " + okCode,
      "Mã định danh hợp lệ. Kết quả điểm danh Buổi " + sess.no + " (" + cls.name + ") đã được tự động cập nhật từ Vắng sang Có mặt.",
      "info"
    );
    cls.staff.forEach(function (stId) {
      pushNotification(
        stId,
        "Cập nhật điểm danh tự động – " + cls.name + " (Buổi " + sess.no + ")",
        "Hệ thống đã xử lý khiếu nại " + okCode + " của học viên " + u.name + " (" + u.id + ") và cập nhật trạng thái Buổi " + sess.no + " từ Vắng sang Có mặt.",
        "info"
      );
    });
    saveDB(DB);
    return knOpenResultPopup(
      "ok",
      "Đã xử lý khiếu nại thành công",
      "Mã định danh hợp lệ. Hệ thống đã tự động cập nhật kết quả điểm danh Buổi " + sess.no + " từ Vắng sang Có mặt, lưu lịch sử điều chỉnh và gửi thông báo cho bạn cùng Nhân sự lớp (Mã: " + okCode + ").",
      okCode
    );
  }

  var keepTicket = {
    code: okCode,
    studentId: u.id,
    classId: cls.id,
    className: cls.name,
    type: "attendance",
    sessionId: sess.id,
    sessionNo: sess.no,
    sessionTopic: sess.topic,
    sessionDate: sess.startTime,
    attendanceCode: trimmedCode,
    detail: ctx.detail,
    attachments: ctx.attachments.slice(),
    status: "Đã xử lý",
    assigneeRole: "system",
    createdAt: nowTs,
    dueAt: nowTs,
    handledBy: "SYSTEM",
    handledAt: nowTs,
    resultOutcome: "Kết quả điểm danh đã chính xác (Có mặt)",
    responseText: "Hệ thống đã đối chiếu mã định danh hợp lệ. Trạng thái điểm danh của học viên tại Buổi " + sess.no + " hiện đã được ghi nhận chính xác là Có mặt và được giữ nguyên."
  };
  DB.complaints.unshift(keepTicket);
  pushNotification(
    u.id,
    "Đã xử lý khiếu nại " + okCode,
    "Mã định danh hợp lệ. Kết quả điểm danh Buổi " + sess.no + " (" + cls.name + ") hiện đã chính xác (Có mặt) và được giữ nguyên.",
    "info"
  );
  saveDB(DB);
  return knOpenResultPopup(
    "ok",
    "Đối chiếu hoàn tất",
    "Mã định danh hợp lệ. Kết quả điểm danh Buổi " + sess.no + " của bạn hiện đã chính xác (Có mặt) nên hệ thống giữ nguyên kết quả và ghi nhận khiếu nại " + okCode + " đã được xử lý.",
    okCode
  );
}

function knSubmitComplaint(e) {
  if (e) e.preventDefault();
  knSyncDraftFromDom();
  clearFormMsg();

  var u = currentUser();
  var d = UI.complaint.draft;
  var hasErr = false;

  if (!d.classId) {
    setFieldError("kn-class", "Vui lòng chọn lớp học");
    hasErr = true;
  } else {
    clearFieldError("kn-class");
  }

  if (d.type === "attendance") {
    if (!d.sessionId) {
      setFieldError("kn-session", "Vui lòng chọn buổi học trong thời hạn 7 ngày");
      hasErr = true;
    } else {
      clearFieldError("kn-session");
    }
  } else if (d.type === "exam") {
    if (!d.examId) {
      setFieldError("kn-exam", "Vui lòng chọn bài thi / kỳ thi trong thời hạn 7 ngày");
      hasErr = true;
    } else {
      clearFieldError("kn-exam");
    }
  } else if (d.type === "other") {
    if (!(d.title || "").trim()) {
      setFieldError("kn-title", "Trường này là bắt buộc");
      hasErr = true;
    } else {
      clearFieldError("kn-title");
    }
  }

  if (!(d.detail || "").trim()) {
    setFieldError("kn-detail", "Trường này là bắt buộc");
    hasErr = true;
  } else {
    clearFieldError("kn-detail");
  }

  if (hasErr) {
    setFormMsg("Thông tin khiếu nại chưa đầy đủ hoặc chưa hợp lệ. Vui lòng kiểm tra và bổ sung các trường bắt buộc.", "er");
    return;
  }

  var cls = getClass(d.classId);
  var nowTs = Date.now();

  if (d.type === "attendance") {
    return knOpenAttVerifyModal(cls.id, d.sessionId, {
      detail: d.detail.trim(),
      attachments: d.attachments.slice()
    });
  }

  // Điểm thi -> Nhân sự lớp | Khác -> Giáo vụ
  var newCode = "KN-2026-" + String(DB.nextComplaintSeq++).padStart(3, "0");
  var ticket = {
    code: newCode,
    studentId: u.id,
    classId: cls.id,
    className: cls.name,
    type: d.type,
    detail: d.detail.trim(),
    attachments: d.attachments.slice(),
    status: "Chờ xử lý",
    assigneeRole: d.type === "exam" ? "staff" : "gvu",
    createdAt: nowTs,
    dueAt: nowTs + 2 * DAY_MS,
    handledBy: null,
    handledAt: null,
    resultOutcome: "",
    responseText: ""
  };

  if (d.type === "exam") {
    var ex = (DB.exams || []).find(function (x) { return x.id === d.examId; });
    ticket.examId = ex.id;
    ticket.examName = ex.name;
    ticket.examScore = ex.scores[u.id];
    ticket.examPublishedAt = ex.publishedAt;
    cls.staff.forEach(function (stId) {
      pushNotification(
        stId,
        "Khiếu nại điểm thi mới – " + newCode,
        "Học viên " + u.name + " (" + u.id + ") gửi khiếu nại điểm bài thi " + ex.name + " tại lớp " + cls.name + ". Vui lòng xử lý trong vòng 2 ngày.",
        "info"
      );
    });
  } else {
    ticket.title = d.title.trim();
    DB.users.filter(function (x) { return x.role === "gvu" && x.status !== "deleted" && x.status !== "inactive"; }).forEach(function (gvUser) {
      pushNotification(
        gvUser.id,
        "Khiếu nại mới – " + newCode,
        "Học viên " + u.name + " (" + u.id + ") gửi phản ánh \"" + ticket.title + "\" thuộc lớp " + cls.name + ". Vui lòng xử lý trong vòng 2 ngày.",
        "info"
      );
    });
  }

  DB.complaints.unshift(ticket);
  pushNotification(
    u.id,
    "Tiếp nhận khiếu nại " + newCode,
    "Khiếu nại loại " + KN_TYPE_LABEL[d.type] + " của bạn đã được ghi nhận và chuyển đến " + (d.type === "exam" ? "Nhân sự lớp" : "Bộ phận Giáo vụ") + " xử lý trong vòng 2 ngày.",
    "info"
  );
  saveDB(DB);

  knOpenResultPopup(
    "ok",
    "Gửi khiếu nại thành công",
    "Hệ thống đã ghi nhận khiếu nại với mã " + newCode + " và tự động chuyển đến " + (d.type === "exam" ? "Nhân sự lớp phụ trách" : "Bộ phận Giáo vụ") + ". Thời hạn xử lý tối đa là 2 ngày.",
    newCode
  );
}

function knSubmitResolution(code) {
  var c = knFindByCode(code);
  var u = currentUser();
  if (!c || c.status !== "Chờ xử lý") return;

  var outcome = ($("kn-res-outcome") && $("kn-res-outcome").value) || "";
  var newScore = ($("kn-res-score") && $("kn-res-score").value || "").trim();
  var resp = ($("kn-res-text") && $("kn-res-text").value || "").trim();

  var hasErr = false;
  if (!outcome) {
    setFieldError("kn-res-outcome", "Vui lòng chọn kết quả xử lý");
    hasErr = true;
  } else {
    clearFieldError("kn-res-outcome");
  }
  if (c.type === "exam" && outcome === "Chấp nhận khiếu nại – Điều chỉnh điểm thi" && !newScore) {
    setFieldError("kn-res-score", "Vui lòng nhập điểm mới sau khi phúc khảo");
    hasErr = true;
  } else if ($("kn-res-score")) {
    clearFieldError("kn-res-score");
  }
  if (!resp) {
    setFieldError("kn-res-text", "Vui lòng nhập nội dung phản hồi cho học viên");
    hasErr = true;
  } else {
    clearFieldError("kn-res-text");
  }
  if (hasErr) return;

  if (c.type === "exam" && outcome === "Chấp nhận khiếu nại – Điều chỉnh điểm thi" && newScore) {
    var ex = (DB.exams || []).find(function (x) { return x.id === c.examId; });
    if (ex && ex.scores) ex.scores[c.studentId] = newScore;
    c.adjustedScore = newScore;
    outcome = outcome + " (" + c.examScore + " → " + newScore + ")";
  }

  var nowDone = Date.now();
  c.status = "Đã xử lý";
  c.resultOutcome = outcome;
  c.responseText = resp;
  c.handledBy = u.id;
  c.handledAt = nowDone;
  if (c.dueAt && nowDone > c.dueAt) {
    c.handledOverdue = true;
    c.overdueDurationText = knFormatOverdueDuration(c.dueAt, nowDone);
  }

  pushNotification(
    c.studentId,
    "Kết quả xử lý khiếu nại " + c.code,
    "Khiếu nại loại " + KN_TYPE_LABEL[c.type] + " (" + c.className + ") của bạn đã được " + ROLE_SHORT[u.role] + " " + u.name + " xử lý. Kết quả: " + c.resultOutcome + ".",
    "info"
  );
  saveDB(DB);
  toast(c.handledOverdue ? ("Đã hoàn tất xử lý hồ sơ quá hạn " + c.code + " và gửi phản hồi tới học viên.") : ("Đã lưu kết quả xử lý khiếu nại " + c.code + " và gửi thông báo tới học viên."));
  render();
}

function renderComplaintsHub() {
  knSyncOverdueAlerts();
  var u = currentUser();
  if (u.role === "hv") {
    if (UI.complaint.mode === "create") return renderStudentComplaintForm(u);
    if (UI.complaint.mode === "detail" && UI.complaint.selectedCode) {
      var hc = knFindByCode(UI.complaint.selectedCode);
      if (hc && hc.studentId === u.id) return renderComplaintDetailView(hc, u);
    }
    return renderStudentComplaintList(u);
  }

  // Nhân sự lớp hoặc Giáo vụ
  if (UI.complaint.mode === "detail" && UI.complaint.selectedCode) {
    var visible = knGetVisibleComplaints(u);
    var found = visible.find(function (x) { return x.code === UI.complaint.selectedCode; });
    if (found) return renderComplaintDetailView(found, u);
  }
  return renderHandlerComplaintList(u);
}

function knPickSession(sessionId) {
  knSyncDraftFromDom();
  UI.complaint.draft.sessionId = sessionId;
  render();
}

function knPickExam(examId) {
  knSyncDraftFromDom();
  UI.complaint.draft.examId = examId;
  render();
}

function knUseQuickReason(text) {
  knSyncDraftFromDom();
  UI.complaint.draft.detail = text;
  if ($("kn-detail")) {
    $("kn-detail").value = text;
    clearFieldError("kn-detail");
    $("kn-detail").focus();
  }
}

function knUseQuickReply(text) {
  if ($("kn-res-text")) {
    $("kn-res-text").value = text;
    clearFieldError("kn-res-text");
    $("kn-res-text").focus();
  }
}

function knUpdateCodeCounter(el) {
  if (!el) return;
  el.value = el.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
  UI.complaint.draft.attendanceCode = el.value;
  clearFieldError("kn-att-code");
  var cnt = $("kn-code-cnt");
  if (cnt) cnt.textContent = el.value.length + "/6";
}

function knHandleDrop(ev) {
  ev.preventDefault();
  var z = $("kn-drop-zone");
  if (z) z.classList.remove("is-drag");
  if (ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files.length) {
    knHandleFiles({ files: ev.dataTransfer.files });
  }
}

function knSlaProgress(createdAt, dueAt) {
  if (!createdAt || !dueAt || dueAt <= createdAt) return 100;
  var total = dueAt - createdAt;
  var elapsed = Math.max(0, Date.now() - createdAt);
  return Math.min(100, Math.max(6, Math.round((elapsed / total) * 100)));
}

function renderStudentComplaintList(u) {
  var all = knGetVisibleComplaints(u).slice().sort(function (a, b) { return b.createdAt - a.createdAt; });
  var fType = UI.complaint.filterType || "all";
  var fClass = UI.complaint.filterClass || "all";
  var fStatus = UI.complaint.filterStatus || "all";
  var q = (UI.complaint.search || "").trim().toLowerCase();

  var clsOpts = [];
  var seenCls = {};
  all.forEach(function (c) {
    if (c.classId && !seenCls[c.classId]) {
      seenCls[c.classId] = true;
      clsOpts.push({ id: c.classId, name: c.className || c.classId });
    }
  });
  getStudentClasses(u.id).forEach(function (cl) {
    if (!seenCls[cl.id]) {
      seenCls[cl.id] = true;
      clsOpts.push({ id: cl.id, name: cl.name });
    }
  });
  if (fClass !== "all" && !clsOpts.some(function (x) { return x.id === fClass; })) {
    fClass = "all";
    UI.complaint.filterClass = "all";
  }

  var filtered = all.filter(function (c) {
    if (fType !== "all" && c.type !== fType) return false;
    if (fClass !== "all" && c.classId !== fClass) return false;
    if (fStatus !== "all" && c.status !== fStatus) return false;
    if (q) {
      var hay = (c.code + " " + c.className + " " + (c.examName || "") + " " + (c.title || "") + " " + (c.sessionTopic || "")).toLowerCase();
      if (hay.indexOf(q) === -1) return false;
    }
    return true;
  });

  var pendingN = all.filter(function (c) { return c.status === "Chờ xử lý"; }).length;
  var doneN = all.filter(function (c) { return c.status === "Đã xử lý"; }).length;

  var statusTabs = [
    { key: "all", label: "Tất cả" },
    { key: "Chờ xử lý", label: "Chờ xử lý" },
    { key: "Đã xử lý", label: "Đã xử lý" },
    { key: "Xử lý không thành công", label: "Không thành công" }
  ];

  return (
    '<div class="kicker">KHÓA HỌC CỦA TÔI / KHIẾU NẠI</div>' +
    '<div class="page-header">' +
      '<div><h1>Khiếu nại của tôi</h1><p>Gửi yêu cầu đối chiếu điểm danh, phúc khảo điểm thi hoặc phản ánh dịch vụ và theo dõi tiến độ xử lý.</p></div>' +
      '<button class="btn btn-primary btn-lg" onclick="knOpenCreateForm()">' + ic("plus", "ic-sm") + ' Gửi khiếu nại</button>' +
    '</div>' +
    '<div class="stat-grid">' +
      '<div class="stat-card"><div class="stat-top"><div class="stat-val">' + String(all.length).padStart(2, "0") + '</div><div class="stat-icon">' + ic("msg") + '</div></div><div class="stat-label">Tổng khiếu nại đã gửi</div><div class="stat-sub">Hồ sơ cá nhân của bạn</div></div>' +
      '<div class="stat-card warn"><div class="stat-top"><div class="stat-val">' + String(pendingN).padStart(2, "0") + '</div><div class="stat-icon">' + ic("clock") + '</div></div><div class="stat-label">Đang chờ xử lý</div><div class="stat-sub">Phản hồi trong vòng 2 ngày</div></div>' +
      '<div class="stat-card ok"><div class="stat-top"><div class="stat-val">' + String(doneN).padStart(2, "0") + '</div><div class="stat-icon">' + ic("checkBox") + '</div></div><div class="stat-label">Đã xử lý</div><div class="stat-sub">Đã cập nhật kết quả phản hồi</div></div>' +
    '</div>' +
    '<div class="card-table-shell">' +
      '<div class="card-table-head">' +
        '<div class="kn-pill-tabs">' +
          statusTabs.map(function (t) {
            return '<button type="button" class="kn-pill-tab ' + (fStatus === t.key ? "active" : "") + '" onclick="UI.complaint.filterStatus=\'' + t.key + '\';render()">' + esc(t.label) + '</button>';
          }).join("") +
        '</div>' +
        '<div class="flex items-center gap-8 wrap">' +
          '<div class="search-box" style="width:220px;"><span class="search-ic">' + ic("search", "ic-sm") + '</span><input id="kn-search" class="input" placeholder="Tìm mã hồ sơ, lớp..." value="' + esc(UI.complaint.search) + '" oninput="UI.complaint.search=this.value;render()"></div>' +
          '<select class="filter-pill" onchange="UI.complaint.filterClass=this.value;render()">' +
            '<option value="all"' + (fClass === "all" ? " selected" : "") + '>Tất cả lớp</option>' +
            clsOpts.map(function (cl) {
              return '<option value="' + esc(cl.id) + '"' + (fClass === cl.id ? " selected" : "") + '>' + esc(cl.name) + '</option>';
            }).join("") +
          '</select>' +
          '<select class="filter-pill" onchange="UI.complaint.filterType=this.value;render()">' +
            '<option value="all"' + (fType === "all" ? " selected" : "") + '>Tất cả loại</option>' +
            '<option value="attendance"' + (fType === "attendance" ? " selected" : "") + '>Điểm danh</option>' +
            '<option value="exam"' + (fType === "exam" ? " selected" : "") + '>Điểm thi</option>' +
            '<option value="other"' + (fType === "other" ? " selected" : "") + '>Khác</option>' +
          '</select>' +
        '</div>' +
      '</div>' +
      (filtered.length
        ? '<div class="table-wrap"><table class="data-table"><thead><tr><th style="width:136px;">Mã hồ sơ</th><th style="width:118px;">Loại</th><th>Lớp học &amp; Nội dung</th><th style="width:155px;">Thời gian gửi</th><th style="width:160px;">Trạng thái</th><th style="width:118px;text-align:right;"></th></tr></thead><tbody>' +
            filtered.map(function (c) {
              var summary = c.type === "attendance"
                ? ("Buổi " + String(c.sessionNo).padStart(2, "0") + " · " + c.sessionTopic)
                : c.type === "exam"
                  ? (c.examName + " · Điểm: " + c.examScore)
                  : c.title;
              return (
                '<tr class="' + (knIsOverdue(c) ? "row-overdue" : "") + '" style="cursor:pointer;" onclick="knOpenDetail(\'' + esc(c.code) + '\')">' +
                  '<td><span class="kn-code-id">' + esc(c.code) + '</span></td>' +
                  '<td>' + knTypeChip(c.type) + '</td>' +
                  '<td><div style="font-weight:700;color:var(--text);">' + esc(summary) + '</div><div class="text-muted" style="font-size:12px;margin-top:2px;">' + esc(c.className) + '</div></td>' +
                  '<td class="text-sm"><div>' + esc(formatDateTime(c.createdAt)) + '</div>' + (knIsOverdue(c) ? '<div style="font-size:11.5px;color:var(--danger);font-weight:700;margin-top:2px;">' + esc(knFormatSLA(c.dueAt)) + '</div>' : '') + '</td>' +
                  '<td>' + knStatusChip(c.status, c) + '</td>' +
                  '<td style="text-align:right;"><button type="button" class="btn btn-soft btn-xs" onclick="event.stopPropagation();knOpenDetail(\'' + esc(c.code) + '\')">Chi tiết ' + ic("arrowRight", "ic-sm") + '</button></td>' +
                '</tr>'
              );
            }).join("") +
          '</tbody></table></div>'
        : '<div class="empty-state">Chưa có khiếu nại nào phù hợp bộ lọc.</div>') +
      '<div class="card-table-foot">Hiển thị ' + filtered.length + ' / ' + all.length + ' khiếu nại đã gửi</div>' +
    '</div>'
  );
}

function renderStudentComplaintForm(u) {
  var myClasses = DB.classes.filter(function (c) {
    return c.status !== "draft" && c.students.some(function (st) { return st.id === u.id; });
  });
  var d = UI.complaint.draft;
  if (!d.classId && myClasses.length) d.classId = myClasses[0].id;
  var curCls = d.classId ? getClass(d.classId) : null;

  var eligibleSessions = d.classId ? knGetEligibleSessions(u.id, d.classId) : [];
  var eligibleExams = d.classId ? knGetEligibleExams(u.id, d.classId) : [];
  var selSess = eligibleSessions.find(function (s) { return s.id === d.sessionId; }) || eligibleSessions[0] || null;
  var selExam = eligibleExams.find(function (e) { return e.id === d.examId; }) || eligibleExams[0] || null;
  if (selSess && !d.sessionId) d.sessionId = selSess.id;
  if (selExam && !d.examId) d.examId = selExam.id;

  var dynamicSection = "";
  var quickReasons = [];

  if (d.type === "attendance") {
    var failedCount = d.sessionId ? (UI.complaint.attemptMap[d.sessionId] || 0) : 0;
    var remTries = Math.max(0, 3 - failedCount);
    quickReasons = [
      "Em có mặt đầy đủ tại buổi học và đã nhận phiếu mã định danh trực tiếp nhưng hệ thống đang hiển thị Vắng.",
      "Em vào lớp muộn sau lượt gọi tên đầu giờ và đã nhận phiếu mã bổ sung từ trợ giảng.",
      "Em muốn kiểm tra và đối chiếu lại trạng thái điểm danh của buổi học này."
    ];
    dynamicSection =
      '<label class="field-label" style="margin-top:0;">Chọn buổi học bị vắng cần khiếu nại <span style="color:var(--danger)">*</span> <span class="text-muted" style="font-weight:500;">(' + eligibleSessions.length + ' buổi trong hạn 7 ngày)</span></label>' +
      '<input type="hidden" id="kn-session" value="' + esc(d.sessionId || "") + '">' +
      (eligibleSessions.length
        ? '<div class="pick-list">' +
            eligibleSessions.map(function (s) {
              var isSel = d.sessionId === s.id;
              var isAbs = s.results[u.id] === "A";
              return (
                '<button type="button" class="pick-card ' + (isSel ? "selected" : "") + '" onclick="knPickSession(\'' + s.id + '\')">' +
                  '<div class="flex items-center gap-12">' +
                    '<span class="pick-radio"></span>' +
                    '<div>' +
                      '<div style="font-weight:700;font-size:13.5px;color:var(--text);">Buổi ' + String(s.no).padStart(2, "0") + ' · ' + esc(s.topic) + '</div>' +
                      '<div class="text-muted" style="font-size:12px;margin-top:2px;">Ngày học: ' + esc(formatDateShort(s.startTime)) + ' · Còn hạn khiếu nại ' + knDaysLeft7(s.savedAt) + ' ngày</div>' +
                    '</div>' +
                  '</div>' +
                  '<span class="status-pill ' + (isAbs ? "er" : "ok") + '">' + (isAbs ? "Vắng" : "Có mặt") + '</span>' +
                '</button>'
              );
            }).join("") +
          '</div>'
        : '<div class="alert alert-info">' + ic("info") + '<div>Lớp học này hiện không có buổi học bị vắng nào còn trong thời hạn khiếu nại 7 ngày.</div></div>') +
      '<div id="kn-session-err" class="field-error"></div>';
  } else if (d.type === "exam") {
    quickReasons = [
      "Em nhận thấy điểm tổng hợp hiển thị trên hệ thống chênh lệch so với phiếu chấm tay, nhờ thầy/cô kiểm tra lại giúp em.",
      "Em đề nghị phúc khảo chi tiết bài thi và bổ sung nhận xét chấm điểm.",
      "Điểm thành phần trong bài thi chưa được cộng đủ, nhờ nhân sự lớp đối soát lại."
    ];
    dynamicSection =
      '<label class="field-label" style="margin-top:0;">Chọn bài thi / kỳ thi cần phúc khảo <span style="color:var(--danger)">*</span> <span class="text-muted" style="font-weight:500;">(công bố trong 7 ngày gần nhất)</span></label>' +
      '<input type="hidden" id="kn-exam" value="' + esc(d.examId || "") + '">' +
      (eligibleExams.length
        ? '<div class="pick-list">' +
            eligibleExams.map(function (ex) {
              var isSel = d.examId === ex.id;
              return (
                '<button type="button" class="pick-card ' + (isSel ? "selected" : "") + '" onclick="knPickExam(\'' + ex.id + '\')">' +
                  '<div class="flex items-center gap-12">' +
                    '<span class="pick-radio"></span>' +
                    '<div>' +
                      '<div style="font-weight:700;font-size:13.5px;color:var(--text);">' + esc(ex.name) + '</div>' +
                      '<div class="text-muted" style="font-size:12px;margin-top:2px;">Công bố ngày ' + esc(formatDateShort(ex.publishedAt)) + ' · Còn hạn ' + knDaysLeft7(ex.publishedAt) + ' ngày</div>' +
                    '</div>' +
                  '</div>' +
                  '<div class="pick-score-badge">' + esc(ex.scores[u.id]) + '</div>' +
                '</button>'
              );
            }).join("") +
          '</div>'
        : '<div class="alert alert-info">' + ic("info") + '<div>Lớp học này hiện không có bài thi/kỳ thi nào còn trong thời hạn khiếu nại 7 ngày kể từ ngày công bố điểm.</div></div>') +
      '<div id="kn-exam-err" class="field-error"></div>';
  } else {
    quickReasons = [
      "Trong buổi học gần nhất thiết bị âm thanh/máy chiếu tại phòng học gặp sự cố nhẹ, mong trung tâm kiểm tra trước buổi tới.",
      "Em chưa nhận đủ tài liệu bản in của tuần học này, nhờ bộ phận Giáo vụ chuẩn bị bổ sung giúp em.",
      "Em cần xác nhận lại phòng học và khung giờ của buổi học bù sắp tới."
    ];
    dynamicSection =
      '<label class="field-label" for="kn-title" style="margin-top:0;">Tiêu đề phản ánh <span style="color:var(--danger)">*</span></label>' +
      '<input id="kn-title" class="input" placeholder="VD: Đề nghị kiểm tra thiết bị phòng học, bổ sung tài liệu..." value="' + esc(d.title) + '" oninput="clearFieldError(\'kn-title\')">' +
      '<div id="kn-title-err" class="field-error"></div>';
  }

  var sideHandler = d.type === "attendance"
    ? "Hệ thống tự động đối chiếu"
    : d.type === "exam"
      ? "Nhân sự lớp phụ trách"
      : "Bộ phận Giáo vụ";
  var sideSla = d.type === "attendance"
    ? "Trả kết quả ngay lập tức"
    : "Trong vòng 2 ngày làm việc";
  var sideWindow = d.type === "other"
    ? "Không giới hạn thời hạn"
    : "Trong vòng 7 ngày từ khi thông báo";
  var sideTarget = d.type === "attendance"
    ? (selSess ? ("Buổi " + String(selSess.no).padStart(2, "0") + " (" + (selSess.results[u.id] === "P" ? "Có mặt" : "Vắng") + ")") : "Chưa có buổi hợp lệ")
    : d.type === "exam"
      ? (selExam ? (selExam.name + " · " + selExam.scores[u.id]) : "Chưa có bài thi hợp lệ")
      : "Phản ánh chung";

  return (
    '<div class="mb-12"><button class="btn-link" onclick="knBackToList()">' + ic("arrowLeft", "ic-sm") + ' Quay lại danh sách khiếu nại</button></div>' +
    '<div class="page-header"><div><h1>Gửi khiếu nại mới</h1><p>Chọn nhanh thông tin theo từng bước — hệ thống tự động phân luồng đến đúng bộ phận phụ trách.</p></div></div>' +
    '<div class="kn-workspace-grid">' +
      '<form class="card" style="padding:24px 26px;margin-bottom:0;" onsubmit="knSubmitComplaint(event)" novalidate>' +
        '<div class="kn-section-step">' +
          '<span class="kn-step-num">1</span>' +
          '<span class="kn-step-title">Chọn lớp học &amp; loại khiếu nại</span>' +
        '</div>' +
        '<label class="field-label" for="kn-class" style="margin-top:0;">Lớp học <span style="color:var(--danger)">*</span></label>' +
        '<select id="kn-class" class="input" onchange="knSelectClass(this.value)">' +
          myClasses.map(function (c) {
            var st = getStudentEntry(c, u.id);
            var suffix = st.droppedAt ? " (Đã ngừng học)" : c.ended ? " (Đã kết thúc)" : "";
            return '<option value="' + c.id + '"' + (d.classId === c.id ? " selected" : "") + '>' + esc(c.name + suffix) + '</option>';
          }).join("") +
        '</select>' +
        '<div id="kn-class-err" class="field-error"></div>' +

        '<label class="field-label">Loại khiếu nại <span style="color:var(--danger)">*</span></label>' +
        '<div class="kn-type-grid">' +
          '<button type="button" class="kn-type-card ' + (d.type === "attendance" ? "active" : "") + '" onclick="knSelectType(\'attendance\')">' +
            '<span class="kn-type-check">' + ic("check", "ic-sm") + '</span>' +
            '<div class="kn-type-icon">' + ic("checkBox") + '</div>' +
            '<div class="kn-type-title">Điểm danh</div>' +
            '<div class="kn-type-desc">Đối chiếu tự động bằng mã 6 ký tự trên phiếu điểm danh.</div>' +
          '</button>' +
          '<button type="button" class="kn-type-card ' + (d.type === "exam" ? "active" : "") + '" onclick="knSelectType(\'exam\')">' +
            '<span class="kn-type-check">' + ic("check", "ic-sm") + '</span>' +
            '<div class="kn-type-icon">' + ic("file") + '</div>' +
            '<div class="kn-type-title">Điểm thi</div>' +
            '<div class="kn-type-desc">Phúc khảo điểm bài thi / kỳ thi công bố trong 7 ngày.</div>' +
          '</button>' +
          '<button type="button" class="kn-type-card ' + (d.type === "other" ? "active" : "") + '" onclick="knSelectType(\'other\')">' +
            '<span class="kn-type-check">' + ic("check", "ic-sm") + '</span>' +
            '<div class="kn-type-icon">' + ic("msg") + '</div>' +
            '<div class="kn-type-title">Khác</div>' +
            '<div class="kn-type-desc">Phản ánh tài liệu, phòng học, lịch học hoặc hỗ trợ khác.</div>' +
          '</button>' +
        '</div>' +

        '<div class="kn-section-step">' +
          '<span class="kn-step-num">2</span>' +
          '<span class="kn-step-title">Thông tin ' + esc(KN_TYPE_LABEL[d.type].toLowerCase()) + ' &amp; nội dung chi tiết</span>' +
        '</div>' +
        dynamicSection +

        '<label class="field-label" for="kn-detail">Nội dung chi tiết khiếu nại <span style="color:var(--danger)">*</span></label>' +
        '<div class="quick-chips-wrap">' +
          '<div class="quick-chips-label">Điền nhanh lý do thường gặp:</div>' +
          '<div class="quick-chips">' +
            quickReasons.map(function (txt, idx) {
              var shortLbl = idx === 0
                ? (d.type === "attendance" ? "Có mặt nhưng bị ghi Vắng" : d.type === "exam" ? "Lệch điểm so với phiếu chấm" : "Thiết bị phòng học")
                : idx === 1
                  ? (d.type === "attendance" ? "Vào muộn đã nhận phiếu mã" : d.type === "exam" ? "Đề nghị phúc khảo chi tiết" : "Thiếu tài liệu bản in")
                  : (d.type === "attendance" ? "Kiểm tra lại trạng thái" : d.type === "exam" ? "Cộng thiếu điểm thành phần" : "Xác nhận lịch học bù");
              return '<button type="button" class="quick-chip" onclick="knUseQuickReason(\'' + esc(txt).replace(/'/g, "\\'") + '\')">+ ' + esc(shortLbl) + '</button>';
            }).join("") +
          '</div>' +
        '</div>' +
        '<textarea id="kn-detail" class="input" style="min-height:112px;" placeholder="Mô tả rõ sự việc, thời điểm và yêu cầu hỗ trợ của bạn..." oninput="clearFieldError(\'kn-detail\')">' + esc(d.detail) + '</textarea>' +
        '<div id="kn-detail-err" class="field-error"></div>' +

        '<div class="kn-section-step">' +
          '<span class="kn-step-num">3</span>' +
          '<span class="kn-step-title">Tài liệu, hình ảnh minh chứng <span class="text-muted" style="font-weight:500;">(không bắt buộc)</span></span>' +
        '</div>' +
        '<div id="kn-drop-zone" class="upload-zone" ondragover="event.preventDefault();this.classList.add(\'is-drag\')" ondragleave="this.classList.remove(\'is-drag\')" ondrop="knHandleDrop(event)">' +
          '<div><b style="font-size:13px;">Kéo thả tệp vào đây hoặc chọn từ máy</b><div class="text-muted">Định dạng hỗ trợ: JPG, PNG, PDF, DOCX</div></div>' +
          '<label class="btn btn-white btn-sm" style="cursor:pointer;">' + ic("plus", "ic-sm") + ' Chọn tệp<input type="file" multiple accept="image/*,.pdf,.doc,.docx" style="display:none;" onchange="knHandleFiles(this)"></label>' +
        '</div>' +
        (d.attachments.length
          ? '<div class="attach-list">' + d.attachments.map(function (a, i) {
              return '<div class="attach-chip">' + ic("file", "ic-sm") + '<span>' + esc(a.name) + ' <span class="text-muted">(' + esc(a.size) + ')</span></span><button type="button" onclick="knRemoveAttachment(' + i + ')" title="Xóa tệp">' + ic("x", "ic-sm") + '</button></div>';
            }).join("") + '</div>'
          : '') +

        '<div id="form-msg" class="form-msg"></div>' +
        '<div class="flex justify-end gap-8 mt-20" style="padding-top:16px;border-top:1px solid var(--border);">' +
          '<button type="button" class="btn btn-ghost" onclick="knBackToList()">Hủy bỏ</button>' +
          '<button type="submit" class="btn btn-primary btn-lg">' + ic("check", "ic-sm") + ' Gửi khiếu nại</button>' +
        '</div>' +
      '</form>' +

      '<aside class="kn-sticky-side">' +
        '<div class="kn-side-card">' +
          '<h4>' + ic("info", "ic-sm") + ' Tóm tắt tiếp nhận</h4>' +
          '<div class="kn-kv-list">' +
            '<div class="kn-kv-row"><span>Lớp học</span><b>' + esc(curCls ? curCls.name : "—") + '</b></div>' +
            '<div class="kn-kv-row"><span>Loại hồ sơ</span><b>' + esc(KN_TYPE_LABEL[d.type]) + '</b></div>' +
            '<div class="kn-kv-row"><span>Đối tượng</span><b>' + esc(sideTarget) + '</b></div>' +
            '<div class="kn-kv-row"><span>Đơn vị xử lý</span><b>' + esc(sideHandler) + '</b></div>' +
            '<div class="kn-kv-row"><span>Thời hạn gửi</span><b>' + esc(sideWindow) + '</b></div>' +
            '<div class="kn-kv-row"><span>Cam kết xử lý</span><b>' + esc(sideSla) + '</b></div>' +
          '</div>' +
        '</div>' +
        '<div class="card" style="padding:18px 20px;margin-bottom:0;">' +
          '<div style="font-size:13px;font-weight:800;margin-bottom:10px;color:var(--text);">Lưu ý khi gửi hồ sơ</div>' +
          '<div style="display:flex;flex-direction:column;gap:8px;font-size:12.5px;color:var(--text-secondary);line-height:1.55;">' +
            '<div>• Mã khiếu nại được cấp tự động ngay sau khi gửi thành công.</div>' +
            (d.type === "attendance"
              ? '<div>• Mã định danh 6 ký tự được đối chiếu tự động; tối đa 3 lượt nhập lại nếu sai.</div>'
              : '<div>• Hệ thống tự động gửi thông báo khi người phụ trách hoàn tất phản hồi.</div>') +
            '<div>• Bạn có thể theo dõi toàn bộ kết quả tại mục <b>Khiếu nại</b>.</div>' +
          '</div>' +
        '</div>' +
      '</aside>' +
    '</div>'
  );
}

function knGvtRemindHandler(code) {
  var c = knFindByCode(code);
  if (!c) return;
  var cls = getClass(c.classId);
  var stu = getUser(c.studentId);
  var isOd = knIsOverdue(c);
  var targetUsers = [];
  if (c.assigneeRole === "staff" && cls && cls.staff && cls.staff.length) {
    targetUsers = cls.staff.map(getUser).filter(Boolean);
  }
  if (!targetUsers.length) {
    targetUsers = (DB.users || []).filter(function (x) { return x.role === "gvu" && x.status !== "deleted"; });
  }
  var toText = targetUsers.map(function (t) { return t.name + " <" + t.email + ">"; }).join(", ");
  var subj = (isOd ? "[Khẩn - Quá hạn] " : "") + "[SkillUp Academy] Nhắc nhở xử lý khiếu nại " + c.code;
  var defaultNote = isOd
    ? "Hồ sơ này đã quá hạn xử lý 2 ngày (" + knFormatSLA(c.dueAt) + "). Đề nghị anh/chị kiểm tra và phản hồi học viên ngay trong hôm nay."
    : "Đề nghị anh/chị kiểm tra và hoàn tất phản hồi hồ sơ khiếu nại đúng thời hạn quy định.";

  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="modal-box" style="max-width:600px;">' +
        '<div class="modal-head">' +
          '<div><h3>Nội dung Email &amp; Thông báo nhắc nhở</h3><div class="text-muted">Gửi đồng thời qua Email và thông báo trên hệ thống tới người phụ trách</div></div>' +
          '<button type="button" class="icon-btn" onclick="closeModal()">' + ic("x") + '</button>' +
        '</div>' +
        '<div class="email-preview-card mb-16">' +
          '<div class="email-preview-meta">' +
            '<div><b>Từ:</b> SkillUp Academy &lt;no-reply@skillup.edu.vn&gt;</div>' +
            '<div><b>Đến:</b> ' + esc(toText || "Người phụ trách") + '</div>' +
            '<div><b>Tiêu đề:</b> ' + esc(subj) + '</div>' +
          '</div>' +
          '<div class="email-preview-body">' +
            '<p style="margin:0 0 8px;">Kính gửi <b>' + esc(targetUsers.map(function (t) { return t.name; }).join(", ")) + '</b>,</p>' +
            '<p style="margin:0 0 8px;">Giáo vụ trưởng gửi nhắc nhở xử lý hồ sơ khiếu nại <b>' + esc(c.code) + '</b> của học viên <b>' + esc(stu ? stu.name + " (" + stu.id + ")" : c.studentId) + '</b> – Lớp <b>' + esc(c.className) + '</b>.</p>' +
            '<p style="margin:0 0 8px;"><b>Trạng thái:</b> ' + (isOd ? '<span style="color:var(--danger);font-weight:700;">Quá hạn xử lý (' + esc(knFormatSLA(c.dueAt)) + ')</span>' : 'Đang chờ xử lý (' + esc(knFormatSLA(c.dueAt)) + ')') + '</p>' +
            '<label class="field-label" for="kn-remind-note" style="margin-top:8px;">Lời nhắn bổ sung từ Giáo vụ trưởng</label>' +
            '<textarea id="kn-remind-note" class="input" rows="2">' + esc(defaultNote) + '</textarea>' +
          '</div>' +
        '</div>' +
        '<div class="modal-foot">' +
          '<button type="button" class="btn btn-ghost" onclick="closeModal()">Hủy</button>' +
          '<button type="button" class="btn ' + (isOd ? "btn-danger" : "btn-primary") + '" onclick="knGvtDoSendRemind(\'' + esc(c.code) + '\')">' + ic("send", "ic-sm") + ' Gửi Email &amp; Thông báo hệ thống</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  render();
}

function knGvtDoSendRemind(code) {
  var c = knFindByCode(code);
  if (!c) return;
  var note = ($("kn-remind-note") && $("kn-remind-note").value || "").trim();
  var targets = [];
  if (c.assigneeRole === "staff") {
    var cls = getClass(c.classId);
    if (cls && cls.staff && cls.staff.length) targets = cls.staff.slice();
  }
  if (!targets.length) {
    targets = (DB.users || []).filter(function (x) { return x.role === "gvu" && x.status !== "deleted"; }).map(function (x) { return x.id; });
  }
  targets.forEach(function (uid) {
    pushNotification(
      uid,
      "Nhắc nhở xử lý khiếu nại " + c.code,
      "Giáo vụ trưởng nhắc nhở xử lý hồ sơ " + c.code + " (" + c.className + "). " + (note || "Thông báo đã được gửi qua Email và trên hệ thống."),
      "warn"
    );
  });
  saveDB(DB);
  UI.modal = null;
  toast("Đã gửi Email và thông báo trên hệ thống tới người phụ trách hồ sơ " + c.code + ".");
  render();
}

function renderHandlerComplaintList(u) {
  var all = knGetVisibleComplaints(u).slice().sort(function (a, b) {
    var aOd = knIsOverdue(a) ? 1 : 0;
    var bOd = knIsOverdue(b) ? 1 : 0;
    if (aOd !== bOd) return bOd - aOd;
    if (aOd && bOd) return a.dueAt - b.dueAt;
    if (a.status === "Chờ xử lý" && b.status !== "Chờ xử lý") return -1;
    if (a.status !== "Chờ xử lý" && b.status === "Chờ xử lý") return 1;
    return b.createdAt - a.createdAt;
  });

  var fStatus = UI.complaint.filterStatus || "all";
  var fCourse = UI.complaint.filterCourse || "all";
  var fClass = UI.complaint.filterClass || "all";
  var q = (UI.complaint.search || "").trim().toLowerCase();

  var courseOpts = [];
  var seenCrs = {};
  (DB.courses || []).forEach(function (cr) {
    if (cr.name && !seenCrs[cr.name]) { seenCrs[cr.name] = true; courseOpts.push(cr.name); }
  });
  var poolClasses = isStaffRole(u.role) ? getStaffClasses(u.id) : (DB.classes || []).filter(function (cl) { return !(cl.status === "draft" || cl.ended); });
  poolClasses.forEach(function (cl) {
    if (cl.level && !seenCrs[cl.level]) { seenCrs[cl.level] = true; courseOpts.push(cl.level); }
  });

  var clsOpts = [];
  var seenCls = {};
  all.forEach(function (c) {
    var cCls = getClass(c.classId);
    if (fCourse !== "all" && (!cCls || cCls.level !== fCourse)) return;
    if (c.classId && !seenCls[c.classId]) {
      seenCls[c.classId] = true;
      clsOpts.push({ id: c.classId, name: c.className || c.classId });
    }
  });
  poolClasses.forEach(function (cl) {
    if (fCourse !== "all" && cl.level !== fCourse) return;
    if (!seenCls[cl.id]) {
      seenCls[cl.id] = true;
      clsOpts.push({ id: cl.id, name: cl.name });
    }
  });
  if (fClass !== "all" && !clsOpts.some(function (x) { return x.id === fClass; })) {
    fClass = "all";
    UI.complaint.filterClass = "all";
  }

  var filtered = all.filter(function (c) {
    if (fStatus === "overdue") {
      if (!knIsOverdue(c)) return false;
    } else if (fStatus !== "all" && c.status !== fStatus) {
      return false;
    }
    if (fCourse !== "all") {
      var cCls = getClass(c.classId);
      if (!cCls || cCls.level !== fCourse) return false;
    }
    if (fClass !== "all" && c.classId !== fClass) return false;
    if (q) {
      var stu = getUser(c.studentId);
      var hay = (c.code + " " + stu.name + " " + stu.id + " " + c.className + " " + (c.examName || "") + " " + (c.title || "")).toLowerCase();
      if (hay.indexOf(q) === -1) return false;
    }
    return true;
  });

  var pendingN = all.filter(function (c) { return c.status === "Chờ xử lý"; }).length;
  var overdueN = all.filter(knIsOverdue).length;
  var doneN = all.filter(function (c) { return c.status === "Đã xử lý"; }).length;
  var scopeDesc = isStaffRole(u.role)
    ? "Tiếp nhận, phúc khảo và phản hồi các khiếu nại Điểm thi thuộc lớp bạn được phân công (hạn xử lý 2 ngày)."
    : u.role === "gvt"
      ? "Giám sát khiếu nại toàn trung tâm: chỉ xem chi tiết và gửi nhắc nhở qua Email &amp; hệ thống tới người phụ trách (khi quá hạn 2 ngày hệ thống cũng tự động nhắc)."
      : "Tiếp nhận, xác minh và phản hồi các khiếu nại loại Khác từ học viên toàn trung tâm (hạn xử lý 2 ngày).";

  var statusTabs = [
    { key: "all", label: "Tất cả (" + all.length + ")" },
    { key: "Chờ xử lý", label: "Chờ xử lý (" + pendingN + ")" },
    { key: "overdue", label: "Quá hạn (" + overdueN + ")" },
    { key: "Đã xử lý", label: "Đã xử lý (" + doneN + ")" }
  ];

  return (
    '<div class="kicker">' + (isStaffRole(u.role) ? "ĐÀO TẠO / QUẢN LÝ KHIẾU NẠI" : "GIÁO VỤ / QUẢN LÝ KHIẾU NẠI") + '</div>' +
    '<div class="page-header">' +
      '<div><h1>Quản lý khiếu nại</h1><p>' + scopeDesc + '</p></div>' +
    '</div>' +
    (overdueN > 0
      ? '<div class="alert alert-er mb-16">' + ic("alert") + '<div><b>Cảnh báo quá hạn 2 ngày:</b> Hiện có <b>' + overdueN + ' hồ sơ khiếu nại</b> đã vượt hạn xử lý quy định, được ưu tiên đưa lên đầu danh sách. Hệ thống đã tự động gửi nhắc nhở qua Email &amp; trên hệ thống tới người phụ trách và báo tới Giáo vụ trưởng.</div></div>'
      : '') +
    '<div class="stat-grid">' +
      '<div class="stat-card"><div class="stat-top"><div class="stat-val">' + String(all.length).padStart(2, "0") + '</div><div class="stat-icon">' + ic("msg") + '</div></div><div class="stat-label">Tổng khiếu nại phụ trách</div><div class="stat-sub">' + (isStaffRole(u.role) ? "Phạm vi: Khiếu nại Điểm thi" : u.role === "gvt" ? "Khác &amp; Hồ sơ quá hạn toàn trung tâm" : "Phạm vi: Khiếu nại Khác") + '</div></div>' +
      '<div class="stat-card warn"><div class="stat-top"><div class="stat-val">' + String(pendingN).padStart(2, "0") + '</div><div class="stat-icon">' + ic("clock") + '</div></div><div class="stat-label">Chờ tiếp nhận &amp; xử lý</div><div class="stat-sub">Thời hạn xử lý tối đa 2 ngày</div></div>' +
      (overdueN > 0
        ? '<div class="stat-card er"><div class="stat-top"><div class="stat-val">' + String(overdueN).padStart(2, "0") + '</div><div class="stat-icon">' + ic("alert") + '</div></div><div class="stat-label">Quá hạn xử lý (&gt;2 ngày)</div><div class="stat-sub">Đã nhắc khẩn cấp &amp; báo GVT</div></div>'
        : '') +
      '<div class="stat-card ok"><div class="stat-top"><div class="stat-val">' + String(doneN).padStart(2, "0") + '</div><div class="stat-icon">' + ic("checkBox") + '</div></div><div class="stat-label">Đã xử lý</div><div class="stat-sub">Đã gửi kết quả phản hồi</div></div>' +
    '</div>' +
    '<div class="card-table-shell">' +
      '<div class="card-table-head">' +
        '<div class="kn-pill-tabs">' +
          statusTabs.map(function (t) {
            return '<button type="button" class="kn-pill-tab ' + (fStatus === t.key ? "active" : "") + '" onclick="UI.complaint.filterStatus=\'' + t.key + '\';render()">' + esc(t.label) + '</button>';
          }).join("") +
        '</div>' +
        '<div class="flex items-center gap-8 wrap">' +
          '<div class="search-box" style="width:240px;"><span class="search-ic">' + ic("search", "ic-sm") + '</span><input id="kn-search" class="input" placeholder="Tìm mã hồ sơ, học viên, lớp..." value="' + esc(UI.complaint.search) + '" oninput="UI.complaint.search=this.value;render()"></div>' +
          '<select class="filter-pill" onchange="UI.complaint.filterCourse=this.value;UI.complaint.filterClass=\'all\';render()">' +
            '<option value="all"' + (fCourse === "all" ? " selected" : "") + '>Tất cả khóa</option>' +
            courseOpts.map(function (cn) {
              return '<option value="' + esc(cn) + '"' + (fCourse === cn ? " selected" : "") + '>' + esc(cn) + '</option>';
            }).join("") +
          '</select>' +
          '<select class="filter-pill" onchange="UI.complaint.filterClass=this.value;render()">' +
            '<option value="all"' + (fClass === "all" ? " selected" : "") + '>Tất cả lớp</option>' +
            clsOpts.map(function (cl) {
              return '<option value="' + esc(cl.id) + '"' + (fClass === cl.id ? " selected" : "") + '>' + esc(cl.name) + '</option>';
            }).join("") +
          '</select>' +
        '</div>' +
      '</div>' +
      (filtered.length
        ? '<div class="table-wrap"><table class="data-table"><thead><tr><th style="width:132px;">Mã hồ sơ</th><th style="width:225px;">Học viên</th><th>Nội dung khiếu nại</th><th style="width:170px;">Thời gian &amp; Hạn</th><th style="width:142px;">Trạng thái</th><th style="width:138px;text-align:right;">Thao tác</th></tr></thead><tbody>' +
            filtered.map(function (c) {
              var stu = getUser(c.studentId);
              var summary = c.type === "exam" ? (c.examName + " (Điểm: " + c.examScore + ")") : c.title;
              var isPending = c.status === "Chờ xử lý";
              var isOd = knIsOverdue(c);
              return (
                '<tr class="' + (isOd ? "row-overdue" : "") + '" style="cursor:pointer;" onclick="knOpenDetail(\'' + esc(c.code) + '\')">' +
                  '<td><span class="kn-code-id">' + esc(c.code) + '</span></td>' +
                  '<td><div class="student-cell"><div class="avatar">' + esc(initials(stu.name)) + '</div><div><b>' + esc(stu.name) + '</b><div class="text-muted" style="font-size:11.5px;">' + esc(stu.id) + ' · ' + esc(c.className) + '</div></div></div></td>' +
                  '<td><div style="font-weight:700;color:var(--text);">' + esc(summary) + '</div><div class="mt-8">' + knTypeChip(c.type) + (c.attachments && c.attachments.length ? ' <span class="text-muted" style="font-size:11.5px;margin-left:6px;">' + c.attachments.length + ' tệp đính kèm</span>' : '') + '</div></td>' +
                  '<td class="text-sm"><div>' + esc(formatDateTime(c.createdAt)) + '</div>' + (isPending ? '<div style="font-size:11.5px;color:' + (isOd ? 'var(--danger)' : 'var(--peach-text)') + ';font-weight:' + (isOd ? '700' : '600') + ';margin-top:3px;">' + (isOd ? esc(knFormatSLA(c.dueAt)) : ('Hạn: ' + esc(knFormatSLA(c.dueAt)))) + '</div>' : '<div class="text-muted" style="font-size:11.5px;margin-top:3px;">Đã hoàn tất</div>') + '</td>' +
                  '<td>' + knStatusChip(c.status, c) + '</td>' +
                  '<td style="text-align:right;">' +
                    (u.role === "gvt"
                      ? (isPending
                          ? '<div class="flex justify-end gap-6"><button type="button" class="btn btn-soft btn-xs" onclick="event.stopPropagation();knOpenDetail(\'' + esc(c.code) + '\')">Xem</button><button type="button" class="btn ' + (isOd ? "btn-danger" : "btn-white") + ' btn-xs" onclick="event.stopPropagation();knGvtRemindHandler(\'' + esc(c.code) + '\')">Nhắc nhở</button></div>'
                          : '<button type="button" class="btn btn-soft btn-xs" onclick="event.stopPropagation();knOpenDetail(\'' + esc(c.code) + '\')">Xem chi tiết</button>')
                      : '<button type="button" class="btn ' + (isOd ? "btn-danger" : isPending ? "btn-primary" : "btn-soft") + ' btn-xs" onclick="event.stopPropagation();knOpenDetail(\'' + esc(c.code) + '\')">' + (isPending ? "Xử lý ngay" : "Xem chi tiết") + '</button>') +
                  '</td>' +
                '</tr>'
              );
            }).join("") +
          '</tbody></table></div>'
        : '<div class="empty-state">Không có khiếu nại nào phù hợp.</div>') +
      '<div class="card-table-foot">Hiển thị ' + filtered.length + ' / ' + all.length + ' khiếu nại trong phạm vi phụ trách</div>' +
    '</div>'
  );
}

function renderComplaintDetailView(c, u) {
  var stu = getUser(c.studentId);
  var handler = c.handledBy ? getUser(c.handledBy) : null;
  var isDone = c.status === "Đã xử lý";
  var isFail = c.status === "Xử lý không thành công";
  var isOd = knIsOverdue(c);
  var canHandle = u.role !== "hv" && u.role !== "gvt" && c.status === "Chờ xử lý";

  var subjectBanner = "";
  if (c.type === "attendance") {
    subjectBanner =
      '<div class="kn-subject-banner">' +
        '<div><div class="text-muted" style="font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;">Buổi học khiếu nại</div><div style="font-weight:800;font-size:15px;margin-top:2px;">Buổi ' + String(c.sessionNo).padStart(2, "0") + ' · ' + esc(c.sessionTopic) + '</div><div class="text-muted" style="margin-top:2px;">Ngày học: ' + esc(formatDateShort(c.sessionDate)) + '</div></div>' +
        '<div style="text-align:right;"><div class="text-muted" style="font-size:11px;margin-bottom:4px;">Mã định danh</div><div class="flex items-center gap-6"><span class="code-pill">' + esc(c.attendanceCode) + '</span><button type="button" class="copy-code-btn" onclick="copyCode(\'' + esc(c.attendanceCode) + '\', event)">Sao chép</button></div></div>' +
      '</div>';
  } else if (c.type === "exam") {
    subjectBanner =
      '<div class="kn-subject-banner">' +
        '<div><div class="text-muted" style="font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;">Bài thi / Kỳ thi phúc khảo</div><div style="font-weight:800;font-size:15px;margin-top:2px;">' + esc(c.examName) + '</div><div class="text-muted" style="margin-top:2px;">Công bố ngày ' + esc(formatDateShort(c.examPublishedAt || c.createdAt)) + '</div></div>' +
        '<div style="text-align:right;"><div class="text-muted" style="font-size:11px;margin-bottom:4px;">Điểm ghi nhận</div><span class="kn-code-id" style="font-size:15px;padding:5px 12px;">' + esc(c.examScore) + (c.adjustedScore ? ' → ' + esc(c.adjustedScore) : '') + '</span></div>' +
      '</div>';
  } else {
    subjectBanner =
      '<div class="kn-subject-banner">' +
        '<div><div class="text-muted" style="font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;">Tiêu đề phản ánh</div><div style="font-weight:800;font-size:15.5px;margin-top:3px;">' + esc(c.title) + '</div></div>' +
      '</div>';
  }

  var attachHtml = (c.attachments && c.attachments.length)
    ? '<div class="mt-16"><div class="text-muted" style="font-weight:700;font-size:12px;margin-bottom:8px;">Minh chứng đính kèm (' + c.attachments.length + ')</div><div class="attach-list">' +
        c.attachments.map(function (a) {
          return '<div class="attach-chip">' + ic("file", "ic-sm") + '<b>' + esc(a.name) + '</b><span class="text-muted">(' + esc(a.size) + ')</span></div>';
        }).join("") +
      '</div></div>'
    : '';

  var resolutionSection = "";
  if (isDone || isFail) {
    resolutionSection =
      '<div class="card" style="margin-bottom:0;">' +
        '<div class="card-header"><h3 class="card-title">Kết quả xử lý &amp; Phản hồi</h3>' + knStatusChip(c.status) + '</div>' +
        '<div class="kn-response-card ' + (isFail ? "is-fail" : "") + '">' +
          '<div style="font-weight:800;font-size:15px;margin-bottom:8px;color:var(--text);">' + esc(c.resultOutcome) + '</div>' +
          '<div style="font-size:13.5px;line-height:1.7;color:var(--text-secondary);">' + esc(c.responseText) + '</div>' +
          '<div class="text-muted mt-16" style="padding-top:12px;border-top:1px solid rgba(24,78,57,0.1);">Người thực hiện: <b>' + esc(handler ? handler.name : "Hệ thống") + (handler && handler.role !== "system" ? " (" + ROLE_SHORT[handler.role] + ")" : "") + '</b> · Thời gian xử lý: <b>' + esc(formatDateTime(c.handledAt)) + '</b>' + (knIsCompletedLate(c) ? ' · <span style="color:var(--danger);font-weight:700;">Hoàn tất trễ hạn (' + esc(knFormatOverdueDuration(c.dueAt, c.handledAt)) + ')</span>' : '') + '</div>' +
        '</div>' +
      '</div>';
  } else if (canHandle) {
    var outcomeOptions = c.type === "exam"
      ? [
          "Chấp nhận khiếu nại – Điều chỉnh điểm thi",
          "Giữ nguyên kết quả điểm thi sau khi phúc khảo"
        ]
      : [
          "Đã tiếp nhận và xử lý hoàn tất yêu cầu",
          "Đã giải đáp và hướng dẫn học viên",
          "Đã ghi nhận ý kiến để cải thiện dịch vụ"
        ];

    var quickReplies = c.type === "exam"
      ? [
          { lbl: "Điều chỉnh điểm theo phiếu chấm", txt: "Nhân sự lớp đã đối chiếu lại phiếu chấm chi tiết và cập nhật lại điểm tổng hợp cho học viên trên hệ thống. Chúc bạn học tốt!" },
          { lbl: "Giữ nguyên điểm sau phúc khảo", txt: "Giảng viên đã chấm phúc khảo lại toàn bộ bài thi. Điểm số hiện tại phản ánh đúng tiêu chí chấm điểm nên được giữ nguyên; bạn có thể trao đổi thêm cuối buổi học để nhận góp ý chi tiết." }
        ]
      : [
          { lbl: "Đã hỗ trợ xử lý hoàn tất", txt: "Bộ phận Giáo vụ đã tiếp nhận và hoàn tất xử lý yêu cầu của bạn. Nếu cần hỗ trợ thêm, bạn vui lòng liên hệ trực tiếp quầy Giáo vụ trước giờ học." },
          { lbl: "Đã xác nhận & chuẩn bị tài liệu", txt: "Giáo vụ đã ghi nhận thông tin và chuẩn bị đầy đủ tài liệu/phòng học cho lớp vào buổi học kế tiếp. Cảm ơn bạn đã phản ánh kịp thời." }
        ];

    resolutionSection =
      '<div class="card" style="padding:24px 26px;margin-bottom:0;">' +
        '<div class="card-header"><h3 class="card-title">Tiếp nhận &amp; Xử lý khiếu nại</h3><span class="chip ' + (isOd ? "chip-er" : "chip-warn") + '">' + (isOd ? esc(knFormatSLA(c.dueAt)) : ('Hạn xử lý: ' + esc(knFormatSLA(c.dueAt)))) + '</span></div>' +
        (isOd
          ? '<div class="alert alert-er mb-12">' + ic("alert") + '<div><b>Cảnh báo quá hạn 2 ngày:</b> Hồ sơ này đã vượt quá thời hạn xử lý quy định (<b>' + esc(knFormatSLA(c.dueAt)) + '</b>). Hệ thống đã gửi thông báo nhắc khẩn cấp và báo vượt cấp tới Giáo vụ trưởng — vui lòng xử lý dứt điểm ngay.</div></div>'
          : '') +
        '<div class="' + (c.type === "exam" ? "kn-form-row-2" : "") + '">' +
          '<div>' +
            '<label class="field-label" for="kn-res-outcome" style="margin-top:0;">Kết quả xử lý <span style="color:var(--danger)">*</span></label>' +
            '<select id="kn-res-outcome" class="input" onchange="clearFieldError(\'kn-res-outcome\');var sc=document.getElementById(\'kn-score-wrap\');if(sc)sc.style.display=this.value.indexOf(\'Điều chỉnh điểm\')!==-1?\'block\':\'none\';">' +
              outcomeOptions.map(function (op) { return '<option value="' + esc(op) + '">' + esc(op) + '</option>'; }).join("") +
            '</select>' +
            '<div id="kn-res-outcome-err" class="field-error"></div>' +
          '</div>' +
          (c.type === "exam"
            ? '<div id="kn-score-wrap"><label class="field-label" for="kn-res-score" style="margin-top:0;">Điểm sau phúc khảo <span style="color:var(--danger)">*</span></label><input id="kn-res-score" class="input" placeholder="VD: 6.5" oninput="clearFieldError(\'kn-res-score\')"><div id="kn-res-score-err" class="field-error"></div></div>'
            : '') +
        '</div>' +
        '<label class="field-label" for="kn-res-text">Nội dung phản hồi gửi học viên <span style="color:var(--danger)">*</span></label>' +
        '<div class="quick-chips-wrap">' +
          '<div class="quick-chips-label">Mẫu phản hồi nhanh:</div>' +
          '<div class="quick-chips">' +
            quickReplies.map(function (qr) {
              return '<button type="button" class="quick-chip" onclick="knUseQuickReply(\'' + esc(qr.txt).replace(/'/g, "\\'") + '\')">+ ' + esc(qr.lbl) + '</button>';
            }).join("") +
          '</div>' +
        '</div>' +
        '<textarea id="kn-res-text" class="input" style="min-height:115px;" placeholder="Nhập kết quả xác minh và nội dung phản hồi chi tiết cho học viên..." oninput="clearFieldError(\'kn-res-text\')"></textarea>' +
        '<div id="kn-res-text-err" class="field-error"></div>' +
        '<div class="flex justify-end gap-8 mt-20" style="padding-top:16px;border-top:1px solid var(--border);">' +
          '<button type="button" class="btn btn-ghost" onclick="knBackToList()">Quay lại</button>' +
          '<button type="button" class="btn btn-primary btn-lg" onclick="knSubmitResolution(\'' + esc(c.code) + '\')">' + ic("check", "ic-sm") + ' Hoàn tất xử lý &amp; Gửi phản hồi</button>' +
        '</div>' +
      '</div>';
  } else if (u.role === "gvt" && c.status === "Chờ xử lý") {
    resolutionSection =
      '<div class="card" style="margin-bottom:0;">' +
        '<div class="card-header"><h3 class="card-title">Giám sát &amp; Nhắc nhở (Giáo vụ trưởng)</h3>' + knStatusChip(c.status, c) + '</div>' +
        '<div class="alert ' + (isOd ? "alert-er" : "alert-info") + ' mb-16">' + ic(isOd ? "alert" : "info") + '<div>Giáo vụ trưởng <b>không trực tiếp xử lý</b> hồ sơ khiếu nại. Bạn có thể xem chi tiết và gửi nhắc nhở qua <b>Email và trên hệ thống</b> tới <b>' + (c.assigneeRole === "staff" ? "Nhân sự lớp phụ trách" : "Giáo vụ phụ trách") + '</b>. Khi quá hạn 2 ngày, hệ thống cũng tự động nhắc qua Email và trên hệ thống.</div></div>' +
        '<div class="flex justify-end gap-8" style="padding-top:12px;border-top:1px solid var(--border);">' +
          '<button type="button" class="btn btn-ghost" onclick="knBackToList()">Quay lại</button>' +
          '<button type="button" class="btn ' + (isOd ? "btn-danger" : "btn-primary") + '" onclick="knGvtRemindHandler(\'' + esc(c.code) + '\')">' + ic("bell", "ic-sm") + ' Nhắc nhở qua Email &amp; Hệ thống</button>' +
        '</div>' +
      '</div>';
  } else {
    resolutionSection =
      '<div class="card" style="margin-bottom:0;">' +
        '<div class="card-header"><h3 class="card-title">Trạng thái phản hồi</h3>' + knStatusChip(c.status, c) + '</div>' +
        (isOd
          ? '<div class="alert alert-er">' + ic("alert") + '<div><b>Hồ sơ đang được ưu tiên xử lý (' + esc(knFormatSLA(c.dueAt)) + '):</b> Đã vượt mốc phản hồi 2 ngày quy định. Hệ thống đã gửi thông báo nhắc khẩn cấp tới <b>' + (c.assigneeRole === "staff" ? "Nhân sự lớp phụ trách" : "Bộ phận Giáo vụ") + '</b> và báo vượt cấp lên <b>Giáo vụ trưởng</b> để đẩy nhanh giải quyết.</div></div>'
          : '<div class="alert alert-info">' + ic("clock") + '<div>Hồ sơ của bạn đang được <b>' + (c.assigneeRole === "staff" ? "Nhân sự lớp phụ trách" : "Bộ phận Giáo vụ") + '</b> tiếp nhận xác minh. Thời hạn phản hồi dự kiến trong vòng <b>2 ngày</b> (' + esc(knFormatSLA(c.dueAt)) + ').</div></div>') +
      '</div>';
  }

  var assigneeText = c.assigneeRole === "system"
    ? "Hệ thống (tự động)"
    : c.assigneeRole === "staff"
      ? "Nhân sự lớp"
      : "Bộ phận Giáo vụ";
  var slaPct = knSlaProgress(c.createdAt, c.dueAt);

  return (
    '<div class="mb-12">' +
      '<button class="btn-link" onclick="knBackToList()">' + ic("arrowLeft", "ic-sm") + ' Quay lại danh sách khiếu nại</button>' +
    '</div>' +
    '<div class="page-header">' +
      '<div>' +
        '<div class="flex items-center gap-12 wrap"><h1>Hồ sơ ' + esc(c.code) + '</h1>' + knTypeChip(c.type) + knStatusChip(c.status, c) + '</div>' +
        '<p>Gửi lúc ' + esc(formatDateTime(c.createdAt)) + ' · ' + esc(c.className) + '</p>' +
      '</div>' +
    '</div>' +
    '<div class="kn-detail-grid">' +
      '<div>' +
        '<div class="card" style="padding:22px 24px;">' +
          '<div class="card-header"><h3 class="card-title">Nội dung khiếu nại</h3></div>' +
          subjectBanner +
          '<div class="text-muted" style="font-weight:700;font-size:12px;margin-bottom:8px;">Mô tả chi tiết từ học viên</div>' +
          '<div class="kn-content-box">' + esc(c.detail) + '</div>' +
          attachHtml +
        '</div>' +
        resolutionSection +
      '</div>' +
      '<aside class="kn-sticky-side">' +
        '<div class="kn-side-card">' +
          '<h4>' + ic("file", "ic-sm") + ' Thông tin hồ sơ</h4>' +
          '<div class="kn-kv-list">' +
            '<div class="kn-kv-row"><span>Mã khiếu nại</span><b>' + esc(c.code) + '</b></div>' +
            '<div class="kn-kv-row"><span>Học viên</span><b>' + esc(stu.name) + ' (' + esc(stu.id) + ')</b></div>' +
            '<div class="kn-kv-row"><span>Lớp học</span><b>' + esc(c.className) + '</b></div>' +
            '<div class="kn-kv-row"><span>Phụ trách</span><b>' + esc(assigneeText) + '</b></div>' +
            '<div class="kn-kv-row"><span>Thời gian gửi</span><b>' + esc(formatDateTime(c.createdAt)) + '</b></div>' +
            '<div class="kn-kv-row"><span>Hạn xử lý</span><b style="' + (isOd ? 'color:var(--danger);' : '') + '">' + (c.status === "Chờ xử lý" ? esc(knFormatSLA(c.dueAt)) : "Đã hoàn tất") + '</b></div>' +
          '</div>' +
          (c.status === "Chờ xử lý"
            ? '<div class="sla-box"><div class="sla-top"><span>Tiến độ thời hạn 2 ngày</span><span style="color:' + (isOd ? "var(--danger)" : slaPct >= 70 ? "var(--peach-text)" : "var(--primary)") + ';">' + esc(knFormatSLA(c.dueAt)) + '</span></div><div class="sla-track"><div class="sla-fill ' + (isOd ? "overdue" : slaPct >= 70 ? "urgent" : "") + '" style="width:' + (isOd ? 100 : slaPct) + '%;"></div></div></div>'
            : '') +
        '</div>' +
        '<div class="card" style="padding:18px 20px;margin-bottom:0;">' +
          '<div style="font-size:13.5px;font-weight:800;margin-bottom:14px;color:var(--text);">Tiến trình xử lý</div>' +
          '<div class="kn-stepper">' +
            '<div class="kn-stepper-item done">' +
              '<span class="kn-stepper-dot">' + ic("check", "ic-sm") + '</span>' +
              '<div class="kn-stepper-body"><b>Tiếp nhận hồ sơ</b><span>' + esc(formatDateTime(c.createdAt)) + '</span></div>' +
            '</div>' +
            '<div class="kn-stepper-item ' + (isDone || isFail ? "done" : isOd ? "overdue" : "active") + '">' +
              '<span class="kn-stepper-dot">' + ic(isDone || isFail ? "check" : isOd ? "alert" : "clock", "ic-sm") + '</span>' +
              '<div class="kn-stepper-body"><b>' + esc(assigneeText) + ' xác minh</b><span>' + (isDone || isFail ? "Đã hoàn tất đối chiếu" : isOd ? (esc(knFormatSLA(c.dueAt)) + " · Đã báo vượt cấp GVT") : ("Đang xử lý · " + esc(knFormatSLA(c.dueAt)))) + '</span></div>' +
            '</div>' +
            '<div class="kn-stepper-item ' + (isDone ? "done" : isFail ? "fail" : "") + '">' +
              '<span class="kn-stepper-dot">' + ic(isDone ? "check" : isFail ? "x" : "bell", "ic-sm") + '</span>' +
              '<div class="kn-stepper-body"><b>' + (isFail ? "Xử lý không thành công" : "Kết quả &amp; Thông báo") + '</b><span>' + (c.handledAt ? esc(formatDateTime(c.handledAt)) : "Chờ hoàn tất phản hồi") + '</span></div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</aside>' +
    '</div>'
  );
}

function renderChangePasswordFormInner(forced) {
  var d = UI.cpDraft || { op: "", np: "", cp: "" };
  var r = checkPasswordRules(d.np || "");
  var ready = cpIsFeReady(d.op, d.np, d.cp);
  return (
    '<form onsubmit="doChangePassword(event)" novalidate autocomplete="off">' +
      '<label class="field-label" for="cp-op" style="margin-top:0;">Mật khẩu hiện tại</label>' +
      '<div class="pw-wrap"><input id="cp-op" class="input" type="password" placeholder="' + (forced ? "Nhập mật khẩu gồm 8 ký tự đã nhận" : "Nhập mật khẩu hiện tại") + '" value="' + esc(d.op) + '" oninput="clearFieldError(\'cp-op\');cpUpdateFeState()"><button type="button" class="pw-toggle" onclick="togglePw(\'cp-op\',this)" title="Hiển thị mật khẩu" aria-label="Hiển thị mật khẩu">' + ic("eyeOff") + '</button></div>' +
      '<div id="cp-op-err" class="field-error"></div>' +
      '<label class="field-label" for="cp-np">Mật khẩu mới</label>' +
      '<div class="pw-wrap"><input id="cp-np" class="input" type="password" placeholder="Nhập mật khẩu mới" value="' + esc(d.np) + '" oninput="clearFieldError(\'cp-np\');cpUpdateFeState()"><button type="button" class="pw-toggle" onclick="togglePw(\'cp-np\',this)" title="Hiển thị mật khẩu" aria-label="Hiển thị mật khẩu">' + ic("eyeOff") + '</button></div>' +
      '<div id="cp-np-err" class="field-error"></div>' +
      '<ul class="rules-list">' +
        '<li id="pw-r1" class="' + (r.len ? "met" : "") + '">' + (r.len ? "✓ " : "") + 'Ít nhất 8 ký tự</li>' +
        '<li id="pw-r2" class="' + (r.let ? "met" : "") + '">' + (r.let ? "✓ " : "") + 'Có ít nhất 1 chữ cái</li>' +
        '<li id="pw-r3" class="' + (r.num ? "met" : "") + '">' + (r.num ? "✓ " : "") + 'Có ít nhất 1 chữ số</li>' +
        '<li id="pw-r4" class="' + (r.spec ? "met" : "") + '">' + (r.spec ? "✓ " : "") + 'Có ít nhất 1 ký tự đặc biệt</li>' +
      '</ul>' +
      '<label class="field-label" for="cp-cp">Nhập lại mật khẩu mới</label>' +
      '<div class="pw-wrap"><input id="cp-cp" class="input" type="password" placeholder="Nhập lại mật khẩu mới" value="' + esc(d.cp) + '" oninput="cpUpdateFeState()"><button type="button" class="pw-toggle" onclick="togglePw(\'cp-cp\',this)" title="Hiển thị mật khẩu" aria-label="Hiển thị mật khẩu">' + ic("eyeOff") + '</button></div>' +
      '<div id="cp-cp-err" class="field-error"></div>' +
      '<div id="form-msg" class="form-msg"></div>' +
      '<button id="cp-submit-btn" type="submit" class="btn btn-primary btn-lg btn-block mt-20">Cập nhật mật khẩu ' + ic("arrowRight", "ic-sm") + '</button>' +
    '</form>'
  );
}

function renderForcedChangePasswordAuthView() {
  return renderChalkboardWrapper(
    '<div class="auth-kicker">BẢO MẬT TÀI KHOẢN</div>' +
    '<h2>Đổi mật khẩu</h2>' +
    '<p class="sub">Vui lòng thay đổi mật khẩu của bạn để đảm bảo sự an toàn cho tài khoản của bạn</p>' +
    renderChangePasswordFormInner(true) +
    '<button type="button" class="btn btn-ghost btn-block mt-12" onclick="doLogout()">' + ic("arrowLeft", "ic-sm") + ' Quay lại đăng nhập</button>'
  );
}

function renderChangePasswordView() {
  var u = currentUser();
  var forced = !!(u && u.mustChangePass);
  return (
    '<div class="kicker">TÀI KHOẢN CÁ NHÂN</div>' +
    '<div class="page-header"><div><h1>Đổi mật khẩu</h1><p>Vui lòng thay đổi mật khẩu của bạn để đảm bảo sự an toàn cho tài khoản của bạn</p></div></div>' +
    '<div class="card" style="max-width:480px;">' +
      renderChangePasswordFormInner(forced) +
    '</div>'
  );
}

function renderNotifCardItem(n) {
  var cat = notifResolveCategory(n);
  var meta = notifCategoryMeta(cat);
  var cardCls = "notif-card" + (n.type === "warn" ? " warn-card" : "") + (!n.read ? " is-unread" : "");
  return (
    '<div class="' + cardCls + '" onclick="markOneNotifRead(\'' + esc(n.id) + '\')" style="cursor:pointer;' + (!n.read ? 'border-left:3.5px solid var(--primary);' : '') + '">' +
      '<div class="flex items-center justify-between gap-8 wrap" style="margin-bottom:6px;">' +
        '<div class="flex items-center gap-6">' +
          '<span class="chip ' + meta.chip + '" style="font-size:11px;padding:2px 8px;">' + meta.label + '</span>' +
          (!n.read ? '<span class="chip chip-dot chip-ok" style="font-size:10.5px;padding:1px 7px;">Mới</span>' : '') +
        '</div>' +
        '<span class="text-muted" style="font-size:11.5px;">' + esc(formatDateTime(n.at)) + '</span>' +
      '</div>' +
      '<div style="font-weight:700;font-size:13.5px;margin-bottom:4px;color:var(--text);">' + esc(n.title) + '</div>' +
      '<div style="font-size:13px;line-height:1.5;color:var(--text-secondary);">' + esc(n.body) + '</div>' +
    '</div>'
  );
}

function renderNotifDrawer() {
  var u = currentUser();
  var all = DB.notifications.filter(function (n) { return n.to === u.id; });
  var f = UI.notifFilter || "all";
  var unread = all.filter(function (n) { return !n.read; }).length;
  var list = all.filter(function (n) {
    if (f === "all") return true;
    if (f === "unread") return !n.read;
    return notifResolveCategory(n) === f;
  });
  return (
    '<div class="drawer-backdrop noprint" onclick="if(event.target===this)closeDrawer()">' +
      '<div class="drawer-panel" style="width:460px;max-width:94vw;">' +
        '<div class="flex justify-between items-center mb-12">' +
          '<h3 style="margin:0;display:flex;align-items:center;gap:8px;">' + ic("bell") + ' Thông báo (' + all.length + ')</h3>' +
          '<div class="flex items-center gap-6">' +
            '<button type="button" class="btn btn-ghost btn-sm" onclick="openNotificationsPage()">Toàn màn hình</button>' +
            '<button class="icon-btn" onclick="closeDrawer()">' + ic("x") + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="flex items-center justify-between gap-8 wrap mb-12">' +
          '<div class="kn-pill-tabs" style="flex-wrap:wrap;">' +
            '<button type="button" class="kn-pill-tab ' + (f === "all" ? "active" : "") + '" onclick="UI.notifFilter=\'all\';render()">Tất cả</button>' +
            '<button type="button" class="kn-pill-tab ' + (f === "class" ? "active" : "") + '" onclick="UI.notifFilter=\'class\';render()">Lớp học</button>' +
            '<button type="button" class="kn-pill-tab ' + (f === "schedule" ? "active" : "") + '" onclick="UI.notifFilter=\'schedule\';render()">Lịch học</button>' +
            '<button type="button" class="kn-pill-tab ' + (f === "retake" ? "active" : "") + '" onclick="UI.notifFilter=\'retake\';render()">Học lại</button>' +
          '</div>' +
          (unread > 0 ? '<button type="button" class="btn-link" style="font-size:12px;" onclick="markAllNotifsRead()">Đọc tất cả (' + unread + ')</button>' : '') +
        '</div>' +
        (list.length
          ? '<div style="display:flex;flex-direction:column;gap:10px;">' + list.map(renderNotifCardItem).join("") + '</div>'
          : '<div class="empty-state">Không có thông báo nào thuộc mục này.</div>') +
      '</div>' +
    '</div>'
  );
}

function renderNotificationsPage(u) {
  var all = DB.notifications.filter(function (n) { return n.to === u.id; });
  var f = UI.notifFilter || "all";
  var unread = all.filter(function (n) { return !n.read; }).length;
  var cClass = all.filter(function (n) { return notifResolveCategory(n) === "class"; }).length;
  var cSched = all.filter(function (n) { return notifResolveCategory(n) === "schedule"; }).length;
  var cRetake = all.filter(function (n) { return notifResolveCategory(n) === "retake"; }).length;
  var cAtt = all.filter(function (n) { return notifResolveCategory(n) === "attendance"; }).length;

  var list = all.filter(function (n) {
    if (f === "all") return true;
    if (f === "unread") return !n.read;
    return notifResolveCategory(n) === f;
  });

  return (
    '<div class="kicker">TRUNG TÂM THÔNG BÁO</div>' +
    '<div class="page-header">' +
      '<div><h1>Thông báo của bạn</h1><p>Theo dõi thông báo phân công lớp, điều chỉnh lịch học do ngày nghỉ chung/riêng, đợt đăng ký học lại và điểm danh.</p></div>' +
      (unread > 0
        ? '<button type="button" class="btn btn-white" onclick="markAllNotifsRead()">' + ic("check", "ic-sm") + ' Đánh dấu tất cả đã đọc (' + unread + ')</button>'
        : '') +
    '</div>' +
    '<div class="card-table-shell">' +
      '<div class="card-table-head" style="gap:10px;flex-wrap:wrap;">' +
        '<div class="kn-pill-tabs">' +
          '<button type="button" class="kn-pill-tab ' + (f === "all" ? "active" : "") + '" onclick="UI.notifFilter=\'all\';render()">Tất cả (' + all.length + ')</button>' +
          '<button type="button" class="kn-pill-tab ' + (f === "unread" ? "active" : "") + '" onclick="UI.notifFilter=\'unread\';render()">Chưa đọc (' + unread + ')</button>' +
          '<button type="button" class="kn-pill-tab ' + (f === "class" ? "active" : "") + '" onclick="UI.notifFilter=\'class\';render()">Lớp &amp; Phân công (' + cClass + ')</button>' +
          '<button type="button" class="kn-pill-tab ' + (f === "schedule" ? "active" : "") + '" onclick="UI.notifFilter=\'schedule\';render()">Lịch học &amp; Ngày nghỉ (' + cSched + ')</button>' +
          '<button type="button" class="kn-pill-tab ' + (f === "retake" ? "active" : "") + '" onclick="UI.notifFilter=\'retake\';render()">Học lại (' + cRetake + ')</button>' +
          '<button type="button" class="kn-pill-tab ' + (f === "attendance" ? "active" : "") + '" onclick="UI.notifFilter=\'attendance\';render()">Điểm danh &amp; Khác (' + cAtt + ')</button>' +
        '</div>' +
      '</div>' +
      '<div style="padding:18px 20px;">' +
        (list.length
          ? '<div style="display:flex;flex-direction:column;gap:12px;">' + list.map(renderNotifCardItem).join("") + '</div>'
          : '<div class="empty-state">Không có thông báo nào trong nhóm đã chọn.</div>') +
      '</div>' +
    '</div>'
  );
}

/* ==================== User Management (Giáo vụ trưởng & Giáo vụ: Xem, Tìm kiếm, Thêm, Xóa) ==================== */
function usrCanManageUsers(u) {
  return !!u && (u.role === "gvt" || u.role === "gvu");
}

function usrCanDeleteTarget(actor, target) {
  if (!actor || !target || actor.id === target.id || target.role === "system") return false;
  if (actor.role === "gvt") return target.role !== "coo";
  if (actor.role === "gvu") return target.role === "hv";
  return false;
}

function usrResolveMaxCourse(u) {
  if (!u) return { maxName: "", maxIdx: -1 };
  if (u.maxCourse) {
    var i = SKILLUP_COURSES.indexOf(u.maxCourse);
    if (i !== -1) return { maxName: u.maxCourse, maxIdx: i };
  }
  var best = -1;
  (u.courses || []).forEach(function (cn) {
    var idx = SKILLUP_COURSES.indexOf(cn);
    if (idx > best) best = idx;
  });
  return best !== -1 ? { maxName: SKILLUP_COURSES[best], maxIdx: best } : { maxName: "", maxIdx: -1 };
}

function usrRenderCourseCell(x) {
  if (x && x.role === "hv" && (x.parentName || x.parentEmail)) {
    return (
      '<div>' +
        '<span class="chip chip-warn">PH: ' + esc(x.parentName || "Phụ huynh") + '</span>' +
        (x.parentEmail ? '<div class="text-muted" style="font-size:11px;margin-top:3px;">' + esc(x.parentEmail) + '</div>' : '') +
      '</div>'
    );
  }
  var info = usrResolveMaxCourse(x);
  if (info.maxIdx === -1) return '<span class="text-muted">—</span>';
  var total = SKILLUP_COURSES.length;
  var sub = info.maxIdx === 0
    ? ""
    : info.maxIdx >= total - 1
      ? ('Tất cả ' + total + ' khóa (Khóa 1 → ' + total + ')')
      : ('Dạy từ Khóa 1 → Khóa ' + (info.maxIdx + 1));
  return (
    '<div>' +
      '<span class="chip ' + (info.maxIdx >= total - 1 ? "chip-ok" : "chip-muted") + '">' + esc(info.maxName) + '</span>' +
      (sub ? '<div class="text-muted" style="font-size:11px;margin-top:3px;">' + esc(sub) + '</div>' : '') +
    '</div>'
  );
}

function usrExpandCoursesUpTo(maxCourseName) {
  var idx = SKILLUP_COURSES.indexOf(maxCourseName);
  if (idx === -1) return maxCourseName ? [maxCourseName] : [];
  return SKILLUP_COURSES.slice(0, idx + 1);
}

function usrSelectMaxCourse(courseName) {
  usrSyncDraft();
  UI.userMgmt.draft.maxCourse = courseName;
  UI.userMgmt.draft.courses = usrExpandCoursesUpTo(courseName);
  clearFieldError("usr-courses");
  render();
}

function usrNextIdForRole(roleKey) {
  var prefix = roleKey === "gvt" ? "GVT" : roleKey === "gvu" ? "GVU" : roleKey === "hv" ? "HV" : "GV";
  var maxN = 0;
  (DB.users || []).forEach(function (x) {
    if (x.id && x.id.indexOf(prefix) === 0) {
      var n = parseInt(x.id.slice(prefix.length), 10);
      if (!isNaN(n) && n > maxN) maxN = n;
    }
  });
  return prefix + String(maxN + 1).padStart(3, "0");
}

function usrOpenCreate(presetRole) {
  var u = currentUser();
  var defaultRole = presetRole || (u && u.role === "gvu" ? "hv" : "gvu");
  if (u && u.role === "gvu" && defaultRole !== "hv") {
    defaultRole = "hv";
  }
  UI.nav = "users";
  UI.userMgmt.mode = "create";
  UI.userMgmt.draft = {
    role: defaultRole,
    staffSubRole: "gv",
    name: "",
    email: "",
    phone: "",
    address: "",
    dob: "",
    gender: "",
    maxCourse: "",
    courses: []
  };
  render();
}

function usrOpenDetailModal(userId) {
  var target = getUser(userId);
  if (!target) return;
  UI.nav = "users";
  UI.modal = null;
  UI.userMgmt.selectedId = target.id;
  UI.userMgmt.mode = "detail";
  render();
}

function usrOpenEditModal(userId) {
  var actor = currentUser();
  var target = getUser(userId);
  if (!actor || !target) return;
  UI.nav = "users";
  UI.modal = null;
  UI.userMgmt.selectedId = target.id;
  UI.userMgmt.mode = "edit";
  render();
}

function usrSaveEditModal(e, userId) {
  if (e) e.preventDefault();
  clearFormMsg();
  var target = getUser(userId);
  if (!target) return;
  var name = ($("uedit-name").value || "").trim();
  var email = ($("uedit-email").value || "").trim().toLowerCase();
  var phone = ($("uedit-phone").value || "").trim();
  var dob = ($("uedit-dob") && $("uedit-dob").value || "").trim();
  var address = ($("uedit-address").value || "").trim();
  var hasErr = false;

  if (!name) {
    setFieldError("uedit-name", "Trường này là bắt buộc");
    hasErr = true;
  } else {
    clearFieldError("uedit-name");
  }

  if (!email) {
    setFieldError("uedit-email", "Trường này là bắt buộc");
    hasErr = true;
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    setFieldError("uedit-email", "Định dạng email không hợp lệ");
    hasErr = true;
  } else {
    var dup = (DB.users || []).find(function (u) {
      return u.id !== target.id && u.role !== "system" && u.status !== "inactive" && u.status !== "deleted" && (u.email || "").toLowerCase() === email;
    });
    if (dup) {
      setFieldError("uedit-email", "Email này đã tồn tại trên một tài khoản đang hoạt động khác");
      hasErr = true;
    } else {
      clearFieldError("uedit-email");
    }
  }

  if (!phone) {
    setFieldError("uedit-phone", "Trường này là bắt buộc");
    hasErr = true;
  } else if (!/^(0|\+84)[0-9]{8,10}$/.test(phone.replace(/\s+/g, ""))) {
    setFieldError("uedit-phone", "Số điện thoại không đúng định dạng (VD: 0912345678)");
    hasErr = true;
  } else {
    clearFieldError("uedit-phone");
  }

  var pName = "";
  var pEmail = "";
  if (target.role === "hv") {
    pName = ($("uedit-pname") && $("uedit-pname").value || "").trim();
    pEmail = ($("uedit-pemail") && $("uedit-pemail").value || "").trim().toLowerCase();
    var age = typeof profCalcAge === "function" ? profCalcAge(dob || target.dob) : 18;
    if (age < 16 && !pName) {
      setFieldError("uedit-pname", "Trường này là bắt buộc (học viên dưới 16 tuổi)");
      hasErr = true;
    } else {
      clearFieldError("uedit-pname");
    }
    if (age < 16 && !pEmail) {
      setFieldError("uedit-pemail", "Trường này là bắt buộc (học viên dưới 16 tuổi)");
      hasErr = true;
    } else if (pEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(pEmail)) {
      setFieldError("uedit-pemail", "Email phụ huynh không đúng định dạng");
      hasErr = true;
    } else {
      clearFieldError("uedit-pemail");
    }
  }

  if (hasErr) return;

  var actor = currentUser();
  var oldEmail = target.email || "";
  var oldParentEmail = target.parentEmail || "";
  var changes = [];
  if (name !== (target.name || "")) changes.push({ field: "Họ và tên", oldVal: target.name || "—", newVal: name });
  if (email !== oldEmail.toLowerCase()) changes.push({ field: "Email", oldVal: oldEmail || "—", newVal: email });
  if (phone !== (target.phone || "")) changes.push({ field: "Số điện thoại", oldVal: target.phone || "—", newVal: phone });
  if (dob && dob !== (target.dob || "")) changes.push({ field: "Ngày sinh", oldVal: target.dob || "—", newVal: dob });
  if (address !== (target.address || "")) changes.push({ field: "Địa chỉ", oldVal: target.address || "—", newVal: address });
  var gender = ($("uedit-gender") && $("uedit-gender").value || "").trim();
  if ($("uedit-gender") && gender !== (target.gender || "")) changes.push({ field: "Giới tính", oldVal: target.gender || "—", newVal: gender || "—" });

  if (target.role === "hv") {
    if (pName !== (target.parentName || "")) changes.push({ field: "Họ tên phụ huynh", oldVal: target.parentName || "—", newVal: pName || "—" });
    if (pEmail !== oldParentEmail.toLowerCase()) changes.push({ field: "Email phụ huynh", oldVal: oldParentEmail || "—", newVal: pEmail || "—" });
  }

  var newMaxCourse = "";
  if (isStaffRole(target.role) && $("uedit-maxcourse")) {
    newMaxCourse = $("uedit-maxcourse").value;
    var oldMc = usrResolveMaxCourse(target).maxName;
    if (newMaxCourse && newMaxCourse !== oldMc) {
      changes.push({ field: "Khóa học phụ trách", oldVal: oldMc || "—", newVal: newMaxCourse });
    }
  }

  if (changes.length === 0) {
    UI.userMgmt.mode = "detail";
    UI.modal = null;
    render();
    toast("Không có thông tin nào thay đổi.");
    return;
  }

  target.name = name;
  target.email = email;
  target.phone = phone;
  if (dob) target.dob = dob;
  target.address = address;
  if ($("uedit-gender")) target.gender = gender;
  if (target.role === "hv") {
    target.parentName = pName;
    target.parentEmail = pEmail;
  }
  if (newMaxCourse) {
    target.maxCourse = newMaxCourse;
    target.courses = usrExpandCoursesUpTo(newMaxCourse);
  }

  var emailList = [];
  if (email !== oldEmail.toLowerCase() && oldEmail) emailList.push(oldEmail + " (email cũ)");
  if (email) emailList.push(email);
  if (target.role === "hv") {
    if (pEmail !== oldParentEmail.toLowerCase() && oldParentEmail) emailList.push(oldParentEmail + " (email PH cũ)");
    if (pEmail) emailList.push(pEmail + " (phụ huynh)");
  }

  DB.profileAuditLogs = DB.profileAuditLogs || [];
  DB.profileAuditLogs.unshift({
    id: "PLOG-" + String(DB.profileAuditLogs.length + 1).padStart(3, "0"),
    userId: target.id,
    actorId: actor ? actor.id : "GVT001",
    at: Date.now(),
    parentConfirmed: false,
    parentEmail: target.parentEmail || "",
    notifiedEmail: emailList.join(", "),
    changes: changes
  });

  var fieldSummary = changes.map(function (c) { return c.field; }).join(", ");
  var actorLabel = actor ? ((ROLE_SHORT[actor.role] || "") + " " + actor.name) : "Giáo vụ trưởng";
  pushNotification(
    target.id,
    "Thông tin tài khoản đã được cập nhật",
    actorLabel + " vừa cập nhật thông tin hồ sơ của bạn (" + fieldSummary + "). Email xác nhận đã được gửi tới hộp thư liên kết.",
    "info"
  );

  saveDB(DB);
  UI.userMgmt.selectedId = target.id;
  UI.userMgmt.mode = "detail";
  usrOpenEditSuccessModal(target, actorLabel, changes, emailList);
}

function usrOpenEditSuccessModal(target, actorLabel, changes, emailList) {
  var listHtml = (changes || []).map(function (c) {
    return '<li><b>' + esc(c.field) + ':</b> ' + esc(c.oldVal) + ' → <b>' + esc(c.newVal) + '</b></li>';
  }).join("");
  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="popup-alert-box" style="max-width:480px;text-align:left;">' +
        '<button type="button" class="popup-close-x" onclick="closeModal()" aria-label="Đóng">' + ic("x") + '</button>' +
        '<div class="popup-icon-circle ok">' + ic("check", "ic-lg") + '</div>' +
        '<h3 style="text-align:center;">Cập nhật người dùng thành công</h3>' +
        '<p style="text-align:center;margin-bottom:14px;">Đã lưu thay đổi cho tài khoản <b>' + esc(target.name) + ' (' + esc(target.id) + ')</b>, ghi nhật ký chỉnh sửa và gửi thông báo.</p>' +
        '<div class="kn-side-card" style="margin-bottom:14px;padding:12px 14px;">' +
          '<div style="font-size:12px;font-weight:700;margin-bottom:6px;">Chi tiết thay đổi:</div>' +
          '<ul style="margin:0 0 10px 18px;padding:0;font-size:12.5px;line-height:1.6;">' + listHtml + '</ul>' +
          '<div class="text-muted" style="font-size:12px;">• Đã gửi <b>thông báo trong hệ thống</b> tới <b>' + esc(target.id) + '</b></div>' +
          '<div class="text-muted" style="font-size:12px;margin-top:3px;">• Đã gửi <b>email thông báo</b> tới: <b>' + esc((emailList || []).join(", ")) + '</b></div>' +
        '</div>' +
        '<div class="popup-alert-actions">' +
          '<button type="button" class="btn btn-primary" style="min-width:160px;" onclick="closeModal()">Đóng</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  render();
}

function usrGetBlockingActiveClasses(target) {
  if (!target) return [];
  if (isStaffRole(target.role)) {
    return (DB.classes || []).filter(function (c) {
      return !c.ended && (c.staff || []).indexOf(target.id) >= 0;
    });
  }
  if (target.role === "hv") {
    return (DB.classes || []).filter(function (c) {
      return !c.ended && (c.students || []).some(function (s) {
        return s.id === target.id && !s.droppedAt;
      });
    });
  }
  return [];
}

function usrConfirmDeleteModal(userId) {
  var actor = currentUser();
  var target = getUser(userId);
  if (!target || !usrCanDeleteTarget(actor, target)) return;

  var blockingClasses = usrGetBlockingActiveClasses(target);
  if (blockingClasses.length > 0) {
    var isStaff = isStaffRole(target.role);
    var reasonText = isStaff
      ? 'Tài khoản <b>' + esc(target.name) + ' (' + esc(target.id) + ')</b> · <b>' + esc(ROLE_SHORT[target.role]) + '</b> hiện đang phụ trách <b>' + blockingClasses.length + ' lớp học đang diễn ra</b>. Vui lòng bàn giao hoặc thay đổi nhân sự phụ trách các lớp dưới đây trước khi xóa tài khoản.'
      : 'Tài khoản <b>' + esc(target.name) + ' (' + esc(target.id) + ')</b> · <b>' + esc(ROLE_SHORT[target.role]) + '</b> hiện đang theo học <b>' + blockingClasses.length + ' lớp học đang diễn ra</b>. Vui lòng hoàn tất khóa học hoặc cập nhật trạng thái ngừng học trước khi xóa tài khoản.';

    var clsItemsHtml = blockingClasses.map(function (c) {
      var isSoleStaff = isStaff && (c.staff || []).length <= 1;
      return (
        '<div class="usr-block-cls-item">' +
          '<div class="usr-block-cls-main">' +
            '<div class="usr-block-cls-title">' + esc(c.name) + '</div>' +
            '<div class="usr-block-cls-meta">' + esc(c.id) + ' · ' + esc(c.level || "") + (c.schedule ? ' · ' + esc(c.schedule) : '') + '</div>' +
          '</div>' +
          '<span class="chip ' + (isSoleStaff ? 'chip-warn' : 'chip-ok') + '">' + (isSoleStaff ? 'Phụ trách duy nhất' : 'Đang diễn ra') + '</span>' +
        '</div>'
      );
    }).join("");

    UI.modal =
      '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
        '<div class="popup-alert-box" style="max-width:480px;">' +
          '<button type="button" class="popup-close-x" onclick="closeModal()" aria-label="Đóng">' + ic("x") + '</button>' +
          '<div class="popup-icon-circle warn">' + ic("alert", "ic-lg") + '</div>' +
          '<h3>Không thể xóa người dùng</h3>' +
          '<p>' + reasonText + '</p>' +
          '<div class="usr-block-cls-list">' + clsItemsHtml + '</div>' +
          '<div class="popup-alert-actions">' +
            '<button type="button" class="btn btn-primary" style="min-width:140px;" onclick="closeModal()">Đã hiểu</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    render();
    return;
  }

  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="popup-alert-box" style="max-width:440px;">' +
        '<button type="button" class="popup-close-x" onclick="closeModal()" aria-label="Đóng">' + ic("x") + '</button>' +
        '<div class="popup-icon-circle">' + ic("trash", "ic-lg") + '</div>' +
        '<h3>Xác nhận xóa người dùng</h3>' +
        '<p>Bạn có chắc chắn muốn xóa tài khoản <b>' + esc(target.name) + ' (' + esc(target.id) + ')</b> · <b>' + esc(ROLE_SHORT[target.role]) + '</b>? Tài khoản sẽ bị thu hồi quyền truy cập ngay lập tức, đồng thời toàn bộ dữ liệu lịch sử trước đó vẫn được bảo toàn để đối soát.</p>' +
        '<div class="popup-alert-actions">' +
          '<button type="button" class="btn btn-ghost" onclick="closeModal()">Hủy bỏ</button>' +
          '<button type="button" class="btn btn-danger" onclick="usrDoDelete(\'' + esc(target.id) + '\')">' + ic("trash", "ic-sm") + ' Xác nhận xóa</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  render();
}

function usrDoDelete(userId) {
  var actor = currentUser();
  var target = getUser(userId);
  if (!target || !usrCanDeleteTarget(actor, target)) return;
  if (usrGetBlockingActiveClasses(target).length > 0) {
    usrConfirmDeleteModal(userId);
    return;
  }

  target.status = "deleted";
  target.deletedAt = Date.now();
  target.deletedBy = actor.id;
  DB.profileAuditLogs = DB.profileAuditLogs || [];
  DB.profileAuditLogs.unshift({
    id: "PLOG-" + String(Date.now()).slice(-6),
    userId: target.id,
    actorId: actor.id,
    verifiedByParent: false,
    at: Date.now(),
    changes: [{ field: "Trạng thái tài khoản", oldVal: "Đang hoạt động", newVal: "Đã xóa (bảo toàn lịch sử)" }],
    notifiedEmails: target.email ? [target.email] : []
  });
  saveDB(DB);
  UI.modal = null;
  UI.userMgmt.mode = "list";
  UI.userMgmt.selectedId = null;
  toast("Đã xóa tài khoản " + target.name + " (" + target.id + "). Quyền truy cập đã thu hồi và dữ liệu lịch sử vẫn được bảo toàn.");
  render();
}

function usrBackToList() {
  UI.userMgmt.mode = "list";
  render();
}

function usrSyncDraft() {
  var d = UI.userMgmt.draft;
  if ($("usr-name")) d.name = $("usr-name").value;
  if ($("usr-email")) d.email = $("usr-email").value;
  if ($("usr-phone")) d.phone = $("usr-phone").value;
  if ($("usr-address")) d.address = $("usr-address").value;
  if ($("usr-dob")) d.dob = $("usr-dob").value;
  if ($("usr-gender")) d.gender = $("usr-gender").value;
  if ($("usr-subrole")) d.staffSubRole = $("usr-subrole").value;
}

function usrSelectRole(roleKey) {
  usrSyncDraft();
  UI.userMgmt.draft.role = roleKey;
  render();
}

function usrToggleCourse(courseName) {
  usrSyncDraft();
  var list = UI.userMgmt.draft.courses || [];
  var idx = list.indexOf(courseName);
  if (idx === -1) list.push(courseName);
  else list.splice(idx, 1);
  UI.userMgmt.draft.courses = list;
  render();
}

function usrRoleChip(role) {
  if (role === "gvt") return '<span class="chip chip-pr">Giáo vụ trưởng</span>';
  if (role === "gvu") return '<span class="chip chip-ok">Giáo vụ</span>';
  if (role === "gv" || role === "tg") return '<span class="chip chip-warn">Nhân sự lớp</span>';
  if (role === "coo") return '<span class="chip chip-pr">COO</span>';
  return '<span class="chip chip-muted">Học viên</span>';
}

function usrSubmitCreate(e) {
  if (e) e.preventDefault();
  usrSyncDraft();
  clearFormMsg();

  var d = UI.userMgmt.draft;
  var name = (d.name || "").trim();
  var email = (d.email || "").trim().toLowerCase();
  var phone = (d.phone || "").trim();
  var hasErr = false;

  if (!name) {
    setFieldError("usr-name", "Trường này là bắt buộc");
    hasErr = true;
  } else {
    clearFieldError("usr-name");
  }

  var emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email) {
    setFieldError("usr-email", "Trường này là bắt buộc");
    hasErr = true;
  } else if (!emailRe.test(email)) {
    setFieldError("usr-email", "Email không đúng định dạng (VD: ten@skillup.edu.vn)");
    hasErr = true;
  } else {
    var activeDup = (DB.users || []).find(function (u) {
      return u.role !== "system" &&
        (u.email || "").toLowerCase() === email &&
        u.status !== "inactive" &&
        u.status !== "deleted";
    });
    if (activeDup) {
      setFieldError("usr-email", "Email này đã tồn tại và đang hoạt động trên hệ thống");
      hasErr = true;
    } else {
      clearFieldError("usr-email");
    }
  }

  if (!phone) {
    setFieldError("usr-phone", "Trường này là bắt buộc");
    hasErr = true;
  } else if (!/^0\d{9,10}$/.test(phone)) {
    setFieldError("usr-phone", "Số điện thoại không hợp lệ (gồm 10–11 chữ số, bắt đầu bằng 0)");
    hasErr = true;
  } else {
    clearFieldError("usr-phone");
  }

  if (d.role === "staff") {
    if (!d.maxCourse && (!d.courses || !d.courses.length)) {
      setFieldError("usr-courses", "Vui lòng chọn khóa học phụ trách cao nhất");
      hasErr = true;
    } else {
      clearFieldError("usr-courses");
    }
  }

  if (hasErr) {
    setFormMsg("Thông tin người dùng chưa hợp lệ hoặc còn thiếu trường bắt buộc. Vui lòng kiểm tra và nhập lại.", "er");
    return;
  }

  var actualRole = d.role === "staff" ? "gv" : d.role;
  var newId = usrNextIdForRole(d.role);
  var expandedCourses = d.role === "staff" ? (d.maxCourse ? usrExpandCoursesUpTo(d.maxCourse) : d.courses.slice()) : [];
  var newUser = {
    id: newId,
    name: name,
    email: email,
    phone: phone,
    address: (d.address || "").trim(),
    dob: (d.dob || "").trim(),
    gender: (d.gender || "").trim(),
    pass: typeof genTempPassword === "function" ? genTempPassword() : "Sk84@9Km",
    mustChangePass: true,
    role: actualRole,
    status: "active",
    maxCourse: d.role === "staff" ? (d.maxCourse || expandedCourses[expandedCourses.length - 1] || "") : "",
    courses: expandedCourses
  };

  DB.users.unshift(newUser);
  saveDB(DB);

  var roleDisplay = d.role === "gvt"
    ? "Giáo vụ trưởng"
    : d.role === "gvu"
      ? "Giáo vụ"
      : d.role === "hv"
        ? "Học viên"
        : "Nhân sự lớp";

  UI.userMgmt.mode = "list";
  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="popup-alert-box" style="max-width:440px;">' +
        '<button type="button" class="popup-close-x" onclick="closeModal()" aria-label="Đóng">' + ic("x") + '</button>' +
        '<div class="popup-icon-circle ok">' + ic("check", "ic-lg") + '</div>' +
        '<h3>Thêm người dùng thành công</h3>' +
        '<p>Đã tạo tài khoản <b>' + esc(newId) + '</b> cho <b>' + esc(name) + '</b> với vai trò <b>' + esc(roleDisplay) + '</b>, gán quyền truy cập tương ứng và gửi email thông báo tài khoản tới <b>' + esc(email) + '</b>.</p>' +
        '<div class="popup-alert-actions">' +
          '<button type="button" class="btn btn-primary" style="min-width:170px;" onclick="closeModal()">Về danh sách người dùng</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  render();
}

function usrOpenAuditLogsModal() {
  UI.nav = "users";
  UI.modal = null;
  UI.userMgmt.mode = "audit";
  render();
}

function renderUserDetailPage(actor) {
  var target = getUser(UI.userMgmt.selectedId);
  if (!target) return renderUserListView(actor);
  var relatedClasses = [];
  if (isStaffRole(target.role)) {
    relatedClasses = DB.classes.filter(function (c) { return c.staff.indexOf(target.id) !== -1; });
  } else if (target.role === "hv") {
    relatedClasses = DB.classes.filter(function (c) { return c.students.some(function (st) { return st.id === target.id; }); });
  }
  var canEdit = actor.role === "gvt" || (actor.role === "gvu" && target.role === "hv");
  var canDel = usrCanDeleteTarget(actor, target);
  var age = target.dob && typeof profCalcAge === "function" ? profCalcAge(target.dob) : null;
  var hasParent = target.role === "hv" && (target.parentName || target.parentEmail);
  var userLogs = (DB.profileAuditLogs || []).filter(function (l) { return l.userId === target.id; });
  var maxCourseInfo = isStaffRole(target.role) ? usrResolveMaxCourse(target) : { maxIdx: -1 };

  var logsHtml = userLogs.length
    ? '<div class="prof-timeline">' + userLogs.map(function (l) {
        var act = getUser(l.actorId);
        var isAdm = act && act.id !== target.id;
        return (
          '<div class="prof-tl-item ' + (isAdm ? "is-admin" : "") + '">' +
            '<div class="audit-head">' +
              '<div><b>' + esc(act ? act.name : l.actorId) + '</b> <span class="text-muted">(' + esc(l.actorId) + ') · ' + esc(formatDateTime(l.at)) + '</span></div>' +
              (isAdm
                ? '<span class="chip chip-warn">' + esc(ROLE_SHORT[act.role] || "Quản trị") + ' cập nhật</span>'
                : l.parentConfirmed
                  ? '<span class="chip chip-ok">' + ic("shield", "ic-sm") + ' Phụ huynh xác nhận mã</span>'
                  : '<span class="chip chip-muted">Tự cập nhật</span>') +
            '</div>' +
            '<div class="prof-log-changes mt-8">' +
              (l.changes || []).map(function (c) {
                return '<div class="flex items-center gap-6 wrap"><b style="font-size:12.5px;">' + esc(c.field) + ':</b> <span class="diff-pill-old">' + esc(c.oldVal) + '</span> ' + ic("arrowRight", "ic-sm") + ' <span class="diff-pill-new">' + esc(c.newVal) + '</span></div>';
              }).join("") +
            '</div>' +
            (l.notifiedEmail ? '<div class="audit-meta mt-8">Email thông báo: ' + esc(l.notifiedEmail) + '</div>' : '') +
          '</div>'
        );
      }).join("") + '</div>'
    : '<div class="empty-state" style="padding:20px;">Chưa có lịch sử chỉnh sửa nào cho tài khoản này.</div>';

  return (
    '<div class="flex items-center justify-between gap-12 wrap mb-12">' +
      '<button type="button" class="btn btn-ghost btn-sm" onclick="usrBackToList()">' + ic("arrowLeft", "ic-sm") + ' Quay lại danh sách người dùng</button>' +
      '<div class="flex items-center gap-8">' +
        (canEdit ? '<button type="button" class="btn btn-primary btn-sm" onclick="usrOpenEditModal(\'' + esc(target.id) + '\')">' + ic("edit", "ic-sm") + ' Chỉnh sửa thông tin</button>' : '') +
        (canDel ? '<button type="button" class="btn btn-danger-soft btn-sm" onclick="usrConfirmDeleteModal(\'' + esc(target.id) + '\')">' + ic("trash", "ic-sm") + ' Xóa người dùng</button>' : '') +
      '</div>' +
    '</div>' +
    '<div class="kicker">QUẢN LÝ NGƯỜI DÙNG / CHI TIẾT HỒ SƠ</div>' +
    '<div class="page-header"><div><h1>' + esc(target.name) + '</h1><p>Hồ sơ chi tiết và lịch sử thay đổi tài khoản trên hệ thống SkillUp Academy.</p></div></div>' +
    '<div class="prof-grid">' +
      '<div class="flex" style="flex-direction:column;gap:14px;">' +
        '<div class="card prof-summary-card" style="margin-bottom:0;">' +
          '<div class="prof-hero-strip"></div>' +
          '<div class="prof-summary-body">' +
            '<div class="prof-avatar-lg">' + esc(initials(target.name)) + '</div>' +
            '<h3 class="prof-name">' + esc(target.name) + '</h3>' +
            '<div class="flex justify-center mt-8"><span class="kn-code-id">' + esc(target.id) + '</span></div>' +
            '<div class="flex justify-center gap-6 wrap mt-12">' +
              usrRoleChip(target.role) +
              (target.status === "inactive" ? '<span class="chip chip-muted">Ngừng hoạt động</span>' : '<span class="chip chip-dot chip-ok">Đang hoạt động</span>') +
              (age != null && target.role === "hv" ? '<span class="chip ' + (age < 16 ? "chip-warn" : "chip-neu") + '">' + age + ' tuổi</span>' : '') +
            '</div>' +
          '</div>' +
        '</div>' +
        (relatedClasses.length
          ? '<div class="card" style="margin-bottom:0;">' +
              '<div class="card-header"><h3 class="card-title">' + ic("book", "ic-sm") + ' ' + (isStaffRole(target.role) ? "Lớp đang phụ trách" : "Lớp học tham gia") + ' (' + relatedClasses.length + ')</h3></div>' +
              '<div class="flex" style="flex-direction:column;gap:8px;">' +
                relatedClasses.map(function (c) {
                  return '<div class="prof-ro-row"><div><b>' + esc(c.name) + '</b><div class="text-muted" style="font-size:11.5px;">' + esc(c.level) + ' · ' + esc(c.schedule) + '</div></div>' + (c.ended ? '<span class="chip chip-muted">Đã kết thúc</span>' : '<span class="chip chip-ok">Đang học</span>') + '</div>';
                }).join("") +
              '</div>' +
            '</div>'
          : '') +
      '</div>' +
      '<div class="flex" style="flex-direction:column;gap:14px;">' +
        '<div class="card" style="margin-bottom:0;">' +
          '<div class="card-header"><h3 class="card-title">' + ic("user", "ic-sm") + ' Thông tin hồ sơ chi tiết</h3></div>' +
          '<div class="prof-info-grid-3">' +
            '<div class="prof-info-item"><span>Họ và tên</span><b>' + esc(target.name) + '</b></div>' +
            '<div class="prof-info-item"><span>Địa chỉ Email</span><b>' + esc(target.email || "—") + '</b></div>' +
            '<div class="prof-info-item"><span>Số điện thoại</span><b>' + esc(target.phone || "—") + '</b></div>' +
            '<div class="prof-info-item"><span>Ngày sinh</span><b>' + esc(target.dob && typeof profFormatDob === "function" ? profFormatDob(target.dob) : (target.dob || "—")) + '</b></div>' +
            '<div class="prof-info-item"><span>Giới tính</span><b>' + esc(target.gender || "—") + '</b></div>' +
            '<div class="prof-info-item"><span>Địa chỉ thường trú</span><b>' + esc(target.address || "—") + '</b></div>' +
          '</div>' +
          (hasParent
            ? '<div class="prof-parent-box mt-12">' +
                '<div class="prof-parent-title">' + ic("users", "ic-sm") + ' <b>Thông tin phụ huynh bảo hộ</b></div>' +
                '<div class="prof-info-grid mt-8">' +
                  '<div class="prof-info-item"><span>Họ tên phụ huynh</span><b>' + esc(target.parentName || "—") + '</b></div>' +
                  '<div class="prof-info-item"><span>Email phụ huynh</span><b>' + esc(target.parentEmail || "—") + '</b></div>' +
                '</div>' +
              '</div>'
            : '') +
          (isStaffRole(target.role) && maxCourseInfo.maxIdx !== -1
            ? '<div class="alert alert-ok mt-12">' + ic("book") + '<div><b>Khóa học phụ trách cao nhất:</b> ' + esc(maxCourseInfo.maxName) + '<div class="text-muted" style="margin-top:2px;">Phạm vi giảng dạy tự động: ' + esc(usrExpandCoursesUpTo(maxCourseInfo.maxName).join(" · ")) + '</div></div></div>'
            : '') +
        '</div>' +
        '<div class="card" style="margin-bottom:0;">' +
          '<div class="card-header"><h3 class="card-title">' + ic("history", "ic-sm") + ' Lịch sử chỉnh sửa hồ sơ (' + userLogs.length + ')</h3></div>' +
          logsHtml +
        '</div>' +
      '</div>' +
    '</div>'
  );
}

function renderUserEditPage(actor) {
  var target = getUser(UI.userMgmt.selectedId);
  if (!target) return renderUserListView(actor);
  var isStaff = isStaffRole(target.role);
  var isHv = target.role === "hv";
  var maxInfo = usrResolveMaxCourse(target);

  return (
    '<div class="mb-8"><button type="button" class="btn btn-ghost btn-sm" onclick="usrOpenDetailModal(\'' + esc(target.id) + '\')">' + ic("arrowLeft", "ic-sm") + ' Quay lại chi tiết người dùng</button></div>' +
    '<div class="kicker">QUẢN LÝ NGƯỜI DÙNG / CHỈNH SỬA HỒ SƠ</div>' +
    '<div class="page-header" style="margin-bottom:12px;"><div><h1>Chỉnh sửa: ' + esc(target.name) + '</h1><p>Mã tài khoản <b>' + esc(target.id) + '</b> · ' + esc(ROLE_LABELS[target.role] || target.role) + '</p></div></div>' +
    '<div class="kn-workspace-grid usr-edit-grid">' +
      '<form class="card usr-edit-form" onsubmit="usrSaveEditModal(event,\'' + esc(target.id) + '\')" novalidate>' +
        '<div class="card-header"><h3 class="card-title">Thông tin hồ sơ người dùng</h3></div>' +
        '<div class="kn-form-row-2">' +
          '<div><label class="field-label" style="margin-top:0;">Họ và tên <span style="color:var(--danger)">*</span></label><input id="uedit-name" class="input" value="' + esc(target.name || "") + '" oninput="clearFieldError(\'uedit-name\')"><div id="uedit-name-err" class="field-error"></div></div>' +
          '<div><label class="field-label" style="margin-top:0;">Địa chỉ Email <span style="color:var(--danger)">*</span></label><input id="uedit-email" class="input" type="email" value="' + esc(target.email || "") + '" oninput="clearFieldError(\'uedit-email\')"><div id="uedit-email-err" class="field-error"></div></div>' +
        '</div>' +
        '<div class="kn-form-row-2 mt-8">' +
          '<div><label class="field-label" style="margin-top:0;">Số điện thoại <span style="color:var(--danger)">*</span></label><input id="uedit-phone" class="input" value="' + esc(target.phone || "") + '" oninput="clearFieldError(\'uedit-phone\')"><div id="uedit-phone-err" class="field-error"></div></div>' +
          '<div><label class="field-label" style="margin-top:0;">Ngày sinh</label><input id="uedit-dob" class="input" type="date" value="' + esc(target.dob || "") + '"></div>' +
        '</div>' +
        '<div class="kn-form-row-2 mt-8">' +
          '<div><label class="field-label" style="margin-top:0;">Địa chỉ thường trú</label><input id="uedit-address" class="input" value="' + esc(target.address || "") + '"></div>' +
          '<div><label class="field-label" style="margin-top:0;">Giới tính</label><select id="uedit-gender" class="input"><option value=""' + (!target.gender ? " selected" : "") + '>-- Chọn giới tính --</option><option value="Nam"' + (target.gender === "Nam" ? " selected" : "") + '>Nam</option><option value="Nữ"' + (target.gender === "Nữ" ? " selected" : "") + '>Nữ</option><option value="Khác"' + (target.gender === "Khác" ? " selected" : "") + '>Khác</option></select></div>' +
        '</div>' +
        (isHv
          ? '<div class="prof-parent-box mt-12">' +
              '<div class="prof-parent-title">' + ic("users", "ic-sm") + ' <b>Thông tin phụ huynh (bắt buộc với học viên dưới 16 tuổi)</b></div>' +
              '<div class="kn-form-row-2 mt-8">' +
                '<div><label class="field-label" style="margin-top:0;">Họ tên phụ huynh</label><input id="uedit-pname" class="input" placeholder="VD: Trần Quốc Tuấn" value="' + esc(target.parentName || "") + '" oninput="clearFieldError(\'uedit-pname\')"><div id="uedit-pname-err" class="field-error"></div></div>' +
                '<div><label class="field-label" style="margin-top:0;">Email phụ huynh</label><input id="uedit-pemail" class="input" type="email" placeholder="VD: tuan.tq@gmail.com" value="' + esc(target.parentEmail || "") + '" oninput="clearFieldError(\'uedit-pemail\')"><div id="uedit-pemail-err" class="field-error"></div></div>' +
              '</div>' +
            '</div>'
          : '') +
        (isStaff
          ? '<div class="mt-8">' +
              '<label class="field-label" style="margin-top:0;">Khóa học phụ trách cao nhất</label>' +
              '<select id="uedit-maxcourse" class="input">' +
                SKILLUP_COURSES.map(function (cn) {
                  return '<option value="' + esc(cn) + '"' + (maxInfo.maxName === cn ? " selected" : "") + '>' + esc(cn) + '</option>';
                }).join("") +
              '</select>' +
              '<div class="text-muted" style="font-size:11.5px;margin-top:4px;">Hệ thống tự động cập nhật quyền giảng dạy cho khóa đã chọn và toàn bộ các khóa cấp thấp hơn.</div>' +
            '</div>'
          : '') +
        '<div id="form-msg" class="form-msg"></div>' +
        '<div class="flex justify-end gap-8 mt-12" style="padding-top:12px;border-top:1px solid var(--border);">' +
          '<button type="button" class="btn btn-ghost btn-sm" onclick="usrOpenDetailModal(\'' + esc(target.id) + '\')">Hủy</button>' +
          '<button type="submit" class="btn btn-primary btn-sm">' + ic("check", "ic-sm") + ' Lưu thay đổi</button>' +
        '</div>' +
      '</form>' +
      '<aside class="kn-sticky-side">' +
        '<div class="kn-side-card">' +
          '<h4>' + ic("shield", "ic-sm") + ' Quy trình sau khi lưu</h4>' +
          '<div class="kn-kv-list">' +
            '<div class="kn-kv-row"><span>Mã tài khoản</span><b>' + esc(target.id) + '</b></div>' +
            '<div class="kn-kv-row"><span>Vai trò</span><b>' + usrRoleChip(target.role) + '</b></div>' +
            '<div class="kn-kv-row"><span>Nhật ký chỉnh sửa</span><b>Lưu tự động</b></div>' +
            '<div class="kn-kv-row"><span>Thông báo hệ thống</span><b>Gửi tới ' + esc(target.id) + '</b></div>' +
            '<div class="kn-kv-row"><span>Email xác nhận</span><b>' + (isHv ? "Email HV &amp; PH (nếu &lt;16t)" : "Email tài khoản") + '</b></div>' +
          '</div>' +
        '</div>' +
      '</aside>' +
    '</div>'
  );
}

function renderUserAuditPage(actor) {
  var logs = (DB.profileAuditLogs || []).slice().sort(function (a, b) { return b.at - a.at; });
  var body = logs.length
    ? '<div class="audit-list">' + logs.map(function (l) {
        var tgt = getUser(l.userId);
        var act = getUser(l.actorId);
        var isAdm = act && tgt && act.id !== tgt.id;
        return (
          '<div class="audit-item">' +
            '<div class="audit-head">' +
              '<div><b style="cursor:pointer;color:var(--primary);" onclick="usrOpenDetailModal(\'' + esc(l.userId) + '\')">' + esc(tgt ? tgt.name : l.userId) + '</b> <span class="text-muted">(' + esc(l.userId) + ')</span> · ' + esc(formatDateTime(l.at)) + '</div>' +
              (isAdm
                ? '<span class="chip chip-warn">' + esc(ROLE_SHORT[act.role] || "Quản trị") + ' cập nhật</span>'
                : l.parentConfirmed
                  ? '<span class="chip chip-ok">' + ic("shield", "ic-sm") + ' Phụ huynh xác nhận mã</span>'
                  : '<span class="chip chip-muted">Tự cập nhật</span>') +
            '</div>' +
            '<div class="prof-log-changes">' +
              (l.changes || []).map(function (c) {
                return '<div><b>' + esc(c.field) + ':</b> <span class="text-muted">' + esc(c.oldVal) + '</span> ' + ic("arrowRight", "ic-sm") + ' <b>' + esc(c.newVal) + '</b></div>';
              }).join("") +
            '</div>' +
            '<div class="audit-meta mt-8">Thực hiện bởi <b>' + esc(act ? act.name : l.actorId) + '</b> (' + esc(l.actorId) + ')' + (l.notifiedEmail ? (' · Email thông báo: ' + esc(l.notifiedEmail)) : '') + '</div>' +
          '</div>'
        );
      }).join("") + '</div>'
    : '<div class="empty-state">Chưa phát sinh lịch sử chỉnh sửa thông tin người dùng nào.</div>';

  return (
    '<div class="mb-12"><button type="button" class="btn btn-ghost btn-sm" onclick="usrBackToList()">' + ic("arrowLeft", "ic-sm") + ' Quay lại danh sách người dùng</button></div>' +
    '<div class="kicker">QUẢN LÝ NGƯỜI DÙNG / NHẬT KÝ HỆ THỐNG</div>' +
    '<div class="page-header"><div><h1>Lịch sử chỉnh sửa người dùng</h1><p>Theo dõi đầy đủ mọi thay đổi hồ sơ tài khoản, người thực hiện, trạng thái xác nhận phụ huynh và email thông báo đã gửi.</p></div></div>' +
    '<div class="card">' +
      '<div class="card-header"><h3 class="card-title">Toàn bộ bản ghi chỉnh sửa (' + logs.length + ')</h3></div>' +
      body +
    '</div>'
  );
}

function renderUserManagementHub(u) {
  if (UI.userMgmt.mode === "create") return renderUserCreateForm(u);
  if (UI.userMgmt.mode === "detail") return renderUserDetailPage(u);
  if (UI.userMgmt.mode === "edit") return renderUserEditPage(u);
  if (UI.userMgmt.mode === "audit") return renderUserAuditPage(u);
  return renderUserListView(u);
}

function renderUserListView(u) {
  var all = (DB.users || []).filter(function (x) { return x.role !== "system" && x.status !== "deleted"; });
  var flt = UI.userMgmt.filterRole || "all";
  var q = (UI.userMgmt.search || "").trim().toLowerCase();

  var gvuCount = all.filter(function (x) { return x.role === "gvt" || x.role === "gvu"; }).length;
  var staffCount = all.filter(function (x) { return isStaffRole(x.role); }).length;
  var hvCount = all.filter(function (x) { return x.role === "hv"; }).length;

  var filtered = all.filter(function (x) {
    if (flt === "gvt" && x.role !== "gvt") return false;
    if (flt === "gvu" && x.role !== "gvu") return false;
    if (flt === "staff" && !isStaffRole(x.role)) return false;
    if (flt === "hv" && x.role !== "hv") return false;
    if (q) {
      var hay = (x.id + " " + x.name + " " + (x.email || "") + " " + (x.phone || "")).toLowerCase();
      if (hay.indexOf(q) === -1) return false;
    }
    return true;
  });

  var tabs = [
    { key: "all", label: "Tất cả (" + all.length + ")" },
    { key: "gvt", label: "Giáo vụ trưởng" },
    { key: "gvu", label: "Giáo vụ" },
    { key: "staff", label: "Nhân sự lớp (" + staffCount + ")" },
    { key: "hv", label: "Học viên (" + hvCount + ")" }
  ];

  return (
    '<div class="kicker">QUẢN TRỊ HỆ THỐNG / QUẢN LÝ NGƯỜI DÙNG</div>' +
    '<div class="page-header">' +
      '<div><h1>Quản lý người dùng</h1><p>Quản lý danh sách tài khoản, hồ sơ và phân quyền vai trò trên hệ thống SkillUp Academy.</p></div>' +
      '<div class="flex items-center gap-8">' +
        '<button type="button" class="btn btn-white" onclick="usrOpenAuditLogsModal()">' + ic("history", "ic-sm") + ' Lịch sử chỉnh sửa</button>' +
        '<button type="button" class="btn btn-primary btn-lg" onclick="usrOpenCreate(\'gvu\')">' + ic("plus", "ic-sm") + ' Thêm người dùng</button>' +
      '</div>' +
    '</div>' +
    '<div class="stat-grid">' +
      '<div class="stat-card"><div class="stat-top"><div class="stat-val">' + String(all.length).padStart(2, "0") + '</div><div class="stat-icon">' + ic("users") + '</div></div><div class="stat-label">Tổng người dùng</div><div class="stat-sub">Toàn bộ tài khoản hệ thống</div></div>' +
      '<div class="stat-card ok"><div class="stat-top"><div class="stat-val">' + String(gvuCount).padStart(2, "0") + '</div><div class="stat-icon">' + ic("shield") + '</div></div><div class="stat-label">Giáo vụ trưởng &amp; Giáo vụ</div><div class="stat-sub">Quản lý đào tạo &amp; vận hành</div></div>' +
      '<div class="stat-card warn"><div class="stat-top"><div class="stat-val">' + String(staffCount).padStart(2, "0") + '</div><div class="stat-icon">' + ic("book") + '</div></div><div class="stat-label">Nhân sự lớp</div><div class="stat-sub">Giáo viên phụ trách khóa học</div></div>' +
      '<div class="stat-card"><div class="stat-top"><div class="stat-val">' + String(hvCount).padStart(2, "0") + '</div><div class="stat-icon">' + ic("award") + '</div></div><div class="stat-label">Học viên</div><div class="stat-sub">Đang theo học &amp; lưu trữ</div></div>' +
    '</div>' +
    '<div class="card-table-shell">' +
      '<div class="card-table-head">' +
        '<div class="kn-pill-tabs">' +
          tabs.map(function (t) {
            return '<button type="button" class="kn-pill-tab ' + (flt === t.key ? "active" : "") + '" onclick="UI.userMgmt.filterRole=\'' + t.key + '\';render()">' + esc(t.label) + '</button>';
          }).join("") +
        '</div>' +
        '<div class="search-box" style="width:260px;"><span class="search-ic">' + ic("search", "ic-sm") + '</span><input id="usr-search" class="input" placeholder="Tìm mã TK, họ tên, email, SĐT..." value="' + esc(UI.userMgmt.search) + '" oninput="UI.userMgmt.search=this.value;render()"></div>' +
      '</div>' +
      (filtered.length
        ? '<div class="table-wrap"><table class="data-table compact"><thead><tr><th style="width:76px;">Mã TK</th><th>Họ và tên &amp; Email</th><th style="width:104px;">SĐT</th><th style="width:128px;">Vai trò</th><th>' + (flt === "hv" ? "Phụ huynh bảo hộ" : flt === "staff" ? "Khóa học phụ trách" : "Khóa học / Phụ huynh") + '</th><th style="width:118px;">Trạng thái</th><th style="width:106px;text-align:right;">Thao tác</th></tr></thead><tbody>' +
            filtered.map(function (x) {
              var isInactive = x.status === "inactive";
              var canDel = usrCanDeleteTarget(u, x);
              var coursesCell = usrRenderCourseCell(x);
              return (
                '<tr class="' + (isInactive ? "row-dropped" : "") + '" style="cursor:pointer;" onclick="usrOpenDetailModal(\'' + esc(x.id) + '\')">' +
                  '<td><span class="kn-code-id">' + esc(x.id) + '</span></td>' +
                  '<td><div class="student-cell"><div class="avatar ' + (isInactive ? "avatar-muted" : "") + '">' + esc(initials(x.name)) + '</div><div style="min-width:0;"><b>' + esc(x.name) + '</b><div class="text-muted" style="font-size:11.5px;word-break:break-all;">' + esc(x.email || "—") + '</div></div></div></td>' +
                  '<td class="text-sm" style="font-variant-numeric:tabular-nums;white-space:nowrap;">' + esc(x.phone || "—") + '</td>' +
                  '<td>' + usrRoleChip(x.role) + '</td>' +
                  '<td>' + coursesCell + '</td>' +
                  '<td>' + (isInactive ? '<span class="chip chip-muted">Ngừng hoạt động</span>' : '<span class="chip chip-dot chip-ok">Đang hoạt động</span>') + '</td>' +
                  '<td style="text-align:right;white-space:nowrap;">' +
                    '<div class="tbl-icon-actions">' +
                      '<button type="button" class="tbl-icon-btn" onclick="event.stopPropagation();usrOpenDetailModal(\'' + esc(x.id) + '\')" title="Xem chi tiết" aria-label="Xem chi tiết">' + ic("eye") + '</button>' +
                      (u.role === "gvt" || (u.role === "gvu" && x.role === "hv")
                        ? '<button type="button" class="tbl-icon-btn" onclick="event.stopPropagation();usrOpenEditModal(\'' + esc(x.id) + '\')" title="Chỉnh sửa" aria-label="Chỉnh sửa">' + ic("edit") + '</button>'
                        : '') +
                      (canDel
                        ? '<button type="button" class="tbl-icon-btn danger" onclick="event.stopPropagation();usrConfirmDeleteModal(\'' + esc(x.id) + '\')" title="Xóa người dùng" aria-label="Xóa người dùng">' + ic("trash") + '</button>'
                        : '') +
                    '</div>' +
                  '</td>' +
                '</tr>'
              );
            }).join("") +
          '</tbody></table></div>'
        : '<div class="empty-state">Không tìm thấy người dùng phù hợp bộ lọc.</div>') +
      '<div class="card-table-foot">Hiển thị ' + filtered.length + ' / ' + all.length + ' người dùng trên hệ thống</div>' +
    '</div>'
  );
}

function renderUserCreateForm(u) {
  var d = UI.userMgmt.draft;
  var isGvt = u.role === "gvt";
  if (!isGvt && d.role !== "hv") d.role = "hv";
  var isStaff = d.role === "staff";
  var previewId = usrNextIdForRole(d.role);

  var roleTitle = d.role === "gvt"
    ? "Giáo vụ trưởng"
    : d.role === "gvu"
      ? "Giáo vụ"
      : d.role === "hv"
        ? "Học viên"
        : "Nhân sự lớp";

  var permItems = d.role === "gvt"
    ? [
        "Xem, tìm kiếm, thêm và xóa người dùng trên toàn hệ thống",
        "Chỉnh sửa thông tin cá nhân và phân công lớp học",
        "Tiếp nhận, xử lý khiếu nại, xét cam kết đầu ra và học lại",
        "Xem báo cáo tổng hợp đào tạo tại cơ sở phụ trách"
      ]
    : d.role === "gvu"
      ? [
          "Xem, tìm kiếm, thêm và xóa người dùng thuộc phạm vi quản lý",
          "Chỉnh sửa thông tin cá nhân, quản lý lớp học và điều phối học bù",
          "Tiếp nhận, xử lý khiếu nại loại Khác trong vòng 2 ngày",
          "Xét cam kết đầu ra, tiếp nhận chứng chỉ IELTS và xét học lại"
        ]
      : d.role === "hv"
        ? [
            "Chỉnh sửa thông tin cá nhân trên tài khoản của mình",
            "Tra cứu lịch học, lịch sử điểm danh, BTVN và kết quả kiểm tra",
            "Đăng ký học bù trực tuyến, gửi và theo dõi kết quả khiếu nại",
            "Tra cứu cam kết đầu ra, nộp chứng chỉ IELTS và đăng ký học lại"
          ]
        : [
            "Chỉnh sửa thông tin cá nhân trên tài khoản của mình",
            "Điểm danh buổi học, xuất phiếu mã PDF và điều chỉnh có lưu vết",
            "Giao bài, chấm BTVN và cập nhật kết quả kiểm tra",
            "Tiếp nhận và phúc khảo khiếu nại Điểm thi thuộc lớp phụ trách"
          ];

  var roleCardsHtml =
    '<button type="button" class="kn-type-card ' + (d.role === "gvt" ? "active" : "") + '" onclick="usrSelectRole(\'gvt\')">' +
      '<span class="kn-type-check">' + ic("check", "ic-sm") + '</span>' +
      '<div class="kn-type-icon">' + ic("shield") + '</div>' +
      '<div class="kn-type-title">Giáo vụ trưởng</div>' +
      '<div class="kn-type-desc">Quản trị toàn bộ người dùng, lớp học, khiếu nại và cam kết.</div>' +
    '</button>' +
    '<button type="button" class="kn-type-card ' + (d.role === "gvu" ? "active" : "") + '" onclick="usrSelectRole(\'gvu\')">' +
      '<span class="kn-type-check">' + ic("check", "ic-sm") + '</span>' +
      '<div class="kn-type-icon">' + ic("users") + '</div>' +
      '<div class="kn-type-title">Giáo vụ</div>' +
      '<div class="kn-type-desc">Quản lý học viên, lớp học, học bù và khiếu nại.</div>' +
    '</button>' +
    '<button type="button" class="kn-type-card ' + (isStaff ? "active" : "") + '" onclick="usrSelectRole(\'staff\')">' +
      '<span class="kn-type-check">' + ic("check", "ic-sm") + '</span>' +
      '<div class="kn-type-icon">' + ic("book") + '</div>' +
      '<div class="kn-type-title">Nhân sự lớp</div>' +
      '<div class="kn-type-desc">Giáo viên phụ trách khóa học theo cấp độ, điểm danh, BTVN, kiểm tra.</div>' +
    '</button>';

  return (
    '<div class="mb-12"><button class="btn-link" onclick="usrBackToList()">' + ic("arrowLeft", "ic-sm") + ' Quay lại danh sách người dùng</button></div>' +
    '<div class="page-header"><div><h1>Thêm người dùng mới</h1><p>Chọn vai trò và nhập đầy đủ thông tin để tạo tài khoản, gán quyền và gửi email thông báo tự động.</p></div></div>' +
    '<div class="kn-workspace-grid">' +
      '<form class="card" style="padding:24px 26px;margin-bottom:0;" onsubmit="usrSubmitCreate(event)" novalidate>' +
        '<div class="kn-section-step">' +
          '<span class="kn-step-num">1</span>' +
          '<span class="kn-step-title">Chọn vai trò người dùng</span>' +
        '</div>' +
        '<div class="usr-role-grid-4">' + roleCardsHtml + '</div>' +

        '<div class="kn-section-step">' +
          '<span class="kn-step-num">2</span>' +
          '<span class="kn-step-title">Thông tin hồ sơ người dùng</span>' +
        '</div>' +
        '<div class="kn-form-row-2">' +
          '<div>' +
            '<label class="field-label" for="usr-name" style="margin-top:0;">Họ và tên <span style="color:var(--danger)">*</span></label>' +
            '<input id="usr-name" class="input" placeholder="Nhập họ và tên đầy đủ" value="' + esc(d.name) + '" oninput="clearFieldError(\'usr-name\')">' +
            '<div id="usr-name-err" class="field-error"></div>' +
          '</div>' +
          '<div>' +
            '<label class="field-label" for="usr-email" style="margin-top:0;">Địa chỉ Email <span style="color:var(--danger)">*</span></label>' +
            '<input id="usr-email" class="input" type="email" placeholder="name@skillup.edu.vn" value="' + esc(d.email) + '" oninput="clearFieldError(\'usr-email\')">' +
            '<div id="usr-email-err" class="field-error"></div>' +
          '</div>' +
        '</div>' +
        '<div class="kn-form-row-2 mt-12">' +
          '<div>' +
            '<label class="field-label" for="usr-phone" style="margin-top:0;">Số điện thoại <span style="color:var(--danger)">*</span></label>' +
            '<input id="usr-phone" class="input" inputmode="tel" placeholder="0987xxxxxx" value="' + esc(d.phone) + '" oninput="clearFieldError(\'usr-phone\')">' +
            '<div id="usr-phone-err" class="field-error"></div>' +
          '</div>' +
          '<div>' +
            '<label class="field-label" for="usr-address" style="margin-top:0;">Địa chỉ thường trú</label>' +
            '<input id="usr-address" class="input" placeholder="Số nhà, đường, quận/huyện..." value="' + esc(d.address || "") + '">' +
          '</div>' +
        '</div>' +
        '<div class="kn-form-row-2 mt-12">' +
          '<div>' +
            '<label class="field-label" for="usr-dob" style="margin-top:0;">Ngày sinh</label>' +
            '<input id="usr-dob" class="input" type="date" value="' + esc(d.dob || "") + '">' +
          '</div>' +
          '<div>' +
            '<label class="field-label" for="usr-gender" style="margin-top:0;">Giới tính</label>' +
            '<select id="usr-gender" class="input">' +
              '<option value=""' + (!d.gender ? " selected" : "") + '>-- Chọn giới tính --</option>' +
              '<option value="Nam"' + (d.gender === "Nam" ? " selected" : "") + '>Nam</option>' +
              '<option value="Nữ"' + (d.gender === "Nữ" ? " selected" : "") + '>Nữ</option>' +
              '<option value="Khác"' + (d.gender === "Khác" ? " selected" : "") + '>Khác</option>' +
            '</select>' +
          '</div>' +
        '</div>' +

        (isStaff
          ? '<div class="kn-section-step">' +
              '<span class="kn-step-num">3</span>' +
              '<span class="kn-step-title">Khóa học phụ trách cao nhất <span style="color:var(--danger)">*</span></span>' +
            '</div>' +
            '<div class="text-muted" style="margin-bottom:8px;">Chọn cấp khóa học cao nhất mà nhân sự lớp có thể giảng dạy (hệ thống tự động cấp quyền dạy cho khóa đã chọn và toàn bộ các khóa cấp thấp hơn):</div>' +
            '<div id="usr-courses" class="course-pick-grid">' +
              SKILLUP_COURSES.map(function (cname, idx) {
                var maxIdx = d.maxCourse ? SKILLUP_COURSES.indexOf(d.maxCourse) : -1;
                var isMax = d.maxCourse === cname;
                var isIncluded = maxIdx !== -1 && idx <= maxIdx;
                return (
                  '<button type="button" class="course-pick-btn ' + (isIncluded ? "selected" : "") + '" onclick="usrSelectMaxCourse(\'' + esc(cname) + '\')">' +
                    '<span>' + esc(cname) + (isMax ? ' <b style="font-size:11px;">(Cao nhất)</b>' : isIncluded ? ' <span style="font-size:11px;opacity:0.8;">(Tự động)</span>' : '') + '</span>' +
                    '<span class="course-pick-box">' + ic("check", "ic-sm") + '</span>' +
                  '</button>'
                );
              }).join("") +
            '</div>' +
            (d.maxCourse
              ? '<div class="alert alert-ok mt-12">' + ic("check") + '<div><b>Phạm vi giảng dạy tự động:</b> ' + esc(usrExpandCoursesUpTo(d.maxCourse).join(" · ")) + '</div></div>'
              : '') +
            '<div id="usr-courses-err" class="field-error"></div>'
          : '') +

        '<div id="form-msg" class="form-msg"></div>' +
        '<div class="flex justify-end gap-8 mt-20" style="padding-top:16px;border-top:1px solid var(--border);">' +
          '<button type="button" class="btn btn-ghost" onclick="usrBackToList()">Hủy bỏ</button>' +
          '<button type="submit" class="btn btn-primary btn-lg">' + ic("check", "ic-sm") + ' Lưu</button>' +
        '</div>' +
      '</form>' +

      '<aside class="kn-sticky-side">' +
        '<div class="kn-side-card">' +
          '<h4>' + ic("shield", "ic-sm") + ' Tài khoản &amp; Phân quyền</h4>' +
          '<div class="kn-kv-list">' +
            '<div class="kn-kv-row"><span>Mã TK dự kiến</span><b>' + esc(previewId) + '</b></div>' +
            '<div class="kn-kv-row"><span>Vai trò gán quyền</span><b>' + esc(roleTitle) + '</b></div>' +
            (isStaff ? '<div class="kn-kv-row"><span>Khóa cao nhất</span><b>' + (d.maxCourse ? esc(d.maxCourse) : "Chưa chọn") + '</b></div>' + (d.maxCourse ? '<div class="kn-kv-row"><span>Phạm vi giảng dạy</span><b>' + (SKILLUP_COURSES.indexOf(d.maxCourse) >= SKILLUP_COURSES.length - 1 ? ('Tất cả ' + SKILLUP_COURSES.length + ' khóa (Khóa 1 → ' + SKILLUP_COURSES.length + ')') : ('Khóa 1 → Khóa ' + (SKILLUP_COURSES.indexOf(d.maxCourse) + 1))) + '</b></div>' : '') : '') +
            '<div class="kn-kv-row"><span>Trạng thái ban đầu</span><b>Đang hoạt động</b></div>' +
            '<div class="kn-kv-row"><span>Thông báo tài khoản</span><b>Gửi tự động qua Email</b></div>' +
          '</div>' +
        '</div>' +
        '<div class="card" style="padding:18px 20px;margin-bottom:0;">' +
          '<div style="font-size:13px;font-weight:800;margin-bottom:10px;color:var(--text);">Quyền hạn theo vai trò</div>' +
          '<div class="perm-list">' +
            permItems.map(function (p) {
              return '<div class="perm-item">' + ic("check", "ic-sm") + '<span>' + esc(p) + '</span></div>';
            }).join("") +
          '</div>' +
        '</div>' +
      '</aside>' +
    '</div>'
  );
}

function clsGetEligibleStaff(courseName) {
  var targetIdx = SKILLUP_COURSES.indexOf(courseName);
  var targetCourse = (DB.courses || []).find(function (c) { return c.name === courseName; });
  var targetScore = targetCourse ? parseFloat(targetCourse.targetScore) : NaN;
  return (DB.users || []).filter(function (u) {
    if (!isStaffRole(u.role) || u.status === "inactive" || u.status === "deleted") return false;
    if (u.courses && u.courses.indexOf(courseName) !== -1) return true;
    if (u.maxCourse) {
      var maxCourseObj = (DB.courses || []).find(function (c) { return c.name === u.maxCourse; });
      var maxScore = maxCourseObj ? parseFloat(maxCourseObj.targetScore) : NaN;
      if (!isNaN(maxScore) && !isNaN(targetScore)) return maxScore >= targetScore;
      var mIdx = SKILLUP_COURSES.indexOf(u.maxCourse);
      if (mIdx !== -1 && targetIdx !== -1) return mIdx >= targetIdx;
    }
    return false;
  });
}

function openCreateClassModal(presetCourse) {
  var course = presetCourse || SKILLUP_COURSES[3];
  var staffList = clsGetEligibleStaff(course);
  var gvList = staffList.filter(function (x) { return x.role === "gv"; });
  var tgList = staffList.filter(function (x) { return x.role === "tg"; });

  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="modal-box" style="max-width:560px;">' +
        '<div class="modal-head">' +
          '<div><h3>Tạo lớp học mới</h3><div class="text-muted">Chọn khóa học để hệ thống tự động lọc nhân sự lớp phụ trách tương ứng.</div></div>' +
          '<button class="icon-btn" onclick="closeModal()">' + ic("x") + '</button>' +
        '</div>' +
        '<label class="field-label" for="cls-course" style="margin-top:0;">Khóa học <span style="color:var(--danger)">*</span></label>' +
        '<select id="cls-course" class="input" onchange="openCreateClassModal(this.value)">' +
          SKILLUP_COURSES.map(function (cn) {
            var cnt = clsGetEligibleStaff(cn).length;
            return '<option value="' + esc(cn) + '"' + (cn === course ? " selected" : "") + '>' + esc(cn) + ' (' + cnt + ' nhân sự phụ trách)</option>';
          }).join("") +
        '</select>' +
        '<div class="kn-form-row-2">' +
          '<div>' +
            '<label class="field-label" for="cls-name">Tên lớp học <span style="color:var(--danger)">*</span></label>' +
            '<input id="cls-name" class="input" placeholder="VD: ' + esc(course.split(":")[1].trim()) + ' – K14">' +
            '<div id="cls-name-err" class="field-error"></div>' +
          '</div>' +
          '<div>' +
            '<label class="field-label" for="cls-room">Phòng học</label>' +
            '<input id="cls-room" class="input" value="P304 – Cơ sở Chùa Bộc">' +
          '</div>' +
        '</div>' +
        '<div class="kn-form-row-2">' +
          '<div>' +
            '<label class="field-label" for="cls-sched">Lịch học</label>' +
            '<select id="cls-sched" class="input"><option value="2–4–6">Thứ 2–4–6</option><option value="3–5–7">Thứ 3–5–7</option></select>' +
          '</div>' +
          '<div>' +
            '<label class="field-label" for="cls-slot">Ca học</label>' +
            '<select id="cls-slot" class="input"><option value="18:30 – 20:30">18:30 – 20:30</option><option value="19:00 – 21:00">19:00 – 21:00</option></select>' +
          '</div>' +
        '</div>' +
        '<div>' +
          '<label class="field-label" for="cls-gv">Nhân sự lớp phụ trách khóa</label>' +
          (gvList.length
            ? '<select id="cls-gv" class="input">' + gvList.map(function (x) { return '<option value="' + x.id + '">' + esc(x.name) + ' (' + esc(x.id) + ')</option>'; }).join("") + '</select>'
            : '<div class="text-muted" style="padding:10px 12px;border:1px dashed var(--border-strong);border-radius:10px;font-size:12px;">Chưa có nhân sự lớp phụ trách khóa này</div>') +
        '</div>' +
        '<div class="alert alert-info mt-12">' + ic("info") + '<div>Danh sách Nhân sự lớp trên được tự động lọc theo cấp độ <b>' + esc(course) + '</b> trở lên. Khi thêm Nhân sự lớp mới cho khóa này hoặc cao hơn, họ sẽ tự động hiển thị tại đây.</div></div>' +
        '<div class="modal-foot">' +
          '<button type="button" class="btn btn-ghost" onclick="closeModal()">Hủy</button>' +
          '<button type="button" class="btn btn-primary" onclick="submitCreateClass()">' + ic("check", "ic-sm") + ' Tạo lớp học</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  render();
}

function submitCreateClass() {
  var course = $("cls-course").value;
  var name = ($("cls-name").value || "").trim();
  if (!name) return setFieldError("cls-name", "Vui lòng nhập tên lớp học");

  var staff = [];
  if ($("cls-gv") && $("cls-gv").value) staff.push($("cls-gv").value);
  if ($("cls-tg") && $("cls-tg").value) staff.push($("cls-tg").value);

  var newClass = {
    id: "CLS-" + String(DB.classes.length + 1).padStart(2, "0") + "-K14",
    name: name,
    level: course,
    schedule: $("cls-sched").value,
    timeSlot: $("cls-slot").value,
    room: ($("cls-room").value || "P304 – Cơ sở Chùa Bộc").trim(),
    staff: staff,
    ended: false,
    students: []
  };
  DB.classes.unshift(newClass);
  saveDB(DB);
  UI.modal = null;
  UI.classMgmt.courseFilter = course;
  toast("Đã tạo lớp " + name + " thuộc " + course + ".");
  render();
}

/* ==================== Personal Profile Edit (Tất cả 4 vai trò: Chỉnh sửa thông tin cá nhân) ==================== */
function saveOwnProfile(e) {
  if (e) e.preventDefault();
  clearFormMsg();
  var u = currentUser();
  if (!u) return;

  var name = ($("pf-name").value || "").trim();
  var email = ($("pf-email").value || "").trim().toLowerCase();
  var phone = ($("pf-phone").value || "").trim();
  var hasErr = false;

  if (!name) {
    setFieldError("pf-name", "Trường này là bắt buộc");
    hasErr = true;
  } else {
    clearFieldError("pf-name");
  }

  var emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email) {
    setFieldError("pf-email", "Trường này là bắt buộc");
    hasErr = true;
  } else if (!emailRe.test(email)) {
    setFieldError("pf-email", "Email không đúng định dạng");
    hasErr = true;
  } else {
    var dup = (DB.users || []).find(function (x) {
      return x.id !== u.id && x.role !== "system" && x.status !== "inactive" && x.status !== "deleted" && (x.email || "").toLowerCase() === email;
    });
    if (dup) {
      setFieldError("pf-email", "Email này đã được sử dụng bởi tài khoản đang hoạt động khác");
      hasErr = true;
    } else {
      clearFieldError("pf-email");
    }
  }

  if (!phone) {
    setFieldError("pf-phone", "Trường này là bắt buộc");
    hasErr = true;
  } else if (!/^0\d{9,10}$/.test(phone)) {
    setFieldError("pf-phone", "Số điện thoại gồm 10–11 chữ số, bắt đầu bằng 0");
    hasErr = true;
  } else {
    clearFieldError("pf-phone");
  }

  if (hasErr) {
    setFormMsg("Vui lòng kiểm tra và nhập lại các trường thông tin chưa hợp lệ.", "er");
    return;
  }

  u.name = name;
  u.email = email;
  u.phone = phone;
  saveDB(DB);
  toast("Đã cập nhật thông tin cá nhân thành công.");
  render();
}

function renderProfileView() {
  var u = currentUser();
  var relatedClasses = isStaffRole(u.role)
    ? DB.classes.filter(function (c) { return c.status !== "draft" && c.staff.indexOf(u.id) !== -1; })
    : u.role === "hv"
      ? DB.classes.filter(function (c) { return c.status !== "draft" && c.students.some(function (st) { return st.id === u.id; }); })
      : [];

  return (
    '<div class="kicker">TÀI KHOẢN CÁ NHÂN / THÔNG TIN CÁ NHÂN</div>' +
    '<div class="page-header">' +
      '<div><h1>Chỉnh sửa thông tin cá nhân</h1><p>Cập nhật họ tên, email liên hệ và số điện thoại trên hồ sơ tài khoản của bạn.</p></div>' +
    '</div>' +
    '<div class="kn-workspace-grid">' +
      '<form class="card" style="padding:24px 26px;margin-bottom:0;" onsubmit="saveOwnProfile(event)" novalidate>' +
        '<div class="kn-form-row-2">' +
          '<div>' +
            '<label class="field-label" style="margin-top:0;">Mã đăng nhập</label>' +
            '<input class="input" value="' + esc(u.id) + '" disabled style="opacity:0.75;background:var(--bg-subtle);font-family:var(--font-mono);font-weight:700;">' +
          '</div>' +
          '<div>' +
            '<label class="field-label" style="margin-top:0;">Vai trò trên hệ thống</label>' +
            '<input class="input" value="' + esc(ROLE_LABELS[u.role] || u.role) + '" disabled style="opacity:0.75;background:var(--bg-subtle);">' +
          '</div>' +
        '</div>' +
        '<label class="field-label" for="pf-name">Họ và tên <span style="color:var(--danger)">*</span></label>' +
        '<input id="pf-name" class="input" value="' + esc(u.name) + '" oninput="clearFieldError(\'pf-name\')">' +
        '<div id="pf-name-err" class="field-error"></div>' +
        '<div class="kn-form-row-2">' +
          '<div>' +
            '<label class="field-label" for="pf-email">Email liên hệ <span style="color:var(--danger)">*</span></label>' +
            '<input id="pf-email" class="input" type="email" value="' + esc(u.email || "") + '" oninput="clearFieldError(\'pf-email\')">' +
            '<div id="pf-email-err" class="field-error"></div>' +
          '</div>' +
          '<div>' +
            '<label class="field-label" for="pf-phone">Số điện thoại <span style="color:var(--danger)">*</span></label>' +
            '<input id="pf-phone" class="input" inputmode="tel" value="' + esc(u.phone || "") + '" oninput="clearFieldError(\'pf-phone\')">' +
            '<div id="pf-phone-err" class="field-error"></div>' +
          '</div>' +
        '</div>' +
        '<div id="form-msg" class="form-msg"></div>' +
        '<div class="flex justify-end gap-8 mt-20" style="padding-top:16px;border-top:1px solid var(--border);">' +
          '<button type="button" class="btn btn-ghost" onclick="UI.nav=\'password\';render()">' + ic("key", "ic-sm") + ' Đổi mật khẩu</button>' +
          '<button type="submit" class="btn btn-primary btn-lg">' + ic("check", "ic-sm") + ' Lưu thay đổi</button>' +
        '</div>' +
      '</form>' +

      '<aside class="kn-sticky-side">' +
        '<div class="kn-side-card" style="text-align:center;">' +
          '<div class="auth-saved-avatar" style="width:62px;height:62px;font-size:21px;margin:0 auto 10px;">' + esc(initials(u.name)) + '</div>' +
          '<div style="font-size:16px;font-weight:800;color:var(--text);">' + esc(u.name) + '</div>' +
          '<div style="margin:6px 0 14px;">' + usrRoleChip(u.role) + '</div>' +
          '<div class="kn-kv-list" style="text-align:left;">' +
            '<div class="kn-kv-row"><span>Mã tài khoản</span><b>' + esc(u.id) + '</b></div>' +
            '<div class="kn-kv-row"><span>Trạng thái</span><b><span class="chip chip-dot chip-ok">Đang hoạt động</span></b></div>' +
            (u.courses && u.courses.length ? '<div class="kn-kv-row"><span>Khóa phụ trách</span><b>' + esc(u.courses.join(", ")) + '</b></div>' : '') +
            (relatedClasses.length ? '<div class="kn-kv-row"><span>Lớp tham gia</span><b>' + relatedClasses.length + ' lớp học</b></div>' : '') +
          '</div>' +
        '</div>' +
      '</aside>' +
    '</div>'
  );
}

/* ==================== Additional PVD Module Views (Full System Menu) ==================== */
function renderPvdModuleView(navKey, u) {
  var myClasses = u.role === "hv"
    ? DB.classes.filter(function (c) { return c.students.some(function (st) { return st.id === u.id; }); })
    : isStaffRole(u.role)
      ? DB.classes.filter(function (c) { return c.staff.indexOf(u.id) !== -1; })
      : DB.classes;

  if (navKey === "classes") {
    var canCreate = u.role === "gvt" || u.role === "gvu";
    var cf = (UI.classMgmt && UI.classMgmt.courseFilter) || "all";
    var shownClasses = cf === "all" ? myClasses : myClasses.filter(function (c) { return c.level === cf; });

    var kicker = u.role === "hv" ? "KHÓA HỌC CỦA TÔI / LỚP HỌC & LỊCH HỌC" : isStaffRole(u.role) ? "ĐÀO TẠO / LỚP HỌC PHỤ TRÁCH" : "GIÁO VỤ / QUẢN LÝ LỚP HỌC";
    var heading = u.role === "hv" ? "Lớp học & Lịch học" : isStaffRole(u.role) ? "Lớp học phụ trách" : "Quản lý thông tin lớp học";
    var desc = u.role === "hv"
      ? "Thông tin chi tiết các lớp học, lịch học và giảng viên phụ trách của bạn tại SkillUp Academy."
      : isStaffRole(u.role)
        ? "Thông tin lớp học, lịch giảng dạy và danh sách học viên thuộc phạm vi phân công."
        : "Chọn khóa học để xem các lớp trực thuộc, quản lý ngưỡng sĩ số (10–17 HV) và phân công nhân sự lớp đúng khóa phụ trách.";
    return (
      '<div class="kicker">' + kicker + '</div>' +
      '<div class="page-header">' +
        '<div><h1>' + heading + '</h1><p>' + desc + '</p></div>' +
        (canCreate ? '<button type="button" class="btn btn-primary btn-lg" onclick="openCreateClassModal(' + (cf !== "all" ? '\'' + esc(cf) + '\'' : '') + ')">' + ic("plus", "ic-sm") + ' Tạo lớp học</button>' : '') +
      '</div>' +
      '<div class="toolbar-row">' +
        '<div class="kn-pill-tabs" style="flex-wrap:wrap;">' +
          '<button type="button" class="kn-pill-tab ' + (cf === "all" ? "active" : "") + '" onclick="UI.classMgmt.courseFilter=\'all\';render()">Tất cả khóa (' + myClasses.length + ')</button>' +
          SKILLUP_COURSES.map(function (cn) {
            var n = myClasses.filter(function (c) { return c.level === cn; }).length;
            return '<button type="button" class="kn-pill-tab ' + (cf === cn ? "active" : "") + '" onclick="UI.classMgmt.courseFilter=\'' + esc(cn) + '\';render()">' + esc(cn) + (n ? ' (' + n + ')' : '') + '</button>';
          }).join("") +
        '</div>' +
      '</div>' +
      (shownClasses.length
        ? '<div class="class-grid">' +
            shownClasses.map(function (c) {
              var activeStu = c.students.filter(function (st) { return !st.droppedAt; }).length;
              var teacher = c.staff.length ? getUser(c.staff[0]) : null;
              return (
                '<div class="class-card">' +
                  '<div class="class-card-top"><div><h3>' + esc(c.name) + '</h3><div class="class-code-sub">' + esc(c.id) + ' · ' + esc(c.level) + '</div></div>' + (c.ended ? '<span class="chip chip-muted">Đã kết thúc</span>' : '<span class="chip chip-dot chip-ok">Đang diễn ra</span>') + '</div>' +
                  '<div class="class-meta">' +
                    '<div class="meta-item">' + ic("calendar", "ic-sm") + '<span>Thứ ' + esc(c.schedule) + '</span></div>' +
                    '<div class="meta-item">' + ic("clock", "ic-sm") + '<span>' + esc(c.timeSlot) + '</span></div>' +
                    '<div class="meta-item">' + ic("pin", "ic-sm") + '<span>' + esc(c.room) + '</span></div>' +
                    '<div class="meta-item">' + ic("users", "ic-sm") + '<span>' + (u.role === "hv" ? (teacher ? esc(teacher.name) : "—") : (activeStu + '/17 học viên')) + '</span></div>' +
                  '</div>' +
                  '<div class="class-card-foot">' +
                    '<span class="text-muted">' + (teacher ? 'GV: ' + esc(teacher.name) : 'Chưa phân công GV') + '</span>' +
                    '<button type="button" class="btn btn-soft btn-xs" onclick="' + (u.role === "hv" ? 'studentSelectClass(\'' + c.id + '\')' : isStaffRole(u.role) ? 'staffSelectClass(\'' + c.id + '\')' : 'toast(\'Đang mở hồ sơ lớp ' + esc(c.id) + '\')') + '">' + (canCreate ? 'Xem danh sách' : 'Xem điểm danh') + ' ' + ic("arrowRight", "ic-sm") + '</button>' +
                  '</div>' +
                '</div>'
              );
            }).join("") +
          '</div>'
        : '<div class="card"><div class="empty-state">Chưa có lớp học nào thuộc <b>' + esc(cf) + '</b>.' + (canCreate ? '<div class="mt-12"><button type="button" class="btn btn-primary btn-sm" onclick="openCreateClassModal(\'' + esc(cf) + '\')">' + ic("plus", "ic-sm") + ' Tạo lớp đầu tiên cho khóa này</button></div>' : '') + '</div></div>')
    );
  }

  if (navKey === "homework") {
    var hwRows = [
      { cls: "IELTS Intensive 6.5 – K12", name: "Writing Task 2 – Opinion Essay (Tuần 4)", due: "12:00 · 04/12/2026", rate: "100%", status: "Đã nộp · Đã chấm", ok: true },
      { cls: "IELTS Intensive 6.5 – K12", name: "Reading Passage 2 & 3 – Matching Headings", due: "12:00 · 02/12/2026", rate: "86%", status: "Đã nộp · Chờ chấm (2 ngày)", ok: true },
      { cls: "Pre-IELTS 5.0 – K08", name: "Grammar Drills – Complex Sentences", due: "12:00 · 05/12/2026", rate: "92%", status: "Chưa đến hạn nộp", ok: false }
    ];
    return (
      '<div class="kicker">QUẢN LÝ QUÁ TRÌNH HỌC TẬP / BTVN</div>' +
      '<div class="page-header"><div><h1>Bài tập về nhà (BTVN)</h1><p>Theo dõi tiến độ giao bài, hạn nộp 12:00 ngày học kế tiếp, chấm bài trong 2 ngày và ngưỡng hoàn thành 80% xét cam kết.</p></div></div>' +
      '<div class="stat-grid">' +
        '<div class="stat-card"><div class="stat-top"><div class="stat-val">12</div><div class="stat-icon">' + ic("book") + '</div></div><div class="stat-label">Tổng bài tập đã giao</div><div class="stat-sub">Hạn nộp 12:00 ngày học kế tiếp</div></div>' +
        '<div class="stat-card ok"><div class="stat-top"><div class="stat-val">91%</div><div class="stat-icon">' + ic("checkBox") + '</div></div><div class="stat-label">Tỷ lệ hoàn thành</div><div class="stat-sub">Đạt ngưỡng cam kết (≥ 80%)</div></div>' +
        '<div class="stat-card warn"><div class="stat-top"><div class="stat-val">01</div><div class="stat-icon">' + ic("clock") + '</div></div><div class="stat-label">Đang chờ chấm / sắp hạn</div><div class="stat-sub">Thời hạn chấm bài tối đa 2 ngày</div></div>' +
      '</div>' +
      '<div class="card-table-shell">' +
        '<div class="card-table-head"><h3 class="card-title">Danh sách bài tập về nhà</h3></div>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Bài tập</th><th>Lớp học</th><th>Hạn nộp</th><th>Trạng thái</th></tr></thead><tbody>' +
          hwRows.map(function (r) {
            return '<tr><td><b>' + esc(r.name) + '</b></td><td class="text-sm">' + esc(r.cls) + '</td><td class="text-sm">' + esc(r.due) + '</td><td><span class="chip chip-dot ' + (r.ok ? "chip-ok" : "chip-warn") + '">' + esc(r.status) + '</span></td></tr>';
          }).join("") +
        '</tbody></table></div>' +
      '</div>'
    );
  }

  if (navKey === "exams") {
    var exams = (DB.exams || []).filter(function (ex) {
      return myClasses.some(function (c) { return c.id === ex.classId; });
    });
    return (
      '<div class="kicker">QUẢN LÝ QUÁ TRÌNH HỌC TẬP / KẾT QUẢ KIỂM TRA</div>' +
      '<div class="page-header"><div><h1>Kết quả kiểm tra</h1><p>Quản lý và tra cứu điểm kiểm tra giữa khóa, bài thi thử cuối khóa (cập nhật trong 3 ngày sau thi).</p></div></div>' +
      '<div class="card-table-shell">' +
        '<div class="card-table-head"><h3 class="card-title">Danh sách kỳ kiểm tra (' + exams.length + ')</h3></div>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Bài kiểm tra / Kỳ thi</th><th>Lớp học</th><th>Ngày công bố</th><th>' + (u.role === "hv" ? "Điểm của bạn" : "Số HV đã nhập điểm") + '</th><th>Trạng thái</th></tr></thead><tbody>' +
          exams.map(function (ex) {
            var c = getClass(ex.classId);
            var val = u.role === "hv" ? (ex.scores[u.id] || "—") : (Object.keys(ex.scores || {}).length + " học viên");
            return '<tr><td><b>' + esc(ex.name) + '</b></td><td class="text-sm">' + esc(c ? c.name : ex.classId) + '</td><td class="text-sm">' + esc(formatDateShort(ex.publishedAt)) + '</td><td><span class="kn-code-id">' + esc(val) + '</span></td><td><span class="chip chip-dot chip-ok">Đã công bố</span></td></tr>';
          }).join("") +
        '</tbody></table></div>' +
      '</div>'
    );
  }

  if (navKey === "makeup") {
    return (
      '<div class="kicker">QUẢN LÝ QUÁ TRÌNH HỌC TẬP / HỌC BÙ</div>' +
      '<div class="page-header"><div><h1>' + (u.role === "hv" ? "Đăng ký học bù trực tuyến" : u.role === "gvu" ? "Điều phối học bù" : "Lịch dạy bù & Recording") + '</h1><p>Đăng ký trong vòng 7 ngày kể từ buổi nghỉ, tối đa 3 buổi học bù/khóa qua Google Meet và tự động cập nhật hạn nộp BTVN.</p></div></div>' +
      '<div class="stat-grid">' +
        '<div class="stat-card"><div class="stat-top"><div class="stat-val">01 / 03</div><div class="stat-icon">' + ic("video") + '</div></div><div class="stat-label">Số buổi học bù đã đăng ký</div><div class="stat-sub">Giới hạn tối đa 3 buổi / khóa</div></div>' +
        '<div class="stat-card ok"><div class="stat-top"><div class="stat-val">01</div><div class="stat-icon">' + ic("checkBox") + '</div></div><div class="stat-label">Đã xếp lịch Google Meet</div><div class="stat-sub">Học bù trực tuyến theo trình độ</div></div>' +
        '<div class="stat-card warn"><div class="stat-top"><div class="stat-val">7 ngày</div><div class="stat-icon">' + ic("clock") + '</div></div><div class="stat-label">Thời hạn đăng ký</div><div class="stat-sub">Tính từ ngày buổi học bị vắng</div></div>' +
      '</div>' +
      '<div class="card-table-shell">' +
        '<div class="card-table-head"><h3 class="card-title">Danh sách yêu cầu học bù</h3></div>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Lớp &amp; Buổi nghỉ</th><th>Nội dung bài học</th><th>Lịch học bù / Hình thức</th><th>Trạng thái</th></tr></thead><tbody>' +
          '<tr><td><b>IELTS Intensive 6.5 – K12</b><div class="text-muted">Buổi 04 · 01/12/2026</div></td><td>Speaking Part 2 – Cue Card Structuring</td><td class="text-sm">20:00 · 06/12/2026 (Google Meet)</td><td><span class="chip chip-dot chip-ok">Đã xếp lịch</span></td></tr>' +
        '</tbody></table></div>' +
      '</div>'
    );
  }

  if (navKey === "commitment") {
    return (
      '<div class="kicker">QUẢN LÝ CAM KẾT ĐẦU RA</div>' +
      '<div class="page-header"><div><h1>' + (u.role === "hv" ? "Cam kết đầu ra của tôi" : "Xét điều kiện cam kết đầu ra") + '</h1><p>Tự động đối chiếu đồng thời 3 điều kiện: vắng không quá 3 buổi, hoàn thành ≥ 80% BTVN và tham gia thi thử cuối khóa.</p></div></div>' +
      '<div class="stat-grid">' +
        '<div class="stat-card ok"><div class="stat-top"><div class="stat-val">01 / 03</div><div class="stat-icon">' + ic("checkBox") + '</div></div><div class="stat-label">Số buổi vắng cho phép</div><div class="stat-sub">Đạt điều kiện (≤ 3 buổi vắng)</div></div>' +
        '<div class="stat-card ok"><div class="stat-top"><div class="stat-val">91%</div><div class="stat-icon">' + ic("book") + '</div></div><div class="stat-label">Tỷ lệ hoàn thành BTVN</div><div class="stat-sub">Đạt điều kiện (≥ 80% BTVN)</div></div>' +
        '<div class="stat-card"><div class="stat-top"><div class="stat-val">Chờ thi</div><div class="stat-icon">' + ic("shield") + '</div></div><div class="stat-label">Thi thử cuối khóa (Final Test)</div><div class="stat-sub">Cập nhật sau buổi thi cuối khóa</div></div>' +
      '</div>' +
      '<div class="card"><div class="alert alert-ok">' + ic("shield") + '<div><b>Trạng thái dự kiến: Đủ điều kiện duy trì cam kết đầu ra 6.5 IELTS.</b> Kết quả chính thức sẽ được Bộ phận Giáo vụ kiểm tra và xác nhận khi kết thúc khóa học.</div></div></div>'
    );
  }

  if (navKey === "ielts") {
    return (
      '<div class="kicker">QUẢN LÝ CAM KẾT ĐẦU RA / CHỨNG CHỈ IELTS</div>' +
      '<div class="page-header"><div><h1>' + (u.role === "hv" ? "Đăng ký & Nộp chứng chỉ IELTS" : "Tiếp nhận chứng chỉ IELTS") + '</h1><p>Đăng ký xét kết quả IELTS chính thức (ngày thi trong 30 ngày kể từ thi thử cuối khóa) và nộp kết quả trong tối đa 2 tháng.</p></div></div>' +
      '<div class="stat-grid">' +
        '<div class="stat-card"><div class="stat-top"><div class="stat-val">30 ngày</div><div class="stat-icon">' + ic("calendar") + '</div></div><div class="stat-label">Thời hạn dự thi IELTS</div><div class="stat-sub">Kể từ ngày thi thử cuối khóa</div></div>' +
        '<div class="stat-card ok"><div class="stat-top"><div class="stat-val">02 tháng</div><div class="stat-icon">' + ic("award") + '</div></div><div class="stat-label">Thời hạn nộp chứng chỉ</div><div class="stat-sub">Kể từ ngày kết thúc khóa học</div></div>' +
      '</div>' +
      '<div class="card"><div class="empty-state">Chưa phát sinh hồ sơ chứng chỉ IELTS cần xác nhận trong kỳ hiện tại.</div></div>'
    );
  }

  if (navKey === "retake") {
    return (
      '<div class="kicker">QUẢN LÝ CAM KẾT ĐẦU RA / HỌC LẠI MIỄN PHÍ</div>' +
      '<div class="page-header"><div><h1>' + (u.role === "hv" ? "Đăng ký học lại miễn phí" : "Xét điều kiện học lại miễn phí") + '</h1><p>Học viên còn cam kết nhưng chưa đạt điểm mục tiêu được bảo lưu quyền học lại miễn phí 1 lần trong thời hạn 3 tháng.</p></div></div>' +
      '<div class="stat-grid">' +
        '<div class="stat-card"><div class="stat-top"><div class="stat-val">03 tháng</div><div class="stat-icon">' + ic("repeat") + '</div></div><div class="stat-label">Thời hạn bảo lưu quyền học lại</div><div class="stat-sub">Tính từ ngày có kết quả chưa đạt</div></div>' +
        '<div class="stat-card ok"><div class="stat-top"><div class="stat-val">02</div><div class="stat-icon">' + ic("users") + '</div></div><div class="stat-label">Lớp tương đương còn chỗ</div><div class="stat-sub">Sĩ số hiện dưới ngưỡng tối đa 17 HV</div></div>' +
      '</div>' +
      '<div class="card"><div class="empty-state">Danh sách đăng ký học lại miễn phí sẽ được mở ngay sau khi Giáo vụ xác nhận kết quả xét cam kết cuối khóa.</div></div>'
    );
  }

  // Báo cáo (Dashboard cho Giáo vụ / COO)
  var isCoo = u.role === "coo";
  return (
    '<div class="kicker">' + (isCoo ? "BAN QUẢN LÝ / BÁO CÁO TOÀN TRUNG TÂM" : "GIÁO VỤ / BÁO CÁO CƠ SỞ") + '</div>' +
    '<div class="page-header"><div><h1>' + (isCoo ? "Báo cáo tổng hợp toàn trung tâm" : "Báo cáo đào tạo cơ sở Chùa Bộc") + '</h1><p>Tổng hợp tình hình học tập, tỷ lệ duy trì cam kết đầu ra và số lượng học viên học lại theo quý.</p></div></div>' +
    '<div class="stat-grid">' +
      '<div class="stat-card"><div class="stat-top"><div class="stat-val">' + (isCoo ? "1.500" : "412") + '</div><div class="stat-icon">' + ic("users") + '</div></div><div class="stat-label">Học viên đang theo học</div><div class="stat-sub">' + (isCoo ? "Trên toàn 5 cơ sở SkillUp" : "38 lớp hoạt động tại cơ sở") + '</div></div>' +
      '<div class="stat-card ok"><div class="stat-top"><div class="stat-val">88.4%</div><div class="stat-icon">' + ic("shield") + '</div></div><div class="stat-label">Tỷ lệ đủ điều kiện cam kết</div><div class="stat-sub">Đạt chuyên cần, BTVN &amp; thi thử</div></div>' +
      '<div class="stat-card warn"><div class="stat-top"><div class="stat-val">' + (isCoo ? "6.2%" : "5.4%") + '</div><div class="stat-icon">' + ic("repeat") + '</div></div><div class="stat-label">Tỷ lệ đăng ký học lại miễn phí</div><div class="stat-sub">Trong giới hạn bảo lưu 3 tháng</div></div>' +
    '</div>' +
    '<div class="card-table-shell">' +
      '<div class="card-table-head"><h3 class="card-title">Tổng hợp theo lớp đào tạo</h3></div>' +
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>Lớp học</th><th>Sĩ số</th><th>Lịch học</th><th>Giảng viên</th><th>Trạng thái</th></tr></thead><tbody>' +
        DB.classes.map(function (c) {
          var t = c.staff.length ? getUser(c.staff[0]) : null;
          var act = c.students.filter(function (s) { return !s.droppedAt; }).length;
          return '<tr><td><b>' + esc(c.name) + '</b><div class="text-muted" style="font-size:11.5px;">' + esc(c.id) + '</div></td><td><b>' + act + '</b> / 17</td><td class="text-sm">Thứ ' + esc(c.schedule) + ' · ' + esc(c.timeSlot) + '</td><td class="text-sm">' + (t ? esc(t.name) : "—") + '</td><td>' + (c.ended ? '<span class="chip chip-muted">Đã kết thúc</span>' : '<span class="chip chip-dot chip-ok">Đang diễn ra</span>') + '</td></tr>';
        }).join("") +
      '</tbody></table></div>' +
    '</div>'
  );
}

function toggleSidebar() {
  UI.sidebarCollapsed = !UI.sidebarCollapsed;
  try { localStorage.setItem("skillup_sidebar_collapsed", UI.sidebarCollapsed ? "1" : "0"); } catch (e) {}
  render();
}

/* ==================== App Shell ==================== */
function renderAppView() {
  var u = currentUser();
  var unreadCount = DB.notifications.filter(function (n) { return n.to === u.id && !n.read; }).length;

  var pendingKnCount = knGetVisibleComplaints(u).filter(function (c) { return c.status === "Chờ xử lý"; }).length;
  var staffNeedCount = isStaffRole(u.role)
    ? DB.sessions.filter(function (s) {
        var cl = getClass(s.classId);
        return cl && cl.staff.indexOf(u.id) !== -1 && getSessionGroup(s) === "need";
      }).length
    : 0;

  var navGroups = [];
  if (isStaffRole(u.role)) {
    navGroups = [
      {
        title: "Giảng dạy & Lớp học",
        items: [
          { key: "overview", icon: "home", label: "Tổng quan & Báo cáo", badge: 0 },
          { key: "courses", icon: "book", label: "Quản lý khóa học", badge: 0 },
          { key: "classes", icon: "book", label: "Lớp học phụ trách", badge: 0 },
          { key: "attendance", icon: "checkBox", label: "Điểm danh", badge: staffNeedCount, warn: true },
          { key: "audit", icon: "history", label: "Lịch sử điều chỉnh", badge: 0 },
          { key: "homework", icon: "clipboard", label: "Bài tập về nhà", badge: typeof hwCountPendingForUser === "function" ? hwCountPendingForUser(u) : 0, warn: true },
          { key: "exams", icon: "file", label: "Kết quả kiểm tra", badge: 0 },
          { key: "makeup", icon: "video", label: "Lịch học bù", badge: 0 }
        ]
      },
      {
        title: "Phối hợp & Xử lý",
        items: [
          { key: "complaints", icon: "msg", label: "Quản lý khiếu nại", badge: pendingKnCount, warn: true }
        ]
      }
    ];
  } else if (u.role === "hv") {
    navGroups = [
      {
        title: "Học tập",
        items: [
          { key: "overview", icon: "home", label: "Tổng quan", badge: 0 },
          { key: "courses", icon: "book", label: "Quản lý khóa học", badge: 0 },
          { key: "classes", icon: "book", label: "Lớp học & Lịch học", badge: 0 },
          { key: "attendance", icon: "checkBox", label: "Điểm danh", badge: 0 },
          { key: "homework", icon: "clipboard", label: "Bài tập về nhà", badge: typeof hwCountPendingForUser === "function" ? hwCountPendingForUser(u) : 0, warn: true },
          { key: "exams", icon: "file", label: "Kết quả kiểm tra", badge: 0 },
          { key: "makeup", icon: "video", label: "Đăng ký học bù", badge: 0 }
        ]
      },
      {
        title: "Hỗ trợ & Cam kết",
        items: [
          { key: "complaints", icon: "msg", label: "Khiếu nại", badge: pendingKnCount, warn: false },
          { key: "commitment", icon: "shield", label: "Cam kết đầu ra", badge: 0 },
          { key: "ielts", icon: "award", label: "Chứng chỉ IELTS", badge: 0 },
          { key: "retake", icon: "repeat", label: "Đăng ký học lại", badge: 0 }
        ]
      }
    ];
  } else if (u.role === "gvu" || u.role === "gvt") {
    navGroups = [
      {
        title: "Quản trị người dùng",
        items: [
          { key: "users", icon: "users", label: "Quản lý người dùng", badge: 0 }
        ]
      },
      {
        title: "Quản lý đào tạo",
        items: [
          { key: "reports", icon: "barChart", label: "Báo cáo cơ sở", badge: 0 },
          { key: "courses", icon: "book", label: "Quản lý khóa học", badge: 0 },
          { key: "classes", icon: "book", label: "Quản lý lớp học", badge: 0 },
          { key: "attendance", icon: "checkBox", label: "Điểm danh", badge: 0 },
          { key: "homework", icon: "clipboard", label: "Bài tập về nhà", badge: typeof hwCountPendingForUser === "function" ? hwCountPendingForUser(u) : 0, warn: true },
          { key: "exams", icon: "file", label: "Kết quả kiểm tra", badge: 0 },
          { key: "makeup", icon: "video", label: "Điều phối học bù", badge: 0 }
        ]
      },
      {
        title: "Khiếu nại & Cam kết",
        items: [
          { key: "complaints", icon: "msg", label: "Quản lý khiếu nại", badge: pendingKnCount, warn: true },
          { key: "commitment", icon: "shield", label: "Xét cam kết đầu ra", badge: 0 },
          { key: "ielts", icon: "award", label: "Chứng chỉ IELTS", badge: 0 },
          { key: "retake", icon: "repeat", label: "Quản lý đăng ký học", badge: 0 }
        ]
      }
    ];
  } else {
    navGroups = [
      {
        title: "Điều hành hệ thống",
        items: [
          { key: "reports", icon: "barChart", label: "Báo cáo toàn trung tâm", badge: 0 }
        ]
      }
    ];
  }

  var spaceLabel = isStaffRole(u.role) ? "KHÔNG GIAN NHÂN SỰ LỚP" : u.role === "hv" ? "KHÔNG GIAN HỌC VIÊN" : u.role === "gvt" ? "KHÔNG GIAN GIÁO VỤ TRƯỞNG" : u.role === "gvu" ? "KHÔNG GIAN GIÁO VỤ" : "KHÔNG GIAN BAN QUẢN LÝ";
  var spaceBread = isStaffRole(u.role) ? "Không gian nhân sự lớp" : u.role === "hv" ? "Không gian học viên" : u.role === "gvt" ? "Không gian giáo vụ trưởng" : u.role === "gvu" ? "Không gian giáo vụ" : "Không gian Ban quản lý";

  var titleMap = {
    overview: isStaffRole(u.role) ? "Tổng quan & Báo cáo" : "Tổng quan",
    users: "Quản lý người dùng",
    courses: "Quản lý khóa học",
    classes: u.role === "hv" ? "Lớp học & Lịch học" : isStaffRole(u.role) ? "Lớp học phụ trách" : "Quản lý lớp học",
    attendance: "Điểm danh",
    audit: "Lịch sử điều chỉnh",
    homework: "Bài tập về nhà",
    exams: "Kết quả kiểm tra",
    makeup: u.role === "hv" ? "Đăng ký học bù" : (u.role === "gvu" || u.role === "gvt") ? "Điều phối học bù" : "Lịch học bù",
    complaints: u.role === "hv" ? "Khiếu nại" : "Quản lý khiếu nại",
    commitment: u.role === "hv" ? "Cam kết đầu ra" : "Xét cam kết đầu ra",
    ielts: "Chứng chỉ IELTS",
    retake: u.role === "hv" ? "Đăng ký học lại" : "Quản lý đăng ký học",
    reports: u.role === "coo" ? "Báo cáo toàn trung tâm" : "Báo cáo cơ sở",
    profile: "Thông tin tài khoản",
    password: "Đổi mật khẩu",
    notifications: "Trung tâm thông báo"
  };
  var topTitle = titleMap[UI.nav] || "Điểm danh";
  var subCrumb = "";
  if (UI.nav === "users") {
    if (UI.userMgmt.mode === "create") subCrumb = "Thêm người dùng";
    else if (UI.userMgmt.mode === "detail" && UI.userMgmt.selectedId) subCrumb = "Chi tiết " + UI.userMgmt.selectedId;
    else if (UI.userMgmt.mode === "edit" && UI.userMgmt.selectedId) subCrumb = "Chỉnh sửa " + UI.userMgmt.selectedId;
    else if (UI.userMgmt.mode === "audit") subCrumb = "Lịch sử chỉnh sửa";
  } else if (UI.nav === "profile") {
    if (UI.prof && UI.prof.mode === "edit") subCrumb = "Chỉnh sửa";
  } else if (UI.nav === "courses") {
    if (UI.courses && UI.courses.mode === "create") subCrumb = "Thêm khóa học";
    else if (UI.courses && UI.courses.mode === "edit") subCrumb = "Sửa khóa học";
    else if (UI.courses && UI.courses.mode === "detail") subCrumb = "Chi tiết khóa học";
    else if (UI.courses && UI.courses.mode === "audit") subCrumb = "Lịch sử chỉnh sửa";
  } else if (UI.nav === "classes" && UI.cls) {
    if (UI.cls.mode === "create") subCrumb = "Tạo lớp mới";
    else if (UI.cls.mode === "edit") subCrumb = "Chỉnh sửa lớp";
    else if (UI.cls.mode === "detail" && UI.cls.selectedId) subCrumb = UI.cls.selectedId;
    else if (UI.cls.mode === "import") subCrumb = "Nhập danh sách học viên";
    else if (UI.cls.mode === "add_student") subCrumb = "Thêm học viên";
    else if (UI.cls.topTab === "holidays") subCrumb = "Lịch nghỉ chung";
    else if (UI.cls.topTab === "logs") subCrumb = "Lịch sử điều chỉnh";
  } else if (UI.nav === "retake" && UI.retake) {
    if (UI.retake.gvtMode === "create") subCrumb = "Tạo đợt mới";
    else if (UI.retake.gvtMode === "preview") subCrumb = "Xem trước đợt";
    else if (UI.retake.gvtMode === "notify" && UI.retake.selectedWindowId) subCrumb = UI.retake.selectedWindowId;
  } else if (UI.nav === "complaints") {
    if (UI.complaint.mode === "create") subCrumb = "Gửi khiếu nại mới";
    else if (UI.complaint.mode === "detail" && UI.complaint.selectedCode) subCrumb = UI.complaint.selectedCode;
  } else if (UI.nav === "homework") {
    if (UI.hw && UI.hw.classId) {
      var hwCls = getClass(UI.hw.classId);
      if (hwCls) subCrumb = hwCls.name;
    }
  } else if (UI.nav === "attendance") {
    if (isStaffRole(u.role) && UI.staff.classId) {
      var stCls = getClass(UI.staff.classId);
      if (stCls) subCrumb = stCls.name;
    } else if (u.role === "hv" && UI.student.classId) {
      var hvCls = getClass(UI.student.classId);
      if (hvCls) subCrumb = hvCls.name;
    }
  }

  var mainContent = "";
  if (UI.nav === "password") {
    mainContent = renderChangePasswordView();
  } else if (UI.nav === "notifications") {
    mainContent = renderNotificationsPage(u);
  } else if (UI.nav === "profile") {
    mainContent = typeof renderAccountProfileHub === "function" ? renderAccountProfileHub() : renderProfileView();
  } else if (UI.nav === "users" && usrCanManageUsers(u)) {
    mainContent = renderUserManagementHub(u);
  } else if (UI.nav === "complaints") {
    mainContent = renderComplaintsHub();
  } else if (UI.nav === "courses" && typeof renderCoursesHub === "function") {
    mainContent = renderCoursesHub(u);
  } else if (UI.nav === "homework" && typeof renderHomeworkHub === "function") {
    mainContent = renderHomeworkHub(u);
  } else if (UI.nav === "classes" && typeof renderClassesHub === "function") {
    mainContent = renderClassesHub(u);
  } else if (UI.nav === "retake" && typeof renderRetakeHub === "function") {
    mainContent = renderRetakeHub(u);
  } else if (["classes", "exams", "makeup", "commitment", "ielts", "retake", "reports"].indexOf(UI.nav) !== -1) {
    mainContent = renderPvdModuleView(UI.nav, u);
  } else if (isStaffRole(u.role)) {
    mainContent = UI.nav === "overview" ? renderStaffOverview(u) : UI.nav === "audit" ? renderStaffAllAuditView(u) : renderStaffView();
  } else if (u.role === "hv") {
    mainContent = UI.nav === "overview" ? renderStudentOverview(u) : renderStudentAttendanceView();
  } else if (u.role === "gvu" || u.role === "gvt") {
    mainContent = renderGiaoVuNoticeView();
  } else {
    mainContent = renderPvdModuleView("reports", u);
  }

  var sideMenuHtml = navGroups.map(function (grp) {
    return (
      '<div class="nav-group-label">' + esc(grp.title) + '</div>' +
      grp.items.map(function (it) {
        return '<button class="nav-item ' + (UI.nav === it.key ? "active" : "") + '" title="' + esc(it.label) + '" onclick="navigateTo(\'' + it.key + '\')"><span class="nav-item-left">' + ic(it.icon) + '<span class="nav-label-txt">' + esc(it.label) + '</span></span>' + (it.badge > 0 ? '<span class="nav-badge ' + (it.warn ? "warn" : "") + '">' + it.badge + '</span>' : '') + '</button>';
      }).join("")
    );
  }).join("");

  var homeNavKey = u.role === "gvt" ? "users" : (u.role === "gvu" || u.role === "coo") ? "reports" : "overview";

  return (
    '<div class="app-shell">' +
      '<aside class="sidebar noprint ' + (UI.sidebarCollapsed ? "is-collapsed" : "") + '">' +
        '<div class="side-brand-bar">' +
          '<div class="side-brand-link" onclick="navigateTo(\'' + homeNavKey + '\')" title="SkillUp Academy">' +
            '<div class="side-brand-badge">S</div>' +
            '<div class="brand-wordmark">SkillUp Academy</div>' +
          '</div>' +
          '<button type="button" class="side-toggle-btn" onclick="toggleSidebar()" title="' + (UI.sidebarCollapsed ? "Mở rộng menu" : "Thu gọn menu") + '" aria-label="' + (UI.sidebarCollapsed ? "Mở rộng menu" : "Thu gọn menu") + '">' + ic("panelLeft") + '</button>' +
        '</div>' +
        '<div class="side-space-pill">' + spaceLabel + '</div>' +
        '<div class="side-nav-scroll">' + sideMenuHtml + '</div>' +
        '<div class="side-footer">' +
          '<button class="nav-item ' + (UI.nav === "profile" ? "active" : "") + '" title="Thông tin tài khoản" onclick="navigateTo(\'profile\')"><span class="nav-item-left">' + ic("user") + '<span class="nav-label-txt">Thông tin tài khoản</span></span></button>' +
          '<button class="nav-item ' + (UI.nav === "password" ? "active" : "") + '" title="Đổi mật khẩu" onclick="navigateTo(\'password\')"><span class="nav-item-left">' + ic("key") + '<span class="nav-label-txt">Đổi mật khẩu</span></span></button>' +
          '<button class="nav-item" title="Đăng xuất" onclick="openLogoutConfirmModal()"><span class="nav-item-left">' + ic("logout") + '<span class="nav-label-txt">Đăng xuất</span></span></button>' +
        '</div>' +
      '</aside>' +
      '<div class="main-area">' +
        '<header class="topbar noprint">' +
          '<div class="topbar-left">' +
            '<button type="button" class="ghost-icon-btn" onclick="navigateTo(\'' + homeNavKey + '\')" title="Về trang chủ">' + ic("home") + '</button>' +
            '<span>' + spaceBread + '</span><span class="topbar-sep">/</span><span class="topbar-title">' + esc(topTitle) + '</span>' + (subCrumb ? '<span class="topbar-sep">/</span><span class="topbar-title" style="color:var(--primary);">' + esc(subCrumb) + '</span>' : '') +
          '</div>' +
          '<div class="topbar-right">' +
            '<button class="ghost-icon-btn" onclick="openNotifDrawer()" title="Thông báo">' + ic("bell") + (unreadCount ? '<span class="notif-dot"></span>' : '') + '</button>' +
            '<button class="ghost-icon-btn" onclick="toggleTheme()" title="Đổi giao diện Sáng / Tối">' + ic(UI.theme === "dark" ? "sun" : "moon") + '</button>' +
            '<div class="topbar-user-pill" onclick="navigateTo(\'profile\')" title="Chỉnh sửa thông tin cá nhân"><div class="user-text-block"><b>' + esc(u.name) + '</b><span>' + esc(u.id) + ' · ' + ROLE_SHORT[u.role] + '</span></div><div class="topbar-avatar">' + esc(initials(u.name)) + '</div></div>' +
          '</div>' +
        '</header>' +
        '<main class="content">' + mainContent + '</main>' +
      '</div>' +
    '</div>' +
    (UI.modal || "") +
    (UI.drawer === "notif" ? renderNotifDrawer() : "")
  );
}

function formatVnDateTimeInputText(el) {
  var val = (el && el.value) ? String(el.value).trim() : "";
  if (el && el.type === "date") {
    var md = val.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (md) return { text: md[3] + "/" + md[2] + "/" + md[1], empty: false };
    return { text: "dd/mm/yyyy", empty: true };
  }
  if (el && el.type === "time") {
    var mt = val.match(/^(\d{2}):(\d{2})/);
    if (mt) return { text: mt[1] + ":" + mt[2], empty: false };
    return { text: "--:--", empty: true };
  }
  if (el && el.type === "datetime-local") {
    var mdt = val.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
    if (mdt) return { text: mdt[3] + "/" + mdt[2] + "/" + mdt[1] + " " + mdt[4] + ":" + mdt[5], empty: false };
    return { text: "dd/mm/yyyy --:--", empty: true };
  }
  return { text: val, empty: !val };
}

function updateVnDateTimeLabel(el) {
  if (!el || !el.parentNode || !el.parentNode.classList || !el.parentNode.classList.contains("vn-dt-wrap")) return;
  var lbl = el.parentNode.querySelector(".vn-dt-label");
  if (!lbl) return;
  var info = formatVnDateTimeInputText(el);
  lbl.textContent = info.text;
  lbl.classList.toggle("is-placeholder", info.empty);
  lbl.classList.toggle("is-disabled", !!(el.disabled || el.readOnly));
}

function syncVnDateTimeInputs() {
  if (typeof document === "undefined" || !document.querySelectorAll) return;
  var root = $("root");
  if (!root || !root.querySelectorAll) return;
  var inputs = root.querySelectorAll('input[type="date"], input[type="time"], input[type="datetime-local"]');
  for (var i = 0; i < inputs.length; i++) {
    var el = inputs[i];
    if (!el.parentNode) continue;
    if (!el.parentNode.classList || !el.parentNode.classList.contains("vn-dt-wrap")) {
      var wrap = document.createElement("span");
      wrap.className = "vn-dt-wrap";
      if (el.style && el.style.width) {
        wrap.style.width = el.style.width;
        el.style.width = "100%";
      }
      el.parentNode.insertBefore(wrap, el);
      wrap.appendChild(el);
      var lbl = document.createElement("span");
      lbl.className = "vn-dt-label";
      wrap.appendChild(lbl);
      el.classList.add("vn-dt-native");
      if (!el.dataset.vnDtBound) {
        el.dataset.vnDtBound = "1";
        el.addEventListener("input", function () { updateVnDateTimeLabel(this); });
        el.addEventListener("change", function () { updateVnDateTimeLabel(this); });
        el.addEventListener("click", function () {
          try {
            if (!this.disabled && !this.readOnly && typeof this.showPicker === "function") {
              this.showPicker();
            }
          } catch (ex) {}
        });
      }
    }
    updateVnDateTimeLabel(el);
  }
}

function render() {
  var root = $("root");
  if (!root) return;
  var activeEl = document.activeElement;
  var focusIds = ["staff-search", "class-search", "kn-search", "usr-search", "hw-search", "crs-search", "crs-mat-search", "crs-detail-mat-search", "slog-search"];
  var focusId = activeEl && focusIds.indexOf(activeEl.id) !== -1 ? activeEl.id : null;
  var selStart = focusId ? activeEl.selectionStart : null;
  var selEnd = focusId ? activeEl.selectionEnd : null;

  if (UI.view === "login") {
    root.innerHTML = renderLoginView() + (UI.modal || "");
  } else if (UI.view === "forgot") {
    root.innerHTML = renderForgotView() + (UI.modal || "");
  } else {
    var cu = currentUser();
    if (cu && cu.mustChangePass) {
      root.innerHTML = renderForcedChangePasswordAuthView() + (UI.modal || "");
    } else {
      root.innerHTML = renderAppView();
    }
    if (UI.nav === "password" || (cu && cu.mustChangePass)) bindPasswordChecklist("cp-np");
  }

  syncVnDateTimeInputs();

  if (focusId) {
    var restored = $(focusId);
    if (restored) {
      restored.focus();
      if (selStart != null && restored.setSelectionRange) restored.setSelectionRange(selStart, selEnd);
    }
  }
}

function applyInitialStateParam() {
  try {
    if (typeof window === "undefined" || !window.location || !window.location.search) return;
    var params = new URLSearchParams(window.location.search);
    var st = params.get("state");
    var sc = params.get("screen");

    if (sc) {
      if (sc.indexOf("hw_") === 0 && typeof hwApplyScreenParam === "function" && hwApplyScreenParam(sc)) {
        return;
      }
      if (sc.indexOf("crs_") === 0 && typeof crsApplyScreenParam === "function" && crsApplyScreenParam(sc)) {
        return;
      }
      if (sc.indexOf("acc_") === 0 && typeof profApplyScreenParam === "function" && profApplyScreenParam(sc)) {
        return;
      }
      if ((sc.indexOf("cls_") === 0 || sc.indexOf("retake_") === 0) && typeof handleClassesScreenRoute === "function" && handleClassesScreenRoute(sc)) {
        return;
      }
      if (sc === "notif_gvt" || sc === "notif_gvu" || sc === "notif_nsl" || sc === "notif_hv") {
        var uidMap = { notif_gvt: "GVT001", notif_gvu: "GVU001", notif_nsl: "GV001", notif_hv: "HV001" };
        loginAs(getUser(uidMap[sc]));
        UI.notifFilter = "all";
        navigateTo("notifications");
        return;
      }
      if (sc === "notif_drawer") {
        loginAs(getUser("GVU001"));
        navigateTo("classes");
        UI.notifFilter = "all";
        openNotifDrawer();
        return;
      }
      if (sc === "logout_confirm" || sc === "logout_unsaved") {
        loginAs(getUser("HV001"));
        navigateTo("profile");
        if (typeof profOpenEditScreen === "function") profOpenEditScreen(getUser("HV001"));
        openLogoutConfirmModal();
        return;
      }
      if (sc === "session_warn") {
        loginAs(getUser("HV001"));
        openSessionExpiringModal(115);
        return;
      }
      if (sc === "session_invalid_pw") {
        loginAs(getUser("HV001"));
        openSessionInvalidModal("password");
        return;
      }
      if (sc === "session_invalid_device") {
        loginAs(getUser("HV001"));
        openSessionInvalidModal("device");
        return;
      }
      if (sc === "logout_done") {
        UI.rememberedId = null;
        confirmLogout("Bạn đã đăng xuất khỏi hệ thống thành công. Vui lòng đăng nhập lại để tiếp tục.", "ok");
        return;
      }
      if (sc === "staff_classes") {
        loginAs(getUser("GV001"));
        navigateTo("attendance");
      } else if (sc === "staff_need") {
        loginAs(getUser("GV001"));
        staffSelectClass("IELTS-65-K12");
      } else if (sc === "staff_soon") {
        loginAs(getUser("GV001"));
        staffSelectClass("IELTS-65-K12");
        staffSetTab("soon");
      } else if (sc === "staff_soon_detail") {
        loginAs(getUser("GV001"));
        staffJumpToSession("IELTS-65-K12", "IELTS-65-K12-B6");
      } else if (sc === "staff_pdf") {
        loginAs(getUser("GV001"));
        staffJumpToSession("IELTS-65-K12", "IELTS-65-K12-B5");
        openExportPDFModal("IELTS-65-K12-B5");
      } else if (sc === "staff_take") {
        loginAs(getUser("GV001"));
        staffJumpToSession("IELTS-65-K12", "IELTS-65-K12-B5");
        UI.staff.ticks = { HV001: true, HV002: true, HV003: true, HV005: true };
        render();
      } else if (sc === "staff_save_confirm") {
        loginAs(getUser("GV001"));
        staffJumpToSession("IELTS-65-K12", "IELTS-65-K12-B5");
        UI.staff.ticks = { HV001: true, HV002: true, HV003: true, HV005: true };
        openSaveAttendanceConfirm("IELTS-65-K12-B5");
      } else if (sc === "staff_hist_sessions") {
        loginAs(getUser("GV001"));
        staffSelectClass("IELTS-65-K12");
        staffSetTab("hist");
        staffSetHistMode("session");
      } else if (sc === "staff_hist_students") {
        loginAs(getUser("GV001"));
        staffSelectClass("IELTS-65-K12");
        staffSetTab("hist");
        staffSetHistMode("student");
      } else if (sc === "staff_hist_matrix") {
        loginAs(getUser("GV001"));
        staffSelectClass("IELTS-65-K12");
        staffSetTab("hist");
        staffSetHistMode("session");
      } else if (sc === "staff_session_hist") {
        loginAs(getUser("GV001"));
        staffJumpToSession("IELTS-65-K12", "IELTS-65-K12-B2");
      } else if (sc === "staff_att_detail_modal") {
        loginAs(getUser("GV001"));
        staffJumpToSession("IELTS-65-K12", "IELTS-65-K12-B4");
        openAttendanceDetailModal("IELTS-65-K12-B4", "HV001");
      } else if (sc === "staff_adjust") {
        loginAs(getUser("GV001"));
        staffJumpToSession("IELTS-65-K12", "IELTS-65-K12-B4");
        openAdjustModal("IELTS-65-K12-B4", "HV001");
      } else if (sc === "staff_adjust_err") {
        loginAs(getUser("GV001"));
        staffJumpToSession("IELTS-65-K12", "IELTS-65-K12-B4");
        openAdjustModal("IELTS-65-K12-B4", "HV001");
        setFormMsg("Vui lòng nhập lý do điều chỉnh điểm danh.", "er");
      } else if (sc === "staff_conflict") {
        loginAs(getUser("GV001"));
        staffJumpToSession("IELTS-65-K12", "IELTS-65-K12-B4");
        var s4 = getSession("IELTS-65-K12-B4");
        UI.adjDraft = { sessionId: s4.id, studentId: "HV001", loadedVersion: s4.version - 1 };
        UI.modal =
          '<div class="modal-backdrop">' +
            '<div class="modal-box">' +
              '<div class="modal-head"><h3>Dữ liệu đã được cập nhật</h3><button class="icon-btn" onclick="closeModal()">' + ic("x") + '</button></div>' +
              '<div class="alert alert-er mb-16">' + ic("alert") + '<div><b>Không thể lưu thay đổi trên phiên bản cũ.</b><br>Dữ liệu điểm danh của buổi học này đã được người khác cập nhật kể từ lần tải gần nhất.<br>Cập nhật mới nhất bởi <b>Phạm Gia Huy</b> – trạng thái hiện tại: <b>Có mặt</b>.</div></div>' +
              '<p class="text-muted">Vui lòng tải lại dữ liệu mới nhất trước khi tiếp tục chỉnh sửa.</p>' +
              '<div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">Đóng</button><button class="btn btn-primary" onclick="openAdjustModal(\'IELTS-65-K12-B4\',\'HV001\')">Tải lại dữ liệu mới nhất</button></div>' +
            '</div>' +
          '</div>';
        render();
      } else if (sc === "staff_audit") {
        loginAs(getUser("GV001"));
        UI.nav = "audit";
        render();
      } else if (sc === "hv_classes") {
        loginAs(getUser("HV001"));
        navigateTo("attendance");
      } else if (sc === "hv_overview") {
        loginAs(getUser("HV001"));
        UI.nav = "overview";
        render();
      } else if (sc === "hv_attendance") {
        loginAs(getUser("HV001"));
        studentSelectClass("IELTS-65-K12");
      } else if (sc === "hv_warning") {
        loginAs(getUser("HV002"));
        studentSelectClass("IELTS-65-K12");
      } else if (sc === "hv_dropped") {
        loginAs(getUser("HV004"));
        studentSelectClass("IELTS-65-K12");
      } else if (sc === "kn_hv_list") {
        loginAs(getUser("HV001"));
        navigateTo("complaints");
      } else if (sc === "kn_hv_form_att") {
        loginAs(getUser("HV001"));
        knOpenCreateForm("attendance");
      } else if (sc === "kn_hv_form_att_multi") {
        loginAs(getUser("HV001"));
        var nowMs = Date.now();
        var k12Cls = getClass("IELTS-65-K12");
        if (k12Cls && !DB.sessions.some(function (s) { return s.id === "SES-K12-MULTI-1"; })) {
          DB.sessions.push(
            { id: "SES-K12-MULTI-1", classId: "IELTS-65-K12", no: 5, topic: "Writing Task 2 – Opinion & Discussion Essay", startTime: nowMs - 4 * DAY_MS, savedAt: nowMs - 4 * DAY_MS + 2 * HOUR_MS, status: "saved", savedBy: "GV001", results: { HV001: "A" }, codes: { HV001: "WR52B4" }, auditLogs: [] },
            { id: "SES-K12-MULTI-2", classId: "IELTS-65-K12", no: 6, topic: "Reading – Matching Headings & Summary", startTime: nowMs - 3 * DAY_MS, savedAt: nowMs - 3 * DAY_MS + 2 * HOUR_MS, status: "saved", savedBy: "GV001", results: { HV001: "A" }, codes: { HV001: "RD68K3" }, auditLogs: [] },
            { id: "SES-K12-MULTI-3", classId: "IELTS-65-K12", no: 7, topic: "Listening – Map & Diagram Labelling", startTime: nowMs - 1 * DAY_MS, savedAt: nowMs - 1 * DAY_MS + 2 * HOUR_MS, status: "saved", savedBy: "GV002", results: { HV001: "A" }, codes: { HV001: "LS71N9" }, auditLogs: [] }
          );
        }
        knOpenCreateForm("attendance");
      } else if (sc === "kn_hv_form_exam") {
        loginAs(getUser("HV001"));
        knOpenCreateForm("exam");
      } else if (sc === "kn_hv_form_other") {
        loginAs(getUser("HV001"));
        knOpenCreateForm("other");
      } else if (sc === "kn_hv_form_err") {
        loginAs(getUser("HV001"));
        knOpenCreateForm("attendance");
        knSubmitComplaint();
      } else if (sc === "hv_att_detail") {
        loginAs(getUser("HV001"));
        navigateTo("attendance");
        studentSelectClass("IELTS-65-K12");
      } else if (sc === "hv_attendance_locked") {
        loginAs(getUser("HV001"));
        navigateTo("attendance");
        var sAttL = DB.sessions.find(function (s) { return s.classId === "IELTS-65-K12" && s.no === 4; });
        if (sAttL) {
          if (!DB.attVerifyLocked) DB.attVerifyLocked = {};
          DB.attVerifyLocked["HV001_" + sAttL.id] = true;
          UI.complaint.attemptMap[sAttL.id] = 3;
        }
        studentSelectClass("IELTS-65-K12");
      } else if (sc === "kn_hv_att_modal") {
        loginAs(getUser("HV001"));
        navigateTo("attendance");
        studentSelectClass("IELTS-65-K12");
        var sAttM = DB.sessions.find(function (s) { return s.classId === "IELTS-65-K12" && s.no === 4; });
        if (sAttM) knOpenAttVerifyModal("IELTS-65-K12", sAttM.id);
      } else if (sc === "kn_hv_att_retry") {
        loginAs(getUser("HV001"));
        knOpenCreateForm("attendance");
        UI.complaint.draft.detail = "Em có mặt tại Buổi 4 và đã nhận phiếu mã trực tiếp nhưng hệ thống đang hiển thị Vắng.";
        var sAttR = DB.sessions.find(function (s) { return s.classId === "IELTS-65-K12" && s.no === 4; });
        if (sAttR) {
          UI.complaint.attemptMap[sAttR.id] = 1;
          knOpenAttVerifyModal("IELTS-65-K12", sAttR.id, {
            detail: UI.complaint.draft.detail,
            warnMsg: "Mã định danh không chính xác. Vui lòng kiểm tra lại phiếu mã định danh và nhập lại (còn 2/3 lượt)."
          });
        }
      } else if (sc === "kn_hv_att_fail") {
        loginAs(getUser("HV001"));
        navigateTo("complaints");
        knOpenResultPopup("er", "Xử lý không thành công", "Mã định danh không chính xác và bạn đã hết 3/3 lượt nhập cho buổi học này. Hệ thống đã ghi nhận khiếu nại KN-2026-001 với trạng thái Xử lý không thành công.", "KN-2026-001");
      } else if (sc === "kn_hv_att_adjusted") {
        loginAs(getUser("HV001"));
        navigateTo("complaints");
        knOpenResultPopup("ok", "Đã xử lý khiếu nại thành công", "Mã định danh hợp lệ. Hệ thống đã tự động cập nhật kết quả điểm danh Buổi 4 từ Vắng sang Có mặt, lưu lịch sử điều chỉnh và gửi thông báo cho bạn cùng Nhân sự lớp.", "KN-2026-001");
      } else if (sc === "kn_hv_att_ok") {
        loginAs(getUser("HV001"));
        navigateTo("complaints");
        knOpenResultPopup("ok", "Đối chiếu hoàn tất", "Mã định danh hợp lệ. Kết quả điểm danh Buổi 2 của bạn hiện đã chính xác (Có mặt) nên hệ thống giữ nguyên kết quả và ghi nhận khiếu nại đã được xử lý.", "KN-2026-001");
      } else if (sc === "kn_staff_list") {
        loginAs(getUser("GV001"));
        navigateTo("complaints");
      } else if (sc === "kn_staff_overdue") {
        loginAs(getUser("GV001"));
        navigateTo("complaints");
        UI.complaint.filterStatus = "overdue";
        render();
      } else if (sc === "kn_staff_detail") {
        loginAs(getUser("GV001"));
        knOpenDetail("KN-2026-002");
      } else if (sc === "kn_staff_detail_overdue") {
        loginAs(getUser("GV001"));
        knOpenDetail("KN-2026-007");
      } else if (sc === "kn_gvu_list") {
        loginAs(getUser("GVU001"));
        navigateTo("complaints");
      } else if (sc === "kn_gvu_overdue") {
        loginAs(getUser("GVU001"));
        navigateTo("complaints");
        UI.complaint.filterStatus = "overdue";
        render();
      } else if (sc === "kn_gvt_overdue") {
        loginAs(getUser("GVT001"));
        navigateTo("complaints");
        UI.complaint.filterStatus = "overdue";
        render();
      } else if (sc === "kn_gvt_remind_email") {
        loginAs(getUser("GVT001"));
        navigateTo("complaints");
        UI.complaint.filterStatus = "overdue";
        render();
        knGvtRemindHandler("KN-2026-007");
      } else if (sc === "kn_gvu_detail") {
        loginAs(getUser("GVU001"));
        knOpenDetail("KN-2026-005");
      } else if (sc === "kn_hv_detail_done") {
        loginAs(getUser("HV001"));
        knOpenDetail("KN-2026-003");
      } else if (sc === "kn_hv_detail_pending") {
        loginAs(getUser("HV001"));
        knOpenDetail("KN-2026-002");
      } else if (sc === "kn_hv_detail_overdue") {
        loginAs(getUser("HV001"));
        knOpenDetail("KN-2026-008");
      } else if (sc === "coo_dashboard") {
        loginAs(getUser("COO001"));
      } else if (sc === "usr_list") {
        loginAs(getUser("GVT001"));
        navigateTo("users");
      } else if (sc === "usr_add_gvu") {
        loginAs(getUser("GVT001"));
        usrOpenCreate("gvu");
      } else if (sc === "usr_add_gvu_err") {
        loginAs(getUser("GVT001"));
        usrOpenCreate("gvu");
        UI.userMgmt.draft.name = "Nguyễn Thị Mai Anh";
        UI.userMgmt.draft.email = "nam.dp@skillup.edu.vn";
        UI.userMgmt.draft.phone = "";
        render();
        usrSubmitCreate();
      } else if (sc === "usr_add_gv") {
        loginAs(getUser("GVT001"));
        usrOpenCreate("staff");
        usrSelectMaxCourse("Khóa 4: Tiền nâng cao");
      } else if (sc === "usr_add_gv_err") {
        loginAs(getUser("GVT001"));
        usrOpenCreate("staff");
        UI.userMgmt.draft.name = "Trần Minh Khoa";
        UI.userMgmt.draft.email = "khoa.tm@invalid";
        UI.userMgmt.draft.phone = "0987654321";
        UI.userMgmt.draft.maxCourse = "";
        UI.userMgmt.draft.courses = [];
        render();
        usrSubmitCreate();
      } else if (sc === "usr_add_success") {
        loginAs(getUser("GVT001"));
        usrOpenCreate("staff");
        UI.userMgmt.draft.name = "Trần Minh Khoa";
        UI.userMgmt.draft.email = "khoa.tm@skillup.edu.vn";
        UI.userMgmt.draft.phone = "0987654321";
        UI.userMgmt.draft.maxCourse = "Khóa 4: Tiền nâng cao";
        UI.userMgmt.draft.courses = usrExpandCoursesUpTo("Khóa 4: Tiền nâng cao");
        render();
        usrSubmitCreate();
      } else if (sc === "cls_create") {
        loginAs(getUser("GVT001"));
        navigateTo("classes");
        openCreateClassModal("Khóa 4: Tiền nâng cao");
      } else if (sc === "usr_detail") {
        loginAs(getUser("GVT001"));
        navigateTo("users");
        usrOpenDetailModal("GV001");
      } else if (sc === "usr_detail_hv_u16") {
        loginAs(getUser("GVT001"));
        navigateTo("users");
        usrOpenDetailModal("HV002");
      } else if (sc === "usr_edit") {
        loginAs(getUser("GVT001"));
        navigateTo("users");
        usrOpenEditModal("GV001");
      } else if (sc === "usr_edit_hv_u16") {
        loginAs(getUser("GVT001"));
        navigateTo("users");
        usrOpenEditModal("HV002");
      } else if (sc === "usr_edit_err") {
        loginAs(getUser("GVT001"));
        navigateTo("users");
        usrOpenEditModal("GV001");
        if ($("uedit-name")) $("uedit-name").value = "";
        if ($("uedit-email")) $("uedit-email").value = "chau.tb@student.skillup.edu.vn";
        if ($("uedit-phone")) $("uedit-phone").value = "12345";
        usrSaveEditModal(null, "GV001");
      } else if (sc === "usr_edit_success") {
        loginAs(getUser("GVT001"));
        navigateTo("users");
        var hv2 = getUser("HV002");
        usrOpenEditSuccessModal(
          hv2,
          "Giáo vụ trưởng Lê Minh Trang",
          [
            { field: "Số điện thoại", oldVal: "0389223355", newVal: "0389998877" },
            { field: "Email phụ huynh", oldVal: "tuan.tq@gmail.com", newVal: "tuan.tran.ph@gmail.com" }
          ],
          ["chau.tb@student.skillup.edu.vn", "tuan.tq@gmail.com (email PH cũ)", "tuan.tran.ph@gmail.com (phụ huynh)"]
        );
      } else if (sc === "usr_audit") {
        loginAs(getUser("GVT001"));
        navigateTo("users");
        usrOpenAuditLogsModal();
      } else if (sc === "usr_search") {
        loginAs(getUser("GVT001"));
        navigateTo("users");
        UI.userMgmt.filterRole = "staff";
        UI.userMgmt.search = "Lan";
        render();
      } else if (sc === "usr_delete") {
        loginAs(getUser("GVT001"));
        navigateTo("users");
        usrConfirmDeleteModal("GV003");
      } else if (sc === "usr_delete_blocked") {
        loginAs(getUser("GVT001"));
        navigateTo("users");
        usrConfirmDeleteModal("GV001");
      } else if (sc === "usr_delete_blocked_hv") {
        loginAs(getUser("GVT001"));
        navigateTo("users");
        usrConfirmDeleteModal("HV001");
      } else if (sc === "usr_delete_hv_dropped") {
        loginAs(getUser("GVT001"));
        navigateTo("users");
        UI.userMgmt.filterRole = "hv";
        UI.userMgmt.search = "HV004";
        usrConfirmDeleteModal("HV004");
      } else if (sc === "usr_gvu_list") {
        loginAs(getUser("GVU001"));
        navigateTo("users");
      } else if (sc === "profile_hv") {
        loginAs(getUser("HV001"));
        UI.nav = "profile";
        render();
      } else if (sc === "profile_gv") {
        loginAs(getUser("GV001"));
        UI.nav = "profile";
        render();
      } else if (sc === "profile_gvt") {
        loginAs(getUser("GVT001"));
        UI.nav = "profile";
        render();
      } else if (sc === "fp_form") {
        UI.fp = { step: "form", userId: "", email: "", captcha: "", requireCaptcha: false, captchaCode: "", fails: 0, otp: "", otpExpiresAt: 0, otpExpired: false, otpInput: "", tempPass: "" };
        UI.view = "forgot";
        UI.modal = null;
        render();
      } else if (sc === "fp_empty") {
        UI.fp = { step: "form", userId: "HV001", email: "", captcha: "", requireCaptcha: false, captchaCode: "", fails: 0, otp: "", otpExpiresAt: 0, otpExpired: false, otpInput: "", tempPass: "" };
        UI.view = "forgot";
        UI.modal = null;
        render();
        setFieldError("fp-email", "Trường này là bắt buộc");
      } else if (sc === "fp_empty_all") {
        UI.fp = { step: "form", userId: "", email: "", captcha: "", requireCaptcha: false, captchaCode: "", fails: 0, otp: "", otpExpiresAt: 0, otpExpired: false, otpInput: "", tempPass: "" };
        UI.view = "forgot";
        UI.modal = null;
        render();
        setFieldError("fp-id", "Trường này là bắt buộc");
        setFieldError("fp-email", "Trường này là bắt buộc");
      } else if (sc === "fp_limit") {
        UI.fp = { step: "limit_exceeded", userId: "", email: "", captcha: "", requireCaptcha: false, captchaCode: "", fails: 0, otp: "", otpExpiresAt: 0, otpExpired: false, otpInput: "", tempPass: "" };
        UI.view = "forgot";
        UI.modal = null;
        render();
      } else if (sc === "fp_err") {
        UI.fp = { step: "form", userId: "HV001", email: "sai.email@skillup.edu.vn", captcha: "", requireCaptcha: false, captchaCode: "", fails: 2, otp: "", otpExpiresAt: 0, otpExpired: false, otpInput: "", tempPass: "" };
        UI.view = "forgot";
        openFpPopup("Thông tin không hợp lệ", "Email hoặc mã đăng nhập không chính xác. Vui lòng kiểm tra thông tin và thử lại.", "er");
      } else if (sc === "fp_captcha") {
        UI.fp = { step: "form", userId: "HV001", email: "an.nm@student.skillup.edu.vn", captcha: "", requireCaptcha: true, captchaCode: "K7M4P", fails: 4, otp: "", otpExpiresAt: 0, otpExpired: false, otpInput: "", tempPass: "" };
        UI.view = "forgot";
        openFpPopup("Chú ý", "Thông tin xác minh không chính xác (4/5 lần). Hệ thống yêu cầu bổ sung mã xác thực CAPTCHA. Bạn còn 1 lần thử trước khi tài khoản bị tạm khóa 15 phút.", "warn");
      } else if (sc === "fp_captcha_form") {
        UI.fp = { step: "form", userId: "HV001", email: "an.nm@student.skillup.edu.vn", captcha: "", requireCaptcha: true, captchaCode: "K7M4P", fails: 4, otp: "", otpExpiresAt: 0, otpExpired: false, otpInput: "", tempPass: "" };
        UI.view = "forgot";
        UI.modal = null;
        render();
      } else if (sc === "fp_captcha_sys_err") {
        UI.fp = { step: "captcha_sys_err", userId: "HV001", email: "an.nm@student.skillup.edu.vn", captcha: "", requireCaptcha: true, captchaCode: "", fails: 4, otp: "", otpExpiresAt: 0, otpExpired: false, otpInput: "", tempPass: "" };
        UI.view = "forgot";
        UI.modal = null;
        render();
      } else if (sc === "fp_lock") {
        UI.fp = { step: "form", userId: "HV001", email: "sai.email@skillup.edu.vn", captcha: "X9Q2A", requireCaptcha: true, captchaCode: "K7M4P", fails: 5, otp: "", otpExpiresAt: 0, otpExpired: false, otpInput: "", tempPass: "" };
        UI.view = "forgot";
        openFpPopup("Tài khoản bị tạm khóa 15 phút", "Bạn đã nhập sai thông tin 5 lần liên tiếp. Tài khoản đã bị tạm khóa trong 15 phút. Sau 15 phút, vui lòng quay lại thực hiện chức năng Quên mật khẩu.", "er", '<button type="button" class="btn btn-primary" onclick="fpBackToLogin()">Về trang đăng nhập</button>');
      } else if (sc === "fp_otp") {
        UI.fp = { step: "otp", userId: "HV001", email: "an.nm@student.skillup.edu.vn", captcha: "", requireCaptcha: false, captchaCode: "", fails: 0, otp: "684219", otpExpiresAt: Date.now() + 285000, otpExpired: false, otpInput: "", resendWaitSec: 60, tempPass: "" };
        UI.view = "forgot";
        UI.modal = null;
        fpStartTimer();
        render();
      } else if (sc === "fp_email_e03") {
        UI.fp = { step: "otp", userId: "HV001", email: "an.nm@student.skillup.edu.vn", captcha: "", requireCaptcha: false, captchaCode: "", fails: 0, otp: "684219", otpExpiresAt: Date.now() + 285000, otpExpired: false, otpInput: "", tempPass: "" };
        UI.view = "forgot";
        openFpEmailModal("E03");
      } else if (sc === "fp_otp_expired") {
        UI.fp = { step: "otp", userId: "HV001", email: "an.nm@student.skillup.edu.vn", captcha: "", requireCaptcha: false, captchaCode: "", fails: 0, otp: "", otpExpiresAt: Date.now() - 1000, otpExpired: true, otpInput: "684219", tempPass: "" };
        UI.view = "forgot";
        openFpPopup("Mã xác thực đã hết hạn", "Mã xác thực bạn nhập đã hết thời gian hiệu lực và đã được hệ thống vô hiệu hóa. Vui lòng yêu cầu gửi lại mã xác thực mới.", "warn", '<button type="button" class="btn btn-ghost" onclick="closeModal()">Đóng</button><button type="button" class="btn btn-primary" onclick="fpResendFromExpired()">Gửi lại mã mới</button>');
      } else if (sc === "fp_temp_sent") {
        UI.fp = { step: "temp_sent", userId: "HV001", email: "an.nm@student.skillup.edu.vn", captcha: "", requireCaptcha: false, captchaCode: "", fails: 0, otp: "", otpExpiresAt: 0, otpExpired: false, otpInput: "", tempPass: "Sk84@9Km" };
        UI.view = "forgot";
        UI.modal = null;
        render();
      } else if (sc === "fp_email_e07") {
        UI.fp = { step: "temp_sent", userId: "HV001", email: "an.nm@student.skillup.edu.vn", captcha: "", requireCaptcha: false, captchaCode: "", fails: 0, otp: "", otpExpiresAt: 0, otpExpired: false, otpInput: "", tempPass: "Sk84@9Km" };
        UI.view = "forgot";
        openFpEmailModal("E07");
      } else if (sc === "fp_force_change" || sc === "cp_forced") {
        var hvTmp = getUser("HV001");
        if (hvTmp) {
          hvTmp.pass = "Sk84@9Km";
          hvTmp.mustChangePass = true;
          saveDB(DB);
          UI.cpDraft = { op: "", np: "", cp: "" };
          loginAs(hvTmp);
        }
      } else if (sc === "cp_ready") {
        var hvReady = getUser("HV001");
        if (hvReady) {
          hvReady.pass = "Sk84@9Km";
          hvReady.mustChangePass = true;
          saveDB(DB);
          UI.cpDraft = { op: "Sk84@9Km", np: "SkillUp@26", cp: "SkillUp@26" };
          loginAs(hvReady);
        }
      } else if (sc === "cp_form") {
        var hvCp = getUser("HV001");
        if (hvCp) {
          hvCp.mustChangePass = false;
          UI.cpDraft = { op: "", np: "", cp: "" };
          loginAs(hvCp);
          UI.nav = "password";
          render();
        }
      } else if (sc === "cp_empty") {
        var hvCpE = getUser("HV001");
        if (hvCpE) {
          hvCpE.pass = "Sk84@9Km";
          hvCpE.mustChangePass = true;
          UI.cpDraft = { op: "Sk84@9Km", np: "", cp: "" };
          loginAs(hvCpE);
          setFieldError("cp-np", "Trường này là bắt buộc");
          setFieldError("cp-cp", "Trường này là bắt buộc");
        }
      } else if (sc === "cp_wrong_old") {
        var hvCpW = getUser("HV001");
        if (hvCpW) {
          hvCpW.pass = "Sk84@9Km";
          hvCpW.mustChangePass = true;
          UI.cpDraft = { op: "SaiMk@99", np: "SkillUp@26", cp: "SkillUp@26" };
          loginAs(hvCpW);
          setFieldError("cp-op", "Mật khẩu hiện tại không chính xác");
          openFpPopup("Lỗi", "Mật khẩu hiện tại không chính xác. Vui lòng kiểm tra thông tin và thử lại.", "er");
        }
      } else if (sc === "cp_weak_pw") {
        var hvCpWk = getUser("HV001");
        if (hvCpWk) {
          hvCpWk.pass = "Sk84@9Km";
          hvCpWk.mustChangePass = true;
          UI.cpDraft = { op: "Sk84@9Km", np: "abc12", cp: "abc99" };
          loginAs(hvCpWk);
          setFieldError("cp-np", "Mật khẩu mới phải có ít nhất 8 ký tự, gồm chữ cái, chữ số và 1 ký tự đặc biệt.");
          setFieldError("cp-cp", "Mật khẩu nhập lại không khớp với mật khẩu mới.");
        }
      } else if (sc === "cp_same_pw") {
        var hvCpS = getUser("HV001");
        if (hvCpS) {
          hvCpS.pass = "Sk84@9Km";
          hvCpS.mustChangePass = true;
          UI.cpDraft = { op: "Sk84@9Km", np: "Sk84@9Km", cp: "Sk84@9Km" };
          loginAs(hvCpS);
          setFieldError("cp-np", "Mật khẩu mới không được trùng với mật khẩu hiện tại.");
        }
      } else if (sc === "cp_success") {
        var hvCpOk = getUser("HV001");
        if (hvCpOk) {
          hvCpOk.pass = "Sk84@9Km";
          hvCpOk.mustChangePass = true;
          UI.cpDraft = { op: "Sk84@9Km", np: "SkillUp@26", cp: "SkillUp@26" };
          loginAs(hvCpOk);
          openCpSuccessModal(hvCpOk);
        }
      } else if (sc === "cp_email_e05") {
        var hvCpM = getUser("HV001");
        if (hvCpM) {
          hvCpM.mustChangePass = true;
          UI.cpDraft = { op: "", np: "", cp: "" };
          loginAs(hvCpM);
          openCpEmailE05Modal(hvCpM);
        }
      }
      return;
    }

    if (!st) return;
    if (st === "err") {
      UI.loginDraft = { id: "HV001", pw: "••••••••", remember: false };
      openAuthErrorPopup(
        "Lỗi",
        "Thông tin đăng nhập không chính xác. Vui lòng kiểm tra thông tin của bạn và thử lại",
        null
      );
    } else if (st === "lock") {
      UI.requireCaptcha = true;
      UI.captchaCode = "K7M4P";
      UI.loginDraft = { id: "HV001", pw: "••••••••", remember: false, captcha: "K7M4P" };
      openAuthErrorPopup(
        "Lỗi",
        "Bạn đã vượt quá số lần thử cho phép (5 lần). Vui lòng thử lại sau 15 phút hoặc sử dụng chức năng Quên mật khẩu để đặt lại mật khẩu mới.",
        "HV001"
      );
    } else if (st === "warn3") {
      UI.requireCaptcha = true;
      UI.captchaCode = "K7M4P";
      UI.loginDraft = { id: "HV001", pw: "••••••••", remember: false, captcha: "" };
      openAuthErrorPopup(
        "Chú ý",
        "Bạn đã nhập sai thông tin đăng nhập 3 lần. Còn 2 lần thử trước khi tài khoản của bạn bị khóa trong 15 phút.",
        null,
        "warn"
      );
    } else if (st === "captcha") {
      UI.requireCaptcha = true;
      UI.captchaCode = "K7M4P";
      UI.loginDraft = { id: "HV001", pw: "••••••••", remember: false, captcha: "" };
      render();
    } else if (st === "captcha_err") {
      UI.requireCaptcha = true;
      UI.captchaCode = "K7M4P";
      UI.loginDraft = { id: "HV001", pw: "••••••••", remember: false, captcha: "X9Q2A" };
      openAuthErrorPopup(
        "Lỗi",
        "Mã CAPTCHA không chính xác. Vui lòng kiểm tra và thử lại",
        null
      );
    } else if (st === "empty") {
      UI.loginDraft = { id: "HV001", pw: "", remember: false };
      render();
      setFieldError("login-pw", "Trường này là bắt buộc");
    }
  } catch (e) {}
}

render();
applyInitialStateParam();
