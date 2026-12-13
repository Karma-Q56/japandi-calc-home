import { describe, expect, it } from "vitest";
import { blogPosts, findBlogPost, formatDate } from "@/data/blog";

describe("blog data", () => {
  it("keeps slugs unique and every section readable", () => {
    const slugs = blogPosts.map((post) => post.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const post of blogPosts) {
      expect(post.sections.length).toBeGreaterThan(0);
      for (const section of post.sections) {
        const pieces =
          section.paragraphs.length + (section.list?.length ?? 0) + (section.table?.rows.length ?? 0);
        expect(pieces).toBeGreaterThan(0);
        expect(section.heading.length).toBeGreaterThan(0);
        for (const row of section.table?.rows ?? []) {
          expect(row).toHaveLength(section.table!.columns.length);
        }
      }
    }
  });

  it("avoids long dashes anywhere in a post", () => {
    // Guarded with escapes so this test file itself never carries one.
    const dash = /[\u2014\u2013]/;
    for (const post of blogPosts) {
      expect(JSON.stringify(post)).not.toMatch(dash);
    }
  });

  it("shows the comparison with the same prices as the price list", async () => {
    const { plans, rand } = await import("@/lib/patron");
    const table = findBlogPost("loyalty-card-apps-compared")?.sections[0]?.table;
    const ours = table?.rows.find((row) => row[0] === "reTable");
    expect(ours?.[1]).toBe(rand(plans[0]!.price));
    expect(ours?.[2]).toBe(rand(plans[1]!.price));
    expect(ours?.[3]).toContain(rand(plans[2]!.price));
  });

  it("finds a post by slug and misses unknown ones", () => {
    expect(findBlogPost("why-the-card-still-works")?.title).toContain("card");
    expect(findBlogPost("no-such-note")).toBeUndefined();
  });

  it("formats dates in South African English", () => {
    expect(formatDate("2026-10-28")).toContain("October 2026");
  });
});

describe("blog rss feed", () => {
  it("returns valid RSS XML for every post", async () => {
    const { Route } = await import("@/routes/blog/rss");
    // The typed route spins the handler record through several unions; for the
    // test only the GET function shape matters.
    const options = Route.options as unknown as {
      server?: { handlers?: Record<string, (ctx: { request: Request }) => Promise<Response>> };
    };
    const handler = options.server?.handlers?.["GET"];
    expect(typeof handler).toBe("function");
    // Node 22 provides the global Request the server handlers use.
    const response = await handler!({ request: new Request("https://retable.example/blog/rss") });
    expect(response.headers.get("content-type")).toContain("application/rss+xml");
    const xml = await response.text();
    expect(xml).toContain("<rss version=\"2.0\">");
    expect(xml).toContain("<channel>");
    for (const post of blogPosts) {
      expect(xml).toContain(post.title);
      expect(xml).toContain(`/blog/${post.slug}`);
    }
    expect(xml).not.toMatch(/[\u2014\u2013]/);
  });
});
