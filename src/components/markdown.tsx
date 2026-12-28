import type { ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";

// 제목 속 글자만 뽑기 (목차 링크용)
function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (node && typeof node === "object" && "props" in node) {
    return textOf((node as { props: { children?: ReactNode } }).props.children);
  }
  return "";
}

// 제목 → 주소 조각. 목차와 본문 제목이 같은 규칙을 씁니다.
export function slugify(text: string): string {
  return (
    "s-" +
    text
      .trim()
      .toLowerCase()
      .replace(/[^0-9a-z\uac00-\ud7a3]+/g, "-")
      .replace(/^-+|-+$/g, "")
  );
}

export function Markdown({ children }: { children: string }) {
  return (
    <div className="flex flex-col gap-4 text-[15px] leading-7 [&>h2:first-child]:mt-0 [&>h2:first-child]:border-0 [&>h2:first-child]:pt-0">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkBreaks]}
        components={{
          h1: ({ children }) => (
            <h2 className="text-xl font-bold tracking-tight">{children}</h2>
          ),
          h2: ({ children }) => (
            <h2
              id={slugify(textOf(children))}
              className="mt-8 scroll-mt-24 border-t border-border/70 pt-8 text-lg font-bold tracking-tight"
            >
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="mt-2 font-semibold">{children}</h3>
          ),
          p: ({ children }) => <p>{children}</p>,
          ul: ({ children }) => (
            <ul className="flex list-disc flex-col gap-1.5 pl-5 marker:text-muted-foreground">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="flex list-decimal flex-col gap-1.5 pl-5 marker:text-muted-foreground">
              {children}
            </ol>
          ),
          li: ({ children }) => <li className="pl-1">{children}</li>,
          blockquote: ({ children }) => (
            <blockquote className="flex flex-col gap-1 rounded-xl border-l-4 border-point/70 bg-muted/60 px-4 py-3">
              {children}
            </blockquote>
          ),
          hr: () => <hr className="border-border/70" />,
          strong: ({ children }) => (
            <strong className="font-semibold">{children}</strong>
          ),
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-foreground/40 underline-offset-2 hover:decoration-foreground"
            >
              {children}
            </a>
          ),
          code: ({ children }) => (
            <code className="rounded-md bg-muted px-1.5 py-0.5 text-[13px]">
              {children}
            </code>
          ),
          table: ({ children }) => (
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full border-collapse text-sm">{children}</table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border-b border-border bg-muted/70 px-3 py-2 text-left font-semibold">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border-b border-border/60 px-3 py-2">{children}</td>
          ),
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
