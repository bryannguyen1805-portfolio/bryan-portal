// 1-Click Partner Status Snapshot & Renewal Nudge
// ============================================================================
// 1-CLICK PARTNER STATUS SNAPSHOT & RENEWAL NUDGE (ZALO / EMAIL)
// ============================================================================
let _merchantReportState = { merchantId: null, tab: "ZALO", drafts: null };

function buildMerchantStatusDrafts(merchantId) {
  const m = state.merchants.find(item => item.id === merchantId);
  if (!m) return null;

  const activeProjects = state.projects.filter(p => p.merchant_id === merchantId && !p.is_archived);
  const projectIds = activeProjects.map(p => p.id);
  const allTasks = state.tasks.filter(t => projectIds.includes(t.project_id));
  const openTasks = allTasks.filter(t => t.stage !== "STAGE_DONE");
  const doneTasks = allTasks.filter(t => t.stage === "STAGE_DONE");
  const overdueTasks = openTasks.filter(t => t.is_overdue);
  const blockedProjects = activeProjects.filter(p => p.is_blocked);

  const primaryContact = Array.isArray(m.contacts) && m.contacts.length > 0 ? m.contacts[0] : null;
  const contactName = primaryContact && primaryContact.name ? primaryContact.name : "Anh/Chị";
  const brandLabel = m.brand_name || m.name;

  const avgProgress = activeProjects.length > 0
    ? Math.round(activeProjects.reduce((acc, p) => acc + (Number(p.progress) || 0), 0) / activeProjects.length)
    : 0;

  let daysLeft = null;
  let expiryVi = "";
  if (m.contract_expiry_date) {
    const parts = m.contract_expiry_date.split("-");
    if (parts.length === 3) {
      expiryVi = `${parts[2]}/${parts[1]}/${parts[0]}`;
      const expDate = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      const now = new Date();
      const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      daysLeft = Math.round((expDate - todayMid) / 86400000);
    }
  }

  const projectLines = activeProjects.length > 0
    ? activeProjects.map(p => `- ${p.title}: ${p.progress || 0}% (${p.milestone_name || "Đang triển khai"})${p.is_blocked ? " [Đang vướng mắc: " + (p.blocker_reason || "Cần xử lý") + "]" : ""}`).join("\n")
    : "- Chưa có dự án triển khai đang mở.";

  const nextTaskLines = openTasks.slice(0, 4).map(t => `- ${t.title}${t.due_date ? " (Hạn: " + t.due_date.split("-").reverse().join("/") + ")" : ""}`).join("\n");

  const zaloStatus = [
    `Chào ${contactName}, em gửi ${brandLabel} cập nhật nhanh tiến độ triển khai hôm nay ạ:`,
    ``,
    `• Tiến độ chung: ${avgProgress}% (${activeProjects.length} đầu mối dự án đang chạy)`,
    `• Đã xong: ${doneTasks.length} đầu việc | Còn lại: ${openTasks.length} đầu việc${overdueTasks.length > 0 ? ` (${overdueTasks.length} việc cần ưu tiên gấp)` : ""}`,
    blockedProjects.length > 0 ? `• Điểm cần phối hợp: ${blockedProjects.map(p => p.blocker_reason || p.title).join("; ")}` : `• Tình trạng: Đang bám sát kế hoạch, chưa có vướng mắc.`,
    nextTaskLines ? `\nCác việc tiếp theo:\n${nextTaskLines}` : "",
    expiryVi && daysLeft !== null && daysLeft <= 30 ? `\nLưu ý nhỏ: Hợp đồng hiện tại của ${brandLabel} đến hạn ngày ${expiryVi} (còn ${daysLeft} ngày), team mình sắp xếp trao đổi gia hạn sớm giúp em nhé!` : "",
    `\nAnh/Chị xem qua có cần điều chỉnh ưu tiên nào nhắn em hỗ trợ ngay nhé ạ!`
  ].filter(Boolean).join("\n");

  const emailSubject = `[Cập nhật tiến độ] ${brandLabel} - Tiến độ đạt ${avgProgress}% (${openTasks.length} đầu việc đang mở)`;
  const emailBody = [
    `Kính gửi ${contactName} và Quý đối tác ${m.name},`,
    ``,
    `Em xin phép gửi bản tổng hợp tiến độ triển khai dự án của ${brandLabel} tính đến hôm nay:`,
    ``,
    `1. Tổng quan dự án (${activeProjects.length} dự án đang hoạt động - Trung bình ${avgProgress}%):`,
    projectLines,
    ``,
    `2. Tình hình đầu việc:`,
    `- Đã hoàn thành: ${doneTasks.length} đầu việc`,
    `- Đang thực hiện: ${openTasks.length} đầu việc${overdueTasks.length > 0 ? ` (trong đó ${overdueTasks.length} việc quá hạn cần ưu tiên)` : ""}`,
    nextTaskLines ? `\nCác đầu việc ưu tiên sắp tới:\n${nextTaskLines}` : "",
    blockedProjects.length > 0 ? `\n3. Nội dung cần đối tác phối hợp tháo gỡ:\n${blockedProjects.map(p => `- ${p.title}: ${p.blocker_reason || "Cần xác nhận thông tin"}`).join("\n")}` : "",
    expiryVi ? `\nThông tin hợp đồng: Ngày hết hạn dự kiến ${expiryVi}${daysLeft !== null ? ` (còn ${daysLeft} ngày)` : ""}.` : "",
    ``,
    `Trân trọng,`,
    `Đội ngũ Triển khai & Vận hành BPortal`
  ].filter(Boolean).join("\n");

  const renewalNudge = expiryVi
    ? [
        `Chào ${contactName},`,
        ``,
        `Em gửi thông tin nhắc nhẹ lịch gia hạn hợp đồng của ${brandLabel}:`,
        `• Ngày hết hạn hợp đồng hiện tại: ${expiryVi}${daysLeft !== null ? (daysLeft < 0 ? ` (đã quá hạn ${Math.abs(daysLeft)} ngày)` : ` (còn ${daysLeft} ngày)`) : ""}`,
        `• Tiến độ vận hành hiện tại: ${avgProgress}% (${activeProjects.length} dự án đang chạy)`,
        ``,
        `Để không gián đoạn vận hành và đối soát cho ${brandLabel}, anh/chị cho em xin lịch trao đổi ngắn trong tuần này để bên em chuẩn bị phụ lục gia hạn sớm nhé ạ.`
      ].join("\n")
    : `Chưa có ngày hết hạn hợp đồng cho ${brandLabel}.\n\nAnh/Chị có thể bấm vào mục "Hạn HĐ" ngay trên thẻ đối tác để nhập ngày hết hạn, hệ thống sẽ tự soạn sẵn tin nhắn nhắc gia hạn trước 30 ngày.`;

  return {
    merchant: m,
    daysLeft,
    expiryVi,
    isRenewalUrgent: daysLeft !== null && daysLeft <= 30,
    zaloStatus,
    emailSubject,
    emailBody,
    renewalNudge
  };
}

