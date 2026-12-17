/* Pagination. Styles: ./Pagination.css, loaded through src/styles/ui.css. */
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "../Button/Button";

export function Pagination({ page, pages, onChange, label = "Pages" }: { page: number; pages: number; onChange: (p: number) => void; label?: string }) {
  if (pages <= 1) return null;
  const nums: (number | "…")[] = [];
  for (let i = 1; i <= pages; i++) {
    if (i === 1 || i === pages || Math.abs(i - page) <= 1) nums.push(i);
    else if (nums[nums.length - 1] !== "…") nums.push("…");
  }
  return (
    <nav className="ip-pager" aria-label={label}>
      <Button size="sm" icon={ChevronLeft} disabled={page <= 1} onClick={() => onChange(page - 1)}>Prev</Button>
      <div className="ip-pager-pages">
        {nums.map((n, i) => n === "…"
          ? <span key={`g${i}`} className="ip-faint" style={{ alignSelf: "center" }}>…</span>
          : <button key={n} type="button" aria-current={n === page ? "page" : undefined} onClick={() => onChange(n)}>{n}</button>)}
      </div>
      <span className="ip-pager-count">{page} / {pages}</span>
      <Button size="sm" iconRight={ChevronRight} disabled={page >= pages} onClick={() => onChange(page + 1)}>Next</Button>
    </nav>
  );
}
