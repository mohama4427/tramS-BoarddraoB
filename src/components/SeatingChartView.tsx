import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  Clock3,
  Eraser,
  GripVertical,
  Plus,
  Search,
  Shuffle,
  SortAsc,
  Star,
  UserMinus,
  UserX,
  XCircle,
} from 'lucide-react';
import { AttendanceStatus, SeatLayoutConfig, Student } from '../types/classroom';

interface SeatingChartViewProps {
  students: Student[];
  seatLayout: SeatLayoutConfig;
  editMode: boolean;
  onUpdateSeatLayout: (layout: SeatLayoutConfig) => void;
  onAssignOrSwapSeats: (seatA: string, seatB: string) => void;
  onAssignStudentToSeat: (studentId: string, seatId: string | null) => void;
  onUpdateStudent: (student: Student) => void;
  onAutoArrangeSeats: (mode: 'alphabetical' | 'shuffle') => void;
  onClearAllSeats: () => void;
}

interface DragState {
  student: Student;
  sourceSeatId: string | null;
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  isDragging: boolean;
}

const STATUS_LABEL: Record<AttendanceStatus, { text: string; colorClass: string }> = {
  present: { text: 'حاضر', colorClass: 'text-emerald-700 dark:text-emerald-400' },
  late: { text: 'متأخر', colorClass: 'text-amber-700 dark:text-amber-400' },
  absent: { text: 'غائب', colorClass: 'text-red-600 dark:text-red-400' },
  excused: { text: 'مستأذن', colorClass: 'text-sky-700 dark:text-sky-400' },
};

