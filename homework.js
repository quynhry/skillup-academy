/* ==========================================================================
   SkillUp Academy – Quản lý Bài tập về nhà (TO-BE)
   4 quy trình: Tạo thủ công · Bóc tách AI · Học viên làm bài Ebook · Chấm bài IELTS
   ========================================================================== */

var HW_SKILLS = ["Reading", "Listening", "Writing", "Speaking"];

var HW_QTYPE_LABEL = {
  mcq: "Trắc nghiệm",
  fill: "Điền từ",
  map: "Bản đồ / Sơ đồ / Biểu đồ",
  writing: "Tự luận Writing",
  speaking: "Ghi âm Speaking"
};

var HW_SHOW_ANSWER_LABEL = {
  after_submit: "Hiển thị ngay sau khi nộp",
  after_due: "Hiển thị sau khi hết hạn nộp",
  none: "Không hiển thị đáp án"
};

var HW_WRITING_CRITERIA = [
  { key: "c1", label: "Task Achievement / Response", short: "TA/TR" },
  { key: "c2", label: "Coherence & Cohesion", short: "CC" },
  { key: "c3", label: "Lexical Resource", short: "LR" },
  { key: "c4", label: "Grammatical Range & Accuracy", short: "GRA" }
];

var HW_SPEAKING_CRITERIA = [
  { key: "c1", label: "Fluency & Coherence", short: "FC" },
  { key: "c2", label: "Lexical Resource", short: "LR" },
  { key: "c3", label: "Grammatical Range & Accuracy", short: "GRA" },
  { key: "c4", label: "Pronunciation", short: "PR" }
];

function hwDefaultState() {
  return {
    mode: "classes", // "classes" | "list" | "create_manual" | "create_ai" | "take" | "student_result" | "submissions" | "grade"
    classId: null,
    hwId: null,
    subId: null,
    skillFilter: "all",
    search: "",
    manualDraft: null,
    aiDraft: null,
    takeDraft: null,
    gradeDraft: null,
    timerId: null
  };
}

function hwEnsureState() {
  if (!UI.hw) UI.hw = hwDefaultState();
  DB.homeworks = DB.homeworks || [];
  DB.hwSubmissions = DB.hwSubmissions || [];
  if (!DB.nextHwSeq) DB.nextHwSeq = DB.homeworks.length + 1;
  if (!DB.nextSubSeq) DB.nextSubSeq = DB.hwSubmissions.length + 1;
  return UI.hw;
}

function hwStopTimer() {
  if (UI.hw && UI.hw.timerId) {
    clearInterval(UI.hw.timerId);
    UI.hw.timerId = null;
  }
}

function hwGet(hwId) {
  return (DB.homeworks || []).find(function (h) { return h.id === hwId; }) || null;
}

function hwGetSub(subId) {
  return (DB.hwSubmissions || []).find(function (s) { return s.id === subId; }) || null;
}

function hwRoundIeltsBand(avg) {
  return Math.round(avg * 2) / 2;
}

function hwFormatDateInput(ts) {
  var d = new Date(ts);
  var yyyy = d.getFullYear();
  var mm = String(d.getMonth() + 1).padStart(2, "0");
  var dd = String(d.getDate()).padStart(2, "0");
  var hh = String(d.getHours()).padStart(2, "0");
  var mi = String(d.getMinutes()).padStart(2, "0");
  return yyyy + "-" + mm + "-" + dd + "T" + hh + ":" + mi;
}

function hwDefaultDueTimestamp(classId) {
  var nextSess = (DB.sessions || [])
    .filter(function (s) { return s.classId === classId && s.status === "pending" && s.startTime > Date.now(); })
    .sort(function (a, b) { return a.startTime - b.startTime; })[0];
  var base = nextSess ? new Date(nextSess.startTime) : new Date(Date.now() + 2 * DAY_MS);
  base.setHours(12, 0, 0, 0);
  return base.getTime();
}

function hwCountWords(text) {
  var t = String(text || "").trim();
  if (!t) return 0;
  return t.split(/\s+/).length;
}

function hwFormatMmSs(sec) {
  var s = Math.max(0, Math.floor(sec || 0));
  return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
}

function hwHasManualQuestions(hw) {
  return !!(hw && (hw.questions || []).some(function (q) { return q.type === "writing" || q.type === "speaking"; }));
}

function hwGetActiveStudents(cls) {
  if (!cls) return [];
  return (cls.students || []).filter(function (st) { return !st.droppedAt; });
}

function hwStudentActiveInClass(studentId, classId) {
  var cls = getClass(classId);
  if (!cls || cls.ended) return false;
  return (cls.students || []).some(function (st) { return st.id === studentId && !st.droppedAt; });
}

function hwStaffHasClass(staffId, classId) {
  var cls = getClass(classId);
  return !!(cls && (cls.staff || []).indexOf(staffId) !== -1);
}

function hwCountPendingForUser(u) {
  if (!u || !DB.homeworks) return 0;
  if (isStaffRole(u.role)) {
    var myClsIds = DB.classes.filter(function (c) { return c.status !== "draft" && c.staff.indexOf(u.id) !== -1; }).map(function (c) { return c.id; });
    return (DB.hwSubmissions || []).filter(function (s) {
      return myClsIds.indexOf(s.classId) !== -1 && s.status === "Chờ chấm";
    }).length;
  }
  if (u.role === "hv") {
    var hvClsIds = DB.classes.filter(function (c) {
      return c.status !== "draft" && c.students.some(function (st) { return st.id === u.id && !st.droppedAt; }) && !c.ended;
    }).map(function (c) { return c.id; });
    var now = Date.now();
    return (DB.homeworks || []).filter(function (h) {
      if (hvClsIds.indexOf(h.classId) === -1) return false;
      if (now < h.openAt || now > h.dueAt) return false;
      var mine = (DB.hwSubmissions || []).filter(function (s) { return s.hwId === h.id && s.studentId === u.id; });
      return mine.length === 0;
    }).length;
  }
  return 0;
}

function hwGetStudentStatus(hw, studentId) {
  var now = Date.now();
  var subs = (DB.hwSubmissions || [])
    .filter(function (s) { return s.hwId === hw.id && s.studentId === studentId; })
    .sort(function (a, b) { return b.submittedAt - a.submittedAt; });
  var latest = subs[0] || null;
  if (latest) {
    return {
      key: latest.status === "Đã chấm" ? "graded" : "pending_grade",
      label: latest.status,
      chip: latest.status === "Đã chấm" ? "chip-ok" : "chip-warn",
      subs: subs,
      latest: latest
    };
  }
  if (now < hw.openAt) {
    return { key: "not_open", label: "Chưa đến giờ mở", chip: "chip-neu", subs: [], latest: null };
  }
  if (now > hw.dueAt) {
    return { key: "expired", label: "Quá hạn nộp", chip: "chip-er", subs: [], latest: null };
  }
  return { key: "open", label: "Chưa làm", chip: "chip-warn", subs: [], latest: null };
}

function hwRenderMapSvg(label) {
  return (
    '<div class="hw-map-box">' +
      '<svg viewBox="0 0 460 210" width="100%" height="185" aria-label="Sơ đồ minh họa">' +
        '<rect x="8" y="8" width="444" height="194" rx="12" fill="#f5faf7" stroke="#b9d8c6" stroke-width="1.5"/>' +
        '<rect x="28" y="26" width="112" height="62" rx="8" fill="#e3f2e8" stroke="#1e5b44" stroke-width="1.4"/>' +
        '<text x="84" y="54" text-anchor="middle" fill="#18513c" font-size="12" font-weight="800">Khu A</text>' +
        '<text x="84" y="71" text-anchor="middle" fill="#466055" font-size="10">Cánh Bắc · Tầng 1</text>' +
        '<rect x="174" y="26" width="112" height="62" rx="8" fill="#fdf1e4" stroke="#b25319" stroke-width="1.4"/>' +
        '<text x="230" y="54" text-anchor="middle" fill="#9a4511" font-size="12" font-weight="800">Khu B</text>' +
        '<text x="230" y="71" text-anchor="middle" fill="#7d4a26" font-size="10">Sảnh chính</text>' +
        '<rect x="320" y="26" width="112" height="62" rx="8" fill="#e3f2e8" stroke="#1e5b44" stroke-width="1.4"/>' +
        '<text x="376" y="54" text-anchor="middle" fill="#18513c" font-size="12" font-weight="800">Khu C</text>' +
        '<text x="376" y="71" text-anchor="middle" fill="#466055" font-size="10">Cánh Đông · Tầng 2</text>' +
        '<line x1="28" y1="112" x2="432" y2="112" stroke="#8ab59e" stroke-width="2" stroke-dasharray="6 4"/>' +
        '<text x="230" y="106" text-anchor="middle" fill="#546a60" font-size="10" font-weight="700">HÀNH LANG TRUNG TÂM</text>' +
        '<rect x="150" y="130" width="160" height="54" rx="8" fill="#ffffff" stroke="#8ab59e" stroke-width="1.4"/>' +
        '<text x="230" y="155" text-anchor="middle" fill="#18513c" font-size="12" font-weight="800">Khu D · Multimedia</text>' +
        '<text x="230" y="171" text-anchor="middle" fill="#546a60" font-size="10">Lối vào chính ↑</text>' +
      '</svg>' +
      '<div class="hw-map-caption">' + ic("file", "ic-sm") + ' Ảnh minh họa: <b>' + esc(label || "so_do_minh_hoa.png") + '</b></div>' +
    '</div>'
  );
}

/* ==================== Navigation & Selection Actions ==================== */
function hwSelectClass(classId) {
  hwStopTimer();
  var st = hwEnsureState();
  st.classId = classId;
  st.mode = "list";
  st.hwId = null;
  st.subId = null;
  st.skillFilter = "all";
  st.search = "";
  render();
}

function hwBackToClasses() {
  hwStopTimer();
  var st = hwEnsureState();
  st.classId = null;
  st.hwId = null;
  st.subId = null;
  st.mode = "classes";
  render();
}

function hwBackToList() {
  hwStopTimer();
  var st = hwEnsureState();
  st.mode = "list";
  st.subId = null;
  UI.modal = null;
  render();
}

function hwSetSkillFilter(sk) {
  hwEnsureState().skillFilter = sk;
  render();
}

function hwSetSearch(val) {
  hwEnsureState().search = val;
  render();
}

/* ==================== Quy trình 1 & 2: Hộp thoại chọn cách tạo bài tập ==================== */
function hwOpenCreateChooser() {
  var st = hwEnsureState();
  var cls = getClass(st.classId);
  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="modal-box wide">' +
        '<div class="modal-head">' +
          '<div><h3>Giao bài tập mới</h3><div class="text-muted">' + (cls ? esc(cls.name) + ' · ' : '') + 'Chọn phương thức tạo bài tập phù hợp</div></div>' +
          '<button type="button" class="icon-btn" onclick="closeModal()">' + ic("x") + '</button>' +
        '</div>' +
        '<div class="hw-chooser-grid">' +
          '<div class="hw-chooser-card" onclick="hwStartManualCreate()">' +
            '<div class="hw-chooser-icon">' + ic("edit", "ic-lg") + '</div>' +
            '<h4>Soạn thủ công</h4>' +
            '<p>Thiết lập thông tin chung, cấu hình làm bài và tự soạn từng câu hỏi (Trắc nghiệm, Điền từ, Bản đồ/Biểu đồ, Writing, Speaking).</p>' +
            '<span class="btn btn-soft btn-sm mt-12">Chọn soạn thủ công ' + ic("arrowRight", "ic-sm") + '</span>' +
          '</div>' +
          '<div class="hw-chooser-card ai" onclick="hwStartAiCreate()">' +
            '<div class="hw-chooser-icon ai">' + ic("file", "ic-lg") + '</div>' +
            '<h4>Bóc tách đề thi thông minh bằng AI</h4>' +
            '<p>Tải tệp đề thi PDF/DOCX để hệ thống tự động nhận diện câu hỏi, rà soát bản nháp, nạp đáp án Excel và phát hành cho nhiều lớp.</p>' +
            '<span class="btn btn-primary btn-sm mt-12">Chọn bóc tách AI ' + ic("arrowRight", "ic-sm") + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="modal-foot"><button type="button" class="btn btn-ghost" onclick="closeModal()">Đóng</button></div>' +
      '</div>' +
    '</div>';
  render();
}

/* ==================== Quy trình 1: Tạo bài tập thủ công (HĐ5–HĐ13) ==================== */
function hwStartManualCreate() {
  var st = hwEnsureState();
  var openTs = Date.now();
  var dueTs = hwDefaultDueTimestamp(st.classId);
  UI.modal = null;
  st.mode = "create_manual";
  st.manualDraft = {
    title: "",
    skill: "Reading",
    durationMin: 30,
    openAtStr: hwFormatDateInput(openTs),
    dueAtStr: hwFormatDateInput(dueTs),
    maxAttempts: 1,
    showAnswerMode: "after_submit",
    proctorEnabled: true,
    maxTabSwitches: 3,
    audioName: "",
    passageTitle: "",
    passageText: "",
    errors: [],
    questions: [
      {
        id: "Q1",
        type: "mcq",
        prompt: "",
        options: ["", "", "", ""],
        correct: "0",
        points: 2.5,
        image: ""
      }
    ]
  };
  render();
}

function hwManualSetField(field, val) {
  var d = hwEnsureState().manualDraft;
  if (!d) return;
  d[field] = val;
  d.errors = [];
  if (field === "skill" || field === "proctorEnabled") render();
}

function hwManualAttachAudio(inputEl) {
  var d = hwEnsureState().manualDraft;
  if (!d) return;
  var name = (inputEl && inputEl.files && inputEl.files[0]) ? inputEl.files[0].name : "ielts_listening_track_01.mp3";
  d.audioName = name;
  d.errors = [];
  render();
}

function hwManualAddQuestion(qType) {
  var d = hwEnsureState().manualDraft;
  if (!d) return;
  var t = qType || (d.skill === "Writing" ? "writing" : d.skill === "Speaking" ? "speaking" : "mcq");
  var nextIdx = d.questions.length + 1;
  d.questions.push({
    id: "Q" + nextIdx,
    type: t,
    prompt: "",
    options: (t === "mcq" || t === "map") ? ["", "", "", ""] : [],
    correct: (t === "mcq" || t === "map") ? "0" : "",
    points: (t === "writing" || t === "speaking") ? 9.0 : 2.5,
    image: ""
  });
  d.errors = [];
  render();
}

function hwManualDuplicateQuestion(idx) {
  var d = hwEnsureState().manualDraft;
  if (!d || !d.questions[idx]) return;
  var copy = JSON.parse(JSON.stringify(d.questions[idx]));
  d.questions.splice(idx + 1, 0, copy);
  d.questions.forEach(function (q, i) { q.id = "Q" + (i + 1); });
  render();
}

function hwManualRemoveQuestion(idx) {
  var d = hwEnsureState().manualDraft;
  if (!d) return;
  d.questions.splice(idx, 1);
  d.questions.forEach(function (q, i) { q.id = "Q" + (i + 1); });
  render();
}

function hwManualSetQuestionField(idx, field, val) {
  var d = hwEnsureState().manualDraft;
  if (!d || !d.questions[idx]) return;
  var q = d.questions[idx];
  if (field === "type") {
    q.type = val;
    if ((val === "mcq" || val === "map") && (!q.options || q.options.length < 2)) {
      q.options = ["", "", "", ""];
      q.correct = "0";
    }
    if (val === "writing" || val === "speaking") q.points = 9.0;
    render();
    return;
  }
  q[field] = val;
  d.errors = [];
}

