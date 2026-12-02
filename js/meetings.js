// Dashboard Meetings & MOM Module
function renderDashboardMeetings() {
  const container = document.getElementById("dash-meetings-list");
  if (!container) return;

  const todayIso = typeof getIsoDateOffset === "function" ? getIsoDateOffset(0) : new Date().toISOString().slice(0, 10);
  const todayMeetings = (state.meetings || []).filter(mt => !mt.date || mt.date === todayIso);
  if (todayMeetings.length === 0) {
    container.innerHTML = `
      <div class="p-6 text-center rounded-2xl bg-slate-50/80 border border-slate-200/70 space-y-1.5">
        <div class="text-xs font-bold text-slate-600 flex items-center justify-center gap-1.5"><i data-lucide="calendar-check-2" class="w-3.5 h-3.5 text-teal-600"></i><span>Hôm nay chưa có lịch họp nào</span></div>
        <div class="text-[11px] text-slate-600">Không gian yên tĩnh tuyệt vời để tập trung xử lý việc sâu! Bấm <b>+ Thêm lịch</b> nếu cần đặt hẹn.</div>
      </div>
    `;
    return;
  }

  container.innerHTML = todayMeetings.map((mt, idx) => `
    <div class="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-start justify-between gap-2 group">
      <div class="min-w-0">
        <div class="flex items-center space-x-2">
          <span class="px-2 py-0.5 text-[10px] font-extrabold rounded ${idx % 2 === 0 ? 'bg-teal-100 text-teal-800' : 'bg-amber-100 text-amber-800'} shrink-0">${mt.time}</span>
          <span class="text-xs font-bold text-slate-800 truncate">${mt.title}</span>
        </div>
        <div class="text-[11px] text-slate-500 mt-1 truncate">${mt.partner ? mt.partner + ' • ' : ''}${mt.attendees || 'Bryan'}</div>
      </div>
      <div class="flex items-center space-x-1 shrink-0">
        ${mt.meeting_url
          ? `<a href="${mt.meeting_url}" target="_blank" rel="noopener" class="p-1.5 text-teal-700 hover:bg-teal-100 rounded-lg transition" title="Mở phòng họp trực tuyến"><i data-lucide="video" class="w-4 h-4"></i></a>`
          : `<button onclick="openEditMeetingModal('${mt.id}')" class="p-1.5 text-slate-400 hover:text-teal-700 hover:bg-teal-50 rounded-lg transition" title="Thêm link phòng họp"><i data-lucide="video" class="w-4 h-4"></i></button>`
        }
        <button onclick="openEditMeetingModal('${mt.id}')" class="p-1.5 text-slate-400 hover:text-teal-700 rounded-lg transition opacity-0 group-hover:opacity-100" title="Sửa lịch & Biên bản"><i data-lucide="edit-3" class="w-3.5 h-3.5"></i></button>
        <button onclick="deleteMeeting('${mt.id}')" class="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg transition opacity-0 group-hover:opacity-100" title="Xóa lịch"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
      </div>
    </div>
  `).join('');
  lucide.createIcons();
}

function parseMeetingMinutesRange(timeStr) {
  const m = String(timeStr || "").match(/(\d{1,2}):(\d{2})(?:\s*-\s*(\d{1,2}):(\d{2}))?/);
  if (!m) return null;
  const start = parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
  const end = m[3] ? (parseInt(m[3], 10) * 60 + parseInt(m[4], 10)) : (start + 60);
  return { start, end: Math.max(start + 15, end) };
}

function findConflictingMeetings(dateStr, timeStr, excludeId) {
  const targetRange = parseMeetingMinutesRange(timeStr);
  if (!dateStr || !targetRange) return [];
  return (state.meetings || []).filter(m => {
    if (!m || m.id === excludeId || m.date !== dateStr) return false;
    const r = parseMeetingMinutesRange(m.time);
    if (!r) return false;
    return targetRange.start < r.end && r.start < targetRange.end;
  });
}

