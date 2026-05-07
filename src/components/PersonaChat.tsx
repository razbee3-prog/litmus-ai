"use client";

import { useEffect, useRef, useState } from "react";
import { Send, Loader2 } from "lucide-react";
import { sendPersonaMessage } from "@/lib/actions";
import type { ChatMessage } from "@/lib/personaChat";
import { cn } from "@/lib/cn";

interface Props {
  runId: string;
  personaId: string;
  personaName: string;
  initialMessages: ChatMessage[];
}

export function PersonaChat({ runId, personaId, personaName, initialMessages }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when a new message lands
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, pending]);

  const send = async () => {
    const content = input.trim();
    if (!content || pending) return;
    setError(null);
    setInput("");

    // Optimistic: show user msg + a placeholder assistant "thinking" state
    const optimisticUser: ChatMessage = {
      role: "user",
      content,
      ts: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);
    setPending(true);

    try {
      const result = await sendPersonaMessage({ runId, personaId, content });
      // Replace optimistic with the canonical pair returned by the server
      setMessages((prev) => [
        ...prev.slice(0, -1),
        result.user,
        result.assistant,
      ]);
    } catch (err) {
      // Remove the optimistic user msg, surface the error
      setMessages((prev) => prev.slice(0, -1));
      setInput(content);
      setError(err instanceof Error ? err.message : "Failed to send");
    } finally {
      setPending(false);
      inputRef.current?.focus();
    }
  };

  const handleKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  return (
    <div className="flex flex-col">
      {messages.length === 0 ? (
        <div className="rounded-md border border-border bg-surface p-6 text-center">
          <p className="text-sm text-muted">
            No messages yet. Start the conversation with {personaName} below.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {messages.map((m, i) => (
            <Message key={i} message={m} personaName={personaName} />
          ))}
          {pending && (
            <div className="flex items-center gap-2 text-xs text-subtle">
              <Loader2 className="h-3 w-3 animate-spin" strokeWidth={2} />
              {personaName} is thinking…
            </div>
          )}
        </div>
      )}

      <div ref={endRef} />

      {error && (
        <div className="mt-3 rounded-md border border-error/40 bg-error/5 px-3 py-2 text-sm text-error">
          {error}
        </div>
      )}

      <div className="mt-4 flex items-end gap-2 rounded-md border border-border bg-surface p-2 focus-within:border-border-strong">
        <textarea
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKey}
          placeholder={`Ask ${personaName} a follow-up…`}
          rows={2}
          disabled={pending}
          className="flex-1 resize-none bg-transparent px-2 py-1.5 text-sm text-foreground placeholder:text-subtle focus:outline-none disabled:opacity-60"
        />
        <button
          type="button"
          onClick={send}
          disabled={!input.trim() || pending}
          className={cn(
            "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-colors",
            input.trim() && !pending
              ? "bg-accent text-accent-foreground hover:bg-accent-hover"
              : "bg-surface-hover text-subtle"
          )}
          aria-label="Send message"
        >
          <Send className="h-3.5 w-3.5" strokeWidth={2} />
        </button>
      </div>
      <p className="mt-1.5 text-[11px] text-subtle">
        Enter to send · Shift+Enter for newline
      </p>
    </div>
  );
}

function Message({
  message,
  personaName,
}: {
  message: ChatMessage;
  personaName: string;
}) {
  const isUser = message.role === "user";
  return (
    <div className={cn("flex", isUser ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[85%] rounded-md px-3.5 py-2.5 text-[14px] leading-relaxed",
          isUser
            ? "bg-accent/15 border border-accent/30 text-foreground"
            : "border border-border bg-surface text-foreground"
        )}
      >
        {!isUser && (
          <div className="mb-1 font-mono text-[10px] uppercase tracking-wider text-subtle">
            {personaName}
          </div>
        )}
        <p className="whitespace-pre-wrap">{message.content}</p>
      </div>
    </div>
  );
}
