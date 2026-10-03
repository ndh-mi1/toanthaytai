import React from "react";
import { Navbar } from "@/components/layout/Navbar";
import { HeroSection } from "@/components/landing/HeroSection";
import { TeacherIntro } from "@/components/landing/TeacherIntro";
import { TeachingAssistants } from "@/components/landing/TeachingAssistants";
import { ClassList } from "@/components/landing/ClassList";
import { ContactSection } from "@/components/landing/ContactSection";
import { Footer } from "@/components/layout/Footer";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-paper selection:bg-accent-lime selection:text-ink">
      <Navbar />
      <main className="flex-grow">
        <HeroSection />
        <ClassList />
        <TeacherIntro />
        <TeachingAssistants />
        <ContactSection />
      </main>
      <Footer />
    </div>
  );
}