function hwManualSetOption(qIdx, optIdx, val) {
  var d = hwEnsureState().manualDraft;
  if (!d || !d.questions[qIdx]) return;
  d.questions[qIdx].options[optIdx] = val;
}

function hwManualAttachImage(qIdx, inputEl) {
  var d = hwEnsureState().manualDraft;
  if (!d || !d.questions[qIdx]) return;
  var name = (inputEl && inputEl.files && inputEl.files[0]) ? inputEl.files[0].name : ("minh_hoa_cau_" + (qIdx + 1) + ".png");
  d.questions[qIdx].image = name;
  d.errors = [];
  render();
}

function hwManualPublish() {
  var st = hwEnsureState();
  var d = st.manualDraft;
  var u = currentUser();
  if (!d) return;

  var errs = [];
  if (!String(d.title || "").trim()) errs.push("Vui lòng nhập tiêu đề bài tập.");
  if (d.skill === "Listening" && !String(d.audioName || "").trim()) {
    errs.push("Bài tập kỹ năng Listening bắt buộc đính kèm tệp âm thanh.");
  }
  var openTs = new Date(d.openAtStr).getTime();
  var dueTs = new Date(d.dueAtStr).getTime();
  if (isNaN(openTs) || isNaN(dueTs) || dueTs <= openTs) {
    errs.push("Cấu hình thời gian không hợp lệ: hạn nộp phải sau thời điểm bắt đầu.");
  }
  if (!d.durationMin || Number(d.durationMin) <= 0) {
    errs.push("Thời lượng làm bài phải lớn hơn 0 phút.");
  }
  if (!d.questions || d.questions.length === 0) {
    errs.push("Bài tập phải có ít nhất 1 câu hỏi trước khi phát hành.");
  } else {
    d.questions.forEach(function (q, idx) {
      if (!String(q.prompt || "").trim()) {
        errs.push("Câu " + (idx + 1) + ": chưa nhập nội dung câu hỏi.");
      }
      if (q.type === "map" && !String(q.image || "").trim()) {
        errs.push("Câu " + (idx + 1) + " (Bản đồ/Sơ đồ/Biểu đồ): bắt buộc đính kèm ảnh minh họa.");
      }
      if ((q.type === "mcq" || q.type === "map") && (!q.options || q.options.filter(function (o) { return String(o || "").trim(); }).length < 2)) {
        errs.push("Câu " + (idx + 1) + ": cần nhập ít nhất 2 lựa chọn trả lời.");
      }
      if (q.type === "fill" && !String(q.correct || "").trim()) {
        errs.push("Câu " + (idx + 1) + " (Điền từ): vui lòng nhập đáp án đúng.");
      }
    });
  }

  // Kiểm tra quyền phía máy chủ (HĐ11)
  if (!u || !isStaffRole(u.role) || !hwStaffHasClass(u.id, st.classId)) {
    errs.push("Bạn không có quyền phát hành bài tập cho lớp học này.");
  }

  if (errs.length) {
    d.errors = errs;
    render();
    return;
  }

  var cls = getClass(st.classId);
  var hwId = "HW-" + String(DB.nextHwSeq++).padStart(3, "0");
  var newHw = {
    id: hwId,
    classId: st.classId,
    title: d.title.trim(),
    skill: d.skill,
    creationMode: "manual",
    durationMin: Number(d.durationMin) || 30,
    openAt: openTs,
    dueAt: dueTs,
    maxAttempts: Number(d.maxAttempts) || 1,
    showAnswerMode: d.showAnswerMode || "after_submit",
    proctorEnabled: !!d.proctorEnabled,
    maxTabSwitches: Number(d.maxTabSwitches) || 3,
    audioName: d.audioName || "",
    passageTitle: (d.passageTitle || "").trim() || d.title.trim(),
    passageText: (d.passageText || "").trim(),
    createdBy: u.id,
    createdAt: Date.now(),
    questions: d.questions.map(function (q, i) {
      return {
        id: "Q" + (i + 1),
        type: q.type,
        prompt: q.prompt.trim(),
        options: (q.options || []).map(function (o) { return String(o || "").trim(); }),
        correct: String(q.correct != null ? q.correct : "").trim(),
        points: Number(q.points) || 2.5,
        image: q.image || ""
      };
    })
  };

  DB.homeworks.unshift(newHw);
  hwGetActiveStudents(cls).forEach(function (stu) {
    pushNotification(
      stu.id,
      "Bài tập mới được giao",
      "Lớp " + cls.name + " có bài tập mới: \"" + newHw.title + "\" (" + newHw.skill + "). Hạn nộp: " + formatDateTime(newHw.dueAt) + ".",
      "info"
    );
  });
  saveDB(DB);
  st.manualDraft = null;
  st.mode = "list";
  render();
  toast("Đã tạo và phát hành bài tập \"" + newHw.title + "\" thành công!");
}

/* ==================== Quy trình 2: Bóc tách đề thi bằng AI (HĐ1–HĐ11) ==================== */
function hwStartAiCreate() {
  var st = hwEnsureState();
  var openTs = Date.now();
  var dueTs = hwDefaultDueTimestamp(st.classId);
  UI.modal = null;
  st.mode = "create_ai";
  st.aiDraft = {
    step: 1, // 1: Tải đề -> 2: Rà soát bản nháp -> 3: Nạp đáp án Excel -> 4: Phạm vi phát hành
    skill: "Listening",
    title: "",
    durationMin: 25,
    examFileName: "",
    audioName: "",
    questions: [],
    excelLoaded: false,
    excelFileName: "",
    selectedClassIds: st.classId ? [st.classId] : [],
    openAtStr: hwFormatDateInput(openTs),
    dueAtStr: hwFormatDateInput(dueTs),
    maxAttempts: 1,
    showAnswerMode: "after_due",
    proctorEnabled: true,
    maxTabSwitches: 3,
    errors: []
  };
  render();
}

function hwAiSetField(field, val) {
  var d = hwEnsureState().aiDraft;
  if (!d) return;
  d[field] = val;
  d.errors = [];
  if (field === "skill" || field === "proctorEnabled") render();
}

function hwAiUploadExam(inputEl) {
  var d = hwEnsureState().aiDraft;
  if (!d) return;
  d.examFileName = (inputEl && inputEl.files && inputEl.files[0])
    ? inputEl.files[0].name
    : (d.skill === "Listening" ? "IELTS_Cam18_Test3_Listening.pdf" : "IELTS_Cam18_Test3_Reading.docx");
  if (!d.title) {
    d.title = d.skill === "Listening"
      ? "Listening Practice – Campus Exhibition Map & Notes"
      : "Reading Practice – Renewable Energy Microgrids";
  }
  d.errors = [];
  render();
}

function hwAiUploadAudio(inputEl) {
  var d = hwEnsureState().aiDraft;
  if (!d) return;
  d.audioName = (inputEl && inputEl.files && inputEl.files[0])
    ? inputEl.files[0].name
    : "IELTS_Cam18_Test3_Audio.mp3";
  d.errors = [];
  render();
}

function hwAiRunExtract() {
  var d = hwEnsureState().aiDraft;
  if (!d) return;
  var errs = [];
  if (!String(d.title || "").trim()) errs.push("Vui lòng nhập tiêu đề bài tập.");
  if (!String(d.examFileName || "").trim()) errs.push("Vui lòng tải lên tệp đề thi (.pdf hoặc .docx).");
  if (d.skill === "Listening" && !String(d.audioName || "").trim()) {
    errs.push("Đề Listening bắt buộc đính kèm tệp âm thanh.");
  }
  if (!d.durationMin || Number(d.durationMin) <= 0) errs.push("Thời lượng phải lớn hơn 0 phút.");
  if (errs.length) {
    d.errors = errs;
    render();
    return;
  }

  // Tạo bản nháp câu hỏi đã bóc tách từ đề thi
  d.questions = d.skill === "Listening"
    ? [
        {
          id: "Q1",
          type: "map",
          prompt: "Quan sát sơ đồ khu triển lãm đại học: Quầy đăng ký khách tham quan nằm tại vị trí nào?",
          options: ["Khu vực A – Cánh Bắc tầng 1", "Khu vực B – Sảnh chính", "Khu vực C – Cánh Đông tầng 2", "Khu vực D – Phòng Multimedia"],
          correct: "",
          points: 2.5,
          image: "" // Cố tình đánh dấu thiếu ảnh để nhân sự bổ sung ở HĐ7
        },
        {
          id: "Q2",
          type: "mcq",
          prompt: "What is the main topic of the keynote session at 10:30 AM?",
          options: ["Sustainable urban transport", "Coastal marine biology", "Digital library archives", "Student exchange scholarships"],
          correct: "",
          points: 2.5,
          image: ""
        },
        {
          id: "Q3",
          type: "fill",
          prompt: "Visitors can collect free audio guides at the ______ desk near the main entrance.",
          options: [],
          correct: "",
          points: 2.5,
          image: ""
        },
        {
          id: "Q4",
          type: "fill",
          prompt: "The afternoon workshop finishes promptly at ______ PM.",
          options: [],
          correct: "",
          points: 2.5,
          image: ""
        }
      ]
    : [
        {
          id: "Q1",
          type: "mcq",
          prompt: "What advantage of local solar microgrids is emphasized in paragraph 2?",
          options: ["Zero installation cost", "Continued power supply during main-grid outages", "Elimination of battery storage", "Lower panel maintenance in winter"],
          correct: "",
          points: 2.5,
          image: ""
        },
        {
          id: "Q2",
          type: "map",
          prompt: "Theo sơ đồ luồng năng lượng đính kèm, bộ phận nào lưu trữ điện dư vào ban ngày?",
          options: ["Tấm pin mái (A)", "Bộ biến tần (B)", "Trạm pin lưu trữ (C)", "Đồng hồ hòa lưới (D)"],
          correct: "",
          points: 2.5,
          image: ""
        },
        {
          id: "Q3",
          type: "fill",
          prompt: "Community microgrids reduced transmission losses by ______ percent.",
          options: [],
          correct: "",
          points: 2.5,
          image: ""
        },
        {
          id: "Q4",
          type: "fill",
          prompt: "The pilot project served a total of ______ households.",
          options: [],
          correct: "",
          points: 2.5,
          image: ""
        }
      ];

  d.step = 2;
  d.errors = [];
  render();
}

function hwAiSetDraftPrompt(idx, val) {
  var d = hwEnsureState().aiDraft;
  if (!d || !d.questions[idx]) return;
  d.questions[idx].prompt = val;
}

function hwAiAttachDraftImage(idx, inputEl) {
  var d = hwEnsureState().aiDraft;
  if (!d || !d.questions[idx]) return;
  d.questions[idx].image = (inputEl && inputEl.files && inputEl.files[0])
    ? inputEl.files[0].name
    : "so_do_bai_thi_cau_" + (idx + 1) + ".png";
  d.errors = [];
  render();
}

function hwAiLockDraft() {
  var d = hwEnsureState().aiDraft;
  if (!d) return;
  var errs = [];
  d.questions.forEach(function (q, i) {
    if (!String(q.prompt || "").trim()) errs.push("Câu " + (i + 1) + " chưa có nội dung.");
    if (q.type === "map" && !String(q.image || "").trim()) {
      errs.push("Câu " + (i + 1) + " (Bản đồ/Biểu đồ) còn thiếu ảnh minh họa bắt buộc.");
    }
  });
  if (errs.length) {
    d.errors = errs;
    render();
    return;
  }
  d.step = 3;
  d.errors = [];
  render();
}

