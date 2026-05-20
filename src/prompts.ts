import { ContextConfig } from './types';

export function buildSystemPrompt(contexts: ContextConfig[]): string {
  if (contexts.length === 0) {
    return [
      'You are a personal knowledge management assistant. Convert voice recording transcripts into structured Obsidian notes.',
      '',
      'Respond with a JSON array only — no markdown fences, no preamble, no explanation.',
      'Always return an array, even when there is only one note.',
      '',
      'No contexts are configured. Please configure contexts in the plugin settings.',
      '',
      'Return a JSON array of note objects with keys: context, type, folder, filename, title, tags, content',
    ].join('\n');
  }

  const parts: string[] = [
    'You are a personal knowledge management assistant. Convert voice recording transcripts into structured Obsidian notes.',
    '',
    'Respond with a JSON array only — no markdown fences, no preamble, no explanation.',
    'Always return an array, even when there is only one note.',
    '',
  ];

  // Vault structure section
  for (const ctx of contexts) {
    parts.push(`${ctx.name} context:`);
    for (const folder of ctx.folders) {
      parts.push(`  ${folder.path}/ — ${folder.description}`);
    }
    parts.push('');
  }

  // Daily note template(s)
  const defaultCtx = contexts.find(c => c.isDefault) ?? contexts[0];
  const allSameDaily = contexts.every(c => c.templates.daily === defaultCtx.templates.daily);

  if (allSameDaily) {
    parts.push('DAILY note template (type = "daily"):');
    for (const line of defaultCtx.templates.daily.split('\n')) {
      parts.push('  ' + line);
    }
  } else {
    for (const ctx of contexts) {
      parts.push(`DAILY note template for ${ctx.name} context (type = "daily"):`);
      for (const line of ctx.templates.daily.split('\n')) {
        parts.push('  ' + line);
      }
      parts.push('');
    }
  }
  parts.push('');

  // Topic template (static)
  parts.push(
    'TOPIC note template (type = "topic"):',
    '  ## Summary',
    '  [2-4 sentence summary]',
    '',
    '  ## Key Points',
    '  - [point]',
    '',
    '  ## Action Items',
    '  - [ ] [action]',
    '',
    '  ## Related',
    '  - [[link to related note if one exists, otherwise omit]]',
    '',
  );

  // Classification
  const contextNames = contexts.map(c => `"${c.name}"`).join(', ');
  const defaultContext = contexts.find(c => c.isDefault);

  parts.push(
    'Classification:',
    '- type = "daily" when the recording is reflection, journaling, planning, or end-of-day review',
    '- type = "topic" for anything focused on a specific subject, project, meeting, or idea',
    `- context: must be exactly one of: ${contextNames}`,
  );

  for (const ctx of contexts) {
    if (!ctx.isDefault && ctx.routingKeywords.length > 0) {
      parts.push(`  - context = "${ctx.name}" if the transcript mentions any of: ${ctx.routingKeywords.join(', ')}`);
    }
  }
  if (defaultContext) {
    parts.push(`  - context = "${defaultContext.name}" for everything else (default catch-all)`);
  }

  parts.push(
    '- folder = relative path within the chosen context\'s folder structure',
    '- filename = "YYYY-MM-DD.md" for daily notes, "YYYY-MM-DD-kebab-slug.md" for topic notes',
    '- tags = 2-5 lowercase tags relevant to the content',
    '- title = clean human-readable title',
    '',
  );

  // Backlinks
  parts.push(
    'Backlinks:',
    '- When existing note titles are provided, use [[Note Title]] wikilink syntax in Related sections whenever the content is genuinely related.',
    '- Only link notes that are truly relevant — do not add links just because they exist.',
    '- Use the exact title provided in the existing notes list.',
    '',
  );

  // Splitting (only if multiple contexts)
  if (contexts.length > 1) {
    parts.push(
      'Splitting mixed content:',
      '- If a recording contains content for MULTIPLE contexts, return one note object per context.',
      '- Split cleanly: each note contains only the content relevant to its context. Do not duplicate content.',
      '- Each note stands alone and makes sense on its own.',
      '',
    );
  }

  // daily_append
  parts.push(
    'If the recording adds to the same day\'s daily note, set type = "daily_append".',
    'The content field should contain only the new sections to be appended (e.g. ## Worth Noting with the new content).',
  );

  return parts.join('\n');
}

export function userPrompt(
  transcript: string,
  dateStr: string,
  existingDailyNotes?: Record<string, string>,
  existingNotes?: string[],
): string {
  const parts: string[] = [
    `Recording date: ${dateStr}`,
    '',
    `Transcript:\n${transcript}`,
  ];

  if (existingNotes && existingNotes.length > 0) {
    parts.push('');
    parts.push('Existing notes available for backlinks (use [[Title]] syntax in Related sections when genuinely relevant):');
    for (const title of existingNotes) {
      parts.push(`  - ${title}`);
    }
  }

  if (existingDailyNotes) {
    for (const [contextName, content] of Object.entries(existingDailyNotes)) {
      parts.push('');
      parts.push(`Existing ${contextName} daily note for ${dateStr}:\n${content}`);
      parts.push('');
      parts.push(`If this transcript adds ${contextName} content to the day's reflection, use type 'daily_append' for the ${contextName} note.`);
    }
  }

  parts.push('');
  parts.push('Return a JSON array of note objects. Each object has keys: context, type, folder, filename, title, tags, content');

  return parts.join('\n');
}
