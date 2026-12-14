/**
 * GOOGLE APPS SCRIPT - BACKEND REST API, STRICT WHITELIST + PIN, DATA ISOLATION (10 OMNI USERS)
 * Hạ tầng: GitHub Pages (Frontend) + Google Apps Script (Backend) + Google Sheets Master
 */

const SPREADSHEET_ID = SpreadsheetApp.getActiveSpreadsheet().getId();
function getAlertRecipients_() {
  return PropertiesService.getScriptProperties().getProperty("ALERT_RECIPIENTS") || "";
}
const ALERT_RECIPIENTS = getAlertRecipients_();

function getSheetRowsAsObjects(ss, sheetName) {
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) return [];
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  const headers = values[0];
  return values.slice(1).map(row => {
    const obj = {};
    headers.forEach((h, i) => {
      let val = row[i];
      if (val instanceof Date) {
        val = Utilities.formatDate(val, "Asia/Ho_Chi_Minh", "yyyy-MM-dd");
      }
      obj[h] = val;
    });
    return obj;
  });
}

function filterByOwner(rows, userEmail) {
  const target = String(userEmail || "").trim().toLowerCase();
  return rows.filter(r => String(r.owner_email || "").trim().toLowerCase() === target);
}

const USERS_HEADERS = ["email", "name", "role", "pin", "active", "deleted_at", "purge_after", "updated_at", "sheet_id"];
const USER_DATA_SHEETS = ["Merchants", "Stakeholders", "Projects", "Tasks", "Meetings", "Folders", "Onboarding"];

const USER_SHEET_SCHEMAS = {
  Merchants: ["id", "name", "brand_name", "tax_code", "alias", "industry", "expected_gmv", "avatar_letter", "color", "logo_url", "contract_expiry_date", "contract_status", "commercial_spec_json", "shared_with", "owner_email", "updated_at"],
  Stakeholders: ["id", "merchant_id", "name", "role", "phone", "email", "group", "owner_email", "updated_at"],
  Projects: ["id", "merchant_id", "title", "stage", "due_date", "progress", "milestone_name", "is_blocked", "blocker_reason", "blocker_owner", "gate_step", "is_archived", "notes_json", "owner_email", "updated_at"],
  Tasks: ["id", "type", "project_id", "title", "pic", "ball_in_court", "subtasks_json", "meeting_id", "onboarding_id", "stage", "priority", "due_date", "reminder_minutes", "notify_channels", "is_overdue", "completed_at", "owner_email", "updated_at"],
  Meetings: ["id", "date", "time", "title", "partner", "attendees", "meeting_type", "meeting_url", "mom_notes", "reminder_minutes", "notify_channels", "gcal_event_id", "owner_email", "updated_at"],
  Folders: ["id", "merchant_id", "title", "file_name", "path", "note", "action_label", "badge", "owner_email", "updated_at"],
  Onboarding: ["id", "merchant_name", "brand_name", "tax_code", "industry", "contact_name", "vetting_status", "vetting_done_ids_json", "channel", "total_steps", "graduated", "linked_merchant_id", "project_start_date", "tasks_json", "email_meta_json", "current_stage", "progress_rate", "completed_steps", "sla_paused_at", "sla_paused_reason", "sla_pause_owner", "owner_email", "updated_at"]
};

function getCachedUsers(ss) {
  const cache = CacheService.getScriptCache();
  try {
    const raw = cache.get("BPORTAL_USERS_V1");
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {}
  const users = getSheetRowsAsObjects(ss, "Users");
  try {
    cache.put("BPORTAL_USERS_V1", JSON.stringify(users), 300);
  } catch (e) {}
  return users;
}

function invalidateUsersCache(email) {
  const cache = CacheService.getScriptCache();
  cache.remove("BPORTAL_USERS_V1");
  if (email) cache.remove("USER_SHEET_" + String(email).trim().toLowerCase());
}

function getOrCreateUserWorkspaceSpreadsheet(masterSs, userEmail, userName) {
  const target = String(userEmail || "").trim().toLowerCase();
  if (!target) return { userSs: masterSs, sheetId: SPREADSHEET_ID };

  const cache = CacheService.getScriptCache();
  const cachedId = cache.get("USER_SHEET_" + target);
  if (cachedId) {
    try {
      const opened = SpreadsheetApp.openById(cachedId);
      return { userSs: opened, sheetId: cachedId };
    } catch (e) {
      cache.remove("USER_SHEET_" + target);
    }
  }

  const users = getSheetRowsAsObjects(masterSs, "Users");
  const uIdx = users.findIndex(u => String(u.email || "").trim().toLowerCase() === target);
  const existingId = uIdx !== -1 ? String(users[uIdx].sheet_id || "").trim() : "";

  if (existingId) {
    try {
      const opened = SpreadsheetApp.openById(existingId);
      cache.put("USER_SHEET_" + target, existingId, 1800);
      return { userSs: opened, sheetId: existingId };
    } catch (e) {
      throw new Error("Không thể mở Workspace Sheet hiện tại (" + existingId + "), dừng thao tác để tránh tạo sheet trắng ghi đè dữ liệu.");
    }
  }

  // Tạo Google Sheet riêng cho user và migrate dữ liệu cũ (nếu có) từ Master DB
  const labelName = userName || (uIdx !== -1 ? users[uIdx].name : "") || target;
  const newSs = SpreadsheetApp.create("BPortal Workspace - " + labelName + " (" + target + ")");
  const newId = newSs.getId();

  USER_DATA_SHEETS.forEach(sheetName => {
    const headers = USER_SHEET_SCHEMAS[sheetName] || [];
    let sh = newSs.getSheetByName(sheetName) || newSs.insertSheet(sheetName);
    sh.clear();
    if (headers.length > 0) sh.appendRow(headers);

    const legacyRows = filterByOwner(getSheetRowsAsObjects(masterSs, sheetName), target);
    if (legacyRows.length > 0 && headers.length > 0) {
      const matrix = legacyRows.map(r => headers.map(h => r[h] !== undefined && r[h] !== null ? r[h] : ""));
      sh.getRange(2, 1, matrix.length, headers.length).setValues(matrix);
    }
  });

  const defaultSheet = newSs.getSheetByName("Trang tính1") || newSs.getSheetByName("Sheet1");
  if (defaultSheet && newSs.getSheets().length > 1) {
    try { newSs.deleteSheet(defaultSheet); } catch (e) {}
  }

  if (uIdx !== -1) {
    users[uIdx].sheet_id = newId;
    writeUsersSheetRows(masterSs, users);
  }
  cache.put("USER_SHEET_" + target, newId, 1800);
  return { userSs: newSs, sheetId: newId };
}

/**
 * Xác thực nghiêm ngặt theo danh sách tài khoản trong Sheet `Users` (BỎ kiểm tra đuôi domain)
 */
function verifyUserCredentials(ss, email, pin) {
  const targetEmail = String(email || "").trim().toLowerCase();
  const targetPin = String(pin || "").trim();
  if (!targetEmail || !targetPin) return null;

  const users = getCachedUsers(ss);
  const found = users.find(u =>
    String(u.email || "").trim().toLowerCase() === targetEmail &&
    String(u.active).toUpperCase() !== "FALSE" &&
    !String(u.deleted_at || "").trim() &&
    String(u.pin || "").trim() === targetPin
  );
  if (!found) return null;
  return {
    email: targetEmail,
    name: found.name || "Nhân sự Omni",
    role: String(found.role || "USER").toUpperCase(),
    sheet_id: String(found.sheet_id || "").trim()
  };
}

function writeUsersSheetRows(ss, users) {
  let uSheet = ss.getSheetByName("Users") || ss.insertSheet("Users");
  uSheet.clear();
  uSheet.appendRow(USERS_HEADERS);
  if (users.length > 0) {
    uSheet.getRange(2, 1, users.length, USERS_HEADERS.length).setValues(
      users.map(r => USERS_HEADERS.map(h => r[h] !== undefined ? r[h] : ""))
    );
  }
  invalidateUsersCache();
}

/**
 * Xóa vĩnh viễn toàn bộ dữ liệu thuộc về `targetEmail` trên tất cả 7 sheet dữ liệu
 */
function purgeUserDataFromAllSheets(ss, targetEmail) {
  const target = String(targetEmail || "").trim().toLowerCase();
  if (!target) return 0;
  let removedTotal = 0;

  USER_DATA_SHEETS.forEach(sheetName => {
    const sheet = ss.getSheetByName(sheetName);
    if (!sheet || sheet.getLastRow() <= 1) return;
    const values = sheet.getDataRange().getValues();
    const headers = values[0].map(h => String(h).trim());
    const ownerIdx = headers.indexOf("owner_email");
    if (ownerIdx === -1) return;

    const keptRows = [];
    for (let i = 1; i < values.length; i++) {
      const rowOwner = String(values[i][ownerIdx] || "").trim().toLowerCase();
      if (rowOwner === target) {
        removedTotal++;
      } else {
        keptRows.push(values[i]);
      }
    }
    sheet.clear();
    sheet.appendRow(headers);
    if (keptRows.length > 0) {
      sheet.getRange(2, 1, keptRows.length, headers.length).setValues(keptRows);
    }
  });
  return removedTotal;
}

/**
 * Tự động dọn sạch user & toàn bộ dữ liệu liên quan đã quá hạn chờ 7 ngày
 */
function purgeExpiredDeletedUsers(ss) {
  const users = getSheetRowsAsObjects(ss, "Users");
  if (users.length === 0) return [];
  const nowMs = Date.now();
  const purgedEmails = [];
  const remainingUsers = [];

  users.forEach(u => {
    const delAt = String(u.deleted_at || "").trim();
    const purgeAt = String(u.purge_after || "").trim();
    if (delAt && purgeAt && new Date(purgeAt).getTime() <= nowMs) {
      const email = String(u.email || "").trim().toLowerCase();
      if (email) {
        purgeUserDataFromAllSheets(ss, email);
        purgedEmails.push(email);
      }
    } else {
      remainingUsers.push(u);
    }
  });

  if (purgedEmails.length > 0) {
    writeUsersSheetRows(ss, remainingUsers);
  }
  return purgedEmails;
}

/**
 * Hàm gắn Time-driven Trigger chạy hàng ngày trên Google Apps Script để tự động dọn tài khoản quá 7 ngày
 */
function runDailyUserPurge() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  return purgeExpiredDeletedUsers(ss);
}

/**
 * Kiểm tra xem email có phải chủ sở hữu Google Calendar mặc định của script không
 */
function isCalendarOwnerEmail(email) {
  const e = String(email || "").trim().toLowerCase();
  if (!e) return false;
  const configured = String(PropertiesService.getScriptProperties().getProperty("CALENDAR_OWNER_EMAILS") || "")
    .split(",").map(s => s.trim().toLowerCase()).filter(Boolean);
  if (configured.includes(e)) return true;
  try {
    const active = String(Session.getActiveUser().getEmail() || "").trim().toLowerCase();
    return active && active === e;
  } catch (err) {
    return false;
  }
}

function parseMeetingDateRange(dateStr, timeStr) {
  const dMatch = String(dateStr || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!dMatch) return null;
  const y = Number(dMatch[1]), m = Number(dMatch[2]) - 1, d = Number(dMatch[3]);
  const tMatch = String(timeStr || "").match(/(\d{1,2}):(\d{2})(?:\s*-\s*(\d{1,2}):(\d{2}))?/);
  if (!tMatch) {
    return { allDay: true, start: new Date(y, m, d), end: new Date(y, m, d + 1) };
  }
  const sh = Number(tMatch[1]), sm = Number(tMatch[2]);
  const start = new Date(y, m, d, sh, sm, 0);
  const eh = tMatch[3] ? Number(tMatch[3]) : sh + 1;
  const em = tMatch[4] ? Number(tMatch[4]) : sm;
  const end = new Date(y, m, d, eh, em, 0);
  if (end <= start) end.setHours(start.getHours() + 1);
  return { allDay: false, start: start, end: end };
}

/**
 * Đẩy lịch họp từ Portal lên Google Calendar (tạo mới / cập nhật / xóa sự kiện đã xóa)
 */
function pushMeetingsToGoogleCalendar(ss, ownerEmail, incomingMeetings) {
  const list = (incomingMeetings || []).map(m => ({ ...m }));
  if (typeof CalendarApp === "undefined" || !isCalendarOwnerEmail(ownerEmail)) return list;

  try {
    const cal = CalendarApp.getDefaultCalendar();
    if (!cal) return list;

    const existing = filterByOwner(getSheetRowsAsObjects(ss, "Meetings"), ownerEmail);
    const incomingIds = {};
    list.forEach(m => { if (m.id) incomingIds[m.id] = true; });

    // Xóa trên Google Calendar những lịch đã bị xóa khỏi Portal
    existing.forEach(oldM => {
      if (oldM.id && !incomingIds[oldM.id] && oldM.gcal_event_id) {
        try {
          const ev = cal.getEventById(oldM.gcal_event_id);
          if (ev) ev.deleteEvent();
        } catch (e) {}
      }
    });

    const existingById = {};
    existing.forEach(oldM => { if (oldM.id) existingById[oldM.id] = oldM; });

    // Tạo hoặc cập nhật lên Google Calendar
    for (let i = 0; i < list.length; i++) {
      const m = list[i];
      const range = parseMeetingDateRange(m.date, m.time);
      if (!range) continue;

      const gcalId = m.gcal_event_id || (existingById[m.id] && existingById[m.id].gcal_event_id) || "";
      const title = m.title || "Lịch họp Payoo B2B";
      const desc = `Đối tác: ${m.partner || "Nội bộ"}\nThành phần: ${m.attendees || "Bryan"}\n[BryanPortal:${m.id || ""}]`;

      let ev = null;
      if (gcalId) {
        try { ev = cal.getEventById(gcalId); } catch (e) { ev = null; }
      }

      if (ev) {
        ev.setTitle(title);
        ev.setDescription(desc);
        if (range.allDay) ev.setAllDayDate(range.start);
        else ev.setTime(range.start, range.end);
        m.gcal_event_id = ev.getId();
      } else {
        const created = range.allDay
          ? cal.createAllDayEvent(title, range.start, { description: desc, location: m.partner || "" })
          : cal.createEvent(title, range.start, range.end, { description: desc, location: m.partner || "" });
        if (created) m.gcal_event_id = created.getId();
      }
    }
  } catch (err) {
    Logger.log("Google Calendar push skipped: " + err);
  }
  return list;
}

