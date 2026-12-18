import type { SQLiteDatabase } from 'expo-sqlite';

import { addDays, computeStreak, endOfDay, startOfDay } from '@/lib/dates';
import { MASTERED_INTERVAL, newCardSrs, schedule, type Grade, type SrsCard } from '@/lib/srs';

// ---------- Tipos ----------

export interface Subject {
  id: number;
  name: string;
  color: string;
}

export interface SubjectWithCounts extends Subject {
  cardCount: number;
  noteCount: number;
  dueCount: number;
  newCount: number;
}

export interface Note {
  id: number;
  subjectId: number;
  title: string;
  body: string;
  updatedAt: number;
}

export interface Card extends SrsCard {
  id: number;
  subjectId: number;
  front: string;
  back: string;
}

// ---------- Ajustes ----------

export const DEFAULT_SETTINGS = {
  newPerDay: 20,
  pomodoroWork: 25,
  pomodoroBreak: 5,
  reminderEnabled: false,
  reminderHour: 19,
  reminderMinute: 0,
};
export type Settings = typeof DEFAULT_SETTINGS;

export async function getSettings(db: SQLiteDatabase): Promise<Settings> {
  const rows = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM settings');
  const stored = Object.fromEntries(rows.map((r) => [r.key, JSON.parse(r.value)]));
  return { ...DEFAULT_SETTINGS, ...stored };
}

export async function setSetting<K extends keyof Settings>(db: SQLiteDatabase, key: K, value: Settings[K]) {
  await setRaw(db, key, value);
}

export async function getRaw<T>(db: SQLiteDatabase, key: string): Promise<T | null> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key);
  return row ? (JSON.parse(row.value) as T) : null;
}

export async function setRaw(db: SQLiteDatabase, key: string, value: unknown) {
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key,
    JSON.stringify(value),
  );
}

// ---------- Asignaturas ----------

export async function listSubjects(db: SQLiteDatabase, now = Date.now()): Promise<SubjectWithCounts[]> {
  return db.getAllAsync<SubjectWithCounts>(
    `SELECT s.id, s.name, s.color,
       (SELECT COUNT(*) FROM cards c WHERE c.subject_id = s.id) AS cardCount,
       (SELECT COUNT(*) FROM notes n WHERE n.subject_id = s.id) AS noteCount,
       (SELECT COUNT(*) FROM cards c WHERE c.subject_id = s.id AND c.state != 'new' AND c.due <= ?) AS dueCount,
       (SELECT COUNT(*) FROM cards c WHERE c.subject_id = s.id AND c.state = 'new') AS newCount
     FROM subjects s
     ORDER BY s.name COLLATE NOCASE`,
    endOfDay(now),
  );
}

export function getSubject(db: SQLiteDatabase, id: number) {
  return db.getFirstAsync<Subject>('SELECT id, name, color FROM subjects WHERE id = ?', id);
}

export async function saveSubject(db: SQLiteDatabase, s: { id?: number; name: string; color: string }) {
  if (s.id) {
    await db.runAsync('UPDATE subjects SET name = ?, color = ? WHERE id = ?', s.name, s.color, s.id);
    return s.id;
  }
  const r = await db.runAsync(
    'INSERT INTO subjects (name, color, created_at) VALUES (?, ?, ?)',
    s.name,
    s.color,
    Date.now(),
  );
  return r.lastInsertRowId;
}

export async function deleteSubject(db: SQLiteDatabase, id: number) {
  await db.runAsync('DELETE FROM subjects WHERE id = ?', id);
}

// ---------- Apuntes ----------

export function listNotes(db: SQLiteDatabase, subjectId: number, search = '') {
  const like = `%${search.trim()}%`;
  return db.getAllAsync<Note>(
    `SELECT id, subject_id AS subjectId, title, body, updated_at AS updatedAt
     FROM notes WHERE subject_id = ? AND (title LIKE ? OR body LIKE ?)
     ORDER BY updated_at DESC`,
    subjectId,
    like,
    like,
  );
}

export function getNote(db: SQLiteDatabase, id: number) {
  return db.getFirstAsync<Note>(
    'SELECT id, subject_id AS subjectId, title, body, updated_at AS updatedAt FROM notes WHERE id = ?',
    id,
  );
}