function hwAiDownloadExcelTemplate() {
  var d = hwEnsureState().aiDraft;
  if (!d) return;
  var lines = ["STT,Ma_Cau,Dang_Cau,Dap_An_Dung,Diem"];
  d.questions.forEach(function (q, idx) {
    var hint = (q.type === "mcq" || q.type === "map") ? "B" : "information";
    lines.push((idx + 1) + "," + q.id + "," + HW_QTYPE_LABEL[q.type] + "," + hint + "," + q.points);
  });
  try {
    var blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "mau_dap_an_" + d.questions.length + "_cau.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  } catch (e) {}
  toast("Đã tải tệp Excel mẫu theo đúng " + d.questions.length + " câu hỏi đã chốt.");
}

function hwAiImportExcelAnswers(inputEl) {
  var d = hwEnsureState().aiDraft;
  if (!d) return;
  var fileName = (inputEl && inputEl.files && inputEl.files[0])
    ? inputEl.files[0].name
    : ("dap_an_" + d.questions.length + "_cau.xlsx");

  var defaultAnswers = d.skill === "Listening"
    ? ["1", "0", "information", "4:30"]
    : ["1", "2", "14", "320"];

  d.questions.forEach(function (q, idx) {
    q.correct = defaultAnswers[idx] != null ? defaultAnswers[idx] : "0";
  });
  d.excelLoaded = true;
  d.excelFileName = fileName;
  d.errors = [];
  render();
  toast("Đã nạp đáp án đúng từ tệp " + fileName + " vào " + d.questions.length + " câu hỏi.");
}

function hwAiGoToPublishStep() {
  var d = hwEnsureState().aiDraft;
  if (!d) return;
  if (!d.excelLoaded) {
    d.errors = ["Vui lòng nạp tệp đáp án đúng trước khi chuyển sang bước phát hành."];
    render();
    return;
  }
  d.step = 4;
  d.errors = [];
  render();
}

function hwAiToggleClass(classId) {
  var d = hwEnsureState().aiDraft;
  if (!d) return;
  var idx = d.selectedClassIds.indexOf(classId);
  if (idx === -1) d.selectedClassIds.push(classId);
  else d.selectedClassIds.splice(idx, 1);
  d.errors = [];
  render();
}

function hwAiConfirmPublish() {
  var st = hwEnsureState();
  var d = st.aiDraft;
  var u = currentUser();
  if (!d) return;

  var errs = [];
  if (!d.selectedClassIds || d.selectedClassIds.length === 0) {
    errs.push("Vui lòng chọn ít nhất 1 lớp nhận bài tập.");
  } else {
    d.selectedClassIds.forEach(function (cid) {
      if (!hwStaffHasClass(u.id, cid)) errs.push("Bạn không có quyền phát hành bài cho lớp " + cid + ".");
    });
  }
  var openTs = new Date(d.openAtStr).getTime();
  var dueTs = new Date(d.dueAtStr).getTime();
  if (isNaN(openTs) || isNaN(dueTs) || dueTs <= openTs) {
    errs.push("Cấu hình thời gian không hợp lệ: hạn nộp phải sau thời điểm mở bài.");
  }
  if (errs.length) {
    d.errors = errs;
    render();
    return;
  }

  d.selectedClassIds.forEach(function (cid) {
    var cls = getClass(cid);
    if (!cls) return;
    var hwId = "HW-" + String(DB.nextHwSeq++).padStart(3, "0");
    var newHw = {
      id: hwId,
      classId: cid,
      title: d.title.trim(),
      skill: d.skill,
      creationMode: "ai",
      durationMin: Number(d.durationMin) || 25,
      openAt: openTs,
      dueAt: dueTs,
      maxAttempts: Number(d.maxAttempts) || 1,
      showAnswerMode: d.showAnswerMode || "after_due",
      proctorEnabled: !!d.proctorEnabled,
      maxTabSwitches: Number(d.maxTabSwitches) || 3,
      audioName: d.audioName || "",
      passageTitle: d.title.trim(),
      passageText: "Đề bài được bóc tách tự động từ tệp " + d.examFileName + ". Hoàn thành đầy đủ các câu hỏi theo đúng hướng dẫn.",
      createdBy: u.id,
      createdAt: Date.now(),
      questions: JSON.parse(JSON.stringify(d.questions))
    };
    DB.homeworks.unshift(newHw);
    hwGetActiveStudents(cls).forEach(function (stu) {
      pushNotification(
        stu.id,
        "Bài tập mới được giao",
        "Lớp " + cls.name + " có bài tập mới: \"" + newHw.title + "\" (" + newHw.skill + "). Hạn nộp: " + formatDateTime(newHw.dueAt) + ".",
        "info"
      );
    });
  });

  saveDB(DB);
  var countClasses = d.selectedClassIds.length;
  st.classId = d.selectedClassIds[0];
  st.aiDraft = null;
  st.mode = "list";
  render();
  toast("Đã phát hành bài tập thành công tới " + countClasses + " lớp học!");
}

/* ==================== Quy trình 3: Học viên làm bài chế độ Ebook (HĐ1–HĐ11) ==================== */
function hwStartTake(hwId) {
  var st = hwEnsureState();
  var hw = hwGet(hwId);
  var u = currentUser();
  if (!hw || !u) return;

  // Kiểm tra điều kiện vào làm bài
  var prevSubs = (DB.hwSubmissions || []).filter(function (s) { return s.hwId === hw.id && s.studentId === u.id; });
  if (!hwStudentActiveInClass(u.id, hw.classId)) {
    return hwOpenResultPopup("er", "Không thể thực hiện bài tập", "Bạn không còn là học viên đang theo học của lớp được giao bài tập này.");
  }
  if (Date.now() < hw.openAt) {
    return hwOpenResultPopup("warn", "Chưa đến thời gian mở bài", "Bài tập chưa đến thời gian mở, bạn chưa thể nộp bài!");
  }
  if (Date.now() > hw.dueAt) {
    return hwOpenResultPopup("er", "Đã hết hạn nộp bài", "Đã hết hạn nộp bài của lớp, hệ thống không nhận thêm bài nộp!");
  }
  if (hw.maxAttempts > 0 && prevSubs.length >= hw.maxAttempts) {
    return hwOpenResultPopup("warn", "Đã hết lượt làm bài", "Bạn đã dùng hết số lần được làm bài!");
  }

  st.hwId = hw.id;
  st.mode = "take";
  st.takeDraft = {
    hwId: hw.id,
    answers: {},
    startedAt: Date.now(),
    remainingSec: (hw.durationMin || 30) * 60,
    tabSwitches: 0,
    recordingQId: null,
    recordSec: 0
  };
  hwStartTakeTimer();
  render();
}

function hwStartTakeTimer() {
  hwStopTimer();
  if (typeof setInterval === "undefined") return;
  UI.hw.timerId = setInterval(function () {
    if (UI.view !== "app" || UI.nav !== "homework" || !UI.hw || UI.hw.mode !== "take" || !UI.hw.takeDraft) {
      hwStopTimer();
      return;
    }
    UI.hw.takeDraft.remainingSec = Math.max(0, UI.hw.takeDraft.remainingSec - 1);
    var tEl = $("hw-take-timer");
    if (tEl) tEl.textContent = hwFormatMmSs(UI.hw.takeDraft.remainingSec);
    if (UI.hw.takeDraft.recordingQId) {
      UI.hw.takeDraft.recordSec += 1;
      var recEl = $("hw-rec-sec");
      if (recEl) recEl.textContent = hwFormatMmSs(UI.hw.takeDraft.recordSec);
    }
  }, 1000);
}

function hwTakeSetAnswer(qId, val) {
  var d = hwEnsureState().takeDraft;
  if (!d) return;
  d.answers[qId] = val;
  var hw = hwGet(d.hwId);
  if (hw) {
    var answered = hwCountAnswered(hw, d.answers);
    var prog = $("hw-take-progress");
    if (prog) prog.textContent = answered + "/" + hw.questions.length + " câu đã trả lời";
    var navPill = $("hw-qnav-" + qId);
    if (navPill) {
      var hasVal = hwIsQuestionAnswered(d.answers[qId]);
      navPill.className = "hw-qnav-pill " + (hasVal ? "done" : "");
    }
    var wcEl = $("hw-wc-" + qId);
    if (wcEl) wcEl.textContent = hwCountWords(val) + " từ";
  }
}

function hwTakeSelectMcq(qId, optIdx) {
  var d = hwEnsureState().takeDraft;
  if (!d) return;
  d.answers[qId] = String(optIdx);
  render();
}

function hwTakeToggleRecord(qId) {
  var d = hwEnsureState().takeDraft;
  if (!d) return;
  if (d.recordingQId === qId) {
    var dur = Math.max(45, d.recordSec || 95);
    d.recordingQId = null;
    d.answers[qId] = {
      audioName: "speaking_" + (currentUser() ? currentUser().id.toLowerCase() : "hv") + "_" + qId.toLowerCase() + ".webm",
      durationSec: dur,
      note: "Bản ghi âm đã sẵn sàng nộp"
    };
    render();
    toast("Đã lưu bản ghi âm câu " + qId + " (" + hwFormatMmSs(dur) + ").");
  } else {
    d.recordingQId = qId;
    d.recordSec = 0;
    render();
  }
}

function hwIsQuestionAnswered(val) {
  if (val == null) return false;
  if (typeof val === "object") return !!val.audioName;
  return String(val).trim().length > 0;
}

function hwCountAnswered(hw, answers) {
  return (hw.questions || []).filter(function (q) { return hwIsQuestionAnswered(answers[q.id]); }).length;
}

function hwOpenResultPopup(kind, title, message, onCloseAction) {
  var iconName = kind === "ok" ? "check" : kind === "warn" ? "alert" : "x";
  var cls = kind === "ok" ? "ok" : kind === "warn" ? "warn" : "";
  var act = onCloseAction || "closeModal()";
  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)' + act + '">' +
      '<div class="popup-alert-box">' +
        '<button type="button" class="popup-close-x" onclick="' + act + '" aria-label="Đóng">' + ic("x") + '</button>' +
        '<div class="popup-icon-circle ' + cls + '">' + ic(iconName, "ic-lg") + '</div>' +
        '<h3>' + esc(title) + '</h3>' +
        '<p>' + esc(message) + '</p>' +
        '<div class="popup-alert-actions"><button type="button" class="btn btn-primary" style="min-width:150px;" onclick="' + act + '">Đóng</button></div>' +
      '</div>' +
    '</div>';
  render();
}

function hwSubmitTake() {
  var st = hwEnsureState();
  var d = st.takeDraft;
  var u = currentUser();
  if (!d || !u) return;
  var hw = hwGet(d.hwId);
  var now = Date.now();

  // Kiểm tra phía máy chủ (HĐ8)
  if (!hw || !hwStudentActiveInClass(u.id, hw.classId)) {
    hwStopTimer();
    st.mode = "list";
    st.takeDraft = null;
    return hwOpenResultPopup("er", "Không thể nộp bài", "Bạn không phải học viên đang theo học của lớp được giao bài hoặc bài tập không còn được giao cho lớp.");
  }
  if (now < hw.openAt) {
    hwStopTimer();
    st.mode = "list";
    st.takeDraft = null;
    return hwOpenResultPopup("warn", "Chưa đến thời gian mở bài", "Bài tập chưa đến thời gian mở, bạn chưa thể nộp bài!");
  }
  if (now > hw.dueAt) {
    hwStopTimer();
    st.mode = "list";
    st.takeDraft = null;
    return hwOpenResultPopup("er", "Đã hết hạn nộp bài", "Đã hết hạn nộp bài của lớp, hệ thống không nhận thêm bài nộp!");
  }
  var prevSubs = (DB.hwSubmissions || []).filter(function (s) { return s.hwId === hw.id && s.studentId === u.id; });
  if (hw.maxAttempts > 0 && prevSubs.length >= hw.maxAttempts) {
    hwStopTimer();
    st.mode = "list";
    st.takeDraft = null;
    return hwOpenResultPopup("warn", "Đã hết lượt làm bài", "Bạn đã dùng hết số lần được làm bài!");
  }

  // HĐ9: Tạo bài nộp, tự động chấm MCQ / Fill / Map, ghi nhận số lần chuyển tab
  var autoScore = 0;
  var maxScore = 0;
  var hasManual = false;
  (hw.questions || []).forEach(function (q) {
    maxScore += Number(q.points) || 0;
    if (q.type === "writing" || q.type === "speaking") {
      hasManual = true;
    } else {
      var ans = String(d.answers[q.id] != null ? d.answers[q.id] : "").trim().toLowerCase();
      var cor = String(q.correct != null ? q.correct : "").trim().toLowerCase();
      if (ans && cor && ans === cor) autoScore += Number(q.points) || 0;
    }
  });

  var flagged = !!(hw.proctorEnabled && d.tabSwitches > hw.maxTabSwitches);
  var subId = "SUB-" + String(DB.nextSubSeq++).padStart(3, "0");
  var newSub = {
    id: subId,
    hwId: hw.id,
    classId: hw.classId,
    studentId: u.id,
    attemptNo: prevSubs.length + 1,
    submittedAt: now,
    status: hasManual ? "Chờ chấm" : "Đã chấm",
    tabSwitches: d.tabSwitches || 0,
    flagged: flagged,
    answers: JSON.parse(JSON.stringify(d.answers)),
    autoScore: Math.round(autoScore * 10) / 10,
    maxScore: Math.round(maxScore * 10) / 10,
    totalScore: hasManual ? null : (Math.round(autoScore * 10) / 10),
    manualGrades: {},
    generalFeedback: "",
    gradedBy: hasManual ? null : "SYSTEM",
    gradedAt: hasManual ? null : now
  };

  DB.hwSubmissions.unshift(newSub);
  var cls = getClass(hw.classId);

  // HĐ10: Thông báo theo loại bài
  if (hasManual) {
    (cls ? cls.staff : []).forEach(function (stId) {
      pushNotification(
        stId,
        "Bài nộp BTVN mới cần chấm",
        "Học viên " + u.name + " (" + u.id + ") vừa nộp bài \"" + hw.title + "\" thuộc lớp " + (cls ? cls.name : hw.classId) + ".",
        "info"
      );
    });
  } else {
    pushNotification(
      u.id,
      "Kết quả BTVN – " + hw.title,
      "Bài nộp lần " + newSub.attemptNo + " đã được hệ thống tự động chấm: " + newSub.totalScore + "/" + newSub.maxScore + " điểm.",
      "info"
    );
  }
  saveDB(DB);

  hwStopTimer();
  st.takeDraft = null;
  st.mode = "list";

  // HĐ11: Hiển thị kết quả nộp bài
  if (hasManual) {
    hwOpenResultPopup(
      "ok",
      "Nộp bài thành công",
      "Bài làm lần " + newSub.attemptNo + " của bạn đã được ghi nhận với trạng thái Chờ chấm. Nhân sự lớp đã nhận được thông báo để chấm điểm và phản hồi."
    );
  } else {
    hwOpenResultPopup(
      "ok",
      "Nộp bài & Chấm tự động hoàn tất",
      "Kết quả bài làm của bạn: " + newSub.totalScore + " / " + newSub.maxScore + " điểm (Trạng thái: Đã chấm)." + (flagged ? " Lưu ý: hệ thống ghi nhận " + newSub.tabSwitches + " lần chuyển tab vượt giới hạn cho phép." : "")
    );
  }
}

function hwOpenStudentResult(subId) {
  var st = hwEnsureState();
  var sub = hwGetSub(subId);
  if (!sub) return;
  st.hwId = sub.hwId;
  st.subId = sub.id;
  st.mode = "student_result";
  render();
}

/* ==================== Quy trình 4: Chấm bài tập – Nhân sự lớp (HĐ1–HĐ11) ==================== */
function hwOpenSubmissions(hwId) {
  var st = hwEnsureState();
  var u = currentUser();
  var hw = hwGet(hwId);
  if (!hw || !u || !isStaffRole(u.role) || !hwStaffHasClass(u.id, hw.classId)) {
    return toast("Bạn không có quyền xem danh sách bài nộp của lớp này.", "warn");
  }
  st.hwId = hw.id;
  st.subId = null;
  st.mode = "submissions";
  render();
}

function hwOpenGradeSubmission(subId) {
  var st = hwEnsureState();
  var sub = hwGetSub(subId);
  if (!sub) return;
  var hw = hwGet(sub.hwId);
  if (!hw) return;

  var manualGrades = {};
  (hw.questions || []).forEach(function (q) {
    if (q.type === "writing" || q.type === "speaking") {
      var existing = (sub.manualGrades && sub.manualGrades[q.id]) || {};
      var cr = existing.criteria || {};
      manualGrades[q.id] = {
        criteria: {
          c1: cr.c1 !== undefined && cr.c1 !== "" ? cr.c1 : "",
          c2: cr.c2 !== undefined && cr.c2 !== "" ? cr.c2 : "",
          c3: cr.c3 !== undefined && cr.c3 !== "" ? cr.c3 : "",
          c4: cr.c4 !== undefined && cr.c4 !== "" ? cr.c4 : ""
        },
        comment: existing.comment || ""
      };
    }
  });

  st.hwId = hw.id;
  st.subId = sub.id;
  st.mode = "grade";
  st.gradeDraft = {
    subId: sub.id,
    manualGrades: manualGrades,
    generalFeedback: sub.generalFeedback || "",
    errorMsg: ""
  };
  render();
}

function hwGradeSetCriterion(qId, cKey, val) {
  var d = hwEnsureState().gradeDraft;
  if (!d || !d.manualGrades[qId]) return;
  d.manualGrades[qId].criteria[cKey] = val === "" ? "" : Number(val);
  d.errorMsg = "";
  render();
}

function hwGradeSetComment(qId, val) {
  var d = hwEnsureState().gradeDraft;
  if (!d || !d.manualGrades[qId]) return;
  d.manualGrades[qId].comment = val;
}

function hwGradeSetGeneral(val) {
  var d = hwEnsureState().gradeDraft;
  if (!d) return;
  d.generalFeedback = val;
}

function hwCalcQuestionBand(criteriaObj) {
  var vals = ["c1", "c2", "c3", "c4"].map(function (k) { return criteriaObj ? criteriaObj[k] : ""; });
  if (vals.some(function (v) { return v === "" || v == null || isNaN(Number(v)); })) return null;
  var sum = vals.reduce(function (a, b) { return a + Number(b); }, 0);
  return hwRoundIeltsBand(sum / 4);
}

