import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Dices,
  FileCheck2,
  Minus,
  Plus,
  Search,
  ShieldAlert,
  Star,
  Trash2,
  UserCheck,
  UserPlus,
  X,
  XCircle,
} from 'lucide-react';
import {
  AttendanceStatus,
  BehaviorLogEntry,
  BehaviorSeverity,
  ClassroomSettings,
  Student,
} from '../types/classroom';
import { playPickerChime } from '../utils/sound';

interface StudentsViewProps {
  students: Student[];
  behaviorLogs: BehaviorLogEntry[];
  settings: ClassroomSettings;
  editMode: boolean;
  initialSubTab?: 'roster' | 'disruptions';
  onUpdateStudent: (student: Student) => void;
  onAddStudent: (name: string, rollNumber: string, note: string) => void;
  onDeleteStudent: (id: string) => void;
  onMarkAllPresent: () => void;
  onAddBehaviorLog: (entry: Omit<BehaviorLogEntry, 'id' | 'timestamp'>) => void;
  onDeleteBehaviorLog: (id: string) => void;
  onClearBehaviorLogs: () => void;
}

const ATTENDANCE_META: Record<
  AttendanceStatus,
  { label: string; icon: React.ComponentType<{ className?: string }>; textClass: string; bgClass: string }
> = {
  present: {
    label: 'حاضر',
    icon: CheckCircle2,
    textClass: 'text-emerald-700 dark:text-emerald-400',
    bgClass: 'bg-emerald-50 border-emerald-200 dark:bg-emerald-950/40 dark:border-emerald-800',
  },
  late: {
    label: 'متأخر',
    icon: Clock3,
    textClass: 'text-amber-700 dark:text-amber-400',
    bgClass: 'bg-amber-50 border-amber-200 dark:bg-amber-950/40 dark:border-amber-800',
  },
  absent: {
    label: 'غائب',
    icon: XCircle,
    textClass: 'text-red-700 dark:text-red-400',
    bgClass: 'bg-red-50 border-red-200 dark:bg-red-950/40 dark:border-red-800',
  },
  excused: {
    label: 'مستأذن',
    icon: FileCheck2,
    textClass: 'text-sky-700 dark:text-sky-400',
    bgClass: 'bg-sky-50 border-sky-200 dark:bg-sky-950/40 dark:border-sky-800',
  },
};

const SEVERITY_META: Record<
  BehaviorSeverity,
  { label: string; badgeClass: string }
> = {
  warning: {
    label: 'تنبيه أولي',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300',
  },
  disruption: {
    label: 'مشاغبة بالصف',
    badgeClass: 'border-orange-200 bg-orange-50 text-orange-800 dark:border-orange-800 dark:bg-orange-950/40 dark:text-orange-300',
  },
  referral: {
    label: 'إحالة للمرشد',
    badgeClass: 'border-red-200 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300',
  },
};

const QUICK_REASONS = [
  'كلام أثناء شرح المدرس',
  'إزعاج ومشاغبة في الصف',
  'عدم إحضار الكتاب أو الواجب',
  'ترك المقعد دون إذن',
  'مقاطعة الدرس',
];

