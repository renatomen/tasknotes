import { KanbanView } from "../../../src/bases/KanbanView";
import { StatusManager } from "../../../src/services/StatusManager";
import type { StatusConfig, TaskInfo } from "../../../src/types";

const STATUSES: StatusConfig[] = ["open", "done"].map((value, order) => ({
	id: value,
	value,
	label: value,
	color: "#7c3aed",
	icon: "lucide-circle",
	isCompleted: value === "done",
	order,
	autoArchive: false,
	autoArchiveDelay: 5,
}));

function makeTask(path: string, status: string): TaskInfo {
	return { path, title: path, status, priority: "normal", archived: false } as TaskInfo;
}

const defaultLanes = () =>
	new Map([
		[
			"Waiting on the quarterly release review",
			new Map([
				["open", [makeTask("a.md", "open"), makeTask("b.md", "open")]],
				["done", [makeTask("c.md", "done")]],
			]),
		],
		["Later", new Map([["open", []], ["done", []]])],
	]);

async function openBoard({
	boardWidth = 1200,
	columnWidth = 280,
	lanes = defaultLanes(),
	columns = ["open", "done"],
	realDropHandlers = false,
} = {}) {
	const plugin = {
		app: {
			metadataCache: { getFirstLinkpathDest: () => null, getFileCache: () => undefined },
			vault: { getAbstractFileByPath: () => null },
			workspace: { getLeaf: () => ({ openFile: jest.fn() }), openLinkText: jest.fn() },
		},
		fieldMapper: {
			toUserField: (field: string) => field,
			isRecognizedProperty: () => true,
			getMapping: () => ({ sortOrder: "sort_order" }),
		},
		statusManager: new StatusManager(STATUSES, "open"),
		priorityManager: {
			getAllPriorities: () => [],
			getPriorityConfig: () => undefined,
			normalizePriorityValue: (value: string) => value,
		},
		cacheManager: { getCachedTaskInfoSync: () => undefined },
		projectSubtasksService: { isTaskUsedAsProjectSync: () => false },
		getActiveTimeSession: () => null,
		i18n: { translate: (descriptor: { message: string }) => descriptor.message },
		settings: { customStatuses: STATUSES, fieldMapping: { sortOrder: "sort_order" } },
	};
	const view = new KanbanView({}, document.createElement("div"), plugin as any);
	const internals = view as any;
	const config: Record<string, unknown> = { columnWidth, swimLane: "note.day" };
	internals.config = {
		get: jest.fn((key: string) => config[key]),
		set: jest.fn(),
		getOrder: jest.fn(() => []),
		getDisplayName: jest.fn(() => undefined),
	};
	internals.readViewOptions();

	const board = document.createElement("div");
	Object.defineProperty(board, "clientWidth", { value: boardWidth });
	document.body.append(board);
	internals.boardEl = board;
	internals.getGroupByPropertyId = () => "note.status";
	internals.getVisibleProperties = () => [];
	internals.setupColumnHeaderDragHandlers = jest.fn();
	internals.setupSwimLaneLabelDragHandlers = jest.fn();
	if (!realDropHandlers) internals.setupSwimLaneCellDragDrop = jest.fn();
	internals.renderEmptyCellHint = jest.fn();
	internals.createAddTaskButton = jest.fn();
	await internals.renderSwimLaneTable(lanes, columns, new Map(), "status");
	internals.updateBoardLayout();

	return {
		board,
		internals,
		header: () => board.querySelector<HTMLElement>(".kanban-view__swimlane-row--header")!,
		lanes: () => Array.from(board.querySelectorAll<HTMLElement>(".kanban-view__swimlane-row:not(.kanban-view__swimlane-row--header)")),
		bar: (lane: string) =>
			board.querySelector<HTMLElement>(`.kanban-view__swimlane-label[data-swimlane-key="${lane}"]`)!,
	};
}

const elementFromPoint = document.elementFromPoint;

