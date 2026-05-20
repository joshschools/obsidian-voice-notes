import { App, Notice, Plugin, PluginSettingTab, Setting } from 'obsidian';
import { ContextConfig, DEFAULT_SETTINGS, VoiceNotesSettings } from './types';
import { SelfHostedProvider } from './transcription';

type VoiceNotesPlugin = Plugin & {
  settings: VoiceNotesSettings;
  saveSettings(): Promise<void>;
};

export class VoiceNotesSettingTab extends PluginSettingTab {
  constructor(app: App, private plugin: VoiceNotesPlugin) {
    super(app, plugin);
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    // ── Contexts ──────────────────────────────────────────────────────────
    containerEl.createEl('h2', { text: 'Note Contexts' });

    for (const ctx of this.plugin.settings.contexts) {
      this.renderContextCard(containerEl, ctx);
    }

    new Setting(containerEl)
      .setName('')
      .addButton(btn =>
        btn.setButtonText('Add context').onClick(async () => {
          this.plugin.settings.contexts.push({
            id: Date.now().toString(),
            name: 'New Context',
            routingKeywords: [],
            folders: [{ path: 'Notes', description: 'notes' }],
            templates: {
              daily: DEFAULT_SETTINGS.contexts[0].templates.daily,
              topic: DEFAULT_SETTINGS.contexts[0].templates.topic,
              dailyAppend: DEFAULT_SETTINGS.contexts[0].templates.dailyAppend,
            },
            isDefault: false,
          });
          await this.plugin.saveSettings();
          this.display();
        }),
      );

    // ── Transcription ──────────────────────────────────────────────────────
    containerEl.createEl('h2', { text: 'Transcription' });

    new Setting(containerEl)
      .setName('Provider')
      .setDesc('Transcription service to use')
      .addDropdown(dd =>
        dd
          .addOption('groq', 'Groq (whisper-large-v3-turbo)')
          .addOption('openai', 'OpenAI (whisper-1)')
          .addOption('self-hosted', 'Self-hosted backend')
          .setValue(this.plugin.settings.transcriptionProvider)
          .onChange(async v => {
            this.plugin.settings.transcriptionProvider = v as VoiceNotesSettings['transcriptionProvider'];
            await this.plugin.saveSettings();
            this.display();
          }),
      );

    const provider = this.plugin.settings.transcriptionProvider;

    if (provider === 'groq') {
      new Setting(containerEl)
        .setName('Groq API key')
        .addText(text => {
          text.inputEl.type = 'password';
          text.setValue(this.plugin.settings.groqApiKey).onChange(async v => {
            this.plugin.settings.groqApiKey = v;
            await this.plugin.saveSettings();
          });
        });
    }

    if (provider === 'openai') {
      new Setting(containerEl)
        .setName('OpenAI API key')
        .addText(text => {
          text.inputEl.type = 'password';
          text.setValue(this.plugin.settings.openAiApiKey).onChange(async v => {
            this.plugin.settings.openAiApiKey = v;
            await this.plugin.saveSettings();
          });
        });
    }

    if (provider === 'self-hosted') {
      new Setting(containerEl)
        .setName('Backend URL')
        .setDesc('Base URL of the self-hosted pipeline server')
        .addText(text =>
          text.setValue(this.plugin.settings.backendUrl).onChange(async v => {
            this.plugin.settings.backendUrl = v;
            await this.plugin.saveSettings();
          }),
        );

      new Setting(containerEl)
        .setName('Backend token')
        .addText(text => {
          text.inputEl.type = 'password';
          text.setValue(this.plugin.settings.backendToken).onChange(async v => {
            this.plugin.settings.backendToken = v;
            await this.plugin.saveSettings();
          });
        });

      new Setting(containerEl)
        .setName('Test connection')
        .addButton(btn =>
          btn.setButtonText('Test').onClick(async () => {
            btn.setDisabled(true);
            btn.setButtonText('Testing...');
            const ok = await new SelfHostedProvider(
              this.plugin.settings.backendUrl,
              this.plugin.settings.backendToken,
            ).checkHealth();
            new Notice(ok ? '✓ Backend is reachable' : '✗ Backend not reachable');
            btn.setDisabled(false);
            btn.setButtonText('Test');
          }),
        );
    }

    // ── Claude ────────────────────────────────────────────────────────────
    if (provider !== 'self-hosted') {
      containerEl.createEl('h2', { text: 'Claude' });

      new Setting(containerEl)
        .setName('Anthropic API key')
        .setDesc('Used to call Claude for note formatting')
        .addText(text => {
          text.inputEl.type = 'password';
          text.setValue(this.plugin.settings.anthropicApiKey).onChange(async v => {
            this.plugin.settings.anthropicApiKey = v;
            await this.plugin.saveSettings();
          });
        });
    }

    // ── Behavior ──────────────────────────────────────────────────────────
    containerEl.createEl('h2', { text: 'Behavior' });

    new Setting(containerEl)
      .setName('Show preview before saving')
      .setDesc('Review and edit generated notes before they are written to the vault')
      .addToggle(toggle =>
        toggle.setValue(this.plugin.settings.showPreviewBeforeSaving).onChange(async v => {
          this.plugin.settings.showPreviewBeforeSaving = v;
          await this.plugin.saveSettings();
        }),
      );

    new Setting(containerEl)
      .setName('Max backlink titles')
      .setDesc('Number of existing note titles passed to Claude for backlink suggestions (default: 75)')
      .addText(text =>
        text.setValue(String(this.plugin.settings.maxBacklinkTitles)).onChange(async v => {
          const n = parseInt(v, 10);
          if (!isNaN(n) && n > 0) {
            this.plugin.settings.maxBacklinkTitles = n;
            await this.plugin.saveSettings();
          }
        }),
      );
  }

