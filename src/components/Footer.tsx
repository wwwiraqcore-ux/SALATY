import { LogOut } from 'lucide-react';
import { AppView } from '../types/commerce';
import { COPY, Language } from '../i18n/translations';
import type { AuthenticatedMember } from '../services/authService';
import type { User } from 'firebase/auth';

interface FooterProps {
  user: User | null;
  approvedMember: AuthenticatedMember | null;
  canManageStore: boolean;
  lang: Language;
  onNavigate: (view: AppView) => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function Footer({
  user,
  approvedMember,
  canManageStore,
  lang,
  onNavigate,
  onSignIn,
  onSignOut,
}: FooterProps) {
  const t = COPY[lang];
  const year = new Date().getFullYear();
  const activeEmail = user?.email || approvedMember?.email || null;

  return (
    <footer className="border-t glass-footer rounded-t-3xl mt-12 transition-colors">
      <div className="max-w-[1200px] mx-auto px-4 md:px-6 py-10 space-y-6">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-md">
            <div className="flex items-baseline gap-2.5">
              <p className="font-display text-lg font-bold text-[#06071b] dark:text-[#e8f2f8]">
                {t.brand}
              </p>
              <span aria-hidden="true" className="text-[#c5c9e8] dark:text-[#29414d]">·</span>
              <span className="font-mono text-xs font-semibold tracking-wide text-[#333bd5] dark:text-[#96c8e0]">
                IQ Core
              </span>
            </div>
            <p className="text-xs font-medium text-[#282a45] dark:text-[#e8f2f8]">
              {t.footerRights(year)}
            </p>
          </div>

          <nav className="flex flex-wrap items-center gap-6 text-xs font-medium text-[#3e405e] dark:text-[#9bb5c4]">
            <button
              type="button"
              onClick={() => onNavigate('store')}
              className="hover:text-[#06071b] dark:hover:text-[#e8f2f8] cursor-pointer"
            >
              {t.nav.store}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('manage')}
              className="hover:text-[#06071b] dark:hover:text-[#e8f2f8] cursor-pointer"
            >
              {canManageStore ? t.nav.manage : t.nav.login}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className="hover:text-[#06071b] dark:hover:text-[#e8f2f8] cursor-pointer"
            >
              {t.nav.orders}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('workspace')}
              className="hover:text-[#06071b] dark:hover:text-[#e8f2f8] cursor-pointer"
            >
              {t.nav.workspace}
            </button>
          </nav>

          <div>
            {activeEmail ? (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-2 text-xs font-medium text-[#3e405e] dark:text-[#9bb5c4] hover:text-[#DC2626] dark:hover:text-[#F87171] transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>
                  {t.signOut} ({activeEmail})
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="text-xs font-semibold text-[#333bd5] dark:text-[#96c8e0] hover:underline cursor-pointer"
              >
                {t.signInWithGoogle}
              </button>
            )}
          </div>
        </div>

        <div className="pt-4 border-t border-[#dcdef2]/60 dark:border-[#96c8e0]/12 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-[#5c5f80] dark:text-[#9bb5c4]">
          <p>{t.footerIpNotice}</p>
          <p className="font-mono tabular-nums whitespace-nowrap shrink-0">
            IQ Core · {year}
          </p>
        </div>
      </div>
    </footer>
  );
}
