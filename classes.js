/* ==========================================================================
   SkillUp Academy – Module Quản lý Lớp học, Lịch nghỉ & Đăng ký Học lại
   Bao gồm:
   - 2.2 Tạo lớp (GVT) & Nhập danh sách học viên + Kích hoạt tài khoản (GVU)
   - 2.3 Thêm học viên sau khi lớp đã tạo (Từng học viên / Upload file bổ sung)
   - 2.4 / 2.5 / 2.6 Học viên Đăng ký, Chuyển lớp & Hủy lớp học lại
   - 2.7 Quản lý lịch nghỉ chung (GVT) & tự động điều chỉnh lịch học
   - 2.8 Quản lý lịch nghỉ riêng của lớp (GVU phụ trách) & tự động điều chỉnh
   - 2.9 Tạo và quản lý đợt Đăng ký / Chuyển lớp / Hủy lớp (GVT)
   ========================================================================== */

var CLS_LEVEL_MAP = {
  "Khóa 1: Foundation": "A1",
  "Khóa 2: Nền tảng": "A2",
  "Khóa 3: Trung cấp": "B1",
  "Khóa 4: Tiền nâng cao": "B2",
  "Khóa 5: Nâng cao": "C1"
};

var CLS_SCHEDULES = [
  { key: "2–4–6", label: "Thứ 2 – Thứ 4 – Thứ 6", days: [1, 3, 5] },
  { key: "3–5–7", label: "Thứ 3 – Thứ 5 – Thứ 7", days: [2, 4, 6] },
  { key: "T7–CN", label: "Thứ 7 – Chủ nhật", days: [6, 0] }
];

var CLS_TIMESLOTS = [
  "18:00 – 20:00",
  "18:30 – 20:30",
  "19:00 – 21:00",
  "08:30 – 10:30",
  "14:00 – 16:00"
];

var CLS_CAMPUSES = [
  "Cơ sở Chùa Bộc",
  "Cơ sở Cầu Giấy"
];

var CLS_WINDOW_TYPE_LABEL = {
  register: "Đăng ký học lại",
  transfer: "Chuyển lớp",
  cancel: "Hủy lớp"
};

var CLS_WINDOW_DURATION = {
  register: 3,
  transfer: 2,
  cancel: 2
};

function clsInitState() {
  if (!UI.cls) {
    UI.cls = {
      topTab: "list",        // list | holidays | logs
      mode: "list",          // list | create | detail | import | add_student
      selectedId: null,
      detailTab: "students", // students | schedule | private_holidays | audit | activation
      filterCourse: "all",
      filterStatus: "all",
      search: "",
      createDraft: null,
      importDraft: null,     // { classId, isSupplement, fileName, fileError, rows: [], editingRowIdx: null }
      addMode: "choose",     // choose | single | upload
      singleDraft: null,     // { name, dob, phone, email, parentName, parentEmail, errors: {}, conflictClass: null }
      selectedActIds: {},
      schedLogScope: "all",
      schedLogCourse: "all",
      schedLogClass: "all",
      schedLogQuery: ""
    };
  }
  if (!UI.retake) {
    UI.retake = {
      hvTab: "register",     // register | transfer | cancel
      selectedEntId: null,
      gvtMode: "list",       // list | create | preview | notify
      selectedWindowId: null,
      windowDraft: null,
      selectedFailedIds: {}
    };
  }
}

/* ==================== Date & Schedule Helpers ==================== */
function clsTodayStr() {
  return "2026-12-04";
}

function clsRenderFieldErr(msg) {
  if (!msg) return "";
  return '<div class="field-error show">' + ic("info", "ic-sm") + '<span>' + esc(msg) + '</span></div>';
}

function clsParseDate(str) {
  if (!str) return null;
  var p = String(str).split("-");
  if (p.length !== 3) return null;
  var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  return isNaN(d.getTime()) ? null : d;
}

function clsFormatISO(d) {
  var y = d.getFullYear();
  var m = String(d.getMonth() + 1).padStart(2, "0");
  var day = String(d.getDate()).padStart(2, "0");
  return y + "-" + m + "-" + day;
}

function clsFormatVN(isoStr) {
  if (!isoStr) return "—";
  var p = String(isoStr).split("-");
  if (p.length !== 3) return isoStr;
  return p[2] + "/" + p[1] + "/" + p[0];
}

function clsFormatCodeDate(isoStr) {
  if (!isoStr) return "000000";
  var p = String(isoStr).split("-");
  if (p.length !== 3) return "000000";
  return p[2] + p[1] + p[0].slice(2);
}

function clsAddDays(isoStr, days) {
  var d = clsParseDate(isoStr);
  if (!d) return isoStr;
  d.setDate(d.getDate() + days);
  return clsFormatISO(d);
}

function clsDaysBetween(isoA, isoB) {
  var a = clsParseDate(isoA);
  var b = clsParseDate(isoB);
  if (!a || !b) return 0;
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

function clsWeekdayVN(isoStr) {
  var d = clsParseDate(isoStr);
  if (!d) return "";
  var map = ["Chủ nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];
  return map[d.getDay()];
}

function clsIsPastOrStarted(isoStr) {
  return isoStr && isoStr <= clsTodayStr();
}

function clsCalcAge(dobStr) {
  if (!dobStr) return 99;
  var d = clsParseDate(dobStr);
  var ref = clsParseDate(clsTodayStr());
  if (!d || !ref) return 99;
  var age = ref.getFullYear() - d.getFullYear();
  var m = ref.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && ref.getDate() < d.getDate())) age--;
  return age;
}

function clsGetScheduleDays(scheduleKey) {
  var found = CLS_SCHEDULES.find(function (s) { return s.key === scheduleKey; });
  return found ? found.days : [1, 3, 5];
}

function clsHolidayStart(h) {
  return (h && (h.startDate || h.date)) || "";
}

function clsHolidayEnd(h) {
  return (h && (h.endDate || h.startDate || h.date)) || "";
}

function clsHolidayExpandDates(h) {
  var s = clsHolidayStart(h);
  var e = clsHolidayEnd(h);
  var dCur = clsParseDate(s);
  var dEnd = clsParseDate(e) || dCur;
  if (!dCur) return [];
  if (dEnd.getTime() < dCur.getTime()) dEnd = new Date(dCur.getTime());
  var out = [];
  var guard = 0;
  while (dCur.getTime() <= dEnd.getTime() && guard < 60) {
    guard++;
    out.push(clsFormatISO(dCur));
    dCur.setDate(dCur.getDate() + 1);
  }
  return out;
}

function clsHolidayDayCount(h) {
  var s = clsParseDate(clsHolidayStart(h));
  var e = clsParseDate(clsHolidayEnd(h)) || s;
  if (!s) return 0;
  var diff = Math.round((e.getTime() - s.getTime()) / 86400000);
  return diff >= 0 ? diff + 1 : 1;
}

function clsHolidayRangeLabel(h) {
  var s = clsHolidayStart(h);
  var e = clsHolidayEnd(h);
  if (!s) return "—";
  if (!e || s === e) return clsFormatVN(s);
  return clsFormatVN(s) + " → " + clsFormatVN(e);
}

function clsHolidaySubLabel(h) {
  var cnt = clsHolidayDayCount(h);
  var s = clsHolidayStart(h);
  if (cnt <= 1) return clsWeekdayVN(s) + " · 1 ngày";
  return cnt + " ngày nghỉ";
}

function clsHolidayRangesOverlap(s1, e1, s2, e2) {
  if (!s1 || !e1 || !s2 || !e2) return false;
  return s1 <= e2 && s2 <= e1;
}

function clsGetCommonHolidayMap() {
  var map = {};
  (DB.commonHolidays || []).forEach(function (h) {
    clsHolidayExpandDates(h).forEach(function (iso) {
      map[iso] = h;
    });
  });
  return map;
}

function clsGenerateSchedule(startDate, scheduleKey, totalSessions, extraPrivateHolidays) {
  var days = clsGetScheduleDays(scheduleKey);
  var commonMap = clsGetCommonHolidayMap();
  var privMap = {};
  (extraPrivateHolidays || []).forEach(function (h) {
    clsHolidayExpandDates(h).forEach(function (iso) {
      privMap[iso] = h;
    });
  });

  var cur = clsParseDate(startDate);
  if (!cur || !totalSessions || totalSessions < 1) {
    return { dates: [], skippedHolidays: [], lastSessionDate: "", expectedEndDate: "" };
  }

  var dates = [];
  var skipped = [];
  var guard = 0;
  while (dates.length < totalSessions && guard < 1000) {
    guard++;
    var dow = cur.getDay();
    if (days.indexOf(dow) !== -1) {
      var iso = clsFormatISO(cur);
      if (commonMap[iso]) {
        skipped.push({ date: iso, label: commonMap[iso].name, scope: "common" });
      } else if (privMap[iso]) {
        skipped.push({ date: iso, label: privMap[iso].reason || "Ngày nghỉ riêng của lớp", scope: "private" });
      } else {
        dates.push(iso);
      }
    }
    cur.setDate(cur.getDate() + 1);
  }
  var lastDate = dates.length ? dates[dates.length - 1] : startDate;
  // Ngày kết thúc dự kiến = buổi cuối + 1 tuần dự trữ (7 ngày)
  var expectedEnd = clsAddDays(lastDate, 7);
  return {
    dates: dates,
    skippedHolidays: skipped,
    lastSessionDate: lastDate,
    expectedEndDate: expectedEnd
  };
}

function clsGetStatus(c) {
  if (!c) return "active";
  if (c.status) return c.status;
  return c.ended ? "ended" : "active";
}

function clsStatusChip(c) {
  var st = clsGetStatus(c);
  if (st === "draft") return '<span class="chip chip-muted">Nháp</span>';
  if (st === "waiting") return '<span class="chip chip-info">Chờ khai giảng</span>';
  if (st === "ended" || c.ended) return '<span class="chip chip-muted">Đã kết thúc</span>';
  return '<span class="chip chip-dot chip-ok">Đang diễn ra</span>';
}

function clsActiveStudentCount(c) {
  return (c.students || []).filter(function (s) { return !s.droppedAt; }).length;
}

function clsCapacityChip(c) {
  var st = clsGetStatus(c);
  var n = clsActiveStudentCount(c);
  if (st === "draft") return '<span class="chip chip-muted">Chưa nhập HV (' + n + '/17)</span>';
  if (st !== "waiting") return '<span class="chip chip-muted">' + n + ' / 17 HV</span>';
  if (n >= 17) return '<span class="chip chip-er">Đã đạt giới hạn tối đa (' + n + '/17)</span>';
  if (n >= 15) return '<span class="chip chip-warn">Có thể xếp lớp (' + n + '/17)</span>';
  if (n >= 10) return '<span class="chip chip-ok">Ưu tiên xếp lớp (' + n + '/17)</span>';
  return '<span class="chip chip-muted">' + n + ' / 17 HV</span>';
}

function clsCountGvuClasses(gvuId) {
  return (DB.classes || []).filter(function (c) {
    return clsGetStatus(c) !== "ended" && !c.ended && c.gvuId === gvuId;
  }).length;
}

function clsCountStaffClasses(staffId) {
  return (DB.classes || []).filter(function (c) {
    return clsGetStatus(c) !== "ended" && !c.ended && (c.staff || []).indexOf(staffId) !== -1;
  }).length;
}

function clsCheckStudentScheduleConflict(studentId, targetClass) {
  if (!studentId || !targetClass) return null;
  var conflict = (DB.classes || []).find(function (c) {
    if (c.id === targetClass.id) return false;
    var st = clsGetStatus(c);
    if (st === "ended" || c.ended || st === "draft") return false;
    var enrolled = (c.students || []).some(function (s) {
      return s.id === studentId && !s.droppedAt;
    });
    if (!enrolled) return false;
    return c.schedule === targetClass.schedule && c.timeSlot === targetClass.timeSlot;
  });
  return conflict || null;
}

function clsFindStudentByNamePhone(name, phone) {
  var n = (name || "").trim().toLowerCase();
  var p = (phone || "").replace(/\s+/g, "");
  return (DB.users || []).find(function (u) {
    if (u.role !== "hv" || u.status === "deleted") return false;
    return (u.name || "").trim().toLowerCase() === n && (u.phone || "").replace(/\s+/g, "") === p;
  }) || null;
}

function clsAddAuditLog(classId, action, detail, actorId, meta) {
  meta = meta || {};
  DB.classAuditLogs = DB.classAuditLogs || [];
  DB.classAuditLogs.unshift({
    id: "CLOG-" + String(Date.now()).slice(-6),
    classId: classId,
    category: meta.category || "class", // schedule | student | staff | class
    badgeLabel: meta.badgeLabel || "Nghiệp vụ lớp",
    action: action,
    detail: detail,
    changes: meta.changes || [],
    by: actorId || (currentUser() ? currentUser().id : "SYSTEM"),
    at: Date.now()
  });
}

function clsNotifyClassStakeholders(cls, title, body, opts) {
  opts = opts || {};
  var sentIds = {};
  if (opts.includeGvu !== false && cls.gvuId && cls.gvuId !== opts.skipUserId) {
    sentIds[cls.gvuId] = true;
    pushNotification(cls.gvuId, title, body, opts.kind || "info");
  }
  if (opts.includeStaff !== false) {
    (cls.staff || []).forEach(function (sid) {
      if (!sentIds[sid] && sid !== opts.skipUserId) {
        sentIds[sid] = true;
        pushNotification(sid, title, body, opts.kind || "info");
      }
    });
  }
  if (opts.includeStudents) {
    (cls.students || []).forEach(function (st) {
      if (!st.droppedAt && !sentIds[st.id] && st.id !== opts.skipUserId) {
        sentIds[st.id] = true;
        pushNotification(st.id, title, body, opts.kind || "info");
      }
    });
  }
}

/* ==================== Sync Sessions & Attendance on Schedule Change ==================== */
function clsGetLevelCode(courseName) {
  if (CLS_LEVEL_MAP[courseName]) return CLS_LEVEL_MAP[courseName];
  var co = (DB.courses || []).find(function (x) { return x.name === courseName; });
  var ts = co ? parseFloat(co.targetScore) : NaN;
  if (!isNaN(ts)) {
    if (ts <= 3.5) return "A1";
    if (ts <= 4.5) return "A2";
    if (ts <= 5.5) return "B1";
    if (ts <= 6.5) return "B2";
    if (ts <= 7.5) return "C1";
    return "C2";
  }
  return "B1";
}

function clsParseSlotStart(timeSlot) {
  var m = String(timeSlot || "18:30").match(/(\d{1,2}):(\d{2})/);
  return m ? { h: parseInt(m[1], 10), m: parseInt(m[2], 10) } : { h: 18, m: 30 };
}

