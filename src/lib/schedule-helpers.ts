/**
 * Tiện ích xử lý Thời khóa biểu và Thuật toán Smart Suggestion
 * Hệ thống Lớp Toán Thầy Tài (Multi-Class System)
 */

export interface ScheduleEvaluation {
  status: "in_session" | "upcoming_today" | "upcoming_week" | "no_schedule";
  readableStatus: string;
  nextSessionText: string;
  minutesUntilStart?: number;
  remainingMinutes?: number;
}

const DAY_MAP: { [key: number]: string } = {
  0: "Chủ Nhật",
  1: "Thứ 2",
  2: "Thứ 3",
  3: "Thứ 4",
  4: "Thứ 5",
  5: "Thứ 6",
  6: "Thứ 7",
};

const DAY_TO_NUMBER: { [key: string]: number } = {
  "chủ nhật": 0,
  "chu nhat": 0,
  "cn": 0,
  "thứ 2": 1,
  "thu 2": 1,
  "t2": 1,
  "thứ 3": 2,
  "thu 3": 2,
  "t3": 2,
  "thứ 4": 3,
  "thu 4": 3,
  "t4": 3,
  "thứ 5": 4,
  "thu 5": 4,
  "t5": 4,
  "thứ 6": 5,
  "thu 6": 5,
  "t6": 5,
  "thứ 7": 6,
  "thu 7": 6,
  "t7": 6,
};

/**
 * Lấy tên thứ tiếng Việt hiện tại từ đối tượng Date
 */
export function getVietnameseDayName(date: Date = new Date()): string {
  return DAY_MAP[date.getDay()] || "Thứ 2";
}

/**
 * Chuyển chuỗi giờ "HH:mm" thành số phút từ đầu ngày
 */
export function timeStringToMinutes(timeStr: string): number | null {
  if (!timeStr) return null;
  const parts = timeStr.trim().split(":");
  if (parts.length < 2) return null;
  const hours = parseInt(parts[0], 10);
  const minutes = parseInt(parts[1], 10);
  if (isNaN(hours) || isNaN(minutes)) return null;
  return hours * 60 + minutes;
}

/**
 * Phân tích chuỗi schedule_time dạng "19:00 - 21:00"
 */
export function parseScheduleTime(timeRangeStr?: string | null): {
  startMinutes: number;
  endMinutes: number;
  startTime: string;
  endTime: string;
} | null {
  if (!timeRangeStr) return null;
  const parts = timeRangeStr.split("-").map((s) => s.trim());
  if (parts.length < 2) return null;

  const startMin = timeStringToMinutes(parts[0]);
  const endMin = timeStringToMinutes(parts[1]);

  if (startMin === null || endMin === null) return null;

  return {
    startMinutes: startMin,
    endMinutes: endMin,
    startTime: parts[0],
    endTime: parts[1],
  };
}

/**
 * Trích xuất các ngày trong tuần từ chuỗi schedule_day (vd: "Thứ 3, Thứ 7")
 */
export function parseScheduleDays(scheduleDayStr?: string | null): number[] {
  if (!scheduleDayStr) return [];
  const normalized = scheduleDayStr.toLowerCase();
  const matchedDays: number[] = [];

  for (const [key, dayNum] of Object.entries(DAY_TO_NUMBER)) {
    if (normalized.includes(key) && !matchedDays.includes(dayNum)) {
      matchedDays.push(dayNum);
    }
  }

  return matchedDays.sort((a, b) => a - b);
}

/**
 * Đánh giá trạng thái lớp học theo thời gian thực (Smart Suggestion)
 */
export function evaluateClassSchedule(
  scheduleDay?: string | null,
  scheduleTime?: string | null,
  referenceDate: Date = new Date()
): ScheduleEvaluation {
  if (!scheduleDay || !scheduleTime) {
    return {
      status: "no_schedule",
      readableStatus: "Chưa xếp lịch học",
      nextSessionText: "Liên hệ Thầy Tài / Trợ giảng để biết lịch học",
    };
  }

  const parsedTime = parseScheduleTime(scheduleTime);
  const classDays = parseScheduleDays(scheduleDay);

  if (!parsedTime || classDays.length === 0) {
    return {
      status: "no_schedule",
      readableStatus: "Lịch học linh hoạt",
      nextSessionText: `${scheduleDay} · ${scheduleTime}`,
    };
  }

  const currentDayNum = referenceDate.getDay();
  const currentMinutes = referenceDate.getHours() * 60 + referenceDate.getMinutes();

  // 1. Kiểm tra xem hôm nay có phải ngày học không
  if (classDays.includes(currentDayNum)) {
    // Đang diễn ra: từ 15 phút trước giờ bắt đầu đến giờ kết thúc
    if (
      currentMinutes >= parsedTime.startMinutes - 15 &&
      currentMinutes <= parsedTime.endMinutes
    ) {
      const remaining = Math.max(0, parsedTime.endMinutes - currentMinutes);
      return {
        status: "in_session",
        readableStatus: "• ĐANG TRONG GIỜ HỌC",
        nextSessionText: `Buổi học hôm nay đang diễn ra (${parsedTime.startTime} - ${parsedTime.endTime})`,
        remainingMinutes: remaining,
      };
    }

    // Sắp diễn ra trong ngày hôm nay
    if (currentMinutes < parsedTime.startMinutes - 15) {
      const untilStart = parsedTime.startMinutes - currentMinutes;
      const hours = Math.floor(untilStart / 60);
      const mins = untilStart % 60;
      const timeWaitStr = hours > 0 ? `${hours} giờ ${mins} phút` : `${mins} phút`;

      return {
        status: "upcoming_today",
        readableStatus: `Hôm nay lúc ${parsedTime.startTime}`,
        nextSessionText: `Buổi học bắt đầu sau khoảng ${timeWaitStr}`,
        minutesUntilStart: untilStart,
      };
    }
  }

  // 2. Tìm buổi học tiếp theo trong tuần
  let minDaysDiff = 999;
  let nextDayNum = -1;

  for (const dayNum of classDays) {
    let diff = dayNum - currentDayNum;
    if (diff < 0 || (diff === 0 && currentMinutes > parsedTime.endMinutes)) {
      diff += 7; // Sang tuần sau
    }
    if (diff < minDaysDiff) {
      minDaysDiff = diff;
      nextDayNum = dayNum;
    }
  }

  const nextDayName = DAY_MAP[nextDayNum] || "buổi tiếp theo";
  let diffText = "";
  if (minDaysDiff === 1) {
    diffText = `Ngày mai (${nextDayName})`;
  } else {
    diffText = `${nextDayName} tới (sau ${minDaysDiff} ngày)`;
  }

  return {
    status: "upcoming_week",
    readableStatus: `${nextDayName} · ${parsedTime.startTime}`,
    nextSessionText: `Ca học tiếp theo: ${diffText} lúc ${parsedTime.startTime}`,
  };
}