export async function saveNote(
  db: SQLiteDatabase,
  n: { id?: number; subjectId: number; title: string; body: string },
) {
  const now = Date.now();
  if (n.id) {
    await db.runAsync('UPDATE notes SET title = ?, body = ?, updated_at = ? WHERE id = ?', n.title, n.body, now, n.id);
    return n.id;
  }
  const r = await db.runAsync(
    'INSERT INTO notes (subject_id, title, body, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    n.subjectId,
    n.title,
    n.body,
    now,
    now,
  );
  return r.lastInsertRowId;
}

export async function deleteNote(db: SQLiteDatabase, id: number) {
  await db.runAsync('DELETE FROM notes WHERE id = ?', id);
}

// ---------- Tarjetas ----------

const CARD_COLUMNS = `id, subject_id AS subjectId, front, back, state, ease,
  interval_days AS intervalDays, reps, lapses, step, due`;

export function listCards(db: SQLiteDatabase, subjectId: number) {
  return db.getAllAsync<Card>(`SELECT ${CARD_COLUMNS} FROM cards WHERE subject_id = ? ORDER BY created_at DESC`, subjectId);
}

export function getCard(db: SQLiteDatabase, id: number) {
  return db.getFirstAsync<Card>(`SELECT ${CARD_COLUMNS} FROM cards WHERE id = ?`, id);
}

export async function saveCard(
  db: SQLiteDatabase,
  c: { id?: number; subjectId: number; front: string; back: string },
) {
  if (c.id) {
    await db.runAsync('UPDATE cards SET front = ?, back = ? WHERE id = ?', c.front, c.back, c.id);
    return c.id;
  }
  const now = Date.now();
  const s = newCardSrs(now);
  const r = await db.runAsync(
    `INSERT INTO cards (subject_id, front, back, state, ease, interval_days, reps, lapses, step, due, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    c.subjectId,
    c.front,
    c.back,
    s.state,
    s.ease,
    s.intervalDays,
    s.reps,
    s.lapses,
    s.step,
    s.due,
    now,
  );
  return r.lastInsertRowId;
}

export async function deleteCard(db: SQLiteDatabase, id: number) {
  await db.runAsync('DELETE FROM cards WHERE id = ?', id);
}

// ---------- Repaso ----------

/** Cuántas tarjetas nuevas se han empezado hoy (para el límite diario). */
async function newIntroducedToday(db: SQLiteDatabase, now: number) {
  const row = await db.getFirstAsync<{ n: number }>(
    `SELECT COUNT(DISTINCT card_id) AS n FROM reviews WHERE prev_state = 'new' AND reviewed_at >= ?`,
    startOfDay(now),
  );
  return row?.n ?? 0;
}

/** Tarjetas para repasar ahora: primero las pendientes, después las nuevas hasta el límite diario. */
export async function getReviewQueue(db: SQLiteDatabase, subjectId: number | null, now = Date.now()) {
  const { newPerDay } = await getSettings(db);
  const filter = subjectId === null ? '' : 'AND subject_id = ?';
  const args = subjectId === null ? [] : [subjectId];

  const due = await db.getAllAsync<Card>(
    `SELECT ${CARD_COLUMNS} FROM cards WHERE state != 'new' AND due <= ? ${filter} ORDER BY due`,
    endOfDay(now),
    ...args,
  );
  const newLimit = Math.max(0, newPerDay - (await newIntroducedToday(db, now)));
  const fresh = await db.getAllAsync<Card>(
    `SELECT ${CARD_COLUMNS} FROM cards WHERE state = 'new' ${filter} ORDER BY created_at LIMIT ?`,
    ...args,
    newLimit,
  );
  return [...due, ...fresh];
}

export async function countReviewQueue(db: SQLiteDatabase, now = Date.now()) {
  const { newPerDay } = await getSettings(db);
  const due = await db.getFirstAsync<{ n: number }>(
    `SELECT COUNT(*) AS n FROM cards WHERE state != 'new' AND due <= ?`,
    endOfDay(now),
  );
  const fresh = await db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM cards WHERE state = 'new'`);
  const newLimit = Math.max(0, newPerDay - (await newIntroducedToday(db, now)));
  return (due?.n ?? 0) + Math.min(fresh?.n ?? 0, newLimit);
}

