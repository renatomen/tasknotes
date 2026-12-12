import { test, expect } from '@playwright/test';
import { stringify } from 'yaml';
import { launchObsidian, closeObsidian, setObsidianViewport, type ObsidianApp } from './obsidian';

const folder = `SwimlaneHeaderRows-${Date.now()}`;
const basePath = `${folder}/Board.base`;
const longLane = 'Waiting on the quarterly release review with the finance team and the external auditors';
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
    for (let i = 0; i < 24; i++) await note(`Busy ${i}`, 'open', 'Busy');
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
  await expect(instance.page.locator(`${activeBoard} .kanban-view__swimlane-label`)).toHaveCount(3);
});

test.afterAll(async () => {
  if (!instance) return;
  await instance.page.evaluate(async folder => {
    const app = (window as any).app;
    const fixture = app.vault.getAbstractFileByPath(folder);
    if (fixture) await app.vault.delete(fixture, true);
  }, folder);
  await closeObsidian(instance);
});

test.afterEach(async () => {
  await instance.page.locator(activeBoard).evaluate(el => el.scrollTo({ top: 0, left: 0 }));
});

const bar = (lane: string) => `${activeBoard} .kanban-view__swimlane-label[data-swimlane-key="${lane}"]`;
const board = () => instance.page.locator(activeBoard);
const scrollBoard = async (position: { top?: number; left?: number }) => {
  await board().evaluate((el, position) => el.scrollTo(position), position);
  await instance.page.evaluate(() => new Promise(requestAnimationFrame));
};
const nameBox = async (lane = 'Busy') => (await instance.page.locator(`${bar(lane)} .kanban-view__swimlane-label-content`).boundingBox())!;
const barGapBelowHeader = async (lane = 'Busy') => {
  const header = (await instance.page.locator(`${activeBoard} .kanban-view__swimlane-row--header`).boundingBox())!;
  const laneBar = (await instance.page.locator(bar(lane)).boundingBox())!;
  return Math.abs(laneBar.y - (header.y + header.height));
};

const swimlaneTotals = () => instance.page.locator(`${activeBoard} .kanban-view__swimlane-label`).evaluateAll(labels =>
  labels.map(label => {
    const total = label.querySelector('.kanban-view__swimlane-count')!.getBoundingClientRect();
    const name = label.querySelector('.kanban-view__swimlane-title')!.getBoundingClientRect();
    return { lane: (label as HTMLElement).dataset.swimlaneKey, end: total.right, gap: total.left - name.right, rightOfName: total.left >= name.right - 1 };
  }));

const expectTotalsInOneColumnRightOfTheNames = async () => {
  const totals = await swimlaneTotals();
  expect(totals).toHaveLength(3);
  expect(totals.filter(total => !total.rightOfName)).toEqual([]);
  const ends = totals.filter(total => total.lane !== longLane).map(total => total.end);
  expect(Math.round(Math.max(...ends) - Math.min(...ends)), 'px between the swimlane totals\' end edges').toBeLessThanOrEqual(1);
};

test('a swimlane name longer than a column takes the room it needs, with its total right after it', async () => {
  await setObsidianViewport(instance.page, { width: 1100, height: 700 });
  await expect.poll(async () => (await swimlaneTotals()).find(total => total.lane === longLane)!.gap).toBeLessThanOrEqual(8);
  const totals = await swimlaneTotals();
  expect(totals.find(total => total.lane === longLane)!.end).toBeGreaterThan(Math.max(...totals.filter(total => total.lane !== longLane).map(total => total.end)));
});

test('every swimlane total sits right of its name, in one column for names that fit a column', async () => {
  await setObsidianViewport(instance.page, { width: 1100, height: 700 });
  await expect(expectTotalsInOneColumnRightOfTheNames).toPass();
});

const longNameLayout = () => instance.page.locator(bar(longLane)).evaluate(label => {
  const title = label.querySelector<HTMLElement>('.kanban-view__swimlane-title')!;
  const total = label.querySelector('.kanban-view__swimlane-count')!.getBoundingClientRect();
  const name = label.querySelector('.kanban-view__swimlane-label-content')!.getBoundingClientRect();
  const boardEl = label.closest<HTMLElement>('.kanban-view__board')!;
  const boardBox = boardEl.getBoundingClientRect();
  const contentRight = boardBox.left + boardEl.clientLeft + boardEl.clientWidth - parseFloat(getComputedStyle(boardEl).paddingRight);
  const box = title.getBoundingClientRect();
  const style = getComputedStyle(title);
  return {
    cut: title.scrollWidth > title.clientWidth,
    ellipsis: style.textOverflow === 'ellipsis',
    oneLine: box.height < (parseFloat(style.lineHeight) || 20) * 1.5,
    totalOnNameRow: Math.abs(total.top + total.height / 2 - (box.top + box.height / 2)) <= 2,
    totalAfterName: total.left >= box.right - 1,
    totalInsideBoard: total.right <= contentRight + 1,
    spareBar: Math.round(boardBox.right - name.right),
  };
});

