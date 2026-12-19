/** Logros del perfil: se calculan a partir de los totales, no se guardan. */

export interface AchievementStats {
  studyMinutes: number;
  /** Duración de la sesión de estudio más larga. */
  longestSessionMinutes: number;
  sessions: number;
  reviews: number;
  cards: number;
  mastered: number;
  subjects: number;
  topics: number;
  notes: number;
  documents: number;
  activeDays: number;
  currentStreak: number;
  bestStreak: number;
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  /** Nombre de icono de MaterialCommunityIcons. */
  icon: string;
  goal: number;
  value: (s: AchievementStats) => number;
}

const a = (
  id: string,
  title: string,
  description: string,
  icon: string,
  goal: number,
  value: (s: AchievementStats) => number,
): Achievement => ({ id, title, description, icon, goal, value });

export const ACHIEVEMENTS: Achievement[] = [
  a('first-subject', 'Primer paso', 'Crea tu primera asignatura', 'flag-checkered', 1, (s) => s.subjects),
  a('first-card', 'Primera tarjeta', 'Crea tu primera flashcard', 'cards-outline', 1, (s) => s.cards),
  a('cards-50', 'Coleccionista', 'Crea 50 tarjetas', 'cards', 50, (s) => s.cards),
  a('cards-500', 'Biblioteca andante', 'Crea 500 tarjetas', 'bookshelf', 500, (s) => s.cards),
  a('reviews-100', 'Repasador', 'Responde 100 repasos', 'repeat', 100, (s) => s.reviews),
  a('reviews-1000', 'Máquina de repasar', 'Responde 1000 repasos', 'lightning-bolt', 1000, (s) => s.reviews),
  a('mastered-25', 'Memoria de elefante', 'Domina 25 tarjetas', 'brain', 25, (s) => s.mastered),
  a('streak-3', 'En racha', '3 días seguidos estudiando', 'fire', 3, (s) => s.bestStreak),
  a('streak-7', 'Semana perfecta', '7 días seguidos estudiando', 'fire-circle', 7, (s) => s.bestStreak),
  a('streak-30', 'Imparable', '30 días seguidos estudiando', 'crown', 30, (s) => s.bestStreak),
  a('hours-1', 'Primera hora', 'Estudia 1 hora con el temporizador', 'timer-outline', 60, (s) => s.studyMinutes),
  a('hours-10', 'Concentración', 'Estudia 10 horas', 'timer-sand', 600, (s) => s.studyMinutes),
  a('hours-50', 'Maratoniano', 'Estudia 50 horas', 'medal', 3000, (s) => s.studyMinutes),
  a('topics-5', 'Organizado', 'Crea 5 temas', 'folder-multiple-outline', 5, (s) => s.topics),
  a('first-pdf', 'Digitalizado', 'Sube tu primer PDF', 'file-pdf-box', 1, (s) => s.documents),
  a('subjects-5', 'Multidisciplinar', 'Ten 5 asignaturas', 'school-outline', 5, (s) => s.subjects),
  a('notes-10', 'Apuntes al día', 'Escribe 10 notas', 'notebook-edit-outline', 10, (s) => s.notes),
  a('sessions-25', 'Constancia', 'Completa 25 sesiones de estudio', 'calendar-check', 25, (s) => s.sessions),
  a('long-session', 'Sesión maratón', 'Estudia 2 horas seguidas en una sesión', 'run-fast', 120, (s) => s.longestSessionMinutes),
];

export function computeAchievements(stats: AchievementStats) {
  return ACHIEVEMENTS.map((ach) => {
    const value = ach.value(stats);
    return {
      id: ach.id,
      title: ach.title,
      description: ach.description,
      icon: ach.icon,
      goal: ach.goal,
      value: Math.min(value, ach.goal),
      progress: Math.min(1, value / ach.goal),
      unlocked: value >= ach.goal,
    };
  });
}
