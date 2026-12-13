import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface MarkdownContentProps {
  content: string;
  className?: string;
}

function MarkdownLink({ href, children }: { href?: string; children?: React.ReactNode }) {
  if (!href) return <span>{children}</span>;
  return <a href={href} target="_blank" rel="noreferrer">{children}</a>;
}

function safeMarkdownUrl(url: string) {
  try {
    return new URL(url).protocol === "https:" ? url : "";
  } catch {
    return "";
  }
}

export function MarkdownContent({ content, className }: MarkdownContentProps) {
  return <div className={["markdown-content", className].filter(Boolean).join(" ")}>
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      skipHtml
      disallowedElements={["img"]}
      unwrapDisallowed
      urlTransform={safeMarkdownUrl}
      components={{
        a: MarkdownLink,
        table: ({ children }) => <div className="markdown-table"><table>{children}</table></div>,
      }}
    >{content}</ReactMarkdown>
  </div>;
}

export function MarkdownInline({ content }: { content: string }) {
  return <ReactMarkdown
    remarkPlugins={[remarkGfm]}
    skipHtml
    allowedElements={["a", "br", "code", "del", "em", "strong"]}
    unwrapDisallowed
    urlTransform={safeMarkdownUrl}
    components={{ a: MarkdownLink }}
  >{content}</ReactMarkdown>;
}
