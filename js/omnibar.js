// -------------------------------------------------------------
// 8. ANTIGRAVITY NLP ENGINE (TIẾNG VIỆT)
// -------------------------------------------------------------
function setNlpCommand(cmd) {
  if (window.innerWidth < 768) {
    openCommandCenter();
    fillCommandCenterPreset(cmd);
    return;
  }
  const input = document.getElementById("nlp-command-input");
  if (input) {
    input.value = cmd;
    input.focus();
    handleOmnibarLivePreview(cmd);
  }
}

function hideOmnibarPreview() {
  document.getElementById("omnibar-preview")?.classList.add("hidden");
}

// Phím tắt toàn cục Ctrl+K (Windows) / Cmd+K (macOS) & Esc
window.addEventListener("DOMContentLoaded", () => {
  const isMac = /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent || "");
  const kbd = document.getElementById("omnibar-shortcut-kbd");
  const inp = document.getElementById("nlp-command-input");
  if (kbd) kbd.textContent = isMac ? "⌘K" : "Ctrl+K";
  if (inp) inp.placeholder = `Tìm kiếm đối tác, dự án hoặc nhập lệnh nhanh (${isMac ? "⌘K" : "Ctrl + K"})...`;
});

document.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    if (window.innerWidth < 768) {
      openCommandCenter();
      return;
    }
    const inp = document.getElementById("nlp-command-input");
    if (inp) {
      inp.focus();
      inp.select();
      handleOmnibarLivePreview(inp.value);
    }
  } else if (e.key === "Escape") {
    hideOmnibarPreview();
    closeCommandCenter();
  }
});

function openCommandCenter() {
  const modal = document.getElementById("command-center-modal");
  const inp = document.getElementById("cc-command-input");
  const quickMerchants = document.getElementById("cc-quick-merchants");
  if (!modal || !inp) return;

  if (quickMerchants && typeof state !== "undefined") {
    quickMerchants.innerHTML = (state.merchants || []).slice(0, 8).map(m => `
      <button type="button" onclick="selectMerchant('${m.id}'); navigateTo('PROJECTS'); closeCommandCenter();" class="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-teal-50 text-slate-800 hover:text-teal-800 border border-slate-200 font-bold transition truncate max-w-[160px]">
        ${m.name}
      </button>
    `).join("") || `<span class="text-slate-400">Chưa có chuỗi đối tác</span>`;
  }

  modal.classList.remove("hidden");
  handleCommandCenterInput(inp.value || "");
  setTimeout(() => inp.focus(), 60);
  if (typeof lucide !== "undefined") lucide.createIcons();
}

function closeCommandCenter() {
  document.getElementById("command-center-modal")?.classList.add("hidden");
}

function fillCommandCenterPreset(preset) {
  const inp = document.getElementById("cc-command-input");
  if (!inp) return;
  inp.value = preset;
  inp.focus();
  handleCommandCenterInput(preset);
}

function handleCommandCenterInput(raw) {
  handleOmnibarLivePreview(raw);
  const desktopTokens = document.getElementById("omnibar-preview-tokens");
  const ccWrap = document.getElementById("cc-preview-wrap");
  const ccTokens = document.getElementById("cc-preview-tokens");
  const liveBox = document.getElementById("cc-live-results");

  const q = (raw || "").trim();
  if (ccWrap && ccTokens && desktopTokens) {
    if (q) {
      ccTokens.innerHTML = desktopTokens.innerHTML;
      ccWrap.classList.remove("hidden");
    } else {
      ccWrap.classList.add("hidden");
    }
  }

  if (!liveBox) return;
  if (!q) {
    liveBox.innerHTML = "";
    return;
  }

  const normQ = q.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
  const norm = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");

  const matchedMerchants = (state?.merchants || []).filter(m =>
    norm(m.name).includes(normQ) || norm(m.brand_name).includes(normQ) || norm(m.alias).includes(normQ) || norm(m.tax_code).includes(normQ)
  ).slice(0, 4);

  const matchedObs = (typeof onboardingList !== "undefined" ? onboardingList : []).filter(o =>
    !o.graduated && (norm(o.merchant_name).includes(normQ) || norm(o.brand_name).includes(normQ) || norm(o.tax_code).includes(normQ))
  ).slice(0, 3);

  const matchedTasks = (state?.tasks || []).filter(t =>
    t.stage !== "STAGE_DONE" && norm(t.title).includes(normQ)
  ).slice(0, 3);

  const matchedApps = (typeof getAllCompanyPortalApps === "function" ? getAllCompanyPortalApps() : []).filter(a =>
    norm(a.name).includes(normQ) || norm(a.desc).includes(normQ) || norm(a.keywords).includes(normQ)
  ).slice(0, 4);

  const matchedPaths = (typeof getAllLocalPaths === "function" ? getAllLocalPaths() : []).filter(p =>
    norm(p.name).includes(normQ) || norm(p.path).includes(normQ) || norm(p.note).includes(normQ) || norm(p.keywords).includes(normQ)
  ).slice(0, 4);

  const items = [];
  const detectedMst = typeof isTaxCodeLikeInput === "function" ? isTaxCodeLikeInput(q) : "";
  if (detectedMst) {
    items.push(`
      <div id="cc-mst-lookup-slot">
        <button type="button" onclick="runOmnibarTaxLookup('${detectedMst}', 'cc')" class="w-full p-2.5 rounded-xl bg-teal-50 hover:bg-teal-100/80 border border-teal-300 flex items-center justify-between gap-2 text-left transition">
          <div class="min-w-0">
            <div class="font-extrabold text-teal-900 truncate">Tra cứu MST "${detectedMst}" (Tổng cục Thuế)</div>
            <div class="text-[11px] text-teal-700 truncate">Lấy tên pháp nhân, trạng thái hoạt động &amp; địa chỉ trụ sở</div>
          </div>
          <span class="px-2 py-0.5 rounded-md bg-white border border-teal-200 text-[10px] font-extrabold text-teal-800 shrink-0">Enter ↵</span>
        </button>
      </div>
    `);
  }
  matchedPaths.forEach(p => {
    const encPath = encodeURIComponent(p.path);
    const encPass = p.password ? encodeURIComponent(p.password) : "";
    items.push(`
      <div class="w-full p-2.5 rounded-xl bg-slate-50 hover:bg-teal-50/70 border border-slate-200/80 flex items-center justify-between gap-2 text-left transition">
        <div class="min-w-0 flex-1">
          <div class="font-bold text-slate-900 truncate">📁 ${p.name}</div>
          <div class="text-[11px] font-mono text-slate-500 truncate">${p.path}</div>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          ${encPass ? `<button type="button" onclick="copyLocalPathPassword('${encPass}')" class="px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-bold">Pass</button>` : ""}
          <button type="button" onclick="copyLocalPathValue('${encPath}', '${p.name.replace(/'/g, "")}'); closeCommandCenter();" class="px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-[10px] font-bold">Copy Path</button>
        </div>
      </div>
    `);
  });
  matchedApps.forEach(a => {
    items.push(`
      <a href="${a.url}" target="_blank" rel="noopener" onclick="closeCommandCenter()" class="w-full p-2.5 rounded-xl bg-slate-50 hover:bg-teal-50 border border-slate-200/80 flex items-center justify-between gap-2 text-left transition">
        <div class="min-w-0">
          <div class="font-bold text-slate-900 truncate">${a.name}</div>
          <div class="text-[11px] text-slate-500 truncate">${a.desc || a.group}</div>
        </div>
        <span class="text-[11px] font-bold text-teal-700 shrink-0">Mở web ↗</span>
      </a>
    `);
  });
  matchedMerchants.forEach(m => {
    items.push(`
      <button type="button" onclick="selectMerchant('${m.id}'); navigateTo('PROJECTS'); closeCommandCenter();" class="w-full p-2.5 rounded-xl bg-slate-50 hover:bg-teal-50 border border-slate-200/80 flex items-center justify-between gap-2 text-left transition">
        <div class="min-w-0">
          <div class="font-bold text-slate-900 truncate">🏢 ${m.name}</div>
          <div class="text-[11px] text-slate-500 truncate">${m.brand_name || m.alias || 'Chuỗi Đối Tác'}</div>
        </div>
        <span class="text-[11px] font-bold text-teal-700 shrink-0">Mở →</span>
      </button>
    `);
  });
  matchedObs.forEach(o => {
    items.push(`
      <button type="button" onclick="selectOnboardingMerchant('${o.id}'); navigateTo('ONBOARDING'); closeCommandCenter();" class="w-full p-2.5 rounded-xl bg-blue-50/60 hover:bg-blue-100/70 border border-blue-200/80 flex items-center justify-between gap-2 text-left transition">
        <div class="min-w-0">
          <div class="font-bold text-slate-900 truncate">🚀 ${o.merchant_name}</div>
          <div class="text-[11px] text-blue-700 truncate">Onboarding • ${o.channel}</div>
        </div>
        <span class="text-[11px] font-bold text-blue-700 shrink-0">Mở →</span>
      </button>
    `);
  });
  matchedTasks.forEach(t => {
    items.push(`
      <button type="button" onclick="navigateTo('TASKS'); closeCommandCenter();" class="w-full p-2.5 rounded-xl bg-amber-50/60 hover:bg-amber-100/70 border border-amber-200/80 flex items-center justify-between gap-2 text-left transition">
        <div class="min-w-0">
          <div class="font-bold text-slate-900 truncate">📋 ${t.title}</div>
          <div class="text-[11px] text-amber-800 truncate">Hạn: ${t.due_date || 'Chưa đặt'} • ${t.priority}</div>
        </div>
        <span class="text-[11px] font-bold text-amber-800 shrink-0">Xem →</span>
      </button>
    `);
  });

  liveBox.innerHTML = items.length > 0
    ? `<div class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Kết quả khớp nhanh (${items.length})</div>` + items.join("")
    : "";
}