function ensureMerchantReportModal() {
  if (document.getElementById("modal-merchant-report")) return;
  const wrapper = document.createElement("div");
  wrapper.id = "modal-merchant-report";
  wrapper.className = "hidden fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4";
  wrapper.innerHTML = `
    <div class="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto space-y-4">
      <div class="flex items-center justify-between pb-3 border-b border-slate-100">
        <div>
          <h3 id="mr-modal-title" class="text-base font-bold text-slate-900">Báo Cáo Nhanh Đối Tác</h3>
          <p id="mr-modal-sub" class="text-xs text-slate-500 mt-0.5">Soạn sẵn từ dữ liệu thực tế — chỉnh sửa nếu cần rồi bấm Copy 1 chạm.</p>
        </div>
        <button type="button" onclick="closeMerchantReportModal()" aria-label="Đóng hộp thoại báo cáo" class="text-slate-400 hover:text-slate-600 p-1">
          <i data-lucide="x" class="w-5 h-5"></i>
        </button>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <button type="button" id="mr-tab-ZALO" onclick="switchMerchantReportTab('ZALO')" class="px-3 py-1.5 rounded-full text-xs font-bold bg-teal-600 text-white transition">Tin nhắn Zalo</button>
        <button type="button" id="mr-tab-EMAIL" onclick="switchMerchantReportTab('EMAIL')" class="px-3 py-1.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition">Email Báo Cáo</button>
        <button type="button" id="mr-tab-RENEWAL" onclick="switchMerchantReportTab('RENEWAL')" class="px-3 py-1.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition">Nhắc Gia Hạn HĐ</button>
      </div>

      <div id="mr-email-subject-wrap" class="hidden space-y-1">
        <label for="mr-email-subject" class="block text-xs font-bold text-slate-700">Tiêu đề Email</label>
        <input id="mr-email-subject" type="text" class="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 outline-none focus:border-teal-500">
      </div>

      <div class="space-y-1">
        <label for="mr-body-textarea" class="block text-xs font-bold text-slate-700">Nội dung gửi đối tác (có thể sửa trực tiếp)</label>
        <textarea id="mr-body-textarea" rows="10" class="w-full p-3 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-800 leading-relaxed outline-none focus:border-teal-500"></textarea>
      </div>

      <div class="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
        <button type="button" onclick="closeMerchantReportModal()" class="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700">Đóng</button>
        <button type="button" onclick="copyMerchantReportContent()" class="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs">
          <i data-lucide="copy" class="w-3.5 h-3.5"></i>
          <span>Copy Nội Dung</span>
        </button>
      </div>
    </div>
  `;
  document.body.appendChild(wrapper);
}

