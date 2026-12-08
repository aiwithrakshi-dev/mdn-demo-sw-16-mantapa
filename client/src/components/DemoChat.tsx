/*! Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { useEffect, useRef, useState } from "react";
import {
  MessageCircle,
  Send,
  Loader2,
  CheckCheck,
  ShieldCheck,
} from "lucide-react";
import { post } from "@/lib/api";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

type Message = {
  text: string;
  user?: boolean;
  facts?: Record<string, unknown>;
};
type Answer = { reply: string; facts?: Record<string, unknown> };

export function DemoChat({
  slug = "kaveri-convention-centre-demo",
  venueName = "Kaveri Convention Centre",
}: {
  slug?: string;
  venueName?: string;
}) {
  const [text, setText] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const lastRequest = useRef("");
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({
      block: "nearest",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }, [messages, pending]);
  async function send(value = text, retry = false) {
    if (!value.trim() || pending) return;
    lastRequest.current = value;
    setText("");
    setError("");
    if (!retry)
      setMessages(current => [...current, { text: value, user: true }]);
    setPending(true);
    try {
      const answer = await post<Answer>("/assistant", { text: value, slug });
      setMessages(current => [
        ...current,
        { text: answer.reply, facts: answer.facts },
      ]);
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Unable to send. Please try again."
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="chat-window">
      <div className="chat-header">
        <span className="mini-icon green">
          <MessageCircle size={18} />
        </span>
        <div>
          <h3>{venueName}</h3>
          <small>
            <span className="eyebrow-dot" /> Live calendar assistant
          </small>
        </div>
        <span className="simulated-label">WhatsApp simulator</span>
      </div>
      <div className="chat-messages" aria-live="polite" aria-busy={pending}>
        <div className="chat-empty">
          Fictional demo venue · No real WhatsApp messages are sent
        </div>
        <div className="chat-bubble">
          Namaskara! Planning a celebration? Ask me about a date, a hall or a
          site visit.
          <span className="chat-time">
            {venueName}'s availability assistant
          </span>
        </div>
        {messages.map((message, index) => (
          <div
            key={index}
            className={`chat-bubble ${message.user ? "user" : ""}`}
          >
            {message.text}
            {message.facts && (
              <span className="chat-time">
                <ShieldCheck size={12} aria-hidden="true" /> Answered from the
                live calendar
              </span>
            )}
            {message.user && (
              <span className="chat-time">
                <CheckCheck size={12} aria-label="Message sent to simulator" />
              </span>
            )}
          </div>
        ))}
        {pending && (
          <div className="chat-bubble">
            <Loader2 size={14} className="spin" /> Checking the calendar…
          </div>
        )}
        {error && (
          <div role="alert" className="error-line">
            {error}{" "}
            <button
              type="button"
              onClick={() => void send(lastRequest.current, true)}
            >
              Try again
            </button>
          </div>
        )}
        <div ref={end} />
      </div>
      <div className="chat-suggestions">
        {["Is 14 February free?", "Book a site visit", "Talk to a person"].map(
          suggestion => (
            <button
              type="button"
              key={suggestion}
              onClick={() => void send(suggestion)}
              disabled={pending}
            >
              {suggestion}
            </button>
          )
        )}
      </div>
      <form
        className="chat-input"
        onSubmit={event => {
          event.preventDefault();
          void send();
        }}
      >
        <input
          aria-label={`Message ${venueName}'s availability assistant`}
          value={text}
          onChange={event => setText(event.target.value)}
          placeholder="Ask about your date…"
          maxLength={1000}
        />
        <button aria-label="Send message" disabled={pending || !text.trim()}>
          {pending ? (
            <Loader2 size={18} className="spin" />
          ) : (
            <Send size={18} />
          )}
        </button>
      </form>
      <div className="chat-disclaimer">
        The assistant checks availability. A member of the team confirms every
        hold.
      </div>
    </div>
  );
}
export function ChatModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={value => !value && onClose()}>
      <DialogContent className="chat-dialog">
        <DialogTitle className="sr-only">
          Ask the demo venue on WhatsApp
        </DialogTitle>
        <DemoChat />
      </DialogContent>
    </Dialog>
  );
}
