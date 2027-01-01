'use client';

import React, { useState, useEffect, useRef } from 'react';
import { m as motion, AnimatePresence } from 'motion/react';
import Ico from '@/components/ui/icons/Ico';
import {useAuth, useFilters } from '@/contexts';
import useAppNavigation from '@/hooks/navigation/useAppNavigation';
import { openGlobalSearch } from '@/components/ui/GlobalSearch';
import { getClient } from '@/libs/supabase/client';
import NotificationsDropdown from './NotificationsDropdown';
import LanguageCombobox from './LanguageCombobox';
import NavLink from './NavLink';
import InstallButton from '@/components/pwa/InstallButton';
import SectionLink from './SectionLink';
import { useLanguage } from '@/contexts/LanguageContext';
import useNotifications from '@/hooks/data/useNotifications';
import Icon from '@/components/ui/icons/Icon';
import useUnseenRelease from '@/hooks/releases/useUnseenRelease';

interface ProfileData {
  display_name: string;
  avatar_url: string;
  user_id_code: string;
  is_admin: boolean;
}

const NAV_ITEMS = [
  { id: 'restaurants', label: 'Restaurantes', href: '/restaurants' },
  { id: 'map', label: 'Mapa', href: '/map' },
  { id: 'lists', label: 'Listas', href: '/lists' },
  { id: 'novidades', label: 'Novidades', href: '/novidades' },
] as const;

const HomeIc = ({ className }: { className?: string }) => <Ico name="home" className={className} />;
const ForkIc = ({ className }: { className?: string }) => <Ico name="fork" className={className} />;
const PinIc = ({ className }: { className?: string }) => <Ico name="pin" className={className} />;
const SearchIc = ({ className }: { className?: string }) => <Ico name="search" className={className} />;
const DiceIc = ({ className }: { className?: string }) => <Ico name="dice" className={className} />;
const ListIc = ({ className }: { className?: string }) => <Ico name="list" className={className} />;
const UserIc = ({ className }: { className?: string }) => <Ico name="user" className={className} />;

function sectionOf(pathname: string | null): string {
  if (pathname?.startsWith('/novidades')) return 'novidades';
  if (pathname === '/roulette') return 'roulette';
  if (pathname === '/' || pathname === '/feed') return '';
  if (pathname?.includes('/lists')) return 'lists';
  return pathname === '/map' ? 'map' : 'restaurants';
}

const PATH_MATCHES: Record<string, (pathname: string | null) => boolean> = {
  home: (pathname) => pathname === '/',
  restaurants: (pathname) => Boolean(pathname?.includes('/restaurants')),
  map: (pathname) => pathname === '/map',
  lists: (pathname) => Boolean(pathname?.includes('/lists')),
  profile: (pathname) => Boolean(pathname?.includes('/users')),
  roulette: (pathname) => pathname === '/roulette',
  feed: (pathname) => pathname === '/feed',
};

const matchesNothing = () => false;

const enterWhenHydrated = (element: HTMLDivElement | null) => element?.setAttribute('data-entered', '');

const tabClass = (active: boolean) =>
  `bottom-tab-item relative flex flex-col items-center gap-0.5 px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl ${active ? 'active' : ''}`;

