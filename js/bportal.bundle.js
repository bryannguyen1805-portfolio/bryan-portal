
/* === js/auth.js === */
// -------------------------------------------------------------
// MULTI-USER AUTHENTICATION (STRICT WHITELIST + PIN) & ADMIN PROVISIONING
// -------------------------------------------------------------

const AUTH_EMAIL_KEY = "bryan_portal_current_user_email";
const AUTH_NAME_KEY = "bryan_portal_current_user_name";
const AUTH_SESSION_TOKEN_KEY = "bryan_portal_session_token_v1";
const AUTH_SESSION_EXPIRES_KEY = "bryan_portal_session_expires_v1";
const AUTH_CAL_TOKEN_KEY = "bryan_portal_cal_token_v1";
const AUTH_DEMO_MODE_KEY = "bryan_portal_demo_mode_v1";
const AUTH_ROLE_KEY = "bryan_portal_current_user_role";
const AUTH_REMEMBER_KEY = "bryan_portal_remember_creds_v1";
const LOCAL_USERS_KEY = "bryan_portal_omni_users_v1";

function getLocalOmniUsers() {
  try {
    const saved = JSON.parse(localStorage.getItem(LOCAL_USERS_KEY) || "null");
    if (Array.isArray(saved) && saved.length > 0) return saved;
  } catch (e) {}
  return [];
}

function saveLocalOmniUsers(users) {
  const sanitized = (Array.isArray(users) ? users : []).map(u => {
    const copy = { ...u };
    delete copy.pin;
    return copy;
  });
  localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(sanitized));
}

function findLocalOmniUser(email) {
  const e = (email || "").trim().toLowerCase();
  return getLocalOmniUsers().find(u => u.email.toLowerCase() === e && u.active !== false && !u.deleted_at) || null;
}

function getCurrentUserEmail() {
  return (localStorage.getItem(AUTH_EMAIL_KEY) || "").trim().toLowerCase();
}

function getCurrentSessionToken() {
  return localStorage.getItem(AUTH_SESSION_TOKEN_KEY) || "";
}

function getCurrentCalendarToken() {
  return localStorage.getItem(AUTH_CAL_TOKEN_KEY) || "";
}

function isReadOnlyDemoMode() {
  return localStorage.getItem(AUTH_DEMO_MODE_KEY) === "1" || getCurrentUserEmail() === "demo@bryanportal.io.vn";
}

function getCurrentUserPin() {
  return "";
}

function handleSessionExpired_(msg) {
  localStorage.removeItem(AUTH_SESSION_TOKEN_KEY);
  localStorage.removeItem(AUTH_SESSION_EXPIRES_KEY);
  localStorage.removeItem(AUTH_CAL_TOKEN_KEY);
  localStorage.removeItem("bryan_portal_current_user_pin");
  if (typeof showToast === "function") {
    showToast(msg || "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.", true);
  }
  openAuthLoginModal();
}

function getCurrentUserRole() {
  return localStorage.getItem(AUTH_ROLE_KEY) || (findLocalOmniUser(getCurrentUserEmail())?.role || "USER");
}

function getCurrentUserName() {
  const saved = localStorage.getItem(AUTH_NAME_KEY);
  if (saved) return saved;
  const u = findLocalOmniUser(getCurrentUserEmail());
  return u ? u.name : "Nhân sự Omni";
}

function getUserInitials(name) {
  const parts = (name || "BN").trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  return (name || "BN").slice(0, 2).toUpperCase();
}

function applyAuthenticatedUserToUI() {
  const email = getCurrentUserEmail();
  const name = getCurrentUserName();
  const role = getCurrentUserRole();
  const nameEl = document.getElementById("sidebar-user-name");
  const emailEl = document.getElementById("sidebar-user-email");
  const avatarEl = document.getElementById("sidebar-user-avatar");
  const adminBtn = document.getElementById("btn-admin-users");

  if (nameEl) nameEl.textContent = name;
  if (emailEl) emailEl.textContent = email;
  if (avatarEl) avatarEl.textContent = getUserInitials(name);
  if (adminBtn) adminBtn.classList.toggle("hidden", role !== "ADMIN");
  if (typeof applyDemoModeUiBadges === "function") applyDemoModeUiBadges();
  if (typeof syncWelcomeAccountGreeting === "function") syncWelcomeAccountGreeting();
}

function loginAsDemoUserQuick() {
  // Chế độ Demo Read-Only tách biệt hoàn toàn, không dùng DEFAULT_OMNI_USERS hay chạm state/API thật
  localStorage.setItem(AUTH_DEMO_MODE_KEY, "1");
  localStorage.setItem(AUTH_EMAIL_KEY, "demo@bryanportal.io.vn");
  localStorage.setItem(AUTH_NAME_KEY, "Khách xem Demo (Read-Only)");
  localStorage.setItem(AUTH_ROLE_KEY, "DEMO_VIEWER");
  localStorage.removeItem(AUTH_SESSION_TOKEN_KEY);
  localStorage.removeItem(AUTH_SESSION_EXPIRES_KEY);
  localStorage.removeItem(AUTH_CAL_TOKEN_KEY);
  localStorage.removeItem("bryan_portal_current_user_pin");
  try {
    localStorage.setItem("bryan_portal_terms_consent_v1", JSON.stringify({
      acceptedAt: new Date().toISOString(),
      version: "1.0",
      email: "demo@bryanportal.io.vn"
    }));
  } catch (err) {}
  document.getElementById("auth-login-overlay")?.classList.add("hidden");
  applyAuthenticatedUserToUI();
  window.location.reload();
}

function openAuthLoginModal() {
  const overlay = document.getElementById("auth-login-overlay");
  if (!overlay) return;
  const inp = document.getElementById("auth-email-input");
  const pinInp = document.getElementById("auth-pin-input");
  const remCheck = document.getElementById("auth-remember-check");
  const termsCheck = document.getElementById("auth-terms-check");
  let savedCreds = null;
  try {
    savedCreds = JSON.parse(localStorage.getItem(AUTH_REMEMBER_KEY) || "null");
  } catch (e) {}
  if (termsCheck) {
    termsCheck.checked = Boolean(localStorage.getItem("bryan_portal_terms_consent_v1"));
  }

  if (inp) inp.value = (savedCreds && savedCreds.email) || (isReadOnlyDemoMode() ? "" : (localStorage.getItem(AUTH_EMAIL_KEY) || ""));
  if (pinInp) pinInp.value = "";
  if (remCheck) remCheck.checked = Boolean(savedCreds && savedCreds.email);
  overlay.classList.remove("hidden");
  if (typeof lucide !== "undefined") lucide.createIcons();
}

function toggleAuthPinVisibility() {
  const pinInp = document.getElementById("auth-pin-input");
  const icon = document.getElementById("auth-pin-eye-icon");
  if (!pinInp) return;
  const nextType = pinInp.type === "password" ? "text" : "password";
  pinInp.type = nextType;
  if (icon) {
    icon.setAttribute("data-lucide", nextType === "text" ? "eye-off" : "eye");
    if (typeof lucide !== "undefined") lucide.createIcons();
  }
}

function ensureForgotPinModal() {
  if (document.getElementById("modal-forgot-pin")) return;
  const div = document.createElement("div");
  div.id = "modal-forgot-pin";
  div.className = "hidden fixed inset-0 z-[10020] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4";
  div.innerHTML = `
    <div class="bg-white w-full max-w-sm rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
      <div class="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
        <div>
          <h3 class="text-sm font-black">Khôi Phục Mã PIN / Mật Khẩu</h3>
          <p class="text-[10px] text-slate-300">Nhận mã OTP 6 số qua Email công ty / cá nhân đã cấp quyền</p>
        </div>
        <button type="button" onclick="closeForgotPinModal()" class="text-slate-300 hover:text-white text-sm">✕</button>
      </div>
      <div class="p-5 space-y-3.5 text-xs">
        <div id="forgot-pin-alert" class="hidden p-2.5 rounded-xl text-[11px] font-semibold"></div>

        <form id="forgot-step-1-form" onsubmit="handleSendResetOtp(event)" class="space-y-3">
          <div>
            <label class="block font-bold text-slate-700 mb-1">Email tài khoản *</label>
            <input id="forgot-email-input" type="email" required placeholder="vd: user@company.com" class="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl outline-none focus:bg-white focus:border-teal-600" />
          </div>
          <div class="flex justify-end gap-2 pt-1">
            <button type="button" onclick="closeForgotPinModal()" class="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 rounded-xl font-bold text-slate-600">Hủy</button>
            <button id="forgot-send-otp-btn" type="submit" class="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-bold transition">Gửi mã OTP</button>
          </div>
        </form>

        <form id="forgot-step-2-form" onsubmit="handleConfirmResetPin(event)" class="hidden space-y-3">
          <div>
            <label class="block font-bold text-slate-700 mb-1">Mã OTP 6 số (trong Email) *</label>
            <input id="forgot-otp-input" type="text" inputmode="numeric" maxlength="6" required placeholder="Nhập 6 số OTP..." class="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl outline-none focus:bg-white focus:border-teal-600 font-mono tracking-widest text-center font-bold" />
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">Mã PIN mới (tối thiểu 4 ký tự) *</label>
            <input id="forgot-new-pin-input" type="password" minlength="4" required placeholder="Nhập Mã PIN mới..." class="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl outline-none focus:bg-white focus:border-teal-600" />
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">Nhập lại Mã PIN mới *</label>
            <input id="forgot-confirm-pin-input" type="password" minlength="4" required placeholder="Xác nhận Mã PIN mới..." class="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl outline-none focus:bg-white focus:border-teal-600" />
          </div>
          <div class="flex items-center justify-between gap-2 pt-1">
            <button type="button" onclick="showForgotStep(1)" class="text-[11px] font-bold text-slate-500 hover:text-teal-700">← Gửi lại OTP</button>
            <button id="forgot-confirm-btn" type="submit" class="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-bold transition">Đặt lại PIN</button>
          </div>
        </form>
      </div>
    </div>
  `;
  document.body.appendChild(div);
}

function showForgotAlert(msg, isError = false) {
  const box = document.getElementById("forgot-pin-alert");
  if (!box) return;
  if (!msg) {
    box.classList.add("hidden");
    return;
  }
  box.textContent = msg;
  box.className = isError
    ? "p-2.5 rounded-xl text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200"
    : "p-2.5 rounded-xl text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200";
  box.classList.remove("hidden");
}

function showForgotStep(step) {
  const s1 = document.getElementById("forgot-step-1-form");
  const s2 = document.getElementById("forgot-step-2-form");
  if (s1) s1.classList.toggle("hidden", step !== 1);
  if (s2) s2.classList.toggle("hidden", step !== 2);
}

function openForgotPinNote() {
  ensureForgotPinModal();
  const loginEmail = (document.getElementById("auth-email-input")?.value || "").trim().toLowerCase();
  const fEmail = document.getElementById("forgot-email-input");
  if (fEmail) fEmail.value = loginEmail;
  ["forgot-otp-input", "forgot-new-pin-input", "forgot-confirm-pin-input"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });
  showForgotAlert("");
  showForgotStep(1);
  document.getElementById("modal-forgot-pin")?.classList.remove("hidden");
}

function closeForgotPinModal() {
  document.getElementById("modal-forgot-pin")?.classList.add("hidden");
}

async function handleSendResetOtp(e) {
  e.preventDefault();
  const email = (document.getElementById("forgot-email-input")?.value || "").trim().toLowerCase();
  const btn = document.getElementById("forgot-send-otp-btn");
  const apiUrl = (typeof API_ENDPOINT !== "undefined" && API_ENDPOINT) ? API_ENDPOINT : (localStorage.getItem("bryan_portal_api") || "");
  if (!apiUrl) {
    showForgotAlert("Chưa kết nối Google Apps Script API. Vui lòng liên hệ Admin để cấp lại PIN.", true);
    return;
  }
  if (btn) { btn.disabled = true; btn.textContent = "Đang gửi OTP..."; }
  showForgotAlert("");
  try {
    const sep = apiUrl.includes("?") ? "&" : "?";
    const res = await fetch(`${apiUrl}${sep}action=sendResetOtp&user_email=${encodeURIComponent(email)}`);
    const data = await res.json();
    if (data && data.success) {
      showForgotAlert(data.message || `Đã gửi mã OTP tới ${email}.`, false);
      showForgotStep(2);
      setTimeout(() => document.getElementById("forgot-otp-input")?.focus(), 50);
    } else {
      showForgotAlert(data?.error || "Không thể gửi OTP. Vui lòng kiểm tra lại Email.", true);
    }
  } catch (err) {
    showForgotAlert("Lỗi kết nối máy chủ khi gửi OTP. Vui lòng thử lại sau.", true);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = "Gửi mã OTP"; }
  }
}

async function handleConfirmResetPin(e) {
  e.preventDefault();
  const email = (document.getElementById("forgot-email-input")?.value || "").trim().toLowerCase();
  const otp = (document.getElementById("forgot-otp-input")?.value || "").trim();
  const newPin = (document.getElementById("forgot-new-pin-input")?.value || "").trim();
  const confirmPin = (document.getElementById("forgot-confirm-pin-input")?.value || "").trim();
  const btn = document.getElementById("forgot-confirm-btn");

  if (newPin.length < 4) {
    showForgotAlert("Mã PIN mới phải có tối thiểu 4 ký tự.", true);
    return;
  }
  if (newPin !== confirmPin) {
    showForgotAlert("Mã PIN xác nhận không khớp.", true);
    return;
  }
  const apiUrl = (typeof API_ENDPOINT !== "undefined" && API_ENDPOINT) ? API_ENDPOINT : (localStorage.getItem("bryan_portal_api") || "");
  if (!apiUrl) {
    showForgotAlert("Chưa kết nối Google Apps Script API.", true);
    return;
  }
  if (btn) { btn.disabled = true; btn.textContent = "Đang xử lý..."; }
  showForgotAlert("");
  try {
    const sep = apiUrl.includes("?") ? "&" : "?";
    const res = await fetch(`${apiUrl}${sep}action=confirmResetPin&user_email=${encodeURIComponent(email)}&otp=${encodeURIComponent(otp)}&new_pin=${encodeURIComponent(newPin)}`);
    const data = await res.json();
    if (data && data.success) {
      const localUsers = getLocalOmniUsers();
      const idx = localUsers.findIndex(u => u.email.toLowerCase() === email);
      if (idx !== -1) {
        localUsers[idx].pin = newPin;
        saveLocalOmniUsers(localUsers);
      }
      const loginEmailEl = document.getElementById("auth-email-input");
      const loginPinEl = document.getElementById("auth-pin-input");
      if (loginEmailEl) loginEmailEl.value = email;
      if (loginPinEl) loginPinEl.value = newPin;
      closeForgotPinModal();
      if (typeof showToast === "function") showToast("✓ Đã đặt lại Mã PIN mới thành công! Bấm Đăng nhập để vào hệ thống.");
    } else {
      showForgotAlert(data?.error || "Mã OTP không hợp lệ hoặc đã hết hạn.", true);
    }
  } catch (err) {
    showForgotAlert("Lỗi kết nối máy chủ khi đặt lại PIN.", true);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = "Đặt lại PIN"; }
  }
}

function openBportalTermsModal() {
  let modal = document.getElementById("modal-bportal-terms");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "modal-bportal-terms";
    modal.style.zIndex = "10010";
    modal.className = "fixed inset-0 z-[10005] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4";
    modal.innerHTML = `
      <div class="bg-white w-full max-w-2xl rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col" style="max-height: 85vh;">
        <div class="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between shrink-0">
          <div>
            <h3 class="text-sm font-black">Điều Khoản &amp; Chính Sách Sử Dụng BPortal</h3>
            <p class="text-[11px] text-slate-300">Áp dụng theo Nghị định 13/2023/NĐ-CP, Luật An toàn thông tin mạng &amp; Luật Giao dịch điện tử</p>
          </div>
          <button type="button" aria-label="Đóng điều khoản sử dụng" onclick="document.getElementById('modal-bportal-terms').classList.add('hidden')" class="text-slate-300 hover:text-white text-sm p-1">✕</button>
        </div>
        <div id="bportal-terms-scroll-body" class="p-5 space-y-3 text-xs text-slate-600 leading-relaxed overflow-y-auto flex-1" style="overscroll-behavior: contain; -webkit-overflow-scrolling: touch;">
          <div>
            <p class="font-bold text-slate-900">1. Phạm vi áp dụng &amp; Chấp thuận điều khoản</p>
            <p class="mt-0.5">BPortal (Bryan Portal) là nền tảng điều phối công việc nội bộ, quản lý quy trình bán hàng B2B, quy trình triển khai đối tác, nhiệm vụ, lịch họp và dữ liệu chuỗi đối tác B2B. Bằng việc đăng nhập và sử dụng hệ thống (bao gồm tài khoản được Quản trị viên cấp quyền và tài khoản Demo dùng thử công khai <span class="font-semibold">demo@bryanportfolio.io.vn</span> / <span class="font-semibold">demo@bryanportal.io.vn</span>), Người dùng xác nhận đã đọc, hiểu và đồng ý tuân thủ toàn bộ Điều khoản &amp; Chính sách này.</p>
          </div>
          <div>
            <p class="font-bold text-slate-900">2. Tài khoản, Xác thực &amp; Trách nhiệm bảo mật</p>
            <ul class="list-disc pl-4 mt-0.5 space-y-1">
              <li>Hệ thống xác thực truy cập bằng <strong>Email kết hợp Mã PIN hoặc Mật khẩu</strong>. Người dùng tự chịu trách nhiệm bảo mật thông tin đăng nhập, không chia sẻ tài khoản ra bên ngoài và thông báo ngay cho Quản trị viên khi phát hiện dấu hiệu truy cập trái phép.</li>
              <li><strong>Đối với tài khoản Demo công khai:</strong> Chỉ phục vụ mục đích trải nghiệm tính năng. Người dùng không nhập dữ liệu doanh nghiệp thật, thông tin cá nhân nhạy cảm hoặc tài liệu mật vào môi trường Demo.</li>
            </ul>
          </div>
          <div>
            <p class="font-bold text-slate-900">3. Dữ liệu được thu thập &amp; xử lý</p>
            <p class="mt-0.5">Trong quá trình vận hành, BPortal chỉ thu thập và xử lý các nhóm dữ liệu phục vụ trực tiếp cho công việc B2B, bao gồm: (a) Thông tin tài khoản (Email đăng nhập, phân quyền truy cập); (b) Thông tin doanh nghiệp đối tác B2B (Tên pháp nhân, Mã số thuế, thông tin hợp đồng, tiến độ triển khai); (c) Thông tin đầu mối liên hệ (Họ tên, chức vụ, số điện thoại, email công việc); và (d) Dữ liệu vận hành (Biên bản họp, danh sách đầu việc, lịch hẹn, ghi chú phối hợp).</p>
          </div>
          <div>
            <p class="font-bold text-slate-900">4. Mục đích xử lý &amp; Nguyên tắc cô lập dữ liệu</p>
            <p class="mt-0.5">Dữ liệu chỉ được xử lý nhằm điều phối công việc, theo dõi cơ hội hợp tác, triển khai và chăm sóc đối tác B2B. Dữ liệu của từng tài khoản được cô lập riêng theo địa chỉ email trên hệ thống lưu trữ nội bộ và bộ nhớ trình duyệt trên thiết bị người dùng. Hệ thống không bán, trao đổi hoặc chia sẻ trái phép dữ liệu cho bên thứ ba.</p>
          </div>
          <div>
            <p class="font-bold text-slate-900">5. Quyền và Nghĩa vụ theo Nghị định 13/2023/NĐ-CP</p>
            <ul class="list-disc pl-4 mt-0.5 space-y-1">
              <li><strong>Quyền của Chủ thể dữ liệu:</strong> Người dùng và đầu mối liên hệ có quyền được biết, đồng ý, truy cập, chỉnh sửa hoặc yêu cầu xóa dữ liệu cá nhân của mình theo quy định của Nghị định 13/2023/NĐ-CP.</li>
              <li><strong>Nghĩa vụ của Người dùng:</strong> Đảm bảo tính chính xác của dữ liệu nhập lên; chỉ cập nhật thông tin cá nhân của đầu mối đối tác phục vụ giao dịch công việc hợp pháp; không sử dụng BPortal cho các hành vi vi phạm pháp luật về an toàn thông tin mạng.</li>
            </ul>
          </div>
          <div>
            <p class="font-bold text-slate-900">6. Lưu trữ, Xóa tài khoản &amp; Thanh lọc dữ liệu</p>
            <p class="mt-0.5">Dữ liệu được lưu trữ trong suốt thời gian tài khoản còn hoạt động. Khi tài khoản bị xóa, toàn bộ dữ liệu liên quan sẽ được <strong>lưu trữ tạm thời trong 07 (bảy) ngày</strong> để phục vụ đối soát hoặc khôi phục khi cần thiết, sau đó sẽ bị <strong>xóa vĩnh viễn</strong> khỏi hệ thống. Với dữ liệu lưu tạm trên thiết bị cá nhân, Người dùng có thể chủ động xóa bằng cách đăng xuất hoặc xóa dữ liệu trình duyệt.</p>
          </div>
          <div>
            <p class="font-bold text-slate-900">7. Quyền sở hữu trí tuệ &amp; Bảo mật thông tin nội bộ</p>
            <p class="mt-0.5">Toàn bộ giao diện, mã nguồn, quy trình triển khai, biểu mẫu và tài liệu nghiệp vụ trên BPortal thuộc quyền sở hữu của Bryan Group. Nghiêm cấm sao chép, trích xuất hàng loạt hoặc phát tán trái phép dữ liệu đối tác B2B ra ngoài phạm vi công việc được giao.</p>
          </div>
          <div>
            <p class="font-bold text-slate-900">8. Giới hạn trách nhiệm &amp; Cập nhật chính sách</p>
            <p class="mt-0.5">Người dùng tự chịu trách nhiệm về tính hợp pháp của nội dung do mình tạo lập và việc bảo vệ an toàn thiết bị cá nhân khi sử dụng. Khi có sự cố an toàn thông tin, Phòng Pháp chế và Bộ phận Kỹ thuật sẽ phối hợp xử lý, khắc phục và thông báo theo quy định pháp luật. Bryan Group có quyền cập nhật Điều khoản &amp; Chính sách này cho phù hợp với pháp luật và vận hành thực tế; phiên bản mới nhất được hiển thị công khai tại màn hình Đăng nhập của BPortal.</p>
          </div>
        </div>
        <div class="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end shrink-0">
          <button type="button" onclick="document.getElementById('modal-bportal-terms').classList.add('hidden')" class="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold">Đã hiểu</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  }
  modal.classList.remove("hidden");
}

async function handleAuthLoginSubmit(e) {
  e.preventDefault();
  const inp = document.getElementById("auth-email-input");
  const pinInp = document.getElementById("auth-pin-input");
  const termsCheck = document.getElementById("auth-terms-check");
  const errEl = document.getElementById("auth-error-msg");
  const email = (inp?.value || "").trim().toLowerCase();
  const pin = (pinInp?.value || "").trim();

  if (errEl) errEl.classList.add("hidden");

  if (termsCheck && !termsCheck.checked) {
    if (errEl) {
      errEl.textContent = "Vui lòng tick xác nhận đồng ý Điều khoản & Chính sách của BPortal trước khi đăng nhập.";
      errEl.classList.remove("hidden");
    }
    termsCheck.focus();
    return;
  }

  let authenticatedUser = null;
  let sessionToken = "";
  let sessionExpiresAt = 0;
  let calToken = "";

  // Xác thực trực tiếp qua POST tới Code.gs để nhận Sliding Session Token (không dùng fallback cục bộ hay GET user_pin)
  const apiUrl = (typeof API_ENDPOINT !== "undefined" && API_ENDPOINT) ? API_ENDPOINT : (localStorage.getItem("bryan_portal_api") || "");
  if (!apiUrl) {
    if (errEl) {
      errEl.textContent = "Chưa cấu hình API_ENDPOINT để xác thực tài khoản thật. Bạn có thể dùng chế độ Xem Demo (Read-Only).";
      errEl.classList.remove("hidden");
    }
    return;
  }

  try {
    const res = await fetch(apiUrl, {
      method: "POST",
      body: JSON.stringify({ action: "LOGIN", owner_email: email, owner_pin: pin })
    });
    const data = await res.json();
    if (data && data.success && data.user && data.session_token) {
      authenticatedUser = data.user;
      sessionToken = data.session_token;
      sessionExpiresAt = Number(data.expires_at || (Date.now() + 24 * 60 * 60 * 1000));
      calToken = data.cal_token || "";
      try {
        localStorage.setItem("bryan_portal_terms_consent_v1", JSON.stringify({
          acceptedAt: new Date().toISOString(),
          version: "1.0",
          email: authenticatedUser.email || email
        }));
      } catch (err) {}
    } else {
      if (errEl) {
        errEl.textContent = data?.error || "Sai Email hoặc Mã PIN, hoặc tài khoản chưa được cấp quyền.";
        errEl.classList.remove("hidden");
      }
      return;
    }
  } catch (err) {
    if (errEl) {
      errEl.textContent = "Không kết nối được máy chủ xác thực. Vui lòng kiểm tra mạng hoặc thử chế độ Xem Demo (Read-Only).";
      errEl.classList.remove("hidden");
    }
    return;
  }

  localStorage.removeItem(AUTH_DEMO_MODE_KEY);
  localStorage.removeItem("bryan_portal_current_user_pin");
  localStorage.setItem(AUTH_EMAIL_KEY, authenticatedUser.email.toLowerCase());
  localStorage.setItem(AUTH_NAME_KEY, authenticatedUser.name || "Nhân sự Omni");
  localStorage.setItem(AUTH_ROLE_KEY, authenticatedUser.role || "USER");
  localStorage.setItem(AUTH_SESSION_TOKEN_KEY, sessionToken);
  localStorage.setItem(AUTH_SESSION_EXPIRES_KEY, String(sessionExpiresAt));
  if (calToken) localStorage.setItem(AUTH_CAL_TOKEN_KEY, calToken);

  const remCheck = document.getElementById("auth-remember-check");
  if (remCheck && remCheck.checked) {
    localStorage.setItem(AUTH_REMEMBER_KEY, JSON.stringify({ email: authenticatedUser.email.toLowerCase() }));
  } else {
    localStorage.removeItem(AUTH_REMEMBER_KEY);
  }

  const localUsers = getLocalOmniUsers();
  const uIdx = localUsers.findIndex(u => u.email.toLowerCase() === authenticatedUser.email.toLowerCase());
  const syncedUser = {
    email: authenticatedUser.email.toLowerCase(),
    name: authenticatedUser.name || "Nhân sự Omni",
    role: authenticatedUser.role || "USER",
    active: true
  };
  if (uIdx !== -1) localUsers[uIdx] = { ...localUsers[uIdx], ...syncedUser };
  else localUsers.push(syncedUser);
  saveLocalOmniUsers(localUsers);

  document.getElementById("auth-login-overlay")?.classList.add("hidden");
  applyAuthenticatedUserToUI();
  window.location.reload();
}

async function logoutCurrentUser() {
  const email = getCurrentUserEmail();
  const token = getCurrentSessionToken();
  const isDemo = isReadOnlyDemoMode();
  if (!isDemo && typeof flushFullCloudSyncNow === "function") {
    await flushFullCloudSyncNow();
  }
  const apiUrl = (typeof API_ENDPOINT !== "undefined" && API_ENDPOINT) ? API_ENDPOINT : (localStorage.getItem("bryan_portal_api") || "");
  if (!isDemo && apiUrl && token) {
    fetch(apiUrl, {
      method: "POST",
      body: JSON.stringify({ action: "LOGOUT", owner_email: email, session_token: token })
    }).catch(() => {});
  }
  localStorage.removeItem(AUTH_DEMO_MODE_KEY);
  localStorage.removeItem(AUTH_EMAIL_KEY);
  localStorage.removeItem(AUTH_NAME_KEY);
  localStorage.removeItem(AUTH_SESSION_TOKEN_KEY);
  localStorage.removeItem(AUTH_SESSION_EXPIRES_KEY);
  localStorage.removeItem(AUTH_CAL_TOKEN_KEY);
  localStorage.removeItem("bryan_portal_current_user_pin");
  localStorage.removeItem(AUTH_ROLE_KEY);
  openAuthLoginModal();
}

// ---------------- ĐỔI MÃ PIN CÁ NHÂN ----------------
function ensureChangePinModal() {
  if (document.getElementById("modal-change-pin")) return;
  const div = document.createElement("div");
  div.id = "modal-change-pin";
  div.className = "hidden fixed inset-0 z-[10001] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4";
  div.innerHTML = `
    <div class="bg-white w-full max-w-sm rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
      <div class="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
        <h3 class="text-sm font-black">Đổi Mã PIN / Mật Khẩu</h3>
        <button onclick="document.getElementById('modal-change-pin').classList.add('hidden')" class="text-slate-300 hover:text-white text-sm">✕</button>
      </div>
      <form onsubmit="handleChangeOwnPin(event)" class="p-5 space-y-3 text-xs">
        <div>
          <label class="block font-bold text-slate-700 mb-1">Mã PIN hiện tại *</label>
          <input id="pin-old-input" type="password" required class="w-full p-2.5 border border-slate-300 rounded-xl outline-none" />
        </div>
        <div>
          <label class="block font-bold text-slate-700 mb-1">Mã PIN mới (tối thiểu 4 ký tự) *</label>
          <input id="pin-new-input" type="password" minlength="4" required class="w-full p-2.5 border border-slate-300 rounded-xl outline-none" />
        </div>
        <div>
          <label class="block font-bold text-slate-700 mb-1">Nhập lại Mã PIN mới *</label>
          <input id="pin-confirm-input" type="password" minlength="4" required class="w-full p-2.5 border border-slate-300 rounded-xl outline-none" />
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" onclick="document.getElementById('modal-change-pin').classList.add('hidden')" class="px-3.5 py-2 bg-slate-100 rounded-xl font-bold text-slate-600">Hủy</button>
          <button type="submit" class="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-bold">Cập nhật PIN</button>
        </div>
      </form>
    </div>
  `;
  document.body.appendChild(div);
}

function openChangePinModal() {
  ensureChangePinModal();
  document.getElementById("pin-old-input").value = "";
  document.getElementById("pin-new-input").value = "";
  document.getElementById("pin-confirm-input").value = "";
  document.getElementById("modal-change-pin").classList.remove("hidden");
}

function handleChangeOwnPin(e) {
  e.preventDefault();
  if (isReadOnlyDemoMode()) {
    showToast("Chế độ Demo chỉ xem (Read-Only): không hỗ trợ đổi Mã PIN.", true);
    return;
  }
  const oldPin = document.getElementById("pin-old-input").value.trim();
  const newPin = document.getElementById("pin-new-input").value.trim();
  const confirmPin = document.getElementById("pin-confirm-input").value.trim();
  const email = getCurrentUserEmail();

  if (!oldPin) {
    showToast("Vui lòng nhập Mã PIN hiện tại.", true);
    return;
  }
  if (newPin !== confirmPin) {
    showToast("Mã PIN nhập lại không khớp.", true);
    return;
  }

  if (typeof postDataToGoogleSheets === "function") {
    postDataToGoogleSheets({ action: "CHANGE_PIN", owner_email: email, old_pin: oldPin, new_pin: newPin });
  }

  document.getElementById("modal-change-pin").classList.add("hidden");
  showToast("Đã gửi yêu cầu cập nhật Mã PIN mới lên máy chủ!");
}

// ---------------- ADMIN CẤP & QUẢN LÝ TÀI KHOẢN (10 NHÂN SỰ) ----------------
function ensureAdminUsersModal() {
  if (document.getElementById("modal-admin-users")) return;
  const div = document.createElement("div");
  div.id = "modal-admin-users";
  div.className = "hidden fixed inset-0 z-[10001] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4";
  div.innerHTML = `
    <div class="bg-white w-full max-w-2xl rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
      <div class="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
        <div>
          <h3 class="text-sm font-black">Quản Lý & Cấp Tài Khoản Phòng Omni</h3>
          <p class="text-[11px] text-slate-300">Chỉ tài khoản được Admin cấp mới có quyền đăng nhập (người dùng tự đổi PIN sau khi vào)</p>
        </div>
        <button type="button" onclick="document.getElementById('modal-admin-users').classList.add('hidden')" class="text-slate-300 hover:text-white text-sm">✕</button>
      </div>
      <div class="p-5 space-y-4 overflow-y-auto text-xs">
        <form onsubmit="handleAdminProvisionUser(event)" class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
          <div class="sm:col-span-4 min-w-0">
            <label class="block text-[10px] font-bold text-slate-600 mb-1">Email nhân sự *</label>
            <input id="admin-add-email" type="email" required placeholder="nhanvien@company.com" class="w-full h-9 px-2.5 border border-slate-300 rounded-xl outline-none" />
          </div>
          <div class="sm:col-span-3 min-w-0">
            <label class="block text-[10px] font-bold text-slate-600 mb-1">Họ tên *</label>
            <input id="admin-add-name" type="text" required placeholder="VD: Minh Anh" class="w-full h-9 px-2.5 border border-slate-300 rounded-xl outline-none" />
          </div>
          <div class="sm:col-span-3 min-w-0">
            <label class="block text-[10px] font-bold text-slate-600 mb-1">Mã PIN khởi tạo</label>
            <input id="admin-add-pin" type="text" minlength="4" placeholder="Để trống = tự sinh 6 số" class="w-full h-9 px-2.5 border border-slate-300 rounded-xl font-mono outline-none" />
          </div>
          <div class="sm:col-span-2 min-w-0">
            <button type="submit" class="w-full h-9 inline-flex items-center justify-center bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-bold whitespace-nowrap">+ Cấp TK</button>
          </div>
        </form>
        <div id="admin-users-list" class="space-y-2"></div>
      </div>
    </div>
  `;
  document.body.appendChild(div);
}

function openAdminUsersModal() {
  if (getCurrentUserRole() !== "ADMIN") {
    showToast("Chỉ Admin mới có quyền cấp tài khoản.", true);
    return;
  }
  ensureAdminUsersModal();
  renderAdminUsersList();
  document.getElementById("modal-admin-users").classList.remove("hidden");

  // Đồng bộ danh sách User mới nhất từ Google Sheets qua POST Session Token
  if (typeof API_ENDPOINT !== "undefined" && API_ENDPOINT && getCurrentSessionToken()) {
    fetch(API_ENDPOINT, {
      method: "POST",
      body: JSON.stringify({
        action: "LIST_USERS",
        owner_email: getCurrentUserEmail(),
        session_token: getCurrentSessionToken()
      })
    })
      .then(r => r.json())
      .then(data => {
        if (data && data.status === 401) {
          handleSessionExpired_(data.error);
          return;
        }
        if (data && data.success && Array.isArray(data.users)) {
          saveLocalOmniUsers(data.users);
          renderAdminUsersList();
        }
      })
      .catch(() => {});
  }
}

function renderAdminUsersList() {
  const list = document.getElementById("admin-users-list");
  if (!list) return;
  const nowMs = Date.now();
  const allUsers = getLocalOmniUsers().filter(u => {
    if (u.deleted_at && u.purge_after && new Date(u.purge_after).getTime() <= nowMs) return false;
    return true;
  });
  const activeUsers = allUsers.filter(u => !u.deleted_at);
  const trashUsers = allUsers.filter(u => !!u.deleted_at);

  const activeHtml = activeUsers.map(u => `
    <div class="p-3 rounded-xl border border-slate-200 bg-white flex items-center justify-between gap-3">
      <div class="min-w-0">
        <div class="flex items-center gap-2">
          <span class="font-bold text-slate-900">${u.name}</span>
          <span class="text-[10px] font-bold px-2 py-0.5 rounded ${u.role === 'ADMIN' ? 'bg-amber-100 text-amber-800' : 'bg-teal-50 text-teal-800'}">${u.role}</span>
          ${u.active === false ? '<span class="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-100 text-rose-700">Đã khóa</span>' : ''}
        </div>
        <div class="text-[11px] text-slate-500 font-mono">${u.email} • PIN: ${u.pin}</div>
      </div>
      <div class="flex items-center gap-1.5 shrink-0">
        ${u.email !== getCurrentUserEmail() ? `
          <button onclick="adminSendHandoverEmail('${u.email}')" class="px-2.5 py-1 bg-teal-50 hover:bg-teal-100 text-teal-800 rounded-lg font-bold" title="Gửi lại Email bàn giao tài khoản">Gửi mail</button>
          <button onclick="adminToggleUserActive('${u.email}')" class="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded-lg font-bold text-slate-700">${u.active === false ? 'Mở khóa' : 'Khóa'}</button>
          <button onclick="adminRemoveUser('${u.email}')" class="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg font-bold" title="Đưa vào thùng rác 7 ngày trước khi xóa sạch dữ liệu">Xóa (7 ngày)</button>
        ` : '<span class="text-[10px] text-slate-400 font-semibold">Đang đăng nhập</span>'}
      </div>
    </div>
  `).join('');

  const trashHtml = trashUsers.length > 0 ? `
    <div class="pt-3 mt-3 border-t border-dashed border-rose-200 space-y-2">
      <div class="text-[11px] font-extrabold text-rose-700 uppercase tracking-wider">
        Thùng rác / Chờ xóa dữ liệu (${trashUsers.length}) — Tự động xóa sạch sau 7 ngày
      </div>
      ${trashUsers.map(u => {
        const daysLeft = Math.max(0, Math.ceil((new Date(u.purge_after).getTime() - nowMs) / 86400000));
        const purgeDateStr = u.purge_after ? new Date(u.purge_after).toLocaleDateString("vi-VN") : "";
        return `
          <div class="p-3 rounded-xl border border-rose-200 bg-rose-50/50 flex items-center justify-between gap-3">
            <div class="min-w-0">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="font-bold text-slate-800 line-through">${u.name}</span>
                <span class="text-[10px] font-extrabold px-2 py-0.5 rounded bg-rose-100 text-rose-700">Còn ${daysLeft} ngày (xóa ${purgeDateStr})</span>
              </div>
              <div class="text-[11px] text-slate-500 font-mono">${u.email}</div>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <button onclick="adminRestoreUser('${u.email}')" class="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold">Khôi phục</button>
              <button onclick="adminPurgeUserNow('${u.email}')" class="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold">Xóa ngay</button>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  ` : '';

  list.innerHTML = activeHtml + trashHtml;
}

function handleAdminProvisionUser(e) {
  e.preventDefault();
  const email = document.getElementById("admin-add-email").value.trim().toLowerCase();
  const name = document.getElementById("admin-add-name").value.trim();
  let pin = document.getElementById("admin-add-pin").value.trim();
  if (!email || !name) return;
  if (!pin) {
    pin = String(Math.floor(100000 + Math.random() * 900000));
  }

  const users = getLocalOmniUsers();
  const idx = users.findIndex(u => u.email.toLowerCase() === email);
  const newUser = { email, name, role: "USER", pin, active: true };
  if (idx !== -1) users[idx] = { ...users[idx], ...newUser };
  else users.push(newUser);
  saveLocalOmniUsers(users);

  if (typeof postDataToGoogleSheets === "function") {
    postDataToGoogleSheets({ action: "ADMIN_UPSERT_USER", target_user: newUser, send_welcome_email: true });
  }

  document.getElementById("admin-add-email").value = "";
  document.getElementById("admin-add-name").value = "";
  document.getElementById("admin-add-pin").value = "";
  renderAdminUsersList();
  showToast(`✓ Đã cấp tài khoản & gửi Email bàn giao tới ${email} (PIN: ${pin})!`);
}

function adminSendHandoverEmail(email) {
  if (typeof postDataToGoogleSheets === "function") {
    postDataToGoogleSheets({ action: "ADMIN_SEND_HANDOVER_EMAIL", target_email: email });
    showToast(`✓ Đang gửi Email bàn giao tài khoản tới ${email}...`);
  } else {
    showToast("Chưa kết nối Google Apps Script API.", true);
  }
}

function adminToggleUserActive(email) {
  const users = getLocalOmniUsers();
  const u = users.find(item => item.email.toLowerCase() === email.toLowerCase());
  if (!u) return;
  u.active = u.active === false;
  saveLocalOmniUsers(users);
  if (typeof postDataToGoogleSheets === "function") {
    postDataToGoogleSheets({ action: "ADMIN_UPSERT_USER", target_user: u });
  }
  renderAdminUsersList();
}

function adminRemoveUser(email) {
  const target = email.toLowerCase();
  const nowIso = new Date().toISOString();
  const purgeAfterIso = new Date(Date.now() + 7 * 86400000).toISOString();
  const users = getLocalOmniUsers().map(u => {
    if (u.email.toLowerCase() === target) {
      return { ...u, active: false, deleted_at: nowIso, purge_after: purgeAfterIso };
    }
    return u;
  });
  saveLocalOmniUsers(users);
  if (typeof postDataToGoogleSheets === "function") {
    postDataToGoogleSheets({ action: "ADMIN_DELETE_USER", target_email: target });
  }
  renderAdminUsersList();
  showToast(`Đã đưa ${target} vào chờ xóa (tự xóa toàn bộ dữ liệu sau 7 ngày nếu không khôi phục).`);
}

function adminRestoreUser(email) {
  const target = email.toLowerCase();
  const users = getLocalOmniUsers().map(u => {
    if (u.email.toLowerCase() === target) {
      const next = { ...u, active: true };
      delete next.deleted_at;
      delete next.purge_after;
      return next;
    }
    return u;
  });
  saveLocalOmniUsers(users);
  if (typeof postDataToGoogleSheets === "function") {
    postDataToGoogleSheets({ action: "ADMIN_RESTORE_USER", target_email: target });
  }
  renderAdminUsersList();
  showToast(`✓ Đã khôi phục tài khoản & toàn bộ dữ liệu cho ${target}!`);
}

function adminPurgeUserNow(email) {
  const target = email.toLowerCase();
  if (!confirm(`Xác nhận XÓA VĨNH VIỄN ngay lập tức tài khoản "${target}" và TOÀN BỘ dữ liệu liên quan (không thể khôi phục)?`)) {
    return;
  }
  const users = getLocalOmniUsers().filter(u => u.email.toLowerCase() !== target);
  saveLocalOmniUsers(users);
  // Dọn dữ liệu local của user đó trên trình duyệt hiện tại nếu có
  try {
    const safeKey = target.replace(/[^a-z0-9]/g, "_");
    ["bryan_portal_state_v2_" + safeKey, "bryan_portal_onboarding_v2_" + safeKey].forEach(k => localStorage.removeItem(k));
  } catch (e) {}

  if (typeof postDataToGoogleSheets === "function") {
    postDataToGoogleSheets({ action: "ADMIN_PURGE_USER", target_email: target });
  }
  renderAdminUsersList();
  showToast(`Đã xóa vĩnh viễn tài khoản và toàn bộ dữ liệu của ${target}.`);
}

window.addEventListener("DOMContentLoaded", () => {
  localStorage.removeItem("bryan_portal_current_user_pin");
  const existingEmail = localStorage.getItem(AUTH_EMAIL_KEY);
  const existingToken = localStorage.getItem(AUTH_SESSION_TOKEN_KEY);
  const expiresAt = Number(localStorage.getItem(AUTH_SESSION_EXPIRES_KEY) || 0);
  const inDemo = isReadOnlyDemoMode();

  if (inDemo) {
    applyAuthenticatedUserToUI();
    return;
  }

  if (!existingEmail || !existingToken || (expiresAt && Date.now() > expiresAt)) {
    if (existingToken && expiresAt && Date.now() > expiresAt) {
      localStorage.removeItem(AUTH_SESSION_TOKEN_KEY);
      localStorage.removeItem(AUTH_SESSION_EXPIRES_KEY);
    }
    openAuthLoginModal();
  } else {
    applyAuthenticatedUserToUI();
  }
});

;

/* === js/demo-data.js === */
// -------------------------------------------------------------
// COMPREHENSIVE READ-ONLY DEMO SANDBOX (isolated from real state)
// -------------------------------------------------------------
const DEMO_USER_EMAIL = "demo@bryanportal.io.vn";

function isDemoUser(email) {
  if (!email && typeof isReadOnlyDemoMode === "function" && isReadOnlyDemoMode()) return true;
  const target = (email || (typeof getCurrentUserEmail === "function" ? getCurrentUserEmail() : "") || "").trim().toLowerCase();
  return target === DEMO_USER_EMAIL;
}

function getDemoRelativeIsoDate(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function buildDemoStateSnapshot() {
  const today = getDemoRelativeIsoDate(0);
  const yesterday = getDemoRelativeIsoDate(-1);
  const tomorrow = getDemoRelativeIsoDate(1);
  const nextWeek = getDemoRelativeIsoDate(5);
  const expiry15Days = getDemoRelativeIsoDate(15);

  return {
    merchants: [
      {
        id: "demo-m-highlands",
        name: "Highlands Coffee (Demo)",
        brand_name: "HIGHLANDS",
        tax_code: "0303475933",
        alias: "@highlands",
        industry: "Chuỗi F&B Toàn Quốc (700+ Cửa Hàng)",
        expected_gmv: "~1.5 Tỷ VNĐ/tháng",
        avatar_letter: "H",
        color: "bg-red-700",
        contract_status: "Đã Ký Hợp Đồng Kinh Tế • Đang Triển Khai Delivery"
      },
      {
        id: "demo-m-katinat",
        name: "Katinat Saigon Kafe (Demo)",
        brand_name: "KATINAT",
        tax_code: "0316182934",
        alias: "@katinat",
        industry: "Chuỗi Trà & Cà Phê (80+ Cửa Hàng)",
        expected_gmv: "~850M VNĐ/tháng",
        avatar_letter: "K",
        color: "bg-teal-700",
        contract_expiry_date: expiry15Days,
        contract_status: "Đang Vận Hành • Sắp Hết Hạn HĐ"
      },
      {
        id: "demo-m-jtrue",
        name: "Trung Tâm Anh Ngữ JTRUE (Demo)",
        brand_name: "JTRUE",
        tax_code: "0317889900",
        alias: "@jtrue",
        industry: "Lĩnh vực giáo dục (Trung tâm Anh ngữ)",
        expected_gmv: "~420M VNĐ/tháng",
        avatar_letter: "J",
        color: "bg-indigo-700",
        contract_status: "Đã Hoàn Tất POS & Paylink • Đang Vận Hành"
      },
      {
        id: "demo-m-bepviet",
        name: "Nhà Hàng Bếp Việt (Demo)",
        brand_name: "BEPVIET",
        tax_code: "0315223344",
        alias: "@bepviet",
        industry: "Dịch vụ nhà hàng / Ăn uống (F&B)",
        expected_gmv: "~500M VNĐ/tháng",
        avatar_letter: "B",
        color: "bg-amber-700",
        contract_status: "Đang Triển Khai SmartPOS 12 Chi Nhánh"
      }
    ],
    folders: [
      { id: "demo-f-1", merchant_id: "demo-m-highlands", title: "Hợp đồng nguyên tắc & Phụ lục biểu phí", file_name: "HD_Highlands_2026.pdf", path: "https://drive.google.com/drive/folders/demo-highlands", action_label: "Mở tài liệu", badge: "Đã ký duyệt" },
      { id: "demo-f-2", merchant_id: "demo-m-katinat", title: "Hồ sơ gia hạn hợp đồng Katinat", file_name: "Phu_Luc_Gia_Han_Katinat.pdf", path: "https://drive.google.com/drive/folders/demo-katinat", action_label: "Mở tài liệu", badge: "Sắp gia hạn" },
      { id: "demo-f-3", merchant_id: "demo-m-jtrue", title: "Bộ hồ sơ pháp lý & GP Giáo dục JTRUE", file_name: "Ho_So_Phap_Ly_JTRUE.pdf", path: "https://drive.google.com/drive/folders/demo-jtrue", action_label: "Mở tài liệu", badge: "Đủ hồ sơ" }
    ],
    stakeholders: [
      { id: "demo-s-1", merchant_id: "demo-m-highlands", name: "Anh Tuấn", role: "Head of IT & Digital", phone: "0908123456", email: "tuan.it@highlands.demo", group: "Tech Chuỗi" },
      { id: "demo-s-2", merchant_id: "demo-m-katinat", name: "Chị Thảo", role: "Trưởng phòng Kế toán", phone: "0918223344", email: "thao.kt@katinat.demo", group: "Đại Diện Chuỗi" },
      { id: "demo-s-3", merchant_id: "demo-m-jtrue", name: "Chị Thương", role: "Giám đốc Vận hành", phone: "0909887766", email: "thuong@jtrue.demo", group: "Đại Diện Chuỗi" },
      { id: "demo-s-4", merchant_id: "demo-m-bepviet", name: "Anh Minh", role: "Quản lý Chuỗi", phone: "0933445566", email: "minh@bepviet.demo", group: "Đại Diện Chuỗi" }
    ],
    projects: [
      {
        id: "demo-p-1",
        merchant_id: "demo-m-highlands",
        title: "Recurring Tokenization & Trừ Tiền Tự Động App",
        stage: "UAT SIGN-OFF",
        due_date: tomorrow,
        progress: 75,
        milestone_name: "3. UAT Nghiệm Thu & Đối Soát T+1",
        gate_step: 3,
        is_blocked: true,
        blocker_reason: "Chưa mở Whitelist IP Callback Webhook dẫn tới chưa thể ký nghiệm thu UAT",
        blocker_owner: "Anh Tuấn (IT Chuỗi)"
      },
      {
        id: "demo-p-2",
        merchant_id: "demo-m-highlands",
        title: "Smart POS Tích Hợp VietQR Động Quầy Thu Ngân",
        stage: "STORE PILOT",
        due_date: nextWeek,
        progress: 60,
        milestone_name: "4. Thử nghiệm quầy mẫu & đào tạo thu ngân",
        gate_step: 4,
        is_blocked: false,
        blocker_reason: "",
        blocker_owner: ""
      },
      {
        id: "demo-p-3",
        merchant_id: "demo-m-katinat",
        title: "Vận Hành POS & Paylink Toàn Chuỗi (80+ Cửa Hàng)",
        stage: "GO-LIVE",
        due_date: today,
        progress: 100,
        milestone_name: "5. Go-Live Chuỗi & Khai Thác GMV",
        gate_step: 5,
        is_blocked: false,
        blocker_reason: "",
        blocker_owner: ""
      },
      {
        id: "demo-p-4",
        merchant_id: "demo-m-jtrue",
        title: "Triển Khai POS & Cổng Thanh Toán Học Phí Online",
        stage: "GO-LIVE",
        due_date: today,
        progress: 100,
        milestone_name: "5. Go-Live & Đối Soát Tự Động",
        gate_step: 5,
        is_blocked: false,
        blocker_reason: "",
        blocker_owner: ""
      },
      {
        id: "demo-p-5",
        merchant_id: "demo-m-bepviet",
        title: "Lắp Đặt 12 Máy SmartPOS & Trả Góp 0%",
        stage: "INTEGRATION",
        due_date: nextWeek,
        progress: 40,
        milestone_name: "2. Khảo sát quầy & Cấu hình thiết bị",
        gate_step: 2,
        is_blocked: false,
        blocker_reason: "",
        blocker_owner: ""
      }
    ],
    tasks: [
      {
        id: "demo-t-1",
        type: "TECHNICAL",
        project_id: "demo-p-1",
        title: "Nhắc IT Highlands mở Whitelist IP Callback UAT",
        pic: "Anh Tuấn (IT Chuỗi)",
        stage: "STAGE_TODO",
        priority: "KHẨN CẤP",
        due_date: yesterday,
        is_overdue: true,
        completed_at: ""
      },
      {
        id: "demo-t-2",
        type: "COMMERCIAL",
        project_id: "demo-p-3",
        title: "Gửi Phụ lục gia hạn hợp đồng cho Katinat trước 30 ngày",
        pic: "Chị Thảo (Katinat)",
        stage: "STAGE_DOING",
        priority: "CAO",
        due_date: today,
        is_overdue: false,
        completed_at: ""
      },
      {
        id: "demo-t-3",
        type: "COMMERCIAL",
        project_id: "demo-p-5",
        title: "Xin mã MCC chuẩn STB & gửi BM03 cấp máy cho Bếp Việt",
        pic: "Omni Demo",
        stage: "STAGE_TODO",
        priority: "CAO",
        due_date: tomorrow,
        is_overdue: false,
        completed_at: ""
      },
      {
        id: "demo-t-4",
        type: "COMMERCIAL",
        project_id: "demo-p-2",
        title: "Xác nhận lịch training thu ngân 5 cửa hàng Pilot Highlands",
        pic: "Omni Demo",
        stage: "STAGE_WAITING",
        priority: "TRUNG BÌNH",
        due_date: nextWeek,
        is_overdue: false,
        completed_at: ""
      },
      {
        id: "demo-t-5",
        type: "COMMERCIAL",
        project_id: "demo-p-4",
        title: "Bàn giao tài khoản Portal & hướng dẫn đổi PIN cho JTRUE",
        pic: "Chị Thương (JTRUE)",
        stage: "STAGE_DONE",
        priority: "TRUNG BÌNH",
        due_date: yesterday,
        is_overdue: false,
        completed_at: yesterday + "T10:00:00.000Z"
      }
    ],
    meetings: [
      {
        id: "demo-mt-1",
        date: today,
        time: "23:30 - 23:55",
        title: "Review UAT & Gỡ Blocker Whitelist IP Highlands",
        partner: "Highlands Coffee",
        attendees: "Omni Demo, Anh Tuấn (IT)"
      },
      {
        id: "demo-mt-2",
        date: tomorrow,
        time: "10:00 - 11:00",
        title: "Thẩm định hồ sơ & Chốt phí Paylink Apollo",
        partner: "Trung tâm Anh ngữ Apollo",
        attendees: "Omni Demo, Ms Linh (Apollo)"
      },
      {
        id: "demo-mt-3",
        date: nextWeek,
        time: "14:30 - 15:30",
        title: "Nghiệm thu Pilot 5 Showroom & Chuẩn bị Go-Live",
        partner: "Nhà hàng Bếp Việt",
        attendees: "Omni Demo, Anh Minh"
      }
    ]
  };
}

function buildDemoOnboardingList() {
  const gen = typeof generateSopTasks === "function" ? generateSopTasks : (() => []);
  return [
    {
      id: "demo-ob-apollo",
      merchant_name: "Công ty TNHH Giáo Dục Apollo (Demo)",
      brand_name: "APOLLO",
      tax_code: "0309887766",
      industry: "Lĩnh vực giáo dục (Trung tâm Anh ngữ, trường học, đào tạo)",
      contact_name: "chị Linh",
      channel: "POS_PAYLINK",
      vetting_status: "PENDING",
      vetting_done_ids: ["vet-invoice", "vet-dkkd", "vet-bank-pic", "vet-vneid-org"],
      total_steps: 18,
      tasks: gen("POS_PAYLINK", 0)
    },
    {
      id: "demo-ob-gs25",
      merchant_name: "GS25 Vietnam (Demo)",
      brand_name: "GS25",
      tax_code: "0314998877",
      industry: "Cửa hàng tiện lợi / Siêu thị mini",
      contact_name: "anh Hùng",
      channel: "POS_PAYLINK",
      vetting_status: "APPROVED",
      vetting_done_ids: [],
      total_steps: 18,
      tasks: gen("POS_PAYLINK", 6)
    },
    {
      id: "demo-ob-phuclong",
      merchant_name: "Phúc Long Heritage (Demo)",
      brand_name: "PHUCLONG",
      tax_code: "0316554433",
      industry: "Dịch vụ nhà hàng / Ăn uống (F&B)",
      contact_name: "chị Ngọc",
      channel: "POS",
      vetting_status: "APPROVED",
      vetting_done_ids: [],
      total_steps: 15,
      tasks: gen("POS", 15)
    }
  ];
}

function applyDemoModeUiBadges() {
  const inDemo = isDemoUser();
  const btn = document.getElementById("btn-reset-demo");
  if (btn) btn.classList.toggle("hidden", !inDemo);
  let banner = document.getElementById("demo-readonly-banner");
  if (inDemo && !banner) {
    banner = document.createElement("div");
    banner.id = "demo-readonly-banner";
    banner.className = "fixed bottom-3 left-1/2 -translate-x-1/2 z-[9990] px-3.5 py-1.5 rounded-full bg-amber-500/95 text-slate-950 text-[11px] font-extrabold shadow-lg flex items-center gap-2 backdrop-blur-sm border border-amber-300";
    banner.innerHTML = `<span>👁️ CHẾ ĐỘ DEMO (READ-ONLY) — Không ghi vào dữ liệu thật</span><button type="button" onclick="logoutCurrentUser()" class="px-2 py-0.5 rounded-full bg-slate-900 text-white text-[10px] hover:bg-slate-800">Đăng nhập thật</button>`;
    document.body.appendChild(banner);
  } else if (banner) {
    banner.classList.toggle("hidden", !inDemo);
  }
}

function resetDemoWorkspaceData() {
  if (!isDemoUser()) return;
  localStorage.removeItem("bryan_portal_demo_readonly_v1");
  if (typeof showToast === "function") showToast("✓ Đã khôi phục dữ liệu Demo Read-Only về trạng thái ban đầu!");
  setTimeout(() => window.location.reload(), 300);
}

;

/* === js/state-sync.js === */
// -------------------------------------------------------------
// 1. DATA STATE (MERCHANTS + SUB-PROJECTS + LOCAL FOLDERS + STAKEHOLDERS + TASKS)
// -------------------------------------------------------------
const DEFAULT_API_ENDPOINT = "https://script.google.com/macros/s/AKfycbzMPVdAPbLAXb39_JtY-ko_puNSIE3CTeb4fQVaiqQaa8-ZkXV6sjJFrysfkxQr_SchWQ/exec";
let API_ENDPOINT = localStorage.getItem("bryan_portal_api") || DEFAULT_API_ENDPOINT;

function isLocalPreviewEnv() {
  if (typeof window === "undefined" || !window.location) return false;
  const host = (window.location.hostname || "").toLowerCase();
  const proto = (window.location.protocol || "").toLowerCase();
  return (
    proto === "file:" ||
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "::1" ||
    host === "[::1]" ||
    host.endsWith(".local")
  );
}
const IS_LOCAL_PREVIEW = isLocalPreviewEnv();

let state = {
  merchants: [
    { 
      id: "m-highlands", 
      name: "Highlands Coffee", 
      alias: "@highlands", 
      industry: "Chuỗi F&B Toàn Quốc (700+ Cửa Hàng)", 
      expected_gmv: "~1.5 Tỷ VNĐ/tháng",
      avatar_letter: "H", 
      color: "bg-red-700",
      contract_status: "Đã Ký Hợp Đồng Kinh Tế • Đang Triển Khai Delivery"
    },
    { 
      id: "m-jdv", 
      name: "JDV Chuỗi Bán Lẻ", 
      alias: "@jdv", 
      industry: "Hệ thống Siêu Thị Bán Lẻ Tiêu Dùng", 
      expected_gmv: "~750M VNĐ/tháng",
      avatar_letter: "J", 
      color: "bg-blue-700",
      contract_status: "Đã Ký Phụ Lục 3 Bên • Đang Thử Nghiệm POS"
    },
    { 
      id: "m-vietthanh", 
      name: "Xe Điện Việt Thanh", 
      alias: "@vietthanh", 
      industry: "Chuỗi 35 Showroom Xe Điện Toàn Quốc", 
      expected_gmv: "~1.2 Tỷ VNĐ/tháng",
      avatar_letter: "V", 
      color: "bg-emerald-700",
      contract_status: "Đã Ký Hợp Đồng Trả Góp 0% • Chuẩn Bị Go-Live"
    }
  ],
  // Hồ sơ & Tài liệu số (Cloud Document Vault)
  folders: [
    { id: "f-hl-1", merchant_id: "m-highlands", title: "Hợp đồng nguyên tắc & Phụ lục biểu phí", file_name: "Hop_Dong_Nguyen_Tac_Highlands_2026.pdf", path: "https://drive.google.com/drive/folders/payoo-dms-highlands-contract", action_label: "Mở tài liệu", badge: "Đã ký duyệt" },
    { id: "f-hl-2", merchant_id: "m-highlands", title: "Bộ biểu mẫu khai báo đối tác", file_name: "BM01_BM01.01_Highlands_POS.xlsx", path: "https://drive.google.com/drive/folders/payoo-dms-highlands-bm01", action_label: "Tải file", badge: "Biểu mẫu" },
    { id: "f-hl-3", merchant_id: "m-highlands", title: "Tài liệu đặc tả kết nối & Sandbox", file_name: "API_Sandbox_PaymentLink_v2.pdf", path: "https://drive.google.com/drive/folders/payoo-dms-highlands-api", action_label: "Xem chi tiết", badge: "Kỹ thuật" },

    { id: "f-jdv-1", merchant_id: "m-jdv", title: "Hồ sơ triển khai 3 bên SmartPOS JDV", file_name: "Hop_Dong_3Ben_JDV_Pvcombank_2026.pdf", path: "https://drive.google.com/drive/folders/payoo-dms-jdv-contract", action_label: "Mở tài liệu", badge: "Đã ký duyệt" },
    { id: "f-vt-1", merchant_id: "m-vietthanh", title: "Hợp đồng trả góp 0% & Danh sách 35 Showroom", file_name: "Bo_Ho_So_TraGop_VietThanh_2026.pdf", path: "https://drive.google.com/drive/folders/payoo-dms-vietthanh", action_label: "Mở tài liệu", badge: "Đã ký duyệt" }
  ],
  stakeholders: [
    // Highlands
    { id: "s-hl-1", merchant_id: "m-highlands", name: "Anh Tuấn", role: "Head of IT & Digital", phone: "0908123456", email: "tuan.it@highlandscoffee.com.vn", group: "Tech Chuỗi" },
    { id: "s-hl-2", merchant_id: "m-highlands", name: "Chị Mai", role: "Acquiring Lead - VietinBank", phone: "0912334455", email: "mai.bank@vietinbank.vn", group: "Ngân Hàng" },
    { id: "s-hl-3", merchant_id: "m-highlands", name: "Bryan Nguyen", role: "Lead B2B PM Delivery", phone: "0934000111", email: "bryan.nguyen@hub.internal", group: "Nội Bộ Bryan" },
    
    // JDV
    { id: "s-jdv-1", merchant_id: "m-jdv", name: "Anh Khoa", role: "Lead Solution Arch JDV", phone: "0988776655", email: "khoa.arch@jdv.vn", group: "Tech Chuỗi" },
    { id: "s-jdv-2", merchant_id: "m-jdv", name: "Anh Tuấn Dũng", role: "Core Banking Lead - Pvcombank", phone: "0977221100", email: "dung.pvcom@pvcombank.com.vn", group: "Ngân Hàng" },
    { id: "s-jdv-3", merchant_id: "m-jdv", name: "Bryan Nguyen", role: "Lead B2B PM Delivery", phone: "0934000111", email: "bryan.nguyen@hub.internal", group: "Nội Bộ Bryan" },

    // Việt Thanh
    { id: "s-vt-1", merchant_id: "m-vietthanh", name: "Anh Thanh", role: "CEO & Founder Việt Thanh", phone: "0966554433", email: "thanh.ceo@xedienvietthanh.com", group: "Đại Diện Chuỗi" },
    { id: "s-vt-2", merchant_id: "m-vietthanh", name: "Chị Hạnh", role: "Phụ trách Trả góp 0% Đối tác", phone: "0944112233", email: "hanh.bank@partner.vn", group: "Ngân Hàng" },
    { id: "s-vt-3", merchant_id: "m-vietthanh", name: "Bryan Nguyen", role: "Lead B2B PM Delivery", phone: "0934000111", email: "bryan.nguyen@hub.internal", group: "Nội Bộ Bryan" }
  ],
  projects: [
    // Highlands (2 dự án)
    { 
      id: "p-hl-1", 
      merchant_id: "m-highlands", 
      title: "Recurring Tokenization & Trừ Tiền Tự Động App", 
      stage: "UAT SIGN-OFF", 
      due_date: "2026-11-28", 
      progress: 75, 
      milestone_name: "3. UAT Nghiệm Thu Lỗi Thẻ & Đối Soát T+1", 
      gate_step: 3,
      is_blocked: true, 
      blocker_reason: "Chưa mở Whitelist IP Callback Webhook dẫn tới chưa thể ký nghiệm thu UAT", 
      blocker_owner: "Anh Tuấn (IT Chuỗi)" 
    },
    { 
      id: "p-hl-2", 
      merchant_id: "m-highlands", 
      title: "Smart POS Tích Hợp VietQR Động Quầy Thu Ngân", 
      stage: "STORE PILOT", 
      due_date: "2026-12-15", 
      progress: 40, 
      milestone_name: "4. Thử nghiệm quầy mẫu & đào tạo thu ngân", 
      gate_step: 4,
      is_blocked: false, 
      blocker_reason: "", 
      blocker_owner: "" 
    },

    // JDV
    { 
      id: "p-jdv-1", 
      merchant_id: "m-jdv", 
      title: "Smart POS 3 Bên (Pvcombank - JDV - Payoo) Đồng Bộ ERP", 
      stage: "INTEGRATION", 
      due_date: "2026-12-10", 
      progress: 45, 
      milestone_name: "2. Khảo sát luồng hóa đơn ERP & Kế toán", 
      gate_step: 2,
      is_blocked: false, 
      blocker_reason: "", 
      blocker_owner: "" 
    },

    // Việt Thanh
    { 
      id: "p-vt-1", 
      merchant_id: "m-vietthanh", 
      title: "Cổng Thanh Toán & Trả Góp 0% 25 Ngân Hàng Tại 35 Showroom", 
      stage: "STORE PILOT", 
      due_date: "2026-12-05", 
      progress: 85, 
      milestone_name: "4. Pilot 5 Showroom Hà Nội & Nghiệm thu", 
      gate_step: 4,
      is_blocked: false, 
      blocker_reason: "", 
      blocker_owner: "" 
    }
  ],
  tasks: [
    { id: "t-1", type: "COMMERCIAL", project_id: "p-hl-1", title: "Rà soát biểu phí MDR & Phụ lục đối soát tự động T+1 với VietinBank", pic: "Bryan", stage: "STAGE_DOING", priority: "CAO", due_date: "2026-11-25", is_overdue: false },
    { id: "t-2", type: "TECH_DELIVERY", project_id: "p-hl-1", title: "Đôn đốc IT Highlands mở Whitelist IP Webhook để nghiệm thu UAT", pic: "Anh Tuấn", stage: "STAGE_TODO", priority: "KHẨN CẤP", due_date: "2026-11-20", is_overdue: true },
    { id: "t-3", type: "TECH_DELIVERY", project_id: "p-hl-2", title: "Kiểm tra 20 máy SmartPOS demo trước khi bàn giao cho cửa hàng mẫu", pic: "Bryan", stage: "STAGE_DOING", priority: "TRUNG BÌNH", due_date: "2026-11-30", is_overdue: false },
    { id: "t-4", type: "COMMERCIAL", project_id: "p-jdv-1", title: "Thống nhất quy trình đối soát hoàn tiền (Refund) giữa JDV và Pvcombank", pic: "Bryan", stage: "STAGE_TODO", priority: "CAO", due_date: "2026-12-02", is_overdue: false },
    { id: "t-5", type: "COMMERCIAL", project_id: "p-vt-1", title: "Ký biên bản nghiệm thu pilot đợt 1 tại 5 showroom với anh Thanh CEO", pic: "Bryan", stage: "STAGE_DONE", priority: "TRUNG BÌNH", due_date: "2026-11-18", is_overdue: false },
    { id: "t-6", type: "PERSONAL", project_id: "", title: "Cafe trưa trao đổi kế hoạch mở rộng chuỗi miền Nam với anh Khoa JDV", pic: "Bryan", stage: "STAGE_DONE", priority: "TRUNG BÌNH", due_date: "2026-11-20", is_overdue: false }
  ],
  meetings: [
    { id: "mt-1", time: "14:30 - 15:30", title: "Họp 3 bên: Nghiệm thu lỗi thẻ Ứng dụng", partner: "Highlands Coffee", attendees: "Bryan, Anh Tuấn (IT), Chị Mai (Ngân hàng)" },
    { id: "mt-2", time: "16:00 - 17:00", title: "Chốt điều khoản hợp đồng & Biểu phí máy quẹt thẻ", partner: "JDV Chuỗi Bán Lẻ", attendees: "Bryan, Anh Khoa, Pvcombank" }
  ]
};

const DEFAULT_SAMPLE_STATE_JSON = JSON.stringify(state);

function getUserStateStorageKey() {
  if (typeof isDemoUser === "function" && isDemoUser()) {
    return "bryan_portal_demo_readonly_v1";
  }
  const email = (typeof getCurrentUserEmail === "function" ? getCurrentUserEmail() : "") || "guest";
  return IS_LOCAL_PREVIEW
    ? `bryan_portal_preview_state_v2_${email}`
    : `bryan_portal_state_v2_${email}`;
}

function isBryanLegacyUser() {
  if (typeof isDemoUser === "function" && isDemoUser()) return false;
  return localStorage.getItem("bryan_portal_legacy_migration") === "1";
}

// Nạp state cô lập theo email người dùng (Demo Read-Only luôn khởi tạo từ snapshot mẫu tách biệt hoàn toàn)
const userStateKey = getUserStateStorageKey();
const isDemoStartup = typeof isDemoUser === "function" && isDemoUser();
const savedStateRaw = isDemoStartup ? null : (localStorage.getItem(userStateKey) || (!IS_LOCAL_PREVIEW && isBryanLegacyUser() ? localStorage.getItem("bryan_portal_state_v2") : null));
if (isDemoStartup && typeof buildDemoStateSnapshot === "function") {
  state = buildDemoStateSnapshot();
} else if (!savedStateRaw && !isBryanLegacyUser()) {
  // Nhân sự mới phòng Omni khởi đầu với workspace trống sạch sẽ
  state.merchants = [];
  state.folders = [];
  state.stakeholders = [];
  state.projects = [];
  state.tasks = [];
  state.meetings = [];
} else if (savedStateRaw) {
  try {
    const parsed = JSON.parse(savedStateRaw);
    if (parsed && Array.isArray(parsed.merchants)) {
      state = parsed;
      if (!Array.isArray(state.meetings)) {
        state.meetings = [
          { id: "mt-1", time: "14:30 - 15:30", title: "Họp 3 bên: Nghiệm thu lỗi thẻ Ứng dụng", partner: "Highlands Coffee", attendees: "Bryan, Anh Tuấn (IT), Chị Mai (Ngân hàng)" },
          { id: "mt-2", time: "16:00 - 17:00", title: "Chốt điều khoản hợp đồng & Biểu phí máy quẹt thẻ", partner: "JDV Chuỗi Bán Lẻ", attendees: "Bryan, Anh Khoa, Pvcombank" }
        ];
      }
      // Tự động chuyển đổi dữ liệu thư mục máy tính cũ (/Users/...) sang Hồ sơ tài liệu số
      if (Array.isArray(state.folders)) {
        let migrated = false;
        state.folders = state.folders.map((f, idx) => {
          if (f.path && f.path.startsWith("/Users/")) {
            migrated = true;
            const slug = (f.merchant_id || "partner").replace("m-", "");
            return {
              ...f,
              file_name: f.file_name || `Ho_So_${slug.toUpperCase()}_${idx + 1}.pdf`,
              path: `https://drive.google.com/drive/folders/payoo-dms-${slug}`,
              action_label: f.action_label || "Mở tài liệu",
              badge: f.badge || "Tài liệu số"
            };
          }
          return f;
        });
        if (migrated) localStorage.setItem(getUserStateStorageKey(), JSON.stringify(state));
      }
    }
  } catch (e) { console.warn("Lỗi đọc state localStorage:", e); }
}

let cloudSyncTimer = null;
let lastSyncedSnapshot = {};

function getCurrentCloudSlicesMap() {
  return {
    merchants: state.merchants || [],
    stakeholders: state.stakeholders || [],
    projects: state.projects || [],
    tasks: state.tasks || [],
    meetings: state.meetings || [],
    folders: state.folders || [],
    onboarding: typeof onboardingList !== "undefined" ? onboardingList : []
  };
}

function captureSyncedSnapshot(slicesMap) {
  const map = slicesMap || getCurrentCloudSlicesMap();
  Object.keys(map).forEach(k => {
    try { lastSyncedSnapshot[k] = JSON.stringify(map[k]); } catch (e) {}
  });
}

let hasCompletedInitialCloudSync = false;

async function flushFullCloudSyncNow() {
  if (IS_LOCAL_PREVIEW) return;
  if (!API_ENDPOINT || !hasCompletedInitialCloudSync || (typeof isDemoUser === "function" && isDemoUser())) return;
  const userEmail = typeof getCurrentUserEmail === "function" ? getCurrentUserEmail() : "";
  const sessionToken = typeof getCurrentSessionToken === "function" ? getCurrentSessionToken() : "";
  if (!userEmail || !sessionToken) return;
  clearTimeout(cloudSyncTimer);

  const slicesMap = getCurrentCloudSlicesMap();
  const payload = {
    action: "SYNC_FULL_STATE",
    owner_email: userEmail,
    session_token: sessionToken
  };
  const changedKeys = [];
  const nextSnapshots = {};

  Object.keys(slicesMap).forEach(k => {
    const serialized = JSON.stringify(slicesMap[k]);
    if (lastSyncedSnapshot[k] !== serialized) {
      payload[k] = slicesMap[k];
      changedKeys.push(k);
      nextSnapshots[k] = serialized;
    }
  });

  if (changedKeys.length === 0) return;

  try {
    const res = await fetch(API_ENDPOINT, {
      method: "POST",
      body: JSON.stringify(payload)
    });
    const data = await res.json().catch(() => null);
    if (data && data.status === 401 && typeof handleSessionExpired_ === "function") {
      handleSessionExpired_(data.error);
      return;
    }
    if (data && data.status === 403 && typeof showToast === "function") {
      showToast("Chưa lưu được lên Google Sheets (403 - hãy kiểm tra Code.gs đã Deploy bản mới chưa).", true);
      return;
    }
    if (!data || data.success !== false) {
      Object.assign(lastSyncedSnapshot, nextSnapshots);
    }
  } catch (e) {
    console.warn("Lỗi flushFullCloudSyncNow:", e);
  }
}

function scheduleFullCloudSync() {
  if (IS_LOCAL_PREVIEW || (typeof isDemoUser === "function" && isDemoUser())) return;
  if (!API_ENDPOINT || !hasCompletedInitialCloudSync) return;
  const userEmail = typeof getCurrentUserEmail === "function" ? getCurrentUserEmail() : "";
  const sessionToken = typeof getCurrentSessionToken === "function" ? getCurrentSessionToken() : "";
  if (!userEmail || !sessionToken) return;
  clearTimeout(cloudSyncTimer);
  cloudSyncTimer = setTimeout(() => {
    flushFullCloudSyncNow();
  }, 400);
}

function saveStateStorage() {
  if (typeof isDemoUser === "function" && isDemoUser()) {
    // Chế độ Demo Read-Only: không ghi vào state thật và không đẩy lên Cloud
    if (!window._demoReadOnlyToastShown && typeof showToast === "function") {
      window._demoReadOnlyToastShown = true;
      showToast("Chế độ Demo chỉ xem (Read-Only): thay đổi tạm thời không lưu vào dữ liệu thật.");
      setTimeout(() => { window._demoReadOnlyToastShown = false; }, 5000);
    }
    return;
  }
  localStorage.setItem(getUserStateStorageKey(), JSON.stringify(state));
  scheduleFullCloudSync();
}

let activeMerchantId = state.merchants[0]?.id || "m-highlands";
let activeSubTab = "OVERVIEW"; // OVERVIEW hoặc Project ID (ví dụ: 'p-hl-1')
let activeTaskView = "CARDS";
let activeTaskTypeFilter = "ALL";
let velocityChartInstance = null;
let statusChartInstance = null;


// -------------------------------------------------------------
// 9. CHARTS & KPIS
// -------------------------------------------------------------
function updateAllKpis() {
  const totalTasks = state.tasks.length;
  const doneTasks = state.tasks.filter(t => t.stage === 'STAGE_DONE').length;
  const pendingTasks = totalTasks - doneTasks;
  const overdueTasks = state.tasks.filter(t => t.is_overdue && t.stage !== 'STAGE_DONE').length;
  const taskPct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

  const activeProjs = state.projects.filter(p => !p.is_archived && p.progress < 100).length;
  const blockerCount = state.projects.filter(p => p.is_blocked).length;

  const obActive = onboardingList.filter(o => !o.graduated).length;
  const obGraduated = onboardingList.filter(o => o.graduated).length;

  // Update Radial Progress Ring
  const radialPctEl = document.getElementById("radial-percent");
  const radialSubEl = document.getElementById("radial-subtext");
  const radialCircle = document.getElementById("radial-progress-circle");
  if (radialPctEl) radialPctEl.textContent = taskPct + "%";
  if (radialSubEl) radialSubEl.textContent = `${doneTasks}/${totalTasks} việc hoàn tất`;
  if (radialCircle) {
    const circumference = 106.8;
    radialCircle.setAttribute("stroke-dashoffset", circumference - (taskPct / 100) * circumference);
  }

  // Clickable Summary Badges (Morning Focus style)
  const summaryEl = document.getElementById("banner-summary-text");
  if (summaryEl) {
    summaryEl.innerHTML = `
      <button onclick="switchDashboardMode('OPERATIONS'); navigateTo('PROJECTS')" class="px-3 py-1 rounded-full bg-white/15 hover:bg-white/25 text-white font-semibold transition cursor-pointer backdrop-blur-xs">
        🏪 ${state.merchants.length} chuỗi đối tác
      </button>
      <button onclick="switchDashboardMode('OPERATIONS'); navigateTo('ONBOARDING')" class="px-3 py-1 rounded-full bg-teal-400/20 hover:bg-teal-400/30 text-teal-100 font-semibold transition cursor-pointer backdrop-blur-xs">
        🚀 ${obActive} triển khai mới
      </button>
      <button onclick="switchDashboardMode('FOCUS'); document.getElementById('dash-blocker-section')?.scrollIntoView({behavior: 'smooth'})" class="px-3 py-1 rounded-full ${blockerCount > 0 ? 'bg-rose-500/35 text-rose-100 hover:bg-rose-500/45' : 'bg-emerald-400/20 text-emerald-100 hover:bg-emerald-400/30'} font-semibold transition cursor-pointer backdrop-blur-xs">
        ${blockerCount > 0 ? `⚠️ ${blockerCount} vướng mắc cần gỡ` : '✨ Mọi dự án thông suốt'}
      </button>
    `;
  }

  // 4 Strategic KPIs
  const elMerchants = document.getElementById("kpi-merchants");
  const elProjSub = document.getElementById("kpi-projects-sub");
  const elObActive = document.getElementById("kpi-onboarding-active");
  const elObSub = document.getElementById("kpi-onboarding-sub");
  const elBlocker = document.getElementById("kpi-blocker");
  const elBlockerSub = document.getElementById("kpi-blocker-sub");
  const elBlockerCard = document.getElementById("kpi-blocker-card");
  const elBlockerIconWrap = document.getElementById("kpi-blocker-icon-wrap");
  const elBlockerIcon = document.getElementById("kpi-blocker-icon");
  const elTasksPending = document.getElementById("kpi-tasks-pending");
  const elOverdueSub = document.getElementById("kpi-overdue-sub");

  if (elMerchants) elMerchants.textContent = state.merchants.length;
  if (elProjSub) elProjSub.textContent = `${activeProjs} dự án đang chạy`;
  if (elObActive) elObActive.textContent = obActive;
  if (elObSub) elObSub.textContent = `${obGraduated} chuỗi đã bàn giao`;
  if (elBlocker) {
    elBlocker.textContent = blockerCount;
    elBlocker.className = blockerCount > 0
      ? "text-2xl font-black text-rose-600 mt-0.5"
      : "text-2xl font-black text-emerald-700 mt-0.5";
  }
  if (elBlockerSub) {
    elBlockerSub.textContent = blockerCount > 0 ? "Cần can thiệp gỡ nghẽn ngay" : "Mọi dự án thông suốt";
    elBlockerSub.className = blockerCount > 0 ? "text-[11px] font-semibold text-rose-600 mt-0.5" : "text-[11px] font-semibold text-emerald-600 mt-0.5";
  }
  if (elBlockerCard) {
    elBlockerCard.className = blockerCount > 0
      ? "bg-white p-4 rounded-2xl border border-rose-300 hover:border-rose-400 cursor-pointer transition shadow-xs flex items-center justify-between"
      : "bg-white p-4 rounded-2xl border border-slate-200 hover:border-emerald-400 cursor-pointer transition shadow-xs flex items-center justify-between";
  }
  if (elBlockerIconWrap) {
    elBlockerIconWrap.className = blockerCount > 0
      ? "w-11 h-11 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center"
      : "w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center";
  }
  if (elBlockerIcon) {
    elBlockerIcon.setAttribute("data-lucide", blockerCount > 0 ? "alert-triangle" : "shield-check");
    lucide.createIcons();
  }
  if (elTasksPending) elTasksPending.textContent = pendingTasks;
  if (elOverdueSub) elOverdueSub.textContent = overdueTasks > 0 ? `${overdueTasks} việc trễ hạn` : "Không có việc quá hạn";

  // Sidebar badges
  const bMerchant = document.getElementById("badge-merchant-count");
  const bTask = document.getElementById("badge-task-count");
  if (bMerchant) bMerchant.textContent = state.merchants.length;
  if (bTask) bTask.textContent = pendingTasks;
  if (typeof updateNotificationDot === "function") updateNotificationDot();
}

function renderCharts() {
  if (document.documentElement.hasAttribute("data-needs-login")) return;
  if (typeof Chart === "undefined") {
    if (!document.querySelector('script[data-lazy-chart="1"]')) {
      const s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/chart.js";
      s.async = true;
      s.setAttribute("data-lazy-chart", "1");
      s.onload = () => renderCharts();
      document.head.appendChild(s);
    }
    return;
  }
  // Velocity
  const vCtx = document.getElementById('velocityChart')?.getContext('2d');
  if (vCtx) {
    if (velocityChartInstance) velocityChartInstance.destroy();
    velocityChartInstance = new Chart(vCtx, {
      type: 'line',
      data: {
        labels: ['T2 (16/11)', 'T3 (17/11)', 'T4 (18/11)', 'T5 (19/11)', 'T6 (20/11)', 'T7 (21/11)', 'CN (22/11)'],
        datasets: [
          {
            label: 'Mục Tiêu Đạt Được',
            data: [4, 6, 5, 8, 7, 9, 6],
            borderColor: '#0d9488',
            backgroundColor: 'rgba(13, 148, 136, 0.1)',
            borderWidth: 2.5,
            fill: true,
            tension: 0.35,
            pointBackgroundColor: '#0d9488'
          },
          {
            label: 'Blocker Phát Sinh',
            data: [1, 0, 1, 0, 1, 0, 1],
            borderColor: '#e11d48',
            borderWidth: 1.5,
            borderDash: [4, 4],
            fill: false,
            tension: 0.2,
            pointBackgroundColor: '#e11d48'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'top', labels: { boxWidth: 10, font: { size: 10, weight: 'bold' } } } },
        scales: {
          y: { beginAtZero: true, grid: { color: '#f1f5f9' }, ticks: { font: { size: 9 } } },
          x: { grid: { display: false }, ticks: { font: { size: 9 } } }
        }
      }
    });
  }

  // Status
  const sCtx = document.getElementById('statusChart')?.getContext('2d');
  if (sCtx) {
    if (statusChartInstance) statusChartInstance.destroy();
    statusChartInstance = new Chart(sCtx, {
      type: 'doughnut',
      data: {
        labels: ['Thương mại', 'Kỹ thuật', 'Vận hành', 'Cá nhân'],
        datasets: [{
          data: [40, 35, 15, 10],
          backgroundColor: ['#14b8a6', '#3b82f6', '#f59e0b', '#8b5cf6'],
          borderWidth: 0
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '72%',
        plugins: { legend: { display: false } }
      }
    });
  }
}

// -------------------------------------------------------------
// 10. GOOGLE APPS SCRIPT API ENGINE & SYNC
// -------------------------------------------------------------
function openApiConfigModal() {
  const input = document.getElementById("cfg-api-endpoint");
  if (input) input.value = API_ENDPOINT;
  document.getElementById("modal-api-config").classList.remove("hidden");
}

function closeApiConfigModal() {
  document.getElementById("modal-api-config").classList.add("hidden");
}

function saveApiConfig() {
  const input = document.getElementById("cfg-api-endpoint");
  API_ENDPOINT = input.value.trim();
  localStorage.setItem("bryan_portal_api", API_ENDPOINT);
  closeApiConfigModal();
  updateSyncStatusUI();
  if (API_ENDPOINT) {
    syncDataFromGoogleSheets();
  } else {
    showToast("Đã chuyển về chế độ Mock Data Offline.");
  }
}

function updateSyncStatusUI() {
  const previewBanner = document.getElementById("local-preview-banner");
  if (previewBanner) {
    previewBanner.classList.toggle("hidden", !IS_LOCAL_PREVIEW);
  }

  const btn = document.getElementById("topbar-cloud-btn");
  const dot = document.getElementById("topbar-cloud-dot");
  const text = document.getElementById("topbar-cloud-text");
  if (!btn || !text) return;

  if (IS_LOCAL_PREVIEW) {
    btn.className = "flex items-center space-x-1.5 px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 text-xs font-bold transition";
    if (dot) dot.className = "w-1.5 h-1.5 rounded-full bg-amber-500";
    text.textContent = "Xem trước (Local)";
    btn.title = "Bản Xem Trước Local — Chỉ đọc từ Sheet, mọi chỉnh sửa chỉ lưu trên máy";
  } else if (API_ENDPOINT) {
    btn.className = "flex items-center space-x-1.5 px-2.5 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-500 border border-slate-200/80 text-xs font-medium transition";
    if (dot) dot.className = "w-1.5 h-1.5 rounded-full bg-emerald-500";
    text.textContent = "Đã đồng bộ";
  } else {
    btn.className = "flex items-center space-x-1.5 px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 text-xs font-bold transition";
    if (dot) dot.className = "w-1.5 h-1.5 rounded-full bg-amber-500";
    text.textContent = "Chưa gắn Sheet";
  }
}

function renderAllSyncedViews() {
  updateAllKpis();
  if (typeof renderDashboardQuickTasks === "function") renderDashboardQuickTasks();
  if (typeof renderDashboardMeetings === "function") renderDashboardMeetings();
  if (typeof renderCalendarView === "function") renderCalendarView();
  if (typeof renderOnboardingView === "function") renderOnboardingView();
  if (typeof renderPipelineView === "function") renderPipelineView();
  if (typeof renderMerchantPillsBar === "function") renderMerchantPillsBar();
  if (typeof renderMerchantSubTabs === "function") renderMerchantSubTabs();
  if (typeof renderMerchantWorkspaceBody === "function") renderMerchantWorkspaceBody();
  if (typeof renderTasksMainView === "function") renderTasksMainView();
}

let isSyncingFromCloud = false;
let lastCloudPullAt = 0;

async function syncDataFromGoogleSheets(forcePreviewPull = false, silent = false) {
  if (typeof isDemoUser === "function" && isDemoUser()) return;
  if (IS_LOCAL_PREVIEW && !forcePreviewPull && localStorage.getItem(getUserStateStorageKey())) {
    // Giữ nguyên dữ liệu thử nghiệm đang test trên máy khi reload trang
    return;
  }
  if (silent && (isSyncingFromCloud || cloudSyncTimer !== null)) return;
  if (!API_ENDPOINT) {
    if (!silent) {
      showToast("Chưa cấu hình URL Google Apps Script. Vui lòng bấm Cài Đặt!");
      openApiConfigModal();
    }
    return;
  }

  isSyncingFromCloud = true;
  const syncIcon = document.getElementById("sync-icon");
  if (syncIcon && !silent) syncIcon.classList.add("animate-spin");

  try {
    const userEmail = typeof getCurrentUserEmail === "function" ? getCurrentUserEmail() : "";
    const sessionToken = typeof getCurrentSessionToken === "function" ? getCurrentSessionToken() : "";
    if (!userEmail || !sessionToken) return;
    const res = await fetch(API_ENDPOINT, {
      method: "POST",
      body: JSON.stringify({ action: "GET_DATA", owner_email: userEmail, session_token: sessionToken })
    });
    const data = await res.json();
    if (data && data.status === 401 && typeof handleSessionExpired_ === "function") {
      handleSessionExpired_(data.error);
      return;
    }
    if (data && data.status === 403) {
      showToast(data.error || "Tài khoản không có quyền truy cập.", true);
      return;
    }
    if (data && data.expires_at && typeof AUTH_SESSION_EXPIRES_KEY !== "undefined") {
      localStorage.setItem(AUTH_SESSION_EXPIRES_KEY, String(data.expires_at));
    }
    if (data && data.cal_token && typeof AUTH_CAL_TOKEN_KEY !== "undefined") {
      localStorage.setItem(AUTH_CAL_TOKEN_KEY, String(data.cal_token));
    }

    if (Array.isArray(data.merchants)) state.merchants = data.merchants;
    if (Array.isArray(data.stakeholders)) state.stakeholders = data.stakeholders;
    if (Array.isArray(data.projects)) state.projects = data.projects;
    if (Array.isArray(data.tasks)) state.tasks = data.tasks;
    if (Array.isArray(data.meetings)) state.meetings = data.meetings;
    if (Array.isArray(data.folders)) state.folders = data.folders;
    if (typeof restoreConfiguredLeadsSheetUrlFromState === "function") {
      restoreConfiguredLeadsSheetUrlFromState();
    }
    if (Array.isArray(data.onboarding) && typeof onboardingList !== "undefined") {
      onboardingList = data.onboarding;
      if (typeof saveOnboardingStorage === "function") saveOnboardingStorage(true);
    }
    if (Array.isArray(data.mcc_master) && typeof syncCustomMccFromCloud === "function") {
      syncCustomMccFromCloud(data.mcc_master);
    }
    if (data.app_launcher && typeof syncCompanyAppLauncherFromCloud === "function") {
      syncCompanyAppLauncherFromCloud(data.app_launcher);
    }
    localStorage.setItem(getUserStateStorageKey(), JSON.stringify(state));
    if (!IS_LOCAL_PREVIEW) {
      captureSyncedSnapshot();
      hasCompletedInitialCloudSync = true;
    }

    renderAllSyncedViews();
    lastCloudPullAt = Date.now();
    if (typeof syncPipelineDealsFromSheet === "function") {
      syncPipelineDealsFromSheet(true);
    }
    if (!silent) {
      showToast(
        IS_LOCAL_PREVIEW
          ? "✓ Đã tải bản sao mới nhất từ Google Sheets (Chế độ Chỉ Đọc Local)."
          : "✓ Đã đồng bộ dữ liệu mới nhất từ Google Sheets!"
      );
    }
  } catch (err) {
    console.warn("Lỗi fetch API:", err);
    if (!silent) showToast("Không thể kết nối Google Sheets, duy trì Offline Data.");
  } finally {
    isSyncingFromCloud = false;
    if (syncIcon) syncIcon.classList.remove("animate-spin");
  }
}

async function resetLocalPreviewData() {
  if (!IS_LOCAL_PREVIEW) return;
  localStorage.removeItem(getUserStateStorageKey());
  if (typeof getOnboardingStorageKey === "function") {
    localStorage.removeItem(getOnboardingStorageKey());
  }

  const isDemo = typeof isDemoUser === "function" && isDemoUser();
  if (isDemo && typeof buildDemoStateSnapshot === "function") {
    state = buildDemoStateSnapshot();
    if (typeof buildDemoOnboardingList === "function" && typeof onboardingList !== "undefined") {
      onboardingList = buildDemoOnboardingList();
    }
    renderAllSyncedViews();
    if (typeof syncPipelineDealsFromSheet === "function") {
      syncPipelineDealsFromSheet(true);
    }
    showToast("✓ Đã reset dữ liệu thử nghiệm về trạng thái ban đầu!");
    return;
  }

  if (API_ENDPOINT) {
    await syncDataFromGoogleSheets(true);
    return;
  }

  state = JSON.parse(DEFAULT_SAMPLE_STATE_JSON);
  renderAllSyncedViews();
  showToast("✓ Đã reset dữ liệu thử nghiệm về dữ liệu mẫu ban đầu!");
}

async function postDataToGoogleSheets(payload) {
  if (IS_LOCAL_PREVIEW || (typeof isDemoUser === "function" && isDemoUser())) return;
  if (!API_ENDPOINT) return;
  const userEmail = typeof getCurrentUserEmail === "function" ? getCurrentUserEmail() : "";
  const sessionToken = typeof getCurrentSessionToken === "function" ? getCurrentSessionToken() : "";
  if (!userEmail || !sessionToken) return;
  try {
    const res = await fetch(API_ENDPOINT, {
      method: "POST",
      body: JSON.stringify({ owner_email: userEmail, session_token: sessionToken, ...payload })
    });
    const data = await res.json().catch(() => null);
    if (data && data.status === 401 && typeof handleSessionExpired_ === "function") {
      handleSessionExpired_(data.error);
      return;
    }
    if (data && data.session_token && typeof AUTH_SESSION_TOKEN_KEY !== "undefined") {
      localStorage.setItem(AUTH_SESSION_TOKEN_KEY, String(data.session_token));
    }
    if (data && data.expires_at && typeof AUTH_SESSION_EXPIRES_KEY !== "undefined") {
      localStorage.setItem(AUTH_SESSION_EXPIRES_KEY, String(data.expires_at));
    }
    if (data && data.status === 403 && typeof showToast === "function") {
      showToast(data.error || "Không có quyền ghi dữ liệu lên Google Sheets (403).", true);
      return;
    }
    setTimeout(syncDataFromGoogleSheets, 800);
  } catch (err) {
    console.error("Lỗi POST API:", err);
  }
}

// Tự động đồng bộ ngầm khi chuyển lại tab/app hoặc đang mở màn hình (3-4 giây cho Phễu, 8 giây cho các tab khác)
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && !IS_LOCAL_PREVIEW && Date.now() - lastCloudPullAt > 1500) {
    syncDataFromGoogleSheets(false, true);
  }
});

window.addEventListener("focus", () => {
  if (!IS_LOCAL_PREVIEW && Date.now() - lastCloudPullAt > 2000) {
    syncDataFromGoogleSheets(false, true);
  }
});

setInterval(() => {
  if (document.hidden || IS_LOCAL_PREVIEW) return;
  const pipelineView = document.getElementById("view-PIPELINE");
  const isPipelineActive = pipelineView && !pipelineView.classList.contains("hidden");
  if (isPipelineActive && typeof syncPipelineDealsFromSheet === "function") {
    if (Date.now() - lastCloudPullAt > 11500) {
      lastCloudPullAt = Date.now();
      syncPipelineDealsFromSheet(true);
    }
    return;
  }
  if (Date.now() - lastCloudPullAt > 19500) {
    syncDataFromGoogleSheets(false, true);
  }
}, 12000);



;

/* === js/tax-lookup.js === */
// ============================================================================
// SHARED VIETQR / GDT TAX CODE (MST) LOOKUP MODULE
// ============================================================================
(function () {
  const MST_CACHE_KEY = "bportal_mst_cache_v1";
  const MST_TIMEOUT_MS = 8000;
  const _mstMemCache = Object.create(null);

  function escapeTaxHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function readSessionCache() {
    try {
      const raw = sessionStorage.getItem(MST_CACHE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function writeSessionCache(key, value) {
    try {
      const map = readSessionCache();
      map[key] = value;
      sessionStorage.setItem(MST_CACHE_KEY, JSON.stringify(map));
    } catch (_) {
      // Ignore quota / private mode errors
    }
  }

  function normalizeTaxCode(raw) {
    const cleaned = String(raw || "")
      .trim()
      .replace(/[–—]/g, "-")
      .replace(/\s+/g, "");
    if (!cleaned) return "";
    if (/^\d{10}$/.test(cleaned)) return cleaned;
    if (/^\d{10}-\d{3}$/.test(cleaned)) return cleaned;
    if (/^\d{13}$/.test(cleaned)) return cleaned.slice(0, 10) + "-" + cleaned.slice(10);
    return "";
  }

  function isTaxCodeLikeInput(raw) {
    const stripped = String(raw || "")
      .trim()
      .replace(/^(tra\s*cứu\s*mst|tra\s*mst|mst)\s*[:\-]?\s*/i, "");
    return normalizeTaxCode(stripped);
  }

  function classifyTaxStatus(statusStr) {
    const st = String(statusStr || "").trim().toLowerCase();
    if (!st) return true;
    if (/(ngừng|chấm dứt|đóng|tạm nghỉ|giải thể|thu hồi)/.test(st)) return false;
    if (st.includes("đang hoạt động")) return true;
    return true;
  }

  async function lookupBusinessByTaxCode(rawMst) {
    const cleanMst = normalizeTaxCode(rawMst);
    if (!cleanMst) {
      throw new Error("MST không hợp lệ (cần 10 chữ số hoặc định dạng 10 số - 3 số).");
    }

    if (_mstMemCache[cleanMst]) {
      return _mstMemCache[cleanMst];
    }
    const sess = readSessionCache();
    if (sess[cleanMst] && sess[cleanMst].tax_code) {
      _mstMemCache[cleanMst] = sess[cleanMst];
      return sess[cleanMst];
    }

    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), MST_TIMEOUT_MS) : null;

    let res;
    try {
      res = await fetch(`https://api.vietqr.io/v2/business/${encodeURIComponent(cleanMst)}`, {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: controller ? controller.signal : undefined
      });
    } catch (err) {
      if (timer) clearTimeout(timer);
      if (err && err.name === "AbortError") {
        throw new Error("Quá thời gian tra cứu (8 giây). Vui lòng thử lại.");
      }
      throw new Error("Không thể kết nối máy chủ tra cứu MST. Vui lòng kiểm tra kết nối mạng.");
    }
    if (timer) clearTimeout(timer);

    if (res.status === 429) {
      throw new Error("Tra cứu hơi nhanh (giới hạn tốc độ API). Vui lòng thử lại sau vài giây.");
    }

    let json = null;
    try {
      json = await res.json();
    } catch (_) {
      throw new Error("Phản hồi từ máy chủ tra cứu MST không hợp lệ. Vui lòng thử lại.");
    }

    if (!res.ok) {
      const desc = String(json?.desc || "").toLowerCase();
      if (desc.includes("rate") || desc.includes("limit") || desc.includes("too many")) {
        throw new Error("Tra cứu hơi nhanh (giới hạn tốc độ API). Vui lòng thử lại sau vài giây.");
      }
      throw new Error(`Không tìm thấy doanh nghiệp với MST ${cleanMst}.`);
    }

    if (!json || json.code !== "00" || !json.data) {
      const desc = String(json?.desc || "").toLowerCase();
      if (desc.includes("rate") || desc.includes("limit") || desc.includes("too many")) {
        throw new Error("Tra cứu hơi nhanh (giới hạn tốc độ API). Vui lòng thử lại sau vài giây.");
      }
      throw new Error(`Không tìm thấy doanh nghiệp với MST ${cleanMst}.`);
    }

    const d = json.data;
    const statusText = String(d.status || "").trim();
    const result = {
      tax_code: String(d.id || cleanMst).trim(),
      legal_name: String(d.name || "").trim(),
      short_name: String(d.shortName || "").trim(),
      international_name: String(d.internationalName || "").trim(),
      address: String(d.address || "").trim(),
      status: statusText || "Đang hoạt động",
      isActive: classifyTaxStatus(statusText)
    };

    _mstMemCache[cleanMst] = result;
    writeSessionCache(cleanMst, result);
    return result;
  }

  function copyTaxLookupAddress(encodedAddr) {
    const addr = decodeURIComponent(encodedAddr || "");
    if (!addr) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(addr).then(() => {
        if (typeof showToast === "function") showToast("✓ Đã copy địa chỉ trụ sở!");
      }).catch(() => {});
    }
  }

  function renderTaxLookupStatusBanner(containerId, result, errorMsg) {
    const el = document.getElementById(containerId);
    if (!el) return;

    if (errorMsg) {
      el.className = "px-2.5 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold flex items-center gap-1.5";
      el.innerHTML = `<span class="w-2 h-2 rounded-full bg-rose-500 shrink-0"></span><span class="min-w-0 break-words">${escapeTaxHtml(errorMsg)}</span>`;
      return;
    }

    if (!result) {
      el.className = "hidden";
      el.innerHTML = "";
      return;
    }

    const active = result.isActive !== false;
    const wrapCls = active
      ? "px-2.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] flex flex-wrap items-center justify-between gap-2"
      : "px-2.5 py-1.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-[11px] flex flex-wrap items-center justify-between gap-2";
    const dotCls = active ? "bg-emerald-500" : "bg-rose-500";
    const statusLabel = escapeTaxHtml(result.status || (active ? "Đang hoạt động" : "Ngừng hoạt động"));
    const extraName = result.legal_name
      ? `<span class="text-slate-600 font-medium truncate max-w-[260px]" title="${escapeTaxHtml(result.legal_name)}">• ${escapeTaxHtml(result.legal_name)}</span>`
      : "";
    const copyBtn = result.address
      ? `<button type="button" onclick="copyTaxLookupAddress('${encodeURIComponent(result.address)}')" class="px-2 py-0.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-[10px] font-bold shrink-0 transition">Copy địa chỉ</button>`
      : "";

    el.className = wrapCls;
    el.innerHTML = `
      <div class="flex items-center gap-1.5 min-w-0">
        <span class="w-2 h-2 rounded-full ${dotCls} shrink-0"></span>
        <span class="font-bold shrink-0">${statusLabel}</span>
        ${extraName}
      </div>
      ${copyBtn}
    `;
  }

  function clearTaxLookupStatusBanner(containerId) {
    const el = document.getElementById(containerId);
    if (!el) return;
    el.className = "hidden";
    el.innerHTML = "";
  }

  async function triggerModalTaxLookup(opts) {
    const {
      taxInputId,
      legalInputId,
      brandInputId,
      addressInputId,
      statusBannerId,
      btnId
    } = opts || {};

    const taxEl = document.getElementById(taxInputId);
    const btnEl = btnId ? document.getElementById(btnId) : null;
    if (!taxEl) return null;

    const rawMst = taxEl.value.trim();
    if (!rawMst) {
      const msg = "Vui lòng nhập Mã Số Thuế (10 chữ số) trước khi tra cứu.";
      renderTaxLookupStatusBanner(statusBannerId, null, msg);
      if (typeof showToast === "function") showToast(msg, true);
      taxEl.focus();
      return null;
    }

    const origLabel = btnEl ? btnEl.textContent : "";
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.textContent = "Đang tra...";
    }

    try {
      const res = await lookupBusinessByTaxCode(rawMst);
      taxEl.value = res.tax_code;

      if (legalInputId) {
        const legalEl = document.getElementById(legalInputId);
        if (legalEl && res.legal_name) legalEl.value = res.legal_name;
      }
      if (addressInputId) {
        const addrEl = document.getElementById(addressInputId);
        if (addrEl && res.address) addrEl.value = res.address;
      }
      if (brandInputId) {
        const brandEl = document.getElementById(brandInputId);
        if (brandEl && !brandEl.value.trim()) {
          brandEl.value = res.short_name || res.legal_name || "";
        }
      }

      renderTaxLookupStatusBanner(statusBannerId, res, "");
      if (typeof showToast === "function") {
        showToast(res.isActive
          ? `✓ Đã tra cứu MST ${res.tax_code} — ${res.legal_name}`
          : `⚠ MST ${res.tax_code}: ${res.status}`, !res.isActive);
      }
      return res;
    } catch (err) {
      const msg = (err && err.message) || "Không thể tra cứu MST lúc này.";
      renderTaxLookupStatusBanner(statusBannerId, null, msg);
      if (typeof showToast === "function") showToast(msg, true);
      return null;
    } finally {
      if (btnEl) {
        btnEl.disabled = false;
        btnEl.textContent = origLabel || "Tra MST";
      }
    }
  }

  function renderOmnibarTaxResultCard(result) {
    window._lastOmnibarTaxResult = result;
    const active = result.isActive !== false;
    const badgeCls = active
      ? "bg-emerald-50 text-emerald-800 border-emerald-200"
      : "bg-rose-50 text-rose-700 border-rose-200";
    const dotCls = active ? "bg-emerald-500" : "bg-rose-500";
    const statusText = escapeTaxHtml(result.status || (active ? "Đang hoạt động" : "Ngừng hoạt động"));

    return `
      <div class="p-3 rounded-xl bg-white border border-teal-200 shadow-xs space-y-2 text-left">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <div class="text-xs font-extrabold text-slate-900 break-words">${escapeTaxHtml(result.legal_name || "Không rõ tên pháp nhân")}</div>
            <div class="flex flex-wrap items-center gap-1.5 mt-1">
              <span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-mono text-[11px] font-bold">MST: ${escapeTaxHtml(result.tax_code)}</span>
              <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold ${badgeCls}">
                <span class="w-1.5 h-1.5 rounded-full ${dotCls}"></span>
                ${statusText}
              </span>
            </div>
          </div>
        </div>
        ${result.address ? `
          <div class="text-[11px] text-slate-600 leading-relaxed bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200/70 break-words">
            <span class="font-bold text-slate-700">Địa chỉ:</span> ${escapeTaxHtml(result.address)}
          </div>
        ` : ""}
        <div class="flex flex-wrap items-center gap-1.5 pt-1">
          <button type="button" onclick="copyLastOmnibarTaxProfile()" class="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold transition">Copy hồ sơ</button>
          <button type="button" onclick="createDealFromLastOmnibarTax()" class="px-2.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-bold transition">+ Tạo Thương Vụ</button>
          <button type="button" onclick="createOnboardingFromLastOmnibarTax()" class="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold transition">+ Tạo Onboarding</button>
        </div>
      </div>
    `;
  }

  function copyLastOmnibarTaxProfile() {
    const r = window._lastOmnibarTaxResult;
    if (!r) return;
    const text = [
      `Pháp nhân: ${r.legal_name || ""}`,
      `MST: ${r.tax_code || ""}`,
      `Địa chỉ: ${r.address || ""}`
    ].join("\n");
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        if (typeof showToast === "function") showToast("✓ Đã copy hồ sơ MST!");
      }).catch(() => {});
    }
  }

  function createDealFromLastOmnibarTax() {
    const r = window._lastOmnibarTaxResult;
    if (!r) return;
    if (typeof hideOmnibarPreview === "function") hideOmnibarPreview();
    if (typeof closeCommandCenter === "function") closeCommandCenter();
    if (typeof navigateTo === "function") navigateTo("PIPELINE");
    if (typeof openDealModal === "function") {
      openDealModal(null, {
        tax_code: r.tax_code,
        legal_name: r.legal_name,
        brand: r.short_name || r.legal_name,
        address: r.address,
        status: r.status,
        isActive: r.isActive
      });
    }
  }

  function createOnboardingFromLastOmnibarTax() {
    const r = window._lastOmnibarTaxResult;
    if (!r) return;
    if (typeof hideOmnibarPreview === "function") hideOmnibarPreview();
    if (typeof closeCommandCenter === "function") closeCommandCenter();
    if (typeof navigateTo === "function") navigateTo("ONBOARDING");
    if (typeof openNewOnboardingModal === "function") {
      openNewOnboardingModal({
        tax_code: r.tax_code,
        legal_name: r.legal_name,
        brand: r.short_name || r.legal_name,
        address: r.address,
        status: r.status,
        isActive: r.isActive
      });
    }
  }

  window.normalizeTaxCode = normalizeTaxCode;
  window.isTaxCodeLikeInput = isTaxCodeLikeInput;
  window.lookupBusinessByTaxCode = lookupBusinessByTaxCode;
  window.copyTaxLookupAddress = copyTaxLookupAddress;
  window.renderTaxLookupStatusBanner = renderTaxLookupStatusBanner;
  window.clearTaxLookupStatusBanner = clearTaxLookupStatusBanner;
  window.triggerModalTaxLookup = triggerModalTaxLookup;
  window.renderOmnibarTaxResultCard = renderOmnibarTaxResultCard;
  window.copyLastOmnibarTaxProfile = copyLastOmnibarTaxProfile;
  window.createDealFromLastOmnibarTax = createDealFromLastOmnibarTax;
  window.createOnboardingFromLastOmnibarTax = createOnboardingFromLastOmnibarTax;
})();

;

/* === js/navigation.js === */
// Navigation, Sidebar, Theme & Feedback Module
// -------------------------------------------------------------
// 2. NAVIGATION & SCREEN SWITCHING
// -------------------------------------------------------------
const SIDEBAR_COLLAPSE_KEY = "bryan_portal_sidebar_collapsed";

function applySidebarCollapseState() {
  const sidebar = document.getElementById("app-sidebar");
  const icon = document.getElementById("sidebar-collapse-icon");
  const btn = document.getElementById("sidebar-collapse-btn");
  const tooltip = document.getElementById("sidebar-collapse-tooltip");
  if (!sidebar) return;
  // Default on Desktop: minimalist circular icon rail; user can optionally expand labels
  const isExpanded = localStorage.getItem(SIDEBAR_COLLAPSE_KEY) === "expanded";
  document.documentElement.classList.toggle("sidebar-pref-expanded", isExpanded);
  sidebar.classList.toggle("sidebar-expanded", isExpanded);
  sidebar.classList.toggle("sidebar-collapsed", !isExpanded);
  if (icon) {
    icon.setAttribute("data-lucide", isExpanded ? "panel-left-close" : "panel-left-open");
    if (typeof lucide !== "undefined") lucide.createIcons();
  }
  const label = isExpanded ? "Thu gọn thanh bên" : "Mở rộng thanh bên";
  if (btn) btn.setAttribute("aria-label", label);
  if (tooltip) tooltip.textContent = label;
}

function toggleSidebarCollapse() {
  if (window.innerWidth < 768) {
    closeMobileSidebar();
    return;
  }
  const isExpanded = localStorage.getItem(SIDEBAR_COLLAPSE_KEY) === "expanded";
  localStorage.setItem(SIDEBAR_COLLAPSE_KEY, isExpanded ? "0" : "expanded");
  applySidebarCollapseState();
}

function openMobileSidebar() {
  const sidebar = document.getElementById("app-sidebar");
  const backdrop = document.getElementById("mobile-sidebar-backdrop");
  if (sidebar) sidebar.classList.remove("-translate-x-full");
  if (backdrop) backdrop.classList.remove("hidden");
}

function closeMobileSidebar() {
  const sidebar = document.getElementById("app-sidebar");
  const backdrop = document.getElementById("mobile-sidebar-backdrop");
  if (sidebar) sidebar.classList.add("-translate-x-full");
  if (backdrop) backdrop.classList.add("hidden");
}

window.addEventListener("DOMContentLoaded", () => {
  applySidebarCollapseState();
  syncWelcomeAccountGreeting();
});

function navigateTo(screenId) {
  const views = ['DASHBOARD', 'PROJECTS', 'ONBOARDING', 'PIPELINE', 'TASKS', 'CALENDAR', 'NOTIFICATIONS', 'AUTOMATION', 'MCC', 'FILE_TOOLS'];
  views.forEach(v => {
    const el = document.getElementById(`view-${v}`);
    const btn = document.getElementById(`nav-${v}`);
    if (el) el.classList.add('hidden');
    if (btn) {
      btn.classList.remove('text-white', 'bg-teal-600/90', 'shadow-sm', 'shadow-teal-700/30');
      btn.classList.add('text-slate-400');
    }
  });

  const targetView = document.getElementById(`view-${screenId}`);
  const targetBtn = document.getElementById(`nav-${screenId}`);
  if (targetView) targetView.classList.remove('hidden');
  if (targetBtn) {
    targetBtn.classList.remove('text-slate-400');
    targetBtn.classList.add('text-white', 'bg-teal-600/90', 'shadow-sm', 'shadow-teal-700/30');
  }

  // Sync mobile bottom nav active state & close slide-over drawer
  ['DASHBOARD', 'PROJECTS', 'TASKS', 'CALENDAR'].forEach(id => {
    const mBtn = document.getElementById(`mnav-${id}`);
    if (!mBtn) return;
    const active = id === screenId;
    mBtn.classList.toggle('text-teal-700', active);
    mBtn.classList.toggle('bg-teal-50', active);
    mBtn.classList.toggle('font-bold', active);
    mBtn.classList.toggle('text-slate-500', !active);
    mBtn.classList.toggle('font-semibold', !active);
  });
  closeMobileSidebar();

  if (screenId === 'DASHBOARD') {
    updateAllKpis();
    renderDashboardMeetings();
    renderDashboardBlockers();
    renderDashboardQuickTasks();
    renderDashboardOnboardingSummary();
    renderDashboardProjectsProgress();
    renderDashboardUpcomingDeadlines();
  } else if (screenId === 'PROJECTS') {
    renderMerchantPillsBar();
    renderMerchantSubTabs();
    renderMerchantWorkspaceBody();
  } else if (screenId === 'ONBOARDING') {
    renderOnboardingView();
  } else if (screenId === 'PIPELINE') {
    if (typeof renderPipelineView === "function") renderPipelineView();
    if (typeof syncPipelineDealsFromSheet === "function" && (typeof IS_LOCAL_PREVIEW === "undefined" || !IS_LOCAL_PREVIEW)) {
      syncPipelineDealsFromSheet(true);
    }
  } else if (screenId === 'CALENDAR') {
    renderCalendarView();
  } else if (screenId === 'TASKS') {
    renderTasksMainView();
  } else if (screenId === 'NOTIFICATIONS') {
    renderNotificationsView();
  } else if (screenId === 'AUTOMATION') {
    syncAutomationCheckboxes();
    renderCustomAutomationRules();
  } else if (screenId === 'MCC') {
    if (typeof renderMccLookupView === "function") renderMccLookupView();
  }
}

// -------------------------------------------------------------
// GIAO DIỆN (SÁNG / TỐI / HỆ THỐNG) & FEEDBACK GỬI VỀ BRYAN
// -------------------------------------------------------------
const THEME_STORAGE_KEY = "bryan_portal_theme_v1";

function applyAppearanceTheme(mode) {
  const saved = mode || localStorage.getItem(THEME_STORAGE_KEY) || "light";
  const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  const isDark = saved === "dark" || (saved === "system" && prefersDark);

  document.documentElement.classList.toggle("theme-dark", isDark);

  const iconEl = document.getElementById("theme-toggle-icon");
  const labelEl = document.getElementById("theme-toggle-label");
  if (iconEl) {
    iconEl.setAttribute("data-lucide", saved === "dark" ? "moon" : (saved === "system" ? "monitor" : "sun"));
    if (typeof lucide !== "undefined") lucide.createIcons();
  }
  if (labelEl) {
    labelEl.textContent = saved === "dark" ? "Tối" : (saved === "system" ? "Hệ thống" : "Sáng");
  }
}

function cycleAppearanceTheme() {
  const current = localStorage.getItem(THEME_STORAGE_KEY) || "light";
  const order = ["light", "dark", "system"];
  const next = order[(order.indexOf(current) + 1) % order.length];
  localStorage.setItem(THEME_STORAGE_KEY, next);
  applyAppearanceTheme(next);
}

function ensureFeedbackModal() {
  if (document.getElementById("modal-feedback")) return;
  const div = document.createElement("div");
  div.id = "modal-feedback";
  div.className = "hidden fixed inset-0 z-[10002] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4";
  div.innerHTML = `
    <div class="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
      <div class="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
        <h3 class="text-sm font-black">Gửi Feedback &amp; Đề Xuất Cải Tiến</h3>
        <button onclick="document.getElementById('modal-feedback').classList.add('hidden')" class="text-slate-300 hover:text-white text-sm">✕</button>
      </div>
      <form onsubmit="submitUserFeedback(event)" class="p-5 space-y-3 text-xs">
        <div>
          <label class="block font-bold text-slate-700 mb-1">Chủ đề góp ý</label>
          <select id="feedback-type" class="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl outline-none font-semibold">
            <option value="Đề xuất tính năng mới">Đề xuất tính năng mới</option>
            <option value="Góp ý giao diện (UI/UX)">Góp ý giao diện (UI/UX)</option>
            <option value="Báo lỗi hệ thống">Báo lỗi hệ thống</option>
            <option value="Khác">Khác</option>
          </select>
        </div>
        <div>
          <label class="block font-bold text-slate-700 mb-1">Nội dung chi tiết *</label>
          <textarea id="feedback-content" rows="4" required placeholder="Mô tả ý kiến hoặc vấn đề bạn gặp phải..." class="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl outline-none"></textarea>
        </div>
        <div class="text-[11px] text-slate-400">
          Góp ý sẽ được gửi trực tiếp về email quản trị: <strong class="text-slate-600">quangtritc1805@gmail.com</strong>
        </div>
        <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
          <button type="button" onclick="document.getElementById('modal-feedback').classList.add('hidden')" class="px-3.5 py-2 bg-slate-100 rounded-xl font-bold text-slate-600">Hủy</button>
          <button type="submit" id="btn-submit-feedback" class="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-bold">Gửi Feedback →</button>
        </div>
      </form>
    </div>
  `;
  document.body.appendChild(div);
}

function openFeedbackModal() {
  ensureFeedbackModal();
  const ta = document.getElementById("feedback-content");
  if (ta) ta.value = "";
  document.getElementById("modal-feedback").classList.remove("hidden");
  if (typeof closeMobileSidebar === "function") closeMobileSidebar();
}

async function submitUserFeedback(e) {
  e.preventDefault();
  const type = document.getElementById("feedback-type")?.value || "Góp ý";
  const content = (document.getElementById("feedback-content")?.value || "").trim();
  if (!content) return;

  const senderEmail = typeof getCurrentUserEmail === "function" ? getCurrentUserEmail() : "user";
  const senderName = document.getElementById("sidebar-user-name")?.textContent?.trim() || senderEmail;
  const btn = document.getElementById("btn-submit-feedback");
  if (btn) { btn.disabled = true; btn.textContent = "Đang gửi..."; }

  try {
    if (typeof postDataToGoogleSheets === "function") {
      await postDataToGoogleSheets({
        action: "SEND_REMINDER_EMAIL",
        recipient_email: "quangtritc1805@gmail.com",
        subject: `[BPortal Feedback - ${type}] từ ${senderName}`,
        body: `Người gửi: ${senderName} (${senderEmail})\nChủ đề: ${type}\nThời gian: ${new Date().toLocaleString("vi-VN")}\n\nNội dung:\n${content}`
      });
    }
    document.getElementById("modal-feedback").classList.add("hidden");
    if (typeof showToast === "function") showToast("✓ Đã gửi Feedback tới quangtritc1805@gmail.com!");
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = "Gửi Feedback →"; }
  }
}

window.addEventListener("DOMContentLoaded", () => {
  applyAppearanceTheme();
  document.documentElement.setAttribute("data-hydrated", "1");
});

;

/* === js/meetings.js === */
// Dashboard Meetings & MOM Module
function renderDashboardMeetings() {
  const container = document.getElementById("dash-meetings-list");
  if (!container) return;

  const todayIso = typeof getIsoDateOffset === "function" ? getIsoDateOffset(0) : new Date().toISOString().slice(0, 10);
  const todayMeetings = (state.meetings || []).filter(mt => !mt.date || mt.date === todayIso);
  if (todayMeetings.length === 0) {
    container.innerHTML = `
      <div class="p-6 text-center rounded-2xl bg-slate-50/80 border border-slate-200/70 space-y-1.5">
        <div class="text-xs font-bold text-slate-600 flex items-center justify-center gap-1.5"><i data-lucide="calendar-check-2" class="w-3.5 h-3.5 text-teal-600"></i><span>Hôm nay chưa có lịch họp nào</span></div>
        <div class="text-[11px] text-slate-600">Không gian yên tĩnh tuyệt vời để tập trung xử lý việc sâu! Bấm <b>+ Thêm lịch</b> nếu cần đặt hẹn.</div>
      </div>
    `;
    return;
  }

  container.innerHTML = todayMeetings.map((mt, idx) => `
    <div class="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-start justify-between gap-2 group">
      <div class="min-w-0">
        <div class="flex items-center space-x-2">
          <span class="px-2 py-0.5 text-[10px] font-extrabold rounded ${idx % 2 === 0 ? 'bg-teal-100 text-teal-800' : 'bg-amber-100 text-amber-800'} shrink-0">${mt.time}</span>
          <span class="text-xs font-bold text-slate-800 truncate">${mt.title}</span>
        </div>
        <div class="text-[11px] text-slate-500 mt-1 truncate">${mt.partner ? mt.partner + ' • ' : ''}${mt.attendees || 'Bryan'}</div>
      </div>
      <div class="flex items-center space-x-1 shrink-0">
        ${mt.meeting_url
          ? `<a href="${mt.meeting_url}" target="_blank" rel="noopener" class="p-1.5 text-teal-700 hover:bg-teal-100 rounded-lg transition" title="Mở phòng họp trực tuyến"><i data-lucide="video" class="w-4 h-4"></i></a>`
          : `<button onclick="openEditMeetingModal('${mt.id}')" class="p-1.5 text-slate-400 hover:text-teal-700 hover:bg-teal-50 rounded-lg transition" title="Thêm link phòng họp"><i data-lucide="video" class="w-4 h-4"></i></button>`
        }
        <button onclick="openEditMeetingModal('${mt.id}')" class="p-1.5 text-slate-400 hover:text-teal-700 rounded-lg transition opacity-0 group-hover:opacity-100" title="Sửa lịch & Biên bản"><i data-lucide="edit-3" class="w-3.5 h-3.5"></i></button>
        <button onclick="deleteMeeting('${mt.id}')" class="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg transition opacity-0 group-hover:opacity-100" title="Xóa lịch"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
      </div>
    </div>
  `).join('');
  lucide.createIcons();
}

function parseMeetingMinutesRange(timeStr) {
  const m = String(timeStr || "").match(/(\d{1,2}):(\d{2})(?:\s*-\s*(\d{1,2}):(\d{2}))?/);
  if (!m) return null;
  const start = parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
  const end = m[3] ? (parseInt(m[3], 10) * 60 + parseInt(m[4], 10)) : (start + 60);
  return { start, end: Math.max(start + 15, end) };
}

function findConflictingMeetings(dateStr, timeStr, excludeId) {
  const targetRange = parseMeetingMinutesRange(timeStr);
  if (!dateStr || !targetRange) return [];
  return (state.meetings || []).filter(m => {
    if (!m || m.id === excludeId || m.date !== dateStr) return false;
    const r = parseMeetingMinutesRange(m.time);
    if (!r) return false;
    return targetRange.start < r.end && r.start < targetRange.end;
  });
}

function checkMeetingConflictPreview() {
  const warnEl = document.getElementById("meet-conflict-warning");
  if (!warnEl) return;
  const id = document.getElementById("meet-id-hidden")?.value || "";
  const date = document.getElementById("meet-date")?.value || "";
  const time = document.getElementById("meet-time")?.value || "";
  const conflicts = findConflictingMeetings(date, time, id);
  if (conflicts.length > 0) {
    warnEl.textContent = `Lưu ý trùng khung giờ với ${conflicts.length} lịch khác: "${conflicts[0].title}" (${conflicts[0].time}).`;
    warnEl.classList.remove("hidden");
  } else {
    warnEl.classList.add("hidden");
    warnEl.textContent = "";
  }
}

const STANDARD_MOM_TEMPLATE = [
  "TÓM TẮT CUỘC HỌP:",
  "- Mục tiêu & nội dung chính đã trao đổi...",
  "",
  "QUYẾT ĐỊNH ĐÃ CHỐT:",
  "- ...",
  "",
  "ĐẦU VIỆC PHÁT SINH:",
  "- Gửi checklist hồ sơ KYC cho đối tác [PIC: Bryan] [Hạn: 05/12/2026] [Ưu tiên: CAO]",
  "- Đối tác xác nhận danh sách chi nhánh triển khai [PIC: Đối tác] [Hạn: 07/12/2026] [Đối tác]"
].join("\n");

function applyMeetingAgendaPreset(force) {
  const momEl = document.getElementById("meet-mom-notes");
  if (!momEl) return;
  const current = (momEl.value || "").trim();
  if (force || !current) {
    momEl.value = STANDARD_MOM_TEMPLATE;
    if (force && typeof showToast === "function") {
      showToast("Đã chèn mẫu Biên bản họp (MoM) chuẩn!");
    }
  }
}

function openNewMeetingModal(presetDate) {
  const prefs = typeof getUserNotifPrefs === "function" ? getUserNotifPrefs() : { defaultMeetingReminder: "15", channels: { bell: true, popup: true, email: true } };
  const titleHead = document.getElementById("modal-meeting-title-text");
  if (titleHead) titleHead.textContent = "Thêm Lịch Họp Mới";
  const idEl = document.getElementById("meet-id-hidden");
  if (idEl) idEl.value = "";
  document.getElementById("meet-title").value = "";
  const typeEl = document.getElementById("meet-type");
  if (typeEl) typeEl.value = "KICKOFF";
  document.getElementById("meet-date").value = presetDate || (typeof getIsoDateOffset === "function" ? getIsoDateOffset(0) : new Date().toISOString().slice(0, 10));
  document.getElementById("meet-time").value = "10:00 - 11:00";
  document.getElementById("meet-partner").value = "";
  document.getElementById("meet-attendees").value = "";
  const urlEl = document.getElementById("meet-url");
  if (urlEl) urlEl.value = "";
  const momEl = document.getElementById("meet-mom-notes");
  if (momEl) momEl.value = "";
  document.getElementById("meet-mom-section")?.classList.add("hidden");
  document.getElementById("btn-meet-mom-to-tasks")?.classList.add("hidden");
  const remSel = document.getElementById("meet-reminder-select");
  if (remSel) remSel.value = String(prefs.defaultMeetingReminder || "15");
  const chBell = document.getElementById("meet-ch-bell");
  const chPopup = document.getElementById("meet-ch-popup");
  const chEmail = document.getElementById("meet-ch-email");
  if (chBell) chBell.checked = prefs.channels?.bell !== false;
  if (chPopup) chPopup.checked = prefs.channels?.popup !== false;
  if (chEmail) chEmail.checked = prefs.channels?.email !== false;
  checkMeetingConflictPreview();
  document.getElementById("modal-new-meeting").classList.remove("hidden");
}

function openEditMeetingModal(mtId) {
  const mt = (state.meetings || []).find(m => m.id === mtId);
  if (!mt) return;
  const titleHead = document.getElementById("modal-meeting-title-text");
  if (titleHead) titleHead.textContent = "Chỉnh Sửa Lịch Họp & Biên Bản";
  const idEl = document.getElementById("meet-id-hidden");
  if (idEl) idEl.value = mt.id;
  document.getElementById("meet-title").value = mt.title || "";
  const typeEl = document.getElementById("meet-type");
  if (typeEl) typeEl.value = mt.meeting_type || "KICKOFF";
  document.getElementById("meet-date").value = mt.date || (typeof getIsoDateOffset === "function" ? getIsoDateOffset(0) : new Date().toISOString().slice(0, 10));
  document.getElementById("meet-time").value = mt.time || "10:00 - 11:00";
  document.getElementById("meet-partner").value = mt.partner || "";
  document.getElementById("meet-attendees").value = mt.attendees || "Bryan";
  const urlEl = document.getElementById("meet-url");
  if (urlEl) urlEl.value = mt.meeting_url || "";
  const momEl = document.getElementById("meet-mom-notes");
  if (momEl) momEl.value = mt.mom_notes || "";
  document.getElementById("meet-mom-section")?.classList.remove("hidden");
  document.getElementById("btn-meet-mom-to-tasks")?.classList.remove("hidden");

  const prefs = typeof getUserNotifPrefs === "function" ? getUserNotifPrefs() : { defaultMeetingReminder: "15", channels: { bell: true, popup: true, email: true } };
  const remSel = document.getElementById("meet-reminder-select");
  if (remSel) remSel.value = String(mt.reminder_minutes !== undefined && mt.reminder_minutes !== "" ? mt.reminder_minutes : (prefs.defaultMeetingReminder || "15"));
  const chArr = String(mt.notify_channels || "").split(",").filter(Boolean);
  const chBell = document.getElementById("meet-ch-bell");
  const chPopup = document.getElementById("meet-ch-popup");
  const chEmail = document.getElementById("meet-ch-email");
  if (chBell) chBell.checked = chArr.length ? chArr.includes("bell") : (prefs.channels?.bell !== false);
  if (chPopup) chPopup.checked = chArr.length ? chArr.includes("popup") : (prefs.channels?.popup !== false);
  if (chEmail) chEmail.checked = chArr.length ? chArr.includes("email") : (prefs.channels?.email !== false);
  checkMeetingConflictPreview();
  document.getElementById("modal-new-meeting").classList.remove("hidden");
}

function closeNewMeetingModal() {
  document.getElementById("modal-new-meeting").classList.add("hidden");
}

function handleSaveMeeting(e) {
  e.preventDefault();
  const id = document.getElementById("meet-id-hidden")?.value || "";
  const title = document.getElementById("meet-title").value.trim();
  const meetingType = document.getElementById("meet-type")?.value || "KICKOFF";
  const date = document.getElementById("meet-date").value || (typeof getIsoDateOffset === "function" ? getIsoDateOffset(0) : new Date().toISOString().slice(0, 10));
  const time = document.getElementById("meet-time").value.trim() || "Trong ngày";
  const partner = document.getElementById("meet-partner").value.trim();
  const attendees = document.getElementById("meet-attendees").value.trim() || "Bryan";
  const meetingUrl = (document.getElementById("meet-url")?.value || "").trim();
  const momNotes = (document.getElementById("meet-mom-notes")?.value || "").trim();
  const reminderVal = document.getElementById("meet-reminder-select")?.value || "15";
  const notifyChannels = [];
  if (document.getElementById("meet-ch-bell")?.checked) notifyChannels.push("bell");
  if (document.getElementById("meet-ch-popup")?.checked) notifyChannels.push("popup");
  if (document.getElementById("meet-ch-email")?.checked) notifyChannels.push("email");

  const beforeMeetings = JSON.parse(JSON.stringify(state.meetings));
  let savedMt = null;
  if (id) {
    const existing = (state.meetings || []).find(m => m.id === id);
    if (existing) {
      existing.title = title;
      existing.meeting_type = meetingType;
      existing.date = date;
      existing.time = time;
      existing.partner = partner;
      existing.attendees = attendees;
      existing.meeting_url = meetingUrl;
      existing.mom_notes = momNotes;
      existing.reminder_minutes = reminderVal;
      existing.notify_channels = notifyChannels.join(",");
      savedMt = existing;
    }
  } else {
    savedMt = {
      id: "mt-" + Date.now().toString().slice(-4),
      date,
      time,
      title,
      meeting_type: meetingType,
      partner,
      attendees,
      meeting_url: meetingUrl,
      mom_notes: momNotes,
      reminder_minutes: reminderVal,
      notify_channels: notifyChannels.join(",")
    };
    state.meetings.push(savedMt);
  }
  saveStateStorage();
  closeNewMeetingModal();
  renderDashboardMeetings();
  if (typeof renderCalendarView === "function") renderCalendarView();
  if (!id && typeof runAutomationRules === "function") runAutomationRules("MEETING_CREATED", { title, merchantName: partner, pic: attendees });
  if (typeof pushUndoAction === "function") {
    pushUndoAction({
      module: "CALENDAR",
      action_type: id ? "UPDATE" : "CREATE",
      entity_id: savedMt ? savedMt.id : id,
      display_label: title,
      before: { meetings: beforeMeetings },
      after: { meetings: state.meetings },
      toastMessage: id ? `Đã cập nhật lịch họp "${title}".` : `Đã lên lịch họp "${title}" lúc ${time}.`
    });
  } else {
    showToast(id ? `Đã cập nhật lịch họp "${title}".` : `Đã lên lịch họp "${title}" lúc ${time}.`);
  }
}

function parseMomTaskLine(rawLine, defaultDueIso) {
  let text = String(rawLine || "").replace(/^(\s*[-*•]|\s*\d+\.)\s*/, "").trim();
  let pic = "Bryan";
  let dueDate = defaultDueIso;
  let priority = "CAO";
  let ballInCourt = "INTERNAL";

  const picMatch = text.match(/\[(?:PIC|Phụ trách)\s*:\s*([^\]]+)\]/i);
  if (picMatch) {
    pic = picMatch[1].trim() || "Bryan";
    text = text.replace(picMatch[0], "");
  }

  const dueMatch = text.match(/\[(?:Hạn|Deadline)\s*:\s*([^\]]+)\]/i);
  if (dueMatch) {
    const rawDate = dueMatch[1].trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
      dueDate = rawDate;
    } else if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(rawDate)) {
      const [d, m, y] = rawDate.split("/");
      dueDate = `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
    }
    text = text.replace(dueMatch[0], "");
  }

  const prioMatch = text.match(/\[(?:Ưu tiên|Priority)\s*:\s*([^\]]+)\]/i);
  if (prioMatch) {
    const pVal = prioMatch[1].trim().toUpperCase();
    if (["CAO", "TRUNG BÌNH", "THẤP"].includes(pVal)) priority = pVal;
    text = text.replace(prioMatch[0], "");
  }

  if (/\[(?:Đối tác|Khách hàng)\]/i.test(text)) {
    ballInCourt = "PARTNER";
    text = text.replace(/\[(?:Đối tác|Khách hàng)\]/gi, "");
  }

  return {
    title: text.replace(/\s{2,}/g, " ").trim(),
    pic,
    due_date: dueDate,
    priority,
    ball_in_court: ballInCourt
  };
}

function convertMeetingMomToTasks(mtId, rawNotesOverride) {
  const mt = (state.meetings || []).find(m => m.id === mtId);
  const raw = rawNotesOverride !== undefined ? rawNotesOverride : (mt?.mom_notes || "");
  const allRawLines = String(raw || "").split(/\r?\n/);

  const actionHeaderIdx = allRawLines.findIndex(l =>
    /^(?:#+\s*)?(?:ĐẦU VIỆC PHÁT SINH|ĐẦU VIỆC CẦN LÀM|ACTION ITEMS)\s*:?\s*$/i.test(l.trim())
  );

  let targetLines = allRawLines;
  if (actionHeaderIdx >= 0) {
    targetLines = [];
    for (let i = actionHeaderIdx + 1; i < allRawLines.length; i++) {
      const trimmed = allRawLines[i].trim();
      if (/^(?:#+\s*)?[A-ZÀ-Ỹ0-9\s/()&-]{4,}:$/.test(trimmed) && !/^[-*•\d]/.test(trimmed)) break;
      targetLines.push(allRawLines[i]);
    }
  }

  const defaultDueIso = typeof getTodayIsoDate === "function" ? getTodayIsoDate() : new Date().toISOString().slice(0, 10);
  const parsedTasks = targetLines
    .filter(l => l.trim().length >= 3)
    .filter(l => actionHeaderIdx < 0 || /^\s*([-*•]|\d+\.)\s+/.test(l))
    .map(l => parseMomTaskLine(l, defaultDueIso))
    .filter(item => item.title.length >= 3 && item.title !== "...");

  if (parsedTasks.length === 0) {
    showToast("Chưa có dòng đầu việc nào trong Biên bản họp để chuyển thành Task.", true);
    return 0;
  }

  const pNorm = (mt?.partner || "").toLowerCase();
  const matchedMerchant = pNorm
    ? (state.merchants || []).find(m => (m.name || "").toLowerCase().includes(pNorm) || pNorm.includes((m.brand_name || m.name || "").toLowerCase()))
    : null;
  const matchedProj = matchedMerchant
    ? (state.projects || []).find(p => p.merchant_id === matchedMerchant.id && !p.is_archived) || (state.projects || []).find(p => p.merchant_id === matchedMerchant.id)
    : null;

  parsedTasks.forEach((item, idx) => {
    state.tasks.unshift({
      id: "t-mom-" + Date.now().toString().slice(-4) + "-" + idx,
      type: matchedProj ? "COMMERCIAL" : "PERSONAL",
      project_id: matchedProj ? matchedProj.id : "",
      meeting_id: mt ? mt.id : "",
      title: item.title,
      pic: item.pic,
      ball_in_court: item.ball_in_court,
      stage: "STAGE_TODO",
      priority: item.priority,
      due_date: item.due_date,
      is_overdue: false
    });
  });

  if (typeof syncAllAfterTaskChange === "function") {
    syncAllAfterTaskChange(`Đã tạo ${parsedTasks.length} đầu việc từ Biên bản họp "${mt?.title || ""}"`);
  } else {
    saveStateStorage();
  }
  showToast(`✓ Đã chuyển ${parsedTasks.length} dòng biên bản thành Đầu việc!`);
  return parsedTasks.length;
}

function convertMeetingMomFromModal() {
  const id = document.getElementById("meet-id-hidden")?.value || "";
  const momVal = document.getElementById("meet-mom-notes")?.value || "";
  if (id) {
    const mt = (state.meetings || []).find(m => m.id === id);
    if (mt) mt.mom_notes = momVal;
  }
  convertMeetingMomToTasks(id, momVal);
}

function copyMeetingRecapEmail(mtId) {
  const mt = (state.meetings || []).find(m => m.id === mtId);
  if (!mt) return;
  const subject = `[Recap Cuộc Họp] ${mt.title}${mt.partner ? " — " + mt.partner : ""}`;
  const body = [
    `Kính gửi ${mt.attendees || "Anh/Chị"},`,
    ``,
    `Em gửi tóm tắt nội dung cuộc họp ngày ${mt.date || ""} (${mt.time || ""}):`,
    `- Chủ đề: ${mt.title}`,
    mt.partner ? `- Đối tác: ${mt.partner}` : null,
    ``,
    `Nội dung thống nhất & Đầu việc tiếp theo:`,
    mt.mom_notes ? mt.mom_notes : "- (Cập nhật nội dung biên bản)",
    ``,
    `Trân trọng.`
  ].filter(v => v !== null).join("\n");
  if (navigator.clipboard) navigator.clipboard.writeText(`${subject}\n\n${body}`).catch(() => {});
  showToast("✓ Đã copy Email Recap cuộc họp!");
}

function deleteMeeting(mtId) {
  const target = state.meetings.find(m => m.id === mtId);
  const beforeMeetings = JSON.parse(JSON.stringify(state.meetings));
  state.meetings = state.meetings.filter(m => m.id !== mtId);
  saveStateStorage();
  renderDashboardMeetings();
  if (typeof renderCalendarView === "function") renderCalendarView();
  if (typeof pushUndoAction === "function") {
    pushUndoAction({
      module: "CALENDAR",
      action_type: "DELETE",
      entity_id: mtId,
      display_label: target ? target.title : mtId,
      before: { meetings: beforeMeetings },
      after: { meetings: state.meetings },
      toastMessage: `Đã xóa lịch họp${target ? ': "' + target.title + '"' : ''}.`
    });
  } else {
    showToast("Đã xóa lịch họp.");
  }
}

;

/* === js/dashboard.js === */
const DAILY_QUOTES = [
  "Mỗi sáng thức dậy là một cơ hội mới để làm tốt hơn hôm qua.",
  "Không cần làm tất cả hôm nay — chỉ cần hoàn thành trọn vẹn 1–3 việc quan trọng nhất.",
  "Tiến độ đều đặn mỗi ngày luôn thắng sự vội vàng nhất thời.",
  "Giữ tâm trí thoáng đãng để đưa ra những quyết định sắc bén nhất.",
  "Một cuộc họp gọn, một đầu việc xong — ngày làm việc nhẹ tênh.",
  "Bắt đầu bằng việc khó nhất, phần còn lại của ngày sẽ trôi chảy hơn hẳn."
];
let currentQuoteIdx = new Date().getDate() % DAILY_QUOTES.length;

function getTimeGreetingMeta() {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return { prefix: "Chào buổi sáng", icon: "sun" };
  if (h >= 12 && h < 18) return { prefix: "Chiều năng suất nhé", icon: "coffee" };
  return { prefix: "Buổi tối nhẹ nhàng", icon: "moon" };
}

function getDailyFocusStorageKey() {
  const email = (typeof getCurrentUserEmail === "function" ? getCurrentUserEmail() : "default") || "default";
  const today = new Date().toISOString().slice(0, 10);
  return `bryan_portal_focus_${email}_${today}`;
}

function loadDailyFocusWidget() {
  const input = document.getElementById("daily-focus-input");
  const checkBtn = document.getElementById("daily-focus-check");
  if (!input || !checkBtn) return;

  let saved = { text: "", done: false };
  try {
    const raw = localStorage.getItem(getDailyFocusStorageKey());
    if (raw) saved = JSON.parse(raw);
  } catch (e) {}

  input.value = saved.text || "";
  applyDailyFocusDoneUI(!!saved.done);
}

function applyDailyFocusDoneUI(isDone) {
  const input = document.getElementById("daily-focus-input");
  const checkBtn = document.getElementById("daily-focus-check");
  if (!input || !checkBtn) return;
  const icon = checkBtn.querySelector("i, svg");
  if (isDone) {
    checkBtn.classList.add("bg-slate-900", "border-slate-900");
    checkBtn.classList.remove("border-slate-300", "border-amber-400");
    if (icon) icon.classList.remove("hidden");
    input.classList.add("line-through", "text-slate-400");
    input.classList.remove("text-slate-800");
  } else {
    checkBtn.classList.remove("bg-slate-900", "border-slate-900", "border-amber-400");
    checkBtn.classList.add("border-slate-300");
    if (icon) icon.classList.add("hidden");
    input.classList.remove("line-through", "text-slate-400");
    input.classList.add("text-slate-800");
  }
}

function saveDailyFocusText() {
  const input = document.getElementById("daily-focus-input");
  if (!input) return;
  let saved = { text: "", done: false };
  try {
    const raw = localStorage.getItem(getDailyFocusStorageKey());
    if (raw) saved = JSON.parse(raw);
  } catch (e) {}
  saved.text = input.value.trim();
  localStorage.setItem(getDailyFocusStorageKey(), JSON.stringify(saved));
}

function toggleDailyFocusDone() {
  const input = document.getElementById("daily-focus-input");
  if (!input) return;
  let saved = { text: input.value.trim(), done: false };
  try {
    const raw = localStorage.getItem(getDailyFocusStorageKey());
    if (raw) saved = JSON.parse(raw);
  } catch (e) {}
  saved.text = input.value.trim();
  saved.done = !saved.done;
  localStorage.setItem(getDailyFocusStorageKey(), JSON.stringify(saved));
  applyDailyFocusDoneUI(saved.done);
  if (saved.done && saved.text && typeof showToast === "function") {
    showToast("✓ Tuyệt vời! Bạn đã hoàn thành mục tiêu trọng tâm hôm nay!");
  }
}

function cycleDailyQuote() {
  currentQuoteIdx = (currentQuoteIdx + 1) % DAILY_QUOTES.length;
  const quoteEl = document.getElementById("hero-daily-quote");
  if (quoteEl) quoteEl.textContent = `"${DAILY_QUOTES[currentQuoteIdx]}"`;
}

function switchDashboardMode(mode) {
  const focusEl = document.getElementById("dash-mode-focus");
  const opsEl = document.getElementById("dash-mode-operations");
  const btnFocus = document.getElementById("dash-tab-btn-FOCUS");
  const btnOps = document.getElementById("dash-tab-btn-OPERATIONS");
  if (!focusEl || !opsEl) return;

  const isFocus = mode !== "OPERATIONS";
  focusEl.classList.toggle("hidden", !isFocus);
  opsEl.classList.toggle("hidden", isFocus);

  if (btnFocus && btnOps) {
    btnFocus.className = isFocus
      ? "px-4 py-2 rounded-xl text-xs font-extrabold transition flex items-center space-x-1.5 bg-teal-600 text-white shadow-xs"
      : "px-4 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 text-slate-500 hover:text-slate-800";
    btnOps.className = !isFocus
      ? "px-4 py-2 rounded-xl text-xs font-extrabold transition flex items-center space-x-1.5 bg-teal-600 text-white shadow-xs"
      : "px-4 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 text-slate-500 hover:text-slate-800";
  }
  if (typeof lucide !== "undefined") lucide.createIcons();
}

function syncWelcomeAccountGreeting() {
  const titleEl = document.getElementById("welcome-title");
  const nameEl = document.getElementById("sidebar-user-name");
  const dateEl = document.getElementById("hero-date-label");
  const quoteEl = document.getElementById("hero-daily-quote");
  if (titleEl) {
    const fullName = (nameEl?.textContent || "Bryan").trim();
    const shortName = fullName.split(/\s+/)[0] || "Bryan";
    const safeName = shortName.replace(/[<>&"]/g, "");
    const { prefix, icon } = getTimeGreetingMeta();
    titleEl.innerHTML = `${prefix}, <span class="text-teal-200">${safeName}</span> <i data-lucide="${icon}" class="inline-block w-5 h-5 text-teal-200 align-text-bottom ml-0.5"></i>`;
    if (typeof lucide !== "undefined") lucide.createIcons();
  }
  if (dateEl) {
    const now = new Date();
    const weekdays = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
    const dd = String(now.getDate()).padStart(2, "0");
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    dateEl.textContent = `${weekdays[now.getDay()]}, ${dd}/${mm}/${now.getFullYear()}`;
  }
  if (quoteEl) {
    quoteEl.textContent = `"${DAILY_QUOTES[currentQuoteIdx]}"`;
  }
  loadDailyFocusWidget();
  renderBnewsMorningBriefing();
  if (typeof updateDashTaskScopeButton === "function") updateDashTaskScopeButton();
  if (typeof renderDashboardPersonalProgress === "function") renderDashboardPersonalProgress();
  if (typeof renderDashboardDeadlineAlerts === "function") renderDashboardDeadlineAlerts();
}

const DEFAULT_BNEWS_URL = "https://bnews.bryanportfolio.io.vn/";

function getBnewsUrl() {
  return (localStorage.getItem("bryan_portal_bnews_url") || DEFAULT_BNEWS_URL).trim();
}

function getBnewsReadTodayKey() {
  const email = (typeof getCurrentUserEmail === "function" ? getCurrentUserEmail() : "default") || "default";
  const today = new Date().toISOString().slice(0, 10);
  return `bryan_portal_bnews_read_${email}_${today}`;
}

function markBnewsReadToday() {
  localStorage.setItem(getBnewsReadTodayKey(), "1");
  renderBnewsMorningBriefing();
}

function editBnewsUrl() {
  const current = getBnewsUrl();
  const next = prompt("Nhập đường dẫn trang Bnews của bạn:", current);
  if (next === null) return;
  const trimmed = next.trim();
  if (!trimmed) return;
  localStorage.setItem("bryan_portal_bnews_url", trimmed);
  renderBnewsMorningBriefing();
  if (typeof showToast === "function") showToast("✓ Đã cập nhật liên kết Bnews!");
}

const BNEWS_LOGO_LIGHT_URL = "https://bnews.bryanportfolio.io.vn/bnews-logo-light.svg";
const BNEWS_LOGO_DARK_URL = "https://bnews.bryanportfolio.io.vn/bnews-logo-dark.svg";

function renderBnewsLogoHtml() {
  return `
    <img src="${BNEWS_LOGO_LIGHT_URL}" alt="Bnews" onerror="this.style.display='none'; if(this.nextElementSibling && this.nextElementSibling.nextElementSibling) this.nextElementSibling.nextElementSibling.classList.remove('hidden');" class="footer-logo-light h-5 w-auto object-contain" />
    <img src="${BNEWS_LOGO_DARK_URL}" alt="Bnews" onerror="this.style.display='none';" class="footer-logo-dark hidden h-5 w-auto object-contain" />
    <span class="hidden inline-flex items-center gap-1 px-2 py-0.5 rounded bg-teal-700 text-white text-xs font-extrabold tracking-tight">Bnews</span>
  `;
}

function renderBnewsMorningBriefing() {
  const box = document.getElementById("bnews-morning-briefing");
  if (!box) return;
  const bnewsUrl = getBnewsUrl();
  const isRead = localStorage.getItem(getBnewsReadTodayKey()) === "1";

  if (isRead) {
    box.innerHTML = `
      <div class="bg-white/95 backdrop-blur-md rounded-2xl p-4 shadow-md border border-white/70 space-y-2.5 text-slate-800">
        <div class="flex items-center justify-between gap-2">
          ${renderBnewsLogoHtml()}
          <div class="flex items-center gap-1.5">
            <span class="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[10px] font-extrabold inline-flex items-center gap-1">
              <i data-lucide="check" class="w-3 h-3"></i>
              <span>Đã đọc hôm nay</span>
            </span>
            <button type="button" onclick="editBnewsUrl()" class="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition" title="Cài đặt link Bnews">
              <i data-lucide="settings-2" class="w-3.5 h-3.5"></i>
            </button>
          </div>
        </div>
        <div class="flex items-center justify-between gap-3 pt-0.5">
          <p class="text-[11px] font-semibold text-slate-600 leading-snug">
            Đã cập nhật <strong class="text-slate-900">40 tin hot nhất hôm nay</strong>. Chúc bạn làm việc hiệu quả!
          </p>
          <a href="${bnewsUrl}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-teal-50 text-slate-800 hover:text-teal-800 border border-slate-200 text-[11px] font-bold inline-flex items-center gap-1 transition shrink-0 whitespace-nowrap">
            <span>Mở lại</span>
            <i data-lucide="arrow-up-right" class="w-3.5 h-3.5"></i>
          </a>
        </div>
      </div>
    `;
  } else {
    box.innerHTML = `
      <div class="bg-white/95 backdrop-blur-md rounded-2xl p-4 shadow-md border border-white/70 space-y-3 text-slate-800">
        <div class="flex items-center justify-between gap-2">
          ${renderBnewsLogoHtml()}
          <div class="flex items-center gap-1.5">
            <span class="px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200/70 text-[10px] font-extrabold">40 tin hot</span>
            <button type="button" onclick="editBnewsUrl()" class="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition" title="Cài đặt link Bnews">
              <i data-lucide="settings-2" class="w-3.5 h-3.5"></i>
            </button>
          </div>
        </div>
        <p class="text-xs font-semibold text-slate-600 leading-relaxed">
          Trước khi bắt đầu luồng công việc, bạn đã điểm qua <strong class="text-slate-900">40 tin tức hot nhất hôm nay</strong> chưa?
        </p>
        <a href="${bnewsUrl}" target="_blank" rel="noopener noreferrer" onclick="markBnewsReadToday()" class="w-full py-2 px-4 rounded-xl bg-navy-900 hover:bg-teal-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition">
          <span>Đọc ngay trên Bnews</span>
          <i data-lucide="arrow-up-right" class="w-3.5 h-3.5"></i>
        </a>
      </div>
    `;
  }
  if (typeof lucide !== "undefined") lucide.createIcons();
}

// -------------------------------------------------------------
// 3. DASHBOARD RENDERS (100% DYNAMIC REAL DATA)
// -------------------------------------------------------------
function renderDashboardBlockers() {
  const section = document.getElementById("dash-blocker-section");
  if (!section) return;

  const blockedProjects = state.projects.filter(p => p.is_blocked);

  // Khi không có vướng mắc -> Thu gọn thành dải trạng thái mảnh cao tối đa 32px
  if (blockedProjects.length === 0) {
    section.innerHTML = `
      <div class="h-9 px-4 rounded-xl bg-white border border-slate-200/80 flex items-center justify-between text-xs">
        <div class="flex items-center space-x-2 text-slate-700 font-semibold">
          <span class="w-2 h-2 rounded-full bg-teal-600 shrink-0"></span>
          <span>Tiến độ toàn hệ thống thông suốt</span>
        </div>
        <span class="text-[11px] text-slate-500 font-semibold">0 vướng mắc</span>
      </div>
    `;
    return;
  }

  // Khi có >= 1 vướng mắc -> Mở rộng hiển thị chi tiết
  section.innerHTML = `
    <div class="bg-white p-5 rounded-2xl border border-rose-200 shadow-xs flex flex-col">
      <div class="flex items-center justify-between mb-3 pb-2.5 border-b border-rose-100">
        <div class="flex items-center space-x-2 text-rose-700 font-bold text-sm">
          <i data-lucide="alert-octagon" class="w-4 h-4 text-rose-600"></i>
          <span>Vướng Mắc Cần Xử Lý Gấp (${blockedProjects.length})</span>
        </div>
        <span class="text-[11px] font-bold text-rose-600 bg-rose-50 px-2.5 py-0.5 rounded-full border border-rose-200">Cần can thiệp ngay</span>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
        ${blockedProjects.map(p => {
          const m = state.merchants.find(item => item.id === p.merchant_id);
          return `
            <div class="p-3.5 rounded-xl bg-rose-50/60 border border-rose-200 border-l-4 border-l-rose-500 space-y-2">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-bold text-rose-950 truncate">${m ? m.name : ''} • ${p.title}</span>
                <button onclick="selectMerchant('${p.merchant_id}'); selectSubTab('${p.id}'); navigateTo('PROJECTS');" class="text-[11px] text-rose-700 font-bold hover:underline shrink-0">Mở dự án →</button>
              </div>
              <p class="text-xs text-rose-800">${p.blocker_reason}</p>
              <div class="flex items-center justify-between pt-2 border-t border-rose-200/70">
                <span class="text-[11px] text-rose-700">Phụ trách: <strong>${p.blocker_owner || 'Đối tác'}</strong></span>
                <button onclick="handlePingPIC('${m ? m.name : ''}', '${p.title}', '${p.blocker_reason}')" class="px-3 py-1 bg-slate-700 hover:bg-slate-800 text-white rounded-lg text-[11px] font-bold transition flex items-center space-x-1 shadow-2xs">
                  <i data-lucide="message-circle" class="w-3 h-3"></i>
                  <span>Liên hệ Zalo</span>
                </button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
  lucide.createIcons();
}

function renderDashboardOnboardingSummary() {
  const container = document.getElementById("dash-onboarding-summary");
  if (!container) return;

  const activeObs = onboardingList.filter(o => !o.graduated).slice(0, 4);
  if (activeObs.length === 0) {
    container.innerHTML = `
      <div class="h-full min-h-[120px] rounded-xl bg-slate-50 border border-dashed border-slate-200 p-4 flex flex-col items-center justify-center text-center space-y-1.5">
        <div class="text-xs font-bold text-slate-600">Tất cả quy trình Onboarding đã bàn giao xong!</div>
        <button onclick="navigateTo('ONBOARDING'); openNewOnboardingModal();" class="text-xs text-teal-600 font-bold hover:underline">+ Khởi tạo quy trình mới</button>
      </div>
    `;
    return;
  }

  container.innerHTML = activeObs.map(ob => {
    const doneCnt = ob.tasks.filter(t => t.status === "DONE").length;
    const pct = Math.round((doneCnt / ob.total_steps) * 100);
    const nextTask = ob.tasks.filter(t => t.status !== "DONE").sort((a, b) => a.step_no - b.step_no)[0];
    const chLabel = SOP_CHANNELS[ob.channel]?.label || ob.channel;

    return `
      <div onclick="selectOnboardingMerchant('${ob.id}'); navigateTo('ONBOARDING');" class="p-3 rounded-xl bg-slate-50 border border-slate-200/80 hover:border-blue-400 cursor-pointer transition space-y-1.5">
        <div class="flex items-center justify-between">
          <div class="flex items-center space-x-2 min-w-0">
            <span class="font-bold text-xs text-slate-800 truncate">${ob.merchant_name}</span>
            <span class="px-1.5 py-0.2 rounded text-[9px] font-bold bg-blue-50 text-blue-700 border border-blue-200 shrink-0">${chLabel}</span>
          </div>
          <span class="text-xs font-black text-teal-700 shrink-0">${pct}% (${doneCnt}/${ob.total_steps})</span>
        </div>
        <div class="w-full bg-slate-200 rounded-full h-1.5">
          <div class="bg-teal-600 h-1.5 rounded-full transition-all" style="width: ${pct}%"></div>
        </div>
        <div class="text-[11px] text-slate-500 truncate">
          ${nextTask ? `Đang tới: <strong class="text-slate-700">B${nextTask.step_no} - ${nextTask.title}</strong>` : '<strong class="text-emerald-600">Sẵn sàng bàn giao!</strong>'}
        </div>
      </div>
    `;
  }).join('');
}

let quickTodoDuePreset = "TODAY";
let dashTaskScope = localStorage.getItem("bryan_portal_dash_task_scope") || "MINE";

function getIsoDateOffset(daysOffset) {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function getCurrentUserMatchTokens() {
  const email = (typeof getCurrentUserEmail === "function" ? getCurrentUserEmail() : "") || "";
  const name = (document.getElementById("sidebar-user-name")?.textContent || "").trim();
  const emailPrefix = email.split("@")[0] || "";
  return [email, name, emailPrefix]
    .map(s => s.trim().toLowerCase())
    .filter(Boolean);
}

function isTaskMine(task) {
  if (!task) return false;
  if (task.type === "PERSONAL" || !task.owner) return true;
  const ownerLower = String(task.owner).toLowerCase();
  const tokens = getCurrentUserMatchTokens();
  return tokens.some(tok => ownerLower.includes(tok) || tok.includes(ownerLower));
}

function updateDashTaskScopeButton() {
  const btn = document.getElementById("dash-task-scope-btn");
  if (!btn) return;
  if (dashTaskScope === "MINE") {
    btn.textContent = "Việc của tôi";
    btn.className = "text-[11px] px-2.5 py-1 rounded-lg font-bold bg-teal-600 text-white hover:bg-teal-700 transition whitespace-nowrap";
  } else {
    btn.textContent = "Toàn bộ team";
    btn.className = "text-[11px] px-2.5 py-1 rounded-lg font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition whitespace-nowrap";
  }
}

function toggleDashTaskScope() {
  dashTaskScope = dashTaskScope === "MINE" ? "ALL" : "MINE";
  localStorage.setItem("bryan_portal_dash_task_scope", dashTaskScope);
  updateDashTaskScopeButton();
  renderDashboardQuickTasks();
}

function setQuickTodoDuePreset(preset) {
  quickTodoDuePreset = preset;
  document.querySelectorAll(".quick-due-chip").forEach(btn => {
    const isActive = btn.getAttribute("data-quick-due") === preset;
    btn.className = isActive
      ? "quick-due-chip px-2 py-1 rounded-lg text-[10px] font-bold bg-teal-50 text-teal-800 border border-teal-200 transition"
      : "quick-due-chip px-2 py-1 rounded-lg text-[10px] font-bold bg-white text-slate-600 border border-slate-200 hover:bg-slate-100 transition";
  });
}

let quickTodoPriority = "CAO";

function toggleQuickTodoPriority() {
  quickTodoPriority = quickTodoPriority === "KHẨN CẤP" ? "TRUNG BÌNH" : quickTodoPriority === "CAO" ? "KHẨN CẤP" : "CAO";
  const btn = document.getElementById("quick-priority-btn");
  if (!btn) return;
  if (quickTodoPriority === "KHẨN CẤP") {
    btn.textContent = "🔥 Gấp";
    btn.className = "px-2 py-1 rounded-lg text-[10px] font-extrabold bg-rose-100 text-rose-700 border border-rose-200 transition";
  } else if (quickTodoPriority === "CAO") {
    btn.textContent = "Ưu tiên";
    btn.className = "px-2 py-1 rounded-lg text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 transition";
  } else {
    btn.textContent = "Thường";
    btn.className = "px-2 py-1 rounded-lg text-[10px] font-bold bg-white text-slate-600 border border-slate-200 hover:bg-slate-100 transition";
  }
}

function handleQuickAddTodo(e) {
  e.preventDefault();
  const input = document.getElementById("dash-quick-add-input");
  const title = (input?.value || "").trim();
  if (!title) {
    if (input) input.focus();
    return;
  }

  let dueOffset = 0;
  if (quickTodoDuePreset === "TOMORROW") dueOffset = 1;
  if (quickTodoDuePreset === "WEEK") dueOffset = 4;

  const ownerName = (document.getElementById("sidebar-user-name")?.textContent || "Bryan").trim();
  const newTask = {
    id: "TASK-" + Date.now(),
    title,
    type: "PERSONAL",
    priority: quickTodoPriority,
    stage: "STAGE_DOING",
    due_date: getIsoDateOffset(dueOffset),
    owner: ownerName,
    project_id: "",
    is_overdue: false,
    created_at: new Date().toISOString()
  };

  state.tasks.unshift(newTask);
  if (input) input.value = "";
  if (typeof syncAllAfterTaskChange === "function") {
    syncAllAfterTaskChange(`Đã thêm To-do nhanh: ${title}`);
  } else {
    saveStateStorage();
    renderDashboardQuickTasks();
  }
  showToast(`✓ Đã thêm "${title}" vào danh sách việc cần làm!`);
}

const QUICK_TASK_TEMPLATES = {
  ONBOARDING: {
    label: "Onboarding đối tác",
    items: [
      { title: "Gửi checklist hồ sơ & thông tin kết nối cho đối tác", offsetDays: 0, priority: "CAO" },
      { title: "Kiểm tra tiến độ hoàn thiện hồ sơ & test kết nối", offsetDays: 2, priority: "CAO" },
      { title: "Chốt lịch Go-live & bàn giao vận hành", offsetDays: 5, priority: "KHẨN CẤP" }
    ]
  },
  FOLLOW_UP: {
    label: "Follow-up sau họp",
    items: [
      { title: "Gửi tóm tắt nội dung & action items sau cuộc họp", offsetDays: 0, priority: "CAO" },
      { title: "Nhắc đối tác phản hồi các đầu việc đã thống nhất", offsetDays: 2, priority: "TRUNG BÌNH" }
    ]
  },
  WEEKLY_SYNC: {
    label: "Rà soát tuần",
    items: [
      { title: "Rà soát các đầu việc tồn đọng & lịch sự cố tuần", offsetDays: 0, priority: "CAO" },
      { title: "Tổng hợp báo cáo tiến độ vận hành gửi team", offsetDays: 3, priority: "TRUNG BÌNH" }
    ]
  }
};

function applyQuickTaskTemplate(templateKey) {
  const tpl = QUICK_TASK_TEMPLATES[templateKey];
  if (!tpl) return;
  const ownerName = (document.getElementById("sidebar-user-name")?.textContent || "Bryan").trim();
  const baseTs = Date.now();
  const beforeTasks = JSON.parse(JSON.stringify(state.tasks));

  const created = tpl.items.map((item, idx) => ({
    id: `TASK-${baseTs + idx}`,
    title: item.title,
    type: "PERSONAL",
    priority: item.priority,
    stage: "STAGE_DOING",
    due_date: getIsoDateOffset(item.offsetDays),
    owner: ownerName,
    project_id: "",
    is_overdue: false,
    created_at: new Date().toISOString()
  }));

  state.tasks = [...created, ...state.tasks];
  if (typeof syncAllAfterTaskChange === "function") {
    syncAllAfterTaskChange(`Đã tạo ${created.length} việc từ mẫu "${tpl.label}"`);
  } else {
    saveStateStorage();
    renderDashboardQuickTasks();
  }
  if (typeof pushUndoAction === "function") {
    pushUndoAction({
      module: "TODO",
      action_type: "CREATE",
      entity_id: `tpl-${baseTs}`,
      display_label: `Mẫu ${tpl.label} (${created.length} việc)`,
      before: { tasks: beforeTasks },
      after: { tasks: state.tasks },
      toastMessage: `✓ Đã tạo ${created.length} việc từ mẫu "${tpl.label}"`
    });
  } else {
    showToast(`✓ Đã tạo ${created.length} việc từ mẫu "${tpl.label}"`);
  }
}

document.addEventListener("keydown", function (e) {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : "";
  if (tag === "input" || tag === "textarea" || tag === "select" || e.target?.isContentEditable) return;
  if (e.key === "n" || e.key === "N") {
    const authOverlay = document.getElementById("auth-login-overlay");
    if (authOverlay && !authOverlay.classList.contains("hidden")) return;
    e.preventDefault();
    if (typeof navigateTo === "function") navigateTo("DASHBOARD");
    if (typeof switchDashboardMode === "function") switchDashboardMode("FOCUS");
    const quickInput = document.getElementById("dash-quick-add-input");
    if (quickInput) {
      quickInput.scrollIntoView({ behavior: "smooth", block: "center" });
      setTimeout(() => quickInput.focus(), 120);
    }
  }
});

function formatRelativeDueBadge(task) {
  if (!task || !task.due_date) {
    return { label: "Chưa hẹn hạn", badgeCls: "bg-slate-100 text-slate-500", urgencyRank: 4 };
  }
  const todayStr = getIsoDateOffset(0);
  const tomorrowStr = getIsoDateOffset(1);

  if (task.due_date < todayStr) {
    const diffMs = new Date(todayStr + "T00:00:00") - new Date(task.due_date + "T00:00:00");
    const days = Math.max(1, Math.round(diffMs / 86400000));
    return { label: `Quá hạn ${days} ngày`, badgeCls: "bg-rose-100 text-rose-700", urgencyRank: 0 };
  }
  if (task.due_date === todayStr) {
    return { label: "Hôm nay", badgeCls: "bg-amber-100 text-amber-800", urgencyRank: 1 };
  }
  if (task.due_date === tomorrowStr) {
    return { label: "Ngày mai", badgeCls: "bg-orange-100 text-orange-700", urgencyRank: 2 };
  }
  const diffMs = new Date(task.due_date + "T00:00:00") - new Date(todayStr + "T00:00:00");
  const days = Math.max(2, Math.round(diffMs / 86400000));
  return { label: `Còn ${days} ngày`, badgeCls: "bg-emerald-50 text-emerald-700", urgencyRank: 3 };
}

function snoozeTaskOneDay(taskId) {
  const task = state.tasks.find(t => t.id === taskId);
  if (!task) return;
  const todayStr = getIsoDateOffset(0);
  const baseStr = task.due_date && task.due_date >= todayStr ? task.due_date : todayStr;
  const baseDate = new Date(baseStr + "T00:00:00");
  baseDate.setDate(baseDate.getDate() + 1);
  const y = baseDate.getFullYear();
  const m = String(baseDate.getMonth() + 1).padStart(2, "0");
  const d = String(baseDate.getDate()).padStart(2, "0");
  task.due_date = `${y}-${m}-${d}`;
  task.is_overdue = false;

  if (typeof syncAllAfterTaskChange === "function") {
    syncAllAfterTaskChange(`Đã dời hạn "${task.title}" sang ${task.due_date}`);
  } else {
    saveStateStorage();
    renderDashboardQuickTasks();
  }
  showToast(`⏰ Đã dời hạn sang ${d}/${m}`);
}

function renderDashboardPersonalProgress() {
  const headlineEl = document.getElementById("dash-progress-headline");
  const subEl = document.getElementById("dash-progress-sub");
  const pctEl = document.getElementById("dash-progress-pct");
  const ringEl = document.getElementById("dash-progress-ring-circle");
  if (!headlineEl || !subEl || !pctEl || !ringEl) return;

  const todayStr = getIsoDateOffset(0);
  const scopedTasks = dashTaskScope === "MINE" ? state.tasks.filter(isTaskMine) : state.tasks;

  const doneToday = scopedTasks.filter(t => t.stage === "STAGE_DONE" && t.completed_at && t.completed_at.slice(0, 10) === todayStr).length;
  const openUrgentToday = scopedTasks.filter(t => t.stage !== "STAGE_DONE" && t.due_date && t.due_date <= todayStr).length;
  const totalTodayBucket = doneToday + openUrgentToday;

  const pct = totalTodayBucket === 0
    ? (scopedTasks.some(t => t.stage === "STAGE_DONE") ? 100 : 0)
    : Math.round((doneToday / totalTodayBucket) * 100);

  const circumference = 138.23;
  const offset = circumference - (pct / 100) * circumference;
  ringEl.style.strokeDashoffset = offset.toFixed(2);
  pctEl.textContent = `${pct}%`;

  if (totalTodayBucket === 0) {
    headlineEl.textContent = "Hôm nay khá nhẹ nhàng";
    subEl.textContent = "Chưa có đầu việc nào tới hạn hôm nay — bạn có thể thêm To-do mới.";
  } else if (openUrgentToday === 0) {
    headlineEl.textContent = `Hoàn tất ${doneToday}/${totalTodayBucket} việc hôm nay`;
    subEl.textContent = "Xuất sắc! Bạn đã xử lý gọn toàn bộ việc tới hạn.";
  } else {
    headlineEl.textContent = `Đã xong ${doneToday}/${totalTodayBucket} việc hôm nay`;
    subEl.textContent = `Còn ${openUrgentToday} đầu việc cần chốt để đạt 100% mục tiêu ngày.`;
  }
}

const BROWSER_NOTIF_OPTIN_KEY = "bryan_portal_browser_notif_optin";
const BROWSER_NOTIF_SENT_KEY = "bryan_portal_browser_notif_sent_date";

function isBrowserNotifEnabled() {
  return typeof Notification !== "undefined" && Notification.permission === "granted" && localStorage.getItem(BROWSER_NOTIF_OPTIN_KEY) === "1";
}

function maybeSendDailyDeadlineBrowserNotif(urgentCount, topTitle) {
  if (!isBrowserNotifEnabled() || urgentCount <= 0) return;
  const todayStr = getIsoDateOffset(0);
  if (sessionStorage.getItem(BROWSER_NOTIF_SENT_KEY) === todayStr) return;
  sessionStorage.setItem(BROWSER_NOTIF_SENT_KEY, todayStr);
  try {
    new Notification(`BPortal • ${urgentCount} việc cần chốt hôm nay`, {
      body: topTitle ? `Ưu tiên: ${topTitle}` : "Kiểm tra danh sách việc sắp tới hạn trong BPortal."
    });
  } catch (err) {}
}

function enableBrowserDeadlineNotifications() {
  if (typeof Notification === "undefined") {
    showToast("Trình duyệt hiện tại không hỗ trợ thông báo.");
    return;
  }
  if (Notification.permission === "denied") {
    showToast("Bạn đang chặn thông báo trình duyệt cho trang này. Hãy bật lại trong cài đặt trình duyệt.");
    return;
  }
  Notification.requestPermission().then(perm => {
    if (perm === "granted") {
      localStorage.setItem(BROWSER_NOTIF_OPTIN_KEY, "1");
      sessionStorage.removeItem(BROWSER_NOTIF_SENT_KEY);
      renderDashboardDeadlineAlerts();
      showToast("🔔 Đã bật nhắc việc tới hạn trên trình duyệt!");
    } else {
      showToast("Chưa cấp quyền thông báo trình duyệt.");
    }
  });
}

function getBrowserNotifButtonHtml() {
  if (typeof Notification === "undefined") return "";
  if (isBrowserNotifEnabled()) {
    return `<span class="h-7 inline-flex items-center gap-1 px-2.5 rounded-xl bg-teal-50 text-teal-700 border border-teal-200/70 text-[11px] font-bold whitespace-nowrap"><i data-lucide="bell-ring" class="w-3 h-3"></i><span>Đang nhắc</span></span>`;
  }
  return `<button type="button" onclick="enableBrowserDeadlineNotifications()" class="h-7 inline-flex items-center gap-1 px-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 text-[11px] font-bold transition whitespace-nowrap" title="Nhận thông báo trình duyệt khi có việc tới hạn"><i data-lucide="bell" class="w-3 h-3"></i><span>Bật nhắc</span></button>`;
}

function renderDashboardDeadlineAlerts() {
  const stripEl = document.getElementById("dash-deadline-alert-strip");
  if (!stripEl) return;

  const todayStr = getIsoDateOffset(0);
  const tomorrowStr = getIsoDateOffset(1);
  const scopedOpen = (dashTaskScope === "MINE" ? state.tasks.filter(isTaskMine) : state.tasks)
    .filter(t => t.stage !== "STAGE_DONE" && t.due_date);

  const overdueList = scopedOpen.filter(t => t.due_date < todayStr);
  const dueTodayList = scopedOpen.filter(t => t.due_date === todayStr);
  const dueTomorrowList = scopedOpen.filter(t => t.due_date === tomorrowStr);

  const urgentCount = overdueList.length + dueTodayList.length;
  const soonCount = dueTomorrowList.length;

  // Chỉ cập nhật badge số lượng trên tiêu đề tab khi đã đăng nhập (tránh Googlebot index "(2)")
  const isLoggedOut = document.documentElement.hasAttribute("data-needs-login");
  const baseTitle = "BPortal Business Operation — Điều phối chuỗi đối tác B2B";
  if (!isLoggedOut && urgentCount > 0) {
    document.title = `(${urgentCount}) ${baseTitle}`;
  } else {
    document.title = baseTitle;
  }

  const topTask = overdueList[0] || dueTodayList[0] || dueTomorrowList[0];
  maybeSendDailyDeadlineBrowserNotif(urgentCount, topTask ? topTask.title : "");

  if (urgentCount === 0 && soonCount === 0) {
    stripEl.innerHTML = `
      <div class="flex items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-10 h-10 rounded-xl bg-slate-100 text-teal-700 flex items-center justify-center shrink-0">
            <i data-lucide="shield-check" class="w-5 h-5"></i>
          </div>
          <div class="min-w-0">
            <div class="text-sm font-black text-slate-800">Không có việc sắp trễ hạn</div>
            <div class="text-xs text-slate-500">Mọi đầu việc trong 48 giờ tới đều đang trong tầm kiểm soát.</div>
          </div>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          ${getBrowserNotifButtonHtml()}
          <button onclick="navigateTo('TASKS')" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition">Xem To-do</button>
        </div>
      </div>
    `;
    if (typeof lucide !== "undefined") lucide.createIcons();
    return;
  }

  const parts = [];
  if (overdueList.length > 0) parts.push(`<span class="text-rose-600 font-extrabold">${overdueList.length} quá hạn</span>`);
  if (dueTodayList.length > 0) parts.push(`<span class="text-amber-700 font-extrabold">${dueTodayList.length} hạn hôm nay</span>`);
  if (dueTomorrowList.length > 0) parts.push(`<span class="text-amber-800 font-bold">${dueTomorrowList.length} hạn ngày mai</span>`);

  const isCritical = overdueList.length > 0;

  stripEl.innerHTML = `
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div class="flex items-center gap-3 min-w-0">
        <div class="w-10 h-10 rounded-xl ${isCritical ? "bg-rose-50 text-rose-600" : "bg-amber-50 text-amber-600"} flex items-center justify-center shrink-0">
          <i data-lucide="bell-ring" class="w-5 h-5"></i>
        </div>
        <div class="min-w-0">
          <div class="text-xs font-bold text-slate-800 flex flex-wrap items-center gap-1.5">
            <span>Nhắc hạn 48h tới:</span>
            ${parts.join('<span class="text-slate-300">•</span>')}
          </div>
          <div class="text-xs text-slate-500 truncate mt-0.5">
            Ưu tiên xử lý: <strong class="text-slate-700">${topTask ? topTask.title : ""}</strong>
          </div>
        </div>
      </div>
      <div class="flex items-center gap-1.5 shrink-0 flex-wrap">
        ${getBrowserNotifButtonHtml()}
        ${topTask ? `
        <button type="button" onclick="toggleTaskDone('${topTask.id}')" class="h-7 inline-flex items-center px-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white border border-transparent text-[11px] font-bold transition whitespace-nowrap">✓ Xong ngay</button>
        <button type="button" onclick="snoozeTaskOneDay('${topTask.id}')" class="h-7 inline-flex items-center px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-transparent text-[11px] font-bold transition whitespace-nowrap">+1 ngày</button>
        ` : ""}
      </div>
    </div>
  `;
  if (typeof lucide !== "undefined") lucide.createIcons();
}

function renderDashboardQuickTasks() {
  const container = document.getElementById("dash-quick-tasks");
  if (!container) return;

  updateDashTaskScopeButton();
  renderDashboardPersonalProgress();
  renderDashboardDeadlineAlerts();

  const priorityRank = { "KHẨN CẤP": 1, "CAO": 2, "TRUNG BÌNH": 3 };
  const quickTasks = state.tasks
    .filter(t => t.stage !== 'STAGE_DONE')
    .filter(t => dashTaskScope === "MINE" ? isTaskMine(t) : true)
    .sort((a, b) => {
      const ua = formatRelativeDueBadge(a).urgencyRank;
      const ub = formatRelativeDueBadge(b).urgencyRank;
      if (ua !== ub) return ua - ub;
      return (priorityRank[a.priority] || 9) - (priorityRank[b.priority] || 9);
    })
    .slice(0, 6);

  let html = quickTasks.map(t => {
    const proj = state.projects.find(p => p.id === t.project_id);
    const m = proj ? state.merchants.find(merchant => merchant.id === proj.merchant_id) : null;
    const dueMeta = formatRelativeDueBadge(t);

    return `
      <div class="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2 hover:border-teal-300 transition group">
        <div class="flex items-center space-x-2.5 min-w-0">
          <input type="checkbox" onchange="toggleTaskDone('${t.id}')" class="w-4 h-4 accent-teal-600 rounded cursor-pointer shrink-0" title="Đánh dấu hoàn thành">
          <div class="min-w-0">
            <div class="text-xs font-bold text-slate-800 truncate">${t.title}</div>
            <div class="flex flex-wrap items-center gap-1.5 mt-1 text-[10px]">
              <span class="px-1.5 py-0.5 rounded font-bold ${dueMeta.badgeCls}">${dueMeta.label}</span>
              <span class="text-slate-500 font-semibold truncate max-w-[140px]">${m ? m.name : 'Việc cá nhân'}</span>
            </div>
          </div>
        </div>

        <div class="flex items-center gap-1.5 shrink-0">
          <button type="button" onclick="snoozeTaskOneDay('${t.id}')" class="px-2 py-1 rounded-lg bg-white border border-slate-200 hover:border-teal-300 hover:text-teal-700 text-[10px] font-bold text-slate-600 transition" title="Dời hạn sang ngày mai">+1d</button>
          <span class="px-2 py-0.5 rounded text-[9px] font-extrabold ${
            t.priority === 'KHẨN CẤP' ? 'bg-rose-100 text-rose-700' :
            t.priority === 'CAO' ? 'bg-amber-100 text-amber-700' : 'bg-slate-200 text-slate-700'
          }">${t.priority}</span>
        </div>
      </div>
    `;
  }).join('');

  if (quickTasks.length === 0) {
    html = `
      <div class="p-6 rounded-2xl bg-slate-50 border border-slate-200/80 text-center space-y-1.5">
        <div class="text-sm font-bold text-slate-800">✓ Mọi việc ưu tiên hôm nay đã gọn gàng</div>
        <div class="text-xs text-slate-500">Bạn có thể gõ nhanh ở ô bên trên để thêm To-do mới bất kỳ lúc nào.</div>
      </div>
    `;
  }

  container.innerHTML = html;
  lucide.createIcons();
}

function renderDashboardUpcomingDeadlines() {
  const container = document.getElementById("dash-upcoming-deadlines");
  if (!container) return;

  const items = [];
  // Gom dự án đang chạy có due_date
  state.projects.filter(p => !p.is_archived && p.progress < 100 && p.due_date).forEach(p => {
    const m = state.merchants.find(item => item.id === p.merchant_id);
    items.push({
      kind: "DỰ ÁN",
      title: p.title,
      sub: m ? m.name : "Chuỗi",
      due_date: p.due_date,
      action: `selectMerchant('${p.merchant_id}'); selectSubTab('${p.id}'); navigateTo('PROJECTS');`
    });
  });

  // Gom đầu việc chưa xong có due_date
  state.tasks.filter(t => t.stage !== 'STAGE_DONE' && t.due_date).forEach(t => {
    const p = state.projects.find(proj => proj.id === t.project_id);
    const m = p ? state.merchants.find(item => item.id === p.merchant_id) : null;
    items.push({
      kind: "ĐẦU VIỆC",
      title: t.title,
      sub: m ? m.name : "Nội bộ",
      due_date: t.due_date,
      action: `navigateTo('TASKS');`
    });
  });

  if (typeof getStalePipelineAlerts === "function") {
    getStalePipelineAlerts().forEach(a => items.push(a));
  }

  items.sort((a, b) => new Date(a.due_date) - new Date(b.due_date));
  const topItems = items.slice(0, 6);

  if (topItems.length === 0) {
    container.innerHTML = `<div class="col-span-3 p-4 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">Không có cột mốc hay hạn chót nào sắp tới!</div>`;
    return;
  }

  const todayStr = typeof getIsoDateOffset === "function" ? getIsoDateOffset(0) : new Date().toISOString().slice(0, 10);
  const today = new Date(todayStr + "T00:00:00");
  container.innerHTML = topItems.map(it => {
    const diffDays = Math.ceil((new Date(it.due_date) - today) / (1000 * 60 * 60 * 24));
    let badge = it.custom_badge || `<span class="px-2 py-0.5 rounded text-[10px] font-bold bg-teal-50 text-teal-700">Còn ${diffDays} ngày</span>`;
    if (!it.custom_badge) {
      if (diffDays < 0) {
        badge = `<span class="px-2 py-0.5 rounded text-[10px] font-extrabold bg-rose-100 text-rose-700">Quá hạn ${Math.abs(diffDays)} ngày</span>`;
      } else if (diffDays <= 3) {
        badge = `<span class="px-2 py-0.5 rounded text-[10px] font-extrabold bg-amber-100 text-amber-800">Sắp tới (${diffDays} ngày)</span>`;
      }
    }

    const kindBadgeClass = it.kind === 'DỰ ÁN'
      ? 'bg-teal-50 text-teal-800'
      : (it.kind === 'PHỄU DEAL' ? 'bg-indigo-50 text-indigo-800' : 'bg-slate-100 text-slate-700');

    return `
      <div onclick="${it.action}" class="p-3 rounded-xl bg-slate-50 border border-slate-200/80 hover:border-teal-400 cursor-pointer transition space-y-1.5">
        <div class="flex items-center justify-between gap-2">
          <span class="text-[9px] font-extrabold px-1.5 py-0.2 rounded ${kindBadgeClass}">${it.kind}</span>
          ${badge}
        </div>
        <div class="text-xs font-bold text-slate-800 truncate" title="${it.title}">${it.title}</div>
        <div class="text-[11px] text-slate-500 flex items-center justify-between gap-2">
          <span class="truncate">${it.sub}</span>
          ${it.quick_action_html || `<span class="font-mono font-semibold text-slate-600 shrink-0">${it.due_date}</span>`}
        </div>
      </div>
    `;
  }).join('');
}

function renderDashboardProjectsProgress() {
  const container = document.getElementById("dash-projects-progress");
  if (!container) return;

  const activeProjs = state.projects.filter(p => !p.is_archived && p.progress < 100).slice(0, 4);
  if (activeProjs.length === 0) {
    container.innerHTML = `<div class="p-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">Tất cả dự án đã vận hành chính thức!</div>`;
    return;
  }

  container.innerHTML = activeProjs.map(p => {
    const m = state.merchants.find(item => item.id === p.merchant_id);
    return `
      <div onclick="selectMerchant('${p.merchant_id}'); selectSubTab('${p.id}'); navigateTo('PROJECTS');" class="p-3 rounded-xl bg-slate-50 border border-slate-200/80 hover:border-teal-500 cursor-pointer transition space-y-1.5">
        <div class="flex items-center justify-between gap-2">
          <span class="font-bold text-xs text-slate-800 truncate">${m ? m.name : ''} • ${p.title}</span>
          <span class="font-black text-xs text-teal-700 shrink-0">${p.progress}%</span>
        </div>
        <div class="w-full bg-slate-200 rounded-full h-1.5">
          <div class="bg-teal-600 h-1.5 rounded-full" style="width: ${p.progress}%"></div>
        </div>
        <div class="text-[11px] text-slate-500 flex items-center justify-between">
          <span class="truncate mr-2">${p.milestone_name}</span>
          <span class="shrink-0 ${p.is_blocked ? 'text-rose-600 font-bold' : 'text-slate-500'}">${p.is_blocked ? '⚠ Vướng mắc' : p.due_date}</span>
        </div>
      </div>
    `;
  }).join('');
}

function toggleTaskDone(taskId) {
  const task = state.tasks.find(t => t.id === taskId);
  if (task) {
    task.stage = task.stage === 'STAGE_DONE' ? 'STAGE_DOING' : 'STAGE_DONE';
    task.completed_at = task.stage === 'STAGE_DONE' ? new Date().toISOString() : null;
    if (typeof syncAllAfterTaskChange === "function") {
      syncAllAfterTaskChange(
        task.stage === 'STAGE_DONE'
          ? `Hoàn thành đầu việc: "${task.title}"`
          : `Mở lại đầu việc: "${task.title}"`
      );
    } else {
      saveStateStorage();
      updateAllKpis();
      renderDashboardQuickTasks();
      renderMerchantWorkspaceBody();
      if (typeof renderTasksMainView === "function") renderTasksMainView();
    }
    if (typeof flushFullCloudSyncNow === "function") flushFullCloudSyncNow();
    showToast(task.stage === 'STAGE_DONE' ? `✓ Đã hoàn thành: "${task.title}"` : `✓ Đã mở lại đầu việc!`);
  }
}

;

/* === js/projects.js === */
// -------------------------------------------------------------
// 4. MERCHANT WORKSPACE SUB-NAVIGATION (TỔNG QUAN VS TRANG RIÊNG TỪNG DỰ ÁN)
// -------------------------------------------------------------
function renderMerchantAvatarHtml(m, sizeClass = "w-10 h-10 rounded-xl", textClass = "text-sm") {
  if (m && m.logo_url) {
    return `
      <div class="${sizeClass} bg-white border border-slate-200 p-0.5 flex items-center justify-center overflow-hidden shrink-0">
        <img src="${m.logo_url}" loading="lazy" alt="${m.name}" class="w-full h-full object-contain rounded-lg" onerror="this.parentElement.className='${sizeClass} ${m.color} text-white flex items-center justify-center font-black ${textClass} shrink-0'; this.parentElement.innerHTML='${m.avatar_letter}';" />
      </div>
    `;
  }
  return `
    <div class="${sizeClass} ${m?.color || 'bg-teal-600'} text-white font-black ${textClass} flex items-center justify-center shrink-0">
      ${m?.avatar_letter || '?'}
    </div>
  `;
}

function computeMerchantHealthScore(merchant) {
  if (!merchant) return { score: 100, label: "Khỏe mạnh", cls: "bg-emerald-50 text-emerald-700 border-emerald-200", renewalDays: null, upsellHint: "" };
  const mProjs = (state.projects || []).filter(p => p.merchant_id === merchant.id);
  const pIds = new Set(mProjs.map(p => p.id));
  const mTasks = (state.tasks || []).filter(t => pIds.has(t.project_id) && t.stage !== "STAGE_DONE");

  let score = 100;
  const blockedCount = mProjs.filter(p => p.is_blocked).length;
  const overdueCount = mTasks.filter(t => t.is_overdue).length;
  score -= blockedCount * 25;
  score -= Math.min(30, overdueCount * 10);

  let renewalDays = null;
  if (merchant.contract_expiry_date) {
    const todayStr = typeof getTodayIsoDate === "function" ? getTodayIsoDate() : new Date().toISOString().slice(0, 10);
    renewalDays = Math.round((new Date(merchant.contract_expiry_date + "T00:00:00") - new Date(todayStr + "T00:00:00")) / 86400000);
    if (renewalDays <= 0) score -= 25;
    else if (renewalDays <= 30) score -= 15;
  }

  score = Math.max(0, Math.min(100, score));
  let label = "Khỏe mạnh";
  let cls = "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (score < 55) {
    label = "Cần xử lý gấp";
    cls = "bg-rose-50 text-rose-700 border-rose-200";
  } else if (score < 80) {
    label = "Cần chú ý";
    cls = "bg-amber-50 text-amber-800 border-amber-200";
  }

  const spec = merchant.commercial_spec || {};
  const upsellItems = [];
  if (!/paylink/i.test(spec.solution || "") && !mProjs.some(p => /paylink/i.test(p.title))) upsellItems.push("Paylink");
  if (!/trả góp|0%/i.test(spec.installment || "") && !mProjs.some(p => /trả góp|0%/i.test(p.title))) upsellItems.push("Trả góp 0%");
  const upsellHint = upsellItems.length > 0 ? `Gợi ý Upsell: ${upsellItems.join(" • ")}` : "";

  return { score, label, cls, renewalDays, upsellHint };
}

let showMerchantDirectory = false;
let merchantDirSearch = "";
let merchantDirFilter = "ALL"; // ALL | BLOCKED | ACTIVE | LIVE

/** Extracts clean uppercase brand code for TKPY, stripping legal entity prefixes or falling back to @alias. */
function extractBrandCodeForTkpy(m) {
  let raw = (m?.brand_name || "").trim();
  const aliasClean = (m?.alias || "").replace(/^@/, "").trim();
  if (!raw || /^(công\s*ty|cty|tập\s*đoàn|hộ\s*kinh\s*doanh)\b/i.test(raw)) {
    raw = aliasClean || raw || (m?.name || "MERCHANT");
  }
  const stripped = raw
    .replace(/^(công\s*ty\s*(tnhh|cổ\s*phần|cp)|cty\s*(tnhh|cp)|hộ\s*kinh\s*doanh|doanh\s*nghiệp\s*tư\s*nhân|dntn)(\s*[-–/&]*\s*(mtv|một\s*thành\s*viên|tm\s*[-–/&]*\s*dv|thương\s*mại\s*(?:và\s*)?dịch\s*vụ|đầu\s*tư|sx|xnk))*/gi, "")
    .trim() || aliasClean || raw;
  return stripped
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase() || "MERCHANT";
}

/** Normalizes TKVH deployment channel strictly to POS or PGW. */
function normalizeTkpyChannel(rawChannel, textPool = "") {
  const ch = String(rawChannel || "").toUpperCase();
  if (ch === "PGW") return "PGW";
  if (ch === "POS") return "POS";
  const combined = `${ch} ${textPool}`.toLowerCase();
  const hasPos = /\bpos\b|smart\s*pos|soft\s*pos|quẹt thẻ/i.test(combined);
  const hasPgw = /\bpgw\b|paylink|cổng thanh toán|tokenization|apple pay|online|web|app/i.test(combined);
  return hasPos ? "POS" : (hasPgw ? "PGW" : "POS");
}

function getMerchantTkvhCode(m, projs = []) {
  const brandCode = extractBrandCodeForTkpy(m);
  const textPool = `${m?.contract_status || ""} ${m?.channel || ""} ${projs.map(p => p.title).join(" ")}`;
  const suffix = normalizeTkpyChannel(m?.channel, textPool);
  if (m?.tkvh) {
    const manual = String(m.tkvh).trim().toUpperCase();
    if (manual === `PY7_${brandCode}_POS` || manual === `PY7_${brandCode}_PGW`) {
      return manual;
    }
  }
  return `PY7_${brandCode}_${suffix}`;
}

function toggleMerchantDirectory() {
  showMerchantDirectory = !showMerchantDirectory;
  renderMerchantPillsBar();
  renderMerchantDirectoryPanel();
}

function selectMerchant(mId) {
  activeMerchantId = mId;
  activeSubTab = "OVERVIEW";
  showMerchantDirectory = false;
  renderMerchantPillsBar();
  renderMerchantDirectoryPanel();
  renderMerchantSubTabs();
  renderMerchantWorkspaceBody();
}

function closeActiveMerchantToDirectory() {
  showMerchantDirectory = true;
  renderMerchantPillsBar();
  renderMerchantDirectoryPanel();
}

function selectSubTab(subTabId) {
  activeSubTab = subTabId;
  renderMerchantSubTabs();
  renderMerchantWorkspaceBody();
}

function renderMerchantPillsBar() {
  const container = document.getElementById("merchant-pills-bar");
  if (!container) return;

  const dirBtnHtml = `
    <button onclick="toggleMerchantDirectory()" class="px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 shrink-0 border ${
      showMerchantDirectory ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
    }">
      <i data-lucide="building-2" class="w-3.5 h-3.5"></i>
      <span>Danh sách chuỗi (${state.merchants.length})</span>
    </button>
  `;

  const activeMerchant = state.merchants.find(m => m.id === activeMerchantId);
  const singleSwitcherHtml = !showMerchantDirectory && activeMerchant ? `
    <div class="flex items-center gap-1.5 bg-teal-50/70 border border-teal-200 rounded-full pl-2 pr-1.5 py-1 min-w-0 flex-1 sm:flex-initial max-w-full">
      ${renderMerchantAvatarHtml(activeMerchant, "w-5 h-5 rounded-full shrink-0", "text-[10px]")}
      <select onchange="if(this.value) selectMerchant(this.value)" class="merchant-switcher-select bg-transparent border-none text-xs font-extrabold text-slate-900 outline-none cursor-pointer pr-1 min-w-0 flex-1 max-w-full sm:max-w-[300px] truncate" title="Chọn chuỗi đối tác đang xem">
        ${state.merchants.map(m => {
          const hasBlk = state.projects.some(p => p.merchant_id === m.id && p.is_blocked);
          return `<option value="${m.id}" ${m.id === activeMerchantId ? 'selected' : ''}>${hasBlk ? '⚠ ' : ''}${m.name}</option>`;
        }).join('')}
      </select>
      <button onclick="closeActiveMerchantToDirectory()" class="w-5 h-5 rounded-full hover:bg-teal-200/70 text-slate-500 hover:text-slate-800 flex items-center justify-center text-xs font-bold transition shrink-0" title="Đóng chuỗi này để về Danh sách chuỗi">×</button>
    </div>
  ` : '';

  container.innerHTML = dirBtnHtml + singleSwitcherHtml;
  lucide.createIcons();
}

function renderMerchantDirectoryPanel() {
  const panel = document.getElementById("merchant-directory-panel");
  const wsBody = document.getElementById("merchant-workspace-body");
  const subTabs = document.getElementById("merchant-subtabs-bar");
  if (!panel) return;

  if (!showMerchantDirectory) {
    panel.classList.add("hidden");
    if (wsBody) wsBody.classList.remove("hidden");
    if (subTabs) subTabs.parentElement?.classList.remove("hidden");
    return;
  }

  panel.classList.remove("hidden");
  if (wsBody) wsBody.classList.add("hidden");

  const q = merchantDirSearch.trim().toLowerCase();
  const rows = state.merchants.filter(m => {
    const projs = state.projects.filter(p => p.merchant_id === m.id);
    const hasBlk = projs.some(p => p.is_blocked);
    const hasActive = projs.some(p => !p.is_archived && p.progress < 100);
    if (merchantDirFilter === "BLOCKED" && !hasBlk) return false;
    if (merchantDirFilter === "ACTIVE" && !hasActive) return false;
    if (merchantDirFilter === "LIVE" && (hasActive || projs.length === 0)) return false;
    if (q) {
      const tkvh = getMerchantTkvhCode(m, projs);
      const hay = `${m.name} ${m.tax_code || ''} ${m.industry || ''} ${tkvh} ${m.acquiring_bank || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  panel.innerHTML = `
    <div class="bg-white p-4 md:p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h3 class="text-sm font-black text-slate-900">Danh Mục Chuỗi Đối Tác (${rows.length}/${state.merchants.length})</h3>
          <p class="text-xs text-slate-400">Tìm kiếm nhanh và theo dõi trạng thái toàn bộ chuỗi đang quản lý</p>
        </div>
        <div class="flex flex-col sm:flex-row sm:items-center gap-2 w-full md:w-auto">
          <input value="${merchantDirSearch}" oninput="merchantDirSearch=this.value; renderMerchantDirectoryPanel()" type="text" placeholder="Tìm tên chuỗi, TKVH, ngân hàng..." class="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-teal-500 w-full sm:w-56" />
          <div class="flex items-center gap-1.5 text-xs overflow-x-auto pb-1 sm:pb-0 whitespace-nowrap">
            ${[
              { id: "ALL", label: "Tất cả" },
              { id: "BLOCKED", label: "Có vướng mắc" },
              { id: "ACTIVE", label: "Đang triển khai" },
              { id: "LIVE", label: "Đang vận hành" }
            ].map(f => `
              <button onclick="merchantDirFilter='${f.id}'; renderMerchantDirectoryPanel()" class="px-3 py-1.5 rounded-xl font-bold transition shrink-0 whitespace-nowrap ${
                merchantDirFilter === f.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }">${f.label}</button>
            `).join('')}
          </div>
        </div>
      </div>

      <!-- Mobile Card View (< md) -->
      <div class="md:hidden space-y-2.5">
        ${rows.map(m => {
          const projs = state.projects.filter(p => p.merchant_id === m.id);
          const avgPct = projs.length > 0 ? Math.round(projs.reduce((s, p) => s + (p.progress || 0), 0) / projs.length) : 100;
          const hasBlk = projs.some(p => p.is_blocked);
          return `
            <div onclick="selectMerchant('${m.id}')" class="p-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 active:bg-teal-50/40 space-y-2.5 cursor-pointer transition">
              <div class="flex items-start justify-between gap-2">
                <div class="flex items-center space-x-2.5 min-w-0">
                  ${renderMerchantAvatarHtml(m, "w-9 h-9 rounded-xl", "text-xs")}
                  <div class="min-w-0">
                    <div class="font-bold text-sm text-slate-900 leading-snug break-words">${m.name}</div>
                    <div class="text-[11px] text-slate-400 truncate">${m.industry || 'B2B Partner'}</div>
                  </div>
                </div>
                ${hasBlk
                  ? `<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold shrink-0">Vướng mắc</span>`
                  : `<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold shrink-0">Thông suốt</span>`}
              </div>
              <div class="flex items-center justify-between gap-2 text-[11px] pt-1 border-t border-slate-200/60">
                <span class="font-mono font-bold text-slate-700 truncate">${getMerchantTkvhCode(m, projs)}</span>
                <span class="font-semibold text-slate-500 shrink-0">${projs.length} dự án</span>
              </div>
              <div class="flex items-center justify-between gap-3">
                <div class="flex items-center space-x-2 flex-1">
                  <div class="flex-1 bg-slate-200 rounded-full h-1.5"><div class="bg-teal-600 h-1.5 rounded-full" style="width:${avgPct}%"></div></div>
                  <span class="text-xs font-extrabold text-teal-700 shrink-0">${avgPct}%</span>
                </div>
                <div class="flex items-center space-x-1.5 shrink-0">
                  <span class="text-xs font-bold text-teal-700">Mở →</span>
                  <button type="button" onclick="deleteMerchant('${m.id}', event)" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition" title="Xóa chuỗi đối tác">
                    <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                  </button>
                </div>
              </div>
            </div>
          `;
        }).join('')}
        ${rows.length === 0 ? `<div class="py-8 text-center text-xs text-slate-400">Không có chuỗi đối tác nào khớp bộ lọc.</div>` : ''}
      </div>

      <!-- Desktop Table View (>= md) -->
      <div class="hidden md:block overflow-x-auto">
        <table class="w-full text-left text-xs border-collapse">
          <thead>
            <tr class="border-b border-slate-200 text-[11px] font-extrabold text-slate-500 uppercase">
              <th class="py-2.5 pr-3">Chuỗi Đối Tác</th>
              <th class="py-2.5 px-3">TKVH</th>
              <th class="py-2.5 px-3">Số Dự Án</th>
              <th class="py-2.5 px-3">Tiến Độ TB</th>
              <th class="py-2.5 px-3">Trạng Thái</th>
              <th class="py-2.5 pl-3 text-right">Thao Tác</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${rows.map(m => {
              const projs = state.projects.filter(p => p.merchant_id === m.id);
              const avgPct = projs.length > 0 ? Math.round(projs.reduce((s, p) => s + (p.progress || 0), 0) / projs.length) : 100;
              const hasBlk = projs.some(p => p.is_blocked);
              return `
                <tr onclick="selectMerchant('${m.id}')" class="hover:bg-slate-50 cursor-pointer transition">
                  <td class="py-3 pr-3 font-bold text-slate-900">
                    <div class="flex items-center space-x-2.5">
                      ${renderMerchantAvatarHtml(m, "w-7 h-7 rounded-lg", "text-[11px]")}
                      <div>
                        <div>${m.name}</div>
                        <div class="text-[10px] font-normal text-slate-400">${m.tax_code ? `<span class="font-mono font-semibold text-slate-600">MST: ${m.tax_code}</span> • ` : ''}${m.industry || 'B2B Partner'}</div>
                      </div>
                    </div>
                  </td>
                  <td class="py-3 px-3">
                    <div class="font-mono text-[11px] font-bold text-slate-800">${getMerchantTkvhCode(m, projs)}</div>
                  </td>
                  <td class="py-3 px-3 font-semibold text-slate-700">${projs.length} dự án</td>
                  <td class="py-3 px-3">
                    <div class="flex items-center space-x-2">
                      <div class="w-20 bg-slate-100 rounded-full h-1.5"><div class="bg-teal-600 h-1.5 rounded-full" style="width:${avgPct}%"></div></div>
                      <span class="font-bold text-teal-700">${avgPct}%</span>
                    </div>
                  </td>
                  <td class="py-3 px-3">
                    ${hasBlk
                      ? `<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold">Có vướng mắc</span>`
                      : `<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">Thông suốt</span>`}
                  </td>
                  <td class="py-3 pl-3 text-right font-bold text-teal-700">
                    <div class="inline-flex items-center space-x-2">
                      <span>Mở chi tiết →</span>
                      <button type="button" onclick="deleteMerchant('${m.id}', event)" class="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition" title="Xóa chuỗi đối tác">
                        <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                      </button>
                    </div>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function copyWeeklyProgressReport() {
  const today = new Date().toLocaleDateString('vi-VN');
  const lines = [`BÁO CÁO TIẾN ĐỘ TRIỂN KHAI ĐỐI TÁC B2B (${today})`, `Tổng số chuỗi đang quản lý: ${state.merchants.length}`, ``];
  state.merchants.forEach((m, idx) => {
    const projs = state.projects.filter(p => p.merchant_id === m.id);
    const blk = projs.filter(p => p.is_blocked);
    const projSummary = projs.map(p => `${p.title} (${p.progress}%)`).join('; ') || 'Đang vận hành ổn định';
    lines.push(`${idx + 1}. ${m.name}: ${projSummary}${blk.length > 0 ? ' | Vướng mắc: ' + blk.map(b => b.blocker_reason).join(', ') : ''}`);
  });
  const report = lines.join('\n');
  if (navigator.clipboard) navigator.clipboard.writeText(report).catch(() => {});
  if (typeof addNotificationLog === "function") addNotificationLog(`Đã xuất & sao chép Báo cáo tiến độ tuần (${today})`);
  showToast("Đã sao chép Báo cáo tiến độ tuần vào bộ nhớ tạm!");
}

function addProjectNote(projId) {
  const input = document.getElementById(`proj-note-input-${projId}`);
  if (!input) return;
  const text = input.value.trim();
  if (!text) return;
  const proj = state.projects.find(p => p.id === projId);
  if (!proj) return;
  proj.notes = Array.isArray(proj.notes) ? proj.notes : [];
  proj.notes.unshift({
    id: "note-" + Date.now().toString().slice(-5),
    text,
    time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + ' • ' + new Date().toLocaleDateString('vi-VN')
  });
  saveStateStorage();
  renderMerchantWorkspaceBody();
  showToast("Đã lưu ghi chú dự án!");
}

let showCompletedProjects = false;
let showCompletedTasks = false;

function toggleCompletedProjectsAccordion() {
  showCompletedProjects = !showCompletedProjects;
  renderMerchantWorkspaceBody();
}

function toggleCompletedTasksAccordion() {
  showCompletedTasks = !showCompletedTasks;
  renderMerchantWorkspaceBody();
}

function archiveProjectToggle(projId, event) {
  if (event) event.stopPropagation();
  const proj = state.projects.find(p => p.id === projId);
  if (!proj) return;
  if (proj.is_archived || proj.progress >= 100) {
    proj.is_archived = false;
    if (proj.progress >= 100) proj.progress = 90;
    showToast("✓ Đã khôi phục dự án về danh sách Đang Triển Khai.");
  } else {
    proj.is_archived = true;
    proj.progress = 100;
    proj.stage = "GO-LIVE";
    proj.gate_step = 5;
    showToast("✓ Đã đánh dấu Hoàn Tất & chuyển dự án vào mục Lưu Trữ!");
  }
  saveStateStorage();
  updateAllKpis();
  renderMerchantWorkspaceBody();
}

function renderMerchantSubTabs() {
  // Đã tích hợp trực tiếp vào đầu Cột Trái trong renderMerchantWorkspaceBody()
}

function renderMerchantWorkspaceBody() {
  const container = document.getElementById("merchant-workspace-body");
  if (!container) return;

  const merchant = state.merchants.find(m => m.id === activeMerchantId) || state.merchants[0];
  if (!merchant) return;

  const merchantStakeholders = state.stakeholders.filter(s => s.merchant_id === merchant.id);
  const merchantFolders = state.folders.filter(f => f.merchant_id === merchant.id);
  const merchantProjects = state.projects.filter(p => p.merchant_id === merchant.id);

  // Build Sub-Tabs HTML (Đặt gọn trong Cột Trái)
  let subTabsHtml = `
    <button onclick="selectSubTab('OVERVIEW')" class="px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 shrink-0 ${
      activeSubTab === 'OVERVIEW' ? 'bg-teal-600 text-white shadow-2xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
    }">
      <i data-lucide="layout-dashboard" class="w-3.5 h-3.5"></i>
      <span>Tổng Quan</span>
    </button>
  `;
  merchantProjects.forEach(p => {
    const isTabActive = activeSubTab === p.id;
    const isDoneProj = p.is_archived || p.progress >= 100;
    subTabsHtml += `
      <button onclick="selectSubTab('${p.id}')" class="px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 shrink-0 ${
        isTabActive ? 'bg-teal-600 text-white shadow-2xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
      }">
        <i data-lucide="${isDoneProj ? 'check-circle-2' : 'folder'}" class="w-3.5 h-3.5 ${p.is_blocked ? 'text-rose-400 animate-pulse' : ''}"></i>
        <span class="max-w-[180px] truncate">${p.title}</span>
        ${p.is_blocked ? '<span class="w-1.5 h-1.5 rounded-full bg-rose-500"></span>' : ''}
      </button>
    `;
  });
  subTabsHtml += `
    <button onclick="openNewProjectModal()" class="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-slate-50 hover:bg-slate-100 text-teal-700 border border-dashed border-teal-300 transition flex items-center space-x-1 shrink-0">
      <i data-lucide="plus" class="w-3.5 h-3.5"></i>
      <span>Thêm Dự Án</span>
    </button>
  `;

  // CỘT PHẢI (4/12 = 33%): NHÂN SỰ 3 BÊN + THƯ MỤC MÁY TÍNH (TRA CỨU CỐ ĐỊNH)
  const rightColumnHtml = `
    <div class="lg:col-span-4 space-y-4">
      <!-- KHỐI TRA CỨU 1: NHÂN SỰ PHỤ TRÁCH 3 BÊN -->
      <div class="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        <div class="flex items-center justify-between pb-2 border-b border-slate-100">
          <div class="flex items-center space-x-2">
            <i data-lucide="users" class="w-4 h-4 text-teal-600"></i>
            <h4 class="text-xs font-black text-slate-800 uppercase tracking-wider">Nhân Sự Phụ Trách (${merchantStakeholders.length})</h4>
          </div>
          <button onclick="openNewStakeholderModal('${merchant.id}')" class="text-[11px] text-teal-600 font-bold hover:underline flex items-center">
            <i data-lucide="user-plus" class="w-3 h-3 mr-0.5"></i> Thêm
          </button>
        </div>

        <div class="space-y-2">
          ${merchantStakeholders.length > 0 ? merchantStakeholders.map(s => `
            <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2">
              <div class="min-w-0">
                <div class="flex items-center space-x-1.5">
                  <span class="text-[9px] font-extrabold px-1.5 py-0.2 rounded ${
                    s.group.includes('Chuỗi') ? 'bg-purple-100 text-purple-700' :
                    s.group.includes('Ngân Hàng') ? 'bg-blue-100 text-blue-700' : 'bg-teal-100 text-teal-800'
                  }">${s.group}</span>
                  <span class="text-xs font-bold text-slate-800 truncate">${s.name}</span>
                </div>
                <div class="text-[11px] text-slate-500 truncate mt-0.5">${s.role}</div>
                <div class="text-[11px] text-slate-700 font-semibold">${s.phone || 'Chưa có SĐT'}</div>
              </div>
              <div class="flex items-center space-x-1 shrink-0">
                <button onclick="openEditStakeholderModal('${s.id}')" class="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-500 hover:text-teal-600 transition" title="Sửa">
                  <i data-lucide="edit-3" class="w-3 h-3"></i>
                </button>
                ${s.phone ? `<a href="tel:${s.phone}" class="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-500 hover:text-teal-600 transition" title="Gọi"><i data-lucide="phone" class="w-3 h-3"></i></a>` : ''}
              </div>
            </div>
          `).join('') : `
            <div class="p-3 border border-dashed border-slate-300 rounded-xl text-center text-[11px] text-slate-400">
              Chưa có nhân sự. Bấm "+ Thêm" để lưu danh bạ 3 bên.
            </div>
          `}
        </div>

      </div>

      <!-- KHỐI TRA CỨU 2: HỒ SƠ & TÀI LIỆU DỰ ÁN -->

      <div class="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        <div class="flex items-center justify-between pb-2 border-b border-slate-100">
          <div class="flex items-center space-x-2">
            <i data-lucide="file-text" class="w-4 h-4 text-teal-600"></i>
            <h4 class="text-xs font-black text-slate-800 uppercase tracking-wider">Hồ Sơ & Tài Liệu Dự Án (${merchantFolders.length})</h4>
          </div>
          <button onclick="openNewFolderModal('${merchant.id}')" class="text-[11px] text-teal-600 font-bold hover:underline flex items-center">
            <i data-lucide="plus" class="w-3 h-3 mr-0.5"></i> Đính kèm liên kết tài liệu
          </button>
        </div>

        <div class="space-y-2">
          ${merchantFolders.length > 0 ? merchantFolders.map(f => `
            <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2">
              <div class="min-w-0">
                <div class="flex items-center gap-1.5">
                  <span class="text-xs font-bold text-slate-800 truncate">${f.title}</span>
                  ${f.badge ? `<span class="text-[9px] font-bold px-1.5 py-0.2 rounded bg-teal-50 text-teal-700 border border-teal-200 shrink-0">${f.badge}</span>` : ''}
                </div>
                <div class="text-[10px] font-mono text-slate-500 truncate mt-0.5">${f.file_name || f.path}</div>
              </div>
              <div class="flex items-center space-x-1 shrink-0">
                <a href="${f.path}" target="_blank" rel="noopener" onclick="return handleOpenFolderLink(event, '${f.id}')" class="px-2.5 py-1 bg-white hover:bg-teal-50 text-teal-700 border border-slate-200 rounded-lg text-[10px] font-bold transition whitespace-nowrap">
                  ${f.action_label || 'Mở tài liệu'}
                </a>
                <button onclick="openEditFolderModal('${f.id}')" class="p-1 text-slate-400 hover:text-teal-600" title="Sửa">
                  <i data-lucide="edit-3" class="w-3 h-3"></i>
                </button>
                <button onclick="deleteFolder('${f.id}')" class="p-1 text-slate-400 hover:text-rose-600" title="Xóa">
                  <i data-lucide="trash-2" class="w-3 h-3"></i>
                </button>
              </div>
            </div>
          `).join('') : `
            <div class="p-3 border border-dashed border-slate-300 rounded-xl text-center text-[11px] text-slate-400">
              Chưa có tài liệu số nào. Bấm "+ Đính kèm liên kết tài liệu" để thêm.
            </div>
          `}
        </div>

      </div>
    </div>
  `;

  // CỘT TRÁI (8/12 = 67%): HÀNH ĐỘNG & TIẾN ĐỘ
  let leftColumnHtml = "";

  if (activeSubTab === 'OVERVIEW') {
    const activeProjects = merchantProjects.filter(p => !p.is_archived && p.progress < 100);
    const completedProjects = merchantProjects.filter(p => p.is_archived || p.progress >= 100);

    const allMerchantTasks = state.tasks.filter(t => {
      const p = state.projects.find(proj => proj.id === t.project_id);
      return p && p.merchant_id === merchant.id;
    });
    const activeTasks = allMerchantTasks.filter(t => t.stage !== 'STAGE_DONE');
    const completedTasks = allMerchantTasks.filter(t => t.stage === 'STAGE_DONE');

    leftColumnHtml = `
      <div class="lg:col-span-8 space-y-4">
        <!-- HEADER CHUỖI TỐI GIẢN + SUB-TABS -->
        <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="flex items-center space-x-3.5 min-w-0">
              <button type="button" onclick="openMerchantLogoModal('${merchant.id}')" class="relative group shrink-0" title="Bấm để gắn hoặc đổi logo đối tác">
                ${renderMerchantAvatarHtml(merchant, "w-12 h-12 rounded-2xl shadow-sm", "text-xl")}
                <span class="absolute -bottom-1 -right-1 px-1.5 py-0.2 rounded-full bg-slate-900 text-white text-[9px] font-bold opacity-0 group-hover:opacity-100 transition">Logo</span>
              </button>
              <div class="min-w-0">
                <div class="flex items-center flex-wrap gap-2">
                  <h2 class="text-lg font-black text-slate-900 tracking-tight">${merchant.name}</h2>
                  ${(() => {
                    const hs = computeMerchantHealthScore(merchant);
                    return `<span class="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${hs.cls}" title="Điểm sức khỏe đối tác">Sức khỏe: ${hs.score}/100 • ${hs.label}</span>`;
                  })()}
                  ${getMerchantUrgentExpiryBadge(merchant)}
                </div>
                <p class="text-xs text-slate-500 mt-1" style="display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;">
                  <button type="button" onclick="editMerchantBrandName('${merchant.id}')" class="font-semibold text-indigo-700 hover:underline" title="Bấm để sửa Tên Thương Hiệu">Thương hiệu: ${merchant.brand_name || merchant.name}</button>
                  <span aria-hidden="true">•</span>
                  <button type="button" onclick="editMerchantTaxCode('${merchant.id}')" class="font-mono font-semibold text-slate-700 hover:text-teal-700 hover:underline" title="Bấm để cập nhật / copy MST">${merchant.tax_code ? `MST: ${merchant.tax_code}` : "+ Thêm MST"}</button>
                  <span aria-hidden="true">•</span>
                  <span>${merchant.industry}</span>
                  <span aria-hidden="true">•</span>
                  <strong class="text-teal-700">${merchant.expected_gmv}</strong>
                </p>
              </div>
            </div>
            <div class="flex items-center gap-2 shrink-0 relative">
              <button onclick="openNewTaskModalForMerchant('${merchant.id}')" class="px-3.5 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold transition flex items-center space-x-1.5 shadow-xs shrink-0">
                <i data-lucide="plus" class="w-4 h-4"></i>
                <span>Tạo Đầu Việc</span>
              </button>
              <button type="button" id="btn-merchant-more-menu" onclick="event.stopPropagation(); toggleMerchantMoreMenu();" aria-label="Thêm tác vụ đối tác" class="px-2.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition shrink-0">•••</button>
              <div id="merchant-more-menu-dropdown" style="top: calc(100% + 6px); right: 0; z-index: 60;" class="hidden absolute w-56 bg-white rounded-xl border border-slate-200 shadow-xl py-1.5 text-xs">
                <button type="button" onclick="openMerchantReportModal('${merchant.id}'); toggleMerchantMoreMenu(false);" class="w-full text-left px-3.5 py-2 hover:bg-slate-50 font-semibold text-teal-700">Báo cáo Zalo / Email</button>
                <button type="button" onclick="editMerchantName('${merchant.id}'); toggleMerchantMoreMenu(false);" class="w-full text-left px-3.5 py-2 hover:bg-slate-50 font-semibold text-slate-700">Đổi tên đối tác</button>
                <button type="button" onclick="editMerchantBrandName('${merchant.id}'); toggleMerchantMoreMenu(false);" class="w-full text-left px-3.5 py-2 hover:bg-slate-50 font-semibold text-slate-700">Tên thương hiệu (${merchant.brand_name || merchant.name})</button>
                <button type="button" onclick="editMerchantTaxCode('${merchant.id}'); toggleMerchantMoreMenu(false);" class="w-full text-left px-3.5 py-2 hover:bg-slate-50 font-semibold text-slate-700">${merchant.tax_code ? `Mã số thuế (${merchant.tax_code})` : '+ Thêm Mã số thuế'}</button>
                <button type="button" onclick="editMerchantContractExpiry('${merchant.id}'); toggleMerchantMoreMenu(false);" class="w-full text-left px-3.5 py-2 hover:bg-slate-50 font-semibold text-slate-700">${merchant.contract_expiry_date ? `Hạn HĐ (${merchant.contract_expiry_date})` : '+ Đặt hạn hợp đồng'}</button>
                <button type="button" onclick="editMerchantCommercialSpec('${merchant.id}'); toggleMerchantMoreMenu(false);" class="w-full text-left px-3.5 py-2 hover:bg-slate-50 font-semibold text-slate-700">Thông số TKPY / ACQ</button>
                <button type="button" onclick="editMerchantSharedWith('${merchant.id}'); toggleMerchantMoreMenu(false);" class="w-full text-left px-3.5 py-2 hover:bg-slate-50 font-semibold text-slate-700">Chia sẻ Team</button>
                <div class="my-1 border-t border-slate-100"></div>
                <button type="button" onclick="deleteMerchant('${merchant.id}'); toggleMerchantMoreMenu(false);" class="w-full text-left px-3.5 py-2 hover:bg-rose-50 font-semibold text-rose-600">Xóa chuỗi đối tác</button>
              </div>
            </div>
          </div>

          <!-- Sub-Tabs nội bộ Chuỗi -->
          <div class="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
            ${subTabsHtml}
          </div>
        </div>

        <!-- KHỐI 1: DỰ ÁN ĐANG TRIỂN KHAI -->
        <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
          <div class="flex items-center justify-between">
            <h4 class="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center space-x-2">
              <i data-lucide="rocket" class="w-4 h-4 text-teal-600"></i>
              <span>Dự Án Đang Triển Khai (${activeProjects.length})</span>
            </h4>
            <span class="text-[11px] text-slate-400">Click vào dự án để mở trang quản lý riêng</span>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            ${activeProjects.length > 0 ? activeProjects.map(p => `
              <div onclick="selectSubTab('${p.id}')" class="p-4 rounded-xl border ${p.is_blocked ? 'border-rose-300 bg-rose-50/20' : 'border-slate-200 bg-slate-50/50'} hover:border-teal-500 cursor-pointer transition space-y-2.5">
                <div class="flex items-center justify-between gap-2">
                  <span class="px-2 py-0.5 rounded text-[10px] font-extrabold ${p.stage.includes('UAT') ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-800'}">
                    ${p.stage}
                  </span>
                  <div class="flex items-center space-x-2">
                    <span class="text-xs font-black text-teal-700">${p.progress}%</span>
                    <button onclick="archiveProjectToggle('${p.id}', event)" class="text-[10px] px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-500 hover:text-emerald-700 hover:border-emerald-300 font-bold transition" title="Đánh dấu dự án đã Go-Live hoàn tất">
                      ✓ Xong
                    </button>
                  </div>
                </div>
                <h4 class="font-bold text-xs text-slate-900 leading-snug">${p.title}</h4>
                <div class="w-full bg-slate-200 rounded-full h-1.5">
                  <div class="bg-teal-600 h-1.5 rounded-full" style="width: ${p.progress}%"></div>
                </div>
                <div class="text-[11px] text-slate-500 flex items-center justify-between">
                  <span class="truncate mr-2">${p.milestone_name}</span>
                  <span class="shrink-0 font-semibold">${p.due_date}</span>
                </div>
                ${p.is_blocked ? `<div class="text-[10px] font-bold text-rose-600 bg-rose-50 px-2 py-1 rounded border border-rose-200 truncate">⚠ ${p.blocker_reason}</div>` : ''}
              </div>
            `).join('') : `
              <div class="col-span-2 p-4 border border-dashed border-slate-200 rounded-xl text-center text-xs text-slate-400">
                Tất cả dự án của chuỗi này đã Go-Live hoàn tất! (Xem bên dưới)
              </div>
            `}
          </div>

          <!-- NGĂN THU GỌN DỰ ÁN ĐÃ HOÀN THÀNH / GO-LIVE -->
          ${completedProjects.length > 0 ? `
            <div class="pt-2 border-t border-slate-100">
              <button onclick="toggleCompletedProjectsAccordion()" class="text-xs font-bold text-slate-500 hover:text-emerald-700 flex items-center space-x-1.5 transition">
                <i data-lucide="${showCompletedProjects ? 'chevron-down' : 'chevron-right'}" class="w-3.5 h-3.5"></i>
                <span>✓ Dự án đã Go-Live / Hoàn thành (${completedProjects.length})</span>
              </button>
              ${showCompletedProjects ? `
                <div class="mt-2.5 grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  ${completedProjects.map(p => `
                    <div onclick="selectSubTab('${p.id}')" class="p-3 rounded-xl border border-emerald-200 bg-emerald-50/40 hover:border-emerald-400 cursor-pointer flex items-center justify-between gap-2">
                      <div class="min-w-0">
                        <div class="text-xs font-bold text-emerald-900 truncate">${p.title}</div>
                        <div class="text-[10px] text-emerald-700">100% Go-Live • ${p.due_date}</div>
                      </div>
                      <button onclick="archiveProjectToggle('${p.id}', event)" class="shrink-0 text-[10px] px-2 py-1 bg-white border border-emerald-200 text-slate-600 hover:text-amber-700 rounded-lg font-bold">
                        Mở lại
                      </button>
                    </div>
                  `).join('')}
                </div>
              ` : ''}
            </div>
          ` : ''}
        </div>

        <!-- KHỐI 2: ĐẦU VIỆC CẦN XỬ LÝ (TÁCH RÕ ACTIVE VS COMPLETED) -->
        <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
          <div class="flex items-center justify-between">
            <h4 class="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center space-x-2">
              <i data-lucide="check-square" class="w-4 h-4 text-teal-600"></i>
              <span>Đầu Việc Cần Xử Lý (${activeTasks.length})</span>
            </h4>
            <button onclick="openNewTaskModalForMerchant('${merchant.id}')" class="text-xs text-teal-600 font-bold hover:underline">+ Thêm việc</button>
          </div>

          <div class="space-y-2">
            ${activeTasks.length > 0 ? activeTasks.map(t => {
              const proj = state.projects.find(p => p.id === t.project_id);
              return `
                <div class="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3 hover:border-teal-300 transition">
                  <div class="flex items-center space-x-3 min-w-0">
                    <input type="checkbox" onchange="toggleTaskDone('${t.id}')" class="w-4 h-4 accent-teal-600 rounded cursor-pointer shrink-0">
                    <div class="min-w-0">
                      <div class="text-xs font-bold text-slate-800 truncate">${t.title}</div>
                      <div class="text-[10px] text-slate-400 mt-0.5 truncate">
                        ${proj ? proj.title : 'Chung'} • PIC: <strong class="text-slate-600">${t.pic}</strong> • Hạn: <strong class="${t.is_overdue ? 'text-rose-600' : 'text-slate-600'}">${t.due_date}</strong>
                      </div>
                    </div>
                  </div>
                  <div class="flex items-center space-x-1.5 shrink-0">
                    <span class="px-2 py-0.5 rounded text-[9px] font-extrabold ${
                      t.priority === 'KHẨN CẤP' ? 'bg-rose-100 text-rose-700' :
                      t.priority === 'CAO' ? 'bg-amber-100 text-amber-700' : 'bg-slate-200 text-slate-700'
                    }">${t.priority}</span>
                    <button onclick="openEditTaskModal('${t.id}')" class="p-1 text-slate-400 hover:text-teal-600" title="Sửa"><i data-lucide="edit-3" class="w-3.5 h-3.5"></i></button>
                    <button onclick="deleteTask('${t.id}')" class="p-1 text-slate-400 hover:text-rose-600" title="Xóa"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                  </div>
                </div>
              `;
            }).join('') : `
              <div class="p-4 border border-dashed border-slate-200 rounded-xl text-center text-xs text-slate-400">
                Không có đầu việc nào đang chờ xử lý!
              </div>
            `}
          </div>

          <!-- NGĂN THU GỌN ĐẦU VIỆC ĐÃ HOÀN THÀNH -->
          ${completedTasks.length > 0 ? `
            <div class="pt-2 border-t border-slate-100">
              <button onclick="toggleCompletedTasksAccordion()" class="text-xs font-bold text-slate-500 hover:text-emerald-700 flex items-center space-x-1.5 transition">
                <i data-lucide="${showCompletedTasks ? 'chevron-down' : 'chevron-right'}" class="w-3.5 h-3.5"></i>
                <span>✓ Đã hoàn thành (${completedTasks.length})</span>
              </button>
              ${showCompletedTasks ? `
                <div class="mt-2 space-y-1.5">
                  ${completedTasks.map(t => `
                    <div class="px-3 py-2 rounded-xl bg-emerald-50/40 border border-emerald-200/70 flex items-center justify-between gap-2">
                      <div class="flex items-center space-x-2.5 min-w-0">
                        <input type="checkbox" checked onchange="toggleTaskDone('${t.id}')" class="w-3.5 h-3.5 accent-emerald-600 rounded cursor-pointer shrink-0">
                        <span class="text-xs font-semibold text-slate-400 line-through truncate">${t.title}</span>
                      </div>
                      <button onclick="deleteTask('${t.id}')" class="p-1 text-slate-400 hover:text-rose-600 shrink-0" title="Xóa"><i data-lucide="trash-2" class="w-3 h-3"></i></button>
                    </div>
                  `).join('')}
                </div>
              ` : ''}
            </div>
          ` : ''}
        </div>

      </div>
    `;
  } else {
    // TRANG RIÊNG CỦA 1 DỰ ÁN CỤ THỂ
    const project = state.projects.find(p => p.id === activeSubTab);
    if (!project) return;

    const projectTasks = state.tasks.filter(t => t.project_id === project.id);
    const activeProjTasks = projectTasks.filter(t => t.stage !== 'STAGE_DONE');
    const completedProjTasks = projectTasks.filter(t => t.stage === 'STAGE_DONE');
    const isDoneProj = project.is_archived || project.progress >= 100;

    leftColumnHtml = `
      <div class="lg:col-span-8 space-y-4">
        <!-- HEADER & SUB-TABS -->
        <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div class="flex flex-wrap items-center gap-1.5">
              ${subTabsHtml}
            </div>
            <div class="flex items-center space-x-2">
              <button onclick="archiveProjectToggle('${project.id}', event)" class="px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                isDoneProj ? 'bg-emerald-50 text-emerald-700 border-emerald-300' : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-emerald-50 hover:text-emerald-700'
              }">
                ${isDoneProj ? '✓ Đã Go-Live (Mở lại)' : '✓ Đánh Dấu Hoàn Tất'}
              </button>
              <button onclick="openEditProjectModal('${project.id}')" class="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition">
                Sửa Dự Án
              </button>
            </div>
          </div>

          <!-- CHI TIẾT DỰ ÁN -->
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span class="px-2 py-0.5 rounded text-[10px] font-extrabold ${isDoneProj ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'}">
                ${project.stage}
              </span>
              <h3 class="text-base font-black text-slate-900 mt-1">${project.title}</h3>
              <p class="text-xs text-slate-500 mt-0.5">Mốc hiện tại: <strong class="text-slate-700">${project.milestone_name}</strong> • Hạn: <strong>${project.due_date}</strong></p>
            </div>
            <div class="flex items-center space-x-3 shrink-0">
              <div class="text-right">
                <div class="text-xs font-black text-teal-700">${project.progress}%</div>
                <div class="w-24 bg-slate-100 rounded-full h-2 mt-1"><div class="bg-teal-600 h-2 rounded-full" style="width: ${project.progress}%"></div></div>
              </div>
              <button onclick="toggleBlocker('${project.id}')" class="px-2.5 py-1.5 rounded-xl text-xs font-bold border transition ${
                project.is_blocked ? 'bg-rose-100 text-rose-700 border-rose-300' : 'bg-slate-100 text-slate-600 border-slate-200'
              }">
                ${project.is_blocked ? 'Đang vướng mắc' : 'Báo vướng mắc'}
              </button>
            </div>
          </div>

          ${project.is_blocked ? `
            <div class="p-3 rounded-xl bg-rose-50 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div class="text-xs text-rose-800 font-semibold">⚠ Vướng mắc: ${project.blocker_reason} (${project.blocker_owner})</div>
              <button onclick="handlePingPIC('${merchant.name}', '${project.title}', '${project.blocker_reason}')" class="shrink-0 px-3 py-1.5 bg-slate-700 hover:bg-slate-800 text-white rounded-lg text-xs font-bold transition">
                Liên hệ Zalo
              </button>
            </div>
          ` : ''}
        </div>

        <!-- TASKS RIÊNG CỦA DỰ ÁN -->
        <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
          <div class="flex items-center justify-between">
            <h4 class="text-xs font-black text-slate-800 uppercase tracking-wider">Đầu Việc Cần Làm (${activeProjTasks.length})</h4>
            <button onclick="openNewTaskModalForProject('${project.id}')" class="px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold transition">
              + Thêm đầu việc
            </button>
          </div>

          <div class="space-y-2">
            ${activeProjTasks.length > 0 ? activeProjTasks.map(t => `
              <div class="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3">
                <div class="flex items-center space-x-3 min-w-0">
                  <input type="checkbox" onchange="toggleTaskDone('${t.id}')" class="w-4 h-4 accent-teal-600 rounded cursor-pointer shrink-0">
                  <div class="min-w-0">
                    <div class="text-xs font-bold text-slate-800 truncate">${t.title}</div>
                    <div class="text-[10px] text-slate-400 mt-0.5">Phụ trách: <strong class="text-slate-600">${t.pic}</strong> • Hạn: <strong class="${t.is_overdue ? 'text-rose-600' : 'text-slate-600'}">${t.due_date}</strong></div>
                  </div>
                </div>
                <div class="flex items-center space-x-1.5 shrink-0">
                  <span class="px-2 py-0.5 rounded text-[9px] font-extrabold ${t.priority === 'KHẨN CẤP' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'}">${t.priority}</span>
                  <button onclick="openEditTaskModal('${t.id}')" class="p-1 text-slate-400 hover:text-teal-600"><i data-lucide="edit-3" class="w-3.5 h-3.5"></i></button>
                  <button onclick="deleteTask('${t.id}')" class="p-1 text-slate-400 hover:text-rose-600"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                </div>
              </div>
            `).join('') : `
              <div class="p-4 border border-dashed border-slate-200 rounded-xl text-center text-xs text-slate-400">
                Chưa có đầu việc nào đang chờ xử lý trong dự án này.
              </div>
            `}
          </div>

          ${completedProjTasks.length > 0 ? `
            <div class="pt-2 border-t border-slate-100">
              <button onclick="toggleCompletedTasksAccordion()" class="text-xs font-bold text-slate-500 hover:text-emerald-700 flex items-center space-x-1.5">
                <i data-lucide="${showCompletedTasks ? 'chevron-down' : 'chevron-right'}" class="w-3.5 h-3.5"></i>
                <span>✓ Đã hoàn thành (${completedProjTasks.length})</span>
              </button>
              ${showCompletedTasks ? `
                <div class="mt-2 space-y-1.5">
                  ${completedProjTasks.map(t => `
                    <div class="px-3 py-2 rounded-xl bg-emerald-50/40 border border-emerald-200/70 flex items-center justify-between gap-2">
                      <div class="flex items-center space-x-2.5 min-w-0">
                        <input type="checkbox" checked onchange="toggleTaskDone('${t.id}')" class="w-3.5 h-3.5 accent-emerald-600 rounded cursor-pointer shrink-0">
                        <span class="text-xs font-semibold text-slate-400 line-through truncate">${t.title}</span>
                      </div>
                      <button onclick="deleteTask('${t.id}')" class="p-1 text-slate-400 hover:text-rose-600 shrink-0"><i data-lucide="trash-2" class="w-3 h-3"></i></button>
                    </div>
                  `).join('')}
                </div>
              ` : ''}
            </div>
          ` : ''}
        </div>

        <!-- NHẬT KÝ TRAO ĐỔI & GHI CHÚ DỰ ÁN -->
        <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
          <div class="flex items-center justify-between">
            <h4 class="text-xs font-black text-slate-800 uppercase tracking-wider">Nhật Ký Trao Đổi & Ghi Chú Dự Án (${(project.notes || []).length})</h4>
          </div>
          <form onsubmit="event.preventDefault(); addProjectNote('${project.id}')" class="flex items-center gap-2">
            <input id="proj-note-input-${project.id}" type="text" placeholder="Ghi nhanh nội dung vừa chốt với đối tác / ngân hàng..." class="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:border-teal-500 focus:bg-white transition" />
            <button type="submit" class="px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold shrink-0 transition">+ Lưu ghi chú</button>
          </form>
          <div class="space-y-2">
            ${(project.notes && project.notes.length > 0) ? project.notes.map(n => `
              <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-start justify-between gap-2 text-xs">
                <span class="text-slate-700 font-medium">${n.text}</span>
                <span class="text-[10px] text-slate-400 font-mono shrink-0">${n.time}</span>
              </div>
            `).join('') : `<div class="text-[11px] text-slate-400 text-center py-2">Chưa có ghi chú trao đổi nào cho dự án này.</div>`}
          </div>
        </div>
      </div>
    `;
  }

  container.innerHTML = leftColumnHtml + rightColumnHtml;
  lucide.createIcons();
}

// Copy đường dẫn thư mục cục bộ
function copyLocalPath(path) {
  navigator.clipboard.writeText(path).then(() => {
    showToast(`✓ Đã copy đường dẫn: "${path}"! Dán vào Terminal hoặc Cmd+Shift+G trong Finder để mở.`);
  }).catch(err => {
    console.error(err);
  });
}

// -------------------------------------------------------------
// 5. PING PIC SLA LOGIC
// -------------------------------------------------------------
function handlePingPIC(merchantName, projectTitle, reason) {
  const m = state.merchants.find(item => item.name === merchantName);
  const pic = m ? state.stakeholders.find(s => s.merchant_id === m.id && s.phone) : null;
  const phone = pic ? pic.phone.replace(/[^0-9]/g, "") : "";
  const zaloUrl = phone ? `https://zalo.me/${phone}` : "https://zalo.me";

  const template = `[BRYAN PORTAL - TRAO ĐỔI TIẾN ĐỘ DỰ ÁN]
Kính gửi anh/chị phụ trách dự án ${merchantName},
Dự án "${projectTitle}" hiện đang có điểm nghẽn cần phối hợp xử lý:
- Nội dung: ${reason}
Nhờ team hỗ trợ kiểm tra sớm giúp Bryan trong hôm nay để kịp tiến độ chung nhé!`;

  if (navigator.clipboard) navigator.clipboard.writeText(template).catch(() => {});
  window.open(zaloUrl, "_blank", "noopener");
  if (typeof addNotificationLog === "function") addNotificationLog(`Đã mở liên hệ Zalo đối tác ${merchantName}: "${reason}"`);
  showToast("Đã mở Zalo & sao chép sẵn nội dung trao đổi!");
}

function toggleMerchantMoreMenu(forceState) {
  const menu = document.getElementById("merchant-more-menu-dropdown");
  if (!menu) return;
  if (typeof forceState === "boolean") menu.classList.toggle("hidden", !forceState);
  else menu.classList.toggle("hidden");
}

function getMerchantUrgentExpiryBadge(merchant) {
  if (!merchant || !merchant.contract_expiry_date) return "";
  const parts = merchant.contract_expiry_date.split("-");
  if (parts.length !== 3) return "";
  const exp = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  const now = new Date();
  const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysLeft = Math.round((exp - todayMid) / 86400000);
  if (daysLeft > 30) return "";
  const txt = daysLeft < 0 ? `Quá hạn HĐ ${Math.abs(daysLeft)}d` : (daysLeft === 0 ? "Hết hạn HĐ hôm nay" : `Hết hạn HĐ còn ${daysLeft}d`);
  return `<button type="button" onclick="openMerchantReportModal('${merchant.id}', 'RENEWAL')" class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300 hover:bg-amber-200 transition">${txt}</button>`;
}


;

/* === js/project-modals.js === */
// Merchant, Project, Task, Stakeholder & Folder Modals
function compressImageToWebp96(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Không đọc được file ảnh"));
    reader.onload = (ev) => {
      const img = new Image();
      img.onerror = () => reject(new Error("File không phải ảnh hợp lệ"));
      img.onload = () => {
        const size = 96;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        ctx.clearRect(0, 0, size, size);
        const scale = Math.min(size / img.width, size / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        const dataUrl = canvas.toDataURL("image/webp", 0.82);
        resolve(dataUrl);
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });
}

let activeLogoMerchantId = null;

function ensureMerchantLogoModal() {
  if (document.getElementById("modal-merchant-logo")) return;
  const div = document.createElement("div");
  div.id = "modal-merchant-logo";
  div.className = "hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4";
  div.innerHTML = `
    <div class="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
      <div class="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
        <h3 id="logo-modal-title" class="text-sm font-black">Cập Nhật Logo Đối Tác</h3>
        <button onclick="closeMerchantLogoModal()" class="text-slate-300 hover:text-white text-sm">✕</button>
      </div>
      <div class="p-5 space-y-4 text-xs">
        <div class="flex items-center space-x-3">
          <div id="logo-modal-preview"></div>
          <div class="text-[11px] text-slate-500">
            Ảnh tải lên sẽ tự động nén về chuẩn <strong>96×96px WebP</strong> (~2–4 KB) để không làm nặng bộ nhớ khi lên 50–100+ đối tác.
          </div>
        </div>

        <div>
          <label class="block text-[11px] font-bold text-slate-700 mb-1">Cách 1: Dán Link Ảnh hoặc Tên Miền Website (Tốn 0 KB)</label>
          <input id="logo-url-input" oninput="previewMerchantLogoUrl(this.value)" type="text" placeholder="VD: highlandscoffee.com.vn hoặc https://..." class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none focus:border-teal-500" />
        </div>

        <div>
          <label class="block text-[11px] font-bold text-slate-700 mb-1">Cách 2: Tải File Logo Từ Máy (Tự nén 96×96px)</label>
          <input id="logo-file-input" onchange="handleMerchantLogoFileSelect(this)" type="file" accept="image/*" class="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-bold file:bg-teal-50 file:text-teal-700 hover:file:bg-teal-100 cursor-pointer" />
        </div>
      </div>
      <div class="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 text-xs">
        <button type="button" onclick="clearMerchantLogo()" class="px-3 py-1.5 text-rose-600 hover:bg-rose-50 rounded-xl font-bold transition">Gỡ logo</button>
        <div class="flex items-center gap-2">
          <button type="button" onclick="closeMerchantLogoModal()" class="px-3.5 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-xl font-bold transition">Hủy</button>
          <button type="button" onclick="saveMerchantLogo()" class="px-4 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-bold transition">Lưu Logo</button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(div);
}

let pendingLogoDataUrl = "";

function normalizeLogoUrlInput(raw) {
  const val = (raw || "").trim();
  if (!val) return "";
  if (val.startsWith("http://") || val.startsWith("https://") || val.startsWith("data:image/")) {
    return val;
  }
  // Nếu nhập tên miền (VD: highlandscoffee.com.vn) -> Tự lấy logo qua Favicon HD 128px
  const domain = val.replace(/^www\./i, "").split("/")[0];
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`;
}

function openMerchantLogoModal(mId) {
  ensureMerchantLogoModal();
  const m = state.merchants.find(item => item.id === mId);
  if (!m) return;
  activeLogoMerchantId = mId;
  pendingLogoDataUrl = m.logo_url || "";
  document.getElementById("logo-modal-title").textContent = `Logo Đối Tác • ${m.name}`;
  document.getElementById("logo-url-input").value = (m.logo_url && !m.logo_url.startsWith("data:")) ? m.logo_url : "";
  document.getElementById("logo-file-input").value = "";
  document.getElementById("logo-modal-preview").innerHTML = renderMerchantAvatarHtml(m, "w-14 h-14 rounded-2xl", "text-xl");
  document.getElementById("modal-merchant-logo").classList.remove("hidden");
}

function previewMerchantLogoUrl(raw) {
  const m = state.merchants.find(item => item.id === activeLogoMerchantId);
  if (!m) return;
  pendingLogoDataUrl = normalizeLogoUrlInput(raw);
  document.getElementById("logo-modal-preview").innerHTML = renderMerchantAvatarHtml({ ...m, logo_url: pendingLogoDataUrl }, "w-14 h-14 rounded-2xl", "text-xl");
}

async function handleMerchantLogoFileSelect(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  try {
    const compressed = await compressImageToWebp96(file);
    pendingLogoDataUrl = compressed;
    const m = state.merchants.find(item => item.id === activeLogoMerchantId);
    if (m) {
      document.getElementById("logo-modal-preview").innerHTML = renderMerchantAvatarHtml({ ...m, logo_url: compressed }, "w-14 h-14 rounded-2xl", "text-xl");
    }
    showToast(`Đã nén logo còn ~${Math.round(compressed.length / 1024)} KB (96×96 WebP)!`);
  } catch (err) {
    showToast(err.message || "Không xử lý được ảnh", true);
  }
}

function clearMerchantLogo() {
  const m = state.merchants.find(item => item.id === activeLogoMerchantId);
  if (!m) return;
  m.logo_url = "";
  pendingLogoDataUrl = "";
  saveStateStorage();
  closeMerchantLogoModal();
  renderMerchantPillsBar();
  renderMerchantDirectoryPanel();
  renderMerchantWorkspaceBody();
  showToast("Đã gỡ logo đối tác.");
}

function saveMerchantLogo() {
  const m = state.merchants.find(item => item.id === activeLogoMerchantId);
  if (!m) return;
  const urlVal = document.getElementById("logo-url-input").value.trim();
  if (urlVal && !pendingLogoDataUrl.startsWith("data:")) {
    pendingLogoDataUrl = normalizeLogoUrlInput(urlVal);
  }
  m.logo_url = pendingLogoDataUrl;
  saveStateStorage();
  closeMerchantLogoModal();
  renderMerchantPillsBar();
  renderMerchantDirectoryPanel();
  renderMerchantWorkspaceBody();
  showToast("Đã lưu logo đối tác!");
}

function closeMerchantLogoModal() {
  document.getElementById("modal-merchant-logo")?.classList.add("hidden");
}

/** Opens a two-field modal to edit both legal name (Tên pháp nhân) and brand name (Tên thương hiệu). */
function editMerchantName(mId) {
  const m = state.merchants.find(item => item.id === mId);
  if (!m) return;
  const existing = document.getElementById("merchant-identity-modal");
  if (existing) existing.remove();

  const modal = document.createElement("div");
  modal.id = "merchant-identity-modal";
  modal.className = "fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4";
  modal.innerHTML = `
    <div class="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md p-5 space-y-4">
      <div class="flex items-center justify-between">
        <h3 class="text-sm font-extrabold text-slate-900">Đổi tên chuỗi đối tác</h3>
        <button type="button" onclick="document.getElementById('merchant-identity-modal')?.remove()" class="text-slate-400 hover:text-slate-700 text-sm font-bold px-2 py-1">✕</button>
      </div>
      <div class="space-y-3 text-xs">
        <div>
          <label class="block font-bold text-slate-700 mb-1">Tên pháp nhân *</label>
          <input id="edit-merchant-legal-input" type="text" value="${(m.name || "").replace(/"/g, "&quot;")}" class="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-teal-500 outline-none font-semibold text-slate-900" placeholder="VD: CÔNG TY TNHH TM - DV WATCHVN" />
        </div>
        <div>
          <label class="block font-bold text-slate-700 mb-1">Tên thương hiệu (dùng sinh mã TKVH)</label>
          <input id="edit-merchant-brand-input" type="text" value="${(m.brand_name || "").replace(/"/g, "&quot;")}" class="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-teal-500 outline-none font-semibold text-slate-900" placeholder="VD: WATCHVN" />
          <p class="text-[11px] text-slate-500 mt-1">Mã TKVH sẽ sinh theo chuẩn <code class="font-mono font-bold text-teal-700">PY7_&lt;THƯƠNG_HIỆU&gt;_POS|PGW</code></p>
        </div>
      </div>
      <div class="flex items-center justify-end gap-2 pt-2">
        <button type="button" onclick="document.getElementById('merchant-identity-modal')?.remove()" class="px-3.5 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-bold">Hủy</button>
        <button type="button" onclick="saveMerchantIdentityModal('${m.id}')" class="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold">Lưu thay đổi</button>
      </div>
    </div>
  `;
  modal.addEventListener("click", (e) => { if (e.target === modal) modal.remove(); });
  document.body.appendChild(modal);
  document.getElementById("edit-merchant-legal-input")?.focus();
}

/** Saves legal name and brand name from the merchant identity modal and refreshes TKVH. */
function saveMerchantIdentityModal(mId) {
  const m = state.merchants.find(item => item.id === mId);
  if (!m) return;
  const legalVal = (document.getElementById("edit-merchant-legal-input")?.value || "").trim();
  const brandVal = (document.getElementById("edit-merchant-brand-input")?.value || "").trim();
  if (!legalVal) {
    showToast("Tên pháp nhân không được để trống.", true);
    return;
  }
  const oldName = m.name;
  m.name = legalVal;
  m.brand_name = brandVal || legalVal;
  m.avatar_letter = (brandVal || legalVal).charAt(0).toUpperCase();
  const mProjs = (state.projects || []).filter(p => p.merchant_id === m.id);
  delete m.tkvh;
  m.tkvh = getMerchantTkvhCode(m, mProjs);

  document.getElementById("merchant-identity-modal")?.remove();
  saveStateStorage();
  renderMerchantPillsBar();
  renderMerchantDirectoryPanel();
  renderMerchantWorkspaceBody();
  if (typeof renderDashboardProjectsProgress === "function") renderDashboardProjectsProgress();
  if (typeof renderTasksMainView === "function") renderTasksMainView();
  if (typeof renderCalendarView === "function") renderCalendarView();
  if (typeof addNotificationLog === "function") addNotificationLog(`Đã cập nhật chuỗi "${oldName}" → Pháp nhân: "${m.name}", Thương hiệu: "${m.brand_name}"`);
  showToast(`✓ Đã cập nhật Pháp nhân & Thương hiệu (${m.tkvh})!`);
}

function deleteMerchant(mId, event) {
  if (event) event.stopPropagation();
  const m = state.merchants.find(item => item.id === mId);
  if (!m) return;

  if (!confirm(`Bạn có chắc muốn xóa chuỗi "${m.name}" cùng toàn bộ dự án, đầu việc và hồ sơ liên quan?`)) {
    return;
  }

  const projIds = new Set(state.projects.filter(p => p.merchant_id === mId).map(p => p.id));
  state.merchants = state.merchants.filter(item => item.id !== mId);
  state.projects = state.projects.filter(p => p.merchant_id !== mId);
  state.tasks = state.tasks.filter(t => !projIds.has(t.project_id));
  state.stakeholders = state.stakeholders.filter(s => s.merchant_id !== mId);
  state.folders = state.folders.filter(f => f.merchant_id !== mId);

  if (activeMerchantId === mId) {
    activeMerchantId = state.merchants[0]?.id || "";
    activeSubTab = "OVERVIEW";
  }

  saveStateStorage();
  updateAllKpis();
  renderMerchantPillsBar();
  renderMerchantDirectoryPanel();
  renderMerchantWorkspaceBody();
  if (typeof renderDashboardProjectsProgress === "function") renderDashboardProjectsProgress();
  if (typeof renderDashboardBlockers === "function") renderDashboardBlockers();
  if (typeof renderDashboardQuickTasks === "function") renderDashboardQuickTasks();
  if (typeof renderTasksMainView === "function") renderTasksMainView();
  if (typeof renderCalendarView === "function") renderCalendarView();
  if (typeof updateNotificationDot === "function") updateNotificationDot();
  if (typeof addNotificationLog === "function") addNotificationLog(`Đã xóa chuỗi đối tác "${m.name}"`);
  showToast(`Đã xóa chuỗi đối tác "${m.name}".`);
}

function editMerchantBrandName(mId) {
  const m = state.merchants.find(item => item.id === mId);
  if (!m) return;
  const nextBrand = prompt(`Nhập Tên Thương Hiệu cho ${m.name} (dùng tạo mã TKVH):`, m.brand_name || m.name);
  if (nextBrand === null) return;
  const trimmed = nextBrand.trim();
  if (!trimmed) return;
  m.brand_name = trimmed;
  const mProjs = (state.projects || []).filter(p => p.merchant_id === m.id);
  delete m.tkvh;
  m.tkvh = getMerchantTkvhCode(m, mProjs);
  saveStateStorage();
  renderMerchantDirectoryPanel();
  renderMerchantWorkspaceBody();
  showToast(`Đã cập nhật Tên Thương Hiệu: "${trimmed}"`);
}

function editMerchantSharedWith(mId) {
  const m = state.merchants.find(x => x.id === mId);
  if (!m) return;
  if (m._shared) {
    showToast(`Chuỗi này đang được chia sẻ từ ${m._shared_owner || "đồng nghiệp"}.`, true);
    return;
  }
  const val = prompt("Nhập các Email đồng nghiệp cùng theo dõi chuỗi (cách nhau bằng dấu phẩy):", m.shared_with || "");
  if (val === null) return;
  m.shared_with = val.trim().toLowerCase();
  saveStateStorage();
  renderMerchantWorkspaceBody();
  showToast(m.shared_with ? `✓ Đã chia sẻ chuỗi ${m.name} tới: ${m.shared_with}` : "Đã tắt chia sẻ chuỗi.");
}

function editMerchantCommercialSpec(mId) {
  const m = state.merchants.find(x => x.id === mId);
  if (!m) return;
  const spec = m.commercial_spec || {};
  const acqBank = prompt("Ngân hàng thanh toán (ACQ Bank):", spec.acqBank || "Pvcombank / VietinBank");
  if (acqBank === null) return;
  m.commercial_spec = {
    ...spec,
    acqBank: acqBank.trim()
  };
  saveStateStorage();
  renderMerchantWorkspaceBody();
  showToast(`✓ Đã cập nhật ACQ Bank cho ${m.name}!`);
}

function editMerchantContractExpiry(mId) {
  const m = state.merchants.find(item => item.id === mId);
  if (!m) return;
  const current = m.contract_expiry_date || "2027-11-21";
  const nextVal = prompt(`Nhập ngày hết hạn hợp đồng cho ${m.name} (YYYY-MM-DD, hệ thống sẽ tự nhắc gia hạn trước 30 ngày):`, current);
  if (nextVal === null) return;
  const trimmed = nextVal.trim();
  if (trimmed && !/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    showToast("Vui lòng nhập đúng định dạng YYYY-MM-DD (VD: 2027-11-21)", true);
    return;
  }
  m.contract_expiry_date = trimmed;
  saveStateStorage();
  renderMerchantWorkspaceBody();
  if (typeof updateNotificationDot === "function") updateNotificationDot();
  showToast(trimmed ? `Đã đặt hạn hợp đồng ${m.name}: ${trimmed} (nhắc trước 30 ngày)!` : "Đã xóa ngày hết hạn hợp đồng.");
}

// -------------------------------------------------------------
// 7. MODALS QUẢN LÝ CRUD (TASK, PROJECT, STAKEHOLDER, FOLDER)
// -------------------------------------------------------------

// TASK MODAL
let activeTaskModalSubtasks = [];

function renderTaskModalSubtasks() {
  const listEl = document.getElementById("task-subtasks-list");
  const countEl = document.getElementById("task-subtasks-count");
  if (countEl) {
    const doneCnt = activeTaskModalSubtasks.filter(s => s.done).length;
    countEl.textContent = `${doneCnt}/${activeTaskModalSubtasks.length} mục`;
  }
  if (!listEl) return;
  if (activeTaskModalSubtasks.length === 0) {
    listEl.innerHTML = `<div class="text-[11px] text-slate-400 italic">Chưa có checklist việc con.</div>`;
    return;
  }
  listEl.innerHTML = activeTaskModalSubtasks.map((st, idx) => `
    <div class="flex items-center justify-between gap-2 bg-white px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs">
      <label class="flex items-center gap-2 min-w-0 flex-1 cursor-pointer">
        <input type="checkbox" ${st.done ? "checked" : ""} onchange="toggleTaskModalSubtask(${idx})" class="w-3.5 h-3.5 accent-teal-600 rounded shrink-0" />
        <span class="truncate ${st.done ? "line-through text-slate-400" : "text-slate-800 font-medium"}">${st.title}</span>
      </label>
      <button type="button" onclick="removeTaskModalSubtask(${idx})" class="text-slate-400 hover:text-rose-600 text-xs px-1">✕</button>
    </div>
  `).join("");
}

function addTaskModalSubtask() {
  const inp = document.getElementById("task-subtask-new-input");
  const val = (inp?.value || "").trim();
  if (!val) return;
  activeTaskModalSubtasks.push({ id: "sub-" + Date.now().toString().slice(-4), title: val, done: false });
  if (inp) inp.value = "";
  renderTaskModalSubtasks();
}

function toggleTaskModalSubtask(idx) {
  if (!activeTaskModalSubtasks[idx]) return;
  activeTaskModalSubtasks[idx].done = !activeTaskModalSubtasks[idx].done;
  renderTaskModalSubtasks();
}

function removeTaskModalSubtask(idx) {
  activeTaskModalSubtasks.splice(idx, 1);
  renderTaskModalSubtasks();
}

function openNewTaskModal() {
  document.getElementById("modal-task-title-text").textContent = "Tạo Đầu Việc Mới";
  document.getElementById("task-id-hidden").value = "";
  document.getElementById("task-title-input").value = "";
  document.getElementById("task-pic-input").value = "Bryan";
  const ballSel = document.getElementById("task-ball-select");
  if (ballSel) ballSel.value = "INTERNAL";
  activeTaskModalSubtasks = [];
  const subInp = document.getElementById("task-subtask-new-input");
  if (subInp) subInp.value = "";
  renderTaskModalSubtasks();
  document.getElementById("task-priority-select").value = "TRUNG BÌNH";
  document.getElementById("task-stage-select").value = "STAGE_TODO";
  document.getElementById("task-due-date-input").value = typeof getTodayIsoDate === "function" ? getTodayIsoDate() : new Date().toISOString().slice(0, 10);
  
  const sel = document.getElementById("task-project-select");
  const activeProjs = state.projects.filter(p => !p.is_archived && (p.progress || 0) < 100);
  sel.innerHTML = `<option value="">[Nội bộ Bryan] Việc cá nhân / Nội bộ</option>` + activeProjs.map(p => {
    const m = state.merchants.find(item => item.id === p.merchant_id);
    return `<option value="${p.id}">[${m ? m.name : 'Nội bộ'}] ${p.title}</option>`;
  }).join('');
  if (activeProjs.length > 0) sel.value = activeProjs[0].id;

  const prefs = typeof getUserNotifPrefs === "function" ? getUserNotifPrefs() : { defaultTaskReminder: "1440", channels: { bell: true, popup: true, email: true } };
  const remSel = document.getElementById("task-reminder-select");
  if (remSel) remSel.value = String(prefs.defaultTaskReminder || "1440");
  const chBell = document.getElementById("task-ch-bell");
  const chPopup = document.getElementById("task-ch-popup");
  const chEmail = document.getElementById("task-ch-email");
  if (chBell) chBell.checked = prefs.channels?.bell !== false;
  if (chPopup) chPopup.checked = prefs.channels?.popup !== false;
  if (chEmail) chEmail.checked = prefs.channels?.email !== false;

  document.getElementById("modal-task").classList.remove("hidden");
}

function openNewTaskModalForMerchant(mId) {
  openNewTaskModal();
  const p = state.projects.find(proj => proj.merchant_id === mId && !proj.is_archived && (proj.progress || 0) < 100);
  if (p) document.getElementById("task-project-select").value = p.id;
}

function openNewTaskModalForProject(projId) {
  openNewTaskModal();
  const sel = document.getElementById("task-project-select");
  if (!Array.from(sel.options).some(o => o.value === projId)) {
    const p = state.projects.find(item => item.id === projId);
    if (p) {
      const m = state.merchants.find(item => item.id === p.merchant_id);
      sel.insertAdjacentHTML("beforeend", `<option value="${p.id}">[${m ? m.name : 'Nội bộ'}] ${p.title} (Đã xong)</option>`);
    }
  }
  sel.value = projId;
}

function openEditTaskModal(taskId) {
  const t = state.tasks.find(item => item.id === taskId);
  if (!t) return;

  document.getElementById("modal-task-title-text").textContent = "Chỉnh Sửa Đầu Việc";
  document.getElementById("task-id-hidden").value = t.id;
  document.getElementById("task-title-input").value = t.title;
  document.getElementById("task-pic-input").value = t.pic || "Bryan";
  const ballSel = document.getElementById("task-ball-select");
  if (ballSel) ballSel.value = t.ball_in_court || "INTERNAL";
  activeTaskModalSubtasks = Array.isArray(t.subtasks) ? JSON.parse(JSON.stringify(t.subtasks)) : [];
  const subInp = document.getElementById("task-subtask-new-input");
  if (subInp) subInp.value = "";
  renderTaskModalSubtasks();
  document.getElementById("task-priority-select").value = t.priority || "TRUNG BÌNH";
  document.getElementById("task-stage-select").value = t.stage || "STAGE_TODO";
  document.getElementById("task-due-date-input").value = t.due_date || "";

  // Set radio type
  const radios = document.getElementsByName("modal-task-type");
  radios.forEach(r => { r.checked = (r.value === t.type); });

  const sel = document.getElementById("task-project-select");
  const visibleProjs = state.projects.filter(p => (!p.is_archived && (p.progress || 0) < 100) || p.id === t.project_id);
  sel.innerHTML = `<option value="">[Nội bộ Bryan] Việc cá nhân / Nội bộ</option>` + visibleProjs.map(p => {
    const m = state.merchants.find(item => item.id === p.merchant_id);
    const doneTag = (p.is_archived || (p.progress || 0) >= 100) ? " (Đã hoàn thành)" : "";
    return `<option value="${p.id}" ${p.id === t.project_id ? 'selected' : ''}>[${m ? m.name : 'Nội bộ'}] ${p.title}${doneTag}</option>`;
  }).join('');
  sel.value = t.project_id || "";

  const prefs = typeof getUserNotifPrefs === "function" ? getUserNotifPrefs() : { defaultTaskReminder: "1440", channels: { bell: true, popup: true, email: true } };
  const remSel = document.getElementById("task-reminder-select");
  if (remSel) remSel.value = String(t.reminder_minutes !== undefined && t.reminder_minutes !== "" ? t.reminder_minutes : (prefs.defaultTaskReminder || "1440"));
  const chArr = String(t.notify_channels || "").split(",").filter(Boolean);
  const chBell = document.getElementById("task-ch-bell");
  const chPopup = document.getElementById("task-ch-popup");
  const chEmail = document.getElementById("task-ch-email");
  if (chBell) chBell.checked = chArr.length ? chArr.includes("bell") : (prefs.channels?.bell !== false);
  if (chPopup) chPopup.checked = chArr.length ? chArr.includes("popup") : (prefs.channels?.popup !== false);
  if (chEmail) chEmail.checked = chArr.length ? chArr.includes("email") : (prefs.channels?.email !== false);

  document.getElementById("modal-task").classList.remove("hidden");
}

function closeTaskModal() {
  document.getElementById("modal-task").classList.add("hidden");
}

function handleSaveTask(e) {
  e.preventDefault();
  const id = document.getElementById("task-id-hidden").value;
  const title = document.getElementById("task-title-input").value.trim();
  const projId = document.getElementById("task-project-select").value;
  const pic = document.getElementById("task-pic-input").value.trim() || "Bryan";
  const ballInCourt = document.getElementById("task-ball-select")?.value || "INTERNAL";
  const subtasksCopy = JSON.parse(JSON.stringify(activeTaskModalSubtasks || []));
  const priority = document.getElementById("task-priority-select").value;
  const stage = document.getElementById("task-stage-select").value;
  const dueDate = document.getElementById("task-due-date-input").value || (typeof getTodayIsoDate === "function" ? getTodayIsoDate() : new Date().toISOString().slice(0, 10));
  const type = document.querySelector('input[name="modal-task-type"]:checked')?.value || "COMMERCIAL";
  const reminderVal = document.getElementById("task-reminder-select")?.value || "1440";
  const notifyChannelsArr = [];
  if (document.getElementById("task-ch-bell")?.checked) notifyChannelsArr.push("bell");
  if (document.getElementById("task-ch-popup")?.checked) notifyChannelsArr.push("popup");
  if (document.getElementById("task-ch-email")?.checked) notifyChannelsArr.push("email");
  const notifyChannels = notifyChannelsArr.join(",");

  if (id) {
    // Cập nhật task cũ
    const task = state.tasks.find(item => item.id === id);
    if (task) {
      task.title = title;
      task.project_id = projId;
      task.pic = pic;
      task.ball_in_court = ballInCourt;
      task.subtasks = subtasksCopy;
      task.priority = priority;
      task.stage = stage;
      task.due_date = dueDate;
      task.type = type;
      task.reminder_minutes = reminderVal;
      task.notify_channels = notifyChannels;
    }
    showToast("✓ Đã cập nhật đầu việc thành công!");
  } else {
    // Tạo mới
    const newTask = {
      id: "t-" + Date.now().toString().slice(-4),
      type: type,
      project_id: projId,
      title: title,
      pic: pic,
      ball_in_court: ballInCourt,
      subtasks: subtasksCopy,
      stage: stage,
      priority: priority,
      due_date: dueDate,
      reminder_minutes: reminderVal,
      notify_channels: notifyChannels,
      is_overdue: false
    };
    state.tasks.unshift(newTask);
    if (typeof runAutomationRules === "function") {
      runAutomationRules("TASK_CREATED", { title: newTask.title, project_id: newTask.project_id, pic: newTask.pic, taskObj: newTask });
    }
    postDataToGoogleSheets({ action: "CREATE_TASK", ...newTask });
    showToast("✓ Đã tạo đầu việc mới thành công!");
  }

  closeTaskModal();
  syncAllAfterTaskChange(id ? `Đã cập nhật đầu việc "${title}"` : `Đã tạo đầu việc mới "${title}"`);
}

// PROJECT MODAL
function openNewProjectModal() {
  document.getElementById("modal-proj-title-text").textContent = "Thêm Dự Án Phối Hợp Mới";
  document.getElementById("proj-id-hidden").value = "";
  document.getElementById("proj-title-input").value = "";
  document.getElementById("proj-stage-select").value = "INTEGRATION";
  document.getElementById("proj-progress-input").value = 10;
  document.getElementById("proj-milestone-input").value = "Cấp Sandbox & Khảo sát luồng";
  document.getElementById("proj-due-date-input").value = "2026-12-25";
  document.getElementById("proj-is-blocked-check").checked = false;
  document.getElementById("proj-blocker-reason-input").value = "";
  document.getElementById("proj-blocker-owner-input").value = "";

  const sel = document.getElementById("proj-merchant-select");
  sel.innerHTML = state.merchants.map(m => `<option value="${m.id}" ${m.id === activeMerchantId ? 'selected' : ''}>${m.name}</option>`).join('');

  document.getElementById("modal-project").classList.remove("hidden");
}

function openEditProjectModal(projId) {
  const p = state.projects.find(item => item.id === projId);
  if (!p) return;

  document.getElementById("modal-proj-title-text").textContent = "Chỉnh Sửa Dự Án Phối Hợp";
  document.getElementById("proj-id-hidden").value = p.id;
  document.getElementById("proj-title-input").value = p.title;
  document.getElementById("proj-stage-select").value = p.stage;
  document.getElementById("proj-progress-input").value = p.progress;
  document.getElementById("proj-milestone-input").value = p.milestone_name || "";
  document.getElementById("proj-due-date-input").value = p.due_date || "";
  document.getElementById("proj-is-blocked-check").checked = !!p.is_blocked;
  document.getElementById("proj-blocker-reason-input").value = p.blocker_reason || "";
  document.getElementById("proj-blocker-owner-input").value = p.blocker_owner || "";

  const sel = document.getElementById("proj-merchant-select");
  sel.innerHTML = state.merchants.map(m => `<option value="${m.id}" ${m.id === p.merchant_id ? 'selected' : ''}>${m.name}</option>`).join('');

  document.getElementById("modal-project").classList.remove("hidden");
}

function closeProjectModal() {
  document.getElementById("modal-project").classList.add("hidden");
}

function handleSaveProject(e) {
  e.preventDefault();
  const id = document.getElementById("proj-id-hidden").value;
  const mId = document.getElementById("proj-merchant-select").value;
  const title = document.getElementById("proj-title-input").value.trim();
  const stage = document.getElementById("proj-stage-select").value;
  const progress = parseInt(document.getElementById("proj-progress-input").value) || 0;
  const milestone = document.getElementById("proj-milestone-input").value.trim();
  const dueDate = document.getElementById("proj-due-date-input").value || "2026-12-25";
  const isBlocked = document.getElementById("proj-is-blocked-check").checked;
  const blockerReason = document.getElementById("proj-blocker-reason-input").value.trim();
  const blockerOwner = document.getElementById("proj-blocker-owner-input").value.trim();

  if (id) {
    const p = state.projects.find(item => item.id === id);
    if (p) {
      p.merchant_id = mId;
      p.title = title;
      p.stage = stage;
      p.progress = progress;
      p.milestone_name = milestone;
      p.due_date = dueDate;
      p.is_blocked = isBlocked;
      p.blocker_reason = blockerReason;
      p.blocker_owner = blockerOwner;
    }
    showToast("✓ Đã cập nhật dự án thành công!");
  } else {
    const newProjId = "p-" + Date.now().toString().slice(-4);
    state.projects.push({
      id: newProjId,
      merchant_id: mId,
      title: title,
      stage: stage,
      progress: progress,
      milestone_name: milestone,
      gate_step: 2,
      due_date: dueDate,
      is_blocked: isBlocked,
      blocker_reason: blockerReason,
      blocker_owner: blockerOwner
    });
    activeSubTab = newProjId; // Nhảy ngay sang trang dự án mới
    showToast("✓ Đã thêm dự án phối hợp mới!");
  }

  closeProjectModal();
  updateAllKpis();
  renderMerchantSubTabs();
  renderMerchantWorkspaceBody();
  renderDashboardProjectsProgress();
}

// STAKEHOLDER MODAL
function openNewStakeholderModal(mId) {
  document.getElementById("modal-stk-title-text").textContent = "Thêm Nhân Sự Stakeholder";
  document.getElementById("stk-id-hidden").value = "";
  document.getElementById("stk-merchant-id-hidden").value = mId || activeMerchantId;
  document.getElementById("stk-name-input").value = "";
  document.getElementById("stk-role-input").value = "";
  document.getElementById("stk-phone-input").value = "";
  document.getElementById("stk-email-input").value = "";
  document.getElementById("modal-stakeholder").classList.remove("hidden");
}

function openEditStakeholderModal(stkId) {
  const s = state.stakeholders.find(item => item.id === stkId);
  if (!s) return;

  document.getElementById("modal-stk-title-text").textContent = "Chỉnh Sửa Nhân Sự Stakeholder";
  document.getElementById("stk-id-hidden").value = s.id;
  document.getElementById("stk-merchant-id-hidden").value = s.merchant_id;
  document.getElementById("stk-group-select").value = s.group;
  document.getElementById("stk-name-input").value = s.name;
  document.getElementById("stk-role-input").value = s.role;
  document.getElementById("stk-phone-input").value = s.phone;
  document.getElementById("stk-email-input").value = s.email;
  document.getElementById("modal-stakeholder").classList.remove("hidden");
}

function closeStakeholderModal() {
  document.getElementById("modal-stakeholder").classList.add("hidden");
}

function handleSaveStakeholder(e) {
  e.preventDefault();
  const id = document.getElementById("stk-id-hidden").value;
  const mId = document.getElementById("stk-merchant-id-hidden").value;
  const group = document.getElementById("stk-group-select").value;
  const name = document.getElementById("stk-name-input").value.trim();
  const role = document.getElementById("stk-role-input").value.trim();
  const phone = document.getElementById("stk-phone-input").value.trim();
  const email = document.getElementById("stk-email-input").value.trim();

  if (id) {
    const s = state.stakeholders.find(item => item.id === id);
    if (s) {
      s.group = group;
      s.name = name;
      s.role = role;
      s.phone = phone;
      s.email = email;
    }
    showToast("✓ Đã cập nhật nhân sự thành công!");
  } else {
    state.stakeholders.push({
      id: "s-" + Date.now().toString().slice(-4),
      merchant_id: mId,
      group: group,
      name: name,
      role: role,
      phone: phone,
      email: email
    });
    showToast("✓ Đã thêm nhân sự vào danh bạ!");
  }

  saveStateStorage();
  closeStakeholderModal();
  renderMerchantWorkspaceBody();
}

// FOLDER MODAL
function handleOpenFolderLink(event, fId) {
  const f = state.folders.find(item => item.id === fId);
  if (!f || !f.path) return true;
  const raw = String(f.path).trim();
  const isWebUrl = /^https?:\/\//i.test(raw);
  if (isWebUrl) return true; // Mở tab mới bình thường cho Google Drive / SharePoint / web URL

  // Đường dẫn ổ đĩa máy tính / ổ mạng (VD: M:\..., C:\..., /Users/..., \\server\...) bị trình duyệt chặn mở trực tiếp
  if (event) event.preventDefault();
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(raw).catch(() => {});
  }
  showToast(`Đã sao chép đường dẫn: ${raw} — Trình duyệt chặn mở trực tiếp ổ đĩa, hãy dán vào Explorer/Finder để mở.`);
  return false;
}

function openNewFolderModal(mId) {
  document.getElementById("modal-folder-title-text").textContent = "Đính Kèm Liên Kết Tài Liệu";
  document.getElementById("folder-id-hidden").value = "";
  document.getElementById("folder-merchant-id-hidden").value = mId || activeMerchantId;
  document.getElementById("folder-title-input").value = "";
  document.getElementById("folder-path-input").value = "https://drive.google.com/";
  document.getElementById("folder-note-input").value = "";
  document.getElementById("modal-folder").classList.remove("hidden");
}

function openEditFolderModal(fId) {
  const f = state.folders.find(item => item.id === fId);
  if (!f) return;

  document.getElementById("modal-folder-title-text").textContent = "Sửa Liên Kết Tài Liệu";
  document.getElementById("folder-id-hidden").value = f.id;
  document.getElementById("folder-merchant-id-hidden").value = f.merchant_id;
  document.getElementById("folder-title-input").value = f.title;
  document.getElementById("folder-path-input").value = f.path;
  document.getElementById("folder-note-input").value = f.note || "";
  document.getElementById("modal-folder").classList.remove("hidden");
}

function closeFolderModal() {
  document.getElementById("modal-folder").classList.add("hidden");
}

function handleSaveFolder(e) {
  e.preventDefault();
  const id = document.getElementById("folder-id-hidden").value;
  const mId = document.getElementById("folder-merchant-id-hidden").value;
  const title = document.getElementById("folder-title-input").value.trim();
  const path = document.getElementById("folder-path-input").value.trim();
  const note = document.getElementById("folder-note-input").value.trim();

  if (id) {
    const f = state.folders.find(item => item.id === id);
    if (f) {
      f.title = title;
      f.path = path;
      f.note = note;
    }
    showToast("✓ Đã cập nhật thư mục máy tính!");
  } else {
    state.folders.push({
      id: "f-" + Date.now().toString().slice(-4),
      merchant_id: mId,
      title: title,
      path: path,
      note: note
    });
    showToast("✓ Đã lưu đường dẫn thư mục máy tính!");
  }

  saveStateStorage();
  closeFolderModal();
  renderMerchantWorkspaceBody();
}

function deleteFolder(fId) {
  if (confirm("Bạn có chắc muốn xóa đường dẫn thư mục này?")) {
    state.folders = state.folders.filter(f => f.id !== fId);
    saveStateStorage();
    renderMerchantWorkspaceBody();
    showToast("✓ Đã xóa đường dẫn thư mục!");
  }
}

// MERCHANT MODAL (Thêm mới)
function lookupMerchantTaxCode() {
  if (typeof triggerModalTaxLookup !== "function") return;
  triggerModalTaxLookup({
    taxInputId: "merchant-tax-code",
    legalInputId: null,
    brandInputId: "merchant-name",
    addressInputId: "merchant-address",
    statusBannerId: "merchant-tax-status",
    btnId: "btn-merchant-tax-lookup"
  });
}

function openNewMerchantModal() {
  const addrEl = document.getElementById("merchant-address");
  if (addrEl) addrEl.value = "";
  if (typeof clearTaxLookupStatusBanner === "function") {
    clearTaxLookupStatusBanner("merchant-tax-status");
  }
  document.getElementById("modal-new-merchant").classList.remove("hidden");
}

function closeNewMerchantModal() {
  document.getElementById("modal-new-merchant").classList.add("hidden");
}

function editMerchantTaxCode(merchantId) {
  const m = state.merchants.find(x => x.id === merchantId);
  if (!m) return;
  if (m.tax_code && navigator.clipboard) {
    navigator.clipboard.writeText(m.tax_code).catch(() => {});
  }
  const val = prompt("Nhập Mã Số Thuế (MST) cho đối tác (để trống nếu giữ nguyên):", m.tax_code || "");
  if (val === null) return;
  m.tax_code = val.trim();
  saveStateStorage();
  renderCurrentView();
  showToast(m.tax_code ? `✓ Đã cập nhật MST: ${m.tax_code}` : "Đã xóa MST đối tác");
}

function handleSaveNewMerchant(e) {
  e.preventDefault();
  const name = document.getElementById("merchant-name").value.trim();
  const alias = document.getElementById("merchant-alias").value.trim();
  const taxCode = (document.getElementById("merchant-tax-code")?.value || "").trim();
  const address = (document.getElementById("merchant-address")?.value || "").trim();
  const industry = document.getElementById("merchant-industry").value.trim() || "Doanh nghiệp Chuỗi";
  const gmv = document.getElementById("merchant-gmv").value.trim() || "~500M GMV/tháng";
  const folderPath = document.getElementById("merchant-folder-path").value.trim();
  const stkName = document.getElementById("merchant-stk-name").value.trim();
  const stkRole = document.getElementById("merchant-stk-role").value.trim() || "Giám Đốc Vận Hành";
  const stkPhone = document.getElementById("merchant-stk-phone").value.trim();
  const stkEmail = document.getElementById("merchant-stk-email").value.trim();

  const newMId = "m-" + Date.now().toString().slice(-4);
  const newM = {
    id: newMId,
    name: name,
    tax_code: taxCode,
    address: address,
    alias: alias.startsWith("@") ? alias : "@" + alias,
    industry: industry,
    expected_gmv: gmv,
    avatar_letter: name.charAt(0).toUpperCase(),
    color: "bg-teal-700",
    contract_status: "Đã Ký Hợp Đồng • Chuẩn Bị Triển Khai"
  };

  state.merchants.push(newM);

  if (folderPath) {
    state.folders.push({
      id: "f-" + Date.now().toString().slice(-4),
      merchant_id: newMId,
      title: "Thư Mục Tài Liệu " + name,
      path: folderPath,
      note: "Thư mục lưu trữ dự án trên máy Mac"
    });
  }

  if (stkName) {
    state.stakeholders.push({
      id: "s-" + Date.now().toString().slice(-4),
      merchant_id: newMId,
      name: stkName,
      role: stkRole,
      phone: stkPhone,
      email: stkEmail,
      group: "Đại Diện Chuỗi"
    });
  }

  // Tạo dự án khởi đầu
  const newPId = "p-" + Date.now().toString().slice(-4);
  state.projects.push({
    id: newPId,
    merchant_id: newMId,
    title: "Tích Hợp Hạ Tầng Thanh Toán Đa Kênh Chuỗi",
    stage: "KICKOFF",
    due_date: "2026-12-25",
    progress: 15,
    milestone_name: "1. Khảo sát & Ký Hợp Đồng",
    gate_step: 1,
    is_blocked: false,
    blocker_reason: "",
    blocker_owner: ""
  });

  postDataToGoogleSheets({
    action: "CREATE_MERCHANT",
    name: newM.name,
    alias: newM.alias,
    industry: newM.industry,
    expected_gmv: newM.expected_gmv,
    stakeholder: stkName ? { name: stkName, role: stkRole, phone: stkPhone, email: stkEmail } : null
  });

  closeNewMerchantModal();
  selectMerchant(newMId);
  navigateTo("PROJECTS");
  updateAllKpis();
  showToast(`✓ Đã thêm chuỗi ${name} vào Workspace quản lý!`);
}

function toggleBlocker(projId) {
  const proj = state.projects.find(p => p.id === projId);
  if (!proj) return;

  const beforeProjects = JSON.parse(JSON.stringify(state.projects));
  let changed = false;

  if (!proj.is_blocked) {
    const reason = prompt("Nhập lý do vướng mắc làm chậm tiến độ cam kết:", "Chưa mở IP whitelist Webhook Callback");
    if (reason) {
      proj.is_blocked = true;
      proj.blocker_reason = reason;
      proj.blocker_owner = "Đội ngũ Đối tác";
      changed = true;
    }
  } else {
    proj.is_blocked = false;
    proj.blocker_reason = "";
    proj.blocker_owner = "";
    changed = true;
  }

  if (!changed) return;

  saveStateStorage();
  postDataToGoogleSheets({
    action: "UPDATE_BLOCKER",
    project_id: proj.id,
    is_blocked: proj.is_blocked,
    blocker_reason: proj.blocker_reason,
    blocker_owner: proj.blocker_owner
  });

  renderMerchantWorkspaceBody();
  if (typeof renderDashboardBlockers === "function") renderDashboardBlockers();
  updateAllKpis();

  const m = state.merchants.find(item => item.id === proj.merchant_id);
  const mName = m ? m.name : proj.title;
  if (typeof pushUndoAction === "function") {
    pushUndoAction({
      module: "BLOCKER",
      action_type: proj.is_blocked ? "CREATE" : "UPDATE",
      entity_id: proj.id,
      display_label: proj.title,
      context_label: mName,
      before: { projects: beforeProjects },
      after: { projects: state.projects },
      toastMessage: proj.is_blocked
        ? `Đã tạo cảnh báo vướng mắc cho chuỗi ${mName}.`
        : `Đã đóng vướng mắc kỹ thuật của ${mName}.`
    });
  }

  if (proj.is_blocked && typeof runAutomationRules === "function") {
    runAutomationRules("PROJECT_BLOCKED", { title: proj.title, reason: proj.blocker_reason, merchantName: m ? m.name : "", project_id: proj.id, pic: proj.pic || "Bryan" });
  }
}

;

/* === js/partner-report.js === */
// 1-Click Partner Status Snapshot & Renewal Nudge
// ============================================================================
// 1-CLICK PARTNER STATUS SNAPSHOT & RENEWAL NUDGE (ZALO / EMAIL)
// ============================================================================
let _merchantReportState = { merchantId: null, tab: "ZALO", drafts: null };

function buildMerchantStatusDrafts(merchantId) {
  const m = state.merchants.find(item => item.id === merchantId);
  if (!m) return null;

  const activeProjects = state.projects.filter(p => p.merchant_id === merchantId && !p.is_archived);
  const projectIds = activeProjects.map(p => p.id);
  const allTasks = state.tasks.filter(t => projectIds.includes(t.project_id));
  const openTasks = allTasks.filter(t => t.stage !== "STAGE_DONE");
  const doneTasks = allTasks.filter(t => t.stage === "STAGE_DONE");
  const overdueTasks = openTasks.filter(t => t.is_overdue);
  const blockedProjects = activeProjects.filter(p => p.is_blocked);

  const primaryContact = Array.isArray(m.contacts) && m.contacts.length > 0 ? m.contacts[0] : null;
  const contactName = primaryContact && primaryContact.name ? primaryContact.name : "Anh/Chị";
  const brandLabel = m.brand_name || m.name;

  const avgProgress = activeProjects.length > 0
    ? Math.round(activeProjects.reduce((acc, p) => acc + (Number(p.progress) || 0), 0) / activeProjects.length)
    : 0;

  let daysLeft = null;
  let expiryVi = "";
  if (m.contract_expiry_date) {
    const parts = m.contract_expiry_date.split("-");
    if (parts.length === 3) {
      expiryVi = `${parts[2]}/${parts[1]}/${parts[0]}`;
      const expDate = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      const now = new Date();
      const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      daysLeft = Math.round((expDate - todayMid) / 86400000);
    }
  }

  const projectLines = activeProjects.length > 0
    ? activeProjects.map(p => `- ${p.title}: ${p.progress || 0}% (${p.milestone_name || "Đang triển khai"})${p.is_blocked ? " [Đang vướng mắc: " + (p.blocker_reason || "Cần xử lý") + "]" : ""}`).join("\n")
    : "- Chưa có dự án triển khai đang mở.";

  const nextTaskLines = openTasks.slice(0, 4).map(t => `- ${t.title}${t.due_date ? " (Hạn: " + t.due_date.split("-").reverse().join("/") + ")" : ""}`).join("\n");

  const zaloStatus = [
    `Chào ${contactName}, em gửi ${brandLabel} cập nhật nhanh tiến độ triển khai hôm nay ạ:`,
    ``,
    `• Tiến độ chung: ${avgProgress}% (${activeProjects.length} đầu mối dự án đang chạy)`,
    `• Đã xong: ${doneTasks.length} đầu việc | Còn lại: ${openTasks.length} đầu việc${overdueTasks.length > 0 ? ` (${overdueTasks.length} việc cần ưu tiên gấp)` : ""}`,
    blockedProjects.length > 0 ? `• Điểm cần phối hợp: ${blockedProjects.map(p => p.blocker_reason || p.title).join("; ")}` : `• Tình trạng: Đang bám sát kế hoạch, chưa có vướng mắc.`,
    nextTaskLines ? `\nCác việc tiếp theo:\n${nextTaskLines}` : "",
    expiryVi && daysLeft !== null && daysLeft <= 30 ? `\nLưu ý nhỏ: Hợp đồng hiện tại của ${brandLabel} đến hạn ngày ${expiryVi} (còn ${daysLeft} ngày), team mình sắp xếp trao đổi gia hạn sớm giúp em nhé!` : "",
    `\nAnh/Chị xem qua có cần điều chỉnh ưu tiên nào nhắn em hỗ trợ ngay nhé ạ!`
  ].filter(Boolean).join("\n");

  const emailSubject = `[Cập nhật tiến độ] ${brandLabel} - Tiến độ đạt ${avgProgress}% (${openTasks.length} đầu việc đang mở)`;
  const emailBody = [
    `Kính gửi ${contactName} và Quý đối tác ${m.name},`,
    ``,
    `Em xin phép gửi bản tổng hợp tiến độ triển khai dự án của ${brandLabel} tính đến hôm nay:`,
    ``,
    `1. Tổng quan dự án (${activeProjects.length} dự án đang hoạt động - Trung bình ${avgProgress}%):`,
    projectLines,
    ``,
    `2. Tình hình đầu việc:`,
    `- Đã hoàn thành: ${doneTasks.length} đầu việc`,
    `- Đang thực hiện: ${openTasks.length} đầu việc${overdueTasks.length > 0 ? ` (trong đó ${overdueTasks.length} việc quá hạn cần ưu tiên)` : ""}`,
    nextTaskLines ? `\nCác đầu việc ưu tiên sắp tới:\n${nextTaskLines}` : "",
    blockedProjects.length > 0 ? `\n3. Nội dung cần đối tác phối hợp tháo gỡ:\n${blockedProjects.map(p => `- ${p.title}: ${p.blocker_reason || "Cần xác nhận thông tin"}`).join("\n")}` : "",
    expiryVi ? `\nThông tin hợp đồng: Ngày hết hạn dự kiến ${expiryVi}${daysLeft !== null ? ` (còn ${daysLeft} ngày)` : ""}.` : "",
    ``,
    `Trân trọng,`,
    `Đội ngũ Triển khai & Vận hành BPortal`
  ].filter(Boolean).join("\n");

  const renewalNudge = expiryVi
    ? [
        `Chào ${contactName},`,
        ``,
        `Em gửi thông tin nhắc nhẹ lịch gia hạn hợp đồng của ${brandLabel}:`,
        `• Ngày hết hạn hợp đồng hiện tại: ${expiryVi}${daysLeft !== null ? (daysLeft < 0 ? ` (đã quá hạn ${Math.abs(daysLeft)} ngày)` : ` (còn ${daysLeft} ngày)`) : ""}`,
        `• Tiến độ vận hành hiện tại: ${avgProgress}% (${activeProjects.length} dự án đang chạy)`,
        ``,
        `Để không gián đoạn vận hành và đối soát cho ${brandLabel}, anh/chị cho em xin lịch trao đổi ngắn trong tuần này để bên em chuẩn bị phụ lục gia hạn sớm nhé ạ.`
      ].join("\n")
    : `Chưa có ngày hết hạn hợp đồng cho ${brandLabel}.\n\nAnh/Chị có thể bấm vào mục "Hạn HĐ" ngay trên thẻ đối tác để nhập ngày hết hạn, hệ thống sẽ tự soạn sẵn tin nhắn nhắc gia hạn trước 30 ngày.`;

  return {
    merchant: m,
    daysLeft,
    expiryVi,
    isRenewalUrgent: daysLeft !== null && daysLeft <= 30,
    zaloStatus,
    emailSubject,
    emailBody,
    renewalNudge
  };
}

function ensureMerchantReportModal() {
  if (document.getElementById("modal-merchant-report")) return;
  const wrapper = document.createElement("div");
  wrapper.id = "modal-merchant-report";
  wrapper.className = "hidden fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4";
  wrapper.innerHTML = `
    <div class="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto space-y-4">
      <div class="flex items-center justify-between pb-3 border-b border-slate-100">
        <div>
          <h3 id="mr-modal-title" class="text-base font-bold text-slate-900">Báo Cáo Nhanh Đối Tác</h3>
          <p id="mr-modal-sub" class="text-xs text-slate-500 mt-0.5">Soạn sẵn từ dữ liệu thực tế — chỉnh sửa nếu cần rồi bấm Copy 1 chạm.</p>
        </div>
        <button type="button" onclick="closeMerchantReportModal()" aria-label="Đóng hộp thoại báo cáo" class="text-slate-400 hover:text-slate-600 p-1">
          <i data-lucide="x" class="w-5 h-5"></i>
        </button>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <button type="button" id="mr-tab-ZALO" onclick="switchMerchantReportTab('ZALO')" class="px-3 py-1.5 rounded-full text-xs font-bold bg-teal-600 text-white transition">Tin nhắn Zalo</button>
        <button type="button" id="mr-tab-EMAIL" onclick="switchMerchantReportTab('EMAIL')" class="px-3 py-1.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition">Email Báo Cáo</button>
        <button type="button" id="mr-tab-RENEWAL" onclick="switchMerchantReportTab('RENEWAL')" class="px-3 py-1.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition">Nhắc Gia Hạn HĐ</button>
      </div>

      <div id="mr-email-subject-wrap" class="hidden space-y-1">
        <label for="mr-email-subject" class="block text-xs font-bold text-slate-700">Tiêu đề Email</label>
        <input id="mr-email-subject" type="text" class="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 outline-none focus:border-teal-500">
      </div>

      <div class="space-y-1">
        <label for="mr-body-textarea" class="block text-xs font-bold text-slate-700">Nội dung gửi đối tác (có thể sửa trực tiếp)</label>
        <textarea id="mr-body-textarea" rows="10" class="w-full p-3 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-800 leading-relaxed outline-none focus:border-teal-500"></textarea>
      </div>

      <div class="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
        <button type="button" onclick="closeMerchantReportModal()" class="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700">Đóng</button>
        <button type="button" onclick="copyMerchantReportContent()" class="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs">
          <i data-lucide="copy" class="w-3.5 h-3.5"></i>
          <span>Copy Nội Dung</span>
        </button>
      </div>
    </div>
  `;
  document.body.appendChild(wrapper);
}

function openMerchantReportModal(merchantId, initialTab) {
  const drafts = buildMerchantStatusDrafts(merchantId);
  if (!drafts) return;
  ensureMerchantReportModal();

  _merchantReportState = {
    merchantId,
    tab: initialTab || (drafts.isRenewalUrgent ? "RENEWAL" : "ZALO"),
    drafts
  };

  const titleEl = document.getElementById("mr-modal-title");
  if (titleEl) titleEl.textContent = `Báo Cáo Nhanh • ${drafts.merchant.brand_name || drafts.merchant.name}`;

  const renewalBtn = document.getElementById("mr-tab-RENEWAL");
  if (renewalBtn) {
    renewalBtn.textContent = drafts.isRenewalUrgent
      ? `Nhắc Gia Hạn HĐ (Còn ${drafts.daysLeft}d)`
      : "Nhắc Gia Hạn HĐ";
  }

  switchMerchantReportTab(_merchantReportState.tab);
  document.getElementById("modal-merchant-report").classList.remove("hidden");
  if (typeof lucide !== "undefined") lucide.createIcons();
}

function switchMerchantReportTab(tab) {
  _merchantReportState.tab = tab;
  const drafts = _merchantReportState.drafts;
  if (!drafts) return;

  ["ZALO", "EMAIL", "RENEWAL"].forEach(k => {
    const btn = document.getElementById(`mr-tab-${k}`);
    if (!btn) return;
    if (k === tab) {
      btn.className = "px-3 py-1.5 rounded-full text-xs font-bold bg-teal-600 text-white transition";
    } else {
      btn.className = "px-3 py-1.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition";
    }
  });

  const subjWrap = document.getElementById("mr-email-subject-wrap");
  const subjInput = document.getElementById("mr-email-subject");
  const bodyEl = document.getElementById("mr-body-textarea");

  if (tab === "EMAIL") {
    if (subjWrap) subjWrap.classList.remove("hidden");
    if (subjInput) subjInput.value = drafts.emailSubject;
    if (bodyEl) bodyEl.value = drafts.emailBody;
  } else if (tab === "RENEWAL") {
    if (subjWrap) subjWrap.classList.add("hidden");
    if (bodyEl) bodyEl.value = drafts.renewalNudge;
  } else {
    if (subjWrap) subjWrap.classList.add("hidden");
    if (bodyEl) bodyEl.value = drafts.zaloStatus;
  }
}

function copyMerchantReportContent() {
  const bodyEl = document.getElementById("mr-body-textarea");
  const subjInput = document.getElementById("mr-email-subject");
  if (!bodyEl) return;

  let text = bodyEl.value;
  if (_merchantReportState.tab === "EMAIL" && subjInput && subjInput.value.trim()) {
    text = `Tiêu đề: ${subjInput.value.trim()}\n\n${text}`;
  }

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      showToast("Đã copy nội dung báo cáo gửi đối tác!");
    }).catch(() => {
      showToast("Không thể truy cập clipboard, vui lòng copy thủ công.", true);
    });
  } else {
    bodyEl.select();
    document.execCommand("copy");
    showToast("Đã copy nội dung báo cáo gửi đối tác!");
  }
}

function closeMerchantReportModal() {
  const modal = document.getElementById("modal-merchant-report");
  if (modal) modal.classList.add("hidden");
}

;

/* === js/tasks.js === */
// -------------------------------------------------------------
// 6. TASKS & MULTI-VIEW
// -------------------------------------------------------------
function switchTaskView(viewMode) {
  activeTaskView = viewMode;
  const btnList = document.getElementById("btn-view-list");
  const btnCards = document.getElementById("btn-view-cards");
  const btnKanban = document.getElementById("btn-view-kanban");
  const cList = document.getElementById("container-task-list");
  const cCards = document.getElementById("container-task-cards");
  const cKanban = document.getElementById("container-task-kanban");

  const activeCls = "px-3 py-1.5 rounded-lg text-xs font-bold bg-white text-teal-700 shadow-xs flex items-center space-x-1";
  const idleCls = "px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 hover:text-slate-900 flex items-center space-x-1";

  if (btnList) btnList.className = viewMode === 'LIST' ? activeCls : idleCls;
  if (btnCards) btnCards.className = viewMode === 'CARDS' ? activeCls : idleCls;
  if (btnKanban) btnKanban.className = viewMode === 'KANBAN' ? activeCls : idleCls;

  if (cList) cList.classList.toggle('hidden', viewMode !== 'LIST');
  if (cCards) cCards.classList.toggle('hidden', viewMode !== 'CARDS');
  if (cKanban) cKanban.classList.toggle('hidden', viewMode !== 'KANBAN');

  renderTasksMainView();
}

let activeTaskStatusFilter = 'OPEN';
let taskPageLimit = 12;
let draggedTaskId = null;

function showMoreTasks() {
  taskPageLimit += 12;
  renderTasksMainView();
}

function clearCompletedTasks() {
  const doneCount = state.tasks.filter(t => t.stage === 'STAGE_DONE').length;
  if (doneCount === 0) {
    showToast("Không có đầu việc đã hoàn tất nào để dọn.");
    return;
  }
  const beforeTasks = JSON.parse(JSON.stringify(state.tasks));
  state.tasks = state.tasks.filter(t => t.stage !== 'STAGE_DONE');
  syncAllAfterTaskChange(`Đã dọn ${doneCount} đầu việc đã hoàn tất`);
  if (typeof pushUndoAction === "function") {
    pushUndoAction({
      module: "TODO",
      action_type: "DELETE",
      entity_id: "bulk-done",
      display_label: `${doneCount} việc đã hoàn tất`,
      before: { tasks: beforeTasks },
      after: { tasks: state.tasks },
      toastMessage: `Đã dọn gọn ${doneCount} việc đã hoàn tất.`
    });
  } else {
    showToast(`Đã dọn gọn ${doneCount} việc đã hoàn tất.`);
  }
}

function getTodayIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getTaskOverdueDays(task) {
  if (!task || task.stage === 'STAGE_DONE' || !task.due_date) return 0;
  const todayStr = getTodayIsoDate();
  if (task.due_date >= todayStr) return 0;
  const diffMs = new Date(todayStr + 'T00:00:00') - new Date(task.due_date + 'T00:00:00');
  return Math.max(1, Math.round(diffMs / 86400000));
}

function refreshTasksOverdueFlags() {
  state.tasks.forEach(t => {
    t.is_overdue = getTaskOverdueDays(t) > 0;
  });
}

function updateNotificationDot(skipViewRefresh = false) {
  const badge = document.getElementById("badge-notif-count");
  const topBellCount = document.getElementById("topbar-bell-count");
  const alerts = typeof getActiveAlerts === "function" ? getActiveAlerts() : [];
  const count = typeof getUnreadAlertsCount === "function" ? getUnreadAlertsCount(alerts) : alerts.length;
  if (badge) {
    badge.textContent = count;
    if (count > 0) {
      badge.className = "sidebar-badge px-1.5 py-0.5 text-[10px] bg-rose-500/20 text-rose-300 rounded font-bold whitespace-nowrap shrink-0";
    } else {
      badge.className = "sidebar-badge px-1.5 py-0.5 text-[10px] bg-emerald-500/20 text-emerald-300 rounded font-bold whitespace-nowrap shrink-0";
    }
  }
  if (topBellCount) {
    topBellCount.textContent = count;
    topBellCount.classList.toggle("hidden", count === 0);
  }
  if (!skipViewRefresh) {
    if (typeof renderTopbarNotifPopover === "function") {
      const pop = document.getElementById("topbar-notif-popover");
      if (pop && !pop.classList.contains("hidden")) renderTopbarNotifPopover();
    }
    const notifView = document.getElementById("view-NOTIFICATIONS");
    if (notifView && !notifView.classList.contains("hidden") && typeof renderNotificationsView === "function") {
      renderNotificationsView();
    }
  }
}

function syncAllAfterTaskChange(logMessage) {
  refreshTasksOverdueFlags();
  saveStateStorage();
  updateAllKpis();
  renderTasksMainView();
  renderDashboardQuickTasks();
  if (typeof renderDashboardUpcomingDeadlines === "function") renderDashboardUpcomingDeadlines();
  renderMerchantWorkspaceBody();
  if (typeof renderCalendarView === "function") renderCalendarView();
  updateNotificationDot();
  if (logMessage && typeof addNotificationLog === "function") {
    addNotificationLog(logMessage);
  }
}

function filterTasksByType(type) {
  activeTaskTypeFilter = type;
  ['ALL', 'COMMERCIAL', 'TECH_DELIVERY', 'PERSONAL'].forEach(t => {
    const btn = document.getElementById(`filter-type-${t}`);
    if (btn) {
      if (t === type) {
        btn.className = "px-3 py-1 text-xs font-bold rounded-lg bg-teal-600 text-white shadow-xs";
      } else {
        btn.className = "px-3 py-1 text-xs font-bold rounded-lg bg-white text-slate-700 border border-slate-200 hover:bg-slate-100";
      }
    }
  });
  renderTasksMainView();
}

function filterTasksByStatus(status) {
  activeTaskStatusFilter = status;
  const activeClasses = {
    ALL: "px-3 py-1.5 text-xs font-bold rounded-xl bg-slate-900 text-white shadow-xs transition",
    OPEN: "px-3 py-1.5 text-xs font-bold rounded-xl bg-teal-600 text-white shadow-xs transition",
    OVERDUE: "px-3 py-1.5 text-xs font-bold rounded-xl bg-rose-600 text-white shadow-xs transition",
    DONE: "px-3 py-1.5 text-xs font-bold rounded-xl bg-emerald-600 text-white shadow-xs transition"
  };
  ['ALL', 'OPEN', 'OVERDUE', 'DONE'].forEach(s => {
    const btn = document.getElementById(`filter-status-${s}`);
    if (!btn) return;
    btn.className = s === status
      ? activeClasses[s]
      : "px-3 py-1.5 text-xs font-bold rounded-xl bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 transition";
  });
  renderTasksMainView();
}

function getBallInCourtBadge(ball) {
  if (ball === "PARTNER") return { label: "Chờ Đối tác", cls: "bg-amber-50 text-amber-800 border-amber-200" };
  if (ball === "BANK") return { label: "Chờ Ngân hàng", cls: "bg-indigo-50 text-indigo-700 border-indigo-200" };
  if (ball === "DEVOPS") return { label: "Chờ DevOps/Core", cls: "bg-rose-50 text-rose-700 border-rose-200" };
  return null;
}

function resetTaskFilters() {
  activeTaskStatusFilter = 'ALL';
  activeTaskTypeFilter = 'ALL';
  const sInput = document.getElementById("filter-task-search");
  const mSel = document.getElementById("filter-task-merchant");
  const pSel = document.getElementById("filter-task-priority");
  const bSel = document.getElementById("filter-task-ball");
  if (sInput) sInput.value = "";
  if (mSel) mSel.value = "ALL";
  if (pSel) pSel.value = "ALL";
  if (bSel) bSel.value = "ALL";
  filterTasksByType('ALL');
  filterTasksByStatus('ALL');
}

function populateTaskMerchantFilter() {
  const sel = document.getElementById("filter-task-merchant");
  if (!sel) return;
  const currentVal = sel.value || "ALL";
  sel.innerHTML = `<option value="ALL">Tất cả chuỗi đối tác</option>` +
    state.merchants.map(m => `<option value="${m.id}">${m.name}</option>`).join('') +
    `<option value="INTERNAL">Nội bộ Bryan</option>`;
  if (Array.from(sel.options).some(o => o.value === currentVal)) {
    sel.value = currentVal;
  }
}

function updateTaskStatusCounts() {
  refreshTasksOverdueFlags();
  const allCount = state.tasks.length;
  const doneCount = state.tasks.filter(t => t.stage === 'STAGE_DONE').length;
  const overdueCount = state.tasks.filter(t => t.stage !== 'STAGE_DONE' && getTaskOverdueDays(t) > 0).length;
  const openCount = allCount - doneCount;

  const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  setTxt("count-status-ALL", allCount);
  setTxt("count-status-OPEN", openCount);
  setTxt("count-status-OVERDUE", overdueCount);
  setTxt("count-status-DONE", doneCount);
}

function renderTasksMainView() {
  populateTaskMerchantFilter();
  updateTaskStatusCounts();
  if (activeTaskView === 'LIST') {
    renderTasksList();
  } else if (activeTaskView === 'CARDS') {
    renderTasksCards();
  } else {
    renderTasksKanban();
    const pagEl = document.getElementById("container-task-pagination");
    if (pagEl) pagEl.innerHTML = "";
  }
}

function renderTaskPagination(totalCount, shownCount) {
  const pagEl = document.getElementById("container-task-pagination");
  if (!pagEl) return;
  if (totalCount <= shownCount) {
    pagEl.innerHTML = totalCount > 0 ? `<div class="text-[11px] text-slate-400 text-center">Đang hiển thị ${shownCount}/${totalCount} đầu việc</div>` : "";
    return;
  }
  const remain = totalCount - shownCount;
  pagEl.innerHTML = `
    <div class="flex items-center justify-center gap-3 pt-2">
      <span class="text-xs text-slate-400">Đang hiện ${shownCount}/${totalCount} đầu việc</span>
      <button onclick="showMoreTasks()" class="px-4 py-1.5 bg-white hover:bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-700 transition">Xem thêm ${Math.min(12, remain)} việc nữa</button>
    </div>
  `;
}

function renderTasksList() {
  const container = document.getElementById("container-task-list");
  if (!container) return;

  const allTasks = getFilteredTasks();
  const tasks = allTasks.slice(0, taskPageLimit);
  renderTaskPagination(allTasks.length, tasks.length);

  if (tasks.length === 0) {
    container.innerHTML = `
      <div class="py-10 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-300">
        <p class="text-sm font-bold text-slate-700">Không có đầu việc nào ở bộ lọc này</p>
        <button onclick="resetTaskFilters()" class="mt-2 px-3.5 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 rounded-xl text-xs font-bold text-slate-700 transition">Xem tất cả</button>
      </div>
    `;
    return;
  }

  container.innerHTML = tasks.map(t => {
    const proj = state.projects.find(p => p.id === t.project_id);
    const merchant = proj ? state.merchants.find(m => m.id === proj.merchant_id) : null;
    const isDone = t.stage === 'STAGE_DONE';
    const overdueDays = getTaskOverdueDays(t);
    const ballMeta = getBallInCourtBadge(t.ball_in_court);
    const subTotal = Array.isArray(t.subtasks) ? t.subtasks.length : 0;
    const subDone = subTotal > 0 ? t.subtasks.filter(s => s.done).length : 0;
    return `
      <div class="px-3.5 py-2.5 rounded-xl border ${overdueDays > 0 ? 'border-rose-300 bg-rose-50/20' : 'border-slate-200 bg-white'} flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:border-teal-400 transition text-xs">
        <div class="flex items-center space-x-2.5 min-w-0 flex-1">
          <button onclick="toggleTaskQuickDone('${t.id}')" class="shrink-0 ${isDone ? 'text-emerald-600' : 'text-slate-400 hover:text-emerald-600'}" title="Hoàn tất nhanh">
            <i data-lucide="check-circle-2" class="w-4 h-4"></i>
          </button>
          <span class="font-bold truncate ${isDone ? 'line-through text-slate-400' : 'text-slate-800'}">${t.title}</span>
          <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">${merchant ? merchant.name : 'Nội bộ'}</span>
          ${ballMeta ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded border shrink-0 ${ballMeta.cls}">${ballMeta.label}</span>` : ''}
          ${subTotal > 0 ? `<span class="text-[10px] font-semibold px-2 py-0.5 rounded bg-teal-50 text-teal-700 shrink-0">${subDone}/${subTotal} mục</span>` : ''}
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <span class="text-[11px] ${overdueDays > 0 ? 'text-rose-600 font-bold' : 'text-slate-500'}">${t.due_date || ''}${overdueDays > 0 ? ' (Trễ ' + overdueDays + 'd)' : ''}</span>
          <span class="text-[10px] font-extrabold px-2 py-0.5 rounded ${t.priority === 'KHẨN CẤP' ? 'bg-rose-100 text-rose-700' : (t.priority === 'CAO' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600')}">${t.priority}</span>
          <select onchange="updateTaskStage('${t.id}', this.value)" class="min-w-[124px] shrink-0 text-[11px] font-semibold bg-slate-50 border border-slate-300 rounded-lg px-2 py-1 outline-none">
            <option value="STAGE_BACKLOG" ${t.stage === 'STAGE_BACKLOG' ? 'selected' : ''}>1. Chuẩn bị</option>
            <option value="STAGE_TODO" ${(!t.stage || t.stage === 'STAGE_TODO') ? 'selected' : ''}>2. Cần làm</option>
            <option value="STAGE_DOING" ${t.stage === 'STAGE_DOING' ? 'selected' : ''}>3. Đang làm</option>
            <option value="STAGE_REVIEW" ${t.stage === 'STAGE_REVIEW' ? 'selected' : ''}>4. Đang duyệt</option>
            <option value="STAGE_DONE" ${t.stage === 'STAGE_DONE' ? 'selected' : ''}>5. Hoàn tất</option>
          </select>
          <button onclick="openEditTaskModal('${t.id}')" class="p-1 text-slate-400 hover:text-teal-600"><i data-lucide="edit-3" class="w-3.5 h-3.5"></i></button>
          <button onclick="deleteTask('${t.id}')" class="p-1 text-slate-400 hover:text-rose-600"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
        </div>
      </div>
    `;
  }).join('');
  lucide.createIcons();
}

function getFilteredTasks() {
  refreshTasksOverdueFlags();
  const priority = document.getElementById("filter-task-priority")?.value || "ALL";
  const ballFilter = document.getElementById("filter-task-ball")?.value || "ALL";
  const merchantFilter = document.getElementById("filter-task-merchant")?.value || "ALL";
  const searchQ = (document.getElementById("filter-task-search")?.value || "").trim().toLowerCase();

  const priorityRank = { 'KHẨN CẤP': 0, 'CAO': 1, 'TRUNG BÌNH': 2 };

  return state.tasks
    .filter(t => {
      if (activeTaskTypeFilter !== 'ALL' && t.type !== activeTaskTypeFilter) return false;
      if (priority !== 'ALL' && t.priority !== priority) return false;
      if (ballFilter !== 'ALL' && (t.ball_in_court || 'INTERNAL') !== ballFilter) return false;

      if (activeTaskStatusFilter === 'OPEN' && t.stage === 'STAGE_DONE') return false;
      if (activeTaskStatusFilter === 'DONE' && t.stage !== 'STAGE_DONE') return false;
      if (activeTaskStatusFilter === 'OVERDUE' && (t.stage === 'STAGE_DONE' || getTaskOverdueDays(t) === 0)) return false;

      const proj = state.projects.find(p => p.id === t.project_id);
      const mId = proj ? proj.merchant_id : "INTERNAL";
      if (merchantFilter !== 'ALL' && mId !== merchantFilter) return false;

      if (searchQ) {
        const merchant = proj ? state.merchants.find(m => m.id === proj.merchant_id) : null;
        const hay = `${t.title} ${t.pic || ''} ${merchant ? merchant.name : 'Nội bộ Bryan'} ${proj ? proj.title : ''}`.toLowerCase();
        if (!hay.includes(searchQ)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      const aDone = a.stage === 'STAGE_DONE' ? 1 : 0;
      const bDone = b.stage === 'STAGE_DONE' ? 1 : 0;
      if (aDone !== bDone) return aDone - bDone;

      const aOver = getTaskOverdueDays(a) > 0 ? 0 : 1;
      const bOver = getTaskOverdueDays(b) > 0 ? 0 : 1;
      if (aOver !== bOver) return aOver - bOver;

      const pDiff = (priorityRank[a.priority] ?? 3) - (priorityRank[b.priority] ?? 3);
      if (pDiff !== 0) return pDiff;

      return (a.due_date || '9999-12-31').localeCompare(b.due_date || '9999-12-31');
    });
}

function toggleTaskQuickDone(taskId) {
  const task = state.tasks.find(t => t.id === taskId);
  if (!task) return;
  const nextStage = task.stage === 'STAGE_DONE' ? 'STAGE_TODO' : 'STAGE_DONE';
  updateTaskStage(taskId, nextStage);
}

function renderTasksCards() {
  const container = document.getElementById("container-task-cards");
  if (!container) return;

  const allTasks = getFilteredTasks();
  const tasks = allTasks.slice(0, taskPageLimit);
  renderTaskPagination(allTasks.length, tasks.length);
  if (tasks.length === 0) {
    container.innerHTML = `
      <div class="col-span-full py-12 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-300">
        <p class="text-sm font-bold text-slate-700">Không tìm thấy đầu việc nào phù hợp</p>
        <p class="text-xs text-slate-400 mt-1">Thử thay đổi bộ lọc hoặc tạo đầu việc mới</p>
        <button onclick="resetTaskFilters()" class="mt-3 px-3.5 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 rounded-xl text-xs font-bold text-slate-700 transition">Xóa bộ lọc</button>
      </div>
    `;
    lucide.createIcons();
    return;
  }

  container.innerHTML = tasks.map(t => {
    const proj = state.projects.find(p => p.id === t.project_id);
    const merchant = proj ? state.merchants.find(m => m.id === proj.merchant_id) : null;
    const isDone = t.stage === 'STAGE_DONE';
    const overdueDays = getTaskOverdueDays(t);
    const isOverdue = overdueDays > 0;

    let badgeText = '📋 THƯƠNG MẠI';
    let badgeColor = 'bg-purple-50 text-purple-800 border-purple-200';
    if (t.type === 'TECH_DELIVERY') {
      badgeText = '⚙️ KỸ THUẬT';
      badgeColor = 'bg-blue-50 text-blue-800 border-blue-200';
    } else if (t.type === 'PERSONAL') {
      badgeText = '👤 CÁ NHÂN';
      badgeColor = 'bg-slate-100 text-slate-700 border-slate-200';
    }

    return `
      <div class="bg-white p-4 rounded-2xl border ${isOverdue ? 'border-rose-300 bg-rose-50/20' : (isDone ? 'border-emerald-200 bg-emerald-50/10 opacity-85' : 'border-slate-200')} shadow-xs flex flex-col justify-between space-y-3 transition">
        <div>
          <div class="flex items-center justify-between mb-2 gap-2">
            <span class="text-[10px] font-extrabold px-2 py-0.5 rounded border ${badgeColor} whitespace-nowrap">
              ${badgeText}
            </span>
            <div class="flex items-center space-x-1">
              <button onclick="toggleTaskQuickDone('${t.id}')" class="p-1 rounded-lg transition ${isDone ? 'text-emerald-600 bg-emerald-50 hover:bg-emerald-100' : 'text-slate-400 hover:text-emerald-600 hover:bg-emerald-50'}" title="${isDone ? 'Mở lại việc' : 'Đánh dấu hoàn tất nhanh'}">
                <i data-lucide="check-circle-2" class="w-4 h-4"></i>
              </button>
              <button onclick="openEditTaskModal('${t.id}')" class="text-slate-400 hover:text-teal-600 p-1" title="Sửa đầu việc">
                <i data-lucide="edit-3" class="w-3.5 h-3.5"></i>
              </button>
              <button onclick="deleteTask('${t.id}')" class="text-slate-400 hover:text-rose-600 p-1" title="Xóa đầu việc">
                <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
              </button>
              <span class="text-[10px] font-extrabold px-2 py-0.5 rounded whitespace-nowrap ${
                t.priority === 'KHẨN CẤP' ? 'bg-rose-100 text-rose-700' :
                t.priority === 'CAO' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600'
              }">${t.priority}</span>
            </div>
          </div>

          <h4 class="text-xs font-bold leading-snug ${isDone ? 'line-through text-slate-400' : 'text-slate-800'}">${t.title}</h4>
          <div class="text-[11px] text-slate-500 mt-1.5 flex items-center flex-wrap gap-1">
            ${merchant
              ? `<button onclick="openMerchantWorkspace('${merchant.id}')" class="font-semibold text-teal-700 hover:underline text-left">${merchant.name}</button>`
              : `<span class="font-semibold text-slate-600">Nội bộ Bryan</span>`
            }
            ${proj ? `<span class="text-slate-400 truncate max-w-[210px]">• ${proj.title}</span>` : ''}
          </div>
          <p class="text-[10px] text-slate-400 mt-1 flex items-center flex-wrap gap-1.5">
            <span>Phụ trách: <span class="font-semibold text-slate-600">${t.pic || 'Bryan'}</span></span>
            ${(() => { const bm = getBallInCourtBadge(t.ball_in_court); return bm ? `<span class="px-1.5 py-0.5 rounded border text-[9px] font-bold ${bm.cls}">${bm.label}</span>` : ''; })()}
            ${Array.isArray(t.subtasks) && t.subtasks.length > 0 ? `<span class="px-1.5 py-0.5 rounded bg-teal-50 text-teal-700 text-[9px] font-bold">${t.subtasks.filter(s => s.done).length}/${t.subtasks.length} mục con</span>` : ''}
          </p>
        </div>

        <div class="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] gap-2">
          <div>
            <span class="text-slate-400">Hạn chót:</span>
            <span class="${isOverdue ? 'text-rose-600 font-bold' : (isDone ? 'text-emerald-700 font-semibold' : 'text-slate-700 font-medium')}">${t.due_date || 'Chưa đặt'}</span>
            ${isOverdue ? `<span class="text-[10px] text-rose-600 font-bold block">Quá hạn ${overdueDays} ngày</span>` : ''}
            ${isDone ? '<span class="text-[10px] text-emerald-600 font-bold block">✓ Đã hoàn tất</span>' : ''}
          </div>

          <select onchange="updateTaskStage('${t.id}', this.value)" class="min-w-[124px] shrink-0 text-[11px] font-semibold bg-slate-50 border border-slate-300 rounded-lg px-2 py-1 outline-none">
            <option value="STAGE_BACKLOG" ${t.stage === 'STAGE_BACKLOG' ? 'selected' : ''}>1. Chuẩn bị</option>
            <option value="STAGE_TODO" ${(!t.stage || t.stage === 'STAGE_TODO') ? 'selected' : ''}>2. Cần làm</option>
            <option value="STAGE_DOING" ${t.stage === 'STAGE_DOING' ? 'selected' : ''}>3. Đang làm</option>
            <option value="STAGE_REVIEW" ${t.stage === 'STAGE_REVIEW' ? 'selected' : ''}>4. Đang duyệt</option>
            <option value="STAGE_DONE" ${t.stage === 'STAGE_DONE' ? 'selected' : ''}>5. Hoàn tất</option>
          </select>
        </div>
      </div>
    `;
  }).join('');
  lucide.createIcons();
}

function dragTaskStart(ev, taskId) {
  draggedTaskId = taskId;
  if (ev.dataTransfer) {
    ev.dataTransfer.effectAllowed = "move";
    ev.dataTransfer.setData("text/plain", taskId);
  }
}

function dragTaskOver(ev) {
  ev.preventDefault();
  ev.currentTarget.classList.add("ring-2", "ring-teal-400", "bg-teal-50/40");
}

function dragTaskLeave(ev) {
  ev.currentTarget.classList.remove("ring-2", "ring-teal-400", "bg-teal-50/40");
}

function dropTaskToStage(ev, stageId) {
  ev.preventDefault();
  ev.currentTarget.classList.remove("ring-2", "ring-teal-400", "bg-teal-50/40");
  const taskId = draggedTaskId || (ev.dataTransfer ? ev.dataTransfer.getData("text/plain") : null);
  draggedTaskId = null;
  if (taskId) {
    updateTaskStage(taskId, stageId);
  }
}

function renderTasksKanban() {
  const container = document.getElementById("container-task-kanban");
  if (!container) return;

  const columns = [
    { id: 'STAGE_BACKLOG', title: '1. CHUẨN BỊ' },
    { id: 'STAGE_TODO', title: '2. CẦN LÀM' },
    { id: 'STAGE_DOING', title: '3. ĐANG LÀM' },
    { id: 'STAGE_REVIEW', title: '4. ĐANG DUYỆT' },
    { id: 'STAGE_DONE', title: '5. HOÀN TẤT' }
  ];

  const tasks = getFilteredTasks();

  container.innerHTML = columns.map(col => {
    const colTasks = tasks.filter(t => t.stage === col.id || (col.id === 'STAGE_TODO' && !t.stage));

    return `
      <div ondragover="dragTaskOver(event)" ondragleave="dragTaskLeave(event)" ondrop="dropTaskToStage(event, '${col.id}')" class="bg-slate-50 p-3 rounded-2xl border border-slate-200 flex flex-col min-h-[380px] transition">
        <div class="flex items-center justify-between pb-2 mb-2 border-b border-slate-200 text-xs font-bold text-slate-700">
          <span>${col.title}</span>
          <span class="bg-slate-200 text-slate-700 px-1.5 py-0.2 rounded-full text-[10px]">${colTasks.length}</span>
        </div>

        <div class="space-y-2 flex-1">
          ${colTasks.map(t => {
            const overdueDays = getTaskOverdueDays(t);
            const proj = state.projects.find(p => p.id === t.project_id);
            const merchant = proj ? state.merchants.find(m => m.id === proj.merchant_id) : null;
            return `
            <div draggable="true" ondragstart="dragTaskStart(event, '${t.id}')" class="bg-white p-3 rounded-xl border ${overdueDays > 0 ? 'border-rose-300' : 'border-slate-200'} shadow-xs space-y-1.5 cursor-grab active:cursor-grabbing hover:border-teal-400 transition">
              <div class="flex items-center justify-between text-[10px]">
                <span class="font-bold ${t.type === 'COMMERCIAL' ? 'text-purple-700' : (t.type === 'TECH_DELIVERY' ? 'text-blue-700' : 'text-slate-600')}">
                  ${t.type === 'COMMERCIAL' ? '📋 Thương mại' : (t.type === 'TECH_DELIVERY' ? '⚙️ Kỹ thuật' : '👤 Cá nhân')}
                </span>
                <div class="flex items-center space-x-1">
                  <button onclick="toggleTaskQuickDone('${t.id}')" class="${t.stage === 'STAGE_DONE' ? 'text-emerald-600' : 'text-slate-400 hover:text-emerald-600'}" title="Hoàn tất nhanh"><i data-lucide="check-circle-2" class="w-3.5 h-3.5"></i></button>
                  <button onclick="openEditTaskModal('${t.id}')" class="text-slate-400 hover:text-teal-600" title="Sửa"><i data-lucide="edit-3" class="w-3 h-3"></i></button>
                </div>
              </div>
              <div class="text-xs font-bold ${t.stage === 'STAGE_DONE' ? 'line-through text-slate-400' : 'text-slate-800'}">${t.title}</div>
              ${merchant ? `<div class="text-[10px] font-semibold text-teal-700">${merchant.name}</div>` : ''}
              <div class="flex items-center justify-between text-[10px] text-slate-400">
                <span>Phụ trách: ${t.pic} • ${t.due_date}</span>
                ${overdueDays > 0 ? `<span class="text-rose-600 font-bold">-${overdueDays}d</span>` : ''}
              </div>
            </div>
          `;
          }).join('')}
        </div>
      </div>
    `;
  }).join('');
  lucide.createIcons();
}

function updateTaskStage(taskId, newStage) {
  const task = state.tasks.find(t => t.id === taskId);
  if (task) {
    const beforeTasks = JSON.parse(JSON.stringify(state.tasks));
    task.stage = newStage;
    task.completed_at = newStage === 'STAGE_DONE' ? new Date().toISOString() : null;
    const labelMap = {
      STAGE_BACKLOG: 'Chuẩn bị',
      STAGE_TODO: 'Cần làm',
      STAGE_DOING: 'Đang làm',
      STAGE_REVIEW: 'Đang duyệt',
      STAGE_DONE: 'Hoàn tất'
    };
    syncAllAfterTaskChange(`Đầu việc "${task.title}" → ${labelMap[newStage] || newStage}`);
    if (typeof pushUndoAction === "function") {
      pushUndoAction({
        module: "TODO",
        action_type: newStage === "STAGE_DONE" ? "COMPLETE" : "UPDATE",
        entity_id: task.id,
        display_label: task.title,
        before: { tasks: beforeTasks },
        after: { tasks: state.tasks },
        toastMessage: newStage === "STAGE_DONE"
          ? `Đã hoàn thành việc: "${task.title}".`
          : `Đã chuyển "${task.title}" sang ${labelMap[newStage] || newStage}.`
      });
    } else {
      showToast(`Đã chuyển sang: ${labelMap[newStage] || newStage}`);
    }
    if (newStage === 'STAGE_DONE' && typeof runAutomationRules === "function") {
      runAutomationRules("TASK_DONE", { title: task.title, project_id: task.project_id, pic: task.pic, taskObj: task });
    }
  }
}

function deleteTask(taskId) {
  const target = state.tasks.find(t => t.id === taskId);
  if (!target) return;
  const beforeTasks = JSON.parse(JSON.stringify(state.tasks));
  state.tasks = state.tasks.filter(t => t.id !== taskId);
  syncAllAfterTaskChange(`Đã xóa đầu việc "${target.title}"`);
  if (typeof pushUndoAction === "function") {
    pushUndoAction({
      module: "TODO",
      action_type: "DELETE",
      entity_id: taskId,
      display_label: target.title,
      before: { tasks: beforeTasks },
      after: { tasks: state.tasks },
      toastMessage: `Đã xóa việc: "${target.title}".`
    });
  } else {
    showToast(`Đã xóa việc: "${target.title}".`);
  }
}

// Tự động xóa các đầu việc đã hoàn tất quá 30 ngày (T+30)
function autoPruneCompletedTasksOlderThan30Days(nowMs = Date.now()) {
  const THIRTY_DAYS_MS = 30 * 86400000;
  const beforeLen = state.tasks.length;
  state.tasks = state.tasks.filter(t => {
    if (t.stage !== 'STAGE_DONE') return true;
    const refStr = t.completed_at || (t.due_date ? t.due_date + 'T00:00:00' : null);
    if (!refStr) return true;
    const doneMs = new Date(refStr).getTime();
    if (Number.isNaN(doneMs)) return true;
    return (nowMs - doneMs) < THIRTY_DAYS_MS;
  });
  const prunedCount = beforeLen - state.tasks.length;
  if (prunedCount > 0) {
    saveStateStorage();
    if (typeof addNotificationLog === "function") {
      addNotificationLog(`Đã tự động dọn ${prunedCount} đầu việc hoàn tất quá 30 ngày (T+30)`);
    }
  }
  return prunedCount;
}


;

/* === js/sla-engine.js === */
// -------------------------------------------------------------
// SLA & BUSINESS HOURS ENGINE (PAYOO B2B 18-STEP POS & PAYLINK)
// -------------------------------------------------------------

const SLA_BUSINESS_POLICY = {
  maxCalendarDays: 30,
  maxWorkingDays: 22,
  workStartHour: 8,
  workStartMin: 30,
  lunchStartHour: 12,
  lunchEndHour: 13,
  workEndHour: 17,
  workEndMin: 30,
  hoursPerDay: 8
};

// Cấu hình định mức theo semantic step_key (áp dụng chuẩn cho cả POS 15b, POS_PAYLINK 18b, POS_PGW 18b, PGW 19b)
const SLA_KEY_CONFIG = {
  MAKE_CONTRACT:   { hours: 8,  type: "CUNG", startRule: "PROJECT_INIT", note: "Khởi tạo dự án" },
  SUBMIT_CMS:      { hours: 8,  type: "CUNG", startRule: "AFTER_PREV" },
  TBP_APPROVE:     { hours: 16, type: "CUNG", startRule: "AFTER_PREV", note: "TBP duyệt tối đa 2 ngày" },
  UPLOAD_PDF:      { hours: 8,  type: "CUNG", startRule: "AFTER_PREV" },
  CORE_INTRO:      { hours: 8,  type: "CUNG", startRule: "AFTER_KEY", prevKey: "UPLOAD_PDF" },
  FC_APPROVE:      { hours: 32, type: "CUNG", startRule: "T_PLUS_1_AFTER_KEY", prevKey: "UPLOAD_PDF", note: "FC duyệt tối đa 4 ngày từ T+1" },
  LC_APPROVE:      { hours: 32, type: "CUNG", startRule: "T_PLUS_1_AFTER_KEY", prevKey: "UPLOAD_PDF", note: "LC duyệt tối đa 4 ngày từ T+1" },
  BGD_SIGN:        { hours: 16, type: "CUNG", startRule: "AFTER_FC_AND_LC", depsKeys: ["FC_APPROVE", "LC_APPROVE"] },
  SEND_PARTNER:    { hours: 24, type: "CUNG", startRule: "AFTER_PREV" },
  PGW_UAT:         { hours: 16, type: "CUNG", startRule: "AFTER_PREV" },
  BM03_POS:        { hours: 4,  type: "CUNG", startRule: "AFTER_PREV" },
  CONFIG_REQUEST:  { hours: 4,  type: "CUNG", startRule: "AFTER_PREV" },
  SETUP_ACCOUNT:   { hours: 4,  type: "CUNG", startRule: "AFTER_PREV" },
  CORE_GOLIVE:     { hours: 4,  type: "CUNG", startRule: "AFTER_PREV" },
  SERVICE_FEE_5:   { hours: 4,  type: "CUNG", startRule: "AFTER_PREV" },
  ASM_INSTALLMENT: { hours: 4,  type: "CUNG", startRule: "AFTER_PREV" },
  DEVOPS_MAPPING:  { hours: 4,  type: "CUNG", startRule: "AFTER_PREV" },
  ASM_BM01_SOFT:   { hours: 40, type: "MEM",  startRule: "AFTER_KEY", prevKey: "DEVOPS_MAPPING", softSla: true, note: "Trễ hạn không tính blocker" },
  TRAINING:        { hours: 16, type: "CUNG", startRule: "AFTER_KEY", prevKey: "DEVOPS_MAPPING" },
  SCAN_CONTRACT:   { hours: 8,  type: "CUNG", startRule: "AFTER_KEY", prevKey: "TRAINING" }
};

// Fallback theo số bước (giữ tương thích ngược)
const SLA_STEP_CONFIG = {
  1:  SLA_KEY_CONFIG.MAKE_CONTRACT,
  2:  SLA_KEY_CONFIG.SUBMIT_CMS,
  3:  SLA_KEY_CONFIG.TBP_APPROVE,
  4:  SLA_KEY_CONFIG.UPLOAD_PDF,
  5:  SLA_KEY_CONFIG.FC_APPROVE,
  6:  SLA_KEY_CONFIG.LC_APPROVE,
  7:  SLA_KEY_CONFIG.BGD_SIGN,
  8:  SLA_KEY_CONFIG.SEND_PARTNER,
  9:  SLA_KEY_CONFIG.BM03_POS,
  10: SLA_KEY_CONFIG.CONFIG_REQUEST,
  11: SLA_KEY_CONFIG.SETUP_ACCOUNT,
  12: SLA_KEY_CONFIG.CORE_GOLIVE,
  13: SLA_KEY_CONFIG.SERVICE_FEE_5,
  14: SLA_KEY_CONFIG.ASM_INSTALLMENT,
  15: SLA_KEY_CONFIG.DEVOPS_MAPPING,
  16: SLA_KEY_CONFIG.ASM_BM01_SOFT,
  17: SLA_KEY_CONFIG.TRAINING,
  18: SLA_KEY_CONFIG.SCAN_CONTRACT
};

function isBusinessDay(date) {
  const day = date.getDay(); // 0 = CN, 6 = T7
  return day >= 1 && day <= 5;
}

// Chuyển mốc thời gian về 08:30 ngày làm việc tiếp theo (T+1)
function getNextBusinessDayStart(fromDate) {
  const d = new Date(fromDate.getTime());
  d.setDate(d.getDate() + 1);
  while (!isBusinessDay(d)) {
    d.setDate(d.getDate() + 1);
  }
  d.setHours(SLA_BUSINESS_POLICY.workStartHour, SLA_BUSINESS_POLICY.workStartMin, 0, 0);
  return d;
}

// Đưa thời điểm bất kỳ vào khung giờ hành chính hợp lệ gần nhất
function snapToBusinessHour(date) {
  const d = new Date(date.getTime());
  while (!isBusinessDay(d)) {
    d.setDate(d.getDate() + 1);
    d.setHours(8, 30, 0, 0);
  }
  const mins = d.getHours() * 60 + d.getMinutes();
  if (mins < 8 * 60 + 30) {
    d.setHours(8, 30, 0, 0);
  } else if (mins >= 12 * 60 && mins < 13 * 60) {
    d.setHours(13, 0, 0, 0);
  } else if (mins >= 17 * 60 + 30) {
    return getNextBusinessDayStart(d);
  }
  return d;
}

// Cộng thêm N giờ làm việc (loại trừ T7, CN và 12:00-13:00)
function addBusinessHours(startDate, hoursToAdd) {
  let cur = snapToBusinessHour(startDate);
  let remainingMins = Math.round(hoursToAdd * 60);

  while (remainingMins > 0) {
    cur = snapToBusinessHour(cur);
    const curMins = cur.getHours() * 60 + cur.getMinutes();
    const blockEndMins = curMins < 12 * 60 ? 12 * 60 : 17 * 60 + 30;
    const availMins = blockEndMins - curMins;

    if (remainingMins <= availMins) {
      cur = new Date(cur.getTime() + remainingMins * 60000);
      remainingMins = 0;
    } else {
      remainingMins -= availMins;
      if (blockEndMins === 12 * 60) {
        cur.setHours(13, 0, 0, 0);
      } else {
        cur = getNextBusinessDayStart(cur);
      }
    }
  }
  return cur;
}

// Tính số giờ làm việc giữa 2 mốc (có dấu: dương nếu to > from, âm nếu quá hạn)
function diffBusinessHours(fromDate, toDate) {
  if (!fromDate || !toDate) return 0;
  const sign = toDate >= fromDate ? 1 : -1;
  let start = new Date(Math.min(fromDate.getTime(), toDate.getTime()));
  const end = new Date(Math.max(fromDate.getTime(), toDate.getTime()));

  let totalMins = 0;
  let guard = 0;
  while (start < end && guard < 2000) {
    guard++;
    start = snapToBusinessHour(start);
    if (start >= end) break;
    const curMins = start.getHours() * 60 + start.getMinutes();
    const blockEndMins = curMins < 12 * 60 ? 12 * 60 : 17 * 60 + 30;
    const blockEnd = new Date(start.getTime());
    blockEnd.setHours(Math.floor(blockEndMins / 60), blockEndMins % 60, 0, 0);

    const sliceEnd = blockEnd < end ? blockEnd : end;
    totalMins += Math.max(0, (sliceEnd.getTime() - start.getTime()) / 60000);

    if (sliceEnd >= end) break;
    if (blockEndMins === 12 * 60) {
      start = new Date(start.getTime());
      start.setHours(13, 0, 0, 0);
    } else {
      start = getNextBusinessDayStart(start);
    }
  }
  return sign * (totalMins / 60);
}

// Tính toán lại toàn bộ SLA cho một dự án Onboarding (T+1 cho FC/LC, BGD chờ FC+LC, ASM BM01 mềm, trần 22 ngày, Clock-Pause)
function evaluateOnboardingSla(obRecord, nowDate = new Date()) {
  if (!obRecord || !Array.isArray(obRecord.tasks)) {
    return { dotColor: "green", dotLabel: "Đúng tiến độ", stepSla: {}, capWarning: null, overdueCount: 0, warningCount: 0, isPaused: false };
  }

  const pausedDate = obRecord.sla_paused_at ? new Date(obRecord.sla_paused_at) : null;
  const isPaused = !!(pausedDate && !isNaN(pausedDate.getTime()) && !obRecord.graduated);
  const effectiveNow = isPaused ? pausedDate : nowDate;

  const byNo = {};
  const byKey = {};
  obRecord.tasks.forEach(t => {
    byNo[t.step_no] = t;
    const tKey = typeof resolveSopStepKey === "function" ? resolveSopStepKey(obRecord.channel, t.step_no, t) : t.key;
    if (tKey) byKey[tKey] = t;
  });

  const b1 = byNo[1];
  if (b1 && b1.status === "DONE" && !obRecord.project_start_date) {
    obRecord.project_start_date = b1.completed_at || effectiveNow.toISOString();
  }

  const stepSla = {};
  let overdueCount = 0;
  let warningCount = 0;

  obRecord.tasks.forEach(t => {
    const tKey = typeof resolveSopStepKey === "function" ? resolveSopStepKey(obRecord.channel, t.step_no, t) : t.key;
    const cfg = (tKey && SLA_KEY_CONFIG[tKey]) || SLA_STEP_CONFIG[t.step_no] || { hours: 8, type: "CUNG", startRule: "AFTER_PREV", prev: t.step_no - 1 };
    const isSoft = !!cfg.softSla || cfg.type === "MEM";

    // Xác định thời điểm bắt đầu (started_at) theo đúng quy tắc phụ thuộc
    let startedAt = t.started_at ? new Date(t.started_at) : null;
    let activated = false;

    if (t.step_no === 1 || cfg.startRule === "PROJECT_INIT") {
      activated = true;
      if (!startedAt) {
        startedAt = obRecord.created_at ? new Date(obRecord.created_at) : snapToBusinessHour(nowDate);
      }
    } else if (cfg.startRule === "T_PLUS_1_AFTER_KEY" || cfg.startRule === "T_PLUS_1_AFTER_4") {
      const refTask = (cfg.prevKey && byKey[cfg.prevKey]) || byNo[4];
      if (refTask && refTask.status === "DONE") {
        activated = true;
        const refDone = refTask.completed_at ? new Date(refTask.completed_at) : nowDate;
        startedAt = getNextBusinessDayStart(refDone);
      }
    } else if (cfg.startRule === "AFTER_FC_AND_LC" || cfg.startRule === "AFTER_5_AND_6") {
      const fcTask = byKey["FC_APPROVE"] || byNo[5];
      const lcTask = byKey["LC_APPROVE"] || byNo[6];
      if (fcTask && fcTask.status === "DONE" && lcTask && lcTask.status === "DONE") {
        activated = true;
        const d5 = fcTask.completed_at ? new Date(fcTask.completed_at) : nowDate;
        const d6 = lcTask.completed_at ? new Date(lcTask.completed_at) : nowDate;
        startedAt = snapToBusinessHour(d5 > d6 ? d5 : d6);
      }
    } else if (cfg.startRule === "AFTER_KEY" && cfg.prevKey && byKey[cfg.prevKey]) {
      const prevKeyTask = byKey[cfg.prevKey];
      if (prevKeyTask.status === "DONE") {
        activated = true;
        if (!startedAt) {
          startedAt = snapToBusinessHour(prevKeyTask.completed_at ? new Date(prevKeyTask.completed_at) : nowDate);
        }
      }
    } else {
      const prevTask = byNo[cfg.prev || (t.step_no - 1)];
      if (prevTask && prevTask.status === "DONE") {
        activated = true;
        if (!startedAt) {
          startedAt = snapToBusinessHour(prevTask.completed_at ? new Date(prevTask.completed_at) : nowDate);
        }
      }
    }

    if (activated && startedAt && !t.started_at) {
      t.started_at = startedAt.toISOString();
    }

    let dueAt = null;
    let remainingHours = cfg.hours;
    let statusCode = "LOCKED"; // DONE | ON_TRACK | WARNING | OVERDUE | SOFT_WAIT | LOCKED

    if (t.status === "DONE") {
      statusCode = "DONE";
    } else if (activated && startedAt) {
      dueAt = addBusinessHours(startedAt, cfg.hours);
      t.due_date = dueAt.toISOString();
      remainingHours = diffBusinessHours(effectiveNow, dueAt);

      if (isSoft) {
        statusCode = remainingHours < 0 ? "SOFT_WAIT" : "ON_TRACK";
      } else if (remainingHours < 0) {
        statusCode = "OVERDUE";
        overdueCount++;
      } else if (remainingHours <= cfg.hours * 0.25) {
        statusCode = "WARNING";
        warningCount++;
      } else {
        statusCode = "ON_TRACK";
      }
    }

    stepSla[t.step_no] = {
      ...cfg,
      isSoft,
      activated,
      startedAt,
      dueAt,
      remainingHours,
      statusCode
    };
  });

  // Kiểm tra trần 22 ngày làm việc (1 tháng) tính từ khi xong B1
  let capWarning = null;
  let elapsedWorkingDays = 0;
  if (obRecord.project_start_date && !obRecord.graduated) {
    const startDt = new Date(obRecord.project_start_date);
    elapsedWorkingDays = Math.max(0, Math.floor(diffBusinessHours(startDt, effectiveNow) / 8));
    if (elapsedWorkingDays >= 20) {
      const daysLeft = Math.max(0, SLA_BUSINESS_POLICY.maxWorkingDays - elapsedWorkingDays);
      capWarning = daysLeft > 0
        ? `⚠️ Sắp chạm trần 1 tháng cam kết (Còn ${daysLeft} ngày làm việc)`
        : `⚠️ Đã chạm trần 22 ngày làm việc cam kết!`;
    }
  }

  let dotColor = "green";
  let dotLabel = "Đúng tiến độ";
  if (isPaused) {
    dotColor = "amber";
    dotLabel = `Tạm dừng SLA (Chờ ${obRecord.sla_pause_owner || "Đối tác"})`;
  } else if (overdueCount > 0) {
    dotColor = "red";
    dotLabel = `Trễ ${overdueCount} bước SLA`;
  } else if (warningCount > 0 || capWarning) {
    dotColor = "amber";
    dotLabel = warningCount > 0 ? `${warningCount} bước sắp tới hạn` : "Sắp chạm trần 1 tháng";
  }

  return {
    dotColor,
    dotLabel,
    stepSla,
    capWarning,
    elapsedWorkingDays,
    overdueCount,
    warningCount,
    isPaused,
    pauseOwner: obRecord.sla_pause_owner || "",
    pauseReason: obRecord.sla_paused_reason || ""
  };
}

function formatSlaRemainingText(slaInfo) {
  if (!slaInfo) return "";
  if (slaInfo.statusCode === "DONE") return "Đã hoàn thành";
  if (!slaInfo.activated) return "Chưa kích hoạt";
  if (slaInfo.isSoft && slaInfo.remainingHours < 0) {
    return "Chờ biên bản ASM (Không tính trễ)";
  }
  const h = slaInfo.remainingHours;
  if (h < 0) {
    const lateH = Math.abs(h);
    return lateH >= 8 ? `Trễ ${(lateH / 8).toFixed(1)} ngày làm việc` : `Trễ ${Math.ceil(lateH)} giờ làm việc`;
  }
  return h >= 8 ? `Hạn còn: ${(h / 8).toFixed(1)} ngày làm việc` : `Hạn còn: ${Math.max(1, Math.round(h))} giờ làm việc`;
}

;

/* === js/email-templates.js === */
// -------------------------------------------------------------
// BỘ MẪU THƯ ĐIỀU PHỐI TỰ ĐỘNG 1 CHẠM (CHẶNG 3: B9, B10, B12)
// -------------------------------------------------------------

function generatePartnerCodeUpper(brandOrMerchantName) {
  const norm = (brandOrMerchantName || "PARTNER")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^a-zA-Z0-9\s]/g, "")
    .trim();
  const compact = norm.replace(/\s+/g, "");
  return (compact || "PARTNER").toUpperCase();
}

function getOnboardingEmailMeta(obRecord) {
  const legalFallback = obRecord?.merchant_name || "Đối Tác Mới";
  const aliasClean = (obRecord?.alias || "").replace(/^@/, "").trim();
  const rawBrand = (obRecord?.brand_name || "").trim() || aliasClean || legalFallback;
  const brand = rawBrand
    .replace(/^(công\s*ty\s*(tnhh|cổ\s*phần|cp)|cty\s*(tnhh|cp)|hộ\s*kinh\s*doanh)(\s*(mtv|một\s*thành\s*viên|tm\s*dv|thương\s*mại\s*(?:và\s*)?dịch\s*vụ|đầu\s*tư))*/gi, "")
    .trim() || rawBrand;
  const saved = obRecord?.email_meta || {};
  const partnerCode = saved.partnerCode || generatePartnerCodeUpper(brand);
  const defaultLegal = /^công\s*ty/i.test(legalFallback) ? legalFallback : `Công ty Cổ phần ${legalFallback}`;
  return {
    brand,
    legalName: saved.legalName || defaultLegal,
    partnerCode,
    acqBank: saved.acqBank || "Pvcombank / VietinBank",
    posCount: saved.posCount || "10",
    posModel: saved.posModel || "SmartPOS N910",
    solutionName: saved.solutionName || (obRecord?.channel === "POS_PGW" ? "POS & Cổng Thanh Toán (PGW)" : "Paylink & Cổng Thanh Toán"),
    shopIdCount: saved.shopIdCount || "1",
    shopIdList: saved.shopIdList || `${partnerCode}_ONLINE_01`,
    paymentChannel: saved.paymentChannel || "Website / App / Paylink",
    paymentMethods: saved.paymentMethods || "Thẻ Quốc Tế (Visa/Master/JCB), Thẻ Nội Địa (ATM), Ví Payoo, VietQR"
  };
}

function buildStepEmailDraft(obRecord, stepNo, stepKey) {
  const m = getOnboardingEmailMeta(obRecord);
  const tkpyOffline = `PY7_${m.partnerCode}_POS`;
  const tkpyOnline = `PY7_${m.partnerCode}_PGW`;
  const rawCh = (obRecord?.channel || "POS").trim();
  const channelCode = (/pgw|paylink|online|web|app/i.test(rawCh) && !/pos/i.test(rawCh)) ? "PGW" : "POS";
  const resolvedKey = stepKey || (typeof resolveSopStepKey === "function" ? resolveSopStepKey(obRecord?.channel, stepNo) : null);

  if (resolvedKey === "BM03_POS" || (!resolvedKey && stepNo === 9)) {
    return {
      stepNo: stepNo || 9,
      stepLabel: `Bước B${stepNo || 9}: Yêu cầu cấp thiết bị SmartPOS (BM_03)`,
      to: "ASM Dept; OP PosHCM; OP PosHN",
      cc: "Omni Dept; Control Fee Group; Technical Terminal Operation",
      subject: `[${m.brand}] Yêu cầu cài đặt TK và Lắp đặt TBTT cho ${tkpyOffline} _ Đợt 1 (MN&MB)`,
      tkpyLabel: `TKPY Offline: ${tkpyOffline}`,
      body: `Dear ASM và T.OP HCM/HN,

KD gửi BM_03 triển khai SmartPOS cho Đối Tác mới ${m.brand}
- TKPY Offline: ${tkpyOffline}
- ACQ Bank: ${m.acqBank}
- Smart POS: ${m.posCount} máy
- Hình ảnh cửa hàng: Tệp Đính kèm
- Ghi chú: có thông số ngân hàng nào thỏa ưu tiên thì cài đặt và giao trước.

Nhờ xin thông số và hỗ trợ cấp máy cho Đối Tác.
Note: ASM xem chi tiết mail [${m.brand}] Request cấu hình đối tác mới

Em cảm ơn.`
    };
  }

  if (resolvedKey === "CONFIG_REQUEST" || (!resolvedKey && stepNo === 10)) {
    return {
      stepNo: stepNo || 10,
      stepLabel: `Bước B${stepNo || 10}: Request Cấu Hình Mới xin thông số (BM01 & BM01.01)`,
      to: "Đội ngũ Kỹ thuật ASM (ASM Team)",
      cc: "Trưởng Bộ Phận (TBP)",
      subject: `[${m.brand}] Request cấu hình đối tác mới`,
      tkpyLabel: `TKPY Offline: ${tkpyOffline}`,
      body: `Dear ASM,

Em gửi BM 01 và BM 01.01 (PDF+Excel) đã được các bộ phận ký nháy, nhờ team xác nhận vào file và xin thông số.

- Đối tác: ${m.legalName}
- TKPY Offline: ${tkpyOffline}
- Giấy phép, chứng từ: đính kèm

Nhờ Team hỗ trợ cấu hình cho Đối Tác.`
    };
  }

  if (resolvedKey === "CORE_GOLIVE" || (!resolvedKey && stepNo === 12)) {
    return {
      stepNo: stepNo || 12,
      stepLabel: `Bước B${stepNo || 12}: Yêu cầu Go-live ShopID (Core Team)`,
      to: "Đội ngũ Vận hành Core Payments (Core Team)",
      cc: "Trưởng Bộ Phận (TBP); Vận hành Ecom",
      subject: `[Payoo Core] Yêu cầu Go-live ${m.shopIdCount} ShopID ${m.solutionName} - ${m.legalName}`,
      tkpyLabel: `TKPY Online: ${tkpyOnline}`,
      body: `Dear Core Team,

Đối tác mới ${m.legalName} cần golive ${m.shopIdCount} shopID cho ${m.solutionName}:

- TKPY Online: ${tkpyOnline}
- Kênh: ${m.paymentChannel}
- ShopID: ${m.shopIdList}
- Phương thức thanh toán: ${m.paymentMethods}
- Thời gian mong muốn: càng sớm càng tốt

**File đính kèm là logo

- Nhờ kỹ thuật hỗ trợ golive giúp em nhé

Em cảm ơn ạ`
    };
  }

  if (resolvedKey === "TBP_APPROVE") {
    return {
      stepNo: stepNo || 3,
      stepLabel: `Bước B${stepNo || 3}: Nhờ Trưởng Bộ Phận (TBP) duyệt CMS`,
      to: "Trưởng Bộ Phận (TBP)",
      cc: "Omni Dept",
      subject: `[${m.brand}] Nhờ TBP duyệt hồ sơ Hợp đồng trên CMS (${tkpyOffline})`,
      tkpyLabel: `TKPY: ${tkpyOffline}`,
      body: `Dear anh/chị TBP,\n\nEm đã trình bộ Hợp đồng & Phụ lục của Đối tác ${m.legalName} (${m.brand}) lên CMS.\nNhờ anh/chị xem xét và phê duyệt giúp em để kịp tiến độ chuyển FC/LC trong ngày.\n\nEm cảm ơn ạ.`
    };
  }

  if (resolvedKey === "FC_APPROVE" || resolvedKey === "LC_APPROVE") {
    const deptLabel = resolvedKey === "FC_APPROVE" ? "Tài chính (FC)" : "Pháp chế (LC)";
    return {
      stepNo: stepNo || 5,
      stepLabel: `Bước B${stepNo || 5}: Đôn đốc ${deptLabel} duyệt hồ sơ`,
      to: resolvedKey === "FC_APPROVE" ? "Phòng Tài chính (FC)" : "Phòng Pháp chế (LC)",
      cc: "Trưởng Bộ Phận (TBP)",
      subject: `[${m.brand}] Nhờ ${deptLabel} ưu tiên duyệt hồ sơ CMS — ${m.legalName}`,
      tkpyLabel: `Kênh: ${channelCode}`,
      body: `Dear team ${deptLabel},\n\nBộ hồ sơ Hợp đồng của Đối tác ${m.legalName} (${m.brand}) đã hoàn tất bước TBP duyệt và up 2 bản PDF lên CMS.\nNhờ team ${deptLabel} hỗ trợ kiểm tra và phê duyệt giúp em đúng SLA T+1 để kịp trình Ban Giám Đốc ký.\n\nEm cảm ơn team nhiều ạ.`
    };
  }

  if (resolvedKey === "SEND_PARTNER") {
    return {
      stepNo: stepNo || 8,
      stepLabel: `Bước B${stepNo || 8}: Gửi / Đôn đốc Đối tác ký Hợp đồng`,
      to: `Đại diện ${m.brand}`,
      cc: "Omni Dept",
      subject: `[${m.brand}-PAYOO] Gửi Bộ Hợp Đồng đã ký đóng mộc & Đề nghị ký hoàn trả`,
      tkpyLabel: `Đối tác: ${m.legalName}`,
      body: `Dear anh/chị ${m.brand},\n\nPayoo đã hoàn tất ký và đóng mộc Bộ Hợp Đồng hợp tác dịch vụ thanh toán với ${m.legalName}.\nEm gửi anh/chị bộ hợp đồng để ký tên, đóng mộc và gửi lại giúp em 01 bản gốc + bản scan màu để team tiến hành bước cấp thiết bị / cấu hình Go-live.\n\nEm cảm ơn anh/chị!`
    };
  }

  if (resolvedKey === "DEVOPS_MAPPING") {
    return {
      stepNo: stepNo || 15,
      stepLabel: `Bước B${stepNo || 15}: Yêu cầu DevOps mở IP Whitelist & Mapping cấu hình`,
      to: "DevOps Team",
      cc: "Trưởng Bộ Phận (TBP); Core Team",
      subject: `[DevOps] Yêu cầu mở IP Whitelist & Mapping cấu hình trả góp — ${m.brand}`,
      tkpyLabel: `TKPY: ${tkpyOffline} / ${tkpyOnline}`,
      body: `Dear team DevOps,\n\nNhờ team hỗ trợ mapping cấu hình trả góp / mở Whitelist IP Callback cho Đối tác mới ${m.legalName} (${m.brand}):\n- Kênh triển khai: ${m.solutionName}\n- TKPY: ${tkpyOffline} / ${tkpyOnline}\n\nNhờ team hỗ trợ giúp em để kịp lịch nghiệm thu UAT với đối tác.\n\nEm cảm ơn ạ.`
    };
  }

  if (resolvedKey === "TRAINING") {
    return {
      stepNo: stepNo || 17,
      stepLabel: `Bước B${stepNo || 17}: Request Training thu ngân Pilot / Go-Live`,
      to: "ASM Dept & Vận hành",
      cc: `Đại diện ${m.brand}`,
      subject: `[${m.brand}] Request lịch Training thu ngân & Quét thử thiết bị Go-Live`,
      tkpyLabel: `TKPY: ${tkpyOffline}`,
      body: `Dear team ASM & Vận hành,\n\nĐối tác ${m.legalName} (${m.brand}) đã sẵn sàng thiết bị SmartPOS / cổng thanh toán.\nNhờ team sắp xếp lịch Training hướng dẫn thu ngân và test giao dịch thực tế cho các cửa hàng của đối tác.\n\nEm cảm ơn team ạ.`
    };
  }

  return null;
}

function ensureOnboardingEmailModal() {
  if (document.getElementById("modal-onboarding-email")) return;
  const div = document.createElement("div");
  div.id = "modal-onboarding-email";
  div.className = "hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4";
  div.innerHTML = `
    <div class="bg-white w-full max-w-2xl rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
      <div class="px-5 py-4 bg-slate-900 text-white flex items-center justify-between gap-3">
        <div>
          <h3 id="email-modal-title" class="text-sm font-black">Soạn Thư Điều Phối Tự Động</h3>
          <p id="email-modal-tkpy" class="text-[11px] text-teal-300 font-mono mt-0.5"></p>
        </div>
        <button type="button" onclick="closeOnboardingEmailModal()" class="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 hover:text-white transition">✕</button>
      </div>

      <div class="p-5 space-y-3 overflow-y-auto text-xs">
        <div id="email-var-grid" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 items-end p-3 rounded-xl bg-slate-50 border border-slate-200">
          <div>
            <label class="block text-[10px] font-bold text-slate-500 mb-1">Mã đối tác (In hoa)</label>
            <input id="email-var-code" oninput="refreshOnboardingEmailPreview()" type="text" class="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono font-bold uppercase outline-none focus:border-teal-500" />
          </div>
          <div>
            <label class="block text-[10px] font-bold text-slate-500 mb-1">Tên pháp nhân đầy đủ</label>
            <input id="email-var-legal" oninput="refreshOnboardingEmailPreview()" type="text" class="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg outline-none focus:border-teal-500" />
          </div>
          <div>
            <label id="email-var-extra-label" class="block text-[10px] font-bold text-slate-500 mb-1">Số lượng máy POS / ShopID</label>
            <input id="email-var-extra" oninput="refreshOnboardingEmailPreview()" type="text" class="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg outline-none focus:border-teal-500" />
          </div>
          <div id="email-var-acq-wrap">
            <label class="block text-[10px] font-bold text-slate-500 mb-1">ACQ Bank</label>
            <input id="email-var-acq" oninput="refreshOnboardingEmailPreview()" type="text" placeholder="VD: Pvcombank / VietinBank" class="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg outline-none focus:border-teal-500" />
          </div>
        </div>

        <div class="space-y-2">
          <div class="flex items-center gap-2 text-[11px]">
            <span class="font-bold text-slate-500 w-20 whitespace-nowrap shrink-0">Người nhận:</span>
            <input id="email-field-to" type="text" class="flex-1 min-w-0 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-700 outline-none" />
          </div>
          <div class="flex items-center gap-2 text-[11px]">
            <span class="font-bold text-slate-500 w-20 whitespace-nowrap shrink-0">Đồng gửi:</span>
            <input id="email-field-cc" type="text" class="flex-1 min-w-0 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-700 outline-none" />
          </div>
          <div class="flex items-center gap-2 text-[11px]">
            <span class="font-bold text-slate-500 w-20 whitespace-nowrap shrink-0">Tiêu đề:</span>
            <input id="email-field-subject" type="text" class="flex-1 min-w-0 px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-bold text-slate-900 outline-none focus:border-teal-500" />
          </div>
        </div>

        <div>
          <label class="block text-[11px] font-bold text-slate-500 mb-1">Nội dung thư (đã điền sẵn dữ liệu đối tác)</label>
          <textarea id="email-field-body" rows="11" class="w-full p-3 bg-white border border-slate-300 rounded-xl font-sans text-xs leading-relaxed text-slate-800 outline-none focus:border-teal-500"></textarea>
        </div>
      </div>

      <div class="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
        <button onclick="openEmailInMailApp()" class="px-3.5 py-2 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-xl font-bold transition">Mở ứng dụng Email</button>
        <div class="flex items-center gap-2">
          <button onclick="copyOnboardingEmailSubject()" class="px-3.5 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl font-bold transition">Sao chép Tiêu đề</button>
          <button onclick="copyOnboardingEmailBody()" class="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-bold shadow-xs transition">Sao chép Nội dung thư</button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(div);
}

let activeEmailCtx = { obId: null, stepNo: 9, stepKey: "BM03_POS" };

function openOnboardingEmailModal(obId, stepNo, stepKey) {
  ensureOnboardingEmailModal();
  const ob = onboardingList.find(o => o.id === obId);
  if (!ob) return;
  const resolvedKey = stepKey || (typeof resolveSopStepKey === "function" ? resolveSopStepKey(ob.channel, stepNo) : null) || (stepNo === 12 ? "CORE_GOLIVE" : (stepNo === 10 ? "CONFIG_REQUEST" : "BM03_POS"));
  activeEmailCtx = { obId, stepNo, stepKey: resolvedKey };

  const meta = getOnboardingEmailMeta(ob);
  document.getElementById("email-var-code").value = meta.partnerCode;
  document.getElementById("email-var-legal").value = meta.legalName;
  document.getElementById("email-var-extra-label").textContent = resolvedKey === "CORE_GOLIVE" ? "Danh sách mã ShopID" : "Số lượng máy POS";
  document.getElementById("email-var-extra").value = resolvedKey === "CORE_GOLIVE" ? meta.shopIdList : meta.posCount;
  const acqInput = document.getElementById("email-var-acq");
  const acqWrap = document.getElementById("email-var-acq-wrap");
  const varGrid = document.getElementById("email-var-grid");
  if (acqInput) acqInput.value = meta.acqBank;
  if (acqWrap) acqWrap.classList.toggle("hidden", resolvedKey !== "BM03_POS");
  if (varGrid) {
    varGrid.className = resolvedKey === "BM03_POS"
      ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 items-end p-3 rounded-xl bg-slate-50 border border-slate-200"
      : "grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end p-3 rounded-xl bg-slate-50 border border-slate-200";
  }

  refreshOnboardingEmailPreview();
  document.getElementById("modal-onboarding-email").classList.remove("hidden");
}

function refreshOnboardingEmailPreview() {
  const ob = onboardingList.find(o => o.id === activeEmailCtx.obId);
  if (!ob) return;
  ob.email_meta = ob.email_meta || {};
  ob.email_meta.partnerCode = (document.getElementById("email-var-code").value || "").toUpperCase().trim() || generatePartnerCodeUpper(ob.brand_name || ob.merchant_name);
  ob.email_meta.legalName = document.getElementById("email-var-legal").value.trim() || ob.merchant_name;
  if (activeEmailCtx.stepKey === "CORE_GOLIVE") {
    ob.email_meta.shopIdList = document.getElementById("email-var-extra").value.trim() || `${ob.email_meta.partnerCode}_ONLINE_01`;
  } else {
    ob.email_meta.posCount = document.getElementById("email-var-extra").value.trim() || "10";
  }
  const acqEl = document.getElementById("email-var-acq");
  if (acqEl && activeEmailCtx.stepKey === "BM03_POS") {
    ob.email_meta.acqBank = acqEl.value.trim() || "Pvcombank / VietinBank";
  }
  saveOnboardingStorage();

  const draft = buildStepEmailDraft(ob, activeEmailCtx.stepNo, activeEmailCtx.stepKey);
  if (!draft) return;

  document.getElementById("email-modal-title").textContent = draft.stepLabel;
  document.getElementById("email-modal-tkpy").textContent = draft.tkpyLabel;
  document.getElementById("email-field-to").value = draft.to;
  document.getElementById("email-field-cc").value = draft.cc;
  document.getElementById("email-field-subject").value = draft.subject;
  document.getElementById("email-field-body").value = draft.body;
}

function closeOnboardingEmailModal() {
  document.getElementById("modal-onboarding-email")?.classList.add("hidden");
}

function copyOnboardingEmailSubject() {
  const subj = document.getElementById("email-field-subject")?.value || "";
  if (navigator.clipboard) navigator.clipboard.writeText(subj);
  if (typeof addNotificationLog === "function") addNotificationLog(`Đã sao chép tiêu đề thư B${activeEmailCtx.stepNo}: "${subj}"`);
  showToast("✓ Đã sao chép tiêu đề thư!");
}

function copyOnboardingEmailBody() {
  const body = document.getElementById("email-field-body")?.value || "";
  if (navigator.clipboard) navigator.clipboard.writeText(body);
  if (typeof addNotificationLog === "function") addNotificationLog(`Đã sao chép nội dung thư điều phối Bước B${activeEmailCtx.stepNo}`);
  showToast("✓ Đã sao chép nội dung thư điều phối!");
}

function openEmailInMailApp() {
  const subj = encodeURIComponent(document.getElementById("email-field-subject")?.value || "");
  const body = encodeURIComponent(document.getElementById("email-field-body")?.value || "");
  window.location.href = `mailto:?subject=${subj}&body=${body}`;
}

;

/* === js/attio-engine.js === */
// -------------------------------------------------------------
// ATTIO OBJECT-ATTRIBUTE-RELATIONSHIP & ROLLUP ENGINE
// -------------------------------------------------------------

const ATTIO_STAGE_LABELS = {
  LEGAL_AND_CMS: "1. Pháp Lý & CMS",
  CONTRACT_AND_SIGNING: "2. Ký Kết & Bàn Giao",
  CONFIG_AND_HARDWARE: "3. Cấu Hình & Thiết Bị",
  TESTING_AND_GOLIVE: "4. Nghiệm Thu & Go-Live",
  HANDED_OVER: "5. Đã Bàn Giao (Handed Over)"
};

// Chuẩn hóa tiếng Việt không dấu để đối soát alias chính xác
function normalizeViText(str) {
  return (str || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Từ điển NLP Aliases theo semantic step_key (khớp chuẩn cho cả 4 kênh POS / POS_PAYLINK / POS_PGW / PGW)
const ATTIO_KEY_NLP_ALIASES = {
  MAKE_CONTRACT:   ["hop dong", "lam hop dong", "phu luc"],
  SUBMIT_CMS:      ["trinh cms", "cms"],
  TBP_APPROVE:     ["tbp duyet", "nho tbp duyet", "truong bo phan"],
  UPLOAD_PDF:      ["dua noi dung tbp duyet", "cap nhat tbp", "up lai cms", "2 ban pdf"],
  CORE_INTRO:      ["gioi thieu doi tac", "mail team core gioi thieu"],
  FC_APPROVE:      ["fc duyet", "tai chinh duyet"],
  LC_APPROVE:      ["lc duyet", "phap che duyet"],
  BGD_SIGN:        ["bgd", "gui bgd", "giam doc ky", "dong moc"],
  SEND_PARTNER:    ["gui doi tac", "ban giao hop dong"],
  PGW_UAT:         ["nghiem thu pgw", "uat pgw"],
  BM03_POS:        ["bm03", "bm 03", "gui asm", "cap may smartpos"],
  CONFIG_REQUEST:  ["request cau hinh", "cau hinh cong", "xin thong so"],
  SETUP_ACCOUNT:   ["tai khoan", "mat khau", "cai dat tk", "lap dat tbtt"],
  CORE_GOLIVE:     ["mail core", "core go live", "go live shopid"],
  SERVICE_FEE_5:   ["phi dich vu so", "bieu phi"],
  ASM_INSTALLMENT: ["asm cau hinh pos", "phi tra gop"],
  DEVOPS_MAPPING:  ["devops", "mo ip", "whitelist", "mapping"],
  ASM_BM01_SOFT:   ["bm01", "bien ban tra", "ky nhay asm"],
  TRAINING:        ["training", "quet thu", "test pos", "request training"],
  SCAN_CONTRACT:   ["scan hop dong", "luu hop dong", "ban scan"]
};

const ATTIO_STEP_NLP_ALIASES = {
  1: ATTIO_KEY_NLP_ALIASES.MAKE_CONTRACT,
  2: ATTIO_KEY_NLP_ALIASES.SUBMIT_CMS,
  3: ATTIO_KEY_NLP_ALIASES.TBP_APPROVE,
  4: ATTIO_KEY_NLP_ALIASES.UPLOAD_PDF,
  5: ATTIO_KEY_NLP_ALIASES.FC_APPROVE,
  6: ATTIO_KEY_NLP_ALIASES.LC_APPROVE,
  7: ATTIO_KEY_NLP_ALIASES.BGD_SIGN,
  8: ATTIO_KEY_NLP_ALIASES.SEND_PARTNER,
  9: ATTIO_KEY_NLP_ALIASES.BM03_POS,
  10: ATTIO_KEY_NLP_ALIASES.CONFIG_REQUEST,
  11: ATTIO_KEY_NLP_ALIASES.SETUP_ACCOUNT,
  12: ATTIO_KEY_NLP_ALIASES.CORE_GOLIVE,
  13: ATTIO_KEY_NLP_ALIASES.SERVICE_FEE_5,
  14: ATTIO_KEY_NLP_ALIASES.ASM_INSTALLMENT,
  15: ATTIO_KEY_NLP_ALIASES.DEVOPS_MAPPING,
  16: ATTIO_KEY_NLP_ALIASES.ASM_BM01_SOFT,
  17: ATTIO_KEY_NLP_ALIASES.TRAINING,
  18: ATTIO_KEY_NLP_ALIASES.SCAN_CONTRACT
};

function getStepNlpAliases(stepNo, title, stepKey, channel) {
  const resolvedKey = stepKey || (typeof resolveSopStepKey === "function" && channel ? resolveSopStepKey(channel, stepNo) : null);
  const base = (resolvedKey && ATTIO_KEY_NLP_ALIASES[resolvedKey]) || ATTIO_STEP_NLP_ALIASES[stepNo] || [`b${stepNo}`];
  const normTitle = normalizeViText(title);
  return Array.from(new Set([`b${stepNo}`, `buoc ${stepNo}`, ...base, normTitle]));
}

// Rollup Calculation: Tính số bước hoàn thành, % tiến độ và chuyển Stage tự động
function computeAttioProjectRollup(obRecord) {
  if (!obRecord || !Array.isArray(obRecord.tasks)) {
    return {
      completed_steps: 0,
      total_steps: 18,
      progress_rate: 0,
      current_stage: "LEGAL_AND_CMS"
    };
  }

  const totalSteps = obRecord.total_steps || obRecord.tasks.length || 18;
  const completedSteps = obRecord.tasks.filter(t => t.status === "DONE").length;
  const progressRate = totalSteps > 0 ? Math.round((completedSteps / totalSteps) * 100) : 0;

  const isDone = (no) => {
    const st = obRecord.tasks.find(t => t.step_no === no);
    return st ? st.status === "DONE" : false;
  };

  let currentStage = "LEGAL_AND_CMS";
  if (obRecord.graduated || (completedSteps === totalSteps && totalSteps > 0)) {
    currentStage = "HANDED_OVER";
  } else {
    // Stage Transition Trigger dựa trên các nhóm bước
    const legalDone = obRecord.tasks.filter(t => t.stage === "STAGE_LEGAL_CMS").every(t => t.status === "DONE");
    const signDone = obRecord.tasks.filter(t => t.stage === "STAGE_SIGN_HANDOVER").every(t => t.status === "DONE");
    const configDone = obRecord.tasks.filter(t => t.stage === "STAGE_CONFIG_DEVICE").every(t => t.status === "DONE");

    if (legalDone && !signDone) currentStage = "CONTRACT_AND_SIGNING";
    else if (legalDone && signDone && !configDone) currentStage = "CONFIG_AND_HARDWARE";
    else if (legalDone && signDone && configDone) currentStage = "TESTING_AND_GOLIVE";
    else if (isDone(7) && isDone(8) && !isDone(9)) currentStage = "CONFIG_AND_HARDWARE";
  }

  obRecord.current_stage = currentStage;
  obRecord.progress_rate = progressRate;
  obRecord.completed_steps = completedSteps;

  return {
    completed_steps: completedSteps,
    total_steps: totalSteps,
    progress_rate: progressRate,
    current_stage: currentStage
  };
}

// Xây dựng Attio Graph (companies -> deployment_projects -> deployment_steps) từ state hiện tại
function buildAttioGraph() {
  const companies = state.merchants.map(m => {
    const compId = `COMP_${m.id.toUpperCase().replace(/[^A-Z0-9]/g, "_")}`;
    const projs = state.projects.filter(p => p.merchant_id === m.id);
    const people = state.stakeholders.filter(s => s.merchant_id === m.id);
    return {
      company_id: compId,
      name: m.name,
      tier: "Key Account",
      industry: "F&B / Retail",
      account_owner: "Bryan Nguyen",
      projects: projs.map(p => p.id),
      stakeholders: people.map(s => s.id)
    };
  });

  const deployment_projects = onboardingList.map(ob => {
    const rollup = computeAttioProjectRollup(ob);
    const projId = `PRJ_${ob.merchant_name.toUpperCase().replace(/[^A-Z0-9]/g, "_")}_${ob.channel}`;
    return {
      project_id: projId,
      name: `${ob.merchant_name} - ${ob.channel}`,
      company: ob.linked_merchant_id || ob.id,
      solution_type: ob.channel.split("_"),
      current_stage: rollup.current_stage,
      total_steps: rollup.total_steps,
      completed_steps: rollup.completed_steps,
      progress_rate: rollup.progress_rate,
      is_blocked: false,
      steps: ob.tasks.map(t => ({
        step_id: `${projId}_B${t.step_no}`,
        project: projId,
        step_code: `B${t.step_no}`,
        title: t.title,
        stage_group: t.stage,
        is_completed: t.status === "DONE",
        completed_at: t.completed_at || null,
        completed_by: t.completed_by || null,
        nlp_aliases: getStepNlpAliases(t.step_no, t.title, t.key, ob.channel)
      }))
    };
  });

  return { companies, deployment_projects };
}

// Quy tắc 1 & 2: Context Resolution + NLP Step Matching theo đặc tả Attio
function resolveAttioCommandTarget(rawInput) {
  const normInput = normalizeViText(rawInput);

  // Ưu tiên 2: Target rõ ràng trong câu (tên Merchant/Company được gọi tên)
  let explicitOb = onboardingList.find(o => {
    const normName = normalizeViText(o.merchant_name);
    if (!normName) return false;
    if (normInput.includes(normName)) return true;
    // Khớp từ đầu tiên nếu tên chuỗi dài (VD: "Katinat" cho "Katinat Saigon Kafe")
    const firstWord = normName.split(" ")[0];
    return firstWord.length >= 4 && normInput.includes(firstWord);
  });

  // Ưu tiên 1: Context ngầm định (tab Onboarding đang mở)
  const targetOb = explicitOb
    || onboardingList.find(o => o.id === activeOnboardingId)
    || onboardingList.find(o => !o.graduated)
    || onboardingList[0];

  if (!targetOb) return { targetOb: null, targetStepNo: null, matchedBy: null };

  // Tách câu nếu có từ nối "hoặc" (VD: "xong B3 hoặc TBP duyệt") -> ưu tiên kiểm tra tất cả vế
  let targetStepNo = null;
  let matchedBy = null;

  // 1. Khớp trực tiếp mã bước B1..B18
  const stepMatches = [...normInput.matchAll(/\b(?:b|buoc|step)\s*(\d{1,2})\b/g)];
  if (stepMatches.length > 0) {
    const nums = stepMatches
      .map(m => parseInt(m[1], 10))
      .filter(n => n >= 1 && n <= targetOb.tasks.length);
    if (nums.length > 0) {
      targetStepNo = Math.max(...nums);
      matchedBy = `B${targetStepNo}`;
    }
  }

  // 2. Nếu chưa ra mã bước, quét từ điển nlp_aliases của từng bước
  if (targetStepNo === null) {
    const cleaned = normInput
      .replace(normalizeViText(targetOb.merchant_name), "")
      .replace(/\b(xong|hoan thanh|done|da|toi|cho|cua|ben|doi tac|hoac|or|nha|nhe|roi)\b/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    let bestScore = 0;
    targetOb.tasks.forEach(t => {
      const aliases = getStepNlpAliases(t.step_no, t.title, t.key, targetOb.channel);
      aliases.forEach(alias => {
        if (alias.length >= 3 && (normInput.includes(alias) || (cleaned && cleaned.includes(alias)))) {
          const score = alias.length + (t.status !== "DONE" ? 5 : 0);
          if (score > bestScore) {
            bestScore = score;
            targetStepNo = t.step_no;
            matchedBy = alias;
          }
        }
      });
    });

    // Fallback: khớp từng token trong tiêu đề bước
    if (targetStepNo === null && cleaned.length >= 2) {
      const tokens = cleaned.split(" ").filter(w => w.length >= 2);
      if (tokens.length > 0) {
        const candidates = targetOb.tasks.filter(t => {
          const nt = normalizeViText(t.title);
          return tokens.every(tok => nt.includes(tok));
        });
        if (candidates.length > 0) {
          const picked = candidates.find(c => c.status !== "DONE") || candidates[0];
          targetStepNo = picked.step_no;
          matchedBy = cleaned;
        }
      }
    }
  }

  return { targetOb, targetStepNo, matchedBy, isExplicitCompany: !!explicitOb };
}

// Quy tắc 2 & 3: Thực thi Mutation trên Attio Record + Rollup + Trả Event Sync
function mutateAttioDeploymentStep(targetOb, targetStepNo, rawInput) {
  if (!targetOb || !targetStepNo) return null;

  const nowIso = new Date().toISOString();
  targetOb.tasks.forEach(t => {
    if (t.step_no <= targetStepNo) {
      if (t.status !== "DONE") {
        t.status = "DONE";
        t.completed_at = nowIso;
        t.completed_by = "ANTIGRAVITY_AUTOMATION";
      }
    }
  });

  const rollup = computeAttioProjectRollup(targetOb);
  const updatedStep = targetOb.tasks.find(t => t.step_no === targetStepNo);
  const projId = `PRJ_${targetOb.merchant_name.toUpperCase().replace(/[^A-Z0-9]/g, "_")}_${targetOb.channel}`;

  const eventResult = {
    event: "AUTOMATION_EXECUTION_SUCCESS",
    input_hook: {
      event: "QUICK_COMMAND_SUBMITTED",
      raw_input: rawInput,
      timestamp: nowIso
    },
    mutation_payload: {
      action: "MUTATE_ATTIO_RECORD",
      target_object: "deployment_steps",
      lookup: { project_id: projId, step_code: `B${targetStepNo}` },
      attributes_to_update: {
        is_completed: true,
        completed_at: nowIso,
        completed_by: "ANTIGRAVITY_AUTOMATION"
      }
    },
    data: {
      target_company: targetOb.merchant_name,
      target_project_id: projId,
      updated_step: {
        step_code: `B${targetStepNo}`,
        title: updatedStep ? updatedStep.title : `Bước ${targetStepNo}`,
        is_completed: true
      },
      rollup_summary: rollup,
      toast_notification: {
        type: "SUCCESS",
        message: `Đã cập nhật hoàn thành B${targetStepNo} (${updatedStep ? updatedStep.title : ''}) cho ${targetOb.merchant_name} • ${rollup.progress_rate}% (${ATTIO_STAGE_LABELS[rollup.current_stage] || rollup.current_stage})`
      }
    }
  };

  window.lastAttioEvent = eventResult;
  return eventResult;
}

;

/* === js/mcc-data.js === */
// Dữ liệu MCC Online STB (tự động trích xuất từ file tổng hợp)
const STB_MCC_RECORDS = [{"c":"5621","m":"Women’s Ready-To-Wear Stores","co":"CÔNG TY TRÁCH NHIỆM HỮU HẠN THỜI TRANG HẠNH","s":"Mua bán hàng hóa","d":"Thời trang nữ"},{"c":"5122","m":"Drugs, Drug Proprietaries, and Druggist Sundries","co":"CÔNG TY TNHH ZUELLIG PHARMA VIỆT NAM","s":"Khác","d":"Phân phối Dược phẩm, Thuốc"},{"c":"5122","m":"Drugs, Drug Proprietaries, and Druggist Sundries","co":"CÔNG TY TNHH THƯƠNG MẠI DƯỢC PHẨM SANG","s":"Khác","d":"Phân phối Dược phẩm, Thuốc"},{"c":"5722","m":"Household Appliance Stores","co":"CÔNG TY TNHH CALLME","s":"Khác","d":"Buôn bán máy lọc nước"},{"c":"5977","m":"Cosmetic Stores","co":"CÔNG TY TNHH L’OREAL VIỆT NAM","s":"Mua bán hàng hóa","d":"Hoạt động mua bán hàng hóa chăm sóc sắc đẹp, mỹ phẩm, các sản phẩm nhuộm tóc, dưỡng da, chống nắng, trang điểm, nước hoa và chăm sóc tóc. L’Oréal đã đưa về thị trường Việt Nam 10 thương hiệu mỹ phẩm thuộc 4 ngành hàng như dưới đây: • Ngành hàng cao cấp: Lancôme, Yves Saint Laurent, Kiehl’s, Shu Uemura • Ngành hàng tiêu dùng: L’Oréal Paris và Maybelline New York • Ngành hàng tóc chuyên nghiệp: L’Oréal Professionnel và Kérastase • Ngành hàng dược mỹ phẩm: Vichy và La Roche-Posay"},{"c":"4722","m":"Travel Agencies and Tour Operators","co":"CÔNG TY CỔ PHẦN DỊCH VỤ DU LỊCH BẾN THÀNH","s":"Du lịch","d":"Bán vé, tour du lịch"},{"c":"5712","m":"Furniture, Home Furnishings, and Equipme","co":"CÔNG TY CỔ PHẦN CAO SU SÀI GÒN – KYMDAN","s":"Mua bán hàng hóa","d":"Nệm cao su"},{"c":"5691","m":"Men’s and Women’s Clothing Stores","co":"HỘ KINH DOANH THE FRECKLES STUDIOS","s":"Mua bán hàng hóa","d":"Thời trang"},{"c":"5948","m":"Luggage and Leather Goods Stores","co":"CÔNG TY TNHH BANYAN VIỆT NAM","s":"Mua bán hàng hóa","d":"Bán Vali, túi xách cao cấp"},{"c":"5977","m":"Cosmetic Stores","co":"HỘ KINH DOANH HOÀNG THIÊN ÂN","s":"Khác","d":"bán vé sự kiện ca nhạc"},{"c":"5977","m":"Cosmetic Stores","co":"CÔNG TY TNHH AMOREPACIFIC VIỆT NAM","s":"Mua bán hàng hóa","d":"Chuỗi mỹ phẩm Hàn Quốc như Innisfree, Sulwhasoo, Laneige"},{"c":"4511","m":"Airlines and Air Carriers (Not Elsewhere Classified)","co":"CÔNG TY TNHH MTV THƯƠNG MẠI NGUYỄN DƯƠNG","s":"Vận tải, vận chuyển","d":"bán vé máy bay"},{"c":"5122","m":"Drugs, Drug Proprietaries, and Druggist Sundries","co":"CÔNG TY TNHH ORIFLAME VIỆT NAM","s":"Mua bán hàng hóa","d":"Phân phối độc quyền những sản phẩm làm đẹp như: nước hoa, dưỡng da, chăm sóc cá nhân, phụ kiện và thực phẩm chức năng bổ sung dinh dưỡng đến từ Thụy Điển"},{"c":"5094","m":"Precious Stones and Metals, Watches and","co":"CÔNG TY CỔ PHẦN S&S TIMER","s":"Mua bán hàng hóa","d":"Bán buôn, bán lẻ đồng hồ cao cấp, hàng xa xỉ với các thương hiệu: BREITLING, SEVENFRIDAY, MESSIKA, BACCARAT,…"},{"c":"5399","m":"Miscellaneous General Merchandise","co":"CÔNG TY TNHH NATULIFE","s":"Mua bán hàng hóa","d":"thực phẩm chức năng"},{"c":"7997","m":"Membership Clubs","co":"CÔNG TY CỔ PHẦN 25 FIT","s":"Khác","d":"Hoạt động của các phòng tập thể dục, thể thao"},{"c":"5734","m":"Computer Software Stores","co":"CÔNG TY CỔ PHẦN CÔNG NGHỆ SỨC KHỎE AIHEALTH","s":"Dịch vụ phần mềm","d":"Phần mềm đặt khám"},{"c":"5734","m":"Computer Software Stores","co":"CÔNG TY TNHH CHỢ TỐT","s":"Dịch vụ phần mềm","d":"Dịch vụ đặt cọc món hàng hóa, user khi lên app/web Chợ tốt, sau khi xem qua hàng hóa trên trang người bán -> đồng ý mua món hàng -> tiếnh hành đặt cọc & thanh toán qua cổng Payoo"},{"c":"4722","m":"Travel Agencies and Tour Operators","co":"CÔNG TY CỔ PHẦN QUẢN LÝ ĐIỂM ĐẾN TOÀN CẦU","s":"Du lịch","d":"Kinh doanh tour du lịch"},{"c":"5812","m":"Eating Places and Restaurants","co":"CÔNG TY TNHH DI GUSTO","s":"Lưu trú và ăn uống","d":"nhà hàng"},{"c":"8299","m":"Schools and Educational Services (Not Elsewhere Classified)","co":"VIỆN NGHIÊN CỨU KHOA HỌC GIÁO DỤC","s":"Giáo dục và đào tạo","d":"bán khóa học"},{"c":"5310","m":"Discount Stores","co":"CÔNG TY CỔ PHẦN DAYONE","s":"Khác","d":"voucher"},{"c":"8099","m":"Medical Services and Health Practitioners (Not Elsewhere Classified)","co":"CÔNG TY CỔ PHẦN BỆNH VIỆN ĐA KHOA HOÀN MỸ ĐÀ LẠT","s":"Bệnh viện, dịch vụ y tế","d":"Bệnh viện Tư"},{"c":"6513","m":"Real Estate Agents and Managers - Rental","co":"CÔNG TY TNHH PHÁT TRIỂN PHÚ HƯNG THỊNH","s":"Khác","d":"Bất động sản"},{"c":"5047","m":"Medical, Dental, Ophthalmic and Hospital","co":"CÔNG TY CỔ PHẦN KỀM NGHĨA","s":"Mua bán hàng hóa","d":"Sản xuất kềm và cung cấp dụng cụ, dịch vụ về chăm sóc sắc đẹp."},{"c":"5977","m":"Cosmetic Stores","co":"CÔNG TY TNHH THƯƠNG MẠI LINKV","s":"Mua bán hàng hóa","d":"thực phẩm, hàng hóa, mỹ phẩm"},{"c":"5973","m":"Religious Goods Stores","co":"CÔNG TY CỔ PHẦN THƯƠNG MẠI DỊCH VỤ CHÍNH TÍN","s":"Thương mại điện tử","d":"Sàn giao dịch thương mại điện tử, cung cấp các sản phẩm liên quan đến đời sống và tâm linh trong Phật giáo"},{"c":"4722","m":"Travel Agencies and Tour Operators","co":"CÔNG TY TNHH SPUREN","s":"Dịch vụ phần mềm","d":"Booking vé ,khách sạn"},{"c":"5995","m":"Pet Shops, Pet Foods and Supplies Stores","co":"CÔNG TY TRÁCH NHIỆM HỮU HẠN TRE MO LO","s":"Mua bán hàng hóa","d":"Bán thức ăn cho chó, mèo"},{"c":"5712","m":"Furniture, Home Furnishings, and Equipme","co":"CÔNG TY TNHH MỘT THÀNH VIÊN LQ INTERNATIONAL","s":"Mua bán hàng hóa","d":"Bán hàng nội ngoại thất"},{"c":"5734","m":"Computer Software Stores","co":"CÔNG TY TNHH YOUMED VIỆT NAM","s":"Bệnh viện, dịch vụ y tế","d":"Phần mềm đặt khám"},{"c":"4812","m":"Telecommunication Equipment and Telephon","co":"Công ty TNHH Thương mại và Đầu Tư Digiworld Hà Nội","s":"Thương mại điện tử","d":"Sản phẩm điện tử, máy tính, điện thoại"},{"c":"5977","m":"Cosmetic Stores","co":"CÔNG TY TNHH VENESA","s":"Thương mại điện tử","d":"Mỹ phẩm"},{"c":"5944","m":"Jewelry Stores, Watches, Clocks, and Silverware Stores","co":"CÔNG TY TNHH MỘT THÀNH VIÊN VÀNG BẠC ĐÁ QUÝ NGÂN HÀNG SÀI GÒN THƯƠNG TÍN","s":"Mua bán hàng hóa","d":"Trang sức, mỹ nghệ vàng"},{"c":"5310","m":"Discount Stores","co":"CÔNG TY CỔ PHẦN SHOPINESS","s":"Thương mại điện tử","d":"Ứng dụng làm các promotion hoàn tiền cho khách hàng sau khi mua sắm trên các sàn TMDT"},{"c":"5533","m":"Automotive Parts and Accessories Stores","co":"CÔNG TY TNHH PHÂN PHỐI TRISTAR","s":"Khác","d":"Bán phụ tùng và các bộ phận phụ trợ của ô tô, mô tô, xe máy và xe có động cơ khác"},{"c":"5499","m":"Miscellaneous Food Stores","co":"Công ty TNHH TMDV Vạn Thịnh Hưng","s":"Mua bán hàng hóa","d":""},{"c":"5192","m":"Books, Periodicals, and Newspapers","co":"CÔNG TY TNHH SÁCH ĐIỆN TỬ TRẺ","s":"Mua bán hàng hóa","d":"sách điện tử"},{"c":"4789","m":"Transportation Services (Not Elsewhere Classified)","co":"CÔNG TY TNHH ALEKA VIETNAM","s":"Vận tải, vận chuyển","d":"Vận tải, vận chuyển"},{"c":"4789","m":"Transportation Services (Not Elsewhere Classified)","co":"CÔNG TY CỔ PHẦN ĐẦU TƯ VÀ XUẤT NHẬP KHẨU AN PHÁT","s":"Vận tải, vận chuyển","d":"Vận tải, vận chuyển"},{"c":"5499","m":"Miscellaneous Food Stores","co":"CÔNG TY TNHH KADA","s":"Mua bán hàng hóa","d":"Bán mỳ gói"},{"c":"7299","m":"Miscellaneous Personal Services","co":"CÔNG TY TNHH MTV ĐIỀU KẾ TIẾP","s":"Dịch vụ cá nhân khác","d":"Dịch vụ cá nhân khác"},{"c":"5192","m":"Books, Periodicals, and Newspapers","co":"CÔNG TY TNHH HAPPY LIVE","s":"Mua bán hàng hóa","d":"Cung cấp sách về lình vực kinh doanh đầu tư tài chính"},{"c":"5262","m":"Marketplaces","co":"CÔNG TY TNHH SILVRR VISION","s":"Thương mại điện tử","d":"ứng dụng thương mại điện tử hỗ trợ mua trả góp, vay tiền online không cần thẻ tín dụng."},{"c":"7997","m":"Membership Clubs","co":"CÔNG TY CỔ PHẦN WE SPORT VIETNAM","s":"Dịch vụ cá nhân khác","d":"fitness"},{"c":"7311","m":"Creative","co":"CÔNG TY CỔ PHẦN NCT","s":"Giải trí","d":"Giải trí"},{"c":"4812","m":"Telecommunication Equipment and Telephon","co":"Công Ty Cổ Phần Đầu Tư Phát Triển Công Nghệ Toàn Cầu","s":"Mua bán hàng hóa","d":"Mua bán - Sữa chữa Thiết bị điện thoại"},{"c":"4789","m":"Transportation Services (Not Elsewhere Classified)","co":"CÔNG TY TNHH EASYBOOK.COM VIỆT NAM","s":"Vận tải, vận chuyển","d":"vận tải"},{"c":"5122","m":"Drugs, Drug Proprietaries, and Druggist Sundries","co":"CÔNG TY TNHH DƯỢC SINH HỌC MONOPOWER","s":"Mua bán hàng hóa","d":"Cung cấp các loại thực phẩm chức năng"},{"c":"5947","m":"Gift, Card, Novelty and Souvenir Shops","co":"CÔNG TY CỔ PHẦN THƯƠNG MẠI QUỐC TẾ MAI TRẦN","s":"Mua bán hàng hóa","d":"Nhập khẩu và phân phối các sản phẩm dùng làm QUÀ TẶNG DOANH NGHIỆP như đồ dùng gia đình, Gốm sứ Minh Long"},{"c":"4812","m":"Telecommunication Equipment and Telephon","co":"HỘ KINH DOANH SHOP CU TÝ","s":"Mua bán hàng hóa","d":"Mua bán Macbook , máy tính, phụ kiện"},{"c":"6513","m":"Real Estate Agents and Managers","co":"CÔNG TY CỔ PHẦN CÔNG NGHỆ NETLINK VIỆT NAM","s":"Thông tin và truyền thông","d":"Cho thuê đât, bất động sản, căn hộ…"},{"c":"7997","m":"Membership Clubs","co":"CÔNG TY TNHH TRUNG TÂM THỂ DỤC THỂ HÌNH & YOGA CALIFORNIA [CALIFORNIA FITNESS & YOGA CENTERS]","s":"Khác","d":"CLB TDTT Fitness, Yoga"},{"c":"5691","m":"Men’s and Women’s Clothing Stores","co":"CÔNG TY TNHH THỜI TRANG VÀ MỸ PHẨM ÂU CHÂU","s":"Khác","d":"Nhà phân phối chính hãng các thương hiệu thời trang quốc tế hàng đầu VN"},{"c":"4812","m":"Telecommunication Equipment and Telephon","co":"CÔNG TY TNHH TÀI NĂNG","s":"Mua bán hàng hóa","d":"cửa hàng ĐTDD"},{"c":"4722","m":"Travel Agencies and Tour Operators","co":"CÔNG TY CỔ PHẦN GIẢI PHÁP CÔNG NGHỆ IREVOO","s":"Du lịch","d":"Du lịch"},{"c":"7230","m":"Beauty and Barber Shops","co":"CÔNG TY CỔ PHẦN THƯƠNG MẠI DỊCH VỤ 30 SHINE","s":"Dịch vụ cá nhân khác","d":"Cắt tóc"},{"c":"5122","m":"Drugs, Drug Proprietaries, and Druggist","co":"CÔNG TY CỔ PHẦN US EXPRESS","s":"Thương mại điện tử","d":"Cung cấp, phân phối sỉ, lẻ các dòng sản phẩm thực phẩm chức năng trên sàn Thương mại điện tử"},{"c":"4789","m":"Transportation Services (Not Elsewhere Classified)","co":"CÔNG TY TNHH THẾ GIỚI VÉ RẺ","s":"Vận tải, vận chuyển","d":"Vận tải, vận chuyển"},{"c":"5722","m":"Household Appliance Stores","co":"CÔNG TY TNHH EPICURE VINA","s":"Mua bán hàng hóa","d":"đồ dùng gia dụng"},{"c":"7011","m":"Lodging-Hotels, Motels, Resorts, Central","co":"CÔNG TY TNHH COMMEASURE SOLUTIONS VIỆT NAM","s":"Lưu trú và ăn uống","d":"Dịch vụ lưu trú - Khách sạn"},{"c":"7011","m":"Lodging-Hotels, Motels, Resorts, Central","co":"CÔNG TY TNHH VĨNH CÁT GIA","s":"Lưu trú và ăn uống","d":"Lưu trú và ăn uống"},{"c":"5722","m":"Household Appliance Stores","co":"CÔNG TY TNHH ĐÔNG DƯƠNG SÀI GÒN","s":"Mua bán hàng hóa","d":"đồ dùng gia đình"},{"c":"5039","m":"Construction Materials, Not Elsewhere Cl","co":"CÔNG TY CỔ PHẦN L.Q JOTON","s":"Mua bán hàng hóa","d":"vật liệu xây dựng"},{"c":"7311","m":"Creative","co":"CÔNG TY TNHH MỘT THÀNH VIÊN QUỲNH NGUYÊN GIA LAI","s":"Giải trí","d":"Giải trí"},{"c":"4789","m":"Transportation Services (Not Elsewhere Classified)","co":"CÔNG TY TNHH THƯƠNG MẠI VHA VIỆT NAM","s":"Vận tải, vận chuyển","d":"Vận tải, vận chuyển"},{"c":"7832","m":"Motion Picture Theaters","co":"CÔNG TY TNHH PAU’S COLLECTION","s":"Khác","d":"vé xem film"},{"c":"5732","m":"Electronics Stores","co":"HỘ KINH DOANH HOÀNG NGỌC VỮNG","s":"Mua bán hàng hóa","d":"đồ dùng điện tử"},{"c":"5949","m":"Sewing, Needlework, Fabric and Piece Goo","co":"Công ty TNHH PUSW","s":"Mua bán hàng hóa","d":"vải, thời trang may mặc"},{"c":"5499","m":"Miscellaneous Food Stores-Convenience St","co":"CÔNG TY TNHH POSI VIỆT NAM","s":"Mua bán hàng hóa","d":"thực phẩm"},{"c":"6513","m":"Real Estate Agents and Managers","co":"CÔNG TY CỔ PHẦN WE CREATE","s":"Mua bán hàng hóa","d":"Văn phòng cho thuê"},{"c":"8299","m":"Schools and Educational Services","co":"CÔNG TY TNHH DỊCH VỤ ANH NGỮ SONUS VIỆT NAM","s":"Khác","d":"giáo dục đào tạo"},{"c":"5712","m":"Furniture, Home Furnishings, and Equipme","co":"CÔNG TY TNHH JANG IN FURNITURE VIỆT NAM","s":"Mua bán hàng hóa","d":"Buôn bán Nội thất, đồ dùng Gia đình"},{"c":"6300","m":"Insurance Sales, Underwriting, and Premiums","co":"CÔNG TY TNHH BẢO HIỂM PHI NHÂN THỌ MSIG VIỆT NAM","s":"Bảo hiểm","d":"Bảo hiểm"},{"c":"4722","m":"Travel Agencies and Tour Operators","co":"CÔNG TY CỔ PHẦN BANDIDAU","s":"Thông tin và truyền thông","d":"vé du lịch"},{"c":"8299","m":"Schools and Educational Services (Not Elsewhere Classified)","co":"Công ty Cổ phần Giáo dục Lớp học nhỏ","s":"Giáo dục và đào tạo","d":"Tài liệu học tập trực tuyến"},{"c":"5399","m":"Miscellaneous General Merchandise","co":"CÔNG TY TNHH KAROT VIỆT NAM","s":"Dịch vụ cá nhân khác","d":"thực phẩm"},{"c":"7311","m":"Advertising","co":"CÔNG TY TNHH TRUYỀN THÔNG QUẢNG CÁO CHÂN TRỜI MỚI","s":"Khác","d":"TMĐT Đăng tin"},{"c":"5732","m":"Electronics Stores","co":"CÔNG TY TNHH MỘT THÀNH VIÊN TẦM NHÌN TƯƠNG LAI","s":"Mua bán hàng hóa","d":"cửa hàng loa"},{"c":"5944","m":"Jewelry Stores, Watches, Clocks, and Sil","co":"HỘ KINH DOANH W.A.T.C.H.E.S.O.F.U.S","s":"Mua bán hàng hóa","d":"Đồng hồ và phụ kiện lchinsh hãng"},{"c":"5977","m":"Cosmetic Stores","co":"CÔNG TY TNHH SMAVT INTERNATIONAL","s":"Mua bán hàng hóa","d":"mỹ phẩm"},{"c":"4722","m":"Travel Agencies and Tour Operators","co":"CÔNG TY TNHH LẠC HỒNG VIỄN DU","s":"Du lịch","d":"Booking vé ,khách sạn"},{"c":"5812","m":"Eating Places and Restaurants","co":"CÔNG TY TNHH MỘT THÀNH VIÊN NHÀ HÀNG TRÊN SÔNG","s":"Lưu trú và ăn uống","d":"nhà hàng"},{"c":"5732","m":"Electronics Stores","co":"Công ty Cổ Phần Thương Mại Vi Vi","s":"Mua bán hàng hóa","d":"Điện tử điện lạnh, đồ gia dụng, chăm sóc sức khỏe"},{"c":"5047","m":"Medical, Dental, Ophthalmic and Hospital","co":"CÔNG TY TNHH ZENYUM VIETNAM","s":"Mua bán hàng hóa","d":"Bán niềng răng"},{"c":"8299","m":"Schools and Educational Services (Not Elsewhere Classified)","co":"CÔNG TY TNHH CRIMSON EDUCATION","s":"Giáo dục và đào tạo","d":"Giáo dục và đào tạo"},{"c":"8299","m":"Schools and Educational Services (Not Elsewhere Classified)","co":"CÔNG TY CỔ PHẦN DỊCH VỤ ĐÀO TẠO VÀ TƯ VẤN DU HỌC","s":"Mua bán hàng hóa","d":"Họv viên dạy cao học Quản trị kinh doanh"},{"c":"5691","m":"Men’s and Women’s Clothing Stores","co":"CÔNG TY CỔ PHẦN THỜI TRANG LAHAVA","s":"Khác","d":"thời trang quần áo"},{"c":"5733","m":"Music Stores-Musical Instruments, Pianos","co":"CÔNG TY TNHH HỌC CỤ VÀ NỘI THẤT MOTA","s":"Mua bán hàng hóa","d":"dụng cụ nhạc"},{"c":"5621","m":"Women’s Ready-To-Wear Stores","co":"CÔNG TY TNHH WOW BODY","s":"Mua bán hàng hóa","d":"Bán đồ lót và gen bụng giảm eo USA trên website"},{"c":"5977","m":"Cosmetic Stores","co":"CÔNG TY TNHH THƯƠNG MẠI THANH LAN","s":"Thương mại điện tử","d":"Chuyên mỹ phẩm & TPCN nhập khẩu từ thương hiệu lớn thế giới."},{"c":"7311","m":"Advertising","co":"CÔNG TY TNHH CÔNG NGHỆ TRUYỀN THÔNG CHIÊU DƯƠNG","s":"Mua bán hàng hóa","d":"truyền thông"},{"c":"5051","m":"Metal Service Centers and Offices","co":"CÔNG TY TNHH XUẤT NHẬP KHẨU TÂM THIÊN PHÚC","s":"Mua bán hàng hóa","d":"cơ khí"},{"c":"5192","m":"Books, Periodicals, and Newspapers","co":"CÔNG TY CỔ PHẦN FONOS","s":"Khác","d":"Bán sách nói qua website, ứng dụng"},{"c":"7011","m":"Lodging-Hotels, Motels, Resorts, Central","co":"CÔNG TY TNHH NEONAGASHIMA","s":"Lưu trú và ăn uống","d":"Lưu trú và ăn uống"},{"c":"5722","m":"Household Appliance Stores","co":"CÔNG TY CỔ PHẦN VINA HOMESHOP","s":"Mua bán hàng hóa","d":"đồ dùng gia đình"},{"c":"7011","m":"Lodging-Hotels, Motels, Resorts, Central","co":"AGODA COMPANY PTE. LTD","s":"Lưu trú và ăn uống","d":"Lưu trú và ăn uống"},{"c":"4511","m":"Airlines and Air Carriers (Not Elsewhere Classified)","co":"CÔNG TY TNHH ATADI","s":"Vận tải, vận chuyển","d":"Đặt vé máy bay"},{"c":"5691","m":"Men’s and Women’s Clothing Stores","co":"CÔNG TY CỔ PHẦN FADO VIỆT NAM","s":"Thương mại điện tử","d":"Thời trang, thực phẩm chức năng, phụ kiện, Trang sức, Gia dụng, sách…"},{"c":"4511","m":"Airlines and Air Carriers (Not Elsewhere Classified)","co":"CÔNG TY CỔ PHẦN ELINES","s":"Vận tải, vận chuyển","d":"vé máy bay"},{"c":"5310","m":"Discount Stores","co":"CÔNG TY CỔ PHẦN HOTDEAL","s":"Khác","d":"Bán các Phiếu giảm giá của các Thương hiệu về quần áo, nhà hàng"},{"c":"7311","m":"creative","co":"CÔNG TY CỔ PHẦN CÔNG NGHỆ UTOP","s":"Giải trí","d":"TMDT"},{"c":"6513","m":"Real Estate Agents and Managers - Rental","co":"CÔNG TY CỔ PHẦN QUẢN LÝ BẤT ĐỘNG SẢN DKRA","s":"Khác","d":"Quản lý chung cư"},{"c":"4722","m":"Travel Agencies and Tour Operators","co":"CÔNG TY TNHH VEBAY247.VN","s":"Du lịch","d":"Booking vé ,khách sạn"},{"c":"7922","m":"Ticket Agencies and Theatrical Producers (Except Motion Pictures)","co":"CÔNG TY TNHH VV CREATIVE & ENTERTAINMENT","s":"Giải trí","d":"ca nhạc"},{"c":"5734","m":"Computer Software Stores","co":"CÔNG TY CỔ PHẦN CÔNG NGHỆ GOSTREAM","s":"Dịch vụ phần mềm","d":"truyền thông"},{"c":"7922","m":"Ticket Agencies and Theatrical Producers (Except Motion Pictures)","co":"Công Ty Cổ Phần Moveek","s":"Giải trí","d":"vé xem film"},{"c":"5732","m":"Electronics Stores","co":"CÔNG TY TNHH CAO PHONG","s":"Mua bán hàng hóa","d":"Đồ điện tử"},{"c":"5137","m":"Men’s, Women’s, and Children’s Uniforms","co":"CÔNG TY TNHH THỜI TRANG BEAUTIFUL LIFE","s":"Mua bán hàng hóa","d":"thời trang"},{"c":"7832","m":"Motion Picture Theaters","co":"CÔNG TY CỔ PHẦN PHIM THIÊN NGÂN","s":"Giải trí","d":"Rạp chiếu phim"},{"c":"4789","m":"Transportation Services (Not Elsewhere Classified)","co":"CÔNG TY CỔ PHẦN MIOTO VIỆT NAM","s":"Vận tải, vận chuyển","d":"vận chuyển"},{"c":"5732","m":"Electronics Stores","co":"CÔNG TY CỔ PHẦN THƯƠNG MẠI DỊCH VỤ THIÊN NAM HÒA","s":"Mua bán hàng hóa","d":"Đồ điện tử"},{"c":"7311","m":"Advertising","co":"HỘ KINH DOANH LÊ TUẤN CHINH","s":"Mua bán hàng hóa","d":"rao bán"},{"c":"5732","m":"Electronics Stores","co":"HỘ KINH DOANH GIA KHANG","s":"Mua bán hàng hóa","d":"điện tử"},{"c":"5712","m":"Furniture, Home Furnishings, and Equipme","co":"CÔNG TY TNHH THƯƠNG MẠI & SẢN XUẤT NỆM MOUSSE LIÊN Á","s":"Mua bán hàng hóa","d":"Nệm cao su"},{"c":"5722","m":"Household Appliance Stores","co":"CÔNG TY TNHH MỘT THÀNH VIÊN KARCHER","s":"Khác","d":"Thiết bị vệ sinh gia dụng, máy hút bụi, quét dọn vp của Đức"},{"c":"5944","m":"Jewelry Stores, Watches, Clocks, and Silverware Stores","co":"CÔNG TY CỔ PHẦN VÀNG BẠC ĐÁ QUÝ PHÚ NHUẬN","s":"Mua bán hàng hóa","d":"Kinh doanh trang sức"},{"c":"5944","m":"Jewelry Stores, Watches, Clocks, and Silverware Stores","co":"CÔNG TY TNHH MỘT THÀNH VIÊN THỜI TRANG CAO","s":"Mua bán hàng hóa","d":"Kinh doanh trang sức"},{"c":"7298","m":"Health and Beauty Spas","co":"CÔNG TY TNHH MỘT THÀNH VIÊN DOUBLE N AESTHETICS VIỆT NAM","s":"Khác","d":"Chăm sóc sắc đẹp"},{"c":"5943","m":"Stationery Stores, Office and School Sup","co":"CÔNG TY TNHH IMARKET VIỆT NAM - CHI NHÁNH HỒ CHÍ MINH","s":"Mua bán hàng hóa","d":"Cung cấp văn phòng phẩm"},{"c":"5137","m":"Men’s, Women’s, and Children’s Uniforms","co":"CÔNG TY TNHH ROUTINE VIỆT NAM","s":"Khác","d":"Quần áo nam, nữ"},{"c":"5977","m":"Cosmetic Stores","co":"CÔNG TY TNHH THƯƠNG MẠI THIÊN THỦY MỘC","s":"Khác","d":"Mỹ phẩm"},{"c":"5944","m":"Jewelry Stores, Watches, Clocks, and Sil","co":"CÔNG TY CỔ PHẦN TRỰC TUYẾN ĐĂNG QUANG","s":"Mua bán hàng hóa","d":"Đồng hồ"},{"c":"5944","m":"Jewelry Stores, Watches, Clocks, and Sil","co":"HỘ KINH DOANH ĐỒNG HỒ X.W.A.T.C.H.V.N","s":"Khác","d":"Đồng hồ"},{"c":"5944","m":"Jewelry Stores, Watches, Clocks, and Sil","co":"Công ty TNHH thương mại dịch vụ và sản xuất 24kara","s":"Khác","d":"Đồng hồ"},{"c":"5712","m":"Furniture, Home Furnishings, and Equipme","co":"Công ty TNHH Quảng cáo và nội thất Hùng Sơn","s":"Khác","d":"Đệm, thiết kế và thi công biển quảng cáo"},{"c":"5732","m":"Electronics Stores","co":"CÔNG TY TNHH THIẾT BỊ CHĂM SÓC Y TẾ ĐẠI GIA ĐÌNH PHƯƠNG ĐÔNG","s":"Khác","d":"Kinh doanh thiết bị chắm sóc sức khỏe, làm đẹp, thiết bị gia đình: Ghế Massage, Robot hút bụi, Cân điện tử và phân tích cơ thể"},{"c":"8299","m":"Schools and Educational Services (Not Elsewhere Classified)","co":"CÔNG TY CỔ PHẦN ĐÀO TẠO NY","s":"Giáo dục và đào tạo","d":"Trung tâm anh ngữ"},{"c":"5712","m":"Furniture, Home Furnishings, and Equipme","co":"CÔNG TY CỔ PHẦN VUA NỆM [VUANEM JSC]","s":"Khác","d":"Bán Nệm"},{"c":"7832","m":"Motion Picture Theaters","co":"Trung tâm chiếu phim Quốc gia","s":"Giải trí","d":"Rạp chiếu phim"},{"c":"9399","m":"Government Services","co":"TRUNG TÂM TRỌNG TÀI QUỐC TẾ VIỆT NAM","s":"Hành chính công","d":"Trung tâm trọng tại quốc tế"},{"c":"7523","m":"Parking Lots, Parking Meters and Garages","co":"CÔNG TY TNHH VINCOM RETAIL MIỀN BẮC","s":"Bất động sản","d":"Dịch vụ gửi xe ô tô tự động"},{"c":"5047","m":"Medical, Dental, Ophthalmic and Hospital","co":"CÔNG TY CỔ PHẦN DAVID HEALTH VIỆT NAM","s":"Mua bán hàng hóa","d":"thiết bị y tế"},{"c":"6513","m":"Real Estate Agents and Managers - Rental","co":"CÔNG TY TNHH NEW ACTION MEDIA","s":"Thông tin và truyền thông","d":"bất động sản"},{"c":"5734","m":"Computer Software Stores","co":"CÔNG TY TNHH ERABIT","s":"Dịch vụ phần mềm","d":"Dịch vụ phần mềm"},{"c":"4789","m":"Transportation Services (Not Elsewhere Classified)","co":"CÔNG TY CỔ PHẦN 3S LIMO","s":"Vận tải, vận chuyển","d":"vé xe"},{"c":"4722","m":"Travel Agencies and Tour Operators","co":"CÔNG TY TNHH THƯƠNG MẠI VÀ DỊCH VỤ TÂM TOÀN PHÁT","s":"Vận tải, vận chuyển","d":"Booking vé ,khách sạn"},{"c":"4511","m":"Airlines and Air Carriers (Not Elsewhere Classified)","co":"CÔNG TY TNHH DỊCH VỤ - DU LỊCH ĐƯỜNG BAY VÀNG","s":"Vận tải, vận chuyển","d":"vé máy bay"},{"c":"5977","m":"Cosmetic Stores","co":"CÔNG TY TNHH SUCCESS TOGETHER","s":"Mua bán hàng hóa","d":"dược mỹ phẩm"},{"c":"6513","m":"Real Estate Agents and Managers","co":"CÔNG TY CỔ PHẦN BATDONGSANCAFE.VN","s":"Thông tin và truyền thông","d":"Cho thuê đât, bất động sản, căn hộ…"},{"c":"5732","m":"Electronics Stores","co":"CÔNG TY TNHH DỊCH VỤ TƯ VẤN ĐẦU TƯ T&D VIỆT NAM","s":"Mua bán hàng hóa","d":"Thiết bị điện tử"},{"c":"5137","m":"Men’s, Women’s, and Children’s Uniforms","co":"CÔNG TY CỔ PHẦN ĐỐI TÁC BÁN LẺ","s":"Khác","d":"Quần áo, thời trang"},{"c":"4121","m":"Taxicabs and Limousines","co":"CÔNG TY CỔ PHẦN ÁNH DƯƠNG VIỆT NAM","s":"Vận tải, vận chuyển","d":"Taxi"},{"c":"9399","m":"Government Services","co":"TRUNG TÂM PHỤC VỤ HÀNH CHÍNH CÔNG TỈNH LONG AN","s":"Hành chính công","d":"Thuế, phí, lệ phí"},{"c":"8398","m":"Charitable and Social Service Organizati","co":"ỦY BAN TRUNG ƯƠNG MẶT TRẬN TỔ QUỐC VIỆT NAM","s":"Khác","d":"quyên góp"},{"c":"5977","m":"Cosmetic Stores","co":"CÔNG TY CỔ PHẦN THƯƠNG MẠI DỊCH VỤ TỔNG HỢP HOÀN VŨ","s":"Khác","d":"Mỹ phẩm"},{"c":"5977","m":"Cosmetic Stores","co":"CÔNG TY CỔ PHẦN HOA SEN VIỆT","s":"Khác","d":"Mỹ phẩm"},{"c":"8299","m":"Schools and Educational Services (Not Elsewhere Classified)","co":"CÔNG TY CỔ PHẦN BIZUNI","s":"Giáo dục và đào tạo","d":"giáo dục"},{"c":"5631","m":"Women's Accessory and Specialty Shops","co":"CÔNG TY CỔ PHẦN NHÀ THÁI","s":"Mua bán hàng hóa","d":"Giày dép, túi xách, phụ kiện"},{"c":"7298","m":"Health and Beauty Spas","co":"CÔNG TY CỔ PHẦN OZEN HEALTH AND BEAUTY","s":"Khác","d":"Chăm sóc sức khỏe, làm đẹp"},{"c":"5137","m":"Men’s and Women’s Clothing Stores","co":"CÔNG TY CỔ PHẦN THỜI TRANG AMERICAN","s":"Khác","d":"Cửa hàng thời trang"},{"c":"5039","m":"Construction Materials, Not Elsewhere Cl","co":"CÔNG TY CỔ PHẦN BUILDY","s":"Mua bán hàng hóa","d":"cung cấp vật liệu xây dưng, trang trí nội thất, xây dựng, bồn nước, máy nước nóng…."},{"c":"5047","m":"Medical, Dental, Ophthalmic and Hospital","co":"CÔNG TY CỔ PHẦN WINMED VIỆT NAM","s":"Khác","d":"Thiết bị y tế"},{"c":"5734","m":"Computer Software Stores","co":"CÔNG TY CỔ PHẦN ALPHA ENGINEERING","s":"Dịch vụ phần mềm","d":"Dịch vụ tiện ích cho cư dân bao gồm (Phí quản lý, phí sử dụng Cơ sở vật chất như phòng sinh hoạt, sân tennis, khu vực BBQ, hồ bơi"},{"c":"5977","m":"Cosmetic Stores","co":"CÔNG TY TNHH PHÂN PHỐI MỸ PHẨM THIÊN NHIÊN","s":"Khác","d":"Kinh doanh mỹ phẩm"},{"c":"5946","m":"Camera and Photographic Supply Stores","co":"Công ty TNHH Giang Duy Đạt","s":"Khác","d":"Phân phối máy ảnh/ống kính/máy quay phim/phụ kiện quay phim máy in/máy ảnh/Film….."},{"c":"8299","m":"Schools and Educational Services (Not Elsewhere Classified)","co":"TRƯỜNG CAO ĐẲNG CÔNG NGHỆ QUỐC TẾ LILAMA 2","s":"Giáo dục và đào tạo","d":"trường dạy nghề cơ khí"},{"c":"5732","m":"Electronics Stores","co":"Công ty Cổ Phần Thương Mại Dịch Vụ S52 Việt Nam","s":"Mua bán hàng hóa","d":"đồ gia dụng điện tử (quạt, tivi, tủ lạnh…)"},{"c":"5969","m":"Direct Marketing-Other Direct Marketers","co":"CÔNG TY CỔ PHẦN FADO GLOBAL","s":"Mua bán hàng hóa","d":"sàn thương mại điện tử"},{"c":"5941","m":"Sporting Goods Stores","co":"CÔNG TY TNHH BIJI VIỆT NAM","s":"Mua bán hàng hóa","d":"dụng cụ thể thao"},{"c":"4812","m":"Telecommunication Equipment and Telephon","co":"CÔNG TY TNHH THƯƠNG MẠI DỊCH VỤ TAM TÀI NHÂN","s":"Mua bán hàng hóa","d":"Bán máy tính, điện thoại"},{"c":"5734","m":"Computer Software Stores","co":"CÔNG TY CỔ PHẦN THƯƠNG MẠI MÁY TÍNH AN PHÁT","s":"Mua bán hàng hóa","d":"Bán buôn, bán lẻ máy tính, thiết bị ngoại vi và phần mềm"},{"c":"5722","m":"Household Appliance Stores","co":"CÔNG TY CỔ PHẦN BÓNG ĐÈN ĐIỆN QUANG","s":"Mua bán hàng hóa","d":"thiết bị đèn"},{"c":"5732","m":"Electronics Stores","co":"CÔNG TY CỔ PHẦN ĐẦU TƯ PHÁT TRIỄN AHAYA VIỆT NAM","s":"Mua bán hàng hóa","d":"điện máy"},{"c":"4511","m":"Airlines and Air Carriers, Not Listed El","co":"CÔNG TY TNHH MTV DU NGOẠN THẾ GIỚI","s":"Du lịch","d":"Vé máu bay"},{"c":"7011","m":"Hotel","co":"CÔNG TY TNHH LÊ'S PATH","s":"Lưu trú và ăn uống","d":"Kinh doanh quán café"},{"c":"5722","m":"Household Appliance Stores","co":"CÔNG TY TNHH HẢI LI","s":"Mua bán hàng hóa","d":"máy lọc nước"},{"c":"6513","m":"Real Estate Agents and Managers - Rental","co":"CÔNG TY CỔ PHẦN QUẢN LÝ CAO ỐC CHUNG CƯ NOZOMI","s":"Bất động sản","d":"Quản lý chung cư"},{"c":"5199","m":"Nondurable Goods (Not Elsewhere Classified)","co":"Công ty TNHH Elasten Việt Nam","s":"Khác","d":"Nước uống COLLAGEN ĐỨC"},{"c":"8099","m":"Medical Services and Health Practitioners (Not Elsewhere Classified)","co":"CÔNG TY TNHH MEDIVA VIỆT NAM","s":"Bệnh viện, dịch vụ y tế","d":"Bệnh viện Tư"},{"c":"4511","m":"Airlines and Air Carriers, Not Listed El","co":"CÔNG TY TNHH THƯƠNG MẠI DỊCH VỤ VÀ DU LỊCH TRUNG THIÊN","s":"Khác","d":"Vé máy bay"},{"c":"7997","m":"Membership Clubs","co":"CÔNG TY CỔ PHẦN THƯƠNG MẠI DỊCH VỤ CURVES SÀI GÒN","s":"Khác","d":"Phòng tập gym 30p cho Nữ"},{"c":"5199","m":"Nondurable Goods (Not Elsewhere Classified)","co":"CÔNG TY CỔ PHẦN S&S ART","s":"Mua bán hàng hóa","d":"Bán lẻ hàng hóa, tác phẩm nghệ thuật cao cấp, hàng xa xỉ"},{"c":"5511","m":"Car and Truck Dealers (New and Used) Sal","co":"CÔNG TY CỔ PHẦN S&S AUTOMOTIVE","s":"Mua bán hàng hóa","d":"Bán buôn, bán lẻ ô tô và xe có động cơ khác. Nhà phân phối của ROLLS-ROYCE"},{"c":"5944","m":"Jewelry Stores, Watches, Clocks, and Silverware Stores","co":"CÔNG TY CỔ PHẦN TGKC","s":"Mua bán hàng hóa","d":"Trang sức, vàng, bạc, đá quý"},{"c":"6300","m":"","co":"CÔNG TY TNHH TƯ VẤN VÀ CÔNG NGHỆ 10X","s":"Bảo hiểm","d":"bao hiểm"},{"c":"5722","m":"Household Appliance Stores","co":"CÔNG TY TNHH CHUNGHO VINA HEALTH SOLUTION","s":"Khác","d":"Máy lọc nước"},{"c":"4812","m":"Telecommunication Equipment and Telephon","co":"CÔNG TY TNHH THƯƠNG MẠI DỊCH VỤ VÀ ĐẦU TƯ NHUẬN TÍN","s":"Mua bán hàng hóa","d":"Điện thoai"},{"c":"7922","m":"Ticket Agencies and Theatrical Producers (Except Motion Pictures)","co":"CÔNG TY TNHH MONET","s":"Giải trí","d":"vé xem film"},{"c":"5712","m":"Furniture, Home Furnishings, and Equipme","co":"CÔNG TY TNHH THƯƠNG MẠI XÂY DỰNG DỊCH VỤ VÀ TRANG TRÍ NỘI NGOẠI THẤT HOÀNG NAM","s":"Mua bán hàng hóa","d":"nội thất"},{"c":"8299","m":"Schools and Educational Services (Not Elsewhere Classified)","co":"CTY TNHH TMDV ĐẦU TƯ LONG HOÀNG -TT TƯ VẤN ĐÀO TẠO KỸ NĂNG KINH DOANH – CN CÔNG TY TNHH THƯƠNG MẠI DỊCH VỤ ĐẦU TƯ LONG HOÀNG","s":"Giáo dục và đào tạo","d":"Liên kết giáo dục với các trường đại học"},{"c":"5722","m":"Household Appliance Stores","co":"CÔNG TY TNHH SẢN XUẤT THƯƠNG MẠI XÂY DỰNG PHỐ VIỆT","s":"Khác","d":"Máy lạnh"},{"c":"5722","m":"Household Appliance Stores","co":"CÔNG TY TNHH THƯƠNG MẠI KỸ THUẬT ĐIỆN LẠNH TÂM ĐỨC","s":"Khác","d":"Máy lạnh"},{"c":"5812","m":"Eating Places and Restaurants","co":"CÔNG TY CỔ PHẦN ECO GIÓNG","s":"Lưu trú và ăn uống","d":"Dịch vụ ăn uống"},{"c":"5047","m":"Medical, Dental, Ophthalmic and Hospital","co":"Công ty TNHH Đầu tư và Thương mại Khang Phạm Gia","s":"Khác","d":"cung cấp dịch vụ, máy móc, thiết bị, vật liệu phục vụ ngành Nha Khoa."},{"c":"5691","m":"Men’s and Women’s Clothing Stores","co":"CÔNG TY TNHH KINH DOANH THƯƠNG MẠI SINH PHÁT","s":"Mua bán hàng hóa","d":"thời trang"},{"c":"8299","m":"Schools and Educational","co":"CÔNG TY CỔ PHẦN KẾT NỐI NHÂN TÀI","s":"Giáo dục và đào tạo","d":"Công ty tư vấn các giải pháp nhân sự, tuyển dụng, nhân sự thuê ngoài, tính lương, khảo sát lương, tư vấn quản trị"},{"c":"5137","m":"Men’s, Women’s, and Children’s Uniforms","co":"CÔNG TY CỔ PHẦN THỜI TRANG SƠN KIM","s":"Mua bán hàng hóa","d":"Trang phục mặc nhà, nội y, đồ thể thao cao cấp"},{"c":"4812","m":"Telecommunication Equipment and Telephon","co":"CÔNG TY CỔ PHẦN THƯƠNG MẠI HỒNG HÀ","s":"Khác","d":"Điện thoại, Điện máy"},{"c":"5722","m":"Household Appliance Stores","co":"CÔNG TY TNHH ĐIỆN TỬ SHARP VIỆT NAM","s":"Mua bán hàng hóa","d":"Đồ dùng gia đình như nồi cơm điện, máy xay sinh tố,…"},{"c":"4722","m":"Travel Agencies and Tour Operators","co":"Công ty Cổ phần Du Lịch C.E.O","s":"Du lịch","d":"Kinh doanhdu lịch và dịch vụ, các dự án khu nghỉ dưỡng"},{"c":"5712","m":"Furniture, Home Furnishings, and Equipme","co":"CÔNG TY CỔ PHẦN THƯƠNG MẠI & XUẤT NHẬP KHẨU R.I.M","s":"Khác","d":"Nội thất"},{"c":"8299","m":"Schools and Educational","co":"CÔNG TY CỔ PHẦN ĐẦU TƯ VÀ PHÁT TRIỂN GIÁO DỤC PHƯƠNG NAM","s":"Giáo dục và đào tạo","d":"Giáo dục và đào tạo"},{"c":"8299","m":"Schools and Educational Services (Not Elsewhere Classified)","co":"CÔNG TY CỔ PHẦN EDUVATOR","s":"Giáo dục và đào tạo","d":"Trung tâm Tiếng Anh"},{"c":"5399","m":"Miscellaneous General Merchandise","co":"CÔNG TY TNHH WELLHOME","s":"Khác","d":"thực phẩm chức năng"},{"c":"5732","m":"Electronics Stores","co":"Công ty TNHH Kinh doanh và Dịch vụ Thương Mại VIETHOME","s":"Mua bán hàng hóa","d":"Kinh doanhhàng điện máy, Điện tử, Điện lạnh, Kỹ thuật số,…."},{"c":"8398","m":"Charitable and Social Service Organizati","co":"QUỸ TỪ THIỆN HÀNH TRÌNH TRỒNG CÂY YÊU THƯƠNG TỈNH NINH BÌNH","s":"Khác","d":"Qũy từ thiện"},{"c":"5631","m":"Women's Accessory and Specialty Shops","co":"CÔNG TY CỔ PHẦN NGƯỜI BẠN VÀNG","s":"Tài chính","d":"Bán trang sức, túi xách…"},{"c":"5732","m":"Electronics Stores","co":"CÔNG TY TNHH KAMITA","s":"Khác","d":"Kinh doanh Ghế Massage, máy lọc không khó, máy tạo không khó, máy Massage mặt."},{"c":"5732","m":"Electronics Stores","co":"CÔNG TY TNHH THƯƠNG MẠI TOKUYO","s":"Khác","d":"Kinh doanh Ghế Massage, máy lọc không khó, máy tạo không khó, máy Massage mặt."},{"c":"7922","m":"Ticket Agencies and Theatrical Producers (Except Motion Pictures)","co":"CÔNG TY TNHH CAPITAL STUDIO","s":"Giải trí","d":"Bán vé sự kiện"},{"c":"5722","m":"Household Appliance Stores","co":"Công ty Cổ phần MediaMart Việt Nam","s":"Khác","d":"Điện máy, điện lạnh"},{"c":"5970","m":"Artist’s Supply and Craft Shops","co":"CÔNG TY TNHH ĐỒ CHƠI NGHỆ THUẬT ANH ĐỨC","s":"Mua bán hàng hóa","d":"thủ công mỹ nghệ"},{"c":"5977","m":"Cosmetic Stores","co":"CÔNG TY TNHH STARSHINE MARKETING","s":"Dịch vụ cá nhân khác","d":"mỹ phẩm"},{"c":"5712","m":"Furniture, Home Furnishings, and Equipme","co":"CÔNG TY CỔ PHẦN THẾ GIỚI SOFA","s":"Mua bán hàng hóa","d":"nội thất"},{"c":"5691","m":"Men’s and Women’s Clothing Stores","co":"CÔNG TY TNHH HUYỀN PHẠM DESIGN","s":"Khác","d":"Thiết kế, may đo, bán sẵn thời trang nữ"},{"c":"5661","m":"Shoe Stores","co":"Hộ kinh doanh BULL DOG","s":"Mua bán hàng hóa","d":"giày dép"},{"c":"8299","m":"Schools and Educational Services (Not Elsewhere Classified)","co":"CÔNG TY CỔ PHẦN TRƯỜNG MẦM NON QUỐC TẾ TÂY HỒ","s":"Giáo dục và đào tạo","d":"Trường mầm non quốc tế"},{"c":"5047","m":"Medical, Dental, Ophthalmic and Hospital","co":"Công ty Cổ phần Đầu tư và phát triển An Khang","s":"Khác","d":"Phân phối thiết bị y tế, và dịch vụ chăm sóc sức khỏe trong lĩnh vực Nha Khoa, Tai mũi họng, Xét nghiệm gen…."},{"c":"7922","m":"Theatrical Producers (Except Motion Pict","co":"HỘ KINH DOANH HOÀNG THIÊN ÂN","s":"Khác","d":"bán vé sự kiện ca nhạc"},{"c":"4812","m":"Telecommunication Equipment and Telephon","co":"HỘ KINH DOANH CỬA HÀNG ĐIỆN THOẠI Á CHÂU","s":"Mua bán hàng hóa","d":"Bán điện thoại, linh kiện, phụ kiện điện thoại,…."},{"c":"8299","m":"Schools and Educational Services (Not Elsewhere Classified)","co":"CÔNG TY TRÁCH NHIỆM HỮU HẠN PACE","s":"Giáo dục và đào tạo","d":"Bán các khóa học về phát triển kỹ năng lãnh đạo"},{"c":"8299","m":"Schools and Educational Services (Not Elsewhere Classified)","co":"CÔNG TY TNHH FRANKLINCOVEY VIỆT NAM","s":"Giáo dục và đào tạo","d":"Bán các khóa học về phát triển kỹ năng lãnh đạo"},{"c":"8299","m":"Schools and Educational Services (Not Elsewhere Classified)","co":"CÔNG TY TNHH BLANCHARD VIỆT NAM","s":"Giáo dục và đào tạo","d":"Bán các khóa học về phát triển kỹ năng lãnh đạo"},{"c":"8299","m":"Schools and Educational Services (Not Elsewhere Classified)","co":"CÔNG TY TNHH MINDFUL LEADERSHIP VIỆT NAM","s":"Giáo dục và đào tạo","d":"Bán các khóa học về phát triển kỹ năng lãnh đạo"},{"c":"8299","m":"Schools and Educational Services (Not Elsewhere Classified)","co":"VIỆN QUẢN LÝ PACE","s":"Giáo dục và đào tạo","d":"Bán các khóa học về phát triển kỹ năng lãnh đạo"},{"c":"8299","m":"Schools and Educational Services (Not Elsewhere Classified)","co":"CÔNG TY CỔ PHẦN GIÁO DỤC VIỆT ROBOT","s":"Giáo dục và đào tạo","d":"Trung tâm học về lắp ráp và lập trình"},{"c":"5712","m":"Furniture, Home Furnishings, and Equipme","co":"CÔNG TY TNHH ON HOME ASIA","s":"Khác","d":"Thiết kế nội thất, bán nội thất"},{"c":"5948","m":"Luggage and Leather Goods Stores","co":"CÔNG TY TNHH LOUIS VUITTON VIỆT NAM","s":"Mua bán hàng hóa","d":"- Nhập khẩu, bán lẻ, phân phối túi xách cao cấp, vali, đồ da, quần áo may sẵn, giày dép, phụ kiện, đồng hồ, đồ trang sức & văn phòng phẩm bao gồm sổ nhật ký, sổ ghi chú, sổ lưu niệm & tờ rơi mang thương hiệu Louis Vuitton - Cung cấp dịch vụ sửa chữa & các dịch vụ sau bán hàng khác cho các sản phẩm mà Louis Vuitton Nhập khẩu và phân phối"},{"c":"5944","m":"Jewelry Stores, Watches, Clocks, and Silverware Stores","co":"CÔNG TY TNHH BEAUTY STORE HIỆP PHÚ","s":"Khác","d":"trang sức"},{"c":"5399","m":"Miscellaneous General Merchandise","co":"CÔNG TY TNHH REAL FOOD","s":"Khác","d":"Bán các loại hạt dinh dưỡng, thực phẩm dinh dưỡng"},{"c":"6300","m":"Insurance Sales, Underwriting, and Premiums","co":"Công ty Cổ phần Bảo hiểm Phú Hưng","s":"Bảo hiểm","d":"Bảo hiểm phi nhân thọ"},{"c":"5722","m":"Household Appliance Stores","co":"CÔNG TY CỔ PHẦN ELMICH","s":"Khác","d":"đồ dùng gia đình như nồi cơm điện, máy xay sinh tố,…"},{"c":"5051","m":"Metal Service Centers and Offices","co":"CÔNG TY CỔ PHẦN CHẾ TẠO MÁY 3C","s":"Khác","d":"cơ khí"},{"c":"7941","m":"Commercial Sports, Professional Sports C","co":"CÔNG TY CỔ PHẦN GAMUDA LAND (HCMC)","s":"Khác","d":"Trung tâm thể thao cung cấp dịch vụ như gym, bơi lội, hoạt động ngoài trời"},{"c":"5411","m":"Grocery Stores and Supermarkets","co":"CÔNG TY CỔ PHẦN THƯƠNG MẠI HI-FOODS","s":"Mua bán hàng hóa","d":"Siêu thị bán thực phẩm đông lạnh (há cảo, sủi cảo…)"},{"c":"5712","m":"Furniture, Home Furnishings, and Equipme","co":"Công ty Cổ phần Everpia","s":"Mua bán hàng hóa","d":"Kinh doanh Đệm, chăn ga gối"},{"c":"6513","m":"Real Estate Agents and Managers - Rental","co":"CÔNG TY TNHH MILLARD MEETING SERVICES VIET NAM","s":"Khác","d":"Kinh doanh bất động sản, quyền sử dụng đất thuộc chủ sở hữu, chủ sử dụng hoặc đi thuê"},{"c":"5137","m":"Men’s, Women’s, and Children’s Uniforms","co":"CÔNG TY TNHH MAY THÊU GIÀY AN PHƯỚC","s":"Mua bán hàng hóa","d":"Thời trang công sở, giày dép cao cấp"},{"c":"7922","m":"Theatrical Producers (Except Motion Pict","co":"CÔNG TY CỔ PHẦN TECHHAUS VIETNAM","s":"Mua bán hàng hóa","d":"Các vé chạy bộ, vé xem ca nhạc,…"},{"c":"8099","m":"Medical Services and Health Practitioners (Not Elsewhere Classified)","co":"CÔNG TY TNHH PHÒNG KHÁM GIA ĐÌNH THÀNH PHỐ HỒ CHÍ MINH","s":"Bệnh viện, dịch vụ y tế","d":"Bệnh viện Tư"},{"c":"8299","m":"Schools and Educational","co":"CÔNG TY CỔ PHẦN ĐÀO TẠO ỨNG DỤNG APROTRAIN","s":"Giáo dục và đào tạo","d":"Giáo dục và đào tạo"},{"c":"5944","m":"Jewelry Stores, Watches, Clocks, and Silverware Stores","co":"Công Ty TNHH Thương Mại NCA (VN)","s":"Mua bán hàng hóa","d":"Kinh doanh trang sức bạc"},{"c":"5199","m":"Nondurable Goods (Not Elsewhere Classified)","co":"CÔNG TY TRÁCH NHIỆM HỮU HẠN MỘT THÀNH VIÊN DẦU DỪA MÊ KÔNG","s":"Mua bán hàng hóa","d":""},{"c":"5231","m":"Glass, Paint, and Wallpaper Stores","co":"CÔNG TY CỔ PHẦN CHẾ BIẾN GỖ ĐỨC THÀNH","s":"Mua bán hàng hóa","d":"bán gỗ"},{"c":"4789","m":"Transportation Services (Not Elsewhere Classified)","co":"CÔNG TY TNHH EZBOOK VIỆT NAM","s":"Vận tải, vận chuyển","d":"vận tải"},{"c":"6513","m":"Real Estate Agents and Managers - Rental","co":"CÔNG TY CỔ PHẦN DỊCH VỤ KỸ THUẬT GIẢI PHÁP AN GIA","s":"Khác","d":"Quản lý chung cư"},{"c":"5970","m":"Artist’s Supply and Craft Shops","co":"CÔNG TY TNHH ARTBANK","s":"Thương mại điện tử","d":"Bán tranh vẽ"},{"c":"8299","m":"Schools and Educational Services (Not Elsewhere Classified)","co":"HIỆP HỘI CÁC DOANH NGHIỆP ĐỨC TẠI VIỆT NAM","s":"Dịch vụ cá nhân khác","d":"Khóa học đào tạo"},{"c":"4722","m":"Travel Agencies and Tour Operators","co":"CÔNG TY TNHH HÀNG KHÔNG 247","s":"Mua bán hàng hóa","d":"Booking vé ,khách sạn"},{"c":"6300","m":"Insurance Sales, Underwriting, and Premiums","co":"CÔNG TY TNHH KRARKS","s":"Bảo hiểm","d":"bảo hiểm"},{"c":"5970","m":"Artist’s Supply and Craft Shops","co":"CÔNG TY TNHH THIẾT KẾ GẠO SÁNG TẠO","s":"Mua bán hàng hóa","d":"thủ công mỹ nghệ"},{"c":"5977","m":"Cosmetic Stores","co":"CÔNG TY TNHH MỘT THÀNH VIÊN THƯƠNG MẠI DỊCH VỤ ITOS","s":"Mua bán hàng hóa","d":"y tế, mỹ phẩm, đồ dùng gia đình"},{"c":"7311","m":"Advertising","co":"CÔNG TY CỔ PHẦN KING DRAGON VIỆT NAM","s":"Khác","d":"Đăng tin buôn bán bất động sản"},{"c":"5712","m":"Furniture, Home Furnishings, and Equipme","co":"CÔNG TY TNHH TỐT DESIGN STORIES","s":"Khác","d":"Thiết kế nội thất, bán nội thất"},{"c":"5812","m":"Eating Places and Restaurants","co":"CÔNG TY TNHH TSUNAYA VIỆT NAM","s":"Lưu trú và ăn uống","d":"Nhà hàng"},{"c":"4789","m":"Transportation Services (Not Elsewhere Classified)","co":"CÔNG TY TNHH THƯƠNG MẠI DỊCH VỤ VEXERE","s":"Vận tải, vận chuyển","d":"Bán vé tàu, xe"},{"c":"2741","m":"Miscellaneous Publishing and Printing","co":"CÔNG TY TNHH VIETCETERA","s":"Thương mại điện tử","d":"Báo truyền thông điện tử"},{"c":"5712","m":"Furniture, Home Furnishings, and Equipme","co":"CÔNG TY CỔ PHẦN NỘI THẤT VI [VI FURNITURE JSC]","s":"Mua bán hàng hóa","d":"Bán nội thất"},{"c":"5712","m":"Furniture, Home Furnishings, and Equipme","co":"CÔNG TY TNHH ZINUS VIỆT NAM","s":"Mua bán hàng hóa","d":"Nội thất, nệm"},{"c":"5691","m":"Men’s and Women’s Clothing Stores","co":"CÔNG TY TNHH THỜI TRANG GIOR","s":"Khác","d":"Thời trang"},{"c":"4789","m":"Transportation Services (Not Elsewhere Classified)","co":"CÔNG TY TNHH SƠN TÙNG BÁCH","s":"Vận tải, vận chuyển","d":"bán vé xe"},{"c":"5039","m":"Construction Materials, Not Elsewhere Cl","co":"CÔNG TY TNHH SIAM CITY CEMENT (VIỆT NAM)","s":"Mua bán hàng hóa","d":"vật liệu xây dựng"},{"c":"4722","m":"Travel Agencies and Tour Operators","co":"CHI NHÁNH CÔNG TY CỔ PHẦN DU LỊCH VÀ TIẾP THỊ GIAO THÔNG VẬN TẢI VIỆT NAM-VIETTRAVEL-TRUNG TÂM DỊCH VỤ DU LỊCH TRIP U","s":"Du lịch","d":"du lịch, bán vé"},{"c":"7311","m":"Advertising Services","co":"CÔNG TY CỔ PHẦN HOMEDY","s":"Thương mại điện tử","d":"TMĐT Đăng tin bán , thuê BĐS"},{"c":"4511","m":"Airlines and Air Carriers (Not Elsewhere Classified)","co":"CÔNG TY CỔ PHẦN HÀNG KHÔNG VIETJET","s":"Khác","d":"Bán vé máy bay"},{"c":"4722","m":"Travel Agencies and Tour Operators","co":"CÔNG TY CỔ PHẦN IVIVU.COM","s":"Du lịch","d":"du lịch"},{"c":"7999","m":"Recreation Services (Not Elsewhere Classified)","co":"HỘ KINH DOANH PHÚ QUÝ","s":"Vận tải, vận chuyển","d":"cho thuê xe máy"},{"c":"5691","m":"Men’s and Women’s Clothing Stores","co":"Công ty Cổ phần thương mại và Dịch vụ ADORE","s":"Khác","d":"Thời trang"},{"c":"5812","m":"Eating Places and Restaurants","co":"CÔNG TY CỔ PHẦN V LOTUS HOLDINGS","s":"Khác","d":"Dịch vụ ăn uống"},{"c":"8299","m":"Schools and Educational Services (Not Elsewhere Classified)","co":"Công Ty Cổ Phần Scots English Australia","s":"Giáo dục và đào tạo","d":"Cung cấp các khóa học tiếng anh (mầm non, tiểu học, trung học & luyện thi IELTS)"},{"c":"5137","m":"Men’s, Women’s, and Children’s Uniforms","co":"CÔNG TY TNHH HADES","s":"Mua bán hàng hóa","d":"quần áo"},{"c":"5944","m":"Jewelry Stores, Watches, Clocks, and Silverware Stores","co":"Công ty TNHH Pranda Việt Nam - Chi Nhánh Công Ty TNHH Pranda Việt Nam","s":"Khác","d":"CH Trang Sức"},{"c":"5944","m":"Jewelry Stores, Watches, Clocks, and Silverware Stores","co":"HỘ KINH DOANH SARAHANA","s":"Mua bán hàng hóa","d":"Trang sức"},{"c":"5965","m":"Direct Marketing—Combination Catalog and","co":"Công ty Cổ phần Hesman Việt Nam","s":"Thương mại điện tử","d":"Bán buôn, bán lẻ điện thoại, đồng hồ thông minh, thiết bị âm thanh,..."},{"c":"8299","m":"Schools and Educational Services (Not Elsewhere Classified)","co":"Công ty Cổ phần hệ thống giáo dục Bé Thông Minh","s":"Giáo dục và đào tạo","d":"Các chương trình hướng đến sự phát triển toàn diện dành cho học sinh mẫu giáo, tiểu học"},{"c":"5734","m":"Computer Software Stores","co":"CÔNG TY CỔ PHẦN ĐẦU TƯ CÔNG NGHỆ HACOM","s":"Mua bán hàng hóa","d":"Bán buôn, bán lẻ máy tính, thiết bị ngoại vi và phần mềm"},{"c":"5722","m":"Household Appliance Stores","co":"CÔNG TY CỔ PHẦN PI CO","s":"Khác","d":"Bán buôn, bán lẻ đồ điện tử - điện lạnh - điện gia dụng,…"},{"c":"7922","m":"Theatrical Producers (Except Motion Pict","co":"CÔNG TY TNHH MÂY SAIGON","s":"Khác","d":"bán vé sự kiện"},{"c":"4722","m":"Travel Agencies and Tour Operators","co":"CÔNG TY TNHH ESKEPT","s":"Du lịch","d":"đặt khách sạn, tour du lịch"},{"c":"7011","m":"Lodging-Hotels, Motels, Resorts, Central","co":"CÔNG TY CỔ PHẦN DU LỊCH KỲ VÂN","s":"Lưu trú và ăn uống","d":"Khách sạn du lịch"},{"c":"7011","m":"Lodging-Hotels, Motels, Resorts, Central","co":"CÔNG TY CỔ PHẦN ĐỊA ỐC NAM VIỆT","s":"Lưu trú và ăn uống","d":"Khách sạn du lịch"},{"c":"5977","m":"Cosmetic Stores","co":"CÔNG TY TNHH BLUE OCEAN PARTNERS VIETNAM","s":"Khác","d":"mỹ phẩm"},{"c":"4812","m":"Telecommunication Equipment and Telephon","co":"Hộ Kinh Doanh Itshoponline","s":"Mua bán hàng hóa","d":"cửa hàng điện thoại di động"},{"c":"5944","m":"Jewelry Stores, Watches, Clocks, and Silverware Stores","co":"CÔNG TY TNHH VÀNG - BẠC - ĐÁ QUÝ HUY THÀNH","s":"Khác","d":"Trang sức, vàng, bạc, đá quý"},{"c":"5193","m":"Florist Supplies, Nursery Stock and Flowers","co":"CÔNG TY TNHH DALAT HASFARM","s":"Khác","d":"Cửa hàng hoa, sản xuất-phân phối hoa giống, chậu hoa"},{"c":"5941","m":"Sporting Goods Stores","co":"CÔNG TY CỔ PHẦN TOSHIKO VIỆT NAM","s":"Khác","d":"Ghế massage"},{"c":"4722","m":"Travel Agencies and Tour Operators","co":"Công ty Cổ phần Du lịch Crystal Holidays","s":"Du lịch","d":"Cung cấp các gói du lịch nghỉ dưỡng dài hạn cho khách hàng"},{"c":"5661","m":"Shoe Stores","co":"CÔNG TY TNHH THƯƠNG MẠI DỊCH VỤ PHÚ VỸ","s":"Mua bán hàng hóa","d":"Giày thời trang"},{"c":"5944","m":"Jewelry Stores, Watches, Clocks, and Silverware Stores","co":"Công ty CP Kinh Doanh Đá Quý và Trang Sức Đức Tiến","s":"Khác","d":"Trang sức Bạc ý"},{"c":"4511","m":"Airlines and Air Carriers, Not Listed El","co":"CÔNG TY TNHH VÉ MÁY BAY SENBAY","s":"Du lịch","d":"vé máy bay"},{"c":"4511","m":"Airlines and Air Carriers, Not Listed El","co":"CÔNG TY TNHH YOOHA","s":"Du lịch","d":"vé máy bay"},{"c":"5977","m":"Cosmetic Stores","co":"CÔNG TY CỔ PHẦN HAPPYSKIN VIETNAM","s":"Dịch vụ cá nhân khác","d":"mỹ phẩm"},{"c":"5732","m":"Electronics Stores","co":"Công Ty Cổ Phần Thương Mại Và Dịch Vụ Công Nghệ Số Đỉnh Cao","s":"Khác","d":"Bán thiết bị và linh kiện điện tử, viễn thông"},{"c":"5941","m":"Sporting Goods Stores","co":"CÔNG TY TNHH XUẤT NHẬP KHẨU KINGBUY VIỆT NAM","s":"Mua bán hàng hóa","d":"Ghế massage"},{"c":"4722","m":"Travel Agencies and Tour Operators","co":"Công Ty TNHH Resorts International Viet Nam","s":"Lưu trú và ăn uống","d":"Dịch vụ đặt chỗ và các dịch vụ hỗ trợ liên quan đến quảng bá và tổ chức tua du lịch"},{"c":"7298","m":"Health and Beauty Spas","co":"CÔNG TY TNHH ESME QUÁ ĐẸP VIỆT NAM","s":"Khác","d":"Spa, thẩm mỹ viện"},{"c":"5712","m":"Furniture, Home Furnishings, and Equipme","co":"CÔNG TY CỔ PHẦN VẠN THIÊN SA","s":"Mua bán hàng hóa","d":"Nệm/gối/chăn/drap giường…"},{"c":"5732","m":"Electronics Stores","co":"Công Ty TNHH Furzy Việt Nam","s":"Khác","d":"Bán thiết bị và linh kiện điện tử, viễn thông"},{"c":"5310","m":"Discount Stores","co":"CÔNG TY TNHH GIFTEE MEKONG","s":"Khác","d":"voucher"},{"c":"5137","m":"Men’s, Women’s, and Children’s Uniforms","co":"Hộ kinh doanh Nguyễn Hoài Thương","s":"Khác","d":"Thời trang"},{"c":"5734","m":"Computer Software Stores","co":"CÔNG TY CỔ PHẦN ĐẦU TƯ CÔNG NGHỆ PHƯƠNG TÙNG","s":"Khác","d":"Bán lẻ máy vi tính, thiết bị ngoại vi, phần mềm và thiết bị viễn thông trong các cửa hàng chuyên doanh,…"},{"c":"5977","m":"Cosmetic Stores","co":"CÔNG TY TNHH D1888 VIETNAM","s":"Khác","d":"Mỹ phẩm"},{"c":"5712","m":"Furniture, Home Furnishings, and Equipme","co":"CÔNG TY CỔ PHẦN FLEXFIT","s":"Khác","d":"nội ngoại thât"},{"c":"5812","m":"Eating Places and Restaurants","co":"Công Ty TNHH Một Thành Viên Nhà Hàng Hoàng Yến","s":"Lưu trú và ăn uống","d":"Dịch vụ ăn uống"},{"c":"7997","m":"Membership Clubs","co":"CÔNG TY CỔ PHẦN ĐẦU TƯ VÀ PHÁT TRIỂN DỊCH VỤ CITIGYM","s":"Khác","d":"Hoạt động của phòng tập gym, fitness, yoga"},{"c":"4816","m":"Computer Network/Information Services","co":"Công Ty TNHH Công Nghệ Istar","s":"Khác","d":"Buôn bán Điện thoại, máy tính bảng, máy móc, thiết bị và phụ tùng máy khác"},{"c":"4816","m":"Computer Network/Information Services","co":"CÔNG TY TRÁCH NHIỆM HỮU HẠN GIẢI PHÁP SỐ TOÀN CẦU","s":"Khác","d":"Bán lẻ thiết bị nhà thông minh + lập trình phần mềm"},{"c":"5137","m":"Men’s, Women’s, and Children’s Uniforms","co":"HỘ KINH DOANH SUMIRE STORE","s":"Khác","d":"Mua bán quần áo (áo dài)"},{"c":"4812","m":"Telecommunication Equipment and Telephon","co":"CÔNG TY TNHH CÔNG NGHỆ DI ĐỘNG VIỆT","s":"Khác","d":"Bán các thiết bị di động, linh kiện điện tử"},{"c":"5977","m":"Cosmetic Stores","co":"CÔNG TY TNHH THƯƠNG MẠI NAM TOÀN THỊNH","s":"Mua bán hàng hóa","d":"Mỹ phẩm, công cụ Chăm sóc sức khỏe"},{"c":"5941","m":"Sporting Goods Stores","co":"Công Ty TNHH Thương Mại Và Dịch Vụ Giải Pháp Công Nghệ Sức Khỏe Bạn Đồng Hành","s":"Khác","d":"Bán lẻ thiết bị, dụng cụ thể dục, thể thao"},{"c":"4816","m":"Computer Network/Information Services","co":"Hộ Kinh Doanh Bảo Tín Mo-Bi-Le 2","s":"Khác","d":"Buôn bán Điện thoại, máy tính bảng, máy móc, thiết bị và phụ tùng máy khác"},{"c":"4722","m":"Travel Agencies and Tour Operators","co":"Công ty TNHH du lịch PYS","s":"Du lịch","d":"Du lịch trong và ngoài nước"},{"c":"5511","m":"Car and Truck Dealers (New and Used) Sal","co":"CÔNG TY TNHH KINH DOANH THƯƠNG MẠI VÀ DỊCH VỤ VINFAST","s":"Khác","d":"Kinh doanh Ô Tô (loại 12 chỗ ngồi trở xuống), Xe Máy Điện"},{"c":"4722","m":"Travel Agencies and Tour Operators","co":"CÔNG TY TNHH ABAYDI","s":"Du lịch","d":"Cung cấp tour du lịch trong và ngoài nước"},{"c":"4816","m":"Computer Network/Information Services","co":"Công ty Cổ phần Kỹ thuật & Khoa học Vĩnh Khang","s":"Khác","d":"Phân phối sỉ lẻ thiết bị công nghệ OPPO"},{"c":"4812","m":"Telecommunication Equipment and Telephon","co":"HỘ KINH DOANH THÀNH TÂM","s":"Khác","d":"cửa hàng điện thoại di động"},{"c":"7997","m":"Membership Clubs","co":"Công Ty Cổ Phần Fit 24","s":"Khác","d":"Hoạt động của các câu lạc bộ thể thao"},{"c":"8099","m":"Medical Services and Health Practitioners (Not Elsewhere Classified)","co":"CÔNG TY TRÁCH NHIỆM HỮU HẠN Y TẾ VIỄN ĐÔNG VIỆT NAM","s":"Bệnh viện, dịch vụ y tế","d":"y tế"},{"c":"8299","m":"Schools and Educational","co":"CÔNG TY CỔ PHẦN ACAC ACADEMY","s":"Khác","d":"Giáo dục và đào tạo"},{"c":"5732","m":"Electronics Stores","co":"Công ty Cổ phần Daikin Air Conditioning (Vietnam)","s":"Khác","d":"Sản xuất, bán lẻ điện máy (điều hòa)"},{"c":"5137","m":"Men’s, Women’s, and Children’s Uniforms","co":"CÔNG TY TNHH SẢN XUẤT ĐẦU TƯ HTV","s":"Mua bán hàng hóa","d":"thời trang, thể thao"},{"c":"5399","m":"Miscellaneous General Merchandise","co":"Công ty Cổ phần Greenoly","s":"Mua bán hàng hóa","d":"Thực phẩm chức năng (không phải thuốc)"},{"c":"5941","m":"Sporting Goods Stores","co":"CÔNG TY TNHH GIẢI PHÁP SỨC KHỎE","s":"Mua bán hàng hóa","d":"Ghế massage"},{"c":"8099","m":"Medical Services and Health Practitioners (Not Elsewhere Classified)","co":"Công ty CP Thương mại và Đầu tư 3T","s":"Bệnh viện, dịch vụ y tế","d":"Hoạt động khám chữa bệnh"},{"c":"5722","m":"Household Appliance Stores","co":"Hộ Kinh Doanh Nguyễn Kim Quỳnh","s":"Mua bán hàng hóa","d":"Chuyên cung cấp dòng Flycam, máy hút bụi, máy rửa bát các hãng Xiaomi, Fiko, Texgio..."},{"c":"5977","m":"Cosmetic Stores","co":"CÔNG TY TNHH THƯƠNG MẠI DƯỢC MỸ PHẨM D&D","s":"Mua bán hàng hóa","d":"mỹ phẩm"},{"c":"7298","m":"Health and Beauty Spas","co":"Công ty Cổ Phần VietRace365 [VIETRACE365]","s":"Khác","d":"Vé thể thao + nghiên cứu thị trường"},{"c":"7298","m":"Health and Beauty Spas","co":"CÔNG TY TNHH NOS","s":"Khác","d":"Spa, thẩm mỹ viện"},{"c":"5944","m":"Jewelry Stores, Watches, Clocks, and Silverware Stores","co":"Công Ty Cổ Phần Jemmia","s":"Khác","d":"CH Trang sức"},{"c":"5137","m":"Men’s, Women’s, and Children’s Uniforms","co":"Công ty TNHH Quốc tế Hải Long","s":"Khác","d":"Thời trang"},{"c":"5137","m":"Men’s, Women’s, and Children’s Uniforms","co":"Công ty Cổ phần Đầu tư phát triển thương mại Thiên Sơn","s":"Khác","d":"Thời trang"},{"c":"7392","m":"Management, Consulting, and Public Relat","co":"CÔNG TY TNHH ĐÀO TẠO THÔNG MINH","s":"Giáo dục và đào tạo","d":"tư vấn du học"},{"c":"5943","m":"Stationery Stores, Office and School Sup","co":"Hộ Kinh Doanh Minigood Thiso Mall","s":"Mua bán hàng hóa","d":"Bán hàng lưu niệm, văn phòng phẩm"},{"c":"4722","m":"Travel Agencies and Tour Operators","co":"CÔNG TY TNHH DU LỊCH SA CO","s":"Du lịch","d":"Tour du lịch, bán vé"},{"c":"5732","m":"Electronics Stores","co":"CÔNG TY CỔ PHẦN THƯƠNG MẠI NGUYỄN KIM","s":"Thương mại điện tử","d":"Bán buôn thiết bị và linh kiện điện tử, viễn thông, …."},{"c":"5732","m":"Electronics Stores","co":"CÔNG TY TNHH SONY ELECTRONICS VIỆT NAM","s":"Khác","d":"Máy ảnh, điện thoại, thiết bị điện tử…"},{"c":"5977","m":"Cosmetic Stores","co":"Công ty Cổ phần Hasaki Beauty & Clinic","s":"Khác","d":"Mỹ phẩm"},{"c":"5712","m":"Furniture, Home Furnishings, and Equipme","co":"CÔNG TY TNHH ĐẦU TƯ KINH DOANH SINH PHÁT","s":"Mua bán hàng hóa","d":"Nệm cao su"},{"c":"7393","m":"Detective Agencies, Protective Services, and Security Services, including Armored Cars, and Guard Dogs","co":"Công ty TNHH Thương mại Đầu tư Analog House","s":"Mua bán hàng hóa","d":"Bán lẻ thiết bị nhà thông minh"},{"c":"5712","m":"Furniture, Home Furnishings, and Equipme","co":"CÔNG TY TNHH NỆM KIM THÀNH","s":"Mua bán hàng hóa","d":"Nệm cao su"},{"c":"5712","m":"Furniture, Home Furnishings, and Equipme","co":"HỘ KINH DOANH MỸ LINH E-D-E-N-A","s":"Mua bán hàng hóa","d":"Nệm/gối/chăn/drap giường…"},{"c":"5712","m":"Furniture, Home Furnishings, and Equipme","co":"CÔNG TY CỔ PHẦN THƯƠNG MẠI DỊCH VỤ XÂY DỰNG HATACO VIỆT NAM","s":"Mua bán hàng hóa","d":"Nệm cao su"},{"c":"5812","m":"Eating Places and Restaurants","co":"CÔNG TY TNHH POC","s":"Lưu trú và ăn uống","d":"Nhà hàng phục vụ ăn uống"},{"c":"5712","m":"Furniture, Home Furnishings, and Equipme","co":"HỘ KINH DOANH CỬA HÀNG THÙY LINH","s":"Mua bán hàng hóa","d":"Nệm/gối/chăn/drap giường…"},{"c":"5712","m":"Furniture, Home Furnishings, and Equipme","co":"HỘ KINH DOANH NGUYỄN THỊ BẢO NGỌC","s":"Mua bán hàng hóa","d":"Nệm/gối/chăn/drap giường…"},{"c":"5912","m":"Drug Stores and Pharmacies","co":"CÔNG TY CỔ PHẦN DƯỢC PHẨM BPPHARMA","s":"Bệnh viện, dịch vụ y tế","d":"Dược phẩm/thuốc"},{"c":"5611","m":"Men’s and Boys’ Clothing and Accessories Stores","co":"Công ty Cổ Phần Thời Trang Hạ Vàng","s":"Mua bán hàng hóa","d":"Bán lẻ hàng may mặc, giày dép, hàng da và giả da"},{"c":"5712","m":"Furniture, Home Furnishings, and Equipme","co":"CÔNG TY TNHH YESHOME","s":"Mua bán hàng hóa","d":"Nệm cao su"},{"c":"5712","m":"Furniture, Home Furnishings, and Equipme","co":"CÔNG TY TNHH MỘT THÀNH VIÊN GIA HƯNG TP","s":"Mua bán hàng hóa","d":"Nệm cao su"},{"c":"5712","m":"Furniture, Home Furnishings, and Equipme","co":"HỘ KINH DOANH CỬA HÀNG HUY DƯỠNG EDENA","s":"Mua bán hàng hóa","d":"Nệm/gối/chăn/drap giường…"},{"c":"4722","m":"Travel Agencies and Tour Operators","co":"Công Ty TNHH Phú Quốc Japan","s":"Du lịch","d":"Du lịch"},{"c":"7011","m":"Lodging-Hotels, Motels, Resorts, Central","co":"HỘ KINH DOANH THE HIGHLAND HOUSE","s":"Lưu trú và ăn uống","d":"Khách sạn"},{"c":"5571","m":"Motorcycle Shops and Dealers","co":"Công Ty TNHH Thương Mại Dịch Vụ Visacoop","s":"Khác","d":"Cửa hàng xe gắn máy"},{"c":"8299","m":"Schools and Educational Services (Not Elsewhere Classified)","co":"CÔNG TY TNHH ĐÀO TẠO VÀ CUNG ỨNG NGUỒN NHÂN LỰC VIỆT TÍN","s":"Giáo dục và đào tạo","d":"Trung tâm anh ngữ"},{"c":"4789","m":"Transportation Services (","co":"Công ty TNHH liên doanh dịch vụ container quốc tế cảng Sài Gòn – SSA","s":"Khác","d":"Dịch vụ cảng biển"},{"c":"5511","m":"Car and Truck Dealers","co":"Công Ty TNHH Ô Tô Xe máy Hoàng Cầu","s":"Vận tải, vận chuyển","d":"Buôn bán ô tô, xe máy"},{"c":"5969","m":"Direct Marketing-Other Direct Marketers","co":"CÔNG TY TNHH AQ CONCEPT","s":"Mua bán hàng hóa","d":"Bán vé thể thao/các giải chạy marathon"},{"c":"5941","m":"Sporting Goods Stores","co":"Công Ty Cổ Phần Thương Mại Và Công Nghệ Mây Xanh","s":"Khác","d":"Bán các thiết bị Thể thao như (giày, quần áo tập gym…)"},{"c":"4812","m":"Telecommunication Equipment and Telephon","co":"Công ty TNHH Hào Tuấn","s":"Khác","d":"Cửa hàng điện máy/máy tính/điện thoại"},{"c":"5947","m":"Gift, Card, Novelty and Souvenir Shops","co":"HỘ KINH DOANH RUPI RUPI","s":"Mua bán hàng hóa","d":"cửa hàng phong thủy"},{"c":"5137","m":"Men’s, Women’s, and Children’s Uniforms","co":"CÔNG TY TNHH WABE SABE","s":"Mua bán hàng hóa","d":"thời trang"},{"c":"5732","m":"Electronics Stores","co":"HỘ KINH DOANH HALOSTORE.VN","s":"Mua bán hàng hóa","d":"Kinh doanh cửa hàng điện thoại, thiết bị điện tử"},{"c":"7997","m":"Membership Clubs","co":"HỘ KINH DOANH CURVES THANH HÓA","s":"Dịch vụ cá nhân khác","d":"Phòng tập gym 30p cho Nữ"},{"c":"5734","m":"Computer Software Stores","co":"CÔNG TY TNHH THƯƠNG MẠI DỊCH VỤ DI ĐỘNG SAO VIỆT","s":"Thương mại điện tử","d":"Bán lẻ máy vi tính, thiết bị ngoại vi, phần mềm và thiết bị viễn thông trong các cửa hàng chuyên doanh,..."},{"c":"5977","m":"Cosmetic Stores","co":"CÔNG TY TNHH CHRISTIAN DIOR VIỆT NAM","s":"Mua bán hàng hóa","d":"- Nhập khẩu bán lẻ các mặt hàng thời trang cao cấp mang thương hiệu DIOR quần áo may sẵn, giày dép, phụ kiện, túi xách, trang sức, mỹ phẩm,... - Cung cấp dịch vụ sửa chửa & các dịch vụ sau bán hàng khác cho các sản phẩm mà Dior nhập khẩu và phân phối - Dior hiện sở hữu 5 dòng sản phẩm chính gồm: Dior Womens wear, Dior Homme, Cosmetics, Dior Fragrance và Dior Kid"},{"c":"5137","m":"Men’s, Women’s, and Children’s Uniforms","co":"Công ty Cổ phần HAZZA","s":"Khác","d":"Thời trang"},{"c":"5734","m":"Computer Software Stores","co":"Công Ty TNHH Capichi Việt Nam","s":"Dịch vụ phần mềm","d":"DV phần mềm"},{"c":"5977","m":"Cosmetic Stores","co":"CÔNG TY TNHH THƯƠNG MẠI OFMEIGHT","s":"Mua bán hàng hóa","d":"mỹ phẩm"},{"c":"5137","m":"Men’s, Women’s, and Children’s Uniforms","co":"Công Ty TNHH Thời Trang F2","s":"Khác","d":"Sản xuất , bán sỉ lẻ thời trang"},{"c":"5734","m":"Computer Software Stores","co":"Công Ty TNHH Thương Mại GearVN","s":"Khác","d":"Bán lẻ máy vi tính, thiết bị ngoại vi, phần mềm và thiết bị viễn thông"},{"c":"4722","m":"Travel Agencies and Tour Operators","co":"Công Ty Cổ Phần Đầu Tư Thương Mại Kiwi","s":"Du lịch","d":"Kiwi Travel tổ chức sự kiện"},{"c":"5712","m":"Furniture, Home Furnishings, and Equipme","co":"CÔNG TY CỔ PHẦN NỘI THẤT AKA","s":"Mua bán hàng hóa","d":"Nội thất"},{"c":"5734","m":"Computer Software Stores","co":"Công ty Cổ phần Irace","s":"Khác","d":"Phần mềm thể thao + vé thể thao"},{"c":"5399","m":"Miscellaneous General Merchandise","co":"Công ty Cổ phần FHB Việt Nam","s":"Khác","d":"Các sản phẩm dinh dưỡng thể thao"},{"c":"4722","m":"Travel Agencies and Tour Operators","co":"Công Ty TNHH Du Lịch Quốc Tế ATAM Saigon","s":"Du lịch","d":"Du lịch chuyên cung cấp tour xe jeep tham quan tại HCM"},{"c":"7542","m":"Car Washes","co":"CÔNG TY CỔ PHẦN WASHUP HOLDINGS","s":"Dịch vụ cá nhân khác","d":"rửa xe dịch vụ"},{"c":"5944","m":"Jewelry Stores, Watches, Clocks, and Silverware Stores","co":"Hộ Kinh Doanh Kira Kira","s":"Khác","d":"Cửa hàng trang sức, đá quý"},{"c":"5970","m":"Artist’s Supply and Craft Shops","co":"Hộ Kinh Doanh Ben Thanh Art","s":"Khác","d":"CH tranh, triển lãm tranh nghệ thuật"},{"c":"5399","m":"Miscellaneous General Merchandise","co":"Công Ty TNHH Geo Global Trading & Import Export","s":"Khác","d":"Thiết bị Sức khỏe – Thể thao/Thực phẩm chức năng"},{"c":"5732","m":"Electronics Stores","co":"CÔNG TY TNHH K-HOMÈS","s":"Mua bán hàng hóa","d":"điện máy"},{"c":"7298","m":"Health and Beauty Spas","co":"CÔNG TY CỔ PHẦN CÔNG NGHỆ Y HỌC TÁI SINH VIỆT NHẬT","s":"Khác","d":"Thẩm kỹ làm đẹp"},{"c":"5571","m":"Motorcycle Shops and Dealers","co":"Công ty TNHH Công nghiệp Thương mại Liên Hiệp Thành","s":"Khác","d":"Bán mô tô, xe máy"},{"c":"8299","m":"Schools and Educational Services (Not Elsewhere Classified)","co":"CÔNG TY TNHH ĐẦU TƯ PHÁT TRIỂN PHONG CÁCH SỐNG Á CHÂU MỚI","s":"Giáo dục và đào tạo","d":"Các khóa học về Thanh nhạc và nhạc cụ"},{"c":"5944","m":"Jewelry Stores, Watches, Clocks, and Sil","co":"Công ty TNHH Universal Procurement Systems Việt Nam","s":"Mua bán hàng hóa","d":"cửa hàng đồng hồ"},{"c":"5712","m":"Furniture, Home Furnishings, and Equipme","co":"Công Ty TNHH Thương Mại Dịch Vụ TLS-ASIA","s":"Khác","d":"Mua bán chăn, ga, nệm"},{"c":"5965","m":"Direct Marketing—Combination Catalog and","co":"CÔNG TY TNHH SCJ TV SHOPPING","s":"Thương mại điện tử","d":"Bán hàng Thực phẩm chức năng, dụng cụ thể thao, thực phẩm , đồ uống, chăm sóc sức khỏe, mỹ phẩm, đồ dùng gia dụng, thời trang, nội thất"},{"c":"5655","m":"Sports and Riding Apparel Stores","co":"Công Ty Cổ Phần Công Nghệ Thể Thao Run Together","s":"Khác","d":"Thời trang giầy thể thao"},{"c":"5722","m":"Household Appliance Stores","co":"Công ty Cổ phần TA RA","s":"Mua bán hàng hóa","d":"Phân phối đồ điện gia dụng, điện lạnh thương hiệu BlueStone, Carez"},{"c":"5722","m":"Household Appliance Stores","co":"Công Ty TNHH Thương Mại Tesco","s":"Khác","d":"Điện lạnh TESCOZM"},{"c":"5977","m":"Cosmetic Stores","co":"Công Ty Cổ Phần Khơ Thị Skincare & Clinic","s":"Khác","d":"Thẩm mỹ viện, spa, mỹ phẩm"},{"c":"5399","m":"Miscellaneous General Merchandise","co":"Hộ Kinh Doanh \"Yến Sào Yến Khang\"","s":"Khác","d":"Yến sào"},{"c":"5977","m":"Cosmetic Stores","co":"Công ty cổ phần OJRT Beauty","s":"Khác","d":"Các sản phẩm mỹ phẩm và thiết bị làm đẹp"},{"c":"5812","m":"Eating Places and Restaurants","co":"CT TNHH Đầu Tư Tân Phát Nhà Hàng The Monkey Gallery - CN CT TNHH Đầu Tư Tân Phát","s":"Khác","d":"Dịch vụ ăn uống"},{"c":"5137","m":"Men’s, Women’s, and Children’s Uniforms","co":"CÔNG TY CP MAISON RETAIL MANAGEMENT INTERNATIONAL","s":"Mua bán hàng hóa","d":"Bán Quần áo"},{"c":"5611","m":"Men’s and Boys’ Clothing and Accessories","co":"Hộ Kinh Doanh Thời Trang Thể Thao Nam OMG","s":"Khác","d":"OMG Sportswear Vietnam/ Thời trang nam"},{"c":"5722","m":"Household Appliance Stores","co":"Công Ty TNHH Cúc Tây Retail","s":"Mua bán hàng hóa","d":"Bán buôn tổng hợp (các thiết bị gia đình, gia dụng)"},{"c":"7298","m":"Health and Beauty Spas","co":"Hộ Kinh Doanh PCA","s":"Prive Spa","d":"Spa"},{"c":"8299","m":"Schools and Educational Services (Not Elsewhere Classified)","co":"CÔNG TY CỔ PHẦN HỌC VIỆN HEALTH COACH VIỆT NAM","s":"Giáo dục và đào tạo","d":"Khóa học sức khỏe"},{"c":"4214","m":"Moving company","co":"CÔNG TY TNHH SG SAGAWA VIỆT NAM","s":"Vận tải, vận chuyển","d":"Dịch vụ dọn chuyển nhà/văn phòng tại VN"},{"c":"8062","m":"Hospitals","co":"CÔNG TY CỔ PHẦN DỊCH VỤ Y TẾ VIỆT NHẬT - CHI NHÁNH HÀ NỘI","s":"Bệnh viện, dịch vụ y tế","d":"giải pháp chăm sóc/điều trị sực khỏe toàn diện"},{"c":"5944","m":"Jewelry Stores, Watches, Clocks, and Silverware Stores","co":"CÔNG TY TNHH THƯƠNG MẠI LES LOOPS","s":"Khác","d":"Kinh doanh trang sức"},{"c":"5200","m":"Home Supply Warehouse Stores","co":"CÔNG TY CỔ PHẦN LINE8 VIỆT NAM","s":"Khác","d":"Thiết bị nhà thông minh"},{"c":"5399","m":"Miscellaneous General Merchandise","co":"Công Ty Cổ Phần Quốc Tế Homefarm","s":"Khác","d":"Thực phẩm"},{"c":"7997","m":"Membership Clubs","co":"CÔNG TY CỔ PHẦN PROCOACH","s":"Khác","d":"Thiền, yoga, điều trị tâm lý bằng phương pháp tự nhiên"},{"c":"5611","m":"Men’s and Boys’ Clothing and Accessories Stores","co":"CÔNG TY TNHH RICHEMONT LUXURY (VIỆT NAM)","s":"Mua bán hàng hóa","d":"- Nhập khẩu bán lẻ các mặt hàng thời trang, trang sức cao cấp mang thương hiệu Cartier và Van Cleef and Arpels. - Cung cấp dịch vụ sửa chửa & các dịch vụ sau bán hàng khác cho các sản phẩm mà Cartier và Van Cleef and Arpels nhập khẩu và phân phối."},{"c":"7011","m":"Lodging-Hotels, Motels, Resorts, Central","co":"Công Ty TNHH Iki Hospitality","s":"Lưu trú và ăn uống","d":"Dịch vụ lưu trú ngắn ngày"},{"c":"5621","m":"Women’s Ready-To-Wear Stores","co":"CÔNG TY CỔ PHẦN THỜI TRANG SIXDO","s":"Khác","d":"Thời trang"},{"c":"5722","m":"Household Appliance Stores","co":"CÔNG TY TNHH GIA DỤNG VÀ SỨC KHỎE HOMESTORE","s":"Mua bán hàng hóa","d":"điện máy"},{"c":"7011","m":"Lodging-Hotels, Motels, Resorts, Central","co":"CÔNG TY TNHH FTRIP VIỆT NAM","s":"Lưu trú và ăn uống","d":"du lich lữ hành và ăn uống"},{"c":"5944","m":"Jewelry Stores, Watches, Clocks, and Sil","co":"HỘ KINH DOANH LYNH","s":"Khác","d":"Bán nữ trang bằng bạc và nữ trang đá quý"},{"c":"6513","m":"Real Estate Agents and Managers","co":"CÔNG TY TNHH LBKCORP","s":"Bất động sản","d":"Cho thuê phòng trọ, căn hộ"},{"c":"5399","m":"Miscellaneous General Merchandise","co":"CÔNG TY CỔ PHẦN SẢN XUẤT NHỰA DUY TÂN","s":"Mua bán hàng hóa","d":"Nhựa"},{"c":"5712","m":"Furniture, Home Furnishings, and Equipme","co":"CÔNG TY TNHH MỘT THÀNH VIÊN 3T","s":"Mua bán hàng hóa","d":"Nệm cao su"},{"c":"5621","m":"Women’s Ready-To-Wear Stores","co":"HỘ KINH DOANH X B R","s":"Khác","d":"Cửa hàng thời trang nữ RYACTIVE"},{"c":"5977","m":"Cosmetic Stores","co":"CÔNG TY TNHH QQ BEAUTY","s":"Khác","d":"Sản phẩm chăm sóc tóc"},{"c":"5944","m":"Jewelry Stores, Watches, Clocks, and Sil","co":"CÔNG TY TNHH RETAIL FTB","s":"Khác","d":"trang sức tự phối"},{"c":"8021","m":"Dentists and Orthodontists","co":"CÔNG TY CỔ PHẦN NHA KHOA BÌNH AN","s":"Bệnh viện, dịch vụ y tế","d":"Phòng khám chuyên khoa răng, hàm, mặt"},{"c":"5399","m":"Miscellaneous General Merchandise","co":"HỘ KINH DOANH TUẤN TRỊNH","s":"Khác","d":"CH kinh doanh sỉ/lẻ yến sào các loại"},{"c":"7699","m":"Miscellaneous Repair Shops and Related Services","co":"CÔNG TY CỔ PHẦN DỊCH VỤ LẮP ĐẶT – SỬA CHỮA – BẢO HÀNH TẬN TÂM","s":"Khác","d":"Dịch vụ vệ sinh - bảo trì máy lạnh"},{"c":"8299","m":"Schools and Educational Services (Not Elsewhere Classified)","co":"CÔNG TY CỔ PHẦN DAYONE ASIA","s":"Giáo dục và đào tạo","d":"Trung tâm dạy đàn, bán lẻ đàn piano"},{"c":"5947","m":"Gift, Card, Novelty and Souvenir Shops","co":"CÔNG TY CỔ PHẦN LOKAL","s":"Mua bán hàng hóa","d":"giỏ quà tặng"},{"c":"4812","m":"Telecommunication Equipment and Telephon","co":"Công Ty TNHH Mi Việt Nam","s":"Thương mại điện tử","d":"Điện thoại, thiết bị công nghệ"},{"c":"5946","m":"Camera and Photographic Supply Stores","co":"CÔNG TY TNHH KỸ THUẬT SỐ LỘC PHÁT","s":"Khác","d":"Bán lẻ máy ảnh, ống kính, và các phụ kiện của máy ảnh"},{"c":"5977","m":"Cosmetic Stores","co":"Hộ Kinh Doanh Hair Salon & Make Up Thịnh","s":"Khác","d":"Trang điểm, cắt tóc, nhộm tóc, mua bán mỹ phẩm"},{"c":"5621","m":"Women’s Ready-To-Wear Stores","co":"CÔNG TY TNHH MỘT THÀNH VIÊN THƯƠNG MẠI YOLO","s":"Khác","d":"Thời trang nữ Yolo Linen"},{"c":"5941","m":"Sporting Goods Stores","co":"CÔNG TY CỔ PHẦN CÔNG NGHỆ FITZONE","s":"Khác","d":"dụng cụ thể thao"},{"c":"4722","m":"Travel Agencies and Tour Operators","co":"CÔNG TY CỔ PHẦN THƯƠNG MẠI VÀ DỊCH VỤ TICO GROUP","s":"Du lịch","d":"Du lịch trong và ngoài nước"},{"c":"7393","m":"Detective Agencies, Protective Services, and Security Services, including Armored Cars, and Guard Dogs","co":"CÔNG TY CỔ PHẦN CÔNG NGHỆ ANDORA","s":"Mua bán hàng hóa","d":"Phân phối các sản phẩm bảo vệ an toàn, nâng cao trải nghiệm cho các thiết bị"},{"c":"5655","m":"Sports and Riding Apparel Stores","co":"HỘ KINH DOANH IMS","s":"Mua bán hàng hóa","d":"chuyên giày dép, quần áo và phụ kiện chạy bộ/chạy địa hình chính hãng đến từ các thương hiệu hàng đầu thế giới."},{"c":"5094","m":"Precious Stones and Metals, Watches and","co":"CÔNG TY CỔ PHẦN S&S TIMER [S&S TIMER]","s":"Mua bán hàng hóa","d":"Bán buôn, bán lẻ đồng hồ cao cấp, hàng xa xỉ với các thương hiệu: BREITLING, SEVENFRIDAY, MESSIKA, BACCARAT,…"},{"c":"5941","m":"Sporting Goods Stores","co":"CÔNG TY CỔ PHẦN ĐƯỜNG ĐUA MỚI [NEW RACE.,JSC]","s":"Khác","d":"Hoạt động thể thao"},{"c":"5722","m":"Household Appliance Stores","co":"CÔNG TY TNHH ZWILLING J.A. HENCKELS (VIỆT NAM)","s":"Mua bán hàng hóa","d":"chuyên bán các mặt hàng cao cấp phục vụ việc làm bếp như: dao/kéo/chén/muỗng/ly/,… dụng cụ nấu ăn, phụ kiện bàn ăn"},{"c":"4812","m":"Telecommunication Equipment and Telephone Sales","co":"HỘ KINH DOANH MINH NGUYỄN","s":"Dịch vụ cá nhân khác","d":"điện thoại di động"},{"c":"5977","m":"Cosmetic Stores","co":"Công Ty TNHH Fixifoot","s":"Khác","d":"Sản xuất bán lẻ các sản phẩm chăm sóc bàn chân"},{"c":"5813","m":"Drinking Places","co":"CÔNG TY CỔ PHẦN SATURDAY NIGHT LIFE","s":"Khác","d":"dịch vụ ăn uống- mô hình hidden bar, trong đó có thức uống như beer"},{"c":"4722","m":"Travel Agencies and Tour Operators","co":"CÔNG TY TNHH DU LỊCH H.I.S. SÔNG HÀN VIỆT NAM","s":"Du lịch","d":"Tour Du lịch"},{"c":"5712","m":"Furniture, Home Furnishings, and Equipme","co":"CÔNG TY TNHH JS GROUP","s":"Mua bán hàng hóa","d":"Nêm"},{"c":"8299","m":"Schools and Educational Services","co":"CÔNG TY TNHH ÂM NHẠC YAMAHA VIỆT NAM","s":"Khác","d":"dạy khóa học âm nhạc & bán dụng cụ âm nhạc"},{"c":"5399","m":"Miscellaneous General Merchandise","co":"CÔNG TY CỔ PHẦN CAM MẶT TRỜI","s":"Khác","d":"Cam hữu cơ"}];

;

/* === js/mcc-lookup.js === */
// -------------------------------------------------------------
// TRA CỨU MCC ONLINE STB & SMART COMPLIANCE MATRIX
// -------------------------------------------------------------
const BPORTAL_CUSTOM_MCC_KEY = "bportal_custom_mcc_v1";
const expandedMccCodes = new Set();

const MCC_COMPLIANCE_MATRIX = {
  "8299": { riskTier: "CONDITIONAL", vettingIndustryId: "EDU", installmentNote: "Hỗ trợ Trả góp 0% (khóa học/đào tạo)", bctNote: "Kiểm tra GP Hoạt động Giáo dục từng cơ sở" },
  "5812": { riskTier: "CONDITIONAL", vettingIndustryId: "FNB", installmentNote: "Thường thanh toán POS/QR trực tiếp", bctNote: "Cần Giấy CN VSATTP; bán rượu tại chỗ cần TB/GP rượu" },
  "5411": { riskTier: "CONDITIONAL", vettingIndustryId: "CVS", installmentNote: "POS/VietQR chuẩn", bctNote: "Cần VSATTP; kiểm tra GP bán lẻ rượu/thuốc lá nếu có" },
  "5499": { riskTier: "CONDITIONAL", vettingIndustryId: "FNB", installmentNote: "POS/VietQR chuẩn", bctNote: "Thực phẩm cần VSATTP" },
  "7011": { riskTier: "CONDITIONAL", vettingIndustryId: "HOTEL", installmentNote: "Hỗ trợ Trả góp 0% gói nghỉ dưỡng", bctNote: "Cần Giấy CN ANTT & PCCC" },
  "7997": { riskTier: "HIGH_RISK", vettingIndustryId: "GYM", installmentNote: "Trả góp 0% gói hội viên (FC thẩm định kỹ)", bctNote: "Cần GP Đủ ĐK Hoạt động TDTT; lưu ý rủi ro gói dài hạn" },
  "8099": { riskTier: "CONDITIONAL", vettingIndustryId: "HOSPITAL", installmentNote: "Hỗ trợ Trả góp 0% y tế/nha khoa", bctNote: "Cần GP Khám chữa bệnh tại từng địa điểm" },
  "5047": { riskTier: "CONDITIONAL", vettingIndustryId: "HOSPITAL", installmentNote: "Hỗ trợ Trả góp 0% thiết bị/nha khoa", bctNote: "Kiểm tra GP nếu có dịch vụ khám/thẩm mỹ kèm theo" },
  "5122": { riskTier: "CONDITIONAL", vettingIndustryId: "PHARMA", installmentNote: "POS/Online chuẩn", bctNote: "Cần Giấy CN đủ ĐK kinh doanh Dược" },
  "7298": { riskTier: "HIGH_RISK", vettingIndustryId: "SPA_NON_SURGERY", installmentNote: "Thẩm định kỹ (rủi ro dịch vụ trả trước)", bctNote: "Nếu có xâm lấn/phẫu thuật cần GP Khám chữa bệnh & ANTT" },
  "6300": { riskTier: "CONDITIONAL", vettingIndustryId: "INSURANCE", installmentNote: "Thanh toán kỳ phí / bảo hiểm", bctNote: "Cần QĐ thành lập của Bộ Tài Chính & ĐK Thuế" },
  "4722": { riskTier: "HIGH_RISK", vettingIndustryId: "TRAVEL", installmentNote: "Hỗ trợ Trả góp 0% tour (FC duyệt kỹ)", bctNote: "Cần GP Lữ hành Nội địa / Quốc tế & TB BCT nếu bán online" },
  "4789": { riskTier: "CONDITIONAL", vettingIndustryId: "TRANSPORT", installmentNote: "Thanh toán vé / vận chuyển", bctNote: "Kiểm tra GP KD vận tải nếu vận tải ô tô/container" },
  "5977": { riskTier: "LOW", vettingIndustryId: "COSMETICS", installmentNote: "Bán lẻ chuẩn", bctNote: "Nếu DN tự sản xuất cần GP Sản xuất & Công bố SP" },
  "7922": { riskTier: "CONDITIONAL", vettingIndustryId: "EVENT_TICKET", installmentNote: "Cổng thanh toán / e-ticket", bctNote: "Cần Giấy phép tổ chức sự kiện" },
  "5944": { riskTier: "HIGH_RISK", vettingIndustryId: null, installmentNote: "Trang sức/vàng bạc: FC/LC kiểm soát hạn mức & AML", bctNote: "Kiểm tra ĐKKD kinh doanh vàng/trang sức hợp lệ" },
  "5511": { riskTier: "LOW", vettingIndustryId: null, installmentNote: "Hỗ trợ Trả góp 0% phụ kiện/xe", bctNote: "Hóa đơn GTGT & ĐKKD chuẩn" },
  "5732": { riskTier: "LOW", vettingIndustryId: null, installmentNote: "Hỗ trợ Trả góp 0% điện máy/công nghệ", bctNote: "TB Bộ Công Thương nếu bán qua Website/App" },
  "5722": { riskTier: "LOW", vettingIndustryId: null, installmentNote: "Hỗ trợ Trả góp 0% gia dụng", bctNote: "TB Bộ Công Thương nếu bán qua Website/App" },
  "4812": { riskTier: "LOW", vettingIndustryId: null, installmentNote: "Hỗ trợ Trả góp 0% điện thoại/thiết bị", bctNote: "TB Bộ Công Thương nếu bán online" },
  "5734": { riskTier: "LOW", vettingIndustryId: null, installmentNote: "Cổng PGW / Paylink phần mềm", bctNote: "Kiểm tra TB/ĐK Bộ Công Thương (online.gov.vn)" },
  "5262": { riskTier: "HIGH_RISK", vettingIndustryId: null, installmentNote: "Marketplace / Sàn TMĐT: thẩm định mô hình dòng tiền", bctNote: "Bắt buộc Đăng ký Sàn TMĐT với Bộ Công Thương" },
  "5969": { riskTier: "CONDITIONAL", vettingIndustryId: null, installmentNote: "Direct Marketing / E-com", bctNote: "Bắt buộc TB/ĐK Bộ Công Thương & chính sách hoàn hủy" }
};

function getMccComplianceInfo(code, mccName, sector, sampleDesc) {
  const matrix = MCC_COMPLIANCE_MATRIX[String(code || "")] || null;
  let vettingIndustry = null;
  if (typeof VETTING_CONDITIONAL_INDUSTRIES !== "undefined") {
    if (matrix && matrix.vettingIndustryId) {
      vettingIndustry = VETTING_CONDITIONAL_INDUSTRIES.find(i => i.id === matrix.vettingIndustryId) || null;
    } else if (typeof matchVettingIndustry === "function") {
      vettingIndustry = matchVettingIndustry(`${mccName || ""} ${sector || ""} ${sampleDesc || ""}`);
    }
  }
  const riskTier = matrix?.riskTier || (vettingIndustry ? "CONDITIONAL" : "LOW");
  const riskMeta = riskTier === "HIGH_RISK"
    ? { label: "Rủi ro cao / Thẩm định kỹ", cls: "bg-rose-50 text-rose-700 border-rose-200" }
    : (riskTier === "CONDITIONAL"
      ? { label: "Ngành có điều kiện", cls: "bg-amber-50 text-amber-800 border-amber-200" }
      : { label: "Rủi ro thấp (Chuẩn)", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" });

  return {
    riskTier,
    riskLabel: riskMeta.label,
    riskCls: riskMeta.cls,
    vettingIndustry,
    installmentNote: matrix?.installmentNote || "",
    bctNote: matrix?.bctNote || ""
  };
}

function syncCustomMccFromCloud(cloudRows) {
  if (!Array.isArray(cloudRows) || cloudRows.length === 0) return;
  const local = getCustomMccRecords();
  const seen = new Set(local.map(r => `${r.c}|${r.co}|${r.d}`));
  let added = 0;
  cloudRows.forEach(r => {
    const code = String(r.c || "").replace(/\D/g, "").slice(0, 4);
    const desc = String(r.d || "").trim();
    if (code.length !== 4 || !desc) return;
    const key = `${code}|${r.co || ""}|${desc}`;
    if (!seen.has(key)) {
      seen.add(key);
      local.unshift({
        c: code,
        m: r.m || "MCC Bổ Sung",
        co: r.co || "Đối tác nội bộ",
        s: r.s || "Khác",
        d: desc,
        precedent: r.precedent || "",
        updated_by: r.updated_by || "",
        custom: true
      });
      added++;
    }
  });
  if (added > 0) {
    localStorage.setItem(BPORTAL_CUSTOM_MCC_KEY, JSON.stringify(local));
    const mccView = document.getElementById("view-MCC");
    if (mccView && !mccView.classList.contains("hidden")) renderMccLookupView();
  }
}

function assignMccToOnboarding(code, mccName, vettingLabel) {
  if (typeof onboardingList === "undefined" || onboardingList.length === 0) {
    if (typeof showToast === "function") showToast("Chưa có hồ sơ Onboarding nào. Hãy tạo hồ sơ Onboarding trước!", true);
    return;
  }
  const activeObs = onboardingList.filter(o => !o.graduated);
  let targetOb = activeObs.find(o => o.id === activeOnboardingId) || activeObs[0] || onboardingList[0];
  if (!targetOb) return;

  targetOb.mcc_code = String(code || "");
  targetOb.mcc_name = String(mccName || "");
  if (vettingLabel && (!targetOb.industry || !matchVettingIndustry(targetOb.industry))) {
    targetOb.industry = vettingLabel;
  }
  if (typeof activeOnboardingId !== "undefined") activeOnboardingId = targetOb.id;
  if (typeof onboardingViewMode !== "undefined") onboardingViewMode = "VETTING";
  if (typeof saveOnboardingStorage === "function") saveOnboardingStorage();
  if (typeof navigateTo === "function") navigateTo("ONBOARDING");
  if (typeof showToast === "function") {
    showToast(`✓ Đã gán MCC ${code} vào Onboarding "${targetOb.merchant_name}" & cập nhật hồ sơ Vetting!`);
  }
}

function normMccText(s) {
  return String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/\s+/g, " ")
    .trim();
}

function getCustomMccRecords() {
  try {
    const raw = localStorage.getItem(BPORTAL_CUSTOM_MCC_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    return [];
  }
}

function getAllMccRecords() {
  const base = (typeof STB_MCC_RECORDS !== "undefined" && Array.isArray(STB_MCC_RECORDS)) ? STB_MCC_RECORDS : [];
  return [...getCustomMccRecords(), ...base];
}

function searchStbMccGroups(query, sectorFilter = "ALL") {
  const qNorm = normMccText(query);
  const tokens = qNorm ? qNorm.split(/\s+/).filter(Boolean) : [];
  const records = getAllMccRecords();
  const groupMap = new Map();

  for (const r of records) {
    if (sectorFilter && sectorFilter !== "ALL" && r.s !== sectorFilter) continue;

    const dNorm = normMccText(r.d);
    const sNorm = normMccText(r.s);
    const cNorm = normMccText(r.c);
    const mNorm = normMccText(r.m);
    const coNorm = normMccText(r.co);
    const combined = `${cNorm} ${mNorm} ${sNorm} ${dNorm} ${coNorm}`;

    if (tokens.length > 0 && !tokens.every(t => combined.includes(t))) {
      continue;
    }

    let score = 1;
    if (tokens.length > 0) {
      if (dNorm.includes(qNorm)) score += 60;
      else if (tokens.every(t => dNorm.includes(t))) score += 35;
      if (cNorm === qNorm || cNorm.includes(qNorm)) score += 50;
      if (mNorm.includes(qNorm) || tokens.every(t => mNorm.includes(t))) score += 25;
      if (sNorm.includes(qNorm)) score += 12;
      if (coNorm.includes(qNorm)) score += 8;
    }

    let grp = groupMap.get(r.c);
    if (!grp) {
      grp = {
        code: r.c,
        mccName: r.m || "",
        maxScore: score,
        items: []
      };
      groupMap.set(r.c, grp);
    }
    if ((r.m || "").length > grp.mccName.length) {
      grp.mccName = r.m;
    }
    if (score > grp.maxScore) grp.maxScore = score;
    grp.items.push({ ...r, _score: score });
  }

  const groups = Array.from(groupMap.values());
  groups.forEach(g => {
    g.items.sort((a, b) => b._score - a._score);
  });
  groups.sort((a, b) => {
    if (b.maxScore !== a.maxScore) return b.maxScore - a.maxScore;
    return b.items.length - a.items.length;
  });
  return groups;
}

function populateMccSectorFilter() {
  const sel = document.getElementById("mcc-sector-filter");
  if (!sel || sel.options.length > 1) return;
  const sectors = Array.from(new Set(getAllMccRecords().map(r => r.s).filter(Boolean))).sort((a, b) => a.localeCompare(b, "vi"));
  sectors.forEach(sec => {
    const opt = document.createElement("option");
    opt.value = sec;
    opt.textContent = sec;
    sel.appendChild(opt);
  });
}

function copyMccValue(text) {
  if (!text) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).catch(() => {});
  }
  if (typeof showToast === "function") {
    showToast(`✓ Đã sao chép: ${text}`);
  }
}

function quickSearchMccKeyword(kw) {
  const inp = document.getElementById("mcc-search-input");
  if (inp) {
    inp.value = kw;
    inp.focus();
  }
  renderMccLookupView();
}

function toggleMccGroupExpand(code) {
  if (expandedMccCodes.has(code)) expandedMccCodes.delete(code);
  else expandedMccCodes.add(code);
  renderMccLookupView();
}

function toggleAddMccForm() {
  const form = document.getElementById("mcc-add-form");
  if (!form) return;
  form.classList.toggle("hidden");
  if (!form.classList.contains("hidden")) {
    document.getElementById("mcc-new-code")?.focus();
  }
}

function handleSaveCustomMcc(e) {
  e.preventDefault();
  const code = (document.getElementById("mcc-new-code")?.value || "").replace(/\D/g, "").slice(0, 4);
  const mccName = (document.getElementById("mcc-new-name")?.value || "").trim();
  const company = (document.getElementById("mcc-new-company")?.value || "").trim();
  const sector = (document.getElementById("mcc-new-sector")?.value || "").trim() || "Khác";
  const desc = (document.getElementById("mcc-new-desc")?.value || "").trim();
  const precedent = (document.getElementById("mcc-new-precedent")?.value || "").trim();
  if (!code || code.length !== 4 || !desc) {
    if (typeof showToast === "function") showToast("Vui lòng nhập đủ mã MCC 4 số và mô tả dịch vụ.");
    return;
  }

  const newRec = {
    c: code,
    m: mccName || "MCC Bổ Sung",
    co: company || "Đối tác nội bộ",
    s: sector,
    d: desc,
    precedent,
    updated_by: typeof getCurrentUserEmail === "function" ? getCurrentUserEmail() : "",
    custom: true
  };
  const list = getCustomMccRecords();
  list.unshift(newRec);
  localStorage.setItem(BPORTAL_CUSTOM_MCC_KEY, JSON.stringify(list));

  if (typeof postDataToGoogleSheets === "function" && !(typeof isDemoUser === "function" && isDemoUser())) {
    postDataToGoogleSheets({ action: "UPSERT_CUSTOM_MCC", record: newRec });
  }

  ["mcc-new-code", "mcc-new-name", "mcc-new-company", "mcc-new-desc", "mcc-new-precedent"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });
  document.getElementById("mcc-add-form")?.classList.add("hidden");
  renderMccLookupView();
  if (typeof showToast === "function") showToast(`✓ Đã thêm MCC ${code} vào bộ tra cứu & đồng bộ team!`);
}

function escapeMccHtml(str) {
  return String(str || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function renderMccLookupView() {
  populateMccSectorFilter();
  const container = document.getElementById("mcc-results-container");
  const statsEl = document.getElementById("mcc-stats-label");
  if (!container) return;

  const query = document.getElementById("mcc-search-input")?.value || "";
  const sector = document.getElementById("mcc-sector-filter")?.value || "ALL";
  const groups = searchStbMccGroups(query, sector);
  const totalMatches = groups.reduce((acc, g) => acc + g.items.length, 0);

  if (statsEl) {
    statsEl.textContent = `${groups.length} mã MCC • ${totalMatches} hồ sơ đối tác khớp`;
  }

  if (groups.length === 0) {
    container.innerHTML = `
      <div class="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
        <div class="text-sm font-bold text-slate-800">Không tìm thấy mã MCC phù hợp</div>
        <div class="text-xs text-slate-500">Thử gõ từ khóa ngắn hơn (ví dụ: <strong>dụng cụ</strong>, <strong>mỹ phẩm</strong>, <strong>du lịch</strong>, hoặc mã 4 số).</div>
      </div>
    `;
    return;
  }

  const showLimit = query.trim() ? 30 : 18;
  const visibleGroups = groups.slice(0, showLimit);

  container.innerHTML = visibleGroups.map(grp => {
    const fullMcc = grp.mccName ? `${grp.code}-${grp.mccName}` : grp.code;
    const isExpanded = expandedMccCodes.has(grp.code);
    const previewLimit = isExpanded ? grp.items.length : 3;
    const shownItems = grp.items.slice(0, previewLimit);
    const hiddenCount = grp.items.length - shownItems.length;
    const comp = getMccComplianceInfo(grp.code, grp.mccName, grp.items[0]?.s, grp.items[0]?.d);
    const vetLabel = comp.vettingIndustry ? comp.vettingIndustry.label : "";

    return `
      <div class="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-xs">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-slate-100">
          <div class="min-w-0 space-y-1.5">
            <div class="flex flex-wrap items-center gap-2">
              <span class="px-2.5 py-1 rounded-lg bg-teal-600 text-white font-mono font-black text-xs tracking-wide shrink-0">${escapeMccHtml(grp.code)}</span>
              <span class="text-sm font-black text-slate-900 truncate">${escapeMccHtml(grp.mccName || "Mã MCC STB")}</span>
              <span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold shrink-0">${grp.items.length} đối tác</span>
              <span class="px-2 py-0.5 rounded-md border text-[10px] font-bold shrink-0 ${comp.riskCls}">${escapeMccHtml(comp.riskLabel)}</span>
            </div>
            ${(comp.vettingIndustry || comp.installmentNote || comp.bctNote) ? `
              <div class="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-600">
                ${comp.vettingIndustry ? `<span class="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-semibold">Giấy phép Pre-B1: ${escapeMccHtml(comp.vettingIndustry.docs.join(" • "))}</span>` : ""}
                ${comp.installmentNote ? `<span class="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">${escapeMccHtml(comp.installmentNote)}</span>` : ""}
                ${comp.bctNote ? `<span class="px-2 py-0.5 rounded bg-slate-100 text-slate-600">${escapeMccHtml(comp.bctNote)}</span>` : ""}
              </div>
            ` : ""}
          </div>
          <div class="flex flex-wrap items-center gap-1.5 shrink-0">
            <button type="button" onclick="assignMccToOnboarding('${escapeMccHtml(grp.code)}', '${escapeMccHtml((grp.mccName || "").replace(/'/g, "\\'"))}', '${escapeMccHtml(vetLabel.replace(/'/g, "\\'"))}')" class="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold transition whitespace-nowrap">Gán vào Onboarding</button>
            <button type="button" onclick="copyMccValue('${escapeMccHtml(grp.code)}')" class="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold transition whitespace-nowrap">Copy mã</button>
            <button type="button" onclick="copyMccValue('${escapeMccHtml(fullMcc.replace(/'/g, "\\'"))}')" class="px-2.5 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-[11px] font-bold transition whitespace-nowrap">Copy đầy đủ</button>
          </div>
        </div>

        <div class="space-y-1.5">
          ${shownItems.map(it => `
            <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs">
              <div class="min-w-0">
                <div class="font-bold text-slate-800 truncate">${escapeMccHtml(it.co)}${it.custom ? ` <span class="ml-1 px-1.5 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200 text-[9px] font-bold">Team bổ sung</span>` : ""}</div>
                <div class="text-[11px] text-slate-500 mt-0.5">${escapeMccHtml(it.d || "Chưa có mô tả chi tiết")}</div>
                ${it.precedent ? `<div class="text-[10px] text-teal-800 bg-teal-50/70 border border-teal-200/70 rounded px-2 py-0.5 mt-1 inline-block">Tiền lệ duyệt: ${escapeMccHtml(it.precedent)}</div>` : ""}
              </div>
              <span class="self-start sm:self-center px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-semibold text-slate-600 shrink-0">${escapeMccHtml(it.s)}</span>
            </div>
          `).join("")}
        </div>

        ${hiddenCount > 0 || (isExpanded && grp.items.length > 3) ? `
          <div class="pt-0.5">
            <button type="button" onclick="toggleMccGroupExpand('${escapeMccHtml(grp.code)}')" class="text-[11px] font-bold text-teal-700 hover:underline">
              ${isExpanded ? "Thu gọn danh sách đối tác ↑" : `Xem thêm ${hiddenCount} đối tác cùng mã ${grp.code} ↓`}
            </button>
          </div>
        ` : ""}
      </div>
    `;
  }).join("") + (groups.length > showLimit ? `<div class="text-center text-xs text-slate-400 py-2">Đang hiện ${showLimit}/${groups.length} mã MCC phù hợp nhất — gõ thêm từ khóa mô tả để lọc hẹp hơn.</div>` : "");
}

;

/* === js/push-pwa.js === */
// -------------------------------------------------------------
// BPORTAL PWA & FIREBASE CLOUD MESSAGING (FCM) CLIENT ENGINE
// -------------------------------------------------------------
const BPORTAL_FIREBASE_CONFIG = {
  apiKey: "AIzaSyCPzOVDec7NjwypmuiKnhW7BQUEO9BSXJ4",
  authDomain: "bryan-portal.firebaseapp.com",
  projectId: "bryan-portal",
  storageBucket: "bryan-portal.firebasestorage.app",
  messagingSenderId: "181983650223",
  appId: "1:181983650223:web:a1e0a3a1296b77f36a0f5a",
  measurementId: "G-7V3XPRP8SW"
};
const BPORTAL_VAPID_KEY = "BFqw5M41QGFa0rdvOGAN8sIOsL40Q4Mz6P5ilvjuV8_UlCNd2vyLszL9bKR1WrDBE_MBbKFAFPIdXXVXfs4eH8s";
const BPORTAL_FCM_TOKEN_KEY = "bportal_fcm_token_v1";

let bportalSwRegistration = null;
let deferredPwaInstallPrompt = null;
let fcmSdkPromise = null;

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredPwaInstallPrompt = e;
  updatePwaInstallButtonVisibility();
});

function isIosDevice() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function isStandalonePwaMode() {
  return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
}

function updatePwaInstallButtonVisibility() {
  const btn = document.getElementById("btn-install-pwa");
  if (!btn) return;
  if (isStandalonePwaMode()) {
    btn.classList.add("hidden");
  } else if (deferredPwaInstallPrompt || isIosDevice()) {
    btn.classList.remove("hidden");
  }
}

function loadScriptOnce(src) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) {
      resolve();
      return;
    }
    const s = document.createElement("script");
    s.src = src;
    s.async = true;
    s.onload = resolve;
    s.onerror = reject;
    document.head.appendChild(s);
  });
}

async function ensureFirebaseMessagingReady() {
  if (location.protocol === "file:") return null;
  if (!fcmSdkPromise) {
    fcmSdkPromise = (async () => {
      await loadScriptOnce("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
      await loadScriptOnce("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");
      if (typeof firebase === "undefined") return null;
      if (!firebase.apps.length) {
        firebase.initializeApp(BPORTAL_FIREBASE_CONFIG);
      }
      const messaging = firebase.messaging();
      messaging.onMessage((payload) => {
        const notif = payload.notification || payload.data || {};
        const title = notif.title || "BPortal • Nhắc việc";
        const body = notif.body || "";
        if (typeof showToast === "function") showToast(`${title}: ${body}`);
        if (bportalSwRegistration && Notification.permission === "granted") {
          bportalSwRegistration.showNotification(title, {
            body,
            icon: "android-chrome-192x192.png",
            tag: "bportal-fcm-fg"
          });
        }
      });
      return messaging;
    })().catch(err => {
      console.warn("FCM SDK load error:", err);
      return null;
    });
  }
  return fcmSdkPromise;
}

async function registerBportalServiceWorker() {
  if (!("serviceWorker" in navigator)) return null;
  if (location.protocol === "file:") return null;
  try {
    bportalSwRegistration = await navigator.serviceWorker.register("firebase-messaging-sw.js");
    return bportalSwRegistration;
  } catch (err) {
    console.warn("BPortal SW registration failed:", err);
    return null;
  }
}

async function enableFcmDevicePush(silent = false) {
  if (location.protocol === "file:") {
    if (!silent) showToast("Web Push chỉ chạy trên link HTTPS chính thức (không chạy qua file://).");
    return null;
  }
  if (isIosDevice() && !isStandalonePwaMode()) {
    if (!silent) showToast("Trên iPhone: bấm Chia sẻ (↑) → 'Thêm vào Màn hình chính', sau đó mở app vừa cài để bật Push.");
    return null;
  }
  if (typeof Notification === "undefined") {
    if (!silent) showToast("Trình duyệt hiện tại không hỗ trợ Notification.");
    return null;
  }
  if (Notification.permission !== "granted") {
    const perm = await Notification.requestPermission();
    if (perm !== "granted") {
      if (!silent) showToast("Bạn chưa cấp quyền thông báo đẩy cho BPortal.");
      return null;
    }
  }

  const swReg = bportalSwRegistration || await registerBportalServiceWorker();
  const messaging = await ensureFirebaseMessagingReady();
  if (!swReg || !messaging) {
    if (!silent) showToast("Không khởi tạo được Firebase Messaging trên trình duyệt này.");
    return null;
  }

  try {
    const token = await messaging.getToken({
      vapidKey: BPORTAL_VAPID_KEY,
      serviceWorkerRegistration: swReg
    });
    if (token) {
      localStorage.setItem(BPORTAL_FCM_TOKEN_KEY, token);
      if (typeof postDataToGoogleSheets === "function") {
        postDataToGoogleSheets({
          action: "REGISTER_PUSH_TOKEN",
          token,
          platform: isIosDevice() ? "iOS-PWA" : navigator.platform
        });
      }
      if (!silent) showToast("✓ Đã kích hoạt Web Push thiết bị & đồng bộ FCM Token!");
      return token;
    }
  } catch (err) {
    console.warn("getToken failed:", err);
    if (!silent) showToast("Lỗi lấy FCM Token: " + (err.message || err));
  }
  return null;
}

async function promptInstallBportalPwa() {
  if (deferredPwaInstallPrompt) {
    deferredPwaInstallPrompt.prompt();
    const { outcome } = await deferredPwaInstallPrompt.userChoice;
    deferredPwaInstallPrompt = null;
    if (outcome === "accepted") {
      showToast("✓ Đã cài BPortal làm ứng dụng trên thiết bị!");
    }
    updatePwaInstallButtonVisibility();
    return;
  }
  if (isIosDevice() && !isStandalonePwaMode()) {
    showToast("Trên iPhone: bấm nút Chia sẻ (↑) ở Safari → chọn 'Thêm vào Màn hình chính' để nhận Push khi đóng trình duyệt.");
    return;
  }
  showToast("Trên MacBook/Chrome: bấm biểu tượng Cài đặt (⊕) ở cuối thanh địa chỉ để cài BPortal thành App.");
}

async function sendTestOsPushNotification() {
  await enableFcmDevicePush(true);
  if (typeof Notification === "undefined" || Notification.permission !== "granted") {
    showToast("Hãy cấp quyền thông báo cho BPortal để thử Push.");
    return;
  }

  const urgentCount = (typeof state !== "undefined" && Array.isArray(state.tasks))
    ? state.tasks.filter(t => t.stage !== "STAGE_DONE").length
    : 0;

  const title = "BPortal • Kiểm tra thông báo đẩy";
  const options = {
    body: urgentCount > 0
      ? `Hệ thống Push đã kết nối FCM! Bạn hiện có ${urgentCount} đầu việc đang mở.`
      : "Thông báo đẩy trên thiết bị đã sẵn sàng hoạt động!",
    icon: "android-chrome-192x192.png",
    tag: "bportal-test-push"
  };

  if (bportalSwRegistration && bportalSwRegistration.showNotification) {
    await bportalSwRegistration.showNotification(title, options);
  } else {
    new Notification(title, options);
  }
  showToast("✓ Đã gửi thử 1 thông báo đẩy ra màn hình thiết bị!");
}

window.addEventListener("DOMContentLoaded", async () => {
  await registerBportalServiceWorker();
  updatePwaInstallButtonVisibility();
  if (typeof Notification !== "undefined" && Notification.permission === "granted" && localStorage.getItem(BPORTAL_FCM_TOKEN_KEY)) {
    enableFcmDevicePush(true);
  }
});

;

/* === js/app-launcher.js === */
// -------------------------------------------------------------
// COMPANY APP LAUNCHER (9-DOT SWITCHER + PERSONAL PINS & LINKS)
// -------------------------------------------------------------
// Chỉ giữ các cổng công khai; liên kết/đường dẫn nội bộ do từng người dùng tự cấu hình trong localStorage
const DEFAULT_COMPANY_APPS = [
  {
    id: "app-payoo-portal",
    name: "Payoo Portal",
    desc: "Cổng vận hành & giao dịch",
    url: "https://portal.payoo.vn/",
    group: "Vận hành & Đối tác",
    icon: "globe",
    keywords: "portal payoo giao dich"
  }
];

function getAppLauncherStorageSuffix() {
  const email = (typeof getCurrentUserEmail === "function" ? getCurrentUserEmail() : "default") || "default";
  return email.toLowerCase().replace(/[^a-z0-9@._-]/g, "");
}

function getPinnedAppIds() {
  try {
    const raw = localStorage.getItem(`bportal_pinned_apps_${getAppLauncherStorageSuffix()}`);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    return [];
  }
}

function savePinnedAppIds(ids) {
  localStorage.setItem(`bportal_pinned_apps_${getAppLauncherStorageSuffix()}`, JSON.stringify(ids));
}

function getCustomCompanyApps() {
  try {
    const raw = localStorage.getItem(`bportal_custom_apps_${getAppLauncherStorageSuffix()}`);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    return [];
  }
}

function saveCustomCompanyApps(list) {
  localStorage.setItem(`bportal_custom_apps_${getAppLauncherStorageSuffix()}`, JSON.stringify(list));
}

function getCloudCompanyApps() {
  if (typeof isDemoUser === "function" && isDemoUser()) return [];
  try {
    const raw = localStorage.getItem(`bportal_cloud_apps_${getAppLauncherStorageSuffix()}`);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    return [];
  }
}

function getCloudLocalPaths() {
  if (typeof isDemoUser === "function" && isDemoUser()) return [];
  try {
    const raw = localStorage.getItem(`bportal_cloud_paths_${getAppLauncherStorageSuffix()}`);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    return [];
  }
}

function syncCompanyAppLauncherFromCloud(cfg) {
  if (!cfg || (typeof isDemoUser === "function" && isDemoUser())) return;
  const suffix = getAppLauncherStorageSuffix();
  if (!suffix || suffix === "default") return;
  if (Array.isArray(cfg.apps)) {
    localStorage.setItem(`bportal_cloud_apps_${suffix}`, JSON.stringify(cfg.apps));
  }
  if (Array.isArray(cfg.local_paths)) {
    localStorage.setItem(`bportal_cloud_paths_${suffix}`, JSON.stringify(cfg.local_paths));
  }
  if (typeof renderAppLauncherList === "function") renderAppLauncherList();
  if (typeof renderLocalPathsList === "function") renderLocalPathsList();
}

function mergeLauncherItemsById(...lists) {
  const seen = new Set();
  const out = [];
  lists.forEach(arr => {
    (arr || []).forEach(item => {
      if (!item || !item.id || seen.has(item.id)) return;
      seen.add(item.id);
      out.push(item);
    });
  });
  return out;
}

function getAllCompanyPortalApps() {
  return mergeLauncherItemsById(DEFAULT_COMPANY_APPS, getCloudCompanyApps(), getCustomCompanyApps());
}

function togglePinCompanyApp(appId, event) {
  if (event) {
    event.preventDefault();
    event.stopPropagation();
  }
  const pinned = getPinnedAppIds();
  const idx = pinned.indexOf(appId);
  if (idx >= 0) pinned.splice(idx, 1);
  else pinned.unshift(appId);
  savePinnedAppIds(pinned);
  renderAppLauncherList();
}

function deleteCustomCompanyApp(appId, event) {
  if (event) {
    event.preventDefault();
    event.stopPropagation();
  }
  const next = getCustomCompanyApps().filter(a => a.id !== appId);
  saveCustomCompanyApps(next);
  savePinnedAppIds(getPinnedAppIds().filter(id => id !== appId));
  renderAppLauncherList();
  showToast("Đã xóa liên kết cá nhân.");
}

function toggleCustomAppAddForm() {
  const form = document.getElementById("app-launcher-add-form");
  if (!form) return;
  form.classList.toggle("hidden");
  if (!form.classList.contains("hidden")) {
    const nameEl = document.getElementById("custom-app-name");
    if (nameEl) nameEl.focus();
  }
}

function handleSaveCustomCompanyApp(e) {
  e.preventDefault();
  const nameEl = document.getElementById("custom-app-name");
  const urlEl = document.getElementById("custom-app-url");
  const descEl = document.getElementById("custom-app-desc");
  const name = (nameEl?.value || "").trim();
  let url = (urlEl?.value || "").trim();
  const desc = (descEl?.value || "").trim() || "Liên kết cá nhân";
  if (!name || !url) return;
  if (!/^https?:\/\//i.test(url)) url = "https://" + url;

  const custom = getCustomCompanyApps();
  const id = "custom-app-" + Date.now();
  custom.push({
    id,
    name,
    desc,
    url,
    group: "Link cá nhân",
    icon: "link",
    isCustom: true,
    keywords: `${name} ${desc}`.toLowerCase()
  });
  saveCustomCompanyApps(custom);
  if (nameEl) nameEl.value = "";
  if (urlEl) urlEl.value = "";
  if (descEl) descEl.value = "";
  const form = document.getElementById("app-launcher-add-form");
  if (form) form.classList.add("hidden");
  renderAppLauncherList();
  showToast(`✓ Đã thêm "${name}" vào Cổng ứng dụng!`);
}

// -------------------------------------------------------------
// LOCAL / NETWORK PATHS DIRECTORY (Cấu hình cá nhân trong localStorage)
// -------------------------------------------------------------
const DEFAULT_LOCAL_PATHS = [];

let appLauncherTab = "APPS"; // APPS | PATHS

function getCustomLocalPaths() {
  try {
    const raw = localStorage.getItem(`bportal_custom_paths_${getAppLauncherStorageSuffix()}`);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    return [];
  }
}

function saveCustomLocalPaths(list) {
  localStorage.setItem(`bportal_custom_paths_${getAppLauncherStorageSuffix()}`, JSON.stringify(list));
}

function getPinnedPathIds() {
  try {
    const raw = localStorage.getItem(`bportal_pinned_paths_${getAppLauncherStorageSuffix()}`);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    return [];
  }
}

function savePinnedPathIds(ids) {
  localStorage.setItem(`bportal_pinned_paths_${getAppLauncherStorageSuffix()}`, JSON.stringify(ids));
}

function getAllLocalPaths() {
  return mergeLauncherItemsById(DEFAULT_LOCAL_PATHS, getCloudLocalPaths(), getCustomLocalPaths());
}

function copyLocalPathValue(encodedPath, label) {
  const p = decodeURIComponent(encodedPath || "");
  if (!p) return;
  if (navigator.clipboard) navigator.clipboard.writeText(p).catch(() => {});
  showToast(`✓ Đã copy đường dẫn${label ? ` (${label})` : ""}!`);
}

function copyLocalPathPassword(encodedPass) {
  const pass = decodeURIComponent(encodedPass || "");
  if (!pass) return;
  if (navigator.clipboard) navigator.clipboard.writeText(pass).catch(() => {});
  showToast("✓ Đã copy mật khẩu file!");
}

function togglePinLocalPath(pathId, event) {
  if (event) { event.preventDefault(); event.stopPropagation(); }
  const pinned = getPinnedPathIds();
  const idx = pinned.indexOf(pathId);
  if (idx >= 0) pinned.splice(idx, 1);
  else pinned.unshift(pathId);
  savePinnedPathIds(pinned);
  renderLocalPathsList();
}

function deleteCustomLocalPath(pathId, event) {
  if (event) { event.preventDefault(); event.stopPropagation(); }
  saveCustomLocalPaths(getCustomLocalPaths().filter(p => p.id !== pathId));
  savePinnedPathIds(getPinnedPathIds().filter(id => id !== pathId));
  renderLocalPathsList();
  showToast("Đã xóa đường dẫn cá nhân.");
}

function handleSaveCustomLocalPath(e) {
  e.preventDefault();
  const nameEl = document.getElementById("custom-path-name");
  const valEl = document.getElementById("custom-path-value");
  const grpEl = document.getElementById("custom-path-group");
  const passEl = document.getElementById("custom-path-pass");
  const noteEl = document.getElementById("custom-path-note");

  const name = (nameEl?.value || "").trim();
  const pathVal = (valEl?.value || "").trim();
  if (!name || !pathVal) return;

  const custom = getCustomLocalPaths();
  custom.push({
    id: "custom-path-" + Date.now(),
    name,
    path: pathVal,
    group: grpEl?.value || "Dự án",
    password: (passEl?.value || "").trim(),
    note: (noteEl?.value || "").trim(),
    isCustom: true,
    keywords: `${name} ${pathVal} ${noteEl?.value || ""}`.toLowerCase()
  });
  saveCustomLocalPaths(custom);
  [nameEl, valEl, passEl, noteEl].forEach(el => { if (el) el.value = ""; });
  document.getElementById("local-path-add-form")?.classList.add("hidden");
  renderLocalPathsList();
  showToast(`✓ Đã lưu đường dẫn "${name}"!`);
}

function renderLocalPathCard(item, isPinned) {
  const encPath = encodeURIComponent(item.path);
  const encPass = item.password ? encodeURIComponent(item.password) : "";
  const safeName = item.name.replace(/[<>&"]/g, "");
  const safeNote = (item.note || "").replace(/[<>&"]/g, "");
  const safePath = item.path.replace(/[<>&"]/g, "");
  return `
    <div class="p-2.5 rounded-xl bg-slate-50 hover:bg-teal-50/50 border border-slate-200/80 hover:border-teal-300 transition space-y-1.5">
      <div class="flex items-start justify-between gap-2">
        <div class="min-w-0 flex-1">
          <div class="text-xs font-bold text-slate-800 truncate">${safeName}</div>
          ${safeNote ? `<div class="text-[10px] text-slate-500 truncate">${safeNote}</div>` : ""}
        </div>
        <div class="flex items-center gap-1 shrink-0">
          <button type="button" onclick="togglePinLocalPath('${item.id}', event)" class="p-1 rounded-lg ${isPinned ? 'text-teal-600 bg-teal-50' : 'text-slate-400 hover:text-teal-600 hover:bg-white'} transition" title="${isPinned ? 'Bỏ ghim' : 'Ghim lên đầu'}">
            <i data-lucide="pin" class="w-3 h-3"></i>
          </button>
          ${item.isCustom ? `
          <button type="button" onclick="deleteCustomLocalPath('${item.id}', event)" class="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-white transition" title="Xóa đường dẫn">
            <i data-lucide="trash-2" class="w-3 h-3"></i>
          </button>` : ""}
        </div>
      </div>
      <div class="flex items-center justify-between gap-1.5">
        <code title="${safePath}" class="flex-1 min-w-0 truncate text-[10px] font-mono bg-white px-2 py-1 rounded-lg border border-slate-200 text-slate-700">${safePath}</code>
        ${encPass ? `<button type="button" onclick="copyLocalPathPassword('${encPass}')" class="px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-bold shrink-0 transition" title="Copy mật khẩu mở file">Pass</button>` : ""}
        <button type="button" onclick="copyLocalPathValue('${encPath}', '${safeName.replace(/'/g, "")}')" class="px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-[10px] font-bold shrink-0 transition">Copy</button>
      </div>
    </div>
  `;
}

function renderLocalPathsList() {
  const container = document.getElementById("app-launcher-list");
  if (!container) return;
  const q = (document.getElementById("app-launcher-search")?.value || "").trim().toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
  const norm = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");

  const pinnedIds = getPinnedPathIds();
  const filtered = getAllLocalPaths().filter(p => {
    if (!q) return true;
    return norm(p.name).includes(q) || norm(p.path).includes(q) || norm(p.note).includes(q) || norm(p.keywords).includes(q);
  });

  if (filtered.length === 0) {
    container.innerHTML = `<div class="py-6 text-center text-xs text-slate-400">Không tìm thấy đường dẫn phù hợp.</div>`;
    return;
  }

  let html = "";
  const pinned = filtered.filter(p => pinnedIds.includes(p.id));
  if (pinned.length > 0) {
    html += `
      <div class="space-y-1.5">
        <div class="text-[10px] font-extrabold uppercase tracking-wider text-teal-700 px-0.5">Đã ghim của bạn</div>
        <div class="space-y-1.5">${pinned.map(p => renderLocalPathCard(p, true)).join("")}</div>
      </div>
    `;
  }

  const groups = ["Hợp đồng & BM", "Sản phẩm & Phí", "Báo cáo (Report)", "Dự án"];
  groups.forEach(g => {
    const items = filtered.filter(p => p.group === g && !pinnedIds.includes(p.id));
    if (items.length === 0) return;
    html += `
      <div class="space-y-1.5">
        <div class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 px-0.5">${g}</div>
        <div class="space-y-1.5">${items.map(p => renderLocalPathCard(p, false)).join("")}</div>
      </div>
    `;
  });

  container.innerHTML = html;
  if (typeof lucide !== "undefined") lucide.createIcons();
}

function switchAppLauncherTab(tab) {
  appLauncherTab = tab === "PATHS" ? "PATHS" : "APPS";
  const appsBtn = document.getElementById("launcher-tab-apps");
  const pathsBtn = document.getElementById("launcher-tab-paths");
  const addBtn = document.getElementById("launcher-add-btn");
  const searchEl = document.getElementById("app-launcher-search");
  document.getElementById("app-launcher-add-form")?.classList.add("hidden");
  document.getElementById("local-path-add-form")?.classList.add("hidden");

  if (appLauncherTab === "PATHS") {
    if (appsBtn) appsBtn.className = "flex-1 py-1.5 rounded-xl text-[11px] font-bold bg-slate-100 text-slate-600 hover:bg-slate-200 transition";
    if (pathsBtn) pathsBtn.className = "flex-1 py-1.5 rounded-xl text-[11px] font-bold bg-teal-600 text-white transition";
    if (addBtn) addBtn.textContent = "+ Thêm path";
    if (searchEl) searchEl.placeholder = "Tìm đường dẫn (QoS, trả góp, BM, HĐ, Omni...)";
  } else {
    if (appsBtn) appsBtn.className = "flex-1 py-1.5 rounded-xl text-[11px] font-bold bg-teal-600 text-white transition";
    if (pathsBtn) pathsBtn.className = "flex-1 py-1.5 rounded-xl text-[11px] font-bold bg-slate-100 text-slate-600 hover:bg-slate-200 transition";
    if (addBtn) addBtn.textContent = "+ Thêm link";
    if (searchEl) searchEl.placeholder = "Tìm nhanh (Wiki, HRM, PM, Merchant...)";
  }
  renderCurrentLauncherTab();
}

function toggleLauncherAddForm() {
  if (appLauncherTab === "PATHS") {
    const f = document.getElementById("local-path-add-form");
    if (!f) return;
    f.classList.toggle("hidden");
    if (!f.classList.contains("hidden")) document.getElementById("custom-path-name")?.focus();
  } else {
    toggleCustomAppAddForm();
  }
}

function renderCurrentLauncherTab() {
  if (appLauncherTab === "PATHS") renderLocalPathsList();
  else renderAppLauncherList();
}

function renderAppLauncherCard(app, isPinned) {
  const safeName = app.name.replace(/[<>&"]/g, "");
  const safeDesc = (app.desc || "").replace(/[<>&"]/g, "");
  return `
    <div class="group relative flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 hover:bg-teal-50/70 border border-slate-200/80 hover:border-teal-300 transition">
      <a href="${app.url}" target="_blank" rel="noopener" onclick="closeAppLauncherPopover()" class="flex items-center gap-2.5 min-w-0 flex-1">
        <div class="w-8 h-8 rounded-lg bg-white border border-slate-200/80 text-teal-700 flex items-center justify-center shrink-0">
          <i data-lucide="${app.icon || 'external-link'}" class="w-4 h-4"></i>
        </div>
        <div class="min-w-0">
          <div class="text-xs font-bold text-slate-800 truncate flex items-center gap-1">
            <span>${safeName}</span>
            <i data-lucide="arrow-up-right" class="w-3 h-3 text-slate-400 opacity-0 group-hover:opacity-100 transition shrink-0"></i>
          </div>
          <div class="text-[10px] text-slate-500 truncate">${safeDesc}</div>
        </div>
      </a>
      <div class="flex items-center gap-1 shrink-0">
        <button type="button" onclick="togglePinCompanyApp('${app.id}', event)" class="p-1 rounded-lg ${isPinned ? 'text-teal-600 bg-teal-50' : 'text-slate-400 hover:text-teal-600 hover:bg-white'} transition" title="${isPinned ? 'Bỏ ghim' : 'Ghim lên đầu'}">
          <i data-lucide="pin" class="w-3 h-3"></i>
        </button>
        ${app.isCustom ? `
        <button type="button" onclick="deleteCustomCompanyApp('${app.id}', event)" class="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-white transition" title="Xóa link">
          <i data-lucide="trash-2" class="w-3 h-3"></i>
        </button>` : ""}
      </div>
    </div>
  `;
}

function renderAppLauncherList() {
  const container = document.getElementById("app-launcher-list");
  if (!container) return;

  const q = (document.getElementById("app-launcher-search")?.value || "").trim().toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
  const norm = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");

  const pinnedIds = getPinnedAppIds();
  const allApps = getAllCompanyPortalApps().filter(app => {
    if (!q) return true;
    return norm(app.name).includes(q) || norm(app.desc).includes(q) || norm(app.keywords).includes(q);
  });

  if (allApps.length === 0) {
    container.innerHTML = `<div class="py-6 text-center text-xs text-slate-400">Không tìm thấy hệ thống phù hợp.</div>`;
    return;
  }

  let html = "";
  const pinnedApps = allApps.filter(a => pinnedIds.includes(a.id));
  if (pinnedApps.length > 0) {
    html += `
      <div class="space-y-1.5">
        <div class="text-[10px] font-extrabold uppercase tracking-wider text-teal-700 px-0.5">Đã ghim của bạn</div>
        <div class="space-y-1.5">${pinnedApps.map(a => renderAppLauncherCard(a, true)).join("")}</div>
      </div>
    `;
  }

  const groups = ["Vận hành & Đối tác", "Dự án & Công việc", "Nội bộ & Tài liệu", "Link cá nhân"];
  groups.forEach(groupName => {
    const groupApps = allApps.filter(a => a.group === groupName && !pinnedIds.includes(a.id));
    if (groupApps.length === 0) return;
    html += `
      <div class="space-y-1.5">
        <div class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 px-0.5">${groupName}</div>
        <div class="space-y-1.5">${groupApps.map(a => renderAppLauncherCard(a, false)).join("")}</div>
      </div>
    `;
  });

  container.innerHTML = html;
  if (typeof lucide !== "undefined") lucide.createIcons();
}

function toggleAppLauncherPopover(event) {
  if (event) event.stopPropagation();
  const pop = document.getElementById("topbar-apps-popover");
  if (!pop) return;
  const willOpen = pop.classList.contains("hidden");
  if (typeof closeTopbarNotifPopover === "function") closeTopbarNotifPopover();
  pop.classList.toggle("hidden", !willOpen);
  if (willOpen) {
    renderCurrentLauncherTab();
    const searchEl = document.getElementById("app-launcher-search");
    if (searchEl) {
      searchEl.value = "";
      setTimeout(() => searchEl.focus(), 50);
    }
  }
}

function closeAppLauncherPopover() {
  const pop = document.getElementById("topbar-apps-popover");
  if (pop) pop.classList.add("hidden");
}

document.addEventListener("click", function (e) {
  const pop = document.getElementById("topbar-apps-popover");
  if (!pop || pop.classList.contains("hidden")) return;
  if (e.target && e.target.closest && (e.target.closest("#topbar-apps-popover") || e.target.closest("#topbar-apps-btn"))) {
    return;
  }
  pop.classList.add("hidden");
});

;

/* === js/omnibar-parsers.js === */
// -------------------------------------------------------------
// 8A. BỘ PHÂN TÍCH CÂU LỆNH TIẾNG VIỆT TỰ NHIÊN (OMNIBAR PARSERS)
// -------------------------------------------------------------
function parseOmnibarDueDate(raw) {
  const lower = (raw || "").toLowerCase();
  const base = new Date();
  const toIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  if (lower.includes("ngày mai") || /\bmai\b/.test(lower)) {
    base.setDate(base.getDate() + 1);
    return { iso: toIso(base), label: "Ngày mai" };
  }
  if (lower.includes("ngày mốt") || /\bmốt\b/.test(lower)) {
    base.setDate(base.getDate() + 2);
    return { iso: toIso(base), label: "Ngày mốt" };
  }
  const afterDaysMatch = lower.match(/sau\s+(\d{1,2})\s+ngày/);
  if (afterDaysMatch) {
    const n = parseInt(afterDaysMatch[1], 10);
    base.setDate(base.getDate() + n);
    return { iso: toIso(base), label: `Sau ${n} ngày` };
  }
  if (lower.includes("cuối tháng")) {
    const endOfMonth = new Date(base.getFullYear(), base.getMonth() + 1, 0);
    return { iso: toIso(endOfMonth), label: "Cuối tháng" };
  }
  const weekdayMap = [
    { re: /\b(chủ nhật|cn)\b/, day: 0, label: "Chủ Nhật" },
    { re: /\b(thứ\s*2|t2)\b/, day: 1, label: "Thứ 2" },
    { re: /\b(thứ\s*3|t3)\b/, day: 2, label: "Thứ 3" },
    { re: /\b(thứ\s*4|t4)\b/, day: 3, label: "Thứ 4" },
    { re: /\b(thứ\s*5|t5)\b/, day: 4, label: "Thứ 5" },
    { re: /\b(thứ\s*6|t6)\b/, day: 5, label: "Thứ 6" },
    { re: /\b(thứ\s*7|t7)\b/, day: 6, label: "Thứ 7" }
  ];
  for (const w of weekdayMap) {
    if (w.re.test(lower)) {
      let delta = (w.day - base.getDay() + 7) % 7;
      if (delta === 0) delta = 7;
      if (lower.includes("tuần sau")) delta += 7;
      base.setDate(base.getDate() + delta);
      return { iso: toIso(base), label: w.label };
    }
  }
  if (lower.includes("tuần sau")) {
    base.setDate(base.getDate() + 7);
    return { iso: toIso(base), label: "Tuần sau" };
  }
  if (lower.includes("tuần này") || lower.includes("cuối tuần")) {
    base.setDate(base.getDate() + 3);
    return { iso: toIso(base), label: "Tuần này" };
  }
  const dMatch = raw.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  if (dMatch) {
    const yyyyNum = dMatch[3] ? parseInt(dMatch[3].length === 2 ? `20${dMatch[3]}` : dMatch[3], 10) : base.getFullYear();
    const mmNum = Math.min(12, Math.max(1, parseInt(dMatch[2], 10)));
    const maxDays = new Date(yyyyNum, mmNum, 0).getDate();
    const ddNum = Math.min(maxDays, Math.max(1, parseInt(dMatch[1], 10)));
    const dd = String(ddNum).padStart(2, "0");
    const mm = String(mmNum).padStart(2, "0");
    return { iso: `${yyyyNum}-${mm}-${dd}`, label: `${dd}/${mm}/${yyyyNum}` };
  }
  return { iso: toIso(base), label: "Hôm nay" };
}

/** Checks whether an Omnibar command expresses a meeting or appointment intent. */
function isOmnibarMeetingCommand(raw) {
  const lower = String(raw || "").trim().toLowerCase();
  if (!lower || lower.includes("tạo task") || lower.includes("tạo việc") || lower.includes("thêm việc")) return false;
  if (/(^|\s)(họp|lịch họp|hẹn|lịch hẹn|cuộc hẹn|đặt lịch|meeting)\b/i.test(lower)) return true;
  const hasDateOrTime = /\b\d{1,2}[:h]\d{0,2}\b/i.test(lower) || /\b(ngày mốt|ngày mai|hôm nay|tuần sau|cuối tháng|thứ\s*[2-7]|chủ nhật|\d{1,2}\/\d{1,2})\b/i.test(lower);
  return /\bgặp\b/i.test(lower) && hasDateOrTime;
}

/** Parses date, time, partner, and cleaned title from an Omnibar meeting/appointment command. */
function parseOmnibarMeetingCommand(raw) {
  const cmd = String(raw || "").trim();
  const lower = cmd.toLowerCase();
  const dueInfo = parseOmnibarDueDate(cmd);

  let meetTime = "Trong ngày";
  const timeMatch = cmd.match(/\b(\d{1,2})[:h](\d{0,2})(?:\s*(chiều|tối|pm|sáng|am))?\b/i);
  if (timeMatch) {
    let hhNum = parseInt(timeMatch[1], 10);
    const min = timeMatch[2] ? timeMatch[2].padStart(2, "0") : "00";
    const meridiem = (timeMatch[3] || "").toLowerCase();
    if ((meridiem === "chiều" || meridiem === "tối" || meridiem === "pm") && hhNum < 12) hhNum += 12;
    else if ((meridiem === "sáng" || meridiem === "am") && hhNum === 12) hhNum = 0;
    meetTime = `${String(Math.min(23, Math.max(0, hhNum))).padStart(2, "0")}:${min}`;
  }

  let matchedPartner = "";
  const matchedMerchants = typeof findMatchingMerchantsFromOmnibarText === "function" ? findMatchingMerchantsFromOmnibarText(cmd) : [];
  if (matchedMerchants.length > 0) {
    matchedPartner = matchedMerchants[0].brand_name || matchedMerchants[0].name;
  } else if (typeof onboardingList !== "undefined") {
    const foundOb = onboardingList.find(o => lower.includes((o.brand_name || o.merchant_name || "").toLowerCase()) || lower.includes((o.merchant_name || "").toLowerCase()));
    if (foundOb) matchedPartner = foundOb.brand_name || foundOb.merchant_name;
  }
  if (!matchedPartner) {
    const withMatch = cmd.match(/(?:với|cùng|gặp|hẹn|họp)\s+([A-ZÀ-Ỹ][\wÀ-ỹ&.\-]+(?:\s+[A-ZÀ-Ỹ][\wÀ-ỹ&.\-]+){0,3})/);
    if (withMatch && !/^(ngày|lúc|hôm|tuần|thứ|chủ)\b/i.test(withMatch[1])) {
      matchedPartner = withMatch[1].trim();
    }
  }

  let meetTitle = cmd
    .replace(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/g, "")
    .replace(/\b(\d{1,2})[:h](\d{0,2})(?:\s*(?:chiều|tối|pm|sáng|am))?\b/gi, "")
    .replace(/\b(sau\s+\d+\s+ngày|ngày\s+mốt|ngày\s+kia|ngày\s+mai|hôm\s+nay|tuần\s+sau|tuần\s+này|cuối\s+tuần|cuối\s+tháng|thứ\s*[2-7]|chủ\s+nhật|lịch\s+họp|lịch\s+hẹn|cuộc\s+hẹn|đặt\s+lịch|lúc|chiều|sáng|tối)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  if (meetTitle) meetTitle = meetTitle.charAt(0).toUpperCase() + meetTitle.slice(1);
  if (!meetTitle) meetTitle = (lower.includes("hẹn") ? "Hẹn đối tác" : "Họp đối tác") + (matchedPartner ? " " + matchedPartner : "");

  return {
    dateIso: dueInfo.iso,
    dateLabel: dueInfo.label,
    time: meetTime,
    partner: matchedPartner,
    title: meetTitle
  };
}

function findMatchingMerchantsFromOmnibarText(raw) {
  const norm = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").trim();
  const q = norm(raw);
  if (!q) return [];

  const stopWords = new Set(["cong", "tnhh", "co", "phan", "thuong", "mai", "dich", "vu", "tao", "task", "them", "viec", "cho", "hom", "nay", "ngay", "mai", "tuan", "khan", "cap", "clear", "phi", "hop", "voi", "luc", "xong", "buoc", "golive", "live"]);
  const qWords = q.split(/[^a-z0-9]+/).filter(w => w.length >= 2 && !stopWords.has(w));
  const merchants = state?.merchants || [];

  // 1. Khớp trọn chuỗi brand_name / alias / name
  const exactHits = merchants.filter(m => {
    const brand = norm(m.brand_name);
    const alias = norm((m.alias || "").replace("@", ""));
    const full = norm(m.name);
    return (brand && brand.length >= 2 && q.includes(brand)) ||
           (alias && alias.length >= 2 && q.includes(alias)) ||
           (full && q.includes(full));
  });
  if (exactHits.length > 0) return exactHits;

  // 2. Khớp từ khóa ngắn / gõ dở (VD: "tdp" -> "TDP IELTS", "viet" -> "Việt Thanh")
  if (qWords.length === 0) return [];
  const lastWord = qWords[qWords.length - 1];
  const partialHits = merchants.filter(m => {
    const hay = norm(`${m.brand_name || ""} ${m.name || ""} ${(m.alias || "").replace("@", "")}`);
    return hay.includes(lastWord) || qWords.some(w => w.length >= 3 && hay.includes(w));
  });
  return partialHits;
}

function findPartnerProjectFromOmnibarText(raw) {
  const matches = findMatchingMerchantsFromOmnibarText(raw);
  if (matches.length === 0) return { merchant: null, project: null };
  const matchedM = matches[0];
  const proj = (state?.projects || []).find(p => p.merchant_id === matchedM.id) || null;
  return { merchant: matchedM, project: proj };
}

function findMatchingOpenTask(query) {
  const norm = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
  const q = norm(query).trim();
  if (!q) return null;
  return (state?.tasks || []).find(t => t.stage !== "STAGE_DONE" && norm(t.title).includes(q)) || null;
}

function hasExplicitOmnibarDate(raw) {
  const lower = (raw || "").toLowerCase();
  return lower.includes("hôm nay") ||
         lower.includes("ngày mai") ||
         /\bmai\b/.test(lower) ||
         lower.includes("tuần này") ||
         lower.includes("cuối tuần") ||
         /\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/.test(raw);
}

function parseOmnibarBatchCommands(raw) {
  const groups = (raw || "").split(";").map(g => g.trim()).filter(Boolean);
  const steps = [];
  groups.forEach(group => {
    const groupCtx = { merchant: null, project: null, dueInfo: null };
    const parts = group.split(",").map(p => p.trim()).filter(Boolean);
    parts.forEach(part => {
      const foundPartner = findPartnerProjectFromOmnibarText(part);
      if (foundPartner.merchant) {
        groupCtx.merchant = foundPartner.merchant;
        groupCtx.project = foundPartner.project;
      }
      const explicitDate = hasExplicitOmnibarDate(part);
      if (explicitDate) {
        groupCtx.dueInfo = parseOmnibarDueDate(part);
      } else if (!groupCtx.dueInfo) {
        groupCtx.dueInfo = parseOmnibarDueDate(part);
      }
      steps.push({
        cmd: part,
        merchant: foundPartner.merchant || groupCtx.merchant,
        project: foundPartner.project || groupCtx.project,
        dueInfo: explicitDate ? parseOmnibarDueDate(part) : (groupCtx.dueInfo || parseOmnibarDueDate(part))
      });
    });
  });
  return steps;
}

function parseNewOnboardingOmnibarCommand(cmd) {
  const cleanText = (cmd || "").replace(/^(triển khai mới|onboarding mới|onboard mới)\s*/i, "").trim();
  let partnerRaw = cleanText;
  let channelPart = (cmd || "").toLowerCase();

  const kenhMatch = cleanText.match(/^(.*?)\s+kênh\s+(.+)$/i);
  if (kenhMatch) {
    partnerRaw = kenhMatch[1].trim();
    channelPart = kenhMatch[2].toLowerCase();
  } else {
    partnerRaw = cleanText.replace(/\b(pos\s*&\s*paylink|pos\s*&\s*pgw|paylink|pgw|pos)\b/gi, "").trim();
  }

  let merchantName = partnerRaw;
  let brandName = "";
  const splitMatch = partnerRaw.match(/^(.+?)\s+và\s+(.+)$/i);
  if (splitMatch) {
    merchantName = splitMatch[1].trim();
    brandName = splitMatch[2].trim();
  }
  if (!merchantName) merchantName = "Đối Tác Mới";
  if (!brandName) brandName = merchantName;

  let channelKey = "POS";
  if (channelPart.includes("paylink")) channelKey = "POS_PAYLINK";
  else if (channelPart.includes("pos") && channelPart.includes("pgw")) channelKey = "POS_PGW";
  else if (channelPart.includes("pgw")) channelKey = "PGW";

  return { merchantName, brandName, channelKey };
}

function findOnboardingByBrandOrName(query) {
  const q = (query || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
  const candidates = onboardingList.filter(o => !o.graduated);
  const pool = candidates.length > 0 ? candidates : onboardingList;
  if (!q) return pool.find(o => o.id === activeOnboardingId) || pool[0] || null;
  return pool.find(o => {
    const b = (o.brand_name || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
    const n = (o.merchant_name || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
    return (b && (b.includes(q) || q.includes(b))) || (n && (n.includes(q) || q.includes(n)));
  }) || null;
}

function executeAutoGoLiveByName(queryName) {
  const ob = findOnboardingByBrandOrName(queryName);
  if (!ob) {
    showToast(`Không tìm thấy đối tác đang triển khai khớp với "${queryName}".`, true);
    return false;
  }

  const nowIso = new Date().toISOString();
  ob.tasks.forEach(t => {
    t.status = "DONE";
    t.completed_at = t.completed_at || nowIso;
    t.completed_by = t.completed_by || "ANTIGRAVITY_AUTOMATION";
  });
  if (typeof computeAttioProjectRollup === "function") computeAttioProjectRollup(ob);

  const brand = ob.brand_name || ob.merchant_name;
  const chLabel = (typeof SOP_CHANNELS !== "undefined" && SOP_CHANNELS[ob.channel]?.label) || ob.channel;
  const nextYear = new Date();
  nextYear.setFullYear(nextYear.getFullYear() + 1);

  if (!ob.graduated) {
    const newMId = "m-" + Date.now().toString().slice(-5);
    const aliasBase = brand.toLowerCase().replace(/[^a-z0-9]/g, "") || "partner";
    state.merchants.push({
      id: newMId,
      name: ob.merchant_name,
      brand_name: brand,
      alias: "@" + aliasBase,
      industry: "Chuỗi B2B Enterprise",
      expected_gmv: "~500M VNĐ/tháng",
      avatar_letter: brand.charAt(0).toUpperCase(),
      color: "bg-teal-700",
      contract_expiry_date: nextYear.toISOString().split("T")[0],
      contract_status: `Đã Hoàn Tất Triển Khai (${chLabel}) • Đang Vận Hành`
    });
    state.projects.push({
      id: "p-" + Date.now().toString().slice(-5),
      merchant_id: newMId,
      title: `Triển Khai & Vận Hành Kênh ${ob.channel.replace("_", " & ")}`,
      stage: "GO-LIVE",
      due_date: nowIso.split("T")[0],
      progress: 100,
      milestone_name: "5. Go-Live Chuỗi & Khai Thác GMV",
      gate_step: 5,
      is_blocked: false,
      blocker_reason: "",
      blocker_owner: ""
    });
    ob.graduated = true;
    ob.linked_merchant_id = newMId;
  }

  saveOnboardingStorage();
  saveStateStorage();
  updateAllKpis();
  if (typeof renderDashboardOnboardingSummary === "function") renderDashboardOnboardingSummary();
  if (typeof renderDashboardProjectsProgress === "function") renderDashboardProjectsProgress();
  if (ob.linked_merchant_id && typeof selectMerchant === "function") {
    selectMerchant(ob.linked_merchant_id);
    navigateTo("PROJECTS");
  }
  if (typeof addNotificationLog === "function") {
    addNotificationLog(`Đã tự động Go-Live toàn bộ ${ob.total_steps} bước cho ${brand} và chuyển sang Chuỗi Đối Tác!`);
  }
  showToast(`Đã hoàn tất ${ob.total_steps}/${ob.total_steps} bước và chuyển "${brand}" sang Chuỗi Đối Tác!`);
  return true;
}

;

/* === js/omnibar.js === */
// -------------------------------------------------------------
// 8. ANTIGRAVITY NLP ENGINE (TIẾNG VIỆT)
// -------------------------------------------------------------
function setNlpCommand(cmd) {
  if (window.innerWidth < 768) {
    openCommandCenter();
    fillCommandCenterPreset(cmd);
    return;
  }
  const input = document.getElementById("nlp-command-input");
  if (input) {
    input.value = cmd;
    input.focus();
    handleOmnibarLivePreview(cmd);
  }
}

function hideOmnibarPreview() {
  document.getElementById("omnibar-preview")?.classList.add("hidden");
}

// Phím tắt toàn cục Ctrl+K (Windows) / Cmd+K (macOS) & Esc
window.addEventListener("DOMContentLoaded", () => {
  const isMac = /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent || "");
  const kbd = document.getElementById("omnibar-shortcut-kbd");
  const inp = document.getElementById("nlp-command-input");
  if (kbd) kbd.textContent = isMac ? "⌘K" : "Ctrl+K";
  if (inp) inp.placeholder = `Tìm kiếm đối tác, dự án hoặc nhập lệnh nhanh (${isMac ? "⌘K" : "Ctrl + K"})...`;
});

document.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    if (window.innerWidth < 768) {
      openCommandCenter();
      return;
    }
    const inp = document.getElementById("nlp-command-input");
    if (inp) {
      inp.focus();
      inp.select();
      handleOmnibarLivePreview(inp.value);
    }
  } else if (e.key === "Escape") {
    hideOmnibarPreview();
    closeCommandCenter();
  }
});

function openCommandCenter() {
  const modal = document.getElementById("command-center-modal");
  const inp = document.getElementById("cc-command-input");
  const quickMerchants = document.getElementById("cc-quick-merchants");
  if (!modal || !inp) return;

  if (quickMerchants && typeof state !== "undefined") {
    quickMerchants.innerHTML = (state.merchants || []).slice(0, 8).map(m => `
      <button type="button" onclick="selectMerchant('${m.id}'); navigateTo('PROJECTS'); closeCommandCenter();" class="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-teal-50 text-slate-800 hover:text-teal-800 border border-slate-200 font-bold transition truncate max-w-[160px]">
        ${m.name}
      </button>
    `).join("") || `<span class="text-slate-400">Chưa có chuỗi đối tác</span>`;
  }

  modal.classList.remove("hidden");
  handleCommandCenterInput(inp.value || "");
  setTimeout(() => inp.focus(), 60);
  if (typeof lucide !== "undefined") lucide.createIcons();
}

function closeCommandCenter() {
  document.getElementById("command-center-modal")?.classList.add("hidden");
}

function fillCommandCenterPreset(preset) {
  const inp = document.getElementById("cc-command-input");
  if (!inp) return;
  inp.value = preset;
  inp.focus();
  handleCommandCenterInput(preset);
}

function handleCommandCenterInput(raw) {
  handleOmnibarLivePreview(raw);
  const desktopTokens = document.getElementById("omnibar-preview-tokens");
  const ccWrap = document.getElementById("cc-preview-wrap");
  const ccTokens = document.getElementById("cc-preview-tokens");
  const liveBox = document.getElementById("cc-live-results");

  const q = (raw || "").trim();
  if (ccWrap && ccTokens && desktopTokens) {
    if (q) {
      ccTokens.innerHTML = desktopTokens.innerHTML;
      ccWrap.classList.remove("hidden");
    } else {
      ccWrap.classList.add("hidden");
    }
  }

  if (!liveBox) return;
  if (!q) {
    liveBox.innerHTML = "";
    return;
  }

  const normQ = q.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
  const norm = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");

  const matchedMerchants = (state?.merchants || []).filter(m =>
    norm(m.name).includes(normQ) || norm(m.brand_name).includes(normQ) || norm(m.alias).includes(normQ) || norm(m.tax_code).includes(normQ)
  ).slice(0, 4);

  const matchedObs = (typeof onboardingList !== "undefined" ? onboardingList : []).filter(o =>
    !o.graduated && (norm(o.merchant_name).includes(normQ) || norm(o.brand_name).includes(normQ) || norm(o.tax_code).includes(normQ))
  ).slice(0, 3);

  const matchedTasks = (state?.tasks || []).filter(t =>
    t.stage !== "STAGE_DONE" && norm(t.title).includes(normQ)
  ).slice(0, 3);

  const matchedApps = (typeof getAllCompanyPortalApps === "function" ? getAllCompanyPortalApps() : []).filter(a =>
    norm(a.name).includes(normQ) || norm(a.desc).includes(normQ) || norm(a.keywords).includes(normQ)
  ).slice(0, 4);

  const matchedPaths = (typeof getAllLocalPaths === "function" ? getAllLocalPaths() : []).filter(p =>
    norm(p.name).includes(normQ) || norm(p.path).includes(normQ) || norm(p.note).includes(normQ) || norm(p.keywords).includes(normQ)
  ).slice(0, 4);

  const items = [];
  const detectedMst = typeof isTaxCodeLikeInput === "function" ? isTaxCodeLikeInput(q) : "";
  if (detectedMst) {
    items.push(`
      <div id="cc-mst-lookup-slot">
        <button type="button" onclick="runOmnibarTaxLookup('${detectedMst}', 'cc')" class="w-full p-2.5 rounded-xl bg-teal-50 hover:bg-teal-100/80 border border-teal-300 flex items-center justify-between gap-2 text-left transition">
          <div class="min-w-0">
            <div class="font-extrabold text-teal-900 truncate">Tra cứu MST "${detectedMst}" (Tổng cục Thuế)</div>
            <div class="text-[11px] text-teal-700 truncate">Lấy tên pháp nhân, trạng thái hoạt động &amp; địa chỉ trụ sở</div>
          </div>
          <span class="px-2 py-0.5 rounded-md bg-white border border-teal-200 text-[10px] font-extrabold text-teal-800 shrink-0">Enter ↵</span>
        </button>
      </div>
    `);
  }
  matchedPaths.forEach(p => {
    const encPath = encodeURIComponent(p.path);
    const encPass = p.password ? encodeURIComponent(p.password) : "";
    items.push(`
      <div class="w-full p-2.5 rounded-xl bg-slate-50 hover:bg-teal-50/70 border border-slate-200/80 flex items-center justify-between gap-2 text-left transition">
        <div class="min-w-0 flex-1">
          <div class="font-bold text-slate-900 truncate">📁 ${p.name}</div>
          <div class="text-[11px] font-mono text-slate-500 truncate">${p.path}</div>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          ${encPass ? `<button type="button" onclick="copyLocalPathPassword('${encPass}')" class="px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-bold">Pass</button>` : ""}
          <button type="button" onclick="copyLocalPathValue('${encPath}', '${p.name.replace(/'/g, "")}'); closeCommandCenter();" class="px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-[10px] font-bold">Copy Path</button>
        </div>
      </div>
    `);
  });
  matchedApps.forEach(a => {
    items.push(`
      <a href="${a.url}" target="_blank" rel="noopener" onclick="closeCommandCenter()" class="w-full p-2.5 rounded-xl bg-slate-50 hover:bg-teal-50 border border-slate-200/80 flex items-center justify-between gap-2 text-left transition">
        <div class="min-w-0">
          <div class="font-bold text-slate-900 truncate">${a.name}</div>
          <div class="text-[11px] text-slate-500 truncate">${a.desc || a.group}</div>
        </div>
        <span class="text-[11px] font-bold text-teal-700 shrink-0">Mở web ↗</span>
      </a>
    `);
  });
  matchedMerchants.forEach(m => {
    items.push(`
      <button type="button" onclick="selectMerchant('${m.id}'); navigateTo('PROJECTS'); closeCommandCenter();" class="w-full p-2.5 rounded-xl bg-slate-50 hover:bg-teal-50 border border-slate-200/80 flex items-center justify-between gap-2 text-left transition">
        <div class="min-w-0">
          <div class="font-bold text-slate-900 truncate">🏢 ${m.name}</div>
          <div class="text-[11px] text-slate-500 truncate">${m.brand_name || m.alias || 'Chuỗi Đối Tác'}</div>
        </div>
        <span class="text-[11px] font-bold text-teal-700 shrink-0">Mở →</span>
      </button>
    `);
  });
  matchedObs.forEach(o => {
    items.push(`
      <button type="button" onclick="selectOnboardingMerchant('${o.id}'); navigateTo('ONBOARDING'); closeCommandCenter();" class="w-full p-2.5 rounded-xl bg-blue-50/60 hover:bg-blue-100/70 border border-blue-200/80 flex items-center justify-between gap-2 text-left transition">
        <div class="min-w-0">
          <div class="font-bold text-slate-900 truncate">🚀 ${o.merchant_name}</div>
          <div class="text-[11px] text-blue-700 truncate">Onboarding • ${o.channel}</div>
        </div>
        <span class="text-[11px] font-bold text-blue-700 shrink-0">Mở →</span>
      </button>
    `);
  });
  matchedTasks.forEach(t => {
    items.push(`
      <button type="button" onclick="navigateTo('TASKS'); closeCommandCenter();" class="w-full p-2.5 rounded-xl bg-amber-50/60 hover:bg-amber-100/70 border border-amber-200/80 flex items-center justify-between gap-2 text-left transition">
        <div class="min-w-0">
          <div class="font-bold text-slate-900 truncate">📋 ${t.title}</div>
          <div class="text-[11px] text-amber-800 truncate">Hạn: ${t.due_date || 'Chưa đặt'} • ${t.priority}</div>
        </div>
        <span class="text-[11px] font-bold text-amber-800 shrink-0">Xem →</span>
      </button>
    `);
  });

  liveBox.innerHTML = items.length > 0
    ? `<div class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Kết quả khớp nhanh (${items.length})</div>` + items.join("")
    : "";
}

function submitCommandCenter(e) {
  e.preventDefault();
  const ccInp = document.getElementById("cc-command-input");
  const desktopInp = document.getElementById("nlp-command-input");
  const cmd = (ccInp?.value || "").trim();
  if (!cmd) return;
  const detectedMst = typeof isTaxCodeLikeInput === "function" ? isTaxCodeLikeInput(cmd) : "";
  if (detectedMst) {
    runOmnibarTaxLookup(detectedMst, "cc");
    return;
  }
  if (desktopInp) desktopInp.value = cmd;
  ccInp.value = "";
  closeCommandCenter();
  handleCommandSubmit(e);
}

async function runOmnibarTaxLookup(rawMst, target) {
  const isCc = target === "cc";
  const box = isCc ? document.getElementById("command-center-modal") : document.getElementById("omnibar-preview");
  if (box) box.classList.remove("hidden");

  let slot = document.getElementById(isCc ? "cc-mst-lookup-slot" : "desktop-mst-lookup-slot");
  if (!slot) {
    const fallback = document.getElementById(isCc ? "cc-live-results" : "omnibar-preview-suggestions");
    if (!fallback) return;
    slot = document.createElement("div");
    slot.id = isCc ? "cc-mst-lookup-slot" : "desktop-mst-lookup-slot";
    fallback.prepend(slot);
  }

  const safeMst = String(rawMst || "").replace(/[<>"'&]/g, "");
  slot.innerHTML = `
    <div class="p-3 rounded-xl bg-teal-50/70 border border-teal-200 text-xs font-semibold text-teal-800 flex items-center gap-2">
      <span class="w-2 h-2 rounded-full bg-teal-500 animate-pulse shrink-0"></span>
      <span>Đang tra cứu MST <span class="font-mono font-bold">${safeMst}</span> (Tổng cục Thuế)...</span>
    </div>
  `;

  try {
    if (typeof lookupBusinessByTaxCode !== "function") {
      throw new Error("Module tra cứu MST chưa sẵn sàng.");
    }
    const res = await lookupBusinessByTaxCode(rawMst);
    slot.innerHTML = typeof renderOmnibarTaxResultCard === "function"
      ? renderOmnibarTaxResultCard(res)
      : "";
  } catch (err) {
    const msg = String((err && err.message) || "Không thể tra cứu MST lúc này.").replace(/[<>"'&]/g, "");
    slot.innerHTML = `
      <div class="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center justify-between gap-2">
        <span class="font-semibold">${msg}</span>
        <button type="button" onclick="runOmnibarTaxLookup('${safeMst}', '${isCc ? "cc" : "desktop"}')" class="px-2.5 py-1 rounded-lg bg-white hover:bg-rose-100 border border-rose-200 text-rose-700 text-[11px] font-bold shrink-0">Thử lại</button>
      </div>
    `;
  }
}

function selectOmnibarPartner(merchantId) {
  const m = (state?.merchants || []).find(item => item.id === merchantId);
  const inp = document.getElementById("nlp-command-input");
  if (!m || !inp) return;
  const label = m.brand_name || m.name;
  const norm = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").trim();
  const hay = norm(`${m.brand_name || ""} ${m.name || ""} ${(m.alias || "").replace("@", "")}`);
  const tokens = inp.value.trim().split(/\s+/);
  // Nếu từ cuối đang là từ gõ dở của đối tác (VD: "TDP", "Việt") thì thay bằng tên đầy đủ
  if (tokens.length > 1 && hay.includes(norm(tokens[tokens.length - 1]))) {
    tokens[tokens.length - 1] = label;
    inp.value = tokens.join(" ") + " ";
  } else if (!norm(inp.value).includes(norm(label))) {
    inp.value = inp.value.trim() + " " + label + " ";
  }
  inp.focus();
  handleOmnibarLivePreview(inp.value);
}

function completeTaskFromOmnibar(taskId) {
  const t = (state?.tasks || []).find(item => item.id === taskId);
  if (!t || typeof toggleTaskDone !== "function") return;
  toggleTaskDone(t.id);
  const inp = document.getElementById("nlp-command-input");
  if (inp) inp.value = "";
  hideOmnibarPreview();
  showToast(`✓ Đã hoàn thành nhiệm vụ: "${t.title}"`);
}

function appendOmnibarText(snippet) {
  const inp = document.getElementById("nlp-command-input");
  if (!inp) return;
  inp.value = (inp.value.trim() ? inp.value.trim() + " " : "") + snippet;
  inp.focus();
  handleOmnibarLivePreview(inp.value);
}

// Live Token Preview khi người dùng đang gõ trên Omnibar (Mục 2.3 SRS)
function handleOmnibarLivePreview(raw) {
  const box = document.getElementById("omnibar-preview");
  const tokensEl = document.getElementById("omnibar-preview-tokens");
  const suggEl = document.getElementById("omnibar-preview-suggestions");
  if (!box || !tokensEl) return;

  const val = (raw || "").trim();
  const norm = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");

  if (!val) {
    tokensEl.innerHTML = `<span class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Lệnh nhanh:</span>`;
    if (suggEl) {
      suggEl.innerHTML = `
        <div class="flex flex-wrap gap-1.5 pt-0.5">
          <button type="button" onclick="setNlpCommand('xong task ')" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-800 text-[11px] font-bold transition">✓ Xong task...</button>
          <button type="button" onclick="setNlpCommand('Tạo task ')" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-800 text-[11px] font-bold transition">+ Tạo task...</button>
          <button type="button" onclick="setNlpCommand('xong B')" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-800 text-[11px] font-bold transition">⚡ Xong bước...</button>
          <button type="button" onclick="setNlpCommand('GO LIVE ')" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-800 text-[11px] font-bold transition">🚀 Go Live...</button>
          <button type="button" onclick="setNlpCommand('Họp với  lúc 14h')" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-800 text-[11px] font-bold transition">📅 Đặt lịch họp...</button>
        </div>
      `;
    }
    box.classList.remove("hidden");
    return;
  }

  const lower = val.toLowerCase();
  const chips = [];
  let suggHtml = "";

  // -1. CHẾ ĐỘ ĐA TÁC VỤ (; tách nhóm đối tác, , tách việc cùng đối tác & kế thừa ngữ cảnh)
  if (val.includes(";") || val.includes(",")) {
    const batchSteps = parseOmnibarBatchCommands(val);
    if (batchSteps.length > 1) {
      chips.push(`<span class="px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 font-bold">⚡ Chuỗi ${batchSteps.length} tác vụ liên hoàn</span>`);
      suggHtml = `<div class="text-[10px] font-bold text-slate-400 uppercase tracking-wider pt-1">Xem trước chuỗi lệnh (Enter để chạy tất cả):</div>` +
        batchSteps.map((st, idx) => {
          const stLower = st.cmd.toLowerCase();
          let iconLabel = "📋 Tạo task";
          if (/^(xong|hoàn thành|done)\s+(task|việc|nhiệm vụ|todo)\b/i.test(stLower)) iconLabel = "✓ Xong task";
          else if ((stLower.startsWith("họp") || stLower.includes("lịch họp")) && !stLower.includes("tạo task")) iconLabel = "📅 Đặt lịch họp";
          else if (/^(go\s*-?\s*live|golive|bàn giao)\b/i.test(stLower)) iconLabel = "🚀 Go Live";
          const mBadge = st.merchant ? `<span class="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-bold">🏢 ${st.merchant.brand_name || st.merchant.name}</span>` : "";
          const dBadge = st.dueInfo ? `<span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold">📆 ${st.dueInfo.label}</span>` : "";
          return `
            <div class="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200/80 flex flex-wrap items-center justify-between gap-1.5 text-xs">
              <div class="flex items-center gap-1.5 min-w-0">
                <span class="font-extrabold text-teal-700 shrink-0">${idx + 1}. ${iconLabel}</span>
                <span class="text-slate-800 font-medium truncate">${st.cmd}</span>
              </div>
              <div class="flex items-center gap-1 text-[10px] shrink-0">${mBadge}${dBadge}</div>
            </div>
          `;
        }).join("");
      tokensEl.innerHTML = chips.join("");
      if (suggEl) suggEl.innerHTML = suggHtml;
      box.classList.remove("hidden");
      return;
    }
  }

  // -0.6. Tra cứu MST nhanh từ Omnibar (10-13 chữ số, có thể có dấu '-')
  const detectedMst = typeof isTaxCodeLikeInput === "function" ? isTaxCodeLikeInput(val) : "";
  if (detectedMst) {
    chips.push(`<span class="px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 font-bold">Tra cứu MST (Tổng cục Thuế)</span>`);
    chips.push(`<span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-mono font-bold">${detectedMst}</span>`);
    const localMerchants = (state?.merchants || []).filter(m => norm(m.tax_code).includes(norm(detectedMst))).slice(0, 2);
    const localHtml = localMerchants.map(m => `
      <button type="button" onclick="selectMerchant('${m.id}'); navigateTo('PROJECTS'); hideOmnibarPreview();" class="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-teal-50 border border-slate-200/80 flex items-center justify-between text-left text-xs transition">
        <span class="font-bold text-slate-800 truncate">🏢 ${m.name}</span>
        <span class="text-[10px] font-bold text-teal-700 shrink-0">Đã có trên Portal →</span>
      </button>
    `).join("");
    suggHtml = `
      <div id="desktop-mst-lookup-slot">
        <button type="button" onclick="runOmnibarTaxLookup('${detectedMst}', 'desktop')" class="w-full p-2.5 rounded-xl bg-teal-50 hover:bg-teal-100/80 border border-teal-300 flex items-center justify-between gap-2 text-left transition">
          <div class="min-w-0">
            <div class="text-xs font-extrabold text-teal-900 truncate">Tra cứu MST "${detectedMst}" (Tổng cục Thuế)</div>
            <div class="text-[11px] text-teal-700 truncate">Lấy tên pháp nhân, trạng thái hoạt động &amp; địa chỉ trụ sở</div>
          </div>
          <span class="px-2 py-0.5 rounded-md bg-white border border-teal-200 text-[10px] font-extrabold text-teal-800 shrink-0">Enter ↵</span>
        </button>
      </div>
      ${localHtml}
    `;
    tokensEl.innerHTML = chips.join("");
    if (suggEl) suggEl.innerHTML = suggHtml;
    box.classList.remove("hidden");
    return;
  }

  // -0.5. Tra cứu MCC nhanh từ Omnibar: "mcc <từ khóa>" hoặc "tra cứu mcc <từ khóa>"
  if (/^(tra\s*cứu\s*mcc|mcc)\b/i.test(lower)) {
    const qMcc = val.replace(/^(tra\s*cứu\s*mcc|mcc)\s*/i, "").trim();
    chips.push(`<span class="px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 font-bold">Tra cứu MCC Online STB</span>`);
    if (qMcc) chips.push(`<span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-bold">${qMcc}</span>`);
    if (typeof searchStbMccGroups === "function") {
      const groups = searchStbMccGroups(qMcc, "ALL").slice(0, 3);
      if (groups.length > 0) {
        suggHtml = `<div class="text-[10px] font-bold text-slate-400 uppercase tracking-wider pt-1">Khớp nhanh MCC (Enter để mở bảng tra cứu):</div>` +
          groups.map(g => `<button type="button" onclick="quickSearchMccKeyword('${g.code}'); navigateTo('MCC'); hideOmnibarPreview();" class="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-teal-50 border border-slate-200/80 flex items-center justify-between text-left text-xs transition"><span class="font-bold text-slate-800 truncate"><code class="font-mono text-teal-700 mr-1.5">${g.code}</code>${g.mccName || "Mã MCC STB"}</span><span class="text-[10px] font-bold text-slate-500 shrink-0">${g.items.length} đối tác</span></button>`).join("");
      }
    }
    tokensEl.innerHTML = chips.join("");
    if (suggEl) suggEl.innerHTML = suggHtml;
    box.classList.remove("hidden");
    return;
  }

  // -0.4. Tạm dừng / Tiếp tục SLA Onboarding: "tạm dừng sla <tên chuỗi>" / "tiếp tục sla <tên chuỗi>"
  if (/^(tạm\s*dừng\s*sla|pause\s*sla|tiếp\s*tục\s*sla|resume\s*sla)\b/i.test(lower)) {
    const isResume = /^(tiếp\s*tục\s*sla|resume\s*sla)\b/i.test(lower);
    chips.push(`<span class="px-2 py-0.5 rounded-md ${isResume ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-amber-50 text-amber-800 border-amber-200'} border font-bold">${isResume ? '▶ Tiếp tục đồng hồ SLA' : '⏸ Tạm dừng đồng hồ SLA'}</span>`);
    tokensEl.innerHTML = chips.join("");
    if (suggEl) suggEl.innerHTML = "";
    box.classList.remove("hidden");
    return;
  }

  // 0. Lệnh GO LIVE nhanh: "go live [Tên thương hiệu / Tên đối tác]"
  if (/^(go\s*-?\s*live|golive|bàn giao)\b/i.test(lower)) {
    const qName = val.replace(/^(go\s*-?\s*live|golive|bàn giao)\s*/i, "").trim();
    const matchedOb = findOnboardingByBrandOrName(qName);
    chips.push(`<span class="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-bold">🚀 Hoàn tất toàn bộ bước & Chuyển sang Chuỗi Đối Tác</span>`);
    if (matchedOb) {
      chips.push(`<span class="px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 font-bold">🏢 ${matchedOb.brand_name || matchedOb.merchant_name}</span>`);
    } else if (qName) {
      chips.push(`<span class="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 font-bold">Tìm đối tác: ${qName}</span>`);
    }
    const obs = (typeof onboardingList !== "undefined" ? onboardingList : [])
      .filter(o => !o.graduated && (!qName || norm(o.brand_name || o.merchant_name).includes(norm(qName)) || norm(o.merchant_name).includes(norm(qName))))
      .slice(0, 5);
    if (obs.length > 0) {
      suggHtml = `<div class="text-[10px] font-bold text-slate-400 uppercase tracking-wider pt-1">Chọn chuỗi để Go Live:</div>` +
        obs.map(o => {
          const label = o.brand_name || o.merchant_name;
          return `<button type="button" onclick="setNlpCommand('GO LIVE ${label.replace(/'/g, "\\'")}')" class="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-teal-50 border border-slate-200/80 flex items-center justify-between text-left text-xs transition"><span class="font-bold text-slate-800 truncate">${label}</span><span class="text-[10px] font-bold text-teal-700 shrink-0">${o.channel} • Chọn →</span></button>`;
        }).join("");
    }
  }
  // 1. Tạo quy trình mới
  else if (lower.includes("triển khai mới") || lower.includes("onboard mới") || lower.includes("onboarding mới")) {
    const parsedOb = parseNewOnboardingOmnibarCommand(val);
    chips.push(`<span class="px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 font-bold">🚀 Khởi tạo quy trình mới</span>`);
    if (parsedOb.merchantName && parsedOb.merchantName !== "Đối Tác Mới") {
      chips.push(`<span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-bold">🏢 Pháp nhân: ${parsedOb.merchantName}</span>`);
    }
    if (parsedOb.brandName && parsedOb.brandName !== parsedOb.merchantName) {
      chips.push(`<span class="px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 font-bold">🏷️ Thương hiệu: ${parsedOb.brandName}</span>`);
    }
    const chLabel = (typeof SOP_CHANNELS !== "undefined" && SOP_CHANNELS[parsedOb.channelKey]) ? SOP_CHANNELS[parsedOb.channelKey].label : parsedOb.channelKey;
    chips.push(`<span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold">Kênh: ${chLabel}</span>`);
  }
  // 2. Đặt lịch họp / cuộc hẹn
  else if (isOmnibarMeetingCommand(val)) {
    const parsedMeet = parseOmnibarMeetingCommand(val);
    chips.push(`<span class="px-2 py-0.5 rounded-md bg-teal-100 text-teal-800 font-bold">📅 Tạo lịch hẹn / họp</span>`);
    chips.push(`<span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-bold">📝 ${parsedMeet.title}</span>`);
    chips.push(`<span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold">📆 ${parsedMeet.dateLabel} (${parsedMeet.dateIso})</span>`);
    if (parsedMeet.time && parsedMeet.time !== "Trong ngày") {
      chips.push(`<span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold">🕒 ${parsedMeet.time}</span>`);
    }
    if (parsedMeet.partner) {
      chips.push(`<span class="px-2 py-0.5 rounded-md bg-purple-100 text-purple-800 font-bold">🏢 ${parsedMeet.partner}</span>`);
    }
  }
  // 2.5 Hoàn thành nhanh Task: "xong task [tên]" / "xong việc [tên]" -> Hiện danh sách task chưa xong để chọn ngay!
  else if (/^(xong|hoàn thành|done)\s+(task|việc|nhiệm vụ|todo)\b/i.test(lower)) {
    const qTitle = val.replace(/^(xong|hoàn thành|done)\s+(task|việc|nhiệm vụ|todo)\s*/i, "").trim();
    const openTasks = (state?.tasks || []).filter(t => t.stage !== "STAGE_DONE" && (!qTitle || norm(t.title).includes(norm(qTitle))));
    chips.push(`<span class="px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 font-bold">✓ Hoàn thành Nhiệm vụ</span>`);
    if (openTasks.length > 0) {
      suggHtml = `<div class="text-[10px] font-bold text-slate-400 uppercase tracking-wider pt-1">Chọn việc chưa xong để chốt ngay (${openTasks.length}):</div>` +
        openTasks.slice(0, 6).map(t => `
          <button type="button" onclick="completeTaskFromOmnibar('${t.id}')" class="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-teal-50 border border-slate-200/80 flex items-center justify-between gap-2 text-left text-xs transition">
            <div class="min-w-0">
              <div class="font-bold text-slate-800 truncate">${t.title}</div>
              <div class="text-[10px] text-slate-500">Hạn: ${t.due_date || 'Chưa đặt'} • ${t.priority || 'TRUNG BÌNH'}</div>
            </div>
            <span class="px-2 py-0.5 rounded bg-teal-600 text-white text-[10px] font-bold shrink-0">✓ Xong</span>
          </button>
        `).join("");
    } else {
      suggHtml = `<div class="text-xs text-slate-400 py-2">Không có đầu việc đang mở${qTitle ? ` khớp với "${qTitle}"` : ""}.</div>`;
    }
  }
  // 3. Tick bước Onboarding (Context-Aware + Attio NLP Aliases) -> Hiện các Onboarding đang chạy để chọn nhanh
  else if (/\b(xong|hoàn thành|done|đã duyệt|duyệt|tới)\b/i.test(lower) || /\bb\d{1,2}\b/i.test(lower) || /\bbước\s*\d{1,2}\b/i.test(lower) || (typeof resolveAttioCommandTarget === "function" && resolveAttioCommandTarget(val).targetStepNo !== null)) {
    chips.push(`<span class="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-bold">✓ Cập nhật tiến độ (Attio)</span>`);
    const resolved = typeof resolveAttioCommandTarget === "function" ? resolveAttioCommandTarget(val) : null;
    const targetOb = resolved?.targetOb;
    if (targetOb) {
      chips.push(`<span class="px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 font-bold">🏢 ${targetOb.merchant_name}</span>`);
      if (resolved.targetStepNo) {
        const st = targetOb.tasks.find(t => t.step_no === resolved.targetStepNo);
        if (st) chips.push(`<span class="px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 font-semibold">B${st.step_no}: ${st.title}</span>`);
      }
    }
    const activeObs = (typeof onboardingList !== "undefined" ? onboardingList : []).filter(o => !o.graduated).slice(0, 4);
    if (activeObs.length > 0 && !resolved?.targetOb) {
      suggHtml = `<div class="text-[10px] font-bold text-slate-400 uppercase tracking-wider pt-1">Chọn chuỗi Onboarding:</div>` +
        activeObs.map(o => {
          const nextStep = (o.tasks || []).find(t => !t.done);
          const brand = o.brand_name || o.merchant_name;
          const cmdText = nextStep ? `xong B${nextStep.step_no} ${brand}` : `xong B1 ${brand}`;
          return `<button type="button" onclick="setNlpCommand('${cmdText.replace(/'/g, "\\'")}')" class="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-teal-50 border border-slate-200/80 flex items-center justify-between gap-2 text-left text-xs transition"><span class="font-bold text-slate-800 truncate">${brand}</span><span class="text-[10px] text-teal-700 font-semibold shrink-0">${nextStep ? `B${nextStep.step_no}: ${nextStep.title.slice(0, 26)}...` : 'Sẵn sàng Go-Live'}</span></button>`;
        }).join("");
    }
  }
  // 4. Tạo Task / Thêm việc -> Hiện chip chọn nhanh hạn chót & đối tác gợi ý
  else if (/^(tạo\s*task|thêm\s*việc|tạo\s*việc|todo|nhiệm\s*vụ)\b/i.test(lower) || lower.includes("tạo task") || lower.includes("thêm việc")) {
    const dueInfo = parseOmnibarDueDate(val);
    const matchedMerchants = findMatchingMerchantsFromOmnibarText(val);
    const primaryMerchant = matchedMerchants[0] || null;
    chips.push(`<span class="px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 font-bold">📋 Tạo đầu việc mới</span>`);
    if (primaryMerchant) chips.push(`<span class="px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 font-bold">🏢 ${primaryMerchant.brand_name || primaryMerchant.name}</span>`);
    chips.push(`<span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold">📆 Hạn: ${dueInfo.label}</span>`);
    if (lower.includes("khẩn")) chips.push(`<span class="px-2 py-0.5 rounded-md bg-rose-100 text-rose-700 font-bold">Khẩn cấp</span>`);
    else if (lower.includes("cao") || lower.includes("gấp")) chips.push(`<span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold">Ưu tiên Cao</span>`);

    const partnerChips = (matchedMerchants.length > 0 ? matchedMerchants : (state?.merchants || [])).slice(0, 5)
      .map(m => `<button type="button" onclick="selectOmnibarPartner('${m.id}')" class="px-2 py-0.5 rounded bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200/70 font-bold transition">🏢 ${m.brand_name || m.name}</button>`)
      .join("");

    suggHtml = `
      <div class="space-y-1.5 pt-1 text-[10px]">
        ${partnerChips ? `<div class="flex flex-wrap items-center gap-1"><span class="text-slate-400 font-bold">Đối tác:</span>${partnerChips}</div>` : ""}
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="text-slate-400 font-bold">Hạn nhanh:</span>
          <button type="button" onclick="appendOmnibarText('hôm nay')" class="px-2 py-0.5 rounded bg-slate-100 hover:bg-teal-50 text-slate-700 font-bold transition">+ Hôm nay</button>
          <button type="button" onclick="appendOmnibarText('ngày mai')" class="px-2 py-0.5 rounded bg-slate-100 hover:bg-teal-50 text-slate-700 font-bold transition">+ Ngày mai</button>
          <button type="button" onclick="appendOmnibarText('tuần này')" class="px-2 py-0.5 rounded bg-slate-100 hover:bg-teal-50 text-slate-700 font-bold transition">+ Tuần này</button>
          <button type="button" onclick="appendOmnibarText('khẩn cấp')" class="px-2 py-0.5 rounded bg-slate-100 hover:bg-rose-50 text-rose-700 font-bold transition">+ Khẩn cấp</button>
        </div>
      </div>
    `;
  }
  // Mặc định: gợi ý thao tác nhanh + tìm kiếm đối tác, việc, hệ thống công ty
  else {
    chips.push(`<span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-medium">💡 Gợi ý: <strong>Tạo task [tên] ngày mai</strong> • <strong>xong task</strong> • <strong>xong B3</strong></span>`);
    const qNorm = norm(val);
    const matchedPartners = (state?.merchants || []).filter(m => norm(m.brand_name).includes(qNorm) || norm(m.name).includes(qNorm) || norm(m.alias).includes(qNorm) || norm(m.tax_code).includes(qNorm)).slice(0, 4);
    const matchedTasks = (state?.tasks || []).filter(t => t.stage !== "STAGE_DONE" && norm(t.title).includes(qNorm)).slice(0, 3);
    const matchedApps = (typeof getAllCompanyPortalApps === "function" ? getAllCompanyPortalApps() : []).filter(a => norm(a.name).includes(qNorm) || norm(a.desc).includes(qNorm) || norm(a.keywords).includes(qNorm)).slice(0, 3);
    const mccQuery = val.replace(/^mcc\s*/i, "").trim();
    const matchedMcc = (typeof searchStbMccGroups === "function" && (lower.startsWith("mcc") || /^\d{4}$/.test(qNorm)))
      ? searchStbMccGroups(mccQuery, "ALL").slice(0, 4)
      : [];
    const matchedToolRows = [];
    if (typeof switchFileToolTab === "function") {
      if (qNorm.includes("pdf") || qNorm.includes("nen")) {
        matchedToolRows.push(`<button type="button" onclick="navigateTo('FILE_TOOLS'); switchFileToolTab('PDF'); hideOmnibarPreview();" class="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-teal-50 border border-slate-200/80 flex items-center justify-between text-left text-xs transition"><span class="font-bold text-slate-800 truncate">📄 Nén File PDF (Hợp đồng / Scan)</span><span class="text-[10px] font-bold text-teal-700 shrink-0">Mở công cụ →</span></button>`);
      }
      if (qNorm.includes("anh") || qNorm.includes("nen") || qNorm.includes("img")) {
        matchedToolRows.push(`<button type="button" onclick="navigateTo('FILE_TOOLS'); switchFileToolTab('IMAGE'); hideOmnibarPreview();" class="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-teal-50 border border-slate-200/80 flex items-center justify-between text-left text-xs transition"><span class="font-bold text-slate-800 truncate">🖼️ Nén Ảnh Hàng Loạt (JPG / PNG / WebP)</span><span class="text-[10px] font-bold text-teal-700 shrink-0">Mở công cụ →</span></button>`);
      }
      if (qNorm.includes("vector") || qNorm.includes("logo") || qNorm === "ai" || qNorm.includes(".ai") || qNorm.includes("svg")) {
        matchedToolRows.push(`<button type="button" onclick="navigateTo('FILE_TOOLS'); switchFileToolTab('VECTOR'); hideOmnibarPreview();" class="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-teal-50 border border-slate-200/80 flex items-center justify-between text-left text-xs transition"><span class="font-bold text-slate-800 truncate">✨ Vector Hóa Logo (PNG/JPG → .AI / .SVG)</span><span class="text-[10px] font-bold text-teal-700 shrink-0">Mở công cụ →</span></button>`);
      }
    }
    const rows = [
      ...matchedToolRows,
      ...matchedMcc.map(g => `<button type="button" onclick="navigateTo('MCC'); quickSearchMccKeyword('${mccQuery.replace(/'/g, "\\'")}'); hideOmnibarPreview();" class="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-teal-50 border border-slate-200/80 flex items-center justify-between text-left text-xs transition"><span class="font-bold text-slate-800 truncate"><span class="font-mono text-teal-700">${g.code}</span> • ${g.mccName || 'MCC STB'} (${g.items.length} đối tác)</span><span class="text-[10px] font-bold text-teal-700 shrink-0">Mở MCC →</span></button>`),
      ...matchedPartners.map(m => `<button type="button" onclick="selectMerchant('${m.id}'); navigateTo('PROJECTS'); hideOmnibarPreview();" class="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-teal-50 border border-slate-200/80 flex items-center justify-between text-left text-xs transition"><span class="font-bold text-slate-800 truncate">🏢 ${m.brand_name || m.name} <span class="font-normal text-slate-500">• ${m.name}</span></span><span class="text-[10px] font-bold text-teal-700 shrink-0">Mở chuỗi →</span></button>`),
      ...matchedTasks.map(t => `<button type="button" onclick="completeTaskFromOmnibar('${t.id}')" class="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-teal-50 border border-slate-200/80 flex items-center justify-between text-left text-xs transition"><span class="font-bold text-slate-800 truncate">${t.title}</span><span class="text-[10px] font-bold text-teal-700 shrink-0">✓ Xong</span></button>`),
      ...matchedApps.map(a => `<a href="${a.url}" target="_blank" rel="noopener" onclick="hideOmnibarPreview()" class="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-teal-50 border border-slate-200/80 flex items-center justify-between text-left text-xs transition"><span class="font-bold text-slate-800 truncate">${a.name} <span class="font-normal text-slate-500">• ${a.desc}</span></span><span class="text-[10px] font-bold text-teal-700 shrink-0">Mở ↗</span></a>`)
    ];
    if (rows.length > 0) suggHtml = rows.join("");
  }

  // Luôn gợi ý Đường Dẫn Nội Bộ khớp từ khóa (kể cả khi trùng từ khóa bước SOP như "bm", "trả góp")
  const qNormPath = norm(val);
  if (qNormPath && typeof getAllLocalPaths === "function") {
    const matchedPaths = getAllLocalPaths().filter(p =>
      norm(p.name).includes(qNormPath) || norm(p.path).includes(qNormPath) || norm(p.note).includes(qNormPath) || norm(p.keywords).includes(qNormPath)
    ).slice(0, 4);
    if (matchedPaths.length > 0) {
      const pathRowsHtml = matchedPaths.map(p => {
        const encPath = encodeURIComponent(p.path);
        const encPass = p.password ? encodeURIComponent(p.password) : "";
        return `<div class="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-teal-50 border border-slate-200/80 flex items-center justify-between gap-2 text-left text-xs transition"><div class="min-w-0 flex-1"><div class="font-bold text-slate-800 truncate">📁 ${p.name}</div><div class="text-[10px] font-mono text-slate-500 truncate">${p.path}</div></div><div class="flex items-center gap-1 shrink-0">${encPass ? `<button type="button" onclick="copyLocalPathPassword('${encPass}')" class="px-2 py-1 rounded bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-bold">Pass</button>` : ""}<button type="button" onclick="copyLocalPathValue('${encPath}', '${p.name.replace(/'/g, "")}'); hideOmnibarPreview();" class="px-2 py-1 rounded bg-teal-600 hover:bg-teal-700 text-white text-[10px] font-bold">Copy Path</button></div></div>`;
      }).join("");
      suggHtml = pathRowsHtml + suggHtml;
    }
  }

  tokensEl.innerHTML = chips.join("");
  if (suggEl) suggEl.innerHTML = suggHtml;
  box.classList.remove("hidden");
}

async function handleCommandSubmit(e) {
  e.preventDefault();
  const input = document.getElementById("nlp-command-input");
  const rawCmd = input.value.trim();
  if (!rawCmd) {
    hideOmnibarPreview();
    return;
  }

  const detectedMst = typeof isTaxCodeLikeInput === "function" ? isTaxCodeLikeInput(rawCmd) : "";
  if (detectedMst) {
    handleOmnibarLivePreview(rawCmd);
    runOmnibarTaxLookup(detectedMst, "desktop");
    return;
  }

  hideOmnibarPreview();
  input.value = "";
  const batchSteps = parseOmnibarBatchCommands(rawCmd);
  if (batchSteps.length <= 1) {
    const single = batchSteps[0] || { cmd: rawCmd, merchant: null, project: null, dueInfo: null };
    await executeSingleOmnibarStep(single.cmd, single, false);
    return;
  }

  const summaries = [];
  for (const step of batchSteps) {
    const res = await executeSingleOmnibarStep(step.cmd, step, true);
    if (res) summaries.push(res);
  }
  showToast(`✓ Đã chạy ${batchSteps.length} tác vụ: ${summaries.join(" • ")}`);
}

async function executeSingleOmnibarStep(cmd, stepCtx, isBatch) {
  const lower = cmd.toLowerCase();

  // -0.5. LỆNH TRA CỨU MCC NHANH: "mcc <từ khóa>" / "tra cứu mcc <từ khóa>"
  if (/^(tra\s*cứu\s*mcc|mcc)\b/i.test(lower)) {
    const qMcc = cmd.replace(/^(tra\s*cứu\s*mcc|mcc)\s*/i, "").trim();
    if (typeof quickSearchMccKeyword === "function") quickSearchMccKeyword(qMcc);
    if (typeof navigateTo === "function" && !isBatch) navigateTo("MCC");
    return `MCC "${qMcc || "Tất cả"}"`;
  }

  // -0.4. LỆNH TẠM DỪNG / TIẾP TỤC SLA ONBOARDING
  if (/^(tạm\s*dừng\s*sla|pause\s*sla|tiếp\s*tục\s*sla|resume\s*sla)\b/i.test(lower)) {
    const isResume = /^(tiếp\s*tục\s*sla|resume\s*sla)\b/i.test(lower);
    const rest = cmd.replace(/^(tạm\s*dừng\s*sla|pause\s*sla|tiếp\s*tục\s*sla|resume\s*sla)\s*/i, "").trim();
    const targetOb = (typeof findOnboardingByBrandOrName === "function" ? findOnboardingByBrandOrName(rest) : null)
      || (typeof onboardingList !== "undefined" ? (onboardingList.find(o => o.id === activeOnboardingId) || onboardingList.find(o => !o.graduated)) : null);
    if (targetOb) {
      if (isResume) {
        targetOb.sla_paused_at = "";
        targetOb.sla_paused_reason = "";
        targetOb.sla_pause_owner = "";
      } else {
        targetOb.sla_paused_at = new Date().toISOString();
        targetOb.sla_pause_owner = "Đối tác";
        targetOb.sla_paused_reason = rest || "Chờ phản hồi từ đối tác";
      }
      if (typeof saveOnboardingStorage === "function") saveOnboardingStorage();
      if (typeof renderOnboardingView === "function") renderOnboardingView();
      if (!isBatch && typeof navigateTo === "function") navigateTo("ONBOARDING");
      if (!isBatch && typeof showToast === "function") {
        showToast(isResume ? `✓ Đã tiếp tục SLA cho ${targetOb.merchant_name}` : `⏸ Đã tạm dừng SLA cho ${targetOb.merchant_name}`);
      }
      return `${isResume ? "Tiếp tục" : "Tạm dừng"} SLA ${targetOb.merchant_name}`;
    }
  }

  // 0. LỆNH GO LIVE TỰ ĐỘNG: "go live [Tên thương hiệu / Tên đối tác]"
  if (/^(go\s*-?\s*live|golive|bàn giao)\b/i.test(lower)) {
    const qName = cmd.replace(/^(go\s*-?\s*live|golive|bàn giao)\s*/i, "").trim();
    executeAutoGoLiveByName(qName);
    return;
  }

  // 0-CUSTOM. KIỂM TRA LỆNH TẮT DO NGƯỜI DÙNG TỰ TẠO TRONG MỤC TỰ ĐỘNG HÓA
  if (typeof customAutomationRules !== "undefined" && Array.isArray(customAutomationRules)) {
    const matchedCmdRule = customAutomationRules.find(r =>
      r.enabled && r.trigger === "COMMAND" && r.keyword && lower.startsWith(r.keyword.toLowerCase().trim())
    );
    if (matchedCmdRule) {
      const argText = cmd.slice(matchedCmdRule.keyword.trim().length).trim();
      if (matchedCmdRule.action === "COMPLETE_AND_GRADUATE") {
        executeAutoGoLiveByName(argText);
      } else {
        executeSingleAutomationRule(matchedCmdRule, { title: argText || cmd, pic: "Bryan" }, true);
      }
      return;
    }
  }

  // 0A. TỰ ĐỘNG HÓA ONBOARDING SOP: "Triển khai mới [Pháp nhân] và [Thương hiệu] kênh [Kênh]"
  if (lower.includes("triển khai mới") || lower.includes("onboard mới") || lower.includes("onboarding mới")) {
    const { merchantName, brandName, channelKey } = parseNewOnboardingOmnibarCommand(cmd);

    const tasks = generateSopTasks(channelKey, 0);
    const newOb = {
      id: "ob-" + Date.now().toString().slice(-5),
      merchant_name: merchantName,
      brand_name: brandName,
      channel: channelKey,
      total_steps: tasks.length,
      tasks: tasks
    };

    onboardingList.unshift(newOb);
    activeOnboardingId = newOb.id;
    saveOnboardingStorage();
    if (!isBatch) {
      navigateTo("ONBOARDING");
      showToast(`✓ Đã tạo Onboarding "${brandName}" (${merchantName} • ${SOP_CHANNELS[channelKey].label})!`);
    }
    return `Onboarding ${brandName}`;
  }

  // 0B. TỰ ĐỘNG TICK XONG TỚI BƯỚC ONBOARDING (ATTIO CONTEXT & ROLLUP ENGINE)
  const attioPrecheck = typeof resolveAttioCommandTarget === "function" ? resolveAttioCommandTarget(cmd) : null;
  const hasOnboardingDoneCue = /\b(xong|hoàn thành|done|đã duyệt|duyệt|đã trình|đã gửi|đã làm|tới)\b/i.test(lower) || /\bb\d{1,2}\b/i.test(lower) || /\bbước\s*\d{1,2}\b/i.test(lower) || (attioPrecheck && attioPrecheck.targetStepNo !== null);
  if (hasOnboardingDoneCue && !lower.includes("tạo task") && !lower.includes("khẩn cấp") && !lower.includes("blocker") && !isOmnibarMeetingCommand(cmd)) {
    const resolved = attioPrecheck || { targetOb: null, targetStepNo: null };
    if (resolved.targetOb && resolved.targetStepNo) {
      const targetOb = resolved.targetOb;
      const targetStep = resolved.targetStepNo;
      const beforeSnap = {
        obId: targetOb.id,
        tasks: JSON.parse(JSON.stringify(targetOb.tasks)),
        project_start_date: targetOb.project_start_date || null,
        current_stage: targetOb.current_stage || "LEGAL_AND_CMS",
        progress_rate: targetOb.progress_rate || 0,
        completed_steps: targetOb.completed_steps || 0
      };
      const ev = typeof mutateAttioDeploymentStep === "function"
        ? mutateAttioDeploymentStep(targetOb, targetStep, cmd)
        : null;

      activeOnboardingId = targetOb.id;
      saveOnboardingStorage();
      updateAllKpis();
      navigateTo("ONBOARDING");

      const stepTitle = ev?.data?.updated_step?.title || `Bước ${targetStep}`;
      const msgText = `Đã hoàn tất B${targetStep} (${stepTitle}) cho ${targetOb.merchant_name}.`;
      if (typeof pushUndoAction === "function") {
        pushUndoAction({
          module: "DEPLOYMENT_STEP",
          action_type: "COMPLETE",
          entity_id: `${targetOb.id}_B${targetStep}`,
          display_label: `B${targetStep} (${stepTitle})`,
          context_label: targetOb.merchant_name,
          before: beforeSnap,
          after: { obId: targetOb.id, tasks: targetOb.tasks, project_start_date: targetOb.project_start_date, current_stage: targetOb.current_stage, progress_rate: targetOb.progress_rate, completed_steps: targetOb.completed_steps },
          toastMessage: msgText
        });
      } else {
        showToast(msgText);
      }
      if (typeof addNotificationLog === "function") {
        addNotificationLog(`[Attio Automation] ${msgText}`);
      }

      const is100 = targetOb.tasks.length > 0 && targetOb.tasks.every(item => item.status === "DONE");
      if (is100 && !targetOb.graduated) {
        setTimeout(() => openGraduateModal(targetOb.id), 450);
      }
      return;
    }
  }

  // 1. Chuyển nhanh workspace @merchant
  if (lower.startsWith("@")) {
    const tag = lower.split(" ")[0];
    const m = state.merchants.find(item => item.alias.toLowerCase() === tag);
    if (m) {
      selectMerchant(m.id);
      navigateTo("PROJECTS");
      showToast(`✓ Đã chuyển sang không gian đối tác ${m.name}`);
      return;
    }
  }

  // 2. Kích hoạt Blocker (Chỉ chạy khi KHÔNG phải lệnh Tạo task / Xong task)
  const isTaskCmd = /^(tạo\s*task|thêm\s*việc|tạo\s*việc|todo|nhiệm\s*vụ|xong|hoàn thành|done)\b/i.test(lower);
  if (!isTaskCmd && (lower.includes("khẩn cấp") || lower.includes("blocker") || lower.includes("lỗi ip"))) {
    const matched = findPartnerProjectFromOmnibarText(cmd);
    let matchedProj = matched.project || state.projects[0];

    if (matchedProj) {
      matchedProj.is_blocked = true;
      matchedProj.blocker_reason = cmd.replace(/@\w+/g, '').replace(/khẩn cấp/gi, '').trim() || "Vướng mắc tiến độ cam kết";
      matchedProj.blocker_owner = "Đội ngũ Đối tác";

      postDataToGoogleSheets({
        action: "UPDATE_BLOCKER",
        project_id: matchedProj.id,
        is_blocked: true,
        blocker_reason: matchedProj.blocker_reason,
        blocker_owner: matchedProj.blocker_owner
      });

      renderMerchantWorkspaceBody();
      updateAllKpis();
      showToast(`✓ Antigravity AI đã gắn cờ Blocker cho ${matchedProj.title}`);
      return;
    }
  }

  // 2B. Tạo Lịch Họp / Lịch Hẹn Nhanh Qua NLP (VD: "ngày mốt hẹn với Vietcombank lúc 2h")
  if (isOmnibarMeetingCommand(cmd)) {
    const parsedMeet = parseOmnibarMeetingCommand(cmd);
    const meetDate = parsedMeet.dateIso;
    const meetTime = parsedMeet.time;
    const matchedPartner = parsedMeet.partner;
    const meetTitle = parsedMeet.title;

    state.meetings.push({
      id: "mt-" + Date.now().toString().slice(-4),
      date: meetDate,
      time: meetTime,
      title: meetTitle,
      partner: matchedPartner,
      attendees: "Bryan" + (matchedPartner ? ", Đại diện " + matchedPartner : "")
    });
    saveStateStorage();

    // Cập nhật tháng & ngày đang chọn trên Lịch Calendar rồi chuyển sang xem ngay
    const dParts = meetDate.split("-");
    if (dParts.length === 3) {
      calYear = parseInt(dParts[0], 10);
      calMonth = parseInt(dParts[1], 10) - 1;
      selectedCalendarDate = meetDate;
    }

    renderDashboardMeetings();
    if (!isBatch) navigateTo("CALENDAR");
    const vnDate = `${dParts[2]}/${dParts[1]}/${dParts[0]}`;
    if (!isBatch) showToast(`✓ Đã thêm vào Lịch: "${meetTitle}" lúc ${meetTime} ngày ${vnDate}!`);
    return `Lịch "${meetTitle}" (${vnDate})`;
  }

  // 2.5 Hoàn thành nhanh Task: "xong task [tên]" / "xong việc [tên]"
  if (/^(xong|hoàn thành|done)\s+(task|việc|nhiệm vụ|todo)\b/i.test(lower)) {
    const qTitle = cmd.replace(/^(xong|hoàn thành|done)\s+(task|việc|nhiệm vụ|todo)\s*/i, "").trim();
    const matched = findMatchingOpenTask(qTitle);
    if (matched && typeof toggleTaskDone === "function") {
      toggleTaskDone(matched.id);
      if (!isBatch) showToast(`✓ Đã hoàn thành nhiệm vụ: "${matched.title}"`);
      return `Xong "${matched.title}"`;
    } else {
      if (!isBatch) showToast(`Không tìm thấy đầu việc đang mở khớp với "${qTitle}".`);
      return null;
    }
  }

  // 3. Tạo Task mới
  if (/^(tạo\s*task|thêm\s*việc|tạo\s*việc|todo|nhiệm\s*vụ)\b/i.test(lower) || lower.includes("tạo task") || lower.includes("thêm việc") || lower.includes("task") || lower.includes("họp")) {
    const matched = (stepCtx && stepCtx.merchant) ? { merchant: stepCtx.merchant, project: stepCtx.project } : findPartnerProjectFromOmnibarText(cmd);
    let matchedProj = matched.project || state.projects.find(p => p.merchant_id === activeMerchantId) || state.projects[0];

    let taskType = matched.merchant ? "COMMERCIAL" : "PERSONAL";
    if (lower.includes("kỹ thuật") || lower.includes("test") || lower.includes("ip") || lower.includes("webhook")) taskType = "TECH_DELIVERY";

    const dueInfo = (stepCtx && stepCtx.dueInfo) ? stepCtx.dueInfo : parseOmnibarDueDate(cmd);
    const ownerName = (document.getElementById("sidebar-user-name")?.textContent || "Bryan").trim();
    const cleanTitle = cmd
      .replace(/^(tạo\s*task|thêm\s*việc|tạo\s*việc|todo|nhiệm\s*vụ)\s*/i, "")
      .replace(/\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/g, "")
      .replace(/\b(hôm nay|ngày mai|tuần này|khẩn cấp|gấp|ngay lúc đó|cùng lúc đó|lúc đó)\b/gi, "")
      .replace(/\s+/g, " ")
      .trim() || cmd;

    const newTask = {
      id: "TASK-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
      type: taskType,
      project_id: matchedProj ? matchedProj.id : "",
      title: cleanTitle,
      owner: ownerName,
      pic: ownerName,
      stage: "STAGE_TODO",
      priority: lower.includes("khẩn") ? "KHẨN CẤP" : ((lower.includes("cao") || lower.includes("gấp")) ? "CAO" : "TRUNG BÌNH"),
      due_date: dueInfo.iso,
      is_overdue: false,
      created_at: new Date().toISOString()
    };

    const beforeTasks = JSON.parse(JSON.stringify(state.tasks));
    state.tasks.unshift(newTask);
    saveStateStorage();
    if (typeof runAutomationRules === "function") {
      runAutomationRules("TASK_CREATED", { title: newTask.title, project_id: newTask.project_id, pic: newTask.pic, taskObj: newTask });
    }
    postDataToGoogleSheets({ action: "CREATE_TASK", ...newTask });

    updateAllKpis();
    renderDashboardQuickTasks();
    renderTasksMainView();
    renderMerchantWorkspaceBody();
    if (!isBatch) {
      if (typeof pushUndoAction === "function") {
        pushUndoAction({
          module: "TODO",
          action_type: "CREATE",
          entity_id: newTask.id,
          display_label: newTask.title,
          before: { tasks: beforeTasks },
          after: { tasks: state.tasks },
          toastMessage: `Đã thêm việc mới (${dueInfo.label}): "${newTask.title}".`
        });
      } else {
        showToast(`Đã thêm việc mới (${dueInfo.label}): "${newTask.title}".`);
      }
    }
    return `Task "${newTask.title}" (${dueInfo.label})`;
  }

  if (!isBatch) showToast(`ℹ Đã ghi nhận lệnh: "${cmd}"`);
  return cmd;
}


;

/* === js/notifications-automation.js === */
// -------------------------------------------------------------
// 11. TOAST & NOTIFICATIONS
// -------------------------------------------------------------
function showToast(message) {
  const toast = document.getElementById("toast");
  const msg = document.getElementById("toast-message");
  if (!toast || !msg) return;

  msg.textContent = message;
  toast.classList.remove("opacity-0", "pointer-events-none");
  toast.classList.add("opacity-100");

  setTimeout(() => {
    toast.classList.remove("opacity-100");
    toast.classList.add("opacity-0", "pointer-events-none");
  }, 3500);
}

// -------------------------------------------------------------
// 11B. TRUNG TÂM CẢNH BÁO & NHẮC HẸN
// -------------------------------------------------------------
const NOTIF_LOG_KEY = "bryan_portal_notif_logs_v1";
let activeAlertFilter = "ALL";

let notificationLogs = (() => {
  try {
    const saved = JSON.parse(localStorage.getItem(NOTIF_LOG_KEY) || "null");
    if (Array.isArray(saved)) return saved;
  } catch (e) {}
  return [];
})();

function saveNotificationLogs() {
  localStorage.setItem(NOTIF_LOG_KEY, JSON.stringify(notificationLogs.slice(0, 50)));
}

function addNotificationLog(text) {
  const now = new Date();
  const timeStr = now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + ' • ' + now.toLocaleDateString('vi-VN');
  notificationLogs.unshift({ id: 'log-' + Date.now(), text, time: timeStr });
  if (notificationLogs.length > 50) notificationLogs = notificationLogs.slice(0, 50);
  saveNotificationLogs();
  renderNotificationLogs();
}

function clearNotificationLogs() {
  notificationLogs = [];
  saveNotificationLogs();
  renderNotificationLogs();
  showToast("✓ Đã xóa nhật ký hoạt động");
}

function renderNotificationLogs() {
  const list = document.getElementById("notifications-log-list");
  if (!list) return;
  if (notificationLogs.length === 0) {
    list.innerHTML = `<div class="text-xs text-slate-400 py-4 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200">Chưa có nhật ký hoạt động nào.</div>`;
    return;
  }
  list.innerHTML = notificationLogs.map(item => `
    <div class="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-3 text-xs">
      <div class="flex items-center space-x-2.5 min-w-0">
        <span class="w-2 h-2 rounded-full bg-teal-500 shrink-0"></span>
        <span class="font-semibold text-slate-800 truncate">${item.text}</span>
      </div>
      <span class="text-slate-400 text-[10px] font-mono whitespace-nowrap shrink-0">${item.time}</span>
    </div>
  `).join('');
}

function getActiveAlerts() {
  const alerts = [];
  const todayStr = getTodayIsoDate();
  const tomorrowDate = new Date(todayStr + 'T00:00:00');
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrowStr = tomorrowDate.toISOString().slice(0, 10);

  // 1. Dự án đang có vướng mắc
  state.projects.filter(p => p.is_blocked).forEach(p => {
    const m = state.merchants.find(item => item.id === p.merchant_id);
    alerts.push({
      id: `blk-${p.id}`,
      category: 'URGENT',
      kind: 'BLOCKER',
      title: `${m ? m.name : 'Dự án'} • ${p.title}`,
      detail: p.blocker_reason || 'Dự án đang bị vướng mắc tiến độ cần xử lý gấp',
      pic: p.pic || 'Phụ trách dự án',
      merchantId: m ? m.id : null,
      projectId: p.id,
      zaloText: `[Nhắc tiến độ - ${m ? m.name : 'Dự án'}] Chào ${p.pic || 'anh/chị'}, dự án "${p.title}" hiện đang vướng: "${p.blocker_reason || 'cần hỗ trợ xử lý'}". Nhờ team ưu tiên kiểm tra giúp Bryan nhé!`
    });
  });

  // 2. Đầu việc quá hạn & sắp đến hạn (trong 48h)
  if (automationSettings.autoOverdueAlert) {
    state.tasks.filter(t => t.stage !== 'STAGE_DONE' && t.due_date).forEach(t => {
      const overdueDays = getTaskOverdueDays(t);
      const proj = state.projects.find(p => p.id === t.project_id);
      const m = proj ? state.merchants.find(item => item.id === proj.merchant_id) : null;
      const mName = m ? m.name : 'Nội bộ Bryan';

      if (overdueDays > 0) {
        alerts.push({
          id: `tsk-over-${t.id}`,
          category: 'URGENT',
          kind: 'TASK_OVERDUE',
          title: t.title,
          detail: `${mName} • Trễ hạn ${overdueDays} ngày (Hạn: ${t.due_date})`,
          pic: t.pic || 'Bryan',
          taskId: t.id,
          merchantId: m ? m.id : null,
          zaloText: `[Nhắc đầu việc quá hạn] Chào ${t.pic || 'bạn'}, đầu việc "${t.title}" (${mName}) đã trễ ${overdueDays} ngày so với hạn ${t.due_date}. Nhờ cập nhật tiến độ giúp Bryan nhé!`
        });
      } else {
        const diffDays = Math.round((new Date(t.due_date + 'T00:00:00') - new Date(todayStr + 'T00:00:00')) / 86400000);
        if (diffDays >= 0 && diffDays <= 2) {
          const dueLabel = diffDays === 0 ? 'Hạn hôm nay' : (diffDays === 1 ? 'Hạn ngày mai' : 'Còn 2 ngày tới hạn');
          alerts.push({
            id: `tsk-due-${t.id}`,
            category: 'UPCOMING',
            kind: 'TASK_DUE',
            title: t.title,
            detail: `${mName} • ${dueLabel} (${t.due_date})`,
            pic: t.pic || 'Bryan',
            taskId: t.id,
            merchantId: m ? m.id : null,
            zaloText: `[Nhắc hạn chót] Chào ${t.pic || 'bạn'}, đầu việc "${t.title}" (${mName}) ${dueLabel.toLowerCase()} (${t.due_date}). Nhờ kiểm tra hoàn tất đúng hẹn nhé!`
          });
        }
      }
    });
  }

  // 3. Lịch họp hôm nay (chưa kết thúc) & ngày mai
  if (automationSettings.autoMeetingReminder && Array.isArray(state.meetings)) {
    const now = new Date();
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    state.meetings.filter(mt => {
      if (mt.date === tomorrowStr) return true;
      if (mt.date !== todayStr) return false;
      const timeStr = String(mt.time || "").trim();
      if (!timeStr) return true;
      const matches = timeStr.match(/(\d{1,2}):(\d{2})/g);
      if (!matches || matches.length === 0) return true;
      const lastTime = matches[matches.length - 1];
      const [hh, mm] = lastTime.split(":").map(Number);
      if (Number.isNaN(hh) || Number.isNaN(mm)) return true;
      const endMinutes = hh * 60 + mm;
      return endMinutes > nowMinutes;
    }).forEach(mt => {
      const isToday = mt.date === todayStr;
      const dParts = String(mt.date || '').split('-');
      const shortDate = dParts.length === 3 ? `${dParts[2]}/${dParts[1]}` : mt.date;
      const startTime = (mt.time || '').split('-')[0].trim();
      const partnerName = mt.partner || mt.merchant || 'Nội bộ';
      const attendees = mt.attendees || mt.participants || '';
      const detailParts = [
        `${isToday ? 'Họp hôm nay' : 'Họp ngày mai'} (${shortDate})`,
        partnerName
      ];
      if (attendees) detailParts.push(attendees);
      alerts.push({
        id: `meet-${mt.id}`,
        category: 'UPCOMING',
        kind: 'MEETING',
        title: `${startTime ? 'Họp ' + startTime + ' • ' : ''}${mt.title}`,
        detail: detailParts.join(' • '),
        pic: attendees || 'Bryan',
        zaloText: `[Nhắc lịch họp] Mời anh/chị tham gia cuộc họp "${mt.title}" vào lúc ${mt.time || ''} ngày ${shortDate}.`
      });
    });
  }

  // 4. Nhắc gia hạn hợp đồng đối tác trước 30 ngày
  state.merchants.filter(m => m.contract_expiry_date).forEach(m => {
    const diffDays = Math.round((new Date(m.contract_expiry_date + 'T00:00:00') - new Date(todayStr + 'T00:00:00')) / 86400000);
    if (diffDays <= 30) {
      const stk = state.stakeholders.find(s => s.merchant_id === m.id);
      const picName = stk ? stk.name : 'Phụ trách chuỗi';
      const statusMsg = diffDays < 0
        ? `Hợp đồng đã hết hạn ${Math.abs(diffDays)} ngày (${m.contract_expiry_date}) — Cần gia hạn ngay`
        : (diffDays === 0
          ? `Hợp đồng hết hạn hôm nay (${m.contract_expiry_date}) — Cần làm thủ tục gia hạn`
          : `Hợp đồng còn ${diffDays} ngày hết hạn (${m.contract_expiry_date}) — Nhắc gia hạn trước 30 ngày`);
      alerts.push({
        id: `renew-${m.id}`,
        category: diffDays <= 7 ? 'URGENT' : 'UPCOMING',
        kind: 'CONTRACT_RENEWAL',
        title: `Gia hạn hợp đồng • ${m.name}`,
        detail: statusMsg,
        pic: picName,
        merchantId: m.id,
        zaloText: `[Gia hạn hợp đồng - ${m.name}] Chào ${picName}, hợp đồng hợp tác Payoo của ${m.name} sẽ hết hạn vào ngày ${m.contract_expiry_date}. Nhờ team phối hợp rà soát & gia hạn hợp đồng mới giúp Bryan nhé!`
      });
    }
  });

  return alerts;
}

function filterAlertsView(filter) {
  activeAlertFilter = filter;
  const activeCls = {
    ALL: "px-3 py-1.5 text-xs font-bold rounded-xl bg-slate-900 text-white shadow-xs transition",
    URGENT: "px-3 py-1.5 text-xs font-bold rounded-xl bg-rose-600 text-white shadow-xs transition",
    UPCOMING: "px-3 py-1.5 text-xs font-bold rounded-xl bg-amber-500 text-white shadow-xs transition"
  };
  ['ALL', 'URGENT', 'UPCOMING'].forEach(f => {
    const btn = document.getElementById(`alert-filter-${f}`);
    if (!btn) return;
    btn.className = f === filter
      ? activeCls[f]
      : "px-3 py-1.5 text-xs font-bold rounded-xl bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 transition";
  });
  renderNotificationsView();
}

function copyAlertZalo(encodedMsg, title, merchantId = "", picName = "") {
  const msg = decodeURIComponent(encodedMsg);
  if (navigator.clipboard) navigator.clipboard.writeText(msg).catch(() => {});

  const picLower = (picName || "").toLowerCase();
  const matchedStakeholder =
    state.stakeholders.find(s => s.phone && picLower && (picLower.includes((s.name || "").toLowerCase()) || (s.name || "").toLowerCase().includes(picLower))) ||
    (merchantId ? state.stakeholders.find(s => s.merchant_id === merchantId && s.phone) : null);

  const phone = matchedStakeholder ? matchedStakeholder.phone.replace(/[^0-9]/g, "") : "";
  const zaloUrl = phone ? `https://zalo.me/${phone}` : "https://zalo.me";
  window.open(zaloUrl, "_blank", "noopener");

  addNotificationLog(`Đã sao chép tin nhắn & mở Zalo nhắc "${title}"${phone ? ' (' + phone + ')' : ''}`);
  showToast(phone ? `Đã sao chép tin nhắn & mở Zalo (${phone})!` : "Đã sao chép tin nhắn & mở Zalo!");
}

function resolveProjectBlockerFromAlert(projectId) {
  const p = state.projects.find(item => item.id === projectId);
  if (!p) return;
  const beforeProjects = JSON.parse(JSON.stringify(state.projects));
  p.is_blocked = false;
  p.blocker_reason = "";
  saveStateStorage();
  updateAllKpis();
  renderDashboardBlockers();
  renderMerchantWorkspaceBody();
  updateNotificationDot();
  renderNotificationsView();
  addNotificationLog(`Đã gỡ vướng mắc cho dự án "${p.title}"`);
  if (typeof pushUndoAction === "function") {
    pushUndoAction({
      module: "BLOCKER",
      action_type: "UPDATE",
      entity_id: p.id,
      display_label: p.title,
      before: { projects: beforeProjects },
      after: { projects: state.projects },
      toastMessage: `Đã đóng vướng mắc kỹ thuật của "${p.title}".`
    });
  } else {
    showToast(`Đã đóng vướng mắc kỹ thuật của "${p.title}".`);
  }
}

function requestBrowserNotificationPermission() {
  if (!("Notification" in window)) {
    showToast("Trình duyệt hiện tại không hỗ trợ thông báo trên laptop.");
    return;
  }
  Notification.requestPermission().then(perm => {
    if (perm === "granted") {
      runDesktopNotificationCheck(true);
      showToast("Đã bật thông báo Pop-up trên Laptop!");
    } else {
      showToast("Bạn đã từ chối quyền thông báo trên trình duyệt.", true);
    }
  });
}

const SEEN_ALERTS_KEY = "bryan_portal_seen_alert_ids";

function getSeenAlertIds() {
  try {
    const raw = JSON.parse(localStorage.getItem(SEEN_ALERTS_KEY) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch (e) {
    return [];
  }
}

function getUnreadAlertsCount(alerts) {
  const list = Array.isArray(alerts) ? alerts : getActiveAlerts();
  const seen = new Set(getSeenAlertIds());
  return list.filter(a => !seen.has(a.id)).length;
}

function markAllAlertsAsSeen(skipViewRefresh = false) {
  const alerts = getActiveAlerts();
  const activeIds = alerts.map(a => a.id);
  try {
    localStorage.setItem(SEEN_ALERTS_KEY, JSON.stringify(activeIds));
  } catch (e) {}
  if (typeof updateNotificationDot === "function") {
    updateNotificationDot(skipViewRefresh);
  }
}

function toggleTopbarNotifPopover() {
  if (typeof closeAppLauncherPopover === "function") closeAppLauncherPopover();
  const pop = document.getElementById("topbar-notif-popover");
  if (!pop) return;
  const isHidden = pop.classList.contains("hidden");
  if (isHidden) {
    renderTopbarNotifPopover();
    pop.classList.remove("hidden");
    markAllAlertsAsSeen(true);
  } else {
    pop.classList.add("hidden");
  }
}

function closeTopbarNotifPopover() {
  document.getElementById("topbar-notif-popover")?.classList.add("hidden");
}

function renderTopbarNotifPopover() {
  const list = document.getElementById("topbar-notif-list");
  if (!list) return;
  const alerts = getActiveAlerts();
  if (alerts.length === 0) {
    list.innerHTML = `<div class="py-6 text-center text-slate-400">Không có lịch họp hay đầu việc nào sắp đến hạn.</div>`;
    return;
  }
  list.innerHTML = alerts.slice(0, 6).map(a => {
    const isUrgent = a.category === 'URGENT';
    const badge = a.kind === 'BLOCKER' ? 'VƯỚNG MẮC' : (a.kind === 'TASK_OVERDUE' ? 'QUÁ HẠN' : (a.kind === 'MEETING' ? 'LỊCH HỌP' : (a.kind === 'CONTRACT_RENEWAL' ? 'GIA HẠN HĐ' : 'SẮP HẠN')));
    return `
      <div class="p-2.5 rounded-xl border ${isUrgent ? 'border-rose-200 bg-rose-50/40' : 'border-slate-200/80 bg-slate-50'} space-y-1">
        <div class="flex items-center justify-between gap-2">
          <span class="text-[9px] font-extrabold px-1.5 py-0.5 rounded ${isUrgent ? 'bg-rose-100 text-rose-700' : 'bg-teal-50 text-teal-800 border border-teal-200/70'}">${badge}</span>
          ${a.taskId ? `<button onclick="toggleTaskQuickDone('${a.taskId}')" class="text-[10px] font-bold text-teal-700 hover:underline">✓ Hoàn tất</button>` : ''}
        </div>
        <div class="font-bold text-slate-800 truncate">${a.title}</div>
        <div class="text-[11px] text-slate-500 truncate">${a.detail}</div>
      </div>
    `;
  }).join('') + (alerts.length > 6 ? `<div class="text-center text-[11px] text-slate-400 pt-1">Và ${alerts.length - 6} nhắc hẹn khác...</div>` : '');
}

function getAlertRecipientsEmailList() {
  const custom = localStorage.getItem("bportal_alert_recipients") || "";
  if (custom.trim()) return custom.trim();
  return typeof getCurrentUserEmail === "function" ? getCurrentUserEmail() : "";
}

function sendAlertsDigestEmail() {
  const recipients = getAlertRecipientsEmailList();
  if (!recipients) {
    showToast("Chưa cấu hình email nhận thông báo (hãy đăng nhập hoặc cấu hình trong Cài đặt).", true);
    return;
  }
  const alerts = getActiveAlerts();
  const today = new Date().toLocaleDateString('vi-VN');
  const lines = [
    `Xin chào Bryan,`,
    `Dưới đây là tổng hợp ${alerts.length} lịch họp, đầu việc sắp đến hạn và cảnh báo ngày ${today}:`,
    ``
  ];
  if (alerts.length === 0) {
    lines.push("- Hiện tại mọi đầu việc và hợp đồng đều đúng tiến độ.");
  } else {
    alerts.forEach((a, i) => {
      lines.push(`${i + 1}. [${a.kind}] ${a.title} — ${a.detail}`);
    });
  }
  const subject = `[Bryan Portal] Nhắc lịch họp & Đầu việc cần xử lý (${today})`;
  const body = lines.join("\n");
  if (navigator.clipboard) navigator.clipboard.writeText(`${subject}\n\n${body}`).catch(() => {});
  window.location.href = `mailto:${recipients}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  addNotificationLog(`Đã tạo Email nhắc việc gửi tới ${recipients} (${alerts.length} mục)`);
  showToast(`Đã soạn Email gửi ${recipients}!`);
}

function runDesktopNotificationCheck(forceShowSummary = false) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const alerts = getActiveAlerts();
  const todayKey = "bryan_portal_popped_" + getTodayIsoDate();
  let poppedIds = [];
  try {
    poppedIds = JSON.parse(localStorage.getItem(todayKey) || "[]");
  } catch (e) {}

  if (forceShowSummary) {
    new Notification("Bryan Portal — Thông Báo Đã Bật", {
      body: alerts.length > 0
        ? `Hiện có ${alerts.length} lịch họp / đầu việc sắp đến hạn cần chú ý.`
        : "Hệ thống đang theo dõi lịch họp & hạn chót cho bạn."
    });
    return;
  }

  const newAlerts = alerts.filter(a => !poppedIds.includes(a.id));
  if (newAlerts.length > 0) {
    const first = newAlerts[0];
    const rawTitle = String(first.title || "Nhắc hẹn công việc").trim();
    const shortTitle = rawTitle.length > 34 ? rawTitle.slice(0, 33).trim() + "…" : rawTitle;
    const extraTxt = newAlerts.length > 1 ? ` (+${newAlerts.length - 1} nhắc hẹn khác)` : "";
    const bodyText = (rawTitle.length > 34 ? rawTitle + "\n" : "") + first.detail + extraTxt;
    const notifOpts = { body: bodyText, icon: "android-chrome-192x192.png", tag: "bportal-alert" };

    if (typeof bportalSwRegistration !== "undefined" && bportalSwRegistration && bportalSwRegistration.showNotification) {
      bportalSwRegistration.showNotification(shortTitle, notifOpts);
    } else {
      new Notification(shortTitle, notifOpts);
    }
    poppedIds.push(...newAlerts.map(a => a.id));
    localStorage.setItem(todayKey, JSON.stringify(Array.from(new Set(poppedIds))));
  }
}

document.addEventListener("click", (e) => {
  const pop = document.getElementById("topbar-notif-popover");
  const btn = document.getElementById("topbar-bell-btn");
  if (pop && !pop.classList.contains("hidden") && !pop.contains(e.target) && (!btn || !btn.contains(e.target))) {
    pop.classList.add("hidden");
  }
});

window.addEventListener("DOMContentLoaded", () => {
  setTimeout(() => runDesktopNotificationCheck(false), 1500);
  setInterval(() => {
    runDesktopNotificationCheck(false);
    if (typeof updateNotificationDot === "function") updateNotificationDot();
  }, 60000);
});

function renderNotificationsView() {
  const container = document.getElementById("active-alerts-container");
  if (!container) return;

  const allAlerts = getActiveAlerts();
  markAllAlertsAsSeen(true);
  const urgentCount = allAlerts.filter(a => a.category === 'URGENT').length;
  const upcomingCount = allAlerts.filter(a => a.category === 'UPCOMING').length;

  const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  setTxt("alert-count-ALL", allAlerts.length);
  setTxt("alert-count-URGENT", urgentCount);
  setTxt("alert-count-UPCOMING", upcomingCount);

  const visible = allAlerts.filter(a => activeAlertFilter === 'ALL' || a.category === activeAlertFilter);

  if (visible.length === 0) {
    container.innerHTML = `
      <div class="py-10 text-center bg-emerald-50/40 rounded-2xl border border-emerald-200">
        <i data-lucide="shield-check" class="w-8 h-8 text-emerald-600 mx-auto mb-2"></i>
        <p class="text-sm font-bold text-emerald-900">Không có cảnh báo hay nhắc hẹn nào đang chờ xử lý!</p>
        <p class="text-xs text-emerald-700 mt-1">Mọi đầu việc và dự án chuỗi đều đang đúng tiến độ.</p>
      </div>
    `;
  } else {
    container.innerHTML = visible.map(a => {
      const isUrgent = a.category === 'URGENT';
      const badge = a.kind === 'BLOCKER' ? 'VƯỚNG MẮC DỰ ÁN' : (a.kind === 'TASK_OVERDUE' ? 'QUÁ HẠN' : (a.kind === 'MEETING' ? 'LỊCH HỌP' : (a.kind === 'CONTRACT_RENEWAL' ? 'GIA HẠN HỢP ĐỒNG' : 'SẮP TỚI HẠN')));
      return `
        <div class="p-4 rounded-2xl border ${isUrgent ? 'border-rose-200 bg-rose-50/30' : 'border-amber-200 bg-amber-50/30'} flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div class="space-y-1 min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="text-[10px] font-extrabold px-2 py-0.5 rounded ${isUrgent ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-800'}">${badge}</span>
              <span class="text-xs font-bold text-slate-900">${a.title}</span>
            </div>
            <p class="text-xs text-slate-600">${a.detail}</p>
            <p class="text-[11px] text-slate-500">Phụ trách: <span class="font-semibold text-slate-700">${a.pic}</span></p>
          </div>
          <div class="flex flex-wrap items-center gap-2 shrink-0">
            ${(a.kind !== 'BLOCKER' || automationSettings.autoZaloBlocker) ? `
              <button onclick="copyAlertZalo('${encodeURIComponent(a.zaloText)}', '${a.title.replace(/'/g, "\\'")}', '${a.merchantId || ''}', '${(a.pic || '').replace(/'/g, "\\'")}')" class="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 rounded-xl text-xs font-bold flex items-center space-x-1 transition">
                <i data-lucide="copy" class="w-3.5 h-3.5"></i>
                <span>Nhắc Zalo</span>
              </button>
            ` : ''}
            ${a.taskId ? `
              <button onclick="toggleTaskQuickDone('${a.taskId}')" class="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center space-x-1 transition">
                <i data-lucide="check-circle-2" class="w-3.5 h-3.5"></i>
                <span>Hoàn tất</span>
              </button>
            ` : ''}
            ${a.projectId ? `
              <button onclick="resolveProjectBlockerFromAlert('${a.projectId}')" class="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition">Gỡ vướng mắc</button>
            ` : ''}
            ${a.merchantId ? `
              <button onclick="openMerchantWorkspace('${a.merchantId}')" class="px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold transition">Mở dự án</button>
            ` : (a.kind === 'MEETING' ? `
              <button onclick="navigateTo('CALENDAR')" class="px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold transition">Mở lịch</button>
            ` : '')}
          </div>
        </div>
      `;
    }).join('');
  }
  renderNotificationLogs();
  lucide.createIcons();
}

// -------------------------------------------------------------
// 11C. CÁ NHÂN HÓA NHẮC HẸN & ENGINE CHẠY ĐÚNG MỐC THỜI GIAN
// -------------------------------------------------------------
const REMINDER_LABELS = {
  "none": "Không có",
  "0": "Vào lúc diễn ra / đến hạn",
  "5": "Trước 5 phút",
  "10": "Trước 10 phút",
  "15": "Trước 15 phút",
  "30": "Trước 30 phút",
  "60": "Trước 1 giờ",
  "120": "Trước 2 giờ",
  "1440": "Trước 1 ngày",
  "2880": "Trước 2 ngày",
  "10080": "Trước 1 tuần",
  "43200": "Trước 30 ngày"
};

function getUserNotifPrefsKey() {
  const email = (typeof getCurrentUserEmail === "function" ? getCurrentUserEmail() : "default") || "default";
  return `bryan_portal_notif_prefs_${email}`;
}

function getUserFiredRemindersKey() {
  const email = (typeof getCurrentUserEmail === "function" ? getCurrentUserEmail() : "default") || "default";
  return `bryan_portal_fired_reminders_${email}`;
}

function getUserNotifPrefs() {
  const userEmail = (typeof getCurrentUserEmail === "function" ? getCurrentUserEmail() : "") || "";
  const defaults = {
    email: userEmail,
    channels: { bell: true, popup: true, email: true },
    defaultMeetingReminder: "15",
    defaultTaskReminder: "1440",
    defaultContractReminder: "43200"
  };
  try {
    const saved = JSON.parse(localStorage.getItem(getUserNotifPrefsKey()) || "null");
    if (saved && typeof saved === "object") {
      return {
        ...defaults,
        ...saved,
        channels: { ...defaults.channels, ...(saved.channels || {}) }
      };
    }
  } catch (e) {}
  return defaults;
}

function saveUserNotifPrefs(prefs) {
  localStorage.setItem(getUserNotifPrefsKey(), JSON.stringify(prefs));
}

function ensureNotifPrefsModal() {
  if (document.getElementById("modal-notif-prefs")) return;
  const div = document.createElement("div");
  div.id = "modal-notif-prefs";
  div.className = "hidden fixed inset-0 z-[10001] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4";
  const optsHtml = Object.entries(REMINDER_LABELS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("");
  div.innerHTML = `
    <div class="bg-white w-full max-w-lg rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
      <div class="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
        <h3 class="text-sm font-black">Cá Nhân Hóa Nhắc Hẹn &amp; Kênh Thông Báo</h3>
        <button type="button" onclick="document.getElementById('modal-notif-prefs').classList.add('hidden')" class="text-slate-300 hover:text-white text-sm">✕</button>
      </div>
      <form onsubmit="saveNotifPrefsFromModal(event)" class="p-5 space-y-4 text-xs">
        <div>
          <label class="block font-bold text-slate-700 mb-1">Email nhận nhắc hẹn của bạn *</label>
          <input id="prefs-email-input" type="text" required placeholder="VD: ten.ban@company.com" class="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl outline-none font-medium" />
          <p class="text-[11px] text-slate-400 mt-1">Có thể nhập nhiều email cách nhau bằng dấu phẩy.</p>
        </div>

        <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
          <div class="font-bold text-slate-700">Kênh nhận thông báo mặc định của bạn</div>
          <div class="flex items-center gap-3 font-semibold text-slate-700 whitespace-nowrap">
            <label class="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" id="prefs-ch-bell" class="accent-teal-600"> 🔔 Icon Chuông</label>
            <label class="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" id="prefs-ch-popup" class="accent-teal-600"> 💻 Pop-up Laptop</label>
            <label class="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" id="prefs-ch-email" class="accent-teal-600"> ✉️ Gửi Email</label>
          </div>
        </div>

        <div class="space-y-2.5">
          <div>
            <label class="block font-bold text-slate-700 mb-1">Mặc định nhắc Lịch họp</label>
            <select id="prefs-meet-rem" class="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl outline-none font-semibold">${optsHtml}</select>
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">Mặc định nhắc Nhiệm vụ / To-do list</label>
            <select id="prefs-task-rem" class="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl outline-none font-semibold">${optsHtml}</select>
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">Mặc định nhắc Gia hạn Hợp đồng</label>
            <select id="prefs-contract-rem" class="w-full p-2 bg-slate-50 border border-slate-300 rounded-xl outline-none font-semibold">${optsHtml}</select>
          </div>
        </div>

        <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
          <button type="button" onclick="document.getElementById('modal-notif-prefs').classList.add('hidden')" class="px-3.5 py-2 bg-slate-100 rounded-xl font-bold text-slate-600">Hủy</button>
          <button type="submit" class="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-bold">Lưu Cài Đặt Riêng</button>
        </div>
      </form>
    </div>
  `;
  document.body.appendChild(div);
}

function openNotifPrefsModal() {
  ensureNotifPrefsModal();
  const p = getUserNotifPrefs();
  document.getElementById("prefs-email-input").value = p.email || "";
  document.getElementById("prefs-ch-bell").checked = p.channels.bell !== false;
  document.getElementById("prefs-ch-popup").checked = p.channels.popup !== false;
  document.getElementById("prefs-ch-email").checked = p.channels.email !== false;
  document.getElementById("prefs-meet-rem").value = String(p.defaultMeetingReminder || "15");
  document.getElementById("prefs-task-rem").value = String(p.defaultTaskReminder || "1440");
  document.getElementById("prefs-contract-rem").value = String(p.defaultContractReminder || "43200");
  document.getElementById("modal-notif-prefs").classList.remove("hidden");
}

function saveNotifPrefsFromModal(e) {
  e.preventDefault();
  const prefs = {
    email: document.getElementById("prefs-email-input").value.trim(),
    channels: {
      bell: document.getElementById("prefs-ch-bell").checked,
      popup: document.getElementById("prefs-ch-popup").checked,
      email: document.getElementById("prefs-ch-email").checked
    },
    defaultMeetingReminder: document.getElementById("prefs-meet-rem").value,
    defaultTaskReminder: document.getElementById("prefs-task-rem").value,
    defaultContractReminder: document.getElementById("prefs-contract-rem").value
  };
  saveUserNotifPrefs(prefs);
  document.getElementById("modal-notif-prefs").classList.add("hidden");
  if (prefs.channels.popup && "Notification" in window && Notification.permission === "default") {
    Notification.requestPermission();
  }
  showToast("✓ Đã lưu cài đặt nhắc hẹn cá nhân của bạn!");
  checkDueRemindersEngine();
}

function parseReminderTargetTimestamp(dateStr, timeStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ""))) return null;
  const [y, m, d] = dateStr.split("-").map(Number);
  const tMatch = String(timeStr || "").match(/(\d{1,2}):(\d{2})/);
  const hh = tMatch ? Number(tMatch[1]) : 9;
  const mm = tMatch ? Number(tMatch[2]) : 0;
  return new Date(y, m - 1, d, hh, mm, 0).getTime();
}

function dispatchPersonalizedReminder(item, prefs) {
  const channels = item.notify_channels
    ? String(item.notify_channels).split(",").filter(Boolean)
    : Object.keys(prefs.channels).filter(k => prefs.channels[k]);

  const label = REMINDER_LABELS[String(item.remMin)] || `Trước ${item.remMin} phút`;
  const fullMsg = `[Nhắc hẹn • ${label}] ${item.title}`;

  if (channels.includes("bell")) {
    addNotificationLog(fullMsg);
    updateNotificationDot();
    showToast("🔔 " + fullMsg);
  }
  if (channels.includes("popup") && "Notification" in window && Notification.permission === "granted") {
    try {
      new Notification("BPortal • Nhắc hẹn", { body: `${item.title}\n${item.detail}`, tag: item.dedupKey });
    } catch (e) {}
  }
  if (channels.includes("email") && prefs.email && typeof postDataToGoogleSheets === "function") {
    postDataToGoogleSheets({
      action: "SEND_REMINDER_EMAIL",
      recipient_email: prefs.email,
      subject: `[BPortal Nhắc Hẹn] ${item.title}`,
      body: `Xin chào,\n\nĐây là nhắc hẹn tự động (${label}) từ BPortal:\n- Nội dung: ${item.title}\n- Chi tiết: ${item.detail}\n\nTrân trọng,\nBPortal Business Operation`
    });
  }
}

function checkDueRemindersEngine() {
  if (typeof state === "undefined") return;
  const prefs = getUserNotifPrefs();
  const nowMs = Date.now();
  let fired = {};
  try {
    fired = JSON.parse(localStorage.getItem(getUserFiredRemindersKey()) || "{}") || {};
  } catch (e) { fired = {}; }

  const candidates = [];

  (state.meetings || []).forEach(mt => {
    const rem = mt.reminder_minutes !== undefined && mt.reminder_minutes !== "" ? String(mt.reminder_minutes) : String(prefs.defaultMeetingReminder || "15");
    if (rem === "none") return;
    const targetMs = parseReminderTargetTimestamp(mt.date, mt.time);
    if (!targetMs) return;
    const remMin = Number(rem);
    candidates.push({
      dedupKey: `mt_${mt.id}_${mt.date}_${rem}`,
      targetMs,
      triggerMs: targetMs - remMin * 60000,
      remMin,
      notify_channels: mt.notify_channels,
      title: `Lịch họp: ${mt.title}`,
      detail: `${mt.date} lúc ${mt.time || 'Trong ngày'} • ${mt.partner || 'Nội bộ'}`
    });
  });

  (state.tasks || []).filter(t => t.stage !== "STAGE_DONE").forEach(t => {
    const rem = t.reminder_minutes !== undefined && t.reminder_minutes !== "" ? String(t.reminder_minutes) : String(prefs.defaultTaskReminder || "1440");
    if (rem === "none") return;
    const targetMs = parseReminderTargetTimestamp(t.due_date, "09:00");
    if (!targetMs) return;
    const remMin = Number(rem);
    candidates.push({
      dedupKey: `task_${t.id}_${t.due_date}_${rem}`,
      targetMs,
      triggerMs: targetMs - remMin * 60000,
      remMin,
      notify_channels: t.notify_channels,
      title: `Đầu việc: ${t.title}`,
      detail: `Hạn chót: ${t.due_date} • Mức độ: ${t.priority}`
    });
  });

  (state.merchants || []).filter(m => m.contract_expiry_date).forEach(m => {
    const rem = m.contract_reminder_minutes !== undefined && m.contract_reminder_minutes !== "" ? String(m.contract_reminder_minutes) : String(prefs.defaultContractReminder || "43200");
    if (rem === "none") return;
    const targetMs = parseReminderTargetTimestamp(m.contract_expiry_date, "09:00");
    if (!targetMs) return;
    const remMin = Number(rem);
    candidates.push({
      dedupKey: `contract_${m.id}_${m.contract_expiry_date}_${rem}`,
      targetMs,
      triggerMs: targetMs - remMin * 60000,
      remMin,
      notify_channels: m.contract_notify_channels,
      title: `Gia hạn hợp đồng: ${m.name}`,
      detail: `Ngày hết hạn: ${m.contract_expiry_date}`
    });
  });

  let changed = false;
  candidates.forEach(c => {
    // Kích hoạt khi đã tới mốc nhắc và sự kiện chưa trôi qua quá 24h
    if (!fired[c.dedupKey] && nowMs >= c.triggerMs && nowMs <= c.targetMs + 86400000) {
      fired[c.dedupKey] = nowMs;
      changed = true;
      dispatchPersonalizedReminder(c, prefs);
    }
  });

  if (changed) {
    localStorage.setItem(getUserFiredRemindersKey(), JSON.stringify(fired));
  }
}

window.addEventListener("DOMContentLoaded", () => {
  setTimeout(checkDueRemindersEngine, 2500);
  setInterval(checkDueRemindersEngine, 30000);
});


;

/* === js/automation-rules.js === */
// -------------------------------------------------------------
// 11B-2. QUY TẮC TỰ ĐỘNG HÓA (AUTOMATION RULES ENGINE & UI)
// -------------------------------------------------------------
const AUTOMATION_KEY = "bryan_portal_automation_v1";

let automationSettings = (() => {
  try {
    const saved = JSON.parse(localStorage.getItem(AUTOMATION_KEY) || "null");
    if (saved && typeof saved === "object") return { autoZaloBlocker: true, autoOverdueAlert: true, autoMeetingReminder: true, ...saved };
  } catch (e) {}
  return { autoZaloBlocker: true, autoOverdueAlert: true, autoMeetingReminder: true };
})();

function saveAutomationSettings() {
  localStorage.setItem(AUTOMATION_KEY, JSON.stringify(automationSettings));
}

function syncAutomationCheckboxes() {
  const c1 = document.getElementById("auto-rule-zalo-blocker");
  const c2 = document.getElementById("auto-rule-overdue-alert");
  const c3 = document.getElementById("auto-rule-meeting-reminder");
  if (c1) c1.checked = !!automationSettings.autoZaloBlocker;
  if (c2) c2.checked = !!automationSettings.autoOverdueAlert;
  if (c3) c3.checked = !!automationSettings.autoMeetingReminder;
}

function toggleAutomationRule(key, enabled) {
  automationSettings[key] = !!enabled;
  saveAutomationSettings();
  updateNotificationDot();
  renderNotificationsView();
  showToast(enabled ? "✓ Đã bật quy tắc tự động hóa" : "Đã tắt quy tắc tự động hóa");
}

const CUSTOM_RULES_KEY = "bryan_portal_custom_rules_v1";
let customAutomationRules = (() => {
  try {
    const saved = JSON.parse(localStorage.getItem(CUSTOM_RULES_KEY) || "null");
    if (Array.isArray(saved)) return saved;
  } catch (e) {}
  return [
    {
      id: "rule-demo-1",
      name: "Gắn vướng mắc → Tự tạo việc gỡ nghẽn (+1 ngày)",
      trigger: "PROJECT_BLOCKED",
      keyword: "",
      action: "CREATE_FOLLOWUP_TASK",
      payload: "Đôn đốc gỡ vướng mắc dự án",
      enabled: true,
      runCount: 0,
      lastRun: ""
    }
  ];
})();

function saveCustomAutomationRules() {
  localStorage.setItem(CUSTOM_RULES_KEY, JSON.stringify(customAutomationRules));
}

function createCustomAutomationRule(e) {
  e.preventDefault();
  const name = document.getElementById("auto-new-name").value.trim();
  const trigger = document.getElementById("auto-new-trigger").value;
  const keyword = document.getElementById("auto-new-keyword").value.trim();
  const action = document.getElementById("auto-new-action").value;
  const payload = document.getElementById("auto-new-payload").value.trim();
  if (!name) return;

  customAutomationRules.unshift({
    id: "rule-" + Date.now().toString().slice(-5),
    name,
    trigger,
    keyword,
    action,
    payload,
    enabled: true,
    runCount: 0,
    lastRun: ""
  });
  saveCustomAutomationRules();
  document.getElementById("auto-new-name").value = "";
  document.getElementById("auto-new-keyword").value = "";
  document.getElementById("auto-new-payload").value = "";
  renderCustomAutomationRules();
  showToast(`✓ Đã tạo quy tắc "${name}"`);
}

function addPresetAutomationRule(presetKey) {
  const presets = {
    BLOCKER_TASK: {
      name: "Gắn vướng mắc → Tạo đầu việc gỡ nghẽn (+1 ngày)",
      trigger: "PROJECT_BLOCKED",
      keyword: "",
      action: "CREATE_FOLLOWUP_TASK",
      payload: "Xử lý vướng mắc tiến độ"
    },
    HIGHLANDS_URGENT: {
      name: "Việc có từ 'Highlands' → Nâng mức Khẩn cấp",
      trigger: "TASK_CREATED",
      keyword: "Highlands",
      action: "SET_PRIORITY_URGENT",
      payload: ""
    },
    DONE_MEETING: {
      name: "Hoàn tất việc → Thêm lịch rà soát (+1 ngày)",
      trigger: "TASK_DONE",
      keyword: "",
      action: "CREATE_MEETING",
      payload: "Rà soát kết quả sau khi hoàn tất"
    }
  };
  const p = presets[presetKey];
  if (!p) return;
  customAutomationRules.unshift({
    id: "rule-" + Date.now().toString().slice(-5),
    ...p,
    enabled: true,
    runCount: 0,
    lastRun: ""
  });
  saveCustomAutomationRules();
  renderCustomAutomationRules();
  showToast(`✓ Đã thêm quy tắc mẫu "${p.name}"`);
}

function toggleCustomAutomationRule(ruleId) {
  const rule = customAutomationRules.find(r => r.id === ruleId);
  if (!rule) return;
  rule.enabled = !rule.enabled;
  saveCustomAutomationRules();
  renderCustomAutomationRules();
  showToast(rule.enabled ? `✓ Đã bật "${rule.name}"` : `Đã tạm tắt "${rule.name}"`);
}

function deleteCustomAutomationRule(ruleId) {
  customAutomationRules = customAutomationRules.filter(r => r.id !== ruleId);
  saveCustomAutomationRules();
  renderCustomAutomationRules();
  showToast("✓ Đã xóa quy tắc tự động hóa");
}

function testCustomAutomationRule(ruleId) {
  const rule = customAutomationRules.find(r => r.id === ruleId);
  if (!rule) return;
  const sampleCtx = {
    title: rule.keyword ? `Kiểm tra ${rule.keyword}` : "Đầu việc thử nghiệm quy tắc",
    project_id: state.projects[0]?.id || "p-1",
    pic: "Bryan"
  };
  executeSingleAutomationRule(rule, sampleCtx, true);
  showToast(`⚡ Đã chạy thử quy tắc "${rule.name}"`);
}

function executeSingleAutomationRule(rule, ctx, isManualTest = false) {
  const textToMatch = `${ctx.title || ''} ${ctx.reason || ''} ${ctx.merchantName || ''}`.toLowerCase();
  if (!isManualTest && rule.keyword && !textToMatch.includes(rule.keyword.toLowerCase())) {
    return false;
  }

  const d = new Date(getTodayIsoDate() + "T00:00:00");
  d.setDate(d.getDate() + 1);
  const tomorrowStr = d.toISOString().slice(0, 10);

  if (rule.action === "SET_PRIORITY_URGENT" && ctx.taskObj) {
    ctx.taskObj.priority = "KHẨN CẤP";
  } else if (rule.action === "CREATE_FOLLOWUP_TASK") {
    const prefix = rule.payload || "Theo dõi tiếp";
    const newTask = {
      id: "t-auto-" + Date.now().toString().slice(-4),
      type: "COMMERCIAL",
      project_id: ctx.project_id || state.projects[0]?.id || "",
      title: `${prefix}: ${ctx.title || ctx.reason || 'Công việc mới'}`,
      pic: ctx.pic || "Bryan",
      stage: "STAGE_TODO",
      priority: "CAO",
      due_date: tomorrowStr,
      is_overdue: false
    };
    state.tasks.unshift(newTask);
    saveStateStorage();
    updateAllKpis();
    renderTasksMainView();
    renderDashboardQuickTasks();
  } else if (rule.action === "CREATE_MEETING") {
    const mtTitle = rule.payload ? `${rule.payload} (${ctx.title || 'Auto'})` : `Rà soát: ${ctx.title || 'Công việc'}`;
    state.meetings.push({
      id: "mt-auto-" + Date.now().toString().slice(-4),
      date: tomorrowStr,
      time: "10:00",
      title: mtTitle,
      partner: ctx.merchantName || "Nội bộ",
      attendees: ctx.pic || "Bryan"
    });
    saveStateStorage();
    renderDashboardMeetings();
    if (typeof renderCalendarView === "function") renderCalendarView();
  } else if (rule.action === "COMPLETE_AND_GRADUATE") {
    if (typeof executeAutoGoLiveByName === "function") executeAutoGoLiveByName(ctx.title || "");
  } else if (rule.action === "LOG_AND_TOAST") {
    showToast(`⚡ ${rule.payload || rule.name}`);
  }

  rule.runCount = (rule.runCount || 0) + 1;
  rule.lastRun = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  saveCustomAutomationRules();
  addNotificationLog(`⚡ Tự động chạy "${rule.name}" cho "${ctx.title || ctx.reason || 'sự kiện'}"`);
  renderCustomAutomationRules();
  return true;
}

function runAutomationRules(triggerType, ctx = {}) {
  customAutomationRules
    .filter(r => r.enabled && r.trigger === triggerType)
    .forEach(r => executeSingleAutomationRule(r, ctx, false));
}

function renderCustomAutomationRules() {
  const list = document.getElementById("custom-automation-rules-list");
  const countEl = document.getElementById("custom-rules-count");
  if (countEl) countEl.textContent = customAutomationRules.length;
  if (!list) return;

  const triggerLabels = {
    COMMAND: "Khi gõ lệnh",
    TASK_CREATED: "Khi tạo đầu việc mới",
    TASK_DONE: "Khi hoàn tất đầu việc",
    PROJECT_BLOCKED: "Khi dự án gắn vướng mắc",
    MEETING_CREATED: "Khi thêm lịch họp mới"
  };
  const actionLabels = {
    COMPLETE_AND_GRADUATE: "Xong 18 bước & Chuyển sang Chuỗi",
    SET_PRIORITY_URGENT: "Nâng mức Khẩn cấp",
    CREATE_FOLLOWUP_TASK: "Tạo đầu việc nối tiếp",
    CREATE_MEETING: "Thêm lịch họp (+1 ngày)",
    LOG_AND_TOAST: "Ghi nhật ký & Nhắc nổi"
  };

  if (customAutomationRules.length === 0) {
    list.innerHTML = `<div class="text-xs text-slate-400 py-6 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200">Chưa có quy tắc nào. Hãy chọn mẫu nhanh hoặc tự tạo ở khung trên!</div>`;
    return;
  }

  list.innerHTML = customAutomationRules.map(r => `
    <div class="p-4 rounded-2xl border ${r.enabled ? 'border-slate-200 bg-white' : 'border-slate-200 bg-slate-50 opacity-70'} flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition">
      <div class="space-y-1 min-w-0">
        <div class="flex items-center gap-2 flex-wrap">
          <span class="w-2 h-2 rounded-full ${r.enabled ? 'bg-emerald-500' : 'bg-slate-400'}"></span>
          <span class="text-xs font-bold text-slate-900">${r.name}</span>
          <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600">Đã chạy ${r.runCount || 0} lần${r.lastRun ? ' • ' + r.lastRun : ''}</span>
        </div>
        <div class="text-[11px] text-slate-500 flex items-center flex-wrap gap-1.5">
          <span class="px-2 py-0.5 rounded bg-teal-50 text-teal-800 font-semibold">${triggerLabels[r.trigger] || r.trigger}</span>
          ${r.keyword ? `<span>→ Chứa "<b class="text-slate-700">${r.keyword}</b>"</span>` : ''}
          <span>→</span>
          <span class="px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 font-semibold">${actionLabels[r.action] || r.action}</span>
          ${r.payload ? `<span class="text-slate-400">(${r.payload})</span>` : ''}
        </div>
      </div>
      <div class="flex items-center gap-2 shrink-0 text-xs">
        <button type="button" onclick="testCustomAutomationRule('${r.id}')" class="h-7 inline-flex items-center px-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-transparent rounded-xl font-bold transition whitespace-nowrap">Chạy thử</button>
        <button type="button" onclick="toggleCustomAutomationRule('${r.id}')" class="h-7 inline-flex items-center px-2.5 ${r.enabled ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-200 text-slate-600 border border-transparent'} rounded-xl font-bold transition whitespace-nowrap">${r.enabled ? 'Đang bật' : 'Đang tắt'}</button>
        <button type="button" onclick="deleteCustomAutomationRule('${r.id}')" class="h-7 w-7 inline-flex items-center justify-center text-slate-400 hover:text-rose-600 rounded-lg transition" title="Xóa quy tắc">
          <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
        </button>
      </div>
    </div>
  `).join('');
  lucide.createIcons();
}

;

/* === js/undo-engine.js === */
// -------------------------------------------------------------
// UNIVERSAL UNDO ENGINE & LINEAR/PIPEDRIVE TOAST NOTIFICATION
// -------------------------------------------------------------

const UNDO_WINDOW_MS = 6000;
const UNDO_STACK_MAX = 10;

const UndoStack = [];
let undoWindowActive = false;
let toastTimerId = null;
let toastStartedAt = 0;
let toastRemainingMs = UNDO_WINDOW_MS;
let toastHovered = false;

function cloneUndoData(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function getToastElements() {
  return {
    toast: document.getElementById("toast"),
    msg: document.getElementById("toast-message"),
    undoBtn: document.getElementById("toast-undo-btn"),
    bar: document.getElementById("toast-countdown-bar")
  };
}

function startToastCountdown(durationMs) {
  const { bar } = getToastElements();
  clearTimeout(toastTimerId);
  toastStartedAt = Date.now();
  toastRemainingMs = durationMs;

  if (bar) {
    bar.style.transition = "none";
    const pct = Math.max(0, Math.min(100, (durationMs / UNDO_WINDOW_MS) * 100));
    bar.style.width = `${pct}%`;
    // Force reflow so transition runs smoothly
    void bar.offsetWidth;
    bar.style.transition = `width ${durationMs}ms linear`;
    bar.style.width = "0%";
  }

  toastTimerId = setTimeout(() => {
    hideToast();
  }, durationMs);
}

function pauseToastCountdown() {
  if (!toastTimerId || toastHovered) return;
  toastHovered = true;
  clearTimeout(toastTimerId);
  toastTimerId = null;
  const elapsed = Date.now() - toastStartedAt;
  toastRemainingMs = Math.max(200, toastRemainingMs - elapsed);

  const { bar } = getToastElements();
  if (bar) {
    const pct = Math.max(0, Math.min(100, (toastRemainingMs / UNDO_WINDOW_MS) * 100));
    bar.style.transition = "none";
    bar.style.width = `${pct}%`;
  }
}

function resumeToastCountdown() {
  if (!toastHovered) return;
  toastHovered = false;
  const { toast } = getToastElements();
  if (!toast || toast.classList.contains("opacity-0")) return;
  startToastCountdown(toastRemainingMs);
}

function hideToast() {
  const { toast, undoBtn, bar } = getToastElements();
  clearTimeout(toastTimerId);
  toastTimerId = null;
  toastHovered = false;
  undoWindowActive = false;
  if (toast) {
    toast.classList.remove("opacity-100");
    toast.classList.add("opacity-0", "pointer-events-none");
  }
  if (undoBtn) undoBtn.classList.add("hidden");
  if (bar) {
    bar.style.transition = "none";
    bar.style.width = "0%";
  }
}

function dismissToast() {
  const { toast } = getToastElements();
  if (toast) {
    toast.classList.remove("opacity-100");
    toast.classList.add("opacity-0", "pointer-events-none");
  }
  undoWindowActive = false;
}

// Ghi đè showToast toàn cục để hỗ trợ cả thông báo thường lẫn thông báo có [Hoàn tác ↩]
function showToast(message, isError = false, enableUndo = false) {
  const { toast, msg, undoBtn } = getToastElements();
  if (!toast || !msg) return;

  msg.textContent = message;
  toast.style.borderColor = isError ? "#991B1B" : "#323A46";

  if (undoBtn) {
    if (enableUndo && UndoStack.length > 0) {
      undoBtn.classList.remove("hidden");
      undoWindowActive = true;
    } else {
      undoBtn.classList.add("hidden");
      undoWindowActive = false;
    }
  }

  toast.classList.remove("opacity-0", "pointer-events-none");
  toast.classList.add("opacity-100");
  toastHovered = false;
  startToastCountdown(enableUndo ? UNDO_WINDOW_MS : 2000);
}

// Đẩy Action Snapshot vào UndoStack (LIFO, tối đa 10)
function pushUndoAction({ module, action_type, entity_id, display_label, context_label, before, after, toastMessage }) {
  const snapshot = {
    action_id: `ACT_${new Date().toISOString().slice(0, 10).replace(/-/g, "")}_${Date.now().toString().slice(-5)}`,
    module,
    action_type,
    entity_id,
    display_label: display_label || "",
    context_label: context_label || "",
    created_at: new Date().toISOString(),
    snapshot: {
      before: cloneUndoData(before),
      after: cloneUndoData(after)
    }
  };

  UndoStack.push(snapshot);
  if (UndoStack.length > UNDO_STACK_MAX) {
    UndoStack.shift();
  }

  if (toastMessage) {
    showToast(toastMessage, false, true);
  }
  return snapshot;
}

// Kích hoạt Hoàn Tác (Ctrl+Z / Cmd+Z hoặc bấm nút [Hoàn tác ↩])
function performGlobalUndo() {
  if (!undoWindowActive || UndoStack.length === 0) return false;

  const lastAction = UndoStack.pop();
  if (!lastAction) return false;

  const { module, snapshot } = lastAction;
  const before = snapshot.before;

  if (module === "DEPLOYMENT_STEP") {
    const ob = onboardingList.find(o => o.id === before.obId);
    if (ob) {
      ob.tasks = cloneUndoData(before.tasks);
      ob.project_start_date = before.project_start_date || null;
      ob.current_stage = before.current_stage || "LEGAL_AND_CMS";
      ob.progress_rate = before.progress_rate || 0;
      ob.completed_steps = before.completed_steps || 0;
      if (typeof computeAttioProjectRollup === "function") computeAttioProjectRollup(ob);
      if (typeof saveOnboardingStorage === "function") saveOnboardingStorage();
      if (typeof renderOnboardingView === "function") renderOnboardingView();
      if (typeof updateAllKpis === "function") updateAllKpis();
      if (typeof renderDashboardOnboardingSummary === "function") renderDashboardOnboardingSummary();
    }
  } else if (module === "TODO") {
    state.tasks = cloneUndoData(before.tasks);
    if (typeof syncAllAfterTaskChange === "function") {
      syncAllAfterTaskChange(null);
    } else {
      if (typeof saveStateStorage === "function") saveStateStorage();
      if (typeof updateAllKpis === "function") updateAllKpis();
      if (typeof renderTasksMainView === "function") renderTasksMainView();
      if (typeof renderDashboardQuickTasks === "function") renderDashboardQuickTasks();
    }
  } else if (module === "CALENDAR") {
    state.meetings = cloneUndoData(before.meetings);
    if (typeof saveStateStorage === "function") saveStateStorage();
    if (typeof renderDashboardMeetings === "function") renderDashboardMeetings();
    if (typeof renderCalendarView === "function") renderCalendarView();
    if (typeof updateNotificationDot === "function") updateNotificationDot();
  } else if (module === "BLOCKER") {
    state.projects = cloneUndoData(before.projects);
    if (typeof saveStateStorage === "function") saveStateStorage();
    if (typeof updateAllKpis === "function") updateAllKpis();
    if (typeof renderDashboardBlockers === "function") renderDashboardBlockers();
    if (typeof renderMerchantWorkspaceBody === "function") renderMerchantWorkspaceBody();
    if (typeof updateNotificationDot === "function") updateNotificationDot();
  }

  if (typeof addNotificationLog === "function") {
    addNotificationLog(`↩ Đã hoàn tác: ${lastAction.display_label || lastAction.module}`);
  }
  showToast("Đã hoàn tác thao tác vừa thực hiện.", false, false);
  return true;
}

// Bộ lắng nghe phím tắt toàn cục Ctrl+Z / Cmd+Z (với Input Shielding)
function handleGlobalUndoKeyDown(event) {
  const isUndoCombo = (event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === "z";
  if (!isUndoCombo) return;

  const activeEl = document.activeElement;
  if (activeEl) {
    const tag = activeEl.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || activeEl.isContentEditable) {
      return; // Input Shielding: nhường Ctrl+Z cho trình duyệt hoàn tác chữ đang gõ
    }
  }

  if (undoWindowActive && UndoStack.length > 0) {
    event.preventDefault();
    performGlobalUndo();
  }
}

window.addEventListener("keydown", handleGlobalUndoKeyDown);

window.addEventListener("DOMContentLoaded", () => {
  const { toast } = getToastElements();
  if (toast) {
    toast.addEventListener("mouseenter", pauseToastCountdown);
    toast.addEventListener("mouseleave", resumeToastCountdown);
  }
});

;

/* === js/vetting.js === */
// -------------------------------------------------------------
// 12B. PARTNER VETTING ENGINE (THẨM ĐỊNH ĐỐI TÁC PRE-B1 & EMAIL JTRUE)
// -------------------------------------------------------------
const VETTING_CONDITIONAL_INDUSTRIES = [
  {
    id: "EDU",
    label: "Lĩnh vực giáo dục (Trung tâm Anh ngữ, trường học, đào tạo)",
    keywords: ["giao duc", "anh ngu", "ngoai ngu", "trung tam", "truong hoc", "mam non", "dao tao", "tieng anh", "ielts", "steam", "gia su"],
    docs: [
      "Quyết Định Thành Lập (văn bản riêng hoặc thể hiện trên Giấy CN Đầu Tư)",
      "Giấy Phép Hoạt Động Giáo Dục tại từng địa điểm kinh doanh"
    ]
  },
  {
    id: "ONLINE_EDU",
    label: "Dạy học online / EdTech trực tuyến",
    keywords: ["day hoc online", "edtech", "khoa hoc online", "hoc truc tuyen", "e-learning", "elearning"],
    docs: [
      "Giấy Phép Hoạt Động Giáo Dục",
      "Hợp đồng mẫu với Khách hàng / Học viên",
      "Chính sách dịch vụ & Mẫu hóa đơn phát hành"
    ]
  },
  {
    id: "FNB",
    label: "Dịch vụ nhà hàng / Ăn uống (F&B)",
    keywords: ["nha hang", "an uong", "f&b", "fnb", "quan an", "ca phe", "cafe", "tra sua", "bakery", "banh", "lau", "nuong", "bistro", "com", "pho"],
    docs: [
      "Giấy Chứng Nhận Vệ Sinh An Toàn Thực Phẩm (VSATTP)",
      "Thông Báo / Giấy Phép Tiêu Dùng Rượu Tại Chỗ (nếu có bán rượu)"
    ]
  },
  {
    id: "CVS",
    label: "Cửa hàng tiện lợi / Siêu thị mini",
    keywords: ["cua hang tien loi", "sieu thi", "mini mart", "minimart", "tap hoa", "bach hoa"],
    docs: [
      "Giấy Chứng Nhận VSATTP",
      "Giấy phép bán lẻ rượu (nếu có kinh doanh)",
      "Giấy phép bán lẻ thuốc lá (nếu có kinh doanh)"
    ]
  },
  {
    id: "HOTEL",
    label: "Dịch vụ Lưu trú (Khách sạn, Resort, Homestay)",
    keywords: ["luu tru", "khach san", "hotel", "resort", "homestay", "villa", "nha nghi"],
    docs: [
      "Giấy Chứng Nhận Đủ Điều Kiện Về An Ninh, Trật Tự",
      "Giấy Phép Phòng Cháy Chữa Cháy (PCCC)"
    ]
  },
  {
    id: "KARAOKE",
    label: "Dịch vụ Karaoke",
    keywords: ["karaoke"],
    docs: [
      "Giấy Chứng Nhận Đủ Điều Kiện Về An Ninh, Trật Tự",
      "Giấy Phép Hoạt Động Trong Lĩnh Vực Karaoke",
      "Giấy Chứng Nhận VSATTP (nếu có chế biến đồ ăn/thức uống)"
    ]
  },
  {
    id: "GAME",
    label: "Kinh doanh Trò chơi điện tử",
    keywords: ["tro choi dien tu", "game", "cyber", "net", "khu vui choi"],
    docs: [
      "Giấy chứng nhận đủ điều kiện hoạt động điểm cung cấp dịch vụ trò chơi điện tử công cộng"
    ]
  },
  {
    id: "GYM",
    label: "Dịch vụ phòng tập Gym / Fitness / Yoga",
    keywords: ["gym", "fitness", "yoga", "pilates", "the hinh", "the thao", "boi loi"],
    docs: [
      "Giấy Phép Đủ Điều Kiện Hoạt Động Thể Dục Thể Thao"
    ]
  },
  {
    id: "TIMESHARE",
    label: "Sở hữu kỳ nghỉ (Timeshare)",
    keywords: ["so huu ky nghi", "timeshare", "nghi duong"],
    docs: [
      "Kiểm tra Mã ngành phù hợp (thông thường mã 7990)",
      "Hợp đồng khung với KH (chính sách thẻ hội viên, thời gian sở hữu, giá, đặt phòng)",
      "Giấy phép đầu tư Dự Án + Tiến độ xây dựng & hình ảnh thực tế / văn phòng mở bán",
      "Hợp đồng cấp quyền khai thác kinh doanh (thời gian hiệu lực, chính sách phí)"
    ]
  },
  {
    id: "CONSTRUCTION",
    label: "Tư vấn, giám sát, thi công công trình xây dựng",
    keywords: ["xay dung", "thi cong", "giam sat", "tu van cong trinh", "kien truc"],
    docs: [
      "Chứng chỉ năng lực hoạt động xây dựng"
    ]
  },
  {
    id: "HOSPITAL",
    label: "Bệnh viện / Phòng khám / Nha khoa",
    keywords: ["benh vien", "phong kham", "nha khoa", "y te", "da khoa", "san khoa", "mat"],
    docs: [
      "Giấy Phép Khám Chữa Bệnh tại từng địa điểm đăng ký kinh doanh"
    ]
  },
  {
    id: "PHARMA",
    label: "Kinh doanh Dược phẩm / Nhà thuốc",
    keywords: ["duoc", "nha thuoc", "thuoc tay", "pharmacy", "duoc pham"],
    docs: [
      "Giấy chứng nhận đủ điều kiện kinh doanh Dược"
    ]
  },
  {
    id: "MASSAGE",
    label: "Dịch vụ Massage thư giãn",
    keywords: ["massage", "xoa bop", "bam huyet"],
    docs: [
      "Giấy Chứng Nhận Đủ Điều Kiện Về An Ninh, Trật Tự",
      "Giấy Phép Phòng Cháy Chữa Cháy (PCCC)"
    ]
  },
  {
    id: "SPA_SURGERY",
    label: "Thẩm mỹ viện (có phẫu thuật thẩm mỹ)",
    keywords: ["phau thuat tham my", "tham my vien phau thuat", "benh vien tham my"],
    docs: [
      "Giấy Phép Khám Chữa Bệnh tại địa điểm đăng ký kinh doanh",
      "Giấy Chứng Nhận Đủ Điều Kiện Về An Ninh, Trật Tự"
    ]
  },
  {
    id: "SPA_NON_SURGERY",
    label: "Thẩm mỹ viện / Spa (xăm môi, mày, xâm lấn không phẫu thuật)",
    keywords: ["tham my", "spa", "xam moi", "phun xam", "lam dep", "cham soc da"],
    docs: [
      "Giấy Phép Khám Chữa Bệnh tại địa điểm đăng ký kinh doanh (nếu có xâm lấn)"
    ]
  },
  {
    id: "INSURANCE",
    label: "Lĩnh vực Bảo hiểm",
    keywords: ["bao hiem", "insurance"],
    docs: [
      "Quyết Định Thành Lập Của Bộ Tài Chính",
      "Giấy chứng nhận đăng ký thuế"
    ]
  },
  {
    id: "TRAVEL",
    label: "Dịch vụ Du lịch lữ hành",
    keywords: ["du lich", "lu hanh", "tour", "travel"],
    docs: [
      "Giấy Phép Kinh Doanh Dịch Vụ Lữ Hành Nội Địa / Quốc Tế"
    ]
  },
  {
    id: "TRANSPORT",
    label: "Dịch vụ vận tải bằng ô tô, container",
    keywords: ["van tai", "logistics", "chuyen phat", "van chuyen", "container", "xe khach"],
    docs: [
      "Giấy Phép KD vận tải bằng xe ô tô",
      "Giấy phép vận chuyển hàng hóa nguy hiểm (nếu có)"
    ]
  },
  {
    id: "POSTAL",
    label: "Dịch vụ thư có địa chỉ nhận (Bưu chính)",
    keywords: ["buu chinh", "thu tin", "chuyen phat nhanh"],
    docs: [
      "Giấy phép bưu chính (trong nước / nước ngoài)"
    ]
  },
  {
    id: "COSMETICS",
    label: "Mỹ phẩm (do DN tự sản xuất và bán)",
    keywords: ["san xuat my pham", "my pham tu san xuat"],
    docs: [
      "Giấy Chứng Nhận Đủ Điều Kiện Sản Xuất Mỹ Phẩm",
      "Giấy Công Bố Chất Lượng Sản Phẩm"
    ]
  },
  {
    id: "RETAIL_ALCOHOL",
    label: "Bán lẻ rượu",
    keywords: ["ban le ruou", "cua hang ruou", "ruou vang"],
    docs: [
      "Giấy Phép Bán Lẻ Rượu"
    ]
  },
  {
    id: "WHOLESALE_ALCOHOL",
    label: "Bán buôn rượu",
    keywords: ["ban buon ruou", "phan phoi ruou"],
    docs: [
      "Giấy Phép Bán Buôn Rượu"
    ]
  },
  {
    id: "BAR_PUB",
    label: "Quán bar / Pub (bán rượu uống tại chỗ)",
    keywords: ["bar", "pub", "lounge", "club"],
    docs: [
      "Thông Báo / Giấy Phép Tiêu Dùng Rượu Tại Chỗ",
      "Giấy Chứng Nhận VSATTP (nếu có chế biến đồ ăn/thức uống)",
      "Giấy Phép PCCC"
    ]
  },
  {
    id: "EVENT_TICKET",
    label: "Tổ chức bán vé sự kiện",
    keywords: ["su kien", "ban ve", "event", "concert", "show"],
    docs: [
      "Giấy phép tổ chức sự kiện"
    ]
  },
  {
    id: "FDI",
    label: "Đối tác có vốn đầu tư nước ngoài (FDI)",
    keywords: ["nuoc ngoai", "fdi", "von dau tu nuoc ngoai"],
    docs: [
      "Giấy chứng nhận đăng ký đầu tư",
      "Giấy phép kinh doanh bán lẻ hàng hóa"
    ]
  }
];

function normalizeVettingText(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

function matchVettingIndustry(industryText) {
  const norm = normalizeVettingText(industryText);
  if (!norm) return null;

  // Exact label match first
  const exact = VETTING_CONDITIONAL_INDUSTRIES.find(ind => normalizeVettingText(ind.label) === norm);
  if (exact) return exact;

  // Keyword match (longest keyword wins)
  let bestMatch = null;
  let bestLen = 0;
  VETTING_CONDITIONAL_INDUSTRIES.forEach(ind => {
    ind.keywords.forEach(kw => {
      if (norm.includes(kw) && kw.length > bestLen) {
        bestLen = kw.length;
        bestMatch = ind;
      }
    });
  });
  return bestMatch;
}

function buildVettingChecklist(ob) {
  const channel = String(ob?.channel || "POS");
  const hasPos = channel.includes("POS");
  const hasOnline = channel.includes("PAYLINK") || channel.includes("PGW");
  const matchedInd = matchVettingIndustry(ob?.industry || "");

  const items = [
    {
      id: "vet-invoice",
      stt: 1,
      group: "COMMON",
      title: "Hóa đơn bán hàng / hóa đơn GTGT của đơn hàng",
      detail: "Cung cấp 1–2 mẫu hóa đơn bán hàng / hóa đơn GTGT thực tế đang sử dụng.",
      detailsList: ["Cung cấp 1–2 mẫu hóa đơn bán hàng / hóa đơn GTGT thực tế đang sử dụng"]
    },
    {
      id: "vet-dkkd",
      stt: 2,
      group: "COMMON",
      title: "Giấy tờ pháp lý liên quan đến đăng ký kinh doanh:",
      detail: "Giấy chứng nhận đăng ký doanh nghiệp; Giấy chứng nhận đăng ký Chi Nhánh / ĐĐKD (nếu có).",
      detailsList: [
        "Giấy chứng nhận đăng ký doanh nghiệp",
        "Giấy chứng nhận đăng ký Chi Nhánh / ĐĐKD (nếu có)"
      ]
    },
    {
      id: "vet-bank-pic",
      stt: 3,
      group: "COMMON",
      title: "Số tài khoản ngân hàng và các thông tin đầu mối xử lý các đầu việc",
      detail: "(Chi tiết comment trong PL / file thông tin đối tác)",
      detailsList: ["(Chi tiết comment trong Phụ Lục / file thông tin đối tác)"]
    },
    {
      id: "vet-vneid-org",
      stt: 4,
      group: "COMMON",
      title: "Số định danh Doanh Nghiệp",
      detail: "Tra cứu khi Người ĐDPL hoặc Kế toán trưởng vào App VNeID → mục Định danh Tổ Chức.",
      detailsList: [
        "Có thể tra cứu khi Người đại diện pháp luật hoặc Kế toán trưởng tra cứu trong VNeID (mục Định danh Tổ Chức)"
      ]
    },
    {
      id: "vet-rep",
      stt: 5,
      group: "COMMON",
      title: "Thông tin người ký kết hợp đồng (chính là Người đại diện theo pháp luật):",
      detail: "CMND/CCCD, Số định danh (VNeID), SĐT, địa chỉ thường trú & hiện tại.",
      detailsList: [
        "CMND / CCCD",
        "Số định danh (tra cứu trên App VNeID)",
        "Số điện thoại liên hệ",
        "Địa chỉ nơi ở thường trú & hiện tại",
        "Giấy Ủy Quyền (nếu người ký không phải Người ĐDPL)"
      ]
    },
    {
      id: "vet-chief-acc",
      stt: 6,
      group: "COMMON",
      title: "Thông tin Kế toán trưởng (hoặc Người phụ trách Kế toán):",
      detail: "Hình chụp CCCD/CMND, SĐT, Hợp đồng lao động hoặc Giấy bổ nhiệm chức vụ.",
      detailsList: [
        "Hình chụp CCCD / CMND",
        "Số điện thoại",
        "Hợp đồng lao động hoặc Giấy bổ nhiệm chức vụ Kế toán trưởng (che thông tin lương/thưởng/...)"
      ]
    }
  ];

  let nextStt = 7;
  if (hasPos) {
    items.push({
      id: "vet-pos-photos",
      stt: nextStt++,
      group: "CHANNEL",
      title: "03 hình chụp tại các cơ sở (Kênh POS):",
      detail: "01 hình góc nghiêng mặt tiền, 01 hình không gian bên trong, 01 hình quầy thu ngân.",
      detailsList: [
        "01 hình góc nghiêng mặt tiền (rõ bảng hiệu & địa chỉ)",
        "01 hình không gian bên trong",
        "01 hình quầy thu ngân"
      ]
    });
  }
  if (hasOnline) {
    items.push({
      id: "vet-online-bct",
      stt: nextStt++,
      group: "CHANNEL",
      title: "Hồ sơ kênh thanh toán trực tuyến (Paylink / PGW):",
      detail: "03 hình chụp văn phòng/kho hàng & Link đã thông báo Bộ Công Thương (online.gov.vn).",
      detailsList: [
        "03 hình chụp văn phòng đại diện / kho hàng đang hoạt động",
        "Link đã thông báo Bộ Công Thương của Website/App triển khai hợp tác (online.gov.vn)"
      ]
    });
  }
  if (matchedInd) {
    items.push({
      id: `vet-ind-${matchedInd.id}`,
      stt: nextStt++,
      group: "INDUSTRY",
      industryLabel: matchedInd.label,
      title: `Giấy phép ngành nghề có điều kiện (${matchedInd.label}):`,
      detail: matchedInd.docs.join("; "),
      detailsList: matchedInd.docs,
      docs: matchedInd.docs
    });
  }

  return items;
}

function previewOnboardingIndustryDocs() {
  const input = document.getElementById("ob-industry");
  const box = document.getElementById("ob-industry-preview");
  if (!input || !box) return;
  const val = input.value.trim();
  if (!val) {
    box.classList.add("hidden");
    box.innerHTML = "";
    return;
  }
  const matched = matchVettingIndustry(val);
  box.classList.remove("hidden");
  if (matched) {
    box.className = "p-2.5 rounded-xl border border-amber-200 bg-amber-50/70 text-amber-900 text-[11px] space-y-1";
    box.innerHTML = `
      <div class="font-bold flex items-center gap-1.5">
        <span>🛡️ Ngành có điều kiện:</span>
        <span class="text-amber-800">${matched.label}</span>
      </div>
      <ul class="list-disc pl-4 space-y-0.5 text-[10px] text-amber-800">
        ${matched.docs.map(d => `<li>${d}</li>`).join("")}
      </ul>
    `;
  } else {
    box.className = "p-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-600 text-[11px]";
    box.innerHTML = `<span>Ngành nghề thông thường — áp dụng bộ hồ sơ pháp lý chuẩn Payoo.</span>`;
  }
}

function toggleVettingCheckItem(obId, itemId) {
  const ob = onboardingList.find(o => o.id === obId);
  if (!ob) return;
  if (!Array.isArray(ob.vetting_done_ids)) ob.vetting_done_ids = [];
  const idx = ob.vetting_done_ids.indexOf(itemId);
  if (idx >= 0) ob.vetting_done_ids.splice(idx, 1);
  else ob.vetting_done_ids.push(itemId);
  saveOnboardingStorage();
  renderOnboardingView();
}

function approveVettingToSop(obId) {
  const ob = onboardingList.find(o => o.id === obId);
  if (!ob) return;
  ob.vetting_status = "APPROVED";
  saveOnboardingStorage();
  if (typeof setOnboardingViewMode === "function") setOnboardingViewMode("SOP");
  else renderOnboardingView();
  showToast(`✓ Đã duyệt thẩm định ${ob.merchant_name} — Chuyển sang B1 Làm Hợp Đồng!`);
}

function buildJtrueEmailContent(ob) {
  const brand = (ob.brand_name || ob.merchant_name || "ĐỐI TÁC").toUpperCase();
  const contact = (ob.contact_name || "").trim() || "Anh/Chị";
  const ch = String(ob.channel || "POS");
  const hasPos = ch.includes("POS");
  const hasOnline = ch.includes("PAYLINK") || ch.includes("PGW");

  const scopeDesc = hasPos && hasOnline
    ? "Thiết bị thanh toán (POS) đặt tại các Quầy và Cổng thanh toán trực tuyến / Paylink."
    : (hasOnline ? "Cổng thanh toán trực tuyến (PGW) / Link thanh toán (Paylink)." : "Thiết bị thanh toán (POS) đặt tại các Quầy.");

  const checklist = buildVettingChecklist(ob);
  const subject = `[${brand}-PAYOO] BỘ HỢP ĐỒNG CUNG ỨNG DỊCH VỤ`;

  const tableRowsHtml = checklist.map(item => {
    const lines = Array.isArray(item.detailsList) && item.detailsList.length > 0 ? item.detailsList : [item.detail];
    const linesHtml = lines.map(l => `<div style="margin-top:2px;">- ${l}</div>`).join("");
    return `
    <tr>
      <td style="border:1px solid #CBD5E1;padding:8px 10px;text-align:center;font-weight:bold;vertical-align:top;">${item.stt}</td>
      <td style="border:1px solid #CBD5E1;padding:8px 10px;vertical-align:top;">
        <div style="font-weight:bold;color:#0F172A;">${item.title}</div>
        <div style="font-size:12px;color:#334155;margin-top:4px;line-height:1.5;">${linesHtml}</div>
      </td>
    </tr>
  `;
  }).join("");

  const html = `
<div style="font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.55;color:#111827;">
  <p><strong><em>Dear ${contact} và ${brand} teams,</em></strong></p>
  <p>Em gửi <strong>Bộ Hợp Đồng</strong> hợp tác dịch vụ thanh toán${ob.tax_code ? ` (MST: <strong>${ob.tax_code}</strong>)` : ''}, bên dưới là mô tả cấu trúc <strong>Bộ Hợp Đồng</strong> để anh/chị review nhanh:</p>
  <ul>
    <li><strong><u>Hợp Đồng Cung ứng Dịch vụ</u></strong>
      <ul>
        <li>Các thuật ngữ được sử dụng trong Hợp Đồng.</li>
        <li>Quyền và nghĩa vụ của các Bên.</li>
      </ul>
    </li>
    <li><strong><u>PL01: Phạm vi hợp tác</u></strong>
      <ul>
        <li>Mô tả phạm vi hợp tác giữa 02 Bên: ${scopeDesc}</li>
        <li>Phương thức thanh toán: Thẻ, QRCode và e-Voucher, Trả góp, BNPL.</li>
      </ul>
    </li>
    <li><strong><u>PL02: Phí dịch vụ</u></strong>
      <ul>
        <li>Mô tả Phí xử lý thanh toán: Thẻ, QRCode, và e-Voucher.</li>
        <li>Mô tả phí duy trì dựa trên doanh thu tối thiểu/tháng và các phí khác như báo giá của Payoo.</li>
      </ul>
    </li>
    <li><strong><u>PL03: Quy định đối soát và thanh quyết toán</u></strong>
      <ul>
        <li>Ngày thực hiện đối soát: gọi là ngày N (ngày làm việc), đối soát dữ liệu thanh toán phát sinh trong ngày N-1.</li>
        <li>Payoo chuyển Tiền dịch vụ (tiền thu từ Khách Hàng) cho Đối Tác trong ngày N sau khi đối soát.</li>
        <li>Đối soát tháng: trong 05 ngày đầu tiên hàng tháng, Payoo gửi dữ liệu chốt đối soát, trong vòng 02 ngày tiếp theo Đối Tác xác nhận. Chậm nhất ngày 07 hàng tháng, Payoo xuất hoá đơn.</li>
        <li>Phí dịch vụ sẽ được hệ thống Payoo thu tự động ngay sau giao dịch thành công.</li>
        <li>Thời gian xử lý giao dịch lệch tối đa 03 ngày, sau đó 02 Bên trao đổi hướng xử lý và thanh toán trong kỳ đối soát tiếp theo.</li>
      </ul>
    </li>
    <li><strong><u>PL04: Địa điểm triển khai</u></strong>
      <ul><li>Triển khai dịch vụ tại các cơ sở đang hoạt động.</li></ul>
    </li>
    <li><strong><u>PL01.01: Quy Định Bảo Đảm Thực Hiện Hợp Đồng</u></strong></li>
  </ul>
  <p>Nhờ anh/chị <strong>review qua Bộ Hợp Đồng và cho em các thông tin còn thiếu trong HĐ</strong>, nếu có thắc mắc cần trao đổi thêm thì liên hệ với Em nhé.</p>
  <p>Đồng thời Payoo gửi kèm <strong>Bộ Chính Sách</strong>, đây là tài liệu hướng dẫn quý công ty sử dụng dịch vụ thanh toán theo quy định - yêu cầu không chỉnh sửa.</p>
  <p><strong>${brand} đồng ý Bộ Hợp Đồng</strong> vui lòng xác nhận qua mail và cung cấp thông tin/giấy tờ <strong><em>(hình chụp/bản scan màu/photo công chứng còn hiệu lực)</em></strong> để em tiến hành trình ký:</p>
  <table style="border-collapse:collapse;width:100%;max-width:720px;margin:10px 0;font-size:13px;">
    <thead>
      <tr style="background-color:#0F2C59;color:#FFFFFF;">
        <th style="border:1px solid #0F2C59;padding:8px 10px;width:54px;text-align:center;">STT</th>
        <th style="border:1px solid #0F2C59;padding:8px 10px;text-align:left;">Giấy tờ cần cung cấp</th>
      </tr>
    </thead>
    <tbody>
      ${tableRowsHtml}
    </tbody>
  </table>
  <p>Em cảm ơn !!</p>
</div>`.trim();

  const plainDocs = checklist.map(i => {
    const lines = Array.isArray(i.detailsList) && i.detailsList.length > 0 ? i.detailsList : [i.detail];
    return `${i.stt}. ${i.title}\n${lines.map(l => `   - ${l}`).join("\n")}`;
  }).join("\n");
  const plainText = [
    `Dear ${contact} và ${brand} teams,`,
    ``,
    `Em gửi Bộ Hợp Đồng hợp tác dịch vụ thanh toán${ob.tax_code ? ` (MST: ${ob.tax_code})` : ''}, bên dưới là mô tả cấu trúc Bộ Hợp Đồng để anh/chị review nhanh:`,
    `- Hợp Đồng Cung ứng Dịch vụ: Thuật ngữ, Quyền & nghĩa vụ các Bên.`,
    `- PL01: Phạm vi hợp tác: ${scopeDesc} Phương thức: Thẻ, QRCode, e-Voucher, Trả góp, BNPL.`,
    `- PL02: Phí dịch vụ: Phí xử lý thanh toán & phí duy trì theo báo giá Payoo.`,
    `- PL03: Quy định đối soát & thanh quyết toán (ngày N đối soát N-1, xuất hóa đơn chậm nhất ngày 07).`,
    `- PL04: Địa điểm triển khai tại các cơ sở đang hoạt động.`,
    `- PL01.01: Quy Định Bảo Đảm Thực Hiện Hợp Đồng.`,
    ``,
    `${brand} đồng ý Bộ Hợp Đồng vui lòng xác nhận qua mail và cung cấp thông tin/giấy tờ (hình chụp/bản scan màu/photo công chứng còn hiệu lực) để em tiến hành trình ký:`,
    ``,
    plainDocs,
    ``,
    `Em cảm ơn !!`
  ].join("\n");

  return { subject, html, plainText };
}

let activeVettingEmailObId = null;

function openVettingEmailModal(obId) {
  const ob = onboardingList.find(o => o.id === obId);
  if (!ob) return;
  activeVettingEmailObId = obId;
  const { subject, html } = buildJtrueEmailContent(ob);
  const subEl = document.getElementById("vetting-email-subject");
  const bodyEl = document.getElementById("vetting-email-preview");
  if (subEl) subEl.value = subject;
  if (bodyEl) bodyEl.innerHTML = html;
  document.getElementById("modal-vetting-email")?.classList.remove("hidden");
  if (typeof lucide !== "undefined") lucide.createIcons();
}

function closeVettingEmailModal() {
  document.getElementById("modal-vetting-email")?.classList.add("hidden");
}

async function copyVettingEmailHtml() {
  const ob = onboardingList.find(o => o.id === activeVettingEmailObId);
  if (!ob) return;
  const { html, plainText } = buildJtrueEmailContent(ob);
  try {
    if (navigator.clipboard && typeof ClipboardItem !== "undefined") {
      const item = new ClipboardItem({
        "text/html": new Blob([html], { type: "text/html" }),
        "text/plain": new Blob([plainText], { type: "text/plain" })
      });
      await navigator.clipboard.write([item]);
      showToast("✓ Đã copy Email kèm Bảng Giấy Tờ (dán trực tiếp vào Gmail)!");
      return;
    }
  } catch (e) {}
  if (navigator.clipboard) {
    await navigator.clipboard.writeText(plainText).catch(() => {});
    showToast("✓ Đã copy nội dung Email!");
  }
}

function openVettingMailClient() {
  const ob = onboardingList.find(o => o.id === activeVettingEmailObId);
  if (!ob) return;
  const { subject, plainText } = buildJtrueEmailContent(ob);
  window.location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(plainText)}`;
}

;

/* === js/onboarding.js === */
// -------------------------------------------------------------
// 12. SOP ONBOARDING ENGINE & DRAG-AND-DROP KANBAN
// -------------------------------------------------------------
const SOP_CHANNELS = {
  POS: {
    label: "POS (15 bước)",
    steps: [
      { step_no: 1, key: "MAKE_CONTRACT", title: "Làm Hợp Đồng, Phụ Lục, BM01 và BM01.01", stage: "STAGE_LEGAL_CMS", dept: "Nội bộ" },
      { step_no: 2, key: "SUBMIT_CMS", title: "Trình CMS", stage: "STAGE_LEGAL_CMS", dept: "Nội bộ" },
      { step_no: 3, key: "TBP_APPROVE", title: "Nhờ Trưởng Bộ Phận (TBP) duyệt", stage: "STAGE_LEGAL_CMS", dept: "Duyệt" },
      { step_no: 4, key: "UPLOAD_PDF", title: "Đưa nội dung TBP duyệt vào BM01 và BM01.01, chuyển thành file PDF và up lên lại CMS 2 bản PDF", stage: "STAGE_LEGAL_CMS", dept: "Nội bộ" },
      { step_no: 5, key: "FC_APPROVE", title: "FC duyệt", stage: "STAGE_LEGAL_CMS", dept: "Duyệt" },
      { step_no: 6, key: "LC_APPROVE", title: "LC duyệt", stage: "STAGE_LEGAL_CMS", dept: "Duyệt" },
      { step_no: 7, key: "BGD_SIGN", title: "Gửi Ban Giám Đốc (BGĐ) ký tên và đóng mộc", stage: "STAGE_SIGN_HANDOVER", dept: "BGĐ" },
      { step_no: 8, key: "SEND_PARTNER", title: "Gửi đến Đối tác", stage: "STAGE_SIGN_HANDOVER", dept: "Đối tác" },
      { step_no: 9, key: "BM03_POS", title: "Làm BM_03 gửi mail ASM & Vận hành (Cấp máy SmartPOS)", stage: "STAGE_CONFIG_DEVICE", dept: "ASM" },
      { step_no: 10, key: "CONFIG_REQUEST", title: "Gửi mail Request Cấu Hình Mới xin thông số đối tác", stage: "STAGE_CONFIG_DEVICE", dept: "ASM" },
      { step_no: 11, key: "SETUP_ACCOUNT", title: "Gửi mail Cài đặt TK và lắp đặt TBTT (BM01, BM01.01, file payoopos)", stage: "STAGE_CONFIG_DEVICE", dept: "Nội bộ" },
      { step_no: 12, key: "DEVOPS_MAPPING", title: "Mail team DevOps mapping Cấu hình trả góp", stage: "STAGE_CONFIG_DEVICE", dept: "DevOps" },
      { step_no: 13, key: "ASM_BM01_SOFT", title: "ASM trả lại BM01 và BM01.01 có ký nháy ASM", stage: "STAGE_GOLIVE", dept: "ASM" },
      { step_no: 14, key: "TRAINING", title: "Request training", stage: "STAGE_GOLIVE", dept: "Nội bộ" },
      { step_no: 15, key: "SCAN_CONTRACT", title: "Gửi bản Scan Bộ Hợp Đồng", stage: "STAGE_GOLIVE", dept: "Nội bộ" }
    ]
  },
  POS_PAYLINK: {
    label: "POS & Paylink (18 bước)",
    steps: [
      { step_no: 1, key: "MAKE_CONTRACT", title: "Làm Hợp Đồng, Phụ Lục, BM01 và BM01.01", stage: "STAGE_LEGAL_CMS", dept: "Nội bộ" },
      { step_no: 2, key: "SUBMIT_CMS", title: "Trình CMS", stage: "STAGE_LEGAL_CMS", dept: "Nội bộ" },
      { step_no: 3, key: "TBP_APPROVE", title: "Nhờ Trưởng Bộ Phận (TBP) duyệt", stage: "STAGE_LEGAL_CMS", dept: "Duyệt" },
      { step_no: 4, key: "UPLOAD_PDF", title: "Đưa nội dung TBP duyệt vào BM01 và BM01.01, chuyển thành file PDF và up lên lại CMS 2 bản PDF", stage: "STAGE_LEGAL_CMS", dept: "Nội bộ" },
      { step_no: 5, key: "FC_APPROVE", title: "FC duyệt", stage: "STAGE_LEGAL_CMS", dept: "Duyệt" },
      { step_no: 6, key: "LC_APPROVE", title: "LC duyệt", stage: "STAGE_LEGAL_CMS", dept: "Duyệt" },
      { step_no: 7, key: "BGD_SIGN", title: "Gửi Ban Giám Đốc (BGĐ) ký tên và đóng mộc", stage: "STAGE_SIGN_HANDOVER", dept: "BGĐ" },
      { step_no: 8, key: "SEND_PARTNER", title: "Gửi đến Đối tác", stage: "STAGE_SIGN_HANDOVER", dept: "Đối tác" },
      { step_no: 9, key: "BM03_POS", title: "Làm BM_03 gửi mail ASM & Vận hành (Cấp máy SmartPOS)", stage: "STAGE_CONFIG_DEVICE", dept: "ASM" },
      { step_no: 10, key: "CONFIG_REQUEST", title: "Gửi mail Request Cấu Hình Mới xin thông số đối tác", stage: "STAGE_CONFIG_DEVICE", dept: "ASM" },
      { step_no: 11, key: "SETUP_ACCOUNT", title: "Gửi mail Cài đặt TK và lắp đặt TBTT (BM01, BM01.01, file payoopos)", stage: "STAGE_CONFIG_DEVICE", dept: "Nội bộ" },
      { step_no: 12, key: "CORE_GOLIVE", title: "Mail team core Go-live ShopID", stage: "STAGE_CONFIG_DEVICE", dept: "Core" },
      { step_no: 13, key: "SERVICE_FEE_5", title: "Mail mở Phí dịch vụ số 5 nếu đối tác cần", stage: "STAGE_CONFIG_DEVICE", dept: "Core" },
      { step_no: 14, key: "ASM_INSTALLMENT", title: "Mail gửi ASM cấu hình Phí trả góp lên Cổng", stage: "STAGE_CONFIG_DEVICE", dept: "ASM" },
      { step_no: 15, key: "DEVOPS_MAPPING", title: "Mail team DevOps mapping Cấu hình trả góp", stage: "STAGE_CONFIG_DEVICE", dept: "DevOps" },
      { step_no: 16, key: "ASM_BM01_SOFT", title: "ASM trả lại BM01 và BM01.01 có ký nháy ASM", stage: "STAGE_GOLIVE", dept: "ASM" },
      { step_no: 17, key: "TRAINING", title: "Request training", stage: "STAGE_GOLIVE", dept: "Nội bộ" },
      { step_no: 18, key: "SCAN_CONTRACT", title: "Gửi bản Scan Bộ Hợp Đồng", stage: "STAGE_GOLIVE", dept: "Nội bộ" }
    ]
  },
  POS_PGW: {
    label: "POS & PGW (18 bước)",
    steps: [
      { step_no: 1, key: "MAKE_CONTRACT", title: "Làm Hợp Đồng, Phụ Lục, BM01 và BM01.01", stage: "STAGE_LEGAL_CMS", dept: "Nội bộ" },
      { step_no: 2, key: "SUBMIT_CMS", title: "Trình CMS", stage: "STAGE_LEGAL_CMS", dept: "Nội bộ" },
      { step_no: 3, key: "TBP_APPROVE", title: "Nhờ Trưởng Bộ Phận (TBP) duyệt", stage: "STAGE_LEGAL_CMS", dept: "Duyệt" },
      { step_no: 4, key: "UPLOAD_PDF", title: "Đưa nội dung TBP duyệt vào BM01 và BM01.01, chuyển thành file PDF và up lên lại CMS 2 bản PDF", stage: "STAGE_LEGAL_CMS", dept: "Nội bộ" },
      { step_no: 5, key: "CORE_INTRO", title: "Mail team Core giới thiệu đối tác", stage: "STAGE_LEGAL_CMS", dept: "Core" },
      { step_no: 6, key: "FC_APPROVE", title: "FC duyệt", stage: "STAGE_LEGAL_CMS", dept: "Duyệt" },
      { step_no: 7, key: "LC_APPROVE", title: "LC duyệt", stage: "STAGE_LEGAL_CMS", dept: "Duyệt" },
      { step_no: 8, key: "BGD_SIGN", title: "Gửi Ban Giám Đốc (BGĐ) ký tên và đóng mộc", stage: "STAGE_SIGN_HANDOVER", dept: "BGĐ" },
      { step_no: 9, key: "SEND_PARTNER", title: "Gửi đến Đối tác", stage: "STAGE_SIGN_HANDOVER", dept: "Đối tác" },
      { step_no: 10, key: "PGW_UAT", title: "Nghiệm thu PGW", stage: "STAGE_SIGN_HANDOVER", dept: "Core" },
      { step_no: 11, key: "BM03_POS", title: "Làm BM03 gửi mail ASM", stage: "STAGE_CONFIG_DEVICE", dept: "ASM" },
      { step_no: 12, key: "CONFIG_REQUEST", title: "Gửi mail Request Cấu Hình Mới xin thông số (BM03)", stage: "STAGE_CONFIG_DEVICE", dept: "ASM" },
      { step_no: 13, key: "SETUP_ACCOUNT", title: "Gửi mail Cài đặt TK và lắp đặt TBTT (BM01, BM01.01, file payoopos)", stage: "STAGE_CONFIG_DEVICE", dept: "Nội bộ" },
      { step_no: 14, key: "CORE_GOLIVE", title: "Mail team core Go-live ShopID", stage: "STAGE_CONFIG_DEVICE", dept: "Core" },
      { step_no: 15, key: "DEVOPS_MAPPING", title: "Mail team DevOps mapping Cấu hình trả góp", stage: "STAGE_CONFIG_DEVICE", dept: "DevOps" },
      { step_no: 16, key: "ASM_BM01_SOFT", title: "ASM trả lại BM01 và BM01.01 có ký nháy ASM", stage: "STAGE_GOLIVE", dept: "ASM" },
      { step_no: 17, key: "TRAINING", title: "Request training", stage: "STAGE_GOLIVE", dept: "Nội bộ" },
      { step_no: 18, key: "SCAN_CONTRACT", title: "Gửi bản Scan Bộ Hợp Đồng", stage: "STAGE_GOLIVE", dept: "Nội bộ" }
    ]
  },
  PGW: {
    label: "PGW (19 bước)",
    steps: [
      { step_no: 1, key: "MAKE_CONTRACT", title: "Làm Hợp Đồng, Phụ Lục, BM01 và BM01.01", stage: "STAGE_LEGAL_CMS", dept: "Nội bộ" },
      { step_no: 2, key: "SUBMIT_CMS", title: "Trình CMS", stage: "STAGE_LEGAL_CMS", dept: "Nội bộ" },
      { step_no: 3, key: "TBP_APPROVE", title: "Nhờ Trưởng Bộ Phận (TBP) duyệt", stage: "STAGE_LEGAL_CMS", dept: "Duyệt" },
      { step_no: 4, key: "UPLOAD_PDF", title: "Đưa nội dung TBP duyệt vào BM01 và BM01.01, chuyển thành file PDF và up lên lại CMS 2 bản PDF", stage: "STAGE_LEGAL_CMS", dept: "Nội bộ" },
      { step_no: 5, key: "CORE_INTRO", title: "Mail team Core giới thiệu đối tác", stage: "STAGE_LEGAL_CMS", dept: "Core" },
      { step_no: 6, key: "FC_APPROVE", title: "FC duyệt", stage: "STAGE_LEGAL_CMS", dept: "Duyệt" },
      { step_no: 7, key: "LC_APPROVE", title: "LC duyệt", stage: "STAGE_LEGAL_CMS", dept: "Duyệt" },
      { step_no: 8, key: "BGD_SIGN", title: "Gửi Ban Giám Đốc (BGĐ) ký tên và đóng mộc", stage: "STAGE_SIGN_HANDOVER", dept: "BGĐ" },
      { step_no: 9, key: "SEND_PARTNER", title: "Gửi đến Đối tác", stage: "STAGE_SIGN_HANDOVER", dept: "Đối tác" },
      { step_no: 10, key: "PGW_UAT", title: "Nghiệm thu PGW", stage: "STAGE_SIGN_HANDOVER", dept: "Core" },
      { step_no: 11, key: "BM03_POS", title: "Làm BM03 gửi mail ASM", stage: "STAGE_CONFIG_DEVICE", dept: "ASM" },
      { step_no: 12, key: "CONFIG_REQUEST", title: "Gửi mail Request Cấu Hình Mới xin thông số (BM03, BM01 và BM01.01)", stage: "STAGE_CONFIG_DEVICE", dept: "ASM" },
      { step_no: 13, key: "CORE_GOLIVE", title: "Mail team core Go-live ShopID", stage: "STAGE_CONFIG_DEVICE", dept: "Core" },
      { step_no: 14, key: "SERVICE_FEE_5", title: "Mail mở Phí dịch vụ số 5 nếu đối tác cần", stage: "STAGE_CONFIG_DEVICE", dept: "Core" },
      { step_no: 15, key: "ASM_INSTALLMENT", title: "Mail gửi ASM cấu hình Phí trả góp lên Cổng", stage: "STAGE_CONFIG_DEVICE", dept: "ASM" },
      { step_no: 16, key: "DEVOPS_MAPPING", title: "Mail team DevOps mapping Cấu hình trả góp", stage: "STAGE_CONFIG_DEVICE", dept: "DevOps" },
      { step_no: 17, key: "ASM_BM01_SOFT", title: "ASM trả lại BM01 và BM01.01 có ký nháy ASM", stage: "STAGE_GOLIVE", dept: "ASM" },
      { step_no: 18, key: "TRAINING", title: "Request training", stage: "STAGE_GOLIVE", dept: "Nội bộ" },
      { step_no: 19, key: "SCAN_CONTRACT", title: "Gửi bản Scan Bộ Hợp Đồng", stage: "STAGE_GOLIVE", dept: "Nội bộ" }
    ]
  }
};

function resolveSopStepKey(channelKey, stepNo, taskObj) {
  if (taskObj && taskObj.key) return taskObj.key;
  const tpl = SOP_CHANNELS[channelKey] || SOP_CHANNELS.POS_PAYLINK;
  const found = tpl.steps.find(s => s.step_no === Number(stepNo));
  return found ? found.key : `STEP_${stepNo}`;
}

function generateSopTasks(channelKey, doneUntilStep = 0) {
  const tpl = SOP_CHANNELS[channelKey] || SOP_CHANNELS.POS;
  return tpl.steps.map(s => ({
    id: "ob-step-" + s.step_no + "-" + Math.random().toString(36).slice(2, 6),
    step_no: s.step_no,
    key: s.key,
    title: s.title,
    stage: s.stage,
    dept: s.dept,
    status: s.step_no <= doneUntilStep ? "DONE" : "IN_PROGRESS"
  }));
}

// Load cô lập theo email người dùng hiện tại (Local Preview dùng kho riêng biệt)
const _obEmail = (typeof getCurrentUserEmail === "function" ? getCurrentUserEmail() : "") || "guest";
const _isLocalPreviewOb = typeof IS_LOCAL_PREVIEW !== "undefined" && IS_LOCAL_PREVIEW;
const _obUserRaw = localStorage.getItem(_isLocalPreviewOb ? `bryan_onboarding_preview_list_${_obEmail}` : `bryan_onboarding_list_${_obEmail}`);
const _isBryanOb = localStorage.getItem("bryan_portal_legacy_migration") === "1";
const _isDemoOb = typeof isDemoUser === "function" && isDemoUser(_obEmail);
let onboardingList = JSON.parse(_obUserRaw || (!_isLocalPreviewOb && _isBryanOb ? localStorage.getItem("bryan_onboarding_list") : null) || "null") || (_isDemoOb && typeof buildDemoOnboardingList === "function" ? buildDemoOnboardingList() : []);

let showGraduatedOnboarding = false;
let showOnboardingPipelineTier1 = false;
let activeOnboardingId = (onboardingList.find(o => !o.graduated) || onboardingList[0])?.id || "";
let draggedOnboardingTaskId = null;
let onboardingStageOverrides = {};

function toggleOnboardingPipelineTier1() {
  showOnboardingPipelineTier1 = !showOnboardingPipelineTier1;
  renderOnboardingView();
}

function toggleOnboardingStageCollapse(obId, stageId) {
  const key = `${obId}_${stageId}`;
  onboardingStageOverrides[key] = !onboardingStageOverrides[key];
  renderOnboardingView();
}

function toggleShowGraduatedOnboarding() {
  showGraduatedOnboarding = !showGraduatedOnboarding;
  const visible = showGraduatedOnboarding ? onboardingList : onboardingList.filter(o => !o.graduated);
  if (!visible.some(o => o.id === activeOnboardingId)) {
    activeOnboardingId = visible[0]?.id || "";
  }
  renderOnboardingView();
}

function getOnboardingStorageKey() {
  const email = (typeof getCurrentUserEmail === "function" ? getCurrentUserEmail() : "") || "guest";
  return (typeof IS_LOCAL_PREVIEW !== "undefined" && IS_LOCAL_PREVIEW)
    ? `bryan_onboarding_preview_list_${email}`
    : `bryan_onboarding_list_${email}`;
}

function saveOnboardingStorage(skipCloudSync = false) {
  localStorage.setItem(getOnboardingStorageKey(), JSON.stringify(onboardingList));
  const badge = document.getElementById("badge-onboarding-count");
  if (badge) badge.textContent = onboardingList.filter(o => !o.graduated).length;
  if (!skipCloudSync && typeof scheduleFullCloudSync === "function") {
    scheduleFullCloudSync();
  }
}

function lookupOnboardingTaxCode() {
  if (typeof triggerModalTaxLookup !== "function") return;
  triggerModalTaxLookup({
    taxInputId: "ob-tax-code",
    legalInputId: "ob-merchant-name",
    brandInputId: "ob-brand-name",
    addressInputId: "ob-address",
    statusBannerId: "ob-tax-status",
    btnId: "btn-ob-tax-lookup"
  });
}

function openNewOnboardingModal(prefill) {
  const pf = prefill && typeof prefill === "object" ? prefill : null;
  document.getElementById("ob-merchant-name").value = pf?.legal_name || "";
  const taxEl = document.getElementById("ob-tax-code");
  if (taxEl) taxEl.value = pf?.tax_code || "";
  const brandEl = document.getElementById("ob-brand-name");
  if (brandEl) brandEl.value = pf?.brand || "";
  const addrEl = document.getElementById("ob-address");
  if (addrEl) addrEl.value = pf?.address || "";
  const indEl = document.getElementById("ob-industry");
  if (indEl) indEl.value = "";
  const contactEl = document.getElementById("ob-contact-name");
  if (contactEl) contactEl.value = "";
  const prevEl = document.getElementById("ob-industry-preview");
  if (prevEl) {
    prevEl.classList.add("hidden");
    prevEl.innerHTML = "";
  }
  if (pf && pf.status && typeof renderTaxLookupStatusBanner === "function") {
    renderTaxLookupStatusBanner("ob-tax-status", pf, "");
  } else if (typeof clearTaxLookupStatusBanner === "function") {
    clearTaxLookupStatusBanner("ob-tax-status");
  }
  document.getElementById("ob-channel-type").value = "POS";
  document.getElementById("modal-new-onboarding").classList.remove("hidden");
}

function closeNewOnboardingModal() {
  document.getElementById("modal-new-onboarding").classList.add("hidden");
}

function handleCreateOnboarding(e) {
  e.preventDefault();
  const name = document.getElementById("ob-merchant-name").value.trim();
  const taxCode = (document.getElementById("ob-tax-code")?.value || "").trim();
  const brandName = (document.getElementById("ob-brand-name")?.value || "").trim() || name;
  const address = (document.getElementById("ob-address")?.value || "").trim();
  const industry = (document.getElementById("ob-industry")?.value || "").trim();
  const contactName = (document.getElementById("ob-contact-name")?.value || "").trim();
  const channel = document.getElementById("ob-channel-type").value;
  if (!name) return;

  const tasks = generateSopTasks(channel, 0);
  const newOb = {
    id: "ob-" + Date.now().toString().slice(-5),
    merchant_name: name,
    tax_code: taxCode,
    address: address,
    brand_name: brandName,
    industry: industry,
    contact_name: contactName,
    channel: channel,
    vetting_status: "PENDING",
    vetting_done_ids: [],
    total_steps: tasks.length,
    tasks: tasks
  };

  onboardingList.unshift(newOb);
  activeOnboardingId = newOb.id;
  onboardingViewMode = "VETTING";
  saveOnboardingStorage();
  closeNewOnboardingModal();
  navigateTo("ONBOARDING");
  showToast(`✓ Đã tạo hồ sơ thẩm định & quy trình ${tasks.length} bước cho ${name}!`);
}

function openGraduateModal(obId) {
  const ob = onboardingList.find(o => o.id === obId);
  if (!ob) return;

  document.getElementById("grad-ob-id").value = ob.id;
  document.getElementById("grad-merchant-display").textContent = ob.merchant_name;
  document.getElementById("grad-channel-display").textContent = "Kênh đã triển khai: " + (SOP_CHANNELS[ob.channel]?.label || ob.channel);
  document.getElementById("grad-alias").value = "@" + ob.merchant_name.toLowerCase().replace(/[^a-z0-9]/g, "");
  document.getElementById("grad-gmv").value = "~500M VNĐ/tháng";
  document.getElementById("grad-industry").value = ob.industry || "Chuỗi B2B Enterprise";
  document.getElementById("grad-folder").value = "https://drive.google.com/drive/folders/payoo-dms-" + ob.merchant_name.toLowerCase().replace(/\s+/g, "-");
  const nextYear = new Date();
  nextYear.setFullYear(nextYear.getFullYear() + 1);
  const expiryInput = document.getElementById("grad-contract-expiry");
  if (expiryInput) expiryInput.value = nextYear.toISOString().split("T")[0];
  document.getElementById("grad-stk-name").value = "";
  document.getElementById("grad-stk-role").value = "";
  document.getElementById("grad-stk-phone").value = "";

  document.getElementById("modal-graduate-onboarding").classList.remove("hidden");
}

function closeGraduateModal() {
  document.getElementById("modal-graduate-onboarding").classList.add("hidden");
}

function handleGraduateOnboarding(e) {
  e.preventDefault();
  const obId = document.getElementById("grad-ob-id").value;
  const ob = onboardingList.find(o => o.id === obId);
  if (!ob) return;

  const alias = document.getElementById("grad-alias").value.trim();
  const gmv = document.getElementById("grad-gmv").value.trim() || "~500M VNĐ/tháng";
  const industry = document.getElementById("grad-industry").value.trim() || "Chuỗi B2B";
  const folderPath = document.getElementById("grad-folder").value.trim();
  const contractExpiry = document.getElementById("grad-contract-expiry")?.value || "";
  const stkName = document.getElementById("grad-stk-name").value.trim();
  const stkRole = document.getElementById("grad-stk-role").value.trim() || "Đại Diện Chuỗi";
  const stkPhone = document.getElementById("grad-stk-phone").value.trim();

  const newMId = "m-" + Date.now().toString().slice(-5);
  const chLabel = SOP_CHANNELS[ob.channel]?.label || ob.channel;

  // 1. Tạo Merchant mới bên Dự Án Chuỗi Đối Tác
  state.merchants.push({
    id: newMId,
    name: ob.merchant_name,
    brand_name: ob.brand_name || ob.merchant_name,
    tax_code: ob.tax_code || "",
    address: ob.address || "",
    alias: alias.startsWith("@") ? alias : "@" + alias,
    industry: industry,
    expected_gmv: gmv,
    avatar_letter: ob.merchant_name.charAt(0).toUpperCase(),
    color: "bg-teal-700",
    contract_expiry_date: contractExpiry,
    contract_status: `Đã Hoàn Tất Triển Khai (${chLabel}) • Đang Vận Hành`
  });

  // 2. Tạo Dự án đầu tiên tương ứng Kênh đã Onboarding
  const newProjId = "p-" + Date.now().toString().slice(-5);
  state.projects.push({
    id: newProjId,
    merchant_id: newMId,
    title: `Triển Khai & Vận Hành Kênh ${ob.channel.replace("_", " & ")}`,
    stage: "GO-LIVE",
    due_date: new Date().toISOString().split("T")[0],
    progress: 100,
    milestone_name: "5. Go-Live Chuỗi & Khai Thác GMV",
    gate_step: 5,
    is_blocked: false,
    blocker_reason: "",
    blocker_owner: ""
  });

  // 3. Lưu Folder cục bộ nếu có
  if (folderPath) {
    state.folders.push({
      id: "f-" + Date.now().toString().slice(-5),
      merchant_id: newMId,
      title: `Thư Mục Dự Án ${ob.merchant_name}`,
      path: folderPath,
      note: `Bộ hồ sơ HĐ, BM01, BM03 & tài liệu kênh ${ob.channel}`
    });
  }

  // 4. Lưu Stakeholder nếu có
  if (stkName) {
    state.stakeholders.push({
      id: "s-" + Date.now().toString().slice(-5),
      merchant_id: newMId,
      name: stkName,
      role: stkRole,
      phone: stkPhone,
      email: "",
      group: "Đại Diện Chuỗi"
    });
  }

  // 4b. Tạo 3 mốc nhắc chăm sóc sau Go-Live (Ngày 7 / 30 / 90)
  const brandLabel = ob.brand_name || ob.merchant_name;
  const calcGoLiveOffset = (days) => (typeof getIsoDateOffset === "function"
    ? getIsoDateOffset(days)
    : new Date(Date.now() + days * 86400000).toISOString().slice(0, 10));
  const checkInMilestones = [
    { days: 7, priority: "HIGH", title: `[Go-Live +7d] Kiểm tra giao dịch thật tuần đầu — ${brandLabel}` },
    { days: 30, priority: "MED", title: `[Go-Live +30d] Đánh giá sản lượng tháng đầu & CSAT — ${brandLabel}` },
    { days: 90, priority: "LOW", title: `[Go-Live +90d] Rà soát vận hành quý & cơ hội Upsell — ${brandLabel}` }
  ];
  checkInMilestones.forEach((mItem, idx) => {
    state.tasks.unshift({
      id: `t-gl-${Date.now().toString().slice(-5)}-${idx}`,
      project_id: newProjId,
      merchant_id: newMId,
      title: mItem.title,
      assignee: "CS / BD",
      due_date: calcGoLiveOffset(mItem.days),
      priority: mItem.priority,
      status: "OPEN"
    });
  });

  // 5. Đánh dấu Onboarding đã bàn giao & Lưu State vĩnh viễn
  ob.graduated = true;
  ob.linked_merchant_id = newMId;
  saveOnboardingStorage();
  saveStateStorage();

  closeGraduateModal();
  updateAllKpis();
  selectMerchant(newMId);
  navigateTo("PROJECTS");
  addNotificationLog(`Đã bàn giao thành công đối tác ${ob.merchant_name} từ Onboarding SOP sang Dự Án Chuỗi!`);
  showToast(`🎉 Đã chuyển ${ob.merchant_name} sang Dự Án Chuỗi Đối Tác!`);
}

/**
 * Tự động đồng bộ các đối tác đã Graduated hoặc đạt 100% Onboarding vào Dự Án Chuỗi Đối Tác
 */
function syncGraduatedOnboardingToState() {
  let changed = false;
  onboardingList.forEach(ob => {
    const is100 = ob.tasks.length > 0 && ob.tasks.every(t => t.status === "DONE");
    if (ob.graduated || is100) {
      const exists = state.merchants.some(m =>
        (ob.linked_merchant_id && m.id === ob.linked_merchant_id) ||
        m.name.toLowerCase() === ob.merchant_name.toLowerCase()
      );
      if (!exists) {
        const newMId = ob.linked_merchant_id || ("m-" + Date.now().toString().slice(-5) + Math.floor(Math.random()*10));
        const chLabel = SOP_CHANNELS[ob.channel]?.label || ob.channel;
        state.merchants.push({
          id: newMId,
          name: ob.merchant_name,
          alias: "@" + ob.merchant_name.toLowerCase().replace(/[^a-z0-9]/g, ""),
          industry: "Chuỗi B2B Enterprise",
          expected_gmv: "~500M VNĐ/tháng",
          avatar_letter: ob.merchant_name.charAt(0).toUpperCase(),
          color: "bg-teal-700",
          contract_status: `Đã Hoàn Tất Onboarding (${chLabel}) • Đang Vận Hành`
        });
        state.projects.push({
          id: "p-" + Date.now().toString().slice(-5) + Math.floor(Math.random()*10),
          merchant_id: newMId,
          title: `Triển Khai & Vận Hành Kênh ${ob.channel.replace("_", " & ")}`,
          stage: "GO-LIVE",
          due_date: new Date().toISOString().split("T")[0],
          progress: 100,
          milestone_name: "5. Go-Live Chuỗi & Khai Thác GMV",
          gate_step: 5,
          is_blocked: false,
          blocker_reason: "",
          blocker_owner: ""
        });
        ob.graduated = true;
        ob.linked_merchant_id = newMId;
        changed = true;
      }
    }
  });
  if (changed) {
    saveOnboardingStorage();
    saveStateStorage();
  }
}

function selectOnboardingMerchant(id) {
  activeOnboardingId = id;
  renderOnboardingView();
}

function deleteOnboardingMerchant(id) {
  if (confirm("Xóa quy trình Onboarding của đối tác này?")) {
    onboardingList = onboardingList.filter(item => item.id !== id);
    activeOnboardingId = onboardingList[0]?.id || "";
    saveOnboardingStorage();
    renderOnboardingView();
    showToast("✓ Đã xóa quy trình Onboarding.");
  }
}

function toggleOnboardingTaskDone(taskId) {
  const ob = onboardingList.find(o => o.id === activeOnboardingId);
  if (!ob) return;
  const t = ob.tasks.find(item => item.id === taskId);
  if (t) {
    const beforeSnap = {
      obId: ob.id,
      tasks: JSON.parse(JSON.stringify(ob.tasks)),
      project_start_date: ob.project_start_date || null,
      current_stage: ob.current_stage || "LEGAL_AND_CMS",
      progress_rate: ob.progress_rate || 0,
      completed_steps: ob.completed_steps || 0
    };
    t.status = t.status === "DONE" ? "IN_PROGRESS" : "DONE";
    t.completed_at = t.status === "DONE" ? new Date().toISOString() : null;
    t.completed_by = t.status === "DONE" ? "Manual" : null;
    if (typeof computeAttioProjectRollup === "function") computeAttioProjectRollup(ob);
    saveOnboardingStorage();
    renderOnboardingView();

    if (typeof pushUndoAction === "function") {
      pushUndoAction({
        module: "DEPLOYMENT_STEP",
        action_type: t.status === "DONE" ? "COMPLETE" : "UNCOMPLETE",
        entity_id: `${ob.id}_B${t.step_no}`,
        display_label: `B${t.step_no} (${t.title})`,
        context_label: ob.merchant_name,
        before: beforeSnap,
        after: { obId: ob.id, tasks: ob.tasks, project_start_date: ob.project_start_date, current_stage: ob.current_stage, progress_rate: ob.progress_rate, completed_steps: ob.completed_steps },
        toastMessage: t.status === "DONE"
          ? `Đã hoàn tất B${t.step_no} (${t.title}) cho ${ob.merchant_name}.`
          : `Đã chuyển B${t.step_no} (${t.title}) của ${ob.merchant_name} về chưa hoàn tất.`
      });
    }

    // Nếu vừa hoàn thành 100% và chưa bàn giao -> Tự động gợi ý mở Modal Bàn Giao
    const is100 = ob.tasks.length > 0 && ob.tasks.every(item => item.status === "DONE");
    if (is100 && !ob.graduated) {
      showToast(`Chúc mừng! ${ob.merchant_name} đã đạt 100%. Hãy hoàn tất bàn giao sang Dự Án Chuỗi!`, false, false);
      setTimeout(() => openGraduateModal(ob.id), 450);
    }
  }
}

// HTML5 Drag & Drop Handlers
function onObDragStart(e, taskId) {
  draggedOnboardingTaskId = taskId;
  e.dataTransfer.effectAllowed = "move";
  e.dataTransfer.setData("text/plain", taskId);
  setTimeout(() => {
    e.target.classList.add("opacity-40");
  }, 0);
}

function onObDragEnd(e) {
  e.target.classList.remove("opacity-40");
}

function onObDragOver(e) {
  e.preventDefault();
  e.currentTarget.classList.add("ring-2", "ring-teal-400", "bg-teal-50/40");
}

function onObDragLeave(e) {
  e.currentTarget.classList.remove("ring-2", "ring-teal-400", "bg-teal-50/40");
}

function onObDrop(e, targetStage) {
  e.preventDefault();
  e.currentTarget.classList.remove("ring-2", "ring-teal-400", "bg-teal-50/40");

  const taskId = draggedOnboardingTaskId || e.dataTransfer.getData("text/plain");
  if (!taskId) return;

  const ob = onboardingList.find(o => o.id === activeOnboardingId);
  if (!ob) return;

  const task = ob.tasks.find(t => t.id === taskId);
  if (task) {
    task.stage = targetStage;
    if (targetStage === "STAGE_GOLIVE") {
      task.status = "DONE";
    }
    saveOnboardingStorage();
    renderOnboardingView();
    showToast(`✓ Đã chuyển Bước ${task.step_no} sang cột mới!`);
  }
  draggedOnboardingTaskId = null;
}

let onboardingFilter = "ALL"; // ALL | PENDING | DONE
let onboardingViewMode = "SOP"; // SOP | VETTING

function setOnboardingViewMode(mode) {
  onboardingViewMode = mode === "VETTING" ? "VETTING" : "SOP";
  renderOnboardingView();
}

function setOnboardingFilter(f) {
  onboardingFilter = f;
  renderOnboardingView();
}

function toggleOnboardingSlaPause(obId) {
  const ob = onboardingList.find(o => o.id === obId);
  if (!ob) return;
  if (ob.sla_paused_at) {
    ob.sla_paused_at = "";
    ob.sla_paused_reason = "";
    ob.sla_pause_owner = "";
    saveOnboardingStorage();
    renderOnboardingView();
    if (typeof showToast === "function") showToast(`✓ Đã tiếp tục đồng hồ SLA cho ${ob.merchant_name}!`);
    return;
  }
  const owner = prompt("Bên đang giữ bóng (Đối tác / Ngân hàng / DevOps):", "Đối tác");
  if (owner === null) return;
  const reason = prompt("Lý do tạm dừng đồng hồ SLA:", "Chờ đối tác ký HĐ / mở IP Whitelist UAT");
  if (reason === null) return;
  ob.sla_paused_at = new Date().toISOString();
  ob.sla_pause_owner = owner.trim() || "Đối tác";
  ob.sla_paused_reason = reason.trim() || "Chờ phản hồi từ đối tác";
  saveOnboardingStorage();
  renderOnboardingView();
  if (typeof showToast === "function") showToast(`⏸ Đã tạm dừng SLA (Chờ ${ob.sla_pause_owner}) cho ${ob.merchant_name}.`);
}

function copyOnboardingTaxCode(taxCode) {
  if (!taxCode) return;
  if (navigator.clipboard) navigator.clipboard.writeText(taxCode).catch(() => {});
  showToast(`✓ Đã copy MST: ${taxCode}`);
}

function toggleObMoreMenu(forceState) {
  const menu = document.getElementById("ob-more-menu-dropdown");
  if (!menu) return;
  if (typeof forceState === "boolean") {
    menu.classList.toggle("hidden", !forceState);
  } else {
    menu.classList.toggle("hidden");
  }
}

document.addEventListener("click", (e) => {
  const obMenu = document.getElementById("ob-more-menu-dropdown");
  if (obMenu && !obMenu.classList.contains("hidden") && !obMenu.contains(e.target) && e.target.id !== "btn-ob-more-menu") {
    obMenu.classList.add("hidden");
  }
  const mMenu = document.getElementById("merchant-more-menu-dropdown");
  if (mMenu && !mMenu.classList.contains("hidden") && !mMenu.contains(e.target) && e.target.id !== "btn-merchant-more-menu") {
    mMenu.classList.add("hidden");
  }
});

function renderOnboardingView() {
  saveOnboardingStorage();

  const activeList = onboardingList.filter(o => !o.graduated);
  const graduatedList = onboardingList.filter(o => o.graduated);
  const visibleList = showGraduatedOnboarding ? onboardingList : activeList;

  if (!visibleList.some(o => o.id === activeOnboardingId)) {
    activeOnboardingId = visibleList[0]?.id || "";
  }

  // 1. Render Clean Dropdown Switcher (no ugly horizontal scrollbar)
  const pillsBar = document.getElementById("onboarding-pills-bar");
  if (pillsBar) {
    if (visibleList.length === 0) {
      pillsBar.innerHTML = `<span class="text-xs font-semibold text-slate-400">Chưa có hồ sơ triển khai nào.</span>`;
    } else {
      const optionsHtml = visibleList.map(ob => {
        const doneCnt = ob.tasks.filter(t => t.status === "DONE").length;
        const pct = Math.round((doneCnt / ob.total_steps) * 100);
        const tag = ob.graduated ? "Đã bàn giao" : `${pct}%`;
        return `<option value="${ob.id}" ${ob.id === activeOnboardingId ? "selected" : ""}>${ob.merchant_name} (${tag})</option>`;
      }).join("");
      pillsBar.innerHTML = `
        <select aria-label="Chọn hồ sơ đối tác triển khai" onchange="selectOnboardingMerchant(this.value)" class="w-full sm:max-w-md px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-teal-500">
          ${optionsHtml}
        </select>
        ${onboardingViewMode === "VETTING" ? `<button type="button" onclick="setOnboardingViewMode('SOP')" class="px-3 py-1.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-xs font-bold shrink-0">← Quay lại Triển khai</button>` : ""}
      `;
    }
  }

  const activeOb = visibleList.find(o => o.id === activeOnboardingId);
  const headerEl = document.getElementById("onboarding-active-header");
  const boardEl = document.getElementById("onboarding-kanban-board");
  const vettingEl = document.getElementById("onboarding-vetting-board");

  const vettingBtn = document.getElementById("btn-ob-mode-vetting");
  const vettingLabel = document.getElementById("ob-vetting-tab-label");
  const pendingVettingCnt = activeList.filter(o => o.vetting_status !== "APPROVED").length;
  if (vettingLabel) {
    vettingLabel.textContent = pendingVettingCnt > 0
      ? `Thẩm Định Đối Tác (${pendingVettingCnt})`
      : "Thẩm Định Đối Tác";
  }
  if (vettingBtn) {
    if (onboardingViewMode === "VETTING") {
      vettingBtn.className = "px-3 py-1.5 rounded-xl text-xs font-bold flex items-center space-x-1.5 transition border border-amber-500 bg-amber-500 text-white shadow-sm shrink-0";
      vettingBtn.onclick = () => setOnboardingViewMode("SOP");
      vettingBtn.title = "Bấm để quay lại Bảng Triển Khai 4 Chặng";
    } else {
      vettingBtn.className = "px-3 py-1.5 rounded-xl text-xs font-bold flex items-center space-x-1.5 transition border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 shrink-0";
      vettingBtn.onclick = () => setOnboardingViewMode("VETTING");
      vettingBtn.title = "Kiểm tra hồ sơ pháp lý & tạo Email yêu cầu giấy tờ trước B1";
    }
  }

  if (!activeOb) {
    if (headerEl) {
      headerEl.innerHTML = graduatedList.length > 0
        ? `<div class="text-center text-xs text-slate-500 py-3">Tất cả chuỗi đối tác đã hoàn tất triển khai & bàn giao sang <b>Dự Án Chuỗi Đối Tác</b>! Bấm <b>"Đã bàn giao (${graduatedList.length})"</b> ở trên nếu cần xem lại hồ sơ 18 bước, hoặc thêm đối tác mới.</div>`
        : `<div class="text-center text-xs text-slate-400 py-2">Chưa có đối tác triển khai nào. Bấm "+ Thêm Đối Tác / Triển Khai Mới" để bắt đầu!</div>`;
    }
    if (boardEl) boardEl.innerHTML = "";
    if (vettingEl) {
      vettingEl.classList.add("hidden");
      vettingEl.innerHTML = "";
    }
    if (typeof lucide !== "undefined") lucide.createIcons();
    return;
  }

  // 2. Tính tiến độ % chuẩn xác 100% + Rollup Stage theo cơ chế Attio
  const rollup = typeof computeAttioProjectRollup === "function"
    ? computeAttioProjectRollup(activeOb)
    : {
        completed_steps: activeOb.tasks.filter(t => t.status === "DONE").length,
        total_steps: activeOb.total_steps,
        progress_rate: Math.round((activeOb.tasks.filter(t => t.status === "DONE").length / activeOb.total_steps) * 100),
        current_stage: "LEGAL_AND_CMS"
      };
  const completedCount = rollup.completed_steps;
  const pendingCount = activeOb.total_steps - completedCount;
  const progressPct = rollup.progress_rate;
  const stageLabel = (typeof ATTIO_STAGE_LABELS !== "undefined" && ATTIO_STAGE_LABELS[rollup.current_stage]) || rollup.current_stage;
  const chInfo = SOP_CHANNELS[activeOb.channel]?.label || activeOb.channel;

  // Tìm bước tiếp theo cần làm (Next Action Step - số thứ tự nhỏ nhất chưa DONE)
  const pendingTasksSorted = activeOb.tasks.filter(t => t.status !== "DONE").sort((a, b) => a.step_no - b.step_no);
  const nextActionId = pendingTasksSorted[0]?.id || null;

  if (headerEl) {
    const slaColor = activeOb.sla_paused ? "bg-slate-400" : (pendingCount === 0 ? "bg-emerald-500" : "bg-teal-500");
    headerEl.innerHTML = `
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <!-- Left: Clean Partner Name + 1-line summary -->
        <div class="min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <h3 class="text-base font-black text-slate-900 truncate">${activeOb.merchant_name}</h3>
            <span class="w-2 h-2 rounded-full ${slaColor} shrink-0"></span>
          </div>
          <p class="text-xs text-slate-500 mt-0.5" style="display:flex;flex-wrap:wrap;align-items:center;gap:3px 8px;">
            ${activeOb.brand_name ? `<span class="font-semibold text-indigo-700">Thương hiệu: ${activeOb.brand_name}</span><span aria-hidden="true">•</span>` : ""}
            ${activeOb.tax_code ? `<button type="button" onclick="copyOnboardingTaxCode('${activeOb.tax_code}')" class="font-mono font-semibold text-slate-700 hover:text-teal-700 hover:underline" title="Bấm để copy MST">MST: ${activeOb.tax_code}</button><span aria-hidden="true">•</span>` : ""}
            <span>Tiến độ <strong class="text-teal-700">${completedCount}/${activeOb.total_steps}</strong> (${progressPct}%)</span>
            <span aria-hidden="true">•</span>
            <span>${chInfo}</span>
          </p>
        </div>

        <!-- Right: Copy Pad + Clean Filter -->
        <div class="flex flex-wrap items-center gap-2 shrink-0">
          <button type="button" onclick="openOnboardingCopyDrawer('${activeOb.id}')" class="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold flex items-center space-x-1.5 transition" title="Xem MST, MCC, Mã TKVH & Copy nhanh 1 chạm">
            <i data-lucide="copy" class="w-3.5 h-3.5 text-teal-600"></i>
            <span>Hồ sơ &amp; Copy nhanh</span>
          </button>
          ${activeOb.graduated ? `
            <button onclick="selectMerchant('${activeOb.linked_merchant_id}'); navigateTo('PROJECTS');" class="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-xl text-xs font-bold transition">
              Đã bàn giao →
            </button>
          ` : progressPct === 100 ? `
            <button onclick="openGraduateModal('${activeOb.id}')" class="px-3.5 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold shadow-sm transition">
              Bàn Giao Sang Dự Án →
            </button>
          ` : ""}
          <div class="bg-slate-100 p-0.5 rounded-xl border border-slate-200 flex items-center text-[11px] font-bold">
            <button onclick="setOnboardingFilter('PENDING')" class="px-2.5 py-1 rounded-lg transition ${onboardingFilter === 'PENDING' ? 'bg-white text-teal-700 shadow-2xs' : 'text-slate-500 hover:text-slate-800'}">
              Cần làm (${pendingCount})
            </button>
            <button onclick="setOnboardingFilter('ALL')" class="px-2.5 py-1 rounded-lg transition ${onboardingFilter === 'ALL' ? 'bg-white text-teal-700 shadow-2xs' : 'text-slate-500 hover:text-slate-800'}">
              Tất cả (${activeOb.total_steps})
            </button>
          </div>
        </div>
      </div>
    `;
  }

  // 3. Render Giao Diện Pipedrive 2 Tầng: Thanh Tiến Trình Chặng + 4 Giai Đoạn Thu Gọn Thông Minh + SLA
  const slaSummary = typeof evaluateOnboardingSla === "function"
    ? evaluateOnboardingSla(activeOb)
    : { dotColor: "green", dotLabel: "Đúng tiến độ", stepSla: {}, capWarning: null, elapsedWorkingDays: 0, overdueCount: 0, warningCount: 0 };

  const stages = [
    { id: "STAGE_LEGAL_CMS", short: "Chặng 1: Pháp Lý & CMS Phê Duyệt", title: "Chặng 1: Pháp Lý & CMS Phê Duyệt" },
    { id: "STAGE_SIGN_HANDOVER", short: "Chặng 2: Ký Kết & Bàn Giao Hồ Sơ", title: "Chặng 2: Ký Kết & Bàn Giao Hồ Sơ" },
    { id: "STAGE_CONFIG_DEVICE", short: "Chặng 3: Cấu Hình Kỹ Thuật & Cấp Thiết Bị", title: "Chặng 3: Cấu Hình Kỹ Thuật & Cấp Thiết Bị" },
    { id: "STAGE_GOLIVE", short: "Chặng 4: Nghiệm Thu & Chính Thức Hoạt Động (Go-Live)", title: "Chặng 4: Nghiệm Thu & Chính Thức Hoạt Động (Go-Live)" }
  ];

  const deptBadgeColor = (dept) => {
    if (dept === 'Duyệt') return 'bg-purple-100 text-purple-700';
    if (dept === 'DevOps') return 'bg-rose-100 text-rose-700';
    if (dept === 'ASM') return 'bg-amber-100 text-amber-800';
    if (dept === 'Core') return 'bg-blue-100 text-blue-700';
    if (dept === 'BGĐ' || dept === 'Đối tác') return 'bg-teal-100 text-teal-800';
    return 'bg-slate-100 text-slate-700';
  };

  if (onboardingViewMode === "VETTING") {
    if (boardEl) boardEl.classList.add("hidden");
    if (vettingEl) {
      vettingEl.classList.remove("hidden");
      const checklist = typeof buildVettingChecklist === "function" ? buildVettingChecklist(activeOb) : [];
      const doneIds = Array.isArray(activeOb.vetting_done_ids) ? activeOb.vetting_done_ids : [];
      const doneCnt = checklist.filter(i => doneIds.includes(i.id)).length;
      const pctVet = checklist.length > 0 ? Math.round((doneCnt / checklist.length) * 100) : 0;
      const matchedInd = typeof matchVettingIndustry === "function" ? matchVettingIndustry(activeOb.industry || "") : null;

      vettingEl.innerHTML = `
        <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div class="space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="px-2 py-0.5 rounded-md text-[10px] font-black bg-amber-100 text-amber-800 border border-amber-200">PRE-B1 • THẨM ĐỊNH HỒ SƠ</span>
                <span class="text-sm font-black text-slate-900">${activeOb.merchant_name}</span>
                ${activeOb.tax_code ? `<span class="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-slate-100 text-slate-700">MST: ${activeOb.tax_code}</span>` : ''}
                ${activeOb.industry ? `<span class="px-2 py-0.5 rounded-md text-[10px] font-bold ${matchedInd ? 'bg-amber-50 text-amber-800 border border-amber-200' : 'bg-slate-100 text-slate-600'}">${activeOb.industry}</span>` : ''}
              </div>
              <p class="text-xs text-slate-500">Đã thu thập <strong class="text-teal-700">${doneCnt}/${checklist.length}</strong> đầu mục hồ sơ (${pctVet}%) trước khi trình ký Hợp Đồng B1.</p>
            </div>
            <div class="flex flex-wrap items-center gap-2 shrink-0">
              <button type="button" onclick="openVettingEmailModal('${activeOb.id}')" class="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition shadow-xs">
                <i data-lucide="mail" class="w-3.5 h-3.5"></i>
                <span>Tạo Email Gửi Đối Tác</span>
              </button>
              <button type="button" onclick="approveVettingToSop('${activeOb.id}')" class="px-3.5 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition shadow-xs">
                <i data-lucide="arrow-right-circle" class="w-3.5 h-3.5"></i>
                <span>${activeOb.vetting_status === 'APPROVED' ? 'Mở Quy Trình B1–B15+' : 'Đạt Thẩm Định → Sang B1'}</span>
              </button>
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            ${checklist.map(item => {
              const isDone = doneIds.includes(item.id);
              const groupBadge = item.group === "INDUSTRY"
                ? `<span class="px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-amber-100 text-amber-800">NGÀNH CÓ ĐIỀU KIỆN</span>`
                : (item.group === "CHANNEL"
                  ? `<span class="px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-indigo-100 text-indigo-700">THEO KÊNH</span>`
                  : `<span class="px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-slate-100 text-slate-600">PHÁP LÝ CHUẨN</span>`);
              return `
                <label class="p-3 rounded-xl border ${isDone ? 'border-emerald-200 bg-emerald-50/40' : 'border-slate-200 bg-slate-50/60 hover:bg-white'} flex items-start gap-3 cursor-pointer transition">
                  <input type="checkbox" ${isDone ? 'checked' : ''} onchange="toggleVettingCheckItem('${activeOb.id}', '${item.id}')" class="mt-0.5 w-4 h-4 accent-teal-600 rounded shrink-0" />
                  <div class="min-w-0 flex-1 space-y-1">
                    <div class="flex items-center gap-2 flex-wrap">
                      <span class="text-[10px] font-black text-slate-400">#${item.stt}</span>
                      ${groupBadge}
                    </div>
                    <div class="text-xs font-bold ${isDone ? 'line-through text-slate-400' : 'text-slate-900'}">${item.title}</div>
                    <div class="text-[11px] text-slate-500 leading-relaxed">${item.detail}</div>
                  </div>
                </label>
              `;
            }).join("")}
          </div>
        </div>
      `;
    }
    if (typeof lucide !== "undefined") lucide.createIcons();
    return;
  }

  if (vettingEl) {
    vettingEl.classList.add("hidden");
    vettingEl.innerHTML = "";
  }
  if (boardEl) boardEl.classList.remove("hidden");

  if (boardEl) {
    // Thanh tiến trình chặng ngang + Cảnh báo trần 22 ngày làm việc
    const stepperHtml = `
      <div class="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center space-x-2 text-xs">
            <span class="w-2.5 h-2.5 rounded-full ${slaSummary.dotColor === 'red' ? 'bg-rose-500 animate-pulse' : (slaSummary.dotColor === 'amber' ? 'bg-amber-400' : 'bg-emerald-500')}"></span>
            <span class="font-bold text-slate-800">Tình trạng SLA: ${slaSummary.dotLabel}</span>
            ${activeOb.project_start_date ? `<span class="text-slate-400">• Đã chạy ${slaSummary.elapsedWorkingDays}/22 ngày làm việc</span>` : ''}
            ${slaSummary.isPaused && slaSummary.pauseReason ? `<span class="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-semibold">Lý do: ${slaSummary.pauseReason}</span>` : ''}
          </div>
          <div class="flex items-center gap-2">
            ${!activeOb.graduated ? `
              <button type="button" onclick="toggleOnboardingSlaPause('${activeOb.id}')" class="px-2.5 py-1 rounded-xl text-[11px] font-bold border transition ${slaSummary.isPaused ? 'bg-teal-600 hover:bg-teal-700 text-white border-teal-600' : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'}">
                ${slaSummary.isPaused ? '▶ Tiếp tục SLA' : '⏸ Tạm dừng SLA (Chờ Đối tác)'}
              </button>
            ` : ''}
            ${slaSummary.capWarning ? `<span class="px-2.5 py-1 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold">${slaSummary.capWarning}</span>` : ''}
          </div>
        </div>
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-2">
          ${stages.map((st, idx) => {
            const stTasks = activeOb.tasks.filter(t => t.stage === st.id);
            const doneCnt = stTasks.filter(t => t.status === "DONE").length;
            const totalCnt = stTasks.length;
            const isAllDone = totalCnt > 0 && doneCnt === totalCnt;
            const hasNext = stTasks.some(t => t.id === nextActionId);
            return `
              <div class="px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-between ${
                isAllDone ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : (hasNext ? 'bg-teal-50 border-teal-400 text-teal-900 ring-1 ring-teal-300' : 'bg-slate-50 border-slate-200 text-slate-500')
              }">
                <span class="truncate">${isAllDone ? '✓' : (hasNext ? '▶' : (idx + 1) + '.')} ${st.short}</span>
                <span class="text-[10px] px-1.5 py-0.5 rounded bg-white/80 shrink-0">${doneCnt}/${totalCnt}</span>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;

    // 4 Giai đoạn Smart Auto-Collapse
    const stagesHtml = stages.map(st => {
      let stageTasks = activeOb.tasks.filter(t => t.stage === st.id);
      const colDoneCount = stageTasks.filter(t => t.status === "DONE").length;
      const colTotalCount = stageTasks.length;
      const isStageCompleted = colTotalCount > 0 && colDoneCount === colTotalCount;
      const hasNextAction = stageTasks.some(t => t.id === nextActionId);

      // Mặc định: Giai đoạn xong 100% -> Thu gọn; Giai đoạn đang chạy -> Mở; Tương lai -> Thu gọn (trừ khi user bấm mở)
      const overrideKey = `${activeOb.id}_${st.id}`;
      let isExpanded = hasNextAction || (!isStageCompleted && colDoneCount > 0);
      if (onboardingFilter !== "ALL") isExpanded = true;
      if (Object.prototype.hasOwnProperty.call(onboardingStageOverrides, overrideKey)) {
        isExpanded = onboardingStageOverrides[overrideKey];
      }

      if (onboardingFilter === "PENDING") stageTasks = stageTasks.filter(t => t.status !== "DONE");
      if (onboardingFilter === "DONE") stageTasks = stageTasks.filter(t => t.status === "DONE");
      stageTasks.sort((a, b) => a.step_no - b.step_no);

      return `
        <div class="rounded-2xl border transition overflow-hidden ${
          isStageCompleted ? 'border-emerald-200 bg-emerald-50/30'
          : (hasNextAction ? 'border-teal-300 bg-white shadow-sm' : 'border-slate-200 bg-slate-50/70')
        }">
          <button type="button" onclick="toggleOnboardingStageCollapse('${activeOb.id}', '${st.id}')" class="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-black/[0.02] transition">
            <div class="flex items-center space-x-2.5 min-w-0">
              <span class="w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-black shrink-0 ${
                isStageCompleted ? 'bg-emerald-600 text-white' : (hasNextAction ? 'bg-teal-600 text-white' : 'bg-slate-300 text-white')
              }">${isStageCompleted ? '✓' : (hasNextAction ? '●' : '○')}</span>
              <span class="text-xs font-black ${isStageCompleted ? 'text-emerald-900' : (hasNextAction ? 'text-slate-900' : 'text-slate-600')} truncate">${st.title}</span>
              <span class="text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                isStageCompleted ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200/80 text-slate-700'
              }">${colDoneCount}/${colTotalCount} bước</span>
            </div>
            <span class="text-[11px] font-bold text-slate-500 shrink-0">${isExpanded ? 'Thu gọn ▲' : 'Mở rộng ▼'}</span>
          </button>

          ${isExpanded ? `
            <div class="px-4 pb-4 pt-1 space-y-2 border-t border-slate-100">
              ${stageTasks.length > 0 ? stageTasks.map(t => {
                const isDone = t.status === "DONE";
                const isNext = t.id === nextActionId;
                const slaInfo = slaSummary.stepSla[t.step_no];
                const slaText = typeof formatSlaRemainingText === "function" ? formatSlaRemainingText(slaInfo) : "";

                let slaPillClass = "bg-slate-100 text-slate-500";
                if (slaInfo?.statusCode === "OVERDUE") slaPillClass = "bg-rose-100 text-rose-700 font-bold";
                else if (slaInfo?.statusCode === "WARNING") slaPillClass = "bg-amber-100 text-amber-800 font-bold";
                else if (slaInfo?.statusCode === "ON_TRACK") slaPillClass = "bg-emerald-50 text-emerald-700 font-semibold";
                else if (slaInfo?.statusCode === "SOFT_WAIT") slaPillClass = "bg-slate-100 text-slate-600 font-semibold";

                return `
                  <div class="p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition ${
                    isDone ? 'bg-emerald-50/40 border-emerald-200/70 opacity-80'
                    : (isNext ? 'bg-teal-50/40 border-teal-500 ring-1 ring-teal-500/20 shadow-xs'
                    : (slaInfo?.activated ? 'bg-white border-slate-200' : 'bg-slate-50/80 border-slate-200/70 opacity-75'))
                  }">
                    <div class="flex items-start space-x-2.5 min-w-0">
                      <input type="checkbox" ${isDone ? 'checked' : ''} onchange="toggleOnboardingTaskDone('${t.id}')" class="w-4 h-4 mt-0.5 text-teal-600 rounded cursor-pointer shrink-0" />
                      <div class="min-w-0">
                        <div class="flex items-center flex-wrap gap-1.5">
                          <span class="text-[10px] font-black px-1.5 py-0.5 rounded ${isNext ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-700'}">B${t.step_no}</span>
                          ${isNext ? `<span class="text-[10px] font-extrabold text-teal-700 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">Bước kế tiếp cần làm</span>` : ''}
                          ${slaInfo?.isSoft ? `<span class="text-[10px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">Thời hạn mềm</span>` : ''}
                          <span class="text-[10px] font-bold px-2 py-0.5 rounded ${deptBadgeColor(t.dept)}">${t.dept}</span>
                        </div>
                        <p class="text-xs font-bold mt-1 ${isDone ? 'line-through text-slate-400' : 'text-slate-800'}">${t.title}</p>
                      </div>
                    </div>

                    <div class="flex items-center gap-2 shrink-0 sm:pl-4">
                      ${["TBP_APPROVE", "FC_APPROVE", "LC_APPROVE", "SEND_PARTNER", "BM03_POS", "CONFIG_REQUEST", "CORE_GOLIVE", "DEVOPS_MAPPING", "TRAINING"].includes(resolveSopStepKey(activeOb.channel, t.step_no, t)) ? `
                        <button type="button" onclick="openOnboardingEmailModal('${activeOb.id}', ${t.step_no}, '${resolveSopStepKey(activeOb.channel, t.step_no, t)}')" class="px-2.5 py-1 ${slaInfo?.statusCode === 'OVERDUE' || slaInfo?.statusCode === 'WARNING' ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200' : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200'} border rounded-lg text-[11px] font-bold flex items-center space-x-1 transition whitespace-nowrap" title="Mở mẫu thư điều phối / đôn đốc đã điền sẵn dữ liệu đối tác">
                          <span>${slaInfo?.statusCode === 'OVERDUE' || slaInfo?.statusCode === 'WARNING' ? '✉ Đôn đốc' : '✉ Soạn mail'}</span>
                        </button>
                      ` : ''}
                      ${slaText ? `<span class="text-[11px] px-2.5 py-1 rounded-lg ${slaPillClass} whitespace-nowrap">${slaText}</span>` : ''}
                    </div>
                  </div>
                `;
              }).join('') : `<div class="text-xs text-slate-400 py-3 text-center">Không có bước nào khớp bộ lọc.</div>`}
            </div>
          ` : ''}
        </div>
      `;
    }).join('');

    // Tầng 1: Bảng Pipeline 4 Chặng Lớn (Khi bật chế độ Pipeline 4 Chặng)
    const tier1Html = showOnboardingPipelineTier1 ? `
      <div class="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3">
        <div class="flex items-center justify-between">
          <h4 class="text-xs font-black text-slate-800 uppercase tracking-wider">Tầng 1: Toàn Cảnh Pipeline 4 Chặng (${activeList.length} chuỗi đang triển khai)</h4>
          <span class="text-[11px] text-slate-500">Bấm vào thẻ đối tác để mở chi tiết 18 bước bên dưới</span>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          ${stages.map(st => {
            const colMerchants = activeList.filter(ob => {
              const nextT = ob.tasks.filter(t => t.status !== "DONE").sort((a, b) => a.step_no - b.step_no)[0];
              const curStage = nextT ? nextT.stage : "STAGE_GOLIVE";
              return curStage === st.id;
            });
            return `
              <div class="bg-white p-3 rounded-xl border border-slate-200 flex flex-col space-y-2">
                <div class="flex items-center justify-between pb-2 border-b border-slate-100 text-xs font-black text-slate-800">
                  <span>${st.short}</span>
                  <span class="px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px]">${colMerchants.length}</span>
                </div>
                ${colMerchants.length > 0 ? colMerchants.map(ob => {
                  const obSla = typeof evaluateOnboardingSla === "function" ? evaluateOnboardingSla(ob) : { dotColor: "green", dotLabel: "Đúng tiến độ" };
                  const dotCls = obSla.dotColor === "red" ? "bg-rose-500" : (obSla.dotColor === "amber" ? "bg-amber-400" : "bg-emerald-500");
                  const nextT = ob.tasks.filter(t => t.status !== "DONE").sort((a, b) => a.step_no - b.step_no)[0];
                  const doneCnt = ob.tasks.filter(t => t.status === "DONE").length;
                  return `
                    <button type="button" onclick="selectOnboardingMerchant('${ob.id}')" class="w-full text-left p-2.5 rounded-xl border ${ob.id === activeOnboardingId ? 'border-teal-500 bg-teal-50/40' : 'border-slate-200 hover:border-teal-300'} transition space-y-1">
                      <div class="flex items-center justify-between gap-2">
                        <span class="text-xs font-bold text-slate-900 truncate">${ob.merchant_name}</span>
                        <span class="w-2.5 h-2.5 rounded-full ${dotCls} shrink-0" title="${obSla.dotLabel}"></span>
                      </div>
                      <div class="text-[10px] text-slate-500">${SOP_CHANNELS[ob.channel]?.label || ob.channel} • ${doneCnt}/${ob.total_steps}</div>
                      ${nextT ? `<div class="text-[11px] font-semibold text-teal-700 truncate">👉 B${nextT.step_no}: ${nextT.title}</div>` : ''}
                    </button>
                  `;
                }).join('') : `<div class="text-[11px] text-slate-400 py-4 text-center">Trống</div>`}
              </div>
            `;
          }).join('')}
        </div>
      </div>
    ` : '';

    boardEl.innerHTML = `<div class="col-span-full space-y-3">${tier1Html}${stepperHtml}${stagesHtml}</div>`;
  }

  if (typeof lucide !== "undefined") lucide.createIcons();
}


;

/* === js/onboarding-copy.js === */
// ============================================================================
// ONBOARDING 1-CLICK COPY PAD & AUTO TKVH GENERATOR (PY7_<BRAND>_<CHANNEL>)
// ============================================================================

function normalizeBrandSlugForTkvh(rawBrand) {
  return String(rawBrand || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

function generateTkvhCodes(ob) {
  if (!ob) return [];
  const rawBrand = ob.brand_name || ob.merchant_name || "";
  const slug = normalizeBrandSlugForTkvh(rawBrand) || "MERCHANT";
  const ch = String(ob.channel || "POS").toUpperCase();
  if (ch === "POS_PAYLINK") return [`PY7_${slug}_POS`, `PY7_${slug}_PAYLINK`];
  if (ch === "PGW" || ch === "GATEWAY") return [`PY7_${slug}_PGW`];
  if (ch === "PAYLINK") return [`PY7_${slug}_PAYLINK`];
  if (ch === "ALL" || ch === "OMNI") return [`PY7_${slug}_POS`, `PY7_${slug}_PGW`];
  return [`PY7_${slug}_POS`];
}

function buildOnboardingCopyFields(ob) {
  const tkvhList = generateTkvhCodes(ob);
  const chLabel = (typeof SOP_CHANNELS !== "undefined" && SOP_CHANNELS[ob.channel]?.label) || ob.channel || "POS";
  return [
    { key: "legal_name", label: "Tên Đối Tác / Pháp Nhân", value: ob.merchant_name || "" },
    { key: "tax_code", label: "Mã Số Thuế (MST)", value: ob.tax_code || "" },
    { key: "address", label: "Địa Chỉ Trụ Sở", value: ob.address || "" },
    { key: "brand_name", label: "Tên Thương Hiệu", value: ob.brand_name || ob.merchant_name || "" },
    { key: "tkvh", label: "Mã TKVH (tự sinh)", value: tkvhList.join(" / ") },
    { key: "industry", label: "Ngành Nghề Kinh Doanh", value: ob.industry || "" },
    { key: "mcc", label: "Mã MCC", value: ob.mcc_code ? `${ob.mcc_code}${ob.mcc_name ? " - " + ob.mcc_name : ""}` : "" },
    { key: "channel", label: "Kênh Triển Khai", value: chLabel },
    { key: "contact", label: "Người Liên Hệ", value: ob.contact_name || "" }
  ].filter(f => f.value !== "");
}

function copyTextWithToast(text, label) {
  if (!text) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      if (typeof showToast === "function") showToast(`Đã copy ${label}: ${text.length > 40 ? text.slice(0, 40) + "..." : text}`);
    }).catch(() => {});
  }
}

function copyOnboardingBundle(obId, bundleType) {
  const ob = (typeof onboardingList !== "undefined" ? onboardingList : []).find(o => o.id === obId);
  if (!ob) return;
  const tkvh = generateTkvhCodes(ob).join(", ");
  const chLabel = (typeof SOP_CHANNELS !== "undefined" && SOP_CHANNELS[ob.channel]?.label) || ob.channel || "POS";

  let text = "";
  let label = "";
  if (bundleType === "CMS") {
    label = "Bộ Trang Merchant (CMS)";
    text = [
      `Tên Pháp Nhân: ${ob.merchant_name || ""}`,
      `Mã Số Thuế: ${ob.tax_code || ""}`,
      ob.address ? `Địa chỉ trụ sở: ${ob.address}` : "",
      `Tên Thương Hiệu: ${ob.brand_name || ""}`,
      `Mã TKVH: ${tkvh}`,
      `Ngành nghề: ${ob.industry || ""}`,
      `Kênh: ${chLabel}`
    ].filter(Boolean).join("\n");
  } else if (bundleType === "BM01") {
    label = "Bộ BM01 / BM01.01";
    text = [
      `Đơn vị đối tác: ${ob.merchant_name || ""}`,
      `MST: ${ob.tax_code || ""}`,
      ob.address ? `Địa chỉ trụ sở: ${ob.address}` : "",
      `Thương hiệu / TKVH: ${ob.brand_name || ""} (${tkvh})`,
      `Lĩnh vực kinh doanh: ${ob.industry || ""}`,
      ob.mcc_code ? `MCC: ${ob.mcc_code}` : "",
      `Người liên hệ: ${ob.contact_name || ""}`
    ].filter(Boolean).join("\n");
  } else {
    label = "Bộ BM03 (Cấp máy / Cấu hình)";
    text = [
      `Pháp nhân: ${ob.merchant_name || ""}`,
      `MST: ${ob.tax_code || ""}`,
      ob.address ? `Địa chỉ trụ sở: ${ob.address}` : "",
      `Mã TKVH: ${tkvh}`,
      `Kênh triển khai: ${chLabel}`,
      `Đầu mối liên hệ: ${ob.contact_name || ""}`
    ].filter(Boolean).join("\n");
  }
  copyTextWithToast(text, label);
}

function ensureOnboardingCopyModal() {
  if (document.getElementById("modal-ob-copy-pad")) return;
  const el = document.createElement("div");
  el.id = "modal-ob-copy-pad";
  el.className = "hidden fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4";
  el.innerHTML = `
    <div class="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto space-y-4">
      <div class="flex items-center justify-between pb-3 border-b border-slate-100 gap-2">
        <div>
          <h3 id="ob-cp-title" class="text-base font-bold text-slate-900">Hồ Sơ Chuẩn 1 Chạm</h3>
          <p class="text-xs text-slate-500 mt-0.5">Bấm Copy từng ô hoặc cả bộ để dán nhanh sang Trang Merchant &amp; BM01/BM01.01/BM03.</p>
        </div>
        <button type="button" onclick="closeOnboardingCopyModal()" aria-label="Đóng bảng copy nhanh" class="text-slate-400 hover:text-slate-600 p-1">
          <i data-lucide="x" class="w-5 h-5"></i>
        </button>
      </div>

      <div id="ob-cp-fields" class="space-y-2"></div>

      <div class="pt-2 border-t border-slate-100 space-y-2">
        <div class="text-xs font-bold text-slate-700">Copy trọn bộ theo biểu mẫu:</div>
        <div id="ob-cp-bundles" class="flex flex-wrap gap-2"></div>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
        <button type="button" id="ob-cp-float-btn" class="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold">Mở thẻ nổi góc màn hình</button>
        <button type="button" onclick="closeOnboardingCopyModal()" class="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700">Đóng</button>
      </div>
    </div>
  `;
  document.body.appendChild(el);
}

function openOnboardingCopyDrawer(obId) {
  const ob = (typeof onboardingList !== "undefined" ? onboardingList : []).find(o => o.id === obId);
  if (!ob) return;
  ensureOnboardingCopyModal();

  const fields = buildOnboardingCopyFields(ob);
  document.getElementById("ob-cp-title").textContent = `Hồ Sơ Copy Nhanh • ${ob.brand_name || ob.merchant_name}`;

  const fieldsEl = document.getElementById("ob-cp-fields");
  fieldsEl.innerHTML = fields.map((f, idx) => `
    <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
      <div class="min-w-0">
        <div class="text-[10px] font-bold text-slate-500 uppercase">${f.label}</div>
        <div class="text-xs font-bold text-slate-900 break-words mt-0.5">${f.value}</div>
      </div>
      <button type="button" onclick="copyOnboardingFieldByIdx('${ob.id}', ${idx})" class="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-bold shrink-0">Copy</button>
    </div>
  `).join("");

  const bundlesEl = document.getElementById("ob-cp-bundles");
  bundlesEl.innerHTML = `
    <button type="button" onclick="copyOnboardingBundle('${ob.id}', 'CMS')" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold">Copy bộ Trang Merchant</button>
    <button type="button" onclick="copyOnboardingBundle('${ob.id}', 'BM01')" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold">Copy bộ BM01 / BM01.01</button>
    <button type="button" onclick="copyOnboardingBundle('${ob.id}', 'BM03')" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold">Copy bộ BM03</button>
  `;

  const floatBtn = document.getElementById("ob-cp-float-btn");
  if (floatBtn) floatBtn.onclick = () => openFloatingOnboardingCopyPad(ob.id);

  document.getElementById("modal-ob-copy-pad").classList.remove("hidden");
  if (typeof lucide !== "undefined") lucide.createIcons();
}

function copyOnboardingFieldByIdx(obId, idx) {
  const ob = (typeof onboardingList !== "undefined" ? onboardingList : []).find(o => o.id === obId);
  if (!ob) return;
  const fields = buildOnboardingCopyFields(ob);
  const f = fields[idx];
  if (f) copyTextWithToast(f.value, f.label);
}

function closeOnboardingCopyModal() {
  document.getElementById("modal-ob-copy-pad")?.classList.add("hidden");
}

function openFloatingOnboardingCopyPad(obId) {
  const ob = (typeof onboardingList !== "undefined" ? onboardingList : []).find(o => o.id === obId);
  if (!ob) return;
  const fields = buildOnboardingCopyFields(ob);
  const win = window.open("", "bportal_copy_pad", "width=380,height=580,top=80,left=960,resizable=yes,scrollbars=yes");
  if (!win) {
    if (typeof showToast === "function") showToast("Trình duyệt đang chặn cửa sổ nổi, vui lòng cho phép Pop-up.", true);
    return;
  }
  const rowsHtml = fields.map(f => {
    const safeVal = String(f.value).replace(/'/g, "&#39;").replace(/</g, "&lt;");
    return `
      <div style="padding:10px;border:1px solid #e2e8f0;border-radius:10px;background:#f8fafc;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <div style="min-width:0;">
          <div style="font-size:10px;font-weight:700;color:#64748b;text-transform:uppercase;">${f.label}</div>
          <div style="font-size:12px;font-weight:700;color:#0f172a;word-break:break-word;margin-top:2px;">${safeVal}</div>
        </div>
        <button onclick="navigator.clipboard.writeText(this.dataset.val);this.textContent='Đã chép ✓';setTimeout(()=>this.textContent='Copy',1200)" data-val="${safeVal}" style="padding:6px 12px;border:none;border-radius:8px;background:#0d9488;color:#fff;font-size:11px;font-weight:700;cursor:pointer;flex-shrink:0;">Copy</button>
      </div>
    `;
  }).join("");

  win.document.open();
  win.document.write(`<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>Copy Nhanh - ${ob.brand_name || ob.merchant_name}</title></head><body style="font-family:-apple-system,BlinkMacSystemFont,sans-serif;margin:0;padding:14px;background:#fff;">
    <div style="font-size:14px;font-weight:800;color:#0f172a;margin-bottom:4px;">Hồ Sơ Copy Nhanh</div>
    <div style="font-size:11px;color:#475569;margin-bottom:12px;">${ob.brand_name || ob.merchant_name} — Bấm Copy rồi dán sang Trang Merchant / BM01</div>
    ${rowsHtml}
  </body></html>`);
  win.document.close();
}

;

/* === js/calendar.js === */
// -------------------------------------------------------------
// 13. UNIFIED SMART CALENDAR ENGINE (LỊCH THÁNG + LỘ TRÌNH CỘT MỐC)
// -------------------------------------------------------------
function getCalendarTodayInfo() {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = now.getDate();
  const mm = String(m + 1).padStart(2, "0");
  const dd = String(d).padStart(2, "0");
  const weekdays = ["Chủ Nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];
  return {
    year: y,
    month: m,
    day: d,
    weekdayIdx: now.getDay(),
    weekdayLabel: weekdays[now.getDay()],
    shortDate: `${dd}/${mm}`,
    iso: `${y}-${mm}-${dd}`
  };
}

const _initToday = getCalendarTodayInfo();
let calYear = _initToday.year;
let calMonth = _initToday.month; // 0-indexed
let selectedCalendarDate = _initToday.iso;
let calendarFilter = "ALL"; // ALL | MEETING | PROJECT | TASK
let calendarMode = "MONTH"; // MONTH | TIMELINE

function changeCalendarMonth(delta) {
  calMonth += delta;
  if (calMonth < 0) {
    calMonth = 11;
    calYear--;
  } else if (calMonth > 11) {
    calMonth = 0;
    calYear++;
  }
  renderCalendarView();
}

function goToTodayCalendar() {
  const today = getCalendarTodayInfo();
  calYear = today.year;
  calMonth = today.month;
  selectedCalendarDate = today.iso;
  renderCalendarView();
}

function setCalendarFilter(f) {
  calendarFilter = f;
  ['ALL', 'MEETING', 'PROJECT', 'TASK', 'RENEWAL'].forEach(key => {
    const btn = document.getElementById(`cal-filter-${key}`);
    if (btn) {
      if (key === f) {
        btn.className = "px-3 py-1.5 rounded-full font-bold bg-teal-600 text-white transition flex items-center space-x-1.5 shrink-0 whitespace-nowrap";
      } else {
        btn.className = "px-3 py-1.5 rounded-full font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition flex items-center space-x-1.5 shrink-0 whitespace-nowrap";
      }
    }
  });
  renderCalendarView();
}

function setCalendarMode(mode) {
  calendarMode = mode;
  const btnM = document.getElementById("cal-mode-MONTH");
  const btnT = document.getElementById("cal-mode-TIMELINE");
  const vM = document.getElementById("cal-view-month");
  const vT = document.getElementById("cal-view-timeline");

  if (mode === "MONTH") {
    btnM.className = "px-3 py-1 rounded-lg bg-white text-teal-700 shadow-2xs";
    btnT.className = "px-3 py-1 rounded-lg text-slate-600 hover:text-slate-900";
    vM.classList.remove("hidden");
    vT.classList.add("hidden");
  } else {
    btnT.className = "px-3 py-1 rounded-lg bg-white text-teal-700 shadow-2xs";
    btnM.className = "px-3 py-1 rounded-lg text-slate-600 hover:text-slate-900";
    vT.classList.remove("hidden");
    vM.classList.add("hidden");
  }
  renderCalendarView();
}

function selectCalendarDay(dateStr) {
  selectedCalendarDate = dateStr;
  renderCalendarGrid();
  renderCalendarDayDetails();
}

function getAllCalendarEvents() {
  const events = [];

  // 1. Lịch họp
  if (calendarFilter === "ALL" || calendarFilter === "MEETING") {
    const fallbackTodayIso = getCalendarTodayInfo().iso;
    (state.meetings || []).forEach(mt => {
      const d = mt.date || fallbackTodayIso;
      events.push({
        id: mt.id,
        kind: "MEETING",
        date: d,
        time: mt.time,
        title: mt.title,
        sub: (mt.partner ? mt.partner + " • " : "") + (mt.attendees || "Bryan"),
        raw: mt
      });
    });
  }

  // 2. Cột mốc Dự án
  if (calendarFilter === "ALL" || calendarFilter === "PROJECT") {
    state.projects.filter(p => p.due_date).forEach(p => {
      const m = state.merchants.find(item => item.id === p.merchant_id);
      events.push({
        id: p.id,
        kind: "PROJECT",
        date: p.due_date,
        title: p.title,
        sub: `${m ? m.name : ""} • ${p.milestone_name} (${p.progress}%)`,
        isDone: p.is_archived || p.progress >= 100,
        isBlocked: p.is_blocked,
        merchantId: p.merchant_id,
        raw: p
      });
    });
  }

  // 3. Hạn chót Đầu việc
  if (calendarFilter === "ALL" || calendarFilter === "TASK") {
    state.tasks.filter(t => t.due_date).forEach(t => {
      const p = state.projects.find(proj => proj.id === t.project_id);
      const m = p ? state.merchants.find(item => item.id === p.merchant_id) : null;
      events.push({
        id: t.id,
        kind: "TASK",
        date: t.due_date,
        title: t.title,
        sub: `${m ? m.name : "Nội bộ"} • Phụ trách: ${t.pic}`,
        isDone: t.stage === "STAGE_DONE",
        isOverdue: t.is_overdue && t.stage !== "STAGE_DONE",
        raw: t
      });
    });
  }

  // 4. Hạn gia hạn Hợp đồng Đối tác
  if (calendarFilter === "ALL" || calendarFilter === "RENEWAL") {
    const todayIso = (typeof getVietnamToday === "function" ? getVietnamToday().iso : new Date().toISOString().slice(0, 10));
    const tParts = todayIso.split("-");
    const todayMid = new Date(Number(tParts[0]), Number(tParts[1]) - 1, Number(tParts[2]));
    state.merchants.filter(m => m.contract_expiry_date).forEach(m => {
      const eParts = m.contract_expiry_date.split("-");
      let daysLeft = null;
      if (eParts.length === 3) {
        const expMid = new Date(Number(eParts[0]), Number(eParts[1]) - 1, Number(eParts[2]));
        daysLeft = Math.round((expMid - todayMid) / 86400000);
      }
      const brandLabel = m.brand_name || m.name;
      events.push({
        id: `ren-${m.id}`,
        kind: "RENEWAL",
        date: m.contract_expiry_date,
        title: `Hết hạn HĐ: ${brandLabel}`,
        sub: daysLeft !== null
          ? (daysLeft < 0 ? `Đã quá hạn ${Math.abs(daysLeft)} ngày` : (daysLeft === 0 ? "Đến hạn hôm nay" : `Còn ${daysLeft} ngày`))
          : "Mốc gia hạn hợp đồng",
        daysLeft,
        isUrgent: daysLeft !== null && daysLeft <= 30,
        merchantId: m.id,
        raw: m
      });
    });
  }

  return events;
}

function renderCalendarView() {
  const labelEl = document.getElementById("cal-month-label");
  if (labelEl) labelEl.textContent = `Tháng ${calMonth + 1} / ${calYear}`;

  if (calendarMode === "MONTH") {
    renderCalendarGrid();
    renderCalendarDayDetails();
  } else {
    renderCalendarTimeline();
  }
}

function renderCalendarGrid() {
  const grid = document.getElementById("cal-grid-cells");
  if (!grid) return;

  const todayInfo = getCalendarTodayInfo();
  const todayBtn = document.getElementById("cal-today-btn");
  if (todayBtn) {
    todayBtn.textContent = `Hôm nay • ${todayInfo.weekdayLabel} (${todayInfo.shortDate})`;
  }

  // Highlight cột Thứ của hôm nay khi đang xem tháng hiện tại (giống Google Calendar)
  const isViewingCurrentMonth = calYear === todayInfo.year && calMonth === todayInfo.month;
  document.querySelectorAll("[data-cal-weekday]").forEach(el => {
    const wd = Number(el.getAttribute("data-cal-weekday"));
    const isTodayCol = isViewingCurrentMonth && wd === todayInfo.weekdayIdx;
    if (isTodayCol) {
      el.className = "py-1 mx-0.5 sm:mx-1 rounded-lg whitespace-nowrap bg-teal-50 text-teal-700 font-black";
    } else if (wd === 0) {
      el.className = "py-1 mx-0.5 sm:mx-1 rounded-lg whitespace-nowrap text-rose-600";
    } else {
      el.className = "py-1 mx-0.5 sm:mx-1 rounded-lg whitespace-nowrap";
    }
  });

  const events = getAllCalendarEvents();
  const firstDay = new Date(calYear, calMonth, 1);
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();

  // JS getDay(): 0 = CN, 1 = T2 ... -> đổi sang 0 = T2, 6 = CN
  let startOffset = firstDay.getDay() - 1;
  if (startOffset < 0) startOffset = 6;

  let cellsHtml = "";
  const prevMonthDate = new Date(calYear, calMonth, 0);
  const prevMonthDays = prevMonthDate.getDate();
  const prevYear = prevMonthDate.getFullYear();
  const prevMonth = prevMonthDate.getMonth();

  // Các ngày cuối tháng trước (hiển thị nhạt hơn để phân biệt)
  for (let i = 0; i < startOffset; i++) {
    const prevDay = prevMonthDays - startOffset + 1 + i;
    const pmm = String(prevMonth + 1).padStart(2, "0");
    const pdd = String(prevDay).padStart(2, "0");
    const prevIso = `${prevYear}-${pmm}-${pdd}`;
    cellsHtml += `
      <div onclick="selectedCalendarDate='${prevIso}'; changeCalendarMonth(-1);" class="min-h-[58px] md:min-h-[104px] bg-slate-50/70 p-1 md:p-2 cursor-pointer transition hover:bg-slate-100 flex flex-col justify-between">
        <div class="flex items-center justify-between mb-1">
          <span class="w-5 h-5 md:w-6 md:h-6 rounded-full flex items-center justify-center text-[11px] md:text-xs font-normal text-slate-500">${prevDay}</span>
        </div>
      </div>
    `;
  }

  // Các ngày trong tháng
  for (let d = 1; d <= daysInMonth; d++) {
    const mm = String(calMonth + 1).padStart(2, "0");
    const dd = String(d).padStart(2, "0");
    const dateStr = `${calYear}-${mm}-${dd}`;

    const isToday = dateStr === todayInfo.iso;
    const isSelected = dateStr === selectedCalendarDate;
    const dayEvents = events.filter(ev => ev.date === dateStr);

    const pillsHtml = dayEvents.slice(0, 3).map(ev => {
      let cls = "bg-teal-100 text-teal-800";
      let label = (ev.time ? ev.time.split("-")[0].trim() + " " : "") + ev.title;
      if (ev.kind === "PROJECT") {
        cls = ev.isBlocked ? "bg-rose-100 text-rose-800" : "bg-teal-50 text-teal-800 border border-teal-200/60";
        const partnerShort = ev.sub ? ev.sub.split("•")[0].trim() : ev.title;
        label = partnerShort;
      } else if (ev.kind === "TASK") {
        if (ev.isDone) cls = "bg-slate-100 text-slate-400 line-through";
        else if (ev.isOverdue) cls = "bg-rose-100 text-rose-700 font-bold";
        else cls = "bg-slate-100 text-slate-700";
      } else if (ev.kind === "RENEWAL") {
        cls = (ev.daysLeft !== null && ev.daysLeft <= 7)
          ? "bg-rose-100 text-rose-800 border border-rose-200/70 font-bold"
          : "bg-amber-100 text-amber-900 border border-amber-200/70 font-bold";
      }
      return `<div class="px-1.5 py-0.5 rounded text-[10px] font-semibold truncate ${cls}" title="${ev.title} (${ev.sub || ''})">${label}</div>`;
    }).join('');

    const dotsHtml = dayEvents.slice(0, 4).map(ev => {
      let dotCls = "bg-teal-500";
      if (ev.kind === "PROJECT") dotCls = ev.isBlocked ? "bg-rose-500" : "bg-teal-600";
      else if (ev.kind === "TASK") dotCls = ev.isDone ? "bg-slate-300" : (ev.isOverdue ? "bg-rose-500" : "bg-amber-500");
      else if (ev.kind === "RENEWAL") dotCls = (ev.daysLeft !== null && ev.daysLeft <= 7) ? "bg-rose-500" : "bg-amber-500";
      return `<span class="w-1.5 h-1.5 rounded-full ${dotCls}"></span>`;
    }).join('');

    const moreHtml = dayEvents.length > 3
      ? `<div class="text-[9px] font-bold text-slate-400 pl-1">+${dayEvents.length - 3} mục khác</div>`
      : "";

    cellsHtml += `
      <div onclick="selectCalendarDay('${dateStr}')" class="min-h-[58px] md:min-h-[104px] p-1 md:p-2 cursor-pointer transition hover:bg-teal-50/30 flex flex-col justify-between ${
        isSelected ? 'bg-teal-50/40 ring-1 ring-inset ring-teal-500/40' : 'bg-white'
      }">
        <div>
          <div class="flex items-center justify-between mb-1">
            <span class="w-5 h-5 md:w-6 md:h-6 rounded-full flex items-center justify-center text-[11px] md:text-xs font-extrabold ${
              isToday ? 'bg-teal-600 text-white' : (isSelected ? 'text-teal-800 font-black' : 'text-slate-900')
            }">${d}</span>
            ${dayEvents.length > 0 ? `<span class="text-[9px] font-bold text-slate-500">${dayEvents.length}</span>` : ''}
          </div>
          <div class="md:hidden flex flex-wrap items-center gap-0.5 pt-0.5">
            ${dotsHtml}
          </div>
          <div class="hidden md:block space-y-1">
            ${pillsHtml}
            ${moreHtml}
          </div>
        </div>
      </div>
    `;
  }

  // Các ngày đầu tháng sau (lấp đầy tuần cuối, hiển thị nhạt hơn)
  const totalRendered = startOffset + daysInMonth;
  const trailingCount = (7 - (totalRendered % 7)) % 7;
  const nextMonthDate = new Date(calYear, calMonth + 1, 1);
  const nextYear = nextMonthDate.getFullYear();
  const nextMonth = nextMonthDate.getMonth();
  for (let nd = 1; nd <= trailingCount; nd++) {
    const nmm = String(nextMonth + 1).padStart(2, "0");
    const ndd = String(nd).padStart(2, "0");
    const nextIso = `${nextYear}-${nmm}-${ndd}`;
    cellsHtml += `
      <div onclick="selectedCalendarDate='${nextIso}'; changeCalendarMonth(1);" class="min-h-[58px] md:min-h-[104px] bg-slate-50/70 p-1 md:p-2 cursor-pointer transition hover:bg-slate-100 flex flex-col justify-between">
        <div class="flex items-center justify-between mb-1">
          <span class="w-5 h-5 md:w-6 md:h-6 rounded-full flex items-center justify-center text-[11px] md:text-xs font-normal text-slate-500">${nd}</span>
        </div>
      </div>
    `;
  }

  grid.innerHTML = cellsHtml;
}

function renderCalendarDayDetails() {
  const labelEl = document.getElementById("cal-selected-date-label");
  const listEl = document.getElementById("cal-day-details-list");
  if (!listEl) return;

  const parts = selectedCalendarDate.split("-");
  if (labelEl && parts.length === 3) {
    labelEl.textContent = `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  const events = getAllCalendarEvents().filter(ev => ev.date === selectedCalendarDate);

  if (events.length === 0) {
    listEl.innerHTML = `
      <div class="p-6 text-center border border-dashed border-slate-200 rounded-xl space-y-2">
        <div class="text-xs font-semibold text-slate-400">Ngày này chưa có lịch họp hay hạn chót nào.</div>
        <button onclick="openNewMeetingModal('${selectedCalendarDate}')" class="text-xs font-bold text-teal-600 hover:underline">+ Lên lịch họp cho ngày này</button>
      </div>
    `;
    return;
  }

  listEl.innerHTML = events.map(ev => {
    if (ev.kind === "MEETING") {
      const mt = ev.raw || {};
      return `
        <div class="p-3 rounded-xl bg-teal-50/50 border border-teal-200 space-y-2">
          <div class="flex items-center justify-between gap-2">
            <span class="px-2 py-0.5 rounded text-[10px] font-extrabold bg-teal-100 text-teal-800">LỊCH HỌP • ${ev.time}</span>
            <div class="flex items-center gap-1">
              ${mt.meeting_url ? `<a href="${mt.meeting_url}" target="_blank" rel="noopener" class="px-2 py-0.5 rounded bg-teal-600 hover:bg-teal-700 text-white text-[10px] font-bold">Mở link họp</a>` : ""}
              <button onclick="openEditMeetingModal('${ev.id}')" class="text-slate-500 hover:text-teal-700 p-1" title="Sửa lịch & Biên bản"><i data-lucide="edit-3" class="w-3.5 h-3.5"></i></button>
              <button onclick="deleteMeeting('${ev.id}')" class="text-slate-400 hover:text-rose-600 p-1" title="Xóa lịch"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
            </div>
          </div>
          <div class="text-xs font-bold text-slate-900">${ev.title}</div>
          <div class="text-[11px] text-slate-500">${ev.sub}</div>
          ${mt.mom_notes ? `<div class="p-2 rounded-lg bg-white/80 border border-teal-200/70 text-[11px] text-slate-700 whitespace-pre-line">${mt.mom_notes}</div>` : ""}
          <div class="flex flex-wrap items-center gap-1.5 pt-0.5">
            ${mt.mom_notes ? `<button type="button" onclick="convertMeetingMomToTasks('${ev.id}')" class="px-2.5 py-1 rounded-lg bg-white hover:bg-teal-50 border border-teal-200 text-teal-800 text-[10px] font-bold">Chuyển MoM → Task</button>` : ""}
            <button type="button" onclick="copyMeetingRecapEmail('${ev.id}')" class="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-[10px] font-bold">Copy Email Recap</button>
          </div>
        </div>
      `;
    }
    if (ev.kind === "PROJECT") {
      const partnerName = ev.sub ? ev.sub.split("•")[0].trim() : ev.title;
      const stageDetail = ev.sub && ev.sub.includes("•") ? ev.sub.split("•").slice(1).join("•").trim() : "";
      return `
        <div onclick="selectMerchant('${ev.merchantId}'); selectSubTab('${ev.id}'); navigateTo('PROJECTS');" class="p-3 rounded-xl bg-slate-50 border border-slate-200 hover:border-teal-400 cursor-pointer transition space-y-1.5">
          <div class="flex items-center justify-between">
            <span class="px-2 py-0.5 rounded text-[10px] font-extrabold bg-teal-50 text-teal-800">CỘT MỐC DỰ ÁN</span>
            <span class="text-[10px] font-bold text-teal-700">Mở dự án →</span>
          </div>
          <div class="text-xs font-bold text-slate-900">${partnerName}</div>
          <div class="text-[11px] text-slate-500">${ev.title}${stageDetail ? ' • ' + stageDetail : ''}</div>
        </div>
      `;
    }
    if (ev.kind === "RENEWAL") {
      const m = ev.raw || {};
      const badgeCls = (ev.daysLeft !== null && ev.daysLeft <= 7)
        ? "bg-rose-100 text-rose-800"
        : "bg-amber-100 text-amber-900";
      return `
        <div class="p-3 rounded-xl bg-amber-50/60 border border-amber-200 space-y-2">
          <div class="flex items-center justify-between gap-2">
            <span class="px-2 py-0.5 rounded text-[10px] font-extrabold ${badgeCls}">HẠN HỢP ĐỒNG • ${ev.sub}</span>
            <button type="button" onclick="selectMerchant('${ev.merchantId}'); navigateTo('PROJECTS');" class="text-[10px] font-bold text-teal-700 hover:underline">Mở đối tác →</button>
          </div>
          <div class="text-xs font-bold text-slate-900">${m.name || ev.title}</div>
          <div class="flex flex-wrap items-center gap-1.5 pt-0.5">
            <button type="button" onclick="openMerchantReportModal('${ev.merchantId}', 'RENEWAL')" class="px-2.5 py-1 rounded-lg bg-white hover:bg-amber-50 border border-amber-300 text-amber-900 text-[10px] font-bold">Soạn tin Nhắc Gia Hạn</button>
          </div>
        </div>
      `;
    }
    // TASK
    return `
      <div class="p-3 rounded-xl ${ev.isOverdue ? 'bg-rose-50/60 border-rose-200' : 'bg-slate-50 border-slate-200'} border space-y-1.5">
        <div class="flex items-center justify-between">
          <span class="px-2 py-0.5 rounded text-[10px] font-extrabold ${ev.isOverdue ? 'bg-rose-100 text-rose-700' : 'bg-slate-200 text-slate-700'}">
            ${ev.isOverdue ? 'TRỄ HẠN ĐẦU VIỆC' : 'HẠN CHÓT ĐẦU VIỆC'}
          </span>
          <input type="checkbox" aria-label="Đánh dấu hoàn thành ${ev.title}" ${ev.isDone ? 'checked' : ''} onchange="toggleTaskDone('${ev.id}'); renderCalendarView();" class="w-4 h-4 accent-teal-600 rounded cursor-pointer">
        </div>
        <div class="text-xs font-bold ${ev.isDone ? 'line-through text-slate-400' : 'text-slate-900'}">${ev.title}</div>
        <div class="text-[11px] text-slate-500">${ev.sub}</div>
      </div>
    `;
  }).join('');
  if (typeof lucide !== "undefined") lucide.createIcons();
}

function renderCalendarTimeline() {
  const list = document.getElementById("cal-timeline-list");
  if (!list) return;

  const events = getAllCalendarEvents().sort((a, b) => new Date(a.date) - new Date(b.date));
  if (events.length === 0) {
    list.innerHTML = `<div class="p-6 text-center text-xs text-slate-400">Chưa có sự kiện hay cột mốc nào.</div>`;
    return;
  }

  list.innerHTML = events.map(ev => {
    const p = ev.date.split("-");
    const vnDate = p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : ev.date;

    let badge = `<span class="px-2 py-0.5 rounded text-[10px] font-extrabold bg-teal-100 text-teal-800">LỊCH HỌP ${ev.time ? '• ' + ev.time : ''}</span>`;
    let clickAttr = "";
    if (ev.kind === "PROJECT") {
      badge = `<span class="px-2 py-0.5 rounded text-[10px] font-extrabold bg-teal-50 text-teal-800">CỘT MỐC DỰ ÁN</span>`;
      clickAttr = `onclick="selectMerchant('${ev.merchantId}'); selectSubTab('${ev.id}'); navigateTo('PROJECTS');"`;
    } else if (ev.kind === "TASK") {
      badge = `<span class="px-2 py-0.5 rounded text-[10px] font-extrabold ${ev.isOverdue ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-800'}">${ev.isOverdue ? 'QUÁ HẠN' : 'HẠN ĐẦU VIỆC'}</span>`;
    }

    return `
      <div ${clickAttr} class="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 ${clickAttr ? 'hover:border-teal-400 cursor-pointer' : ''} flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition">
        <div class="flex items-center space-x-3 min-w-0">
          <div class="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-black text-slate-800 shrink-0 font-mono">${vnDate}</div>
          <div class="min-w-0">
            <div class="flex items-center space-x-2 mb-0.5">${badge}</div>
            <div class="text-xs font-bold text-slate-900 truncate ${ev.isDone ? 'line-through text-slate-400' : ''}">${ev.title}</div>
            <div class="text-[11px] text-slate-500 truncate">${ev.sub}</div>
          </div>
        </div>
        ${ev.kind === "PROJECT" ? `<span class="text-xs font-bold text-teal-600 shrink-0">Mở dự án →</span>` : ''}
      </div>
    `;
  }).join('');
}

// -------------------------------------------------------------
// INITIALIZATION (Chunked across frames to keep TBT = 0ms)
// -------------------------------------------------------------
window.addEventListener("DOMContentLoaded", () => {
  syncGraduatedOnboardingToState();
  if (typeof autoPruneCompletedTasksOlderThan30Days === "function") autoPruneCompletedTasksOlderThan30Days();
  updateSyncStatusUI();
  updateAllKpis();

  const yieldFrame = (fn) => setTimeout(fn, 0);

  yieldFrame(() => {
    renderDashboardMeetings();
    renderDashboardBlockers();
    renderDashboardQuickTasks();
    renderDashboardOnboardingSummary();
    renderDashboardProjectsProgress();
    renderDashboardUpcomingDeadlines();

    yieldFrame(() => {
      renderMerchantPillsBar();
      renderMerchantSubTabs();
      renderMerchantWorkspaceBody();
      if (typeof renderTasksMainView === "function") renderTasksMainView();
      renderOnboardingView();
      renderCharts();
      syncAutomationCheckboxes();
      renderNotificationLogs();
      updateNotificationDot();
      if (typeof lucide !== "undefined") lucide.createIcons();

      yieldFrame(() => {
        if (API_ENDPOINT) {
          syncDataFromGoogleSheets();
        }
        if (notificationLogs.length === 0) {
          addNotificationLog("Bryan Portal khởi động thành công. Sẵn sàng điều phối B2B Delivery!");
        }
      });
    });
  });
});

// -------------------------------------------------------------
// ĐỒNG BỘ GOOGLE CALENDAR & APPLE CALENDAR (KHÔNG CẦN UP FILE)
// -------------------------------------------------------------
function getCalendarSubscribeUrl() {
  if (typeof isDemoUser === "function" && isDemoUser()) return "";
  const apiUrl = (typeof API_ENDPOINT !== "undefined" && API_ENDPOINT) ? API_ENDPOINT : (localStorage.getItem("bryan_portal_api") || "");
  if (!apiUrl) return "";
  const email = typeof getCurrentUserEmail === "function" ? getCurrentUserEmail() : "";
  const calToken = typeof getCurrentCalendarToken === "function" ? getCurrentCalendarToken() : "";
  if (!email || !calToken) return "";
  const sep = apiUrl.includes("?") ? "&" : "?";
  return `${apiUrl}${sep}action=ics&user_email=${encodeURIComponent(email)}&cal_token=${encodeURIComponent(calToken)}`;
}

function ensureCalendarSyncModal() {
  if (document.getElementById("modal-calendar-sync")) return;
  const div = document.createElement("div");
  div.id = "modal-calendar-sync";
  div.className = "hidden fixed inset-0 z-[10001] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4";
  div.innerHTML = `
    <div class="bg-white w-full max-w-lg rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
      <div class="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
        <h3 class="text-sm font-black">Đồng Bộ Google Calendar &amp; Apple Calendar</h3>
        <button onclick="document.getElementById('modal-calendar-sync').classList.add('hidden')" class="text-slate-300 hover:text-white text-sm">✕</button>
      </div>
      <div class="p-5 space-y-4 text-xs">
        <div class="p-3.5 rounded-xl bg-teal-50/80 border border-teal-200 space-y-2">
          <div class="font-extrabold text-teal-900">1. Đồng bộ 2 chiều Google Calendar (Tự động)</div>
          <p class="text-teal-800/90 leading-relaxed">Mỗi lần bạn tạo/sửa/xóa lịch họp trên Portal, hệ thống tự đẩy lên Google Calendar của bạn. Bấm nút dưới để kéo thêm lịch từ Google Calendar về Portal ngay:</p>
          <button type="button" onclick="syncWithGoogleCalendarNow()" id="btn-gcal-sync-now" class="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-bold transition">
            🔄 Đồng bộ 2 chiều Google Calendar ngay
          </button>
        </div>

        <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
          <div class="font-extrabold text-slate-900">2. Link Đăng Ký Tự Động cho Apple Calendar (iPhone / Mac) &amp; Google Calendar</div>
          <p class="text-slate-600 leading-relaxed">Không cần tải hay up file: copy link dưới đây dán 1 lần vào Apple Calendar (<i>Cài đặt → Lịch → Tài khoản → Thêm lịch đã đăng ký</i>) hoặc Google Calendar (<i>Other calendars → From URL</i>), lịch sẽ tự cập nhật:</p>
          <div class="flex items-center gap-2">
            <input id="cal-ics-url-input" type="text" readonly class="flex-1 p-2 bg-white border border-slate-300 rounded-xl font-mono text-[11px] text-slate-700 outline-none" />
            <button type="button" onclick="copyCalendarSubscribeLink()" class="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold shrink-0">Copy Link</button>
          </div>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(div);
}

function openCalendarSyncModal() {
  ensureCalendarSyncModal();
  const inp = document.getElementById("cal-ics-url-input");
  if (inp) inp.value = getCalendarSubscribeUrl() || "Chưa cấu hình URL Google Apps Script";
  document.getElementById("modal-calendar-sync").classList.remove("hidden");
}

function copyCalendarSubscribeLink() {
  const url = getCalendarSubscribeUrl();
  if (!url) {
    showToast("Chưa có URL Google Apps Script.", true);
    return;
  }
  navigator.clipboard?.writeText(url).then(() => {
    showToast("✓ Đã copy Link đồng bộ Lịch! Dán vào Apple Calendar / Google Calendar để tự động cập nhật.");
  }).catch(() => {
    const inp = document.getElementById("cal-ics-url-input");
    if (inp) { inp.select(); document.execCommand("copy"); }
    showToast("✓ Đã copy Link đồng bộ Lịch!");
  });
}

async function syncWithGoogleCalendarNow() {
  if (typeof isDemoUser === "function" && isDemoUser()) {
    showToast("Chế độ Demo chỉ xem (Read-Only): không đồng bộ ghi Google Calendar.");
    return;
  }
  if (typeof IS_LOCAL_PREVIEW !== "undefined" && IS_LOCAL_PREVIEW) {
    showToast("Đang ở Bản Xem Trước (Local): Đồng bộ ghi Google Calendar được tạm khóa để bảo vệ dữ liệu thật.");
    return;
  }
  const apiUrl = (typeof API_ENDPOINT !== "undefined" && API_ENDPOINT) ? API_ENDPOINT : (localStorage.getItem("bryan_portal_api") || "");
  if (!apiUrl) {
    showToast("Chưa cấu hình URL Google Apps Script.", true);
    return;
  }
  const btn = document.getElementById("btn-gcal-sync-now");
  if (btn) { btn.disabled = true; btn.textContent = "Đang đồng bộ..."; }
  try {
    const email = typeof getCurrentUserEmail === "function" ? getCurrentUserEmail() : "";
    const sessionToken = typeof getCurrentSessionToken === "function" ? getCurrentSessionToken() : "";
    const res = await fetch(apiUrl, {
      method: "POST",
      body: JSON.stringify({
        action: "SYNC_GOOGLE_CALENDAR",
        owner_email: email,
        session_token: sessionToken
      })
    });
    const data = await res.json();
    if (data && data.status === 401 && typeof handleSessionExpired_ === "function") {
      handleSessionExpired_(data.error);
      return;
    }
    if (data && data.success && Array.isArray(data.meetings)) {
      state.meetings = data.meetings;
      localStorage.setItem(getUserStateStorageKey(), JSON.stringify(state));
      renderCalendarView();
      if (typeof renderDashboardMeetings === "function") renderDashboardMeetings();
      showToast(`✓ Đã đồng bộ 2 chiều (${state.meetings.length} lịch họp) với Google Calendar!`);
    } else {
      showToast(data?.error || "Không thể đồng bộ Google Calendar. Hãy kiểm tra quyền Calendar trên Apps Script.", true);
    }
  } catch (err) {
    showToast("Lỗi kết nối khi đồng bộ Google Calendar.", true);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = "🔄 Đồng bộ 2 chiều Google Calendar ngay"; }
  }
}

;

/* === js/pipeline.js === */
// ============================================================================
// CRM B2B SALES & MERCHANT ACQUISITION PIPELINE (4-COLUMN DRAG & DROP KANBAN)
// ============================================================================

const PIPELINE_STAGES = [
  { id: "STAGE_OPEN", title: "1. Mới mở trò chuyện", headerCls: "text-slate-700 border-slate-200", badgeCls: "bg-slate-200 text-slate-700", cardBorder: "border-slate-200", colBg: "bg-slate-50 border-slate-200" },
  { id: "STAGE_CONSULT", title: "2. Tư vấn & Hẹn gặp", headerCls: "text-blue-700 border-slate-200", badgeCls: "bg-blue-100 text-blue-800", cardBorder: "border-blue-200", colBg: "bg-slate-50 border-slate-200" },
  { id: "STAGE_NEGOTIATE", title: "3. Báo giá & Đàm phán", headerCls: "text-amber-700 border-slate-200", badgeCls: "bg-amber-100 text-amber-800", cardBorder: "border-amber-200", colBg: "bg-slate-50 border-slate-200" },
  { id: "STAGE_WON", title: "4. Đã chốt ký → Triển khai mới", headerCls: "text-teal-700 border-slate-200", badgeCls: "bg-teal-100 text-teal-800", cardBorder: "border-teal-200", colBg: "bg-slate-50 border-slate-200" }
];

let _draggedDealId = null;
let _showPausedDeals = false;
let _pipelineFilter = "ALL";

function setPipelineFilter(mode) {
  _pipelineFilter = mode;
  ["ALL", "URGENT", "RECENT"].forEach(k => {
    const btn = document.getElementById(`pl-filter-${k}`);
    if (!btn) return;
    btn.className = k === mode
      ? "px-3 py-1.5 rounded-full font-bold bg-teal-600 text-white transition"
      : "px-3 py-1.5 rounded-full font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition";
  });
  renderPipelineView();
}

function getDefaultDealsSeed() {
  const todayIso = typeof getIsoDateOffset === "function" ? getIsoDateOffset(0) : new Date().toISOString().slice(0, 10);
  const plus2 = typeof getIsoDateOffset === "function" ? getIsoDateOffset(2) : todayIso;
  return [
    {
      id: "deal-katinat",
      brand: "Katinat Saigon Kafe",
      legal_name: "CÔNG TY CỔ PHẦN CAFÉ KATINAT",
      tax_code: "0316123456",
      contact_name: "Anh Minh",
      phone: "0909123456",
      model: "Tích hợp Loyalty CRM & Cổng VietQR Động",
      expected_gmv: "~150M GMV/tháng",
      stage: "STAGE_OPEN",
      next_action: "Gửi tài liệu giới thiệu qua Zalo",
      followup_date: todayIso,
      notes: ["Khách đồng ý mở cuộc trò chuyện, hẹn gửi thông tin."],
      paused: false,
      handed_over_ob_id: ""
    },
    {
      id: "deal-gs25",
      brand: "GS25 Vietnam (250+ Cửa Hàng)",
      legal_name: "CÔNG TY TNHH GS25 VIỆT NAM",
      tax_code: "0314789012",
      contact_name: "Chị Lan (BD)",
      phone: "0918222333",
      model: "SmartPOS quầy thu ngân kết hợp đối soát T+1",
      expected_gmv: "~800M GMV/tháng",
      stage: "STAGE_CONSULT",
      next_action: "Họp demo giải pháp với team vận hành",
      followup_date: plus2,
      notes: ["Đã gửi tài liệu kỹ thuật sơ bộ."],
      paused: false,
      handed_over_ob_id: ""
    },
    {
      id: "deal-goldengate",
      brand: "Golden Gate Group (400+ Nhà Hàng)",
      legal_name: "CÔNG TY CỔ PHẦN TẬP ĐOÀN GOLDEN GATE",
      tax_code: "0102721191",
      contact_name: "Anh Tuấn",
      phone: "0988777666",
      model: "Biểu phí thẻ quốc tế & Phụ lục hoàn tiền 24h",
      expected_gmv: "~2.5 Tỷ GMV/tháng",
      stage: "STAGE_NEGOTIATE",
      next_action: "Chốt phụ lục biểu phí để trình ký",
      followup_date: todayIso,
      notes: ["Pháp chế đối tác đang rà soát điều khoản."],
      paused: false,
      handed_over_ob_id: ""
    }
  ];
}

function ensurePipelineDealsState() {
  if (typeof state === "undefined" || !state) return [];
  if (!Array.isArray(state.deals)) {
    state.deals = getDefaultDealsSeed();
  }
  return state.deals;
}

function getDealFollowupBadge(deal) {
  if (!deal.followup_date || deal.stage === "STAGE_WON") return "";
  const todayIso = typeof getIsoDateOffset === "function" ? getIsoDateOffset(0) : new Date().toISOString().slice(0, 10);
  const tParts = todayIso.split("-");
  const fParts = deal.followup_date.split("-");
  if (tParts.length !== 3 || fParts.length !== 3) return "";
  const todayMid = new Date(Number(tParts[0]), Number(tParts[1]) - 1, Number(tParts[2]));
  const fMid = new Date(Number(fParts[0]), Number(fParts[1]) - 1, Number(fParts[2]));
  const diff = Math.round((fMid - todayMid) / 86400000);
  const dateVi = `${fParts[2]}/${fParts[1]}`;

  if (diff < 0) {
    return `<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-bold">Trễ hẹn ${Math.abs(diff)}d (${dateVi})</span>`;
  }
  if (diff === 0) {
    return `<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold">Hẹn hôm nay</span>`;
  }
  return `<span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-semibold">Hẹn ${dateVi}</span>`;
}

function getDealUrgencyDays(deal) {
  if (!deal.followup_date || deal.stage === "STAGE_WON") return 9999;
  const todayIso = typeof getIsoDateOffset === "function" ? getIsoDateOffset(0) : new Date().toISOString().slice(0, 10);
  const tParts = todayIso.split("-");
  const fParts = deal.followup_date.split("-");
  if (tParts.length !== 3 || fParts.length !== 3) return 9999;
  const todayMid = new Date(Number(tParts[0]), Number(tParts[1]) - 1, Number(tParts[2]));
  const fMid = new Date(Number(fParts[0]), Number(fParts[1]) - 1, Number(fParts[2]));
  return Math.round((fMid - todayMid) / 86400000);
}

function renderPipelineView() {
  const board = document.getElementById("pipeline-kanban");
  if (!board) return;
  const deals = ensurePipelineDealsState();
  const query = (document.getElementById("pipeline-search-input")?.value || "").trim().toLowerCase();
  const todayIso = typeof getIsoDateOffset === "function" ? getIsoDateOffset(0) : new Date().toISOString().slice(0, 10);
  const sevenDaysAgo = typeof getIsoDateOffset === "function" ? getIsoDateOffset(-7) : todayIso;

  const activeDeals = deals.filter(d => {
    if (d.paused) return false;
    if (query) {
      const hay = `${d.brand || ""} ${d.legal_name || ""} ${d.tax_code || ""} ${d.contact_name || ""} ${d.phone || ""} ${d.model || ""} ${(d.notes || []).join(" ")}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    if (_pipelineFilter === "URGENT") {
      return getDealUrgencyDays(d) <= 0;
    }
    if (_pipelineFilter === "RECENT") {
      return !d.created_at || d.created_at >= sevenDaysAgo;
    }
    return true;
  });
  const pausedDeals = deals.filter(d => d.paused);

  const toggleBtn = document.getElementById("btn-toggle-paused-deals");
  if (toggleBtn) {
    toggleBtn.textContent = _showPausedDeals
      ? `Ẩn deal tạm dừng (${pausedDeals.length})`
      : `Deal tạm dừng (${pausedDeals.length})`;
  }

  board.innerHTML = PIPELINE_STAGES.map((col, colIdx) => {
    const colDeals = activeDeals
      .filter(d => d.stage === col.id)
      .sort((a, b) => getDealUrgencyDays(a) - getDealUrgencyDays(b));
    const cardsHtml = colDeals.length === 0
      ? `<div class="p-4 text-center border border-dashed border-slate-200 rounded-xl text-[11px] text-slate-400">Kéo thả thương vụ vào đây</div>`
      : colDeals.map(deal => {
          const latestNote = Array.isArray(deal.notes) && deal.notes.length > 0 ? deal.notes[0] : "";
          const prevStage = colIdx > 0 ? PIPELINE_STAGES[colIdx - 1].id : "";
          const nextStage = colIdx < PIPELINE_STAGES.length - 1 ? PIPELINE_STAGES[colIdx + 1].id : "";
          const followupBadge = getDealFollowupBadge(deal);
          const isHandedOver = Boolean(deal.handed_over_ob_id || deal.handed_over_merchant_id);

          return `
            <div draggable="true"
                 ondragstart="onDealDragStart(event, '${deal.id}')"
                 ondragend="onDealDragEnd(event)"
                 data-deal-id="${deal.id}"
                 class="bg-white p-3.5 rounded-xl border ${col.cardBorder} shadow-xs cursor-grab active:cursor-grabbing hover:border-teal-400 transition space-y-2.5">
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <div class="text-xs font-bold text-slate-900 leading-snug">${deal.brand}</div>
                  ${deal.legal_name || deal.tax_code ? `<div class="text-[10px] text-slate-500 mt-0.5 truncate" title="${deal.legal_name || ""}">${deal.legal_name || ""}${deal.legal_name && deal.tax_code ? " • " : ""}${deal.tax_code ? "MST: " + deal.tax_code : ""}</div>` : ""}
                  ${deal.contact_name || deal.phone ? `<div class="text-[11px] text-slate-500 mt-0.5 truncate">${deal.contact_name || ""}${deal.contact_name && deal.phone ? " • " : ""}${deal.phone ? `<a href="tel:${deal.phone}" class="text-teal-700 font-semibold hover:underline" onclick="event.stopPropagation()">${deal.phone}</a>` : ""}</div>` : ""}
                </div>
                <button type="button" onclick="openDealModal('${deal.id}')" aria-label="Chỉnh sửa ${deal.brand}" class="text-slate-400 hover:text-teal-700 p-1 shrink-0">
                  <i data-lucide="edit-3" class="w-3.5 h-3.5"></i>
                </button>
              </div>

              ${deal.model ? `<div class="text-[11px] text-slate-600 leading-snug">${deal.model}</div>` : ""}

              ${deal.next_action || followupBadge ? `
                <div class="flex flex-wrap items-center justify-between gap-1.5 pt-1">
                  ${deal.next_action ? `<span class="text-[10px] font-semibold text-slate-700 min-w-0 truncate flex-1" title="${deal.next_action}">→ ${deal.next_action}</span>` : "<span></span>"}
                  ${followupBadge}
                </div>
              ` : ""}

              ${latestNote ? `<div class="p-2 rounded-lg bg-slate-50 border border-slate-100 text-[10px] text-slate-600 leading-relaxed">${latestNote}</div>` : ""}

              <div class="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-1.5 text-[10px]">
                <span class="font-bold text-teal-700 shrink-0 whitespace-nowrap">${deal.expected_gmv || "Chưa ước tính"}</span>
                <div class="flex items-center gap-1 shrink-0 ml-auto">
                  ${prevStage ? `<button type="button" onclick="moveDealStage('${deal.id}', '${prevStage}')" title="Lùi lại 1 bước" class="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold">←</button>` : ""}
                  ${nextStage ? `<button type="button" onclick="moveDealStage('${deal.id}', '${nextStage}')" title="Chuyển sang bước tiếp theo" class="px-1.5 py-0.5 rounded bg-teal-50 hover:bg-teal-100 text-teal-800 font-bold">→</button>` : ""}
                  <button type="button" onclick="openZaloOutreachForDeal('${deal.id}')" title="Soạn tin nhắn Zalo chào khách" class="px-1.5 py-0.5 rounded bg-teal-50 hover:bg-teal-100 text-teal-800 font-bold">Zalo</button>
                  <button type="button" onclick="quickAddDealNote('${deal.id}')" title="Ghi chú nhanh sau trao đổi" class="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold">+ Note</button>
                </div>
              </div>

              ${col.id === "STAGE_WON" ? `
                <div class="pt-1">
                  ${isHandedOver
                    ? `<button type="button" onclick="openHandedOverOnboarding('${deal.handed_over_ob_id || ""}')" class="w-full py-1.5 rounded-lg bg-teal-50 border border-teal-200 text-teal-800 text-[11px] font-bold hover:bg-teal-100 transition">Đã đưa vào Triển Khai Mới →</button>`
                    : `<button type="button" onclick="handoverDealToOnboarding('${deal.id}')" class="w-full py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-bold transition shadow-xs">Chốt ký → Đưa vào Triển Khai Mới</button>`
                  }
                </div>
              ` : ""}
            </div>
          `;
        }).join("");

    return `
      <div class="${col.colBg} rounded-xl p-3 border flex flex-col min-h-[260px] transition-colors"
           ondragover="onPipelineColDragOver(event)"
           ondragleave="onPipelineColDragLeave(event)"
           ondrop="onPipelineColDrop(event, '${col.id}')">
        <div class="flex items-center justify-between pb-2 mb-2 border-b ${col.headerCls} text-xs font-bold shrink-0">
          <span>${col.title}</span>
          <span class="${col.badgeCls} px-2 py-0.5 rounded-full text-[10px] shrink-0">${colDeals.length} Deal</span>
        </div>
        <div class="space-y-2.5 flex-1 overflow-y-auto pr-1" style="max-height: 62vh;">
          ${cardsHtml}
        </div>
      </div>
    `;
  }).join("");

  const pausedWrap = document.getElementById("pipeline-paused-drawer");
  if (pausedWrap) {
    if (_showPausedDeals && pausedDeals.length > 0) {
      pausedWrap.classList.remove("hidden");
      pausedWrap.innerHTML = `
        <div class="text-xs font-bold text-slate-700 mb-2">Thương vụ đang tạm dừng / ngủ đông (${pausedDeals.length})</div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          ${pausedDeals.map(d => {
            const todayIso = getTodayIsoLocal();
            const isDueWakeup = Boolean(d.wakeup_date && d.wakeup_date <= todayIso);
            const wakeupBadge = d.wakeup_date
              ? `<span class="inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-bold ${isDueWakeup ? "bg-amber-100 text-amber-800" : "bg-slate-200 text-slate-600"}">${isDueWakeup ? "Đến ngày hâm nóng lại" : "Hẹn mở: " + d.wakeup_date}</span>`
              : "";
            return `
            <div class="p-3 rounded-xl bg-slate-50 border ${isDueWakeup ? "border-amber-300" : "border-slate-200"} flex items-center justify-between gap-2">
              <div class="min-w-0">
                <div class="text-xs font-bold text-slate-800 truncate">${d.brand}</div>
                <div class="text-[11px] text-slate-500 truncate">${d.pause_reason || "Tạm hoãn"}</div>
                ${wakeupBadge}
              </div>
              <button type="button" onclick="togglePauseDeal('${d.id}', false)" class="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-teal-50 text-[11px] font-bold text-teal-700 shrink-0">Mở lại</button>
            </div>
          `;
          }).join("")}
        </div>
      `;
    } else {
      pausedWrap.classList.add("hidden");
    }
  }

  if (typeof updatePipelineSubTabBadges === "function") updatePipelineSubTabBadges();
  if (typeof _pipelineSubTab !== "undefined") {
    if (_pipelineSubTab === "PROSPECTS" && typeof renderProspectsView === "function") renderProspectsView();
    else if (_pipelineSubTab === "CONTACTED" && typeof renderContactedProspectsView === "function") renderContactedProspectsView();
  }
  if (typeof lucide !== "undefined") lucide.createIcons();
}

function togglePausedDealsDrawer() {
  _showPausedDeals = !_showPausedDeals;
  renderPipelineView();
}

function onDealDragStart(e, dealId) {
  _draggedDealId = dealId;
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", dealId);
  }
  if (e.currentTarget) e.currentTarget.style.opacity = "0.5";
}

function onDealDragEnd(e) {
  _draggedDealId = null;
  if (e.currentTarget) e.currentTarget.style.opacity = "";
  document.querySelectorAll("#pipeline-kanban > div").forEach(col => col.classList.remove("ring-2", "ring-teal-500"));
}

function onPipelineColDragOver(e) {
  e.preventDefault();
  if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
  if (e.currentTarget) e.currentTarget.classList.add("ring-2", "ring-teal-500");
}

function onPipelineColDragLeave(e) {
  if (e.currentTarget && !e.currentTarget.contains(e.relatedTarget)) {
    e.currentTarget.classList.remove("ring-2", "ring-teal-500");
  }
}

function onPipelineColDrop(e, targetStage) {
  e.preventDefault();
  if (e.currentTarget) e.currentTarget.classList.remove("ring-2", "ring-teal-500");
  const dealId = (e.dataTransfer && e.dataTransfer.getData("text/plain")) || _draggedDealId;
  if (dealId) moveDealStage(dealId, targetStage);
}

function mapSheetStageToBportalStage(sheetStage) {
  const s = String(sheetStage || "").trim().toLowerCase();
  if (!s) return { stage: "STAGE_OPEN", paused: false };
  if (s.includes("closed lost")) return { stage: "STAGE_OPEN", paused: true };
  if (s.includes("closed won") || s.includes("ký kết kỹ thuật") || s.includes("tích hợp") || s.includes("pilot") || s.includes("activated") || s.includes("transacting")) {
    return { stage: "STAGE_WON", paused: false };
  }
  if (s.includes("báo giá") || s.includes("proposal") || s.includes("negotiation")) {
    return { stage: "STAGE_NEGOTIATE", paused: false };
  }
  if (s.includes("qualified") || s.includes("meeting")) {
    return { stage: "STAGE_CONSULT", paused: false };
  }
  return { stage: "STAGE_OPEN", paused: false };
}

function mapBportalStageToSheetStage(stage, isPaused) {
  if (isPaused) return "Closed Lost";
  if (stage === "STAGE_CONSULT") return "Meeting";
  if (stage === "STAGE_NEGOTIATE") return "Negotiation";
  if (stage === "STAGE_WON") return "Closed Won";
  return "Connected";
}

const SYS_LEADS_SHEET_CONFIG_ID = "__sys_leads_sheet_url__";

function getConfiguredLeadsSheetUrl() {
  const fromLocal = (localStorage.getItem("bportal_leads_sheet_url") || "").trim();
  if (fromLocal) return fromLocal;
  if (typeof state !== "undefined" && state && Array.isArray(state.folders)) {
    const rec = state.folders.find(f => f && f.id === SYS_LEADS_SHEET_CONFIG_ID);
    if (rec && rec.path) return String(rec.path).trim();
  }
  return "";
}

function saveConfiguredLeadsSheetUrl(rawUrl) {
  const cleanUrl = String(rawUrl || "").trim();
  if (!cleanUrl) return;
  localStorage.setItem("bportal_leads_sheet_url", cleanUrl);
  if (typeof isDemoUser === "function" && isDemoUser()) return;
  if (typeof state === "undefined" || !state) return;
  if (!Array.isArray(state.folders)) state.folders = [];
  const existing = state.folders.find(f => f && f.id === SYS_LEADS_SHEET_CONFIG_ID);
  if (existing) {
    if (existing.path === cleanUrl) return;
    existing.path = cleanUrl;
  } else {
    state.folders.push({
      id: SYS_LEADS_SHEET_CONFIG_ID,
      merchant_id: "__sys_config__",
      title: "Leads Sheet URL",
      path: cleanUrl,
      note: "BPortal Cloud Config — đồng bộ Link Google Sheet Leads đa thiết bị"
    });
  }
  if (typeof saveStateStorage === "function") saveStateStorage();
}

function restoreConfiguredLeadsSheetUrlFromState() {
  if (typeof isDemoUser === "function" && isDemoUser()) return;
  if (typeof state === "undefined" || !state || !Array.isArray(state.folders)) return;
  const rec = state.folders.find(f => f && f.id === SYS_LEADS_SHEET_CONFIG_ID && f.path);
  const localUrl = (localStorage.getItem("bportal_leads_sheet_url") || "").trim();
  if (rec && rec.path) {
    const cloudUrl = String(rec.path).trim();
    if (cloudUrl && cloudUrl !== localUrl) {
      localStorage.setItem("bportal_leads_sheet_url", cloudUrl);
    }
  } else if (localUrl) {
    // Máy hiện tại đã có Link Sheet từ trước nhưng Cloud chưa có -> tự đẩy lên Cloud cho các máy khác
    saveConfiguredLeadsSheetUrl(localUrl);
  }
}

function getConfiguredLeadsSheetTarget() {
  const savedUrl = getConfiguredLeadsSheetUrl();
  const idMatch = savedUrl.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  const gidMatch = savedUrl.match(/gid=(\d+)/);
  if (idMatch) {
    return { sheetId: idMatch[1], gid: gidMatch ? gidMatch[1] : "" };
  }
  return { sheetId: "", gid: "" };
}

function syncPipelineDealToSheet(deal, overrideSheetStage) {
  if (!deal || typeof postDataToGoogleSheets !== "function") return;
  if (typeof isDemoUser === "function" && isDemoUser()) return;
  const target = getConfiguredLeadsSheetTarget();
  if (!target.sheetId) return;
  postDataToGoogleSheets({
    action: "SYNC_PIPELINE_LEAD",
    sheet_id: target.sheetId,
    gid: target.gid,
    sheet_stage: overrideSheetStage || mapBportalStageToSheetStage(deal.stage, deal.paused),
    append_if_missing: true,
    deal: deal
  });
}

function isExternalLeadActiveForPipeline(row) {
  const stageStr = String(row["Deal Stage"] || "").trim().toLowerCase();
  const leadId = String(row["Lead ID"] || "").trim().toUpperCase();
  if (leadId.startsWith("BP-")) return true;
  if (!stageStr) return false;
  return (
    stageStr.includes("connected") ||
    stageStr.includes("qualified") ||
    stageStr.includes("meeting") ||
    stageStr.includes("báo giá") ||
    stageStr.includes("proposal") ||
    stageStr.includes("negotiation") ||
    stageStr.includes("closed won") ||
    stageStr.includes("closed lost") ||
    stageStr.includes("ký kết kỹ thuật") ||
    stageStr.includes("tích hợp") ||
    stageStr.includes("pilot")
  );
}

let _isSyncingPipeline = false;

async function syncPipelineDealsFromSheet(silent = false) {
  if (_isSyncingPipeline) return;
  if (typeof isDemoUser === "function" && isDemoUser()) return;
  const apiUrl = (typeof API_ENDPOINT !== "undefined" && API_ENDPOINT) ? API_ENDPOINT : (localStorage.getItem("bryan_portal_api") || "");
  if (!apiUrl) return;
  const userEmail = typeof getCurrentUserEmail === "function" ? getCurrentUserEmail() : "";
  const sessionToken = typeof getCurrentSessionToken === "function" ? getCurrentSessionToken() : "";
  if (!userEmail || !sessionToken) return;
  const target = getConfiguredLeadsSheetTarget();
  if (!target.sheetId) {
    if (!silent && typeof showToast === "function") {
      showToast("Chưa gắn link Google Sheet Leads riêng. Bấm 'Nạp từ Excel / Sheet' để dán link Sheet của bạn.", true);
    }
    return;
  }
  _isSyncingPipeline = true;

  try {
    const res = await fetch(apiUrl, {
      method: "POST",
      body: JSON.stringify({
        action: "GET_EXTERNAL_LEADS",
        owner_email: userEmail,
        session_token: sessionToken,
        sheet_id: target.sheetId,
        gid: target.gid
      })
    });
    const data = await res.json();
    if (data && data.status === 401 && typeof handleSessionExpired_ === "function") {
      handleSessionExpired_(data.error);
      return;
    }
    if (!data || !data.success || !Array.isArray(data.leads)) {
      if (!silent && typeof showToast === "function") {
        showToast("Chưa kéo được Leads từ Sheet (hãy kiểm tra đã cập nhật Code.gs lên Apps Script chưa).", true);
      }
      return;
    }

    if (typeof ingestExternalLeadsIntoProspects === "function") {
      ingestExternalLeadsIntoProspects(data.leads);
    }

    const activeRows = data.leads.filter(isExternalLeadActiveForPipeline);
    const existing = ensurePipelineDealsState();
    const existingByKey = new Map();
    existing.forEach(d => {
      if (d.lead_id) existingByKey.set("id:" + d.lead_id.toLowerCase(), d);
      if (d.brand) existingByKey.set("brand:" + d.brand.toLowerCase(), d);
    });

    const cleanVal = v => (/^unknown$/i.test(String(v || "").trim()) ? "" : String(v || "").trim());
    const syncedDeals = activeRows.map((row, idx) => {
      const leadId = cleanVal(row["Lead ID"]);
      const brand = cleanVal(row["Thương hiệu"]) || cleanVal(row["Pháp nhân"]);
      if (!brand) return null;
      const prev = (leadId && existingByKey.get("id:" + leadId.toLowerCase())) || existingByKey.get("brand:" + brand.toLowerCase()) || null;
      const mapped = mapSheetStageToBportalStage(row["Deal Stage"]);
      const noteText = cleanVal(row["Ghi chú & giả thuyết"] || row["Ghi chú"]);
      const notes = prev && Array.isArray(prev.notes) && prev.notes.length > 0 ? prev.notes : (noteText ? [noteText] : []);
      if (noteText && notes[0] !== noteText && (!prev || prev.notes?.[0] !== noteText)) {
        notes[0] = noteText;
      }

      return {
        id: prev ? prev.id : ("deal-sh-" + (leadId || idx)),
        lead_id: leadId,
        brand,
        legal_name: cleanVal(row["Pháp nhân"]) || (prev ? prev.legal_name : ""),
        tax_code: cleanVal(row["MST"]) || (prev ? prev.tax_code : ""),
        industry: cleanVal(row["Ngành"]) || (prev ? prev.industry : ""),
        contact_name: prev ? prev.contact_name : "",
        phone: cleanVal(row["Contact công khai"]) || (prev ? prev.phone : ""),
        model: cleanVal(row["Giải pháp Payoo"]) || (prev ? prev.model : ""),
        expected_gmv: prev ? prev.expected_gmv : "",
        stage: mapped.stage,
        sheet_stage: cleanVal(row["Deal Stage"]),
        next_action: cleanVal(row["Next Action"]) || (prev ? prev.next_action : ""),
        followup_date: cleanVal(row["Next Action Due"]) || (prev ? prev.followup_date : ""),
        created_at: cleanVal(row["Ngày cập nhật"] || row["Ngày quét"]) || (prev ? prev.created_at : ""),
        last_activity_at: (prev && prev.last_activity_at) || cleanVal(row["Ngày cập nhật"] || row["Ngày quét"]) || getTodayIsoLocal(),
        wakeup_date: prev ? (prev.wakeup_date || "") : "",
        notes,
        paused: mapped.paused,
        pause_reason: prev && prev.pause_reason ? prev.pause_reason : (mapped.paused ? "Closed Lost (Sheet)" : ""),
        handed_over_ob_id: prev ? (prev.handed_over_ob_id || "") : ""
      };
    }).filter(Boolean);

    if (syncedDeals.length > 0) {
      state.deals = syncedDeals;
      if (typeof getUserStateStorageKey === "function") {
        localStorage.setItem(getUserStateStorageKey(), JSON.stringify(state));
      }
      renderPipelineView();
    }
    if (!silent && typeof showToast === "function") {
      showToast(`✓ Đã đồng bộ ${syncedDeals.length} thương vụ từ Google Sheet Leads!`);
    }
  } catch (err) {
    if (!silent && typeof showToast === "function") {
      showToast("Không thể đồng bộ Phễu Bán Hàng từ Google Sheet.", true);
    }
  } finally {
    _isSyncingPipeline = false;
  }
}

function getTodayIsoLocal() {
  return typeof getIsoDateOffset === "function" ? getIsoDateOffset(0) : new Date().toISOString().slice(0, 10);
}

function getDealStaleStatus(deal) {
  if (!deal || deal.paused || deal.stage === "STAGE_WON" || deal.handed_over_ob_id) return null;
  const baseStr = deal.last_activity_at || deal.created_at;
  if (!baseStr || !/^\d{4}-\d{2}-\d{2}$/.test(baseStr)) return null;
  const todayStr = getTodayIsoLocal();
  const baseDate = new Date(baseStr + "T00:00:00");
  const todayDate = new Date(todayStr + "T00:00:00");
  if (Number.isNaN(baseDate.getTime()) || Number.isNaN(todayDate.getTime())) return null;
  const days = Math.floor((todayDate - baseDate) / 86400000);
  if (days < 3 || days > 16) return null; // Chỉ nhắc nhịp 3 -> 7 -> 14 ngày; quá 16 ngày tự động ngừng nhắc
  if (days >= 14) {
    return {
      level: "FINAL_14",
      days,
      badge: `Nhắc cuối ${days}d`,
      label: `${days} ngày chưa tương tác — Chốt bám tiếp hoặc cho Ngủ đông`
    };
  }
  if (days >= 7) {
    return {
      level: "COLD_7",
      days,
      badge: `Nguội ${days}d`,
      label: `${days} ngày chưa tương tác — Cần hỏi thăm tiến độ`
    };
  }
  return {
    level: "WARM_3",
    days,
    badge: `Nhắc ${days}d`,
    label: `${days} ngày chưa tương tác — Nhắc nhẹ khách`
  };
}

function hibernateDeal(dealId, days = 60) {
  const deals = ensurePipelineDealsState();
  const deal = deals.find(d => d.id === dealId);
  if (!deal) return;
  const safeDays = Number(days) > 0 ? Number(days) : 60;
  const wakeupDate = typeof getIsoDateOffset === "function"
    ? getIsoDateOffset(safeDays)
    : new Date(Date.now() + safeDays * 86400000).toISOString().slice(0, 10);
  deal.paused = true;
  deal.wakeup_date = wakeupDate;
  deal.pause_reason = `Ngủ đông ${safeDays} ngày (hẹn mở lại ${wakeupDate})`;
  deal.last_activity_at = getTodayIsoLocal();
  deal.sheet_stage = mapBportalStageToSheetStage(deal.stage, true);
  saveStateStorage();
  renderPipelineView();
  syncPipelineDealToSheet(deal);
  if (typeof showToast === "function") {
    showToast(`Đã cho "${deal.brand}" ngủ đông ${safeDays} ngày (hẹn mở lại ${wakeupDate}).`);
  }
}

function formatDealContactGreeting(rawName) {
  const clean = String(rawName || "").replace(/\s*\([^)]*\)/g, "").trim();
  if (!clean) return { salutation: "anh/chị", greetingName: "anh/chị" };
  if (/^chị\s+/i.test(clean)) {
    const nameOnly = clean.replace(/^chị\s+/i, "").trim();
    return { salutation: "chị", greetingName: `chị ${nameOnly}` };
  }
  if (/^anh\s+/i.test(clean)) {
    const nameOnly = clean.replace(/^anh\s+/i, "").trim();
    return { salutation: "anh", greetingName: `anh ${nameOnly}` };
  }
  return { salutation: "anh/chị", greetingName: `anh/chị ${clean}` };
}

function formatCleanBrandName(rawBrand) {
  return String(rawBrand || "").replace(/\s*\([^)]*\)/g, "").trim() || "bên mình";
}

function buildDealFollowupTemplate(deal, mode) {
  if (!deal) return "";
  const { salutation, greetingName } = formatDealContactGreeting(deal.contact_name);
  const brand = formatCleanBrandName(deal.brand);
  const opener = `Hi ${greetingName}, lại là em Trí đây :d .`;

  if (mode === "WAKEUP") {
    return `${opener} Lâu rồi mới nhắn lại, dạo này bên ${brand} công việc ổn chứ ${salutation}? Đợt này bên mình đã có kế hoạch triển khai lại chưa ạ?`;
  }
  if (mode === "FINAL_14") {
    return `${opener} Chắc đợt này bên ${brand} đang bận nhiều đầu việc rồi đúng không ${salutation}? Nếu chưa gấp thì em xin phép tạm note lại, khi nào bên mình cần triển khai cứ ới em nhé.`;
  }
  if (mode === "COLD_7") {
    return `${opener} Không biết tình hình bên ${brand} dạo này tới đâu rồi ${salutation}? Team mình có cần em hỗ trợ thêm thông tin gì không ạ?`;
  }
  return `${opener} Bên ${brand} đã kịp xem qua phương án hôm trước chưa ${salutation}? Cần em hỗ trợ thêm gì cứ nhắn em nhé.`;
}

function copyDealFollowupText(text, brandLabel) {
  if (!text) return;
  const onDone = () => {
    if (typeof showToast === "function") {
      showToast(`Đã chép mẫu tin nhắn follow-up cho "${brandLabel || "đối tác"}"!`);
    }
  };
  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    navigator.clipboard.writeText(text).then(onDone).catch(() => {});
    return;
  }
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand("copy"); } catch (_) {}
  ta.remove();
  onDone();
}

function copyDealFollowupTemplate(dealId, mode) {
  const deals = ensurePipelineDealsState();
  const deal = deals.find(d => d.id === dealId);
  if (!deal) return;
  const st = getDealStaleStatus(deal);
  const resolvedMode = mode || (deal.paused ? "WAKEUP" : (st ? st.level : "WARM_3"));
  copyDealFollowupText(buildDealFollowupTemplate(deal, resolvedMode), deal.brand);
}

function copyModalFollowupTemplate() {
  const ta = document.getElementById("deal-followup-template");
  const brand = document.getElementById("deal-brand")?.value?.trim() || "đối tác";
  if (!ta || !ta.value.trim()) return;
  copyDealFollowupText(ta.value.trim(), brand);
}

function getStalePipelineAlerts() {
  const deals = ensurePipelineDealsState();
  const todayIso = getTodayIsoLocal();
  const alerts = [];

  deals.forEach(d => {
    if (d.paused && d.wakeup_date && d.wakeup_date <= todayIso) {
      alerts.push({
        kind: "PHỄU DEAL",
        title: `Hâm nóng lại: ${d.brand}`,
        sub: `Đã đến hẹn mở lại (${d.wakeup_date})`,
        due_date: d.wakeup_date,
        action: `navigateTo('PIPELINE'); if (typeof togglePausedDealsDrawer === 'function') { _showPausedDeals = true; renderPipelineView(); }`,
        custom_badge: `<span class="px-2 py-0.5 rounded text-[10px] font-extrabold bg-teal-100 text-teal-800">Đến hẹn mở lại</span>`,
        quick_action_html: `<div class="flex items-center gap-1 shrink-0"><button type="button" onclick="event.stopPropagation(); copyDealFollowupTemplate('${d.id}', 'WAKEUP');" class="px-2 py-0.5 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-[10px] font-bold">Copy mẫu</button><button type="button" onclick="event.stopPropagation(); togglePauseDeal('${d.id}', false); if (typeof renderDashboardUpcomingDeadlines === 'function') renderDashboardUpcomingDeadlines();" class="px-2 py-0.5 rounded bg-teal-600 hover:bg-teal-700 text-white text-[10px] font-bold">Mở lại</button></div>`
      });
      return;
    }

    const st = getDealStaleStatus(d);
    if (!st) return;
    const badgeClass = st.level === "FINAL_14"
      ? "bg-rose-100 text-rose-700"
      : (st.level === "COLD_7" ? "bg-amber-100 text-amber-800" : "bg-sky-100 text-sky-800");
    alerts.push({
      kind: "PHỄU DEAL",
      title: `${d.brand}${d.next_action ? " — " + d.next_action : ""}`,
      sub: st.label,
      due_date: todayIso,
      action: `navigateTo('PIPELINE'); openDealModal('${d.id}');`,
      custom_badge: `<span class="px-2 py-0.5 rounded text-[10px] font-extrabold ${badgeClass}">${st.badge}</span>`,
      quick_action_html: `<div class="flex items-center gap-1 shrink-0"><button type="button" onclick="event.stopPropagation(); copyDealFollowupTemplate('${d.id}', '${st.level}');" class="px-2 py-0.5 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-[10px] font-bold">Copy mẫu</button><button type="button" onclick="event.stopPropagation(); hibernateDeal('${d.id}', 60); if (typeof renderDashboardUpcomingDeadlines === 'function') renderDashboardUpcomingDeadlines();" class="px-2 py-0.5 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-[10px] font-bold">Ngủ đông 60d</button></div>`
    });
  });

  return alerts;
}

function moveDealStage(dealId, targetStage) {
  const deals = ensurePipelineDealsState();
  const deal = deals.find(d => d.id === dealId);
  if (!deal || deal.stage === targetStage) return;
  deal.stage = targetStage;
  deal.last_activity_at = getTodayIsoLocal();
  deal.sheet_stage = mapBportalStageToSheetStage(targetStage, deal.paused);
  saveStateStorage();
  renderPipelineView();
  syncPipelineDealToSheet(deal);
  const st = PIPELINE_STAGES.find(s => s.id === targetStage);
  if (typeof showToast === "function") {
    showToast(`Đã chuyển "${deal.brand}" sang ${st ? st.title : targetStage}`);
  }
}

function quickAddDealNote(dealId) {
  const deals = ensurePipelineDealsState();
  const deal = deals.find(d => d.id === dealId);
  if (!deal) return;
  const note = prompt(`Ghi chú nhanh sau trao đổi với ${deal.brand}:`);
  if (!note || !note.trim()) return;
  const now = new Date();
  const stamp = `${String(now.getDate()).padStart(2, "0")}/${String(now.getMonth() + 1).padStart(2, "0")}`;
  if (!Array.isArray(deal.notes)) deal.notes = [];
  deal.notes.unshift(`[${stamp}] ${note.trim()}`);
  deal.last_activity_at = getTodayIsoLocal();
  saveStateStorage();
  renderPipelineView();
  syncPipelineDealToSheet(deal);
  if (typeof showToast === "function") showToast("Đã lưu ghi chú nhanh!");
}

function togglePauseDeal(dealId, pauseState) {
  const deals = ensurePipelineDealsState();
  const deal = deals.find(d => d.id === dealId);
  if (!deal) return;
  if (pauseState) {
    const reason = prompt(`Lý do tạm dừng "${deal.brand}" (VD: Hẹn quý sau, Chờ ngân sách):`, "Hẹn dịp khác");
    if (reason === null) return;
    deal.paused = true;
    deal.wakeup_date = "";
    deal.pause_reason = reason.trim() || "Tạm dừng";
  } else {
    deal.paused = false;
    deal.wakeup_date = "";
    deal.pause_reason = "";
    deal.last_activity_at = getTodayIsoLocal();
  }
  deal.sheet_stage = mapBportalStageToSheetStage(deal.stage, deal.paused);
  saveStateStorage();
  renderPipelineView();
  syncPipelineDealToSheet(deal);
}

function openHandedOverOnboarding(obId) {
  if (obId && typeof activeOnboardingId !== "undefined") {
    activeOnboardingId = obId;
  }
  navigateTo("ONBOARDING");
}

function handoverDealToOnboarding(dealId) {
  const deals = ensurePipelineDealsState();
  const deal = deals.find(d => d.id === dealId);
  if (!deal) return;
  if (deal.handed_over_ob_id) {
    openHandedOverOnboarding(deal.handed_over_ob_id);
    return;
  }

  const shortBrand = deal.brand.split("(")[0].trim();
  const tasks = typeof generateSopTasks === "function" ? generateSopTasks("POS", 0) : [];
  const newOb = {
    id: "ob-" + Date.now().toString().slice(-5),
    merchant_name: deal.legal_name || deal.brand,
    tax_code: deal.tax_code || "",
    address: deal.address || "",
    brand_name: shortBrand,
    industry: "Chuỗi B2B Enterprise",
    contact_name: deal.contact_name || "",
    channel: "POS",
    vetting_status: "PENDING",
    vetting_done_ids: [],
    total_steps: tasks.length,
    tasks: tasks
  };

  if (typeof onboardingList !== "undefined" && Array.isArray(onboardingList)) {
    onboardingList.unshift(newOb);
    if (typeof activeOnboardingId !== "undefined") activeOnboardingId = newOb.id;
    if (typeof onboardingViewMode !== "undefined") onboardingViewMode = "VETTING";
    if (typeof saveOnboardingStorage === "function") saveOnboardingStorage();
  }

  deal.handed_over_ob_id = newOb.id;
  saveStateStorage();
  renderPipelineView();
  if (typeof updateAllKpis === "function") updateAllKpis();
  if (typeof showToast === "function") showToast(`Đã đưa "${shortBrand}" vào mục Triển Khai Mới!`);
  navigateTo("ONBOARDING");
}

function ensureDealModal() {
  if (document.getElementById("modal-pipeline-deal")) return;
  const el = document.createElement("div");
  el.id = "modal-pipeline-deal";
  el.className = "hidden fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4";
  el.innerHTML = `
    <div class="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
      <div class="flex items-center justify-between mb-4 pb-2 border-b border-slate-100">
        <h3 id="deal-modal-heading" class="text-base font-bold text-slate-900">Thêm Thương Vụ Mới</h3>
        <button type="button" onclick="closeDealModal()" aria-label="Đóng hộp thoại thương vụ" class="text-slate-400 hover:text-slate-600 p-1">
          <i data-lucide="x" class="w-5 h-5"></i>
        </button>
      </div>
      <form onsubmit="handleSaveDeal(event)" class="space-y-3 text-xs">
        <input type="hidden" id="deal-id-hidden" value="">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
          <div class="min-w-0">
            <label for="deal-brand" class="block font-bold text-slate-700 mb-1">Tên Thương Hiệu / Chuỗi *</label>
            <input type="text" id="deal-brand" required placeholder="VD: Katinat Saigon Kafe" class="w-full min-w-0 p-2.5 bg-slate-50 border border-slate-300 rounded-xl outline-none focus:border-teal-500">
          </div>
          <div class="min-w-0">
            <label for="deal-tax-code" class="block font-bold text-slate-700 mb-1">Mã Số Thuế (MST)</label>
            <div class="flex items-center gap-1.5 min-w-0">
              <input type="text" id="deal-tax-code" placeholder="VD: 0316123456" class="w-full min-w-0 flex-1 p-2.5 bg-slate-50 border border-slate-300 rounded-xl outline-none focus:border-teal-500 font-mono">
              <button type="button" id="btn-deal-tax-lookup" onclick="lookupDealTaxCode()" class="h-[38px] shrink-0 px-2.5 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-300 text-[11px] font-bold transition whitespace-nowrap">Tra MST</button>
            </div>
          </div>
        </div>
        <div id="deal-tax-status" class="hidden"></div>
        <div>
          <label for="deal-legal-name" class="block font-bold text-slate-700 mb-1">Tên Pháp Nhân (Công Ty Trên GPKD)</label>
          <input type="text" id="deal-legal-name" placeholder="VD: CÔNG TY CỔ PHẦN CAFÉ KATINAT" class="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl outline-none focus:border-teal-500">
        </div>
        <div>
          <label for="deal-address" class="block font-bold text-slate-700 mb-1">Địa Chỉ Trụ Sở (Trên GPKD)</label>
          <input type="text" id="deal-address" placeholder="VD: 208 Cô Bắc, Phường Cầu Ông Lãnh, TP Hồ Chí Minh" class="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl outline-none focus:border-teal-500">
        </div>
        <div class="grid grid-cols-2 gap-3 items-end">
          <div>
            <label for="deal-contact" class="block font-bold text-slate-700 mb-1">Người Liên Hệ</label>
            <input type="text" id="deal-contact" placeholder="VD: Anh Minh" class="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl outline-none">
          </div>
          <div>
            <label for="deal-phone" class="block font-bold text-slate-700 mb-1">Số Điện Thoại / Zalo</label>
            <input type="text" id="deal-phone" placeholder="0909..." class="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl outline-none">
          </div>
        </div>
        <div>
          <label for="deal-model" class="block font-bold text-slate-700 mb-1">Nhu Cầu / Mô Hình Đề Xuất</label>
          <input type="text" id="deal-model" placeholder="VD: SmartPOS + Đối soát T+1" class="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl outline-none">
        </div>
        <div class="grid grid-cols-2 gap-3 items-end">
          <div>
            <label for="deal-gmv" class="block font-bold text-slate-700 mb-1">Quy Mô Dự Kiến</label>
            <input type="text" id="deal-gmv" placeholder="VD: ~300M GMV/tháng" class="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl outline-none">
          </div>
          <div>
            <label for="deal-stage" class="block font-bold text-slate-700 mb-1">Giai Đoạn Hiện Tại</label>
            <select id="deal-stage" class="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl outline-none font-semibold">
              <option value="STAGE_OPEN">1. Mới mở trò chuyện</option>
              <option value="STAGE_CONSULT">2. Tư vấn & Hẹn gặp</option>
              <option value="STAGE_NEGOTIATE">3. Báo giá & Đàm phán</option>
              <option value="STAGE_WON">4. Đã chốt ký → Bàn giao</option>
            </select>
          </div>
        </div>
        <div class="grid grid-cols-2 gap-3 items-end">
          <div>
            <label for="deal-next-action" class="block font-bold text-slate-700 mb-1">Việc Cần Làm Tiếp Theo</label>
            <input type="text" id="deal-next-action" placeholder="VD: Gọi hỏi lại báo giá" class="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl outline-none">
          </div>
          <div>
            <label for="deal-followup-date" class="block font-bold text-slate-700 mb-1">Ngày Hẹn Nhắc</label>
            <input type="date" id="deal-followup-date" class="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl outline-none">
          </div>
        </div>
        <div>
          <label for="deal-note" class="block font-bold text-slate-700 mb-1">Ghi Chú Trao Đổi Mới Nhất</label>
          <textarea id="deal-note" rows="2" placeholder="Tóm tắt ngắn điều kiện hoặc phản hồi của khách..." class="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl outline-none focus:border-teal-500"></textarea>
        </div>
        <div id="deal-followup-template-wrap" class="hidden p-2.5 rounded-xl bg-teal-50/60 border border-teal-200/80 space-y-1.5">
          <div class="flex items-center justify-between gap-2">
            <label for="deal-followup-template" class="text-[11px] font-bold text-teal-900">Mẫu tin nhắn Follow-up gợi ý cho đối tác</label>
            <button type="button" onclick="copyModalFollowupTemplate()" class="px-2.5 py-1 rounded-lg bg-white border border-teal-300 hover:bg-teal-100 text-teal-800 text-[11px] font-bold">Copy tin nhắn</button>
          </div>
          <textarea id="deal-followup-template" rows="3" class="w-full p-2 bg-white border border-teal-200 rounded-lg text-[11px] text-slate-700 outline-none focus:border-teal-500"></textarea>
        </div>
        <div class="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
          <div class="flex items-center gap-1.5">
            <button type="button" id="btn-deal-pause" onclick="pauseDealFromModal()" class="hidden h-9 inline-flex items-center px-3 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold">Tạm dừng</button>
            <button type="button" id="btn-deal-hibernate" onclick="hibernateDealFromModal(60)" class="hidden h-9 inline-flex items-center px-3 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold" title="Ngừng nhắc và tự động hẹn mở lại sau 60 ngày">Ngủ đông 60d</button>
          </div>
          <div class="flex items-center gap-2 ml-auto">
            <button type="button" onclick="closeDealModal()" class="h-9 inline-flex items-center px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 font-bold text-slate-700">Hủy</button>
            <button type="submit" class="h-9 inline-flex items-center px-4 rounded-xl border border-transparent bg-teal-600 hover:bg-teal-700 text-white font-bold shadow-xs">Lưu Thương Vụ</button>
          </div>
        </div>
      </form>
    </div>
  `;
  document.body.appendChild(el);
}

function lookupDealTaxCode() {
  if (typeof triggerModalTaxLookup !== "function") return;
  triggerModalTaxLookup({
    taxInputId: "deal-tax-code",
    legalInputId: "deal-legal-name",
    brandInputId: "deal-brand",
    addressInputId: "deal-address",
    statusBannerId: "deal-tax-status",
    btnId: "btn-deal-tax-lookup"
  });
}

function openDealModal(dealId, prefill) {
  ensureDealModal();
  const deals = ensurePipelineDealsState();
  const deal = dealId ? deals.find(d => d.id === dealId) : null;
  const pf = (!deal && prefill && typeof prefill === "object") ? prefill : null;
  document.getElementById("deal-modal-heading").textContent = deal ? `Cập Nhật: ${deal.brand}` : "Thêm Thương Vụ Mới";
  document.getElementById("deal-id-hidden").value = deal ? deal.id : "";
  document.getElementById("deal-brand").value = deal ? deal.brand : (pf?.brand || "");
  document.getElementById("deal-legal-name").value = deal ? (deal.legal_name || "") : (pf?.legal_name || "");
  document.getElementById("deal-tax-code").value = deal ? (deal.tax_code || "") : (pf?.tax_code || "");
  const addrEl = document.getElementById("deal-address");
  if (addrEl) addrEl.value = deal ? (deal.address || "") : (pf?.address || "");
  if (pf && pf.status && typeof renderTaxLookupStatusBanner === "function") {
    renderTaxLookupStatusBanner("deal-tax-status", pf, "");
  } else if (typeof clearTaxLookupStatusBanner === "function") {
    clearTaxLookupStatusBanner("deal-tax-status");
  }
  document.getElementById("deal-contact").value = deal ? (deal.contact_name || "") : "";
  document.getElementById("deal-phone").value = deal ? (deal.phone || "") : "";
  document.getElementById("deal-model").value = deal ? (deal.model || "") : "";
  document.getElementById("deal-gmv").value = deal ? (deal.expected_gmv || "") : "";
  document.getElementById("deal-stage").value = deal ? deal.stage : "STAGE_OPEN";
  document.getElementById("deal-next-action").value = deal ? (deal.next_action || "") : "";
  document.getElementById("deal-followup-date").value = deal ? (deal.followup_date || "") : (typeof getIsoDateOffset === "function" ? getIsoDateOffset(2) : "");
  document.getElementById("deal-note").value = "";

  const pauseBtn = document.getElementById("btn-deal-pause");
  if (pauseBtn) pauseBtn.classList.toggle("hidden", !deal);
  const hibBtn = document.getElementById("btn-deal-hibernate");
  if (hibBtn) hibBtn.classList.toggle("hidden", !deal);
  const tplWrap = document.getElementById("deal-followup-template-wrap");
  const tplInput = document.getElementById("deal-followup-template");
  if (tplWrap && tplInput) {
    if (deal) {
      const st = getDealStaleStatus(deal);
      const mode = deal.paused ? "WAKEUP" : (st ? st.level : "WARM_3");
      tplInput.value = buildDealFollowupTemplate(deal, mode);
      tplWrap.classList.remove("hidden");
    } else {
      tplInput.value = "";
      tplWrap.classList.add("hidden");
    }
  }

  document.getElementById("modal-pipeline-deal").classList.remove("hidden");
  if (typeof lucide !== "undefined") lucide.createIcons();
}

function closeDealModal() {
  const modal = document.getElementById("modal-pipeline-deal");
  if (modal) modal.classList.add("hidden");
}

function pauseDealFromModal() {
  const id = document.getElementById("deal-id-hidden")?.value;
  if (!id) return;
  closeDealModal();
  togglePauseDeal(id, true);
}

function hibernateDealFromModal(days = 60) {
  const id = document.getElementById("deal-id-hidden")?.value;
  if (!id) return;
  closeDealModal();
  hibernateDeal(id, days);
}

function handleSaveDeal(e) {
  e.preventDefault();
  const deals = ensurePipelineDealsState();
  const id = document.getElementById("deal-id-hidden").value;
  const brand = document.getElementById("deal-brand").value.trim();
  if (!brand) return;
  const legal_name = document.getElementById("deal-legal-name").value.trim();
  const tax_code = document.getElementById("deal-tax-code").value.trim();
  const address = (document.getElementById("deal-address")?.value || "").trim();
  const contact_name = document.getElementById("deal-contact").value.trim();
  const phone = document.getElementById("deal-phone").value.trim();
  const model = document.getElementById("deal-model").value.trim();
  const expected_gmv = document.getElementById("deal-gmv").value.trim();
  const stage = document.getElementById("deal-stage").value || "STAGE_OPEN";
  const next_action = document.getElementById("deal-next-action").value.trim();
  const followup_date = document.getElementById("deal-followup-date").value;
  const noteText = document.getElementById("deal-note").value.trim();

  const now = new Date();
  const stamp = `${String(now.getDate()).padStart(2, "0")}/${String(now.getMonth() + 1).padStart(2, "0")}`;

  let savedDeal = null;
  if (id) {
    const deal = deals.find(d => d.id === id);
    if (deal) {
      deal.brand = brand;
      deal.legal_name = legal_name;
      deal.tax_code = tax_code;
      deal.address = address;
      deal.contact_name = contact_name;
      deal.phone = phone;
      deal.model = model;
      deal.expected_gmv = expected_gmv;
      deal.stage = stage;
      deal.sheet_stage = mapBportalStageToSheetStage(stage, deal.paused);
      deal.next_action = next_action;
      deal.followup_date = followup_date;
      deal.last_activity_at = getTodayIsoLocal();
      if (noteText) {
        if (!Array.isArray(deal.notes)) deal.notes = [];
        deal.notes.unshift(`[${stamp}] ${noteText}`);
      }
      savedDeal = deal;
    }
  } else {
    const todayIso = typeof getIsoDateOffset === "function" ? getIsoDateOffset(0) : new Date().toISOString().slice(0, 10);
    savedDeal = {
      id: "deal-" + Date.now().toString().slice(-5),
      brand,
      legal_name,
      tax_code,
      address,
      contact_name,
      phone,
      model,
      expected_gmv,
      stage,
      sheet_stage: mapBportalStageToSheetStage(stage, false),
      next_action,
      followup_date,
      created_at: todayIso,
      last_activity_at: todayIso,
      notes: noteText ? [`[${stamp}] ${noteText}`] : [],
      paused: false,
      handed_over_ob_id: ""
    };
    deals.unshift(savedDeal);
  }

  saveStateStorage();
  closeDealModal();
  renderPipelineView();
  if (savedDeal) syncPipelineDealToSheet(savedDeal);
  if (typeof showToast === "function") showToast(id ? `Đã cập nhật "${brand}"` : `Đã thêm thương vụ "${brand}"`);
}

;

/* === js/pipeline-prospects.js === */
// ============================================================================
// DAILY OUTREACH DECK — KHO LEAD & THẺ SĂN KHÁCH 1 CHẠM (AI LEADS WEEKLY)
// ============================================================================

const PROSPECT_STATS_STORAGE_KEY = "bportal_prospect_daily_v1";

let _pipelineSubTab = "KANBAN"; // "KANBAN" | "PROSPECTS" | "CONTACTED"
let _prospectFilter = "ALL"; // "ALL" | "ZALO" | "EMAIL"
let _prospectViewMode = "CARD"; // "CARD" | "LIST"
let _prospectDeferredIds = [];
let _prospectPinnedId = "";
let _prospectContinuePastGoal = false;

function escapeProspectHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function cleanProspectField(val) {
  const s = String(val || "").trim();
  if (!s) return "";
  if (/^(unknown|chưa xác minh|chưa rõ|n\/a|none|null|-|—)$/i.test(s)) return "";
  return s;
}

function normalizeProspectTaxCode(raw) {
  const cleanedRaw = cleanProspectField(raw);
  if (!cleanedRaw) return "";
  const cleaned = cleanedRaw.replace(/[–—]/g, "-").replace(/\s+/g, "");
  if (/^\d{9}$/.test(cleaned)) return "0" + cleaned;
  if (/^\d{10}$/.test(cleaned)) return cleaned;
  if (/^\d{10}-\d{3}$/.test(cleaned)) return cleaned;
  if (/^\d{12}$/.test(cleaned)) return "0" + cleaned.slice(0, 9) + "-" + cleaned.slice(9);
  if (/^\d{13}$/.test(cleaned)) return cleaned.slice(0, 10) + "-" + cleaned.slice(10);
  return "";
}

function parseProspectContact(raw) {
  const text = cleanProspectField(raw);
  if (!text) return { mobile_phone: "", email: "", hotline: "" };

  const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const email = emailMatch ? emailMatch[0].trim() : "";

  const hotlineMatch = text.match(/\b(1[89]00[\s.-]?\d{4,6})\b/);
  const hotline = hotlineMatch ? hotlineMatch[1].replace(/[\s.-]+/g, "") : "";

  let mobile_phone = "";
  const mobileRegex = /(?:\+?84|0)(?:[\s.-]*)(?:3|5|7|8|9)(?:[\s.-]*\d){8}\b/g;
  const mobileMatches = text.match(mobileRegex);
  if (mobileMatches && mobileMatches.length > 0) {
    let digits = mobileMatches[0].replace(/\D/g, "");
    if (digits.startsWith("84") && digits.length === 11) {
      digits = "0" + digits.slice(2);
    }
    if (/^0(?:3|5|7|8|9)\d{8}$/.test(digits)) {
      mobile_phone = digits;
    }
  }

  return { mobile_phone, email, hotline };
}

function extractOpenerFromNotes(notes, prospect) {
  const rawNotes = String(notes || "").trim();
  if (rawNotes) {
    const m = rawNotes.match(/câu\s*mở\s*đầu\s*[:\-]\s*([^\n]+(?:\n(?!giả\s*thuyết\s*:|ghi\s*chú\s*:|nguồn\s*:|tín\s*hiệu\s*:)[^\n]+)*)/i);
    if (m && m[1] && m[1].trim()) {
      return m[1].trim().replace(/^["'“”]+|["'“”]+$/g, "").trim();
    }
  }
  const brand = typeof formatCleanBrandName === "function"
    ? formatCleanBrandName(prospect && prospect.brand)
    : (String((prospect && prospect.brand) || "").trim() || "bên mình");
  const solution = cleanProspectField(prospect && prospect.solution);
  const signal = cleanProspectField(prospect && prospect.signal);
  const hook = signal
    ? `Em thấy bên ${brand} đang ${signal.charAt(0).toLowerCase() + signal.slice(1).replace(/\.$/, "")}`
    : `Em thấy bên ${brand} đang mở rộng khá tốt`;
  const solPart = solution
    ? `Bên Payoo hiện có giải pháp ${solution} giúp tối ưu thanh toán & đối soát tập trung`
    : `Bên Payoo hiện có giải pháp thanh toán & đối soát tự động cho chuỗi`;
  return `Hi anh/chị, lại là em Trí bên Payoo đây :d . ${hook}. ${solPart}, không biết bên mình đã có phương án tối ưu chưa ạ? Nếu tiện em gửi anh/chị ít thông tin tham khảo nhé!`;
}

function computeProspectPriority(p) {
  if (!p) return 0;
  let pts = 0;
  if (p.mobile_phone) pts += 30;
  if (p.email) pts += 20;
  const score = Number(p.score);
  if (!Number.isNaN(score) && score > 0) {
    pts += Math.min(100, Math.max(0, score));
  }
  if (p.tax_code && p.tax_code.length >= 10) pts += 10;
  if (!p.mobile_phone && !p.email && p.hotline) {
    pts -= 25;
  }
  return pts;
}

function buildNormalizedProspect(rawObj, fallbackIdx) {
  const todayIso = typeof getTodayIsoLocal === "function"
    ? getTodayIsoLocal()
    : new Date().toISOString().slice(0, 10);
  const leadId = cleanProspectField(rawObj.lead_id || rawObj["Lead ID"]);
  const brand = cleanProspectField(rawObj.brand || rawObj["Thương hiệu"]) || cleanProspectField(rawObj.legal_name || rawObj["Pháp nhân"]);
  const legalName = cleanProspectField(rawObj.legal_name || rawObj["Pháp nhân"]);
  const taxCode = normalizeProspectTaxCode(rawObj.tax_code || rawObj["MST"]);
  const address = cleanProspectField(rawObj.address || rawObj["Địa chỉ"] || rawObj["Địa chỉ trụ sở"]);
  const industry = cleanProspectField(rawObj.industry || rawObj["Ngành"]);
  const region = cleanProspectField(rawObj.region || rawObj["Khu vực"] || rawObj["Tỉnh/TP"]);
  const branches = cleanProspectField(rawObj.branches || rawObj["Số chi nhánh"] || rawObj["Quy mô"]);
  const website = cleanProspectField(rawObj.website || rawObj["Website"]);
  const signal = cleanProspectField(rawObj.signal || rawObj["Tín hiệu mua hàng"] || rawObj["Buying Signal"]);
  const solution = cleanProspectField(rawObj.solution || rawObj["Giải pháp Payoo"]);
  const rawScore = Number(rawObj.score ?? rawObj["Lead Score"] ?? rawObj["Điểm"] ?? 0);
  const score = Number.isNaN(rawScore) ? 0 : Math.min(100, Math.max(0, Math.round(rawScore)));
  const contactRaw = cleanProspectField(rawObj.contact_raw || rawObj["Contact công khai"]);
  const parsedContact = parseProspectContact(contactRaw);
  const notes = cleanProspectField(rawObj.notes || rawObj["Ghi chú & giả thuyết"] || rawObj["Ghi chú"]);
  const sheetStage = cleanProspectField(rawObj.sheet_stage || rawObj["Deal Stage"]);

  let status = rawObj.status || "NEW";
  if (!rawObj.status) {
    const stLower = sheetStage.toLowerCase();
    if (stLower.includes("contacted")) status = "CONTACTED";
    else if (stLower.includes("closed lost")) status = "DISCARDED";
    else status = "NEW";
  }

  const baseProspect = {
    id: rawObj.id || ("pr-" + (leadId ? leadId.toLowerCase().replace(/[^a-z0-9_-]/g, "") : (Date.now().toString(36) + "-" + (fallbackIdx || 0)))),
    lead_id: leadId,
    brand,
    legal_name: legalName,
    tax_code: taxCode,
    address,
    industry,
    region,
    branches,
    website,
    signal,
    solution,
    score,
    contact_raw: contactRaw,
    mobile_phone: rawObj.mobile_phone || parsedContact.mobile_phone,
    email: rawObj.email || parsedContact.email,
    hotline: rawObj.hotline || parsedContact.hotline,
    opener_raw: "",
    notes,
    status,
    contacted_at: rawObj.contacted_at || (status === "CONTACTED" ? todayIso : ""),
    created_at: cleanProspectField(rawObj.created_at || rawObj["Ngày quét"] || rawObj["Ngày cập nhật"]) || todayIso,
    sheet_stage: sheetStage,
    tax_status: rawObj.tax_status || "",
    tax_is_active: typeof rawObj.tax_is_active === "boolean" ? rawObj.tax_is_active : null
  };

  baseProspect.opener_raw = rawObj.opener_raw || extractOpenerFromNotes(notes, baseProspect);
  return baseProspect;
}

function getDefaultProspectsSeed() {
  const offset = typeof getIsoDateOffset === "function"
    ? getIsoDateOffset
    : (d) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);

  const rawSamples = [
    {
      id: "pr-demo-01",
      lead_id: "ALW-2026-101",
      brand: "Bánh Mì PewPew",
      legal_name: "CÔNG TY TNHH THỰC PHẨM PEWPEW VIỆT NAM",
      tax_code: "109068341", // MST 9 số mất số 0 -> auto bù thành 0109068341
      address: "66 Út Tịch, Phường 4, Quận Tân Bình, TP. Hồ Chí Minh",
      industry: "F&B / Chuỗi ăn nhanh",
      region: "TP.HCM & Hà Nội",
      branches: "18 chi nhánh",
      website: "https://banhmipewpew.vn",
      signal: "Mở thêm 4 cửa hàng mới tại TP.HCM và chạy combo đặt trước trên App",
      solution: "SmartPOS quầy thu ngân + VietQR Động đối soát tự động",
      score: 88,
      contact_raw: "Zalo BD: 0908 412 567 | Email: partner@banhmipewpew.vn",
      notes: "Giả thuyết: Đang đối soát thủ công từng chi nhánh cuối ngày.\nCâu mở đầu: Hi anh/chị, lại là em Trí bên Payoo đây :d . Em thấy Bánh Mì PewPew mới mở thêm loạt chi nhánh ở HCM, bên em có bộ SmartPOS tích hợp VietQR Động giúp tự nhảy tiền & đối soát tự động theo từng cửa hàng, em gửi anh/chị xem qua thử nha!",
      status: "NEW",
      created_at: offset(-1),
      sheet_stage: "Research — chưa qualification"
    },
    {
      id: "pr-demo-02",
      lead_id: "ALW-2026-102",
      brand: "Phòng Khám Đa Khoa Hoàn Mỹ Sài Gòn",
      legal_name: "CÔNG TY CỔ PHẦN Y KHOA HOÀN MỸ SÀI GÒN",
      tax_code: "0312456789",
      address: "241 Nguyễn Văn Trỗi, Quận Phú Nhuận, TP. Hồ Chí Minh",
      industry: "Y tế / Phòng khám",
      region: "TP.HCM",
      branches: "9 cơ sở",
      website: "https://hoanmysaigon.vn",
      signal: "Đẩy mạnh đặt lịch khám online và thu viện phí không tiền mặt",
      solution: "Cổng thanh toán Online + Trả góp 0% thẻ tín dụng",
      score: 84,
      contact_raw: "Ms. Thảo (Vận hành): +84 913 778 234",
      notes: "Khách hàng trung lưu thanh toán hóa đơn lớn, phù hợp trả góp 0% qua 30+ ngân hàng liên kết Payoo.",
      status: "NEW",
      created_at: offset(-2),
      sheet_stage: ""
    },
    {
      id: "pr-demo-03",
      lead_id: "ALW-2026-103",
      brand: "Chuỗi Nhà Thuốc Minh Châu",
      legal_name: "CÔNG TY TNHH DƯỢC PHẨM MINH CHÂU",
      tax_code: "0315987654",
      address: "112 Hai Bà Trưng, Quận 1, TP. Hồ Chí Minh",
      industry: "Dược phẩm / Bán lẻ",
      region: "TP.HCM & Bình Dương",
      branches: "26 nhà thuốc",
      website: "https://nhathuocminhchau.vn",
      signal: "Chuyển đổi phần mềm ERP bán lẻ mới, cần tích hợp cổng thanh toán API",
      solution: "Payoo POS tích hợp ERP + Báo cáo đối soát T+1",
      score: 79,
      contact_raw: "Email hợp tác: bd@nhathuocminhchau.vn",
      notes: "Câu mở đầu: Hi anh/chị bên Nhà Thuốc Minh Châu, lại là em Trí bên Payoo đây :d . Em thấy bên mình đang mở rộng lên 26 nhà thuốc, Payoo có sẵn API kết nối thẳng ERP bán lẻ & đối soát T+1 gọn nhẹ. Em gửi profile giải pháp qua email để anh/chị tham khảo nhé!",
      status: "NEW",
      created_at: offset(-2),
      sheet_stage: "Research — chưa qualification"
    },
    {
      id: "pr-demo-04",
      lead_id: "ALW-2026-104",
      brand: "Siêu Thị Mẹ & Bé Con Cưng Express",
      legal_name: "CÔNG TY CỔ PHẦN CON CƯNG EXPRESS",
      tax_code: "0313450987",
      address: "66 Nguyễn Du, Quận 1, TP. Hồ Chí Minh",
      industry: "Bán lẻ Mẹ & Bé",
      region: "Toàn quốc",
      branches: "45 cửa hàng",
      website: "https://concung-express.vn",
      signal: "Ra mắt mô hình cửa hàng nhanh trong khu dân cư, cần tối ưu tốc độ quầy thu ngân",
      solution: "SmartPOS All-in-one + Thanh toán thẻ Tap-to-Pay",
      score: 86,
      contact_raw: "Tổng đài CSKH: 1900 6609",
      notes: "Chỉ mới tìm được tổng đài 1900, cần gọi xin nối máy phòng Phát triển đối tác / Tài chính.",
      status: "NEW",
      created_at: offset(-3),
      sheet_stage: "Research — chưa qualification"
    },
    {
      id: "pr-demo-05",
      lead_id: "ALW-2026-088",
      brand: "Hệ Thống Nha Khoa Kim Dental",
      legal_name: "CÔNG TY TNHH NHA KHOA KIM",
      tax_code: "0313956123",
      address: "31 Nguyễn Đình Chiểu, Quận 1, TP. Hồ Chí Minh",
      industry: "Nha khoa / Thẩm mỹ",
      region: "TP.HCM & Hà Nội",
      branches: "32 phòng khám",
      website: "https://nhakhoakim.com",
      signal: "Tăng mạnh gói niềng răng & implant trả góp 0% lãi suất",
      solution: "Trả góp 0% thẻ tín dụng + SmartPOS đa chi nhánh",
      score: 91,
      contact_raw: "Zalo BD: 0909 551 220 | ops@kimdental.vn",
      notes: "Đã gửi tin nhắn mở lời qua Zalo 4 ngày trước, khách đã xem chưa rep.",
      status: "CONTACTED",
      contacted_at: offset(-4),
      created_at: offset(-5),
      sheet_stage: "Contacted"
    },
    {
      id: "pr-demo-06",
      lead_id: "ALW-2026-072",
      brand: "Cheese Coffee & Bakery",
      legal_name: "CÔNG TY TNHH CHEESE COFFEE VIỆT NAM",
      tax_code: "0314228899",
      address: "190 Hồng Bàng, Quận 5, TP. Hồ Chí Minh",
      industry: "F&B / Chuỗi Cafe",
      region: "TP.HCM & Hà Nội",
      branches: "22 cửa hàng",
      website: "https://cheesecoffee.vn",
      signal: "Ra mắt thẻ thành viên điện tử & đẩy thanh toán QR tại quầy",
      solution: "VietQR Động + SmartPOS tích hợp POS bán hàng",
      score: 85,
      contact_raw: "Zalo: 0938 612 908",
      notes: "Đã gửi Zalo & email giới thiệu 8 ngày trước, cần chạm lại nhịp 7d+.",
      status: "CONTACTED",
      contacted_at: offset(-8),
      created_at: offset(-10),
      sheet_stage: "Contacted"
    }
  ];

  return rawSamples.map((item, idx) => buildNormalizedProspect(item, idx));
}

function isDemoProspectItem(p) {
  if (!p) return false;
  const id = String(p.id || "");
  const leadId = String(p.lead_id || "");
  return id.startsWith("pr-demo-") || /^ALW-2026-10[1-6]$/.test(leadId);
}

function ensurePipelineProspectsState() {
  if (typeof state === "undefined" || !state) return [];
  const isDemo = typeof isDemoUser === "function" && isDemoUser();
  if (!Array.isArray(state.prospects)) {
    state.prospects = [];
  }
  if (isDemo) {
    if (state.prospects.length === 0) {
      state.prospects = getDefaultProspectsSeed();
    }
  } else {
    const beforeLen = state.prospects.length;
    state.prospects = state.prospects.filter(p => !isDemoProspectItem(p));
    if (state.prospects.length !== beforeLen && typeof saveStateStorage === "function") {
      saveStateStorage();
    }
  }
  state.prospects.forEach(p => {
    if (p.tax_code) {
      const fixed = normalizeProspectTaxCode(p.tax_code);
      if (fixed) p.tax_code = fixed;
    }
    if (!p.opener_raw) {
      p.opener_raw = extractOpenerFromNotes(p.notes, p);
    }
  });
  return state.prospects;
}

function readProspectDailyStats() {
  try {
    const raw = localStorage.getItem(PROSPECT_STATS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        return {
          target: [3, 5, 10].includes(Number(parsed.target)) ? Number(parsed.target) : 3,
          byDate: parsed.byDate && typeof parsed.byDate === "object" ? parsed.byDate : {}
        };
      }
    }
  } catch (_) {}
  return { target: 3, byDate: {} };
}

function writeProspectDailyStats(stats) {
  try {
    localStorage.setItem(PROSPECT_STATS_STORAGE_KEY, JSON.stringify(stats));
  } catch (_) {}
}

function setProspectDailyTarget(newTarget) {
  const safe = [3, 5, 10].includes(Number(newTarget)) ? Number(newTarget) : 3;
  const stats = readProspectDailyStats();
  stats.target = safe;
  writeProspectDailyStats(stats);
  _prospectContinuePastGoal = false;
  renderProspectsView();
}

function incrementDailyOutreachCount() {
  const todayIso = typeof getTodayIsoLocal === "function"
    ? getTodayIsoLocal()
    : new Date().toISOString().slice(0, 10);
  const stats = readProspectDailyStats();
  stats.byDate[todayIso] = (Number(stats.byDate[todayIso]) || 0) + 1;
  writeProspectDailyStats(stats);
  return stats;
}

function computeOutreachStreak(stats) {
  const byDate = (stats && stats.byDate) || {};
  const offset = typeof getIsoDateOffset === "function"
    ? getIsoDateOffset
    : (d) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);
  let streak = 0;
  let dayOffset = (Number(byDate[offset(0)]) || 0) > 0 ? 0 : -1;
  while (streak < 365) {
    const iso = offset(dayOffset);
    if ((Number(byDate[iso]) || 0) > 0) {
      streak++;
      dayOffset--;
    } else {
      break;
    }
  }
  return streak;
}

function getDaysSinceIso(isoDate) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return 0;
  const todayIso = typeof getTodayIsoLocal === "function"
    ? getTodayIsoLocal()
    : new Date().toISOString().slice(0, 10);
  const d1 = new Date(isoDate + "T00:00:00");
  const d2 = new Date(todayIso + "T00:00:00");
  if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime())) return 0;
  return Math.max(0, Math.floor((d2 - d1) / 86400000));
}

function syncProspectStageToSheet(prospect, sheetStage) {
  if (!prospect || typeof syncPipelineDealToSheet !== "function") return;
  if (typeof isDemoUser === "function" && isDemoUser()) return;
  const payloadDeal = {
    id: prospect.id,
    lead_id: prospect.lead_id || "",
    brand: prospect.brand || "",
    legal_name: prospect.legal_name || "",
    tax_code: prospect.tax_code || "",
    address: prospect.address || "",
    industry: prospect.industry || "",
    phone: prospect.mobile_phone || prospect.hotline || prospect.contact_raw || "",
    model: prospect.solution || "",
    stage: "STAGE_OPEN",
    paused: sheetStage === "Closed Lost",
    notes: prospect.notes ? [prospect.notes] : []
  };
  syncPipelineDealToSheet(payloadDeal, sheetStage);
}

function ingestExternalLeadsIntoProspects(leads) {
  if (!Array.isArray(leads) || leads.length === 0) return 0;
  const existing = ensurePipelineProspectsState();
  if (Array.isArray(state.prospects)) {
    state.prospects = state.prospects.filter(p => !isDemoProspectItem(p));
  }
  const targetList = state.prospects;
  const byKey = new Map();
  targetList.forEach(p => {
    if (p.lead_id) byKey.set("id:" + p.lead_id.toLowerCase(), p);
    if (p.brand) byKey.set("brand:" + p.brand.toLowerCase(), p);
  });

  let addedOrUpdated = 0;
  leads.forEach((row, idx) => {
    const stageStr = String(row["Deal Stage"] || "").trim().toLowerCase();
    const isActiveDeal = typeof isExternalLeadActiveForPipeline === "function"
      ? isExternalLeadActiveForPipeline(row)
      : false;
    const isContacted = stageStr.includes("contacted");
    const isResearchOrEmpty = !stageStr || stageStr.includes("research");

    if (!isContacted && !isResearchOrEmpty) return;
    if (isActiveDeal && !isContacted) return;

    const normalized = buildNormalizedProspect(row, idx);
    if (!normalized.brand) return;

    const prev = (normalized.lead_id && byKey.get("id:" + normalized.lead_id.toLowerCase()))
      || byKey.get("brand:" + normalized.brand.toLowerCase())
      || null;

    if (prev) {
      // Giữ trạng thái thao tác local (CONTACTED / PROMOTED / DISCARDED)
      if (!prev.tax_code && normalized.tax_code) prev.tax_code = normalized.tax_code;
      if (!prev.legal_name && normalized.legal_name) prev.legal_name = normalized.legal_name;
      if (!prev.address && normalized.address) prev.address = normalized.address;
      if (!prev.mobile_phone && normalized.mobile_phone) prev.mobile_phone = normalized.mobile_phone;
      if (!prev.email && normalized.email) prev.email = normalized.email;
      if (!prev.hotline && normalized.hotline) prev.hotline = normalized.hotline;
      if (normalized.score > 0) prev.score = normalized.score;
      if (normalized.signal) prev.signal = normalized.signal;
      if (normalized.solution) prev.solution = normalized.solution;
      if (normalized.sheet_stage) prev.sheet_stage = normalized.sheet_stage;
      if (prev.status === "NEW" && normalized.status === "CONTACTED") {
        prev.status = "CONTACTED";
        prev.contacted_at = normalized.contacted_at;
      }
      addedOrUpdated++;
    } else {
      targetList.push(normalized);
      if (normalized.lead_id) byKey.set("id:" + normalized.lead_id.toLowerCase(), normalized);
      byKey.set("brand:" + normalized.brand.toLowerCase(), normalized);
      addedOrUpdated++;
    }
  });

  if (addedOrUpdated > 0 && typeof saveStateStorage === "function") {
    saveStateStorage();
  }
  updatePipelineSubTabBadges();
  if (_pipelineSubTab === "PROSPECTS") renderProspectsView();
  if (_pipelineSubTab === "CONTACTED") renderContactedProspectsView();
  return addedOrUpdated;
}

function updatePipelineSubTabBadges() {
  const list = ensurePipelineProspectsState();
  const readyCount = list.filter(p => p.status === "NEW").length;
  const contactedCount = list.filter(p => p.status === "CONTACTED").length;

  const badgeP = document.getElementById("pl-subtab-badge-PROSPECTS");
  if (badgeP) badgeP.textContent = String(readyCount);

  const badgeC = document.getElementById("pl-subtab-badge-CONTACTED");
  if (badgeC) badgeC.textContent = String(contactedCount);
}

function switchPipelineSubTab(tabId) {
  const valid = ["KANBAN", "PROSPECTS", "CONTACTED"];
  _pipelineSubTab = valid.includes(tabId) ? tabId : "KANBAN";

  valid.forEach(id => {
    const btn = document.getElementById(`pl-subtab-${id}`);
    if (!btn) return;
    const active = id === _pipelineSubTab;
    btn.setAttribute("aria-selected", active ? "true" : "false");
    btn.className = active
      ? "h-8 inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-bold bg-white text-teal-700 shadow-sm transition whitespace-nowrap"
      : "h-8 inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-bold text-slate-600 hover:text-slate-900 transition whitespace-nowrap";
  });

  const kanbanSec = document.getElementById("pipeline-kanban-section");
  const prospectsSec = document.getElementById("pipeline-prospects-view");
  const contactedSec = document.getElementById("pipeline-contacted-view");

  if (kanbanSec) kanbanSec.classList.toggle("hidden", _pipelineSubTab !== "KANBAN");
  if (prospectsSec) prospectsSec.classList.toggle("hidden", _pipelineSubTab !== "PROSPECTS");
  if (contactedSec) contactedSec.classList.toggle("hidden", _pipelineSubTab !== "CONTACTED");

  updatePipelineSubTabBadges();

  if (_pipelineSubTab === "PROSPECTS") {
    renderProspectsView();
  } else if (_pipelineSubTab === "CONTACTED") {
    renderContactedProspectsView();
  } else if (typeof renderPipelineView === "function") {
    renderPipelineView();
  }
}

function setProspectFilter(mode) {
  _prospectFilter = mode;
  _prospectPinnedId = "";
  renderProspectsView();
}

function setProspectViewMode(mode) {
  _prospectViewMode = mode === "LIST" ? "LIST" : "CARD";
  renderProspectsView();
}

function continueHuntingPastGoal() {
  _prospectContinuePastGoal = true;
  renderProspectsView();
}

function getFilteredSortedNewProspects() {
  const list = ensurePipelineProspectsState().filter(p => p.status === "NEW");
  const filtered = list.filter(p => {
    if (_prospectFilter === "ZALO") return Boolean(p.mobile_phone);
    if (_prospectFilter === "EMAIL") return Boolean(p.email);
    return true;
  });

  filtered.sort((a, b) => {
    if (_prospectPinnedId) {
      if (a.id === _prospectPinnedId) return -1;
      if (b.id === _prospectPinnedId) return 1;
    }
    const defA = _prospectDeferredIds.indexOf(a.id);
    const defB = _prospectDeferredIds.indexOf(b.id);
    if (defA !== -1 && defB === -1) return 1;
    if (defA === -1 && defB !== -1) return -1;
    if (defA !== -1 && defB !== -1) return defA - defB;
    return computeProspectPriority(b) - computeProspectPriority(a);
  });

  return filtered;
}

function renderProspectsView() {
  const wrap = document.getElementById("pipeline-prospects-view");
  if (!wrap) return;
  updatePipelineSubTabBadges();

  const stats = readProspectDailyStats();
  const todayIso = typeof getTodayIsoLocal === "function"
    ? getTodayIsoLocal()
    : new Date().toISOString().slice(0, 10);
  const todayCount = Number(stats.byDate[todayIso]) || 0;
  const target = stats.target || 3;
  const pct = Math.min(100, Math.round((todayCount / target) * 100));
  const streak = computeOutreachStreak(stats);

  const allNew = ensurePipelineProspectsState().filter(p => p.status === "NEW");
  const zaloCount = allNew.filter(p => p.mobile_phone).length;
  const emailCount = allNew.filter(p => p.email).length;
  const queue = getFilteredSortedNewProspects();

  const goalButtonsHtml = [3, 5, 10].map(n => {
    const active = target === n;
    return `<button type="button" onclick="setProspectDailyTarget(${n})" class="h-7 px-2.5 rounded-lg text-[11px] font-bold transition ${active ? "bg-teal-600 text-white" : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"}">${n}</button>`;
  }).join("");

  const filterBtn = (key, label, count) => {
    const active = _prospectFilter === key;
    return `<button type="button" onclick="setProspectFilter('${key}')" class="h-8 inline-flex items-center gap-1 px-3 rounded-full text-xs font-bold transition ${active ? "bg-teal-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}">${label} <span class="opacity-80">(${count})</span></button>`;
  };

  let bodyHtml = "";
  if (todayCount >= target && !_prospectContinuePastGoal && queue.length > 0) {
    bodyHtml = `
      <div class="p-6 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-3 max-w-2xl mx-auto">
        <div class="inline-flex items-center justify-center w-11 h-11 rounded-full bg-emerald-100 text-emerald-700 mx-auto">
          <i data-lucide="trophy" class="w-5 h-5"></i>
        </div>
        <div>
          <h3 class="text-base font-black text-slate-900">Đã hoàn thành chỉ tiêu săn khách hôm nay!</h3>
          <p class="text-xs text-slate-600 mt-1">Bạn đã chạm <strong>${todayCount}/${target}</strong> khách hàng tiềm năng hôm nay${streak > 0 ? ` • Giữ nhịp <strong>${streak} ngày</strong> liên tiếp` : ""}. Còn <strong>${queue.length}</strong> lead trong kho sẵn sàng.</p>
        </div>
        <div class="flex items-center justify-center gap-2 pt-1">
          <button type="button" onclick="continueHuntingPastGoal()" class="h-9 inline-flex items-center gap-1.5 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition shadow-sm">
            <i data-lucide="zap" class="w-3.5 h-3.5"></i>
            <span>Săn thêm</span>
          </button>
          <button type="button" onclick="switchPipelineSubTab('CONTACTED')" class="h-9 inline-flex items-center gap-1.5 px-4 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-bold transition">
            <span>Xem danh sách Chờ phản hồi</span>
          </button>
        </div>
      </div>
    `;
  } else if (queue.length === 0) {
    bodyHtml = `
      <div class="p-8 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center space-y-2 max-w-2xl mx-auto">
        <p class="text-sm font-bold text-slate-700">Không còn Lead phù hợp trong bộ lọc này</p>
        <p class="text-xs text-slate-500">Bấm "Đồng bộ Sheet" để kéo thêm lead mới từ Google Sheet AI Leads Weekly hoặc chuyển sang bộ lọc "Tất cả".</p>
      </div>
    `;
  } else if (_prospectViewMode === "LIST") {
    bodyHtml = `
      <div class="space-y-2">
        ${queue.map((p, idx) => {
          const contactBadges = [
            p.mobile_phone ? `<span class="px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 text-[10px] font-bold">Zalo: ${escapeProspectHtml(p.mobile_phone)}</span>` : "",
            p.email ? `<span class="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-bold">${escapeProspectHtml(p.email)}</span>` : "",
            (!p.mobile_phone && !p.email && p.hotline) ? `<span class="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[10px] font-bold">Tổng đài: ${escapeProspectHtml(p.hotline)}</span>` : ""
          ].filter(Boolean).join("");

          return `
            <div class="p-3.5 rounded-xl bg-white border border-slate-200 hover:border-teal-400 transition flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div class="min-w-0 space-y-1">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="text-[11px] font-bold text-slate-400">#${idx + 1}</span>
                  <button type="button" onclick="focusProspectCard('${p.id}')" class="text-sm font-bold text-slate-900 hover:text-teal-700 text-left truncate">${escapeProspectHtml(p.brand)}</button>
                  <span class="px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 text-[10px] font-extrabold">${p.score}/100</span>
                  ${p.industry ? `<span class="text-[11px] text-slate-500">• ${escapeProspectHtml(p.industry)}</span>` : ""}
                  ${p.region ? `<span class="text-[11px] text-slate-500">• ${escapeProspectHtml(p.region)}</span>` : ""}
                </div>
                <div class="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                  ${p.tax_code ? `<span class="font-mono font-semibold text-slate-700">MST: ${escapeProspectHtml(p.tax_code)}</span>` : ""}
                  ${contactBadges}
                </div>
              </div>
              <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                <button type="button" onclick="focusProspectCard('${p.id}')" class="h-9 inline-flex items-center gap-1.5 px-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition">
                  <span>Mở thẻ 1 chạm</span>
                </button>
                <button type="button" onclick="discardProspect('${p.id}')" class="h-9 inline-flex items-center px-3 rounded-xl bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold transition">Loại</button>
              </div>
            </div>
          `;
        }).join("")}
      </div>
    `;
  } else {
    const p = queue[0];
    const taxBadgeHtml = p.tax_status
      ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${p.tax_is_active === false ? "bg-rose-100 text-rose-800" : "bg-emerald-100 text-emerald-800"}"><span class="w-1.5 h-1.5 rounded-full ${p.tax_is_active === false ? "bg-rose-500" : "bg-emerald-500"}"></span>${escapeProspectHtml(p.tax_status)}</span>`
      : "";

    const websiteUrl = p.website ? (/^https?:\/\//i.test(p.website) ? p.website : `https://${p.website}`) : "";

    bodyHtml = `
      <div class="max-w-3xl mx-auto bg-white rounded-2xl border border-slate-200 shadow-sm p-4 md:p-5 space-y-4">
        <!-- Card Header -->
        <div class="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-slate-100">
          <div class="min-w-0 space-y-1">
            <div class="flex flex-wrap items-center gap-2">
              <h3 class="text-base md:text-lg font-black text-slate-900 leading-snug">${escapeProspectHtml(p.brand)}</h3>
              <span class="px-2.5 py-0.5 rounded-full bg-teal-100 text-teal-800 text-xs font-extrabold">${p.score}/100</span>
              ${taxBadgeHtml}
            </div>
            <div class="flex flex-wrap items-center gap-2 text-xs text-slate-600">
              ${p.industry ? `<span class="font-semibold text-slate-700">${escapeProspectHtml(p.industry)}</span>` : ""}
              ${p.region ? `<span>• ${escapeProspectHtml(p.region)}</span>` : ""}
              ${p.branches ? `<span>• ${escapeProspectHtml(p.branches)}</span>` : ""}
            </div>
          </div>
          <span class="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-bold shrink-0">Thẻ 1 / ${queue.length}</span>
        </div>

        <!-- Legal + MST + Website Row -->
        <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-2 min-w-0 text-slate-700">
              ${p.legal_name ? `<span class="font-bold text-slate-800">${escapeProspectHtml(p.legal_name)}</span>` : `<span class="text-slate-500">Chưa có tên pháp nhân</span>`}
              ${p.tax_code ? `<span>• MST: <strong class="font-mono text-slate-900">${escapeProspectHtml(p.tax_code)}</strong></span>` : ""}
              ${websiteUrl ? `<span>• <a href="${escapeProspectHtml(websiteUrl)}" target="_blank" rel="noopener noreferrer" class="text-teal-700 font-semibold hover:underline">${escapeProspectHtml(p.website.replace(/^https?:\/\//i, ""))}</a></span>` : ""}
            </div>
            ${p.tax_code ? `
              <button type="button" id="btn-prospect-tax-${p.id}" onclick="lookupProspectTaxCode('${p.id}')" class="h-8 inline-flex items-center gap-1 px-2.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-300 text-[11px] font-bold transition shrink-0 whitespace-nowrap">
                <i data-lucide="search" class="w-3 h-3"></i>
                <span>Tra MST</span>
              </button>
            ` : ""}
          </div>
          ${p.address ? `<div class="text-[11px] text-slate-500 truncate" title="${escapeProspectHtml(p.address)}">📍 ${escapeProspectHtml(p.address)}</div>` : ""}
          <div class="flex flex-wrap items-center gap-1.5 pt-0.5">
            ${p.mobile_phone ? `<span class="px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 text-[11px] font-bold">Zalo / SĐT: ${escapeProspectHtml(p.mobile_phone)}</span>` : ""}
            ${p.email ? `<span class="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[11px] font-bold">Email: ${escapeProspectHtml(p.email)}</span>` : ""}
            ${(!p.mobile_phone && !p.email && p.hotline) ? `<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">Chỉ có Tổng đài: ${escapeProspectHtml(p.hotline)}</span>` : ""}
            ${(!p.mobile_phone && !p.email && !p.hotline && p.contact_raw) ? `<span class="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[11px] font-semibold">${escapeProspectHtml(p.contact_raw)}</span>` : ""}
          </div>
        </div>

        <!-- Compact Signal & Solution -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          <div class="p-3 rounded-xl bg-amber-50 border border-amber-200">
            <div class="text-[10px] font-extrabold uppercase tracking-wide text-amber-800 mb-0.5">Tín hiệu mua hàng</div>
            <div class="text-slate-800 leading-relaxed">${escapeProspectHtml(p.signal || "Đang mở rộng quy mô vận hành")}</div>
          </div>
          <div class="p-3 rounded-xl bg-teal-50 border border-teal-200">
            <div class="text-[10px] font-extrabold uppercase tracking-wide text-teal-800 mb-0.5">Giải pháp Payoo gợi ý</div>
            <div class="text-slate-800 leading-relaxed">${escapeProspectHtml(p.solution || "SmartPOS + VietQR Động đối soát tự động")}</div>
          </div>
        </div>

        <!-- Opener Message Textarea -->
        <div class="space-y-1.5">
          <label for="prospect-opener-textarea" class="block text-xs font-bold text-slate-700">Tin nhắn mở lời (chỉnh nhanh trước khi gửi)</label>
          <textarea id="prospect-opener-textarea" rows="3" class="w-full p-3 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-800 leading-relaxed outline-none focus:border-teal-500 focus:bg-white transition">${escapeProspectHtml(p.opener_raw)}</textarea>
        </div>

        <!-- 1-Tap Action Row (strictly aligned h-9 inline-flex items-center) -->
        <div class="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
          ${p.mobile_phone ? `
            <button type="button" onclick="outreachProspectViaZalo('${p.id}')" class="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition shadow-sm whitespace-nowrap">
              <i data-lucide="send" class="w-3.5 h-3.5"></i>
              <span>Copy &amp; Mở Zalo</span>
            </button>
          ` : ""}
          ${p.email ? `
            <button type="button" onclick="outreachProspectViaEmail('${p.id}')" class="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold transition whitespace-nowrap">
              <i data-lucide="mail" class="w-3.5 h-3.5"></i>
              <span>Copy &amp; Mở Email</span>
            </button>
          ` : ""}
          <button type="button" onclick="markProspectContactedManual('${p.id}')" class="h-9 inline-flex items-center gap-1.5 px-3 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-bold transition whitespace-nowrap">
            <i data-lucide="check" class="w-3.5 h-3.5 text-teal-600"></i>
            <span>Đã nhắn</span>
          </button>
          <button type="button" onclick="discardProspect('${p.id}')" class="h-9 inline-flex items-center gap-1.5 px-3 rounded-xl bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold transition whitespace-nowrap">
            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
            <span>Loại / Rác</span>
          </button>
          <button type="button" onclick="deferProspect('${p.id}')" class="h-9 inline-flex items-center gap-1 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition ml-auto whitespace-nowrap">
            <span>Để sau →</span>
          </button>
        </div>
      </div>
    `;
  }

  wrap.innerHTML = `
    <!-- Daily Goal & Motivation Bar -->
    <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
      <div class="flex flex-wrap items-center gap-3 flex-1 min-w-0">
        <div class="text-xs font-bold text-slate-800 whitespace-nowrap">
          Mục tiêu hôm nay: <span class="text-teal-700 font-black">${todayCount} / ${target}</span>
        </div>
        <div class="w-full sm:w-56 h-2 bg-slate-200 rounded-full overflow-hidden">
          <div class="h-full bg-teal-600 rounded-full transition-all" style="width: ${pct}%"></div>
        </div>
        <span class="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold whitespace-nowrap">Giữ nhịp: ${streak} ngày</span>
      </div>
      <div class="flex flex-wrap items-center gap-1.5 text-xs shrink-0">
        <span class="text-[11px] font-semibold text-slate-500 mr-1">Chỉ tiêu:</span>
        ${goalButtonsHtml}
      </div>
    </div>

    <!-- Filter & View Mode Bar -->
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex flex-wrap items-center gap-1.5">
        ${filterBtn("ALL", "Tất cả", allNew.length)}
        ${filterBtn("ZALO", "Có Zalo", zaloCount)}
        ${filterBtn("EMAIL", "Có Email", emailCount)}
      </div>
      <div class="bg-slate-100 p-1 rounded-xl border border-slate-200 inline-flex items-center gap-1">
        <button type="button" onclick="setProspectViewMode('CARD')" class="h-7 px-2.5 rounded-lg text-[11px] font-bold transition ${_prospectViewMode === "CARD" ? "bg-white text-teal-700 shadow-sm" : "text-slate-600 hover:text-slate-900"}">Thẻ 1 chạm</button>
        <button type="button" onclick="setProspectViewMode('LIST')" class="h-7 px-2.5 rounded-lg text-[11px] font-bold transition ${_prospectViewMode === "LIST" ? "bg-white text-teal-700 shadow-sm" : "text-slate-600 hover:text-slate-900"}">Xem danh sách</button>
      </div>
    </div>

    ${bodyHtml}
  `;

  if (typeof lucide !== "undefined") lucide.createIcons();
}

function focusProspectCard(prospectId) {
  _prospectPinnedId = prospectId;
  _prospectViewMode = "CARD";
  _prospectContinuePastGoal = true;
  renderProspectsView();
}

function getCurrentOpenerText(prospect) {
  const ta = document.getElementById("prospect-opener-textarea");
  const text = ta && ta.value.trim() ? ta.value.trim() : (prospect.opener_raw || extractOpenerFromNotes(prospect.notes, prospect));
  prospect.opener_raw = text;
  return text;
}

function copyTextSilentlyOrToast(text, toastMsg) {
  if (!text) return;
  const done = () => {
    if (toastMsg && typeof showToast === "function") showToast(toastMsg);
  };
  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    navigator.clipboard.writeText(text).then(done).catch(() => {});
    return;
  }
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand("copy"); } catch (_) {}
  ta.remove();
  done();
}

function completeProspectOutreach(prospect, toastMsg) {
  const todayIso = typeof getTodayIsoLocal === "function"
    ? getTodayIsoLocal()
    : new Date().toISOString().slice(0, 10);
  prospect.status = "CONTACTED";
  prospect.contacted_at = todayIso;
  prospect.sheet_stage = "Contacted";
  _prospectPinnedId = "";
  incrementDailyOutreachCount();
  if (typeof saveStateStorage === "function") saveStateStorage();
  syncProspectStageToSheet(prospect, "Contacted");
  renderProspectsView();
  if (toastMsg && typeof showToast === "function") showToast(toastMsg);
}

function outreachProspectViaZalo(prospectId) {
  const list = ensurePipelineProspectsState();
  const p = list.find(x => x.id === prospectId);
  if (!p || !p.mobile_phone) return;
  const msg = getCurrentOpenerText(p);
  copyTextSilentlyOrToast(msg, "");
  window.open(`https://zalo.me/${encodeURIComponent(p.mobile_phone)}`, "_blank", "noopener,noreferrer");
  completeProspectOutreach(p, `Đã copy tin nhắn & mở Zalo cho "${p.brand}" (+1 mục tiêu ngày)`);
}

function outreachProspectViaEmail(prospectId) {
  const list = ensurePipelineProspectsState();
  const p = list.find(x => x.id === prospectId);
  if (!p || !p.email) return;
  const msg = getCurrentOpenerText(p);
  copyTextSilentlyOrToast(msg, "");
  const subject = `[Payoo] Trao đổi giải pháp thanh toán cùng ${p.brand}`;
  window.open(`mailto:${encodeURIComponent(p.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
  completeProspectOutreach(p, `Đã copy tin nhắn & mở Email cho "${p.brand}" (+1 mục tiêu ngày)`);
}

function markProspectContactedManual(prospectId) {
  const list = ensurePipelineProspectsState();
  const p = list.find(x => x.id === prospectId);
  if (!p) return;
  getCurrentOpenerText(p);
  completeProspectOutreach(p, `Đã chuyển "${p.brand}" sang Chờ phản hồi (+1 mục tiêu ngày)`);
}

function discardProspect(prospectId) {
  const list = ensurePipelineProspectsState();
  const p = list.find(x => x.id === prospectId);
  if (!p) return;
  p.status = "DISCARDED";
  p.sheet_stage = "Closed Lost";
  if (_prospectPinnedId === prospectId) _prospectPinnedId = "";
  if (typeof saveStateStorage === "function") saveStateStorage();
  syncProspectStageToSheet(p, "Closed Lost");
  if (_pipelineSubTab === "CONTACTED") {
    renderContactedProspectsView();
  } else {
    renderProspectsView();
  }
  if (typeof showToast === "function") showToast(`Đã loại "${p.brand}" khỏi danh sách săn khách.`);
}

function deferProspect(prospectId) {
  _prospectDeferredIds = _prospectDeferredIds.filter(id => id !== prospectId);
  _prospectDeferredIds.push(prospectId);
  if (_prospectPinnedId === prospectId) _prospectPinnedId = "";
  renderProspectsView();
  if (typeof showToast === "function") showToast("Đã đẩy lead xuống cuối hàng đợi.");
}

async function lookupProspectTaxCode(prospectId) {
  const list = ensurePipelineProspectsState();
  const p = list.find(x => x.id === prospectId);
  if (!p || !p.tax_code) return;
  if (typeof lookupBusinessByTaxCode !== "function") {
    if (typeof showToast === "function") showToast("Tính năng Tra MST chưa sẵn sàng.", true);
    return;
  }

  const btn = document.getElementById(`btn-prospect-tax-${prospectId}`);
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Đang tra...";
  }

  try {
    const res = await lookupBusinessByTaxCode(p.tax_code);
    if (res) {
      if (res.tax_code) p.tax_code = res.tax_code;
      if (res.legal_name) p.legal_name = res.legal_name;
      if (res.address) p.address = res.address;
      p.tax_status = res.status || "Đang hoạt động";
      p.tax_is_active = typeof res.isActive === "boolean" ? res.isActive : true;
      if (typeof saveStateStorage === "function") saveStateStorage();
      renderProspectsView();
      if (typeof showToast === "function") {
        showToast(`✓ Đã cập nhật pháp nhân MST ${p.tax_code}: ${p.tax_status}`);
      }
    }
  } catch (err) {
    if (typeof showToast === "function") {
      showToast(err && err.message ? err.message : "Không tra cứu được MST.", true);
    }
    if (btn) {
      btn.disabled = false;
      btn.textContent = "Tra MST";
    }
  }
}

function renderContactedProspectsView() {
  const wrap = document.getElementById("pipeline-contacted-view");
  if (!wrap) return;
  updatePipelineSubTabBadges();

  const contacted = ensurePipelineProspectsState()
    .filter(p => p.status === "CONTACTED")
    .sort((a, b) => getDaysSinceIso(b.contacted_at) - getDaysSinceIso(a.contacted_at));

  if (contacted.length === 0) {
    wrap.innerHTML = `
      <div class="p-8 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center space-y-2 max-w-2xl mx-auto">
        <p class="text-sm font-bold text-slate-700">Chưa có Lead nào đang chờ phản hồi</p>
        <p class="text-xs text-slate-500">Khi bạn gửi Zalo / Email ở ngăn "Kho Lead (Săn mỗi sáng)", khách sẽ tự động nằm ở đây để nhắc nhịp Chạm 2 (3d+) và Chạm 3 (7d+).</p>
      </div>
    `;
    return;
  }

  wrap.innerHTML = `
    <div class="space-y-2.5">
      ${contacted.map(p => {
        const days = getDaysSinceIso(p.contacted_at);
        const daysLabel = days === 0 ? "Đã nhắn hôm nay" : `Đã nhắn ${days} ngày`;
        let touchBadge = `<span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">Mới nhắn</span>`;
        if (days >= 7) {
          touchBadge = `<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-extrabold">Chạm 3 (7d+)</span>`;
        } else if (days >= 3) {
          touchBadge = `<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-extrabold">Chạm 2 (3d+)</span>`;
        }

        const contactText = [p.mobile_phone, p.email, (!p.mobile_phone && !p.email ? p.hotline : "")].filter(Boolean).join(" • ");

        return `
          <div class="p-4 rounded-xl bg-white border border-slate-200 hover:border-teal-400 transition flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div class="min-w-0 space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <h4 class="text-sm font-bold text-slate-900">${escapeProspectHtml(p.brand)}</h4>
                ${touchBadge}
                <span class="text-[11px] font-semibold text-slate-500">${daysLabel}</span>
              </div>
              <div class="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                ${p.legal_name ? `<span class="truncate max-w-md">${escapeProspectHtml(p.legal_name)}</span>` : ""}
                ${p.tax_code ? `<span class="font-mono text-[11px] text-slate-500">MST: ${escapeProspectHtml(p.tax_code)}</span>` : ""}
                ${contactText ? `<span class="text-teal-700 font-semibold">${escapeProspectHtml(contactText)}</span>` : ""}
              </div>
              ${p.solution ? `<div class="text-[11px] text-slate-500 truncate">Giải pháp: ${escapeProspectHtml(p.solution)}</div>` : ""}
            </div>
            <div class="flex flex-wrap items-center gap-2 shrink-0">
              <button type="button" onclick="copyProspectFollowup('${p.id}')" class="h-9 inline-flex items-center gap-1.5 px-3 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-bold transition whitespace-nowrap">
                <i data-lucide="copy" class="w-3.5 h-3.5 text-teal-600"></i>
                <span>Copy mẫu nhắc</span>
              </button>
              <button type="button" onclick="promoteProspectToPipeline('${p.id}')" class="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition shadow-sm whitespace-nowrap">
                <i data-lucide="arrow-right-circle" class="w-3.5 h-3.5"></i>
                <span>Khách đã rep → Đẩy vào Phễu</span>
              </button>
              <button type="button" onclick="discardProspect('${p.id}')" class="h-9 inline-flex items-center px-3 rounded-xl bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold transition whitespace-nowrap">
                <span>Loại</span>
              </button>
            </div>
          </div>
        `;
      }).join("")}
    </div>
  `;

  if (typeof lucide !== "undefined") lucide.createIcons();
}

function copyProspectFollowup(prospectId) {
  const list = ensurePipelineProspectsState();
  const p = list.find(x => x.id === prospectId);
  if (!p) return;
  const days = getDaysSinceIso(p.contacted_at);
  const mode = days >= 7 ? "COLD_7" : "WARM_3";
  const text = typeof buildDealFollowupTemplate === "function"
    ? buildDealFollowupTemplate({ brand: p.brand, contact_name: "" }, mode)
    : `Hi anh/chị, lại là em Trí đây :d . Bên ${p.brand} đã kịp xem qua thông tin hôm trước chưa ạ?`;
  if (typeof copyDealFollowupText === "function") {
    copyDealFollowupText(text, p.brand);
  } else {
    copyTextSilentlyOrToast(text, `Đã chép mẫu tin nhắn nhắc cho "${p.brand}"!`);
  }
}

function promoteProspectToPipeline(prospectId) {
  const list = ensurePipelineProspectsState();
  const p = list.find(x => x.id === prospectId);
  if (!p) return;

  const deals = typeof ensurePipelineDealsState === "function" ? ensurePipelineDealsState() : [];
  const todayIso = typeof getTodayIsoLocal === "function"
    ? getTodayIsoLocal()
    : new Date().toISOString().slice(0, 10);

  const now = new Date();
  const stamp = `${String(now.getDate()).padStart(2, "0")}/${String(now.getMonth() + 1).padStart(2, "0")}`;
  const noteParts = [];
  if (p.signal) noteParts.push(`Tín hiệu: ${p.signal}`);
  if (p.notes) noteParts.push(p.notes);

  const newDeal = {
    id: "deal-" + Date.now().toString().slice(-5),
    lead_id: p.lead_id || "",
    brand: p.brand,
    legal_name: p.legal_name || "",
    tax_code: normalizeProspectTaxCode(p.tax_code) || p.tax_code || "",
    address: p.address || "",
    industry: p.industry || "",
    contact_name: "",
    phone: p.mobile_phone || p.hotline || p.contact_raw || "",
    model: p.solution || "",
    expected_gmv: p.branches || "",
    stage: "STAGE_OPEN",
    sheet_stage: "Connected",
    next_action: "Trao đổi nhu cầu & hẹn demo giải pháp",
    followup_date: todayIso,
    created_at: todayIso,
    last_activity_at: todayIso,
    notes: noteParts.length > 0 ? [`[${stamp}] Khách đã phản hồi từ Kho Lead. ${noteParts.join(" | ")}`] : [`[${stamp}] Khách đã phản hồi từ Kho Lead.`],
    paused: false,
    handed_over_ob_id: ""
  };

  deals.unshift(newDeal);
  p.status = "PROMOTED";
  p.sheet_stage = "Connected";

  if (typeof saveStateStorage === "function") saveStateStorage();
  if (typeof syncPipelineDealToSheet === "function") {
    syncPipelineDealToSheet(newDeal, "Connected");
  }
  updatePipelineSubTabBadges();
  switchPipelineSubTab("KANBAN");
  if (typeof showToast === "function") {
    showToast(`✓ Đã đẩy "${p.brand}" vào cột 1 Phễu chốt đơn!`);
  }
}

;

/* === js/pipeline-import.js === */
// ============================================================================
// EXCEL / GOOGLE SHEET LEAD IMPORTER (ĐỌC TÊN PHÁP NHÂN, THƯƠNG HIỆU, MST)
// ============================================================================
let _parsedImportLeads = [];

function parseTabularRecords(rawText, sep) {
  const text = String(rawText || "");
  if (sep === "\t") {
    return text.split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => l.split("\t").map(c => c.trim()));
  }
  const rows = [];
  let row = [];
  let cur = "";
  let inQ = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      if (inQ && text[i + 1] === '"') { cur += '"'; i++; }
      else inQ = !inQ;
    } else if (ch === "," && !inQ) {
      row.push(cur.trim());
      cur = "";
    } else if ((ch === "\n" || ch === "\r") && !inQ) {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cur.trim());
      if (row.some(c => c !== "")) rows.push(row);
      row = [];
      cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur.length > 0 || row.length > 0) {
    row.push(cur.trim());
    if (row.some(c => c !== "")) rows.push(row);
  }
  return rows;
}

function cleanUnknownVal(v) {
  const s = String(v || "").trim();
  return /^unknown$/i.test(s) ? "" : s;
}

function parseSheetRowsToLeads(rawText) {
  const trimmed = String(rawText || "").trim();
  if (!trimmed) return [];
  const firstLine = trimmed.split(/\r?\n/)[0] || "";
  const sep = firstLine.includes("\t") ? "\t" : ",";
  const rows = parseTabularRecords(trimmed, sep);
  if (rows.length === 0) return [];

  let startIdx = 0;
  let colMap = { legal: 0, brand: 1, tax: 2, contact: 3, phone: 4, model: 5, nextAction: -1, nextDue: -1, note: -1, industry: -1, leadId: -1, dealStage: -1 };
  const headerLower = rows[0].map(c => c.toLowerCase());
  const looksLikeHeader = headerLower.some(h =>
    h.includes("pháp nhân") || h.includes("thương hiệu") || h.includes("mã số thuế") || h === "mst" || h.includes("công ty") || h.includes("brand") || h.includes("lead id")
  );

  if (looksLikeHeader) {
    startIdx = 1;
    colMap = { legal: -1, brand: -1, tax: -1, contact: -1, phone: -1, model: -1, nextAction: -1, nextDue: -1, note: -1, industry: -1, leadId: -1, dealStage: -1 };
    headerLower.forEach((h, i) => {
      if (colMap.leadId < 0 && h === "lead id") colMap.leadId = i;
      else if (colMap.legal < 0 && (h.includes("pháp nhân") || h.includes("công ty") || h.includes("legal"))) colMap.legal = i;
      else if (colMap.brand < 0 && (h.includes("thương hiệu") || h.includes("brand") || h.includes("chuỗi"))) colMap.brand = i;
      else if (colMap.tax < 0 && (h === "mst" || h.includes("mã số thuế") || h.includes("tax"))) colMap.tax = i;
      else if (colMap.phone < 0 && (h.includes("contact công khai") || h.includes("số điện thoại") || h.includes("sđt") || h.includes("phone") || h.includes("zalo"))) colMap.phone = i;
      else if (colMap.contact < 0 && (h.includes("liên hệ") || h.includes("buyer role") || h.includes("contact"))) colMap.contact = i;
      else if (colMap.model < 0 && (h.includes("giải pháp") || h.includes("nhu cầu") || h.includes("mô hình"))) colMap.model = i;
      else if (colMap.nextAction < 0 && h === "next action") colMap.nextAction = i;
      else if (colMap.nextDue < 0 && h === "next action due") colMap.nextDue = i;
      else if (colMap.note < 0 && h.includes("ghi chú")) colMap.note = i;
      else if (colMap.industry < 0 && h === "ngành") colMap.industry = i;
      else if (colMap.dealStage < 0 && h === "deal stage") colMap.dealStage = i;
    });
  }

  const out = [];
  for (let i = startIdx; i < rows.length; i++) {
    const r = rows[i];
    const legal_name = cleanUnknownVal(colMap.legal >= 0 ? r[colMap.legal] : "");
    const brandRaw = cleanUnknownVal(colMap.brand >= 0 ? r[colMap.brand] : "");
    const tax_code = cleanUnknownVal(colMap.tax >= 0 ? r[colMap.tax] : "");
    const contact_name = cleanUnknownVal(colMap.contact >= 0 ? r[colMap.contact] : "");
    const phone = cleanUnknownVal(colMap.phone >= 0 ? r[colMap.phone] : "");
    const model = cleanUnknownVal(colMap.model >= 0 ? r[colMap.model] : "");
    const next_action = cleanUnknownVal(colMap.nextAction >= 0 ? r[colMap.nextAction] : "");
    const followup_date = cleanUnknownVal(colMap.nextDue >= 0 ? r[colMap.nextDue] : "");
    const note = cleanUnknownVal(colMap.note >= 0 ? r[colMap.note] : "");
    const industry = cleanUnknownVal(colMap.industry >= 0 ? r[colMap.industry] : "");
    const lead_id = cleanUnknownVal(colMap.leadId >= 0 ? r[colMap.leadId] : "");
    const deal_stage = cleanUnknownVal(colMap.dealStage >= 0 ? r[colMap.dealStage] : "");
    const brand = brandRaw || legal_name;
    if (!brand && !legal_name) continue;
    out.push({ lead_id, legal_name, brand, tax_code, contact_name, phone, model, next_action, followup_date, note, industry, deal_stage });
  }
  return out;
}

function buildGoogleSheetCsvUrl(url) {
  const clean = String(url || "").trim();
  if (!clean) return "";
  if (clean.includes("export?format=csv") || clean.includes("output=csv")) return clean;
  const m = clean.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (!m) return clean;
  const gidMatch = clean.match(/gid=(\d+)/);
  const gidPart = gidMatch ? `&gid=${gidMatch[1]}` : "";
  return `https://docs.google.com/spreadsheets/d/${m[1]}/export?format=csv${gidPart}`;
}

function ensureImportLeadsModal() {
  if (document.getElementById("modal-import-leads")) return;
  const el = document.createElement("div");
  el.id = "modal-import-leads";
  el.className = "hidden fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4";
  el.innerHTML = `
    <div class="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto space-y-4">
      <div class="flex items-center justify-between pb-3 border-b border-slate-100">
        <div>
          <h3 class="text-base font-bold text-slate-900">Nạp Lead Từ Excel / Google Sheet</h3>
          <p class="text-xs text-slate-500 mt-0.5">Tự nhận diện Tên Pháp Nhân, Tên Thương Hiệu, Mã Số Thuế — chỉ đưa vào Phễu bên nào đã mở cuộc trò chuyện.</p>
        </div>
        <button type="button" onclick="closeImportLeadsModal()" aria-label="Đóng hộp thoại nạp Lead" class="text-slate-400 hover:text-slate-600 p-1">
          <i data-lucide="x" class="w-5 h-5"></i>
        </button>
      </div>

      <div class="space-y-2">
        <label for="imp-sheet-url" class="block text-xs font-bold text-slate-700">Cách 1: Nối Link Google Sheet nguồn (Tùy chọn — bật quyền "Ai có liên kết đều xem được")</label>
        <div class="flex gap-2">
          <input type="url" id="imp-sheet-url" placeholder="https://docs.google.com/spreadsheets/d/..." class="flex-1 p-2 bg-slate-50 border border-slate-300 rounded-xl text-xs outline-none focus:border-teal-500">
          <button type="button" onclick="fetchLeadsFromLinkedSheet()" class="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold shrink-0">Tải từ Sheet</button>
        </div>
      </div>

      <div class="space-y-1.5">
        <label for="imp-paste-area" class="block text-xs font-bold text-slate-700">Cách 2: Copy từ Excel / Google Sheet rồi Dán trực tiếp vào đây</label>
        <textarea id="imp-paste-area" rows="4" oninput="previewImportedLeadsFromText()" placeholder="Thứ tự cột gợi ý: Tên Pháp Nhân | Tên Thương Hiệu | Mã Số Thuế | Người Liên Hệ | SĐT | Nhu Cầu&#10;(Có thể copy kèm dòng tiêu đề từ Excel để BPortal tự khớp cột)" class="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs outline-none focus:border-teal-500"></textarea>
      </div>

      <div id="imp-preview-wrap" class="hidden space-y-2">
        <div class="text-xs font-bold text-slate-700" id="imp-preview-count">Danh sách Lead đọc được:</div>
        <div id="imp-preview-list" class="space-y-2 max-h-60 overflow-y-auto pr-1"></div>
      </div>

      <div class="flex justify-end pt-2 border-t border-slate-100">
        <button type="button" onclick="closeImportLeadsModal()" class="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700">Đóng</button>
      </div>
    </div>
  `;
  document.body.appendChild(el);
}

function openImportLeadsModal() {
  ensureImportLeadsModal();
  const urlEl = document.getElementById("imp-sheet-url");
  if (urlEl) {
    urlEl.value = typeof getConfiguredLeadsSheetUrl === "function"
      ? getConfiguredLeadsSheetUrl()
      : (localStorage.getItem("bportal_leads_sheet_url") || "");
  }
  document.getElementById("modal-import-leads").classList.remove("hidden");
  if (typeof lucide !== "undefined") lucide.createIcons();
}

function closeImportLeadsModal() {
  const modal = document.getElementById("modal-import-leads");
  if (modal) modal.classList.add("hidden");
}

function renderImportedLeadsPreview() {
  const wrap = document.getElementById("imp-preview-wrap");
  const list = document.getElementById("imp-preview-list");
  const countEl = document.getElementById("imp-preview-count");
  if (!wrap || !list) return;

  if (_parsedImportLeads.length === 0) {
    wrap.classList.add("hidden");
    list.innerHTML = "";
    return;
  }

  wrap.classList.remove("hidden");
  if (countEl) countEl.textContent = `Đọc được ${_parsedImportLeads.length} Lead (chọn bên đồng ý trò chuyện để đưa vào Phễu):`;

  list.innerHTML = _parsedImportLeads.map((item, idx) => `
    <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
      <div class="min-w-0">
        <div class="text-xs font-bold text-slate-900 truncate">${item.brand}${item.tax_code ? ` • MST: ${item.tax_code}` : ""}</div>
        ${item.legal_name ? `<div class="text-[11px] text-slate-600 truncate">${item.legal_name}</div>` : ""}
        <div class="text-[10px] text-slate-500 truncate">${item.contact_name || ""}${item.contact_name && item.phone ? " • " : ""}${item.phone || ""}${item.model ? " — " + item.model : ""}</div>
      </div>
      <div class="flex items-center gap-1.5 shrink-0">
        <button type="button" onclick="openZaloOutreachForImport(${idx})" class="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-[11px] font-bold shrink-0">Chào Zalo</button>
        <button type="button" onclick="promoteImportedLeadToPipeline(${idx}, this)" class="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-bold shrink-0">Đưa vào Phễu</button>
      </div>
    </div>
  `).join("");
}

function previewImportedLeadsFromText() {
  const txt = document.getElementById("imp-paste-area")?.value || "";
  _parsedImportLeads = parseSheetRowsToLeads(txt);
  renderImportedLeadsPreview();
}

async function fetchLeadsFromLinkedSheet() {
  const rawUrl = (document.getElementById("imp-sheet-url")?.value || "").trim();
  if (!rawUrl) {
    if (typeof showToast === "function") showToast("Vui lòng dán link Google Sheet trước.", true);
    return;
  }
  if (typeof saveConfiguredLeadsSheetUrl === "function") {
    saveConfiguredLeadsSheetUrl(rawUrl);
  } else {
    localStorage.setItem("bportal_leads_sheet_url", rawUrl);
  }
  if (typeof syncPipelineDealsFromSheet === "function") {
    syncPipelineDealsFromSheet(true);
  }
  const csvUrl = buildGoogleSheetCsvUrl(rawUrl);
  try {
    const res = await fetch(csvUrl);
    if (!res.ok) throw new Error("HTTP " + res.status);
    const text = await res.text();
    _parsedImportLeads = parseSheetRowsToLeads(text);
    renderImportedLeadsPreview();
    if (typeof showToast === "function") showToast(`Đã đọc ${_parsedImportLeads.length} dòng từ Google Sheet!`);
  } catch (err) {
    if (typeof showToast === "function") showToast("Không đọc được trực tiếp Sheet (kiểm tra quyền xem công khai hoặc dùng Cách 2: Copy & Dán từ Excel/Sheet).", true);
  }
}

function promoteImportedLeadToPipeline(idx, btnEl) {
  const item = _parsedImportLeads[idx];
  if (!item) return;
  const deals = ensurePipelineDealsState();
  const todayIso = typeof getIsoDateOffset === "function" ? getIsoDateOffset(0) : new Date().toISOString().slice(0, 10);
  const mapped = typeof mapSheetStageToBportalStage === "function"
    ? mapSheetStageToBportalStage(item.deal_stage)
    : { stage: "STAGE_OPEN", paused: false };

  const newDeal = {
    id: "deal-" + Date.now().toString().slice(-5) + "-" + idx,
    lead_id: item.lead_id || "",
    brand: item.brand,
    legal_name: item.legal_name || "",
    tax_code: item.tax_code || "",
    industry: item.industry || "",
    contact_name: item.contact_name || "",
    phone: item.phone || "",
    model: item.model || "",
    expected_gmv: "",
    stage: mapped.stage,
    sheet_stage: item.deal_stage || "Connected",
    next_action: item.next_action || "Liên hệ trao đổi chi tiết",
    followup_date: /^\d{4}-\d{2}-\d{2}$/.test(item.followup_date || "") ? item.followup_date : todayIso,
    created_at: todayIso,
    last_activity_at: todayIso,
    notes: [item.note ? item.note : "Nạp từ danh sách Lead Excel/Sheet (đã đồng ý mở cuộc trò chuyện)."],
    paused: mapped.paused,
    pause_reason: mapped.paused ? "Closed Lost (Sheet)" : "",
    handed_over_ob_id: ""
  };

  deals.unshift(newDeal);
  saveStateStorage();
  renderPipelineView();
  if (typeof syncPipelineDealToSheet === "function") syncPipelineDealToSheet(newDeal);
  if (btnEl) {
    btnEl.textContent = "Đã đưa vào ✓";
    btnEl.disabled = true;
    btnEl.className = "px-3 py-1.5 rounded-lg bg-slate-200 text-slate-600 text-[11px] font-bold shrink-0";
  }
  if (typeof showToast === "function") showToast(`Đã đưa "${item.brand}" vào Phễu!`);
}

;

/* === js/pipeline-zalo.js === */
// ============================================================================
// MẪU TIN NHẮN ZALO CHÀO KHÁCH ĐỘNG THEO NGÀNH (PAYOO NETWORK)
// ============================================================================
const PAYOO_INDUSTRY_PLAYBOOKS = {
  AUTO_MOTO: {
    label: "Xe máy / Xe điện / Ô tô",
    benefit: "tăng đơn qua Trả góp 0% thẻ tín dụng và đồng bộ thanh toán QR / Thẻ tại quầy",
    partners: "VinFast Skytt, Việt Thanh, Honda Hà Thành, Piaggio",
    ask: "kênh trả góp 0% thẻ tín dụng cho khách mua xe",
    imageHint: "Payoo Network — Trang 7 & 17 (Xe máy, xe điện)"
  },
  TECH_APPLIANCE: {
    label: "Công nghệ / Điện máy",
    benefit: "tăng tỷ lệ chốt đơn qua Trả góp 0% thẻ tín dụng (Online & tại quầy) và đồng bộ QR / Thẻ",
    partners: "Thế Giới Di Động, FPT Shop, CellphoneS, Nguyễn Kim",
    ask: "kênh trả góp 0% thẻ tín dụng và thanh toán đa kênh",
    imageHint: "Payoo Network — Trang 6 & 16 (Công nghệ, điện máy)"
  },
  FURNITURE: {
    label: "Nội thất / Nệm / Gia dụng",
    benefit: "tăng tỷ lệ chốt đơn giá trị cao qua Trả góp 0% thẻ tín dụng và thanh toán đa kênh QR / Thẻ",
    partners: "Kymdan, Vua Nệm, Liên Á, Thế Giới Nệm, Nhà Xinh, JYSK",
    ask: "kênh trả góp 0% thẻ tín dụng cho đơn hàng giá trị cao",
    imageHint: "Payoo Network — Trang 6 & 16 (Nội thất, đồ gia dụng)"
  },
  RETAIL_MART: {
    label: "Siêu thị / Tiện lợi / Bán lẻ",
    benefit: "đồng bộ thanh toán QR / Thẻ đa chi nhánh và chạy ưu đãi eVoucher kích cầu mua sắm",
    partners: "AEON Mall, WinMart, Circle K, GS25, FamilyMart",
    ask: "giải pháp đồng bộ thanh toán đa điểm và eVoucher",
    imageHint: "Payoo Network — Trang 5, 6 & 16 (Siêu thị, bán lẻ)"
  },
  FNB: {
    label: "F&B / Ăn uống / Giải trí",
    benefit: "đồng bộ thanh toán QR / Thẻ tại quầy và chạy ưu đãi eVoucher thu hút khách mới",
    partners: "Highlands Coffee, Phúc Long, Pizza 4P's, Golden Gate",
    ask: "giải pháp thanh toán QR / Thẻ và eVoucher cho chuỗi",
    imageHint: "Payoo Network — Trang 9 & 19 (Ăn uống, giải trí)"
  },
  HEALTHCARE: {
    label: "Y tế / Nha khoa / Thẩm mỹ",
    benefit: "tăng tỷ lệ khách chốt gói dịch vụ qua Trả góp 0% thẻ tín dụng và thanh toán QR / Thẻ tại quầy",
    partners: "FV Hospital, Diag, Long Châu, Nha khoa Kim, Kangnam",
    ask: "kênh trả góp 0% thẻ tín dụng cho các gói dịch vụ",
    imageHint: "Payoo Network — Trang 10, 12 & 17 (Y tế, nha khoa, thẩm mỹ)"
  },
  FITNESS: {
    label: "Gym / Fitness / Ghế massage",
    benefit: "tăng tỷ lệ chốt gói hội viên và thiết bị qua Trả góp 0% thẻ tín dụng và thanh toán QR / Thẻ",
    partners: "California Fitness, Citigym, Ogawa, Tokuyo",
    ask: "kênh trả góp 0% thẻ tín dụng cho khách đăng ký gói",
    imageHint: "Payoo Network — Trang 10, 17 & 18 (Fitness & Chăm sóc sức khỏe)"
  },
  EDUCATION: {
    label: "Giáo dục / Đào tạo",
    benefit: "hỗ trợ phụ huynh/học viên đóng học phí linh hoạt qua Trả góp 0% và cổng thanh toán QR / Thẻ",
    partners: "VUS, Apollo, MindX, IELTS Mentor, Yola",
    ask: "kênh trả góp 0% học phí và thu hộ đa kênh",
    imageHint: "Payoo Network — Trang 11, 12 & 17 (Giáo dục, đào tạo)"
  },
  FASHION: {
    label: "Thời trang / Trang sức / Mỹ phẩm",
    benefit: "tăng giá trị giỏ hàng qua Trả góp 0%, thanh toán QR / Thẻ và ưu đãi eVoucher",
    partners: "PNJ, DOJI, Adidas, Uniqlo, Hasaki, The Body Shop",
    ask: "giải pháp thanh toán đa kênh và trả góp 0%",
    imageHint: "Payoo Network — Trang 8, 14 & 18 (Thời trang, mỹ phẩm)"
  },
  TRAVEL: {
    label: "Du lịch / Nghỉ dưỡng / Vé",
    benefit: "tối ưu thanh toán Online / tại quầy và hỗ trợ khách đặt tour/vé qua Trả góp 0%",
    partners: "Vietravel, Traveloka, Sun World, Vietjet Air",
    ask: "cổng thanh toán và trả góp 0% cho khách đặt dịch vụ",
    imageHint: "Payoo Network — Trang 7, 13 & 18 (Du lịch, nghỉ dưỡng)"
  },
  GENERAL: {
    label: "Ngành khác / Đa ngành",
    benefit: "tối ưu vận hành và tăng đơn qua giải pháp thanh toán QR / Thẻ, Trả góp 0% và eVoucher",
    partners: "",
    ask: "giải pháp thanh toán đa kênh hoặc trả góp 0%",
    imageHint: "Payoo Network — Trang 1 (Tổng quan 2.000+ đối tác)"
  }
};

function detectPayooIndustryKey(industryText, modelText, brandText) {
  const txt = `${industryText || ""} ${modelText || ""} ${brandText || ""}`.toLowerCase();
  if (/xe máy|xe điện|ô tô|moto|vinfast|honda|yamaha|piaggio/.test(txt)) return "AUTO_MOTO";
  if (/nội thất|nệm|đệm|gia dụng|công thái học|ergo|sofa/.test(txt)) return "FURNITURE";
  if (/công nghệ|điện máy|điện thoại|laptop|âm thanh|hình ảnh|camera|pc|gaming|digital/.test(txt)) return "TECH_APPLIANCE";
  if (/siêu thị|tiện lợi|bán lẻ|tạp hóa|mart|mall/.test(txt)) return "RETAIL_MART";
  if (/f&b|ăn uống|cà phê|cafe|trà sữa|nhà hàng|ẩm thực|giải trí|cinema/.test(txt)) return "FNB";
  if (/y tế|nha khoa|thẩm mỹ|bệnh viện|phòng khám|nhà thuốc|spa|clinic|dental/.test(txt)) return "HEALTHCARE";
  if (/gym|fitness|yoga|massage|sức khỏe|thể thao/.test(txt)) return "FITNESS";
  if (/giáo dục|đào tạo|anh ngữ|tiếng anh|trung tâm|học viện|school/.test(txt)) return "EDUCATION";
  if (/thời trang|trang sức|mỹ phẩm|đồng hồ|giày|túi|fashion|cosmetic/.test(txt)) return "FASHION";
  if (/du lịch|nghỉ dưỡng|khách sạn|resort|vé máy bay|tour|travel/.test(txt)) return "TRAVEL";
  return "GENERAL";
}

function ensureZaloOutreachModal() {
  if (document.getElementById("modal-zalo-outreach")) return;
  const optionsHtml = Object.entries(PAYOO_INDUSTRY_PLAYBOOKS)
    .map(([key, item]) => `<option value="${key}">${item.label}</option>`)
    .join("");

  const el = document.createElement("div");
  el.id = "modal-zalo-outreach";
  el.className = "hidden fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4";
  el.innerHTML = `
    <div class="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto space-y-4">
      <div class="flex items-center justify-between pb-3 border-b border-slate-100">
        <div>
          <h3 class="text-base font-bold text-slate-900">Mẫu Nhắn Tin Zalo Theo Ngành</h3>
          <p class="text-xs text-slate-500 mt-0.5">Tự điền tên thương hiệu & đối tác tiêu biểu đúng ngành từ Payoo Network.</p>
        </div>
        <button type="button" onclick="closeZaloOutreachModal()" aria-label="Đóng hộp thoại chào Zalo" class="text-slate-400 hover:text-slate-600 p-1">
          <i data-lucide="x" class="w-5 h-5"></i>
        </button>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end text-xs">
        <div class="min-w-0">
          <label for="zalo-brand-input" class="block font-bold text-slate-700 mb-1">Tên Thương Hiệu</label>
          <input type="text" id="zalo-brand-input" oninput="refreshZaloOutreachDrafts()" class="w-full min-w-0 p-2.5 bg-slate-50 border border-slate-300 rounded-xl outline-none focus:border-teal-500 font-semibold">
        </div>
        <div class="min-w-0">
          <label for="zalo-phone-input" class="block font-bold text-slate-700 mb-1">Số Zalo / SĐT</label>
          <input type="text" id="zalo-phone-input" placeholder="0909..." class="w-full min-w-0 p-2.5 bg-slate-50 border border-slate-300 rounded-xl outline-none focus:border-teal-500 font-semibold">
        </div>
        <div class="min-w-0">
          <label for="zalo-industry-select" class="block font-bold text-slate-700 mb-1">Nhóm Ngành</label>
          <select id="zalo-industry-select" onchange="refreshZaloOutreachDrafts()" class="w-full min-w-0 p-2.5 bg-slate-50 border border-slate-300 rounded-xl outline-none font-semibold">
            ${optionsHtml}
          </select>
        </div>
      </div>

      <div class="space-y-1.5 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-1.5">
          <label for="zalo-msg-1" class="font-bold text-slate-700">Tin nhắn 1 — Chào mở đầu & Đề xuất hợp tác</label>
          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" onclick="copyZaloOutreachMsg(1)" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold">Copy Tin 1</button>
            <button type="button" onclick="copyAndOpenZaloChat(1)" class="px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold">Copy &amp; Mở Zalo</button>
          </div>
        </div>
        <textarea id="zalo-msg-1" rows="3" class="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-800 leading-relaxed outline-none focus:border-teal-500"></textarea>
      </div>

      <div class="space-y-1.5 text-xs">
        <div class="flex items-center justify-between gap-2">
          <label for="zalo-msg-2" class="font-bold text-slate-700">Tin nhắn 2 — Dẫn chứng cùng ngành + Câu hỏi mở</label>
          <button type="button" onclick="copyZaloOutreachMsg(2)" class="px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold shrink-0">Copy Tin 2</button>
        </div>
        <textarea id="zalo-msg-2" rows="3" class="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-800 leading-relaxed outline-none focus:border-teal-500"></textarea>
        <div id="zalo-image-hint" class="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-semibold"></div>
      </div>

      <div class="flex justify-end pt-2 border-t border-slate-100">
        <button type="button" onclick="closeZaloOutreachModal()" class="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700">Đóng</button>
      </div>
    </div>
  `;
  document.body.appendChild(el);
}

function refreshZaloOutreachDrafts() {
  const brand = (document.getElementById("zalo-brand-input")?.value || "").trim() || "[Tên thương hiệu]";
  const key = document.getElementById("zalo-industry-select")?.value || "GENERAL";
  const pb = PAYOO_INDUSTRY_PLAYBOOKS[key] || PAYOO_INDUSTRY_PLAYBOOKS.GENERAL;

  const msg1 = `Dạ em là Trí bên công ty trung gian thanh toán Payoo (thuộc tập đoàn NTT Data Nhật Bản). Em liên hệ đề xuất hợp tác giúp ${brand} ${pb.benefit}.`;
  const partnerClause = pb.partners ? ` (${pb.partners}...)` : "";
  const msg2 = `Bên em đang triển khai cho nhiều hệ thống cùng ngành${partnerClause} như ảnh. Không biết ${brand} mình đã triển khai ${pb.ask} chưa ạ?`;

  const el1 = document.getElementById("zalo-msg-1");
  const el2 = document.getElementById("zalo-msg-2");
  const hint = document.getElementById("zalo-image-hint");
  if (el1) el1.value = msg1;
  if (el2) el2.value = msg2;
  if (hint) hint.textContent = `Ảnh đính kèm gợi ý cho Tin 2: ${pb.imageHint}`;
}

function extractPhoneForZalo(raw) {
  const txt = String(raw || "");
  const matches = txt.match(/(?:\+?84|0)[\d\s.\-]{8,13}/g);
  if (!matches || matches.length === 0) return "";
  let digits = matches[0].replace(/[^\d]/g, "");
  if (digits.startsWith("84") && digits.length >= 11) digits = "0" + digits.slice(2);
  return digits;
}

function openZaloOutreachModal(brand, industryText, modelText, phoneText) {
  ensureZaloOutreachModal();
  const brandEl = document.getElementById("zalo-brand-input");
  const phoneEl = document.getElementById("zalo-phone-input");
  const selEl = document.getElementById("zalo-industry-select");
  if (brandEl) brandEl.value = brand || "";
  if (phoneEl) phoneEl.value = extractPhoneForZalo(phoneText);
  if (selEl) selEl.value = detectPayooIndustryKey(industryText, modelText, brand);
  refreshZaloOutreachDrafts();
  document.getElementById("modal-zalo-outreach").classList.remove("hidden");
  if (typeof lucide !== "undefined") lucide.createIcons();
}

function openZaloOutreachForImport(idx) {
  const item = _parsedImportLeads[idx];
  if (!item) return;
  openZaloOutreachModal(item.brand, item.industry, item.model, item.phone);
}

function openZaloOutreachForDeal(dealId) {
  const deals = ensurePipelineDealsState();
  const deal = deals.find(d => d.id === dealId);
  if (!deal) return;
  openZaloOutreachModal(deal.brand, deal.industry || "", deal.model, deal.phone);
}

function copyAndOpenZaloChat(num) {
  copyZaloOutreachMsg(num);
  const rawPhone = document.getElementById("zalo-phone-input")?.value || "";
  const digits = extractPhoneForZalo(rawPhone) || rawPhone.replace(/[^\d]/g, "");
  if (!digits) {
    if (typeof showToast === "function") showToast("Đã copy tin! Nhập thêm số SĐT để mở thẳng Zalo.", true);
    return;
  }
  window.open(`https://zalo.me/${digits}`, "_blank", "noopener");
}

function copyZaloOutreachMsg(num) {
  const el = document.getElementById(num === 2 ? "zalo-msg-2" : "zalo-msg-1");
  if (!el) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(el.value).then(() => {
      if (typeof showToast === "function") showToast(`Đã copy Tin nhắn ${num}!`);
    }).catch(() => {});
  } else {
    el.select();
    document.execCommand("copy");
    if (typeof showToast === "function") showToast(`Đã copy Tin nhắn ${num}!`);
  }
}

function closeZaloOutreachModal() {
  const modal = document.getElementById("modal-zalo-outreach");
  if (modal) modal.classList.add("hidden");
}

;

/* === js/file-tools.js === */
// -------------------------------------------------------------
// 14. TIỆN ÍCH FILE & LOGO (100% CLIENT-SIDE: NÉN PDF • NÉN ẢNH • VECTOR LOGO .AI/.SVG)
// -------------------------------------------------------------
let activeFileToolTab = "PDF"; // PDF | IMAGE | VECTOR
let pdfCompressionPreset = "BALANCED"; // MAX | BALANCED | HIGH
let compressedPdfResults = [];
let compressedImageResults = [];
let currentVectorSourceImg = null;
let currentVectorFileName = "logo";
let currentVectorSvgString = "";

const FILE_TOOLS_CDN = {
  pdfjs: "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js",
  pdfjsWorker: "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js",
  pdflib: "https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js",
  imagetracer: "https://cdn.jsdelivr.net/npm/imagetracerjs@1.2.6/imagetracer_v1.2.6.min.js"
};

function loadExternalScriptOnce(src, globalCheck) {
  return new Promise((resolve, reject) => {
    if (globalCheck()) {
      resolve();
      return;
    }
    const existing = document.querySelector(`script[data-ft-src="${src}"]`);
    if (existing) {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () => reject(new Error("Không thể tải thư viện: " + src)));
      return;
    }
    const s = document.createElement("script");
    s.src = src;
    s.async = true;
    s.setAttribute("data-ft-src", src);
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Không thể tải thư viện: " + src));
    document.head.appendChild(s);
  });
}

async function ensurePdfLibsLoaded() {
  await Promise.all([
    loadExternalScriptOnce(FILE_TOOLS_CDN.pdfjs, () => typeof window.pdfjsLib !== "undefined"),
    loadExternalScriptOnce(FILE_TOOLS_CDN.pdflib, () => typeof window.PDFLib !== "undefined")
  ]);
  if (window.pdfjsLib && window.pdfjsLib.GlobalWorkerOptions) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = FILE_TOOLS_CDN.pdfjsWorker;
  }
}

async function ensureVectorLibsLoaded() {
  await Promise.all([
    loadExternalScriptOnce(FILE_TOOLS_CDN.imagetracer, () => typeof window.ImageTracer !== "undefined"),
    loadExternalScriptOnce(FILE_TOOLS_CDN.pdflib, () => typeof window.PDFLib !== "undefined")
  ]);
}

function formatFileBytes(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function calcSavedPercent(orig, next) {
  if (!orig || orig <= 0) return 0;
  return Math.max(0, Math.round(((orig - next) / orig) * 100));
}

function switchFileToolTab(tab) {
  activeFileToolTab = tab;
  ["PDF", "IMAGE", "VECTOR"].forEach(t => {
    const btn = document.getElementById(`ft-tab-${t}`);
    const panel = document.getElementById(`ft-panel-${t}`);
    if (btn) {
      btn.className = t === tab
        ? "px-4 py-2 rounded-xl text-xs font-bold bg-teal-600 text-white shadow-xs transition"
        : "px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 text-slate-600 hover:bg-slate-200 transition";
    }
    if (panel) panel.classList.toggle("hidden", t !== tab);
  });
  if (typeof lucide !== "undefined") lucide.createIcons();
}

function setPdfCompressionPreset(preset) {
  pdfCompressionPreset = preset;
  ["MAX", "BALANCED", "HIGH"].forEach(p => {
    const btn = document.getElementById(`ft-pdf-preset-${p}`);
    if (!btn) return;
    btn.className = p === preset
      ? "px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-900 text-white shadow-xs transition"
      : "px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 text-slate-600 hover:bg-slate-200 transition";
  });
}

// ---------------- 1. NÉN FILE PDF ----------------
async function handlePdfFilesSelected(fileList) {
  const files = Array.from(fileList || []).filter(f => f.type === "application/pdf" || /\.pdf$/i.test(f.name));
  if (files.length === 0) {
    showToast("Vui lòng chọn file định dạng .pdf", true);
    return;
  }

  const statusEl = document.getElementById("ft-pdf-status");
  const listEl = document.getElementById("ft-pdf-results");
  if (statusEl) {
    statusEl.classList.remove("hidden");
    statusEl.textContent = "Đang tải bộ xử lý PDF...";
  }

  try {
    await ensurePdfLibsLoaded();
  } catch (err) {
    if (statusEl) statusEl.textContent = "Lỗi tải thư viện PDF. Kiểm tra kết nối mạng và thử lại.";
    showToast(err.message, true);
    return;
  }

  const presetMap = {
    MAX: { scale: 100 / 72, quality: 0.60, label: "Tối đa" },
    BALANCED: { scale: 140 / 72, quality: 0.75, label: "Cân bằng" },
    HIGH: { scale: 180 / 72, quality: 0.85, label: "Rõ nét" }
  };
  const cfg = presetMap[pdfCompressionPreset] || presetMap.BALANCED;

  for (let idx = 0; idx < files.length; idx++) {
    const file = files[idx];
    try {
      const arrayBuf = await file.arrayBuffer();
      const pdfDoc = await window.pdfjsLib.getDocument({ data: arrayBuf }).promise;
      const outPdf = await window.PDFLib.PDFDocument.create();
      const numPages = pdfDoc.numPages;

      for (let p = 1; p <= numPages; p++) {
        if (statusEl) statusEl.textContent = `Đang nén "${file.name}" — Trang ${p}/${numPages}...`;
        const page = await pdfDoc.getPage(p);
        const origViewport = page.getViewport({ scale: 1 });
        const renderViewport = page.getViewport({ scale: cfg.scale });

        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.floor(renderViewport.width));
        canvas.height = Math.max(1, Math.floor(renderViewport.height));
        const ctx = canvas.getContext("2d", { alpha: false });
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        await page.render({ canvasContext: ctx, viewport: renderViewport }).promise;

        const jpgDataUrl = canvas.toDataURL("image/jpeg", cfg.quality);
        const jpgBytes = await fetch(jpgDataUrl).then(r => r.arrayBuffer());
        const jpgEmbed = await outPdf.embedJpg(jpgBytes);

        const outPage = outPdf.addPage([origViewport.width, origViewport.height]);
        outPage.drawImage(jpgEmbed, {
          x: 0,
          y: 0,
          width: origViewport.width,
          height: origViewport.height
        });
      }

      const outBytes = await outPdf.save({ useObjectStreams: true });
      const compressedBlob = new Blob([outBytes], { type: "application/pdf" });
      const isAlreadyOptimal = compressedBlob.size >= file.size;
      const finalBlob = isAlreadyOptimal ? file : compressedBlob;
      const url = URL.createObjectURL(finalBlob);
      const outName = isAlreadyOptimal ? file.name : file.name.replace(/\.pdf$/i, "") + "_compressed.pdf";

      compressedPdfResults.unshift({
        id: "pdf-" + Date.now() + "-" + idx,
        origName: file.name,
        outName,
        origSize: file.size,
        newSize: finalBlob.size,
        pages: numPages,
        presetLabel: cfg.label,
        alreadyOptimal: isAlreadyOptimal,
        url
      });
    } catch (err) {
      showToast(`Không thể nén "${file.name}": ${err.message}`, true);
    }
  }

  if (statusEl) statusEl.classList.add("hidden");
  renderCompressedPdfResults();
  if (listEl) showToast("✓ Đã nén xong file PDF!");
}

function renderCompressedPdfResults() {
  const listEl = document.getElementById("ft-pdf-results");
  if (!listEl) return;
  if (compressedPdfResults.length === 0) {
    listEl.innerHTML = "";
    return;
  }
  listEl.innerHTML = compressedPdfResults.map(r => {
    const saved = calcSavedPercent(r.origSize, r.newSize);
    const badgeHtml = r.alreadyOptimal
      ? `<span class="ml-1 px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 text-[10px] font-bold">Đã tối ưu sẵn • Giữ bản gốc</span>`
      : `<span class="ml-1 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">-${saved}%</span>`;
    return `
      <div class="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="min-w-0 space-y-0.5">
          <div class="text-xs font-bold text-slate-900 truncate">${r.outName}</div>
          <div class="text-[11px] text-slate-500">
            ${r.pages} trang • Mức ${r.presetLabel} •
            ${r.alreadyOptimal
              ? `<strong class="text-slate-700">${formatFileBytes(r.origSize)}</strong>`
              : `<span class="line-through text-slate-400">${formatFileBytes(r.origSize)}</span> → <strong class="text-teal-700">${formatFileBytes(r.newSize)}</strong>`
            }
            ${badgeHtml}
          </div>
        </div>
        <a href="${r.url}" download="${r.outName}" class="px-3.5 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold shrink-0 text-center transition">Tải xuống PDF</a>
      </div>
    `;
  }).join("");
}

// ---------------- 2. NÉN ẢNH HÀNG LOẠT ----------------
async function handleImageCompressSelected(fileList) {
  const files = Array.from(fileList || []).filter(f => /^image\/(jpeg|jpg|png|webp)$/i.test(f.type));
  if (files.length === 0) {
    showToast("Vui lòng chọn ảnh định dạng JPG, PNG hoặc WebP.", true);
    return;
  }

  const quality = parseFloat(document.getElementById("ft-img-quality")?.value || "0.75");
  const maxWidth = parseInt(document.getElementById("ft-img-maxw")?.value || "1600", 10);
  const outFormat = document.getElementById("ft-img-format")?.value || "KEEP";

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    try {
      const img = await loadImageFromFile(file);
      let targetW = img.naturalWidth;
      let targetH = img.naturalHeight;
      if (maxWidth > 0 && targetW > maxWidth) {
        const ratio = maxWidth / targetW;
        targetW = maxWidth;
        targetH = Math.round(targetH * ratio);
      }

      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");

      let mime = outFormat === "KEEP" ? file.type : outFormat;
      if (mime === "image/png" && outFormat === "KEEP") {
        // Nếu người dùng giữ PNG và muốn nén dung lượng, dùng WebP/JPEG hoặc scale kích thước
        mime = "image/jpeg";
      }
      if (mime === "image/jpeg") {
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, targetW, targetH);
      }
      ctx.drawImage(img, 0, 0, targetW, targetH);

      const blob = await new Promise(resolve => canvas.toBlob(resolve, mime, quality));
      if (!blob) continue;

      const isAlreadyOptimal = outFormat === "KEEP" && blob.size >= file.size;
      const finalBlob = isAlreadyOptimal ? file : blob;
      const ext = mime === "image/webp" ? "webp" : (mime === "image/png" ? "png" : "jpg");
      const outName = isAlreadyOptimal ? file.name : file.name.replace(/\.[^.]+$/, "") + `_compressed.${ext}`;
      const url = URL.createObjectURL(finalBlob);

      compressedImageResults.unshift({
        id: "img-" + Date.now() + "-" + i,
        origName: file.name,
        outName,
        origSize: file.size,
        newSize: finalBlob.size,
        dims: `${targetW}×${targetH}`,
        alreadyOptimal: isAlreadyOptimal,
        url
      });
    } catch (err) {
      showToast(`Lỗi nén ảnh "${file.name}": ${err.message}`, true);
    }
  }

  renderCompressedImageResults();
  showToast(`✓ Đã nén xong ${files.length} ảnh!`);
}

function renderCompressedImageResults() {
  const listEl = document.getElementById("ft-img-results");
  if (!listEl) return;
  if (compressedImageResults.length === 0) {
    listEl.innerHTML = "";
    return;
  }
  listEl.innerHTML = compressedImageResults.map(r => {
    const saved = calcSavedPercent(r.origSize, r.newSize);
    return `
      <div class="p-3 rounded-2xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0">
          <img src="${r.url}" alt="${r.outName}" class="w-11 h-11 rounded-xl object-cover border border-slate-200 bg-white shrink-0" />
          <div class="min-w-0 space-y-0.5">
            <div class="text-xs font-bold text-slate-900 truncate">${r.outName}</div>
            <div class="text-[11px] text-slate-500">
              ${r.dims} • <span class="line-through text-slate-400">${formatFileBytes(r.origSize)}</span> →
              <strong class="text-teal-700">${formatFileBytes(r.newSize)}</strong>
              <span class="ml-1 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">-${saved}%</span>
            </div>
          </div>
        </div>
        <a href="${r.url}" download="${r.outName}" class="px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold shrink-0 transition">Tải ảnh</a>
      </div>
    `;
  }).join("");
}

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Không đọc được file ảnh."));
    };
    img.src = url;
  });
}

// ---------------- 3. VECTOR HÓA LOGO (PNG/JPG -> .SVG & .AI) ----------------
async function handleLogoVectorSelected(fileList) {
  const file = Array.from(fileList || [])[0];
  if (!file || !/^image\//i.test(file.type)) {
    showToast("Vui lòng chọn file ảnh Logo (PNG, JPG, WebP).", true);
    return;
  }

  const statusEl = document.getElementById("ft-vec-status");
  if (statusEl) {
    statusEl.classList.remove("hidden");
    statusEl.textContent = "Đang tải bộ Vector hóa Logo...";
  }

  try {
    await ensureVectorLibsLoaded();
    currentVectorSourceImg = await loadImageFromFile(file);
    currentVectorFileName = file.name.replace(/\.[^.]+$/, "") || "logo";
    document.getElementById("ft-vec-workspace")?.classList.remove("hidden");
    retraceLogoVector();
  } catch (err) {
    showToast("Lỗi xử lý Logo: " + err.message, true);
  } finally {
    if (statusEl) statusEl.classList.add("hidden");
  }
}

function toggleVectorPreviewBg() {
  const isDark = !!document.getElementById("ft-vec-dark-bg")?.checked;
  ["ft-vec-orig-box", "ft-vec-svg-preview"].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.toggle("bg-slate-900", isDark);
    el.classList.toggle("bg-white", !isDark);
  });
}

function retraceLogoVector() {
  if (!currentVectorSourceImg || typeof window.ImageTracer === "undefined") return;

  const mode = document.getElementById("ft-vec-mode")?.value || "TRACE";
  const colorsCount = parseInt(document.getElementById("ft-vec-colors")?.value || "32", 10);
  const smoothLevel = parseFloat(document.getElementById("ft-vec-smooth")?.value || "0.8");
  const stripWhite = !!document.getElementById("ft-vec-strip-white")?.checked;

  toggleVectorPreviewBg();

  const maxDim = mode === "EXACT" ? 1600 : 1024;
  let w = currentVectorSourceImg.naturalWidth;
  let h = currentVectorSourceImg.naturalHeight;
  if (w > maxDim || h > maxDim) {
    const scale = maxDim / Math.max(w, h);
    w = Math.max(1, Math.round(w * scale));
    h = Math.max(1, Math.round(h * scale));
  }

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(currentVectorSourceImg, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  if (stripWhite) {
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i] > 245 && d[i + 1] > 245 && d[i + 2] > 245) {
        d[i + 3] = 0;
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }

  const origDataUrl = canvas.toDataURL("image/png");
  const origPreview = document.getElementById("ft-vec-orig-preview");
  if (origPreview) origPreview.src = origDataUrl;

  if (mode === "EXACT") {
    currentVectorSvgString = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><image href="${origDataUrl}" width="${w}" height="${h}" /></svg>`;
    const svgPreview = document.getElementById("ft-vec-svg-preview");
    if (svgPreview) {
      svgPreview.innerHTML = `<img src="${origDataUrl}" class="max-h-full max-w-full object-contain" alt="Logo giữ nguyên gradient" />`;
    }
    return;
  }

  const svgStr = window.ImageTracer.imagedataToSVG(imgData, {
    numberofcolors: colorsCount,
    ltres: smoothLevel,
    qtres: smoothLevel,
    pathomit: 20,
    blurradius: 1.5,
    blurdelta: 20,
    strokewidth: 0,
    roundcoords: 1,
    viewbox: true,
    colorquantcycles: 4
  });
  currentVectorSvgString = svgStr;

  const svgPreview = document.getElementById("ft-vec-svg-preview");
  if (svgPreview) {
    svgPreview.innerHTML = svgStr;
    const svgEl = svgPreview.querySelector("svg");
    if (svgEl) {
      svgEl.style.width = "100%";
      svgEl.style.height = "100%";
      svgEl.style.maxHeight = "200px";
    }
  }
}

function downloadVectorSvg() {
  if (!currentVectorSvgString) return;
  const blob = new Blob([currentVectorSvgString], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${currentVectorFileName}_vector.svg`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast("✓ Đã tải file Vector .SVG!");
}

async function downloadVectorAi() {
  if (!currentVectorSvgString) return;
  try {
    await ensureVectorLibsLoaded();
    const mode = document.getElementById("ft-vec-mode")?.value || "TRACE";

    if (mode === "EXACT" && currentVectorSourceImg) {
      const pdfDoc = await window.PDFLib.PDFDocument.create();
      pdfDoc.setTitle(`${currentVectorFileName} (AI High-Res)`);
      pdfDoc.setCreator("Bryan Portal");
      const w = currentVectorSourceImg.naturalWidth || 800;
      const h = currentVectorSourceImg.naturalHeight || 800;
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      c.getContext("2d").drawImage(currentVectorSourceImg, 0, 0, w, h);
      const pngBytes = await fetch(c.toDataURL("image/png")).then(r => r.arrayBuffer());
      const imgEmbed = await pdfDoc.embedPng(pngBytes);
      const page = pdfDoc.addPage([w, h]);
      page.drawImage(imgEmbed, { x: 0, y: 0, width: w, height: h });
      const aiBytes = await pdfDoc.save();
      const blob = new Blob([aiBytes], { type: "application/postscript" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${currentVectorFileName}.ai`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast("✓ Đã xuất file .AI giữ nguyên 100% Gradient gốc!");
      return;
    }

    const parser = new DOMParser();
    const doc = parser.parseFromString(currentVectorSvgString, "image/svg+xml");
    const svgEl = doc.querySelector("svg");
    if (!svgEl) throw new Error("Không đọc được dữ liệu Vector.");

    const vb = (svgEl.getAttribute("viewBox") || "").trim().split(/\s+/).map(Number);
    const width = (vb.length === 4 && vb[2] > 0) ? vb[2] : (parseFloat(svgEl.getAttribute("width")) || 500);
    const height = (vb.length === 4 && vb[3] > 0) ? vb[3] : (parseFloat(svgEl.getAttribute("height")) || 500);

    const pdfDoc = await window.PDFLib.PDFDocument.create();
    pdfDoc.setTitle(`${currentVectorFileName} (Vector AI)`);
    pdfDoc.setCreator("Bryan Portal Vectorizer");
    const page = pdfDoc.addPage([width, height]);

    const paths = Array.from(svgEl.querySelectorAll("path"));
    paths.forEach(pEl => {
      const d = pEl.getAttribute("d");
      if (!d) return;
      const fill = (pEl.getAttribute("fill") || "#000000").trim();
      if (fill === "none" || fill === "transparent") return;
      const opacity = parseFloat(pEl.getAttribute("opacity") || "1");
      if (opacity <= 0.01) return;

      const rgbMatch = fill.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/i);
      let color = window.PDFLib.rgb(0, 0, 0);
      if (rgbMatch) {
        color = window.PDFLib.rgb(
          parseInt(rgbMatch[1], 10) / 255,
          parseInt(rgbMatch[2], 10) / 255,
          parseInt(rgbMatch[3], 10) / 255
        );
      } else if (/^#[0-9a-f]{6}$/i.test(fill)) {
        color = window.PDFLib.rgb(
          parseInt(fill.slice(1, 3), 16) / 255,
          parseInt(fill.slice(3, 5), 16) / 255,
          parseInt(fill.slice(5, 7), 16) / 255
        );
      }

      page.drawSvgPath(d, {
        x: 0,
        y: height,
        color,
        opacity
      });
    });

    const aiBytes = await pdfDoc.save();
    const blob = new Blob([aiBytes], { type: "application/postscript" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${currentVectorFileName}_vector.ai`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("✓ Đã xuất file Vector .AI (mở trực tiếp bằng Adobe Illustrator)!");
  } catch (err) {
    showToast("Lỗi xuất file .AI: " + err.message, true);
  }
}

;