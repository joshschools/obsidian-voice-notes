export class VoiceNotesStatusBar {
  private el: HTMLElement;

  constructor(statusBarEl: HTMLElement) {
    this.el = statusBarEl;
    this.el.style.display = 'none';
  }

  setText(text: string): void {
    this.el.style.display = '';
    this.el.setText(text);
  }

  clear(): void {
    this.el.style.display = 'none';
    this.el.setText('');
  }
}
