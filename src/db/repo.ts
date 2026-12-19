import type { SQLiteDatabase } from 'expo-sqlite';

import { addDays, computeStreak, endOfDay, startOfDay } from '@/lib/dates';
import { MASTERED_INTERVAL, newCardSrs, schedule, type Grade, type SrsCard } from '@/lib/srs';

// ---------- Tipos ----------

export interface Subject {
  id: number;
  name: string;
  color: string;
  icon: string;
}

export interface SubjectWithCounts extends Subject {
  cardCount: number;
  noteCount: number;
  topicCount: number;
  dueCount: number;
  newCount: number;
}

export interface Topic {
  id: number;
  subjectId: number;
  name: string;
}

export interface TopicWithCounts extends Topic {
  noteCount: number;
  cardCount: number;
  documentCount: number;
}

export interface Note {
  id: number;
  subjectId: number;
  topicId: number | null;
  title: string;
  body: string;
  updatedAt: number;
}

export interface Card extends SrsCard {
  id: number;
  subjectId: number;
  topicId: number | null;
  front: string;
  back: string;
}

export interface DocumentRow {
  id: number;
  subjectId: number;
  topicId: number | null;
  name: string;
  fileName: string;
  size: number;
  createdAt: number;
}

/** Ámbito de una consulta: toda la app, una asignatura o un tema. */
export interface Scope {
  subjectId?: number;
  topicId?: number;
}

function scopeFilter(scope: Scope): { sql: string; args: number[] } {
  if (scope.topicId !== undefined) return { sql: 'AND topic_id = ?', args: [scope.topicId] };
  if (scope.subjectId !== undefined) return { sql: 'AND subject_id = ?', args: [scope.subjectId] };
  return { sql: '', args: [] };
}

// ---------- Ajustes ----------

export const DEFAULT_SETTINGS = {
  newPerDay: 20,
  pomodoroWork: 25,
  pomodoroBreak: 5,
  reminderEnabled: false,
  reminderHour: 19,
  reminderMinute: 0,
  profileName: '',
  profileIcon: 'school',
  profileColor: '#5B4BDB',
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
    `SELECT s.id, s.name, s.color, s.icon,
       (SELECT COUNT(*) FROM cards c WHERE c.subject_id = s.id) AS cardCount,
       (SELECT COUNT(*) FROM notes n WHERE n.subject_id = s.id) AS noteCount,
       (SELECT COUNT(*) FROM topics t WHERE t.subject_id = s.id) AS topicCount,
       (SELECT COUNT(*) FROM cards c WHERE c.subject_id = s.id AND c.state != 'new' AND c.due <= ?) AS dueCount,
       (SELECT COUNT(*) FROM cards c WHERE c.subject_id = s.id AND c.state = 'new') AS newCount
     FROM subjects s
     ORDER BY s.name COLLATE NOCASE`,
    endOfDay(now),
  );
}

export function getSubject(db: SQLiteDatabase, id: number) {
  return db.getFirstAsync<Subject>('SELECT id, name, color, icon FROM subjects WHERE id = ?', id);
}

export async function saveSubject(db: SQLiteDatabase, s: { id?: number; name: string; color: string; icon: string }) {
  if (s.id) {
    await db.runAsync('UPDATE subjects SET name = ?, color = ?, icon = ? WHERE id = ?', s.name, s.color, s.icon, s.id);
    return s.id;
  }
  const r = await db.runAsync(
    'INSERT INTO subjects (name, color, icon, created_at) VALUES (?, ?, ?, ?)',
    s.name,
    s.color,
    s.icon,
    Date.now(),
  );
  return r.lastInsertRowId;
}

async function documentFiles(db: SQLiteDatabase, column: 'subject_id' | 'topic_id', id: number) {
  const rows = await db.getAllAsync<{ fileName: string }>(
    `SELECT file_name AS fileName FROM documents WHERE ${column} = ?`,
    id,
  );
  return rows.map((r) => r.fileName);
}

/** Borra la asignatura con todo su contenido. Devuelve los archivos PDF que hay que borrar del disco. */
export async function deleteSubject(db: SQLiteDatabase, id: number) {
  const files = await documentFiles(db, 'subject_id', id);
  await db.runAsync('DELETE FROM subjects WHERE id = ?', id);
  return files;
}

// ---------- Temas ----------

export function listTopics(db: SQLiteDatabase, subjectId: number) {
  return db.getAllAsync<TopicWithCounts>(
    `SELECT t.id, t.subject_id AS subjectId, t.name,
       (SELECT COUNT(*) FROM notes n WHERE n.topic_id = t.id) AS noteCount,
       (SELECT COUNT(*) FROM cards c WHERE c.topic_id = t.id) AS cardCount,
       (SELECT COUNT(*) FROM documents d WHERE d.topic_id = t.id) AS documentCount
     FROM topics t WHERE t.subject_id = ? ORDER BY t.position, t.id`,
    subjectId,
  );
}

export function getTopic(db: SQLiteDatabase, id: number) {
  return db.getFirstAsync<Topic>('SELECT id, subject_id AS subjectId, name FROM topics WHERE id = ?', id);
}

