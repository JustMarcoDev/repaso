import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Badge, Button, Card, EmptyState, ListRow, Screen, Segmented, TextField } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { getSubject, listCards, listNotes, listSubjects } from '@/db/repo';
import { useFocusQuery } from '@/hooks/use-focus-query';
import { useTheme } from '@/hooks/use-theme';
import { clock } from '@/lib/clock';
import { formatInterval, isMastered } from '@/lib/srs';

type Tab = 'notes' | 'cards';

export default function SubjectScreen() {
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const theme = useTheme();
  const [tab, setTab] = useState<Tab>('cards');
  const [search, setSearch] = useState('');

  const { data } = useFocusQuery(
    async (db) => {
      const subject = await getSubject(db, id);
      const counts = (await listSubjects(db)).find((s) => s.id === id);
      return {
        subject,
        reviewable: (counts?.dueCount ?? 0) + (counts?.newCount ?? 0),
        notes: await listNotes(db, id, search),
        cards: await listCards(db, id),
        now: clock(),
      };
    },
    [id, search],
  );

  if (!data) return null;
  if (!data.subject) {
    return (
      <Screen>
        <EmptyState emoji="🤷" title="Esta asignatura ya no existe" text="" />
      </Screen>
    );
  }
  const { subject, notes, cards, reviewable, now } = data;

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: subject.name,
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              hitSlop={12}
              onPress={() => router.push({ pathname: '/subject/edit', params: { id } })}>
              <ThemedText type="smallBold" style={{ color: theme.primary }}>
                Editar
              </ThemedText>
            </Pressable>
          ),
        }}
      />

      <View style={{ height: 6, borderRadius: 3, backgroundColor: subject.color }} />

      <Segmented<Tab>
        value={tab}
        onChange={setTab}
        options={[
          { value: 'cards', label: `Tarjetas (${cards.length})` },
          { value: 'notes', label: `Apuntes (${notes.length})` },
        ]}
      />

      {tab === 'cards' ? (
        <>
          <View style={{ flexDirection: 'row', gap: Spacing.two }}>
            <Button
              title={reviewable > 0 ? `Repasar (${reviewable})` : 'Nada que repasar'}
              disabled={reviewable === 0}
              style={{ flex: 1 }}
              onPress={() => router.push({ pathname: '/review', params: { subjectId: id } })}
            />
            <Button
              title="+ Tarjeta"
              variant="secondary"
              onPress={() => router.push({ pathname: '/card/edit', params: { subjectId: id } })}
            />
          </View>

          {cards.length === 0 && (
            <EmptyState
              emoji="🃏"
              title="Sin tarjetas todavía"
              text="Escribe una pregunta en el anverso y la respuesta en el reverso."
            />
          )}

          {cards.map((c) => {
            const status =
              c.state === 'new'
                ? { label: 'Nueva', color: theme.easy }
                : c.state === 'learning'
                  ? { label: 'Aprendiendo', color: theme.hard }
                  : isMastered(c)
                    ? { label: 'Dominada', color: theme.good }
                    : { label: `En ${formatInterval(Math.max(0, c.due - now))}`, color: theme.textSecondary };
            return (
              <ListRow
                key={c.id}
                title={c.front}
                subtitle={c.back}
                right={<Badge label={status.label} color={status.color} />}
                onPress={() => router.push({ pathname: '/card/edit', params: { subjectId: id, id: c.id } })}
              />
            );
          })}
        </>
      ) : (
        <>
          <View style={{ flexDirection: 'row', gap: Spacing.two, alignItems: 'flex-end' }}>
            <View style={{ flex: 1 }}>
              <TextField placeholder="Buscar en apuntes…" value={search} onChangeText={setSearch} />
            </View>
            <Button
              title="+ Apunte"
              variant="secondary"
              onPress={() => router.push({ pathname: '/note/edit', params: { subjectId: id } })}
            />
          </View>

          {notes.length === 0 && (
            <Card>
              <EmptyState
                emoji="📝"
                title={search ? 'No hay resultados' : 'Sin apuntes todavía'}
                text={search ? 'Prueba con otra palabra.' : 'Guarda aquí resúmenes, fórmulas o lo que necesites.'}
              />
            </Card>
          )}

          {notes.map((n) => (
            <ListRow
              key={n.id}
              title={n.title || 'Sin título'}
              subtitle={n.body.replace(/\s+/g, ' ').slice(0, 120) || undefined}
              onPress={() => router.push({ pathname: '/note/edit', params: { subjectId: id, id: n.id } })}
            />
          ))}
        </>
      )}
    </Screen>
  );
}
