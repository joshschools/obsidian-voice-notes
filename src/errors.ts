export class TranscriptionError extends Error {
  constructor(message: string, public readonly provider: string) {
    super(message);
    this.name = 'TranscriptionError';
  }
}

export class ClaudeError extends Error {
  constructor(message: string, public readonly rawResponse: string) {
    super(message);
    this.name = 'ClaudeError';
  }
}

export class VaultWriteError extends Error {
  constructor(message: string, public readonly path: string) {
    super(message);
    this.name = 'VaultWriteError';
  }
}
