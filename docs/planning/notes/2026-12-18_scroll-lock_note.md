# Implementation Note

## Topic
- scroll-lock

## Context
- The user reported that after about a minute a page stopped scrolling, and only a refresh fixed it.
- `Modal` and `BottomSheet` each locked the page by saving `body.style.overflow`, setting `hidden`, and putting the saved value back on close.
- Their effects also depended on `onClose`. Most parents pass a new function on every render, so the lock was redone on every render; on the Workout page that's every second, because of the clock.
- With two holders (a pop-up over another, or a pop-up and a sheet), a re-render made both save `hidden` as the value to restore. Closing them then left the page locked.

## Decision
- **Shared lock:** a single lock in `src/components/ui/scrollLock.ts`. `lockScroll()` returns a release function that is safe to call twice. The page scrolls again when the last holder releases, in any order.
- **Lock only on open and close:** `Modal` and `BottomSheet` keep `onClose` in a ref, so their effect runs only when `open` changes, not on every parent render.

## Rationale
- **A count, not save-and-restore:** a count can't be put back in the wrong order.
- **The ref:** it stops the lock churning every second.

## Impact
- `tests/unit/scrollLock.test.ts` covers out-of-order closing, re-locking on every render, and double release.
- Not checked in a browser.

## Follow-Ups
- If scrolling still locks, look for an overlay left on screen. A closed sheet or pop-up has `pointer-events: none`, so it shouldn't be the cause.
