import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MarkdownContent, MarkdownInline } from "@/components/markdown-content";

describe("AI response markdown", () => {
  it("renders readable GitHub-flavored content instead of raw markdown", () => {
    const html = renderToStaticMarkup(createElement(MarkdownContent, {
      content: "### Key finding\n\n- **SOL** exceeds the ceiling.\n- See [the evidence](https://example.com/evidence).\n\n| Asset | Risk |\n| --- | --- |\n| SOL | High |",
    }));

    expect(html).toContain("<h3>Key finding</h3>");
    expect(html).toContain("<strong>SOL</strong>");
    expect(html).toContain("<table>");
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noreferrer"');
    expect(html).not.toContain("**SOL**");
  });

  it("ignores raw HTML supplied by the model", () => {
    const html = renderToStaticMarkup(createElement(MarkdownContent, {
      content: "Safe **answer** <img src=x onerror=alert(1)>",
    }));

    expect(html).toContain("<strong>answer</strong>");
    expect(html).not.toContain("<img");
    expect(html).not.toContain("onerror");
  });

  it("supports inline emphasis in report summaries without block elements", () => {
    const html = renderToStaticMarkup(createElement(MarkdownInline, {
      content: "**Concentration risk** increased.",
    }));

    expect(html).toBe("<strong>Concentration risk</strong> increased.");
  });

  it("blocks image beacons and unsafe or relative links", () => {
    const html = renderToStaticMarkup(createElement(MarkdownContent, {
      content: "![tracker](https://attacker.example/beacon?private=1)\n\n[phishing](/settings?wallet=private) [safe](https://example.com) [email](mailto:test@example.com)",
    }));
    expect(html).not.toContain("<img");
    expect(html).not.toContain("attacker.example");
    expect(html).not.toContain("mailto:");
    expect(html).not.toContain('href="/settings');
    expect(html).toContain('href="https://example.com"');
  });
});
