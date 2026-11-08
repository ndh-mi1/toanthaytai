"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { MicroLabel } from "@/components/ui/MicroLabel";
import { StatusPill } from "@/components/ui/StatusPill";
import {
  BookOpen,
  MapPin,
  Clock,
  LogOut,
  Calendar,
  Sparkles,
  Home,
  CheckCircle2,
  FileCheck2,
  AlertCircle,
  GraduationCap,
  ArrowRight,
  UserCheck,
  Video,
  Radio,
  ExternalLink,
  Eye,
  Check,
  X,
  AlertTriangle,
  FileText,
  Send,
  HelpCircle,
  Filter,
  Navigation,
  Compass,
  KeyRound,
  ClipboardCheck,
} from "lucide-react";
import {
  getDeadlineCountdown,
  HomeworkQuestion,
  StudentQuestionAnswer,
  QuestionType,
} from "@/lib/assignment-helpers";
import {
  ActiveSessionResponse,
  formatDistance,
  getSessionRemainingTime,
} from "@/lib/attendance-helpers";
import { useNowTick } from "@/hooks/useNowTick";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { MathText } from "@/components/ui/MathText";
import { BrandLogo } from "@/components/ui/BrandLogo";
import ExamPanel from "@/components/portal/ExamPanel";
import VideoLibrary from "@/components/portal/VideoLibrary";
import { PortalSectionHeader } from "@/components/portal/PortalSectionHeader";

type PortalTab =
  | "home"
  | "attendance"
  | "videos"
  | "homework"
  | "exams"
  | "classes";

const SECTION_TO_TAB: Record<string, PortalTab> = {
  "portal-home": "home",
  "portal-attendance": "attendance",
  "portal-videos": "videos",
  "portal-homework": "homework",
  "portal-exams": "exams",
  "portal-classes": "classes",
};

/** Chỉ tab Bài giảng đang mở; tab khác = Coming soon */
const LIVE_PORTAL_TABS: PortalTab[] = ["videos"];
const isPortalTabLive = (tab: PortalTab) => LIVE_PORTAL_TABS.includes(tab);

const PORTAL_TAB_LABEL: Record<PortalTab, string> = {
  home: "Trang chủ",
  attendance: "Điểm danh",
  videos: "Bài giảng",
  homework: "Bài tập",
  exams: "Kiểm tra",
  classes: "Lớp",
};

interface UserProfile {
  id: string;
  username: string;
  full_name: string;
  role: "admin" | "ta" | "student";
  phone?: string;
}

interface EnrolledClassItem {
  enrollment_id: string;
  class_id: string;
  name: string;
  grade: number;
  level: string;
  schedule_day: string | null;
  schedule_time: string | null;
  ta_name: string | null;
  ta_phone: string | null;
  schedule_status: {
    status: "in_session" | "upcoming_today" | "upcoming_week" | "no_schedule";
    readableStatus: string;
    nextSessionText: string;
    remainingMinutes?: number;
    minutesUntilStart?: number;
  };
  enrolled_at: string;
}

interface SmartSuggestionData {
  has_active_now: boolean;
  active_class: EnrolledClassItem | null;
  upcoming_today: EnrolledClassItem | null;
  primary_class: EnrolledClassItem | null;
}

interface AssignmentSubmission {
  id: string;
  score: number;
  official_score?: number;
  is_late: boolean;
  submitted_at: string;
  total_attempts?: number;
  official_attempt?: any;
  latest_attempt?: any;
  history?: any[];
  answers?: any;
  details?: any[];
  correct_count?: number;
  total_questions?: number;
}

interface StudentAssignmentItem {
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
  has_submitted: boolean;
  submission: AssignmentSubmission | null;
  questions?: HomeworkQuestion[];
}

function formatDateTime(isoStr?: string | null) {
  if (!isoStr) return "";
  try {
    const d = new Date(isoStr);
    return `${d.getHours().toString().padStart(2, "0")}:${d
      .getMinutes()
      .toString()
      .padStart(2, "0")} ngày ${d.getDate().toString().padStart(2, "0")}/${(
      d.getMonth() + 1
    )
      .toString()
      .padStart(2, "0")}/${d.getFullYear()}`;
  } catch {
    return isoStr;
  }
}