/**
 * Đồng bộ 2 chiều: đẩy lịch Portal lên Google Calendar + kéo sự kiện từ Google Calendar về Portal
 */
function syncTwoWayGoogleCalendar(ss, ownerEmail) {
  const existing = filterByOwner(getSheetRowsAsObjects(ss, "Meetings"), ownerEmail);
  let merged = pushMeetingsToGoogleCalendar(ss, ownerEmail, existing);

  if (typeof CalendarApp !== "undefined" && isCalendarOwnerEmail(ownerEmail)) {
    try {
      const cal = CalendarApp.getDefaultCalendar();
      if (cal) {
        const startWin = new Date(Date.now() - 14 * 86400000);
        const endWin = new Date(Date.now() + 60 * 86400000);
        const gEvents = cal.getEvents(startWin, endWin);
        const knownGcalIds = {};
        merged.forEach(m => { if (m.gcal_event_id) knownGcalIds[m.gcal_event_id] = true; });

        gEvents.forEach(ev => {
          const eid = ev.getId();
          if (knownGcalIds[eid]) return;
          const st = ev.getStartTime();
          const en = ev.getEndTime();
          const dateStr = Utilities.formatDate(st, "GMT+7", "yyyy-MM-dd");
          const timeStr = ev.isAllDayEvent()
            ? "Trong ngày"
            : `${Utilities.formatDate(st, "GMT+7", "HH:mm")} - ${Utilities.formatDate(en, "GMT+7", "HH:mm")}`;
          merged.push({
            id: "gcal-" + eid.replace(/[^a-zA-Z0-9]/g, "").slice(-8),
            date: dateStr,
            time: timeStr,
            title: ev.getTitle() || "Sự kiện Google Calendar",
            partner: ev.getLocation() || "",
            attendees: "Google Calendar",
            gcal_event_id: eid
          });
        });
      }
    } catch (err) {
      Logger.log("Google Calendar pull skipped: " + err);
    }
  }

  upsertOwnerRowsToSheet(ss, "Meetings", USER_SHEET_SCHEMAS.Meetings, ownerEmail, merged);
  return merged;
}

/**
 * Xuất feed iCalendar (.ics) trực tiếp cho Apple Calendar & Google Calendar Subscribe (không cần tải file)
 */
function buildUserIcsFeed(userEmail, meetings, projects, tasks) {
  const esc = (s) => String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  const fmtDate = (d) => String(d || "").replace(/-/g, "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Bryan Portal//Payoo B2B Ops//VI",
    "CALSCALE:GREGORIAN",
    "X-WR-CALNAME:Bryan Portal (" + userEmail + ")",
    "X-WR-TIMEZONE:Asia/Ho_Chi_Minh"
  ];

  (meetings || []).forEach(m => {
    const dStr = fmtDate(m.date);
    if (!/^\d{8}$/.test(dStr)) return;
    lines.push("BEGIN:VEVENT");
    lines.push("UID:" + esc(m.id || dStr) + "@bryanportal.io.vn");
    const tMatch = String(m.time || "").match(/(\d{1,2}):(\d{2})(?:\s*-\s*(\d{1,2}):(\d{2}))?/);
    if (tMatch) {
      const sh = String(tMatch[1]).padStart(2, "0"), sm = tMatch[2];
      const eh = tMatch[3] ? String(tMatch[3]).padStart(2, "0") : String((Number(sh) + 1) % 24).padStart(2, "0");
      const em = tMatch[4] || sm;
      lines.push(`DTSTART;TZID=Asia/Ho_Chi_Minh:${dStr}T${sh}${sm}00`);
      lines.push(`DTEND;TZID=Asia/Ho_Chi_Minh:${dStr}T${eh}${em}00`);
    } else {
      lines.push(`DTSTART;VALUE=DATE:${dStr}`);
    }
    lines.push("SUMMARY:" + esc(m.title));
    if (m.partner) lines.push("LOCATION:" + esc(m.partner));
    if (m.meeting_url) lines.push("URL:" + esc(m.meeting_url));
    if (m.meeting_url || m.mom_notes) {
      const descParts = [];
      if (m.meeting_url) descParts.push("Link họp: " + m.meeting_url);
      if (m.mom_notes) descParts.push("Biên bản:\n" + m.mom_notes);
      lines.push("DESCRIPTION:" + esc(descParts.join("\n\n")));
    }
    const remMin = Number(m.reminder_minutes);
    if (!isNaN(remMin) && m.reminder_minutes !== "none" && m.reminder_minutes !== "") {
      lines.push("BEGIN:VALARM");
      lines.push("ACTION:DISPLAY");
      lines.push("DESCRIPTION:Nhắc hẹn BPortal");
      lines.push(`TRIGGER:-PT${Math.max(0, remMin)}M`);
      lines.push("END:VALARM");
    }
    lines.push("END:VEVENT");
  });

  (projects || []).filter(p => p.due_date && Number(p.progress || 0) < 100).forEach(p => {
    const dStr = fmtDate(p.due_date);
    if (!/^\d{8}$/.test(dStr)) return;
    lines.push("BEGIN:VEVENT");
    lines.push("UID:proj-" + esc(p.id) + "@bryanportal.io.vn");
    lines.push(`DTSTART;VALUE=DATE:${dStr}`);
    lines.push("SUMMARY:" + esc("Mốc dự án: " + p.title));
    lines.push("END:VEVENT");
  });

  (tasks || []).filter(t => t.due_date && t.stage !== "STAGE_DONE").forEach(t => {
    const dStr = fmtDate(t.due_date);
    if (!/^\d{8}$/.test(dStr)) return;
    lines.push("BEGIN:VEVENT");
    lines.push("UID:task-" + esc(t.id) + "@bryanportal.io.vn");
    lines.push(`DTSTART;VALUE=DATE:${dStr}`);
    lines.push("SUMMARY:" + esc("Hạn việc: " + t.title));
    lines.push("END:VEVENT");
  });

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

function sendBportalAccountHandoverEmail(targetUser, adminEmail) {
  try {
    const toEmail = String(targetUser.email || "").trim().toLowerCase();
    if (!toEmail) return false;
    const displayName = targetUser.name || toEmail;
    const pin = String(targetUser.pin || Math.floor(100000 + Math.random() * 900000));
    const role = String(targetUser.role || "USER").toUpperCase();
    const portalUrl = "https://bryanportal.io.vn/";
    const subject = `(BPortal) Bàn giao tài khoản truy cập hệ thống — ${displayName}`;

    const htmlBody = `
      <div style="font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#0f172a;line-height:1.6;max-width:600px;">
        <p>Chào <strong>${displayName}</strong>,<br/>
        <em style="color:#475569;">Dear ${displayName},</em></p>

        <p>Admin gửi Anh/Chị thông tin bàn giao tài khoản truy cập hệ thống điều phối vận hành <strong>Bryan Portal (BPortal)</strong>.<br/>
        <em style="color:#475569;">Please find your Bryan Portal (BPortal) account information below.</em></p>

        <table style="border-collapse:collapse;width:100%;margin:14px 0;font-size:13px;">
          <thead>
            <tr style="background-color:#0f2c59;color:#ffffff;">
              <th colspan="2" style="padding:9px 12px;text-align:left;border:1px solid #0f2c59;">THÔNG TIN TÀI KHOẢN BPORTAL</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="padding:8px 12px;border:1px solid #cbd5e1;font-weight:bold;width:38%;background:#f8fafc;">Đường dẫn truy cập</td>
              <td style="padding:8px 12px;border:1px solid #cbd5e1;"><a href="${portalUrl}" style="color:#0f766e;font-weight:bold;">${portalUrl}</a></td>
            </tr>
            <tr>
              <td style="padding:8px 12px;border:1px solid #cbd5e1;font-weight:bold;background:#f8fafc;">Email đăng nhập</td>
              <td style="padding:8px 12px;border:1px solid #cbd5e1;font-family:monospace;font-weight:bold;">${toEmail}</td>
            </tr>
            <tr>
              <td style="padding:8px 12px;border:1px solid #cbd5e1;font-weight:bold;background:#f8fafc;">Mã PIN khởi tạo</td>
              <td style="padding:8px 12px;border:1px solid #cbd5e1;font-family:monospace;font-weight:bold;color:#0f766e;font-size:15px;">${pin}</td>
            </tr>
            <tr>
              <td style="padding:8px 12px;border:1px solid #cbd5e1;font-weight:bold;background:#f8fafc;">Phân quyền</td>
              <td style="padding:8px 12px;border:1px solid #cbd5e1;">${role}</td>
            </tr>
          </tbody>
        </table>

        <p style="font-weight:bold;color:#0f172a;margin-bottom:6px;">Hướng dẫn đăng nhập &amp; đổi Mã PIN bảo mật lần đầu:</p>
        <ol style="padding-left:18px;margin-top:4px;space-y:4px;">
          <li><strong>Bước 1:</strong> Truy cập <a href="${portalUrl}" style="color:#0f766e;font-weight:bold;">${portalUrl}</a> trên trình duyệt.</li>
          <li><strong>Bước 2:</strong> Nhập <strong>Email đăng nhập</strong> và <strong>Mã PIN khởi tạo</strong> ở bảng trên để vào hệ thống (nếu quên PIN, có thể bấm <em>"Quên mật khẩu?"</em> để nhận mã OTP 6 số qua Email).</li>
          <li><strong>Bước 3:</strong> Sau khi vào hệ thống, nhấn biểu tượng <strong>Chìa khóa (Đổi Mã PIN)</strong> ở thanh bên trái để đổi sang Mã PIN cá nhân của bạn.</li>
        </ol>

        <p style="margin-top:14px;">Cảm ơn Anh/Chị đã sử dụng hệ thống BPortal.<br/>
        <em style="color:#475569;">Best Regards,</em></p>
        <p style="margin-top:6px;">
          <strong>BRYAN NGUYEN</strong><br/>
          <span style="color:#0f766e;">Business Development Executive | Omni Channel Payment Solution</span><br/>
          Email: ${adminEmail || Session.getActiveUser().getEmail() || "admin@bryanportal.io.vn"}
        </p>
      </div>
    `;

    const plainBody = [
      `Chào ${displayName},`,
      ``,
      `Admin gửi Anh/Chị thông tin bàn giao tài khoản truy cập hệ thống Bryan Portal (BPortal):`,
      `- Link truy cập: ${portalUrl}`,
      `- Email đăng nhập: ${toEmail}`,
      `- Mã PIN khởi tạo: ${pin}`,
      `- Phân quyền: ${role}`,
      ``,
      `Hướng dẫn đăng nhập:`,
      `Bước 1: Truy cập ${portalUrl}`,
      `Bước 2: Nhập Email đăng nhập và Mã PIN khởi tạo ở trên (hoặc dùng "Quên mật khẩu?" để nhận OTP qua Email).`,
      `Bước 3: Nhấn biểu tượng Chìa khóa ở thanh bên trái để đổi sang Mã PIN bảo mật cá nhân.`,
      ``,
      `Best Regards,`,
      `Bryan Nguyen (${adminEmail || Session.getActiveUser().getEmail() || "admin@bryanportal.io.vn"})`
    ].join("\n");

    const mailOpts = { to: toEmail, name: "Hệ Thống Quản Lý BPortal", subject: subject, body: plainBody, htmlBody: htmlBody };
    if (adminEmail && adminEmail !== toEmail) mailOpts.cc = adminEmail;
    MailApp.sendEmail(mailOpts);
    return true;
  } catch (err) {
    return false;
  }
}

const SESSION_IDLE_TTL_MS = 24 * 60 * 60 * 1000; // 24 giờ không hoạt động (Sliding Session)
const SESSION_MAX_TTL_MS = 7 * 24 * 60 * 60 * 1000; // Trần tối đa 7 ngày trước khi bắt buộc đăng nhập lại

function generateRandomToken_() {
  return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, "");
}

function issueSessionToken_(user) {
  const props = PropertiesService.getScriptProperties();
  const now = Date.now();
  const token = generateRandomToken_();
  const record = {
    email: String(user.email || "").trim().toLowerCase(),
    name: user.name || "Nhân sự Omni",
    role: String(user.role || "USER").toUpperCase(),
    createdAt: now,
    updatedAt: now,
    expiresAt: now + SESSION_IDLE_TTL_MS,
    maxExpiresAt: now + SESSION_MAX_TTL_MS
  };
  props.setProperty("SESS_" + token, JSON.stringify(record));
  return {
    session_token: token,
    expires_at: record.expiresAt,
    max_expires_at: record.maxExpiresAt
  };
}

