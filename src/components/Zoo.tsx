// Zoo theme pieces: IN GLOBE brand mark, living jungle backdrop, rank animal identities.

export function InGlobeLogo({
  variant = "blue",
  className = "h-8 w-auto",
}: {
  variant?: "blue" | "gradient" | "white_orange";
  showLab?: boolean;
  className?: string;
}) {
  const src = variant === "white_orange" ? "/inglobe-logo-white.png" : "/inglobe-logo.png";
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt="IN GLOBE LABORATORY"
      width={694}
      height={179}
      className={`object-contain select-none ${className}`}
    />
  );
}

export const RANK_ANIMALS = [
  { emoji: "🦁", name: "สิงโต", pattern: "pat-lion" },
  { emoji: "🐘", name: "ช้าง", pattern: "pat-elephant" },
  { emoji: "🐯", name: "เสือ", pattern: "pat-tiger" },
  { emoji: "🐆", name: "เสือดาว", pattern: "pat-leopard" },
  { emoji: "🦓", name: "ม้าลาย", pattern: "pat-zebra" },
  { emoji: "🦒", name: "ยีราฟ", pattern: "pat-giraffe" },
  { emoji: "🐼", name: "แพนด้า", pattern: "pat-panda" },
  { emoji: "🦩", name: "ฟลามิงโก", pattern: "pat-flamingo" },
  { emoji: "🦜", name: "นกแก้ว", pattern: "pat-parrot" },
  { emoji: "🐧", name: "เพนกวิน", pattern: "pat-penguin" },
] as const;

export const rankAnimal = (rank: number) => RANK_ANIMALS[(Math.max(1, rank) - 1) % RANK_ANIMALS.length];

/** Round animal-pattern medal with the animal + rank number. Size via className (w/h/text). */
export function RankBadge({ rank, className = "w-10 h-10 text-xl" }: { rank: number; className?: string }) {
  const a = rankAnimal(rank);
  return (
    <span
      title={`อันดับ ${rank} · ${a.name}`}
      className={`relative inline-flex items-center justify-center rounded-full shrink-0 ring-2 ring-white shadow-md ${a.pattern} ${className}`}
    >
      <span className="flex items-center justify-center w-[72%] h-[72%] rounded-full bg-white/85 leading-none">
        <span className="text-[0.8em]">{a.emoji}</span>
      </span>
      <span className="absolute -bottom-1 -right-1 min-w-[1.5rem] h-6 px-1 rounded-full bg-[#01428D] text-white font-mono text-[11px] font-bold flex items-center justify-center ring-2 ring-white tabular-nums">
        {rank}
      </span>
    </span>
  );
}

const FROND = "M0 0 C 40 -30, 95 -22, 125 32 C 88 2, 42 -4, 0 0 Z";
const LEAF = "M0 0 C 30 -38, 90 -38, 120 0 C 90 38, 30 38, 0 0 Z";
const FRONDS = [[-80, 1], [-35, 1], [0, 1], [32, 1], [-35, -1], [0, -1], [32, -1]] as const;

function Palm({ className, trunk, leaf }: { className: string; trunk: string; leaf: string }) {
  return (
    <svg viewBox="0 0 260 440" className={className} aria-hidden="true">
      <path d="M128 440 C 120 340, 142 230, 130 130" stroke={trunk} strokeWidth="16" fill="none" strokeLinecap="round" />
      <g transform="translate(130 130)">
        {FRONDS.map(([a, s]) => (
          <path key={`${a}${s}`} d={FROND} fill={leaf} transform={`scale(${s} 1) rotate(${a})`} />
        ))}
      </g>
    </svg>
  );
}

function LeafCluster({ className, fill, rib, flip = false }: { className: string; fill: string; rib: string; flip?: boolean }) {
  return (
    <svg viewBox="0 0 300 260" className={className} aria-hidden="true" style={flip ? { transform: "scaleX(-1)" } : undefined}>
      <g transform="translate(20 250)">
        {[-80, -58, -36, -14].map((a) => (
          <g key={a} transform={`rotate(${a}) scale(1.6)`}>
            <path d={LEAF} fill={fill} />
            <path d="M0 0 L118 0" stroke={rib} strokeWidth="1.5" />
          </g>
        ))}
      </g>
    </svg>
  );
}

