// -------------------------------------------------------------
// SLA & BUSINESS HOURS ENGINE (PAYOO B2B 18-STEP POS & PAYLINK)
// -------------------------------------------------------------

const SLA_BUSINESS_POLICY = {
  maxCalendarDays: 30,
  maxWorkingDays: 22,
  workStartHour: 8,
  workStartMin: 30,
  lunchStartHour: 12,
  lunchEndHour: 13,
  workEndHour: 17,
  workEndMin: 30,
  hoursPerDay: 8
};

// Cấu hình định mức theo semantic step_key (áp dụng chuẩn cho cả POS 15b, POS_PAYLINK 18b, POS_PGW 18b, PGW 19b)
const SLA_KEY_CONFIG = {
  MAKE_CONTRACT:   { hours: 8,  type: "CUNG", startRule: "PROJECT_INIT", note: "Khởi tạo dự án" },
  SUBMIT_CMS:      { hours: 8,  type: "CUNG", startRule: "AFTER_PREV" },
  TBP_APPROVE:     { hours: 16, type: "CUNG", startRule: "AFTER_PREV", note: "TBP duyệt tối đa 2 ngày" },
  UPLOAD_PDF:      { hours: 8,  type: "CUNG", startRule: "AFTER_PREV" },
  CORE_INTRO:      { hours: 8,  type: "CUNG", startRule: "AFTER_KEY", prevKey: "UPLOAD_PDF" },
  FC_APPROVE:      { hours: 32, type: "CUNG", startRule: "T_PLUS_1_AFTER_KEY", prevKey: "UPLOAD_PDF", note: "FC duyệt tối đa 4 ngày từ T+1" },
  LC_APPROVE:      { hours: 32, type: "CUNG", startRule: "T_PLUS_1_AFTER_KEY", prevKey: "UPLOAD_PDF", note: "LC duyệt tối đa 4 ngày từ T+1" },
  BGD_SIGN:        { hours: 16, type: "CUNG", startRule: "AFTER_FC_AND_LC", depsKeys: ["FC_APPROVE", "LC_APPROVE"] },
  SEND_PARTNER:    { hours: 24, type: "CUNG", startRule: "AFTER_PREV" },
  PGW_UAT:         { hours: 16, type: "CUNG", startRule: "AFTER_PREV" },
  BM03_POS:        { hours: 4,  type: "CUNG", startRule: "AFTER_PREV" },
  CONFIG_REQUEST:  { hours: 4,  type: "CUNG", startRule: "AFTER_PREV" },
  SETUP_ACCOUNT:   { hours: 4,  type: "CUNG", startRule: "AFTER_PREV" },
  CORE_GOLIVE:     { hours: 4,  type: "CUNG", startRule: "AFTER_PREV" },
  SERVICE_FEE_5:   { hours: 4,  type: "CUNG", startRule: "AFTER_PREV" },
  ASM_INSTALLMENT: { hours: 4,  type: "CUNG", startRule: "AFTER_PREV" },
  DEVOPS_MAPPING:  { hours: 4,  type: "CUNG", startRule: "AFTER_PREV" },
  ASM_BM01_SOFT:   { hours: 40, type: "MEM",  startRule: "AFTER_KEY", prevKey: "DEVOPS_MAPPING", softSla: true, note: "Trễ hạn không tính blocker" },
  TRAINING:        { hours: 16, type: "CUNG", startRule: "AFTER_KEY", prevKey: "DEVOPS_MAPPING" },
  SCAN_CONTRACT:   { hours: 8,  type: "CUNG", startRule: "AFTER_KEY", prevKey: "TRAINING" }
};

