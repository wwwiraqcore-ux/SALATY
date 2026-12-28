import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  ExternalLink,
  FilePlus2,
  FileText,
  Mail,
  RefreshCw,
  Send,
  StickyNote,
} from 'lucide-react';
import { COPY, Language } from '../i18n/translations';
import {
  createGoogleDocReport,
  GmailMessageSummary,
  GoogleDocSummary,
  listGmailMessages,
  listGoogleDocs,
  readGoogleDocContent,
  sendGmailMessage,
  WorkspaceAuthError,
} from '../services/workspaceService';
import { Order, Product, StoreNote } from '../types/commerce';
import { formatCurrency } from '../utils/commerce';
import { ConfirmDialog } from './ConfirmDialog';
import { GoogleSignInButton } from './GoogleSignInButton';
import { NotesView } from './NotesView';

type WorkspaceTab = 'gmail' | 'docs' | 'notes';

interface WorkspaceViewProps {
  user: User | null;
  workspaceToken: string | null;
  lang: Language;
  products: Product[];
  orders: Order[];
  notes: StoreNote[];
  onSignIn: () => void;
  onClearWorkspaceToken: () => void;
  onCreateNote: (
    note: Omit<StoreNote, 'id' | 'ownerUid' | 'updatedAtMs' | 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
  onUpdateNote: (
    noteId: string,
    updates: Partial<Pick<StoreNote, 'title' | 'body' | 'checklist' | 'category' | 'pinned'>>,
  ) => Promise<void>;
  onDeleteNote: (noteId: string) => Promise<void>;
  onNotify: (msg: string) => void;
}

export function WorkspaceView({
  user,
  workspaceToken,
  lang,
  products,
  orders,
  notes,
  onSignIn,
  onClearWorkspaceToken,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onNotify,
}: WorkspaceViewProps) {
  const t = COPY[lang];
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('gmail');

  // Gmail state (real API data only — zero mock entries)
  const [messages, setMessages] = useState<GmailMessageSummary[]>([]);
  const [gmailLoading, setGmailLoading] = useState(false);
  const [gmailError, setGmailError] = useState<string | null>(null);
  const [gmailAuthExpired, setGmailAuthExpired] = useState(false);
  const [mailTo, setMailTo] = useState('');
  const [mailSubject, setMailSubject] = useState('');
  const [mailBody, setMailBody] = useState('');
  const [confirmSendOpen, setConfirmSendOpen] = useState(false);
  const [isSendingMail, setIsSendingMail] = useState(false);

  // Google Docs state (real API data only — zero mock entries)
  const [docs, setDocs] = useState<GoogleDocSummary[]>([]);
  const [docsLoading, setDocsLoading] = useState(false);
  const [docsError, setDocsError] = useState<string | null>(null);
  const [docsAuthExpired, setDocsAuthExpired] = useState(false);
  const [selectedDoc, setSelectedDoc] = useState<{
    id: string;
    title: string;
    text: string;
    webViewLink?: string;
  } | null>(null);
  const [docLoadingId, setDocLoadingId] = useState<string | null>(null);
  const [newDocTitle, setNewDocTitle] = useState('');
  const [newDocContent, setNewDocContent] = useState('');
  const [confirmCreateDocOpen, setConfirmCreateDocOpen] = useState(false);
  const [isCreatingDoc, setIsCreatingDoc] = useState(false);

  const loadGmail = useCallback(async () => {
    if (!workspaceToken) return;
    setGmailLoading(true);
    setGmailError(null);
    setGmailAuthExpired(false);
    try {
      const list = await listGmailMessages(workspaceToken, 8);
      setMessages(list);
    } catch (err) {
      if (err instanceof WorkspaceAuthError) {
        setGmailAuthExpired(true);
        onClearWorkspaceToken();
      } else {
        setGmailError(
          err instanceof Error
            ? err.message
            : lang === 'ar'
              ? 'تعذر جلب رسائل Gmail.'
              : 'Could not load Gmail messages.',
        );
      }
    } finally {
      setGmailLoading(false);
    }
  }, [workspaceToken, onClearWorkspaceToken, lang]);

  const loadDocs = useCallback(async () => {
    if (!workspaceToken) return;
    setDocsLoading(true);
    setDocsError(null);
    setDocsAuthExpired(false);
    try {
      const list = await listGoogleDocs(workspaceToken, 12);
      setDocs(list);
    } catch (err) {
      if (err instanceof WorkspaceAuthError) {
        setDocsAuthExpired(true);
        onClearWorkspaceToken();
      } else {
        setDocsError(
          err instanceof Error
            ? err.message
            : lang === 'ar'
              ? 'تعذر جلب مستندات Google Docs.'
              : 'Could not load Google Docs.',
        );
      }
    } finally {
      setDocsLoading(false);
    }
  }, [workspaceToken, onClearWorkspaceToken, lang]);

  useEffect(() => {
    if (workspaceToken && activeTab === 'gmail') {
      loadGmail();
    } else if (workspaceToken && activeTab === 'docs') {
      loadDocs();
    }
  }, [workspaceToken, activeTab, loadGmail, loadDocs]);

  const handleOpenDoc = async (docItem: GoogleDocSummary) => {
    if (!workspaceToken) return;
    setDocLoadingId(docItem.id);
    setDocsError(null);
    try {
      const result = await readGoogleDocContent(workspaceToken, docItem.id);
      setSelectedDoc({
        id: docItem.id,
        title: result.title,
        text: result.text,
        webViewLink: docItem.webViewLink || `https://docs.google.com/document/d/${docItem.id}/edit`,
      });
    } catch (err) {
      if (err instanceof WorkspaceAuthError) {
        setDocsAuthExpired(true);
        onClearWorkspaceToken();
      } else {
        setDocsError(
          err instanceof Error
            ? err.message
            : lang === 'ar'
              ? 'تعذرت قراءة محتوى المستند.'
              : 'Could not read document content.',
        );
      }
    } finally {
      setDocLoadingId(null);
    }
  };

  const handleRequestSendMail = (e: FormEvent) => {
    e.preventDefault();
    if (!mailTo.trim() || !mailTo.includes('@')) {
      onNotify(
        lang === 'ar'
          ? 'أدخل بريداً إلكترونياً صحيحاً للمستلم.'
          : 'Please enter a valid recipient email address.',
      );
      return;
    }
    if (!mailSubject.trim() || !mailBody.trim()) {
      onNotify(
        lang === 'ar'
          ? 'أدخل عنوان الرسالة ومحتواها.'
          : 'Please enter both a subject and message body.',
      );
      return;
    }
    setConfirmSendOpen(true);
  };

  const handleConfirmSendMail = async () => {
    if (!workspaceToken) return;
    setConfirmSendOpen(false);
    setIsSendingMail(true);
    setGmailError(null);
    try {
      await sendGmailMessage(workspaceToken, {
        to: mailTo,
        subject: mailSubject,
        body: mailBody,
      });
      setMailTo('');
      setMailSubject('');
      setMailBody('');
      onNotify(
        lang === 'ar' ? 'تم إرسال الرسالة عبر Gmail بنجاح.' : 'Email sent via Gmail.',
      );
      await loadGmail();
    } catch (err) {
      if (err instanceof WorkspaceAuthError) {
        setGmailAuthExpired(true);
        onClearWorkspaceToken();
      } else {
        setGmailError(
          err instanceof Error
            ? err.message
            : lang === 'ar'
              ? 'فشل إرسال الرسالة.'
              : 'Failed to send email.',
        );
      }
    } finally {
      setIsSendingMail(false);
    }
  };

  const handlePrefillOrderSummary = () => {
    const today = new Date().toLocaleDateString(lang === 'ar' ? 'ar-IQ' : 'en-US');
    const revenue = orders
      .filter((o) => o.status !== 'cancelled')
      .reduce((sum, o) => sum + o.total, 0);
    const lines = [
      lang === 'ar' ? `تقرير متجر سلتي — ${today}` : `Salaty Store Report — ${today}`,
      '----------------------------------------',
      lang === 'ar'
        ? `المنتجات المعروضة: ${products.length}`
        : `Listed products: ${products.length}`,
      lang === 'ar' ? `إجمالي الطلبات: ${orders.length}` : `Total orders: ${orders.length}`,
      lang === 'ar'
        ? `صافي المبيعات: ${formatCurrency(revenue, 'ar')}`
        : `Net revenue: ${formatCurrency(revenue, 'en')}`,
      '',
      lang === 'ar' ? 'ملخص المنتجات:' : 'Product inventory:',
      ...products.map((p) => `- ${p.title} (${p.sku}): ${formatCurrency(p.price, lang)} | ${p.stock}`),
    ];
    setNewDocTitle(
      lang === 'ar' ? `تقرير متجر سلتي - ${today}` : `Salaty Store Report - ${today}`,
    );
    setNewDocContent(lines.join('\n'));
  };

  const handleRequestCreateDoc = (e: FormEvent) => {
    e.preventDefault();
    if (!newDocTitle.trim()) {
      onNotify(
        lang === 'ar' ? 'أدخل عنواناً للمستند.' : 'Please enter a document title.',
      );
      return;
    }
    setConfirmCreateDocOpen(true);
  };

  const handleConfirmCreateDoc = async () => {
    if (!workspaceToken) return;
    setConfirmCreateDocOpen(false);
    setIsCreatingDoc(true);
    setDocsError(null);
    try {
      const created = await createGoogleDocReport(workspaceToken, newDocTitle, newDocContent);
      setNewDocTitle('');
      setNewDocContent('');
      onNotify(
        lang === 'ar'
          ? 'تم إنشاء مستند Google Docs بنجاح.'
          : 'Google Doc created successfully.',
      );
      setSelectedDoc({
        id: created.documentId,
        title: created.title,
        text: newDocContent.trim(),
        webViewLink: created.url,
      });
      await loadDocs();
    } catch (err) {
      if (err instanceof WorkspaceAuthError) {
        setDocsAuthExpired(true);
        onClearWorkspaceToken();
      } else {
        setDocsError(
          err instanceof Error
            ? err.message
            : lang === 'ar'
              ? 'فشل إنشاء المستند.'
              : 'Failed to create document.',
        );
      }
    } finally {
      setIsCreatingDoc(false);
    }
  };

  const renderConnectCard = (service: 'gmail' | 'docs', expired: boolean) => {
    const isGmail = service === 'gmail';
    return (
      <div className="surface-card-gradient border border-[#dcdef2] dark:border-[#1d313b] rounded-3xl p-8 sm:p-12 text-center space-y-5 max-w-xl mx-auto">
        <div className="w-12 h-12 mx-auto rounded-3xl bg-[#eef0fb] dark:bg-[#050d10] border border-[#dcdef2] dark:border-[#1d313b] flex items-center justify-center">
          {isGmail ? (
            <Mail className="w-6 h-6 text-[#333bd5] dark:text-[#96c8e0]" />
          ) : (
            <FileText className="w-6 h-6 text-[#333bd5] dark:text-[#96c8e0]" />
          )}
        </div>
        <div className="space-y-2">
          <h2 className="font-display text-xl font-bold text-[#06071b] dark:text-[#e8f2f8]">
            {expired
              ? lang === 'ar'
                ? 'انتهت جلسة الاتصال، أعد الربط'
                : 'Workspace session expired'
              : isGmail
                ? lang === 'ar'
                  ? 'ربط صندوق رسائل Gmail'
                  : 'Connect your Gmail inbox'
                : lang === 'ar'
                  ? 'ربط مستندات Google Docs'
                  : 'Connect Google Docs'}
          </h2>
          <p className="text-sm text-[#3e405e] dark:text-[#9bb5c4] leading-relaxed">
            {user && !workspaceToken
              ? lang === 'ar'
                ? 'لحماية خصوصيتك لا نحتفظ برمز الدخول في المتصفح بعد إعادة التحميل. اضغط أدناه لمنح إذن الوصول المؤقت لهذه الجلسة.'
                : 'For security, your Google access token is kept in memory only and cleared on refresh. Reconnect below to grant temporary access for this session.'
              : isGmail
                ? lang === 'ar'
                  ? 'سجّل الدخول بحساب Google لعرض رسائل متجرك الحقيقية وإرسال ردود وتحديثات الطلبات مباشرة عبر Gmail.'
                  : 'Sign in with Google to view real messages from your inbox and send order updates directly through Gmail.'
                : lang === 'ar'
                  ? 'سجّل الدخول بحساب Google لتصفح مستنداتك الحقيقية وإنشاء تقارير المبيعات والفواتير مباشرة في Google Docs.'
                  : 'Sign in with Google to browse your real documents and generate sales reports directly in Google Docs.'}
          </p>
        </div>

        <div className="flex justify-center pt-1">
          <GoogleSignInButton
            onClick={onSignIn}
            label={
              user
                ? lang === 'ar'
                  ? 'إعادة ربط حساب Google'
                  : 'Reconnect Google Account'
                : t.signInWithGoogle
            }
          />
        </div>
      </div>
    );
  };

  const tabs: { id: WorkspaceTab; label: string; icon: typeof Mail }[] = [
    { id: 'gmail', label: t.tabGmail, icon: Mail },
    { id: 'docs', label: t.tabDocs, icon: FileText },
    { id: 'notes', label: t.tabNotes, icon: StickyNote },
  ];

  const inputCls =
    'w-full h-10 px-3 rounded-2xl border border-[#dcdef2] dark:border-[#1d313b] bg-[#f9fafe] dark:bg-[#050d10] text-sm text-[#06071b] dark:text-[#e8f2f8] placeholder:text-[#5c5f80] focus:border-[#333bd5] dark:focus:border-[#96c8e0] outline-none';

  return (
    <main className="max-w-[1160px] mx-auto px-4 md:px-6 py-8 md:py-10 space-y-8 animate-enter">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#dcdef2] dark:border-[#1d313b]">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#06071b] dark:text-[#e8f2f8]">
            {t.workspaceTitle}
          </h1>
          <p className="text-sm text-[#3e405e] dark:text-[#9bb5c4] max-w-[65ch]">
            {t.workspaceSubtitle}
          </p>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-2xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'btn-gradient'
                    : 'bg-[#eef0fb] dark:bg-[#0c181e] text-[#3e405e] dark:text-[#9bb5c4] hover:text-[#06071b] dark:hover:text-[#e8f2f8] border border-[#dcdef2] dark:border-[#1d313b]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Gmail Tab */}
      {activeTab === 'gmail' ? (
        !user || !workspaceToken ? (
          renderConnectCard('gmail', gmailAuthExpired)
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            {/* Compose Email Form */}
            <form
              onSubmit={handleRequestSendMail}
              className="lg:col-span-5 surface-card-gradient border border-[#dcdef2] dark:border-[#1d313b] rounded-3xl p-5 sm:p-6 space-y-4"
            >
              <h2 className="font-display text-lg font-semibold text-[#06071b] dark:text-[#e8f2f8]">
                {lang === 'ar' ? 'إرسال رسالة جديدة' : 'Compose Email'}
              </h2>

              <div>
                <label
                  htmlFor="gmail-to"
                  className="block text-xs font-medium text-[#3e405e] dark:text-[#9bb5c4] mb-1"
                >
                  {lang === 'ar' ? 'إلى (البريد الإلكتروني)' : 'To'}
                </label>
                <input
                  id="gmail-to"
                  dir="ltr"
                  type="email"
                  value={mailTo}
                  onChange={(e) => setMailTo(e.target.value)}
                  placeholder="customer@example.com"
                  className={inputCls}
                />
              </div>

              <div>
                <label
                  htmlFor="gmail-subject"
                  className="block text-xs font-medium text-[#3e405e] dark:text-[#9bb5c4] mb-1"
                >
                  {lang === 'ar' ? 'الموضوع' : 'Subject'}
                </label>
                <input
                  id="gmail-subject"
                  type="text"
                  value={mailSubject}
                  onChange={(e) => setMailSubject(e.target.value)}
                  placeholder={
                    lang === 'ar' ? 'تحديث بخصوص طلبك من سلتي' : 'Update on your Salaty order'
                  }
                  className={inputCls}
                />
              </div>

              <div>
                <label
                  htmlFor="gmail-body"
                  className="block text-xs font-medium text-[#3e405e] dark:text-[#9bb5c4] mb-1"
                >
                  {lang === 'ar' ? 'نص الرسالة' : 'Message'}
                </label>
                <textarea
                  id="gmail-body"
                  rows={5}
                  value={mailBody}
                  onChange={(e) => setMailBody(e.target.value)}
                  placeholder={
                    lang === 'ar'
                      ? 'مرحباً، نود إبلاغك بأن طلبك قيد التجهيز...'
                      : 'Hello, we wanted to let you know your order is being prepared...'
                  }
                  className="w-full p-3 rounded-2xl border border-[#dcdef2] dark:border-[#1d313b] bg-[#f9fafe] dark:bg-[#050d10] text-sm text-[#06071b] dark:text-[#e8f2f8] placeholder:text-[#5c5f80] focus:border-[#333bd5] dark:focus:border-[#96c8e0] outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={isSendingMail}
                className="w-full h-11 rounded-full btn-gradient text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-55 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>
                  {isSendingMail
                    ? lang === 'ar'
                      ? 'جاري الإرسال...'
                      : 'Sending...'
                    : lang === 'ar'
                      ? 'إرسال عبر Gmail'
                      : 'Send via Gmail'}
                </span>
              </button>
            </form>

            {/* Real Inbox Messages */}
            <section className="lg:col-span-7 surface-card-gradient border border-[#dcdef2] dark:border-[#1d313b] rounded-3xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#dcdef2] dark:border-[#1d313b] flex items-center justify-between gap-3">
                <h2 className="font-display text-lg font-semibold text-[#06071b] dark:text-[#e8f2f8]">
                  {lang === 'ar' ? 'أحدث الرسائل' : 'Recent Messages'}
                </h2>
                <button
                  type="button"
                  onClick={loadGmail}
                  disabled={gmailLoading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-2xl border border-[#dcdef2] dark:border-[#1d313b] bg-[#f9fafe] dark:bg-[#050d10] text-xs font-semibold text-[#06071b] dark:text-[#e8f2f8] hover:bg-[#eef0fb] dark:hover:bg-[#13232b] cursor-pointer disabled:opacity-55"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${gmailLoading ? 'animate-spin' : ''}`} />
                  <span>{lang === 'ar' ? 'تحديث' : 'Refresh'}</span>
                </button>
              </div>

              {gmailError ? (
                <div className="m-5 p-3.5 rounded-2xl bg-[#FEE2E2] dark:bg-[#7F1D1D]/40 text-[#991B1B] dark:text-[#FCA5A5] text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{gmailError}</span>
                </div>
              ) : null}

              {gmailLoading ? (
                <div className="p-6 space-y-4">
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className="h-16 rounded-2xl bg-[#eef0fb] dark:bg-[#050d10] animate-pulse"
                    />
                  ))}
                </div>
              ) : messages.length === 0 ? (
                <div className="p-10 text-center text-sm text-[#3e405e] dark:text-[#9bb5c4]">
                  {lang === 'ar'
                    ? 'لا توجد رسائل متاحة حالياً في حسابك.'
                    : 'No messages found in this Gmail account.'}
                </div>
              ) : (
                <ul className="divide-y divide-[#dcdef2] dark:divide-[#1d313b]">
                  {messages.map((msg) => (
                    <li key={msg.id} className="p-5 space-y-1.5">
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-sm font-semibold text-[#06071b] dark:text-[#e8f2f8]">
                          {msg.subject}
                        </p>
                        <span className="text-[11px] text-[#5c5f80] dark:text-[#9bb5c4] whitespace-nowrap shrink-0">
                          {msg.date ? new Date(msg.date).toLocaleDateString(lang === 'ar' ? 'ar-IQ' : 'en-US') : ''}
                        </span>
                      </div>
                      <p className="text-xs text-[#333bd5] dark:text-[#96c8e0] truncate">
                        {msg.from}
                      </p>
                      {msg.snippet ? (
                        <p className="text-xs text-[#3e405e] dark:text-[#9bb5c4] line-clamp-2 leading-relaxed">
                          {msg.snippet}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )
      ) : null}

      {/* Google Docs Tab */}
      {activeTab === 'docs' ? (
        !user || !workspaceToken ? (
          renderConnectCard('docs', docsAuthExpired)
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            {/* Create Doc Form */}
            <form
              onSubmit={handleRequestCreateDoc}
              className="lg:col-span-5 surface-card-gradient border border-[#dcdef2] dark:border-[#1d313b] rounded-3xl p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-semibold text-[#06071b] dark:text-[#e8f2f8]">
                  {lang === 'ar' ? 'إنشاء مستند جديد' : 'Create Google Doc'}
                </h2>
                <button
                  type="button"
                  onClick={handlePrefillOrderSummary}
                  className="text-xs font-semibold text-[#333bd5] dark:text-[#96c8e0] hover:underline cursor-pointer whitespace-nowrap"
                >
                  {lang === 'ar' ? 'تعبئة تقرير المتجر' : 'Fill store report'}
                </button>
              </div>

              <div>
                <label
                  htmlFor="doc-title"
                  className="block text-xs font-medium text-[#3e405e] dark:text-[#9bb5c4] mb-1"
                >
                  {lang === 'ar' ? 'عنوان المستند' : 'Document title'}
                </label>
                <input
                  id="doc-title"
                  type="text"
                  value={newDocTitle}
                  onChange={(e) => setNewDocTitle(e.target.value)}
                  placeholder={
                    lang === 'ar' ? 'مثال: تقرير مبيعات الشهر' : 'e.g. Monthly Sales Report'
                  }
                  className={inputCls}
                />
              </div>

              <div>
                <label
                  htmlFor="doc-content"
                  className="block text-xs font-medium text-[#3e405e] dark:text-[#9bb5c4] mb-1"
                >
                  {lang === 'ar' ? 'المحتوى' : 'Content'}
                </label>
                <textarea
                  id="doc-content"
                  rows={6}
                  value={newDocContent}
                  onChange={(e) => setNewDocContent(e.target.value)}
                  placeholder={
                    lang === 'ar'
                      ? 'اكتب محتوى التقرير أو اضغط "تعبئة تقرير المتجر"...'
                      : 'Write report content or click "Fill store report"...'
                  }
                  className="w-full p-3 rounded-2xl border border-[#dcdef2] dark:border-[#1d313b] bg-[#f9fafe] dark:bg-[#050d10] text-xs text-[#06071b] dark:text-[#e8f2f8] placeholder:text-[#5c5f80] focus:border-[#333bd5] dark:focus:border-[#96c8e0] outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={isCreatingDoc}
                className="w-full h-11 rounded-full btn-gradient text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-55 cursor-pointer"
              >
                <FilePlus2 className="w-4 h-4" />
                <span>
                  {isCreatingDoc
                    ? lang === 'ar'
                      ? 'جاري الإنشاء...'
                      : 'Creating...'
                    : lang === 'ar'
                      ? 'إنشاء في Google Docs'
                      : 'Create in Google Docs'}
                </span>
              </button>
            </form>

            {/* Docs List & Preview */}
            <div className="lg:col-span-7 space-y-5">
              <section className="surface-card-gradient border border-[#dcdef2] dark:border-[#1d313b] rounded-3xl overflow-hidden">
                <div className="px-5 py-4 border-b border-[#dcdef2] dark:border-[#1d313b] flex items-center justify-between gap-3">
                  <h2 className="font-display text-lg font-semibold text-[#06071b] dark:text-[#e8f2f8]">
                    {lang === 'ar' ? 'مستنداتك الأخيرة' : 'Your Recent Docs'}
                  </h2>
                  <button
                    type="button"
                    onClick={loadDocs}
                    disabled={docsLoading}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-2xl border border-[#dcdef2] dark:border-[#1d313b] bg-[#f9fafe] dark:bg-[#050d10] text-xs font-semibold text-[#06071b] dark:text-[#e8f2f8] hover:bg-[#eef0fb] dark:hover:bg-[#13232b] cursor-pointer disabled:opacity-55"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${docsLoading ? 'animate-spin' : ''}`} />
                    <span>{lang === 'ar' ? 'تحديث' : 'Refresh'}</span>
                  </button>
                </div>

                {docsError ? (
                  <div className="m-5 p-3.5 rounded-2xl bg-[#FEE2E2] dark:bg-[#7F1D1D]/40 text-[#991B1B] dark:text-[#FCA5A5] text-xs flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{docsError}</span>
                  </div>
                ) : null}

                {docsLoading ? (
                  <div className="p-6 space-y-3">
                    {[0, 1, 2].map((i) => (
                      <div
                        key={i}
                        className="h-12 rounded-2xl bg-[#eef0fb] dark:bg-[#050d10] animate-pulse"
                      />
                    ))}
                  </div>
                ) : docs.length === 0 ? (
                  <div className="p-10 text-center text-sm text-[#3e405e] dark:text-[#9bb5c4]">
                    {lang === 'ar'
                      ? 'لا توجد مستندات في Google Drive بعد.'
                      : 'No Google Docs found in your Drive yet.'}
                  </div>
                ) : (
                  <ul className="divide-y divide-[#dcdef2] dark:divide-[#1d313b]">
                    {docs.map((docItem) => (
                      <li
                        key={docItem.id}
                        className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#eef0fb]/60 dark:hover:bg-[#050d10]/40 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => handleOpenDoc(docItem)}
                          className={`min-w-0 flex-1 ${
                            lang === 'ar' ? 'text-right' : 'text-left'
                          } cursor-pointer`}
                        >
                          <p className="text-sm font-semibold text-[#06071b] dark:text-[#e8f2f8] truncate">
                            {docItem.name}
                          </p>
                          <p className="text-[11px] text-[#5c5f80] dark:text-[#9bb5c4]">
                            {docLoadingId === docItem.id
                              ? lang === 'ar'
                                ? 'جاري التحميل...'
                                : 'Loading preview...'
                              : new Date(docItem.modifiedTime).toLocaleDateString(
                                  lang === 'ar' ? 'ar-IQ' : 'en-US',
                                )}
                          </p>
                        </button>
                        {docItem.webViewLink ? (
                          <a
                            href={docItem.webViewLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={
                              lang === 'ar'
                                ? `فتح ${docItem.name} في Google Docs`
                                : `Open ${docItem.name} in Google Docs`
                            }
                            className="p-2 rounded-2xl text-[#3e405e] dark:text-[#9bb5c4] hover:bg-[#eef0fb] dark:hover:bg-[#050d10] shrink-0"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {selectedDoc ? (
                <section className="surface-card-gradient border border-[#dcdef2] dark:border-[#1d313b] rounded-3xl p-5 sm:p-6 space-y-3">
                  <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#dcdef2] dark:border-[#1d313b]">
                    <h3 className="font-display text-base font-bold text-[#06071b] dark:text-[#e8f2f8] truncate">
                      {selectedDoc.title}
                    </h3>
                    {selectedDoc.webViewLink ? (
                      <a
                        href={selectedDoc.webViewLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#333bd5] dark:text-[#96c8e0] hover:underline whitespace-nowrap shrink-0"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>{lang === 'ar' ? 'فتح المستند' : 'Open Doc'}</span>
                      </a>
                    ) : null}
                  </div>
                  <p className="text-xs text-[#3e405e] dark:text-[#e8f2f8] whitespace-pre-wrap leading-relaxed max-h-64 overflow-y-auto">
                    {selectedDoc.text ||
                      (lang === 'ar' ? 'هذا المستند فارغ حالياً.' : 'This document is empty.')}
                  </p>
                </section>
              ) : null}
            </div>
          </div>
        )
      ) : null}

      {/* Notes Tab */}
      {activeTab === 'notes' ? (
        <NotesView
          notes={notes}
          user={user}
          lang={lang}
          embedded
          onSignIn={onSignIn}
          onCreateNote={onCreateNote}
          onUpdateNote={onUpdateNote}
          onDeleteNote={onDeleteNote}
          onNotify={onNotify}
        />
      ) : null}

      <ConfirmDialog
        isOpen={confirmSendOpen}
        lang={lang}
        destructive={false}
        title={lang === 'ar' ? 'تأكيد إرسال الرسالة عبر Gmail' : 'Confirm sending email'}
        description={
          lang === 'ar'
            ? `سيتم إرسال رسالة إلى "${mailTo}" بعنوان "${mailSubject}". هل تريد المتابعة؟`
            : `This will send an email to "${mailTo}" with subject "${mailSubject}". Proceed?`
        }
        confirmLabel={lang === 'ar' ? 'إرسال الآن' : 'Send Now'}
        onCancel={() => setConfirmSendOpen(false)}
        onConfirm={handleConfirmSendMail}
      />

      <ConfirmDialog
        isOpen={confirmCreateDocOpen}
        lang={lang}
        destructive={false}
        title={lang === 'ar' ? 'تأكيد إنشاء مستند Google Docs' : 'Confirm creating Google Doc'}
        description={
          lang === 'ar'
            ? `سيتم إنشاء مستند جديد في حساب Google Drive الخاص بك بعنوان "${newDocTitle}".`
            : `A new document titled "${newDocTitle}" will be created in your Google Drive.`
        }
        confirmLabel={lang === 'ar' ? 'إنشاء المستند' : 'Create Doc'}
        onCancel={() => setConfirmCreateDocOpen(false)}
        onConfirm={handleConfirmCreateDoc}
      />
    </main>
  );
}
