import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface MarkdownContentProps {
  content: string;
  className?: string;
}

function MarkdownLink({ href, children }: { href?: string; children?: React.ReactNode }) {
  const external = /^https?:\/\//.test(href ?? "");
  return <a href={href} target={external ? "_blank" : undefined} rel={external ? "noreferrer" : undefined}>{children}</a>;
}

export function MarkdownContent({ content, className }: MarkdownContentProps) {
  return <div className={["markdown-content", className].filter(Boolean).join(" ")}>
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      skipHtml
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
    components={{ a: MarkdownLink }}
  >{content}</ReactMarkdown>;
}
