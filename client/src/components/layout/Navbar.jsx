import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Search,
  ShoppingBag,
  Store,
  User,
  X,
} from 'lucide-react';
import { cn } from '../../lib/cn';
import { number } from '../../lib/format';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useMeta } from '../../context/MetaContext';
import { Button } from '../ui/Button';
import { Container, Monogram } from '../ui/Misc';
import { SearchBar } from '../product/SearchBar';
import { Logo } from './Logo';

const BUYER_LINKS = [
  { to: '/marketplace', label: 'Marketplace' },
  { to: '/suppliers', label: 'Suppliers' },
];

export function Navbar() {
  const { user, isAuthenticated, isSupplier, logout } = useAuth();
  const { cart } = useCart();
  const { categories } = useMeta();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const accountRef = useRef(null);

  /* Route changes must close every transient surface. */
  useEffect(() => {
    setMobileOpen(false);
    setAccountOpen(false);
    setSearchOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!accountOpen) return undefined;
    const onPointerDown = (event) => {
      if (!accountRef.current?.contains(event.target)) setAccountOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [accountOpen]);

  // The mobile drawer takes over the viewport, so background scroll must stop.
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const navLinkClass = ({ isActive }) =>
    cn(
      'relative py-1.5 text-sm font-medium transition-colors',
      isActive ? 'text-brand-700' : 'text-ink-soft hover:text-ink',
      isActive &&
        'after:absolute after:-bottom-0.5 after:left-0 after:h-0.5 after:w-full after:rounded-full after:bg-brand-600'
    );

  return (
    <>
      <header
        className={cn(
          'sticky top-0 z-40 border-b bg-sand-50/85 backdrop-blur-md transition-shadow',
          scrolled ? 'border-sand-200 shadow-sm' : 'border-transparent'
        )}
      >
        <Container>
          <div className="flex h-16 items-center gap-3 lg:h-[4.5rem] lg:gap-6">
            <Link to="/" className="shrink-0" aria-label="WeaveHub home">
              <Logo />
            </Link>

            {/* Desktop navigation */}
            <nav className="hidden items-center gap-6 lg:flex" aria-label="Main">
              {!isSupplier &&
                BUYER_LINKS.map((link) => (
                  <NavLink key={link.to} to={link.to} className={navLinkClass}>
                    {link.label}
                  </NavLink>
                ))}
              {isSupplier && (
                <>
                  <NavLink to="/supplier" end className={navLinkClass}>
                    Dashboard
                  </NavLink>
                  <NavLink to="/supplier/products" className={navLinkClass}>
                    Inventory
                  </NavLink>
                  <NavLink to="/supplier/orders" className={navLinkClass}>
                    Orders
                  </NavLink>
                  <NavLink to="/marketplace" className={navLinkClass}>
                    Marketplace
                  </NavLink>
                </>
              )}
            </nav>

            {/* Search takes the remaining width on desktop for buyers. */}
            {!isSupplier && (
              <div className="ml-auto hidden max-w-md flex-1 lg:block">
                <SearchBar />
              </div>
            )}

            <div className={cn('flex items-center gap-1', isSupplier && 'ml-auto')}>
              {!isSupplier && (
                <button
                  type="button"
                  onClick={() => setSearchOpen((v) => !v)}
                  aria-label="Search"
                  aria-expanded={searchOpen}
                  className="grid h-10 w-10 place-items-center rounded-xl text-ink-soft transition-colors hover:bg-sand-200/70 lg:hidden"
                >
                  <Search className="h-[1.15rem] w-[1.15rem]" aria-hidden />
                </button>
              )}

              {!isSupplier && (
                <Link
                  to="/cart"
                  aria-label={`Cart, ${cart.itemCount} items`}
                  className="relative grid h-10 w-10 place-items-center rounded-xl text-ink-soft transition-colors hover:bg-sand-200/70"
                >
                  <ShoppingBag className="h-[1.15rem] w-[1.15rem]" aria-hidden />
                  {cart.lineCount > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 grid h-[1.1rem] min-w-[1.1rem] place-items-center rounded-full bg-accent-500 px-1 text-2xs font-bold text-white ring-2 ring-sand-50">
                      {cart.lineCount > 9 ? '9+' : cart.lineCount}
                    </span>
                  )}
                </Link>
              )}

              {isAuthenticated ? (
                <div ref={accountRef} className="relative ml-1">
                  <button
                    type="button"
                    onClick={() => setAccountOpen((v) => !v)}
                    aria-expanded={accountOpen}
                    aria-haspopup="menu"
                    className="flex items-center gap-2 rounded-xl p-1 pr-2 transition-colors hover:bg-sand-200/70"
                  >
                    <Monogram name={user.name} size="sm" rounded="rounded-lg" />
                    <span className="hidden max-w-[7rem] truncate text-sm font-medium sm:block">
                      {user.name.split(' ')[0]}
                    </span>
                    <ChevronDown
                      className={cn(
                        'hidden h-3.5 w-3.5 text-ink-muted transition-transform sm:block',
                        accountOpen && 'rotate-180'
                      )}
                      aria-hidden
                    />
                  </button>

                  {accountOpen && (
                    <div
                      role="menu"
                      className="absolute right-0 top-full z-50 mt-2 w-60 animate-scale-in overflow-hidden rounded-xl border border-sand-200 bg-white shadow-lift"
                    >
                      <div className="border-b border-sand-200 bg-sand-50 px-4 py-3">
                        <p className="truncate text-sm font-semibold">{user.name}</p>
                        <p className="truncate text-xs text-ink-muted">{user.email}</p>
                        <p className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-brand-100 px-2 py-0.5 text-2xs font-semibold uppercase tracking-label text-brand-700">
                          {isSupplier ? <Store className="h-2.5 w-2.5" /> : <Package className="h-2.5 w-2.5" />}
                          {user.role}
                        </p>
                      </div>

                      <div className="py-1">
                        {isSupplier ? (
                          <>
                            <MenuLink to="/supplier" icon={LayoutDashboard}>
                              Dashboard
                            </MenuLink>
                            <MenuLink to="/supplier/products" icon={Package}>
                              My inventory
                            </MenuLink>
                            <MenuLink to="/supplier/orders" icon={ShoppingBag}>
                              Incoming orders
                            </MenuLink>
                            <MenuLink to="/supplier/profile" icon={Store}>
                              Business profile
                            </MenuLink>
                          </>
                        ) : (
                          <>
                            <MenuLink to="/dashboard" icon={LayoutDashboard}>
                              My dashboard
                            </MenuLink>
                            <MenuLink to="/dashboard/orders" icon={Package}>
                              My orders
                            </MenuLink>
                            <MenuLink to="/dashboard/profile" icon={User}>
                              Profile & preferences
                            </MenuLink>
                          </>
                        )}
                      </div>

                      <div className="border-t border-sand-200 py-1">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={handleLogout}
                          className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm text-danger-600 transition-colors hover:bg-danger-50"
                        >
                          <LogOut className="h-4 w-4 shrink-0" aria-hidden />
                          Sign out
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="ml-1 hidden items-center gap-2 sm:flex">
                  <Button variant="ghost" size="sm" to="/login">
                    Sign in
                  </Button>
                  <Button size="sm" to="/register">
                    Get started
                  </Button>
                </div>
              )}

              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open menu"
                className="grid h-10 w-10 place-items-center rounded-xl text-ink-soft transition-colors hover:bg-sand-200/70 lg:hidden"
              >
                <Menu className="h-[1.15rem] w-[1.15rem]" aria-hidden />
              </button>
            </div>
          </div>

          {/* Collapsible search for small screens */}
          {searchOpen && !isSupplier && (
            <div className="animate-fade-up pb-3 lg:hidden">
              <SearchBar autoFocus />
            </div>
          )}
        </Container>
      </header>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <div
            className="absolute inset-0 animate-fade-in bg-ink/40 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
            aria-hidden
          />
          <div className="absolute inset-y-0 right-0 flex w-[19rem] max-w-[85vw] animate-scale-in flex-col bg-white shadow-lift">
            <div className="flex items-center justify-between border-b border-sand-200 px-4 py-4">
              <Logo />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close menu"
                className="grid h-9 w-9 place-items-center rounded-xl text-ink-soft hover:bg-sand-100"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-4 scroll-slim">
              {!isAuthenticated && (
                <div className="mb-5 grid gap-2">
                  <Button to="/register" className="w-full">
                    Create an account
                  </Button>
                  <Button variant="secondary" to="/login" className="w-full">
                    Sign in
                  </Button>
                </div>
              )}

              <nav className="grid gap-0.5" aria-label="Mobile">
                {isSupplier ? (
                  <>
                    <DrawerLink to="/supplier" icon={LayoutDashboard}>
                      Dashboard
                    </DrawerLink>
                    <DrawerLink to="/supplier/products" icon={Package}>
                      Inventory
                    </DrawerLink>
                    <DrawerLink to="/supplier/orders" icon={ShoppingBag}>
                      Orders
                    </DrawerLink>
                    <DrawerLink to="/supplier/profile" icon={Store}>
                      Business profile
                    </DrawerLink>
                    <DrawerLink to="/marketplace" icon={Search}>
                      Browse marketplace
                    </DrawerLink>
                  </>
                ) : (
                  <>
                    <DrawerLink to="/marketplace" icon={Search}>
                      Marketplace
                    </DrawerLink>
                    <DrawerLink to="/suppliers" icon={Store}>
                      Suppliers
                    </DrawerLink>
                    <DrawerLink to="/cart" icon={ShoppingBag}>
                      Cart {cart.lineCount > 0 && `(${cart.lineCount})`}
                    </DrawerLink>
                    {isAuthenticated && (
                      <>
                        <DrawerLink to="/dashboard" icon={LayoutDashboard}>
                          My dashboard
                        </DrawerLink>
                        <DrawerLink to="/dashboard/orders" icon={Package}>
                          My orders
                        </DrawerLink>
                        <DrawerLink to="/dashboard/profile" icon={User}>
                          Profile
                        </DrawerLink>
                      </>
                    )}
                  </>
                )}
              </nav>

              {!isSupplier && categories.length > 0 && (
                <div className="mt-6">
                  <p className="eyebrow mb-2 px-1">Categories</p>
                  <div className="grid gap-0.5">
                    {categories.slice(0, 10).map((category) => (
                      <Link
                        key={category.slug}
                        to={`/marketplace?category=${category.slug}`}
                        className="flex items-center justify-between rounded-lg px-3 py-2 text-sm text-ink-soft transition-colors hover:bg-sand-100 hover:text-ink"
                      >
                        {category.name}
                        <span className="text-2xs text-ink-muted">{number(category.productCount)}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {isAuthenticated && (
              <div className="border-t border-sand-200 p-4">
                <div className="mb-3 flex items-center gap-2.5">
                  <Monogram name={user.name} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{user.name}</p>
                    <p className="truncate text-xs text-ink-muted">{user.email}</p>
                  </div>
                </div>
                <Button variant="secondary" size="sm" icon={LogOut} onClick={handleLogout} className="w-full">
                  Sign out
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function MenuLink({ to, icon: Icon, children }) {
  return (
    <Link
      to={to}
      role="menuitem"
      className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-ink-soft transition-colors hover:bg-sand-100 hover:text-ink"
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden />
      {children}
    </Link>
  );
}

function DrawerLink({ to, icon: Icon, children }) {
  return (
    <NavLink
      to={to}
      end={to === '/supplier'}
      className={({ isActive }) =>
        cn(
          'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
          isActive ? 'bg-brand-50 text-brand-700' : 'text-ink-soft hover:bg-sand-100 hover:text-ink'
        )
      }
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden />
      {children}
    </NavLink>
  );
}

export default Navbar;
