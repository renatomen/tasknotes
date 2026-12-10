import fs from "fs";
import path from "path";
import { KanbanView } from "../../../src/bases/KanbanView";
import { StatusManager } from "../../../src/services/StatusManager";
import type { StatusConfig } from "../../../src/types";

const OPEN_STATUS: StatusConfig = {
	id: "open",
	value: "open",
	label: "Open",
	color: "#7c3aed",
	icon: "lucide-circle",
	isCompleted: false,
	order: 1,
	autoArchive: false,
	autoArchiveDelay: 5,
};

function makePlugin() {
	return {
		app: {
			metadataCache: {
				getFirstLinkpathDest: () => null,
				getFileCache: () => undefined,
			},
			vault: { getAbstractFileByPath: () => null },
			workspace: {
				getLeaf: () => ({ openFile: jest.fn() }),
				openLinkText: jest.fn(),
			},
		},
		fieldMapper: {
			toUserField: (field: string) => field,
			isRecognizedProperty: () => true,
			getMapping: () => ({ sortOrder: "sort_order" }),
		},
		statusManager: new StatusManager([OPEN_STATUS], "open"),
		priorityManager: {
			getAllPriorities: () => [],
			getPriorityConfig: () => undefined,
			normalizePriorityValue: (value: string) => value,
		},
		i18n: {
			translate: (descriptor: { message: string }) => descriptor.message,
		},
		settings: {
			customStatuses: [OPEN_STATUS],
			fieldMapping: { sortOrder: "sort_order" },
		},
	};
}

function makeView(store: Record<string, unknown> = {}): KanbanView {
	const view = new KanbanView({}, document.createElement("div"), makePlugin() as any);
	(view as any).config = {
		get: jest.fn((key: string) => store[key]),
		set: jest.fn((key: string, value: unknown) => {
			store[key] = value;
		}),
		getOrder: jest.fn(() => []),
		getDisplayName: jest.fn(() => undefined),
	};
	(view as any).readViewOptions();
	return view;
}

async function swimlaneBoard(store: Record<string, unknown> = {}, boardWidth = 1200) {
	const view = makeView(store);
	const board = document.createElement("div");
	board.classList.add("kanban-view__board--swimlanes");
	Object.defineProperty(board, "clientWidth", { value: boardWidth });
	document.body.append(board);
	(view as any).boardEl = board;
	(view as any).setupColumnHeaderDragHandlers = jest.fn();
	(view as any).setupSwimLaneCellDragDrop = jest.fn();
	(view as any).renderEmptyCellHint = jest.fn();
	(view as any).createAddTaskButton = jest.fn();
	await (view as any).renderSwimLaneTable(
		new Map([
			["2026 Dec 10 - Thu", new Map([["open", []]])],
			["Later", new Map([["open", []]])],
		]),
		["open"],
		new Map(),
		"status"
	);
	(view as any).updateBoardLayout();
	return { view, board, store };
}

const labelFor = (board: HTMLElement, key: string) =>
	board.querySelector<HTMLElement>(`.kanban-view__swimlane-label[data-swimlane-key="${key}"]`)!;

function readCss(file: string): string {
	return fs.readFileSync(path.resolve(__dirname, "../../../styles", file), "utf8");
}

function cssBlock(css: string, selector: string): string {
	const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	return css.match(new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`))?.[1] ?? "";
}

afterEach(() => {
	document.body.innerHTML = "";
});

describe("Kanban swimlane label header", () => {
	it("shows the task count in brackets, like column counts", async () => {
		const { board } = await swimlaneBoard();
		const count = labelFor(board, "Later").querySelector(".kanban-view__swimlane-count");
		expect(count?.textContent).toBe("(0)");
	});

	it("keeps the count with the title text, after it", async () => {
		const { board } = await swimlaneBoard();
		const title = labelFor(board, "Later").querySelector(".kanban-view__swimlane-title")!;
		expect(title.lastElementChild?.classList.contains("kanban-view__swimlane-count")).toBe(true);
	});

	it("updates the bracketed count when tasks move between lanes", async () => {
		const { view, board } = await swimlaneBoard();
		(view as any).sortScopeTaskPaths.set("Later::open", ["a.md", "b.md"]);
		(view as any).updateSwimLaneCountDisplay("Later");
		expect(labelFor(board, "Later").querySelector(".kanban-view__swimlane-count")?.textContent).toBe("(2)");
	});

	it("lays the chevron and title out on one row when the lane is expanded", () => {
		const block = cssBlock(readCss("bases-views.css"), ".kanban-view__swimlane-label");
		expect(block).toContain("flex-direction: row;");
		expect(block).toContain("align-items: flex-start;");
	});

	it("lets the count follow the last line of a wrapped title", () => {
		const css = readCss("bases-views.css");
		expect(cssBlock(css, ".kanban-view__swimlane-title")).toContain("display: block;");
	});

	it("lets the count drop to its own line instead of being cut off in a narrow column", async () => {
		const { board } = await swimlaneBoard();
		const title = labelFor(board, "Later").querySelector(".kanban-view__swimlane-title")!;
		expect(title.lastElementChild?.previousSibling?.textContent).toBe(" ");
		expect(cssBlock(readCss("bases-views.css"), ".kanban-view__swimlane-count")).not.toContain("white-space: nowrap;");
	});

	it("keeps the chevron level with the first title line when a lane is collapsed", () => {
		const block = cssBlock(
			readCss("bases-views.css"),
			".kanban-view__swimlane-row.is-collapsed .kanban-view__swimlane-label"
		);
		expect(block).not.toContain("align-items: center;");
	});

	it("leaves the count out of the swimlane name's button label and popover", async () => {
		const { board } = await swimlaneBoard();
		const name = labelFor(board, "Later").querySelector<HTMLElement>("[aria-haspopup='dialog']")!;
		expect(name.getAttribute("aria-label")).toBe("Later");
		expect(name.textContent).toBe("Later");
		expect(name.querySelector(".kanban-view__swimlane-count")).toBeNull();
	});

	it("keeps the chevron level with the first title line in empty lanes too", () => {
		const block = cssBlock(
			readCss("bases-views.css"),
			".tasknotes-plugin .kanban-view__swimlane-row--empty .kanban-view__swimlane-label"
		);
		expect(block).not.toContain("align-items: center;");
	});

	it("shows the count on its own line on phones, where the name is cut to one line", () => {
		const block = cssBlock(
			readCss("kanban-view.css"),
			"body.is-mobile .tasknotes-plugin .kanban-view__swimlane-count"
		);
		expect(block).toContain("display: block;");
	});
});
