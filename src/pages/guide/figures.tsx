/* The pieces a blog post is drawn with. Everything is HTML and CSS, so it follows the Sun and Night themes.
 * Styles: src/styles/pages/blog.css */
import React, { createContext, useContext } from "react";
import { ArrowDown, ArrowRight, Ban, CheckCircle2, Info, TriangleAlert, XCircle } from "lucide-react";
import type { BlogBlock, FlowNode, LaneStep } from "../../content/blogPosts";
import { TermText } from "../../components/ui";
import { cx } from "../../components/ui/utils";

/** Opens another post; set by the post page. */
export const BlogLink = createContext<(slug: string) => void>(() => {});

/** Text with **bold**, `code` and [links](post:slug) to other posts; plain parts link glossary terms. */
function Inline({ text }: { text: string }) {
  const open = useContext(BlogLink);
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(post:[a-z0-9-]+\))/g).filter(Boolean);
  return (
    <>
      {parts.map((p, i) => {
        if (p.startsWith("**") && p.endsWith("**")) return <b key={i}>{p.slice(2, -2)}</b>;
        if (p.startsWith("`") && p.endsWith("`")) return <code key={i}>{p.slice(1, -1)}</code>;
        const link = p.match(/^\[([^\]]+)\]\(post:([a-z0-9-]+)\)$/);
        if (link) return <button key={i} type="button" className="ip-bl-link" onClick={() => open(link[2])}>{link[1]}</button>;
        return <TermText key={i} text={p} />;
      })}
    </>
  );
}

function Figure({ caption, wide, children }: { caption?: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <figure className={cx("ip-bl-fig", wide && "is-wide")}>
      {children}
      {caption && <figcaption><Inline text={caption} /></figcaption>}
    </figure>
  );
}

function Flow({ nodes, arrows, caption }: { nodes: FlowNode[]; arrows?: string[]; caption?: string }) {
  return (
    <Figure caption={caption}>
      <div className="ip-bl-flow" style={{ "--n": nodes.length } as React.CSSProperties}>
        {nodes.map((n, i) => (
          <React.Fragment key={i}>
            {i > 0 && (
              <div className="ip-bl-arrow" aria-hidden>
                <ArrowRight className="ip-bl-arrow-r" /><ArrowDown className="ip-bl-arrow-d" />
                {arrows?.[i - 1] && <span>{arrows[i - 1]}</span>}
              </div>
            )}
            <div className={cx("ip-bl-node", n.tone && `is-${n.tone}`)}>
              {n.tone === "off" && <Ban className="ip-bl-node-off" aria-hidden />}
              <b>{n.title}</b>
              {n.body && <span><Inline text={n.body} /></span>}
            </div>
          </React.Fragment>
        ))}
      </div>
    </Figure>
  );
}

function Lanes({ lanes, steps, caption }: { lanes: string[]; steps: LaneStep[]; caption?: string }) {
  return (
    <Figure caption={caption} wide>
      <div className="ip-bl-scroll">
        <div className="ip-bl-lanes" style={{ gridTemplateColumns: `36px repeat(${lanes.length}, minmax(150px, 1fr))` }} role="table" aria-label="Swim lane diagram">
          <div className="ip-bl-lane-h" role="columnheader" />
          {lanes.map((l, i) => <div key={l} className={cx("ip-bl-lane-h", `is-l${i}`)} role="columnheader">{l}</div>)}
          {steps.map((s, i) => (
            <React.Fragment key={i}>
              <div className="ip-bl-lane-n" role="rowheader">{i + 1}</div>
              {lanes.map((_, li) => (
                <div key={li} className={cx("ip-bl-lane-c", li % 2 === 1 && "is-alt")} role="cell">
                  {li === s.lane && (
                    <div className={cx("ip-bl-step", `is-l${li}`, s.tone && `is-${s.tone}`)}>
                      {s.tone === "ok" && <CheckCircle2 aria-hidden />}
                      {s.tone === "stop" && <XCircle aria-hidden />}
                      <span><Inline text={s.text} />{s.note && <small><Inline text={s.note} /></small>}</span>
                    </div>
                  )}
                </div>
              ))}
            </React.Fragment>
          ))}
        </div>
      </div>
    </Figure>
  );
}

const colLetter = (i: number) => String.fromCharCode(65 + i);