function Vine({ length, color, leaf }: { length: number; color: string; leaf: string }) {
  const leaves = Math.floor(length / 34);
  return (
    <svg width="44" height={length} viewBox={`0 0 44 ${length}`} aria-hidden="true">
      <path d={`M22 0 Q 30 ${length / 3} 18 ${(length * 2) / 3} T 22 ${length}`} stroke={color} strokeWidth="2.5" fill="none" />
      {Array.from({ length: leaves }, (_, i) => (
        <ellipse
          key={i}
          cx={i % 2 ? 30 : 14}
          cy={20 + i * 34}
          rx="9"
          ry="5"
          fill={leaf}
          transform={`rotate(${i % 2 ? 30 : -30} ${i % 2 ? 30 : 14} ${20 + i * 34})`}
        />
      ))}
    </svg>
  );
}

const VINES = [
  { left: "4%", len: 160, delay: "0s" },
  { left: "17%", len: 100, delay: "-2s" },
  { left: "33%", len: 140, delay: "-5s" },
  { left: "58%", len: 90, delay: "-1s" },
  { left: "74%", len: 170, delay: "-4s" },
  { left: "90%", len: 120, delay: "-6s" },
];

const GRASS = Array.from({ length: 180 }, (_, i) => {
  const x = i * 8.1;
  const h = 22 + ((i * 37) % 24) * 1.9;
  return `M${x} 72 Q ${x + 3} ${72 - h / 2} ${x + (i % 2 ? 7 : -4)} ${72 - h} L ${x + 7.5} 72 Z`;
}).join(" ");

const FIREFLIES = [
  { top: "18%", left: "14%", delay: "0s", dur: "4.2s", color: "#41B0FF" },
  { top: "28%", left: "82%", delay: "-1.5s", dur: "5.1s", color: "#FEF8F0" },
  { top: "48%", left: "24%", delay: "-2.8s", dur: "4.7s", color: "#41B0FF" },
  { top: "62%", left: "76%", delay: "-0.7s", dur: "5.6s", color: "#FEF8F0" },
  { top: "36%", left: "54%", delay: "-3.4s", dur: "4.4s", color: "#41B0FF" },
  { top: "74%", left: "38%", delay: "-2.1s", dur: "5.3s", color: "#FEF8F0" },
] as const;

function MonsteraCorner({
  className,
  fill,
  rib,
  flip = false,
}: {
  className: string;
  fill: string;
  rib: string;
  flip?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 240 200"
      className={className}
      aria-hidden="true"
      style={flip ? { transform: "scaleX(-1)" } : undefined}
    >
      <g transform="translate(8 8)">
        {[12, 34, 58, 80].map((a) => (
          <g key={a} transform={`rotate(${a}) scale(1.25)`}>
            <path d={LEAF} fill={fill} />
            <path d="M0 0 L114 0" stroke={rib} strokeWidth="1.4" />
          </g>
        ))}
      </g>
    </svg>
  );
}

const WALKERS = [
  { emoji: "🦒", dir: "right", bottom: "28px", size: "text-4xl sm:text-6xl", dur: "75s", delay: "-12s" },
  { emoji: "🐘", dir: "left", bottom: "18px", size: "text-4xl sm:text-6xl", dur: "95s", delay: "-40s" },
  { emoji: "🦓", dir: "right", bottom: "14px", size: "text-3xl sm:text-5xl", dur: "58s", delay: "-33s" },
  { emoji: "🦏", dir: "left", bottom: "24px", size: "text-3xl sm:text-5xl", dur: "82s", delay: "-5s" },
] as const;

