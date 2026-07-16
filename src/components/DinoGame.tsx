import { useEffect, useRef, useState } from "react";
import { Pause, Play, X } from "lucide-react";

// Persistent state kept across mounts so a second wait resumes the same run.
type DinoState = {
  y: number;
  vy: number;
  distance: number;
  score: number;
  best: number;
  obstacles: { x: number; w: number; h: number }[];
  spawnCd: number;
  gameOver: boolean;
  speed: number;
};
const STATE: DinoState = {
  y: 0,
  vy: 0,
  distance: 0,
  score: 0,
  best: 0,
  obstacles: [],
  spawnCd: 40,
  gameOver: false,
  speed: 6,
};

const W = 600;
const H = 160;
const GROUND = 130;
const DINO_W = 22;
const DINO_H = 26;
const GRAVITY = 0.7;
const JUMP_V = -12;

export function DinoGame({ onClose }: { onClose: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const [tick, setTick] = useState(0);
  pausedRef.current = paused;

  const jump = () => {
    if (STATE.gameOver) {
      STATE.obstacles = [];
      STATE.distance = 0;
      STATE.score = 0;
      STATE.speed = 6;
      STATE.spawnCd = 40;
      STATE.gameOver = false;
      STATE.y = 0;
      STATE.vy = 0;
      return;
    }
    if (STATE.y >= 0) STATE.vy = JUMP_V;
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.code === "ArrowUp") {
        e.preventDefault();
        jump();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    let raf = 0;
    const ctx = canvasRef.current?.getContext("2d");
    const dark = document.documentElement.classList.contains("dark");
    const fg = dark ? "#e6e6e6" : "#111";
    const bg = dark ? "#0b0b0c" : "#fafafa";
    const dim = dark ? "#6b6b6b" : "#9a9a9a";

    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (!ctx) return;
      if (!pausedRef.current && !STATE.gameOver) {
        // physics
        STATE.vy += GRAVITY;
        STATE.y += STATE.vy;
        if (STATE.y > 0) {
          STATE.y = 0;
          STATE.vy = 0;
        }
        STATE.distance += STATE.speed;
        STATE.score = Math.floor(STATE.distance / 10);
        STATE.speed = Math.min(13, 6 + STATE.distance / 3500);
        STATE.spawnCd -= 1;
        if (STATE.spawnCd <= 0) {
          const h = 18 + Math.random() * 22;
          const w = 12 + Math.random() * 16;
          STATE.obstacles.push({ x: W + 20, w, h });
          STATE.spawnCd = 50 + Math.random() * 60;
        }
        for (const o of STATE.obstacles) o.x -= STATE.speed;
        STATE.obstacles = STATE.obstacles.filter((o) => o.x + o.w > -10);
        // collision
        const dx = 40;
        const dyTop = GROUND - DINO_H + STATE.y;
        for (const o of STATE.obstacles) {
          const ox = o.x;
          const oy = GROUND - o.h;
          if (
            dx + DINO_W > ox &&
            dx < ox + o.w &&
            dyTop + DINO_H > oy &&
            dyTop < oy + o.h
          ) {
            STATE.gameOver = true;
            STATE.best = Math.max(STATE.best, STATE.score);
          }
        }
      }
      // draw
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = dim;
      ctx.beginPath();
      ctx.moveTo(0, GROUND + 1);
      ctx.lineTo(W, GROUND + 1);
      ctx.stroke();
      // dino
      ctx.fillStyle = fg;
      ctx.fillRect(40, GROUND - DINO_H + STATE.y, DINO_W, DINO_H);
      ctx.fillRect(40 + DINO_W - 6, GROUND - DINO_H - 4 + STATE.y, 8, 8);
      // obstacles
      for (const o of STATE.obstacles) {
        ctx.fillRect(o.x, GROUND - o.h, o.w, o.h);
      }
      // score
      ctx.fillStyle = dim;
      ctx.font = "12px monospace";
      ctx.fillText(`HI ${String(STATE.best).padStart(5, "0")}  ${String(STATE.score).padStart(5, "0")}`, W - 180, 20);
      if (STATE.gameOver) {
        ctx.fillStyle = fg;
        ctx.font = "14px monospace";
        ctx.fillText("G A M E   O V E R  —  tap / space to restart", W / 2 - 155, 60);
      }
      if (pausedRef.current) {
        ctx.fillStyle = fg;
        ctx.font = "14px monospace";
        ctx.fillText("Paused", W / 2 - 24, 60);
      }
      setTick((t) => (t + 1) % 1000000);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="pointer-events-auto rounded-2xl border border-border bg-[var(--surface-elevated)] p-3 shadow-glow">
      <div className="mb-2 flex items-center justify-between">
        <div className="text-xs font-medium text-muted-foreground">
          Dino · while you wait — score {STATE.score}{STATE.best ? ` · hi ${STATE.best}` : ""}
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setPaused((p) => !p)}
            className="grid h-7 w-7 place-items-center rounded-md border border-border bg-background hover:border-ring"
            aria-label={paused ? "Resume" : "Pause"}
            title={paused ? "Resume" : "Pause"}
          >
            {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
          </button>
          <button
            onClick={onClose}
            className="grid h-7 w-7 place-items-center rounded-md border border-border bg-background hover:border-ring"
            aria-label="Close game"
            title="Close"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      <canvas
        ref={canvasRef}
        width={W}
        height={H}
        onClick={jump}
        onTouchStart={(e) => {
          e.preventDefault();
          jump();
        }}
        className="block w-full cursor-pointer rounded-lg border border-border bg-background"
        style={{ aspectRatio: `${W} / ${H}`, touchAction: "manipulation" }}
      />
      <div className="mt-1.5 text-center text-[10px] text-muted-foreground">
        Tap / Space to jump · pauses automatically when the reply is ready
      </div>
      <span className="hidden">{tick}</span>
    </div>
  );
}

export function pauseDinoIfRunning() {
  // no-op: paused via prop when the game is unmounted/hidden.
}
