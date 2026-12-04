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