function clsGenSessionCode() {
  var chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  var s = "";
  for (var i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

function clsEnsureClassSessions(cls) {
  if (!cls || clsGetStatus(cls) === "draft" || !cls.startDate || !cls.totalSessions) return;
  DB.sessions = DB.sessions || [];
  var existing = DB.sessions.filter(function (s) { return s.classId === cls.id; });
  var sched = clsGenerateSchedule(cls.startDate, cls.schedule, cls.totalSessions, cls.privateHolidays || []);
  var slot = clsParseSlotStart(cls.timeSlot);
  if (existing.length > 0) {
    existing.forEach(function (s) {
      if (s.status === "saved" || s.status === "cancelled") return;
      s.room = cls.room;
      var d = new Date(s.startTime);
      d.setHours(slot.h, slot.m, 0, 0);
      s.startTime = d.getTime();
    });
    clsSyncUpcomingSessions(cls, sched.dates);
    return;
  }
  var maxSeed = Math.min(6, sched.dates.length);
  for (var i = 0; i < maxSeed; i++) {
    var dt = clsParseDate(sched.dates[i]);
    if (!dt) continue;
    dt.setHours(slot.h, slot.m, 0, 0);
    DB.sessions.push({
      id: "S-" + cls.id.replace(/[^A-Z0-9]/gi, "").slice(0, 10) + "-" + String(i + 1).padStart(2, "0"),
      classId: cls.id,
      no: i + 1,
      topic: "Buổi " + (i + 1) + " – " + cls.level,
      startTime: dt.getTime(),
      room: cls.room,
      status: "upcoming",
      code: clsGenSessionCode(),
      savedAt: null,
      savedBy: null,
      results: {},
      auditLogs: []
    });
  }
}

function clsSyncUpcomingSessions(cls, newDates) {
  // Bảo toàn buổi đã hoàn thành (saved), cập nhật ngày học mới và giữ nguyên mã điểm danh cho buổi chưa diễn ra
  var clsSessions = (DB.sessions || []).filter(function (s) { return s.classId === cls.id; });
  clsSessions.sort(function (a, b) { return a.no - b.no; });
  var todayStart = clsParseDate(clsTodayStr()).getTime();
  var upcomingIdx = 0;
  var futureDates = (newDates || []).filter(function (iso) {
    var d = clsParseDate(iso);
    return d && d.getTime() >= todayStart;
  });

  clsSessions.forEach(function (s) {
    if (s.status === "saved" || s.status === "cancelled") return;
    if (s.startTime >= todayStart && futureDates[upcomingIdx]) {
      var nd = clsParseDate(futureDates[upcomingIdx]);
      var oldDateObj = new Date(s.startTime);
      nd.setHours(oldDateObj.getHours() || 18, oldDateObj.getMinutes() || 30, 0, 0);
      s.startTime = nd.getTime();
      upcomingIdx++;
    }
  });
}

function clsRecalculateAffectedClasses(reasonText, scope, targetClassId, actorId) {
  var affected = [];
  var todayIso = clsTodayStr();
  (DB.classes || []).forEach(function (c) {
    if (targetClassId && c.id !== targetClassId) return;
    var st = clsGetStatus(c);
    if (st === "ended" || c.ended) return;
    if (!c.startDate || !c.totalSessions) return;

    var oldEnd = c.endDate || "";
    var sched = clsGenerateSchedule(c.startDate, c.schedule, c.totalSessions, c.privateHolidays || []);
    if (sched.expectedEndDate && sched.expectedEndDate !== oldEnd) {
      var prevEnd = oldEnd || sched.expectedEndDate;
      c.endDate = sched.expectedEndDate;
      clsSyncUpcomingSessions(c, sched.dates);
      affected.push({ cls: c, oldEnd: prevEnd, newEnd: sched.expectedEndDate });

      var activeCount = clsActiveStudentCount(c);
      var notifiedText = scope === "common"
        ? "Giáo vụ phụ trách, Nhân sự lớp, Học viên (" + activeCount + " HV)"
        : "Nhân sự lớp, Học viên (" + activeCount + " HV)";

      DB.scheduleAuditLogs = DB.scheduleAuditLogs || [];
      DB.scheduleAuditLogs.unshift({
        id: "SLOG-" + String(Date.now()).slice(-5) + "-" + affected.length,
        scope: scope,
        classId: c.id,
        className: c.name,
        reason: reasonText,
        beforeText: "Ngày kết thúc dự kiến: " + clsFormatVN(prevEnd),
        afterText: "Ngày kết thúc dự kiến: " + clsFormatVN(sched.expectedEndDate) + " (đã đồng bộ điểm danh)",
        by: actorId,
        at: Date.now(),
        notifiedRoles: notifiedText
      });

      clsNotifyClassStakeholders(
        c,
        "Điều chỉnh lịch học – " + c.name,
        reasonText + ". Lịch học các buổi chưa diễn ra đã được tự động cập nhật (Ngày kết thúc dự kiến mới: " + clsFormatVN(sched.expectedEndDate) + ").",
        {
          includeGvu: scope === "common",
          includeStaff: true,
          includeStudents: true,
          skipUserId: scope === "private" ? actorId : null,
          kind: "warn"
        }
      );
    } else if (targetClassId) {
      // Even if endDate unchanged, check if any upcoming session was shifted
      clsSyncUpcomingSessions(c, sched.dates);
    }
  });
  return affected;
}

/* ==================== Navigation & Entry Point ==================== */
function renderClassesHub(u) {
  clsInitState();
  if (UI.cls.mode === "create" && u.role === "gvt") return renderClassCreatePage(u);
  if (UI.cls.mode === "edit" && u.role === "gvt" && UI.cls.selectedId) return renderClassEditPage(u);
  if (UI.cls.mode === "detail" && UI.cls.selectedId) return renderClassDetailPage(u);
  if (UI.cls.mode === "import" && UI.cls.selectedId) return renderClassImportPage(u);
  if (UI.cls.mode === "add_student" && UI.cls.selectedId) return renderClassAddStudentPage(u);

  if (UI.cls.topTab === "holidays" && u.role === "gvt") return renderCommonHolidaysView(u);
  if (UI.cls.topTab === "logs" && (u.role === "gvt" || u.role === "gvu")) return renderScheduleLogsView(u);
  return renderClassListView(u);
}

function clsOpenList(tabKey) {
  clsInitState();
  UI.cls.mode = "list";
  UI.cls.topTab = tabKey || "list";
  render();
}

function clsOpenDetail(classId, subTab) {
  clsInitState();
  UI.cls.mode = "detail";
  UI.cls.selectedId = classId;
  UI.cls.detailTab = subTab || "students";
  render();
}

/* ==================== Top Shared Header Tabs ==================== */
function renderClassesTopTabs(u) {
  if (u.role !== "gvt" && u.role !== "gvu") return "";
  var tabs = [{ key: "list", label: "Danh sách lớp học" }];
  if (u.role === "gvt") tabs.push({ key: "holidays", label: "Lịch nghỉ chung (" + (DB.commonHolidays || []).length + ")" });
  tabs.push({ key: "logs", label: "Lịch sử điều chỉnh lịch (" + (DB.scheduleAuditLogs || []).length + ")" });

  return (
    '<div class="kn-pill-tabs mb-16">' +
      tabs.map(function (t) {
        return '<button type="button" class="kn-pill-tab ' + (UI.cls.topTab === t.key ? "active" : "") + '" onclick="clsOpenList(\'' + t.key + '\')">' + esc(t.label) + '</button>';
      }).join("") +
    '</div>'
  );
}

/* ==================== Class List View ==================== */
function renderClassListView(u) {
  var isGvt = u.role === "gvt";
  var isGvu = u.role === "gvu";
  var isStaff = isStaffRole(u.role);
  var isHv = u.role === "hv";

  var baseList = (DB.classes || []).filter(function (c) {
    if (isHv) return (c.students || []).some(function (s) { return s.id === u.id; });
    if (isStaff) return (c.staff || []).indexOf(u.id) !== -1;
    return true;
  });

  var cf = UI.cls.filterCourse || "all";
  var sf = UI.cls.filterStatus || "all";
  var q = (UI.cls.search || "").trim().toLowerCase();

  var shown = baseList.filter(function (c) {
    if (cf !== "all" && c.level !== cf) return false;
    var st = clsGetStatus(c);
    if (sf !== "all" && st !== sf) return false;
    if (q) {
      var hay = (c.id + " " + c.name + " " + (c.level || "") + " " + (c.room || "")).toLowerCase();
      if (hay.indexOf(q) === -1) return false;
    }
    return true;
  });

  // Đưa toàn bộ lớp Đã kết thúc xuống cuối danh sách
  shown.sort(function (a, b) {
    var aEnd = (clsGetStatus(a) === "ended" || a.ended) ? 1 : 0;
    var bEnd = (clsGetStatus(b) === "ended" || b.ended) ? 1 : 0;
    return aEnd - bEnd;
  });

  var draftCount = baseList.filter(function (c) { return clsGetStatus(c) === "draft"; }).length;
  var waitCount = baseList.filter(function (c) { return clsGetStatus(c) === "waiting"; }).length;
  var activeCount = baseList.filter(function (c) { return clsGetStatus(c) === "active"; }).length;

  var kicker = isHv ? "HỌC TẬP / LỚP HỌC & LỊCH HỌC" : isStaff ? "GIẢNG DẠY / LỚP HỌC PHỤ TRÁCH" : "QUẢN LÝ ĐÀO TẠO / QUẢN LÝ LỚP HỌC";
  var heading = isHv ? "Lớp học & Lịch học" : isStaff ? "Lớp học phụ trách" : "Quản lý lớp học";
  var desc = isHv
    ? "Theo dõi danh sách lớp học, lịch học cập nhật mới nhất và nhân sự phụ trách."
    : isStaff
      ? "Danh sách các lớp được phân công giảng dạy, lịch học và biến động sĩ số."
      : "Tạo lớp mới, nhập danh sách học viên theo ngưỡng sĩ số 10–17, quản lý lịch nghỉ và đồng bộ điểm danh.";

  return (
    '<div class="kicker">' + kicker + '</div>' +
    '<div class="page-header">' +
      '<div><h1>' + heading + '</h1><p>' + desc + '</p></div>' +
      (isGvt
        ? '<div class="flex items-center gap-8">' +
            '<button type="button" class="btn btn-white" onclick="clsOpenList(\'holidays\')">' + ic("calendar", "ic-sm") + ' Lịch nghỉ chung</button>' +
            '<button type="button" class="btn btn-primary btn-lg" onclick="clsOpenCreatePage()">' + ic("plus", "ic-sm") + ' Tạo lớp mới</button>' +
          '</div>'
        : '') +
    '</div>' +
    renderClassesTopTabs(u) +
    ((isGvt || isGvu)
      ? '<div class="stat-grid">' +
          '<div class="stat-card"><div class="stat-top"><div class="stat-val">' + String(baseList.length).padStart(2, "0") + '</div><div class="stat-icon">' + ic("book") + '</div></div><div class="stat-label">Tổng số lớp học</div><div class="stat-sub">Toàn bộ cơ sở đào tạo</div></div>' +
          '<div class="stat-card warn"><div class="stat-top"><div class="stat-val">' + String(draftCount).padStart(2, "0") + '</div><div class="stat-icon">' + ic("file") + '</div></div><div class="stat-label">Lớp Nháp</div><div class="stat-sub">Chờ GVT nhập danh sách HV</div></div>' +
          '<div class="stat-card"><div class="stat-top"><div class="stat-val">' + String(waitCount).padStart(2, "0") + '</div><div class="stat-icon">' + ic("calendar") + '</div></div><div class="stat-label">Chờ khai giảng</div><div class="stat-sub">Nhận thêm HV / đăng ký học lại</div></div>' +
          '<div class="stat-card ok"><div class="stat-top"><div class="stat-val">' + String(activeCount).padStart(2, "0") + '</div><div class="stat-icon">' + ic("checkBox") + '</div></div><div class="stat-label">Đang diễn ra</div><div class="stat-sub">Đang hoạt động &amp; điểm danh</div></div>' +
        '</div>'
      : '') +
    '<div class="card-table-shell">' +
      '<div class="card-table-head" style="gap:10px;flex-wrap:wrap;">' +
        '<div class="kn-pill-tabs">' +
          '<button type="button" class="kn-pill-tab ' + (sf === "all" ? "active" : "") + '" onclick="UI.cls.filterStatus=\'all\';render()">Tất cả (' + baseList.length + ')</button>' +
          ((isGvt || isGvu) ? '<button type="button" class="kn-pill-tab ' + (sf === "draft" ? "active" : "") + '" onclick="UI.cls.filterStatus=\'draft\';render()">Nháp (' + draftCount + ')</button>' : '') +
          '<button type="button" class="kn-pill-tab ' + (sf === "waiting" ? "active" : "") + '" onclick="UI.cls.filterStatus=\'waiting\';render()">Chờ khai giảng (' + waitCount + ')</button>' +
          '<button type="button" class="kn-pill-tab ' + (sf === "active" ? "active" : "") + '" onclick="UI.cls.filterStatus=\'active\';render()">Đang diễn ra (' + activeCount + ')</button>' +
          '<button type="button" class="kn-pill-tab ' + (sf === "ended" ? "active" : "") + '" onclick="UI.cls.filterStatus=\'ended\';render()">Đã kết thúc</button>' +
        '</div>' +
        '<div class="flex items-center gap-8 wrap">' +
          '<select class="input" style="width:190px;height:36px;padding:6px 10px;" onchange="UI.cls.filterCourse=this.value;render()">' +
            '<option value="all"' + (cf === "all" ? " selected" : "") + '>Tất cả khóa học</option>' +
            (DB.courses || []).map(function (co) {
              return '<option value="' + esc(co.name) + '"' + (cf === co.name ? " selected" : "") + '>' + esc(co.name) + '</option>';
            }).join("") +
          '</select>' +
          '<div class="search-box" style="width:220px;"><span class="search-ic">' + ic("search", "ic-sm") + '</span><input class="input" placeholder="Tìm mã lớp, tên lớp..." value="' + esc(UI.cls.search) + '" oninput="UI.cls.search=this.value;render()"></div>' +
        '</div>' +
      '</div>' +
      (shown.length
        ? '<div class="table-wrap"><table class="data-table compact"><thead><tr>' +
            '<th>Lớp học &amp; Khóa</th>' +
            '<th>Lịch học &amp; Thời gian</th>' +
            '<th>Phụ trách</th>' +
            '<th>Sĩ số</th>' +
            '<th>Trạng thái</th>' +
            '<th style="text-align:right;">Thao tác</th>' +
          '</tr></thead><tbody>' +
            shown.map(function (c) {
              var st = clsGetStatus(c);
              var n = clsActiveStudentCount(c);
              var gvuUser = c.gvuId ? getUser(c.gvuId) : null;
              var staffNames = (c.staff || []).map(function (sid) {
                var su = getUser(sid);
                return su ? su.name : sid;
              }).join(", ");
              var isAssignedGvu = isGvu && c.gvuId === u.id;
              return (
                '<tr style="cursor:pointer;" onclick="clsOpenDetail(\'' + esc(c.id) + '\')">' +
                  '<td>' +
                    '<b>' + esc(c.name) + '</b>' +
                    '<div class="text-muted" style="font-size:11.5px;"><span class="kn-code-id">' + esc(c.id) + '</span> · ' + esc(c.level) + (c.levelCode ? ' (' + esc(c.levelCode) + ')' : '') + '</div>' +
                  '</td>' +
                  '<td class="text-sm">' +
                    '<div>Thứ ' + esc(c.schedule) + ' · ' + esc(c.timeSlot) + '</div>' +
                    '<div class="text-muted" style="font-size:11.5px;">' + clsFormatVN(c.startDate) + ' → ' + clsFormatVN(c.endDate) + '</div>' +
                  '</td>' +
                  '<td class="text-sm">' +
                    '<div><b>NSL:</b> ' + esc(staffNames || "Chưa phân công") + '</div>' +
                    '<div class="text-muted" style="font-size:11.5px;"><b>GVụ:</b> ' + esc(gvuUser ? gvuUser.name : "—") + '</div>' +
                  '</td>' +
                  '<td>' + clsCapacityChip(c) + '</td>' +
                  '<td>' + clsStatusChip(c) + '</td>' +
                  '<td style="text-align:right;white-space:nowrap;">' +
                    '<div class="tbl-icon-actions" style="justify-content:flex-end;">' +
                      (isGvt && st === "draft"
                        ? '<button type="button" class="btn btn-primary btn-sm" onclick="event.stopPropagation();clsOpenImportPage(\'' + esc(c.id) + '\')">Nhập DS HV</button>'
                        : '') +
                      ((isAssignedGvu || isGvt) && st === "waiting" && n < 17
                        ? '<button type="button" class="btn btn-soft btn-sm" onclick="event.stopPropagation();clsOpenAddStudentPage(\'' + esc(c.id) + '\')">+ Thêm HV</button>'
                        : '') +
                      '<button type="button" class="tbl-icon-btn" onclick="event.stopPropagation();clsOpenDetail(\'' + esc(c.id) + '\')" title="Xem chi tiết lớp">' + ic("eye") + '</button>' +
                      (isGvt && st !== "ended" && !c.ended
                        ? '<button type="button" class="tbl-icon-btn" onclick="event.stopPropagation();clsOpenEditPage(\'' + esc(c.id) + '\')" title="Chỉnh sửa thông tin &amp; phân công lớp">' + ic("edit") + '</button>'
                        : '') +
                    '</div>' +
                  '</td>' +
                '</tr>'
              );
            }).join("") +
          '</tbody></table></div>'
        : '<div class="empty-state">Không tìm thấy lớp học phù hợp với bộ lọc hiện tại.</div>') +
      '<div class="card-table-foot">Hiển thị ' + shown.length + ' / ' + baseList.length + ' lớp học</div>' +
    '</div>'
  );
}

/* ==================== 2.2 Tạo lớp mới (Giáo vụ trưởng) ==================== */
function clsGetUserCampus(u) {
  if (u && u.campus) return u.campus;
  var addr = String((u && u.address) || "");
  for (var i = 0; i < CLS_CAMPUSES.length; i++) {
    if (addr.indexOf(CLS_CAMPUSES[i]) !== -1) return CLS_CAMPUSES[i];
  }
  return CLS_CAMPUSES[0] || "Cơ sở Chùa Bộc";
}

function clsSplitTimeSlot(slot) {
  var m = String(slot || "").match(/(\d{1,2}:\d{2})\s*[–-]\s*(\d{1,2}:\d{2})/);
  if (!m) return { start: "", end: "" };
  var pad = function (t) {
    var p = t.split(":");
    return String(p[0]).padStart(2, "0") + ":" + String(p[1]).padStart(2, "0");
  };
  return { start: pad(m[1]), end: pad(m[2]) };
}

function clsAddHoursToTime(hhmm, addHours) {
  var m = String(hhmm || "").match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return "";
  var totalMin = parseInt(m[1], 10) * 60 + parseInt(m[2], 10) + Math.round((addHours || 2) * 60);
  if (totalMin > 22 * 60 + 30) totalMin = 22 * 60 + 30;
  var hh = Math.floor(totalMin / 60);
  var mm = totalMin % 60;
  return String(hh).padStart(2, "0") + ":" + String(mm).padStart(2, "0");
}

function clsTimeToMin(hhmm) {
  var m = String(hhmm || "").match(/^(\d{1,2}):(\d{2})$/);
  return m ? (parseInt(m[1], 10) * 60 + parseInt(m[2], 10)) : -1;
}

function clsValidateTimeRange(start, end) {
  if (!start || !end) return "Vui lòng chọn giờ bắt đầu và giờ kết thúc";
  var sMin = clsTimeToMin(start);
  var eMin = clsTimeToMin(end);
  if (sMin < 0 || eMin < 0) return "Khung giờ học không hợp lệ";
  if (eMin <= sMin) return "Giờ kết thúc phải sau giờ bắt đầu";
  return "";
}

function clsGetScheduleDays(schedKey) {
  var s = CLS_SCHEDULES.find(function (x) { return x.key === schedKey; });
  return s ? s.days : [];
}

function clsSchedulesOverlap(schedA, schedB) {
  if (!schedA || !schedB) return false;
  if (schedA === schedB) return true;
  var dA = clsGetScheduleDays(schedA);
  var dB = clsGetScheduleDays(schedB);
  return dA.some(function (d) { return dB.indexOf(d) !== -1; });
}

function clsTimeSlotsOverlap(slotA, slotB) {
  var pA = clsSplitTimeSlot(slotA);
  var pB = clsSplitTimeSlot(slotB);
  var sA = clsTimeToMin(pA.start), eA = clsTimeToMin(pA.end);
  var sB = clsTimeToMin(pB.start), eB = clsTimeToMin(pB.end);
  if (sA < 0 || eA < 0 || sB < 0 || eB < 0) return String(slotA || "") === String(slotB || "");
  return sA < eB && sB < eA;
}

function clsDateRangesOverlap(startA, endA, startB, endB) {
  if (!startA || !endA || !startB || !endB) return true;
  return startA <= endB && startB <= endA;
}

function clsNormRoomKey(roomStr, campusStr) {
  var r = String(roomStr || "").trim();
  if (!r) return "";
  var parts = r.split("–").map(function (x) { return x.trim(); });
  var code = parts[0].toLowerCase().replace(/\s+/g, " ");
  var camp = (parts[1] || String(campusStr || "")).trim().toLowerCase().replace(/\s+/g, " ");
  if (!code || code === camp) return "";
  return code + "::" + camp;
}

function clsFindRoomConflict(opts) {
  var targetRoomKey = clsNormRoomKey(opts.roomCode || opts.room, opts.campus);
  if (!targetRoomKey || !opts.schedule || !opts.timeSlot) return null;
  return (DB.classes || []).find(function (c) {
    if (opts.excludeClassId && c.id === opts.excludeClassId) return false;
    var st = clsGetStatus(c);
    if (st === "ended" || c.ended) return false;
    var cKey = clsNormRoomKey(c.room, c.campus);
    if (!cKey || cKey !== targetRoomKey) return false;
    if (!clsSchedulesOverlap(c.schedule, opts.schedule)) return false;
    if (!clsTimeSlotsOverlap(c.timeSlot, opts.timeSlot)) return false;
    return clsDateRangesOverlap(c.startDate, c.endDate, opts.startDate, opts.endDate);
  }) || null;
}

function clsFindStaffConflict(opts) {
  if (!opts.staffId || !opts.schedule || !opts.timeSlot) return null;
  return (DB.classes || []).find(function (c) {
    if (opts.excludeClassId && c.id === opts.excludeClassId) return false;
    var st = clsGetStatus(c);
    if (st === "ended" || c.ended) return false;
    if ((c.staff || []).indexOf(opts.staffId) === -1) return false;
    if (!clsSchedulesOverlap(c.schedule, opts.schedule)) return false;
    if (!clsTimeSlotsOverlap(c.timeSlot, opts.timeSlot)) return false;
    return clsDateRangesOverlap(c.startDate, c.endDate, opts.startDate, opts.endDate);
  }) || null;
}

function clsGetUserCampus(u) {
  if (u && u.campus) return u.campus;
  var addr = String((u && u.address) || "");
  for (var i = 0; i < CLS_CAMPUSES.length; i++) {
    if (addr.indexOf(CLS_CAMPUSES[i]) !== -1) return CLS_CAMPUSES[i];
  }
  return CLS_CAMPUSES[0] || "Cơ sở Chùa Bộc";
}

function clsSplitTimeSlot(slot) {
  var m = String(slot || "").match(/(\d{1,2}:\d{2})\s*[–-]\s*(\d{1,2}:\d{2})/);
  if (!m) return { start: "", end: "" };
  var pad = function (t) {
    var p = t.split(":");
    return String(p[0]).padStart(2, "0") + ":" + String(p[1]).padStart(2, "0");
  };
  return { start: pad(m[1]), end: pad(m[2]) };
}

function clsAddHoursToTime(hhmm, addHours) {
  var m = String(hhmm || "").match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return "";
  var totalMin = parseInt(m[1], 10) * 60 + parseInt(m[2], 10) + Math.round((addHours || 2) * 60);
  if (totalMin > 22 * 60 + 30) totalMin = 22 * 60 + 30;
  var hh = Math.floor(totalMin / 60);
  var mm = totalMin % 60;
  return String(hh).padStart(2, "0") + ":" + String(mm).padStart(2, "0");
}

function clsTimeToMin(hhmm) {
  var m = String(hhmm || "").match(/^(\d{1,2}):(\d{2})$/);
  return m ? (parseInt(m[1], 10) * 60 + parseInt(m[2], 10)) : -1;
}

function clsValidateTimeRange(start, end) {
  if (!start || !end) return "Vui lòng chọn giờ bắt đầu và giờ kết thúc";
  var sMin = clsTimeToMin(start);
  var eMin = clsTimeToMin(end);
  if (sMin < 0 || eMin < 0) return "Khung giờ học không hợp lệ";
  if (eMin <= sMin) return "Giờ kết thúc phải sau giờ bắt đầu";
  return "";
}

function clsGetScheduleDays(schedKey) {
  var s = CLS_SCHEDULES.find(function (x) { return x.key === schedKey; });
  return s ? s.days : [];
}

function clsSchedulesOverlap(schedA, schedB) {
  if (!schedA || !schedB) return false;
  if (schedA === schedB) return true;
  var dA = clsGetScheduleDays(schedA);
  var dB = clsGetScheduleDays(schedB);
  return dA.some(function (d) { return dB.indexOf(d) !== -1; });
}

function clsTimeSlotsOverlap(slotA, slotB) {
  var pA = clsSplitTimeSlot(slotA);
  var pB = clsSplitTimeSlot(slotB);
  var sA = clsTimeToMin(pA.start), eA = clsTimeToMin(pA.end);
  var sB = clsTimeToMin(pB.start), eB = clsTimeToMin(pB.end);
  if (sA < 0 || eA < 0 || sB < 0 || eB < 0) return String(slotA || "") === String(slotB || "");
  return sA < eB && sB < eA;
}

function clsDateRangesOverlap(startA, endA, startB, endB) {
  if (!startA || !endA || !startB || !endB) return true;
  return startA <= endB && startB <= endA;
}

function clsNormRoomKey(roomStr, campusStr) {
  var r = String(roomStr || "").trim();
  if (!r) return "";
  var parts = r.split("–").map(function (x) { return x.trim(); });
  var code = parts[0].toLowerCase().replace(/\s+/g, " ");
  var camp = (parts[1] || String(campusStr || "")).trim().toLowerCase().replace(/\s+/g, " ");
  if (!code || code === camp) return "";
  return code + "::" + camp;
}

function clsFindRoomConflict(opts) {
  var targetRoomKey = clsNormRoomKey(opts.roomCode || opts.room, opts.campus);
  if (!targetRoomKey || !opts.schedule || !opts.timeSlot) return null;
  return (DB.classes || []).find(function (c) {
    if (opts.excludeClassId && c.id === opts.excludeClassId) return false;
    var st = clsGetStatus(c);
    if (st === "ended" || c.ended) return false;
    var cKey = clsNormRoomKey(c.room, c.campus);
    if (!cKey || cKey !== targetRoomKey) return false;
    if (!clsSchedulesOverlap(c.schedule, opts.schedule)) return false;
    if (!clsTimeSlotsOverlap(c.timeSlot, opts.timeSlot)) return false;
    return clsDateRangesOverlap(c.startDate, c.endDate, opts.startDate, opts.endDate);
  }) || null;
}

function clsFindStaffConflict(opts) {
  if (!opts.staffId || !opts.schedule || !opts.timeSlot) return null;
  return (DB.classes || []).find(function (c) {
    if (opts.excludeClassId && c.id === opts.excludeClassId) return false;
    var st = clsGetStatus(c);
    if (st === "ended" || c.ended) return false;
    if ((c.staff || []).indexOf(opts.staffId) === -1) return false;
    if (!clsSchedulesOverlap(c.schedule, opts.schedule)) return false;
    if (!clsTimeSlotsOverlap(c.timeSlot, opts.timeSlot)) return false;
    return clsDateRangesOverlap(c.startDate, c.endDate, opts.startDate, opts.endDate);
  }) || null;
}

function clsOpenCreatePage(presetCourse) {
  clsInitState();
  UI.cls.mode = "create";
  UI.cls.createDraft = {
    course: presetCourse || "",
    name: "",
    schedule: "",
    startTime: "",
    endTime: "",
    timeSlot: "",
    startDate: "",
    totalSessions: "",
    campus: clsGetUserCampus(currentUser()),
    room: "",
    gvuId: "",
    staffId: "",
    errors: {}
  };
  render();
}

function clsSyncCreateDraft() {
  var d = UI.cls.createDraft;
  if (!d) return;
  if ($("cc-course")) d.course = $("cc-course").value;
  if ($("cc-name")) d.name = $("cc-name").value;
  if ($("cc-sched")) d.schedule = $("cc-sched").value;
  if ($("cc-time-start") || $("cc-time-end")) {
    var stVal = $("cc-time-start") ? $("cc-time-start").value : (d.startTime || "");
    var enVal = $("cc-time-end") ? $("cc-time-end").value : (d.endTime || "");
    if (stVal && !enVal && stVal !== d.startTime) {
      enVal = clsAddHoursToTime(stVal, 2);
    }
    d.startTime = stVal;
    d.endTime = enVal;
    d.timeSlot = (stVal && enVal) ? (stVal + " – " + enVal) : "";
  } else if (d.timeSlot && (!d.startTime || !d.endTime)) {
    var sp = clsSplitTimeSlot(d.timeSlot);
    d.startTime = sp.start;
    d.endTime = sp.end;
  }
  if ($("cc-start")) d.startDate = $("cc-start").value;
  if ($("cc-sessions")) {
    var rawSess = String($("cc-sessions").value || "").replace(/[^0-9]/g, "");
    d.totalSessions = rawSess === "" ? "" : (parseInt(rawSess, 10) || "");
  }
  if ($("cc-campus")) d.campus = $("cc-campus").value;
  if ($("cc-room")) d.room = $("cc-room").value;
  if ($("cc-gvu")) d.gvuId = $("cc-gvu").value;
  if ($("cc-staff")) d.staffId = $("cc-staff").value;
}

function clsCreateFieldChange(resetStaff) {
  clsSyncCreateDraft();
  var d = UI.cls.createDraft;
  if (d && d.errors) {
    if (d.course) delete d.errors.course;
    if ((d.name || "").trim()) delete d.errors.name;
    if (d.schedule) delete d.errors.schedule;
    if (d.timeSlot) delete d.errors.timeSlot;
    if (d.startDate && !clsIsPastOrStarted(d.startDate)) delete d.errors.startDate;
    if (parseInt(d.totalSessions, 10) >= 1) delete d.errors.totalSessions;
    if (d.campus) delete d.errors.campus;
    delete d.errors.room;
    if (d.gvuId) delete d.errors.gvuId;
    if (d.staffId) delete d.errors.staffId;
  }
  if (resetStaff && d) {
    if (!d.course) {
      d.staffId = "";
      d.totalSessions = "";
    } else {
      var elig = clsGetEligibleStaff(d.course);
      if (!elig.some(function (x) { return x.id === d.staffId; })) {
        d.staffId = "";
      }
      var courseObj = (DB.courses || []).find(function (x) { return x.name === d.course; });
      d.totalSessions = courseObj && courseObj.totalSessions ? courseObj.totalSessions : "";
      if (d.errors && d.totalSessions) delete d.errors.totalSessions;
    }
  }
  render();
}

function clsSubmitCreate(e) {
  if (e) e.preventDefault();
  clsSyncCreateDraft();
  var d = UI.cls.createDraft;
  var errs = {};

  if (!d.course) errs.course = "Vui lòng chọn khóa học";
  if (!(d.name || "").trim()) errs.name = "Vui lòng nhập tên lớp học";
  if (!d.schedule) errs.schedule = "Vui lòng chọn lịch học cố định";
  var cParts = (d.startTime || d.endTime) ? { start: d.startTime, end: d.endTime } : clsSplitTimeSlot(d.timeSlot);
  var timeErr = clsValidateTimeRange(cParts.start, cParts.end);
  if (timeErr) errs.timeSlot = timeErr;
  else d.timeSlot = cParts.start + " – " + cParts.end;
  if (!d.startDate) errs.startDate = "Vui lòng chọn ngày bắt đầu";
  else if (clsIsPastOrStarted(d.startDate)) errs.startDate = "Ngày bắt đầu phải sau ngày hiện tại";
  var selCourseObj = d.course ? (DB.courses || []).find(function (x) { return x.name === d.course; }) : null;
  var sessNum = (selCourseObj && selCourseObj.totalSessions) ? parseInt(selCourseObj.totalSessions, 10) : (parseInt(d.totalSessions, 10) || 0);
  if (sessNum) d.totalSessions = sessNum;
  if (d.course && (!sessNum || sessNum < 1)) errs.totalSessions = "Khóa học chưa cấu hình tổng số buổi học hợp lệ";
  if (!d.campus) errs.campus = "Vui lòng chọn cơ sở đào tạo";
  if (!d.gvuId) errs.gvuId = "Vui lòng phân công Giáo vụ phụ trách";
  if (!d.staffId) errs.staffId = "Vui lòng phân công Nhân sự lớp phụ trách";

  if (!errs.schedule && !errs.timeSlot && !errs.startDate && !errs.totalSessions && sessNum > 0) {
    var checkSched = clsGenerateSchedule(d.startDate, d.schedule, sessNum, []);
    var roomConf = clsFindRoomConflict({
      roomCode: d.room,
      campus: d.campus,
      schedule: d.schedule,
      timeSlot: d.timeSlot,
      startDate: d.startDate,
      endDate: checkSched.expectedEndDate
    });
    if (roomConf) {
      errs.room = "Phòng " + d.room.trim() + " đã bị trùng lịch với lớp " + roomConf.name + " (" + roomConf.id + " · Thứ " + roomConf.schedule + ", " + roomConf.timeSlot + ")";
    }
    if (d.staffId) {
      var staffConf = clsFindStaffConflict({
        staffId: d.staffId,
        schedule: d.schedule,
        timeSlot: d.timeSlot,
        startDate: d.startDate,
        endDate: checkSched.expectedEndDate
      });
      if (staffConf) {
        var stuU = getUser(d.staffId);
        errs.staffId = (stuU ? stuU.name : d.staffId) + " đã có lịch dạy trùng với lớp " + staffConf.name + " (" + staffConf.id + " · Thứ " + staffConf.schedule + ", " + staffConf.timeSlot + ")";
      }
    }
  }

  d.errors = errs;
  if (Object.keys(errs).length > 0) {
    render();
    return;
  }

  var sched = clsGenerateSchedule(d.startDate, d.schedule, sessNum, []);
  var lvlCode = clsGetLevelCode(d.course);
  var seq = DB.nextClassSeq || 12;
  DB.nextClassSeq = seq + 1;
  var classId = lvlCode + "-SK" + String(seq).padStart(3, "0") + "-" + clsFormatCodeDate(d.startDate) + "-" + clsFormatCodeDate(sched.expectedEndDate);

  var courseObj = (DB.courses || []).find(function (x) { return x.name === d.course; });
  var newClass = {
    id: classId,
    name: d.name.trim(),
    level: d.course,
    levelCode: lvlCode,
    courseId: courseObj ? courseObj.id : "CRS-001",
    campus: d.campus,
    schedule: d.schedule,
    timeSlot: d.timeSlot,
    room: (d.room ? d.room.trim() + " – " : "") + d.campus,
    startDate: d.startDate,
    endDate: sched.expectedEndDate,
    totalSessions: sessNum,
    gvuId: d.gvuId,
    staff: [d.staffId],
    status: "draft",
    ended: false,
    privateHolidays: [],
    students: []
  };

  DB.classes.unshift(newClass);
  clsAddAuditLog(
    newClass.id,
    "Tạo lớp mới (Nháp)",
    "Sinh mã lớp " + newClass.id + " · Khai giảng " + clsFormatVN(newClass.startDate) + " · Kết thúc dự kiến " + clsFormatVN(newClass.endDate),
    currentUser().id
  );
  pushNotification(
    d.gvuId,
    "Phân công phụ trách lớp nháp – " + newClass.name,
    "Giáo vụ trưởng vừa tạo lớp " + newClass.name + " (" + newClass.id + ") ở trạng thái Nháp. Vui lòng upload danh sách học viên chính thức.",
    "info"
  );
  saveDB(DB);

  UI.cls.mode = "detail";
  UI.cls.selectedId = newClass.id;
  UI.cls.detailTab = "students";
  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="popup-alert-box" style="max-width:460px;">' +
        '<button type="button" class="popup-close-x" onclick="closeModal()" aria-label="Đóng">' + ic("x") + '</button>' +
        '<div class="popup-icon-circle ok">' + ic("check", "ic-lg") + '</div>' +
        '<h3>Tạo lớp học thành công</h3>' +
        '<p>Hệ thống đã sinh mã lớp <b>' + esc(newClass.id) + '</b> với trạng thái ban đầu là <b>Nháp</b>. Giáo vụ phụ trách có thể tải lên danh sách học viên để hoàn tất mở lớp.</p>' +
        '<div class="popup-alert-actions">' +
          '<button type="button" class="btn btn-ghost" onclick="closeModal()">Xem chi tiết lớp</button>' +
          '<button type="button" class="btn btn-primary" onclick="closeModal();clsOpenImportPage(\'' + esc(newClass.id) + '\')">Nhập danh sách HV</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  render();
}

function renderClassCreatePage(u) {
  var d = UI.cls.createDraft;
  if (!d) { clsOpenCreatePage(); return ""; }
  var errs = d.errors || {};
  var selectedCourse = d.course ? (DB.courses || []).find(function (x) { return x.name === d.course; }) : null;
  if (selectedCourse && !d.totalSessions) d.totalSessions = selectedCourse.totalSessions;
  var lvlCode = d.course ? clsGetLevelCode(d.course) : "";
  var sessNum = parseInt(d.totalSessions, 10) || 0;
  var canPreview = !!(d.course && d.schedule && d.startDate && sessNum >= 6);
  var sched = canPreview ? clsGenerateSchedule(d.startDate, d.schedule, sessNum, []) : { dates: [], skippedHolidays: [], lastSessionDate: "", expectedEndDate: "" };
  var previewId = canPreview ? (lvlCode + "-SK" + String(DB.nextClassSeq || 12).padStart(3, "0") + "-" + clsFormatCodeDate(d.startDate) + "-" + clsFormatCodeDate(sched.expectedEndDate)) : "—";

  var gvuList = (DB.users || []).filter(function (x) { return x.role === "gvu" && x.status !== "deleted"; });
  gvuList.sort(function (a, b) { return clsCountGvuClasses(a.id) - clsCountGvuClasses(b.id); });

  var staffList = d.course ? clsGetEligibleStaff(d.course).slice() : [];
  staffList.sort(function (a, b) { return clsCountStaffClasses(a.id) - clsCountStaffClasses(b.id); });

  return (
    '<div class="mb-12"><button type="button" class="btn-link" onclick="clsOpenList(\'list\')">' + ic("arrowLeft", "ic-sm") + ' Quay lại danh sách lớp học</button></div>' +
    '<div class="kicker">QUẢN LÝ LỚP HỌC / TẠO LỚP MỚI</div>' +
    '<div class="page-header">' +
      '<div><h1>Tạo lớp học mới</h1><p>Thiết lập thông tin khóa học, nhân sự phụ trách và kiểm tra trước lịch học dự kiến.</p></div>' +
    '</div>' +
    '<div class="kn-workspace-grid cls-create-grid">' +
      '<form class="card usr-edit-form" style="margin-bottom:0;" onsubmit="clsSubmitCreate(event)" novalidate>' +
        '<h3 class="card-title mb-12">Thông tin lớp học</h3>' +
        '<div class="kn-form-row-2">' +
          '<div>' +
            '<label class="field-label" for="cc-course" style="margin-top:0;">Khóa học &amp; Level <span style="color:var(--danger)">*</span></label>' +
            '<select id="cc-course" class="input' + (errs.course ? ' is-error' : '') + '" onchange="clsCreateFieldChange(true)">' +
              '<option value=""' + (!d.course ? " selected" : "") + '>-- Chọn khóa học --</option>' +
              (DB.courses || []).map(function (co) {
                return '<option value="' + esc(co.name) + '"' + (d.course === co.name ? " selected" : "") + '>' + esc(co.name) + ' (' + clsGetLevelCode(co.name) + ')</option>';
              }).join("") +
            '</select>' +
            clsRenderFieldErr(errs.course) +
          '</div>' +
          '<div>' +
            '<label class="field-label" for="cc-name" style="margin-top:0;">Tên lớp học <span style="color:var(--danger)">*</span></label>' +
            '<input id="cc-name" class="input' + (errs.name ? ' is-error' : '') + '" placeholder="VD: IELTS Intensive 6.5 – K18" value="' + esc(d.name) + '" oninput="clsSyncCreateDraft()">' +
            clsRenderFieldErr(errs.name) +
          '</div>' +
        '</div>' +

        (selectedCourse
          ? '<div class="cls-course-spec-card mt-12">' +
              '<div class="cls-course-spec-head">' + ic("book", "ic-sm") + ' <b>Thông tin chuẩn hóa: ' + esc(selectedCourse.name) + '</b> <span class="chip chip-ok">Mục tiêu IELTS ' + esc(selectedCourse.targetScore || "—") + '</span></div>' +
              '<div class="cls-course-spec-grid">' +
                '<div class="cls-spec-pill"><span>Số buổi học</span><b>' + (selectedCourse.totalSessions || 0) + ' buổi</b></div>' +
                '<div class="cls-spec-pill"><span>Số BTVN</span><b>' + (selectedCourse.totalHomeworks || 0) + ' bài</b></div>' +
                '<div class="cls-spec-pill"><span>Nghỉ tối đa</span><b>' + (selectedCourse.maxAbsences || 3) + ' buổi</b></div>' +
                '<div class="cls-spec-pill"><span>Học bù tối đa</span><b>' + (selectedCourse.maxMakeups || 3) + ' buổi</b></div>' +
                '<div class="cls-spec-pill"><span>BTVN tối thiểu (' + (selectedCourse.minHomeworkPct != null ? selectedCourse.minHomeworkPct : 80) + '%)</span><b>' + (selectedCourse.minHomeworks || 0) + ' bài</b></div>' +
                '<div class="cls-spec-pill"><span>Thiếu BTVN tối đa</span><b>' + (selectedCourse.maxMissingHomeworks || 0) + ' bài</b></div>' +
              '</div>' +
            '</div>'
          : '') +

        '<div class="kn-form-row-2 mt-12">' +
          '<div>' +
            '<label class="field-label" for="cc-sched" style="margin-top:0;">Lịch học cố định trong tuần <span style="color:var(--danger)">*</span></label>' +
            '<select id="cc-sched" class="input' + (errs.schedule ? ' is-error' : '') + '" onchange="clsCreateFieldChange(false)">' +
              '<option value=""' + (!d.schedule ? " selected" : "") + '>-- Chọn lịch học --</option>' +
              CLS_SCHEDULES.map(function (s) {
                return '<option value="' + esc(s.key) + '"' + (d.schedule === s.key ? " selected" : "") + '>' + esc(s.label) + '</option>';
              }).join("") +
            '</select>' +
            clsRenderFieldErr(errs.schedule) +
          '</div>' +
          (function () {
            var tp = (d.startTime || d.endTime) ? { start: d.startTime || "", end: d.endTime || "" } : clsSplitTimeSlot(d.timeSlot);
            return (
              '<div>' +
                '<label class="field-label" for="cc-time-start" style="margin-top:0;">Khung giờ học (Bắt đầu – Kết thúc) <span style="color:var(--danger)">*</span></label>' +
                '<div class="cls-time-range">' +
                  '<input id="cc-time-start" class="input' + (errs.timeSlot ? ' is-error' : '') + '" type="time" value="' + esc(tp.start) + '" onchange="clsCreateFieldChange(false)" aria-label="Giờ bắt đầu">' +
                  '<span class="cls-time-sep">–</span>' +
                  '<input id="cc-time-end" class="input' + (errs.timeSlot ? ' is-error' : '') + '" type="time" value="' + esc(tp.end) + '" onchange="clsCreateFieldChange(false)" aria-label="Giờ kết thúc">' +
                '</div>' +
                clsRenderFieldErr(errs.timeSlot) +
              '</div>'
            );
          })() +
        '</div>' +

        '<div class="kn-form-row-2 mt-12">' +
          '<div>' +
            '<label class="field-label" for="cc-start" style="margin-top:0;">Ngày bắt đầu <span style="color:var(--danger)">*</span></label>' +
            '<input id="cc-start" class="input' + (errs.startDate ? ' is-error' : '') + '" type="date" value="' + esc(d.startDate) + '" onchange="clsCreateFieldChange(false)">' +
            clsRenderFieldErr(errs.startDate) +
          '</div>' +
          '<div>' +
            '<label class="field-label" for="cc-sessions" style="margin-top:0;">Tổng số buổi học</label>' +
            '<input id="cc-sessions" class="input' + (errs.totalSessions ? ' is-error' : '') + '" type="text" readonly disabled placeholder="Tự động theo khóa học" value="' + esc(d.totalSessions ? (d.totalSessions + " buổi") : "") + '">' +
            clsRenderFieldErr(errs.totalSessions) +
          '</div>' +
        '</div>' +

        '<div class="kn-form-row-2 mt-12">' +
          '<div>' +
            '<label class="field-label" for="cc-campus" style="margin-top:0;">Cơ sở đào tạo</label>' +
            '<input id="cc-campus" class="input" value="' + esc(d.campus || clsGetUserCampus(currentUser())) + '" readonly disabled>' +
          '</div>' +
          '<div>' +
            '<label class="field-label" for="cc-room" style="margin-top:0;">Phòng học</label>' +
            '<input id="cc-room" class="input' + (errs.room ? ' is-error' : '') + '" placeholder="VD: P305" value="' + esc(d.room) + '" oninput="clsSyncCreateDraft();if(UI.cls.createDraft.errors)delete UI.cls.createDraft.errors.room;">' +
            clsRenderFieldErr(errs.room) +
          '</div>' +
        '</div>' +

        '<div class="kn-form-row-2 mt-12">' +
          '<div>' +
            '<label class="field-label" for="cc-gvu" style="margin-top:0;">Giáo vụ phụ trách <span style="color:var(--danger)">*</span></label>' +
            '<select id="cc-gvu" class="input' + (errs.gvuId ? ' is-error' : '') + '" onchange="clsCreateFieldChange(false)">' +
              '<option value=""' + (!d.gvuId ? " selected" : "") + '>-- Chọn giáo vụ phụ trách --</option>' +
              gvuList.map(function (g) {
                var cnt = clsCountGvuClasses(g.id);
                return '<option value="' + esc(g.id) + '"' + (d.gvuId === g.id ? " selected" : "") + '>' + esc(g.name) + ' (' + g.id + ') · Đang phụ trách ' + cnt + ' lớp</option>';
              }).join("") +
            '</select>' +
            '<div class="text-muted" style="font-size:11.5px;margin-top:3px;">Danh sách ưu tiên sắp xếp theo số lớp đang phụ trách từ thấp đến cao.</div>' +
            clsRenderFieldErr(errs.gvuId) +
          '</div>' +
          '<div>' +
            '<label class="field-label" for="cc-staff" style="margin-top:0;">Nhân sự lớp phụ trách <span style="color:var(--danger)">*</span></label>' +
            '<select id="cc-staff" class="input' + (errs.staffId ? ' is-error' : '') + '" ' + (!d.course ? "disabled" : "") + ' onchange="clsCreateFieldChange(false)">' +
              '<option value=""' + (!d.staffId ? " selected" : "") + '>' + (d.course ? '-- Chọn nhân sự lớp --' : '-- Chọn khóa học trước --') + '</option>' +
              staffList.map(function (s) {
                var cnt = clsCountStaffClasses(s.id);
                var cConf = (d.schedule && d.timeSlot)
                  ? clsFindStaffConflict({
                      staffId: s.id,
                      schedule: d.schedule,
                      timeSlot: d.timeSlot,
                      startDate: d.startDate,
                      endDate: sched ? sched.expectedEndDate : ""
                    })
                  : null;
                return '<option value="' + esc(s.id) + '"' + (d.staffId === s.id ? " selected" : "") + '>' + esc(s.name) + ' (' + s.id + ') · Đang phụ trách ' + cnt + ' lớp' + (cConf ? (' · Trùng lịch ' + cConf.id) : '') + '</option>';
              }).join("") +
            '</select>' +
            '<div class="text-muted" style="font-size:11.5px;margin-top:3px;">' + (d.course ? ('Chỉ hiển thị nhân sự đủ năng lực giảng dạy cấp độ ' + esc(d.course) + '.') : 'Chọn khóa học để lọc nhân sự lớp đủ năng lực giảng dạy.') + '</div>' +
            clsRenderFieldErr(errs.staffId) +
          '</div>' +
        '</div>' +

        '<div class="flex justify-end gap-8 mt-16" style="padding-top:12px;border-top:1px solid var(--border);">' +
          '<button type="button" class="btn btn-ghost" onclick="clsOpenList(\'list\')">Hủy</button>' +
          '<button type="submit" class="btn btn-primary">' + ic("check", "ic-sm") + ' Xác nhận tạo lớp</button>' +
        '</div>' +
      '</form>' +

      '<aside class="kn-side-card" style="padding:18px 20px;">' +
        '<div class="kn-side-head">' + ic("calendar") + '<span>Xem trước lịch học dự kiến</span></div>' +
        '<div class="kn-summary-row"><span>Mã lớp dự kiến</span>' + (canPreview ? '<b class="kn-code-id">' + esc(previewId) + '</b>' : '<span class="text-muted">Chưa đủ thông tin</span>') + '</div>' +
        '<div class="kn-summary-row"><span>Trạng thái khởi tạo</span><span class="chip chip-muted">Nháp</span></div>' +
        '<div class="kn-summary-row"><span>Tổng số buổi</span><b>' + (canPreview ? (sched.dates.length + ' buổi') : '—') + '</b></div>' +
        '<div class="kn-summary-row"><span>Buổi học cuối</span><b>' + (canPreview ? clsFormatVN(sched.lastSessionDate) : '—') + '</b></div>' +
        '<div class="kn-summary-row"><span>Ngày kết thúc dự kiến</span><b style="color:var(--primary);">' + (canPreview ? clsFormatVN(sched.expectedEndDate) : '—') + '</b></div>' +
        (canPreview
          ? '<div class="text-muted" style="font-size:11.5px;margin-top:4px;">Đã cộng thêm 1 tuần dự trữ vào ngày kết thúc dự kiến.</div>' +
            '<div class="mt-12" style="font-size:12px;font-weight:700;color:var(--text-soft);margin-bottom:6px;">Lịch chi tiết các buổi (' + sched.dates.length + ' buổi)</div>' +
            '<div class="cls-sched-preview-list">' +
              sched.dates.slice(0, 12).map(function (iso, idx) {
                return '<div class="cls-sched-pill"><span>Buổi ' + String(idx + 1).padStart(2, "0") + '</span><b>' + clsWeekdayVN(iso) + ', ' + clsFormatVN(iso) + '</b></div>';
              }).join("") +
              (sched.dates.length > 12 ? '<div class="text-muted" style="text-align:center;font-size:11.5px;padding:4px 0;">... và ' + (sched.dates.length - 12) + ' buổi tiếp theo đến ' + clsFormatVN(sched.lastSessionDate) + '</div>' : '') +
            '</div>'
          : '<div class="empty-state" style="padding:24px 10px;font-size:12.5px;">Vui lòng chọn <b>Khóa học</b>, <b>Lịch học</b>, <b>Ngày bắt đầu</b> và <b>Tổng số buổi</b> để xem trước lịch học và ngày kết thúc dự kiến.</div>') +
      '</aside>' +
    '</div>'
  );
}

/* ==================== 2.2 Upload danh sách HV & 2.3 Thêm HV sau khi tạo lớp ==================== */
function clsBuildSampleImportRows(variant) {
  if (variant === "valid_12") {
    return [
      { name: "Nguyễn Gia Huy", dob: "2007-05-12", phone: "0981100201", email: "huy.ng26@gmail.com", parentName: "", parentEmail: "" },
      { name: "Trần Ngọc Diệp", dob: "2008-03-19", phone: "0981100202", email: "diep.tn26@gmail.com", parentName: "", parentEmail: "" },
      { name: "Lê Minh Khang", dob: "2012-08-22", phone: "0981100203", email: "khang.lm26@gmail.com", parentName: "Lê Văn Sơn", parentEmail: "son.lv.ph@gmail.com" },
      { name: "Phạm Thảo Vy", dob: "2007-11-04", phone: "0981100204", email: "vy.pt26@gmail.com", parentName: "", parentEmail: "" },
      { name: "Hoàng Anh Đức", dob: "2006-09-17", phone: "0981100205", email: "duc.ha26@gmail.com", parentName: "", parentEmail: "" },
      { name: "Vũ Khánh Ngọc", dob: "2011-12-01", phone: "0981100206", email: "ngoc.vk26@gmail.com", parentName: "Vũ Thị Lan", parentEmail: "lan.vt.ph@gmail.com" },
      { name: "Đặng Quốc Bảo", dob: "2008-02-28", phone: "0981100207", email: "bao.dq26@gmail.com", parentName: "", parentEmail: "" },
      { name: "Bùi Phương Linh", dob: "2007-07-15", phone: "0981100208", email: "linh.bp26@gmail.com", parentName: "", parentEmail: "" },
      { name: "Đỗ Hải Đăng", dob: "2009-01-11", phone: "0981100209", email: "dang.dh26@gmail.com", parentName: "", parentEmail: "" },
      { name: "Ngô Tường Lâm", dob: "2008-10-03", phone: "0981100210", email: "lam.nt26@gmail.com", parentName: "", parentEmail: "" },
      { name: "Dương Bảo Hân", dob: "2012-04-09", phone: "0981100211", email: "han.db26@gmail.com", parentName: "Dương Minh Đức", parentEmail: "duc.dm.ph@gmail.com" },
      { name: "Phạm Khánh Linh", dob: "2009-02-11", phone: "0394445577", email: "linh.pk@student.skillup.edu.vn", parentName: "", parentEmail: "" }
    ];
  }
  if (variant === "under_10") {
    return clsBuildSampleImportRows("valid_12").slice(0, 8);
  }
  if (variant === "over_17_draft") {
    return clsBuildSampleImportRows("valid_12").concat([
      { name: "Tô Minh Quân", dob: "2007-04-14", phone: "0972200301", email: "quan.tm26@gmail.com", parentName: "", parentEmail: "" },
      { name: "Lý Thanh Trúc", dob: "2008-06-21", phone: "0972200302", email: "truc.lt26@gmail.com", parentName: "", parentEmail: "" },
      { name: "Chu Quang Hải", dob: "2007-09-10", phone: "0972200303", email: "hai.cq26@gmail.com", parentName: "", parentEmail: "" },
      { name: "Mai Khánh Huyền", dob: "2012-01-18", phone: "0972200304", email: "huyen.mk26@gmail.com", parentName: "Mai Văn Hùng", parentEmail: "hung.mv.ph@gmail.com" },
      { name: "Trịnh Nhật Nam", dob: "2008-11-29", phone: "0972200305", email: "nam.tn26@gmail.com", parentName: "", parentEmail: "" },
      { name: "Phan Thảo Nhi", dob: "2007-08-07", phone: "0972200306", email: "nhi.pt26@gmail.com", parentName: "", parentEmail: "" }
    ]);
  }
  if (variant === "with_issues") {
    // 13 dòng: có 1 dòng thiếu email PH (<16t), 1 dòng sai SĐT, 1 cặp trùng (Họ tên + SĐT), 1 dòng trùng lịch học (HV001 đang học IELTS-65-K12 cùng ca 2-4-6 18:30-20:30)
    return [
      { name: "Nguyễn Gia Huy", dob: "2007-05-12", phone: "0981100201", email: "huy.ng26@gmail.com", parentName: "", parentEmail: "" },
      { name: "Trần Ngọc Diệp", dob: "2008-03-19", phone: "098110", email: "diep.tn26@gmail.com", parentName: "", parentEmail: "" }, // Lỗi SĐT
      { name: "Lê Minh Khang", dob: "2012-08-22", phone: "0981100203", email: "khang.lm26@gmail.com", parentName: "Lê Văn Sơn", parentEmail: "" }, // <16 thiếu email PH
      { name: "Nguyễn Gia Huy", dob: "2007-05-12", phone: "0981100201", email: "huy.ng26@gmail.com", parentName: "", parentEmail: "" }, // Trùng dòng 1
      { name: "Nguyễn Minh An", dob: "2008-05-14", phone: "0365112244", email: "an.nm@student.skillup.edu.vn", parentName: "", parentEmail: "" }, // Trùng lịch lớp IELTS-65-K12
      { name: "Phạm Thảo Vy", dob: "2007-11-04", phone: "0981100204", email: "vy.pt26@gmail.com", parentName: "", parentEmail: "" },
      { name: "Hoàng Anh Đức", dob: "2006-09-17", phone: "0981100205", email: "duc.ha26@gmail.com", parentName: "", parentEmail: "" },
      { name: "Vũ Khánh Ngọc", dob: "2011-12-01", phone: "0981100206", email: "ngoc.vk26@gmail.com", parentName: "Vũ Thị Lan", parentEmail: "lan.vt.ph@gmail.com" },
      { name: "Đặng Quốc Bảo", dob: "2008-02-28", phone: "0981100207", email: "bao.dq26@gmail.com", parentName: "", parentEmail: "" },
      { name: "Bùi Phương Linh", dob: "2007-07-15", phone: "0981100208", email: "linh.bp26@gmail.com", parentName: "", parentEmail: "" },
      { name: "Đỗ Hải Đăng", dob: "2009-01-11", phone: "0981100209", email: "dang.dh26@gmail.com", parentName: "", parentEmail: "" },
      { name: "Ngô Tường Lâm", dob: "2008-10-03", phone: "0981100210", email: "lam.nt26@gmail.com", parentName: "", parentEmail: "" },
      { name: "Dương Bảo Hân", dob: "2012-04-09", phone: "0981100211", email: "han.db26@gmail.com", parentName: "Dương Minh Đức", parentEmail: "duc.dm.ph@gmail.com" }
    ];
  }
  if (variant === "over_17") {
    // Dùng cho 2.3 thêm bổ sung vào lớp K15 (đang có 12 HV) -> thêm 7 HV = 19 HV (dư 2 HV tô đỏ)
    return [
      { name: "Tô Minh Quân", dob: "2007-04-14", phone: "0972200301", email: "quan.tm26@gmail.com", parentName: "", parentEmail: "" },
      { name: "Lý Thanh Trúc", dob: "2008-06-21", phone: "0972200302", email: "truc.lt26@gmail.com", parentName: "", parentEmail: "" },
      { name: "Chu Quang Hải", dob: "2007-09-10", phone: "0972200303", email: "hai.cq26@gmail.com", parentName: "", parentEmail: "" },
      { name: "Mai Khánh Huyền", dob: "2012-01-18", phone: "0972200304", email: "huyen.mk26@gmail.com", parentName: "Mai Văn Hùng", parentEmail: "hung.mv.ph@gmail.com" },
      { name: "Trịnh Nhật Nam", dob: "2008-11-29", phone: "0972200305", email: "nam.tn26@gmail.com", parentName: "", parentEmail: "" },
      { name: "Phan Thảo Nhi", dob: "2007-08-07", phone: "0972200306", email: "nhi.pt26@gmail.com", parentName: "", parentEmail: "" },
      { name: "Cao Đức Mạnh", dob: "2006-12-15", phone: "0972200307", email: "manh.cd26@gmail.com", parentName: "", parentEmail: "" }
    ];
  }
  return [];
}

function clsValidateImportRows(cls, rows, isSupplement) {
  var keyCounts = {};
  rows.forEach(function (r) {
    var k = (r.name || "").trim().toLowerCase() + "|" + (r.phone || "").replace(/\s+/g, "");
    if (k !== "|") keyCounts[k] = (keyCounts[k] || 0) + 1;
  });

  var currentCount = isSupplement ? clsActiveStudentCount(cls) : 0;
  var remainingSlots = 17 - currentCount;
  var validSlotsUsed = 0;

  return rows.map(function (r, idx) {
    var issues = [];
    var kind = "ok"; // ok | error | dup | conflict | overflow
    var name = (r.name || "").trim();
    var phone = (r.phone || "").replace(/\s+/g, "");
    var email = (r.email || "").trim().toLowerCase();
    var dob = (r.dob || "").trim();
    var age = clsCalcAge(dob);
    var under16 = dob && age < 16;

    if (!name) issues.push("Thiếu họ tên");
    if (!dob || !clsParseDate(dob)) issues.push("Ngày sinh không hợp lệ");
    if (!phone || !/^(0|\+84)[0-9]{8,10}$/.test(phone)) issues.push("SĐT sai định dạng");
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) issues.push("Email sai định dạng");
    if (under16 && !(r.parentName || "").trim()) issues.push("HV dưới 16 tuổi thiếu tên phụ huynh");
    if (under16 && (!(r.parentEmail || "").trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test((r.parentEmail || "").trim()))) {
      issues.push("HV dưới 16 tuổi thiếu email phụ huynh");
    }

    var existingStu = clsFindStudentByNamePhone(name, phone);
    var alreadyInClass = existingStu && (cls.students || []).some(function (s) {
      return s.id === existingStu.id && !s.droppedAt;
    });
    if (alreadyInClass) issues.push("Học viên đã có trong lớp này");

    var k = name.toLowerCase() + "|" + phone;
    var isDup = k !== "|" && keyCounts[k] > 1;
    var conflictClass = existingStu ? clsCheckStudentScheduleConflict(existingStu.id, cls) : null;

    if (issues.length > 0) {
      kind = "error";
    } else if (isDup) {
      kind = "dup";
      issues.push("Trùng dữ liệu (Họ tên & SĐT) trong file");
    } else if (conflictClass) {
      kind = "conflict";
      issues.push("Trùng lịch học với lớp " + conflictClass.name + " (" + conflictClass.schedule + " · " + conflictClass.timeSlot + ")");
    }

    if (isSupplement) {
      validSlotsUsed++;
      if (validSlotsUsed > remainingSlots) {
        if (kind === "ok") kind = "overflow";
        issues.push("Vượt quá sĩ số tối đa 17 học viên (còn " + Math.max(0, remainingSlots) + " chỗ trống)");
      }
    }

    return {
      idx: idx,
      row: r,
      kind: kind,
      issues: issues,
      under16: under16,
      existingStu: existingStu,
      conflictClass: conflictClass,
      dupKey: k
    };
  });
}

function clsOpenImportPage(classId, presetVariant) {
  clsInitState();
  UI.cls.mode = "import";
  UI.cls.selectedId = classId;
  var rows = presetVariant ? clsBuildSampleImportRows(presetVariant) : [];
  UI.cls.importDraft = {
    classId: classId,
    isSupplement: false,
    fileName: presetVariant ? (presetVariant === "with_issues" ? "DS_HocVien_K14_CanRaSoat.xlsx" : "DS_HocVien_K14_ChinhThuc.xlsx") : "",
    fileError: "",
    rows: rows,
    editingRowIdx: null
  };
  render();
}

function clsLoadImportSample(variant, isSupplement) {
  var d = UI.cls.importDraft;
  if (!d) return;
  d.fileError = "";
  d.editingRowIdx = null;
  if (variant === "bad_file") {
    d.fileName = "DanhSach_SaiCauTruc.pdf";
    d.fileError = "File không đúng định dạng mẫu (.xlsx / .csv) hoặc thiếu cột bắt buộc (Họ tên, Ngày sinh, SĐT, Email). Vui lòng kiểm tra và tải lại.";
    d.rows = [];
  } else {
    d.fileName = variant === "with_issues"
      ? "DS_HocVien_CanRaSoat.xlsx"
      : variant === "over_17"
        ? "DS_BoSung_VuotSiSo.xlsx"
        : "DS_HocVien_ChinhThuc.xlsx";
    d.rows = clsBuildSampleImportRows(variant);
  }
  render();
}

function clsHandleFileUpload(inputEl) {
  var d = UI.cls.importDraft;
  if (!d || !inputEl || !inputEl.files || !inputEl.files[0]) return;
  var file = inputEl.files[0];
  var name = file.name || "";
  if (!/\.(csv|xlsx|xls)$/i.test(name)) {
    d.fileName = name;
    d.fileError = "Định dạng file không hợp lệ. Hệ thống chỉ chấp nhận file Excel (.xlsx) hoặc CSV (.csv) đúng mẫu cột quy định.";
    d.rows = [];
    render();
    return;
  }
  d.fileName = name;
  d.fileError = "";
  if (/\.csv$/i.test(name) && typeof FileReader !== "undefined") {
    var reader = new FileReader();
    reader.onload = function (ev) {
      var text = String(ev.target.result || "").trim();
      var lines = text.split(/\r?\n/).filter(Boolean);
      if (lines.length < 2) {
        d.fileError = "File không có dữ liệu học viên hoặc thiếu dòng tiêu đề bắt buộc.";
        d.rows = [];
        render();
        return;
      }
      var parsed = [];
      for (var i = 1; i < lines.length; i++) {
        var cols = lines[i].split(",").map(function (x) { return x.trim().replace(/^"|"$/g, ""); });
        parsed.push({
          name: cols[0] || "",
          dob: cols[1] || "",
          phone: cols[2] || "",
          email: cols[3] || "",
          parentName: cols[4] || "",
          parentEmail: cols[5] || ""
        });
      }
      d.rows = parsed;
      render();
    };
    reader.readAsText(file);
  } else {
    d.rows = clsBuildSampleImportRows(d.isSupplement ? "over_17" : "valid_12");
    render();
  }
}

function clsImportEditRow(idx) {
  if (!UI.cls.importDraft) return;
  UI.cls.importDraft.editingRowIdx = idx;
  render();
}

function clsImportSaveRow(idx) {
  var d = UI.cls.importDraft;
  if (!d || !d.rows[idx]) return;
  d.rows[idx] = {
    name: ($("imp-name-" + idx) ? $("imp-name-" + idx).value : d.rows[idx].name).trim(),
    dob: ($("imp-dob-" + idx) ? $("imp-dob-" + idx).value : d.rows[idx].dob).trim(),
    phone: ($("imp-phone-" + idx) ? $("imp-phone-" + idx).value : d.rows[idx].phone).trim(),
    email: ($("imp-email-" + idx) ? $("imp-email-" + idx).value : d.rows[idx].email).trim(),
    parentName: ($("imp-pname-" + idx) ? $("imp-pname-" + idx).value : d.rows[idx].parentName).trim(),
    parentEmail: ($("imp-pemail-" + idx) ? $("imp-pemail-" + idx).value : d.rows[idx].parentEmail).trim()
  };
  d.editingRowIdx = null;
  toast("Đã cập nhật dòng dữ liệu và kiểm tra lại tự động.");
  render();
}

function clsImportRemoveRow(idx, notifyCskh) {
  var d = UI.cls.importDraft;
  if (!d || !d.rows[idx]) return;
  var removed = d.rows.splice(idx, 1)[0];
  d.editingRowIdx = null;
  if (notifyCskh) {
    toast("Đã loại bỏ " + removed.name + " khỏi danh sách.");
  } else {
    toast("Đã bỏ dòng dữ liệu " + (removed.name || ("#" + (idx + 1))) + ".");
  }
  render();
}

function clsImportKeepOnlyRow(idx) {
  var d = UI.cls.importDraft;
  if (!d || !d.rows[idx]) return;
  var keep = d.rows[idx];
  var key = (keep.name || "").trim().toLowerCase() + "|" + (keep.phone || "").replace(/\s+/g, "");
  d.rows = d.rows.filter(function (r, i) {
    if (i === idx) return true;
    var rk = (r.name || "").trim().toLowerCase() + "|" + (r.phone || "").replace(/\s+/g, "");
    return rk !== key;
  });
  toast("Đã giữ lại 1 dòng dữ liệu của " + keep.name + " và hủy bỏ các dòng trùng.");
  render();
}

function clsCommitStudentsToClass(cls, validRows, isSupplement) {
  var actor = currentUser();
  var batchItems = [];
  var createdCount = 0;
  var reusedCount = 0;

  validRows.forEach(function (r) {
    var existing = clsFindStudentByNamePhone(r.name, r.phone);
    var stuUser = existing;
    var isExistingAccount = false;
    var under16 = clsCalcAge(r.dob) < 16;

    if (stuUser) {
      isExistingAccount = true;
      reusedCount++;
    } else {
      var newId = usrNextIdForRole("hv");
      stuUser = {
        id: newId,
        email: r.email.trim().toLowerCase(),
        pass: "Sk@9aB",
        role: "hv",
        name: r.name.trim(),
        phone: r.phone.trim(),
        dob: r.dob,
        gender: "Chưa cập nhật",
        address: cls.campus || "Hà Nội",
        parentName: under16 ? (r.parentName || "").trim() : "",
        parentEmail: under16 ? (r.parentEmail || "").trim().toLowerCase() : "",
        status: "active",
        courses: []
      };
      DB.users.push(stuUser);
      createdCount++;
    }

    if (!(cls.students || []).some(function (s) { return s.id === stuUser.id && !s.droppedAt; })) {
      cls.students.push({ id: stuUser.id, droppedAt: null });
    }

    batchItems.push({
      studentId: stuUser.id,
      name: stuUser.name,
      dob: stuUser.dob,
      recipientEmail: under16 && stuUser.parentEmail ? stuUser.parentEmail : stuUser.email,
      isParentRecipient: under16,
      isExistingAccount: isExistingAccount,
      activationStatus: isExistingAccount ? "activated" : "pending",
      emailStatus: isExistingAccount ? "sent" : "not_sent",
      sentAt: isExistingAccount ? Date.now() : null
    });
  });

  if (!isSupplement && clsGetStatus(cls) === "draft") {
    cls.status = "waiting";
  }
  clsEnsureClassSessions(cls);

  DB.activationBatches = DB.activationBatches || [];
  var existingBatch = DB.activationBatches.find(function (b) { return b.classId === cls.id; });
  if (existingBatch) {
    batchItems.forEach(function (it) {
      if (!existingBatch.items.some(function (x) { return x.studentId === it.studentId; })) {
        existingBatch.items.push(it);
      }
    });
  } else {
    DB.activationBatches.unshift({
      id: "ACT-" + String(Date.now()).slice(-5),
      classId: cls.id,
      createdAt: Date.now(),
      createdBy: actor.id,
      items: batchItems
    });
  }

  var newTotal = clsActiveStudentCount(cls);
  var prevTotal = Math.max(0, newTotal - validRows.length);
  var addedNames = batchItems.map(function (b) { return b.name + " (" + b.studentId + ")"; });
  var namesPreview = addedNames.slice(0, 4).join(", ") + (addedNames.length > 4 ? " và " + (addedNames.length - 4) + " học viên khác" : "");
  clsAddAuditLog(
    cls.id,
    isSupplement ? ("Thêm bổ sung " + validRows.length + " học viên") : ("Nhập danh sách " + validRows.length + " học viên & mở lớp"),
    "Học viên mới: " + namesPreview + " · Tạo mới " + createdCount + " TK, dùng lại " + reusedCount + " TK cũ · Đồng bộ Điểm danh & BTVN",
    actor.id,
    {
      category: "student",
      badgeLabel: isSupplement ? "Thêm học viên mới" : "Nhập DS học viên",
      changes: [
        { field: "Sĩ số lớp", oldVal: prevTotal + " / 17 học viên", newVal: newTotal + " / 17 học viên" }
      ]
    }
  );

  clsNotifyClassStakeholders(
    cls,
    isSupplement ? ("Thêm học viên mới – " + cls.name) : ("Lớp mới sẵn sàng khai giảng – " + cls.name),
    (isSupplement
      ? ("Đã thêm " + validRows.length + " học viên vào lớp " + cls.name + " (" + cls.id + "). Sĩ số mới: " + newTotal + "/17.")
      : ("Lớp " + cls.name + " (" + cls.id + ") đã hoàn tất nhập " + newTotal + " học viên và chuyển sang trạng thái Chờ khai giảng.")),
    { includeGvu: true, includeStaff: true, includeStudents: false, kind: "ok" }
  );

  saveDB(DB);
  return { createdCount: createdCount, reusedCount: reusedCount, newTotal: newTotal };
}

function clsConfirmImportCommit() {
  var d = UI.cls.importDraft;
  if (!d) return;
  var cls = getClass(d.classId);
  if (!cls) return;

  var checked = clsValidateImportRows(cls, d.rows, d.isSupplement);
  var hasIssues = checked.some(function (x) { return x.kind !== "ok"; });
  if (hasIssues) {
    toast("Vẫn còn dòng dữ liệu lỗi, trùng hoặc vượt sĩ số. Vui lòng xử lý hết trước khi lưu.", "error");
    return;
  }

  var totalAfter = (d.isSupplement ? clsActiveStudentCount(cls) : 0) + d.rows.length;
  if (!d.isSupplement && totalAfter < 10) {
    UI.modal =
      '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
        '<div class="popup-alert-box">' +
          '<button type="button" class="popup-close-x" onclick="closeModal()">' + ic("x") + '</button>' +
          '<div class="popup-icon-circle warn">' + ic("alert", "ic-lg") + '</div>' +
          '<h3>Chưa đủ điều kiện mở lớp</h3>' +
          '<p>Danh sách hiện chỉ có <b>' + totalAfter + ' học viên</b> (yêu cầu tối thiểu <b>10 học viên</b> để mở lớp). Hệ thống từ chối tạo lớp chính thức.</p>' +
          '<div class="popup-alert-actions"><button type="button" class="btn btn-primary" onclick="closeModal()">Đã hiểu</button></div>' +
        '</div>' +
      '</div>';
    render();
    return;
  }
  if (totalAfter > 17) {
    UI.modal =
      '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
        '<div class="popup-alert-box">' +
          '<button type="button" class="popup-close-x" onclick="closeModal()">' + ic("x") + '</button>' +
          '<div class="popup-icon-circle">' + ic("alert", "ic-lg") + '</div>' +
          '<h3>Vượt quá sĩ số tối đa</h3>' +
          '<p>Tổng sĩ số đạt <b>' + totalAfter + ' học viên</b>, vượt giới hạn cho phép <b>17 học viên/lớp</b>. Vui lòng bỏ bớt học viên dư trước khi xác nhận.</p>' +
          '<div class="popup-alert-actions"><button type="button" class="btn btn-primary" onclick="closeModal()">Đã hiểu</button></div>' +
        '</div>' +
      '</div>';
    render();
    return;
  }

  var res = clsCommitStudentsToClass(cls, d.rows, d.isSupplement);
  UI.cls.importDraft = null;
  UI.cls.mode = "detail";
  UI.cls.selectedId = cls.id;
  UI.cls.detailTab = "activation";

  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="popup-alert-box" style="max-width:480px;">' +
        '<button type="button" class="popup-close-x" onclick="closeModal()">' + ic("x") + '</button>' +
        '<div class="popup-icon-circle ok">' + ic("check", "ic-lg") + '</div>' +
        '<h3>' + (d.isSupplement ? "Thêm học viên thành công" : "Nhập danh sách & Mở lớp thành công") + '</h3>' +
        '<p>Đã nhập <b>' + d.rows.length + ' học viên</b> vào lớp <b>' + esc(cls.name) + '</b> trong một lượt (tạo mới <b>' + res.createdCount + '</b> tài khoản, sử dụng lại <b>' + res.reusedCount + '</b> tài khoản sẵn có). Sĩ số hiện tại: <b>' + res.newTotal + '/17</b>.</p>' +
        '<p class="text-muted" style="font-size:12.5px;margin-top:6px;">Hệ thống đã đồng bộ sang Điểm danh, BTVN, Quản lý người dùng và tổng hợp danh sách tài khoản cần gửi email kích hoạt.</p>' +
        '<div class="popup-alert-actions">' +
          '<button type="button" class="btn btn-primary" onclick="closeModal()">Xem danh sách kích hoạt &amp; Gửi Email</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  render();
}

function renderImportValidationTable(cls, d) {
  var checked = clsValidateImportRows(cls, d.rows, d.isSupplement);
  var errCount = checked.filter(function (x) { return x.kind === "error"; }).length;
  var dupCount = checked.filter(function (x) { return x.kind === "dup"; }).length;
  var confCount = checked.filter(function (x) { return x.kind === "conflict"; }).length;
  var overCount = checked.filter(function (x) { return x.kind === "overflow"; }).length;
  var totalCount = (d.isSupplement ? clsActiveStudentCount(cls) : 0) + d.rows.length;
  var hasIssues = errCount + dupCount + confCount + overCount > 0;

  return (
    '<div class="card-table-shell mt-16">' +
      '<div class="card-table-head" style="flex-wrap:wrap;gap:10px;">' +
        '<div>' +
          '<h3 class="card-title" style="margin:0;">Kết quả kiểm tra dữ liệu (' + d.rows.length + ' dòng)</h3>' +
          '<div class="text-muted" style="font-size:12px;">File: <b>' + esc(d.fileName) + '</b> · Tổng sĩ số sau khi nhập: <b>' + totalCount + '/17 học viên</b></div>' +
        '</div>' +
        '<div class="flex items-center gap-6 wrap">' +
          (errCount ? '<span class="chip chip-er">' + errCount + ' lỗi dữ liệu</span>' : '') +
          (dupCount ? '<span class="chip chip-warn">' + dupCount + ' dòng trùng</span>' : '') +
          (confCount ? '<span class="chip chip-warn">' + confCount + ' trùng lịch học</span>' : '') +
          (overCount ? '<span class="chip chip-er">' + overCount + ' vượt sĩ số 17</span>' : '') +
          (!hasIssues ? '<span class="chip chip-ok">Tất cả dòng hợp lệ</span>' : '') +
        '</div>' +
      '</div>' +
      '<div class="table-wrap"><table class="data-table compact"><thead><tr>' +
        '<th style="width:42px;">#</th>' +
        '<th>Họ và tên</th>' +
        '<th>Ngày sinh</th>' +
        '<th>SĐT &amp; Email</th>' +
        '<th>Phụ huynh (&lt;16t)</th>' +
        '<th>Kiểm tra</th>' +
        '<th style="text-align:right;">Xử lý</th>' +
      '</tr></thead><tbody>' +
        checked.map(function (item) {
          var r = item.row;
          var idx = item.idx;
          var isEditing = d.editingRowIdx === idx;
          var rowCls = (item.kind === "error" || item.kind === "overflow") ? "cls-row-err" : (item.kind === "dup" || item.kind === "conflict") ? "cls-row-warn" : "";

          if (isEditing) {
            return (
              '<tr class="cls-row-edit">' +
                '<td>' + (idx + 1) + '</td>' +
                '<td><input id="imp-name-' + idx + '" class="input" style="height:32px;padding:4px 8px;" value="' + esc(r.name) + '"></td>' +
                '<td><input id="imp-dob-' + idx + '" class="input" type="date" style="height:32px;padding:4px 8px;" value="' + esc(r.dob) + '"></td>' +
                '<td>' +
                  '<input id="imp-phone-' + idx + '" class="input" style="height:30px;padding:4px 8px;margin-bottom:4px;" placeholder="SĐT" value="' + esc(r.phone) + '">' +
                  '<input id="imp-email-' + idx + '" class="input" style="height:30px;padding:4px 8px;" placeholder="Email" value="' + esc(r.email) + '">' +
                '</td>' +
                '<td>' +
                  '<input id="imp-pname-' + idx + '" class="input" style="height:30px;padding:4px 8px;margin-bottom:4px;" placeholder="Tên phụ huynh" value="' + esc(r.parentName || "") + '">' +
                  '<input id="imp-pemail-' + idx + '" class="input" style="height:30px;padding:4px 8px;" placeholder="Email phụ huynh" value="' + esc(r.parentEmail || "") + '">' +
                '</td>' +
                '<td class="text-muted text-sm">Đang chỉnh sửa...</td>' +
                '<td style="text-align:right;white-space:nowrap;">' +
                  '<button type="button" class="btn btn-primary btn-sm" onclick="clsImportSaveRow(' + idx + ')">Lưu</button> ' +
                  '<button type="button" class="btn btn-ghost btn-sm" onclick="UI.cls.importDraft.editingRowIdx=null;render()">Hủy</button>' +
                '</td>' +
              '</tr>'
            );
          }

          return (
            '<tr class="' + rowCls + '">' +
              '<td>' + (idx + 1) + '</td>' +
              '<td><b>' + esc(r.name || "—") + '</b>' + (item.existingStu ? '<div class="text-muted" style="font-size:11px;">Dùng lại TK ' + esc(item.existingStu.id) + '</div>' : '') + '</td>' +
              '<td class="text-sm">' + clsFormatVN(r.dob) + (item.under16 ? ' <span class="chip chip-warn" style="padding:1px 6px;font-size:10.5px;">&lt;16t</span>' : '') + '</td>' +
              '<td class="text-sm"><div>' + esc(r.phone || "—") + '</div><div class="text-muted" style="font-size:11.5px;">' + esc(r.email || "—") + '</div></td>' +
              '<td class="text-sm">' + (item.under16 ? ('<div>' + esc(r.parentName || "Thiếu tên") + '</div><div class="text-muted" style="font-size:11.5px;">' + esc(r.parentEmail || "Thiếu email PH") + '</div>') : '<span class="text-muted">—</span>') + '</td>' +
              '<td class="text-sm">' +
                (item.kind === "ok"
                  ? '<span class="chip chip-ok">Hợp lệ</span>'
                  : '<div style="color:var(--danger);font-size:12px;font-weight:600;">' + item.issues.map(esc).join("<br>") + '</div>') +
              '</td>' +
              '<td style="text-align:right;white-space:nowrap;">' +
                (item.kind === "error"
                  ? '<button type="button" class="btn btn-soft btn-sm" onclick="clsImportEditRow(' + idx + ')">Sửa</button> <button type="button" class="btn btn-ghost btn-sm" onclick="clsImportRemoveRow(' + idx + ',false)">Xóa</button>'
                  : item.kind === "dup"
                    ? '<button type="button" class="btn btn-soft btn-sm" onclick="clsImportKeepOnlyRow(' + idx + ')">Giữ dòng này</button> <button type="button" class="btn btn-ghost btn-sm" onclick="clsImportRemoveRow(' + idx + ',false)">Hủy bỏ</button>'
                    : item.kind === "conflict"
                      ? '<button type="button" class="btn btn-warn btn-sm" onclick="clsImportRemoveRow(' + idx + ',true)">Loại bỏ</button>'
                      : item.kind === "overflow"
                        ? '<button type="button" class="btn btn-danger btn-sm" onclick="clsImportRemoveRow(' + idx + ',false)">Xóa dòng dư</button>'
                        : '<button type="button" class="tbl-icon-btn danger" onclick="clsImportRemoveRow(' + idx + ',false)" title="Xóa dòng">' + ic("trash") + '</button>') +
              '</td>' +
            '</tr>'
          );
        }).join("") +
      '</tbody></table></div>' +
      '<div class="card-table-foot flex items-center justify-between wrap gap-8">' +
        '<div class="text-sm">Ngưỡng sĩ số quy định: <b>10 – 17 học viên/lớp</b>' + (d.isSupplement ? ' · Chỗ trống còn lại: <b>' + Math.max(0, 17 - clsActiveStudentCount(cls)) + '</b>' : '') + '</div>' +
        '<div class="flex items-center gap-8">' +
          '<button type="button" class="btn btn-ghost" onclick="clsOpenDetail(\'' + esc(cls.id) + '\')">Quay lại</button>' +
          '<button type="button" class="btn btn-primary" ' + (hasIssues || !d.rows.length ? 'disabled' : '') + ' onclick="clsConfirmImportCommit()">' +
            ic("check", "ic-sm") + ' ' + (d.isSupplement ? 'Thêm học viên vào lớp' : 'Tạo lớp & Nhập danh sách') +
          '</button>' +
        '</div>' +
      '</div>' +
    '</div>'
  );
}

function clsDownloadImportTemplate() {
  var csv = "\uFEFFHoVaTen,NgaySinh(YYYY-MM-DD),SoDienThoai,Email,HoTenPhuHuynh(<16t),EmailPhuHuynh(<16t)\n" +
    '"Nguyễn Gia Huy","2007-05-12","0981100201","huy.ng26@gmail.com","",""\n' +
    '"Lê Minh Khang","2012-08-22","0981100203","khang.lm26@gmail.com","Lê Văn Sơn","son.lv.ph@gmail.com"\n';
  try {
    if (typeof Blob !== "undefined" && typeof URL !== "undefined" && URL.createObjectURL) {
      var blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "Mau_DanhSach_HocVien_SkillUp.csv";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  } catch (ex) {}
  toast("Đã tải xuống file mẫu danh sách học viên chuẩn SkillUp.");
}

function clsHandleDropUpload(ev) {
  ev.preventDefault();
  if (ev.currentTarget) ev.currentTarget.classList.remove("is-dragover");
  var files = ev.dataTransfer && ev.dataTransfer.files;
  if (files && files[0]) {
    clsHandleFileUpload({ files: files });
  }
}

function clsRenderUploadPanel(opts) {
  var d = opts.draft || {};
  return (
    '<div class="cls-upload-layout">' +
      '<div class="cls-template-card">' +
        '<div>' +
          '<div class="cls-template-title">File mẫu Excel chuẩn SkillUp</div>' +
          '<div class="cls-template-desc">Gồm các cột: Họ và tên, Ngày sinh, SĐT, Email, Họ tên phụ huynh, Email phụ huynh (bắt buộc với học viên dưới 16 tuổi).</div>' +
        '</div>' +
        '<button type="button" class="cls-template-btn" onclick="clsDownloadImportTemplate()">' + ic("download", "ic-sm") + ' Tải file mẫu (.xlsx)</button>' +
      '</div>' +
      '<div class="cls-upload-zone" ondragover="event.preventDefault();this.classList.add(\'is-dragover\')" ondragleave="this.classList.remove(\'is-dragover\')" ondrop="clsHandleDropUpload(event)">' +
        '<div class="cls-upload-ic">' + ic("upload", "ic-lg") + '</div>' +
        '<div>' +
          '<div style="font-weight:700;font-size:14px;">' + opts.title + '</div>' +
          '<div class="text-muted" style="font-size:12.5px;margin-top:3px;">' + opts.subtitle + '</div>' +
        '</div>' +
        '<div class="flex items-center justify-center gap-8 wrap mt-12">' +
          '<label class="btn btn-primary btn-sm" style="cursor:pointer;">' + ic("upload", "ic-sm") + ' Chọn file từ máy<input type="file" accept=".xlsx,.xls,.csv" style="display:none;" onchange="clsHandleFileUpload(this)"></label>' +
        '</div>' +
        (d.fileName ? '<div class="cls-upload-file-pill">' + ic("file", "ic-sm") + ' <span>' + esc(d.fileName) + '</span></div>' : '') +
      '</div>' +
    '</div>'
  );
}

function renderClassImportPage(u) {
  var cls = getClass(UI.cls.selectedId);
  if (!cls) { clsOpenList("list"); return ""; }
  var d = UI.cls.importDraft || { classId: cls.id, isSupplement: false, fileName: "", fileError: "", rows: [], editingRowIdx: null };
  UI.cls.importDraft = d;

  return (
    '<div class="mb-12"><button type="button" class="btn-link" onclick="clsOpenDetail(\'' + esc(cls.id) + '\')">' + ic("arrowLeft", "ic-sm") + ' Quay lại chi tiết lớp</button></div>' +
    '<div class="kicker">QUẢN LÝ LỚP HỌC / NHẬP DANH SÁCH HỌC VIÊN</div>' +
    '<div class="page-header">' +
      '<div><h1>Nhập danh sách học viên: ' + esc(cls.name) + '</h1><p>Mã lớp <b>' + esc(cls.id) + '</b> · Lịch ' + esc(cls.schedule) + ' (' + esc(cls.timeSlot) + ') · Khai giảng ' + clsFormatVN(cls.startDate) + '</p></div>' +
    '</div>' +
    '<div class="card">' +
      clsRenderUploadPanel({
        draft: d,
        title: "Tải lên file danh sách học viên chính thức (.xlsx / .csv)",
        subtitle: "Kéo thả file vào đây hoặc chọn từ máy tính · Hệ thống tự động kiểm tra định dạng, dữ liệu và trùng lịch học."
      }) +
      (d.fileError ? '<div class="alert alert-er mt-12">' + ic("alert") + '<div><b>Từ chối tải lên:</b> ' + esc(d.fileError) + '</div></div>' : '') +
    '</div>' +
    (d.rows && d.rows.length ? renderImportValidationTable(cls, d) : '')
  );
}

/* ==================== 2.3 Thêm học viên sau khi lớp đã tạo ==================== */
function clsOpenAddStudentPage(classId, initialMode, presetVariant) {
  clsInitState();
  var cls = getClass(classId);
  if (!cls) return;
  UI.cls.mode = "add_student";
  UI.cls.selectedId = classId;
  UI.cls.addMode = initialMode || "choose";
  UI.cls.singleDraft = {
    name: "",
    dob: "",
    phone: "",
    email: "",
    parentName: "",
    parentEmail: "",
    errors: {},
    conflictClass: null
  };
  UI.cls.importDraft = {
    classId: classId,
    isSupplement: true,
    fileName: presetVariant ? "DS_BoSung_VuotSiSo.xlsx" : "",
    fileError: "",
    rows: presetVariant ? clsBuildSampleImportRows(presetVariant) : [],
    editingRowIdx: null
  };
  render();
}

function clsSyncSingleDraft() {
  var s = UI.cls.singleDraft;
  if (!s) return;
  if ($("add-stu-name")) s.name = $("add-stu-name").value;
  if ($("add-stu-dob")) s.dob = $("add-stu-dob").value;
  if ($("add-stu-phone")) s.phone = $("add-stu-phone").value;
  if ($("add-stu-email")) s.email = $("add-stu-email").value;
  if ($("add-stu-pname")) s.parentName = $("add-stu-pname").value;
  if ($("add-stu-pemail")) s.parentEmail = $("add-stu-pemail").value;
}

function clsSubmitSingleStudent(e) {
  if (e) e.preventDefault();
  clsSyncSingleDraft();
  var cls = getClass(UI.cls.selectedId);
  var s = UI.cls.singleDraft;
  if (!cls || !s) return;

  var curCount = clsActiveStudentCount(cls);
  if (curCount >= 17) {
    toast("Lớp đã đạt sĩ số tối đa 17 học viên, không thể thêm học viên mới.", "error");
    return;
  }

  var errs = {};
  var name = (s.name || "").trim();
  var dob = (s.dob || "").trim();
  var phone = (s.phone || "").replace(/\s+/g, "");
  var email = (s.email || "").trim().toLowerCase();
  var under16 = dob && clsCalcAge(dob) < 16;

  if (!name) errs.name = "Trường này là bắt buộc";
  if (!dob || !clsParseDate(dob)) errs.dob = "Vui lòng chọn ngày sinh hợp lệ";
  if (!phone) errs.phone = "Trường này là bắt buộc";
  else if (!/^(0|\+84)[0-9]{8,10}$/.test(phone)) errs.phone = "Số điện thoại không đúng định dạng";
  if (!email) errs.email = "Trường này là bắt buộc";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errs.email = "Email không đúng định dạng";
  if (under16) {
    if (!(s.parentName || "").trim()) errs.parentName = "Bắt buộc nhập họ tên phụ huynh cho học viên dưới 16 tuổi";
    if (!(s.parentEmail || "").trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test((s.parentEmail || "").trim())) {
      errs.parentEmail = "Bắt buộc nhập email phụ huynh hợp lệ";
    }
  }

  var existing = clsFindStudentByNamePhone(name, phone);
  if (existing && (cls.students || []).some(function (st) { return st.id === existing.id && !st.droppedAt; })) {
    errs.phone = "Học viên này đã có tên trong danh sách lớp";
  }

  s.errors = errs;
  s.conflictClass = null;
  if (Object.keys(errs).length > 0) {
    render();
    return;
  }

  var conflict = existing ? clsCheckStudentScheduleConflict(existing.id, cls) : null;
  if (conflict) {
    s.conflictClass = conflict;
    render();
    return;
  }

  var res = clsCommitStudentsToClass(cls, [{
    name: name,
    dob: dob,
    phone: phone,
    email: email,
    parentName: s.parentName || "",
    parentEmail: s.parentEmail || ""
  }], true);

  UI.cls.mode = "detail";
  UI.cls.detailTab = "activation";
  toast("Đã thêm học viên " + name + " vào lớp " + cls.name + " (Sĩ số mới: " + res.newTotal + "/17).");
  render();
}

function clsNotifyCskhScheduleConflict() {
  var s = UI.cls.singleDraft;
  toast("Đã gửi thông báo trùng lịch học của " + (s ? s.name : "học viên") + " tới bộ phận CSKH để hướng dẫn chọn ca học khác.");
  clsOpenDetail(UI.cls.selectedId, "students");
}

function renderClassAddStudentPage(u) {
  var cls = getClass(UI.cls.selectedId);
  if (!cls) { clsOpenList("list"); return ""; }
  var curN = clsActiveStudentCount(cls);
  var remain = Math.max(0, 17 - curN);
  var s = UI.cls.singleDraft || { name: "", dob: "", phone: "", email: "", parentName: "", parentEmail: "", errors: {}, conflictClass: null };
  var under16 = s.dob && clsCalcAge(s.dob) < 16;

  return (
    '<div class="mb-12"><button type="button" class="btn-link" onclick="clsOpenDetail(\'' + esc(cls.id) + '\')">' + ic("arrowLeft", "ic-sm") + ' Quay lại chi tiết lớp</button></div>' +
    '<div class="kicker">QUẢN LÝ LỚP HỌC / THÊM HỌC VIÊN BỔ SUNG</div>' +
    '<div class="page-header">' +
      '<div><h1>Thêm học viên vào lớp: ' + esc(cls.name) + '</h1><p>Sĩ số hiện tại: <b>' + curN + '/17</b> (còn trống <b>' + remain + ' chỗ</b>) · Khai giảng ' + clsFormatVN(cls.startDate) + ' · Lịch ' + esc(cls.schedule) + ' (' + esc(cls.timeSlot) + ')</p></div>' +
    '</div>' +
    '<div class="cls-method-grid mb-16">' +
      '<button type="button" class="kn-type-card ' + (UI.cls.addMode === "single" ? "active" : "") + '" onclick="UI.cls.addMode=\'single\';render()">' +
        '<span class="kn-type-check">' + ic("check", "ic-sm") + '</span>' +
        '<div class="kn-type-icon">' + ic("user") + '</div>' +
        '<div class="kn-type-title">Thêm từng học viên</div>' +
        '<div class="kn-type-desc">Nhập trực tiếp thông tin cá nhân, kiểm tra trùng dữ liệu và trùng lịch học tức thì.</div>' +
      '</button>' +
      '<button type="button" class="kn-type-card ' + (UI.cls.addMode === "upload" ? "active" : "") + '" onclick="UI.cls.addMode=\'upload\';render()">' +
        '<span class="kn-type-check">' + ic("check", "ic-sm") + '</span>' +
        '<div class="kn-type-icon">' + ic("upload") + '</div>' +
        '<div class="kn-type-title">Upload file bổ sung</div>' +
        '<div class="kn-type-desc">Tải lên file Excel/CSV danh sách bổ sung, tự kiểm tra lỗi từng dòng và ngưỡng 17 học viên.</div>' +
      '</button>' +
    '</div>' +
    (UI.cls.addMode === "single"
      ? '<form class="card usr-edit-form" style="max-width:760px;" onsubmit="clsSubmitSingleStudent(event)" novalidate>' +
          '<h3 class="card-title mb-12">Thông tin học viên mới</h3>' +
          '<div class="kn-form-row-2">' +
            '<div>' +
              '<label class="field-label" for="add-stu-name" style="margin-top:0;">Họ và tên <span style="color:var(--danger)">*</span></label>' +
              '<input id="add-stu-name" class="input' + (s.errors.name ? ' is-error' : '') + '" placeholder="Nhập họ tên đầy đủ" value="' + esc(s.name) + '" oninput="clsSyncSingleDraft()">' +
              clsRenderFieldErr(s.errors.name) +
            '</div>' +
            '<div>' +
              '<label class="field-label" for="add-stu-dob" style="margin-top:0;">Ngày sinh <span style="color:var(--danger)">*</span></label>' +
              '<input id="add-stu-dob" class="input' + (s.errors.dob ? ' is-error' : '') + '" type="date" value="' + esc(s.dob) + '" onchange="clsSyncSingleDraft();render()">' +
              clsRenderFieldErr(s.errors.dob) +
            '</div>' +
          '</div>' +
          '<div class="kn-form-row-2 mt-12">' +
            '<div>' +
              '<label class="field-label" for="add-stu-phone" style="margin-top:0;">Số điện thoại <span style="color:var(--danger)">*</span></label>' +
              '<input id="add-stu-phone" class="input' + (s.errors.phone ? ' is-error' : '') + '" placeholder="09xxxxxxxx" value="' + esc(s.phone) + '" oninput="clsSyncSingleDraft()">' +
              clsRenderFieldErr(s.errors.phone) +
            '</div>' +
            '<div>' +
              '<label class="field-label" for="add-stu-email" style="margin-top:0;">Địa chỉ Email <span style="color:var(--danger)">*</span></label>' +
              '<input id="add-stu-email" class="input' + (s.errors.email ? ' is-error' : '') + '" type="email" placeholder="hocvien@gmail.com" value="' + esc(s.email) + '" oninput="clsSyncSingleDraft()">' +
              clsRenderFieldErr(s.errors.email) +
            '</div>' +
          '</div>' +
          (under16
            ? '<div class="alert alert-info mt-12" style="padding:10px 12px;font-size:12.5px;">' + ic("shield", "ic-sm") + '<div>Học viên dưới 16 tuổi: bắt buộc bổ sung thông tin phụ huynh/người giám hộ để nhận email kích hoạt và xác nhận quyền truy cập.</div></div>' +
              '<div class="kn-form-row-2 mt-12">' +
                '<div>' +
                  '<label class="field-label" for="add-stu-pname" style="margin-top:0;">Họ tên phụ huynh <span style="color:var(--danger)">*</span></label>' +
                  '<input id="add-stu-pname" class="input' + (s.errors.parentName ? ' is-error' : '') + '" placeholder="Nhập họ tên phụ huynh" value="' + esc(s.parentName) + '" oninput="clsSyncSingleDraft()">' +
                  clsRenderFieldErr(s.errors.parentName) +
                '</div>' +
                '<div>' +
                  '<label class="field-label" for="add-stu-pemail" style="margin-top:0;">Email phụ huynh <span style="color:var(--danger)">*</span></label>' +
                  '<input id="add-stu-pemail" class="input' + (s.errors.parentEmail ? ' is-error' : '') + '" type="email" placeholder="phuhuynh@gmail.com" value="' + esc(s.parentEmail) + '" oninput="clsSyncSingleDraft()">' +
                  clsRenderFieldErr(s.errors.parentEmail) +
                '</div>' +
              '</div>'
            : '') +
          (s.conflictClass
            ? '<div class="alert alert-er mt-12">' + ic("alert") +
                '<div><b>Từ chối thêm do trùng lịch học:</b> Học viên hiện đang theo học lớp <b>' + esc(s.conflictClass.name) + '</b> (' + esc(s.conflictClass.schedule) + ' · ' + esc(s.conflictClass.timeSlot) + ').</div></div>'
            : '') +
          '<div class="flex justify-end gap-8 mt-16" style="padding-top:12px;border-top:1px solid var(--border);">' +
            '<button type="button" class="btn btn-ghost" onclick="clsOpenDetail(\'' + esc(cls.id) + '\')">Hủy</button>' +
            '<button type="submit" class="btn btn-primary">' + ic("check", "ic-sm") + ' Xác nhận thêm học viên</button>' +
          '</div>' +
        '</form>'
      : UI.cls.addMode === "upload"
        ? '<div class="card">' +
            clsRenderUploadPanel({
              draft: UI.cls.importDraft,
              title: "Tải lên file danh sách học viên bổ sung (.xlsx / .csv)",
              subtitle: "Lớp còn trống tối đa <b>" + remain + " vị trí</b> (tổng sĩ số không vượt quá 17 học viên)."
            }) +
            (UI.cls.importDraft && UI.cls.importDraft.fileError ? '<div class="alert alert-er mt-12">' + ic("alert") + '<div><b>Từ chối tải lên:</b> ' + esc(UI.cls.importDraft.fileError) + '</div></div>' : '') +
          '</div>' +
          (UI.cls.importDraft && UI.cls.importDraft.rows && UI.cls.importDraft.rows.length ? renderImportValidationTable(cls, UI.cls.importDraft) : '')
        : '<div class="card"><div class="empty-state">Chọn một trong hai phương án phía trên để thêm học viên vào lớp <b>' + esc(cls.name) + '</b>.</div></div>')
  );
}

/* ==================== Activation & Email Delivery Panel (2.2 / 2.3) ==================== */
function clsToggleActSelect(stuId) {
  UI.cls.selectedActIds = UI.cls.selectedActIds || {};
  UI.cls.selectedActIds[stuId] = !UI.cls.selectedActIds[stuId];
  render();
}

function clsToggleActSelectAll(classId, checked) {
  var batch = (DB.activationBatches || []).find(function (b) { return b.classId === classId; });
  UI.cls.selectedActIds = {};
  if (batch && checked) {
    batch.items.forEach(function (it) { UI.cls.selectedActIds[it.studentId] = true; });
  }
  render();
}

function clsSendActivationEmails(classId, singleStudentId) {
  var batch = (DB.activationBatches || []).find(function (b) { return b.classId === classId; });
  if (!batch) return;
  var targets = singleStudentId
    ? batch.items.filter(function (it) { return it.studentId === singleStudentId; })
    : batch.items.filter(function (it) { return UI.cls.selectedActIds && UI.cls.selectedActIds[it.studentId]; });

  if (!targets.length) {
    toast("Vui lòng tích chọn ít nhất 1 học viên để gửi email kích hoạt.", "error");
    return;
  }

  targets.forEach(function (it) {
    it.emailStatus = "sent";
    it.sentAt = Date.now();
    it.error = "";
  });
  UI.cls.selectedActIds = {};
  saveDB(DB);
  toast("Đã gửi email kích hoạt tài khoản tới " + targets.length + " người nhận (học viên đủ 16 tuổi hoặc phụ huynh học viên dưới 16 tuổi).");
  render();
}

function clsNotifyCskhActivation(classId) {
  var cls = getClass(classId);
  var batch = (DB.activationBatches || []).find(function (b) { return b.classId === classId; });
  if (!batch) return;
  var sel = UI.cls.selectedActIds || {};
  var selIds = Object.keys(sel).filter(function (k) { return sel[k]; });
  var pending = batch.items.filter(function (it) {
    var needHelp = it.emailStatus === "failed" || it.activationStatus === "pending";
    return selIds.length ? (needHelp && !!sel[it.studentId]) : needHelp;
  });
  if (!pending.length) {
    toast("Không có trường hợp gửi thất bại hoặc chưa kích hoạt nào được chọn.", "warn");
    return;
  }
  var csv = "\uFEFFMaDangNhap,HoTen,EmailNhanThongBao,LaPhuHuynh,TrangThaiKichHoat,TrangThaiEmail,Loi\n" + pending.map(function (it) {
    return [
      it.studentId,
      it.name,
      it.recipientEmail,
      it.isParentRecipient ? "Phu huynh (<16t)" : "Hoc vien",
      it.activationStatus === "activated" ? "Da kich hoat" : "Chua kich hoat",
      it.emailStatus === "failed" ? "Gui that bai" : (it.emailStatus === "sent" ? "Da gui" : "Chua gui"),
      it.error || ""
    ].map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(",");
  }).join("\n");
  try {
    if (typeof Blob !== "undefined" && typeof URL !== "undefined" && URL.createObjectURL) {
      var blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "DS_GuiCSKH_KichHoat_" + classId + ".csv";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  } catch (ex) {}
  clsAddAuditLog(classId, "Tải danh sách chưa kích hoạt / gửi lỗi chuyển CSKH", "Xuất danh sách " + pending.length + " học viên lớp " + (cls ? cls.name : classId) + " để CSKH liên hệ trực tiếp.", currentUser().id, {
    category: "student",
    badgeLabel: "Chuyển CSKH"
  });
  saveDB(DB);
  toast("Đã tải xuống danh sách " + pending.length + " trường hợp gửi thất bại / chưa kích hoạt và gửi thông báo tới CSKH liên hệ trực tiếp.");
  render();
}

function clsExportActivationList(classId) {
  var cls = getClass(classId);
  clsAddAuditLog(classId, "Xuất file danh sách thông tin đăng nhập", "Giáo vụ xuất file danh sách tài khoản lớp " + (cls ? cls.name : classId) + " (không bao gồm mật khẩu)", currentUser().id);
  saveDB(DB);
  toast("Đã xuất file danh sách kích hoạt và ghi nhận nhật ký thao tác.");
  render();
}

function clsOpenActivationEmailPreview(classId, stuId) {
  var cls = getClass(classId);
  var batch = (DB.activationBatches || []).find(function (b) { return b.classId === classId; });
  var it = batch ? batch.items.find(function (x) { return x.studentId === stuId; }) : null;
  if (!it) return;

  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="modal-box" style="max-width:540px;">' +
        '<div class="modal-head"><h3>Mẫu Email kích hoạt tài khoản</h3><button type="button" class="popup-close-x" style="position:static;" onclick="closeModal()">' + ic("x") + '</button></div>' +
        '<div class="email-preview-card" style="margin-top:12px;">' +
          '<div class="email-preview-meta"><div><b>Người nhận:</b> ' + esc(it.recipientEmail) + (it.isParentRecipient ? ' <span class="chip chip-warn">Phụ huynh học viên &lt;16t</span>' : '') + '</div><div><b>Tiêu đề:</b> [SkillUp Academy] Kích hoạt tài khoản học tập – ' + esc(it.name) + ' (' + esc(it.studentId) + ')</div></div>' +
          '<div class="email-preview-body">' +
            '<p>Kính gửi ' + (it.isParentRecipient ? 'Quý phụ huynh của học viên ' : 'bạn ') + '<b>' + esc(it.name) + '</b>,</p>' +
            '<p>Tài khoản học tập tại <b>SkillUp Academy</b> đã được khởi tạo cho lớp <b>' + esc(cls ? cls.name : classId) + '</b>:</p>' +
            '<div class="kn-summary-box" style="margin:10px 0;">' +
              '<div class="kn-summary-row"><span>Mã đăng nhập</span><b class="kn-code-id">' + esc(it.studentId) + '</b></div>' +
              '<div class="kn-summary-row"><span>Đường dẫn kích hoạt</span><span style="color:var(--primary);font-weight:600;">https://portal.skillup.edu.vn/activate/' + esc(it.studentId) + '</span></div>' +
            '</div>' +
            '<p>Vui lòng truy cập đường dẫn kích hoạt ở trên để thiết lập mật khẩu cá nhân và bắt đầu theo dõi lịch học, điểm danh và bài tập về nhà.</p>' +
          '</div>' +
        '</div>' +
        '<div class="flex justify-end mt-16"><button type="button" class="btn btn-primary" onclick="closeModal()">Đóng</button></div>' +
      '</div>' +
    '</div>';
  render();
}

function renderClassActivationTab(cls, u) {
  var batch = (DB.activationBatches || []).find(function (b) { return b.classId === cls.id; });
  if (!batch || !batch.items.length) {
    return '<div class="card"><div class="empty-state">Chưa có danh sách tài khoản cần kích hoạt cho lớp này.</div></div>';
  }
  var sel = UI.cls.selectedActIds || {};
  var allChecked = batch.items.length > 0 && batch.items.every(function (it) { return !!sel[it.studentId]; });
  var failedCount = batch.items.filter(function (it) { return it.emailStatus === "failed"; }).length;
  var pendingAct = batch.items.filter(function (it) { return it.activationStatus === "pending"; }).length;

  return (
    '<div class="card-table-shell">' +
      '<div class="card-table-head" style="flex-wrap:wrap;gap:10px;">' +
        '<div>' +
          '<h3 class="card-title" style="margin:0;">Danh sách kích hoạt tài khoản &amp; Gửi Email</h3>' +
          '<div class="text-muted" style="font-size:12px;">Không hiển thị mật khẩu học viên · Học viên dưới 16 tuổi tự động gửi tới email phụ huynh.</div>' +
        '</div>' +
        '<div class="flex items-center gap-8 wrap">' +
          '<button type="button" class="btn btn-primary btn-sm" onclick="clsSendActivationEmails(\'' + esc(cls.id) + '\')">' + ic("send", "ic-sm") + ' Gửi Email đã chọn</button>' +
          ((failedCount > 0 || pendingAct > 0) ? '<button type="button" class="btn btn-soft btn-sm" onclick="clsNotifyCskhActivation(\'' + esc(cls.id) + '\')">' + ic("download", "ic-sm") + ' Tải DS báo CSKH (' + (failedCount + pendingAct) + ')</button>' : '') +
          '<button type="button" class="btn btn-white btn-sm" onclick="clsExportActivationList(\'' + esc(cls.id) + '\')">' + ic("download", "ic-sm") + ' Xuất file</button>' +
        '</div>' +
      '</div>' +
      '<div class="table-wrap"><table class="data-table compact"><thead><tr>' +
        '<th style="width:36px;"><input type="checkbox" ' + (allChecked ? 'checked' : '') + ' onchange="clsToggleActSelectAll(\'' + esc(cls.id) + '\', this.checked)"></th>' +
        '<th>Mã ĐN</th>' +
        '<th>Họ tên học viên</th>' +
        '<th>Email nhận thông báo</th>' +
        '<th>Kích hoạt TK</th>' +
        '<th>Trạng thái gửi Email</th>' +
        '<th style="text-align:right;">Thao tác</th>' +
      '</tr></thead><tbody>' +
        batch.items.map(function (it) {
          var emChip = it.emailStatus === "sent"
            ? '<span class="chip chip-ok">Đã gửi</span>'
            : it.emailStatus === "failed"
              ? '<span class="chip chip-er">Gửi thất bại</span>'
              : '<span class="chip chip-muted">Chưa gửi</span>';
          var actChip = it.activationStatus === "activated"
            ? '<span class="chip chip-dot chip-ok">Đã kích hoạt</span>'
            : '<span class="chip chip-warn">Chưa kích hoạt</span>';
          return (
            '<tr>' +
              '<td><input type="checkbox" ' + (sel[it.studentId] ? 'checked' : '') + ' onchange="clsToggleActSelect(\'' + esc(it.studentId) + '\')"></td>' +
              '<td><span class="kn-code-id">' + esc(it.studentId) + '</span></td>' +
              '<td><b>' + esc(it.name) + '</b>' + (it.isExistingAccount ? '<div class="text-muted" style="font-size:11px;">Tài khoản sẵn có</div>' : '') + '</td>' +
              '<td class="text-sm">' + esc(it.recipientEmail) + (it.isParentRecipient ? ' <div><span class="chip chip-warn" style="font-size:10.5px;padding:1px 7px;">Email phụ huynh (&lt;16t)</span></div>' : '') + '</td>' +
              '<td>' + actChip + '</td>' +
              '<td>' + emChip + (it.error ? '<div class="text-muted" style="font-size:11px;color:var(--danger);">' + esc(it.error) + '</div>' : '') + '</td>' +
              '<td style="text-align:right;white-space:nowrap;">' +
                '<button type="button" class="btn btn-ghost btn-sm" onclick="clsOpenActivationEmailPreview(\'' + esc(cls.id) + '\',\'' + esc(it.studentId) + '\')">Xem mail</button> ' +
                (it.emailStatus === "failed"
                  ? '<button type="button" class="btn btn-warn btn-sm" onclick="clsSendActivationEmails(\'' + esc(cls.id) + '\',\'' + esc(it.studentId) + '\')">Gửi lại</button>'
                  : it.emailStatus === "not_sent"
                    ? '<button type="button" class="btn btn-soft btn-sm" onclick="clsSendActivationEmails(\'' + esc(cls.id) + '\',\'' + esc(it.studentId) + '\')">Gửi Email</button>'
                    : '') +
              '</td>' +
            '</tr>'
          );
        }).join("") +
      '</tbody></table></div>' +
    '</div>'
  );
}

/* ==================== Class Detail Page (Students, Schedule, 2.8 Private Holidays, Audit) ==================== */
function clsGetDropRecipient(su) {
  if (!su) return { email: "hocvien@student.skillup.edu.vn", isParent: false, label: "Học viên" };
  var under16 = su.dob && clsCalcAge(su.dob) < 16;
  if (under16 && su.parentEmail) {
    return { email: su.parentEmail, isParent: true, label: "Phụ huynh (" + (su.parentName || "HV dưới 16 tuổi") + ")" };
  }
  return { email: su.email || "hocvien@student.skillup.edu.vn", isParent: false, label: "Học viên" };
}

function clsOpenDropStudentModal(classId, stuId) {
  var cls = getClass(classId);
  if (!cls) return;
  var su = getUser(stuId);
  var rec = clsGetDropRecipient(su);
  var todayStr = clsFormatVN(clsTodayStr());

  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="modal-box" style="max-width:560px;">' +
        '<div class="modal-head">' +
          '<h3>Xác nhận ngừng học &amp; Gửi email thông báo</h3>' +
          '<button type="button" class="popup-close-x" style="position:static;" onclick="closeModal()">' + ic("x") + '</button>' +
        '</div>' +
        '<div class="kn-summary-box mt-12">' +
          '<div class="kn-summary-row"><span>Học viên</span><b>' + esc(su ? su.name : stuId) + ' (' + esc(stuId) + ')</b></div>' +
          '<div class="kn-summary-row"><span>Lớp học</span><b>' + esc(cls.name) + ' (' + esc(cls.id) + ')</b></div>' +
          '<div class="kn-summary-row"><span>Email nhận thông báo</span><b>' + esc(rec.email) + (rec.isParent ? ' <span class="chip chip-warn" style="font-size:10.5px;padding:1px 6px;">Phụ huynh &lt;16t</span>' : '') + '</b></div>' +
        '</div>' +
        '<div class="mt-12">' +
          '<label class="field-label" for="cls-drop-reason" style="margin-top:0;">Lý do ngừng học (tùy chọn)</label>' +
          '<textarea id="cls-drop-reason" class="input" rows="2" placeholder="VD: Học viên xin bảo lưu / thay đổi lịch học theo nguyện vọng gia đình..."></textarea>' +
        '</div>' +
        '<div class="email-preview-card mt-12">' +
          '<div class="email-preview-meta">' +
            '<div><b>Tiêu đề email:</b> [SkillUp Academy] Thông báo xác nhận ngừng học – ' + esc(cls.name) + '</div>' +
            '<div><b>Người nhận:</b> ' + esc(rec.email) + ' (' + esc(rec.label) + ')</div>' +
          '</div>' +
          '<div class="email-preview-body" style="font-size:12.5px;line-height:1.55;">' +
            '<p style="margin:0 0 6px;">Kính gửi ' + (rec.isParent ? ('Quý phụ huynh của học viên <b>' + esc(su ? su.name : stuId) + '</b>') : ('học viên <b>' + esc(su ? su.name : stuId) + '</b>')) + ',</p>' +
            '<p style="margin:0;">SkillUp Academy xác nhận cập nhật trạng thái <b>Ngừng học</b> tại lớp <b>' + esc(cls.name) + '</b> kể từ ngày <b>' + todayStr + '</b>. Toàn bộ lịch sử điểm danh và kết quả học tập trước thời điểm này vẫn được hệ thống bảo toàn.</p>' +
          '</div>' +
        '</div>' +
        '<div class="flex justify-end gap-8 mt-16">' +
          '<button type="button" class="btn btn-ghost" onclick="closeModal()">Hủy</button>' +
          '<button type="button" class="btn btn-danger" onclick="clsConfirmDropStudent(\'' + esc(cls.id) + '\',\'' + esc(stuId) + '\')">' + ic("send", "ic-sm") + ' Xác nhận ngừng học &amp; Gửi email</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  render();
}

function clsConfirmDropStudent(classId, stuId) {
  var cls = getClass(classId);
  if (!cls) return;
  var entry = (cls.students || []).find(function (s) { return s.id === stuId; });
  if (!entry || entry.droppedAt) return;
  var su = getUser(stuId);
  var rec = clsGetDropRecipient(su);
  var reasonEl = $("cls-drop-reason");
  var reason = reasonEl ? reasonEl.value.trim() : "";

  var beforeDrop = clsActiveStudentCount(cls);
  entry.droppedAt = Date.now();
  entry.dropReason = reason;
  entry.dropEmailSentTo = rec.email;
  entry.dropEmailSentAt = Date.now();
  var afterDrop = clsActiveStudentCount(cls);

  var auditChanges = [
    { field: "Trạng thái " + stuId, oldVal: "Đang học", newVal: "Ngừng học" },
    { field: "Sĩ số đang học", oldVal: beforeDrop + " / 17 học viên", newVal: afterDrop + " / 17 học viên" },
    { field: "Email thông báo", oldVal: "—", newVal: "Đã gửi tới " + rec.email }
  ];
  if (reason) {
    auditChanges.push({ field: "Lý do ngừng học", oldVal: "—", newVal: reason });
  }

  clsAddAuditLog(
    cls.id,
    "Cập nhật học viên ngừng học & gửi email thông báo",
    "Học viên " + (su ? su.name : stuId) + " (" + stuId + ") ngừng học · Đã gửi email thông báo tới " + rec.email + (reason ? (" · Lý do: " + reason) : ""),
    currentUser().id,
    {
      category: "student",
      badgeLabel: "Học viên ngừng học",
      changes: auditChanges
    }
  );

  pushNotification(
    stuId,
    "Xác nhận ngừng học – " + cls.name,
    "Trạng thái học tập của bạn tại lớp " + cls.name + " (" + cls.id + ") đã được chuyển sang Ngừng học. Email xác nhận đã được gửi tới " + rec.email + ".",
    "info"
  );
  clsNotifyClassStakeholders(
    cls,
    "Học viên ngừng học – " + cls.name,
    "Học viên " + (su ? su.name : stuId) + " (" + stuId + ") đã được đánh dấu Ngừng học (sĩ số còn " + afterDrop + "/17). Email thông báo đã gửi tới " + rec.email + ".",
    { includeGvu: true, includeStaff: true, includeStudents: false, skipUserId: currentUser().id, kind: "info" }
  );

  UI.modal = null;
  saveDB(DB);
  toast("Đã cập nhật Ngừng học cho " + (su ? su.name : stuId) + " và gửi email thông báo tới " + rec.email + ".");
  render();
}

function clsOpenDropEmailPreview(classId, stuId) {
  var cls = getClass(classId);
  if (!cls) return;
  var entry = (cls.students || []).find(function (s) { return s.id === stuId; });
  if (!entry) return;
  var su = getUser(stuId);
  var rec = clsGetDropRecipient(su);
  var emailTo = entry.dropEmailSentTo || rec.email;
  var sentDate = entry.dropEmailSentAt ? formatDateShort(entry.dropEmailSentAt) : (entry.droppedAt ? formatDateShort(entry.droppedAt) : clsFormatVN(clsTodayStr()));

  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="modal-box" style="max-width:540px;">' +
        '<div class="modal-head"><h3>Email thông báo ngừng học đã gửi</h3><button type="button" class="popup-close-x" style="position:static;" onclick="closeModal()">' + ic("x") + '</button></div>' +
        '<div class="email-preview-card mt-12">' +
          '<div class="email-preview-meta">' +
            '<div><b>Người nhận:</b> ' + esc(emailTo) + (rec.isParent ? ' <span class="chip chip-warn">Phụ huynh &lt;16t</span>' : '') + '</div>' +
            '<div><b>Thời gian gửi:</b> ' + esc(sentDate) + ' · <span class="chip chip-ok" style="padding:1px 7px;font-size:10.5px;">Đã gửi</span></div>' +
            '<div><b>Tiêu đề:</b> [SkillUp Academy] Thông báo xác nhận ngừng học – ' + esc(cls.name) + '</div>' +
          '</div>' +
          '<div class="email-preview-body" style="font-size:13px;line-height:1.6;">' +
            '<p>Kính gửi ' + (rec.isParent ? ('Quý phụ huynh của học viên <b>' + esc(su ? su.name : stuId) + '</b>') : ('học viên <b>' + esc(su ? su.name : stuId) + '</b>')) + ',</p>' +
            '<p>Trung tâm xác nhận cập nhật trạng thái <b>Ngừng học</b> tại lớp <b>' + esc(cls.name) + ' (' + esc(cls.id) + ')</b> kể từ ngày <b>' + esc(sentDate) + '</b>.</p>' +
            (entry.dropReason ? '<p><b>Lý do ghi nhận:</b> ' + esc(entry.dropReason) + '</p>' : '') +
            '<p>Toàn bộ lịch sử điểm danh và bài tập các buổi học trước thời điểm ngừng học đều được bảo toàn trên hệ thống.</p>' +
          '</div>' +
        '</div>' +
        '<div class="flex justify-end mt-16"><button type="button" class="btn btn-primary" onclick="closeModal()">Đóng</button></div>' +
      '</div>' +
    '</div>';
  render();
}

function clsToggleStudentDropped(classId, stuId) {
  var cls = getClass(classId);
  if (!cls) return;
  var entry = (cls.students || []).find(function (s) { return s.id === stuId; });
  if (!entry) return;
  var su = getUser(stuId);
  if (entry.droppedAt) {
    var rec = clsGetDropRecipient(su);
    var beforeN = clsActiveStudentCount(cls);
    entry.droppedAt = null;
    var afterN = clsActiveStudentCount(cls);
    clsAddAuditLog(
      cls.id,
      "Khôi phục trạng thái đang học",
      "Học viên " + (su ? su.name : stuId) + " (" + stuId + ") quay lại học lớp " + cls.name + " · Đã gửi email thông báo tới " + rec.email,
      currentUser().id,
      {
        category: "student",
        badgeLabel: "Khôi phục học viên",
        changes: [
          { field: "Trạng thái " + stuId, oldVal: "Ngừng học", newVal: "Đang học" },
          { field: "Sĩ số đang học", oldVal: beforeN + " / 17 học viên", newVal: afterN + " / 17 học viên" },
          { field: "Email thông báo", oldVal: "—", newVal: "Đã gửi tới " + rec.email }
        ]
      }
    );
    pushNotification(stuId, "Khôi phục trạng thái học tập – " + cls.name, "Bạn đã được khôi phục trạng thái Đang học tại lớp " + cls.name + ". Email thông báo đã gửi tới " + rec.email + ".", "ok");
    toast("Đã khôi phục trạng thái Đang học cho " + (su ? su.name : stuId) + " và gửi email thông báo tới " + rec.email + ".");
    saveDB(DB);
    render();
  } else {
    clsOpenDropStudentModal(classId, stuId);
  }
}

function renderClassDetailPage(u) {
  var cls = getClass(UI.cls.selectedId);
  if (!cls) { clsOpenList("list"); return ""; }
  var st = clsGetStatus(cls);
  var n = clsActiveStudentCount(cls);
  var isGvt = u.role === "gvt";
  var isAssignedGvu = u.role === "gvu" && cls.gvuId === u.id;
  var gvuUser = cls.gvuId ? getUser(cls.gvuId) : null;
  var staffNames = (cls.staff || []).map(function (sid) { var x = getUser(sid); return x ? x.name + " (" + x.id + ")" : sid; }).join(", ");
  var tab = UI.cls.detailTab || "students";

  var sched = clsGenerateSchedule(cls.startDate, cls.schedule, cls.totalSessions || 24, cls.privateHolidays || []);
  var clsLogs = (DB.classAuditLogs || []).filter(function (l) { return l.classId === cls.id; });
  var schedLogs = (DB.scheduleAuditLogs || []).filter(function (l) { return l.classId === cls.id; });

  var tabBody = "";
  if (tab === "students") {
    tabBody =
      '<div class="card-table-shell">' +
        '<div class="card-table-head">' +
          '<h3 class="card-title" style="margin:0;">Danh sách học viên (' + n + '/17 đang học)</h3>' +
          '<div class="flex items-center gap-8">' +
            (isGvt && st === "draft"
              ? '<button type="button" class="btn btn-primary btn-sm" onclick="clsOpenImportPage(\'' + esc(cls.id) + '\')">' + ic("upload", "ic-sm") + ' Upload danh sách học viên</button>'
              : '') +
            ((isGvt || isAssignedGvu) && st === "waiting" && n < 17
              ? '<button type="button" class="btn btn-primary btn-sm" onclick="clsOpenAddStudentPage(\'' + esc(cls.id) + '\')">' + ic("plus", "ic-sm") + ' Thêm học viên</button>'
              : '') +
          '</div>' +
        '</div>' +
        ((cls.students || []).length
          ? '<div class="table-wrap"><table class="data-table compact"><thead><tr><th>Mã HV</th><th>Họ và tên</th><th>Liên hệ</th><th>Trạng thái</th>' + ((isGvt || isAssignedGvu) ? '<th style="text-align:right;">Cập nhật</th>' : '') + '</tr></thead><tbody>' +
              cls.students.map(function (entry) {
                var su = getUser(entry.id);
                return (
                  '<tr class="' + (entry.droppedAt ? 'row-dropped' : '') + '">' +
                    '<td><span class="kn-code-id">' + esc(entry.id) + '</span></td>' +
                    '<td><b>' + esc(su ? su.name : entry.id) + '</b>' + (entry.isRetake ? ' <span class="chip chip-info" style="font-size:10.5px;padding:1px 7px;">Học lại</span>' : '') + '</td>' +
                    '<td class="text-sm">' + esc(su ? (su.phone + " · " + su.email) : "—") + '</td>' +
                    '<td>' + (entry.droppedAt
                      ? '<span class="chip chip-muted">Ngừng học từ ' + esc(formatDateShort(entry.droppedAt)) + '</span>' +
                        '<div class="text-muted" style="font-size:11px;margin-top:3px;">Đã gửi email tới ' + esc(entry.dropEmailSentTo || clsGetDropRecipient(su).email) + '</div>'
                      : '<span class="chip chip-dot chip-ok">Đang học</span>') + '</td>' +
                    ((isGvt || isAssignedGvu)
                      ? '<td style="text-align:right;white-space:nowrap;">' +
                          (entry.droppedAt
                            ? '<button type="button" class="btn btn-soft btn-sm" onclick="clsOpenDropEmailPreview(\'' + esc(cls.id) + '\',\'' + esc(entry.id) + '\')">Xem email</button> '
                            : '') +
                          '<button type="button" class="btn btn-ghost btn-sm" onclick="clsToggleStudentDropped(\'' + esc(cls.id) + '\',\'' + esc(entry.id) + '\')">' +
                            (entry.droppedAt ? 'Khôi phục' : 'Đánh dấu ngừng học') +
                          '</button>' +
                        '</td>'
                      : '') +
                  '</tr>'
                );
              }).join("") +
            '</tbody></table></div>'
          : '<div class="empty-state">Lớp đang ở trạng thái <b>Nháp</b> và chưa có danh sách học viên.' + ((isGvt || u.role === "gvu") ? '<div class="mt-12"><button type="button" class="btn btn-primary btn-sm" onclick="clsOpenImportPage(\'' + esc(cls.id) + '\')">Upload danh sách học viên</button></div>' : '') + '</div>') +
      '</div>';
  } else if (tab === "activation") {
    tabBody = renderClassActivationTab(cls, u);
  } else if (tab === "schedule") {
    var todayIso = clsTodayStr();
    tabBody =
      '<div class="card-table-shell">' +
        '<div class="card-table-head">' +
          '<div><h3 class="card-title" style="margin:0;">Lịch học chi tiết (' + sched.dates.length + ' buổi)</h3><div class="text-muted" style="font-size:12px;">Tự động trừ ngày nghỉ chung &amp; ngày nghỉ riêng · Ngày kết thúc dự kiến (+1 tuần dự trữ): <b>' + clsFormatVN(cls.endDate || sched.expectedEndDate) + '</b></div></div>' +
        '</div>' +
        '<div class="table-wrap"><table class="data-table compact"><thead><tr><th>Buổi</th><th>Thứ</th><th>Ngày học</th><th>Ca học</th><th>Phòng học</th><th>Trạng thái</th></tr></thead><tbody>' +
          sched.dates.map(function (iso, idx) {
            var done = iso < todayIso;
            return (
              '<tr>' +
                '<td><b>Buổi ' + String(idx + 1).padStart(2, "0") + '</b></td>' +
                '<td class="text-sm">' + clsWeekdayVN(iso) + '</td>' +
                '<td class="text-sm"><b>' + clsFormatVN(iso) + '</b></td>' +
                '<td class="text-sm">' + esc(cls.timeSlot) + '</td>' +
                '<td class="text-sm">' + esc(cls.room) + '</td>' +
                '<td>' + (done ? '<span class="chip chip-muted">Đã diễn ra (bảo toàn)</span>' : '<span class="chip chip-ok">Chưa diễn ra</span>') + '</td>' +
              '</tr>'
            );
          }).join("") +
        '</tbody></table></div>' +
      '</div>';
  } else if (tab === "private_holidays") {
    tabBody = renderPrivateHolidaysTab(cls, u);
  } else {
    var auditFlt = UI.cls.auditFilter || "all";
    var unified = [];

    schedLogs.forEach(function (l) {
      unified.push({
        at: l.at,
        by: l.by,
        category: "holiday",
        badgeClass: l.scope === "common" ? "chip-pr" : "chip-warn",
        badgeLabel: l.scope === "common" ? "Lịch nghỉ chung" : "Lịch nghỉ riêng",
        title: l.reason,
        detail: l.notifiedRoles ? ("Đã gửi thông báo tới: " + l.notifiedRoles) : "",
        changes: [{ field: "Điều chỉnh lịch do ngày nghỉ", oldVal: l.beforeText, newVal: l.afterText }]
      });
    });

    clsLogs.forEach(function (l) {
      var cat = l.category || "class";
      var bCls = cat === "schedule" ? "chip-pr"
        : cat === "holiday" ? ((l.badgeLabel || "").indexOf("chung") !== -1 ? "chip-pr" : "chip-warn")
        : cat === "staff" ? "chip-info"
        : cat === "student" ? ((l.badgeLabel || "").indexOf("ngừng") !== -1 || (l.badgeLabel || "").indexOf("Hủy") !== -1 ? "chip-er" : "chip-ok")
        : "chip-muted";
      unified.push({
        at: l.at,
        by: l.by,
        category: cat,
        badgeClass: bCls,
        badgeLabel: l.badgeLabel || "Nghiệp vụ lớp",
        title: l.action,
        detail: l.detail,
        changes: l.changes || []
      });
    });

    unified.sort(function (a, b) { return (b.at || 0) - (a.at || 0); });

    var countSched = unified.filter(function (x) { return x.category === "schedule"; }).length;
    var countHol = unified.filter(function (x) { return x.category === "holiday"; }).length;
    var countStu = unified.filter(function (x) { return x.category === "student"; }).length;
    var countStaff = unified.filter(function (x) { return x.category === "staff"; }).length;
    var filteredLogs = auditFlt === "all" ? unified : unified.filter(function (x) { return x.category === auditFlt; });

    tabBody =
      '<div class="card">' +
        '<div class="flex items-center justify-between wrap gap-8 mb-12">' +
          '<div>' +
            '<h3 class="card-title" style="margin:0;">Lịch sử thay đổi toàn diện của lớp (' + unified.length + ')</h3>' +
          '</div>' +
          '<div class="kn-pill-tabs">' +
            '<button type="button" class="kn-pill-tab ' + (auditFlt === "all" ? "active" : "") + '" onclick="UI.cls.auditFilter=\'all\';render()">Tất cả (' + unified.length + ')</button>' +
            '<button type="button" class="kn-pill-tab ' + (auditFlt === "schedule" ? "active" : "") + '" onclick="UI.cls.auditFilter=\'schedule\';render()">Lịch học (' + countSched + ')</button>' +
            '<button type="button" class="kn-pill-tab ' + (auditFlt === "holiday" ? "active" : "") + '" onclick="UI.cls.auditFilter=\'holiday\';render()">Lịch nghỉ (' + countHol + ')</button>' +
            '<button type="button" class="kn-pill-tab ' + (auditFlt === "student" ? "active" : "") + '" onclick="UI.cls.auditFilter=\'student\';render()">Học viên (' + countStu + ')</button>' +
            '<button type="button" class="kn-pill-tab ' + (auditFlt === "staff" ? "active" : "") + '" onclick="UI.cls.auditFilter=\'staff\';render()">Giáo vụ &amp; NSL (' + countStaff + ')</button>' +
          '</div>' +
        '</div>' +
        (filteredLogs.length
          ? '<div class="usr-timeline">' +
              filteredLogs.map(function (item) {
                var act = getUser(item.by);
                var roleTxt = act && ROLE_SHORT[act.role] ? (" · " + ROLE_SHORT[act.role]) : "";
                return (
                  '<div class="usr-tl-item">' +
                    '<div class="usr-tl-dot"></div>' +
                    '<div class="usr-tl-body">' +
                      '<div class="usr-tl-head">' +
                        '<div><b>' + esc(act ? act.name : item.by) + '</b> <span class="text-muted">(' + esc(item.by) + esc(roleTxt) + ') · ' + formatDateTime(item.at) + '</span></div>' +
                        '<span class="chip ' + item.badgeClass + '">' + esc(item.badgeLabel) + '</span>' +
                      '</div>' +
                      '<div class="text-sm mt-8"><b>' + esc(item.title) + '</b></div>' +
                      (item.changes && item.changes.length
                        ? item.changes.map(function (ch) {
                            return '<div class="usr-tl-diff mt-8"><span class="text-muted" style="font-weight:600;">' + esc(ch.field) + ':</span> <span class="usr-diff-old">' + esc(ch.oldVal) + '</span> → <span class="usr-diff-new">' + esc(ch.newVal) + '</span></div>';
                          }).join("")
                        : '') +
                      (item.detail ? '<div class="text-muted" style="font-size:12px;margin-top:5px;">' + esc(item.detail) + '</div>' : '') +
                    '</div>' +
                  '</div>'
                );
              }).join("") +
            '</div>'
          : '<div class="empty-state">Chưa có bản ghi nào thuộc nhóm lọc này.</div>') +
      '</div>';
  }

  return (
    '<div class="mb-12"><button type="button" class="btn-link" onclick="clsOpenList(\'list\')">' + ic("arrowLeft", "ic-sm") + ' Quay lại danh sách lớp học</button></div>' +
    '<div class="kicker">QUẢN LÝ LỚP HỌC / CHI TIẾT LỚP</div>' +
    '<div class="page-header">' +
      '<div>' +
        '<div class="flex items-center gap-8 wrap"><h1>' + esc(cls.name) + '</h1>' + clsStatusChip(cls) + clsCapacityChip(cls) + '</div>' +
        '<p>Mã lớp <b>' + esc(cls.id) + '</b> · ' + esc(cls.level) + ' · Thứ ' + esc(cls.schedule) + ' (' + esc(cls.timeSlot) + ') · ' + esc(cls.room) + '</p>' +
      '</div>' +
      (isGvt && st !== "ended" && !cls.ended
        ? '<button type="button" class="btn btn-white" onclick="clsOpenEditPage(\'' + esc(cls.id) + '\')">' + ic("edit", "ic-sm") + ' Chỉnh sửa lớp</button>'
        : '') +
    '</div>' +
    '<div class="card mb-16" style="padding:14px 18px;">' +
      '<div class="usr-info-grid-3">' +
        '<div class="usr-info-cell"><span>Khai giảng → Kết thúc dự kiến</span><b>' + clsFormatVN(cls.startDate) + ' → ' + clsFormatVN(cls.endDate) + '</b></div>' +
        '<div class="usr-info-cell"><span>Giáo vụ phụ trách</span><b>' + esc(gvuUser ? (gvuUser.name + " (" + gvuUser.id + ")") : "—") + '</b></div>' +
        '<div class="usr-info-cell"><span>Nhân sự lớp phụ trách</span><b>' + esc(staffNames || "—") + '</b></div>' +
      '</div>' +
    '</div>' +
    '<div class="kn-pill-tabs mb-16">' +
      '<button type="button" class="kn-pill-tab ' + (tab === "students" ? "active" : "") + '" onclick="clsOpenDetail(\'' + esc(cls.id) + '\',\'students\')">Danh sách học viên (' + n + ')</button>' +
      ((isGvt || u.role === "gvu") ? '<button type="button" class="kn-pill-tab ' + (tab === "activation" ? "active" : "") + '" onclick="clsOpenDetail(\'' + esc(cls.id) + '\',\'activation\')">Kích hoạt TK &amp; Gửi Email</button>' : '') +
      '<button type="button" class="kn-pill-tab ' + (tab === "schedule" ? "active" : "") + '" onclick="clsOpenDetail(\'' + esc(cls.id) + '\',\'schedule\')">Lịch học (' + (cls.totalSessions || 24) + ' buổi)</button>' +
      ((isAssignedGvu || isGvt) ? '<button type="button" class="kn-pill-tab ' + (tab === "private_holidays" ? "active" : "") + '" onclick="clsOpenDetail(\'' + esc(cls.id) + '\',\'private_holidays\')">Lịch nghỉ riêng (' + (cls.privateHolidays || []).length + ')</button>' : '') +
      '<button type="button" class="kn-pill-tab ' + (tab === "audit" ? "active" : "") + '" onclick="clsOpenDetail(\'' + esc(cls.id) + '\',\'audit\')">Lịch sử thay đổi</button>' +
    '</div>' +
    tabBody
  );
}

/* ==================== 2.7 Quản lý Lịch nghỉ chung (Giáo vụ trưởng) ==================== */
function clsSyncHolidayEndMin(startId, endId) {
  var sEl = $(startId);
  var eEl = $(endId);
  if (!sEl || !eEl) return;
  if (sEl.value && (!eEl.value || eEl.value < sEl.value)) {
    eEl.value = sEl.value;
    if (typeof updateVnDateTimeLabel === "function") updateVnDateTimeLabel(eEl);
  }
  if (sEl.value) eEl.min = sEl.value;
}

function clsOpenCommonHolidayModal(holId) {
  var existing = holId ? (DB.commonHolidays || []).find(function (h) { return h.id === holId; }) : null;
  var exStart = existing ? clsHolidayStart(existing) : "";
  var exEnd = existing ? clsHolidayEnd(existing) : "";
  var isPast = existing ? clsIsPastOrStarted(exStart) : false;

  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="modal-box" style="max-width:500px;">' +
        '<div class="modal-head"><h3>' + (existing ? "Chỉnh sửa ngày nghỉ chung" : "Thêm mới ngày nghỉ chung") + '</h3><button type="button" class="popup-close-x" style="position:static;" onclick="closeModal()">' + ic("x") + '</button></div>' +
        (isPast
          ? '<div class="alert alert-warn mt-12" style="padding:10px 12px;font-size:12.5px;">' + ic("lock", "ic-sm") + '<div>Ngày nghỉ này đã bắt đầu hoặc đã qua nên <b>khóa khoảng thời gian nghỉ</b>. Bạn chỉ có thể chỉnh sửa Tên ngày nghỉ và Ghi chú (không làm thay đổi lịch học đã diễn ra).</div></div>'
          : '') +
        '<form class="mt-12" onsubmit="clsSaveCommonHoliday(event,\'' + esc(holId || "") + '\')" novalidate>' +
          '<div class="kn-form-row-2">' +
            '<div>' +
              '<label class="field-label" for="chol-start" style="margin-top:0;">Từ ngày <span style="color:var(--danger)">*</span></label>' +
              '<input id="chol-start" class="input" type="date" value="' + esc(exStart) + '" ' + (isPast ? "disabled" : 'onchange="clsSyncHolidayEndMin(\'chol-start\',\'chol-end\')"') + '>' +
              '<div id="chol-start-err" class="field-error"></div>' +
            '</div>' +
            '<div>' +
              '<label class="field-label" for="chol-end" style="margin-top:0;">Đến ngày <span style="color:var(--danger)">*</span></label>' +
              '<input id="chol-end" class="input" type="date" value="' + esc(exEnd) + '" ' + (isPast ? "disabled" : (exStart ? ('min="' + esc(exStart) + '"') : "")) + '>' +
              '<div id="chol-end-err" class="field-error"></div>' +
            '</div>' +
          '</div>' +

          '<label class="field-label" for="chol-name">Tên ngày nghỉ <span style="color:var(--danger)">*</span></label>' +
          '<input id="chol-name" class="input" placeholder="VD: Nghỉ lễ Giỗ Tổ Hùng Vương / Tết Nguyên đán" value="' + esc(existing ? existing.name : "") + '">' +
          '<div id="chol-name-err" class="field-error"></div>' +

          '<label class="field-label" for="chol-note">Ghi chú</label>' +
          '<textarea id="chol-note" class="input" rows="2" placeholder="Ghi chú áp dụng toàn trung tâm (nếu có)">' + esc(existing ? (existing.note || "") : "") + '</textarea>' +

          '<div class="flex justify-end gap-8 mt-16">' +
            '<button type="button" class="btn btn-ghost" onclick="closeModal()">Hủy</button>' +
            '<button type="submit" class="btn btn-primary">' + ic("check", "ic-sm") + ' Xác nhận</button>' +
          '</div>' +
        '</form>' +
      '</div>' +
    '</div>';
  render();
}

function clsSaveCommonHoliday(e, holId) {
  if (e) e.preventDefault();
  var existing = holId ? (DB.commonHolidays || []).find(function (h) { return h.id === holId; }) : null;
  var exStart = existing ? clsHolidayStart(existing) : "";
  var exEnd = existing ? clsHolidayEnd(existing) : "";
  var isPast = existing ? clsIsPastOrStarted(exStart) : false;

  var startVal = isPast ? exStart : (($("chol-start") ? $("chol-start").value : "").trim());
  var endVal = isPast ? exEnd : (($("chol-end") ? $("chol-end").value : "").trim() || startVal);
  var nameVal = ($("chol-name") ? $("chol-name").value : "").trim();
  var noteVal = ($("chol-note") ? $("chol-note").value : "").trim();

  var hasErr = false;
  if (!startVal) {
    setFieldError("chol-start", "Vui lòng chọn ngày bắt đầu nghỉ");
    hasErr = true;
  } else if (!isPast && clsIsPastOrStarted(startVal)) {
    setFieldError("chol-start", "Ngày bắt đầu nghỉ phải sau hôm nay");
    hasErr = true;
  } else {
    clearFieldError("chol-start");
  }

  if (!endVal) {
    setFieldError("chol-end", "Vui lòng chọn ngày kết thúc nghỉ");
    hasErr = true;
  } else if (startVal && endVal < startVal) {
    setFieldError("chol-end", "Đến ngày phải lớn hơn hoặc bằng Từ ngày");
    hasErr = true;
  } else {
    clearFieldError("chol-end");
  }

  if (!hasErr && !isPast) {
    var overlap = (DB.commonHolidays || []).find(function (h) {
      return h.id !== holId && clsHolidayRangesOverlap(startVal, endVal, clsHolidayStart(h), clsHolidayEnd(h));
    });
    if (overlap) {
      setFieldError("chol-start", "Khoảng thời gian nghỉ bị trùng với ngày nghỉ chung \"" + overlap.name + "\" (" + clsHolidayRangeLabel(overlap) + ")");
      hasErr = true;
    }
  }

  if (!nameVal) {
    setFieldError("chol-name", "Vui lòng nhập tên ngày nghỉ");
    hasErr = true;
  } else {
    clearFieldError("chol-name");
  }
  if (hasErr) return;

  var actor = currentUser();
  var dateChanged = !existing || exStart !== startVal || exEnd !== endVal;
  var oldRange = existing ? clsHolidayRangeLabel(existing) : "";
  var oldName = existing ? existing.name : "";
  var oldNote = existing ? (existing.note || "") : "";

  if (existing) {
    existing.date = startVal;
    existing.startDate = startVal;
    existing.endDate = endVal;
    existing.name = nameVal;
    existing.note = noteVal;
  } else {
    var seq = DB.nextHolidaySeq || 4;
    DB.nextHolidaySeq = seq + 1;
    DB.commonHolidays.push({
      id: "CHOL-" + String(seq).padStart(3, "0"),
      date: startVal,
      startDate: startVal,
      endDate: endVal,
      name: nameVal,
      note: noteVal,
      createdBy: actor.id,
      createdAt: Date.now()
    });
  }
  var newRange = clsHolidayRangeLabel({ startDate: startVal, endDate: endVal });

  var affected = [];
  if (dateChanged) {
    var reason = existing
      ? ("Điều chỉnh ngày nghỉ chung \"" + nameVal + "\" (" + oldRange + " → " + newRange + ")")
      : ("Thêm mới ngày nghỉ chung: " + nameVal + " (" + newRange + ")");
    affected = clsRecalculateAffectedClasses(reason, "common", null, actor.id);
  } else if (existing && (oldName !== nameVal || oldNote !== noteVal)) {
    (DB.classes || []).forEach(function (c) {
      if (c.ended || clsGetStatus(c) === "ended") return;
      clsAddAuditLog(c.id, "Cập nhật thông tin ngày nghỉ chung (" + newRange + ")", "Cập nhật tên/ghi chú ngày nghỉ chung toàn trung tâm (không thay đổi lịch học).", actor.id, {
        category: "holiday",
        badgeLabel: "Lịch nghỉ chung",
        changes: [
          oldName !== nameVal ? { field: "Tên ngày nghỉ", oldVal: oldName, newVal: nameVal } : null,
          oldNote !== noteVal ? { field: "Ghi chú", oldVal: oldNote || "—", newVal: noteVal || "—" } : null
        ].filter(Boolean)
      });
    });
  }
  saveDB(DB);
  UI.modal = null;
  toast(
    existing
      ? (dateChanged
          ? ("Đã cập nhật ngày nghỉ chung (" + newRange + ") và tự động điều chỉnh lịch " + affected.length + " lớp bị ảnh hưởng.")
          : "Đã cập nhật tên/ghi chú ngày nghỉ chung (không thay đổi lịch học).")
      : ("Đã thêm ngày nghỉ chung " + newRange + " và tự động điều chỉnh " + affected.length + " lớp bị ảnh hưởng.")
  );
  render();
}

function clsConfirmDeleteCommonHoliday(holId) {
  var h = (DB.commonHolidays || []).find(function (x) { return x.id === holId; });
  if (!h) return;
  if (clsIsPastOrStarted(clsHolidayStart(h))) {
    toast("Không thể xóa ngày nghỉ đã bắt đầu hoặc đã qua.", "error");
    return;
  }
  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="popup-alert-box" style="max-width:440px;">' +
        '<button type="button" class="popup-close-x" onclick="closeModal()">' + ic("x") + '</button>' +
        '<div class="popup-icon-circle">' + ic("trash", "ic-lg") + '</div>' +
        '<h3>Xác nhận xóa ngày nghỉ chung</h3>' +
        '<p>Bạn có chắc chắn muốn xóa ngày nghỉ <b>' + esc(h.name) + ' (' + clsHolidayRangeLabel(h) + ')</b>? Hệ thống sẽ tự động tính lại lịch học các buổi chưa diễn ra cho những lớp bị ảnh hưởng và gửi thông báo.</p>' +
        '<div class="popup-alert-actions">' +
          '<button type="button" class="btn btn-ghost" onclick="closeModal()">Hủy</button>' +
          '<button type="button" class="btn btn-danger" onclick="clsDoDeleteCommonHoliday(\'' + esc(h.id) + '\')">' + ic("trash", "ic-sm") + ' Xác nhận xóa</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  render();
}

function clsDoDeleteCommonHoliday(holId) {
  var h = (DB.commonHolidays || []).find(function (x) { return x.id === holId; });
  if (!h || clsIsPastOrStarted(clsHolidayStart(h))) return;
  DB.commonHolidays = (DB.commonHolidays || []).filter(function (x) { return x.id !== holId; });
  var affected = clsRecalculateAffectedClasses("Xóa ngày nghỉ chung: " + h.name + " (" + clsHolidayRangeLabel(h) + ")", "common", null, currentUser().id);
  saveDB(DB);
  UI.modal = null;
  toast("Đã xóa ngày nghỉ chung và tự động tính lại lịch cho " + affected.length + " lớp bị ảnh hưởng.");
  render();
}

function renderCommonHolidaysView(u) {
  var list = (DB.commonHolidays || []).slice().sort(function (a, b) {
    var sa = clsHolidayStart(a);
    var sb = clsHolidayStart(b);
    var ap = clsIsPastOrStarted(sa) ? 1 : 0;
    var bp = clsIsPastOrStarted(sb) ? 1 : 0;
    if (ap !== bp) return ap - bp;
    return sa.localeCompare(sb);
  });
  return (
    '<div class="kicker">QUẢN LÝ ĐÀO TẠO / LỊCH NGHỈ CHUNG</div>' +
    '<div class="page-header">' +
      '<div><h1>Quản lý lịch nghỉ chung</h1><p>Thiết lập ngày nghỉ toàn trung tâm (từ ngày đến ngày). Khi thay đổi, hệ thống tự động đẩy lịch học các buổi chưa diễn ra và đồng bộ sang điểm danh.</p></div>' +
      '<button type="button" class="btn btn-primary btn-lg" onclick="clsOpenCommonHolidayModal()">' + ic("plus", "ic-sm") + ' Thêm ngày nghỉ chung</button>' +
    '</div>' +
    renderClassesTopTabs(u) +
    '<div class="card-table-shell">' +
      '<div class="card-table-head"><h3 class="card-title" style="margin:0;">Danh sách ngày nghỉ chung (' + list.length + ')</h3></div>' +
      (list.length
        ? '<div class="table-wrap"><table class="data-table compact"><thead><tr><th>Thời gian nghỉ</th><th>Tên ngày nghỉ</th><th>Ghi chú</th><th>Trạng thái</th><th style="text-align:right;">Thao tác</th></tr></thead><tbody>' +
            list.map(function (h) {
              var isPast = clsIsPastOrStarted(clsHolidayStart(h));
              return (
                '<tr>' +
                  '<td><b>' + clsHolidayRangeLabel(h) + '</b><div class="text-muted" style="font-size:11.5px;">' + clsHolidaySubLabel(h) + '</div></td>' +
                  '<td><b>' + esc(h.name) + '</b></td>' +
                  '<td class="text-sm text-muted">' + esc(h.note || "—") + '</td>' +
                  '<td>' + (isPast ? '<span class="chip chip-muted">Đã qua (khóa ngày)</span>' : '<span class="chip chip-ok">Chưa bắt đầu</span>') + '</td>' +
                  '<td style="text-align:right;white-space:nowrap;">' +
                    '<div class="tbl-icon-actions" style="justify-content:flex-end;">' +
                      '<button type="button" class="tbl-icon-btn" onclick="clsOpenCommonHolidayModal(\'' + esc(h.id) + '\')" title="' + (isPast ? "Chỉ sửa tên và ghi chú" : "Chỉnh sửa ngày nghỉ") + '">' + ic("edit") + '</button>' +
                      (isPast
                        ? '<button type="button" class="tbl-icon-btn" disabled style="opacity:0.35;cursor:not-allowed;" title="Không thể xóa ngày nghỉ đã bắt đầu hoặc đã qua">' + ic("trash") + '</button>'
                        : '<button type="button" class="tbl-icon-btn danger" onclick="clsConfirmDeleteCommonHoliday(\'' + esc(h.id) + '\')" title="Xóa ngày nghỉ">' + ic("trash") + '</button>') +
                    '</div>' +
                  '</td>' +
                '</tr>'
              );
            }).join("") +
          '</tbody></table></div>'
        : '<div class="empty-state">Chưa có ngày nghỉ chung nào được khai báo.</div>') +
    '</div>'
  );
}

/* ==================== 2.8 Quản lý Lịch nghỉ riêng của lớp (Giáo vụ phụ trách) ==================== */
function clsOpenPrivateHolidayModal(classId, pholId) {
  var cls = getClass(classId);
  if (!cls) return;
  var existing = pholId ? (cls.privateHolidays || []).find(function (h) { return h.id === pholId; }) : null;
  var exStart = existing ? clsHolidayStart(existing) : "";
  var exEnd = existing ? clsHolidayEnd(existing) : "";
  var isPast = existing ? clsIsPastOrStarted(exStart) : false;

  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="modal-box" style="max-width:500px;">' +
        '<div class="modal-head"><h3>' + (existing ? "Chỉnh sửa ngày nghỉ riêng" : "Thêm mới ngày nghỉ riêng") + '</h3><button type="button" class="popup-close-x" style="position:static;" onclick="closeModal()">' + ic("x") + '</button></div>' +
        '<div class="text-muted mt-8" style="font-size:12.5px;">Áp dụng riêng cho lớp <b>' + esc(cls.name) + ' (' + esc(cls.id) + ')</b> · Tự động điều chỉnh lịch và thông báo tới Nhân sự lớp &amp; Học viên.</div>' +
        (isPast
          ? '<div class="alert alert-warn mt-12" style="padding:10px 12px;font-size:12.5px;">' + ic("lock", "ic-sm") + '<div>Ngày nghỉ đã bắt đầu hoặc đã qua nên <b>khóa khoảng thời gian nghỉ</b>. Chỉ được chỉnh sửa Lý do nghỉ.</div></div>'
          : '') +
        '<form class="mt-12" onsubmit="clsSavePrivateHoliday(event,\'' + esc(classId) + '\',\'' + esc(pholId || "") + '\')" novalidate>' +
          '<div class="kn-form-row-2">' +
            '<div>' +
              '<label class="field-label" for="phol-start" style="margin-top:0;">Từ ngày <span style="color:var(--danger)">*</span></label>' +
              '<input id="phol-start" class="input" type="date" value="' + esc(exStart) + '" ' + (isPast ? "disabled" : 'onchange="clsSyncHolidayEndMin(\'phol-start\',\'phol-end\')"') + '>' +
              '<div id="phol-start-err" class="field-error"></div>' +
            '</div>' +
            '<div>' +
              '<label class="field-label" for="phol-end" style="margin-top:0;">Đến ngày <span style="color:var(--danger)">*</span></label>' +
              '<input id="phol-end" class="input" type="date" value="' + esc(exEnd) + '" ' + (isPast ? "disabled" : (exStart ? ('min="' + esc(exStart) + '"') : "")) + '>' +
              '<div id="phol-end-err" class="field-error"></div>' +
            '</div>' +
          '</div>' +

          '<label class="field-label" for="phol-reason">Lý do nghỉ (nếu có)</label>' +
          '<textarea id="phol-reason" class="input" rows="2" placeholder="VD: Bảo trì phòng học hoặc điều chỉnh lịch giảng viên...">' + esc(existing ? (existing.reason || "") : "") + '</textarea>' +

          '<div class="flex justify-end gap-8 mt-16">' +
            '<button type="button" class="btn btn-ghost" onclick="closeModal()">Hủy</button>' +
            '<button type="submit" class="btn btn-primary">' + ic("check", "ic-sm") + ' Xác nhận</button>' +
          '</div>' +
        '</form>' +
      '</div>' +
    '</div>';
  render();
}

function clsSavePrivateHoliday(e, classId, pholId) {
  if (e) e.preventDefault();
  var cls = getClass(classId);
  if (!cls) return;
  cls.privateHolidays = cls.privateHolidays || [];
  var existing = pholId ? cls.privateHolidays.find(function (h) { return h.id === pholId; }) : null;
  var exStart = existing ? clsHolidayStart(existing) : "";
  var exEnd = existing ? clsHolidayEnd(existing) : "";
  var isPast = existing ? clsIsPastOrStarted(exStart) : false;

  var startVal = isPast ? exStart : (($("phol-start") ? $("phol-start").value : "").trim());
  var endVal = isPast ? exEnd : (($("phol-end") ? $("phol-end").value : "").trim() || startVal);
  var reasonVal = ($("phol-reason") ? $("phol-reason").value : "").trim();
  var noteVal = ($("phol-note") ? $("phol-note").value : "").trim();

  var hasErr = false;
  if (!startVal) {
    setFieldError("phol-start", "Vui lòng chọn ngày bắt đầu nghỉ");
    hasErr = true;
  } else if (!isPast && clsIsPastOrStarted(startVal)) {
    setFieldError("phol-start", "Ngày bắt đầu nghỉ phải sau hôm nay");
    hasErr = true;
  } else {
    clearFieldError("phol-start");
  }

  if (!endVal) {
    setFieldError("phol-end", "Vui lòng chọn ngày kết thúc nghỉ");
    hasErr = true;
  } else if (startVal && endVal < startVal) {
    setFieldError("phol-end", "Đến ngày phải lớn hơn hoặc bằng Từ ngày");
    hasErr = true;
  } else {
    clearFieldError("phol-end");
  }

  if (!hasErr && !isPast) {
    var dupPriv = cls.privateHolidays.find(function (h) {
      return h.id !== pholId && clsHolidayRangesOverlap(startVal, endVal, clsHolidayStart(h), clsHolidayEnd(h));
    });
    if (dupPriv) {
      setFieldError("phol-start", "Khoảng thời gian nghỉ bị trùng với ngày nghỉ riêng đã khai báo (" + clsHolidayRangeLabel(dupPriv) + ")");
      hasErr = true;
    }
  }
  if (hasErr) return;

  var actor = currentUser();
  var dateChanged = !existing || exStart !== startVal || exEnd !== endVal;
  var oldRange = existing ? clsHolidayRangeLabel(existing) : "";
  var oldReason = existing ? (existing.reason || "") : "";
  var oldNote = existing ? (existing.note || "") : "";

  if (existing) {
    existing.date = startVal;
    existing.startDate = startVal;
    existing.endDate = endVal;
    existing.reason = reasonVal;
    existing.note = noteVal;
  } else {
    cls.privateHolidays.push({
      id: "PHOL-" + String(Date.now()).slice(-5),
      date: startVal,
      startDate: startVal,
      endDate: endVal,
      reason: reasonVal || "Ngày nghỉ riêng của lớp",
      note: noteVal,
      createdBy: actor.id,
      createdAt: Date.now()
    });
  }
  var newRange = clsHolidayRangeLabel({ startDate: startVal, endDate: endVal });

  if (dateChanged) {
    var msg = existing
      ? ("Điều chỉnh ngày nghỉ riêng lớp " + cls.name + " (" + oldRange + " → " + newRange + ")")
      : ("Thêm ngày nghỉ riêng: " + (reasonVal || "Nghỉ buổi học") + " (" + newRange + ")");
    var affPriv = clsRecalculateAffectedClasses(msg, "private", cls.id, actor.id);
    if (!affPriv.length) {
      clsAddAuditLog(cls.id, msg, "Ghi nhận ngày nghỉ riêng của lớp (không rơi vào buổi học cần dời lịch).", actor.id, {
        category: "holiday",
        badgeLabel: "Lịch nghỉ riêng",
        changes: existing
          ? [{ field: "Thời gian nghỉ riêng", oldVal: oldRange, newVal: newRange }]
          : [{ field: "Thời gian nghỉ riêng", oldVal: "Chưa có", newVal: newRange + " (" + (reasonVal || "Ngày nghỉ riêng") + ")" }]
      });
    }
  } else if (existing && (oldReason !== reasonVal || oldNote !== noteVal)) {
    clsAddAuditLog(cls.id, "Cập nhật thông tin ngày nghỉ riêng (" + newRange + ")", "Cập nhật lý do / ghi chú ngày nghỉ riêng của lớp.", actor.id, {
      category: "holiday",
      badgeLabel: "Lịch nghỉ riêng",
      changes: [
        oldReason !== reasonVal ? { field: "Lý do ngày nghỉ", oldVal: oldReason || "—", newVal: reasonVal || "—" } : null,
        oldNote !== noteVal ? { field: "Ghi chú", oldVal: oldNote || "—", newVal: noteVal || "—" } : null
      ].filter(Boolean)
    });
  }
  saveDB(DB);
  UI.modal = null;
  toast(dateChanged
    ? "Đã lưu ngày nghỉ riêng (" + newRange + "), tự động dời lịch học, đồng bộ điểm danh và gửi thông báo tới Nhân sự lớp & Học viên."
    : "Đã cập nhật lý do ngày nghỉ riêng.");
  render();
}

function clsConfirmDeletePrivateHoliday(classId, pholId) {
  var cls = getClass(classId);
  var h = cls ? (cls.privateHolidays || []).find(function (x) { return x.id === pholId; }) : null;
  if (!h || clsIsPastOrStarted(clsHolidayStart(h))) return;

  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="popup-alert-box" style="max-width:440px;">' +
        '<button type="button" class="popup-close-x" onclick="closeModal()">' + ic("x") + '</button>' +
        '<div class="popup-icon-circle">' + ic("trash", "ic-lg") + '</div>' +
        '<h3>Xác nhận xóa ngày nghỉ riêng</h3>' +
        '<p>Xóa lịch nghỉ <b>' + clsHolidayRangeLabel(h) + '</b> của lớp <b>' + esc(cls.name) + '</b>? Hệ thống sẽ tự động tính lại các buổi học chưa diễn ra và gửi thông báo tới Nhân sự lớp &amp; Học viên.</p>' +
        '<div class="popup-alert-actions">' +
          '<button type="button" class="btn btn-ghost" onclick="closeModal()">Hủy</button>' +
          '<button type="button" class="btn btn-danger" onclick="clsDoDeletePrivateHoliday(\'' + esc(classId) + '\',\'' + esc(pholId) + '\')">' + ic("trash", "ic-sm") + ' Xác nhận xóa</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  render();
}

function clsDoDeletePrivateHoliday(classId, pholId) {
  var cls = getClass(classId);
  if (!cls) return;
  var h = (cls.privateHolidays || []).find(function (x) { return x.id === pholId; });
  if (!h || clsIsPastOrStarted(clsHolidayStart(h))) return;
  cls.privateHolidays = (cls.privateHolidays || []).filter(function (x) { return x.id !== pholId; });
  var rangeLbl = clsHolidayRangeLabel(h);
  var affDelPriv = clsRecalculateAffectedClasses("Xóa ngày nghỉ riêng " + rangeLbl + " của lớp " + cls.name, "private", cls.id, currentUser().id);
  if (!affDelPriv.length) {
    clsAddAuditLog(cls.id, "Xóa ngày nghỉ riêng " + rangeLbl, "Đã gỡ ngày nghỉ riêng khỏi lịch của lớp.", currentUser().id, {
      category: "holiday",
      badgeLabel: "Lịch nghỉ riêng",
      changes: [{ field: "Thời gian nghỉ riêng", oldVal: rangeLbl + " (" + (h.reason || "Nghỉ riêng") + ")", newVal: "Đã xóa" }]
    });
  }
  saveDB(DB);
  UI.modal = null;
  toast("Đã xóa ngày nghỉ riêng và tự động cập nhật lại lịch học của lớp.");
  render();
}

function renderPrivateHolidaysTab(cls, u) {
  var canEdit = u.role === "gvu" && cls.gvuId === u.id;
  var list = (cls.privateHolidays || []).slice().sort(function (a, b) {
    var sa = clsHolidayStart(a);
    var sb = clsHolidayStart(b);
    var ap = clsIsPastOrStarted(sa) ? 1 : 0;
    var bp = clsIsPastOrStarted(sb) ? 1 : 0;
    if (ap !== bp) return ap - bp;
    return sa.localeCompare(sb);
  });

  return (
    '<div class="card-table-shell">' +
      '<div class="card-table-head">' +
        '<div>' +
          '<h3 class="card-title" style="margin:0;">Lịch nghỉ riêng của lớp (' + list.length + ')</h3>' +
        '</div>' +
        (canEdit
          ? '<button type="button" class="btn btn-primary btn-sm" onclick="clsOpenPrivateHolidayModal(\'' + esc(cls.id) + '\')">' + ic("plus", "ic-sm") + ' Thêm ngày nghỉ riêng</button>'
          : '<span class="chip chip-muted">Chế độ xem</span>') +
      '</div>' +
      (list.length
        ? '<div class="table-wrap"><table class="data-table compact"><thead><tr><th>Thời gian nghỉ</th><th>Lý do nghỉ</th><th>Trạng thái</th>' + (canEdit ? '<th style="text-align:right;">Thao tác</th>' : '') + '</tr></thead><tbody>' +
            list.map(function (h) {
              var isPast = clsIsPastOrStarted(clsHolidayStart(h));
              return (
                '<tr>' +
                  '<td><b>' + clsHolidayRangeLabel(h) + '</b><div class="text-muted" style="font-size:11.5px;">' + clsHolidaySubLabel(h) + '</div></td>' +
                  '<td class="text-sm"><div>' + esc(h.reason || "—") + '</div>' + (h.note ? '<div class="text-muted" style="font-size:11.5px;margin-top:2px;">' + esc(h.note) + '</div>' : '') + '</td>' +
                  '<td>' + (isPast ? '<span class="chip chip-muted">Đã qua (khóa ngày)</span>' : '<span class="chip chip-ok">Chưa bắt đầu</span>') + '</td>' +
                  (canEdit
                    ? '<td style="text-align:right;white-space:nowrap;">' +
                        '<div class="tbl-icon-actions" style="justify-content:flex-end;">' +
                          '<button type="button" class="tbl-icon-btn" onclick="clsOpenPrivateHolidayModal(\'' + esc(cls.id) + '\',\'' + esc(h.id) + '\')" title="' + (isPast ? "Chỉ sửa lý do nghỉ" : "Chỉnh sửa") + '">' + ic("edit") + '</button>' +
                          (isPast
                            ? '<button type="button" class="tbl-icon-btn" disabled style="opacity:0.35;cursor:not-allowed;" title="Không thể xóa ngày nghỉ đã qua">' + ic("trash") + '</button>'
                            : '<button type="button" class="tbl-icon-btn danger" onclick="clsConfirmDeletePrivateHoliday(\'' + esc(cls.id) + '\',\'' + esc(h.id) + '\')" title="Xóa">' + ic("trash") + '</button>') +
                        '</div>' +
                      '</td>'
                    : '') +
                '</tr>'
              );
            }).join("") +
          '</tbody></table></div>'
        : '<div class="empty-state">Lớp chưa có ngày nghỉ riêng nào.</div>') +
    '</div>'
  );
}

function renderScheduleLogsView(u) {
  clsInitState();
  var allLogs = DB.scheduleAuditLogs || [];
  var scope = UI.cls.schedLogScope || "all";
  var courseFilter = UI.cls.schedLogCourse || "all";
  var classFilter = UI.cls.schedLogClass || "all";
  var q = (UI.cls.schedLogQuery || "").trim().toLowerCase();

  var commonCnt = allLogs.filter(function (l) { return l.scope === "common"; }).length;
  var privateCnt = allLogs.filter(function (l) { return l.scope !== "common"; }).length;

  var classOpts = [];
  var seenCls = {};
  (DB.classes || []).forEach(function (c) {
    if (courseFilter !== "all" && c.level !== courseFilter) return;
    if (!seenCls[c.id]) {
      seenCls[c.id] = true;
      classOpts.push({ id: c.id, name: c.name, level: c.level });
    }
  });
  allLogs.forEach(function (l) {
    if (l.classId && !seenCls[l.classId]) {
      var coObj = getClass(l.classId);
      if (courseFilter !== "all" && (!coObj || coObj.level !== courseFilter)) return;
      seenCls[l.classId] = true;
      classOpts.push({ id: l.classId, name: l.className || l.classId, level: coObj ? coObj.level : "" });
    }
  });
  if (classFilter !== "all" && !classOpts.some(function (co) { return co.id === classFilter; })) {
    classFilter = "all";
    UI.cls.schedLogClass = "all";
  }

  var logs = allLogs.filter(function (l) {
    if (scope === "common" && l.scope !== "common") return false;
    if (scope === "private" && l.scope === "common") return false;
    if (courseFilter !== "all") {
      var cObj = getClass(l.classId);
      if (!cObj || cObj.level !== courseFilter) return false;
    }
    if (classFilter !== "all" && l.classId !== classFilter) return false;
    if (q) {
      var act = getUser(l.by);
      var hay = [l.className, l.classId, l.reason, l.beforeText, l.afterText, l.notifiedRoles, act ? act.name : l.by].join(" ").toLowerCase();
      if (hay.indexOf(q) === -1) return false;
    }
    return true;
  });

  var hasFilter = scope !== "all" || courseFilter !== "all" || classFilter !== "all" || !!q;

  return (
    '<div class="kicker">QUẢN LÝ ĐÀO TẠO / LỊCH SỬ ĐIỀU CHỈNH LỊCH HỌC</div>' +
    '<div class="page-header"><div><h1>Lịch sử điều chỉnh lịch học</h1><p>Lưu vết toàn bộ lịch học trước/sau điều chỉnh do ngày nghỉ chung hoặc ngày nghỉ riêng và trạng thái đồng bộ điểm danh.</p></div></div>' +
    renderClassesTopTabs(u) +
    '<div class="card-table-shell">' +
      '<div class="card-table-head" style="gap:10px;flex-wrap:wrap;">' +
        '<div class="kn-pill-tabs">' +
          '<button type="button" class="kn-pill-tab ' + (scope === "all" ? "active" : "") + '" onclick="UI.cls.schedLogScope=\'all\';render()">Tất cả (' + allLogs.length + ')</button>' +
          '<button type="button" class="kn-pill-tab ' + (scope === "common" ? "active" : "") + '" onclick="UI.cls.schedLogScope=\'common\';render()">Ngày nghỉ chung (' + commonCnt + ')</button>' +
          '<button type="button" class="kn-pill-tab ' + (scope === "private" ? "active" : "") + '" onclick="UI.cls.schedLogScope=\'private\';render()">Ngày nghỉ riêng (' + privateCnt + ')</button>' +
        '</div>' +
        '<div class="flex items-center gap-8 wrap">' +
          '<select class="input" style="width:185px;height:36px;padding:6px 10px;" onchange="UI.cls.schedLogCourse=this.value;UI.cls.schedLogClass=\'all\';render()">' +
            '<option value="all"' + (courseFilter === "all" ? " selected" : "") + '>Tất cả khóa học</option>' +
            (DB.courses || []).map(function (co) {
              return '<option value="' + esc(co.name) + '"' + (courseFilter === co.name ? " selected" : "") + '>' + esc(co.name) + '</option>';
            }).join("") +
          '</select>' +
          '<select class="input" style="width:205px;height:36px;padding:6px 10px;" onchange="UI.cls.schedLogClass=this.value;render()">' +
            '<option value="all"' + (classFilter === "all" ? " selected" : "") + '>Tất cả lớp học</option>' +
            classOpts.map(function (co) {
              return '<option value="' + esc(co.id) + '"' + (classFilter === co.id ? " selected" : "") + '>' + esc(co.name) + ' (' + esc(co.id) + ')</option>';
            }).join("") +
          '</select>' +
          '<div class="search-box" style="width:230px;"><span class="search-ic">' + ic("search", "ic-sm") + '</span><input id="slog-search" class="input" type="text" placeholder="Tìm lớp, nguyên nhân..." value="' + esc(UI.cls.schedLogQuery || "") + '" oninput="UI.cls.schedLogQuery=this.value;render()"></div>' +
        '</div>' +
      '</div>' +
      '<div style="padding:18px 20px;">' +
        (logs.length
          ? '<div class="usr-timeline">' +
              logs.map(function (l) {
                var act = getUser(l.by);
                return (
                  '<div class="usr-tl-item">' +
                    '<div class="usr-tl-dot"></div>' +
                    '<div class="usr-tl-body">' +
                      '<div class="usr-tl-head">' +
                        '<div><b>' + esc(l.className) + '</b> <span class="kn-code-id">' + esc(l.classId) + '</span> · <span class="text-muted">' + esc(act ? act.name : l.by) + ' · ' + formatDateTime(l.at) + '</span></div>' +
                        '<span class="chip ' + (l.scope === "common" ? "chip-pr" : "chip-warn") + '">' + (l.scope === "common" ? "Ngày nghỉ chung" : "Ngày nghỉ riêng") + '</span>' +
                      '</div>' +
                      '<div class="text-sm mt-8"><b>Nguyên nhân:</b> ' + esc(l.reason) + '</div>' +
                      '<div class="usr-tl-diff mt-8"><span class="usr-diff-old">' + esc(l.beforeText) + '</span> → <span class="usr-diff-new">' + esc(l.afterText) + '</span></div>' +
                      '<div class="text-muted" style="font-size:11.5px;margin-top:4px;">Thông báo đã gửi tới: ' + esc(l.notifiedRoles) + '</div>' +
                    '</div>' +
                  '</div>'
                );
              }).join("") +
            '</div>'
          : '<div class="empty-state">Không tìm thấy lịch sử điều chỉnh lịch học phù hợp.' +
              (hasFilter ? '<div class="mt-8"><button type="button" class="btn btn-ghost btn-sm" onclick="UI.cls.schedLogScope=\'all\';UI.cls.schedLogCourse=\'all\';UI.cls.schedLogClass=\'all\';UI.cls.schedLogQuery=\'\';render()">Đặt lại bộ lọc</button></div>' : '') +
            '</div>') +
      '</div>' +
    '</div>'
  );
}

/* ==================== Retake Windows Helpers (2.4 / 2.5 / 2.6 / 2.9) ==================== */
function rtWindowStatus(w) {
  var today = clsTodayStr();
  if (w.startDate > today) return "upcoming";
  if (w.endDate < today) return "ended";
  return "active";
}

function rtWindowStatusChip(w) {
  var st = rtWindowStatus(w);
  if (st === "upcoming") return '<span class="chip chip-info">Chờ mở</span>';
  if (st === "ended") return '<span class="chip chip-muted">Đã kết thúc</span>';
  return '<span class="chip chip-dot chip-ok">Đang diễn ra</span>';
}

function rtGetActiveWindow(type) {
  return (DB.retakeWindows || []).find(function (w) {
    return w.type === type && rtWindowStatus(w) === "active";
  }) || null;
}

function rtGetEligibleClassesForLevel(levelCode, excludeClassId) {
  return (DB.classes || []).filter(function (c) {
    if (excludeClassId && c.id === excludeClassId) return false;
    return clsGetStatus(c) === "waiting" && (c.levelCode === levelCode);
  });
}

function rtGetLevelCancelStats(studentId, levelCode) {
  var ents = (DB.retakeEntitlements || []).filter(function (e) {
    return e.studentId === studentId && e.levelCode === levelCode;
  });
  var maxCancels = ents.length ? (ents[0].maxCancels || 3) : 3;
  var key = studentId + "_" + levelCode;
  var storedUsed = (DB.retakeLevelCancels && typeof DB.retakeLevelCancels[key] === "number")
    ? DB.retakeLevelCancels[key]
    : null;
  var entUsed = ents.reduce(function (m, e) { return Math.max(m, e.cancelUsed || 0); }, 0);
  var used = storedUsed !== null ? storedUsed : entUsed;
  return {
    used: used,
    max: maxCancels,
    remain: Math.max(0, maxCancels - used)
  };
}

function rtGetEligibleStudentsForWindowType(type) {
  var ents = DB.retakeEntitlements || [];
  var today = clsTodayStr();
  var seen = {};
  var list = [];

  ents.forEach(function (ent) {
    if (seen[ent.studentId]) return;
    var ok = false;
    if (type === "register") {
      ok = ent.status === "waiting_register" && ent.reserveUntil >= today;
    } else if (type === "transfer") {
      var c = ent.registeredClassId ? getClass(ent.registeredClassId) : null;
      ok = ent.status === "registered" && c && clsGetStatus(c) === "waiting";
    } else if (type === "cancel") {
      var cc = ent.registeredClassId ? getClass(ent.registeredClassId) : null;
      var lvlStats = rtGetLevelCancelStats(ent.studentId, ent.levelCode);
      ok = ent.status === "registered" && cc && clsGetStatus(cc) === "waiting" && (lvlStats.remain > 0);
    }
    if (ok) {
      var u = getUser(ent.studentId);
      if (u && u.status !== "deleted") {
        seen[ent.studentId] = true;
        list.push(u);
      }
    }
  });
  return list;
}

/* ==================== 2.4 / 2.5 / 2.6 Học viên Đăng ký, Chuyển lớp & Hủy lớp học lại ==================== */
function renderRetakeHub(u) {
  clsInitState();
  if (u.role === "hv") return renderStudentRetakeHub(u);
  return renderStaffRetakeWindowsHub(u);
}

function rtHvSelectTab(tabKey) {
  clsInitState();
  UI.retake.hvTab = tabKey;
  UI.retake.selectedEntId = null;
  render();
}

function rtHvRegisterClass(entId, classId) {
  var u = currentUser();
  var ent = (DB.retakeEntitlements || []).find(function (e) { return e.id === entId && e.studentId === u.id; });
  var cls = getClass(classId);
  if (!ent || !cls) return;

  if (clsActiveStudentCount(cls) >= 17) {
    UI.modal =
      '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
        '<div class="popup-alert-box">' +
          '<button type="button" class="popup-close-x" onclick="closeModal()">' + ic("x") + '</button>' +
          '<div class="popup-icon-circle warn">' + ic("alert", "ic-lg") + '</div>' +
          '<h3>Lớp học đã đủ sĩ số</h3>' +
          '<p>Lớp <b>' + esc(cls.name) + '</b> hiện đã đạt tối đa <b>17/17 học viên</b>. Vui lòng chọn một lớp khác cùng trình độ còn chỗ trống.</p>' +
          '<div class="popup-alert-actions"><button type="button" class="btn btn-primary" onclick="closeModal()">Chọn lớp khác</button></div>' +
        '</div>' +
      '</div>';
    render();
    return;
  }

  var conflict = clsCheckStudentScheduleConflict(u.id, cls);
  if (conflict) {
    UI.modal =
      '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
        '<div class="popup-alert-box">' +
          '<button type="button" class="popup-close-x" onclick="closeModal()">' + ic("x") + '</button>' +
          '<div class="popup-icon-circle">' + ic("alert", "ic-lg") + '</div>' +
          '<h3>Trùng lịch học</h3>' +
          '<p>Lớp <b>' + esc(cls.name) + '</b> (' + esc(cls.schedule) + ' · ' + esc(cls.timeSlot) + ') bị trùng lịch với lớp <b>' + esc(conflict.name) + '</b> mà bạn đang tham gia. Hệ thống từ chối đăng ký.</p>' +
          '<div class="popup-alert-actions"><button type="button" class="btn btn-primary" onclick="closeModal()">Chọn lớp khác</button></div>' +
        '</div>' +
      '</div>';
    render();
    return;
  }

  var curN = clsActiveStudentCount(cls);
  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="popup-alert-box" style="max-width:480px;">' +
        '<button type="button" class="popup-close-x" onclick="closeModal()">' + ic("x") + '</button>' +
        '<div class="popup-icon-circle ok">' + ic("calendar", "ic-lg") + '</div>' +
        '<h3>Xác nhận đăng ký lớp học lại</h3>' +
        '<p>Vui lòng kiểm tra kỹ thông tin lớp học trước khi xác nhận đăng ký học lại cho khóa <b>' + esc(ent.courseName) + ' (' + esc(ent.levelCode) + ')</b>.</p>' +
        '<div class="kn-summary-box mt-12" style="text-align:left;">' +
          '<div class="kn-summary-row"><span>Lớp đăng ký</span><b>' + esc(cls.name) + ' (' + esc(cls.id) + ')</b></div>' +
          '<div class="kn-summary-row"><span>Lịch học</span><b>Thứ ' + esc(cls.schedule) + ' · ' + esc(cls.timeSlot) + '</b></div>' +
          '<div class="kn-summary-row"><span>Khai giảng &amp; Phòng</span><b>' + clsFormatVN(cls.startDate) + ' · ' + esc(cls.room) + '</b></div>' +
          '<div class="kn-summary-row"><span>Sĩ số lớp sau ĐK</span><b>' + Math.min(17, curN + 1) + '/17 học viên</b></div>' +
        '</div>' +
        '<div class="popup-alert-actions">' +
          '<button type="button" class="btn btn-ghost" onclick="closeModal()">Xem lớp khác</button>' +
          '<button type="button" class="btn btn-primary" onclick="rtHvDoRegister(\'' + esc(ent.id) + '\',\'' + esc(cls.id) + '\')">' + ic("check", "ic-sm") + ' Xác nhận đăng ký</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  render();
}

function rtShowSlotTakenModal(actionName, cls, extraNote) {
  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="popup-alert-box" style="max-width:480px;">' +
        '<button type="button" class="popup-close-x" onclick="closeModal()">' + ic("x") + '</button>' +
        '<div class="popup-icon-circle">' + ic("alert", "ic-lg") + '</div>' +
        '<h3>' + esc(actionName) + ' không thành công – Lớp đã đầy</h3>' +
        '<p>Rất tiếc! Trong lúc bạn đang thao tác xác nhận, suất cuối cùng (16/17 → 17/17) của lớp <b>' + esc(cls.name) + '</b> (' + esc(cls.id) + ') vừa có học viên khác đăng ký thành công nên lớp đã đạt tối đa <b>17/17 học viên</b>. ' + esc(extraNote) + '</p>' +
        '<div class="popup-alert-actions"><button type="button" class="btn btn-primary" onclick="closeModal()">Chọn lớp khác</button></div>' +
      '</div>' +
    '</div>';
  render();
}

function rtHvDoRegister(entId, classId) {
  var u = currentUser();
  var ent = (DB.retakeEntitlements || []).find(function (e) { return e.id === entId && e.studentId === u.id; });
  var cls = getClass(classId);
  if (!ent || !cls) return;

  if (clsActiveStudentCount(cls) >= 17) {
    rtShowSlotTakenModal("Đăng ký", cls, "Quyền học lại của bạn vẫn giữ trạng thái Đang chờ đăng ký lịch để chọn lớp khác.");
    return;
  }
  var conflict = clsCheckStudentScheduleConflict(u.id, cls);
  if (conflict) {
    rtHvRegisterClass(entId, classId);
    return;
  }

  cls.students.push({ id: u.id, droppedAt: null, isRetake: true });
  ent.status = "registered";
  ent.registeredClassId = cls.id;
  var newCount = clsActiveStudentCount(cls);

  clsAddAuditLog(cls.id, "Học viên đăng ký học lại", u.name + " (" + u.id + ") đăng ký lớp học lại", u.id, {
    category: "student",
    badgeLabel: "Đăng ký học lại",
    changes: [{ field: "Sĩ số lớp", oldVal: Math.max(0, newCount - 1) + " / 17 học viên", newVal: newCount + " / 17 học viên (+ " + u.name + ")" }]
  });
  clsNotifyClassStakeholders(
    cls,
    "Đăng ký học lại mới – " + cls.name,
    "Thao tác: Đăng ký học lại · Lớp: " + cls.name + " (" + cls.id + ") · Học viên mới: " + u.name + " (" + u.id + ") · Sĩ số mới: " + newCount + "/17.",
    { includeGvu: true, includeStaff: true, kind: "ok" }
  );
  saveDB(DB);
  UI.retake.selectedEntId = null;

  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="popup-alert-box">' +
        '<button type="button" class="popup-close-x" onclick="closeModal()">' + ic("x") + '</button>' +
        '<div class="popup-icon-circle ok">' + ic("check", "ic-lg") + '</div>' +
        '<h3>Đăng ký lớp học lại thành công</h3>' +
        '<p>Bạn đã được xếp vào lớp <b>' + esc(cls.name) + '</b> (' + esc(cls.schedule) + ' · ' + esc(cls.timeSlot) + ' · Khai giảng ' + clsFormatVN(cls.startDate) + '). Hệ thống đã gửi thông báo tới Giáo vụ và Nhân sự lớp phụ trách.</p>' +
        '<div class="popup-alert-actions"><button type="button" class="btn btn-primary" onclick="closeModal()">Hoàn tất</button></div>' +
      '</div>' +
    '</div>';
  render();
}

function rtHvKeepWaiting(entId) {
  var ent = (DB.retakeEntitlements || []).find(function (e) { return e.id === entId; });
  if (!ent) return;
  ent.status = "waiting_register";
  saveDB(DB);
  UI.retake.selectedEntId = null;
  toast("Đã giữ trạng thái Đang chờ đăng ký lịch (bảo lưu đến " + clsFormatVN(ent.reserveUntil) + "). Hệ thống sẽ thông báo khi có lớp mới phù hợp.");
  render();
}

function rtHvTransferClass(entId, newClassId) {
  var u = currentUser();
  var ent = (DB.retakeEntitlements || []).find(function (e) { return e.id === entId && e.studentId === u.id; });
  var oldCls = ent && ent.registeredClassId ? getClass(ent.registeredClassId) : null;
  var newCls = getClass(newClassId);
  if (!ent || !oldCls || !newCls) return;

  if (clsActiveStudentCount(newCls) >= 17) {
    UI.modal =
      '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
        '<div class="popup-alert-box">' +
          '<button type="button" class="popup-close-x" onclick="closeModal()">' + ic("x") + '</button>' +
          '<div class="popup-icon-circle warn">' + ic("alert", "ic-lg") + '</div>' +
          '<h3>Lớp học đã đủ sĩ số</h3>' +
          '<p>Lớp <b>' + esc(newCls.name) + '</b> hiện đã đạt tối đa <b>17/17 học viên</b>. Hệ thống giữ nguyên lớp hiện tại của bạn.</p>' +
          '<div class="popup-alert-actions"><button type="button" class="btn btn-primary" onclick="closeModal()">Chọn lớp khác</button></div>' +
        '</div>' +
      '</div>';
    render();
    return;
  }
  var conflict = clsCheckStudentScheduleConflict(u.id, newCls);
  if (conflict) {
    UI.modal =
      '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
        '<div class="popup-alert-box">' +
          '<button type="button" class="popup-close-x" onclick="closeModal()">' + ic("x") + '</button>' +
          '<div class="popup-icon-circle">' + ic("alert", "ic-lg") + '</div>' +
          '<h3>Không thể chuyển do trùng lịch</h3>' +
          '<p>Lớp <b>' + esc(newCls.name) + '</b> (' + esc(newCls.schedule) + ' · ' + esc(newCls.timeSlot) + ') bị trùng lịch với lớp <b>' + esc(conflict.name) + '</b>. Hệ thống vẫn giữ nguyên lớp cũ của bạn.</p>' +
          '<div class="popup-alert-actions"><button type="button" class="btn btn-primary" onclick="closeModal()">Chọn lớp khác</button></div>' +
        '</div>' +
      '</div>';
    render();
    return;
  }

  var newN = clsActiveStudentCount(newCls);
  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="popup-alert-box" style="max-width:500px;">' +
        '<button type="button" class="popup-close-x" onclick="closeModal()">' + ic("x") + '</button>' +
        '<div class="popup-icon-circle warn">' + ic("alert", "ic-lg") + '</div>' +
        '<h3>Xác nhận chuyển lớp học lại</h3>' +
        '<p>Sau khi xác nhận, bạn sẽ rời khỏi lớp hiện tại và được đồng bộ sang lớp mới cho khóa <b>' + esc(ent.courseName) + ' (' + esc(ent.levelCode) + ')</b>.</p>' +
        '<div class="kn-summary-box mt-12" style="text-align:left;">' +
          '<div class="kn-summary-row"><span>Lớp hiện tại</span><span>' + esc(oldCls.name) + ' (' + esc(oldCls.schedule) + ' · ' + esc(oldCls.timeSlot) + ')</span></div>' +
          '<div class="kn-summary-row"><span>Chuyển sang lớp mới</span><b style="color:var(--primary);">' + esc(newCls.name) + ' (' + esc(newCls.id) + ')</b></div>' +
          '<div class="kn-summary-row"><span>Lịch lớp mới</span><b>Thứ ' + esc(newCls.schedule) + ' · ' + esc(newCls.timeSlot) + '</b></div>' +
          '<div class="kn-summary-row"><span>Khai giảng &amp; Phòng</span><b>' + clsFormatVN(newCls.startDate) + ' · ' + esc(newCls.room) + '</b></div>' +
          '<div class="kn-summary-row"><span>Sĩ số lớp mới sau chuyển</span><b>' + Math.min(17, newN + 1) + '/17 học viên</b></div>' +
        '</div>' +
        '<div class="popup-alert-actions">' +
          '<button type="button" class="btn btn-ghost" onclick="closeModal()">Giữ lớp cũ</button>' +
          '<button type="button" class="btn btn-primary" onclick="rtHvDoTransfer(\'' + esc(ent.id) + '\',\'' + esc(newCls.id) + '\')">' + ic("check", "ic-sm") + ' Xác nhận chuyển lớp</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  render();
}

function rtHvDoTransfer(entId, newClassId) {
  var u = currentUser();
  var ent = (DB.retakeEntitlements || []).find(function (e) { return e.id === entId && e.studentId === u.id; });
  var oldCls = ent && ent.registeredClassId ? getClass(ent.registeredClassId) : null;
  var newCls = getClass(newClassId);
  if (!ent || !oldCls || !newCls) return;

  if (clsActiveStudentCount(newCls) >= 17) {
    rtShowSlotTakenModal("Chuyển lớp", newCls, "Hệ thống vẫn giữ nguyên lớp học lại hiện tại của bạn.");
    return;
  }
  var conflict = clsCheckStudentScheduleConflict(u.id, newCls);
  if (conflict) {
    rtHvTransferClass(entId, newClassId);
    return;
  }

  oldCls.students = (oldCls.students || []).filter(function (s) { return s.id !== u.id; });
  newCls.students.push({ id: u.id, droppedAt: null, isRetake: true });
  ent.registeredClassId = newCls.id;

  var oldN = clsActiveStudentCount(oldCls);
  var newN = clsActiveStudentCount(newCls);
  clsAddAuditLog(oldCls.id, "Học viên chuyển sang lớp khác", u.name + " (" + u.id + ") chuyển sang " + newCls.name, u.id, {
    category: "student",
    badgeLabel: "Chuyển lớp học lại",
    changes: [{ field: "Sĩ số lớp", oldVal: (oldN + 1) + " / 17 học viên", newVal: oldN + " / 17 học viên (- " + u.name + ")" }]
  });
  clsAddAuditLog(newCls.id, "Học viên chuyển lớp học lại đến", u.name + " (" + u.id + ") chuyển từ " + oldCls.name, u.id, {
    category: "student",
    badgeLabel: "Chuyển lớp học lại",
    changes: [{ field: "Sĩ số lớp", oldVal: Math.max(0, newN - 1) + " / 17 học viên", newVal: newN + " / 17 học viên (+ " + u.name + ")" }]
  });

  clsNotifyClassStakeholders(
    newCls,
    "Chuyển lớp học lại – " + newCls.name,
    "Thao tác: Chuyển lớp học lại · Lớp: " + newCls.name + " (" + newCls.id + ") · Học viên mới: " + u.name + " (" + u.id + ") · Sĩ số mới: " + newN + "/17.",
    { includeGvu: true, includeStaff: true, kind: "info" }
  );
  clsNotifyClassStakeholders(
    oldCls,
    "Học viên rời lớp (Chuyển lớp) – " + oldCls.name,
    "Thao tác: Chuyển lớp · Học viên " + u.name + " (" + u.id + ") đã chuyển sang lớp " + newCls.name + " · Sĩ số mới: " + oldN + "/17.",
    { includeGvu: true, includeStaff: true, kind: "info" }
  );
  saveDB(DB);
  UI.retake.selectedEntId = null;

  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="popup-alert-box">' +
        '<button type="button" class="popup-close-x" onclick="closeModal()">' + ic("x") + '</button>' +
        '<div class="popup-icon-circle ok">' + ic("check", "ic-lg") + '</div>' +
        '<h3>Chuyển lớp học lại thành công</h3>' +
        '<p>Bạn đã chuyển từ <b>' + esc(oldCls.name) + '</b> sang <b>' + esc(newCls.name) + '</b> (' + esc(newCls.schedule) + ' · ' + esc(newCls.timeSlot) + '). Hệ thống đã đồng bộ lịch học và thông báo cho Giáo vụ, Nhân sự lớp phụ trách.</p>' +
        '<div class="popup-alert-actions"><button type="button" class="btn btn-primary" onclick="closeModal()">Hoàn tất</button></div>' +
      '</div>' +
    '</div>';
  render();
}

function rtHvOpenCancelModal(entId) {
  var u = currentUser();
  var ent = (DB.retakeEntitlements || []).find(function (e) { return e.id === entId && e.studentId === u.id; });
  var cls = ent && ent.registeredClassId ? getClass(ent.registeredClassId) : null;
  if (!ent || !cls) return;

  var cancelWin = rtGetActiveWindow("cancel");
  var daysLeft = clsDaysBetween(clsTodayStr(), cls.startDate);
  var lvlStats = rtGetLevelCancelStats(u.id, ent.levelCode);
  var remainCancels = lvlStats.remain;
  var maxCancels = lvlStats.max;

  if (!cancelWin || clsGetStatus(cls) !== "waiting" || daysLeft < 5 || remainCancels <= 0) {
    var reason = !cancelWin
      ? "Hiện không trong thời gian mở đợt Hủy lớp."
      : clsGetStatus(cls) !== "waiting"
        ? "Lớp học đã bắt đầu hoặc đã kết thúc, không thể hủy đăng ký."
        : daysLeft < 5
          ? "Đã quá hạn hủy (chỉ cho phép hủy tối thiểu trước ngày khai giảng 5 ngày)."
          : "Bạn đã sử dụng hết số lần hủy lớp cho phép của khóa " + ent.courseName + " (" + ent.levelCode + ") (tối đa " + maxCancels + " lần/khóa level).";
    UI.modal =
      '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
        '<div class="popup-alert-box">' +
          '<button type="button" class="popup-close-x" onclick="closeModal()">' + ic("x") + '</button>' +
          '<div class="popup-icon-circle warn">' + ic("alert", "ic-lg") + '</div>' +
          '<h3>Không thể hủy lớp học lại</h3>' +
          '<p>' + esc(reason) + ' Hệ thống vẫn giữ nguyên lớp đăng ký hiện tại của bạn.</p>' +
          '<div class="popup-alert-actions"><button type="button" class="btn btn-primary" onclick="closeModal()">Đã hiểu</button></div>' +
        '</div>' +
      '</div>';
    render();
    return;
  }

  var curN = clsActiveStudentCount(cls);
  var afterN = Math.max(0, curN - 1);

  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="popup-alert-box" style="max-width:500px;">' +
        '<button type="button" class="popup-close-x" onclick="closeModal()">' + ic("x") + '</button>' +
        '<div class="popup-icon-circle warn">' + ic("alert", "ic-lg") + '</div>' +
        '<h3>Xác nhận hủy đăng ký lớp học lại</h3>' +
        '<p>Bạn đang yêu cầu hủy lớp <b>' + esc(cls.name) + '</b> (' + esc(cls.id) + ') thuộc khóa <b>' + esc(ent.courseName) + ' (' + esc(ent.levelCode) + ')</b>. Quyền học lại miễn phí vẫn được giữ nguyên trong thời hạn bảo lưu đến <b>' + clsFormatVN(ent.reserveUntil) + '</b>.</p>' +
        '<div class="kn-summary-box mt-12" style="text-align:left;">' +
          '<div class="kn-summary-row"><span>Khóa học (Level)</span><b>' + esc(ent.courseName) + ' (' + esc(ent.levelCode) + ')</b></div>' +
          '<div class="kn-summary-row"><span>Lớp học</span><b>' + esc(cls.name) + '</b></div>' +
          '<div class="kn-summary-row"><span>Khai giảng</span><b>' + clsFormatVN(cls.startDate) + ' (còn ' + daysLeft + ' ngày)</b></div>' +
          '<div class="kn-summary-row"><span>Sĩ số trước → sau khi hủy</span><b>' + curN + '/17 → ' + afterN + '/17 học viên</b></div>' +
          '<div class="kn-summary-row"><span>Lượt hủy còn lại của khóa ' + esc(ent.levelCode) + '</span><b>' + Math.max(0, remainCancels - 1) + ' / ' + maxCancels + ' lần</b></div>' +
        '</div>' +
        '<div class="popup-alert-actions">' +
          '<button type="button" class="btn btn-ghost" onclick="closeModal();toast(\'Đã giữ nguyên lớp học lại hiện tại của bạn.\')">Giữ lớp cũ</button>' +
          '<button type="button" class="btn btn-danger" onclick="rtHvDoCancel(\'' + esc(ent.id) + '\')">' + ic("trash", "ic-sm") + ' Xác nhận hủy lớp</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  render();
}

function rtHvDoCancel(entId) {
  var u = currentUser();
  var ent = (DB.retakeEntitlements || []).find(function (e) { return e.id === entId && e.studentId === u.id; });
  var cls = ent && ent.registeredClassId ? getClass(ent.registeredClassId) : null;
  if (!ent || !cls) return;

  cls.students = (cls.students || []).filter(function (s) { return s.id !== u.id; });
  var newN = clsActiveStudentCount(cls);
  ent.status = "waiting_register";
  ent.registeredClassId = null;

  var lvlStats = rtGetLevelCancelStats(u.id, ent.levelCode);
  var newUsed = lvlStats.used + 1;
  if (!DB.retakeLevelCancels) DB.retakeLevelCancels = {};
  DB.retakeLevelCancels[u.id + "_" + ent.levelCode] = newUsed;
  (DB.retakeEntitlements || []).forEach(function (e) {
    if (e.studentId === u.id && e.levelCode === ent.levelCode) {
      e.cancelUsed = newUsed;
    }
  });

  clsAddAuditLog(cls.id, "Học viên hủy lớp học lại", u.name + " (" + u.id + ") hủy đăng ký lớp · Đồng bộ Điểm danh & BTVN", u.id, {
    category: "student",
    badgeLabel: "Hủy lớp học lại",
    changes: [{ field: "Sĩ số lớp", oldVal: (newN + 1) + " / 17 học viên", newVal: newN + " / 17 học viên (- " + u.name + ")" }]
  });
  clsNotifyClassStakeholders(
    cls,
    "Hủy lớp học lại – " + cls.name,
    "Thao tác: Hủy lớp học lại · Lớp: " + cls.name + " (" + cls.id + ") · Học viên: " + u.name + " (" + u.id + ") · Sĩ số mới: " + newN + "/17.",
    { includeGvu: true, includeStaff: true, kind: "warn" }
  );
  saveDB(DB);
  UI.modal = null;
  toast("Đã hủy đăng ký lớp " + cls.name + ". Trạng thái chuyển sang Đang chờ đăng ký lịch (giữ nguyên hạn bảo lưu đến " + clsFormatVN(ent.reserveUntil) + ").");
  render();
}

function rtCapacityShortChip(c) {
  var n = clsActiveStudentCount(c);
  if (n >= 17) return '<span class="chip chip-er">' + n + '/17 · Đã đầy</span>';
  if (n >= 15) return '<span class="chip chip-warn">' + n + '/17 · Sắp đầy</span>';
  if (n >= 10) return '<span class="chip chip-ok">' + n + '/17 · Ưu tiên</span>';
  return '<span class="chip chip-muted">' + n + '/17 HV</span>';
}

function rtRenderClassOptionCard(u, c, opts) {
  var n = clsActiveStudentCount(c);
  var isFull = n >= 17;
  var conflict = clsCheckStudentScheduleConflict(u.id, c);
  var isBlocked = isFull || !!conflict;
  var pct = Math.min(100, Math.round((n / 17) * 100));
  var barCls = isFull ? "full" : n >= 15 ? "warn" : "";
  var capText = isFull ? "Đã đủ tối đa 17/17 học viên" : "Còn " + (17 - n) + " chỗ trống (" + n + "/17 HV)";

  var btnHtml = isFull
    ? '<button type="button" class="btn btn-ghost btn-sm" disabled>Lớp đã đủ 17 HV</button>'
    : conflict
      ? '<button type="button" class="btn btn-white btn-sm" onclick="' + opts.onSelect(c.id) + '" style="color:var(--danger);border-color:var(--danger-border);">Trùng lịch · Xem chi tiết</button>'
      : '<button type="button" class="btn btn-primary btn-sm" onclick="' + opts.onSelect(c.id) + '">' + esc(opts.ctaLabel) + '</button>';

  return (
    '<div class="rt-cls-card' + (isBlocked ? ' is-blocked' : '') + '">' +
      '<div>' +
        '<div class="rt-cls-top">' +
          '<span class="kn-code-id" title="' + esc(c.id) + '">' + esc(c.id) + '</span>' +
          rtCapacityShortChip(c) +
        '</div>' +
        '<h3 class="rt-cls-name">' + esc(c.name) + '</h3>' +
        '<div class="rt-cls-meta">' +
          '<div class="rt-cls-meta-row">' + ic("clock", "ic-sm") + '<span>Thứ <b>' + esc(c.schedule) + '</b> · <b>' + esc(c.timeSlot) + '</b></span></div>' +
          '<div class="rt-cls-meta-row">' + ic("calendar", "ic-sm") + '<span>Khai giảng <b>' + clsFormatVN(c.startDate) + '</b> · ' + esc(c.room) + '</span></div>' +
        '</div>' +
        '<div class="rt-cap-bar-wrap">' +
          '<div class="rt-cap-bar-head"><span>Sĩ số lớp</span><span>' + capText + '</span></div>' +
          '<div class="rt-cap-bar-track"><div class="rt-cap-bar-fill ' + barCls + '" style="width:' + pct + '%;"></div></div>' +
        '</div>' +
        (conflict ? '<div class="rt-cls-warn">' + ic("alert", "ic-sm") + '<span>Trùng lịch với lớp <b>' + esc(conflict.name) + '</b></span></div>' : '') +
      '</div>' +
      '<div class="rt-cls-footer">' + btnHtml + '</div>' +
    '</div>'
  );
}

function rtSortClassesForStudent(u, list) {
  return (list || []).slice().sort(function (a, b) {
    var aFull = clsActiveStudentCount(a) >= 17 ? 2 : (clsCheckStudentScheduleConflict(u.id, a) ? 1 : 0);
    var bFull = clsActiveStudentCount(b) >= 17 ? 2 : (clsCheckStudentScheduleConflict(u.id, b) ? 1 : 0);
    if (aFull !== bFull) return aFull - bFull;
    return String(a.startDate || "").localeCompare(String(b.startDate || ""));
  });
}

function renderStudentRetakeHub(u) {
  var tab = UI.retake.hvTab || "register";
  var myEnts = (DB.retakeEntitlements || []).filter(function (e) { return e.studentId === u.id; });
  var regWin = rtGetActiveWindow("register");
  var trfWin = rtGetActiveWindow("transfer");
  var canWin = rtGetActiveWindow("cancel");

  var activeWin = tab === "register" ? regWin : tab === "transfer" ? trfWin : canWin;
  var winBanner = activeWin
    ? '<div class="rt-win-strip ok">' + ic("calendar", "ic-sm") + '<div><b>' + esc(CLS_WINDOW_TYPE_LABEL[activeWin.type]) + ' đang mở:</b> ' + clsFormatVN(activeWin.startDate) + ' – ' + clsFormatVN(activeWin.endDate) + ' (' + esc(activeWin.id) + '). ' + esc(activeWin.note || "") + '</div></div>'
    : '<div class="rt-win-strip warn">' + ic("lock", "ic-sm") + '<div>Hiện chưa có đợt <b>' + esc(CLS_WINDOW_TYPE_LABEL[tab]) + '</b> đang diễn ra. Bạn chỉ có thể xem thông tin cho đến khi Giáo vụ trưởng mở đợt mới.</div></div>';

  var bodyHtml = "";

  if (tab === "register") {
    var selectedEnt = UI.retake.selectedEntId ? myEnts.find(function (e) { return e.id === UI.retake.selectedEntId; }) : null;
    if (selectedEnt) {
      var eligClasses = rtSortClassesForStudent(u, rtGetEligibleClassesForLevel(selectedEnt.levelCode));
      bodyHtml =
        '<div class="rt-context-bar">' +
          '<div>' +
            '<div class="mb-4"><button type="button" class="btn-link" onclick="UI.retake.selectedEntId=null;render()">' + ic("arrowLeft", "ic-sm") + ' Quay lại danh sách khóa học lại</button></div>' +
            '<h3 class="rt-context-title">Chọn lớp học lại: ' + esc(selectedEnt.courseName) + ' (' + esc(selectedEnt.levelCode) + ')</h3>' +
            '<div class="rt-context-sub">Hạn bảo lưu quyền học lại: <b>' + clsFormatVN(selectedEnt.reserveUntil) + '</b> · Hiển thị các lớp cùng trình độ ở trạng thái Chờ khai giảng (' + eligClasses.length + ' lớp).</div>' +
          '</div>' +
          '<button type="button" class="btn btn-white btn-sm" onclick="rtHvKeepWaiting(\'' + esc(selectedEnt.id) + '\')">Chưa chọn được ca · Chờ mở lớp</button>' +
        '</div>' +
        (eligClasses.length
          ? '<div class="rt-cls-grid">' +
              eligClasses.map(function (c) {
                return rtRenderClassOptionCard(u, c, {
                  ctaLabel: "Xác nhận đăng ký lớp",
                  onSelect: function (cid) { return "rtHvRegisterClass('" + esc(selectedEnt.id) + "','" + esc(cid) + "')"; }
                });
              }).join("") +
            '</div>'
          : '<div class="card"><div class="empty-state">Hiện chưa có lớp học cùng trình độ phù hợp. Bạn sẽ giữ trạng thái <b>Đang chờ đăng ký lịch</b> trong hạn bảo lưu.<div class="mt-12"><button type="button" class="btn btn-primary btn-sm" onclick="rtHvKeepWaiting(\'' + esc(selectedEnt.id) + '\')">Xác nhận chờ mở lớp mới</button></div></div></div>');
    } else {
      bodyHtml =
        '<div class="card-table-shell">' +
          '<div class="card-table-head"><h3 class="card-title" style="margin:0;">Các khóa học được hưởng quyền học lại miễn phí</h3></div>' +
          '<div class="table-wrap"><table class="data-table compact"><thead><tr><th>Khóa học</th><th>Điều kiện &amp; Lý do</th><th>Hạn bảo lưu (3 tháng)</th><th>Trạng thái</th><th style="text-align:right;">Thao tác</th></tr></thead><tbody>' +
            myEnts.map(function (e) {
              var regCls = e.registeredClassId ? getClass(e.registeredClassId) : null;
              var stChip = e.status === "waiting_register"
                ? '<span class="chip chip-warn">Đang chờ đăng ký lịch</span>'
                : e.status === "registered"
                  ? '<span class="chip chip-ok">Đã đăng ký: ' + esc(regCls ? regCls.name : e.registeredClassId) + '</span>'
                  : '<span class="chip chip-muted">Đã hoàn thành</span>';
              return (
                '<tr>' +
                  '<td><b>' + esc(e.courseName) + '</b><div class="text-muted" style="font-size:11.5px;">Trình độ ' + esc(e.levelCode) + '</div></td>' +
                  '<td class="text-sm">' + esc(e.reason) + '</td>' +
                  '<td class="text-sm"><b>' + clsFormatVN(e.reserveUntil) + '</b></td>' +
                  '<td>' + stChip + '</td>' +
                  '<td style="text-align:right;">' +
                    (e.status === "waiting_register"
                      ? '<button type="button" class="btn btn-primary btn-sm" ' + (!regWin ? 'disabled' : '') + ' onclick="UI.retake.selectedEntId=\'' + esc(e.id) + '\';render()">Chọn lớp học lại</button>'
                      : '<span class="text-muted text-sm">—</span>') +
                  '</td>' +
                '</tr>'
              );
            }).join("") +
          '</tbody></table></div>' +
        '</div>';
    }
  } else if (tab === "transfer") {
    var trfEnt = UI.retake.selectedEntId ? myEnts.find(function (e) { return e.id === UI.retake.selectedEntId; }) : null;
    if (trfEnt) {
      var curCls = getClass(trfEnt.registeredClassId);
      var altClasses = rtSortClassesForStudent(u, rtGetEligibleClassesForLevel(trfEnt.levelCode, trfEnt.registeredClassId));
      bodyHtml =
        '<div class="rt-context-bar">' +
          '<div>' +
            '<div class="mb-4"><button type="button" class="btn-link" onclick="UI.retake.selectedEntId=null;render()">' + ic("arrowLeft", "ic-sm") + ' Quay lại danh sách khóa học lại</button></div>' +
            '<h3 class="rt-context-title">Chuyển lớp học lại · Hiện tại: ' + esc(curCls ? curCls.name : "—") + '</h3>' +
            '<div class="rt-context-sub">Lớp hiện tại: <b>' + esc(curCls ? curCls.id : "") + '</b> · Thứ ' + esc(curCls ? curCls.schedule : "") + ' (' + esc(curCls ? curCls.timeSlot : "") + ') · Khai giảng ' + clsFormatVN(curCls ? curCls.startDate : "") + ' · Chọn lớp mới cùng trình độ <b>' + esc(trfEnt.levelCode) + '</b> (&lt; 17 HV).</div>' +
          '</div>' +
        '</div>' +
        (altClasses.length
          ? '<div class="rt-cls-grid">' +
              altClasses.map(function (c) {
                return rtRenderClassOptionCard(u, c, {
                  ctaLabel: "Chuyển sang lớp này",
                  onSelect: function (cid) { return "rtHvTransferClass('" + esc(trfEnt.id) + "','" + esc(cid) + "')"; }
                });
              }).join("") +
            '</div>'
          : '<div class="card"><div class="empty-state">Hiện không có lớp nào khác cùng trình độ để chuyển. Hệ thống giữ nguyên lớp học cũ của bạn.</div></div>');
    } else {
      bodyHtml =
        '<div class="card-table-shell">' +
          '<div class="card-table-head"><h3 class="card-title" style="margin:0;">Chuyển lớp học lại (chỉ thao tác với khóa đã đăng ký)</h3></div>' +
          '<div class="table-wrap"><table class="data-table compact"><thead><tr><th>Khóa học</th><th>Lớp đã đăng ký</th><th>Hạn bảo lưu</th><th>Quyền thao tác</th><th style="text-align:right;">Thao tác</th></tr></thead><tbody>' +
            myEnts.map(function (e) {
              var regCls = e.registeredClassId ? getClass(e.registeredClassId) : null;
              var canTrf = e.status === "registered" && regCls && clsGetStatus(regCls) === "waiting" && !!trfWin;
              return (
                '<tr>' +
                  '<td><b>' + esc(e.courseName) + '</b> (' + esc(e.levelCode) + ')</td>' +
                  '<td class="text-sm">' + (regCls ? ('<b>' + esc(regCls.name) + '</b><div class="text-muted" style="font-size:11.5px;">' + esc(regCls.schedule) + ' · ' + esc(regCls.timeSlot) + ' · KG ' + clsFormatVN(regCls.startDate) + '</div>') : '<span class="text-muted">Chưa đăng ký lớp</span>') + '</td>' +
                  '<td class="text-sm">' + clsFormatVN(e.reserveUntil) + '</td>' +
                  '<td>' + (e.status === "registered" ? '<span class="chip chip-ok">Có thể chuyển lớp</span>' : '<span class="chip chip-muted">Chỉ xem (chưa ĐK lớp)</span>') + '</td>' +
                  '<td style="text-align:right;">' +
                    (canTrf
                      ? '<button type="button" class="btn btn-primary btn-sm" onclick="UI.retake.selectedEntId=\'' + esc(e.id) + '\';render()">Xem &amp; Chuyển lớp</button>'
                      : '<button type="button" class="btn btn-ghost btn-sm" disabled>Không khả dụng</button>') +
                  '</td>' +
                '</tr>'
              );
            }).join("") +
          '</tbody></table></div>' +
        '</div>';
    }
  } else {
    // 2.6 Quản lý & Hủy lớp học lại
    var regHistory = myEnts.filter(function (e) { return e.registeredClassId; });
    bodyHtml =
      '<div class="card-table-shell">' +
        '<div class="card-table-head"><h3 class="card-title" style="margin:0;">Lịch sử đăng ký lớp học lại &amp; Hủy lớp</h3></div>' +
        (regHistory.length
          ? '<div class="table-wrap"><table class="data-table compact"><thead><tr><th>Khóa học &amp; Lớp</th><th>Lịch học &amp; Khai giảng</th><th>Nhóm trạng thái</th><th>Lượt hủy còn lại (theo khóa level)</th><th style="text-align:right;">Thao tác</th></tr></thead><tbody>' +
              regHistory.map(function (e) {
                var c = getClass(e.registeredClassId);
                var st = c ? clsGetStatus(c) : "ended";
                var grpChip = st === "waiting"
                  ? '<span class="chip chip-info">Sắp khai giảng</span>'
                  : st === "active"
                    ? '<span class="chip chip-ok">Đang học</span>'
                    : '<span class="chip chip-muted">Đã học</span>';
                var lvlStats = rtGetLevelCancelStats(u.id, e.levelCode);
                return (
                  '<tr>' +
                    '<td><b>' + esc(c ? c.name : e.registeredClassId) + '</b><div class="text-muted" style="font-size:11.5px;">' + esc(e.courseName) + ' (' + esc(e.levelCode) + ') · Hạn bảo lưu: ' + clsFormatVN(e.reserveUntil) + '</div></td>' +
                    '<td class="text-sm">' + (c ? ('Thứ ' + esc(c.schedule) + ' · ' + esc(c.timeSlot) + '<div class="text-muted" style="font-size:11.5px;">Khai giảng: ' + clsFormatVN(c.startDate) + '</div>') : '—') + '</td>' +
                    '<td>' + grpChip + '</td>' +
                    '<td><b>' + lvlStats.remain + ' / ' + lvlStats.max + ' lần</b><div class="text-muted" style="font-size:11.5px;">Khóa ' + esc(e.levelCode) + '</div></td>' +
                    '<td style="text-align:right;">' +
                      (st === "waiting"
                        ? '<button type="button" class="btn btn-danger btn-sm" onclick="rtHvOpenCancelModal(\'' + esc(e.id) + '\')">Hủy đăng ký lớp</button>'
                        : '<span class="text-muted text-sm">Không thể hủy</span>') +
                    '</td>' +
                  '</tr>'
                );
              }).join("") +
            '</tbody></table></div>'
          : '<div class="empty-state">Bạn chưa có lịch sử đăng ký lớp học lại nào.</div>') +
      '</div>';
  }

  return (
    '<div class="kicker">CAM KẾT ĐẦU RA / ĐĂNG KÝ HỌC LẠI</div>' +
    '<div class="page-header">' +
      '<div><h1>Đăng ký, Chuyển &amp; Hủy lớp học lại</h1><p>Quản lý quyền học lại miễn phí trong thời hạn bảo lưu 3 tháng dành cho học viên đủ điều kiện cam kết.</p></div>' +
    '</div>' +
    '<div class="kn-pill-tabs mb-16">' +
      '<button type="button" class="kn-pill-tab ' + (tab === "register" ? "active" : "") + '" onclick="rtHvSelectTab(\'register\')">Đăng ký học lại</button>' +
      '<button type="button" class="kn-pill-tab ' + (tab === "transfer" ? "active" : "") + '" onclick="rtHvSelectTab(\'transfer\')">Chuyển lớp</button>' +
      '<button type="button" class="kn-pill-tab ' + (tab === "cancel" ? "active" : "") + '" onclick="rtHvSelectTab(\'cancel\')">Quản lý &amp; Hủy lớp</button>' +
    '</div>' +
    winBanner +
    bodyHtml
  );
}

/* ==================== 2.9 Tạo & Quản lý Đợt Đăng ký / Chuyển lớp / Hủy lớp (GVT) ==================== */
function rtGvtOpenCreate() {
  clsInitState();
  UI.retake.gvtMode = "create";
  UI.retake.windowDraft = {
    type: "register",
    startDate: "2026-12-10",
    endDate: "2026-12-13",
    note: "",
    errors: {}
  };
  render();
}

function rtGvtSyncWindowDraft(autoEnd) {
  var d = UI.retake.windowDraft;
  if (!d) return;
  if ($("rw-type")) d.type = $("rw-type").value;
  if ($("rw-start")) d.startDate = $("rw-start").value;
  if (autoEnd && d.startDate) {
    var durDays = CLS_WINDOW_DURATION[d.type] || 3;
    d.endDate = clsAddDays(d.startDate, durDays);
  }
  if ($("rw-note")) d.note = $("rw-note").value;
}

function rtGvtValidateAndPreview(e) {
  if (e) e.preventDefault();
  rtGvtSyncWindowDraft(true);
  var d = UI.retake.windowDraft;
  var errs = {};

  if (!d.type) errs.type = "Vui lòng chọn loại đợt";
  if (!d.startDate) errs.startDate = "Vui lòng chọn ngày bắt đầu";
  else if (d.startDate < clsTodayStr()) errs.startDate = "Ngày bắt đầu không được nhỏ hơn ngày hiện tại";

  if (!errs.startDate) {
    var overlap = (DB.retakeWindows || []).find(function (w) {
      return w.type === d.type && !(d.endDate < w.startDate || d.startDate > w.endDate);
    });
    if (overlap) {
      errs.startDate = "Thời gian trùng với đợt cùng loại " + overlap.id + " (" + clsFormatVN(overlap.startDate) + " – " + clsFormatVN(overlap.endDate) + ")";
    }
  }

  d.errors = errs;
  if (Object.keys(errs).length > 0) {
    render();
    return;
  }

  UI.retake.gvtMode = "preview";
  render();
}

function rtGvtConfirmCreateWindow() {
  var d = UI.retake.windowDraft;
  if (!d) return;
  var actor = currentUser();
  var prefix = d.type === "register" ? "DOT-DK-" : d.type === "transfer" ? "DOT-CL-" : "DOT-HL-";
  var seq = DB.nextWindowSeq || 3;
  DB.nextWindowSeq = seq + 1;
  var winId = prefix + String(seq).padStart(3, "0");

  var students = rtGetEligibleStudentsForWindowType(d.type);
  var deliveries = students.map(function (stu) {
    var under16 = clsCalcAge(stu.dob) < 16;
    return {
      studentId: stu.id,
      name: stu.name,
      email: stu.email,
      parentEmail: under16 ? (stu.parentEmail || "") : "",
      status: "not_sent",
      attempts: 0,
      error: "",
      sentAt: null
    };
  });

  var newWin = {
    id: winId,
    type: d.type,
    startDate: d.startDate,
    endDate: d.endDate,
    note: (d.note || "").trim(),
    createdBy: actor.id,
    createdAt: Date.now(),
    notifiedInApp: false,
    deliveries: deliveries
  };

  DB.retakeWindows.unshift(newWin);
  // Thông báo cho các Giáo vụ phụ trách
  (DB.users || []).filter(function (x) { return x.role === "gvu" && x.status !== "deleted"; }).forEach(function (gvu) {
    pushNotification(
      gvu.id,
      "Đợt " + CLS_WINDOW_TYPE_LABEL[d.type] + " mới – " + winId,
      "Giáo vụ trưởng vừa khởi tạo đợt " + CLS_WINDOW_TYPE_LABEL[d.type] + " (" + clsFormatVN(d.startDate) + " – " + clsFormatVN(d.endDate) + ") với " + deliveries.length + " học viên đủ điều kiện.",
      "info"
    );
  });

  saveDB(DB);
  UI.retake.gvtMode = "notify";
  UI.retake.selectedWindowId = winId;
  UI.retake.selectedFailedIds = {};
  deliveries.forEach(function (it) { UI.retake.selectedFailedIds[it.studentId] = true; });
  toast("Đã tạo đợt " + winId + " thành công và thông báo tới Giáo vụ & CSKH. Bạn có thể gửi Email và Thông báo tới học viên đủ điều kiện.");
  render();
}

function rtGvtSelectAll(winId, checked) {
  var w = (DB.retakeWindows || []).find(function (x) { return x.id === winId; });
  if (!w) return;
  UI.retake.selectedFailedIds = {};
  if (checked) {
    (w.deliveries || []).forEach(function (it) { UI.retake.selectedFailedIds[it.studentId] = true; });
  }
  render();
}

function rtGvtSelectPendingOrFailed(winId) {
  var w = (DB.retakeWindows || []).find(function (x) { return x.id === winId; });
  if (!w) return;
  UI.retake.selectedFailedIds = {};
  var n = 0;
  (w.deliveries || []).forEach(function (it) {
    if (it.status !== "sent") {
      UI.retake.selectedFailedIds[it.studentId] = true;
      n++;
    }
  });
  if (!n) toast("Tất cả học viên trong đợt này đã gửi Email thành công.");
  render();
}

function rtGvtSendBulkEmails(winId, retryOnly) {
  var w = (DB.retakeWindows || []).find(function (x) { return x.id === winId; });
  if (!w) return;
  var sel = UI.retake.selectedFailedIds || {};
  var count = 0;
  w.deliveries.forEach(function (item) {
    var picked = !!sel[item.studentId];
    if (picked && (!retryOnly || item.status !== "sent")) {
      item.status = "sent";
      item.attempts = (item.attempts || 0) + 1;
      item.error = "";
      item.sentAt = Date.now();
      count++;
    }
  });
  if (!count) {
    toast("Vui lòng tích chọn ít nhất 1 học viên để gửi Email.", "error");
    return;
  }
  UI.retake.selectedFailedIds = {};
  saveDB(DB);
  toast("Đã gửi Email thông báo đợt " + w.id + " tới " + count + " học viên đã chọn (gửi kèm phụ huynh với học viên dưới 16 tuổi).");
  render();
}

function rtGvtSendInAppNotices(winId) {
  var w = (DB.retakeWindows || []).find(function (x) { return x.id === winId; });
  if (!w) return;
  w.deliveries.forEach(function (item) {
    pushNotification(
      item.studentId,
      "Thông báo đợt " + CLS_WINDOW_TYPE_LABEL[w.type] + " (" + w.id + ")",
      "Thời gian mở đợt: " + clsFormatVN(w.startDate) + " – " + clsFormatVN(w.endDate) + ". Vui lòng truy cập mục Đăng ký học lại để thực hiện thao tác theo hướng dẫn.",
      "info"
    );
  });
  w.notifiedInApp = true;
  saveDB(DB);
  toast("Đã gửi thông báo trong hệ thống tới " + w.deliveries.length + " học viên đủ điều kiện.");
  render();
}

function rtGvtExportFailedSheet(winId) {
  var w = (DB.retakeWindows || []).find(function (x) { return x.id === winId; });
  if (!w) return;
  var sel = UI.retake.selectedFailedIds || {};
  var rows = (w.deliveries || []).filter(function (x) { return !!sel[x.studentId]; });
  if (!rows.length) {
    toast("Vui lòng tích chọn ít nhất 1 học viên để tải danh sách báo CSKH.", "error");
    return;
  }
  var csv = "\uFEFFMaHV,HoTen,Email,EmailPhuHuynh,TrangThai,Loi\n" + rows.map(function (f) {
    var stTxt = f.status === "sent" ? "Da gui" : f.status === "failed" ? "Gui that bai" : "Chua gui";
    return [f.studentId, f.name, f.email, f.parentEmail || "", stTxt, f.error || ""].map(function (v) {
      return '"' + String(v).replace(/"/g, '""') + '"';
    }).join(",");
  }).join("\n");
  try {
    var blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "DS_BaoCSKH_" + w.id + ".csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } catch (err) {}
  toast("Đã tải xuống danh sách " + rows.length + " học viên (định dạng Google Sheet / CSV) để chuyển CSKH liên hệ trực tiếp.");
}

function renderStaffRetakeWindowsHub(u) {
  var isGvt = u.role === "gvt";
  var mode = UI.retake.gvtMode || "list";

  if (isGvt && mode === "create") {
    var d = UI.retake.windowDraft || { type: "register", startDate: "2026-12-10", endDate: "2026-12-13", note: "", errors: {} };
    var durDays = CLS_WINDOW_DURATION[d.type] || 3;
    var errs = d.errors || {};
    return (
      '<div class="mb-12"><button type="button" class="btn-link" onclick="UI.retake.gvtMode=\'list\';render()">' + ic("arrowLeft", "ic-sm") + ' Quay lại danh sách đợt</button></div>' +
      '<div class="kicker">QUẢN LÝ ĐĂNG KÝ HỌC / TẠO ĐỢT MỚI</div>' +
      '<div class="page-header"><div><h1>Tạo đợt mới</h1><p>Thiết lập đợt Đăng ký học lại (3 ngày), Chuyển lớp (2 ngày) hoặc Hủy lớp (2 ngày) theo chính sách trung tâm.</p></div></div>' +
      '<form class="card usr-edit-form" style="max-width:660px;" onsubmit="rtGvtValidateAndPreview(event)" novalidate>' +
        '<div class="kn-form-row-2">' +
          '<div>' +
            '<label class="field-label" for="rw-type" style="margin-top:0;">Loại đợt <span style="color:var(--danger)">*</span></label>' +
            '<select id="rw-type" class="input" onchange="rtGvtSyncWindowDraft(true);render()">' +
              '<option value="register"' + (d.type === "register" ? " selected" : "") + '>Đăng ký học lại (3 ngày)</option>' +
              '<option value="transfer"' + (d.type === "transfer" ? " selected" : "") + '>Chuyển lớp (2 ngày)</option>' +
              '<option value="cancel"' + (d.type === "cancel" ? " selected" : "") + '>Hủy lớp (2 ngày)</option>' +
            '</select>' +
          '</div>' +
          '<div>' +
            '<label class="field-label" for="rw-start" style="margin-top:0;">Ngày bắt đầu <span style="color:var(--danger)">*</span></label>' +
            '<input id="rw-start" class="input' + (errs.startDate ? ' is-error' : '') + '" type="date" value="' + esc(d.startDate) + '" onchange="rtGvtSyncWindowDraft(true);render()">' +
            clsRenderFieldErr(errs.startDate) +
          '</div>' +
        '</div>' +
        '<div class="kn-form-row-2 mt-12">' +
          '<div>' +
            '<label class="field-label" style="margin-top:0;">Ngày kết thúc (tự động +' + durDays + ' ngày)</label>' +
            '<input class="input" type="date" value="' + esc(d.endDate) + '" disabled>' +
          '</div>' +
          '<div>' +
            '<label class="field-label" style="margin-top:0;">Trạng thái dự kiến</label>' +
            '<input class="input" value="' + (d.startDate > clsTodayStr() ? "Chờ mở" : "Đang diễn ra") + '" disabled>' +
          '</div>' +
        '</div>' +
        '<div class="mt-12">' +
          '<label class="field-label" for="rw-note" style="margin-top:0;">Ghi chú (nếu có)</label>' +
          '<textarea id="rw-note" class="input" rows="2" placeholder="Ghi chú nội dung đợt hoặc hướng dẫn học viên..." oninput="rtGvtSyncWindowDraft(false)">' + esc(d.note) + '</textarea>' +
        '</div>' +
        '<div class="flex justify-end gap-8 mt-16" style="padding-top:12px;border-top:1px solid var(--border);">' +
          '<button type="button" class="btn btn-ghost" onclick="UI.retake.gvtMode=\'list\';render()">Hủy</button>' +
          '<button type="submit" class="btn btn-primary">Tiếp tục xem trước ' + ic("arrowRight", "ic-sm") + '</button>' +
        '</div>' +
      '</form>'
    );
  }

  if (isGvt && mode === "preview") {
    var pd = UI.retake.windowDraft;
    var applicableClasses = (DB.classes || []).filter(function (c) {
      return clsGetStatus(c) === "waiting" && clsActiveStudentCount(c) < 17;
    });
    var eligStudents = rtGetEligibleStudentsForWindowType(pd.type);

    return (
      '<div class="mb-12"><button type="button" class="btn-link" onclick="UI.retake.gvtMode=\'create\';render()">' + ic("arrowLeft", "ic-sm") + ' Quay lại chỉnh sửa</button></div>' +
      '<div class="kicker">QUẢN LÝ ĐĂNG KÝ HỌC / XEM TRƯỚC ĐỢT MỚI</div>' +
      '<div class="page-header"><div><h1>Xem trước thông tin đợt mới</h1><p>Kiểm tra số lớp phù hợp và danh sách học viên đủ điều kiện nhận thông báo trước khi xác nhận khởi tạo.</p></div></div>' +
      '<div class="card" style="max-width:720px;">' +
        '<div class="kn-summary-box mb-16">' +
          '<div class="kn-summary-row"><span>Loại đợt</span><b>' + esc(CLS_WINDOW_TYPE_LABEL[pd.type]) + '</b></div>' +
          '<div class="kn-summary-row"><span>Thời gian mở – đóng</span><b>' + clsFormatVN(pd.startDate) + ' → ' + clsFormatVN(pd.endDate) + ' (' + (CLS_WINDOW_DURATION[pd.type] || 3) + ' ngày)</b></div>' +
          '<div class="kn-summary-row"><span>Số lớp đang áp dụng được (Chờ khai giảng, &lt;17 HV)</span><b>' + applicableClasses.length + ' lớp</b></div>' +
          '<div class="kn-summary-row"><span>Số học viên đủ điều kiện nhận thông báo</span><b style="color:var(--primary);">' + eligStudents.length + ' học viên</b></div>' +
          (pd.note ? '<div class="kn-summary-row"><span>Ghi chú</span><span>' + esc(pd.note) + '</span></div>' : '') +
        '</div>' +
        (!applicableClasses.length
          ? '<div class="alert alert-warn mb-16">' + ic("alert") + '<div><b>Cảnh báo:</b> Hiện chưa có lớp học Chờ khai giảng dưới 17 học viên phù hợp, nhưng bạn vẫn có thể xác nhận tạo đợt trước.</div></div>'
          : '') +
        '<div class="text-sm mb-8"><b>Danh sách học viên đủ điều kiện nhận thông báo (' + eligStudents.length + '):</b></div>' +
        (eligStudents.length
          ? '<div class="usr-block-cls-list" style="max-height:190px;">' +
              eligStudents.map(function (st) {
                var u16 = clsCalcAge(st.dob) < 16;
                return '<div class="usr-block-cls-item"><div class="usr-block-cls-main"><div class="usr-block-cls-title">' + esc(st.name) + ' (' + esc(st.id) + ')</div><div class="usr-block-cls-meta">' + esc(st.email) + (u16 && st.parentEmail ? ' · Gửi kèm PH: ' + esc(st.parentEmail) : '') + '</div></div>' + (u16 ? '<span class="chip chip-warn">Dưới 16t</span>' : '<span class="chip chip-ok">Đủ 16t</span>') + '</div>';
              }).join("") +
            '</div>'
          : '<div class="text-muted text-sm">Chưa có học viên nào thuộc diện nhận thông báo tại thời điểm này.</div>') +
        '<div class="flex justify-end gap-8 mt-16" style="padding-top:12px;border-top:1px solid var(--border);">' +
          '<button type="button" class="btn btn-ghost" onclick="UI.retake.gvtMode=\'list\';render()">Hủy</button>' +
          '<button type="button" class="btn btn-white" onclick="UI.retake.gvtMode=\'create\';render()">Chỉnh sửa</button>' +
          '<button type="button" class="btn btn-primary" onclick="rtGvtConfirmCreateWindow()">' + ic("check", "ic-sm") + ' Xác nhận tạo đợt</button>' +
        '</div>' +
      '</div>'
    );
  }

  if (mode === "notify" && UI.retake.selectedWindowId) {
    var w = (DB.retakeWindows || []).find(function (x) { return x.id === UI.retake.selectedWindowId; });
    if (!w) { UI.retake.gvtMode = "list"; return renderStaffRetakeWindowsHub(u); }
    var deliveries = w.deliveries || [];
    var failedItems = deliveries.filter(function (x) { return x.status === "failed"; });
    var pendingOrFailCount = deliveries.filter(function (x) { return x.status !== "sent"; }).length;
    var sentCount = deliveries.filter(function (x) { return x.status === "sent"; }).length;
    var selF = UI.retake.selectedFailedIds || {};
    var selectedCount = deliveries.filter(function (x) { return !!selF[x.studentId]; }).length;
    var allChecked = deliveries.length > 0 && selectedCount === deliveries.length;

    return (
      '<div class="mb-12"><button type="button" class="btn-link" onclick="UI.retake.gvtMode=\'list\';render()">' + ic("arrowLeft", "ic-sm") + ' Quay lại danh sách đợt</button></div>' +
      '<div class="kicker">QUẢN LÝ ĐĂNG KÝ HỌC / GỬI THÔNG BÁO ĐỢT</div>' +
      '<div class="page-header">' +
        '<div><div class="flex items-center gap-8 wrap"><h1>' + esc(CLS_WINDOW_TYPE_LABEL[w.type]) + ' · ' + esc(w.id) + '</h1>' + rtWindowStatusChip(w) + '</div><p>Thời gian mở – đóng: <b>' + clsFormatVN(w.startDate) + ' → ' + clsFormatVN(w.endDate) + '</b> · Thành công: <b>' + sentCount + '/' + deliveries.length + '</b> · Thất bại: <b style="color:var(--danger);">' + failedItems.length + '</b></p></div>' +
        (isGvt
          ? '<div class="flex items-center gap-8 wrap">' +
              '<button type="button" class="btn btn-white" onclick="rtGvtSendInAppNotices(\'' + esc(w.id) + '\')">' + ic("bell", "ic-sm") + ' Gửi thông báo hệ thống</button>' +
            '</div>'
          : '') +
      '</div>' +
      '<div class="card-table-shell">' +
        '<div class="card-table-head" style="flex-wrap:wrap;gap:10px;">' +
          '<div class="flex items-center gap-8 wrap">' +
            '<h3 class="card-title" style="margin:0;">Kết quả gửi Email &amp; Thông báo (' + deliveries.length + ' học viên)</h3>' +
            (w.notifiedInApp ? '<span class="chip chip-ok">Đã gửi thông báo hệ thống</span>' : '<span class="chip chip-muted">Chưa gửi thông báo hệ thống</span>') +
          '</div>' +
          (isGvt
            ? '<div class="flex items-center gap-8 wrap">' +
                '<button type="button" class="btn btn-primary btn-sm" ' + (selectedCount ? '' : 'disabled') + ' onclick="rtGvtSendBulkEmails(\'' + esc(w.id) + '\',false)">' + ic("send", "ic-sm") + ' Gửi Email đã chọn (' + selectedCount + ')</button>' +
                '<button type="button" class="btn btn-white btn-sm" ' + (pendingOrFailCount ? '' : 'disabled') + ' onclick="rtGvtSelectPendingOrFailed(\'' + esc(w.id) + '\')">Chọn chưa gửi / lỗi (' + pendingOrFailCount + ')</button>' +
                '<button type="button" class="btn btn-soft btn-sm" ' + (selectedCount ? '' : 'disabled') + ' onclick="rtGvtExportFailedSheet(\'' + esc(w.id) + '\')">' + ic("download", "ic-sm") + ' Tải DS báo CSKH (' + selectedCount + ' đã chọn)</button>' +
              '</div>'
            : '') +
        '</div>' +
        (deliveries.length
          ? '<div class="table-wrap"><table class="data-table compact"><thead><tr>' +
              '<th style="width:36px;"><input type="checkbox" ' + (allChecked ? 'checked' : '') + ' onchange="rtGvtSelectAll(\'' + esc(w.id) + '\', this.checked)"></th>' +
              '<th>Mã HV</th><th>Họ và tên</th><th>Email nhận (kèm PH nếu &lt;16t)</th><th>Trạng thái gửi Email</th><th>Lần gửi</th></tr></thead><tbody>' +
              deliveries.map(function (it) {
                var isFail = it.status === "failed";
                return (
                  '<tr class="' + (isFail ? "cls-row-err" : "") + '">' +
                    '<td><input type="checkbox" ' + (selF[it.studentId] ? "checked" : "") + ' onchange="UI.retake.selectedFailedIds[\'' + esc(it.studentId) + '\']=this.checked;render()"></td>' +
                    '<td><span class="kn-code-id">' + esc(it.studentId) + '</span></td>' +
                    '<td><b>' + esc(it.name) + '</b></td>' +
                    '<td class="text-sm"><div>' + esc(it.email) + '</div>' + (it.parentEmail ? '<div class="text-muted" style="font-size:11.5px;">Kèm PH: ' + esc(it.parentEmail) + '</div>' : '') + '</td>' +
                    '<td>' + (it.status === "sent" ? '<span class="chip chip-ok">Thành công</span>' : it.status === "failed" ? '<span class="chip chip-er">Thất bại</span><div style="font-size:11px;color:var(--danger);margin-top:2px;">' + esc(it.error || "") + '</div>' : '<span class="chip chip-muted">Chưa gửi</span>') + '</td>' +
                    '<td class="text-sm">' + (it.attempts || 0) + ' lần</td>' +
                  '</tr>'
                );
              }).join("") +
            '</tbody></table></div>'
          : '<div class="empty-state">Chưa có học viên đủ điều kiện trong đợt này.</div>') +
      '</div>'
    );
  }

  // Default: List of Retake Windows
  var winOrder = { active: 0, upcoming: 1, ended: 2 };
  var windows = (DB.retakeWindows || []).slice().sort(function (a, b) {
    return (winOrder[rtWindowStatus(a)] || 0) - (winOrder[rtWindowStatus(b)] || 0);
  });
  return (
    '<div class="kicker">QUẢN LÝ ĐÀO TẠO / QUẢN LÝ ĐĂNG KÝ HỌC</div>' +
    '<div class="page-header">' +
      '<div><h1>Quản lý đợt Đăng ký / Chuyển lớp / Hủy lớp</h1><p>Khởi tạo đợt mở cổng theo từng nghiệp vụ, tự động lọc học viên đủ điều kiện và theo dõi trạng thái gửi email thông báo.</p></div>' +
      (isGvt ? '<button type="button" class="btn btn-primary btn-lg" onclick="rtGvtOpenCreate()">' + ic("plus", "ic-sm") + ' Tạo đợt mới</button>' : '') +
    '</div>' +
    '<div class="card-table-shell">' +
      '<div class="card-table-head"><h3 class="card-title" style="margin:0;">Danh sách các đợt đã tạo (' + windows.length + ')</h3></div>' +
      '<div class="table-wrap"><table class="data-table compact"><thead><tr><th>Mã đợt</th><th>Loại đợt</th><th>Thời gian mở – đóng</th><th>Trạng thái</th><th>Gửi Email</th><th style="text-align:right;">Thao tác</th></tr></thead><tbody>' +
        windows.map(function (w) {
          var sent = (w.deliveries || []).filter(function (x) { return x.status === "sent"; }).length;
          var fail = (w.deliveries || []).filter(function (x) { return x.status === "failed"; }).length;
          return (
            '<tr style="cursor:pointer;" onclick="UI.retake.gvtMode=\'notify\';UI.retake.selectedWindowId=\'' + esc(w.id) + '\';render()">' +
              '<td><span class="kn-code-id">' + esc(w.id) + '</span></td>' +
              '<td><b>' + esc(CLS_WINDOW_TYPE_LABEL[w.type]) + '</b><div class="text-muted" style="font-size:11.5px;">' + esc(w.note || "—") + '</div></td>' +
              '<td class="text-sm">' + clsFormatVN(w.startDate) + ' → ' + clsFormatVN(w.endDate) + '</td>' +
              '<td>' + rtWindowStatusChip(w) + '</td>' +
              '<td class="text-sm"><b>' + sent + '/' + (w.deliveries || []).length + '</b> thành công' + (fail ? ' · <span style="color:var(--danger);font-weight:700;">' + fail + ' thất bại</span>' : '') + '</td>' +
              '<td style="text-align:right;"><button type="button" class="btn btn-soft btn-sm" onclick="event.stopPropagation();UI.retake.gvtMode=\'notify\';UI.retake.selectedWindowId=\'' + esc(w.id) + '\';render()">Xem chi tiết</button></td>' +
            '</tr>'
          );
        }).join("") +
      '</tbody></table></div>' +
    '</div>'
  );
}

/* ==================== Chỉnh sửa thông tin & phân công lớp học (GVT) ==================== */
function clsOpenEditPage(classId) {
  clsInitState();
  var cls = getClass(classId);
  if (!cls) return;
  var roomParts = String(cls.room || "").split(" – ");
  UI.cls.mode = "edit";
  UI.cls.selectedId = cls.id;
  UI.cls.editDraft = {
    classId: cls.id,
    name: cls.name || "",
    campus: cls.campus || (roomParts[1] || "Cơ sở Chùa Bộc"),
    roomCode: roomParts[0] || "",
    schedule: cls.schedule || "2–4–6",
    startTime: clsSplitTimeSlot(cls.timeSlot || "18:30 – 20:30").start,
    endTime: clsSplitTimeSlot(cls.timeSlot || "18:30 – 20:30").end,
    timeSlot: cls.timeSlot || "18:30 – 20:30",
    startDate: cls.startDate || clsTodayStr(),
    totalSessions: cls.totalSessions || 24,
    gvuId: cls.gvuId || "",
    staff: (cls.staff && cls.staff.length) ? [cls.staff[0]] : [],
    errors: {}
  };
  render();
}

function clsSyncEditDraft() {
  var d = UI.cls.editDraft;
  if (!d) return;
  if ($("ce-name")) d.name = $("ce-name").value;
  if ($("ce-campus")) d.campus = $("ce-campus").value;
  if ($("ce-room")) d.roomCode = $("ce-room").value;
  if ($("ce-sched")) d.schedule = $("ce-sched").value;
  if ($("ce-time-start") || $("ce-time-end")) {
    var est = $("ce-time-start") ? $("ce-time-start").value : (d.startTime || "");
    var een = $("ce-time-end") ? $("ce-time-end").value : (d.endTime || "");
    if (est && !een && est !== d.startTime) {
      een = clsAddHoursToTime(est, 2);
    }
    d.startTime = est;
    d.endTime = een;
    d.timeSlot = (est && een) ? (est + " – " + een) : "";
  }
  if ($("ce-start")) d.startDate = $("ce-start").value;
  if ($("ce-gvu")) d.gvuId = $("ce-gvu").value;
  if ($("ce-staff")) d.staff = $("ce-staff").value ? [$("ce-staff").value] : [];
}

function clsEditToggleStaff(staffId) {
  clsSyncEditDraft();
  var d = UI.cls.editDraft;
  if (!d) return;
  d.staff = staffId ? [staffId] : [];
  render();
}

function clsSubmitEdit(e) {
  if (e) e.preventDefault();
  clsSyncEditDraft();
  var d = UI.cls.editDraft;
  var cls = d ? getClass(d.classId) : null;
  if (!cls) return;

  var st = clsGetStatus(cls);
  var isRunning = st === "active";
  var errs = {};

  if (!(d.name || "").trim()) errs.name = "Vui lòng nhập tên lớp học";
  if (!d.gvuId) errs.gvuId = "Mỗi lớp bắt buộc tối thiểu 1 Giáo vụ phụ trách";
  if (!d.staff || !d.staff.length) errs.staff = "Mỗi lớp bắt buộc tối thiểu 1 Nhân sự lớp phụ trách";

  var effSched = cls.schedule;
  var effSlot = cls.timeSlot;
  var effStart = cls.startDate;
  var effEnd = cls.endDate;

  if (effSched && effSlot) {
    var editRoomConf = clsFindRoomConflict({
      excludeClassId: cls.id,
      roomCode: d.roomCode,
      campus: d.campus,
      schedule: effSched,
      timeSlot: effSlot,
      startDate: effStart,
      endDate: effEnd
    });
    if (editRoomConf) {
      errs.room = "Phòng " + d.roomCode.trim() + " đã bị trùng lịch với lớp " + editRoomConf.name + " (" + editRoomConf.id + " · Thứ " + editRoomConf.schedule + ", " + editRoomConf.timeSlot + ")";
    }
    if (d.staff && d.staff.length) {
      var editStaffConf = clsFindStaffConflict({
        excludeClassId: cls.id,
        staffId: d.staff[0],
        schedule: effSched,
        timeSlot: effSlot,
        startDate: effStart,
        endDate: effEnd
      });
      if (editStaffConf) {
        var esU = getUser(d.staff[0]);
        errs.staff = (esU ? esU.name : d.staff[0]) + " đã có lịch dạy trùng với lớp " + editStaffConf.name + " (" + editStaffConf.id + " · Thứ " + editStaffConf.schedule + ", " + editStaffConf.timeSlot + ")";
      }
    }
  }

  d.errors = errs;
  if (Object.keys(errs).length > 0) {
    render();
    return;
  }

  var actor = currentUser();
  var changes = [];
  var hasStaffChange = false;
  var hasSchedChange = false;
  var oldGvu = cls.gvuId;
  var oldStaff = (cls.staff || []).slice();
  var newRoom = (d.roomCode ? d.roomCode.trim() + " – " : "") + d.campus;

  if (cls.name !== d.name.trim()) {
    changes.push({ field: "Tên lớp", oldVal: cls.name, newVal: d.name.trim() });
    cls.name = d.name.trim();
  }
  if (cls.room !== newRoom || cls.campus !== d.campus) {
    changes.push({ field: "Phòng học", oldVal: cls.room, newVal: newRoom });
    cls.campus = d.campus;
    cls.room = newRoom;
  }
  if (oldGvu !== d.gvuId) {
    hasStaffChange = true;
    var oldGvuU = getUser(oldGvu);
    var newGvuU = getUser(d.gvuId);
    changes.push({
      field: "Giáo vụ phụ trách",
      oldVal: oldGvuU ? (oldGvuU.name + " (" + oldGvuU.id + ")") : (oldGvu || "—"),
      newVal: newGvuU ? (newGvuU.name + " (" + newGvuU.id + ")") : d.gvuId
    });
    cls.gvuId = d.gvuId;
    if (oldGvu) {
      pushNotification(oldGvu, "Bàn giao phụ trách lớp – " + cls.name, "Giáo vụ trưởng đã chuyển quyền phụ trách lớp " + cls.name + " (" + cls.id + ") sang " + (newGvuU ? newGvuU.name : d.gvuId) + ".", "info");
    }
    pushNotification(d.gvuId, "Phân công phụ trách lớp – " + cls.name, "Bạn vừa được phân công làm Giáo vụ phụ trách lớp " + cls.name + " (" + cls.id + ").", "ok");
  }

  var oldStaffKey = oldStaff.slice().sort().join(",");
  var newStaffKey = d.staff.slice().sort().join(",");
  if (oldStaffKey !== newStaffKey) {
    hasStaffChange = true;
    var oldNames = oldStaff.map(function (id) { var x = getUser(id); return x ? (x.name + " (" + x.id + ")") : id; }).join(", ");
    var newNames = d.staff.map(function (id) { var x = getUser(id); return x ? (x.name + " (" + x.id + ")") : id; }).join(", ");
    changes.push({ field: "Nhân sự lớp phụ trách", oldVal: oldNames || "—", newVal: newNames });
    cls.staff = d.staff.slice();

    oldStaff.forEach(function (sid) {
      if (d.staff.indexOf(sid) === -1) {
        pushNotification(sid, "Thay đổi phân công lớp – " + cls.name, "Giáo vụ trưởng đã bàn giao lớp " + cls.name + " (" + cls.id + ") cho " + newNames + ".", "info");
      }
    });
    d.staff.forEach(function (sid) {
      if (oldStaff.indexOf(sid) === -1) {
        pushNotification(sid, "Phân công giảng dạy lớp – " + cls.name, "Bạn vừa được phân công làm Nhân sự lớp phụ trách lớp " + cls.name + " (" + cls.id + ").", "ok");
      }
    });
  }

  if (changes.some(function (ch) { return ch.field === "Phòng học"; })) {
    (DB.sessions || []).forEach(function (s) {
      if (s.classId === cls.id && s.status !== "saved" && s.status !== "cancelled") {
        s.room = cls.room;
      }
    });
  }

  if (!changes.length) {
    toast("Chưa có thông tin nào thay đổi.");
    clsOpenDetail(cls.id, "students");
    return;
  }

  clsAddAuditLog(
    cls.id,
    hasStaffChange ? "Thay đổi phân công Giáo vụ / Nhân sự lớp" : (hasSchedChange ? "Cập nhật lịch học lớp" : "Chỉnh sửa thông tin lớp học"),
    "Đã đồng bộ phân quyền truy cập và gửi thông báo tới nhân sự liên quan",
    actor.id,
    {
      category: hasStaffChange ? "staff" : (hasSchedChange ? "schedule" : "class"),
      badgeLabel: hasStaffChange ? "Thay đổi Giáo vụ & NSL" : (hasSchedChange ? "Lịch học" : "Thông tin lớp"),
      changes: changes
    }
  );
  saveDB(DB);
  UI.cls.editDraft = null;
  toast("Đã cập nhật thông tin lớp " + cls.name + ", lưu nhật ký và gửi thông báo tới nhân sự liên quan.");
  clsOpenDetail(cls.id, "audit");
}

function renderClassEditPage(u) {
  var d = UI.cls.editDraft;
  var cls = d ? getClass(d.classId) : getClass(UI.cls.selectedId);
  if (!cls) { clsOpenList("list"); return ""; }
  if (!d) { clsOpenEditPage(cls.id); return ""; }

  var st = clsGetStatus(cls);
  var isRunning = st === "active";
  var errs = d.errors || {};
  var gvuList = (DB.users || []).filter(function (x) { return x.role === "gvu" && x.status !== "deleted"; });
  gvuList.sort(function (a, b) { return clsCountGvuClasses(a.id) - clsCountGvuClasses(b.id); });
  var eligStaff = clsGetEligibleStaff(cls.level).slice();
  eligStaff.sort(function (a, b) { return clsCountStaffClasses(a.id) - clsCountStaffClasses(b.id); });

  var previewSched = clsGenerateSchedule(d.startDate, d.schedule, d.totalSessions, cls.privateHolidays || []);

  return (
    '<div class="mb-12"><button type="button" class="btn-link" onclick="clsOpenDetail(\'' + esc(cls.id) + '\')">' + ic("arrowLeft", "ic-sm") + ' Quay lại chi tiết lớp</button></div>' +
    '<div class="kicker">QUẢN LÝ LỚP HỌC / CHỈNH SỬA &amp; PHÂN CÔNG</div>' +
    '<div class="page-header">' +
      '<div><h1>Chỉnh sửa lớp: ' + esc(cls.name) + '</h1><p>Mã lớp <b>' + esc(cls.id) + '</b> · ' + esc(cls.level) + ' · Thay đổi thông tin lớp, bàn giao Giáo vụ hoặc Nhân sự lớp phụ trách.</p></div>' +
    '</div>' +
    '<div class="kn-workspace-grid cls-create-grid">' +
      '<form class="card usr-edit-form" style="margin-bottom:0;" onsubmit="clsSubmitEdit(event)" novalidate>' +
        '<h3 class="card-title mb-12">Thông tin chung &amp; Phân công phụ trách</h3>' +
        '<div class="kn-form-row-2">' +
          '<div>' +
            '<label class="field-label" for="ce-name" style="margin-top:0;">Tên lớp học <span style="color:var(--danger)">*</span></label>' +
            '<input id="ce-name" class="input' + (errs.name ? ' is-error' : '') + '" value="' + esc(d.name) + '" oninput="clsSyncEditDraft()">' +
            clsRenderFieldErr(errs.name) +
          '</div>' +
          '<div>' +
            '<label class="field-label" for="ce-gvu" style="margin-top:0;">Giáo vụ phụ trách <span style="color:var(--danger)">*</span></label>' +
            '<select id="ce-gvu" class="input' + (errs.gvuId ? ' is-error' : '') + '" onchange="clsSyncEditDraft();render()">' +
              gvuList.map(function (g) {
                var cnt = clsCountGvuClasses(g.id);
                return '<option value="' + esc(g.id) + '"' + (d.gvuId === g.id ? " selected" : "") + '>' + esc(g.name) + ' (' + g.id + ') · ' + cnt + ' lớp</option>';
              }).join("") +
            '</select>' +
            clsRenderFieldErr(errs.gvuId) +
          '</div>' +
        '</div>' +

        '<div class="kn-form-row-2 mt-12">' +
          '<div>' +
            '<label class="field-label" for="ce-campus" style="margin-top:0;">Cơ sở đào tạo</label>' +
            '<input id="ce-campus" class="input" value="' + esc(d.campus) + '" readonly disabled>' +
          '</div>' +
          '<div>' +
            '<label class="field-label" for="ce-room" style="margin-top:0;">Phòng học</label>' +
            '<input id="ce-room" class="input' + (errs.room ? ' is-error' : '') + '" value="' + esc(d.roomCode) + '" oninput="clsSyncEditDraft();if(UI.cls.editDraft.errors)delete UI.cls.editDraft.errors.room;">' +
            clsRenderFieldErr(errs.room) +
          '</div>' +
        '</div>' +

        '<div class="mt-12">' +
          '<label class="field-label" for="ce-staff" style="margin-top:0;">Nhân sự lớp phụ trách <span style="color:var(--danger)">*</span></label>' +
          '<select id="ce-staff" class="input' + (errs.staff ? ' is-error' : '') + '" onchange="clsSyncEditDraft();render()">' +
            '<option value="">-- Chọn nhân sự lớp --</option>' +
            eligStaff.map(function (s) {
              var cnt = clsCountStaffClasses(s.id);
              var curStaffId = d.staff && d.staff.length ? d.staff[0] : "";
              var eConf = clsFindStaffConflict({
                excludeClassId: cls.id,
                staffId: s.id,
                schedule: isRunning ? cls.schedule : d.schedule,
                timeSlot: isRunning ? cls.timeSlot : d.timeSlot,
                startDate: isRunning ? cls.startDate : d.startDate,
                endDate: isRunning ? cls.endDate : previewSched.expectedEndDate
              });
              return '<option value="' + esc(s.id) + '"' + (curStaffId === s.id ? " selected" : "") + '>' + esc(s.name) + ' (' + esc(s.id) + ') · Đang phụ trách ' + cnt + ' lớp' + (eConf ? (' · Trùng lịch ' + eConf.id) : '') + '</option>';
            }).join("") +
          '</select>' +
          clsRenderFieldErr(errs.staff) +
        '</div>' +

        '<div class="kn-form-row-2 mt-12">' +
          '<div>' +
            '<label class="field-label" for="ce-sched" style="margin-top:0;">Lịch học cố định</label>' +
            '<select id="ce-sched" class="input" disabled>' +
              CLS_SCHEDULES.map(function (s) {
                return '<option value="' + esc(s.key) + '"' + (d.schedule === s.key ? " selected" : "") + '>' + esc(s.label) + '</option>';
              }).join("") +
            '</select>' +
          '</div>' +
          (function () {
            var ep = (d.startTime || d.endTime) ? { start: d.startTime || "", end: d.endTime || "" } : clsSplitTimeSlot(d.timeSlot);
            return (
              '<div>' +
                '<label class="field-label" for="ce-time-start" style="margin-top:0;">Khung giờ học (Bắt đầu – Kết thúc)</label>' +
                '<div class="cls-time-range">' +
                  '<input id="ce-time-start" class="input" type="time" value="' + esc(ep.start) + '" readonly disabled aria-label="Giờ bắt đầu">' +
                  '<span class="cls-time-sep">–</span>' +
                  '<input id="ce-time-end" class="input" type="time" value="' + esc(ep.end) + '" readonly disabled aria-label="Giờ kết thúc">' +
                '</div>' +
              '</div>'
            );
          })() +
        '</div>' +

        '<div class="kn-form-row-2 mt-12">' +
          '<div>' +
            '<label class="field-label" for="ce-start" style="margin-top:0;">Ngày bắt đầu</label>' +
            '<input id="ce-start" class="input" type="date" value="' + esc(d.startDate) + '" readonly disabled>' +
          '</div>' +
          '<div>' +
            '<label class="field-label" for="ce-sessions" style="margin-top:0;">Tổng số buổi học</label>' +
            '<input id="ce-sessions" class="input" type="text" readonly disabled value="' + esc(d.totalSessions ? (d.totalSessions + " buổi") : "") + '">' +
          '</div>' +
        '</div>' +

        '<div class="flex justify-end gap-8 mt-16" style="padding-top:12px;border-top:1px solid var(--border);">' +
          '<button type="button" class="btn btn-ghost" onclick="clsOpenDetail(\'' + esc(cls.id) + '\')">Hủy</button>' +
          '<button type="submit" class="btn btn-primary">' + ic("check", "ic-sm") + ' Lưu thay đổi</button>' +
        '</div>' +
      '</form>' +

      '<aside class="kn-side-card" style="padding:18px 20px;">' +
        '<div class="kn-side-head">' + ic("info") + '<span>Tóm tắt lớp học</span></div>' +
        '<div class="kn-summary-row"><span>Mã lớp</span><b class="kn-code-id">' + esc(cls.id) + '</b></div>' +
        '<div class="kn-summary-row"><span>Trạng thái</span>' + clsStatusChip(cls) + '</div>' +
        '<div class="kn-summary-row"><span>Khóa học</span><b>' + esc(cls.level) + '</b></div>' +
        '<div class="kn-summary-row"><span>Sĩ số hiện tại</span><b>' + clsActiveStudentCount(cls) + '/17 học viên</b></div>' +
        '<div class="kn-summary-row"><span>Kết thúc dự kiến</span><b>' + clsFormatVN(isRunning ? cls.endDate : previewSched.expectedEndDate) + '</b></div>' +
        '<div class="text-muted mt-12" style="font-size:12px;line-height:1.5;padding-top:10px;border-top:1px dashed var(--border);">Mọi chỉnh sửa sau khi lưu sẽ được tự động ghi nhận vào <b>Lịch sử thay đổi</b> của lớp và gửi thông báo bàn giao tới Giáo vụ / Nhân sự lớp liên quan.</div>' +
      '</aside>' +
    '</div>'
  );
}

/* ==================== Direct ?screen= Routes for Screenshots ==================== */
function handleClassesScreenRoute(sc) {
  clsInitState();
  if (sc === "cls_list") {
    loginAs(getUser("GVT001"));
    navigateTo("classes");
    clsOpenList("list");
    return true;
  }
  if (sc === "cls_edit") {
    loginAs(getUser("GVT001"));
    navigateTo("classes");
    clsOpenEditPage("IELTS-65-K12");
    return true;
  }
  if (sc === "cls_edit_conflict") {
    loginAs(getUser("GVT001"));
    navigateTo("classes");
    clsOpenEditPage("IELTS-65-K12");
    UI.cls.editDraft.roomCode = "P206";
    UI.cls.editDraft.staff = ["GV002"];
    render();
    clsSubmitEdit();
    return true;
  }
  if (sc === "cls_create") {
    loginAs(getUser("GVT001"));
    navigateTo("classes");
    clsOpenCreatePage();
    return true;
  }
  if (sc === "cls_create_err") {
    loginAs(getUser("GVT001"));
    navigateTo("classes");
    clsOpenCreatePage();
    clsSubmitCreate();
    return true;
  }
  if (sc === "cls_add_single_err") {
    loginAs(getUser("GVU001"));
    navigateTo("classes");
    clsOpenAddStudentPage("B2-SK007-221226-230227", "single");
    UI.cls.singleDraft.name = "";
    UI.cls.singleDraft.dob = "2012-06-15";
    UI.cls.singleDraft.phone = "12345";
    UI.cls.singleDraft.email = "sai-email";
    UI.cls.singleDraft.parentName = "";
    UI.cls.singleDraft.parentEmail = "phuhuynh-sai";
    render();
    clsSubmitSingleStudent();
    return true;
  }
  if (sc === "retake_window_err") {
    loginAs(getUser("GVT001"));
    navigateTo("retake");
    rtGvtOpenCreate();
    UI.retake.windowDraft.type = "register";
    UI.retake.windowDraft.startDate = "2026-12-04";
    UI.retake.windowDraft.endDate = "2026-12-07";
    render();
    rtGvtValidateAndPreview();
    return true;
  }
  if (sc === "cls_create_preview") {
    loginAs(getUser("GVT001"));
    navigateTo("classes");
    clsOpenCreatePage("Khóa 4: Tiền nâng cao");
    UI.cls.createDraft.name = "IELTS Intensive 6.5 – K18";
    UI.cls.createDraft.schedule = "2–4–6";
    UI.cls.createDraft.startTime = "18:30";
    UI.cls.createDraft.endTime = "20:30";
    UI.cls.createDraft.timeSlot = "18:30 – 20:30";
    UI.cls.createDraft.startDate = "2026-12-21";
    UI.cls.createDraft.totalSessions = 42;
    UI.cls.createDraft.campus = "Cơ sở Chùa Bộc";
    UI.cls.createDraft.room = "P305";
    UI.cls.createDraft.gvuId = "GVU003";
    UI.cls.createDraft.staffId = "GV003";
    render();
    return true;
  }
  if (sc === "cls_create_invalid_time") {
    loginAs(getUser("GVT001"));
    navigateTo("classes");
    clsOpenCreatePage("Khóa 4: Tiền nâng cao");
    UI.cls.createDraft.name = "IELTS Intensive 6.5 – K18";
    UI.cls.createDraft.schedule = "2–4–6";
    UI.cls.createDraft.startTime = "20:30";
    UI.cls.createDraft.endTime = "18:30";
    UI.cls.createDraft.timeSlot = "20:30 – 18:30";
    UI.cls.createDraft.startDate = "2026-12-01";
    UI.cls.createDraft.totalSessions = 42;
    UI.cls.createDraft.campus = "Cơ sở Chùa Bộc";
    UI.cls.createDraft.room = "P305";
    UI.cls.createDraft.gvuId = "GVU003";
    UI.cls.createDraft.staffId = "GV003";
    render();
    clsSubmitCreate();
    return true;
  }
  if (sc === "cls_draft_detail") {
    loginAs(getUser("GVT001"));
    navigateTo("classes");
    clsOpenDetail("B1-SK006-161226-170227", "students");
    return true;
  }
  if (sc === "cls_create_conflict") {
    loginAs(getUser("GVT001"));
    navigateTo("classes");
    clsOpenCreatePage("Khóa 4: Tiền nâng cao");
    UI.cls.createDraft.name = "IELTS Intensive 6.5 – K19";
    UI.cls.createDraft.schedule = "2–4–6";
    UI.cls.createDraft.startTime = "19:00";
    UI.cls.createDraft.endTime = "21:00";
    UI.cls.createDraft.timeSlot = "19:00 – 21:00";
    UI.cls.createDraft.startDate = "2026-12-21";
    UI.cls.createDraft.totalSessions = 42;
    UI.cls.createDraft.campus = "Cơ sở Chùa Bộc";
    UI.cls.createDraft.room = "P302";
    UI.cls.createDraft.gvuId = "GVU001";
    UI.cls.createDraft.staffId = "GV001";
    render();
    clsSubmitCreate();
    return true;
  }
  if (sc === "cls_detail") {
    loginAs(getUser("GVT001"));
    navigateTo("classes");
    clsOpenDetail("IELTS-65-K12", "students");
    return true;
  }
  if (sc === "cls_drop_student") {
    loginAs(getUser("GVT001"));
    navigateTo("classes");
    clsOpenDetail("IELTS-65-K12", "students");
    clsOpenDropStudentModal("IELTS-65-K12", "HV001");
    return true;
  }
  if (sc === "cls_detail_audit") {
    loginAs(getUser("GVT001"));
    navigateTo("classes");
    UI.cls.auditFilter = "all";
    clsOpenDetail("IELTS-65-K12", "audit");
    return true;
  }
  if (sc === "cls_import_empty") {
    loginAs(getUser("GVT001"));
    navigateTo("classes");
    clsOpenImportPage("B1-SK006-161226-170227");
    return true;
  }
  if (sc === "cls_import_draft") {
    loginAs(getUser("GVT001"));
    navigateTo("classes");
    clsOpenImportPage("B1-SK006-161226-170227", "with_issues");
    return true;
  }
  if (sc === "cls_import_edit_row") {
    loginAs(getUser("GVT001"));
    navigateTo("classes");
    clsOpenImportPage("B1-SK006-161226-170227", "with_issues");
    clsImportEditRow(1);
    return true;
  }
  if (sc === "cls_import_bad_file") {
    loginAs(getUser("GVT001"));
    navigateTo("classes");
    clsOpenImportPage("B1-SK006-161226-170227");
    clsLoadImportSample("bad_file", false);
    return true;
  }
  if (sc === "cls_import_valid") {
    loginAs(getUser("GVT001"));
    navigateTo("classes");
    clsOpenImportPage("B1-SK006-161226-170227", "valid_12");
    return true;
  }
  if (sc === "cls_import_under") {
    loginAs(getUser("GVT001"));
    navigateTo("classes");
    clsOpenImportPage("B1-SK006-161226-170227", "under_10");
    UI.cls.importDraft.fileName = "DS_HocVien_K14_ChuaDu10.xlsx";
    clsConfirmImportCommit();
    return true;
  }
  if (sc === "cls_import_over") {
    loginAs(getUser("GVT001"));
    navigateTo("classes");
    clsOpenImportPage("B1-SK006-161226-170227", "over_17_draft");
    UI.cls.importDraft.fileName = "DS_HocVien_K14_Vuot17.xlsx";
    clsConfirmImportCommit();
    return true;
  }
  if (sc === "cls_activation") {
    loginAs(getUser("GVU001"));
    navigateTo("classes");
    clsOpenDetail("B2-SK007-221226-230227", "activation");
    return true;
  }
  if (sc === "cls_add_student") {
    loginAs(getUser("GVU001"));
    navigateTo("classes");
    clsOpenAddStudentPage("B2-SK007-221226-230227", "choose");
    return true;
  }
  if (sc === "cls_add_single") {
    loginAs(getUser("GVU001"));
    navigateTo("classes");
    clsOpenAddStudentPage("B2-SK007-221226-230227", "single");
    UI.cls.singleDraft.name = "Nguyễn Bảo Lâm";
    UI.cls.singleDraft.dob = "2012-06-15";
    UI.cls.singleDraft.phone = "0986112233";
    UI.cls.singleDraft.email = "lam.nb@gmail.com";
    UI.cls.singleDraft.parentName = "Nguyễn Văn Tùng";
    UI.cls.singleDraft.parentEmail = "tung.nv.ph@gmail.com";
    render();
    return true;
  }
  if (sc === "cls_add_single_conflict") {
    loginAs(getUser("GVU001"));
    navigateTo("classes");
    clsOpenAddStudentPage("B2-SK007-221226-230227", "single");
    UI.cls.singleDraft.name = "Lê Đức Dũng";
    UI.cls.singleDraft.dob = "2007-11-02";
    UI.cls.singleDraft.phone = "0357334466";
    UI.cls.singleDraft.email = "dung.ld@student.skillup.edu.vn";
    render();
    clsSubmitSingleStudent();
    return true;
  }
  if (sc === "cls_add_upload_empty") {
    loginAs(getUser("GVU001"));
    navigateTo("classes");
    clsOpenAddStudentPage("B2-SK007-221226-230227", "upload");
    return true;
  }
  if (sc === "cls_add_upload_bad_file") {
    loginAs(getUser("GVU001"));
    navigateTo("classes");
    clsOpenAddStudentPage("B2-SK007-221226-230227", "upload");
    clsLoadImportSample("bad_file", true);
    return true;
  }
  if (sc === "cls_add_upload_over") {
    loginAs(getUser("GVU001"));
    navigateTo("classes");
    clsOpenAddStudentPage("B2-SK007-221226-230227", "upload", "over_17");
    return true;
  }
  if (sc === "cls_holidays_common") {
    loginAs(getUser("GVT001"));
    navigateTo("classes");
    clsOpenList("holidays");
    return true;
  }
  if (sc === "cls_holiday_common_edit_past") {
    loginAs(getUser("GVT001"));
    navigateTo("classes");
    clsOpenList("holidays");
    clsOpenCommonHolidayModal("CHOL-001");
    return true;
  }
  if (sc === "cls_holiday_common_add") {
    loginAs(getUser("GVT001"));
    navigateTo("classes");
    clsOpenList("holidays");
    clsOpenCommonHolidayModal();
    return true;
  }
  if (sc === "cls_holiday_common_err") {
    loginAs(getUser("GVT001"));
    navigateTo("classes");
    clsOpenList("holidays");
    clsOpenCommonHolidayModal();
    if ($("chol-start")) $("chol-start").value = "2027-02-18";
    if ($("chol-end")) $("chol-end").value = "2027-02-22";
    if ($("chol-name")) $("chol-name").value = "";
    if (typeof syncVnDateTimeInputs === "function") syncVnDateTimeInputs();
    clsSaveCommonHoliday();
    return true;
  }
  if (sc === "cls_holiday_common_edit") {
    loginAs(getUser("GVT001"));
    navigateTo("classes");
    clsOpenList("holidays");
    clsOpenCommonHolidayModal("CHOL-003");
    return true;
  }
  if (sc === "cls_holiday_common_delete") {
    loginAs(getUser("GVT001"));
    navigateTo("classes");
    clsOpenList("holidays");
    clsConfirmDeleteCommonHoliday("CHOL-002");
    return true;
  }
  if (sc === "cls_holidays_private") {
    loginAs(getUser("GVU001"));
    navigateTo("classes");
    clsOpenDetail("IELTS-65-K12", "private_holidays");
    return true;
  }
  if (sc === "cls_holiday_private_add") {
    loginAs(getUser("GVU001"));
    navigateTo("classes");
    clsOpenDetail("IELTS-65-K12", "private_holidays");
    clsOpenPrivateHolidayModal("IELTS-65-K12");
    return true;
  }
  if (sc === "cls_holiday_private_err") {
    loginAs(getUser("GVU001"));
    navigateTo("classes");
    clsOpenDetail("IELTS-65-K12", "private_holidays");
    clsOpenPrivateHolidayModal("IELTS-65-K12");
    if ($("phol-start")) $("phol-start").value = "2026-12-18";
    if ($("phol-end")) $("phol-end").value = "2026-12-18";
    if (typeof syncVnDateTimeInputs === "function") syncVnDateTimeInputs();
    clsSavePrivateHoliday(null, "IELTS-65-K12", "");
    return true;
  }
  if (sc === "cls_holiday_private_edit") {
    loginAs(getUser("GVU001"));
    navigateTo("classes");
    clsOpenDetail("IELTS-65-K12", "private_holidays");
    clsOpenPrivateHolidayModal("IELTS-65-K12", "PHOL-002");
    return true;
  }
  if (sc === "cls_holiday_private_edit_past") {
    loginAs(getUser("GVU001"));
    navigateTo("classes");
    clsOpenDetail("IELTS-65-K12", "private_holidays");
    clsOpenPrivateHolidayModal("IELTS-65-K12", "PHOL-001");
    return true;
  }
  if (sc === "cls_holiday_private_delete") {
    loginAs(getUser("GVU001"));
    navigateTo("classes");
    clsOpenDetail("IELTS-65-K12", "private_holidays");
    clsConfirmDeletePrivateHoliday("IELTS-65-K12", "PHOL-002");
    return true;
  }
  if (sc === "cls_schedule_logs") {
    loginAs(getUser("GVT001"));
    navigateTo("classes");
    clsOpenList("logs");
    return true;
  }
  if (sc === "retake_hv_list") {
    loginAs(getUser("HV001"));
    navigateTo("retake");
    UI.retake.hvTab = "register";
    UI.retake.selectedEntId = null;
    render();
    return true;
  }
  if (sc === "retake_register") {
    loginAs(getUser("HV001"));
    navigateTo("retake");
    UI.retake.hvTab = "register";
    UI.retake.selectedEntId = "RET-001";
    render();
    return true;
  }
  if (sc === "retake_register_confirm") {
    loginAs(getUser("HV001"));
    navigateTo("retake");
    UI.retake.hvTab = "register";
    UI.retake.selectedEntId = "RET-001";
    render();
    rtHvRegisterClass("RET-001", "B2-SK007-221226-230227");
    return true;
  }
  if (sc === "retake_register_empty") {
    loginAs(getUser("HV001"));
    navigateTo("retake");
    UI.retake.hvTab = "register";
    var ret1 = (DB.retakeEntitlements || []).find(function (e) { return e.id === "RET-001"; });
    if (ret1) ret1.levelCode = "C1";
    UI.retake.selectedEntId = "RET-001";
    render();
    return true;
  }
  if (sc === "retake_register_race_full") {
    loginAs(getUser("HV001"));
    navigateTo("retake");
    UI.retake.hvTab = "register";
    UI.retake.selectedEntId = "RET-001";
    var k15 = getClass("B2-SK007-221226-230227");
    if (k15) {
      ["HV025", "HV026", "HV027", "HV028", "HV029"].forEach(function (hid) {
        if (!(k15.students || []).some(function (s) { return s.id === hid && !s.droppedAt; })) {
          k15.students.push({ id: hid, droppedAt: null });
        }
      });
    }
    rtHvDoRegister("RET-001", "B2-SK007-221226-230227");
    return true;
  }
  if (sc === "retake_transfer_list") {
    loginAs(getUser("HV001"));
    navigateTo("retake");
    UI.retake.hvTab = "transfer";
    UI.retake.selectedEntId = null;
    render();
    return true;
  }
  if (sc === "retake_transfer") {
    loginAs(getUser("HV001"));
    navigateTo("retake");
    UI.retake.hvTab = "transfer";
    UI.retake.selectedEntId = "RET-002";
    render();
    return true;
  }
  if (sc === "retake_transfer_confirm") {
    loginAs(getUser("HV001"));
    navigateTo("retake");
    UI.retake.hvTab = "transfer";
    UI.retake.selectedEntId = "RET-002";
    render();
    var altList = rtSortClassesForStudent(getUser("HV001"), rtGetEligibleClassesForLevel("B1", "B1-SK010-201226-210327"));
    var okCls = altList.find(function (c) { return clsActiveStudentCount(c) < 17 && !clsCheckStudentScheduleConflict("HV001", c); });
    if (okCls) rtHvTransferClass("RET-002", okCls.id);
    return true;
  }
  if (sc === "retake_transfer_race_full") {
    loginAs(getUser("HV001"));
    navigateTo("retake");
    UI.retake.hvTab = "transfer";
    UI.retake.selectedEntId = "RET-002";
    var trfTarget = getClass("B1-SK011-261226-280327");
    if (trfTarget) {
      ["HV029", "HV030", "HV031"].forEach(function (hid) {
        if (!(trfTarget.students || []).some(function (s) { return s.id === hid && !s.droppedAt; })) {
          trfTarget.students.push({ id: hid, droppedAt: null });
        }
      });
    }
    rtHvDoTransfer("RET-002", "B1-SK011-261226-280327");
    return true;
  }
  if (sc === "retake_transfer_empty") {
    loginAs(getUser("HV001"));
    navigateTo("retake");
    UI.retake.hvTab = "transfer";
    var ret2 = (DB.retakeEntitlements || []).find(function (e) { return e.id === "RET-002"; });
    if (ret2) ret2.levelCode = "C1";
    UI.retake.selectedEntId = "RET-002";
    render();
    return true;
  }
  if (sc === "retake_cancel_list") {
    loginAs(getUser("HV001"));
    navigateTo("retake");
    UI.retake.hvTab = "cancel";
    UI.retake.selectedEntId = null;
    render();
    return true;
  }
  if (sc === "retake_cancel") {
    loginAs(getUser("HV001"));
    navigateTo("retake");
    UI.retake.hvTab = "cancel";
    render();
    rtHvOpenCancelModal("RET-002");
    return true;
  }
  if (sc === "retake_cancel_err") {
    loginAs(getUser("HV001"));
    navigateTo("retake");
    UI.retake.hvTab = "cancel";
    if (!DB.retakeLevelCancels) DB.retakeLevelCancels = {};
    DB.retakeLevelCancels["HV001_B1"] = 3;
    render();
    rtHvOpenCancelModal("RET-002");
    return true;
  }
  if (sc === "retake_windows") {
    loginAs(getUser("GVT001"));
    navigateTo("retake");
    UI.retake.gvtMode = "list";
    render();
    return true;
  }
  if (sc === "retake_window_form") {
    loginAs(getUser("GVT001"));
    navigateTo("retake");
    rtGvtOpenCreate();
    return true;
  }
  if (sc === "retake_window_create") {
    loginAs(getUser("GVT001"));
    navigateTo("retake");
    rtGvtOpenCreate();
    UI.retake.windowDraft.note = "Đợt đăng ký học lại bổ sung giữa tháng 12";
    UI.retake.gvtMode = "preview";
    render();
    return true;
  }
  if (sc === "retake_window_warn_noclass") {
    loginAs(getUser("GVT001"));
    navigateTo("retake");
    rtGvtOpenCreate();
    (DB.classes || []).forEach(function (c) {
      if (clsGetStatus(c) === "waiting") c.status = "active";
    });
    UI.retake.windowDraft.type = "transfer";
    UI.retake.windowDraft.startDate = "2026-12-10";
    UI.retake.windowDraft.endDate = "2026-12-12";
    UI.retake.windowDraft.note = "Đợt chuyển lớp đầu tháng 12 (chưa có lớp chờ khai giảng)";
    UI.retake.gvtMode = "preview";
    render();
    return true;
  }
  if (sc === "retake_window_notify") {
    loginAs(getUser("GVT001"));
    navigateTo("retake");
    UI.retake.gvtMode = "notify";
    UI.retake.selectedWindowId = "DOT-DK-001";
    UI.retake.selectedFailedIds = { HV006: true };
    render();
    return true;
  }
  return false;
}
