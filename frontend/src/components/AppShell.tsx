import type { ReactNode } from 'react';
import { Brand } from './Brand';
import { Icon, type IconName } from './icons';

export type NavKey = 'home' | 'registry' | 'succession' | 'verify';

const items: { key: NavKey; href: string; icon: IconName; long: string; short: string }[] = [
  {
    key: 'home',
    href: '/',
    icon: 'home',
    long: 'Início do Perene',
    short: 'Início',
  },
  {
    key: 'registry',
    href: '/?view=registry',
    icon: 'registry',
    long: 'Registro patrimonial',
    short: 'Registro',
  },
  {
    key: 'succession',
    href: '/?view=succession',
    icon: 'process',
    long: 'Acompanhar sucessão',
    short: 'Sucessão',
  },
  {
    key: 'verify',
    href: '/?view=verify',
    icon: 'verify',
    long: 'Verificar documento',
    short: 'Verificar',
  },
];

type Props = {
  /** Which global destination is the current one. */
  active: NavKey;
  /** The registry link is only offered to the holder in the succession flow. */
  showRegistry?: boolean;
  /** Short context label shown in the top bar. */
  crumb: string;
  /** Controls at the right of the top bar (e.g. the guidance toggle). */
  toolbar?: ReactNode;
  /** Contextual section navigation. Rendered as a glass tab bar above the content. */
  section?: ReactNode;
  /** Secondary content (help, demo options) rendered below the page. */
  aside?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
};

export function AppShell({
  active,
  showRegistry = true,
  crumb,
  toolbar,
  section,
  aside,
  footer,
  children,
}: Props) {
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Pular para o conteúdo
      </a>
      <div className="app-sidebar">
        <div className="app-sidebar-top">
          <Brand />
          <span className="brand-sub">Cartório Digital</span>
        </div>
        <nav className="app-nav" aria-label="Navegação principal">
          {items
            .filter((i) => i.key !== 'registry' || showRegistry)
            .map((i) => (
              <a
                key={i.key}
                href={i.href}
                aria-label={i.long}
                aria-current={i.key === active ? 'page' : undefined}
              >
                <Icon name={i.icon} />
                <span className="nav-long">{i.long}</span>
                <span className="nav-short" aria-hidden="true">
                  {i.short}
                </span>
              </a>
            ))}
        </nav>
      </div>
      <div className="app-body">
        <header className="app-topbar">
          <div className="app-topbar-left">
            <span className="topbar-brand">
              <Brand size={28} />
            </span>
            <span className="crumb">
              <span className="crumb-root">Cartório Digital</span>
              <span className="crumb-sep" aria-hidden="true">
                /
              </span>
              <span className="crumb-page">{crumb}</span>
            </span>
          </div>
          <div className="app-topbar-right">{toolbar}</div>
        </header>
        {section && <div className="section-tabs">{section}</div>}
        {children}
        {aside && <div className="app-aside-inline">{aside}</div>}
        <footer className="app-footer">{footer}</footer>
      </div>
    </div>
  );
}
