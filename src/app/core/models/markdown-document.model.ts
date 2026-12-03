export interface MarkdownDocument {
  id: string;
  title: string;
  content: string;
  originalContent?: string;
  createdAt: number;
  updatedAt: number;
  expiresAt: number;
}

export type ViewMode = 'editor' | 'split' | 'preview';

export type ThemeMode = 'light' | 'dark' | 'system';

export type SaveStatus = 'saved' | 'saving' | 'unsaved' | 'error';

export type SortOrder = 'updatedDesc' | 'updatedAsc' | 'titleAsc' | 'expiresAsc';

export type ReadingWidth = 'narrow' | 'standard' | 'wide';

export type DiffSourceMode = 'original' | 'document' | 'pasted';

export interface WorkspaceSettings {
  wordWrap: boolean;
  fontSize: number;
  previewFontSize: number;
  readingWidth: ReadingWidth;
  showLineNumbers: boolean;
  syncScroll: boolean;
  showToc: boolean;
  focusMode: boolean;
  enableLintStyleRules: boolean;
  codeBlockWrap: boolean;
  splitRatio: number;
}

export const DEFAULT_WORKSPACE_SETTINGS: WorkspaceSettings = {
  wordWrap: true,
  fontSize: 14,
  previewFontSize: 15,
  readingWidth: 'standard',
  showLineNumbers: true,
  syncScroll: true,
  showToc: true,
  focusMode: false,
  enableLintStyleRules: true,
  codeBlockWrap: false,
  splitRatio: 50,
};

export interface DocumentHeading {
  id: string;
  text: string;
  level: number;
  line: number; // 1-based start line
  endLine: number; // 1-based inclusive end line of section (including subsections)
}

export interface SourceBlockRange {
  id: string;
  type: 'heading' | 'paragraph' | 'list' | 'blockquote' | 'table' | 'code' | 'mermaid' | 'alert' | 'hr';
  startLine: number; // 1-based inclusive
  endLine: number; // 1-based inclusive
  label: string;
  language?: string;
}

export interface SearchMatch {
  documentId: string;
  documentTitle: string;
  line: number;
  snippet: string;
  matchType: 'title' | 'content' | 'heading' | 'code';
}

export type DiagnosticSeverity = 'error' | 'warning' | 'info';

export interface MarkdownDiagnosticItem {
  id: string;
  ruleId: string;
  severity: DiagnosticSeverity;
  message: string;
  line: number; // 1-based
  endLine: number;
  from: number; // 0-based char offset
  to: number; // 0-based char offset
  fixLabel?: string;
  applyFix?: (markdown: string) => string;
}
