/* The public blog: a list of posts, and one post with its contents beside it. Opened from the landing nav.
 * Posts: src/content/blog/ (see src/content/blogPosts.ts). Styles: src/styles/pages/blog.css */
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, BrainCircuit, Dumbbell, FlaskConical, KeyRound, RefreshCw, Server, Sheet, Watch } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { BLOG_POSTS, BlogArt, BlogKind, BlogPost, headingsOf, readMinutes } from "../../content/blogPosts";
import { Button } from "../../components/ui";
import { cx } from "../../components/ui/utils";
import { Block, BlogLink } from "./figures";

const ART: Record<BlogArt, LucideIcon> = {
  sheet: Sheet, plan: BrainCircuit, key: KeyRound, watch: Watch, session: Dumbbell, server: Server, sync: RefreshCw, tests: FlaskConical,
};
const KINDS: ("All" | BlogKind)[] = ["All", "How it works", "Behind the build"];

function KindTag({ kind }: { kind: BlogKind }) {
  return <span className={cx("ip-bl-kind", kind === "Behind the build" && "is-dev")}>{kind}</span>;
}

/** A small drawn sheet, for the featured post's picture. */
function SheetArt() {
  const rows = [["Bench Press", "1", "72.5", "8"], ["Bench Press", "2", "72.5", "7"], ["Incline DB Press", "1", "26", "10"], ["Lateral Raise", "1", "10", "14"]];
  return (
    <div className="ip-bl-art-sheet" aria-hidden>
      <div className="is-h"><span>Exercise</span><span>Set</span><span>kg</span><span>Reps</span></div>
      {rows.map((r, i) => <div key={i}>{r.map((c, j) => <span key={j}>{c}</span>)}</div>)}
    </div>
  );
}

function Card({ post, onOpen, featured }: { post: BlogPost; onOpen: () => void; featured?: boolean }) {
  const Icon = ART[post.art];
  return (
    <button type="button" className={cx("ip-bl-card", featured && "is-feat")} onClick={onOpen}>
      <span className={cx("ip-bl-card-art", post.kind === "Behind the build" && "is-dev")}>
        {featured ? <SheetArt /> : <Icon aria-hidden />}
      </span>
      <span className="ip-bl-card-body">
        <span className="ip-bl-meta"><KindTag kind={post.kind} /><span>{readMinutes(post)} min read</span></span>
        <span className="ip-bl-card-t">{post.title}</span>
        <span className="ip-bl-card-s">{post.summary}</span>
        <span className="ip-bl-card-go">Read <ArrowRight aria-hidden /></span>
      </span>
    </button>
  );
}

function List({ onOpen, onDemo }: { onOpen: (slug: string) => void; onDemo: () => void }) {
  const [kind, setKind] = useState<(typeof KINDS)[number]>("All");
  const shown = BLOG_POSTS.filter((p) => kind === "All" || p.kind === kind);
  const [first, ...rest] = shown;
  return (
    <div className="ip-bl-in">
      <header className="ip-bl-hero">
        <span className="ip-eyebrow">Blog</span>
        <h1>How IronPulse works</h1>
        <p>Where your data goes, how the AI plans your training, and how the app is built, with the diagrams to show it. No account needed to read.</p>
      </header>
      <div className="ip-bl-filter" role="group" aria-label="Show posts">
        {KINDS.map((k) => (
          <button key={k} type="button" className={k === kind ? "is-on" : undefined} aria-pressed={k === kind} onClick={() => setKind(k)}>{k}</button>
        ))}
      </div>
      {first && <Card post={first} featured={kind === "All"} onOpen={() => onOpen(first.slug)} />}
      <div className="ip-bl-cards">
        {rest.map((p) => <Card key={p.slug} post={p} onOpen={() => onOpen(p.slug)} />)}
      </div>
      <div className="ip-bl-cta">
        <span>See it with sample data, no account needed.</span>
        <Button variant="primary" onClick={onDemo}>Try the demo</Button>
      </div>
    </div>
  );
}

function Post({ post, onOpen, onBack, onDemo }: { post: BlogPost; onOpen: (slug: string) => void; onBack: () => void; onDemo: () => void }) {
  const heads = headingsOf(post);
  const i = BLOG_POSTS.findIndex((p) => p.slug === post.slug);
  const more = [BLOG_POSTS[(i + 1) % BLOG_POSTS.length], BLOG_POSTS[(i + 2) % BLOG_POSTS.length]].filter((p) => p.slug !== post.slug);
  const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  return (
    <div className="ip-bl-post">
      <article className="ip-bl-art">
        <button type="button" className="ip-bl-back" onClick={onBack}><ArrowLeft aria-hidden /> All posts</button>
        <div className="ip-bl-meta"><KindTag kind={post.kind} /><span>{readMinutes(post)} min read</span></div>
        <h1>{post.title}</h1>
        <p className="ip-bl-lede">{post.summary}</p>
        <BlogLink.Provider value={onOpen}>
          <div className="ip-bl-body">
            {post.blocks.map((b, k) => <Block key={k} block={b} id={`h-${k}`} />)}
          </div>
        </BlogLink.Provider>
        <div className="ip-bl-cta">
          <span>Try it with sample data, no account needed.</span>
          <Button variant="primary" onClick={onDemo}>Try the demo</Button>
        </div>
        {more.length > 0 && (
          <section className="ip-bl-more" aria-label="Keep reading">
            <span className="ip-eyebrow">Keep reading</span>
            <div className="ip-bl-cards">{more.map((p) => <Card key={p.slug} post={p} onOpen={() => onOpen(p.slug)} />)}</div>
          </section>
        )}
      </article>
      {heads.length > 2 && (
        <nav className="ip-bl-toc" aria-label="In this post">
          <span className="ip-eyebrow">In this post</span>
          {heads.map((h) => <button key={h.id} type="button" onClick={() => jump(h.id)}>{h.text}</button>)}
        </nav>
      )}
    </div>
  );
}

export default function BlogPage({ slug, onOpen, onDemo }: { slug: string | null; onOpen: (slug: string | null) => void; onDemo: () => void }) {
  const post = slug ? BLOG_POSTS.find((p) => p.slug === slug) : undefined;
  useEffect(() => {
    document.title = post ? `${post.title} · IronPulse blog` : "Blog · IronPulse";
    return () => { document.title = "IronPulse — AI Gym Coach & Workout Tracker"; };
  }, [post]);
  return (
    <main className="ip-bl">
      {post
        ? <Post post={post} onOpen={(s) => { onOpen(s); window.scrollTo({ top: 0 }); }} onBack={() => { onOpen(null); window.scrollTo({ top: 0 }); }} onDemo={onDemo} />
        : <List onOpen={(s) => { onOpen(s); window.scrollTo({ top: 0 }); }} onDemo={onDemo} />}
    </main>
  );
}
