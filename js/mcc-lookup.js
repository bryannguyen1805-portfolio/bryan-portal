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
