import fs from "fs";
import path from "path";

function cssBlock(file: string, selector: string): string {
	const css = fs.readFileSync(path.resolve(__dirname, "../../../styles", file), "utf8");
	const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	return css.match(new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`))?.[1] ?? "";
}

describe("Sticky Kanban swimlane labels on desktop", () => {
	it("keeps the label column pinned while the board scrolls sideways", () => {
		expect(cssBlock("bases-views.css", ".kanban-view__swimlane-label")).toContain("position: sticky;");
	});

	it("clips swimlane rows without making each row its own scroll container", () => {
		// overflow: hidden turns every row into a scroll container, so the sticky label
		// sticks to its row (which never scrolls) and leaves with the board.
		const row = cssBlock("bases-views.css", ".kanban-view__swimlane-row");
		expect(row).toContain("overflow: clip;");
		expect(row).not.toContain("overflow: hidden;");
	});
});
