import {
  BookItem,
  ClassroomSettings,
  DayKey,
  PeriodTime,
  ScheduleEntry,
  SeatLayoutConfig,
  Student,
} from '../types/classroom';

export const SUBJECT_LIST: string[] = [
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
];

export const DEFAULT_SUBJECT_TEACHERS: Record<string, string> = SUBJECT_LIST.reduce(
  (acc, subj) => {
    acc[subj] = '';
    return acc;
  },
  {} as Record<string, string>
);

export const DEFAULT_SETTINGS: ClassroomSettings = {
  schoolName: 'ثانوية العراق للمتميزين في كركوك',
  className: 'الصف الثالث المتوسط — شعبة (أ)',
  teacherName: 'إدارة الصف الذكي',
  creatorName: 'محمد صلاح مهدي',
  advisorName: 'فاطمه رشيد خورشيد',
  monitorName: 'علي مقداد',
  assistantMonitorName: 'عبد الرحمان ياسر',
  subjectTeachers: DEFAULT_SUBJECT_TEACHERS,
  academicYear: '٢٠٢٥ / ٢٠٢٦ م',
  lessonObjective: 'مراجعة الدرس وحل التمارين التطبيقية على السبورة الذكية.',
  homeworkNote: 'تحضير الدرس القادم وحل الأسئلة المحددة في الكتاب.',
  theme: 'light',
};

export const DEFAULT_SEAT_LAYOUT: SeatLayoutConfig = {
  rows: 6,
  cols: 7,
  aisleAfterCol: 3,
};

const RAW_STUDENT_NAMES: string[] = [
  'إحسان عمر مخلف',
  'احمد علاء احمد',
  'احمد مطشر',
  'اسامه خالد',
  'ايمن محمد حسين',
  'حسن فلاح حسن',
  'رضا علي خليل',
  'روا أيوب',
  'عبد الرحمن نيسان',
  'عبد الرحمن ياسر',
  'عبد المؤمن قاسم',
  'عبدالله حسين عطيه',
  'عبدالله فلاح',
  'علي جان حسين',
  'علي حسن قاسم',
  'علي مسرور',
  'علي مقداد',
  'قصي اثير',
  'كاردو كاروان',
  'مؤمن ريباز سالار',
  'مؤمن متين عادل',
  'مؤمن هشام',
  'محمد سنان',
  'محمد صلاح مهدي',
  'محمد طيفور نوري',
  'محمد مراد يحيى',
  'محمد مراد يوسف',
  'محمد مهند',
  'محمد نوري',
  'مصطفى محمد يونس',
  'مصطفى يحيى إحسان',
  'ميثم محمد علي',
  'هيما هيوا',
  'يحيى محمد برهان',
  'يحيى مصطفى إحسان',
  'يوسف سيف سعد',
  'يوسف ظفار عوديشو',
];

export const DEFAULT_STUDENTS: Student[] = RAW_STUDENT_NAMES.map((name, idx) => {
  const r = Math.floor(idx / DEFAULT_SEAT_LAYOUT.cols);
  const c = idx % DEFAULT_SEAT_LAYOUT.cols;
  return {
    id: `st-${String(idx + 1).padStart(2, '0')}`,
    rollNumber: String(idx + 1),
    name,
    attendance: 'present',
    points: 0,
    note: '',
    seatId: `r${r}-c${c}`,
  };
});

export const DAYS_LIST: { key: DayKey; label: string; jsDay: number }[] = [
  { key: 'sun', label: 'الأحد', jsDay: 0 },
  { key: 'mon', label: 'الاثنين', jsDay: 1 },
  { key: 'tue', label: 'الثلاثاء', jsDay: 2 },
  { key: 'wed', label: 'الأربعاء', jsDay: 3 },
  { key: 'thu', label: 'الخميس', jsDay: 4 },
];

export const DEFAULT_PERIODS: PeriodTime[] = [
  { id: 'p1', index: 1, label: 'الحصة الأولى (1)', startTime: '08:00', endTime: '08:40' },
  { id: 'p2', index: 2, label: 'الحصة الثانية (2)', startTime: '08:45', endTime: '09:25' },
  { id: 'p3', index: 3, label: 'الحصة الثالثة (3)', startTime: '09:30', endTime: '10:10' },
  { id: 'brk', index: 4, label: 'الاستراحة', startTime: '10:10', endTime: '10:25', isBreak: true },
  { id: 'p4', index: 5, label: 'الحصة الرابعة (4)', startTime: '10:25', endTime: '11:05' },
  { id: 'p5', index: 6, label: 'الحصة الخامسة (5)', startTime: '11:10', endTime: '11:50' },
  { id: 'p6', index: 7, label: 'الحصة السادسة (6)', startTime: '11:55', endTime: '12:35' },
  { id: 'p7', index: 8, label: 'الحصة السابعة (7)', startTime: '12:40', endTime: '13:20' },
];