test('a long swimlane name that fits the bar shows in full, on one line, with its total on the same row', async () => {
  await setObsidianViewport(instance.page, { width: 1100, height: 700 });
  await expect.poll(longNameLayout).toMatchObject({ cut: false, oneLine: true, totalOnNameRow: true, totalAfterName: true });
});

test('a swimlane name too long for the bar is cut short with an ellipsis and keeps its full name for screen readers', async () => {
  await setObsidianViewport(instance.page, { width: 560, height: 700 });
  try {
    await expect.poll(longNameLayout).toMatchObject({ cut: true, ellipsis: true, oneLine: true, totalOnNameRow: true, totalAfterName: true, totalInsideBoard: true });
    await expect(instance.page.locator(`${bar(longLane)} .kanban-view__swimlane-title`)).toHaveAttribute('aria-label', longLane);
  } finally {
    await setObsidianViewport(instance.page, { width: 1100, height: 700 });
  }
});

test('the lane cells are not cut off below the name bar', async () => {
  await setObsidianViewport(instance.page, { width: 1100, height: 700 });
  await expect.poll(() => instance.page.locator(`${activeBoard} .kanban-view__swimlane-row`).evaluateAll(rows => {
    const cells = rows.flatMap(row => Array.from(row.querySelectorAll<HTMLElement>(':scope > .kanban-view__swimlane-column'))
      .map(cell => ({ cell, rowBottom: row.getBoundingClientRect().bottom })));
    if (cells.length === 0) return ['no lane cells on the board'];
    const busyReachesItsCap = rows.some(row => row.querySelector('[data-swimlane="Busy"]')
      && row.getBoundingClientRect().height >= parseFloat(getComputedStyle(row).maxHeight) - 1);
    if (!busyReachesItsCap) return ['the Busy lane does not reach its height cap'];
    return cells.filter(({ cell, rowBottom }) => cell.getBoundingClientRect().bottom > rowBottom + 1)
      .map(({ cell }) => cell.dataset.swimlane);
  })).toEqual([]);
});

test('the name stays at the left while the board scrolls sideways', async () => {
  await setObsidianViewport(instance.page, { width: 1100, height: 700 });
  const before = (await nameBox()).x;
  await scrollBoard({ left: 500 });
  expect(await board().evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
  await expect.poll(async () => Math.abs((await nameBox()).x - before), 'px the name moved').toBeLessThan(1);
  await expect(instance.page.locator(`${bar('Busy')} .kanban-view__swimlane-title`)).toBeInViewport();
});

test('the name stays at the right while a right-to-left board scrolls sideways', async () => {
  await setObsidianViewport(instance.page, { width: 1100, height: 700 });
  await instance.page.evaluate(() => {
    document.body.dir = 'rtl';
    document.body.classList.add('mod-rtl');
  });
  try {
    const before = await nameBox();
    await scrollBoard({ left: -500 });
    expect(await board().evaluate(el => el.scrollLeft)).toBeLessThan(0);
    await expect.poll(async () => { const after = await nameBox(); return Math.abs(after.x + after.width - (before.x + before.width)); }, 'px the name moved').toBeLessThan(1);
    await expect(instance.page.locator(`${bar('Busy')} .kanban-view__swimlane-title`)).toBeInViewport();
  } finally {
    await instance.page.evaluate(() => {
      document.body.dir = '';
      document.body.classList.remove('mod-rtl');
    });
  }
});

test('the drag grip shown on hover does not cover the swimlane count', async () => {
  await setObsidianViewport(instance.page, { width: 1100, height: 700 });
  await instance.page.locator(bar('Busy')).hover();
  await expect.poll(() => instance.page.locator(`${bar('Busy')} .kanban-view__swimlane-count`).evaluate(count => {
    const box = count.getBoundingClientRect();
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    return hit === count ? null : hit?.className ?? 'nothing';
  }), { message: 'what covers the swimlane count' }).toBeNull();
});

test('the name stays below the column headers while its lane scrolls up', async () => {
  await setObsidianViewport(instance.page, { width: 1100, height: 520 });
  await scrollBoard({ top: 200 });
  expect(await board().evaluate(el => el.scrollTop)).toBeGreaterThan(100);
  await expect.poll(() => barGapBelowHeader()).toBeLessThanOrEqual(2);
});

for (const width of [1100, 600]) {
  test(`the name bar lines up with the swimlane's columns at rest and scrolled sideways (${width}px wide)`, async () => {
    await setObsidianViewport(instance.page, { width, height: 700 });
    const edges = () => board().evaluate(el => {
      const row = el.querySelector<HTMLElement>('.kanban-view__swimlane-label[data-swimlane-key="Busy"]')!.parentElement!;
      const visible = (box: DOMRect) => {
        const view = el.getBoundingClientRect();
        return [Math.round(Math.max(box.left, view.left)), Math.round(Math.min(box.right, view.right))];
      };
      const cells = Array.from(row.querySelectorAll(':scope > .kanban-view__swimlane-column')).map(cell => cell.getBoundingClientRect());
      const columns = new DOMRect(cells[0].left, 0, cells[cells.length - 1].right - cells[0].left, 1);
      return { bar: visible(row.querySelector('.kanban-view__swimlane-label')!.getBoundingClientRect()), columns: visible(columns) };
    });
    for (const left of [0, 200, 100000]) {
      await scrollBoard({ left });
      const { bar, columns } = await edges();
      expect(bar, `scrolled to ${left}`).toEqual(columns);
    }
  });
}

const countsOverTheirColumns = (lane: string) => instance.page.locator(bar(lane)).evaluate(async label => {
  const row = label.parentElement!;
  const board = row.closest<HTMLElement>('.kanban-view__board')!;
  row.scrollIntoView({ block: 'center' });
  await new Promise(requestAnimationFrame);
  const view = board.getBoundingClientRect();
  return Array.from(label.querySelectorAll<HTMLElement>('.kanban-view__swimlane-column-count')).map(count => {
    const column = count.dataset.countColumn;
    const cell = row.querySelector<HTMLElement>(`:scope > .kanban-view__swimlane-column[data-column="${column}"]`)!.getBoundingClientRect();
    const box = count.getBoundingClientRect();
    const onScreen = box.left >= view.left && box.right <= view.right && box.top >= view.top && box.bottom <= view.bottom;
    const shown = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2) === count;
    const offCentre = Math.round(box.left + box.width / 2 - (cell.left + cell.width / 2));
    return { column, inside: box.width > 0 && box.left >= cell.left - 1 && box.right <= cell.right + 1, onScreen, shown, offCentre };
  });
});

