// ============================================================================
// DAILY OUTREACH DECK — KHO LEAD & THẺ SĂN KHÁCH 1 CHẠM (AI LEADS WEEKLY)
// ============================================================================

const PROSPECT_STATS_STORAGE_KEY = "bportal_prospect_daily_v1";

let _pipelineSubTab = "KANBAN"; // "KANBAN" | "PROSPECTS" | "CONTACTED"
let _prospectFilter = "ALL"; // "ALL" | "ZALO" | "EMAIL"
let _prospectViewMode = "CARD"; // "CARD" | "LIST"
let _prospectDeferredIds = [];
let _prospectPinnedId = "";
let _prospectContinuePastGoal = false;

function escapeProspectHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function cleanProspectField(val) {
  const s = String(val || "").trim();
  if (!s) return "";
  if (/^(unknown|chưa xác minh|chưa rõ|n\/a|none|null|-|—)$/i.test(s)) return "";
  return s;
}

function normalizeProspectTaxCode(raw) {
  const cleanedRaw = cleanProspectField(raw);
  if (!cleanedRaw) return "";
  const cleaned = cleanedRaw.replace(/[–—]/g, "-").replace(/\s+/g, "");
  if (/^\d{9}$/.test(cleaned)) return "0" + cleaned;
  if (/^\d{10}$/.test(cleaned)) return cleaned;
  if (/^\d{10}-\d{3}$/.test(cleaned)) return cleaned;
  if (/^\d{12}$/.test(cleaned)) return "0" + cleaned.slice(0, 9) + "-" + cleaned.slice(9);
  if (/^\d{13}$/.test(cleaned)) return cleaned.slice(0, 10) + "-" + cleaned.slice(10);
  return "";
}

function parseProspectContact(raw) {
  const text = cleanProspectField(raw);
  if (!text) return { mobile_phone: "", email: "", hotline: "" };

  const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const email = emailMatch ? emailMatch[0].trim() : "";

  const hotlineMatch = text.match(/\b(1[89]00[\s.-]?\d{4,6})\b/);
  const hotline = hotlineMatch ? hotlineMatch[1].replace(/[\s.-]+/g, "") : "";

  let mobile_phone = "";
  const mobileRegex = /(?:\+?84|0)(?:[\s.-]*)(?:3|5|7|8|9)(?:[\s.-]*\d){8}\b/g;
  const mobileMatches = text.match(mobileRegex);
  if (mobileMatches && mobileMatches.length > 0) {
    let digits = mobileMatches[0].replace(/\D/g, "");
    if (digits.startsWith("84") && digits.length === 11) {
      digits = "0" + digits.slice(2);
    }
    if (/^0(?:3|5|7|8|9)\d{8}$/.test(digits)) {
      mobile_phone = digits;
    }
  }

  return { mobile_phone, email, hotline };
}

