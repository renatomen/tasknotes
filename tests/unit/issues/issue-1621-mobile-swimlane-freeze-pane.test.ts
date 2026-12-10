import fs from "fs";
import path from "path";

function readCss(file: string): string {
	return fs.readFileSync(path.resolve(__dirname, "../../../styles", file), "utf8");
}

function extractCssBlock(css: string, selector: string): string {
	const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	const match = css.match(new RegExp(`${escapedSelector}\\s*\\{([^}]*)\\}`));
	return match?.[1] ?? "";
}

describe("Issue #1621: mobile Kanban swimlane label", () => {
	it("keeps the swimlane name bar pinned on mobile", () => {
		const bar = extractCssBlock(readCss("bases-views.css"), ".kanban-view__swimlane-label");
		const mobileBar = extractCssBlock(
			readCss("kanban-view.css"),
			"body.is-mobile .tasknotes-plugin .kanban-view__swimlane-label"
		);

		expect(bar).toContain("position: sticky;");
		expect(mobileBar).not.toBe("");
		expect(mobileBar).not.toMatch(/position\s*:/);
	});
});