// Fallback theo số bước (giữ tương thích ngược)
const SLA_STEP_CONFIG = {
  1:  SLA_KEY_CONFIG.MAKE_CONTRACT,
  2:  SLA_KEY_CONFIG.SUBMIT_CMS,
  3:  SLA_KEY_CONFIG.TBP_APPROVE,
  4:  SLA_KEY_CONFIG.UPLOAD_PDF,
  5:  SLA_KEY_CONFIG.FC_APPROVE,
  6:  SLA_KEY_CONFIG.LC_APPROVE,
  7:  SLA_KEY_CONFIG.BGD_SIGN,
  8:  SLA_KEY_CONFIG.SEND_PARTNER,
  9:  SLA_KEY_CONFIG.BM03_POS,
  10: SLA_KEY_CONFIG.CONFIG_REQUEST,
  11: SLA_KEY_CONFIG.SETUP_ACCOUNT,
  12: SLA_KEY_CONFIG.CORE_GOLIVE,
  13: SLA_KEY_CONFIG.SERVICE_FEE_5,
  14: SLA_KEY_CONFIG.ASM_INSTALLMENT,
  15: SLA_KEY_CONFIG.DEVOPS_MAPPING,
  16: SLA_KEY_CONFIG.ASM_BM01_SOFT,
  17: SLA_KEY_CONFIG.TRAINING,
  18: SLA_KEY_CONFIG.SCAN_CONTRACT
};

function isBusinessDay(date) {
  const day = date.getDay(); // 0 = CN, 6 = T7
  return day >= 1 && day <= 5;
}

// Chuyển mốc thời gian về 08:30 ngày làm việc tiếp theo (T+1)
function getNextBusinessDayStart(fromDate) {
  const d = new Date(fromDate.getTime());
  d.setDate(d.getDate() + 1);
  while (!isBusinessDay(d)) {
    d.setDate(d.getDate() + 1);
  }
  d.setHours(SLA_BUSINESS_POLICY.workStartHour, SLA_BUSINESS_POLICY.workStartMin, 0, 0);
  return d;
}

// Đưa thời điểm bất kỳ vào khung giờ hành chính hợp lệ gần nhất
function snapToBusinessHour(date) {
  const d = new Date(date.getTime());
  while (!isBusinessDay(d)) {
    d.setDate(d.getDate() + 1);
    d.setHours(8, 30, 0, 0);
  }
  const mins = d.getHours() * 60 + d.getMinutes();
  if (mins < 8 * 60 + 30) {
    d.setHours(8, 30, 0, 0);
  } else if (mins >= 12 * 60 && mins < 13 * 60) {
    d.setHours(13, 0, 0, 0);
  } else if (mins >= 17 * 60 + 30) {
    return getNextBusinessDayStart(d);
  }
  return d;
}

// Cộng thêm N giờ làm việc (loại trừ T7, CN và 12:00-13:00)
function addBusinessHours(startDate, hoursToAdd) {
  let cur = snapToBusinessHour(startDate);
  let remainingMins = Math.round(hoursToAdd * 60);

  while (remainingMins > 0) {
    cur = snapToBusinessHour(cur);
    const curMins = cur.getHours() * 60 + cur.getMinutes();
    const blockEndMins = curMins < 12 * 60 ? 12 * 60 : 17 * 60 + 30;
    const availMins = blockEndMins - curMins;

    if (remainingMins <= availMins) {
      cur = new Date(cur.getTime() + remainingMins * 60000);
      remainingMins = 0;
    } else {
      remainingMins -= availMins;
      if (blockEndMins === 12 * 60) {
        cur.setHours(13, 0, 0, 0);
      } else {
        cur = getNextBusinessDayStart(cur);
      }
    }
  }
  return cur;
}

// Tính số giờ làm việc giữa 2 mốc (có dấu: dương nếu to > from, âm nếu quá hạn)
function diffBusinessHours(fromDate, toDate) {
  if (!fromDate || !toDate) return 0;
  const sign = toDate >= fromDate ? 1 : -1;
  let start = new Date(Math.min(fromDate.getTime(), toDate.getTime()));
  const end = new Date(Math.max(fromDate.getTime(), toDate.getTime()));

  let totalMins = 0;
  let guard = 0;
  while (start < end && guard < 2000) {
    guard++;
    start = snapToBusinessHour(start);
    if (start >= end) break;
    const curMins = start.getHours() * 60 + start.getMinutes();
    const blockEndMins = curMins < 12 * 60 ? 12 * 60 : 17 * 60 + 30;
    const blockEnd = new Date(start.getTime());
    blockEnd.setHours(Math.floor(blockEndMins / 60), blockEndMins % 60, 0, 0);

    const sliceEnd = blockEnd < end ? blockEnd : end;
    totalMins += Math.max(0, (sliceEnd.getTime() - start.getTime()) / 60000);

    if (sliceEnd >= end) break;
    if (blockEndMins === 12 * 60) {
      start = new Date(start.getTime());
      start.setHours(13, 0, 0, 0);
    } else {
      start = getNextBusinessDayStart(start);
    }
  }
  return sign * (totalMins / 60);
}

