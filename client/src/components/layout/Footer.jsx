import { Link } from 'react-router-dom';
import { Mail, MapPin, Phone } from 'lucide-react';
import { useMeta } from '../../context/MetaContext';
import { Container } from '../ui/Misc';
import { Logo } from './Logo';

export function Footer() {
  const { categories, ai } = useMeta();
  const year = new Date().getFullYear();

  return (
    <footer className="mt-20 border-t border-sand-200 bg-white">
      <Container className="py-12 lg:py-16">
        <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-ink-muted">
              A sourcing marketplace connecting apparel brands and manufacturers with verified mills
              and fabric suppliers across India.
            </p>
            <ul className="mt-5 space-y-2 text-sm text-ink-muted">
              <li className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
                Coimbatore · Surat · Ludhiana
              </li>
              <li className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden />
                sourcing@weavehub.example
              </li>
              <li className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden />
                +91 80 4718 2200
              </li>
            </ul>
          </div>

          <FooterColumn title="Marketplace">
            <FooterLink to="/marketplace">Browse all fabrics</FooterLink>
            <FooterLink to="/marketplace?featured=true">Featured</FooterLink>
            <FooterLink to="/marketplace?sort=popular">Most ordered</FooterLink>
            <FooterLink to="/marketplace?inStock=true">Ready stock</FooterLink>
            <FooterLink to="/suppliers">Verified suppliers</FooterLink>
          </FooterColumn>

          <FooterColumn title="Categories">
            {categories.slice(0, 6).map((category) => (
              <FooterLink key={category.slug} to={`/marketplace?category=${category.slug}`}>
                {category.name}
              </FooterLink>
            ))}
          </FooterColumn>

          <FooterColumn title="Account">
            <FooterLink to="/register?role=buyer">Sign up as a buyer</FooterLink>
            <FooterLink to="/register?role=supplier">Sell on WeaveHub</FooterLink>
            <FooterLink to="/login">Sign in</FooterLink>
            <FooterLink to="/dashboard/orders">Track an order</FooterLink>
          </FooterColumn>
        </div>

        <div className="mt-12 flex flex-col-reverse items-start justify-between gap-4 border-t border-sand-200 pt-6 sm:flex-row sm:items-center">
          <p className="text-xs text-ink-muted">
            © {year} WeaveHub. A prototype build — payments, escrow and logistics are out of scope.
          </p>
          <p className="text-xs text-ink-muted">
            Sourcing assistant:{' '}
            <span className="font-medium text-ink-soft">
              {ai?.llm ? `${ai.provider} LLM` : 'on-device engine'}
            </span>
          </p>
        </div>
      </Container>
    </footer>
  );
}

function FooterColumn({ title, children }) {
  return (
    <div>
      <p className="eyebrow mb-3.5">{title}</p>
      <ul className="space-y-2.5">{children}</ul>
    </div>
  );
}

function FooterLink({ to, children }) {
  return (
    <li>
      <Link to={to} className="text-sm text-ink-muted transition-colors hover:text-brand-600">
        {children}
      </Link>
    </li>
  );
}

export default Footer;