test('each column card count in the name bar sits above its column', async () => {
  await setObsidianViewport(instance.page, { width: 1100, height: 700 });
  const counts = await countsOverTheirColumns('Busy');
  const headerCount = await instance.page.locator(`${activeBoard} .kanban-view__swimlane-row--header .kanban-view__column-header-cell`).count();
  expect(counts).toHaveLength(headerCount);
  expect(counts.filter(count => !count.inside)).toEqual([]);
});

const countsOffTheirHeaderCounts = async (lane: string) => {
  const offsets = await instance.page.locator(bar(lane)).evaluate(label => {
    const board = label.closest<HTMLElement>('.kanban-view__board')!;
    const box = (el: Element) => {
      const { left, width } = el.getBoundingClientRect();
      return { x: left + width / 2 };
    };
    const expandedHeaderCounts = board.querySelectorAll<HTMLElement>('.kanban-view__column-header-cell:not(.kanban-view__column--collapsed) .kanban-view__column-count');
    return Array.from(expandedHeaderCounts).map(headerCount => {
      const column = headerCount.closest<HTMLElement>('[data-column-key]')!.dataset.columnKey;
      const own = box(label.querySelector(`.kanban-view__swimlane-column-count[data-count-column="${column}"]`)!);
      const header = box(headerCount);
      return { column, fromHeaderCount: Math.round(own.x - header.x) };
    });
  });
  expect(offsets.length).toBeGreaterThan(1);
  return offsets.filter(count => Math.abs(count.fromHeaderCount) > 1);
};

test('each column card count in the name bar sits centred under the column header\'s count', async () => {
  await setObsidianViewport(instance.page, { width: 1100, height: 700 });
  expect(await countsOffTheirHeaderCounts('Busy')).toEqual([]);
});

test('hovering a column of the name bar shows that column\'s add button next to its count', async () => {
  await setObsidianViewport(instance.page, { width: 1100, height: 700 });
  const slot = instance.page.locator(`${bar('Busy')} .kanban-view__swimlane-label-slot:has(> [data-count-column="open"])`);
  const add = slot.locator('.kanban-view__add-task-button');
  await instance.page.mouse.move(0, 0);
  await expect(add).toHaveCSS('opacity', '0');
  await slot.locator('[data-count-column="open"]').hover();
  await expect(add).toHaveCSS('opacity', '1');
  await expect(add).toHaveAttribute('aria-label', /open.*Busy/i);
});

