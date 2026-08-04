import { Home, Search } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Container } from '../components/ui/Misc';

export default function NotFound() {
  return (
    <Container className="flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
      <p className="font-display text-6xl font-semibold text-brand-200">404</p>
      <h1 className="mt-4 font-display text-2xl font-semibold sm:text-3xl">
        This page isn’t on the loom
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-muted">
        The link may be out of date, or the fabric it pointed to has been delisted by its supplier.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Button to="/" icon={Home}>
          Back to home
        </Button>
        <Button variant="secondary" to="/marketplace" icon={Search}>
          Browse the marketplace
        </Button>
      </div>
    </Container>
  );
}
