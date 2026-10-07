/**
 * Module xử lý nghiệp vụ Bài Tập Về Nhà (BTVN)
 * Tuân thủ ADR-18:
 * - 3 Loại câu hỏi: trắc nghiệm (radio), đúng/sai 4 ý (toggle), trả lời ngắn (text input).
 * - Chấm điểm câu Đúng/Sai theo chuẩn Bộ Giáo Dục & Đào Tạo:
 *   + Đúng 1 ý: 0.1 x điểm câu (0.1 điểm với câu 1.0)
 *   + Đúng 2 ý: 0.25 x điểm câu (0.25 điểm với câu 1.0)
 *   + Đúng 3 ý: 0.50 x điểm câu (0.50 điểm với câu 1.0)
 *   + Đúng 4 ý: 1.00 x điểm câu (1.00 điểm với câu 1.0)
 * - Trả lời ngắn: Chuẩn hóa trim + lowercase trước khi so sánh.
 * - Hỗ trợ nộp nhiều lần: lưu lịch sử từng lần, NHƯNG chỉ lấy điểm Lần đầu tiên (Attempt 1) làm điểm chính thức.
 */

export type QuestionType = "trac_nghiem" | "dung_sai" | "tra_loi_ngan";

export interface TrueFalseSubQuestion {
  sub_id: "a" | "b" | "c" | "d";
  content: string;
  correct_answer: boolean; // true = Đúng, false = Sai
}

export interface HomeworkQuestion {
  id: number;
  type: QuestionType;
  content: string;
  image_url?: string; // URL hoặc Base64 data URI của hình vẽ, đồ thị, bảng biến thiên
  options?: {
    A?: string;
    B?: string;
    C?: string;
    D?: string;
  };
  sub_questions?: TrueFalseSubQuestion[];
  correct_answer?: string; // "A"|"B"|"C"|"D" cho trac_nghiem hoặc chuỗi text cho tra_loi_ngan
  points: number;
  needs_review?: boolean; // Cần giáo viên rà soát / điền tay đáp án hoặc phương án
}

export interface StudentQuestionAnswer {
  question_id: number;
  selected_answer?: string; // cho trac_nghiem hoặc tra_loi_ngan
  sub_answers?: {
    a?: boolean | null;
    b?: boolean | null;
    c?: boolean | null;
    d?: boolean | null;
  };
}

export interface QuestionGradingDetail {
  question_id: number;
  type: QuestionType;
  points_max: number;
  points_earned: number;
  is_correct: boolean; // Đúng trọn vẹn câu
  student_answer?: string;
  correct_answer?: string;
  image_url?: string; // Hình ảnh đính kèm theo câu hỏi nếu có
  // Chi tiết cho câu đúng/sai:
  tf_details?: {
    sub_id: "a" | "b" | "c" | "d";
    content: string;
    student_choice: boolean | null;
    correct_choice: boolean;
    is_sub_correct: boolean;
  }[];
  tf_correct_count?: number; // Số ý đúng trong 4 ý (0..4)
}

export interface GradingResult {
  score: number; // Điểm quy đổi trên thang 10.0
  raw_score: number; // Điểm thô theo tổng điểm các câu
  max_raw_score: number;
  total_questions: number;
  correct_questions_count: number;
  details: QuestionGradingDetail[];
}

/**
 * Tính điểm cho câu Đúng/Sai 4 ý theo chuẩn Bộ Giáo Dục & Đào Tạo
 * Thang tính trên điểm tối đa của câu:
 * 1 ý đúng = 10%
 * 2 ý đúng = 25%
 * 3 ý đúng = 50%
 * 4 ý đúng = 100%
 */
export function calculateMoETTrueFalseScore(correctSubCount: number, maxPoints: number): number {
  if (correctSubCount === 4) return +(maxPoints * 1.0).toFixed(4);
  if (correctSubCount === 3) return +(maxPoints * 0.5).toFixed(4);
  if (correctSubCount === 2) return +(maxPoints * 0.25).toFixed(4);
  if (correctSubCount === 1) return +(maxPoints * 0.1).toFixed(4);
  return 0;
}

/**
 * Chấm điểm bài nộp phía Server (Server-Side Grading)
 */