afterEach(() => {
	document.body.empty();
	document.elementFromPoint = elementFromPoint;
});

describe("Kanban swimlane names in a bar above each lane", () => {
	it("starts the column headers at the left edge, with no corner cell for a label column", async () => {
		const { header } = await openBoard();

		expect(header().firstElementChild?.classList.contains("kanban-view__column-header-cell")).toBe(true);
		expect(header().querySelector(".kanban-view__swimlane-label")).toBeNull();
	});

	it("lays out every lane with the status columns only", async () => {
		const { lanes } = await openBoard({ columnWidth: 300 });

		expect(lanes()).toHaveLength(2);
		for (const lane of lanes()) {
			expect(lane.style.gridTemplateColumns).toBe(
				"var(--kanban-column-width, 300px) var(--kanban-column-width, 300px)"
			);
		}
	});

	it("puts the lane name ahead of the lane's cards", async () => {
		const { lanes } = await openBoard();

		const [first] = lanes();
		expect(first.firstElementChild?.classList.contains("kanban-view__swimlane-label")).toBe(true);
		expect(first.querySelectorAll(":scope > .kanban-view__swimlane-column")).toHaveLength(2);
	});

	it("shows the lane's card count as a pill, like the column counts", async () => {
		const { bar } = await openBoard();

		const count = bar("Waiting on the quarterly release review").querySelector(".kanban-view__swimlane-count");
		expect(count?.textContent).toBe("3");
		expect(count?.classList.contains("kanban-view__count")).toBe(true);
	});

	it("keeps the bare number when a card moves in or out of the lane", async () => {
		const { bar, internals } = await openBoard();

		internals.sortScopeTaskPaths.set(internals.getSortScopeKey("open", "Later"), ["moved.md"]);
		internals.updateSwimLaneCountDisplay("Later");

		expect(bar("Later").querySelector(".kanban-view__swimlane-count")?.textContent).toBe("1");
	});

	it("takes drops on each column of a lane's bar into that column and lane", async () => {
		const { bar, internals } = await openBoard({ realDropHandlers: true });
		internals.handleTaskDrop = jest.fn();
		internals.performOptimisticReorder = jest.fn(() => false);
		const slots = Array.from(bar("Later").querySelectorAll<HTMLElement>(".kanban-view__swimlane-label-slot"));

		for (const slot of slots) {
			internals.draggedTaskPath = "a.md";
			slot.dispatchEvent(new Event("drop", { bubbles: true }));
			await new Promise(resolve => setTimeout(resolve, 0));
		}

		expect(slots.map(slot => slot.style.gridColumn)).toEqual(["1", "2"]);
		expect(internals.handleTaskDrop.mock.calls.map(([path, column, lane]: string[]) => [path, column, lane])).toEqual([
			["a.md", "open", "Later"],
			["a.md", "done", "Later"],
		]);
	});

	it("lets a touch drag drop on a column of a lane's bar", async () => {
		const { board, bar, internals } = await openBoard();
		const doneSlot = bar("Later").querySelectorAll<HTMLElement>(".kanban-view__swimlane-label-slot")[1];
		const card = board.querySelector<HTMLElement>(".kanban-view__card-wrapper")!;
		internals.initiateTouchDrag(card, makeTask("a.md", "open"), 0, 0);
		document.elementFromPoint = () => doneSlot;

		const boardMarkedAsDragging = board.classList.contains("kanban-view__board--task-dragging");
		expect(boardMarkedAsDragging).toBe(true);
		expect(internals.findDropTargetAt(0, 0)).toMatchObject({ groupKey: "done", swimLaneKey: "Later" });
	});

	it("gives narrow boards the whole width for a task column", async () => {
		const { board } = await openBoard({ boardWidth: 360, columnWidth: 400 });

		expect(board.style.getPropertyValue("--kanban-column-width")).toBe("344px");
	});
});

