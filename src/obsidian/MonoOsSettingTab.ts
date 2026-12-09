import { App, PluginSettingTab, Setting } from 'obsidian';
import { ThemeId } from '../types';
import type MonoOsPlugin from './main';

export class MonoOsSettingTab extends PluginSettingTab {
  plugin: MonoOsPlugin;

  constructor(app: App, plugin: MonoOsPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    containerEl.createEl('h2', { text: 'blok 设置' });

    // Load the freshest persisted state so settings edits NEVER overwrite live workspace changes
    void this.plugin.adapter.loadState().then((freshState) => {
      this.plugin.cachedState = freshState;

      new Setting(containerEl)
        .setName('归档根目录')
        .setDesc('月度日记卷、书影音归档、阅读归档与加密密文在库内的保存目录')
        .addText((text) =>
          text
            .setPlaceholder('Blok')
            .setValue(freshState.baseFolder)
            .onChange(async (value) => {
              const latest = await this.plugin.adapter.loadState();
              latest.baseFolder = value.trim() || 'Blok';
              this.plugin.cachedState = latest;
              await this.plugin.adapter.saveState(latest);
            })
        );

      new Setting(containerEl)
        .setName('默认视觉主题')
        .setDesc('黑（深色）/ 白（浅色）极简黑白双色')
        .addDropdown((dd) =>
          dd
            .addOption('void', '黑')
            .addOption('paper', '白')
            .setValue(freshState.theme === 'paper' ? 'paper' : 'void')
            .onChange(async (val) => {
              const latest = await this.plugin.adapter.loadState();
              latest.theme = val as ThemeId;
              this.plugin.cachedState = latest;
              await this.plugin.adapter.saveState(latest);
            })
        );
    });
  }
}
