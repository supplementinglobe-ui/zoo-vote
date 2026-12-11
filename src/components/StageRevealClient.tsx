"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import {
  ArrowsOut,
  CaretLeft,
  CaretRight,
  Crown,
  Image as ImageIcon,
  Play,
} from "@phosphor-icons/react";
import {
  displayName,
  formatNumber,
  type ResultsSnapshot,
  type StageMode,
} from "@/lib/types";
import { InGlobeLogo, RankBadge, rankAnimal, ZooBackdrop } from "@/components/Zoo";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rot: number;
  vrot: number;
  life: number;
}

function CountUpScore({ target }: { target: number }) {
  const [val, setVal] = useState(0);

  useEffect(() => {
    let raf = 0;
    const duration = 680;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setVal(Math.round(target * eased));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);

  return <>{val}</>;
}

export default function StageRevealClient({
  galleryUrl,
  galleryQr,
}: {
  galleryUrl: string;
  galleryQr: string;
}) {
  const [snapshot, setSnapshot] = useState<ResultsSnapshot | null>(null);
  const [videoWinnerId, setVideoWinnerId] = useState<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lastCelebratedRankRef = useRef<number | null>(null);

  const launchConfetti = useCallback((isChampion: boolean) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const colors = isChampion
      ? ["#F37021", "#F5F9FF", "#41B0FF", "#FEF8F0"]
      : ["#41B0FF", "#F5F9FF", "#A0D7FF"];

    const spawnBurst = (cx: number, count: number) =>
      Array.from({ length: count }, () => ({
        x: canvas.width * cx,
        y: canvas.height * 0.42,
        vx: (Math.random() - 0.5) * 16,
        vy: -Math.random() * 15 - 5,
        size: 5 + Math.random() * 6,
        color: colors[Math.floor(Math.random() * colors.length)],
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.24,
        life: 1,
      }));

    const particles: Particle[] = isChampion
      ? [...spawnBurst(0.32, 95), ...spawnBurst(0.68, 95)]
      : spawnBurst(0.5, 95);

    let raf = 0;
    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = 0;
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.32;
        p.rot += p.vrot;
        p.life -= 0.008;
        if (p.life <= 0) continue;
        alive++;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.55);
        ctx.restore();
      }
      if (alive > 0) raf = requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
    raf = requestAnimationFrame(tick);
    window.setTimeout(() => cancelAnimationFrame(raf), 4800);
  }, []);

  useEffect(() => {
    let active = true;
    const pull = async () => {
      const res = await fetch("/api/admin/results", { cache: "no-store" });
      if (res.ok && active) {
        const data: ResultsSnapshot = await res.json();
        setSnapshot(data);
      }
    };
    void pull();
    const timer = window.setInterval(() => void pull(), 1500);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const updateStage = useCallback(
    async (patch: Partial<{ stage_mode: StageMode; stage_revealed_count: number }>) => {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (res.ok) {
        const { settings } = await res.json();
        setSnapshot((prev) => (prev ? { ...prev, settings } : prev));
      }
    },
    []
  );

  const settings = snapshot?.settings;
  const top10 = snapshot?.top10 ?? [];
  const poolSize = top10.length;
  const revealedCount = settings?.stage_revealed_count ?? 0;
  const currentIdx = poolSize - revealedCount;
  const currentWinner =
    settings?.stage_mode === "reveal" &&
    revealedCount > 0 &&
    currentIdx >= 0 &&
    currentIdx < poolSize
      ? top10[currentIdx]
      : null;

  const revealedList =
    revealedCount > 0 ? top10.slice(Math.max(0, poolSize - revealedCount)) : [];

  const showWinnerVideo = currentWinner !== null && videoWinnerId === currentWinner.id;

  useEffect(() => {
    if (currentWinner && currentWinner.rank <= 3) {
      if (lastCelebratedRankRef.current !== currentWinner.rank) {
        lastCelebratedRankRef.current = currentWinner.rank;
        launchConfetti(currentWinner.rank === 1);
      }
    } else if (!currentWinner) {
      lastCelebratedRankRef.current = null;
    }
  }, [currentWinner, launchConfetti]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (!settings) return;
      if (e.key === " " || e.key === "ArrowRight") {
        e.preventDefault();
        if (settings.stage_mode !== "reveal") {
          void updateStage({ stage_mode: "reveal" });
        } else if (revealedCount < poolSize) {
          void updateStage({ stage_revealed_count: revealedCount + 1 });
        }
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        if (settings.stage_mode === "reveal" && revealedCount > 0) {
          void updateStage({ stage_revealed_count: revealedCount - 1 });
        }
      } else if (e.key.toLowerCase() === "f") {
        if (!document.fullscreenElement) {
          void document.documentElement.requestFullscreen();
        } else {
          void document.exitFullscreen();
        }
      } else if (e.key.toLowerCase() === "s") {
        void updateStage({ stage_mode: "summary" });
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [settings, revealedCount, poolSize, updateStage]);

  const turnoutPct = snapshot?.stats.total_voters
    ? Math.round((snapshot.stats.voted_voters / snapshot.stats.total_voters) * 100)
    : 0;

  return (
    <MotionConfig reducedMotion="user">
      <div className="grain-surface min-h-[100dvh] w-full relative overflow-x-clip bg-[#012859] text-[#F5F9FF] flex flex-col select-none">
        <ZooBackdrop night />
        {/* Ambient drifting cinema spotlight */}
        <div
          className="ambient-glow pointer-events-none absolute inset-0 z-[1]"
          style={{
            backgroundImage:
              currentWinner?.rank === 1
                ? "radial-gradient(circle at 42% 20%, rgba(243,112,33, 0.2), transparent 55%), radial-gradient(circle at 75% 80%, rgba(65,176,255, 0.1), transparent 50%)"
                : "radial-gradient(circle at 48% 12%, rgba(65,176,255, 0.14), transparent 55%)",
          }}
        />
        <canvas ref={canvasRef} className="fixed inset-0 pointer-events-none z-40" />

        {/* Minimal Cinema Top Bar */}
        <header className="relative z-10 px-3 sm:px-8 lg:px-10 py-2.5 sm:py-3 min-h-14 sm:min-h-18 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-white/[0.08] bg-[#012452]/55 backdrop-blur-sm">
          <div className="flex items-center gap-3 min-w-0">
            <InGlobeLogo variant="white_orange" showLab className="h-7 sm:h-10 w-auto shrink-0" />
            <div className="hidden md:block min-w-0 border-l border-white/15 pl-3.5">
              <h1 className="font-display text-lg lg:text-xl font-bold tracking-[-0.01em] text-[#F5F9FF] leading-tight truncate">
                {settings?.event_title ?? "Zoo Costume Award"}
              </h1>
              <p className="text-[11px] text-[#9DB7D6] truncate">
                บริษัท อิน โกลบ แลบบอราทอรี จำกัด
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 opacity-95 sm:opacity-60 hover:opacity-100 transition-opacity shrink-0 max-w-full overflow-x-auto no-scrollbar">
            {(
              [
                ["standby", "Standby"],
                ["reveal", "ประกาศผล"],
                ["summary", "สรุป Top 10"],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => void updateStage({ stage_mode: mode })}
                className={`pressable whitespace-nowrap shrink-0 px-2.5 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-xs font-display font-semibold cursor-pointer ${
                  settings?.stage_mode === mode
                    ? "btn-giraffe"
                    : "bg-white/10 text-white/85 hover:bg-white/15"
                }`}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                if (!document.fullscreenElement) {
                  void document.documentElement.requestFullscreen();
                } else {
                  void document.exitFullscreen();
                }
              }}
              aria-label="สลับเต็มจอ"
              className="pressable shrink-0 p-1.5 sm:p-2 rounded-full bg-white/10 hover:bg-white/15 cursor-pointer"
            >
              <ArrowsOut size={15} />
            </button>
          </div>
        </header>

        {/* Main Stage Area */}
        <main className="relative z-10 flex-1 flex items-center justify-center p-4 sm:p-10 lg:p-12">
          {!snapshot || !settings ? (
            <p className="text-base text-[#9DB7D6]">กำลังเชื่อมต่อข้อมูลเวที...</p>
          ) : (
            <AnimatePresence mode="wait">
              {settings.stage_mode === "standby" ? (
                /* MODE 1: STANDBY QR + TURNOUT */
                <motion.div
                  key="stage-standby"
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.35, ease: EASE_OUT }}
                  className="max-w-5xl w-full grid md:grid-cols-12 gap-6 sm:gap-10 items-center"
                >
                  <div className="md:col-span-7 min-w-0 space-y-5 sm:space-y-7">
                    <div className="inline-flex items-center gap-2 text-xs font-medium text-[#41B0FF]">
                      <span className="relative flex h-2 w-2">
                        {settings.voting_status === "open" && (
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#41B0FF] opacity-60" />
                        )}
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-[#41B0FF]" />
                      </span>
                      {settings.voting_status === "open"
                        ? "กำลังเปิดรับคะแนน"
                        : settings.voting_status === "closed"
                          ? "ปิดรับคะแนนแล้ว · เตรียมประกาศผล"
                          : "เตรียมพร้อมก่อนเปิดโหวต"}
                    </div>

                    <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-[-0.01em] leading-[1.22] text-balance">
                      สแกนชมชุดสวนสัตว์ และร่วมลุ้นรางวัล Top 10
                    </h2>

                    <div className="rounded-xl bg-[#012E68]/82 backdrop-blur-md border border-[#41B0FF]/25 p-4 sm:p-6 space-y-3">
                      <div className="flex items-baseline justify-between">
                        <span className="text-sm text-[#9DB7D6]">ผู้มีสิทธิลงคะแนนแล้ว</span>
                        <span className="font-mono text-3xl font-bold text-[#F5F9FF] tabular-nums">
                          {snapshot.stats.voted_voters}
                          <span className="text-lg text-[#9DB7D6]">
                            {" "}
                            / {snapshot.stats.total_voters}
                          </span>
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                        <motion.div
                          className="h-full bg-[#41B0FF] rounded-full"
                          initial={false}
                          animate={{ width: `${turnoutPct}%` }}
                          transition={{ type: "spring", duration: 0.6, bounce: 0.05 }}
                        />
                      </div>
                      <p className="text-xs text-[#9DB7D6] tabular-nums">
                        ผู้เข้าประกวดขึ้นระบบแล้ว {snapshot.stats.photographed_contestants} ท่าน · คะแนนถูกเก็บเป็นความลับจนกว่าจะเปิดผล
                      </p>
                    </div>
                  </div>

                  <motion.div
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.45, delay: 0.1, ease: EASE_OUT }}
                    className="md:col-span-5 min-w-0 flex flex-col items-center"
                  >
                    <div className="p-3 sm:p-4 rounded-2xl bg-white shadow-2xl">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={galleryQr}
                        alt="QR เข้าชมคลังภาพ"
                        className="w-52 h-52 sm:w-72 sm:h-72"
                      />
                    </div>
                    <p className="mt-3 sm:mt-4 font-mono text-xs text-[#9DB7D6] text-center break-all">{galleryUrl}</p>
                  </motion.div>
                </motion.div>
              ) : settings.stage_mode === "reveal" ? (
                /* MODE 2: CINEMATIC COUNTDOWN 10 -> 1 */
                <motion.div
                  key="stage-reveal"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  className="max-w-7xl w-full grid lg:grid-cols-12 gap-6 sm:gap-8 items-center"
                >
                  <div className="lg:col-span-8 min-w-0 flex flex-col items-center">
                    <AnimatePresence mode="wait">
                      {!currentWinner ? (
                        <motion.div
                          key="curtain"
                          initial={{ opacity: 0, scale: 0.96 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.96 }}
                          transition={{ duration: 0.35, ease: EASE_OUT }}
                          className="text-center space-y-5 py-16"
                        >
                          <div className="mx-auto flex flex-wrap justify-center gap-2.5 max-w-xl">
                            {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].slice(-Math.max(poolSize, 1)).map((r, i) => (
                              <span
                                key={r}
                                className="bob inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-mono font-bold text-[#F5F9FF]"
                                style={{ animationDelay: `${i * -0.12}s` }}
                              >
                                <span className={`w-4 h-4 rounded-full ring-1 ring-white/85 ${rankAnimal(r).pattern}`} />
                                <span>#{r}</span>
                              </span>
                            ))}
                          </div>
                          <h2 className="font-display text-4xl sm:text-5xl font-semibold tracking-[-0.03em]">
                            ประกาศผลรางวัล Top {poolSize}
                          </h2>
                          <p className="text-base text-[#9DB7D6]">
                            กด Space หรือปุ่มจากรีโมตมือถือเพื่อเปิดอันดับที่ {poolSize}
                          </p>
                        </motion.div>
                      ) : (
                        <motion.div
                          key={`winner-${currentWinner.id}-${currentWinner.rank}`}
                          initial={{ opacity: 0, y: 20, scale: 0.97 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: -14, scale: 0.98 }}
                          transition={{ type: "spring", duration: 0.52, bounce: 0.12 }}
                          className={`w-full max-w-3xl rounded-2xl p-4 sm:p-8 bg-[#012E68]/82 backdrop-blur-md border grid sm:grid-cols-12 gap-5 sm:gap-7 items-center ${
                            currentWinner.rank === 1
                              ? "border-[#F37021]/60 shadow-[0_0_100px_-15px_rgba(243,112,33,0.34)]"
                              : "border-[#41B0FF]/25"
                          }`}
                        >
                          {/* Curtain Wipe Portrait Reveal */}
                          <div className={`sm:col-span-6 min-w-0 relative p-2.5 rounded-2xl ${rankAnimal(currentWinner.rank).pattern}`}>
                            {currentWinner.rank === 1 && (
                              <span
                                className="roar-in absolute -top-3 -right-3 sm:-top-5 sm:-right-5 z-10 w-11 h-11 sm:w-14 sm:h-14 rounded-full bg-[#F37021] text-white ring-4 ring-[#FFD89A] flex items-center justify-center shadow-xl"
                                style={{ animationDelay: "0.4s" }}
                              >
                                <Crown size={26} weight="fill" />
                              </span>
                            )}
                            <motion.div
                              initial={{ clipPath: "inset(100% 0% 0% 0%)" }}
                              animate={{ clipPath: "inset(0% 0% 0% 0%)" }}
                              transition={{ duration: 0.62, ease: EASE_OUT }}
                              className="relative aspect-[3/4] rounded-xl overflow-hidden bg-black/50 border border-white/10"
                            >
                              {showWinnerVideo && currentWinner.video_url ? (
                                <video
                                  key={currentWinner.video_url}
                                  src={currentWinner.video_url}
                                  controls
                                  playsInline
                                  autoPlay
                                  className="w-full h-full object-contain bg-black"
                                />
                              ) : (
                                currentWinner.photo_url && (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={currentWinner.photo_url}
                                    alt={displayName(currentWinner)}
                                    className="w-full h-full object-cover"
                                  />
                                )
                              )}
                              <span className="absolute top-3 left-3 px-3 py-1 rounded-md bg-[#021A38]/85 text-[#F5F9FF] font-mono text-lg font-bold tabular-nums">
                                {formatNumber(currentWinner.number)}
                              </span>
                              {currentWinner.video_url && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setVideoWinnerId((cur) =>
                                      cur === currentWinner.id ? null : currentWinner.id
                                    )
                                  }
                                  className="pressable absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#01428D]/90 hover:bg-[#01428D] text-white font-display text-xs font-semibold shadow-lg cursor-pointer"
                                >
                                  {showWinnerVideo ? (
                                    <>
                                      <ImageIcon size={14} weight="fill" />
                                      ดูรูปภาพ
                                    </>
                                  ) : (
                                    <>
                                      <Play size={14} weight="fill" className="text-[#41B0FF]" />
                                      เล่นคลิป 15 วิ
                                    </>
                                  )}
                                </button>
                              )}
                            </motion.div>
                          </div>

                          {/* Staggered Winner Typography & Count-Up Score */}
                          <div className="sm:col-span-6 min-w-0 space-y-4 sm:space-y-5">
                            <motion.div
                              initial={{ opacity: 0, scale: 0.9, y: 8 }}
                              animate={{ opacity: 1, scale: 1, y: 0 }}
                              transition={{
                                type: "spring",
                                duration: 0.45,
                                bounce: 0.22,
                                delay: 0.12,
                              }}
                              className="inline-flex flex-wrap items-center gap-3"
                            >
                              <RankBadge rank={currentWinner.rank} className="w-14 h-14 sm:w-16 sm:h-16 text-2xl sm:text-3xl" />
                              <span
                                className={`px-3.5 py-1.5 rounded-full font-display text-sm font-semibold ${
                                  currentWinner.rank === 1
                                    ? "bg-[#F37021] text-white"
                                    : "bg-white/10 text-[#F5F9FF]"
                                }`}
                              >
                                {currentWinner.rank === 1 && <Crown size={16} weight="fill" className="inline -mt-0.5 mr-1" />}
                                {currentWinner.rank === 1 ? "ชนะเลิศ อันดับที่ 1" : `รางวัลอันดับที่ ${currentWinner.rank}`}
                              </span>
                            </motion.div>

                            <motion.div
                              initial={{ opacity: 0, y: 12 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ duration: 0.42, delay: 0.2, ease: EASE_OUT }}
                              className="space-y-1"
                            >
                              <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-[-0.01em] leading-[1.18] text-white break-words">
                                {displayName(currentWinner)}
                              </h2>
                              {currentWinner.nickname && (
                                <p className="text-base text-[#9DB7D6]">
                                  {currentWinner.full_name}
                                </p>
                              )}
                            </motion.div>

                            {currentWinner.costume_name && (
                              <motion.p
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.35, delay: 0.28, ease: EASE_OUT }}
                                className="inline-block px-3 py-1 rounded-md bg-white/[0.07] text-sm text-[#41B0FF] font-medium"
                              >
                                ชุด: {currentWinner.costume_name}
                              </motion.p>
                            )}

                            <motion.div
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ duration: 0.4, delay: 0.32, ease: EASE_OUT }}
                              className="pt-4 border-t border-white/10 flex items-baseline gap-2.5"
                            >
                              <span
                                className={`font-mono text-5xl font-bold tabular-nums ${
                                  currentWinner.rank === 1 ? "text-[#F37021]" : "text-[#41B0FF]"
                                }`}
                              >
                                <CountUpScore target={currentWinner.total_score} />
                              </span>
                              <span className="text-base text-[#9DB7D6]">คะแนน</span>
                            </motion.div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <div className="mt-6 flex items-center gap-2.5 opacity-90 sm:opacity-60 hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        disabled={revealedCount <= 0}
                        onClick={() => void updateStage({ stage_revealed_count: revealedCount - 1 })}
                        className="pressable px-4 py-2 rounded-full bg-white/10 hover:bg-white/15 disabled:opacity-30 inline-flex items-center gap-1 text-xs font-medium cursor-pointer"
                      >
                        <CaretLeft size={15} />
                        ก่อนหน้า
                      </button>
                      <button
                        type="button"
                        disabled={revealedCount >= poolSize}
                        onClick={() => void updateStage({ stage_revealed_count: revealedCount + 1 })}
                        className="pressable btn-zebra px-5 py-2 rounded-full font-display font-semibold disabled:opacity-30 inline-flex items-center gap-1 text-xs cursor-pointer"
                      >
                        {revealedCount < poolSize
                          ? `เปิดอันดับที่ ${poolSize - revealedCount}`
                          : "เปิดครบแล้ว"}
                        <CaretRight size={15} />
                      </button>
                    </div>
                  </div>

                  {/* Right Rail: Animated Hall of Fame */}
                  <aside className="lg:col-span-4 min-w-0 w-full rounded-2xl bg-[#012E68]/82 backdrop-blur-md border border-[#41B0FF]/25 p-4 sm:p-5 space-y-2.5 max-h-[75dvh] overflow-y-auto">
                    <div className="flex items-center justify-between pb-2.5 border-b border-white/10 text-xs text-[#9DB7D6]">
                      <span className="font-display font-medium text-[#F5F9FF]">
                        อันดับที่ประกาศแล้ว
                      </span>
                      <span className="font-mono tabular-nums">
                        {revealedList.length} / {poolSize}
                      </span>
                    </div>
                    {revealedList.length === 0 ? (
                      <p className="text-xs text-[#9DB7D6] py-8 text-center">
                        รอเปิดอันดับที่ {poolSize}
                      </p>
                    ) : (
                      <AnimatePresence initial={false}>
                        {revealedList.map((w) => {
                          const isCurrent = currentWinner?.id === w.id;
                          return (
                            <motion.div
                              key={w.id}
                              layout="position"
                              initial={{ opacity: 0, x: 16, scale: 0.96 }}
                              animate={{ opacity: 1, x: 0, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.95 }}
                              transition={{ type: "spring", duration: 0.42, bounce: 0.14 }}
                              className={`flex items-center gap-2.5 p-2 rounded-xl border transition-colors ${
                                isCurrent
                                  ? "bg-white/[0.11] border-white/25"
                                  : "bg-transparent border-white/[0.06]"
                              }`}
                            >
                              <span className={`w-1.5 self-stretch rounded-full shrink-0 ${rankAnimal(w.rank).pattern}`} />
                              <RankBadge rank={w.rank} className="w-10 h-10 text-xl" />
                              {w.photo_url && (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={w.photo_url}
                                  alt={displayName(w)}
                                  className="w-9 h-11 rounded-md object-cover shrink-0"
                                />
                              )}
                              <div className="min-w-0 flex-1">
                                <p className="font-display font-medium text-sm truncate">
                                  <span className="font-mono text-xs text-[#9DB7D6] mr-1.5">
                                    {formatNumber(w.number)}
                                  </span>
                                  {displayName(w)}
                                </p>
                                <p className="text-xs text-[#9DB7D6] truncate">
                                  {w.costume_name || w.full_name}
                                </p>
                              </div>
                              <span className="font-mono font-bold text-[#41B0FF] tabular-nums text-sm">
                                {w.total_score}
                              </span>
                            </motion.div>
                          );
                        })}
                      </AnimatePresence>
                    )}
                  </aside>
                </motion.div>
              ) : (
                /* MODE 3: STAGGERED TOP 10 SUMMARY BOARD */
                <motion.div
                  key="stage-summary"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  className="max-w-7xl w-full space-y-6"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/10 pb-3 sm:pb-4">
                    <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-[-0.01em] leading-[1.2]">
                      ผู้ชนะรางวัลการแต่งกายธีมสวนสัตว์ Top {poolSize}
                    </h2>
                    <span className="font-mono text-xs text-[#9DB7D6]">
                      IN GLOBE LABORATORY
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
                    {top10.map((w, idx) => (
                      <motion.div
                        key={w.id}
                        initial={{ opacity: 0, y: 18, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{
                          duration: 0.38,
                          delay: idx * 0.045,
                          ease: EASE_OUT,
                        }}
                        className={`rounded-xl overflow-hidden p-1.5 flex flex-col ${rankAnimal(w.rank).pattern} ${
                          w.rank === 1 ? "shadow-[0_0_60px_-10px_rgba(243,112,33,0.6)]" : ""
                        }`}
                      >
                        <div className="relative aspect-[3/4] bg-black/40 rounded-lg overflow-hidden">
                          {w.photo_url && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={w.photo_url}
                              alt={displayName(w)}
                              className="w-full h-full object-cover"
                            />
                          )}
                          <span className="absolute top-2 left-2">
                            <RankBadge rank={w.rank} className="w-11 h-11 text-2xl" />
                          </span>
                          <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-[#021A38]/85 text-[#F5F9FF] font-mono text-xs font-bold tabular-nums">
                            {w.total_score} คะแนน
                          </span>
                        </div>
                        <div className="p-3 mt-1.5 rounded-lg bg-[#012E68]/92 space-y-1">
                          <div className="flex items-center justify-between gap-1 text-[11px] font-display font-semibold">
                            <span className={w.rank === 1 ? "text-[#F37021]" : "text-[#41B0FF]"}>
                              {w.rank === 1 && <Crown size={12} weight="fill" className="inline -mt-0.5 mr-1" />}
                              {w.rank === 1 ? "ชนะเลิศ อันดับ 1" : `อันดับที่ ${w.rank}`}
                            </span>
                          </div>
                          <p className="font-display font-semibold text-sm truncate">
                            <span className="font-mono text-xs text-[#9DB7D6] mr-1">
                              {formatNumber(w.number)}
                            </span>
                            {displayName(w)}
                          </p>
                          <p className="text-xs text-[#9DB7D6] truncate">
                            {w.costume_name || w.full_name}
                          </p>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          )}
        </main>
      </div>
    </MotionConfig>
  );
}
