/* The public blog, in the landing page's plain style (serif headings, rows split by thin lines, no pictures):
 * a list of posts, and one post with its contents beside it. Opened from the landing nav.
 * Posts: src/content/blog/ (see src/content/blogPosts.ts). Styles: src/styles/pages/blog.css */
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { BLOG_POSTS, BlogKind, BlogPost, headingsOf, readMinutes } from "../../content/blogPosts";
import { cx } from "../../components/ui/utils";
import { Block, BlogLink } from "./figures";

const KINDS: ("All" | BlogKind)[] = ["All", "How it works", "Behind the build"];

function Meta({ post }: { post: BlogPost }) {
  return (
    <span className="ip-bl-meta">
      <span className={cx("ip-bl-kind", post.kind === "Behind the build" && "is-dev")}>{post.kind}</span>
      <span>{readMinutes(post)} min read</span>
    </span>
  );
}

/** One post in a list: a row with its number, title and summary. */
function Row({ post, n, onOpen }: { post: BlogPost; n: number; onOpen: () => void }) {
  return (
    <li>
      <button type="button" className="ip-bl-row" onClick={onOpen}>
        <span className="ip-bl-row-n" aria-hidden>{String(n).padStart(2, "0")}</span>
        <span className="ip-bl-row-body">
          <Meta post={post} />
          <span className="ip-bl-row-t">{post.title}</span>
          <span className="ip-bl-row-s">{post.summary}</span>
        </span>
        <ArrowRight className="ip-bl-row-go" aria-hidden />
      </button>
    </li>
  );
}

/** The closing call, as on the landing page. */
function Close({ onDemo }: { onDemo: () => void }) {
  return (
    <section className="ip-lp-close ip-bl-close">
      <h2 className="ip-lp-h2">See it with sample data.</h2>
      <p>No account needed, nothing saved.</p>
      <div className="ip-lp-ways"><button type="button" className="ip-lp-way ip-lp-way-volt is-lg" onClick={onDemo}>Try the demo</button></div>
    </section>
  );
}

function List({ onOpen, onDemo }: { onOpen: (slug: string) => void; onDemo: () => void }) {
  const [kind, setKind] = useState<(typeof KINDS)[number]>("All");
  const shown = BLOG_POSTS.filter((p) => kind === "All" || p.kind === kind);
  return (
    <>
      <div className="ip-bl-in">
        <header className="ip-bl-hero">
          <div className="ip-lp-kick">Blog</div>
          <h1>How IronPulse <em>works.</em></h1>
          <p>Where your data goes, how the AI plans your training, and how the app is built, with the diagrams to show it.</p>
        </header>
        <div className="ip-bl-filter" role="group" aria-label="Show posts">
          {KINDS.map((k) => (
            <button key={k} type="button" aria-pressed={k === kind} onClick={() => setKind(k)}>{k}</button>
          ))}
        </div>
        <ol className="ip-bl-rows">
          {shown.map((p, i) => <Row key={p.slug} post={p} n={i + 1} onOpen={() => onOpen(p.slug)} />)}
        </ol>
      </div>
      <Close onDemo={onDemo} />
    </>
  );
}

function Post({ post, onOpen, onBack, onDemo }: { post: BlogPost; onOpen: (slug: string) => void; onBack: () => void; onDemo: () => void }) {
  const heads = headingsOf(post);
  const i = BLOG_POSTS.findIndex((p) => p.slug === post.slug);
  const more = [BLOG_POSTS[(i + 1) % BLOG_POSTS.length], BLOG_POSTS[(i + 2) % BLOG_POSTS.length]].filter((p) => p.slug !== post.slug);
  const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  return (
    <>
      <div className="ip-bl-post">
        <article className="ip-bl-art">
          <button type="button" className="ip-bl-back" onClick={onBack}><ArrowLeft aria-hidden /> All posts</button>
          <Meta post={post} />
          <h1>{post.title}</h1>
          <p className="ip-bl-lede">{post.summary}</p>
          <BlogLink.Provider value={onOpen}>
            <div className="ip-bl-body">
              {post.blocks.map((b, k) => <Block key={k} block={b} id={`h-${k}`} />)}
            </div>
          </BlogLink.Provider>
          {more.length > 0 && (
            <section className="ip-bl-more" aria-label="Keep reading">
              <div className="ip-lp-kick">Keep reading</div>
              <ol className="ip-bl-rows">{more.map((p) => <Row key={p.slug} post={p} n={BLOG_POSTS.indexOf(p) + 1} onOpen={() => onOpen(p.slug)} />)}</ol>
            </section>
          )}
        </article>
        {heads.length > 2 && (
          <nav className="ip-bl-toc" aria-label="In this post">
            <div className="ip-lp-kick">In this post</div>
            {heads.map((h) => <button key={h.id} type="button" onClick={() => jump(h.id)}>{h.text}</button>)}
          </nav>
        )}
      </div>
      <Close onDemo={onDemo} />
    </>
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