function hwSaveGrade(finalize) {
  var st = hwEnsureState();
  var d = st.gradeDraft;
  var u = currentUser();
  if (!d || !u) return;
  var sub = hwGetSub(d.subId);
  var hw = sub ? hwGet(sub.hwId) : null;
  if (!sub || !hw) return;

  var manualQs = (hw.questions || []).filter(function (q) { return q.type === "writing" || q.type === "speaking"; });

  // HĐ9: Nếu Hoàn tất chấm, kiểm tra đủ 4 tiêu chí IELTS
  if (finalize && manualQs.length > 0) {
    var missing = manualQs.some(function (q) {
      var g = d.manualGrades[q.id];
      return !g || hwCalcQuestionBand(g.criteria) === null;
    });
    if (missing) {
      d.errorMsg = "Bài Writing/Speaking bắt buộc phải nhập đủ cả 4 tiêu chí IELTS để chuyển trạng thái Đã chấm!";
      render();
      return hwOpenResultPopup(
        "er",
        "Thiếu tiêu chí chấm điểm IELTS",
        "Bài Writing/Speaking bắt buộc phải nhập đủ cả 4 tiêu chí IELTS để chuyển trạng thái Đã chấm!"
      );
    }
  }

  // HĐ10: Tính Band, lưu điểm từng tiêu chí và nhận xét
  var manualTotal = 0;
  var savedManual = {};
  manualQs.forEach(function (q) {
    var g = d.manualGrades[q.id] || { criteria: {}, comment: "" };
    var band = hwCalcQuestionBand(g.criteria);
    savedManual[q.id] = {
      criteria: JSON.parse(JSON.stringify(g.criteria)),
      band: band,
      comment: (g.comment || "").trim()
    };
    if (band !== null) manualTotal += band;
  });

  sub.manualGrades = savedManual;
  sub.generalFeedback = (d.generalFeedback || "").trim();
  sub.gradedBy = u.id;

  if (finalize) {
    var finalTotal = manualQs.length > 0
      ? (hw.questions.length === manualQs.length
          ? hwRoundIeltsBand(manualTotal / manualQs.length)
          : Math.round((sub.autoScore + manualTotal) * 10) / 10)
      : sub.autoScore;
    sub.totalScore = finalTotal;
    sub.status = "Đã chấm";
    sub.isDraft = false;
    sub.gradedAt = Date.now();
    pushNotification(
      sub.studentId,
      "Đã có kết quả chấm BTVN – " + hw.title,
      "Nhân sự lớp " + u.name + " đã hoàn tất chấm bài \"" + hw.title + "\". Kết quả: " + (manualQs.length ? ("Band " + sub.totalScore.toFixed(1)) : (sub.totalScore + "/" + sub.maxScore)) + ".",
      "info"
    );
    saveDB(DB);
    st.gradeDraft = null;
    st.mode = "submissions";
    render();
    toast("Đã hoàn tất chấm bài và gửi thông báo kết quả tới học viên!");
  } else {
    sub.isDraft = true;
    saveDB(DB);
    render();
    toast("Đã lưu nháp điểm chấm và nhận xét. Trạng thái bài nộp được giữ nguyên.");
  }
}

/* ==================== Proctoring Visibility Listener ==================== */
if (typeof document !== "undefined" && document.addEventListener) {
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) return;
    if (typeof UI === "undefined" || UI.view !== "app" || UI.nav !== "homework" || !UI.hw || UI.hw.mode !== "take" || !UI.hw.takeDraft) return;
    var hw = hwGet(UI.hw.takeDraft.hwId);
    if (!hw || !hw.proctorEnabled) return;
    UI.hw.takeDraft.tabSwitches += 1;
    var el = $("hw-proctor-count");
    if (el) {
      el.textContent = UI.hw.takeDraft.tabSwitches + "/" + hw.maxTabSwitches;
    }
    render();
  });
}

/* ==================== Main Views Renderer ==================== */
function renderHomeworkHub(u) {
  var st = hwEnsureState();

  // Nếu học viên chưa chọn lớp: hiển thị danh sách lớp đang theo học (BR03)
  if (st.mode === "classes" || !st.classId) {
    return hwRenderClassPicker(u);
  }
  if (st.mode === "create_manual" && isStaffRole(u.role)) {
    return hwRenderManualComposer(u);
  }
  if (st.mode === "create_ai" && isStaffRole(u.role)) {
    return hwRenderAiExtractor(u);
  }
  if (st.mode === "take" && u.role === "hv") {
    return hwRenderEbookRunner(u);
  }
  if (st.mode === "student_result" && u.role === "hv") {
    return hwRenderStudentResultView(u);
  }
  if (st.mode === "submissions" && isStaffRole(u.role)) {
    return hwRenderSubmissionsList(u);
  }
  if (st.mode === "grade" && isStaffRole(u.role)) {
    return hwRenderGradeView(u);
  }
  return hwRenderClassHomeworkList(u);
}

function hwRenderClassPicker(u) {
  var isStaff = isStaffRole(u.role);
  var isHv = u.role === "hv";
  var classes = DB.classes.filter(function (c) {
    if (c.status === "draft") return false;
    if (isStaff) return c.staff.indexOf(u.id) !== -1;
    if (isHv) return !c.ended && c.students.some(function (st) { return st.id === u.id && !st.droppedAt; });
    if (u.role === "gvu") return c.gvuId === u.id;
    return true;
  });

  var cards = classes.map(function (c) {
    var hwList = (DB.homeworks || []).filter(function (h) { return h.classId === c.id; });
    var activeStus = hwGetActiveStudents(c).length;
    var pendingGrade = (DB.hwSubmissions || []).filter(function (s) { return s.classId === c.id && s.status === "Chờ chấm"; }).length;
    var hvTodo = isHv ? hwList.filter(function (h) { return hwGetStudentStatus(h, u.id).key === "open"; }).length : 0;

    return (
      '<div class="class-card" onclick="hwSelectClass(\'' + c.id + '\')">' +
        '<div class="class-card-top">' +
          '<span class="chip chip-ok">' + esc(c.level) + '</span>' +
          (isStaff && pendingGrade > 0
            ? '<span class="chip chip-warn">' + pendingGrade + ' bài chờ chấm</span>'
            : isHv && hvTodo > 0
              ? '<span class="chip chip-warn">' + hvTodo + ' bài chưa làm</span>'
              : '<span class="chip chip-neu">' + hwList.length + ' bài tập</span>') +
        '</div>' +
        '<h3 class="class-card-title">' + esc(c.name) + '</h3>' +
        '<div class="class-card-meta">' +
          '<span>' + ic("calendar", "ic-sm") + ' ' + esc(c.schedule) + ' · ' + esc(c.timeSlot) + '</span>' +
          '<span>' + ic("users", "ic-sm") + ' ' + activeStus + ' học viên đang học</span>' +
        '</div>' +
        '<div class="class-card-foot">' +
          '<span class="text-muted">' + hwList.length + ' bài tập đã giao</span>' +
          '<span class="btn btn-soft btn-xs">' + (isStaff ? "Quản lý bài tập" : "Xem bài tập") + ' ' + ic("arrowRight", "ic-sm") + '</span>' +
        '</div>' +
      '</div>'
    );
  }).join("");

  return (
    '<div class="kicker">QUẢN LÝ BÀI TẬP VỀ NHÀ</div>' +
    '<div class="page-header">' +
      '<div><h1>Bài tập về nhà</h1><p>' +
        (isStaff
          ? "Chọn lớp phụ trách để giao bài tập mới, theo dõi tiến độ nộp bài và chấm điểm IELTS."
          : isHv
            ? "Chọn lớp học bạn đang theo học để xem danh sách bài tập, làm bài ở chế độ Ebook và xem kết quả chấm."
            : "Theo dõi tình hình giao bài và hoàn thành bài tập về nhà theo từng lớp học.") +
      '</p></div>' +
    '</div>' +
    (classes.length
      ? '<div class="class-grid">' + cards + '</div>'
      : '<div class="card"><div class="empty-state">Hiện chưa có lớp học đang hoạt động nào trong phạm vi của bạn.</div></div>')
  );
}

function hwRenderClassHomeworkList(u) {
  var st = hwEnsureState();
  var cls = getClass(st.classId);
  if (!cls) return hwRenderClassPicker(u);

  var isStaff = isStaffRole(u.role);
  var isHv = u.role === "hv";
  var allHw = (DB.homeworks || []).filter(function (h) { return h.classId === cls.id; });
  var activeCount = hwGetActiveStudents(cls).length;

  var filtered = allHw.filter(function (h) {
    if (st.skillFilter !== "all" && h.skill !== st.skillFilter) return false;
    if (st.search && h.title.toLowerCase().indexOf(st.search.toLowerCase()) === -1) return false;
    return true;
  });

  var totalPendingGrade = (DB.hwSubmissions || []).filter(function (s) { return s.classId === cls.id && s.status === "Chờ chấm"; }).length;
  var hvDone = isHv ? allHw.filter(function (h) {
    var k = hwGetStudentStatus(h, u.id).key;
    return k === "graded" || k === "pending_grade";
  }).length : 0;
  var hvOpen = isHv ? allHw.filter(function (h) { return hwGetStudentStatus(h, u.id).key === "open"; }).length : 0;

  var listHtml = filtered.length
    ? filtered.map(function (h) {
        var subs = (DB.hwSubmissions || []).filter(function (s) { return s.hwId === h.id; });
        var uniqueStudents = {};
        subs.forEach(function (s) { uniqueStudents[s.studentId] = true; });
        var submittedCount = Object.keys(uniqueStudents).length;
        var waitingCount = subs.filter(function (s) { return s.status === "Chờ chấm"; }).length;
        var now = Date.now();
        var hwTimeBadge = now < h.openAt
          ? '<span class="chip chip-neu">Chưa mở</span>'
          : now > h.dueAt
            ? '<span class="chip chip-er">Hết hạn nộp</span>'
            : '<span class="chip chip-ok">Đang mở</span>';

        var rightActions = "";
        if (isStaff) {
          rightActions =
            '<div class="hw-card-stats">' +
              '<span><b>' + submittedCount + '/' + activeCount + '</b> học viên đã nộp</span>' +
              (waitingCount > 0 ? '<span class="chip chip-warn">' + waitingCount + ' chờ chấm</span>' : '<span class="chip chip-ok">Đã cập nhật</span>') +
            '</div>' +
            '<div class="flex gap-8">' +
              '<button type="button" class="btn btn-primary btn-sm" onclick="hwOpenSubmissions(\'' + h.id + '\')">' + ic("edit", "ic-sm") + ' Chấm bài (' + subs.length + ')</button>' +
            '</div>';
        } else if (isHv) {
          var hs = hwGetStudentStatus(h, u.id);
          var attemptsUsed = hs.subs.length;
          var canRetry = hs.key !== "not_open" && hs.key !== "expired" && (h.maxAttempts === 0 || attemptsUsed < h.maxAttempts);
          var scoreBadge = (hs.latest && hs.latest.status === "Đã chấm" && hs.latest.totalScore != null)
            ? '<span class="chip chip-ok">' + (hwHasManualQuestions(h) ? ("Band " + hs.latest.totalScore.toFixed(1)) : (hs.latest.totalScore + "/" + hs.latest.maxScore + " điểm")) + '</span>'
            : '';
          rightActions =
            '<div class="hw-card-stats">' +
              '<span class="chip ' + hs.chip + '">' + esc(hs.label) + '</span>' +
              scoreBadge +
              '<span class="text-muted">Lượt làm: <b>' + attemptsUsed + '/' + (h.maxAttempts === 0 ? "∞" : h.maxAttempts) + '</b></span>' +
            '</div>' +
            '<div class="flex gap-8">' +
              (hs.latest ? '<button type="button" class="btn btn-white btn-sm" onclick="hwOpenStudentResult(\'' + hs.latest.id + '\')">' + ic("eye", "ic-sm") + ' Xem kết quả</button>' : '') +
              (canRetry ? '<button type="button" class="btn btn-primary btn-sm" onclick="hwStartTake(\'' + h.id + '\')">' + ic("edit", "ic-sm") + (attemptsUsed > 0 ? ' Làm lại' : ' Làm bài') + '</button>' : '') +
              (!canRetry && !hs.latest ? '<button type="button" class="btn btn-ghost btn-sm" onclick="hwStartTake(\'' + h.id + '\')">Làm bài</button>' : '') +
            '</div>';
        } else {
          rightActions = '<span class="chip chip-neu">' + submittedCount + '/' + activeCount + ' đã nộp</span>';
        }

        return (
          '<div class="hw-item-card">' +
            '<div class="hw-item-main">' +
              '<div class="flex items-center gap-8 wrap mb-8">' +
                '<span class="chip hw-skill-' + h.skill.toLowerCase() + '">' + esc(h.skill) + '</span>' +
                hwTimeBadge +
                (h.proctorEnabled ? '<span class="chip chip-neu">' + ic("shield", "ic-sm") + ' Giám sát (' + h.maxTabSwitches + ' tab)</span>' : '') +
                (h.audioName ? '<span class="chip chip-neu">Audio đính kèm</span>' : '') +
              '</div>' +
              '<h3 class="hw-item-title">' + esc(h.title) + '</h3>' +
              '<div class="hw-item-meta">' +
                '<span>' + ic("clock", "ic-sm") + ' Thời lượng: <b>' + h.durationMin + ' phút</b></span>' +
                '<span>' + ic("calendar", "ic-sm") + ' Hạn nộp: <b>' + esc(formatDateTime(h.dueAt)) + '</b></span>' +
                '<span>' + ic("file", "ic-sm") + ' ' + (h.questions || []).length + ' câu hỏi</span>' +
              '</div>' +
            '</div>' +
            '<div class="hw-item-right">' + rightActions + '</div>' +
          '</div>'
        );
      }).join("")
    : '<div class="empty-state">Chưa có bài tập phù hợp với bộ lọc hiện tại.</div>';

  return (
    '<div class="flex items-center justify-between gap-12 wrap mb-12">' +
      '<button type="button" class="btn btn-ghost btn-sm" onclick="hwBackToClasses()">' + ic("arrowLeft", "ic-sm") + ' Danh sách lớp học</button>' +
      (isStaff ? '<button type="button" class="btn btn-primary" onclick="hwOpenCreateChooser()">' + ic("plus", "ic-sm") + ' Giao bài tập</button>' : '') +
    '</div>' +
    '<div class="kicker">' + esc(cls.level) + ' · ' + esc(cls.schedule) + ' (' + esc(cls.timeSlot) + ')</div>' +
    '<div class="page-header">' +
      '<div><h1>Bài tập về nhà – ' + esc(cls.name) + '</h1><p>Hạn nộp tiêu chuẩn: 12:00 trưa ngày diễn ra buổi học kế tiếp.</p></div>' +
    '</div>' +
    '<div class="stat-grid">' +
      '<div class="stat-card"><div class="stat-top"><div class="stat-val">' + String(allHw.length).padStart(2, "0") + '</div><div class="stat-icon">' + ic("file") + '</div></div><div class="stat-label">Tổng bài tập của lớp</div><div class="stat-sub">Đủ 4 kỹ năng IELTS</div></div>' +
      (isStaff
        ? '<div class="stat-card warn"><div class="stat-top"><div class="stat-val">' + String(totalPendingGrade).padStart(2, "0") + '</div><div class="stat-icon">' + ic("edit") + '</div></div><div class="stat-label">Bài nộp chờ chấm</div><div class="stat-sub">Writing &amp; Speaking cần chấm</div></div>' +
          '<div class="stat-card ok"><div class="stat-top"><div class="stat-val">' + String(activeCount).padStart(2, "0") + '</div><div class="stat-icon">' + ic("users") + '</div></div><div class="stat-label">Học viên đang theo học</div><div class="stat-sub">Phạm vi nhận bài của lớp</div></div>'
        : '<div class="stat-card warn"><div class="stat-top"><div class="stat-val">' + String(hvOpen).padStart(2, "0") + '</div><div class="stat-icon">' + ic("clock") + '</div></div><div class="stat-label">Bài tập chưa làm</div><div class="stat-sub">Đang trong thời hạn nộp</div></div>' +
          '<div class="stat-card ok"><div class="stat-top"><div class="stat-val">' + String(hvDone).padStart(2, "0") + '</div><div class="stat-icon">' + ic("checkBox") + '</div></div><div class="stat-label">Bài tập đã nộp</div><div class="stat-sub">Đã chấm &amp; đang chờ chấm</div></div>') +
    '</div>' +
    '<div class="card">' +
      '<div class="toolbar-row">' +
        '<div class="kn-pill-tabs">' +
          '<button type="button" class="kn-pill-tab ' + (st.skillFilter === "all" ? "active" : "") + '" onclick="hwSetSkillFilter(\'all\')">Tất cả (' + allHw.length + ')</button>' +
          HW_SKILLS.map(function (sk) {
            return '<button type="button" class="kn-pill-tab ' + (st.skillFilter === sk ? "active" : "") + '" onclick="hwSetSkillFilter(\'' + sk + '\')">' + sk + '</button>';
          }).join("") +
        '</div>' +
        '<div class="search-box" style="width:260px;"><span class="search-ic">' + ic("search", "ic-sm") + '</span><input id="hw-search" class="input" placeholder="Tìm tên bài tập..." value="' + esc(st.search) + '" oninput="hwSetSearch(this.value)"></div>' +
      '</div>' +
      '<div class="hw-list-stack">' + listHtml + '</div>' +
    '</div>'
  );
}