// Tính toán lại toàn bộ SLA cho một dự án Onboarding (T+1 cho FC/LC, BGD chờ FC+LC, ASM BM01 mềm, trần 22 ngày, Clock-Pause)
function evaluateOnboardingSla(obRecord, nowDate = new Date()) {
  if (!obRecord || !Array.isArray(obRecord.tasks)) {
    return { dotColor: "green", dotLabel: "Đúng tiến độ", stepSla: {}, capWarning: null, overdueCount: 0, warningCount: 0, isPaused: false };
  }

  const pausedDate = obRecord.sla_paused_at ? new Date(obRecord.sla_paused_at) : null;
  const isPaused = !!(pausedDate && !isNaN(pausedDate.getTime()) && !obRecord.graduated);
  const effectiveNow = isPaused ? pausedDate : nowDate;

  const byNo = {};
  const byKey = {};
  obRecord.tasks.forEach(t => {
    byNo[t.step_no] = t;
    const tKey = typeof resolveSopStepKey === "function" ? resolveSopStepKey(obRecord.channel, t.step_no, t) : t.key;
    if (tKey) byKey[tKey] = t;
  });

  const b1 = byNo[1];
  if (b1 && b1.status === "DONE" && !obRecord.project_start_date) {
    obRecord.project_start_date = b1.completed_at || effectiveNow.toISOString();
  }

  const stepSla = {};
  let overdueCount = 0;
  let warningCount = 0;

  obRecord.tasks.forEach(t => {
    const tKey = typeof resolveSopStepKey === "function" ? resolveSopStepKey(obRecord.channel, t.step_no, t) : t.key;
    const cfg = (tKey && SLA_KEY_CONFIG[tKey]) || SLA_STEP_CONFIG[t.step_no] || { hours: 8, type: "CUNG", startRule: "AFTER_PREV", prev: t.step_no - 1 };
    const isSoft = !!cfg.softSla || cfg.type === "MEM";

    // Xác định thời điểm bắt đầu (started_at) theo đúng quy tắc phụ thuộc
    let startedAt = t.started_at ? new Date(t.started_at) : null;
    let activated = false;

    if (t.step_no === 1 || cfg.startRule === "PROJECT_INIT") {
      activated = true;
      if (!startedAt) {
        startedAt = obRecord.created_at ? new Date(obRecord.created_at) : snapToBusinessHour(nowDate);
      }
    } else if (cfg.startRule === "T_PLUS_1_AFTER_KEY" || cfg.startRule === "T_PLUS_1_AFTER_4") {
      const refTask = (cfg.prevKey && byKey[cfg.prevKey]) || byNo[4];
      if (refTask && refTask.status === "DONE") {
        activated = true;
        const refDone = refTask.completed_at ? new Date(refTask.completed_at) : nowDate;
        startedAt = getNextBusinessDayStart(refDone);
      }
    } else if (cfg.startRule === "AFTER_FC_AND_LC" || cfg.startRule === "AFTER_5_AND_6") {
      const fcTask = byKey["FC_APPROVE"] || byNo[5];
      const lcTask = byKey["LC_APPROVE"] || byNo[6];
      if (fcTask && fcTask.status === "DONE" && lcTask && lcTask.status === "DONE") {
        activated = true;
        const d5 = fcTask.completed_at ? new Date(fcTask.completed_at) : nowDate;
        const d6 = lcTask.completed_at ? new Date(lcTask.completed_at) : nowDate;
        startedAt = snapToBusinessHour(d5 > d6 ? d5 : d6);
      }
    } else if (cfg.startRule === "AFTER_KEY" && cfg.prevKey && byKey[cfg.prevKey]) {
      const prevKeyTask = byKey[cfg.prevKey];
      if (prevKeyTask.status === "DONE") {
        activated = true;
        if (!startedAt) {
          startedAt = snapToBusinessHour(prevKeyTask.completed_at ? new Date(prevKeyTask.completed_at) : nowDate);
        }
      }
    } else {
      const prevTask = byNo[cfg.prev || (t.step_no - 1)];
      if (prevTask && prevTask.status === "DONE") {
        activated = true;
        if (!startedAt) {
          startedAt = snapToBusinessHour(prevTask.completed_at ? new Date(prevTask.completed_at) : nowDate);
        }
      }
    }

    if (activated && startedAt && !t.started_at) {
      t.started_at = startedAt.toISOString();
    }

    let dueAt = null;
    let remainingHours = cfg.hours;
    let statusCode = "LOCKED"; // DONE | ON_TRACK | WARNING | OVERDUE | SOFT_WAIT | LOCKED

    if (t.status === "DONE") {
      statusCode = "DONE";
    } else if (activated && startedAt) {
      dueAt = addBusinessHours(startedAt, cfg.hours);
      t.due_date = dueAt.toISOString();
      remainingHours = diffBusinessHours(effectiveNow, dueAt);

      if (isSoft) {
        statusCode = remainingHours < 0 ? "SOFT_WAIT" : "ON_TRACK";
      } else if (remainingHours < 0) {
        statusCode = "OVERDUE";
        overdueCount++;
      } else if (remainingHours <= cfg.hours * 0.25) {
        statusCode = "WARNING";
        warningCount++;
      } else {
        statusCode = "ON_TRACK";
      }
    }

    stepSla[t.step_no] = {
      ...cfg,
      isSoft,
      activated,
      startedAt,
      dueAt,
      remainingHours,
      statusCode
    };
  });

  // Kiểm tra trần 22 ngày làm việc (1 tháng) tính từ khi xong B1
  let capWarning = null;
  let elapsedWorkingDays = 0;
  if (obRecord.project_start_date && !obRecord.graduated) {
    const startDt = new Date(obRecord.project_start_date);
    elapsedWorkingDays = Math.max(0, Math.floor(diffBusinessHours(startDt, effectiveNow) / 8));
    if (elapsedWorkingDays >= 20) {
      const daysLeft = Math.max(0, SLA_BUSINESS_POLICY.maxWorkingDays - elapsedWorkingDays);
      capWarning = daysLeft > 0
        ? `⚠️ Sắp chạm trần 1 tháng cam kết (Còn ${daysLeft} ngày làm việc)`
        : `⚠️ Đã chạm trần 22 ngày làm việc cam kết!`;
    }
  }

  let dotColor = "green";
  let dotLabel = "Đúng tiến độ";
  if (isPaused) {
    dotColor = "amber";
    dotLabel = `Tạm dừng SLA (Chờ ${obRecord.sla_pause_owner || "Đối tác"})`;
  } else if (overdueCount > 0) {
    dotColor = "red";
    dotLabel = `Trễ ${overdueCount} bước SLA`;
  } else if (warningCount > 0 || capWarning) {
    dotColor = "amber";
    dotLabel = warningCount > 0 ? `${warningCount} bước sắp tới hạn` : "Sắp chạm trần 1 tháng";
  }

  return {
    dotColor,
    dotLabel,
    stepSla,
    capWarning,
    elapsedWorkingDays,
    overdueCount,
    warningCount,
    isPaused,
    pauseOwner: obRecord.sla_pause_owner || "",
    pauseReason: obRecord.sla_paused_reason || ""
  };
}

function formatSlaRemainingText(slaInfo) {
  if (!slaInfo) return "";
  if (slaInfo.statusCode === "DONE") return "Đã hoàn thành";
  if (!slaInfo.activated) return "Chưa kích hoạt";
  if (slaInfo.isSoft && slaInfo.remainingHours < 0) {
    return "Chờ biên bản ASM (Không tính trễ)";
  }
  const h = slaInfo.remainingHours;
  if (h < 0) {
    const lateH = Math.abs(h);
    return lateH >= 8 ? `Trễ ${(lateH / 8).toFixed(1)} ngày làm việc` : `Trễ ${Math.ceil(lateH)} giờ làm việc`;
  }
  return h >= 8 ? `Hạn còn: ${(h / 8).toFixed(1)} ngày làm việc` : `Hạn còn: ${Math.max(1, Math.round(h))} giờ làm việc`;
}