const fixtureCollapsed = ['none'];

const collapseOnly = async (collapsed: string[]) => {
  const cells = instance.page.locator(`${activeBoard} .kanban-view__column-header-cell`);
  const current = await cells.evaluateAll(headers => headers.map(header =>
    [(header as HTMLElement).dataset.columnKey!, header.classList.contains('kanban-view__column--collapsed')] as const));
  for (const [column, isCollapsed] of current) {
    if (!['none', 'open', 'in-progress', 'done'].includes(column) || isCollapsed === collapsed.includes(column)) continue;
    const headers = instance.page.locator(`${activeBoard} .kanban-view__swimlane-row--header`);
    const before = await headers.elementHandle();
    await headers.locator(`.kanban-view__column-header-cell[data-column-key="${column}"] .kanban-view__column-collapse-button`)
      .evaluate(button => (button as HTMLElement).click());
    await instance.page.waitForFunction(header => !header?.isConnected, before);
  }
};

test('a swimlane name keeps room to be read on a narrow board', async () => {
  await setObsidianViewport(instance.page, { width: 1100, height: 700 });
  const board = instance.page.locator(activeBoard);
  await board.evaluate(element => { element.style.width = '220px'; });
  try {
    const narrowTitles = () => instance.page.locator(`${activeBoard} .kanban-view__swimlane-title`).evaluateAll(titles =>
      titles.map(title => Math.round(title.getBoundingClientRect().width)).filter(width => width < 60));
    await expect.poll(narrowTitles).toEqual([]);
  } finally {
    await board.evaluate(element => { element.style.width = ''; });
  }
});

test('a focused add button scrolled under a pinned swimlane name comes out in front of it', async () => {
  await setObsidianViewport(instance.page, { width: 1100, height: 700 });
  await collapseOnly([]);
  try {
    const shown = await instance.page.locator(bar(longLane)).evaluate(async label => {
      label.scrollIntoView({ block: 'center', inline: 'start' });
      const name = label.querySelector<HTMLElement>('.kanban-view__swimlane-label-content')!.getBoundingClientRect();
      const button = Array.from(label.querySelectorAll<HTMLElement>('.kanban-view__swimlane-label-slot .kanban-view__add-task-button'))
        .find(candidate => candidate.getBoundingClientRect().left > name.right);
      if (!button) return null;
      label.closest<HTMLElement>('.kanban-view__board')!.scrollLeft += button.getBoundingClientRect().left - (name.left + name.width / 2);
      button.focus({ preventScroll: true });
      await new Promise(requestAnimationFrame);
      const box = button.getBoundingClientRect();
      return document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)?.closest('button') === button;
    });
    expect(shown).toBe(true);
  } finally {
    await instance.page.locator(activeBoard).evaluate(board => { board.scrollLeft = 0; });
    await instance.page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await collapseOnly(fixtureCollapsed);
  }
});

test('an add button scrolled under a pinned swimlane name passes behind it', async () => {
  await setObsidianViewport(instance.page, { width: 1100, height: 700 });
  await collapseOnly([]);
  try {
    const covered = await instance.page.locator(bar(longLane)).evaluate(async label => {
      label.scrollIntoView({ block: 'center', inline: 'start' });
      const content = label.querySelector<HTMLElement>('.kanban-view__swimlane-label-content')!;
      const name = content.getBoundingClientRect();
      const button = Array.from(label.querySelectorAll<HTMLElement>('.kanban-view__swimlane-label-slot .kanban-view__add-task-button'))
        .find(candidate => candidate.getBoundingClientRect().left > name.right);
      if (!button) return null;
      label.closest<HTMLElement>('.kanban-view__board')!.scrollLeft += button.getBoundingClientRect().left - (name.left + name.width / 2);
      await new Promise(requestAnimationFrame);
      const box = button.getBoundingClientRect();
      const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      return { underName: box.left < content.getBoundingClientRect().right, nameOnTop: !!hit && content.contains(hit) };
    });
    expect(covered, 'an add button that starts after the long name').not.toBeNull();
    expect(covered).toEqual({ underName: true, nameOnTop: true });
  } finally {
    await instance.page.locator(activeBoard).evaluate(board => { board.scrollLeft = 0; });
    await collapseOnly(fixtureCollapsed);
  }
});

