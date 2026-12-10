import { test, expect, type Locator } from '@playwright/test';
import { stringify } from 'yaml';
import { launchObsidian, closeObsidian, setObsidianViewport, type ObsidianApp } from './obsidian';

const folder = `KanbanSwimlaneLabels-${Date.now()}`;
const boardPath = `${folder}/Board.base`;
const longLane = 'Waiting on the quarterly release review';
let instance: ObsidianApp;

async function openBoard(swimlaneLabelWidth: number) {
  await instance.page.evaluate(async ({ boardPath, content }) => {
    const app = (window as any).app;
    const existing = app.vault.getAbstractFileByPath(boardPath);
    if (existing) await app.vault.modify(existing, content);
    const file = existing ?? await app.vault.create(boardPath, content);
    await app.workspace.getLeaf(false).openFile(file);
  }, {
    boardPath,
    content: stringify({
      filters: { and: [`file.inFolder("${folder}")`] },
      views: [{
        type: 'tasknotesKanban', name: 'Board', groupBy: { property: 'status', direction: 'ASC' },
        swimLane: 'note.phase', columnWidth: 260, swimlaneLabelWidth,
      }],
    }),
  });
  await expect(lane(longLane)).toBeVisible();
}

function lane(name: string): Locator {
  return instance.page.locator(`.kanban-view__swimlane-label[data-swimlane-key="${name}"]`);
}

/** Line boxes of the lane name and the count, in page coordinates. */
function measureLabel(label: Locator) {
  return label.evaluate(element => {
    const lines = (node: Element) => {
      const range = document.createRange();
      range.selectNodeContents(node);
      return Array.from(range.getClientRects()).map(({ top, bottom, left, right }) => ({ top, bottom, left, right }));
    };
    const toggle = element.querySelector('.kanban-view__swimlane-toggle')!.getBoundingClientRect();
    const name = lines(element.querySelector('[aria-haspopup="dialog"]')!);
    const count = element.querySelector('.kanban-view__swimlane-count')!.getBoundingClientRect();
    return {
      label: element.getBoundingClientRect().toJSON(),
      toggleMiddle: (toggle.top + toggle.bottom) / 2,
      nameLines: name,
      count: count.toJSON(),
    };
  });
}

function expectChevronLevelWithFirstLine(box: Awaited<ReturnType<typeof measureLabel>>) {
  const first = box.nameLines[0];
  expect(box.toggleMiddle).toBeGreaterThan(first.top);
  expect(box.toggleMiddle).toBeLessThan(first.bottom);
}

test.beforeEach(async () => {
  instance = await launchObsidian();
  await setObsidianViewport(instance.page, { width: 1180, height: 800 });
  await instance.page.evaluate(async ({ folder, longLane }) => {
    const app = (window as any).app;
    const status = app.plugins.plugins.tasknotes.fieldMapper.toUserField('status');
    await app.vault.createFolder(folder);
    for (const [name, phase] of [['Draft the notes', longLane], ['Ship it', 'Now'], ['Tidy up', 'Now']]) {
      await app.vault.create(`${folder}/${name}.md`, `---\ntitle: ${name}\ntags: [task]\n${status}: open\nphase: ${phase}\n---\n`);
    }
  }, { folder, longLane });
});

test.afterEach(async () => {
  if (!instance) return;
  try {
    await instance.page.evaluate(async folder => {
      document.body.classList.remove('is-mobile');
      const app = (window as any).app;
      const fixture = app.vault.getAbstractFileByPath(folder);
      if (fixture) await app.vault.delete(fixture, true);
    }, folder);
  } finally {
    await closeObsidian(instance);
  }
});

test('a wrapped lane name keeps the chevron on its first line and the count after its last line', async () => {
  await openBoard(96);
  const box = await measureLabel(lane(longLane));
  expect(box.nameLines.length).toBeGreaterThan(1);
  expectChevronLevelWithFirstLine(box);

  const last = box.nameLines[box.nameLines.length - 1];
  expect(box.count.top).toBeGreaterThanOrEqual(last.top - 1);
  expect(box.count.top).toBeLessThan(last.bottom);
  expect(box.count.left).toBeGreaterThanOrEqual(last.right);
});

test('a single-line lane name has the chevron, name and count on one row', async () => {
  await openBoard(96);
  const box = await measureLabel(lane('Now'));
  expect(box.nameLines).toHaveLength(1);
  expectChevronLevelWithFirstLine(box);
  expect(box.count.top).toBeLessThan(box.nameLines[0].bottom);
});

test('a collapsed lane keeps the chevron level with the first line of its name', async () => {
  await openBoard(96);
  await lane(longLane).locator('.kanban-view__swimlane-toggle').click();
  await expect(lane(longLane).locator('..')).toHaveClass(/is-collapsed/);
  expectChevronLevelWithFirstLine(await measureLabel(lane(longLane)));
});

test('the count stays inside the label at the narrowest width', async () => {
  await openBoard(72);
  const box = await measureLabel(lane(longLane));
  expect(box.count.right).toBeLessThanOrEqual(box.label.right);
});

test('on phones the count sits on its own line below the name', async () => {
  await openBoard(96);
  await instance.page.evaluate(() => document.body.classList.add('is-mobile'));
  const box = await measureLabel(lane(longLane));
  const last = box.nameLines[box.nameLines.length - 1];
  expect(box.count.top).toBeGreaterThanOrEqual(last.bottom - 1);
});

test('on phones the resize grip is offered and widens the label column by dragging', async () => {
  await openBoard(96);
  await instance.page.evaluate(() => document.body.classList.add('is-mobile'));
  const grip = instance.page.locator('.kanban-view__swimlane-label-resize');
  await expect(grip).toBeVisible();
  const box = (await grip.boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(16);

  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await instance.page.mouse.move(x, y);
  await instance.page.mouse.down();
  await instance.page.mouse.move(x + 60, y, { steps: 5 });
  await instance.page.mouse.up();
  await expect.poll(() => lane(longLane).evaluate(label => Math.round(label.getBoundingClientRect().width))).toBe(156);
});
