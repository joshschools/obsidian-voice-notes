import { App } from 'obsidian';

const TITLE_CACHE_TTL_MS = 60_000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}/;
const SKIP_FOLDERS = new Set(['Daily', 'Archive', 'Readwise']);

export class ExistingNotesCache {
  private titles: string[] = [];
  private lastFetched = 0;

  constructor(private app: App, private maxTitles: number) {}

  async getTitles(): Promise<string[]> {
    if (this.titles.length > 0 && Date.now() - this.lastFetched < TITLE_CACHE_TTL_MS) {
      return this.titles;
    }
    this.titles = this.buildTitles();
    this.lastFetched = Date.now();
    return this.titles;
  }

  private buildTitles(): string[] {
    const files = this.app.vault.getMarkdownFiles();
    let titles: string[] = files
      .filter(f => {
        const parts = f.path.split('/');
        return !parts.some(p => SKIP_FOLDERS.has(p));
      })
      .map(f => f.basename);

    if (titles.length > this.maxTitles) {
      const dated = titles.filter(t => DATE_RE.test(t)).sort();
      const undated = titles.filter(t => !DATE_RE.test(t)).sort();
      const keep = Math.max(0, this.maxTitles - undated.length);
      titles = keep > 0
        ? [...undated, ...dated.slice(-keep)].sort()
        : undated.slice(0, this.maxTitles).sort();
    } else {
      titles.sort();
    }

    return titles;
  }

  invalidate(): void {
    this.lastFetched = 0;
  }
}
