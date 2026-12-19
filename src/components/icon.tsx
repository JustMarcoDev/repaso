import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import { View } from 'react-native';

import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

/** Icono de MaterialCommunityIcons. Acepta nombres guardados como texto en la base de datos. */
export function Icon({ name, size = 22, color }: { name: string; size?: number; color?: string }) {
  const theme = useTheme();
  return <MaterialCommunityIcons name={name as IconName} size={size} color={color ?? theme.text} />;
}

/** Icono dentro de un cuadrado redondeado con el color de fondo suavizado (asignaturas, avatar). */
export function IconBadge({
  name,
  color,
  size = 44,
  solid = false,
}: {
  name: string;
  color: string;
  size?: number;
  solid?: boolean;
}) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size >= 64 ? size / 2 : Radius.sm + 2,
        backgroundColor: solid ? color : color + '22',
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Icon name={name} size={size * 0.55} color={solid ? '#FFFFFF' : color} />
    </View>
  );
}
