/* Guide: a wiki of articles and glossary terms. Contents on the left, reading on the right.
 * The landing view is the index (articles + glossary A–Z); opening an article shows it in the right panel.
 * Terms across the app open this page at the right article and section. Styles: src/styles/pages/guide.css. */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Clock, List, Search } from "lucide-react";
import {
  GUIDE_ARTICLES, GUIDE_CATEGORY_LABELS, GUIDE_CATEGORY_ORDER, GuideArticle, GuideCategory, ArticleSection, readMinutes, sectionId,
} from "../../content/guideArticles";
import { GLOSSARY, GLOSSARY_AZ, GlossaryTerm, splitTerms, termTarget, termsForArticle } from "../../content/glossary";
import { AppLink, inYourPlan } from "../../content/guidePlan";
import { UserProfile } from "../../types";
import { BottomSheet, Button, Callout, Chip, GuideTarget, InfoSection, PageInfo, Tag, Term, TextField, cx } from "../../components/ui";

type Tab = "all" | GuideCategory;
type View = { kind: "index" } | { kind: "article"; id: string };

const byId = new Map(GUIDE_ARTICLES.map((a) => [a.id, a]));
/** Articles in the order the contents list them, for Previous / Next. */
const ORDERED = GUIDE_CATEGORY_ORDER.flatMap((c) => GUIDE_ARTICLES.filter((a) => a.category === c));
const articleText = (a: GuideArticle) =>
  [a.title, a.excerpt, ...a.keyFacts, ...a.sections.flatMap((s) => [s.heading ?? "", ...(s.paragraphs ?? []), ...(s.steps ?? []), ...(s.bullets ?? [])])].join(" ").toLowerCase();
const termText = (t: GlossaryTerm) => [t.name, ...t.aliases, t.short].join(" ").toLowerCase();

/** Marks the first mention of each glossary term across a whole article (not once per paragraph). */
function makeTermMarker(skip: string[]) {
  const seen = new Set(skip);
  return (text: string) =>
    splitTerms(text, seen).map((p, i) => {
      if (typeof p === "string") return <React.Fragment key={i}>{p}</React.Fragment>;
      seen.add(p.id);
      return <Term key={i} id={p.id}>{p.text}</Term>;
    });
}

// ------------------------------------------------------------------ Contents (left panel, and the phone drawer)
function Contents({ view, tab, query, onQuery, onIndex, onArticle, onSection }: {
  view: View;
  tab: Tab;
  query: string;
  onQuery: (q: string) => void;
  onIndex: (tab: Tab) => void;
  onArticle: (id: string) => void;
  onSection: (id: string) => void;
}) {
  const openId = view.kind === "article" ? view.id : null;
  return (
    <nav className="ip-gd-contents" aria-label="Guide contents">
      <TextField icon={Search} label="Search the guide" hideLabel placeholder="Search the guide" value={query} onChange={onQuery} />
      <div className="ip-gd-navg">
        <button type="button" className={cx("ip-gd-link", view.kind === "index" && tab === "all" && !query && "is-on")} onClick={() => onIndex("all")}>
          <BookOpen aria-hidden />Glossary A–Z <small>{GLOSSARY.length}</small>
        </button>
      </div>
      {GUIDE_CATEGORY_ORDER.map((cat) => {
        const items = GUIDE_ARTICLES.filter((a) => a.category === cat);
        if (!items.length) return null;
        return (
          <div key={cat} className="ip-gd-navg">
            <button type="button" className={cx("ip-label ip-gd-cat", view.kind === "index" && tab === cat && "is-on")} onClick={() => onIndex(cat)}>
              {GUIDE_CATEGORY_LABELS[cat]}
            </button>
            {items.map((a) => (
              <React.Fragment key={a.id}>
                <button type="button" className={cx("ip-gd-link", openId === a.id && "is-on")} aria-current={openId === a.id ? "page" : undefined} onClick={() => onArticle(a.id)}>
                  {a.title}
                </button>
                {openId === a.id && a.sections.some((s) => s.heading) && (
                  <div className="ip-gd-sub">
                    {a.sections.filter((s) => s.heading).map((s) => (
                      <button key={s.heading} type="button" className="ip-gd-link" onClick={() => onSection(sectionId(s.heading!))}>{s.heading}</button>
                    ))}
                  </div>
                )}
              </React.Fragment>
            ))}
          </div>
        );
      })}
    </nav>
  );
}