export const DEFAULT_SCHEDULE: ScheduleEntry[] = [
  // الأحد
  { day: 'sun', periodId: 'p1', subject: 'أحياء', teacher: '', room: 'الثالث أ' },
  { day: 'sun', periodId: 'p2', subject: 'E (إنجليزي)', teacher: '', room: 'الثالث أ' },
  { day: 'sun', periodId: 'p3', subject: 'اجتماعيات', teacher: '', room: 'الثالث أ' },
  { day: 'sun', periodId: 'p4', subject: 'رياضيات', teacher: '', room: 'الثالث أ' },
  { day: 'sun', periodId: 'p5', subject: 'فيزياء', teacher: '', room: 'الثالث أ' },
  { day: 'sun', periodId: 'p6', subject: 'عربي', teacher: '', room: 'الثالث أ' },
  { day: 'sun', periodId: 'p7', subject: 'فرنسي', teacher: '', room: 'الثالث أ' },

  // الإثنين
  { day: 'mon', periodId: 'p1', subject: 'عربي', teacher: '', room: 'الثالث أ' },
  { day: 'mon', periodId: 'p2', subject: 'اجتماعيات', teacher: '', room: 'الثالث أ' },
  { day: 'mon', periodId: 'p3', subject: 'فيزياء', teacher: '', room: 'الثالث أ' },
  { day: 'mon', periodId: 'p4', subject: 'فنية', teacher: '', room: 'الثالث أ' },
  { day: 'mon', periodId: 'p5', subject: 'رياضيات', teacher: '', room: 'الثالث أ' },
  { day: 'mon', periodId: 'p6', subject: 'كيمياء', teacher: '', room: 'الثالث أ' },
  { day: 'mon', periodId: 'p7', subject: 'E (إنجليزي)', teacher: '', room: 'الثالث أ' },

  // الثلاثاء
  { day: 'tue', periodId: 'p1', subject: 'عربي', teacher: '', room: 'الثالث أ' },
  { day: 'tue', periodId: 'p2', subject: 'اجتماعيات', teacher: '', room: 'الثالث أ' },
  { day: 'tue', periodId: 'p3', subject: 'إسلامية', teacher: '', room: 'الثالث أ' },
  { day: 'tue', periodId: 'p4', subject: 'رياضيات', teacher: '', room: 'الثالث أ' },
  { day: 'tue', periodId: 'p5', subject: 'E (إنجليزي)', teacher: '', room: 'الثالث أ' },
  { day: 'tue', periodId: 'p6', subject: 'كيمياء', teacher: '', room: 'الثالث أ' },
  { day: 'tue', periodId: 'p7', subject: '—', teacher: '', room: '' },

  // الأربعاء
  { day: 'wed', periodId: 'p1', subject: 'اجتماعيات', teacher: '', room: 'الثالث أ' },
  { day: 'wed', periodId: 'p2', subject: 'رياضيات', teacher: '', room: 'الثالث أ' },
  { day: 'wed', periodId: 'p3', subject: 'عربي', teacher: '', room: 'الثالث أ' },
  { day: 'wed', periodId: 'p4', subject: 'فنية', teacher: '', room: 'الثالث أ' },
  { day: 'wed', periodId: 'p5', subject: 'E (إنجليزي)', teacher: '', room: 'الثالث أ' },
  { day: 'wed', periodId: 'p6', subject: 'فيزياء', teacher: '', room: 'الثالث أ' },
  { day: 'wed', periodId: 'p7', subject: 'أحياء', teacher: '', room: 'الثالث أ' },

  // الخميس
  { day: 'thu', periodId: 'p1', subject: 'عربي', teacher: '', room: 'الثالث أ' },
  { day: 'thu', periodId: 'p2', subject: 'E (إنجليزي)', teacher: '', room: 'الثالث أ' },
  { day: 'thu', periodId: 'p3', subject: 'كيمياء', teacher: '', room: 'الثالث أ' },
  { day: 'thu', periodId: 'p4', subject: 'فرنسي', teacher: '', room: 'الثالث أ' },
  { day: 'thu', periodId: 'p5', subject: 'إسلامية', teacher: '', room: 'الثالث أ' },
  { day: 'thu', periodId: 'p6', subject: 'أحياء', teacher: '', room: 'الثالث أ' },
  { day: 'thu', periodId: 'p7', subject: 'رياضيات', teacher: '', room: 'الثالث أ' },
];

export const WHITEBOARD_BOOK: BookItem = {
  id: 'whiteboard-main',
  title: 'السبورة الحرة',
  subject: 'كتابة ورسم حر',
  grade: 'الصف الثالث المتوسط — أ',
  kind: 'whiteboard',
  totalPages: 10,
  boardBackground: 'white',
  createdAt: 1700000004000,
};