export const StudentsView: React.FC<StudentsViewProps> = ({
  students,
  behaviorLogs,
  settings,
  editMode,
  initialSubTab = 'roster',
  onUpdateStudent,
  onAddStudent,
  onDeleteStudent,
  onMarkAllPresent,
  onAddBehaviorLog,
  onDeleteBehaviorLog,
  onClearBehaviorLogs,
}) => {
  const [subTab, setSubTab] = useState<'roster' | 'disruptions'>(initialSubTab);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AttendanceStatus>('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newRoll, setNewRoll] = useState('');
  const [newNote, setNewNote] = useState('');

  // Random Student Picker
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickedStudent, setPickedStudent] = useState<Student | null>(null);
  const [isSpinning, setIsSpinning] = useState(false);

  // Monitor Disruptions Form state
  const [logStudentId, setLogStudentId] = useState<string>(students[0]?.id ?? '');
  const [logReason, setLogReason] = useState<string>(QUICK_REASONS[0]);
  const [logSeverity, setLogSeverity] = useState<BehaviorSeverity>('disruption');
  const [logLesson, setLogLesson] = useState<string>('الدرس الحالي');
  const [logRecorder, setLogRecorder] = useState<string>(`المراقب: ${settings.monitorName}`);

  const stats = useMemo(() => {
    const present = students.filter((s) => s.attendance === 'present').length;
    const late = students.filter((s) => s.attendance === 'late').length;
    const absent = students.filter((s) => s.attendance === 'absent').length;
    const excused = students.filter((s) => s.attendance === 'excused').length;
    const totalPoints = students.reduce((sum, s) => sum + s.points, 0);
    return { total: students.length, present, late, absent, excused, totalPoints };
  }, [students]);

  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      const matchesFilter = statusFilter === 'all' || s.attendance === statusFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q || s.name.toLowerCase().includes(q) || s.rollNumber.toLowerCase().includes(q);
      return matchesFilter && matchesSearch;
    });
  }, [students, statusFilter, searchQuery]);

  // Count offenses per student
  const offenseCountByStudent = useMemo(() => {
    const counts = new Map<string, number>();
    for (const log of behaviorLogs) {
      counts.set(log.studentId, (counts.get(log.studentId) ?? 0) + 1);
    }
    return counts;
  }, [behaviorLogs]);

  const runRandomPicker = () => {
    const eligible = students.filter((s) => s.attendance === 'present' || s.attendance === 'late');
    if (eligible.length === 0) return;

    setPickerOpen(true);
    setIsSpinning(true);

    let ticks = 0;
    const maxTicks = 14;
    const intervalId = window.setInterval(() => {
      const randomCandidate = eligible[Math.floor(Math.random() * eligible.length)];
      setPickedStudent(randomCandidate);
      ticks++;
      if (ticks >= maxTicks) {
        window.clearInterval(intervalId);
        setIsSpinning(false);
        playPickerChime();
      }
    }, 85);
  };

  const handleCreateStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const fallbackRoll = String(students.length + 1);
    onAddStudent(newName.trim(), newRoll.trim() || fallbackRoll, newNote.trim());
    setNewName('');
    setNewRoll('');
    setNewNote('');
    setShowAddModal(false);
  };

  const handleSubmitBehaviorLog = (e: React.FormEvent) => {
    e.preventDefault();
    const target = students.find((s) => s.id === logStudentId) ?? students[0];
    if (!target || !logReason.trim()) return;
    onAddBehaviorLog({
      studentId: target.id,
      studentName: target.name,
      reason: logReason.trim(),
      severity: logSeverity,
      lessonLabel: logLesson.trim() || 'الدرس الحالي',
      recordedBy: logRecorder,
    });
  };

  const handleQuickFlagStudent = (student: Student) => {
    setLogStudentId(student.id);
    setSubTab('disruptions');
  };

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-6 dark:bg-slate-950">
      <div className="mx-auto max-w-[1320px] space-y-6">
        {/* Leadership Strip & Sub-Tab Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setSubTab('roster')}
              className={`rounded-lg px-4 py-2 text-xs font-bold whitespace-nowrap transition-colors ${
                subTab === 'roster'
                  ? 'bg-teal-700 text-white dark:bg-teal-600'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              قائمة الطلبة والحضور ({students.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('disruptions')}
              className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold whitespace-nowrap transition-colors ${
                subTab === 'disruptions'
                  ? 'bg-red-700 text-white dark:bg-red-600'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>قائمة المشاغبين — مراقب الشعبة ({behaviorLogs.length})</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
            <span>
              <strong className="text-slate-900 dark:text-white">المرشد:</strong> {settings.advisorName}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="text-slate-900 dark:text-white">المراقب:</strong> {settings.monitorName}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="text-slate-900 dark:text-white">مساعد المراقب:</strong> {settings.assistantMonitorName}
            </span>
          </div>
        </div>

        {subTab === 'roster' ? (
          <>
            {/* Summary Strip */}
            <div className="grid grid-cols-2 gap-4 border-b border-slate-200 pb-5 sm:grid-cols-5 dark:border-slate-800">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">إجمالي الطلبة</div>
                <div className="mt-1 font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white">
                  {stats.total}
                </div>
              </div>
              <div>
                <div className="text-xs text-emerald-700 dark:text-emerald-400">الحاضرون</div>
                <div className="mt-1 font-mono-tabular text-2xl font-bold text-emerald-700 dark:text-emerald-400">
                  {stats.present}
                </div>
              </div>
              <div>
                <div className="text-xs text-amber-700 dark:text-amber-400">المتأخرون</div>
                <div className="mt-1 font-mono-tabular text-2xl font-bold text-amber-700 dark:text-amber-400">
                  {stats.late}
                </div>
              </div>
              <div>
                <div className="text-xs text-red-700 dark:text-red-400">الغائبون والمستأذنون</div>
                <div className="mt-1 font-mono-tabular text-2xl font-bold text-red-700 dark:text-red-400">
                  {stats.absent + stats.excused}
                </div>
              </div>
              <div>
                <div className="text-xs text-teal-700 dark:text-teal-400">مجموع نجوم المشاركة</div>
                <div className="mt-1 font-mono-tabular text-2xl font-bold text-teal-700 dark:text-teal-400">
                  {stats.totalPoints}
                </div>
              </div>
            </div>

            {/* Action & Filter Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ابحث باسم الطالب أو التسلسل..."
                    className="min-h-[42px] w-64 rounded-lg border border-slate-300 bg-white pr-9 pl-3 text-sm text-slate-900 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>

                <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
                  {(
                    [
                      { id: 'all', label: 'الكل' },
                      { id: 'present', label: 'حاضر' },
                      { id: 'late', label: 'متأخر' },
                      { id: 'absent', label: 'غائب' },
                      { id: 'excused', label: 'مستأذن' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setStatusFilter(tab.id)}
                      className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                        statusFilter === tab.id
                          ? 'bg-teal-700 text-white dark:bg-teal-600'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={runRandomPicker}
                  className="flex min-h-[42px] items-center gap-2 rounded-lg border border-teal-700 bg-teal-50 px-4 py-2 text-xs font-bold text-teal-800 whitespace-nowrap shrink-0 transition-colors hover:bg-teal-100 dark:border-teal-500 dark:bg-teal-950/50 dark:text-teal-300 dark:hover:bg-teal-900/60"
                >
                  <Dices className="h-4 w-4" />
                  <span>اختيار طالب عشوائي</span>
                </button>

                <button
                  type="button"
                  onClick={onMarkAllPresent}
                  className="flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <UserCheck className="h-4 w-4" />
                  <span>تحضير الكل كحاضر</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowAddModal(true)}
                  className="flex min-h-[42px] items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
                >
                  <UserPlus className="h-4 w-4" />
                  <span>إضافة طالب</span>
                </button>
              </div>
            </div>

            {editMode && (
              <div className="rounded-lg border border-amber-300 bg-amber-50/70 px-4 py-2 text-xs font-semibold text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                وضع التعديل مفعّل: يمكنك تعديل تسلسل الطالب واسمه وملاحظاته مباشرة داخل الجدول.
              </div>
            )}

            {/* Students Table */}
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              {filteredStudents.length === 0 ? (
                <div className="p-10 text-center">
                  <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                    لا يوجد طلبة مطابقون للبحث أو التصفية الحالية.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-right text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                        <th className="w-20 px-4 py-3">ت</th>
                        <th className="px-4 py-3">اسم الطالب</th>
                        <th className="px-4 py-3">حالة الحضور</th>
                        <th className="w-36 px-4 py-3">نقاط المشاركة</th>
                        <th className="px-4 py-3">ملاحظات</th>
                        <th className="w-36 px-4 py-3 text-center">إجراء المراقب</th>
                        <th className="w-16 px-4 py-3 text-center">حذف</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {filteredStudents.map((student) => {
                        const offenseCount = offenseCountByStudent.get(student.id) ?? 0;
                        return (
                          <tr
                            key={student.id}
                            className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                          >
                            <td className="px-4 py-3 font-mono-tabular text-xs font-semibold text-slate-500 dark:text-slate-400">
                              {editMode ? (
                                <input
                                  type="text"
                                  value={student.rollNumber}
                                  onChange={(e) =>
                                    onUpdateStudent({ ...student, rollNumber: e.target.value })
                                  }
                                  className="w-14 rounded border border-amber-300 bg-white px-2 py-1 font-mono-tabular text-xs text-slate-900 outline-none focus:border-teal-600 dark:border-amber-700 dark:bg-slate-800 dark:text-white"
                                />
                              ) : (
                                student.rollNumber
                              )}
                            </td>
                            <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">
                              {editMode ? (
                                <input
                                  type="text"
                                  value={student.name}
                                  onChange={(e) =>
                                    onUpdateStudent({ ...student, name: e.target.value })
                                  }
                                  className="w-full min-w-[180px] rounded border border-amber-300 bg-white px-2.5 py-1 text-sm font-bold text-slate-900 outline-none focus:border-teal-600 dark:border-amber-700 dark:bg-slate-800 dark:text-white"
                                />
                              ) : (
                                <div className="flex items-center gap-2">
                                  <span>{student.name}</span>
                                  {offenseCount > 0 && (
                                    <span className="text-xs font-semibold text-red-600 dark:text-red-400">
                                      ({offenseCount} ملاحظة مشاغبة)
                                    </span>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {(Object.keys(ATTENDANCE_META) as AttendanceStatus[]).map((statusKey) => {
                                  const meta = ATTENDANCE_META[statusKey];
                                  const Icon = meta.icon;
                                  const active = student.attendance === statusKey;
                                  return (
                                    <button
                                      key={statusKey}
                                      type="button"
                                      onClick={() =>
                                        onUpdateStudent({ ...student, attendance: statusKey })
                                      }
                                      className={`flex min-h-[34px] items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-colors ${
                                        active
                                          ? `${meta.bgClass} ${meta.textClass}`
                                          : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
                                      }`}
                                    >
                                      <Icon className="h-3.5 w-3.5" />
                                      <span>{meta.label}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateStudent({
                                      ...student,
                                      points: Math.max(0, student.points - 1),
                                    })
                                  }
                                  aria-label="إنقاص نقطة"
                                  className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                >
                                  <Minus className="h-3.5 w-3.5" />
                                </button>
                                <span className="flex w-10 items-center justify-center gap-1 font-mono-tabular text-sm font-bold text-slate-900 dark:text-white">
                                  <Star className="h-3.5 w-3.5 text-amber-500" />
                                  <span>{student.points}</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateStudent({ ...student, points: student.points + 1 })
                                  }
                                  aria-label="إضافة نقطة"
                                  className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <input
                                type="text"
                                value={student.note}
                                onChange={(e) =>
                                  onUpdateStudent({ ...student, note: e.target.value })
                                }
                                placeholder="أضف ملاحظة..."
                                className={`w-full min-w-[130px] rounded-md border px-2 py-1 text-xs text-slate-700 outline-none dark:text-slate-300 ${
                                  editMode
                                    ? 'border-amber-300 bg-white focus:border-teal-600 dark:border-amber-700 dark:bg-slate-800'
                                    : 'border-transparent bg-transparent focus:border-slate-300 focus:bg-white dark:focus:border-slate-700 dark:focus:bg-slate-800'
                                }`}
                              />
                            </td>
                            <td className="px-4 py-3 text-center">
                              <button
                                type="button"
                                onClick={() => handleQuickFlagStudent(student)}
                                className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50/70 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-900 dark:bg-red-950/30 dark:text-red-400"
                              >
                                <AlertTriangle className="h-3.5 w-3.5" />
                                <span>تسجيل مشاغبة</span>
                              </button>
                            </td>
                            <td className="px-4 py-3 text-center">
                              <button
                                type="button"
                                onClick={() => onDeleteStudent(student.id)}
                                title="حذف الطالب"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        ) : (
          /* Monitor Disruptions / Behavior Log View */
          <div className="space-y-6">
            {/* Add Behavior Log Card */}
            <form
              onSubmit={handleSubmitBehaviorLog}
              className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    سجل المشاغبين والمخالفات الصفية لمراقب الشعبة
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    بإشراف المرشدة {settings.advisorName} · المراقب: {settings.monitorName} · مساعد المراقب: {settings.assistantMonitorName}
                  </p>
                </div>

                {behaviorLogs.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearBehaviorLogs}
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
                  >
                    مسح السجل بالكامل
                  </button>
                )}
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-12">
                <div className="md:col-span-3">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    اسم الطالب
                  </label>
                  <select
                    value={logStudentId}
                    onChange={(e) => setLogStudentId(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.rollNumber}. {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-4">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    سبب التسجيل / الملاحظة
                  </label>
                  <input
                    type="text"
                    required
                    value={logReason}
                    onChange={(e) => setLogReason(e.target.value)}
                    placeholder="اكتب السبب..."
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    التصنيف
                  </label>
                  <select
                    value={logSeverity}
                    onChange={(e) => setLogSeverity(e.target.value as BehaviorSeverity)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="warning">تنبيه أولي</option>
                    <option value="disruption">مشاغبة بالصف</option>
                    <option value="referral">إحالة للمرشد</option>
                  </select>
                </div>

                <div className="md:col-span-3">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    المسجِّل
                  </label>
                  <select
                    value={logRecorder}
                    onChange={(e) => setLogRecorder(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value={`المراقب: ${settings.monitorName}`}>
                      المراقب: {settings.monitorName}
                    </option>
                    <option value={`مساعد المراقب: ${settings.assistantMonitorName}`}>
                      مساعد المراقب: {settings.assistantMonitorName}
                    </option>
                    <option value={`المرشد: ${settings.advisorName}`}>
                      المرشد: {settings.advisorName}
                    </option>
                  </select>
                </div>
              </div>

              {/* Quick Reason Chips + Submit */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-slate-500 dark:text-slate-400">أسباب سريعة:</span>
                  {QUICK_REASONS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setLogReason(r)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                        logReason === r
                          ? 'border-teal-600 bg-teal-50 text-teal-800 dark:border-teal-500 dark:bg-teal-950/40 dark:text-teal-300'
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={logLesson}
                    onChange={(e) => setLogLesson(e.target.value)}
                    placeholder="الحصة / الدرس"
                    className="w-36 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                  <button
                    type="submit"
                    className="flex min-h-[40px] items-center gap-2 rounded-lg bg-red-700 px-5 py-2 text-xs font-bold text-white hover:bg-red-800"
                  >
                    <Plus className="h-4 w-4" />
                    <span>إضافة لقائمة المشاغبين</span>
                  </button>
                </div>
              </div>
            </form>

            {/* Logged Behavior Table */}
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              {behaviorLogs.length === 0 ? (
                <div className="p-10 text-center">
                  <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                    قائمة المشاغبين فارغة حالياً — الصف ملتزم ومنضبط.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-right text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                        <th className="px-4 py-3">اسم الطالب</th>
                        <th className="px-4 py-3">التصنيف</th>
                        <th className="px-4 py-3">السبب / الملاحظة</th>
                        <th className="px-4 py-3">الحصة</th>
                        <th className="px-4 py-3">سجّلها</th>
                        <th className="px-4 py-3">الوقت</th>
                        <th className="w-16 px-4 py-3 text-center">حذف</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {behaviorLogs.map((entry) => {
                        const sev = SEVERITY_META[entry.severity];
                        return (
                          <tr key={entry.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                            <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">
                              {entry.studentName}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-0.5 text-xs font-semibold ${sev.badgeClass}`}
                              >
                                <AlertTriangle className="h-3 w-3" />
                                <span>{sev.label}</span>
                              </span>
                            </td>
                            <td className="px-4 py-3 text-slate-700 dark:text-slate-200">
                              {entry.reason}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                              {entry.lessonLabel}
                            </td>
                            <td className="px-4 py-3 text-xs font-medium text-slate-700 dark:text-slate-300">
                              {entry.recordedBy}
                            </td>
                            <td className="px-4 py-3 font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                              {entry.timestamp}
                            </td>
                            <td className="px-4 py-3 text-center">
                              <button
                                type="button"
                                onClick={() => onDeleteBehaviorLog(entry.id)}
                                title="إزالة من القائمة"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Add Student Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleCreateStudent}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                إضافة طالب جديد للصف الثالث أ
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  الاسم الكامل للطالب
                </label>
                <input
                  required
                  autoFocus
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="مثال: علي حسين البياتي"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  التسلسل / الرقم
                </label>
                <input
                  type="text"
                  value={newRoll}
                  onChange={(e) => setNewRoll(e.target.value)}
                  placeholder={String(students.length + 1)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono-tabular text-sm text-slate-900 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  ملاحظة (اختياري)
                </label>
                <input
                  type="text"
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="مثال: مقعد أمامي"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
              >
                إضافة للقائمة
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Random Student Picker Modal */}
      {pickerOpen && pickedStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="text-xs font-semibold text-teal-700 dark:text-teal-400">
              الاختيار العشوائي للمشاركة الصفية
            </div>
            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 py-8 px-4 dark:border-slate-800 dark:bg-slate-800/70">
              <div className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                رقم {pickedStudent.rollNumber}
              </div>
              <div className="mt-2 font-display text-3xl font-bold text-slate-900 dark:text-white">
                {pickedStudent.name}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              {!isSpinning && (
                <button
                  type="button"
                  onClick={() => {
                    onUpdateStudent({
                      ...pickedStudent,
                      points: pickedStudent.points + 1,
                    });
                    setPickerOpen(false);
                  }}
                  className="flex min-h-[44px] items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  <Star className="h-4 w-4" />
                  <span>منح نقطة مشاركة</span>
                </button>
              )}

              <button
                type="button"
                onClick={runRandomPicker}
                disabled={isSpinning}
                className="flex min-h-[44px] items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                <Dices className="h-4 w-4" />
                <span>اختيار آخر</span>
              </button>

              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="min-h-[44px] rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
