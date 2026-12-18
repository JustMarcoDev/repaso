import { useFocusEffect } from 'expo-router';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';

/**
 * Carga datos de la base de datos cada vez que la pantalla gana el foco,
 * así las listas se actualizan al volver de editar algo.
 * `deps` son los valores (ids, búsqueda…) que, al cambiar, obligan a recargar.
 */
export function useFocusQuery<T>(query: (db: SQLiteDatabase) => Promise<T>, deps: unknown[] = []) {
  const db = useSQLiteContext();
  const [data, setData] = useState<T | null>(null);
  const [version, setVersion] = useState(0);
  const queryRef = useRef(query);
  const key = JSON.stringify(deps);

  useLayoutEffect(() => {
    queryRef.current = query;
  });

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      queryRef.current(db).then((result) => {
        if (alive) setData(result);
      });
      return () => {
        alive = false;
      };
      // `version` (reload) y `key` (deps) no se leen dentro, pero deben forzar una recarga.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [db, version, key]),
  );

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data, reload };
}
