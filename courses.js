/* ==========================================================================
   SkillUp Academy – Module Quản lý Khóa học
   4 nghiệp vụ: Thêm · Tìm kiếm & Lọc · Chỉnh sửa (áp dụng lớp mới) · Xóa
   ========================================================================== */

var CRS_LEVEL_OPTIONS = [
  { key: "Foundation", label: "Foundation (Mục tiêu 3.5 IELTS)", defaultTarget: "3.5" },
  { key: "Nền tảng", label: "Nền tảng (Mục tiêu 4.5 IELTS)", defaultTarget: "4.5" },
  { key: "Trung cấp", label: "Trung cấp (Mục tiêu 5.5 IELTS)", defaultTarget: "5.5" },
  { key: "Tiền nâng cao", label: "Tiền nâng cao (Mục tiêu 6.5 IELTS)", defaultTarget: "6.5" },
  { key: "Nâng cao", label: "Nâng cao (Mục tiêu 7.0 IELTS)", defaultTarget: "7.0" }
];

function crsCalcHomeworkSpecs(totalSessions, customHomeworks, pctVal) {
  var sess = parseInt(totalSessions, 10);
  var hw = (customHomeworks !== "" && customHomeworks != null && !isNaN(parseInt(customHomeworks, 10)))
    ? Math.max(0, parseInt(customHomeworks, 10))
    : (!isNaN(sess) && sess > 2 ? (sess - 2) : 0);
  var pct = (pctVal !== "" && pctVal != null && !isNaN(parseFloat(pctVal))) ? parseFloat(pctVal) : 80;
  var minHw = hw > 0 ? Math.ceil(hw * (pct / 100)) : 0;
  if (minHw > hw) minHw = hw;
  var maxMiss = Math.max(0, hw - minHw);
  return { totalHomeworks: hw, minHomeworkPct: pct, minHomeworks: minHw, maxMissingHomeworks: maxMiss };
}

var CRS_MATERIAL_CATEGORIES = [
  { key: "lecture", icon: "file", shortTitle: "Bài giảng", title: "Tài liệu học tập / Bài giảng", desc: "PDF, Word, Excel, Slide, Hình ảnh (PNG/JPG), Audio..." },
  { key: "textbook", icon: "book", shortTitle: "Giáo trình", title: "Giáo trình / Sách giáo khoa", desc: "Sách giáo trình chính khóa (có thể đính kèm các file nghe)" },
  { key: "practice", icon: "clipboard", shortTitle: "Bộ đề", title: "Bộ đề luyện tập / Đáp án", desc: "Đề luyện tập PDF/Word kèm file nghe hoặc đáp án" }
];

var CRS_MATERIAL_TYPES = ["PDF", "Slide", "DOCX", "Audio", "Video", "XLSX", "IMG", "ZIP", "Folder"];

var CRS_LIBRARY_MATERIALS = [
  { name: "Giáo trình IELTS Academic Reading & Listening.pdf", type: "PDF", size: "5.4 MB" },
  { name: "Slide Ngữ pháp Trọng tâm & Paraphrasing.pptx", type: "Slide", size: "4.1 MB" },
  { name: "Bộ đề Writing Task 1 & 2 Mẫu Band 7.0+.docx", type: "DOCX", size: "1.9 MB" },
  { name: "Audio Luyện nghe Part 1-4 Chuẩn Phòng Thi.mp3", type: "Audio", size: "22.6 MB" }
];

function crsDefaultState() {
  return {
    mode: "list", // "list" | "detail" | "create" | "edit" | "audit"
    search: "",
    filterLevel: "all",
    filterSessions: "all", // "all" | "le20" | "21_30" | "gt30"
    auditFilterType: "all",
    auditFilterCourse: "all",
    detailId: null,
    detailCatFilter: "all",
    detailMatSearch: "",
    detailCollapsedGroups: {},
    detailExpandedFolders: {},
    editingId: null,
    draft: null
  };
}

function crsAddAuditLog(entry) {
  DB.courseAuditLogs = DB.courseAuditLogs || [];
  DB.courseAuditLogs.unshift({
    id: "CRSLOG-" + String(Date.now()).slice(-6),
    courseId: entry.courseId,
    courseName: entry.courseName,
    actionType: entry.actionType || "edit", // create | edit | delete
    versionLabel: entry.versionLabel || "",
    summary: entry.summary || "",
    changes: entry.changes || [],
    by: entry.by || (currentUser() ? currentUser().id : "SYSTEM"),
    at: Date.now()
  });
}

function crsOpenAuditPage(courseId) {
  var u = currentUser();
  if (!crsCanViewAudit(u)) {
    return toast("Bạn không có quyền xem lịch sử chỉnh sửa khóa học.", "warn");
  }
  var st = crsEnsureState();
  st.mode = "audit";
  st.auditFilterType = "all";
  st.auditFilterCourse = courseId || "all";
  UI.modal = null;
  render();
}

function crsEnsureState() {
  if (!UI.courses) UI.courses = crsDefaultState();
  DB.courses = DB.courses || [];
  if (!DB.nextCourseSeq) DB.nextCourseSeq = DB.courses.length + 1;
  return UI.courses;
}

function crsCanManage(u) {
  return !!u && u.role === "gvt";
}

function crsCanViewAudit(u) {
  return !!u && (u.role === "gvt" || u.role === "gvu");
}

function crsGetVisibleCourses(u) {
  var all = DB.courses || [];
  if (!u) return [];
  if (u.role === "gvt" || u.role === "gvu" || u.role === "coo") return all;
  if (typeof isStaffRole === "function" && isStaffRole(u.role)) {
    var allowedNames = Array.isArray(u.courses) ? u.courses.slice() : [];
    if (!allowedNames.length && u.maxCourse && typeof usrExpandCoursesUpTo === "function") {
      allowedNames = usrExpandCoursesUpTo(u.maxCourse);
    }
    var nameMap = {};
    var levelMap = {};
    allowedNames.forEach(function (cn) {
      nameMap[String(cn).toLowerCase()] = true;
    });
    all.forEach(function (c) {
      if (nameMap[String(c.name || "").toLowerCase()] && c.levelKey) {
        levelMap[String(c.levelKey).toLowerCase()] = true;
      }
    });
    return all.filter(function (c) {
      return !!nameMap[String(c.name || "").toLowerCase()] || !!levelMap[String(c.levelKey || "").toLowerCase()];
    });
  }
  if (u.role === "hv") {
    var stuClassLevels = {};
    (DB.classes || []).forEach(function (cl) {
      if ((cl.students || []).some(function (s) { return s.id === u.id; })) {
        if (cl.courseId) stuClassLevels[cl.courseId] = true;
        if (cl.level) stuClassLevels[String(cl.level).toLowerCase()] = true;
      }
    });
    return all.filter(function (c) {
      return !!stuClassLevels[c.id] || !!stuClassLevels[String(c.name || "").toLowerCase()];
    });
  }
  return [];
}

function crsGetLevelsForCourses(coursesList) {
  var seen = {};
  var out = [];
  (coursesList || []).forEach(function (c) {
    var k = String(c.levelKey || "").trim();
    if (k && !seen[k.toLowerCase()]) {
      seen[k.toLowerCase()] = true;
      out.push({ key: k });
    }
  });
  return out;
}

function crsGet(id) {
  return (DB.courses || []).find(function (c) { return c.id === id; }) || null;
}

function crsGetAllLevels() {
  var list = CRS_LEVEL_OPTIONS.slice();
  var seen = {};
  list.forEach(function (o) { seen[o.key.toLowerCase()] = true; });
  (DB.courses || []).forEach(function (c) {
    var k = String(c.levelKey || "").trim();
    if (k && !seen[k.toLowerCase()]) {
      seen[k.toLowerCase()] = true;
      list.push({ key: k, label: k + (c.targetScore ? (" (Mục tiêu " + c.targetScore + " IELTS)") : ""), defaultTarget: c.targetScore || "" });
    }
  });
  return list;
}

function crsLevelLabelByKey(key, targetScore) {
  var k = String(key || "").trim();
  var ts = String(targetScore || "").trim();
  if (k && ts) return k + " (Mục tiêu " + ts + " IELTS)";
  var found = crsGetAllLevels().find(function (o) { return o.key === k; });
  return found ? found.label : k;
}

function crsSyncGlobalCourseNames() {
  if (typeof SKILLUP_COURSES !== "undefined" && Array.isArray(SKILLUP_COURSES)) {
    SKILLUP_COURSES.length = 0;
    (DB.courses || []).forEach(function (c) {
      if (c.name && SKILLUP_COURSES.indexOf(c.name) === -1) SKILLUP_COURSES.push(c.name);
    });
  }
}

function crsCountClasses(courseName, courseId) {
  var all = (DB.classes || []).filter(function (cl) {
    return (courseId && cl.courseId === courseId) || cl.level === courseName;
  });
  var active = all.filter(function (cl) { return !cl.ended; });
  return { total: all.length, active: active.length, list: all };
}

/* ==================== Search & Filter Actions ==================== */
function crsSetSearch(val) {
  crsEnsureState().search = val;
  render();
}

function crsSetLevelFilter(val) {
  crsEnsureState().filterLevel = val;
  render();
}

function crsSetSessionsFilter(val) {
  crsEnsureState().filterSessions = val;
  render();
}

function crsResetFilters() {
  var st = crsEnsureState();
  st.search = "";
  st.filterLevel = "all";
  st.filterSessions = "all";
  render();
}

function crsBackToList() {
  var st = crsEnsureState();
  st.mode = "list";
  st.detailId = null;
  st.editingId = null;
  st.draft = null;
  UI.modal = null;
  render();
}

function crsSerializeMaterial(m) {
  var isFld = !!(m && (m.isFolder || m.type === "Folder"));
  return JSON.stringify({
    name: String((m && m.name) || "").trim(),
    category: crsGetMaterialCategoryKey(m),
    type: isFld ? "Folder" : String((m && m.type) || "PDF"),
    size: String((m && m.size) || "2.0 MB"),
    isFolder: isFld,
    files: isFld && Array.isArray(m.files)
      ? m.files.map(function (cf) {
          return (cf.relativePath || cf.name) + "|" + (cf.type || "") + "|" + (cf.size || "");
        })
      : []
  });
}

function crsHasUnsavedChanges() {
  var st = crsEnsureState();
  var d = st.draft;
  if (!d) return false;
  if (st.mode === "create") {
    return !!(
      String(d.name || "").trim() ||
      String(d.levelKey || "").trim() ||
      String(d.targetScore || "").trim() ||
      String(d.totalSessions || "").trim() ||
      String(d.description || "").trim() ||
      (d.materials && d.materials.length > 0)
    );
  }
  if (st.mode === "edit" && st.editingId) {
    var ex = crsGet(st.editingId);
    if (!ex) return false;
    var exHw = ex.totalHomeworks != null ? ex.totalHomeworks : Math.max(0, (ex.totalSessions || 0) - 2);
    var exPct = ex.minHomeworkPct != null ? ex.minHomeworkPct : 80;
    var exAbs = ex.maxAbsences != null ? ex.maxAbsences : 3;
    var exMk = ex.maxMakeups != null ? ex.maxMakeups : 3;
    if (String(d.name || "").trim() !== String(ex.name || "").trim()) return true;
    if (String(d.levelKey || "") !== String(ex.levelKey || "Foundation")) return true;
    if (String(d.targetScore || "").trim() !== String(ex.targetScore || "").trim()) return true;
    if (String(d.totalSessions || "").trim() !== String(ex.totalSessions)) return true;
    if (String(d.totalHomeworks || "").trim() !== String(exHw)) return true;
    if (String(d.minHomeworkPct != null ? d.minHomeworkPct : "80").trim() !== String(exPct)) return true;
    if (String(d.maxAbsences != null ? d.maxAbsences : "3").trim() !== String(exAbs)) return true;
    if (String(d.maxMakeups != null ? d.maxMakeups : "3").trim() !== String(exMk)) return true;
    if (String(d.description || "").trim() !== String(ex.description || "").trim()) return true;
    var oldMats = (ex.materials || []).map(crsSerializeMaterial).join(";;");
    var newMats = (d.materials || []).map(crsSerializeMaterial).join(";;");
    if (oldMats !== newMats) return true;
  }
  return false;
}

function crsRequestCancelForm() {
  if (!crsHasUnsavedChanges()) {
    return crsBackToList();
  }
  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="popup-alert-box">' +
        '<button type="button" class="popup-close-x" onclick="closeModal()" aria-label="Đóng">' + ic("x") + '</button>' +
        '<div class="popup-icon-circle warn">' + ic("alert", "ic-lg") + '</div>' +
        '<h3>Hủy các thay đổi chưa lưu?</h3>' +
        '<p>Bạn có các thông tin hoặc tài liệu đã chỉnh sửa nhưng chưa lưu. Nếu rời khỏi trang, toàn bộ thay đổi này sẽ bị hủy bỏ.</p>' +
        '<div class="popup-alert-actions">' +
          '<button type="button" class="btn btn-ghost" onclick="closeModal()">Tiếp tục chỉnh sửa</button>' +
          '<button type="button" class="btn btn-danger" onclick="crsBackToList()">Rời đi và hủy thay đổi</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  render();
}

/* ==================== Create & Edit Actions ==================== */
function crsOpenCreate() {
  var u = currentUser();
  if (!crsCanManage(u)) {
    return toast("Chỉ Giáo vụ trưởng mới có quyền thêm khóa học mới.", "warn");
  }
  var st = crsEnsureState();
  st.mode = "create";
  st.editingId = null;
  st.draft = {
    name: "",
    levelKey: "",
    customLevelMode: false,
    targetScore: "",
    totalSessions: "",
    totalHomeworks: "",
    minHomeworkPct: "80",
    minHomeworks: "",
    maxMissingHomeworks: "",
    maxAbsences: "3",
    maxMakeups: "3",
    description: "",
    materials: [],
    matCategoryFilter: "all",
    matSearch: "",
    collapsedGroups: {},
    expandedFolders: {},
    newMatName: "",
    newMatType: "PDF",
    errors: [],
    fieldErrors: {}
  };
  render();
}

function crsOpenEdit(courseId) {
  var u = currentUser();
  if (!crsCanManage(u)) {
    return toast("Chỉ Giáo vụ trưởng mới có quyền chỉnh sửa khóa học.", "warn");
  }
  var c = crsGet(courseId);
  if (!c) return;
  var st = crsEnsureState();
  st.mode = "edit";
  st.editingId = c.id;
  var derived = crsCalcHomeworkSpecs(c.totalSessions, c.totalHomeworks, c.minHomeworkPct != null ? c.minHomeworkPct : 80);
  st.draft = {
    name: c.name,
    levelKey: c.levelKey || "Foundation",
    customLevelMode: false,
    targetScore: String(c.targetScore || ""),
    totalSessions: String(c.totalSessions),
    totalHomeworks: String(c.totalHomeworks != null ? c.totalHomeworks : derived.totalHomeworks),
    minHomeworkPct: String(c.minHomeworkPct != null ? c.minHomeworkPct : 80),
    minHomeworks: String(c.minHomeworks != null ? c.minHomeworks : derived.minHomeworks),
    maxMissingHomeworks: String(c.maxMissingHomeworks != null ? c.maxMissingHomeworks : derived.maxMissingHomeworks),
    maxAbsences: String(c.maxAbsences != null ? c.maxAbsences : 3),
    maxMakeups: String(c.maxMakeups != null ? c.maxMakeups : 3),
    description: c.description || "",
    materials: JSON.parse(JSON.stringify(c.materials || [])),
    matCategoryFilter: "all",
    matSearch: "",
    collapsedGroups: {},
    expandedFolders: {},
    newMatName: "",
    newMatType: "PDF",
    errors: [],
    fieldErrors: {}
  };
  render();
}

function crsDraftSet(field, val, shouldRender) {
  var d = crsEnsureState().draft;
  if (!d) return;
  d[field] = val;
  d.errors = [];
  d.notice = null;
  if (d.fieldErrors) delete d.fieldErrors[field];
  if (field === "levelKey") {
    if (val === "__custom__") {
      d.customLevelMode = true;
      d.levelKey = "";
      if (shouldRender) render();
      return;
    }
    var lv = crsGetAllLevels().find(function (o) { return o.key === val; });
    if (lv && lv.defaultTarget && !String(d.targetScore || "").trim()) {
      d.targetScore = lv.defaultTarget;
    }
  }
  if (field === "totalSessions") {
    var sNum = parseInt(val, 10);
    if (!isNaN(sNum) && sNum > 2) {
      var hwCalc = crsCalcHomeworkSpecs(sNum, null, d.minHomeworkPct);
      d.totalHomeworks = String(hwCalc.totalHomeworks);
      d.minHomeworks = String(hwCalc.minHomeworks);
      d.maxMissingHomeworks = String(hwCalc.maxMissingHomeworks);
    } else if (val === "") {
      d.totalHomeworks = "";
      d.minHomeworks = "";
      d.maxMissingHomeworks = "";
    }
  } else if (field === "totalHomeworks") {
    var hNum = parseInt(val, 10);
    if (!isNaN(hNum) && hNum >= 0) {
      var hCalc = crsCalcHomeworkSpecs(d.totalSessions, hNum, d.minHomeworkPct);
      d.minHomeworks = String(hCalc.minHomeworks);
      d.maxMissingHomeworks = String(hCalc.maxMissingHomeworks);
    } else if (val === "") {
      d.minHomeworks = "";
      d.maxMissingHomeworks = "";
    }
  } else if (field === "minHomeworkPct") {
    var pNum = parseFloat(val);
    var curHw = parseInt(d.totalHomeworks, 10);
    if (!isNaN(pNum) && pNum >= 1 && pNum <= 100 && !isNaN(curHw) && curHw >= 0) {
      var pCalc = crsCalcHomeworkSpecs(d.totalSessions, curHw, pNum);
      d.minHomeworks = String(pCalc.minHomeworks);
      d.maxMissingHomeworks = String(pCalc.maxMissingHomeworks);
    }
  } else if (field === "minHomeworks") {
    var totH = parseInt(d.totalHomeworks, 10);
    var minH = parseInt(val, 10);
    if (!isNaN(totH) && !isNaN(minH) && minH >= 0 && minH <= totH) {
      d.maxMissingHomeworks = String(totH - minH);
    }
  } else if (field === "maxMissingHomeworks") {
    var totH2 = parseInt(d.totalHomeworks, 10);
    var missH = parseInt(val, 10);
    if (!isNaN(totH2) && !isNaN(missH) && missH >= 0 && missH <= totH2) {
      d.minHomeworks = String(totH2 - missH);
    }
  }
  if (shouldRender) render();
}

