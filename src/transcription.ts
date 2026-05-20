import { TranscriptionError } from './errors';
import { Note, VoiceNotesSettings } from './types';

const MIME_TO_EXT: Record<string, string> = {
  'audio/webm': 'webm',
  'audio/webm;codecs=opus': 'webm',
  'audio/ogg': 'ogg',
  'audio/ogg;codecs=opus': 'ogg',
  'audio/mp4': 'm4a',
  'audio/mpeg': 'mp3',
  'audio/flac': 'flac',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
};

function mimeToExt(mimeType: string): string {
  return MIME_TO_EXT[mimeType] ?? MIME_TO_EXT[mimeType.split(';')[0]] ?? 'webm';
}

export interface TranscriptionProvider {
  transcribe(audio: Blob, mimeType: string): Promise<string>;
}

class GroqProvider implements TranscriptionProvider {
  constructor(private apiKey: string) {}

  async transcribe(audio: Blob, mimeType: string): Promise<string> {
    const ext = mimeToExt(mimeType);
    const form = new FormData();
    form.append('file', audio, `recording.${ext}`);
    form.append('model', 'whisper-large-v3-turbo');
    form.append('response_format', 'text');
    form.append('language', 'en');

    const response = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${this.apiKey}` },
      body: form,
    });

    if (!response.ok) {
      const text = await response.text();
      throw new TranscriptionError(`Groq error ${response.status}: ${text}`, 'groq');
    }
    return response.text();
  }
}

class OpenAIProvider implements TranscriptionProvider {
  constructor(private apiKey: string) {}

  async transcribe(audio: Blob, mimeType: string): Promise<string> {
    const ext = mimeToExt(mimeType);
    const form = new FormData();
    form.append('file', audio, `recording.${ext}`);
    form.append('model', 'whisper-1');
    form.append('response_format', 'text');

    const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${this.apiKey}` },
      body: form,
    });

    if (!response.ok) {
      const text = await response.text();
      throw new TranscriptionError(`OpenAI error ${response.status}: ${text}`, 'openai');
    }
    return response.text();
  }
}

export class SelfHostedProvider {
  constructor(private backendUrl: string, private backendToken: string) {}

  async processAudio(audio: Blob, mimeType: string, timestamp: string): Promise<Note[]> {
    const ext = mimeToExt(mimeType);
    const form = new FormData();
    form.append('audio', audio, `recording.${ext}`);
    form.append('recorded_at', timestamp);

    const response = await fetch(`${this.backendUrl}/process`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${this.backendToken}` },
      body: form,
    });

    if (!response.ok) {
      const text = await response.text();
      throw new TranscriptionError(`Backend error ${response.status}: ${text}`, 'self-hosted');
    }

    const json = await response.json();
    return json.notes as Note[];
  }

  async checkHealth(): Promise<boolean> {
    try {
      const response = await fetch(`${this.backendUrl}/health`);
      return response.ok;
    } catch {
      return false;
    }
  }
}

export function createProvider(settings: VoiceNotesSettings): TranscriptionProvider | SelfHostedProvider {
  switch (settings.transcriptionProvider) {
    case 'groq': return new GroqProvider(settings.groqApiKey);
    case 'openai': return new OpenAIProvider(settings.openAiApiKey);
    case 'self-hosted': return new SelfHostedProvider(settings.backendUrl, settings.backendToken);
  }
}