function submitCommandCenter(e) {
  e.preventDefault();
  const ccInp = document.getElementById("cc-command-input");
  const desktopInp = document.getElementById("nlp-command-input");
  const cmd = (ccInp?.value || "").trim();
  if (!cmd) return;
  const detectedMst = typeof isTaxCodeLikeInput === "function" ? isTaxCodeLikeInput(cmd) : "";
  if (detectedMst) {
    runOmnibarTaxLookup(detectedMst, "cc");
    return;
  }
  if (desktopInp) desktopInp.value = cmd;
  ccInp.value = "";
  closeCommandCenter();
  handleCommandSubmit(e);
}

async function runOmnibarTaxLookup(rawMst, target) {
  const isCc = target === "cc";
  const box = isCc ? document.getElementById("command-center-modal") : document.getElementById("omnibar-preview");
  if (box) box.classList.remove("hidden");

  let slot = document.getElementById(isCc ? "cc-mst-lookup-slot" : "desktop-mst-lookup-slot");
  if (!slot) {
    const fallback = document.getElementById(isCc ? "cc-live-results" : "omnibar-preview-suggestions");
    if (!fallback) return;
    slot = document.createElement("div");
    slot.id = isCc ? "cc-mst-lookup-slot" : "desktop-mst-lookup-slot";
    fallback.prepend(slot);
  }

  const safeMst = String(rawMst || "").replace(/[<>"'&]/g, "");
  slot.innerHTML = `
    <div class="p-3 rounded-xl bg-teal-50/70 border border-teal-200 text-xs font-semibold text-teal-800 flex items-center gap-2">
      <span class="w-2 h-2 rounded-full bg-teal-500 animate-pulse shrink-0"></span>
      <span>Đang tra cứu MST <span class="font-mono font-bold">${safeMst}</span> (Tổng cục Thuế)...</span>
    </div>
  `;

  try {
    if (typeof lookupBusinessByTaxCode !== "function") {
      throw new Error("Module tra cứu MST chưa sẵn sàng.");
    }
    const res = await lookupBusinessByTaxCode(rawMst);
    slot.innerHTML = typeof renderOmnibarTaxResultCard === "function"
      ? renderOmnibarTaxResultCard(res)
      : "";
  } catch (err) {
    const msg = String((err && err.message) || "Không thể tra cứu MST lúc này.").replace(/[<>"'&]/g, "");
    slot.innerHTML = `
      <div class="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center justify-between gap-2">
        <span class="font-semibold">${msg}</span>
        <button type="button" onclick="runOmnibarTaxLookup('${safeMst}', '${isCc ? "cc" : "desktop"}')" class="px-2.5 py-1 rounded-lg bg-white hover:bg-rose-100 border border-rose-200 text-rose-700 text-[11px] font-bold shrink-0">Thử lại</button>
      </div>
    `;
  }
}

function selectOmnibarPartner(merchantId) {
  const m = (state?.merchants || []).find(item => item.id === merchantId);
  const inp = document.getElementById("nlp-command-input");
  if (!m || !inp) return;
  const label = m.brand_name || m.name;
  const norm = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").trim();
  const hay = norm(`${m.brand_name || ""} ${m.name || ""} ${(m.alias || "").replace("@", "")}`);
  const tokens = inp.value.trim().split(/\s+/);
  // Nếu từ cuối đang là từ gõ dở của đối tác (VD: "TDP", "Việt") thì thay bằng tên đầy đủ
  if (tokens.length > 1 && hay.includes(norm(tokens[tokens.length - 1]))) {
    tokens[tokens.length - 1] = label;
    inp.value = tokens.join(" ") + " ";
  } else if (!norm(inp.value).includes(norm(label))) {
    inp.value = inp.value.trim() + " " + label + " ";
  }
  inp.focus();
  handleOmnibarLivePreview(inp.value);
}

function completeTaskFromOmnibar(taskId) {
  const t = (state?.tasks || []).find(item => item.id === taskId);
  if (!t || typeof toggleTaskDone !== "function") return;
  toggleTaskDone(t.id);
  const inp = document.getElementById("nlp-command-input");
  if (inp) inp.value = "";
  hideOmnibarPreview();
  showToast(`✓ Đã hoàn thành nhiệm vụ: "${t.title}"`);
}

function appendOmnibarText(snippet) {
  const inp = document.getElementById("nlp-command-input");
  if (!inp) return;
  inp.value = (inp.value.trim() ? inp.value.trim() + " " : "") + snippet;
  inp.focus();
  handleOmnibarLivePreview(inp.value);
}

// Live Token Preview khi người dùng đang gõ trên Omnibar (Mục 2.3 SRS)
function handleOmnibarLivePreview(raw) {
  const box = document.getElementById("omnibar-preview");
  const tokensEl = document.getElementById("omnibar-preview-tokens");
  const suggEl = document.getElementById("omnibar-preview-suggestions");
  if (!box || !tokensEl) return;

  const val = (raw || "").trim();
  const norm = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");

  if (!val) {
    tokensEl.innerHTML = `<span class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Lệnh nhanh:</span>`;
    if (suggEl) {
      suggEl.innerHTML = `
        <div class="flex flex-wrap gap-1.5 pt-0.5">
          <button type="button" onclick="setNlpCommand('xong task ')" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-800 text-[11px] font-bold transition">✓ Xong task...</button>
          <button type="button" onclick="setNlpCommand('Tạo task ')" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-800 text-[11px] font-bold transition">+ Tạo task...</button>
          <button type="button" onclick="setNlpCommand('xong B')" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-800 text-[11px] font-bold transition">⚡ Xong bước...</button>
          <button type="button" onclick="setNlpCommand('GO LIVE ')" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-800 text-[11px] font-bold transition">🚀 Go Live...</button>
          <button type="button" onclick="setNlpCommand('Họp với  lúc 14h')" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-800 text-[11px] font-bold transition">📅 Đặt lịch họp...</button>
        </div>
      `;
    }
    box.classList.remove("hidden");
    return;
  }

  const lower = val.toLowerCase();
  const chips = [];
  let suggHtml = "";

  // -1. CHẾ ĐỘ ĐA TÁC VỤ (; tách nhóm đối tác, , tách việc cùng đối tác & kế thừa ngữ cảnh)
  if (val.includes(";") || val.includes(",")) {
    const batchSteps = parseOmnibarBatchCommands(val);
    if (batchSteps.length > 1) {
      chips.push(`<span class="px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 font-bold">⚡ Chuỗi ${batchSteps.length} tác vụ liên hoàn</span>`);
      suggHtml = `<div class="text-[10px] font-bold text-slate-400 uppercase tracking-wider pt-1">Xem trước chuỗi lệnh (Enter để chạy tất cả):</div>` +
        batchSteps.map((st, idx) => {
          const stLower = st.cmd.toLowerCase();
          let iconLabel = "📋 Tạo task";
          if (/^(xong|hoàn thành|done)\s+(task|việc|nhiệm vụ|todo)\b/i.test(stLower)) iconLabel = "✓ Xong task";
          else if ((stLower.startsWith("họp") || stLower.includes("lịch họp")) && !stLower.includes("tạo task")) iconLabel = "📅 Đặt lịch họp";
          else if (/^(go\s*-?\s*live|golive|bàn giao)\b/i.test(stLower)) iconLabel = "🚀 Go Live";
          const mBadge = st.merchant ? `<span class="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-bold">🏢 ${st.merchant.brand_name || st.merchant.name}</span>` : "";
          const dBadge = st.dueInfo ? `<span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold">📆 ${st.dueInfo.label}</span>` : "";
          return `
            <div class="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200/80 flex flex-wrap items-center justify-between gap-1.5 text-xs">
              <div class="flex items-center gap-1.5 min-w-0">
                <span class="font-extrabold text-teal-700 shrink-0">${idx + 1}. ${iconLabel}</span>
                <span class="text-slate-800 font-medium truncate">${st.cmd}</span>
              </div>
              <div class="flex items-center gap-1 text-[10px] shrink-0">${mBadge}${dBadge}</div>
            </div>
          `;
        }).join("");
      tokensEl.innerHTML = chips.join("");
      if (suggEl) suggEl.innerHTML = suggHtml;
      box.classList.remove("hidden");
      return;
    }
  }

  // -0.6. Tra cứu MST nhanh từ Omnibar (10-13 chữ số, có thể có dấu '-')
  const detectedMst = typeof isTaxCodeLikeInput === "function" ? isTaxCodeLikeInput(val) : "";
  if (detectedMst) {
    chips.push(`<span class="px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 font-bold">Tra cứu MST (Tổng cục Thuế)</span>`);
    chips.push(`<span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-mono font-bold">${detectedMst}</span>`);
    const localMerchants = (state?.merchants || []).filter(m => norm(m.tax_code).includes(norm(detectedMst))).slice(0, 2);
    const localHtml = localMerchants.map(m => `
      <button type="button" onclick="selectMerchant('${m.id}'); navigateTo('PROJECTS'); hideOmnibarPreview();" class="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-teal-50 border border-slate-200/80 flex items-center justify-between text-left text-xs transition">
        <span class="font-bold text-slate-800 truncate">🏢 ${m.name}</span>
        <span class="text-[10px] font-bold text-teal-700 shrink-0">Đã có trên Portal →</span>
      </button>
    `).join("");
    suggHtml = `
      <div id="desktop-mst-lookup-slot">
        <button type="button" onclick="runOmnibarTaxLookup('${detectedMst}', 'desktop')" class="w-full p-2.5 rounded-xl bg-teal-50 hover:bg-teal-100/80 border border-teal-300 flex items-center justify-between gap-2 text-left transition">
          <div class="min-w-0">
            <div class="text-xs font-extrabold text-teal-900 truncate">Tra cứu MST "${detectedMst}" (Tổng cục Thuế)</div>
            <div class="text-[11px] text-teal-700 truncate">Lấy tên pháp nhân, trạng thái hoạt động &amp; địa chỉ trụ sở</div>
          </div>
          <span class="px-2 py-0.5 rounded-md bg-white border border-teal-200 text-[10px] font-extrabold text-teal-800 shrink-0">Enter ↵</span>
        </button>
      </div>
      ${localHtml}
    `;
    tokensEl.innerHTML = chips.join("");
    if (suggEl) suggEl.innerHTML = suggHtml;
    box.classList.remove("hidden");
    return;
  }

  // -0.5. Tra cứu MCC nhanh từ Omnibar: "mcc <từ khóa>" hoặc "tra cứu mcc <từ khóa>"
  if (/^(tra\s*cứu\s*mcc|mcc)\b/i.test(lower)) {
    const qMcc = val.replace(/^(tra\s*cứu\s*mcc|mcc)\s*/i, "").trim();
    chips.push(`<span class="px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 font-bold">Tra cứu MCC Online STB</span>`);
    if (qMcc) chips.push(`<span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-bold">${qMcc}</span>`);
    if (typeof searchStbMccGroups === "function") {
      const groups = searchStbMccGroups(qMcc, "ALL").slice(0, 3);
      if (groups.length > 0) {
        suggHtml = `<div class="text-[10px] font-bold text-slate-400 uppercase tracking-wider pt-1">Khớp nhanh MCC (Enter để mở bảng tra cứu):</div>` +
          groups.map(g => `<button type="button" onclick="quickSearchMccKeyword('${g.code}'); navigateTo('MCC'); hideOmnibarPreview();" class="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-teal-50 border border-slate-200/80 flex items-center justify-between text-left text-xs transition"><span class="font-bold text-slate-800 truncate"><code class="font-mono text-teal-700 mr-1.5">${g.code}</code>${g.mccName || "Mã MCC STB"}</span><span class="text-[10px] font-bold text-slate-500 shrink-0">${g.items.length} đối tác</span></button>`).join("");
      }
    }
    tokensEl.innerHTML = chips.join("");
    if (suggEl) suggEl.innerHTML = suggHtml;
    box.classList.remove("hidden");
    return;
  }

  // -0.4. Tạm dừng / Tiếp tục SLA Onboarding: "tạm dừng sla <tên chuỗi>" / "tiếp tục sla <tên chuỗi>"
  if (/^(tạm\s*dừng\s*sla|pause\s*sla|tiếp\s*tục\s*sla|resume\s*sla)\b/i.test(lower)) {
    const isResume = /^(tiếp\s*tục\s*sla|resume\s*sla)\b/i.test(lower);
    chips.push(`<span class="px-2 py-0.5 rounded-md ${isResume ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-amber-50 text-amber-800 border-amber-200'} border font-bold">${isResume ? '▶ Tiếp tục đồng hồ SLA' : '⏸ Tạm dừng đồng hồ SLA'}</span>`);
    tokensEl.innerHTML = chips.join("");
    if (suggEl) suggEl.innerHTML = "";
    box.classList.remove("hidden");
    return;
  }

  // 0. Lệnh GO LIVE nhanh: "go live [Tên thương hiệu / Tên đối tác]"
  if (/^(go\s*-?\s*live|golive|bàn giao)\b/i.test(lower)) {
    const qName = val.replace(/^(go\s*-?\s*live|golive|bàn giao)\s*/i, "").trim();
    const matchedOb = findOnboardingByBrandOrName(qName);
    chips.push(`<span class="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-bold">🚀 Hoàn tất toàn bộ bước & Chuyển sang Chuỗi Đối Tác</span>`);
    if (matchedOb) {
      chips.push(`<span class="px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 font-bold">🏢 ${matchedOb.brand_name || matchedOb.merchant_name}</span>`);
    } else if (qName) {
      chips.push(`<span class="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 font-bold">Tìm đối tác: ${qName}</span>`);
    }
    const obs = (typeof onboardingList !== "undefined" ? onboardingList : [])
      .filter(o => !o.graduated && (!qName || norm(o.brand_name || o.merchant_name).includes(norm(qName)) || norm(o.merchant_name).includes(norm(qName))))
      .slice(0, 5);
    if (obs.length > 0) {
      suggHtml = `<div class="text-[10px] font-bold text-slate-400 uppercase tracking-wider pt-1">Chọn chuỗi để Go Live:</div>` +
        obs.map(o => {
          const label = o.brand_name || o.merchant_name;
          return `<button type="button" onclick="setNlpCommand('GO LIVE ${label.replace(/'/g, "\\'")}')" class="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-teal-50 border border-slate-200/80 flex items-center justify-between text-left text-xs transition"><span class="font-bold text-slate-800 truncate">${label}</span><span class="text-[10px] font-bold text-teal-700 shrink-0">${o.channel} • Chọn →</span></button>`;
        }).join("");
    }
  }
  // 1. Tạo quy trình mới
  else if (lower.includes("triển khai mới") || lower.includes("onboard mới") || lower.includes("onboarding mới")) {
    const parsedOb = parseNewOnboardingOmnibarCommand(val);
    chips.push(`<span class="px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 font-bold">🚀 Khởi tạo quy trình mới</span>`);
    if (parsedOb.merchantName && parsedOb.merchantName !== "Đối Tác Mới") {
      chips.push(`<span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-bold">🏢 Pháp nhân: ${parsedOb.merchantName}</span>`);
    }
    if (parsedOb.brandName && parsedOb.brandName !== parsedOb.merchantName) {
      chips.push(`<span class="px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 font-bold">🏷️ Thương hiệu: ${parsedOb.brandName}</span>`);
    }
    const chLabel = (typeof SOP_CHANNELS !== "undefined" && SOP_CHANNELS[parsedOb.channelKey]) ? SOP_CHANNELS[parsedOb.channelKey].label : parsedOb.channelKey;
    chips.push(`<span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold">Kênh: ${chLabel}</span>`);
  }
  // 2. Đặt lịch họp / cuộc hẹn
  else if (isOmnibarMeetingCommand(val)) {
    const parsedMeet = parseOmnibarMeetingCommand(val);
    chips.push(`<span class="px-2 py-0.5 rounded-md bg-teal-100 text-teal-800 font-bold">📅 Tạo lịch hẹn / họp</span>`);
    chips.push(`<span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-bold">📝 ${parsedMeet.title}</span>`);
    chips.push(`<span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold">📆 ${parsedMeet.dateLabel} (${parsedMeet.dateIso})</span>`);
    if (parsedMeet.time && parsedMeet.time !== "Trong ngày") {
      chips.push(`<span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold">🕒 ${parsedMeet.time}</span>`);
    }
    if (parsedMeet.partner) {
      chips.push(`<span class="px-2 py-0.5 rounded-md bg-purple-100 text-purple-800 font-bold">🏢 ${parsedMeet.partner}</span>`);
    }
  }
  // 2.5 Hoàn thành nhanh Task: "xong task [tên]" / "xong việc [tên]" -> Hiện danh sách task chưa xong để chọn ngay!
  else if (/^(xong|hoàn thành|done)\s+(task|việc|nhiệm vụ|todo)\b/i.test(lower)) {
    const qTitle = val.replace(/^(xong|hoàn thành|done)\s+(task|việc|nhiệm vụ|todo)\s*/i, "").trim();
    const openTasks = (state?.tasks || []).filter(t => t.stage !== "STAGE_DONE" && (!qTitle || norm(t.title).includes(norm(qTitle))));
    chips.push(`<span class="px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 font-bold">✓ Hoàn thành Nhiệm vụ</span>`);
    if (openTasks.length > 0) {
      suggHtml = `<div class="text-[10px] font-bold text-slate-400 uppercase tracking-wider pt-1">Chọn việc chưa xong để chốt ngay (${openTasks.length}):</div>` +
        openTasks.slice(0, 6).map(t => `
          <button type="button" onclick="completeTaskFromOmnibar('${t.id}')" class="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-teal-50 border border-slate-200/80 flex items-center justify-between gap-2 text-left text-xs transition">
            <div class="min-w-0">
              <div class="font-bold text-slate-800 truncate">${t.title}</div>
              <div class="text-[10px] text-slate-500">Hạn: ${t.due_date || 'Chưa đặt'} • ${t.priority || 'TRUNG BÌNH'}</div>
            </div>
            <span class="px-2 py-0.5 rounded bg-teal-600 text-white text-[10px] font-bold shrink-0">✓ Xong</span>
          </button>
        `).join("");
    } else {
      suggHtml = `<div class="text-xs text-slate-400 py-2">Không có đầu việc đang mở${qTitle ? ` khớp với "${qTitle}"` : ""}.</div>`;
    }
  }
  // 3. Tick bước Onboarding (Context-Aware + Attio NLP Aliases) -> Hiện các Onboarding đang chạy để chọn nhanh
  else if (/\b(xong|hoàn thành|done|đã duyệt|duyệt|tới)\b/i.test(lower) || /\bb\d{1,2}\b/i.test(lower) || /\bbước\s*\d{1,2}\b/i.test(lower) || (typeof resolveAttioCommandTarget === "function" && resolveAttioCommandTarget(val).targetStepNo !== null)) {
    chips.push(`<span class="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-bold">✓ Cập nhật tiến độ (Attio)</span>`);
    const resolved = typeof resolveAttioCommandTarget === "function" ? resolveAttioCommandTarget(val) : null;
    const targetOb = resolved?.targetOb;
    if (targetOb) {
      chips.push(`<span class="px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 font-bold">🏢 ${targetOb.merchant_name}</span>`);
      if (resolved.targetStepNo) {
        const st = targetOb.tasks.find(t => t.step_no === resolved.targetStepNo);
        if (st) chips.push(`<span class="px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 font-semibold">B${st.step_no}: ${st.title}</span>`);
      }
    }
    const activeObs = (typeof onboardingList !== "undefined" ? onboardingList : []).filter(o => !o.graduated).slice(0, 4);
    if (activeObs.length > 0 && !resolved?.targetOb) {
      suggHtml = `<div class="text-[10px] font-bold text-slate-400 uppercase tracking-wider pt-1">Chọn chuỗi Onboarding:</div>` +
        activeObs.map(o => {
          const nextStep = (o.tasks || []).find(t => !t.done);
          const brand = o.brand_name || o.merchant_name;
          const cmdText = nextStep ? `xong B${nextStep.step_no} ${brand}` : `xong B1 ${brand}`;
          return `<button type="button" onclick="setNlpCommand('${cmdText.replace(/'/g, "\\'")}')" class="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-teal-50 border border-slate-200/80 flex items-center justify-between gap-2 text-left text-xs transition"><span class="font-bold text-slate-800 truncate">${brand}</span><span class="text-[10px] text-teal-700 font-semibold shrink-0">${nextStep ? `B${nextStep.step_no}: ${nextStep.title.slice(0, 26)}...` : 'Sẵn sàng Go-Live'}</span></button>`;
        }).join("");
    }
  }
  // 4. Tạo Task / Thêm việc -> Hiện chip chọn nhanh hạn chót & đối tác gợi ý
  else if (/^(tạo\s*task|thêm\s*việc|tạo\s*việc|todo|nhiệm\s*vụ)\b/i.test(lower) || lower.includes("tạo task") || lower.includes("thêm việc")) {
    const dueInfo = parseOmnibarDueDate(val);
    const matchedMerchants = findMatchingMerchantsFromOmnibarText(val);
    const primaryMerchant = matchedMerchants[0] || null;
    chips.push(`<span class="px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 font-bold">📋 Tạo đầu việc mới</span>`);
    if (primaryMerchant) chips.push(`<span class="px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 font-bold">🏢 ${primaryMerchant.brand_name || primaryMerchant.name}</span>`);
    chips.push(`<span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold">📆 Hạn: ${dueInfo.label}</span>`);
    if (lower.includes("khẩn")) chips.push(`<span class="px-2 py-0.5 rounded-md bg-rose-100 text-rose-700 font-bold">Khẩn cấp</span>`);
    else if (lower.includes("cao") || lower.includes("gấp")) chips.push(`<span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold">Ưu tiên Cao</span>`);

    const partnerChips = (matchedMerchants.length > 0 ? matchedMerchants : (state?.merchants || [])).slice(0, 5)
      .map(m => `<button type="button" onclick="selectOmnibarPartner('${m.id}')" class="px-2 py-0.5 rounded bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200/70 font-bold transition">🏢 ${m.brand_name || m.name}</button>`)
      .join("");

    suggHtml = `
      <div class="space-y-1.5 pt-1 text-[10px]">
        ${partnerChips ? `<div class="flex flex-wrap items-center gap-1"><span class="text-slate-400 font-bold">Đối tác:</span>${partnerChips}</div>` : ""}
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="text-slate-400 font-bold">Hạn nhanh:</span>
          <button type="button" onclick="appendOmnibarText('hôm nay')" class="px-2 py-0.5 rounded bg-slate-100 hover:bg-teal-50 text-slate-700 font-bold transition">+ Hôm nay</button>
          <button type="button" onclick="appendOmnibarText('ngày mai')" class="px-2 py-0.5 rounded bg-slate-100 hover:bg-teal-50 text-slate-700 font-bold transition">+ Ngày mai</button>
          <button type="button" onclick="appendOmnibarText('tuần này')" class="px-2 py-0.5 rounded bg-slate-100 hover:bg-teal-50 text-slate-700 font-bold transition">+ Tuần này</button>
          <button type="button" onclick="appendOmnibarText('khẩn cấp')" class="px-2 py-0.5 rounded bg-slate-100 hover:bg-rose-50 text-rose-700 font-bold transition">+ Khẩn cấp</button>
        </div>
      </div>
    `;
  }
  // Mặc định: gợi ý thao tác nhanh + tìm kiếm đối tác, việc, hệ thống công ty
  else {
    chips.push(`<span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-medium">💡 Gợi ý: <strong>Tạo task [tên] ngày mai</strong> • <strong>xong task</strong> • <strong>xong B3</strong></span>`);
    const qNorm = norm(val);
    const matchedPartners = (state?.merchants || []).filter(m => norm(m.brand_name).includes(qNorm) || norm(m.name).includes(qNorm) || norm(m.alias).includes(qNorm) || norm(m.tax_code).includes(qNorm)).slice(0, 4);
    const matchedTasks = (state?.tasks || []).filter(t => t.stage !== "STAGE_DONE" && norm(t.title).includes(qNorm)).slice(0, 3);
    const matchedApps = (typeof getAllCompanyPortalApps === "function" ? getAllCompanyPortalApps() : []).filter(a => norm(a.name).includes(qNorm) || norm(a.desc).includes(qNorm) || norm(a.keywords).includes(qNorm)).slice(0, 3);
    const mccQuery = val.replace(/^mcc\s*/i, "").trim();
    const matchedMcc = (typeof searchStbMccGroups === "function" && (lower.startsWith("mcc") || /^\d{4}$/.test(qNorm)))
      ? searchStbMccGroups(mccQuery, "ALL").slice(0, 4)
      : [];
    const matchedToolRows = [];
    if (typeof switchFileToolTab === "function") {
      if (qNorm.includes("pdf") || qNorm.includes("nen")) {
        matchedToolRows.push(`<button type="button" onclick="navigateTo('FILE_TOOLS'); switchFileToolTab('PDF'); hideOmnibarPreview();" class="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-teal-50 border border-slate-200/80 flex items-center justify-between text-left text-xs transition"><span class="font-bold text-slate-800 truncate">📄 Nén File PDF (Hợp đồng / Scan)</span><span class="text-[10px] font-bold text-teal-700 shrink-0">Mở công cụ →</span></button>`);
      }
      if (qNorm.includes("anh") || qNorm.includes("nen") || qNorm.includes("img")) {
        matchedToolRows.push(`<button type="button" onclick="navigateTo('FILE_TOOLS'); switchFileToolTab('IMAGE'); hideOmnibarPreview();" class="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-teal-50 border border-slate-200/80 flex items-center justify-between text-left text-xs transition"><span class="font-bold text-slate-800 truncate">🖼️ Nén Ảnh Hàng Loạt (JPG / PNG / WebP)</span><span class="text-[10px] font-bold text-teal-700 shrink-0">Mở công cụ →</span></button>`);
      }
      if (qNorm.includes("vector") || qNorm.includes("logo") || qNorm === "ai" || qNorm.includes(".ai") || qNorm.includes("svg")) {
        matchedToolRows.push(`<button type="button" onclick="navigateTo('FILE_TOOLS'); switchFileToolTab('VECTOR'); hideOmnibarPreview();" class="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-teal-50 border border-slate-200/80 flex items-center justify-between text-left text-xs transition"><span class="font-bold text-slate-800 truncate">✨ Vector Hóa Logo (PNG/JPG → .AI / .SVG)</span><span class="text-[10px] font-bold text-teal-700 shrink-0">Mở công cụ →</span></button>`);
      }
    }
    const rows = [
      ...matchedToolRows,
      ...matchedMcc.map(g => `<button type="button" onclick="navigateTo('MCC'); quickSearchMccKeyword('${mccQuery.replace(/'/g, "\\'")}'); hideOmnibarPreview();" class="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-teal-50 border border-slate-200/80 flex items-center justify-between text-left text-xs transition"><span class="font-bold text-slate-800 truncate"><span class="font-mono text-teal-700">${g.code}</span> • ${g.mccName || 'MCC STB'} (${g.items.length} đối tác)</span><span class="text-[10px] font-bold text-teal-700 shrink-0">Mở MCC →</span></button>`),
      ...matchedPartners.map(m => `<button type="button" onclick="selectMerchant('${m.id}'); navigateTo('PROJECTS'); hideOmnibarPreview();" class="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-teal-50 border border-slate-200/80 flex items-center justify-between text-left text-xs transition"><span class="font-bold text-slate-800 truncate">🏢 ${m.brand_name || m.name} <span class="font-normal text-slate-500">• ${m.name}</span></span><span class="text-[10px] font-bold text-teal-700 shrink-0">Mở chuỗi →</span></button>`),
      ...matchedTasks.map(t => `<button type="button" onclick="completeTaskFromOmnibar('${t.id}')" class="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-teal-50 border border-slate-200/80 flex items-center justify-between text-left text-xs transition"><span class="font-bold text-slate-800 truncate">${t.title}</span><span class="text-[10px] font-bold text-teal-700 shrink-0">✓ Xong</span></button>`),
      ...matchedApps.map(a => `<a href="${a.url}" target="_blank" rel="noopener" onclick="hideOmnibarPreview()" class="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-teal-50 border border-slate-200/80 flex items-center justify-between text-left text-xs transition"><span class="font-bold text-slate-800 truncate">${a.name} <span class="font-normal text-slate-500">• ${a.desc}</span></span><span class="text-[10px] font-bold text-teal-700 shrink-0">Mở ↗</span></a>`)
    ];
    if (rows.length > 0) suggHtml = rows.join("");
  }

  // Luôn gợi ý Đường Dẫn Nội Bộ khớp từ khóa (kể cả khi trùng từ khóa bước SOP như "bm", "trả góp")
  const qNormPath = norm(val);
  if (qNormPath && typeof getAllLocalPaths === "function") {
    const matchedPaths = getAllLocalPaths().filter(p =>
      norm(p.name).includes(qNormPath) || norm(p.path).includes(qNormPath) || norm(p.note).includes(qNormPath) || norm(p.keywords).includes(qNormPath)
    ).slice(0, 4);
    if (matchedPaths.length > 0) {
      const pathRowsHtml = matchedPaths.map(p => {
        const encPath = encodeURIComponent(p.path);
        const encPass = p.password ? encodeURIComponent(p.password) : "";
        return `<div class="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-teal-50 border border-slate-200/80 flex items-center justify-between gap-2 text-left text-xs transition"><div class="min-w-0 flex-1"><div class="font-bold text-slate-800 truncate">📁 ${p.name}</div><div class="text-[10px] font-mono text-slate-500 truncate">${p.path}</div></div><div class="flex items-center gap-1 shrink-0">${encPass ? `<button type="button" onclick="copyLocalPathPassword('${encPass}')" class="px-2 py-1 rounded bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-bold">Pass</button>` : ""}<button type="button" onclick="copyLocalPathValue('${encPath}', '${p.name.replace(/'/g, "")}'); hideOmnibarPreview();" class="px-2 py-1 rounded bg-teal-600 hover:bg-teal-700 text-white text-[10px] font-bold">Copy Path</button></div></div>`;
      }).join("");
      suggHtml = pathRowsHtml + suggHtml;
    }
  }

  tokensEl.innerHTML = chips.join("");
  if (suggEl) suggEl.innerHTML = suggHtml;
  box.classList.remove("hidden");
}

async function handleCommandSubmit(e) {
  e.preventDefault();
  const input = document.getElementById("nlp-command-input");
  const rawCmd = input.value.trim();
  if (!rawCmd) {
    hideOmnibarPreview();
    return;
  }

  const detectedMst = typeof isTaxCodeLikeInput === "function" ? isTaxCodeLikeInput(rawCmd) : "";
  if (detectedMst) {
    handleOmnibarLivePreview(rawCmd);
    runOmnibarTaxLookup(detectedMst, "desktop");
    return;
  }

  hideOmnibarPreview();
  input.value = "";
  const batchSteps = parseOmnibarBatchCommands(rawCmd);
  if (batchSteps.length <= 1) {
    const single = batchSteps[0] || { cmd: rawCmd, merchant: null, project: null, dueInfo: null };
    await executeSingleOmnibarStep(single.cmd, single, false);
    return;
  }

  const summaries = [];
  for (const step of batchSteps) {
    const res = await executeSingleOmnibarStep(step.cmd, step, true);
    if (res) summaries.push(res);
  }
  showToast(`✓ Đã chạy ${batchSteps.length} tác vụ: ${summaries.join(" • ")}`);
}

async function executeSingleOmnibarStep(cmd, stepCtx, isBatch) {
  const lower = cmd.toLowerCase();

  // -0.5. LỆNH TRA CỨU MCC NHANH: "mcc <từ khóa>" / "tra cứu mcc <từ khóa>"
  if (/^(tra\s*cứu\s*mcc|mcc)\b/i.test(lower)) {
    const qMcc = cmd.replace(/^(tra\s*cứu\s*mcc|mcc)\s*/i, "").trim();
    if (typeof quickSearchMccKeyword === "function") quickSearchMccKeyword(qMcc);
    if (typeof navigateTo === "function" && !isBatch) navigateTo("MCC");
    return `MCC "${qMcc || "Tất cả"}"`;
  }

  // -0.4. LỆNH TẠM DỪNG / TIẾP TỤC SLA ONBOARDING
  if (/^(tạm\s*dừng\s*sla|pause\s*sla|tiếp\s*tục\s*sla|resume\s*sla)\b/i.test(lower)) {
    const isResume = /^(tiếp\s*tục\s*sla|resume\s*sla)\b/i.test(lower);
    const rest = cmd.replace(/^(tạm\s*dừng\s*sla|pause\s*sla|tiếp\s*tục\s*sla|resume\s*sla)\s*/i, "").trim();
    const targetOb = (typeof findOnboardingByBrandOrName === "function" ? findOnboardingByBrandOrName(rest) : null)
      || (typeof onboardingList !== "undefined" ? (onboardingList.find(o => o.id === activeOnboardingId) || onboardingList.find(o => !o.graduated)) : null);
    if (targetOb) {
      if (isResume) {
        targetOb.sla_paused_at = "";
        targetOb.sla_paused_reason = "";
        targetOb.sla_pause_owner = "";
      } else {
        targetOb.sla_paused_at = new Date().toISOString();
        targetOb.sla_pause_owner = "Đối tác";
        targetOb.sla_paused_reason = rest || "Chờ phản hồi từ đối tác";
      }
      if (typeof saveOnboardingStorage === "function") saveOnboardingStorage();
      if (typeof renderOnboardingView === "function") renderOnboardingView();
      if (!isBatch && typeof navigateTo === "function") navigateTo("ONBOARDING");
      if (!isBatch && typeof showToast === "function") {
        showToast(isResume ? `✓ Đã tiếp tục SLA cho ${targetOb.merchant_name}` : `⏸ Đã tạm dừng SLA cho ${targetOb.merchant_name}`);
      }
      return `${isResume ? "Tiếp tục" : "Tạm dừng"} SLA ${targetOb.merchant_name}`;
    }
  }

  // 0. LỆNH GO LIVE TỰ ĐỘNG: "go live [Tên thương hiệu / Tên đối tác]"
  if (/^(go\s*-?\s*live|golive|bàn giao)\b/i.test(lower)) {
    const qName = cmd.replace(/^(go\s*-?\s*live|golive|bàn giao)\s*/i, "").trim();
    executeAutoGoLiveByName(qName);
    return;
  }

  // 0-CUSTOM. KIỂM TRA LỆNH TẮT DO NGƯỜI DÙNG TỰ TẠO TRONG MỤC TỰ ĐỘNG HÓA
  if (typeof customAutomationRules !== "undefined" && Array.isArray(customAutomationRules)) {
    const matchedCmdRule = customAutomationRules.find(r =>
      r.enabled && r.trigger === "COMMAND" && r.keyword && lower.startsWith(r.keyword.toLowerCase().trim())
    );
    if (matchedCmdRule) {
      const argText = cmd.slice(matchedCmdRule.keyword.trim().length).trim();
      if (matchedCmdRule.action === "COMPLETE_AND_GRADUATE") {
        executeAutoGoLiveByName(argText);
      } else {
        executeSingleAutomationRule(matchedCmdRule, { title: argText || cmd, pic: "Bryan" }, true);
      }
      return;
    }
  }

  // 0A. TỰ ĐỘNG HÓA ONBOARDING SOP: "Triển khai mới [Pháp nhân] và [Thương hiệu] kênh [Kênh]"
  if (lower.includes("triển khai mới") || lower.includes("onboard mới") || lower.includes("onboarding mới")) {
    const { merchantName, brandName, channelKey } = parseNewOnboardingOmnibarCommand(cmd);

    const tasks = generateSopTasks(channelKey, 0);
    const newOb = {
      id: "ob-" + Date.now().toString().slice(-5),
      merchant_name: merchantName,
      brand_name: brandName,
      channel: channelKey,
      total_steps: tasks.length,
      tasks: tasks
    };

    onboardingList.unshift(newOb);
    activeOnboardingId = newOb.id;
    saveOnboardingStorage();
    if (!isBatch) {
      navigateTo("ONBOARDING");
      showToast(`✓ Đã tạo Onboarding "${brandName}" (${merchantName} • ${SOP_CHANNELS[channelKey].label})!`);
    }
    return `Onboarding ${brandName}`;
  }

  // 0B. TỰ ĐỘNG TICK XONG TỚI BƯỚC ONBOARDING (ATTIO CONTEXT & ROLLUP ENGINE)
  const attioPrecheck = typeof resolveAttioCommandTarget === "function" ? resolveAttioCommandTarget(cmd) : null;
  const hasOnboardingDoneCue = /\b(xong|hoàn thành|done|đã duyệt|duyệt|đã trình|đã gửi|đã làm|tới)\b/i.test(lower) || /\bb\d{1,2}\b/i.test(lower) || /\bbước\s*\d{1,2}\b/i.test(lower) || (attioPrecheck && attioPrecheck.targetStepNo !== null);
  if (hasOnboardingDoneCue && !lower.includes("tạo task") && !lower.includes("khẩn cấp") && !lower.includes("blocker") && !isOmnibarMeetingCommand(cmd)) {
    const resolved = attioPrecheck || { targetOb: null, targetStepNo: null };
    if (resolved.targetOb && resolved.targetStepNo) {
      const targetOb = resolved.targetOb;
      const targetStep = resolved.targetStepNo;
      const beforeSnap = {
        obId: targetOb.id,
        tasks: JSON.parse(JSON.stringify(targetOb.tasks)),
        project_start_date: targetOb.project_start_date || null,
        current_stage: targetOb.current_stage || "LEGAL_AND_CMS",
        progress_rate: targetOb.progress_rate || 0,
        completed_steps: targetOb.completed_steps || 0
      };
      const ev = typeof mutateAttioDeploymentStep === "function"
        ? mutateAttioDeploymentStep(targetOb, targetStep, cmd)
        : null;

      activeOnboardingId = targetOb.id;
      saveOnboardingStorage();
      updateAllKpis();
      navigateTo("ONBOARDING");

      const stepTitle = ev?.data?.updated_step?.title || `Bước ${targetStep}`;
      const msgText = `Đã hoàn tất B${targetStep} (${stepTitle}) cho ${targetOb.merchant_name}.`;
      if (typeof pushUndoAction === "function") {
        pushUndoAction({
          module: "DEPLOYMENT_STEP",
          action_type: "COMPLETE",
          entity_id: `${targetOb.id}_B${targetStep}`,
          display_label: `B${targetStep} (${stepTitle})`,
          context_label: targetOb.merchant_name,
          before: beforeSnap,
          after: { obId: targetOb.id, tasks: targetOb.tasks, project_start_date: targetOb.project_start_date, current_stage: targetOb.current_stage, progress_rate: targetOb.progress_rate, completed_steps: targetOb.completed_steps },
          toastMessage: msgText
        });
      } else {
        showToast(msgText);
      }
      if (typeof addNotificationLog === "function") {
        addNotificationLog(`[Attio Automation] ${msgText}`);
      }

      const is100 = targetOb.tasks.length > 0 && targetOb.tasks.every(item => item.status === "DONE");
      if (is100 && !targetOb.graduated) {
        setTimeout(() => openGraduateModal(targetOb.id), 450);
      }
      return;
    }
  }

  // 1. Chuyển nhanh workspace @merchant
  if (lower.startsWith("@")) {
    const tag = lower.split(" ")[0];
    const m = state.merchants.find(item => item.alias.toLowerCase() === tag);
    if (m) {
      selectMerchant(m.id);
      navigateTo("PROJECTS");
      showToast(`✓ Đã chuyển sang không gian đối tác ${m.name}`);
      return;
    }
  }

  // 2. Kích hoạt Blocker (Chỉ chạy khi KHÔNG phải lệnh Tạo task / Xong task)
  const isTaskCmd = /^(tạo\s*task|thêm\s*việc|tạo\s*việc|todo|nhiệm\s*vụ|xong|hoàn thành|done)\b/i.test(lower);
  if (!isTaskCmd && (lower.includes("khẩn cấp") || lower.includes("blocker") || lower.includes("lỗi ip"))) {
    const matched = findPartnerProjectFromOmnibarText(cmd);
    let matchedProj = matched.project || state.projects[0];

    if (matchedProj) {
      matchedProj.is_blocked = true;
      matchedProj.blocker_reason = cmd.replace(/@\w+/g, '').replace(/khẩn cấp/gi, '').trim() || "Vướng mắc tiến độ cam kết";
      matchedProj.blocker_owner = "Đội ngũ Đối tác";

      postDataToGoogleSheets({
        action: "UPDATE_BLOCKER",
        project_id: matchedProj.id,
        is_blocked: true,
        blocker_reason: matchedProj.blocker_reason,
        blocker_owner: matchedProj.blocker_owner
      });

      renderMerchantWorkspaceBody();
      updateAllKpis();
      showToast(`✓ Antigravity AI đã gắn cờ Blocker cho ${matchedProj.title}`);
      return;
    }
  }

  // 2B. Tạo Lịch Họp / Lịch Hẹn Nhanh Qua NLP (VD: "ngày mốt hẹn với Vietcombank lúc 2h")
  if (isOmnibarMeetingCommand(cmd)) {
    const parsedMeet = parseOmnibarMeetingCommand(cmd);
    const meetDate = parsedMeet.dateIso;
    const meetTime = parsedMeet.time;
    const matchedPartner = parsedMeet.partner;
    const meetTitle = parsedMeet.title;

    state.meetings.push({
      id: "mt-" + Date.now().toString().slice(-4),
      date: meetDate,
      time: meetTime,
      title: meetTitle,
      partner: matchedPartner,
      attendees: "Bryan" + (matchedPartner ? ", Đại diện " + matchedPartner : "")
    });
    saveStateStorage();

    // Cập nhật tháng & ngày đang chọn trên Lịch Calendar rồi chuyển sang xem ngay
    const dParts = meetDate.split("-");
    if (dParts.length === 3) {
      calYear = parseInt(dParts[0], 10);
      calMonth = parseInt(dParts[1], 10) - 1;
      selectedCalendarDate = meetDate;
    }

    renderDashboardMeetings();
    if (!isBatch) navigateTo("CALENDAR");
    const vnDate = `${dParts[2]}/${dParts[1]}/${dParts[0]}`;
    if (!isBatch) showToast(`✓ Đã thêm vào Lịch: "${meetTitle}" lúc ${meetTime} ngày ${vnDate}!`);
    return `Lịch "${meetTitle}" (${vnDate})`;
  }

  // 2.5 Hoàn thành nhanh Task: "xong task [tên]" / "xong việc [tên]"
  if (/^(xong|hoàn thành|done)\s+(task|việc|nhiệm vụ|todo)\b/i.test(lower)) {
    const qTitle = cmd.replace(/^(xong|hoàn thành|done)\s+(task|việc|nhiệm vụ|todo)\s*/i, "").trim();
    const matched = findMatchingOpenTask(qTitle);
    if (matched && typeof toggleTaskDone === "function") {
      toggleTaskDone(matched.id);
      if (!isBatch) showToast(`✓ Đã hoàn thành nhiệm vụ: "${matched.title}"`);
      return `Xong "${matched.title}"`;
    } else {
      if (!isBatch) showToast(`Không tìm thấy đầu việc đang mở khớp với "${qTitle}".`);
      return null;
    }
  }

  // 3. Tạo Task mới
  if (/^(tạo\s*task|thêm\s*việc|tạo\s*việc|todo|nhiệm\s*vụ)\b/i.test(lower) || lower.includes("tạo task") || lower.includes("thêm việc") || lower.includes("task") || lower.includes("họp")) {
    const matched = (stepCtx && stepCtx.merchant) ? { merchant: stepCtx.merchant, project: stepCtx.project } : findPartnerProjectFromOmnibarText(cmd);
    let matchedProj = matched.project || state.projects.find(p => p.merchant_id === activeMerchantId) || state.projects[0];

    let taskType = matched.merchant ? "COMMERCIAL" : "PERSONAL";
    if (lower.includes("kỹ thuật") || lower.includes("test") || lower.includes("ip") || lower.includes("webhook")) taskType = "TECH_DELIVERY";

    const dueInfo = (stepCtx && stepCtx.dueInfo) ? stepCtx.dueInfo : parseOmnibarDueDate(cmd);
    const ownerName = (document.getElementById("sidebar-user-name")?.textContent || "Bryan").trim();
    const cleanTitle = cmd
      .replace(/^(tạo\s*task|thêm\s*việc|tạo\s*việc|todo|nhiệm\s*vụ)\s*/i, "")
      .replace(/\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/g, "")
      .replace(/\b(hôm nay|ngày mai|tuần này|khẩn cấp|gấp|ngay lúc đó|cùng lúc đó|lúc đó)\b/gi, "")
      .replace(/\s+/g, " ")
      .trim() || cmd;

    const newTask = {
      id: "TASK-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
      type: taskType,
      project_id: matchedProj ? matchedProj.id : "",
      title: cleanTitle,
      owner: ownerName,
      pic: ownerName,
      stage: "STAGE_TODO",
      priority: lower.includes("khẩn") ? "KHẨN CẤP" : ((lower.includes("cao") || lower.includes("gấp")) ? "CAO" : "TRUNG BÌNH"),
      due_date: dueInfo.iso,
      is_overdue: false,
      created_at: new Date().toISOString()
    };

    const beforeTasks = JSON.parse(JSON.stringify(state.tasks));
    state.tasks.unshift(newTask);
    saveStateStorage();
    if (typeof runAutomationRules === "function") {
      runAutomationRules("TASK_CREATED", { title: newTask.title, project_id: newTask.project_id, pic: newTask.pic, taskObj: newTask });
    }
    postDataToGoogleSheets({ action: "CREATE_TASK", ...newTask });

    updateAllKpis();
    renderDashboardQuickTasks();
    renderTasksMainView();
    renderMerchantWorkspaceBody();
    if (!isBatch) {
      if (typeof pushUndoAction === "function") {
        pushUndoAction({
          module: "TODO",
          action_type: "CREATE",
          entity_id: newTask.id,
          display_label: newTask.title,
          before: { tasks: beforeTasks },
          after: { tasks: state.tasks },
          toastMessage: `Đã thêm việc mới (${dueInfo.label}): "${newTask.title}".`
        });
      } else {
        showToast(`Đã thêm việc mới (${dueInfo.label}): "${newTask.title}".`);
      }
    }
    return `Task "${newTask.title}" (${dueInfo.label})`;
  }

  if (!isBatch) showToast(`ℹ Đã ghi nhận lệnh: "${cmd}"`);
  return cmd;
}

