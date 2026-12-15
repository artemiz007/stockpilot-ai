"use client";

import { useEffect, useRef, useState } from "react";
import { Bot, CornerDownLeft, Sparkles, User } from "lucide-react";
import { askAiAction } from "@/app/actions/ai";
import { Banner } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";

type Message = { role: "user" | "assistant"; content: string; tools?: string[] };

const TOOL_LABELS: Record<string, string> = {
  get_inventory_summary: "inventory summary",
  list_low_stock: "low stock",
  list_expiring: "expiry dates",
  list_alerts: "alerts",
  search_products: "product search",
  get_wastage: "wastage",
  get_recent_movements: "movements",
  get_reorder_suggestions: "reorder suggestions",
  get_stock_value: "stock value",
};

// A line that starts a list item: a dash, a bullet or a number.
const LIST_LINE = /^([-•]|\d+[.)])\s+/;

type Segment = { kind: "text"; value: string } | { kind: "list"; ordered: boolean; items: string[] };

function toSegments(text: string): Segment[] {
  const segments: Segment[] = [];

  for (const raw of text.trim().split("\n")) {
    const line = raw.trim();
    if (!line) continue;

    if (LIST_LINE.test(line)) {
      const ordered = /^\d+[.)]\s+/.test(line);
      const item = line.replace(LIST_LINE, "");
      const last = segments[segments.length - 1];
      if (last?.kind === "list" && last.ordered === ordered) last.items.push(item);
      else segments.push({ kind: "list", ordered, items: [item] });
      continue;
    }

    const last = segments[segments.length - 1];
    if (last?.kind === "text") last.value += `\n${line}`;
    else segments.push({ kind: "text", value: line });
  }

  return segments;
}

/**
 * Show an answer as readable blocks: list lines become a real list, and the
 * rest stays in paragraphs. The model is asked to answer in plain text.
 */
function AnswerBody({ text }: { text: string }) {
  return (
    <div className="space-y-2 text-sm leading-relaxed">
      {toSegments(text).map((segment, index) => {
        if (segment.kind === "text") {
          return (
            <p key={index} className="whitespace-pre-wrap">
              {segment.value}
            </p>
          );
        }

        const Tag = segment.ordered ? "ol" : "ul";
        return (
          <Tag
            key={index}
            className={`space-y-1 pl-5 ${segment.ordered ? "list-decimal" : "list-disc"} marker:text-muted-foreground`}
          >
            {segment.items.map((item, itemIndex) => (
              <li key={itemIndex}>{item}</li>
            ))}
          </Tag>
        );
      })}
    </div>
  );
}

const SUGGESTIONS = [
  "Which products are expiring this week?",
  "What needs reordering right now?",
  "How much stock value do I currently have?",
  "Which products have the highest wastage?",
  "What should I purchase tomorrow?",
  "Generate this month's stock summary.",
];

export function AssistantChat({ businessName }: { businessName: string }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  // Grow the box with its text. field-sizing does this in Chrome only, so set the height here.
  useEffect(() => {
    const el = input.current;
    if (!el) return;
    const grow = () => {
      el.style.height = "auto";
      el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
    };
    grow();
    window.addEventListener("resize", grow);
    return () => window.removeEventListener("resize", grow);
  }, [question]);

  useEffect(() => {
    if (messages.length === 0) return;
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, pending]);

  async function submit(text: string) {
    const trimmed = text.trim();
    if (!trimmed || pending) return;
    const formData = new FormData();
    formData.set("question", trimmed);
    formData.set("history", JSON.stringify(messages.slice(-6).map((m) => ({ role: m.role, content: m.content }))));

    setMessages((m) => [...m, { role: "user", content: trimmed }]);
    setQuestion("");
    setError(null);
    setPending(true);
    try {
      const result = await askAiAction(null, formData);
      if (result.error) setError(result.error);
      else if (result.answer) {
        setMessages((m) => [...m, { role: "assistant", content: result.answer as string, tools: result.toolsUsed }]);
      }
    } catch {
      setError("Could not reach the assistant. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="card-surface spotlight flex h-[calc(100vh-220px)] min-h-[480px] flex-col rounded-xl" data-reveal data-spotlight>
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="mx-auto max-w-lg py-6 text-center">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-accent text-primary">
              <Sparkles className="h-5 w-5" />
            </div>
            <h2 className="mt-3 text-sm font-semibold">Ask about {businessName}&apos;s inventory</h2>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Answers come only from your recorded products, batches and movements through read-only tools. The assistant
              cannot change stock or place orders.
            </p>
            <div className="mt-4 grid gap-2 text-left sm:grid-cols-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => submit(s)}
                  className="rounded-lg border border-border px-3 py-2 text-left text-xs transition-colors hover:border-primary/40 hover:bg-muted"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {messages.map((message, index) => (
          <div key={index} className="flex gap-2.5">
            <span
              className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                message.role === "user" ? "bg-muted text-muted-foreground" : "bg-primary text-primary-foreground"
              }`}
            >
              {message.role === "user" ? <User className="h-3.5 w-3.5" /> : <Bot className="h-3.5 w-3.5" />}
            </span>
            <div className="min-w-0 flex-1">
              {message.role === "assistant" ? (
                <AnswerBody text={message.content} />
              ) : (
                <p className="whitespace-pre-wrap text-sm leading-relaxed">{message.content}</p>
              )}
              {message.role === "assistant" && message.tools?.length ? (
                <p className="mt-1.5 text-[10px] text-muted-foreground">
                  Checked {[...new Set(message.tools)].map((tool) => TOOL_LABELS[tool] ?? tool).join(" · ")}
                </p>
              ) : null}
            </div>
          </div>
        ))}

        {pending ? (
          <div className="flex gap-2.5">
            <span className="mt-0.5 flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <Bot className="h-3.5 w-3.5 animate-pulse" />
            </span>
            <p className="text-sm text-muted-foreground">Checking your inventory…</p>
          </div>
        ) : null}

        {error ? <Banner tone="danger">{error}</Banner> : null}
        <div ref={bottom} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(question);
        }}
        className="flex items-end gap-2 border-t border-border p-3"
      >
        <textarea
          ref={input}
          rows={2}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit(question);
            }
          }}
          placeholder="Ask about stock, expiry, wastage or reorders…"
          className="max-h-32 flex-1 resize-none rounded-lg border border-input bg-background px-3 py-2.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <Button type="submit" size="icon" aria-label="Send question" disabled={!question.trim() || pending}>
          <CornerDownLeft className="h-4 w-4" />
        </Button>
      </form>
    </div>
  );
}
