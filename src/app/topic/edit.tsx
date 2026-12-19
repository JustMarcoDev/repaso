import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { Button, Screen, TextField } from '@/components/ui';
import { deleteTopic, getTopic, saveTopic } from '@/db/repo';
import { deleteFiles } from '@/lib/files';

export default function EditTopicScreen() {
  const params = useLocalSearchParams<{ id?: string; subjectId: string }>();
  const id = params.id ? Number(params.id) : undefined;
  const subjectId = Number(params.subjectId);
  const db = useSQLiteContext();
  const [name, setName] = useState('');

  useEffect(() => {
    if (!id) return;
    getTopic(db, id).then((t) => t && setName(t.name));
  }, [db, id]);

  const save = async () => {
    const newId = await saveTopic(db, { id, subjectId, name: name.trim() });
    if (id) router.back();
    else router.replace({ pathname: '/topic/[id]', params: { id: newId } });
  };

  const remove = () =>
    Alert.alert('¿Borrar tema?', `Se borrarán "${name}" y todos sus PDFs, notas y tarjetas. No se puede deshacer.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar',
        style: 'destructive',
        onPress: async () => {
          deleteFiles(await deleteTopic(db, id!));
          router.dismissTo({ pathname: '/subject/[id]', params: { id: subjectId } });
        },
      },
    ]);

  return (
    <Screen>
      <TextField
        label="Nombre del tema o bloque"
        placeholder="Ej.: Tema 3 · La Revolución Francesa"
        value={name}
        onChangeText={setName}
        autoFocus={!id}
        maxLength={60}
      />
      <Button title="Guardar" icon="check" disabled={!name.trim()} onPress={save} />
      {id ? <Button title="Borrar tema" icon="trash-can-outline" variant="danger" onPress={remove} /> : null}
    </Screen>
  );
}
