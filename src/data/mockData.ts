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
  tagline: "Chuyên Ôn Luyện Toán Lớp 10, 11, 12 — TN THPT, Đánh Giá Năng Lực",
  subTagline: "Mô hình kết hợp Online & Offline linh hoạt. Phân hóa trình độ chuẩn xác theo từng khối 10 · 11 · 12, theo sát năng lực và tiến độ của từng học sinh.",
  slogan: "Rèn Đức - Luyện Tài - Ngày mai - Lập nghiệp",
  issueNumber: "TOÁN THẦY TÀI · ONLINE & OFFLINE",
  academicYear: "NIÊN KHÓA 2026 - 2027",
  hotline: "096 122 36 80",
  address: "Lớp học Offline tại Hà Nội & Hệ thống phòng học Online tương tác trực tiếp",
  zaloUrl: "https://zalo.me/0961223680",
  messengerUrl: "https://m.me/loptoanthayTai",
  fanpageUrl: "https://www.facebook.com/loptoanthayTai",
  coverUrl: "/facebook-cover.png",
};

// 2. Thông tin Giáo viên Chủ nhiệm: Thầy Tài
export const mockTeacher: TeacherInfo = {
  name: "Thầy Tài",
  title: "Giáo viên Chuyên Toán · Sáng lập Lớp Toán Thầy Tài",
  experience: "Chuyên sâu bồi dưỡng Toán 10, 11, 12, Luyện thi TN THPT & Đánh Giá Năng Lực (ĐGNL)",
  bio: "Thầy Tài là người sáng lập và trực tiếp đứng lớp tại Lớp Toán Thầy Tài. Với triết lý 'Rèn luyện miệt mài - Vững bước tương lai', thầy luôn chú trọng giúp học sinh nắm chắc bản chất toán học, phát triển tư duy logic, phản xạ phòng thi và phương pháp giải nhanh tối ưu cho cả kỳ thi Tốt nghiệp THPT và các kỳ thi Đánh giá năng lực.",
  philosophy: "Rèn Đức - Luyện Tài - Ngày mai - Lập nghiệp",
  achievements: [
    "Hơn 3.100+ học sinh và phụ huynh theo dõi, tin tưởng đồng hành trên Fanpage chính thức",
    "Chuyên sâu các chuyên đề Toán 10, 11, 12 bám sát cấu trúc thi TN THPT & ĐGNL mới nhất",
    "Mô hình đào tạo tích hợp Online linh hoạt & Offline kỷ luật, điểm danh GPS chuẩn xác",
    "Hàng trăm học sinh đạt điểm 9+ môn Toán và đỗ nguyện vọng 1 các trường Đại học TOP đầu",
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
];

// 5. Thống kê hiển thị
export const mockStats = {
  totalStudents: "3.1K+",
  activeClasses: "07",
  targetScore: "9.0+",
  completionRate: "98%",
  radiusMeters: "200m",
};
