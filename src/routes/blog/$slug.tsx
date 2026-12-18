import { createFileRoute, notFound } from "@tanstack/react-router";
import { MarketingShell } from "@/components/patron/MarketingShell";
import {
  blogPosts,
  findBlogPost,
  formatDate,
  type BlogPost,
  type BlogSection,
} from "@/data/blog";

const RSS_LINK = [{ rel: "alternate", type: "application/rss+xml", title: "reTable notes RSS", href: "/blog/rss" }];

export const Route = createFileRoute("/blog/$slug")({
  head: ({ params }) => {
    const post = findBlogPost(params.slug);
    const meta = post
      ? [{ title: `${post.title} | reTable` }, { name: "description", content: post.excerpt }]
      : [{ title: "Notes on loyalty | reTable" }];
    return { meta, links: RSS_LINK };
  },
  component: BlogPost,
});

function Section({ section }: { section: BlogSection }) {
  const { table } = section;
  return (
    <section>
      <h2>{section.heading}</h2>
      {section.paragraphs.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
      {table && (
        <div className="blog-table-wrap" role="region" aria-label={table.label} tabIndex={0}>
          <table className="blog-table">
            <thead>
              <tr>
                {table.columns.map((column) => (
                  <th scope="col" key={column}>
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map(([first, ...rest]) => (
                <tr key={first}>
                  <th scope="row">{first}</th>
                  {rest.map((cell, index) => (
                    <td key={`${first}-${index}`}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {section.list && (
        <ul>
          {section.list.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
      {section.links && (
        <ul>
          {section.links.map((link) => (
            <li key={link.href}>
              <a href={link.href} target="_blank" rel="noopener noreferrer">
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      )}
      {section.after?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
    </section>
  );
}

function BlogPost() {
  const { slug } = Route.useParams();
  const found = findBlogPost(slug);
  if (!found) throw notFound();
  const post: BlogPost = found;
  const index: number = blogPosts.findIndex((item) => item.slug === post.slug);
  const next: BlogPost | undefined = blogPosts[index - 1] ?? blogPosts[blogPosts.length - 1];
  return (
    <MarketingShell>
      <article className="section page-width blog-post">
        <p className="demo-data-note">
          {formatDate(post.date)} · {post.readMinutes} minute read
        </p>
        {!post.reviewed && (
          <p className="blog-banner" role="status">
            Placeholder draft, not final
          </p>
        )}
        <h1>{post.title}</h1>
        {post.intro?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        {post.sections.map((section) => (
          <Section key={section.heading} section={section} />
        ))}
        <div className="page-cta-row">
          <a className="builder-primary" href="/for-diners">
            How reTable works for guests
          </a>
          <a className="builder-secondary" href="/contact">
            Talk to us
          </a>
        </div>
        {next && next.slug !== post.slug && (
          <p className="blog-next demo-data-note">
            Read next: <a href={`/blog/${next.slug}`}>{next.title}</a>
          </p>
        )}
      </article>
    </MarketingShell>
  );
}
