import { test, expect } from '@playwright/test';
import { stringify } from 'yaml';
import { launchObsidian, closeObsidian, setObsidianViewport, type ObsidianApp } from './obsidian';

const folder = `KanbanCountPills-${Date.now()}`;
const activeBoard = '.workspace-leaf.mod-active .kanban-view__board';
let instance: ObsidianApp;

const board = (name: string, extra: Record<string, unknown> = {}) => ({
  type: 'tasknotesKanban',
  name,
  filters: { and: [`file.inFolder("${folder}")`, 'file.ext == "md"'] },
  groupBy: { property: 'status', direction: 'ASC' },
  wipLimits: { 'in-progress': 1 },
  ...extra,
});

const showView = (name: string) => instance.page.evaluate(async path => {
  const app = (window as any).app;
  await app.workspace.getLeaf(false).openFile(app.vault.getAbstractFileByPath(path));
}, `${folder}/${name}.base`);

const pills = (selector: string) => instance.page.locator(`${activeBoard} ${selector}`).evaluateAll(counts => counts.map(count => {
  const style = getComputedStyle(count);
  const box = count.getBoundingClientRect();
  return {
    text: count.textContent,
    shown: box.height > 0,
    filled: style.backgroundColor !== 'rgba(0, 0, 0, 0)',
    rounded: parseFloat(style.borderTopLeftRadius) >= box.height / 2 - 1,
    background: style.backgroundColor,
    color: style.color,
  };
}));

type Pill = Awaited<ReturnType<typeof pills>>[number];
const notPills = (counts: Pill[]) => counts.filter(count => count.shown && (!count.filled || !count.rounded || /[()]/.test(count.text ?? '')));

test.beforeAll(async () => {
  instance = await launchObsidian();
  await setObsidianViewport(instance.page, { width: 1200, height: 700 });
  originalTheme = await instance.page.evaluate(() => document.body.classList.contains('theme-dark') ? 'theme-dark' : 'theme-light');
  await instance.page.evaluate(async ({ folder, bases }) => {
    const app = (window as any).app;
    const plugin = app.plugins.plugins.tasknotes;
    const status = plugin.fieldMapper.toUserField('status');
    await app.vault.createFolder(folder);
    const note = (name: string, state: string, lane: string) =>
      app.vault.create(`${folder}/${name}.md`, `---\n${status}: ${state}\nlane: ${lane}\ntags: [${plugin.settings.taskTag}]\n---\n`);
    await note('Open one', 'open', 'Busy');
    await note('Open two', 'open', 'Quiet');
    await note('Started one', 'in-progress', 'Busy');
    await note('Started two', 'in-progress', 'Busy');
    for (const [name, content] of Object.entries(bases)) await app.vault.create(`${folder}/${name}.base`, content);
  }, {
    folder,
    bases: {
      Columns: stringify({ views: [board('Columns')] }),
      Lanes: stringify({ views: [board('Lanes', { swimLane: 'note.lane' })] }),
    },
  });
});

let originalTheme = '';

test.afterAll(async () => {
  if (!instance) return;
  await instance.page.evaluate(async ({ folder, originalTheme }) => {
    document.body.classList.remove('theme-dark', 'theme-light');
    if (originalTheme) document.body.classList.add(originalTheme);
    const app = (window as any).app;
    const fixture = app.vault.getAbstractFileByPath(folder);
    if (fixture) await app.vault.delete(fixture, true);
  }, { folder, originalTheme });
  await closeObsidian(instance);
});

for (const theme of ['light', 'dark'] as const) {
  test.describe(`in the ${theme} theme`, () => {
    test.beforeAll(async () => {
      await instance.page.evaluate(theme => {
        document.body.classList.toggle('theme-dark', theme === 'dark');
        document.body.classList.toggle('theme-light', theme === 'light');
      }, theme);
    });

    test('column counts show as pills with the bare number and any limit', async () => {
      await showView('Columns');
      await expect.poll(async () => (await pills('.kanban-view__column-count')).filter(count => count.shown).map(count => count.text))
        .toEqual(expect.arrayContaining(['2', '2/1']));
      const counts = await pills('.kanban-view__column-count');
      expect(notPills(counts)).toEqual([]);
    });

    test('a count over its column limit stands out from the other pills', async () => {
      await showView('Columns');
      await expect.poll(async () => (await pills('.kanban-view__column-count')).some(count => count.text === '2/1')).toBe(true);
      const counts = await pills('.kanban-view__column-count');
      const over = counts.find(count => count.text === '2/1')!;
      const plain = counts.find(count => count.text === '2')!;
      expect(over.background).not.toBe(plain.background);
      expect(over.color).not.toBe(plain.color);
    });

    test('swimlane totals show as the same pills as the column counts', async () => {
      await showView('Lanes');
      await expect.poll(async () => (await pills('.kanban-view__swimlane-count')).filter(count => count.shown).map(count => count.text))
        .toEqual(['3', '1']);
      const totals = await pills('.kanban-view__swimlane-count');
      const columns = (await pills('.kanban-view__column-count')).filter(count => count.shown);
      expect(notPills(totals)).toEqual([]);
      expect(new Set(totals.map(count => count.background))).toEqual(new Set([columns.find(count => count.text === '2')!.background]));
    });

    test('swimlane bar column counts show as the same pills as the column counts', async () => {
      await showView('Lanes');
      await expect.poll(async () => (await pills('.kanban-view__swimlane-column-count')).filter(count => count.shown).length).toBeGreaterThan(0);
      const laneCounts = await pills('.kanban-view__swimlane-column-count');
      const columns = (await pills('.kanban-view__column-count')).filter(count => count.shown);
      expect(notPills(laneCounts)).toEqual([]);
      expect(new Set(laneCounts.map(count => count.background))).toEqual(new Set([columns.find(count => count.text === '2')!.background]));
    });
  });
}
