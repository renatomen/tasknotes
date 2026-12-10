export const SWIMLANE_LABEL_DEFAULT_WIDTH = 96;
export const SWIMLANE_LABEL_MIN_WIDTH = 72;
const SWIMLANE_LABEL_MAX_WIDTH = 480;
const SWIMLANE_LABEL_KEYBOARD_STEP = 8;
const ARROW_KEY_DIRECTION: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 };
/** Set on the body during a drag so the grip's hover tooltip doesn't cover the board. */
export const SWIMLANE_LABEL_RESIZING_BODY_CLASS = "tn-swimlane-label-resizing";

function clampSwimlaneLabelWidth(width: number): number {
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
	/** Applies and saves the final width. Only called when the width changed. */
	commit: (width: number) => void;
	/** Measures the width the widest row label needs without wrapping. */
	measureContent: () => number;
	/** Upper limit for the current board, below the overall maximum. */
	getMaxWidth?: () => number;
	onDragStart?: () => void;
	/** Called when a pointer resize ends, whether or not it saved a width. */
	onDragEnd?: () => void;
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
	const clamp = (width: number) =>
		Math.min(clampSwimlaneLabelWidth(width), Math.max(SWIMLANE_LABEL_MIN_WIDTH, options.getMaxWidth?.() ?? Infinity));
	const showWidth = (width: number) => grip.setAttribute("aria-valuenow", String(width));
	showWidth(options.getWidth());
	const commitIfChanged = (width: number) => {
		showWidth(width);
		if (width !== options.getWidth()) options.commit(width);
	};

	let drag: { pointerId: number; startX: number; startWidth: number; width: number } | null = null;
	const widthAt = (clientX: number, start: { startX: number; startWidth: number }) =>
		clamp(start.startWidth + clientX - start.startX);

	grip.addEventListener("pointerdown", (event: PointerEvent) => {
		if (event.button !== 0 || drag) return;
		event.preventDefault();
		event.stopPropagation();
		const startWidth = options.getWidth();
		drag = { pointerId: event.pointerId, startX: event.clientX, startWidth, width: startWidth };
		grip.setPointerCapture?.(event.pointerId);
		grip.classList.add("is-resizing");
		grip.ownerDocument.body.classList.add(SWIMLANE_LABEL_RESIZING_BODY_CLASS);
		options.onDragStart?.();
	});
	grip.addEventListener("pointermove", (event: PointerEvent) => {
		if (!drag || event.pointerId !== drag.pointerId) return;
		const width = widthAt(event.clientX, drag);
		if (width === drag.width) return;
		drag.width = width;
		options.preview(width);
		showWidth(width);
	});
	const finish = (event: PointerEvent) => {
		if (!drag || event.pointerId !== drag.pointerId) return;
		const start = drag;
		drag = null;
		grip.releasePointerCapture?.(start.pointerId);
		grip.classList.remove("is-resizing");
		grip.ownerDocument.body.classList.remove(SWIMLANE_LABEL_RESIZING_BODY_CLASS);
		// Restore the starting width first, so a cancelled or no-op gesture leaves nothing behind.
		options.preview(start.startWidth);
		if (event.type === "pointerup") {
			commitIfChanged(widthAt(event.clientX, start));
		} else {
			showWidth(start.startWidth);
		}
		options.onDragEnd?.();
	};
	grip.addEventListener("pointerup", finish);
	grip.addEventListener("pointercancel", finish);
	// Fallback for capture lost without pointerup or pointercancel; finish() ignores it after either.
	grip.addEventListener("lostpointercapture", finish);
	grip.addEventListener("dblclick", (event: MouseEvent) => {
		event.preventDefault();
		event.stopPropagation();
		commitIfChanged(clamp(options.measureContent()));
	});
	grip.addEventListener("keydown", (event: KeyboardEvent) => {
		const direction = ARROW_KEY_DIRECTION[event.key];
		if (!direction) return;
		event.preventDefault();
		event.stopPropagation();
		commitIfChanged(
			clamp(options.getWidth() + direction * SWIMLANE_LABEL_KEYBOARD_STEP)
		);
	});
	return grip;
}