test('a board scrolled to its end stays there when the counts below the swimlane names are measured again', async () => {
  await setObsidianViewport(instance.page, { width: 1100, height: 700 });
  await collapseOnly(fixtureCollapsed);
  await expect.poll(() => instance.page.locator(`${activeBoard} .kanban-view__swimlane-label--counts-below`).count(),
    'swimlanes with their counts below the name').toBeGreaterThan(0);
  // Less overflow than one line of counts, so a pass that drops the lines while measuring loses the whole scroll
  const overflowBy = (px: number) => board().evaluate(async (el, px) => {
    el.style.flex = 'none';
    el.style.height = `${el.getBoundingClientRect().height + el.scrollHeight - el.clientHeight - px}px`;
    for (let frame = 0; frame < 2; frame++) await new Promise(requestAnimationFrame);
    return el.scrollHeight - el.clientHeight;
  }, px);
  try {
    expect(await overflowBy(8), 'px the board overflows').toBe(8);
    await scrollBoard({ top: 8 });
    expect(await board().evaluate(el => el.scrollTop), 'scrolled to the end').toBe(8);
    expect(await overflowBy(9), 'px the board overflows').toBe(9);
    expect(await board().evaluate(el => el.scrollTop), 'scroll position after the board resized').toBe(8);
  } finally {
    await board().evaluate(el => { el.style.flex = ''; el.style.height = ''; });
  }
});

const countsMeetingTheName = () => instance.page.locator(`${activeBoard} .kanban-view__swimlane-label`).evaluateAll(labels =>
  labels.flatMap(label => {
    const name = label.querySelector('.kanban-view__swimlane-label-content')!.getBoundingClientRect();
    return Array.from(label.querySelectorAll<HTMLElement>('.kanban-view__swimlane-column-count'))
      .map(count => ({ count, box: count.getBoundingClientRect() }))
      .filter(({ box }) => box.width > 0 && box.left < name.right && box.right > name.left && box.top < name.bottom && box.bottom > name.top)
      .map(({ count }) => `${(label as HTMLElement).dataset.swimlaneKey}: ${count.dataset.countColumn}`);
  }));

const namesCovered = async () => {
  const lanes = await instance.page.locator(`${activeBoard} .kanban-view__swimlane-label`)
    .evaluateAll(labels => labels.map(label => (label as HTMLElement).dataset.swimlaneKey!));
  const covered = lanes.length === 0 ? ['no swimlane names on the board'] : [];
  for (const lane of lanes) {
    await instance.page.locator(bar(lane)).evaluate(label => label.scrollIntoView({ block: 'center', inline: 'nearest' }));
    await instance.page.evaluate(() => new Promise(requestAnimationFrame));
    covered.push(...await instance.page.locator(bar(lane)).evaluate(label => {
      const content = label.querySelector<HTMLElement>('.kanban-view__swimlane-label-content')!;
      const { left, right, top, bottom } = label.querySelector('.kanban-view__swimlane-title')!.getBoundingClientRect();
      if (top < 0 || bottom > window.innerHeight) return [`${(label as HTMLElement).dataset.swimlaneKey}: not on screen`];
      const middle = (top + bottom) / 2;
      return [left + 2, (left + right) / 2, right - 2]
        .map(x => document.elementFromPoint(x, middle))
        .filter(hit => !hit || !content.contains(hit))
        .map(hit => `${(label as HTMLElement).dataset.swimlaneKey}: ${hit?.className}`);
    }));
  }
  await scrollBoard({ top: 0, left: 0 });
  return covered;
};

const addButtonsOffTheNameRow = () => instance.page.locator(`${activeBoard} .kanban-view__swimlane-label`).evaluateAll(labels =>
  labels.flatMap(label => {
    const title = label.querySelector('.kanban-view__swimlane-title')!.getBoundingClientRect();
    return Array.from(label.querySelectorAll<HTMLElement>('.kanban-view__swimlane-label-slot .kanban-view__add-task-button'))
      .map(button => button.getBoundingClientRect())
      .filter(box => box.width > 0 && Math.abs(box.top + box.height / 2 - (title.top + title.height / 2)) > 2)
      .map(() => (label as HTMLElement).dataset.swimlaneKey);
  }));

const countsOffTheNameRowWithRoomOnIt = () => instance.page.locator(`${activeBoard} .kanban-view__swimlane-label`).evaluateAll(labels =>
  labels.flatMap(label => {
    const title = label.querySelector('.kanban-view__swimlane-title')!.getBoundingClientRect();
    const counts = Array.from(label.querySelectorAll<HTMLElement>('.kanban-view__swimlane-column-count'))
      .map(count => count.getBoundingClientRect())
      .filter(box => box.width > 0);
    const offTheRow = counts.some(box => Math.abs(box.top + box.height / 2 - (title.top + title.height / 2)) > 2);
    const below = label.classList.contains('kanban-view__swimlane-label--counts-below');
    label.classList.remove('kanban-view__swimlane-label--counts-below');
    const nameOnTheRow = label.querySelector('.kanban-view__swimlane-label-content')!.getBoundingClientRect();
    const roomOnTheRow = Array.from(label.querySelectorAll<HTMLElement>('.kanban-view__swimlane-column-count'))
      .map(count => count.getBoundingClientRect())
      .filter(box => box.width > 0)
      .every(box => box.left >= nameOnTheRow.right || box.right <= nameOnTheRow.left);
    label.classList.toggle('kanban-view__swimlane-label--counts-below', below);
    return offTheRow && (roomOnTheRow || !below) ? [(label as HTMLElement).dataset.swimlaneKey] : [];
  }));