function verifySessionToken_(ss, email, token) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanToken = String(token || "").trim();
  if (!cleanEmail || !cleanToken) return null;

  const props = PropertiesService.getScriptProperties();
  const raw = props.getProperty("SESS_" + cleanToken);
  if (!raw) return null;

  let rec = null;
  try { rec = JSON.parse(raw); } catch (err) { return null; }
  const now = Date.now();
  if (!rec || String(rec.email || "").toLowerCase() !== cleanEmail || now > Number(rec.expiresAt || 0) || now > Number(rec.maxExpiresAt || 0)) {
    props.deleteProperty("SESS_" + cleanToken);
    return null;
  }

  // Kiểm tra tài khoản vẫn đang active trên sheet Users (thu hồi tức thì nếu Admin khóa/xóa)
  const users = getSheetRowsAsObjects(ss, "Users");
  const matched = users.find(u =>
    String(u.email || "").trim().toLowerCase() === cleanEmail &&
    String(u.active).toUpperCase() !== "FALSE" &&
    !String(u.deleted_at || "").trim()
  );
  if (!matched) {
    props.deleteProperty("SESS_" + cleanToken);
    return null;
  }

  // Gia hạn Sliding Session (thêm 24h tính từ lần thao tác gần nhất, không vượt trần 7 ngày)
  const nextExp = Math.min(Number(rec.maxExpiresAt), now + SESSION_IDLE_TTL_MS);
  if (now - Number(rec.updatedAt || 0) > 5 * 60 * 1000) {
    rec.updatedAt = now;
    rec.expiresAt = nextExp;
    rec.role = String(matched.role || rec.role || "USER").toUpperCase();
    rec.name = matched.name || rec.name;
    props.setProperty("SESS_" + cleanToken, JSON.stringify(rec));
  }

  return {
    user: {
      email: cleanEmail,
      name: matched.name || rec.name || "Nhân sự Omni",
      role: String(matched.role || rec.role || "USER").toUpperCase()
    },
    expires_at: nextExp,
    max_expires_at: Number(rec.maxExpiresAt)
  };
}

function revokeSessionToken_(token) {
  const cleanToken = String(token || "").trim();
  if (!cleanToken) return;
  PropertiesService.getScriptProperties().deleteProperty("SESS_" + cleanToken);
}

function getOrCreateCalendarToken_(email, rotate) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!cleanEmail) return "";
  const props = PropertiesService.getScriptProperties();
  const existing = props.getProperty("CALEMAIL_" + cleanEmail);
  if (existing && !rotate) return existing;
  if (existing) props.deleteProperty("CALTOK_" + existing);
  const nextTok = "cal_" + generateRandomToken_().slice(0, 32);
  props.setProperty("CALEMAIL_" + cleanEmail, nextTok);
  props.setProperty("CALTOK_" + nextTok, cleanEmail);
  return nextTok;
}

function verifyCalendarToken_(ss, email, calToken) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanTok = String(calToken || "").trim();
  if (!cleanEmail || !cleanTok) return null;
  const props = PropertiesService.getScriptProperties();
  const mappedEmail = props.getProperty("CALTOK_" + cleanTok);
  if (!mappedEmail || mappedEmail !== cleanEmail) return null;
  const users = getSheetRowsAsObjects(ss, "Users");
  const matched = users.find(u =>
    String(u.email || "").trim().toLowerCase() === cleanEmail &&
    String(u.active).toUpperCase() !== "FALSE" &&
    !String(u.deleted_at || "").trim()
  );
  if (!matched) return null;
  return { email: cleanEmail, name: matched.name || "Nhân sự Omni", role: String(matched.role || "USER").toUpperCase() };
}

/**
 * GET request: Hỗ trợ `sendResetOtp`, `confirmResetPin` và `ics` (qua `cal_token` chỉ đọc).
 * Tuyệt đối chặn `user_pin` trên URL GET theo DPIA NĐ 13/2023.
 */
function doGet(e) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const action = String((e && e.parameter && e.parameter.action) || "getData");
    const userEmail = String((e && e.parameter && e.parameter.user_email) || "").trim().toLowerCase();

    if (e && e.parameter && e.parameter.user_pin) {
      return resJSON({
        success: false,
        status: 403,
        error: "403 Forbidden: user_pin trên URL GET đã bị vô hiệu hóa theo DPIA NĐ 13/2023. Vui lòng dùng POST Session Token."
      });
    }

    // ---------------- QUÊN MẬT KHẨU / GỬI & XÁC NHẬN OTP QUA EMAIL ----------------
    if (action === "sendResetOtp") {
      if (!userEmail) {
        return resJSON({ success: false, error: "Vui lòng nhập Email tài khoản cần khôi phục." });
      }
      const users = getSheetRowsAsObjects(ss, "Users");
      const targetUser = users.find(u =>
        String(u.email || "").trim().toLowerCase() === userEmail &&
        String(u.active).toUpperCase() !== "FALSE" &&
        !String(u.deleted_at || "").trim()
      );
      if (!targetUser) {
        return resJSON({ success: false, error: "Email này chưa được cấp quyền hoặc đang bị khóa trên hệ thống." });
      }
      const otp = String(Math.floor(100000 + Math.random() * 900000));
      const expiresAt = Date.now() + 10 * 60 * 1000;
      PropertiesService.getScriptProperties().setProperty("OTP_" + userEmail, JSON.stringify({ otp: otp, expiresAt: expiresAt }));

      const displayName = targetUser.name || userEmail;
      const subject = "[Bryan Portal] Mã OTP Khôi Phục Mã PIN Đăng Nhập";
      const htmlBody = `
        <div style="font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#0f172a;line-height:1.6;max-width:520px;">
          <h3 style="color:#0f766e;margin-bottom:8px;">Yêu cầu đặt lại Mã PIN — Bryan Portal</h3>
          <p>Xin chào <strong>${displayName}</strong>,</p>
          <p>Bạn vừa yêu cầu khôi phục Mã PIN đăng nhập cho tài khoản <strong>${userEmail}</strong>.</p>
          <div style="margin:16px 0;padding:14px 18px;background:#f0fdfa;border:1px solid #99f6e4;border-radius:12px;text-align:center;">
            <div style="font-size:11px;color:#0f766e;font-weight:bold;text-transform:uppercase;letter-spacing:1px;">Mã xác thực OTP (hiệu lực 10 phút)</div>
            <div style="font-size:28px;font-weight:900;letter-spacing:6px;color:#0f172a;margin-top:4px;">${otp}</div>
          </div>
          <p style="font-size:12px;color:#64748b;">Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email này.</p>
        </div>
      `;
      MailApp.sendEmail({
        to: userEmail,
        name: "Hệ Thống Quản Lý BPortal",
        subject: subject,
        body: `Xin chào ${displayName}, mã OTP khôi phục Mã PIN Bryan Portal của bạn là: ${otp} (hiệu lực 10 phút).`,
        htmlBody: htmlBody
      });
      return resJSON({ success: true, message: `Đã gửi mã OTP 6 số tới ${userEmail}. Vui lòng kiểm tra hộp thư!` });
    }

    if (action === "confirmResetPin") {
      const otp = String((e && e.parameter && e.parameter.otp) || "").trim();
      const newPin = String((e && e.parameter && e.parameter.new_pin) || "").trim();
      if (!userEmail || !otp || newPin.length < 4) {
        return resJSON({ success: false, error: "Vui lòng nhập đầy đủ Email, mã OTP và Mã PIN mới (tối thiểu 4 ký tự)." });
      }
      const props = PropertiesService.getScriptProperties();
      const rawOtp = props.getProperty("OTP_" + userEmail);
      if (!rawOtp) {
        return resJSON({ success: false, error: "Mã OTP không tồn tại hoặc đã hết hạn. Vui lòng gửi lại mã mới." });
      }
      let parsedOtp = null;
      try { parsedOtp = JSON.parse(rawOtp); } catch (err) {}
      if (!parsedOtp || Date.now() > Number(parsedOtp.expiresAt || 0)) {
        props.deleteProperty("OTP_" + userEmail);
        return resJSON({ success: false, error: "Mã OTP đã hết hạn (quá 10 phút). Vui lòng gửi lại mã mới." });
      }
      if (String(parsedOtp.otp) !== otp) {
        return resJSON({ success: false, error: "Mã OTP không chính xác. Vui lòng kiểm tra lại." });
      }

      const lock = LockService.getScriptLock();
      lock.waitLock(10000);
      try {
        const users = getSheetRowsAsObjects(ss, "Users");
        let updated = false;
        const nowIso = new Date().toISOString();
        for (let i = 0; i < users.length; i++) {
          if (String(users[i].email || "").trim().toLowerCase() === userEmail) {
            users[i].pin = newPin;
            users[i].updated_at = nowIso;
            updated = true;
            break;
          }
        }
        if (!updated) {
          return resJSON({ success: false, error: "Không tìm thấy tài khoản trong hệ thống." });
        }
        writeUsersSheetRows(ss, users);
        props.deleteProperty("OTP_" + userEmail);
        return resJSON({ success: true, message: "Đã đặt lại Mã PIN mới thành công!" });
      } finally {
        lock.releaseLock();
      }
    }

    if (action === "ics") {
      const calToken = String((e && e.parameter && e.parameter.cal_token) || "").trim();
      const calUser = verifyCalendarToken_(ss, userEmail, calToken);
      if (!calUser) {
        return ContentService.createTextOutput("403 Forbidden: cal_token không hợp lệ hoặc đã bị thu hồi.").setMimeType(ContentService.MimeType.TEXT);
      }
      const userWorkspace = getOrCreateUserWorkspaceSpreadsheet(ss, userEmail, calUser.name);
      const userSs = userWorkspace.userSs;
      const myMeetings = filterByOwner(getSheetRowsAsObjects(userSs, "Meetings"), userEmail);
      const myProjects = filterByOwner(getSheetRowsAsObjects(userSs, "Projects"), userEmail);
      const myTasks = filterByOwner(getSheetRowsAsObjects(userSs, "Tasks"), userEmail);
      const icsBody = buildUserIcsFeed(userEmail, myMeetings, myProjects, myTasks);
      return ContentService.createTextOutput(icsBody).setMimeType(ContentService.MimeType.ICAL);
    }

    return resJSON({
      success: false,
      status: 405,
      error: "Endpoint GET đã đóng theo DPIA NĐ 13/2023. Vui lòng gọi POST với Session Token."
    });
  } catch (err) {
    return resJSON({ success: false, error: err.toString() });
  }
}

function buildGetDataPayload_(ss, userEmail, verifiedUser) {
  const userWorkspace = getOrCreateUserWorkspaceSpreadsheet(ss, userEmail, verifiedUser.name);
  const userSs = userWorkspace.userSs;

  const ownMerchants = filterByOwner(getSheetRowsAsObjects(userSs, "Merchants"), userEmail).map(m => {
    if (m.commercial_spec_json) {
      try { m.commercial_spec = JSON.parse(m.commercial_spec_json); } catch (err) { m.commercial_spec = {}; }
    }
    return m;
  });
  const ownStakeholders = filterByOwner(getSheetRowsAsObjects(userSs, "Stakeholders"), userEmail);
  const ownProjects = filterByOwner(getSheetRowsAsObjects(userSs, "Projects"), userEmail).map(p => {
    p.is_blocked = String(p.is_blocked).toUpperCase() === "TRUE" || p.is_blocked === true;
    p.is_archived = String(p.is_archived).toUpperCase() === "TRUE" || p.is_archived === true;
    p.progress = Number(p.progress || 0);
    if (p.notes_json) {
      try { p.notes = JSON.parse(p.notes_json); } catch (err) { p.notes = []; }
    }
    return p;
  });
  const ownTasks = filterByOwner(getSheetRowsAsObjects(userSs, "Tasks"), userEmail).map(t => {
    t.is_overdue = String(t.is_overdue).toUpperCase() === "TRUE" || t.is_overdue === true;
    if (t.subtasks_json) {
      try { t.subtasks = JSON.parse(t.subtasks_json); } catch (err) { t.subtasks = []; }
    }
    return t;
  });
  const ownFolders = filterByOwner(getSheetRowsAsObjects(userSs, "Folders"), userEmail);

  const ownMerchantIds = {};
  ownMerchants.forEach(m => { ownMerchantIds[m.id] = true; });
  getSheetRowsAsObjects(ss, "Shared_Chains").forEach(sc => {
    const scOwner = String(sc.owner_email || "").trim().toLowerCase();
    const sharedList = String(sc.shared_with || "").toLowerCase().split(/[,;\s]+/).filter(Boolean);
    const canView = scOwner !== userEmail && (sharedList.includes(userEmail) || verifiedUser.role === "ADMIN");
    if (!canView || !sc.id || ownMerchantIds[sc.id]) return;
    try {
      const mObj = JSON.parse(sc.merchant_json || "{}");
      if (mObj && mObj.id) {
        mObj._shared = true;
        mObj._shared_owner = scOwner;
        ownMerchants.push(mObj);
        ownMerchantIds[mObj.id] = true;
        (JSON.parse(sc.projects_json || "[]") || []).forEach(p => { p._shared = true; ownProjects.push(p); });
        (JSON.parse(sc.tasks_json || "[]") || []).forEach(t => { t._shared = true; ownTasks.push(t); });
        (JSON.parse(sc.stakeholders_json || "[]") || []).forEach(s => { s._shared = true; ownStakeholders.push(s); });
        (JSON.parse(sc.folders_json || "[]") || []).forEach(f => { f._shared = true; ownFolders.push(f); });
      }
    } catch (err) {}
  });

  return {
    success: true,
    user: verifiedUser,
    sheet_id: userWorkspace.sheetId,
    merchants: ownMerchants,
    stakeholders: ownStakeholders,
    projects: ownProjects,
    tasks: ownTasks,
    meetings: filterByOwner(getSheetRowsAsObjects(userSs, "Meetings"), userEmail),
    folders: ownFolders,
    onboarding: filterByOwner(getSheetRowsAsObjects(userSs, "Onboarding"), userEmail).map(ob => {
      ob.graduated = String(ob.graduated).toUpperCase() === "TRUE" || ob.graduated === true;
      ob.total_steps = Number(ob.total_steps || 18);
      ob.progress_rate = Number(ob.progress_rate || 0);
      ob.completed_steps = Number(ob.completed_steps || 0);
      if (ob.tasks_json) {
        try { ob.tasks = JSON.parse(ob.tasks_json); } catch (err) { ob.tasks = []; }
      }
      if (ob.vetting_done_ids_json) {
        try { ob.vetting_done_ids = JSON.parse(ob.vetting_done_ids_json); } catch (err) { ob.vetting_done_ids = []; }
      }
      if (ob.email_meta_json) {
        try { ob.email_meta = JSON.parse(ob.email_meta_json); } catch (err) { ob.email_meta = {}; }
      }
      return ob;
    }),
    mcc_master: getSheetRowsAsObjects(ss, "MCC_Master"),
    app_launcher: getCompanyAppLauncherConfig_(ss),
    cal_token: getOrCreateCalendarToken_(userEmail, false),
    timestamp: new Date().toISOString()
  };
}

