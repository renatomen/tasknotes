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
  const left = async () => (await instance.page.locator(`${bar('Busy')} .kanban-view__swimlane-label-content`).boundingBox())!.x;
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

for (const width of [1100, 600]) {
  test(`the name bar lines up with the swimlane's columns at rest and scrolled sideways (${width}px wide)`, async () => {
    await setObsidianViewport(instance.page, { width, height: 700 });
    const board = instance.page.locator(activeBoard);
    const edges = () => board.evaluate(el => {
      const row = el.querySelector<HTMLElement>('.kanban-view__swimlane-label[data-swimlane-key="Busy"]')!.parentElement!;
      const visible = (box: DOMRect) => {
        const view = el.getBoundingClientRect();
        return [Math.round(Math.max(box.left, view.left)), Math.round(Math.min(box.right, view.right))];
      };
      const cells = Array.from(row.querySelectorAll(':scope > .kanban-view__swimlane-column')).map(cell => cell.getBoundingClientRect());
      const columns = new DOMRect(cells[0].left, 0, cells[cells.length - 1].right - cells[0].left, 1);
      return { bar: visible(row.querySelector('.kanban-view__swimlane-label')!.getBoundingClientRect()), columns: visible(columns) };
    });
    for (const scrollLeft of [0, 200, 100000]) {
      await board.evaluate((el, left) => { el.scrollLeft = left; }, scrollLeft);
      const { bar, columns } = await edges();
      expect(bar).toEqual(columns);
    }
    await board.evaluate(el => { el.scrollLeft = 0; });
    await setObsidianViewport(instance.page, { width: 1100, height: 700 });
  });
}

test.describe('with a column collapsed', () => {
  const toggleCollapsed = async (column: string) => {
    const headers = instance.page.locator(`${activeBoard} .kanban-view__swimlane-row--header`);
    const before = await headers.elementHandle();
    await headers.locator(`.kanban-view__column-header-cell[data-column-key="${column}"] .kanban-view__column-collapse-button`)
      .evaluate(button => (button as HTMLElement).click());
    await instance.page.waitForFunction(header => !header?.isConnected, before);
  };

  test.beforeAll(async () => {
    await setObsidianViewport(instance.page, { width: 900, height: 520 });
    await toggleCollapsed('done');
    await expect(instance.page.locator(`${activeBoard} .kanban-view__column-header-cell[data-column-key="done"]`)).toHaveClass(/kanban-view__column--collapsed/);
  });

  test.afterAll(async () => {
    await toggleCollapsed('done');
    await setObsidianViewport(instance.page, { width: 1100, height: 700 });
  });

  test('the name still stays at the left while the board scrolls sideways', async () => {
    const board = instance.page.locator(activeBoard);
    const left = async () => (await instance.page.locator(`${bar('Busy')} .kanban-view__swimlane-label-content`).boundingBox())!.x;
    const before = await left();
    await board.evaluate(el => { el.scrollLeft = 400; });
    await expect.poll(() => board.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
    expect(await left()).toBeCloseTo(before, 0);
    await board.evaluate(el => { el.scrollLeft = 0; });
  });

  test('the name still stays below the column headers while its lane scrolls up', async () => {
    const board = instance.page.locator(activeBoard);
    const header = instance.page.locator(`${activeBoard} .kanban-view__swimlane-row--header`);
    await board.evaluate(el => { el.scrollTop = 200; });
    await expect.poll(() => board.evaluate(el => el.scrollTop)).toBeGreaterThan(100);
    const box = (await header.boundingBox())!;
    const barTop = (await instance.page.locator(bar('Busy')).boundingBox())!.y;
    expect(Math.abs(barTop - (box.y + box.height))).toBeLessThanOrEqual(2);
    await board.evaluate(el => { el.scrollTop = 0; });
  });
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
