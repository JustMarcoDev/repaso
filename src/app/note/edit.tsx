import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';

import { topicParam, TopicSelect } from '@/components/topic-select';
import { Button, Screen, TextField } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { deleteNote, getNote, saveNote } from '@/db/repo';

export default function EditNoteScreen() {
  const params = useLocalSearchParams<{ id?: string; subjectId: string; topicId?: string }>();
  const id = params.id ? Number(params.id) : undefined;
  const subjectId = Number(params.subjectId);
  const db = useSQLiteContext();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [topicId, setTopicId] = useState(topicParam(params.topicId));

  useEffect(() => {
    if (!id) return;
    getNote(db, id).then((n) => {
      if (n) {
        setTitle(n.title);
        setBody(n.body);
        setTopicId(n.topicId);
      }
    });
  }, [db, id]);

  const canSave = title.trim() !== '' || body.trim() !== '';

  const save = async () => {
    await saveNote(db, { id, subjectId, topicId, title: title.trim(), body });
    router.back();
  };

  const remove = () => {
    Alert.alert('¿Borrar nota?', 'No se puede deshacer.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar',
        style: 'destructive',
        onPress: async () => {
          await deleteNote(db, id!);
          router.back();
        },
      },
    ]);
  };

  return (
    <Screen>
      <TopicSelect subjectId={subjectId} value={topicId} onChange={setTopicId} />
      <TextField label="Título" placeholder="Ej.: Causas de la Revolución" value={title} onChangeText={setTitle} />
      <TextField
        label="Contenido"
        placeholder="Escribe tus notas aquí…"
        value={body}
        onChangeText={setBody}
        multiline
        style={{ minHeight: 320 }}
        autoFocus={!id}
      />
      <View style={{ gap: Spacing.two }}>
        <Button title="Guardar" icon="check" disabled={!canSave} onPress={save} />
        {id ? <Button title="Borrar nota" icon="trash-can-outline" variant="danger" onPress={remove} /> : null}
      </View>
    </Screen>
  );
}
