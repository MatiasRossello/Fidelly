"use client";

import type { ReactNode } from "react";

import { cn } from "@fidelly/ui/lib/utils";

import { cssom } from "./cssom";
import { motion } from "./csp-motion";

/* Decorative 3D scenes behind each feature of the showcase. Pure SVG/CSS, no data. */

export type BackdropKind = "scanner" | "nearby" | "birthday" | "stats" | "campaigns" | "branches";

const EDGE_FADE =
  "[mask-image:radial-gradient(ellipse_at_center,black_35%,transparent_75%)] [-webkit-mask-image:radial-gradient(ellipse_at_center,black_35%,transparent_75%)]";

/** A square plane laid down in perspective that slowly turns, like a map on a table. */
function TiltedPlane({ children, tilt = 58 }: { children: ReactNode; tilt?: number }) {
  return (
    <div className={cn("absolute inset-0 overflow-hidden [perspective:1100px]", EDGE_FADE)}>
      <motion.div
        className="absolute top-1/2 left-1/2 aspect-square w-[160%] -translate-x-1/2 -translate-y-1/2"
        style={{ rotateX: tilt }}
        initial={{ rotateZ: -26 }}
        animate={{ rotateZ: [-26, -12, -26] }}
        transition={{ duration: 20, repeat: Infinity, ease: "easeInOut" }}
      >
        {children}
      </motion.div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* City map (shared by "nearby" and "branches")                        */
/* ------------------------------------------------------------------ */

const ROADS_H = [55, 140, 230, 315] as const;
const ROADS_V = [60, 150, 245, 335] as const;

// Small buildings inside the blocks, fixed so server and client match.
const BUILDINGS = [
  [12, 10, 30, 30],
  [80, 12, 50, 22],
  [172, 8, 24, 36],
  [205, 14, 28, 24],
  [265, 70, 50, 52],
  [352, 72, 36, 30],
  [80, 160, 26, 50],
  [115, 168, 22, 40],
  [10, 250, 34, 48],
  [170, 250, 56, 22],
  [355, 160, 34, 54],
  [265, 335, 48, 44],
  [80, 335, 50, 40],
  [355, 250, 30, 46],
] as const;

function CityMap({ children }: { children?: ReactNode }) {
  return (
    <svg viewBox="0 0 400 400" className="size-full" aria-hidden="true">
      <rect width="400" height="400" className="fill-primary-soft dark:fill-surface-elevated" />
      {/* River */}
      <path
        d="M-10 380 C 80 330, 120 300, 200 300 S 330 260, 410 200"
        className="fill-none stroke-primary/25"
        strokeWidth="26"
        strokeLinecap="round"
      />
      {/* Park */}
      <rect
        x="168"
        y="72"
        width="62"
        height="52"
        rx="8"
        className="fill-accent-soft dark:fill-accent/25"
      />
      <circle cx="185" cy="90" r="7" className="fill-accent/70" />
      <circle cx="210" cy="104" r="9" className="fill-accent/70" />
      {BUILDINGS.map(([x, y, w, h]) => (
        <rect
          key={`${x}-${y}`}
          x={x}
          y={y}
          width={w}
          height={h}
          rx="3"
          className="fill-primary/10 dark:fill-primary/15"
        />
      ))}
      {/* Streets */}
      <g className="stroke-surface dark:stroke-background" strokeWidth="12" strokeLinecap="round">
        {ROADS_H.map((y) => (
          <line key={`h${y}`} x1="-10" y1={y} x2="410" y2={y} />
        ))}
        {ROADS_V.map((x) => (
          <line key={`v${x}`} x1={x} y1="-10" x2={x} y2="410" />
        ))}
        <line x1="-10" y1="410" x2="410" y2="-10" strokeWidth="16" />
      </g>
      {children}
    </svg>
  );
}

const SHOP = { x: 245, y: 140 } as const;

function NearbyBackdrop() {
  return (
    <TiltedPlane>
      <CityMap>
        {/* The customer's walk towards the shop */}
        <motion.path
          d="M60 315 L150 315 L150 230 L245 230 L245 140"
          className="fill-none stroke-primary"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="1 0"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: [0, 1, 1, 0] }}
          transition={{ duration: 6, times: [0, 0.6, 0.9, 1], repeat: Infinity, ease: "easeInOut" }}
        />
        <circle cx="60" cy="315" r="7" className="fill-surface stroke-primary" strokeWidth="4" />
        {/* Radar around the shop: the wallet notices the customer is near */}
        {[0, 1, 2].map((ring) => (
          <motion.circle
            key={ring}
            cx={SHOP.x}
            cy={SHOP.y}
            className="fill-primary/10 stroke-primary/60"
            strokeWidth="2"
            initial={{ r: 8, opacity: 0.8 }}
            animate={{ r: 95, opacity: 0 }}
            transition={{ duration: 3, delay: ring, repeat: Infinity, ease: "easeOut" }}
          />
        ))}
        <circle cx={SHOP.x} cy={SHOP.y} r="13" className="fill-primary" />
        <circle cx={SHOP.x} cy={SHOP.y} r="5" className="fill-primary-foreground" />
      </CityMap>
    </TiltedPlane>
  );
}