/**
 * Trả về cấu hình App Launcher & Đường dẫn nội bộ cho user đã xác thực (không lộ trên repo GitHub Public).
 * Ưu tiên đọc từ sheet "AppConfig" (nếu có), sau đó đến Script Property "COMPANY_APP_LAUNCHER_JSON".
 */
function getCompanyAppLauncherConfig_(ss) {
  const result = { apps: [], local_paths: [] };
  try {
    const rows = getSheetRowsAsObjects(ss, "AppConfig");
    if (rows && rows.length > 0) {
      rows.forEach((r, idx) => {
        const kind = String(r.type || "").trim().toUpperCase();
        const item = {
          id: String(r.id || `cfg-${idx}`),
          name: String(r.name || "").trim(),
          group: String(r.group || "").trim(),
          keywords: String(r.keywords || r.name || "").toLowerCase()
        };
        if (!item.name) return;
        if (kind === "APP") {
          result.apps.push({
            ...item,
            desc: String(r.desc || "").trim(),
            url: String(r.url_or_path || "").trim(),
            icon: String(r.icon || "globe").trim()
          });
        } else if (kind === "PATH") {
          result.local_paths.push({
            ...item,
            path: String(r.url_or_path || "").trim(),
            note: String(r.note || r.desc || "").trim()
          });
        }
      });
      return result;
    }
  } catch (err) {}

  try {
    const raw = PropertiesService.getScriptProperties().getProperty("COMPANY_APP_LAUNCHER_JSON");
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.apps)) result.apps = parsed.apps;
      if (Array.isArray(parsed.local_paths)) result.local_paths = parsed.local_paths;
    }
  } catch (err) {}
  return result;
}

/**
 * Ghi cô lập theo owner_email: Giữ nguyên dữ liệu của 9 nhân sự khác
 */
function upsertOwnerRowsToSheet(ss, sheetName, headers, userEmail, ownerRows) {
  let sheet = ss.getSheetByName(sheetName) || ss.insertSheet(sheetName);
  const existing = getSheetRowsAsObjects(ss, sheetName);
  const target = String(userEmail || "").trim().toLowerCase();
  const nowIso = new Date().toISOString();

  const otherUsersRows = existing.filter(r => String(r.owner_email || "").trim().toLowerCase() !== target);
  const existingOwnerCount = existing.length - otherUsersRows.length;
  const protectedSheets = ["Merchants", "Stakeholders", "Projects"];
  if (protectedSheets.indexOf(sheetName) !== -1 && existingOwnerCount > 1 && (!ownerRows || ownerRows.length === 0)) {
    return; // Chống ghi đè rỗng làm mất toàn bộ dữ liệu đối tác / đầu mối / dự án
  }
  const taggedOwnerRows = (ownerRows || []).map(r => ({
    ...r,
    owner_email: target,
    updated_at: nowIso
  }));

  const merged = otherUsersRows.concat(taggedOwnerRows);
  sheet.clear();
  sheet.appendRow(headers);
  if (merged.length > 0) {
    const matrix = merged.map(r => headers.map(h => r[h] !== undefined && r[h] !== null ? r[h] : ""));
    sheet.getRange(2, 1, matrix.length, headers.length).setValues(matrix);
  }
}

