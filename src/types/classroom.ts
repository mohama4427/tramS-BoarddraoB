export type WorkspaceTab = 'home' | 'books' | 'schedule' | 'students' | 'seating' | 'settings';

export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused';

export interface Student {
  id: string;
  rollNumber: string;
  name: string;
  attendance: AttendanceStatus;
  points: number;
  note: string;
  seatId: string | null;
}

export type BehaviorSeverity = 'warning' | 'disruption' | 'referral';

export interface BehaviorLogEntry {
  id: string;
  studentId: string;
  studentName: string;
  reason: string;
  severity: BehaviorSeverity;
  lessonLabel: string;
  recordedBy: string;
  timestamp: string;
}

export interface SeatLayoutConfig {
  rows: number;
  cols: number;
  aisleAfterCol: number | null;
}

export type DayKey = 'sun' | 'mon' | 'tue' | 'wed' | 'thu';

export interface PeriodTime {
  id: string;
  index: number;
  label: string;
  startTime: string; // HH:mm 24h
  endTime: string;   // HH:mm 24h
  isBreak?: boolean;
}

export interface ScheduleEntry {
  day: DayKey;
  periodId: string;
  subject: string;
  teacher: string;
  room: string;
  homework?: string;
}

export type DrawingTool =
  | 'hand'
  | 'move-ink'
  | 'pen'
  | 'highlighter'
  | 'line'
  | 'arrow'
  | 'rect'
  | 'circle'
  | 'text'
  | 'eraser'
  | 'laser';

export type BoardBackground =
  | 'white'
  | 'ruled'
  | 'grid'
  | 'cream'
  | 'greenboard'
  | 'blackboard'
  | 'darkboard';

export type BoardPattern = 'plain' | 'ruled' | 'grid';

export interface Point {
  x: number;
  y: number;
  t?: number;
  pressure?: number;
}

export interface DrawingStroke {
  id: string;
  tool: Exclude<DrawingTool, 'hand' | 'move-ink' | 'text' | 'eraser' | 'laser'>;
  color: string;
  width: number;
  points: Point[];
  opacity: number;
}

export interface TextAnnotation {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  fontSize: number;
}

export interface PageAnnotations {
  strokes: DrawingStroke[];
  texts: TextAnnotation[];
}

export type BookKind = 'builtin' | 'pdf' | 'images' | 'whiteboard';

export interface BuiltinPageData {
  id: string;
  title: string;
  subtitle: string;
  lessonNumber: string;
  sections: {
    heading: string;
    body: string;
    highlight?: string;
  }[];
  diagramType: 'fractions' | 'geometry' | 'solar' | 'plant-cell' | 'grammar' | 'poetry';
  exercises: string[];
}

export interface BookItem {
  id: string;
  title: string;
  subject: string;
  grade: string;
  kind: BookKind;
  coverImage?: string;
  totalPages: number;
  builtinPages?: BuiltinPageData[];
  boardBackground?: BoardBackground;
  createdAt: number;
}

export interface ClassroomSettings {
  schoolName: string;
  className: string;
  teacherName: string;
  creatorName: string;
  advisorName: string;
  monitorName: string;
  assistantMonitorName: string;
  subjectTeachers: Record<string, string>;
  academicYear: string;
  lessonObjective: string;
  homeworkNote: string;
  theme: 'light' | 'dark';
}
