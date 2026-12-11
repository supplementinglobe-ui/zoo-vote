"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AnimatePresence,
  motion,
  MotionConfig,
  useScroll,
  useSpring,
} from "motion/react";
import {
  ArrowsClockwise,
  ArrowUp,
  Bird,
  Butterfly,
  Camera,
  CaretLeft,
  CaretRight,
  Cat,
  Check,
  Crown,
  Key,
  Leaf,
  MagnifyingGlass,
  PawPrint,
  Play,
  SignOut,
  SlidersHorizontal,
  Ticket,
  VideoCamera,
  X,
} from "@phosphor-icons/react";
import {
  displayName,
  formatNumber,
  type PublicContestant,
  type VoterSession,
  type VotingStatus,
} from "@/lib/types";
import { InGlobeLogo, ZooBackdrop } from "@/components/Zoo";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

const STATUS_META: Record<
  VotingStatus,
  { label: string; dot: string; description: string }
> = {
  preparing: {
    label: "เตรียมเปิดโหวต",
    dot: "bg-[#F37021]",
    description: "ชมชุดแต่งกายของเพื่อนร่วมงานล่วงหน้า ระบบจะเปิดให้ผู้มีสิทธิลงคะแนนเร็วๆ นี้",
  },
  open: {
    label: "เปิดรับโหวต",
    dot: "bg-[#01428D]",
    description: "ผู้มีสิทธิโหวตเลือกผู้เข้าประกวดที่ชอบที่สุด 1 ท่าน และเปลี่ยนตัวเลือกได้จนกว่าจะปิดโหวต",
  },
  closed: {
    label: "ปิดรับโหวตแล้ว",
    dot: "bg-[#B42318]",
    description: "ปิดรับลงคะแนนเรียบร้อย รอชมการประกาศรางวัล Top 10 บนเวที",
  },
};

const MARQUEE_ITEMS = [
  { text: "บริษัท อิน โกลบ แลบบอราทอรี จำกัด", icon: "paw" },
  { text: "IN GLOBE LABORATORY", icon: "leaf" },
  { text: "ZOO COSTUME AWARD 2026", icon: "butterfly" },
  { text: "64 CONTESTANTS", icon: "bird" },
  { text: "TOP 10 PRIZES", icon: "paw" },
  { text: "NEW YEAR SAFARI PARTY", icon: "leaf" },
] as const;

function MarqueeGlyph({ kind }: { kind: (typeof MARQUEE_ITEMS)[number]["icon"] }) {
  if (kind === "leaf") return <Leaf size={14} weight="fill" className="text-[#01428D]" />;
  if (kind === "butterfly") return <Butterfly size={14} weight="fill" className="text-[#01428D]" />;
  if (kind === "bird") return <Bird size={14} weight="fill" className="text-[#01428D]" />;
  return <PawPrint size={14} weight="fill" className="text-[#01428D]" />;
}