/**
 * POST request: LockService 15s + Xác thực Email/PIN + Đổi PIN + Admin cấp tài khoản
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const body = JSON.parse(e.postData.contents);
    const action = body.action;
    const ownerEmail = String(body.owner_email || body.user_email || "").trim().toLowerCase();
    const ownerPin = String(body.owner_pin || body.user_pin || "").trim();
    const sessionToken = String(body.session_token || "").trim();

    if (action === "LOGIN") {
      const loginUser = verifyUserCredentials(ss, ownerEmail, ownerPin);
      if (!loginUser) {
        return resJSON({ success: false, status: 403, error: "Email chưa được cấp quyền hoặc Mã PIN không chính xác." });
      }
      const sess = issueSessionToken_(loginUser);
      const calToken = getOrCreateCalendarToken_(loginUser.email, false);
      return resJSON({
        success: true,
        user: loginUser,
        session_token: sess.session_token,
        expires_at: sess.expires_at,
        max_expires_at: sess.max_expires_at,
        cal_token: calToken
      });
    }

    if (action === "LOGOUT") {
      revokeSessionToken_(sessionToken);
      return resJSON({ success: true });
    }

    let verifiedUser = null;
    let sessionMeta = null;
    if (sessionToken) {
      sessionMeta = verifySessionToken_(ss, ownerEmail, sessionToken);
      if (sessionMeta) verifiedUser = sessionMeta.user;
    } else if (ownerPin) {
      verifiedUser = verifyUserCredentials(ss, ownerEmail, ownerPin);
    }

    if (!verifiedUser) {
      return resJSON({
        success: false,
        status: sessionToken ? 401 : 403,
        error: sessionToken
          ? "401 Unauthorized: Phiên đăng nhập đã hết hạn hoặc bị thu hồi. Vui lòng đăng nhập lại."
          : "403 Forbidden: Email hoặc Session Token không hợp lệ."
      });
    }

    const nowIso = new Date().toISOString();

    if (action === "GET_DATA") {
      const dataPayload = buildGetDataPayload_(ss, ownerEmail, verifiedUser);
      if (sessionMeta) dataPayload.expires_at = sessionMeta.expires_at;
      return resJSON(dataPayload);
    }

    if (action === "LIST_USERS") {
      if (verifiedUser.role !== "ADMIN") {
        return resJSON({ success: false, status: 403, error: "Chỉ Admin mới có quyền xem danh sách tài khoản." });
      }
      purgeExpiredDeletedUsers(ss);
      const allUsers = getSheetRowsAsObjects(ss, "Users").map(u => ({
        email: String(u.email || "").trim().toLowerCase(),
        name: u.name || "Nhân sự Omni",
        role: String(u.role || "USER").toUpperCase(),
        active: String(u.active).toUpperCase() !== "FALSE",
        deleted_at: u.deleted_at || "",
        purge_after: u.purge_after || ""
      }));
      return resJSON({ success: true, users: allUsers });
    }

    if (action === "SYNC_GOOGLE_CALENDAR") {
      const userWorkspace = getOrCreateUserWorkspaceSpreadsheet(ss, ownerEmail, verifiedUser.name);
      const mergedMeetings = syncTwoWayGoogleCalendar(userWorkspace.userSs, ownerEmail);
      return resJSON({ success: true, meetings: mergedMeetings, message: "Đã đồng bộ lịch 2 chiều với Google Calendar!" });
    }

    if (action === "GET_EXTERNAL_LEADS") {
      const sheetId = String(body.sheet_id || DEFAULT_EXTERNAL_LEADS_SHEET_ID).trim();
      const gid = String(body.gid || DEFAULT_EXTERNAL_LEADS_GID).trim();
      if (body.sync_master !== false) {
        try { syncNewLeadsFromV4MasterSheet_(sheetId, gid); } catch (syncErr) {}
      }
      const targetSheet = openExternalLeadSheet_(sheetId, gid);
      if (!targetSheet) return resJSON({ success: false, error: "Không mở được Google Sheet Leads (" + sheetId + ")." });
      const values = targetSheet.getDataRange().getValues();
      if (values.length < 2) return resJSON({ success: true, leads: [] });
      const headers = values[0].map(h => String(h || "").trim());
      const leads = [];
      for (let r = 1; r < values.length; r++) {
        const obj = {};
        let hasData = false;
        headers.forEach((h, cIdx) => {
          if (!h) return;
          const val = values[r][cIdx];
          if (val !== "" && val !== null && val !== undefined) hasData = true;
          obj[h] = val instanceof Date ? Utilities.formatDate(val, "Asia/Ho_Chi_Minh", "yyyy-MM-dd") : String(val || "");
        });
        if (hasData) leads.push(obj);
      }
      return resJSON({ success: true, leads: leads });
    }

    if (action === "ROTATE_CALENDAR_TOKEN") {
      const nextCalToken = getOrCreateCalendarToken_(ownerEmail, true);
      return resJSON({ success: true, cal_token: nextCalToken });
    }

    // Đổi Mã PIN cá nhân
    if (action === "CHANGE_PIN") {
      const oldPin = String(body.old_pin || ownerPin || "").trim();
      if (oldPin && !verifyUserCredentials(ss, ownerEmail, oldPin)) {
        return resJSON({ success: false, message: "Mã PIN hiện tại không đúng." });
      }
      const newPin = String(body.new_pin || "").trim();
      if (newPin.length < 4) return resJSON({ success: false, message: "Mã PIN mới phải từ 4 ký tự trở lên." });
      const users = getSheetRowsAsObjects(ss, "Users");
      let updated = false;
      for (let i = 0; i < users.length; i++) {
        if (String(users[i].email || "").trim().toLowerCase() === ownerEmail) {
          users[i].pin = newPin;
          users[i].updated_at = nowIso;
          updated = true;
          break;
        }
      }
      if (!updated) return resJSON({ success: false, message: "Không tìm thấy tài khoản." });
      writeUsersSheetRows(ss, users);
      const nextSess = issueSessionToken_(verifiedUser);
      revokeSessionToken_(sessionToken);
      return resJSON({
        success: true,
        session_token: nextSess.session_token,
        expires_at: nextSess.expires_at,
        message: "Đã cập nhật Mã PIN mới trên Google Sheets!"
      });
    }

    // Admin cấp / cập nhật tài khoản nhân sự Omni
    if (action === "ADMIN_UPSERT_USER") {
      if (verifiedUser.role !== "ADMIN") {
        return resJSON({ success: false, status: 403, error: "Chỉ Admin mới có quyền cấp tài khoản." });
      }
      const target = body.target_user || {};
      const tEmail = String(target.email || "").trim().toLowerCase();
      if (!tEmail) return resJSON({ success: false, message: "Thiếu email tài khoản mới." });

      const users = getSheetRowsAsObjects(ss, "Users");
      const idx = users.findIndex(u => String(u.email || "").trim().toLowerCase() === tEmail);
      const existing = idx !== -1 ? users[idx] : {};
      const nextObj = {
        email: tEmail,
        name: target.name || existing.name || "Nhân sự Omni",
        role: target.role || existing.role || "USER",
        pin: String(target.pin || existing.pin || Math.floor(100000 + Math.random() * 900000)),
        active: target.active === false || String(target.active).toUpperCase() === "FALSE" ? "FALSE" : "TRUE",
        deleted_at: target.deleted_at !== undefined ? target.deleted_at : (existing.deleted_at || ""),
        purge_after: target.purge_after !== undefined ? target.purge_after : (existing.purge_after || ""),
        updated_at: nowIso,
        sheet_id: target.sheet_id !== undefined ? target.sheet_id : (existing.sheet_id || "")
      };
      if (idx !== -1) users[idx] = nextObj;
      else users.push(nextObj);
      writeUsersSheetRows(ss, users);

      if (nextObj.active === "TRUE" && !nextObj.sheet_id) {
        try {
          getOrCreateUserWorkspaceSpreadsheet(ss, tEmail, nextObj.name);
        } catch (err) {}
      }

      let emailSent = false;
      if (body.send_welcome_email === true && nextObj.active === "TRUE") {
        emailSent = sendBportalAccountHandoverEmail(nextObj, ownerEmail);
      }
      return resJSON({
        success: true,
        email_sent: emailSent,
        message: emailSent
          ? `Đã lưu tài khoản & gửi Email bàn giao tới ${tEmail}`
          : `Đã lưu tài khoản ${tEmail}`
      });
    }

    // Admin gửi lại Email bàn giao tài khoản BPortal
    if (action === "ADMIN_SEND_HANDOVER_EMAIL") {
      if (verifiedUser.role !== "ADMIN") {
        return resJSON({ success: false, status: 403, error: "Chỉ Admin mới có quyền gửi email bàn giao." });
      }
      const tEmail = String(body.target_email || "").trim().toLowerCase();
      const users = getSheetRowsAsObjects(ss, "Users");
      const targetUser = users.find(u => String(u.email || "").trim().toLowerCase() === tEmail && !String(u.deleted_at || "").trim());
      if (!targetUser) return resJSON({ success: false, message: "Không tìm thấy tài khoản " + tEmail });
      const sent = sendBportalAccountHandoverEmail(targetUser, ownerEmail);
      return resJSON({
        success: sent,
        message: sent ? `Đã gửi Email bàn giao tài khoản tới ${tEmail}!` : "Không thể gửi Email bàn giao."
      });
    }

    // Admin xóa mềm tài khoản (chờ 7 ngày trước khi xóa sạch dữ liệu)
    if (action === "ADMIN_DELETE_USER") {
      if (verifiedUser.role !== "ADMIN") {
        return resJSON({ success: false, status: 403, error: "Chỉ Admin mới có quyền xóa tài khoản." });
      }
      const tEmail = String(body.target_email || "").trim().toLowerCase();
      if (!tEmail || tEmail === ownerEmail) {
        return resJSON({ success: false, message: "Không thể tự xóa tài khoản đang đăng nhập." });
      }
      const users = getSheetRowsAsObjects(ss, "Users");
      const idx = users.findIndex(u => String(u.email || "").trim().toLowerCase() === tEmail);
      if (idx === -1) return resJSON({ success: false, message: "Không tìm thấy tài khoản " + tEmail });

      const purgeAfterIso = new Date(Date.now() + 7 * 86400000).toISOString();
      users[idx].active = "FALSE";
      users[idx].deleted_at = nowIso;
      users[idx].purge_after = purgeAfterIso;
      users[idx].updated_at = nowIso;
      writeUsersSheetRows(ss, users);
      return resJSON({ success: true, purge_after: purgeAfterIso, message: `Đã đưa ${tEmail} vào chờ xóa (dữ liệu sẽ bị xóa sau 7 ngày nếu không khôi phục).` });
    }

    // Admin khôi phục tài khoản đang chờ xóa trong vòng 7 ngày
    if (action === "ADMIN_RESTORE_USER") {
      if (verifiedUser.role !== "ADMIN") {
        return resJSON({ success: false, status: 403, error: "Chỉ Admin mới có quyền khôi phục tài khoản." });
      }
      const tEmail = String(body.target_email || "").trim().toLowerCase();
      const users = getSheetRowsAsObjects(ss, "Users");
      const idx = users.findIndex(u => String(u.email || "").trim().toLowerCase() === tEmail);
      if (idx === -1) return resJSON({ success: false, message: "Không tìm thấy tài khoản " + tEmail });

      users[idx].active = "TRUE";
      users[idx].deleted_at = "";
      users[idx].purge_after = "";
      users[idx].updated_at = nowIso;
      writeUsersSheetRows(ss, users);
      return resJSON({ success: true, message: "Đã khôi phục tài khoản & toàn bộ dữ liệu cho " + tEmail });
    }

    // Admin xóa vĩnh viễn NGAY LẬP TỨC toàn bộ tài khoản + dữ liệu (không cần chờ hết 7 ngày)
    if (action === "ADMIN_PURGE_USER") {
      if (verifiedUser.role !== "ADMIN") {
        return resJSON({ success: false, status: 403, error: "Chỉ Admin mới có quyền xóa vĩnh viễn tài khoản." });
      }
      const tEmail = String(body.target_email || "").trim().toLowerCase();
      if (!tEmail || tEmail === ownerEmail) {
        return resJSON({ success: false, message: "Không thể tự xóa tài khoản đang đăng nhập." });
      }
      const allUsersNow = getSheetRowsAsObjects(ss, "Users");
      const targetObj = allUsersNow.find(u => String(u.email || "").trim().toLowerCase() === tEmail);
      const removedDataCount = purgeUserDataFromAllSheets(ss, tEmail);
      if (targetObj && targetObj.sheet_id) {
        try { DriveApp.getFileById(String(targetObj.sheet_id).trim()).setTrashed(true); } catch (err) {}
      }
      const users = allUsersNow.filter(u => String(u.email || "").trim().toLowerCase() !== tEmail);
      writeUsersSheetRows(ss, users);
      invalidateUsersCache(tEmail);
      return resJSON({ success: true, removed_rows: removedDataCount, message: `Đã xóa vĩnh viễn ${tEmail} và ${removedDataCount} dòng dữ liệu liên quan.` });
    }

    if (action === "SYNC_FULL_STATE") {
      const userSs = getOrCreateUserWorkspaceSpreadsheet(ss, ownerEmail, verifiedUser.name).userSs;
      const ownOnly = (arr) => (arr || []).filter(item => !item._shared);
      if (Array.isArray(body.merchants)) {
        const ownMerchants = ownOnly(body.merchants);
        upsertOwnerRowsToSheet(userSs, "Merchants", USER_SHEET_SCHEMAS.Merchants, ownerEmail,
          ownMerchants.map(m => ({
            ...m,
            commercial_spec_json: JSON.stringify(m.commercial_spec || {}),
            shared_with: m.shared_with || ""
          }))
        );
        // Cập nhật Shared_Chains trên Master Sheet cho các chuỗi có gắn shared_with
        const sharedMerchants = ownMerchants.filter(m => String(m.shared_with || "").trim());
        const scHeaders = ["id", "merchant_json", "projects_json", "tasks_json", "stakeholders_json", "folders_json", "shared_with", "owner_email", "updated_at"];
        const ownProjects = ownOnly(body.projects);
        const ownTasks = ownOnly(body.tasks);
        const ownStakeholders = ownOnly(body.stakeholders);
        const ownFolders = ownOnly(body.folders);
        const scRows = sharedMerchants.map(m => {
          const mProjs = ownProjects.filter(p => p.merchant_id === m.id);
          const pIds = {};
          mProjs.forEach(p => { pIds[p.id] = true; });
          return {
            id: m.id,
            merchant_json: JSON.stringify(m),
            projects_json: JSON.stringify(mProjs),
            tasks_json: JSON.stringify(ownTasks.filter(t => pIds[t.project_id])),
            stakeholders_json: JSON.stringify(ownStakeholders.filter(s => s.merchant_id === m.id)),
            folders_json: JSON.stringify(ownFolders.filter(f => f.merchant_id === m.id)),
            shared_with: String(m.shared_with || "").trim().toLowerCase(),
            owner_email: ownerEmail,
            updated_at: nowIso
          };
        });
        if (scRows.length > 0 || ss.getSheetByName("Shared_Chains")) {
          upsertOwnerRowsToSheet(ss, "Shared_Chains", scHeaders, ownerEmail, scRows);
        }
      }
      if (Array.isArray(body.stakeholders)) {
        upsertOwnerRowsToSheet(userSs, "Stakeholders", USER_SHEET_SCHEMAS.Stakeholders, ownerEmail, ownOnly(body.stakeholders));
      }
      if (Array.isArray(body.projects)) {
        upsertOwnerRowsToSheet(userSs, "Projects", USER_SHEET_SCHEMAS.Projects, ownerEmail,
          ownOnly(body.projects).map(p => ({ ...p, is_blocked: p.is_blocked ? "TRUE" : "FALSE", is_archived: p.is_archived ? "TRUE" : "FALSE", notes_json: JSON.stringify(p.notes || []) }))
        );
      }
      if (Array.isArray(body.tasks)) {
        upsertOwnerRowsToSheet(userSs, "Tasks", USER_SHEET_SCHEMAS.Tasks, ownerEmail,
          ownOnly(body.tasks).map(t => ({
            ...t,
            is_overdue: t.is_overdue ? "TRUE" : "FALSE",
            ball_in_court: t.ball_in_court || "INTERNAL",
            subtasks_json: JSON.stringify(t.subtasks || []),
            meeting_id: t.meeting_id || "",
            onboarding_id: t.onboarding_id || ""
          }))
        );
      }
      if (Array.isArray(body.meetings)) {
        const syncedMeetings = pushMeetingsToGoogleCalendar(userSs, ownerEmail, body.meetings);
        upsertOwnerRowsToSheet(userSs, "Meetings", USER_SHEET_SCHEMAS.Meetings, ownerEmail, syncedMeetings);
      }
      if (Array.isArray(body.folders)) {
        upsertOwnerRowsToSheet(userSs, "Folders", USER_SHEET_SCHEMAS.Folders, ownerEmail, ownOnly(body.folders));
      }
      if (Array.isArray(body.onboarding)) {
        upsertOwnerRowsToSheet(userSs, "Onboarding", USER_SHEET_SCHEMAS.Onboarding, ownerEmail,
          body.onboarding.map(o => ({
            ...o,
            graduated: o.graduated ? "TRUE" : "FALSE",
            tasks_json: JSON.stringify(o.tasks || []),
            vetting_done_ids_json: JSON.stringify(o.vetting_done_ids || []),
            email_meta_json: JSON.stringify(o.email_meta || {}),
            current_stage: o.current_stage || "",
            progress_rate: o.progress_rate || 0,
            completed_steps: o.completed_steps || 0,
            sla_paused_at: o.sla_paused_at || "",
            sla_paused_reason: o.sla_paused_reason || "",
            sla_pause_owner: o.sla_pause_owner || ""
          }))
        );
      }
      return resJSON({ success: true, message: "Đã đồng bộ dữ liệu vào Google Sheet riêng của " + ownerEmail });
    }

    if (action === "SEND_REMINDER_EMAIL") {
      const recipient = String(body.recipient_email || ownerEmail).trim();
      const subject = String(body.subject || "[BPortal] Nhắc hẹn công việc").trim();
      const textBody = String(body.body || "").trim();
      if (recipient) {
        MailApp.sendEmail({
          to: recipient,
          name: "Hệ Thống Quản Lý BPortal",
          subject: subject,
          body: textBody
        });
      }
      return resJSON({ success: true, message: "Đã gửi email nhắc hẹn tới " + recipient });
    }

    if (action === "REGISTER_PUSH_TOKEN") {
      const token = String(body.token || "").trim();
      if (!token) return resJSON({ success: false, message: "Thiếu FCM token" });
      let sheet = ss.getSheetByName("PushTokens");
      if (!sheet) {
        sheet = ss.insertSheet("PushTokens");
        sheet.appendRow(["owner_email", "token", "platform", "updated_at"]);
      }
      const rows = getSheetRowsAsObjects(ss, "PushTokens");
      for (let i = 0; i < rows.length; i++) {
        if (String(rows[i].token || "").trim() === token) {
          sheet.getRange(i + 2, 1).setValue(ownerEmail);
          sheet.getRange(i + 2, 3).setValue(body.platform || "Web");
          sheet.getRange(i + 2, 4).setValue(nowIso);
          return resJSON({ success: true, message: "Đã cập nhật FCM token" });
        }
      }
      sheet.appendRow([ownerEmail, token, body.platform || "Web", nowIso]);
      return resJSON({ success: true, message: "Đã đăng ký FCM token mới" });
    }

    if (action === "CREATE_TASK") {
      const userSs = getOrCreateUserWorkspaceSpreadsheet(ss, ownerEmail, verifiedUser.name).userSs;
      let sheet = userSs.getSheetByName("Tasks");
      if (!sheet) {
        sheet = userSs.insertSheet("Tasks");
        sheet.appendRow(USER_SHEET_SCHEMAS.Tasks);
      }
      const newId = body.id || ("t-" + Date.now());
      sheet.appendRow([
        newId, body.type || "COMMERCIAL", body.project_id || "", body.title || "Nhiệm vụ mới",
        body.pic || "Bryan", body.stage || "STAGE_TODO", body.priority || "TRUNG BÌNH",
        body.due_date || "", body.reminder_minutes || "", body.notify_channels || "",
        body.is_overdue === true ? "TRUE" : "FALSE", body.completed_at || "",
        ownerEmail, nowIso
      ]);
      return resJSON({ success: true, id: newId, message: "Đã ghi đầu việc vào Google Sheet riêng" });
    }

    if (action === "UPSERT_CUSTOM_MCC") {
      const rec = body.record || {};
      const code = String(rec.c || "").replace(/\D/g, "").slice(0, 4);
      const desc = String(rec.d || "").trim();
      if (code.length !== 4 || !desc) {
        return resJSON({ success: false, message: "Thiếu mã MCC 4 số hoặc mô tả dịch vụ." });
      }
      const headers = ["c", "m", "co", "s", "d", "precedent", "updated_by", "updated_at"];
      let sheet = ss.getSheetByName("MCC_Master");
      if (!sheet) {
        sheet = ss.insertSheet("MCC_Master");
        sheet.appendRow(headers);
      }
      sheet.appendRow([
        code,
        String(rec.m || "MCC Bổ Sung").trim(),
        String(rec.co || "Đối tác nội bộ").trim(),
        String(rec.s || "Khác").trim(),
        desc,
        String(rec.precedent || "").trim(),
        ownerEmail,
        nowIso
      ]);
      return resJSON({ success: true, message: "Đã lưu MCC " + code + " vào MCC_Master dùng chung!" });
    }

    if (action === "UPDATE_BLOCKER") {
      const userSs = getOrCreateUserWorkspaceSpreadsheet(ss, ownerEmail, verifiedUser.name).userSs;
      const sheet = userSs.getSheetByName("Projects");
      if (!sheet) return resJSON({ success: false, message: "Không tìm thấy Sheet Projects" });
      const rows = getSheetRowsAsObjects(userSs, "Projects");
      const projId = String(body.project_id || "").trim();
      for (let i = 0; i < rows.length; i++) {
        if (String(rows[i].id || "").trim() === projId && String(rows[i].owner_email || "").trim().toLowerCase() === ownerEmail) {
          sheet.getRange(i + 2, 8).setValue(body.is_blocked ? "TRUE" : "FALSE");
          sheet.getRange(i + 2, 9).setValue(body.blocker_reason || "");
          sheet.getRange(i + 2, 10).setValue(body.blocker_owner || "");
          sheet.getRange(i + 2, 15).setValue(nowIso);
          return resJSON({ success: true, message: "Đã cập nhật trạng thái vướng mắc" });
        }
      }
      return resJSON({ success: false, message: "Không tìm thấy dự án thuộc quyền sở hữu của " + ownerEmail });
    }

    if (action === "SYNC_PIPELINE_LEAD") {
      const sheetId = String(body.sheet_id || DEFAULT_EXTERNAL_LEADS_SHEET_ID).trim();
      const gid = String(body.gid || DEFAULT_EXTERNAL_LEADS_GID).trim();
      const targetSheet = openExternalLeadSheet_(sheetId, gid);
      if (!targetSheet) return resJSON({ success: false, message: "Không mở được Google Sheet Leads (" + sheetId + ")." });

      const deal = body.deal || {};
      const values = targetSheet.getDataRange().getValues();
      if (values.length === 0) return resJSON({ success: false, message: "Google Sheet Leads chưa có dòng tiêu đề." });
      const headers = values[0].map(h => String(h || "").trim());

      const colLeadId = findHeaderColIndex_(headers, ["lead id"]);
      const colBrand = findHeaderColIndex_(headers, ["thương hiệu", "brand", "chuỗi"]);
      const colLegal = findHeaderColIndex_(headers, ["pháp nhân", "legal"]);
      const colMst = findHeaderColIndex_(headers, ["mst", "mã số thuế"]);
      const colStage = findHeaderColIndex_(headers, ["deal stage"]);
      const colNextAction = findHeaderColIndex_(headers, ["next action"]);
      const colNextDue = findHeaderColIndex_(headers, ["next action due"]);
      const colNote = findHeaderColIndex_(headers, ["ghi chú & giả thuyết", "ghi chú"]);
      const colUpdated = findHeaderColIndex_(headers, ["ngày cập nhật"]);
      const colContact = findHeaderColIndex_(headers, ["contact công khai", "contact"]);
      const colModel = findHeaderColIndex_(headers, ["giải pháp payoo", "giải pháp"]);
      const colLegalRep = findHeaderColIndex_(headers, ["người đại diện pháp luật", "người đại diện"]);
      const colMobile = findHeaderColIndex_(headers, ["sđt di động (mst)", "sđt di động"]);
      const colLinkedin = findHeaderColIndex_(headers, ["linkedin"]);
      const colCompetitor = findHeaderColIndex_(headers, ["đối thủ đang dùng", "đối thủ"]);
      const colCompExpiry = findHeaderColIndex_(headers, ["hết hạn hđ đối thủ", "hết hạn hợp đồng đối thủ"]);
      const colBnewsHook = findHeaderColIndex_(headers, ["cớ tiếp cận bnews", "cớ tiếp cận"]);

      const targetLeadId = String(deal.lead_id || "").trim().toLowerCase();
      const targetBrand = String(deal.brand || "").trim().toLowerCase();
      let matchedRowIdx = -1;

      for (let r = 1; r < values.length; r++) {
        const rowLeadId = colLeadId >= 0 ? String(values[r][colLeadId] || "").trim().toLowerCase() : "";
        const rowBrand = colBrand >= 0 ? String(values[r][colBrand] || "").trim().toLowerCase() : "";
        if ((targetLeadId && rowLeadId === targetLeadId) || (targetBrand && rowBrand === targetBrand)) {
          matchedRowIdx = r + 1;
          break;
        }
      }

      const todayStr = Utilities.formatDate(new Date(), "Asia/Ho_Chi_Minh", "yyyy-MM-dd");
      const sheetStage = String(body.sheet_stage || "").trim();
      const latestNote = Array.isArray(deal.notes) && deal.notes.length > 0 ? String(deal.notes[0] || "") : "";

      if (matchedRowIdx > 0) {
        if (colStage >= 0 && sheetStage) targetSheet.getRange(matchedRowIdx, colStage + 1).setValue(sheetStage);
        if (colNextAction >= 0 && deal.next_action !== undefined) targetSheet.getRange(matchedRowIdx, colNextAction + 1).setValue(String(deal.next_action || ""));
        if (colNextDue >= 0 && deal.followup_date !== undefined) targetSheet.getRange(matchedRowIdx, colNextDue + 1).setValue(String(deal.followup_date || ""));
        if (colLegal >= 0 && deal.legal_name) targetSheet.getRange(matchedRowIdx, colLegal + 1).setValue(String(deal.legal_name));
        if (colMst >= 0 && deal.tax_code) targetSheet.getRange(matchedRowIdx, colMst + 1).setValue(String(deal.tax_code));
        if (colNote >= 0 && latestNote) targetSheet.getRange(matchedRowIdx, colNote + 1).setValue(latestNote);
        if (colLegalRep >= 0 && deal.legal_rep) targetSheet.getRange(matchedRowIdx, colLegalRep + 1).setValue(String(deal.legal_rep));
        if (colMobile >= 0 && deal.phone) targetSheet.getRange(matchedRowIdx, colMobile + 1).setValue(String(deal.phone));
        if (colLinkedin >= 0 && deal.linkedin) targetSheet.getRange(matchedRowIdx, colLinkedin + 1).setValue(String(deal.linkedin));
        if (colCompetitor >= 0 && deal.competitor !== undefined) targetSheet.getRange(matchedRowIdx, colCompetitor + 1).setValue(String(deal.competitor || ""));
        if (colCompExpiry >= 0 && deal.competitor_expiry !== undefined) targetSheet.getRange(matchedRowIdx, colCompExpiry + 1).setValue(String(deal.competitor_expiry || ""));
        if (colBnewsHook >= 0 && deal.bnews_hook !== undefined) targetSheet.getRange(matchedRowIdx, colBnewsHook + 1).setValue(String(deal.bnews_hook || ""));
        if (colUpdated >= 0) targetSheet.getRange(matchedRowIdx, colUpdated + 1).setValue(todayStr);
        return resJSON({ success: true, mode: "updated", row: matchedRowIdx, message: "Đã đồng bộ lên Google Sheet Leads!" });
      }

      if (body.append_if_missing !== false && targetBrand) {
        const newRow = new Array(headers.length).fill("");
        if (colLeadId >= 0) newRow[colLeadId] = deal.lead_id || ("BP-" + Date.now().toString().slice(-6));
        if (colBrand >= 0) newRow[colBrand] = deal.brand || "";
        if (colLegal >= 0) newRow[colLegal] = deal.legal_name || "";
        if (colMst >= 0) newRow[colMst] = deal.tax_code || "";
        if (colContact >= 0) newRow[colContact] = [deal.contact_name, deal.phone].filter(Boolean).join(" • ");
        if (colModel >= 0) newRow[colModel] = deal.model || "";
        if (colStage >= 0) newRow[colStage] = sheetStage || "Connected";
        if (colNextAction >= 0) newRow[colNextAction] = deal.next_action || "";
        if (colNextDue >= 0) newRow[colNextDue] = deal.followup_date || "";
        if (colNote >= 0) newRow[colNote] = latestNote;
        if (colLegalRep >= 0 && deal.legal_rep) newRow[colLegalRep] = deal.legal_rep;
        if (colMobile >= 0 && deal.phone) newRow[colMobile] = deal.phone;
        if (colLinkedin >= 0 && deal.linkedin) newRow[colLinkedin] = deal.linkedin;
        if (colCompetitor >= 0 && deal.competitor) newRow[colCompetitor] = deal.competitor;
        if (colCompExpiry >= 0 && deal.competitor_expiry) newRow[colCompExpiry] = deal.competitor_expiry;
        if (colBnewsHook >= 0 && deal.bnews_hook) newRow[colBnewsHook] = deal.bnews_hook;
        if (colUpdated >= 0) newRow[colUpdated] = todayStr;
        targetSheet.appendRow(newRow);
        return resJSON({ success: true, mode: "appended", message: "Đã thêm thương vụ mới vào Google Sheet Leads!" });
      }

      return resJSON({ success: true, mode: "skipped", message: "Không tìm thấy dòng khớp trên Sheet." });
    }

    return resJSON({ success: false, message: "Action không hợp lệ: " + action });
  } catch (err) {
    return resJSON({ success: false, error: err.toString() });
  } finally {
    lock.releaseLock();
  }
}

function resJSON(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

function sendDailyDigestEmail() {
  try { syncNewLeadsFromV4MasterSheet_(DEFAULT_EXTERNAL_LEADS_SHEET_ID, DEFAULT_EXTERNAL_LEADS_GID); } catch (syncErr) {}
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const bryanEmail = PropertiesService.getScriptProperties().getProperty("DIGEST_OWNER_EMAIL") || Session.getActiveUser().getEmail() || "";
  if (!bryanEmail) return;
  const todayStr = Utilities.formatDate(new Date(), "Asia/Ho_Chi_Minh", "yyyy-MM-dd");
  const todayDisplay = Utilities.formatDate(new Date(), "Asia/Ho_Chi_Minh", "dd/MM/yyyy");
  const todayMs = new Date(todayStr + "T00:00:00").getTime();

  const meetings = filterByOwner(getSheetRowsAsObjects(ss, "Meetings"), bryanEmail).filter(m => m.date === todayStr);
  const tasks = filterByOwner(getSheetRowsAsObjects(ss, "Tasks"), bryanEmail).filter(t => t.stage !== "STAGE_DONE");
  const merchants = filterByOwner(getSheetRowsAsObjects(ss, "Merchants"), bryanEmail);
  const projects = filterByOwner(getSheetRowsAsObjects(ss, "Projects"), bryanEmail).filter(p => String(p.is_blocked).toUpperCase() === "TRUE");

  const dueSoonOrOverdueTasks = tasks.filter(t => {
    if (!t.due_date) return false;
    const diffDays = Math.round((new Date(t.due_date + "T00:00:00").getTime() - todayMs) / 86400000);
    return diffDays <= 2;
  });

  const expiringContracts = merchants.filter(m => {
    if (!m.contract_expiry_date) return false;
    const diffDays = Math.round((new Date(m.contract_expiry_date + "T00:00:00").getTime() - todayMs) / 86400000);
    return diffDays <= 30;
  });

  const lines = [
    "Chào Bryan,",
    "Dưới đây là tổng hợp công việc & nhắc hẹn tự động ngày " + todayDisplay + ":",
    "",
    "1. LỊCH HỌP HÔM NAY (" + meetings.length + "):",
    ...(meetings.length ? meetings.map(m => "   - " + (m.time || "") + " | " + m.title + " (" + (m.partner || "Nội bộ") + ")") : ["   - Không có lịch họp hôm nay."]),
    "",
    "2. ĐẦU VIỆC QUÁ HẠN & SẮP ĐẾN HẠN 48H (" + dueSoonOrOverdueTasks.length + "):",
    ...(dueSoonOrOverdueTasks.length ? dueSoonOrOverdueTasks.map(t => "   - " + t.title + " | Hạn: " + t.due_date + " | Phụ trách: " + t.pic) : ["   - Không có đầu việc sắp/quá hạn."]),
    "",
    "3. DỰ ÁN ĐANG CÓ VƯỚNG MẮC (" + projects.length + "):",
    ...(projects.length ? projects.map(p => "   - " + p.title + ": " + p.blocker_reason) : ["   - Mọi dự án đang thông suốt."]),
    "",
    "4. HỢP ĐỒNG CẦN GIA HẠN TRONG 30 NGÀY (" + expiringContracts.length + "):",
    ...(expiringContracts.length ? expiringContracts.map(m => "   - " + m.name + " (" + (m.brand_name || m.name) + ") • Hết hạn: " + m.contract_expiry_date) : ["   - Chưa có hợp đồng nào sắp hết hạn."])
  ];

  MailApp.sendEmail({
    to: ALERT_RECIPIENTS,
    name: "Hệ Thống Quản Lý BPortal",
    subject: "[Bryan Portal] Tổng hợp Lịch họp & Đầu việc ngày " + todayDisplay,
    body: lines.join("\n")
  });
}

function setupDailyEmailTrigger() {
  ScriptApp.getProjectTriggers().forEach(tr => {
    if (tr.getHandlerFunction() === "sendDailyDigestEmail") ScriptApp.deleteTrigger(tr);
  });
  ScriptApp.newTrigger("sendDailyDigestEmail")
    .timeBased()
    .everyDays(1)
    .atHour(8)
    .nearMinute(30)
    .create();
}

function initSampleSheets() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const props = PropertiesService.getScriptProperties();
  const owner = props.getProperty("ADMIN_EMAIL") || Session.getActiveUser().getEmail() || "admin@bryanportal.io.vn";
  const initialAdminPin = props.getProperty("ADMIN_INITIAL_PIN") || String(Math.floor(100000 + Math.random() * 900000));
  const nowIso = new Date().toISOString();

  // Sheet Users: chỉ khởi tạo nếu chưa có (tránh ghi đè user/PIN đã tạo)
  const existingUsers = getSheetRowsAsObjects(ss, "Users");
  if (existingUsers.length === 0) {
    writeUsersSheetRows(ss, [
      { email: owner, name: "Bryan Nguyen", role: "ADMIN", pin: initialAdminPin, active: "TRUE", deleted_at: "", purge_after: "", updated_at: nowIso }
    ]);
  }

  // Chỉ seed dữ liệu mẫu nếu sheet Merchants đang trống (tránh ghi đè dữ liệu thật khi chạy lại initSampleSheets)
  const mSheetExisting = ss.getSheetByName("Merchants");
  if (mSheetExisting && mSheetExisting.getLastRow() > 1) {
    return;
  }

  upsertOwnerRowsToSheet(ss, "Merchants",
    ["id", "name", "brand_name", "alias", "industry", "expected_gmv", "avatar_letter", "color", "logo_url", "contract_expiry_date", "contract_status", "owner_email", "updated_at"],
    owner,
    [
      { id: "m-highlands", name: "Highlands Coffee", brand_name: "HIGHLANDS", alias: "@highlands", industry: "Chuỗi F&B Toàn Quốc (700+ Cửa Hàng)", expected_gmv: "~1.5 Tỷ VNĐ/tháng", avatar_letter: "H", color: "bg-red-700", logo_url: "", contract_expiry_date: "2027-11-21", contract_status: "Đã Ký Hợp Đồng Kinh Tế • Đang Triển Khai" },
      { id: "m-jdv", name: "JDV Chuỗi Bán Lẻ", brand_name: "JDV", alias: "@jdv", industry: "Hệ thống Siêu Thị Bán Lẻ Tiêu Dùng", expected_gmv: "~750M VNĐ/tháng", avatar_letter: "J", color: "bg-blue-700", logo_url: "", contract_expiry_date: "2027-11-21", contract_status: "Đã Ký Phụ Lục 3 Bên • Đang Thử Nghiệm POS" },
      { id: "m-vietthanh", name: "Xe Điện Việt Thanh", brand_name: "VIETTHANH", alias: "@vietthanh", industry: "Chuỗi 35 Showroom Xe Điện Toàn Quốc", expected_gmv: "~1.2 Tỷ VNĐ/tháng", avatar_letter: "V", color: "bg-emerald-700", logo_url: "", contract_expiry_date: "2027-11-21", contract_status: "Đã Ký Hợp Đồng Trả Góp 0% • Chuẩn Bị Go-Live" }
    ]
  );

  upsertOwnerRowsToSheet(ss, "Stakeholders",
    ["id", "merchant_id", "name", "role", "phone", "email", "group", "owner_email", "updated_at"],
    owner,
    [
      { id: "s-hl-1", merchant_id: "m-highlands", name: "Anh Tuấn", role: "Head of IT & Digital", phone: "0908123456", email: "tuan.it@highlandscoffee.com.vn", group: "Tech Chuỗi" },
      { id: "s-hl-2", merchant_id: "m-highlands", name: "Chị Mai", role: "Acquiring Lead - VietinBank", phone: "0912334455", email: "mai.bank@vietinbank.vn", group: "Ngân Hàng" },
      { id: "s-jdv-1", merchant_id: "m-jdv", name: "Anh Khoa", role: "Lead Solution Arch JDV", phone: "0988776655", email: "khoa.arch@jdv.vn", group: "Tech Chuỗi" },
      { id: "s-vt-1", merchant_id: "m-vietthanh", name: "Anh Thanh", role: "CEO & Founder Việt Thanh", phone: "0966554433", email: "thanh.ceo@xedienvietthanh.com", group: "Đại Diện Chuỗi" }
    ]
  );

  upsertOwnerRowsToSheet(ss, "Projects",
    ["id", "merchant_id", "title", "stage", "due_date", "progress", "milestone_name", "is_blocked", "blocker_reason", "blocker_owner", "gate_step", "is_archived", "notes_json", "owner_email", "updated_at"],
    owner,
    [
      { id: "p-hl-1", merchant_id: "m-highlands", title: "Recurring Tokenization & Trừ Tiền Tự Động Trên Highlands App", stage: "UAT SIGN-OFF", due_date: "2026-11-28", progress: 75, milestone_name: "3. UAT Nghiệm Thu Lỗi Thẻ & Quy Trình Đối Soát", is_blocked: "TRUE", blocker_reason: "Chưa mở Whitelist IP Callback Webhook dẫn tới chưa thể ký nghiệm thu UAT", blocker_owner: "Anh Tuấn (IT Chuỗi)", gate_step: 3, is_archived: "FALSE", notes_json: "[]" },
      { id: "p-jdv-1", merchant_id: "m-jdv", title: "Smart POS 3 Bên (Pvcombank - JDV - Payoo) Đồng Bộ ERP", stage: "INTEGRATION", due_date: "2026-12-10", progress: 45, milestone_name: "2. Khảo sát luồng hóa đơn ERP & Kế toán", is_blocked: "FALSE", blocker_reason: "", blocker_owner: "", gate_step: 2, is_archived: "FALSE", notes_json: "[]" },
      { id: "p-vt-1", merchant_id: "m-vietthanh", title: "Cổng Thanh Toán & Trả Góp 0% 25 Ngân Hàng Tại 35 Showroom", stage: "PILOT", due_date: "2026-12-05", progress: 85, milestone_name: "4. Pilot 5 Showroom Hà Nội & Nghiệm thu", is_blocked: "FALSE", blocker_reason: "", blocker_owner: "", gate_step: 4, is_archived: "FALSE", notes_json: "[]" }
    ]
  );

  upsertOwnerRowsToSheet(ss, "Tasks",
    ["id", "type", "project_id", "title", "pic", "stage", "priority", "due_date", "is_overdue", "completed_at", "owner_email", "updated_at"],
    owner,
    [
      { id: "t-1", type: "TECH_DELIVERY", project_id: "p-hl-1", title: "Đôn đốc IT Highlands mở Whitelist IP Webhook để nghiệm thu UAT", pic: "Anh Tuấn", stage: "STAGE_DOING", priority: "KHẨN CẤP", due_date: "2026-11-25", is_overdue: "FALSE", completed_at: "" }
    ]
  );

  upsertOwnerRowsToSheet(ss, "Meetings",
    ["id", "date", "time", "title", "partner", "attendees", "owner_email", "updated_at"],
    owner,
    [
      { id: "mt-1", date: "2026-11-21", time: "14:30 - 15:30", title: "Họp 3 bên: Nghiệm thu lỗi thẻ Ứng dụng", partner: "Highlands Coffee", attendees: "Bryan, Anh Tuấn (IT), Chị Mai (Ngân hàng)" }
    ]
  );

  upsertOwnerRowsToSheet(ss, "Folders",
    ["id", "merchant_id", "title", "file_name", "path", "action_label", "badge", "owner_email", "updated_at"],
    owner,
    [
      { id: "f-hl-1", merchant_id: "m-highlands", title: "Hợp đồng nguyên tắc & Phụ lục biểu phí", file_name: "Hop_Dong_Nguyen_Tac_Highlands_2026.pdf", path: "https://drive.google.com/drive/folders/payoo-dms-highlands-contract", action_label: "Mở tài liệu", badge: "Đã ký duyệt" }
    ]
  );

  upsertOwnerRowsToSheet(ss, "Onboarding",
    ["id", "merchant_name", "brand_name", "channel", "total_steps", "graduated", "linked_merchant_id", "project_start_date", "tasks_json", "owner_email", "updated_at"],
    owner,
    []
  );
}

// =============================================================
// FCM HTTP v1 BACKGROUND PUSH SENDER (Chạy theo lịch Time-driven)
// Hướng dẫn: Dán nội dung JSON của Service Account vào
// Apps Script -> Project Settings -> Script Properties:
//   Key: FCM_SERVICE_ACCOUNT_JSON
// =============================================================
function getFcmAccessToken_(serviceAccount) {
  const header = Utilities.base64EncodeWebSafe(JSON.stringify({ alg: "RS256", typ: "JWT" })).replace(/=+$/, "");
  const nowSec = Math.floor(Date.now() / 1000);
  const claim = Utilities.base64EncodeWebSafe(JSON.stringify({
    iss: serviceAccount.client_email,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token",
    exp: nowSec + 3600,
    iat: nowSec
  })).replace(/=+$/, "");
  const sigInput = header + "." + claim;
  const sigBytes = Utilities.computeRsaSha256Signature(sigInput, serviceAccount.private_key);
  const sig = Utilities.base64EncodeWebSafe(sigBytes).replace(/=+$/, "");
  const jwt = sigInput + "." + sig;

  const resp = UrlFetchApp.fetch("https://oauth2.googleapis.com/token", {
    method: "post",
    payload: {
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt
    }
  });
  return JSON.parse(resp.getContentText()).access_token;
}

function sendFcmNotificationToTokens_(fcmUrl, accessToken, tokens, title, body, tag) {
  (tokens || []).forEach(tk => {
    UrlFetchApp.fetch(fcmUrl, {
      method: "post",
      contentType: "application/json",
      headers: { Authorization: "Bearer " + accessToken },
      payload: JSON.stringify({
        message: {
          token: tk,
          notification: { title: title, body: body },
          webpush: {
            fcm_options: { link: "https://bryanportal.io.vn/" }
          },
          data: { tag: tag || "bportal-push", url: "https://bryanportal.io.vn/" }
        }
      }),
      muteHttpExceptions: true
    });
  });
}

function collectMultiTenantRowsForOwners_(masterSs, ownerEmails) {
  const uniqueOwners = Array.from(new Set((ownerEmails || []).map(e => String(e || "").trim().toLowerCase()).filter(Boolean)));
  const users = getCachedUsers(masterSs);
  const sheetIdByEmail = {};
  users.forEach(u => {
    const em = String(u.email || "").trim().toLowerCase();
    const sid = String(u.sheet_id || "").trim();
    if (em && sid) sheetIdByEmail[em] = sid;
  });

  const ssById = {};
  ssById[SPREADSHEET_ID] = masterSs;

  const taskRows = [];
  const projectRows = [];
  const merchantRows = [];
  const meetingRows = [];

  const readFromSs = (targetSs, filterEmail) => {
    taskRows.push(...filterByOwner(getSheetRowsAsObjects(targetSs, "Tasks"), filterEmail));
    projectRows.push(...filterByOwner(getSheetRowsAsObjects(targetSs, "Projects"), filterEmail));
    merchantRows.push(...filterByOwner(getSheetRowsAsObjects(targetSs, "Merchants"), filterEmail));
    meetingRows.push(...filterByOwner(getSheetRowsAsObjects(targetSs, "Meetings"), filterEmail));
  };

  uniqueOwners.forEach(em => {
    const sid = sheetIdByEmail[em];
    if (sid) {
      try {
        const userSs = ssById[sid] || SpreadsheetApp.openById(sid);
        ssById[sid] = userSs;
        readFromSs(userSs, em);
        return;
      } catch (e) {}
    }
    readFromSs(masterSs, em);
  });

  return { taskRows, projectRows, merchantRows, meetingRows };
}

function sendDailyDeadlineFcmPush() {
  const saRaw = PropertiesService.getScriptProperties().getProperty("FCM_SERVICE_ACCOUNT_JSON");
  if (!saRaw) throw new Error("Chưa cấu hình FCM_SERVICE_ACCOUNT_JSON trong Script Properties.");
  const sa = JSON.parse(saRaw);
  const accessToken = getFcmAccessToken_(sa);

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const tokenRows = getSheetRowsAsObjects(ss, "PushTokens");
  if (!tokenRows.length) return;

  const { taskRows, projectRows, merchantRows, meetingRows } = collectMultiTenantRowsForOwners_(
    ss,
    tokenRows.map(r => r.owner_email)
  );

  const todayIso = Utilities.formatDate(new Date(), "Asia/Ho_Chi_Minh", "yyyy-MM-dd");
  const todayMs = new Date(todayIso + "T00:00:00").getTime();

  const digestByOwner = {};
  const addLine = (owner, line) => {
    const em = String(owner || "").trim().toLowerCase();
    if (!em) return;
    digestByOwner[em] = digestByOwner[em] || [];
    digestByOwner[em].push(line);
  };

  taskRows.forEach(t => {
    if (String(t.stage || "").trim().toUpperCase() === "STAGE_DONE" || t.completed_at) return;
    const due = String(t.due_date || "").slice(0, 10);
    if (!due) return;
    const diffDays = Math.round((new Date(due + "T00:00:00").getTime() - todayMs) / 86400000);
    if (diffDays <= 2) {
      const prefix = diffDays < 0 ? "[Trễ hạn]" : (diffDays === 0 ? "[Hôm nay]" : "[Sắp hạn]");
      addLine(t.owner_email, prefix + " " + String(t.title || ""));
    }
  });

  projectRows.forEach(p => {
    if (String(p.is_blocked).toUpperCase() === "TRUE") {
      addLine(p.owner_email, "[Vướng mắc] " + String(p.title || "Dự án") + (p.blocker_reason ? " — " + p.blocker_reason : ""));
    }
  });

  merchantRows.forEach(m => {
    const exp = String(m.contract_expiry_date || "").slice(0, 10);
    if (!exp) return;
    const diffDays = Math.round((new Date(exp + "T00:00:00").getTime() - todayMs) / 86400000);
    if (diffDays <= 30) {
      addLine(m.owner_email, "[Hợp đồng] " + String(m.name || "") + " còn " + diffDays + " ngày hết hạn");
    }
  });

  meetingRows.forEach(mt => {
    if (String(mt.date || "").slice(0, 10) === todayIso) {
      addLine(mt.owner_email, "[Họp " + String(mt.time || "") + "] " + String(mt.title || ""));
    }
  });

  const fcmUrl = "https://fcm.googleapis.com/v1/projects/" + sa.project_id + "/messages:send";
  tokenRows.forEach(row => {
    const email = String(row.owner_email || "").trim().toLowerCase();
    const token = String(row.token || "").trim();
    const lines = digestByOwner[email] || [];
    if (!token || lines.length === 0) return;
    sendFcmNotificationToTokens_(
      fcmUrl, accessToken, [token],
      "BPortal • " + lines.length + " mục cần chú ý hôm nay",
      lines.slice(0, 3).join(" | "),
      "bportal-daily-digest"
    );
  });
}

// Chạy mỗi 5 phút (Minutes timer -> Every 5 minutes):
// Quét toàn bộ: Lịch họp (trước 15p), Nhiệm vụ/Tasks (tới hạn/quá hạn), Hợp đồng (30/7/1 ngày), Dự án vướng mắc
function checkAndSendUpcomingFcmPush() {
  const saRaw = PropertiesService.getScriptProperties().getProperty("FCM_SERVICE_ACCOUNT_JSON");
  if (!saRaw) return;
  const sa = JSON.parse(saRaw);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const tokenRows = getSheetRowsAsObjects(ss, "PushTokens");
  if (!tokenRows.length) return;

  const { taskRows, projectRows, merchantRows, meetingRows } = collectMultiTenantRowsForOwners_(
    ss,
    tokenRows.map(r => r.owner_email)
  );

  const props = PropertiesService.getScriptProperties();
  const sentMap = JSON.parse(props.getProperty("FCM_SENT_ALERTS_LOG") || "{}");
  const now = new Date();
  const todayIso = Utilities.formatDate(now, "Asia/Ho_Chi_Minh", "yyyy-MM-dd");
  const todayMs = new Date(todayIso + "T00:00:00").getTime();
  const nowMinutes = parseInt(Utilities.formatDate(now, "Asia/Ho_Chi_Minh", "HH"), 10) * 60 +
                     parseInt(Utilities.formatDate(now, "Asia/Ho_Chi_Minh", "mm"), 10);

  const tokensByOwner = {};
  tokenRows.forEach(r => {
    const em = String(r.owner_email || "").trim().toLowerCase();
    const tk = String(r.token || "").trim();
    if (!em || !tk) return;
    tokensByOwner[em] = tokensByOwner[em] || [];
    tokensByOwner[em].push(tk);
  });

  let accessToken = null;
  const fcmUrl = "https://fcm.googleapis.com/v1/projects/" + sa.project_id + "/messages:send";
  let changedLog = false;

  const pushOnce = (ownerEmail, dedupeKey, title, body, tag) => {
    if (sentMap[dedupeKey]) return;
    const owner = String(ownerEmail || "").trim().toLowerCase();
    const userTokens = tokensByOwner[owner] || [];
    if (!userTokens.length) return;
    if (!accessToken) accessToken = getFcmAccessToken_(sa);
    sendFcmNotificationToTokens_(fcmUrl, accessToken, userTokens, title, body, tag);
    sentMap[dedupeKey] = now.toISOString();
    changedLog = true;
  };

  // 1. LỊCH HỌP: Đẩy đúng trước 15 phút (hoặc remind_before_mins)
  meetingRows.forEach(mt => {
    if (String(mt.date || "").slice(0, 10) !== todayIso) return;
    const mTimeMatch = String(mt.time || "").match(/(\d{1,2}):(\d{2})/);
    if (!mTimeMatch) return;
    const startMinutes = parseInt(mTimeMatch[1], 10) * 60 + parseInt(mTimeMatch[2], 10);
    const diffMins = startMinutes - nowMinutes;
    const rawRem = mt.reminder_minutes !== undefined && mt.reminder_minutes !== "" ? mt.reminder_minutes : mt.remind_before_mins;
    if (String(rawRem).toLowerCase() === "none") return;
    const leadMins = Number(rawRem !== undefined && rawRem !== "" ? rawRem : 15);
    if (diffMins >= 0 && diffMins <= leadMins) {
      pushOnce(
        mt.owner_email,
        "mt_" + mt.id + "_" + todayIso + "_" + mTimeMatch[0],
        "Sắp đến giờ họp (" + mTimeMatch[0] + ")",
        String(mt.title || "Cuộc họp đối tác") + (mt.partner ? " • " + mt.partner : ""),
        "bportal-meeting-" + mt.id
      );
    }
  });

  // 2. NHIỆM VỤ / TASKS: Quá hạn, hạn hôm nay, hạn ngày mai (mỗi task 1 lần/ngày)
  taskRows.forEach(t => {
    if (String(t.stage || "").trim().toUpperCase() === "STAGE_DONE" || t.completed_at) return;
    const due = String(t.due_date || "").slice(0, 10);
    if (!due) return;
    const diffDays = Math.round((new Date(due + "T00:00:00").getTime() - todayMs) / 86400000);
    if (diffDays <= 1) {
      const label = diffDays < 0 ? ("Quá hạn " + Math.abs(diffDays) + " ngày") : (diffDays === 0 ? "Hạn hôm nay" : "Hạn ngày mai");
      pushOnce(
        t.owner_email,
        "tsk_" + t.id + "_" + todayIso,
        "Nhắc nhiệm vụ • " + label,
        String(t.title || "Đầu việc cần xử lý"),
        "bportal-task-" + t.id
      );
    }
  });

  // 3. THỜI HẠN HỢP ĐỒNG: Còn 30, 7, 1, 0 ngày (mỗi mốc 1 lần)
  merchantRows.forEach(m => {
    const exp = String(m.contract_expiry_date || "").slice(0, 10);
    if (!exp) return;
    const diffDays = Math.round((new Date(exp + "T00:00:00").getTime() - todayMs) / 86400000);
    if (diffDays <= 30 && (diffDays === 30 || diffDays === 7 || diffDays === 1 || diffDays <= 0)) {
      const msg = diffDays <= 0 ? "Hợp đồng đã đến/quá hạn gia hạn!" : ("Hợp đồng còn " + diffDays + " ngày hết hạn");
      const mName = String(m.brand_name || m.name || "Đối tác");
      pushOnce(
        m.owner_email,
        "exp_" + m.id + "_" + todayIso,
        "Gia hạn HĐ • " + (mName.length > 20 ? mName.slice(0, 19) + "…" : mName),
        msg + " (" + exp + ")",
        "bportal-contract-" + m.id
      );
    }
  });

  // 4. DỰ ÁN ĐANG VƯỚNG MẮC (1 lần/ngày)
  projectRows.forEach(p => {
    if (String(p.is_blocked).toUpperCase() === "TRUE") {
      pushOnce(
        p.owner_email,
        "blk_" + p.id + "_" + todayIso,
        "Dự án đang vướng mắc",
        String(p.title || "Dự án") + (p.blocker_reason ? " — " + p.blocker_reason : ""),
        "bportal-blocker-" + p.id
      );
    }
  });

  if (changedLog) {
    const keys = Object.keys(sentMap);
    if (keys.length > 150) {
      keys.slice(0, keys.length - 150).forEach(k => delete sentMap[k]);
    }
    props.setProperty("FCM_SENT_ALERTS_LOG", JSON.stringify(sentMap));
  }
}

const DEFAULT_EXTERNAL_LEADS_SHEET_ID = PropertiesService.getScriptProperties().getProperty("EXTERNAL_LEADS_SHEET_ID") || "1o6BRvJMCOA6HiOUu3LHOIjih64j0uRQxPAcIq96VR8Y";
const DEFAULT_EXTERNAL_LEADS_GID = PropertiesService.getScriptProperties().getProperty("EXTERNAL_LEADS_GID") || "1276224044";
const V4_MASTER_LEADS_SHEET_ID = PropertiesService.getScriptProperties().getProperty("V4_MASTER_LEADS_SHEET_ID") || "1abl6W4bJWifFcOW0CxzIFVObqd3q2dBT589qy5jneFQ";

/**
 * Copy cứng chỉ các Lead mới (chưa có theo Lead ID / MST / Thương hiệu)
 * từ Sheet gốc Gemini V4.0 (chỉ đọc) sang AI Leads Weekly (1o6BRvJ...)
 * để không bao giờ bị lệch dòng cột AA:AC như IMPORTRANGE.
 */
