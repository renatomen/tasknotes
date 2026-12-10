export const SWIMLANE_LABEL_DEFAULT_WIDTH = 96;
export const SWIMLANE_LABEL_MIN_WIDTH = 72;
export const SWIMLANE_LABEL_MAX_WIDTH = 480;
const SWIMLANE_LABEL_KEYBOARD_STEP = 8;

export function clampSwimlaneLabelWidth(width: number): number {
	return Math.round(Math.min(SWIMLANE_LABEL_MAX_WIDTH, Math.max(SWIMLANE_LABEL_MIN_WIDTH, width)));
}

/** Reads a saved row-label width from the view config, falling back to the default. */
export function normalizeSwimlaneLabelWidth(value: unknown): number {
	const width = Number(value);
	return value != null && value !== "" && Number.isFinite(width)
		? clampSwimlaneLabelWidth(width)
		: SWIMLANE_LABEL_DEFAULT_WIDTH;
}

export interface SwimlaneLabelResizeOptions {
	label: string;
	getWidth: () => number;
	/** Applies a width while the person is still adjusting it. */
	preview: (width: number) => void;
	/** Applies and saves the final width. */
	commit: (width: number) => void;
	/** Measures the width the widest row label needs without wrapping. */
	measureContent: () => number;
}

/** Adds a drag grip on the right edge of the swimlane header corner cell. */
export function createSwimlaneLabelResizeGrip(
	corner: HTMLElement,
	options: SwimlaneLabelResizeOptions
): HTMLElement {
	const grip = corner.createDiv({
		cls: "kanban-view__swimlane-label-resize",
		attr: {
			role: "separator",
			"aria-orientation": "vertical",
			"aria-label": options.label,
			"aria-valuemin": String(SWIMLANE_LABEL_MIN_WIDTH),
			"aria-valuemax": String(SWIMLANE_LABEL_MAX_WIDTH),
			tabindex: "0",
		},
	});
	const showWidth = (width: number) => grip.setAttribute("aria-valuenow", String(width));
	showWidth(options.getWidth());

	let drag: { pointerId: number; startX: number; startWidth: number; width: number } | null = null;
	const widthAt = (clientX: number) =>
		drag ? clampSwimlaneLabelWidth(drag.startWidth + clientX - drag.startX) : options.getWidth();

	grip.addEventListener("pointerdown", (event: PointerEvent) => {
		event.preventDefault();
		event.stopPropagation();
		const startWidth = options.getWidth();
		drag = { pointerId: event.pointerId, startX: event.clientX, startWidth, width: startWidth };
		grip.setPointerCapture?.(event.pointerId);
		grip.classList.add("is-resizing");
	});
	grip.addEventListener("pointermove", (event: PointerEvent) => {
		if (!drag) return;
		drag.width = widthAt(event.clientX);
		options.preview(drag.width);
		showWidth(drag.width);
	});
	const finish = (event: PointerEvent) => {
		if (!drag) return;
		const width = event.type === "pointercancel" ? drag.startWidth : widthAt(event.clientX);
		grip.releasePointerCapture?.(drag.pointerId);
		grip.classList.remove("is-resizing");
		drag = null;
		showWidth(width);
		options.commit(width);
	};
	grip.addEventListener("pointerup", finish);
	grip.addEventListener("pointercancel", finish);
	grip.addEventListener("dblclick", (event: MouseEvent) => {
		event.preventDefault();
		event.stopPropagation();
		const width = clampSwimlaneLabelWidth(options.measureContent());
		showWidth(width);
		options.commit(width);
	});
	grip.addEventListener("keydown", (event: KeyboardEvent) => {
		const direction = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
		if (!direction) return;
		event.preventDefault();
		event.stopPropagation();
		const width = clampSwimlaneLabelWidth(options.getWidth() + direction * SWIMLANE_LABEL_KEYBOARD_STEP);
		showWidth(width);
		options.commit(width);
	});
	return grip;
}