function crsDetectFileType(filename) {
  var ext = (String(filename || "").split(".").pop() || "PDF").toUpperCase();
  if (ext === "PPTX" || ext === "PPT") return "Slide";
  if (ext === "MP3" || ext === "WAV" || ext === "M4A") return "Audio";
  if (ext === "MP4" || ext === "MOV" || ext === "MKV") return "Video";
  if (ext === "DOCX" || ext === "DOC") return "DOCX";
  if (ext === "XLSX" || ext === "XLS" || ext === "CSV") return "XLSX";
  if (ext === "PNG" || ext === "JPG" || ext === "JPEG" || ext === "WEBP") return "IMG";
  if (ext === "ZIP" || ext === "RAR" || ext === "7Z") return "ZIP";
  return "PDF";
}

function crsFormatBytes(bytes) {
  var b = Number(bytes) || 0;
  if (!b) return "2.1 MB";
  if (b < 1024 * 1024) return Math.max(1, Math.round(b / 1024)) + " KB";
  return (b / (1024 * 1024)).toFixed(1) + " MB";
}

function crsOpenUploadMaterialModal(opts) {
  opts = opts || {};
  var st = crsEnsureState();
  var selCourses = {};
  if (opts.courseId) selCourses[opts.courseId] = true;
  st.matModal = {
    category: opts.category || "lecture",
    title: "",
    files: [],
    folders: [],
    targetCourseId: opts.courseId || "",
    selectedCourses: selCourses,
    fromCourseForm: !!opts.fromCourseForm,
    errors: {}
  };
  crsRenderUploadMaterialModal();
}

function crsMatSet(field, val, rerender) {
  var st = crsEnsureState();
  if (!st.matModal) return;
  st.matModal[field] = val;
  if (st.matModal.errors) delete st.matModal.errors[field];
  if (rerender) crsRenderUploadMaterialModal();
}

function crsMatHandleFiles(inputEl) {
  var st = crsEnsureState();
  if (!st.matModal || !inputEl || !inputEl.files || !inputEl.files.length) return;
  for (var i = 0; i < inputEl.files.length; i++) {
    var f = inputEl.files[i];
    st.matModal.files.push({
      id: "MAT-" + Date.now() + "-" + i,
      name: f.name,
      type: crsDetectFileType(f.name),
      size: crsFormatBytes(f.size),
      bytes: f.size || 0
    });
  }
  if (!st.matModal.title && st.matModal.files.length === 1 && !st.matModal.folders.length) {
    st.matModal.title = st.matModal.files[0].name.replace(/\.[^.]+$/, "");
  }
  try { inputEl.value = ""; } catch (ex) {}
  delete st.matModal.errors.files;
  crsRenderUploadMaterialModal();
}

function crsMatHandleFolder(inputEl) {
  var st = crsEnsureState();
  if (!st.matModal || !inputEl || !inputEl.files || !inputEl.files.length) return;
  var groups = {};
  var order = [];
  for (var i = 0; i < inputEl.files.length; i++) {
    var f = inputEl.files[i];
    var rel = f.webkitRelativePath || f.name;
    // Bỏ qua các file hệ thống ẩn (.DS_Store, Thumbs.db)
    if (/(^|\/)(\.DS_Store|Thumbs\.db|desktop\.ini)$/i.test(rel)) continue;
    var rootName = rel.indexOf("/") !== -1 ? rel.split("/")[0] : "Thư mục học liệu";
    if (!groups[rootName]) {
      groups[rootName] = { name: rootName, files: [], totalBytes: 0 };
      order.push(rootName);
    }
    var subPath = rel.indexOf("/") !== -1 ? rel.slice(rootName.length + 1) : f.name;
    groups[rootName].files.push({
      name: f.name,
      relativePath: subPath || f.name,
      type: crsDetectFileType(f.name),
      size: crsFormatBytes(f.size),
      bytes: f.size || 0
    });
    groups[rootName].totalBytes += (f.size || 0);
  }
  st.matModal.folders = st.matModal.folders || [];
  order.forEach(function (rootName, gi) {
    var g = groups[rootName];
    if (!g.files.length) return;
    st.matModal.folders.push({
      id: "FLD-" + Date.now() + "-" + gi,
      name: g.name,
      fileCount: g.files.length,
      totalBytes: g.totalBytes,
      size: crsFormatBytes(g.totalBytes),
      files: g.files
    });
  });
  if (!st.matModal.title && order.length === 1) {
    st.matModal.title = order[0];
  }
  try { inputEl.value = ""; } catch (ex) {}
  delete st.matModal.errors.files;
  crsRenderUploadMaterialModal();
}

function crsMatRemoveFolder(idx) {
  var st = crsEnsureState();
  if (!st.matModal || !st.matModal.folders) return;
  st.matModal.folders.splice(idx, 1);
  crsRenderUploadMaterialModal();
}

function crsMatRemoveFile(idx) {
  var st = crsEnsureState();
  if (!st.matModal) return;
  st.matModal.files.splice(idx, 1);
  crsRenderUploadMaterialModal();
}

function crsMatToggleClass(classId) {
  var st = crsEnsureState();
  if (!st.matModal) return;
  st.matModal.selectedClasses = st.matModal.selectedClasses || {};
  if (st.matModal.selectedClasses[classId]) delete st.matModal.selectedClasses[classId];
  else st.matModal.selectedClasses[classId] = true;
  delete st.matModal.errors.target;
  crsRenderUploadMaterialModal();
}

function crsMatGetFilteredClasses(m) {
  return (DB.classes || []).filter(function (c) {
    if (c.ended || (typeof clsGetStatus === "function" && clsGetStatus(c) === "ended")) return false;
    if (m.filterLevel !== "all") {
      var lvObj = (DB.courses || []).find(function (co) { return co.name === c.level; });
      if (!lvObj || lvObj.levelKey !== m.filterLevel) return false;
    }
    if (m.filterCourse !== "all" && c.level !== m.filterCourse) return false;
    if ((m.searchClass || "").trim()) {
      var kw = m.searchClass.trim().toLowerCase();
      var hay = (c.name + " " + c.id + " " + (c.level || "")).toLowerCase();
      if (hay.indexOf(kw) === -1) return false;
    }
    return true;
  });
}

function crsMatToggleSelectAllClasses() {
  var st = crsEnsureState();
  var m = st.matModal;
  if (!m) return;
  var list = crsMatGetFilteredClasses(m);
  var allSel = list.length > 0 && list.every(function (c) { return !!m.selectedClasses[c.id]; });
  list.forEach(function (c) {
    if (allSel) delete m.selectedClasses[c.id];
    else m.selectedClasses[c.id] = true;
  });
  delete m.errors.target;
  crsRenderUploadMaterialModal();
}

function crsMatToggleCourse(courseId) {
  var st = crsEnsureState();
  if (!st.matModal) return;
  st.matModal.selectedCourses = st.matModal.selectedCourses || {};
  if (st.matModal.selectedCourses[courseId]) delete st.matModal.selectedCourses[courseId];
  else st.matModal.selectedCourses[courseId] = true;
  if (st.matModal.errors) delete st.matModal.errors.target;
  crsRenderUploadMaterialModal();
}

function crsMatToggleSelectAllCourses() {
  var st = crsEnsureState();
  var m = st.matModal;
  if (!m) return;
  var all = DB.courses || [];
  m.selectedCourses = m.selectedCourses || {};
  var allSel = all.length > 0 && all.every(function (c) { return !!m.selectedCourses[c.id]; });
  all.forEach(function (c) {
    if (allSel) delete m.selectedCourses[c.id];
    else m.selectedCourses[c.id] = true;
  });
  if (m.errors) delete m.errors.target;
  crsRenderUploadMaterialModal();
}

function crsMatSubmit(e) {
  if (e) e.preventDefault();
  var st = crsEnsureState();
  var m = st.matModal;
  if (!m) return;
  var errs = {};
  var title = String(m.title || "").trim();
  var hasFiles = m.files && m.files.length > 0;
  var hasFolders = m.folders && m.folders.length > 0;
  if (!title) errs.title = "Vui lòng nhập tên tài liệu hoặc thư mục lưu trữ";
  if (!hasFiles && !hasFolders) errs.files = "Vui lòng chọn ít nhất 1 tệp hoặc 1 thư mục tải lên";
  var selCourseIds = Object.keys(m.selectedCourses || {}).filter(function (k) { return m.selectedCourses[k]; });
  if (!m.fromCourseForm && !selCourseIds.length) {
    errs.target = "Vui lòng chọn ít nhất 1 khóa học áp dụng";
  }
  m.errors = errs;
  if (Object.keys(errs).length > 0) {
    crsRenderUploadMaterialModal();
    return;
  }

  var catObj = CRS_MATERIAL_CATEGORIES.find(function (c) { return c.key === m.category; });
  var catLabel = catObj ? catObj.title : "Tài liệu học tập / Bài giảng";
  var createdItems = [];

  (m.folders || []).forEach(function (fld, fi) {
    createdItems.push({
      id: "MAT-FLD-" + Date.now() + "-" + fi,
      name: (m.folders.length === 1 && !hasFiles) ? title : (title + " – " + fld.name),
      type: "Folder",
      isFolder: true,
      category: m.category,
      categoryLabel: catLabel,
      size: fld.size,
      fileCount: fld.files.length,
      files: fld.files.map(function (cf) {
        return { name: cf.name, relativePath: cf.relativePath || cf.name, type: cf.type, size: cf.size };
      })
    });
  });

  if (m.files && m.files.length === 1) {
    var singleF = m.files[0];
    createdItems.push({
      id: "MAT-" + Date.now() + "-0",
      name: !hasFolders
        ? (title + (/\.[a-z0-9]{2,5}$/i.test(title) ? "" : ("." + singleF.name.split(".").pop())))
        : (title + " – " + singleF.name),
      type: singleF.type,
      category: m.category,
      categoryLabel: catLabel,
      size: singleF.size
    });
  } else if (m.files && m.files.length > 1) {
    var totalMultiBytes = m.files.reduce(function (acc, cf) { return acc + (cf.bytes || 0); }, 0);
    createdItems.push({
      id: "MAT-FLD-" + Date.now() + "-multi",
      name: !hasFolders ? title : (title + " (Tệp đính kèm)"),
      type: "Folder",
      isFolder: true,
      category: m.category,
      categoryLabel: catLabel,
      size: crsFormatBytes(totalMultiBytes),
      fileCount: m.files.length,
      files: m.files.map(function (cf) {
        return { name: cf.name, relativePath: cf.name, type: cf.type, size: cf.size, bytes: cf.bytes || 0 };
      })
    });
  }

  if (m.fromCourseForm && st.draft) {
    createdItems.forEach(function (it) { st.draft.materials.push(it); });
    st.draft.notice = null;
    st.draft.errors = [];
    if (st.draft.matCategoryFilter && st.draft.matCategoryFilter !== "all" && st.draft.matCategoryFilter !== m.category) {
      st.draft.matCategoryFilter = "all";
    }
    UI.modal = null;
    st.matModal = null;
    toast("Đã thêm " + createdItems.length + " học liệu vào nhóm \"" + catLabel + "\".");
    render();
    return;
  }

  var updatedNames = [];
  selCourseIds.forEach(function (cid) {
    var targetCrs = crsGet(cid);
    if (!targetCrs) return;
    targetCrs.materials = targetCrs.materials || [];
    var oldCount = targetCrs.materials.length;
    createdItems.forEach(function (it, i) {
      targetCrs.materials.push(Object.assign({}, it, { id: "MAT-" + Date.now() + "-" + cid + "-" + i }));
    });
    var oldV = targetCrs.version || 1;
    targetCrs.version = oldV + 1;
    targetCrs.updatedAt = Date.now();
    targetCrs.updatedBy = currentUser() ? currentUser().id : "GVT001";
    crsAddAuditLog({
      courseId: targetCrs.id,
      courseName: targetCrs.name,
      actionType: "edit",
      versionLabel: "v" + oldV + " → v" + targetCrs.version,
      summary: "Tải lên " + createdItems.length + " học liệu (" + catLabel + ") dùng chung cho các lớp mở mới của khóa",
      changes: [{ field: "Tài liệu khóa học", oldVal: oldCount + " tài liệu", newVal: targetCrs.materials.length + " tài liệu (+ " + title + ")" }],
      by: currentUser() ? currentUser().id : "GVT001"
    });
    updatedNames.push(targetCrs.name);
  });

  saveDB(DB);
  UI.modal = null;
  st.matModal = null;
  toast("Đã lưu " + createdItems.length + " học liệu vào " + updatedNames.length + " khóa học (" + updatedNames.join(", ") + ").");
  render();
}

