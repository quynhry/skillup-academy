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
  { key: "lecture", icon: "file", title: "Tài liệu học tập / Bài giảng", desc: "PDF, Word, Excel, Slide, Hình ảnh (PNG/JPG), Audio..." },
  { key: "textbook", icon: "book", title: "Giáo trình / Sách giáo khoa", desc: "Sách giáo trình chính khóa (có thể đính kèm các file nghe)" },
  { key: "practice", icon: "clipboard", title: "Bộ đề luyện tập / Đáp án", desc: "Đề luyện tập PDF/Word kèm file nghe hoặc đáp án" }
];

var CRS_MATERIAL_TYPES = ["PDF", "Slide", "DOCX", "Audio", "Video", "XLSX", "IMG"];

var CRS_LIBRARY_MATERIALS = [
  { name: "Giáo trình IELTS Academic Reading & Listening.pdf", type: "PDF", size: "5.4 MB" },
  { name: "Slide Ngữ pháp Trọng tâm & Paraphrasing.pptx", type: "Slide", size: "4.1 MB" },
  { name: "Bộ đề Writing Task 1 & 2 Mẫu Band 7.0+.docx", type: "DOCX", size: "1.9 MB" },
  { name: "Audio Luyện nghe Part 1-4 Chuẩn Phòng Thi.mp3", type: "Audio", size: "22.6 MB" }
];

