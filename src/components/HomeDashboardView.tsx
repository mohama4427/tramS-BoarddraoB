import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  Check,
  ClipboardList,
  Clock,
  Download,
  Edit3,
  FileCode2,
  FileUp,
  GraduationCap,
  MonitorDown,
  PenTool,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react';
import { DAYS_LIST, SUBJECT_LIST } from '../data/defaultData';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  BehaviorLogEntry,
  BookItem,
  ClassroomSettings,
  DayKey,
  PeriodTime,
  ScheduleEntry,
  Student,
  WorkspaceTab,
} from '../types/classroom';
import { formatClock12h, formatTime12h } from '../utils/timeFormat';
import { downloadWindowsBatchInstaller } from '../utils/windowsInstaller';

interface HomeDashboardViewProps {
  settings: ClassroomSettings;
  onUpdateSettings: (next: ClassroomSettings) => void;
  onUpdateScheduleSlot: (entry: ScheduleEntry) => void;
  editMode: boolean;
  periods: PeriodTime[];
  schedule: ScheduleEntry[];
  students: Student[];
  behaviorLogs: BehaviorLogEntry[];
  customBooks: BookItem[];
  onOpenBoard: (bookId?: string) => void;
  onNavigateTab: (tab: WorkspaceTab) => void;
  onOpenDisruptions: () => void;
  onQuickUploadPdfForSubject: (files: File[], subjectName: string) => Promise<void>;
  onOpenWindowsInstall: () => void;
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export const HomeDashboardView: React.FC<HomeDashboardViewProps> = ({
  settings,
  onUpdateSettings,
  onUpdateScheduleSlot,
  editMode,
  periods,
  schedule,
  students,
  behaviorLogs,
  customBooks,
  onOpenBoard,
  onNavigateTab,
  onOpenDisruptions,
  onQuickUploadPdfForSubject,
  onOpenWindowsInstall,
}) => {
  const [now, setNow] = useState(() => new Date());
  const [uploadTargetSubject, setUploadTargetSubject] = useState<string>('');
  const [editingTeachersLocal, setEditingTeachersLocal] = useState(false);
  const [editingHomeworkPeriodId, setEditingHomeworkPeriodId] = useState<string | null>(null);
  const [homeworkDraft, setHomeworkDraft] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { isInstallable, isInstalled, isInsideIframe, install } = usePWAInstall();

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const liveInfo = useMemo(() => {
    const jsDay = now.getDay();
    const todayObj = DAYS_LIST.find((d) => d.jsDay === jsDay);
    const activeDayKey: DayKey = todayObj?.key ?? 'sun';
    const currentSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();

    let activePeriod: PeriodTime | null = null;
    let nextPeriod: PeriodTime | null = null;

    for (let i = 0; i < periods.length; i++) {
      const p = periods[i];
      const startSec = toMinutes(p.startTime) * 60;
      const endSec = toMinutes(p.endTime) * 60;
      if (currentSec >= startSec && currentSec < endSec) {
        activePeriod = p;
        nextPeriod = periods[i + 1] ?? null;
        break;
      }
      if (currentSec < startSec && !nextPeriod) {
        nextPeriod = p;
      }
    }

    const activeSlot =
      activePeriod && !activePeriod.isBreak
        ? schedule.find((s) => s.day === activeDayKey && s.periodId === activePeriod!.id)
        : null;

    const nextSlot =
      nextPeriod && !nextPeriod.isBreak
        ? schedule.find((s) => s.day === activeDayKey && s.periodId === nextPeriod!.id)
        : null;

    let remainingText = '';
    let progressPct = 0;
    if (activePeriod) {
      const startSec = toMinutes(activePeriod.startTime) * 60;
      const endSec = toMinutes(activePeriod.endTime) * 60;
      const remSec = Math.max(0, endSec - currentSec);
      const mins = Math.floor(remSec / 60);
      const secs = remSec % 60;
      remainingText = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
      progressPct = Math.min(
        100,
        Math.max(0, ((currentSec - startSec) / Math.max(1, endSec - startSec)) * 100)
      );
    }

    const todaySlots = periods.map((period) => {
      const entry = period.isBreak
        ? null
        : schedule.find((s) => s.day === activeDayKey && s.periodId === period.id) ?? null;
      return { period, entry };
    });

    const clock12 = formatClock12h(now);

    return {
      isWeekend: !todayObj,
      dayLabel: todayObj ? todayObj.label : 'عطلة نهاية الأسبوع (عرض جدول الأحد)',
      activeDayKey,
      activePeriod,
      activeSlot,
      nextPeriod,
      nextSlot,
      remainingText,
      progressPct,
      todaySlots,
      clockTime12: clock12.time,
      clockPeriod12: clock12.period,
      dateFormatted: now.toLocaleDateString('ar-IQ-u-nu-latn', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
    };
  }, [now, periods, schedule]);

  const presentCount = students.filter((s) => s.attendance === 'present').length;
  const lateCount = students.filter((s) => s.attendance === 'late').length;
  const absentCount = students.filter((s) => s.attendance === 'absent' || s.attendance === 'excused').length;

  const pdfBooks = useMemo(() => customBooks.filter((b) => b.kind === 'pdf'), [customBooks]);

  const getBooksForSubject = (subject?: string) => {
    if (!subject || subject === '—') return [];
    const norm = subject.trim();
    return pdfBooks.filter((b) => b.subject.trim() === norm);
  };

  const getTeacherForSubject = (subject?: string, slotTeacher?: string) => {
    if (slotTeacher && slotTeacher.trim()) return slotTeacher.trim();
    if (!subject || subject === '—') return '';
    return settings.subjectTeachers[subject.trim()]?.trim() ?? '';
  };

  const triggerSubjectPdfUpload = (subjectName: string) => {
    setUploadTargetSubject(subjectName);
    fileInputRef.current?.click();
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
    await onQuickUploadPdfForSubject(files, uploadTargetSubject);
  };

  const isEditingTeachers = editMode || editingTeachersLocal;
  const activeTeacher = getTeacherForSubject(
    liveInfo.activeSlot?.subject,
    liveInfo.activeSlot?.teacher
  );
  const nextTeacher = getTeacherForSubject(
    liveInfo.nextSlot?.subject,
    liveInfo.nextSlot?.teacher
  );
  const greetingPrefix = now.getHours() < 12 ? 'صباح الخير' : 'مساء الخير';
  const welcomedTeacher = activeTeacher || nextTeacher;

  const handleSaveLessonHomework = (
    periodId: string,
    subjectName: string,
    existingEntry: ScheduleEntry | null
  ) => {
    onUpdateScheduleSlot({
      day: liveInfo.activeDayKey,
      periodId,
      subject: existingEntry?.subject ?? subjectName,
      teacher: existingEntry?.teacher ?? '',
      room: existingEntry?.room ?? 'الثالث أ',
      homework: homeworkDraft.trim(),
    });
    setEditingHomeworkPeriodId(null);
    setHomeworkDraft('');
  };

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-6 dark:bg-slate-950">
      <div className="mx-auto max-w-[1360px] space-y-6">
        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf,.pdf"
          multiple
          onChange={handleFileSelected}
          className="hidden"
        />

        {/* Teacher Welcome Banner */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-teal-200 bg-gradient-to-l from-teal-700 to-teal-800 px-6 py-4 text-white shadow-sm dark:border-teal-900 dark:from-teal-900 dark:to-slate-900">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15">
              <Sparkles className="h-5 w-5 text-amber-300" />
            </div>
            <div>
              <h1 className="font-display text-lg font-bold sm:text-xl">
                {welcomedTeacher
                  ? `${greetingPrefix}، أهلاً وسهلاً بك أستاذ ${welcomedTeacher}`
                  : `${greetingPrefix}، أهلاً وسهلاً بالمدرس الفاضل في صفنا الذكي`}
              </h1>
              <p className="mt-0.5 text-xs text-teal-100 sm:text-sm">
                مرحباً بك في {settings.schoolName} ({settings.className}) — نتمنى لك درساً موفقاً ومثمراً مع طلبتنا الأعزاء.
              </p>
            </div>
          </div>

          <div className="text-xs font-semibold text-teal-100">
            إعداد الطالب: {settings.creatorName}
          </div>
        </div>

        {/* Top Hero: 12-Hour Clock, Active Lesson Countdown, Leadership & Creator Credit */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-start justify-between gap-6">
              <div>
                <div className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                  {settings.schoolName} · {settings.className} · إعداد الطالب: {settings.creatorName}
                </div>
                <div className="mt-2 flex flex-wrap items-baseline gap-3">
                  <span className="font-mono-tabular text-5xl font-bold tracking-tight text-slate-900 sm:text-6xl dark:text-white">
                    {liveInfo.clockTime12}
                  </span>
                  <span className="font-display text-2xl font-bold text-teal-700 dark:text-teal-400">
                    {liveInfo.clockPeriod12}
                  </span>
                </div>
                <div className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                  {liveInfo.dateFormatted}
                </div>
              </div>

              {/* Active Period Remaining Time Box (12h AM/PM) */}
              <div className="min-w-[270px] rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/60">
                {liveInfo.activePeriod ? (
                  <>
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>{liveInfo.activePeriod.label}</span>
                      <span className="font-mono-tabular">
                        {formatTime12h(liveInfo.activePeriod.startTime)} –{' '}
                        {formatTime12h(liveInfo.activePeriod.endTime)}
                      </span>
                    </div>
                    <div className="mt-1.5 font-display text-2xl font-bold text-teal-700 dark:text-teal-400">
                      {liveInfo.activePeriod.isBreak
                        ? 'وقت الاستراحة'
                        : liveInfo.activeSlot?.subject ?? 'حصة دراسية'}
                    </div>
                    {activeTeacher && !liveInfo.activePeriod.isBreak && (
                      <div className="mt-0.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                        المدرس: {activeTeacher}
                      </div>
                    )}
                    {liveInfo.activeSlot?.homework?.trim() && !liveInfo.activePeriod.isBreak && (
                      <div className="mt-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                        <strong>الواجب:</strong> {liveInfo.activeSlot.homework}
                      </div>
                    )}
                    <div className="mt-3 flex items-baseline justify-between">
                      <span className="text-xs text-slate-600 dark:text-slate-300">
                        المتبقي من الدرس:
                      </span>
                      <span className="font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white">
                        {liveInfo.remainingText}
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                      <div
                        className="h-full rounded-full bg-teal-600 transition-all duration-500"
                        style={{ width: `${liveInfo.progressPct}%` }}
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <Clock className="h-3.5 w-3.5" />
                      <span>الوضع الحالي</span>
                    </div>
                    <div className="mt-1.5 font-display text-xl font-bold text-slate-900 dark:text-white">
                      {liveInfo.isWeekend ? 'عطلة رسمية' : 'خارج أوقات الحصص'}
                    </div>
                    {liveInfo.nextPeriod && (
                      <div className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                        الدرس القادم: {liveInfo.nextSlot?.subject ?? liveInfo.nextPeriod.label} (
                        {formatTime12h(liveInfo.nextPeriod.startTime)})
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Bottom Actions inside Hero */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4 dark:border-slate-800">
              <div className="flex flex-col gap-1 text-xs text-slate-600 dark:text-slate-300">
                <span>
                  <strong className="text-slate-900 dark:text-white">المرشد:</strong>{' '}
                  {settings.advisorName} ·{' '}
                  <strong className="text-slate-900 dark:text-white">المراقب:</strong>{' '}
                  {settings.monitorName} ·{' '}
                  <strong className="text-slate-900 dark:text-white">مساعد المراقب:</strong>{' '}
                  {settings.assistantMonitorName}
                </span>
                <span>
                  <strong className="text-slate-900 dark:text-white">الهدف:</strong>{' '}
                  {settings.lessonObjective}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenBoard()}
                  className="flex min-h-[44px] items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
                >
                  <PenTool className="h-4 w-4" />
                  <span>فتح السبورة الكاملة</span>
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Attendance Quick Stats + Direct Windows EXE Download */}
          <div className="flex flex-col justify-between gap-4 lg:col-span-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  ملخص الطلبة والحضور
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigateTab('students')}
                  className="text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
                >
                  عرض القائمة ({students.length})
                </button>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 dark:border-emerald-900 dark:bg-emerald-950/30">
                  <div className="font-mono-tabular text-2xl font-bold text-emerald-700 dark:text-emerald-400">
                    {presentCount}
                  </div>
                  <div className="mt-0.5 text-xs font-medium text-emerald-800 dark:text-emerald-300">
                    حاضر
                  </div>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 dark:border-amber-900 dark:bg-amber-950/30">
                  <div className="font-mono-tabular text-2xl font-bold text-amber-700 dark:text-amber-400">
                    {lateCount}
                  </div>
                  <div className="mt-0.5 text-xs font-medium text-amber-800 dark:text-amber-300">
                    متأخر
                  </div>
                </div>
                <div className="rounded-xl border border-red-200 bg-red-50/70 p-3 dark:border-red-900 dark:bg-red-950/30">
                  <div className="font-mono-tabular text-2xl font-bold text-red-700 dark:text-red-400">
                    {absentCount}
                  </div>
                  <div className="mt-0.5 text-xs font-medium text-red-800 dark:text-red-300">
                    غائب
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onOpenDisruptions}
                  className="flex w-full min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-orange-200 bg-orange-50 px-3 py-2 text-xs font-bold text-orange-800 transition-colors hover:bg-orange-100 dark:border-orange-900/60 dark:bg-orange-950/30 dark:text-orange-300"
                >
                  <ShieldAlert className="h-4 w-4" />
                  <span>قائمة المشاغبين — مراقب الشعبة ({behaviorLogs.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('seating')}
                  className="flex flex-1 min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Users className="h-4 w-4" />
                  <span>أماكن الجلوس</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('schedule')}
                  className="flex flex-1 min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <CalendarDays className="h-4 w-4" />
                  <span>الجدول الأسبوعي</span>
                </button>
              </div>
            </div>

            {/* Direct Windows App & Installer Card */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    تثبيت البرنامج على نظام ويندوز
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    {isInstalled
                      ? 'البرنامج مثبّت ويعمل حالياً كبرنامج ويندوز مستقل بأيقونة خاصة.'
                      : 'ثبّت البرنامج بأيقونة على سطح المكتب وقائمة ابدأ ليعمل بنافذة مستقلة مثل أي تطبيق ويندوز.'}
                  </p>
                </div>
                <MonitorDown className="h-5 w-5 shrink-0 text-teal-700 dark:text-teal-400" />
              </div>

              <div className="mt-4 space-y-2">
                {!isInstalled && isInstallable && (
                  <button
                    type="button"
                    onClick={install}
                    className="flex w-full min-h-[40px] items-center justify-center gap-2 rounded-lg bg-teal-700 px-3 py-2 text-xs font-bold text-white hover:bg-teal-800"
                  >
                    <Download className="h-4 w-4" />
                    <span>تثبيت فوري كبرنامج ويندوز (Offline)</span>
                  </button>
                )}

                {!isInstalled && !isInstallable && isInsideIframe && (
                  <button
                    type="button"
                    onClick={onOpenWindowsInstall}
                    className="flex w-full min-h-[40px] items-center justify-center gap-2 rounded-lg bg-teal-700 px-3 py-2 text-xs font-bold text-white hover:bg-teal-800"
                  >
                    <MonitorDown className="h-4 w-4" />
                    <span>فتح التثبيت الرسمي على ويندوز</span>
                  </button>
                )}

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={downloadWindowsBatchInstaller}
                    className="flex flex-1 min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800 dark:bg-teal-600 dark:hover:bg-teal-500"
                  >
                    <Download className="h-4 w-4" />
                    <span>تنزيل تثبيت_السبورة_الذكية.bat</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenWindowsInstall}
                    className="flex flex-1 min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <FileCode2 className="h-4 w-4" />
                    <span>حزمة أوفلاين / EXE</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Today's Lessons with Linked Books & Teachers */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                جدول دروس اليوم ({liveInfo.dayLabel}) والكتب المرتبطة بكل مادة
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                اضغط على الكتاب لفتحه والكتابة عليه مباشرة، أو أضف كتاب PDF خاص بأي مادة
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
            {liveInfo.todaySlots.map(({ period, entry }) => {
              const isCurrent = liveInfo.activePeriod?.id === period.id;

              if (period.isBreak) {
                return (
                  <div
                    key={period.id}
                    className={`flex flex-col justify-between rounded-xl border p-4 ${
                      isCurrent
                        ? 'border-amber-500 bg-amber-50 dark:border-amber-500 dark:bg-amber-950/40'
                        : 'border-amber-200/80 bg-amber-50/40 dark:border-amber-900/50 dark:bg-amber-950/20'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-amber-800 dark:text-amber-300">
                      <span className="font-bold">{period.label}</span>
                      <span className="font-mono-tabular">
                        {formatTime12h(period.startTime)} – {formatTime12h(period.endTime)}
                      </span>
                    </div>
                    <div className="mt-3 font-display text-base font-bold text-amber-900 dark:text-amber-200">
                      استراحة الطلاب
                    </div>
                    <div className="mt-2 text-xs text-amber-700 dark:text-amber-400">
                      {isCurrent ? `متبقي ${liveInfo.remainingText}` : 'استراحة بين الدروس'}
                    </div>
                  </div>
                );
              }

              const subjectName = entry?.subject ?? '—';
              const subjectBooks = getBooksForSubject(subjectName);
              const teacherName = getTeacherForSubject(subjectName, entry?.teacher);

              return (
                <div
                  key={period.id}
                  className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${
                    isCurrent
                      ? 'border-teal-600 bg-teal-50/70 dark:border-teal-500 dark:bg-teal-950/40'
                      : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold">
                        {period.label} {isCurrent ? '· الآن' : ''}
                      </span>
                      <span className="font-mono-tabular">
                        {formatTime12h(period.startTime)} – {formatTime12h(period.endTime)}
                      </span>
                    </div>
                    <div className="mt-2 font-display text-lg font-bold text-slate-900 dark:text-white">
                      {subjectName}
                    </div>
                    {subjectName !== '—' && (
                      <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                        {teacherName ? `المدرس: ${teacherName}` : 'المدرس: لم يُحدد بعد'}
                      </div>
                    )}

                    {/* Per-Lesson Homework Section */}
                    {subjectName !== '—' && (
                      <div className="mt-2.5">
                        {editingHomeworkPeriodId === period.id ? (
                          <div className="space-y-1.5 rounded-lg border border-amber-300 bg-amber-50/60 p-2 dark:border-amber-800 dark:bg-amber-950/30">
                            <input
                              autoFocus
                              type="text"
                              value={homeworkDraft}
                              onChange={(e) => setHomeworkDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  handleSaveLessonHomework(period.id, subjectName, entry);
                                }
                                if (e.key === 'Escape') {
                                  setEditingHomeworkPeriodId(null);
                                }
                              }}
                              placeholder="اكتب واجب هذا الدرس..."
                              className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                            />
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingHomeworkPeriodId(null)}
                                className="rounded px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-200/60 dark:text-slate-300"
                              >
                                إلغاء
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleSaveLessonHomework(period.id, subjectName, entry)
                                }
                                className="rounded bg-teal-700 px-2.5 py-0.5 text-[11px] font-semibold text-white hover:bg-teal-800"
                              >
                                حفظ
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="rounded-lg border border-amber-200/80 bg-amber-50/50 px-2.5 py-1.5 dark:border-amber-900/50 dark:bg-amber-950/20">
                            <div className="flex items-center justify-between gap-2">
                              <span className="flex items-center gap-1 text-[11px] font-bold text-amber-900 dark:text-amber-300">
                                <ClipboardList className="h-3 w-3" />
                                <span>الواجب</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingHomeworkPeriodId(period.id);
                                  setHomeworkDraft(entry?.homework ?? '');
                                }}
                                className="text-[11px] font-semibold text-teal-700 hover:underline dark:text-teal-400"
                              >
                                {entry?.homework?.trim() ? 'تعديل' : '+ إضافة واجب'}
                              </button>
                            </div>
                            <div className="mt-0.5 text-xs text-slate-700 dark:text-slate-200">
                              {entry?.homework?.trim() ? (
                                entry.homework
                              ) : (
                                <span className="text-[11px] text-slate-400">
                                  لا يوجد واجب مسجل لهذا الدرس
                                </span>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Subject Books */}
                  <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                    {subjectBooks.length > 0 &&
                      subjectBooks.map((book) => (
                        <button
                          key={book.id}
                          type="button"
                          onClick={() => onOpenBoard(book.id)}
                          className="flex w-full items-center justify-between gap-2 rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 dark:bg-teal-600"
                        >
                          <span className="flex items-center gap-1.5 truncate">
                            <BookOpen className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">{book.title}</span>
                          </span>
                          <span className="shrink-0 text-[11px] opacity-90">فتح</span>
                        </button>
                      ))}

                    {subjectName !== '—' && (
                      <button
                        type="button"
                        onClick={() => triggerSubjectPdfUpload(subjectName)}
                        className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:border-teal-600 hover:text-teal-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300"
                      >
                        <FileUp className="h-3.5 w-3.5" />
                        <span>
                          {subjectBooks.length > 0
                            ? `إضافة كتاب PDF آخر (${subjectBooks.length})`
                            : `إضافة كتاب PDF لـ ${subjectName}`}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Subject Teachers Directory Directly on Home Screen */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <GraduationCap className="h-5 w-5 text-teal-700 dark:text-teal-400" />
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  أسماء مدرسي المواد — الصف الثالث (أ)
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  يظهر اسم المدرس تلقائياً داخل جدول الحصص والواجهة الرئيسية
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setEditingTeachersLocal((v) => !v)}
              className={`flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-bold transition-colors ${
                isEditingTeachers
                  ? 'border-teal-700 bg-teal-700 text-white hover:bg-teal-800'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              {isEditingTeachers ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>حفظ أسماء المدرسين</span>
                </>
              ) : (
                <>
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>تعديل أسماء المدرسين</span>
                </>
              )}
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {SUBJECT_LIST.map((subject) => {
              const assignedTeacher = settings.subjectTeachers[subject] ?? '';
              return (
                <div
                  key={subject}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <div className="text-xs font-bold text-teal-700 dark:text-teal-400">
                    {subject}
                  </div>
                  {isEditingTeachers ? (
                    <input
                      type="text"
                      value={assignedTeacher}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          subjectTeachers: {
                            ...settings.subjectTeachers,
                            [subject]: e.target.value,
                          },
                        })
                      }
                      placeholder="اكتب اسم المدرس..."
                      className="mt-2 w-full rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 outline-none focus:border-teal-600 dark:border-amber-700 dark:bg-slate-900 dark:text-white"
                    />
                  ) : (
                    <div className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                      {assignedTeacher.trim() ? (
                        assignedTeacher
                      ) : (
                        <span className="text-xs font-normal text-slate-400">غير محدد</span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer Attribution */}
        <footer className="pb-2 text-center text-xs font-medium text-slate-500 dark:text-slate-400">
          {settings.schoolName} · {settings.className} · إعداد الطالب: {settings.creatorName}
        </footer>
      </div>
    </div>
  );
};
