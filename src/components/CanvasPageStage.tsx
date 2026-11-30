import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import {
  BoardBackground,
  BoardPattern,
  DrawingStroke,
  DrawingTool,
  PageAnnotations,
  Point,
  TextAnnotation,
} from '../types/classroom';
import { drawStrokeOnCtx } from '../utils/inkRenderer';

interface CanvasPageStageProps {
  pageNumber: number;
  bookId: string;
  kind: 'whiteboard' | 'pdf';
  pdfDoc: pdfjsLib.PDFDocumentProxy | null;
  stageWidth: number;
  stageHeight: number;
  pdfBox?: { x: number; y: number; w: number; h: number };
  scale: number;
  boardBg: BoardBackground;
  boardPattern?: BoardPattern;
  annotations: PageAnnotations;
  tool: DrawingTool;
  color: string;
  strokeWidth: number;
  scrollContainerRef: React.RefObject<HTMLDivElement | null>;
  onActivatePage: (pageNumber: number) => void;
  onCommitAnnotations: (pageNumber: number, next: PageAnnotations) => void;
  registerExportRef: (pageNumber: number, pdfCanvas: HTMLCanvasElement | null) => void;
  registerSectionRef: (pageNumber: number, el: HTMLDivElement | null) => void;
}

function pointNearStroke(pt: Point, stroke: DrawingStroke, threshold: number): boolean {
  for (const p of stroke.points) {
    const dx = p.x - pt.x;
    const dy = p.y - pt.y;
    if (dx * dx + dy * dy <= threshold * threshold) return true;
  }
  if (stroke.points.length >= 2 && (stroke.tool === 'line' || stroke.tool === 'arrow')) {
    const a = stroke.points[0];
    const b = stroke.points[stroke.points.length - 1];
    const l2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
    if (l2 > 0) {
      let t = ((pt.x - a.x) * (b.x - a.x) + (pt.y - a.y) * (b.y - a.y)) / l2;
      t = Math.max(0, Math.min(1, t));
      const projX = a.x + t * (b.x - a.x);
      const projY = a.y + t * (b.y - a.y);
      if ((pt.x - projX) ** 2 + (pt.y - projY) ** 2 <= threshold * threshold) return true;
    }
  }
  return false;
}