export async function saveTopic(db: SQLiteDatabase, t: { id?: number; subjectId: number; name: string }) {
  if (t.id) {
    await db.runAsync('UPDATE topics SET name = ? WHERE id = ?', t.name, t.id);
    return t.id;
  }
  const last = await db.getFirstAsync<{ p: number | null }>(
    'SELECT MAX(position) AS p FROM topics WHERE subject_id = ?',
    t.subjectId,
  );
  const r = await db.runAsync(
    'INSERT INTO topics (subject_id, name, position, created_at) VALUES (?, ?, ?, ?)',
    t.subjectId,
    t.name,
    (last?.p ?? 0) + 1,
    Date.now(),
  );
  return r.lastInsertRowId;
}

/** Borra el tema con sus notas, tarjetas y PDFs. Devuelve los archivos que hay que borrar del disco. */
export async function deleteTopic(db: SQLiteDatabase, id: number) {
  const files = await documentFiles(db, 'topic_id', id);
  await db.runAsync('DELETE FROM topics WHERE id = ?', id);
  return files;
}

// ---------- Apuntes ----------

const NOTE_COLUMNS = 'id, subject_id AS subjectId, topic_id AS topicId, title, body, updated_at AS updatedAt';

/** Apuntes de una asignatura: los de un tema, o los generales (`topicId` null). */
export function listNotes(db: SQLiteDatabase, subjectId: number, topicId: number | null, search = '') {
  const like = `%${search.trim()}%`;
  return db.getAllAsync<Note>(
    `SELECT ${NOTE_COLUMNS} FROM notes
     WHERE subject_id = ? AND topic_id IS ? AND (title LIKE ? OR body LIKE ?)
     ORDER BY updated_at DESC`,
    subjectId,
    topicId,
    like,
    like,
  );
}

export function getNote(db: SQLiteDatabase, id: number) {
  return db.getFirstAsync<Note>(`SELECT ${NOTE_COLUMNS} FROM notes WHERE id = ?`, id);
}

