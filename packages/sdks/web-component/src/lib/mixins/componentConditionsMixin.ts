/* eslint-disable import/prefer-default-export, no-param-reassign */
import { compose, createSingletonMixin } from '@descope/sdk-helpers';
import { loggerMixin } from '@descope/sdk-mixins';
import { ClickMemory } from '../helpers/realtime-conditions/clickMemory';
import {
  CLICK_CONDITION_DELAY_MS,
  CLICK_CONDITION_MAX_PRESSES,
  CLICK_CONDITION_TYPING_DELAY_MS,
  LIVE_CONDITION_DEBOUNCE_MS,
  LIVE_CONDITION_SUBMIT_WAIT_MS,
  REALTIME_CONDITION_DEBOUNCE_MS,
  REALTIME_CONDITION_EVENTS,
} from '../helpers/realtime-conditions/config';
import {
  collectReferencedFormKeys,
  collectTouchedComponentIds,
  evaluateAll,
  evaluateCondition,
  FormSnapshot,
} from '../helpers/realtime-conditions/evaluator';
import {
  apply,
  COMPONENT_ACTIONS,
  escapeSelector,
} from '../helpers/realtime-conditions/applier';
import {
  DESCOPE_ATTRIBUTE_EXCLUDE_FIELD,
  DESCOPE_CLICK_CONDITIONS_SESSION_STORAGE_KEY_PREFIX,
  NEXT_BUTTON_SELECTOR,
} from '../constants';
import type { RealtimeComponentsCondition, ScreenState } from '../types';

const LOG_PREFIX = 'component-conditions:';

// What the mixin needs from its host: a way to subscribe to loading state
// so input handling can pause while the next request is in flight. Defined
// as an interface (not imported) to avoid a circular dependency on BaseDescopeWc.
export interface PausableHost {
  nextRequestStatus?: {
    // subscribe returns a token; pass that token to unsubscribe — not the handler.
    subscribe: (cb: (v: { isLoading: boolean }) => void) => string;
    unsubscribe?: (token: string) => void;
  };
  // the step on screen; a submit that moves on changes it before loading ends
  flowState?: {
    current?: { stepId?: string | null; executionId?: string | null };
  };
  projectId?: string;
  flowId?: string;
  // validity of the screen's fields, without showing errors
  areInputsValid?: () => boolean;
}

// The user did something, so a next press by us is not part of a loop
const USER_ACTION_EVENTS = ['keydown', 'paste', 'pointerdown'] as const;

// Sends the live inputs to the server and resolves with its answers
// (`liveConditions.<n>` -> boolean), or undefined when the call failed.
// Provided by the host, so the mixin knows nothing about the SDK.
export type LiveConditionsSender = (
  inputs: Record<string, unknown>,
) => Promise<Record<string, unknown> | undefined>;

// Synthetic snapshot keys the server answers for. Never a real input name
// (the server leaves `liveConditions` out when an input starts with it).
const LIVE_KEY_PREFIX = 'liveConditions.';

interface LiveRuntime {
  // field names as the server listed them; these are the keys we send
  inputs: string[];
  // the same names as `form.x`, to match input events
  formKeys: Set<string>;
  timer: ReturnType<typeof setTimeout> | null;
  // JSON of the last values sent, to skip sending the same set twice
  lastSent: string | null;
  // JSON of the values the answers in the snapshot belong to
  answeredFor: string | null;
  // bumped on every send and on teardown; only the latest answer is used
  seq: number;
  // the live answers the server sent with the render; we go back to these
  // when a later live request fails
  renderValues: Record<string, unknown>;
  // the request being sent and handled right now, if any
  inFlight: Promise<void> | null;
}

interface ClickRuntime {
  conditions: RealtimeComponentsCondition[];
  // by index: met and already handled, so it does not press
  used: boolean[];
  // the key of this screen in the click memory
  screenKey: string;
  stepId: string | null | undefined;
  timer: ReturnType<typeof setTimeout> | null;
  // when the running timer fires
  due: number;
  // the condition our own click() is running for
  pressing: RealtimeComponentsCondition | null;
  // the user typed on this screen
  typed: boolean;
  // how many inputs the user changed
  edits: number;
  canStore: boolean;
  userActionHandler: () => void;
}

export interface RealtimeRuntime {
  conditions: RealtimeComponentsCondition[];
  // IDs of components that any rule can change
  touchedIds: Set<string>;
  // latest form values on screen
  snapshot: FormSnapshot;
  // what's currently applied on screen for touched components.
  // Compared against on each re-evaluation to know what to change.
  applied: Record<string, string>;
  // What the server told us to apply for these components. Stays fixed for
  // the screen's lifetime so we can fall back to it when a real-time rule
  // stops matching. Without this, a server-set action could disappear when
  // a real-time rule briefly fires on the same component.
  serverBaseline: Record<string, string>;
  debounceTimer: ReturnType<typeof setTimeout> | null;
  // true while paused (during submit, to avoid stale updates)
  paused: boolean;
  unsubscribePauseListener: (() => void) | null;
  // the listener we attach to form events (kept so we can detach)
  inputHandler: (e: Event) => void;
  // the screen root we work against
  root: HTMLElement | null;
  // server re-evaluated conditions; null when the screen has none
  live: LiveRuntime | null;
  // conditions that press a button; null when the screen has none
  clicks: ClickRuntime | null;
}

