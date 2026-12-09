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

    new Setting(containerEl)
      .setName('归档根目录')
      .setDesc('月度日记卷、书影音归档与加密密文在库内的保存目录')
      .addText((text) =>
        text
          .setPlaceholder('Blok')
          .setValue(this.plugin.cachedState.baseFolder)
          .onChange(async (value) => {
            this.plugin.cachedState.baseFolder = value.trim() || 'Blok';
            await this.plugin.saveData(this.plugin.cachedState);
          })
      );

    new Setting(containerEl)
      .setName('默认视觉主题')
      .setDesc('黑（深色）/ 白（浅色）极简黑白双色')
      .addDropdown((dd) =>
        dd
          .addOption('void', '黑')
          .addOption('paper', '白')
          .setValue(this.plugin.cachedState.theme)
          .onChange(async (val) => {
            this.plugin.cachedState.theme = val as ThemeId;
            await this.plugin.saveData(this.plugin.cachedState);
          })
      );
  }
}
