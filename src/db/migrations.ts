import type { SQLiteDatabase } from 'expo-sqlite';

/**
 * Migraciones versionadas con `PRAGMA user_version`.
 * Para cambiar el esquema en una versión futura: añade una función al final de
 * MIGRATIONS (nunca edites una ya publicada).
 */
const MIGRATIONS: ((db: SQLiteDatabase) => Promise<void>)[] = [
  // v1: esquema inicial
  async (db) => {
    await db.execAsync(`
      CREATE TABLE subjects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        color TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE notes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        body TEXT NOT NULL DEFAULT '',
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX idx_notes_subject ON notes(subject_id);

      CREATE TABLE cards (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
        front TEXT NOT NULL,
        back TEXT NOT NULL,
        state TEXT NOT NULL DEFAULT 'new',
        ease REAL NOT NULL,
        interval_days REAL NOT NULL DEFAULT 0,
        reps INTEGER NOT NULL DEFAULT 0,
        lapses INTEGER NOT NULL DEFAULT 0,
        step INTEGER NOT NULL DEFAULT 0,
        due INTEGER NOT NULL,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX idx_cards_subject ON cards(subject_id);
      CREATE INDEX idx_cards_due ON cards(due);

      CREATE TABLE reviews (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        card_id INTEGER NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
        reviewed_at INTEGER NOT NULL,
        grade TEXT NOT NULL,
        prev_state TEXT NOT NULL,
        prev_interval REAL NOT NULL,
        new_interval REAL NOT NULL
      );
      CREATE INDEX idx_reviews_date ON reviews(reviewed_at);

      CREATE TABLE study_sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        subject_id INTEGER REFERENCES subjects(id) ON DELETE CASCADE,
        started_at INTEGER NOT NULL,
        duration_sec INTEGER NOT NULL
      );
      CREATE INDEX idx_sessions_date ON study_sessions(started_at);

      CREATE TABLE settings (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );
    `);
  },

  // v2: icono de asignatura, temas (bloques) y documentos PDF
  async (db) => {
    await db.execAsync(`
      ALTER TABLE subjects ADD COLUMN icon TEXT NOT NULL DEFAULT 'book-open-variant';

      CREATE TABLE topics (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        position INTEGER NOT NULL,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX idx_topics_subject ON topics(subject_id);

      ALTER TABLE notes ADD COLUMN topic_id INTEGER REFERENCES topics(id) ON DELETE CASCADE;
      ALTER TABLE cards ADD COLUMN topic_id INTEGER REFERENCES topics(id) ON DELETE CASCADE;
      CREATE INDEX idx_notes_topic ON notes(topic_id);
      CREATE INDEX idx_cards_topic ON cards(topic_id);

      CREATE TABLE documents (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
        topic_id INTEGER REFERENCES topics(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        file_name TEXT NOT NULL,
        size INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX idx_documents_subject ON documents(subject_id);
      CREATE INDEX idx_documents_topic ON documents(topic_id);
    `);
  },
];

export const DATABASE_VERSION = MIGRATIONS.length;

export async function migrateDbIfNeeded(db: SQLiteDatabase) {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;

  for (let version = current; version < DATABASE_VERSION; version++) {
    await db.withTransactionAsync(async () => {
      await MIGRATIONS[version](db);
      await db.execAsync(`PRAGMA user_version = ${version + 1}`);
    });
  }
}