function extractOpenerFromNotes(notes, prospect) {
  const rawNotes = String(notes || "").trim();
  if (rawNotes) {
    const m = rawNotes.match(/câu\s*mở\s*đầu\s*[:\-]\s*([^\n]+(?:\n(?!giả\s*thuyết\s*:|ghi\s*chú\s*:|nguồn\s*:|tín\s*hiệu\s*:)[^\n]+)*)/i);
    if (m && m[1] && m[1].trim()) {
      const customOpener = m[1].trim().replace(/^["'“”]+|["'“”]+$/g, "").trim();
      const hasAiNoise = /verified\s*:|\(đề\s*xuất\)|:d|\^\^/i.test(customOpener);
      if (customOpener && !hasAiNoise) {
        return customOpener;
      }
    }
  }
  const brand = typeof formatCleanBrandName === "function"
    ? formatCleanBrandName(prospect && prospect.brand)
    : (String((prospect && prospect.brand) || "").trim() || "bên mình");
  const legalRep = cleanProspectField(prospect && prospect.legal_rep);
  const shortName = legalRep ? legalRep.split(/\s+/).slice(-1)[0] : "";
  const greetingName = shortName ? `anh/chị ${shortName}` : "anh/chị";
  const industryHay = [
    prospect && prospect.industry,
    prospect && prospect.brand,
    prospect && prospect.solution,
    prospect && prospect.signal
  ].filter(Boolean).join(" ").toLowerCase();

  const intro = `Dạ em chào ${greetingName}, em là Trí bên Payoo (thuộc tập đoàn NTT DATA Nhật Bản).`;

  if (/ngoại ngữ|anh ngữ|hoa ngữ|nhật ngữ|giáo dục|trung tâm|edtech|học viện|academy|english/i.test(industryHay)) {
    return `${intro}\nEm thấy học phí các khóa bên ${brand} mình khá cao, nên muốn đề xuất phương án trả góp 0% tới 34 ngân hàng (kèm QR Global nếu có học viên quốc tế) giúp học viên dễ ra quyết định đăng ký hơn.\nKhông biết hiện tại bên mình đã có kênh trả góp này chưa, và bên đối tác thanh toán hiện tại hỗ trợ vận hành có ổn định/nhanh chóng không ạ? Nếu tiện em gửi anh/chị xem nhanh mô hình các trung tâm khác đang chạy nhé.`;
  }

  if (/f&b|nhà hàng|cà phê|coffee|trà sữa|ẩm thực|ăn uống|bánh|food|beverage/i.test(industryHay)) {
    return `${intro}\nEm thấy chuỗi ${brand} mình lượng khách ra vào rất tốt, nên muốn giới thiệu giải pháp thanh toán tích hợp gọn trên 1 thiết bị SmartPOS (đủ thẻ, QR Global cho khách quốc tế) kết hợp các chương trình ưu đãi/e-voucher ngân hàng giúp quán kéo thêm khách giờ cao điểm và tăng giá trị hóa đơn.\nKhông biết hệ thống thanh toán tại quầy bên mình hiện tại dùng có ổn định vào giờ đông khách và được hỗ trợ kỹ thuật nhanh không ạ? Nếu tiện em xin phép gửi mô hình các chuỗi F&B bên em đang triển khai để anh/chị tham khảo thêm nhé.`;
  }

  if (/xe điện|xe máy|ô tô|nhạc cụ|gia dụng|điện máy|thể thao|xe đạp|golf|nội thất|bán lẻ/i.test(industryHay)) {
    return `${intro}\nEm thấy các sản phẩm bên ${brand} mình có giá trị đơn hàng cao, nên muốn giới thiệu giải pháp trả góp 0% tới 34 ngân hàng kết hợp ưu đãi thẻ ngân hàng để giúp khách dễ chốt mua hơn ngay tại cửa hàng.\nKhông biết hiện tại bên mình đã triển khai trả góp đa ngân hàng chưa, và hệ thống thanh toán/hỗ trợ kỹ thuật bên mình đang dùng có ổn định không ạ? Nếu có dịp em xin phép gửi mô hình bên em để anh/chị tham khảo thêm nhé.`;
  }

  return `${intro}\nEm thấy chuỗi ${brand} mình đang mở rộng khá tốt, nên muốn kết nối giới thiệu giải pháp thanh toán đa phương thức (SmartPOS, Pay-by-Link, QR Global và trả góp 0% cho đơn giá trị cao) kèm chương trình ưu đãi ngân hàng để hỗ trợ tăng doanh số cho cửa hàng.\nKhông biết hệ thống thanh toán hiện tại bên mình vận hành có ổn định và được hỗ trợ kịp thời không ạ? Nếu có dịp em xin phép trao đổi nhanh 5–10 phút hoặc gửi anh/chị tham khảo thêm nhé.`;
}

function computeProspectPriority(p) {
  if (!p) return 0;
  let pts = 0;
  if (p.mobile_phone) pts += 30;
  if (p.email) pts += 20;
  const score = Number(p.score);
  if (!Number.isNaN(score) && score > 0) {
    pts += Math.min(100, Math.max(0, score));
  }
  if (p.tax_code && p.tax_code.length >= 10) pts += 10;
  if (!p.mobile_phone && !p.email && p.hotline) {
    pts -= 25;
  }
  return pts;
}

function buildNormalizedProspect(rawObj, fallbackIdx) {
  const todayIso = typeof getTodayIsoLocal === "function"
    ? getTodayIsoLocal()
    : new Date().toISOString().slice(0, 10);
  const leadId = cleanProspectField(rawObj.lead_id || rawObj["Lead ID"]);
  const brand = cleanProspectField(rawObj.brand || rawObj["Thương hiệu"]) || cleanProspectField(rawObj.legal_name || rawObj["Pháp nhân"]);
  const legalName = cleanProspectField(rawObj.legal_name || rawObj["Pháp nhân"]);
  const taxCode = normalizeProspectTaxCode(rawObj.tax_code || rawObj["MST"]);
  const address = cleanProspectField(rawObj.address || rawObj["Địa chỉ"] || rawObj["Địa chỉ trụ sở"]);
  const industry = cleanProspectField(rawObj.industry || rawObj["Ngành"]);
  const region = cleanProspectField(rawObj.region || rawObj["Khu vực"] || rawObj["Tỉnh/TP"]);
  const branches = cleanProspectField(rawObj.branches || rawObj["Số chi nhánh"] || rawObj["Quy mô"]);
  const website = cleanProspectField(rawObj.website || rawObj["Website"]);
  const signal = cleanProspectField(rawObj.signal || rawObj["Tín hiệu mua hàng"] || rawObj["Buying Signal"]);
  const solution = cleanProspectField(rawObj.solution || rawObj["Giải pháp Payoo"]);
  const rawScore = Number(rawObj.score ?? rawObj["Lead Score"] ?? rawObj["Điểm"] ?? 0);
  const score = Number.isNaN(rawScore) ? 0 : Math.min(100, Math.max(0, Math.round(rawScore)));
  const contactRaw = cleanProspectField(rawObj.contact_raw || rawObj["Contact công khai"]);
  const parsedContact = parseProspectContact(contactRaw);
  const directMobileRaw = cleanProspectField(rawObj["SĐT di động (MST)"] || rawObj["SĐT di động"]);
  const parsedDirectMobile = directMobileRaw ? parseProspectContact(directMobileRaw).mobile_phone || directMobileRaw : "";
  const legalRep = cleanProspectField(rawObj.legal_rep || rawObj["Người đại diện pháp luật"] || rawObj["Người đại diện"]);
  const linkedin = cleanProspectField(rawObj.linkedin || rawObj["LinkedIn"]);
  const competitor = cleanProspectField(rawObj.competitor || rawObj["Đối thủ đang dùng"]);
  const competitorExpiry = cleanProspectField(rawObj.competitor_expiry || rawObj["Hết hạn HĐ đối thủ"]);
  const bnewsHook = cleanProspectField(rawObj.bnews_hook || rawObj["Cớ tiếp cận Bnews"]);
  const notes = cleanProspectField(rawObj.notes || rawObj["Ghi chú & giả thuyết"] || rawObj["Ghi chú"]);
  const sheetStage = cleanProspectField(rawObj.sheet_stage || rawObj["Deal Stage"]);

  let status = rawObj.status || "NEW";
  if (!rawObj.status) {
    const stLower = sheetStage.toLowerCase();
    if (stLower.includes("contacted")) status = "CONTACTED";
    else if (stLower.includes("closed lost")) status = "DISCARDED";
    else status = "NEW";
  }

  const baseProspect = {
    id: rawObj.id || ("pr-" + (leadId ? leadId.toLowerCase().replace(/[^a-z0-9_-]/g, "") : (Date.now().toString(36) + "-" + (fallbackIdx || 0)))),
    lead_id: leadId,
    brand,
    legal_name: legalName,
    legal_rep: legalRep,
    tax_code: taxCode,
    address,
    industry,
    region,
    branches,
    website,
    signal: bnewsHook || signal,
    solution,
    score,
    contact_raw: contactRaw,
    mobile_phone: rawObj.mobile_phone || parsedDirectMobile || parsedContact.mobile_phone,
    email: rawObj.email || parsedContact.email,
    hotline: rawObj.hotline || parsedContact.hotline,
    linkedin,
    competitor,
    competitor_expiry: competitorExpiry,
    bnews_hook: bnewsHook,
    opener_raw: "",
    notes,
    status,
    contacted_at: rawObj.contacted_at || (status === "CONTACTED" ? todayIso : ""),
    created_at: cleanProspectField(rawObj.created_at || rawObj["Ngày quét"] || rawObj["Ngày cập nhật"]) || todayIso,
    sheet_stage: sheetStage,
    tax_status: rawObj.tax_status || "",
    tax_is_active: typeof rawObj.tax_is_active === "boolean" ? rawObj.tax_is_active : null
  };

  const legacyOpener = !rawObj.opener_raw || /^Hi anh\/chị,\s*lại là em Trí bên Payoo đây\s*:d/i.test(rawObj.opener_raw) || /verified\s*:|\(đề\s*xuất\)/i.test(rawObj.opener_raw);
  baseProspect.opener_raw = legacyOpener ? extractOpenerFromNotes(notes, baseProspect) : rawObj.opener_raw;
  return baseProspect;
}

function getDefaultProspectsSeed() {
  const offset = typeof getIsoDateOffset === "function"
    ? getIsoDateOffset
    : (d) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);

  const rawSamples = [
    {
      id: "pr-demo-01",
      lead_id: "ALW-2026-101",
      brand: "Bánh Mì PewPew",
      legal_name: "CÔNG TY TNHH THỰC PHẨM PEWPEW VIỆT NAM",
      tax_code: "109068341", // MST 9 số mất số 0 -> auto bù thành 0109068341
      address: "66 Út Tịch, Phường 4, Quận Tân Bình, TP. Hồ Chí Minh",
      industry: "F&B / Chuỗi ăn nhanh",
      region: "TP.HCM & Hà Nội",
      branches: "18 chi nhánh",
      website: "https://banhmipewpew.vn",
      signal: "Mở thêm 4 cửa hàng mới tại TP.HCM và chạy combo đặt trước trên App",
      solution: "SmartPOS quầy thu ngân + VietQR Động đối soát tự động",
      score: 88,
      contact_raw: "Zalo BD: 0908 412 567 | Email: partner@banhmipewpew.vn",
      notes: "Giả thuyết: Đang đối soát thủ công từng chi nhánh cuối ngày.\nCâu mở đầu: Hi anh/chị, lại là em Trí bên Payoo đây :d . Em thấy Bánh Mì PewPew mới mở thêm loạt chi nhánh ở HCM, bên em có bộ SmartPOS tích hợp VietQR Động giúp tự nhảy tiền & đối soát tự động theo từng cửa hàng, em gửi anh/chị xem qua thử nha!",
      status: "NEW",
      created_at: offset(-1),
      sheet_stage: "Research — chưa qualification"
    },
    {
      id: "pr-demo-02",
      lead_id: "ALW-2026-102",
      brand: "Phòng Khám Đa Khoa Hoàn Mỹ Sài Gòn",
      legal_name: "CÔNG TY CỔ PHẦN Y KHOA HOÀN MỸ SÀI GÒN",
      tax_code: "0312456789",
      address: "241 Nguyễn Văn Trỗi, Quận Phú Nhuận, TP. Hồ Chí Minh",
      industry: "Y tế / Phòng khám",
      region: "TP.HCM",
      branches: "9 cơ sở",
      website: "https://hoanmysaigon.vn",
      signal: "Đẩy mạnh đặt lịch khám online và thu viện phí không tiền mặt",
      solution: "Cổng thanh toán Online + Trả góp 0% thẻ tín dụng",
      score: 84,
      contact_raw: "Ms. Thảo (Vận hành): +84 913 778 234",
      notes: "Khách hàng trung lưu thanh toán hóa đơn lớn, phù hợp trả góp 0% qua 30+ ngân hàng liên kết Payoo.",
      status: "NEW",
      created_at: offset(-2),
      sheet_stage: ""
    },
    {
      id: "pr-demo-03",
      lead_id: "ALW-2026-103",
      brand: "Chuỗi Nhà Thuốc Minh Châu",
      legal_name: "CÔNG TY TNHH DƯỢC PHẨM MINH CHÂU",
      tax_code: "0315987654",
      address: "112 Hai Bà Trưng, Quận 1, TP. Hồ Chí Minh",
      industry: "Dược phẩm / Bán lẻ",
      region: "TP.HCM & Bình Dương",
      branches: "26 nhà thuốc",
      website: "https://nhathuocminhchau.vn",
      signal: "Chuyển đổi phần mềm ERP bán lẻ mới, cần tích hợp cổng thanh toán API",
      solution: "Payoo POS tích hợp ERP + Báo cáo đối soát T+1",
      score: 79,
      contact_raw: "Email hợp tác: bd@nhathuocminhchau.vn",
      notes: "Câu mở đầu: Hi anh/chị bên Nhà Thuốc Minh Châu, lại là em Trí bên Payoo đây :d . Em thấy bên mình đang mở rộng lên 26 nhà thuốc, Payoo có sẵn API kết nối thẳng ERP bán lẻ & đối soát T+1 gọn nhẹ. Em gửi profile giải pháp qua email để anh/chị tham khảo nhé!",
      status: "NEW",
      created_at: offset(-2),
      sheet_stage: "Research — chưa qualification"
    },
    {
      id: "pr-demo-04",
      lead_id: "ALW-2026-104",
      brand: "Siêu Thị Mẹ & Bé Con Cưng Express",
      legal_name: "CÔNG TY CỔ PHẦN CON CƯNG EXPRESS",
      tax_code: "0313450987",
      address: "66 Nguyễn Du, Quận 1, TP. Hồ Chí Minh",
      industry: "Bán lẻ Mẹ & Bé",
      region: "Toàn quốc",
      branches: "45 cửa hàng",
      website: "https://concung-express.vn",
      signal: "Ra mắt mô hình cửa hàng nhanh trong khu dân cư, cần tối ưu tốc độ quầy thu ngân",
      solution: "SmartPOS All-in-one + Thanh toán thẻ Tap-to-Pay",
      score: 86,
      contact_raw: "Tổng đài CSKH: 1900 6609",
      notes: "Chỉ mới tìm được tổng đài 1900, cần gọi xin nối máy phòng Phát triển đối tác / Tài chính.",
      status: "NEW",
      created_at: offset(-3),
      sheet_stage: "Research — chưa qualification"
    },
    {
      id: "pr-demo-05",
      lead_id: "ALW-2026-088",
      brand: "Hệ Thống Nha Khoa Kim Dental",
      legal_name: "CÔNG TY TNHH NHA KHOA KIM",
      tax_code: "0313956123",
      address: "31 Nguyễn Đình Chiểu, Quận 1, TP. Hồ Chí Minh",
      industry: "Nha khoa / Thẩm mỹ",
      region: "TP.HCM & Hà Nội",
      branches: "32 phòng khám",
      website: "https://nhakhoakim.com",
      signal: "Tăng mạnh gói niềng răng & implant trả góp 0% lãi suất",
      solution: "Trả góp 0% thẻ tín dụng + SmartPOS đa chi nhánh",
      score: 91,
      contact_raw: "Zalo BD: 0909 551 220 | ops@kimdental.vn",
      notes: "Đã gửi tin nhắn mở lời qua Zalo 4 ngày trước, khách đã xem chưa rep.",
      status: "CONTACTED",
      contacted_at: offset(-4),
      created_at: offset(-5),
      sheet_stage: "Contacted"
    },
    {
      id: "pr-demo-06",
      lead_id: "ALW-2026-072",
      brand: "Cheese Coffee & Bakery",
      legal_name: "CÔNG TY TNHH CHEESE COFFEE VIỆT NAM",
      tax_code: "0314228899",
      address: "190 Hồng Bàng, Quận 5, TP. Hồ Chí Minh",
      industry: "F&B / Chuỗi Cafe",
      region: "TP.HCM & Hà Nội",
      branches: "22 cửa hàng",
      website: "https://cheesecoffee.vn",
      signal: "Ra mắt thẻ thành viên điện tử & đẩy thanh toán QR tại quầy",
      solution: "VietQR Động + SmartPOS tích hợp POS bán hàng",
      score: 85,
      contact_raw: "Zalo: 0938 612 908",
      notes: "Đã gửi Zalo & email giới thiệu 8 ngày trước, cần chạm lại nhịp 7d+.",
      status: "CONTACTED",
      contacted_at: offset(-8),
      created_at: offset(-10),
      sheet_stage: "Contacted"
    }
  ];

  return rawSamples.map((item, idx) => buildNormalizedProspect(item, idx));
}

function isDemoProspectItem(p) {
  if (!p) return false;
  const id = String(p.id || "");
  const leadId = String(p.lead_id || "");
  return id.startsWith("pr-demo-") || /^ALW-2026-10[1-6]$/.test(leadId);
}

function ensurePipelineProspectsState() {
  if (typeof state === "undefined" || !state) return [];
  const isDemo = typeof isDemoUser === "function" && isDemoUser();
  if (!Array.isArray(state.prospects)) {
    state.prospects = [];
  }
  if (isDemo) {
    if (state.prospects.length === 0) {
      state.prospects = getDefaultProspectsSeed();
    }
  } else {
    const beforeLen = state.prospects.length;
    state.prospects = state.prospects.filter(p => !isDemoProspectItem(p));
    if (state.prospects.length !== beforeLen && typeof saveStateStorage === "function") {
      saveStateStorage();
    }
  }
  state.prospects.forEach(p => {
    if (p.tax_code) {
      const fixed = normalizeProspectTaxCode(p.tax_code);
      if (fixed) p.tax_code = fixed;
    }
    if (!p.opener_raw || /^Hi anh\/chị,\s*lại là em Trí bên Payoo đây\s*:d/i.test(p.opener_raw) || /verified\s*:|\(đề\s*xuất\)/i.test(p.opener_raw)) {
      p.opener_raw = extractOpenerFromNotes(p.notes, p);
    }
  });
  return state.prospects;
}

function readProspectDailyStats() {
  try {
    const raw = localStorage.getItem(PROSPECT_STATS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        return {
          target: [3, 5, 10].includes(Number(parsed.target)) ? Number(parsed.target) : 3,
          byDate: parsed.byDate && typeof parsed.byDate === "object" ? parsed.byDate : {}
        };
      }
    }
  } catch (_) {}
  return { target: 3, byDate: {} };
}

