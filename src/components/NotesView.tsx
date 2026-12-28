import { useState, type FormEvent } from 'react';
import {
  Check,
  CheckSquare,
  ChevronDown,
  Copy,
  ExternalLink,
  Pin,
  Plus,
  Square,
  Trash2,
} from 'lucide-react';
import { NoteChecklistItem, StoreNote } from '../types/commerce';
import { COPY, Language } from '../i18n/translations';
import { formatNoteForGoogleKeep } from '../utils/commerce';
import { ConfirmDialog } from './ConfirmDialog';
import { GoogleSignInButton } from './GoogleSignInButton';
import type { User } from 'firebase/auth';

interface NotesViewProps {
  notes: StoreNote[];
  user: User | null;
  lang: Language;
  embedded?: boolean;
  onSignIn: () => void;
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

const NOTE_CATEGORY_LABELS_I18N: Record<Language, Record<StoreNote['category'] | 'all', string>> = {
  ar: {
    all: 'الكل',
    shopping: 'قوائم التسوق',
    orders: 'تذكيرات الطلبات',
    suppliers: 'الموردين',
    general: 'عام',
  },
  en: {
    all: 'All',
    shopping: 'Shopping Lists',
    orders: 'Order Reminders',
    suppliers: 'Suppliers',
    general: 'General',
  },
};

export function NotesView({
  notes,
  user,
  lang,
  embedded = false,
  onSignIn,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onNotify,
}: NotesViewProps) {
  const [filterCat, setFilterCat] = useState<StoreNote['category'] | 'all'>('all');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<StoreNote['category']>('shopping');
  const [checklistText, setChecklistText] = useState('');
  const [newItemInputs, setNewItemInputs] = useState<Record<string, string>>({});
  const [deleteTarget, setDeleteTarget] = useState<StoreNote | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const t = COPY[lang];
  const catLabels = NOTE_CATEGORY_LABELS_I18N[lang];
  const visibleNotes = notes.filter((n) => filterCat === 'all' || n.category === filterCat);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      onNotify(lang === 'ar' ? 'أدخل عنواناً للملاحظة أولاً.' : 'Please enter a note title first.');
      return;
    }
    const checklist: NoteChecklistItem[] = checklistText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((text, idx) => ({
        id: `chk-${Date.now()}-${idx}`,
        text,
        checked: false,
      }));

