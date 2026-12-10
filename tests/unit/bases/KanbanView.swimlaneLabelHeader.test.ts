import fs from "fs";
import path from "path";
import { openSwimlaneBoard } from "../../helpers/kanbanSwimlaneBoard";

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
		const { label } = await openSwimlaneBoard();
		expect(label("Later").querySelector(".kanban-view__swimlane-count")?.textContent).toBe("(0)");
	});

	it("puts the count after the name, inside the title, separated by a space it can wrap at", async () => {
		const { label } = await openSwimlaneBoard();
		const title = label("Later").querySelector(".kanban-view__swimlane-title")!;
		expect(title.textContent).toBe("Later (0)");
		expect(title.lastElementChild?.classList.contains("kanban-view__swimlane-count")).toBe(true);
	});

	it("updates the bracketed count when the lane's task count changes", async () => {
		const { view, label } = await openSwimlaneBoard();
		(view as any).sortScopeTaskPaths.set("Later::open", ["a.md", "b.md"]);
		(view as any).updateSwimLaneCountDisplay("Later");
		expect(label("Later").querySelector(".kanban-view__swimlane-count")?.textContent).toBe("(2)");
	});

	it("leaves the count out of the swimlane name's button label and popover", async () => {
		const { label } = await openSwimlaneBoard();
		const name = label("Later").querySelector<HTMLElement>("[aria-haspopup='dialog']")!;
		expect(name.getAttribute("aria-label")).toBe("Later");
		expect(name.textContent).toBe("Later");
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

	it("lets the count drop to its own line instead of being cut off in a narrow column", () => {
		expect(cssBlock(readCss("bases-views.css"), ".kanban-view__swimlane-count")).not.toContain("white-space: nowrap;");
	});

	it("keeps the chevron level with the first title line when a lane is collapsed", () => {
		const block = cssBlock(
			readCss("bases-views.css"),
			".kanban-view__swimlane-row.is-collapsed .kanban-view__swimlane-label"
		);
		expect(block).not.toContain("align-items: center;");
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