export const CanvasPageStage: React.FC<CanvasPageStageProps> = ({
  pageNumber,
  bookId,
  kind,
  pdfDoc,
  stageWidth,
  stageHeight,
  pdfBox,
  scale,
  boardBg,
  boardPattern = 'plain',
  annotations,
  tool,
  color,
  strokeWidth,
  scrollContainerRef,
  onActivatePage,
  onCommitAnnotations,
  registerExportRef,
  registerSectionRef,
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const pdfCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const laserCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [isNearViewport, setIsNearViewport] = useState<boolean>(pageNumber <= 2);
  const [pdfRendered, setPdfRendered] = useState<boolean>(false);
  const [pendingText, setPendingText] = useState<{ x: number; y: number; value: string } | null>(null);
  const [inkDragOffset, setInkDragOffset] = useState<{ dx: number; dy: number }>({ dx: 0, dy: 0 });

  const activeStrokeRef = useRef<DrawingStroke | null>(null);
  const isDrawingRef = useRef<boolean>(false);
  const panStartRef = useRef<{
    clientX: number;
    clientY: number;
    scrollLeft: number;
    scrollTop: number;
  } | null>(null);
  const moveInkStartRef = useRef<{ x: number; y: number; dx: number; dy: number } | null>(null);
  const laserPointsRef = useRef<{ x: number; y: number; time: number }[]>([]);
  const latestAnnotationsRef = useRef<PageAnnotations>(annotations);
  latestAnnotationsRef.current = annotations;

  // Register outer DOM element for IntersectionObserver & page jump
  const setWrapperElement = useCallback(
    (el: HTMLDivElement | null) => {
      wrapperRef.current = el;
      registerSectionRef(pageNumber, el);
    },
    [pageNumber, registerSectionRef]
  );

  // Lazy mount heavy canvases when page is near viewport
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setIsNearViewport(true);
          } else {
            setIsNearViewport(false);
          }
        }
      },
      {
        root: scrollContainerRef.current,
        rootMargin: '950px 0px',
        threshold: 0.01,
      }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [scrollContainerRef]);

  // Reset rendered flag when book changes
  useEffect(() => {
    setPdfRendered(false);
  }, [bookId, pdfDoc]);

  // Render PDF page when near viewport
  useEffect(() => {
    if (kind !== 'pdf' || !pdfDoc || !isNearViewport || !pdfCanvasRef.current || !pdfBox) {
      return;
    }
    let cancelled = false;

    async function renderPage() {
      if (!pdfDoc || !pdfCanvasRef.current || !pdfBox) return;
      try {
        const safeNum = Math.min(Math.max(1, pageNumber), pdfDoc.numPages);
        const page = await pdfDoc.getPage(safeNum);
        if (cancelled || !pdfCanvasRef.current) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const renderScale = (pdfBox.w * 2) / baseViewport.width;
        const viewport = page.getViewport({ scale: renderScale });

        const canvas = pdfCanvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = viewport.width;
        canvas.height = viewport.height;

        await page.render({ canvasContext: ctx, canvas, viewport }).promise;
        if (!cancelled) {
          setPdfRendered(true);
          registerExportRef(pageNumber, canvas);
        }
      } catch {
        // Ignore cancelled render
      }
    }

    renderPage();
    return () => {
      cancelled = true;
    };
  }, [kind, pdfDoc, pageNumber, isNearViewport, pdfBox, registerExportRef]);

  // High-DPI ink redraw
  const redrawCanvas = useCallback(
    (previewStroke?: DrawingStroke | null, shiftOffset?: { dx: number; dy: number }) => {
      const canvas = drawCanvasRef.current;
      if (!canvas || !isNearViewport) return;

      const maxDpr = kind === 'pdf' ? 1.5 : 2;
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      const targetW = Math.floor(stageWidth * dpr);
      const targetH = Math.floor(stageHeight * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, stageWidth, stageHeight);

      ctx.save();
      if (shiftOffset && (shiftOffset.dx !== 0 || shiftOffset.dy !== 0)) {
        ctx.translate(shiftOffset.dx, shiftOffset.dy);
      }

      for (const stroke of annotations.strokes) {
        drawStrokeOnCtx(ctx, stroke);
      }
      if (previewStroke) {
        drawStrokeOnCtx(ctx, previewStroke);
      }
      ctx.restore();
    },
    [annotations.strokes, stageWidth, stageHeight, isNearViewport, kind]
  );

  useEffect(() => {
    redrawCanvas(null, inkDragOffset);
  }, [redrawCanvas, inkDragOffset]);

  // Laser animation loop
  useEffect(() => {
    if (!isNearViewport || (tool !== 'laser' && laserPointsRef.current.length === 0)) return;
    let rafId = 0;

    const tick = () => {
      const canvas = laserCanvasRef.current;
      if (canvas) {
        const maxDpr = kind === 'pdf' ? 1.5 : 2;
        const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
        const targetW = Math.floor(stageWidth * dpr);
        const targetH = Math.floor(stageHeight * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, stageWidth, stageHeight);
          const now = Date.now();
          laserPointsRef.current = laserPointsRef.current.filter((p) => now - p.time < 950);
          const pts = laserPointsRef.current;
          if (pts.length > 0) {
            for (let i = 1; i < pts.length; i++) {
              const age = (now - pts[i].time) / 950;
              ctx.save();
              ctx.strokeStyle = `rgba(239, 68, 68, ${Math.max(0, 1 - age)})`;
              ctx.lineWidth = 6 * (1 - age * 0.6);
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
              ctx.lineTo(pts[i].x, pts[i].y);
              ctx.stroke();
              ctx.restore();
            }
            const head = pts[pts.length - 1];
            ctx.save();
            ctx.fillStyle = '#EF4444';
            ctx.shadowColor = '#EF4444';
            ctx.shadowBlur = 12;
            ctx.beginPath();
            ctx.arc(head.x, head.y, 7, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }
      if (laserPointsRef.current.length > 0 || tool === 'laser') {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [tool, stageWidth, stageHeight, isNearViewport, kind]);

  const getLogicalPoint = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const canvas = drawCanvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * stageWidth;
    const y = ((e.clientY - rect.top) / rect.height) * stageHeight;
    return {
      x,
      y,
      t: performance.now(),
      pressure: e.pointerType === 'pen' ? e.pressure : undefined,
    };
  };

  const eraseAtPoint = (pt: Point) => {
    const cur = latestAnnotationsRef.current;
    const threshold = 24;
    const filteredStrokes = cur.strokes.filter((s) => !pointNearStroke(pt, s, threshold));
    const filteredTexts = cur.texts.filter((t) => {
      const dx = pt.x - t.x;
      const dy = pt.y - t.y;
      return Math.abs(dx) > 95 || Math.abs(dy) > 32;
    });
    if (
      filteredStrokes.length !== cur.strokes.length ||
      filteredTexts.length !== cur.texts.length
    ) {
      onCommitAnnotations(pageNumber, {
        strokes: filteredStrokes,
        texts: filteredTexts,
      });
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    onActivatePage(pageNumber);

    if (tool === 'hand') {
      const container = scrollContainerRef.current;
      if (!container) return;
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      panStartRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        scrollLeft: container.scrollLeft,
        scrollTop: container.scrollTop,
      };
      return;
    }

    e.preventDefault();
    const pt = getLogicalPoint(e);

    if (tool === 'move-ink') {
      e.currentTarget.setPointerCapture(e.pointerId);
      moveInkStartRef.current = { x: pt.x, y: pt.y, dx: 0, dy: 0 };
      setInkDragOffset({ dx: 0, dy: 0 });
      return;
    }

    if (tool === 'text') {
      setPendingText({ x: pt.x, y: pt.y, value: '' });
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;

    if (tool === 'laser') {
      laserPointsRef.current.push({ x: pt.x, y: pt.y, time: Date.now() });
      return;
    }

    if (tool === 'eraser') {
      eraseAtPoint(pt);
      return;
    }

    const newStroke: DrawingStroke = {
      id: `str-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      tool: tool as DrawingStroke['tool'],
      color: tool === 'highlighter' && color === '#0F172A' ? '#FACC15' : color,
      width: tool === 'highlighter' ? Math.max(18, strokeWidth * 3) : strokeWidth,
      opacity: tool === 'highlighter' ? 0.32 : 1,
      points: [pt],
    };

    activeStrokeRef.current = newStroke;
    redrawCanvas(newStroke);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (tool === 'hand' && panStartRef.current) {
      const container = scrollContainerRef.current;
      if (!container) return;
      const dx = e.clientX - panStartRef.current.clientX;
      const dy = e.clientY - panStartRef.current.clientY;
      container.scrollLeft = panStartRef.current.scrollLeft - dx;
      container.scrollTop = panStartRef.current.scrollTop - dy;
      return;
    }

    if (tool === 'move-ink' && moveInkStartRef.current) {
      const pt = getLogicalPoint(e);
      const dx = pt.x - moveInkStartRef.current.x;
      const dy = pt.y - moveInkStartRef.current.y;
      moveInkStartRef.current.dx = dx;
      moveInkStartRef.current.dy = dy;
      setInkDragOffset({ dx, dy });
      return;
    }

    if (!isDrawingRef.current) return;
    const pt = getLogicalPoint(e);

    if (tool === 'laser') {
      laserPointsRef.current.push({ x: pt.x, y: pt.y, time: Date.now() });
      return;
    }

    if (tool === 'eraser') {
      eraseAtPoint(pt);
      return;
    }

    const active = activeStrokeRef.current;
    if (!active) return;

    if (active.tool === 'pen' || active.tool === 'highlighter') {
      const last = active.points[active.points.length - 1];
      if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) >= 1.5) {
        active.points.push(pt);
      }
    } else {
      active.points = [active.points[0], pt];
    }
    redrawCanvas(active);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (tool === 'hand') {
      panStartRef.current = null;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      return;
    }

    if (tool === 'move-ink') {
      const drag = moveInkStartRef.current;
      moveInkStartRef.current = null;
      setInkDragOffset({ dx: 0, dy: 0 });
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      if (drag && (Math.abs(drag.dx) > 1 || Math.abs(drag.dy) > 1)) {
        const cur = latestAnnotationsRef.current;
        if (cur.strokes.length > 0 || cur.texts.length > 0) {
          onCommitAnnotations(pageNumber, {
            strokes: cur.strokes.map((s) => ({
              ...s,
              points: s.points.map((p) => ({
                ...p,
                x: p.x + drag.dx,
                y: p.y + drag.dy,
              })),
            })),
            texts: cur.texts.map((t) => ({
              ...t,
              x: t.x + drag.dx,
              y: t.y + drag.dy,
            })),
          });
        }
      }
      return;
    }

    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }

    const active = activeStrokeRef.current;
    activeStrokeRef.current = null;
    if (!active) return;

    const cur = latestAnnotationsRef.current;
    onCommitAnnotations(pageNumber, {
      ...cur,
      strokes: [...cur.strokes, active],
    });
  };

  const isDarkBoard =
    kind === 'whiteboard' &&
    (boardBg === 'darkboard' || boardBg === 'greenboard' || boardBg === 'blackboard');

  const commitPendingText = () => {
    if (!pendingText) return;
    const trimmed = pendingText.value.trim();
    if (trimmed) {
      const nextText: TextAnnotation = {
        id: `txt-${Date.now()}`,
        x: pendingText.x,
        y: pendingText.y,
        text: trimmed,
        color: color === '#FFFFFF' && !isDarkBoard ? '#0F172A' : color,
        fontSize: 24,
      };
      const cur = latestAnnotationsRef.current;
      onCommitAnnotations(pageNumber, {
        ...cur,
        texts: [...cur.texts, nextText],
      });
    }
    setPendingText(null);
  };

  const effectiveBgColorClass =
    kind === 'whiteboard' && boardBg === 'greenboard'
      ? 'bg-[#114B32]'
      : kind === 'whiteboard' && boardBg === 'blackboard'
      ? 'bg-[#090D16]'
      : kind === 'whiteboard' && boardBg === 'darkboard'
      ? 'bg-slate-900'
      : boardBg === 'cream'
      ? 'bg-[#FAF6EA]'
      : 'bg-white';

  const resolvedPattern: BoardPattern =
    boardPattern !== 'plain'
      ? boardPattern
      : boardBg === 'ruled'
      ? 'ruled'
      : boardBg === 'grid'
      ? 'grid'
      : 'plain';

  const effectivePatternClass =
    resolvedPattern === 'ruled'
      ? isDarkBoard
        ? 'board-pattern-ruled-dark'
        : 'board-pattern-ruled'
      : resolvedPattern === 'grid'
      ? isDarkBoard
        ? 'board-pattern-grid-dark'
        : 'board-pattern-grid'
      : '';

  const effectiveBgClass = `${effectiveBgColorClass} ${effectivePatternClass}`;

  const scaledW = Math.round(stageWidth * scale);
  const scaledH = Math.round(stageHeight * scale);

  return (
    <div
      ref={setWrapperElement}
      data-page-number={pageNumber}
      dir="ltr"
      className={
        kind === 'whiteboard'
          ? 'relative shrink-0 snap-start overflow-hidden border-b border-slate-200 dark:border-slate-800'
          : 'relative shrink-0 overflow-hidden border-b border-slate-200 shadow-xs'
      }
      style={{
        width: kind === 'whiteboard' ? stageWidth : scaledW,
        height: kind === 'whiteboard' ? stageHeight : scaledH,
      }}
    >
      {isNearViewport ? (
        <div
          className="relative"
          style={{
            width: stageWidth,
            height: stageHeight,
            transform: kind === 'whiteboard' ? undefined : `scale(${scale})`,
            transformOrigin: 'top left',
          }}
        >
          {/* Full Sheet Writable Surface (includes wide left/right/top/bottom margins for PDF!) */}
          <div className={`absolute inset-0 ${effectiveBgClass}`} />

          {/* Centered PDF Page Frame inside the wide writable whiteboard sheet */}
          {kind === 'pdf' && pdfBox && (
            <div
              className="pointer-events-none absolute overflow-hidden bg-white shadow-sm ring-1 ring-slate-300/90"
              style={{
                left: pdfBox.x,
                top: pdfBox.y,
                width: pdfBox.w,
                height: pdfBox.h,
              }}
            >
              <canvas
                ref={pdfCanvasRef}
                className="h-full w-full bg-white object-contain"
              />
              {!pdfRendered && (
                <div
                  dir="rtl"
                  className="absolute inset-0 flex items-center justify-center bg-slate-50 text-sm font-medium text-slate-400"
                >
                  جاري تحميل صفحة {pageNumber}...
                </div>
              )}
            </div>
          )}

          {/* Subtle page badge on margin */}
          {kind === 'pdf' && (
            <div
              dir="rtl"
              className="pointer-events-none absolute top-3 right-4 font-mono-tabular text-xs font-semibold text-slate-400"
            >
              صفحة {pageNumber}
            </div>
          )}

          {/* Text Annotations across full canvas & margins */}
          {annotations.texts.map((t) => (
            <div
              key={t.id}
              dir="rtl"
              style={{
                left: t.x + inkDragOffset.dx,
                top: t.y + inkDragOffset.dy,
                color: t.color,
                fontSize: t.fontSize,
                transform: 'translate(-50%, -50%)',
              }}
              className="pointer-events-none absolute font-semibold whitespace-pre-wrap"
            >
              {t.text}
            </div>
          ))}

          {/* Full-Area Ink Canvas (covers both PDF page AND wide side margins) */}
          <canvas
            ref={drawCanvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={`touch-canvas absolute inset-0 h-full w-full ${
              tool === 'hand' || tool === 'move-ink'
                ? 'cursor-grab active:cursor-grabbing'
                : tool === 'text'
                ? 'cursor-text'
                : tool === 'eraser'
                ? 'cursor-cell'
                : 'cursor-crosshair'
            }`}
          />

          {/* Laser Pointer Layer */}
          <canvas
            ref={laserCanvasRef}
            className="pointer-events-none absolute inset-0 h-full w-full"
          />

          {/* Inline Text Input */}
          {pendingText && (
            <div
              dir="rtl"
              style={{
                left: Math.min(Math.max(16, pendingText.x - 110), stageWidth - 260),
                top: Math.min(Math.max(16, pendingText.y - 24), stageHeight - 60),
              }}
              className="absolute z-20 flex items-center gap-1 rounded-lg border border-teal-600 bg-white p-1.5 shadow-md"
            >
              <input
                autoFocus
                type="text"
                value={pendingText.value}
                onChange={(e) => setPendingText({ ...pendingText, value: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitPendingText();
                  if (e.key === 'Escape') setPendingText(null);
                }}
                placeholder="اكتب ملاحظة هنا..."
                className="w-48 bg-transparent px-2 py-1 text-sm font-semibold text-slate-900 outline-none"
              />
              <button
                type="button"
                onClick={commitPendingText}
                className="rounded-md bg-teal-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-teal-800"
              >
                تثبيت
              </button>
            </div>
          )}
        </div>
      ) : (
        <div
          dir="rtl"
          className={`flex h-full w-full items-center justify-center text-sm text-slate-400 ${effectiveBgClass}`}
        >
          صفحة {pageNumber}
        </div>
      )}
    </div>
  );
};
