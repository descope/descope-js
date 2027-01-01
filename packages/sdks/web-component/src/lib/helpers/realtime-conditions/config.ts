/**
 * Single source of truth for the events the real-time conditions mixin
 * subscribes to. We listen to both `input` and `change` because some custom
 * elements (notably descope-checkbox) dispatch `input` with the stale value
 * before their internal state updates; `change` fires with the new value.
 * The handler is idempotent, so receiving both events for one user action is
 * harmless. Swapping events is a one-line change.
 */
export const REALTIME_CONDITION_EVENTS = ['input', 'change'] as const;

/** Debounce window applied before re-evaluation runs. */
export const REALTIME_CONDITION_DEBOUNCE_MS = 50;

/** Typing pause before the live conditions request is sent. */
export const LIVE_CONDITION_DEBOUNCE_MS = 300;

/** Longest a submit waits for a pending live conditions answer. */
export const LIVE_CONDITION_SUBMIT_WAIT_MS = 1000;

/**
 * Pause before a click condition presses its button, after typing in a text
 * field. Long, since a press cannot be taken back and a half typed value can
 * already meet the condition.
 */
export const CLICK_CONDITION_TYPING_DELAY_MS = 1000;

/**
 * Same, after anything else. Longer than the 100ms in which a second submit is
 * ignored.
 */
export const CLICK_CONDITION_DELAY_MS = 150;

/** Presses with no user action between them, per screen. */
export const CLICK_CONDITION_MAX_PRESSES = 3;