describe("Kanban swimlane bar column counts", () => {
	const columnCounts = (bar: HTMLElement) =>
		Array.from(bar.querySelectorAll<HTMLElement>(".kanban-view__swimlane-column-count.kanban-view__count")).map(
			count => [count.dataset.countColumn, count.textContent]
		);

	it("shows each column's card count in the lane's bar, in column order", async () => {
		const { bar } = await openBoard();

		expect(columnCounts(bar("Waiting on the quarterly release review"))).toEqual([["open", "2"], ["done", "1"]]);
		expect(columnCounts(bar("Later"))).toEqual([["open", "0"], ["done", "0"]]);
	});

	it("leaves the board's scroll position untouched when measuring the counts again changes nothing", async () => {
		const { board, internals } = await openBoard();
		const writes: string[] = [];
		for (const side of ["scrollTop", "scrollLeft"]) {
			Object.defineProperty(board, side, { configurable: true, get: () => 40, set: () => writes.push(side) });
		}

		internals.updateBoardLayout();

		expect(writes).toEqual([]);
	});

	it("places each column's count in that column's track of the bar", async () => {
		const { bar } = await openBoard();

		const tracks = Array.from(bar("Later").querySelectorAll<HTMLElement>(".kanban-view__swimlane-column-count")).map(
			count => count.parentElement!.style.gridColumn
		);
		expect(tracks).toEqual(["1", "2"]);
	});

	it("puts each lane's add buttons in its bar, beside that column's count, instead of at the foot of its cells", async () => {
		const { bar, internals } = await openBoard();

		const laneButtons = internals.createAddTaskButton.mock.calls
			.filter(([, , , lane]: [HTMLElement, string, string, string | null]) => lane)
			.map(([container, , column, lane]: [HTMLElement, string, string, string]) => [
				lane,
				column,
				container.parentElement === bar(lane) &&
					container.querySelector<HTMLElement>(".kanban-view__swimlane-column-count")?.dataset.countColumn === column,
			]);
		expect(laneButtons).toEqual([
			["Waiting on the quarterly release review", "open", true],
			["Waiting on the quarterly release review", "done", true],
			["Later", "open", true],
			["Later", "done", true],
		]);
	});

	it("marks a column's counts as collapsed while that column is collapsed", async () => {
		const { board, bar } = await openBoard();
		const collapsedCounts = () =>
			Array.from(bar("Later").querySelectorAll<HTMLElement>(".kanban-view__swimlane-column-count")).map(count =>
				count.parentElement!.classList.contains("kanban-view__swimlane-label-slot--collapsed")
			);
		const toggle = board.querySelector<HTMLButtonElement>(".kanban-view__column-collapse-button")!;

		toggle.click();
		expect(collapsedCounts()).toEqual([true, false]);
		toggle.click();
		expect(collapsedCounts()).toEqual([false, false]);
	});

	it("updates both lanes' column counts when a card is dropped into another lane", async () => {
		const { bar, internals } = await openBoard();
		const moved = makeTask("c.md", "done");
		internals.taskInfoCache.set(moved.path, moved);
		internals.setCurrentVisibleTaskPaths([makeTask("a.md", "open"), makeTask("b.md", "open"), moved]);

		const patched = internals.applySuccessfulKanbanDropLocally({
			path: moved.path,
			dropPlan: {
				path: moved.path,
				sourceColumn: "done",
				sourceSwimlane: "Waiting on the quarterly release review",
				needsGroupUpdate: true,
				needsSwimlaneUpdate: true,
				groupByFrontmatterKey: "status",
				groupByTaskProp: "status",
				swimlaneTaskProp: null,
				changedTaskProp: "status",
				oldPropValue: "done",
				newPropValue: "open",
				newGroupValue: "open",
				newSwimLaneValue: "Later",
				isGroupByListProperty: false,
				isSwimlaneListProperty: false,
			},
			sortOrderPlan: null,
			updatedTask: { ...moved, status: "open" },
			optimisticReorderApplied: true,
		});

		expect(patched).toBe(true);
		expect(columnCounts(bar("Waiting on the quarterly release review"))).toEqual([["open", "2"], ["done", "0"]]);
		expect(columnCounts(bar("Later"))).toEqual([["open", "1"], ["done", "0"]]);
	});
});