/* ==================== Manual Composer View (Quy trình 1) ==================== */
function hwRenderManualComposer(u) {
  var st = hwEnsureState();
  var cls = getClass(st.classId);
  var d = st.manualDraft;
  if (!d) return hwRenderClassHomeworkList(u);

  var errBox = d.errors && d.errors.length
    ? '<div class="alert alert-er mb-16">' + ic("alert") + '<div><b>Chưa thể phát hành bài tập:</b><ul style="margin:6px 0 0 18px;padding:0;">' +
        d.errors.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join("") +
      '</ul></div></div>'
    : '';

  var questionsHtml = (d.questions || []).map(function (q, idx) {
    var needsOptions = q.type === "mcq" || q.type === "map";
    var needsImage = q.type === "map";
    return (
      '<div class="hw-q-editor">' +
        '<div class="hw-q-editor-head">' +
          '<div class="flex items-center gap-8">' +
            '<span class="kn-code-id">Câu ' + (idx + 1) + '</span>' +
            '<select class="input hw-qtype-select" onchange="hwManualSetQuestionField(' + idx + ',\'type\',this.value)">' +
              Object.keys(HW_QTYPE_LABEL).map(function (k) {
                return '<option value="' + k + '"' + (q.type === k ? " selected" : "") + '>' + HW_QTYPE_LABEL[k] + '</option>';
              }).join("") +
            '</select>' +
          '</div>' +
          '<div class="flex items-center gap-6">' +
            '<label class="text-muted" style="font-size:12px;">Điểm:</label>' +
            '<input type="number" step="0.5" min="0.5" max="9" class="input" style="width:70px;padding:6px 8px;" value="' + esc(q.points) + '" onchange="hwManualSetQuestionField(' + idx + ',\'points\',this.value)">' +
            '<button type="button" class="btn btn-white btn-xs" onclick="hwManualDuplicateQuestion(' + idx + ')" title="Nhân bản câu hỏi">Nhân bản</button>' +
            '<button type="button" class="btn btn-ghost btn-xs" onclick="hwManualRemoveQuestion(' + idx + ')" title="Xóa câu hỏi">' + ic("trash", "ic-sm") + '</button>' +
          '</div>' +
        '</div>' +
        '<label class="field-label" style="margin-top:10px;">Nội dung câu hỏi *</label>' +
        '<textarea class="input" rows="2" placeholder="Nhập yêu cầu hoặc nội dung câu hỏi..." oninput="hwManualSetQuestionField(' + idx + ',\'prompt\',this.value)">' + esc(q.prompt) + '</textarea>' +
        (needsImage
          ? '<div class="hw-upload-inline ' + (!q.image ? "missing" : "") + '">' +
              '<div><b>Ảnh minh họa Bản đồ / Sơ đồ / Biểu đồ *</b><div class="text-muted">' + (q.image ? ("Đã đính kèm: " + esc(q.image)) : "Bắt buộc đính kèm hình ảnh cho dạng câu hỏi này") + '</div></div>' +
              '<label class="btn btn-soft btn-xs" style="cursor:pointer;">' + ic("plus", "ic-sm") + ' Đính kèm ảnh<input type="file" accept="image/*" style="display:none;" onchange="hwManualAttachImage(' + idx + ',this)"></label>' +
              '<button type="button" class="btn btn-white btn-xs" onclick="hwManualAttachImage(' + idx + ',null)">Chọn sơ đồ sẵn có</button>' +
            '</div>'
          : '<div class="flex items-center justify-between mt-8">' +
              '<span class="text-muted">' + (q.image ? ('Ảnh đính kèm: <b>' + esc(q.image) + '</b>') : 'Ảnh minh họa (không bắt buộc)') + '</span>' +
              '<label class="btn-link" style="cursor:pointer;font-size:12px;">+ Đính kèm ảnh<input type="file" accept="image/*" style="display:none;" onchange="hwManualAttachImage(' + idx + ',this)"></label>' +
            '</div>') +
        (needsOptions
          ? '<div class="hw-opt-grid mt-12">' +
              (q.options || ["", "", "", ""]).map(function (opt, oIdx) {
                var letter = String.fromCharCode(65 + oIdx);
                var isCorrect = String(q.correct) === String(oIdx);
                return (
                  '<div class="hw-opt-row ' + (isCorrect ? "is-correct" : "") + '">' +
                    '<input type="radio" name="correct-q-' + idx + '" ' + (isCorrect ? "checked" : "") + ' onchange="hwManualSetQuestionField(' + idx + ',\'correct\',\'' + oIdx + '\');render()" title="Đánh dấu đáp án đúng">' +
                    '<span class="hw-opt-letter">' + letter + '</span>' +
                    '<input class="input" placeholder="Nhập lựa chọn ' + letter + '..." value="' + esc(opt) + '" oninput="hwManualSetOption(' + idx + ',' + oIdx + ',this.value)">' +
                  '</div>'
                );
              }).join("") +
            '</div>'
          : q.type === "fill"
            ? '<label class="field-label">Đáp án đúng *</label><input class="input" placeholder="Nhập từ / số chính xác..." value="' + esc(q.correct) + '" oninput="hwManualSetQuestionField(' + idx + ',\'correct\',this.value)">'
            : '<div class="alert alert-ok mt-12">' + ic("info") + '<div>Câu hỏi ' + HW_QTYPE_LABEL[q.type] + ' sẽ được chấm thủ công theo <b>4 tiêu chí IELTS</b> sau khi học viên nộp bài.</div></div>') +
      '</div>'
    );
  }).join("");

  return (
    '<div class="flex items-center justify-between gap-12 wrap mb-12">' +
      '<button type="button" class="btn btn-ghost btn-sm" onclick="hwBackToList()">' + ic("arrowLeft", "ic-sm") + ' Quay lại danh sách bài tập</button>' +
      '<button type="button" class="btn btn-primary" onclick="hwManualPublish()">' + ic("check", "ic-sm") + ' Lưu và phát hành bài tập</button>' +
    '</div>' +
    '<div class="kicker">SOẠN BÀI TẬP THỦ CÔNG · ' + esc(cls ? cls.name : "") + '</div>' +
    '<div class="page-header"><div><h1>Trình soạn bài tập về nhà</h1><p>Thiết lập thông tin chung, cấu hình làm bài và soạn danh sách câu hỏi chi tiết.</p></div></div>' +
    errBox +
    '<div class="kn-workspace-grid">' +
      '<div class="card">' +
        '<div class="card-header"><h3 class="card-title">1. Thông tin chung &amp; Cấu hình làm bài</h3></div>' +
        '<label class="field-label" style="margin-top:0;">Tiêu đề bài tập *</label>' +
        '<input class="input" placeholder="VD: Reading Passage 2 – Climate Adaptation" value="' + esc(d.title) + '" oninput="hwManualSetField(\'title\',this.value)">' +
        '<div class="form-row-2 mt-12">' +
          '<div><label class="field-label" style="margin-top:0;">Kỹ năng *</label>' +
            '<select class="input" onchange="hwManualSetField(\'skill\',this.value)">' +
              HW_SKILLS.map(function (sk) { return '<option value="' + sk + '"' + (d.skill === sk ? " selected" : "") + '>' + sk + '</option>'; }).join("") +
            '</select></div>' +
          '<div><label class="field-label" style="margin-top:0;">Thời lượng (phút) *</label>' +
            '<input type="number" min="5" max="180" class="input" value="' + esc(d.durationMin) + '" oninput="hwManualSetField(\'durationMin\',this.value)"></div>' +
        '</div>' +
        (d.skill === "Listening"
          ? '<div class="hw-upload-inline mt-12 ' + (!d.audioName ? "missing" : "") + '">' +
              '<div><b>Tệp âm thanh bài Listening *</b><div class="text-muted">' + (d.audioName ? ("Đã tải: " + esc(d.audioName)) : "Bắt buộc tải kèm tệp .mp3 hoặc .wav") + '</div></div>' +
              '<label class="btn btn-soft btn-xs" style="cursor:pointer;">Tải tệp âm thanh<input type="file" accept="audio/*" style="display:none;" onchange="hwManualAttachAudio(this)"></label>' +
              '<button type="button" class="btn btn-white btn-xs" onclick="hwManualAttachAudio(null)">Chọn audio thư viện</button>' +
            '</div>'
          : '') +
        '<div class="form-row-2 mt-12">' +
          '<div><label class="field-label" style="margin-top:0;">Thời điểm bắt đầu *</label>' +
            '<input type="datetime-local" class="input" value="' + esc(d.openAtStr) + '" onchange="hwManualSetField(\'openAtStr\',this.value)"></div>' +
          '<div><label class="field-label" style="margin-top:0;">Hạn nộp (mặc định 12h00 buổi kế tiếp) *</label>' +
            '<input type="datetime-local" class="input" value="' + esc(d.dueAtStr) + '" onchange="hwManualSetField(\'dueAtStr\',this.value)"></div>' +
        '</div>' +
        '<div class="form-row-2 mt-12">' +
          '<div><label class="field-label" style="margin-top:0;">Số lần được làm bài</label>' +
            '<select class="input" onchange="hwManualSetField(\'maxAttempts\',Number(this.value))">' +
              '<option value="1"' + (Number(d.maxAttempts) === 1 ? " selected" : "") + '>1 lần</option>' +
              '<option value="2"' + (Number(d.maxAttempts) === 2 ? " selected" : "") + '>2 lần</option>' +
              '<option value="3"' + (Number(d.maxAttempts) === 3 ? " selected" : "") + '>3 lần</option>' +
              '<option value="0"' + (Number(d.maxAttempts) === 0 ? " selected" : "") + '>Không giới hạn</option>' +
            '</select></div>' +
          '<div><label class="field-label" style="margin-top:0;">Chế độ hiển thị đáp án</label>' +
            '<select class="input" onchange="hwManualSetField(\'showAnswerMode\',this.value)">' +
              Object.keys(HW_SHOW_ANSWER_LABEL).map(function (k) {
                return '<option value="' + k + '"' + (d.showAnswerMode === k ? " selected" : "") + '>' + HW_SHOW_ANSWER_LABEL[k] + '</option>';
              }).join("") +
            '</select></div>' +
        '</div>' +
        '<div class="hw-proctor-box mt-12">' +
          '<label class="checkbox-row"><input type="checkbox" ' + (d.proctorEnabled ? "checked" : "") + ' onchange="hwManualSetField(\'proctorEnabled\',this.checked)"><span><b>Bật giám sát chuyển tab</b> khi học viên làm bài</span></label>' +
          (d.proctorEnabled
            ? '<div class="flex items-center gap-8 mt-8"><span class="text-muted">Giới hạn tối đa:</span><input type="number" min="1" max="10" class="input" style="width:74px;padding:5px 8px;" value="' + esc(d.maxTabSwitches) + '" oninput="hwManualSetField(\'maxTabSwitches\',this.value)"><span class="text-muted">lần rời màn hình</span></div>'
            : '') +
        '</div>' +
        '<label class="field-label">Đoạn văn / Hướng dẫn đề bài (hiển thị bên trái chế độ Ebook)</label>' +
        '<textarea class="input" rows="4" placeholder="Nhập bài đọc, đề Writing Task hoặc hướng dẫn cho học viên..." oninput="hwManualSetField(\'passageText\',this.value)">' + esc(d.passageText) + '</textarea>' +
      '</div>' +
      '<div class="card">' +
        '<div class="card-header">' +
          '<h3 class="card-title">2. Danh sách câu hỏi (' + d.questions.length + ')</h3>' +
          '<button type="button" class="btn btn-soft btn-sm" onclick="hwManualAddQuestion()">' + ic("plus", "ic-sm") + ' Thêm câu hỏi</button>' +
        '</div>' +
        (d.questions.length ? questionsHtml : '<div class="empty-state">Chưa có câu hỏi nào. Nhấn <b>Thêm câu hỏi</b> để bắt đầu soạn.</div>') +
        '<div class="flex justify-end gap-8 mt-16">' +
          '<button type="button" class="btn btn-ghost" onclick="hwBackToList()">Hủy</button>' +
          '<button type="button" class="btn btn-primary" onclick="hwManualPublish()">' + ic("check", "ic-sm") + ' Lưu và phát hành bài tập</button>' +
        '</div>' +
      '</div>' +
    '</div>'
  );
}