export default function GalleryClient() {
  const searchParams = useSearchParams();
  const [eventTitle, setEventTitle] = useState("New Year Zoo Costume Award");
  const [votingStatus, setVotingStatus] = useState<VotingStatus>("preparing");
  const [contestants, setContestants] = useState<PublicContestant[]>([]);
  const [voter, setVoter] = useState<VoterSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [rangeFilter, setRangeFilter] = useState<"all" | "1-20" | "21-40" | "41-64">("all");
  const [deckFanned, setDeckFanned] = useState(false);

  const [codeModalOpen, setCodeModalOpen] = useState(false);
  const [codeInput, setCodeInput] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [codeBusy, setCodeBusy] = useState(false);
  const [pendingVoteTarget, setPendingVoteTarget] = useState<PublicContestant | null>(null);

  const [previewContestant, setPreviewContestant] = useState<PublicContestant | null>(null);
  const [previewMode, setPreviewMode] = useState<"photo" | "video">("photo");
  const [confirmTarget, setConfirmTarget] = useState<PublicContestant | null>(null);
  const [voteBusy, setVoteBusy] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: "ok" | "err" } | null>(null);
  const [showBackTop, setShowBackTop] = useState(false);

  const confettiRef = useRef<HTMLCanvasElement>(null);
  const prevStatusRef = useRef<VotingStatus | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  // Scroll progress bar (zero React re-renders!)
  const { scrollYProgress } = useScroll();
  const scrollScaleX = useSpring(scrollYProgress, { stiffness: 180, damping: 28, restDelta: 0.001 });

  const burstVoteConfetti = useCallback(() => {
    const canvas = confettiRef.current;
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const colors = ["#01428D", "#41B0FF", "#F37021", "#0B2A52"];
    const particles = Array.from({ length: 72 }, () => ({
      x: canvas.width * 0.5,
      y: canvas.height * 0.45,
      vx: (Math.random() - 0.5) * 14,
      vy: -Math.random() * 12 - 3,
      size: 5 + Math.random() * 5,
      color: colors[Math.floor(Math.random() * colors.length)],
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.25,
      life: 1,
    }));

    let raf = 0;
    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = 0;
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.34;
        p.rot += p.vrot;
        p.life -= 0.015;
        if (p.life <= 0) continue;
        alive++;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        ctx.restore();
      }
      if (alive > 0) raf = requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
    raf = requestAnimationFrame(tick);
    window.setTimeout(() => cancelAnimationFrame(raf), 2600);
  }, []);

  const showToast = useCallback((text: string, tone: "ok" | "err" = "ok") => {
    setToast({ text, tone });
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  const loadData = useCallback(async () => {
    try {
      const [cRes, vRes] = await Promise.all([
        fetch("/api/contestants", { cache: "no-store" }),
        fetch("/api/voter/session", { cache: "no-store" }),
      ]);
      if (cRes.ok) {
        const cData = await cRes.json();
        setEventTitle(cData.event_title);
        const nextStatus: VotingStatus = cData.voting_status;
        if (prevStatusRef.current === "preparing" && nextStatus === "open") {
          showToast("เปิดรับโหวตแล้ว! แตะเลือกรูปที่ชอบได้เลย");
        }
        prevStatusRef.current = nextStatus;
        setVotingStatus(nextStatus);
        setContestants(cData.contestants ?? []);
      }
      if (vRes.ok) {
        const vData = await vRes.json();
        setVoter(vData.voter ?? null);
      }
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    const magicCode = searchParams.get("code")?.trim();
    if (!magicCode) {
      void loadData();
      return;
    }

    (async () => {
      try {
        const res = await fetch("/api/voter/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: magicCode }),
        });
        const data = await res.json();
        if (res.ok && data.voter) {
          setVoter(data.voter);
          showToast(`เข้าสู่ระบบผู้โหวตในชื่อ ${data.voter.label}`);
        } else {
          showToast(data.error || "รหัสโหวตจาก QR ไม่ถูกต้อง", "err");
        }
      } finally {
        window.history.replaceState({}, "", "/");
        await loadData();
      }
    })();
  }, [searchParams, loadData, showToast]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!document.hidden) void loadData();
    }, 6000);
    const onVisible = () => {
      if (!document.hidden) void loadData();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [loadData]);

  useEffect(() => {
    const onScroll = () => setShowBackTop(window.scrollY > 420);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q) {
      const stripped = q.replace(/^#/, "");
      return contestants.filter((c) => {
        const numStr = String(c.number);
        const padded = numStr.padStart(2, "0");
        return (
          numStr === stripped ||
          padded.includes(stripped) ||
          (c.nickname && c.nickname.toLowerCase().includes(q)) ||
          c.full_name.toLowerCase().includes(q) ||
          (c.costume_name && c.costume_name.toLowerCase().includes(q))
        );
      });
    }
    if (rangeFilter === "1-20") return contestants.filter((c) => c.number <= 20);
    if (rangeFilter === "21-40") return contestants.filter((c) => c.number >= 21 && c.number <= 40);
    if (rangeFilter === "41-64") return contestants.filter((c) => c.number >= 41);
    return contestants;
  }, [contestants, search, rangeFilter]);

  const previewIndex = useMemo(
    () => (previewContestant ? filtered.findIndex((c) => c.id === previewContestant.id) : -1),
    [filtered, previewContestant]
  );

  const stepPreview = useCallback(
    (delta: number) => {
      if (filtered.length <= 1 || previewIndex < 0) return;
      setPreviewMode("photo");
      setPreviewContestant(filtered[(previewIndex + delta + filtered.length) % filtered.length]);
    },
    [filtered, previewIndex]
  );

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setPreviewContestant(null);
        setConfirmTarget(null);
        setCodeModalOpen(false);
        setPendingVoteTarget(null);
      } else if (previewContestant && !confirmTarget && !codeModalOpen) {
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          stepPreview(-1);
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          stepPreview(1);
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewContestant, confirmTarget, codeModalOpen, stepPreview]);

  const votedContestant = useMemo(
    () => contestants.find((c) => c.id === voter?.voted_contestant_id) ?? null,
    [contestants, voter]
  );

  async function handleCodeLogin(e: React.FormEvent) {
    e.preventDefault();
    setCodeError(null);
    setCodeBusy(true);
    try {
      const res = await fetch("/api/voter/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: codeInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCodeError(data.error || "ไม่พบรหัสโหวตนี้ในระบบ");
        return;
      }
      setVoter(data.voter);
      setCodeInput("");
      setCodeModalOpen(false);
      showToast(`เข้าสู่ระบบผู้โหวต: ${data.voter.label}`);
      if (
        pendingVoteTarget &&
        votingStatus === "open" &&
        data.voter.voted_contestant_id !== pendingVoteTarget.id
      ) {
        setConfirmTarget(pendingVoteTarget);
      }
      setPendingVoteTarget(null);
    } finally {
      setCodeBusy(false);
    }
  }

  async function handleVoterLogout() {
    await fetch("/api/voter/session", { method: "DELETE" });
    setVoter(null);
    showToast("ออกจากโหมดผู้มีสิทธิโหวตแล้ว");
  }

  async function confirmVote() {
    if (!confirmTarget) return;
    setVoteBusy(true);
    try {
      const res = await fetch("/api/vote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contestant_id: confirmTarget.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "บันทึกคะแนนไม่สำเร็จ", "err");
        return;
      }
      setVoter((prev) => (prev ? { ...prev, voted_contestant_id: confirmTarget.id } : prev));
      burstVoteConfetti();
      showToast(
        data.changed
          ? `ย้ายคะแนนไปยังหมายเลข ${formatNumber(confirmTarget.number)} ${displayName(confirmTarget)} แล้ว`
          : `บันทึกคะแนนให้หมายเลข ${formatNumber(confirmTarget.number)} ${displayName(confirmTarget)} แล้ว`
      );
      setConfirmTarget(null);
      setPreviewContestant(null);
    } finally {
      setVoteBusy(false);
    }
  }

  async function handleRevokeVote() {
    setVoteBusy(true);
    try {
      const res = await fetch("/api/vote", { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "ยกเลิกโหวตไม่สำเร็จ", "err");
        return;
      }
      setVoter((prev) => (prev ? { ...prev, voted_contestant_id: null } : prev));
      showToast("ยกเลิกตัวเลือกเดิมแล้ว");
    } finally {
      setVoteBusy(false);
    }
  }

  const canVoteNow = Boolean(voter) && votingStatus === "open";
  const statusInfo = STATUS_META[votingStatus];

  return (
    <MotionConfig reducedMotion="user">
      <div className="grain-surface min-h-[100dvh] flex flex-col bg-[#EEF7FF] text-[#0B2A52]">
        <canvas ref={confettiRef} className="fixed inset-0 pointer-events-none z-50" />
        <ZooBackdrop />

        {/* Single-line sticky navigation with Spring Scroll Progress Hairline */}
        <nav className="sticky top-0 z-30 h-14 sm:h-16 bg-white/92 sm:bg-white/86 backdrop-blur-md border-b border-[#C2E0FA]">
          <div className="max-w-[1360px] h-full mx-auto px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <InGlobeLogo variant="blue" className="h-7 sm:h-9 w-auto shrink-0" />
              <span className="hidden sm:inline font-display text-sm sm:text-base font-bold tracking-[-0.01em] truncate">
                {eventTitle}
              </span>
              <span className="hidden md:inline-flex items-center gap-1.5 text-xs text-[#384863] pl-2 border-l border-[#D6E4F2] shrink-0">
                <span className="relative flex h-2 w-2">
                  {votingStatus === "open" && (
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#01428D] opacity-55" />
                  )}
                  <span className={`relative inline-flex rounded-full h-2 w-2 ${statusInfo.dot}`} />
                </span>
                {statusInfo.label}
              </span>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void loadData()}
                aria-label="รีเฟรชรายการ"
                className="pressable btn-giraffe w-10 h-10 inline-flex items-center justify-center rounded-full border border-[#D6E4F2] hover:border-[#01428D]/40 cursor-pointer"
              >
                <ArrowsClockwise size={17} />
              </button>

              {!voter ? (
                <motion.button
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => {
                    setCodeError(null);
                    setCodeModalOpen(true);
                  }}
                  className="pressable btn-zebra inline-flex items-center gap-1.5 h-10 px-3.5 sm:px-4 rounded-full font-display text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer"
                >
                  <Key size={16} />
                  <span>กรอกรหัสโหวต</span>
                </motion.button>
              ) : (
                <button
                  type="button"
                  onClick={handleVoterLogout}
                  aria-label="ออกจากโหมดผู้โหวต"
                  className="pressable btn-giraffe inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-full border border-[#D6E4F2] text-xs font-medium cursor-pointer"
                >
                  <SignOut size={16} />
                  <span className="hidden sm:inline">ออก</span>
                </button>
              )}
            </div>
          </div>

          {/* Scroll Progress Hairline */}
          <motion.div
            style={{ scaleX: scrollScaleX }}
            className="origin-left h-[2px] w-full bg-[linear-gradient(90deg,#01428D_0%,#41B0FF_100%)]"
          />
        </nav>

        {/* Botanical Hero */}
        <section className="relative z-10 overflow-hidden bg-white/70 sm:bg-white/62 sm:backdrop-blur-[3px] border-b border-[#C2E0FA]/80">
          <div className="relative z-10 max-w-[1360px] mx-auto px-3 sm:px-6 pt-5 pb-5 sm:pt-8 sm:pb-7 flex flex-col md:flex-row md:items-end justify-between gap-4 sm:gap-6">
            <div className="space-y-2 max-w-[60ch]">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#01428D] font-medium">
                <span>งานเลี้ยงปีใหม่ บริษัท อิน โกลบ แลบบอราทอรี จำกัด</span>
                <span className="md:hidden text-[#384863]">·</span>
                <span className="md:hidden inline-flex items-center gap-1.5 text-[#384863]">
                  <span className={`w-1.5 h-1.5 rounded-full ${statusInfo.dot}`} />
                  {statusInfo.label}
                </span>
              </div>

              <div className="overflow-hidden pb-0.5">
                <motion.h1
                  initial={{ y: "100%", opacity: 0 }}
                  animate={{ y: "0%", opacity: 1 }}
                  transition={{ duration: 0.62, ease: EASE_OUT }}
                  className="font-display text-2xl sm:text-4xl lg:text-[42px] font-bold tracking-[-0.01em] leading-[1.24] text-balance text-[#01428D]"
                >
                  ผู้เข้าประกวดธีมสวนสัตว์
                </motion.h1>
              </div>

              <motion.p
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.14, ease: EASE_OUT }}
                className="text-sm sm:text-[15px] text-[#384863] leading-relaxed"
              >
                {statusInfo.description}
              </motion.p>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.2, ease: EASE_OUT }}
              className="flex flex-col sm:flex-row sm:items-center gap-3 w-full md:w-auto"
            >
              <div className="relative flex-1 md:w-72">
                <label htmlFor="gallery-search" className="sr-only">
                  ค้นหาหมายเลขหรือชื่อเล่นผู้เข้าประกวด
                </label>
                <MagnifyingGlass
                  size={17}
                  className="text-[#384863] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                />
                <input
                  id="gallery-search"
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    if (e.target.value) setRangeFilter("all");
                  }}
                  placeholder="ค้นหาเลข 01–64 หรือชื่อเล่น"
                  className="w-full pl-9 pr-9 py-2.5 rounded-xl bg-white border border-[#D6E4F2] text-base sm:text-sm text-[#0B2A52] placeholder:text-[#384863]/75 focus:outline-none focus:border-[#01428D] focus:ring-2 focus:ring-[#01428D]/15"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="ล้างคำค้นหา"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#384863] hover:text-[#0B2A52] cursor-pointer"
                  >
                    <X size={15} />
                  </button>
                )}
              </div>
              <div className="text-xs font-mono text-[#384863] tabular-nums shrink-0 sm:text-right">
                แสดง {filtered.length} / {contestants.length} ท่าน
              </div>
            </motion.div>
          </div>
        </section>

        {/* Single Smooth Kinetic Zoo Ticker Marquee */}
        <div className="zoo-marquee relative z-10 overflow-hidden border-y border-[#C2E0FA] bg-[#E6F4FF]/88 backdrop-blur-sm py-2.5 select-none">
          <div className="zoo-marquee-track items-center">
            {[0, 1].map((dup) => (
              <div key={dup} className="flex items-center gap-7 pr-7 shrink-0">
                {MARQUEE_ITEMS.map((item, i) => (
                  <span
                    key={`${dup}-${i}`}
                    className="inline-flex items-center gap-2 font-mono text-xs font-medium text-[#384863] tracking-wide whitespace-nowrap"
                  >
                    <MarqueeGlyph kind={item.icon} />
                    <span>{item.text}</span>
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* Main Content */}
        <main className="relative z-10 flex-1 max-w-[1360px] w-full mx-auto px-3 sm:px-6 pt-5 sm:pt-7 pb-14 sm:pb-16 space-y-5 sm:space-y-7">
          {/* Active Voter Session Strip */}
          <AnimatePresence>
            {voter && (
              <motion.section
                initial={{ opacity: 0, y: -8, filter: "blur(4px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -6, filter: "blur(4px)" }}
                transition={{ duration: 0.25, ease: EASE_OUT }}
                className="rounded-xl bg-[#E3F1FF] border border-[#A0D7FF] px-4 py-3 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#01428D] text-white font-display text-xs font-semibold shrink-0">
                    {voter.role === "executive" ? (
                      <Crown size={14} weight="fill" />
                    ) : (
                      <Ticket size={14} weight="fill" />
                    )}
                    {voter.role === "executive" ? "ผู้บริหาร" : "ผู้มีสิทธิโหวต"} · {voter.vote_weight} คะแนน
                  </span>
                  <span className="text-sm font-medium text-[#0B2A52] truncate">{voter.label}</span>
                </div>

                <div className="flex items-center gap-2.5 text-sm">
                  {votedContestant ? (
                    <>
                      <motion.button
                        key={votedContestant.id}
                        type="button"
                        onClick={() => setPreviewContestant(votedContestant)}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.2, ease: EASE_OUT }}
                        className="inline-flex items-center gap-1.5 font-medium text-[#01428D] hover:underline cursor-pointer"
                      >
                        <Check size={16} weight="bold" />
                        เลือกหมายเลข{" "}
                        <span className="font-mono">{formatNumber(votedContestant.number)}</span>{" "}
                        {displayName(votedContestant)}
                      </motion.button>
                      {votingStatus === "open" && (
                        <button
                          type="button"
                          disabled={voteBusy}
                          onClick={handleRevokeVote}
                          className="pressable btn-giraffe text-xs px-3 py-1 rounded-full border border-[#01428D]/30 cursor-pointer"
                        >
                          ยกเลิก
                        </button>
                      )}
                    </>
                  ) : (
                    <span className="text-xs text-[#01428D]/85">
                      {votingStatus === "open"
                        ? "ยังไม่ได้ลงคะแนน — แตะปุ่มโหวตใต้รูปผู้เข้าประกวดที่ต้องการ"
                        : "ยังไม่ได้ลงคะแนน"}
                    </span>
                  )}
                </div>
              </motion.section>
            )}
          </AnimatePresence>

          {/* Voting Open Prompt for Signed-Out Voters */}
          {!voter && votingStatus === "open" && contestants.length > 0 && (
            <div className="rounded-xl bg-[#E3F1FF]/95 border border-[#A0D7FF] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm text-[#01428D] font-medium">
                <Key size={16} weight="fill" className="shrink-0" />
                <span>เปิดรับโหวตแล้ว — ผู้มีสิทธิโหวตกรอกรหัส 6 หลักเพื่อเริ่มลงคะแนน</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPendingVoteTarget(null);
                  setCodeError(null);
                  setCodeModalOpen(true);
                }}
                className="pressable btn-zebra px-4 py-1.5 rounded-full font-display text-xs font-semibold cursor-pointer"
              >
                กรอกรหัสโหวต
              </button>
            </div>
          )}

          {/* Quick Number-Range Filter Chips */}
          {contestants.length > 20 && !search.trim() && (
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 -mx-1 px-1">
              {(
                [
                  ["all", `ทั้งหมด (${contestants.length})`],
                  ["1-20", "01–20"],
                  ["21-40", "21–40"],
                  ["41-64", "41–64"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setRangeFilter(key)}
                  className={`pressable shrink-0 min-h-[38px] px-3.5 py-1.5 rounded-full font-mono text-xs font-semibold cursor-pointer ${
                    rangeFilter === key
                      ? "bg-[#01428D] text-white shadow-xs"
                      : "bg-white/95 text-[#0B2A52] border border-[#C2E0FA] hover:border-[#01428D]/40"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {/* Editorial 3:4 Portrait Grid OR Living Animated Safari Pass Deck Empty State */}
          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-7 sm:gap-x-6 sm:gap-y-9">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="space-y-2.5">
                  <div className="aspect-[3/4] rounded-xl bg-[#E3EAF2] animate-pulse" />
                  <div className="h-4 w-28 rounded bg-[#E3EAF2] animate-pulse" />
                  <div className="h-3 w-20 rounded bg-[#E3EAF2] animate-pulse" />
                </div>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: EASE_OUT }}
              className="py-14 px-6 rounded-2xl border border-[#D6E4F2] bg-white/80 text-center max-w-2xl mx-auto space-y-6"
            >
              {contestants.length === 0 && (
                /* Interactive 3-Card Fanned Safari Pass Deck */
                <div
                  onMouseEnter={() => setDeckFanned(true)}
                  onMouseLeave={() => setDeckFanned(false)}
                  onClick={() => setDeckFanned((v) => !v)}
                  className="relative h-48 w-64 mx-auto cursor-pointer select-none"
                >
                  {/* Left card */}
                  <motion.div
                    initial={{ opacity: 0, rotate: -4, x: 0, y: 12 }}
                    animate={{
                      opacity: 1,
                      rotate: deckFanned ? -15 : -8,
                      x: deckFanned ? -44 : -24,
                      y: deckFanned ? 2 : 8,
                    }}
                    transition={{ type: "spring", stiffness: 200, damping: 18 }}
                    className="absolute left-1/2 top-4 -translate-x-1/2 w-28 h-36 rounded-xl bg-[#E3F1FF] border border-[#A0D7FF] p-2.5 flex flex-col justify-between shadow-sm"
                  >
                    <span className="font-mono text-[10px] font-bold text-[#01428D] self-start">
                      01
                    </span>
                    <Cat size={36} weight="duotone" className="mx-auto text-[#01428D]" />
                    <span className="font-display text-[11px] font-semibold text-[#0B2A52]">
                      สิงโต
                    </span>
                  </motion.div>

                  {/* Right card */}
                  <motion.div
                    initial={{ opacity: 0, rotate: 4, x: 0, y: 12 }}
                    animate={{
                      opacity: 1,
                      rotate: deckFanned ? 15 : 8,
                      x: deckFanned ? 44 : 24,
                      y: deckFanned ? 2 : 8,
                    }}
                    transition={{ type: "spring", stiffness: 200, damping: 18 }}
                    className="absolute left-1/2 top-4 -translate-x-1/2 w-28 h-36 rounded-xl bg-[#EDF2F7] border border-[#D6E4F2] p-2.5 flex flex-col justify-between shadow-sm"
                  >
                    <span className="font-mono text-[10px] font-bold text-[#384863] self-start">
                      24
                    </span>
                    <Bird size={36} weight="duotone" className="mx-auto text-[#01428D]" />
                    <span className="font-display text-[11px] font-semibold text-[#0B2A52]">
                      ฟลามิงโก
                    </span>
                  </motion.div>

                  {/* Center hero card */}
                  <motion.div
                    initial={{ opacity: 0, scale: 0.92, y: 14 }}
                    animate={{
                      opacity: 1,
                      scale: deckFanned ? 1.05 : 1,
                      y: deckFanned ? -8 : 0,
                    }}
                    transition={{ type: "spring", stiffness: 220, damping: 17 }}
                    className="absolute left-1/2 top-2 -translate-x-1/2 w-32 h-40 rounded-xl bg-[linear-gradient(135deg,#01428D_0%,#41B0FF_100%)] text-white border border-white/25 p-3 flex flex-col justify-between shadow-lg"
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-white">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#F37021]" />
                        10
                      </span>
                      <Camera size={14} className="text-white/75" />
                    </div>
                    <Butterfly size={44} weight="duotone" className="mx-auto text-white" />
                    <div className="text-left">
                      <p className="font-display text-xs font-bold leading-tight">รอภาพชุดแรก</p>
                      <p className="text-[10px] text-white/75">แตะเพื่อคลี่การ์ด</p>
                    </div>
                  </motion.div>
                </div>
              )}

              <div className="space-y-1.5">
                <p className="font-display text-xl font-bold text-[#0B2A52]">
                  {contestants.length === 0
                    ? "ยังไม่มีภาพผู้เข้าประกวดในระบบ"
                    : `ไม่พบผู้เข้าประกวดที่ตรงกับ "${search}"`}
                </p>
                <p className="text-sm text-[#384863] max-w-md mx-auto">
                  {contestants.length === 0
                    ? "ภาพถ่ายชุดสวนสัตว์ของเพื่อนๆ ทั้ง 64 ท่านจะแสดงที่นี่ทันทีเมื่อทีมงานถ่ายและอัปโหลดเข้าระบบ"
                    : "ลองค้นหาด้วยหมายเลข 01 ถึง 64 หรือชื่อเล่น"}
                </p>
              </div>

              {contestants.length === 0 && (
                <div>
                  <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }} className="inline-block">
                    <Link
                      href="/admin"
                      className="pressable btn-zebra inline-flex items-center gap-2 px-5 py-2.5 rounded-full font-display text-sm font-semibold"
                    >
                      <Camera size={17} />
                      เปิดศูนย์จัดการและเริ่มถ่ายรูป
                    </Link>
                  </motion.div>
                </div>
              )}
            </motion.div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-3 gap-y-4 sm:gap-x-6 sm:gap-y-8">
              {filtered.map((c, idx) => {
                const isSelected = voter?.voted_contestant_id === c.id;
                return (
                  <motion.article
                    key={c.id}
                    layout="position"
                    initial={{ opacity: 0, y: 16, scale: 0.98 }}
                    whileInView={{ opacity: 1, y: 0, scale: 1 }}
                    viewport={{ once: true, amount: 0.08 }}
                    transition={{
                      duration: 0.34,
                      delay: Math.min((idx % 6) * 0.035, 0.2),
                      ease: EASE_OUT,
                    }}
                    className="group flex flex-col rounded-2xl bg-white/95 p-2 sm:p-2.5 shadow-[0_10px_28px_-14px_rgba(1,66,141,0.22)] ring-1 ring-[#C2E0FA]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewMode("photo");
                        setPreviewContestant(c);
                      }}
                      className={`relative aspect-[3/4] w-full rounded-xl overflow-hidden bg-[#E3EAF2] text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#01428D] focus-visible:ring-offset-2 transition-shadow duration-200 group-hover:shadow-[0_14px_30px_-14px_rgba(1,66,141,0.28)] ${
                        isSelected
                          ? "ring-2 ring-[#01428D] ring-offset-2 ring-offset-[#F4F9FF]"
                          : ""
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={c.photo_url}
                        alt={`หมายเลข ${formatNumber(c.number)} ${displayName(c)}`}
                        loading="lazy"
                        className="photo-zoom w-full h-full object-cover"
                      />
                      <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#01428D]/88 backdrop-blur-xs text-white font-mono text-xs font-bold tabular-nums">
                        <PawPrint size={11} weight="fill" className="text-[#41B0FF]" />
                        {formatNumber(c.number)}
                      </span>
                      {c.video_url && (
                        <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#01428D]/88 text-white text-[10px] font-display font-semibold shadow-sm">
                          <Play size={10} weight="fill" className="text-[#41B0FF]" />
                          คลิป 15 วิ
                        </span>
                      )}
                      <AnimatePresence>
                        {isSelected && (
                          <motion.span
                            initial={{ opacity: 0, scale: 0.85, y: -4 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.85 }}
                            transition={{ type: "spring", duration: 0.35, bounce: 0.25 }}
                            className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-[#01428D] text-white font-display text-xs font-semibold inline-flex items-center gap-1 shadow-sm"
                          >
                            <Check size={12} weight="bold" />
                            เลือกอยู่
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </button>

                      <div className="pt-2.5 sm:pt-3 px-0.5 flex-1 flex flex-col justify-between gap-2.5 sm:gap-3">
                        <div className="space-y-0.5">
                          <div className="flex items-baseline justify-between gap-1.5">
                            <h2 className="font-display text-sm sm:text-[17px] font-bold text-[#0B2A52] leading-snug truncate">
                              {displayName(c)}
                            </h2>
                            {c.costume_name && (
                              <span className="text-[11px] sm:text-xs text-[#01428D] font-medium truncate shrink-0 max-w-[46%]">
                                {c.costume_name}
                              </span>
                            )}
                          </div>
                          {c.nickname && (
                            <p className="text-[11px] sm:text-xs text-[#384863] truncate">{c.full_name}</p>
                          )}
                        </div>

                        {canVoteNow && (
                          <button
                            type="button"
                            disabled={isSelected}
                            onClick={() => setConfirmTarget(c)}
                            className={`pressable w-full min-h-[42px] py-2 px-3 rounded-full font-display text-xs sm:text-sm font-semibold whitespace-nowrap ${
                              isSelected
                                ? "btn-giraffe text-[#01428D] border border-[#A0D7FF] cursor-default"
                                : "btn-leopard cursor-pointer"
                            }`}
                          >
                            {isSelected
                              ? "กำลังเลือกท่านนี้"
                              : voter?.voted_contestant_id
                                ? "ย้ายมาโหวต"
                                : "โหวตท่านนี้"}
                          </button>
                        )}
                      </div>
                  </motion.article>
                );
              })}
            </div>
          )}
        </main>

        {/* Clean minimal footer (extra bottom safe space when floating voter bar is active) */}
        <footer
          className={`relative z-10 border-t border-[#C2E0FA] bg-white/90 sm:bg-white/85 pt-5 ${
            voter
              ? "pb-[calc(5.25rem+env(safe-area-inset-bottom))] sm:pb-20"
              : "pb-[max(1.25rem,env(safe-area-inset-bottom))]"
          }`}
        >
          <div className="max-w-[1360px] mx-auto px-3 sm:px-6 flex flex-wrap items-center justify-between gap-2 text-xs text-[#384863]">
            <span>บริษัท อิน โกลบ แลบบอราทอรี จำกัด · Every formula is our innovation. · New Year Zoo Costume Award</span>
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 hover:text-[#0B2A52] transition-colors"
            >
              <SlidersHorizontal size={14} />
              หน้าผู้ดูแลระบบ
            </Link>
          </div>
        </footer>

        {/* Voter Code Login Modal */}
        <AnimatePresence>
          {codeModalOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 z-50 bg-[#0B2A52]/55 backdrop-blur-xs flex items-center justify-center p-4"
              onClick={() => {
                setCodeModalOpen(false);
                setPendingVoteTarget(null);
              }}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 8 }}
                transition={{ type: "spring", duration: 0.34, bounce: 0.12 }}
                className="w-full max-w-sm bg-white rounded-2xl p-6 border border-[#D6E4F2] shadow-xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-start justify-between gap-2 mb-5">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0B2A52]">
                      เข้าสู่ระบบผู้มีสิทธิโหวต
                    </h2>
                    <p className="text-xs text-[#384863] mt-1">
                      {pendingVoteTarget
                        ? `กรอกรหัส 6 หลัก เพื่อโหวตหมายเลข ${formatNumber(pendingVoteTarget.number)} ${displayName(pendingVoteTarget)}`
                        : "กรอกรหัส 6 หลักจากบัตร QR ที่ได้รับจากทีมงาน"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCodeModalOpen(false);
                      setPendingVoteTarget(null);
                    }}
                    aria-label="ปิดหน้าต่าง"
                    className="p-1.5 rounded-lg text-[#384863] hover:text-[#0B2A52] hover:bg-[#F4F9FF] cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>

                <form onSubmit={handleCodeLogin} className="space-y-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="voter-code-input"
                      className="block text-xs font-medium text-[#0B2A52]"
                    >
                      รหัสโหวต 6 หลัก
                    </label>
                    <input
                      id="voter-code-input"
                      type="text"
                      inputMode="text"
                      autoComplete="one-time-code"
                      autoCapitalize="characters"
                      autoCorrect="off"
                      spellCheck={false}
                      maxLength={10}
                      autoFocus
                      required
                      value={codeInput}
                      onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                      placeholder="A7K3M9"
                      className="w-full px-3.5 py-3 rounded-xl bg-[#F4F9FF] border border-[#D6E4F2] font-mono text-center text-lg font-bold tracking-[0.25em] uppercase text-[#0B2A52] focus:outline-none focus:bg-white focus:border-[#01428D] focus:ring-2 focus:ring-[#01428D]/15"
                    />
                    {codeError && (
                      <motion.p
                        initial={{ opacity: 0, x: -6 }}
                        animate={{ opacity: 1, x: [0, -5, 5, -3, 3, 0] }}
                        transition={{ duration: 0.3 }}
                        className="text-xs text-[#B42318] font-medium pt-0.5"
                      >
                        {codeError}
                      </motion.p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={codeBusy}
                    className="pressable btn-zebra w-full py-2.5 rounded-full font-display text-sm font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    {codeBusy ? "กำลังตรวจสอบ..." : "ยืนยันรหัส"}
                  </button>
                </form>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Fullscreen Photo Preview Modal */}
        <AnimatePresence>
          {previewContestant && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-50 bg-[#021A38]/80 backdrop-blur-xs flex items-center justify-center p-4"
              onClick={() => setPreviewContestant(null)}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.94, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 8 }}
                transition={{ type: "spring", duration: 0.36, bounce: 0.1 }}
                className="w-full max-w-md max-h-[92dvh] flex flex-col bg-white rounded-2xl overflow-hidden shadow-2xl border border-[#D6E4F2]"
                onClick={(e) => e.stopPropagation()}
              >
                <div
                  className="relative flex-1 min-h-0 aspect-[3/4] max-h-[60dvh] sm:max-h-[68dvh] w-full bg-[#0B2A52] select-none"
                  onTouchStart={(e) => {
                    touchStartXRef.current = e.touches[0]?.clientX ?? null;
                  }}
                  onTouchEnd={(e) => {
                    const startX = touchStartXRef.current;
                    touchStartXRef.current = null;
                    if (startX == null) return;
                    const dx = (e.changedTouches[0]?.clientX ?? startX) - startX;
                    if (Math.abs(dx) > 48) stepPreview(dx < 0 ? 1 : -1);
                  }}
                >
                  {previewMode === "video" && previewContestant.video_url ? (
                    <video
                      key={previewContestant.video_url}
                      src={previewContestant.video_url}
                      controls
                      playsInline
                      autoPlay
                      className="w-full h-full object-contain bg-black"
                    />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={previewContestant.photo_url}
                      alt={displayName(previewContestant)}
                      className="w-full h-full object-contain"
                    />
                  )}
                  <div className="absolute top-3 left-3 flex items-center gap-1.5">
                    <span className="px-2.5 py-1 rounded-full bg-[#01428D]/90 text-[#F4F9FF] font-mono text-sm font-bold tabular-nums">
                      {formatNumber(previewContestant.number)}
                    </span>
                    {filtered.length > 1 && previewIndex >= 0 && (
                      <span className="px-2 py-1 rounded-full bg-[#0B2A52]/75 text-white/90 font-mono text-[11px] tabular-nums">
                        {previewIndex + 1} / {filtered.length}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewContestant(null)}
                    aria-label="ปิดภาพขยาย"
                    className="pressable absolute top-3 right-3 w-10 h-10 inline-flex items-center justify-center rounded-full bg-[#0B2A52]/75 text-white hover:bg-[#0B2A52] cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                  {filtered.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() => stepPreview(-1)}
                        aria-label="ผู้เข้าประกวดก่อนหน้า"
                        className="pressable absolute left-2 top-1/2 -translate-y-1/2 w-11 h-11 inline-flex items-center justify-center rounded-full bg-[#01428D]/80 text-white hover:bg-[#01428D] cursor-pointer shadow-md"
                      >
                        <CaretLeft size={20} weight="bold" />
                      </button>
                      <button
                        type="button"
                        onClick={() => stepPreview(1)}
                        aria-label="ผู้เข้าประกวดถัดไป"
                        className="pressable absolute right-2 top-1/2 -translate-y-1/2 w-11 h-11 inline-flex items-center justify-center rounded-full bg-[#01428D]/80 text-white hover:bg-[#01428D] cursor-pointer shadow-md"
                      >
                        <CaretRight size={20} weight="bold" />
                      </button>
                      <span className="sm:hidden absolute bottom-2.5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-[#0B2A52]/70 text-white/85 text-[10px] whitespace-nowrap pointer-events-none">
                        ปัดซ้าย / ขวา เพื่อดูคนถัดไป
                      </span>
                    </>
                  )}
                </div>

                {previewContestant.video_url && (
                  <div className="px-3.5 pt-3 flex items-center justify-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPreviewMode("photo")}
                      className={`pressable flex-1 py-1.5 rounded-full font-display text-xs font-semibold cursor-pointer ${
                        previewMode === "photo"
                          ? "bg-[#01428D] text-white"
                          : "bg-[#EEF7FF] text-[#01428D] border border-[#C2E0FA]"
                      }`}
                    >
                      รูปภาพ
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewMode("video")}
                      className={`pressable flex-1 py-1.5 rounded-full font-display text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        previewMode === "video"
                          ? "bg-[#01428D] text-white"
                          : "bg-[#EEF7FF] text-[#01428D] border border-[#C2E0FA]"
                      }`}
                    >
                      <VideoCamera size={14} weight="fill" />
                      คลิปแนะนำตัว (≤15 วิ)
                    </button>
                  </div>
                )}

                <div className="p-3.5 sm:p-5 flex items-center justify-between gap-3 shrink-0">
                  <div className="min-w-0">
                    <h3 className="font-display text-lg font-bold text-[#0B2A52] truncate">
                      {displayName(previewContestant)}
                    </h3>
                    {previewContestant.nickname && (
                      <p className="text-xs text-[#384863] truncate">
                        {previewContestant.full_name}
                      </p>
                    )}
                    {previewContestant.costume_name && (
                      <p className="text-xs font-medium text-[#01428D] mt-1">
                        ชุด: {previewContestant.costume_name}
                      </p>
                    )}
                  </div>

                  {canVoteNow && voter?.voted_contestant_id !== previewContestant.id ? (
                    <button
                      type="button"
                      onClick={() => setConfirmTarget(previewContestant)}
                      className="pressable btn-leopard px-4 py-2.5 rounded-full font-display text-sm font-semibold shrink-0 whitespace-nowrap cursor-pointer"
                    >
                      {voter?.voted_contestant_id ? "ย้ายมาโหวต" : "โหวตท่านนี้"}
                    </button>
                  ) : !voter && votingStatus === "open" ? (
                    <button
                      type="button"
                      onClick={() => {
                        setPendingVoteTarget(previewContestant);
                        setCodeError(null);
                        setCodeModalOpen(true);
                      }}
                      className="pressable btn-zebra px-4 py-2.5 rounded-full font-display text-sm font-semibold shrink-0 whitespace-nowrap cursor-pointer"
                    >
                      กรอกรหัสเพื่อโหวต
                    </button>
                  ) : null}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Vote Confirm Modal */}
        <AnimatePresence>
          {confirmTarget && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 z-50 bg-[#0B2A52]/60 backdrop-blur-xs flex items-center justify-center p-4"
              onClick={() => !voteBusy && setConfirmTarget(null)}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 6 }}
                transition={{ type: "spring", duration: 0.32, bounce: 0.12 }}
                className="w-full max-w-sm bg-white rounded-2xl p-5 sm:p-6 shadow-2xl border border-[#D6E4F2]"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center gap-3.5 pb-4 border-b border-[#D6E4F2]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={confirmTarget.photo_url}
                    alt={displayName(confirmTarget)}
                    className="w-14 h-[74px] rounded-lg object-cover border border-[#D6E4F2] shrink-0"
                  />
                  <div className="min-w-0">
                    <span className="font-mono text-xs font-bold text-[#01428D] tabular-nums">
                      หมายเลข {formatNumber(confirmTarget.number)}
                    </span>
                    <h3 className="font-display text-lg font-bold text-[#0B2A52] truncate">
                      {displayName(confirmTarget)}
                    </h3>
                    {confirmTarget.costume_name && (
                      <p className="text-xs text-[#384863] truncate">
                        {confirmTarget.costume_name}
                      </p>
                    )}
                  </div>
                </div>

                <p className="text-sm text-[#384863] leading-relaxed py-4">
                  {votedContestant
                    ? `ยืนยันย้ายคะแนน (${voter?.vote_weight} คะแนน) จากหมายเลข ${formatNumber(votedContestant.number)} ${displayName(votedContestant)} ไปยังหมายเลข ${formatNumber(confirmTarget.number)} ${displayName(confirmTarget)}`
                    : `ยืนยันลงคะแนน (${voter?.vote_weight} คะแนน) ให้หมายเลข ${formatNumber(confirmTarget.number)} ${displayName(confirmTarget)} คุณสามารถเปลี่ยนตัวเลือกได้จนกว่าจะปิดโหวต`}
                </p>

                <div className="flex gap-2.5">
                  <button
                    type="button"
                    disabled={voteBusy}
                    onClick={() => setConfirmTarget(null)}
                    className="pressable btn-giraffe flex-1 py-2.5 rounded-full border border-[#D6E4F2] font-display text-sm font-medium cursor-pointer"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="button"
                    disabled={voteBusy}
                    onClick={confirmVote}
                    className="pressable btn-leopard flex-1 py-2.5 rounded-full font-display text-sm font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    {voteBusy ? "กำลังบันทึก..." : "ยืนยันโหวต"}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Sticky Floating Vote Status Bar (Mobile & Desktop Quick Access) */}
        <AnimatePresence>
          {voter ? (
            <motion.div
              key="floating-voter-bar"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16 }}
              transition={{ duration: 0.25, ease: EASE_OUT }}
              className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-30 w-[calc(100vw-1.5rem)] sm:w-auto max-w-md justify-between rounded-full bg-[#012E68]/95 backdrop-blur-md text-white px-3.5 py-2 min-h-[46px] shadow-xl border border-[#41B0FF]/35 flex items-center gap-2.5"
            >
              {votedContestant ? (
                <button
                  type="button"
                  onClick={() => setPreviewContestant(votedContestant)}
                  className="inline-flex items-center gap-2 min-w-0 text-left cursor-pointer"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={votedContestant.photo_url}
                    alt={displayName(votedContestant)}
                    className="w-7 h-7 rounded-full object-cover ring-1 ring-[#41B0FF] shrink-0"
                  />
                  <span className="text-xs sm:text-sm font-display font-semibold truncate">
                    เลือก #{formatNumber(votedContestant.number)} {displayName(votedContestant)}
                  </span>
                  <span className="text-[11px] text-[#A0D7FF] shrink-0">ดูรูป</span>
                </button>
              ) : (
                <span className="text-xs sm:text-sm text-[#E3F1FF] whitespace-nowrap px-1">
                  ยังไม่ลงคะแนน · {votingStatus === "open" ? "แตะรูปเพื่อโหวต" : statusInfo.label}
                </span>
              )}
              {showBackTop && (
                <button
                  type="button"
                  onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                  aria-label="กลับขึ้นด้านบน"
                  className="pressable p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white shrink-0 cursor-pointer"
                >
                  <ArrowUp size={15} weight="bold" />
                </button>
              )}
            </motion.div>
          ) : showBackTop ? (
            <motion.button
              key="floating-back-top"
              type="button"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              aria-label="กลับขึ้นด้านบน"
              className="pressable btn-giraffe fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-30 w-11 h-11 inline-flex items-center justify-center rounded-full shadow-lg border border-[#C2E0FA] cursor-pointer"
            >
              <ArrowUp size={18} weight="bold" />
            </motion.button>
          ) : null}
        </AnimatePresence>

        {/* Spring Toast */}
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ type: "spring", duration: 0.36, bounce: 0.16 }}
              className={`fixed left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl shadow-lg text-sm font-medium text-[#F4F9FF] bg-[#0B2A52] border border-white/10 flex items-center gap-2 max-w-[92vw] ${
                voter
                  ? "bottom-[calc(4.75rem+env(safe-area-inset-bottom))]"
                  : "bottom-[max(1.25rem,env(safe-area-inset-bottom))]"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  toast.tone === "err" ? "bg-[#F87171]" : "bg-[#41B0FF]"
                }`}
              />
              <span>{toast.text}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
