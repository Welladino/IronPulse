/* The landing page's background: a fixed grid of faint dots. Each dot gets darker or lighter
 * as a pattern drifts through the grid. Sections name their pattern with data-pattern;
 * between two sections the patterns blend by scroll position. Styles: ./Landing.css */
import { useEffect, useRef } from "react";

const GAP = 18; // space between dots, px
const BASE = 0.05; // faintest a dot gets
const PEAK = 0.3; // darkest a dot gets

type Pattern = (x: number, y: number, r: number, a: number, t: number, w: number) => number;

// Each returns 0..1 for a point (x, y from the centre, r its distance, a its angle) at time t.
const PATTERNS: Record<string, Pattern> = {
  spiral: (_x, _y, r, a, t) => 0.5 + 0.5 * Math.sin(r / 38 - a * 3 - t * 0.6),
  waves: (x, y, _r, _a, t) => 0.5 + 0.5 * Math.sin(x / 90 + Math.sin(y / 160 + t * 0.3) * 1.6 - t * 0.5),
  ripple: (_x, _y, r, _a, t) => 0.5 + 0.5 * Math.sin(r / 30 - t * 0.9),
  cross: (x, y, _r, _a, t, w) => {
    const d1 = Math.hypot(x + w * 0.22, y), d2 = Math.hypot(x - w * 0.22, y);
    return 0.5 + 0.25 * Math.sin(d1 / 28 - t * 0.8) + 0.25 * Math.sin(d2 / 28 - t * 0.8);
  },
};

export function DotField() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const root = document.documentElement;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

    let ink = "#111722", accent = "#6a860a";
    const readColours = () => {
      const cs = getComputedStyle(root);
      ink = cs.getPropertyValue("--ink").trim() || ink;
      accent = cs.getPropertyValue(root.dataset.theme === "night" ? "--volt" : "--volt-edge").trim() || accent;
    };
    readColours();
    const themeWatch = new MutationObserver(readColours);
    themeWatch.observe(root, { attributes: true, attributeFilter: ["data-theme"] });

    let sections: { name: string; mid: number }[] = [];
    const measure = () => {
      sections = [...document.querySelectorAll<HTMLElement>("[data-pattern]")].map((el) => {
        const r = el.getBoundingClientRect();
        return { name: el.dataset.pattern ?? "spiral", mid: r.top + window.scrollY + r.height / 2 };
      });
    };
    const weights = (): Record<string, number> => {
      const y = window.scrollY + innerHeight / 2;
      if (!sections.length) return { spiral: 1 };
      if (y <= sections[0].mid) return { [sections[0].name]: 1 };
      for (let i = 0; i < sections.length - 1; i++) {
        const a = sections[i], b = sections[i + 1];
        if (y <= b.mid) {
          let t = Math.min(1, Math.max(0, (y - a.mid) / (b.mid - a.mid)));
          t = t * t * (3 - 2 * t);
          const w: Record<string, number> = {};
          w[a.name] = (w[a.name] ?? 0) + 1 - t;
          w[b.name] = (w[b.name] ?? 0) + t;
          return w;
        }
      }
      return { [sections[sections.length - 1].name]: 1 };
    };

    let W = 0, H = 0, grid: [number, number, number][] = [];
    const resize = () => {
      const dpr = Math.min(2, devicePixelRatio || 1);
      W = innerWidth; H = innerHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Dots, each with how much it fades towards the edges (an oval a little above the middle).
      grid = [];
      const ox = (W % GAP) / 2, oy = (H % GAP) / 2;
      for (let y = oy; y <= H; y += GAP) for (let x = ox; x <= W; x += GAP) {
        const edge = Math.max(0, 1 - Math.hypot((x - W / 2) / (W * 0.62), (y - H * 0.45) / (H * 0.7)));
        if (edge > 0.02) grid.push([x, y, Math.min(1, edge * 1.6)]);
      }
      measure();
    };
    resize();
    addEventListener("resize", resize);
    // Sections change height as fonts and images load.
    const sizeWatch = new ResizeObserver(measure);
    sizeWatch.observe(document.body);

    const shown: Record<string, number> = { spiral: 1, waves: 0, ripple: 0, cross: 0 };
    let clock = 0, last = performance.now(), raf = 0;
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!still) clock += dt;
      const target = weights();
      for (const k of Object.keys(shown)) shown[k] += ((target[k] ?? 0) - shown[k]) * (still ? 1 : 1 - Math.pow(0.02, dt));
      const active = Object.entries(shown).filter(([, v]) => v > 0.01);
      const total = active.reduce((s, [, v]) => s + v, 0) || 1;
      // Scrolling nudges the pattern along as well as switching it.
      const t = clock + window.scrollY / 400;

      ctx.clearRect(0, 0, W, H);
      const cx = W / 2, cy = H * 0.45;
      for (const [x, y, edge] of grid) {
        const px = x - cx, py = y - cy, r = Math.hypot(px, py), a = Math.atan2(py, px);
        let v = 0;
        for (const [name, wgt] of active) v += PATTERNS[name](px, py, r, a, t, W) * wgt;
        v = Math.pow(v / total, 2.2); // most dots stay faint; the crests stand out
        ctx.globalAlpha = (BASE + (PEAK - BASE) * v) * edge;
        ctx.fillStyle = v > 0.9 ? accent : ink;
        ctx.beginPath();
        ctx.arc(x, y, 0.9 + v, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("resize", resize);
      themeWatch.disconnect();
      sizeWatch.disconnect();
    };
  }, []);

  return <canvas ref={ref} className="ip-lp-dots" aria-hidden />;
}
