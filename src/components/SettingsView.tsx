import React, { useRef, useState } from 'react';
import { Check, Download, Moon, RotateCcw, Sun, Upload } from 'lucide-react';
import { SUBJECT_LIST } from '../data/defaultData';
import { ClassroomSettings } from '../types/classroom';

interface SettingsViewProps {
  settings: ClassroomSettings;
  onUpdateSettings: (next: ClassroomSettings) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => Promise<void>;
  onResetDefaults: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdateSettings,
  onExportBackup,
  onImportBackup,
  onResetDefaults,
}) => {
  const [form, setForm] = useState<ClassroomSettings>(settings);
  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings(form);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2200);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError(null);
    try {
      await onImportBackup(file);
    } catch {
      setImportError('تعذر استيراد الملف. تأكد من أنه ملف نسخة احتياطية صالح بصيغة JSON.');
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-6 dark:bg-slate-950">
      <div className="mx-auto max-w-3xl space-y-6">
        <form
          onSubmit={handleSave}
          className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                بيانات المدرسة والمرشد ومراقب الشعبة
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                تظهر هذه البيانات في الشاشة الرئيسية وسجل مراقب الشعبة
              </p>
            </div>

            {savedNotice && (
              <span className="flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                <Check className="h-4 w-4" />
                <span>تم الحفظ</span>
              </span>
            )}
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                اسم المدرسة
              </label>
              <input
                type="text"
                value={form.schoolName}
                onChange={(e) => setForm({ ...form, schoolName: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                الصف والشعبة
              </label>
              <input
                type="text"
                value={form.className}
                onChange={(e) => setForm({ ...form, className: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                اسم المرشد / المرشدة
              </label>
              <input
                type="text"
                value={form.advisorName}
                onChange={(e) => setForm({ ...form, advisorName: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                مراقب الشعبة
              </label>
              <input
                type="text"
                value={form.monitorName}
                onChange={(e) => setForm({ ...form, monitorName: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                مساعد المراقب
              </label>
              <input
                type="text"
                value={form.assistantMonitorName}
                onChange={(e) => setForm({ ...form, assistantMonitorName: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                العام الدراسي
              </label>
              <input
                type="text"
                value={form.academicYear}
                onChange={(e) => setForm({ ...form, academicYear: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                إعداد الطالب
              </label>
              <input
                type="text"
                value={form.creatorName}
                onChange={(e) => setForm({ ...form, creatorName: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                أسماء مدرسي المواد
              </div>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {SUBJECT_LIST.map((subject) => (
                  <div key={subject}>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      {subject}
                    </label>
                    <input
                      type="text"
                      value={form.subjectTeachers[subject] ?? ''}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          subjectTeachers: {
                            ...form.subjectTeachers,
                            [subject]: e.target.value,
                          },
                        })
                      }
                      placeholder={`اسم مدرس ${subject}`}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                هدف الدرس اليوم
              </label>
              <textarea
                rows={2}
                value={form.lessonObjective}
                onChange={(e) => setForm({ ...form, lessonObjective: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                الواجب المنزلي والتكليفات
              </label>
              <textarea
                rows={2}
                value={form.homeworkNote}
                onChange={(e) => setForm({ ...form, homeworkNote: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                مظهر الواجهة:
              </span>
              <button
                type="button"
                onClick={() => {
                  const nextTheme = form.theme === 'light' ? 'dark' : 'light';
                  const updated = { ...form, theme: nextTheme } as ClassroomSettings;
                  setForm(updated);
                  onUpdateSettings(updated);
                }}
                className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {form.theme === 'dark' ? (
                  <>
                    <Moon className="h-3.5 w-3.5" />
                    <span>الوضع الداكن</span>
                  </>
                ) : (
                  <>
                    <Sun className="h-3.5 w-3.5" />
                    <span>الوضع النهاري</span>
                  </>
                )}
              </button>
            </div>

            <button
              type="submit"
              className="rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
            >
              حفظ الإعدادات
            </button>
          </div>
        </form>

        {/* Backup & Reset */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            النسخ الاحتياطي وإدارة البيانات
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            يتم حفظ جميع الكتب، الشروحات، أسماء الطلبة، سجل المراقب، المقاعد، والجدول تلقائياً على هذا الجهاز.
          </p>

          {importError && (
            <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
              {importError}
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onExportBackup}
              className="flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Download className="h-4 w-4" />
              <span>تصدير بيانات الصف (JSON)</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Upload className="h-4 w-4" />
              <span>استيراد نسخة احتياطية</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleFileChange}
              className="hidden"
            />

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="flex min-h-[42px] items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
              >
                <RotateCcw className="h-4 w-4" />
                <span>استعادة البيانات الافتراضية</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetDefaults();
                    setConfirmReset(false);
                  }}
                  className="min-h-[42px] rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
                >
                  تأكيد الاستعادة
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
                >
                  تراجع
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
