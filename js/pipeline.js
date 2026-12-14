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
            <button type="button" id="btn-deal-bstudio" onclick="exportDealBriefToBStudio()" class="h-9 inline-flex items-center px-3 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 font-bold" title="Tạo file 00_brief.md để đưa vào HinhAnhLamSlide làm Proposal Payoo">Xuất Brief → BStudio</button>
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

function exportDealBriefToBStudio() {
  const brand = String(document.getElementById("deal-brand")?.value || "").trim() || "Merchant";
  const legal = String(document.getElementById("deal-legal-name")?.value || "").trim();
  const mst = String(document.getElementById("deal-tax-code")?.value || "").trim();
  const address = String(document.getElementById("deal-address")?.value || "").trim();
  const contact = String(document.getElementById("deal-contact-name")?.value || "").trim();
  const phone = String(document.getElementById("deal-phone")?.value || "").trim();
  const model = String(document.getElementById("deal-model")?.value || "").trim();
  const nextAction = String(document.getElementById("deal-next-action")?.value || "").trim();
  const notes = String(document.getElementById("deal-note")?.value || "").trim();

  const slug = brand.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "merchant";
  const briefMd = [
    `# BRIEF PROPOSAL PAYOO (NỘI BỘ / CONFIDENTIAL) — ${brand}`,
    `- **Thương hiệu:** ${brand}`,
    legal ? `- **Pháp nhân:** ${legal}` : null,
    mst ? `- **MST:** ${mst}` : null,
    address ? `- **Địa chỉ:** ${address}` : null,
    (contact || phone) ? `- **Người liên hệ / Ra quyết định:** ${[contact, phone].filter(Boolean).join(" · ")}` : null,
    `- **Giải pháp Payoo trọng tâm:** ${model || "Trả góp 0% đa ngân hàng + QR Global + SmartPOS"}`,
    nextAction ? `- **Mục tiêu buổi gặp:** ${nextAction}` : null,
    notes ? `- **Bối cảnh / Ghi chú:**\n${notes}` : null,
    "",
    "## Yêu cầu BStudio (HinhAnhLamSlide)",
    "- Dựng Proposal thương hiệu Payoo (tuyệt đối không đưa dữ liệu này lên Portfolio hay ChatGPT dùng chung).",
    "- Nhấn mạnh đòn bẩy **Trả góp 0% đa ngân hàng** & **QR Global** + đối soát tự động đa điểm bán.",
    "- Slide cuối gắn QR danh thiếp số `card.html`."
  ].filter(Boolean).join("\n");

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(briefMd).catch(() => {});
  }
  const blob = new Blob([briefMd], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `00_brief_${slug}.md`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  if (typeof showToast === "function") {
    showToast(`Đã tải 00_brief_${slug}.md & copy Brief vào clipboard để thả vào HinhAnhLamSlide!`);
  }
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
