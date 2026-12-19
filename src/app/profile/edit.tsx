import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { IconBadge } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Button, Card, ColorPicker, IconPicker, Screen, TextField } from '@/components/ui';
import { AvatarIcons } from '@/constants/icons';
import { Spacing, SubjectColors } from '@/constants/theme';
import { DEFAULT_SETTINGS, getSettings, setSetting } from '@/db/repo';

export default function EditProfileScreen() {
  const db = useSQLiteContext();
  const [name, setName] = useState('');
  const [icon, setIcon] = useState(DEFAULT_SETTINGS.profileIcon);
  const [color, setColor] = useState(DEFAULT_SETTINGS.profileColor);

  useEffect(() => {
    getSettings(db).then((s) => {
      setName(s.profileName);
      setIcon(s.profileIcon);
      setColor(s.profileColor);
    });
  }, [db]);

  const save = async () => {
    await setSetting(db, 'profileName', name.trim());
    await setSetting(db, 'profileIcon', icon);
    await setSetting(db, 'profileColor', color);
    router.back();
  };

  return (
    <Screen>
      <Card style={{ alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.four }}>
        <IconBadge name={icon} color={color} size={88} solid />
        <ThemedText type="heading">{name.trim() || 'Estudiante'}</ThemedText>
      </Card>

      <TextField
        label="Tu nombre"
        placeholder="¿Cómo te llamamos?"
        value={name}
        onChangeText={setName}
        maxLength={30}
        autoCapitalize="words"
      />

      <View style={{ gap: Spacing.two }}>
        <ThemedText type="caption" themeColor="textSecondary">
          Avatar
        </ThemedText>
        <IconPicker icons={AvatarIcons} value={icon} color={color} onChange={setIcon} />
      </View>

      <View style={{ gap: Spacing.two }}>
        <ThemedText type="caption" themeColor="textSecondary">
          Color
        </ThemedText>
        <ColorPicker colors={SubjectColors} value={color} onChange={setColor} />
      </View>

      <Button title="Guardar" icon="check" onPress={save} />
    </Screen>
  );
}
