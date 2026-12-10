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

afterEach(() => {
	document.body.innerHTML = "";
});

function mobileCssBlock(selector: string): string {
	const css = fs.readFileSync(path.resolve(__dirname, "../../../styles/kanban-view.css"), "utf8");
	const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	return css.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`))?.[1] ?? "";
}

describe("Sticky swimlane labels on mobile (view option)", () => {
	it("keeps mobile swimlane labels scrolling with the board by default", async () => {
		const { board } = await swimlaneBoard();
		expect(board.classList.contains("kanban-view__board--sticky-swimlane-labels")).toBe(false);
	});

	it("pins mobile swimlane labels when the view turns the option on", async () => {
		const { board } = await swimlaneBoard({ stickySwimLaneLabelsOnMobile: true });
		expect(board.classList.contains("kanban-view__board--sticky-swimlane-labels")).toBe(true);
	});

	it("makes the labels of opted-in boards sticky on mobile", () => {
		const block = mobileCssBlock(
			"body.is-mobile .tasknotes-plugin .kanban-view__board--sticky-swimlane-labels .kanban-view__swimlane-label"
		);
		expect(block).toContain("position: sticky;");
		expect(block).toContain("left: 0;");
	});
});
