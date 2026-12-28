import { Capacitor, registerPlugin } from '@capacitor/core';

export const isAndroidApp = (): boolean => Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';

interface NativeDocumentPlugin {
  saveMarkdown(options: { fileName: string; content: string }): Promise<{ saved: boolean }>;
  saveBackup(options: { content: string }): Promise<{ saved: boolean }>;
  printDocument(options: { title: string }): Promise<void>;
}

export const NativeDocument = registerPlugin<NativeDocumentPlugin>('MarkoraDocument');
