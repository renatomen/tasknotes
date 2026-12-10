import { openSwimlaneBoard } from "../../helpers/kanbanSwimlaneBoard";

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
});
