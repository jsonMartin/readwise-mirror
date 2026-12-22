export const checks = [
  {
    name: 'SC7/KT7 plugin is enabled and loaded',
    async run(ctx) {
      const loaded = ctx.evalJs(`app.plugins.getPlugin('${ctx.pluginId}') ? true : false`);
      ctx.assertEqual(loaded, 'true', 'plugin is enabled and loaded');
    },
  },
  {
    name: 'SC7/KT7 core commands are registered',
    async run(ctx) {
      const required = ['download', 'test', 'delete', 'update'].map((suffix) => `${ctx.pluginId}:${suffix}`);
      // Obsidian empties then refills the command registry while the plugin
      // reloads, so a listing taken immediately after the reload is empty.
      const commandIds = await ctx.poll(
        () => {
          const { stdout } = ctx.vaultCli('commands', `filter=${ctx.pluginId}`);
          if (/(^|\n)\s*Error:/.test(stdout)) ctx.fail(`command listing failed: ${stdout}`);
          return stdout.split('\n').map((line) => line.trim()).filter(Boolean);
        },
        (ids) => required.every((id) => ids.includes(id)),
      );
      const missing = required.filter((id) => !commandIds.includes(id));
      if (missing.length > 0) ctx.fail(`missing commands: ${missing.join(', ')}; got: ${commandIds.join(', ')}`);
    },
  },
  {
    name: 'SC7/KT7 settings tab renders',
    async run(ctx) {
      const registered = ctx.evalJs(
        `(app.setting.pluginTabs || []).some(function(t) { return t.id === '${ctx.pluginId}'; }) ? true : false`,
      );
      ctx.assertEqual(registered, 'true', 'settings tab is registered');

      let opened = false;
      try {
        ctx.evalJs("app.setting.open(); 'opened'");
        opened = true;
        const state = await ctx.poll(
          () => {
            ctx.evalJs(`app.setting.openTabById('${ctx.pluginId}'); 'selected'`);
            return ctx.evalJson(`(function() {
              var tab = app.setting.activeTab;
              if (!tab || tab.id !== '${ctx.pluginId}') return JSON.stringify({ active: false, content: 0 });
              tab.display();
              return JSON.stringify({
                active: true,
                content: tab.containerEl.querySelectorAll('.setting-item').length + tab.containerEl.children.length
              });
            })()`);
          },
          (value) => value.active && value.content > 0,
        );
        if (!state.active || state.content <= 0) {
          ctx.fail(`settings tab did not render content: ${JSON.stringify(state)}`);
        }
      } finally {
        if (opened) ctx.evalJs("app.setting.close(); 'closed'");
      }
    },
  },
];
