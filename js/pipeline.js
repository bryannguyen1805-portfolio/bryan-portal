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
                  ${deal.next_action ? `<span class="text-[10px] font-semibold text-slate-700 truncate max-w-[170px]" title="${deal.next_action}">→ ${deal.next_action}</span>` : "<span></span>"}
                  ${followupBadge}
                </div>
              ` : ""}

              ${latestNote ? `<div class="p-2 rounded-lg bg-slate-50 border border-slate-100 text-[10px] text-slate-600 leading-relaxed">${latestNote}</div>` : ""}

              <div class="pt-2 border-t border-slate-100 flex items-center justify-between gap-1 text-[10px]">
                <span class="font-bold text-teal-700 truncate">${deal.expected_gmv || "Chưa ước tính"}</span>
                <div class="flex items-center gap-1 shrink-0">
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
        <div class="text-xs font-bold text-slate-700 mb-2">Thương vụ đang tạm dừng (${pausedDeals.length})</div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          ${pausedDeals.map(d => `
            <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
              <div class="min-w-0">
                <div class="text-xs font-bold text-slate-800 truncate">${d.brand}</div>
                <div class="text-[11px] text-slate-500 truncate">${d.pause_reason || "Tạm hoãn"}</div>
              </div>
              <button type="button" onclick="togglePauseDeal('${d.id}', false)" class="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-teal-50 text-[11px] font-bold text-teal-700 shrink-0">Mở lại</button>
            </div>
          `).join("")}
        </div>
      `;
    } else {
      pausedWrap.classList.add("hidden");
    }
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