describe("Kanban swimlane counts when lane and column names contain '::'", () => {
	// Lane "A" with column "B::C" and lane "A::B" with column "C" both read as "A::B::C" when joined with "::".
	const movedCard = makeTask("a2.md", "C");
	const openCollidingBoard = () =>
		openBoard({
			columns: ["B::C", "C", "D"],
			lanes: new Map([
				["A", new Map([["B::C", [makeTask("a1.md", "B::C")]], ["C", [movedCard]], ["D", []]])],
				[
					"A::B",
					new Map([
						["B::C", []],
						["C", [makeTask("b1.md", "C"), makeTask("b2.md", "C"), makeTask("b3.md", "C")]],
						["D", []],
					]),
				],
			]),
		});
	const moveFromCToD = (internals: any, lane: string, card: TaskInfo, otherCards: TaskInfo[]) => {
		internals.taskInfoCache.set(card.path, card);
		internals.setCurrentVisibleTaskPaths([...otherCards, card]);
		return internals.applySuccessfulKanbanDropLocally({
			path: card.path,
			dropPlan: {
				path: card.path,
				sourceColumn: "C",
				sourceSwimlane: lane,
				needsGroupUpdate: true,
				needsSwimlaneUpdate: false,
				groupByFrontmatterKey: "status",
				groupByTaskProp: "status",
				swimlaneTaskProp: null,
				changedTaskProp: "status",
				oldPropValue: "C",
				newPropValue: "D",
				newGroupValue: "D",
				newSwimLaneValue: lane,
				isGroupByListProperty: false,
				isSwimlaneListProperty: false,
			},
			sortOrderPlan: null,
			updatedTask: { ...card, status: "D" },
			optimisticReorderApplied: true,
		});
	};
	const dropWithinLaneA = (internals: any) => moveFromCToD(internals, "A", movedCard, [makeTask("a1.md", "B::C")]);
	const columnCounts = (bar: HTMLElement) =>
		Array.from(bar.querySelectorAll<HTMLElement>(".kanban-view__swimlane-column-count")).map(
			count => [count.dataset.countColumn, count.textContent]
		);

	it("keeps each lane's column counts to its own cards after a card moves", async () => {
		const { bar, internals } = await openCollidingBoard();

		expect(dropWithinLaneA(internals)).toBe(true);

		expect(columnCounts(bar("A"))).toEqual([["B::C", "1"], ["C", "0"], ["D", "1"]]);
		expect(columnCounts(bar("A::B"))).toEqual([["B::C", "0"], ["C", "3"], ["D", "0"]]);
	});

	it("keeps each lane's total to its own cards after a card moves", async () => {
		const { bar, internals } = await openCollidingBoard();

		expect(dropWithinLaneA(internals)).toBe(true);

		expect(bar("A").querySelector(".kanban-view__swimlane-count")!.textContent).toBe("2");
	});

	it("keeps a column header count to that column's cards after a card moves", async () => {
		// Column "B::C" ends with "::C", so a suffix match on "::C" would count its card in column "C".
		const leaving = makeTask("c1.md", "C");
		const staying = makeTask("x1.md", "B::C");
		const { header, internals } = await openBoard({
			columns: ["B::C", "C", "D"],
			lanes: new Map([["L", new Map([["B::C", [staying]], ["C", [leaving]], ["D", []]])]]),
		});

		expect(moveFromCToD(internals, "L", leaving, [staying])).toBe(true);

		const headerCount = (column: string) =>
			header().querySelector(`.kanban-view__column-header-cell[data-column-key="${column}"] .kanban-view__column-count`)!.textContent!.trim();
		expect(["B::C", "C", "D"].map(headerCount)).toEqual(["1", "0", "1"]);
	});
});
