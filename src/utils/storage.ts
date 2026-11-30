import {
  BehaviorLogEntry,
  BookItem,
  ClassroomSettings,
  PageAnnotations,
  PeriodTime,
  ScheduleEntry,
  SeatLayoutConfig,
  Student,
} from '../types/classroom';

const STATE_KEY = 'smartboard_classroom_state_v4';
const PREV_STATE_KEY = 'smartboard_classroom_state_v3';
const ANNOTATIONS_KEY = 'smartboard_page_annotations_v1';
const DB_NAME = 'SmartboardClassroomFilesDB';
const DB_VERSION = 1;
const STORE_FILES = 'book_files';

export interface PersistedClassroomState {
  settings: ClassroomSettings;
  students: Student[];
  behaviorLogs: BehaviorLogEntry[];
  seatLayout: SeatLayoutConfig;
  periods: PeriodTime[];
  schedule: ScheduleEntry[];
  customBooks: BookItem[];
}

export function loadClassroomState(defaultSettings: ClassroomSettings): PersistedClassroomState | null {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedClassroomState;
      return {
        ...parsed,
        settings: {
          ...defaultSettings,
          ...parsed.settings,
          creatorName: parsed.settings?.creatorName || defaultSettings.creatorName,
          subjectTeachers: {
            ...defaultSettings.subjectTeachers,
            ...(parsed.settings?.subjectTeachers ?? {}),
          },
        },
        behaviorLogs: parsed.behaviorLogs ?? [],
      };
    }

    const prevRaw = localStorage.getItem(PREV_STATE_KEY);
    if (prevRaw) {
      const prev = JSON.parse(prevRaw) as Partial<PersistedClassroomState>;
      return {
        settings: {
          ...defaultSettings,
          ...(prev.settings ?? {}),
          creatorName: defaultSettings.creatorName,
          advisorName: defaultSettings.advisorName,
          monitorName: defaultSettings.monitorName,
          assistantMonitorName: defaultSettings.assistantMonitorName,
          subjectTeachers: { ...defaultSettings.subjectTeachers },
        },
        students: prev.students ?? [],
        behaviorLogs: [],
        seatLayout: prev.seatLayout!,
        periods: prev.periods ?? [],
        schedule: prev.schedule ?? [],
        customBooks: prev.customBooks ?? [],
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveClassroomState(state: PersistedClassroomState): void {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export function loadAllAnnotations(): Record<string, PageAnnotations> {
  try {
    const raw = localStorage.getItem(ANNOTATIONS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, PageAnnotations>;
  } catch {
    return {};
  }
}

export function saveAllAnnotations(annotations: Record<string, PageAnnotations>): void {
  try {
    localStorage.setItem(ANNOTATIONS_KEY, JSON.stringify(annotations));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export function clearAllSavedData(): void {
  try {
    localStorage.removeItem(STATE_KEY);
    localStorage.removeItem(PREV_STATE_KEY);
    localStorage.removeItem(ANNOTATIONS_KEY);
  } catch {
    // Ignore
  }
}

export interface StoredBookBinary {
  id: string;
  kind: 'pdf' | 'images';
  pdfData?: ArrayBuffer;
  imageDataUrls?: string[];
}

function openFilesDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_FILES)) {
        db.createObjectStore(STORE_FILES, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveBookBinary(record: StoredBookBinary): Promise<void> {
  const db = await openFilesDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_FILES, 'readwrite');
    const store = tx.objectStore(STORE_FILES);
    const req = store.put(record);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function getBookBinary(id: string): Promise<StoredBookBinary | null> {
  const db = await openFilesDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_FILES, 'readonly');
    const store = tx.objectStore(STORE_FILES);
    const req = store.get(id);
    req.onsuccess = () => resolve((req.result as StoredBookBinary | undefined) ?? null);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteBookBinary(id: string): Promise<void> {
  const db = await openFilesDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_FILES, 'readwrite');
    const store = tx.objectStore(STORE_FILES);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}