function crsRenderUploadMaterialModal() {
  var st = crsEnsureState();
  var m = st.matModal;
  if (!m) return;
  var errs = m.errors || {};
  var activeCourseName = m.fromCourseForm
    ? ((st.draft && st.draft.name) || (m.targetCourseId && crsGet(m.targetCourseId) ? crsGet(m.targetCourseId).name : "Khóa học đang thao tác"))
    : "";
  var folders = m.folders || [];
  var files = m.files || [];
  var hasUploads = folders.length > 0 || files.length > 0;

  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this){UI.courses.matModal=null;closeModal();}">' +
      '<div class="modal-box crs-up-modal">' +
        '<div class="crs-up-head">' +
          '<div class="crs-up-title">' + ic("upload", "ic-sm") + '<span>Thêm học liệu mới</span>' + (activeCourseName ? '<span class="chip chip-ok" style="font-size:11.5px;margin-left:4px;">' + esc(activeCourseName) + '</span>' : '') + '</div>' +
          '<button type="button" class="icon-btn" onclick="UI.courses.matModal=null;closeModal()" aria-label="Đóng">' + ic("x") + '</button>' +
        '</div>' +
        '<form class="crs-up-body" onsubmit="crsMatSubmit(event)" novalidate>' +
          '<div class="crs-up-sec-label">1. Chọn loại học liệu <span style="color:var(--danger)">*</span></div>' +
          '<div class="crs-up-cat-grid">' +
            CRS_MATERIAL_CATEGORIES.map(function (cat) {
              var active = m.category === cat.key;
              return (
                '<button type="button" class="crs-up-cat-card ' + (active ? "active" : "") + '" onclick="crsMatSet(\'category\',\'' + cat.key + '\',true)">' +
                  '<div class="crs-up-cat-top">' +
                    '<span class="crs-up-cat-ic">' + ic(cat.icon, "ic-sm") + '</span>' +
                    '<span class="crs-up-cat-name">' + esc(cat.title) + '</span>' +
                    (active ? '<span class="crs-up-cat-chk">' + ic("check", "ic-sm") + '</span>' : '') +
                  '</div>' +
                  '<div class="crs-up-cat-desc">' + esc(cat.desc) + '</div>' +
                '</button>'
              );
            }).join("") +
          '</div>' +

          '<div class="crs-up-sec-label mt-14">2. Tên tài liệu / Thư mục lưu trữ <span style="color:var(--danger)">*</span></div>' +
          '<input id="crs-mat-title" class="input ' + (errs.title ? "is-error" : "") + '" placeholder="VD: Bài giảng Unit 1 - Reading / Giáo trình Mindset for IELTS..." value="' + esc(m.title) + '" oninput="crsMatSet(\'title\',this.value,false)">' +
          (errs.title ? '<div class="field-error show">' + ic("alert", "ic-sm") + '<span>' + esc(errs.title) + '</span></div>' : '') +

          '<div class="crs-up-sec-label mt-14">3. Chọn tệp hoặc thư mục tải lên (PDF, Word, Excel, Slide, Audio, Ảnh...) <span style="color:var(--danger)">*</span></div>' +
          '<div class="crs-up-file-row">' +
            '<label class="crs-up-dashed-btn">' +
              ic("upload", "ic-sm") + ' <span>Chọn tệp từ máy tính (có thể chọn nhiều tệp)</span>' +
              '<input type="file" multiple accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.mp3,.wav,.m4a,.mp4,.png,.jpg,.jpeg,.zip" style="display:none;" onchange="crsMatHandleFiles(this)">' +
            '</label>' +
            '<label class="crs-up-dashed-btn folder-btn">' +
              ic("folder", "ic-sm") + ' <span>Chọn cả thư mục (Folder)</span>' +
              '<input type="file" webkitdirectory directory multiple style="display:none;" onchange="crsMatHandleFolder(this)">' +
            '</label>' +
          '</div>' +
          (hasUploads
            ? '<div class="crs-up-file-list">' +
                folders.map(function (fld, fidx) {
                  return (
                    '<div class="crs-up-folder-card">' +
                      '<div class="crs-up-folder-head">' +
                        '<span class="crs-mat-type-badge type-folder" style="min-width:34px;height:28px;">' + ic("folder", "ic-sm") + '</span>' +
                        '<div style="flex:1;min-width:0;">' +
                          '<div style="font-weight:700;font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(fld.name) + '</div>' +
                          '<div class="text-muted" style="font-size:11px;">Thư mục · ' + fld.files.length + ' tệp · ' + esc(fld.size) + '</div>' +
                        '</div>' +
                        '<button type="button" class="tbl-icon-btn danger" onclick="crsMatRemoveFolder(' + fidx + ')" title="Gỡ thư mục">' + ic("x") + '</button>' +
                      '</div>' +
                      '<div class="crs-up-folder-files">' +
                        fld.files.slice(0, 8).map(function (cf) {
                          return '<div class="crs-mat-folder-file-row"><span class="chip chip-muted" style="padding:1px 6px;font-size:10.5px;">' + esc(cf.type) + '</span><span class="crs-folder-file-path" title="' + esc(cf.relativePath) + '">' + esc(cf.relativePath) + '</span><span class="text-muted" style="font-size:11px;">' + esc(cf.size) + '</span></div>';
                        }).join("") +
                        (fld.files.length > 8 ? '<div class="text-muted" style="font-size:11px;padding:3px 2px;">… và ' + (fld.files.length - 8) + ' tệp khác trong thư mục</div>' : '') +
                      '</div>' +
                    '</div>'
                  );
                }).join("") +
                files.map(function (f, idx) {
                  return (
                    '<div class="crs-up-file-item">' +
                      '<span class="chip chip-ok">' + esc(f.type) + '</span>' +
                      '<b style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(f.name) + '</b>' +
                      '<span class="text-muted">' + esc(f.size) + '</span>' +
                      '<button type="button" class="tbl-icon-btn danger" onclick="crsMatRemoveFile(' + idx + ')" title="Gỡ tệp">' + ic("x") + '</button>' +
                    '</div>'
                  );
                }).join("") +
              '</div>'
            : '<div class="text-muted" style="font-size:12px;margin-top:6px;">Chưa chọn tệp hoặc thư mục nào. Hỗ trợ tải lẻ nhiều tệp hoặc chọn nguyên thư mục (tự giữ danh sách tệp bên trong).</div>') +
          (errs.files ? '<div class="field-error show">' + ic("alert", "ic-sm") + '<span>' + esc(errs.files) + '</span></div>' : '') +

          (!m.fromCourseForm
            ? (function () {
                var allC = DB.courses || [];
                var selMap = m.selectedCourses || {};
                var selCnt = allC.filter(function (co) { return !!selMap[co.id]; }).length;
                var allChecked = allC.length > 0 && selCnt === allC.length;
                return (
                  '<div class="crs-up-sec-label mt-14">4. Chọn khóa học áp dụng (có thể chọn nhiều khóa) <span style="color:var(--danger)">*</span></div>' +
                  '<div class="crs-up-scope-box">' +
                    '<div class="flex items-center justify-between mb-6" style="font-size:12.5px;">' +
                      '<b>Danh sách khóa học (' + selCnt + '/' + allC.length + ' đã chọn):</b>' +
                      '<button type="button" class="btn-link" style="font-size:12px;font-weight:700;" onclick="crsMatToggleSelectAllCourses()">' + (allChecked ? "Bỏ chọn tất cả" : ("Chọn tất cả (" + allC.length + " khóa)")) + '</button>' +
                    '</div>' +
                    '<div class="crs-up-cls-list">' +
                      allC.map(function (co) {
                        var checked = !!selMap[co.id];
                        return (
                          '<label class="crs-up-cls-row ' + (checked ? "selected" : "") + '">' +
                            '<input type="checkbox" ' + (checked ? "checked" : "") + ' onchange="crsMatToggleCourse(\'' + esc(co.id) + '\')">' +
                            '<span class="crs-up-cls-name">' + esc(co.name) + '</span>' +
                            '<span class="chip chip-muted" style="font-size:11px;padding:2px 8px;">Mục tiêu ' + esc(co.targetScore || "—") + ' · ' + co.totalSessions + ' buổi</span>' +
                            '<span class="crs-up-cls-code">' + esc(co.id) + '</span>' +
                          '</label>'
                        );
                      }).join("") +
                    '</div>' +
                    '<div class="text-muted" style="font-size:11.5px;margin-top:7px;">Toàn bộ các lớp mở mới thuộc các khóa học đã chọn sẽ tự động dùng chung bộ học liệu này.</div>' +
                  '</div>' +
                  (errs.target ? '<div class="field-error show mt-8">' + ic("alert", "ic-sm") + '<span>' + esc(errs.target) + '</span></div>' : '')
                );
              })()
            : '') +

          '<div class="crs-up-foot">' +
            '<button type="button" class="btn btn-ghost" onclick="UI.courses.matModal=null;closeModal()">Hủy</button>' +
            '<button type="submit" class="btn btn-primary">' + ic("upload", "ic-sm") + ' Lưu học liệu</button>' +
          '</div>' +
        '</form>' +
      '</div>' +
    '</div>';
  render();
}

function crsGetMaterialCategoryKey(m) {
  if (m && (m.category === "lecture" || m.category === "textbook" || m.category === "practice")) {
    return m.category;
  }
  var lbl = String((m && m.categoryLabel) || "").toLowerCase();
  if (lbl.indexOf("giáo trình") !== -1) return "textbook";
  if (lbl.indexOf("bộ đề") !== -1) return "practice";
  if (lbl.indexOf("bài giảng") !== -1) return "lecture";
  var n = String((m && m.name) || "").toLowerCase();
  if (n.indexOf("giáo trình") !== -1 || n.indexOf("cambridge") !== -1 || n.indexOf("mindset") !== -1) return "textbook";
  if (n.indexOf("bộ đề") !== -1 || n.indexOf("bài tập") !== -1 || n.indexOf("workbook") !== -1 || n.indexOf("bank") !== -1 || n.indexOf("mock") !== -1 || n.indexOf("đáp án") !== -1) return "practice";
  return "lecture";
}

function crsInferMaterialCategory(m) {
  var key = crsGetMaterialCategoryKey(m);
  var found = CRS_MATERIAL_CATEGORIES.find(function (c) { return c.key === key; });
  return found ? found.title : "Tài liệu học tập / Bài giảng";
}

function crsToggleFolderExpand(matId) {
  var d = crsEnsureState().draft;
  if (!d) return;
  d.expandedFolders = d.expandedFolders || {};
  if (d.expandedFolders[matId]) delete d.expandedFolders[matId];
  else d.expandedFolders[matId] = true;
  render();
}

function crsSetMatCategoryFilter(catKey) {
  var d = crsEnsureState().draft;
  if (!d) return;
  d.matCategoryFilter = catKey || "all";
  render();
}

function crsSetMatSearch(val) {
  var d = crsEnsureState().draft;
  if (!d) return;
  d.matSearch = val || "";
  render();
}

function crsToggleMatGroupCollapse(catKey) {
  var d = crsEnsureState().draft;
  if (!d) return;
  d.collapsedGroups = d.collapsedGroups || {};
  if (d.collapsedGroups[catKey]) delete d.collapsedGroups[catKey];
  else d.collapsedGroups[catKey] = true;
  render();
}

function crsToggleEditMatIdx(idx) {
  var d = crsEnsureState().draft;
  if (!d) return;
  d.editingMatIdx = (d.editingMatIdx === idx) ? null : idx;
  render();
}
function crsDraftUploadMaterial(inputEl) {
  var d = crsEnsureState().draft;
  if (!d) return;
  if (inputEl && inputEl.files && inputEl.files[0]) {
    var f = inputEl.files[0];
    var ext = (f.name.split(".").pop() || "PDF").toUpperCase();
    var mType = ext === "PPTX" || ext === "PPT" ? "Slide" : ext === "MP3" || ext === "WAV" ? "Audio" : ext === "MP4" ? "Video" : ext === "DOCX" || ext === "DOC" ? "DOCX" : "PDF";
    var sizeMb = f.size ? ((f.size / (1024 * 1024)).toFixed(1) + " MB") : "2.4 MB";
    d.materials.push({
      id: "MAT-" + Date.now() + "-" + Math.floor(Math.random() * 99),
      name: f.name,
      type: mType,
      size: sizeMb
    });
    d.errors = [];
    render();
  }
}

function crsDraftAddQuickMaterial(libIdx) {
  var d = crsEnsureState().draft;
  var lib = CRS_LIBRARY_MATERIALS[libIdx];
  if (!d || !lib) return;
  if (d.materials.some(function (m) { return m.name.toLowerCase() === lib.name.toLowerCase(); })) {
    return toast("Tài liệu này đã có trong danh sách của khóa học.", "warn");
  }
  d.materials.push({
    id: "MAT-" + Date.now() + "-" + libIdx,
    name: lib.name,
    type: lib.type,
    size: lib.size
  });
  d.errors = [];
  render();
}

function crsDraftAddCustomMaterial() {
  var d = crsEnsureState().draft;
  if (!d) return;
  var name = String(d.newMatName || "").trim();
  if (!name) {
    toast("Vui lòng nhập tên tài liệu trước khi thêm.", "warn");
    return;
  }
  d.materials.push({
    id: "MAT-" + Date.now(),
    name: name,
    type: d.newMatType || "PDF",
    size: "2.1 MB"
  });
  d.newMatName = "";
  d.errors = [];
  render();
}

function crsDraftUpdateMaterial(idx, field, val, shouldRender) {
  var d = crsEnsureState().draft;
  if (!d || !d.materials[idx]) return;
  d.materials[idx][field] = val;
  d.notice = null;
  d.errors = [];
  if (field === "category") {
    var catObj = CRS_MATERIAL_CATEGORIES.find(function (c) { return c.key === val; });
    if (catObj) d.materials[idx].categoryLabel = catObj.title;
  }
  if (shouldRender) render();
}

function crsDraftReplaceMaterialFile(idx, inputEl) {
  var d = crsEnsureState().draft;
  if (!d || !d.materials[idx] || !inputEl || !inputEl.files || !inputEl.files.length) return;
  var m = d.materials[idx];
  var picked = [];
  var pickedBytes = 0;
  for (var i = 0; i < inputEl.files.length; i++) {
    var f = inputEl.files[i];
    picked.push({
      name: f.name,
      relativePath: f.name,
      type: crsDetectFileType(f.name),
      size: crsFormatBytes(f.size),
      bytes: f.size || 0
    });
    pickedBytes += (f.size || 0);
  }
  if (m.isFolder || m.type === "Folder") {
    m.files = (Array.isArray(m.files) ? m.files : []).concat(picked);
    m.fileCount = m.files.length;
    var totalB = m.files.reduce(function (acc, cf) { return acc + (cf.bytes || 0); }, 0);
    if (totalB > 0) m.size = crsFormatBytes(totalB);
    toast("Đã thêm " + picked.length + " tệp vào thư mục \"" + m.name + "\".");
  } else if (picked.length === 1) {
    var single = picked[0];
    m.name = single.name;
    m.type = single.type;
    m.size = single.size;
    m.isFolder = false;
    delete m.files;
    delete m.fileCount;
    toast("Đã thay thế tệp \"" + single.name + "\".");
  } else {
    // Chọn nhiều tệp -> chuyển thành bộ tệp / thư mục
    m.isFolder = true;
    m.type = "Folder";
    m.files = picked;
    m.fileCount = picked.length;
    m.size = crsFormatBytes(pickedBytes);
    if (/\.[a-z0-9]{2,5}$/i.test(m.name || "")) {
      m.name = m.name.replace(/\.[^.]+$/, "");
    }
    toast("Đã cập nhật " + picked.length + " tệp cho học liệu \"" + m.name + "\".");
  }
  try { inputEl.value = ""; } catch (ex) {}
  render();
}

function crsDraftRemoveFolderChild(idx, childIdx) {
  var d = crsEnsureState().draft;
  if (!d || !d.materials[idx] || !Array.isArray(d.materials[idx].files)) return;
  var m = d.materials[idx];
  m.files.splice(childIdx, 1);
  m.fileCount = m.files.length;
  var totalB = m.files.reduce(function (acc, cf) { return acc + (cf.bytes || 0); }, 0);
  if (totalB > 0) m.size = crsFormatBytes(totalB);
  render();
}

function crsDraftReplaceMaterialFolder(idx, inputEl) {
  var d = crsEnsureState().draft;
  if (!d || !d.materials[idx] || !inputEl || !inputEl.files || !inputEl.files.length) return;
  var files = [];
  var totalBytes = 0;
  var rootName = "";
  for (var i = 0; i < inputEl.files.length; i++) {
    var f = inputEl.files[i];
    var rel = f.webkitRelativePath || f.name;
    if (/(^|\/)(\.DS_Store|Thumbs\.db|desktop\.ini)$/i.test(rel)) continue;
    if (!rootName) rootName = rel.indexOf("/") !== -1 ? rel.split("/")[0] : "Thư mục học liệu";
    var subPath = rel.indexOf("/") !== -1 ? rel.slice(rootName.length + 1) : f.name;
    files.push({
      name: f.name,
      relativePath: subPath || f.name,
      type: crsDetectFileType(f.name),
      size: crsFormatBytes(f.size)
    });
    totalBytes += (f.size || 0);
  }
  if (!files.length) return;
  var m = d.materials[idx];
  m.name = rootName;
  m.type = "Folder";
  m.isFolder = true;
  m.files = files;
  m.fileCount = files.length;
  m.size = crsFormatBytes(totalBytes);
  try { inputEl.value = ""; } catch (ex) {}
  toast("Đã thay thế thư mục \"" + rootName + "\" (" + files.length + " tệp).");
  render();
}

function crsDraftRemoveMaterial(idx) {
  var d = crsEnsureState().draft;
  if (!d) return;
  d.materials.splice(idx, 1);
  if (d.editingMatIdx === idx) d.editingMatIdx = null;
  else if (d.editingMatIdx != null && d.editingMatIdx > idx) d.editingMatIdx--;
  UI.modal = null;
  render();
}

function crsConfirmRemoveDraftMaterial(idx) {
  var d = crsEnsureState().draft;
  if (!d || !d.materials[idx]) return;
  var m = d.materials[idx];
  var isFld = !!(m.isFolder || m.type === "Folder");
  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="popup-alert-box">' +
        '<button type="button" class="popup-close-x" onclick="closeModal()" aria-label="Đóng">' + ic("x") + '</button>' +
        '<div class="popup-icon-circle">' + ic("trash", "ic-lg") + '</div>' +
        '<h3>Xác nhận xóa học liệu?</h3>' +
        '<p>Bạn có chắc chắn muốn gỡ ' + (isFld ? 'thư mục' : 'tệp') + ' <b>' + esc(m.name) + '</b> khỏi danh sách tài liệu của khóa học?</p>' +
        '<div class="popup-alert-actions">' +
          '<button type="button" class="btn btn-ghost" onclick="closeModal()">Hủy</button>' +
          '<button type="button" class="btn btn-danger" onclick="crsDraftRemoveMaterial(' + idx + ');toast(\'Đã gỡ học liệu khỏi khóa học.\')">' + ic("trash", "ic-sm") + ' Xóa học liệu</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  render();
}

function crsConfirmRemoveCourseMaterial(courseId, matIdx) {
  var u = currentUser();
  if (!crsCanManage(u)) return;
  var c = crsGet(courseId);
  if (!c || !c.materials || !c.materials[matIdx]) return;
  var m = c.materials[matIdx];
  var isFld = !!(m.isFolder || m.type === "Folder");
  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="popup-alert-box">' +
        '<button type="button" class="popup-close-x" onclick="closeModal()" aria-label="Đóng">' + ic("x") + '</button>' +
        '<div class="popup-icon-circle">' + ic("trash", "ic-lg") + '</div>' +
        '<h3>Xác nhận xóa học liệu?</h3>' +
        '<p>Bạn có chắc chắn muốn xóa ' + (isFld ? 'thư mục' : 'tệp') + ' <b>' + esc(m.name) + '</b> khỏi khóa học <b>' + esc(c.name) + '</b>? Thay đổi áp dụng cho các lớp mở mới.</p>' +
        '<div class="popup-alert-actions">' +
          '<button type="button" class="btn btn-ghost" onclick="closeModal()">Hủy</button>' +
          '<button type="button" class="btn btn-danger" onclick="crsExecuteRemoveCourseMaterial(\'' + esc(courseId) + '\',' + matIdx + ')">' + ic("trash", "ic-sm") + ' Xóa học liệu</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  render();
}

function crsExecuteRemoveCourseMaterial(courseId, matIdx) {
  var u = currentUser();
  if (!crsCanManage(u)) return;
  var c = crsGet(courseId);
  if (!c || !c.materials || !c.materials[matIdx]) return;
  var removed = c.materials[matIdx];
  var oldCnt = c.materials.length;
  c.materials.splice(matIdx, 1);
  var oldVer = c.version || 1;
  c.version = oldVer + 1;
  c.updatedAt = Date.now();
  c.updatedBy = u.id;
  crsAddAuditLog({
    courseId: c.id,
    courseName: c.name,
    actionType: "edit",
    versionLabel: "v" + oldVer + " → v" + c.version,
    summary: "Xóa học liệu \"" + removed.name + "\" khỏi khóa học (áp dụng cho các lớp mở mới)",
    changes: [{ field: "Tài liệu khóa học", oldVal: oldCnt + " tài liệu", newVal: c.materials.length + " tài liệu (- " + removed.name + ")" }],
    by: u.id
  });
  saveDB(DB);
  UI.modal = null;
  toast("Đã xóa học liệu \"" + removed.name + "\" khỏi khóa học.");
  render();
}

