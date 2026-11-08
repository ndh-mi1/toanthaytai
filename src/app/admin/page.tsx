"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { MicroLabel } from "@/components/ui/MicroLabel";
import { StatusPill } from "@/components/ui/StatusPill";
import { StripedGauge } from "@/components/ui/StripedGauge";
import {
  generateBaseUsername,
  resolveUniqueUsername,
  generateSecurePassword,
} from "@/lib/auth-helpers";
import {
  Users,
  BookOpen,
  Clock,
  Calendar,
  LogOut,
  UserPlus,
  CheckCircle,
  AlertCircle,
  Home,
  Search,
  Dice5,
  Copy,
  Check,
  Plus,
  Edit3,
  Trash2,
  X,
  UserCheck,
  Layers,
  GraduationCap,
  FileText,
  Award,
  HelpCircle,
  Send,
  Eye,
  ClipboardList,
  ExternalLink,
  FileSpreadsheet,
  Sparkles,
  UploadCloud,
  PhoneCall,
  MapPin,
  Navigation,
  Radio,
  Compass,
  UserX,
  QrCode,
  KeyRound,
  Maximize2,
  Minimize2,
  ChevronDown,
  Video,
} from "lucide-react";
import QRCode from "qrcode";
import {
  HomeworkQuestion,
  getDeadlineCountdown,
} from "@/lib/assignment-helpers";
import {
  AttendanceSessionItem,
  formatDistance,
  getSessionRemainingTime,
  resolveSessionPin,
  generateDynamicQrToken,
} from "@/lib/attendance-helpers";
import { useNowTick } from "@/hooks/useNowTick";
import { parseHomeworkExcelFile } from "@/lib/excel-helpers";
import { MathText } from "@/components/ui/MathText";
import QuestionStudio from "@/components/admin/QuestionStudio";
import { BrandLogo } from "@/components/ui/BrandLogo";
import ExamsTab from "@/components/admin/ExamsTab";
import VideosTab from "@/components/admin/VideosTab";
import ClassCommandBoard from "@/components/admin/ClassCommandBoard";
import RosterImportModal from "@/components/admin/RosterImportModal";

interface AssignmentItem {
  id: string;
  class_id: string;
  class_name: string;
  grade: number;
  level: string;
  title: string;
  question_file_url?: string | null;
  deadline: string;
  created_at: string;
  total_questions: number;
  submission_count: number;
  total_students: number;
  questions?: HomeworkQuestion[];
  answer_key?: HomeworkQuestion[];
}

interface StudentSubmissionReport {
  student_id: string;
  full_name: string;
  username: string;
  phone: string;
  has_submitted: boolean;
  score: number | null;
  official_score: number | null;
  is_late: boolean | null;
  submitted_at: string | null;
  total_attempts: number;
  official_attempt?: any;
  latest_attempt?: any;
  history?: any[];
  answers?: any;
}

interface AssignmentStatsReport {
  total_students: number;
  submitted_count: number;
  unsubmitted_count: number;
  completion_rate: number;
  average_score: number;
  highest_score: number;
}

interface UserProfile {
  id: string;
  username: string;
  full_name: string;
  role: "admin" | "ta" | "student";
  phone?: string;
}

interface UserListItem {
  id: string;
  role: string;
  full_name: string;
  username: string;
  phone?: string;
  student_code?: string | null;
  created_at: string;
}

interface ClassItem {
  id: string;
  name: string;
  grade: number;
  level: string;
  schedule_day: string | null;
  schedule_time: string | null;
  ta_id: string | null;
  ta_name: string | null;
  ta_phone: string | null;
  enrollment_count: number;
  created_at: string;
}

interface AvailableTA {
  id: string;
  full_name: string;
  role: string;
  phone?: string;
}

interface EnrolledStudent {
  enrollment_id: string;
  student_id: string;
  full_name: string;
  username: string;
  phone: string;
  enrolled_at: string;
}

interface AvailableStudent {
  id: string;
  full_name: string;
  username: string;
  phone: string;
}

type LeadStatus = "new" | "contacted" | "enrolled" | "closed";

interface ConsultationLead {
  id: string;
  student_name: string;
  phone: string;
  grade: number;
  note: string | null;
  status: LeadStatus;
  staff_note: string | null;
  handled_by: string | null;
  handled_by_name: string | null;
  created_at: string;
  updated_at: string;
}

const LEAD_STATUS_LABEL: Record<LeadStatus, string> = {
  new: "Mới (Chưa gọi)",
  contacted: "Đã liên hệ",
  enrolled: "Đã xếp lớp",
  closed: "Đã đóng",
};

