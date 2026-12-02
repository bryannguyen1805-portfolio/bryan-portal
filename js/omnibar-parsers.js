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
