import { type App, setIcon } from "obsidian";

export interface TaskModalDetailsPaneState {
	width: number | null;
	collapsed: boolean;
}

export interface TaskModalDetailsPaneLabels {
	collapse: string;
	expand: string;
	resize: string;
}

export interface TaskModalDetailsPaneOptions {
	app: Pick<App, "loadLocalStorage" | "saveLocalStorage">;
	layoutEl: HTMLElement;
	modalEl: HTMLElement;
	pane: HTMLElement;
	header: HTMLElement;
	labels: TaskModalDetailsPaneLabels;
}

const STORAGE_KEY = "tasknotes-task-modal-details-pane";
const COLLAPSED_CLASS = "tn-task-modal--details-collapsed";
const WIDTH_PROPERTY = "--tn-task-modal-details-width";
const MIN_PANE_WIDTH = 280;
const MIN_FIELDS_WIDTH = 360;
const KEYBOARD_STEP = 24;

export function readTaskModalDetailsPaneState(stored: unknown): TaskModalDetailsPaneState {
	const record = stored && typeof stored === "object" ? (stored as Record<string, unknown>) : {};
	const width = typeof record.width === "number" && Number.isFinite(record.width) ? record.width : null;
	return { width, collapsed: record.collapsed === true };
}

/** Keeps both the pane and the fields beside it usable at any modal width. */
export function clampTaskModalDetailsPaneWidth(width: number, modalWidth: number): number {
	const maxWidth = Math.max(MIN_PANE_WIDTH, modalWidth - MIN_FIELDS_WIDTH);
	return Math.round(Math.min(maxWidth, Math.max(MIN_PANE_WIDTH, width)));
}

function setLayoutCssProps(el: HTMLElement, props: Record<string, string>): void {
	if (typeof el.setCssProps === "function") {
		el.setCssProps(props);
		return;
	}
	for (const [property, value] of Object.entries(props)) {
		el.style.setProperty(property, value);
	}
}

/** Adds the collapse toggle and the drag divider; the state is saved per device and restored on the next open. */
export function attachTaskModalDetailsPane(options: TaskModalDetailsPaneOptions): void {
	const { app, layoutEl, modalEl, pane, header, labels } = options;
	const state = readTaskModalDetailsPaneState(app.loadLocalStorage(STORAGE_KEY));
	const save = () => app.saveLocalStorage(STORAGE_KEY, { ...state });

	const editorEl = pane.querySelector<HTMLElement>(".tn-task-modal__markdown-editor--details");
	if (editorEl && !editorEl.id) editorEl.id = `tn-task-modal-details-editor-${Date.now()}`;

	const toggle = header.createEl("button", {
		cls: "clickable-icon tn-task-modal__details-toggle-pane",
		attr: { type: "button" },
	});
	if (editorEl) toggle.setAttribute("aria-controls", editorEl.id);
	setIcon(toggle.createSpan({ cls: "tn-task-modal__details-toggle-icon--pane" }), "panel-right-close");
	setIcon(toggle.createSpan({ cls: "tn-task-modal__details-toggle-icon--section" }), "chevron-up");

	const resizer = pane.createDiv({
		cls: "tn-task-modal__details-resizer",
		attr: {
			role: "separator",
			tabindex: "0",
			"aria-orientation": "vertical",
			"aria-label": labels.resize,
			"aria-valuemin": String(MIN_PANE_WIDTH),
		},
	});

	const apply = () => {
		layoutEl.classList.toggle(COLLAPSED_CLASS, state.collapsed);
		const label = state.collapsed ? labels.expand : labels.collapse;
		toggle.setAttribute("aria-label", label);
		toggle.setAttribute("aria-expanded", String(!state.collapsed));
		const paneIcon = toggle.querySelector<HTMLElement>(".tn-task-modal__details-toggle-icon--pane");
		const sectionIcon = toggle.querySelector<HTMLElement>(".tn-task-modal__details-toggle-icon--section");
		if (paneIcon) setIcon(paneIcon, state.collapsed ? "panel-right-open" : "panel-right-close");
		if (sectionIcon) setIcon(sectionIcon, state.collapsed ? "chevron-down" : "chevron-up");
		if (state.width === null) {
			layoutEl.style.removeProperty(WIDTH_PROPERTY);
		} else {
			setLayoutCssProps(layoutEl, { [WIDTH_PROPERTY]: `${state.width}px` });
			resizer.setAttribute("aria-valuenow", String(state.width));
		}
	};

	const resizeTo = (width: number) => {
		state.width = clampTaskModalDetailsPaneWidth(width, modalEl.getBoundingClientRect().width);
		apply();
	};

	toggle.addEventListener("click", () => {
		state.collapsed = !state.collapsed;
		apply();
		save();
	});

	let drag: { pointerId: number; startX: number; startWidth: number } | null = null;
	resizer.addEventListener("pointerdown", (event) => {
		if (state.collapsed || event.button !== 0) return;
		event.preventDefault();
		resizer.setPointerCapture(event.pointerId);
		drag = {
			pointerId: event.pointerId,
			startX: event.clientX,
			startWidth: pane.getBoundingClientRect().width,
		};
		layoutEl.classList.add("tn-task-modal--details-resizing");
	});
	resizer.addEventListener("pointermove", (event) => {
		if (drag?.pointerId !== event.pointerId) return;
		resizeTo(drag.startWidth - (event.clientX - drag.startX));
	});
	const endDrag = (event: PointerEvent) => {
		if (drag?.pointerId !== event.pointerId) return;
		drag = null;
		layoutEl.classList.remove("tn-task-modal--details-resizing");
		save();
	};
	resizer.addEventListener("pointerup", endDrag);
	resizer.addEventListener("pointercancel", endDrag);
	resizer.addEventListener("dblclick", () => {
		state.width = null;
		apply();
		save();
	});
	resizer.addEventListener("keydown", (event) => {
		if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
		event.preventDefault();
		const current = pane.getBoundingClientRect().width;
		resizeTo(current + (event.key === "ArrowLeft" ? KEYBOARD_STEP : -KEYBOARD_STEP));
		save();
	});

	apply();
}
