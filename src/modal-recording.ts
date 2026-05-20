import { App, Modal, Notice } from 'obsidian';
import { AudioRecorder } from './recorder';

export class RecordingModal extends Modal {
  private recorder = new AudioRecorder();
  private intervalId: number | null = null;
  private elapsedSeconds = 0;
  private timerEl: HTMLElement | null = null;

  constructor(
    app: App,
    private onStop: (blob: Blob, mimeType: string) => void,
  ) {
    super(app);
  }

  onOpen(): void {
    const { contentEl } = this;
    this.titleEl.setText('Voice Note');

    const container = contentEl.createDiv({ cls: 'voice-notes-recording-modal' });
    container.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:16px;padding:24px;';

    // Pulsing red indicator
    const indicator = container.createDiv({ cls: 'voice-notes-recording-indicator' });
    if (!document.getElementById('voice-notes-pulse-keyframes')) {
      const style = document.head.createEl('style');
      style.id = 'voice-notes-pulse-keyframes';
      style.textContent = '@keyframes voice-notes-pulse{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(1.25);opacity:.7}}';
    }
    indicator.style.animation = 'voice-notes-pulse 1.5s ease-in-out infinite';

    // Timer
    this.timerEl = container.createDiv();
    this.timerEl.style.cssText = 'font-size:24px;font-weight:600;font-variant-numeric:tabular-nums;';
    this.timerEl.setText('0:00');

    // Stop button
    const stopBtn = container.createEl('button', { text: 'Stop' });
    stopBtn.style.cssText = 'padding:8px 24px;cursor:pointer;';
    stopBtn.addEventListener('click', () => this.stopRecording());

    this.startRecording();
  }

  private async startRecording(): Promise<void> {
    try {
      await this.recorder.start();
      this.elapsedSeconds = 0;
      this.intervalId = window.setInterval(() => {
        this.elapsedSeconds++;
        const m = Math.floor(this.elapsedSeconds / 60);
        const s = String(this.elapsedSeconds % 60).padStart(2, '0');
        this.timerEl?.setText(`${m}:${s}`);
      }, 1000);
    } catch (err) {
      new Notice('Could not access microphone: ' + (err instanceof Error ? err.message : String(err)));
      this.close();
    }
  }

  private async stopRecording(): Promise<void> {
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    try {
      const { blob, mimeType } = await this.recorder.stop();
      this.close();
      this.onStop(blob, mimeType);
    } catch (err) {
      new Notice('Error stopping recording: ' + (err instanceof Error ? err.message : String(err)));
      this.close();
    }
  }

  onClose(): void {
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    if (this.recorder.isRecording) {
      this.recorder.stop().catch(() => undefined);
    }
    this.contentEl.empty();
  }
}
