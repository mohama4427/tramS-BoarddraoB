import { DrawingStroke, Point } from '../types/classroom';

function dist(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function smoothPoints(pts: Point[]): Point[] {
  if (pts.length < 3) return pts;
  const out: Point[] = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const next = pts[i + 1];
    out.push({
      x: prev.x * 0.22 + curr.x * 0.56 + next.x * 0.22,
      y: prev.y * 0.22 + curr.y * 0.56 + next.y * 0.22,
      t: curr.t,
      pressure: curr.pressure,
    });
  }
  out.push(pts[pts.length - 1]);
  return out;
}

function computeRadii(pts: Point[], baseWidth: number): number[] {
  const n = pts.length;
  const minR = Math.max(0.9, baseWidth * 0.28);
  const maxR = baseWidth * 0.68;
  const radii: number[] = new Array(n);
  let prevR = baseWidth * 0.48;

  for (let i = 0; i < n; i++) {
    const p = pts[i];
    let targetR = baseWidth * 0.5;

    if (p.pressure !== undefined && p.pressure > 0 && p.pressure !== 0.5) {
      targetR = minR + (maxR - minR) * Math.min(1, Math.max(0.1, p.pressure));
    } else if (i > 0) {
      const d = dist(pts[i - 1], p);
      const dt = Math.max(4, (p.t ?? 0) - (pts[i - 1].t ?? 0));
      const velocity = d / dt; // px per ms
      const factor = Math.max(0, Math.min(1, 1 - velocity / 2.8));
      targetR = minR + (maxR - minR) * (0.25 + 0.75 * factor);
    }

    // Gentle start and end taper for calligraphic finish
    const startTaper = Math.min(1, (i + 1) / 3);
    const endTaper = Math.min(1, (n - i) / 3);
    const taper = Math.min(startTaper, endTaper);
    targetR = targetR * (0.55 + 0.45 * taper);

    const smoothed = prevR * 0.65 + targetR * 0.35;
    radii[i] = smoothed;
    prevR = smoothed;
  }
  return radii;
}

export function drawStrokeOnCtx(ctx: CanvasRenderingContext2D, stroke: DrawingStroke): void {
  if (stroke.points.length === 0) return;

  ctx.save();
  ctx.globalAlpha = stroke.opacity;
  ctx.strokeStyle = stroke.color;
  ctx.fillStyle = stroke.color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const rawPts = stroke.points;

  if (stroke.tool === 'highlighter') {
    ctx.lineWidth = stroke.width;
    if (rawPts.length === 1) {
      ctx.beginPath();
      ctx.arc(rawPts[0].x, rawPts[0].y, stroke.width / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(rawPts[0].x, rawPts[0].y);
      for (let i = 1; i < rawPts.length - 1; i++) {
        const mx = (rawPts[i].x + rawPts[i + 1].x) / 2;
        const my = (rawPts[i].y + rawPts[i + 1].y) / 2;
        ctx.quadraticCurveTo(rawPts[i].x, rawPts[i].y, mx, my);
      }
      ctx.lineTo(rawPts[rawPts.length - 1].x, rawPts[rawPts.length - 1].y);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (stroke.tool === 'pen') {
    const pts = smoothPoints(smoothPoints(rawPts));
    if (pts.length === 1) {
      ctx.beginPath();
      ctx.arc(pts[0].x, pts[0].y, stroke.width * 0.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (pts.length === 2) {
      ctx.lineWidth = stroke.width * 0.9;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      ctx.lineTo(pts[1].x, pts[1].y);
      ctx.stroke();
      ctx.restore();
      return;
    }

    const radii = computeRadii(pts, stroke.width);
    const leftPts: Point[] = [];
    const rightPts: Point[] = [];

    for (let i = 0; i < pts.length; i++) {
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      let dx = next.x - prev.x;
      let dy = next.y - prev.y;
      const len = Math.hypot(dx, dy) || 1;
      dx /= len;
      dy /= len;
      const nx = -dy;
      const ny = dx;
      const r = radii[i];
      leftPts.push({ x: pts[i].x + nx * r, y: pts[i].y + ny * r });
      rightPts.push({ x: pts[i].x - nx * r, y: pts[i].y - ny * r });
    }

    ctx.beginPath();
    ctx.moveTo(leftPts[0].x, leftPts[0].y);

    for (let i = 1; i < leftPts.length - 1; i++) {
      const mx = (leftPts[i].x + leftPts[i + 1].x) / 2;
      const my = (leftPts[i].y + leftPts[i + 1].y) / 2;
      ctx.quadraticCurveTo(leftPts[i].x, leftPts[i].y, mx, my);
    }
    const lastL = leftPts[leftPts.length - 1];
    ctx.lineTo(lastL.x, lastL.y);

    // Rounded end cap
    const endPt = pts[pts.length - 1];
    const endR = radii[radii.length - 1];
    const endAngle = Math.atan2(
      lastL.y - endPt.y,
      lastL.x - endPt.x
    );
    ctx.arc(endPt.x, endPt.y, endR, endAngle, endAngle + Math.PI, false);

    for (let i = rightPts.length - 1; i > 0; i--) {
      const mx = (rightPts[i].x + rightPts[i - 1].x) / 2;
      const my = (rightPts[i].y + rightPts[i - 1].y) / 2;
      ctx.quadraticCurveTo(rightPts[i].x, rightPts[i].y, mx, my);
    }
    ctx.lineTo(rightPts[0].x, rightPts[0].y);

    // Rounded start cap
    const startPt = pts[0];
    const startR = radii[0];
    const startAngle = Math.atan2(
      rightPts[0].y - startPt.y,
      rightPts[0].x - startPt.x
    );
    ctx.arc(startPt.x, startPt.y, startR, startAngle, startAngle + Math.PI, false);

    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return;
  }

  // Geometric tools
  ctx.lineWidth = stroke.width;
  if (stroke.tool === 'line' && rawPts.length >= 2) {
    const start = rawPts[0];
    const end = rawPts[rawPts.length - 1];
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();
  } else if (stroke.tool === 'arrow' && rawPts.length >= 2) {
    const start = rawPts[0];
    const end = rawPts[rawPts.length - 1];
    const angle = Math.atan2(end.y - start.y, end.x - start.x);
    const headLen = Math.max(14, stroke.width * 3.2);
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(end.x, end.y);
    ctx.lineTo(
      end.x - headLen * Math.cos(angle - Math.PI / 6),
      end.y - headLen * Math.sin(angle - Math.PI / 6)
    );
    ctx.moveTo(end.x, end.y);
    ctx.lineTo(
      end.x - headLen * Math.cos(angle + Math.PI / 6),
      end.y - headLen * Math.sin(angle + Math.PI / 6)
    );
    ctx.stroke();
  } else if (stroke.tool === 'rect' && rawPts.length >= 2) {
    const start = rawPts[0];
    const end = rawPts[rawPts.length - 1];
    ctx.strokeRect(start.x, start.y, end.x - start.x, end.y - start.y);
  } else if (stroke.tool === 'circle' && rawPts.length >= 2) {
    const start = rawPts[0];
    const end = rawPts[rawPts.length - 1];
    const cx = (start.x + end.x) / 2;
    const cy = (start.y + end.y) / 2;
    const rx = Math.abs(end.x - start.x) / 2;
    const ry = Math.abs(end.y - start.y) / 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}
