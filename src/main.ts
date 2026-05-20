import { Notice, Plugin, TFile } from 'obsidian';
import { DEFAULT_SETTINGS, Note, VoiceNotesSettings } from './types';
import { VoiceNotesSettingTab } from './settings';
import { VoiceNotesStatusBar } from './status-bar';
import { createProvider, SelfHostedProvider } from './transcription';
import { buildSystemPrompt, userPrompt } from './prompts';
import { callClaude } from './claude';
import { addCrossLinks } from './cross-links';
import { ExistingNotesCache } from './existing-notes';
import { writeAllNotes } from './vault-writer';
import { RecordingModal } from './modal-recording';
import { NotePreviewModal } from './modal-preview';

export default class VoiceNotesPlugin extends Plugin {
  settings!: VoiceNotesSettings;
  private statusBar!: VoiceNotesStatusBar;
  private notesCache!: ExistingNotesCache;

  async onload(): Promise<void> {
    await this.loadSettings();

    this.statusBar = new VoiceNotesStatusBar(this.addStatusBarItem());
    this.notesCache = new ExistingNotesCache(this.app, this.settings.maxBacklinkTitles);

    this.addRibbonIcon('mic', 'Record voice note', () => this.startRecording());

    this.addCommand({
      id: 'record-voice-note',
      name: 'Record voice note',
      callback: () => this.startRecording(),
    });

    this.addSettingTab(new VoiceNotesSettingTab(this.app, this));
  }

  onunload(): void {
    this.statusBar.clear();
  }

  async loadSettings(): Promise<void> {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  private startRecording(): void {
    new RecordingModal(this.app, (blob, mimeType) => {
      this.processAudio(blob, mimeType);
    }).open();
  }

  private async processAudio(blob: Blob, mimeType: string): Promise<void> {
    try {
      const provider = createProvider(this.settings);

      if (provider instanceof SelfHostedProvider) {
        this.statusBar.setText('Processing...');
        const notes = await provider.processAudio(blob, mimeType, new Date().toISOString());
        this.statusBar.clear();
        await this.finalizeNotes(addCrossLinks(notes));
        return;
      }

      this.statusBar.setText('Transcribing...');
      const transcript = await provider.transcribe(blob, mimeType);

      this.statusBar.setText('Thinking...');
      const dateStr = new Date().toISOString().slice(0, 10);

      const existingDailyNotes: Record<string, string> = {};
      for (const ctx of this.settings.contexts) {
        const dailyFolder = ctx.folders.find(f => f.path === 'Daily')?.path ?? 'Daily';
        const dailyPath = `${dailyFolder}/${dateStr}.md`;
        const file = this.app.vault.getAbstractFileByPath(dailyPath);
        if (file instanceof TFile) {
          existingDailyNotes[ctx.name] = await this.app.vault.read(file);
        }
      }

      const existingTitles = await this.notesCache.getTitles();
      const systemPrompt = buildSystemPrompt(this.settings.contexts);
      const userPromptStr = userPrompt(transcript, dateStr, existingDailyNotes, existingTitles);

      const notes = await callClaude(this.settings, systemPrompt, userPromptStr);
      const linkedNotes = addCrossLinks(notes);

      this.statusBar.clear();
      await this.finalizeNotes(linkedNotes);
    } catch (err) {
      this.statusBar.clear();
      console.error('Voice Notes error:', err);
      new Notice('Voice Notes: ' + (err instanceof Error ? err.message : String(err)));
    }
  }

  private async finalizeNotes(notes: Note[]): Promise<void> {
    if (this.settings.showPreviewBeforeSaving) {
      new NotePreviewModal(this.app, notes, async editedNotes => {
        const files = await writeAllNotes(this.app, editedNotes);
        this.notesCache.invalidate();
        new Notice(`${files.length} note(s) saved`);
        if (files.length > 0) {
          const leaf = this.app.workspace.getLeaf(false);
          await leaf.openFile(files[0]);
        }
      }).open();
    } else {
      const files = await writeAllNotes(this.app, notes);
      this.notesCache.invalidate();
      new Notice(`${files.length} note(s) created`);
      if (files.length > 0) {
        const leaf = this.app.workspace.getLeaf(false);
        await leaf.openFile(files[0]);
      }
    }
  }
}
