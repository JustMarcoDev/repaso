import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Alert, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button, Screen, TextField } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { deleteCard, getCard, saveCard } from '@/db/repo';

export default function EditCardScreen() {
  const params = useLocalSearchParams<{ id?: string; subjectId: string }>();
  const id = params.id ? Number(params.id) : undefined;
  const subjectId = Number(params.subjectId);
  const db = useSQLiteContext();
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [added, setAdded] = useState(0);
  const frontRef = useRef<ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    if (!id) return;
    getCard(db, id).then((c) => {
      if (c) {
        setFront(c.front);
        setBack(c.back);
      }
    });
  }, [db, id]);

  const canSave = front.trim() !== '' && back.trim() !== '';

  const save = async (another: boolean) => {
    await saveCard(db, { id, subjectId, front: front.trim(), back: back.trim() });
    if (another) {
      setFront('');
      setBack('');
      setAdded((n) => n + 1);
      frontRef.current?.focus();
    } else {
      router.back();
    }
  };

  const remove = () => {
    Alert.alert('¿Borrar tarjeta?', 'Se perderá también su historial de repasos.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar',
        style: 'destructive',
        onPress: async () => {
          await deleteCard(db, id!);
          router.back();
        },
      },
    ]);
  };

  return (
    <Screen>
      <TextField
        ref={frontRef}
        label="Anverso (pregunta)"
        placeholder="¿En qué año empezó la Revolución Francesa?"
        value={front}
        onChangeText={setFront}
        multiline
        style={{ minHeight: 100 }}
        autoFocus={!id}
      />
      <TextField
        label="Reverso (respuesta)"
        placeholder="1789"
        value={back}
        onChangeText={setBack}
        multiline
        style={{ minHeight: 100 }}
      />

      {added > 0 && (
        <ThemedText type="small" themeColor="textSecondary">
          ✓ {added} {added === 1 ? 'tarjeta añadida' : 'tarjetas añadidas'}
        </ThemedText>
      )}

      <View style={{ gap: Spacing.two }}>
        {id ? (
          <>
            <Button title="Guardar" disabled={!canSave} onPress={() => save(false)} />
            <Button title="Borrar tarjeta" variant="danger" onPress={remove} />
          </>
        ) : (
          <>
            <Button title="Guardar y añadir otra" disabled={!canSave} onPress={() => save(true)} />
            <Button title="Guardar y cerrar" variant="secondary" disabled={!canSave} onPress={() => save(false)} />
          </>
        )}
      </View>
    </Screen>
  );
}
