/**
 * DỮ LIỆU CHÍNH THỨC CỦA LỚP TOÁN THẦY TÀI
 * Nguồn: Fanpage chính thức https://www.facebook.com/loptoanthayTai
 * Hotline: 096 122 36 80
 */

export interface TeacherInfo {
  name: string;
  title: string;
  experience: string;
  bio: string;
  philosophy: string;
  achievements: string[];
  avatarUrl: string;
  portraitUrl: string;
}

export interface AssistantInfo {
  id: string;
  name: string;
  role: string;
  specialty: string;
  assignedGrades: string;
  avatarUrl?: string;
  phone?: string;
  initial?: string;
}

export interface ClassItem {
  id: string;
  name: string;
  grade: 10 | 11 | 12;
  level: "dễ" | "vừa" | "khó";
  schedule_day: string;
  schedule_time: string;
  max_students: number;
  current_enrolled: number;
  ta_name: string;
  room: string;
  target: string;
  mode: "Online & Offline" | "Offline" | "Online";
}

export interface CenterInfo {
  brandName: string;
  tagline: string;
  subTagline: string;
  slogan: string;
  issueNumber: string;
  academicYear: string;
  hotline: string;
  address: string;
  zaloUrl: string;
  messengerUrl: string;
  fanpageUrl: string;
  coverUrl: string;
}

// 1. Thông tin chung về Lớp Toán Thầy Tài
export const mockCenterInfo: CenterInfo = {
  brandName: "Lớp Toán Thầy Tài",
  tagline: "Xuất phát sớm – nắm chắc lợi thế để dẫn đầu",
  subTagline:
    "Đồng hành Toán 10 · 11 · 12 theo chương trình GDPT mới. Luyện thi TN THPT & ĐGNL (HSA). Học sâu bản chất, giải nhanh thực chiến, trợ giảng theo sát ngoài giờ.",
  slogan: "Xuất phát sớm – Nắm chắc lợi thế để dẫn đầu",
  issueNumber: "TOÁN THẦY TÀI · ONLINE & OFFLINE",
  academicYear: "NIÊN KHÓA 2026 - 2027",
  hotline: "096 122 36 80",
  address: "Đồng Sậy - Đan Phượng, Hà Nội",
  zaloUrl: "https://zalo.me/0961223680",
  messengerUrl: "https://m.me/loptoanthayTai",
  fanpageUrl: "https://www.facebook.com/loptoanthayTai",
  coverUrl: "/facebook-cover.png",
};

// 2. Thông tin Giáo viên Chủ nhiệm: Thầy Tài
export const mockTeacher: TeacherInfo = {
  name: "Thầy Tài",
  title: "Thạc sĩ Toán Tin · ĐH Bách Khoa Hà Nội (HUST) · Sáng lập Lớp Toán Thầy Tài",
  experience:
    "Nhiều năm kinh nghiệm ôn thi đại học điểm cao. Chuyên sâu Toán 10 · 11 · 12, TN THPT & ĐGNL (HSA).",
  bio: "Thầy Tài trực tiếp đứng lớp và đồng hành cùng học sinh trên chặng đường THPT. Phương pháp dạy sâu hiểu bản chất, kết hợp kỹ năng giải nhanh và thủ thuật Casio bứt tốc — giúp các em bắt nhịp chương trình GDPT mới, tự tin bứt phá ngay từ những ngày đầu.",
  philosophy: "Xuất phát sớm – Nắm chắc lợi thế để dẫn đầu",
  achievements: [
    "Chuyên môn vững vàng: Thạc sĩ Toán Tin - ĐH Bách Khoa Hà Nội (HUST), nhiều năm ôn thi đại học điểm cao",
    "Phương pháp thực chiến: dạy sâu bản chất, giải nhanh và thủ thuật Casio bứt tốc",
    "Đồng hành sát sao: trợ giảng hỗ trợ ngoài giờ, livestream chữa đề, cập nhật tiến độ tới phụ huynh",
    "Cơ sở vật chất khang trang: không gian học mới, điều hòa mát mẻ, thiết bị hiện đại",
  ],
  avatarUrl: "/teacher-avatar.jpg",
  portraitUrl: "/teacher-portrait.png",
};

// 3. Danh sách Trợ giảng (TAs)
export const mockAssistants: AssistantInfo[] = [
  {
    id: "ta-01",
    name: "Anh Minh Đức",
    role: "Trợ giảng",
    specialty: "Giải đáp vận dụng cao và chấm bài thi thử ĐGNL.",
    assignedGrades: "Khối 11 · 12",
    avatarUrl: "/ta-01.jpg",
  },
  {
    id: "ta-02",
    name: "Chị Thu Trang",
    role: "Trợ giảng",
    specialty: "Theo dõi chuyên cần, đôn đốc bài tập và hỗ trợ phụ huynh.",
    assignedGrades: "Khối 10 · 11",
    avatarUrl: "/ta-02.jpg",
  },
  {
    id: "ta-03",
    name: "Anh Hoàng Nam",
    role: "Trợ giảng",
    specialty: "Kèm căn bản cho lớp Dễ và Vừa, củng cố từng dạng bài.",
    assignedGrades: "Mọi khối",
    avatarUrl: "/ta-03.jpg",
  },
];