    await onCreateNote({
      title: title.trim(),
      body: body.trim(),
      checklist,
      category,
      pinned: false,
    });
    setTitle('');
    setBody('');
    setChecklistText('');
    onNotify(lang === 'ar' ? 'تم حفظ الملاحظة بنجاح.' : 'Note saved successfully.');
  };

  const handleToggleChecklistItem = async (note: StoreNote, itemId: string) => {
    const updated = note.checklist.map((item) =>
      item.id === itemId ? { ...item, checked: !item.checked } : item,
    );
    await onUpdateNote(note.id, { checklist: updated });
  };

  const handleAddChecklistItem = async (note: StoreNote) => {
    const text = (newItemInputs[note.id] || '').trim();
    if (!text) return;
    const updated: NoteChecklistItem[] = [
      ...note.checklist,
      { id: `chk-${Date.now()}`, text, checked: false },
    ];
    await onUpdateNote(note.id, { checklist: updated });
    setNewItemInputs((prev) => ({ ...prev, [note.id]: '' }));
  };

  const handleCopyForKeep = async (note: StoreNote) => {
    const formatted = formatNoteForGoogleKeep(note);
    try {
      await navigator.clipboard.writeText(formatted);
      setCopiedId(note.id);
      onNotify(
        lang === 'ar'
          ? 'تم نسخ الملاحظة بصيغة جاهزة للصق في Google Keep.'
          : 'Copied in a format ready to paste into Google Keep.',
      );
      setTimeout(() => setCopiedId((curr) => (curr === note.id ? null : curr)), 2000);
    } catch {
      onNotify(
        lang === 'ar'
          ? 'تعذر النسخ التلقائي. يمكنك تحديد النص ونسخه يدوياً.'
          : 'Auto-copy unavailable. Please select and copy manually.',
      );
    }
  };

  const content = (
    <div className={embedded ? 'space-y-6' : 'space-y-8 animate-enter'}>
      {!embedded ? (
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#dcdef2] dark:border-[#1d313b]">
          <div className="space-y-1">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#06071b] dark:text-[#e8f2f8]">
              {lang === 'ar' ? 'ملاحظات المتجر وقوائم التسوق' : 'Store Notes & Shopping Lists'}
            </h1>
            <p className="text-sm text-[#3e405e] dark:text-[#9bb5c4] max-w-[60ch]">
              {lang === 'ar' ? (
                <>
                  احفظ قوائم مشترياتك، تذكيرات الطلبات، وملاحظات الموردين مع إمكانية التصدير السريع
                  إلى <bdi>Google Keep</bdi>.
                </>
              ) : (
                'Save shopping lists, order reminders, and supplier notes with one-click export to Google Keep.'
              )}
            </p>
          </div>
          {!user ? (
            <GoogleSignInButton
              onClick={onSignIn}
              label={lang === 'ar' ? 'حفظ الملاحظات بحساب Google' : 'Sync notes with Google'}
            />
          ) : null}
        </div>
      ) : null}

      {/* Transparent Google Keep status & bridge note */}
      <section className="bg-[#eef0fb] dark:bg-[#0c181e] border border-[#dcdef2] dark:border-[#1d313b] rounded-3xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1 max-w-[65ch]">
          <h2 className="text-sm font-semibold text-[#06071b] dark:text-[#e8f2f8]">
            {lang === 'ar' ? (
              <>
                جسر التصدير إلى <bdi>Google Keep</bdi>
              </>
            ) : (
              'Export bridge to Google Keep'
            )}
          </h2>
          <p className="text-xs text-[#3e405e] dark:text-[#9bb5c4] leading-relaxed">
            {lang === 'ar' ? (
              <>
                واجهة المزامنة المباشرة مع <bdi>Google Keep</bdi> مخصصة حصراً لحسابات{' '}
                <bdi>Google Workspace</bdi> المؤسسية ولا تدعمها حسابات <bdi>Gmail</bdi> القياسية.
                تُحفظ جميع ملاحظاتك هنا بأمان، ويمكنك نسخ أي ملاحظة بضغطة واحدة ولصقها داخل{' '}
                <bdi>Google Keep</bdi> مباشرة.
              </>
            ) : (
              'Direct Google Keep API syncing is restricted to enterprise Google Workspace accounts. All your notes are saved safely here with one-click copy to paste straight into Google Keep.'
            )}
          </p>
        </div>

        <a
          href="https://keep.google.com/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-[#FFFFFF] dark:bg-[#050d10] border border-[#dcdef2] dark:border-[#1d313b] text-xs font-semibold text-[#06071b] dark:text-[#e8f2f8] hover:border-[#333bd5] dark:hover:border-[#96c8e0] transition-colors whitespace-nowrap shrink-0"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>{lang === 'ar' ? 'فتح Google Keep' : 'Open Google Keep'}</span>
        </a>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Create Note Form */}
        <form
          onSubmit={handleCreate}
          className="lg:col-span-5 surface-card-gradient border border-[#dcdef2] dark:border-[#1d313b] rounded-3xl p-5 sm:p-6 space-y-4"
        >
          <h3 className="font-display text-lg font-semibold text-[#06071b] dark:text-[#e8f2f8]">
            {lang === 'ar' ? 'إضافة ملاحظة جديدة' : 'Create New Note'}
          </h3>

          <div>
            <label
              htmlFor="note-title"
              className="block text-xs font-medium text-[#3e405e] dark:text-[#9bb5c4] mb-1"
            >
              {lang === 'ar' ? 'العنوان' : 'Title'}
            </label>
            <input
              id="note-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                lang === 'ar'
                  ? 'مثال: قائمة تجهيز طلبات نهاية الأسبوع'
                  : 'e.g. Weekend packing checklist'
              }
              className="w-full h-10 px-3 rounded-2xl border border-[#dcdef2] dark:border-[#1d313b] bg-[#f9fafe] dark:bg-[#050d10] text-sm text-[#06071b] dark:text-[#e8f2f8] placeholder:text-[#5c5f80] focus:border-[#333bd5] dark:focus:border-[#96c8e0] outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="note-category"
              className="block text-xs font-medium text-[#3e405e] dark:text-[#9bb5c4] mb-1"
            >
              {t.tableCategory}
            </label>
            <div className="relative">
              <select
                id="note-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as StoreNote['category'])}
                className={`w-full appearance-none h-10 rounded-2xl border border-[#dcdef2] dark:border-[#1d313b] bg-[#f9fafe] dark:bg-[#050d10] text-sm text-[#06071b] dark:text-[#e8f2f8] focus:border-[#333bd5] dark:focus:border-[#96c8e0] outline-none cursor-pointer ${
                  lang === 'ar' ? 'pr-3.5 pl-9' : 'pl-3.5 pr-9'
                }`}
              >
                <option value="shopping">{catLabels.shopping}</option>
                <option value="orders">{catLabels.orders}</option>
                <option value="suppliers">{catLabels.suppliers}</option>
                <option value="general">{catLabels.general}</option>
              </select>
              <ChevronDown
                aria-hidden="true"
                className={`w-4 h-4 text-[#3e405e] dark:text-[#9bb5c4] absolute top-1/2 -translate-y-1/2 pointer-events-none ${
                  lang === 'ar' ? 'left-3' : 'right-3'
                }`}
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="note-body"
              className="block text-xs font-medium text-[#3e405e] dark:text-[#9bb5c4] mb-1"
            >
              {lang === 'ar' ? 'تفاصيل الملاحظة' : 'Note details'}
            </label>
            <textarea
              id="note-body"
              rows={2}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={
                lang === 'ar'
                  ? 'اكتب ملاحظتك أو تفاصيل الطلب...'
                  : 'Write your note or order reminder...'
              }
              className="w-full p-3 rounded-2xl border border-[#dcdef2] dark:border-[#1d313b] bg-[#f9fafe] dark:bg-[#050d10] text-sm text-[#06071b] dark:text-[#e8f2f8] placeholder:text-[#5c5f80] focus:border-[#333bd5] dark:focus:border-[#96c8e0] outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="note-checklist"
              className="block text-xs font-medium text-[#3e405e] dark:text-[#9bb5c4] mb-1"
            >
              {lang === 'ar'
                ? 'عناصر قائمة المهام (عنصر في كل سطر)'
                : 'Checklist items (one per line)'}
            </label>
            <textarea
              id="note-checklist"
              rows={3}
              value={checklistText}
              onChange={(e) => setChecklistText(e.target.value)}
              placeholder={
                lang === 'ar'
                  ? 'شراء سماعة أثير\nمراجعة كود الخصم SALATY10'
                  : 'Order Aether Headphones\nApply promo code SALATY10'
              }
              className="w-full p-3 rounded-2xl border border-[#dcdef2] dark:border-[#1d313b] bg-[#f9fafe] dark:bg-[#050d10] text-xs text-[#06071b] dark:text-[#e8f2f8] placeholder:text-[#5c5f80] focus:border-[#333bd5] dark:focus:border-[#96c8e0] outline-none"
            />
          </div>

          <button
            type="submit"
            className="w-full h-11 rounded-full btn-gradient text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'ar' ? 'حفظ الملاحظة' : 'Save Note'}</span>
          </button>
        </form>

        {/* Notes List */}
        <div className="lg:col-span-7 space-y-5">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {(Object.keys(catLabels) as (StoreNote['category'] | 'all')[]).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilterCat(cat)}
                className={`px-3.5 py-1.5 rounded-2xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  filterCat === cat
                    ? 'btn-gradient'
                    : 'bg-[#eef0fb] dark:bg-[#0c181e] text-[#3e405e] dark:text-[#9bb5c4] hover:bg-[#dcdef2] dark:hover:bg-[#13232b]'
                }`}
              >
                {catLabels[cat]}
              </button>
            ))}
          </div>

          {visibleNotes.length === 0 ? (
            <div className="surface-card-gradient border border-[#dcdef2] dark:border-[#1d313b] rounded-3xl p-10 text-center text-sm text-[#3e405e] dark:text-[#9bb5c4]">
              {lang === 'ar'
                ? 'لا توجد ملاحظات في هذا التصنيف حالياً.'
                : 'No notes in this category yet.'}
            </div>
          ) : (
            <div className="space-y-4">
              {visibleNotes.map((note) => (
                <article
                  key={note.id}
                  className="surface-card-gradient border border-[#dcdef2] dark:border-[#1d313b] rounded-3xl p-5 space-y-3.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] text-[#3e405e] dark:text-[#9bb5c4] mb-1">
                        {catLabels[note.category]}
                        {note.pinned
                          ? lang === 'ar'
                            ? ' · مثبّتة'
                            : ' · Pinned'
                          : ''}
                      </p>
                      <h3
                        dir="auto"
                        className="font-display text-base font-bold text-[#06071b] dark:text-[#e8f2f8]"
                      >
                        {note.title}
                      </h3>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onUpdateNote(note.id, { pinned: !note.pinned })}
                        aria-label={
                          note.pinned
                            ? lang === 'ar'
                              ? `إلغاء تثبيت ${note.title}`
                              : `Unpin ${note.title}`
                            : lang === 'ar'
                              ? `تثبيت ${note.title}`
                              : `Pin ${note.title}`
                        }
                        className={`p-2 rounded-2xl transition-colors cursor-pointer ${
                          note.pinned
                            ? 'text-[#b5387b] dark:text-[#c894ec] bg-[#fce7f6] dark:bg-[#462888]/40'
                            : 'text-[#5c5f80] dark:text-[#9bb5c4] hover:bg-[#eef0fb] dark:hover:bg-[#050d10]'
                        }`}
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyForKeep(note)}
                        aria-label={
                          lang === 'ar'
                            ? `نسخ ${note.title} لـ Google Keep`
                            : `Copy ${note.title} for Google Keep`
                        }
                        className="p-2 rounded-2xl text-[#3e405e] dark:text-[#9bb5c4] hover:bg-[#eef0fb] dark:hover:bg-[#050d10] transition-colors cursor-pointer"
                      >
                        {copiedId === note.id ? (
                          <Check className="w-3.5 h-3.5 text-[#333bd5] dark:text-[#96c8e0]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(note)}
                        aria-label={
                          lang === 'ar' ? `حذف ${note.title}` : `Delete ${note.title}`
                        }
                        className="p-2 rounded-2xl text-[#5c5f80] dark:text-[#9bb5c4] hover:bg-[#FEE2E2] dark:hover:bg-[#7F1D1D]/40 hover:text-[#DC2626] dark:hover:text-[#FCA5A5] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {note.body ? (
                    <p
                      dir="auto"
                      className="text-sm text-[#3e405e] dark:text-[#e8f2f8] leading-relaxed whitespace-pre-line"
                    >
                      {note.body}
                    </p>
                  ) : null}

                  {note.checklist.length > 0 ? (
                    <ul className="space-y-2 pt-1">
                      {note.checklist.map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => handleToggleChecklistItem(note, item.id)}
                            className={`flex items-start gap-2 w-full group cursor-pointer ${
                              lang === 'ar' ? 'text-right' : 'text-left'
                            }`}
                          >
                            {item.checked ? (
                              <CheckSquare className="w-4 h-4 text-[#333bd5] dark:text-[#96c8e0] shrink-0 mt-0.5" />
                            ) : (
                              <Square className="w-4 h-4 text-[#5c5f80] dark:text-[#9bb5c4] group-hover:text-[#06071b] dark:group-hover:text-[#e8f2f8] shrink-0 mt-0.5" />
                            )}
                            <span
                              dir="auto"
                              className={`text-sm ${
                                item.checked
                                  ? 'line-through text-[#5c5f80] dark:text-[#6e8c9d]'
                                  : 'text-[#06071b] dark:text-[#e8f2f8]'
                              }`}
                            >
                              {item.text}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  <div className="pt-3 border-t border-[#dcdef2]/80 dark:border-[#1d313b]/80 flex gap-2">
                    <input
                      type="text"
                      aria-label={
                        lang === 'ar'
                          ? `إضافة عنصر جديد إلى ${note.title}`
                          : `Add item to ${note.title}`
                      }
                      value={newItemInputs[note.id] || ''}
                      onChange={(e) =>
                        setNewItemInputs((prev) => ({ ...prev, [note.id]: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddChecklistItem(note);
                        }
                      }}
                      placeholder={
                        lang === 'ar' ? 'أضف عنصراً للقائمة...' : 'Add checklist item...'
                      }
                      className="flex-1 h-9 px-3 rounded-2xl border border-[#dcdef2] dark:border-[#1d313b] bg-[#f9fafe] dark:bg-[#050d10] text-xs text-[#06071b] dark:text-[#e8f2f8] placeholder:text-[#5c5f80] outline-none focus:border-[#333bd5] dark:focus:border-[#96c8e0]"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddChecklistItem(note)}
                      className="px-3 h-9 rounded-2xl bg-[#eef0fb] dark:bg-[#050d10] text-[#06071b] dark:text-[#e8f2f8] text-xs font-semibold hover:bg-[#dcdef2] dark:hover:bg-[#13232b] border border-[#dcdef2] dark:border-[#1d313b] cursor-pointer"
                    >
                      {lang === 'ar' ? 'إضافة' : 'Add'}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        lang={lang}
        title={
          lang === 'ar'
            ? `حذف الملاحظة "${deleteTarget?.title || ''}"؟`
            : `Delete note "${deleteTarget?.title || ''}"?`
        }
        description={
          lang === 'ar'
            ? 'سيتم حذف هذه الملاحظة نهائياً من حسابك.'
            : 'This note will be permanently deleted.'
        }
        confirmLabel={lang === 'ar' ? 'حذف الملاحظة' : 'Delete Note'}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await onDeleteNote(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );

  if (embedded) return content;

  return (
    <main className="max-w-[1100px] mx-auto px-4 md:px-6 py-8 md:py-10">{content}</main>
  );
}