function writeProspectDailyStats(stats) {
  try {
    localStorage.setItem(PROSPECT_STATS_STORAGE_KEY, JSON.stringify(stats));
  } catch (_) {}
}

function setProspectDailyTarget(newTarget) {
  const safe = [3, 5, 10].includes(Number(newTarget)) ? Number(newTarget) : 3;
  const stats = readProspectDailyStats();
  stats.target = safe;
  writeProspectDailyStats(stats);
  _prospectContinuePastGoal = false;
  renderProspectsView();
}

function incrementDailyOutreachCount() {
  const todayIso = typeof getTodayIsoLocal === "function"
    ? getTodayIsoLocal()
    : new Date().toISOString().slice(0, 10);
  const stats = readProspectDailyStats();
  stats.byDate[todayIso] = (Number(stats.byDate[todayIso]) || 0) + 1;
  writeProspectDailyStats(stats);
  return stats;
}

function computeOutreachStreak(stats) {
  const byDate = (stats && stats.byDate) || {};
  const offset = typeof getIsoDateOffset === "function"
    ? getIsoDateOffset
    : (d) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);
  let streak = 0;
  let dayOffset = (Number(byDate[offset(0)]) || 0) > 0 ? 0 : -1;
  while (streak < 365) {
    const iso = offset(dayOffset);
    if ((Number(byDate[iso]) || 0) > 0) {
      streak++;
      dayOffset--;
    } else {
      break;
    }
  }
  return streak;
}

