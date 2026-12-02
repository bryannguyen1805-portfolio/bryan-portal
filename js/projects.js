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