const BRANCH_PINS = [
  { x: 150, y: 55, open: true },
  { x: 335, y: 230, open: true },
  { x: 150, y: 315, open: false },
] as const;

function BranchesBackdrop() {
  const [a, b, c] = BRANCH_PINS;
  return (
    <TiltedPlane tilt={52}>
      <CityMap>
        <motion.path
          d={`M${a.x} ${a.y} L${b.x} ${b.y} L${c.x} ${c.y} Z`}
          className="fill-primary/5 stroke-primary/70"
          strokeWidth="3"
          strokeDasharray="10 10"
          animate={{ strokeDashoffset: [0, -40] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: "linear" }}
        />
        {BRANCH_PINS.map(({ x, y, open }, index) => (
          <g key={`${x}-${y}`}>
            {open ? (
              <motion.circle
                cx={x}
                cy={y}
                className="fill-primary/15"
                initial={{ r: 10 }}
                animate={{ r: [10, 34, 10] }}
                transition={{ duration: 2.6, delay: index * 0.6, repeat: Infinity }}
              />
            ) : null}
            <circle
              cx={x}
              cy={y}
              r="13"
              className={open ? "fill-primary" : "fill-muted-foreground"}
            />
            <circle cx={x} cy={y} r="5" className="fill-surface" />
          </g>
        ))}
      </CityMap>
    </TiltedPlane>
  );
}

/* ------------------------------------------------------------------ */
/* Scanner: a counter-top grid rolling under a scan light               */
/* ------------------------------------------------------------------ */

