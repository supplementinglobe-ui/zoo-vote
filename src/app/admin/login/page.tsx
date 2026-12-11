"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, MotionConfig } from "motion/react";
import { ArrowLeft, ArrowRight } from "@phosphor-icons/react";
import { InGlobeLogo } from "@/components/Zoo";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "";

  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "รหัสผ่านไม่ถูกต้อง");
        setShakeKey((k) => k + 1);
        return;
      }

      const dest = nextPath.startsWith("/") ? nextPath : "/admin";
      router.replace(dest);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="grain-surface min-h-[100dvh] grid lg:grid-cols-12 bg-[#EEF7FF] text-[#0B2A52]">
        {/* Left Architectural Dark Panel */}
        <aside className="lg:col-span-7 bg-[linear-gradient(145deg,#013270_0%,#01428D_52%,#2A9BF8_100%)] text-[#F5F9FF] p-6 sm:p-10 lg:p-14 flex flex-col justify-between gap-10 relative overflow-hidden">
          <div
            className="ambient-glow pointer-events-none absolute -inset-12 opacity-30"
            style={{
              backgroundImage:
                "radial-gradient(circle at 22% 24%, rgba(65,176,255, 0.26), transparent 52%), radial-gradient(circle at 80% 80%, rgba(1,66,141, 0.25), transparent 50%)",
            }}
          />
          {/* CP-C nested concentric arcs */}
          <svg
            viewBox="0 0 360 360"
            aria-hidden="true"
            className="pointer-events-none absolute -top-28 -right-28 w-[420px] h-[420px] opacity-25"
          >
            {[55, 90, 125, 160].map((r) => (
              <circle key={r} cx="180" cy="180" r={r} fill="none" stroke="#41B0FF" strokeWidth="1.5" />
            ))}
          </svg>
          {/* Soft botanical leaf corner silhouette */}
          <svg
            viewBox="0 0 240 220"
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-8 -right-6 w-56 h-52 opacity-15"
          >
            <g transform="translate(220 205)">
              {[-165, -142, -118, -95].map((a) => (
                <path
                  key={a}
                  d="M0 0 C 30 -34, 88 -34, 116 0 C 88 34, 30 34, 0 0 Z"
                  fill="#41B0FF"
                  transform={`rotate(${a}) scale(1.45)`}
                />
              ))}
            </g>
          </svg>

          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: EASE_OUT }}
            className="relative z-10 flex items-center justify-between"
          >
            <InGlobeLogo variant="white_orange" showLab className="h-10 sm:h-11 w-auto" />
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs text-[#9DB7D6] hover:text-white transition-colors"
            >
              <ArrowLeft size={14} />
              กลับหน้าคลังภาพ
            </Link>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.08, ease: EASE_OUT }}
            className="relative z-10 space-y-4 max-w-lg py-6 lg:py-0"
          >
            <p className="text-sm font-medium text-[#41B0FF]">
              บริษัท อิน โกลบ แลบบอราทอรี จำกัด
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-[-0.01em] leading-[1.2] text-balance">
              ศูนย์จัดการงานประกวดแต่งกายธีมสวนสัตว์
            </h1>
            <p className="text-sm sm:text-base text-[#9DB7D6] leading-relaxed">
              ถ่ายรูปผู้เข้าประกวด ควบคุมสถานะโหวต สร้างบัตร QR ผู้มีสิทธิลงคะแนน
              และรีโมตเปิดผล Top 10 บนจอเวทีจากหน้าเดียว
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.16, ease: EASE_OUT }}
            className="relative z-10 hidden lg:grid grid-cols-3 gap-6 pt-6 border-t border-white/10 text-xs text-[#9DB7D6]"
          >
            <div>
              <p className="font-mono text-[#F5F9FF] text-sm font-bold">01–64</p>
              <p className="mt-0.5">ถ่ายและอัปโหลดรูปจากมือถือ</p>
            </div>
            <div>
              <p className="font-mono text-[#F5F9FF] text-sm font-bold">QR &amp; Weight</p>
              <p className="mt-0.5">ออกรหัสผู้บริหารและกรรมการ</p>
            </div>
            <div>
              <p className="font-mono text-[#F5F9FF] text-sm font-bold">Top 10</p>
              <p className="mt-0.5">รีโมตเปิดผลบนจอโปรเจกเตอร์</p>
            </div>
          </motion.div>
        </aside>

        {/* Right Clean Form Panel */}
        <main className="lg:col-span-5 flex items-center justify-center p-6 sm:p-10 lg:p-14 bg-[radial-gradient(circle_at_90%_10%,rgba(65,176,255,0.18),transparent_45%)]">
          <motion.div
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.38, delay: 0.1, ease: EASE_OUT }}
            className="w-full max-w-sm space-y-7"
          >
            <div className="space-y-1.5">
              <h2 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#0B2A52]">
                เข้าสู่ระบบผู้ดูแล
              </h2>
              <p className="text-sm text-[#384863]">
                ใช้รหัสผ่านเดียวสำหรับถ่ายรูป จัดการงาน และควบคุมหน้าจอเวที
              </p>
            </div>

            <motion.form
              key={shakeKey}
              animate={shakeKey > 0 ? { x: [0, -7, 7, -4, 4, 0] } : undefined}
              transition={{ duration: 0.32 }}
              onSubmit={handleSubmit}
              className="space-y-4"
            >
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-password"
                  className="block text-xs font-medium text-[#0B2A52]"
                >
                  รหัสผ่านผู้ดูแลระบบ
                </label>
                <input
                  id="admin-password"
                  type="password"
                  autoFocus
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="กรอกรหัสผ่าน"
                  className="w-full px-3.5 py-3 rounded-xl bg-white border border-[#D6E4F2] text-base sm:text-sm text-[#0B2A52] placeholder:text-[#384863]/70 focus:outline-none focus:border-[#01428D] focus:ring-2 focus:ring-[#01428D]/15"
                />
                {error && (
                  <p className="text-xs text-[#B42318] font-medium pt-0.5">{error}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={busy}
                className="pressable btn-zebra w-full py-3 px-4 rounded-full font-display text-sm font-semibold disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{busy ? "กำลังตรวจสอบ..." : "เข้าสู่ระบบ"}</span>
                {!busy && <ArrowRight size={16} />}
              </button>
            </motion.form>
          </motion.div>
        </main>
      </div>
    </MotionConfig>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-[100dvh] bg-[#021A38]" />}>
      <AdminLoginForm />
    </Suspense>
  );
}