function Sheet({ tab, tabs, columns, rows, hidden, caption }: { tab: string; tabs: string[]; columns: string[]; rows: (string | number)[][]; hidden?: string[]; caption?: string }) {
  return (
    <Figure caption={caption} wide>
      <div className="ip-bl-sheet" role="group" aria-label={`Google Sheet, ${tab} tab`}>
        <div className="ip-bl-sheet-top">
          <span className="ip-bl-sheet-logo" aria-hidden />
          <b>IronPulse</b>
          <span className="ip-bl-sheet-menu">File · Edit · View · Insert · Format · Data · Extensions</span>
        </div>
        <div className="ip-bl-scroll">
          <table className="ip-bl-grid">
            <thead>
              <tr>
                <th className="ip-bl-corner" />
                {columns.map((_, i) => <th key={i}>{colLetter(i)}</th>)}
                {hidden && <th className="ip-bl-hidden-h" title="Hidden columns">‹›</th>}
              </tr>
            </thead>
            <tbody>
              <tr className="ip-bl-headrow">
                <th>1</th>
                {columns.map((c) => <td key={c}>{c}</td>)}
                {hidden && <td className="ip-bl-hidden" rowSpan={rows.length + 1} title={`Hidden columns: ${hidden.join(", ")}`}><span>{hidden.length} hidden</span></td>}
              </tr>
              {rows.map((r, ri) => (
                <tr key={ri}>
                  <th>{ri + 2}</th>
                  {r.map((v, ci) => <td key={ci} className={typeof v === "number" ? "is-num" : v === "TRUE" || v === "FALSE" ? "is-bool" : undefined}>{v === "TRUE" ? "☑" : v === "FALSE" ? "☐" : v}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="ip-bl-tabs">
          {tabs.map((t) => <span key={t} className={t === tab ? "is-on" : undefined}>{t}</span>)}
        </div>
      </div>
    </Figure>
  );
}

function Table({ head, rows, caption }: { head: string[]; rows: string[][]; caption?: string }) {
  return (
    <Figure caption={caption} wide>
      <div className="ip-bl-scroll">
        <table className="ip-bl-table">
          <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}><Inline text={c} /></td>)}</tr>)}</tbody>
        </table>
      </div>
    </Figure>
  );
}

function Timeline({ weeks, spans, caption }: { weeks: number; spans: { from: number; to: number; label: string; note?: string; light?: boolean }[]; caption?: string }) {
  return (
    <Figure caption={caption} wide>
      <div className="ip-bl-scroll">
        <div className="ip-bl-tl" style={{ gridTemplateColumns: `repeat(${weeks}, minmax(34px, 1fr))` }}>
          {Array.from({ length: weeks }, (_, i) => <span key={i} className="ip-bl-tl-w">W{i + 1}</span>)}
          {spans.map((s, i) => (
            <div key={i} className={cx("ip-bl-tl-span", `is-p${i % 4}`, s.light && "is-light")} style={{ gridColumn: `${s.from} / ${s.to + 1}` }}>
              <b>{s.label}</b>
              {s.note && <span>{s.note}</span>}
            </div>
          ))}
        </div>
      </div>
    </Figure>
  );
}

const CALLOUT_ICON = { info: Info, warn: TriangleAlert, ok: CheckCircle2 };

export function Block({ block, id }: { block: BlogBlock; id: string }) {
  switch (block.type) {
    case "p": return <p><Inline text={block.text} /></p>;
    case "h": return <h2 id={id}>{block.text}</h2>;
    case "list": {
      const L = block.ordered ? "ol" : "ul";
      return <L className="ip-bl-list">{block.items.map((t, i) => <li key={i}><Inline text={t} /></li>)}</L>;
    }
    case "callout": {
      const tone = block.tone ?? "info";
      const Icon = CALLOUT_ICON[tone];
      return (
        <aside className={cx("ip-bl-callout", `is-${tone}`)}>
          <Icon aria-hidden />
          <div>{block.title && <b>{block.title}</b>}<p><Inline text={block.text} /></p></div>
        </aside>
      );
    }
    case "flow": return <Flow nodes={block.nodes} arrows={block.arrows} caption={block.caption} />;
    case "lanes": return <Lanes lanes={block.lanes} steps={block.steps} caption={block.caption} />;
    case "sheet": return <Sheet {...block} />;
    case "table": return <Table head={block.head} rows={block.rows} caption={block.caption} />;
    case "timeline": return <Timeline weeks={block.weeks} spans={block.spans} caption={block.caption} />;
    case "code": return <Figure caption={block.caption}><pre className="ip-bl-code"><code>{block.text}</code></pre></Figure>;
    case "stats": return <div className="ip-bl-stats">{block.items.map((s) => <div key={s.label}><b>{s.value}</b><span>{s.label}</span></div>)}</div>;
  }
}
