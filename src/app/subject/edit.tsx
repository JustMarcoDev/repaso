import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button, Screen, TextField } from '@/components/ui';
import { Spacing, SubjectColors } from '@/constants/theme';
import { deleteSubject, getSubject, saveSubject } from '@/db/repo';
import { useTheme } from '@/hooks/use-theme';

export default function EditSubjectScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const id = params.id ? Number(params.id) : undefined;
  const db = useSQLiteContext();
  const theme = useTheme();
  const [name, setName] = useState('');
  const [color, setColor] = useState<string>(SubjectColors[0]);

  useEffect(() => {
    if (!id) return;
    getSubject(db, id).then((s) => {
      if (s) {
        setName(s.name);
        setColor(s.color);
      }
    });
  }, [db, id]);

  const save = async () => {
    const newId = await saveSubject(db, { id, name: name.trim(), color });
    if (id) router.back();
    else router.replace({ pathname: '/subject/[id]', params: { id: newId } });
  };

  const remove = () => {
    Alert.alert(
      '¿Borrar asignatura?',
      `Se borrarán "${name}" y todos sus apuntes, tarjetas e historial. No se puede deshacer.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Borrar',
          style: 'destructive',
          onPress: async () => {
            await deleteSubject(db, id!);
            router.dismissTo('/subjects');
          },
        },
      ],
    );
  };

  return (
    <Screen>
      <TextField
        label="Nombre"
        placeholder="Ej.: Historia, Anatomía, Inglés…"
        value={name}
        onChangeText={setName}
        autoFocus={!id}
        maxLength={40}
      />

      <View style={{ gap: Spacing.two }}>
        <ThemedText type="caption" themeColor="textSecondary">
          Color
        </ThemedText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.three }}>
          {SubjectColors.map((c) => (
            <Pressable
              key={c}
              accessibilityRole="radio"
              accessibilityState={{ selected: c === color }}
              accessibilityLabel={`Color ${c}`}
              onPress={() => setColor(c)}
              style={{
                width: 44,
                height: 44,
                borderRadius: 22,
                backgroundColor: c,
                borderWidth: 3,
                borderColor: c === color ? theme.text : 'transparent',
              }}
            />
          ))}
        </View>
      </View>

      <Button title="Guardar" disabled={!name.trim()} onPress={save} />
      {id ? <Button title="Borrar asignatura" variant="danger" onPress={remove} /> : null}
    </Screen>
  );
}
