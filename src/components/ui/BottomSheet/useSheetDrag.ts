import { useRef, useState, type TouchEvent } from "react";

export function useSheetDrag(onClose: () => void) {
  const [drag, setDrag] = useState(0);
  const start = useRef<number | null>(null);
  const grab = {
    onTouchStart: (e: TouchEvent) => { start.current = e.touches[0].clientY; },
    onTouchMove: (e: TouchEvent) => { if (start.current !== null) setDrag(Math.max(0, e.touches[0].clientY - start.current)); },
    onTouchCancel: () => { start.current = null; setDrag(0); },
    onTouchEnd: () => { if (drag > 90) onClose(); start.current = null; setDrag(0); },
  };
  const dragStyle = drag ? { transform: `translateY(${drag}px)`, transition: "none" } : undefined;
  return { grab, dragStyle };
}