for (const phone of [false, true]) {
  test.describe(`counts and the swimlane name${phone ? ' on phones' : ''}`, () => {
    test.beforeAll(async () => {
      await instance.page.evaluate(phone => document.body.classList.toggle('is-mobile', phone), phone);
      await setObsidianViewport(instance.page, phone ? { width: 400, height: 800 } : { width: 1100, height: 700 });
    });

    test.afterAll(async () => {
      await instance.page.evaluate(() => document.body.classList.remove('is-mobile'));
    });

    const states: Array<[string, string[]]> = [
      ['the first column collapsed', ['none']],
      ['every column open', []],
      ['only the first column open', ['open', 'in-progress', 'done']],
      ['every column collapsed', ['none', 'open', 'in-progress', 'done']],
    ];
    for (const [state, collapsed] of states) {
      test.describe(`with ${state}`, () => {
        test.beforeEach(async () => {
          await collapseOnly(collapsed);
        });

        test.afterAll(async () => {
          await collapseOnly(fixtureCollapsed);
        });

        test('no count sits under a swimlane name or total', async () => {
          await expect.poll(countsMeetingTheName).toEqual([]);
        });

        test('nothing covers a swimlane name', async () => {
          await expect.poll(namesCovered).toEqual([]);
        });

        test('a line of counts below the name is no taller than a count', async () => {
          const rows = await instance.page.locator(`${activeBoard} .kanban-view__swimlane-label--counts-below`).evaluateAll(labels =>
            labels.map(label => getComputedStyle(label).gridTemplateRows.split(' ').map(parseFloat)[1]));
          if (collapsed.includes('none')) expect(rows.length, 'swimlanes with their counts below the name').toBeGreaterThan(0);
          const pill = await instance.page.locator(`${activeBoard} .kanban-view__swimlane-column-count`).first().evaluate(count => count.getBoundingClientRect().height);
          expect(rows.filter(row => row > pill + 8)).toEqual([]);
        });

        test('the add buttons stay on the name\'s row', async () => {
          await expect.poll(addButtonsOffTheNameRow).toEqual([]);
        });

        test('the counts stay on the name\'s row unless one would meet the name', async () => {
          await expect.poll(countsOffTheNameRowWithRoomOnIt).toEqual([]);
        });

        if (collapsed.length === 4) {
          test('a name that fits a column less its add button keeps its total lined up with the others', async () => {
            await instance.page.locator(bar('Quiet')).evaluate(label => {
              const board = label.closest<HTMLElement>('.kanban-view__board')!;
              const target = parseFloat(getComputedStyle(board).getPropertyValue('--kanban-column-width')) - 82;
              const area = label.querySelector<HTMLElement>('.kanban-view__swimlane-label-content')!;
              const title = label.querySelector<HTMLElement>('.kanban-view__swimlane-title')!;
              const total = label.querySelector<HTMLElement>('.kanban-view__swimlane-count')!;
              const style = getComputedStyle(area);
              const text = document.createRange();
              const contentWidth = () => {
                text.selectNodeContents(title);
                return text.getBoundingClientRect().right - area.getBoundingClientRect().left + parseFloat(style.columnGap)
                  + total.getBoundingClientRect().width + parseFloat(style.paddingInlineEnd);
              };
              title.textContent = 'Quiet';
              while (contentWidth() < target) title.textContent += 'e';
            });
            const totalEnd = (lane: string) => instance.page.locator(`${bar(lane)} .kanban-view__swimlane-count`)
              .evaluate(total => Math.round(total.getBoundingClientRect().right));
            expect(Math.abs(await totalEnd('Quiet') - await totalEnd('Busy'))).toBeLessThanOrEqual(1);
          });
        }

        if (collapsed.length === 0) {
          test('a short-named swimlane keeps its counts on the name\'s row', async () => {
            await expect.poll(() => instance.page.locator(bar('Busy')).evaluate(label => {
              const title = label.querySelector('.kanban-view__swimlane-title')!.getBoundingClientRect();
              const counts = Array.from(label.querySelectorAll('.kanban-view__swimlane-column-count'))
                .map(count => count.getBoundingClientRect())
                .filter(box => box.width > 0);
              return {
                hasCounts: counts.length > 0,
                offTheRow: counts.filter(box => Math.abs(box.top + box.height / 2 - (title.top + title.height / 2)) > 2).length,
              };
            })).toEqual({ hasCounts: true, offTheRow: 0 });
          });

          test('each column card count on the name\'s row sits right under the column header\'s count', async () => {
            expect(await countsOffTheirHeaderCounts('Busy')).toEqual([]);
          });
        }
      });
    }
  });
}

