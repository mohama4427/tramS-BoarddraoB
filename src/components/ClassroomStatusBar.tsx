import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Edit3,
  MonitorDown,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Sun,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DAYS_LIST } from '../data/defaultData';
import { ClassroomSettings, PeriodTime, ScheduleEntry, Student } from '../types/classroom';
import { playTimerChime } from '../utils/sound';
import { formatClock12h } from '../utils/timeFormat';

interface ClassroomStatusBarProps {
  settings: ClassroomSettings;
  onUpdateSettings: (next: ClassroomSettings) => void;
  periods: PeriodTime[];
  schedule: ScheduleEntry[];
  students: Student[];
  editMode: boolean;
  isAppInstalled: boolean;
  onToggleEditMode: () => void;
  onToggleTheme: () => void;
  onOpenScheduleTimer: () => void;
  onOpenSettings: () => void;
  onOpenWindowsInstall: () => void;
}

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function formatMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const TIMER_PRESETS = [45, 40, 30, 15, 10, 5];

export const ClassroomStatusBar: React.FC<ClassroomStatusBarProps> = ({
  settings,
  onUpdateSettings,
  periods,
  schedule,
  students,
  editMode,
  isAppInstalled,
  onToggleEditMode,
  onToggleTheme,
  onOpenScheduleTimer,
  onOpenSettings,
  onOpenWindowsInstall,
}) => {
  const [now, setNow] = useState(() => new Date());

  // Interactive Lesson Countdown Timer state
  const [timerMode, setTimerMode] = useState<'auto' | 'custom'>('auto');
  const [customMinutes, setCustomMinutes] = useState<number>(40);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(40 * 60);
  const [isRunning, setIsRunning] = useState<boolean>(true);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [timerMenuOpen, setTimerMenuOpen] = useState<boolean>(false);
  const [customInput, setCustomInput] = useState<string>('40');
  const alertedEndRef = useRef<boolean>(false);
  const lastAutoPeriodIdRef = useRef<string | null>(null);
  const timerPopoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const currentInfo = useMemo(() => {
    const jsDay = now.getDay();
    const dayEntry = DAYS_LIST.find((d) => d.jsDay === jsDay);
    const currentSecondsOfDay =
      now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();

    const activePeriod = periods.find((p) => {
      const start = timeToMinutes(p.startTime) * 60;
      const end = timeToMinutes(p.endTime) * 60;
      return currentSecondsOfDay >= start && currentSecondsOfDay < end;
    });

    const activeSlot =
      dayEntry && activePeriod && !activePeriod.isBreak
        ? schedule.find((s) => s.day === dayEntry.key && s.periodId === activePeriod.id)
        : undefined;

    const autoRemainingSeconds = activePeriod
      ? Math.max(0, timeToMinutes(activePeriod.endTime) * 60 - currentSecondsOfDay)
      : null;

    const autoTotalSeconds = activePeriod
      ? Math.max(60, (timeToMinutes(activePeriod.endTime) - timeToMinutes(activePeriod.startTime)) * 60)
      : customMinutes * 60;

    const dayLabel = now.toLocaleDateString('ar-IQ-u-nu-latn', {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
    });

    const clock12 = formatClock12h(now);
    const timeLabel = `${clock12.time} ${clock12.period}`;

    return {
      dayLabel,
      timeLabel,
      activePeriod,
      activeSlot,
      autoRemainingSeconds,
      autoTotalSeconds,
    };
  }, [now, periods, schedule, customMinutes]);

  // Keep auto mode synced when period changes or running live
  useEffect(() => {
    if (timerMode !== 'auto') return;

    const activeId = currentInfo.activePeriod?.id ?? null;
    if (activeId !== lastAutoPeriodIdRef.current) {
      lastAutoPeriodIdRef.current = activeId;
      alertedEndRef.current = false;
      if (currentInfo.autoRemainingSeconds !== null) {
        setRemainingSeconds(currentInfo.autoRemainingSeconds);
        setIsRunning(true);
      } else {
        setRemainingSeconds(customMinutes * 60);
        setIsRunning(false);
      }
      return;
    }

    if (isRunning && currentInfo.autoRemainingSeconds !== null) {
      setRemainingSeconds(currentInfo.autoRemainingSeconds);
    }
  }, [
    timerMode,
    isRunning,
    currentInfo.activePeriod?.id,
    currentInfo.autoRemainingSeconds,
    customMinutes,
  ]);

  // Tick countdown when running in custom mode (or when auto is outside schedule)
  useEffect(() => {
    if (!isRunning) return;
    if (timerMode === 'auto' && currentInfo.autoRemainingSeconds !== null) return;

    const id = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(id);
  }, [isRunning, timerMode, currentInfo.autoRemainingSeconds]);

  // Trigger optional chime once when timer hits 00:00
  useEffect(() => {
    if (remainingSeconds === 0 && !alertedEndRef.current) {
      alertedEndRef.current = true;
      if (soundEnabled) {
        playTimerChime();
      }
    } else if (remainingSeconds > 0) {
      alertedEndRef.current = false;
    }
  }, [remainingSeconds, soundEnabled]);

  // Close timer popover on outside click
  useEffect(() => {
    if (!timerMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        timerPopoverRef.current &&
        !timerPopoverRef.current.contains(e.target as Node)
      ) {
        setTimerMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [timerMenuOpen]);

  const handleTogglePlayPause = () => {
    if (remainingSeconds === 0) {
      handleResetTimer();
      setIsRunning(true);
      return;
    }
    setIsRunning((r) => !r);
  };

  const handleResetTimer = () => {
    alertedEndRef.current = false;
    if (timerMode === 'auto' && currentInfo.autoRemainingSeconds !== null) {
      setRemainingSeconds(currentInfo.autoRemainingSeconds);
      setIsRunning(true);
    } else {
      setRemainingSeconds(customMinutes * 60);
      setIsRunning(false);
    }
  };

  const handleSelectPreset = (minutes: number) => {
    alertedEndRef.current = false;
    setTimerMode('custom');
    setCustomMinutes(minutes);
    setCustomInput(String(minutes));
    setRemainingSeconds(minutes * 60);
    setIsRunning(true);
    setTimerMenuOpen(false);
  };

  const handleSyncAutoLesson = () => {
    alertedEndRef.current = false;
    setTimerMode('auto');
    if (currentInfo.autoRemainingSeconds !== null) {
      setRemainingSeconds(currentInfo.autoRemainingSeconds);
      setIsRunning(true);
    } else {
      setRemainingSeconds(customMinutes * 60);
      setIsRunning(false);
    }
    setTimerMenuOpen(false);
  };

  const isFinished = remainingSeconds === 0;
  const isNearEnd = remainingSeconds > 0 && remainingSeconds <= 5 * 60 && isRunning;
  const isCriticalEnd = remainingSeconds > 0 && remainingSeconds <= 60 && isRunning;

  const presentCount = students.filter(
    (s) => s.attendance === 'present' || s.attendance === 'late'
  ).length;

  return (
    <div
      className={`relative z-30 flex shrink-0 flex-wrap items-center justify-between gap-3 border-b px-6 py-1.5 text-xs transition-colors ${
        isNearEnd
          ? 'border-amber-300 bg-amber-50/70 text-slate-800 dark:border-amber-800/80 dark:bg-amber-950/25 dark:text-slate-100'
          : editMode
          ? 'border-amber-300 bg-amber-50/80 text-slate-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-slate-100'
          : 'border-slate-200 bg-slate-100/70 text-slate-600 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300'
      }`}
    >
      {/* Classroom & School Context */}
      <div className="flex flex-wrap items-center gap-2.5">
        {editMode ? (
          <>
            <input
              type="text"
              value={settings.schoolName}
              onChange={(e) =>
                onUpdateSettings({ ...settings, schoolName: e.target.value })
              }
              aria-label="اسم المدرسة"
              className="w-56 rounded-md border border-amber-400 bg-white px-2 py-1 text-xs font-bold text-slate-900 outline-none focus:border-teal-600 dark:border-amber-700 dark:bg-slate-800 dark:text-white"
            />
            <span aria-hidden="true">·</span>
            <input
              type="text"
              value={settings.className}
              onChange={(e) =>
                onUpdateSettings({ ...settings, className: e.target.value })
              }
              aria-label="الصف والشعبة"
              className="w-40 rounded-md border border-amber-400 bg-white px-2 py-1 text-xs font-semibold text-slate-900 outline-none focus:border-teal-600 dark:border-amber-700 dark:bg-slate-800 dark:text-white"
            />
            <span aria-hidden="true">·</span>
            <input
              type="text"
              value={settings.teacherName}
              onChange={(e) =>
                onUpdateSettings({ ...settings, teacherName: e.target.value })
              }
              aria-label="اسم المدرس"
              className="w-32 rounded-md border border-amber-400 bg-white px-2 py-1 text-xs text-slate-900 outline-none focus:border-teal-600 dark:border-amber-700 dark:bg-slate-800 dark:text-white"
            />
          </>
        ) : (
          <>
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {settings.schoolName}
            </span>
            <span aria-hidden="true">·</span>
            <span>{settings.className}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              الحضور: {presentCount} / {students.length}
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-500 dark:text-slate-400">
              إعداد الطالب: {settings.creatorName}
            </span>
          </>
        )}
      </div>

      {/* Live Period, Interactive Countdown Timer & Actions */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2">
          <Clock className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
          <span>{currentInfo.dayLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular text-sm font-semibold text-slate-900 dark:text-white">
            {currentInfo.timeLabel}
          </span>
          {currentInfo.activePeriod && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-teal-700 dark:text-teal-400">
                {currentInfo.activePeriod.label}
                {currentInfo.activeSlot ? ` (${currentInfo.activeSlot.subject})` : ''}
              </span>
            </>
          )}
        </div>

        {/* Interactive Countdown Timer Pill with Subtle Visual Alert */}
        <div ref={timerPopoverRef} className="relative">
          <div
            className={`flex min-h-[32px] items-center gap-1.5 rounded-lg border px-2 py-0.5 transition-all ${
              isFinished
                ? 'animate-pulse border-red-400 bg-red-50 text-red-800 shadow-xs dark:border-red-700 dark:bg-red-950/60 dark:text-red-200'
                : isCriticalEnd
                ? 'border-red-400 bg-red-50/90 text-red-800 shadow-xs dark:border-red-700 dark:bg-red-950/50 dark:text-red-200'
                : isNearEnd
                ? 'border-amber-400 bg-amber-100/90 text-amber-900 shadow-xs dark:border-amber-600 dark:bg-amber-950/60 dark:text-amber-200'
                : 'border-slate-300 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
            }`}
          >
            <button
              type="button"
              onClick={() => setTimerMenuOpen((o) => !o)}
              title="ضبط مؤقت الحصة"
              className="flex items-center gap-1.5 font-mono-tabular text-xs font-bold"
            >
              {(isNearEnd || isFinished) && (
                <span
                  className={`h-2 w-2 rounded-full ${
                    isFinished || isCriticalEnd
                      ? 'animate-ping bg-red-600'
                      : 'animate-pulse bg-amber-500'
                  }`}
                />
              )}
              <Timer
                className={`h-3.5 w-3.5 ${
                  isFinished || isCriticalEnd
                    ? 'text-red-600 dark:text-red-400'
                    : isNearEnd
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-teal-700 dark:text-teal-400'
                }`}
              />
              <span>{formatMMSS(remainingSeconds)}</span>
              {isNearEnd && (
                <span className="hidden text-[10px] font-bold sm:inline">
                  · اقتربت النهاية
                </span>
              )}
              {isFinished && (
                <span className="hidden text-[10px] font-bold sm:inline">
                  · انتهى الوقت
                </span>
              )}
            </button>

            <div className="h-3.5 w-px bg-slate-200 dark:bg-slate-700" />

            <button
              type="button"
              onClick={handleTogglePlayPause}
              title={isRunning ? 'إيقاف المؤقت مؤقتاً' : 'تشغيل المؤقت'}
              aria-label={isRunning ? 'إيقاف المؤقت' : 'تشغيل المؤقت'}
              className="flex h-6 w-6 items-center justify-center rounded-md text-slate-700 hover:bg-slate-200/70 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {isRunning ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            </button>

            <button
              type="button"
              onClick={handleResetTimer}
              title="إعادة ضبط المؤقت"
              aria-label="إعادة ضبط المؤقت"
              className="flex h-6 w-6 items-center justify-center rounded-md text-slate-700 hover:bg-slate-200/70 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          </div>

          {/* Timer Controls & Presets Popover */}
          {timerMenuOpen && (
            <div className="absolute top-full left-0 z-50 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                <span className="font-display text-xs font-bold text-slate-900 dark:text-white">
                  مؤقت الحصة التفاعلي
                </span>
                <button
                  type="button"
                  onClick={() => setSoundEnabled((v) => !v)}
                  title={soundEnabled ? 'كتم التنبيه الصوتي' : 'تفعيل التنبيه الصوتي'}
                  className="flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  {soundEnabled ? (
                    <>
                      <Volume2 className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                      <span>صوت مفعّل</span>
                    </>
                  ) : (
                    <>
                      <VolumeX className="h-3.5 w-3.5 text-slate-400" />
                      <span>صامت</span>
                    </>
                  )}
                </button>
              </div>

              {currentInfo.activePeriod && (
                <button
                  type="button"
                  onClick={handleSyncAutoLesson}
                  className={`mt-2.5 flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    timerMode === 'auto'
                      ? 'border-teal-600 bg-teal-50 text-teal-800 dark:border-teal-500 dark:bg-teal-950/40 dark:text-teal-300'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  <span>مزامنة مع {currentInfo.activePeriod.label}</span>
                  <span className="font-mono-tabular">
                    {formatMMSS(currentInfo.autoRemainingSeconds ?? 0)}
                  </span>
                </button>
              )}

              <div className="mt-3">
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  مدد سريعة (بالدقائق):
                </div>
                <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                  {TIMER_PRESETS.map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => handleSelectPreset(mins)}
                      className={`rounded-lg border py-1.5 font-mono-tabular text-xs font-bold transition-colors ${
                        timerMode === 'custom' && customMinutes === mins
                          ? 'border-teal-600 bg-teal-700 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {mins} د
                    </button>
                  ))}
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const parsed = parseInt(customInput, 10);
                  if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 180) {
                    handleSelectPreset(parsed);
                  }
                }}
                className="mt-3 flex items-center gap-1.5"
              >
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={customInput}
                  onChange={(e) => setCustomInput(e.target.value)}
                  placeholder="دقائق..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-mono-tabular text-xs font-semibold text-slate-900 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <button
                  type="submit"
                  className="shrink-0 rounded-lg bg-slate-900 px-3 py-1 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-teal-600"
                >
                  بدء
                </button>
              </form>

              <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2 dark:border-slate-800">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  تنبيه مرئي تلقائي آخر 5 دقائق
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setTimerMenuOpen(false);
                    onOpenScheduleTimer();
                  }}
                  className="text-[11px] font-semibold text-teal-700 hover:underline dark:text-teal-400"
                >
                  أوقات الحصص
                </button>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleEditMode}
          className={`flex min-h-[32px] items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
            editMode
              ? 'border-amber-600 bg-amber-600 text-white hover:bg-amber-700'
              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
          }`}
        >
          {editMode ? <Check className="h-3.5 w-3.5" /> : <Edit3 className="h-3.5 w-3.5" />}
          <span>{editMode ? 'إنهاء التعديل' : 'وضع التعديل'}</span>
        </button>

        {!isAppInstalled && (
          <button
            type="button"
            onClick={onOpenWindowsInstall}
            className="flex min-h-[32px] items-center gap-1.5 rounded-md border border-teal-600/30 bg-teal-50 px-2.5 py-1 text-xs font-bold text-teal-800 whitespace-nowrap shrink-0 transition-colors hover:bg-teal-100 dark:border-teal-700/60 dark:bg-teal-950/50 dark:text-teal-300 dark:hover:bg-teal-900/60"
          >
            <MonitorDown className="h-3.5 w-3.5" />
            <span>تثبيت على ويندوز</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenSettings}
          title="إعدادات الصف والنسخ الاحتياطي"
          aria-label="إعدادات الصف"
          className="flex h-[32px] w-[32px] items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <Settings className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={settings.theme === 'dark' ? 'التبديل للوضع النهاري' : 'التبديل للوضع الليلي'}
          className="flex h-[32px] w-[32px] items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          {settings.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
};
