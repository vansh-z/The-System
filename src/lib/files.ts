/** Files on the phone: sharing, picking, and the copies kept before an import and before a long gap. */
import { Directory, File, Paths } from 'expo-file-system';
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

/** Android refuses the root of Downloads as a folder, so the picker opens in Documents. */
const DOCUMENTS = 'content://com.android.externalstorage.documents/document/primary%3ADocuments';

/** Saves into a folder the player picks, and reads the file back to be sure. False when they cancel. */
export async function saveText(name: string, mimeType: string, text: string): Promise<boolean> {
  let folder: Directory;
  try {
    folder = await Directory.pickDirectoryAsync(DOCUMENTS);
  } catch (error) {
    // The release build shortens class names, and the error code is made from one. The message stays.
    if (/cancel/i.test(String(error))) return false;
    throw error;
  }
  const file = folder.createFile(name, mimeType);
  file.writeSync(text);
  if (file.textSync() !== text) throw new Error('The file was not saved completely. Try another folder.');
  return true;
}

const MAX_TEXT_BYTES = 100_000_000;

/** The text of a file the player picks, or null when they cancel. */
export async function pickText(): Promise<string | null> {
  // Any type: cloud apps often label a JSON file as something else.
  const picked = await File.pickFileAsync({ mimeTypes: '*/*' });
  if (picked.canceled) return null;
  // The judge's model lies in the same folder, and reading its 1.3 GB as text would close the app.
  if (picked.result.size > MAX_TEXT_BYTES) throw new Error('This file is too large.');
  return picked.result.text();
}

const beforeImport = () => new File(Paths.document, 'before-import.json');
const beforeGap = () => new File(Paths.document, 'before-gap.json');
const read = (file: File) => (file.exists ? file.textSync() : null);

export const keepBeforeImport = (text: string) => void write(beforeImport(), text);
export const readBeforeImport = () => read(beforeImport());
export const keepBeforeGap = (text: string) => void write(beforeGap(), text);
export const readBeforeGap = () => read(beforeGap());