export async function saveNote(
  db: SQLiteDatabase,
  n: { id?: number; subjectId: number; topicId: number | null; title: string; body: string },
) {
  const now = Date.now();
  if (n.id) {
    await db.runAsync(
      'UPDATE notes SET title = ?, body = ?, topic_id = ?, updated_at = ? WHERE id = ?',
      n.title,
      n.body,
      n.topicId,
      now,
      n.id,
    );
    return n.id;
  }
  const r = await db.runAsync(
    'INSERT INTO notes (subject_id, topic_id, title, body, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    n.subjectId,
    n.topicId,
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

const CARD_COLUMNS = `id, subject_id AS subjectId, topic_id AS topicId, front, back, state, ease,
  interval_days AS intervalDays, reps, lapses, step, due`;

/** Tarjetas de una asignatura: las de un tema, o las generales (`topicId` null). */
export function listCards(db: SQLiteDatabase, subjectId: number, topicId: number | null) {
  return db.getAllAsync<Card>(
    `SELECT ${CARD_COLUMNS} FROM cards WHERE subject_id = ? AND topic_id IS ? ORDER BY created_at DESC`,
    subjectId,
    topicId,
  );
}

export function getCard(db: SQLiteDatabase, id: number) {
  return db.getFirstAsync<Card>(`SELECT ${CARD_COLUMNS} FROM cards WHERE id = ?`, id);
}

export async function saveCard(
  db: SQLiteDatabase,
  c: { id?: number; subjectId: number; topicId: number | null; front: string; back: string },
) {
  if (c.id) {
    await db.runAsync('UPDATE cards SET front = ?, back = ?, topic_id = ? WHERE id = ?', c.front, c.back, c.topicId, c.id);
    return c.id;
  }
  const now = Date.now();
  const s = newCardSrs(now);
  const r = await db.runAsync(
    `INSERT INTO cards (subject_id, topic_id, front, back, state, ease, interval_days, reps, lapses, step, due, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    c.subjectId,
    c.topicId,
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

// ---------- Documentos PDF ----------

const DOCUMENT_COLUMNS = `id, subject_id AS subjectId, topic_id AS topicId, name, file_name AS fileName,
  size, created_at AS createdAt`;

export function listDocuments(db: SQLiteDatabase, subjectId: number, topicId: number | null) {
  return db.getAllAsync<DocumentRow>(
    `SELECT ${DOCUMENT_COLUMNS} FROM documents WHERE subject_id = ? AND topic_id IS ? ORDER BY created_at DESC`,
    subjectId,
    topicId,
  );
}

export async function addDocument(
  db: SQLiteDatabase,
  d: { subjectId: number; topicId: number | null; name: string; fileName: string; size: number },
) {
  await db.runAsync(
    'INSERT INTO documents (subject_id, topic_id, name, file_name, size, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    d.subjectId,
    d.topicId,
    d.name,
    d.fileName,
    d.size,
    Date.now(),
  );
}

export async function deleteDocument(db: SQLiteDatabase, id: number) {
  await db.runAsync('DELETE FROM documents WHERE id = ?', id);
}

// ---------- Repaso ----------

/** Cuántas tarjetas nuevas se han empezado hoy (el límite diario es global). */
async function newIntroducedToday(db: SQLiteDatabase, now: number) {
  const row = await db.getFirstAsync<{ n: number }>(
    `SELECT COUNT(DISTINCT card_id) AS n FROM reviews WHERE prev_state = 'new' AND reviewed_at >= ?`,
    startOfDay(now),
  );
  return row?.n ?? 0;
}

async function remainingNewToday(db: SQLiteDatabase, now: number) {
  const { newPerDay } = await getSettings(db);
  return Math.max(0, newPerDay - (await newIntroducedToday(db, now)));
}

/** Tarjetas para repasar ahora en el ámbito dado: primero las pendientes, después las nuevas hasta el límite. */
export async function getReviewQueue(db: SQLiteDatabase, scope: Scope, now = Date.now()) {
  const f = scopeFilter(scope);
  const due = await db.getAllAsync<Card>(
    `SELECT ${CARD_COLUMNS} FROM cards WHERE state != 'new' AND due <= ? ${f.sql} ORDER BY due`,
    endOfDay(now),
    ...f.args,
  );
  const fresh = await db.getAllAsync<Card>(
    `SELECT ${CARD_COLUMNS} FROM cards WHERE state = 'new' ${f.sql} ORDER BY created_at LIMIT ?`,
    ...f.args,
    await remainingNewToday(db, now),
  );
  return [...due, ...fresh];
}

/** Cuántas tarjetas hay para repasar ahora en el ámbito dado. */
export async function countReviewable(db: SQLiteDatabase, scope: Scope = {}, now = Date.now()) {
  const f = scopeFilter(scope);
  const row = await db.getFirstAsync<{ due: number; fresh: number }>(
    `SELECT SUM(state != 'new' AND due <= ?) AS due, SUM(state = 'new') AS fresh FROM cards WHERE 1 ${f.sql}`,
    endOfDay(now),
    ...f.args,
  );
  return (row?.due ?? 0) + Math.min(row?.fresh ?? 0, await remainingNewToday(db, now));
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

export async function sessionsToday(db: SQLiteDatabase, now = Date.now()) {
  const row = await db.getFirstAsync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM study_sessions WHERE started_at >= ?',
    startOfDay(now),
  );
  return row?.n ?? 0;
}

// ---------- Estadísticas ----------

const LOCAL_DAY = (col: string) => `date(${col} / 1000, 'unixepoch', 'localtime')`;

async function activeDays(db: SQLiteDatabase) {
  const rows = await db.getAllAsync<{ day: string }>(
    `SELECT DISTINCT ${LOCAL_DAY('reviewed_at')} AS day FROM reviews
     UNION SELECT DISTINCT ${LOCAL_DAY('started_at')} AS day FROM study_sessions`,
  );
  return rows.map((r) => r.day);
}

export async function getStreak(db: SQLiteDatabase, now = Date.now()) {
  return computeStreak(await activeDays(db), now);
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

/** Totales para el perfil y los logros. */
export async function getProfileStats(db: SQLiteDatabase, now = Date.now()) {
  const row = await db.getFirstAsync<{
    studySec: number | null;
    longestSec: number | null;
    sessions: number;
    reviews: number;
    cards: number;
    mastered: number;
    subjects: number;
    topics: number;
    notes: number;
    documents: number;
  }>(
    `SELECT
       (SELECT SUM(duration_sec) FROM study_sessions) AS studySec,
       (SELECT MAX(duration_sec) FROM study_sessions) AS longestSec,
       (SELECT COUNT(*) FROM study_sessions) AS sessions,
       (SELECT COUNT(*) FROM reviews) AS reviews,
       (SELECT COUNT(*) FROM cards) AS cards,
       (SELECT COUNT(*) FROM cards WHERE state = 'review' AND interval_days >= ?) AS mastered,
       (SELECT COUNT(*) FROM subjects) AS subjects,
       (SELECT COUNT(*) FROM topics) AS topics,
       (SELECT COUNT(*) FROM notes) AS notes,
       (SELECT COUNT(*) FROM documents) AS documents`,
    MASTERED_INTERVAL,
  );
  const days = await activeDays(db);
  const streak = computeStreak(days, now);
  return {
    studyMinutes: Math.round((row?.studySec ?? 0) / 60),
    longestSessionMinutes: Math.floor((row?.longestSec ?? 0) / 60),
    sessions: row?.sessions ?? 0,
    reviews: row?.reviews ?? 0,
    cards: row?.cards ?? 0,
    mastered: row?.mastered ?? 0,
    subjects: row?.subjects ?? 0,
    topics: row?.topics ?? 0,
    notes: row?.notes ?? 0,
    documents: row?.documents ?? 0,
    activeDays: days.length,
    currentStreak: streak.current,
    bestStreak: streak.best,
  };
}
export type ProfileStats = Awaited<ReturnType<typeof getProfileStats>>;
