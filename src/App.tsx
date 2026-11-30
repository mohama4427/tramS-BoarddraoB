import { useCallback, useEffect, useState } from 'react';
import { pdfjsLib } from './utils/pdfSetup';
import { BookWhiteboardWorkspace } from './components/BookWhiteboardWorkspace';
import { ClassroomStatusBar } from './components/ClassroomStatusBar';
import { HomeDashboardView } from './components/HomeDashboardView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ScheduleView } from './components/ScheduleView';
import { SeatingChartView } from './components/SeatingChartView';
import { SettingsView } from './components/SettingsView';
import { StudentsView } from './components/StudentsView';
import { TopBar } from './components/TopBar';
import { WindowsInstallModal } from './components/WindowsInstallModal';
import { usePWAInstall } from './hooks/usePWAInstall';
import {
  DEFAULT_PERIODS,
  DEFAULT_SCHEDULE,
  DEFAULT_SEAT_LAYOUT,
  DEFAULT_SETTINGS,
  DEFAULT_STUDENTS,
  WHITEBOARD_BOOK,
} from './data/defaultData';
import {
  BehaviorLogEntry,
  BookItem,
  ClassroomSettings,
  PageAnnotations,
  PeriodTime,
  ScheduleEntry,
  SeatLayoutConfig,
  Student,
  WorkspaceTab,
} from './types/classroom';
import {
  clearAllSavedData,
  loadAllAnnotations,
  loadClassroomState,
  PersistedClassroomState,
  saveAllAnnotations,
  saveBookBinary,
  saveClassroomState,
} from './utils/storage';
import { formatTime12h } from './utils/timeFormat';

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('home');
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [editMode, setEditMode] = useState<boolean>(false);

  const [studentsSubTab, setStudentsSubTab] = useState<'roster' | 'disruptions'>('roster');
  const [showWindowsInstallModal, setShowWindowsInstallModal] = useState(false);
  const pwaInstall = usePWAInstall();

  const [initialState] = useState<PersistedClassroomState>(() => {
    const saved = loadClassroomState(DEFAULT_SETTINGS);
    return (
      saved ?? {
        settings: DEFAULT_SETTINGS,
        students: DEFAULT_STUDENTS,
        behaviorLogs: [],
        seatLayout: DEFAULT_SEAT_LAYOUT,
        periods: DEFAULT_PERIODS,
        schedule: DEFAULT_SCHEDULE,
        customBooks: [],
      }
    );
  });

  const [settings, setSettings] = useState<ClassroomSettings>(initialState.settings);
  const [students, setStudents] = useState<Student[]>(initialState.students);
  const [behaviorLogs, setBehaviorLogs] = useState<BehaviorLogEntry[]>(initialState.behaviorLogs);
  const [seatLayout, setSeatLayout] = useState<SeatLayoutConfig>(initialState.seatLayout);
  const [periods, setPeriods] = useState<PeriodTime[]>(initialState.periods);
  const [schedule, setSchedule] = useState<ScheduleEntry[]>(initialState.schedule);
  const [customBooks, setCustomBooks] = useState<BookItem[]>(initialState.customBooks);
  const [selectedBookId, setSelectedBookId] = useState<string>(WHITEBOARD_BOOK.id);
  const [annotations, setAnnotations] = useState<Record<string, PageAnnotations>>(() =>
    loadAllAnnotations()
  );

  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.theme === 'dark');
  }, [settings.theme]);

  // Persist classroom state
  useEffect(() => {
    saveClassroomState({
      settings,
      students,
      behaviorLogs,
      seatLayout,
      periods,
      schedule,
      customBooks,
    });
  }, [settings, students, behaviorLogs, seatLayout, periods, schedule, customBooks]);

  // Persist annotations
  useEffect(() => {
    saveAllAnnotations(annotations);
  }, [annotations]);

  // Listen for browser fullscreen changes
  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    if (!isFullscreen) {
      setIsFullscreen(true);
      try {
        if (document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
        }
      } catch {
        // Fallback distraction-free mode remains active if iframe restricts native fullscreen
      }
    } else {
      setIsFullscreen(false);
      try {
        if (document.fullscreenElement && document.exitFullscreen) {
          await document.exitFullscreen();
        }
      } catch {
        // Ignore
      }
    }
  }, [isFullscreen]);

  const handleToggleTheme = useCallback(() => {
    setSettings((prev) => ({
      ...prev,
      theme: prev.theme === 'light' ? 'dark' : 'light',
    }));
  }, []);

  // Book & annotation handlers
  const handleAddCustomBook = useCallback((book: BookItem) => {
    setCustomBooks((prev) => [...prev, book]);
  }, []);

  const handleDeleteCustomBook = useCallback((bookId: string) => {
    setCustomBooks((prev) => prev.filter((b) => b.id !== bookId));
  }, []);

  const handleUpdateCustomBook = useCallback((book: BookItem) => {
    setCustomBooks((prev) => prev.map((b) => (b.id === book.id ? book : b)));
  }, []);

  const handleChangeAnnotations = useCallback((pageKey: string, next: PageAnnotations) => {
    setAnnotations((prev) => ({ ...prev, [pageKey]: next }));
  }, []);

  // Upload one or multiple PDF books linked directly to a schedule subject
  const handleUploadPdfForSubject = useCallback(
    async (files: File[], subjectName: string) => {
      const validFiles = files.filter(
        (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
      );
      if (validFiles.length === 0) return;

      const addedBooks: BookItem[] = [];
      for (let i = 0; i < validFiles.length; i++) {
        const file = validFiles[i];
        const buffer = await file.arrayBuffer();
        const loadedPdf = await pdfjsLib.getDocument({ data: buffer.slice(0) }).promise;
        const newId = `pdf-${Date.now()}-${i}`;
        await saveBookBinary({
          id: newId,
          kind: 'pdf',
          pdfData: buffer,
        });

        addedBooks.push({
          id: newId,
          title: file.name.replace(/\.pdf$/i, ''),
          subject: subjectName,
          grade: settings.className,
          kind: 'pdf',
          totalPages: loadedPdf.numPages,
          createdAt: Date.now() + i,
        });
      }

      if (addedBooks.length > 0) {
        setCustomBooks((prev) => [...prev, ...addedBooks]);
        setSelectedBookId(addedBooks[0].id);
      }
    },
    [settings.className]
  );

  const handleOpenBoard = useCallback((bookId?: string) => {
    if (bookId) {
      setSelectedBookId(bookId);
    }
    setActiveTab('books');
  }, []);

  // Schedule handlers
  const handleUpdateScheduleSlot = useCallback((entry: ScheduleEntry) => {
    setSchedule((prev) => {
      const exists = prev.some(
        (s) => s.day === entry.day && s.periodId === entry.periodId
      );
      if (exists) {
        return prev.map((s) =>
          s.day === entry.day && s.periodId === entry.periodId ? entry : s
        );
      }
      return [...prev, entry];
    });
  }, []);

  const handleUpdatePeriodTime = useCallback((updatedPeriod: PeriodTime) => {
    setPeriods((prev) =>
      prev.map((p) => (p.id === updatedPeriod.id ? updatedPeriod : p))
    );
  }, []);

  const handleAddPeriod = useCallback((isBreak: boolean) => {
    setPeriods((prev) => {
      const last = prev[prev.length - 1];
      const nextIndex = prev.length + 1;
      let start = '13:15';
      let end = '14:00';
      if (last) {
        const [lh, lm] = last.endTime.split(':').map(Number);
        const startMin = lh * 60 + lm + 5;
        const endMin = startMin + (isBreak ? 20 : 45);
        start = `${String(Math.floor(startMin / 60) % 24).padStart(2, '0')}:${String(startMin % 60).padStart(2, '0')}`;
        end = `${String(Math.floor(endMin / 60) % 24).padStart(2, '0')}:${String(endMin % 60).padStart(2, '0')}`;
      }
      const newPeriod: PeriodTime = {
        id: `p-${Date.now()}`,
        index: nextIndex,
        label: isBreak ? 'استراحة إضافية' : `الحصة ${nextIndex}`,
        startTime: start,
        endTime: end,
        isBreak,
      };
      return [...prev, newPeriod];
    });
  }, []);

  const handleDeletePeriod = useCallback((periodId: string) => {
    setPeriods((prev) => prev.filter((p) => p.id !== periodId));
    setSchedule((prev) => prev.filter((s) => s.periodId !== periodId));
  }, []);

  // Student handlers
  const handleUpdateStudent = useCallback((updated: Student) => {
    setStudents((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
  }, []);

  const handleAddStudent = useCallback(
    (name: string, rollNumber: string, note: string) => {
      const occupied = new Set(students.map((s) => s.seatId).filter(Boolean));
      let freeSeat: string | null = null;
      for (let r = 0; r < seatLayout.rows && !freeSeat; r++) {
        for (let c = 0; c < seatLayout.cols && !freeSeat; c++) {
          const id = `r${r}-c${c}`;
          if (!occupied.has(id)) freeSeat = id;
        }
      }

      const newStudent: Student = {
        id: `st-${Date.now()}`,
        rollNumber,
        name,
        attendance: 'present',
        points: 0,
        note,
        seatId: freeSeat,
      };
      setStudents((prev) => [...prev, newStudent]);
    },
    [students, seatLayout]
  );

  const handleDeleteStudent = useCallback((id: string) => {
    setStudents((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const handleMarkAllPresent = useCallback(() => {
    setStudents((prev) => prev.map((s) => ({ ...s, attendance: 'present' })));
  }, []);

  // Monitor Disruptions Log handlers
  const handleAddBehaviorLog = useCallback(
    (entry: Omit<BehaviorLogEntry, 'id' | 'timestamp'>) => {
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const timePart = formatTime12h(hhmm);
      const datePart = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}`;
      const newEntry: BehaviorLogEntry = {
        ...entry,
        id: `beh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: `${timePart} · ${datePart}`,
      };
      setBehaviorLogs((prev) => [newEntry, ...prev]);
    },
    []
  );

  const handleDeleteBehaviorLog = useCallback((id: string) => {
    setBehaviorLogs((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const handleClearBehaviorLogs = useCallback(() => {
    setBehaviorLogs([]);
  }, []);

  const handleSelectTopTab = useCallback((tab: WorkspaceTab) => {
    if (tab === 'students') {
      setStudentsSubTab('roster');
    }
    setActiveTab(tab);
  }, []);

  const handleOpenDisruptions = useCallback(() => {
    setStudentsSubTab('disruptions');
    setActiveTab('students');
  }, []);

  // Seating handlers
  const handleAssignOrSwapSeats = useCallback((seatA: string, seatB: string) => {
    setStudents((prev) =>
      prev.map((s) => {
        if (s.seatId === seatA) return { ...s, seatId: seatB };
        if (s.seatId === seatB) return { ...s, seatId: seatA };
        return s;
      })
    );
  }, []);

  const handleAssignStudentToSeat = useCallback(
    (studentId: string, seatId: string | null) => {
      setStudents((prev) =>
        prev.map((s) => {
          if (s.id === studentId) return { ...s, seatId };
          if (seatId && s.seatId === seatId) return { ...s, seatId: null };
          return s;
        })
      );
    },
    []
  );

  const handleAutoArrangeSeats = useCallback(
    (mode: 'alphabetical' | 'shuffle') => {
      setStudents((prev) => {
        const list = [...prev];
        if (mode === 'alphabetical') {
          list.sort((a, b) => a.name.localeCompare(b.name, 'ar'));
        } else {
          for (let i = list.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [list[i], list[j]] = [list[j], list[i]];
          }
        }

        const totalSeats = seatLayout.rows * seatLayout.cols;
        return list.map((s, idx) => {
          if (idx >= totalSeats) return { ...s, seatId: null };
          const r = Math.floor(idx / seatLayout.cols);
          const c = idx % seatLayout.cols;
          return { ...s, seatId: `r${r}-c${c}` };
        });
      });
    },
    [seatLayout]
  );

  const handleClearAllSeats = useCallback(() => {
    setStudents((prev) => prev.map((s) => ({ ...s, seatId: null })));
  }, []);

  // Backup & Reset handlers
  const handleExportBackup = useCallback(() => {
    const payload = {
      settings,
      students,
      behaviorLogs,
      seatLayout,
      periods,
      schedule,
      annotations,
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kirkuk-3a-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }, [settings, students, behaviorLogs, seatLayout, periods, schedule, annotations]);

  const handleImportBackup = useCallback(async (file: File) => {
    const text = await file.text();
    const parsed = JSON.parse(text);
    if (!parsed || !Array.isArray(parsed.students) || !parsed.settings) {
      throw new Error('Invalid backup format');
    }
    setSettings({ ...DEFAULT_SETTINGS, ...parsed.settings });
    setStudents(parsed.students);
    setBehaviorLogs(Array.isArray(parsed.behaviorLogs) ? parsed.behaviorLogs : []);
    if (parsed.seatLayout) setSeatLayout(parsed.seatLayout);
    if (Array.isArray(parsed.periods)) setPeriods(parsed.periods);
    if (Array.isArray(parsed.schedule)) setSchedule(parsed.schedule);
    if (parsed.annotations) setAnnotations(parsed.annotations);
  }, []);

  const handleResetDefaults = useCallback(() => {
    clearAllSavedData();
    setSettings(DEFAULT_SETTINGS);
    setStudents(DEFAULT_STUDENTS);
    setBehaviorLogs([]);
    setSeatLayout(DEFAULT_SEAT_LAYOUT);
    setPeriods(DEFAULT_PERIODS);
    setSchedule(DEFAULT_SCHEDULE);
    setCustomBooks([]);
    setAnnotations({});
  }, []);

  // When on full-screen board tab, hide status bar (and hide TopBar in fullscreen so board fills 100% of screen)
  const showTopBar = !(isFullscreen && activeTab === 'books');
  const showStatusBar = !isFullscreen && activeTab !== 'books';

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {showTopBar && (
        <TopBar
          activeTab={activeTab}
          onSelectTab={handleSelectTopTab}
          isFullscreen={isFullscreen}
          onToggleFullscreen={handleToggleFullscreen}
        />
      )}

      {showStatusBar && (
        <ClassroomStatusBar
          settings={settings}
          onUpdateSettings={setSettings}
          periods={periods}
          schedule={schedule}
          students={students}
          editMode={editMode}
          isAppInstalled={pwaInstall.isInstalled}
          onToggleEditMode={() => setEditMode((v) => !v)}
          onToggleTheme={handleToggleTheme}
          onOpenScheduleTimer={() => setActiveTab('schedule')}
          onOpenSettings={() => setActiveTab('settings')}
          onOpenWindowsInstall={() => setShowWindowsInstallModal(true)}
        />
      )}

      <main className="flex min-h-0 flex-1 overflow-hidden">
        {activeTab === 'home' && (
          <HomeDashboardView
            settings={settings}
            onUpdateSettings={setSettings}
            onUpdateScheduleSlot={handleUpdateScheduleSlot}
            editMode={editMode}
            periods={periods}
            schedule={schedule}
            students={students}
            behaviorLogs={behaviorLogs}
            customBooks={customBooks}
            onOpenBoard={handleOpenBoard}
            onNavigateTab={handleSelectTopTab}
            onOpenDisruptions={handleOpenDisruptions}
            onQuickUploadPdfForSubject={handleUploadPdfForSubject}
            onOpenWindowsInstall={() => setShowWindowsInstallModal(true)}
          />
        )}

        {activeTab === 'books' && (
          <BookWhiteboardWorkspace
            customBooks={customBooks}
            selectedBookId={selectedBookId}
            onSelectBookId={setSelectedBookId}
            onAddCustomBook={handleAddCustomBook}
            onDeleteCustomBook={handleDeleteCustomBook}
            onUpdateCustomBook={handleUpdateCustomBook}
            annotations={annotations}
            onChangeAnnotations={handleChangeAnnotations}
            settings={settings}
            periods={periods}
            schedule={schedule}
            students={students}
            editMode={editMode}
            isFullscreen={isFullscreen}
            onToggleFullscreen={handleToggleFullscreen}
            onBackHome={() => setActiveTab('home')}
          />
        )}

        {activeTab === 'schedule' && (
          <ScheduleView
            periods={periods}
            schedule={schedule}
            customBooks={customBooks}
            subjectTeachers={settings.subjectTeachers}
            editMode={editMode}
            onUpdateScheduleSlot={handleUpdateScheduleSlot}
            onUpdatePeriodTime={handleUpdatePeriodTime}
            onAddPeriod={handleAddPeriod}
            onDeletePeriod={handleDeletePeriod}
            onOpenBookOnBoard={(id) => handleOpenBoard(id)}
            onUploadPdfForSubject={handleUploadPdfForSubject}
          />
        )}

        {activeTab === 'students' && (
          <StudentsView
            students={students}
            behaviorLogs={behaviorLogs}
            settings={settings}
            editMode={editMode}
            initialSubTab={studentsSubTab}
            onUpdateStudent={handleUpdateStudent}
            onAddStudent={handleAddStudent}
            onDeleteStudent={handleDeleteStudent}
            onMarkAllPresent={handleMarkAllPresent}
            onAddBehaviorLog={handleAddBehaviorLog}
            onDeleteBehaviorLog={handleDeleteBehaviorLog}
            onClearBehaviorLogs={handleClearBehaviorLogs}
          />
        )}

        {activeTab === 'seating' && (
          <SeatingChartView
            students={students}
            seatLayout={seatLayout}
            editMode={editMode}
            onUpdateSeatLayout={setSeatLayout}
            onAssignOrSwapSeats={handleAssignOrSwapSeats}
            onAssignStudentToSeat={handleAssignStudentToSeat}
            onUpdateStudent={handleUpdateStudent}
            onAutoArrangeSeats={handleAutoArrangeSeats}
            onClearAllSeats={handleClearAllSeats}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            settings={settings}
            onUpdateSettings={setSettings}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            onResetDefaults={handleResetDefaults}
          />
        )}
      </main>

      <WindowsInstallModal
        open={showWindowsInstallModal}
        onClose={() => setShowWindowsInstallModal(false)}
        isInstallable={pwaInstall.isInstallable}
        isInstalled={pwaInstall.isInstalled}
        isIOS={pwaInstall.isIOS}
        isInsideIframe={pwaInstall.isInsideIframe}
        browserHint={pwaInstall.browserHint}
        onInstallNative={pwaInstall.install}
      />

      <OfflineIndicator />
    </div>
  );
}
