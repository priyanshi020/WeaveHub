import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowUp,
  Bot,
  Loader2,
  Mic,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { cn } from '../../lib/cn';
import { endpoints } from '../../lib/api';
import { pricePerUnit } from '../../lib/format';
import { ASSISTANT_PROMPTS } from '../../lib/constants';
import { useSpeechInput, useSpeechOutput } from '../../lib/useSpeech';
import { useAssistant } from '../../context/AssistantContext';
import { useAuth } from '../../context/AuthContext';
import { useMeta } from '../../context/MetaContext';
import { Button } from '../ui/Button';
import { SmartImage } from '../ui/Misc';
import { ComparisonTable } from './ComparisonTable';
import { AssistantMessage } from './AssistantMessage';

const GREETING = {
  role: 'assistant',
  content:
    'I’m the WeaveHub sourcing assistant. Tell me what you’re looking for — material, weight, budget, certification, lead time — and I’ll pull it from live supplier inventory.',
};

/**
 * Floating AI assistant.
 *
 * Available across the whole buyer journey. When the buyer is on a product page
 * the assistant is told which product that is, so "is this good for summer
 * shirting?" is answered against that record instead of the last search.
 */
export function AssistantWidget() {
  const { open, setOpen, productContext, pendingQuestion, consumePending, sessionId } = useAssistant();
  const { isAuthenticated } = useAuth();
  const { ai } = useMeta();
  const navigate = useNavigate();

  const [messages, setMessages] = useState([GREETING]);
  const [draft, setDraft] = useState('');
  const [followUps, setFollowUps] = useState([]);
  const [sending, setSending] = useState(false);

  const scrollRef = useRef(null);
  const inputRef = useRef(null);

  const speech = useSpeechOutput();

  const send = useCallback(
    async (text) => {
      const message = String(text ?? '').trim();
      if (!message || sending) return;

      setDraft('');
      setFollowUps([]);
      setSending(true);
      setMessages((prev) => [...prev, { role: 'user', content: message }]);

      try {
        const res = await endpoints.ai.chat({
          message,
          sessionId,
          productId: productContext?.id,
          /* Only recent turns are sent — the server caps history anyway. */
          history: messages
            .filter((m) => m.role === 'user' || m.role === 'assistant')
            .slice(-6)
            .map((m) => ({ role: m.role, content: String(m.content).slice(0, 1000) })),
        });

        const data = res.data;
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            content: data.reply,
            products: data.products ?? [],
            comparison: data.comparison ?? null,
            orders: data.orders ?? null,
            understood: data.understood ?? [],
            relaxed: data.relaxed,
            generatedBy: data.generatedBy,
          },
        ]);
        setFollowUps(data.followUps ?? []);
        speech.speak(data.reply);
      } catch (err) {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            content:
              err?.status === 429
                ? 'That’s a lot of questions at once — give me a few seconds and ask again.'
                : 'I couldn’t reach the catalogue just then. Try again, or use the filters on the marketplace in the meantime.',
            isError: true,
          },
        ]);
      } finally {
        setSending(false);
      }
    },
    [sending, messages, productContext?.id, sessionId, speech]
  );

  const voice = useSpeechInput({
    onResult: (transcript) => {
      // Speaking is a complete thought — send it rather than staging it.
      send(transcript);
    },
  });

  /* Keep the newest message in view as the conversation grows. */
  useEffect(() => {
    if (!open) return;
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [messages, open, sending]);

  /* A question queued from elsewhere (e.g. a product page) fires once open. */
  useEffect(() => {
    if (!open || !pendingQuestion) return;
    send(pendingQuestion.text);
    consumePending();
  }, [open, pendingQuestion, send, consumePending]);

  useEffect(() => {
    if (open) {
      const timer = setTimeout(() => inputRef.current?.focus(), 250);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [open]);

  /* Escape closes the panel; ⌘/Ctrl+K opens it from anywhere. */
  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((v) => !v);
      }
      if (event.key === 'Escape' && open) setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, setOpen]);

  const reset = () => {
    setMessages([GREETING]);
    setFollowUps([]);
    speech.cancel();
  };

  /**
   * "Compare these" means the fabrics just shown, which is context the language
   * layer doesn't carry between turns — asking it again would run a fresh search
   * and return something unrelated. So the comparison chips resolve locally
   * against the ids of the last set of results and open the full comparison view.
   */
  const handleFollowUp = (chip) => {
    if (/^compare/i.test(chip)) {
      const lastWithProducts = [...messages].reverse().find((m) => m.products?.length >= 2);
      const ids = (lastWithProducts?.products ?? [])
        .slice(0, 4)
        .map((p) => p.id ?? p._id)
        .filter(Boolean);

      if (ids.length >= 2) {
        setOpen(false);
        navigate(`/compare?ids=${ids.join(',')}`);
        return;
      }
    }
    send(chip);
  };

  return (
    <>
      {/* Launcher */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open the sourcing assistant"
          className="group fixed bottom-5 right-5 z-40 flex items-center gap-2.5 rounded-full bg-brand-600 py-3 pl-3.5 pr-5 text-white shadow-lift transition-all hover:bg-brand-700 hover:shadow-xl sm:bottom-6 sm:right-6"
        >
          <span className="relative grid h-7 w-7 place-items-center rounded-full bg-white/15">
            <Sparkles className="h-4 w-4" aria-hidden />
            <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-accent-400 ring-2 ring-brand-600" />
          </span>
          <span className="text-sm font-semibold">Ask the assistant</span>
        </button>
      )}

      {/* Panel */}
      {open && (
        <div className="fixed inset-0 z-[70] flex items-end justify-end sm:inset-auto sm:bottom-6 sm:right-6">
          <div
            className="absolute inset-0 bg-ink/30 backdrop-blur-sm sm:hidden"
            onClick={() => setOpen(false)}
            aria-hidden
          />

          <section
            role="dialog"
            aria-label="Sourcing assistant"
            className={cn(
              'relative flex h-[85vh] w-full flex-col overflow-hidden bg-white shadow-lift',
              'animate-slide-up rounded-t-2xl',
              'sm:h-[38rem] sm:max-h-[80vh] sm:w-[27rem] sm:animate-scale-in sm:rounded-2xl sm:border sm:border-sand-200'
            )}
          >
            {/* Header */}
            <header className="flex items-center gap-3 border-b border-sand-200 bg-brand-700 px-4 py-3 text-white">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/15">
                <Bot className="h-4 w-4" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold leading-tight">Sourcing assistant</p>
                <p className="truncate text-2xs text-brand-200">
                  {productContext
                    ? `Answering about ${productContext.name}`
                    : ai?.llm
                      ? `Grounded in live inventory · ${ai.provider}`
                      : 'Grounded in live inventory'}
                </p>
              </div>

              {speech.supported && (
                <button
                  type="button"
                  onClick={speech.toggleEnabled}
                  aria-pressed={speech.enabled}
                  aria-label={speech.enabled ? 'Turn off spoken replies' : 'Read replies aloud'}
                  title={speech.enabled ? 'Spoken replies on' : 'Spoken replies off'}
                  className={cn(
                    'grid h-8 w-8 shrink-0 place-items-center rounded-lg transition-colors',
                    speech.enabled ? 'bg-white/20 text-white' : 'text-brand-200 hover:bg-white/10'
                  )}
                >
                  {speech.enabled ? (
                    <Volume2 className={cn('h-4 w-4', speech.speaking && 'animate-pulse')} aria-hidden />
                  ) : (
                    <VolumeX className="h-4 w-4" aria-hidden />
                  )}
                </button>
              )}

              {messages.length > 1 && (
                <button
                  type="button"
                  onClick={reset}
                  aria-label="Start a new conversation"
                  title="New conversation"
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-brand-200 transition-colors hover:bg-white/10"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden />
                </button>
              )}

              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close the assistant"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-brand-200 transition-colors hover:bg-white/10"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </header>

            {/* Transcript */}
            <div ref={scrollRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 scroll-slim">
              {messages.map((message, index) =>
                message.role === 'user' ? (
                  <div key={index} className="flex justify-end">
                    <p className="max-w-[85%] rounded-2xl rounded-br-md bg-brand-600 px-3.5 py-2.5 text-sm text-white">
                      {message.content}
                    </p>
                  </div>
                ) : (
                  <div key={index} className="space-y-2.5">
                    <div
                      className={cn(
                        'max-w-[92%] rounded-2xl rounded-bl-md px-3.5 py-2.5 text-sm leading-relaxed',
                        message.isError
                          ? 'bg-danger-50 text-danger-700'
                          : 'bg-sand-100 text-ink-soft'
                      )}
                    >
                      <AssistantMessage content={message.content} />
                    </div>

                    {message.understood?.length > 0 && (
                      <p className="flex flex-wrap items-center gap-1 pl-1 text-2xs text-ink-muted">
                        <span className="font-medium">Read as:</span>
                        {message.understood.map((bit) => (
                          <span
                            key={bit}
                            className="rounded-full bg-white px-1.5 py-0.5 ring-1 ring-sand-200"
                          >
                            {bit}
                          </span>
                        ))}
                      </p>
                    )}

                    {message.relaxed && (
                      <p className="pl-1 text-2xs italic text-warning-600">
                        No exact match — these are the nearest alternatives.
                      </p>
                    )}

                    {message.comparison && (
                      <div className="overflow-hidden rounded-xl border border-sand-200">
                        <ComparisonTable comparison={message.comparison} compact />
                      </div>
                    )}

                    {message.products?.length > 0 && (
                      <ul className="space-y-2">
                        {message.products.slice(0, 5).map((product) => (
                          <li key={product.id ?? product._id}>
                            <Link
                              to={`/product/${product.slug ?? product.id ?? product._id}`}
                              onClick={() => setOpen(false)}
                              className="flex items-center gap-2.5 rounded-xl border border-sand-200 bg-white p-2 transition-colors hover:border-brand-300 hover:bg-brand-50/40"
                            >
                              <SmartImage
                                src={product.primaryImage ?? product.images?.[0]?.url}
                                alt=""
                                ratio="aspect-square"
                                wrapperClassName="h-11 w-11 shrink-0 rounded-lg"
                              />
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-xs font-semibold text-ink">
                                  {product.name}
                                </span>
                                <span className="block truncate text-2xs text-ink-muted">
                                  {product.supplier?.businessName}
                                  {product.specs?.gsm ? ` · ${product.specs.gsm} GSM` : ''}
                                </span>
                              </span>
                              <span className="shrink-0 text-xs font-semibold tabular-nums text-brand-700">
                                {pricePerUnit(product.price, product.priceUnit)}
                              </span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}

                    {message.orders?.length > 0 && (
                      <ul className="space-y-1.5">
                        {message.orders.map((order) => (
                          <li key={order.id}>
                            <Link
                              to={`/dashboard/orders/${order.id}`}
                              onClick={() => setOpen(false)}
                              className="flex items-center justify-between gap-2 rounded-lg border border-sand-200 px-3 py-2 text-xs transition-colors hover:border-brand-300"
                            >
                              <span className="font-mono font-medium">{order.orderNumber}</span>
                              <span className="text-ink-muted">{order.supplier}</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )
              )}

              {sending && (
                <div className="flex items-center gap-2 pl-1 text-sm text-ink-muted">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                  Searching the catalogue…
                </div>
              )}

              {/* Starter prompts, only while the conversation is empty */}
              {messages.length === 1 && !sending && (
                <div className="pt-1">
                  <p className="mb-2 pl-1 text-2xs font-semibold uppercase tracking-label text-ink-muted">
                    Try asking
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {ASSISTANT_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => send(prompt)}
                        className="rounded-full border border-sand-300 bg-white px-3 py-1.5 text-xs text-ink-soft transition-colors hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                  {!isAuthenticated && (
                    <p className="mt-3 pl-1 text-2xs text-ink-muted">
                      Sign in and I can also recommend based on your business and check your orders.
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Follow-up chips */}
            {followUps.length > 0 && !sending && (
              <div className="flex gap-1.5 overflow-x-auto border-t border-sand-200 px-4 py-2.5 scroll-slim">
                {followUps.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => handleFollowUp(chip)}
                    className="shrink-0 whitespace-nowrap rounded-full bg-brand-50 px-3 py-1.5 text-xs font-medium text-brand-700 transition-colors hover:bg-brand-100"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            )}

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send(draft);
              }}
              className="border-t border-sand-200 bg-sand-50 p-3"
            >
              <div className="flex items-end gap-2 rounded-xl border border-sand-300 bg-white p-1.5 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/25">
                <textarea
                  ref={inputRef}
                  rows={1}
                  value={voice.listening ? voice.interim || draft : draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      send(draft);
                    }
                  }}
                  placeholder={
                    voice.listening
                      ? 'Listening…'
                      : productContext
                        ? 'Ask about this fabric…'
                        : 'Describe the fabric you need…'
                  }
                  aria-label="Message the assistant"
                  className="max-h-24 min-h-[2.25rem] flex-1 resize-none bg-transparent px-2 py-2 text-sm outline-none placeholder:text-ink-muted/70"
                />

                {voice.supported && (
                  <button
                    type="button"
                    onClick={voice.toggle}
                    aria-label={voice.listening ? 'Stop listening' : 'Speak your question'}
                    className={cn(
                      'relative grid h-9 w-9 shrink-0 place-items-center rounded-lg transition-colors',
                      voice.listening
                        ? 'bg-danger-500 text-white'
                        : 'text-ink-muted hover:bg-sand-100 hover:text-ink'
                    )}
                  >
                    {voice.listening && (
                      <span
                        className="absolute inset-0 animate-pulse-ring rounded-lg bg-danger-500/50"
                        aria-hidden
                      />
                    )}
                    <Mic className="relative h-4 w-4" aria-hidden />
                  </button>
                )}

                <Button
                  type="submit"
                  size="icon-sm"
                  className="h-9 w-9 shrink-0"
                  disabled={!draft.trim() || sending}
                  aria-label="Send"
                >
                  <ArrowUp className="h-4 w-4" aria-hidden />
                </Button>
              </div>

              {voice.error ? (
                <p className="mt-1.5 px-1 text-2xs text-danger-600">{voice.error}</p>
              ) : (
                <p className="mt-1.5 px-1 text-2xs text-ink-muted">
                  Answers come only from listed inventory. Prices and stock are live.
                </p>
              )}
            </form>
          </section>
        </div>
      )}
    </>
  );
}

export default AssistantWidget;
