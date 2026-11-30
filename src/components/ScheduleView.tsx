import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  Check,
  Clock,
  Edit3,
  FileUp,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { DAYS_LIST } from '../data/defaultData';
import { BookItem, DayKey, PeriodTime, ScheduleEntry } from '../types/classroom';
import { playTimerChime } from '../utils/sound';
import { formatClock12h, formatTime12h } from '../utils/timeFormat';

interface ScheduleViewProps {
  periods: PeriodTime[];
  schedule: ScheduleEntry[];
  customBooks: BookItem[];
  subjectTeachers?: Record<string, string>;
  editMode: boolean;
  onUpdateScheduleSlot: (entry: ScheduleEntry) => void;
  onUpdatePeriodTime: (period: PeriodTime) => void;
  onAddPeriod: (isBreak: boolean) => void;
  onDeletePeriod: (periodId: string) => void;
  onOpenBookOnBoard: (bookId: string) => void;
  onUploadPdfForSubject: (files: File[], subjectName: string) => Promise<void>;
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function formatTimerSeconds(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const ScheduleView: React.FC<ScheduleViewProps> = ({
  periods,
  schedule,
  customBooks,
  subjectTeachers = {},
  editMode,
  onUpdateScheduleSlot,
  onUpdatePeriodTime,
  onAddPeriod,
  onDeletePeriod,
  onOpenBookOnBoard,
  onUploadPdfForSubject,
}) => {
  const [now, setNow] = useState(() => new Date());

  // Classroom Activity Timer state
  const [timerDurationSec, setTimerDurationSec] = useState<number>(300);
  const [timerRemainingSec, setTimerRemainingSec] = useState<number>(300);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);
  const [timerFinished, setTimerFinished] = useState<boolean>(false);
  const [customMinutes, setCustomMinutes] = useState<string>('5');

  const [editingSlot, setEditingSlot] = useState<ScheduleEntry | null>(null);
  const [editingPeriod, setEditingPeriod] = useState<PeriodTime | null>(null);
  const [uploadSubject, setUploadSubject] = useState<string>('');
  const pdfInputRef = useRef<HTMLInputElement | null>(null);

  const pdfBooks = useMemo(
    () => customBooks.filter((b) => b.kind === 'pdf'),
    [customBooks]
  );

  const getBooksForSubject = (subject: string) => {
    const norm = subject.trim();
    if (!norm || norm === '—') return [];
    return pdfBooks.filter((b) => b.subject.trim() === norm);
  };

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerRemainingSec((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          setTimerFinished(true);
          playTimerChime();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const setPresetTimer = (minutes: number) => {
    const secs = minutes * 60;
    setTimerDurationSec(secs);
    setTimerRemainingSec(secs);
    setTimerRunning(false);
    setTimerFinished(false);
    setCustomMinutes(String(minutes));
  };

  const applyCustomTimer = () => {
    const mins = Math.max(1, Math.min(120, Number(customMinutes) || 1));
    setPresetTimer(mins);
  };

  const liveStatus = useMemo(() => {
    const jsDay = now.getDay();
    const todayObj = DAYS_LIST.find((d) => d.jsDay === jsDay);
    const todayKey: DayKey = todayObj?.key ?? 'sun';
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

    const activeEntry =
      activePeriod && !activePeriod.isBreak
        ? schedule.find((s) => s.day === todayKey && s.periodId === activePeriod!.id)
        : null;

    const nextEntry =
      nextPeriod && !nextPeriod.isBreak
        ? schedule.find((s) => s.day === todayKey && s.periodId === nextPeriod!.id)
        : null;

    let progressPct = 0;
    let remainingMin = 0;
    if (activePeriod) {
      const startSec = toMinutes(activePeriod.startTime) * 60;
      const endSec = toMinutes(activePeriod.endTime) * 60;
      const total = Math.max(1, endSec - startSec);
      progressPct = Math.min(100, Math.max(0, ((currentSec - startSec) / total) * 100));
      remainingMin = Math.ceil((endSec - currentSec) / 60);
    }

    const clock12 = formatClock12h(now);

    return {
      todayObj,
      todayKey,
      activePeriod,
      activeEntry,
      nextPeriod,
      nextEntry,
      progressPct,
      remainingMin,
      timeFormatted: `${clock12.time} ${clock12.period}`,
    };
  }, [now, periods, schedule]);

  const timerProgressPct =
    timerDurationSec > 0 ? Math.round(((timerDurationSec - timerRemainingSec) / timerDurationSec) * 100) : 0;

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-6 dark:bg-slate-950">
      <div className="mx-auto max-w-[1360px] space-y-6">
        <input
          ref={pdfInputRef}
          type="file"
          accept="application/pdf,.pdf"
          multiple
          onChange={async (e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = '';
            if (files.length > 0 && uploadSubject) {
              await onUploadPdfForSubject(files, uploadSubject);
            }
          }}
          className="hidden"
        />

        {/* Top Row: Live Period Tracker + Classroom Activity Timer */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  التوقيت المباشر والحصة الحالية
                </div>
                <div className="mt-1 font-mono-tabular text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {liveStatus.timeFormatted}
                </div>
                <div className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  {now.toLocaleDateString('ar-IQ-u-nu-latn', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </div>
              </div>

              <div className="text-left">
                {liveStatus.activePeriod ? (
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {liveStatus.activePeriod.label} · {formatTime12h(liveStatus.activePeriod.startTime)} – {formatTime12h(liveStatus.activePeriod.endTime)}
                    </div>
                    <div className="mt-1 font-display text-2xl font-bold text-teal-700 dark:text-teal-400">
                      {liveStatus.activePeriod.isBreak
                        ? 'وقت الاستراحة'
                        : liveStatus.activeEntry?.subject ?? 'درس دراسي'}
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">حالة الدوام</div>
                    <div className="mt-1 font-display text-xl font-bold text-slate-800 dark:text-slate-200">
                      خارج أوقات الدروس الرسمية
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-6 space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
              <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                <span>
                  {liveStatus.activePeriod
                    ? `متبقي على نهاية ${liveStatus.activePeriod.label}: ${liveStatus.remainingMin} دقيقة`
                    : 'اضغط على أي كتاب مرتبط بمادة لفتحه مباشرة على السبورة'}
                </span>
                {liveStatus.nextPeriod && (
                  <span>
                    القادم: {liveStatus.nextPeriod.label}
                    {liveStatus.nextEntry ? ` (${liveStatus.nextEntry.subject})` : ''} · {formatTime12h(liveStatus.nextPeriod.startTime)}
                  </span>
                )}
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-teal-600 transition-all duration-500"
                  style={{ width: `${liveStatus.progressPct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Timer className="h-5 w-5 text-teal-700 dark:text-teal-400" />
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  مؤقت النشاط الصفي
                </h2>
              </div>
              {timerFinished && (
                <span className="flex items-center gap-1 text-xs font-bold text-amber-700 dark:text-amber-400">
                  <Bell className="h-4 w-4" />
                  <span>انتهى الوقت!</span>
                </span>
              )}
            </div>

            <div className="my-4 flex items-center justify-between gap-4">
              <div
                className={`font-mono-tabular text-5xl font-bold tracking-tight ${
                  timerFinished
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-slate-900 dark:text-white'
                }`}
              >
                {formatTimerSeconds(timerRemainingSec)}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTimerFinished(false);
                    setTimerRunning((r) => !r);
                  }}
                  className="flex min-h-[44px] items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
                >
                  {timerRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  <span>{timerRunning ? 'إيقاف' : 'بدء'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTimerRunning(false);
                    setTimerFinished(false);
                    setTimerRemainingSec(timerDurationSec);
                  }}
                  title="إعادة ضبط المؤقت"
                  className="flex h-[44px] w-[44px] items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    timerFinished ? 'bg-amber-500' : 'bg-sky-600'
                  }`}
                  style={{ width: `${timerProgressPct}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {[1, 3, 5, 10, 15].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPresetTimer(m)}
                      className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      {m} د
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={customMinutes}
                    onChange={(e) => setCustomMinutes(e.target.value)}
                    aria-label="عدد الدقائق المخصص"
                    className="w-14 rounded-md border border-slate-300 bg-white px-2 py-1 text-center font-mono-tabular text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={applyCustomTimer}
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    ضبط
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Weekly Timetable Grid with Subject Books */}
        <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                جدول الدروس الأسبوعي والكتب الخاصة بكل مادة
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                اضغط على زر الكتاب تحت أي مادة لفتحه على السبورة، أو أضف كتاب PDF لكل مادة
              </p>
            </div>

            {editMode && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onAddPeriod(false)}
                  className="flex min-h-[38px] items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  <Plus className="h-4 w-4" />
                  <span>إضافة حصة</span>
                </button>
                <button
                  type="button"
                  onClick={() => onAddPeriod(true)}
                  className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                >
                  <Plus className="h-4 w-4" />
                  <span>إضافة استراحة</span>
                </button>
              </div>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-right text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                  <th className="w-48 px-4 py-3">الحصة والتوقيت</th>
                  {DAYS_LIST.map((day) => {
                    const isToday = liveStatus.todayObj?.key === day.key;
                    return (
                      <th
                        key={day.key}
                        className={`px-3 py-3 ${
                          isToday ? 'text-teal-700 dark:text-teal-400' : ''
                        }`}
                      >
                        {day.label} {isToday ? '· اليوم' : ''}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {periods.map((period) => {
                  const isCurrentPeriod = liveStatus.activePeriod?.id === period.id;

                  if (period.isBreak) {
                    return (
                      <tr key={period.id} className="bg-amber-50/50 dark:bg-amber-950/20">
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingPeriod({ ...period })}
                              className="flex items-center gap-2 text-right hover:text-teal-700"
                            >
                              <div>
                                <div className="font-bold text-amber-900 dark:text-amber-300">
                                  {period.label}
                                </div>
                                <div className="font-mono-tabular text-xs text-amber-700 dark:text-amber-400">
                                  {formatTime12h(period.startTime)} – {formatTime12h(period.endTime)}
                                </div>
                              </div>
                              <Edit3 className="h-3.5 w-3.5 text-amber-600/70" />
                            </button>

                            {editMode && (
                              <button
                                type="button"
                                onClick={() => onDeletePeriod(period.id)}
                                title="حذف الاستراحة"
                                className="rounded-md p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </td>
                        <td
                          colSpan={5}
                          className="px-4 py-3 text-center text-xs font-semibold text-amber-800 dark:text-amber-300"
                        >
                          استراحة الطلاب ({Math.max(0, toMinutes(period.endTime) - toMinutes(period.startTime))} دقيقة)
                        </td>
                      </tr>
                    );
                  }

                  return (
                    <tr
                      key={period.id}
                      className={
                        isCurrentPeriod
                          ? 'bg-teal-50/40 dark:bg-teal-950/20'
                          : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30'
                      }
                    >
                      <td className="px-4 py-3 align-middle">
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingPeriod({ ...period })}
                            className="group flex items-center gap-2 text-right"
                          >
                            <div>
                              <div className="font-semibold text-slate-900 group-hover:text-teal-700 dark:text-white dark:group-hover:text-teal-400">
                                {period.label}
                              </div>
                              <div className="mt-0.5 flex items-center gap-1 font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                                <Clock className="h-3 w-3" />
                                <span>
                                  {formatTime12h(period.startTime)} – {formatTime12h(period.endTime)}
                                </span>
                              </div>
                            </div>
                            <Edit3
                              className={`h-3.5 w-3.5 transition-colors ${
                                editMode
                                  ? 'text-amber-600'
                                  : 'text-slate-300 group-hover:text-teal-600 dark:text-slate-600'
                              }`}
                            />
                          </button>

                          {editMode && periods.length > 1 && (
                            <button
                              type="button"
                              onClick={() => onDeletePeriod(period.id)}
                              title="حذف الحصة"
                              className="rounded-md p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>

                      {DAYS_LIST.map((day) => {
                        const slot = schedule.find(
                          (s) => s.day === day.key && s.periodId === period.id
                        ) ?? {
                          day: day.key,
                          periodId: period.id,
                          subject: '—',
                          teacher: '',
                          room: '',
                        };
                        const isActiveCell =
                          isCurrentPeriod && liveStatus.todayObj?.key === day.key;
                        const subjectBooks = getBooksForSubject(slot.subject);

                        return (
                          <td key={day.key} className="p-2 align-top">
                            {editMode ? (
                              <div className="space-y-1.5 rounded-lg border border-amber-300 bg-amber-50/30 p-2 dark:border-amber-800 dark:bg-amber-950/20">
                                <input
                                  type="text"
                                  value={slot.subject}
                                  onChange={(e) =>
                                    onUpdateScheduleSlot({ ...slot, subject: e.target.value })
                                  }
                                  placeholder="المادة"
                                  className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-slate-900 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                />
                                {slot.subject !== '—' && slot.subject.trim() !== '' && (
                                  <>
                                    <input
                                      type="text"
                                      value={slot.homework ?? ''}
                                      onChange={(e) =>
                                        onUpdateScheduleSlot({ ...slot, homework: e.target.value })
                                      }
                                      placeholder="الواجب البيتي..."
                                      className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-[11px] text-slate-800 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setUploadSubject(slot.subject.trim());
                                        pdfInputRef.current?.click();
                                      }}
                                      className="flex w-full items-center justify-center gap-1 rounded border border-dashed border-teal-500 bg-white px-2 py-1 text-[11px] font-semibold text-teal-700 hover:bg-teal-50 dark:bg-slate-800 dark:text-teal-400"
                                    >
                                      <FileUp className="h-3 w-3" />
                                      <span>ربط كتاب PDF</span>
                                    </button>
                                  </>
                                )}
                              </div>
                            ) : (
                              <div
                                className={`rounded-lg border p-2.5 transition-colors ${
                                  isActiveCell
                                    ? 'border-teal-600 bg-teal-50 dark:border-teal-500 dark:bg-teal-950/50'
                                    : 'border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => setEditingSlot({ ...slot })}
                                  className="w-full text-right"
                                >
                                  <div className="font-bold text-slate-900 hover:text-teal-700 dark:text-white">
                                    {slot.subject}
                                  </div>
                                  {(() => {
                                    const teacherDisplay =
                                      slot.teacher?.trim() ||
                                      subjectTeachers[slot.subject.trim()]?.trim() ||
                                      '';
                                    if (!teacherDisplay && !slot.room) return null;
                                    return (
                                      <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                                        {teacherDisplay}
                                        {teacherDisplay && slot.room ? ' · ' : ''}
                                        {slot.room}
                                      </div>
                                    );
                                  })()}
                                  {slot.homework?.trim() && (
                                    <div className="mt-1.5 rounded bg-amber-50/90 px-1.5 py-1 text-[11px] leading-snug text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                                      <strong>الواجب:</strong> {slot.homework}
                                    </div>
                                  )}
                                </button>

                                {slot.subject !== '—' && (
                                  <div className="mt-2 space-y-1 border-t border-slate-100 pt-1.5 dark:border-slate-800">
                                    {subjectBooks.map((bk) => (
                                      <button
                                        key={bk.id}
                                        type="button"
                                        onClick={() => onOpenBookOnBoard(bk.id)}
                                        className="flex w-full items-center gap-1 rounded bg-teal-700 px-2 py-1 text-[11px] font-semibold text-white hover:bg-teal-800 dark:bg-teal-600"
                                      >
                                        <BookOpen className="h-3 w-3 shrink-0" />
                                        <span className="truncate">{bk.title}</span>
                                      </button>
                                    ))}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setUploadSubject(slot.subject.trim());
                                        pdfInputRef.current?.click();
                                      }}
                                      className="flex w-full items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-slate-500 hover:bg-slate-100 hover:text-teal-700 dark:text-slate-400 dark:hover:bg-slate-800"
                                    >
                                      <FileUp className="h-3 w-3 shrink-0" />
                                      <span>
                                        {subjectBooks.length > 0
                                          ? 'إضافة كتاب آخر'
                                          : 'إضافة كتاب PDF'}
                                      </span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Edit Schedule Slot Modal */}
      {editingSlot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                تعديل بيانات الدرس
              </h3>
              <button
                type="button"
                onClick={() => setEditingSlot(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  المادة الدراسية
                </label>
                <input
                  type="text"
                  value={editingSlot.subject}
                  onChange={(e) =>
                    setEditingSlot({ ...editingSlot, subject: e.target.value })
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  اسم المدرس
                </label>
                <input
                  type="text"
                  value={editingSlot.teacher}
                  onChange={(e) =>
                    setEditingSlot({ ...editingSlot, teacher: e.target.value })
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  القاعة / المختبر
                </label>
                <input
                  type="text"
                  value={editingSlot.room}
                  onChange={(e) =>
                    setEditingSlot({ ...editingSlot, room: e.target.value })
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  واجب الدرس (التكليف البيتي)
                </label>
                <textarea
                  rows={2}
                  value={editingSlot.homework ?? ''}
                  onChange={(e) =>
                    setEditingSlot({ ...editingSlot, homework: e.target.value })
                  }
                  placeholder="مثال: حل تمارين صفحة 24 في الدفتر"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingSlot(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateScheduleSlot(editingSlot);
                  setEditingSlot(null);
                }}
                className="flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
              >
                <Check className="h-4 w-4" />
                <span>حفظ التعديلات</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Period Time Modal */}
      {editingPeriod && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                تعديل توقيت {editingPeriod.label}
              </h3>
              <button
                type="button"
                onClick={() => setEditingPeriod(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  اسم الدرس / الاستراحة
                </label>
                <input
                  type="text"
                  value={editingPeriod.label}
                  onChange={(e) =>
                    setEditingPeriod({ ...editingPeriod, label: e.target.value })
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    وقت البداية
                  </label>
                  <input
                    type="time"
                    value={editingPeriod.startTime}
                    onChange={(e) =>
                      setEditingPeriod({ ...editingPeriod, startTime: e.target.value })
                    }
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono-tabular text-sm text-slate-900 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    وقت النهاية
                  </label>
                  <input
                    type="time"
                    value={editingPeriod.endTime}
                    onChange={(e) =>
                      setEditingPeriod({ ...editingPeriod, endTime: e.target.value })
                    }
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono-tabular text-sm text-slate-900 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingPeriod(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdatePeriodTime(editingPeriod);
                  setEditingPeriod(null);
                }}
                className="flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
              >
                <Check className="h-4 w-4" />
                <span>حفظ التوقيت</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
