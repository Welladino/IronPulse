/* QrCode. Styles: ./QrCode.css, loaded through src/styles/ui.css.
 * Drawn here from the text (uqr), so what it holds never goes to an outside QR service.
 * Always dark squares on white, in both themes, so phone cameras read it. */
import { useMemo } from "react";
import { encode } from "uqr";
import { cx } from "../utils";

export function QrCode({ value, label, size = 220, className }: { value: string; label: string; size?: number; className?: string }) {
  const { path, n } = useMemo(() => {
    const qr = encode(value, { ecc: "M", border: 2 });
    let d = "";
    qr.data.forEach((row, y) => row.forEach((on, x) => { if (on) d += `M${x} ${y}h1v1h-1z`; }));
    return { path: d, n: qr.size };
  }, [value]);
  return (
    <svg className={cx("ip-qr", className)} width={size} height={size} viewBox={`0 0 ${n} ${n}`} role="img" aria-label={label} shapeRendering="crispEdges">
      <rect width={n} height={n} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  );
}
