import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileCode2,
  FolderCog,
  Laptop,
  MonitorDown,
  X,
} from 'lucide-react';
import { BrowserHint } from '../hooks/usePWAInstall';
import {
  downloadOfflineHtmlBundle,
  downloadWindowsBatchInstaller,
} from '../utils/windowsInstaller';

interface WindowsInstallModalProps {
  open: boolean;
  onClose: () => void;
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  isInsideIframe: boolean;
  browserHint: BrowserHint;
  onInstallNative: () => Promise<boolean>;
}

export function downloadExeBuilderScript(): void {
  const batContent = [
    '@echo off',
    'echo ==========================================================',
    'echo  Building Windows EXE for Smartboard Kirkuk 3A',
    'echo ==========================================================',
    'call npm install',
    'if errorlevel 1 goto err',
    'call npm run build',
    'if errorlevel 1 goto err',
    'call npx electron-builder --win --x64',
    'if errorlevel 1 goto err',
    'echo.',
    'echo Done! Check the "dist" folder for the Windows .exe installer.',
    'pause',
    'exit /b',
    ':err',
    'echo Build failed. Make sure Node.js is installed.',
    'pause',
    '',
  ].join('\r\n');

  const blob = new Blob([batContent], { type: 'application/x-msdownload' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'build-windows-exe.bat';
  link.click();
  URL.revokeObjectURL(url);
}

export const WindowsInstallModal: React.FC<WindowsInstallModalProps> = ({
  open,
  onClose,
  isInstallable,
  isInstalled,
  isIOS,
  isInsideIframe,
  browserHint,
  onInstallNative,
}) => {
  const [bundleStatus, setBundleStatus] = useState<'idle' | 'downloading' | 'ok' | 'dev_mode' | 'error'>('idle');

  if (!open) return null;

  const standaloneUrl = typeof window !== 'undefined' ? window.location.href : '/';

  const handleDownloadOfflineBundle = async () => {
    setBundleStatus('downloading');
    const result = await downloadOfflineHtmlBundle();
    setBundleStatus(result);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-400">
              <MonitorDown className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                تثبيت البرنامج المستقل على Windows 11 (بدون إنترنت 100%)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                تثبيت محلي في <span dir="ltr" className="font-mono-tabular font-semibold">C:\SmartboardApp</span> بوضع ملء الشاشة المستقل (--app)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-4 text-sm text-slate-700 dark:text-slate-300">
          {isInstalled && (
            <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
              <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <div>
                <div className="font-bold">البرنامج يعمل حالياً كبرنامج ويندوز مستقل!</div>
                <p className="mt-0.5 text-xs">
                  جميع الخطوط ومكتبة الكتب PDF مدمجة محلياً وتعمل بدون الحاجة للاتصال بالإنترنت.
                </p>
              </div>
            </div>
          )}

          {/* Method 1: Offline Single Bundle + Windows 11 C:\SmartboardApp Installer */}
          <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-4 dark:border-teal-900 dark:bg-teal-950/40">
            <div className="flex items-center gap-2 font-bold text-teal-900 dark:text-teal-300">
              <FolderCog className="h-4 w-4" />
              <span>الطريقة الأولى: التثبيت المحلي الدائم في C:\SmartboardApp (أوفلاين 100%)</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed">
              يقوم المثبّت <code className="font-mono-tabular font-bold">تثبيت_السبورة_الذكية.bat</code> بنسخ الحزمة المدمجة محلياً إلى{' '}
              <code dir="ltr" className="font-mono-tabular font-bold">C:\SmartboardApp</code> وإنشاء أيقونة البرنامج على{' '}
              <strong>سطح المكتب</strong> وفي <strong>قائمة ابدأ</strong> ليفتح فوراً بملء الشاشة بدون شريط متصفح وبدون إنترنت.
            </p>

            <div className="mt-3 space-y-2">
              <button
                type="button"
                onClick={handleDownloadOfflineBundle}
                disabled={bundleStatus === 'downloading'}
                className="flex w-full min-h-[40px] items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-teal-800 disabled:opacity-60"
              >
                <Download className="h-4 w-4" />
                <span>
                  {bundleStatus === 'downloading'
                    ? 'جاري تجهيز الحزمة المدمجة...'
                    : '١. تنزيل الحزمة المدمجة أوفلاين (SmartboardApp-Offline.html)'}
                </span>
              </button>

              <button
                type="button"
                onClick={downloadWindowsBatchInstaller}
                className="flex w-full min-h-[40px] items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700"
              >
                <Download className="h-4 w-4" />
                <span>٢. تنزيل ملف التثبيت الرئيسي (تثبيت_السبورة_الذكية.bat)</span>
              </button>
            </div>

            {bundleStatus === 'ok' && (
              <p className="mt-2.5 rounded-lg bg-emerald-100/80 px-3 py-2 text-xs font-medium text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200">
                تم تنزيل الحزمة المدمجة! ضع الملفين في نفس المجلد (مثل التنزيلات) ثم شغّل{' '}
                <code className="font-mono-tabular font-bold">تثبيت_السبورة_الذكية.bat</code>.
              </p>
            )}

            {bundleStatus === 'dev_mode' && (
              <p className="mt-2.5 rounded-lg bg-amber-100/90 px-3 py-2 text-xs font-medium text-amber-950 dark:bg-amber-950/60 dark:text-amber-200">
                أنت الآن في وضع التطوير الحي؛ لتنزيل الحزمة المدمجة من المتصفح افتح الرابط المنشور للتطبيق، أو نزّل مجلد المشروع وشغّل{' '}
                <code className="font-mono-tabular font-bold">تثبيت_السبورة_الذكية.bat</code> الموجود داخله ليقوم بالبناء والتثبيت تلقائياً في{' '}
                <code dir="ltr" className="font-mono-tabular">C:\SmartboardApp</code>.
              </p>
            )}

            {bundleStatus === 'error' && (
              <p className="mt-2.5 rounded-lg bg-red-100 px-3 py-2 text-xs font-medium text-red-900 dark:bg-red-950/60 dark:text-red-200">
                تعذر تنزيل الحزمة من المتصفح. يمكنك تشغيل{' '}
                <code className="font-mono-tabular font-bold">تثبيت_السبورة_الذكية.bat</code> مباشرة من مجلد المشروع.
              </p>
            )}
          </div>

          {/* Method 2: Native Edge / Chrome Desktop App Install */}
          {!isInstalled && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/60">
              <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                <Laptop className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                <span>الطريقة الثانية: التثبيت السريع عبر Edge / Chrome (يعمل أوفلاين)</span>
              </div>

              {isInstallable ? (
                <>
                  <p className="mt-1.5 text-xs leading-relaxed">
                    اضغط الزر أدناه لتثبيت البرنامج فوراً في Windows 11 مع اختصار على سطح المكتب وقائمة ابدأ:
                  </p>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await onInstallNative();
                      if (ok) onClose();
                    }}
                    className="mt-3 flex w-full min-h-[40px] items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-teal-800"
                  >
                    <Download className="h-4 w-4" />
                    <span>تثبيت البرنامج على ويندوز الآن</span>
                  </button>
                </>
              ) : isInsideIframe ? (
                <>
                  <p className="mt-1.5 text-xs leading-relaxed">
                    افتح البرنامج في نافذة مستقلة خارج إطار المعاينة لتفعيل التثبيت الفوري في Edge أو Chrome:
                  </p>
                  <a
                    href={standaloneUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 flex w-full min-h-[40px] items-center justify-center gap-2 rounded-lg border border-teal-700 bg-white px-4 py-2 text-xs font-bold text-teal-800 transition-colors hover:bg-teal-50 dark:border-teal-600 dark:bg-slate-900 dark:text-teal-300"
                  >
                    <ExternalLink className="h-4 w-4" />
                    <span>فتح في نافذة مستقلة للتثبيت</span>
                  </a>
                </>
              ) : isIOS ? (
                <p className="mt-2 text-xs leading-relaxed">
                  على iPhone / iPad: اضغط زر <strong>المشاركة (Share)</strong> ثم{' '}
                  <strong>إضافة إلى الشاشة الرئيسية</strong>.
                </p>
              ) : (
                <div className="mt-2 text-xs leading-relaxed">
                  {browserHint === 'edge' ? (
                    <p>
                      في <strong>Microsoft Edge</strong>: اضغط قائمة <strong>⋯</strong> ←{' '}
                      <strong>التطبيقات (Apps)</strong> ← <strong>تثبيت هذا الموقع كتطبيق</strong>.
                    </p>
                  ) : (
                    <p>
                      في <strong>Google Chrome / Edge</strong>: اضغط أيقونة التثبيت في شريط العنوان أو القائمة{' '}
                      <strong>⋮</strong> ← <strong>تثبيت الصفحة كتطبيق</strong>.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Method 3: Collapsible Electron .EXE Builder */}
          <details className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs dark:border-slate-800 dark:bg-slate-900">
            <summary className="flex cursor-pointer items-center gap-2 font-bold text-slate-700 dark:text-slate-200">
              <FileCode2 className="h-4 w-4 text-slate-500" />
              <span>خيار متقدم: بناء ملف تثبيت .EXE مستقل (Electron)</span>
            </summary>
            <div className="mt-3 space-y-2.5 text-slate-600 dark:text-slate-300">
              <p className="leading-relaxed">
                من مجلد المشروع على حاسوب فيه Node.js يمكنك بناء ملف <code className="font-mono-tabular font-bold">.exe</code> مباشرة:
              </p>
              <button
                type="button"
                onClick={downloadExeBuilderScript}
                className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <Download className="h-3.5 w-3.5" />
                <span>تنزيل build-windows-exe.bat</span>
              </button>
              <pre
                dir="ltr"
                className="overflow-x-auto rounded-lg bg-slate-900 p-3 text-left font-mono-tabular text-xs text-teal-300"
              >
{`npm install
npm run build
npx electron-builder --win --x64`}
              </pre>
            </div>
          </details>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-slate-700"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
};