function crsGetMaterialByRef(source, courseId, idx) {
  if (source === "draft") {
    var d = crsEnsureState().draft;
    return (d && d.materials && d.materials[idx]) ? { mat: d.materials[idx], courseName: d.name || "Khóa học" } : null;
  }
  var c = crsGet(courseId);
  return (c && c.materials && c.materials[idx]) ? { mat: c.materials[idx], courseName: c.name } : null;
}

function crsDownloadMaterial(source, courseId, idx, childIdx) {
  var ref = crsGetMaterialByRef(source, courseId, idx);
  if (!ref || !ref.mat) return;
  var m = ref.mat;
  var targetName = m.name;
  var lines = [
    "SkillUp Academy - Học liệu khóa học",
    "Khóa học: " + ref.courseName,
    "Nhóm học liệu: " + crsInferMaterialCategory(m),
    "Tên tài liệu: " + m.name,
    "Định dạng: " + (m.isFolder ? "Thư mục" : (m.type || "PDF")),
    "Dung lượng: " + (m.size || "—")
  ];
  if (childIdx != null && Array.isArray(m.files) && m.files[childIdx]) {
    var cf = m.files[childIdx];
    targetName = cf.name;
    lines.push("Tệp con: " + (cf.relativePath || cf.name) + " (" + cf.size + ")");
  } else if (m.isFolder && Array.isArray(m.files) && m.files.length) {
    lines.push("Danh sách tệp trong thư mục (" + m.files.length + " tệp):");
    m.files.forEach(function (f, i) {
      lines.push((i + 1) + ". " + (f.relativePath || f.name) + " [" + f.type + " · " + f.size + "]");
    });
    if (!/\.[a-z0-9]{2,5}$/i.test(targetName)) targetName = targetName + ".txt";
  }
  try {
    if (typeof Blob !== "undefined" && typeof URL !== "undefined" && URL.createObjectURL) {
      var blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = targetName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} }, 1000);
    }
  } catch (ex) {}
  toast("Đang tải xuống \"" + targetName + "\"...");
}

function crsPreviewMaterial(source, courseId, idx) {
  var ref = crsGetMaterialByRef(source, courseId, idx);
  if (!ref || !ref.mat) return;
  var m = ref.mat;
  var isFld = !!(m.isFolder || m.type === "Folder");
  var catLbl = crsInferMaterialCategory(m);
  var childFiles = Array.isArray(m.files) ? m.files : [];
  var closeAct = 'closeModal()';

  var bodyHtml = "";
  if (isFld) {
    bodyHtml =
      '<div class="crs-prev-box">' +
        '<div class="flex items-center justify-between mb-10">' +
          '<b>Danh sách tệp trong thư mục (' + (childFiles.length || m.fileCount || 0) + ' tệp)</b>' +
          '<span class="text-muted" style="font-size:12px;">Tổng dung lượng: ' + esc(m.size || "—") + '</span>' +
        '</div>' +
        (childFiles.length
          ? '<div class="crs-mat-folder-files" style="max-height:280px;">' +
              childFiles.map(function (cf, cIdx) {
                return (
                  '<div class="crs-mat-folder-file-row" style="padding:5px 4px;border-bottom:1px dashed #ebf2ee;">' +
                    '<span class="chip chip-ok" style="padding:1px 7px;font-size:10.5px;">' + esc(cf.type) + '</span>' +
                    '<span class="crs-folder-file-path" title="' + esc(cf.relativePath || cf.name) + '">' + esc(cf.relativePath || cf.name) + '</span>' +
                    '<span class="text-muted" style="font-size:11.5px;">' + esc(cf.size) + '</span>' +
                    '<button type="button" class="tbl-icon-btn" style="width:26px;height:26px;" onclick="crsDownloadMaterial(\'' + source + '\',\'' + esc(courseId || "") + '\',' + idx + ',' + cIdx + ')" title="Tải tệp này">' + ic("download") + '</button>' +
                  '</div>'
                );
              }).join("") +
            '</div>'
          : '<div class="text-muted text-sm">Thư mục chưa có danh sách tệp chi tiết.</div>') +
      '</div>';
  } else if (m.type === "Audio") {
    bodyHtml =
      '<div class="crs-prev-box crs-prev-audio">' +
        '<div class="crs-prev-audio-head">' +
          '<span class="crs-mat-type-badge type-audio">Audio</span>' +
          '<div><b>' + esc(m.name) + '</b><div class="text-muted" style="font-size:12px;">' + esc(catLbl) + ' · ' + esc(m.size || "—") + ' · Chuẩn phòng thi IELTS Listening</div></div>' +
        '</div>' +
        '<div class="crs-prev-audio-bar">' +
          '<span class="text-muted" style="font-size:11.5px;">00:00</span>' +
          '<div class="crs-prev-audio-track"><div class="crs-prev-audio-fill"></div></div>' +
          '<span class="text-muted" style="font-size:11.5px;">28:40</span>' +
        '</div>' +
      '</div>';
  } else {
    bodyHtml =
      '<div class="crs-prev-box crs-prev-doc">' +
        '<div class="crs-prev-doc-sheet">' +
          '<div class="crs-prev-doc-kicker">SKILLUP ACADEMY · ' + esc(ref.courseName.toUpperCase()) + '</div>' +
          '<div class="crs-prev-doc-title">' + esc(m.name) + '</div>' +
          '<div class="crs-prev-doc-meta">Phân loại: <b>' + esc(catLbl) + '</b> · Định dạng: <b>' + esc(m.type || "PDF") + '</b> · Dung lượng: <b>' + esc(m.size || "—") + '</b></div>' +
          '<div class="crs-prev-doc-lines">' +
            '<div class="crs-prev-line w-90"></div>' +
            '<div class="crs-prev-line w-100"></div>' +
            '<div class="crs-prev-line w-80"></div>' +
            '<div class="crs-prev-line w-95"></div>' +
            '<div class="crs-prev-line w-65"></div>' +
          '</div>' +
          '<div class="text-muted" style="font-size:11.5px;margin-top:12px;">Tài liệu giảng dạy chuẩn hóa áp dụng dùng chung cho các lớp thuộc khóa học này.</div>' +
        '</div>' +
      '</div>';
  }

  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this){' + closeAct + '}">' +
      '<div class="modal-box" style="max-width:600px;">' +
        '<div class="modal-head">' +
          '<div class="flex items-center gap-10" style="min-width:0;">' +
            (isFld
              ? '<span class="crs-mat-type-badge type-folder">' + ic("folder", "ic-sm") + '</span>'
              : '<span class="crs-mat-type-badge type-' + esc(String(m.type || "PDF").toLowerCase()) + '">' + esc(m.type || "PDF") + '</span>') +
            '<div style="min-width:0;"><h3 style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(m.name) + '</h3><div class="text-muted">' + esc(catLbl) + ' · ' + esc(m.size || "—") + '</div></div>' +
          '</div>' +
          '<button type="button" class="icon-btn" onclick="' + closeAct + '" aria-label="Đóng">' + ic("x") + '</button>' +
        '</div>' +
        bodyHtml +
        '<div class="modal-foot">' +
          '<button type="button" class="btn btn-soft" onclick="crsDownloadMaterial(\'' + source + '\',\'' + esc(courseId || "") + '\',' + idx + ')">' + ic("download", "ic-sm") + ' Tải xuống</button>' +
          '<button type="button" class="btn btn-primary" onclick="' + closeAct + '">Đóng</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  render();
}

function crsSaveCourse(e) {
  if (e) e.preventDefault();
  var st = crsEnsureState();
  var d = st.draft;
  var u = currentUser();
  if (!d) return;

  var errs = [];
  var fErrs = {};
  d.notice = null;

  if (!crsCanManage(u)) {
    errs.push("Bạn không có quyền tạo hoặc chỉnh sửa khóa học trên hệ thống.");
  }

  var name = String(d.name || "").trim();
  var levelKey = String(d.levelKey || "").trim();
  var totalSessions = parseInt(d.totalSessions, 10);
  var targetScoreRaw = String(d.targetScore || "").trim();
  if (!targetScoreRaw && levelKey) {
    var lvDef = CRS_LEVEL_OPTIONS.find(function (o) { return o.key === levelKey; });
    if (lvDef) targetScoreRaw = lvDef.defaultTarget;
  }
  var targetScoreNum = parseFloat(targetScoreRaw);
  var totalHomeworksNum = d.totalHomeworks === "" || d.totalHomeworks == null
    ? Math.max(0, (isNaN(totalSessions) ? 0 : totalSessions - 2))
    : parseInt(d.totalHomeworks, 10);
  var maxAbsencesNum = parseInt(d.maxAbsences, 10);
  var maxMakeupsNum = parseInt(d.maxMakeups, 10);

  if (!name) {
    errs.push("Vui lòng nhập tên khóa học.");
    fErrs.name = "Trường này là bắt buộc";
  } else {
    var dup = (DB.courses || []).find(function (c) {
      return c.name.toLowerCase() === name.toLowerCase() && c.id !== st.editingId;
    });
    if (dup) {
      errs.push("Tên khóa học \"" + name + "\" đã tồn tại trên hệ thống.");
      fErrs.name = "Tên khóa học đã tồn tại";
    }
  }

  if (!levelKey) {
    errs.push("Vui lòng chọn hoặc nhập trình độ (Level) cho khóa học.");
    fErrs.levelKey = "Trường này là bắt buộc";
  }

  if (!targetScoreRaw) {
    errs.push("Vui lòng nhập điểm mục tiêu IELTS.");
    fErrs.targetScore = "Trường này là bắt buộc";
  } else if (isNaN(targetScoreNum) || targetScoreNum < 1 || targetScoreNum > 9 || Math.abs(Math.round(targetScoreNum * 2) - targetScoreNum * 2) > 0.001) {
    errs.push("Điểm mục tiêu IELTS không hợp lệ.");
    fErrs.targetScore = "Điểm mục tiêu IELTS không hợp lệ";
  }

  if (isNaN(totalSessions) || totalSessions <= 0 || totalSessions > 120) {
    errs.push("Tổng số buổi học của level phải là số nguyên dương (từ 1 đến 120 buổi).");
    fErrs.totalSessions = "Nhập số buổi hợp lệ (1 – 120)";
  }

  if (isNaN(totalHomeworksNum) || totalHomeworksNum < 0 || (!isNaN(totalSessions) && totalHomeworksNum > totalSessions)) {
    errs.push("Số BTVN không được âm hoặc lớn hơn tổng số buổi học.");
    fErrs.totalHomeworks = "Nhập số BTVN hợp lệ";
  }

  if (isNaN(maxAbsencesNum) || maxAbsencesNum < 0 || maxAbsencesNum > 20 || (!isNaN(totalSessions) && totalSessions > 0 && maxAbsencesNum > totalSessions)) {
    errs.push("Số buổi nghỉ tối đa phải là số nguyên từ 0 đến 20 và không vượt quá tổng số buổi học.");
    fErrs.maxAbsences = "Nhập số buổi nghỉ hợp lệ";
  }

  if (isNaN(maxMakeupsNum) || maxMakeupsNum < 0 || maxMakeupsNum > 20 || (!isNaN(totalSessions) && totalSessions > 0 && maxMakeupsNum > totalSessions)) {
    errs.push("Số buổi học bù tối đa phải là số nguyên từ 0 đến 20 và không vượt quá tổng số buổi học.");
    fErrs.maxMakeups = "Nhập số buổi học bù hợp lệ";
  }

  var minPctNum = (d.minHomeworkPct === "" || d.minHomeworkPct == null) ? 80 : parseFloat(d.minHomeworkPct);
  if (isNaN(minPctNum) || minPctNum < 1 || minPctNum > 100) {
    errs.push("Tỷ lệ BTVN tối thiểu phải nằm trong khoảng 1% – 100%.");
    fErrs.minHomeworkPct = "Nhập tỷ lệ hợp lệ (1 – 100%)";
  }

  var derivedHw = crsCalcHomeworkSpecs(totalSessions, totalHomeworksNum, isNaN(minPctNum) ? 80 : minPctNum);

  var seenMatKeys = {};
  (d.materials || []).forEach(function (m, idx) {
    var mName = String(m.name || "").trim();
    if (!mName) {
      var msgEmpty = "Tài liệu mục " + (idx + 1) + " chưa có tên.";
      errs.push(msgEmpty);
      if (!fErrs.materials) fErrs.materials = msgEmpty;
    } else {
      var dupKey = crsGetMaterialCategoryKey(m) + "::" + mName.toLowerCase();
      if (seenMatKeys[dupKey]) {
        var msgDup = "Tài liệu \"" + mName + "\" bị trùng lặp trong nhóm " + crsInferMaterialCategory(m) + ".";
        errs.push(msgDup);
        if (!fErrs.materials) fErrs.materials = msgDup;
      }
      seenMatKeys[dupKey] = true;
    }
  });

  if (errs.length) {
    d.errors = errs;
    d.fieldErrors = fErrs;
    render();
    return;
  }

  var cleanMats = (d.materials || []).map(function (m, i) {
    var catKey = crsGetMaterialCategoryKey(m);
    var catObj = CRS_MATERIAL_CATEGORIES.find(function (c) { return c.key === catKey; });
    var out = {
      id: m.id || ("MAT-" + Date.now() + "-" + i),
      name: String(m.name).trim(),
      type: m.isFolder ? "Folder" : (m.type || "PDF"),
      category: catKey,
      categoryLabel: catObj ? catObj.title : crsInferMaterialCategory(m),
      size: m.size || "2.0 MB"
    };
    if (m.isFolder || m.type === "Folder") {
      out.isFolder = true;
      out.files = Array.isArray(m.files) ? m.files : [];
      out.fileCount = out.files.length || m.fileCount || 0;
    }
    return out;
  });

  if (st.mode === "edit" && st.editingId) {
    var existing = crsGet(st.editingId);
    if (!existing) return;
    var diffs = [];
    if (existing.name !== name) diffs.push({ field: "Tên khóa học", oldVal: existing.name, newVal: name });
    if (existing.levelKey !== levelKey) diffs.push({ field: "Trình độ", oldVal: existing.level, newVal: crsLevelLabelByKey(levelKey, targetScoreRaw) });
    if (String(existing.targetScore || "") !== targetScoreRaw) diffs.push({ field: "Điểm mục tiêu IELTS", oldVal: String(existing.targetScore || "—"), newVal: targetScoreRaw });
    if (existing.totalSessions !== totalSessions) diffs.push({ field: "Số buổi học", oldVal: existing.totalSessions + " buổi", newVal: totalSessions + " buổi" });
    if ((existing.totalHomeworks || 0) !== derivedHw.totalHomeworks) diffs.push({ field: "Số BTVN", oldVal: (existing.totalHomeworks || 0) + " bài", newVal: derivedHw.totalHomeworks + " bài" });
    if ((existing.minHomeworkPct != null ? existing.minHomeworkPct : 80) !== minPctNum) {
      diffs.push({
        field: "Tỷ lệ BTVN tối thiểu",
        oldVal: (existing.minHomeworkPct != null ? existing.minHomeworkPct : 80) + "% (" + (existing.minHomeworks || 0) + " bài)",
        newVal: minPctNum + "% (" + derivedHw.minHomeworks + " bài · thiếu tối đa " + derivedHw.maxMissingHomeworks + ")"
      });
    }
    if ((existing.maxAbsences != null ? existing.maxAbsences : 3) !== maxAbsencesNum) diffs.push({ field: "Số buổi nghỉ tối đa", oldVal: (existing.maxAbsences != null ? existing.maxAbsences : 3) + " buổi", newVal: maxAbsencesNum + " buổi" });
    if ((existing.maxMakeups != null ? existing.maxMakeups : 3) !== maxMakeupsNum) diffs.push({ field: "Số buổi học bù tối đa", oldVal: (existing.maxMakeups != null ? existing.maxMakeups : 3) + " buổi", newVal: maxMakeupsNum + " buổi" });
    var oldMatSig = (existing.materials || []).map(crsSerializeMaterial).join(";;");
    var newMatSig = cleanMats.map(crsSerializeMaterial).join(";;");
    if (oldMatSig !== newMatSig) {
      diffs.push({ field: "Tài liệu khóa học", oldVal: (existing.materials || []).length + " tài liệu", newVal: cleanMats.length + " tài liệu (đã cập nhật)" });
    }
    if ((existing.description || "") !== String(d.description || "").trim()) {
      diffs.push({ field: "Mô tả mục tiêu", oldVal: existing.description ? "Bản cũ" : "Trống", newVal: "Đã cập nhật mô tả" });
    }

    if (diffs.length === 0) {
      d.editingMatIdx = null;
      d.errors = [];
      d.fieldErrors = {};
      d.notice = {
        kind: "warn",
        title: "Chưa có thay đổi nào để lưu",
        text: "Thông tin khóa học và danh sách học liệu hiện tại giống hoàn toàn với phiên bản đang lưu (v" + (existing.version || 1) + "). Vui lòng chỉnh sửa ít nhất một thông tin hoặc học liệu trước khi bấm Lưu thay đổi."
      };
      render();
      toast("Chưa có thay đổi nào để lưu.", "warn");
      return;
    }

    var oldName = existing.name;
    var oldVer = existing.version || 1;
    var newVer = oldVer + 1;
    existing.name = name;
    existing.levelKey = levelKey;
    existing.level = crsLevelLabelByKey(levelKey, targetScoreRaw);
    existing.targetScore = targetScoreRaw;
    existing.totalSessions = totalSessions;
    existing.totalHomeworks = derivedHw.totalHomeworks;
    existing.minHomeworkPct = minPctNum;
    existing.maxAbsences = maxAbsencesNum;
    existing.maxMakeups = maxMakeupsNum;
    existing.minHomeworks = derivedHw.minHomeworks;
    existing.maxMissingHomeworks = derivedHw.maxMissingHomeworks;
    existing.description = String(d.description || "").trim();
    existing.materials = cleanMats;
    existing.version = newVer;
    existing.updatedAt = Date.now();
    existing.updatedBy = u.id;
    // Nếu đổi tên khóa học, đồng bộ tên hiển thị sang lớp học, năng lực giảng dạy NSL và quyền học lại (không ghi đè cấu hình buổi/BTVN của lớp đã mở)
    if (oldName !== name) {
      (DB.classes || []).forEach(function (cl) {
        if (cl.courseId === existing.id || cl.level === oldName) {
          cl.level = name;
          cl.courseId = existing.id;
        }
      });
      (DB.users || []).forEach(function (usr) {
        if (usr.maxCourse === oldName) usr.maxCourse = name;
        if (Array.isArray(usr.courses)) {
          usr.courses = usr.courses.map(function (cn) { return cn === oldName ? name : cn; });
        }
      });
      (DB.retakeEntitlements || []).forEach(function (ent) {
        if (ent.course === oldName) ent.course = name;
      });
    }
    crsAddAuditLog({
      courseId: existing.id,
      courseName: existing.name,
      actionType: "edit",
      versionLabel: "v" + oldVer + " → v" + newVer,
      summary: "Chỉnh sửa cấu hình khóa học (chỉ áp dụng cho các lớp mở mới sau thời điểm cập nhật)",
      changes: diffs,
      by: u.id
    });
    crsSyncGlobalCourseNames();
    saveDB(DB);
    st.mode = "list";
    st.editingId = null;
    st.draft = null;
    render();
    toast("Đã cập nhật khóa học \"" + existing.name + "\" (phiên bản v" + existing.version + "). Thay đổi sẽ áp dụng cho các lớp mở mới.");
  } else {
    var newId = "CRS-" + String(DB.nextCourseSeq++).padStart(3, "0");
    var newCourse = {
      id: newId,
      name: name,
      levelKey: levelKey,
      level: crsLevelLabelByKey(levelKey, targetScoreRaw),
      targetScore: targetScoreRaw,
      totalSessions: totalSessions,
      totalHomeworks: derivedHw.totalHomeworks,
      minHomeworkPct: minPctNum,
      maxAbsences: maxAbsencesNum,
      maxMakeups: maxMakeupsNum,
      minHomeworks: derivedHw.minHomeworks,
      maxMissingHomeworks: derivedHw.maxMissingHomeworks,
      version: 1,
      description: String(d.description || "").trim(),
      updatedAt: Date.now(),
      updatedBy: u.id,
      materials: cleanMats
    };
    DB.courses.push(newCourse);
    crsAddAuditLog({
      courseId: newCourse.id,
      courseName: newCourse.name,
      actionType: "create",
      versionLabel: "v1",
      summary: "Thêm mới khóa học (Mục tiêu " + targetScoreRaw + " · " + totalSessions + " buổi · " + derivedHw.totalHomeworks + " BTVN · tối thiểu " + minPctNum + "% · " + cleanMats.length + " tài liệu)",
      changes: [],
      by: u.id
    });
    crsSyncGlobalCourseNames();
    saveDB(DB);
    st.mode = "list";
    st.draft = null;
    render();
    toast("Đã thêm mới khóa học \"" + newCourse.name + "\" cùng " + cleanMats.length + " tài liệu thành công!");
  }
}

