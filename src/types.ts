export interface FolderMapping {
  path: string;
  description: string;
}

export interface NoteTemplates {
  daily: string;
  topic: string;
  dailyAppend: string;
}

export interface ContextConfig {
  id: string;
  name: string;
  routingKeywords: string[];
  folders: FolderMapping[];
  templates: NoteTemplates;
  isDefault: boolean;
}

export interface Note {
  context: string;
  type: 'daily' | 'daily_append' | 'topic';
  folder: string;
  filename: string;
  title: string;
  tags: string[];
  content: string;
}

export interface VoiceNotesSettings {
  contexts: ContextConfig[];
  transcriptionProvider: 'groq' | 'openai' | 'self-hosted';
  groqApiKey: string;
  openAiApiKey: string;
  backendUrl: string;
  backendToken: string;
  anthropicApiKey: string;
  showPreviewBeforeSaving: boolean;
  maxBacklinkTitles: number;
}

const DEFAULT_PERSONAL_DAILY_TEMPLATE = `## Most Important Thing


## Urgent


## Maintenance


## Gratitude


## Worth Noting


## Notes Created Today
\`\`\`dataview
LIST
FROM ""
WHERE date = this.date AND type != "daily" AND type != "daily_append"
SORT file.ctime ASC
\`\`\``;

const DEFAULT_WORK_DAILY_TEMPLATE = `## Most Important Thing


## Urgent


## Maintenance


## Worth Noting


## Notes Created Today
\`\`\`dataview
LIST
FROM ""
WHERE date = this.date AND type != "daily" AND type != "daily_append"
SORT file.ctime ASC
\`\`\``;

const DEFAULT_TOPIC_TEMPLATE = `## Summary


## Key Points
-

## Action Items
- [ ]

## Related
`;

const DEFAULT_DAILY_APPEND_TEMPLATE = `## Worth Noting\n{{CONTENT}}`;

export const DEFAULT_CONTEXTS: ContextConfig[] = [
  {
    id: 'personal-default',
    name: 'Personal',
    routingKeywords: [],
    isDefault: true,
    folders: [
      { path: 'Daily', description: 'daily reflections' },
      { path: 'Notes/Investing', description: 'investment ideas, stocks, ETFs, market thoughts' },
      { path: 'Notes/Learning', description: 'books, courses, concepts, skills' },
      { path: 'Notes/Health', description: 'fitness, medical, wellness' },
      { path: 'Notes/Personal', description: 'personal growth, relationships, general personal thoughts' },
      { path: 'Projects', description: 'active personal projects' },
    ],
    templates: {
      daily: DEFAULT_PERSONAL_DAILY_TEMPLATE,
      topic: DEFAULT_TOPIC_TEMPLATE,
      dailyAppend: DEFAULT_DAILY_APPEND_TEMPLATE,
    },
  },
  {
    id: 'work-default',
    name: 'Work',
    routingKeywords: [
      'servicenow', 'ticket', 'incident', 'change', 'cmdb', 'itsm',
      'colleague', 'manager', 'team', 'meeting', 'sprint',
      'helpdesk', 'infrastructure', 'server', 'networking',
    ],
    isDefault: false,
    folders: [
      { path: 'Daily', description: 'daily work reflections' },
      { path: 'Notes', description: 'work topic notes' },
      { path: 'Meetings', description: 'meeting notes' },
    ],
    templates: {
      daily: DEFAULT_WORK_DAILY_TEMPLATE,
      topic: DEFAULT_TOPIC_TEMPLATE,
      dailyAppend: DEFAULT_DAILY_APPEND_TEMPLATE,
    },
  },
];

export const DEFAULT_SETTINGS: VoiceNotesSettings = {
  contexts: DEFAULT_CONTEXTS,
  transcriptionProvider: 'groq',
  groqApiKey: '',
  openAiApiKey: '',
  backendUrl: 'http://localhost:8765',
  backendToken: '',
  anthropicApiKey: '',
  showPreviewBeforeSaving: true,
  maxBacklinkTitles: 75,
};
