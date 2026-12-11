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
