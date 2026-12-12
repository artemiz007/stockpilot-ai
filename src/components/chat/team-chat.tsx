"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MessagesSquare, Send } from "lucide-react";
import { Button } from "@/components/ui/button";

export type ChatMessageView = {
  id: string;
  author_id: string | null;
  author_name: string;
  body: string;
  created_at: string;
};

export function TeamChat({ initial, meId, roomName }: { initial: ChatMessageView[]; meId: string; roomName: string }) {
  const [messages, setMessages] = useState<ChatMessageView[]>(initial);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  useEffect(() => {
    const timer = setInterval(async () => {
      const last = messagesRef.current[messagesRef.current.length - 1];
      const query = last ? `?after=${encodeURIComponent(new Date(last.created_at).toISOString())}` : "";
      try {
        const res = await fetch(`/api/chat${query}`, { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        const incoming: ChatMessageView[] = Array.isArray(data.messages) ? data.messages : [];
        if (incoming.length === 0) return;
        setMessages((current) => {
          const seen = new Set(current.map((item) => item.id));
          const merged = [...current, ...incoming.filter((item) => !seen.has(item.id))];
          return merged.length === current.length ? current : merged;
        });
      } catch {
        // A short network loss is fine: the next poll tries again.
      }
    }, 4000);
    return () => clearInterval(timer);
  }, []);

  const scrollToEnd = useCallback(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, []);

  useEffect(() => {
    scrollToEnd();
  }, [messages.length, scrollToEnd]);

  async function send() {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error ?? "The message did not send. Try again.");
        return;
      }
      const message = data.message as ChatMessageView;
      setMessages((current) => (current.some((item) => item.id === message.id) ? current : [...current, message]));
      setDraft("");
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex h-[calc(100vh-15rem)] min-h-[380px] flex-col">
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <MessagesSquare className="h-4 w-4 text-primary" />
        <p className="text-sm font-medium">{roomName}</p>
        <span className="ml-auto text-[11px] text-muted-foreground">{messages.length} {messages.length === 1 ? "message" : "messages"}</span>
      </div>

      <div ref={listRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-1 text-center">
            <p className="text-sm font-medium">No messages yet</p>
            <p className="max-w-xs text-xs text-muted-foreground">
              Say hello, or leave a note for the next shift. Everyone in this business sees it here.
            </p>
          </div>
        ) : (
          messages.map((message) => {
            const mine = message.author_id === meId;
            return (
              <div key={message.id} className={mine ? "flex justify-end" : "flex justify-start"}>
                <div
                  className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm leading-relaxed ${
                    mine
                      ? "bg-primary text-primary-foreground"
                      : "border border-border bg-muted/60 text-foreground"
                  }`}
                >
                  <div className={`mb-0.5 flex items-center gap-2 text-[10px] ${mine ? "text-primary-foreground/80" : "text-muted-foreground"}`}>
                    <span className="font-semibold uppercase tracking-wide">{mine ? "You" : message.author_name}</span>
                    <span>{new Date(message.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                  </div>
                  <p className="whitespace-pre-wrap break-words">{message.body}</p>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="border-t border-border p-3">
        {error ? <p className="mb-2 rounded-lg border border-danger/30 bg-danger-soft px-2 py-1 text-[11px] text-danger">{error}</p> : null}
        <div className="flex items-end gap-2">
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void send();
              }
            }}
            rows={2}
            maxLength={2000}
            placeholder="Write a message. Enter sends, Shift+Enter adds a line."
            className="flex-1 resize-none rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Message"
          />
          <Button type="button" onClick={() => void send()} disabled={sending || draft.trim().length === 0}>
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Send</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