function syncNewLeadsFromV4MasterSheet_(destSheetId, destGid) {
  const srcId = String(V4_MASTER_LEADS_SHEET_ID || "").trim();
  const dstId = String(destSheetId || DEFAULT_EXTERNAL_LEADS_SHEET_ID || "").trim();
  if (!srcId || !dstId || srcId === dstId) return { added: 0 };

  const srcSs = SpreadsheetApp.openById(srcId);
  const srcSheet = srcSs.getSheetByName("AI Leads Weekly") || srcSs.getSheets()[0];
  const dstSheet = openExternalLeadSheet_(dstId, destGid || DEFAULT_EXTERNAL_LEADS_GID);
  if (!srcSheet || !dstSheet) return { added: 0 };

  const srcVals = srcSheet.getDataRange().getValues();
  const dstVals = dstSheet.getDataRange().getValues();
  if (srcVals.length < 2 || dstVals.length < 1) return { added: 0 };

  const srcHeaders = srcVals[0].map(h => String(h || "").trim());
  const dstHeaders = dstVals[0].map(h => String(h || "").trim());

  const srcColId = findHeaderColIndex_(srcHeaders, ["lead id"]);
  const srcColMst = findHeaderColIndex_(srcHeaders, ["mst", "mã số thuế"]);
  const srcColBrand = findHeaderColIndex_(srcHeaders, ["thương hiệu", "brand", "chuỗi"]);

  const dstColId = findHeaderColIndex_(dstHeaders, ["lead id"]);
  const dstColMst = findHeaderColIndex_(dstHeaders, ["mst", "mã số thuế"]);
  const dstColBrand = findHeaderColIndex_(dstHeaders, ["thương hiệu", "brand", "chuỗi"]);

  const existingKeys = new Set();
  for (let r = 1; r < dstVals.length; r++) {
    const idVal = dstColId >= 0 ? String(dstVals[r][dstColId] || "").trim().toLowerCase() : "";
    const mstVal = dstColMst >= 0 ? String(dstVals[r][dstColMst] || "").trim().toLowerCase() : "";
    const brVal = dstColBrand >= 0 ? String(dstVals[r][dstColBrand] || "").trim().toLowerCase() : "";
    if (idVal) existingKeys.add("id:" + idVal);
    if (mstVal) existingKeys.add("mst:" + mstVal);
    if (brVal) existingKeys.add("brand:" + brVal);
  }

  const srcHeaderMap = {};
  srcHeaders.forEach((h, idx) => {
    if (h) srcHeaderMap[h.toLowerCase()] = idx;
  });

  const rowsToAppend = [];
  for (let r = 1; r < srcVals.length; r++) {
    const row = srcVals[r];
    const idVal = srcColId >= 0 ? String(row[srcColId] || "").trim().toLowerCase() : "";
    const mstVal = srcColMst >= 0 ? String(row[srcColMst] || "").trim().toLowerCase() : "";
    const brVal = srcColBrand >= 0 ? String(row[srcColBrand] || "").trim().toLowerCase() : "";
    if (!idVal && !mstVal && !brVal) continue;
    if ((idVal && existingKeys.has("id:" + idVal)) || (mstVal && existingKeys.has("mst:" + mstVal)) || (brVal && existingKeys.has("brand:" + brVal))) {
      continue;
    }

    const newRow = new Array(dstHeaders.length).fill("");
    dstHeaders.forEach((dh, dIdx) => {
      const key = dh.toLowerCase();
      if (key && srcHeaderMap[key] !== undefined) {
        newRow[dIdx] = row[srcHeaderMap[key]];
      }
    });
    rowsToAppend.push(newRow);
    if (idVal) existingKeys.add("id:" + idVal);
    if (mstVal) existingKeys.add("mst:" + mstVal);
    if (brVal) existingKeys.add("brand:" + brVal);
  }

  if (rowsToAppend.length > 0) {
    dstSheet.getRange(dstSheet.getLastRow() + 1, 1, rowsToAppend.length, dstHeaders.length).setValues(rowsToAppend);
  }
  return { added: rowsToAppend.length };
}

function openExternalLeadSheet_(sheetId, gid) {
  try {
    const extSs = SpreadsheetApp.openById(sheetId);
    const sheets = extSs.getSheets();
    const gidStr = String(gid || "").trim();
    if (gidStr) {
      for (let i = 0; i < sheets.length; i++) {
        if (String(sheets[i].getSheetId()) === gidStr) return sheets[i];
      }
    }
    return sheets[0] || null;
  } catch (err) {
    return null;
  }
}

function findHeaderColIndex_(headers, candidates) {
  const lowerHeaders = headers.map(h => String(h || "").trim().toLowerCase());
  for (let c = 0; c < candidates.length; c++) {
    const kw = candidates[c].toLowerCase();
    const exactIdx = lowerHeaders.indexOf(kw);
    if (exactIdx >= 0) return exactIdx;
  }
  for (let c = 0; c < candidates.length; c++) {
    const kw = candidates[c].toLowerCase();
    const partialIdx = lowerHeaders.findIndex(h => h.includes(kw));
    if (partialIdx >= 0) return partialIdx;
  }
  return -1;
}