export function ZooBackdrop({ night = false, subtle = false }: { night?: boolean; subtle?: boolean }) {
  const c = night
    ? {
        sky: "linear-gradient(155deg,#012554 0%,#01428D 55%,#1274D4 100%)",
        arc: "#41B0FF",
        back: "#083A7A",
        mid: "#0E509E",
        front: "#0A438A",
        trunk: "#2A67AD",
        leaf: "#1A6CC9",
        rib: "#41B0FF",
        vine: "#3396F2",
        op: subtle ? "opacity-45" : "opacity-85",
      }
    : {
        sky: "linear-gradient(180deg,#AEE0FF 0%,#E3F3FF 32%,#F4FAFF 68%,#D6ECFF 100%)",
        arc: "#41B0FF",
        back: "#C4E5FF",
        mid: "#8AD0FF",
        front: "#2693F2",
        trunk: "#6495CC",
        leaf: "#41B0FF",
        rib: "#126FD1",
        vine: "#2E9DF7",
        op: subtle ? "opacity-45" : "opacity-100",
      };

  return (
    <div aria-hidden="true" className={`pointer-events-none fixed inset-0 z-0 overflow-hidden select-none ${c.op}`} style={{ background: c.sky }}>
      {/* IN GLOBE circle motif (CP-C eccentric nested rings) */}
      <svg viewBox="0 0 420 420" className="absolute -top-36 -right-36 w-[580px] h-[580px] opacity-45">
        {[58, 80, 104, 128, 152, 176, 200].map((r, i) => (
          <circle
            key={r}
            cx={224 - i * 4}
            cy={196 + i * 3}
            r={r}
            fill="none"
            stroke={c.arc}
            strokeWidth="1.2"
          />
        ))}
        <circle cx="224" cy="196" r="40" fill={night ? "#41B0FF" : "#FFFFFF"} opacity={night ? 0.22 : 0.88} />
      </svg>

      {/* Distant treelines */}
      <svg viewBox="0 0 1440 320" preserveAspectRatio="none" className="absolute bottom-0 left-0 w-full h-[42vh] opacity-80">
        <path fill={c.back} d="M0 180 C60 120 120 130 160 170 C200 110 280 100 320 160 C360 120 430 120 470 165 C520 100 600 110 640 170 C690 120 760 120 800 160 C850 95 930 105 970 165 C1010 125 1080 120 1120 168 C1170 105 1250 110 1290 165 C1330 125 1400 125 1440 160 L1440 320 L0 320 Z" />
        <path fill={c.mid} d="M0 240 C80 190 150 200 200 235 C260 185 340 190 390 238 C450 180 540 190 590 240 C650 195 720 200 770 236 C840 180 930 190 980 240 C1040 195 1110 198 1160 236 C1220 185 1300 190 1350 238 C1390 210 1420 210 1440 225 L1440 320 L0 320 Z" />
      </svg>

      {/* Palms framing the edges */}
      <div className="absolute bottom-0 -left-10 sm:-left-10 w-[135px] sm:w-[300px] sway-slow">
        <Palm className="w-full h-auto" trunk={c.trunk} leaf={c.leaf} />
      </div>
      <div className="absolute bottom-0 -right-10 sm:-right-12 w-[125px] sm:w-[280px] sway" style={{ animationDelay: "-3s" }}>
        <Palm className="w-full h-auto" trunk={c.trunk} leaf={c.front} />
      </div>
      <div className="hidden lg:block absolute bottom-0 left-[38%] w-[170px] opacity-60 sway" style={{ animationDelay: "-5s" }}>
        <Palm className="w-full h-auto" trunk={c.trunk} leaf={c.mid} />
      </div>

      {/* Hanging vines (fewer on narrow phones to keep sky airy) */}
      {(subtle ? VINES.filter((_, idx) => idx % 2 === 0) : VINES).map((v, idx) => (
        <div
          key={v.left}
          className={`absolute top-0 vine-sway ${idx % 2 === 1 ? "hidden sm:block" : ""}`}
          style={{ left: v.left, animationDelay: v.delay }}
        >
          <Vine length={v.len} color={c.vine} leaf={c.leaf} />
        </div>
      ))}

      {!subtle && (
        <>
          {/* Tropical fern/monstera corner canopy */}
          <div className="absolute -top-4 -left-4 w-[105px] sm:w-[210px] opacity-75 sm:opacity-80 sway-slow">
            <MonsteraCorner className="w-full h-auto" fill={c.leaf} rib={c.rib} />
          </div>
          <div className="absolute -top-4 -right-4 w-[105px] sm:w-[210px] opacity-75 sm:opacity-80 sway-slow" style={{ animationDelay: "-4s" }}>
            <MonsteraCorner className="w-full h-auto" fill={c.front} rib={c.rib} flip />
          </div>

          {/* Monkey swinging on a vine */}
          <div className="absolute top-0 left-[46%] swing drop-shadow-[0_4px_10px_rgba(1,66,141,0.16)]" style={{ animationDelay: "-1s" }}>
            <div className="mx-auto w-[2px] h-20 sm:h-36" style={{ background: c.vine }} />
            <div className="text-3xl sm:text-5xl -mt-2 -ml-[14px] sm:-ml-[18px]">🐒</div>
          </div>

          {/* Parrot flying across */}
          <div className="absolute top-[18%] left-0 walk-right drop-shadow-[0_4px_10px_rgba(1,66,141,0.16)]" style={{ animationDuration: "38s", animationDelay: "-8s" }}>
            <div className="flap text-2xl sm:text-4xl">
              <span className="inline-block" style={{ transform: "scaleX(-1)" }}>🦜</span>
            </div>
          </div>
          <div className="hidden sm:block absolute top-[30%] left-0 walk-left drop-shadow-[0_4px_10px_rgba(1,66,141,0.16)]" style={{ animationDuration: "52s", animationDelay: "-30s" }}>
            <div className="flap text-3xl" style={{ animationDelay: "-0.4s" }}>🕊️</div>
          </div>

          {/* Butterflies */}
          <div className="absolute top-[52%] left-[12%] text-xl sm:text-2xl flutter drop-shadow-[0_4px_10px_rgba(1,66,141,0.16)]">🦋</div>
          <div className="hidden sm:block absolute top-[40%] right-[18%] text-xl flutter drop-shadow-[0_4px_10px_rgba(1,66,141,0.16)]" style={{ animationDelay: "-4s", animationDuration: "12s" }}>🦋</div>

          {/* Walking wildlife parade */}
          {WALKERS.map((w) => (
            <div
              key={w.emoji}
              className={`absolute left-0 drop-shadow-[0_4px_10px_rgba(1,66,141,0.16)] ${w.dir === "right" ? "walk-right" : "walk-left"}`}
              style={{ bottom: w.bottom, animationDuration: w.dur, animationDelay: w.delay }}
            >
              <div className={`bob ${w.size}`}>
                <span className="inline-block" style={w.dir === "right" ? { transform: "scaleX(-1)" } : undefined}>
                  {w.emoji}
                </span>
              </div>
            </div>
          ))}

          {/* Lion peeking from the bush */}
          <div className="absolute bottom-5 left-[22%] h-14 sm:h-20 overflow-hidden drop-shadow-[0_4px_10px_rgba(1,66,141,0.16)]">
            <div className="peek text-4xl sm:text-6xl">🦁</div>
          </div>

          {/* Foreground leaves + grass */}
          <LeafCluster className="absolute -bottom-5 -left-5 w-[125px] sm:w-[280px]" fill={c.front} rib={c.rib} />
          <LeafCluster className="absolute -bottom-5 -right-5 w-[125px] sm:w-[280px]" fill={c.leaf} rib={c.rib} flip />
          <svg viewBox="0 0 1440 72" preserveAspectRatio="none" className="absolute bottom-0 left-0 w-full h-11 sm:h-16">
            <path d={GRASS} fill={c.front} />
          </svg>
        </>
      )}

      {night &&
        FIREFLIES.map((f, i) => (
          <span
            key={i}
            className="firefly absolute w-2 h-2 rounded-full"
            style={{
              top: f.top,
              left: f.left,
              backgroundColor: f.color,
              boxShadow: `0 0 12px 3px ${f.color}`,
              animationDelay: f.delay,
              animationDuration: f.dur,
            }}
          />
        ))}
    </div>
  );
}
