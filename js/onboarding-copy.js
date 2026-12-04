// ============================================================================
// ONBOARDING 1-CLICK COPY PAD & AUTO TKVH GENERATOR (PY7_<BRAND>_<CHANNEL>)
// ============================================================================

function normalizeBrandSlugForTkvh(rawBrand) {
  return String(rawBrand || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

function generateTkvhCodes(ob) {
  if (!ob) return [];
  const rawBrand = ob.brand_name || ob.merchant_name || "";
  const slug = normalizeBrandSlugForTkvh(rawBrand) || "MERCHANT";
  const ch = String(ob.channel || "POS").toUpperCase();
  if (ch === "POS_PAYLINK") return [`PY7_${slug}_POS`, `PY7_${slug}_PAYLINK`];
  if (ch === "PGW" || ch === "GATEWAY") return [`PY7_${slug}_PGW`];
  if (ch === "PAYLINK") return [`PY7_${slug}_PAYLINK`];
  if (ch === "ALL" || ch === "OMNI") return [`PY7_${slug}_POS`, `PY7_${slug}_PGW`];
  return [`PY7_${slug}_POS`];
}

function buildOnboardingCopyFields(ob) {
  const tkvhList = generateTkvhCodes(ob);
  const chLabel = (typeof SOP_CHANNELS !== "undefined" && SOP_CHANNELS[ob.channel]?.label) || ob.channel || "POS";
  return [
    { key: "legal_name", label: "Tên Đối Tác / Pháp Nhân", value: ob.merchant_name || "" },
    { key: "tax_code", label: "Mã Số Thuế (MST)", value: ob.tax_code || "" },
    { key: "address", label: "Địa Chỉ Trụ Sở", value: ob.address || "" },
    { key: "brand_name", label: "Tên Thương Hiệu", value: ob.brand_name || ob.merchant_name || "" },
    { key: "tkvh", label: "Mã TKVH (tự sinh)", value: tkvhList.join(" / ") },
    { key: "industry", label: "Ngành Nghề Kinh Doanh", value: ob.industry || "" },
    { key: "mcc", label: "Mã MCC", value: ob.mcc_code ? `${ob.mcc_code}${ob.mcc_name ? " - " + ob.mcc_name : ""}` : "" },
    { key: "channel", label: "Kênh Triển Khai", value: chLabel },
    { key: "contact", label: "Người Liên Hệ", value: ob.contact_name || "" }
  ].filter(f => f.value !== "");
}

function copyTextWithToast(text, label) {
  if (!text) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      if (typeof showToast === "function") showToast(`Đã copy ${label}: ${text.length > 40 ? text.slice(0, 40) + "..." : text}`);
    }).catch(() => {});
  }
}

function copyOnboardingBundle(obId, bundleType) {
  const ob = (typeof onboardingList !== "undefined" ? onboardingList : []).find(o => o.id === obId);
  if (!ob) return;
  const tkvh = generateTkvhCodes(ob).join(", ");
  const chLabel = (typeof SOP_CHANNELS !== "undefined" && SOP_CHANNELS[ob.channel]?.label) || ob.channel || "POS";

  let text = "";
  let label = "";
  if (bundleType === "CMS") {
    label = "Bộ Trang Merchant (CMS)";
    text = [
      `Tên Pháp Nhân: ${ob.merchant_name || ""}`,
      `Mã Số Thuế: ${ob.tax_code || ""}`,
      ob.address ? `Địa chỉ trụ sở: ${ob.address}` : "",
      `Tên Thương Hiệu: ${ob.brand_name || ""}`,
      `Mã TKVH: ${tkvh}`,
      `Ngành nghề: ${ob.industry || ""}`,
      `Kênh: ${chLabel}`
    ].filter(Boolean).join("\n");
  } else if (bundleType === "BM01") {
    label = "Bộ BM01 / BM01.01";
    text = [
      `Đơn vị đối tác: ${ob.merchant_name || ""}`,
      `MST: ${ob.tax_code || ""}`,
      ob.address ? `Địa chỉ trụ sở: ${ob.address}` : "",
      `Thương hiệu / TKVH: ${ob.brand_name || ""} (${tkvh})`,
      `Lĩnh vực kinh doanh: ${ob.industry || ""}`,
      ob.mcc_code ? `MCC: ${ob.mcc_code}` : "",
      `Người liên hệ: ${ob.contact_name || ""}`
    ].filter(Boolean).join("\n");
  } else {
    label = "Bộ BM03 (Cấp máy / Cấu hình)";
    text = [
      `Pháp nhân: ${ob.merchant_name || ""}`,
      `MST: ${ob.tax_code || ""}`,
      ob.address ? `Địa chỉ trụ sở: ${ob.address}` : "",
      `Mã TKVH: ${tkvh}`,
      `Kênh triển khai: ${chLabel}`,
      `Đầu mối liên hệ: ${ob.contact_name || ""}`
    ].filter(Boolean).join("\n");
  }
  copyTextWithToast(text, label);
}