function moveDealStage(dealId, targetStage) {
  const deals = ensurePipelineDealsState();
  const deal = deals.find(d => d.id === dealId);
  if (!deal || deal.stage === targetStage) return;
  deal.stage = targetStage;
  saveStateStorage();
  renderPipelineView();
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
  saveStateStorage();
  renderPipelineView();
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
    deal.pause_reason = reason.trim() || "Tạm dừng";
  } else {
    deal.paused = false;
  }
  saveStateStorage();
  renderPipelineView();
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
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label for="deal-brand" class="block font-bold text-slate-700 mb-1">Tên Thương Hiệu / Chuỗi *</label>
            <input type="text" id="deal-brand" required placeholder="VD: Katinat Saigon Kafe" class="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl outline-none focus:border-teal-500">
          </div>
          <div>
            <label for="deal-tax-code" class="block font-bold text-slate-700 mb-1">Mã Số Thuế (MST)</label>
            <input type="text" id="deal-tax-code" placeholder="VD: 0316123456" class="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl outline-none focus:border-teal-500">
          </div>
        </div>
        <div>
          <label for="deal-legal-name" class="block font-bold text-slate-700 mb-1">Tên Pháp Nhân (Công Ty Trên GPKD)</label>
          <input type="text" id="deal-legal-name" placeholder="VD: CÔNG TY CỔ PHẦN CAFÉ KATINAT" class="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl outline-none focus:border-teal-500">
        </div>
        <div class="grid grid-cols-2 gap-3">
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
        <div class="grid grid-cols-2 gap-3">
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
        <div class="grid grid-cols-2 gap-3">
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
        <div class="flex items-center justify-between pt-3 border-t border-slate-100">
          <button type="button" id="btn-deal-pause" onclick="pauseDealFromModal()" class="hidden px-3 py-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold">Tạm dừng</button>
          <div class="flex items-center gap-2 ml-auto">
            <button type="button" onclick="closeDealModal()" class="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 font-bold text-slate-700">Hủy</button>
            <button type="submit" class="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold shadow-xs">Lưu Thương Vụ</button>
          </div>
        </div>
      </form>
    </div>
  `;
  document.body.appendChild(el);
}

function openDealModal(dealId) {
  ensureDealModal();
  const deals = ensurePipelineDealsState();
  const deal = dealId ? deals.find(d => d.id === dealId) : null;
  document.getElementById("deal-modal-heading").textContent = deal ? `Cập Nhật: ${deal.brand}` : "Thêm Thương Vụ Mới";
  document.getElementById("deal-id-hidden").value = deal ? deal.id : "";
  document.getElementById("deal-brand").value = deal ? deal.brand : "";
  document.getElementById("deal-legal-name").value = deal ? (deal.legal_name || "") : "";
  document.getElementById("deal-tax-code").value = deal ? (deal.tax_code || "") : "";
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

function handleSaveDeal(e) {
  e.preventDefault();
  const deals = ensurePipelineDealsState();
  const id = document.getElementById("deal-id-hidden").value;
  const brand = document.getElementById("deal-brand").value.trim();
  if (!brand) return;
  const legal_name = document.getElementById("deal-legal-name").value.trim();
  const tax_code = document.getElementById("deal-tax-code").value.trim();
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

  if (id) {
    const deal = deals.find(d => d.id === id);
    if (deal) {
      deal.brand = brand;
      deal.legal_name = legal_name;
      deal.tax_code = tax_code;
      deal.contact_name = contact_name;
      deal.phone = phone;
      deal.model = model;
      deal.expected_gmv = expected_gmv;
      deal.stage = stage;
      deal.next_action = next_action;
      deal.followup_date = followup_date;
      if (noteText) {
        if (!Array.isArray(deal.notes)) deal.notes = [];
        deal.notes.unshift(`[${stamp}] ${noteText}`);
      }
    }
  } else {
    const todayIso = typeof getIsoDateOffset === "function" ? getIsoDateOffset(0) : new Date().toISOString().slice(0, 10);
    deals.unshift({
      id: "deal-" + Date.now().toString().slice(-5),
      brand,
      legal_name,
      tax_code,
      contact_name,
      phone,
      model,
      expected_gmv,
      stage,
      next_action,
      followup_date,
      created_at: todayIso,
      notes: noteText ? [`[${stamp}] ${noteText}`] : [],
      paused: false,
      handed_over_ob_id: ""
    });
  }

  saveStateStorage();
  closeDealModal();
  renderPipelineView();
  if (typeof showToast === "function") showToast(id ? `Đã cập nhật "${brand}"` : `Đã thêm thương vụ "${brand}"`);
}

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
  if (urlEl) urlEl.value = localStorage.getItem("bportal_leads_sheet_url") || "";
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
  localStorage.setItem("bportal_leads_sheet_url", rawUrl);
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

  deals.unshift({
    id: "deal-" + Date.now().toString().slice(-5) + "-" + idx,
    brand: item.brand,
    legal_name: item.legal_name || "",
    tax_code: item.tax_code || "",
    industry: item.industry || "",
    contact_name: item.contact_name || "",
    phone: item.phone || "",
    model: item.model || "",
    expected_gmv: "",
    stage: "STAGE_OPEN",
    next_action: item.next_action || "Liên hệ trao đổi chi tiết",
    followup_date: /^\d{4}-\d{2}-\d{2}$/.test(item.followup_date || "") ? item.followup_date : todayIso,
    created_at: todayIso,
    notes: [item.note ? item.note : "Nạp từ danh sách Lead Excel/Sheet (đã đồng ý mở cuộc trò chuyện)."],
    paused: false,
    handed_over_ob_id: ""
  });

  saveStateStorage();
  renderPipelineView();
  if (btnEl) {
    btnEl.textContent = "Đã đưa vào ✓";
    btnEl.disabled = true;
    btnEl.className = "px-3 py-1.5 rounded-lg bg-slate-200 text-slate-600 text-[11px] font-bold shrink-0";
  }
  if (typeof showToast === "function") showToast(`Đã đưa "${item.brand}" vào Cột 1 của Phễu!`);
}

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

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div>
          <label for="zalo-brand-input" class="block font-bold text-slate-700 mb-1">Tên Thương Hiệu</label>
          <input type="text" id="zalo-brand-input" oninput="refreshZaloOutreachDrafts()" class="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl outline-none focus:border-teal-500 font-semibold">
        </div>
        <div>
          <label for="zalo-phone-input" class="block font-bold text-slate-700 mb-1">Số Zalo / SĐT</label>
          <input type="text" id="zalo-phone-input" placeholder="0909..." class="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl outline-none focus:border-teal-500 font-semibold">
        </div>
        <div>
          <label for="zalo-industry-select" class="block font-bold text-slate-700 mb-1">Nhóm Ngành (Tự nhận diện)</label>
          <select id="zalo-industry-select" onchange="refreshZaloOutreachDrafts()" class="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl outline-none font-semibold">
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


