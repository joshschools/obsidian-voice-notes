import { App, Modal, Notice } from 'obsidian';
import { Note } from './types';

const TYPE_COLORS: Record<string, string> = {
  daily: '#2d9e5a',
  topic: '#2d6fb5',
  daily_append: '#b58d2d',
};

export class NotePreviewModal extends Modal {
  private editedNotes: Note[];

  constructor(
    app: App,
    private notes: Note[],
    private onSave: (notes: Note[]) => Promise<void>,
  ) {
    super(app);
    this.editedNotes = notes.map(n => ({ ...n }));
  }

  onOpen(): void {
    const { contentEl } = this;
    this.titleEl.setText('Review Notes');

    const container = contentEl.createDiv({ cls: 'voice-notes-preview-modal' });
    container.style.cssText = 'display:flex;flex-direction:column;gap:0;max-height:70vh;overflow-y:auto;padding:8px;';

    this.editedNotes.forEach((note, i) => {
      const card = container.createDiv({ cls: 'voice-notes-note-card' });

      // Header
      const header = card.createDiv({ cls: 'voice-notes-card-header' });

      const contextBadge = header.createSpan({ cls: 'voice-notes-badge', text: note.context });
      contextBadge.style.cssText = 'background:var(--background-modifier-hover);color:var(--text-normal);';

      const typeBadge = header.createSpan({ cls: 'voice-notes-badge', text: note.type.replace('_', ' ') });
      typeBadge.style.cssText = `background:${TYPE_COLORS[note.type] ?? '#666'};color:#fff;`;

      header.createSpan({ text: `${note.folder}/${note.filename}` })
        .style.cssText = 'font-size:12px;color:var(--text-muted);flex:1;';

      // Title
      card.createEl('h3', { text: note.title }).style.cssText = 'margin:8px 0 4px;';

      // Editable content
      const textarea = card.createEl('textarea');
      textarea.value = note.content;
      textarea.style.cssText = 'width:100%;min-height:120px;resize:vertical;font-family:var(--font-monospace);font-size:13px;box-sizing:border-box;';
      textarea.addEventListener('input', () => {
        this.editedNotes[i] = { ...this.editedNotes[i], content: textarea.value };
      });
    });

    // Footer buttons
    const footer = contentEl.createDiv();
    footer.style.cssText = 'display:flex;justify-content:flex-end;gap:8px;padding:12px 8px 0;';

    const discardBtn = footer.createEl('button', { text: 'Discard' });
    discardBtn.addEventListener('click', () => this.close());

    const saveBtn = footer.createEl('button', { text: 'Save All' });
    saveBtn.style.cssText = 'background:var(--interactive-accent);color:var(--text-on-accent);';
    saveBtn.addEventListener('click', async () => {
      saveBtn.disabled = true;
      saveBtn.setText('Saving...');
      try {
        await this.onSave(this.editedNotes);
        this.close();
      } catch (err) {
        new Notice('Save failed: ' + (err instanceof Error ? err.message : String(err)));
        saveBtn.disabled = false;
        saveBtn.setText('Save All');
      }
    });
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
