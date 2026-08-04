import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  BadgeCheck,
  Boxes,
  Clock,
  Factory,
  Mic,
  Ruler,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { endpoints } from '../lib/api';
import { number } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useMeta } from '../context/MetaContext';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Container, Monogram, SectionHeader, SmartImage } from '../components/ui/Misc';
import { ProductCard, ProductCardSkeleton } from '../components/product/ProductCard';
import { SearchBar } from '../components/product/SearchBar';

export default function Landing() {
  const { isAuthenticated, isBuyer, user } = useAuth();
  const { categories, ai, totalProducts } = useMeta();

  const featured = useQuery({
    queryKey: ['products', 'featured'],
    queryFn: () => endpoints.products.featured(8),
  });

  const trending = useQuery({
    queryKey: ['products', 'trending'],
    queryFn: () => endpoints.products.trending(4),
  });

  const suppliers = useQuery({
    queryKey: ['suppliers', 'landing'],
    queryFn: () => endpoints.meta.suppliers({ limit: 8 }),
  });

  /* Personalised picks replace the generic featured rail once we know the buyer. */
  const recommended = useQuery({
    queryKey: ['ai', 'recommendations'],
    queryFn: () => endpoints.ai.recommendations(4),
    enabled: isAuthenticated && isBuyer,
  });

  return (
    <>
      {/* ---------------------------------------------------------------- Hero */}
      <section className="relative overflow-hidden border-b border-sand-200 bg-white">
        <div className="absolute inset-0 bg-weave opacity-70" aria-hidden />
        <div
          className="absolute -right-40 -top-40 h-[32rem] w-[32rem] rounded-full bg-brand-100/50 blur-3xl"
          aria-hidden
        />
        <div
          className="absolute -bottom-52 -left-32 h-[26rem] w-[26rem] rounded-full bg-accent-100/50 blur-3xl"
          aria-hidden
        />

        <Container className="relative py-14 lg:py-20">
          <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_1fr]">
            <div className="animate-fade-up">
              <Badge tone="brand" className="mb-5">
                <Sparkles className="h-3 w-3" aria-hidden />
                {ai?.llm ? 'AI sourcing assistant · live' : 'AI sourcing assistant built in'}
              </Badge>

              <h1 className="font-display text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.5rem]">
                Source fabric the way
                <br />
                <span className="text-brand-600">a mill would sell it.</span>
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-soft sm:text-lg">
                {number(totalProducts || 70)}+ fabrics from verified Indian mills and export houses,
                with real GSM, MOQ, stock and lead times on every listing. Search it, or just describe
                what you need.
              </p>

              <div className="mt-8 max-w-xl">
                <SearchBar
                  size="lg"
                  placeholder="e.g. GOTS cotton poplin, 120 GSM, under ₹250"
                  showAiHint
                />
                <p className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
                  <span className="inline-flex items-center gap-1">
                    <Mic className="h-3 w-3" aria-hidden /> Voice search
                  </span>
                  <span aria-hidden>·</span>
                  <span>Understands weight, budget, certification and lead time</span>
                </p>
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Button size="lg" to="/marketplace" iconRight={ArrowRight}>
                  Browse the marketplace
                </Button>
                {!isAuthenticated && (
                  <Button size="lg" variant="secondary" to="/register?role=supplier" icon={Factory}>
                    Sell as a supplier
                  </Button>
                )}
              </div>

              <dl className="mt-10 grid max-w-lg grid-cols-3 gap-6 border-t border-sand-200 pt-6">
                {[
                  { label: 'Verified suppliers', value: suppliers.data?.data?.length ?? 8 },
                  { label: 'Fabrics listed', value: totalProducts || 72 },
                  { label: 'Categories', value: categories.length || 10 },
                ].map((stat) => (
                  <div key={stat.label}>
                    <dd className="font-display text-2xl font-semibold tabular-nums">
                      {number(stat.value)}
                    </dd>
                    <dt className="mt-0.5 text-xs text-ink-muted">{stat.label}</dt>
                  </div>
                ))}
              </dl>
            </div>

            {/* Collage of category imagery */}
            <div className="relative hidden lg:block">
              <div className="grid grid-cols-2 gap-3.5">
                {categories.slice(0, 4).map((category, index) => (
                  <Link
                    key={category.slug}
                    to={`/marketplace?category=${category.slug}`}
                    className={`group relative overflow-hidden rounded-2xl border border-sand-200 shadow-card transition-all hover:shadow-lift ${
                      index % 3 === 0 ? 'row-span-2' : ''
                    }`}
                  >
                    <SmartImage
                      src={category.image}
                      alt={category.name}
                      ratio={index % 3 === 0 ? 'aspect-[3/4]' : 'aspect-[4/3]'}
                      className="transition-transform duration-700 group-hover:scale-105"
                    />
                    <div
                      className="absolute inset-0 bg-gradient-to-t from-ink/75 via-ink/10 to-transparent"
                      aria-hidden
                    />
                    <div className="absolute inset-x-0 bottom-0 p-4">
                      <p className="font-display text-base font-semibold text-white">{category.name}</p>
                      <p className="text-xs text-white/75">
                        {number(category.productCount)} fabrics
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* ------------------------------------------------------- Trust signals */}
      <section className="border-b border-sand-200 bg-sand-100/60">
        <Container className="grid gap-6 py-8 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: Ruler,
              title: 'Specs you can quote',
              body: 'Composition, GSM, width, weave and finish on every listing.',
            },
            {
              icon: ShieldCheck,
              title: 'Certifications surfaced',
              body: 'Filter by GOTS, OEKO-TEX, GRS and BCI before you enquire.',
            },
            {
              icon: Boxes,
              title: 'MOQ and bulk tiers',
              body: 'See volume pricing upfront instead of negotiating for it.',
            },
            {
              icon: Clock,
              title: 'Honest lead times',
              body: 'Live stock levels and dispatch windows from the supplier.',
            },
          ].map((item) => (
            <div key={item.title} className="flex gap-3.5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-brand-600 shadow-sm">
                <item.icon className="h-[1.15rem] w-[1.15rem]" aria-hidden />
              </span>
              <div>
                <p className="text-sm font-semibold">{item.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">{item.body}</p>
              </div>
            </div>
          ))}
        </Container>
      </section>

      {/* ----------------------------------------------------------- Categories */}
      <Container className="py-14 lg:py-20">
        <SectionHeader
          eyebrow="Shop by material"
          title="Every major fabric family"
          description="From 90 GSM cambric to 490 GSM raw selvedge — organised the way a sourcing team thinks about it."
          action={
            <Button variant="ghost" size="sm" to="/marketplace" iconRight={ArrowRight}>
              All fabrics
            </Button>
          }
        />

        <div className="mt-8 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
          {categories.map((category) => (
            <Link
              key={category.slug}
              to={`/marketplace?category=${category.slug}`}
              className="group relative overflow-hidden rounded-xl border border-sand-200 bg-white shadow-card transition-all hover:-translate-y-0.5 hover:shadow-lift"
            >
              <SmartImage
                src={category.image}
                alt=""
                ratio="aspect-[5/4]"
                className="transition-transform duration-500 group-hover:scale-105"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/20 to-transparent"
                aria-hidden
              />
              <div className="absolute inset-x-0 bottom-0 p-3">
                <p className="font-display text-sm font-semibold text-white">{category.name}</p>
                <p className="text-2xs text-white/70">{number(category.productCount)} fabrics</p>
              </div>
            </Link>
          ))}
        </div>
      </Container>

      {/* ------------------------------------------------ Personalised picks */}
      {recommended.data?.data?.products?.length > 0 && (
        <section className="border-y border-sand-200 bg-white">
          <Container className="py-14 lg:py-16">
            <SectionHeader
              eyebrow="Picked for you"
              title={`Welcome back, ${user.name.split(' ')[0]}`}
              description={recommended.data.data.reason}
              action={
                <Button variant="ghost" size="sm" to="/dashboard" iconRight={ArrowRight}>
                  My dashboard
                </Button>
              }
            />
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {recommended.data.data.products.slice(0, 4).map((product) => (
                <ProductCard key={product.id ?? product._id} product={product} />
              ))}
            </div>
          </Container>
        </section>
      )}

      {/* ------------------------------------------------------------ Featured */}
      <Container className="py-14 lg:py-20">
        <SectionHeader
          eyebrow="Featured this month"
          title="Fabrics buyers keep coming back to"
          description="Selected for consistent quality, dependable stock depth and repeatable shade matching."
          action={
            <Button variant="ghost" size="sm" to="/marketplace?featured=true" iconRight={ArrowRight}>
              See all featured
            </Button>
          }
        />

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {featured.isLoading
            ? Array.from({ length: 8 }).map((_, i) => <ProductCardSkeleton key={i} />)
            : (featured.data?.data ?? []).map((product) => (
                <ProductCard key={product.id ?? product._id} product={product} />
              ))}
        </div>
      </Container>

      {/* --------------------------------------------------- Assistant feature */}
      <section className="border-y border-sand-200 bg-brand-700 text-white">
        <Container className="py-14 lg:py-20">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div>
              <Badge tone="dark" className="mb-5 bg-white/15 text-white">
                <Sparkles className="h-3 w-3" aria-hidden />
                Sourcing assistant
              </Badge>
              <h2 className="font-display text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
                Describe the fabric. We’ll find who has it.
              </h2>
              <p className="mt-4 max-w-xl leading-relaxed text-brand-100">
                Ask in plain language — or out loud. The assistant reads constraints like weight,
                budget, certification and lead time, then answers only from live supplier inventory.
                It never invents a price, a stock level or a mill.
              </p>

              <ul className="mt-7 grid gap-3 sm:grid-cols-2">
                {[
                  'Natural language search',
                  'Voice in and voice out',
                  'Side-by-side comparison',
                  'Grounded product Q&A',
                  'Similar-fabric suggestions',
                  'Personalised recommendations',
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2 text-sm text-brand-50">
                    <BadgeCheck className="h-4 w-4 shrink-0 text-accent-300" aria-hidden />
                    {item}
                  </li>
                ))}
              </ul>

              <p className="mt-7 text-xs text-brand-200">
                Traditional browsing, filtering and search stay fully functional — the assistant is an
                addition, never a dependency.
              </p>
            </div>

            {/* Illustrative transcript */}
            <div className="rounded-2xl border border-white/15 bg-white/[0.07] p-5 backdrop-blur-sm">
              <div className="space-y-3.5">
                <div className="ml-auto max-w-[88%] rounded-2xl rounded-br-md bg-white px-4 py-2.5 text-sm text-ink">
                  I need a breathable GOTS cotton for kids’ t-shirts, about 2,000 metres, under ₹250 a
                  metre.
                </div>
                <div className="max-w-[92%] rounded-2xl rounded-bl-md bg-brand-800/70 px-4 py-3 text-sm leading-relaxed text-brand-50">
                  <span className="font-semibold text-white">Organic Cotton Poplin 120 GSM</span> from
                  Meridian Mills is the closest fit at ₹212/m, GOTS and OEKO-TEX certified, with 8,400 m
                  in stock and an 8-day lead time. At 2,000 m you drop to ₹196/m on their bulk tier.
                </div>
                <div className="flex flex-wrap gap-2">
                  {['Show similar', 'Compare with jersey', 'Only in stock'].map((chip) => (
                    <span
                      key={chip}
                      className="rounded-full border border-white/25 px-3 py-1 text-xs text-brand-100"
                    >
                      {chip}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-5 flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-2.5">
                <Search className="h-4 w-4 text-brand-200" aria-hidden />
                <span className="flex-1 text-sm text-brand-200">Ask about any fabric…</span>
                <span className="grid h-7 w-7 place-items-center rounded-lg bg-accent-500">
                  <Mic className="h-3.5 w-3.5 text-white" aria-hidden />
                </span>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* ---------------------------------------------- Trending + suppliers */}
      <Container className="py-14 lg:py-20">
        <div className="grid gap-12 lg:grid-cols-[1.35fr_1fr]">
          <div>
            <SectionHeader
              eyebrow="Moving fastest"
              title="Trending with buyers"
              action={
                <Button variant="ghost" size="sm" to="/marketplace?sort=popular" iconRight={TrendingUp}>
                  Most ordered
                </Button>
              }
            />
            <div className="mt-7 grid gap-4 sm:grid-cols-2">
              {trending.isLoading
                ? Array.from({ length: 4 }).map((_, i) => <ProductCardSkeleton key={i} />)
                : (trending.data?.data ?? []).map((product) => (
                    <ProductCard key={product.id ?? product._id} product={product} />
                  ))}
            </div>
          </div>

          <div>
            <SectionHeader
              eyebrow="The supply side"
              title="Mills and export houses"
              action={
                <Button variant="ghost" size="sm" to="/suppliers" iconRight={ArrowRight}>
                  All
                </Button>
              }
            />

            <ul className="mt-7 space-y-2.5">
              {(suppliers.data?.data ?? []).slice(0, 6).map((supplier) => (
                <li key={supplier.id}>
                  <Link
                    to={`/suppliers/${supplier.slug}`}
                    className="flex items-center gap-3.5 rounded-xl border border-sand-200 bg-white p-3.5 transition-all hover:-translate-y-0.5 hover:shadow-card"
                  >
                    <Monogram name={supplier.businessName} src={supplier.logoUrl} size="md" />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 truncate text-sm font-semibold">
                        <span className="truncate">{supplier.businessName}</span>
                        {supplier.verified && (
                          <BadgeCheck
                            className="h-3.5 w-3.5 shrink-0 text-brand-500"
                            aria-label="Verified"
                          />
                        )}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-ink-muted">
                        {[supplier.address?.city, supplier.businessType].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    <span className="shrink-0 text-right">
                      <span className="block text-sm font-semibold tabular-nums">
                        {number(supplier.productCount)}
                      </span>
                      <span className="block text-2xs text-ink-muted">fabrics</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Container>

      {/* ---------------------------------------------------------------- CTA */}
      <section className="border-t border-sand-200 bg-white">
        <Container className="py-14 lg:py-20">
          <div className="overflow-hidden rounded-2xl border border-sand-200 bg-sand-100 bg-weave">
            <div className="grid items-center gap-8 p-8 lg:grid-cols-[1.4fr_1fr] lg:p-12">
              <div>
                <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
                  Two sides, one marketplace.
                </h2>
                <p className="mt-3 max-w-xl leading-relaxed text-ink-soft">
                  Buyers get specs, stock and volume pricing without a chain of emails. Suppliers get
                  a storefront, live inventory control and an order pipeline they can actually work.
                </p>
              </div>
              <div className="grid gap-2.5">
                <Button size="lg" to="/register?role=buyer" iconRight={ArrowRight} className="w-full">
                  Start sourcing
                </Button>
                <Button
                  size="lg"
                  variant="secondary"
                  to="/register?role=supplier"
                  icon={Factory}
                  className="w-full"
                >
                  List your fabrics
                </Button>
              </div>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}