function openMerchantReportModal(merchantId, initialTab) {
  const drafts = buildMerchantStatusDrafts(merchantId);
  if (!drafts) return;
  ensureMerchantReportModal();

  _merchantReportState = {
    merchantId,
    tab: initialTab || (drafts.isRenewalUrgent ? "RENEWAL" : "ZALO"),
    drafts
  };

  const titleEl = document.getElementById("mr-modal-title");
  if (titleEl) titleEl.textContent = `Báo Cáo Nhanh • ${drafts.merchant.brand_name || drafts.merchant.name}`;

  const renewalBtn = document.getElementById("mr-tab-RENEWAL");
  if (renewalBtn) {
    renewalBtn.textContent = drafts.isRenewalUrgent
      ? `Nhắc Gia Hạn HĐ (Còn ${drafts.daysLeft}d)`
      : "Nhắc Gia Hạn HĐ";
  }

  switchMerchantReportTab(_merchantReportState.tab);
  document.getElementById("modal-merchant-report").classList.remove("hidden");
  if (typeof lucide !== "undefined") lucide.createIcons();
}

function switchMerchantReportTab(tab) {
  _merchantReportState.tab = tab;
  const drafts = _merchantReportState.drafts;
  if (!drafts) return;

  ["ZALO", "EMAIL", "RENEWAL"].forEach(k => {
    const btn = document.getElementById(`mr-tab-${k}`);
    if (!btn) return;
    if (k === tab) {
      btn.className = "px-3 py-1.5 rounded-full text-xs font-bold bg-teal-600 text-white transition";
    } else {
      btn.className = "px-3 py-1.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition";
    }
  });

  const subjWrap = document.getElementById("mr-email-subject-wrap");
  const subjInput = document.getElementById("mr-email-subject");
  const bodyEl = document.getElementById("mr-body-textarea");

  if (tab === "EMAIL") {
    if (subjWrap) subjWrap.classList.remove("hidden");
    if (subjInput) subjInput.value = drafts.emailSubject;
    if (bodyEl) bodyEl.value = drafts.emailBody;
  } else if (tab === "RENEWAL") {
    if (subjWrap) subjWrap.classList.add("hidden");
    if (bodyEl) bodyEl.value = drafts.renewalNudge;
  } else {
    if (subjWrap) subjWrap.classList.add("hidden");
    if (bodyEl) bodyEl.value = drafts.zaloStatus;
  }
}

function copyMerchantReportContent() {
  const bodyEl = document.getElementById("mr-body-textarea");
  const subjInput = document.getElementById("mr-email-subject");
  if (!bodyEl) return;

  let text = bodyEl.value;
  if (_merchantReportState.tab === "EMAIL" && subjInput && subjInput.value.trim()) {
    text = `Tiêu đề: ${subjInput.value.trim()}\n\n${text}`;
  }

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      showToast("Đã copy nội dung báo cáo gửi đối tác!");
    }).catch(() => {
      showToast("Không thể truy cập clipboard, vui lòng copy thủ công.", true);
    });
  } else {
    bodyEl.select();
    document.execCommand("copy");
    showToast("Đã copy nội dung báo cáo gửi đối tác!");
  }
}

function closeMerchantReportModal() {
  const modal = document.getElementById("modal-merchant-report");
  if (modal) modal.classList.add("hidden");
}
