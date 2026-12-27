/** The judge of feats: an open language model that runs on the phone itself, so it needs no key and no internet (plan §7.11). */
import { Directory, File, Paths } from 'expo-file-system';
import { initLlama, type LlamaContext } from 'llama.rn';
import { Linking, TurboModuleRegistry } from 'react-native';

import { parseVerdict, VERDICT_GRAMMAR, verdictMessages, type Verdict } from './verdict';

/** Qwen 3.5 2B by Alibaba, Apache 2.0, made smaller by Unsloth. The address names one exact version of the file. */
const MODEL = {
  url: 'https://huggingface.co/unsloth/Qwen3.5-2B-GGUF/resolve/f6d5376be1edb4d416d56da11e5397a961aca8ae/Qwen3.5-2B-Q4_K_M.gguf?download=true',
  bytes: 1_280_835_840,
};

export type JudgeStatus = 'ready' | 'missing' | 'unsupported';

/** `plugins/judge.js` keeps this folder out of Android's cloud backup. */
const folder = () => new Directory(Paths.document, 'judge');
const model = () => new File(folder(), 'model.gguf');

export function judgeStatus(): JudgeStatus {
  // Expo Go doesn't have the engine.
  if (!TurboModuleRegistry.get('RNLlama')) return 'unsupported';
  return model().exists && model().size === MODEL.bytes ? 'ready' : 'missing';
}

/** The app has no internet permission, so the browser fetches the file. */
export const downloadModel = () => Linking.openURL(MODEL.url);

/** Copies the downloaded file into the app. False when the player cancels, or picks another file. */
export async function installModel(): Promise<'ready' | 'cancelled' | 'wrong_file'> {
  const picked = await File.pickFileAsync({ mimeTypes: '*/*' });
  if (picked.canceled) return 'cancelled';
  if (picked.result.size !== MODEL.bytes) return 'wrong_file';
  folder().create({ idempotent: true, intermediates: true });
  await picked.result.copy(model(), { overwrite: true });
  return judgeStatus() === 'ready' ? 'ready' : 'wrong_file';
}

let working = false;

/** Null when the judge gave no usable answer. The model is in memory only while it works: it needs over 1 GB. */
export async function judge(title: string, details: string, earlier: string[]): Promise<Verdict | null> {
  // The screen can be closed and opened again meanwhile. Two copies of the model would fill the memory.
  if (working) throw new Error('The judge is still busy.');
  working = true;
  let llama: LlamaContext | null = null;
  try {
    llama = await initLlama({ model: model().uri, n_ctx: 4096, n_parallel: 1, n_gpu_layers: 0 });
    const { text } = await llama.completion({
      messages: verdictMessages(title, details, earlier),
      enable_thinking: false,
      grammar: VERDICT_GRAMMAR,
      temperature: 0,
      n_predict: 120,
    });
    return parseVerdict(text);
  } finally {
    await llama?.release().catch(() => {});
    working = false;
  }
}
