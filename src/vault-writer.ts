import { App, normalizePath, Notice, TFile } from 'obsidian';
import { Note } from './types';
import { VaultWriteError } from './errors';

function buildFrontmatter(note: Note): string {
  const date = note.filename.slice(0, 10);
  const tagsYaml = note.tags.map(t => `  - ${t}`).join('\n');
  return `---\ntitle: ${note.title}\ndate: ${date}\ntype: ${note.type}\ntags:\n${tagsYaml}\n---\n\n# ${note.title}\n\n`;
}

async function ensureFolder(app: App, folderPath: string): Promise<void> {
  if (!folderPath || folderPath === '.') return;
  const existing = app.vault.getAbstractFileByPath(folderPath);
  if (existing) return;
  try {
    await app.vault.createFolder(folderPath);
  } catch {
    // Race condition: another write created it first — ignore
  }
}

export async function writeNote(app: App, note: Note): Promise<TFile> {
  const folder = normalizePath(note.folder);
  const path = normalizePath(`${folder}/${note.filename}`);
  const existingFile = app.vault.getAbstractFileByPath(path);

  if (note.type === 'daily_append' && existingFile instanceof TFile) {
    const existing = await app.vault.read(existingFile);
    const hhmm = new Date().toTimeString().slice(0, 5);
    const appended = existing.trimEnd() + `\n\n---\n*Addendum — ${hhmm}*\n\n` + note.content.trim() + '\n';
    await app.vault.modify(existingFile, appended);
    return existingFile;
  }

  if (note.type === 'daily') {
    if (existingFile instanceof TFile) {
      new Notice(`Daily note already exists: ${note.filename}`);
      throw new VaultWriteError(`Daily note already exists: ${path}`, path);
    }
    await ensureFolder(app, folder);
    const content = buildFrontmatter(note) + note.content.trim() + '\n';
    return app.vault.create(path, content);
  }

  // topic: create with collision guard
  await ensureFolder(app, folder);
  const content = buildFrontmatter(note) + note.content.trim() + '\n';
  const noteStem = note.filename.endsWith('.md') ? note.filename.slice(0, -3) : note.filename;

  if (!app.vault.getAbstractFileByPath(path)) {
    return app.vault.create(path, content);
  }
  for (let i = 2; i <= 9; i++) {
    const altPath = normalizePath(`${folder}/${noteStem}-${i}.md`);
    if (!app.vault.getAbstractFileByPath(altPath)) {
      return app.vault.create(altPath, content);
    }
  }
  throw new VaultWriteError(`All collision variants taken for: ${path}`, path);
}

export async function writeAllNotes(app: App, notes: Note[]): Promise<TFile[]> {
  const results: TFile[] = [];
  const errors: Error[] = [];

  for (const note of notes) {
    try {
      const file = await writeNote(app, note);
      results.push(file);
    } catch (err) {
      errors.push(err instanceof Error ? err : new Error(String(err)));
    }
  }

  if (errors.length > 0 && results.length === 0) {
    throw errors[0];
  }

  return results;
}
