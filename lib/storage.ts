import {
  AnalysisScorecard,
  CharacterId,
  CoworkPrepArtifact,
  DomainId,
  DubbingJobRecord,
  RecordingTemplateId,
  ScreenMode,
  SpeechLanguage,
  TopicItem,
} from "./types";

const KEYS = {
  PREFS: "vakta_prefs_v1",
  ACTIVE_TOPIC: "vakta_active_topic_v1",
  SCORECARDS: "vakta_scorecards_v1",
  TOPIC_HISTORY: "vakta_topic_history_v1",
  STUDIO_COWORK: "vakta_studio_cowork_v1",
  STUDIO_DUBS: "vakta_studio_dubs_v1",
};

export interface UserPrefs {
  selectedDomain: DomainId;
  preferredTemplate: RecordingTemplateId;
  preferredScreenMode?: ScreenMode;
  preferredLanguage?: SpeechLanguage;
  selectedCharacterId?: CharacterId;
  voiceMuted?: boolean;
  activeClonedVoiceId?: string;
  activeDictId?: string;
}

const DEFAULT_PREFS: UserPrefs = {
  selectedDomain: "tech",
  preferredTemplate: "minimal",
  preferredScreenMode: "mobile",
  preferredLanguage: "en-IN",
};

export function loadPrefs(): UserPrefs {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    const raw = localStorage.getItem(KEYS.PREFS);
    return raw ? { ...DEFAULT_PREFS, ...JSON.parse(raw) } : DEFAULT_PREFS;
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePrefs(prefs: Partial<UserPrefs>): UserPrefs {
  const next = { ...loadPrefs(), ...prefs };
  if (typeof window !== "undefined") {
    localStorage.setItem(KEYS.PREFS, JSON.stringify(next));
  }
  return next;
}

export function saveActiveTopic(topic: TopicItem): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEYS.ACTIVE_TOPIC, JSON.stringify(topic));
  // Also track topic in daily history
  try {
    const raw = localStorage.getItem(KEYS.TOPIC_HISTORY);
    const list: { date: string; title: string; domain: DomainId }[] = raw ? JSON.parse(raw) : [];
    const today = new Date().toISOString().slice(0, 10);
    if (!list.some((item) => item.date === today && item.title === topic.title)) {
      list.unshift({ date: today, title: topic.title, domain: topic.domain });
      localStorage.setItem(KEYS.TOPIC_HISTORY, JSON.stringify(list.slice(0, 50)));
    }
  } catch {
    // ignore storage errors
  }
}

export function loadActiveTopic(): TopicItem | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEYS.ACTIVE_TOPIC);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveScorecard(scorecard: AnalysisScorecard): void {
  if (typeof window === "undefined") return;
  const list = loadScorecards().filter((s) => s.id !== scorecard.id);
  list.unshift(scorecard);
  localStorage.setItem(KEYS.SCORECARDS, JSON.stringify(list.slice(0, 40)));
}

export function loadScorecards(): AnalysisScorecard[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(KEYS.SCORECARDS);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function loadScorecardById(id: string): AnalysisScorecard | null {
  const all = loadScorecards();
  return all.find((s) => s.id === id) ?? null;
}

export function calculateStreakDays(scorecards: AnalysisScorecard[]): number {
  if (scorecards.length === 0) return 0;
  const uniqueDays = Array.from(
    new Set(scorecards.map((s) => s.createdAt.slice(0, 10)))
  ).sort((a, b) => (a > b ? -1 : 1));

  let streak = 0;
  const cursor = new Date();
  for (let i = 0; i < 60; i++) {
    const iso = cursor.toISOString().slice(0, 10);
    if (uniqueDays.includes(iso)) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    } else if (i === 0) {
      // Allow streak if user hasn't recorded today yet but recorded yesterday
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

/* Lightweight IndexedDB wrapper for local .webm video replays */
const DB_NAME = "vakta_replays_db";
const STORE_NAME = "videos";
const DB_VERSION = 1;

function openVideoDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveVideoBlob(id: string, blob: Blob): Promise<void> {
  const db = await openVideoDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(blob, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadVideoBlob(id: string): Promise<Blob | null> {
  try {
    const db = await openVideoDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve((req.result as Blob) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function deleteVideoBlob(id: string): Promise<void> {
  try {
    const db = await openVideoDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export function saveStudioCowork(artifact: CoworkPrepArtifact | null): void {
  if (typeof window === "undefined") return;
  try {
    if (!artifact) {
      localStorage.removeItem(KEYS.STUDIO_COWORK);
      return;
    }
    localStorage.setItem(KEYS.STUDIO_COWORK, JSON.stringify(artifact));
  } catch {
    // ignore quota errors
  }
}

export function loadStudioCowork(): CoworkPrepArtifact | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEYS.STUDIO_COWORK);
    return raw ? (JSON.parse(raw) as CoworkPrepArtifact) : null;
  } catch {
    return null;
  }
}

export function saveDubJobRecord(job: DubbingJobRecord): void {
  if (typeof window === "undefined") return;
  try {
    const list = loadDubJobRecords().filter((j) => j.jobId !== job.jobId);
    list.unshift(job);
    localStorage.setItem(KEYS.STUDIO_DUBS, JSON.stringify(list.slice(0, 15)));
  } catch {
    // ignore
  }
}

export function loadDubJobRecords(): DubbingJobRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(KEYS.STUDIO_DUBS);
    return raw ? (JSON.parse(raw) as DubbingJobRecord[]) : [];
  } catch {
    return [];
  }
}
