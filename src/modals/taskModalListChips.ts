import { setIcon } from "obsidian";

export interface TaskModalListChipsOptions {
	input: HTMLInputElement;
	/** Comma-separated, as the form stores it. */
	value: string;
	removeLabel: (item: string) => string;
	/** Receives the comma-separated value, including any text still being typed. */
	onChange: (value: string) => void;
	normalize?: (item: string) => string;
}

export interface TaskModalListChips {
	getValue(): string;
	getItems(): string[];
	/** Replaces the chips without calling onChange. */
	setValue(value: string): void;
}

const chipLists = new WeakMap<HTMLInputElement, TaskModalListChips>();

export function getTaskModalListChips(input: HTMLInputElement): TaskModalListChips | undefined {
	return chipLists.get(input);
}

/** Values already chosen in a list field, so suggestions can leave them out. */
export function getTaskModalListSelection(input: HTMLInputElement): string[] {
	return chipLists.get(input)?.getItems() ?? [];
}

export function splitTaskModalListValue(value: string): string[] {
	return value
		.split(",")
		.map((item) => item.trim())
		.filter((item) => item.length > 0);
}

const WIKILINK = /^\[\[([^\]]+)\]\]$/;

/** The text a chip shows: a wikilink's alias, else its note name. */
export function taskModalListChipLabel(item: string): string {
	const link = WIKILINK.exec(item);
	if (!link) return item;
	const [target, alias] = link[1].split("|");
	return (alias ?? target.split("/").pop() ?? target).trim();
}

/** Shows each value of a comma-separated field as a removable chip; the input keeps only the value being typed. */
export function attachTaskModalListChips(options: TaskModalListChipsOptions): TaskModalListChips {
	const { input, removeLabel, onChange } = options;
	const normalize = options.normalize ?? ((item: string) => item);
	let items: string[] = [];

	const parent = input.parentElement;
	if (!parent) throw new Error("A list field needs a parent element");
	const field = parent.createDiv({ cls: "tn-list-chips" });
	parent.insertBefore(field, input);
	field.appendChild(input);
	input.classList.add("tn-list-chips__input");
	field.addEventListener("mousedown", (event) => {
		if (event.target === field) {
			event.preventDefault();
			input.focus();
		}
	});

	const compose = () => [...items, input.value.trim()].filter((item) => item.length > 0).join(", ");
	const emit = () => onChange(compose());

	const add = (raw: string) => {
		const item = normalize(raw.trim()).trim();
		if (item && !items.includes(item)) items.push(item);
	};

	const placeholder = input.placeholder;
	const render = () => {
		input.placeholder = items.length > 0 ? "" : placeholder;
		field.querySelectorAll(".tn-list-chips__chip").forEach((chip) => chip.remove());
		items.forEach((item, index) => {
			const chip = field.createSpan({
				cls: WIKILINK.test(item) ? "tn-list-chips__chip tn-list-chips__chip--link" : "tn-list-chips__chip",
				attr: { title: item },
			});
			chip.createSpan({ cls: "tn-list-chips__label", text: taskModalListChipLabel(item) });
			const remove = chip.createEl("button", {
				cls: "clickable-icon tn-list-chips__remove",
				attr: { type: "button", "aria-label": removeLabel(item) },
			});
			setIcon(remove, "x");
			remove.addEventListener("click", () => {
				items.splice(index, 1);
				render();
				emit();
				input.focus();
			});
			field.insertBefore(chip, input);
		});
	};

	const commitDraft = () => {
		const draft = input.value.trim();
		// A link still being typed stays text until its suggestion is picked or it is closed.
		if (!draft || (draft.startsWith("[[") && !WIKILINK.test(draft))) return false;
		add(input.value);
		input.value = "";
		render();
		return true;
	};

	input.addEventListener("input", () => {
		const parts = input.value.split(",");
		if (parts.length > 1) {
			parts.slice(0, -1).forEach(add);
			input.value = parts[parts.length - 1].trimStart();
			render();
		}
		emit();
	});
	input.addEventListener("keydown", (event) => {
		if (event.isComposing) return;
		const suggestionsOpen = input.ownerDocument.querySelector(".suggestion-container") !== null;
		if (event.key === "Enter" && !suggestionsOpen && commitDraft()) {
			event.preventDefault();
			emit();
		} else if (event.key === "Backspace" && input.value === "" && items.length > 0) {
			event.preventDefault();
			items.pop();
			render();
			emit();
		}
	});
	input.addEventListener("blur", () => {
		if (commitDraft()) emit();
	});

	const chips: TaskModalListChips = {
		getValue: compose,
		getItems: () => [...items],
		setValue(value: string) {
			items = [];
			splitTaskModalListValue(value).forEach(add);
			input.value = "";
			render();
		},
	};
	chips.setValue(options.value);
	chipLists.set(input, chips);
	return chips;
}