function ensureOnboardingCopyModal() {
  if (document.getElementById("modal-ob-copy-pad")) return;
  const el = document.createElement("div");
  el.id = "modal-ob-copy-pad";
  el.className = "hidden fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4";
  el.innerHTML = `
    <div class="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto space-y-4">
      <div class="flex items-center justify-between pb-3 border-b border-slate-100 gap-2">
        <div>
          <h3 id="ob-cp-title" class="text-base font-bold text-slate-900">Hồ Sơ Chuẩn 1 Chạm</h3>
          <p class="text-xs text-slate-500 mt-0.5">Bấm Copy từng ô hoặc cả bộ để dán nhanh sang Trang Merchant &amp; BM01/BM01.01/BM03.</p>
        </div>
        <button type="button" onclick="closeOnboardingCopyModal()" aria-label="Đóng bảng copy nhanh" class="text-slate-400 hover:text-slate-600 p-1">
          <i data-lucide="x" class="w-5 h-5"></i>
        </button>
      </div>

      <div id="ob-cp-fields" class="space-y-2"></div>

      <div class="pt-2 border-t border-slate-100 space-y-2">
        <div class="text-xs font-bold text-slate-700">Copy trọn bộ theo biểu mẫu:</div>
        <div id="ob-cp-bundles" class="flex flex-wrap gap-2"></div>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
        <button type="button" id="ob-cp-float-btn" class="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold">Mở thẻ nổi góc màn hình</button>
        <button type="button" onclick="closeOnboardingCopyModal()" class="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700">Đóng</button>
      </div>
    </div>
  `;
  document.body.appendChild(el);
}

function openOnboardingCopyDrawer(obId) {
  const ob = (typeof onboardingList !== "undefined" ? onboardingList : []).find(o => o.id === obId);
  if (!ob) return;
  ensureOnboardingCopyModal();

  const fields = buildOnboardingCopyFields(ob);
  document.getElementById("ob-cp-title").textContent = `Hồ Sơ Copy Nhanh • ${ob.brand_name || ob.merchant_name}`;

  const fieldsEl = document.getElementById("ob-cp-fields");
  fieldsEl.innerHTML = fields.map((f, idx) => `
    <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
      <div class="min-w-0">
        <div class="text-[10px] font-bold text-slate-500 uppercase">${f.label}</div>
        <div class="text-xs font-bold text-slate-900 break-words mt-0.5">${f.value}</div>
      </div>
      <button type="button" onclick="copyOnboardingFieldByIdx('${ob.id}', ${idx})" class="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-bold shrink-0">Copy</button>
    </div>
  `).join("");

  const bundlesEl = document.getElementById("ob-cp-bundles");
  bundlesEl.innerHTML = `
    <button type="button" onclick="copyOnboardingBundle('${ob.id}', 'CMS')" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold">Copy bộ Trang Merchant</button>
    <button type="button" onclick="copyOnboardingBundle('${ob.id}', 'BM01')" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold">Copy bộ BM01 / BM01.01</button>
    <button type="button" onclick="copyOnboardingBundle('${ob.id}', 'BM03')" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold">Copy bộ BM03</button>
  `;

  const floatBtn = document.getElementById("ob-cp-float-btn");
  if (floatBtn) floatBtn.onclick = () => openFloatingOnboardingCopyPad(ob.id);

  document.getElementById("modal-ob-copy-pad").classList.remove("hidden");
  if (typeof lucide !== "undefined") lucide.createIcons();
}

function copyOnboardingFieldByIdx(obId, idx) {
  const ob = (typeof onboardingList !== "undefined" ? onboardingList : []).find(o => o.id === obId);
  if (!ob) return;
  const fields = buildOnboardingCopyFields(ob);
  const f = fields[idx];
  if (f) copyTextWithToast(f.value, f.label);
}

function closeOnboardingCopyModal() {
  document.getElementById("modal-ob-copy-pad")?.classList.add("hidden");
}

function openFloatingOnboardingCopyPad(obId) {
  const ob = (typeof onboardingList !== "undefined" ? onboardingList : []).find(o => o.id === obId);
  if (!ob) return;
  const fields = buildOnboardingCopyFields(ob);
  const win = window.open("", "bportal_copy_pad", "width=380,height=580,top=80,left=960,resizable=yes,scrollbars=yes");
  if (!win) {
    if (typeof showToast === "function") showToast("Trình duyệt đang chặn cửa sổ nổi, vui lòng cho phép Pop-up.", true);
    return;
  }
  const rowsHtml = fields.map(f => {
    const safeVal = String(f.value).replace(/'/g, "&#39;").replace(/</g, "&lt;");
    return `
      <div style="padding:10px;border:1px solid #e2e8f0;border-radius:10px;background:#f8fafc;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <div style="min-width:0;">
          <div style="font-size:10px;font-weight:700;color:#64748b;text-transform:uppercase;">${f.label}</div>
          <div style="font-size:12px;font-weight:700;color:#0f172a;word-break:break-word;margin-top:2px;">${safeVal}</div>
        </div>
        <button onclick="navigator.clipboard.writeText(this.dataset.val);this.textContent='Đã chép ✓';setTimeout(()=>this.textContent='Copy',1200)" data-val="${safeVal}" style="padding:6px 12px;border:none;border-radius:8px;background:#0d9488;color:#fff;font-size:11px;font-weight:700;cursor:pointer;flex-shrink:0;">Copy</button>
      </div>
    `;
  }).join("");

  win.document.open();
  win.document.write(`<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>Copy Nhanh - ${ob.brand_name || ob.merchant_name}</title></head><body style="font-family:-apple-system,BlinkMacSystemFont,sans-serif;margin:0;padding:14px;background:#fff;">
    <div style="font-size:14px;font-weight:800;color:#0f172a;margin-bottom:4px;">Hồ Sơ Copy Nhanh</div>
    <div style="font-size:11px;color:#475569;margin-bottom:12px;">${ob.brand_name || ob.merchant_name} — Bấm Copy rồi dán sang Trang Merchant / BM01</div>
    ${rowsHtml}
  </body></html>`);
  win.document.close();
}
