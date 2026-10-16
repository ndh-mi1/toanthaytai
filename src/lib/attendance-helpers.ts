/**
 * Các hàm tiện ích và thuật toán phục vụ phân hệ Điểm Danh GPS (Tuần 3)
 * Tuân thủ nghiêm ngặt ADR-02, ADR-03, ADR-14:
 * - Bán kính mặc định 200m, thời hạn phiên 30 phút.
 * - Tuyệt đối không lưu tọa độ thô (lat/lng) của học sinh.
 * - Công thức Haversine tính khoảng cách phía server.
 */

export interface AttendanceSessionItem {
  id: string;
  class_id: string;
  class_name?: string;
  grade?: number;
  level?: string;
  opened_by: string;
  opened_by_name?: string;
  session_lat: number;
  session_lng: number;
  radius_m: number;
  opened_at: string;
  expires_at: string;
  pin_code?: string;
  is_active: boolean;
  status?: "active" | "expired";
  total_enrolled?: number;
  present_count?: number;
  out_of_range_count?: number;
  expired_count?: number;
  records_count?: {
    present: number;
    out_of_range: number;
    expired: number;
  };
}

export interface AttendanceRecordItem {
  id: string;
  session_id: string;
  student_id: string;
  student_name?: string;
  student_username?: string;
  distance_m: number | null;
  status: "present" | "out_of_range" | "expired";
  checked_at: string;
  check_in_time?: string;
}

export interface ActiveSessionResponse {
  id: string;
  class_id: string;
  class_name: string;
  grade?: number;
  level?: string;
  opened_by_name: string;
  radius_m: number;
  opened_at: string;
  expires_at: string;
  pin_code?: string;
  my_record?: AttendanceRecordItem | null;
  student_record?: AttendanceRecordItem | null;
  has_checked_in: boolean;
}

export interface StudentAttendanceStatus {
  has_active_session: boolean;
  session: AttendanceSessionItem | null;
  has_checked_in: boolean;
  record: AttendanceRecordItem | null;
}

/**
 * Tính khoảng cách giữa hai điểm tọa độ theo công thức Haversine (mét)
 * R Trái Đất ≈ 6,371,000 mét
 */
export function calculateHaversineDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371e3; // Bán kính Trái Đất tính bằng mét
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const deltaPhi = toRad(lat2 - lat1);
  const deltaLambda = toRad(lon2 - lon1);

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) *
      Math.cos(phi2) *
      Math.sin(deltaLambda / 2) *
      Math.sin(deltaLambda / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // Kết quả khoảng cách theo mét
}

/**
 * Kiểm tra xem phiên điểm danh còn trong thời gian hiệu lực (<= 30 phút) hay không
 */
export function isSessionActive(expiresAtStr: string): boolean {
  const expiresAt = new Date(expiresAtStr).getTime();
  const now = Date.now();
  return now < expiresAt;
}

/**
 * Tính thời gian còn lại của phiên điểm danh
 */
export function getSessionRemainingTime(expiresAtStr: string): {
  isExpired: boolean;
  minutes: number;
  seconds: number;
  displayText: string;
  display: string;
} {
  const expiresAt = new Date(expiresAtStr).getTime();
  const now = Date.now();
  const diffMs = expiresAt - now;

  if (diffMs <= 0) {
    return {
      isExpired: true,
      minutes: 0,
      seconds: 0,
      displayText: "Đã hết thời gian (30 phút)",
      display: "Hết hạn",
    };
  }

  const totalSeconds = Math.floor(diffMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  const pad = (n: number) => n.toString().padStart(2, "0");
  const timeStr = `${pad(minutes)}:${pad(seconds)}`;
  return {
    isExpired: false,
    minutes,
    seconds,
    displayText: timeStr,
    display: timeStr,
  };
}

/**
 * Định dạng khoảng cách hiển thị thân thiện
 */
export function formatDistance(distanceMeters: number | null): string {
  if (distanceMeters === null || distanceMeters === undefined) return "—";
  if (distanceMeters < 1000) {
    return `${Math.round(distanceMeters)}m`;
  }
  return `${(distanceMeters / 1000).toFixed(2)}km`;
}

/**
 * Sinh mã PIN 4 chữ số ngẫu nhiên (lưu DB khi mở phiên).
 * Không còn hash từ sessionId (tránh đoán offline).
 */
export function createRandomSessionPin(): string {
  const pin = 1000 + Math.floor(Math.random() * 9000);
  return pin.toString();
}

/**
 * Legacy: PIN deterministic từ sessionId (phiên cũ chưa có cột pin_code).
 * Chỉ dùng làm fallback khi đọc phiên cũ.
 */
export function generateSessionPin(sessionId: string): string {
  if (!sessionId) return "0000";
  let hash = 0;
  for (let i = 0; i < sessionId.length; i++) {
    hash = ((hash << 5) - hash + sessionId.charCodeAt(i)) | 0;
  }
  const pin = (Math.abs(hash) % 9000) + 1000;
  return pin.toString();
}

/** PIN hiệu lực của phiên: ưu tiên pin_code DB, fallback legacy hash. */
export function resolveSessionPin(
  sessionId: string,
  storedPin?: string | null
): string {
  if (storedPin && /^\d{4}$/.test(storedPin.trim())) {
    return storedPin.trim();
  }
  return generateSessionPin(sessionId);
}

/**
 * Sinh token động xoay vòng cho QR lớp học (mỗi chu kỳ 20 giây).
 */
export function generateDynamicQrToken(
  sessionId: string,
  timestamp = Date.now(),
  storedPin?: string | null
): string {
  const windowIndex = Math.floor(timestamp / 20000);
  const pin = resolveSessionPin(sessionId, storedPin);
  let hash = 0;
  const raw = `${sessionId}_${pin}_${windowIndex}`;
  for (let i = 0; i < raw.length; i++) {
    hash = ((hash << 5) - hash + raw.charCodeAt(i)) | 0;
  }
  const tokenSuffix = Math.abs(hash).toString(36).slice(0, 6);
  return `${pin}-${tokenSuffix}`;
}

/**
 * Kiểm tra PIN 4 số hoặc token QR (3 cửa sổ × 20s) với PIN đã lưu DB.
 */
export function verifySessionPinOrQr(
  sessionId: string,
  input: string,
  storedPin?: string | null
): boolean {
  if (!sessionId || !input) return false;
  const cleanInput = input.trim();
  const validPin = resolveSessionPin(sessionId, storedPin);

  if (cleanInput === validPin) {
    return true;
  }

  const now = Date.now();
  for (let offset = 0; offset <= 2; offset++) {
    const candidate = generateDynamicQrToken(
      sessionId,
      now - offset * 20000,
      storedPin
    );
    if (cleanInput === candidate) {
      return true;
    }
  }

  return false;
}

