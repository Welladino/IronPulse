/* One shared page-scroll lock for pop-ups and bottom sheets.
 *
 * Each used to save body.style.overflow when it opened and put it back when it closed. With two open at once, or a
 * page that re-renders while one is open (the workout clock ticks every second), one could "restore" the other's
 * "hidden", and the page stayed unscrollable until a refresh. Now every open one holds the lock, and the page
 * scrolls again as soon as none do. */

let holders = 0;

const body = () => (typeof document === "undefined" ? null : document.body);

/** Stop the page scrolling until the returned function is called. Calling it more than once is safe. */
export function lockScroll(): () => void {
  holders += 1;
  const b = body();
  if (b) b.style.overflow = "hidden";
  let released = false;
  return () => {
    if (released) return;
    released = true;
    holders = Math.max(0, holders - 1);
    const el = body();
    if (el && holders === 0) el.style.overflow = "";
  };
}

/** How many pop-ups and sheets hold the lock now (for tests). */
export const scrollLockHolders = () => holders;
