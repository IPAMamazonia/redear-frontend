import { SegmentedControl, AuthNavActions } from '@/components';
import { useClickOutside } from '@/hooks/useClickOutside';
import { scrollToAnchor } from '@/helpers/scroll-to-anchor';
import { useTranslation } from '@/i18n';
import { useEffect, useRef, useState } from 'react';
import logo from '@/assets/png/Logo RedeAR - IPAM vetores-01.png';

/**
 * Barra de navegação fixa no topo com menu mobile, links de âncora,
 * seletor de idioma e efeito de scroll.
 *
 * O menu mobile e o efeito de scroll são estado local do componente.
 */
export function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const navRef = useRef(null);
  const menuButtonRef = useRef(null);
  const { language, t, setLanguage } = useTranslation();

  /** Fecha o menu mobile. */
  const closeMobileMenu = () => setMobileMenuOpen(false);

  /** Alterna a abertura do menu mobile. */
  const toggleMobileMenu = () => setMobileMenuOpen((open) => !open);

  useClickOutside(navRef, closeMobileMenu, mobileMenuOpen);

  /** Escape fecha o menu mobile e devolve o foco ao botão. */
  useEffect(() => {
    if (!mobileMenuOpen) return undefined;

    /** Fecha o menu ao pressionar Escape. */
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      setMobileMenuOpen(false);
      menuButtonRef.current?.focus();
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const LINKS = [
    { href: '#sobre', label: t('nav.about') },
    { href: '#mapa', label: t('nav.map') },
    { href: '#grafico', label: t('nav.chart') },
    { href: '#dados', label: t('nav.data') },
    { href: '#faq', label: t('nav.faq') },
    { href: '#contato', label: t('nav.contact') },
    { href: '#parceiros', label: t('nav.partners') },
  ];

  /** Ativa a sombra da navbar após 50px de scroll. */
  useEffect(() => {
    /** Atualiza o estado visual conforme a posição da página. */
    const onScroll = () => setScrolled(window.scrollY > 50);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  /** Rola até a âncora e fecha o menu mobile. */
  const handleNav = (e, href) => {
    e.preventDefault();
    scrollToAnchor(href);
    closeMobileMenu();
  };

  return (
    <nav
      ref={navRef}
      className={`NavbarComponent fixed top-0 left-0 right-0 z-50 h-[72px] flex items-center justify-between px-[5%] transition-all duration-[0.35s] ease-out
        ${scrolled ? 'bg-white/85 shadow-[0_1px_30px_rgba(0,0,0,0.08)]' : 'bg-white/70'}
        backdrop-blur-xl backdrop-saturate-150 border-b border-white/25`}
    >
      <a
        href="#hero"
        onClick={(e) => handleNav(e, '#hero')}
        className="text-2xl font-black tracking-tighter no-underline"
      >
        <img src={logo} alt="Logo RedeAR" className="w-[200px]" />
      </a>

      <button
        ref={menuButtonRef}
        type="button"
        className="md:hidden flex flex-col gap-[5px] cursor-pointer bg-transparent border-none p-[5px]"
        onClick={toggleMobileMenu}
        aria-label={t('nav.menu')}
        aria-expanded={mobileMenuOpen}
        aria-controls="mobile-nav"
      >
        <span
          className={`block w-[26px] h-[2.5px] bg-text-dark rounded transition-all duration-[0.35s] ease-out ${
            mobileMenuOpen ? 'rotate-45 translate-y-[7.5px]' : ''
          }`}
        />
        <span
          className={`block w-[26px] h-[2.5px] bg-text-dark rounded transition-all duration-[0.35s] ease-out ${
            mobileMenuOpen ? 'opacity-0' : ''
          }`}
        />
        <span
          className={`block w-[26px] h-[2.5px] bg-text-dark rounded transition-all duration-[0.35s] ease-out ${
            mobileMenuOpen ? '-rotate-45 -translate-y-[7.5px]' : ''
          }`}
        />
      </button>

      <ul
        id="mobile-nav"
        className={`list-none flex items-center gap-8 m-0
          ${mobileMenuOpen ? 'flex' : 'hidden md:flex'}
          ${
            mobileMenuOpen
              ? 'fixed top-[72px] right-0 w-[280px] h-[calc(100vh-72px)] flex-col bg-white/92 backdrop-blur-xl p-8 shadow-[-8px_0_40px_rgba(0,0,0,0.08)] items-start gap-5'
              : ''
          }`}
      >
        {LINKS.map(({ href, label }) => (
          <li key={href}>
            <a
              href={href}
              onClick={(e) => handleNav(e, href)}
              className="no-underline text-text-dark text-sm font-medium transition-colors duration-[0.35s] ease-out relative py-1
                after:content-[''] after:absolute after:bottom-[-2px] after:left-0 after:w-0 after:h-[2.5px]
                after:bg-gradient-to-r after:from-verde after:to-laranja after:rounded after:transition-all after:duration-[0.35s]
                hover:text-laranja hover:after:w-full"
            >
              {label}
            </a>
          </li>
        ))}

        <li className="list-none md:ml-2">
          <AuthNavActions onNavigate={closeMobileMenu} />
        </li>

        <li className="mt-auto pt-6 w-full md:mt-0 md:pt-0 md:w-auto list-none">
          <div role="group" aria-label={t('common.language')}>
            <SegmentedControl
              options={[
                { value: 'pt', label: 'PT' },
                { value: 'en', label: 'EN' },
              ]}
              value={language}
              onChange={setLanguage}
              className="shadow-[0_2px_8px_rgba(0,0,0,0.06)]"
            />
          </div>
        </li>
      </ul>
    </nav>
  );
}