export default function StudentPortalPage() {
  const router = useRouter();
  const supabase = createClient();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [deepLinkVideoId, setDeepLinkVideoId] = useState<string | null>(null);
  const [portalTab, setPortalTab] = useState<PortalTab>("videos");
  const [examStats, setExamStats] = useState({ total: 0, open: 0 });
  const [videoPlayerOpen, setVideoPlayerOpen] = useState(false);

  // Lớp học & Smart Suggestion
  const [enrolledClasses, setEnrolledClasses] = useState<EnrolledClassItem[]>([]);
  const [smartSuggestion, setSmartSuggestion] = useState<SmartSuggestionData | null>(null);
  const [classesLoading, setClassesLoading] = useState(true);

  // Bài tập về nhà & Deadline
  const [assignments, setAssignments] = useState<StudentAssignmentItem[]>([]);
  const [assignmentsLoading, setAssignmentsLoading] = useState(true);
  const [assignmentFilter, setAssignmentFilter] = useState<"all" | "pending" | "completed">("all");

  // Modal làm bài & Xem lại bài làm
  const [selectedAssignment, setSelectedAssignment] = useState<StudentAssignmentItem | null>(null);
  const [modalDetailsLoading, setModalDetailsLoading] = useState(false);
  const [doingQuestions, setDoingQuestions] = useState<HomeworkQuestion[]>([]);
  const [currentAnswers, setCurrentAnswers] = useState<{ [qId: number]: StudentQuestionAnswer }>({});
  const [isPracticeRetry, setIsPracticeRetry] = useState(false);
  const [selectedReviewAttemptIdx, setSelectedReviewAttemptIdx] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionSuccessResult, setSubmissionSuccessResult] = useState<any | null>(null);
  const [questionFilter, setQuestionFilter] = useState<"all" | "unanswered" | "answered">("all");
  const [reviewFilter, setReviewFilter] = useState<"all" | "correct" | "incorrect">("all");
  const [submitConfirmOpen, setSubmitConfirmOpen] = useState(false);
  const [zoomImageUrl, setZoomImageUrl] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Điểm danh GPS
  const [activeAttendanceSessions, setActiveAttendanceSessions] = useState<ActiveSessionResponse[]>([]);
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [checkingInId, setCheckingInId] = useState<string | null>(null);
  const [checkInMsg, setCheckInMsg] = useState<{
    [sessionId: string]: { type: "success" | "error"; text: string; distance_m?: number };
  }>({});
  const [pinInputs, setPinInputs] = useState<{ [sessionId: string]: string }>({});
  const [showPinInput, setShowPinInput] = useState<{ [sessionId: string]: boolean }>({});

  // Đồng hồ điểm danh: tick mỗi giây để MM:SS chạy (không cần F5)
  const attendanceClock = useNowTick(activeAttendanceSessions.length > 0);

  // Đồng hồ deadline BTVN: tick mỗi phút (hiển thị theo phút/giờ/ngày)
  const deadlineClock = useNowTick(
    assignments.length > 0 || !!selectedAssignment,
    30_000
  );

  useBodyScrollLock(!!selectedAssignment || !!zoomImageUrl || videoPlayerOpen);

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

        // Chỉ tin public.users — staff đã bị layout chặn
        if (!dbUser || dbUser.role !== "student") {
          router.replace(
            dbUser?.role === "admin" || dbUser?.role === "ta"
              ? "/admin"
              : "/login"
          );
          return;
        }

        const resolvedUsername =
          user.user_metadata?.username ||
          dbUser.username ||
          user.email?.replace("@lophoc.internal", "") ||
          "hocsinh";

        setProfile({
          id: dbUser.id,
          username: resolvedUsername,
          full_name: dbUser.full_name,
          role: dbUser.role,
          phone: dbUser.phone,
        });
      } catch (err) {
        console.error("Lỗi tải thông tin học sinh:", err);
        router.replace("/login");
      } finally {
        setLoading(false);
      }
    }

    loadUser();
  }, [router, supabase]);

  // Tải danh sách lớp và Smart Suggestion
  const loadMyClasses = async () => {
    setClassesLoading(true);
    try {
      const res = await fetch("/api/portal/my-classes");
      if (res.ok) {
        const data = await res.json();
        setEnrolledClasses(data.classes || []);
        setSmartSuggestion(data.smart_suggestion || null);
      }
    } catch (err) {
      console.error("Lỗi tải my-classes:", err);
    } finally {
      setClassesLoading(false);
    }
  };

  // Tải danh sách bài tập về nhà
  const loadAssignments = async () => {
    setAssignmentsLoading(true);
    try {
      const res = await fetch("/api/assignments");
      if (res.ok) {
        const data = await res.json();
        setAssignments(data.assignments || []);
      }
    } catch (err) {
      console.error("Lỗi tải bài tập:", err);
    } finally {
      setAssignmentsLoading(false);
    }
  };

  // Tải phiên điểm danh GPS đang mở (ADR-14)
  const loadActiveAttendance = async () => {
    setAttendanceLoading(true);
    try {
      const res = await fetch("/api/attendance/active");
      if (res.ok) {
        const data = await res.json();
        setActiveAttendanceSessions(data.sessions || []);
      }
    } catch (err) {
      console.error("Lỗi tải phiên điểm danh:", err);
    } finally {
      setAttendanceLoading(false);
    }
  };

  // Học sinh check-in điểm danh GPS
  const handleStudentCheckIn = (sessionId: string) => {
    if (!navigator.geolocation) {
      setCheckInMsg((prev) => ({
        ...prev,
        [sessionId]: {
          type: "error",
          text: "Trình duyệt không hỗ trợ Geolocation (định vị GPS).",
        },
      }));
      return;
    }

    setCheckingInId(sessionId);
    setCheckInMsg((prev) => {
      const copy = { ...prev };
      delete copy[sessionId];
      return copy;
    });

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await fetch("/api/attendance/check-in", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              session_id: sessionId,
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
              student_lat: pos.coords.latitude,
              student_lng: pos.coords.longitude,
            }),
          });

          const data = await res.json();
          if (!res.ok) {
            setCheckInMsg((prev) => ({
              ...prev,
              [sessionId]: {
                type: "error",
                text: data.error || "Không thể điểm danh.",
              },
            }));
            setCheckingInId(null);
            return;
          }

          if (data.status === "present") {
            setCheckInMsg((prev) => ({
              ...prev,
              [sessionId]: {
                type: "success",
                text: `Điểm danh thành công! Bạn cách vị trí lớp ${data.distance_m}m (trong bán kính 200m).`,
                distance_m: data.distance_m,
              },
            }));
          } else if (data.status === "out_of_range") {
            setCheckInMsg((prev) => ({
              ...prev,
              [sessionId]: {
                type: "error",
                text: `Bạn đang ở cách lớp ${data.distance_m}m, vượt quá bán kính 200m! Ghi nhận: Ngoài bán kính.`,
                distance_m: data.distance_m,
              },
            }));
          } else {
            setCheckInMsg((prev) => ({
              ...prev,
              [sessionId]: {
                type: "error",
                text: `Phiên điểm danh đã hết hạn 30 phút.`,
              },
            }));
          }

          await loadActiveAttendance();
        } catch (err: any) {
          setCheckInMsg((prev) => ({
            ...prev,
            [sessionId]: {
              type: "error",
              text: err.message || "Lỗi kết nối máy chủ.",
            },
          }));
        } finally {
          setCheckingInId(null);
        }
      },
      (err) => {
        setCheckingInId(null);
        let errorMsg = "Không thể lấy toạ độ GPS. Vui lòng cấp quyền vị trí cho trình duyệt.";
        if (err.code === err.PERMISSION_DENIED) {
          errorMsg = "Bạn đã từ chối quyền truy cập vị trí. Vui lòng bật quyền truy cập vị trí (Location) để điểm danh.";
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          errorMsg = "Không tìm thấy thông tin vị trí GPS từ thiết bị.";
        } else if (err.code === err.TIMEOUT) {
          errorMsg = "Hết thời gian chờ lấy vị trí GPS.";
        }
        setCheckInMsg((prev) => ({
          ...prev,
          [sessionId]: {
            type: "error",
            text: errorMsg,
          },
        }));
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  };

  // PIN + GPS (PIN xác thực phụ — vẫn bắt buộc vị trí trong bán kính)
  const handleStudentPinCheckIn = async (sessionId: string, pinInputVal?: string) => {
    const pin = (pinInputVal || pinInputs[sessionId] || "").trim();
    if (!pin) {
      setCheckInMsg((prev) => ({
        ...prev,
        [sessionId]: {
          type: "error",
          text: "Vui lòng nhập mã PIN 4 số do Thầy hoặc Trợ giảng cung cấp tại lớp.",
        },
      }));
      return;
    }

    if (!navigator.geolocation) {
      setCheckInMsg((prev) => ({
        ...prev,
        [sessionId]: {
          type: "error",
          text: "Trình duyệt không hỗ trợ GPS. Không thể điểm danh.",
        },
      }));
      return;
    }

    setCheckingInId(sessionId);
    setCheckInMsg((prev) => {
      const copy = { ...prev };
      delete copy[sessionId];
      return copy;
    });

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await fetch("/api/attendance/check-in", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              session_id: sessionId,
              pin_code: pin,
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
            }),
          });

          const data = await res.json();
          if (!res.ok) {
            setCheckInMsg((prev) => ({
              ...prev,
              [sessionId]: {
                type: "error",
                text: data.error || "Mã PIN không chính xác hoặc phiên đã kết thúc.",
              },
            }));
            return;
          }

          setCheckInMsg((prev) => ({
            ...prev,
            [sessionId]: {
              type: data.success ? "success" : "error",
              text: data.message || "Đã xử lý điểm danh bằng PIN.",
              distance_m: data.distance_m,
            },
          }));

          await loadActiveAttendance();
        } catch (err: any) {
          setCheckInMsg((prev) => ({
            ...prev,
            [sessionId]: {
              type: "error",
              text: err.message || "Lỗi kết nối máy chủ.",
            },
          }));
        } finally {
          setCheckingInId(null);
        }
      },
      (err) => {
        setCheckingInId(null);
        let errorMsg = "Không thể lấy toạ độ GPS. Vui lòng cấp quyền vị trí cho trình duyệt.";
        if (err.code === err.PERMISSION_DENIED) {
          errorMsg =
            "Bạn đã từ chối quyền truy cập vị trí. Vui lòng bật Location rồi nhập PIN lại.";
        }
        setCheckInMsg((prev) => ({
          ...prev,
          [sessionId]: { type: "error", text: errorMsg },
        }));
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  // Deep-link: ?video= · ?section= · ?tab=
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const videoId = params.get("video");
    if (videoId) {
      setDeepLinkVideoId(videoId);
      setPortalTab("videos");
    }

    const tabParam = params.get("tab") as PortalTab | null;
    const section = params.get("section");
    if (
      tabParam &&
      ["home", "attendance", "videos", "homework", "exams", "classes"].includes(
        tabParam
      )
    ) {
      setPortalTab(tabParam);
    } else if (section && SECTION_TO_TAB[section]) {
      setPortalTab(SECTION_TO_TAB[section]);
    }
  }, []);

  // Tự động kiểm tra nếu học sinh quét mã QR (mở link chứa checkin_session và pin/token)
  useEffect(() => {
    if (typeof window === "undefined" || !profile) return;
    const urlParams = new URLSearchParams(window.location.search);
    const checkinSession = urlParams.get("checkin_session");
    const pin = urlParams.get("pin");
    const token = urlParams.get("token");

    if (checkinSession && (pin || token)) {
      if (!navigator.geolocation) {
        setCheckInMsg((prev) => ({
          ...prev,
          [checkinSession]: {
            type: "error",
            text: "Trình duyệt không hỗ trợ GPS. Không thể điểm danh qua QR.",
          },
        }));
        return;
      }

      setCheckingInId(checkinSession);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          fetch("/api/attendance/check-in", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              session_id: checkinSession,
              pin_code: pin,
              qr_token: token,
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
            }),
          })
            .then((r) => r.json())
            .then((data) => {
              if (data.success) {
                setCheckInMsg((prev) => ({
                  ...prev,
                  [checkinSession]: {
                    type: "success",
                    text:
                      data.message ||
                      "Quét mã QR thành công! Bạn đã được điểm danh.",
                    distance_m: data.distance_m,
                  },
                }));
                loadActiveAttendance();
                window.history.replaceState(
                  {},
                  document.title,
                  window.location.pathname
                );
              } else {
                setCheckInMsg((prev) => ({
                  ...prev,
                  [checkinSession]: {
                    type: "error",
                    text:
                      data.error ||
                      "Mã QR đã hết hạn hoặc bạn ngoài bán kính lớp.",
                  },
                }));
              }
            })
            .catch((err) => {
              console.error("Lỗi tự động check-in qua QR:", err);
            })
            .finally(() => {
              setCheckingInId(null);
            });
        },
        () => {
          setCheckingInId(null);
          setCheckInMsg((prev) => ({
            ...prev,
            [checkinSession]: {
              type: "error",
              text: "Cần bật quyền vị trí để điểm danh qua QR tại lớp.",
            },
          }));
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    }
  }, [profile]);

  useEffect(() => {
    if (profile) {
      loadMyClasses();
      loadAssignments();
      loadActiveAttendance();
    }
  }, [profile]);

  // Khi đồng hồ chạm hết hạn → tải lại danh sách phiên đang mở
  useEffect(() => {
    if (activeAttendanceSessions.length === 0) return;
    const anyExpired = activeAttendanceSessions.some(
      (s) => getSessionRemainingTime(s.expires_at).isExpired
    );
    if (anyExpired) {
      loadActiveAttendance();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ theo tick đồng hồ
  }, [attendanceClock]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.replace("/login");
  };

  // Mở modal làm bài hoặc xem lại bài
  const handleOpenAssignmentModal = async (
    item: StudentAssignmentItem,
    isRetry = false
  ) => {
    setSelectedAssignment(item);
    setSubmissionSuccessResult(null);
    setSubmitError(null);
    setSubmitConfirmOpen(false);
    setQuestionFilter("all");
    setReviewFilter("all");
    setIsPracticeRetry(isRetry);
    setSelectedReviewAttemptIdx(0);
    setModalDetailsLoading(true);

    try {
      const res = await fetch(`/api/assignments/${item.id}`);
      if (res.ok) {
        const data = await res.json();
        if (data.assignment) {
          const loadedQuestions: HomeworkQuestion[] = data.assignment.questions || [];
          setSelectedAssignment(data.assignment);
          setDoingQuestions(loadedQuestions);

          if (data.assignment.has_submitted && !isRetry) {
            // Xem lại bài làm
            const latestAnswers =
              data.assignment.submission?.latest_attempt?.answers ||
              data.assignment.submission?.official_attempt?.answers ||
              [];

            const ansMap: { [qId: number]: StudentQuestionAnswer } = {};
            if (Array.isArray(latestAnswers)) {
              for (const a of latestAnswers) {
                ansMap[a.question_id] = a;
              }
            }
            setCurrentAnswers(ansMap);
          } else {
            // Làm bài mới hoặc làm lại để luyện tập
            const ansMap: { [qId: number]: StudentQuestionAnswer } = {};
            for (const q of loadedQuestions) {
              if (q.type === "dung_sai") {
                ansMap[q.id] = {
                  question_id: q.id,
                  sub_answers: { a: null, b: null, c: null, d: null },
                };
              } else {
                ansMap[q.id] = {
                  question_id: q.id,
                  selected_answer: "",
                };
              }
            }
            setCurrentAnswers(ansMap);
          }
        }
      }
    } catch (err) {
      console.error("Lỗi tải chi tiết bài tập:", err);
    } finally {
      setModalDetailsLoading(false);
    }
  };

  // Chọn hoặc đổi đáp án trắc nghiệm 1 lựa chọn
  const handleSelectMCQ = (qId: number, optionLetter: string) => {
    if (isReviewModeActive) return;
    setCurrentAnswers((prev) => ({
      ...prev,
      [qId]: {
        question_id: qId,
        selected_answer:
          prev[qId]?.selected_answer === optionLetter ? "" : optionLetter,
      },
    }));
  };

  // Chọn Đúng/Sai cho từng ý nhỏ a, b, c, d
  const handleToggleTrueFalse = (
    qId: number,
    subId: "a" | "b" | "c" | "d",
    value: boolean
  ) => {
    if (isReviewModeActive) return;
    setCurrentAnswers((prev) => {
      const currentSubs = prev[qId]?.sub_answers || {
        a: null,
        b: null,
        c: null,
        d: null,
      };
      const nextVal = currentSubs[subId] === value ? null : value;
      return {
        ...prev,
        [qId]: {
          question_id: qId,
          sub_answers: {
            ...currentSubs,
            [subId]: nextVal,
          },
        },
      };
    });
  };

  // Nhập câu trả lời ngắn
  const handleChangeShortAnswer = (qId: number, text: string) => {
    if (isReviewModeActive) return;
    setCurrentAnswers((prev) => ({
      ...prev,
      [qId]: {
        question_id: qId,
        selected_answer: text,
      },
    }));
  };

  // Nộp bài tập
  const handleSubmitAssignment = async () => {
    if (!selectedAssignment) return;
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const answersArray = Object.values(currentAnswers);

      const res = await fetch(`/api/assignments/${selectedAssignment.id}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers: answersArray }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Không thể nộp bài.");
      }

      setSubmissionSuccessResult(data.result);
      setSubmitConfirmOpen(false);
      setIsPracticeRetry(false);

      // Cập nhật lại danh sách bài tập ở trang chính
      loadAssignments();
    } catch (err: any) {
      setSubmitError(err.message || "Lỗi khi nộp bài. Vui lòng thử lại.");
    } finally {
      setIsSubmitting(false);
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

  const activeNow = smartSuggestion?.has_active_now && smartSuggestion?.active_class;
  const upcomingToday = smartSuggestion?.upcoming_today;
  const primaryClass = smartSuggestion?.primary_class;

  // Thống kê bài tập
  const submittedCount = assignments.filter((a) => a.has_submitted).length;
  const pendingCount = assignments.length - submittedCount;

  // Lọc bài tập
  const filteredAssignments = assignments.filter((a) => {
    if (assignmentFilter === "pending") return !a.has_submitted;
    if (assignmentFilter === "completed") return a.has_submitted;
    return true;
  });

  // Modal State Calculations
  const isReviewMode = !!submissionSuccessResult || (!isPracticeRetry && !!selectedAssignment?.has_submitted);
  const isReviewModeActive = isReviewMode;
  void deadlineClock; // ép tính lại countdown mỗi tick
  const countdown = selectedAssignment
    ? getDeadlineCountdown(selectedAssignment.deadline)
    : { isExpired: false, isUrgent: false, displayText: "" };

  const historyList = selectedAssignment?.submission?.history || [];
  const activeSubmission =
    submissionSuccessResult ||
    historyList[selectedReviewAttemptIdx] ||
    selectedAssignment?.submission?.official_attempt ||
    selectedAssignment?.submission;

  const totalQuestions = doingQuestions.length > 0
    ? doingQuestions.length
    : selectedAssignment?.total_questions || 0;

  const isQuestionAnswered = (q: HomeworkQuestion, ans?: StudentQuestionAnswer) => {
    if (!ans) return false;
    if (q.type === "trac_nghiem") {
      return Boolean(ans.selected_answer && ans.selected_answer.trim() !== "");
    }
    if (q.type === "dung_sai") {
      const subs = ans.sub_answers;
      return Boolean(
        subs &&
        subs.a !== null && subs.a !== undefined &&
        subs.b !== null && subs.b !== undefined &&
        subs.c !== null && subs.c !== undefined &&
        subs.d !== null && subs.d !== undefined
      );
    }
    if (q.type === "tra_loi_ngan") {
      return Boolean(ans.selected_answer && ans.selected_answer.trim() !== "");
    }
    return false;
  };

  const answeredCount = doingQuestions.filter((q) =>
    isQuestionAnswered(q, currentAnswers[q.id])
  ).length;

  const unansweredCount = Math.max(0, totalQuestions - answeredCount);
  const progressPercent = totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0;

  const selectPortalTab = (tab: PortalTab) => {
    setPortalTab(tab);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
      const url = new URL(window.location.href);
      url.searchParams.set("tab", tab);
      url.searchParams.delete("section");
      window.history.replaceState(
        {},
        "",
        url.pathname + "?" + url.searchParams.toString()
      );
    }
  };

  return (
    <div className="min-h-screen bg-paper flex flex-col justify-between p-3 sm:p-8 portal-safe-bottom">
      <div className="max-w-7xl mx-auto w-full" id="portal-home">
        <div className="sticky top-0 z-40 -mx-3 sm:mx-0 px-3 sm:px-0 py-3 sm:py-0 mb-0 sm:mb-0 bg-paper/95 backdrop-blur-md sm:bg-transparent sm:backdrop-blur-none border-b border-border sm:border-0">
          <div className="flex items-center justify-between gap-3 pb-0 sm:pb-4 sm:border-b sm:border-border-subtle">
            <div className="flex items-center gap-2.5 min-w-0">
              <BrandLogo size="sm" href="/" />
              <button
                type="button"
                onClick={() => selectPortalTab("videos")}
                className="min-w-0 text-left"
              >
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-display font-extrabold text-base sm:text-xl text-ink truncate">
                    {profile?.full_name || "Cổng học tập"}
                  </span>
                  <StatusPill variant="lavender">Học sinh</StatusPill>
                </div>
                <span className="font-mono text-[10px] text-ink-muted block mt-0.5 truncate">
                  @{profile?.username || "portal"}
                </span>
              </button>
            </div>

            <button
              onClick={handleLogout}
              className="touch-target inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-card-sm border border-border bg-veil hover:bg-royal hover:text-paper-white transition-colors font-mono text-xs font-bold text-ink whitespace-nowrap shrink-0"
              aria-label="Đăng xuất"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Đăng xuất</span>
            </button>
          </div>

          {/* Desktop tab bar — Bài giảng trước, tab khác Soon */}
          <nav
            className="hidden sm:flex items-center gap-1 pt-3 pb-1 overflow-x-auto"
            aria-label="Tab nhiệm vụ"
          >
            {(
              [
                { tab: "videos" as const, label: "Bài giảng", icon: Video },
                { tab: "home" as const, label: "Trang chủ", icon: Home },
                { tab: "attendance" as const, label: "Điểm danh", icon: MapPin },
                { tab: "homework" as const, label: "Bài tập", icon: FileCheck2 },
                { tab: "exams" as const, label: "Kiểm tra", icon: ClipboardCheck },
                { tab: "classes" as const, label: "Lớp", icon: BookOpen },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = portalTab === item.tab;
              const soon = !isPortalTabLive(item.tab);
              return (
                <button
                  key={item.tab}
                  type="button"
                  onClick={() => selectPortalTab(item.tab)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-pill font-mono text-xs font-bold border whitespace-nowrap transition-colors ${
                    active
                      ? "bg-ink text-paper-white border-ink"
                      : soon
                        ? "bg-paper-white text-ink border-border opacity-70 hover:border-indigo hover:text-indigo"
                        : "bg-paper-white text-ink border-border hover:border-indigo hover:text-indigo"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                  {soon && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[9px] font-mono font-bold border ${
                        active
                          ? "bg-paper-white/15 text-paper-white border-paper-white/30"
                          : "bg-veil text-ink-muted border-border"
                      }`}
                    >
                      Soon
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {!isPortalTabLive(portalTab) && (
          <div className="mt-5 sm:mt-8 mb-10">
            <div className="relative overflow-hidden rounded-card-lg border border-border bg-paper-white p-10 sm:p-14 text-center">
              <div className="absolute -top-10 -right-10 w-48 h-48 rounded-full bg-halo/20 blur-2xl pointer-events-none" />
              <div className="relative z-10 space-y-3 max-w-md mx-auto">
                <MicroLabel dotColor="indigo">Coming soon</MicroLabel>
                <h2 className="font-display font-black text-2xl sm:text-3xl text-ink tracking-tight">
                  {PORTAL_TAB_LABEL[portalTab]}
                </h2>
                <p className="font-sans text-sm text-ink-secondary leading-relaxed">
                  Tab này tạm ẩn để tập trung vào <strong>Bài giảng</strong>.
                  Sẽ mở lại khi sẵn sàng.
                </p>
                <button
                  type="button"
                  onClick={() => selectPortalTab("videos")}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-pill bg-indigo text-paper-white font-mono text-xs font-bold border border-border hover:bg-royal"
                >
                  <Video className="w-4 h-4" />
                  Về Bài giảng
                </button>
              </div>
            </div>
          </div>
        )}

        {portalTab === "home" && isPortalTabLive("home") && (
        <>
        <div className="mt-5 sm:mt-8 mb-6 sm:mb-8">
          {activeNow ? (
            <div className="p-6 sm:p-8 rounded-card-lg bg-veil border border-indigo shadow-editorial relative overflow-hidden">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
                <div className="space-y-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-bold bg-ink text-halo border border-border whitespace-nowrap">
                      <span className="w-2 h-2 rounded-full bg-indigo animate-ping" />
                      Đang học
                    </span>
                    <span className="font-mono text-xs text-ink font-bold whitespace-nowrap">
                      Khối {activeNow.grade}
                    </span>
                  </div>

                  <h1 className="font-display font-black text-2xl sm:text-4xl text-ink tracking-tight">
                    {activeNow.name}
                  </h1>

                  <div className="flex flex-wrap items-center gap-4 text-xs font-sans text-ink font-medium">
                    <span className="flex items-center gap-1.5 whitespace-nowrap">
                      <Calendar className="w-4 h-4 text-ink shrink-0" />
                      {activeNow.schedule_day} ({activeNow.schedule_time})
                    </span>
                    <span className="flex items-center gap-1.5 whitespace-nowrap">
                      <GraduationCap className="w-4 h-4 text-ink shrink-0" />
                      TG: <strong>{activeNow.ta_name || "Thầy Tài"}</strong>
                    </span>
                    <span className="flex items-center gap-1.5 font-mono whitespace-nowrap">
                      <Clock className="w-4 h-4 text-ink shrink-0" />
                      {activeNow.schedule_status.nextSessionText}
                    </span>
                  </div>
                </div>

                <div className="shrink-0 flex items-center">
                  <div className="px-4 py-2.5 rounded-pill bg-paper-white border border-border font-mono text-xs font-bold text-ink flex items-center justify-center gap-2 whitespace-nowrap">
                    <Radio className="w-4 h-4 text-indigo animate-pulse shrink-0" />
                    <span>Ca đang mở</span>
                  </div>
                </div>
              </div>
            </div>
          ) : upcomingToday ? (
            <div className="p-6 sm:p-8 rounded-card-lg bg-paper-white border border-border relative overflow-hidden">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
                <div className="space-y-2">
                  <MicroLabel dotColor="orange">Hôm nay</MicroLabel>
                  <h1 className="font-display font-black text-2xl sm:text-3xl text-ink tracking-tight">
                    {upcomingToday.name}
                  </h1>
                  <p className="font-sans text-sm text-ink-secondary max-w-xl leading-relaxed">
                    {upcomingToday.schedule_status.readableStatus}
                    {" · "}
                    {upcomingToday.ta_name || "Thầy Tài"}
                  </p>
                </div>

                <div className="shrink-0">
                  <span className="inline-flex items-center gap-2 px-4 py-2 rounded-card-sm border border-border bg-veil font-mono text-xs font-bold text-indigo whitespace-nowrap">
                    <Clock className="w-4 h-4 shrink-0" />
                    <span>{upcomingToday.schedule_status.readableStatus}</span>
                  </span>
                </div>
              </div>
            </div>
          ) : primaryClass ? (
            <div className="p-6 sm:p-8 rounded-card-lg bg-paper-white border border-border relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-halo/15 rounded-full blur-2xl pointer-events-none" />

              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
                <div className="space-y-2">
                  <MicroLabel dotColor="lime">Ca kế tiếp</MicroLabel>
                  <h1 className="font-display font-black text-2xl sm:text-3xl text-ink tracking-tight">
                    {primaryClass.name}
                  </h1>
                  <p className="font-sans text-sm text-ink-secondary max-w-xl leading-relaxed">
                    {primaryClass.schedule_status.nextSessionText}. Làm bài tập trước khi đến lớp.
                  </p>
                </div>

                <div className="shrink-0">
                  <span className="inline-flex items-center gap-2 px-4 py-2 rounded-card-sm border border-border bg-veil font-mono text-xs font-bold text-ink whitespace-nowrap">
                    <Calendar className="w-4 h-4 text-indigo shrink-0" />
                    <span>{primaryClass.schedule_status.readableStatus}</span>
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-6 sm:p-8 rounded-card-lg bg-paper-white border border-border relative overflow-hidden">
              <div className="space-y-3">
                <MicroLabel dotColor="orange">Chưa xếp lớp</MicroLabel>
                <h1 className="font-display font-black text-2xl sm:text-3xl text-ink tracking-tight">
                  Xin chào, {profile?.full_name}
                </h1>
                <p className="font-sans text-sm text-ink-secondary max-w-xl leading-relaxed">
                  Bạn chưa được xếp vào lớp. Liên hệ Zalo{" "}
                  <strong className="whitespace-nowrap">096 122 36 80</strong> để được xếp lớp.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Quick Stats — bấm vào để mở tab tương ứng */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6 sm:mb-8">
          {[
            {
              label: "Lớp đang học",
              value: `${enrolledClasses.length} lớp`,
              sub: primaryClass?.name || "Chưa xếp lớp",
              icon: BookOpen,
              color: "text-indigo",
              tab: "classes" as PortalTab,
            },
            {
              label: "Điểm danh GPS",
              value: attendanceLoading
                ? "..."
                : activeAttendanceSessions.length > 0
                ? `${activeAttendanceSessions.filter((s) => s.has_checked_in).length}/${activeAttendanceSessions.length} ca`
                : "Chưa mở",
              sub:
                activeAttendanceSessions.length > 0
                  ? activeAttendanceSessions.some((s) => !s.has_checked_in)
                    ? "Có ca cần điểm danh!"
                    : "Đã điểm danh đủ"
                  : "Bán kính 200m",
              icon: MapPin,
              color:
                activeAttendanceSessions.some((s) => !s.has_checked_in)
                  ? "text-indigo font-bold animate-pulse"
                  : "text-ink",
              tab: "attendance" as PortalTab,
            },
            {
              label: "Bài tập",
              value: assignmentsLoading
                ? "..."
                : assignments.length > 0
                ? `${submittedCount}/${assignments.length} đã nộp`
                : "0 bài",
              sub:
                pendingCount > 0
                  ? `Còn ${pendingCount} bài`
                  : assignments.length > 0
                  ? "Đã nộp đủ"
                  : "Chưa có bài",
              icon: FileCheck2,
              color: pendingCount > 0 ? "text-indigo font-bold" : "text-ink",
              tab: "homework" as PortalTab,
            },
            {
              label: "Bài thi",
              value:
                examStats.total > 0
                  ? `${examStats.open}/${examStats.total} đề`
                  : "0 đề",
              sub:
                examStats.open > 0
                  ? "Có đề đang mở"
                  : examStats.total > 0
                    ? "Chưa có đề mở"
                    : "Phòng thi online",
              icon: ClipboardCheck,
              color: examStats.open > 0 ? "text-indigo font-bold" : "text-ink",
              tab: "exams" as PortalTab,
            },
          ].map((stat, idx) => {
            const Icon = stat.icon;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => selectPortalTab(stat.tab)}
                className="p-5 rounded-card bg-paper-white border border-border flex flex-col justify-between text-left hover:border-indigo transition-colors"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="font-mono text-[10px] font-bold text-ink-muted whitespace-nowrap">
                    {stat.label}
                  </span>
                  <Icon className={`w-4 h-4 ${stat.color}`} />
                </div>
                <div>
                  <span className="font-display font-extrabold text-2xl text-ink block truncate">
                    {stat.value}
                  </span>
                  <span className="font-sans text-xs text-ink-muted block mt-0.5 truncate">
                    {stat.sub}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Lối tắt nhanh tới Bài giảng */}
        <button
          type="button"
          onClick={() => selectPortalTab("videos")}
          className="w-full mb-2 p-4 sm:p-5 rounded-card bg-paper-white border border-border flex items-center justify-between gap-3 text-left hover:border-indigo transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-card-sm bg-veil border border-border flex items-center justify-center shrink-0">
              <Video className="w-5 h-5 text-indigo" />
            </span>
            <div className="min-w-0">
              <p className="font-display font-bold text-base text-ink">Bài giảng</p>
              <p className="font-sans text-xs text-ink-muted truncate">
                Xem RECORD theo chương · mở đề / đáp án / handout
              </p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-ink-muted shrink-0" />
        </button>
        </>
        )}

        {/* ======================================================== */}
        {/* SECTION: ĐIỂM DANH GPS ĐỘNG (TUẦN 3 - ADR-02, ADR-14)    */}
        {/* ======================================================== */}
        {portalTab === "attendance" && isPortalTabLive("attendance") && (
        <div id="portal-attendance" className="mt-5 sm:mt-8">
        {activeAttendanceSessions.length > 0 ? (
          <div className="space-y-4 mb-10 sm:mb-12">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display font-extrabold text-lg sm:text-xl text-ink flex items-center gap-2 min-w-0">
                <Radio className="w-5 h-5 text-indigo animate-pulse shrink-0" />
                <span className="truncate">
                  Điểm danh ({activeAttendanceSessions.length})
                </span>
              </h2>
              <span className="px-2.5 py-1 rounded-full text-[10px] sm:text-xs font-mono font-bold bg-halo/20 text-indigo border border-border shrink-0">
                200m
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5" data-clock={attendanceClock}>
              {activeAttendanceSessions.map((session) => {
                const remaining = getSessionRemainingTime(session.expires_at);
                const hasCheckedIn = session.has_checked_in;
                const record = session.student_record;
                const feedback = checkInMsg[session.id];
                const isCheckingIn = checkingInId === session.id;

                return (
                  <div
                    key={session.id}
                    className={`p-4 sm:p-6 rounded-card-lg border border-border flex flex-col justify-between transition-all ${
                      hasCheckedIn
                        ? "bg-paper-white"
                        : "bg-veil shadow-editorial ring-2 ring-halo"
                    }`}
                  >
                    <div>
                      {/* Card Header */}
                      <div className="flex items-center justify-between mb-3">
                        <MicroLabel dotColor={hasCheckedIn ? "lime" : "orange"}>
                          {session.class_name} · Khối {session.grade}
                        </MicroLabel>
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-pill bg-paper-white text-ink border border-border font-mono text-[11px] font-bold shadow-sm">
                          <Clock className="w-3.5 h-3.5 text-indigo shrink-0" />
                          Còn {remaining.display}
                        </span>
                      </div>

                      <h3 className="font-display font-black text-xl text-ink mb-2">
                        {session.class_name}
                      </h3>

                      <div className="space-y-1.5 text-xs font-sans text-ink-secondary mb-4">
                        <div className="flex items-center gap-2">
                          <GraduationCap className="w-4 h-4 text-ink-muted shrink-0" />
                          <span>
                            Người mở phiên: <strong className="text-ink">{session.opened_by_name}</strong>
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Navigation className="w-4 h-4 text-indigo shrink-0" />
                          <span>
                            Yêu cầu: Có mặt trong bán kính <strong>{session.radius_m}m</strong> quanh phòng học
                          </span>
                        </div>
                      </div>

                      {/* Thông báo kết quả / cảnh báo */}
                      {feedback && (
                        <div
                          className={`mb-4 p-3 rounded-card-sm border text-xs font-mono flex items-start gap-2 ${
                            feedback.type === "success"
                              ? "bg-halo/15 border-halo/40 text-ink"
                              : "bg-red-50 border-red-500 text-red-700"
                          }`}
                        >
                          {feedback.type === "success" ? (
                            <CheckCircle2 className="w-4 h-4 text-green-700 shrink-0 mt-0.5" />
                          ) : (
                            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                          )}
                          <div>
                            <p className="font-bold">{feedback.text}</p>
                            <p className="text-[11px] text-ink-muted mt-1">
                              Tọa độ GPS chỉ dùng để tính khoảng cách rồi bị hủy — không lưu trên máy chủ.
                            </p>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Card Footer / Action */}
                    <div className="pt-4 border-t border-border-subtle flex flex-col items-stretch gap-3">
                      {hasCheckedIn ? (
                        <div className="flex items-center justify-between w-full">
                          <div className="flex items-center gap-2">
                            {record?.status === "present" ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-pill bg-halo/20 text-indigo border border-border font-mono text-xs font-bold">
                                <Check className="w-3.5 h-3.5 stroke-[3]" />
                                {record.distance_m === 0
                                  ? "ĐÃ ĐIỂM DANH (Tại lớp)"
                                  : `ĐÃ ĐIỂM DANH (${formatDistance(record.distance_m)})`}
                              </span>
                            ) : record?.status === "out_of_range" ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-pill bg-amber-100 text-amber-900 border border-amber-300 font-mono text-xs font-bold">
                                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                                NGOÀI BÁN KÍNH ({formatDistance(record.distance_m)})
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-pill bg-gray-100 text-ink-muted border border-border-subtle font-mono text-xs font-bold">
                                HẾT HẠN
                              </span>
                            )}
                          </div>
                          {(record?.checked_at || record?.check_in_time) && (
                            <span className="font-mono text-[11px] text-ink-muted">
                              {new Date(
                                (record.checked_at || record.check_in_time)!
                              ).toLocaleTimeString("vi-VN", {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-3 w-full">
                          <button
                            disabled={isCheckingIn}
                            onClick={() => handleStudentCheckIn(session.id)}
                            className="w-full touch-target inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-pill bg-indigo hover:bg-royal text-paper-white font-mono text-sm font-bold border border-border shadow-editorial transition-all disabled:opacity-50"
                          >
                            {isCheckingIn ? (
                              <>
                                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                <span>Đang định vị GPS...</span>
                              </>
                            ) : (
                              <>
                                <Navigation className="w-5 h-5" />
                                <span>Điểm danh GPS ngay</span>
                              </>
                            )}
                          </button>

                          {/* Lựa chọn thay thế: Nhập mã PIN lớp học */}
                          <div className="pt-2 border-t border-border-subtle">
                            {!showPinInput[session.id] ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setShowPinInput((prev) => ({ ...prev, [session.id]: true }))
                                }
                                className="w-full touch-target text-center py-2.5 font-mono text-xs text-ink-muted hover:text-ink underline flex items-center justify-center gap-1.5 transition-colors"
                              >
                                <KeyRound className="w-4 h-4 text-indigo" />
                                <span>Có mã PIN bảng? Nhập + GPS</span>
                              </button>
                            ) : (
                              <div className="p-3 bg-veil rounded-card border border-border/40 space-y-3 animate-fadeIn">
                                <div className="flex items-center justify-between text-xs font-mono text-ink gap-2">
                                  <span className="font-bold flex items-center gap-1.5 min-w-0">
                                    <KeyRound className="w-4 h-4 text-indigo shrink-0" />
                                    <span className="truncate">PIN trên bảng</span>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setShowPinInput((prev) => ({ ...prev, [session.id]: false }))
                                    }
                                    className="touch-target flex items-center justify-center text-ink-muted hover:text-ink text-sm shrink-0"
                                    aria-label="Đóng PIN"
                                  >
                                    ✕
                                  </button>
                                </div>
                                <div className="flex items-stretch gap-2">
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    pattern="[0-9]*"
                                    maxLength={4}
                                    placeholder="8246"
                                    autoComplete="one-time-code"
                                    value={pinInputs[session.id] || ""}
                                    onChange={(e) => {
                                      const val = e.target.value.replace(/\D/g, "");
                                      setPinInputs((prev) => ({ ...prev, [session.id]: val }));
                                    }}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") {
                                        handleStudentPinCheckIn(session.id);
                                      }
                                    }}
                                    className="flex-1 min-h-[48px] px-3 py-3 rounded-pill border border-border bg-paper-white font-mono text-center tracking-[0.35em] text-lg font-black text-ink focus:outline-none"
                                  />
                                  <button
                                    type="button"
                                    disabled={
                                      isCheckingIn || (pinInputs[session.id] || "").length !== 4
                                    }
                                    onClick={() => handleStudentPinCheckIn(session.id)}
                                    className="touch-target px-5 py-3 rounded-pill bg-indigo text-white border border-indigo font-mono text-sm font-bold hover:bg-royal transition-colors disabled:opacity-50 shadow-xs"
                                  >
                                    {isCheckingIn ? "..." : "OK"}
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="p-8 text-center bg-paper-white rounded-card border border-border mb-10">
            <MapPin className="w-10 h-10 text-ink-muted mx-auto mb-2" />
            <h3 className="font-display font-bold text-base text-ink">
              Chưa có ca điểm danh
            </h3>
            <p className="font-sans text-sm text-ink-secondary mt-1">
              Khi Thầy / TA mở phiên GPS, bạn sẽ điểm danh tại đây (bán kính 200m).
            </p>
          </div>
        )}
        </div>
        )}

        <div
          id="portal-exams"
          className={
            portalTab === "exams" && isPortalTabLive("exams")
              ? "mt-5 sm:mt-8 mb-10 sm:mb-12"
              : "hidden"
          }
        >
          <ExamPanel
            onExamsLoaded={(exams) => {
              const open = exams.filter(
                (e) => !e.attempt?.is_submitted && new Date(e.opens_at) <= new Date()
              ).length;
              setExamStats({ total: exams.length, open });
            }}
          />
        </div>

        {portalTab === "videos" && isPortalTabLive("videos") && (
        <div id="portal-videos" className="mt-5 sm:mt-8 mb-10 sm:mb-12">
          <VideoLibrary
            initialVideoId={deepLinkVideoId}
            onPlayerOpenChange={setVideoPlayerOpen}
            onClearDeepLink={() => {
              setDeepLinkVideoId(null);
              if (typeof window !== "undefined") {
                const url = new URL(window.location.href);
                url.searchParams.delete("video");
                window.history.replaceState({}, "", url.pathname + url.search);
              }
            }}
          />
        </div>
        )}

        {portalTab === "homework" && isPortalTabLive("homework") && (
        <div id="portal-homework" className="space-y-4 mt-5 sm:mt-8 mb-10 sm:mb-12">
          <PortalSectionHeader
            label="Bài tập"
            title={`Bài tập (${assignments.length})`}
            description="Làm online, nộp trước hạn, xem điểm ngay."
            actions={
            <div className="inline-flex p-1 bg-veil rounded-card-sm border border-border self-stretch sm:self-auto font-mono text-xs overflow-x-auto max-w-full">
              <button
                onClick={() => setAssignmentFilter("all")}
                className={`touch-target px-3 py-2 rounded-card-sm font-bold transition-colors whitespace-nowrap ${
                  assignmentFilter === "all"
                    ? "bg-ink text-paper-white"
                    : "text-ink hover:text-indigo"
                }`}
              >
                Tất cả ({assignments.length})
              </button>
              <button
                onClick={() => setAssignmentFilter("pending")}
                className={`touch-target px-3 py-2 rounded-card-sm font-bold transition-colors whitespace-nowrap ${
                  assignmentFilter === "pending"
                    ? "bg-indigo text-paper-white"
                    : "text-ink hover:text-indigo"
                }`}
              >
                Cần làm ({pendingCount})
              </button>
              <button
                onClick={() => setAssignmentFilter("completed")}
                className={`touch-target px-3 py-2 rounded-card-sm font-bold transition-colors whitespace-nowrap ${
                  assignmentFilter === "completed"
                    ? "bg-halo/20 text-indigo"
                    : "text-ink hover:text-indigo"
                }`}
              >
                Đã nộp ({submittedCount})
              </button>
            </div>
            }
          />

          {assignmentsLoading ? (
            <div className="p-8 text-center bg-paper-white rounded-card border border-border font-mono text-xs text-ink-muted">
              Đang tải danh sách bài tập về nhà...
            </div>
          ) : filteredAssignments.length === 0 ? (
            <div className="p-8 text-center bg-paper-white rounded-card border border-border">
              <FileCheck2 className="w-10 h-10 text-ink-muted mx-auto mb-2" />
              <h3 className="font-display font-bold text-base text-ink">
                {assignmentFilter === "pending"
                  ? "Tuyệt vời! Bạn không còn bài tập nào chưa nộp"
                  : assignmentFilter === "completed"
                  ? "Bạn chưa nộp bài tập nào"
                  : "Chưa có bài tập nào được giao"}
              </h3>
              <p className="font-sans text-xs text-ink-secondary mt-1">
                Khi Thầy Tài hoặc Trợ giảng giao bài tập mới, thông tin deadline và phiếu trắc nghiệm sẽ hiển thị tại đây.
              </p>
              {assignmentFilter !== "all" && (
                <button
                  type="button"
                  onClick={() => setAssignmentFilter("all")}
                  className="mt-4 px-4 py-2 rounded-pill bg-indigo text-paper-white font-mono text-xs font-bold border border-border hover:bg-royal"
                >
                  Xem tất cả bài tập
                </button>
              )}
              {assignmentFilter === "all" && (
                <button
                  type="button"
                  onClick={() => selectPortalTab("videos")}
                  className="mt-4 px-4 py-2 rounded-pill bg-veil text-ink font-mono text-xs font-bold border border-border hover:border-indigo"
                >
                  Xem bài giảng
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5" data-clock={deadlineClock}>
              {filteredAssignments.map((a) => {
                const countdown = getDeadlineCountdown(a.deadline);
                const hasSubmitted = a.has_submitted;

                return (
                  <div
                    key={a.id}
                    className={`p-6 rounded-card border flex flex-col justify-between transition-transform duration-200 hover:-translate-y-1 ${
                      hasSubmitted
                        ? "bg-paper-white border-border"
                        : countdown.isUrgent
                        ? "bg-indigo/5 border-2 border-indigo"
                        : "bg-paper-white border-border"
                    }`}
                  >
                    <div>
                      {/* Top Badges */}
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <MicroLabel dotColor={a.grade === 12 ? "orange" : "lime"}>
                          {a.class_name} · K{a.grade}
                        </MicroLabel>

                        {hasSubmitted ? (
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="px-2.5 py-0.5 rounded-full font-mono text-[11px] font-bold bg-halo/20 text-indigo border border-border flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>
                                {a.submission?.score !== undefined ? `${a.submission.score}/10` : "Đã nộp"}
                              </span>
                            </span>
                            {a.submission?.is_late && (
                              <span className="px-2 py-0.5 rounded-full font-mono text-[10px] font-black bg-red-600 text-white shadow-sm whitespace-nowrap">
                                Trễ
                              </span>
                            )}
                            {a.submission?.total_attempts && a.submission.total_attempts > 1 && (
                              <span className="px-2 py-0.5 rounded-full font-mono text-[10px] font-bold bg-veil text-ink border border-border-subtle whitespace-nowrap">
                                {a.submission.total_attempts} lần
                              </span>
                            )}
                          </div>
                        ) : countdown.isExpired ? (
                          <span className="px-2.5 py-0.5 rounded-full font-mono text-[11px] font-bold bg-red-100 text-red-700 border border-red-300 flex items-center gap-1 whitespace-nowrap">
                            <Clock className="w-3.5 h-3.5 shrink-0" />
                            <span>Quá hạn</span>
                          </span>
                        ) : (
                          <span
                            className={`px-2.5 py-0.5 rounded-full font-mono text-[11px] font-bold border border-border flex items-center gap-1 ${
                              countdown.isUrgent
                                ? "bg-indigo text-paper-white animate-pulse"
                                : "bg-veil text-ink"
                            }`}
                          >
                            <Clock className="w-3.5 h-3.5" />
                            <span>{countdown.displayText}</span>
                          </span>
                        )}
                      </div>

                      {/* Title */}
                      <h3 className="font-display font-extrabold text-lg text-ink mb-2 leading-snug line-clamp-2">
                        {a.title}
                      </h3>

                      {/* Info lines */}
                      <div className="space-y-1.5 text-xs font-sans text-ink-secondary mb-4">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-indigo shrink-0" />
                          <span>
                            Quy mô: <strong className="text-ink">{a.total_questions} câu hỏi (3 dạng đề)</strong>
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4 text-ink-muted shrink-0" />
                          <span>
                            Hạn nộp:{" "}
                            <strong className="text-ink font-mono">
                              {formatDateTime(a.deadline)}
                            </strong>
                          </span>
                        </div>

                        {hasSubmitted && a.submission?.submitted_at && (
                          <div className="flex items-center gap-2 text-ink-muted font-mono text-[11px]">
                            <span>Đã nộp: {formatDateTime(a.submission.submitted_at)}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="pt-3 border-t border-border-subtle flex items-stretch gap-2">
                      {a.question_file_url && (
                        <a
                          href={a.question_file_url}
                          target="_blank"
                          rel="noreferrer"
                          className="touch-target px-3 py-3 rounded-card-sm border border-border bg-veil hover:bg-paper-white font-mono text-xs font-bold text-ink inline-flex items-center justify-center gap-1 transition-colors"
                          title="Mở đề bài PDF trong tab mới"
                        >
                          <FileText className="w-4 h-4" />
                          <span className="hidden sm:inline">Đề PDF</span>
                          <ExternalLink className="w-3 h-3 text-ink-muted sm:hidden" />
                        </a>
                      )}

                      {hasSubmitted ? (
                        <div className="flex-1 flex items-stretch gap-1.5">
                          <button
                            onClick={() => handleOpenAssignmentModal(a, false)}
                            className="flex-1 touch-target py-3 px-2.5 rounded-card-sm border border-border bg-paper-white hover:bg-veil font-mono text-xs font-bold text-ink inline-flex items-center justify-center gap-1 transition-colors"
                          >
                            <Eye className="w-4 h-4 text-ink" />
                            <span>Xem lại</span>
                          </button>
                          <button
                            onClick={() => handleOpenAssignmentModal(a, true)}
                            className="flex-1 touch-target py-3 px-2.5 rounded-card-sm border border-border bg-indigo text-paper-white hover:bg-royal font-mono text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors shadow-sm"
                            title="Làm lại bài tập để ôn luyện (chỉ lưu điểm lần đầu vào sổ điểm)"
                          >
                            <span>Luyện lại ↺</span>
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => handleOpenAssignmentModal(a, false)}
                          className={`flex-1 touch-target py-3.5 px-3 rounded-card-sm border border-border font-mono text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                            countdown.isExpired
                              ? "bg-red-600 text-paper-white hover:bg-red-700 shadow-sm"
                              : "bg-indigo text-paper-white hover:bg-royal shadow-sm"
                          }`}
                        >
                          <FileCheck2 className="w-4 h-4" />
                          <span>{countdown.isExpired ? "Nộp bù" : "Làm bài"}</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        )}

        {/* ======================================================== */}
        {/* SECTION: DANH SÁCH LỚP HỌC CỦA TÔI                       */}
        {/* ======================================================== */}
        {portalTab === "classes" && isPortalTabLive("classes") && (
        <div id="portal-classes" className="space-y-4 mt-5 sm:mt-8 mb-10 sm:mb-12">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display font-extrabold text-lg sm:text-xl text-ink flex items-center gap-2 min-w-0">
              <BookOpen className="w-5 h-5 text-indigo shrink-0" />
              <span className="whitespace-nowrap">Lớp của tôi ({enrolledClasses.length})</span>
            </h2>
          </div>

          {classesLoading ? (
            <div className="p-8 text-center bg-paper-white rounded-card border border-border font-mono text-xs text-ink-muted">
              Đang tải...
            </div>
          ) : enrolledClasses.length === 0 ? (
            <div className="p-8 text-center bg-paper-white rounded-card border border-border">
              <BookOpen className="w-10 h-10 text-ink-muted mx-auto mb-2" />
              <h3 className="font-display font-bold text-base text-ink">Chưa có lớp</h3>
              <p className="font-sans text-sm text-ink-secondary mt-1">
                Khi được xếp lớp, lịch học sẽ hiện tại đây.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {enrolledClasses.map((cls) => {
                const isNow = cls.schedule_status.status === "in_session";
                return (
                  <div
                    key={cls.enrollment_id}
                    className={`p-6 rounded-card border flex flex-col justify-between transition-transform duration-200 hover:-translate-y-1 ${
                      isNow
                        ? "bg-veil border border-border"
                        : "bg-paper-white border-border"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-3 gap-2">
                        <MicroLabel dotColor={cls.grade === 12 ? "orange" : "lime"}>
                          Khối {cls.grade}
                        </MicroLabel>
                        <span
                          className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-bold border border-border whitespace-nowrap ${
                            isNow
                              ? "bg-halo/20 text-indigo animate-pulse"
                              : "bg-veil text-ink"
                          }`}
                        >
                          {cls.schedule_status.readableStatus}
                        </span>
                      </div>

                      <h3 className="font-display font-extrabold text-lg text-ink mb-3 leading-snug">
                        {cls.name}
                      </h3>

                      <div className="space-y-2 text-xs font-sans text-ink-secondary mb-4">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-4 h-4 text-indigo shrink-0" />
                          <span className="font-medium text-ink">
                            {cls.schedule_day || "Lịch học linh hoạt"}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4 text-ink-muted shrink-0" />
                          <span>{cls.schedule_time || "Chưa xếp giờ"}</span>
                        </div>

                        <div className="flex items-center gap-2">
                          <GraduationCap className="w-4 h-4 text-ink-muted shrink-0" />
                          <span>
                            TA phụ trách:{" "}
                            <strong className="text-ink">
                              {cls.ta_name || "Thầy Tài & Trợ giảng"}
                            </strong>
                          </span>
                        </div>

                        {cls.ta_phone && (
                          <div className="font-mono text-[11px] text-ink-muted pl-6">
                            Hotline/Zalo TA: {cls.ta_phone}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-border-subtle flex items-center justify-between">
                      <span className="font-mono text-[11px] font-bold text-indigo">
                        {cls.schedule_status.nextSessionText}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        )}

      </div>

      {/* Footer */}
      <div className="max-w-7xl mx-auto w-full pt-8 mt-12 border-t border-border-subtle flex flex-col sm:flex-row items-center justify-between gap-4 font-mono text-xs text-ink-muted">
        <div>
          <span className="whitespace-nowrap">
            © 2026 Lớp Toán Thầy Tài
            {profile?.full_name ? ` · ${profile.full_name}` : ""}
          </span>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-indigo font-bold whitespace-nowrap">Cổng học sinh</span>
        </div>
      </div>

      {/* ======================================================== */}
      {/* MODAL: PHIẾU LÀM BÀI TRẮC NGHIỆM ONLINE                  */}
      {/* ======================================================== */}
      {selectedAssignment && (
        <div className="fixed inset-0 z-50 bg-ink/60 backdrop-blur-sm flex items-stretch sm:items-center justify-center p-0 sm:p-4">
          <div className="portal-modal-sheet w-full max-w-4xl max-h-[100dvh] sm:max-h-[92vh] flex flex-col bg-paper-white sm:rounded-card-lg border-0 sm:border border-border shadow-editorial overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header — sticky trên mobile */}
            <div className="p-3 sm:p-6 border-b border-border bg-veil flex items-start justify-between gap-3 shrink-0 pt-[max(0.75rem,env(safe-area-inset-top))]">
              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <MicroLabel dotColor="orange">
                    {selectedAssignment.class_name} · K{selectedAssignment.grade}
                  </MicroLabel>
                  {isReviewMode ? (
                    <span className="px-2 py-0.5 rounded-full font-mono text-[10px] font-bold bg-halo/20 text-indigo border border-border whitespace-nowrap">
                      Kết quả
                    </span>
                  ) : isPracticeRetry ? (
                    <span className="px-2 py-0.5 rounded-full font-mono text-[10px] font-bold bg-indigo text-paper-white border border-border whitespace-nowrap">
                      Luyện tập lần {(selectedAssignment.submission?.total_attempts || 1) + 1}
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full font-mono text-[10px] font-bold bg-paper-white text-ink border border-border whitespace-nowrap">
                      Đang làm
                    </span>
                  )}
                </div>
                <h2 className="font-display font-black text-lg sm:text-2xl text-ink leading-tight truncate">
                  {selectedAssignment.title}
                </h2>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {selectedAssignment.question_file_url && (
                  <a
                    href={selectedAssignment.question_file_url}
                    target="_blank"
                    rel="noreferrer"
                    className="touch-target px-3 py-2 rounded-card-sm border border-border bg-paper-white hover:bg-royal hover:text-paper-white transition-colors font-mono text-xs font-bold text-ink inline-flex items-center justify-center gap-1.5"
                  >
                    <FileText className="w-4 h-4" />
                    <span className="hidden sm:inline">Mở đề PDF ↗</span>
                    <span className="sm:hidden">PDF</span>
                  </a>
                )}

                <button
                  onClick={() => setSelectedAssignment(null)}
                  className="touch-target w-11 h-11 rounded-card-sm border border-border bg-paper-white hover:bg-ink hover:text-paper-white flex items-center justify-center transition-colors"
                  title="Đóng"
                  aria-label="Đóng"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 bg-paper">
              {modalDetailsLoading ? (
                <div className="py-16 text-center space-y-2">
                  <div className="w-8 h-8 border-2 border-indigo border-t-transparent rounded-full animate-spin mx-auto" />
                  <p className="font-mono text-xs text-ink-muted uppercase">
                    Đang tải chi tiết bài làm...
                  </p>
                </div>
              ) : isReviewMode ? (
                /* ======================================================== */
                /* VIEW MODE: KẾT QUẢ CHẤM ĐIỂM & REVIEW TỪNG CÂU          */
                /* ======================================================== */
                <div className="space-y-6">
                  {/* Result Score Card Bento */}
                  <div className="p-6 rounded-card bg-paper-white border border-border shadow-sm">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                      <div className="space-y-1">
                        <span className="font-mono text-xs font-bold uppercase tracking-wider text-ink-muted block">
                          ĐIỂM SỐ CHÍNH THỨC SỔ ĐIỂM (LẦN ĐẦU TIÊN)
                        </span>
                        <div className="flex items-baseline gap-2">
                          <span className="font-display font-black text-4xl text-ink">
                            {Number(
                              selectedAssignment.submission?.official_score ??
                                selectedAssignment.submission?.score ??
                                0
                            ).toFixed(2)}
                          </span>
                          <span className="font-display font-bold text-xl text-ink-muted">
                            / 10.0
                          </span>
                        </div>

                        <div className="pt-2 text-xs font-mono">
                          <span className="text-indigo font-bold">
                            Lượt xem hiện tại: Lần #{activeSubmission?.attempt_number || selectedReviewAttemptIdx + 1} —{" "}
                            {Number(activeSubmission?.score || 0).toFixed(2)} / 10.0
                          </span>
                          <span className="text-ink-muted block text-[11px] mt-0.5">
                            Đúng trọn vẹn:{" "}
                            <strong className="text-ink">
                              {activeSubmission?.correct_questions_count ??
                                activeSubmission?.correct_count ??
                                0}
                              /{totalQuestions}
                            </strong>{" "}
                            câu
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-col items-start sm:items-end gap-2 shrink-0">
                        {activeSubmission?.is_late ? (
                          <span className="px-3 py-1 rounded-full font-mono text-xs font-bold bg-red-600 text-white shadow-sm inline-flex items-center gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            ĐÃ NỘP TRỄ (Sau Deadline)
                          </span>
                        ) : (
                          <span className="px-3 py-1 rounded-full font-mono text-xs font-bold bg-halo/20 text-indigo border border-border inline-flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Đã nộp đúng hạn
                          </span>
                        )}

                        <span className="font-mono text-xs text-ink-muted">
                          Thời gian nộp: {formatDateTime(activeSubmission?.submitted_at)}
                        </span>

                        <button
                          type="button"
                          onClick={() => handleOpenAssignmentModal(selectedAssignment, true)}
                          className="mt-1 px-3 py-1.5 rounded-card-sm border border-border bg-indigo text-paper-white hover:bg-royal font-mono text-xs font-bold transition-all shadow-sm"
                        >
                          Luyện tập làm lại bài ↺
                        </button>
                      </div>
                    </div>

                    {/* Attempt Switcher Pills */}
                    {historyList.length > 1 && (
                      <div className="mt-4 pt-4 border-t border-border-subtle flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-bold uppercase text-ink">
                          Lịch sử các lần làm:
                        </span>
                        {historyList.map((att: any, idx: number) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setSelectedReviewAttemptIdx(idx)}
                            className={`px-3 py-1 rounded-pill font-mono text-xs font-bold border transition-colors ${
                              selectedReviewAttemptIdx === idx
                                ? "bg-indigo text-paper-white border-border shadow-sm"
                                : "bg-veil text-ink border-border-subtle hover:border-indigo"
                            }`}
                          >
                            Lần {att.attempt_number || idx + 1}{" "}
                            {idx === 0 ? "(Chính thức)" : "(Luyện tập)"}: {att.score}đ
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Filter tabs for review */}
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <span className="font-mono text-xs font-bold uppercase text-ink">
                      CHI TIẾT ĐÁP ÁN TỪNG CÂU ({totalQuestions} CÂU)
                    </span>

                    <div className="inline-flex p-1 bg-veil rounded-card-sm border border-border font-mono text-xs">
                      <button
                        onClick={() => setReviewFilter("all")}
                        className={`px-3 py-1 rounded-card-sm font-bold transition-colors ${
                          reviewFilter === "all"
                            ? "bg-ink text-paper-white"
                            : "text-ink hover:text-indigo"
                        }`}
                      >
                        Tất cả ({totalQuestions})
                      </button>
                      <button
                        onClick={() => setReviewFilter("incorrect")}
                        className={`px-3 py-1 rounded-card-sm font-bold transition-colors ${
                          reviewFilter === "incorrect"
                            ? "bg-red-500 text-paper-white"
                            : "text-ink hover:text-red-600"
                        }`}
                      >
                        Chưa đạt tối đa (
                        {
                          (activeSubmission?.details || []).filter(
                            (d: any) => !d.is_correct
                          ).length
                        }
                        )
                      </button>
                      <button
                        onClick={() => setReviewFilter("correct")}
                        className={`px-3 py-1 rounded-card-sm font-bold transition-colors ${
                          reviewFilter === "correct"
                            ? "bg-halo/20 text-indigo"
                            : "text-ink hover:text-indigo"
                        }`}
                      >
                        Đúng trọn vẹn (
                        {
                          (activeSubmission?.details || []).filter(
                            (d: any) => d.is_correct
                          ).length
                        }
                        )
                      </button>
                    </div>
                  </div>

                  {/* Chi tiết từng câu hỏi trong lượt làm đang xem */}
                  <div className="space-y-3">
                    {(activeSubmission?.details || []).map((item: any) => {
                      if (reviewFilter === "correct" && !item.is_correct) return null;
                      if (reviewFilter === "incorrect" && item.is_correct) return null;

                      const qData = doingQuestions.find((q) => q.id === item.question_id);
                      const isCorrect = item.is_correct;

                      return (
                        <div
                          key={item.question_id}
                          className={`p-4 rounded-card-md border-2 transition-all space-y-2.5 ${
                            isCorrect
                              ? "bg-paper-white border-halo/40"
                              : item.points_earned > 0
                              ? "bg-amber-50/60 border-amber-300"
                              : "bg-red-50/60 border-red-300"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono font-bold text-xs text-ink flex items-center gap-2">
                              <span>Câu {item.question_id}</span>
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  item.type === "trac_nghiem"
                                    ? "bg-blue-100 text-blue-800"
                                    : item.type === "dung_sai"
                                    ? "bg-purple-100 text-purple-800"
                                    : "bg-emerald-100 text-emerald-800"
                                }`}
                              >
                                {item.type === "trac_nghiem"
                                  ? "Trắc nghiệm"
                                  : item.type === "dung_sai"
                                  ? "Đúng/Sai 4 ý"
                                  : "Trả lời ngắn"}
                              </span>
                            </span>

                            <span
                              className={`px-2 py-0.5 rounded text-xs font-mono font-bold border ${
                                isCorrect
                                  ? "bg-halo/20 text-indigo border-border"
                                  : item.points_earned > 0
                                  ? "bg-amber-100 text-amber-900 border-amber-300"
                                  : "bg-red-100 text-red-700 border-red-300"
                              }`}
                            >
                              +{Number(item.points_earned || 0).toFixed(2)}đ / {item.points_max}đ
                            </span>
                          </div>

                          {qData && (
                            <>
                              <MathText
                                content={qData.content}
                                className="font-sans text-xs text-ink leading-relaxed"
                                as="p"
                              />
                              {(item.image_url || qData.image_url) && (
                                <div className="my-2.5 flex justify-center">
                                  <div
                                    onClick={() => setZoomImageUrl(item.image_url || qData.image_url!)}
                                    className="group relative cursor-zoom-in max-w-full inline-block bg-white p-2 rounded-card-sm border border-border-subtle shadow-sm hover:border-indigo transition-all"
                                    title="Bấm để phóng to xem chi tiết"
                                  >
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={item.image_url || qData.image_url}
                                      alt={`Hình vẽ câu ${item.question_id}`}
                                      className="max-h-56 w-auto object-contain mx-auto rounded"
                                    />
                                    <span className="absolute bottom-1 right-1 bg-ink/75 text-paper-white text-[9px] font-mono px-1.5 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 pointer-events-none">
                                      🔍 Phóng to
                                    </span>
                                  </div>
                                </div>
                              )}
                            </>
                          )}

                          {/* Chi tiết loại 1: Trắc nghiệm */}
                          {item.type === "trac_nghiem" && (
                            <div className="space-y-1.5 pt-1">
                              {qData?.options && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  {(["A", "B", "C", "D"] as const).map((opt) => {
                                    const optText = qData.options?.[opt];
                                    if (!optText) return null;
                                    const isChosen = item.student_answer === opt;
                                    const isTarget = item.correct_answer === opt;

                                    let boxClass =
                                      "p-2.5 rounded-card-sm border text-xs font-mono flex items-center justify-between";
                                    if (isTarget) {
                                      boxClass += " bg-emerald-100 border-emerald-400 font-bold text-emerald-900";
                                    } else if (isChosen && !isCorrect) {
                                      boxClass += " bg-red-100 border-red-400 font-bold text-red-900 line-through";
                                    } else {
                                      boxClass += " bg-paper-white border-border-subtle text-ink-muted";
                                    }

                                    return (
                                      <div key={opt} className={boxClass}>
                                        <div className="flex items-baseline gap-1 mr-2 text-left">
                                          <strong className="shrink-0">{opt}.</strong>{" "}
                                          <MathText content={optText} />
                                        </div>
                                        {isTarget ? (
                                          <span className="text-emerald-700 font-bold text-[11px] shrink-0">
                                            Đáp án đúng ✓
                                          </span>
                                        ) : isChosen ? (
                                          <span className="text-red-600 font-bold text-[11px] shrink-0">
                                            Bạn chọn ✗
                                          </span>
                                        ) : null}
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          )}

                          {/* Chi tiết loại 2: Đúng/Sai 4 ý */}
                          {item.type === "dung_sai" && (
                            <div className="space-y-2 pt-1 font-mono text-xs">
                              <div className="text-[11px] text-ink-muted">
                                Số ý trả lời đúng:{" "}
                                <strong className="text-ink">{item.tf_correct_count} / 4 ý</strong> ·{" "}
                                <span>* Barem Bộ GD&ĐT: 1 ý = 0.1đ | 2 ý = 0.25đ | 3 ý = 0.50đ | 4 ý = 1.00đ</span>
                              </div>

                              <div className="space-y-1.5">
                                {(item.tf_details || []).map((sub: any) => (
                                  <div
                                    key={sub.sub_id}
                                    className={`p-2.5 rounded border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                                      sub.is_sub_correct
                                        ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                                        : "bg-red-50 border-red-200 text-red-900"
                                    }`}
                                  >
                                    <div className="font-sans text-xs flex items-baseline gap-1 text-left mr-2">
                                      <strong className="shrink-0">{sub.sub_id})</strong>{" "}
                                      <MathText content={sub.content} />
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0 font-mono text-xs">
                                      <span>
                                        Bạn chọn:{" "}
                                        <strong className={sub.is_sub_correct ? "text-emerald-700" : "text-red-600"}>
                                          {sub.student_choice === null
                                            ? "(Chưa chọn)"
                                            : sub.student_choice
                                            ? "ĐÚNG"
                                            : "SAI"}
                                        </strong>
                                      </span>
                                      {!sub.is_sub_correct && (
                                        <span className="text-emerald-700 font-bold">
                                          (Đ/a: {sub.correct_choice ? "ĐÚNG" : "SAI"})
                                        </span>
                                      )}
                                      <span className="font-bold">
                                        {sub.is_sub_correct ? "✓" : "✗"}
                                      </span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Chi tiết loại 3: Trả lời ngắn */}
                          {item.type === "tra_loi_ngan" && (
                            <div className="p-3 rounded bg-paper-white border border-border-subtle font-mono text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <div>
                                Bạn đã nhập:{" "}
                                <strong className={isCorrect ? "text-emerald-700" : "text-red-600"}>
                                  &quot;<MathText content={item.student_answer || "(Bỏ trống)"} />&quot;
                                </strong>
                              </div>
                              <div className="text-emerald-700 flex items-center gap-1">
                                Đáp án mẫu: <strong>&quot;<MathText content={item.correct_answer} />&quot;</strong>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                /* ======================================================== */
                /* DOING MODE: GIAO DIỆN LÀM BÀI TRỰC TUYẾN (AZOTA / QUIZIZZ)*/
                /* ======================================================== */
                <div className="space-y-6">
                  {/* Cảnh báo nộp trễ nếu quá deadline */}
                  {countdown.isExpired && (
                    <div className="p-4 rounded-card-md bg-red-100 border-2 border-red-500 text-red-900 text-xs font-mono flex items-center gap-3 font-bold animate-pulse shadow-sm">
                      <AlertTriangle className="w-6 h-6 text-red-600 shrink-0" />
                      <div>
                        <span className="block uppercase tracking-wider text-sm">
                          CẢNH BÁO: ĐÃ QUÁ HẠN CHÓT NỘP BÀI!
                        </span>
                        <span className="font-normal font-sans text-xs">
                          Hạn chót là: {formatDateTime(selectedAssignment.deadline)}. Hệ thống vẫn cho phép bạn làm và nộp bài, nhưng bài làm sẽ được ghi nhận là ĐÃ NỘP TRỄ.
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Thông báo chế độ luyện tập */}
                  {isPracticeRetry && (
                    <div className="p-3.5 rounded-card-md bg-halo/20 border border-border text-ink text-xs font-mono flex items-center gap-2.5">
                      <Sparkles className="w-5 h-5 text-indigo shrink-0" />
                      <div>
                        <strong className="block uppercase">Chế độ luyện tập ôn thi</strong>
                        <span>
                          Bạn đang làm bài ôn tập lượt thứ {(selectedAssignment.submission?.total_attempts || 1) + 1}. Điểm chính thức lưu vào sổ điểm vẫn giữ nguyên là Lần 1: {selectedAssignment.submission?.score} điểm.
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Toolbar Tiến độ & Điều hướng câu hỏi Azota Style */}
                  <div className="p-4 rounded-card bg-paper-white border border-border space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-ink uppercase">
                            Tiến độ làm bài: {answeredCount}/{totalQuestions} câu
                          </span>
                          <span className="font-mono text-xs text-indigo font-bold">
                            ({progressPercent}%)
                          </span>
                        </div>
                        <div className="w-full sm:w-64 bg-veil h-2 rounded-full border border-border overflow-hidden">
                          <div
                            className="bg-indigo h-full transition-all duration-300"
                            style={{ width: `${progressPercent}%` }}
                          />
                        </div>
                      </div>

                      {/* Filter tabs */}
                      <div className="inline-flex p-1 bg-veil rounded-card-sm border border-border font-mono text-xs self-start sm:self-auto">
                        <button
                          onClick={() => setQuestionFilter("all")}
                          className={`px-2.5 py-1 rounded-card-sm font-bold transition-colors ${
                            questionFilter === "all"
                              ? "bg-ink text-paper-white"
                              : "text-ink hover:text-indigo"
                          }`}
                        >
                          Tất cả ({totalQuestions})
                        </button>
                        <button
                          onClick={() => setQuestionFilter("unanswered")}
                          className={`px-2.5 py-1 rounded-card-sm font-bold transition-colors ${
                            questionFilter === "unanswered"
                              ? "bg-indigo text-paper-white"
                              : "text-ink hover:text-indigo"
                          }`}
                        >
                          Chưa làm ({unansweredCount})
                        </button>
                        <button
                          onClick={() => setQuestionFilter("answered")}
                          className={`px-2.5 py-1 rounded-card-sm font-bold transition-colors ${
                            questionFilter === "answered"
                              ? "bg-halo/20 text-indigo"
                              : "text-ink hover:text-indigo"
                          }`}
                        >
                          Đã làm ({answeredCount})
                        </button>
                      </div>
                    </div>

                    {/* Dải số câu hỏi nhảy nhanh (Quick Jump Numbers) */}
                    <div className="pt-2 border-t border-border-subtle flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono text-[11px] text-ink-muted uppercase mr-1">
                        Câu:
                      </span>
                      {doingQuestions.map((q) => {
                        const isAns = isQuestionAnswered(q, currentAnswers[q.id]);
                        return (
                          <a
                            key={q.id}
                            href={`#q-${q.id}`}
                            className={`w-7 h-7 rounded text-xs font-mono font-bold flex items-center justify-center border transition-all ${
                              isAns
                                ? "bg-halo/20 text-indigo border-border font-black shadow-sm"
                                : "bg-veil/80 text-ink-muted border-border-subtle hover:border-indigo hover:text-ink"
                            }`}
                            title={`Câu ${q.id} (${isAns ? "Đã làm" : "Chưa làm"})`}
                          >
                            {q.id}
                          </a>
                        );
                      })}
                    </div>
                  </div>

                  {/* Danh Sách Câu Hỏi Trực Quan Dạng Bài Tập Trực Tuyến */}
                  <div className="space-y-5">
                    {doingQuestions.map((q) => {
                      const isAns = isQuestionAnswered(q, currentAnswers[q.id]);
                      if (questionFilter === "unanswered" && isAns) return null;
                      if (questionFilter === "answered" && !isAns) return null;

                      return (
                        <div
                          key={q.id}
                          id={`q-${q.id}`}
                          className={`p-5 rounded-card-md border-2 transition-all space-y-4 ${
                            isAns
                              ? "bg-paper-white border-border shadow-sm"
                              : "bg-paper-white/90 border-border/40"
                          }`}
                        >
                          {/* Header câu hỏi */}
                          <div className="flex items-center justify-between border-b border-border-subtle pb-2.5">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-extrabold text-sm text-ink bg-veil px-2.5 py-1 rounded border border-border">
                                CÂU {q.id}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold ${
                                  q.type === "trac_nghiem"
                                    ? "bg-blue-100 text-blue-800"
                                    : q.type === "dung_sai"
                                    ? "bg-purple-100 text-purple-800"
                                    : "bg-emerald-100 text-emerald-800"
                                }`}
                              >
                                {q.type === "trac_nghiem"
                                  ? "Trắc nghiệm 1 lựa chọn"
                                  : q.type === "dung_sai"
                                  ? "Đúng / Sai 4 ý"
                                  : "Trả lời ngắn"}
                              </span>
                            </div>

                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs text-indigo font-bold">
                                {q.points} điểm
                              </span>
                              {isAns ? (
                                <span className="font-mono text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-300 flex items-center gap-1">
                                  <Check className="w-3 h-3" /> Đã làm
                                </span>
                              ) : (
                                <span className="font-mono text-[11px] text-ink-muted bg-veil px-2 py-0.5 rounded border border-border-subtle">
                                  Chưa xong
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Nội dung câu hỏi */}
                          <div className="font-sans text-sm font-medium text-ink leading-relaxed">
                            <MathText content={q.content} as="div" />
                          </div>

                          {/* Hình vẽ / Bảng biến thiên / Đồ thị đính kèm */}
                          {q.image_url && (
                            <div className="my-2.5 flex justify-center">
                              <div
                                onClick={() => setZoomImageUrl(q.image_url!)}
                                className="group relative cursor-zoom-in max-w-full inline-block bg-white p-2 rounded-card-sm border border-border-subtle shadow-sm hover:border-indigo transition-all"
                                title="Bấm để phóng to xem chi tiết"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={q.image_url}
                                  alt={`Hình vẽ câu ${q.id}`}
                                  className="max-h-64 sm:max-h-72 w-auto object-contain mx-auto rounded"
                                />
                                <span className="absolute bottom-1.5 right-1.5 bg-ink/80 text-paper-white text-[10px] font-mono px-2 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 pointer-events-none">
                                  🔍 Phóng to
                                </span>
                              </div>
                            </div>
                          )}

                          {/* Form trả lời: Loại 1 - Trắc nghiệm (Radio buttons) */}
                          {q.type === "trac_nghiem" && q.options && (
                            <div className="grid grid-cols-1 gap-2.5 pt-1">
                              {(["A", "B", "C", "D"] as const).map((optKey) => {
                                const optText = q.options?.[optKey];
                                if (!optText) return null;
                                const isSelected =
                                  currentAnswers[q.id]?.selected_answer === optKey;

                                return (
                                  <button
                                    type="button"
                                    key={optKey}
                                    onClick={() => handleSelectMCQ(q.id, optKey)}
                                    className={`min-h-[52px] p-3.5 rounded-card-sm border-2 cursor-pointer flex items-center gap-3 transition-all text-left w-full ${
                                      isSelected
                                        ? "bg-indigo/10 border-indigo shadow-sm font-semibold text-ink"
                                        : "bg-veil/30 border-border-subtle hover:border-indigo hover:bg-paper-white text-ink"
                                    }`}
                                  >
                                    <div
                                      className={`w-8 h-8 rounded-full border-2 flex items-center justify-center font-mono text-sm font-bold shrink-0 transition-colors ${
                                        isSelected
                                          ? "border-indigo bg-indigo text-paper-white"
                                          : "border-border/50 bg-paper-white text-ink"
                                      }`}
                                    >
                                      {optKey}
                                    </div>
                                    <div className="font-sans text-sm leading-normal">
                                      <MathText content={optText} />
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {/* Form trả lời: Loại 2 - Đúng / Sai 4 ý (Toggle Buttons) */}
                          {q.type === "dung_sai" && (
                            <div className="space-y-2 pt-1">
                              <div className="text-[11px] font-mono text-ink-muted flex items-center justify-between pb-1 border-b border-border-subtle">
                                <span>Xét tính ĐÚNG hoặc SAI cho từng ý:</span>
                                <span className="italic">
                                  * Chuẩn Bộ GD&ĐT: 1 ý = 0.1đ | 2 ý = 0.25đ | 3 ý = 0.50đ | 4 ý = 1.00đ
                                </span>
                              </div>

                              {(q.sub_questions || []).map((sub) => {
                                const choice =
                                  currentAnswers[q.id]?.sub_answers?.[sub.sub_id] ?? null;

                                return (
                                  <div
                                    key={sub.sub_id}
                                    className="p-3 rounded-card-sm border border-border-subtle bg-veil/30 hover:bg-paper-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
                                  >
                                    <div className="font-sans text-xs text-ink leading-relaxed flex items-baseline gap-1 mr-2 text-left">
                                      <strong className="font-mono text-indigo mr-1.5 shrink-0">
                                        {sub.sub_id})
                                      </strong>
                                      <MathText content={sub.content} />
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0 self-stretch sm:self-auto w-full sm:w-auto">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleToggleTrueFalse(q.id, sub.sub_id, true)
                                        }
                                        className={`flex-1 sm:flex-initial min-h-[44px] px-4 py-2.5 rounded-pill font-mono text-sm font-bold border transition-all ${
                                          choice === true
                                            ? "bg-emerald-600 text-white border-emerald-700 shadow-sm"
                                            : "bg-paper-white text-ink border-border-subtle hover:border-emerald-600 hover:text-emerald-700"
                                        }`}
                                      >
                                        ĐÚNG {choice === true && "✓"}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleToggleTrueFalse(q.id, sub.sub_id, false)
                                        }
                                        className={`flex-1 sm:flex-initial min-h-[44px] px-4 py-2.5 rounded-pill font-mono text-sm font-bold border transition-all ${
                                          choice === false
                                            ? "bg-red-600 text-white border-red-700 shadow-sm"
                                            : "bg-paper-white text-ink border-border-subtle hover:border-red-600 hover:text-red-700"
                                        }`}
                                      >
                                        SAI {choice === false && "✓"}
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {/* Form trả lời: Loại 3 - Trả lời ngắn (Text Input) */}
                          {q.type === "tra_loi_ngan" && (
                            <div className="pt-1 space-y-1.5">
                              <label className="block font-mono text-[11px] font-bold uppercase text-ink-muted">
                                Nhập câu trả lời ngắn:
                              </label>
                              <div className="relative max-w-md">
                                <input
                                  type="text"
                                  value={currentAnswers[q.id]?.selected_answer || ""}
                                  onChange={(e) =>
                                    handleChangeShortAnswer(q.id, e.target.value)
                                  }
                                  placeholder="Nhập số hoặc chữ (vd: 3, -1.5)"
                                  className="w-full min-h-[48px] px-3.5 py-3 rounded-card-sm border border-border bg-paper-white font-mono text-base font-bold text-ink focus:outline-none focus:border-indigo transition-colors"
                                />
                              </div>
                              <p className="font-sans text-[11px] text-ink-muted">
                                * Hệ thống tự động chuẩn hóa khoảng trắng và viết thường khi chấm điểm.
                              </p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Sticky Footer — safe-area cho iPhone */}
            <div className="p-3 sm:p-5 border-t border-border bg-veil flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              {isReviewMode ? (
                <div className="w-full flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <span className="font-mono text-xs text-ink-muted text-center sm:text-left">
                    Điểm lần 1 đã lưu vào sổ điểm
                  </span>
                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    <button
                      onClick={() => handleOpenAssignmentModal(selectedAssignment, true)}
                      className="flex-1 touch-target px-4 py-3 rounded-card-sm border border-border bg-indigo text-paper-white hover:bg-royal font-mono text-xs font-bold uppercase transition-colors shadow-sm"
                    >
                      Luyện lại ↺
                    </button>
                    <button
                      onClick={() => setSelectedAssignment(null)}
                      className="touch-target px-4 py-3 rounded-card-sm border border-border-subtle bg-paper-white hover:bg-veil font-mono text-xs font-bold uppercase text-ink transition-colors"
                    >
                      Đóng
                    </button>
                  </div>
                </div>
              ) : (
                <div className="w-full flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <div className="text-center sm:text-left">
                    <span className="font-mono text-xs font-bold text-ink block">
                      {answeredCount}/{totalQuestions} câu
                    </span>
                    {unansweredCount > 0 ? (
                      <span className="font-mono text-[11px] text-indigo block">
                        Còn {unansweredCount} câu chưa làm
                      </span>
                    ) : (
                      <span className="font-mono text-[11px] text-emerald-700 font-bold block">
                        ✓ Đã trả lời đủ
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    {answeredCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm("Bạn có chắc muốn xóa tất cả câu trả lời đã điền?")) {
                            const cleared: { [qId: number]: StudentQuestionAnswer } = {};
                            for (const q of doingQuestions) {
                              if (q.type === "dung_sai") {
                                cleared[q.id] = {
                                  question_id: q.id,
                                  sub_answers: { a: null, b: null, c: null, d: null },
                                };
                              } else {
                                cleared[q.id] = {
                                  question_id: q.id,
                                  selected_answer: "",
                                };
                              }
                            }
                            setCurrentAnswers(cleared);
                          }
                        }}
                        className="touch-target px-3 py-3 rounded-card-sm border border-border bg-paper-white hover:bg-veil font-mono text-xs text-ink-muted hover:text-ink transition-colors"
                      >
                        Xóa
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setSubmitConfirmOpen(true)}
                      disabled={answeredCount === 0 || isSubmitting}
                      className="flex-1 touch-target sm:flex-initial px-6 py-3.5 rounded-card-sm border border-border bg-indigo text-paper-white hover:bg-royal font-mono text-sm font-bold uppercase tracking-wider disabled:opacity-50 disabled:cursor-not-allowed shadow-editorial transition-all flex items-center justify-center gap-2"
                    >
                      <Send className="w-4 h-4" />
                      <span>Nộp bài</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* SUBMIT CONFIRMATION MODAL                                */}
      {/* ======================================================== */}
      {submitConfirmOpen && selectedAssignment && (
        <div className="fixed inset-0 z-[60] bg-ink/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md bg-paper-white rounded-t-card-lg sm:rounded-card-lg border border-border shadow-editorial p-5 sm:p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <div className="flex items-center gap-2 text-indigo">
              <AlertCircle className="w-6 h-6 shrink-0" />
              <h3 className="font-display font-extrabold text-lg text-ink">
                Xác nhận nộp bài?
              </h3>
            </div>

            <p className="font-sans text-sm text-ink-secondary leading-relaxed">
              Bạn đã trả lời <strong>{answeredCount}/{totalQuestions}</strong> câu hỏi.
              {unansweredCount > 0 && (
                <span className="text-indigo block mt-1 font-semibold">
                  Còn {unansweredCount} câu chưa làm sẽ bị 0 điểm.
                </span>
              )}
            </p>

            {countdown.isExpired && (
              <div className="p-3 rounded bg-red-50 border border-red-300 text-red-800 text-xs font-mono font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
                <span>Nộp muộn — hệ thống đánh dấu NỘP TRỄ.</span>
              </div>
            )}

            {isPracticeRetry && (
              <div className="p-3 rounded bg-amber-50 border border-amber-300 text-amber-900 text-xs font-mono">
                Điểm sổ điểm vẫn là lần 1:{" "}
                <strong>{selectedAssignment.submission?.score} điểm</strong>. Lần này chỉ ôn luyện.
              </div>
            )}

            <p className="font-sans text-xs text-ink-muted">
              Sau khi nộp, hệ thống chấm điểm ngay theo barem Bộ GD&ĐT.
            </p>

            {submitError && (
              <div className="p-3 rounded-card-sm bg-red-100 border border-red-300 text-red-700 font-mono text-xs">
                {submitError}
              </div>
            )}

            <div className="flex items-stretch gap-3 pt-1">
              <button
                type="button"
                onClick={() => setSubmitConfirmOpen(false)}
                disabled={isSubmitting}
                className="flex-1 touch-target px-4 py-3.5 rounded-card-sm border border-border bg-veil hover:bg-paper-white font-mono text-sm font-bold text-ink transition-colors"
              >
                Làm tiếp
              </button>
              <button
                type="button"
                onClick={handleSubmitAssignment}
                disabled={isSubmitting}
                className="flex-1 touch-target px-5 py-3.5 rounded-card-sm border border-border bg-indigo text-paper-white hover:bg-royal font-mono text-sm font-bold uppercase transition-all shadow-sm flex items-center justify-center gap-2"
              >
                {isSubmitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-paper-white border-t-transparent rounded-full animate-spin" />
                    <span>Đang chấm...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Nộp bài</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom nav — mobile; ẩn khi modal bài tập / player video */}
      {!selectedAssignment && !videoPlayerOpen && (
        <nav
          className="sm:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border bg-paper-white/95 backdrop-blur-md portal-bottom-nav shadow-[0_-4px_24px_rgb(25_24_44_/6%)]"
          aria-label="Điều hướng cổng học sinh"
        >
          <div className="grid grid-cols-5 max-w-lg mx-auto">
            {(
              [
                { tab: "videos" as const, label: "Bài giảng", icon: Video },
                {
                  tab: "attendance" as const,
                  label: "Điểm danh",
                  icon: MapPin,
                },
                { tab: "exams" as const, label: "Kiểm tra", icon: ClipboardCheck },
                {
                  tab: "homework" as const,
                  label: "Bài tập",
                  icon: FileCheck2,
                },
                { tab: "classes" as const, label: "Lớp", icon: BookOpen },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = portalTab === item.tab;
              const soon = !isPortalTabLive(item.tab);
              return (
                <button
                  key={item.tab}
                  type="button"
                  onClick={() => selectPortalTab(item.tab)}
                  className={`relative flex flex-col items-center justify-center gap-0.5 py-2 min-h-[56px] transition-colors ${
                    active
                      ? "text-indigo"
                      : soon
                        ? "text-ink-muted/70 active:text-indigo"
                        : "text-ink-muted active:text-indigo"
                  }`}
                >
                  <Icon className="w-5 h-5" strokeWidth={active ? 2.5 : 2} />
                  <span className="font-mono text-[10px] font-bold leading-tight">
                    {item.label}
                  </span>
                  {soon && (
                    <span className="font-mono text-[8px] font-bold uppercase tracking-wide text-ink-muted">
                      Soon
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* Lightbox phóng to ảnh câu hỏi */}
      {zoomImageUrl && (
        <div
          className="fixed inset-0 z-[100] bg-ink/80 backdrop-blur-sm flex items-center justify-center p-4 cursor-zoom-out animate-fadeIn"
          onClick={() => setZoomImageUrl(null)}
        >
          <div
            className="relative max-w-4xl max-h-[90vh] bg-white p-3 rounded-card border border-border shadow-editorial"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setZoomImageUrl(null)}
              className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-indigo text-white border border-border flex items-center justify-center font-bold hover:scale-110 transition-transform shadow-sm"
              title="Đóng"
            >
              ✕
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={zoomImageUrl}
              alt="Chi tiết hình vẽ"
              className="max-h-[82vh] max-w-full object-contain mx-auto rounded"
            />
          </div>
        </div>
      )}
    </div>
  );
}
