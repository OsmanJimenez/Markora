import { Clipboard } from '@capacitor/clipboard';
import { isAndroidApp } from './native-document.service';

export function canReadPlatformClipboard(): boolean {
  return isAndroidApp() || (typeof navigator !== 'undefined' && !!navigator.clipboard?.readText);
}

export async function readPlatformClipboardText(): Promise<string> {
  if (isAndroidApp()) {
    const result = await Clipboard.read();
    return result.type.startsWith('text/') ? result.value : '';
  }
  return navigator.clipboard.readText();
}

export async function writePlatformClipboardText(value: string): Promise<void> {
  if (isAndroidApp()) {
    await Clipboard.write({ string: value });
    return;
  }
  await navigator.clipboard.writeText(value);
}
