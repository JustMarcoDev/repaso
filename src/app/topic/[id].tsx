import { router, Stack, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { ContentPanel } from '@/components/content-panel';
import { IconBadge } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Button, EmptyState, Screen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { countReviewable, getSubject, getTopic } from '@/db/repo';
import { useFocusQuery } from '@/hooks/use-focus-query';

export default function TopicScreen() {
  const id = Number(useLocalSearchParams<{ id: string }>().id);

  const { data } = useFocusQuery(
    async (db) => {
      const topic = await getTopic(db, id);
      return {
        topic,
        subject: topic ? await getSubject(db, topic.subjectId) : null,
        reviewable: await countReviewable(db, { topicId: id }),
      };
    },
    [id],
  );

  if (!data) return null;
  if (!data.topic || !data.subject) {
    return (
      <Screen>
        <EmptyState icon="help-circle-outline" title="Este tema ya no existe" text="" />
      </Screen>
    );
  }
  const { topic, subject, reviewable } = data;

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
              onPress={() => router.push({ pathname: '/topic/edit', params: { subjectId: subject.id, id } })}
            />
          ),
        }}
      />

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.three }}>
        <IconBadge name="folder-outline" color={subject.color} size={52} />
        <View style={{ flex: 1 }}>
          <ThemedText type="small" themeColor="textSecondary">
            {subject.name}
          </ThemedText>
          <ThemedText type="subtitle" numberOfLines={2}>
            {topic.name}
          </ThemedText>
        </View>
      </View>

      <Button
        title={reviewable > 0 ? `Repasar tema (${reviewable})` : 'Nada que repasar hoy'}
        icon="play"
        disabled={reviewable === 0}
        onPress={() => router.push({ pathname: '/review', params: { topicId: id } })}
      />

      <ContentPanel subjectId={subject.id} topicId={id} />
    </Screen>
  );
}
