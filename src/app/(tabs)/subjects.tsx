import { router } from 'expo-router';

import { IconBadge } from '@/components/icon';
import { Badge, Button, EmptyState, ListRow, Screen, TabHeader } from '@/components/ui';
import { listSubjects } from '@/db/repo';
import { useFocusQuery } from '@/hooks/use-focus-query';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default function SubjectsScreen() {
  const { data: subjects } = useFocusQuery((db) => listSubjects(db));

  return (
    <Screen tab>
      <TabHeader
        title="Asignaturas"
        right={<Button title="Nueva" icon="plus" variant="secondary" onPress={() => router.push('/subject/edit')} />}
      />

      {subjects?.length === 0 && (
        <EmptyState
          icon="bookshelf"
          title="Aún no tienes asignaturas"
          text="Crea una para empezar a guardar temas, PDFs, notas y tarjetas."
        />
      )}

      {subjects?.map((s, i) => (
        <ListRow
          key={s.id}
          index={i}
          title={s.name}
          subtitle={[
            s.topicCount > 0 ? plural(s.topicCount, 'tema', 'temas') : null,
            plural(s.noteCount, 'nota', 'notas'),
            plural(s.cardCount, 'tarjeta', 'tarjetas'),
          ]
            .filter(Boolean)
            .join(' · ')}
          left={<IconBadge name={s.icon} color={s.color} />}
          right={s.dueCount > 0 ? <Badge label={`${s.dueCount} hoy`} color={s.color} /> : undefined}
          onPress={() => router.push({ pathname: '/subject/[id]', params: { id: s.id } })}
        />
      ))}
    </Screen>
  );
}
