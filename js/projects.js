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
        <!-- HEADER CHUỖI + SUB-TABS TÍCH HỢP -->
        <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="flex items-center space-x-3.5">
              <button type="button" onclick="openMerchantLogoModal('${merchant.id}')" class="relative group shrink-0" title="Bấm để gắn hoặc đổi logo đối tác">
                ${renderMerchantAvatarHtml(merchant, "w-12 h-12 rounded-2xl shadow-sm", "text-xl")}
                <span class="absolute -bottom-1 -right-1 px-1.5 py-0.2 rounded-full bg-slate-900 text-white text-[9px] font-bold opacity-0 group-hover:opacity-100 transition">Logo</span>
              </button>
              <div>
                <div class="flex items-center flex-wrap gap-2">
                  <h2 class="text-lg font-black text-slate-900 tracking-tight">${merchant.name}</h2>
                  <button type="button" onclick="editMerchantName('${merchant.id}')" class="p-1 rounded-lg text-slate-400 hover:text-teal-700 hover:bg-teal-50 transition" title="Đổi tên chuỗi đối tác">
                    <i data-lucide="edit-3" class="w-3.5 h-3.5"></i>
                  </button>
                  <button type="button" onclick="deleteMerchant('${merchant.id}')" class="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition" title="Xóa chuỗi đối tác này">
                    <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                  </button>
                  <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-teal-50 text-teal-800 border border-teal-200">${merchant.alias}</span>
                  <button type="button" onclick="editMerchantBrandName('${merchant.id}')" class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 transition" title="Bấm để đặt Tên Thương Hiệu (dùng tạo mã TKVH)">
                    Thương hiệu: ${merchant.brand_name || merchant.name}
                  </button>
                  <button type="button" onclick="editMerchantTaxCode('${merchant.id}')" class="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold border transition ${
                    merchant.tax_code ? 'bg-slate-100 hover:bg-teal-50 text-slate-800 border-slate-300' : 'bg-slate-50 hover:bg-teal-50 text-slate-500 border-dashed border-slate-300'
                  }" title="Bấm để cập nhật / copy Mã Số Thuế (MST)">
                    ${merchant.tax_code ? `MST: ${merchant.tax_code}` : '+ Thêm MST'}
                  </button>
                  <button type="button" onclick="editMerchantContractExpiry('${merchant.id}')" class="px-2.5 py-0.5 rounded-full text-[11px] font-bold border transition ${
                    merchant.contract_expiry_date ? 'bg-slate-50 hover:bg-amber-50 text-slate-700 border-slate-200' : 'bg-slate-50 hover:bg-teal-50 text-slate-500 border-dashed border-slate-300'
                  }" title="Bấm để cập nhật ngày hết hạn hợp đồng (tự nhắc gia hạn trước 30 ngày)">
                    ${merchant.contract_expiry_date ? `Hạn HĐ: ${merchant.contract_expiry_date}` : '+ Đặt hạn hợp đồng'}
                  </button>
                  ${(() => {
                    const hs = computeMerchantHealthScore(merchant);
                    return `<span class="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${hs.cls}" title="Merchant Health Score 360°">Sức khỏe: ${hs.score}/100 • ${hs.label}</span>`;
                  })()}
                  <button type="button" onclick="editMerchantSharedWith('${merchant.id}')" class="px-2.5 py-0.5 rounded-full text-[11px] font-bold border transition ${
                    merchant._shared || merchant.shared_with ? 'bg-teal-50 text-teal-800 border-teal-200' : 'bg-slate-50 hover:bg-teal-50 text-slate-500 border-dashed border-slate-300'
                  }" title="Chia sẻ chuỗi với thành viên phòng Omni">
                    ${merchant._shared ? `Được chia sẻ (${merchant._shared_owner || 'Team'})` : (merchant.shared_with ? `Chia sẻ (${merchant.shared_with.split(',').length})` : '+ Chia sẻ Team')}
                  </button>
                </div>
                <p class="text-xs text-slate-500 mt-0.5">${merchant.industry} • <strong class="text-teal-700">${merchant.expected_gmv}</strong></p>
              </div>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <button type="button" onclick="openMerchantReportModal('${merchant.id}')" class="px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 shadow-xs shrink-0" title="Xuất nhanh báo cáo tiến độ gửi Zalo / Email">
                <i data-lucide="send" class="w-3.5 h-3.5 text-teal-600"></i>
                <span class="hidden sm:inline">Báo cáo Zalo/Email</span>
                <span class="sm:hidden">Báo cáo</span>
              </button>
              <button onclick="openNewTaskModalForMerchant('${merchant.id}')" class="px-3.5 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold transition flex items-center space-x-1.5 shadow-xs shrink-0">
                <i data-lucide="plus" class="w-4 h-4"></i>
                <span>Tạo Đầu Việc</span>
              </button>
            </div>
          </div>

          <!-- Compact Commercial & Tech Spec Card -->
          ${(() => {
            const spec = merchant.commercial_spec || {};
            const tkvh = getMerchantTkvhCode(merchant, merchantProjects);
            const hs = computeMerchantHealthScore(merchant);
            return `
              <div class="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px]">
                <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px 16px;">
                  <span><strong class="text-slate-500">TKPY:</strong> <code class="font-mono font-bold text-teal-800">${tkvh}</code></span>
                  <span><strong class="text-slate-500">ACQ:</strong> <strong class="text-slate-800">${spec.acqBank || 'Chưa gắn'}</strong></span>
                  ${hs.upsellHint ? `<span class="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-semibold">${hs.upsellHint}</span>` : ''}
                </div>
                <button type="button" onclick="editMerchantCommercialSpec('${merchant.id}')" class="text-[11px] font-bold text-teal-700 hover:underline shrink-0 self-start sm:self-center">Sửa thông số</button>
              </div>
            `;
          })()}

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
function openNewMerchantModal() {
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