  private renderContextCard(containerEl: HTMLElement, ctx: ContextConfig): void {
    const card = containerEl.createDiv();
    card.style.cssText =
      'border:1px solid var(--background-modifier-border);border-radius:6px;padding:12px;margin-bottom:12px;';

    new Setting(card)
      .setName('Context name')
      .addText(text =>
        text.setValue(ctx.name).onChange(async v => {
          ctx.name = v;
          await this.plugin.saveSettings();
        }),
      );

    new Setting(card)
      .setName('Default context')
      .setDesc('Catch-all when no routing keywords match')
      .addToggle(toggle =>
        toggle.setValue(ctx.isDefault).onChange(async v => {
          if (v) {
            this.plugin.settings.contexts.forEach(c => (c.isDefault = false));
          }
          ctx.isDefault = v;
          await this.plugin.saveSettings();
        }),
      );

    new Setting(card)
      .setName('Routing keywords')
      .setDesc('Comma-separated. If any appear in the transcript, route to this context. Leave empty for default.')
      .addText(text =>
        text.setValue(ctx.routingKeywords.join(', ')).onChange(async v => {
          ctx.routingKeywords = v.split(',').map(k => k.trim()).filter(Boolean);
          await this.plugin.saveSettings();
        }),
      );

    new Setting(card)
      .setName('Folder mappings')
      .setDesc('One per line: "path — description" (e.g. "Notes/Investing — investment ideas")')
      .addTextArea(ta => {
        ta.setValue(ctx.folders.map(f => `${f.path} — ${f.description}`).join('\n'));
        ta.inputEl.rows = 4;
        ta.onChange(async v => {
          ctx.folders = v
            .split('\n')
            .map(line => {
              const [path, ...rest] = line.split('—').map(s => s.trim());
              return path ? { path, description: rest.join('—').trim() } : null;
            })
            .filter((f): f is { path: string; description: string } => f !== null && f.path !== '');
          await this.plugin.saveSettings();
        });
      });

    new Setting(card)
      .setName('Daily note template')
      .addTextArea(ta => {
        ta.setValue(ctx.templates.daily);
        ta.inputEl.rows = 8;
        ta.inputEl.style.fontFamily = 'var(--font-monospace)';
        ta.onChange(async v => {
          ctx.templates.daily = v;
          await this.plugin.saveSettings();
        });
      });

    new Setting(card)
      .setName('Topic note template')
      .addTextArea(ta => {
        ta.setValue(ctx.templates.topic);
        ta.inputEl.rows = 6;
        ta.inputEl.style.fontFamily = 'var(--font-monospace)';
        ta.onChange(async v => {
          ctx.templates.topic = v;
          await this.plugin.saveSettings();
        });
      });

    new Setting(card)
      .setName('Delete context')
      .addButton(btn =>
        btn
          .setButtonText('Delete')
          .setWarning()
          .onClick(async () => {
            this.plugin.settings.contexts = this.plugin.settings.contexts.filter(
              c => c.id !== ctx.id,
            );
            await this.plugin.saveSettings();
            this.display();
          }),
      );
  }
}
