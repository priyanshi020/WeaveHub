import { NavLink } from 'react-router-dom';
import { cn } from '../../lib/cn';
import { Container } from '../ui/Misc';

/**
 * Shared shell for the buyer dashboard and supplier console: a page heading, an
 * optional action slot, and a horizontal section nav that scrolls on mobile.
 */
export function DashboardShell({ eyebrow, title, description, action, nav = [], children }) {
  return (
    <Container className="py-8 lg:py-10">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          {eyebrow && <p className="eyebrow mb-1.5">{eyebrow}</p>}
          <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
          {description && (
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-muted">{description}</p>
          )}
        </div>
        {action && <div className="flex flex-wrap gap-2.5">{action}</div>}
      </header>

      {nav.length > 0 && (
        <nav className="mb-7 flex gap-1 overflow-x-auto border-b border-sand-200 scroll-slim">
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex shrink-0 items-center gap-2 border-b-2 px-3.5 pb-2.5 pt-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'border-brand-600 text-brand-700'
                    : 'border-transparent text-ink-muted hover:border-sand-300 hover:text-ink'
                )
              }
            >
              {item.icon && <item.icon className="h-4 w-4 shrink-0" aria-hidden />}
              <span className="whitespace-nowrap">{item.label}</span>
              {item.count !== undefined && item.count > 0 && (
                <span className="rounded-full bg-sand-200 px-1.5 py-0.5 text-2xs font-semibold text-ink-soft">
                  {item.count}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
      )}

      {children}
    </Container>
  );
}

export default DashboardShell;
