jest.mock("obsidian", () => ({ setIcon: jest.fn() }));

import {
	attachTaskModalListChips,
	taskModalListChipLabel,
} from "../../../src/modals/taskModalListChips";

function setup(value = "home, work") {
	const parent = document.createElement("div");
	document.body.appendChild(parent);
	const input = parent.createEl("input");
	const onChange = jest.fn();
	const chips = attachTaskModalListChips({
		input,
		value,
		removeLabel: (item) => `Remove ${item}`,
		onChange,
	});
	const labels = () =>
		Array.from(parent.querySelectorAll(".tn-list-chips__label")).map((label) => label.textContent);
	return { parent, input, onChange, chips, labels };
}

function type(input: HTMLInputElement, value: string): void {
	input.value = value;
	input.dispatchEvent(new Event("input"));
}

function press(input: HTMLInputElement, key: string): void {
	input.dispatchEvent(new KeyboardEvent("keydown", { key, cancelable: true }));
}

describe("taskModalListChips", () => {
	beforeEach(() => {
		document.body.innerHTML = "";
	});

	it("shows each stored value as a chip and leaves the input for the next one", () => {
		const { input, labels, onChange } = setup();

		expect(labels()).toEqual(["home", "work"]);
		expect(input.value).toBe("");
		expect(onChange).not.toHaveBeenCalled();
	});

	it("turns text before a comma into a chip and reports the text still being typed", () => {
		const { input, labels, onChange } = setup();

		type(input, "errands, pho");

		expect(labels()).toEqual(["home", "work", "errands"]);
		expect(input.value).toBe("pho");
		expect(onChange).toHaveBeenLastCalledWith("home, work, errands, pho");
	});

	it("adds the typed value on Enter and on leaving the field, without duplicates", () => {
		const { input, labels, onChange } = setup();

		type(input, "phone");
		press(input, "Enter");
		type(input, "home");
		input.dispatchEvent(new FocusEvent("blur"));

		expect(labels()).toEqual(["home", "work", "phone"]);
		expect(input.value).toBe("");
		expect(onChange).toHaveBeenLastCalledWith("home, work, phone");
	});

	it("leaves a half-typed link as text when the field is left", () => {
		const { input, labels, onChange } = setup("");

		type(input, "[[Chu");
		input.dispatchEvent(new FocusEvent("blur"));

		expect(labels()).toEqual([]);
		expect(input.value).toBe("[[Chu");
		expect(onChange).toHaveBeenLastCalledWith("[[Chu");
	});

	it("removes a chip with its button or with Backspace in an empty input", () => {
		const { parent, input, labels, onChange } = setup("home, work, phone");

		parent.querySelector<HTMLButtonElement>('[aria-label="Remove work"]')?.click();
		expect(labels()).toEqual(["home", "phone"]);
		expect(onChange).toHaveBeenLastCalledWith("home, phone");

		press(input, "Backspace");
		expect(labels()).toEqual(["home"]);
		expect(onChange).toHaveBeenLastCalledWith("home");
	});

	it("replaces its chips from outside without reporting a change", () => {
		const { chips, labels, onChange } = setup();

		chips.setValue("a, b");

		expect(labels()).toEqual(["a", "b"]);
		expect(chips.getValue()).toBe("a, b");
		expect(onChange).not.toHaveBeenCalled();
	});

	it("labels a wikilink with its alias or note name", () => {
		expect(taskModalListChipLabel("[[People/Chuck Norris]]")).toBe("Chuck Norris");
		expect(taskModalListChipLabel("[[People/Chuck Norris|Chuck]]")).toBe("Chuck");
		expect(taskModalListChipLabel("plain")).toBe("plain");
	});
});
