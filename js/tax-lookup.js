// ============================================================================
// SHARED VIETQR / GDT TAX CODE (MST) LOOKUP MODULE
// ============================================================================
(function () {
  const MST_CACHE_KEY = "bportal_mst_cache_v1";
  const MST_TIMEOUT_MS = 8000;
  const _mstMemCache = Object.create(null);

  function escapeTaxHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function readSessionCache() {
    try {
      const raw = sessionStorage.getItem(MST_CACHE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function writeSessionCache(key, value) {
    try {
      const map = readSessionCache();
      map[key] = value;
      sessionStorage.setItem(MST_CACHE_KEY, JSON.stringify(map));
    } catch (_) {
      // Ignore quota / private mode errors
    }
  }

  function normalizeTaxCode(raw) {
    const cleaned = String(raw || "")
      .trim()
      .replace(/[–—]/g, "-")
      .replace(/\s+/g, "");
    if (!cleaned) return "";
    if (/^\d{10}$/.test(cleaned)) return cleaned;
    if (/^\d{10}-\d{3}$/.test(cleaned)) return cleaned;
    if (/^\d{13}$/.test(cleaned)) return cleaned.slice(0, 10) + "-" + cleaned.slice(10);
    return "";
  }

  function isTaxCodeLikeInput(raw) {
    const stripped = String(raw || "")
      .trim()
      .replace(/^(tra\s*cứu\s*mst|tra\s*mst|mst)\s*[:\-]?\s*/i, "");
    return normalizeTaxCode(stripped);
  }

  function classifyTaxStatus(statusStr) {
    const st = String(statusStr || "").trim().toLowerCase();
    if (!st) return true;
    if (/(ngừng|chấm dứt|đóng|tạm nghỉ|giải thể|thu hồi)/.test(st)) return false;
    if (st.includes("đang hoạt động")) return true;
    return true;
  }

  async function lookupBusinessByTaxCode(rawMst) {
    const cleanMst = normalizeTaxCode(rawMst);
    if (!cleanMst) {
      throw new Error("MST không hợp lệ (cần 10 chữ số hoặc định dạng 10 số - 3 số).");
    }

    if (_mstMemCache[cleanMst]) {
      return _mstMemCache[cleanMst];
    }
    const sess = readSessionCache();
    if (sess[cleanMst] && sess[cleanMst].tax_code) {
      _mstMemCache[cleanMst] = sess[cleanMst];
      return sess[cleanMst];
    }

    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), MST_TIMEOUT_MS) : null;

    let res;
    try {
      res = await fetch(`https://api.vietqr.io/v2/business/${encodeURIComponent(cleanMst)}`, {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: controller ? controller.signal : undefined
      });
    } catch (err) {
      if (timer) clearTimeout(timer);
      if (err && err.name === "AbortError") {
        throw new Error("Quá thời gian tra cứu (8 giây). Vui lòng thử lại.");
      }
      throw new Error("Không thể kết nối máy chủ tra cứu MST. Vui lòng kiểm tra kết nối mạng.");
    }
    if (timer) clearTimeout(timer);

    if (res.status === 429) {
      throw new Error("Tra cứu hơi nhanh (giới hạn tốc độ API). Vui lòng thử lại sau vài giây.");
    }

    let json = null;
    try {
      json = await res.json();
    } catch (_) {
      throw new Error("Phản hồi từ máy chủ tra cứu MST không hợp lệ. Vui lòng thử lại.");
    }

    if (!res.ok) {
      const desc = String(json?.desc || "").toLowerCase();
      if (desc.includes("rate") || desc.includes("limit") || desc.includes("too many")) {
        throw new Error("Tra cứu hơi nhanh (giới hạn tốc độ API). Vui lòng thử lại sau vài giây.");
      }
      throw new Error(`Không tìm thấy doanh nghiệp với MST ${cleanMst}.`);
    }

    if (!json || json.code !== "00" || !json.data) {
      const desc = String(json?.desc || "").toLowerCase();
      if (desc.includes("rate") || desc.includes("limit") || desc.includes("too many")) {
        throw new Error("Tra cứu hơi nhanh (giới hạn tốc độ API). Vui lòng thử lại sau vài giây.");
      }
      throw new Error(`Không tìm thấy doanh nghiệp với MST ${cleanMst}.`);
    }

    const d = json.data;
    const statusText = String(d.status || "").trim();
    const result = {
      tax_code: String(d.id || cleanMst).trim(),
      legal_name: String(d.name || "").trim(),
      short_name: String(d.shortName || "").trim(),
      international_name: String(d.internationalName || "").trim(),
      address: String(d.address || "").trim(),
      status: statusText || "Đang hoạt động",
      isActive: classifyTaxStatus(statusText)
    };

    _mstMemCache[cleanMst] = result;
    writeSessionCache(cleanMst, result);
    return result;
  }

  function copyTaxLookupAddress(encodedAddr) {
    const addr = decodeURIComponent(encodedAddr || "");
    if (!addr) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(addr).then(() => {
        if (typeof showToast === "function") showToast("✓ Đã copy địa chỉ trụ sở!");
      }).catch(() => {});
    }
  }

  function renderTaxLookupStatusBanner(containerId, result, errorMsg) {
    const el = document.getElementById(containerId);
    if (!el) return;

    if (errorMsg) {
      el.className = "px-2.5 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold flex items-center gap-1.5";
      el.innerHTML = `<span class="w-2 h-2 rounded-full bg-rose-500 shrink-0"></span><span class="min-w-0 break-words">${escapeTaxHtml(errorMsg)}</span>`;
      return;
    }

    if (!result) {
      el.className = "hidden";
      el.innerHTML = "";
      return;
    }

    const active = result.isActive !== false;
    const wrapCls = active
      ? "px-2.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] flex flex-wrap items-center justify-between gap-2"
      : "px-2.5 py-1.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-[11px] flex flex-wrap items-center justify-between gap-2";
    const dotCls = active ? "bg-emerald-500" : "bg-rose-500";
    const statusLabel = escapeTaxHtml(result.status || (active ? "Đang hoạt động" : "Ngừng hoạt động"));
    const extraName = result.legal_name
      ? `<span class="text-slate-600 font-medium truncate max-w-[260px]" title="${escapeTaxHtml(result.legal_name)}">• ${escapeTaxHtml(result.legal_name)}</span>`
      : "";
    const copyBtn = result.address
      ? `<button type="button" onclick="copyTaxLookupAddress('${encodeURIComponent(result.address)}')" class="px-2 py-0.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-[10px] font-bold shrink-0 transition">Copy địa chỉ</button>`
      : "";

    el.className = wrapCls;
    el.innerHTML = `
      <div class="flex items-center gap-1.5 min-w-0">
        <span class="w-2 h-2 rounded-full ${dotCls} shrink-0"></span>
        <span class="font-bold shrink-0">${statusLabel}</span>
        ${extraName}
      </div>
      ${copyBtn}
    `;
  }

  function clearTaxLookupStatusBanner(containerId) {
    const el = document.getElementById(containerId);
    if (!el) return;
    el.className = "hidden";
    el.innerHTML = "";
  }

  async function triggerModalTaxLookup(opts) {
    const {
      taxInputId,
      legalInputId,
      brandInputId,
      addressInputId,
      statusBannerId,
      btnId
    } = opts || {};

    const taxEl = document.getElementById(taxInputId);
    const btnEl = btnId ? document.getElementById(btnId) : null;
    if (!taxEl) return null;

    const rawMst = taxEl.value.trim();
    if (!rawMst) {
      const msg = "Vui lòng nhập Mã Số Thuế (10 chữ số) trước khi tra cứu.";
      renderTaxLookupStatusBanner(statusBannerId, null, msg);
      if (typeof showToast === "function") showToast(msg, true);
      taxEl.focus();
      return null;
    }

    const origLabel = btnEl ? btnEl.textContent : "";
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.textContent = "Đang tra...";
    }

    try {
      const res = await lookupBusinessByTaxCode(rawMst);
      taxEl.value = res.tax_code;

      if (legalInputId) {
        const legalEl = document.getElementById(legalInputId);
        if (legalEl && res.legal_name) legalEl.value = res.legal_name;
      }
      if (addressInputId) {
        const addrEl = document.getElementById(addressInputId);
        if (addrEl && res.address) addrEl.value = res.address;
      }
      if (brandInputId) {
        const brandEl = document.getElementById(brandInputId);
        if (brandEl && !brandEl.value.trim()) {
          brandEl.value = res.short_name || res.legal_name || "";
        }
      }

      renderTaxLookupStatusBanner(statusBannerId, res, "");
      if (typeof showToast === "function") {
        showToast(res.isActive
          ? `✓ Đã tra cứu MST ${res.tax_code} — ${res.legal_name}`
          : `⚠ MST ${res.tax_code}: ${res.status}`, !res.isActive);
      }
      return res;
    } catch (err) {
      const msg = (err && err.message) || "Không thể tra cứu MST lúc này.";
      renderTaxLookupStatusBanner(statusBannerId, null, msg);
      if (typeof showToast === "function") showToast(msg, true);
      return null;
    } finally {
      if (btnEl) {
        btnEl.disabled = false;
        btnEl.textContent = origLabel || "Tra MST";
      }
    }
  }

  function renderOmnibarTaxResultCard(result) {
    window._lastOmnibarTaxResult = result;
    const active = result.isActive !== false;
    const badgeCls = active
      ? "bg-emerald-50 text-emerald-800 border-emerald-200"
      : "bg-rose-50 text-rose-700 border-rose-200";
    const dotCls = active ? "bg-emerald-500" : "bg-rose-500";
    const statusText = escapeTaxHtml(result.status || (active ? "Đang hoạt động" : "Ngừng hoạt động"));

    return `
      <div class="p-3 rounded-xl bg-white border border-teal-200 shadow-xs space-y-2 text-left">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <div class="text-xs font-extrabold text-slate-900 break-words">${escapeTaxHtml(result.legal_name || "Không rõ tên pháp nhân")}</div>
            <div class="flex flex-wrap items-center gap-1.5 mt-1">
              <span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-mono text-[11px] font-bold">MST: ${escapeTaxHtml(result.tax_code)}</span>
              <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold ${badgeCls}">
                <span class="w-1.5 h-1.5 rounded-full ${dotCls}"></span>
                ${statusText}
              </span>
            </div>
          </div>
        </div>
        ${result.address ? `
          <div class="text-[11px] text-slate-600 leading-relaxed bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200/70 break-words">
            <span class="font-bold text-slate-700">Địa chỉ:</span> ${escapeTaxHtml(result.address)}
          </div>
        ` : ""}
        <div class="flex flex-wrap items-center gap-1.5 pt-1">
          <button type="button" onclick="copyLastOmnibarTaxProfile()" class="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold transition">Copy hồ sơ</button>
          <button type="button" onclick="createDealFromLastOmnibarTax()" class="px-2.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-bold transition">+ Tạo Thương Vụ</button>
          <button type="button" onclick="createOnboardingFromLastOmnibarTax()" class="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold transition">+ Tạo Onboarding</button>
        </div>
      </div>
    `;
  }

  function copyLastOmnibarTaxProfile() {
    const r = window._lastOmnibarTaxResult;
    if (!r) return;
    const text = [
      `Pháp nhân: ${r.legal_name || ""}`,
      `MST: ${r.tax_code || ""}`,
      `Địa chỉ: ${r.address || ""}`
    ].join("\n");
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        if (typeof showToast === "function") showToast("✓ Đã copy hồ sơ MST!");
      }).catch(() => {});
    }
  }

  function createDealFromLastOmnibarTax() {
    const r = window._lastOmnibarTaxResult;
    if (!r) return;
    if (typeof hideOmnibarPreview === "function") hideOmnibarPreview();
    if (typeof closeCommandCenter === "function") closeCommandCenter();
    if (typeof navigateTo === "function") navigateTo("PIPELINE");
    if (typeof openDealModal === "function") {
      openDealModal(null, {
        tax_code: r.tax_code,
        legal_name: r.legal_name,
        brand: r.short_name || r.legal_name,
        address: r.address,
        status: r.status,
        isActive: r.isActive
      });
    }
  }

  function createOnboardingFromLastOmnibarTax() {
    const r = window._lastOmnibarTaxResult;
    if (!r) return;
    if (typeof hideOmnibarPreview === "function") hideOmnibarPreview();
    if (typeof closeCommandCenter === "function") closeCommandCenter();
    if (typeof navigateTo === "function") navigateTo("ONBOARDING");
    if (typeof openNewOnboardingModal === "function") {
      openNewOnboardingModal({
        tax_code: r.tax_code,
        legal_name: r.legal_name,
        brand: r.short_name || r.legal_name,
        address: r.address,
        status: r.status,
        isActive: r.isActive
      });
    }
  }

  window.normalizeTaxCode = normalizeTaxCode;
  window.isTaxCodeLikeInput = isTaxCodeLikeInput;
  window.lookupBusinessByTaxCode = lookupBusinessByTaxCode;
  window.copyTaxLookupAddress = copyTaxLookupAddress;
  window.renderTaxLookupStatusBanner = renderTaxLookupStatusBanner;
  window.clearTaxLookupStatusBanner = clearTaxLookupStatusBanner;
  window.triggerModalTaxLookup = triggerModalTaxLookup;
  window.renderOmnibarTaxResultCard = renderOmnibarTaxResultCard;
  window.copyLastOmnibarTaxProfile = copyLastOmnibarTaxProfile;
  window.createDealFromLastOmnibarTax = createDealFromLastOmnibarTax;
  window.createOnboardingFromLastOmnibarTax = createOnboardingFromLastOmnibarTax;
})();
