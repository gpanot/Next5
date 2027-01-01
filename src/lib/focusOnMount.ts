/** Ref for a title that replaces what was just tapped: it takes the focus once, so a screen reader reads the new screen. */
export const focusOnMount = (el: HTMLElement | null): void => el?.focus({ preventScroll: true });