// Some inputs already have `name="form.x"`, others use `name="x"`. Always
// return the `form.x` form so it lines up with what rules reference.
function toFormKey(name: string): string {
  return name.startsWith('form.') ? name : `form.${name}`;
}

// Try the full `form.x` first (descope components), then `x` (plain inputs).
function findInputForFormKey(
  root: ParentNode,
  formKey: string,
): Element | null {
  const bare = formKey.startsWith('form.')
    ? formKey.slice('form.'.length)
    : formKey;
  return (
    root.querySelector(`[name="${escapeSelector(formKey)}"]`) ||
    root.querySelector(`[name="${escapeSelector(bare)}"]`)
  );
}

// Read the current value off a form input. Reads JS properties (not HTML
// attributes) so we pick up both the component's default and any value
// carried over from earlier screens.
//
// Native <input type=checkbox> needs special handling: `.value` is always
// "on", only `.checked` reflects the real state. Descope boolean components
// (descope-checkbox, descope-switch-toggle) expose `.checked` on their class.
function readInputValue(el: Element): unknown {
  if (el instanceof HTMLInputElement) {
    return el.type === 'checkbox' ? el.checked : el.value;
  }
  if ('checked' in el) {
    return (el as unknown as { checked: boolean }).checked;
  }
  if ('value' in el) {
    return (el as unknown as { value: unknown }).value;
  }
  return undefined;
}

// Safeguard: a secret (password, one-time code, security answer) is never sent
// to the live endpoint, even if the server lists such a field in `inputs`.
const SECRET_FIELD_NAMES = new Set([
  'descope-password',
  'descope-new-password',
  'descope-passcode',
  'descope-passcode-internal',
  'descope-security-questions-setup',
  'descope-security-questions-verify',
]);
function isSecretField(el: Element): boolean {
  return (
    SECRET_FIELD_NAMES.has(el.localName) ||
    (el instanceof HTMLInputElement && el.type === 'password')
  );
}

// Read the current DOM value of every key the rules reference into the
// snapshot. True when one of them changed.
function readFormValues(
  root: ParentNode,
  conditions: RealtimeComponentsCondition[],
  snapshot: FormSnapshot,
): boolean {
  let changed = false;
  collectReferencedFormKeys(conditions).forEach((formKey) => {
    if (formKey.startsWith(LIVE_KEY_PREFIX)) return;
    const el = findInputForFormKey(root, formKey);
    if (!el) return;
    const v = readInputValue(el);
    if (v === undefined) return;
    if (snapshot[formKey] !== v) changed = true;
    snapshot[formKey] = v;
  });
  return changed;
}

// Descope components that change value in one step (a pick, not typing).
const CHOICE_FIELD_NAMES = new Set([
  'descope-combo-box',
  'descope-multi-select-combo-box',
  'descope-radio-group',
  'descope-button-selection-group',
  'descope-button-multi-selection-group',
]);

// Checkboxes, toggles and choice fields change in one step, so no typing
// pause to wait for.
function isChoiceField(el: Element, value: unknown): boolean {
  return (
    typeof value === 'boolean' ||
    el instanceof HTMLSelectElement ||
    CHOICE_FIELD_NAMES.has(el.localName)
  );
}

// DescopeWc renames an empty passkey (webauthn) field to `user-<name>`.
// Undo the prefix so it still counts as `<name>` for live conditions.
const CONDITIONAL_UI_NAME_PREFIX = 'user-';
function liveInputName(el: Element, name: string): string {
  return el.getAttribute('autocomplete') === 'webauthn' &&
    name.startsWith(CONDITIONAL_UI_NAME_PREFIX)
    ? name.slice(CONDITIONAL_UI_NAME_PREFIX.length)
    : name;
}

// The input for a live form key: the usual lookup, or the empty passkey field
// that DescopeWc renamed to `user-<name>`.
function findLiveInput(root: ParentNode, formKey: string): Element | null {
  const bare = formKey.startsWith('form.')
    ? formKey.slice('form.'.length)
    : formKey;
  return (
    findInputForFormKey(root, formKey) ||
    root.querySelector(
      `[autocomplete="webauthn"][name="${escapeSelector(
        CONDITIONAL_UI_NAME_PREFIX + bare,
      )}"]`,
    )
  );
}

