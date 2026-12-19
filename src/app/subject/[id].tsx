import { router, Stack, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { ContentPanel } from '@/components/content-panel';
import { IconBadge } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Button, EmptyState, ListRow, Screen, SectionHeader } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { countReviewable, getSubject, listTopics } from '@/db/repo';
import { useFocusQuery } from '@/hooks/use-focus-query';

export default function SubjectScreen() {
  const id = Number(useLocalSearchParams<{ id: string }>().id);

  const { data } = useFocusQuery(
    async (db) => ({
      subject: await getSubject(db, id),
      topics: await listTopics(db, id),
      reviewable: await countReviewable(db, { subjectId: id }),
    }),
    [id],
  );

  if (!data) return null;
  if (!data.subject) {
    return (
      <Screen>
        <EmptyState icon="help-circle-outline" title="Esta asignatura ya no existe" text="" />
      </Screen>
    );
  }
  const { subject, topics, reviewable } = data;

  return (
    <Screen>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Button
              title="Editar"
              icon="pencil-outline"
              variant="ghost"
              style={{ minHeight: 36, paddingHorizontal: Spacing.two }}
              onPress={() => router.push({ pathname: '/subject/edit', params: { id } })}
            />
          ),
        }}
      />

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.three }}>
        <IconBadge name={subject.icon} color={subject.color} size={56} solid />
        <ThemedText type="title" style={{ flex: 1 }} numberOfLines={2}>
          {subject.name}
        </ThemedText>
      </View>

      <Button
        title={reviewable > 0 ? `Repasar asignatura (${reviewable})` : 'Nada que repasar hoy'}
        icon="play"
        disabled={reviewable === 0}
        onPress={() => router.push({ pathname: '/review', params: { subjectId: id } })}
      />

      <SectionHeader
        title="Temas"
        action={{ label: 'Tema', onPress: () => router.push({ pathname: '/topic/edit', params: { subjectId: id } }) }}
      />
      {topics.length === 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          Opcional: organiza la asignatura en temas o bloques, cada uno con sus PDFs, notas y tarjetas.
        </ThemedText>
      ) : (
        topics.map((t, i) => (
          <ListRow
            key={t.id}
            index={i}
            title={t.name}
            subtitle={`${t.documentCount} PDF · ${t.noteCount} notas · ${t.cardCount} tarjetas`}
            left={<IconBadge name="folder-outline" color={subject.color} size={40} />}
            onPress={() => router.push({ pathname: '/topic/[id]', params: { id: t.id } })}
          />
        ))
      )}

      <SectionHeader title={topics.length > 0 ? 'General (sin tema)' : 'Contenido'} />
      <ContentPanel subjectId={id} topicId={null} />
    </Screen>
  );
}
