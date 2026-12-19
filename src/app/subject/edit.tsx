import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';

import { IconBadge } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Button, Card, ColorPicker, IconPicker, Screen, TextField } from '@/components/ui';
import { SubjectIcons } from '@/constants/icons';
import { Spacing, SubjectColors } from '@/constants/theme';
import { deleteSubject, getSubject, saveSubject } from '@/db/repo';
import { deleteFiles } from '@/lib/files';

export default function EditSubjectScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const id = params.id ? Number(params.id) : undefined;
  const db = useSQLiteContext();
  const [name, setName] = useState('');
  const [color, setColor] = useState<string>(SubjectColors[0]);
  const [icon, setIcon] = useState<string>(SubjectIcons[0]);

  useEffect(() => {
    if (!id) return;
    getSubject(db, id).then((s) => {
      if (s) {
        setName(s.name);
        setColor(s.color);
        setIcon(s.icon);
      }
    });
  }, [db, id]);

  const save = async () => {
    const newId = await saveSubject(db, { id, name: name.trim(), color, icon });
    if (id) router.back();
    else router.replace({ pathname: '/subject/[id]', params: { id: newId } });
  };

  const remove = () => {
    Alert.alert(
      '¿Borrar asignatura?',
      `Se borrarán "${name}" y todos sus temas, PDFs, notas, tarjetas e historial. No se puede deshacer.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Borrar',
          style: 'destructive',
          onPress: async () => {
            deleteFiles(await deleteSubject(db, id!));
            router.dismissTo('/subjects');
          },
        },
      ],
    );
  };

  return (
    <Screen>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.three }}>
        <IconBadge name={icon} color={color} size={56} solid />
        <ThemedText type="heading" style={{ flex: 1 }} numberOfLines={2}>
          {name.trim() || 'Nueva asignatura'}
        </ThemedText>
      </Card>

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
          Icono
        </ThemedText>
        <IconPicker icons={SubjectIcons} value={icon} color={color} onChange={setIcon} />
      </View>

      <View style={{ gap: Spacing.two }}>
        <ThemedText type="caption" themeColor="textSecondary">
          Color
        </ThemedText>
        <ColorPicker colors={SubjectColors} value={color} onChange={setColor} />
      </View>

      <Button title="Guardar" icon="check" disabled={!name.trim()} onPress={save} />
      {id ? <Button title="Borrar asignatura" icon="trash-can-outline" variant="danger" onPress={remove} /> : null}
    </Screen>
  );
}