function UserMenuButton({ userProfile, open, onToggle, buttonRef }: {
  userProfile: ProfileData | null;
  open: boolean;
  onToggle: () => void;
  buttonRef: React.RefObject<HTMLButtonElement | null>;
}) {
  const { t } = useLanguage();
  const { unreadCount } = useNotifications({ polling: false });
  return (
    <button
      ref={buttonRef}
      onClick={onToggle}
      className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
        (unreadCount || 0) > 0 ? 'animate-notification-glow' : ''
      }`}
      aria-label={t("Menu do utilizador")}
      aria-expanded={open}
    >
      {userProfile?.avatar_url ? (
        <img src={userProfile.avatar_url} alt="" className="w-full h-full rounded-full object-cover" />
      ) : (
        <div className="w-full h-full rounded-full bg-[var(--primary)] flex items-center justify-center">
          <span className="text-black text-xs font-bold">
            {(userProfile?.display_name || 'U').charAt(0).toUpperCase()}
          </span>
        </div>
      )}
    </button>
  );
}

export default function Navbar() {
  const { t } = useLanguage();
  const { user, signOut, loading } = useAuth();
  const { release: unseenRelease } = useUnseenRelease();
  const { clearFilters: clearFiltersFromContext } = useFilters();
  const { navigate } = useAppNavigation();
  const supabase = getClient();
  // No mobile menu — navbar uses bottom tab bar on mobile

  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [userProfile, setUserProfile] = useState<ProfileData | null>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const userMenuButtonRef = useRef<HTMLButtonElement>(null);


  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Fetch user profile
  const userId = user?.id;
  useEffect(() => {
    const fetchProfile = async () => {
      if (userId && !loading) {
        try {
          const { data } = await supabase
            .from('profiles')
            .select('display_name, avatar_url, user_id_code, is_admin')
            .eq('user_id', userId)
            .single();
          setUserProfile(data);
        } catch {
          setUserProfile(null);
        }
      } else {
        setUserProfile(null);
      }
    };
    fetchProfile();
  }, [userId, loading, supabase]);

  const handleSignOut = async () => {
    setUserMenuOpen(false);
    clearFiltersFromContext();
    const { error } = await signOut();
    if (!error) navigate('/');
  };

  return (
    <>
      {/* Desktop: barra fixa ao topo (design da home) */}
      <header className="sticky top-0 z-[800] bg-[rgba(5,5,5,0.8)] backdrop-blur-[14px] border-b border-white/[0.08]">
        <div className="mx-auto flex items-center gap-1.5 max-[400px]:gap-0 md:gap-5 min-h-[60px] w-[min(1120px,calc(100%-32px))]">
          {/* Logo */}
          <NavLink href="/" className="flex-shrink-0 inline-flex items-center min-h-[44px]" aria-label={t("FoodLister, início")}>
            <img src="/brand/lockup-dark.svg" alt="FoodLister" className="block h-7 max-[374px]:h-6 w-auto max-w-none" />
          </NavLink>

          {/* Links */}
          <nav className="hidden md:flex gap-1 ml-3" aria-label={t("Principal")}>
            {NAV_ITEMS.map((item) => (
              <SectionLink
                key={item.id}
                href={item.href}
                announceCurrent
                isActive={(pathname) => sectionOf(pathname) === item.id}
                className={(active) => `min-h-[44px] px-3 inline-flex items-center rounded-[10px] text-sm transition-colors hover:bg-white/5 ${
                  active ? 'text-[var(--primary)]' : 'text-white/55 hover:text-[var(--foreground)]'
                }`}
              >
                {t(item.label)}
                {item.id === 'novidades' && unseenRelease && (
                  <span data-testid="badge-novo" className="ml-1.5 rounded-full bg-[var(--primary)] px-1.5 py-px text-[10px] font-medium leading-none text-black">
                    {t('Novo')}
                  </span>
                )}
              </SectionLink>
            ))}
          </nav>

          <span className="flex-1" />

          {/* Pesquisa — abre a pesquisa global */}
          <button
            onClick={() => openGlobalSearch()}
            aria-label={t("Pesquisar")}
            className="hidden md:inline-flex min-h-[44px] px-3 items-center gap-1.5 rounded-[10px] text-sm text-white/55 hover:text-[var(--foreground)] hover:bg-white/5 transition-colors"
          >
            <Ico name="search" />
            <span>{t("Pesquisar")}</span>
            <kbd className="font-sans text-[11px] border border-white/[0.08] rounded-md px-1.5 py-px">Ctrl K</kbd>
          </button>

          <div className="flex items-center gap-1.5 max-[400px]:gap-0">
            <SectionLink
              href="/novidades"
              announceCurrent
              isActive={(pathname) => sectionOf(pathname) === 'novidades'}
              className={(active) => `relative md:hidden inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] hover:bg-white/5 transition-colors ${
                active ? 'text-[var(--primary)]' : 'text-white/55 hover:text-[var(--foreground)]'
              }`}
              aria-label={t("Novidades")}
              title={t("Novidades")}
            >
              <Icon name="faiscas" className="h-5 w-5" />
              {unseenRelease && (
                <span data-testid="badge-novo-mobile" aria-hidden="true" className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[var(--primary)]" />
              )}
            </SectionLink>
            <LanguageCombobox />
            {user && (
              <NavLink
                href="/restaurants/create"
                className="hidden md:inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] text-white/55 hover:text-[var(--foreground)] hover:bg-white/5 transition-colors"
                aria-label={t("Criar restaurante")}
                title={t("Criar restaurante")}
              >
                <Ico name="plus" />
              </NavLink>
            )}
            {user && (
              <SectionLink
                href="/feed"
                announceCurrent
                isActive={PATH_MATCHES.feed}
                className={(active) => `inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] hover:bg-white/5 transition-colors ${
                  active ? 'text-[var(--primary)]' : 'text-white/55 hover:text-[var(--foreground)]'
                }`}
                aria-label={t("Feed")}
                title={t("Feed")}
              >
                <Icon name="atividade" className="h-5 w-5" />
              </SectionLink>
            )}
            {user && (
              <SectionLink
                href="/roulette"
                isActive={PATH_MATCHES.roulette}
                className={(active) => `hidden md:inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] hover:bg-white/5 transition-colors ${
                  active ? 'text-[var(--primary)]' : 'text-white/55 hover:text-[var(--foreground)]'
                }`}
                aria-label={t("Roleta de Restaurantes")}
                title={t("Roleta de Restaurantes")}
              >
                <Ico name="dice" />
              </SectionLink>
            )}
            {user && (
              <>
                <div className="hidden md:block">
                  <NotificationsDropdown />
                </div>
                <div className="md:hidden">
                  <NotificationsDropdown mobile />
                </div>
              </>
            )}

            {/* User Menu */}
            {user ? (
              <div className="relative" ref={userMenuRef}>
                <UserMenuButton
                  userProfile={userProfile}
                  open={userMenuOpen}
                  onToggle={() => setUserMenuOpen(!userMenuOpen)}
                  buttonRef={userMenuButtonRef}
                />

                <AnimatePresence>
                  {userMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 8, scale: 0.95 }}
                      transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute right-0 top-full mt-2 w-56 rounded-2xl bg-[var(--card-bg)] border border-white/[0.08] shadow-xl overflow-hidden z-50"
                    >
                      {/* Header */}
                      <div className="p-3 border-b border-white/[0.06]">
                        <p className="text-sm font-medium text-[var(--foreground)] truncate">
                          {userProfile?.display_name || user.email}
                        </p>
                        <p className="text-xs text-[var(--foreground-muted)] truncate">{user.email}</p>
                      </div>

                      {/* Menu Items */}
                      <div className="py-1">
                        <NavLink
                          href={`/users/${userProfile?.user_id_code || user.id}`}
                          onClick={() => setUserMenuOpen(false)}
                          className="magnetic-hover flex items-center gap-3 px-3 py-2.5 text-sm text-[var(--foreground-secondary)] hover:bg-white/[0.03] hover:text-[var(--foreground)]"
                        >
                          <Icon name="perfil" className="w-4 h-4" /> {t("Meu Perfil")}
                        </NavLink>
                        <NavLink
                          href="/users/settings"
                          onClick={() => setUserMenuOpen(false)}
                          className="magnetic-hover flex items-center gap-3 px-3 py-2.5 text-sm text-[var(--foreground-secondary)] hover:bg-white/[0.03] hover:text-[var(--foreground)]"
                        >
                          <Icon name="definicoes" className="w-4 h-4" /> {t("Configurações")}
                        </NavLink>
                        <InstallButton className="w-full !rounded-none !py-2.5" />
                        {userProfile?.is_admin && (
                          <NavLink
                            href="/admin"
                            prefetch={false}
                            onClick={() => setUserMenuOpen(false)}
                            className="magnetic-hover flex items-center gap-3 px-3 py-2.5 text-sm text-[var(--foreground-secondary)] hover:bg-white/[0.03] hover:text-[var(--foreground)]"
                          >
                            <Icon name="escudo" className="w-4 h-4" /> {t("Admin")}
                          </NavLink>
                        )}
                        <NavLink
                          href="/meals"
                          onClick={() => setUserMenuOpen(false)}
                          className="magnetic-hover flex items-center gap-3 px-3 py-2.5 text-sm text-[var(--foreground-secondary)] hover:bg-white/[0.03] hover:text-[var(--foreground)]"
                        >
                          <Icon name="calendario" className="w-4 h-4" /> {t("Refeições")}
                        </NavLink>
                        <NavLink
                          href="/novidades"
                          onClick={() => setUserMenuOpen(false)}
                          className="magnetic-hover flex items-center gap-3 px-3 py-2.5 text-sm text-[var(--foreground-secondary)] hover:bg-white/[0.03] hover:text-[var(--foreground)]"
                        >
                          <Icon name="faiscas" className="w-4 h-4" /> {t("Novidades")}
                        </NavLink>
                        <NavLink
                          href="/pricing"
                          onClick={() => setUserMenuOpen(false)}
                          className="magnetic-hover flex items-center gap-3 px-3 py-2.5 text-sm text-[var(--foreground-secondary)] hover:bg-white/[0.03] hover:text-[var(--foreground)]"
                        >
                          <Icon name="faiscas" className="w-4 h-4" /> {t("Premium")}
                        </NavLink>
                        {userProfile?.is_admin && (
                          <NavLink
                            href="/marketing"
                            onClick={() => setUserMenuOpen(false)}
                            className="magnetic-hover flex items-center gap-3 px-3 py-2.5 text-sm text-[var(--foreground-secondary)] hover:bg-white/[0.03] hover:text-[var(--foreground)]"
                          >
                            <Icon name="marketing" className="w-4 h-4" /> {t("Marketing")}
                          </NavLink>
                        )}
                        <div className="border-t border-white/[0.06] my-1" />
                        <button
                          onClick={handleSignOut}
                          className="magnetic-hover flex items-center gap-3 w-full px-3 py-2.5 text-sm text-[var(--error)] hover:bg-[var(--error-light)]"
                        >
                          <Icon name="sair" className="w-4 h-4" />{t("Sair")}
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <NavLink
                href="/auth/signin"
                className="px-4 min-h-[44px] inline-flex items-center rounded-xl border border-white/[0.08] text-sm font-semibold text-[var(--foreground)] hover:bg-white/5 transition-colors"
              >
                {t("Entrar")}
              </NavLink>
            )}

            {/* Mobile: minimal padding, no menu button */}
          </div>
        </div>
      </header>

      {/* Mobile: Bottom Tab Bar */}
      <div
        ref={enterWhenHydrated}
        className="tab-bar-enter md:hidden fixed bottom-3 left-3 right-3 z-[800] pb-[env(safe-area-inset-bottom)]"
      >
        <nav className="bottom-tab-bar rounded-2xl bg-[var(--card-bg)]/90 backdrop-blur-2xl border border-white/[0.08] px-1 py-1.5 flex items-center justify-around">
          {[
            { id: 'home', icon: HomeIc, label: 'Home', href: '/' },
            { id: 'restaurants', icon: ForkIc, label: 'Restaurantes', href: '/restaurants' },
            { id: 'map', icon: PinIc, label: 'Mapa', href: '/map' },
            { id: 'search', icon: SearchIc, label: 'Pesquisa', action: 'search' },
            ...(user ? [{ id: 'roulette', icon: DiceIc, label: 'Roleta', href: '/roulette' }] : []),
            { id: 'lists', icon: ListIc, label: 'Listas', href: '/lists' },
            user
              ? { id: 'profile', icon: UserIc, label: 'Perfil', href: `/users/${userProfile?.user_id_code || user.id}` }
              : { id: 'signin', icon: UserIc, label: 'Entrar', href: '/auth/signin' },
          ].map((item) => {
            if ('action' in item && item.action === 'search') {
              return (
                <button
                  key={item.id}
                  onClick={() => openGlobalSearch()}
                  className={tabClass(false)}
                  aria-label={t("Pesquisar")}
                >
                  <item.icon className="w-5 h-5" />
                  <span className="text-[9px] sm:text-[10px] font-medium">{t(item.label)}</span>
                </button>
              );
            }
            return (
              <SectionLink key={item.id} href={item.href!} isActive={PATH_MATCHES[item.id] ?? matchesNothing} className={tabClass} markOnPress>
                <item.icon className="w-5 h-5" />
                <span className="text-[9px] sm:text-[10px] font-medium">{t(item.label)}</span>
              </SectionLink>
            );
          })}
        </nav>
      </div>

      {/* No mobile menu — navbar is minimal on mobile */}

    </>
  );
}