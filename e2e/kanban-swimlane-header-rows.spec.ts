import { test, expect } from '@playwright/test';
import { stringify } from 'yaml';
import { launchObsidian, closeObsidian, setObsidianViewport, type ObsidianApp } from './obsidian';

const folder = `SwimlaneHeaderRows-${Date.now()}`;
const basePath = `${folder}/Board.base`;
const longLane = 'Waiting on the quarterly release review with the finance team';
let instance: ObsidianApp;

const activeBoard = '.workspace-leaf.mod-active .kanban-view__board';

test.beforeAll(async () => {
  instance = await launchObsidian();
  await setObsidianViewport(instance.page, { width: 1100, height: 700 });
  await instance.page.evaluate(async ({ folder, basePath, content, longLane }) => {
    const app = (window as any).app;
    const plugin = app.plugins.plugins.tasknotes;
    const status = plugin.fieldMapper.toUserField('status');
    await app.vault.createFolder(folder);
    const note = (name: string, state: string, lane: string) =>
      app.vault.create(`${folder}/${name}.md`, `---\n${status}: ${state}\nlane: ${lane}\ntags: [${plugin.settings.taskTag}]\n---\n`);
    for (let i = 0; i < 16; i++) await note(`Busy ${i}`, 'open', 'Busy');
    await note('Long one', 'in-progress', longLane);
    await note('Done one', 'done', 'Quiet');
    await app.vault.create(basePath, content);
    await app.workspace.getLeaf(false).openFile(app.vault.getAbstractFileByPath(basePath));
  }, {
    folder,
    basePath,
    longLane,
    content: stringify({
      views: [{
        type: 'tasknotesKanban',
        name: 'Board',
        filters: { and: [`file.inFolder("${folder}")`, 'file.ext == "md"'] },
        groupBy: { property: 'status', direction: 'ASC' },
        swimLane: 'note.lane',
        columnWidth: 420,
      }],
    }),
  });
  await instance.page.locator(`${activeBoard} .kanban-view__swimlane-column`).first().waitFor();
});

test.afterAll(async () => {
  if (!instance) return;
  try {
    await instance.page.evaluate(async folder => {
      await (window as any).app.vault.adapter.rmdir(folder, true);
    }, folder);
  } finally {
    await closeObsidian(instance);
  }
});

const bar = (lane: string) => `${activeBoard} .kanban-view__swimlane-label[data-swimlane-key="${lane}"]`;

test('a long swimlane name shows in full on one line', async () => {
  const title = instance.page.locator(`${bar(longLane)} .kanban-view__swimlane-title`);
  const { scrollWidth, clientWidth, height, lineHeight } = await title.evaluate(el => ({
    scrollWidth: el.scrollWidth,
    clientWidth: el.clientWidth,
    height: el.getBoundingClientRect().height,
    lineHeight: parseFloat(getComputedStyle(el).lineHeight) || 20,
  }));
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
  expect(height).toBeLessThan(lineHeight * 1.8);
});

test('the lane cells are not cut off below the name bar', async () => {
  const cut = await instance.page.locator(`${activeBoard} .kanban-view__swimlane-row`).evaluateAll(rows =>
    rows.flatMap(row => Array.from(row.querySelectorAll<HTMLElement>(':scope > .kanban-view__swimlane-column'))
      .filter(cell => cell.getBoundingClientRect().bottom > row.getBoundingClientRect().bottom + 1)
      .map(cell => cell.dataset.swimlane)));
  expect(cut).toEqual([]);
});

test('the name stays at the left while the board scrolls sideways', async () => {
  const board = instance.page.locator(activeBoard);
  const left = async () => (await instance.page.locator(bar('Busy')).boundingBox())!.x;
  const before = await left();
  await board.evaluate(el => { el.scrollLeft = 500; });
  await expect.poll(() => board.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
  expect(await left()).toBeCloseTo(before, 0);
  await expect(instance.page.locator(`${bar('Busy')} .kanban-view__swimlane-title`)).toBeInViewport();
  await board.evaluate(el => { el.scrollLeft = 0; });
});

test('the name stays below the column headers while its lane scrolls up', async () => {
  await setObsidianViewport(instance.page, { width: 1100, height: 520 });
  const board = instance.page.locator(activeBoard);
  const header = instance.page.locator(`${activeBoard} .kanban-view__swimlane-row--header`);
  await board.evaluate(el => { el.scrollTop = 200; });
  await expect.poll(() => board.evaluate(el => el.scrollTop)).toBeGreaterThan(100);
  const headerBottom = (await header.boundingBox())!.y + (await header.boundingBox())!.height;
  const barTop = (await instance.page.locator(bar('Busy')).boundingBox())!.y;
  expect(Math.abs(barTop - headerBottom)).toBeLessThanOrEqual(2);
  await board.evaluate(el => { el.scrollTop = 0; });
  await setObsidianViewport(instance.page, { width: 1100, height: 700 });
});

test.describe('on phones', () => {
  test.beforeAll(async () => {
    await setObsidianViewport(instance.page, { width: 700, height: 800 });
    await instance.page.evaluate(() => document.body.classList.add('is-mobile'));
  });

  test.afterAll(async () => {
    await instance.page.evaluate(() => document.body.classList.remove('is-mobile'));
    await setObsidianViewport(instance.page, { width: 1100, height: 700 });
  });

  test('a long swimlane name wraps instead of being cut short', async () => {
    const title = instance.page.locator(`${bar(longLane)} .kanban-view__swimlane-title`);
    await expect.poll(() => title.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    expect(await title.evaluate(el => getComputedStyle(el).whiteSpace)).not.toBe('nowrap');
  });
});