/* ==================== Full-Page Detail & Delete Modals ==================== */
function crsOpenDetail(courseId) {
  var u = currentUser();
  var c = crsGet(courseId);
  if (!c) return;
  var vis = crsGetVisibleCourses(u);
  if (!vis.some(function (x) { return x.id === c.id; })) {
    return toast("Bạn chỉ có quyền xem khóa học thuộc cấp độ được phân công giảng dạy.", "warn");
  }
  var st = crsEnsureState();
  st.mode = "detail";
  st.detailId = c.id;
  st.detailCatFilter = "all";
  st.detailMatSearch = "";
  st.detailCollapsedGroups = {};
  st.detailExpandedFolders = {};
  UI.modal = null;
  render();
}

function crsOpenDetailModal(courseId) {
  return crsOpenDetail(courseId);
}

function crsDetailToggleFolder(matId) {
  var st = crsEnsureState();
  st.detailExpandedFolders = st.detailExpandedFolders || {};
  if (st.detailExpandedFolders[matId]) delete st.detailExpandedFolders[matId];
  else st.detailExpandedFolders[matId] = true;
  render();
}

function crsDetailToggleGroup(catKey) {
  var st = crsEnsureState();
  st.detailCollapsedGroups = st.detailCollapsedGroups || {};
  if (st.detailCollapsedGroups[catKey]) delete st.detailCollapsedGroups[catKey];
  else st.detailCollapsedGroups[catKey] = true;
  render();
}

function crsRenderDetailView(u) {
  var st = crsEnsureState();
  var c = crsGet(st.detailId);
  var vis = crsGetVisibleCourses(u);
  if (!c || !vis.some(function (x) { return x.id === c.id; })) {
    st.mode = "list";
    return crsRenderListView(u);
  }
  var canEdit = crsCanManage(u);
  var canAudit = crsCanViewAudit(u);
  var clsInfo = crsCountClasses(c.name, c.id);
  var updater = c.updatedBy ? getUser(c.updatedBy) : null;
  var allMats = c.materials || [];
  var activeCat = st.detailCatFilter || "all";
  var matKw = String(st.detailMatSearch || "").trim().toLowerCase();
  var catCounts = { lecture: 0, textbook: 0, practice: 0 };
  allMats.forEach(function (m) {
    var ck = crsGetMaterialCategoryKey(m);
    if (catCounts[ck] != null) catCounts[ck]++;
  });

  var visibleCats = activeCat === "all"
    ? CRS_MATERIAL_CATEGORIES
    : CRS_MATERIAL_CATEGORIES.filter(function (cat) { return cat.key === activeCat; });

  var matGroupsHtml = visibleCats.map(function (cat) {
    var items = [];
    allMats.forEach(function (m, origIdx) {
      if (crsGetMaterialCategoryKey(m) !== cat.key) return;
      if (matKw) {
        var matchSelf = String(m.name || "").toLowerCase().indexOf(matKw) !== -1;
        var matchChild = Array.isArray(m.files) && m.files.some(function (cf) {
          return String(cf.relativePath || cf.name || "").toLowerCase().indexOf(matKw) !== -1;
        });
        if (!matchSelf && !matchChild) return;
      }
      items.push({ m: m, idx: origIdx });
    });
    var isCollapsed = !matKw && !!(st.detailCollapsedGroups && st.detailCollapsedGroups[cat.key]);
    return (
      '<div class="crs-mat-group ' + (isCollapsed ? "collapsed" : "") + '">' +
        '<div class="crs-mat-group-head">' +
          '<button type="button" class="crs-mat-group-toggle-btn" onclick="crsDetailToggleGroup(\'' + cat.key + '\')">' +
            '<span class="crs-mat-group-chev ' + (isCollapsed ? "rot" : "") + '">' + ic("chevronDown", "ic-sm") + '</span>' +
            ic(cat.icon, "ic-sm") +
            '<span>' + esc(cat.title) + '</span>' +
            '<span class="crs-mat-group-cnt">' + items.length + '</span>' +
          '</button>' +
          (canEdit ? '<button type="button" class="crs-mat-group-add" onclick="crsOpenUploadMaterialModal({courseId:\'' + esc(c.id) + '\',category:\'' + cat.key + '\'})">' + ic("plus", "ic-sm") + ' Thêm</button>' : '') +
        '</div>' +
        (!isCollapsed
          ? (items.length
              ? '<div class="crs-mat-list crs-mat-group-scroll">' +
                  items.map(function (pair) {
                    var m = pair.m;
                    var mIdx = pair.idx;
                    var isFld = !!(m.isFolder || m.type === "Folder");
                    var childFiles = Array.isArray(m.files) ? m.files : [];
                    var isExpanded = !!(st.detailExpandedFolders && st.detailExpandedFolders[m.id]);
                    return (
                      '<div class="crs-mat-item-wrap">' +
                        '<div class="crs-mat-item">' +
                          (isFld
                            ? '<span class="crs-mat-type-badge type-folder" title="Thư mục học liệu">' + ic("folder", "ic-sm") + '</span>'
                            : '<span class="crs-mat-type-badge type-' + esc(String(m.type || "PDF").toLowerCase()) + '">' + esc(m.type || "PDF") + '</span>') +
                          '<div class="crs-mat-item-main">' +
                            '<div class="crs-mat-item-name" title="' + esc(m.name) + '">' + esc(m.name) + '</div>' +
                            '<div class="crs-mat-item-sub">' +
                              (isFld
                                ? ('Thư mục · ' + (childFiles.length || m.fileCount || 0) + ' tệp · ' + esc(m.size || "—") +
                                    (childFiles.length ? ' · <button type="button" class="crs-mat-folder-toggle" onclick="crsDetailToggleFolder(\'' + esc(m.id) + '\')">' + (isExpanded ? 'Thu gọn' : 'Xem danh sách tệp') + '</button>' : ''))
                                : esc(m.size || "2.0 MB")) +
                            '</div>' +
                          '</div>' +
                          '<div class="tbl-icon-actions crs-mat-icon-actions">' +
                            '<button type="button" class="tbl-icon-btn" onclick="crsPreviewMaterial(\'course\',\'' + esc(c.id) + '\',' + mIdx + ')" title="Xem trước học liệu">' + ic("eye") + '</button>' +
                            '<button type="button" class="tbl-icon-btn" onclick="crsDownloadMaterial(\'course\',\'' + esc(c.id) + '\',' + mIdx + ')" title="Tải xuống học liệu">' + ic("download") + '</button>' +
                            (canEdit ? '<button type="button" class="tbl-icon-btn" onclick="crsOpenEdit(\'' + esc(c.id) + '\');crsToggleEditMatIdx(' + mIdx + ')" title="Chỉnh sửa học liệu">' + ic("edit") + '</button>' : '') +
                            (canEdit ? '<button type="button" class="tbl-icon-btn danger" onclick="crsConfirmRemoveCourseMaterial(\'' + esc(c.id) + '\',' + mIdx + ')" title="Xóa học liệu">' + ic("trash") + '</button>' : '') +
                          '</div>' +
                        '</div>' +
                        (isFld && isExpanded && childFiles.length
                          ? '<div class="crs-mat-folder-files">' +
                              childFiles.map(function (cf, cIdx) {
                                return '<div class="crs-mat-folder-file-row"><span class="chip chip-muted" style="padding:1px 6px;font-size:10.5px;">' + esc(cf.type) + '</span><span class="crs-folder-file-path" title="' + esc(cf.relativePath || cf.name) + '">' + esc(cf.relativePath || cf.name) + '</span><span class="text-muted" style="font-size:11px;">' + esc(cf.size) + '</span><button type="button" class="tbl-icon-btn" style="width:22px;height:22px;" onclick="crsDownloadMaterial(\'course\',\'' + esc(c.id) + '\',' + mIdx + ',' + cIdx + ')" title="Tải tệp này">' + ic("download") + '</button></div>';
                              }).join("") +
                            '</div>'
                          : '') +
                      '</div>'
                    );
                  }).join("") +
                '</div>'
              : '<div class="crs-mat-group-empty">' + (matKw ? 'Không tìm thấy học liệu phù hợp trong nhóm này.' : 'Chưa có học liệu trong nhóm này.') + '</div>')
          : '') +
      '</div>'
    );
  }).join("");

  var cLogs = canAudit ? (DB.courseAuditLogs || []).filter(function (l) { return l.courseId === c.id; }) : [];

  return (
    '<div class="mb-12"><button type="button" class="btn btn-ghost btn-sm" onclick="crsBackToList()">' + ic("arrowLeft", "ic-sm") + ' Quay lại danh sách khóa học</button></div>' +
    '<div class="kicker">QUẢN LÝ KHÓA HỌC / CHI TIẾT KHÓA HỌC</div>' +
    '<div class="page-header">' +
      '<div>' +
        '<div class="flex items-center gap-8 wrap mb-6">' +
          '<span class="kn-code-id">' + esc(c.id) + '</span>' +
          '<span class="chip chip-ok">' + esc(c.level) + '</span>' +
          '<span class="chip chip-neu">Phiên bản v' + (c.version || 1) + '</span>' +
        '</div>' +
        '<h1>' + esc(c.name) + '</h1>' +
        (c.description ? '<p>' + esc(c.description) + '</p>' : '') +
      '</div>' +
      (canEdit
        ? '<div class="flex items-center gap-8 shrink-0">' +
            '<button type="button" class="btn btn-white" onclick="crsOpenUploadMaterialModal({courseId:\'' + esc(c.id) + '\'})">' + ic("upload", "ic-sm") + ' Thêm học liệu</button>' +
            '<button type="button" class="btn btn-primary" onclick="crsOpenEdit(\'' + esc(c.id) + '\')">' + ic("edit", "ic-sm") + ' Sửa khóa học</button>' +
            '<button type="button" class="btn btn-danger-soft" onclick="crsConfirmDeleteModal(\'' + esc(c.id) + '\')">' + ic("trash", "ic-sm") + ' Xóa</button>' +
          '</div>'
        : '') +
    '</div>' +
    '<div class="crs-form-grid">' +
      '<div class="card" style="margin-bottom:0;">' +
        '<div class="card-header"><h3 class="card-title">1. Thông số &amp; Chuẩn đầu ra khóa học</h3></div>' +
        '<div class="usr-info-grid-3">' +
          '<div class="usr-info-cell"><span>Trình độ (Level)</span><b>' + esc(c.levelKey || c.level) + '</b></div>' +
          '<div class="usr-info-cell"><span>Điểm mục tiêu IELTS</span><b>' + esc(c.targetScore || "—") + ' IELTS</b></div>' +
          '<div class="usr-info-cell"><span>Tổng số buổi học</span><b>' + c.totalSessions + ' buổi</b></div>' +
          '<div class="usr-info-cell"><span>Tổng số BTVN</span><b>' + (c.totalHomeworks || 0) + ' bài</b></div>' +
          '<div class="usr-info-cell"><span>BTVN tối thiểu (' + (c.minHomeworkPct != null ? c.minHomeworkPct : 80) + '%)</span><b>' + (c.minHomeworks || 0) + ' bài (thiếu tối đa ' + (c.maxMissingHomeworks || 0) + ')</b></div>' +
          '<div class="usr-info-cell"><span>Nghỉ / Học bù tối đa</span><b>' + (c.maxAbsences != null ? c.maxAbsences : 3) + ' buổi / ' + (c.maxMakeups != null ? c.maxMakeups : 3) + ' buổi</b></div>' +
          (canEdit ? '<div class="usr-info-cell"><span>Lớp đang diễn ra</span><b>' + clsInfo.active + ' lớp</b></div>' : '') +
          (canEdit ? '<div class="usr-info-cell"><span>Tổng lớp từng mở</span><b>' + clsInfo.total + ' lớp</b></div>' : '') +
          '<div class="usr-info-cell"><span>Cập nhật gần nhất</span><b>' + esc(formatDateShort(c.updatedAt)) + (updater ? (' · ' + esc(updater.name)) : '') + '</b></div>' +
        '</div>' +
        (canEdit
          ? '<div class="mt-16">' +
              '<div style="font-weight:700;font-size:13px;margin-bottom:8px;color:var(--text);">Các lớp học thuộc khóa học này (' + clsInfo.total + ')</div>' +
              (clsInfo.list.length
                ? '<div class="crs-mat-list" style="max-height:240px;overflow-y:auto;">' +
                    clsInfo.list.map(function (cl) {
                      var activeStu = (cl.students || []).filter(function (s) { return !s.droppedAt; }).length;
                      var stLbl = cl.ended ? 'Đã kết thúc' : (cl.status === 'draft' ? 'Nháp' : cl.status === 'waiting' ? 'Chờ khai giảng' : 'Đang học');
                      var stChip = cl.ended ? 'chip-muted' : (cl.status === 'draft' ? 'chip-warn' : 'chip-ok');
                      return (
                        '<div class="crs-mat-item" style="padding:8px 11px;">' +
                          '<div class="crs-mat-item-main">' +
                            '<div class="crs-mat-item-name">' + esc(cl.name) + ' <span class="kn-code-id" style="font-size:10.5px;">' + esc(cl.id) + '</span></div>' +
                            '<div class="crs-mat-item-sub">' + esc(cl.schedule || "—") + ' · ' + esc(cl.timeSlot || "—") + ' · Sĩ số ' + activeStu + '/17</div>' +
                          '</div>' +
                          '<span class="chip ' + stChip + '">' + stLbl + '</span>' +
                        '</div>'
                      );
                    }).join("") +
                  '</div>'
                : '<div class="crs-mat-group-empty">Chưa có lớp học nào được mở cho khóa học này.</div>') +
            '</div>'
          : (c.description
              ? '<div class="mt-16" style="padding:12px 14px;border-radius:10px;background:#f8fbf9;border:1px solid #e4eee8;">' +
                  '<div style="font-weight:700;font-size:12.5px;color:var(--primary);margin-bottom:4px;">Mục tiêu &amp; Chuẩn đầu ra</div>' +
                  '<div class="text-sm" style="color:var(--text);line-height:1.55;">' + esc(c.description) + '</div>' +
                '</div>'
              : '')) +
      '</div>' +
      '<div class="card crs-mat-card" style="margin-bottom:0;">' +
        '<div class="card-header">' +
          '<h3 class="card-title">2. Tài liệu khóa học (' + allMats.length + ')</h3>' +
        '</div>' +
        '<div class="crs-mat-cat-tabs">' +
          '<button type="button" class="crs-mat-cat-pill ' + (activeCat === "all" ? "active" : "") + '" onclick="UI.courses.detailCatFilter=\'all\';render()">Tất cả (' + allMats.length + ')</button>' +
          CRS_MATERIAL_CATEGORIES.map(function (cat) {
            return '<button type="button" class="crs-mat-cat-pill ' + (activeCat === cat.key ? "active" : "") + '" onclick="UI.courses.detailCatFilter=\'' + cat.key + '\';render()">' + esc(cat.shortTitle) + ' (' + (catCounts[cat.key] || 0) + ')</button>';
          }).join("") +
        '</div>' +
        (allMats.length >= 4
          ? '<div class="search-box crs-mat-search-box"><span class="search-ic">' + ic("search", "ic-sm") + '</span><input id="crs-detail-mat-search" class="input" placeholder="Tìm nhanh tài liệu hoặc tệp trong thư mục..." value="' + esc(st.detailMatSearch || "") + '" oninput="UI.courses.detailMatSearch=this.value;render()"></div>'
          : '') +
        '<div class="crs-mat-groups crs-mat-groups-scroll">' + matGroupsHtml + '</div>' +
      '</div>' +
    '</div>' +
    (canAudit
      ? '<div class="card mt-16">' +
          '<div class="card-header">' +
            '<h3 class="card-title">' + ic("history", "ic-sm") + ' 3. Lịch sử chỉnh sửa khóa học (' + cLogs.length + ')</h3>' +
            (cLogs.length ? '<button type="button" class="btn-link" style="font-size:12.5px;" onclick="crsOpenAuditPage(\'' + esc(c.id) + '\')">Xem toàn bộ lịch sử</button>' : '') +
          '</div>' +
          (cLogs.length
            ? '<div class="usr-timeline">' +
                cLogs.slice(0, 5).map(function (l) {
                  var act = getUser(l.by);
                  return (
                    '<div class="usr-tl-item">' +
                      '<div class="usr-tl-dot"></div>' +
                      '<div class="usr-tl-body">' +
                        '<div class="usr-tl-head">' +
                          '<div><b>' + esc(act ? act.name : l.by) + '</b> · <span class="text-muted">' + formatDateTime(l.at) + '</span></div>' +
                          '<span class="chip ' + (l.actionType === "create" ? "chip-ok" : "chip-warn") + '">' + esc(l.versionLabel || (l.actionType === "create" ? "v1" : "Cập nhật")) + '</span>' +
                        '</div>' +
                        '<div class="text-sm mt-8">' + esc(l.summary) + '</div>' +
                        (l.changes && l.changes.length
                          ? l.changes.map(function (ch) {
                              return '<div class="usr-tl-diff mt-8"><span class="text-muted" style="font-weight:600;">' + esc(ch.field) + ':</span> <span class="usr-diff-old">' + esc(ch.oldVal) + '</span> → <span class="usr-diff-new">' + esc(ch.newVal) + '</span></div>';
                            }).join("")
                          : '') +
                      '</div>' +
                    '</div>'
                  );
                }).join("") +
              '</div>'
            : '<div class="text-muted text-sm">Chưa có lịch sử chỉnh sửa nào cho khóa học này.</div>') +
        '</div>'
      : '')
  );
}