function getDaysSinceIso(isoDate) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return 0;
  const todayIso = typeof getTodayIsoLocal === "function"
    ? getTodayIsoLocal()
    : new Date().toISOString().slice(0, 10);
  const d1 = new Date(isoDate + "T00:00:00");
  const d2 = new Date(todayIso + "T00:00:00");
  if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime())) return 0;
  return Math.max(0, Math.floor((d2 - d1) / 86400000));
}

function syncProspectStageToSheet(prospect, sheetStage) {
  if (!prospect || typeof syncPipelineDealToSheet !== "function") return;
  if (typeof isDemoUser === "function" && isDemoUser()) return;
  const payloadDeal = {
    id: prospect.id,
    lead_id: prospect.lead_id || "",
    brand: prospect.brand || "",
    legal_name: prospect.legal_name || "",
    tax_code: prospect.tax_code || "",
    address: prospect.address || "",
    industry: prospect.industry || "",
    phone: prospect.mobile_phone || prospect.hotline || prospect.contact_raw || "",
    model: prospect.solution || "",
    stage: "STAGE_OPEN",
    paused: sheetStage === "Closed Lost",
    notes: prospect.notes ? [prospect.notes] : []
  };
  syncPipelineDealToSheet(payloadDeal, sheetStage);
}

function ingestExternalLeadsIntoProspects(leads) {
  if (!Array.isArray(leads) || leads.length === 0) return 0;
  const existing = ensurePipelineProspectsState();
  if (Array.isArray(state.prospects)) {
    state.prospects = state.prospects.filter(p => !isDemoProspectItem(p));
  }
  const targetList = state.prospects;
  const byKey = new Map();
  targetList.forEach(p => {
    if (p.lead_id) byKey.set("id:" + p.lead_id.toLowerCase(), p);
    if (p.brand) byKey.set("brand:" + p.brand.toLowerCase(), p);
  });

  let addedOrUpdated = 0;
  leads.forEach((row, idx) => {
    const stageStr = String(row["Deal Stage"] || "").trim().toLowerCase();
    const isActiveDeal = typeof isExternalLeadActiveForPipeline === "function"
      ? isExternalLeadActiveForPipeline(row)
      : false;
    const isContacted = stageStr.includes("contacted");
    const isResearchOrEmpty = !stageStr || stageStr.includes("research");

    if (!isContacted && !isResearchOrEmpty) return;
    if (isActiveDeal && !isContacted) return;

    const normalized = buildNormalizedProspect(row, idx);
    if (!normalized.brand) return;

    const prev = (normalized.lead_id && byKey.get("id:" + normalized.lead_id.toLowerCase()))
      || byKey.get("brand:" + normalized.brand.toLowerCase())
      || null;

    if (prev) {
      // Giữ trạng thái thao tác local (CONTACTED / PROMOTED / DISCARDED)
      if (!prev.tax_code && normalized.tax_code) prev.tax_code = normalized.tax_code;
      if (!prev.legal_name && normalized.legal_name) prev.legal_name = normalized.legal_name;
      if (!prev.address && normalized.address) prev.address = normalized.address;
      if (!prev.mobile_phone && normalized.mobile_phone) prev.mobile_phone = normalized.mobile_phone;
      if (!prev.email && normalized.email) prev.email = normalized.email;
      if (!prev.hotline && normalized.hotline) prev.hotline = normalized.hotline;
      if (normalized.score > 0) prev.score = normalized.score;
      if (normalized.signal) prev.signal = normalized.signal;
      if (normalized.solution) prev.solution = normalized.solution;
      if (normalized.sheet_stage) prev.sheet_stage = normalized.sheet_stage;
      if (prev.status === "NEW" && normalized.status === "CONTACTED") {
        prev.status = "CONTACTED";
        prev.contacted_at = normalized.contacted_at;
      }
      addedOrUpdated++;
    } else {
      targetList.push(normalized);
      if (normalized.lead_id) byKey.set("id:" + normalized.lead_id.toLowerCase(), normalized);
      byKey.set("brand:" + normalized.brand.toLowerCase(), normalized);
      addedOrUpdated++;
    }
  });

  if (addedOrUpdated > 0 && typeof saveStateStorage === "function") {
    saveStateStorage();
  }
  updatePipelineSubTabBadges();
  if (_pipelineSubTab === "PROSPECTS") renderProspectsView();
  if (_pipelineSubTab === "CONTACTED") renderContactedProspectsView();
  return addedOrUpdated;
}

function updatePipelineSubTabBadges() {
  const list = ensurePipelineProspectsState();
  const readyCount = list.filter(p => p.status === "NEW").length;
  const contactedCount = list.filter(p => p.status === "CONTACTED").length;

  const badgeP = document.getElementById("pl-subtab-badge-PROSPECTS");
  if (badgeP) badgeP.textContent = String(readyCount);

  const badgeC = document.getElementById("pl-subtab-badge-CONTACTED");
  if (badgeC) badgeC.textContent = String(contactedCount);
}