/* ==================== AI Extractor View (Quy trình 2) ==================== */
function hwRenderAiExtractor(u) {
  var st = hwEnsureState();
  var d = st.aiDraft;
  if (!d) return hwRenderClassHomeworkList(u);

  var steps = [
    { n: 1, label: "Tải đề & Bóc tách" },
    { n: 2, label: "Rà soát bản nháp" },
    { n: 3, label: "Nạp đáp án Excel" },
    { n: 4, label: "Phạm vi phát hành" }
  ];

  var stepperHtml =
    '<div class="hw-stepper mb-16">' +
      steps.map(function (s) {
        var cls = s.n < d.step ? "done" : s.n === d.step ? "active" : "";
        return '<div class="hw-step ' + cls + '"><span class="hw-step-num">' + (s.n < d.step ? "✓" : s.n) + '</span><span>' + s.label + '</span></div>';
      }).join("") +
    '</div>';

  var errBox = d.errors && d.errors.length
    ? '<div class="alert alert-er mb-16">' + ic("alert") + '<div>' + d.errors.map(function (e) { return '<div>' + esc(e) + '</div>'; }).join("") + '</div></div>'
    : '';

  var stepBody = "";
  if (d.step === 1) {
    stepBody =
      '<div class="card" style="max-width:740px;">' +
        '<div class="card-header"><h3 class="card-title">Bước 1 · Chọn kỹ năng &amp; Tải tệp đề thi</h3></div>' +
        '<div class="form-row-2">' +
          '<div><label class="field-label" style="margin-top:0;">Kỹ năng *</label>' +
            '<select class="input" onchange="hwAiSetField(\'skill\',this.value)">' +
              HW_SKILLS.map(function (sk) { return '<option value="' + sk + '"' + (d.skill === sk ? " selected" : "") + '>' + sk + '</option>'; }).join("") +
            '</select></div>' +
          '<div><label class="field-label" style="margin-top:0;">Thời lượng (phút) *</label>' +
            '<input type="number" class="input" value="' + esc(d.durationMin) + '" oninput="hwAiSetField(\'durationMin\',this.value)"></div>' +
        '</div>' +
        '<label class="field-label">Tiêu đề bài tập *</label>' +
        '<input class="input" placeholder="VD: Listening Section 2 – Campus Exhibition Map" value="' + esc(d.title) + '" oninput="hwAiSetField(\'title\',this.value)">' +
        '<div class="hw-upload-zone mt-16">' +
          '<div class="hw-chooser-icon" style="margin:0 auto 10px;">' + ic("file", "ic-lg") + '</div>' +
          '<b>' + (d.examFileName ? ('Đã tải tệp đề: ' + esc(d.examFileName)) : 'Tải lên tệp đề thi (.PDF, .DOCX)') + '</b>' +
          '<p class="text-muted mt-8">Hệ thống AI sẽ tự động nhận diện cấu trúc, phân tách câu hỏi và kiểm tra tính nhất quán của đề.</p>' +
          '<div class="flex justify-center gap-8 mt-12">' +
            '<label class="btn btn-soft btn-sm" style="cursor:pointer;">Chọn tệp từ máy<input type="file" accept=".pdf,.doc,.docx" style="display:none;" onchange="hwAiUploadExam(this)"></label>' +
            '<button type="button" class="btn btn-white btn-sm" onclick="hwAiUploadExam(null)">Tải đề Cambridge 18</button>' +
          '</div>' +
        '</div>' +
        (d.skill === "Listening"
          ? '<div class="hw-upload-inline mt-16 ' + (!d.audioName ? "missing" : "") + '">' +
              '<div><b>Tệp âm thanh đi kèm (bắt buộc với đề Listening) *</b><div class="text-muted">' + (d.audioName ? ('Đã đính kèm: ' + esc(d.audioName)) : 'Chưa đính kèm tệp âm thanh (.mp3/.wav)') + '</div></div>' +
              '<label class="btn btn-soft btn-xs" style="cursor:pointer;">Tải âm thanh<input type="file" accept="audio/*" style="display:none;" onchange="hwAiUploadAudio(this)"></label>' +
              '<button type="button" class="btn btn-white btn-xs" onclick="hwAiUploadAudio(null)">Chọn audio đề thi</button>' +
            '</div>'
          : '') +
        '<div class="flex justify-end gap-8 mt-20">' +
          '<button type="button" class="btn btn-ghost" onclick="hwBackToList()">Hủy</button>' +
          '<button type="button" class="btn btn-primary" onclick="hwAiRunExtract()">Bóc tách đề thi ' + ic("arrowRight", "ic-sm") + '</button>' +
        '</div>' +
      '</div>';
  } else if (d.step === 2) {
    stepBody =
      '<div class="card">' +
        '<div class="card-header">' +
          '<div><h3 class="card-title">Bước 2 · Rà soát bản nháp câu hỏi đã bóc tách (' + d.questions.length + ' câu)</h3><div class="text-muted">Nguồn đề: ' + esc(d.examFileName) + (d.audioName ? (' · Audio: ' + esc(d.audioName)) : '') + '</div></div>' +
          '<span class="chip chip-ok">Đã kiểm tra nhất quán đề</span>' +
        '</div>' +
        d.questions.map(function (q, idx) {
          return (
            '<div class="hw-q-editor">' +
              '<div class="hw-q-editor-head">' +
                '<div class="flex items-center gap-8"><span class="kn-code-id">' + q.id + '</span><span class="chip chip-neu">' + HW_QTYPE_LABEL[q.type] + '</span></div>' +
                '<span class="text-muted">' + q.points + ' điểm</span>' +
              '</div>' +
              '<textarea class="input mt-8" rows="2" oninput="hwAiSetDraftPrompt(' + idx + ',this.value)">' + esc(q.prompt) + '</textarea>' +
              (q.type === "map"
                ? '<div class="hw-upload-inline mt-8 ' + (!q.image ? "missing" : "") + '">' +
                    '<div><b>Ảnh Bản đồ / Biểu đồ *</b><div class="text-muted">' + (q.image ? ('Đã đính kèm: ' + esc(q.image)) : 'Phát hiện câu Bản đồ/Biểu đồ còn thiếu ảnh minh họa') + '</div></div>' +
                    '<label class="btn btn-soft btn-xs" style="cursor:pointer;">Tải ảnh<input type="file" accept="image/*" style="display:none;" onchange="hwAiAttachDraftImage(' + idx + ',this)"></label>' +
                    '<button type="button" class="btn btn-white btn-xs" onclick="hwAiAttachDraftImage(' + idx + ',null)">Đính kèm sơ đồ</button>' +
                  '</div>'
                : '') +
              ((q.options && q.options.length)
                ? '<div class="hw-ai-opts mt-8">' + q.options.map(function (o, oi) { return '<span><b>' + String.fromCharCode(65 + oi) + '.</b> ' + esc(o) + '</span>'; }).join("") + '</div>'
                : '') +
            '</div>'
          );
        }).join("") +
        '<div class="flex justify-between mt-20">' +
          '<button type="button" class="btn btn-ghost" onclick="UI.hw.aiDraft.step=1;render()">' + ic("arrowLeft", "ic-sm") + ' Quay lại Bước 1</button>' +
          '<button type="button" class="btn btn-primary" onclick="hwAiLockDraft()">Chốt danh sách câu hỏi ' + ic("arrowRight", "ic-sm") + '</button>' +
        '</div>' +
      '</div>';
  } else if (d.step === 3) {
    stepBody =
      '<div class="card">' +
        '<div class="card-header"><h3 class="card-title">Bước 3 · Tải Excel mẫu &amp; Nạp đáp án đúng</h3><span class="chip chip-ok">' + d.questions.length + ' câu đã chốt</span></div>' +
        '<div class="hw-chooser-grid mb-16">' +
          '<div class="hw-chooser-card" style="cursor:default;">' +
            '<div class="hw-chooser-icon">' + ic("file", "ic-lg") + '</div>' +
            '<h4>1. Tải tệp Excel mẫu</h4>' +
            '<p>Tệp mẫu được tạo khớp chính xác với ' + d.questions.length + ' câu hỏi bạn vừa chốt để điền đáp án chuẩn.</p>' +
            '<button type="button" class="btn btn-white btn-sm mt-12" onclick="hwAiDownloadExcelTemplate()">Tải tệp Excel mẫu (' + d.questions.length + ' câu)</button>' +
          '</div>' +
          '<div class="hw-chooser-card ai" style="cursor:default;">' +
            '<div class="hw-chooser-icon ai">' + ic("checkBox", "ic-lg") + '</div>' +
            '<h4>2. Nạp lại tệp đáp án</h4>' +
            '<p>' + (d.excelLoaded ? ('Đã nạp đáp án thành công từ tệp <b>' + esc(d.excelFileName) + '</b>.') : 'Tải lên tệp Excel đã điền đầy đủ đáp án đúng để hệ thống tự động khớp câu hỏi.') + '</p>' +
            '<div class="flex gap-8 mt-12">' +
              '<label class="btn btn-soft btn-sm" style="cursor:pointer;">Chọn tệp Excel<input type="file" accept=".xlsx,.xls,.csv" style="display:none;" onchange="hwAiImportExcelAnswers(this)"></label>' +
              '<button type="button" class="btn btn-primary btn-sm" onclick="hwAiImportExcelAnswers(null)">Nạp đáp án chuẩn</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        (d.excelLoaded
          ? '<table class="data-table compact"><thead><tr><th>Câu</th><th>Dạng câu hỏi</th><th>Đáp án đúng đã nạp</th><th>Điểm</th></tr></thead><tbody>' +
              d.questions.map(function (q) {
                var dispAns = (q.type === "mcq" || q.type === "map")
                  ? (String.fromCharCode(65 + Number(q.correct || 0)) + ' – ' + (q.options[Number(q.correct || 0)] || ""))
                  : q.correct;
                return '<tr><td><b>' + q.id + '</b></td><td>' + HW_QTYPE_LABEL[q.type] + '</td><td><span class="chip chip-ok">' + esc(dispAns) + '</span></td><td>' + q.points + '</td></tr>';
              }).join("") +
            '</tbody></table>'
          : '') +
        '<div class="flex justify-between mt-20">' +
          '<button type="button" class="btn btn-ghost" onclick="UI.hw.aiDraft.step=2;render()">' + ic("arrowLeft", "ic-sm") + ' Quay lại rà soát</button>' +
          '<button type="button" class="btn btn-primary" onclick="hwAiGoToPublishStep()">Chọn phạm vi phát hành ' + ic("arrowRight", "ic-sm") + '</button>' +
        '</div>' +
      '</div>';
  } else {
    var myClasses = DB.classes.filter(function (c) { return c.status !== "draft" && !c.ended && c.staff.indexOf(u.id) !== -1; });
    stepBody =
      '<div class="card" style="max-width:780px;">' +
        '<div class="card-header"><h3 class="card-title">Bước 4 · Chọn lớp nhận bài &amp; Cấu hình phát hành</h3></div>' +
        '<label class="field-label" style="margin-top:0;">Các lớp nhận bài tập *</label>' +
        '<div class="course-pick-grid">' +
          myClasses.map(function (c) {
            var on = d.selectedClassIds.indexOf(c.id) !== -1;
            return (
              '<div class="pick-card ' + (on ? "active" : "") + '" onclick="hwAiToggleClass(\'' + c.id + '\')">' +
                '<div class="flex justify-between items-center"><b>' + esc(c.name) + '</b>' + (on ? '<span class="chip chip-ok">Đã chọn</span>' : '') + '</div>' +
                '<div class="text-muted mt-8">' + esc(c.level) + ' · ' + hwGetActiveStudents(c).length + ' học viên đang học</div>' +
              '</div>'
            );
          }).join("") +
        '</div>' +
        '<div class="form-row-2 mt-16">' +
          '<div><label class="field-label" style="margin-top:0;">Thời điểm mở bài *</label><input type="datetime-local" class="input" value="' + esc(d.openAtStr) + '" onchange="hwAiSetField(\'openAtStr\',this.value)"></div>' +
          '<div><label class="field-label" style="margin-top:0;">Hạn nộp (12h00 buổi kế tiếp) *</label><input type="datetime-local" class="input" value="' + esc(d.dueAtStr) + '" onchange="hwAiSetField(\'dueAtStr\',this.value)"></div>' +
        '</div>' +
        '<div class="form-row-2 mt-12">' +
          '<div><label class="field-label" style="margin-top:0;">Số lần được làm</label>' +
            '<select class="input" onchange="hwAiSetField(\'maxAttempts\',Number(this.value))">' +
              '<option value="1"' + (Number(d.maxAttempts) === 1 ? " selected" : "") + '>1 lần</option>' +
              '<option value="2"' + (Number(d.maxAttempts) === 2 ? " selected" : "") + '>2 lần</option>' +
              '<option value="3"' + (Number(d.maxAttempts) === 3 ? " selected" : "") + '>3 lần</option>' +
            '</select></div>' +
          '<div><label class="field-label" style="margin-top:0;">Hiển thị đáp án</label>' +
            '<select class="input" onchange="hwAiSetField(\'showAnswerMode\',this.value)">' +
              Object.keys(HW_SHOW_ANSWER_LABEL).map(function (k) { return '<option value="' + k + '"' + (d.showAnswerMode === k ? " selected" : "") + '>' + HW_SHOW_ANSWER_LABEL[k] + '</option>'; }).join("") +
            '</select></div>' +
        '</div>' +
        '<div class="hw-proctor-box mt-12">' +
          '<label class="checkbox-row"><input type="checkbox" ' + (d.proctorEnabled ? "checked" : "") + ' onchange="hwAiSetField(\'proctorEnabled\',this.checked)"><span><b>Bật giám sát chuyển tab</b></span></label>' +
          (d.proctorEnabled
            ? '<div class="flex items-center gap-8 mt-8"><span class="text-muted">Giới hạn tối đa:</span><input type="number" min="1" max="10" class="input" style="width:74px;padding:5px 8px;" value="' + esc(d.maxTabSwitches) + '" oninput="hwAiSetField(\'maxTabSwitches\',this.value)"><span class="text-muted">lần chuyển tab</span></div>'
            : '') +
        '</div>' +
        '<div class="flex justify-between mt-20">' +
          '<button type="button" class="btn btn-ghost" onclick="UI.hw.aiDraft.step=3;render()">' + ic("arrowLeft", "ic-sm") + ' Quay lại nạp đáp án</button>' +
          '<button type="button" class="btn btn-primary" onclick="hwAiConfirmPublish()">' + ic("check", "ic-sm") + ' Xác nhận và phát hành</button>' +
        '</div>' +
      '</div>';
  }

  return (
    '<div class="flex items-center justify-between mb-12"><button type="button" class="btn btn-ghost btn-sm" onclick="hwBackToList()">' + ic("arrowLeft", "ic-sm") + ' Quay lại danh sách bài tập</button></div>' +
    '<div class="kicker">BÓC TÁCH ĐỀ THI THÔNG MINH BẰNG AI</div>' +
    '<div class="page-header"><div><h1>Tạo bài tập có AI hỗ trợ</h1><p>Tải đề thi, rà soát bản nháp, nạp đáp án Excel và phát hành đồng thời cho các lớp phụ trách.</p></div></div>' +
    stepperHtml +
    errBox +
    stepBody
  );
}