export function gradeHomeworkSubmission(
  studentAnswers: StudentQuestionAnswer[],
  questions: HomeworkQuestion[]
): GradingResult {
  const answerMap = new Map<number, StudentQuestionAnswer>();
  for (const ans of studentAnswers) {
    answerMap.set(ans.question_id, ans);
  }

  let totalRawPoints = 0;
  let earnedRawPoints = 0;
  let correctQuestionsCount = 0;

  const details: QuestionGradingDetail[] = questions.map((q) => {
    const studentAns = answerMap.get(q.id);
    const qPoints = q.points && q.points > 0 ? q.points : 1.0;
    totalRawPoints += qPoints;

    if (q.type === "trac_nghiem") {
      const selected = (studentAns?.selected_answer || "").trim().toUpperCase();
      const correct = (q.correct_answer || "").trim().toUpperCase();
      const isCorrect = selected !== "" && selected === correct;
      const earned = isCorrect ? qPoints : 0;
      earnedRawPoints += earned;
      if (isCorrect) correctQuestionsCount++;

      return {
        question_id: q.id,
        type: "trac_nghiem",
        points_max: qPoints,
        points_earned: earned,
        is_correct: isCorrect,
        student_answer: selected || undefined,
        correct_answer: correct,
        image_url: q.image_url,
      };
    }

    if (q.type === "dung_sai") {
      const subQuestions = q.sub_questions || [];
      const subAns = studentAns?.sub_answers || {};

      let correctCount = 0;
      const tfDetails = subQuestions.map((sub) => {
        const studentChoice = subAns[sub.sub_id] ?? null;
        const isSubCorrect = studentChoice !== null && studentChoice === sub.correct_answer;
        if (isSubCorrect) correctCount++;

        return {
          sub_id: sub.sub_id,
          content: sub.content,
          student_choice: studentChoice,
          correct_choice: sub.correct_answer,
          is_sub_correct: isSubCorrect,
        };
      });

      const earned = calculateMoETTrueFalseScore(correctCount, qPoints);
      earnedRawPoints += earned;
      const isFullCorrect = correctCount === 4;
      if (isFullCorrect) correctQuestionsCount++;

      return {
        question_id: q.id,
        type: "dung_sai",
        points_max: qPoints,
        points_earned: earned,
        is_correct: isFullCorrect,
        tf_details: tfDetails,
        tf_correct_count: correctCount,
        image_url: q.image_url,
      };
    }

    if (q.type === "tra_loi_ngan") {
      const studentInput = (studentAns?.selected_answer || "").trim().toLowerCase();
      const rawCorrect = (q.correct_answer || "").trim().toLowerCase();

      // Hỗ trợ đáp án tương đương phân tách bởi '|' hoặc '/' hoặc ','
      const acceptedAnswers = rawCorrect
        .split(/[|/;,]+/)
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);

      const isCorrect =
        studentInput !== "" &&
        (studentInput === rawCorrect || acceptedAnswers.includes(studentInput));

      const earned = isCorrect ? qPoints : 0;
      earnedRawPoints += earned;
      if (isCorrect) correctQuestionsCount++;

      return {
        question_id: q.id,
        type: "tra_loi_ngan",
        points_max: qPoints,
        points_earned: earned,
        is_correct: isCorrect,
        student_answer: studentAns?.selected_answer?.trim() || undefined,
        correct_answer: q.correct_answer,
        image_url: q.image_url,
      };
    }

    return {
      question_id: q.id,
      type: q.type,
      points_max: qPoints,
      points_earned: 0,
      is_correct: false,
      image_url: q.image_url,
    };
  });

  // Quy đổi điểm ra thang điểm 10.0
  const normalizedScore =
    totalRawPoints > 0 ? (earnedRawPoints / totalRawPoints) * 10 : 0;
  const roundedScore = Math.round(normalizedScore * 100) / 100;

  return {
    score: roundedScore,
    raw_score: Math.round(earnedRawPoints * 100) / 100,
    max_raw_score: Math.round(totalRawPoints * 100) / 100,
    total_questions: questions.length,
    correct_questions_count: correctQuestionsCount,
    details,
  };
}

/**
 * Che đáp án đúng trước khi gửi câu hỏi về client học sinh (BTVN & Exam).
 */