function checkMeetingConflictPreview() {
  const warnEl = document.getElementById("meet-conflict-warning");
  if (!warnEl) return;
  const id = document.getElementById("meet-id-hidden")?.value || "";
  const date = document.getElementById("meet-date")?.value || "";
  const time = document.getElementById("meet-time")?.value || "";
  const conflicts = findConflictingMeetings(date, time, id);
  if (conflicts.length > 0) {
    warnEl.textContent = `Lưu ý trùng khung giờ với ${conflicts.length} lịch khác: "${conflicts[0].title}" (${conflicts[0].time}).`;
    warnEl.classList.remove("hidden");
  } else {
    warnEl.classList.add("hidden");
    warnEl.textContent = "";
  }
}

const STANDARD_MOM_TEMPLATE = [
  "TÓM TẮT CUỘC HỌP:",
  "- Mục tiêu & nội dung chính đã trao đổi...",
  "",
  "QUYẾT ĐỊNH ĐÃ CHỐT:",
  "- ...",
  "",
  "ĐẦU VIỆC PHÁT SINH:",
  "- Gửi checklist hồ sơ KYC cho đối tác [PIC: Bryan] [Hạn: 05/12/2026] [Ưu tiên: CAO]",
  "- Đối tác xác nhận danh sách chi nhánh triển khai [PIC: Đối tác] [Hạn: 07/12/2026] [Đối tác]"
].join("\n");

function applyMeetingAgendaPreset(force) {
  const momEl = document.getElementById("meet-mom-notes");
  if (!momEl) return;
  const current = (momEl.value || "").trim();
  if (force || !current) {
    momEl.value = STANDARD_MOM_TEMPLATE;
    if (force && typeof showToast === "function") {
      showToast("Đã chèn mẫu Biên bản họp (MoM) chuẩn!");
    }
  }
}

function openNewMeetingModal(presetDate) {
  const prefs = typeof getUserNotifPrefs === "function" ? getUserNotifPrefs() : { defaultMeetingReminder: "15", channels: { bell: true, popup: true, email: true } };
  const titleHead = document.getElementById("modal-meeting-title-text");
  if (titleHead) titleHead.textContent = "Thêm Lịch Họp Mới";
  const idEl = document.getElementById("meet-id-hidden");
  if (idEl) idEl.value = "";
  document.getElementById("meet-title").value = "";
  const typeEl = document.getElementById("meet-type");
  if (typeEl) typeEl.value = "KICKOFF";
  document.getElementById("meet-date").value = presetDate || (typeof getIsoDateOffset === "function" ? getIsoDateOffset(0) : new Date().toISOString().slice(0, 10));
  document.getElementById("meet-time").value = "10:00 - 11:00";
  document.getElementById("meet-partner").value = "";
  document.getElementById("meet-attendees").value = "";
  const urlEl = document.getElementById("meet-url");
  if (urlEl) urlEl.value = "";
  const momEl = document.getElementById("meet-mom-notes");
  if (momEl) momEl.value = "";
  document.getElementById("meet-mom-section")?.classList.add("hidden");
  document.getElementById("btn-meet-mom-to-tasks")?.classList.add("hidden");
  const remSel = document.getElementById("meet-reminder-select");
  if (remSel) remSel.value = String(prefs.defaultMeetingReminder || "15");
  const chBell = document.getElementById("meet-ch-bell");
  const chPopup = document.getElementById("meet-ch-popup");
  const chEmail = document.getElementById("meet-ch-email");
  if (chBell) chBell.checked = prefs.channels?.bell !== false;
  if (chPopup) chPopup.checked = prefs.channels?.popup !== false;
  if (chEmail) chEmail.checked = prefs.channels?.email !== false;
  checkMeetingConflictPreview();
  document.getElementById("modal-new-meeting").classList.remove("hidden");
}

