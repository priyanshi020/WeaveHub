import { Link } from 'react-router-dom';
import { ArrowLeft, BadgeCheck } from 'lucide-react';
import { Logo } from './Logo';

/**
 * Split layout for sign-in and registration: form on the left, a panel of
 * marketplace context on the right that collapses away on small screens.
 */
export function AuthLayout({ title, subtitle, children, footer, aside }) {
  return (
    <div className="flex min-h-screen">
      {/* Form side */}
      <div className="flex w-full flex-col px-5 py-8 sm:px-8 lg:w-[52%] lg:px-14 xl:px-20">
        <div className="flex items-center justify-between gap-4">
          <Link to="/" aria-label="WeaveHub home">
            <Logo />
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm text-ink-muted transition-colors hover:text-brand-600"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
            Back to marketplace
          </Link>
        </div>

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          <div className="mb-7">
            <h1 className="font-display text-3xl font-semibold tracking-tight">{title}</h1>
            {subtitle && <p className="mt-2.5 text-sm leading-relaxed text-ink-muted">{subtitle}</p>}
          </div>

          {children}

          {footer && <div className="mt-7">{footer}</div>}
        </div>
      </div>

      {/* Context side */}
      <aside className="relative hidden overflow-hidden bg-brand-700 lg:block lg:w-[48%]">
        <div className="absolute inset-0 bg-weave opacity-20" aria-hidden />
        <div
          className="absolute -right-24 top-1/4 h-96 w-96 rounded-full bg-accent-500/20 blur-3xl"
          aria-hidden
        />
        <div
          className="absolute -left-20 bottom-0 h-80 w-80 rounded-full bg-brand-400/20 blur-3xl"
          aria-hidden
        />

        <div className="relative flex h-full flex-col justify-center px-14 py-16 text-white xl:px-20">
          {aside ?? <DefaultAside />}
        </div>
      </aside>
    </div>
  );
}

function DefaultAside() {
  return (
    <>
      <blockquote className="max-w-lg">
        <p className="font-display text-2xl font-semibold leading-snug xl:text-3xl">
          “Sourcing used to mean forty emails and three sample couriers before we knew a price.”
        </p>
        <footer className="mt-5 text-sm text-brand-200">
          The problem WeaveHub was built to remove.
        </footer>
      </blockquote>

      <ul className="mt-12 space-y-4">
        {[
          'Real specifications — composition, GSM, width, weave, finish',
          'Live stock levels and honest lead times',
          'Volume pricing visible before you enquire',
          'An AI assistant that only quotes real inventory',
        ].map((item) => (
          <li key={item} className="flex items-start gap-3 text-sm text-brand-50">
            <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent-300" aria-hidden />
            {item}
          </li>
        ))}
      </ul>
    </>
  );
}

export default AuthLayout;