test.describe('with a column collapsed', () => {
  test.beforeAll(async () => {
    await setObsidianViewport(instance.page, { width: 900, height: 520 });
    await collapseOnly(['none', 'done']);
    await expect(instance.page.locator(`${activeBoard} .kanban-view__column-header-cell[data-column-key="done"]`)).toHaveClass(/kanban-view__column--collapsed/);
  });

  test.afterAll(async () => {
    await collapseOnly(fixtureCollapsed);
  });

  test('the collapsed column still shows its card count, above that column', async () => {
    await instance.page.locator(`${activeBoard} .kanban-view__column-header-cell[data-column-key="done"]`).scrollIntoViewIfNeeded();
    expect(await countsOverTheirColumns('Quiet')).toContainEqual(expect.objectContaining({ column: 'done', inside: true, onScreen: true, shown: true }));
  });

  test('the collapsed column count sits in the middle of its narrow column', async () => {
    const done = (await countsOverTheirColumns('Quiet')).find(count => count.column === 'done')!;
    expect(Math.abs(done.offCentre), 'px between the count centre and the column centre').toBeLessThanOrEqual(1);
  });

  test('the name still stays at the left while the board scrolls sideways', async () => {
    const before = (await nameBox()).x;
    await scrollBoard({ left: 400 });
    expect(await board().evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
    expect((await nameBox()).x).toBeCloseTo(before, 0);
  });

  test('the name still stays below the column headers while its lane scrolls up', async () => {
    await scrollBoard({ top: 200 });
    expect(await board().evaluate(el => el.scrollTop)).toBeGreaterThan(100);
    await expect.poll(() => barGapBelowHeader()).toBeLessThanOrEqual(2);
  });
});

test.describe('on phones', () => {
  test.beforeAll(async () => {
    await instance.page.evaluate(() => document.body.classList.add('is-mobile'));
  });

  test.afterAll(async () => {
    await instance.page.evaluate(() => document.body.classList.remove('is-mobile'));
  });

  test('every swimlane total still sits right of its name, in one column', async () => {
    await setObsidianViewport(instance.page, { width: 400, height: 800 });
    await expectTotalsInOneColumnRightOfTheNames();
  });

  test('a swimlane name longer than the screen stays on one line, cut short, with its total on the same row', async () => {
    await setObsidianViewport(instance.page, { width: 400, height: 800 });
    await expect.poll(longNameLayout).toMatchObject({ cut: true, ellipsis: true, oneLine: true, totalOnNameRow: true, totalAfterName: true });
    const { spareBar } = await longNameLayout();
    expect(spareBar, 'px of the bar left unused beside the name').toBeLessThanOrEqual(24);
    expect(spareBar, 'px the name runs past the bar').toBeGreaterThanOrEqual(-1);
  });

  test('each column card count still sits centred under the column header\'s count', async () => {
    await setObsidianViewport(instance.page, { width: 400, height: 800 });
    expect(await countsOffTheirHeaderCounts('Busy')).toEqual([]);
  });

  test('the name stays in view and below the column headers while the board scrolls both ways', async () => {
    await setObsidianViewport(instance.page, { width: 700, height: 800 });
    const before = (await nameBox()).x;
    await scrollBoard({ left: 300, top: 200 });
    expect(await board().evaluate(el => ({ sideways: el.scrollLeft > 0, down: el.scrollTop > 100 }))).toEqual({ sideways: true, down: true });
    expect((await nameBox()).x).toBeCloseTo(before, 0);
    await expect.poll(() => barGapBelowHeader()).toBeLessThanOrEqual(2);
  });
});

test.describe('with a swimlane collapsed', () => {
  const quietRow = `${activeBoard} .kanban-view__swimlane-row:has(> .kanban-view__swimlane-label[data-swimlane-key="Quiet"])`;

  test.beforeAll(async () => {
    await setObsidianViewport(instance.page, { width: 1400, height: 700 });
    await instance.page.locator(`${bar('Quiet')} .kanban-view__swimlane-toggle`).click();
    await expect(instance.page.locator(quietRow)).toHaveClass(/is-collapsed/);
  });

  test.afterAll(async () => {
    await instance.page.locator(`${bar('Quiet')} .kanban-view__swimlane-toggle`).click();
    await expect(instance.page.locator(quietRow)).not.toHaveClass(/is-collapsed/);
  });

  test('the collapsed swimlane is only its name bar', async () => {
    const row = (await instance.page.locator(quietRow).boundingBox())!;
    const laneBar = (await instance.page.locator(bar('Quiet')).boundingBox())!;
    expect(row.y + row.height - (laneBar.y + laneBar.height), 'space below the bar, including the 1px lane separator').toBeLessThanOrEqual(1);
  });

  const dropOnQuietBar = async (sourcePath: string, at: (board: HTMLElement) => { x: number; y: number }) => {
    const { page } = instance;
    await expect(page.locator(`${activeBoard} .kanban-view__card-wrapper[data-task-path="${sourcePath}"]`)).toBeAttached();
    await page.locator(bar('Quiet')).scrollIntoViewIfNeeded();
    await page.locator(activeBoard).evaluate((boardEl, { at, sourcePath }) => {
      const source = boardEl.querySelector<HTMLElement>(`.kanban-view__card-wrapper[data-task-path="${sourcePath}"]`)!;
      const fire = (el: Element, type: string, point = { x: 0, y: 0 }) => el.dispatchEvent(new DragEvent(type, {
        bubbles: true, cancelable: true, clientX: point.x, clientY: point.y, dataTransfer: new DataTransfer(),
      }));
      fire(source, 'dragstart');
      try {
        const point = new Function('board', `return (${at})(board)`)(boardEl);
        const target = document.elementFromPoint(point.x, point.y);
        if (!target) throw new Error(`nothing at ${point.x},${point.y} in a ${innerWidth}x${innerHeight} window`);
        const accepted = !fire(target, 'dragover', point);
        if (accepted) fire(target, 'drop', point);
        if (!accepted) throw new Error(`the bar refused the drag over ${target.className}`);
      } finally {
        fire(source, 'dragend');
      }
    }, { at: at.toString(), sourcePath });
  };

  const busyCard = async (name: string, state: string) => {
    const path = `${folder}/${name}.md`;
    await instance.page.evaluate(async ({ path, state }) => {
      const app = (window as any).app;
      const plugin = app.plugins.plugins.tasknotes;
      await app.vault.create(path, `---\n${plugin.fieldMapper.toUserField('status')}: ${state}\nlane: Busy\ntags: [${plugin.settings.taskTag}]\n---\n`);
    }, { path, state });
    return path;
  };

  const statusAndLane = (path: string) => instance.page.evaluate(path => {
    const app = (window as any).app;
    const plugin = app.plugins.plugins.tasknotes;
    const fm = app.metadataCache.getCache(path)?.frontmatter ?? {};
    return `${fm[plugin.fieldMapper.toUserField('status')]} / ${fm.lane}`;
  }, path);

  test('a card dropped on a column of the collapsed bar moves into that swimlane and column', async () => {
    const card = await busyCard('Dropped on a column', 'in-progress');
    await dropOnQuietBar(card, board => {
      const header = board.querySelector('.kanban-view__column-header-cell[data-column-key="open"]')!.getBoundingClientRect();
      const laneBar = board.querySelector('.kanban-view__swimlane-label[data-swimlane-key="Quiet"]')!.getBoundingClientRect();
      return { x: header.right - 20, y: laneBar.top + laneBar.height / 2 };
    });
    await expect.poll(() => statusAndLane(card)).toBe('open / Quiet');
  });

  test('a card dropped on the collapsed bar\'s count moves into the column under the count', async () => {
    const column = await instance.page.locator(activeBoard).evaluate(board => {
      const count = board.querySelector('.kanban-view__swimlane-label[data-swimlane-key="Quiet"] .kanban-view__swimlane-count')!.getBoundingClientRect();
      const x = count.left + count.width / 2;
      return Array.from(board.querySelectorAll<HTMLElement>('.kanban-view__column-header-cell'))
        .find(cell => cell.getBoundingClientRect().left <= x && x < cell.getBoundingClientRect().right)?.dataset.columnKey;
    });
    expect(column, 'column under the count, which must differ from the card\'s own').toMatch(/^(?!in-progress$)./);
    const card = await busyCard('Dropped on a count', 'in-progress');
    await dropOnQuietBar(card, board => {
      const count = board.querySelector('.kanban-view__swimlane-label[data-swimlane-key="Quiet"] .kanban-view__swimlane-count')!.getBoundingClientRect();
      return { x: count.left + count.width / 2, y: count.top + count.height / 2 };
    });
    await expect.poll(() => statusAndLane(card)).toBe(`${column} / Quiet`);
  });
});