function openEditMeetingModal(mtId) {
  const mt = (state.meetings || []).find(m => m.id === mtId);
  if (!mt) return;
  const titleHead = document.getElementById("modal-meeting-title-text");
  if (titleHead) titleHead.textContent = "Chỉnh Sửa Lịch Họp & Biên Bản";
  const idEl = document.getElementById("meet-id-hidden");
  if (idEl) idEl.value = mt.id;
  document.getElementById("meet-title").value = mt.title || "";
  const typeEl = document.getElementById("meet-type");
  if (typeEl) typeEl.value = mt.meeting_type || "KICKOFF";
  document.getElementById("meet-date").value = mt.date || (typeof getIsoDateOffset === "function" ? getIsoDateOffset(0) : new Date().toISOString().slice(0, 10));
  document.getElementById("meet-time").value = mt.time || "10:00 - 11:00";
  document.getElementById("meet-partner").value = mt.partner || "";
  document.getElementById("meet-attendees").value = mt.attendees || "Bryan";
  const urlEl = document.getElementById("meet-url");
  if (urlEl) urlEl.value = mt.meeting_url || "";
  const momEl = document.getElementById("meet-mom-notes");
  if (momEl) momEl.value = mt.mom_notes || "";
  document.getElementById("meet-mom-section")?.classList.remove("hidden");
  document.getElementById("btn-meet-mom-to-tasks")?.classList.remove("hidden");

  const prefs = typeof getUserNotifPrefs === "function" ? getUserNotifPrefs() : { defaultMeetingReminder: "15", channels: { bell: true, popup: true, email: true } };
  const remSel = document.getElementById("meet-reminder-select");
  if (remSel) remSel.value = String(mt.reminder_minutes !== undefined && mt.reminder_minutes !== "" ? mt.reminder_minutes : (prefs.defaultMeetingReminder || "15"));
  const chArr = String(mt.notify_channels || "").split(",").filter(Boolean);
  const chBell = document.getElementById("meet-ch-bell");
  const chPopup = document.getElementById("meet-ch-popup");
  const chEmail = document.getElementById("meet-ch-email");
  if (chBell) chBell.checked = chArr.length ? chArr.includes("bell") : (prefs.channels?.bell !== false);
  if (chPopup) chPopup.checked = chArr.length ? chArr.includes("popup") : (prefs.channels?.popup !== false);
  if (chEmail) chEmail.checked = chArr.length ? chArr.includes("email") : (prefs.channels?.email !== false);
  checkMeetingConflictPreview();
  document.getElementById("modal-new-meeting").classList.remove("hidden");
}

function closeNewMeetingModal() {
  document.getElementById("modal-new-meeting").classList.add("hidden");
}

function handleSaveMeeting(e) {
  e.preventDefault();
  const id = document.getElementById("meet-id-hidden")?.value || "";
  const title = document.getElementById("meet-title").value.trim();
  const meetingType = document.getElementById("meet-type")?.value || "KICKOFF";
  const date = document.getElementById("meet-date").value || (typeof getIsoDateOffset === "function" ? getIsoDateOffset(0) : new Date().toISOString().slice(0, 10));
  const time = document.getElementById("meet-time").value.trim() || "Trong ngày";
  const partner = document.getElementById("meet-partner").value.trim();
  const attendees = document.getElementById("meet-attendees").value.trim() || "Bryan";
  const meetingUrl = (document.getElementById("meet-url")?.value || "").trim();
  const momNotes = (document.getElementById("meet-mom-notes")?.value || "").trim();
  const reminderVal = document.getElementById("meet-reminder-select")?.value || "15";
  const notifyChannels = [];
  if (document.getElementById("meet-ch-bell")?.checked) notifyChannels.push("bell");
  if (document.getElementById("meet-ch-popup")?.checked) notifyChannels.push("popup");
  if (document.getElementById("meet-ch-email")?.checked) notifyChannels.push("email");

  const beforeMeetings = JSON.parse(JSON.stringify(state.meetings));
  let savedMt = null;
  if (id) {
    const existing = (state.meetings || []).find(m => m.id === id);
    if (existing) {
      existing.title = title;
      existing.meeting_type = meetingType;
      existing.date = date;
      existing.time = time;
      existing.partner = partner;
      existing.attendees = attendees;
      existing.meeting_url = meetingUrl;
      existing.mom_notes = momNotes;
      existing.reminder_minutes = reminderVal;
      existing.notify_channels = notifyChannels.join(",");
      savedMt = existing;
    }
  } else {
    savedMt = {
      id: "mt-" + Date.now().toString().slice(-4),
      date,
      time,
      title,
      meeting_type: meetingType,
      partner,
      attendees,
      meeting_url: meetingUrl,
      mom_notes: momNotes,
      reminder_minutes: reminderVal,
      notify_channels: notifyChannels.join(",")
    };
    state.meetings.push(savedMt);
  }
  saveStateStorage();
  closeNewMeetingModal();
  renderDashboardMeetings();
  if (typeof renderCalendarView === "function") renderCalendarView();
  if (!id && typeof runAutomationRules === "function") runAutomationRules("MEETING_CREATED", { title, merchantName: partner, pic: attendees });
  if (typeof pushUndoAction === "function") {
    pushUndoAction({
      module: "CALENDAR",
      action_type: id ? "UPDATE" : "CREATE",
      entity_id: savedMt ? savedMt.id : id,
      display_label: title,
      before: { meetings: beforeMeetings },
      after: { meetings: state.meetings },
      toastMessage: id ? `Đã cập nhật lịch họp "${title}".` : `Đã lên lịch họp "${title}" lúc ${time}.`
    });
  } else {
    showToast(id ? `Đã cập nhật lịch họp "${title}".` : `Đã lên lịch họp "${title}" lúc ${time}.`);
  }
}

