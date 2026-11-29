import { createFileRoute } from "@tanstack/react-router";
import { MarketingShell } from "@/components/patron/MarketingShell";
import { PageHero } from "@/components/patron/site/ui";
import { blogPosts, formatDate } from "@/data/blog";

export const Route = createFileRoute("/blog/")({
  head: () => ({
    meta: [
      { title: "Notes on loyalty | Patron" },
      {
        name: "description",
        content:
          "Short, practical notes on restaurant loyalty: cards that work, quiet days worth working, and SMS that respects the guest.",
      },
    ],
    links: [
      {
        rel: "alternate",
        type: "application/rss+xml",
        title: "Patron notes RSS",
        href: "/blog/rss",
      },
    ],
  }),
  component: BlogList,
});

function BlogList() {
  return (
    <MarketingShell>
      <PageHero
        kicker="Notes"
        title="Ideas to bring guests back."
        text="Short reads for restaurant owners, with links to the research."
      />
      <section className="mk-section mk-wrap">
        <div className="mk-cards q-two">
          {blogPosts.map((post) => (
            <article className="mk-box" key={post.slug}>
              <small>
                {formatDate(post.date)} · {post.readMinutes} minute read
              </small>
              <h2>{post.title}</h2>
              <p>{post.excerpt}</p>
              <a href={`/blog/${post.slug}`} aria-label={`Read: ${post.title}`}>
                Read the note
              </a>
            </article>
          ))}
        </div>
        <p className="demo-data-note">
          The RSS feed for these notes is at <a href="/blog/rss">/blog/rss</a>.
        </p>
      </section>
    </MarketingShell>
  );
}
