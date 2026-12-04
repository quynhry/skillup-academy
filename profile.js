/* ==========================================================================
   SkillUp Academy – Quy trình Chỉnh sửa Thông tin Tài khoản (HĐ1–HĐ18)
   Phân luồng độ tuổi (< 16 tuổi cần mã xác nhận phụ huynh E08; >= 16 tuổi sửa thẳng)
   Nhật ký chỉnh sửa & Email thông báo sau chỉnh sửa (E09)
   ========================================================================== */

function profDefaultState() {
  return {
    mode: "view", // "view" | "edit"
    parentVerified: false,
    otp: "",
    otpExpiresAt: 0,
    otpExpired: false,
    otpInput: "",
    otpError: "",
    otpFails: 0,
    resendWaitSec: 0,
    timerId: null,
    draft: null,
    lastE09: null
  };
}

function profEnsureState() {
  if (!UI.prof) UI.prof = profDefaultState();
  DB.profileAuditLogs = DB.profileAuditLogs || [];
  DB.parentOtpLockedUntil = DB.parentOtpLockedUntil || {};
  DB.parentOtpDailySend = DB.parentOtpDailySend || {};
  return UI.prof;
}

function profStopTimer() {
  if (UI.prof && UI.prof.timerId) {
    clearInterval(UI.prof.timerId);
    UI.prof.timerId = null;
  }
}

function profCalcAge(dobStr) {
  if (!dobStr) return 18;
  var parts = String(dobStr).split("-");
  if (parts.length !== 3) return 18;
  var y = parseInt(parts[0], 10);
  var m = parseInt(parts[1], 10) - 1;
  var d = parseInt(parts[2], 10);
  var today = new Date();
  var age = today.getFullYear() - y;
  if (today.getMonth() < m || (today.getMonth() === m && today.getDate() < d)) {
    age -= 1;
  }
  return age;
}

function profFormatDob(dobStr) {
  if (!dobStr) return "—";
  var parts = String(dobStr).split("-");
  if (parts.length !== 3) return dobStr;
  return parts[2] + "/" + parts[1] + "/" + parts[0];
}

function profIsUnder16(u) {
  return !!u && u.role === "hv" && profCalcAge(u.dob) < 16;
}

