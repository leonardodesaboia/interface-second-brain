"use client";
import { useMemo } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { yamlFrontmatter } from "@codemirror/lang-yaml";
import {
  autocompletion,
  type CompletionContext,
  type CompletionResult,
} from "@codemirror/autocomplete";
import { EditorView } from "@codemirror/view";

const jarvisTheme = EditorView.theme(
  {
    "&": {
      backgroundColor: "transparent",
      color: "#4a9e5c",
      fontSize: "13px",
      height: "100%",
    },
    ".cm-content": { fontFamily: "var(--font-jetbrains), monospace", caretColor: "#00ff41" },
    ".cm-cursor": { borderLeftColor: "#00ff41" },
    ".cm-gutters": {
      backgroundColor: "transparent",
      color: "#1f5c30",
      border: "none",
    },
    ".cm-activeLine": { backgroundColor: "rgba(0,255,65,0.04)" },
    ".cm-activeLineGutter": { backgroundColor: "rgba(0,255,65,0.06)" },
    "&.cm-focused .cm-selectionBackground, .cm-selectionBackground": {
      backgroundColor: "rgba(0,255,65,0.18) !important",
    },
    ".cm-tooltip": {
      backgroundColor: "#000",
      border: "1px solid rgba(0,255,65,0.3)",
      color: "#00ff41",
    },
    ".cm-tooltip-autocomplete ul li[aria-selected]": {
      backgroundColor: "rgba(0,255,65,0.15)",
      color: "#00ff41",
    },
  },
  { dark: true }
);

export default function MarkdownEditor({
  value,
  onChange,
  noteTitles,
  onSave,
}: {
  value: string;
  onChange: (v: string) => void;
  noteTitles: string[];
  onSave: () => void;
}) {
  const extensions = useMemo(() => {
    // autocomplete de wikilinks ao digitar [[
    const wikilinkSource = (
      ctx: CompletionContext
    ): CompletionResult | null => {
      const match = ctx.matchBefore(/\[\[([^\]]*)$/);
      if (!match) return null;
      return {
        from: match.from + 2,
        options: noteTitles.map((t) => ({
          label: t,
          apply: `${t}]]`,
          type: "text",
        })),
        validFor: /^[^\]]*$/,
      };
    };

    return [
      yamlFrontmatter({ content: markdown({ base: markdownLanguage }) }),
      autocompletion({ override: [wikilinkSource] }),
      jarvisTheme,
      EditorView.lineWrapping,
      EditorView.domEventHandlers({
        keydown: (e) => {
          if ((e.ctrlKey || e.metaKey) && e.key === "s") {
            e.preventDefault();
            onSave();
            return true;
          }
          return false;
        },
      }),
    ];
  }, [noteTitles, onSave]);

  return (
    <CodeMirror
      value={value}
      onChange={onChange}
      extensions={extensions}
      theme="dark"
      height="100%"
      style={{ height: "100%" }}
      basicSetup={{
        lineNumbers: true,
        foldGutter: false,
        highlightActiveLine: true,
      }}
    />
  );
}
