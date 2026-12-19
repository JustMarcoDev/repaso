import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, SlideInRight } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Button, Card, EmptyState, Screen } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { getReviewQueue, recordReview, type Card as CardRow, type Scope } from '@/db/repo';
import { useTheme } from '@/hooks/use-theme';
import { clock } from '@/lib/clock';
import { formatInterval, GRADES, previewIntervals, type Grade } from '@/lib/srs';

const LABELS: Record<Grade, string> = { again: 'Otra vez', hard: 'Difícil', good: 'Bien', easy: 'Fácil' };
/** Las tarjetas en aprendizaje que vuelven antes de este margen se repiten en la misma sesión. */
const REQUEUE_WINDOW_MS = 20 * 60_000;

export default function ReviewScreen() {
  const params = useLocalSearchParams<{ subjectId?: string; topicId?: string }>();
  const db = useSQLiteContext();
  const theme = useTheme();

  const [queue, setQueue] = useState<CardRow[] | null>(null);
  /** Instante en que se mostró la respuesta (null = aún oculta). */
  const [revealedAt, setRevealedAt] = useState<number | null>(null);
  const showBack = revealedAt !== null;
  const reveal = () => setRevealedAt(clock());
  const [stats, setStats] = useState({ answers: 0, correct: 0, cards: new Set<number>() });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const scope: Scope = params.topicId
      ? { topicId: Number(params.topicId) }
      : params.subjectId
        ? { subjectId: Number(params.subjectId) }
        : {};
    getReviewQueue(db, scope).then(setQueue);
  }, [db, params.subjectId, params.topicId]);

  if (!queue) return null;
  const card = queue[0];

  if (!card) {
    const reviewed = stats.cards.size;
    const pct = stats.answers ? Math.round((stats.correct / stats.answers) * 100) : 0;
    return (
      <Screen>
        <Card>
          <EmptyState
            icon={reviewed ? 'party-popper' : 'check-all'}
            title={reviewed ? '¡Sesión completada!' : 'No hay nada que repasar'}
            text={
              reviewed
                ? `Has repasado ${reviewed} ${reviewed === 1 ? 'tarjeta' : 'tarjetas'} y acertado el ${pct} % de las respuestas.`
                : 'Vuelve más tarde o añade tarjetas nuevas.'
            }
            action={<Button title="Volver" onPress={() => router.back()} />}
          />
        </Card>
      </Screen>
    );
  }

  const answer = async (grade: Grade) => {
    if (busy) return;
    setBusy(true);
    const now = clock();
    const updated = await recordReview(db, card, grade, now);
    const rest = queue.slice(1);
    const comesBackSoon = updated.state === 'learning' && updated.due - now <= REQUEUE_WINDOW_MS;
    setQueue(comesBackSoon ? [...rest, updated] : rest);
    setStats((s) => ({
      answers: s.answers + 1,
      correct: s.correct + (grade === 'again' ? 0 : 1),
      cards: new Set(s.cards).add(card.id),
    }));
    setRevealedAt(null);
    setBusy(false);
  };

  const preview = revealedAt === null ? null : previewIntervals(card, revealedAt);

  return (
    <Screen scroll={false}>
      <View style={styles.progress}>
        <ThemedText type="small" themeColor="textSecondary">
          Quedan {queue.length}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {card.state === 'new' ? 'Tarjeta nueva' : card.state === 'learning' ? 'Aprendiendo' : 'Repaso'}
        </ThemedText>
      </View>

      <Animated.View
        key={`${card.id}-${stats.answers}`}
        entering={SlideInRight.duration(260)}
        style={{ flex: 1 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityHint={showBack ? undefined : 'Muestra la respuesta'}
        disabled={showBack}
        onPress={reveal}
        style={[styles.flashcard, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
        <ThemedText type="subtitle" style={styles.cardText}>
          {card.front}
        </ThemedText>
        {showBack && (
          <Animated.View entering={FadeInDown.duration(220)} style={{ gap: Spacing.three }}>
            <View style={[styles.divider, { backgroundColor: theme.border }]} />
            <ThemedText type="heading" style={[styles.cardText, { fontWeight: 500 }]}>
              {card.back}
            </ThemedText>
          </Animated.View>
        )}
        {!showBack && (
          <ThemedText type="small" themeColor="textSecondary" style={styles.cardText}>
            Toca la tarjeta para ver la respuesta
          </ThemedText>
        )}
      </Pressable>
      </Animated.View>

      {preview ? (
        <Animated.View entering={FadeIn.duration(180)} style={styles.grades}>
          {GRADES.map((g) => (
            <Pressable
              key={g}
              accessibilityRole="button"
              accessibilityLabel={`${LABELS[g]}, vuelve en ${formatInterval(preview[g])}`}
              disabled={busy}
              onPress={() => answer(g)}
              style={({ pressed }) => [
                styles.grade,
                { backgroundColor: theme[g] + '1F', borderColor: theme[g], opacity: pressed ? 0.7 : 1 },
              ]}>
              <ThemedText type="smallBold" style={{ color: theme[g] }}>
                {LABELS[g]}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 12 }}>
                {formatInterval(preview[g])}
              </ThemedText>
            </Pressable>
          ))}
        </Animated.View>
      ) : (
        <Button title="Mostrar respuesta" icon="eye-outline" onPress={reveal} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  progress: { flexDirection: 'row', justifyContent: 'space-between' },
  flashcard: {
    flex: 1,
    minHeight: 280,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.four,
    justifyContent: 'center',
    gap: Spacing.three,
  },
  cardText: { textAlign: 'center' },
  divider: { height: 1, marginHorizontal: Spacing.four },
  grades: { flexDirection: 'row', gap: Spacing.two },
  grade: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.three,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    gap: 2,
  },
});
