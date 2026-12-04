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

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end text-xs">
        <div class="min-w-0">
          <label for="zalo-brand-input" class="block font-bold text-slate-700 mb-1">Tên Thương Hiệu</label>
          <input type="text" id="zalo-brand-input" oninput="refreshZaloOutreachDrafts()" class="w-full min-w-0 p-2.5 bg-slate-50 border border-slate-300 rounded-xl outline-none focus:border-teal-500 font-semibold">
        </div>
        <div class="min-w-0">
          <label for="zalo-phone-input" class="block font-bold text-slate-700 mb-1">Số Zalo / SĐT</label>
          <input type="text" id="zalo-phone-input" placeholder="0909..." class="w-full min-w-0 p-2.5 bg-slate-50 border border-slate-300 rounded-xl outline-none focus:border-teal-500 font-semibold">
        </div>
        <div class="min-w-0">
          <label for="zalo-industry-select" class="block font-bold text-slate-700 mb-1">Nhóm Ngành</label>
          <select id="zalo-industry-select" onchange="refreshZaloOutreachDrafts()" class="w-full min-w-0 p-2.5 bg-slate-50 border border-slate-300 rounded-xl outline-none font-semibold">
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
