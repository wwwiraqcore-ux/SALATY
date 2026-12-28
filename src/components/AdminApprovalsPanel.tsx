import { useCallback, useEffect, useState } from 'react';
import { Check, RefreshCw, ShieldAlert, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { Language } from '../i18n/translations';
import {
  fetchAdminRegistrations,
  submitAdminDecision,
  type PublicRegistration,
} from '../services/authService';
import { sendGmailMessage } from '../services/workspaceService';

interface AdminApprovalsPanelProps {
  adminUser: User;
  workspaceToken: string | null;
  lang: Language;
  onNotify: (msg: string) => void;
}

export function AdminApprovalsPanel({
  adminUser,
  workspaceToken,
  lang,
  onNotify,
}: AdminApprovalsPanelProps) {
  const [registrations, setRegistrations] = useState<PublicRegistration[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const idToken = await adminUser.getIdToken();
      const list = await fetchAdminRegistrations(idToken);
      setRegistrations(list);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'ar'
            ? 'تعذر تحميل طلبات التسجيل.'
            : 'Failed to load registration requests.',
      );
    } finally {
      setLoading(false);
    }
  }, [adminUser, lang]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const handleDecision = async (rec: PublicRegistration, action: 'approve' | 'reject') => {
    setBusyId(rec.id);
    try {
      const idToken = await adminUser.getIdToken();
      const updated = await submitAdminDecision(idToken, rec.id, action);
      setRegistrations((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));

      // Send decision notice email via Gmail API if OAuth session is active
      if (workspaceToken) {
        try {
          await sendGmailMessage(workspaceToken, {
            to: updated.email,
            subject:
              action === 'approve'
                ? `تمت الموافقة على حسابك في متجر سلتي (${updated.id})`
                : `تحديث بخصوص طلبك في متجر سلتي (${updated.id})`,
            body:
              action === 'approve'
                ? `مرحباً ${updated.name}،\n\nتمت الموافقة على طلب تسجيلك (ID: ${updated.id}). يمكنك الآن تسجيل الدخول باستخدام بريدك الإلكتروني وكلمة المرور وستظهر لك لوحة إدارة المتجر.\n\nفريق IQ Core — سلتي`
                : `مرحباً ${updated.name}،\n\nنعتذر، لم تتم الموافقة على طلب التسجيل (ID: ${updated.id}) في الوقت الحالي.\n\nفريق IQ Core — سلتي`,
          });
        } catch {
          // Non-blocking notification failure
        }
      }

      onNotify(
        action === 'approve'
          ? lang === 'ar'
            ? `تمت الموافقة على ${updated.name} (${updated.id}).`
            : `Approved ${updated.name} (${updated.id}).`
          : lang === 'ar'
            ? `تم رفض طلب ${updated.name} (${updated.id}).`
            : `Rejected ${updated.name} (${updated.id}).`,
      );
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : lang === 'ar'
            ? 'تعذر حفظ القرار.'
            : 'Could not update request.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const pendingCount = registrations.filter((r) => r.status === 'pending').length;
  const alignStart = lang === 'ar' ? 'text-right' : 'text-left';

  return (
    <section
      data-testid="admin-approvals-panel"
      className="surface-card-gradient border border-[#dcdef2] dark:border-[#1d313b] rounded-3xl overflow-hidden"
    >
      <div className="px-5 sm:px-6 py-4 border-b border-[#dcdef2] dark:border-[#1d313b] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <ShieldAlert className="w-4 h-4 text-[#333bd5] dark:text-[#96c8e0]" />
          <h2 className="font-display text-lg font-semibold text-[#06071b] dark:text-[#e8f2f8]">
            {lang === 'ar' ? 'طلبات الموافقة على التسجيل' : 'Pending Access Requests'}
          </h2>
          {pendingCount > 0 ? (
            <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#fce7f6] text-[#b5387b] dark:bg-[#462888]/60 dark:text-[#e8f2f8]">
              {pendingCount}
            </span>
          ) : null}
        </div>

        <button
          type="button"
          onClick={loadRequests}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 h-8 rounded-full glass-control text-xs font-medium text-[#06071b] dark:text-[#e8f2f8] hover:brightness-95 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{lang === 'ar' ? 'تحديث' : 'Refresh'}</span>
        </button>
      </div>

      {error ? (
        <p className="p-5 text-xs text-[#991B1B] dark:text-[#FCA5A5]">{error}</p>
      ) : loading && registrations.length === 0 ? (
        <p className="p-6 text-xs text-[#5c5f80] dark:text-[#9bb5c4] text-center">
          {lang === 'ar' ? 'جاري تحميل الطلبات...' : 'Loading requests...'}
        </p>
      ) : registrations.length === 0 ? (
        <p className="p-6 text-xs text-[#5c5f80] dark:text-[#9bb5c4] text-center">
          {lang === 'ar'
            ? 'لا توجد طلبات تسجيل جديدة حالياً.'
            : 'No registration requests submitted yet.'}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className={`w-full text-sm ${alignStart}`}>
            <thead>
              <tr className="border-b border-[#dcdef2] dark:border-[#1d313b] bg-[#eef0fb]/70 dark:bg-[#050d10]/50 text-xs text-[#3e405e] dark:text-[#9bb5c4]">
                <th className="py-3 px-5 font-medium">{lang === 'ar' ? 'الاسم / البريد' : 'Name / Email'}</th>
                <th className="py-3 px-4 font-medium">ID</th>
                <th className="py-3 px-4 font-medium">IP</th>
                <th className="py-3 px-4 font-medium">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                <th className="py-3 px-5 font-medium">{lang === 'ar' ? 'القرار' : 'Decision'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#dcdef2]/80 dark:divide-[#1d313b]/80">
              {registrations.map((rec) => {
                const isBusy = busyId === rec.id;
                return (
                  <tr key={rec.id} className="hover:bg-[#eef0fb]/40 dark:hover:bg-[#050d10]/30">
                    <td className="py-3.5 px-5">
                      <p className="font-semibold text-[#06071b] dark:text-[#e8f2f8]">{rec.name}</p>
                      <p dir="ltr" className="text-xs font-mono text-[#5c5f80] dark:text-[#9bb5c4]">
                        {rec.email}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span dir="ltr" className="font-mono text-xs font-semibold text-[#333bd5] dark:text-[#96c8e0]">
                        {rec.id}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span dir="ltr" className="font-mono text-xs text-[#3e405e] dark:text-[#9bb5c4]">
                        {rec.ip}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          rec.status === 'approved'
                            ? 'text-[#262db0] bg-[#c5c9f5]/70 dark:text-[#96c8e0] dark:bg-[#462888]/70'
                            : rec.status === 'rejected'
                              ? 'text-[#991B1B] bg-[#FEE2E2] dark:text-[#FCA5A5] dark:bg-[#7F1D1D]/50'
                              : 'text-[#b5387b] bg-[#fce7f6] dark:text-[#dec1f4] dark:bg-[#462888]/45'
                        }`}
                      >
                        {rec.status === 'approved'
                          ? lang === 'ar'
                            ? 'موافق عليه'
                            : 'Approved'
                          : rec.status === 'rejected'
                            ? lang === 'ar'
                              ? 'مرفوض'
                              : 'Rejected'
                            : lang === 'ar'
                              ? 'قيد الانتظار'
                              : 'Pending'}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {rec.status !== 'approved' ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDecision(rec, 'approve')}
                            className="inline-flex items-center gap-1 px-3 h-8 rounded-full btn-gradient text-xs font-semibold disabled:opacity-50 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{lang === 'ar' ? 'موافقة' : 'Approve'}</span>
                          </button>
                        ) : null}
                        {rec.status !== 'rejected' ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDecision(rec, 'reject')}
                            className="inline-flex items-center gap-1 px-3 h-8 rounded-full glass-control text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5] hover:bg-[#FEE2E2]/70 dark:hover:bg-[#7F1D1D]/30 disabled:opacity-50 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>{lang === 'ar' ? 'رفض' : 'Reject'}</span>
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
