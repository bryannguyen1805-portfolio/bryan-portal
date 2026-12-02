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
