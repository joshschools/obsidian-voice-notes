import { requestUrl } from 'obsidian';
import { ClaudeError } from './errors';
import { Note, VoiceNotesSettings } from './types';

export function parseClaudeJson(text: string): Note[] {
  let s = text.trim();

  if (s.startsWith('```')) {
    const lines = s.split('\n');
    s = lines.slice(1).join('\n');
    const fence = s.lastIndexOf('```');
    if (fence >= 0) s = s.slice(0, fence);
    s = s.trim();
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(s);
  } catch {
    const start = s.indexOf('[');
    const end = s.lastIndexOf(']');
    if (start >= 0 && end > start) {
      try {
        parsed = JSON.parse(s.slice(start, end + 1));
      } catch {
        throw new ClaudeError('Claude returned invalid JSON', text);
      }
    } else {
      throw new ClaudeError('Claude returned invalid JSON', text);
    }
  }

  const items = Array.isArray(parsed) ? parsed : [parsed];
  return items.map(item => validateNote(item, text));
}

function validateNote(item: unknown, rawResponse: string): Note {
  if (!item || typeof item !== 'object') {
    throw new ClaudeError('Note is not an object: ' + JSON.stringify(item), rawResponse);
  }
  const obj = item as Record<string, unknown>;

  const requiredStrings = ['context', 'type', 'folder', 'filename', 'title', 'content'] as const;
  for (const key of requiredStrings) {
    if (typeof obj[key] !== 'string') {
      throw new ClaudeError(`Note missing or invalid field "${key}": ${JSON.stringify(item)}`, rawResponse);
    }
  }

  const type = obj['type'] as string;
  if (type !== 'daily' && type !== 'daily_append' && type !== 'topic') {
    throw new ClaudeError(`Invalid note type "${type}": ${JSON.stringify(item)}`, rawResponse);
  }

  const tags = obj['tags'];
  const validTags = Array.isArray(tags) && tags.every(t => typeof t === 'string')
    ? tags as string[]
    : [];

  return {
    context: obj['context'] as string,
    type: type as Note['type'],
    folder: obj['folder'] as string,
    filename: obj['filename'] as string,
    title: obj['title'] as string,
    content: obj['content'] as string,
    tags: validTags,
  };
}

export async function callClaude(
  settings: VoiceNotesSettings,
  systemPrompt: string,
  userPromptStr: string,
): Promise<Note[]> {
  const response = await requestUrl({
    url: 'https://api.anthropic.com/v1/messages',
    method: 'POST',
    headers: {
      'x-api-key': settings.anthropicApiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-beta': 'prompt-caching-2024-07-31',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-6',
      max_tokens: 8192,
      system: [
        {
          type: 'text',
          text: systemPrompt,
          cache_control: { type: 'ephemeral' },
        },
      ],
      messages: [{ role: 'user', content: userPromptStr }],
    }),
    throw: false,
  });

  if (response.status !== 200) {
    throw new ClaudeError(
      `Claude API error ${response.status}: ${response.text}`,
      response.text,
    );
  }

  const rawText = response.json?.content?.[0]?.text;
  if (typeof rawText !== 'string') {
    throw new ClaudeError('Unexpected Claude response shape', JSON.stringify(response.json));
  }

  return parseClaudeJson(rawText);
}