function switchPipelineSubTab(tabId) {
  const valid = ["KANBAN", "PROSPECTS", "CONTACTED"];
  _pipelineSubTab = valid.includes(tabId) ? tabId : "KANBAN";

  valid.forEach(id => {
    const btn = document.getElementById(`pl-subtab-${id}`);
    if (!btn) return;
    const active = id === _pipelineSubTab;
    btn.setAttribute("aria-selected", active ? "true" : "false");
    btn.className = active
      ? "h-8 inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-bold bg-white text-teal-700 shadow-sm transition whitespace-nowrap"
      : "h-8 inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-bold text-slate-600 hover:text-slate-900 transition whitespace-nowrap";
  });

  const kanbanSec = document.getElementById("pipeline-kanban-section");
  const prospectsSec = document.getElementById("pipeline-prospects-view");
  const contactedSec = document.getElementById("pipeline-contacted-view");

  if (kanbanSec) kanbanSec.classList.toggle("hidden", _pipelineSubTab !== "KANBAN");
  if (prospectsSec) prospectsSec.classList.toggle("hidden", _pipelineSubTab !== "PROSPECTS");
  if (contactedSec) contactedSec.classList.toggle("hidden", _pipelineSubTab !== "CONTACTED");

  updatePipelineSubTabBadges();

  if (_pipelineSubTab === "PROSPECTS") {
    renderProspectsView();
  } else if (_pipelineSubTab === "CONTACTED") {
    renderContactedProspectsView();
  } else if (typeof renderPipelineView === "function") {
    renderPipelineView();
  }
}

function setProspectFilter(mode) {
  _prospectFilter = mode;
  _prospectPinnedId = "";
  renderProspectsView();
}

function setProspectViewMode(mode) {
  _prospectViewMode = mode === "LIST" ? "LIST" : "CARD";
  renderProspectsView();
}

function continueHuntingPastGoal() {
  _prospectContinuePastGoal = true;
  renderProspectsView();
}

function getFilteredSortedNewProspects() {
  const list = ensurePipelineProspectsState().filter(p => p.status === "NEW");
  const filtered = list.filter(p => {
    if (_prospectFilter === "ZALO") return Boolean(p.mobile_phone);
    if (_prospectFilter === "EMAIL") return Boolean(p.email);
    return true;
  });

  filtered.sort((a, b) => {
    if (_prospectPinnedId) {
      if (a.id === _prospectPinnedId) return -1;
      if (b.id === _prospectPinnedId) return 1;
    }
    const defA = _prospectDeferredIds.indexOf(a.id);
    const defB = _prospectDeferredIds.indexOf(b.id);
    if (defA !== -1 && defB === -1) return 1;
    if (defA === -1 && defB !== -1) return -1;
    if (defA !== -1 && defB !== -1) return defA - defB;
    return computeProspectPriority(b) - computeProspectPriority(a);
  });

  return filtered;
}

