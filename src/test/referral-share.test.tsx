// @vitest-environment node
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ReferralShare } from "@/components/patron/ReferralShare";

describe("bring a friend link", () => {
  it("can be drawn on the server, where there is no window", () => {
    const html = renderToString(createElement(ReferralShare, { slug: "cafe", code: "ABC123" }));
    expect(html).toContain("/r/cafe/join?ref=ABC123");
  });
});
