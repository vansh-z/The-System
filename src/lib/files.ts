/** Files on the phone: sharing, picking, and the copy kept before an import. */
import { File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';

function write(file: File, text: string): File {
  file.create({ overwrite: true });
  file.writeSync(text);
  return file;
}

/** Opens the share sheet. Resolves when it closes, and can't tell whether the file was really saved. */
export async function shareText(name: string, mimeType: string, text: string): Promise<void> {
  // An app may still be reading the last file it got, so old ones go now and not right after sharing.
  for (const old of Paths.cache.list()) if (old instanceof File && old.name.startsWith('the-system-')) old.delete();
  const file = write(new File(Paths.cache, name), text);
  await shareAsync(file.uri, { mimeType, dialogTitle: name });
}

/** The text of a file the player picks, or null when they cancel. */
export async function pickText(): Promise<string | null> {
  // Any type: cloud apps often label a JSON file as something else.
  const picked = await File.pickFileAsync({ mimeTypes: '*/*' });
  return picked.canceled ? null : picked.result.text();
}

const beforeImport = () => new File(Paths.document, 'before-import.json');

export const keepBeforeImport = (text: string) => void write(beforeImport(), text);

export function readBeforeImport(): string | null {
  const file = beforeImport();
  return file.exists ? file.textSync() : null;
}
