import React from "react";
import { mockAssistants } from "@/data/mockData";

export const TeachingAssistants: React.FC = () => {
  return (
    <section id="assistants" className="py-14 sm:py-16 border-t border-ink bg-paper-cream">
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="mb-8 sm:mb-10 max-w-xl">
          <h2 className="font-display font-extrabold text-3xl sm:text-5xl text-ink tracking-tight">
            Trợ giảng
          </h2>
          <p className="font-sans text-sm text-ink-secondary mt-3 leading-relaxed">
            Mỗi lớp có trợ giảng kèm bài tập, giải đáp và theo dõi chuyên cần.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-[14px]">
          {mockAssistants.map((ta, index) => (
            <div
              key={ta.id}
              className="land-card rounded-card-lg border border-ink bg-paper-white p-6 flex flex-col justify-between min-h-[220px]"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-4">
                  <span className="font-mono text-[11px] text-ink-muted whitespace-nowrap">
                    TG · 0{index + 1}
                  </span>
                  <span className="ui-chip px-2.5 py-0.5 rounded-pill bg-paper-cream border border-ink text-[10px] font-mono font-bold text-ink">
                    {ta.assignedGrades}
                  </span>
                </div>

                <div className="w-14 h-14 rounded-full bg-accent-orange text-paper-white flex items-center justify-center font-display font-extrabold text-xl border border-ink mb-4 shadow-sm">
                  {ta.name.replace(/^Anh |^Chị /, "").slice(0, 1)}
                </div>

                <h3 className="font-display font-extrabold text-xl text-ink tracking-tight">
                  {ta.name}
                </h3>
                <p className="font-mono text-xs text-accent-orange font-semibold mt-1">
                  {ta.role}
                </p>
                <p className="font-sans text-sm text-ink-secondary mt-3 leading-relaxed">
                  {ta.specialty}
                </p>
              </div>

              <p className="font-mono text-[11px] text-ink-muted mt-6 pt-4 border-t border-border-subtle whitespace-nowrap">
                Hỗ trợ học sinh trong lớp
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