// 4. Danh sách các lớp học Toán Thầy Tài đang mở (Phân chia Khối x Trình độ)
export const mockClasses: ClassItem[] = [
  {
    id: "cls-10-easy",
    name: "Toán 10 - Căn Bản & Nền Tảng",
    grade: 10,
    level: "dễ",
    schedule_day: "Thứ 2, Thứ 5",
    schedule_time: "17:30 - 19:30",
    max_students: 50,
    current_enrolled: 42,
    ta_name: "Thu Trang",
    room: "Phòng A101 (Offline & Online)",
    target: "Củng cố kiến thức SGK, tự tin đạt 7.5 - 8.0 trên lớp",
    mode: "Online & Offline",
  },
  {
    id: "cls-10-hard",
    name: "Toán 10 - Nâng Cao & Tư Duy Chuyên",
    grade: 10,
    level: "khó",
    schedule_day: "Thứ 3, Thứ 7",
    schedule_time: "19:00 - 21:00",
    max_students: 50,
    current_enrolled: 48,
    ta_name: "Hoàng Nam",
    room: "Phòng B202 (Offline & Online)",
    target: "Định hướng thi HSG, bứt phá tư duy Toán chuyên sâu",
    mode: "Online & Offline",
  },
  {
    id: "cls-11-mid",
    name: "Toán 11 - Tiêu Chuẩn & Luyện Dạng",
    grade: 11,
    level: "vừa",
    schedule_day: "Thứ 4, Thứ 6",
    schedule_time: "17:30 - 19:30",
    max_students: 50,
    current_enrolled: 45,
    ta_name: "Thu Trang",
    room: "Phòng A102 (Offline & Online)",
    target: "Bám sát cấu trúc thi học kỳ, làm chủ phương pháp giải nhanh",
    mode: "Online & Offline",
  },
  {
    id: "cls-11-hard",
    name: "Toán 11 - Vận Dụng Cao & Hình Không Gian",
    grade: 11,
    level: "khó",
    schedule_day: "Thứ 3, Chủ Nhật",
    schedule_time: "19:00 - 21:00",
    max_students: 50,
    current_enrolled: 49,
    ta_name: "Minh Đức",
    room: "Phòng B204 (Offline & Online)",
    target: "Chinh phục điểm 9-10 Hình không gian & Lượng giác",
    mode: "Online & Offline",
  },
  {
    id: "cls-12-easy",
    name: "Toán 12 - Lấy Gốc & Tối Ưu Điểm 7-8",
    grade: 12,
    level: "dễ",
    schedule_day: "Thứ 2, Thứ 6",
    schedule_time: "19:30 - 21:30",
    max_students: 50,
    current_enrolled: 40,
    ta_name: "Hoàng Nam",
    room: "Phòng A101 (Offline & Online)",
    target: "Nắm chắc 40 câu đầu trong đề thi TN THPT, không sai ngớ ngẩn",
    mode: "Online & Offline",
  },
  {
    id: "cls-12-mid",
    name: "Toán 12 - Luyện Đề TN THPT & ĐGNL",
    grade: 12,
    level: "vừa",
    schedule_day: "Thứ 4, Thứ 7",
    schedule_time: "19:30 - 21:30",
    max_students: 50,
    current_enrolled: 47,
    ta_name: "Minh Đức",
    room: "Phòng B201 (Offline & Online)",
    target: "Rèn phản xạ phòng thi, tốc độ giải trắc nghiệm và bẫy đề thi ĐGNL",
    mode: "Online & Offline",
  },
  {
    id: "cls-12-hard",
    name: "Toán 12 - Mục Tiêu 9+ & Thủ Khoa Đại Học",
    grade: 12,
    level: "khó",
    schedule_day: "Thứ 5, Chủ Nhật",
    schedule_time: "19:30 - 21:30",
    max_students: 50,
    current_enrolled: 50,
    ta_name: "Minh Đức",
    room: "Phòng VIP Lab 01",
    target: "Làm chủ 10 câu phân hóa cao, săn học bổng và đỗ NV1 TOP đầu",
    mode: "Online & Offline",
  },
  {
    id: "cls-12-hsa",
    name: "Toán 12 - Chuyên sâu HSA (ĐGNL)",
    grade: 12,
    level: "khó",
    schedule_day: "Theo lịch tuyển sinh",
    schedule_time: "Tư vấn xếp lịch",
    max_students: 50,
    current_enrolled: 28,
    ta_name: "Minh Đức",
    room: "Đồng Sậy - Đan Phượng",
    target: "Đồng hành kỳ thi riêng ĐGNL – HSA, luyện tư duy và dạng đề chuyên sâu",
    mode: "Online & Offline",
  },
];

// 5. Thống kê hiển thị
export const mockStats = {
  totalStudents: "3.1K+",
  activeClasses: "07",
  targetScore: "9.0+",
  completionRate: "98%",
  radiusMeters: "200m",
};