/** Aplica la respuesta a la tarjeta y guarda el repaso en el historial, en una transacción. */
export async function recordReview(db: SQLiteDatabase, card: Card, grade: Grade, now = Date.now()): Promise<Card> {
  const next = { ...card, ...schedule(card, grade, now) };
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE cards SET state = ?, ease = ?, interval_days = ?, reps = ?, lapses = ?, step = ?, due = ? WHERE id = ?`,
      next.state,
      next.ease,
      next.intervalDays,
      next.reps,
      next.lapses,
      next.step,
      next.due,
      card.id,
    );
    await db.runAsync(
      `INSERT INTO reviews (card_id, reviewed_at, grade, prev_state, prev_interval, new_interval)
       VALUES (?, ?, ?, ?, ?, ?)`,
      card.id,
      now,
      grade,
      card.state,
      card.intervalDays,
      next.intervalDays,
    );
  });
  return next;
}

// ---------- Sesiones de estudio ----------

export async function addStudySession(
  db: SQLiteDatabase,
  s: { subjectId: number | null; startedAt: number; durationSec: number },
) {
  await db.runAsync(
    'INSERT INTO study_sessions (subject_id, started_at, duration_sec) VALUES (?, ?, ?)',
    s.subjectId,
    s.startedAt,
    s.durationSec,
  );
}

export async function minutesToday(db: SQLiteDatabase, now = Date.now()) {
  const row = await db.getFirstAsync<{ sec: number | null }>(
    'SELECT SUM(duration_sec) AS sec FROM study_sessions WHERE started_at >= ?',
    startOfDay(now),
  );
  return Math.round((row?.sec ?? 0) / 60);
}

export async function pomodorosToday(db: SQLiteDatabase, now = Date.now()) {
  const row = await db.getFirstAsync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM study_sessions WHERE started_at >= ?',
    startOfDay(now),
  );
  return row?.n ?? 0;
}

// ---------- Estadísticas ----------

const LOCAL_DAY = (col: string) => `date(${col} / 1000, 'unixepoch', 'localtime')`;

export async function getStreak(db: SQLiteDatabase, now = Date.now()) {
  const rows = await db.getAllAsync<{ day: string }>(
    `SELECT DISTINCT ${LOCAL_DAY('reviewed_at')} AS day FROM reviews
     UNION SELECT DISTINCT ${LOCAL_DAY('started_at')} AS day FROM study_sessions`,
  );
  return computeStreak(
    rows.map((r) => r.day),
    now,
  );
}

/** Minutos estudiados por día y asignatura desde hace `days` días. */
export function minutesByDay(db: SQLiteDatabase, days: number, now = Date.now()) {
  return db.getAllAsync<{ day: string; subjectId: number | null; minutes: number }>(
    `SELECT ${LOCAL_DAY('started_at')} AS day, subject_id AS subjectId, ROUND(SUM(duration_sec) / 60.0) AS minutes
     FROM study_sessions WHERE started_at >= ?
     GROUP BY day, subject_id`,
    startOfDay(addDays(now, -(days - 1))),
  );
}

/** Repasos por día desde hace `days` días (para el calendario de actividad). */
export function reviewsByDay(db: SQLiteDatabase, days: number, now = Date.now()) {
  return db.getAllAsync<{ day: string; count: number }>(
    `SELECT ${LOCAL_DAY('reviewed_at')} AS day, COUNT(*) AS count
     FROM reviews WHERE reviewed_at >= ? GROUP BY day`,
    startOfDay(addDays(now, -(days - 1))),
  );
}

export async function cardStateCounts(db: SQLiteDatabase) {
  const row = await db.getFirstAsync<{ fresh: number; learning: number; young: number; mastered: number }>(
    `SELECT
       SUM(state = 'new') AS fresh,
       SUM(state = 'learning') AS learning,
       SUM(state = 'review' AND interval_days < ?) AS young,
       SUM(state = 'review' AND interval_days >= ?) AS mastered
     FROM cards`,
    MASTERED_INTERVAL,
    MASTERED_INTERVAL,
  );
  return {
    fresh: row?.fresh ?? 0,
    learning: row?.learning ?? 0,
    young: row?.young ?? 0,
    mastered: row?.mastered ?? 0,
  };
}
