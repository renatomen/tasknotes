export const SWIMLANE_LABEL_DEFAULT_WIDTH = 96;
export const SWIMLANE_LABEL_MIN_WIDTH = 72;
export const SWIMLANE_LABEL_MAX_WIDTH = 480;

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
