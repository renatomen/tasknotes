import { KanbanView } from "../../src/bases/KanbanView";
import { StatusManager } from "../../src/services/StatusManager";
import type { StatusConfig } from "../../src/types";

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

function createPlugin() {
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

interface PointerOptions {
	pointerId?: number;
	button?: number;
}

/**
 * A Kanban board grouped by status with two empty swimlanes, "2026 Dec 10 - Thu" and "Later".
 * `config` is the view config; the board saves into it.
 */
export async function openSwimlaneBoard({
	config = {} as Record<string, unknown>,
	boardWidth = 1200,
} = {}) {
	const view = new KanbanView({}, document.createElement("div"), createPlugin() as any);
	const internals = view as any;
	internals.config = {
		get: jest.fn((key: string) => config[key]),
		set: jest.fn((key: string, value: unknown) => {
			config[key] = value;
		}),
		getOrder: jest.fn(() => []),
		getDisplayName: jest.fn(() => undefined),
	};
	internals.readViewOptions();

	const board = document.createElement("div");
	board.classList.add("kanban-view__board--swimlanes");
	Object.defineProperty(board, "clientWidth", { value: boardWidth });
	document.body.append(board);
	internals.boardEl = board;
	internals.setupColumnHeaderDragHandlers = jest.fn();
	internals.setupSwimLaneCellDragDrop = jest.fn();
	internals.renderEmptyCellHint = jest.fn();
	internals.createAddTaskButton = jest.fn();
	await internals.renderSwimLaneTable(
		new Map([
			["2026 Dec 10 - Thu", new Map([["open", []]])],
			["Later", new Map([["open", []]])],
		]),
		["open"],
		new Map(),
		"status"
	);
	internals.updateBoardLayout();

	const grip = () => board.querySelector<HTMLElement>(".kanban-view__swimlane-label-resize")!;
	const pointer = (type: string, clientX: number, { pointerId = 1, button = 0 }: PointerOptions = {}) => {
		const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX, button });
		Object.defineProperty(event, "pointerId", { value: pointerId });
		grip().dispatchEvent(event);
	};

	return {
		view,
		board,
		config,
		grip,
		pointer,
		label: (lane: string) =>
			board.querySelector<HTMLElement>(`.kanban-view__swimlane-label[data-swimlane-key="${lane}"]`)!,
		labelColumnWidth: () => board.style.getPropertyValue("--kanban-swimlane-label-width"),
		widthSaves: () =>
			(internals.config.set as jest.Mock).mock.calls.filter(([key]) => key === "swimlaneLabelWidth").length,
		dragGrip(from: number, to: number) {
			pointer("pointerdown", from);
			pointer("pointermove", to);
			pointer("pointerup", to);
		},
		pressKey: (key: string) => grip().dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })),
		doubleClickGrip: () => grip().dispatchEvent(new MouseEvent("dblclick", { bubbles: true })),
		/** Another pane or a hand edit of the .base file saves a width, and the board lays it out. */
		saveWidthElsewhere(width: number) {
			config.swimlaneLabelWidth = width;
			internals.readViewOptions();
			internals.updateBoardLayout();
		},
	};
}
