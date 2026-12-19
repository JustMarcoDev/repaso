import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ChipSelect } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { listTopics, type Topic } from '@/db/repo';

/** Elige el tema de una nota o tarjeta ("General" = sin tema). No se muestra si la asignatura no tiene temas. */
export function TopicSelect({
  subjectId,
  value,
  onChange,
}: {
  subjectId: number;
  value: number | null;
  onChange: (topicId: number | null) => void;
}) {
  const db = useSQLiteContext();
  const [topics, setTopics] = useState<Topic[]>([]);

  useEffect(() => {
    listTopics(db, subjectId).then(setTopics);
  }, [db, subjectId]);

  if (topics.length === 0) return null;
  return (
    <View style={{ gap: Spacing.one }}>
      <ThemedText type="caption" themeColor="textSecondary">
        Tema
      </ThemedText>
      <ChipSelect<number | null>
        value={value}
        onChange={onChange}
        options={[
          { value: null, label: 'General', icon: 'tray' },
          ...topics.map((t) => ({ value: t.id, label: t.name, icon: 'folder-outline' })),
        ]}
      />
    </View>
  );
}

/** Lee el parámetro de ruta `topicId` (puede no venir). */
export function topicParam(raw: string | undefined): number | null {
  return raw ? Number(raw) : null;
}