// Current values of the live inputs, with their JSON type (a checkbox is a
// boolean). Secrets and excluded fields are never read, even if listed.
function readLiveInputs(
  root: ParentNode,
  names: string[],
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  names.forEach((name) => {
    const el = findLiveInput(root, toFormKey(name));
    if (!el) return;
    if (el.hasAttribute(DESCOPE_ATTRIBUTE_EXCLUDE_FIELD)) return;
    if (isSecretField(el)) return;
    const v = readInputValue(el);
    if (v !== undefined) out[name] = v;
  });
  return out;
}

// Empty, missing and unchecked all read as "no value" on both sides.
function sameAsRender(domValue: unknown, renderValue: unknown): boolean {
  const norm = (v: unknown) =>
    v === undefined || v === null || v === false ? '' : String(v);
  return norm(domValue) === norm(renderValue);
}

function shallowEqualStringMap(
  a: Record<string, string>,
  b: Record<string, string>,
): boolean {
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  return keysA.every((k) => a[k] === b[k]);
}

function emptyRuntime(): RealtimeRuntime {
  return {
    conditions: [],
    touchedIds: new Set(),
    snapshot: {},
    applied: {},
    serverBaseline: {},
    debounceTimer: null,
    paused: false,
    unsubscribePauseListener: null,
    inputHandler: () => {},
    root: null,
    live: null,
    clicks: null,
  };
}

function isLiveCondition(condition: RealtimeComponentsCondition): boolean {
  return Array.from(collectReferencedFormKeys([condition])).some((key) =>
    key.startsWith(LIVE_KEY_PREFIX),
  );
}

// False while the server's answer for the values on screen is not here yet
function hasAnswer(
  runtime: RealtimeRuntime,
  condition: RealtimeComponentsCondition,
): boolean {
  const { live, root } = runtime;
  if (!live || !root || !isLiveCondition(condition)) return true;
  return live.answeredFor === JSON.stringify(readLiveInputs(root, live.inputs));
}

// The timer button is left out: its host click() runs nothing
function findClickTarget(
  root: ParentNode,
  condition: RealtimeComponentsCondition,
): HTMLElement | undefined {
  const id = condition.componentIds?.[0];
  if (!id) return undefined;
  return Array.from(
    root.querySelectorAll<HTMLElement>(`[id="${escapeSelector(id)}"]`),
  ).find(
    (el) =>
      el.matches(NEXT_BUTTON_SELECTOR) &&
      el.localName !== 'descope-timer-button',
  );
}

// A hidden button is pressed like any other; only a disabled one is not
function isDisabled(el: Element): boolean {
  const disabled = el.getAttribute('disabled');
  return disabled !== null && disabled !== 'false';
}

// For each touched component, pick the real-time action if a rule is firing
// for it, otherwise fall back to the server's action. Components that no rule
// touches are not in the result — those were already painted by
// applyComponentsState.
function effectiveActions(
  realtimeVerdict: Record<string, string>,
  serverBaseline: Record<string, string>,
  touchedIds: Set<string>,
): Record<string, string> {
  const out: Record<string, string> = {};
  touchedIds.forEach((id) => {
    if (realtimeVerdict[id]) {
      out[id] = realtimeVerdict[id];
    } else if (serverBaseline[id]) {
      out[id] = serverBaseline[id];
    }
  });
  return out;
}