function crsDefaultState() {
  return {
    mode: "list", // "list" | "create" | "edit" | "audit"
    search: "",
    filterLevel: "all",
    filterSessions: "all", // "all" | "le20" | "21_30" | "gt30"
    auditFilterType: "all",
    auditFilterCourse: "all",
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

function crsGet(id) {
  return (DB.courses || []).find(function (c) { return c.id === id; }) || null;
}

function crsLevelLabelByKey(key) {
  var found = CRS_LEVEL_OPTIONS.find(function (o) { return o.key === key; });
  return found ? found.label : key;
}

function crsSyncGlobalCourseNames() {
  if (typeof SKILLUP_COURSES !== "undefined" && Array.isArray(SKILLUP_COURSES)) {
    SKILLUP_COURSES.length = 0;
    (DB.courses || []).forEach(function (c) {
      if (c.name && SKILLUP_COURSES.indexOf(c.name) === -1) SKILLUP_COURSES.push(c.name);
    });
  }
}

function crsCountClasses(courseName) {
  var all = (DB.classes || []).filter(function (cl) { return cl.level === courseName; });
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
  st.editingId = null;
  st.draft = null;
  UI.modal = null;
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
  if (d.fieldErrors) delete d.fieldErrors[field];
  if (field === "levelKey") {
    var lv = CRS_LEVEL_OPTIONS.find(function (o) { return o.key === val; });
    if (lv && !String(d.targetScore || "").trim()) {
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

function crsOpenUploadMaterialModal(opts) {
  opts = opts || {};
  var st = crsEnsureState();
  var defaultTarget = opts.target || "class"; // "class" | "course"
  var selectedClasses = {};
  if (opts.classId) selectedClasses[opts.classId] = true;
  st.matModal = {
    category: "lecture",
    title: "",
    files: [],
    target: defaultTarget,
    filterLevel: "all",
    filterCourse: "all",
    searchClass: "",
    selectedClasses: selectedClasses,
    targetCourseId: opts.courseId || (DB.courses && DB.courses[0] ? DB.courses[0].id : ""),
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
    var ext = (f.name.split(".").pop() || "PDF").toUpperCase();
    var mType = ext === "PPTX" || ext === "PPT" ? "Slide"
      : ext === "MP3" || ext === "WAV" ? "Audio"
      : ext === "MP4" ? "Video"
      : ext === "DOCX" || ext === "DOC" ? "DOCX"
      : ext === "XLSX" || ext === "XLS" ? "XLSX"
      : ext === "PNG" || ext === "JPG" || ext === "JPEG" ? "IMG"
      : "PDF";
    var sizeMb = f.size ? ((f.size / (1024 * 1024)).toFixed(1) + " MB") : "2.1 MB";
    st.matModal.files.push({
      id: "MAT-" + Date.now() + "-" + i,
      name: f.name,
      type: mType,
      size: sizeMb
    });
  }
  if (!st.matModal.title && st.matModal.files.length === 1) {
    st.matModal.title = st.matModal.files[0].name.replace(/\.[^.]+$/, "");
  }
  delete st.matModal.errors.files;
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

function crsMatSubmit(e) {
  if (e) e.preventDefault();
  var st = crsEnsureState();
  var m = st.matModal;
  if (!m) return;
  var errs = {};
  var title = String(m.title || "").trim();
  if (!title) errs.title = "Vui lòng nhập tên tài liệu hoặc thư mục lưu trữ";
  if (!m.files || !m.files.length) errs.files = "Vui lòng chọn ít nhất 1 tệp tải lên";
  var selClassIds = Object.keys(m.selectedClasses || {}).filter(function (k) { return m.selectedClasses[k]; });
  if (m.target === "class" && !selClassIds.length) {
    errs.target = "Vui lòng chọn ít nhất 1 lớp học để lưu tài liệu";
  }
  if (m.target === "course" && !m.fromCourseForm && !m.targetCourseId) {
    errs.target = "Vui lòng chọn khóa học / trình độ trong kho giáo trình chung";
  }
  m.errors = errs;
  if (Object.keys(errs).length > 0) {
    crsRenderUploadMaterialModal();
    return;
  }

  var catObj = CRS_MATERIAL_CATEGORIES.find(function (c) { return c.key === m.category; });
  var catLabel = catObj ? catObj.title : "Học liệu";
  var createdItems = m.files.map(function (f, i) {
    return {
      id: "MAT-" + Date.now() + "-" + i,
      name: m.files.length === 1 ? (title + (/\.[a-z0-9]{2,5}$/i.test(title) ? "" : ("." + f.name.split(".").pop()))) : (title + " – " + f.name),
      type: f.type,
      category: m.category,
      categoryLabel: catLabel,
      size: f.size
    };
  });

  if (m.target === "course") {
    if (m.fromCourseForm && st.draft) {
      createdItems.forEach(function (it) { st.draft.materials.push(it); });
      UI.modal = null;
      st.matModal = null;
      toast("Đã thêm " + createdItems.length + " học liệu vào biểu mẫu khóa học.");
      render();
      return;
    }
    var targetCrs = crsGet(m.targetCourseId);
    if (targetCrs) {
      targetCrs.materials = targetCrs.materials || [];
      var oldCount = targetCrs.materials.length;
      createdItems.forEach(function (it) { targetCrs.materials.push(it); });
      var oldV = targetCrs.version || 1;
      targetCrs.version = oldV + 1;
      targetCrs.updatedAt = Date.now();
      targetCrs.updatedBy = currentUser() ? currentUser().id : "GVT001";
      crsAddAuditLog({
        courseId: targetCrs.id,
        courseName: targetCrs.name,
        actionType: "edit",
        versionLabel: "v" + oldV + " → v" + targetCrs.version,
        summary: "Tải lên " + createdItems.length + " học liệu vào Kho giáo trình chung (" + catLabel + ")",
        changes: [{ field: "Tài liệu khóa học", oldVal: oldCount + " tài liệu", newVal: targetCrs.materials.length + " tài liệu (+ " + title + ")" }],
        by: currentUser() ? currentUser().id : "GVT001"
      });
      saveDB(DB);
      UI.modal = null;
      st.matModal = null;
      toast("Đã lưu " + createdItems.length + " học liệu vào Kho giáo trình chung của " + targetCrs.name + ".");
      render();
    }
  } else {
    selClassIds.forEach(function (cid) {
      var cls = getClass(cid);
      if (!cls) return;
      cls.materials = cls.materials || [];
      createdItems.forEach(function (it) { cls.materials.push(Object.assign({}, it)); });
      if (typeof clsAddAuditLog === "function") {
        clsAddAuditLog(cls.id, "Thêm học liệu mới vào kho lớp", catLabel + ": " + title + " (" + createdItems.length + " tệp)", currentUser() ? currentUser().id : "GVT001", {
          category: "class",
          badgeLabel: "Học liệu lớp"
        });
      }
    });
    saveDB(DB);
    UI.modal = null;
    st.matModal = null;
    toast("Đã lưu " + createdItems.length + " học liệu vào " + selClassIds.length + " lớp học đã chọn.");
    render();
  }
}

function crsRenderUploadMaterialModal() {
  var st = crsEnsureState();
  var m = st.matModal;
  if (!m) return;
  var errs = m.errors || {};
  var filteredClasses = crsMatGetFilteredClasses(m);
  var selCount = Object.keys(m.selectedClasses || {}).filter(function (k) { return m.selectedClasses[k]; }).length;
  var allVisibleSel = filteredClasses.length > 0 && filteredClasses.every(function (c) { return !!m.selectedClasses[c.id]; });

  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this){UI.courses.matModal=null;closeModal();}">' +
      '<div class="modal-box crs-up-modal">' +
        '<div class="crs-up-head">' +
          '<div class="crs-up-title">' + ic("upload", "ic-sm") + '<span>Thêm học liệu mới</span></div>' +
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

          '<div class="crs-up-sec-label mt-14">3. Chọn tệp tải lên (PDF, Word, Excel, Slide, Audio, Ảnh PNG/JPG...) <span style="color:var(--danger)">*</span></div>' +
          '<div class="crs-up-file-row">' +
            '<label class="crs-up-dashed-btn">' +
              ic("upload", "ic-sm") + ' <span>Chọn tệp từ máy tính (có thể chọn nhiều tệp)</span>' +
              '<input type="file" multiple accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.mp3,.wav,.png,.jpg,.jpeg,.zip" style="display:none;" onchange="crsMatHandleFiles(this)">' +
            '</label>' +
          '</div>' +
          (m.files.length
            ? '<div class="crs-up-file-list">' +
                m.files.map(function (f, idx) {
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
            : '<div class="text-muted" style="font-size:12px;margin-top:6px;">Chưa chọn tệp nào. Hỗ trợ đầy đủ PDF, DOCX, XLSX, PPTX, MP3, WAV, PNG, JPG...</div>') +
          (errs.files ? '<div class="field-error show">' + ic("alert", "ic-sm") + '<span>' + esc(errs.files) + '</span></div>' : '') +

          '<div class="crs-up-sec-label mt-14">4. Chọn nơi lưu tài liệu:</div>' +
          '<div class="crs-up-target-grid">' +
            '<button type="button" class="crs-up-target-card ' + (m.target === "class" ? "active" : "") + '" onclick="crsMatSet(\'target\',\'class\',true)">' +
              '<span class="crs-up-radio ' + (m.target === "class" ? "checked" : "") + '"></span>' +
              '<div style="text-align:left;min-width:0;">' +
                '<div class="crs-up-target-title">' + ic("users", "ic-sm") + ' <span>Lưu vào Lớp học cụ thể</span></div>' +
                '<div class="crs-up-target-desc">Chọn một hoặc nhiều lớp học để thêm tài liệu vào kho của lớp</div>' +
              '</div>' +
            '</button>' +
            '<button type="button" class="crs-up-target-card ' + (m.target === "course" ? "active" : "") + '" onclick="crsMatSet(\'target\',\'course\',true)">' +
              '<span class="crs-up-radio ' + (m.target === "course" ? "checked" : "") + '"></span>' +
              '<div style="text-align:left;min-width:0;">' +
                '<div class="crs-up-target-title">' + ic("book", "ic-sm") + ' <span>Lưu vào Kho giáo trình chung</span></div>' +
                '<div class="crs-up-target-desc">Tự động kế thừa cho toàn bộ các lớp thuộc Trình độ tương ứng</div>' +
              '</div>' +
            '</button>' +
          '</div>' +

          (m.target === "class"
            ? '<div class="crs-up-scope-box mt-12">' +
                '<div class="form-row-2">' +
                  '<div>' +
                    '<label class="field-label" style="margin-top:0;font-size:12px;">Lọc theo Trình độ IELTS:</label>' +
                    '<select class="input" style="height:35px;padding:5px 10px;font-size:12.5px;" onchange="crsMatSet(\'filterLevel\',this.value,true)">' +
                      '<option value="all"' + (m.filterLevel === "all" ? " selected" : "") + '>Tất cả trình độ</option>' +
                      CRS_LEVEL_OPTIONS.map(function (lv) {
                        return '<option value="' + esc(lv.key) + '"' + (m.filterLevel === lv.key ? " selected" : "") + '>' + esc(lv.label) + '</option>';
                      }).join("") +
                    '</select>' +
                  '</div>' +
                  '<div>' +
                    '<label class="field-label" style="margin-top:0;font-size:12px;">Lọc theo Chương trình / Khóa:</label>' +
                    '<select class="input" style="height:35px;padding:5px 10px;font-size:12.5px;" onchange="crsMatSet(\'filterCourse\',this.value,true)">' +
                      '<option value="all"' + (m.filterCourse === "all" ? " selected" : "") + '>Tất cả chương trình</option>' +
                      (DB.courses || []).map(function (co) {
                        return '<option value="' + esc(co.name) + '"' + (m.filterCourse === co.name ? " selected" : "") + '>' + esc(co.name) + '</option>';
                      }).join("") +
                    '</select>' +
                  '</div>' +
                '</div>' +
                '<div class="search-box mt-10" style="width:100%;"><span class="search-ic">' + ic("search", "ic-sm") + '</span><input class="input" style="height:35px;font-size:12.5px;" placeholder="Tìm nhanh theo tên hoặc mã lớp học..." value="' + esc(m.searchClass) + '" oninput="crsMatSet(\'searchClass\',this.value,true)"></div>' +
                '<div class="flex items-center justify-between mt-10 mb-6" style="font-size:12.5px;">' +
                  '<b>Danh sách lớp (' + selCount + '/' + filteredClasses.length + ' đã chọn):</b>' +
                  '<button type="button" class="btn-link" style="font-size:12px;font-weight:700;" onclick="crsMatToggleSelectAllClasses()">' + (allVisibleSel ? "Bỏ chọn tất cả" : ("Chọn tất cả (" + filteredClasses.length + " lớp)")) + '</button>' +
                '</div>' +
                '<div class="crs-up-cls-list">' +
                  (filteredClasses.length
                    ? filteredClasses.map(function (c) {
                        var checked = !!m.selectedClasses[c.id];
                        var crsObj = (DB.courses || []).find(function (co) { return co.name === c.level; });
                        var badgeTxt = crsObj ? (crsObj.levelKey + " · " + (crsObj.targetScore || "")) : (c.levelCode || c.level);
                        return (
                          '<label class="crs-up-cls-row ' + (checked ? "selected" : "") + '">' +
                            '<input type="checkbox" ' + (checked ? "checked" : "") + ' onchange="crsMatToggleClass(\'' + esc(c.id) + '\')">' +
                            '<span class="crs-up-cls-name">' + esc(c.name) + '</span>' +
                            '<span class="chip chip-muted" style="font-size:11px;padding:2px 8px;">' + esc(badgeTxt) + '</span>' +
                            '<span class="crs-up-cls-code">' + esc(c.id) + '</span>' +
                          '</label>'
                        );
                      }).join("")
                    : '<div class="text-muted text-sm" style="padding:12px;text-align:center;">Không có lớp học phù hợp bộ lọc.</div>') +
                '</div>' +
              '</div>'
            : '<div class="crs-up-scope-box mt-12">' +
                '<label class="field-label" style="margin-top:0;font-size:12.5px;">Chọn Khóa học / Trình độ áp dụng trong Kho giáo trình chung <span style="color:var(--danger)">*</span></label>' +
                '<select class="input" onchange="crsMatSet(\'targetCourseId\',this.value,true)" ' + (m.fromCourseForm ? "disabled" : "") + '>' +
                  (DB.courses || []).map(function (co) {
                    return '<option value="' + esc(co.id) + '"' + (m.targetCourseId === co.id ? " selected" : "") + '>' + esc(co.name) + ' · ' + esc(co.level) + '</option>';
                  }).join("") +
                '</select>' +
                '<div class="text-muted" style="font-size:12px;margin-top:6px;">Học liệu sẽ tự động kế thừa cho toàn bộ các lớp học mới thuộc trình độ tương ứng.</div>' +
              '</div>') +
          (errs.target ? '<div class="field-error show mt-8">' + ic("alert", "ic-sm") + '<span>' + esc(errs.target) + '</span></div>' : '') +

          '<div class="crs-up-foot">' +
            '<button type="button" class="btn btn-ghost" onclick="UI.courses.matModal=null;closeModal()">Hủy</button>' +
            '<button type="submit" class="btn btn-primary">' + ic("upload", "ic-sm") + ' Lưu học liệu</button>' +
          '</div>' +
        '</form>' +
      '</div>' +
    '</div>';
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

function crsDraftUpdateMaterial(idx, field, val) {
  var d = crsEnsureState().draft;
  if (!d || !d.materials[idx]) return;
  d.materials[idx][field] = val;
}

function crsDraftRemoveMaterial(idx) {
  var d = crsEnsureState().draft;
  if (!d) return;
  d.materials.splice(idx, 1);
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
    errs.push("Vui lòng chọn trình độ (Level) cho khóa học.");
    fErrs.levelKey = "Trường này là bắt buộc";
  }

  if (!targetScoreRaw || isNaN(targetScoreNum) || targetScoreNum < 1 || targetScoreNum > 9) {
    errs.push("Điểm mục tiêu IELTS phải nằm trong khoảng 1.0 – 9.0.");
    fErrs.targetScore = "Nhập điểm mục tiêu hợp lệ (1.0 – 9.0)";
  }

  if (isNaN(totalSessions) || totalSessions <= 0 || totalSessions > 120) {
    errs.push("Tổng số buổi học của level phải là số nguyên dương (từ 1 đến 120 buổi).");
    fErrs.totalSessions = "Nhập số buổi hợp lệ (1 – 120)";
  }

  if (isNaN(totalHomeworksNum) || totalHomeworksNum < 0 || (!isNaN(totalSessions) && totalHomeworksNum > totalSessions)) {
    errs.push("Số BTVN không được âm hoặc lớn hơn tổng số buổi học.");
    fErrs.totalHomeworks = "Nhập số BTVN hợp lệ";
  }

  if (isNaN(maxAbsencesNum) || maxAbsencesNum < 0 || maxAbsencesNum > 20) {
    errs.push("Số buổi nghỉ tối đa phải là số nguyên từ 0 đến 20.");
    fErrs.maxAbsences = "Nhập số buổi nghỉ hợp lệ";
  }

  if (isNaN(maxMakeupsNum) || maxMakeupsNum < 0 || maxMakeupsNum > 20) {
    errs.push("Số buổi học bù tối đa phải là số nguyên từ 0 đến 20.");
    fErrs.maxMakeups = "Nhập số buổi học bù hợp lệ";
  }

  var minPctNum = (d.minHomeworkPct === "" || d.minHomeworkPct == null) ? 80 : parseFloat(d.minHomeworkPct);
  if (isNaN(minPctNum) || minPctNum < 1 || minPctNum > 100) {
    errs.push("Tỷ lệ BTVN tối thiểu phải nằm trong khoảng 1% – 100%.");
    fErrs.minHomeworkPct = "Nhập tỷ lệ hợp lệ (1 – 100%)";
  }

  var derivedHw = crsCalcHomeworkSpecs(totalSessions, totalHomeworksNum, isNaN(minPctNum) ? 80 : minPctNum);

  (d.materials || []).forEach(function (m, idx) {
    if (!String(m.name || "").trim()) {
      errs.push("Tài liệu dòng " + (idx + 1) + " chưa có tên.");
    }
  });

  if (errs.length) {
    d.errors = errs;
    d.fieldErrors = fErrs;
    render();
    return;
  }

  var cleanMats = (d.materials || []).map(function (m, i) {
    return {
      id: m.id || ("MAT-" + Date.now() + "-" + i),
      name: String(m.name).trim(),
      type: m.type || "PDF",
      size: m.size || "2.0 MB"
    };
  });

  if (st.mode === "edit" && st.editingId) {
    var existing = crsGet(st.editingId);
    if (!existing) return;
    var diffs = [];
    if (existing.name !== name) diffs.push({ field: "Tên khóa học", oldVal: existing.name, newVal: name });
    if (existing.levelKey !== levelKey) diffs.push({ field: "Trình độ", oldVal: existing.level, newVal: crsLevelLabelByKey(levelKey) });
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
    var oldMatKey = (existing.materials || []).map(function (m) { return m.name; }).join("|");
    var newMatKey = cleanMats.map(function (m) { return m.name; }).join("|");
    if (oldMatKey !== newMatKey) {
      diffs.push({ field: "Tài liệu khóa học", oldVal: (existing.materials || []).length + " tài liệu", newVal: cleanMats.length + " tài liệu" });
    }
    if ((existing.description || "") !== String(d.description || "").trim()) {
      diffs.push({ field: "Mô tả mục tiêu", oldVal: existing.description ? "Bản cũ" : "Trống", newVal: "Đã cập nhật mô tả" });
    }

    var oldVer = existing.version || 1;
    var newVer = oldVer + 1;
    existing.name = name;
    existing.levelKey = levelKey;
    existing.level = crsLevelLabelByKey(levelKey);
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
    // Lưu ý: KHÔNG ghi đè cấu hình của các lớp học đã mở trước đó!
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
      level: crsLevelLabelByKey(levelKey),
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

/* ==================== Detail & Delete Modals ==================== */
function crsOpenDetailModal(courseId) {
  var c = crsGet(courseId);
  if (!c) return;
  var clsInfo = crsCountClasses(c.name);
  var updater = c.updatedBy ? getUser(c.updatedBy) : null;

  var matHtml = (c.materials && c.materials.length)
    ? c.materials.map(function (m) {
        return (
          '<div class="crs-mat-row">' +
            '<div class="flex items-center gap-8"><span class="chip chip-ok">' + esc(m.type) + '</span><b>' + esc(m.name) + '</b></div>' +
            '<span class="text-muted">' + esc(m.size) + '</span>' +
          '</div>'
        );
      }).join("")
    : '<div class="text-muted">Khóa học chưa đính kèm tài liệu nào.</div>';

  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="modal-box wide">' +
        '<div class="modal-head">' +
          '<div><h3>' + esc(c.name) + '</h3><div class="text-muted">' + esc(c.id) + ' · ' + esc(c.level) + ' · Phiên bản v' + (c.version || 1) + '</div></div>' +
          '<button type="button" class="icon-btn" onclick="closeModal()">' + ic("x") + '</button>' +
        '</div>' +
        '<div class="crs-detail-meta">' +
          '<div><span>Trình độ (Level)</span><b>' + esc(c.level) + '</b></div>' +
          '<div><span>Điểm mục tiêu IELTS</span><b>' + esc(c.targetScore || "—") + '</b></div>' +
          '<div><span>Tổng số buổi học</span><b>' + c.totalSessions + ' buổi</b></div>' +
          '<div><span>Số BTVN (' + (c.minHomeworkPct != null ? c.minHomeworkPct : 80) + '% tối thiểu)</span><b>' + (c.totalHomeworks || 0) + ' bài (tối thiểu ' + (c.minHomeworks || 0) + ' · thiếu tối đa ' + (c.maxMissingHomeworks || 0) + ')</b></div>' +
          '<div><span>Nghỉ / Học bù tối đa</span><b>' + (c.maxAbsences != null ? c.maxAbsences : 3) + ' buổi / ' + (c.maxMakeups != null ? c.maxMakeups : 3) + ' buổi</b></div>' +
          '<div><span>Lớp đang diễn ra</span><b>' + clsInfo.active + ' lớp</b></div>' +
          '<div><span>Cập nhật gần nhất</span><b>' + esc(formatDateTime(c.updatedAt)) + (updater ? (' · ' + esc(updater.name)) : '') + '</b></div>' +
        '</div>' +
        (c.description ? '<p class="text-muted mt-12">' + esc(c.description) + '</p>' : '') +
        '<div class="mt-16">' +
          '<div style="font-weight:700;font-size:13.5px;margin-bottom:8px;">Danh sách tài liệu khóa học (' + (c.materials || []).length + ')</div>' +
          '<div class="crs-mat-list">' + matHtml + '</div>' +
        '</div>' +
        (function () {
          var cLogs = (DB.courseAuditLogs || []).filter(function (l) { return l.courseId === c.id; });
          return (
            '<div class="mt-16">' +
              '<div class="flex items-center justify-between mb-8">' +
                '<div style="font-weight:700;font-size:13.5px;">' + ic("history", "ic-sm") + ' Lịch sử chỉnh sửa khóa học (' + cLogs.length + ')</div>' +
                (cLogs.length ? '<button type="button" class="btn-link" style="font-size:12px;" onclick="crsOpenAuditPage(\'' + esc(c.id) + '\')">Xem toàn bộ</button>' : '') +
              '</div>' +
              (cLogs.length
                ? '<div class="usr-timeline">' +
                    cLogs.slice(0, 3).map(function (l) {
                      var act = getUser(l.by);
                      return (
                        '<div class="usr-tl-item">' +
                          '<div class="usr-tl-dot"></div>' +
                          '<div class="usr-tl-body">' +
                            '<div class="usr-tl-head"><div><b>' + esc(act ? act.name : l.by) + '</b> · <span class="text-muted">' + formatDateTime(l.at) + '</span></div><span class="chip ' + (l.actionType === "create" ? "chip-ok" : "chip-warn") + '">' + esc(l.versionLabel || (l.actionType === "create" ? "Tạo mới" : "Chỉnh sửa")) + '</span></div>' +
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
        })() +
        '<div class="modal-foot">' +
          (crsCanManage(currentUser()) ? '<button type="button" class="btn btn-soft" onclick="closeModal();crsOpenEdit(\'' + c.id + '\')">' + ic("edit", "ic-sm") + ' Sửa khóa học</button>' : '') +
          '<button type="button" class="btn btn-primary" onclick="closeModal()">Đóng</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  render();
}

function crsConfirmDeleteModal(courseId) {
  var u = currentUser();
  if (!crsCanManage(u)) {
    return toast("Chỉ Giáo vụ trưởng mới có quyền xóa khóa học.", "warn");
  }
  var c = crsGet(courseId);
  if (!c) return;
  var clsInfo = crsCountClasses(c.name);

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
  var clsInfo = crsCountClasses(c.name);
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
  if (st.mode === "audit") {
    return crsRenderAuditView(u);
  }
  if ((st.mode === "create" || st.mode === "edit") && crsCanManage(u)) {
    return crsRenderFormView(u);
  }
  return crsRenderListView(u);
}

function crsRenderListView(u) {
  var st = crsEnsureState();
  var canEdit = crsCanManage(u);
  var all = DB.courses || [];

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
        return (m.name || "").toLowerCase().indexOf(kw) !== -1;
      });
      if (!inName && !inLevel && !inDesc && !inMat) return false;
    }
    return true;
  });

  var totalMats = all.reduce(function (acc, c) { return acc + (c.materials || []).length; }, 0);
  var totalActiveClasses = (DB.classes || []).filter(function (cl) { return !cl.ended; }).length;
  var hasActiveFilter = !!(kw || st.filterLevel !== "all" || st.filterSessions !== "all");

  var cardsHtml = filtered.length
    ? filtered.map(function (c) {
        var clsInfo = crsCountClasses(c.name);
        var mats = c.materials || [];
        return (
          '<div class="crs-card">' +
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
              '<div class="flex items-center gap-6 shrink-0">' +
                '<button type="button" class="btn btn-white btn-xs" onclick="crsOpenDetailModal(\'' + c.id + '\')">Xem</button>' +
                (canEdit ? '<button type="button" class="btn btn-soft btn-xs" onclick="crsOpenEdit(\'' + c.id + '\')">' + ic("edit", "ic-sm") + ' Sửa</button>' : '') +
                (canEdit ? '<button type="button" class="btn btn-danger-soft btn-xs" onclick="crsConfirmDeleteModal(\'' + c.id + '\')">Xóa</button>' : '') +
              '</div>' +
            '</div>' +
            '<div class="crs-card-materials">' +
              '<div class="crs-mat-label">' + ic("file", "ic-sm") + ' <span>Tài liệu khóa học (' + mats.length + '):</span></div>' +
              '<div class="crs-mat-chips">' +
                (mats.length
                  ? mats.map(function (m) {
                      var hi = kw && m.name.toLowerCase().indexOf(kw) !== -1;
                      return '<span class="crs-mat-chip ' + (hi ? "match" : "") + '" onclick="crsOpenDetailModal(\'' + c.id + '\')"><b>' + esc(m.type) + '</b> ' + esc(m.name) + '</span>';
                    }).join("")
                  : '<span class="text-muted">Chưa có tài liệu đính kèm</span>') +
              '</div>' +
            '</div>' +
            '<div class="crs-card-foot">' +
              '<span class="text-muted">' + ic("book", "ic-sm") + ' ' + clsInfo.active + ' lớp đang mở · ' + clsInfo.total + ' tổng lớp từng triển khai</span>' +
              '<span class="text-muted">Cập nhật: ' + esc(formatDateShort(c.updatedAt)) + '</span>' +
            '</div>' +
          '</div>'
        );
      }).join("")
    : '<div class="empty-state">Không tìm thấy khóa học nào khớp với từ khóa hoặc bộ lọc đã chọn.</div>';

  return (
    '<div class="kicker">QUẢN TRỊ CHƯƠNG TRÌNH ĐÀO TẠO</div>' +
    '<div class="page-header">' +
      '<div><h1>Quản lý khóa học</h1><p>Quản lý danh mục khóa học, trình độ (level), tổng số buổi học và kho tài liệu giảng dạy chuẩn hóa của trung tâm.</p></div>' +
      '<div class="flex items-center gap-8">' +
        '<button type="button" class="btn btn-white" onclick="crsOpenAuditPage()">' + ic("history", "ic-sm") + ' Lịch sử chỉnh sửa</button>' +
        (canEdit ? '<button type="button" class="btn btn-soft" onclick="crsOpenUploadMaterialModal()">' + ic("upload", "ic-sm") + ' Thêm học liệu</button>' : '') +
        (canEdit ? '<button type="button" class="btn btn-primary btn-lg" onclick="crsOpenCreate()">' + ic("plus", "ic-sm") + ' Thêm khóa học</button>' : '') +
      '</div>' +
    '</div>' +
    '<div class="stat-grid">' +
      '<div class="stat-card"><div class="stat-top"><div class="stat-val">' + String(all.length).padStart(2, "0") + '</div><div class="stat-icon">' + ic("book") + '</div></div><div class="stat-label">Tổng số khóa học</div><div class="stat-sub">Theo lộ trình chuẩn IELTS</div></div>' +
      '<div class="stat-card ok"><div class="stat-top"><div class="stat-val">' + String(totalMats).padStart(2, "0") + '</div><div class="stat-icon">' + ic("file") + '</div></div><div class="stat-label">Tài liệu giảng dạy</div><div class="stat-sub">Giáo trình, slide &amp; audio</div></div>' +
      '<div class="stat-card warn"><div class="stat-top"><div class="stat-val">' + String(totalActiveClasses).padStart(2, "0") + '</div><div class="stat-icon">' + ic("users") + '</div></div><div class="stat-label">Lớp học đang triển khai</div><div class="stat-sub">Áp dụng theo khung khóa học</div></div>' +
    '</div>' +
    '<div class="card">' +
      '<div class="toolbar-row">' +
        '<div class="kn-pill-tabs" style="flex-wrap:wrap;">' +
          '<button type="button" class="kn-pill-tab ' + (st.filterLevel === "all" ? "active" : "") + '" onclick="crsSetLevelFilter(\'all\')">Tất cả level (' + all.length + ')</button>' +
          CRS_LEVEL_OPTIONS.map(function (lv) {
            return '<button type="button" class="kn-pill-tab ' + (st.filterLevel === lv.key ? "active" : "") + '" onclick="crsSetLevelFilter(\'' + lv.key + '\')">' + esc(lv.key) + '</button>';
          }).join("") +
        '</div>' +
        '<div class="flex items-center gap-8 wrap">' +
          '<select class="input" style="width:auto;padding:8px 12px;font-size:13px;" onchange="crsSetSessionsFilter(this.value)" title="Lọc theo tổng số buổi học">' +
            '<option value="all"' + (st.filterSessions === "all" ? " selected" : "") + '>Mọi số buổi học</option>' +
            '<option value="le20"' + (st.filterSessions === "le20" ? " selected" : "") + '>≤ 20 buổi</option>' +
            '<option value="21_30"' + (st.filterSessions === "21_30" ? " selected" : "") + '>21 – 30 buổi</option>' +
            '<option value="gt30"' + (st.filterSessions === "gt30" ? " selected" : "") + '>&gt; 30 buổi</option>' +
          '</select>' +
          '<div class="search-box" style="width:270px;"><span class="search-ic">' + ic("search", "ic-sm") + '</span><input id="crs-search" class="input" placeholder="Tìm tên khóa, level, tên tài liệu..." value="' + esc(st.search) + '" oninput="crsSetSearch(this.value)"></div>' +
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
  var clsInfo = editingCourse ? crsCountClasses(editingCourse.name) : { active: 0 };

  var errBox = d.errors && d.errors.length
    ? '<div class="alert alert-er mb-16">' + ic("alert") + '<div><b>Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại:</b><ul style="margin:6px 0 0 18px;padding:0;">' +
        d.errors.map(function (er) { return '<li>' + esc(er) + '</li>'; }).join("") +
      '</ul></div></div>'
    : '';

  var matRowsHtml = (d.materials || []).length
    ? d.materials.map(function (m, idx) {
        return (
          '<div class="crs-mat-edit-row">' +
            '<input class="input crs-mat-name-input" value="' + esc(m.name) + '" placeholder="Tên tài liệu..." oninput="crsDraftUpdateMaterial(' + idx + ',\'name\',this.value)">' +
            '<div class="crs-mat-edit-meta">' +
              '<select class="input" style="width:92px;height:32px;padding:4px 8px;font-size:12.5px;" onchange="crsDraftUpdateMaterial(' + idx + ',\'type\',this.value)">' +
                CRS_MATERIAL_TYPES.map(function (tp) {
                  return '<option value="' + tp + '"' + (m.type === tp ? " selected" : "") + '>' + tp + '</option>';
                }).join("") +
              '</select>' +
              '<span class="text-muted" style="font-size:12px;">' + esc(m.size || "2.0 MB") + '</span>' +
              '<button type="button" class="btn btn-danger-soft btn-xs" style="margin-left:auto;" onclick="crsDraftRemoveMaterial(' + idx + ')" title="Gỡ tài liệu">' + ic("trash", "ic-sm") + ' Gỡ</button>' +
            '</div>' +
          '</div>'
        );
      }).join("")
    : '<div class="empty-state" style="padding:20px 12px;">Chưa có tài liệu nào được chọn. Bạn có thể tải tệp lên hoặc chọn nhanh từ thư viện bên dưới.</div>';

  return (
    '<div class="mb-12"><button type="button" class="btn btn-ghost btn-sm" onclick="crsBackToList()">' + ic("arrowLeft", "ic-sm") + ' Quay lại danh sách khóa học</button></div>' +
    '<div class="kicker">' + (isEdit ? "CHỈNH SỬA KHÓA HỌC" : "THÊM MỚI KHÓA HỌC") + '</div>' +
    '<div class="page-header"><div><h1>' + (isEdit ? ('Sửa khóa học: ' + esc(editingCourse ? editingCourse.name : "")) : 'Thêm khóa học mới') + '</h1><p>' +
      (isEdit
        ? "Cập nhật thông tin khóa học, tổng số buổi học và thêm/sửa/gỡ tài liệu giảng dạy."
        : "Nhập thông tin khóa học, trình độ (level), tổng số buổi học và đính kèm tài liệu giảng dạy chuẩn.") +
    '</p></div></div>' +
    (isEdit
      ? '<div class="alert alert-warn mb-16">' + ic("info") + '<div><b>Phạm vi áp dụng thay đổi:</b> Những thay đổi về thông tin khóa học và tài liệu chỉ áp dụng cho <b>các lớp học được mở mới sau thời điểm chỉnh sửa</b>. ' + (clsInfo.active > 0 ? ('Hiện có <b>' + clsInfo.active + ' lớp học đang diễn ra</b> sẽ giữ nguyên cấu hình ban đầu.') : 'Các lớp học đã mở trước đó sẽ không bị thay đổi.') + '</div></div>'
      : '') +
    errBox +
    '<form onsubmit="crsSaveCourse(event)" novalidate>' +
      '<div class="kn-workspace-grid">' +
        '<div class="card">' +
          '<div class="card-header"><h3 class="card-title">1. Thông tin khóa học</h3></div>' +
          '<label class="field-label" for="crs-name" style="margin-top:0;">Tên khóa học *</label>' +
          '<input id="crs-name" class="input ' + (fErr.name ? "is-error" : "") + '" placeholder="VD: Khóa 6: IELTS Master 8.0+" value="' + esc(d.name) + '" oninput="crsDraftSet(\'name\',this.value)">' +
          (fErr.name ? '<div class="field-error show">' + ic("alert", "ic-sm") + '<span>' + esc(fErr.name) + '</span></div>' : '') +
          '<div class="form-row-2 mt-12">' +
            '<div>' +
              '<label class="field-label" for="crs-level" style="margin-top:0;">Trình độ (Level) *</label>' +
              '<select id="crs-level" class="input ' + (fErr.levelKey ? "is-error" : "") + '" onchange="crsDraftSet(\'levelKey\',this.value,true)">' +
                '<option value="">-- Chọn trình độ --</option>' +
                CRS_LEVEL_OPTIONS.map(function (lv) {
                  return '<option value="' + lv.key + '"' + (d.levelKey === lv.key ? " selected" : "") + '>' + esc(lv.label) + '</option>';
                }).join("") +
              '</select>' +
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
        '<div style="display:flex;flex-direction:column;gap:16px;min-width:0;">' +
          '<div class="card" style="margin-bottom:0;">' +
            '<div class="card-header">' +
              '<h3 class="card-title">2. Tài liệu khóa học (' + (d.materials || []).length + ')</h3>' +
              '<button type="button" class="btn btn-soft btn-sm" onclick="crsOpenUploadMaterialModal({target:\'course\',courseId:\'' + esc(st.editingId || "") + '\',fromCourseForm:true})">' + ic("upload", "ic-sm") + ' Thêm học liệu</button>' +
            '</div>' +
            '<div class="crs-mat-list mb-12">' + matRowsHtml + '</div>' +
            '<div class="crs-add-mat-bar">' +
              '<select class="input" style="width:88px;height:36px;padding:6px 8px;" onchange="crsDraftSet(\'newMatType\',this.value)">' +
                CRS_MATERIAL_TYPES.map(function (tp) { return '<option value="' + tp + '"' + (d.newMatType === tp ? " selected" : "") + '>' + tp + '</option>'; }).join("") +
              '</select>' +
              '<input class="input" style="flex:1;min-width:120px;height:36px;" placeholder="Nhập tên tài liệu mới..." value="' + esc(d.newMatName || "") + '" oninput="crsDraftSet(\'newMatName\',this.value)">' +
              '<button type="button" class="btn btn-white btn-sm" onclick="crsDraftAddCustomMaterial()">Thêm</button>' +
            '</div>' +
            '<div class="mt-12">' +
              '<div class="text-muted mb-8"><b>Chọn nhanh từ kho tài liệu trung tâm:</b></div>' +
              '<div class="flex gap-6 wrap">' +
                CRS_LIBRARY_MATERIALS.map(function (lib, idx) {
                  return '<button type="button" class="quick-chip" onclick="crsDraftAddQuickMaterial(' + idx + ')">+ ' + esc(lib.name) + '</button>';
                }).join("") +
              '</div>' +
            '</div>' +
            '<div class="flex justify-end gap-8 mt-20">' +
              '<button type="button" class="btn btn-ghost" onclick="crsBackToList()">Hủy</button>' +
              '<button type="submit" class="btn btn-primary">' + ic("check", "ic-sm") + ' Lưu</button>' +
            '</div>' +
          '</div>' +
          (isEdit && editingCourse
            ? (function () {
                var cLogs = (DB.courseAuditLogs || []).filter(function (l) { return l.courseId === editingCourse.id; });
                return (
                  '<div class="card" style="margin-bottom:0;">' +
                    '<div class="card-header">' +
                      '<h3 class="card-title">' + ic("history", "ic-sm") + ' 3. Lịch sử chỉnh sửa (' + cLogs.length + ')</h3>' +
                      '<button type="button" class="btn-link" style="font-size:12px;" onclick="crsOpenAuditPage(\'' + esc(editingCourse.id) + '\')">Xem toàn bộ</button>' +
                    '</div>' +
                    (cLogs.length
                      ? '<div class="usr-timeline">' +
                          cLogs.slice(0, 4).map(function (l) {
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
        '</div>' +
      '</div>' +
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
    crsOpenUploadMaterialModal({ target: "class" });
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
  if (sc === "crs_staff_view") {
    loginAs(getUser("GV001"));
    navigateTo("courses");
    return true;
  }
  return false;
}
