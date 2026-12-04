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
