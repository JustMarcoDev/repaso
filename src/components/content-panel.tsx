import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Badge, Button, EmptyState, ListRow, Segmented, TextField } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { addDocument, deleteDocument, listCards, listDocuments, listNotes, type DocumentRow } from '@/db/repo';
import { useFocusQuery } from '@/hooks/use-focus-query';
import { useTheme } from '@/hooks/use-theme';
import { clock } from '@/lib/clock';
import { deleteFiles, formatSize, openPdf, pickAndStorePdf } from '@/lib/files';
import { formatInterval, isMastered } from '@/lib/srs';

type Tab = 'cards' | 'notes' | 'pdfs';

/**
 * Tarjetas, apuntes y PDFs de una asignatura: los de un tema (`topicId`) o los
 * generales, que no están en ningún tema (`topicId` null).
 */
export function ContentPanel({ subjectId, topicId }: { subjectId: number; topicId: number | null }) {
  const db = useSQLiteContext();
  const theme = useTheme();
  const [tab, setTab] = useState<Tab>('cards');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);

  const { data, reload } = useFocusQuery(
    async (d) => ({
      cards: await listCards(d, subjectId, topicId),
      notes: await listNotes(d, subjectId, topicId, search),
      documents: await listDocuments(d, subjectId, topicId),
      now: clock(),
    }),
    [subjectId, topicId, search],
  );
  if (!data) return null;
  const { cards, notes, documents, now } = data;
  const params = { subjectId, ...(topicId !== null ? { topicId } : {}) };

  const uploadPdf = async () => {
    setBusy(true);
    try {
      const stored = await pickAndStorePdf();
      if (stored) {
        await addDocument(db, { subjectId, topicId, ...stored });
        reload();
      }
    } catch (e) {
      Alert.alert('No se pudo añadir el PDF', String(e instanceof Error ? e.message : e));
    } finally {
      setBusy(false);
    }
  };

  const open = async (d: DocumentRow) => {
    try {
      await openPdf(d.fileName, d.name);
    } catch (e) {
      Alert.alert('No se pudo abrir el PDF', String(e instanceof Error ? e.message : e));
    }
  };

  const remove = (d: DocumentRow) =>
    Alert.alert('¿Borrar PDF?', `Se borrará "${d.name}" de la app. No se puede deshacer.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar',
        style: 'destructive',
        onPress: async () => {
          await deleteDocument(db, d.id);
          deleteFiles([d.fileName]);
          reload();
        },
      },
    ]);

  return (
    <View style={{ gap: Spacing.three }}>
      <Segmented<Tab>
        value={tab}
        onChange={setTab}
        options={[
          { value: 'cards', label: `Tarjetas ${cards.length}`, icon: 'cards-outline' },
          { value: 'notes', label: `Notas ${notes.length}`, icon: 'note-text-outline' },
          { value: 'pdfs', label: `PDF ${documents.length}`, icon: 'file-pdf-box' },
        ]}
      />

      {tab === 'cards' && (
        <>
          <Button
            title="Nueva tarjeta"
            icon="plus"
            variant="secondary"
            onPress={() => router.push({ pathname: '/card/edit', params })}
          />
          {cards.length === 0 && (
            <EmptyState
              icon="cards-outline"
              title="Sin tarjetas todavía"
              text="Escribe una pregunta en el anverso y la respuesta en el reverso."
            />
          )}
          {cards.map((c, i) => {
            const status =
              c.state === 'new'
                ? { label: 'Nueva', color: theme.easy }
                : c.state === 'learning'
                  ? { label: 'Aprendiendo', color: theme.hard }
                  : isMastered(c)
                    ? { label: 'Dominada', color: theme.good }
                    : { label: `En ${formatInterval(Math.max(0, c.due - now))}`, color: theme.textSecondary };
            return (
              <ListRow
                key={c.id}
                index={i}
                title={c.front}
                subtitle={c.back}
                right={<Badge label={status.label} color={status.color} />}
                onPress={() => router.push({ pathname: '/card/edit', params: { ...params, id: c.id } })}
              />
            );
          })}
        </>
      )}

      {tab === 'notes' && (
        <>
          <View style={{ flexDirection: 'row', gap: Spacing.two, alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <TextField placeholder="Buscar en notas…" value={search} onChangeText={setSearch} />
            </View>
            <Button
              title="Nota"
              icon="plus"
              variant="secondary"
              onPress={() => router.push({ pathname: '/note/edit', params })}
            />
          </View>
          {notes.length === 0 && (
            <EmptyState
              icon="note-text-outline"
              title={search ? 'No hay resultados' : 'Sin notas todavía'}
              text={search ? 'Prueba con otra palabra.' : 'Guarda aquí resúmenes, fórmulas o lo que necesites.'}
            />
          )}
          {notes.map((n, i) => (
            <ListRow
              key={n.id}
              index={i}
              title={n.title || 'Sin título'}
              subtitle={n.body.replace(/\s+/g, ' ').slice(0, 120) || undefined}
              left={<Icon name="note-text-outline" color={theme.textSecondary} />}
              onPress={() => router.push({ pathname: '/note/edit', params: { ...params, id: n.id } })}
            />
          ))}
        </>
      )}

      {tab === 'pdfs' && (
        <>
          <Button
            title={busy ? 'Añadiendo…' : 'Subir PDF'}
            icon="file-upload-outline"
            variant="secondary"
            disabled={busy}
            onPress={uploadPdf}
          />
          {documents.length === 0 && (
            <EmptyState
              icon="file-pdf-box"
              title="Sin PDFs"
              text="Sube los apuntes o temarios en PDF y ábrelos desde aquí."
            />
          )}
          {documents.map((d, i) => (
            <ListRow
              key={d.id}
              index={i}
              title={d.name}
              subtitle={formatSize(d.size)}
              left={<Icon name="file-pdf-box" size={28} color={theme.danger} />}
              right={
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Borrar ${d.name}`}
                  hitSlop={10}
                  onPress={() => remove(d)}>
                  <Icon name="trash-can-outline" color={theme.textSecondary} />
                </Pressable>
              }
              onPress={() => open(d)}
            />
          ))}
          {documents.length > 0 && (
            <ThemedText type="small" themeColor="textSecondary" style={{ textAlign: 'center' }}>
              Toca un PDF para abrirlo con el lector de tu móvil.
            </ThemedText>
          )}
        </>
      )}
    </View>
  );
}