function crsConfirmDeleteModal(courseId) {
  var u = currentUser();
  if (!crsCanManage(u)) {
    return toast("Chỉ Giáo vụ trưởng mới có quyền xóa khóa học.", "warn");
  }
  var c = crsGet(courseId);
  if (!c) return;
  var clsInfo = crsCountClasses(c.name, c.id);

  if (clsInfo.active > 0) {
    UI.modal =
      '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
        '<div class="popup-alert-box">' +
          '<button type="button" class="popup-close-x" onclick="closeModal()" aria-label="Đóng">' + ic("x") + '</button>' +
          '<div class="popup-icon-circle warn">' + ic("alert", "ic-lg") + '</div>' +
          '<h3>Không thể xóa khóa học</h3>' +
          '<p>Khóa học <b>' + esc(c.name) + '</b> hiện đang có <b>' + clsInfo.active + ' lớp học đang diễn ra</b>. Vui lòng kết thúc hoặc chuyển các lớp học đang hoạt động trước khi xóa khóa học này.</p>' +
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
      '<div class="popup-alert-box">' +
        '<button type="button" class="popup-close-x" onclick="closeModal()" aria-label="Đóng">' + ic("x") + '</button>' +
        '<div class="popup-icon-circle">' + ic("trash", "ic-lg") + '</div>' +
        '<h3>Xác nhận xóa khóa học?</h3>' +
        '<p>Bạn có chắc chắn muốn xóa khóa học <b>' + esc(c.name) + '</b> (' + esc(c.level) + ' · ' + c.totalSessions + ' buổi · ' + (c.materials || []).length + ' tài liệu)? Thao tác này không thể hoàn tác.</p>' +
        '<div class="popup-alert-actions">' +
          '<button type="button" class="btn btn-ghost" onclick="closeModal()">Hủy</button>' +
          '<button type="button" class="btn btn-danger" onclick="crsExecuteDelete(\'' + c.id + '\')">' + ic("trash", "ic-sm") + ' Xóa khóa học</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  render();
}

function crsExecuteDelete(courseId) {
  var u = currentUser();
  if (!crsCanManage(u)) return;
  var c = crsGet(courseId);
  if (!c) return;
  var clsInfo = crsCountClasses(c.name, c.id);
  if (clsInfo.active > 0) return crsConfirmDeleteModal(courseId);

  DB.courses = (DB.courses || []).filter(function (x) { return x.id !== courseId; });
  crsAddAuditLog({
    courseId: c.id,
    courseName: c.name,
    actionType: "delete",
    versionLabel: "v" + (c.version || 1),
    summary: "Xóa khóa học khỏi danh mục đào tạo (không có lớp đang hoạt động)",
    changes: [],
    by: u.id
  });
  crsSyncGlobalCourseNames();
  saveDB(DB);
  var st = crsEnsureState();
  if (st.mode === "detail" && st.detailId === courseId) {
    st.mode = "list";
    st.detailId = null;
  }
  UI.modal = null;
  render();
  toast("Đã xóa khóa học \"" + c.name + "\" thành công.");
}

/* ==================== Course Audit History Page ==================== */
function crsRenderAuditView(u) {
  var st = crsEnsureState();
  var logs = (DB.courseAuditLogs || []).slice().sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
  var ft = st.auditFilterType || "all";
  var fc = st.auditFilterCourse || "all";

  var courseOpts = [];
  var seenC = {};
  (DB.courses || []).forEach(function (c) {
    seenC[c.id] = true;
    courseOpts.push({ id: c.id, name: c.name });
  });
  logs.forEach(function (l) {
    if (!seenC[l.courseId]) {
      seenC[l.courseId] = true;
      courseOpts.push({ id: l.courseId, name: l.courseName + " (đã xóa)" });
    }
  });

  var filtered = logs.filter(function (l) {
    if (ft !== "all" && l.actionType !== ft) return false;
    if (fc !== "all" && l.courseId !== fc) return false;
    return true;
  });

  var cEdit = logs.filter(function (l) { return l.actionType === "edit"; }).length;
  var cCreate = logs.filter(function (l) { return l.actionType === "create"; }).length;
  var cDelete = logs.filter(function (l) { return l.actionType === "delete"; }).length;

  return (
    '<div class="mb-12"><button type="button" class="btn-link" onclick="crsBackToList()">' + ic("arrowLeft", "ic-sm") + ' Quay lại danh sách khóa học</button></div>' +
    '<div class="kicker">QUẢN LÝ KHÓA HỌC / LỊCH SỬ CHỈNH SỬA</div>' +
    '<div class="page-header">' +
      '<div><h1>Lịch sử chỉnh sửa khóa học</h1><p>Lưu vết toàn bộ thao tác thêm mới, cập nhật thông số (số buổi, BTVN, tỷ lệ %, tài liệu) và xóa khóa học theo từng phiên bản.</p></div>' +
    '</div>' +
    '<div class="card">' +
      '<div class="toolbar-row" style="margin-bottom:14px;">' +
        '<div class="kn-pill-tabs">' +
          '<button type="button" class="kn-pill-tab ' + (ft === "all" ? "active" : "") + '" onclick="UI.courses.auditFilterType=\'all\';render()">Tất cả (' + logs.length + ')</button>' +
          '<button type="button" class="kn-pill-tab ' + (ft === "edit" ? "active" : "") + '" onclick="UI.courses.auditFilterType=\'edit\';render()">Chỉnh sửa (' + cEdit + ')</button>' +
          '<button type="button" class="kn-pill-tab ' + (ft === "create" ? "active" : "") + '" onclick="UI.courses.auditFilterType=\'create\';render()">Thêm mới (' + cCreate + ')</button>' +
          '<button type="button" class="kn-pill-tab ' + (ft === "delete" ? "active" : "") + '" onclick="UI.courses.auditFilterType=\'delete\';render()">Xóa khóa học (' + cDelete + ')</button>' +
        '</div>' +
        '<select class="input" style="width:230px;height:36px;padding:6px 10px;" onchange="UI.courses.auditFilterCourse=this.value;render()">' +
          '<option value="all"' + (fc === "all" ? " selected" : "") + '>Tất cả khóa học</option>' +
          courseOpts.map(function (co) {
            return '<option value="' + esc(co.id) + '"' + (fc === co.id ? " selected" : "") + '>' + esc(co.name) + ' (' + esc(co.id) + ')</option>';
          }).join("") +
        '</select>' +
      '</div>' +
      (filtered.length
        ? '<div class="usr-timeline">' +
            filtered.map(function (l) {
              var act = getUser(l.by);
              var roleTxt = act && ROLE_SHORT[act.role] ? (" · " + ROLE_SHORT[act.role]) : "";
              var badgeCls = l.actionType === "create" ? "chip-ok" : l.actionType === "delete" ? "chip-er" : "chip-warn";
              var badgeTxt = l.actionType === "create" ? "Thêm mới" : l.actionType === "delete" ? "Đã xóa" : "Chỉnh sửa";
              return (
                '<div class="usr-tl-item">' +
                  '<div class="usr-tl-dot"></div>' +
                  '<div class="usr-tl-body">' +
                    '<div class="usr-tl-head">' +
                      '<div><b>' + esc(l.courseName) + '</b> <span class="kn-code-id">' + esc(l.courseId) + '</span>' + (l.versionLabel ? ' <span class="chip chip-muted" style="padding:1px 7px;font-size:11px;">' + esc(l.versionLabel) + '</span>' : '') + ' · <span class="text-muted">' + esc(act ? act.name : l.by) + esc(roleTxt) + ' · ' + formatDateTime(l.at) + '</span></div>' +
                      '<span class="chip ' + badgeCls + '">' + badgeTxt + '</span>' +
                    '</div>' +
                    '<div class="text-sm mt-8"><b>' + esc(l.summary) + '</b></div>' +
                    (l.changes && l.changes.length
                      ? l.changes.map(function (ch) {
                          return '<div class="usr-tl-diff mt-8"><span class="text-muted" style="font-weight:600;">' + esc(ch.field) + ':</span> <span class="usr-diff-old">' + esc(ch.oldVal) + '</span> → <span class="usr-diff-new">' + esc(ch.newVal) + '</span></div>';
                        }).join("")
                      : '') +
                  '</div>' +
                '</div>'
              );
            }).join("") +
          '</div>'
        : '<div class="empty-state">Chưa có bản ghi lịch sử chỉnh sửa nào phù hợp bộ lọc.</div>') +
    '</div>'
  );
}

/* ==================== Main Views Renderer ==================== */
function renderCoursesHub(u) {
  var st = crsEnsureState();
  if (st.mode === "audit" && crsCanViewAudit(u)) {
    return crsRenderAuditView(u);
  }
  if (st.mode === "detail") {
    return crsRenderDetailView(u);
  }
  if ((st.mode === "create" || st.mode === "edit") && crsCanManage(u)) {
    return crsRenderFormView(u);
  }
  return crsRenderListView(u);
}

function crsRenderListView(u) {
  var st = crsEnsureState();
  var canEdit = crsCanManage(u);
  var canAudit = crsCanViewAudit(u);
  var isStaff = !!(u && typeof isStaffRole === "function" && isStaffRole(u.role));
  var all = crsGetVisibleCourses(u);
  var visibleLevels = canEdit ? crsGetAllLevels() : crsGetLevelsForCourses(all);

  var kw = String(st.search || "").trim().toLowerCase();
  var filtered = all.filter(function (c) {
    if (st.filterLevel !== "all" && c.levelKey !== st.filterLevel) return false;
    if (st.filterSessions === "le20" && c.totalSessions > 20) return false;
    if (st.filterSessions === "21_30" && (c.totalSessions < 21 || c.totalSessions > 30)) return false;
    if (st.filterSessions === "gt30" && c.totalSessions <= 30) return false;
    if (kw) {
      var inName = (c.name || "").toLowerCase().indexOf(kw) !== -1;
      var inLevel = (c.level || "").toLowerCase().indexOf(kw) !== -1;
      var inDesc = (c.description || "").toLowerCase().indexOf(kw) !== -1;
      var inMat = (c.materials || []).some(function (m) {
        if ((m.name || "").toLowerCase().indexOf(kw) !== -1) return true;
        if (Array.isArray(m.files)) {
          return m.files.some(function (cf) { return (cf.name || "").toLowerCase().indexOf(kw) !== -1; });
        }
        return false;
      });
      if (!inName && !inLevel && !inDesc && !inMat) return false;
    }
    return true;
  });

  var totalMats = all.reduce(function (acc, c) { return acc + (c.materials || []).length; }, 0);
  var visibleCourseNames = {};
  all.forEach(function (c) { visibleCourseNames[c.name] = true; });
  var totalActiveClasses = (DB.classes || []).filter(function (cl) {
    if (cl.ended) return false;
    return (canEdit || (u && u.role === "gvu")) ? true : !!visibleCourseNames[cl.level];
  }).length;
  var hasActiveFilter = !!(kw || st.filterLevel !== "all" || st.filterSessions !== "all");

  var cardsHtml = filtered.length
    ? filtered.map(function (c) {
        var clsInfo = crsCountClasses(c.name, c.id);
        var mats = c.materials || [];
        return (
          '<div class="crs-card crs-card-clickable" onclick="crsOpenDetail(\'' + c.id + '\')">' +
            '<div class="crs-card-head">' +
              '<div>' +
                '<div class="flex items-center gap-8 wrap">' +
                  '<span class="kn-code-id">' + esc(c.id) + '</span>' +
                  '<span class="chip chip-ok">' + esc(c.level) + '</span>' +
                  '<span class="chip chip-neu">' + c.totalSessions + ' buổi học</span>' +
                  '<span class="chip chip-neu">' + (c.totalHomeworks || Math.max(0, c.totalSessions - 2)) + ' BTVN (tối thiểu ' + (c.minHomeworks || Math.ceil(Math.max(0, c.totalSessions - 2) * 0.8)) + ')</span>' +
                  '<span class="chip chip-neu">Nghỉ/Bù tối đa ' + (c.maxAbsences != null ? c.maxAbsences : 3) + '/' + (c.maxMakeups != null ? c.maxMakeups : 3) + '</span>' +
                  '<span class="chip chip-neu">v' + (c.version || 1) + '</span>' +
                '</div>' +
                '<h3 class="crs-card-title">' + esc(c.name) + '</h3>' +
                (c.description ? '<p class="text-muted" style="margin:4px 0 0;">' + esc(c.description) + '</p>' : '') +
              '</div>' +
              '<div class="flex items-center gap-6 shrink-0" onclick="event.stopPropagation()">' +
                '<button type="button" class="btn btn-white btn-xs" onclick="crsOpenDetail(\'' + c.id + '\')">Xem</button>' +
                (canEdit ? '<button type="button" class="btn btn-soft btn-xs" onclick="crsOpenEdit(\'' + c.id + '\')">' + ic("edit", "ic-sm") + ' Sửa</button>' : '') +
                (canEdit ? '<button type="button" class="btn btn-danger-soft btn-xs" onclick="crsConfirmDeleteModal(\'' + c.id + '\')">Xóa</button>' : '') +
              '</div>' +
            '</div>' +
            '<div class="crs-card-materials">' +
              '<div class="crs-mat-label">' + ic("file", "ic-sm") + ' <span>Tài liệu khóa học (' + mats.length + '):</span></div>' +
              '<div class="crs-mat-chips">' +
                (mats.length
                  ? (function () {
                      var visibleMats = kw ? mats : mats.slice(0, 5);
                      var extraCnt = kw ? 0 : Math.max(0, mats.length - visibleMats.length);
                      return visibleMats.map(function (m) {
                        var isFld = !!(m.isFolder || m.type === "Folder");
                        var hi = kw && ((m.name || "").toLowerCase().indexOf(kw) !== -1 || (Array.isArray(m.files) && m.files.some(function (cf) { return (cf.name || "").toLowerCase().indexOf(kw) !== -1; })));
                        return '<span class="crs-mat-chip ' + (hi ? "match" : "") + '"><b>' + (isFld ? 'Thư mục' : esc(m.type)) + '</b> ' + esc(m.name) + (isFld ? (' (' + ((m.files && m.files.length) || m.fileCount || 0) + ' tệp)') : '') + '</span>';
                      }).join("") + (extraCnt > 0 ? '<span class="crs-mat-chip" style="background:#eef7f2;color:var(--primary);font-weight:700;">+' + extraCnt + ' học liệu khác</span>' : '');
                    })()
                  : '<span class="text-muted">Chưa có tài liệu đính kèm</span>') +
              '</div>' +
            '</div>' +
            '<div class="crs-card-foot">' +
              (canEdit
                ? '<span class="text-muted">' + ic("book", "ic-sm") + ' ' + clsInfo.active + ' lớp đang mở · ' + clsInfo.total + ' tổng lớp từng triển khai</span>'
                : '<span class="text-muted">' + ic("file", "ic-sm") + ' ' + mats.length + ' học liệu · Phiên bản v' + (c.version || 1) + '</span>') +
              '<span class="text-muted">Cập nhật: ' + esc(formatDateShort(c.updatedAt)) + '</span>' +
            '</div>' +
          '</div>'
        );
      }).join("")
    : '<div class="empty-state">Không tìm thấy khóa học nào khớp với từ khóa hoặc bộ lọc đã chọn.</div>';

  return (
    '<div class="kicker">QUẢN TRỊ CHƯƠNG TRÌNH ĐÀO TẠO</div>' +
    '<div class="page-header">' +
      '<div><h1>Quản lý khóa học</h1><p>' +
        (isStaff
          ? 'Tra cứu khung chương trình và kho học liệu của các khóa học thuộc trình độ bạn được phân công giảng dạy.'
          : 'Quản lý danh mục khóa học, trình độ (level), tổng số buổi học và kho tài liệu giảng dạy chuẩn hóa của trung tâm.') +
      '</p></div>' +
      '<div class="flex items-center gap-8">' +
        (canAudit ? '<button type="button" class="btn btn-white" onclick="crsOpenAuditPage()">' + ic("history", "ic-sm") + ' Lịch sử chỉnh sửa</button>' : '') +
        (canEdit ? '<button type="button" class="btn btn-soft" onclick="crsOpenUploadMaterialModal()">' + ic("upload", "ic-sm") + ' Thêm học liệu</button>' : '') +
        (canEdit ? '<button type="button" class="btn btn-primary btn-lg" onclick="crsOpenCreate()">' + ic("plus", "ic-sm") + ' Thêm khóa học</button>' : '') +
      '</div>' +
    '</div>' +
    '<div class="stat-grid">' +
      '<div class="stat-card"><div class="stat-top"><div class="stat-val">' + String(all.length).padStart(2, "0") + '</div><div class="stat-icon">' + ic("book") + '</div></div><div class="stat-label">Tổng số khóa học</div><div class="stat-sub">Theo lộ trình chuẩn IELTS</div></div>' +
      '<div class="stat-card ok"><div class="stat-top"><div class="stat-val">' + String(totalMats).padStart(2, "0") + '</div><div class="stat-icon">' + ic("file") + '</div></div><div class="stat-label">Tài liệu giảng dạy</div><div class="stat-sub">Giáo trình, slide &amp; audio</div></div>' +
      (canEdit ? '<div class="stat-card warn"><div class="stat-top"><div class="stat-val">' + String(totalActiveClasses).padStart(2, "0") + '</div><div class="stat-icon">' + ic("users") + '</div></div><div class="stat-label">Lớp học đang triển khai</div><div class="stat-sub">Áp dụng theo khung khóa học</div></div>' : '') +
    '</div>' +
    '<div class="card">' +
      '<div class="toolbar-row">' +
        '<div class="search-box" style="flex:1;min-width:240px;max-width:420px;"><span class="search-ic">' + ic("search", "ic-sm") + '</span><input id="crs-search" class="input" placeholder="Tìm tên khóa, trình độ, tên tài liệu..." value="' + esc(st.search) + '" oninput="crsSetSearch(this.value)"></div>' +
        '<div class="flex items-center gap-8 wrap">' +
          '<select class="input" style="width:auto;min-width:170px;padding:8px 12px;font-size:13px;" onchange="crsSetLevelFilter(this.value)" title="Lọc theo trình độ (Level)">' +
            '<option value="all"' + (st.filterLevel === "all" ? " selected" : "") + '>Tất cả trình độ</option>' +
            visibleLevels.map(function (lv) {
              return '<option value="' + esc(lv.key) + '"' + (st.filterLevel === lv.key ? " selected" : "") + '>' + esc(lv.key) + '</option>';
            }).join("") +
          '</select>' +
          '<select class="input" style="width:auto;min-width:165px;padding:8px 12px;font-size:13px;" onchange="crsSetSessionsFilter(this.value)" title="Lọc theo tổng số buổi học">' +
            '<option value="all"' + (st.filterSessions === "all" ? " selected" : "") + '>Mọi số buổi học</option>' +
            '<option value="le20"' + (st.filterSessions === "le20" ? " selected" : "") + '>≤ 20 buổi</option>' +
            '<option value="21_30"' + (st.filterSessions === "21_30" ? " selected" : "") + '>21 – 30 buổi</option>' +
            '<option value="gt30"' + (st.filterSessions === "gt30" ? " selected" : "") + '>&gt; 30 buổi</option>' +
          '</select>' +
        '</div>' +
      '</div>' +
      (hasActiveFilter
        ? '<div class="flex items-center justify-between mb-12 text-muted"><span>Hiển thị <b>' + filtered.length + '</b> / ' + all.length + ' khóa học phù hợp</span><button type="button" class="btn-link" onclick="crsResetFilters()">Xóa bộ lọc</button></div>'
        : '') +
      '<div class="crs-list-stack">' + cardsHtml + '</div>' +
    '</div>'
  );
}

function crsRenderFormView(u) {
  var st = crsEnsureState();
  var d = st.draft;
  if (!d) return crsRenderListView(u);
  var isEdit = st.mode === "edit";
  var fErr = d.fieldErrors || {};
  var editingCourse = isEdit ? crsGet(st.editingId) : null;
  var clsInfo = editingCourse ? crsCountClasses(editingCourse.name, editingCourse.id) : { active: 0 };

  var allDraftMats = d.materials || [];
  var activeCatFilter = d.matCategoryFilter || "all";
  var matKw = String(d.matSearch || "").trim().toLowerCase();
  var catCounts = { lecture: 0, textbook: 0, practice: 0 };
  allDraftMats.forEach(function (m) {
    var ck = crsGetMaterialCategoryKey(m);
    if (catCounts[ck] != null) catCounts[ck]++;
  });

  function renderOneMatItem(m, idx) {
    var isEditingMat = d.editingMatIdx === idx;
    var isFld = !!(m.isFolder || m.type === "Folder");
    var catKey = crsGetMaterialCategoryKey(m);
    var childFiles = Array.isArray(m.files) ? m.files : [];
    var isExpanded = !!(d.expandedFolders && d.expandedFolders[m.id]);

    if (isEditingMat) {
      return (
        '<div class="crs-mat-item editing">' +
          '<input class="input crs-mat-name-input" value="' + esc(m.name) + '" placeholder="Tên tài liệu / thư mục..." oninput="crsDraftUpdateMaterial(' + idx + ',\'name\',this.value)">' +
          '<div class="crs-mat-edit-meta">' +
            '<select class="input" style="flex:1;min-width:150px;height:30px;padding:3px 8px;font-size:12px;" onchange="crsDraftUpdateMaterial(' + idx + ',\'category\',this.value,true)">' +
              CRS_MATERIAL_CATEGORIES.map(function (cat) {
                return '<option value="' + cat.key + '"' + (catKey === cat.key ? " selected" : "") + '>' + esc(cat.title) + '</option>';
              }).join("") +
            '</select>' +
            '<span class="chip chip-muted" style="font-size:11px;padding:2px 8px;">' + (isFld ? ('Thư mục · ' + (childFiles.length || m.fileCount || 0) + ' tệp') : (esc(m.type || "PDF") + ' · ' + esc(m.size || "2.0 MB"))) + '</span>' +
          '</div>' +
          (isFld && childFiles.length
            ? '<div class="crs-mat-folder-files">' +
                childFiles.map(function (cf, cIdx) {
                  return '<div class="crs-mat-folder-file-row"><span class="chip chip-muted" style="padding:1px 6px;font-size:10.5px;">' + esc(cf.type) + '</span><span class="crs-folder-file-path" title="' + esc(cf.relativePath || cf.name) + '">' + esc(cf.relativePath || cf.name) + '</span><span class="text-muted" style="font-size:11px;">' + esc(cf.size) + '</span><button type="button" class="tbl-icon-btn danger" style="width:22px;height:22px;" onclick="crsDraftRemoveFolderChild(' + idx + ',' + cIdx + ')" title="Gỡ tệp này">' + ic("x") + '</button></div>';
                }).join("") +
              '</div>'
            : '') +
          '<div class="crs-mat-edit-actions">' +
            '<label class="crs-mat-replace-btn">' + ic("upload", "ic-sm") + ' <span>Chọn tệp từ máy tính (có thể chọn nhiều tệp)</span><input type="file" multiple accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.mp3,.wav,.m4a,.mp4,.png,.jpg,.jpeg,.zip" style="display:none;" onchange="crsDraftReplaceMaterialFile(' + idx + ',this)"></label>' +
            '<label class="crs-mat-replace-btn folder-btn">' + ic("folder", "ic-sm") + ' <span>Chọn thư mục</span><input type="file" webkitdirectory directory multiple style="display:none;" onchange="crsDraftReplaceMaterialFolder(' + idx + ',this)"></label>' +
            '<button type="button" class="btn btn-primary btn-xs" style="margin-left:auto;" onclick="crsToggleEditMatIdx(' + idx + ')">Xong</button>' +
          '</div>' +
        '</div>'
      );
    }

    return (
      '<div class="crs-mat-item-wrap">' +
        '<div class="crs-mat-item">' +
          (isFld
            ? '<span class="crs-mat-type-badge type-folder" title="Thư mục học liệu">' + ic("folder", "ic-sm") + '</span>'
            : '<span class="crs-mat-type-badge type-' + esc(String(m.type || "PDF").toLowerCase()) + '">' + esc(m.type || "PDF") + '</span>') +
          '<div class="crs-mat-item-main">' +
            '<div class="crs-mat-item-name" title="' + esc(m.name) + '">' + esc(m.name) + '</div>' +
            '<div class="crs-mat-item-sub">' +
              (isFld
                ? ('Thư mục · ' + (childFiles.length || m.fileCount || 0) + ' tệp · ' + esc(m.size || "—") +
                    (childFiles.length ? ' · <button type="button" class="crs-mat-folder-toggle" onclick="crsToggleFolderExpand(\'' + esc(m.id) + '\')">' + (isExpanded ? 'Thu gọn' : 'Xem danh sách tệp') + '</button>' : ''))
                : esc(m.size || "2.0 MB")) +
            '</div>' +
          '</div>' +
          '<div class="tbl-icon-actions crs-mat-icon-actions">' +
            '<button type="button" class="tbl-icon-btn" onclick="crsPreviewMaterial(\'draft\',\'\',' + idx + ')" title="Xem trước học liệu">' + ic("eye") + '</button>' +
            '<button type="button" class="tbl-icon-btn" onclick="crsDownloadMaterial(\'draft\',\'\',' + idx + ')" title="Tải xuống học liệu">' + ic("download") + '</button>' +
            '<button type="button" class="tbl-icon-btn" onclick="crsToggleEditMatIdx(' + idx + ')" title="Sửa tên, phân loại hoặc thay tệp">' + ic("edit") + '</button>' +
            '<button type="button" class="tbl-icon-btn danger" onclick="crsConfirmRemoveDraftMaterial(' + idx + ')" title="Xóa học liệu">' + ic("trash") + '</button>' +
          '</div>' +
        '</div>' +
        (isFld && isExpanded && childFiles.length
          ? '<div class="crs-mat-folder-files">' +
              childFiles.map(function (cf) {
                return '<div class="crs-mat-folder-file-row"><span class="chip chip-muted" style="padding:1px 6px;font-size:10.5px;">' + esc(cf.type) + '</span><span class="crs-folder-file-path" title="' + esc(cf.relativePath || cf.name) + '">' + esc(cf.relativePath || cf.name) + '</span><span class="text-muted" style="font-size:11px;">' + esc(cf.size) + '</span></div>';
              }).join("") +
            '</div>'
          : '') +
      '</div>'
    );
  }

  var visibleCats = activeCatFilter === "all"
    ? CRS_MATERIAL_CATEGORIES
    : CRS_MATERIAL_CATEGORIES.filter(function (c) { return c.key === activeCatFilter; });

  var matGroupsHtml = visibleCats.map(function (cat) {
    var items = [];
    allDraftMats.forEach(function (m, origIdx) {
      if (crsGetMaterialCategoryKey(m) !== cat.key) return;
      if (matKw) {
        var matchSelf = String(m.name || "").toLowerCase().indexOf(matKw) !== -1;
        var matchChild = Array.isArray(m.files) && m.files.some(function (cf) {
          return String(cf.relativePath || cf.name || "").toLowerCase().indexOf(matKw) !== -1;
        });
        if (!matchSelf && !matchChild) return;
      }
      items.push({ m: m, idx: origIdx });
    });
    var isCollapsed = !matKw && !!(d.collapsedGroups && d.collapsedGroups[cat.key]);
    return (
      '<div class="crs-mat-group ' + (isCollapsed ? "collapsed" : "") + '">' +
        '<div class="crs-mat-group-head">' +
          '<button type="button" class="crs-mat-group-toggle-btn" onclick="crsToggleMatGroupCollapse(\'' + cat.key + '\')" title="' + (isCollapsed ? "Mở rộng nhóm" : "Thu gọn nhóm") + '">' +
            '<span class="crs-mat-group-chev ' + (isCollapsed ? "rot" : "") + '">' + ic("chevronDown", "ic-sm") + '</span>' +
            ic(cat.icon, "ic-sm") +
            '<span>' + esc(cat.title) + '</span>' +
            '<span class="crs-mat-group-cnt">' + items.length + '</span>' +
          '</button>' +
          '<button type="button" class="crs-mat-group-add" onclick="crsOpenUploadMaterialModal({courseId:\'' + esc(st.editingId || "") + '\',fromCourseForm:true,category:\'' + cat.key + '\'})">' + ic("plus", "ic-sm") + ' Thêm</button>' +
        '</div>' +
        (!isCollapsed
          ? (items.length
              ? '<div class="crs-mat-list crs-mat-group-scroll">' + items.map(function (pair) { return renderOneMatItem(pair.m, pair.idx); }).join("") + '</div>'
              : '<div class="crs-mat-group-empty">' + (matKw ? 'Không tìm thấy học liệu phù hợp trong nhóm này.' : 'Chưa có học liệu trong nhóm này.') + '</div>')
          : '') +
      '</div>'
    );
  }).join("");

  var noticeBox = d.notice
    ? '<div class="alert alert-warn mb-16">' + ic("alert") + '<div><b>' + esc(d.notice.title) + ':</b> ' + esc(d.notice.text) + '</div></div>'
    : '';

  return (
    '<div class="mb-12"><button type="button" class="btn btn-ghost btn-sm" onclick="crsRequestCancelForm()">' + ic("arrowLeft", "ic-sm") + ' Quay lại danh sách khóa học</button></div>' +
    '<div class="kicker">' + (isEdit ? "CHỈNH SỬA KHÓA HỌC" : "THÊM MỚI KHÓA HỌC") + '</div>' +
    '<form id="crs-course-form" onsubmit="crsSaveCourse(event)" novalidate>' +
      '<div class="page-header">' +
        '<div><h1>' + (isEdit ? ('Sửa khóa học: ' + esc(editingCourse ? editingCourse.name : "")) : 'Thêm khóa học mới') + '</h1><p>' +
          (isEdit
            ? "Cập nhật thông tin khóa học, tổng số buổi học và thêm/sửa/gỡ tài liệu giảng dạy."
            : "Nhập thông tin khóa học, trình độ (level), tổng số buổi học và đính kèm tài liệu giảng dạy chuẩn.") +
        '</p></div>' +
        '<div class="flex items-center gap-8 shrink-0">' +
          '<button type="button" class="btn btn-white" onclick="crsRequestCancelForm()">Hủy</button>' +
          '<button type="submit" class="btn btn-primary btn-lg">' + ic("check", "ic-sm") + (isEdit ? ' Lưu thay đổi' : ' Lưu khóa học') + '</button>' +
        '</div>' +
      '</div>' +
      (isEdit
        ? '<div class="alert alert-warn mb-16">' + ic("info") + '<div><b>Phạm vi áp dụng thay đổi:</b> Những thay đổi về thông tin khóa học và tài liệu chỉ áp dụng cho <b>các lớp học được mở mới sau thời điểm chỉnh sửa</b>. ' + (clsInfo.active > 0 ? ('Hiện có <b>' + clsInfo.active + ' lớp học đang diễn ra</b> sẽ giữ nguyên cấu hình ban đầu.') : 'Các lớp học đã mở trước đó sẽ không bị thay đổi.') + '</div></div>'
        : '') +
      noticeBox +
      '<div class="crs-form-grid">' +
        '<div class="card usr-edit-form" style="margin-bottom:0;">' +
          '<div class="card-header"><h3 class="card-title">1. Thông tin khóa học</h3></div>' +
          '<label class="field-label" for="crs-name" style="margin-top:0;">Tên khóa học *</label>' +
          '<input id="crs-name" class="input ' + (fErr.name ? "is-error" : "") + '" placeholder="VD: Khóa 6: IELTS Master 8.0+" value="' + esc(d.name) + '" oninput="crsDraftSet(\'name\',this.value)">' +
          (fErr.name ? '<div class="field-error show">' + ic("alert", "ic-sm") + '<span>' + esc(fErr.name) + '</span></div>' : '') +
          '<div class="form-row-2 mt-12">' +
            '<div>' +
              '<div class="flex items-center justify-between" style="margin-bottom:6px;">' +
                '<label class="field-label" for="crs-level" style="margin:0;">Trình độ (Level) *</label>' +
                (d.customLevelMode
                  ? '<button type="button" class="btn-link" style="font-size:11.5px;font-weight:700;" onclick="UI.courses.draft.customLevelMode=false;UI.courses.draft.levelKey=\'\';render()">Chọn từ danh sách</button>'
                  : '') +
              '</div>' +
              (d.customLevelMode
                ? '<input id="crs-level" class="input ' + (fErr.levelKey ? "is-error" : "") + '" placeholder="Nhập tên trình độ mới (VD: Master, Chuyên sâu...)" value="' + esc(d.levelKey) + '" oninput="crsDraftSet(\'levelKey\',this.value)">'
                : '<select id="crs-level" class="input ' + (fErr.levelKey ? "is-error" : "") + '" onchange="crsDraftSet(\'levelKey\',this.value,true)">' +
                    '<option value="">-- Chọn trình độ --</option>' +
                    crsGetAllLevels().map(function (lv) {
                      return '<option value="' + esc(lv.key) + '"' + (d.levelKey === lv.key ? " selected" : "") + '>' + esc(lv.key) + '</option>';
                    }).join("") +
                    '<option value="__custom__">+ Thêm trình độ (Level) mới...</option>' +
                  '</select>') +
              (fErr.levelKey ? '<div class="field-error show">' + ic("alert", "ic-sm") + '<span>' + esc(fErr.levelKey) + '</span></div>' : '') +
            '</div>' +
            '<div>' +
              '<label class="field-label" for="crs-target" style="margin-top:0;">Điểm mục tiêu IELTS *</label>' +
              '<input id="crs-target" type="number" step="0.5" min="1" max="9" class="input ' + (fErr.targetScore ? "is-error" : "") + '" placeholder="VD: 6.5" value="' + esc(d.targetScore || "") + '" oninput="crsDraftSet(\'targetScore\',this.value)">' +
              (fErr.targetScore ? '<div class="field-error show">' + ic("alert", "ic-sm") + '<span>' + esc(fErr.targetScore) + '</span></div>' : '') +
            '</div>' +
          '</div>' +
          '<div class="form-row-2 mt-12">' +
            '<div>' +
              '<label class="field-label" for="crs-sessions" style="margin-top:0;">Số buổi học *</label>' +
              '<input id="crs-sessions" type="number" min="1" max="120" class="input ' + (fErr.totalSessions ? "is-error" : "") + '" placeholder="VD: 30, 36, 42" value="' + esc(d.totalSessions) + '" onchange="crsDraftSet(\'totalSessions\',this.value,true)" oninput="crsDraftSet(\'totalSessions\',this.value)">' +
              (fErr.totalSessions ? '<div class="field-error show">' + ic("alert", "ic-sm") + '<span>' + esc(fErr.totalSessions) + '</span></div>' : '') +
            '</div>' +
            '<div>' +
              '<label class="field-label" for="crs-hw-total" style="margin-top:0;">Số BTVN *</label>' +
              '<input id="crs-hw-total" type="number" min="0" max="120" class="input ' + (fErr.totalHomeworks ? "is-error" : "") + '" placeholder="Tự động: Số buổi - 2" value="' + esc(d.totalHomeworks != null ? d.totalHomeworks : "") + '" onchange="crsDraftSet(\'totalHomeworks\',this.value,true)" oninput="crsDraftSet(\'totalHomeworks\',this.value)">' +
              (fErr.totalHomeworks ? '<div class="field-error show">' + ic("alert", "ic-sm") + '<span>' + esc(fErr.totalHomeworks) + '</span></div>' : '') +
            '</div>' +
          '</div>' +
          '<div class="form-row-2 mt-12">' +
            '<div>' +
              '<label class="field-label" for="crs-max-abs" style="margin-top:0;">Số buổi nghỉ tối đa *</label>' +
              '<input id="crs-max-abs" type="number" min="0" max="20" class="input ' + (fErr.maxAbsences ? "is-error" : "") + '" placeholder="VD: 3" value="' + esc(d.maxAbsences != null ? d.maxAbsences : "3") + '" oninput="crsDraftSet(\'maxAbsences\',this.value)">' +
              (fErr.maxAbsences ? '<div class="field-error show">' + ic("alert", "ic-sm") + '<span>' + esc(fErr.maxAbsences) + '</span></div>' : '') +
            '</div>' +
            '<div>' +
              '<label class="field-label" for="crs-max-mk" style="margin-top:0;">Số buổi học bù tối đa *</label>' +
              '<input id="crs-max-mk" type="number" min="0" max="20" class="input ' + (fErr.maxMakeups ? "is-error" : "") + '" placeholder="VD: 3" value="' + esc(d.maxMakeups != null ? d.maxMakeups : "3") + '" oninput="crsDraftSet(\'maxMakeups\',this.value)">' +
              (fErr.maxMakeups ? '<div class="field-error show">' + ic("alert", "ic-sm") + '<span>' + esc(fErr.maxMakeups) + '</span></div>' : '') +
            '</div>' +
          '</div>' +
          '<div class="mt-12">' +
            '<label class="field-label" for="crs-hw-pct" style="margin-top:0;">Tỷ lệ BTVN tối thiểu phải hoàn thành (%) *</label>' +
            '<input id="crs-hw-pct" type="number" min="1" max="100" class="input ' + (fErr.minHomeworkPct ? "is-error" : "") + '" placeholder="VD: 80" value="' + esc(d.minHomeworkPct != null ? d.minHomeworkPct : "80") + '" oninput="crsDraftSet(\'minHomeworkPct\',this.value,true)">' +
            (fErr.minHomeworkPct ? '<div class="field-error show">' + ic("alert", "ic-sm") + '<span>' + esc(fErr.minHomeworkPct) + '</span></div>' : '') +
          '</div>' +
          (function () {
            var calc = crsCalcHomeworkSpecs(d.totalSessions, d.totalHomeworks, d.minHomeworkPct);
            var pctLabel = (d.minHomeworkPct !== "" && d.minHomeworkPct != null) ? d.minHomeworkPct : "80";
            return (
              '<div class="cls-course-spec-card mt-12">' +
                '<div class="cls-course-spec-grid" style="grid-template-columns:repeat(2,minmax(0,1fr));">' +
                  '<div class="cls-spec-pill"><span>Số BTVN tối thiểu (' + esc(pctLabel) + '%)</span><b>' + (calc.totalHomeworks ? (calc.minHomeworks + ' bài') : '—') + '</b></div>' +
                  '<div class="cls-spec-pill"><span>Số BTVN được thiếu tối đa</span><b>' + (calc.totalHomeworks ? (calc.maxMissingHomeworks + ' bài') : '—') + '</b></div>' +
                '</div>' +
                '<div class="text-muted" style="font-size:11.5px;margin-top:6px;">Tự động tính từ Số BTVN và Tỷ lệ hoàn thành tối thiểu. Mỗi buổi học giao 1 BTVN (trừ buổi kiểm tra giữa khóa và buổi học cuối cùng).</div>' +
              '</div>'
            );
          })() +
          '<label class="field-label" for="crs-desc">Mô tả mục tiêu khóa học</label>' +
          '<textarea id="crs-desc" class="input" rows="4" placeholder="Mô tả ngắn gọn chuẩn đầu ra, kỹ năng trọng tâm của khóa học..." oninput="crsDraftSet(\'description\',this.value)">' + esc(d.description) + '</textarea>' +
        '</div>' +
        '<div class="card crs-mat-card" style="margin-bottom:0;">' +
          '<div class="card-header">' +
            '<h3 class="card-title">2. Tài liệu khóa học (' + allDraftMats.length + ')</h3>' +
          '</div>' +
          (fErr.materials ? '<div class="field-error show mb-10">' + ic("alert", "ic-sm") + '<span>' + esc(fErr.materials) + '</span></div>' : '') +
          '<div class="crs-mat-cat-tabs">' +
            '<button type="button" class="crs-mat-cat-pill ' + (activeCatFilter === "all" ? "active" : "") + '" onclick="crsSetMatCategoryFilter(\'all\')">Tất cả (' + allDraftMats.length + ')</button>' +
            CRS_MATERIAL_CATEGORIES.map(function (cat) {
              return '<button type="button" class="crs-mat-cat-pill ' + (activeCatFilter === cat.key ? "active" : "") + '" onclick="crsSetMatCategoryFilter(\'' + cat.key + '\')">' + esc(cat.shortTitle) + ' (' + (catCounts[cat.key] || 0) + ')</button>';
            }).join("") +
          '</div>' +
          (allDraftMats.length >= 4
            ? '<div class="search-box crs-mat-search-box"><span class="search-ic">' + ic("search", "ic-sm") + '</span><input id="crs-mat-search" class="input" placeholder="Tìm nhanh tài liệu hoặc tệp trong thư mục..." value="' + esc(d.matSearch || "") + '" oninput="crsSetMatSearch(this.value)"></div>'
            : '') +
          '<div class="crs-mat-groups crs-mat-groups-scroll mb-12">' + matGroupsHtml + '</div>' +
          '<button type="button" class="crs-mat-drop-cta" style="margin-bottom:0;" onclick="crsOpenUploadMaterialModal({courseId:\'' + esc(st.editingId || "") + '\',fromCourseForm:true,category:\'' + (activeCatFilter === "all" ? "lecture" : activeCatFilter) + '\'})">' +
            '<span class="crs-mat-drop-ic">' + ic("upload", "ic-sm") + '</span>' +
            '<span><b>Tải lên học liệu hoặc cả thư mục</b><span class="text-muted" style="display:block;font-size:11.5px;font-weight:400;">Chọn nhiều tệp hoặc nguyên thư mục (PDF, Word, Slide, Audio, Ảnh...)</span></span>' +
          '</button>' +
        '</div>' +
      '</div>' +
      (isEdit && editingCourse
        ? (function () {
            var cLogs = (DB.courseAuditLogs || []).filter(function (l) { return l.courseId === editingCourse.id; });
            return (
              '<div class="card mt-16">' +
                '<div class="card-header">' +
                  '<h3 class="card-title">' + ic("history", "ic-sm") + ' 3. Lịch sử chỉnh sửa khóa học (' + cLogs.length + ')</h3>' +
                  '<button type="button" class="btn-link" style="font-size:12.5px;" onclick="crsOpenAuditPage(\'' + esc(editingCourse.id) + '\')">Xem toàn bộ lịch sử</button>' +
                '</div>' +
                (cLogs.length
                  ? '<div class="usr-timeline">' +
                      cLogs.slice(0, 5).map(function (l) {
                        var act = getUser(l.by);
                        return (
                          '<div class="usr-tl-item">' +
                            '<div class="usr-tl-dot"></div>' +
                            '<div class="usr-tl-body">' +
                              '<div class="usr-tl-head">' +
                                '<div><b>' + esc(act ? act.name : l.by) + '</b> · <span class="text-muted">' + formatDateTime(l.at) + '</span></div>' +
                                '<span class="chip ' + (l.actionType === "create" ? "chip-ok" : "chip-warn") + '">' + esc(l.versionLabel || (l.actionType === "create" ? "v1" : "Cập nhật")) + '</span>' +
                              '</div>' +
                              '<div class="text-sm mt-8">' + esc(l.summary) + '</div>' +
                              (l.changes && l.changes.length
                                ? l.changes.map(function (ch) {
                                    return '<div class="usr-tl-diff mt-8"><span class="text-muted" style="font-weight:600;">' + esc(ch.field) + ':</span> <span class="usr-diff-old">' + esc(ch.oldVal) + '</span> → <span class="usr-diff-new">' + esc(ch.newVal) + '</span></div>';
                                  }).join("")
                                : '') +
                            '</div>' +
                          '</div>'
                        );
                      }).join("") +
                    '</div>'
                  : '<div class="text-muted text-sm">Chưa có lịch sử chỉnh sửa nào cho khóa học này.</div>') +
              '</div>'
            );
          })()
        : '') +
    '</form>'
  );
}

/* ==================== Direct ?screen=crs_... Routes ==================== */
function crsApplyScreenParam(sc) {
  if (sc === "crs_list") {
    loginAs(getUser("GVT001"));
    navigateTo("courses");
    return true;
  }
  if (sc === "crs_audit") {
    loginAs(getUser("GVT001"));
    navigateTo("courses");
    crsOpenAuditPage();
    return true;
  }
  if (sc === "crs_upload_material") {
    loginAs(getUser("GVT001"));
    navigateTo("courses");
    crsOpenEdit("CRS-004");
    crsOpenUploadMaterialModal({ courseId: "CRS-004", fromCourseForm: true });
    return true;
  }
  if (sc === "crs_upload_multi") {
    loginAs(getUser("GVT001"));
    navigateTo("courses");
    crsOpenUploadMaterialModal();
    UI.courses.matModal.selectedCourses = { "CRS-001": true, "CRS-002": true };
    crsRenderUploadMaterialModal();
    return true;
  }
  if (sc === "crs_search") {
    loginAs(getUser("GVT001"));
    navigateTo("courses");
    UI.courses.search = "Writing";
    UI.courses.filterSessions = "gt30";
    render();
    return true;
  }
  if (sc === "crs_add") {
    loginAs(getUser("GVT001"));
    navigateTo("courses");
    crsOpenCreate();
    UI.courses.draft.name = "Khóa 6: IELTS Master";
    UI.courses.draft.levelKey = "Nâng cao";
    UI.courses.draft.totalSessions = "40";
    UI.courses.draft.description = "Luyện đề tăng tốc mục tiêu Band 7.5 – 8.0+ chuyên sâu cả 4 kỹ năng.";
    UI.courses.draft.materials = [
      { id: "MAT-NEW-1", name: "Giáo trình IELTS Academic Reading & Listening.pdf", type: "PDF", size: "5.4 MB" },
      { id: "MAT-NEW-2", name: "Bộ đề Writing Task 1 & 2 Mẫu Band 7.0+.docx", type: "DOCX", size: "1.9 MB" }
    ];
    render();
    return true;
  }
  if (sc === "crs_add_err") {
    loginAs(getUser("GVT001"));
    navigateTo("courses");
    crsOpenCreate();
    UI.courses.draft.name = "Khóa 1: Foundation"; // Trùng tên
    UI.courses.draft.levelKey = "";
    UI.courses.draft.totalSessions = "0";
    crsSaveCourse();
    return true;
  }
  if (sc === "crs_edit") {
    loginAs(getUser("GVT001"));
    navigateTo("courses");
    crsOpenEdit("CRS-004");
    return true;
  }
  if (sc === "crs_edit_nochange") {
    loginAs(getUser("GVT001"));
    navigateTo("courses");
    crsOpenEdit("CRS-004");
    crsSaveCourse();
    return true;
  }
  if (sc === "crs_edit_discard") {
    loginAs(getUser("GVT001"));
    navigateTo("courses");
    crsOpenEdit("CRS-004");
    crsDraftSet("totalSessions", "44", false);
    crsRequestCancelForm();
    return true;
  }
  if (sc === "crs_edit_err") {
    loginAs(getUser("GVT001"));
    navigateTo("courses");
    crsOpenEdit("CRS-004");
    UI.courses.draft.name = "";
    UI.courses.draft.totalSessions = "-5";
    crsSaveCourse();
    return true;
  }
  if (sc === "crs_delete") {
    loginAs(getUser("GVT001"));
    navigateTo("courses");
    crsConfirmDeleteModal("CRS-005");
    return true;
  }
  if (sc === "crs_delete_blocked") {
    loginAs(getUser("GVT001"));
    navigateTo("courses");
    crsConfirmDeleteModal("CRS-004");
    return true;
  }
  if (sc === "crs_detail") {
    loginAs(getUser("GVT001"));
    navigateTo("courses");
    crsOpenDetail("CRS-004");
    return true;
  }
  if (sc === "crs_gvu_view") {
    loginAs(getUser("GVU001"));
    navigateTo("courses");
    return true;
  }
  if (sc === "crs_staff_view") {
    loginAs(getUser("GV004"));
    navigateTo("courses");
    return true;
  }
  return false;
}
