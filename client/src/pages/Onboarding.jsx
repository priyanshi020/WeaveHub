import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  Check,
  ClipboardList,
  Loader2,
  MessageSquare,
  Mic,
  RotateCcw,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { cn } from '../lib/cn';
import { endpoints } from '../lib/api';
import { ONBOARDING_ROLE_COPY } from '../lib/constants';
import { useSpeechInput, useSpeechOutput } from '../lib/useSpeech';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Alert } from '../components/ui/Feedback';
import { Container } from '../components/ui/Misc';
import { Logo } from '../components/layout/Logo';
import { OnboardingForm } from '../components/onboarding/OnboardingForm';

/**
 * Account setup.
 *
 * The default path is a conversation the user can type or speak through — one
 * free-text answer often fills several fields at once, so most people finish in
 * three or four turns instead of a twelve-input form. A traditional form remains
 * one tap away for anyone who would rather fill boxes, and both write to exactly
 * the same profile records.
 */
export default function Onboarding() {
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();

  const role = user?.role === 'supplier' ? 'supplier' : 'buyer';
  const copy = ONBOARDING_ROLE_COPY[role];

  const [mode, setMode] = useState('chat');
  const [messages, setMessages] = useState([]);
  const [step, setStep] = useState(null);
  const [progress, setProgress] = useState({ current: 1, total: 8, percent: 0 });
  const [draft, setDraft] = useState({});
  const [input, setInput] = useState('');
  const [selected, setSelected] = useState([]);
  const [busy, setBusy] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState(null);

  const scrollRef = useRef(null);
  const inputRef = useRef(null);

  const speech = useSpeechOutput();

  /* ------------------------------------------------------------ lifecycle */

  /** Resumes any half-finished conversation rather than starting over. */
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const res = await endpoints.ai.onboardingState();
        if (cancelled) return;
        const data = res.data;

        const restored = (data.messages ?? []).map((m) => ({
          role: m.role,
          content: m.content,
        }));

        setMessages(
          restored.length ? restored : [{ role: 'assistant', content: data.message }]
        );
        setStep(data.step);
        setProgress(data.progress);
        setDraft(data.draft ?? {});

        // A previous session may already have finished the flow.
        if (data.completed) setCompleted(true);
      } catch (err) {
        if (!cancelled) setError(err.message);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [messages, busy]);

  /* Reset staged multi-select choices whenever the question changes. */
  useEffect(() => {
    setSelected([]);
  }, [step?.key]);

  /* ------------------------------------------------------------- actions */

  const send = useCallback(
    async (text, { restart = false } = {}) => {
      const message = String(text ?? '').trim();
      if (!restart && !message) return;
      if (busy) return;

      setBusy(true);
      setError(null);
      setInput('');

      if (message) setMessages((prev) => [...prev, { role: 'user', content: message }]);

      try {
        const res = await endpoints.ai.onboardingTurn({ message, restart });
        const data = res.data;

        setMessages((prev) => [...prev, { role: 'assistant', content: data.message }]);
        setStep(data.step);
        setProgress(data.progress);
        setDraft(data.draft ?? {});
        speech.speak(data.message);

        if (data.completed) {
          setCompleted(true);
          await refreshUser();
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setBusy(false);
        inputRef.current?.focus();
      }
    },
    [busy, refreshUser, speech]
  );

  const voice = useSpeechInput({
    onResult: (transcript) => send(transcript),
  });

  const restart = () => {
    setMessages([]);
    setCompleted(false);
    setDraft({});
    send('', { restart: true });
  };

  const skip = async () => {
    setBusy(true);
    try {
      await endpoints.onboarding.skip();
      await refreshUser();
      toast.success('You can complete your profile any time from settings');
      navigate(role === 'supplier' ? '/supplier' : '/', { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  const finish = () => {
    toast.success(
      role === 'supplier' ? 'Storefront ready — start listing' : 'Marketplace personalised'
    );
    navigate(role === 'supplier' ? '/supplier' : '/', { replace: true });
  };

  /** Multi-select chips are staged, then submitted as one natural sentence. */
  const toggleChip = (chip) => {
    if (step?.type === 'multi') {
      setSelected((prev) =>
        prev.includes(chip) ? prev.filter((c) => c !== chip) : [...prev, chip]
      );
      return;
    }
    send(chip);
  };

  const submitSelected = () => {
    if (!selected.length) return;
    send(selected.join(', '));
  };

  /* -------------------------------------------------------------- render */

  const capturedCount = Object.keys(draft ?? {}).filter((k) => {
    const value = draft[k];
    if (value === null || value === undefined || value === '') return false;
    if (Array.isArray(value)) return value.length > 0;
    return true;
  }).length;

  return (
    <div className="min-h-screen bg-sand-100">
      {/* Header */}
      <header className="border-b border-sand-200 bg-white">
        <Container className="flex h-16 items-center justify-between gap-4">
          <Logo />
          <div className="flex items-center gap-2">
            <span className="hidden text-xs text-ink-muted sm:block">
              Signed in as {user?.email}
            </span>
            <Button variant="ghost" size="sm" icon={SkipForward} onClick={skip} disabled={busy}>
              Skip for now
            </Button>
          </div>
        </Container>
      </header>

      <Container size="narrow" className="py-8 lg:py-12">
        {/* Intro */}
        <div className="mb-7 text-center">
          <Badge tone="brand" className="mb-4">
            <Sparkles className="h-3 w-3" aria-hidden />
            {role === 'supplier' ? 'Supplier setup' : 'Buyer setup'}
          </Badge>
          <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            {copy.title}
          </h1>
          <p className="mx-auto mt-2.5 max-w-lg text-sm leading-relaxed text-ink-muted">
            {copy.subtitle}
          </p>
        </div>

        {/* Mode switch */}
        <div className="mb-5 flex justify-center">
          <div className="inline-flex rounded-xl border border-sand-300 bg-white p-1">
            {[
              { value: 'chat', label: 'Talk it through', icon: MessageSquare },
              { value: 'form', label: 'Fill a form', icon: ClipboardList },
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setMode(option.value)}
                aria-pressed={mode === option.value}
                className={cn(
                  'inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors',
                  mode === option.value
                    ? 'bg-brand-600 text-white'
                    : 'text-ink-soft hover:bg-sand-100'
                )}
              >
                <option.icon className="h-4 w-4" aria-hidden />
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <Alert tone="danger" className="mb-5">
            {error}
          </Alert>
        )}

        {mode === 'form' ? (
          <OnboardingForm
            role={role}
            initial={draft}
            onDone={async () => {
              await refreshUser();
              finish();
            }}
          />
        ) : (
          <div className="overflow-hidden rounded-2xl border border-sand-200 bg-white shadow-card">
            {/* Progress */}
            <div className="border-b border-sand-200 px-5 py-3.5">
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-xs font-semibold text-ink-soft">
                  <Bot className="h-4 w-4 text-brand-600" aria-hidden />
                  {completed
                    ? 'Setup complete'
                    : `Question ${progress.current} of ${progress.total}`}
                </span>

                <div className="flex items-center gap-2">
                  {capturedCount > 0 && (
                    <span className="text-2xs text-ink-muted">
                      {capturedCount} detail{capturedCount === 1 ? '' : 's'} captured
                    </span>
                  )}

                  {speech.supported && (
                    <button
                      type="button"
                      onClick={speech.toggleEnabled}
                      aria-pressed={speech.enabled}
                      aria-label={speech.enabled ? 'Turn off spoken questions' : 'Read questions aloud'}
                      className={cn(
                        'grid h-7 w-7 place-items-center rounded-lg transition-colors',
                        speech.enabled
                          ? 'bg-brand-100 text-brand-700'
                          : 'text-ink-muted hover:bg-sand-100'
                      )}
                    >
                      {speech.enabled ? (
                        <Volume2 className="h-3.5 w-3.5" aria-hidden />
                      ) : (
                        <VolumeX className="h-3.5 w-3.5" aria-hidden />
                      )}
                    </button>
                  )}

                  {messages.length > 1 && !completed && (
                    <button
                      type="button"
                      onClick={restart}
                      disabled={busy}
                      aria-label="Start over"
                      title="Start over"
                      className="grid h-7 w-7 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-sand-100"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-sand-200">
                <div
                  className="h-full rounded-full bg-brand-600 transition-all duration-500 ease-out"
                  style={{ width: `${completed ? 100 : progress.percent}%` }}
                  role="progressbar"
                  aria-valuenow={completed ? 100 : progress.percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Setup progress"
                />
              </div>
            </div>

            {/* Transcript */}
            <div ref={scrollRef} className="max-h-[24rem] space-y-3.5 overflow-y-auto px-5 py-5 scroll-slim">
              {messages.length === 0 && (
                <div className="flex items-center gap-2 text-sm text-ink-muted">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  Getting started…
                </div>
              )}

              {messages.map((message, index) =>
                message.role === 'user' ? (
                  <div key={index} className="flex justify-end">
                    <p className="max-w-[85%] rounded-2xl rounded-br-md bg-brand-600 px-4 py-2.5 text-sm text-white">
                      {message.content}
                    </p>
                  </div>
                ) : (
                  <div key={index} className="flex gap-2.5">
                    <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-100 text-brand-600">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden />
                    </span>
                    <p className="max-w-[88%] rounded-2xl rounded-bl-md bg-sand-100 px-4 py-2.5 text-sm leading-relaxed text-ink-soft">
                      {message.content}
                    </p>
                  </div>
                )
              )}

              {busy && (
                <div className="flex items-center gap-2 pl-9 text-sm text-ink-muted">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                  Thinking…
                </div>
              )}
            </div>

            {/* Composer or completion */}
            {completed ? (
              <div className="border-t border-sand-200 bg-success-50 px-5 py-5">
                <div className="flex items-start gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-success-500 text-white">
                    <Check className="h-4 w-4" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-success-700">
                      {role === 'supplier' ? 'Your storefront is ready' : 'Your marketplace is ready'}
                    </p>
                    <p className="mt-0.5 text-sm text-success-700/85">
                      Everything you told me has been saved to your profile. You can change any of it
                      later.
                    </p>

                    <div className="mt-4 flex flex-wrap gap-2.5">
                      <Button size="sm" icon={ArrowRight} onClick={finish}>
                        {role === 'supplier' ? 'Go to my dashboard' : 'Start browsing fabrics'}
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => setMode('form')}>
                        Review my details
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="border-t border-sand-200 bg-sand-50 px-5 py-4">
                {/* Quick-reply chips */}
                {step?.chips?.length > 0 && (
                  <div className="mb-3">
                    <p className="mb-2 text-2xs font-semibold uppercase tracking-label text-ink-muted">
                      {step.type === 'multi' ? 'Pick any that apply' : 'Tap one, or type your own'}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {step.chips.map((chip) => {
                        const active = selected.includes(chip);
                        return (
                          <button
                            key={chip}
                            type="button"
                            disabled={busy}
                            onClick={() => toggleChip(chip)}
                            className={cn(
                              'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-50',
                              active
                                ? 'border-brand-600 bg-brand-600 text-white'
                                : 'border-sand-300 bg-white text-ink-soft hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700'
                            )}
                          >
                            {active && <Check className="mr-1 inline h-3 w-3" aria-hidden />}
                            {chip}
                          </button>
                        );
                      })}
                    </div>

                    {step.type === 'multi' && selected.length > 0 && (
                      <Button
                        size="xs"
                        className="mt-2.5"
                        icon={ArrowRight}
                        onClick={submitSelected}
                        disabled={busy}
                      >
                        Continue with {selected.length} selected
                      </Button>
                    )}
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    send(input);
                  }}
                  className="flex items-end gap-2 rounded-xl border border-sand-300 bg-white p-1.5 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/25"
                >
                  <textarea
                    ref={inputRef}
                    rows={1}
                    value={voice.listening ? voice.interim || input : input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        send(input);
                      }
                    }}
                    placeholder={voice.listening ? 'Listening…' : 'Type your answer…'}
                    aria-label="Your answer"
                    disabled={busy}
                    className="max-h-24 min-h-[2.25rem] flex-1 resize-none bg-transparent px-2 py-2 text-sm outline-none placeholder:text-ink-muted/70"
                  />

                  {voice.supported && (
                    <button
                      type="button"
                      onClick={voice.toggle}
                      disabled={busy}
                      aria-label={voice.listening ? 'Stop listening' : 'Answer by voice'}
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
                    disabled={!input.trim() || busy}
                    aria-label="Send answer"
                  >
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Button>
                </form>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-2xs text-ink-muted">
                    {voice.error ? (
                      <span className="text-danger-600">{voice.error}</span>
                    ) : (
                      'Answer in your own words — one sentence can cover several questions.'
                    )}
                  </p>
                  {!step?.required && (
                    <button
                      type="button"
                      onClick={() => send('skip')}
                      disabled={busy}
                      className="text-2xs font-medium text-ink-muted underline-offset-2 hover:text-brand-600 hover:underline"
                    >
                      Skip this question
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* What we captured, so the conversation is never a black box */}
        {mode === 'chat' && capturedCount > 0 && !completed && (
          <div className="mt-5 rounded-xl border border-sand-200 bg-white p-4">
            <p className="eyebrow mb-2.5">Captured so far</p>
            <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
              {Object.entries(draft)
                .filter(([, value]) =>
                  Array.isArray(value) ? value.length > 0 : value !== null && value !== ''
                )
                .map(([key, value]) => (
                  <div key={key} className="flex items-baseline justify-between gap-3">
                    <dt className="text-xs capitalize text-ink-muted">
                      {key.replace(/([A-Z])/g, ' $1').toLowerCase()}
                    </dt>
                    <dd className="min-w-0 truncate text-right text-xs font-medium text-ink">
                      {Array.isArray(value)
                        ? value.join(', ')
                        : typeof value === 'object'
                          ? Object.values(value).filter(Boolean).join(', ')
                          : String(value)}
                    </dd>
                  </div>
                ))}
            </dl>
          </div>
        )}
      </Container>
    </div>
  );
}
