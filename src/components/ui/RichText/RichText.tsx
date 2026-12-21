/* RichText: shows the small part of Markdown that AI replies use — paragraphs, bullet and numbered lists,
 * headings and **bold** — as real formatting instead of raw symbols. Glossary terms in it get the dotted Term
 * (first mention per reply). Never renders HTML from the text, so it's safe for model output. Styles: ./RichText.css. */
import React from "react";
import { splitTerms } from "../../../content/glossary";
import { Term } from "../Term/Term";

type Block =
  | { kind: "p"; text: string }
  | { kind: "h"; text: string }
  | { kind: "ul" | "ol"; items: string[] };

const BULLET = /^\s*[-*•]\s+(.*)$/;
const NUMBER = /^\s*\d+[.)]\s+(.*)$/;
const HEADING = /^\s*#{1,6}\s+(.*)$/;

function toBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) blocks.push({ kind: "p", text: para.join("\n") });
    para = [];
  };
  for (const line of text.replace(/\r\n/g, "\n").split("\n")) {
    const b = BULLET.exec(line), n = NUMBER.exec(line), h = HEADING.exec(line);
    if (b || n) {
      flush();
      const kind = b ? "ul" : "ol";
      const last = blocks[blocks.length - 1];
      if (last && last.kind === kind) last.items.push((b ?? n)![1]);
      else blocks.push({ kind, items: [(b ?? n)![1]] });
    } else if (h) {
      flush();
      blocks.push({ kind: "h", text: h[1] });
    } else if (!line.trim()) {
      flush();
    } else {
      para.push(line);
    }
  }
  flush();
  return blocks;
}

/** **bold** and *italic* (or _italic_), with glossary terms marked inside plain runs. */
function inline(text: string, seen: Set<string>, keyBase: string): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])|(?<![\w])_(?!\s)(.+?)(?<!\s)_(?![\w])/g;
  let last = 0, i = 0;
  const terms = (s: string) =>
    splitTerms(s, seen).map((p, j) => {
      if (typeof p === "string") return <React.Fragment key={`${keyBase}-${i}-${j}`}>{p}</React.Fragment>;
      seen.add(p.id);
      return <Term key={`${keyBase}-${i}-${j}`} id={p.id}>{p.text}</Term>;
    });
  for (const m of text.matchAll(re)) {
    if (m.index! > last) out.push(...terms(text.slice(last, m.index)));
    i++;
    if (m[1] !== undefined) out.push(<strong key={`${keyBase}-b${i}`}>{terms(m[1])}</strong>);
    else out.push(<em key={`${keyBase}-i${i}`}>{terms(m[2] ?? m[3])}</em>);
    last = m.index! + m[0].length;
    i++;
  }
  if (last < text.length) out.push(...terms(text.slice(last)));
  return out;
}

export function RichText({ text, className }: { text: string; className?: string }) {
  const seen = new Set<string>();
  return (
    <div className={className ? `ip-rich ${className}` : "ip-rich"}>
      {toBlocks(text).map((b, k) => {
        if (b.kind === "p") return <p key={k}>{inline(b.text, seen, `p${k}`)}</p>;
        if (b.kind === "h") return <p key={k} className="ip-rich-h">{inline(b.text, seen, `h${k}`)}</p>;
        const List = b.kind;
        return <List key={k}>{b.items.map((it, j) => <li key={j}>{inline(it, seen, `l${k}-${j}`)}</li>)}</List>;
      })}
    </div>
  );
}
