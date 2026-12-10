import { Platform } from "obsidian";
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

const grip = (board: HTMLElement) =>
	board.querySelector<HTMLElement>(".kanban-view__swimlane-label-resize")!;

function pointer(
	target: EventTarget,
	type: string,
	clientX: number,
	{ pointerId = 1, button = 0 }: { pointerId?: number; button?: number } = {}
) {
	const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX, button });
	Object.defineProperty(event, "pointerId", { value: pointerId });
	target.dispatchEvent(event);
}

afterEach(() => {
	document.body.empty?.();
	document.body.innerHTML = "";
});

describe("Kanban swimlane label column width", () => {
	it("starts from the default width when the view has no saved width", async () => {
		const { board } = await swimlaneBoard();
		expect(labelWidth(board)).toBe("96px");
		expect(board.classList.contains("kanban-view__board--narrow")).toBe(false);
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
		expect(board.classList.contains("kanban-view__board--narrow")).toBe(true);
	});

	it("keeps the compact width on phones, even on a wide landscape board", async () => {
		(Platform as { isPhone?: boolean }).isPhone = true;
		try {
			const { board } = await swimlaneBoard({ swimlaneLabelWidth: 240 }, 800);
			expect(labelWidth(board)).toBe("72px");
		} finally {
			delete (Platform as { isPhone?: boolean }).isPhone;
		}
	});

	it("offers an accessible resize grip in the header corner", async () => {
		const { board } = await swimlaneBoard({ swimlaneLabelWidth: 150 });
		const handle = grip(board);
		expect(handle.parentElement?.matches(".kanban-view__swimlane-row--header > .kanban-view__swimlane-label")).toBe(true);
		expect(handle.getAttribute("role")).toBe("separator");
		expect(handle.getAttribute("aria-orientation")).toBe("vertical");
		expect(handle.getAttribute("aria-label")).toBe("Resize row labels");
		expect(handle.getAttribute("aria-valuenow")).toBe("150");
		expect(handle.getAttribute("aria-valuemin")).toBe("72");
		expect(handle.getAttribute("aria-valuemax")).toBe("480");
		expect(handle.tabIndex).toBe(0);
	});

	it("reports a width saved elsewhere, such as in another pane, on the grip", async () => {
		const { view, board, store } = await swimlaneBoard({ swimlaneLabelWidth: 150 });
		store.swimlaneLabelWidth = 200;
		(view as any).readViewOptions();
		(view as any).updateBoardLayout();
		expect(labelWidth(board)).toBe("200px");
		expect(grip(board).getAttribute("aria-valuenow")).toBe("200");
	});

	it("resizes the column live while dragging and saves the width once on release", async () => {
		const { view, board, store } = await swimlaneBoard();
		const handle = grip(board);

		pointer(handle, "pointerdown", 100);
		pointer(handle, "pointermove", 160);
		expect(labelWidth(board)).toBe("156px");
		expect((view as any).config.set).not.toHaveBeenCalled();

		pointer(handle, "pointermove", 1000);
		expect(labelWidth(board)).toBe("480px");
		pointer(handle, "pointermove", 200);
		pointer(handle, "pointerup", 200);

		expect(labelWidth(board)).toBe("196px");
		expect(store.swimlaneLabelWidth).toBe(196);
		expect((view as any).config.set).toHaveBeenCalledTimes(1);
		expect(handle.getAttribute("aria-valuenow")).toBe("196");

		pointer(handle, "pointermove", 400);
		expect(labelWidth(board)).toBe("196px");
	});

	it("hides hover tooltips only while dragging", async () => {
		const { board } = await swimlaneBoard();
		pointer(grip(board), "pointerdown", 100);
		expect(document.body.classList.contains("tn-swimlane-label-resizing")).toBe(true);
		pointer(grip(board), "pointerup", 140);
		expect(document.body.classList.contains("tn-swimlane-label-resizing")).toBe(false);
	});

	it("restores tooltips if the view closes in the middle of a drag", async () => {
		const { view, board } = await swimlaneBoard();
		pointer(grip(board), "pointerdown", 100);
		view.onunload();
		expect(document.body.classList.contains("tn-swimlane-label-resizing")).toBe(false);
	});

	it("ignores right-clicks and a second pointer during a drag", async () => {
		const { view, board } = await swimlaneBoard();
		pointer(grip(board), "pointerdown", 100, { button: 2 });
		pointer(grip(board), "pointermove", 200, { button: 2 });
		expect(labelWidth(board)).toBe("96px");

		pointer(grip(board), "pointerdown", 100);
		pointer(grip(board), "pointerdown", 300, { pointerId: 2 });
		pointer(grip(board), "pointermove", 400, { pointerId: 2 });
		pointer(grip(board), "pointerup", 400, { pointerId: 2 });
		expect(labelWidth(board)).toBe("96px");
		expect((view as any).config.set).not.toHaveBeenCalled();

		pointer(grip(board), "pointerup", 120);
		expect((view as any).config.get("swimlaneLabelWidth")).toBe(116);
	});

	it("does not start a row drag or column drag from the grip", async () => {
		const { board } = await swimlaneBoard();
		const corner = grip(board).parentElement!;
		const bubbled = jest.fn();
		corner.addEventListener("pointerdown", bubbled);
		pointer(grip(board), "pointerdown", 100);
		expect(bubbled).not.toHaveBeenCalled();
		pointer(grip(board), "pointerup", 100);
	});

	it("does not save when a press on the grip leaves the width unchanged", async () => {
		const { view, board } = await swimlaneBoard();
		pointer(grip(board), "pointerdown", 100);
		pointer(grip(board), "pointerup", 100);
		grip(board).dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
		expect((view as any).config.set).not.toHaveBeenCalled();
	});

	it("restores the starting width without saving when the drag is cancelled", async () => {
		const { view, board } = await swimlaneBoard({ swimlaneLabelWidth: 120 });
		pointer(grip(board), "pointerdown", 100);
		pointer(grip(board), "pointermove", 300);
		expect(labelWidth(board)).toBe("320px");
		pointer(grip(board), "pointercancel", 300);
		expect(labelWidth(board)).toBe("120px");
		expect(grip(board).getAttribute("aria-valuenow")).toBe("120");
		expect((view as any).config.set).not.toHaveBeenCalled();
	});

	it("defers data refreshes until the resize drag ends", async () => {
		const { view, board } = await swimlaneBoard();
		const refresh = jest.fn();
		(view as any).debouncedRefresh = refresh;
		pointer(grip(board), "pointerdown", 100);
		view.onDataUpdated();
		expect(refresh).not.toHaveBeenCalled();
		expect(grip(board).isConnected).toBe(true);
		pointer(grip(board), "pointerup", 140);
		expect(refresh).toHaveBeenCalledTimes(1);
	});

	it("resizes with the arrow keys", async () => {
		const { board, store } = await swimlaneBoard();
		grip(board).dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
		expect(labelWidth(board)).toBe("104px");
		expect(store.swimlaneLabelWidth).toBe(104);
		grip(board).dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
		expect(store.swimlaneLabelWidth).toBe(96);
	});

	it("does not save an arrow key press at the edge of the range", async () => {
		const { view, board } = await swimlaneBoard({ swimlaneLabelWidth: 480 });
		grip(board).dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
		expect((view as any).config.set).not.toHaveBeenCalled();
	});

	it("applies a saved width without rebuilding the board, so the grip keeps focus", async () => {
		const { view, board } = await swimlaneBoard();
		const before = (view as any).buildRenderSignature([], [], []);
		grip(board).focus();
		grip(board).dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
		(view as any).readViewOptions();
		expect((view as any).buildRenderSignature([], [], [])).toBe(before);
		(view as any).updateBoardLayout();
		expect(labelWidth(board)).toBe("104px");
		expect(document.activeElement).toBe(grip(board));
	});

	it("fits the column to the widest row label plus a little room on double-click, up to the maximum", async () => {
		const { board, store } = await swimlaneBoard();
		const labels = Array.from(
			board.querySelectorAll<HTMLElement>(".kanban-view__swimlane-label[data-swimlane-key]")
		);
		const contentWidths = [172.4, 64];
		labels.forEach((label, index) => {
			label.getBoundingClientRect = () =>
				({ width: labelWidth(board) === "max-content" ? contentWidths[index] : 96 }) as DOMRect;
		});

		grip(board).dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
		expect(labelWidth(board)).toBe("181px");
		expect(store.swimlaneLabelWidth).toBe(181);

		contentWidths[0] = 900;
		grip(board).dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
		expect(store.swimlaneLabelWidth).toBe(480);
	});
});
