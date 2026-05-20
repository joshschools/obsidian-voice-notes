import { Note } from './types';

export function addCrossLinks(notes: Note[]): Note[] {
  if (notes.length <= 1) return notes;

  for (let i = 0; i < notes.length; i++) {
    const note = notes[i];
    const ownStem = stem(note.filename);
    const seen = new Set<string>();
    const links: string[] = [];

    for (let j = 0; j < notes.length; j++) {
      if (j === i) continue;
      const s = stem(notes[j].filename);
      if (s === ownStem || seen.has(s)) continue;
      seen.add(s);
      links.push(`- [[${s}|${notes[j].title}]]`);
    }

    let content = note.content
      .replace('- [[link to related note if one exists, otherwise omit]]', '')
      .trim();

    if (links.length === 0) {
      notes[i] = { ...note, content };
      continue;
    }

    const siblings = links.join('\n');
    if (content.includes('## Related')) {
      content += '\n' + siblings;
    } else {
      content += '\n\n## Related\n' + siblings;
    }
    notes[i] = { ...note, content };
  }

  return notes;
}

function stem(filename: string): string {
  return filename.endsWith('.md') ? filename.slice(0, -3) : filename;
}