/* ==================== Ebook Exam Runner (Quy trình 3) ==================== */
function hwRenderEbookRunner(u) {
  var st = hwEnsureState();
  var d = st.takeDraft;
  var hw = d ? hwGet(d.hwId) : null;
  if (!hw || !d) return hwRenderClassHomeworkList(u);

  var answered = hwCountAnswered(hw, d.answers);
  var totalQ = hw.questions.length;
  var mapQ = hw.questions.find(function (q) { return q.image; });
  var proctorOver = hw.proctorEnabled && d.tabSwitches > hw.maxTabSwitches;

  var questionsHtml = hw.questions.map(function (q, idx) {
    var val = d.answers[q.id];
    var body = "";
    if (q.type === "mcq" || q.type === "map") {
      body = '<div class="hw-take-opts">' + (q.options || []).map(function (opt, oIdx) {
        var letter = String.fromCharCode(65 + oIdx);
        var active = String(val) === String(oIdx);
        return (
          '<button type="button" class="hw-take-opt ' + (active ? "active" : "") + '" onclick="hwTakeSelectMcq(\'' + q.id + '\',' + oIdx + ')">' +
            '<span class="hw-opt-letter">' + letter + '</span>' +
            '<span>' + esc(opt) + '</span>' +
          '</button>'
        );
      }).join("") + '</div>';
    } else if (q.type === "fill") {
      body = '<input class="input" placeholder="Nhập câu trả lời của bạn..." value="' + esc(val || "") + '" oninput="hwTakeSetAnswer(\'' + q.id + '\',this.value)">';
    } else if (q.type === "writing") {
      body =
        '<textarea class="input" rows="10" placeholder="Nhập bài viết IELTS Writing của bạn tại đây..." oninput="hwTakeSetAnswer(\'' + q.id + '\',this.value)">' + esc(val || "") + '</textarea>' +
        '<div class="flex justify-between mt-8 text-muted"><span>Tối thiểu khuyến nghị: 250 từ</span><b id="hw-wc-' + q.id + '">' + hwCountWords(val) + ' từ</b></div>';
    } else if (q.type === "speaking") {
      var isRec = d.recordingQId === q.id;
      var recObj = (val && typeof val === "object") ? val : null;
      body =
        '<div class="hw-audio-recorder">' +
          '<div class="flex items-center justify-between gap-12 wrap">' +
            '<div><b>' + (isRec ? 'Đang ghi âm câu trả lời...' : recObj ? ('Đã ghi âm: ' + esc(recObj.audioName)) : 'Ghi âm câu trả lời Speaking') + '</b>' +
              '<div class="text-muted">' + (isRec ? ('Thời lượng: <b id="hw-rec-sec">' + hwFormatMmSs(d.recordSec) + '</b>') : recObj ? ('Thời lượng: ' + hwFormatMmSs(recObj.durationSec) + ' · Sẵn sàng nộp bài') : 'Nhấn nút để bắt đầu ghi âm trực tiếp qua micro') + '</div></div>' +
            '<button type="button" class="btn ' + (isRec ? "btn-danger" : "btn-primary") + ' btn-sm" onclick="hwTakeToggleRecord(\'' + q.id + '\')">' + (isRec ? 'Dừng &amp; Lưu ghi âm' : (recObj ? 'Ghi âm lại' : 'Bắt đầu ghi âm')) + '</button>' +
          '</div>' +
        '</div>';
    }

    return (
      '<div class="hw-take-q" id="hw-qcard-' + q.id + '">' +
        '<div class="flex justify-between items-center mb-8">' +
          '<span class="kn-code-id">Câu ' + (idx + 1) + '</span>' +
          '<span class="text-muted">' + HW_QTYPE_LABEL[q.type] + ' · ' + q.points + ' điểm</span>' +
        '</div>' +
        '<p class="hw-take-prompt">' + esc(q.prompt) + '</p>' +
        body +
      '</div>'
    );
  }).join("");

  return (
    '<div class="hw-ebook-topbar">' +
      '<div>' +
        '<div class="flex items-center gap-8"><span class="chip hw-skill-' + hw.skill.toLowerCase() + '">' + esc(hw.skill) + '</span><span class="chip chip-ok">Chế độ Ebook</span></div>' +
        '<h2 style="margin:6px 0 0;font-size:18px;">' + esc(hw.title) + '</h2>' +
      '</div>' +
      '<div class="hw-ebook-status">' +
        '<span class="fp-timer-pill">' + ic("clock", "ic-sm") + ' <span id="hw-take-timer">' + hwFormatMmSs(d.remainingSec) + '</span></span>' +
        '<span id="hw-take-progress" class="chip chip-ok">' + answered + '/' + totalQ + ' câu đã trả lời</span>' +
        (hw.proctorEnabled
          ? '<span class="chip ' + (proctorOver ? "chip-er" : d.tabSwitches > 0 ? "chip-warn" : "chip-neu") + '">' + ic("shield", "ic-sm") + ' Chuyển tab: <b id="hw-proctor-count">' + d.tabSwitches + '/' + hw.maxTabSwitches + '</b></span>'
          : '') +
        '<button type="button" class="btn btn-primary" onclick="hwSubmitTake()">' + ic("check", "ic-sm") + ' Nộp bài</button>' +
      '</div>' +
    '</div>' +
    '<div class="hw-ebook-grid">' +
      '<div class="card hw-ebook-left">' +
        '<div class="card-header"><h3 class="card-title">' + esc(hw.passageTitle || "Đề bài") + '</h3></div>' +
        (hw.audioName
          ? '<div class="hw-audio-player mb-16">' +
              '<div class="hw-audio-play-dot">▶</div>' +
              '<div style="flex:1;"><div style="font-weight:700;font-size:13px;">' + esc(hw.audioName) + '</div><div class="hw-audio-bar"><span style="width:38%;"></span></div></div>' +
              '<span class="text-muted" style="font-family:var(--font-mono);">04:12 / 11:05</span>' +
            '</div>'
          : '') +
        '<div class="hw-passage-body">' + esc(hw.passageText || "").replace(/\n/g, "<br>") + '</div>' +
        (mapQ ? hwRenderMapSvg(mapQ.image) : '') +
      '</div>' +
      '<div class="hw-ebook-right">' +
        '<div class="card mb-12">' +
          '<div class="flex items-center justify-between wrap gap-8">' +
            '<span class="text-muted"><b>Điều hướng câu hỏi:</b></span>' +
            '<div class="flex gap-6 wrap">' +
              hw.questions.map(function (q, idx) {
                var done = hwIsQuestionAnswered(d.answers[q.id]);
                return '<span id="hw-qnav-' + q.id + '" class="hw-qnav-pill ' + (done ? "done" : "") + '">Câu ' + (idx + 1) + '</span>';
              }).join("") +
            '</div>' +
          '</div>' +
        '</div>' +
        questionsHtml +
        '<div class="flex justify-between mt-16">' +
          '<button type="button" class="btn btn-ghost" onclick="hwBackToList()">' + ic("arrowLeft", "ic-sm") + ' Thoát bài làm</button>' +
          '<button type="button" class="btn btn-primary" onclick="hwSubmitTake()">' + ic("check", "ic-sm") + ' Nộp bài</button>' +
        '</div>' +
      '</div>' +
    '</div>'
  );
}

function hwRenderStudentResultView(u) {
  var st = hwEnsureState();
  var sub = hwGetSub(st.subId);
  var hw = sub ? hwGet(sub.hwId) : null;
  if (!sub || !hw) return hwRenderClassHomeworkList(u);
  var grader = sub.gradedBy ? getUser(sub.gradedBy) : null;
  var isManual = hwHasManualQuestions(hw);

  return (
    '<div class="mb-12"><button type="button" class="btn btn-ghost btn-sm" onclick="hwBackToList()">' + ic("arrowLeft", "ic-sm") + ' Quay lại danh sách bài tập</button></div>' +
    '<div class="kicker">KẾT QUẢ BÀI TẬP VỀ NHÀ</div>' +
    '<div class="page-header"><div><h1>' + esc(hw.title) + '</h1><p>Lần nộp thứ ' + sub.attemptNo + ' · Thời gian nộp: ' + esc(formatDateTime(sub.submittedAt)) + '</p></div></div>' +
    '<div class="stat-grid">' +
      '<div class="stat-card ok"><div class="stat-top"><div class="stat-val">' + (sub.totalScore != null ? (isManual ? sub.totalScore.toFixed(1) : (sub.totalScore + '/' + sub.maxScore)) : '—') + '</div><div class="stat-icon">' + ic("award") + '</div></div><div class="stat-label">' + (isManual ? 'IELTS Band Score' : 'Điểm đạt được') + '</div><div class="stat-sub">' + esc(sub.status) + '</div></div>' +
      '<div class="stat-card"><div class="stat-top"><div class="stat-val">' + sub.tabSwitches + '</div><div class="stat-icon">' + ic("shield") + '</div></div><div class="stat-label">Số lần chuyển tab</div><div class="stat-sub">' + (sub.flagged ? 'Vượt giới hạn giám sát' : 'Trong giới hạn cho phép') + '</div></div>' +
      '<div class="stat-card"><div class="stat-top"><div class="stat-val">' + esc(grader ? grader.name.split(" ").pop() : "—") + '</div><div class="stat-icon">' + ic("user") + '</div></div><div class="stat-label">Người chấm</div><div class="stat-sub">' + (sub.gradedAt ? esc(formatDateTime(sub.gradedAt)) : 'Đang chờ chấm') + '</div></div>' +
    '</div>' +
    (sub.generalFeedback ? '<div class="alert alert-ok mb-16">' + ic("msg") + '<div><b>Nhận xét tổng quát:</b> ' + esc(sub.generalFeedback) + '</div></div>' : '') +
    '<div class="card">' +
      hw.questions.map(function (q, idx) {
        var ans = sub.answers[q.id];
        var mg = sub.manualGrades && sub.manualGrades[q.id];
        var critDefs = q.type === "speaking" ? HW_SPEAKING_CRITERIA : HW_WRITING_CRITERIA;
        return (
          '<div class="hw-q-editor">' +
            '<div class="hw-q-editor-head"><b>Câu ' + (idx + 1) + ' · ' + HW_QTYPE_LABEL[q.type] + '</b>' + (mg && mg.band != null ? '<span class="chip chip-ok">Band ' + mg.band.toFixed(1) + '</span>' : '') + '</div>' +
            '<p class="mt-8">' + esc(q.prompt) + '</p>' +
            '<div class="hw-answer-preview">' +
              (typeof ans === "object" && ans && ans.audioName
                ? ('<b>Bản ghi âm đã nộp:</b> ' + esc(ans.audioName) + ' (' + hwFormatMmSs(ans.durationSec) + ')')
                : (q.type === "mcq" || q.type === "map")
                  ? ('<b>Bạn chọn:</b> ' + (ans != null && q.options[Number(ans)] ? (String.fromCharCode(65 + Number(ans)) + '. ' + esc(q.options[Number(ans)])) : 'Bỏ trống'))
                  : ('<b>Bài làm:</b><div class="mt-8" style="white-space:pre-wrap;">' + esc(ans || "(Bỏ trống)") + '</div>')) +
            '</div>' +
            (mg && mg.band != null
              ? '<div class="hw-crit-summary mt-12">' + critDefs.map(function (c) {
                  return '<span class="chip chip-ok">' + c.short + ': ' + Number(mg.criteria[c.key]).toFixed(1) + '</span>';
                }).join("") + '</div>' + (mg.comment ? '<div class="text-muted mt-8"><b>Nhận xét câu:</b> ' + esc(mg.comment) + '</div>' : '')
              : '') +
          '</div>'
        );
      }).join("") +
    '</div>'
  );
}

/* ==================== Submissions List & Grading View (Quy trình 4) ==================== */
function hwRenderSubmissionsList(u) {
  var st = hwEnsureState();
  var hw = hwGet(st.hwId);
  var cls = hw ? getClass(hw.classId) : null;
  if (!hw || !cls) return hwRenderClassHomeworkList(u);

  var subs = (DB.hwSubmissions || [])
    .filter(function (s) { return s.hwId === hw.id; })
    .sort(function (a, b) { return b.submittedAt - a.submittedAt; });

  var activeCount = hwGetActiveStudents(cls).length;
  var waitCount = subs.filter(function (s) { return s.status === "Chờ chấm"; }).length;
  var doneCount = subs.filter(function (s) { return s.status === "Đã chấm"; }).length;
  var flagCount = subs.filter(function (s) { return s.flagged; }).length;
  var isManual = hwHasManualQuestions(hw);

  var rows = subs.map(function (s) {
    var stu = getUser(s.studentId);
    var statusChip = s.status === "Đã chấm"
      ? '<span class="chip chip-ok">Đã chấm</span>'
      : s.isDraft
        ? '<span class="chip chip-warn">Đang chấm (nháp)</span>'
        : '<span class="chip chip-warn">Chờ chấm</span>';

    var proctorCell = hw.proctorEnabled
      ? (s.flagged
          ? '<span class="chip chip-er">' + ic("alert", "ic-sm") + ' ' + s.tabSwitches + '/' + hw.maxTabSwitches + ' (Vi phạm)</span>'
          : '<span class="chip chip-neu">' + s.tabSwitches + '/' + hw.maxTabSwitches + ' lần</span>')
      : '<span class="text-muted">Không bật</span>';

    var scoreText = s.totalScore != null
      ? ('<b>' + (isManual ? ("Band " + s.totalScore.toFixed(1)) : (s.totalScore + "/" + s.maxScore)) + '</b>')
      : '<span class="text-muted">Chưa chấm</span>';

    return (
      '<tr>' +
        '<td><b>' + esc(stu ? stu.name : s.studentId) + '</b><div class="text-muted">' + esc(s.studentId) + ' · Lần ' + s.attemptNo + '</div></td>' +
        '<td>' + esc(formatDateTime(s.submittedAt)) + '</td>' +
        '<td>' + statusChip + '</td>' +
        '<td>' + proctorCell + '</td>' +
        '<td>' + scoreText + '</td>' +
        '<td style="text-align:right;"><button type="button" class="btn ' + (s.status === "Chờ chấm" ? "btn-primary" : "btn-soft") + ' btn-xs" onclick="hwOpenGradeSubmission(\'' + s.id + '\')">' + (s.status === "Chờ chấm" ? "Chấm bài" : "Xem / Sửa điểm") + '</button></td>' +
      '</tr>'
    );
  }).join("");

  return (
    '<div class="mb-12"><button type="button" class="btn btn-ghost btn-sm" onclick="hwBackToList()">' + ic("arrowLeft", "ic-sm") + ' Quay lại danh sách bài tập</button></div>' +
    '<div class="kicker">DANH SÁCH BÀI NỘP · ' + esc(cls.name) + '</div>' +
    '<div class="page-header"><div><h1>' + esc(hw.title) + '</h1><p>Kỹ năng: ' + esc(hw.skill) + ' · Hạn nộp: ' + esc(formatDateTime(hw.dueAt)) + (hw.proctorEnabled ? (' · Giám sát chuyển tab tối đa ' + hw.maxTabSwitches + ' lần') : '') + '</p></div></div>' +
    '<div class="stat-grid">' +
      '<div class="stat-card"><div class="stat-top"><div class="stat-val">' + String(subs.length).padStart(2, "0") + '/' + String(activeCount).padStart(2, "0") + '</div><div class="stat-icon">' + ic("users") + '</div></div><div class="stat-label">Bài nộp đã ghi nhận</div><div class="stat-sub">Trên tổng số học viên lớp</div></div>' +
      '<div class="stat-card warn"><div class="stat-top"><div class="stat-val">' + String(waitCount).padStart(2, "0") + '</div><div class="stat-icon">' + ic("edit") + '</div></div><div class="stat-label">Chờ chấm điểm</div><div class="stat-sub">Cần nhập đủ 4 tiêu chí IELTS</div></div>' +
      '<div class="stat-card ok"><div class="stat-top"><div class="stat-val">' + String(doneCount).padStart(2, "0") + '</div><div class="stat-icon">' + ic("checkBox") + '</div></div><div class="stat-label">Đã hoàn tất chấm</div><div class="stat-sub">' + (flagCount > 0 ? (flagCount + ' bài cảnh báo chuyển tab') : 'Không phát sinh vi phạm') + '</div></div>' +
    '</div>' +
    '<div class="card">' +
      (subs.length
        ? '<table class="data-table compact"><thead><tr><th>Học viên</th><th>Thời gian nộp</th><th>Trạng thái chấm</th><th>Giám sát chuyển tab</th><th>Kết quả</th><th style="text-align:right;">Thao tác</th></tr></thead><tbody>' + rows + '</tbody></table>'
        : '<div class="empty-state">Chưa có học viên nào nộp bài cho bài tập này.</div>') +
    '</div>'
  );
}

