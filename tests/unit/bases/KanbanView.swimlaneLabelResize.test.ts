import { Platform } from "obsidian";
import { openSwimlaneBoard } from "../../helpers/kanbanSwimlaneBoard";

afterEach(() => {
	document.body.innerHTML = "";
});

describe("Kanban swimlane label column width", () => {
	it("starts from the default width when the view has no saved width", async () => {
		const { board, labelColumnWidth } = await openSwimlaneBoard();
		expect(labelColumnWidth()).toBe("96px");
		expect(board.classList.contains("kanban-view__board--narrow")).toBe(false);
	});

	it.each([
		[180, "180px"],
		[9999, "480px"],
		[10, "72px"],
		["wide", "96px"],
	])("uses a saved width of %p as %s", async (saved, shown) => {
		const { labelColumnWidth } = await openSwimlaneBoard({ config: { swimlaneLabelWidth: saved } });
		expect(labelColumnWidth()).toBe(shown);
	});

	it("keeps the compact width on narrow boards until a width is saved", async () => {
		const { board, labelColumnWidth } = await openSwimlaneBoard({ boardWidth: 400 });
		expect(labelColumnWidth()).toBe("72px");
		expect(board.classList.contains("kanban-view__board--narrow")).toBe(true);
	});

	it("uses a saved width on narrow boards, leaving room for a task column", async () => {
		const narrowBoard = 400;
		const minTaskColumn = 156;
		const gutter = 16;
		const fits = await openSwimlaneBoard({ config: { swimlaneLabelWidth: 150 }, boardWidth: narrowBoard });
		expect(fits.labelColumnWidth()).toBe("150px");
		const tooWide = await openSwimlaneBoard({ config: { swimlaneLabelWidth: 300 }, boardWidth: narrowBoard });
		expect(tooWide.labelColumnWidth()).toBe(`${narrowBoard - minTaskColumn - gutter}px`);
	});

	it("uses the saved width on phones", async () => {
		(Platform as { isPhone?: boolean }).isPhone = true;
		try {
			const { labelColumnWidth } = await openSwimlaneBoard({
				config: { swimlaneLabelWidth: 240 },
				boardWidth: 800,
			});
			expect(labelColumnWidth()).toBe("240px");
		} finally {
			delete (Platform as { isPhone?: boolean }).isPhone;
		}
	});

	it("resizes a narrow board from the compact width it shows, up to the room left for a task column", async () => {
		const { pressKey, dragGrip, labelColumnWidth, config, grip } = await openSwimlaneBoard({ boardWidth: 400 });
		pressKey("ArrowRight");
		expect(config.swimlaneLabelWidth).toBe(80);
		expect(labelColumnWidth()).toBe("80px");

		dragGrip(100, 600);
		expect(config.swimlaneLabelWidth).toBe(228);
		expect(grip().getAttribute("aria-valuenow")).toBe("228");
	});

	it("offers an accessible resize grip in the header corner", async () => {
		const { grip } = await openSwimlaneBoard({ config: { swimlaneLabelWidth: 150 } });
		expect(grip().parentElement?.matches(".kanban-view__swimlane-row--header > .kanban-view__swimlane-label")).toBe(true);
		expect(grip().getAttribute("role")).toBe("separator");
		expect(grip().getAttribute("aria-orientation")).toBe("vertical");
		expect(grip().getAttribute("aria-label")).toBe("Resize row labels");
		expect(grip().getAttribute("aria-valuenow")).toBe("150");
		expect(grip().getAttribute("aria-valuemin")).toBe("72");
		expect(grip().getAttribute("aria-valuemax")).toBe("480");
		expect(grip().tabIndex).toBe(0);
	});

	it("reports a width saved elsewhere, such as in another pane, on the grip", async () => {
		const board = await openSwimlaneBoard({ config: { swimlaneLabelWidth: 150 } });
		board.saveWidthElsewhere(200);
		expect(board.labelColumnWidth()).toBe("200px");
		expect(board.grip().getAttribute("aria-valuenow")).toBe("200");
	});

	it("resizes the column live while dragging and saves the width once on release", async () => {
		const { pointer, labelColumnWidth, widthSaves, config, grip } = await openSwimlaneBoard();

		pointer("pointerdown", 100);
		pointer("pointermove", 160);
		expect(labelColumnWidth()).toBe("156px");
		expect(widthSaves()).toBe(0);

		pointer("pointermove", 1000);
		expect(labelColumnWidth()).toBe("480px");
		pointer("pointermove", 200);
		pointer("pointerup", 200);

		expect(labelColumnWidth()).toBe("196px");
		expect(config.swimlaneLabelWidth).toBe(196);
		expect(widthSaves()).toBe(1);
		expect(grip().getAttribute("aria-valuenow")).toBe("196");

		pointer("pointermove", 400);
		expect(labelColumnWidth()).toBe("196px");
	});

	it("marks the page as resizing only while dragging, which hides hover tooltips", async () => {
		const { pointer } = await openSwimlaneBoard();
		pointer("pointerdown", 100);
		expect(document.body.classList.contains("tn-swimlane-label-resizing")).toBe(true);
		pointer("pointerup", 140);
		expect(document.body.classList.contains("tn-swimlane-label-resizing")).toBe(false);
	});

	it("restores tooltips if the view closes in the middle of a drag", async () => {
		const { view, pointer } = await openSwimlaneBoard();
		pointer("pointerdown", 100);
		view.onunload();
		expect(document.body.classList.contains("tn-swimlane-label-resizing")).toBe(false);
	});

	it("ignores right-clicks and a second pointer during a drag", async () => {
		const { pointer, labelColumnWidth, widthSaves, config } = await openSwimlaneBoard();
		pointer("pointerdown", 100, { button: 2 });
		pointer("pointermove", 200, { button: 2 });
		expect(labelColumnWidth()).toBe("96px");

		pointer("pointerdown", 100);
		pointer("pointerdown", 300, { pointerId: 2 });
		pointer("pointermove", 400, { pointerId: 2 });
		pointer("pointerup", 400, { pointerId: 2 });
		expect(labelColumnWidth()).toBe("96px");
		expect(widthSaves()).toBe(0);

		pointer("pointerup", 120);
		expect(config.swimlaneLabelWidth).toBe(116);
	});

	it("keeps a press on the grip from reaching the corner cell, where row and column drags start", async () => {
		const { grip, pointer } = await openSwimlaneBoard();
		const reachedCorner = jest.fn();
		grip().parentElement!.addEventListener("pointerdown", reachedCorner);
		pointer("pointerdown", 100);
		expect(reachedCorner).not.toHaveBeenCalled();
		pointer("pointerup", 100);
	});

	it("does not save when a press on the grip leaves the width unchanged", async () => {
		const { dragGrip, widthSaves } = await openSwimlaneBoard();
		dragGrip(100, 100);
		expect(widthSaves()).toBe(0);
	});

	it("restores the starting width without saving when the drag is cancelled", async () => {
		const { pointer, labelColumnWidth, grip, widthSaves } = await openSwimlaneBoard({
			config: { swimlaneLabelWidth: 120 },
		});
		pointer("pointerdown", 100);
		pointer("pointermove", 300);
		expect(labelColumnWidth()).toBe("320px");
		pointer("pointercancel", 300);
		expect(labelColumnWidth()).toBe("120px");
		expect(grip().getAttribute("aria-valuenow")).toBe("120");
		expect(widthSaves()).toBe(0);
	});

	it("defers data refreshes until the resize drag ends", async () => {
		const { view, grip, pointer } = await openSwimlaneBoard();
		const refresh = jest.fn();
		(view as any).debouncedRefresh = refresh;
		pointer("pointerdown", 100);
		view.onDataUpdated();
		expect(refresh).not.toHaveBeenCalled();
		expect(grip().isConnected).toBe(true);
		pointer("pointerup", 140);
		expect(refresh).toHaveBeenCalledTimes(1);
	});

	it("resizes with the arrow keys", async () => {
		const { pressKey, labelColumnWidth, config } = await openSwimlaneBoard();
		pressKey("ArrowRight");
		expect(labelColumnWidth()).toBe("104px");
		expect(config.swimlaneLabelWidth).toBe(104);
		pressKey("ArrowLeft");
		expect(config.swimlaneLabelWidth).toBe(96);
	});

	it("ignores keys other than the left and right arrows", async () => {
		const { pressKey, widthSaves } = await openSwimlaneBoard();
		pressKey("Enter");
		pressKey("ArrowUp");
		expect(widthSaves()).toBe(0);
	});

	it("does not save an arrow key press at the edge of the range", async () => {
		const { pressKey, widthSaves } = await openSwimlaneBoard({ config: { swimlaneLabelWidth: 480 } });
		pressKey("ArrowRight");
		expect(widthSaves()).toBe(0);
	});

	it("fits the column to the widest row label plus a little room on double-click, up to the maximum", async () => {
		const board = await openSwimlaneBoard();
		const contentWidths: Record<string, number> = { "2026 Dec 10 - Thu": 172.4, Later: 64 };
		for (const lane of Object.keys(contentWidths)) {
			board.label(lane).getBoundingClientRect = () =>
				({ width: board.labelColumnWidth() === "max-content" ? contentWidths[lane] : 96 }) as DOMRect;
		}

		board.doubleClickGrip();
		const fitPadding = 8;
		expect(board.labelColumnWidth()).toBe(`${Math.ceil(172.4) + fitPadding}px`);
		expect(board.config.swimlaneLabelWidth).toBe(181);

		contentWidths["2026 Dec 10 - Thu"] = 900;
		board.doubleClickGrip();
		expect(board.config.swimlaneLabelWidth).toBe(480);
	});
});
