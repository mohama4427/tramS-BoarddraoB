import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { pdfjsLib } from '../utils/pdfSetup';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Circle,
  Clock,
  Download,
  Eraser,
  FileUp,
  GripVertical,
  Hand,
  Highlighter,
  Layers,
  Maximize2,
  Minimize2,
  Minus,
  Monitor,
  MousePointer2,
  Move,
  Palette,
  PenTool,
  Plus,
  Redo2,
  RotateCcw,
  Shapes,
  Square,
  Timer,
  Trash2,
  Type,
  Undo2,
  Users,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { DAYS_LIST, WHITEBOARD_BOOK } from '../data/defaultData';
import {
  BoardBackground,
  BoardPattern,
  BookItem,
  ClassroomSettings,
  DayKey,
  DrawingTool,
  PageAnnotations,
  PeriodTime,
  ScheduleEntry,
  Student,
} from '../types/classroom';
import { drawStrokeOnCtx } from '../utils/inkRenderer';
import { deleteBookBinary, getBookBinary, saveBookBinary } from '../utils/storage';
import { formatClock12h, formatTime12h } from '../utils/timeFormat';
import { CanvasPageStage } from './CanvasPageStage';

interface BookWhiteboardWorkspaceProps {
  customBooks: BookItem[];
  selectedBookId: string;
  onSelectBookId: (id: string) => void;
  onAddCustomBook: (book: BookItem) => void;
  onDeleteCustomBook: (bookId: string) => void;
  onUpdateCustomBook: (book: BookItem) => void;
  annotations: Record<string, PageAnnotations>;
  onChangeAnnotations: (pageKey: string, next: PageAnnotations) => void;
  settings: ClassroomSettings;
  periods: PeriodTime[];
  schedule: ScheduleEntry[];
  students: Student[];
  editMode: boolean;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  onBackHome?: () => void;
}

const SUBJECT_OPTIONS = [
  'أحياء',
  'E (إنجليزي)',
  'اجتماعيات',
  'رياضيات',
  'فيزياء',
  'عربي',
  'فرنسي',
  'كيمياء',
  'إسلامية',
  'فنية',
  'عام / أخرى',
];

const PEN_COLORS = [
  { label: 'أسود', value: '#0F172A' },
  { label: 'أحمر', value: '#DC2626' },
  { label: 'أزرق', value: '#0284C7' },
  { label: 'أخضر', value: '#059669' },
  { label: 'أبيض', value: '#FFFFFF' },
  { label: 'أصفر', value: '#FACC15' },
  { label: 'سماوي', value: '#38BDF8' },
  { label: 'بنفسجي', value: '#9333EA' },
];

const QUICK_COLORS = [
  PEN_COLORS[0],
  PEN_COLORS[1],
  PEN_COLORS[2],
  PEN_COLORS[3],
  PEN_COLORS[4],
];
const STROKE_WIDTHS = [3, 6, 11];

const BOARD_BG_OPTIONS: {
  id: BoardBackground;
  label: string;
  previewColor: string;
  isDark?: boolean;
}[] = [
  { id: 'white', label: 'بيضاء', previewColor: '#FFFFFF' },
  { id: 'cream', label: 'كريمية', previewColor: '#FAF6EA' },
  { id: 'greenboard', label: 'خضراء', previewColor: '#114B32', isDark: true },
  { id: 'blackboard', label: 'سوداء', previewColor: '#090D16', isDark: true },
  { id: 'darkboard', label: 'كحلية', previewColor: '#0F172A', isDark: true },
];

const BOARD_PATTERN_OPTIONS: { id: BoardPattern; label: string }[] = [
  { id: 'plain', label: 'سادة' },
  { id: 'ruled', label: 'مسطرة' },
  { id: 'grid', label: 'مربعات' },
];

const SHAPE_TOOLS: {
  id: 'line' | 'arrow' | 'rect' | 'circle';
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'line', label: 'خط مستقيم', icon: Minus },
  { id: 'arrow', label: 'سهم', icon: ArrowRight },
  { id: 'rect', label: 'مستطيل', icon: Square },
  { id: 'circle', label: 'دائرة', icon: Circle },
];

const PDF_LOGICAL_W = 800;
const PDF_MARGIN_X = 460;
const PDF_MARGIN_Y = 48;