function renderProspectsView() {
  const wrap = document.getElementById("pipeline-prospects-view");
  if (!wrap) return;
  updatePipelineSubTabBadges();

  const stats = readProspectDailyStats();
  const todayIso = typeof getTodayIsoLocal === "function"
    ? getTodayIsoLocal()
    : new Date().toISOString().slice(0, 10);
  const todayCount = Number(stats.byDate[todayIso]) || 0;
  const target = stats.target || 3;
  const pct = Math.min(100, Math.round((todayCount / target) * 100));
  const streak = computeOutreachStreak(stats);

  const allNew = ensurePipelineProspectsState().filter(p => p.status === "NEW");
  const zaloCount = allNew.filter(p => p.mobile_phone).length;
  const emailCount = allNew.filter(p => p.email).length;
  const queue = getFilteredSortedNewProspects();

  const goalButtonsHtml = [3, 5, 10].map(n => {
    const active = target === n;
    return `<button type="button" onclick="setProspectDailyTarget(${n})" class="h-7 px-2.5 rounded-lg text-[11px] font-bold transition ${active ? "bg-teal-600 text-white" : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"}">${n}</button>`;
  }).join("");

  const filterBtn = (key, label, count) => {
    const active = _prospectFilter === key;
    return `<button type="button" onclick="setProspectFilter('${key}')" class="h-8 inline-flex items-center gap-1 px-3 rounded-full text-xs font-bold transition ${active ? "bg-teal-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}">${label} <span class="opacity-80">(${count})</span></button>`;
  };

  let bodyHtml = "";
  if (todayCount >= target && !_prospectContinuePastGoal && queue.length > 0) {
    bodyHtml = `
      <div class="p-6 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-3 max-w-2xl mx-auto">
        <div class="inline-flex items-center justify-center w-11 h-11 rounded-full bg-emerald-100 text-emerald-700 mx-auto">
          <i data-lucide="trophy" class="w-5 h-5"></i>
        </div>
        <div>
          <h3 class="text-base font-black text-slate-900">Đã hoàn thành chỉ tiêu săn khách hôm nay!</h3>
          <p class="text-xs text-slate-600 mt-1">Bạn đã chạm <strong>${todayCount}/${target}</strong> khách hàng tiềm năng hôm nay${streak > 0 ? ` • Giữ nhịp <strong>${streak} ngày</strong> liên tiếp` : ""}. Còn <strong>${queue.length}</strong> lead trong kho sẵn sàng.</p>
        </div>
        <div class="flex items-center justify-center gap-2 pt-1">
          <button type="button" onclick="continueHuntingPastGoal()" class="h-9 inline-flex items-center gap-1.5 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition shadow-sm">
            <i data-lucide="zap" class="w-3.5 h-3.5"></i>
            <span>Săn thêm</span>
          </button>
          <button type="button" onclick="switchPipelineSubTab('CONTACTED')" class="h-9 inline-flex items-center gap-1.5 px-4 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-bold transition">
            <span>Xem danh sách Chờ phản hồi</span>
          </button>
        </div>
      </div>
    `;
  } else if (queue.length === 0) {
    bodyHtml = `
      <div class="p-8 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center space-y-2 max-w-2xl mx-auto">
        <p class="text-sm font-bold text-slate-700">Không còn Lead phù hợp trong bộ lọc này</p>
        <p class="text-xs text-slate-500">Bấm "Đồng bộ Sheet" để kéo thêm lead mới từ Google Sheet AI Leads Weekly hoặc chuyển sang bộ lọc "Tất cả".</p>
      </div>
    `;
  } else if (_prospectViewMode === "LIST") {
    bodyHtml = `
      <div class="space-y-2">
        ${queue.map((p, idx) => {
          const contactBadges = [
            p.mobile_phone ? `<span class="px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 text-[10px] font-bold">Zalo: ${escapeProspectHtml(p.mobile_phone)}</span>` : "",
            p.email ? `<span class="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-bold">${escapeProspectHtml(p.email)}</span>` : "",
            (!p.mobile_phone && !p.email && p.hotline) ? `<span class="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[10px] font-bold">Tổng đài: ${escapeProspectHtml(p.hotline)}</span>` : ""
          ].filter(Boolean).join("");

          return `
            <div class="p-3.5 rounded-xl bg-white border border-slate-200 hover:border-teal-400 transition flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div class="min-w-0 space-y-1">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="text-[11px] font-bold text-slate-400">#${idx + 1}</span>
                  <button type="button" onclick="focusProspectCard('${p.id}')" class="text-sm font-bold text-slate-900 hover:text-teal-700 text-left truncate">${escapeProspectHtml(p.brand)}</button>
                  <span class="px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 text-[10px] font-extrabold">${p.score}/100</span>
                  ${p.industry ? `<span class="text-[11px] text-slate-500">• ${escapeProspectHtml(p.industry)}</span>` : ""}
                  ${p.region ? `<span class="text-[11px] text-slate-500">• ${escapeProspectHtml(p.region)}</span>` : ""}
                </div>
                <div class="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                  ${p.tax_code ? `<span class="font-mono font-semibold text-slate-700">MST: ${escapeProspectHtml(p.tax_code)}</span>` : ""}
                  ${contactBadges}
                </div>
              </div>
              <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                <button type="button" onclick="focusProspectCard('${p.id}')" class="h-9 inline-flex items-center gap-1.5 px-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition">
                  <span>Mở thẻ 1 chạm</span>
                </button>
                <button type="button" onclick="discardProspect('${p.id}')" class="h-9 inline-flex items-center px-3 rounded-xl bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold transition">Loại</button>
              </div>
            </div>
          `;
        }).join("")}
      </div>
    `;
  } else {
    const p = queue[0];
    const taxBadgeHtml = p.tax_status
      ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${p.tax_is_active === false ? "bg-rose-100 text-rose-800" : "bg-emerald-100 text-emerald-800"}"><span class="w-1.5 h-1.5 rounded-full ${p.tax_is_active === false ? "bg-rose-500" : "bg-emerald-500"}"></span>${escapeProspectHtml(p.tax_status)}</span>`
      : "";

    const websiteUrl = p.website ? (/^https?:\/\//i.test(p.website) ? p.website : `https://${p.website}`) : "";

    bodyHtml = `
      <div class="max-w-3xl mx-auto bg-white rounded-2xl border border-slate-200 shadow-sm p-4 md:p-5 space-y-4">
        <!-- Card Header -->
        <div class="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-slate-100">
          <div class="min-w-0 space-y-1">
            <div class="flex flex-wrap items-center gap-2">
              <h3 class="text-base md:text-lg font-black text-slate-900 leading-snug">${escapeProspectHtml(p.brand)}</h3>
              <span class="px-2.5 py-0.5 rounded-full bg-teal-100 text-teal-800 text-xs font-extrabold">${p.score}/100</span>
              ${taxBadgeHtml}
            </div>
            <div class="flex flex-wrap items-center gap-2 text-xs text-slate-600">
              ${p.industry ? `<span class="font-semibold text-slate-700">${escapeProspectHtml(p.industry)}</span>` : ""}
              ${p.region ? `<span>• ${escapeProspectHtml(p.region)}</span>` : ""}
              ${p.branches ? `<span>• ${escapeProspectHtml(p.branches)}</span>` : ""}
            </div>
          </div>
          <span class="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-bold shrink-0">Thẻ 1 / ${queue.length}</span>
        </div>

        <!-- Legal + MST + Website Row -->
        <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-2 min-w-0 text-slate-700">
              ${p.legal_name ? `<span class="font-bold text-slate-800">${escapeProspectHtml(p.legal_name)}</span>` : `<span class="text-slate-500">Chưa có tên pháp nhân</span>`}
              ${p.tax_code ? `<span>• MST: <strong class="font-mono text-slate-900">${escapeProspectHtml(p.tax_code)}</strong></span>` : ""}
              ${websiteUrl ? `<span>• <a href="${escapeProspectHtml(websiteUrl)}" target="_blank" rel="noopener noreferrer" class="text-teal-700 font-semibold hover:underline">${escapeProspectHtml(p.website.replace(/^https?:\/\//i, ""))}</a></span>` : ""}
            </div>
            ${p.tax_code ? `
              <button type="button" id="btn-prospect-tax-${p.id}" onclick="lookupProspectTaxCode('${p.id}')" class="h-8 inline-flex items-center gap-1 px-2.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-300 text-[11px] font-bold transition shrink-0 whitespace-nowrap">
                <i data-lucide="search" class="w-3 h-3"></i>
                <span>Tra MST</span>
              </button>
            ` : ""}
          </div>
          ${p.address ? `<div class="text-[11px] text-slate-500 truncate" title="${escapeProspectHtml(p.address)}">📍 ${escapeProspectHtml(p.address)}</div>` : ""}
          <div class="flex flex-wrap items-center gap-1.5 pt-0.5">
            ${p.mobile_phone ? `<span class="px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 text-[11px] font-bold">Zalo / SĐT: ${escapeProspectHtml(p.mobile_phone)}</span>` : ""}
            ${p.email ? `<span class="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[11px] font-bold">Email: ${escapeProspectHtml(p.email)}</span>` : ""}
            ${(!p.mobile_phone && !p.email && p.hotline) ? `<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">Chỉ có Tổng đài: ${escapeProspectHtml(p.hotline)}</span>` : ""}
            ${(!p.mobile_phone && !p.email && !p.hotline && p.contact_raw) ? `<span class="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[11px] font-semibold">${escapeProspectHtml(p.contact_raw)}</span>` : ""}
          </div>
        </div>

        <!-- Compact Signal & Solution -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          <div class="p-3 rounded-xl bg-amber-50 border border-amber-200">
            <div class="text-[10px] font-extrabold uppercase tracking-wide text-amber-800 mb-0.5">Tín hiệu mua hàng</div>
            <div class="text-slate-800 leading-relaxed">${escapeProspectHtml(p.signal || "Đang mở rộng quy mô vận hành")}</div>
          </div>
          <div class="p-3 rounded-xl bg-teal-50 border border-teal-200">
            <div class="text-[10px] font-extrabold uppercase tracking-wide text-teal-800 mb-0.5">Giải pháp Payoo gợi ý</div>
            <div class="text-slate-800 leading-relaxed">${escapeProspectHtml(p.solution || "SmartPOS + VietQR Động đối soát tự động")}</div>
          </div>
        </div>

        <!-- Opener Message Textarea -->
        <div class="space-y-1.5">
          <label for="prospect-opener-textarea" class="block text-xs font-bold text-slate-700">Tin nhắn mở lời (chỉnh nhanh trước khi gửi)</label>
          <textarea id="prospect-opener-textarea" rows="3" class="w-full p-3 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-800 leading-relaxed outline-none focus:border-teal-500 focus:bg-white transition">${escapeProspectHtml(p.opener_raw)}</textarea>
        </div>

        <!-- 1-Tap Action Row (strictly aligned h-9 inline-flex items-center) -->
        <div class="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
          ${p.mobile_phone ? `
            <button type="button" onclick="outreachProspectViaZalo('${p.id}')" class="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition shadow-sm whitespace-nowrap">
              <i data-lucide="send" class="w-3.5 h-3.5"></i>
              <span>Copy &amp; Mở Zalo</span>
            </button>
          ` : ""}
          ${p.email ? `
            <button type="button" onclick="outreachProspectViaEmail('${p.id}')" class="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold transition whitespace-nowrap">
              <i data-lucide="mail" class="w-3.5 h-3.5"></i>
              <span>Copy &amp; Mở Email</span>
            </button>
          ` : ""}
          <button type="button" onclick="markProspectContactedManual('${p.id}')" class="h-9 inline-flex items-center gap-1.5 px-3 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-bold transition whitespace-nowrap">
            <i data-lucide="check" class="w-3.5 h-3.5 text-teal-600"></i>
            <span>Đã nhắn</span>
          </button>
          <button type="button" onclick="discardProspect('${p.id}')" class="h-9 inline-flex items-center gap-1.5 px-3 rounded-xl bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold transition whitespace-nowrap">
            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
            <span>Loại / Rác</span>
          </button>
          <button type="button" onclick="deferProspect('${p.id}')" class="h-9 inline-flex items-center gap-1 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition ml-auto whitespace-nowrap">
            <span>Để sau →</span>
          </button>
        </div>
      </div>
    `;
  }

  wrap.innerHTML = `
    <!-- Daily Goal & Motivation Bar -->
    <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
      <div class="flex flex-wrap items-center gap-3 flex-1 min-w-0">
        <div class="text-xs font-bold text-slate-800 whitespace-nowrap">
          Mục tiêu hôm nay: <span class="text-teal-700 font-black">${todayCount} / ${target}</span>
        </div>
        <div class="w-full sm:w-56 h-2 bg-slate-200 rounded-full overflow-hidden">
          <div class="h-full bg-teal-600 rounded-full transition-all" style="width: ${pct}%"></div>
        </div>
        <span class="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold whitespace-nowrap">Giữ nhịp: ${streak} ngày</span>
      </div>
      <div class="flex flex-wrap items-center gap-1.5 text-xs shrink-0">
        <span class="text-[11px] font-semibold text-slate-500 mr-1">Chỉ tiêu:</span>
        ${goalButtonsHtml}
      </div>
    </div>

    <!-- Filter & View Mode Bar -->
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex flex-wrap items-center gap-1.5">
        ${filterBtn("ALL", "Tất cả", allNew.length)}
        ${filterBtn("ZALO", "Có Zalo", zaloCount)}
        ${filterBtn("EMAIL", "Có Email", emailCount)}
      </div>
      <div class="bg-slate-100 p-1 rounded-xl border border-slate-200 inline-flex items-center gap-1">
        <button type="button" onclick="setProspectViewMode('CARD')" class="h-7 px-2.5 rounded-lg text-[11px] font-bold transition ${_prospectViewMode === "CARD" ? "bg-white text-teal-700 shadow-sm" : "text-slate-600 hover:text-slate-900"}">Thẻ 1 chạm</button>
        <button type="button" onclick="setProspectViewMode('LIST')" class="h-7 px-2.5 rounded-lg text-[11px] font-bold transition ${_prospectViewMode === "LIST" ? "bg-white text-teal-700 shadow-sm" : "text-slate-600 hover:text-slate-900"}">Xem danh sách</button>
      </div>
    </div>

    ${bodyHtml}
  `;

  if (typeof lucide !== "undefined") lucide.createIcons();
}

function focusProspectCard(prospectId) {
  _prospectPinnedId = prospectId;
  _prospectViewMode = "CARD";
  _prospectContinuePastGoal = true;
  renderProspectsView();
}

function getCurrentOpenerText(prospect) {
  const ta = document.getElementById("prospect-opener-textarea");
  const text = ta && ta.value.trim() ? ta.value.trim() : (prospect.opener_raw || extractOpenerFromNotes(prospect.notes, prospect));
  prospect.opener_raw = text;
  return text;
}

function copyTextSilentlyOrToast(text, toastMsg) {
  if (!text) return;
  const done = () => {
    if (toastMsg && typeof showToast === "function") showToast(toastMsg);
  };
  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    navigator.clipboard.writeText(text).then(done).catch(() => {});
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
  done();
}

function completeProspectOutreach(prospect, toastMsg) {
  const todayIso = typeof getTodayIsoLocal === "function"
    ? getTodayIsoLocal()
    : new Date().toISOString().slice(0, 10);
  prospect.status = "CONTACTED";
  prospect.contacted_at = todayIso;
  prospect.sheet_stage = "Contacted";
  _prospectPinnedId = "";
  incrementDailyOutreachCount();
  if (typeof saveStateStorage === "function") saveStateStorage();
  syncProspectStageToSheet(prospect, "Contacted");
  renderProspectsView();
  if (toastMsg && typeof showToast === "function") showToast(toastMsg);
}

function outreachProspectViaZalo(prospectId) {
  const list = ensurePipelineProspectsState();
  const p = list.find(x => x.id === prospectId);
  if (!p || !p.mobile_phone) return;
  const msg = getCurrentOpenerText(p);
  copyTextSilentlyOrToast(msg, "");
  window.open(`https://zalo.me/${encodeURIComponent(p.mobile_phone)}`, "_blank", "noopener,noreferrer");
  completeProspectOutreach(p, `Đã copy tin nhắn & mở Zalo cho "${p.brand}" (+1 mục tiêu ngày)`);
}

function outreachProspectViaEmail(prospectId) {
  const list = ensurePipelineProspectsState();
  const p = list.find(x => x.id === prospectId);
  if (!p || !p.email) return;
  const msg = getCurrentOpenerText(p);
  copyTextSilentlyOrToast(msg, "");
  const subject = `[Payoo] Trao đổi giải pháp thanh toán cùng ${p.brand}`;
  window.open(`mailto:${encodeURIComponent(p.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
  completeProspectOutreach(p, `Đã copy tin nhắn & mở Email cho "${p.brand}" (+1 mục tiêu ngày)`);
}

function markProspectContactedManual(prospectId) {
  const list = ensurePipelineProspectsState();
  const p = list.find(x => x.id === prospectId);
  if (!p) return;
  getCurrentOpenerText(p);
  completeProspectOutreach(p, `Đã chuyển "${p.brand}" sang Chờ phản hồi (+1 mục tiêu ngày)`);
}

function discardProspect(prospectId) {
  const list = ensurePipelineProspectsState();
  const p = list.find(x => x.id === prospectId);
  if (!p) return;
  p.status = "DISCARDED";
  p.sheet_stage = "Closed Lost";
  if (_prospectPinnedId === prospectId) _prospectPinnedId = "";
  if (typeof saveStateStorage === "function") saveStateStorage();
  syncProspectStageToSheet(p, "Closed Lost");
  if (_pipelineSubTab === "CONTACTED") {
    renderContactedProspectsView();
  } else {
    renderProspectsView();
  }
  if (typeof showToast === "function") showToast(`Đã loại "${p.brand}" khỏi danh sách săn khách.`);
}

function deferProspect(prospectId) {
  _prospectDeferredIds = _prospectDeferredIds.filter(id => id !== prospectId);
  _prospectDeferredIds.push(prospectId);
  if (_prospectPinnedId === prospectId) _prospectPinnedId = "";
  renderProspectsView();
  if (typeof showToast === "function") showToast("Đã đẩy lead xuống cuối hàng đợi.");
}

async function lookupProspectTaxCode(prospectId) {
  const list = ensurePipelineProspectsState();
  const p = list.find(x => x.id === prospectId);
  if (!p || !p.tax_code) return;
  if (typeof lookupBusinessByTaxCode !== "function") {
    if (typeof showToast === "function") showToast("Tính năng Tra MST chưa sẵn sàng.", true);
    return;
  }

  const btn = document.getElementById(`btn-prospect-tax-${prospectId}`);
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Đang tra...";
  }

  try {
    const res = await lookupBusinessByTaxCode(p.tax_code);
    if (res) {
      if (res.tax_code) p.tax_code = res.tax_code;
      if (res.legal_name) p.legal_name = res.legal_name;
      if (res.address) p.address = res.address;
      p.tax_status = res.status || "Đang hoạt động";
      p.tax_is_active = typeof res.isActive === "boolean" ? res.isActive : true;
      if (typeof saveStateStorage === "function") saveStateStorage();
      renderProspectsView();
      if (typeof showToast === "function") {
        showToast(`✓ Đã cập nhật pháp nhân MST ${p.tax_code}: ${p.tax_status}`);
      }
    }
  } catch (err) {
    if (typeof showToast === "function") {
      showToast(err && err.message ? err.message : "Không tra cứu được MST.", true);
    }
    if (btn) {
      btn.disabled = false;
      btn.textContent = "Tra MST";
    }
  }
}

function renderContactedProspectsView() {
  const wrap = document.getElementById("pipeline-contacted-view");
  if (!wrap) return;
  updatePipelineSubTabBadges();

  const contacted = ensurePipelineProspectsState()
    .filter(p => p.status === "CONTACTED")
    .sort((a, b) => getDaysSinceIso(b.contacted_at) - getDaysSinceIso(a.contacted_at));

  if (contacted.length === 0) {
    wrap.innerHTML = `
      <div class="p-8 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center space-y-2 max-w-2xl mx-auto">
        <p class="text-sm font-bold text-slate-700">Chưa có Lead nào đang chờ phản hồi</p>
        <p class="text-xs text-slate-500">Khi bạn gửi Zalo / Email ở ngăn "Kho Lead (Săn mỗi sáng)", khách sẽ tự động nằm ở đây để nhắc nhịp Chạm 2 (3d+) và Chạm 3 (7d+).</p>
      </div>
    `;
    return;
  }

  wrap.innerHTML = `
    <div class="space-y-2.5">
      ${contacted.map(p => {
        const days = getDaysSinceIso(p.contacted_at);
        const daysLabel = days === 0 ? "Đã nhắn hôm nay" : `Đã nhắn ${days} ngày`;
        let touchBadge = `<span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">Mới nhắn</span>`;
        if (days >= 7) {
          touchBadge = `<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-extrabold">Chạm 3 (7d+)</span>`;
        } else if (days >= 3) {
          touchBadge = `<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-extrabold">Chạm 2 (3d+)</span>`;
        }

        const contactText = [p.mobile_phone, p.email, (!p.mobile_phone && !p.email ? p.hotline : "")].filter(Boolean).join(" • ");

        return `
          <div class="p-4 rounded-xl bg-white border border-slate-200 hover:border-teal-400 transition flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div class="min-w-0 space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <h4 class="text-sm font-bold text-slate-900">${escapeProspectHtml(p.brand)}</h4>
                ${touchBadge}
                <span class="text-[11px] font-semibold text-slate-500">${daysLabel}</span>
              </div>
              <div class="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                ${p.legal_name ? `<span class="truncate max-w-md">${escapeProspectHtml(p.legal_name)}</span>` : ""}
                ${p.tax_code ? `<span class="font-mono text-[11px] text-slate-500">MST: ${escapeProspectHtml(p.tax_code)}</span>` : ""}
                ${contactText ? `<span class="text-teal-700 font-semibold">${escapeProspectHtml(contactText)}</span>` : ""}
              </div>
              ${p.solution ? `<div class="text-[11px] text-slate-500 truncate">Giải pháp: ${escapeProspectHtml(p.solution)}</div>` : ""}
            </div>
            <div class="flex flex-wrap items-center gap-2 shrink-0">
              <button type="button" onclick="copyProspectFollowup('${p.id}')" class="h-9 inline-flex items-center gap-1.5 px-3 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-bold transition whitespace-nowrap">
                <i data-lucide="copy" class="w-3.5 h-3.5 text-teal-600"></i>
                <span>Copy mẫu nhắc</span>
              </button>
              <button type="button" onclick="promoteProspectToPipeline('${p.id}')" class="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition shadow-sm whitespace-nowrap">
                <i data-lucide="arrow-right-circle" class="w-3.5 h-3.5"></i>
                <span>Khách đã rep → Đẩy vào Phễu</span>
              </button>
              <button type="button" onclick="discardProspect('${p.id}')" class="h-9 inline-flex items-center px-3 rounded-xl bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold transition whitespace-nowrap">
                <span>Loại</span>
              </button>
            </div>
          </div>
        `;
      }).join("")}
    </div>
  `;

  if (typeof lucide !== "undefined") lucide.createIcons();
}

function copyProspectFollowup(prospectId) {
  const list = ensurePipelineProspectsState();
  const p = list.find(x => x.id === prospectId);
  if (!p) return;
  const days = getDaysSinceIso(p.contacted_at);
  const mode = days >= 7 ? "COLD_7" : "WARM_3";
  const text = typeof buildDealFollowupTemplate === "function"
    ? buildDealFollowupTemplate({ brand: p.brand, contact_name: "" }, mode)
    : `Hi anh/chị, lại là em Trí đây :d . Bên ${p.brand} đã kịp xem qua thông tin hôm trước chưa ạ?`;
  if (typeof copyDealFollowupText === "function") {
    copyDealFollowupText(text, p.brand);
  } else {
    copyTextSilentlyOrToast(text, `Đã chép mẫu tin nhắn nhắc cho "${p.brand}"!`);
  }
}

function promoteProspectToPipeline(prospectId) {
  const list = ensurePipelineProspectsState();
  const p = list.find(x => x.id === prospectId);
  if (!p) return;

  const deals = typeof ensurePipelineDealsState === "function" ? ensurePipelineDealsState() : [];
  const todayIso = typeof getTodayIsoLocal === "function"
    ? getTodayIsoLocal()
    : new Date().toISOString().slice(0, 10);

  const now = new Date();
  const stamp = `${String(now.getDate()).padStart(2, "0")}/${String(now.getMonth() + 1).padStart(2, "0")}`;
  const noteParts = [];
  if (p.signal) noteParts.push(`Tín hiệu: ${p.signal}`);
  if (p.notes) noteParts.push(p.notes);

  const newDeal = {
    id: "deal-" + Date.now().toString().slice(-5),
    lead_id: p.lead_id || "",
    brand: p.brand,
    legal_name: p.legal_name || "",
    tax_code: normalizeProspectTaxCode(p.tax_code) || p.tax_code || "",
    address: p.address || "",
    industry: p.industry || "",
    contact_name: "",
    phone: p.mobile_phone || p.hotline || p.contact_raw || "",
    model: p.solution || "",
    expected_gmv: p.branches || "",
    stage: "STAGE_OPEN",
    sheet_stage: "Connected",
    next_action: "Trao đổi nhu cầu & hẹn demo giải pháp",
    followup_date: todayIso,
    created_at: todayIso,
    last_activity_at: todayIso,
    notes: noteParts.length > 0 ? [`[${stamp}] Khách đã phản hồi từ Kho Lead. ${noteParts.join(" | ")}`] : [`[${stamp}] Khách đã phản hồi từ Kho Lead.`],
    paused: false,
    handed_over_ob_id: ""
  };

  deals.unshift(newDeal);
  p.status = "PROMOTED";
  p.sheet_stage = "Connected";

  if (typeof saveStateStorage === "function") saveStateStorage();
  if (typeof syncPipelineDealToSheet === "function") {
    syncPipelineDealToSheet(newDeal, "Connected");
  }
  updatePipelineSubTabBadges();
  switchPipelineSubTab("KANBAN");
  if (typeof showToast === "function") {
    showToast(`✓ Đã đẩy "${p.brand}" vào cột 1 Phễu chốt đơn!`);
  }
}