// ------------------------------------------------------------------ Index (landing view)
function GuideIndex({ tab, query, onTab, onArticle, onTerm }: {
  tab: Tab;
  query: string;
  onTab: (t: Tab) => void;
  onArticle: (id: string) => void;
  onTerm: (t: GlossaryTerm) => void;
}) {
  const q = query.trim().toLowerCase();
  const articles = ORDERED.filter((a) => (tab === "all" || tab === a.category) && (!q || articleText(a).includes(q)));
  const terms = GLOSSARY_AZ.filter((t) => (tab === "all" || byId.get(t.article)?.category === tab) && (!q || termText(t).includes(q)));
  // The landing view is the glossary; articles are in the contents. A category or a search also lists its articles.
  const showArticles = tab !== "all" || !!q;
  const letters = [...new Set(terms.map((t) => t.name[0].toUpperCase()))];
  const tabs: { id: Tab; label: string }[] = [{ id: "all", label: "All" }, ...GUIDE_CATEGORY_ORDER.map((c) => ({ id: c as Tab, label: GUIDE_CATEGORY_LABELS[c] }))];

  return (
    <div className="ip-gd-index">
      <header className="ip-gd-head">
        <div>
          <span className="ip-label">Guide</span>
          <h1>{q ? `Results for “${query.trim()}”` : tab === "all" ? "Glossary A–Z" : GUIDE_CATEGORY_LABELS[tab]}</h1>
          <p>{tab === "all" && !q ? `${GLOSSARY.length} terms used across IronPulse, each linked to the article that explains it. Pick a topic on the left to read more.` : `Articles and terms in ${q ? "the guide" : GUIDE_CATEGORY_LABELS[tab as GuideCategory]}.`}</p>
        </div>
      </header>
      <div className="ip-gd-tabs ip-chiprow">
        {tabs.map((t) => <Chip key={t.id} selected={tab === t.id} onClick={() => onTab(t.id)}>{t.label}</Chip>)}
      </div>

      {showArticles && articles.length > 0 && (
        <section className="ip-gd-block">
          <h2 className="ip-gd-bh">Articles <small>{articles.length}</small></h2>
          <div className="ip-gd-cards">
            {articles.map((a) => (
              <button key={a.id} type="button" className={cx("ip-gd-card", `is-${a.category}`)} onClick={() => onArticle(a.id)}>
                <span className="ip-label">{GUIDE_CATEGORY_LABELS[a.category]} · {readMinutes(a)} min</span>
                <b>{a.title}</b>
                <span className="ip-gd-card-p">{a.excerpt}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {terms.length > 0 && (
        <section className="ip-gd-block">
          {showArticles && <h2 className="ip-gd-bh">Terms <small>{terms.length}</small></h2>}
          {letters.length > 4 && (
            <div className="ip-gd-az" aria-label="Jump to letter">
              {letters.map((l) => (
                <button key={l} type="button" onClick={() => document.getElementById(`gd-letter-${l}`)?.scrollIntoView({ behavior: "smooth", block: "start" })}>{l}</button>
              ))}
            </div>
          )}
          <div className="ip-gd-terms">
            {letters.map((l) => (
              <React.Fragment key={l}>
                <span id={`gd-letter-${l}`} className="ip-gd-letter">{l}</span>
                {terms.filter((t) => t.name[0].toUpperCase() === l).map((t) => {
                  const a = byId.get(t.article);
                  return (
                    <button key={t.id} id={`gd-term-${t.id}`} type="button" className="ip-gd-term" onClick={() => onTerm(t)}>
                      <span className="ip-term-k"><b>{t.name}</b><Tag size="sm">{t.type}</Tag></span>
                      <span className="ip-term-p">{t.short}</span>
                      <span className="ip-gd-term-go">{t.section ? `In “${a?.title}”` : `Full article · ${a ? readMinutes(a) : 1} min`} <ArrowRight aria-hidden /></span>
                    </button>
                  );
                })}
              </React.Fragment>
            ))}
          </div>
        </section>
      )}

      {articles.length === 0 && terms.length === 0 && <Callout>Nothing matches “{query.trim()}”. Try a shorter word, like “knee” or “RPE”.</Callout>}
    </div>
  );
}

// ------------------------------------------------------------------ Article
function SectionBody({ s, mark }: { s: ArticleSection; mark: (t: string) => React.ReactNode }) {
  return (
    <section className="ip-gd-sec" id={s.heading ? sectionId(s.heading) : undefined}>
      {s.heading && <h2>{s.heading}</h2>}
      {s.paragraphs?.map((p, j) => <p key={j}>{mark(p)}</p>)}
      {s.steps && <ol className="ip-steps">{s.steps.map((st, j) => <li key={j}><span className="ip-steps-n">{j + 1}</span><span>{mark(st)}</span></li>)}</ol>}
      {s.bullets && <ul>{s.bullets.map((b, j) => <li key={j}>{mark(b)}</li>)}</ul>}
      {s.callout && <Callout tone={s.callout.tone}>{s.callout.text}</Callout>}
    </section>
  );
}

function ArticleView({ article, profile, onIndex, onArticle, onApp }: {
  article: GuideArticle;
  /** Absent on the public Guide (landing page): no "In your plan". */
  profile?: UserProfile;
  onIndex: (tab: Tab) => void;
  onArticle: (id: string) => void;
  onApp: (to: AppLink) => void;
}) {
  // Terms this article explains aren't underlined inside it.
  const mark = makeTermMarker(termsForArticle(article.id).map((t) => t.id));
  const yours = profile ? inYourPlan(article.id, profile) : null;
  const idx = ORDERED.indexOf(article);
  const prev = ORDERED[idx - 1], next = ORDERED[idx + 1];
  const related = [...GUIDE_ARTICLES.filter((a) => a.category === article.category && a.id !== article.id), ...[next, prev].filter(Boolean)]
    .filter((a, i, arr) => a && a.id !== article.id && arr.findIndex((x) => x.id === a.id) === i)
    .slice(0, 2);
  const explains = termsForArticle(article.id);

  return (
    <article className="ip-gd-article">
      <header className="ip-gd-head">
        <div>
          <span className="ip-gd-crumbs">
            <button type="button" onClick={() => onIndex("all")}>Guide</button> ›{" "}
            <button type="button" onClick={() => onIndex(article.category)}>{GUIDE_CATEGORY_LABELS[article.category]}</button>
          </span>
          <h1>{article.title}</h1>
          <p>{article.excerpt}</p>
          <div className="ip-gd-facts">
            {article.keyFacts.map((f) => <Tag key={f} tone="volt">{f}</Tag>)}
            <Tag><Clock className="ip-gd-clock" aria-hidden />{readMinutes(article)} min read</Tag>
          </div>
        </div>
      </header>
      <div className="ip-gd-body ip-prose">
        {article.sections.map((s, i) => <SectionBody key={i} s={s} mark={mark} />)}

        {yours && (
          <aside className="ip-gd-yours" aria-label="In your plan">
            <span className="ip-label">In your plan</span>
            <p>{yours.text}</p>
            {yours.link && <div><Button size="sm" variant="primary" iconRight={ArrowRight} onClick={() => onApp(yours.link!.to)}>{yours.link.label}</Button></div>}
          </aside>
        )}

        {explains.length > 0 && (
          <section className="ip-gd-sec">
            <h2>Terms explained here</h2>
            <div className="ip-gd-facts">{explains.map((t) => <Tag key={t.id}>{t.name}</Tag>)}</div>
          </section>
        )}

        {related.length > 0 && (
          <section className="ip-gd-sec">
            <h2>Related</h2>
            <div className="ip-gd-related">
              {related.map((a) => (
                <button key={a.id} type="button" onClick={() => onArticle(a.id)}>
                  <b>{a.title}</b>
                  <span>{GUIDE_CATEGORY_LABELS[a.category]} · {readMinutes(a)} min</span>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
      <footer className="ip-gd-foot">
        <Button variant="ghost" icon={ArrowLeft} disabled={!prev} onClick={() => prev && onArticle(prev.id)}>{prev ? "Previous" : "First article"}</Button>
        <span className="ip-gd-grow" />
        <Button variant="primary" iconRight={ArrowRight} disabled={!next} onClick={() => next && onArticle(next.id)}>{next ? "Next article" : "Last article"}</Button>
      </footer>
    </article>
  );
}

// ------------------------------------------------------------------ Page
export default function TrainingGuideTab({ profile, target, onApp, showInfo = true }: {
  profile?: UserProfile;
  /** Set when a Term elsewhere in the app opens the Guide. `at` changes on every open. */
  target: (GuideTarget & { at: number }) | null;
  onApp: (to: AppLink) => void;
  /** The ⓘ page panel; off on the public Guide, which has no top bar. */
  showInfo?: boolean;
}) {
  const [view, setView] = useState<View>({ kind: "index" });
  const [tab, setTab] = useState<Tab>("all");
  const [query, setQuery] = useState("");
  const [contentsOpen, setContentsOpen] = useState(false);
  const [jump, setJump] = useState<{ id: string; at: number } | null>(null);
  const mainRef = useRef<HTMLElement>(null);

  const toTop = () => {
    mainRef.current?.scrollTo({ top: 0 });
    if (window.scrollY > 0) window.scrollTo({ top: 0 });
  };
  const openArticle = (id: string, section?: string) => {
    setView({ kind: "article", id });
    setContentsOpen(false);
    if (section) setJump({ id: section, at: Date.now() });
    else toTop();
  };
  const openIndex = (t: Tab) => { setTab(t); setQuery(""); setView({ kind: "index" }); setContentsOpen(false); toTop(); };
  const openTerm = (t: GlossaryTerm) => { const tg = termTarget(t); openArticle(tg.article, tg.section); };

  // Opened from a Term elsewhere in the app.
  useEffect(() => {
    if (!target) return;
    if (target.article && byId.has(target.article)) openArticle(target.article, target.section);
    else openIndex("all");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target?.at]);

  // Scroll to a section once the article has rendered; flash it so the eye finds it.
  useEffect(() => {
    if (!jump) return;
    const t = window.setTimeout(() => {
      const el = document.getElementById(jump.id);
      if (!el) return;
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      el.classList.remove("is-flash");
      void el.offsetWidth;
      el.classList.add("is-flash");
    }, 60);
    return () => window.clearTimeout(t);
  }, [jump]);

  const onQuery = (q: string) => { setQuery(q); if (view.kind !== "index") setView({ kind: "index" }); };
  const article = view.kind === "article" ? byId.get(view.id) : undefined;
  const contents = (
    <Contents
      view={view}
      tab={tab}
      query={query}
      onQuery={onQuery}
      onIndex={openIndex}
      onArticle={(id) => openArticle(id)}
      onSection={(id) => { setContentsOpen(false); setJump({ id, at: Date.now() }); }}
    />
  );
  const where = useMemo(() => (article ? GUIDE_CATEGORY_LABELS[article.category] : tab === "all" ? "Glossary A–Z" : GUIDE_CATEGORY_LABELS[tab]), [article, tab]);

  return (
    <div className="ip-gd">
      {showInfo && <PageInfo eyebrow="Guide" title="Guide">
        <InfoSection label="What this page is for">
          <p>Short articles on how to train, plus a glossary of the terms used across IronPulse.</p>
          <p>Dotted words anywhere in the app (like RPE, PNF or deload) show a short definition when you hover them. Click one to open its entry here.</p>
        </InfoSection>
      </PageInfo>}

      <aside className="ip-gd-pane ip-gd-nav">{contents}</aside>

      <section ref={mainRef} className="ip-gd-pane ip-gd-main" aria-label="Guide">
        <div className="ip-gd-phbar">
          <Button size="sm" icon={List} onClick={() => setContentsOpen(true)}>Contents</Button>
          <span>{where}</span>
        </div>
        {article ? (
          <ArticleView key={article.id} article={article} profile={profile} onIndex={openIndex} onArticle={(id) => openArticle(id)} onApp={onApp} />
        ) : (
          <GuideIndex tab={tab} query={query} onTab={(t) => { setTab(t); toTop(); }} onArticle={(id) => openArticle(id)} onTerm={openTerm} />
        )}
      </section>

      <BottomSheet open={contentsOpen} onClose={() => setContentsOpen(false)}>
        <div className="ip-gd-drawer">{contents}</div>
      </BottomSheet>
    </div>
  );
}