export const SeatingChartView: React.FC<SeatingChartViewProps> = ({
  students,
  seatLayout,
  editMode,
  onUpdateSeatLayout,
  onAssignOrSwapSeats,
  onAssignStudentToSeat,
  onUpdateStudent,
  onAutoArrangeSeats,
  onClearAllSeats,
}) => {
  const [mode, setMode] = useState<'interact' | 'arrange'>('arrange');
  const [selectedSeatId, setSelectedSeatId] = useState<string | null>(null);
  const [selectedUnassignedId, setSelectedUnassignedId] = useState<string | null>(null);
  const [traySearch, setTraySearch] = useState<string>('');

  // Unified Pointer Drag & Drop State (works on mouse + touch + smartboard pen)
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [hoverSeatId, setHoverSeatId] = useState<string | null>(null);
  const [hoverTray, setHoverTray] = useState<boolean>(false);
  const dragStateRef = useRef<DragState | null>(null);
  const justDraggedRef = useRef<boolean>(false);
  dragStateRef.current = dragState;

  useEffect(() => {
    if (editMode) {
      setMode('arrange');
    }
  }, [editMode]);

  // Global window pointer listeners during active drag
  useEffect(() => {
    if (!dragState) return;

    const handleMove = (e: PointerEvent) => {
      const cur = dragStateRef.current;
      if (!cur) return;
      const dist = Math.hypot(e.clientX - cur.startX, e.clientY - cur.startY);
      const isNowDragging = cur.isDragging || dist > 6;

      setDragState({
        ...cur,
        currentX: e.clientX,
        currentY: e.clientY,
        isDragging: isNowDragging,
      });

      if (isNowDragging) {
        const el = document.elementFromPoint(e.clientX, e.clientY);
        const seatEl = el?.closest('[data-seat-id]') as HTMLElement | null;
        const trayEl = el?.closest('[data-unassigned-tray]') as HTMLElement | null;
        setHoverSeatId(seatEl?.dataset.seatId ?? null);
        setHoverTray(Boolean(trayEl && !seatEl));
      }
    };

    const handleUp = (e: PointerEvent) => {
      const cur = dragStateRef.current;
      if (cur?.isDragging) {
        justDraggedRef.current = true;
        window.setTimeout(() => {
          justDraggedRef.current = false;
        }, 60);

        const el = document.elementFromPoint(e.clientX, e.clientY);
        const seatEl = el?.closest('[data-seat-id]') as HTMLElement | null;
        const trayEl = el?.closest('[data-unassigned-tray]') as HTMLElement | null;
        const targetSeatId = seatEl?.dataset.seatId ?? null;

        if (targetSeatId) {
          if (cur.sourceSeatId && cur.sourceSeatId !== targetSeatId) {
            onAssignOrSwapSeats(cur.sourceSeatId, targetSeatId);
          } else if (!cur.sourceSeatId) {
            onAssignStudentToSeat(cur.student.id, targetSeatId);
          }
          setSelectedSeatId(null);
          setSelectedUnassignedId(null);
        } else if (trayEl && cur.sourceSeatId) {
          onAssignStudentToSeat(cur.student.id, null);
          setSelectedSeatId(null);
        }
      }

      setDragState(null);
      setHoverSeatId(null);
      setHoverTray(false);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [dragState !== null, onAssignOrSwapSeats, onAssignStudentToSeat]);

  const startPointerDrag = (
    e: React.PointerEvent,
    student: Student,
    sourceSeatId: string | null
  ) => {
    if (mode !== 'arrange' || e.button > 0) return;
    setDragState({
      student,
      sourceSeatId,
      startX: e.clientX,
      startY: e.clientY,
      currentX: e.clientX,
      currentY: e.clientY,
      isDragging: false,
    });
  };

  const seatMap = useMemo(() => {
    const map = new Map<string, Student>();
    for (const s of students) {
      if (s.seatId) map.set(s.seatId, s);
    }
    return map;
  }, [students]);

  const unassignedStudents = useMemo(() => {
    const list = students.filter((s) => !s.seatId);
    const q = traySearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (s) => s.name.toLowerCase().includes(q) || s.rollNumber.toLowerCase().includes(q)
    );
  }, [students, traySearch]);

  const totalUnassigned = useMemo(
    () => students.filter((s) => !s.seatId).length,
    [students]
  );

  const handleDeskClick = (seatId: string) => {
    if (justDraggedRef.current) return;
    const occupant = seatMap.get(seatId);

    if (mode === 'arrange') {
      if (selectedUnassignedId) {
        onAssignStudentToSeat(selectedUnassignedId, seatId);
        setSelectedUnassignedId(null);
        setSelectedSeatId(null);
        return;
      }

      if (!selectedSeatId) {
        if (occupant) setSelectedSeatId(seatId);
        return;
      }

      if (selectedSeatId === seatId) {
        setSelectedSeatId(null);
        return;
      }

      onAssignOrSwapSeats(selectedSeatId, seatId);
      setSelectedSeatId(null);
      return;
    }

    if (occupant) {
      setSelectedSeatId((prev) => (prev === seatId ? null : seatId));
    }
  };

  const selectedDeskStudent = selectedSeatId ? seatMap.get(selectedSeatId) ?? null : null;

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-6 dark:bg-slate-950">
      <div className="mx-auto max-w-[1400px] space-y-6">
        {/* Controls Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              مخطط أماكن الجلوس في الصف
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {mode === 'interact'
                ? 'اضغط على أي مقعد لتسجيل الحضور أو منح نقاط المشاركة مباشرة من الخريطة'
                : 'اسحب أي طالب وأفلته على أي مقعد لترتيب الصف بطريقتك الخاصة، أو اضغط «تفريغ المقاعد» لترتيب الجميع من الصفر'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => {
                  setMode('arrange');
                  setSelectedSeatId(null);
                }}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                  mode === 'arrange'
                    ? 'bg-teal-700 text-white dark:bg-teal-600'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                <span>ترتيب وسحب وإفلات</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('interact');
                  setSelectedSeatId(null);
                  setSelectedUnassignedId(null);
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                  mode === 'interact'
                    ? 'bg-teal-700 text-white dark:bg-teal-600'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                تفاعل الحصة
              </button>
            </div>

            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-800 dark:bg-slate-900">
              <span className="text-slate-500 dark:text-slate-400">الصفوف:</span>
              <select
                value={seatLayout.rows}
                onChange={(e) =>
                  onUpdateSeatLayout({ ...seatLayout, rows: Number(e.target.value) })
                }
                className="bg-transparent font-mono-tabular font-bold text-slate-900 outline-none dark:text-white"
              >
                {[3, 4, 5, 6, 7, 8].map((n) => (
                  <option key={n} value={n} className="dark:bg-slate-900">
                    {n}
                  </option>
                ))}
              </select>
              <span className="text-slate-300 dark:text-slate-700">|</span>
              <span className="text-slate-500 dark:text-slate-400">الأعمدة:</span>
              <select
                value={seatLayout.cols}
                onChange={(e) =>
                  onUpdateSeatLayout({ ...seatLayout, cols: Number(e.target.value) })
                }
                className="bg-transparent font-mono-tabular font-bold text-slate-900 outline-none dark:text-white"
              >
                {[4, 5, 6, 7, 8].map((n) => (
                  <option key={n} value={n} className="dark:bg-slate-900">
                    {n}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => {
                onClearAllSeats();
                setMode('arrange');
                setSelectedSeatId(null);
                setSelectedUnassignedId(null);
              }}
              className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900 whitespace-nowrap hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
            >
              <Eraser className="h-4 w-4" />
              <span>تفريغ المقاعد للترتيب اليدوي</span>
            </button>

            <button
              type="button"
              onClick={() => onAutoArrangeSeats('alphabetical')}
              className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 whitespace-nowrap hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <SortAsc className="h-4 w-4" />
              <span>ترتيب أبجدي</span>
            </button>

            <button
              type="button"
              onClick={() => onAutoArrangeSeats('shuffle')}
              className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 whitespace-nowrap hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Shuffle className="h-4 w-4" />
              <span>توزيع عشوائي</span>
            </button>
          </div>
        </div>

        {/* Selected Student Quick Action Bar */}
        {selectedDeskStudent && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-teal-300 bg-teal-50/70 px-5 py-3 dark:border-teal-800 dark:bg-teal-950/40">
            <div className="flex items-center gap-3">
              <span className="font-mono-tabular text-xs font-bold text-teal-800 dark:text-teal-300">
                #{selectedDeskStudent.rollNumber}
              </span>
              {editMode ? (
                <input
                  type="text"
                  value={selectedDeskStudent.name}
                  onChange={(e) =>
                    onUpdateStudent({ ...selectedDeskStudent, name: e.target.value })
                  }
                  className="rounded-md border border-amber-400 bg-white px-2.5 py-1 text-sm font-bold text-slate-900 outline-none focus:border-teal-600 dark:border-amber-700 dark:bg-slate-900 dark:text-white"
                />
              ) : (
                <span className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {selectedDeskStudent.name}
                </span>
              )}
              <span className={`text-xs font-semibold ${STATUS_LABEL[selectedDeskStudent.attendance].colorClass}`}>
                ({STATUS_LABEL[selectedDeskStudent.attendance].text})
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onUpdateStudent({ ...selectedDeskStudent, attendance: 'present' })
                }
                className="flex items-center gap-1 rounded-md border border-emerald-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:bg-slate-900 dark:text-emerald-400"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>حاضر</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateStudent({ ...selectedDeskStudent, attendance: 'late' })
                }
                className="flex items-center gap-1 rounded-md border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-50 dark:border-amber-800 dark:bg-slate-900 dark:text-amber-400"
              >
                <Clock3 className="h-3.5 w-3.5" />
                <span>متأخر</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateStudent({ ...selectedDeskStudent, attendance: 'absent' })
                }
                className="flex items-center gap-1 rounded-md border border-red-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-800 dark:bg-slate-900 dark:text-red-400"
              >
                <XCircle className="h-3.5 w-3.5" />
                <span>غائب</span>
              </button>

              {mode === 'arrange' && (
                <button
                  type="button"
                  onClick={() => {
                    onAssignStudentToSeat(selectedDeskStudent.id, null);
                    setSelectedSeatId(null);
                  }}
                  className="flex items-center gap-1 rounded-md border border-red-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-800 dark:bg-slate-900 dark:text-red-400"
                >
                  <UserMinus className="h-3.5 w-3.5" />
                  <span>إرجاع لقائمة الأسماء</span>
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  onUpdateStudent({
                    ...selectedDeskStudent,
                    points: selectedDeskStudent.points + 1,
                  })
                }
                className="flex items-center gap-1 rounded-md bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>نقطة مشاركة ({selectedDeskStudent.points})</span>
              </button>
            </div>
          </div>
        )}

        {/* Main Workspace: Side-by-Side Drag-and-Drop Student Names List + Classroom Desks */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Student Names Drag & Drop Panel */}
          {(mode === 'arrange' || totalUnassigned > 0) && (
            <div
              data-unassigned-tray="true"
              className={`flex flex-col rounded-2xl border p-4 transition-colors lg:col-span-4 ${
                hoverTray
                  ? 'border-teal-600 bg-teal-50/70 ring-2 ring-teal-500/30 dark:border-teal-500 dark:bg-teal-950/40'
                  : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <UserX className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                  <span>الأسماء للسحب والإفلات ({totalUnassigned})</span>
                </div>
                {totalUnassigned === 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onClearAllSeats();
                      setSelectedSeatId(null);
                    }}
                    className="text-xs font-semibold text-amber-700 hover:underline dark:text-amber-400"
                  >
                    إفراغ الكل
                  </button>
                )}
              </div>

              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                اسحب أي اسم وأفلته على المقعد المطلوب، أو اسحب أي طالب من مقعده وأفلته هنا لإخلائه.
              </p>

              <div className="relative mt-3">
                <Search className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={traySearch}
                  onChange={(e) => setTraySearch(e.target.value)}
                  placeholder="بحث باسم الطالب..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-8 pl-3 text-xs text-slate-900 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="mt-3 max-h-[540px] flex-1 space-y-1.5 overflow-y-auto pr-0.5">
                {unassignedStudents.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                    {totalUnassigned === 0
                      ? 'جميع الطلبة موزعون على المقاعد حالياً. اضغط «تفريغ المقاعد للترتيب اليدوي» لإعادة توزيعهم بالسحب والإفلات.'
                      : 'لا توجد نتائج مطابقة للبحث.'}
                  </div>
                ) : (
                  unassignedStudents.map((st) => {
                    const isBeingDragged =
                      dragState?.isDragging && dragState.student.id === st.id;
                    const isTapSelected = selectedUnassignedId === st.id;

                    return (
                      <div
                        key={st.id}
                        role="button"
                        tabIndex={0}
                        onPointerDown={(e) => startPointerDrag(e, st, null)}
                        onClick={() => {
                          if (justDraggedRef.current) return;
                          setMode('arrange');
                          setSelectedUnassignedId((prev) => (prev === st.id ? null : st.id));
                        }}
                        className={`flex cursor-grab items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-semibold select-none touch-none transition-all active:cursor-grabbing ${
                          isBeingDragged
                            ? 'opacity-40'
                            : isTapSelected
                            ? 'border-teal-600 bg-teal-700 text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-teal-500 hover:bg-teal-50/50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
                        }`}
                      >
                        <div className="flex items-center gap-2 truncate">
                          <GripVertical
                            className={`h-3.5 w-3.5 shrink-0 ${
                              isTapSelected ? 'text-white/80' : 'text-slate-400'
                            }`}
                          />
                          <span className="truncate">{st.name}</span>
                        </div>
                        <span
                          className={`font-mono-tabular text-[11px] ${
                            isTapSelected ? 'text-white/80' : 'text-slate-400'
                          }`}
                        >
                          #{st.rollNumber}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* Classroom Desks Grid */}
          <div
            className={
              mode === 'arrange' || totalUnassigned > 0
                ? 'space-y-4 lg:col-span-8'
                : 'space-y-4 lg:col-span-12'
            }
          >
            {/* Classroom Front Smartboard Indicator */}
            <div className="mx-auto max-w-2xl rounded-xl border border-slate-300 bg-slate-900 py-3 text-center text-sm font-bold text-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
              واجهة السبورة الذكية وطاولة المدرس
            </div>

            <div className="space-y-3 overflow-x-auto pb-2">
              {Array.from({ length: seatLayout.rows }).map((_, rIdx) => (
                <div
                  key={rIdx}
                  className="grid min-w-[640px] gap-2.5"
                  style={{
                    gridTemplateColumns: `repeat(${seatLayout.cols}, minmax(0, 1fr))`,
                  }}
                >
                  {Array.from({ length: seatLayout.cols }).map((__, cIdx) => {
                    const seatId = `r${rIdx}-c${cIdx}`;
                    const occupant = seatMap.get(seatId);
                    const isSelected = selectedSeatId === seatId;
                    const isDropTarget =
                      dragState?.isDragging && hoverSeatId === seatId;
                    const isBeingDragged =
                      dragState?.isDragging && dragState.sourceSeatId === seatId;
                    const statusInfo = occupant ? STATUS_LABEL[occupant.attendance] : null;

                    return (
                      <div
                        key={seatId}
                        data-seat-id={seatId}
                        role="button"
                        tabIndex={0}
                        onPointerDown={(e) => {
                          if (occupant && mode === 'arrange') {
                            startPointerDrag(e, occupant, seatId);
                          }
                        }}
                        onClick={() => handleDeskClick(seatId)}
                        className={`flex min-h-[96px] flex-col justify-between rounded-xl border p-3 text-right select-none transition-all ${
                          mode === 'arrange' && occupant
                            ? 'cursor-grab touch-none active:cursor-grabbing'
                            : 'cursor-pointer'
                        } ${
                          isDropTarget
                            ? 'scale-[1.03] border-teal-600 bg-teal-50 ring-2 ring-teal-500/50 dark:border-teal-400 dark:bg-teal-950/60'
                            : isBeingDragged
                            ? 'opacity-40'
                            : isSelected
                            ? 'border-teal-600 bg-teal-50 ring-2 ring-teal-500/30 dark:border-teal-400 dark:bg-teal-950/50'
                            : occupant
                            ? occupant.attendance === 'absent'
                              ? 'border-red-200 bg-red-50/40 hover:border-red-300 dark:border-red-900/60 dark:bg-red-950/20'
                              : 'border-slate-200 bg-white hover:border-teal-400 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-teal-600'
                            : 'border-dashed border-slate-300 bg-slate-100/60 hover:border-teal-500 dark:border-slate-700 dark:bg-slate-900/40'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between text-[11px] text-slate-400 tabular-nums">
                          <span>مقعد {rIdx * seatLayout.cols + cIdx + 1}</span>
                          {occupant && (
                            <span className="flex items-center gap-0.5 font-semibold text-amber-600 dark:text-amber-400">
                              <Star className="h-3 w-3" />
                              {occupant.points}
                            </span>
                          )}
                        </div>

                        {occupant ? (
                          <div className="mt-1.5">
                            <div className="flex items-center gap-1 font-display text-xs font-bold text-slate-900 dark:text-white">
                              {mode === 'arrange' && (
                                <GripVertical className="h-3 w-3 shrink-0 text-slate-400" />
                              )}
                              <span className="truncate">{occupant.name}</span>
                            </div>
                            {statusInfo && (
                              <div className={`mt-1 text-[11px] font-semibold ${statusInfo.colorClass}`}>
                                {statusInfo.text}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="mt-2 text-center text-[11px] text-slate-400 dark:text-slate-500">
                            {isDropTarget ? 'أفلت هنا' : 'اسحب طالباً هنا'}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Floating Drag Ghost Preview */}
      {dragState?.isDragging && (
        <div
          style={{
            left: dragState.currentX + 12,
            top: dragState.currentY - 18,
          }}
          className="pointer-events-none fixed z-50 flex items-center gap-2 rounded-xl border-2 border-teal-600 bg-white px-3.5 py-2 text-xs font-bold text-slate-900 shadow-2xl dark:bg-slate-900 dark:text-white"
        >
          <GripVertical className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
          <span>{dragState.student.name}</span>
        </div>
      )}
    </div>
  );
};