function ScannerBackdrop() {
  return (
    <div className={cn("absolute inset-0 overflow-hidden [perspective:700px]", EDGE_FADE)}>
      <motion.div
        className="absolute inset-x-[-50%] top-[38%] h-[140%] origin-top [background-image:linear-gradient(var(--primary)_1px,transparent_1px),linear-gradient(90deg,var(--primary)_1px,transparent_1px)] [background-size:48px_48px] opacity-25"
        style={{ rotateX: 68 }}
        animate={{ backgroundPositionY: ["0px", "48px"] }}
        transition={{ duration: 1.8, repeat: Infinity, ease: "linear" }}
      />
      <motion.div
        className="absolute inset-x-0 h-24 bg-gradient-to-b from-transparent via-primary/20 to-transparent motion-reduce:hidden"
        animate={{ top: ["10%", "80%", "10%"] }}
        transition={{ duration: 4.4, repeat: Infinity, ease: "easeInOut" }}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Birthday: balloons rising                                            */
/* ------------------------------------------------------------------ */

const BALLOONS = [
  { left: "4%", size: 44, delay: 0.0, duration: 7, color: "fill-primary" },
  { left: "14%", size: 32, delay: 0.7, duration: 8, color: "fill-primary-soft-foreground" },
  { left: "24%", size: 40, delay: 1.4, duration: 9, color: "fill-primary/70" },
  { left: "34%", size: 30, delay: 2.1, duration: 7, color: "fill-primary" },
  { left: "46%", size: 36, delay: 2.8, duration: 8, color: "fill-primary-soft-foreground" },
  { left: "58%", size: 42, delay: 3.5, duration: 9, color: "fill-primary/70" },
  { left: "68%", size: 30, delay: 4.2, duration: 7, color: "fill-primary" },
  { left: "78%", size: 46, delay: 0.7, duration: 8, color: "fill-primary-soft-foreground" },
  { left: "88%", size: 34, delay: 1.4, duration: 9, color: "fill-primary/70" },
  { left: "95%", size: 28, delay: 2.1, duration: 7, color: "fill-primary" },
] as const;

const BOKEH = [
  { left: "15%", top: "20%", size: "size-24", delay: 0 },
  { left: "70%", top: "12%", size: "size-32", delay: 1.5 },
  { left: "55%", top: "70%", size: "size-20", delay: 0.8 },
  { left: "5%", top: "65%", size: "size-28", delay: 2.2 },
] as const;

function BirthdayBackdrop() {
  return (
    <div className="absolute inset-0 overflow-hidden">
      {BOKEH.map(({ left, top, size, delay }) => (
        <motion.span
          key={`${left}-${top}`}
          className={cn("absolute rounded-full bg-accent/40 blur-2xl", size)}
          ref={cssom({ left, top })}
          animate={{ opacity: [0.4, 0.9, 0.4], scale: [1, 1.15, 1] }}
          transition={{ duration: 4, delay, repeat: Infinity, ease: "easeInOut" }}
        />
      ))}
      {BALLOONS.map(({ left, size, delay, duration, color }) => (
        <motion.div
          key={left}
          className="absolute bottom-0 motion-reduce:hidden"
          ref={cssom({ left, width: `${size}px` })}
          initial={{ y: "120%", opacity: 0 }}
          animate={{ y: ["120%", "-560%"], opacity: [0, 0.85, 0.85, 0], rotate: [-6, 6, -6] }}
          transition={{ duration, delay, repeat: Infinity, ease: "linear" }}
        >
          <svg viewBox="0 0 40 70" className="w-full overflow-visible" aria-hidden="true">
            <ellipse cx="20" cy="20" rx="17" ry="20" className={color} />
            <ellipse cx="13" cy="12" rx="4" ry="6" className="fill-white/40" />
            <path d="M18 40 L22 40 L20 44 Z" className={color} />
            <path
              d="M20 44 C 14 52, 26 58, 20 70"
              className="fill-none stroke-muted-foreground/50"
              strokeWidth="1.2"
            />
          </svg>
        </motion.div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Stats: a chart drawing itself on a tilted board                      */
/* ------------------------------------------------------------------ */

const CHART_LINE =
  "M0 230 C 50 210, 80 220, 120 180 S 190 170, 230 130 S 310 110, 350 60 S 390 40, 400 30";

function StatsBackdrop() {
  return (
    <div className={cn("absolute inset-0 overflow-hidden [perspective:900px]", EDGE_FADE)}>
      <motion.div
        className="absolute inset-[-10%]"
        style={{ rotateX: 24 }}
        initial={{ rotateY: -10 }}
        animate={{ rotateY: [-10, 10, -10] }}
        transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
      >
        <svg
          viewBox="0 0 400 260"
          preserveAspectRatio="none"
          className="size-full"
          aria-hidden="true"
        >
          {[40, 90, 140, 190, 240].map((y) => (
            <line
              key={y}
              x1="0"
              y1={y}
              x2="400"
              y2={y}
              className="stroke-primary/15"
              strokeWidth="1"
            />
          ))}
          {Array.from({ length: 12 }, (_, index) => {
            const height = 30 + ((index * 37) % 90) + index * 6;
            return (
              <motion.rect
                key={index}
                x={8 + index * 33}
                width="18"
                rx="3"
                className="fill-primary/10"
                initial={{ y: 260, height: 0 }}
                animate={{
                  y: [260, 260 - height, 260 - height, 260],
                  height: [0, height, height, 0],
                }}
                transition={{
                  duration: 7,
                  times: [0, 0.3, 0.85, 1],
                  delay: index * 0.08,
                  repeat: Infinity,
                  ease: "easeOut",
                }}
              />
            );
          })}
          <motion.path
            d={`${CHART_LINE} L400 260 L0 260 Z`}
            className="fill-primary/10"
            animate={{ opacity: [0, 0, 1, 1, 0] }}
            transition={{ duration: 7, times: [0, 0.25, 0.5, 0.85, 1], repeat: Infinity }}
          />
          <motion.path
            d={CHART_LINE}
            className="fill-none stroke-primary/60"
            strokeWidth="3"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: [0, 1, 1, 0] }}
            transition={{
              duration: 7,
              times: [0, 0.5, 0.85, 1],
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />
        </svg>
      </motion.div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Campaigns: a message going out in waves to the customers around      */
/* ------------------------------------------------------------------ */

// Customers placed on two rings around the center (percent positions).
const CUSTOMERS = Array.from({ length: 14 }, (_, index) => {
  const ring = index % 2 === 0 ? 30 : 44;
  const angle = (index / 14) * Math.PI * 2 + (index % 2) * 0.3;
  return {
    left: 50 + Math.cos(angle) * ring,
    top: 50 + Math.sin(angle) * ring * 0.8,
    delay: ring === 30 ? 0.6 : 1.2,
    // Some customers did not accept marketing messages: they stay grey.
    consented: index % 5 !== 3,
  };
});

const WAVE = { duration: 3, repeat: Infinity, ease: "easeOut" } as const;

function CampaignsBackdrop() {
  return (
    <div className={cn("absolute inset-0 overflow-hidden [perspective:900px]", EDGE_FADE)}>
      <div className="absolute inset-0 [transform:rotateX(35deg)]">
        {[0, 1, 2].map((wave) => (
          <motion.span
            key={wave}
            className="absolute top-1/2 left-1/2 size-40 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-primary/40 motion-reduce:hidden"
            initial={{ scale: 0.2, opacity: 0.9 }}
            animate={{ scale: 4, opacity: 0 }}
            transition={{ ...WAVE, delay: wave }}
          />
        ))}
        {CUSTOMERS.map(({ left, top, delay, consented }) => (
          <motion.span
            key={`${left}-${top}`}
            className={cn(
              "absolute size-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface shadow-md",
              consented ? "bg-primary" : "bg-muted-foreground/40",
            )}
            ref={cssom({ left: `${left}%`, top: `${top}%` })}
            animate={consented ? { scale: [1, 1, 1.35, 1, 1] } : undefined}
            transition={{ duration: 3, times: [0, 0.2, 0.3, 0.45, 1], delay, repeat: Infinity }}
          >
            <span className="absolute inset-x-1.5 top-1 h-2 rounded-full bg-surface/70" />
          </motion.span>
        ))}
      </div>
    </div>
  );
}

const BACKDROPS: Record<BackdropKind, () => ReactNode> = {
  scanner: ScannerBackdrop,
  nearby: NearbyBackdrop,
  birthday: BirthdayBackdrop,
  stats: StatsBackdrop,
  campaigns: CampaignsBackdrop,
  branches: BranchesBackdrop,
};

export function FeatureBackdrop({ kind }: { kind: BackdropKind }) {
  const Backdrop = BACKDROPS[kind];
  return <Backdrop />;
}