function parseMomTaskLine(rawLine, defaultDueIso) {
  let text = String(rawLine || "").replace(/^(\s*[-*•]|\s*\d+\.)\s*/, "").trim();
  let pic = "Bryan";
  let dueDate = defaultDueIso;
  let priority = "CAO";
  let ballInCourt = "INTERNAL";

  const picMatch = text.match(/\[(?:PIC|Phụ trách)\s*:\s*([^\]]+)\]/i);
  if (picMatch) {
    pic = picMatch[1].trim() || "Bryan";
    text = text.replace(picMatch[0], "");
  }

  const dueMatch = text.match(/\[(?:Hạn|Deadline)\s*:\s*([^\]]+)\]/i);
  if (dueMatch) {
    const rawDate = dueMatch[1].trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
      dueDate = rawDate;
    } else if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(rawDate)) {
      const [d, m, y] = rawDate.split("/");
      dueDate = `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
    }
    text = text.replace(dueMatch[0], "");
  }

  const prioMatch = text.match(/\[(?:Ưu tiên|Priority)\s*:\s*([^\]]+)\]/i);
  if (prioMatch) {
    const pVal = prioMatch[1].trim().toUpperCase();
    if (["CAO", "TRUNG BÌNH", "THẤP"].includes(pVal)) priority = pVal;
    text = text.replace(prioMatch[0], "");
  }

  if (/\[(?:Đối tác|Khách hàng)\]/i.test(text)) {
    ballInCourt = "PARTNER";
    text = text.replace(/\[(?:Đối tác|Khách hàng)\]/gi, "");
  }

  return {
    title: text.replace(/\s{2,}/g, " ").trim(),
    pic,
    due_date: dueDate,
    priority,
    ball_in_court: ballInCourt
  };
}

function convertMeetingMomToTasks(mtId, rawNotesOverride) {
  const mt = (state.meetings || []).find(m => m.id === mtId);
  const raw = rawNotesOverride !== undefined ? rawNotesOverride : (mt?.mom_notes || "");
  const allRawLines = String(raw || "").split(/\r?\n/);

  const actionHeaderIdx = allRawLines.findIndex(l =>
    /^(?:#+\s*)?(?:ĐẦU VIỆC PHÁT SINH|ĐẦU VIỆC CẦN LÀM|ACTION ITEMS)\s*:?\s*$/i.test(l.trim())
  );

  let targetLines = allRawLines;
  if (actionHeaderIdx >= 0) {
    targetLines = [];
    for (let i = actionHeaderIdx + 1; i < allRawLines.length; i++) {
      const trimmed = allRawLines[i].trim();
      if (/^(?:#+\s*)?[A-ZÀ-Ỹ0-9\s/()&-]{4,}:$/.test(trimmed) && !/^[-*•\d]/.test(trimmed)) break;
      targetLines.push(allRawLines[i]);
    }
  }

  const defaultDueIso = typeof getTodayIsoDate === "function" ? getTodayIsoDate() : new Date().toISOString().slice(0, 10);
  const parsedTasks = targetLines
    .filter(l => l.trim().length >= 3)
    .filter(l => actionHeaderIdx < 0 || /^\s*([-*•]|\d+\.)\s+/.test(l))
    .map(l => parseMomTaskLine(l, defaultDueIso))
    .filter(item => item.title.length >= 3 && item.title !== "...");

  if (parsedTasks.length === 0) {
    showToast("Chưa có dòng đầu việc nào trong Biên bản họp để chuyển thành Task.", true);
    return 0;
  }

  const pNorm = (mt?.partner || "").toLowerCase();
  const matchedMerchant = pNorm
    ? (state.merchants || []).find(m => (m.name || "").toLowerCase().includes(pNorm) || pNorm.includes((m.brand_name || m.name || "").toLowerCase()))
    : null;
  const matchedProj = matchedMerchant
    ? (state.projects || []).find(p => p.merchant_id === matchedMerchant.id && !p.is_archived) || (state.projects || []).find(p => p.merchant_id === matchedMerchant.id)
    : null;

  parsedTasks.forEach((item, idx) => {
    state.tasks.unshift({
      id: "t-mom-" + Date.now().toString().slice(-4) + "-" + idx,
      type: matchedProj ? "COMMERCIAL" : "PERSONAL",
      project_id: matchedProj ? matchedProj.id : "",
      meeting_id: mt ? mt.id : "",
      title: item.title,
      pic: item.pic,
      ball_in_court: item.ball_in_court,
      stage: "STAGE_TODO",
      priority: item.priority,
      due_date: item.due_date,
      is_overdue: false
    });
  });

  if (typeof syncAllAfterTaskChange === "function") {
    syncAllAfterTaskChange(`Đã tạo ${parsedTasks.length} đầu việc từ Biên bản họp "${mt?.title || ""}"`);
  } else {
    saveStateStorage();
  }
  showToast(`✓ Đã chuyển ${parsedTasks.length} dòng biên bản thành Đầu việc!`);
  return parsedTasks.length;
}

function convertMeetingMomFromModal() {
  const id = document.getElementById("meet-id-hidden")?.value || "";
  const momVal = document.getElementById("meet-mom-notes")?.value || "";
  if (id) {
    const mt = (state.meetings || []).find(m => m.id === id);
    if (mt) mt.mom_notes = momVal;
  }
  convertMeetingMomToTasks(id, momVal);
}

function copyMeetingRecapEmail(mtId) {
  const mt = (state.meetings || []).find(m => m.id === mtId);
  if (!mt) return;
  const subject = `[Recap Cuộc Họp] ${mt.title}${mt.partner ? " — " + mt.partner : ""}`;
  const body = [
    `Kính gửi ${mt.attendees || "Anh/Chị"},`,
    ``,
    `Em gửi tóm tắt nội dung cuộc họp ngày ${mt.date || ""} (${mt.time || ""}):`,
    `- Chủ đề: ${mt.title}`,
    mt.partner ? `- Đối tác: ${mt.partner}` : null,
    ``,
    `Nội dung thống nhất & Đầu việc tiếp theo:`,
    mt.mom_notes ? mt.mom_notes : "- (Cập nhật nội dung biên bản)",
    ``,
    `Trân trọng.`
  ].filter(v => v !== null).join("\n");
  if (navigator.clipboard) navigator.clipboard.writeText(`${subject}\n\n${body}`).catch(() => {});
  showToast("✓ Đã copy Email Recap cuộc họp!");
}

function deleteMeeting(mtId) {
  const target = state.meetings.find(m => m.id === mtId);
  const beforeMeetings = JSON.parse(JSON.stringify(state.meetings));
  state.meetings = state.meetings.filter(m => m.id !== mtId);
  saveStateStorage();
  renderDashboardMeetings();
  if (typeof renderCalendarView === "function") renderCalendarView();
  if (typeof pushUndoAction === "function") {
    pushUndoAction({
      module: "CALENDAR",
      action_type: "DELETE",
      entity_id: mtId,
      display_label: target ? target.title : mtId,
      before: { meetings: beforeMeetings },
      after: { meetings: state.meetings },
      toastMessage: `Đã xóa lịch họp${target ? ': "' + target.title + '"' : ''}.`
    });
  } else {
    showToast("Đã xóa lịch họp.");
  }
}
