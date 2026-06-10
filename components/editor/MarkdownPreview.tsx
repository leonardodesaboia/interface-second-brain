"use client";
import { useEffect, useState } from "react";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkHtml from "remark-html";

/** Remove o frontmatter YAML e converte [[wikilinks]] em links. */
function preprocess(md: string): string {
  let out = md.replace(/^---\n[\s\S]*?\n---\n?/, "");
  out = out.replace(
    /\[\[([^\]|]+)\|([^\]]+)\]\]/g,
    (_, target: string, alias: string) =>
      `[${alias}](/editor/${encodeURIComponent(target)})`
  );
  out = out.replace(/\[\[([^\]]+)\]\]/g, (_, target: string) => {
    const label = target.split("/").pop() ?? target;
    return `[${label}](/editor/${encodeURIComponent(target)})`;
  });
  return out;
}

export default function MarkdownPreview({ content }: { content: string }) {
  const [html, setHtml] = useState("");

  useEffect(() => {
    let cancelled = false;
    unified()
      .use(remarkParse)
      .use(remarkGfm)
      // sanitização padrão do remark-html (hast-util-sanitize) contra XSS
      .use(remarkHtml)
      .process(preprocess(content))
      .then((f) => {
        if (!cancelled) setHtml(String(f));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [content]);

  return (
    <div
      className="md-preview h-full overflow-y-auto p-5 text-sm"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