export const BookWhiteboardWorkspace: React.FC<BookWhiteboardWorkspaceProps> = ({
  customBooks,
  selectedBookId,
  onSelectBookId,
  onAddCustomBook,
  onDeleteCustomBook,
  onUpdateCustomBook,
  annotations,
  onChangeAnnotations,
  settings,
  periods,
  schedule,
  students,
  editMode,
  isFullscreen = false,
  onToggleFullscreen,
  onBackHome,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const liveLessonBar = useMemo(() => {
    const jsDay = now.getDay();
    const todayObj = DAYS_LIST.find((d) => d.jsDay === jsDay);
    const activeDayKey: DayKey = todayObj?.key ?? 'sun';
    const currentSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();

    const toSec = (hhmm: string) => {
      const [h, m] = hhmm.split(':').map(Number);
      return (h * 60 + m) * 60;
    };

    let activePeriod: PeriodTime | null = null;
    let nextPeriod: PeriodTime | null = null;
    for (let i = 0; i < periods.length; i++) {
      const p = periods[i];
      const s = toSec(p.startTime);
      const e = toSec(p.endTime);
      if (currentSec >= s && currentSec < e) {
        activePeriod = p;
        nextPeriod = periods[i + 1] ?? null;
        break;
      }
      if (currentSec < s && !nextPeriod) {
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

    let remainingSeconds: number | null = null;
    let remainingLabel = '';
    if (activePeriod) {
      remainingSeconds = Math.max(0, toSec(activePeriod.endTime) - currentSec);
      const mins = Math.floor(remainingSeconds / 60);
      const secs = remainingSeconds % 60;
      remainingLabel = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }

    const activeSubject = activePeriod?.isBreak
      ? 'استراحة'
      : activeSlot?.subject ?? activePeriod?.label ?? null;

    const activeTeacher =
      activeSlot?.teacher?.trim() ||
      (activeSlot?.subject ? settings.subjectTeachers[activeSlot.subject.trim()]?.trim() : '') ||
      '';

    const clock12 = formatClock12h(now);
    const presentCount = students.filter(
      (s) => s.attendance === 'present' || s.attendance === 'late'
    ).length;

    return {
      clockLabel: `${clock12.time} ${clock12.period}`,
      activePeriod,
      activeSubject,
      activeTeacher,
      activeHomework: activeSlot?.homework?.trim() || '',
      nextPeriod,
      nextSubject: nextSlot?.subject ?? nextPeriod?.label ?? null,
      remainingSeconds,
      remainingLabel,
      isNearEnd: remainingSeconds !== null && remainingSeconds > 0 && remainingSeconds <= 300,
      presentCount,
      totalStudents: students.length,
    };
  }, [now, periods, schedule, settings.subjectTeachers, students]);

  const pdfBooks = useMemo(
    () => customBooks.filter((b) => b.kind === 'pdf'),
    [customBooks]
  );

  const [currentPage, setCurrentPage] = useState<number>(1);
  const [whiteboardPageCount, setWhiteboardPageCount] = useState<number>(5);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [uploadSubject, setUploadSubject] = useState<string>('فيزياء');
  const [drawerSubjectFilter, setDrawerSubjectFilter] = useState<string>('الكل');

  // Side Whiteboard ("سبورة جانبية") split state
  const [sideBoardOpen, setSideBoardOpen] = useState<boolean>(false);
  const [sideBoardWidthPct, setSideBoardWidthPct] = useState<number>(58);
  const [sideBoardPage, setSideBoardPage] = useState<number>(1);
  const [sideBoardPageCount, setSideBoardPageCount] = useState<number>(3);
  const [activeSurface, setActiveSurface] = useState<'main' | 'sideboard'>('main');

  // Compact bottom dock state
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [openPopover, setOpenPopover] = useState<'shapes' | 'style' | 'board' | 'pages' | null>(null);
  const [pageJumpInput, setPageJumpInput] = useState<string>('1');

  // Drawing tools (red pen default look matching classroom smartboard)
  const [tool, setTool] = useState<DrawingTool>('pen');
  const [lastShapeTool, setLastShapeTool] = useState<'line' | 'arrow' | 'rect' | 'circle'>('arrow');
  const [color, setColor] = useState<string>('#DC2626');
  const [strokeWidth, setStrokeWidth] = useState<number>(6);
  const [pdfZoom, setPdfZoom] = useState<number>(1.0);
  const [boardBg, setBoardBg] = useState<BoardBackground>('white');
  const [boardPattern, setBoardPattern] = useState<BoardPattern>('plain');
  const [redoMap, setRedoMap] = useState<Record<string, PageAnnotations[]>>({});

  // PDF binary & aspect ratio state
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pdfAspectRatio, setPdfAspectRatio] = useState<number>(1.35);
  const [loadingBook, setLoadingBook] = useState<boolean>(false);
  const [bookError, setBookError] = useState<string | null>(null);

  // Split & scroll container measurements
  const splitAreaRef = useRef<HTMLDivElement | null>(null);
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const sideContainerRef = useRef<HTMLDivElement | null>(null);

  const [containerSize, setContainerSize] = useState<{ w: number; h: number }>({
    w: 1280,
    h: 720,
  });
  const [sideSize, setSideSize] = useState<{ w: number; h: number }>({
    w: 720,
    h: 720,
  });

  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const exportCanvasRefs = useRef<Map<number, HTMLCanvasElement>>(new Map());
  const sectionRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const sideSectionRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const splitterDragRef = useRef<{ startX: number; startPct: number; moved: boolean } | null>(null);

  const selectedBook = useMemo(() => {
    if (selectedBookId === WHITEBOARD_BOOK.id) return WHITEBOARD_BOOK;
    return pdfBooks.find((b) => b.id === selectedBookId) ?? WHITEBOARD_BOOK;
  }, [pdfBooks, selectedBookId]);

  const isWhiteboard = selectedBook.kind === 'whiteboard';
  const totalPages = isWhiteboard
    ? whiteboardPageCount
    : pdfDoc?.numPages ?? selectedBook.totalPages;

  // Measure main & side containers
  useEffect(() => {
    const mainEl = stageContainerRef.current;
    const sideEl = sideContainerRef.current;
    const observers: ResizeObserver[] = [];

    if (mainEl) {
      const updateMain = () => {
        const rect = mainEl.getBoundingClientRect();
        if (rect.width > 60 && rect.height > 60) {
          setContainerSize({ w: Math.floor(rect.width), h: Math.floor(rect.height) });
        }
      };
      updateMain();
      const ro = new ResizeObserver(updateMain);
      ro.observe(mainEl);
      observers.push(ro);
    }

    if (sideEl) {
      const updateSide = () => {
        const rect = sideEl.getBoundingClientRect();
        if (rect.width > 60 && rect.height > 60) {
          setSideSize({ w: Math.floor(rect.width), h: Math.floor(rect.height) });
        }
      };
      updateSide();
      const ro = new ResizeObserver(updateSide);
      ro.observe(sideEl);
      observers.push(ro);
    }

    return () => {
      observers.forEach((ro) => ro.disconnect());
    };
  }, [sideBoardOpen]);

  // Logical dimensions
  const pdfLogicalH = Math.round(PDF_LOGICAL_W * pdfAspectRatio);
  const stageWidth = isWhiteboard ? containerSize.w : PDF_LOGICAL_W + PDF_MARGIN_X * 2;
  const stageHeight = isWhiteboard ? containerSize.h : pdfLogicalH + PDF_MARGIN_Y * 2;

  const pdfBox = useMemo(
    () =>
      isWhiteboard
        ? undefined
        : {
            x: PDF_MARGIN_X,
            y: PDF_MARGIN_Y,
            w: PDF_LOGICAL_W,
            h: pdfLogicalH,
          },
    [isWhiteboard, pdfLogicalH]
  );

  // Fit PDF cleanly when full width or split with Side Whiteboard
  const effectivePdfScale = useMemo(() => {
    if (isWhiteboard) return 1;
    const fitW = (containerSize.w - 16) / (sideBoardOpen ? PDF_LOGICAL_W + 120 : stageWidth);
    const baseFit = Math.max(0.4, Math.min(fitW, 1.15));
    return baseFit * pdfZoom;
  }, [isWhiteboard, containerSize.w, stageWidth, pdfZoom, sideBoardOpen]);

  const sideBookId = `sideboard__${selectedBook.id}`;
  const mainPageKey = `${selectedBook.id}__p${currentPage}`;
  const sidePageKey = `${sideBookId}__p${sideBoardPage}`;
  const activePageKey =
    sideBoardOpen && activeSurface === 'sideboard' ? sidePageKey : mainPageKey;

  const currentAnnotations: PageAnnotations = useMemo(
    () => annotations[activePageKey] ?? { strokes: [], texts: [] },
    [annotations, activePageKey]
  );

  // Reset scroll & active page when switching books
  useEffect(() => {
    setCurrentPage(1);
    setSideBoardPage(1);
    setActiveSurface('main');
    setPageJumpInput('1');
    exportCanvasRefs.current.clear();
    sectionRefs.current.clear();
    sideSectionRefs.current.clear();
    if (stageContainerRef.current) {
      stageContainerRef.current.scrollTo({ top: 0, left: 0 });
    }
    // Center PDF horizontally on first open when wide margins exist
    if (selectedBook.kind === 'pdf') {
      window.setTimeout(() => {
        const el = stageContainerRef.current;
        if (!el) return;
        const maxLeft = el.scrollWidth - el.clientWidth;
        if (maxLeft > 40) {
          el.scrollTo({ left: Math.round(maxLeft / 2), top: 0 });
        }
      }, 60);
    }
  }, [selectedBookId, selectedBook.kind]);

  // Load PDF binary when selected book changes
  useEffect(() => {
    let cancelled = false;
    setBookError(null);

    async function loadBinary() {
      if (selectedBook.kind !== 'pdf') {
        setPdfDoc(null);
        return;
      }

      setLoadingBook(true);
      try {
        const stored = await getBookBinary(selectedBook.id);
        if (cancelled) return;
        if (!stored || !stored.pdfData) {
          setBookError('تعذر العثور على ملف PDF المحفوظ.');
          setPdfDoc(null);
          return;
        }

        const loadingTask = pdfjsLib.getDocument({ data: stored.pdfData.slice(0) });
        const loadedPdf = await loadingTask.promise;
        if (cancelled) return;

        try {
          const firstPage = await loadedPdf.getPage(1);
          if (!cancelled) {
            const vp = firstPage.getViewport({ scale: 1 });
            if (vp.width > 0 && vp.height > 0) {
              setPdfAspectRatio(vp.height / vp.width);
            }
          }
        } catch {
          // Keep default aspect ratio
        }

        if (!cancelled) {
          setPdfDoc(loadedPdf);
        }
      } catch {
        if (!cancelled) {
          setBookError('حدث خطأ أثناء فتح ملف PDF. تأكد من سلامة الملف.');
        }
      } finally {
        if (!cancelled) setLoadingBook(false);
      }
    }

    loadBinary();
    return () => {
      cancelled = true;
    };
  }, [selectedBook]);

  // Track active page naturally while scrolling main book/whiteboard
  useEffect(() => {
    const container = stageContainerRef.current;
    if (!container) return;

    let rafId = 0;
    const handleScroll = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const containerRect = container.getBoundingClientRect();
        const midY = containerRect.top + containerRect.height * 0.42;

        let bestPage = currentPage;
        let bestDistance = Infinity;

        sectionRefs.current.forEach((el, pageNum) => {
          const rect = el.getBoundingClientRect();
          const pageCenter = (rect.top + rect.bottom) / 2;
          const dist = Math.abs(pageCenter - midY);
          if (dist < bestDistance) {
            bestDistance = dist;
            bestPage = pageNum;
          }
        });

        if (bestPage !== currentPage) {
          setCurrentPage(bestPage);
        }
      });
    };

    container.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      container.removeEventListener('scroll', handleScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [currentPage]);

  // Track active side whiteboard page while scrolling
  useEffect(() => {
    const container = sideContainerRef.current;
    if (!container || !sideBoardOpen) return;

    let rafId = 0;
    const handleScroll = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const containerRect = container.getBoundingClientRect();
        const midY = containerRect.top + containerRect.height * 0.42;

        let bestPage = sideBoardPage;
        let bestDistance = Infinity;

        sideSectionRefs.current.forEach((el, pageNum) => {
          const rect = el.getBoundingClientRect();
          const pageCenter = (rect.top + rect.bottom) / 2;
          const dist = Math.abs(pageCenter - midY);
          if (dist < bestDistance) {
            bestDistance = dist;
            bestPage = pageNum;
          }
        });

        if (bestPage !== sideBoardPage) {
          setSideBoardPage(bestPage);
        }
      });
    };

    container.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      container.removeEventListener('scroll', handleScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [sideBoardPage, sideBoardOpen]);

  const registerExportRef = useCallback((pageNum: number, canvas: HTMLCanvasElement | null) => {
    if (canvas) {
      exportCanvasRefs.current.set(pageNum, canvas);
    } else {
      exportCanvasRefs.current.delete(pageNum);
    }
  }, []);

  const registerSectionRef = useCallback((pageNum: number, el: HTMLDivElement | null) => {
    if (el) {
      sectionRefs.current.set(pageNum, el);
    } else {
      sectionRefs.current.delete(pageNum);
    }
  }, []);

  const registerSideSectionRef = useCallback((pageNum: number, el: HTMLDivElement | null) => {
    if (el) {
      sideSectionRefs.current.set(pageNum, el);
    } else {
      sideSectionRefs.current.delete(pageNum);
    }
  }, []);

  const scrollToPage = useCallback(
    (pageNum: number) => {
      const clamped = Math.min(Math.max(1, pageNum), totalPages);
      setCurrentPage(clamped);
      const el = sectionRefs.current.get(clamped);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    [totalPages]
  );

  const scrollToSidePage = useCallback(
    (pageNum: number) => {
      const clamped = Math.min(Math.max(1, pageNum), sideBoardPageCount);
      setSideBoardPage(clamped);
      const el = sideSectionRefs.current.get(clamped);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    [sideBoardPageCount]
  );

  const handleActivateMainPage = useCallback((pageNum: number) => {
    setActiveSurface('main');
    setCurrentPage(pageNum);
    setOpenPopover(null);
  }, []);

  const handleActivateSidePage = useCallback((pageNum: number) => {
    setActiveSurface('sideboard');
    setSideBoardPage(pageNum);
    setOpenPopover(null);
  }, []);

  const handleCommitMainAnnotations = useCallback(
    (pageNum: number, next: PageAnnotations) => {
      const key = `${selectedBook.id}__p${pageNum}`;
      setRedoMap((prev) => ({ ...prev, [key]: [] }));
      onChangeAnnotations(key, next);
    },
    [selectedBook.id, onChangeAnnotations]
  );

  const handleCommitSideAnnotations = useCallback(
    (pageNum: number, next: PageAnnotations) => {
      const key = `${sideBookId}__p${pageNum}`;
      setRedoMap((prev) => ({ ...prev, [key]: [] }));
      onChangeAnnotations(key, next);
    },
    [sideBookId, onChangeAnnotations]
  );

  const handleUndo = () => {
    if (currentAnnotations.strokes.length === 0 && currentAnnotations.texts.length === 0) return;
    setRedoMap((prev) => ({
      ...prev,
      [activePageKey]: [...(prev[activePageKey] ?? []), currentAnnotations],
    }));

    if (currentAnnotations.strokes.length > 0) {
      onChangeAnnotations(activePageKey, {
        ...currentAnnotations,
        strokes: currentAnnotations.strokes.slice(0, -1),
      });
    } else {
      onChangeAnnotations(activePageKey, {
        ...currentAnnotations,
        texts: currentAnnotations.texts.slice(0, -1),
      });
    }
  };

  const handleRedo = () => {
    const stack = redoMap[activePageKey] ?? [];
    if (stack.length === 0) return;
    const nextState = stack[stack.length - 1];
    setRedoMap((prev) => ({ ...prev, [activePageKey]: stack.slice(0, -1) }));
    onChangeAnnotations(activePageKey, nextState);
  };

  const handleClearPage = () => {
    if (currentAnnotations.strokes.length === 0 && currentAnnotations.texts.length === 0) return;
    setRedoMap((prev) => ({
      ...prev,
      [activePageKey]: [...(prev[activePageKey] ?? []), currentAnnotations],
    }));
    onChangeAnnotations(activePageKey, { strokes: [], texts: [] });
  };

  const handleExportPng = () => {
    const exportingSide = sideBoardOpen && activeSurface === 'sideboard';
    const w = exportingSide ? sideSize.w : stageWidth;
    const h = exportingSide ? sideSize.h : stageHeight;

    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const ctx = out.getContext('2d');
    if (!ctx) return;

    const useDarkFill =
      (isWhiteboard || exportingSide) &&
      (boardBg === 'greenboard' || boardBg === 'blackboard' || boardBg === 'darkboard');

    if (isWhiteboard || exportingSide) {
      const bgFill =
        boardBg === 'greenboard'
          ? '#114B32'
          : boardBg === 'blackboard'
          ? '#090D16'
          : boardBg === 'darkboard'
          ? '#0F172A'
          : boardBg === 'cream'
          ? '#FAF6EA'
          : '#FFFFFF';
      ctx.fillStyle = bgFill;
      ctx.fillRect(0, 0, w, h);
    } else {
      ctx.fillStyle = boardBg === 'cream' ? '#FAF6EA' : '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
    }

    if (boardPattern === 'ruled') {
      ctx.save();
      ctx.strokeStyle = useDarkFill
        ? 'rgba(255, 255, 255, 0.16)'
        : 'rgba(14, 116, 144, 0.16)';
      ctx.lineWidth = 1;
      for (let y = 40; y < h; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.restore();
    } else if (boardPattern === 'grid') {
      ctx.save();
      ctx.strokeStyle = useDarkFill
        ? 'rgba(255, 255, 255, 0.12)'
        : 'rgba(14, 116, 144, 0.13)';
      ctx.lineWidth = 1;
      for (let x = 32; x < w; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 32; y < h; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (!exportingSide && !isWhiteboard) {
      const pdfCanvas = exportCanvasRefs.current.get(currentPage);
      if (pdfCanvas && pdfBox) {
        ctx.drawImage(pdfCanvas, pdfBox.x, pdfBox.y, pdfBox.w, pdfBox.h);
      }
    }

    for (const s of currentAnnotations.strokes) {
      drawStrokeOnCtx(ctx, s);
    }

    for (const t of currentAnnotations.texts) {
      ctx.save();
      ctx.font = `600 ${t.fontSize}px "IBM Plex Sans Arabic", sans-serif`;
      ctx.fillStyle = t.color;
      ctx.textAlign = 'center';
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    }

    const link = document.createElement('a');
    link.download = exportingSide
      ? `سبورة-جانبية-${selectedBook.title}-صفحة-${sideBoardPage}.png`
      : `${selectedBook.title}-صفحة-${currentPage}.png`;
    link.href = out.toDataURL('image/png');
    link.click();
  };

  const processPdfFiles = async (files: File[]) => {
    const valid = files.filter(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
    );
    if (valid.length === 0) {
      setBookError('يُسمح فقط بإضافة ملفات الكتب بصيغة PDF.');
      return;
    }

    setLoadingBook(true);
    setBookError(null);
    try {
      let firstAddedId: string | null = null;
      for (let i = 0; i < valid.length; i++) {
        const file = valid[i];
        const buffer = await file.arrayBuffer();
        const loadedPdf = await pdfjsLib.getDocument({ data: buffer.slice(0) }).promise;
        const newId = `pdf-${Date.now()}-${i}`;
        await saveBookBinary({
          id: newId,
          kind: 'pdf',
          pdfData: buffer,
        });

        const newBook: BookItem = {
          id: newId,
          title: file.name.replace(/\.pdf$/i, ''),
          subject: uploadSubject,
          grade: settings.className,
          kind: 'pdf',
          totalPages: loadedPdf.numPages,
          createdAt: Date.now() + i,
        };
        onAddCustomBook(newBook);
        if (!firstAddedId) firstAddedId = newId;
      }
      if (firstAddedId) {
        onSelectBookId(firstAddedId);
        setCurrentPage(1);
        setDrawerOpen(false);
      }
    } catch {
      setBookError('تعذر قراءة ملف PDF. تأكد من أن الملف غير تالف أو محمي بكلمة مرور.');
    } finally {
      setLoadingBook(false);
    }
  };

  const handleUploadPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
    await processPdfFiles(files);
  };

  const handleDropPdf = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const files = Array.from(e.dataTransfer.files ?? []);
    if (files.length > 0) {
      await processPdfFiles(files);
    }
  };

  const handleDeleteBook = async (book: BookItem) => {
    if (book.kind === 'pdf') {
      await deleteBookBinary(book.id).catch(() => {});
    }
    onDeleteCustomBook(book.id);
    if (selectedBookId === book.id) {
      const remaining = pdfBooks.filter((b) => b.id !== book.id);
      onSelectBookId(remaining[0]?.id ?? WHITEBOARD_BOOK.id);
      setCurrentPage(1);
    }
  };

  const handleChangeBoardBg = (bg: BoardBackground) => {
    setBoardBg(bg);
    const isNextDark = bg === 'darkboard' || bg === 'greenboard' || bg === 'blackboard';
    if (isNextDark && color === '#0F172A') {
      setColor('#FFFFFF');
    } else if (!isNextDark && color === '#FFFFFF') {
      setColor('#0F172A');
    }
  };

  const handleAddWhiteboardPage = () => {
    const nextCount = whiteboardPageCount + 1;
    setWhiteboardPageCount(nextCount);
    setOpenPopover(null);
    window.setTimeout(() => {
      scrollToPage(nextCount);
    }, 60);
  };

  const handleAddSideBoardPage = () => {
    const nextCount = sideBoardPageCount + 1;
    setSideBoardPageCount(nextCount);
    window.setTimeout(() => {
      scrollToSidePage(nextCount);
    }, 60);
  };

  // Drag-resize or tap-toggle for the crimson "سبورة جانبية" splitter handle
  const handleSplitterPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    splitterDragRef.current = {
      startX: e.clientX,
      startPct: sideBoardWidthPct,
      moved: false,
    };
  };

  const handleSplitterPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = splitterDragRef.current;
    const container = splitAreaRef.current;
    if (!drag || !container) return;

    const dx = e.clientX - drag.startX;
    if (Math.abs(dx) > 5) {
      drag.moved = true;
    }
    if (!drag.moved) return;

    const totalW = container.getBoundingClientRect().width || 1200;
    // Side board is on the right in LTR split; dragging handle left increases side board width
    const deltaPct = (-dx / totalW) * 100;
    const nextPct = Math.min(82, Math.max(28, drag.startPct + deltaPct));
    setSideBoardWidthPct(Math.round(nextPct));
  };

  const handleSplitterPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = splitterDragRef.current;
    splitterDragRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    if (drag && !drag.moved) {
      setSideBoardOpen(false);
      setActiveSurface('main');
    }
  };

  const pagesArray = useMemo(
    () => Array.from({ length: totalPages }, (_, idx) => idx + 1),
    [totalPages]
  );

  const sidePagesArray = useMemo(
    () => Array.from({ length: sideBoardPageCount }, (_, idx) => idx + 1),
    [sideBoardPageCount]
  );

  const canUndo = currentAnnotations.strokes.length > 0 || currentAnnotations.texts.length > 0;
  const canRedo = (redoMap[activePageKey] ?? []).length > 0;
  const isShapeActive =
    tool === 'line' || tool === 'arrow' || tool === 'rect' || tool === 'circle';
  const ActiveShapeIcon =
    SHAPE_TOOLS.find((s) => s.id === lastShapeTool)?.icon ?? Shapes;

  const scrollThumbPct = totalPages > 1 ? ((currentPage - 1) / (totalPages - 1)) * 100 : 0;

  return (
    <div
      className="relative flex flex-1 flex-col overflow-hidden bg-slate-100 dark:bg-slate-950"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={handleDropPdf}
    >
      {/* Top Reader / Smartboard Header with Live Subject, Teacher, Clock & Remaining Time */}
      <div className="flex min-h-[44px] shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-100/95 px-3 py-1.5 dark:border-slate-800 dark:bg-slate-900">
        {/* Right side (RTL start): Crimson circular back button + Book title + Subject badge + Books library */}
        <div className="flex min-w-0 items-center gap-2">
          {onBackHome && (
            <button
              type="button"
              onClick={onBackHome}
              title="العودة للرئيسية"
              aria-label="العودة للرئيسية"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#B91C1C] text-white shadow-sm transition-colors hover:bg-[#991B1B]"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          )}

          <div className="flex min-w-0 items-center gap-1.5">
            <span className="max-w-[160px] truncate font-display text-sm font-bold text-slate-900 dark:text-white">
              {selectedBook.title}
            </span>
            <span className="shrink-0 rounded-full border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {selectedBook.subject}
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              setOpenPopover(null);
              setDrawerOpen((o) => !o);
            }}
            className="flex h-7 shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-bold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <BookOpen className="h-3.5 w-3.5 text-[#B91C1C] dark:text-red-400" />
            <span className="hidden md:inline">الكتب والسبورة</span>
          </button>
        </div>

        {/* Center: Live Classroom Info Strip (Current Time, Active Subject, Teacher, Remaining Time, Attendance) */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <Clock className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
            <span className="font-mono-tabular font-bold">{liveLessonBar.clockLabel}</span>
          </div>

          {liveLessonBar.activePeriod ? (
            <div
              className={`flex items-center gap-2 rounded-lg border px-2.5 py-1 font-semibold transition-colors ${
                liveLessonBar.isNearEnd
                  ? 'border-amber-400 bg-amber-100 text-amber-950 dark:border-amber-600 dark:bg-amber-950/60 dark:text-amber-200'
                  : 'border-teal-200 bg-teal-50/90 text-teal-900 dark:border-teal-800 dark:bg-teal-950/50 dark:text-teal-200'
              }`}
            >
              <span>
                {liveLessonBar.activePeriod.label}: <strong>{liveLessonBar.activeSubject}</strong>
              </span>
              {liveLessonBar.activeTeacher && (
                <span className="hidden text-[11px] opacity-85 lg:inline">
                  ({liveLessonBar.activeTeacher})
                </span>
              )}
              <span aria-hidden="true" className="opacity-40">|</span>
              <span className="flex items-center gap-1 font-mono-tabular font-bold">
                {liveLessonBar.isNearEnd && (
                  <span className="h-2 w-2 animate-pulse rounded-full bg-amber-600" />
                )}
                <Timer className="h-3.5 w-3.5" />
                <span>المتبقي: {liveLessonBar.remainingLabel}</span>
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
              <Timer className="h-3.5 w-3.5 text-slate-500" />
              <span>
                {liveLessonBar.nextPeriod
                  ? `القادم: ${liveLessonBar.nextSubject} (${formatTime12h(liveLessonBar.nextPeriod.startTime)})`
                  : 'خارج أوقات الحصص'}
              </span>
            </div>
          )}

          {liveLessonBar.activeHomework && (
            <div
              title={liveLessonBar.activeHomework}
              className="hidden max-w-[190px] truncate rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-900 xl:block dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
            >
              الواجب: {liveLessonBar.activeHomework}
            </div>
          )}

          <div className="hidden items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 font-semibold text-slate-700 lg:flex dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <Users className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
            <span className="tabular-nums">
              {liveLessonBar.presentCount}/{liveLessonBar.totalStudents}
            </span>
          </div>
        </div>

        {/* Left side: Quick switch to Side Whiteboard / Whiteboard / Fullscreen */}
        <div className="flex shrink-0 items-center gap-1.5">
          {!isWhiteboard && (
            <button
              type="button"
              onClick={() => {
                setSideBoardOpen((v) => !v);
                setActiveSurface((prev) => (prev === 'sideboard' ? 'main' : 'sideboard'));
              }}
              title="تبديل السبورة الجانبية"
              className={`flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition-colors ${
                sideBoardOpen
                  ? 'bg-[#B91C1C] text-white'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              <Monitor className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">سبورة جانبية</span>
            </button>
          )}

          {isWhiteboard && pdfBooks.length > 0 && (
            <button
              type="button"
              onClick={() => onSelectBookId(pdfBooks[0].id)}
              title="العودة لآخر كتاب PDF"
              className="flex h-7 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">فتح كتاب</span>
            </button>
          )}

          {onToggleFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              title={isFullscreen ? 'إنهاء ملء الشاشة' : 'ملء الشاشة الكاملة'}
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Main Split Workspace: Left = Book / Board, Right = Pull-Out Resizable Side Whiteboard ("سبورة جانبية") */}
      <div ref={splitAreaRef} dir="ltr" className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Left / Primary Pane */}
        <div
          className="relative flex min-w-0 flex-col overflow-hidden"
          style={{
            width: sideBoardOpen ? `${100 - sideBoardWidthPct}%` : '100%',
          }}
        >
          <div
            ref={stageContainerRef}
            className={`relative flex-1 overflow-auto ${
              isWhiteboard
                ? 'snap-y snap-mandatory bg-white dark:bg-slate-950'
                : 'bg-slate-100/80 dark:bg-slate-950'
            }`}
          >
            {loadingBook && (
              <div
                dir="rtl"
                className="fixed top-20 left-1/2 z-30 -translate-x-1/2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-md dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                جاري تجهيز صفحات كتاب PDF...
              </div>
            )}

            {bookError && (
              <div
                dir="rtl"
                className="fixed top-20 left-1/2 z-30 -translate-x-1/2 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 shadow-md dark:border-red-900 dark:bg-red-950/90 dark:text-red-300"
              >
                {bookError}
              </div>
            )}

            <div
              className={
                isWhiteboard
                  ? 'flex flex-col items-stretch'
                  : 'mx-auto flex min-w-fit flex-col items-center gap-4 pb-24'
              }
            >
              {pagesArray.map((pageNum) => {
                const key = `${selectedBook.id}__p${pageNum}`;
                const pageAnn = annotations[key] ?? { strokes: [], texts: [] };
                return (
                  <CanvasPageStage
                    key={key}
                    pageNumber={pageNum}
                    bookId={selectedBook.id}
                    kind={isWhiteboard ? 'whiteboard' : 'pdf'}
                    pdfDoc={pdfDoc}
                    stageWidth={stageWidth}
                    stageHeight={stageHeight}
                    pdfBox={pdfBox}
                    scale={effectivePdfScale}
                    boardBg={boardBg}
                    boardPattern={boardPattern}
                    annotations={pageAnn}
                    tool={tool}
                    color={color}
                    strokeWidth={strokeWidth}
                    scrollContainerRef={stageContainerRef}
                    onActivatePage={handleActivateMainPage}
                    onCommitAnnotations={handleCommitMainAnnotations}
                    registerExportRef={registerExportRef}
                    registerSectionRef={registerSectionRef}
                  />
                );
              })}
            </div>
          </div>

          {/* Left-Edge Vertical Scroll Rail + Circular Up/Down Buttons (matching reference Image 3) */}
          {totalPages > 1 && (
            <div className="pointer-events-none absolute top-1/2 left-2.5 z-20 flex -translate-y-1/2 flex-col items-center gap-2">
              <div className="pointer-events-auto flex flex-col items-center rounded-2xl border border-slate-200/90 bg-white/90 px-1 py-1.5 shadow-md backdrop-blur-md dark:border-slate-700 dark:bg-slate-900/90">
                <button
                  type="button"
                  onClick={() => scrollToPage(currentPage - 1)}
                  disabled={currentPage <= 1}
                  title="الصفحة السابقة"
                  className="flex h-6 w-6 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-30 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <ChevronUp className="h-3.5 w-3.5" />
                </button>

                <div
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const ratio = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
                    const target = Math.round(1 + ratio * (totalPages - 1));
                    scrollToPage(target);
                  }}
                  title="اسحب أو اضغط للانتقال بين الصفحات"
                  className="relative my-1 h-40 w-3 cursor-pointer rounded-full border border-dashed border-slate-300/90 bg-slate-50/70 dark:border-slate-700 dark:bg-slate-800/70"
                >
                  <div
                    className="absolute left-1/2 h-6 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#B91C1C] transition-all duration-150"
                    style={{ top: `${Math.min(92, Math.max(8, scrollThumbPct))}%` }}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => scrollToPage(currentPage + 1)}
                  disabled={currentPage >= totalPages}
                  title="الصفحة التالية"
                  className="flex h-6 w-6 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-30 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="pointer-events-auto flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => scrollToPage(currentPage - 1)}
                  disabled={currentPage <= 1}
                  title="أعلى"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-700 shadow-md hover:bg-slate-50 disabled:opacity-35 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <ChevronUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollToPage(currentPage + 1)}
                  disabled={currentPage >= totalPages}
                  title="أسفل"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-700 shadow-md hover:bg-slate-50 disabled:opacity-35 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <ChevronDown className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Draggable Splitter + Crimson "سبورة جانبية" Handle when Open */}
        {sideBoardOpen && (
          <div className="relative z-20 w-1.5 shrink-0 bg-slate-300/90 dark:bg-slate-700">
            <button
              type="button"
              onPointerDown={handleSplitterPointerDown}
              onPointerMove={handleSplitterPointerMove}
              onPointerUp={handleSplitterPointerUp}
              title="اسحب لتغيير عرض السبورة الجانبية، أو اضغط لإغلاقها"
              className="absolute top-1/2 right-1.5 flex -translate-y-1/2 cursor-ew-resize flex-col items-center gap-2 rounded-l-2xl bg-[#B91C1C] px-2 py-4 text-white shadow-xl transition-colors hover:bg-[#991B1B]"
            >
              <GripVertical className="h-3.5 w-3.5 opacity-80" />
              <Monitor className="h-4 w-4" />
              <span
                dir="rtl"
                className="text-xs font-bold tracking-wide [writing-mode:vertical-rl] rotate-180"
              >
                سبورة جانبية
              </span>
            </button>
          </div>
        )}

        {/* Right Pane: Pull-Out Side Whiteboard ("سبورة جانبية") */}
        {sideBoardOpen && (
          <div
            className="relative flex min-w-0 flex-col overflow-hidden bg-white dark:bg-slate-950"
            style={{ width: `${sideBoardWidthPct}%` }}
          >
            {/* Compact Top Pill inside Side Whiteboard */}
            <div
              dir="rtl"
              className="absolute top-2.5 left-3 z-20 flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/95 px-2.5 py-1 text-[11px] font-bold text-slate-700 shadow-sm backdrop-blur-md dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-200"
            >
              <span>
                سبورة جانبية ({sideBoardPage}/{sideBoardPageCount})
              </span>
              <button
                type="button"
                onClick={handleAddSideBoardPage}
                title="إضافة صفحة للسبورة الجانبية"
                className="flex h-5 w-5 items-center justify-center rounded-full bg-[#B91C1C] text-white hover:bg-[#991B1B]"
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>

            <div
              ref={sideContainerRef}
              className="relative flex-1 snap-y snap-mandatory overflow-auto bg-white dark:bg-slate-950"
            >
              <div className="flex flex-col items-stretch">
                {sidePagesArray.map((pageNum) => {
                  const key = `${sideBookId}__p${pageNum}`;
                  const pageAnn = annotations[key] ?? { strokes: [], texts: [] };
                  return (
                    <CanvasPageStage
                      key={key}
                      pageNumber={pageNum}
                      bookId={sideBookId}
                      kind="whiteboard"
                      pdfDoc={null}
                      stageWidth={sideSize.w}
                      stageHeight={sideSize.h}
                      scale={1}
                      boardBg={boardBg}
                      boardPattern={boardPattern}
                      annotations={pageAnn}
                      tool={tool}
                      color={color}
                      strokeWidth={strokeWidth}
                      scrollContainerRef={sideContainerRef}
                      onActivatePage={handleActivateSidePage}
                      onCommitAnnotations={handleCommitSideAnnotations}
                      registerExportRef={() => {}}
                      registerSectionRef={registerSideSectionRef}
                    />
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Right-Edge Pull Tab when Side Whiteboard is Closed (exact match to Image 1 & 2) */}
        {!sideBoardOpen && (
          <button
            type="button"
            onClick={() => {
              setSideBoardOpen(true);
              setActiveSurface('sideboard');
            }}
            title="فتح السبورة الجانبية بجانب الكتاب"
            className="absolute top-1/2 right-0 z-30 flex -translate-y-1/2 flex-col items-center gap-2 rounded-l-2xl bg-[#B91C1C] px-2 py-4 text-white shadow-xl transition-all hover:bg-[#991B1B] hover:pr-3"
          >
            <GripVertical className="h-3.5 w-3.5 opacity-80" />
            <Monitor className="h-4 w-4" />
            <span
              dir="rtl"
              className="text-xs font-bold tracking-wide [writing-mode:vertical-rl] rotate-180"
            >
              سبورة جانبية
            </span>
          </button>
        )}
      </div>

      {/* Slide-Over PDF Books Library Drawer */}
      {drawerOpen && (
        <aside className="absolute inset-y-0 right-0 z-40 flex w-80 flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              السبورة وكتب PDF
            </h2>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-2.5 border-b border-slate-200 p-3 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                ربط الكتاب بمادة:
              </span>
              <select
                value={uploadSubject}
                onChange={(e) => setUploadSubject(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {SUBJECT_OPTIONS.map((subj) => (
                  <option key={subj} value={subj}>
                    {subj}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => pdfInputRef.current?.click()}
              className={`flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed px-4 py-3.5 text-center transition-colors ${
                isDragOver
                  ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/40'
                  : 'border-teal-600/50 bg-teal-50/40 hover:border-teal-600 hover:bg-teal-50 dark:border-teal-700 dark:bg-teal-950/20'
              }`}
            >
              <FileUp className="h-5 w-5 text-teal-700 dark:text-teal-400" />
              <div className="text-xs font-bold text-teal-900 dark:text-teal-300">
                إضافة كتاب أو أكثر (PDF)
              </div>
              <div className="text-[11px] text-teal-700/80 dark:text-teal-400/80">
                يمكنك اختيار أكثر من كتاب لنفس المادة دفعة واحدة
              </div>
            </button>

            <input
              ref={pdfInputRef}
              type="file"
              accept="application/pdf,.pdf"
              multiple
              onChange={handleUploadPdf}
              className="hidden"
            />
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto p-3">
            <button
              type="button"
              onClick={() => {
                onSelectBookId(WHITEBOARD_BOOK.id);
                setDrawerOpen(false);
              }}
              className={`flex w-full items-center gap-3 rounded-xl border p-2.5 text-right transition-colors ${
                selectedBook.id === WHITEBOARD_BOOK.id
                  ? 'border-teal-600 bg-teal-50/70 dark:border-teal-500 dark:bg-teal-950/40'
                  : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900'
              }`}
            >
              <div className="flex h-11 w-9 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-100 text-teal-700 dark:border-slate-700 dark:bg-slate-800 dark:text-teal-400">
                <Layers className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-bold text-slate-900 dark:text-white">
                  {WHITEBOARD_BOOK.title}
                </div>
                <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                  سبورة كاملة الشاشة
                </div>
              </div>
            </button>

            <div className="flex items-center justify-between gap-2 pt-2">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                الكتب المضافة ({pdfBooks.length})
              </span>
              {pdfBooks.length > 0 && (
                <select
                  value={drawerSubjectFilter}
                  onChange={(e) => setDrawerSubjectFilter(e.target.value)}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <option value="الكل">كل المواد</option>
                  {Array.from(new Set(pdfBooks.map((b) => b.subject))).map((subj) => (
                    <option key={subj} value={subj}>
                      {subj}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {pdfBooks
              .filter((b) => drawerSubjectFilter === 'الكل' || b.subject === drawerSubjectFilter)
              .map((book) => {
                const isSelected = book.id === selectedBook.id;
                return (
                  <div
                    key={book.id}
                    className={`rounded-xl border p-2.5 transition-colors ${
                      isSelected
                        ? 'border-teal-600 bg-teal-50/70 dark:border-teal-500 dark:bg-teal-950/40'
                        : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900'
                    }`}
                  >
                    {editMode ? (
                      <div className="space-y-1.5">
                        <input
                          type="text"
                          value={book.title}
                          onChange={(e) =>
                            onUpdateCustomBook({ ...book, title: e.target.value })
                          }
                          className="w-full rounded border border-amber-300 bg-white px-2 py-1 text-xs font-bold text-slate-900 dark:border-amber-700 dark:bg-slate-800 dark:text-white"
                        />
                        <div className="flex items-center gap-1.5">
                          <select
                            value={book.subject}
                            onChange={(e) =>
                              onUpdateCustomBook({ ...book, subject: e.target.value })
                            }
                            className="min-w-0 flex-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          >
                            {SUBJECT_OPTIONS.map((subj) => (
                              <option key={subj} value={subj}>
                                {subj}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => handleDeleteBook(book)}
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-red-50 text-red-600 hover:bg-red-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectBookId(book.id);
                            setDrawerOpen(false);
                          }}
                          className="flex min-w-0 flex-1 items-center gap-3 text-right"
                        >
                          <div className="flex h-11 w-9 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-red-50 text-red-700 dark:border-slate-700 dark:bg-red-950/30 dark:text-red-400">
                            <BookOpen className="h-5 w-5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-bold text-slate-900 dark:text-white">
                              {book.title}
                            </div>
                            <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                              {book.subject} · {book.totalPages} صفحة
                            </div>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteBook(book)}
                          title="حذف الكتاب"
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        </aside>
      )}

      {/* Compact Floating Bottom Smartboard Dock (matching Images 1, 2, 3) */}
      {dockCollapsed ? (
        <button
          type="button"
          onClick={() => setDockCollapsed(false)}
          title="إظهار شريط الأدوات"
          className="absolute bottom-3 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-slate-200 bg-white/95 px-3.5 py-1.5 text-xs font-bold text-slate-800 shadow-lg backdrop-blur-md hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-100"
        >
          <ChevronUp className="h-3.5 w-3.5 text-[#B91C1C]" />
          <span>الأدوات</span>
        </button>
      ) : (
        <div className="absolute bottom-3 left-1/2 z-30 max-w-[97vw] -translate-x-1/2">
          {/* Upward Popovers */}
          {openPopover === 'shapes' && (
            <div className="mb-2 flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white/95 p-1.5 shadow-xl backdrop-blur-md dark:border-slate-700 dark:bg-slate-900/95">
              {SHAPE_TOOLS.map((item) => {
                const Icon = item.icon;
                const active = tool === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setLastShapeTool(item.id);
                      setTool(item.id);
                      setOpenPopover(null);
                    }}
                    className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#B91C1C] text-white'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {openPopover === 'board' && (
            <div className="mb-2 flex flex-col gap-2 rounded-xl border border-slate-200 bg-white/95 px-3 py-2.5 shadow-xl backdrop-blur-md dark:border-slate-700 dark:bg-slate-900/95">
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                <span className="ml-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  اللون:
                </span>
                {(isWhiteboard || sideBoardOpen ? BOARD_BG_OPTIONS : BOARD_BG_OPTIONS.slice(0, 2)).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleChangeBoardBg(opt.id)}
                    className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                      boardBg === opt.id
                        ? 'border-[#B91C1C] bg-red-50 text-[#B91C1C] dark:border-red-500 dark:bg-red-950/40 dark:text-red-300'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-slate-300 dark:border-slate-600"
                      style={{ backgroundColor: opt.previewColor }}
                    />
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-1.5 border-t border-slate-100 pt-2 dark:border-slate-800">
                <span className="ml-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  التسطير:
                </span>
                {BOARD_PATTERN_OPTIONS.map((pat) => (
                  <button
                    key={pat.id}
                    type="button"
                    onClick={() => {
                      setBoardPattern(pat.id);
                      setOpenPopover(null);
                    }}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                      boardPattern === pat.id
                        ? 'border-[#B91C1C] bg-[#B91C1C] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {pat.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {openPopover === 'style' && (
            <div className="mb-2 flex flex-wrap items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white/95 px-3 py-2 shadow-xl backdrop-blur-md dark:border-slate-700 dark:bg-slate-900/95">
              <div className="flex items-center gap-1.5">
                {PEN_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setColor(c.value)}
                    title={c.label}
                    className={`h-5 w-5 rounded-full border transition-transform ${
                      color === c.value
                        ? 'scale-115 border-[#B91C1C] ring-2 ring-red-500/40'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                    style={{ backgroundColor: c.value }}
                  />
                ))}
              </div>

              <div className="h-4 w-px bg-slate-200 dark:bg-slate-700" />

              <div className="flex items-center gap-1">
                {STROKE_WIDTHS.map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setStrokeWidth(w)}
                    title={`سماكة ${w}`}
                    className={`flex h-6 w-6 items-center justify-center rounded-md ${
                      strokeWidth === w
                        ? 'bg-slate-200 dark:bg-slate-700'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span
                      className="rounded-full bg-slate-800 dark:bg-slate-100"
                      style={{ width: Math.min(13, w + 2), height: Math.min(13, w + 2) }}
                    />
                  </button>
                ))}
              </div>
            </div>
          )}

          {openPopover === 'pages' && (
            <div className="mb-2 w-72 rounded-xl border border-slate-200 bg-white/95 p-3 shadow-xl backdrop-blur-md dark:border-slate-700 dark:bg-slate-900/95">
              <div className="flex items-center justify-between gap-2 pb-2">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  الانتقال السريع ({totalPages} صفحة)
                </span>
                {isWhiteboard && (
                  <button
                    type="button"
                    onClick={handleAddWhiteboardPage}
                    className="flex items-center gap-1 rounded-md bg-[#B91C1C] px-2 py-1 text-[11px] font-semibold text-white hover:bg-[#991B1B]"
                  >
                    <Plus className="h-3 w-3" />
                    <span>صفحة جديدة</span>
                  </button>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const num = parseInt(pageJumpInput, 10);
                  if (!Number.isNaN(num)) {
                    scrollToPage(num);
                    setOpenPopover(null);
                  }
                }}
                className="mb-2 flex items-center gap-1.5"
              >
                <input
                  type="number"
                  min={1}
                  max={totalPages}
                  value={pageJumpInput}
                  onChange={(e) => setPageJumpInput(e.target.value)}
                  placeholder="رقم الصفحة"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-mono-tabular text-xs font-semibold text-slate-900 outline-none focus:border-[#B91C1C] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <button
                  type="submit"
                  className="shrink-0 rounded-lg bg-slate-900 px-3 py-1 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-700"
                >
                  انتقال
                </button>
              </form>

              <div className="grid max-h-36 grid-cols-6 gap-1 overflow-y-auto">
                {pagesArray.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => {
                      scrollToPage(p);
                      setOpenPopover(null);
                    }}
                    className={`rounded-md py-1 font-mono-tabular text-xs font-semibold transition-colors ${
                      currentPage === p
                        ? 'bg-[#B91C1C] text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Labeled Smartboard Floating Tool Bar matching Photos 1, 2, 3 */}
          <div className="flex items-center gap-1 overflow-x-auto rounded-2xl border border-slate-200/90 bg-white/95 px-2 py-1.5 shadow-xl backdrop-blur-md dark:border-slate-700/90 dark:bg-slate-900/95">
            {/* تحريك (Pan/Scroll) */}
            <button
              type="button"
              onClick={() => {
                setTool('hand');
                setOpenPopover(null);
              }}
              title="تحريك وتمرير الصفحات"
              className={`flex min-w-[46px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 transition-colors ${
                tool === 'hand'
                  ? 'bg-[#B91C1C] text-white shadow-sm'
                  : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <Hand className="h-4 w-4" />
              <span className="text-[10px] font-bold leading-none">تحريك</span>
            </button>

            {/* قلم (Pen) */}
            <button
              type="button"
              onClick={() => {
                setTool('pen');
                setOpenPopover(null);
              }}
              title="قلم حبر"
              className={`flex min-w-[46px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 transition-colors ${
                tool === 'pen'
                  ? 'bg-[#B91C1C] text-white shadow-sm'
                  : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <PenTool className="h-4 w-4" />
              <span className="text-[10px] font-bold leading-none">قلم</span>
            </button>

            {/* رفع الكتابة (Lift / Shift Writing on Page) */}
            <button
              type="button"
              onClick={() => {
                setTool('move-ink');
                setOpenPopover(null);
              }}
              title="رفع وتحريك الكتابة الموجودة على الصفحة"
              className={`flex min-w-[52px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 transition-colors ${
                tool === 'move-ink'
                  ? 'bg-[#B91C1C] text-white shadow-sm'
                  : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <Move className="h-4 w-4" />
              <span className="text-[10px] font-bold leading-none whitespace-nowrap">رفع الكتابة</span>
            </button>

            {/* مظلل (Highlighter) */}
            <button
              type="button"
              onClick={() => {
                setTool('highlighter');
                setOpenPopover(null);
              }}
              title="قلم تظليل"
              className={`flex min-w-[46px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 transition-colors ${
                tool === 'highlighter'
                  ? 'bg-[#B91C1C] text-white shadow-sm'
                  : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <Highlighter className="h-4 w-4" />
              <span className="text-[10px] font-bold leading-none">مظلل</span>
            </button>

            {/* ممحاة (Eraser) */}
            <button
              type="button"
              onClick={() => {
                setTool('eraser');
                setOpenPopover(null);
              }}
              title="ممحاة"
              className={`flex min-w-[46px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 transition-colors ${
                tool === 'eraser'
                  ? 'bg-[#B91C1C] text-white shadow-sm'
                  : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <Eraser className="h-4 w-4" />
              <span className="text-[10px] font-bold leading-none">ممحاة</span>
            </button>

            {/* نص (Text) */}
            <button
              type="button"
              onClick={() => {
                setTool('text');
                setOpenPopover(null);
              }}
              title="كتابة نص"
              className={`flex min-w-[42px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 transition-colors ${
                tool === 'text'
                  ? 'bg-[#B91C1C] text-white shadow-sm'
                  : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <Type className="h-4 w-4" />
              <span className="text-[10px] font-bold leading-none">نص</span>
            </button>

            {/* أشكال (Shapes) */}
            <button
              type="button"
              onClick={() => {
                if (isShapeActive) {
                  setOpenPopover((p) => (p === 'shapes' ? null : 'shapes'));
                } else {
                  setTool(lastShapeTool);
                  setOpenPopover('shapes');
                }
              }}
              title="أشكال هندسية"
              className={`flex min-w-[44px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 transition-colors ${
                isShapeActive
                  ? 'bg-[#B91C1C] text-white shadow-sm'
                  : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <ActiveShapeIcon className="h-4 w-4" />
              <span className="text-[10px] font-bold leading-none">أشكال</span>
            </button>

            {/* ليزر (Laser) */}
            <button
              type="button"
              onClick={() => {
                setTool('laser');
                setOpenPopover(null);
              }}
              title="مؤشر ليزر"
              className={`flex min-w-[42px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 transition-colors ${
                tool === 'laser'
                  ? 'bg-[#B91C1C] text-white shadow-sm'
                  : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <MousePointer2 className="h-4 w-4" />
              <span className="text-[10px] font-bold leading-none">ليزر</span>
            </button>

            <div className="mx-0.5 h-7 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />

            {/* Quick Pen Colors + Palette + Board Colors */}
            <div className="flex shrink-0 items-center gap-1 px-0.5">
              {QUICK_COLORS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setColor(c.value)}
                  title={c.label}
                  className={`h-4 w-4 rounded-full border transition-transform ${
                    color === c.value
                      ? 'scale-120 border-[#B91C1C] ring-2 ring-red-500/40'
                      : 'border-slate-300 dark:border-slate-600'
                  }`}
                  style={{ backgroundColor: c.value }}
                />
              ))}
              <button
                type="button"
                onClick={() => setOpenPopover((p) => (p === 'style' ? null : 'style'))}
                title="ألوان القلم والسماكة"
                className={`flex h-8 w-8 items-center justify-center rounded-xl transition-colors ${
                  openPopover === 'style'
                    ? 'bg-slate-200 text-slate-900 dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Palette className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => setOpenPopover((p) => (p === 'board' ? null : 'board'))}
                title="لون السبورة وتسطيرها"
                className={`flex h-8 items-center gap-1 rounded-xl border px-2 text-[11px] font-bold transition-colors ${
                  openPopover === 'board'
                    ? 'border-[#B91C1C] bg-red-50 text-[#B91C1C] dark:border-red-500 dark:bg-red-950/40 dark:text-red-300'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                <span
                  className="h-3.5 w-3.5 rounded-full border border-slate-300 dark:border-slate-600"
                  style={{
                    backgroundColor:
                      BOARD_BG_OPTIONS.find((b) => b.id === boardBg)?.previewColor ?? '#FFFFFF',
                  }}
                />
                <span className="hidden sm:inline">السبورة</span>
              </button>
            </div>

            <div className="mx-0.5 h-7 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />

            {/* Undo / Redo / Clear / Export */}
            <button
              type="button"
              onClick={handleUndo}
              disabled={!canUndo}
              title="تراجع"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100 disabled:opacity-30 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Undo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={!canRedo}
              title="إعادة"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100 disabled:opacity-30 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Redo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleClearPage}
              disabled={!canUndo}
              title="مسح الصفحة الحالية"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-red-600 hover:bg-red-50 disabled:opacity-30 dark:text-red-400 dark:hover:bg-red-950/30"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleExportPng}
              title="حفظ الصفحة كصورة PNG"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Download className="h-4 w-4" />
            </button>

            <div className="mx-0.5 h-7 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />

            {/* Clickable Page Counter */}
            <button
              type="button"
              onClick={() => {
                setPageJumpInput(String(currentPage));
                setOpenPopover((p) => (p === 'pages' ? null : 'pages'));
              }}
              title="عرض الصفحات والانتقال السريع"
              className="flex h-8 shrink-0 items-center gap-1 rounded-xl bg-slate-100 px-2.5 font-mono-tabular text-xs font-bold text-slate-800 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <span>
                {currentPage}/{totalPages}
              </span>
            </button>

            {/* PDF Zoom */}
            {!isWhiteboard && (
              <>
                <button
                  type="button"
                  onClick={() => setPdfZoom((z) => Math.max(0.55, +(z - 0.15).toFixed(2)))}
                  title="تصغير"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPdfZoom((z) => Math.min(2.2, +(z + 0.15).toFixed(2)))}
                  title="تكبير"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                setOpenPopover(null);
                setDockCollapsed(true);
              }}
              title="تصغير شريط الأدوات"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <ChevronDown className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