export function maskQuestionsForStudent(questions: HomeworkQuestion[]): any[] {
  return questions.map((q) => {
    if (q.type === "dung_sai") {
      return {
        id: q.id,
        type: "dung_sai" as const,
        content: q.content,
        image_url: q.image_url,
        points: q.points,
        sub_questions: (q.sub_questions || []).map((sub) => ({
          sub_id: sub.sub_id,
          content: sub.content,
        })),
      };
    }

    if (q.type === "tra_loi_ngan") {
      return {
        id: q.id,
        type: "tra_loi_ngan" as const,
        content: q.content,
        image_url: q.image_url,
        points: q.points,
      };
    }

    return {
      id: q.id,
      type: "trac_nghiem" as const,
      content: q.content,
      image_url: q.image_url,
      options: q.options,
      points: q.points,
    };
  });
}

/**
 * Chuẩn hóa mảng câu hỏi thô (từ form / AI / Excel) trước khi lưu answer_key.
 */
export function normalizeHomeworkQuestions(rawQuestions: any[]): HomeworkQuestion[] {
  const totalQ = rawQuestions.length;
  const defaultPoints = totalQ > 0 ? +(10 / totalQ).toFixed(4) : 1;

  return rawQuestions.map((q: any, idx: number) => {
    const qId = Number(q.id || q.question_no || idx + 1);
    const rawType = String(q.type || "trac_nghiem").toLowerCase();
    let type: QuestionType = "trac_nghiem";

    if (rawType.includes("dung_sai") || rawType.includes("tf")) {
      type = "dung_sai";
    } else if (rawType.includes("tra_loi_ngan") || rawType.includes("short")) {
      type = "tra_loi_ngan";
    }

    const points = typeof q.points === "number" && q.points > 0 ? q.points : defaultPoints;

    if (type === "dung_sai") {
      return {
        id: qId,
        type: "dung_sai" as const,
        content: q.content || `Câu ${qId}: Xét tính đúng/sai của các mệnh đề sau:`,
        image_url: q.image_url || undefined,
        points,
        sub_questions: Array.isArray(q.sub_questions)
          ? q.sub_questions.map((sub: any) => ({
              sub_id: sub.sub_id,
              content: sub.content || "",
              correct_answer: Boolean(sub.correct_answer),
            }))
          : [],
        needs_review: q.needs_review,
      };
    }

    if (type === "tra_loi_ngan") {
      return {
        id: qId,
        type: "tra_loi_ngan" as const,
        content: q.content || `Câu ${qId}:`,
        image_url: q.image_url || undefined,
        points,
        correct_answer: String(q.correct_answer || "").trim(),
        needs_review: q.needs_review,
      };
    }

    return {
      id: qId,
      type: "trac_nghiem" as const,
      content: q.content || `Câu ${qId}:`,
      image_url: q.image_url || undefined,
      options: q.options
        ? {
            A: q.options.A || "",
            B: q.options.B || "",
            C: q.options.C || "",
            D: q.options.D || "",
          }
        : q.optA || q.optB || q.optC || q.optD
        ? {
            A: q.optA || "",
            B: q.optB || "",
            C: q.optC || "",
            D: q.optD || "",
          }
        : undefined,
      correct_answer: String(q.correct_answer || "A").trim().toUpperCase(),
      points,
      needs_review: q.needs_review,
    };
  });
}

/**
 * Kiểm tra hạn chót nộp bài
 */
export function getDeadlineCountdown(deadlineStr: string): {
  isExpired: boolean;
  isUrgent: boolean;
  displayText: string;
} {
  const deadline = new Date(deadlineStr).getTime();
  const now = Date.now();
  const diffMs = deadline - now;

  if (diffMs <= 0) {
    return {
      isExpired: true,
      isUrgent: false,
      displayText: "Đã quá hạn",
    };
  }

  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  const days = Math.floor(hours / 24);
  const remainingHours = hours % 24;
  const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

  const isUrgent = diffMs < 6 * 60 * 60 * 1000;

  if (days > 0) {
    return {
      isExpired: false,
      isUrgent,
      displayText: `Còn ${days} ngày ${remainingHours} giờ`,
    };
  }

  if (hours > 0) {
    return {
      isExpired: false,
      isUrgent,
      displayText: `Còn ${hours} giờ ${minutes} phút`,
    };
  }

  return {
    isExpired: false,
    isUrgent: true,
    displayText: `Còn ${minutes} phút (Sắp hết hạn!)`,
  };
}