export const componentConditionsMixin = createSingletonMixin(
  <T extends CustomElementConstructor>(superclass: T) => {
    // Pull in loggerMixin so `this.logger` is available no matter where
    // this mixin sits in the chain.
    const BaseClass = compose(loggerMixin)(superclass);

    return class ComponentConditionsMixin extends BaseClass {
      // One runtime per <descope-wc> element.
      #rtRuntime: RealtimeRuntime = emptyRuntime();

      #liveSender: LiveConditionsSender | null = null;

      #clickMemory = new ClickMemory();

      // Set only inside the synchronous part of a submit we started (null
      // otherwise). After a wait, it tells if that press still holds
      getClickPressCheck(): ((button: HTMLElement) => boolean) | null {
        const runtime = this.#rtRuntime;
        const { clicks, root } = runtime;
        const condition = clicks?.pressing;
        if (!clicks || !root || !condition) return null;

        const { edits } = clicks;
        return (button) => {
          // the user is still typing, so the press waits for the next pause
          if (clicks.edits !== edits) return false;
          // the last keystrokes may still be on their way to the snapshot
          if (readFormValues(root, [condition], runtime.snapshot)) {
            clicks.typed = true;
          }
          return (
            hasAnswer(runtime, condition) &&
            evaluateCondition(condition, runtime.snapshot) &&
            this.#passesSilentCheck(button, clicks.typed)
          );
        };
      }

      // checked silently while typing, so the focus does not move. A press
      // at load shows the field errors, like a press by hand
      #passesSilentCheck(button: HTMLElement, typed: boolean): boolean {
        return (
          !typed ||
          button.getAttribute('formnovalidate') === 'true' ||
          (this as unknown as PausableHost).areInputsValid?.() !== false
        );
      }

      // Call when a submit of the current screen starts, by hand or by us,
      // before the other components get disabled for it.
      noteSubmitStart(
        byClickCondition = !!this.#rtRuntime.clicks?.pressing,
      ): void {
        const runtime = this.#rtRuntime;
        const { clicks, root } = runtime;
        if (!clicks || !root) return;
        readFormValues(root, clicks.conditions, runtime.snapshot);

        clicks.used = clicks.conditions.map((condition, i) => {
          if (
            hasAnswer(runtime, condition) &&
            !evaluateCondition(condition, runtime.snapshot)
          ) {
            return false;
          }
          // a button that could not be pressed keeps its mark
          const button = findClickTarget(root, condition);
          if (!button || isDisabled(button)) {
            return !!clicks.used[i];
          }
          return true;
        });

        const { presses } = this.#clickMemory.get(clicks.screenKey);
        this.#clickMemory.set(clicks.screenKey, {
          used: clicks.used.flatMap((used, i) => (used ? [i] : [])),
          presses: presses + (byClickCondition ? 1 : 0),
        });
      }

      // Call when the flow restarts
      restartClickMemory(): void {
        const host = this as unknown as PausableHost;
        this.#clickMemory.restart(host.flowState?.current?.executionId ?? '');
      }

      setLiveConditionsSender(sender: LiveConditionsSender): void {
        this.#liveSender = sender;
      }

      /**
       * Apply the server's hide/disable/read-only actions to the DOM.
       * Logs unknown actions here (runs once per screen) but stays quiet on
       * the keystroke path to avoid log spam.
       */
      applyComponentsState(
        root: ParentNode,
        componentsState: Record<string, string> | undefined,
      ): void {
        if (!componentsState) return;
        Object.entries(componentsState).forEach(([id, action]) => {
          if (!(COMPONENT_ACTIONS as readonly string[]).includes(action)) {
            this.logger.error(
              `Unknown component action "${action}" for component with id "${id}"`,
              `Valid actions are ${COMPONENT_ACTIONS.map((a) => `"${a}"`).join(
                ', ',
              )}`,
            );
          }
        });
        apply(root, {}, componentsState);
      }

      /**
       * Set up real-time conditions for the current screen. Safe to call
       * twice — a second call rebuilds from screenState.
       *
       * Must run AFTER `updateScreenFromScreenState`, so the DOM reads below
       * see both server-shipped values and any component defaults from the
       * HTML.
       */
      initRealtimeConditions(
        rootElement: HTMLElement,
        screenState: ScreenState | undefined,
        screenId?: string,
      ): void {
        this.#teardownRealtimeRuntime();

        // A new backend sends `liveConditions` when some rules on this screen
        // are re-evaluated by the server while typing. Its lists replace the
        // top-level ones, which stay as they were for older SDKs.
        const liveState = screenState?.liveConditions;
        const conditions =
          (liveState
            ? liveState.realtimeComponentsConditions
            : screenState?.realtimeComponentsConditions) ?? [];
        const clickConditions = screenState?.clickConditions ?? [];
        if (!conditions.length && !clickConditions.length) {
          this.logger.debug(
            `${LOG_PREFIX} no real-time rules to apply on this screen`,
          );
          return;
        }
        this.logger.info(
          `${LOG_PREFIX} found ${conditions.length} real-time rule(s) for this screen`,
        );

        // screenState.form uses "phone"; rules reference "form.phone".
        // Add the prefix on the way in.
        const initialSnapshot: FormSnapshot = {};
        Object.entries(screenState?.form ?? {}).forEach(([k, v]) => {
          initialSnapshot[`form.${k}`] = v;
        });
        // live answers come from the render, not from the DOM
        Object.entries(liveState?.values ?? {}).forEach(([k, v]) => {
          initialSnapshot[k] = v;
        });

        // For every key the rules reference, read the current DOM value.
        // Component defaults (e.g. `checked="true"` on a descope-checkbox)
        // live only in the HTML and don't make it into screenState.form, so
        // without this read the first evaluation would miss them.
        readFormValues(
          rootElement,
          [...conditions, ...clickConditions],
          initialSnapshot,
        );

        const touchedIds = collectTouchedComponentIds(conditions);

        // What to fall back to when a real-time rule stops matching for a
        // touched component — the actions set by server-only rules (rules
        // with no client-side conditions).
        const serverBaseline: Record<string, string> = {};
        // What's already painted on the DOM (touched components only), so
        // the first real-time evaluation can diff against the right state.
        const initialApplied: Record<string, string> = {};

        Object.entries(screenState?.componentsState ?? {}).forEach(
          ([id, action]) => {
            if (!touchedIds.has(id)) return;
            initialApplied[id] = action;
          },
        );

        Object.entries(
          (liveState
            ? liveState.serverOnlyComponentsState
            : screenState?.serverOnlyComponentsState) ?? {},
        ).forEach(([id, action]) => {
          if (touchedIds.has(id)) {
            serverBaseline[id] = action;
          }
        });

        const runtime: RealtimeRuntime = {
          conditions,
          touchedIds,
          snapshot: initialSnapshot,
          applied: initialApplied,
          serverBaseline,
          debounceTimer: null,
          paused: false,
          unsubscribePauseListener: null,
          inputHandler: () => {},
          root: rootElement,
          live: liveState
            ? {
                inputs: liveState.inputs ?? [],
                formKeys: new Set((liveState.inputs ?? []).map(toFormKey)),
                timer: null,
                lastSent: null,
                answeredFor: null,
                seq: 0,
                renderValues: { ...(liveState.values ?? {}) },
                inFlight: null,
              }
            : null,
          clicks: null,
        };

        // Re-run the rules now that we've read the real DOM values. The
        // server evaluated without seeing component defaults, so its
        // `componentsState` can disagree with what the user actually sees.
        // Apply the diff once before listening for input.
        const reconciled = effectiveActions(
          evaluateAll(conditions, initialSnapshot),
          serverBaseline,
          touchedIds,
        );
        if (!shallowEqualStringMap(initialApplied, reconciled)) {
          runtime.applied = apply(rootElement, initialApplied, reconciled);
        }

        runtime.inputHandler = (e: Event) =>
          this.#handleRealtimeInput(e as InputEvent);

        REALTIME_CONDITION_EVENTS.forEach((ev) => {
          rootElement.addEventListener(ev, runtime.inputHandler, true);
        });
        this.logger.debug(
          `${LOG_PREFIX} listening for "${REALTIME_CONDITION_EVENTS.join(
            '" and "',
          )}" events on form fields; ${
            Object.keys(initialApplied).length
          } component(s) start hidden / disabled / read-only by these rules`,
        );

        // Pause while a /next request is in flight. Without this, a debounced
        // evaluation could run between submit and the next screen render and
        // change components that are about to be replaced — causing flicker,
        // or hiding something the next screen needs visible.
        const host = this as unknown as PausableHost;
        const pauseState = host.nextRequestStatus;
        if (pauseState?.subscribe) {
          let pausedStepId: string | null | undefined;
          const handler = ({ isLoading }: { isLoading: boolean }) => {
            const wasPaused = runtime.paused;
            runtime.paused = isLoading;
            // Input typed during the submit was not sent. When the submit
            // stays on this step (an error), send it now; on a new step the
            // next screen asks for itself.
            if (isLoading && !wasPaused) {
              pausedStepId = host.flowState?.current?.stepId;
            }
            if (
              !isLoading &&
              wasPaused &&
              runtime.live &&
              this.#rtRuntime === runtime &&
              host.flowState?.current?.stepId === pausedStepId
            ) {
              // client-side rules missed the input typed during the submit
              this.#refreshSnapshotFromDom();
              this.#reEvaluateRealtime();
              this.#scheduleLiveConditions(true);
            }
            if (isLoading && runtime.clicks?.timer) {
              clearTimeout(runtime.clicks.timer);
              runtime.clicks.timer = null;
            }
            if (!isLoading && wasPaused && this.#rtRuntime === runtime) {
              this.#resumeClicks(pausedStepId);
            }
            if (isLoading && runtime.debounceTimer) {
              clearTimeout(runtime.debounceTimer);
              runtime.debounceTimer = null;
            }
            if (isLoading && runtime.live?.timer) {
              clearTimeout(runtime.live.timer);
              runtime.live.timer = null;
            }
          };
          // subscribe returns a token; unsubscribe needs that token, not the
          // handler. Without storing it, handlers leak across screens and
          // keep old runtimes (and their DOM roots) alive.
          const token = pauseState.subscribe(handler);
          runtime.unsubscribePauseListener = () => {
            if (token !== undefined && token !== null) {
              pauseState.unsubscribe?.(token);
            }
          };
        }

        this.#rtRuntime = runtime;

        if (clickConditions.length) {
          this.#initClicks(clickConditions, screenId);
        }

        if (runtime.live) {
          // The render did not see HTML defaults or autofill. If the live
          // inputs on screen differ from what it used, ask once now;
          // otherwise its answers already match these values.
          const values = readLiveInputs(rootElement, runtime.live.inputs);
          const differs = Object.entries(values).some(
            ([name, v]) =>
              !sameAsRender(
                v,
                screenState?.form?.[
                  name.startsWith('form.') ? name.slice('form.'.length) : name
                ],
              ),
          );
          if (differs) {
            this.#sendLiveConditions();
          } else {
            runtime.live.lastSent = JSON.stringify(values);
            runtime.live.answeredFor = runtime.live.lastSent;
          }
        }

        this.#scheduleClicks(CLICK_CONDITION_DELAY_MS);
      }

      #initClicks(
        conditions: RealtimeComponentsCondition[],
        screenId: string | undefined,
      ): void {
        const runtime = this.#rtRuntime;
        const host = this as unknown as PausableHost;
        const { stepId, executionId } = host.flowState?.current ?? {};
        const canStore = this.#clickMemory.load(
          `${DESCOPE_CLICK_CONDITIONS_SESSION_STORAGE_KEY_PREFIX}_${host.projectId}_${host.flowId}`,
          executionId ?? '',
        );
        // two steps can render the same screen
        const screenKey = `${stepId ?? ''}_${screenId ?? ''}`;
        const { used } = this.#clickMemory.get(screenKey);
        const clicks: ClickRuntime = {
          conditions,
          used: conditions.map((_, i) => used.includes(i)),
          screenKey,
          stepId,
          timer: null,
          due: 0,
          pressing: null,
          typed: false,
          edits: 0,
          canStore,
          userActionHandler: () => {
            const saved = this.#clickMemory.get(screenKey);
            if (saved.presses) {
              this.#clickMemory.set(screenKey, { ...saved, presses: 0 });
            }
          },
        };
        runtime.clicks = clicks;
        USER_ACTION_EVENTS.forEach((ev) => {
          runtime.root.addEventListener(ev, clicks.userActionHandler, true);
        });
      }

      // A request ended and this screen is still up
      #resumeClicks(pausedStepId: string | null | undefined): void {
        const runtime = this.#rtRuntime;
        const { clicks, root } = runtime;
        if (!clicks || !root) return;

        const host = this as unknown as PausableHost;
        const { stepId, executionId } = host.flowState?.current ?? {};
        this.#clickMemory.adopt(executionId ?? '');
        if (stepId !== pausedStepId) return;

        // input typed during the request was dropped
        if (readFormValues(root, clicks.conditions, runtime.snapshot)) {
          clicks.typed = true;
          this.#scheduleClicks(CLICK_CONDITION_TYPING_DELAY_MS);
          this.#clearUnmetClicks(false);
          this.#reEvaluateRealtime();
        } else {
          this.#scheduleClicks(CLICK_CONDITION_DELAY_MS);
        }
      }

      // A condition that is not met now may press again
      #clearUnmetClicks(includeLive: boolean): void {
        const { clicks, snapshot } = this.#rtRuntime;
        clicks?.conditions.forEach((condition, i) => {
          if (!includeLive && isLiveCondition(condition)) return;
          if (!evaluateCondition(condition, snapshot)) clicks.used[i] = false;
        });
      }

      // A new call never shortens a running wait
      #scheduleClicks(delay: number): void {
        const { clicks } = this.#rtRuntime;
        if (!clicks) return;
        const due = Date.now() + delay;
        if (clicks.timer) {
          if (clicks.due >= due) return;
          clearTimeout(clicks.timer);
        }
        clicks.due = due;
        clicks.timer = setTimeout(() => {
          clicks.timer = null;
          this.#evaluateClicks();
        }, delay);
      }

      // Press the button of the first met condition that may press
      #evaluateClicks(): void {
        const runtime = this.#rtRuntime;
        const { clicks, root } = runtime;
        if (!clicks || !root || runtime.paused) return;

        const host = this as unknown as PausableHost;
        // the next screen is on its way
        if (host.flowState?.current?.stepId !== clicks.stepId) return;
        // without a stored record a press at load could loop through a redirect
        if (!clicks.canStore && !clicks.typed) return;
        const { presses } = this.#clickMemory.get(clicks.screenKey);
        if (presses >= CLICK_CONDITION_MAX_PRESSES) return;
        // a field may have been changed by code, with no input event
        // and a hide or disable rule may now apply to the button
        readFormValues(root, clicks.conditions, runtime.snapshot);
        this.#refreshSnapshotFromDom();
        this.#reEvaluateRealtime(false);
        // a server rule may apply to it too, ask before pressing. A failed
        // request leaves `lastSent` empty, so this does not repeat
        const { live } = runtime;
        if (
          live?.lastSent &&
          live.lastSent !== JSON.stringify(readLiveInputs(root, live.inputs))
        ) {
          this.#scheduleLiveConditions(true);
          return;
        }

        clicks.conditions.some((condition, i) => {
          if (!hasAnswer(runtime, condition)) return false;
          if (!evaluateCondition(condition, runtime.snapshot)) {
            clicks.used[i] = false;
            return false;
          }
          if (clicks.used[i]) return false;

          const button = findClickTarget(root, condition);
          if (
            !button ||
            isDisabled(button) ||
            button.getAttribute('loading') === 'true' ||
            !this.#passesSilentCheck(button, clicks.typed)
          ) {
            return false;
          }

          clicks.pressing = condition;
          try {
            button.click();
          } finally {
            clicks.pressing = null;
          }
          return true;
        });
      }

      // Re-read the form values the rules reference. Used after a submit that
      // stayed on this step, when input events were ignored.
      #refreshSnapshotFromDom(): void {
        const { root, conditions, snapshot } = this.#rtRuntime;
        if (!root) return;
        collectReferencedFormKeys(conditions).forEach((formKey) => {
          if (formKey.startsWith(LIVE_KEY_PREFIX)) return;
          const el = findLiveInput(root, formKey);
          if (!el) return;
          const v = readInputValue(el);
          if (v !== undefined) snapshot[formKey] = v;
        });
      }

      /** True when the server re-evaluates some rules of this screen. */
      hasLiveConditions(): boolean {
        return !!this.#rtRuntime.live;
      }

      /**
       * Resolves true once the pending live request (typing pause or request in
       * flight) has settled (applied, or dropped because the user typed again),
       * or false after `timeoutMs` without an answer.
       * Resolves true at once when the screen has no live conditions. Call
       * before the submit starts: the submit pauses live requests.
       */
      async waitForPendingLiveConditions(
        timeoutMs: number = LIVE_CONDITION_SUBMIT_WAIT_MS,
      ): Promise<boolean> {
        const runtime = this.#rtRuntime;
        const { live } = runtime;
        if (!live) return true;
        // send now instead of waiting for the typing pause
        if (live.timer) this.#scheduleLiveConditions(true);
        // let rules that depend on typed input see it
        if (runtime.debounceTimer) {
          clearTimeout(runtime.debounceTimer);
          runtime.debounceTimer = null;
          this.#reEvaluateRealtime();
        }
        const pending = live.inFlight;
        if (!pending) return true;
        let timer: ReturnType<typeof setTimeout> | undefined;
        const answered = await Promise.race([
          pending.then(() => true),
          new Promise<boolean>((resolve) => {
            timer = setTimeout(() => resolve(false), timeoutMs);
          }),
        ]);
        clearTimeout(timer);
        return answered;
      }

      #scheduleLiveConditions(immediate: boolean): void {
        const { live } = this.#rtRuntime;
        if (!live) return;
        if (live.timer) {
          clearTimeout(live.timer);
          live.timer = null;
        }
        if (immediate) {
          this.#sendLiveConditions();
          return;
        }
        live.timer = setTimeout(() => {
          live.timer = null;
          this.#sendLiveConditions();
        }, LIVE_CONDITION_DEBOUNCE_MS);
      }

      // Tracks the request so a submit can wait for it.
      #sendLiveConditions(): Promise<void> {
        const { live } = this.#rtRuntime;
        const seqBefore = live?.seq;
        const request = this.#runLiveConditions();
        // a call that sent nothing (same values) must not hide the open request
        if (live && live.seq !== seqBefore) {
          live.inFlight = request;
          const clear = () => {
            if (live.inFlight === request) live.inFlight = null;
          };
          request.then(clear, clear);
        }
        return request;
      }

      // On a failed request the screen goes back to the render-time answers.
      async #runLiveConditions(): Promise<void> {
        const runtime = this.#rtRuntime;
        const { live, root } = runtime;
        const sender = this.#liveSender;
        if (!live || !root || runtime.paused || !sender) return;

        const values = readLiveInputs(root, live.inputs);
        const sent = JSON.stringify(values);
        if (sent === live.lastSent) return;
        live.lastSent = sent;
        live.seq += 1;
        const { seq } = live;

        let answer: Record<string, unknown> | undefined;
        try {
          answer = await sender(values);
        } catch (e) {
          answer = undefined;
        }

        // screen changed, or a newer request was sent
        if (this.#rtRuntime !== runtime || seq !== live.seq) return;

        if (!answer && !runtime.paused) {
          // After a failed /next the server refuses later live calls for this
          // step, so a retry would not help. Do not keep the answer for
          // values that are no longer on screen: go back to the render's.
          this.logger.debug(
            `${LOG_PREFIX} live conditions request failed — back to the render-time answers`,
          );
          Object.keys(runtime.snapshot).forEach((k) => {
            if (k.startsWith(LIVE_KEY_PREFIX)) delete runtime.snapshot[k];
          });
          Object.assign(runtime.snapshot, live.renderValues);
          live.lastSent = null;
          // they answer the values of the render, not the ones on screen
          live.answeredFor = null;
          this.#reEvaluateRealtime();
          return;
        }

        if (
          !answer ||
          runtime.paused ||
          JSON.stringify(readLiveInputs(root, live.inputs)) !== sent
        ) {
          // keep the last answers; the next input sends again
          live.lastSent = null;
          return;
        }

        Object.entries(answer).forEach(([k, v]) => {
          if (k.startsWith(LIVE_KEY_PREFIX) && typeof v === 'boolean') {
            runtime.snapshot[k] = v;
          }
        });
        live.answeredFor = sent;
        this.#clearUnmetClicks(true);
        this.#reEvaluateRealtime();
      }

      #handleRealtimeInput(e: InputEvent): void {
        const runtime = this.#rtRuntime;
        if (!runtime.root || runtime.paused) return;

        const target = e.target as Element | null;
        if (!target) return;
        if (target.hasAttribute?.(DESCOPE_ATTRIBUTE_EXCLUDE_FIELD)) return;

        const name = target.getAttribute?.('name');
        if (!name) return;

        // Update the snapshot only — evaluation is debounced. Use readInputValue
        // so checkboxes read the same way as at mount; otherwise `target.value`
        // would be the string "on" for native checkboxes and break is-true rules.
        const key = toFormKey(name);
        const value = readInputValue(target);
        runtime.snapshot[key] = value;
        // An empty passkey field is renamed `user-<name>` and its name is only
        // restored after this handler runs, so a rule on `form.<name>` needs
        // the value under that key too.
        if (runtime.live) {
          const liveKey = toFormKey(liveInputName(target, name));
          if (liveKey !== key && !runtime.live.formKeys.has(key)) {
            runtime.snapshot[liveKey] = value;
          }
        }

        if (runtime.clicks) {
          runtime.clicks.typed = true;
          runtime.clicks.edits += 1;
          this.#clearUnmetClicks(false);
          this.#scheduleClicks(
            isChoiceField(target, value)
              ? CLICK_CONDITION_DELAY_MS
              : CLICK_CONDITION_TYPING_DELAY_MS,
          );
        }

        if (
          runtime.live?.formKeys.has(key) ||
          runtime.live?.formKeys.has(toFormKey(liveInputName(target, name)))
        ) {
          this.#scheduleLiveConditions(
            e.type === 'change' && isChoiceField(target, value),
          );
        }

        if (runtime.debounceTimer) {
          clearTimeout(runtime.debounceTimer);
        }
        runtime.debounceTimer = setTimeout(() => {
          runtime.debounceTimer = null;
          this.#reEvaluateRealtime();
        }, REALTIME_CONDITION_DEBOUNCE_MS);
      }

      // `scheduleClicks` is false when the click evaluation itself repaints,
      // so it does not queue itself again
      #reEvaluateRealtime(scheduleClicks = true): void {
        const runtime = this.#rtRuntime;
        if (!runtime.root) return;

        let next: Record<string, string>;
        try {
          next = effectiveActions(
            evaluateAll(runtime.conditions, runtime.snapshot),
            runtime.serverBaseline,
            runtime.touchedIds,
          );
        } catch (e) {
          this.logger.error(
            `${LOG_PREFIX} failed to evaluate real-time rules — keeping the previous state`,
            (e as Error)?.message,
          );
          return;
        }

        // before the return below: a click condition changes no state
        if (scheduleClicks) this.#scheduleClicks(CLICK_CONDITION_DELAY_MS);

        const prevApplied = runtime.applied;
        if (shallowEqualStringMap(prevApplied, next)) return;

        this.logger.debug(
          `${LOG_PREFIX} form changed — updating components: was ${JSON.stringify(
            prevApplied,
          )}, now ${JSON.stringify(next)}`,
        );
        runtime.applied = apply(runtime.root, prevApplied, next);
      }

      // Clean up listeners and timers when the host leaves the DOM. Reaches
      // us only if BaseDescopeWc calls `super.disconnectedCallback?.()`;
      // otherwise teardown happens lazily on the next initRealtimeConditions.
      disconnectedCallback() {
        // disconnectedCallback isn't on HTMLElement in the lib types, but it
        // exists at runtime — forward into super in case the chain uses it.
        super.disconnectedCallback?.();
        this.#teardownRealtimeRuntime();
      }

      #teardownRealtimeRuntime(): void {
        const r = this.#rtRuntime;
        if (r.debounceTimer) {
          clearTimeout(r.debounceTimer);
        }
        if (r.unsubscribePauseListener) {
          r.unsubscribePauseListener();
        }
        if (r.live) {
          if (r.live.timer) clearTimeout(r.live.timer);
          // an answer still in flight belongs to the old screen
          r.live.seq += 1;
        }
        if (r.clicks) {
          if (r.clicks.timer) clearTimeout(r.clicks.timer);
          USER_ACTION_EVENTS.forEach((ev) => {
            r.root!.removeEventListener(ev, r.clicks!.userActionHandler, true);
          });
        }
        if (r.root) {
          // Deliberately NOT undoing what we applied. `r.root` is the host's
          // content root, which is built once in the constructor and never
          // replaced. Only its children are. By the time we get here the caller
          // has already swapped in the next screen, so looking our component
          // ids up in `r.root` finds the NEW screen's elements and would strip
          // the state the server just painted on them. Nothing needs undoing
          // anyway, because the elements we touched went with the old screen.
          REALTIME_CONDITION_EVENTS.forEach((ev) => {
            r.root!.removeEventListener(ev, r.inputHandler, true);
          });
        }
        this.#rtRuntime = emptyRuntime();
      }
    };
  },
);