function profTodayKey() {
  var d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function profFormatCountdown(ms) {
  var sec = Math.max(0, Math.ceil(ms / 1000));
  return String(Math.floor(sec / 60)).padStart(2, "0") + ":" + String(sec % 60).padStart(2, "0");
}

function profStartTimers() {
  profStopTimer();
  if (typeof setInterval === "undefined") return;
  UI.prof.timerId = setInterval(function () {
    var p = UI.prof;
    if (!p || UI.view !== "app" || UI.nav !== "profile") {
      profStopTimer();
      return;
    }
    var changed = false;
    if (p.resendWaitSec > 0) {
      p.resendWaitSec -= 1;
      var btn = $("prof-resend-btn");
      if (btn) {
        if (p.resendWaitSec > 0) {
          btn.disabled = true;
          btn.textContent = "Gửi lại mã (" + p.resendWaitSec + "s)";
        } else {
          btn.disabled = false;
          btn.textContent = "Gửi lại mã";
        }
      }
    }
    if (p.otp && !p.otpExpired) {
      var rem = p.otpExpiresAt - Date.now();
      if (rem <= 0) {
        p.otpExpired = true;
        p.otp = "";
        changed = true;
      } else {
        var tb = $("prof-otp-timer");
        if (tb) tb.textContent = profFormatCountdown(rem);
      }
    }
    if (changed && UI.modal) {
      profRenderOtpModal(currentUser());
    }
  }, 1000);
}

/* ==================== HĐ3 – HĐ12: Kiểm tra tuổi & Xác nhận phụ huynh ==================== */
function profClickEdit() {
  var u = currentUser();
  if (!u) return;
  var p = profEnsureState();

  // HĐ4: Xác định độ tuổi theo ngày sinh đã lưu
  if (profIsUnder16(u)) {
    var age = profCalcAge(u.dob);
    // HĐ5: Hiển thị hộp thoại cần gửi email phụ huynh xác nhận ("Gửi" và "Đóng")
    UI.modal =
      '<div class="modal-backdrop" onclick="if(event.target===this)profCloseConfirmModal()">' +
        '<div class="popup-alert-box">' +
          '<button type="button" class="popup-close-x" onclick="profCloseConfirmModal()" aria-label="Đóng">' + ic("x") + '</button>' +
          '<div class="popup-icon-circle warn">' + ic("mail", "ic-lg") + '</div>' +
          '<h3>Xác nhận từ phụ huynh</h3>' +
          '<p>Tài khoản của bạn hiện dưới 16 tuổi (' + age + ' tuổi). Hệ thống cần gửi email mã xác nhận tới phụ huynh <b>' + esc(u.parentName || "") + '</b> (' + esc(maskEmail(u.parentEmail || "")) + ') để xác nhận trước khi bạn chỉnh sửa thông tin tài khoản.</p>' +
          '<div class="popup-alert-actions">' +
            '<button type="button" class="btn btn-ghost" style="min-width:110px;" onclick="profCloseConfirmModal()">Đóng</button>' +
            '<button type="button" class="btn btn-primary" style="min-width:130px;" onclick="profSendParentOtp()">Gửi ' + ic("arrowRight", "ic-sm") + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    render();
    return;
  }

  // Từ đủ 16 tuổi -> đi thẳng HĐ13
  p.parentVerified = false;
  profOpenEditScreen(u);
}

function profCloseConfirmModal() {
  profStopTimer();
  UI.modal = null;
  render();
}

function profSendParentOtp(isResend) {
  var u = currentUser();
  if (!u) return;
  var p = profEnsureState();

  // Kiểm tra khóa 15 phút do nhập sai 5 lần
  if (DB.parentOtpLockedUntil[u.id] && Date.now() < DB.parentOtpLockedUntil[u.id]) {
    var waitMin = Math.ceil((DB.parentOtpLockedUntil[u.id] - Date.now()) / 60000);
    UI.modal =
      '<div class="modal-backdrop" onclick="if(event.target===this)profCloseConfirmModal()">' +
        '<div class="popup-alert-box">' +
          '<button type="button" class="popup-close-x" onclick="profCloseConfirmModal()">' + ic("x") + '</button>' +
          '<div class="popup-icon-circle">' + ic("lock", "ic-lg") + '</div>' +
          '<h3>Tạm khóa yêu cầu xác nhận</h3>' +
          '<p>Bạn đã nhập sai mã xác nhận 5 lần liên tiếp. Vui lòng thử lại sau khoảng ' + waitMin + ' phút.</p>' +
          '<div class="popup-alert-actions"><button type="button" class="btn btn-primary" onclick="profCloseConfirmModal()">Đóng</button></div>' +
        '</div>' +
      '</div>';
    render();
    return;
  }
  if (DB.parentOtpLockedUntil[u.id] && Date.now() >= DB.parentOtpLockedUntil[u.id]) {
    delete DB.parentOtpLockedUntil[u.id];
  }

  // Kiểm tra giới hạn gửi mã 5 lần/ngày
  var today = profTodayKey();
  var rec = DB.parentOtpDailySend[u.id];
  if (!rec || rec.date !== today) rec = { date: today, count: 0 };
  if (rec.count >= 5) {
    UI.modal =
      '<div class="modal-backdrop" onclick="if(event.target===this)profCloseConfirmModal()">' +
        '<div class="popup-alert-box">' +
          '<button type="button" class="popup-close-x" onclick="profCloseConfirmModal()">' + ic("x") + '</button>' +
          '<div class="popup-icon-circle warn">' + ic("ban", "ic-lg") + '</div>' +
          '<h3>Đã hết lượt gửi mã hôm nay</h3>' +
          '<p>Bạn đã sử dụng hết số lượt gửi mã xác nhận phụ huynh trong ngày hôm nay (tối đa 5 lần/ngày). Vui lòng thử lại vào ngày mai.</p>' +
          '<div class="popup-alert-actions"><button type="button" class="btn btn-primary" onclick="profCloseConfirmModal()">Đóng</button></div>' +
        '</div>' +
      '</div>';
    render();
    return;
  }
  rec.count += 1;
  DB.parentOtpDailySend[u.id] = rec;
  saveDB(DB);

  // Vô hiệu mã cũ và sinh mã mới 6 chữ số (hiệu lực 5 phút, cooldown gửi lại 60s)
  p.otp = typeof genNumericOtp === "function" ? genNumericOtp() : "529418";
  p.otpExpiresAt = Date.now() + 5 * 60 * 1000;
  p.otpExpired = false;
  p.otpInput = "";
  p.otpError = "";
  p.otpFails = 0;
  p.resendWaitSec = 60;
  profStartTimers();
  profRenderOtpModal(u);
  if (isResend) toast("Đã vô hiệu mã cũ và gửi mã xác nhận mới tới email phụ huynh.");
}

function profRenderOtpModal(u) {
  var p = profEnsureState();
  var remMs = p.otpExpired ? 0 : Math.max(0, (p.otpExpiresAt || 0) - Date.now());
  var isExp = p.otpExpired || remMs <= 0;

  UI.modal =
    '<div class="modal-backdrop">' +
      '<div class="modal-box" style="max-width:440px;">' +
        '<div class="modal-head">' +
          '<div><h3>Nhập mã xác nhận phụ huynh</h3><div class="text-muted">Đã gửi tới ' + esc(maskEmail(u.parentEmail || "")) + '</div></div>' +
          '<button type="button" class="icon-btn" onclick="profCloseConfirmModal()" aria-label="Đóng">' + ic("x") + '</button>' +
        '</div>' +
        '<div class="fp-meta-bar">' +
          '<span>' + (isExp ? "Mã xác nhận đã hết hiệu lực" : "Thời gian hiệu lực mã") + '</span>' +
          '<span id="prof-otp-timer" class="fp-timer-pill ' + (isExp ? "expired" : "") + '">' + ic("clock", "ic-sm") + ' ' + (isExp ? "00:00" : profFormatCountdown(remMs)) + '</span>' +
        '</div>' +
        '<p class="text-muted mb-12">Phụ huynh <b>' + esc(u.parentName || "") + '</b> đã nhận email chứa mã 6 chữ số. Vui lòng nhập mã do phụ huynh cung cấp để mở quyền chỉnh sửa thông tin.</p>' +
        '<form onsubmit="profVerifyParentOtp(event)" novalidate autocomplete="off">' +
          '<label class="field-label" for="prof-otp" style="margin-top:0;">Mã xác nhận (6 chữ số)</label>' +
          '<input id="prof-otp" class="input ' + (p.otpError ? "is-error" : "") + '" maxlength="6" inputmode="numeric" style="font-family:var(--font-mono);letter-spacing:6px;font-weight:700;text-align:center;" placeholder="• • • • • •" value="' + esc(p.otpInput || "") + '" oninput="UI.prof.otpInput=this.value;UI.prof.otpError=\'\';clearFieldError(\'prof-otp\')">' +
          '<div id="prof-otp-err" class="field-error ' + (p.otpError ? "show" : "") + '">' + (p.otpError ? (ic("alert", "ic-sm") + '<span>' + esc(p.otpError) + '</span>') : '') + '</div>' +
          '<div class="flex justify-end items-center mt-12">' +
            '<button id="prof-resend-btn" type="button" class="btn-link" ' + (p.resendWaitSec > 0 ? "disabled" : "") + ' onclick="profSendParentOtp(true)">' + (p.resendWaitSec > 0 ? ("Gửi lại mã (" + p.resendWaitSec + "s)") : "Gửi lại mã") + '</button>' +
          '</div>' +
          '<div class="modal-foot mt-20">' +
            '<button type="button" class="btn btn-ghost" onclick="profCloseConfirmModal()">Hủy</button>' +
            '<button type="submit" class="btn btn-primary">Xác nhận ' + ic("arrowRight", "ic-sm") + '</button>' +
          '</div>' +
        '</form>' +
      '</div>' +
    '</div>';
  render();
}

function profVerifyParentOtp(e) {
  if (e) e.preventDefault();
  var u = currentUser();
  var p = profEnsureState();
  var val = (($("prof-otp") && $("prof-otp").value) || p.otpInput || "").trim();
  p.otpInput = val;

  if (!val) {
    p.otpError = "Trường này là bắt buộc";
    profRenderOtpModal(u);
    return;
  }

  // HĐ11-HĐ12: Kiểm tra hết hạn
  if (p.otpExpired || !p.otp || Date.now() > p.otpExpiresAt) {
    p.otpExpired = true;
    p.otp = "";
    p.resendWaitSec = 0;
    p.otpError = "Mã đã hết hạn, vui lòng bấm Gửi lại mã";
    profRenderOtpModal(u);
    return;
  }

  // HĐ11-HĐ12: Kiểm tra sai mã
  if (val !== p.otp) {
    p.otpFails = (p.otpFails || 0) + 1;
    if (p.otpFails >= 5) {
      p.otp = "";
      p.otpExpired = true;
      profStopTimer();
      DB.parentOtpLockedUntil[u.id] = Date.now() + 15 * 60 * 1000;
      saveDB(DB);
      UI.modal =
        '<div class="modal-backdrop" onclick="if(event.target===this)profCloseConfirmModal()">' +
          '<div class="popup-alert-box">' +
            '<button type="button" class="popup-close-x" onclick="profCloseConfirmModal()">' + ic("x") + '</button>' +
            '<div class="popup-icon-circle">' + ic("lock", "ic-lg") + '</div>' +
            '<h3>Vượt quá số lần nhập sai</h3>' +
            '<p>Bạn đã nhập sai mã xác nhận 5 lần liên tiếp. Mã hiện tại đã bị vô hiệu hóa và yêu cầu gửi mã bị tạm khóa trong 15 phút.</p>' +
            '<div class="popup-alert-actions"><button type="button" class="btn btn-primary" onclick="profCloseConfirmModal()">Đóng</button></div>' +
          '</div>' +
        '</div>';
      render();
      return;
    }
    p.otpError = "Mã không đúng";
    profRenderOtpModal(u);
    return;
  }

  // Đúng và còn thời hạn -> chuyển sang HĐ13
  profStopTimer();
  p.otp = "";
  p.otpError = "";
  p.parentVerified = true;
  UI.modal = null;
  profOpenEditScreen(u);
}

/* ==================== HĐ13 – HĐ18: Màn hình chỉnh sửa, Kiểm tra, Ghi Log & E09 ==================== */
function profOpenEditScreen(u) {
  var p = profEnsureState();
  p.mode = "edit";
  p.draft = {
    name: u.name || "",
    email: u.email || "",
    phone: u.phone || "",
    address: u.address || "",
    fieldErrors: {}
  };
  render();
}

function profCancelEdit() {
  var p = profEnsureState();
  p.mode = "view";
  p.parentVerified = false;
  p.draft = null;
  render();
}

function profDraftSet(field, val) {
  var p = profEnsureState();
  if (!p.draft) return;
  p.draft[field] = val;
  if (p.draft.fieldErrors) delete p.draft.fieldErrors[field];
  clearFieldError("prof-" + field);
}

function profSaveEdit(e) {
  if (e) e.preventDefault();
  var u = currentUser();
  var p = profEnsureState();
  if (!u || !p.draft) return;

  var name = (($("prof-name") && $("prof-name").value) != null ? $("prof-name").value : p.draft.name).trim();
  var email = (($("prof-email") && $("prof-email").value) != null ? $("prof-email").value : p.draft.email).trim();
  var phone = (($("prof-phone") && $("prof-phone").value) != null ? $("prof-phone").value : p.draft.phone).trim();
  var address = (($("prof-address") && $("prof-address").value) != null ? $("prof-address").value : p.draft.address).trim();
  p.draft = { name: name, email: email, phone: phone, address: address, fieldErrors: {} };

  // HĐ15-HĐ16: Kiểm tra dữ liệu nhập
  var fErr = {};
  if (!name) fErr.name = "Trường này là bắt buộc";
  if (!email) {
    fErr.email = "Trường này là bắt buộc";
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    fErr.email = "Định dạng email không hợp lệ";
  } else {
    var dup = (DB.users || []).find(function (x) {
      return x.id !== u.id && x.status !== "inactive" && x.status !== "deleted" && x.email && x.email.toLowerCase() === email.toLowerCase();
    });
    if (dup) fErr.email = "Email này đã tồn tại trên một tài khoản đang hoạt động khác";
  }
  if (!phone) {
    fErr.phone = "Trường này là bắt buộc";
  } else if (!/^(0|\+84)[0-9]{8,10}$/.test(phone.replace(/\s+/g, ""))) {
    fErr.phone = "Số điện thoại không đúng định dạng (VD: 0912345678)";
  }

  if (Object.keys(fErr).length > 0) {
    p.draft.fieldErrors = fErr;
    render();
    return;
  }

  // Kiểm tra xem có thay đổi gì không
  var changes = [];
  if (name !== (u.name || "")) changes.push({ field: "Họ và tên", oldVal: u.name || "—", newVal: name });
  if (email !== (u.email || "")) changes.push({ field: "Email", oldVal: u.email || "—", newVal: email });
  if (phone !== (u.phone || "")) changes.push({ field: "Số điện thoại", oldVal: u.phone || "—", newVal: phone });
  if (address !== (u.address || "")) changes.push({ field: "Địa chỉ", oldVal: u.address || "—", newVal: address });

  if (changes.length === 0) {
    p.mode = "view";
    p.draft = null;
    p.parentVerified = false;
    render();
    toast("Không có thông tin nào thay đổi.");
    return;
  }

  // HĐ17: Cập nhật thông tin mới & ghi nhật ký chỉnh sửa
  var oldEmail = u.email;
  var emailChanged = email.toLowerCase() !== (oldEmail || "").toLowerCase();
  var targetNotifyEmail = emailChanged ? oldEmail : email;
  var under16 = profIsUnder16(u);
  var nowTs = Date.now();

  u.name = name;
  u.email = email;
  u.phone = phone;
  u.address = address;

  var logEntry = {
    id: "PLOG-" + String((DB.profileAuditLogs || []).length + 1).padStart(3, "0"),
    userId: u.id,
    actorId: u.id,
    at: nowTs,
    parentConfirmed: !!(under16 && p.parentVerified),
    parentEmail: under16 ? (u.parentEmail || "") : "",
    notifiedEmail: targetNotifyEmail,
    changes: changes
  };
  DB.profileAuditLogs.unshift(logEntry);

  pushNotification(
    u.id,
    "Cập nhật thông tin tài khoản thành công",
    "Bạn vừa cập nhật " + changes.length + " thông tin tài khoản. Email thông báo đã được gửi tới " + targetNotifyEmail + (under16 && u.parentEmail ? (" và email phụ huynh " + u.parentEmail) : "") + ".",
    "info"
  );
  saveDB(DB);

  p.lastE09 = {
    user: { id: u.id, name: u.name },
    targetEmail: targetNotifyEmail,
    emailChanged: emailChanged,
    parentEmail: under16 ? (u.parentEmail || "") : "",
    parentConfirmed: !!(under16 && p.parentVerified),
    changes: changes,
    at: nowTs
  };
  p.mode = "view";
  p.draft = null;
  p.parentVerified = false;

  // HĐ18: Thông báo chỉnh sửa thành công
  profOpenSuccessModal(p.lastE09);
}

function profOpenSuccessModal(info) {
  var msg = "Thông tin tài khoản của bạn đã được cập nhật và lưu nhật ký thành công. Email thông báo đã được gửi tới " +
    (info.emailChanged ? ("email cũ (" + info.targetEmail + ") để đảm bảo bảo mật") : info.targetEmail) +
    (info.parentEmail ? (" và đồng gửi tới email phụ huynh (" + info.parentEmail + ")") : "") + ".";

  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="popup-alert-box">' +
        '<button type="button" class="popup-close-x" onclick="closeModal()" aria-label="Đóng">' + ic("x") + '</button>' +
        '<div class="popup-icon-circle ok">' + ic("check", "ic-lg") + '</div>' +
        '<h3>Chỉnh sửa thông tin thành công</h3>' +
        '<p>' + esc(msg) + '</p>' +
        '<div class="popup-alert-actions">' +
          '<button type="button" class="btn btn-primary" style="min-width:140px;" onclick="closeModal()">Hoàn tất</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  render();
}

/* ==================== Email Templates Modals (E08 & E09) ==================== */
function profOpenEmailE08Modal(u, code) {
  var otpVal = code || "529418";
  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="modal-box">' +
        '<div class="modal-head">' +
          '<div><h3>Email mã xác nhận chỉnh sửa cho phụ huynh (E08)</h3><div class="text-muted">Hộp thư đến của ' + esc(u.parentEmail || "phuhuynh@gmail.com") + '</div></div>' +
          '<button type="button" class="icon-btn" onclick="closeModal()">' + ic("x") + '</button>' +
        '</div>' +
        '<div class="fp-email-card">' +
          '<div class="fp-email-card-head"><b>SkillUp Academy</b><span class="fp-email-tag">Biểu mẫu E08</span></div>' +
          '<div class="fp-email-meta">' +
            '<div><span>Từ:</span> <b>no-reply@skillup.edu.vn</b></div>' +
            '<div><span>Đến:</span> <b>' + esc(u.parentName || "Phụ huynh") + ' &lt;' + esc(u.parentEmail || "") + '&gt;</b></div>' +
            '<div><span>Tiêu đề:</span> <b>[SkillUp Academy] Mã xác nhận chỉnh sửa thông tin tài khoản học viên ' + esc(u.name) + '</b></div>' +
          '</div>' +
          '<div class="fp-email-body">' +
            '<p style="margin:0 0 8px;">Kính gửi Quý phụ huynh <b>' + esc(u.parentName || "") + '</b>,</p>' +
            '<p style="margin:0;">Học viên <b>' + esc(u.name) + ' (' + esc(u.id) + ')</b> vừa gửi yêu cầu chỉnh sửa thông tin tài khoản trên hệ thống SkillUp Academy. Nếu Quý phụ huynh đồng ý, vui lòng cung cấp mã xác nhận dưới đây cho học viên:</p>' +
            '<div class="fp-email-code-box"><span>MÃ XÁC NHẬN CHỈNH SỬA (HIỆU LỰC 05 PHÚT)</span><strong>' + esc(otpVal) + '</strong></div>' +
            '<p style="margin:0;font-size:12px;color:#546a60;">Nếu Quý phụ huynh không đồng ý với yêu cầu này, vui lòng bỏ qua email và không cung cấp mã cho bất kỳ ai.</p>' +
          '</div>' +
        '</div>' +
        '<div class="modal-foot"><button type="button" class="btn btn-primary" onclick="closeModal()">Đóng</button></div>' +
      '</div>' +
    '</div>';
  render();
}

function profOpenEmailE09Modal(info) {
  var rows = (info.changes || []).map(function (c) {
    return '<li><b>' + esc(c.field) + ':</b> ' + esc(c.oldVal) + ' → <b>' + esc(c.newVal) + '</b></li>';
  }).join("");
  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="modal-box">' +
        '<div class="modal-head">' +
          '<div><h3>Email thông báo đã chỉnh sửa thông tin (E09)</h3><div class="text-muted">Hộp thư đến của ' + esc(info.targetEmail) + '</div></div>' +
          '<button type="button" class="icon-btn" onclick="closeModal()">' + ic("x") + '</button>' +
        '</div>' +
        '<div class="fp-email-card">' +
          '<div class="fp-email-card-head"><b>SkillUp Academy</b><span class="fp-email-tag">Biểu mẫu E09</span></div>' +
          '<div class="fp-email-meta">' +
            '<div><span>Từ:</span> <b>no-reply@skillup.edu.vn</b></div>' +
            '<div><span>Đến:</span> <b>' + esc(info.targetEmail) + (info.parentEmail ? (', ' + esc(info.parentEmail)) : '') + '</b></div>' +
            '<div><span>Tiêu đề:</span> <b>[SkillUp Academy] Thông báo cập nhật thông tin tài khoản ' + esc(info.user.id) + '</b></div>' +
          '</div>' +
          '<div class="fp-email-body">' +
            '<p style="margin:0 0 8px;">Xin chào <b>' + esc(info.user.name) + '</b>,</p>' +
            '<p style="margin:0 0 8px;">Tài khoản <b>' + esc(info.user.id) + '</b> vừa được cập nhật thông tin vào lúc <b>' + esc(formatDateTime(info.at)) + '</b>' + (info.parentConfirmed ? ' (đã có xác nhận bằng mã từ phụ huynh)' : '') + ':</p>' +
            '<ul style="margin:0 0 10px 18px;padding:0;line-height:1.65;">' + rows + '</ul>' +
            (info.emailChanged ? '<div class="alert alert-warn mb-8">' + ic("alert") + '<div>Do bạn vừa thay đổi địa chỉ email tài khoản, thông báo này được gửi tới <b>email cũ</b> để đảm bảo an toàn tài khoản.</div></div>' : '') +
            '<p style="margin:0;font-size:12px;color:#546a60;">Nếu bạn không thực hiện thay đổi này, vui lòng liên hệ ngay bộ phận Giáo vụ SkillUp Academy.</p>' +
          '</div>' +
        '</div>' +
        '<div class="modal-foot"><button type="button" class="btn btn-primary" onclick="closeModal()">Đóng</button></div>' +
      '</div>' +
    '</div>';
  render();
}

function profOpenEmailE09ParentModal(info) {
  var rows = (info.changes || []).map(function (c) {
    return '<li><b>' + esc(c.field) + ':</b> ' + esc(c.oldVal) + ' → <b>' + esc(c.newVal) + '</b></li>';
  }).join("");
  UI.modal =
    '<div class="modal-backdrop" onclick="if(event.target===this)closeModal()">' +
      '<div class="modal-box">' +
        '<div class="modal-head">' +
          '<div><h3>Email thông báo đã chỉnh sửa gửi phụ huynh (E09)</h3><div class="text-muted">Hộp thư đến của ' + esc(info.parentEmail) + '</div></div>' +
          '<button type="button" class="icon-btn" onclick="closeModal()">' + ic("x") + '</button>' +
        '</div>' +
        '<div class="fp-email-card">' +
          '<div class="fp-email-card-head"><b>SkillUp Academy</b><span class="fp-email-tag">Biểu mẫu E09 · Phụ huynh</span></div>' +
          '<div class="fp-email-meta">' +
            '<div><span>Từ:</span> <b>no-reply@skillup.edu.vn</b></div>' +
            '<div><span>Đến:</span> <b>' + esc(info.parentName || "Phụ huynh") + ' &lt;' + esc(info.parentEmail) + '&gt;</b></div>' +
            '<div><span>Tiêu đề:</span> <b>[SkillUp Academy] Thông báo học viên ' + esc(info.user.name) + ' đã cập nhật thông tin tài khoản</b></div>' +
          '</div>' +
          '<div class="fp-email-body">' +
            '<p style="margin:0 0 8px;">Kính gửi Quý phụ huynh <b>' + esc(info.parentName || "") + '</b>,</p>' +
            '<p style="margin:0 0 8px;">Học viên <b>' + esc(info.user.name) + ' (' + esc(info.user.id) + ')</b> vừa hoàn tất cập nhật thông tin tài khoản vào lúc <b>' + esc(formatDateTime(info.at)) + '</b> sau khi được Quý phụ huynh xác nhận bằng mã:</p>' +
            '<ul style="margin:0 0 10px 18px;padding:0;line-height:1.65;">' + rows + '</ul>' +
            '<p style="margin:0;font-size:12px;color:#546a60;">Nếu Quý phụ huynh phát hiện thay đổi bất thường, vui lòng liên hệ ngay bộ phận Giáo vụ SkillUp Academy để được hỗ trợ kịp thời.</p>' +
          '</div>' +
        '</div>' +
        '<div class="modal-foot"><button type="button" class="btn btn-primary" onclick="closeModal()">Đóng</button></div>' +
      '</div>' +
    '</div>';
  render();
}

/* ==================== Main Profile Hub Renderer (Replaces renderProfileView) ==================== */
function renderAccountProfileHub() {
  var u = currentUser();
  if (!u) return "";
  var p = profEnsureState();
  var under16 = profIsUnder16(u);
  var age = profCalcAge(u.dob);

  if (p.mode === "edit" && p.draft) {
    return profRenderEditMode(u, p, under16, age);
  }
  return profRenderViewMode(u, under16, age);
}

function profRenderViewMode(u, under16, age) {
  var myLogs = (DB.profileAuditLogs || []).filter(function (l) { return l.userId === u.id; });
  var coursesHtml = isStaffRole(u.role) && u.courses && u.courses.length
    ? '<div class="prof-info-item"><span>Khóa học phụ trách</span><div class="flex gap-6 wrap mt-8">' + u.courses.map(function (cn) { return '<span class="chip chip-ok">' + esc(cn) + '</span>'; }).join("") + '</div></div>'
    : '';

  var logsHtml = myLogs.length
    ? myLogs.map(function (l) {
        var actUser = getUser(l.actorId);
        var isAdminEdit = actUser && actUser.id !== u.id;
        return (
          '<div class="audit-item">' +
            '<div class="audit-head">' +
              '<div><b>' + esc(formatDateTime(l.at)) + '</b> · Người thực hiện: <b>' + esc(actUser ? actUser.name : l.actorId) + ' (' + esc(l.actorId) + ')</b></div>' +
              (isAdminEdit
                ? '<span class="chip chip-warn">' + esc(ROLE_SHORT[actUser.role] || "Quản trị") + ' cập nhật</span>'
                : l.parentConfirmed
                  ? '<span class="chip chip-ok">' + ic("shield", "ic-sm") + ' Phụ huynh đã xác nhận bằng mã</span>'
                  : '<span class="chip chip-neu">Tự xác nhận</span>') +
            '</div>' +
            '<div class="prof-log-changes">' +
              (l.changes || []).map(function (c) {
                return '<div><b>' + esc(c.field) + ':</b> <span class="text-muted">' + esc(c.oldVal) + '</span> ' + ic("arrowRight", "ic-sm") + ' <b>' + esc(c.newVal) + '</b></div>';
              }).join("") +
            '</div>' +
          '</div>'
        );
      }).join("")
    : '<div class="empty-state" style="padding:20px;">Chưa có lịch sử chỉnh sửa thông tin nào.</div>';

  return (
    '<div class="kicker">TÀI KHOẢN CÁ NHÂN</div>' +
    '<div class="page-header">' +
      '<div><h1>Thông tin tài khoản</h1><p>Xem thông tin hồ sơ hiện tại và lịch sử thay đổi tài khoản của bạn trên SkillUp Academy.</p></div>' +
      '<button type="button" class="btn btn-primary" onclick="profClickEdit()">' + ic("edit", "ic-sm") + ' Chỉnh sửa</button>' +
    '</div>' +
    '<div class="prof-grid">' +
      '<div class="card prof-summary-card">' +
        '<div class="prof-hero-strip"></div>' +
        '<div class="prof-summary-body">' +
          '<div class="prof-avatar-lg">' + esc(initials(u.name)) + '</div>' +
          '<h3 class="prof-name">' + esc(u.name) + '</h3>' +
          '<div class="text-muted">' + esc(u.id) + ' · ' + esc(ROLE_LABELS[u.role] || ROLE_SHORT[u.role]) + '</div>' +
          '<div class="flex justify-center gap-6 wrap mt-12">' +
            '<span class="chip chip-ok">● Đang hoạt động</span>' +
            (u.role === "hv" ? '<span class="chip ' + (under16 ? "chip-warn" : "chip-neu") + '">' + age + ' tuổi</span>' : '') +
          '</div>' +
          (under16
            ? '<div class="alert alert-warn mt-16" style="text-align:left;">' + ic("shield") + '<div>Tài khoản học viên dưới 16 tuổi cần xác nhận qua email phụ huynh trước khi chỉnh sửa thông tin.</div></div>'
            : '') +
        '</div>' +
      '</div>' +
      '<div class="card">' +
        '<div class="card-header"><h3 class="card-title">Thông tin hiện tại</h3></div>' +
        '<div class="prof-info-grid">' +
          '<div class="prof-info-item"><span>Mã tài khoản</span><b>' + esc(u.id) + '</b></div>' +
          '<div class="prof-info-item"><span>Họ và tên</span><b>' + esc(u.name) + '</b></div>' +
          '<div class="prof-info-item"><span>Email tài khoản</span><b>' + esc(u.email) + '</b></div>' +
          '<div class="prof-info-item"><span>Số điện thoại</span><b>' + esc(u.phone || "—") + '</b></div>' +
          '<div class="prof-info-item"><span>Ngày sinh</span><b>' + esc(profFormatDob(u.dob)) + (u.role === "hv" ? (' (' + age + ' tuổi)') : '') + '</b></div>' +
          '<div class="prof-info-item"><span>Địa chỉ liên hệ</span><b>' + esc(u.address || "—") + '</b></div>' +
          coursesHtml +
        '</div>' +
        (under16
          ? '<div class="prof-parent-box mt-16">' +
              '<div class="prof-parent-title">' + ic("users", "ic-sm") + ' <b>Thông tin phụ huynh bảo hộ</b></div>' +
              '<div class="prof-info-grid mt-8">' +
                '<div class="prof-info-item"><span>Họ tên phụ huynh</span><b>' + esc(u.parentName || "—") + '</b></div>' +
                '<div class="prof-info-item"><span>Email phụ huynh nhận mã xác nhận</span><b>' + esc(u.parentEmail || "—") + '</b></div>' +
              '</div>' +
            '</div>'
          : '') +
      '</div>' +
    '</div>' +
    '<div class="card mt-16">' +
      '<div class="card-header"><h3 class="card-title">Nhật ký chỉnh sửa thông tin (' + myLogs.length + ')</h3></div>' +
      '<div class="audit-list">' + logsHtml + '</div>' +
    '</div>'
  );
}

function profRenderEditMode(u, p, under16, age) {
  var d = p.draft;
  var fErr = d.fieldErrors || {};

  return (
    '<div class="mb-12"><button type="button" class="btn btn-ghost btn-sm" onclick="profCancelEdit()">' + ic("arrowLeft", "ic-sm") + ' Quay lại thông tin tài khoản</button></div>' +
    '<div class="kicker">CHỈNH SỬA THÔNG TIN TÀI KHOẢN</div>' +
    '<div class="page-header">' +
      '<div><h1>Chỉnh sửa thông tin</h1><p>Cập nhật thông tin cá nhân được phép thay đổi. Các trường định danh và ngày sinh được khóa để đảm bảo bảo mật.</p></div>' +
      (under16 && p.parentVerified ? '<span class="chip chip-ok">' + ic("shield", "ic-sm") + ' Phụ huynh đã xác nhận bằng mã</span>' : '') +
    '</div>' +
    '<form onsubmit="profSaveEdit(event)" novalidate autocomplete="off">' +
      '<div class="kn-workspace-grid">' +
        '<div class="card">' +
          '<div class="card-header"><h3 class="card-title">Thông tin được phép chỉnh sửa</h3></div>' +
          '<label class="field-label" for="prof-name" style="margin-top:0;">Họ và tên *</label>' +
          '<input id="prof-name" class="input ' + (fErr.name ? "is-error" : "") + '" value="' + esc(d.name) + '" placeholder="Nhập họ và tên" oninput="profDraftSet(\'name\',this.value)">' +
          '<div id="prof-name-err" class="field-error ' + (fErr.name ? "show" : "") + '">' + (fErr.name ? (ic("alert", "ic-sm") + '<span>' + esc(fErr.name) + '</span>') : '') + '</div>' +
          '<div class="form-row-2 mt-12">' +
            '<div>' +
              '<label class="field-label" for="prof-email" style="margin-top:0;">Email tài khoản *</label>' +
              '<input id="prof-email" class="input ' + (fErr.email ? "is-error" : "") + '" type="email" value="' + esc(d.email) + '" placeholder="VD: ten@student.skillup.edu.vn" oninput="profDraftSet(\'email\',this.value)">' +
              '<div id="prof-email-err" class="field-error ' + (fErr.email ? "show" : "") + '">' + (fErr.email ? (ic("alert", "ic-sm") + '<span>' + esc(fErr.email) + '</span>') : '') + '</div>' +
            '</div>' +
            '<div>' +
              '<label class="field-label" for="prof-phone" style="margin-top:0;">Số điện thoại *</label>' +
              '<input id="prof-phone" class="input ' + (fErr.phone ? "is-error" : "") + '" value="' + esc(d.phone) + '" placeholder="VD: 0389223355" oninput="profDraftSet(\'phone\',this.value)">' +
              '<div id="prof-phone-err" class="field-error ' + (fErr.phone ? "show" : "") + '">' + (fErr.phone ? (ic("alert", "ic-sm") + '<span>' + esc(fErr.phone) + '</span>') : '') + '</div>' +
            '</div>' +
          '</div>' +
          '<label class="field-label" for="prof-address">Địa chỉ liên hệ</label>' +
          '<input id="prof-address" class="input" value="' + esc(d.address) + '" placeholder="Nhập địa chỉ hiện tại..." oninput="profDraftSet(\'address\',this.value)">' +
          '<div class="flex justify-end gap-8 mt-20">' +
            '<button type="button" class="btn btn-ghost" onclick="profCancelEdit()">Hủy</button>' +
            '<button type="submit" class="btn btn-primary">' + ic("check", "ic-sm") + ' Lưu</button>' +
          '</div>' +
        '</div>' +
        '<div class="card">' +
          '<div class="card-header"><h3 class="card-title">Thông tin cố định (chỉ đọc)</h3><span class="chip chip-neu">' + ic("lock", "ic-sm") + ' Không thể tự sửa</span></div>' +
          '<div class="prof-readonly-list">' +
            '<div class="prof-ro-row"><span>Mã tài khoản</span><b>' + esc(u.id) + '</b></div>' +
            '<div class="prof-ro-row"><span>Vai trò</span><b>' + esc(ROLE_LABELS[u.role] || ROLE_SHORT[u.role]) + '</b></div>' +
            '<div class="prof-ro-row"><span>Trạng thái tài khoản</span><span class="chip chip-ok">Đang hoạt động</span></div>' +
            '<div class="prof-ro-row"><span>Ngày sinh</span><b>' + esc(profFormatDob(u.dob)) + (u.role === "hv" ? (' (' + age + ' tuổi)') : '') + '</b></div>' +
            (under16
              ? '<div class="prof-ro-row"><span>Họ tên phụ huynh</span><b>' + esc(u.parentName || "—") + '</b></div>' +
                '<div class="prof-ro-row"><span>Email phụ huynh</span><b>' + esc(u.parentEmail || "—") + '</b></div>'
              : '') +
          '</div>' +
          '<div class="alert alert-ok mt-16">' + ic("info") + '<div>' +
            (under16
              ? 'Nếu cần thay đổi ngày sinh hoặc email phụ huynh, vui lòng liên hệ bộ phận Giáo vụ để được hỗ trợ xác minh hồ sơ.'
              : 'Nếu cần thay đổi ngày sinh hoặc thông tin định danh, vui lòng liên hệ bộ phận Giáo vụ để được hỗ trợ xác minh hồ sơ.') +
          '</div></div>' +
        '</div>' +
      '</div>' +
    '</form>'
  );
}

/* ==================== Direct ?screen=acc_... Routes ==================== */
function profApplyScreenParam(sc) {
  if (sc === "acc_view_u16") {
    loginAs(getUser("HV002"));
    navigateTo("profile");
    return true;
  }
  if (sc === "acc_view_16plus") {
    loginAs(getUser("HV001"));
    navigateTo("profile");
    return true;
  }
  if (sc === "acc_parent_confirm") {
    loginAs(getUser("HV002"));
    navigateTo("profile");
    profClickEdit();
    return true;
  }
  if (sc === "acc_otp") {
    loginAs(getUser("HV002"));
    navigateTo("profile");
    profSendParentOtp(false);
    return true;
  }
  if (sc === "acc_otp_wrong") {
    loginAs(getUser("HV002"));
    navigateTo("profile");
    profSendParentOtp(false);
    UI.prof.otpInput = "111222";
    UI.prof.otpError = "Mã không đúng";
    profRenderOtpModal(getUser("HV002"));
    return true;
  }
  if (sc === "acc_otp_expired") {
    loginAs(getUser("HV002"));
    navigateTo("profile");
    profSendParentOtp(false);
    UI.prof.otpExpired = true;
    UI.prof.otp = "";
    UI.prof.resendWaitSec = 0;
    UI.prof.otpInput = "529418";
    UI.prof.otpError = "Mã đã hết hạn, vui lòng bấm Gửi lại mã";
    profStopTimer();
    profRenderOtpModal(getUser("HV002"));
    return true;
  }
  if (sc === "acc_email_e08") {
    var u2 = getUser("HV002");
    loginAs(u2);
    navigateTo("profile");
    profOpenEmailE08Modal(u2, "529418");
    return true;
  }
  if (sc === "acc_edit_u16") {
    var u16 = getUser("HV002");
    loginAs(u16);
    navigateTo("profile");
    UI.prof.parentVerified = true;
    profOpenEditScreen(u16);
    return true;
  }
  if (sc === "acc_edit_16plus") {
    var u18 = getUser("HV001");
    loginAs(u18);
    navigateTo("profile");
    profOpenEditScreen(u18);
    return true;
  }
  if (sc === "acc_edit_err") {
    var uErr = getUser("HV001");
    loginAs(uErr);
    navigateTo("profile");
    profOpenEditScreen(uErr);
    UI.prof.draft = {
      name: "",
      email: "chau.tb@student.skillup.edu.vn",
      phone: "12345",
      address: uErr.address,
      fieldErrors: {
        name: "Trường này là bắt buộc",
        email: "Email này đã tồn tại trên một tài khoản đang hoạt động khác",
        phone: "Số điện thoại không đúng định dạng (VD: 0912345678)"
      }
    };
    render();
    return true;
  }
  if (sc === "acc_success") {
    var uOk = getUser("HV002");
    loginAs(uOk);
    navigateTo("profile");
    profOpenSuccessModal({
      user: { id: uOk.id, name: uOk.name },
      targetEmail: "chau.tb@student.skillup.edu.vn",
      emailChanged: true,
      parentEmail: uOk.parentEmail,
      parentConfirmed: true,
      changes: [
        { field: "Email", oldVal: "chau.tb@student.skillup.edu.vn", newVal: "baochau.tran@gmail.com" },
        { field: "Số điện thoại", oldVal: "0389223355", newVal: "0389667788" }
      ],
      at: Date.now()
    });
    return true;
  }
  if (sc === "acc_email_e09") {
    var uM = getUser("HV002");
    loginAs(uM);
    navigateTo("profile");
    profOpenEmailE09Modal({
      user: { id: uM.id, name: uM.name },
      targetEmail: "chau.tb@student.skillup.edu.vn",
      emailChanged: true,
      parentEmail: uM.parentEmail,
      parentConfirmed: true,
      changes: [
        { field: "Email", oldVal: "chau.tb@student.skillup.edu.vn", newVal: "baochau.tran@gmail.com" },
        { field: "Số điện thoại", oldVal: "0389223355", newVal: "0389667788" }
      ],
      at: Date.now()
    });
    return true;
  }
  if (sc === "acc_email_e09_parent") {
    var uMp = getUser("HV002");
    loginAs(uMp);
    navigateTo("profile");
    profOpenEmailE09ParentModal({
      user: { id: uMp.id, name: uMp.name },
      parentName: uMp.parentName,
      parentEmail: uMp.parentEmail,
      changes: [
        { field: "Email", oldVal: "chau.tb@student.skillup.edu.vn", newVal: "baochau.tran@gmail.com" },
        { field: "Số điện thoại", oldVal: "0389223355", newVal: "0389667788" }
      ],
      at: Date.now()
    });
    return true;
  }
  return false;
}
