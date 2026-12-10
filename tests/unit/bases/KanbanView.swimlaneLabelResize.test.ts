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

const labelWidth = (board: HTMLElement) =>
	board.style.getPropertyValue("--kanban-swimlane-label-width");

afterEach(() => {
	document.body.empty?.();
	document.body.innerHTML = "";
});

describe("Kanban swimlane label column width", () => {
	it("starts from the default width when the view has no saved width", async () => {
		const { board } = await swimlaneBoard();
		expect(labelWidth(board)).toBe("96px");
	});

	it("uses the width saved in the view, kept within the allowed range", async () => {
		expect(labelWidth((await swimlaneBoard({ swimlaneLabelWidth: 180 })).board)).toBe("180px");
		expect(labelWidth((await swimlaneBoard({ swimlaneLabelWidth: 9999 })).board)).toBe("480px");
		expect(labelWidth((await swimlaneBoard({ swimlaneLabelWidth: 10 })).board)).toBe("72px");
		expect(labelWidth((await swimlaneBoard({ swimlaneLabelWidth: "wide" })).board)).toBe("96px");
	});

	it("keeps the compact width on narrow boards", async () => {
		const { board } = await swimlaneBoard({ swimlaneLabelWidth: 240 }, 400);
		expect(labelWidth(board)).toBe("72px");
	});
});
