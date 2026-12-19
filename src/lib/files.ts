import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/**
 * PDFs de los temas. Se copian a una carpeta privada de la app (así no dependen de que el
 * archivo original siga existiendo) y se abren con el lector de PDF instalado en el móvil.
 */

const folder = () => new Directory(Paths.document, 'documentos');
const fileFor = (fileName: string) => new File(folder(), fileName);

/** Abre el selector de archivos y copia el PDF elegido. Devuelve null si se cancela. */
export async function pickAndStorePdf(): Promise<{ name: string; fileName: string; size: number } | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
  if (result.canceled) return null;
  const asset = result.assets[0];

  const dir = folder();
  dir.create({ idempotent: true, intermediates: true });
  const safe = asset.name.replace(/[^\w.\-]+/g, '_');
  const fileName = `${Date.now()}-${safe}`;
  const dest = fileFor(fileName);
  await new File(asset.uri).copy(dest);

  return { name: asset.name.replace(/\.pdf$/i, ''), fileName, size: asset.size ?? dest.size };
}

/** Abre el PDF con el visor del móvil; si no hay ninguno, ofrece compartirlo. */
export async function openPdf(fileName: string, title: string) {
  const file = fileFor(fileName);
  if (!file.exists) throw new Error('El archivo ya no existe.');
  const canPreview = await file.canPreview({ mimeType: 'application/pdf' }).catch(() => false);
  if (canPreview) {
    await file.preview({ title, mimeType: 'application/pdf' });
    return;
  }
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', dialogTitle: title });
    return;
  }
  throw new Error('No hay ninguna app para abrir PDFs.');
}

/** Borra del disco los archivos indicados (al borrar un PDF, un tema o una asignatura). */
export function deleteFiles(fileNames: string[]) {
  for (const name of fileNames) {
    try {
      const file = fileFor(name);
      if (file.exists) file.delete();
    } catch (e) {
      console.warn(`No se pudo borrar el archivo ${name}`, e);
    }
  }
}

export function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}