function hwRenderGradeView(u) {
  var st = hwEnsureState();
  var d = st.gradeDraft;
  var sub = d ? hwGetSub(d.subId) : null;
  var hw = sub ? hwGet(sub.hwId) : null;
  var stu = sub ? getUser(sub.studentId) : null;
  if (!sub || !hw || !d) return hwRenderSubmissionsList(u);

  var manualQs = (hw.questions || []).filter(function (q) { return q.type === "writing" || q.type === "speaking"; });
  var autoQs = (hw.questions || []).filter(function (q) { return q.type !== "writing" && q.type !== "speaking"; });
  var bandOptions = ["", "4.0", "4.5", "5.0", "5.5", "6.0", "6.5", "7.0", "7.5", "8.0", "8.5", "9.0"];

  var leftAnswersHtml = hw.questions.map(function (q, idx) {
    var ans = sub.answers[q.id];
    if (q.type === "speaking") {
      var audio = (ans && typeof ans === "object") ? ans : { audioName: "speaking_recording.webm", durationSec: 105, note: "" };
      return (
        '<div class="hw-q-editor">' +
          '<div class="hw-q-editor-head"><b>Câu ' + (idx + 1) + ' · Ghi âm Speaking</b><span class="chip chip-ok">Bản ghi âm</span></div>' +
          '<p class="mt-8">' + esc(q.prompt) + '</p>' +
          '<div class="hw-audio-player mt-12">' +
            '<div class="hw-audio-play-dot">▶</div>' +
            '<div style="flex:1;"><div style="font-weight:700;font-size:13px;">' + esc(audio.audioName) + '</div><div class="hw-audio-bar"><span style="width:52%;"></span></div></div>' +
            '<span class="text-muted" style="font-family:var(--font-mono);">00:59 / ' + hwFormatMmSs(audio.durationSec) + '</span>' +
          '</div>' +
          (audio.note ? '<div class="text-muted mt-8">' + esc(audio.note) + '</div>' : '') +
        '</div>'
      );
    }
    if (q.type === "writing") {
      return (
        '<div class="hw-q-editor">' +
          '<div class="hw-q-editor-head"><b>Câu ' + (idx + 1) + ' · Bài viết Writing</b><span class="chip chip-neu">' + hwCountWords(ans) + ' từ</span></div>' +
          '<p class="text-muted mt-8">' + esc(q.prompt) + '</p>' +
          '<div class="hw-essay-box mt-8">' + esc(ans || "(Học viên để trống)") + '</div>' +
        '</div>'
      );
    }
    var isRight = String(ans || "").trim().toLowerCase() === String(q.correct || "").trim().toLowerCase();
    return (
      '<div class="hw-q-editor">' +
        '<div class="hw-q-editor-head"><b>Câu ' + (idx + 1) + ' · ' + HW_QTYPE_LABEL[q.type] + '</b><span class="chip ' + (isRight ? "chip-ok" : "chip-er") + '">' + (isRight ? ("+" + q.points + " điểm") : "0 điểm") + '</span></div>' +
        '<p class="mt-8">' + esc(q.prompt) + '</p>' +
        '<div class="text-muted">Học viên trả lời: <b>' + esc((q.type === "mcq" || q.type === "map") ? (q.options[Number(ans)] || "Bỏ trống") : (ans || "Bỏ trống")) + '</b></div>' +
      '</div>'
    );
  }).join("");

  var rightGradingHtml = manualQs.map(function (q, idx) {
    var g = d.manualGrades[q.id] || { criteria: {}, comment: "" };
    var defs = q.type === "speaking" ? HW_SPEAKING_CRITERIA : HW_WRITING_CRITERIA;
    var band = hwCalcQuestionBand(g.criteria);
    return (
      '<div class="hw-grade-box">' +
        '<div class="flex justify-between items-center mb-12">' +
          '<b>Chấm điểm Câu ' + (idx + 1) + ' (' + (q.type === "speaking" ? "Speaking" : "Writing") + ')</b>' +
          '<span class="chip ' + (band !== null ? "chip-ok" : "chip-warn") + '">' + (band !== null ? ("Band " + band.toFixed(1)) : "Chưa đủ 4 tiêu chí") + '</span>' +
        '</div>' +
        '<div class="hw-crit-grid">' +
          defs.map(function (c) {
            var curVal = g.criteria[c.key] !== "" && g.criteria[c.key] != null ? Number(g.criteria[c.key]).toFixed(1) : "";
            return (
              '<div class="hw-crit-item">' +
                '<label>' + esc(c.label) + ' *</label>' +
                '<select class="input ' + (d.errorMsg && !curVal ? "is-error" : "") + '" onchange="hwGradeSetCriterion(\'' + q.id + '\',\'' + c.key + '\',this.value)">' +
                  bandOptions.map(function (opt) {
                    return '<option value="' + opt + '"' + (curVal === opt ? " selected" : "") + '>' + (opt ? ("Band " + opt) : "-- Chọn điểm --") + '</option>';
                  }).join("") +
                '</select>' +
              '</div>'
            );
          }).join("") +
        '</div>' +
        '<label class="field-label">Nhận xét chi tiết câu ' + (idx + 1) + '</label>' +
        '<textarea class="input" rows="3" placeholder="Nhận xét về bố cục, từ vựng, ngữ pháp và hướng cải thiện..." oninput="hwGradeSetComment(\'' + q.id + '\',this.value)">' + esc(g.comment || "") + '</textarea>' +
      '</div>'
    );
  }).join("");

  return (
    '<div class="flex items-center justify-between gap-12 wrap mb-12">' +
      '<button type="button" class="btn btn-ghost btn-sm" onclick="hwOpenSubmissions(\'' + hw.id + '\')">' + ic("arrowLeft", "ic-sm") + ' Danh sách bài nộp</button>' +
      '<div class="flex gap-8">' +
        '<button type="button" class="btn btn-white" onclick="hwSaveGrade(false)">Lưu nháp</button>' +
        '<button type="button" class="btn btn-primary" onclick="hwSaveGrade(true)">' + ic("check", "ic-sm") + ' Hoàn tất chấm</button>' +
      '</div>' +
    '</div>' +
    '<div class="kicker">CHẤM BÀI TẬP VỀ NHÀ · ' + esc(hw.skill.toUpperCase()) + '</div>' +
    '<div class="page-header">' +
      '<div><h1>' + esc(stu ? stu.name : sub.studentId) + ' (' + esc(sub.studentId) + ')</h1><p>' + esc(hw.title) + ' · Nộp lúc ' + esc(formatDateTime(sub.submittedAt)) + '</p></div>' +
      '<div class="flex items-center gap-8">' +
        (hw.proctorEnabled ? '<span class="chip ' + (sub.flagged ? "chip-er" : "chip-neu") + '">' + ic("shield", "ic-sm") + ' Chuyển tab: ' + sub.tabSwitches + '/' + hw.maxTabSwitches + (sub.flagged ? ' · Vi phạm' : '') + '</span>' : '') +
        '<span class="chip ' + (sub.status === "Đã chấm" ? "chip-ok" : "chip-warn") + '">' + esc(sub.status) + '</span>' +
      '</div>' +
    '</div>' +
    (d.errorMsg ? '<div class="alert alert-er mb-16">' + ic("alert") + '<div><b>' + esc(d.errorMsg) + '</b></div></div>' : '') +
    '<div class="kn-detail-grid">' +
      '<div class="card">' +
        '<div class="card-header"><h3 class="card-title">Nội dung bài làm của học viên</h3>' + (autoQs.length ? '<span class="chip chip-ok">Điểm tự chấm: ' + sub.autoScore + '</span>' : '') + '</div>' +
        leftAnswersHtml +
      '</div>' +
      '<div class="card">' +
        '<div class="card-header"><h3 class="card-title">Biểu mẫu chấm điểm &amp; Nhận xét</h3></div>' +
        (manualQs.length ? rightGradingHtml : '<div class="alert alert-ok mb-16">' + ic("check") + '<div>Các câu trắc nghiệm và điền từ đã được hệ thống tự động chấm: <b>' + sub.autoScore + '/' + sub.maxScore + ' điểm</b>.</div></div>') +
        '<label class="field-label">Nhận xét tổng quát</label>' +
        '<textarea class="input" rows="3" placeholder="Nhập nhận xét tổng quát cho học viên..." oninput="hwGradeSetGeneral(this.value)">' + esc(d.generalFeedback || "") + '</textarea>' +
        '<div class="flex justify-end gap-8 mt-20">' +
          '<button type="button" class="btn btn-white" onclick="hwSaveGrade(false)">Lưu nháp</button>' +
          '<button type="button" class="btn btn-primary" onclick="hwSaveGrade(true)">' + ic("check", "ic-sm") + ' Hoàn tất chấm</button>' +
        '</div>' +
      '</div>' +
    '</div>'
  );
}

/* ==================== Direct ?screen=hw_... Routes ==================== */
function hwApplyScreenParam(sc) {
  if (sc === "hw_staff_classes") {
    loginAs(getUser("GV001"));
    navigateTo("homework");
    return true;
  }
  if (sc === "hw_staff_list") {
    loginAs(getUser("GV001"));
    navigateTo("homework");
    hwSelectClass("IELTS-65-K12");
    return true;
  }
  if (sc === "hw_create_chooser") {
    loginAs(getUser("GV001"));
    navigateTo("homework");
    hwSelectClass("IELTS-65-K12");
    hwOpenCreateChooser();
    return true;
  }
  if (sc === "hw_create_manual") {
    loginAs(getUser("GV001"));
    navigateTo("homework");
    hwSelectClass("IELTS-65-K12");
    hwStartManualCreate();
    UI.hw.manualDraft.title = "Listening Practice – Campus Tour & Lecture Notes";
    UI.hw.manualDraft.skill = "Listening";
    UI.hw.manualDraft.audioName = "ielts_cam18_listening_part2.mp3";
    UI.hw.manualDraft.questions = [
      { id: "Q1", type: "map", prompt: "Xác định vị trí phòng Quiet Study Pods trên sơ đồ thư viện.", options: ["Khu A – Tầng 1", "Khu B – Sảnh chính", "Khu C – Tầng 2", "Khu D – Multimedia"], correct: "2", points: 5, image: "campus_library_map.png" },
      { id: "Q2", type: "fill", prompt: "Thư viện mở cửa đến ______ giờ tối vào các ngày trong tuần.", options: [], correct: "21", points: 5, image: "" }
    ];
    render();
    return true;
  }
  if (sc === "hw_create_manual_err") {
    loginAs(getUser("GV001"));
    navigateTo("homework");
    hwSelectClass("IELTS-65-K12");
    hwStartManualCreate();
    UI.hw.manualDraft.skill = "Listening";
    UI.hw.manualDraft.title = "";
    UI.hw.manualDraft.audioName = "";
    UI.hw.manualDraft.questions = [
      { id: "Q1", type: "map", prompt: "Quan sát bản đồ khu giảng đường và chọn vị trí phòng hội thảo.", options: ["Khu A", "Khu B", "Khu C", "Khu D"], correct: "0", points: 5, image: "" }
    ];
    hwManualPublish();
    return true;
  }
  if (sc === "hw_ai_step1") {
    loginAs(getUser("GV001"));
    navigateTo("homework");
    hwSelectClass("IELTS-65-K12");
    hwStartAiCreate();
    UI.hw.aiDraft.skill = "Listening";
    UI.hw.aiDraft.title = "Listening Practice – Campus Exhibition Map & Notes";
    UI.hw.aiDraft.examFileName = "IELTS_Cam18_Test3_Listening.pdf";
    UI.hw.aiDraft.audioName = "IELTS_Cam18_Test3_Audio.mp3";
    render();
    return true;
  }
  if (sc === "hw_ai_step2") {
    loginAs(getUser("GV001"));
    navigateTo("homework");
    hwSelectClass("IELTS-65-K12");
    hwStartAiCreate();
    UI.hw.aiDraft.skill = "Listening";
    UI.hw.aiDraft.title = "Listening Practice – Campus Exhibition Map & Notes";
    UI.hw.aiDraft.examFileName = "IELTS_Cam18_Test3_Listening.pdf";
    UI.hw.aiDraft.audioName = "IELTS_Cam18_Test3_Audio.mp3";
    hwAiRunExtract();
    return true;
  }
  if (sc === "hw_ai_step3") {
    loginAs(getUser("GV001"));
    navigateTo("homework");
    hwSelectClass("IELTS-65-K12");
    hwStartAiCreate();
    UI.hw.aiDraft.skill = "Listening";
    UI.hw.aiDraft.title = "Listening Practice – Campus Exhibition Map & Notes";
    UI.hw.aiDraft.examFileName = "IELTS_Cam18_Test3_Listening.pdf";
    UI.hw.aiDraft.audioName = "IELTS_Cam18_Test3_Audio.mp3";
    hwAiRunExtract();
    UI.hw.aiDraft.questions[0].image = "campus_exhibition_map.png";
    hwAiLockDraft();
    hwAiImportExcelAnswers(null);
    return true;
  }
  if (sc === "hw_ai_step4") {
    loginAs(getUser("GV001"));
    navigateTo("homework");
    hwSelectClass("IELTS-65-K12");
    hwStartAiCreate();
    UI.hw.aiDraft.skill = "Listening";
    UI.hw.aiDraft.title = "Listening Practice – Campus Exhibition Map & Notes";
    UI.hw.aiDraft.examFileName = "IELTS_Cam18_Test3_Listening.pdf";
    UI.hw.aiDraft.audioName = "IELTS_Cam18_Test3_Audio.mp3";
    hwAiRunExtract();
    UI.hw.aiDraft.questions[0].image = "campus_exhibition_map.png";
    hwAiLockDraft();
    hwAiImportExcelAnswers(null);
    hwAiGoToPublishStep();
    return true;
  }
  if (sc === "hw_hv_list") {
    loginAs(getUser("HV001"));
    navigateTo("homework");
    hwSelectClass("IELTS-65-K12");
    return true;
  }
  if (sc === "hw_hv_ebook") {
    loginAs(getUser("HV001"));
    navigateTo("homework");
    hwSelectClass("IELTS-65-K12");
    hwStartTake("HW-001");
    UI.hw.takeDraft.answers = { Q1: "1", Q3: "3.4" };
    UI.hw.takeDraft.tabSwitches = 1;
    render();
    return true;
  }
  if (sc === "hw_hv_err_not_open") {
    loginAs(getUser("HV001"));
    navigateTo("homework");
    hwSelectClass("IELTS-65-K12");
    hwStartTake("HW-004");
    return true;
  }
  if (sc === "hw_hv_err_expired") {
    loginAs(getUser("HV001"));
    navigateTo("homework");
    hwSelectClass("IELTS-65-K12");
    hwStartTake("HW-005");
    return true;
  }
  if (sc === "hw_hv_err_attempts") {
    loginAs(getUser("HV001"));
    navigateTo("homework");
    hwSelectClass("IELTS-65-K12");
    hwOpenResultPopup("warn", "Đã hết lượt làm bài", "Bạn đã dùng hết số lần được làm bài!");
    return true;
  }
  if (sc === "hw_hv_result") {
    loginAs(getUser("HV003"));
    navigateTo("homework");
    hwSelectClass("IELTS-65-K12");
    hwOpenStudentResult("SUB-005");
    return true;
  }
  if (sc === "hw_grade_list") {
    loginAs(getUser("GV001"));
    navigateTo("homework");
    hwSelectClass("IELTS-65-K12");
    hwOpenSubmissions("HW-002");
    return true;
  }
  if (sc === "hw_grade_writing") {
    loginAs(getUser("GV001"));
    navigateTo("homework");
    hwSelectClass("IELTS-65-K12");
    hwOpenGradeSubmission("SUB-003");
    return true;
  }
  if (sc === "hw_grade_speaking") {
    loginAs(getUser("GV001"));
    navigateTo("homework");
    hwSelectClass("IELTS-65-K12");
    hwOpenGradeSubmission("SUB-007");
    return true;
  }
  if (sc === "hw_grade_err") {
    loginAs(getUser("GV001"));
    navigateTo("homework");
    hwSelectClass("IELTS-65-K12");
    hwOpenGradeSubmission("SUB-004");
    hwSaveGrade(true);
    return true;
  }
  return false;
}
