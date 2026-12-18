import { router } from 'expo-router';
import { View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Badge, Button, ColorDot, EmptyState, ListRow, Screen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { listSubjects } from '@/db/repo';
import { useFocusQuery } from '@/hooks/use-focus-query';

export default function SubjectsScreen() {
  const { data: subjects } = useFocusQuery((db) => listSubjects(db));

  return (
    <Screen tab>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingTop: Spacing.two }}>
        <ThemedText type="title" style={{ flex: 1 }}>
          Asignaturas
        </ThemedText>
        <Button title="+ Nueva" variant="secondary" onPress={() => router.push('/subject/edit')} />
      </View>

      {subjects?.length === 0 && (
        <EmptyState
          emoji="🗂️"
          title="Aún no tienes asignaturas"
          text="Crea una para empezar a guardar apuntes y tarjetas."
        />
      )}

      {subjects?.map((s) => (
        <ListRow
          key={s.id}
          title={s.name}
          subtitle={`${s.noteCount} ${s.noteCount === 1 ? 'apunte' : 'apuntes'} · ${s.cardCount} ${
            s.cardCount === 1 ? 'tarjeta' : 'tarjetas'
          }`}
          left={<ColorDot color={s.color} size={18} />}
          right={s.dueCount > 0 ? <Badge label={`${s.dueCount} hoy`} color={s.color} /> : undefined}
          onPress={() => router.push({ pathname: '/subject/[id]', params: { id: s.id } })}
        />
      ))}
    </Screen>
  );
}
