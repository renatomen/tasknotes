import { KanbanView } from "../../../src/bases/KanbanView";

function boardWithSwimlane(lane: string) {
	const view = new KanbanView({}, document.createElement("div"), {
		app: {},
		fieldMapper: { toUserField: (field: string) => field, isRecognizedProperty: () => true },
		priorityManager: { getAllPriorities: () => [] },
		settings: { customStatuses: [], fieldMapping: { sortOrder: "manual_order" } },
		i18n: { translate: (descriptor: { message: string }) => descriptor.message },
	} as any) as any;
	view.boardEl = document.createElement("div");
	const row = view.boardEl.createDiv({ cls: "kanban-view__swimlane-row" });
	const total = row.createDiv({ cls: "kanban-view__count kanban-view__swimlane-count", text: "0" });
	row.createDiv({ cls: "kanban-view__swimlane-column", attr: { "data-swimlane": lane } });
	return { view, total };
}

it("a swimlane total updated after a move shows the number in the reader's number format", () => {
	const { view, total } = boardWithSwimlane("Busy");
	view.sortScopeTaskPaths = new Map([
		["Busy::open", Array.from({ length: 1000 }, (_, index) => `open-${index}.md`)],
		["Busy::done", Array.from({ length: 234 }, (_, index) => `done-${index}.md`)],
	]);
	view.updateSwimLaneCountDisplay("Busy");
	expect(total.textContent).toBe("1,234");
});