export default function AdminDashboardPage() {
  const router = useRouter();
  const supabase = createClient();

  type AdminTab =
    | "classes"
    | "assignments"
    | "exams"
    | "attendance"
    | "videos"
    | "users"
    | "leads";

  const ADMIN_TABS: AdminTab[] = [
    "videos",
    "classes",
    "assignments",
    "exams",
    "attendance",
    "users",
    "leads",
  ];

  /** Chỉ tab Bài giảng đang mở vận hành; tab khác = Coming soon */
  const LIVE_ADMIN_TABS: AdminTab[] = ["videos"];
  const isAdminTabLive = (tab: AdminTab) => LIVE_ADMIN_TABS.includes(tab);

  const [activeTab, setActiveTab] = useState<AdminTab>("videos");
  const [examsCount, setExamsCount] = useState(0);
  const [videosCount, setVideosCount] = useState(0);

  const selectTab = (tab: AdminTab, classId?: string | null) => {
    setActiveTab(tab);
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.set("tab", tab);
    if (classId) {
      url.searchParams.set("class_id", classId);
    } else {
      url.searchParams.delete("class_id");
    }
    window.history.replaceState({}, "", url.pathname + url.search);
  };

  const navigateOpsFromBoard = (
    tab: "attendance" | "assignments" | "exams",
    classId: string
  ) => {
    if (tab === "attendance") {
      setAttendanceClassFilter(classId);
      setOpenAttendanceClassId(classId);
      selectTab("attendance", classId);
      setShowOpenAttendanceModal(true);
      return;
    }
    if (tab === "assignments") {
      const defaultDeadline = new Date();
      defaultDeadline.setDate(defaultDeadline.getDate() + 7);
      defaultDeadline.setHours(23, 59, 0, 0);
      const year = defaultDeadline.getFullYear();
      const month = String(defaultDeadline.getMonth() + 1).padStart(2, "0");
      const day = String(defaultDeadline.getDate()).padStart(2, "0");
      const hours = String(defaultDeadline.getHours()).padStart(2, "0");
      const minutes = String(defaultDeadline.getMinutes()).padStart(2, "0");
      setAssignmentForm({
        class_id: classId,
        title: "",
        deadline: `${year}-${month}-${day}T${hours}:${minutes}`,
        question_file_url: "",
        total_questions: 0,
      });
      setFormQuestions([]);
      setAssignmentMsg(null);
      selectTab("assignments", classId);
      setShowAssignmentModal(true);
      return;
    }
    setExamPrefillClassId(classId);
    selectTab("exams", classId);
  };

  // Profile
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  // ==========================================
  // STATE: QUẢN LÝ LỚP HỌC (CLASSES)
  // ==========================================
  const [classesList, setClassesList] = useState<ClassItem[]>([]);
  const [availableTas, setAvailableTas] = useState<AvailableTA[]>([]);
  const [classesLoading, setClassesLoading] = useState(false);
  const [gradeFilter, setGradeFilter] = useState<number | null>(null);
  const [classViewMode, setClassViewMode] = useState<"board" | "cards">("board");
  const [showRosterImport, setShowRosterImport] = useState(false);
  const [boardRefreshKey, setBoardRefreshKey] = useState(0);
  const [examPrefillClassId, setExamPrefillClassId] = useState<string | null>(null);

  // Modal Tạo / Chỉnh sửa lớp
  const [showClassModal, setShowClassModal] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassItem | null>(null);
  const [classSubmitting, setClassSubmitting] = useState(false);
  const [classMsg, setClassMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [classForm, setClassForm] = useState({
    name: "",
    grade: 10,
    level: "vừa",
    schedule_day: "",
    schedule_time: "",
    ta_id: "",
  });

  // Modal Xếp học sinh (Enrollments)
  const [showEnrollModal, setShowEnrollModal] = useState(false);
  const [currentClassForEnroll, setCurrentClassForEnroll] = useState<ClassItem | null>(null);
  const [enrolledStudents, setEnrolledStudents] = useState<EnrolledStudent[]>([]);
  const [availableStudents, setAvailableStudents] = useState<AvailableStudent[]>([]);
  const [enrollLoading, setEnrollLoading] = useState(false);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [studentSearchTerm, setStudentSearchTerm] = useState("");
  const [enrollActionLoading, setEnrollActionLoading] = useState(false);
  const [enrollMsg, setEnrollMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // ==========================================
  // STATE: CẤP TÀI KHOẢN (USERS - TỪ PHIÊN 2)
  // ==========================================
  const [usersList, setUsersList] = useState<UserListItem[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [createMsg, setCreateMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [createdResult, setCreatedResult] = useState<{
    fullName: string;
    username: string;
    password: string;
    role: string;
    className?: string | null;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null);

  const [formFullName, setFormFullName] = useState("");
  const [formUsername, setFormUsername] = useState("");
  const [formPassword, setFormPassword] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formStudentCode, setFormStudentCode] = useState("");
  const [formRole, setFormRole] = useState<"ta" | "student">("student");
  const [formClassId, setFormClassId] = useState("");

  // STATE: ĐĂNG KÝ TƯ VẤN (LEADS)
  const [leadsList, setLeadsList] = useState<ConsultationLead[]>([]);
  const [leadsLoading, setLeadsLoading] = useState(false);
  const [leadsNewCount, setLeadsNewCount] = useState(0);
  const [leadStatusFilter, setLeadStatusFilter] = useState<LeadStatus | "all">("all");
  const [leadUpdatingId, setLeadUpdatingId] = useState<string | null>(null);
  const [leadsMsg, setLeadsMsg] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  // ==========================================
  // STATE: GIAO BÀI & DEADLINE (ASSIGNMENTS)
  // ==========================================
  const [assignmentsList, setAssignmentsList] = useState<AssignmentItem[]>([]);
  const [assignmentsLoading, setAssignmentsLoading] = useState(false);
  const deadlineClock = useNowTick(assignmentsList.length > 0, 30_000);
  const [assignmentGradeFilter, setAssignmentGradeFilter] = useState<number | null>(null);

  // Modal Tạo / Sửa bài tập (Assignment Creator)
  const [showAssignmentModal, setShowAssignmentModal] = useState(false);
  const [assignmentSubmitting, setAssignmentSubmitting] = useState(false);
  const [assignmentMsg, setAssignmentMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [assignmentForm, setAssignmentForm] = useState({
    class_id: "",
    title: "",
    deadline: "",
    question_file_url: "",
    total_questions: 10,
  });
  const [formQuestions, setFormQuestions] = useState<HomeworkQuestion[]>([]);

  // State Import Excel Đáp Án
  const [excelParsing, setExcelParsing] = useState(false);
  const [excelSuccessMsg, setExcelSuccessMsg] = useState<string | null>(null);
  const [excelErrorMsg, setExcelErrorMsg] = useState<{ main: string; rowErrors?: string[] } | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  // State Import Word (.docx) / PDF
  const [docParsing, setDocParsing] = useState(false);
  const [docSuccessMsg, setDocSuccessMsg] = useState<string | null>(null);
  const [docErrorMsg, setDocErrorMsg] = useState<{ main: string; warnings?: string[] } | null>(null);
  const docFileInputRef = React.useRef<HTMLInputElement>(null);
  const [importSourceTab, setImportSourceTab] = useState<"word_pdf" | "excel">("word_pdf");
  const [zoomAdminImageUrl, setZoomAdminImageUrl] = useState<string | null>(null);

  // PDF Page Screenshots & Modal Cắt Hình Thủ Công (Human-in-the-Loop)
  const [pdfPageScreenshots, setPdfPageScreenshots] = useState<{ page: number; data_url: string }[]>([]);

  // Modal Xem Báo Cáo Nộp Bài (Gradebook / Submissions Viewer)
  const [showSubmissionsModal, setShowSubmissionsModal] = useState(false);
  const [selectedAssignmentForSubmissions, setSelectedAssignmentForSubmissions] = useState<AssignmentItem | null>(null);
  const [submissionsLoading, setSubmissionsLoading] = useState(false);
  const [submissionsReport, setSubmissionsReport] = useState<{
    stats: AssignmentStatsReport;
    students: StudentSubmissionReport[];
    answer_key: HomeworkQuestion[];
  } | null>(null);
  const [inspectingStudentSubmission, setInspectingStudentSubmission] = useState<StudentSubmissionReport | null>(null);
  const [selectedAttemptIdx, setSelectedAttemptIdx] = useState<number>(0);

  // ==========================================
  // STATE: ĐIỂM DANH GPS (TUẦN 3 - ADR-02, ADR-14)
  // ==========================================
  const [attendanceSessions, setAttendanceSessions] = useState<AttendanceSessionItem[]>([]);
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [attendanceClassFilter, setAttendanceClassFilter] = useState<string>("all");
  const hasOpenAttendance = attendanceSessions.some((s) => s.status === "active");
  const attendanceClock = useNowTick(hasOpenAttendance);

  // Đồng hồ hết hạn → cập nhật trạng thái phiên trên UI (không cần F5)
  useEffect(() => {
    if (!hasOpenAttendance) return;
    setAttendanceSessions((prev) => {
      let changed = false;
      const next = prev.map((s) => {
        if (s.status === "active" && getSessionRemainingTime(s.expires_at).isExpired) {
          changed = true;
          return { ...s, status: "expired" as const, is_active: false };
        }
        return s;
      });
      return changed ? next : prev;
    });
  }, [attendanceClock, hasOpenAttendance]);

  // Modal Mở Điểm Danh Mới
  const [showOpenAttendanceModal, setShowOpenAttendanceModal] = useState(false);
  const [openAttendanceClassId, setOpenAttendanceClassId] = useState("");
  const [openAttendanceLoading, setOpenAttendanceLoading] = useState(false);
  const [openAttendanceMsg, setOpenAttendanceMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [gettingGps, setGettingGps] = useState(false);

  // Modal Báo Cáo Chi Tiết Buổi Điểm Danh
  const [showAttendanceReportModal, setShowAttendanceReportModal] = useState(false);
  const [selectedAttendanceSessionId, setSelectedAttendanceSessionId] = useState<string | null>(null);
  const [attendanceReportLoading, setAttendanceReportLoading] = useState(false);
  const [attendanceReportData, setAttendanceReportData] = useState<{
    session: any;
    summary: any;
    students: any[];
  } | null>(null);
  const [reportSearchTerm, setReportSearchTerm] = useState("");
  const [reportStatusFilter, setReportStatusFilter] = useState<"all" | "present" | "out_of_range" | "absent">("all");

  // Modal Chiếu QR Lớp Học (Gợi ý 1) & PIN (Gợi ý 6)
  const [showQrModal, setShowQrModal] = useState(false);
  const [selectedQrSession, setSelectedQrSession] = useState<any | null>(null);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string>("");
  const [qrCountdown, setQrCountdown] = useState<number>(20);
  const [qrIsFullscreen, setQrIsFullscreen] = useState(false);

  // Trạng thái thao tác Duyệt Tay
  const [manualLoadingStudentId, setManualLoadingStudentId] = useState<string | null>(null);
  const [manualActionMsg, setManualActionMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [openManualMenuStudentId, setOpenManualMenuStudentId] = useState<string | null>(null);

  // ==========================================
  // EFFECT: KHỞI TẠO USER PROFILE
  // ==========================================
  useEffect(() => {
    async function loadUser() {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          router.replace("/login");
          return;
        }

        const { data: dbUser } = await supabase
          .from("users")
          .select("*")
          .eq("id", user.id)
          .single();

        // Chỉ tin role từ public.users — không fallback metadata / "admin"
        if (!dbUser || (dbUser.role !== "admin" && dbUser.role !== "ta")) {
          router.replace(dbUser?.role === "student" ? "/portal" : "/login");
          return;
        }

        const resolvedUsername =
          user.user_metadata?.username ||
          dbUser.username ||
          user.email?.replace("@lophoc.internal", "") ||
          "user";

        setProfile({
          id: dbUser.id,
          username: resolvedUsername,
          full_name: dbUser.full_name,
          role: dbUser.role,
          phone: dbUser.phone,
        });
      } catch (err) {
        console.error("Lỗi tải thông tin user:", err);
      } finally {
        setLoading(false);
      }
    }

    loadUser();
  }, [router, supabase]);

  // ==========================================
  // FETCH DỮ LIỆU
  // ==========================================
  const fetchClasses = async () => {
    setClassesLoading(true);
    try {
      const res = await fetch("/api/classes");
      if (res.ok) {
        const data = await res.json();
        setClassesList(data.classes || []);
        setAvailableTas(data.available_tas || []);
      }
    } catch (err) {
      console.error("Lỗi tải classes:", err);
    } finally {
      setClassesLoading(false);
    }
  };

  const fetchUsers = async () => {
    try {
      const res = await fetch("/api/admin/users/list");
      if (res.ok) {
        const data = await res.json();
        setUsersList(data.users || []);
      }
    } catch (err) {
      console.error("Lỗi tải danh sách users:", err);
    }
  };

  const fetchAssignments = async () => {
    setAssignmentsLoading(true);
    try {
      const res = await fetch("/api/assignments");
      if (res.ok) {
        const data = await res.json();
        setAssignmentsList(data.assignments || []);
      }
    } catch (err) {
      console.error("Lỗi tải assignments:", err);
    } finally {
      setAssignmentsLoading(false);
    }
  };

  const fetchLeads = async () => {
    setLeadsLoading(true);
    try {
      const res = await fetch("/api/consultation-leads");
      if (res.ok) {
        const data = await res.json();
        setLeadsList(data.leads || []);
        setLeadsNewCount(data.new_count || 0);
      }
    } catch (err) {
      console.error("Lỗi tải leads:", err);
    } finally {
      setLeadsLoading(false);
    }
  };

  const handleUpdateLead = async (
    id: string,
    patch: { status?: LeadStatus; staff_note?: string }
  ) => {
    setLeadUpdatingId(id);
    setLeadsMsg(null);
    try {
      const res = await fetch(`/api/consultation-leads/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Không cập nhật được đăng ký.");
      }
      await fetchLeads();
      setLeadsMsg({ type: "success", text: "Đã cập nhật đăng ký tư vấn." });
    } catch (err: any) {
      console.error("Lỗi cập nhật lead:", err);
      setLeadsMsg({
        type: "error",
        text: err.message || "Lỗi cập nhật đăng ký tư vấn.",
      });
    } finally {
      setLeadUpdatingId(null);
    }
  };

  useEffect(() => {
    if (profile) {
      fetchClasses();
      fetchUsers();
      fetchAssignments();
      fetchLeads();
      fetchAttendanceSessions();
    }
  }, [profile]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.replace("/login");
  };

  // ==========================================
  // FETCH & ACTIONS: ĐIỂM DANH GPS (TUẦN 3)
  // ==========================================
  const fetchAttendanceSessions = async (classId?: string) => {
    setAttendanceLoading(true);
    try {
      const target = classId !== undefined ? classId : attendanceClassFilter;
      const url =
        target && target !== "all"
          ? `/api/attendance/sessions?class_id=${encodeURIComponent(target)}`
          : "/api/attendance/sessions";
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setAttendanceSessions(data.sessions || []);
      }
    } catch (err) {
      console.error("Lỗi tải phiên điểm danh:", err);
    } finally {
      setAttendanceLoading(false);
    }
  };

  const handleOpenAttendanceModal = () => {
    setOpenAttendanceClassId(classesList[0]?.id || "");
    setOpenAttendanceMsg(null);
    setShowOpenAttendanceModal(true);
  };

  const handleStartAttendanceSession = () => {
    if (!openAttendanceClassId) {
      setOpenAttendanceMsg({ type: "error", text: "Vui lòng chọn lớp học để mở điểm danh." });
      return;
    }

    if (!navigator.geolocation) {
      setOpenAttendanceMsg({
        type: "error",
        text: "Trình duyệt không hỗ trợ Geolocation (định vị GPS).",
      });
      return;
    }

    setGettingGps(true);
    setOpenAttendanceLoading(true);
    setOpenAttendanceMsg(null);

    const sendOpenSession = async (pos: GeolocationPosition) => {
      setGettingGps(false);
      try {
        const res = await fetch("/api/attendance/open", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            class_id: openAttendanceClassId,
            session_lat: pos.coords.latitude,
            session_lng: pos.coords.longitude,
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          setOpenAttendanceMsg({ type: "error", text: data.error || "Không thể mở điểm danh." });
          setOpenAttendanceLoading(false);
          return;
        }

        setOpenAttendanceMsg({
          type: "success",
          text: "Đã mở điểm danh thành công! Bán kính 200m, thời hạn 30 phút.",
        });
        setOpenAttendanceLoading(false);
        await fetchAttendanceSessions();
        setTimeout(() => {
          setShowOpenAttendanceModal(false);
          setOpenAttendanceMsg(null);
        }, 1200);
      } catch (err: any) {
        setOpenAttendanceMsg({ type: "error", text: err.message || "Lỗi kết nối máy chủ." });
        setOpenAttendanceLoading(false);
      }
    };

    const handleGpsError = (err: GeolocationPositionError) => {
      setGettingGps(false);
      setOpenAttendanceLoading(false);
      let errorMsg = "Không thể lấy toạ độ GPS. Vui lòng cấp quyền vị trí cho trình duyệt.";
      if (err.code === err.PERMISSION_DENIED) {
        errorMsg = "Bạn đã từ chối quyền truy cập vị trí. Vui lòng cho phép chia sẻ vị trí để mở điểm danh.";
      } else if (err.code === err.POSITION_UNAVAILABLE) {
        errorMsg = "Không tìm thấy thông tin vị trí GPS từ thiết bị.";
      } else if (err.code === err.TIMEOUT) {
        errorMsg = "Hết thời gian chờ lấy vị trí GPS.";
      }
      setOpenAttendanceMsg({ type: "error", text: errorMsg });
    };

    // Thử lấy độ chính xác cao trước, nếu timeout thì tự động fallback độ chính xác thường
    navigator.geolocation.getCurrentPosition(
      sendOpenSession,
      (err) => {
        if (err.code === err.TIMEOUT || err.code === err.POSITION_UNAVAILABLE) {
          navigator.geolocation.getCurrentPosition(
            sendOpenSession,
            handleGpsError,
            { enableHighAccuracy: false, timeout: 15000, maximumAge: 60000 }
          );
        } else {
          handleGpsError(err);
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 8000,
        maximumAge: 0,
      }
    );
  };

  const handleCloseAttendanceSession = async (sessionId: string) => {
    if (!window.confirm("Bạn có chắc chắn muốn kết thúc sớm phiên điểm danh này?")) {
      return;
    }
    try {
      const res = await fetch(`/api/attendance/sessions/${sessionId}/close`, {
        method: "POST",
      });
      if (res.ok) {
        await fetchAttendanceSessions();
      } else {
        const data = await res.json();
        alert(data.error || "Không thể kết thúc phiên điểm danh.");
      }
    } catch (err) {
      console.error("Lỗi đóng phiên điểm danh:", err);
    }
  };

  const handleDeleteAttendanceSession = async (session: AttendanceSessionItem) => {
    const when = new Date(session.opened_at).toLocaleString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
    const ok = window.confirm(
      `XÓA VĨNH VIỄN phiên điểm danh «${session.class_name}»?\n\n` +
        `Mở lúc: ${when}\n` +
        `Có mặt: ${session.records_count?.present || 0} học sinh\n\n` +
        `Xóa phiên + toàn bộ bản ghi điểm danh trong DB (không hoàn tác).\n\n` +
        `Bấm OK để xóa.`
    );
    if (!ok) return;

    try {
      const res = await fetch(`/api/attendance/sessions/${session.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Xóa thất bại");

      setAttendanceSessions((prev) => prev.filter((s) => s.id !== session.id));
      if (selectedAttendanceSessionId === session.id) {
        setShowAttendanceReportModal(false);
        setSelectedAttendanceSessionId(null);
        setAttendanceReportData(null);
      }
      alert(data.message || "Đã xóa phiên điểm danh.");
    } catch (err: any) {
      alert(err.message || "Không xóa được phiên điểm danh.");
    }
  };

  const handleViewAttendanceReport = async (sessionId: string) => {
    setSelectedAttendanceSessionId(sessionId);
    setShowAttendanceReportModal(true);
    setAttendanceReportLoading(true);
    setAttendanceReportData(null);
    setReportSearchTerm("");
    setReportStatusFilter("all");

    try {
      const res = await fetch(`/api/attendance/sessions/${sessionId}`);
      if (res.ok) {
        const data = await res.json();
        setAttendanceReportData(data);
      } else {
        console.error("Lỗi tải báo cáo điểm danh");
      }
    } catch (err) {
      console.error("Lỗi tải báo cáo điểm danh:", err);
    } finally {
      setAttendanceReportLoading(false);
    }
  };

  // Trình chiếu QR lớp học (Gợi ý 1)
  const handleOpenClassroomQr = (session: any) => {
    setSelectedQrSession(session);
    setShowQrModal(true);
    setQrCountdown(20);
  };

  // Tự động xoay mã QR động mỗi 20s
  useEffect(() => {
    if (!showQrModal || !selectedQrSession) return;

    let isMounted = true;
    const generateCurrentQr = async () => {
      try {
        const pin = resolveSessionPin(
          selectedQrSession.id,
          selectedQrSession.pin_code
        );
        const token = generateDynamicQrToken(
          selectedQrSession.id,
          Date.now(),
          selectedQrSession.pin_code
        );
        const origin = typeof window !== "undefined" ? window.location.origin : "https://loptoanthaytai.vercel.app";
        const targetUrl = `${origin}/portal?checkin_session=${selectedQrSession.id}&pin=${pin}&token=${token}`;
        const url = await QRCode.toDataURL(targetUrl, {
          width: 420,
          margin: 2,
          color: {
            dark: "#1A1918",
            light: "#FFFFFF",
          },
        });
        if (isMounted) setQrCodeDataUrl(url);
      } catch (err) {
        console.error("Lỗi tạo QR:", err);
      }
    };

    generateCurrentQr();

    const interval = setInterval(() => {
      setQrCountdown((prev) => {
        if (prev <= 1) {
          generateCurrentQr();
          return 20;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [showQrModal, selectedQrSession]);

  // Duyệt tay cho học sinh (Manual Check-in / Override)
  const handleManualCheckIn = async (
    sessionId: string,
    studentId: string,
    reason: string = "Duyệt tay trực tiếp",
    action: "present" | "remove" = "present"
  ) => {
    setManualLoadingStudentId(studentId);
    setManualActionMsg(null);
    setOpenManualMenuStudentId(null);

    try {
      const res = await fetch(`/api/attendance/sessions/${sessionId}/manual-checkin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_id: studentId,
          reason,
          action,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setManualActionMsg({
          type: "error",
          text: data.error || "Không thể thực hiện duyệt tay.",
        });
        return;
      }

      setManualActionMsg({
        type: "success",
        text: data.message || "Đã cập nhật trạng thái điểm danh!",
      });

      // Cập nhật attendanceReportData ngay lập tức để UI mượt mà
      if (attendanceReportData) {
        const updatedStudents = attendanceReportData.students.map((st: any) => {
          if (st.student_id === studentId) {
            return {
              ...st,
              status: action === "present" ? "present" : "absent",
              distance_m: action === "present" ? 0 : null,
              check_in_time: action === "present" ? new Date().toISOString() : null,
              manual_reason: action === "present" ? reason : null,
            };
          }
          return st;
        });

        const newPresent = updatedStudents.filter((s: any) => s.status === "present").length;
        const newAbsent = updatedStudents.filter((s: any) => s.status === "absent").length;
        const newOutOfRange = updatedStudents.filter((s: any) => s.status === "out_of_range").length;
        const total = updatedStudents.length;

        setAttendanceReportData({
          ...attendanceReportData,
          students: updatedStudents,
          summary: {
            ...attendanceReportData.summary,
            present: newPresent,
            present_count: newPresent,
            absent: newAbsent,
            absent_count: newAbsent,
            out_of_range: newOutOfRange,
            out_of_range_count: newOutOfRange,
            present_rate: total > 0 ? Math.round((newPresent / total) * 100) : 0,
            attendance_rate: total > 0 ? Math.round((newPresent / total) * 100) : 0,
          },
        });
      }

      // Làm mới danh sách phiên ngoài trang chính
      fetchAttendanceSessions(attendanceClassFilter);
    } catch (err: any) {
      setManualActionMsg({
        type: "error",
        text: err.message || "Lỗi kết nối máy chủ.",
      });
    } finally {
      setManualLoadingStudentId(null);
    }
  };

  // ==========================================
  // ACTIONS: GIAO BÀI & DEADLINE (ASSIGNMENTS)
  // ==========================================
  const handleOpenCreateAssignmentModal = () => {
    const defaultDeadline = new Date();
    defaultDeadline.setDate(defaultDeadline.getDate() + 7);
    defaultDeadline.setHours(23, 59, 0, 0);
    const year = defaultDeadline.getFullYear();
    const month = String(defaultDeadline.getMonth() + 1).padStart(2, "0");
    const day = String(defaultDeadline.getDate()).padStart(2, "0");
    const hours = String(defaultDeadline.getHours()).padStart(2, "0");
    const minutes = String(defaultDeadline.getMinutes()).padStart(2, "0");
    const formattedDeadline = `${year}-${month}-${day}T${hours}:${minutes}`;

    setAssignmentForm({
      class_id: classesList[0]?.id || "",
      title: "",
      deadline: formattedDeadline,
      question_file_url: "",
      total_questions: 0,
    });
    setFormQuestions([]);
    setAssignmentMsg(null);
    setExcelParsing(false);
    setExcelSuccessMsg(null);
    setExcelErrorMsg(null);
    setDocParsing(false);
    setDocSuccessMsg(null);
    setDocErrorMsg(null);
    setPdfPageScreenshots([]);
    setImportSourceTab("word_pdf");
    setShowAssignmentModal(true);
  };

  const handleDocumentFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setDocParsing(true);
    setDocSuccessMsg(null);
    setDocErrorMsg(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/assignments/parse-document", {
        method: "POST",
        body: formData,
      });

      const result = await res.json();

      if (!res.ok || !result.success) {
        setDocErrorMsg({
          main: result.error || "Không thể phân tích file Word/PDF.",
          warnings: result.warnings,
        });
        return;
      }

      // Lưu lại các trang PDF dạng ảnh chụp để thầy cắt hình vẽ thủ công (Human-in-the-loop)
      if (result.pdf_page_screenshots && Array.isArray(result.pdf_page_screenshots) && result.pdf_page_screenshots.length > 0) {
        setPdfPageScreenshots(result.pdf_page_screenshots);
      } else {
        setPdfPageScreenshots([]);
      }

      if (result.questions && result.questions.length > 0) {
        setFormQuestions(result.questions);
        const totalQ = result.questions.length;

        setAssignmentForm((prev) => ({
          ...prev,
          title: result.suggested_title || prev.title,
          total_questions: totalQ,
        }));

        const typeInfo = result.detected_types
          ? ` (${result.detected_types.trac_nghiem} trắc nghiệm · ${result.detected_types.dung_sai} đúng/sai · ${result.detected_types.tra_loi_ngan} trả lời ngắn)`
          : "";

        let successText = `Đã bóc tách thành công ${totalQ} câu hỏi${typeInfo} từ tệp "${file.name}"!`;
        if (result.used_ai) {
          successText += " ✨ (Đã tối ưu công thức LaTeX qua AI)";
        }
        setDocSuccessMsg(successText);
      }
    } catch (err: any) {
      console.error("Lỗi đọc file Word/PDF:", err);
      setDocErrorMsg({
        main: "Lỗi hệ thống khi tải tệp: " + (err.message || "Không thể kết nối máy chủ"),
      });
    } finally {
      setDocParsing(false);
      if (e.target) e.target.value = "";
    }
  };

  const handleExcelFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setExcelParsing(true);
    setExcelSuccessMsg(null);
    setExcelErrorMsg(null);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const result = parseHomeworkExcelFile(arrayBuffer);

      if (!result.success || !result.questions || result.questions.length === 0) {
        setExcelErrorMsg({
          main: result.error || "Không thể phân tích file Excel.",
          rowErrors: result.row_errors,
        });
        return;
      }

      setFormQuestions(result.questions);
      const totalQ = result.questions.length;
      const reviewCount = result.questions.filter((q) => q.needs_review).length;

      setAssignmentForm((prev) => ({
        ...prev,
        total_questions: totalQ,
      }));

      let successText = `Đã nạp ${totalQ} câu từ Excel "${file.name}" (sheet: ${result.sheet_name}) — không dùng AI.`;
      if (reviewCount > 0) {
        successText += ` ${reviewCount} câu cần thầy bổ sung đáp án trên preview.`;
      }
      if (result.warnings && result.warnings.length > 0) {
        successText += ` ${result.warnings.slice(0, 2).join(" ")}`;
      }
      setExcelSuccessMsg(successText);

      // Hiện danh sách dòng lỗi (đã bỏ qua) kèm success — không chặn import
      if (result.row_errors && result.row_errors.length > 0) {
        setExcelErrorMsg({
          main: `Đã bỏ qua ${result.row_errors.length} dòng lỗi (các câu hợp lệ vẫn được nạp):`,
          rowErrors: result.row_errors,
        });
      }
    } catch (err: any) {
      console.error("Lỗi đọc file Excel:", err);
      setExcelErrorMsg({
        main: "Lỗi hệ thống khi đọc file: " + (err.message || "Tệp hỏng hoặc không đúng định dạng"),
      });
    } finally {
      setExcelParsing(false);
      if (e.target) e.target.value = "";
    }
  };

  const handleSubmitAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignmentForm.class_id) {
      setAssignmentMsg({ type: "error", text: "Vui lòng chọn lớp học để giao bài." });
      return;
    }
    if (formQuestions.length === 0) {
      setAssignmentMsg({ type: "error", text: "Vui lòng import hoặc thiết lập ít nhất 1 câu hỏi." });
      return;
    }

    const missingAnsQ = formQuestions.filter(
      (q) =>
        (q.type === "tra_loi_ngan" && !q.correct_answer?.trim()) ||
        (q.type === "trac_nghiem" && q.needs_review) ||
        (q.type === "dung_sai" && q.needs_review)
    );
    if (missingAnsQ.length > 0) {
      if (
        !confirm(
          `Phát hiện ${missingAnsQ.length} câu còn thiếu đáp án / phương án (Câu ${missingAnsQ
            .map((q) => q.id)
            .join(", ")}).\n\nNên chỉnh trong Studio trước. Vẫn tiếp tục giao bài?`
        )
      ) {
        return;
      }
    }

    setAssignmentSubmitting(true);
    setAssignmentMsg(null);

    try {
      const res = await fetch("/api/assignments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          class_id: assignmentForm.class_id,
          title: assignmentForm.title,
          deadline: assignmentForm.deadline,
          question_file_url: assignmentForm.question_file_url,
          questions: formQuestions,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setAssignmentMsg({ type: "error", text: data.error || "Không thể tạo bài tập." });
      } else {
        setAssignmentMsg({ type: "success", text: data.message });
        setTimeout(() => {
          setShowAssignmentModal(false);
          fetchAssignments();
        }, 900);
      }
    } catch (err: any) {
      setAssignmentMsg({ type: "error", text: err.message || "Lỗi máy chủ." });
    } finally {
      setAssignmentSubmitting(false);
    }
  };

  const handleDeleteAssignment = async (item: AssignmentItem) => {
    if (!confirm(`Bạn có chắc chắn muốn xóa bài tập "${item.title}"?\nThao tác này sẽ xóa toàn bộ bài nộp và điểm số của học sinh trong bài tập này.`)) {
      return;
    }

    try {
      const res = await fetch(`/api/assignments/${item.id}`, { method: "DELETE" });
      const data = await res.json();

      if (!res.ok) {
        alert(data.error || "Không thể xóa bài tập.");
      } else {
        fetchAssignments();
      }
    } catch (err: any) {
      alert("Lỗi khi xóa bài tập: " + err.message);
    }
  };

  const handleOpenSubmissionsModal = async (item: AssignmentItem) => {
    setSelectedAssignmentForSubmissions(item);
    setShowSubmissionsModal(true);
    setSubmissionsLoading(true);
    setSubmissionsReport(null);
    setInspectingStudentSubmission(null);

    try {
      const res = await fetch(`/api/assignments/${item.id}/submissions`);
      if (res.ok) {
        const data = await res.json();
        setSubmissionsReport({
          stats: data.stats,
          students: data.students || [],
          answer_key: data.assignment?.answer_key || [],
        });
      }
    } catch (err) {
      console.error("Lỗi tải submissions:", err);
    } finally {
      setSubmissionsLoading(false);
    }
  };

  // ==========================================
  // ACTIONS: QUẢN LÝ LỚP HỌC
  // ==========================================
  const handleOpenCreateClassModal = () => {
    if (profile?.role !== "admin") return;
    setEditingClass(null);
    setClassForm({
      name: "",
      grade: 10,
      level: "vừa",
      schedule_day: "Thứ 3, Thứ 7",
      schedule_time: "19:00 - 21:00",
      ta_id: availableTas[0]?.id || "",
    });
    setClassMsg(null);
    setShowClassModal(true);
  };

  const handleOpenEditClassModal = (c: ClassItem) => {
    if (profile?.role !== "admin") return;
    setEditingClass(c);
    setClassForm({
      name: c.name,
      grade: c.grade,
      level: c.level,
      schedule_day: c.schedule_day || "",
      schedule_time: c.schedule_time || "",
      ta_id: c.ta_id || "",
    });
    setClassMsg(null);
    setShowClassModal(true);
  };

  const handleSubmitClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (profile?.role !== "admin") return;
    setClassSubmitting(true);
    setClassMsg(null);

    try {
      const url = editingClass ? `/api/classes/${editingClass.id}` : "/api/classes";
      const method = editingClass ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(classForm),
      });

      const data = await res.json();

      if (!res.ok) {
        setClassMsg({ type: "error", text: data.error || "Thao tác thất bại." });
      } else {
        setClassMsg({ type: "success", text: data.message });
        setTimeout(() => {
          setShowClassModal(false);
          fetchClasses();
        }, 800);
      }
    } catch (err: any) {
      setClassMsg({ type: "error", text: err.message || "Lỗi máy chủ." });
    } finally {
      setClassSubmitting(false);
    }
  };

  const handleDeleteClass = async (c: ClassItem) => {
    if (profile?.role !== "admin") return;
    if (!confirm(`Bạn có chắc chắn muốn xóa lớp "${c.name}"?\nThao tác này sẽ xóa toàn bộ ghi danh của học sinh trong lớp.`)) {
      return;
    }

    try {
      const res = await fetch(`/api/classes/${c.id}`, { method: "DELETE" });
      const data = await res.json();

      if (!res.ok) {
        alert(data.error || "Không thể xóa lớp học.");
      } else {
        fetchClasses();
      }
    } catch (err: any) {
      alert("Lỗi khi xóa lớp: " + err.message);
    }
  };

  // ==========================================
  // ACTIONS: XẾP HỌC SINH VÀO LỚP (ENROLLMENTS)
  // ==========================================
  const handleOpenEnrollModal = async (c: ClassItem) => {
    setCurrentClassForEnroll(c);
    setShowEnrollModal(true);
    setEnrollLoading(true);
    setSelectedStudentIds([]);
    setStudentSearchTerm("");
    setEnrollMsg(null);

    try {
      const res = await fetch(`/api/classes/${c.id}/enrollments`);
      if (res.ok) {
        const data = await res.json();
        setEnrolledStudents(data.enrolled_students || []);
        setAvailableStudents(data.available_students || []);
      }
    } catch (err) {
      console.error("Lỗi tải enrollments:", err);
    } finally {
      setEnrollLoading(false);
    }
  };

  const handleEnrollSelectedStudents = async () => {
    if (!currentClassForEnroll || selectedStudentIds.length === 0) return;
    setEnrollActionLoading(true);
    setEnrollMsg(null);

    try {
      const res = await fetch(`/api/classes/${currentClassForEnroll.id}/enrollments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ student_ids: selectedStudentIds }),
      });

      const data = await res.json();

      if (!res.ok) {
        setEnrollMsg({ type: "error", text: data.error || "Không thể gán học sinh." });
      } else {
        setEnrollMsg({ type: "success", text: `Đã thêm ${data.added_count} học sinh vào lớp.` });
        setSelectedStudentIds([]);
        // Tải lại danh sách
        const refreshRes = await fetch(`/api/classes/${currentClassForEnroll.id}/enrollments`);
        if (refreshRes.ok) {
          const refreshData = await refreshRes.json();
          setEnrolledStudents(refreshData.enrolled_students || []);
          setAvailableStudents(refreshData.available_students || []);
        }
        fetchClasses(); // Cập nhật sĩ số ngoài grid
      }
    } catch (err: any) {
      setEnrollMsg({ type: "error", text: err.message || "Lỗi kết nối máy chủ." });
    } finally {
      setEnrollActionLoading(false);
    }
  };

  const handleRemoveStudentFromClass = async (studentId: string, studentName: string) => {
    if (!currentClassForEnroll) return;
    if (!confirm(`Xác nhận gỡ học sinh "${studentName}" khỏi lớp?`)) return;

    setEnrollActionLoading(true);
    setEnrollMsg(null);

    try {
      const res = await fetch(`/api/classes/${currentClassForEnroll.id}/enrollments/${studentId}`, {
        method: "DELETE",
      });

      const data = await res.json();

      if (!res.ok) {
        setEnrollMsg({ type: "error", text: data.error || "Không thể gỡ học sinh." });
      } else {
        setEnrollMsg({ type: "success", text: data.message });
        // Tải lại danh sách
        const refreshRes = await fetch(`/api/classes/${currentClassForEnroll.id}/enrollments`);
        if (refreshRes.ok) {
          const refreshData = await refreshRes.json();
          setEnrolledStudents(refreshData.enrolled_students || []);
          setAvailableStudents(refreshData.available_students || []);
        }
        fetchClasses();
      }
    } catch (err: any) {
      setEnrollMsg({ type: "error", text: err.message || "Lỗi máy chủ." });
    } finally {
      setEnrollActionLoading(false);
    }
  };

  // ==========================================
  // ACTIONS: CẤP TÀI KHOẢN (USERS)
  // ==========================================
  const handleOpenUserModal = () => {
    setShowCreateModal(true);
    setCreateMsg(null);
    setCreatedResult(null);
    setCopied(false);
    setFormFullName("");
    setFormUsername("");
    setFormPhone("");
    setFormStudentCode("");
    setFormPassword(generateSecurePassword(8));
    setFormClassId("");
  };

  const handleFullNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setFormFullName(val);
    if (val.trim()) {
      const base = generateBaseUsername(val);
      const existingUsernames = usersList.map((u) => u.username).filter(Boolean);
      const unique = resolveUniqueUsername(base, existingUsernames);
      setFormUsername(unique);
    } else {
      setFormUsername("");
    }
  };

  const handleRerollPassword = () => {
    setFormPassword(generateSecurePassword(8));
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setCreateMsg(null);
    setCreatedResult(null);

    try {
      const isStudentRole = profile?.role === "ta" || formRole === "student";
      const res = await fetch("/api/admin/users/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: formFullName,
          username: formUsername,
          password: formPassword,
          phone: formPhone,
          student_code: isStudentRole ? formStudentCode || null : null,
          role: profile?.role === "ta" ? "student" : formRole,
          class_id: isStudentRole && formClassId ? formClassId : null,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setCreateMsg({ type: "error", text: data.error || "Không thể cấp tài khoản." });
      } else {
        setCreateMsg({ type: "success", text: data.message });
        setCreatedResult({
          fullName: data.user.full_name,
          username: data.user.username,
          password: data.user.password,
          role: data.user.role,
          className: data.user.class_name,
        });
        fetchUsers();
        fetchClasses(); // Cập nhật ngay sĩ số các lớp
      }
    } catch (err: any) {
      setCreateMsg({ type: "error", text: err.message || "Lỗi kết nối máy chủ." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyAccountInfo = () => {
    if (!createdResult) return;
    const classInfo = createdResult.className ? `\n- Lớp học: ${createdResult.className}` : "";
    const textToCopy = `[LỚP TOÁN THẦY TÀI] THÔNG TIN TÀI KHOẢN HỌC VIÊN\n- Họ và tên: ${createdResult.fullName}\n- Tên đăng nhập: ${createdResult.username}\n- Mật khẩu: ${createdResult.password}${classInfo}\n- Đăng nhập tại: ${window.location.origin}/login`;
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  // Khôi phục tab + class_id từ URL
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const tab = params.get("tab") as AdminTab | null;
    const classId = params.get("class_id");
    if (tab && ADMIN_TABS.includes(tab)) setActiveTab(tab);
    if (classId) {
      if (tab === "attendance" || !tab) {
        setAttendanceClassFilter(classId);
        setOpenAttendanceClassId(classId);
      }
      if (tab === "assignments") {
        setAssignmentForm((prev) => ({ ...prev, class_id: classId }));
      }
      if (tab === "exams") {
        setExamPrefillClassId(classId);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Lock scroll khi mở modal (inline + điểm danh)
  useEffect(() => {
    const locked =
      showCreateModal ||
      showClassModal ||
      showEnrollModal ||
      showAssignmentModal ||
      showSubmissionsModal ||
      showOpenAttendanceModal ||
      showAttendanceReportModal ||
      showQrModal;
    document.body.style.overflow = locked ? "hidden" : "unset";
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [
    showCreateModal,
    showClassModal,
    showEnrollModal,
    showAssignmentModal,
    showSubmissionsModal,
    showOpenAttendanceModal,
    showAttendanceReportModal,
    showQrModal,
  ]);

  // Bộ lọc danh sách bài tập
  const filteredAssignments = assignmentsList.filter((a) => {
    if (assignmentGradeFilter === null) return true;
    return a.grade === assignmentGradeFilter;
  });

  // Bộ lọc danh sách lớp
  const filteredClasses = classesList.filter((c) => {
    if (gradeFilter === null) return true;
    return c.grade === gradeFilter;
  });

  // Bộ lọc danh sách học sinh khả dụng trong modal enroll
  const filteredAvailableStudents = availableStudents.filter(
    (s) =>
      s.full_name.toLowerCase().includes(studentSearchTerm.toLowerCase()) ||
      s.username.toLowerCase().includes(studentSearchTerm.toLowerCase()) ||
      s.phone.includes(studentSearchTerm)
  );

  // Bộ lọc danh sách users
  const filteredUsers = usersList.filter(
    (u) =>
      u.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.username?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.student_code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.phone?.includes(searchTerm) ||
      u.role?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleDeleteUser = async (u: UserListItem) => {
    if (u.id === profile?.id) {
      alert("Không thể tự xóa tài khoản đang đăng nhập.");
      return;
    }
    if (profile?.role === "ta" && u.role !== "student") {
      alert("Trợ giảng chỉ được xóa tài khoản học sinh.");
      return;
    }
    const ok = confirm(
      `XÓA VĨNH VIỄN tài khoản «${u.full_name}» (@${u.username})?\n\n` +
        `Vai trò: ${u.role.toUpperCase()}\n` +
        `Thao tác này xóa khỏi Auth + Database (không hoàn tác).\n\n` +
        `Bấm OK để xóa.`
    );
    if (!ok) return;

    setDeletingUserId(u.id);
    try {
      const res = await fetch(`/api/admin/users/${u.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Xóa thất bại");
      setUsersList((prev) => prev.filter((x) => x.id !== u.id));
      alert(data.message || "Đã xóa tài khoản.");
    } catch (err: any) {
      alert(err.message || "Không xóa được tài khoản.");
    } finally {
      setDeletingUserId(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-paper flex items-center justify-center p-4">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-indigo border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="font-mono text-xs text-ink-muted whitespace-nowrap">
            Đang tải...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-paper flex flex-col justify-between p-4 sm:p-8">
      <div className="max-w-7xl mx-auto w-full">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border-subtle">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo size="sm" href="/" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-display font-extrabold text-lg sm:text-xl text-ink whitespace-nowrap">
                  Lớp Toán Thầy Tài
                </span>
                <StatusPill variant={profile?.role === "admin" ? "orange" : "lime"}>
                  {profile?.role === "admin" ? "Admin" : "Trợ giảng"}
                </StatusPill>
              </div>
              <span className="font-mono text-[10px] text-ink-muted block mt-0.5 whitespace-nowrap">
                {profile?.role === "admin" ? "Bảng quản trị" : "Bảng trợ giảng"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 self-end sm:self-auto">
            <div className="text-right hidden sm:block">
              <span className="font-mono text-xs font-bold text-ink block whitespace-nowrap">
                {profile?.full_name}
              </span>
              <span className="font-mono text-[10px] text-indigo font-bold block whitespace-nowrap">
                @{profile?.username}
              </span>
            </div>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-card-sm border border-border bg-veil hover:bg-royal hover:text-paper-white transition-colors font-mono text-xs font-bold text-ink whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>Đăng xuất</span>
            </button>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <div className="inline-flex flex-wrap p-1 rounded-pill bg-veil border border-border gap-0.5">
            <button
              onClick={() => selectTab("videos")}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-pill font-mono text-xs font-bold transition-all duration-150 whitespace-nowrap ${
                activeTab === "videos"
                  ? "bg-indigo text-paper-white border border-border shadow-sm"
                  : "text-ink hover:text-indigo"
              }`}
            >
              <Video className="w-4 h-4 shrink-0" />
              <span>Bài giảng ({videosCount})</span>
            </button>
            <button
              onClick={() => selectTab("classes")}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-pill font-mono text-xs font-bold transition-all duration-150 whitespace-nowrap ${
                activeTab === "classes"
                  ? "bg-indigo text-paper-white border border-border shadow-sm"
                  : "text-ink hover:text-indigo opacity-70"
              }`}
            >
              <BookOpen className="w-4 h-4 shrink-0" />
              <span>Lớp</span>
              <span className="px-1.5 py-0.5 rounded-full text-[9px] font-mono font-bold bg-veil text-ink-muted border border-border">
                Soon
              </span>
            </button>
            <button
              onClick={() => selectTab("assignments")}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-pill font-mono text-xs font-bold transition-all duration-150 whitespace-nowrap ${
                activeTab === "assignments"
                  ? "bg-indigo text-paper-white border border-border shadow-sm"
                  : "text-ink hover:text-indigo opacity-70"
              }`}
            >
              <FileText className="w-4 h-4 shrink-0" />
              <span>Bài tập</span>
              <span className="px-1.5 py-0.5 rounded-full text-[9px] font-mono font-bold bg-veil text-ink-muted border border-border">
                Soon
              </span>
            </button>
            <button
              onClick={() => selectTab("exams")}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-pill font-mono text-xs font-bold transition-all duration-150 whitespace-nowrap ${
                activeTab === "exams"
                  ? "bg-indigo text-paper-white border border-border shadow-sm"
                  : "text-ink hover:text-indigo opacity-70"
              }`}
            >
              <ClipboardList className="w-4 h-4 shrink-0" />
              <span>Kiểm tra</span>
              <span className="px-1.5 py-0.5 rounded-full text-[9px] font-mono font-bold bg-veil text-ink-muted border border-border">
                Soon
              </span>
            </button>
            <button
              onClick={() => selectTab("attendance")}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-pill font-mono text-xs font-bold transition-all duration-150 whitespace-nowrap ${
                activeTab === "attendance"
                  ? "bg-indigo text-paper-white border border-border shadow-sm"
                  : "text-ink hover:text-indigo opacity-70"
              }`}
            >
              <Radio className="w-4 h-4 shrink-0" />
              <span>Điểm danh</span>
              <span className="px-1.5 py-0.5 rounded-full text-[9px] font-mono font-bold bg-veil text-ink-muted border border-border">
                Soon
              </span>
            </button>
            <button
              onClick={() => selectTab("users")}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-pill font-mono text-xs font-bold transition-all duration-150 whitespace-nowrap ${
                activeTab === "users"
                  ? "bg-indigo text-paper-white border border-border shadow-sm"
                  : "text-ink hover:text-indigo opacity-70"
              }`}
            >
              <Users className="w-4 h-4 shrink-0" />
              <span>Tài khoản</span>
              <span className="px-1.5 py-0.5 rounded-full text-[9px] font-mono font-bold bg-veil text-ink-muted border border-border">
                Soon
              </span>
            </button>
            <button
              onClick={() => selectTab("leads")}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-pill font-mono text-xs font-bold transition-all duration-150 whitespace-nowrap ${
                activeTab === "leads"
                  ? "bg-indigo text-paper-white border border-border shadow-sm"
                  : "text-ink hover:text-indigo opacity-70"
              }`}
            >
              <PhoneCall className="w-4 h-4 shrink-0" />
              <span>Đăng ký tư vấn</span>
              <span className="px-1.5 py-0.5 rounded-full text-[9px] font-mono font-bold bg-veil text-ink-muted border border-border">
                Soon
              </span>
            </button>
          </div>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-card-sm border border-border-subtle bg-paper-white hover:bg-veil text-ink-secondary text-xs font-mono whitespace-nowrap"
          >
            <Home className="w-3.5 h-3.5 shrink-0" />
            <span>Trang chủ</span>
          </Link>
        </div>

        {!isAdminTabLive(activeTab) && (
          <div className="mt-8">
            <div className="relative overflow-hidden rounded-card-lg border border-border bg-paper-white p-10 sm:p-14 text-center">
              <div className="absolute -top-10 -right-10 w-48 h-48 rounded-full bg-halo/20 blur-2xl pointer-events-none" />
              <div className="relative z-10 space-y-3 max-w-md mx-auto">
                <MicroLabel dotColor="indigo">Coming soon</MicroLabel>
                <h2 className="font-display font-black text-2xl sm:text-3xl text-ink tracking-tight">
                  {activeTab === "classes"
                    ? "Lớp"
                    : activeTab === "assignments"
                      ? "Bài tập"
                      : activeTab === "exams"
                        ? "Kiểm tra"
                        : activeTab === "attendance"
                          ? "Điểm danh"
                          : activeTab === "users"
                            ? "Tài khoản"
                            : "Đăng ký tư vấn"}
                </h2>
                <p className="font-sans text-sm text-ink-secondary leading-relaxed">
                  Tab này tạm ẩn để tập trung vận hành <strong>Bài giảng</strong>.
                  Sẽ mở lại khi sẵn sàng.
                </p>
                <button
                  type="button"
                  onClick={() => selectTab("videos")}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-pill bg-indigo text-paper-white font-mono text-xs font-bold border border-border hover:bg-royal"
                >
                  <Video className="w-4 h-4" />
                  Về Bài giảng
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === "classes" && isAdminTabLive("classes") && (
          <div className="mt-8 space-y-6">
            <div className="p-6 sm:p-8 rounded-card-lg bg-paper-white border border-border relative overflow-hidden">
              <div className="absolute top-0 right-0 w-36 h-36 bg-indigo/10 rounded-full blur-2xl pointer-events-none" />

              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
                <div className="space-y-2">
                  <MicroLabel dotColor="orange">Lớp học</MicroLabel>
                  <h1 className="font-display font-black text-2xl sm:text-4xl text-ink tracking-tight">
                    Bàn điều khiển ca
                  </h1>
                  <p className="font-sans text-sm text-ink-secondary max-w-xl leading-relaxed">
                    Import danh sách HS (Excel mẫu) → xếp vào ca → mở điểm danh và tick có mặt ngay trên cột lớp.
                  </p>
                </div>

                <div className="shrink-0 flex flex-wrap items-center gap-3">
                  <div className="inline-flex p-1 bg-veil rounded-card-sm border border-border font-mono text-[10px] font-bold">
                    <button
                      type="button"
                      onClick={() => setClassViewMode("board")}
                      className={`px-3 py-1.5 rounded-card-sm transition-colors ${
                        classViewMode === "board"
                          ? "bg-ink text-paper-white"
                          : "text-ink hover:text-indigo"
                      }`}
                    >
                      Bảng ca
                    </button>
                    <button
                      type="button"
                      onClick={() => setClassViewMode("cards")}
                      className={`px-3 py-1.5 rounded-card-sm transition-colors ${
                        classViewMode === "cards"
                          ? "bg-ink text-paper-white"
                          : "text-ink hover:text-indigo"
                      }`}
                    >
                      Thẻ lớp
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setClassViewMode("board");
                      setShowRosterImport(true);
                    }}
                    className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white border border-emerald-700 font-sans font-semibold text-sm px-4 py-2.5 rounded-pill transition-all duration-150 shadow-editorial whitespace-nowrap"
                  >
                    <UploadCloud className="w-4 h-4" />
                    Import danh sách HS
                  </button>
                  {profile?.role === "admin" && (
                    <button
                      onClick={handleOpenCreateClassModal}
                      className="group inline-flex items-center gap-3 bg-indigo hover:bg-royal text-paper-white border border-border font-sans font-semibold text-sm pl-5 pr-2 py-2.5 rounded-pill transition-all duration-150 shadow-editorial whitespace-nowrap"
                    >
                      <span>Tạo lớp mới</span>
                      <span className="w-8 h-8 rounded-full bg-paper-white text-indigo flex items-center justify-center transition-transform duration-150 group-hover:rotate-90">
                        <Plus className="w-4 h-4 stroke-[3]" />
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {classViewMode === "cards" && (
              <div className="mt-6 pt-6 border-t border-border-subtle flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs text-ink-muted mr-2 flex items-center gap-1 whitespace-nowrap">
                  <Layers className="w-3.5 h-3.5" /> Khối:
                </span>
                {[
                  { label: "Tất cả", value: null },
                  { label: "Khối 10", value: 10 },
                  { label: "Khối 11", value: 11 },
                  { label: "Khối 12", value: 12 },
                ].map((item, idx) => (
                  <button
                    key={idx}
                    onClick={() => setGradeFilter(item.value)}
                    className={`px-3 py-1 rounded-pill font-mono text-xs font-bold transition-colors ${
                      gradeFilter === item.value
                        ? "bg-ink text-paper-white border border-border"
                        : "bg-veil text-ink border border-border-subtle hover:border-indigo"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              )}
            </div>

            {classViewMode === "board" && (
              <ClassCommandBoard
                key={boardRefreshKey}
                onNavigateOps={navigateOpsFromBoard}
                onOpenLegacyEnroll={(classId) => {
                  const c = classesList.find((x) => x.id === classId);
                  if (c) handleOpenEnrollModal(c);
                }}
                onEditClass={(classId) => {
                  const c = classesList.find((x) => x.id === classId);
                  if (c) handleOpenEditClassModal(c);
                }}
                canManageClasses={profile?.role === "admin"}
              />
            )}

            <RosterImportModal
              open={showRosterImport}
              onClose={() => setShowRosterImport(false)}
              onApplied={() => {
                setBoardRefreshKey((k) => k + 1);
                void fetchClasses();
              }}
            />

            {/* Bento Grid danh sách các lớp (chế độ Thẻ) */}
            {classViewMode === "cards" && (classesLoading ? (
              <div className="p-12 text-center bg-paper-white rounded-card-lg border border-border">
                <div className="w-8 h-8 border-2 border-indigo border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                <p className="font-mono text-xs text-ink-muted uppercase">Đang tải...</p>
              </div>
            ) : filteredClasses.length === 0 ? (
              <div className="p-12 text-center bg-paper-white rounded-card-lg border border-border">
                <BookOpen className="w-10 h-10 text-ink-muted mx-auto mb-3" />
                <h3 className="font-display font-bold text-lg text-ink">Chưa có lớp</h3>
                <p className="font-sans text-xs text-ink-secondary mt-1 max-w-sm mx-auto">
                  {profile?.role === "admin"
                    ? "Chưa tìm thấy lớp trong khối này. Bấm «Tạo lớp mới» để mở lớp."
                    : "Chưa có lớp trong khối này. Liên hệ Admin để tạo hoặc đổi bộ lọc khối."}
                </p>
                {profile?.role === "admin" && (
                  <button
                    type="button"
                    onClick={handleOpenCreateClassModal}
                    className="mt-4 px-4 py-2 rounded-pill bg-indigo text-paper-white font-mono text-xs font-bold border border-border hover:bg-royal"
                  >
                    Tạo lớp mới
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredClasses.map((c) => {
                  const capacity = 50;
                  const percent = Math.round((c.enrollment_count / capacity) * 100);

                  return (
                    <div
                      key={c.id}
                      className="p-6 rounded-card bg-paper-white border border-border flex flex-col justify-between hover:-translate-y-1 transition-transform duration-200"
                    >
                      <div>
                        {/* Header card: MicroLabel & Level Tag */}
                        <div className="flex items-center justify-between mb-3">
                          <MicroLabel dotColor={c.grade === 12 ? "orange" : "lime"}>
                            Khối {c.grade}
                          </MicroLabel>
                          <span
                            className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-bold uppercase border border-border ${
                              c.level === "khó"
                                ? "bg-indigo text-paper-white"
                                : c.level === "vừa"
                                ? "bg-halo/20 text-indigo"
                                : "bg-veil text-ink"
                            }`}
                          >
                            {c.level === "khó" ? "NÂNG CAO" : c.level === "vừa" ? "TIÊU CHUẨN" : "CĂN BẢN"}
                          </span>
                        </div>

                        {/* Tên lớp */}
                        <h3 className="font-display font-extrabold text-xl text-ink mb-4 leading-snug">
                          {c.name}
                        </h3>

                        {/* Chi tiết lịch & trợ giảng */}
                        <div className="space-y-2.5 mb-6 text-xs font-sans text-ink-secondary">
                          <div className="flex items-center gap-2">
                            <Calendar className="w-4 h-4 text-indigo shrink-0" />
                            <span className="font-medium text-ink">
                              {c.schedule_day || "Chưa có lịch"}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <Clock className="w-4 h-4 text-ink-muted shrink-0" />
                            <span>{c.schedule_time || "Chưa xếp khung giờ"}</span>
                          </div>

                          <div className="flex items-center gap-2">
                            <GraduationCap className="w-4 h-4 text-ink-muted shrink-0" />
                            <span>
                              TA:{" "}
                              <strong className="text-ink">
                                {c.ta_name || "Chưa phân công"}
                              </strong>
                            </span>
                          </div>
                        </div>

                        {/* Thanh đo Sĩ số StripedGauge */}
                        <div className="pt-4 border-t border-border-subtle mb-6">
                          <StripedGauge
                            label={`SĨ SỐ: ${c.enrollment_count} / ${capacity} EM`}
                            percentage={percent}
                            variant={percent >= 90 ? "orange" : "lime"}
                            subtext={
                              percent >= 100
                                ? "Đạt sĩ số đề xuất (~50 em)"
                                : `Còn nhận thêm ~${Math.max(0, capacity - c.enrollment_count)} học sinh`
                            }
                          />
                        </div>
                      </div>

                      {/* Footer Actions */}
                      <div className="flex items-center justify-between gap-2 pt-3 border-t border-border-subtle">
                        <button
                          onClick={() => handleOpenEnrollModal(c)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill bg-veil hover:bg-royal hover:text-paper-white border border-border text-ink font-mono text-xs font-bold transition-colors"
                        >
                          <Users className="w-3.5 h-3.5" />
                          <span>Xếp học sinh ({c.enrollment_count})</span>
                        </button>

                        <div className="flex items-center gap-1.5">
                          {profile?.role === "admin" && (
                            <>
                              <button
                                onClick={() => handleOpenEditClassModal(c)}
                                title="Chỉnh sửa thông tin lớp"
                                className="p-1.5 rounded-card-sm border border-border-subtle hover:border-indigo bg-veil hover:bg-paper-white text-ink transition-colors"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteClass(c)}
                                title="Xóa lớp học"
                                className="p-1.5 rounded-card-sm border border-border-subtle hover:border-red-600 bg-veil hover:bg-red-50 text-red-600 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 2: GIAO BÀI TẬP VỀ NHÀ & DEADLINE (BTVN)             */}
        {/* ======================================================== */}
        {activeTab === "assignments" && isAdminTabLive("assignments") && (
          <div className="mt-8 space-y-6">
            {/* Header Card của Phân hệ Giao Bài & Deadline */}
            <div className="p-6 sm:p-8 rounded-card-lg bg-paper-white border border-border relative overflow-hidden">
              <div className="absolute top-0 right-0 w-36 h-36 bg-indigo/10 rounded-full blur-2xl pointer-events-none" />

              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
                <div className="space-y-2">
                  <MicroLabel dotColor="orange">Bài tập</MicroLabel>
                  <h1 className="font-display font-black text-2xl sm:text-4xl text-ink tracking-tight">
                    Giao bài tập
                  </h1>
                  <p className="font-sans text-sm text-ink-secondary max-w-xl leading-relaxed">
                    Import đề Word/PDF bằng AI, hoặc Excel. Đặt hạn nộp và theo dõi bài.
                  </p>
                </div>

                <div className="shrink-0 flex flex-wrap items-center gap-3">
                  <button
                    onClick={handleOpenCreateAssignmentModal}
                    className="group inline-flex items-center gap-3 bg-indigo hover:bg-royal text-paper-white border border-border font-sans font-semibold text-sm pl-5 pr-2 py-2.5 rounded-pill transition-all duration-150 shadow-editorial whitespace-nowrap"
                  >
                    <span>Giao bài mới</span>
                    <span className="w-8 h-8 rounded-full bg-paper-white text-indigo flex items-center justify-center transition-transform duration-150 group-hover:rotate-90">
                      <Plus className="w-4 h-4 stroke-[3]" />
                    </span>
                  </button>
                </div>
              </div>

              <div className="mt-6 pt-6 border-t border-border-subtle flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs text-ink-muted mr-2 flex items-center gap-1 whitespace-nowrap">
                  <Layers className="w-3.5 h-3.5" /> Khối:
                </span>
                {[
                  { label: "Tất cả", value: null },
                  { label: "Khối 10", value: 10 },
                  { label: "Khối 11", value: 11 },
                  { label: "Khối 12", value: 12 },
                ].map((item, idx) => (
                  <button
                    key={idx}
                    onClick={() => setAssignmentGradeFilter(item.value)}
                    className={`px-3 py-1 rounded-pill font-mono text-xs font-bold transition-colors ${
                      assignmentGradeFilter === item.value
                        ? "bg-ink text-paper-white border border-border"
                        : "bg-veil text-ink border border-border-subtle hover:border-indigo"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Bento Grid danh sách các bài tập */}
            {assignmentsLoading ? (
              <div className="p-12 text-center bg-paper-white rounded-card-lg border border-border">
                <div className="w-8 h-8 border-2 border-indigo border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                <p className="font-mono text-xs text-ink-muted uppercase">Đang tải...</p>
              </div>
            ) : filteredAssignments.length === 0 ? (
              <div className="p-12 text-center bg-paper-white rounded-card-lg border border-border">
                <FileText className="w-10 h-10 text-ink-muted mx-auto mb-3" />
                <h3 className="font-display font-bold text-lg text-ink">Chưa có bài tập</h3>
                <p className="font-sans text-xs text-ink-secondary mt-1 max-w-sm mx-auto">
                  Hãy bấm &quot;+ Giao Bài Tập Mới&quot; để tạo đề bài và thiết lập phiếu trắc nghiệm cho học sinh.
                </p>
                <button
                  onClick={handleOpenCreateAssignmentModal}
                  className="mt-4 px-4 py-2 rounded-pill bg-indigo text-paper-white font-mono text-xs font-bold uppercase tracking-wider border border-border hover:bg-royal"
                >
                  Tạo Bài Tập Ngay
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5" data-clock={deadlineClock}>
                {filteredAssignments.map((a) => {
                  const countdown = getDeadlineCountdown(a.deadline);
                  const completionRate = a.total_students > 0
                    ? Math.round((a.submission_count / a.total_students) * 100)
                    : 0;

                  return (
                    <div
                      key={a.id}
                      className="p-6 rounded-card bg-paper-white border border-border flex flex-col justify-between hover:-translate-y-1 transition-transform duration-200"
                    >
                      <div>
                        {/* Header card: MicroLabel & Deadline countdown badge */}
                        <div className="flex items-center justify-between mb-3 gap-2">
                          <MicroLabel dotColor={a.grade === 12 ? "orange" : "lime"}>
                            Khối {a.grade}
                          </MicroLabel>
                          <span
                            className={`px-2.5 py-0.5 rounded-full font-mono text-[10px] font-bold border border-border whitespace-nowrap ${
                              countdown.isExpired
                                ? "bg-red-50 text-red-600 border-red-400"
                                : countdown.isUrgent
                                ? "bg-indigo text-paper-white"
                                : "bg-halo/20 text-indigo"
                            }`}
                          >
                            {countdown.displayText}
                          </span>
                        </div>

                        {/* Tên bài tập */}
                        <h3 className="font-display font-extrabold text-xl text-ink mb-1.5 leading-snug">
                          {a.title}
                        </h3>

                        {/* Lớp & Số lượng câu hỏi */}
                        <div className="space-y-2 mb-5 text-xs font-sans text-ink-secondary">
                          <div className="flex items-center gap-2">
                            <BookOpen className="w-4 h-4 text-indigo shrink-0" />
                            <span className="font-bold text-ink">{a.class_name}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <HelpCircle className="w-4 h-4 text-ink-muted shrink-0" />
                            <span>Quy mô: <strong>{a.total_questions} câu trắc nghiệm</strong></span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Clock className="w-4 h-4 text-ink-muted shrink-0" />
                            <span>
                              Hạn nộp:{" "}
                              <strong className="text-ink">
                                {new Date(a.deadline).toLocaleString("vi-VN", {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                  day: "2-digit",
                                  month: "2-digit",
                                  year: "numeric",
                                })}
                              </strong>
                            </span>
                          </div>
                          {a.question_file_url && (
                            <div className="flex items-center gap-2 pt-1">
                              <ExternalLink className="w-3.5 h-3.5 text-indigo shrink-0" />
                              <a
                                href={a.question_file_url}
                                target="_blank"
                                rel="noreferrer"
                                className="font-mono text-[11px] text-indigo underline font-semibold truncate max-w-[220px]"
                              >
                                Xem file đề đính kèm ↗
                              </a>
                            </div>
                          )}
                        </div>

                        {/* Tiến độ nộp bài */}
                        <div className="pt-3 border-t border-border-subtle mb-5">
                          <StripedGauge
                            label={`TIẾN ĐỘ NỘP: ${a.submission_count} / ${a.total_students} EM`}
                            percentage={completionRate}
                            variant={completionRate >= 80 ? "lime" : "orange"}
                            subtext={
                              completionRate >= 100
                                ? "Tất cả học sinh đã nộp đủ!"
                                : `Còn ${Math.max(0, a.total_students - a.submission_count)} học sinh chưa nộp bài`
                            }
                          />
                        </div>
                      </div>

                      {/* Footer Actions */}
                      <div className="flex items-center justify-between gap-2 pt-3 border-t border-border-subtle">
                        <button
                          onClick={() => handleOpenSubmissionsModal(a)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill bg-veil hover:bg-royal hover:text-paper-white border border-border text-ink font-mono text-xs font-bold transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Bảng điểm nộp ({a.submission_count})</span>
                        </button>

                        <button
                          onClick={() => handleDeleteAssignment(a)}
                          title="Xóa bài tập"
                          className="p-1.5 rounded-card-sm border border-border-subtle hover:border-red-600 bg-veil hover:bg-red-50 text-red-600 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB: KIỂM TRA TRÊN LỚP (TUẦN 6 — ADR-04)                */}
        {/* ======================================================== */}
        {activeTab === "exams" && isAdminTabLive("exams") && (
          <div className="mt-8">
            <ExamsTab
              classesList={classesList.map((c) => ({
                id: c.id,
                name: c.name,
                grade: c.grade,
                level: c.level,
              }))}
              assignmentsList={assignmentsList.map((a) => ({
                id: a.id,
                title: a.title,
                class_id: a.class_id,
                class_name: a.class_name,
                total_questions: a.total_questions,
                answer_key: a.answer_key || a.questions,
              }))}
              initialClassId={examPrefillClassId}
              autoOpenCreate={!!examPrefillClassId}
              onPrefillConsumed={() => setExamPrefillClassId(null)}
              onCountChange={setExamsCount}
            />
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB: VIDEO BÀI GIẢNG DÙNG CHUNG (TUẦN 7 — ADR-34)       */}
        {/* ======================================================== */}
        {activeTab === "videos" && isAdminTabLive("videos") && (
          <div className="mt-8">
            <VideosTab onCountChange={setVideosCount} />
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB: ĐIỂM DANH GPS ĐỘNG (TUẦN 3 - ADR-02, ADR-14)       */}
        {/* ======================================================== */}
        {activeTab === "attendance" && isAdminTabLive("attendance") && (
          <div className="mt-8 space-y-6">
            {/* Header Banner */}
            <div className="p-6 sm:p-8 rounded-card-lg bg-paper-white border border-border relative overflow-hidden">
              <div className="absolute top-0 right-0 w-36 h-36 bg-halo/15 rounded-full blur-2xl pointer-events-none" />

              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
                <div className="space-y-2">
                  <MicroLabel dotColor="lime">Điểm danh GPS động</MicroLabel>
                  <h1 className="font-display font-black text-2xl sm:text-4xl text-ink tracking-tight">
                    Điểm danh buổi học
                  </h1>
                  <p className="font-sans text-sm text-ink-secondary max-w-2xl leading-relaxed">
                    Thầy hoặc Trợ giảng mở phiên điểm danh trực tiếp tại lớp học. Hệ thống tự động lấy tọa độ GPS từ thiết bị mở phiên, tính khoảng cách Haversine với học sinh (bán kính hợp lệ: 200m, thời hạn: 30 phút).
                  </p>
                </div>

                <div className="shrink-0 flex flex-wrap items-center gap-3">
                  <button
                    onClick={handleOpenAttendanceModal}
                    className="group inline-flex items-center gap-3 bg-indigo hover:bg-royal text-paper-white border border-border font-sans font-semibold text-sm pl-5 pr-2 py-2.5 rounded-pill transition-all duration-150 shadow-editorial whitespace-nowrap"
                  >
                    <span>Mở điểm danh mới</span>
                    <span className="w-8 h-8 rounded-full bg-paper-white text-indigo flex items-center justify-center transition-transform duration-150 group-hover:rotate-90">
                      <Plus className="w-4 h-4 stroke-[3]" />
                    </span>
                  </button>
                </div>
              </div>

              {/* Quick Info Bar */}
              <div className="mt-6 pt-5 border-t border-border-subtle grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="p-3 bg-veil rounded-card-sm border border-border-subtle">
                  <span className="block font-mono text-[10px] text-ink-muted uppercase">Tổng phiên</span>
                  <strong className="font-mono text-xl text-ink font-black">{attendanceSessions.length}</strong>
                </div>
                <div className="p-3 bg-veil rounded-card-sm border border-halo/40">
                  <span className="block font-mono text-[10px] text-ink-muted uppercase">Đang mở (Active)</span>
                  <strong className="font-mono text-xl text-ink font-black">
                    {attendanceSessions.filter((s) => s.status === "active").length}
                  </strong>
                </div>
                <div className="p-3 bg-veil rounded-card-sm border border-border-subtle">
                  <span className="block font-mono text-[10px] text-ink-muted uppercase">Lượt có mặt</span>
                  <strong className="font-mono text-xl text-ink font-black">
                    {attendanceSessions.reduce((acc, s) => acc + (s.records_count?.present || 0), 0)}
                  </strong>
                </div>
                <div className="p-3 bg-veil rounded-card-sm border border-border-subtle">
                  <span className="block font-mono text-[10px] text-ink-muted uppercase">Quy chuẩn GPS</span>
                  <strong className="font-mono text-xs text-ink font-bold">200m / 30 phút</strong>
                </div>
              </div>
            </div>

            {/* Bộ lọc theo lớp */}
            <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-card bg-paper-white border border-border">
              <div className="flex items-center gap-2">
                <Radio className="w-4 h-4 text-indigo" />
                <span className="font-mono text-xs font-bold text-ink uppercase tracking-wider">
                  Lọc theo lớp học:
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => {
                    setAttendanceClassFilter("all");
                    fetchAttendanceSessions("all");
                  }}
                  className={`px-3 py-1 rounded-pill font-mono text-xs font-bold transition-colors ${
                    attendanceClassFilter === "all"
                      ? "bg-ink text-paper-white border border-border"
                      : "bg-veil text-ink border border-border-subtle hover:border-indigo"
                  }`}
                >
                  Tất cả các lớp
                </button>
                {classesList.map((cls) => (
                  <button
                    key={cls.id}
                    onClick={() => {
                      setAttendanceClassFilter(cls.id);
                      fetchAttendanceSessions(cls.id);
                    }}
                    className={`px-3 py-1 rounded-pill font-mono text-xs font-bold transition-colors ${
                      attendanceClassFilter === cls.id
                        ? "bg-ink text-paper-white border border-border"
                        : "bg-veil text-ink border border-border-subtle hover:border-indigo"
                    }`}
                  >
                    {cls.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Danh sách phiên điểm danh */}
            {attendanceLoading ? (
              <div className="p-12 text-center bg-paper-white rounded-card-lg border border-border">
                <div className="w-8 h-8 border-2 border-indigo border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                <p className="font-mono text-xs text-ink-muted uppercase">Đang tải danh sách phiên...</p>
              </div>
            ) : attendanceSessions.length === 0 ? (
              <div className="p-12 text-center bg-paper-white rounded-card-lg border border-border">
                <Compass className="w-10 h-10 text-ink-muted mx-auto mb-3" />
                <h3 className="font-display font-bold text-lg text-ink">Chưa có phiên điểm danh nào</h3>
                <p className="font-sans text-xs text-ink-secondary mt-1 max-w-sm mx-auto">
                  Hãy bấm &quot;Mở điểm danh mới&quot; khi bắt đầu buổi học để ghi nhận học sinh đến lớp.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5" data-clock={attendanceClock}>
                {attendanceSessions.map((session) => {
                  const remaining = getSessionRemainingTime(session.expires_at);
                  const isActive = session.status === "active" && !remaining.isExpired;
                  const totalEnrolled = session.total_enrolled || 0;
                  const presentCount = session.records_count?.present || 0;
                  const presentPercent = totalEnrolled > 0 ? Math.round((presentCount / totalEnrolled) * 100) : 0;

                  return (
                    <div
                      key={session.id}
                      className={`p-6 rounded-card bg-paper-white border flex flex-col justify-between transition-transform duration-200 hover:-translate-y-1 ${
                        isActive ? "border-border shadow-editorial ring-2 ring-halo/40" : "border-border"
                      }`}
                    >
                      <div>
                        {/* Header session */}
                        <div className="flex items-center justify-between mb-3">
                          <MicroLabel dotColor={isActive ? "lime" : "orange"}>
                            {session.class_name || "Lớp học"}
                          </MicroLabel>
                          {isActive ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-pill bg-halo/20 text-indigo border border-border font-mono text-[11px] font-bold">
                              <span className="w-2 h-2 rounded-full bg-green-600 animate-ping shrink-0" />
                              ĐANG MỞ ({remaining?.display})
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-pill bg-veil text-ink-muted border border-border-subtle font-mono text-[10px] font-bold uppercase">
                              Đã kết thúc
                            </span>
                          )}
                        </div>

                        {/* Title & Info */}
                        <h3 className="font-display font-extrabold text-xl text-ink mb-3 leading-snug">
                          {session.class_name}
                        </h3>

                        <div className="space-y-2 mb-4 text-xs font-sans text-ink-secondary">
                          <div className="flex items-center gap-2">
                            <Clock className="w-4 h-4 text-ink-muted shrink-0" />
                            <span>
                              Mở lúc:{" "}
                              <strong className="text-ink">
                                {new Date(session.opened_at).toLocaleString("vi-VN", {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                  day: "2-digit",
                                  month: "2-digit",
                                  year: "numeric",
                                })}
                              </strong>
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <GraduationCap className="w-4 h-4 text-ink-muted shrink-0" />
                            <span>
                              Người mở:{" "}
                              <strong className="text-ink">{session.opened_by_name || "Thầy / Trợ giảng"}</strong>
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <Navigation className="w-4 h-4 text-indigo shrink-0" />
                            <span>
                              Bán kính: <strong className="text-ink">{session.radius_m}m</strong> · GPS động
                            </span>
                          </div>
                        </div>

                        {/* Mã PIN khẩn cấp (Gợi ý 6) */}
                        <div className="mb-4 p-2.5 rounded-card-sm bg-indigo/10 border border-indigo/40 flex items-center justify-between">
                          <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-ink">
                            <KeyRound className="w-3.5 h-3.5 text-indigo" />
                            <span>MÃ PIN 4 SỐ:</span>
                          </div>
                          <span className="font-mono text-sm font-black tracking-widest text-ink bg-paper-white px-2.5 py-0.5 rounded border border-border shadow-xs">
                            {resolveSessionPin(session.id, session.pin_code)}
                          </span>
                        </div>

                        {/* Tiến độ sĩ số */}
                        <div className="pt-3 border-t border-border-subtle mb-4">
                          <StripedGauge
                            label={`CÓ MẶT: ${presentCount} / ${totalEnrolled} HỌC SINH`}
                            percentage={presentPercent}
                            variant={presentPercent >= 75 ? "lime" : "orange"}
                            subtext={
                              session.records_count?.out_of_range && session.records_count.out_of_range > 0
                                ? `(${session.records_count.out_of_range} em ngoài bán kính 200m)`
                                : undefined
                            }
                          />
                        </div>
                      </div>

                      {/* Footer Actions */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border-subtle">
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleViewAttendanceReport(session.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-pill bg-veil hover:bg-royal hover:text-paper-white border border-border text-ink font-mono text-xs font-bold transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Báo cáo ({presentCount}/{totalEnrolled})</span>
                          </button>

                          {isActive && (
                            <button
                              onClick={() => handleOpenClassroomQr(session)}
                              title="Chiếu mã QR động cho học sinh quét tại lớp"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-pill bg-indigo text-white hover:bg-royal border border-indigo font-mono text-xs font-bold transition-colors shadow-xs"
                            >
                              <QrCode className="w-3.5 h-3.5" />
                              <span>Chiếu QR</span>
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          {isActive && (
                            <button
                              onClick={() => handleCloseAttendanceSession(session.id)}
                              title="Kết thúc sớm phiên điểm danh"
                              className="px-2.5 py-1.5 rounded-card-sm border border-amber-500 bg-amber-50 hover:bg-amber-500 hover:text-white text-amber-800 font-mono text-xs font-bold transition-colors"
                            >
                              Đóng sớm
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteAttendanceSession(session)}
                            title="Xóa vĩnh viễn phiên + bản ghi điểm danh trong database"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-card-sm border border-red-500 bg-red-50 hover:bg-red-600 hover:text-white text-red-600 font-mono text-xs font-bold transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Xóa
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 3: CẤP TÀI KHOẢN NỘI BỘ (USERS - PHIÊN 2)            */}
        {/* ======================================================== */}
        {activeTab === "users" && isAdminTabLive("users") && (
          <div className="mt-8 space-y-6">
            {/* Dashboard Banner */}
            <div className="p-6 sm:p-8 rounded-card-lg bg-paper-white border border-border relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-indigo/10 rounded-full blur-2xl pointer-events-none" />

              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
                <div className="space-y-2">
                  <MicroLabel dotColor="orange">Tài khoản</MicroLabel>
                  <h1 className="font-display font-black text-2xl sm:text-4xl text-ink tracking-tight">
                    Quản lý tài khoản
                  </h1>
                  <p className="font-sans text-sm text-ink-secondary max-w-xl leading-relaxed">
                    {profile?.role === "admin"
                      ? "Cấp tài khoản nội bộ cho học sinh, trợ giảng và admin."
                      : "Cấp tài khoản học sinh và xếp vào lớp khi cần."}
                  </p>
                </div>

                <div className="shrink-0 flex flex-wrap items-center gap-3">
                  <button
                    onClick={handleOpenUserModal}
                    className="group inline-flex items-center gap-3 bg-indigo hover:bg-royal text-paper-white border border-border font-sans font-semibold text-sm pl-5 pr-2 py-2.5 rounded-pill transition-all duration-150 shadow-editorial whitespace-nowrap"
                  >
                    <span>
                      {profile?.role === "admin"
                        ? "Cấp tài khoản"
                        : "Cấp tài khoản học sinh"}
                    </span>
                    <span className="w-8 h-8 rounded-full bg-paper-white text-indigo flex items-center justify-center transition-transform duration-150 group-hover:rotate-90">
                      <UserPlus className="w-4 h-4" />
                    </span>
                  </button>
                </div>
              </div>
            </div>

            <div className="p-6 rounded-card bg-paper-white border border-border">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div>
                  <h3 className="font-display font-extrabold text-xl text-ink">
                    Danh sách ({filteredUsers.length})
                  </h3>
                  <p className="font-mono text-xs text-ink-muted mt-0.5 whitespace-nowrap">
                    {profile?.role === "admin"
                      ? "Admin · Trợ giảng · Học sinh"
                      : "Học sinh"}
                  </p>
                </div>

                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Tìm tên, mã HS, username, SĐT..."
                    className="w-full pl-9 pr-3 py-2 text-xs font-mono rounded-card-sm border border-border-subtle bg-veil focus:bg-paper-white focus:border-indigo focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border text-[11px] font-mono font-bold uppercase tracking-wider text-ink-muted bg-veil/50">
                      <th className="py-3 px-4">Họ và Tên</th>
                      <th className="py-3 px-4">Mã HS</th>
                      <th className="py-3 px-4">Tên Đăng Nhập</th>
                      <th className="py-3 px-4">Vai Trò</th>
                      <th className="py-3 px-4">Số Điện Thoại</th>
                      <th className="py-3 px-4">Ngày Cấp</th>
                      <th className="py-3 px-4 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle font-sans text-xs">
                    {filteredUsers.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-ink-muted font-mono">
                          Không tìm thấy tài khoản nào phù hợp.
                        </td>
                      </tr>
                    ) : (
                      filteredUsers.map((u) => {
                        const isSelf = u.id === profile?.id;
                        const taBlocked = profile?.role === "ta" && u.role !== "student";
                        const canDelete = !isSelf && !taBlocked;
                        return (
                        <tr key={u.id} className="hover:bg-veil/60 transition-colors">
                          <td className="py-3.5 px-4 font-bold text-ink">
                            <div className="flex items-center gap-2">
                              <span className="w-7 h-7 rounded-full bg-veil border border-border flex items-center justify-center font-mono font-bold text-[11px] text-indigo shrink-0">
                                {u.full_name?.charAt(0) || "U"}
                              </span>
                              <span>{u.full_name}</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-mono font-bold text-indigo">
                            {u.student_code || "—"}
                          </td>
                          <td className="py-3.5 px-4 font-mono font-bold text-indigo">
                            @{u.username}
                          </td>
                          <td className="py-3.5 px-4">
                            <StatusPill
                              variant={
                                u.role === "admin"
                                  ? "orange"
                                  : u.role === "ta"
                                  ? "lime"
                                  : "dark"
                              }
                            >
                              {u.role === "admin"
                                ? "Admin"
                                : u.role === "ta"
                                ? "Trợ giảng"
                                : "Học sinh"}
                            </StatusPill>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-ink-secondary">
                            {u.phone || "—"}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[11px] text-ink-muted">
                            {new Date(u.created_at).toLocaleDateString("vi-VN")}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            {canDelete ? (
                              <button
                                type="button"
                                disabled={deletingUserId === u.id}
                                onClick={() => handleDeleteUser(u)}
                                title="Xóa vĩnh viễn khỏi Auth + Database"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-card-sm border border-red-300 text-red-700 hover:bg-red-50 font-mono text-[10px] font-bold disabled:opacity-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                {deletingUserId === u.id ? "Đang xóa..." : "Xóa"}
                              </button>
                            ) : (
                              <span className="font-mono text-[10px] text-ink-muted">
                                {isSelf ? "Bạn" : "—"}
                              </span>
                            )}
                          </td>
                        </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === "leads" && isAdminTabLive("leads") && (
          <div className="mt-8 space-y-6">
            {leadsMsg && (
              <div
                className={`flex items-start gap-2 p-3 rounded-card-sm border text-sm ${
                  leadsMsg.type === "success"
                    ? "bg-halo/15 border-border text-ink"
                    : "bg-red-50 border-red-300 text-red-800"
                }`}
              >
                {leadsMsg.type === "success" ? (
                  <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span className="flex-1 font-sans">{leadsMsg.text}</span>
                <button
                  type="button"
                  className="text-ink-muted"
                  onClick={() => setLeadsMsg(null)}
                  aria-label="Đóng"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
            <div className="p-6 sm:p-8 rounded-card-lg bg-paper-white border border-border relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-halo/20 rounded-full blur-2xl pointer-events-none" />
              <div className="relative z-10 space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <MicroLabel dotColor="lime">Tuyển sinh & Tư vấn</MicroLabel>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-halo/20 text-indigo border border-border">
                    Tự động dọn sạch sau 7 ngày
                  </span>
                </div>
                <h1 className="font-display font-black text-2xl sm:text-4xl text-ink tracking-tight">
                  Đăng ký tư vấn tuyển sinh
                </h1>
                <p className="font-sans text-sm text-ink-secondary max-w-2xl leading-relaxed">
                  Tiếp nhận học sinh và phụ huynh đăng ký từ trang chủ. Thầy và Trợ giảng liên hệ xếp lịch kiểm tra đầu vào miễn phí. Hệ thống tự động xóa dữ liệu sau 7 ngày.
                </p>
              </div>
              <div className="mt-6 pt-6 border-t border-border-subtle flex flex-wrap items-center gap-2">
                {(
                  [
                    { label: `Tất cả (${leadsList.length})`, value: "all" as const },
                    {
                      label: `Mới cần gọi (${leadsList.filter((l) => l.status === "new").length})`,
                      value: "new" as const,
                    },
                    {
                      label: `Đã liên hệ (${leadsList.filter((l) => l.status === "contacted").length})`,
                      value: "contacted" as const,
                    },
                    {
                      label: `Đã xếp lớp (${leadsList.filter((l) => l.status === "enrolled").length})`,
                      value: "enrolled" as const,
                    },
                    {
                      label: `Đã đóng (${leadsList.filter((l) => l.status === "closed").length})`,
                      value: "closed" as const,
                    },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setLeadStatusFilter(item.value)}
                    className={`px-3 py-1.5 rounded-pill border text-xs font-mono font-bold whitespace-nowrap transition-colors ${
                      leadStatusFilter === item.value
                        ? "bg-indigo text-paper-white border-border shadow-sm"
                        : "bg-veil text-ink border-border hover:bg-paper-white"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={fetchLeads}
                  className="ml-auto px-3.5 py-1.5 rounded-pill border border-border bg-veil text-xs font-mono font-bold text-ink whitespace-nowrap hover:bg-veil transition-colors"
                >
                  ↻ Tải lại
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-6 rounded-card bg-paper-white border border-border overflow-x-auto shadow-sm">
              {leadsLoading ? (
                <p className="font-mono text-xs text-ink-muted py-8 text-center">Đang tải danh sách đăng ký...</p>
              ) : (
                <table className="w-full min-w-[760px] text-left">
                  <thead>
                    <tr className="border-b border-border text-[11px] font-mono font-bold text-ink-muted bg-veil/60">
                      <th className="py-3 px-3 whitespace-nowrap">Thời gian gửi</th>
                      <th className="py-3 px-3 whitespace-nowrap">Học sinh</th>
                      <th className="py-3 px-3 whitespace-nowrap">Số điện thoại (Zalo)</th>
                      <th className="py-3 px-3 whitespace-nowrap text-center">Khối</th>
                      <th className="py-3 px-3">Ghi chú của học sinh</th>
                      <th className="py-3 px-3 whitespace-nowrap text-center">Đã liên hệ?</th>
                      <th className="py-3 px-3 whitespace-nowrap">Trạng thái xử lý</th>
                      <th className="py-3 px-3 whitespace-nowrap">Ghi chú nội bộ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {leadsList
                      .filter(
                        (l) =>
                          leadStatusFilter === "all" || l.status === leadStatusFilter
                      )
                      .map((lead) => (
                        <tr
                          key={lead.id}
                          className="border-b border-border-subtle align-middle hover:bg-veil/40 transition-colors"
                        >
                          <td className="py-3 px-3 font-mono text-[11px] text-ink-muted whitespace-nowrap">
                            {new Date(lead.created_at).toLocaleString("vi-VN", {
                              hour: "2-digit",
                              minute: "2-digit",
                              day: "2-digit",
                              month: "2-digit",
                              year: "numeric",
                            })}
                          </td>
                          <td className="py-3 px-3 font-sans text-sm font-bold text-ink whitespace-nowrap">
                            {lead.student_name}
                          </td>
                          <td className="py-3 px-3">
                            <a
                              href={`https://zalo.me/${lead.phone.replace(/\D/g, "")}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-mono text-sm font-bold text-indigo hover:underline whitespace-nowrap"
                              title="Bấm để mở Zalo nhắn tin / gọi tư vấn ngay"
                            >
                              <span>{lead.phone}</span>
                              <span className="text-[10px] px-1 py-0.5 rounded bg-indigo/10 font-sans font-semibold">Zalo ↗</span>
                            </a>
                          </td>
                          <td className="py-3 px-3 font-mono text-xs font-bold whitespace-nowrap text-center">
                            <span className="px-2 py-0.5 rounded bg-veil border border-border-subtle">
                              Lớp {lead.grade}
                            </span>
                          </td>
                          <td className="py-3 px-3 font-sans text-xs text-ink-secondary max-w-[220px]">
                            {lead.note || <span className="text-ink-muted italic">Không có ghi chú</span>}
                          </td>
                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            {lead.status === "contacted" || lead.status === "enrolled" ? (
                              <button
                                type="button"
                                disabled={leadUpdatingId === lead.id}
                                onClick={() => handleUpdateLead(lead.id, { status: "new" })}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill bg-indigo text-white border border-indigo font-mono text-[11px] font-bold shadow-sm hover:opacity-85 transition-all cursor-pointer"
                                title="Bấm để hoàn tác về trạng thái Chưa liên hệ (Mới)"
                              >
                                <CheckCircle className="w-3.5 h-3.5 text-green-800" />
                                <span>Đã liên hệ</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={leadUpdatingId === lead.id}
                                onClick={() => handleUpdateLead(lead.id, { status: "contacted" })}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill bg-veil hover:bg-veil hover:border-indigo text-ink border border-border-subtle font-mono text-[11px] font-bold transition-all group cursor-pointer"
                                title="Bấm 1-click để tick xanh đã liên hệ học sinh"
                              >
                                <CheckCircle className="w-3.5 h-3.5 text-ink-muted group-hover:text-green-800 transition-colors" />
                                <span>Tick đã gọi</span>
                              </button>
                            )}
                          </td>
                          <td className="py-3 px-3">
                            <select
                              value={lead.status}
                              disabled={leadUpdatingId === lead.id}
                              onChange={(e) =>
                                handleUpdateLead(lead.id, {
                                  status: e.target.value as LeadStatus,
                                })
                              }
                              className={`px-2 py-1.5 rounded-card-sm border text-xs font-mono font-bold transition-colors ${
                                lead.status === "contacted"
                                  ? "bg-halo/20 border-green-700 text-ink"
                                  : lead.status === "enrolled"
                                  ? "bg-blue-50 border-blue-600 text-blue-900"
                                  : lead.status === "closed"
                                  ? "bg-gray-100 border-gray-400 text-ink-muted"
                                  : "bg-veil border-border text-ink"
                              }`}
                            >
                              {(Object.keys(LEAD_STATUS_LABEL) as LeadStatus[]).map(
                                (s) => (
                                  <option key={s} value={s}>
                                    {LEAD_STATUS_LABEL[s]}
                                  </option>
                                )
                              )}
                            </select>
                            {lead.handled_by_name && (
                              <span className="block mt-1 font-mono text-[10px] text-ink-muted whitespace-nowrap">
                                Bởi: {lead.handled_by_name}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3">
                            <input
                              type="text"
                              defaultValue={lead.staff_note || ""}
                              placeholder="Ghi chú nội bộ (lịch test...)"
                              disabled={leadUpdatingId === lead.id}
                              onBlur={(e) => {
                                const next = e.target.value.trim();
                                if (next !== (lead.staff_note || "")) {
                                  handleUpdateLead(lead.id, { staff_note: next });
                                }
                              }}
                              className="w-full min-w-[150px] px-2.5 py-1.5 rounded-card-sm border border-border-subtle bg-veil focus:bg-paper-white focus:border-indigo text-xs font-sans text-ink transition-colors"
                            />
                          </td>
                        </tr>
                      ))}
                    {leadsList.filter(
                      (l) =>
                        leadStatusFilter === "all" || l.status === leadStatusFilter
                    ).length === 0 && (
                      <tr>
                        <td
                          colSpan={8}
                          className="py-10 text-center font-mono text-xs text-ink-muted"
                        >
                          Chưa có đăng ký nào trong mục này
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ======================================================== */}
      {/* MODAL 1: TẠO / SỬA LỚP HỌC                               */}
      {/* ======================================================== */}
      {showClassModal && (
        <div
          className="fixed inset-0 z-50 bg-ink/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
          onClick={() => setShowClassModal(false)}
        >
          <div
            className="w-full max-w-lg bg-paper-white border border-border rounded-card-lg shadow-editorial flex flex-col max-h-[90vh] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="shrink-0 flex items-center justify-between p-5 sm:p-6 border-b border-border-subtle bg-veil/80">
              <div>
                <MicroLabel dotColor="orange">
                  {editingClass ? "Sửa lớp" : "Tạo lớp"}
                </MicroLabel>
                <h3 className="font-display font-extrabold text-xl text-ink mt-1">
                  {editingClass ? editingClass.name : "Lớp học mới"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowClassModal(false)}
                className="w-9 h-9 rounded-full border border-border bg-paper-white hover:bg-royal hover:text-paper-white flex items-center justify-center transition-colors font-bold text-lg"
              >
                ✕
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div className="overflow-y-auto p-5 sm:p-6 space-y-4 pb-8">
              {classMsg && (
                <div
                  className={`p-3.5 rounded-card-sm border flex items-center gap-2 text-xs font-mono ${
                    classMsg.type === "success"
                      ? "bg-halo/15 border-halo/40 text-ink"
                      : "bg-red-50 border-red-500 text-red-700"
                  }`}
                >
                  {classMsg.type === "success" ? (
                    <CheckCircle className="w-4 h-4 shrink-0 text-indigo" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{classMsg.text}</span>
                </div>
              )}

              <form onSubmit={handleSubmitClass} className="space-y-4">
                <div>
                  <label className="block font-mono text-xs font-bold uppercase tracking-wider text-ink mb-1.5">
                    Tên lớp học *
                  </label>
                  <input
                    type="text"
                    required
                    value={classForm.name}
                    onChange={(e) => setClassForm({ ...classForm, name: e.target.value })}
                    placeholder="vd: Toán 12 - Luyện Đề THPT Quốc Gia"
                    className="w-full px-3.5 py-2.5 rounded-card-sm border border-border bg-veil focus:bg-paper-white font-sans text-sm font-semibold text-ink focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-mono text-xs font-bold uppercase tracking-wider text-ink mb-1.5">
                      Khối lớp *
                    </label>
                    <select
                      value={classForm.grade}
                      onChange={(e) => setClassForm({ ...classForm, grade: Number(e.target.value) })}
                      className="w-full px-3.5 py-2.5 rounded-card-sm border border-border bg-veil focus:bg-paper-white font-mono text-xs font-bold text-ink focus:outline-none"
                    >
                      <option value={10}>Khối 10</option>
                      <option value={11}>Khối 11</option>
                      <option value={12}>Khối 12</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-mono text-xs font-bold uppercase tracking-wider text-ink mb-1.5">
                      Trình độ *
                    </label>
                    <select
                      value={classForm.level}
                      onChange={(e) => setClassForm({ ...classForm, level: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-card-sm border border-border bg-veil focus:bg-paper-white font-mono text-xs font-bold text-ink focus:outline-none"
                    >
                      <option value="dễ">Dễ (Căn bản)</option>
                      <option value="vừa">Vừa (Tiêu chuẩn)</option>
                      <option value="khó">Khó (Nâng cao)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-mono text-xs font-bold uppercase tracking-wider text-ink mb-1.5">
                      Thứ học trong tuần
                    </label>
                    <input
                      type="text"
                      value={classForm.schedule_day}
                      onChange={(e) => setClassForm({ ...classForm, schedule_day: e.target.value })}
                      placeholder="vd: Thứ 3, Thứ 7"
                      className="w-full px-3.5 py-2.5 rounded-card-sm border border-border bg-veil focus:bg-paper-white font-sans text-xs text-ink focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block font-mono text-xs font-bold uppercase tracking-wider text-ink mb-1.5">
                      Khung giờ học
                    </label>
                    <input
                      type="text"
                      value={classForm.schedule_time}
                      onChange={(e) => setClassForm({ ...classForm, schedule_time: e.target.value })}
                      placeholder="vd: 19:00 - 21:00"
                      className="w-full px-3.5 py-2.5 rounded-card-sm border border-border bg-veil focus:bg-paper-white font-mono text-xs text-ink focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-mono text-xs font-bold uppercase tracking-wider text-ink mb-1.5">
                    Phân công Trợ giảng phụ trách
                  </label>
                  <select
                    value={classForm.ta_id}
                    onChange={(e) => setClassForm({ ...classForm, ta_id: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-card-sm border border-border bg-veil focus:bg-paper-white font-sans text-xs font-bold text-ink focus:outline-none"
                  >
                    <option value="">-- Chưa phân công trợ giảng --</option>
                    {availableTas.map((ta) => (
                      <option key={ta.id} value={ta.id}>
                        {ta.full_name} ({ta.role === "admin" ? "Admin" : "Trợ giảng"})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pt-4 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowClassModal(false)}
                    className="px-4 py-2.5 rounded-card-sm border border-border-subtle bg-veil font-mono text-xs font-bold uppercase tracking-wider text-ink hover:bg-paper-white transition-colors"
                  >
                    Hủy bỏ
                  </button>
                  <button
                    type="submit"
                    disabled={classSubmitting}
                    className="px-6 py-2.5 rounded-card-sm border border-border bg-indigo text-paper-white font-mono text-xs font-bold uppercase tracking-wider hover:bg-royal transition-colors disabled:opacity-50"
                  >
                    {classSubmitting ? "Đang lưu..." : editingClass ? "Cập Nhật Lớp" : "Tạo Lớp Ngay"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 2: XẾP HỌC SINH VÀO LỚP (ENROLLMENT MANAGER)        */}
      {/* ======================================================== */}
      {showEnrollModal && currentClassForEnroll && (
        <div
          className="fixed inset-0 z-50 bg-ink/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
          onClick={() => setShowEnrollModal(false)}
        >
          <div
            className="w-full max-w-4xl bg-paper-white border border-border rounded-card-lg shadow-editorial flex flex-col max-h-[92vh] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Modal */}
            <div className="shrink-0 flex items-center justify-between p-5 border-b border-border-subtle bg-veil/80">
              <div>
                <div className="flex items-center gap-2">
                  <MicroLabel dotColor="orange">Xếp lớp</MicroLabel>
                </div>
                <h3 className="font-display font-extrabold text-xl text-ink mt-0.5">
                  {currentClassForEnroll.name}
                </h3>
                <span className="font-mono text-xs text-indigo font-bold block mt-0.5 whitespace-nowrap">
                  Sĩ số: {enrolledStudents.length} học sinh
                </span>
              </div>

              <button
                type="button"
                onClick={() => setShowEnrollModal(false)}
                className="w-9 h-9 rounded-full border border-border bg-paper-white hover:bg-royal hover:text-paper-white flex items-center justify-center transition-colors font-bold text-lg"
              >
                ✕
              </button>
            </div>

            {/* Thông báo thao tác */}
            {enrollMsg && (
              <div
                className={`p-3 mx-5 mt-4 rounded-card-sm border flex items-center gap-2 text-xs font-mono ${
                  enrollMsg.type === "success"
                    ? "bg-halo/15 border-halo/40 text-ink"
                    : "bg-red-50 border-red-500 text-red-700"
                }`}
              >
                {enrollMsg.type === "success" ? (
                  <CheckCircle className="w-4 h-4 shrink-0 text-indigo" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{enrollMsg.text}</span>
              </div>
            )}

            {/* Body 2 Cột: Đã ghi danh & Chưa ghi danh */}
            <div className="overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-2 gap-5 pb-8">
              {/* CỘT 1: Học sinh ĐÃ GHI DANH */}
              <div className="p-4 rounded-card bg-veil border border-border flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between pb-3 border-b border-border-subtle mb-3">
                    <span className="font-display font-extrabold text-base text-ink flex items-center gap-2">
                      <UserCheck className="w-4 h-4 text-indigo" />
                      <span>Đang Theo Học ({enrolledStudents.length} em)</span>
                    </span>
                  </div>

                  {enrollLoading ? (
                    <div className="py-8 text-center text-xs font-mono text-ink-muted">
                      Đang tải danh sách...
                    </div>
                  ) : enrolledStudents.length === 0 ? (
                    <div className="py-8 text-center text-xs font-mono text-ink-muted">
                      Chưa có học sinh nào trong lớp này.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-[350px] overflow-y-auto pr-1">
                      {enrolledStudents.map((st) => (
                        <div
                          key={st.student_id}
                          className="p-2.5 rounded-card-sm bg-paper-white border border-border-subtle flex items-center justify-between hover:border-indigo transition-colors"
                        >
                          <div>
                            <span className="font-sans font-bold text-xs text-ink block">
                              {st.full_name}
                            </span>
                            <span className="font-mono text-[10px] text-indigo font-semibold">
                              @{st.username}
                            </span>
                            {st.phone && (
                              <span className="font-mono text-[10px] text-ink-muted ml-2">
                                · SĐT: {st.phone}
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            disabled={enrollActionLoading}
                            onClick={() => handleRemoveStudentFromClass(st.student_id, st.full_name)}
                            title="Gỡ khỏi lớp"
                            className="p-1 rounded text-ink-muted hover:text-red-600 hover:bg-red-50 border border-transparent hover:border-red-400 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* CỘT 2: Thêm học sinh MỚI vào lớp */}
              <div className="p-4 rounded-card bg-paper-white border border-border flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between pb-3 border-b border-border-subtle mb-3">
                    <span className="font-display font-extrabold text-base text-ink flex items-center gap-2">
                      <UserPlus className="w-4 h-4 text-halo" />
                      <span>Học Sinh Khả Dụng ({filteredAvailableStudents.length} em)</span>
                    </span>
                  </div>

                  {/* Tìm kiếm học sinh */}
                  <div className="relative mb-3">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
                    <input
                      type="text"
                      value={studentSearchTerm}
                      onChange={(e) => setStudentSearchTerm(e.target.value)}
                      placeholder="Tìm theo tên hoặc @username..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs font-mono rounded-card-sm border border-border-subtle bg-veil focus:bg-paper-white focus:outline-none"
                    />
                  </div>

                  {filteredAvailableStudents.length === 0 ? (
                    <div className="py-8 text-center text-xs font-mono text-ink-muted">
                      {availableStudents.length === 0
                        ? "Tất cả học sinh đã được xếp vào lớp này."
                        : "Không tìm thấy học sinh nào phù hợp."}
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-[300px] overflow-y-auto pr-1">
                      {filteredAvailableStudents.map((st) => {
                        const isSelected = selectedStudentIds.includes(st.id);
                        return (
                          <label
                            key={st.id}
                            className={`p-2 rounded-card-sm border flex items-center justify-between cursor-pointer transition-colors ${
                              isSelected
                                ? "bg-halo/15 border-border"
                                : "bg-veil/60 border-border-subtle hover:border-indigo"
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedStudentIds([...selectedStudentIds, st.id]);
                                  } else {
                                    setSelectedStudentIds(selectedStudentIds.filter((id) => id !== st.id));
                                  }
                                }}
                                className="w-3.5 h-3.5 rounded border-border text-indigo focus:ring-0"
                              />
                              <div>
                                <span className="font-sans font-bold text-xs text-ink block">
                                  {st.full_name}
                                </span>
                                <span className="font-mono text-[10px] text-ink-muted">
                                  @{st.username} {st.phone ? `· ${st.phone}` : ""}
                                </span>
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="pt-3 mt-3 border-t border-border-subtle flex items-center justify-between">
                  <span className="font-mono text-[11px] text-ink-muted">
                    Đã chọn: <strong className="text-ink">{selectedStudentIds.length}</strong> học sinh
                  </span>
                  <button
                    type="button"
                    disabled={selectedStudentIds.length === 0 || enrollActionLoading}
                    onClick={handleEnrollSelectedStudents}
                    className="px-4 py-2 rounded-pill bg-indigo hover:bg-royal text-paper-white font-mono text-xs font-bold uppercase tracking-wider border border-border transition-colors disabled:opacity-50"
                  >
                    {enrollActionLoading ? "Đang gán..." : `Gán Vào Lớp (${selectedStudentIds.length}) →`}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 3: CẤP TÀI KHOẢN MỚI (TỪ PHIÊN 2)                  */}
      {/* ======================================================== */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 bg-ink/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
          onClick={() => setShowCreateModal(false)}
        >
          <div
            className="w-full max-w-lg bg-paper-white border border-border rounded-card-lg shadow-editorial flex flex-col max-h-[90vh] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 flex items-center justify-between p-5 sm:p-6 border-b border-border-subtle bg-veil/80">
              <div>
                <MicroLabel dotColor="orange">Tài khoản</MicroLabel>
                <h3 className="font-display font-extrabold text-xl text-ink mt-1">
                  {profile?.role === "admin"
                    ? "Cấp tài khoản mới"
                    : "Cấp tài khoản học sinh"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="w-9 h-9 rounded-full border border-border bg-paper-white hover:bg-royal hover:text-paper-white flex items-center justify-center transition-colors font-bold text-lg"
              >
                ✕
              </button>
            </div>

            <div className="overflow-y-auto p-5 sm:p-6 space-y-4 pb-8">
              {createMsg && (
                <div
                  className={`p-3.5 rounded-card-sm border flex items-center gap-2 text-xs font-mono ${
                    createMsg.type === "success"
                      ? "bg-halo/15 border-halo/40 text-ink"
                      : "bg-red-50 border-red-500 text-red-700"
                  }`}
                >
                  {createMsg.type === "success" ? (
                    <CheckCircle className="w-4 h-4 shrink-0 text-indigo" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{createMsg.text}</span>
                </div>
              )}

              {createdResult && (
                <div className="p-4 rounded-card bg-veil border border-border space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                      THÔNG TIN ĐÃ CẤP THÀNH CÔNG
                    </span>
                    <StatusPill variant="orange">SẴN SÀNG ĐĂNG NHẬP</StatusPill>
                  </div>
                  <div className="space-y-1 font-mono text-xs">
                    <div className="flex justify-between py-1 border-b border-border-subtle">
                      <span className="text-ink-muted">Họ và tên:</span>
                      <strong className="text-ink">{createdResult.fullName}</strong>
                    </div>
                    <div className="flex justify-between py-1 border-b border-border-subtle">
                      <span className="text-ink-muted">Tên đăng nhập:</span>
                      <strong className="text-indigo font-bold text-sm">
                        {createdResult.username}
                      </strong>
                    </div>
                    <div className="flex justify-between py-1 border-b border-border-subtle">
                      <span className="text-ink-muted">Mật khẩu:</span>
                      <strong className="text-ink font-bold tracking-wider">
                        {createdResult.password}
                      </strong>
                    </div>
                    {createdResult.className && (
                      <div className="flex justify-between py-1 border-b border-border-subtle">
                        <span className="text-ink-muted">Lớp học ghi danh:</span>
                        <strong className="text-indigo font-bold">
                          {createdResult.className}
                        </strong>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={handleCopyAccountInfo}
                    className="w-full mt-2 py-2 px-3 rounded-pill bg-indigo hover:bg-royal text-paper-white font-mono text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors border border-border"
                  >
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    <span>{copied ? "Đã sao chép vào bộ nhớ đệm!" : "Sao chép gửi Zalo cho học sinh"}</span>
                  </button>
                </div>
              )}

              <form onSubmit={handleCreateUser} className="space-y-4">
                <div>
                  <label className="block font-mono text-xs font-bold uppercase tracking-wider text-ink mb-1.5">
                    Họ và Tên học sinh / trợ giảng *
                  </label>
                  <input
                    type="text"
                    required
                    value={formFullName}
                    onChange={handleFullNameChange}
                    placeholder="vd: Nguyễn Đình Huy"
                    className="w-full px-3.5 py-2.5 rounded-card-sm border border-border bg-veil focus:bg-paper-white font-sans text-sm font-semibold text-ink focus:outline-none transition-colors"
                  />
                </div>

                <div>
                  <label className="block font-mono text-xs font-bold uppercase tracking-wider text-ink mb-1.5">
                    Tên đăng nhập (Tự động sinh chuẩn [tên].[họ đệm])
                  </label>
                  <input
                    type="text"
                    required
                    value={formUsername}
                    onChange={(e) => setFormUsername(e.target.value)}
                    placeholder="huy.nguyendinh"
                    className="w-full px-3.5 py-2.5 rounded-card-sm border border-border bg-veil font-mono text-xs font-bold text-indigo focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="font-mono text-xs font-bold uppercase tracking-wider text-ink">
                      Mật khẩu ngẫu nhiên (8 ký tự rõ ràng) *
                    </label>
                    <button
                      type="button"
                      onClick={handleRerollPassword}
                      className="inline-flex items-center gap-1 font-mono text-[11px] text-indigo font-bold hover:underline"
                    >
                      <Dice5 className="w-3.5 h-3.5" />
                      <span>Sinh mật khẩu khác</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    value={formPassword}
                    onChange={(e) => setFormPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-card-sm border border-border bg-veil font-mono text-xs font-bold text-ink focus:outline-none tracking-widest"
                  />
                </div>

                <div>
                  <label className="block font-mono text-xs font-bold uppercase tracking-wider text-ink mb-1.5">
                    Số điện thoại liên hệ (Tùy chọn)
                  </label>
                  <input
                    type="tel"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    placeholder="0912 345 678"
                    className="w-full px-3.5 py-2.5 rounded-card-sm border border-border bg-veil focus:bg-paper-white font-mono text-xs text-ink focus:outline-none"
                  />
                </div>

                {(profile?.role === "ta" || formRole === "student") && (
                  <div>
                    <label className="block font-mono text-xs font-bold uppercase tracking-wider text-ink mb-1.5">
                      Mã HS (vd K18-002)
                    </label>
                    <input
                      type="text"
                      value={formStudentCode}
                      onChange={(e) => setFormStudentCode(e.target.value.toUpperCase())}
                      placeholder="K18-002"
                      className="w-full px-3.5 py-2.5 rounded-card-sm border border-border bg-veil focus:bg-paper-white font-mono text-xs font-bold text-indigo focus:outline-none"
                    />
                    <p className="font-sans text-[11px] text-ink-muted mt-1">
                      Mã vận hành trên Bảng ca — khác tên đăng nhập.
                    </p>
                  </div>
                )}

                {profile?.role === "admin" && (
                  <div>
                    <label className="block font-mono text-xs font-bold uppercase tracking-wider text-ink mb-1.5">
                      Vai trò tài khoản
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setFormRole("student")}
                        className={`py-2 px-3 rounded-card-sm border text-xs font-mono font-bold uppercase tracking-wider transition-colors ${
                          formRole === "student"
                            ? "bg-ink text-paper-white border-border"
                            : "bg-veil text-ink border-border-subtle"
                        }`}
                      >
                        Học Sinh (Student)
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormRole("ta")}
                        className={`py-2 px-3 rounded-card-sm border text-xs font-mono font-bold uppercase tracking-wider transition-colors ${
                          formRole === "ta"
                            ? "bg-indigo text-paper-white border-border"
                            : "bg-veil text-ink border-border-subtle"
                        }`}
                      >
                        Trợ Giảng (TA)
                      </button>
                    </div>
                  </div>
                )}

                {(profile?.role === "ta" || formRole === "student") && (
                  <div>
                    <label className="block font-mono text-xs font-bold uppercase tracking-wider text-ink mb-1.5">
                      Xếp vào lớp ngay (Tùy chọn)
                    </label>
                    <select
                      value={formClassId}
                      onChange={(e) => setFormClassId(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-card-sm border border-border bg-veil focus:bg-paper-white font-mono text-xs font-bold text-ink focus:outline-none"
                    >
                      <option value="">-- Chưa xếp lớp (Có thể xếp sau) --</option>
                      {classesList.map((cls) => (
                        <option key={cls.id} value={cls.id}>
                          [Khối {cls.grade} - {cls.level.toUpperCase()}] {cls.name} ({cls.schedule_day || "Chưa có lịch"})
                        </option>
                      ))}
                    </select>
                    <p className="font-sans text-[11px] text-ink-muted mt-1">
                      Học sinh sẽ được ghi danh ngay vào lớp này sau khi tạo tài khoản.
                    </p>
                  </div>
                )}

                <div className="pt-4 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="px-4 py-2.5 rounded-card-sm border border-border-subtle bg-veil font-mono text-xs font-bold uppercase tracking-wider text-ink hover:bg-paper-white transition-colors"
                  >
                    Hủy bỏ
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-6 py-2.5 rounded-card-sm border border-border bg-indigo text-paper-white font-mono text-xs font-bold uppercase tracking-wider hover:bg-royal transition-colors disabled:opacity-50"
                  >
                    {submitting ? "Đang cấp tài khoản..." : "Cấp Tài Khoản Ngay"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 4: TẠO BÀI TẬP VỀ NHÀ & THIẾT LẬP FORM ĐÁP ÁN      */}
      {/* ======================================================== */}
      {showAssignmentModal && (
        <div
          className="fixed inset-0 z-50 bg-ink/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => {
            if (confirm("Đóng form giao bài? Nội dung chưa lưu sẽ mất.")) {
              setShowAssignmentModal(false);
            }
          }}
        >
          <div
            className="w-full max-w-4xl bg-paper-white border border-border rounded-t-card-lg sm:rounded-card-lg shadow-editorial flex flex-col max-h-[96vh] sm:max-h-[92vh] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Modal */}
            <div className="shrink-0 flex items-center justify-between p-5 border-b border-border-subtle bg-veil/80">
              <div>
                <MicroLabel dotColor="orange">Giao bài</MicroLabel>
                <h3 className="font-display font-extrabold text-xl text-ink mt-0.5">
                  Import đề và giao lớp
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAssignmentModal(false)}
                className="w-9 h-9 rounded-full border border-border bg-paper-white hover:bg-royal hover:text-paper-white flex items-center justify-center transition-colors font-bold text-lg"
              >
                ✕
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="overflow-y-auto p-5 sm:p-6 space-y-5 pb-8">
              {assignmentMsg && (
                <div
                  className={`p-3.5 rounded-card-sm border flex items-center gap-2 text-xs font-mono ${
                    assignmentMsg.type === "success"
                      ? "bg-halo/15 border-halo/40 text-ink"
                      : "bg-red-50 border-red-500 text-red-700"
                  }`}
                >
                  {assignmentMsg.type === "success" ? (
                    <CheckCircle className="w-4 h-4 shrink-0 text-indigo" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{assignmentMsg.text}</span>
                </div>
              )}

              <form onSubmit={handleSubmitAssignment} className="space-y-4">
                {/* Lớp học */}
                <div>
                  <label className="block font-mono text-xs font-bold uppercase tracking-wider text-ink mb-1.5">
                    Lớp học cần giao bài *
                  </label>
                  <select
                    required
                    value={assignmentForm.class_id}
                    onChange={(e) => setAssignmentForm({ ...assignmentForm, class_id: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-card-sm border border-border bg-veil focus:bg-paper-white font-mono text-xs font-bold text-ink focus:outline-none"
                  >
                    <option value="">-- Chọn lớp học --</option>
                    {classesList.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        [Khối {cls.grade} - {cls.level.toUpperCase()}] {cls.name} ({cls.schedule_day || "Chưa có lịch"})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Tiêu đề bài tập */}
                <div>
                  <label className="block font-mono text-xs font-bold uppercase tracking-wider text-ink mb-1.5">
                    Tiêu đề bài tập về nhà *
                  </label>
                  <input
                    type="text"
                    required
                    value={assignmentForm.title}
                    onChange={(e) => setAssignmentForm({ ...assignmentForm, title: e.target.value })}
                    placeholder="vd: Kiểm tra chương 1 · Hàm số bậc ba"
                    className="w-full px-3.5 py-2.5 rounded-card-sm border border-border bg-veil focus:bg-paper-white font-sans text-sm font-semibold text-ink focus:outline-none"
                  />
                </div>

                {/* Deadline & Link file đề */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-mono text-xs font-bold uppercase tracking-wider text-ink mb-1.5">
                      Hạn chót nộp bài (Deadline) *
                    </label>
                    <input
                      type="datetime-local"
                      required
                      value={assignmentForm.deadline}
                      onChange={(e) => setAssignmentForm({ ...assignmentForm, deadline: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-card-sm border border-border bg-veil focus:bg-paper-white font-mono text-xs font-bold text-ink focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block font-mono text-xs font-bold uppercase tracking-wider text-ink mb-1.5">
                      Link file đề bài (PDF / Google Drive)
                    </label>
                    <input
                      type="url"
                      value={assignmentForm.question_file_url}
                      onChange={(e) => setAssignmentForm({ ...assignmentForm, question_file_url: e.target.value })}
                      placeholder="https://drive.google.com/..."
                      className="w-full px-3.5 py-2.5 rounded-card-sm border border-border bg-veil focus:bg-paper-white font-mono text-xs text-ink focus:outline-none"
                    />
                  </div>
                </div>

                {/* Nguồn đề: ưu tiên AI, Excel là lựa chọn phụ */}
                <div className="space-y-3">
                  <div>
                    <label className="block font-mono text-xs font-bold uppercase tracking-wider text-ink mb-2">
                      Nguồn đề bài
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <button
                        type="button"
                        onClick={() => setImportSourceTab("word_pdf")}
                        className={`flex-1 px-3 py-2.5 rounded-card-sm font-mono text-xs font-bold transition-all flex items-center justify-center gap-2 border ${
                          importSourceTab === "word_pdf"
                            ? "bg-indigo text-paper-white border-border shadow-editorial"
                            : "bg-veil text-ink border-border-subtle hover:border-indigo"
                        }`}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>1. AI · Word / PDF</span>
                        <span
                          className={`px-1.5 py-0.5 text-[9px] rounded-full font-extrabold uppercase ${
                            importSourceTab === "word_pdf"
                              ? "bg-paper-white text-indigo"
                              : "bg-halo/25 text-ink"
                          }`}
                        >
                          Ưu tiên
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setImportSourceTab("excel")}
                        className={`flex-1 px-3 py-2.5 rounded-card-sm font-mono text-xs font-bold transition-all flex items-center justify-center gap-2 border ${
                          importSourceTab === "excel"
                            ? "bg-ink text-paper-white border-border"
                            : "bg-paper-white text-ink-muted border-border-subtle hover:border-indigo hover:text-ink"
                        }`}
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                        <span>2. Excel · hết token</span>
                      </button>
                    </div>
                  </div>

                  {/* Ưu tiên 1: AI Word/PDF */}
                  {importSourceTab === "word_pdf" && (
                    <div className="p-4 rounded-card-md bg-paper-white border-2 border-dashed border-indigo/70 hover:border-indigo space-y-3 transition-colors">
                      <div className="flex items-start gap-2">
                        <FileText className="w-5 h-5 text-indigo shrink-0 mt-0.5" />
                        <div>
                          <span className="font-mono text-xs font-bold uppercase tracking-wider text-ink block">
                            Import bằng AI từ Word / PDF
                          </span>
                          <span className="font-sans text-[11px] text-ink-muted block mt-0.5">
                            Gemini bóc tách 3 dạng câu, đáp án, LaTeX. Sau đó thầy xem trước và chỉnh trên web.
                          </span>
                        </div>
                      </div>

                      <input
                        type="file"
                        ref={docFileInputRef}
                        onChange={handleDocumentFileUpload}
                        accept=".docx, .pdf, .doc"
                        className="hidden"
                      />

                      <div
                        onClick={() => docFileInputRef.current?.click()}
                        className="p-5 rounded-card-sm border border-border-subtle bg-veil/50 hover:bg-veil cursor-pointer text-center space-y-2 transition-all"
                      >
                        <div className="flex items-center justify-center gap-2 text-ink font-mono text-xs font-bold">
                          <UploadCloud className="w-5 h-5 text-indigo" />
                          <span>Chọn file .docx / .pdf</span>
                        </div>
                        <p className="font-sans text-[11px] text-ink-muted">
                          Đề chuẩn Câu 1, 2, 3… · A/B/C/D hoặc a/b/c/d · có HDG/bảng đáp án càng tốt
                        </p>
                      </div>

                      {docParsing && (
                        <div className="flex items-center gap-2 text-xs font-mono text-ink-muted animate-pulse p-2 rounded bg-veil">
                          <div className="w-4 h-4 border-2 border-indigo border-t-transparent rounded-full animate-spin" />
                          <span>AI đang phân tích đề và bóc tách câu hỏi...</span>
                        </div>
                      )}

                      {docSuccessMsg && (
                        <div className="p-3 rounded-card-sm bg-halo/15 border border-halo/40 text-ink text-xs font-mono flex items-start gap-2">
                          <CheckCircle className="w-4 h-4 text-indigo shrink-0 mt-0.5" />
                          <span>{docSuccessMsg}</span>
                        </div>
                      )}

                      {docErrorMsg && (
                        <div className="p-3 rounded-card-sm bg-red-50 border border-red-500 text-red-700 text-xs font-mono space-y-1.5">
                          <div className="flex items-start gap-2 font-bold">
                            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                            <span>{docErrorMsg.main}</span>
                          </div>
                          {docErrorMsg.warnings && docErrorMsg.warnings.length > 0 && (
                            <ul className="list-disc list-inside space-y-0.5 pl-2 text-[11px] text-red-800">
                              {docErrorMsg.warnings.map((w, idx) => (
                                <li key={idx}>{w}</li>
                              ))}
                            </ul>
                          )}
                          <p className="text-[11px] text-red-800/80 pt-1">
                            Hết token hoặc AI lỗi? Chuyển sang tab <strong>Excel · hết token</strong>.
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Ưu tiên 2: Excel thủ công */}
                  {importSourceTab === "excel" && (
                    <div className="p-4 rounded-card-md bg-veil/40 border border-border-subtle space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-start gap-2">
                          <FileSpreadsheet className="w-5 h-5 text-ink-muted shrink-0 mt-0.5" />
                          <div>
                            <span className="font-mono text-xs font-bold uppercase tracking-wider text-ink block">
                              Import Excel (không cần AI)
                            </span>
                            <span className="font-sans text-[11px] text-ink-muted block mt-0.5">
                              Dùng khi hết token Gemini hoặc muốn nhập đáp án tay chắc chắn.
                            </span>
                          </div>
                        </div>

                        <a
                          href="/api/assignments/template"
                          download="mau-bai-tap-ve-nha-thay-tai.xlsx"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill bg-paper-white hover:bg-veil text-ink border border-border font-mono text-[11px] font-bold transition-colors shrink-0"
                        >
                          <FileSpreadsheet className="w-3.5 h-3.5 text-indigo" />
                          <span>Tải file mẫu</span>
                        </a>
                      </div>

                      <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleExcelFileUpload}
                        accept=".xlsx, .xls, .csv"
                        className="hidden"
                      />

                      <div
                        onClick={() => fileInputRef.current?.click()}
                        className="p-4 rounded-card-sm border border-dashed border-border/30 bg-paper-white hover:border-indigo cursor-pointer text-center space-y-1.5 transition-all"
                      >
                        <div className="flex items-center justify-center gap-2 text-ink font-mono text-xs font-bold">
                          <UploadCloud className="w-4 h-4 text-ink-muted" />
                          <span>Chọn file .xlsx / .xls</span>
                        </div>
                        <p className="font-sans text-[11px] text-ink-muted">
                          Form 9 cột · TN 0.25 · Đ/S 1.0 · TLN 0.5
                        </p>
                      </div>

                      {excelParsing && (
                        <div className="flex items-center gap-2 text-xs font-mono text-ink-muted animate-pulse">
                          <div className="w-3.5 h-3.5 border border-border border-t-transparent rounded-full animate-spin" />
                          <span>Đang đọc file Excel...</span>
                        </div>
                      )}

                      {excelSuccessMsg && (
                        <div className="p-3 rounded-card-sm bg-halo/15 border border-halo/40 text-ink text-xs font-mono flex items-start gap-2">
                          <CheckCircle className="w-4 h-4 text-indigo shrink-0 mt-0.5" />
                          <span>{excelSuccessMsg}</span>
                        </div>
                      )}

                      {excelErrorMsg && (
                        <div
                          className={`p-3 rounded-card-sm text-xs font-mono space-y-1.5 border ${
                            excelSuccessMsg
                              ? "bg-amber-50 border-amber-300 text-amber-900"
                              : "bg-red-50 border-red-500 text-red-700"
                          }`}
                        >
                          <div className="flex items-start gap-2 font-bold">
                            <AlertCircle
                              className={`w-4 h-4 shrink-0 mt-0.5 ${
                                excelSuccessMsg ? "text-amber-600" : "text-red-600"
                              }`}
                            />
                            <span>{excelErrorMsg.main}</span>
                          </div>
                          {excelErrorMsg.rowErrors && excelErrorMsg.rowErrors.length > 0 && (
                            <ul className="list-disc list-inside space-y-0.5 pl-2 text-[11px] max-h-32 overflow-y-auto opacity-90">
                              {excelErrorMsg.rowErrors.map((err, idx) => (
                                <li key={idx}>{err}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Studio đề bài dùng chung với Kiểm tra (QuestionStudio) */}
                <QuestionStudio
                  questions={formQuestions}
                  onChange={(qs) => {
                    setFormQuestions(qs);
                    setAssignmentForm((f) => ({ ...f, total_questions: qs.length }));
                  }}
                  pdfPageScreenshots={pdfPageScreenshots}
                  onPdfPagesChange={setPdfPageScreenshots}
                  listMaxHeightClass="max-h-[min(52vh,480px)]"
                  emptyHint="Import AI Word/PDF hoặc Excel ở trên, hoặc bấm Thêm câu trong studio."
                />

                {/* Form Footer */}
                <div className="pt-4 flex items-center justify-end gap-3 border-t border-border-subtle">
                  <button
                    type="button"
                    onClick={() => setShowAssignmentModal(false)}
                    className="px-4 py-2.5 rounded-card-sm border border-border-subtle bg-veil font-mono text-xs font-bold uppercase tracking-wider text-ink hover:bg-paper-white transition-colors"
                  >
                    Hủy bỏ
                  </button>
                  <button
                    type="submit"
                    disabled={assignmentSubmitting}
                    className="px-6 py-2.5 rounded-card-sm border border-border bg-indigo text-paper-white font-mono text-xs font-bold uppercase tracking-wider hover:bg-royal transition-colors disabled:opacity-50 shadow-editorial"
                  >
                    {assignmentSubmitting ? "Đang phát hành..." : "Phát Hành Bài Tập Ngay"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 5: BẢNG ĐIỂM & GIÁM SÁT TIẾN ĐỘ NỘP BÀI (SUBMISSIONS) */}
      {/* ======================================================== */}
      {showSubmissionsModal && selectedAssignmentForSubmissions && (
        <div
          className="fixed inset-0 z-50 bg-ink/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
          onClick={() => setShowSubmissionsModal(false)}
        >
          <div
            className="w-full max-w-4xl bg-paper-white border border-border rounded-card-lg shadow-editorial flex flex-col max-h-[92vh] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Modal */}
            <div className="shrink-0 flex items-center justify-between p-5 border-b border-border-subtle bg-veil/80">
              <div>
                <MicroLabel dotColor="orange">Bảng điểm</MicroLabel>
                <h3 className="font-display font-extrabold text-xl text-ink mt-0.5">
                  {selectedAssignmentForSubmissions.title}
                </h3>
                <span className="font-mono text-xs text-ink-secondary block mt-0.5">
                  {selectedAssignmentForSubmissions.class_name}
                  {" · Hạn "}
                  {new Date(selectedAssignmentForSubmissions.deadline).toLocaleString("vi-VN")}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowSubmissionsModal(false)}
                className="w-9 h-9 rounded-full border border-border bg-paper-white hover:bg-royal hover:text-paper-white flex items-center justify-center transition-colors font-bold text-lg"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="overflow-y-auto p-5 sm:p-6 space-y-6 pb-8">
              {submissionsLoading ? (
                <div className="py-12 text-center">
                  <div className="w-8 h-8 border-2 border-indigo border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                  <p className="font-mono text-xs text-ink-muted uppercase">Đang tải bảng điểm nộp bài...</p>
                </div>
              ) : submissionsReport ? (
                <>
                  {/* Stats Cards Row */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-4 rounded-card-sm bg-veil border border-border">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-ink-muted block">
                        TIẾN ĐỘ NỘP BÀI
                      </span>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="font-display font-extrabold text-2xl text-ink">
                          {submissionsReport.stats.submitted_count} / {submissionsReport.stats.total_students}
                        </span>
                        <span className="font-mono text-xs font-bold text-indigo">
                          ({submissionsReport.stats.completion_rate}%)
                        </span>
                      </div>
                    </div>

                    <div className="p-4 rounded-card-sm bg-veil border border-border">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-ink-muted block">
                        ĐIỂM TRUNG BÌNH
                      </span>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="font-display font-extrabold text-2xl text-indigo">
                          {submissionsReport.stats.average_score}
                        </span>
                        <span className="font-mono text-xs text-ink-muted">/ 10 điểm</span>
                      </div>
                    </div>

                    <div className="p-4 rounded-card-sm bg-veil border border-border">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-ink-muted block">
                        ĐIỂM CAO NHẤT
                      </span>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="font-display font-extrabold text-2xl text-ink">
                          {submissionsReport.stats.highest_score}
                        </span>
                        <span className="font-mono text-xs text-ink-muted">/ 10 điểm</span>
                      </div>
                    </div>
                  </div>

                  {/* Bảng Danh sách Học sinh & Kết quả */}
                  <div className="border border-border rounded-card-md overflow-hidden bg-paper-white">
                    <div className="p-3 bg-veil border-b border-border-subtle flex items-center justify-between">
                      <span className="font-mono text-xs font-bold uppercase text-ink">
                        DANH SÁCH HỌC SINH ({submissionsReport.students.length} EM)
                      </span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-border-subtle font-mono text-[11px] text-ink-muted uppercase bg-veil/40">
                            <th className="py-2.5 px-3">Học Sinh</th>
                            <th className="py-2.5 px-3">Trạng Thái</th>
                            <th className="py-2.5 px-3">Số Lần Làm</th>
                            <th className="py-2.5 px-3">Điểm Số (Sổ Điểm)</th>
                            <th className="py-2.5 px-3">Thời Điểm Nộp</th>
                            <th className="py-2.5 px-3 text-right">Chi Tiết</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border-subtle font-sans">
                          {submissionsReport.students.map((st) => (
                            <tr key={st.student_id} className="hover:bg-veil/50 transition-colors">
                              <td className="py-3 px-3">
                                <span className="font-bold text-ink block">{st.full_name}</span>
                                <span className="font-mono text-[10px] text-indigo">@{st.username}</span>
                              </td>
                              <td className="py-3 px-3">
                                {st.has_submitted ? (
                                  <span
                                    className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-bold border ${
                                      st.is_late
                                        ? "bg-red-600 text-white border-red-700 shadow-sm"
                                        : "bg-halo/20 text-indigo border-border"
                                    }`}
                                  >
                                    {st.is_late ? "NỘP MUỘN" : "ĐÚNG HẠN"}
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full font-mono text-[10px] font-bold bg-red-50 text-red-600 border border-red-300">
                                    CHƯA NỘP
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-3 font-mono text-xs">
                                {st.has_submitted ? (
                                  <span className="font-bold text-ink bg-veil px-2 py-0.5 rounded border border-border-subtle">
                                    {st.total_attempts} lần
                                  </span>
                                ) : (
                                  <span className="text-ink-muted">—</span>
                                )}
                              </td>
                              <td className="py-3 px-3">
                                {st.has_submitted && st.score !== null ? (
                                  <div className="flex items-baseline gap-1">
                                    <span className="font-mono font-black text-sm text-indigo">
                                      {st.score}
                                    </span>
                                    <span className="font-mono text-[10px] text-ink-muted">
                                      / 10 <strong className="text-ink">(Lần 1)</strong>
                                    </span>
                                  </div>
                                ) : (
                                  <span className="font-mono text-ink-muted">—</span>
                                )}
                              </td>
                              <td className="py-3 px-3 font-mono text-[11px] text-ink-secondary">
                                {st.submitted_at
                                  ? new Date(st.submitted_at).toLocaleString("vi-VN", {
                                      hour: "2-digit",
                                      minute: "2-digit",
                                      day: "2-digit",
                                      month: "2-digit",
                                    })
                                  : "—"}
                              </td>
                              <td className="py-3 px-3 text-right">
                                {st.has_submitted ? (
                                  <button
                                    onClick={() => {
                                      setInspectingStudentSubmission(st);
                                      setSelectedAttemptIdx(0);
                                    }}
                                    className="px-2.5 py-1 rounded-pill bg-veil hover:bg-ink hover:text-paper-white border border-border font-mono text-[10px] font-bold uppercase transition-colors"
                                  >
                                    Soi bài làm →
                                  </button>
                                ) : (
                                  <span className="text-[11px] text-ink-muted font-mono">—</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Panel Soi Chi Tiết Bài Làm Của 1 Học Sinh (Hỗ trợ nhiều lần nộp & 3 loại câu) */}
                  {inspectingStudentSubmission && (
                    <div className="p-4 rounded-card-md bg-veil border border-border space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-border-subtle">
                        <div>
                          <span className="font-mono text-[10px] font-bold uppercase text-ink-muted block">
                            CHI TIẾT BÀI LÀM CỦA HỌC SINH
                          </span>
                          <h4 className="font-display font-extrabold text-base text-ink flex items-center gap-2">
                            <span>{inspectingStudentSubmission.full_name}</span>
                            <span className="text-xs font-mono font-normal text-ink-muted">
                              (@{inspectingStudentSubmission.username})
                            </span>
                            <span className="text-indigo font-bold text-sm">
                              · Điểm chính thức: {inspectingStudentSubmission.score} / 10 (Lần 1)
                            </span>
                          </h4>
                        </div>
                        <button
                          type="button"
                          onClick={() => setInspectingStudentSubmission(null)}
                          className="px-2.5 py-1 rounded border border-border bg-paper-white font-mono text-[10px] font-bold hover:bg-royal hover:text-paper-white transition-colors self-start sm:self-auto"
                        >
                          Đóng soi bài ✕
                        </button>
                      </div>

                      {/* Chọn xem lượt nộp bài nào (Attempt Switcher) */}
                      {inspectingStudentSubmission.history && inspectingStudentSubmission.history.length > 1 && (
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-bold text-ink uppercase">Xem lượt làm:</span>
                          {inspectingStudentSubmission.history.map((att, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => setSelectedAttemptIdx(idx)}
                              className={`px-3 py-1 rounded-pill font-mono text-xs font-bold border transition-colors ${
                                selectedAttemptIdx === idx
                                  ? "bg-indigo text-paper-white border-border shadow-sm"
                                  : "bg-paper-white text-ink border-border-subtle hover:border-indigo"
                              }`}
                            >
                              Lần {att.attempt_number || idx + 1}{" "}
                              {idx === 0 ? "(Chính thức)" : "(Luyện tập)"}: {att.score}đ
                            </button>
                          ))}
                        </div>
                      )}

                      {/* Danh sách câu hỏi chi tiết của lượt làm được chọn */}
                      {(() => {
                        const historyList = inspectingStudentSubmission.history || [];
                        const activeAttempt =
                          historyList[selectedAttemptIdx] ||
                          inspectingStudentSubmission.official_attempt ||
                          historyList[0];

                        const details: any[] = activeAttempt?.details || [];

                        if (details.length === 0) {
                          return (
                            <div className="p-4 text-center font-mono text-xs text-ink-muted bg-paper-white rounded-card-sm border border-border-subtle">
                              Chưa có dữ liệu chi tiết cho lượt làm này.
                            </div>
                          );
                        }

                        return (
                          <div className="space-y-3 max-h-[350px] overflow-y-auto p-3 bg-paper-white rounded-card-sm border border-border-subtle">
                            <div className="flex items-center justify-between font-mono text-xs border-b border-border-subtle pb-2">
                              <span>
                                <strong>Lần làm #{activeAttempt.attempt_number || selectedAttemptIdx + 1}</strong> · Điểm:{" "}
                                <strong className="text-indigo">{activeAttempt.score}/10</strong>
                              </span>
                              <span className={activeAttempt.is_late ? "text-red-600 font-bold" : "text-emerald-700 font-bold"}>
                                {activeAttempt.is_late ? "Nộp muộn" : "Đúng hạn"} ·{" "}
                                {new Date(activeAttempt.submitted_at).toLocaleTimeString("vi-VN")}
                              </span>
                            </div>

                            {details.map((d: any) => (
                              <div
                                key={d.question_id}
                                className={`p-2.5 rounded border text-xs font-sans ${
                                  d.is_correct
                                    ? "bg-veil border-halo/40/60"
                                    : d.points_earned > 0
                                    ? "bg-amber-50 border-amber-300"
                                    : "bg-red-50/60 border-red-300"
                                }`}
                              >
                                <div className="flex items-center justify-between font-mono text-[11px] mb-1">
                                  <span className="font-bold text-ink">
                                    Câu {d.question_id}{" "}
                                    <span className="text-ink-muted font-normal">
                                      ({d.type === "trac_nghiem" ? "Trắc nghiệm" : d.type === "dung_sai" ? "Đúng/Sai" : "Trả lời ngắn"})
                                    </span>
                                  </span>
                                  <span className="font-bold text-indigo">
                                    +{d.points_earned}đ / {d.points_max}đ
                                  </span>
                                </div>

                                {d.image_url && (
                                  <div className="my-1.5 flex items-center gap-2">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={d.image_url}
                                      alt={`Hình câu ${d.question_id}`}
                                      onClick={() => setZoomAdminImageUrl(d.image_url)}
                                      className="h-12 w-auto max-w-[140px] object-contain rounded border border-border-subtle bg-white p-0.5 cursor-zoom-in hover:border-indigo transition-all"
                                      title="Bấm để phóng to xem"
                                    />
                                    <span className="font-mono text-[10px] text-ink-muted">Hình vẽ kèm theo (bấm để phóng to)</span>
                                  </div>
                                )}

                                {d.type === "trac_nghiem" && (
                                  <div className="flex items-center gap-3 font-mono text-xs">
                                    <span>
                                      Học sinh chọn:{" "}
                                      <strong className={d.is_correct ? "text-emerald-700" : "text-red-600"}>
                                        {d.student_answer || "(Bỏ trống)"}
                                      </strong>
                                    </span>
                                    {!d.is_correct && (
                                      <span className="text-emerald-700">
                                        Đáp án đúng: <strong>{d.correct_answer}</strong>
                                      </span>
                                    )}
                                  </div>
                                )}

                                {d.type === "dung_sai" && (
                                  <div className="space-y-1 font-mono text-[11px] pt-1">
                                    <div className="text-ink-muted">
                                      Số ý đúng: <strong>{d.tf_correct_count} / 4 ý</strong> (Barem Bộ GD&ĐT)
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 pt-0.5">
                                      {(d.tf_details || []).map((sub: any) => (
                                        <div
                                          key={sub.sub_id}
                                          className={`p-1.5 rounded border flex items-center justify-between ${
                                            sub.is_sub_correct
                                              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                                              : "bg-red-50 border-red-200 text-red-900"
                                          }`}
                                        >
                                          <div className="flex items-baseline gap-1 text-left mr-2">
                                            <strong className="shrink-0">{sub.sub_id})</strong>{" "}
                                            <MathText content={sub.content} />
                                          </div>
                                          <span className="shrink-0 font-bold ml-1">
                                            {sub.student_choice === null
                                              ? "Chưa chọn"
                                              : sub.student_choice
                                              ? "Đ"
                                              : "S"}{" "}
                                            {sub.is_sub_correct ? "✓" : `(Đ/a: ${sub.correct_choice ? "Đ" : "S"})`}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {d.type === "tra_loi_ngan" && (
                                  <div className="flex items-center gap-3 font-mono text-xs">
                                    <span>
                                      Học sinh nhập:{" "}
                                      <strong className={d.is_correct ? "text-emerald-700" : "text-red-600"}>
                                        &quot;<MathText content={d.student_answer || "(Trống)"} />&quot;
                                      </strong>
                                    </span>
                                    {!d.is_correct && (
                                      <span className="text-emerald-700 flex items-center gap-1">
                                        Đáp án mẫu: <strong>&quot;<MathText content={d.correct_answer} />&quot;</strong>
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: MỞ ĐIỂM DANH MỚI (ADR-14)                         */}
      {/* ======================================================== */}
      {showOpenAttendanceModal && (
        <div
          className="fixed inset-0 z-50 bg-ink/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-fadeIn"
          onClick={() => !openAttendanceLoading && setShowOpenAttendanceModal(false)}
        >
          <div
            className="w-full max-w-lg bg-paper-white border border-border rounded-card-lg shadow-editorial flex flex-col max-h-[90vh] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="shrink-0 flex items-center justify-between p-5 sm:p-6 border-b border-border-subtle bg-veil/80">
              <div>
                <MicroLabel dotColor="lime">Điểm danh GPS động</MicroLabel>
                <h3 className="font-display font-extrabold text-xl text-ink mt-1 flex items-center gap-2">
                  <Radio className="w-5 h-5 text-indigo animate-pulse" />
                  Mở phiên điểm danh lớp
                </h3>
              </div>
              <button
                type="button"
                disabled={openAttendanceLoading}
                onClick={() => setShowOpenAttendanceModal(false)}
                className="w-9 h-9 rounded-full border border-border bg-paper-white hover:bg-royal hover:text-paper-white flex items-center justify-center transition-colors font-bold text-lg disabled:opacity-50"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="overflow-y-auto p-5 sm:p-6 space-y-4">
              {openAttendanceMsg && (
                <div
                  className={`p-3.5 rounded-card-sm border flex items-center gap-2 text-xs font-mono ${
                    openAttendanceMsg.type === "success"
                      ? "bg-halo/15 border-halo/40 text-ink"
                      : "bg-red-50 border-red-500 text-red-700"
                  }`}
                >
                  {openAttendanceMsg.type === "success" ? (
                    <CheckCircle className="w-4 h-4 shrink-0 text-green-700" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                  )}
                  <span>{openAttendanceMsg.text}</span>
                </div>
              )}

              <div>
                <label className="block font-mono text-xs font-bold uppercase tracking-wider text-ink mb-1.5">
                  Chọn lớp học *
                </label>
                <select
                  disabled={openAttendanceLoading}
                  value={openAttendanceClassId}
                  onChange={(e) => setOpenAttendanceClassId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-card-sm border border-border bg-veil focus:bg-paper-white font-mono text-xs font-bold text-ink focus:outline-none"
                >
                  {classesList.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.name} (Khối {cls.grade} · {cls.enrollment_count} HS)
                    </option>
                  ))}
                </select>
              </div>

              {/* Thông tin quy chế điểm danh */}
              <div className="p-4 rounded-card bg-veil border border-border-subtle space-y-2 font-sans text-xs text-ink-secondary">
                <div className="flex items-center gap-2 font-mono font-bold text-ink">
                  <Navigation className="w-4 h-4 text-indigo" />
                  <span>Quy chế điểm danh (ADR-02 & ADR-14):</span>
                </div>
                <ul className="list-disc list-inside space-y-1 pl-1">
                  <li>
                    Toạ độ GPS gốc sẽ được lấy từ thiết bị của bạn <strong>ngay lúc bấm nút</strong>.
                  </li>
                  <li>
                    Học sinh trong bán kính <strong>200 mét</strong> sẽ được công nhận có mặt.
                  </li>
                  <li>
                    Phiên có hiệu lực trong <strong>30 phút</strong>. Nếu lớp đang có phiên mở trước đó, hệ thống sẽ tự động khép phiên cũ.
                  </li>
                  <li>
                    Bảo mật tuyệt đối (ADR-03): Tọa độ của học sinh <strong>không bao giờ được lưu trữ</strong>.
                  </li>
                </ul>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="shrink-0 p-5 sm:p-6 border-t border-border-subtle bg-veil/80 flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={openAttendanceLoading}
                onClick={() => setShowOpenAttendanceModal(false)}
                className="px-4 py-2 rounded-pill font-mono text-xs font-bold text-ink hover:bg-veil border border-transparent transition-colors disabled:opacity-50"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                disabled={openAttendanceLoading || classesList.length === 0}
                onClick={handleStartAttendanceSession}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-pill bg-indigo hover:bg-royal text-paper-white border border-border font-mono text-xs font-bold transition-all shadow-editorial disabled:opacity-50"
              >
                {gettingGps ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Đang định vị GPS thiết bị...</span>
                  </>
                ) : openAttendanceLoading ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Đang tạo phiên...</span>
                  </>
                ) : (
                  <>
                    <Radio className="w-4 h-4" />
                    <span>Lấy GPS & Mở điểm danh</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: BÁO CÁO CHI TIẾT BUỔI ĐIỂM DANH (REPORT)          */}
      {/* ======================================================== */}
      {showAttendanceReportModal && (
        <div
          className="fixed inset-0 z-50 bg-ink/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-fadeIn"
          onClick={() => setShowAttendanceReportModal(false)}
        >
          <div
            className="w-full max-w-4xl bg-paper-white border border-border rounded-card-lg shadow-editorial flex flex-col max-h-[90vh] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="shrink-0 flex items-center justify-between p-5 sm:p-6 border-b border-border-subtle bg-veil/80">
              <div>
                <MicroLabel dotColor="lime">Báo cáo buổi học</MicroLabel>
                <h3 className="font-display font-extrabold text-xl text-ink mt-1">
                  {attendanceReportData?.session?.class_name || "Chi tiết điểm danh"}
                </h3>
                {attendanceReportData?.session && (
                  <p className="font-mono text-xs text-ink-muted mt-0.5">
                    Mở lúc {new Date(attendanceReportData.session.opened_at).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })} ngày {new Date(attendanceReportData.session.opened_at).toLocaleDateString("vi-VN")} · Bán kính {attendanceReportData.session.radius_m}m · Người mở: {attendanceReportData.session.opened_by_name}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 sm:gap-3">
                {attendanceReportData?.session?.is_active && (
                  <button
                    type="button"
                    onClick={() => handleOpenClassroomQr(attendanceReportData.session)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill bg-indigo text-white hover:bg-royal border border-indigo font-mono text-xs font-bold transition-colors shadow-xs"
                    title="Chiếu mã QR lớp học cho học sinh quét"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>Chiếu QR</span>
                  </button>
                )}
                {attendanceReportData?.session && (
                  <div className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill bg-indigo/15 border border-indigo font-mono text-xs font-bold text-ink">
                    <KeyRound className="w-3.5 h-3.5 text-indigo" />
                    <span>PIN: {resolveSessionPin(attendanceReportData.session.id, attendanceReportData.session.pin_code)}</span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setShowAttendanceReportModal(false)}
                  className="w-9 h-9 rounded-full border border-border bg-paper-white hover:bg-royal hover:text-paper-white flex items-center justify-center transition-colors font-bold text-lg"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="overflow-y-auto p-5 sm:p-6 space-y-6">
              {attendanceReportLoading ? (
                <div className="p-12 text-center">
                  <div className="w-8 h-8 border-2 border-indigo border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                  <p className="font-mono text-xs text-ink-muted uppercase">Đang tải dữ liệu điểm danh...</p>
                </div>
              ) : attendanceReportData ? (
                <>
                  {/* Feedback Message khi thao tác duyệt tay */}
                  {manualActionMsg && (
                    <div
                      className={`p-3 rounded-card-sm border text-xs font-mono flex items-center justify-between ${
                        manualActionMsg.type === "success"
                          ? "bg-halo/15 border-halo/40 text-ink"
                          : "bg-red-50 border-red-500 text-red-700"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {manualActionMsg.type === "success" ? (
                          <CheckCircle className="w-4 h-4 text-green-700 shrink-0" />
                        ) : (
                          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                        )}
                        <span>{manualActionMsg.text}</span>
                      </div>
                      <button
                        onClick={() => setManualActionMsg(null)}
                        className="text-xs font-bold hover:underline ml-2"
                      >
                        ✕
                      </button>
                    </div>
                  )}

                  {/* Summary Metric Cards */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-4 rounded-card-sm bg-veil border border-halo/40">
                      <div className="flex items-center justify-between text-xs font-mono font-bold text-ink mb-1">
                        <span>CÓ MẶT</span>
                        <CheckCircle className="w-4 h-4 text-green-700" />
                      </div>
                      <div className="font-mono text-2xl font-black text-ink">
                        {attendanceReportData.summary?.present ?? attendanceReportData.summary?.present_count ?? 0}
                        <span className="text-xs font-sans text-ink-muted ml-1">
                          ({attendanceReportData.summary?.present_rate ?? attendanceReportData.summary?.attendance_rate ?? 0}%)
                        </span>
                      </div>
                    </div>

                    <div className="p-4 rounded-card-sm bg-veil border border-indigo/40">
                      <div className="flex items-center justify-between text-xs font-mono font-bold text-ink mb-1">
                        <span>NGOÀI BÁN KÍNH</span>
                        <Navigation className="w-4 h-4 text-indigo" />
                      </div>
                      <div className="font-mono text-2xl font-black text-ink">
                        {attendanceReportData.summary?.out_of_range ?? attendanceReportData.summary?.out_of_range_count ?? 0}
                      </div>
                    </div>

                    <div className="p-4 rounded-card-sm bg-veil border border-border-subtle">
                      <div className="flex items-center justify-between text-xs font-mono font-bold text-ink mb-1">
                        <span>VẮNG MẶT</span>
                        <UserX className="w-4 h-4 text-ink-muted" />
                      </div>
                      <div className="font-mono text-2xl font-black text-ink">
                        {attendanceReportData.summary?.absent ?? attendanceReportData.summary?.absent_count ?? 0}
                      </div>
                    </div>

                    <div className="p-4 rounded-card-sm bg-veil border border-border-subtle">
                      <div className="flex items-center justify-between text-xs font-mono font-bold text-ink mb-1">
                        <span>TỔNG SĨ SỐ</span>
                        <Users className="w-4 h-4 text-ink-muted" />
                      </div>
                      <div className="font-mono text-2xl font-black text-ink">
                        {attendanceReportData.summary?.total_enrolled ?? attendanceReportData.students?.length ?? 0} em
                      </div>
                    </div>
                  </div>

                  {/* Privacy Notice Banner (ADR-03) */}
                  <div className="p-3 bg-veil rounded-card-sm border border-border-subtle flex items-center gap-2 text-xs font-mono text-ink-muted">
                    <Compass className="w-4 h-4 text-indigo shrink-0" />
                    <span>
                      Cam kết bảo mật ADR-03: Điểm danh tính toán Haversine máy chủ. Hệ thống lưu khoảng cách, không lưu toạ độ học sinh.
                    </span>
                  </div>

                  {/* Filter and Search Bar */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-1.5 p-1 rounded-pill bg-veil border border-border overflow-x-auto">
                      {(
                        [
                          { key: "all", label: `Tất cả (${attendanceReportData.students?.length ?? 0})` },
                          { key: "present", label: `Có mặt (${attendanceReportData.summary?.present ?? attendanceReportData.summary?.present_count ?? 0})` },
                          { key: "out_of_range", label: `Ngoài bán kính (${attendanceReportData.summary?.out_of_range ?? attendanceReportData.summary?.out_of_range_count ?? 0})` },
                          { key: "absent", label: `Vắng (${attendanceReportData.summary?.absent ?? attendanceReportData.summary?.absent_count ?? 0})` },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.key}
                          onClick={() => setReportStatusFilter(tab.key)}
                          className={`px-3 py-1 rounded-pill font-mono text-xs font-bold transition-colors whitespace-nowrap ${
                            reportStatusFilter === tab.key
                              ? "bg-indigo text-paper-white border border-border shadow-sm"
                              : "text-ink hover:text-indigo"
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    <div className="relative">
                      <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Tìm tên hoặc SĐT..."
                        value={reportSearchTerm}
                        onChange={(e) => setReportSearchTerm(e.target.value)}
                        className="pl-9 pr-3 py-1.5 rounded-pill border border-border bg-veil focus:bg-paper-white text-xs font-mono text-ink focus:outline-none w-full sm:w-48"
                      />
                    </div>
                  </div>

                  {/* Table danh sách học sinh */}
                  <div className="border border-border rounded-card overflow-hidden">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-veil border-b border-border font-mono text-[11px] font-bold uppercase text-ink">
                          <th className="py-2.5 px-3 w-10 text-center">STT</th>
                          <th className="py-2.5 px-3">Học sinh</th>
                          <th className="py-2.5 px-3">SĐT</th>
                          <th className="py-2.5 px-3">Trạng thái</th>
                          <th className="py-2.5 px-3">Khoảng cách</th>
                          <th className="py-2.5 px-3 text-right">Giờ check-in</th>
                          <th className="py-2.5 px-3 text-center w-36">Duyệt tay</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border-subtle font-sans text-xs">
                        {attendanceReportData.students
                          .filter((st: any) => {
                            if (reportStatusFilter !== "all" && st.status !== reportStatusFilter) {
                              return false;
                            }
                            if (reportSearchTerm.trim()) {
                              const q = reportSearchTerm.toLowerCase();
                              return (
                                st.full_name?.toLowerCase().includes(q) ||
                                st.phone?.toLowerCase().includes(q) ||
                                st.username?.toLowerCase().includes(q)
                              );
                            }
                            return true;
                          })
                          .map((st: any, idx: number) => {
                            return (
                              <tr key={st.student_id} className="hover:bg-veil/50 transition-colors">
                                <td className="py-3 px-3 text-center font-mono text-ink-muted">{idx + 1}</td>
                                <td className="py-3 px-3">
                                  <div className="font-bold text-ink">{st.full_name}</div>
                                  <div className="font-mono text-[11px] text-ink-muted">@{st.username}</div>
                                </td>
                                <td className="py-3 px-3 font-mono text-ink">{st.phone || "--"}</td>
                                <td className="py-3 px-3">
                                  {st.status === "present" ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-mono text-[10px] font-bold bg-halo/20 text-indigo border border-border">
                                      <CheckCircle className="w-3 h-3 text-green-700" />
                                      Có mặt
                                    </span>
                                  ) : st.status === "out_of_range" ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-mono text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                                      <AlertCircle className="w-3 h-3 text-amber-600" />
                                      Ngoài bán kính
                                    </span>
                                  ) : st.status === "expired" ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-mono text-[10px] font-bold bg-gray-200 text-ink-muted border border-gray-300">
                                      Hết hạn
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-mono text-[10px] font-bold bg-veil text-ink-muted border border-border-subtle">
                                      Vắng mặt
                                    </span>
                                  )}
                                </td>
                                <td className="py-3 px-3 font-mono text-ink">
                                  {st.distance_m != null ? (
                                    st.status === "out_of_range" ? (
                                      <span className="text-red-600 font-bold">
                                        {formatDistance(st.distance_m)} (&gt;200m)
                                      </span>
                                    ) : (
                                      <span className="text-ink font-semibold">{formatDistance(st.distance_m)}</span>
                                    )
                                  ) : (
                                    <span className="text-ink-muted">--</span>
                                  )}
                                </td>
                                <td className="py-3 px-3 text-right font-mono text-ink-muted">
                                  {st.check_in_time
                                    ? new Date(st.check_in_time).toLocaleTimeString("vi-VN", {
                                        hour: "2-digit",
                                        minute: "2-digit",
                                        second: "2-digit",
                                      })
                                    : "--"}
                                </td>
                                <td className="py-3 px-3 text-center">
                                  {st.status !== "present" ? (
                                    <div className="relative inline-block text-left">
                                      <button
                                        type="button"
                                        disabled={manualLoadingStudentId === st.student_id}
                                        onClick={() =>
                                          setOpenManualMenuStudentId(
                                            openManualMenuStudentId === st.student_id ? null : st.student_id
                                          )
                                        }
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-pill bg-indigo hover:bg-royal text-paper-white font-mono text-[11px] font-bold border border-border shadow-xs transition-colors disabled:opacity-50"
                                      >
                                        {manualLoadingStudentId === st.student_id ? (
                                          <div className="w-3 h-3 border border-white border-t-transparent rounded-full animate-spin" />
                                        ) : (
                                          <Check className="w-3 h-3 stroke-[3]" />
                                        )}
                                        <span>Duyệt tay</span>
                                        <ChevronDown className="w-3 h-3" />
                                      </button>

                                      {openManualMenuStudentId === st.student_id && (
                                        <div className="absolute right-0 mt-1 w-52 bg-paper-white border border-border rounded-card shadow-editorial z-40 py-1.5 animate-fadeIn">
                                          <div className="px-3 py-1 font-mono text-[10px] uppercase text-ink-muted border-b border-border-subtle font-bold">
                                            Chọn lý do duyệt có mặt
                                          </div>
                                          {[
                                            { label: "⚡ Duyệt nhanh có mặt", reason: "Duyệt nhanh có mặt tại lớp" },
                                            { label: "📱 Không mang điện thoại", reason: "Không mang điện thoại" },
                                            { label: "🪫 Điện thoại hết pin", reason: "Điện thoại hết pin" },
                                            { label: "📍 Lỗi định vị GPS", reason: "Lỗi thiết bị / định vị GPS" },
                                            { label: "⏰ Đi học muộn (có phép)", reason: "Đi muộn có phép" },
                                            { label: "🔄 Học sinh học bù ca", reason: "Học sinh học bù khác ca" },
                                          ].map((item) => (
                                            <button
                                              key={item.reason}
                                              type="button"
                                              onClick={() =>
                                                handleManualCheckIn(
                                                  attendanceReportData.session.id,
                                                  st.student_id,
                                                  item.reason,
                                                  "present"
                                                )
                                              }
                                              className="w-full text-left px-3 py-1.5 text-xs font-sans text-ink hover:bg-halo/20 transition-colors flex items-center justify-between"
                                            >
                                              <span>{item.label}</span>
                                            </button>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  ) : (
                                    <div className="flex items-center justify-center gap-1.5">
                                      {st.distance_m === 0 && (
                                        <span className="font-mono text-[10px] text-ink bg-halo/15 border border-border/40 px-1.5 py-0.5 rounded">
                                          {st.manual_reason ? st.manual_reason.slice(0, 10) : "Duyệt tay"}
                                        </span>
                                      )}
                                      <button
                                        type="button"
                                        disabled={manualLoadingStudentId === st.student_id}
                                        onClick={() =>
                                          handleManualCheckIn(
                                            attendanceReportData.session.id,
                                            st.student_id,
                                            "Hủy duyệt",
                                            "remove"
                                          )
                                        }
                                        title="Hủy điểm danh của học sinh này (chuyển về vắng)"
                                        className="px-2 py-0.5 rounded text-[11px] font-mono text-red-600 hover:bg-red-50 border border-red-300 transition-colors"
                                      >
                                        Hủy
                                      </button>
                                    </div>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        {attendanceReportData.students.length === 0 && (
                          <tr>
                            <td colSpan={7} className="py-8 text-center font-mono text-xs text-ink-muted">
                              Lớp chưa có học sinh nào được xếp vào danh sách.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: TRÌNH CHIẾU QR ĐỘNG LỚP HỌC (GỢI Ý 1 & GỢI Ý 6)    */}
      {/* ======================================================== */}
      {showQrModal && selectedQrSession && (
        <div
          className={`fixed inset-0 z-50 bg-ink/80 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn ${
            qrIsFullscreen ? "p-0" : ""
          }`}
          onClick={() => setShowQrModal(false)}
        >
          <div
            className={`w-full max-w-2xl bg-paper-white border border-border rounded-card-lg shadow-editorial flex flex-col overflow-hidden text-center transition-all ${
              qrIsFullscreen ? "max-w-none h-full rounded-none justify-center" : ""
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between p-4 sm:p-5 border-b border-border bg-veil">
              <div className="text-left">
                <MicroLabel dotColor="lime">Trình chiếu lớp học · ADR-14</MicroLabel>
                <h3 className="font-display font-black text-xl text-ink mt-0.5">
                  {selectedQrSession.class_name} · Khối {selectedQrSession.grade}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setQrIsFullscreen(!qrIsFullscreen)}
                  title={qrIsFullscreen ? "Thu nhỏ" : "Toàn màn hình máy chiếu"}
                  className="p-2 rounded-full border border-border bg-paper-white hover:bg-veil text-ink transition-colors font-bold"
                >
                  {qrIsFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setShowQrModal(false)}
                  className="w-9 h-9 rounded-full border border-border bg-paper-white hover:bg-royal hover:text-paper-white flex items-center justify-center transition-colors font-bold text-lg"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="p-6 sm:p-8 flex flex-col items-center justify-center space-y-6">
              {/* Rotating Badge */}
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-pill bg-halo/15 border border-border font-mono text-xs font-bold text-ink">
                <span className="w-2.5 h-2.5 rounded-full bg-green-600 animate-ping" />
                <span>MÃ QR ĐỘNG · TỰ ĐỔI SAU:</span>
                <span className="text-indigo font-black text-sm">{qrCountdown}s</span>
              </div>

              {/* QR Image Box */}
              <div className="p-4 bg-paper-white border border-border rounded-card shadow-editorial inline-block">
                {qrCodeDataUrl ? (
                  <img
                    src={qrCodeDataUrl}
                    alt="Mã QR điểm danh"
                    className="w-64 h-64 sm:w-80 sm:h-80 mx-auto object-contain"
                  />
                ) : (
                  <div className="w-64 h-64 flex items-center justify-center font-mono text-xs text-ink-muted">
                    Đang tạo mã QR...
                  </div>
                )}
              </div>

              {/* Hướng dẫn quét */}
              <p className="font-sans text-xs sm:text-sm text-ink-secondary max-w-md">
                Học sinh mở <strong>Camera điện thoại</strong> quét mã QR trên để điểm danh ngay lập tức (không cần bật định vị GPS).
              </p>

              {/* KHU VỰC MÃ PIN KHẨN CẤP */}
              <div className="w-full max-w-md p-4 rounded-card bg-veil border border-border">
                <div className="font-mono text-xs text-ink-muted uppercase font-bold mb-2 flex items-center justify-center gap-1.5">
                  <KeyRound className="w-4 h-4 text-indigo" />
                  <span>Hoặc học sinh nhập Mã PIN 4 số trên Portal:</span>
                </div>
                <div className="flex items-center justify-center gap-3">
                  {resolveSessionPin(selectedQrSession.id, selectedQrSession.pin_code)
                    .split("")
                    .map((digit: string, i: number) => (
                      <div
                        key={i}
                        className="w-12 h-14 sm:w-14 sm:h-16 rounded-card bg-paper-white border border-border flex items-center justify-center font-mono font-black text-2xl sm:text-3xl text-ink shadow-editorial"
                      >
                        {digit}
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="max-w-7xl mx-auto w-full pt-8 mt-12 border-t border-border-subtle flex flex-col sm:flex-row items-center justify-between gap-4 font-mono text-xs text-ink-muted">
        <div>
          <span className="whitespace-nowrap">© 2026 Lớp Toán Thầy Tài</span>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-indigo font-bold whitespace-nowrap">Quản trị nội bộ</span>
        </div>
      </div>

      {/* Lightbox phóng to ảnh câu hỏi */}
      {zoomAdminImageUrl && (
        <div
          className="fixed inset-0 z-[100] bg-ink/80 backdrop-blur-sm flex items-center justify-center p-4 cursor-zoom-out animate-fadeIn"
          onClick={() => setZoomAdminImageUrl(null)}
        >
          <div
            className="relative max-w-4xl max-h-[90vh] bg-white p-3 rounded-card border border-border shadow-editorial"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setZoomAdminImageUrl(null)}
              className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-indigo text-white border border-border flex items-center justify-center font-bold hover:scale-110 transition-transform shadow-sm"
              title="Đóng"
            >
              ✕
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={zoomAdminImageUrl}
              alt="Chi tiết hình vẽ"
              className="max-h-[82vh] max-w-full object-contain mx-auto rounded"
            />
          </div>
        </div>
      )}

    </div>
  );
}
