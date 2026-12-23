/* The landing hero's background: a 3:4 Lissajous curve (x = sin(3t + phase), y = sin(4t)) drawn in very small,
 * faint dots. The phase drifts slowly, so the curve seems to turn. It sits on the right of the hero (centred on
 * phones), level with the middle of the words beside it, and scrolls away with the hero. It stops drawing while
 * off screen, and stays still for people who ask for reduced motion. Styles: ./Landing.css (.ip-lp-curve) */
import { useEffect, useRef } from "react";

const DOTS = 1100;

export function HeroCurve() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

    let W = 0, H = 0;
    const size = () => {
      const dpr = Math.min(2, devicePixelRatio || 1);
      W = canvas.clientWidth; H = canvas.clientHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    size();
    const sizeWatch = new ResizeObserver(size);
    sizeWatch.observe(canvas);

    let t = 0, last = performance.now(), raf = 0;
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      raf = requestAnimationFrame(frame);
      const box = canvas.getBoundingClientRect();
      if (box.bottom < 0 || box.top > innerHeight) return;
      if (!still) t += dt;

      const phone = W < 768;
      const R = phone ? Math.min(W, H) * 0.42 : Math.min(W * 0.26, H * 0.38);
      // Level with the middle of the headline, buttons and text, not the hero's padded box.
      const words = canvas.nextElementSibling?.getBoundingClientRect();
      const ox = phone ? W / 2 : W * 0.72;
      const oy = words ? words.top - box.top + words.height / 2 : H / 2;
      const phase = Math.PI / 2 + t * 0.04;

      ctx.clearRect(0, 0, W, H);
      // Read each frame, so the dots follow the page's colours even if the theme is set after this mounts.
      ctx.fillStyle = getComputedStyle(canvas).getPropertyValue("--ink").trim() || "#f2f4f0";
      for (let i = 0; i < DOTS; i++) {
        const a = (2 * Math.PI * i) / DOTS;
        const x = Math.sin(3 * a + phase) * 0.95, y = Math.sin(4 * a) * 0.8;
        // A slight twinkle, dot by dot.
        const tw = 0.5 + 0.5 * Math.sin(t * 1.3 + i * 2.3);
        ctx.globalAlpha = phone ? 0.1 + tw * 0.1 : 0.16 + tw * 0.14;
        ctx.fillRect(ox + x * R, oy + y * R, 1.1, 1.1);
      }
      ctx.globalAlpha = 1;
    };
    raf = requestAnimationFrame(frame);

    return () => { cancelAnimationFrame(raf); sizeWatch.disconnect(); };
  }, []);

  return <canvas ref={ref} className="ip-lp-curve" aria-hidden />;
}
