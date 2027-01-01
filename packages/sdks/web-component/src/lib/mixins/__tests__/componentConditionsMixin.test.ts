/* eslint-disable max-classes-per-file, no-param-reassign */
import '@testing-library/jest-dom';
import { compose, createSingletonMixin } from '@descope/sdk-helpers';
import { componentConditionsMixin } from '../componentConditionsMixin';
import {
  LIVE_CONDITION_DEBOUNCE_MS,
  REALTIME_CONDITION_DEBOUNCE_MS,
} from '../../helpers/realtime-conditions/config';
import type { RealtimeComponentsCondition, ScreenState } from '../../types';

interface HostWithMixin extends HTMLElement {
  applyComponentsState: (
    root: ParentNode,
    componentsState: Record<string, string> | undefined,
  ) => void;
  initRealtimeConditions: (
    rootElement: HTMLElement,
    screenState: ScreenState | undefined,
  ) => void;
  logger: { error: jest.Mock };
  setLiveConditionsSender: (
    sender: (
      inputs: Record<string, unknown>,
    ) => Promise<Record<string, unknown> | undefined>,
  ) => void;
  nextRequestStatus: {
    subscribe: (cb: (v: { isLoading: boolean }) => void) => string;
    unsubscribe?: (token: string) => void;
    emit: (v: { isLoading: boolean }) => void;
    subscriberCount: () => number;
  };
  rtTestStepId: string;
  hasLiveConditions: () => boolean;
  waitForPendingLiveConditions: (timeoutMs?: number) => Promise<boolean>;
}

// A no-frills mixin that gives the host a fake nextRequestStatus shaped like
// the real State<T> the mixin subscribes to. Handlers live on the instance,
// keyed by a monotonic token string so subscribe/unsubscribe match the real
// State<T> contract (subscribe returns token; unsubscribe takes token).
const nextRequestStatusStubMixin = createSingletonMixin(
  <T extends CustomElementConstructor>(superclass: T) =>
    class extends superclass {
      rtTestHandlers = new Map<string, (v: { isLoading: boolean }) => void>();

      rtTestNextToken = 0;

      rtTestStatus = {
        subscribe: (cb: (v: { isLoading: boolean }) => void) => {
          this.rtTestNextToken += 1;
          const token = String(this.rtTestNextToken);
          this.rtTestHandlers.set(token, cb);
          return token;
        },
        unsubscribe: (token: string) => {
          this.rtTestHandlers.delete(token);
        },
        emit: (v: { isLoading: boolean }) => {
          Array.from(this.rtTestHandlers.values()).forEach((h) => h(v));
        },
        // Test-only — number of currently-subscribed handlers. Lets a test
        // assert teardown actually unsubscribed instead of accumulating.
        subscriberCount: () => this.rtTestHandlers.size,
      };

      get nextRequestStatus() {
        return this.rtTestStatus;
      }

      rtTestStepId = 'S1';

      rtTestExecutionId = '';

      get flowState() {
        return {
          current: {
            stepId: this.rtTestStepId,
            executionId: this.rtTestExecutionId,
          },
        };
      }
    },
);

let TestHost: CustomElementConstructor;

beforeAll(() => {
  const Base = compose(
    nextRequestStatusStubMixin,
    componentConditionsMixin,
  )(HTMLElement);
  TestHost = class extends Base {} as unknown as CustomElementConstructor;
  customElements.define('test-realtime-host', TestHost);
});

function mountHost(): { host: HostWithMixin; root: HTMLElement } {
  const host = document.createElement('test-realtime-host') as HostWithMixin;
  document.body.appendChild(host);
  const root = document.createElement('div');
  host.appendChild(root);
  return { host, root };
}

function mkComponent(root: HTMLElement, id: string): HTMLElement {
  const el = document.createElement('div');
  el.id = id;
  root.appendChild(el);
  return el;
}

function mkInput(
  root: HTMLElement,
  name: string,
  initial = '',
): HTMLInputElement {
  const el = document.createElement('input');
  el.setAttribute('name', name);
  el.value = initial;
  root.appendChild(el);
  return el;
}

function dispatchInput(el: HTMLElement, value: string) {
  (el as HTMLInputElement).value = value;
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

function flushDebounce() {
  jest.advanceTimersByTime(REALTIME_CONDITION_DEBOUNCE_MS + 1);
}

describe('componentConditionsMixin', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
    document.body.innerHTML = '';
  });

  describe('applyComponentsState (baseline)', () => {
    it('applies hide / disable / read-only to matching ids on a DocumentFragment', () => {
      const { host } = mountHost();
      const fragment = document.createDocumentFragment();
      const a = mkComponent(fragment as unknown as HTMLElement, '_a');
      const b = mkComponent(fragment as unknown as HTMLElement, '_b');
      const c = mkComponent(fragment as unknown as HTMLElement, '_c');

      host.applyComponentsState(fragment, {
        _a: 'hide',
        _b: 'disable',
        _c: 'read-only',
      });

      expect(a).toHaveClass('hidden');
      expect(b).toHaveAttribute('disabled', 'true');
      expect(c).toHaveAttribute('readonly', 'true');
    });

    it('logs an error for unknown actions', () => {
      const { host, root } = mountHost();
      mkComponent(root, '_x');
      const errorSpy = jest.spyOn(host.logger, 'error');

      host.applyComponentsState(root, { _x: 'self-destruct' });

      expect(errorSpy).toHaveBeenCalledWith(
        expect.stringContaining('Unknown component action "self-destruct"'),
        expect.stringContaining('"hide", "disable", "read-only"'),
      );
      errorSpy.mockRestore();
    });

    it('no-ops when componentsState is undefined or empty', () => {
      const { host, root } = mountHost();
      const x = mkComponent(root, '_x');

      expect(() => host.applyComponentsState(root, undefined)).not.toThrow();
      expect(() => host.applyComponentsState(root, {})).not.toThrow();
      expect(x).not.toHaveClass('hidden');
      expect(x).not.toHaveAttribute('disabled');
    });

    it('silently no-ops when an id in componentsState is absent from the root', () => {
      const { host, root } = mountHost();
      mkComponent(root, '_present');
      const errorSpy = jest.spyOn(host.logger, 'error');

      expect(() =>
        host.applyComponentsState(root, { _missing: 'hide' }),
      ).not.toThrow();
      expect(errorSpy).not.toHaveBeenCalled();
      errorSpy.mockRestore();
    });
  });

  it('no-ops when no realtimeComponentsConditions present', () => {
    const { host, root } = mountHost();
    const chk = mkComponent(root, '_chk');
    chk.classList.add('hidden'); // simulate baseline-applied state

    const screenState: ScreenState = { form: { phone: '' } };
    host.initRealtimeConditions(root, screenState);

    // No listener should be attached → user input should leave state alone.
    const phone = mkInput(root, 'phone');
    dispatchInput(phone, '+1');
    flushDebounce();

    expect(chk).toHaveClass('hidden');
  });

  it('records baseline applied state from componentsState so initRealtimeConditions can later clear it', () => {
    const { host, root } = mountHost();
    const chk = mkComponent(root, '_chk');
    mkInput(root, 'phone');

    // Mount-path order: applyComponentsState paints baseline, then
    // initRealtimeConditions sets up the runtime layer and seeds `applied`.
    host.applyComponentsState(root, { _chk: 'hide' });
    expect(chk).toHaveClass('hidden');

    const condition: RealtimeComponentsCondition = {
      componentIds: ['_chk'],
      action: 'hide',
      rules: [
        {
          atomicConditions: [
            { operator: 'empty', target: { kind: 'form', form: 'form.phone' } },
          ],
        },
      ],
    };
    const screenState: ScreenState = {
      form: { phone: '' },
      componentsState: { _chk: 'hide' },
      realtimeComponentsConditions: [condition],
    };

    host.initRealtimeConditions(root, screenState);
    expect(chk).toHaveClass('hidden'); // unchanged — runtime trusts baseline.
  });

  it('reconciles baseline against DOM defaults on init (server-baseline was wrong)', () => {
    // The flow editor renders a default by setting `checked="true"` on the
    // component itself — the server never sees that and so its baseline
    // evaluation of `is-false(form.trustThisDevice)` fires incorrectly. On
    // init the mixin must read the DOM value and clear the bogus hide.
    const { host, root } = mountHost();
    const btn = mkComponent(root, '_btn');
    host.applyComponentsState(root, { _btn: 'hide' }); // baseline says hide
    expect(btn).toHaveClass('hidden');

    // Render a checkbox that's checked by default. Plain <input type="checkbox">
    // mirrors `.checked` the same way descope-checkbox does.
    const cb = document.createElement('input');
    cb.setAttribute('type', 'checkbox');
    cb.setAttribute('name', 'form.trustThisDevice');
    cb.checked = true;
    root.appendChild(cb);

    host.initRealtimeConditions(root, {
      // screenState.form lacks trustThisDevice (server didn't seed it)
      form: {},
      componentsState: { _btn: 'hide' },
      realtimeComponentsConditions: [
        {
          componentIds: ['_btn'],
          action: 'hide',
          rules: [
            {
              atomicConditions: [
                {
                  operator: 'is-false',
                  target: { kind: 'form', form: 'form.trustThisDevice' },
                },
              ],
            },
          ],
        },
      ],
    });

    // Reconcile: DOM says checked=true, is-false fires false, hide cleared.
    expect(btn).not.toHaveClass('hidden');
  });

  it('reads the .checked property on <descope-checkbox> for boolean defaults', () => {
    // descope-checkbox parses its `checked="true"` HTML attribute into the
    // `.checked` property via its connectedCallback. DescopeWc schedules
    // initRealtimeConditions inside the same post-replaceChildren setTimeout
    // as updateScreenFromScreenState, so by the time the mixin reads form
    // values the property is already hydrated — both for baked-in attribute
    // defaults (this case) and for cross-screen carried values that
    // updateScreenFromScreenState assigns directly to `.value` / `.checked`.
    // Reading the property here is authoritative.
    const { host, root } = mountHost();
    const btn = mkComponent(root, '_btn');
    host.applyComponentsState(root, { _btn: 'hide' });

    // Fake the descope-checkbox shape after connectedCallback has run: the
    // `checked="true"` attribute is parsed and `.checked` reflects it. Tests
    // depend on this hydration being visible to the realtime read, so the
    // explicit `.checked = true` mirrors the real post-init state.
    const cb = document.createElement('descope-checkbox');
    cb.setAttribute('name', 'form.trustThisDevice');
    cb.setAttribute('checked', 'true');
    (cb as unknown as { checked: boolean }).checked = true;
    root.appendChild(cb);

    host.initRealtimeConditions(root, {
      form: {},
      componentsState: { _btn: 'hide' },
      realtimeComponentsConditions: [
        {
          componentIds: ['_btn'],
          action: 'hide',
          rules: [
            {
              atomicConditions: [
                {
                  operator: 'is-false',
                  target: { kind: 'form', form: 'form.trustThisDevice' },
                },
              ],
            },
          ],
        },
      ],
    });

    // .checked=true → is-false fires false → baseline hide cleared.
    expect(btn).not.toHaveClass('hidden');
  });

  it('reads the .value property on <descope-text-field> for cross-screen carried values', () => {
    // Regression: a `form.text` value carried over from a prior screen lives
    // only on the input's `.value` property — it isn't baked into the static
    // screen template as a `value` HTML attribute. DescopeWc populates it via
    // updateScreenFromScreenState after replaceChildren; initRealtimeConditions
    // is scheduled to run right after, in the same setTimeout, so reading
    // `.value` here sees the carried value. Without that ordering, a
    // `form.text empty → hide` condition fires incorrectly on first paint
    // and stays applied until the user types.
    const { host, root } = mountHost();
    const endBtn = mkComponent(root, '_end');

    // Fake the descope-text-field shape after updateScreenFromScreenState has
    // run: tag name, name attribute, no HTML `value` attribute (BE doesn't
    // bake dynamic values into the static template), `.value` property
    // populated with the carried value.
    const tf = document.createElement('descope-text-field');
    tf.setAttribute('name', 'form.text');
    (tf as unknown as { value: string }).value = 'carried-from-prev-screen';
    root.appendChild(tf);

    host.initRealtimeConditions(root, {
      // screenState.form lacks form.text — simulate the worst case where
      // the realtime layer is the only thing that could surface the carried
      // value (it must do so via the DOM property read).
      form: {},
      realtimeComponentsConditions: [
        {
          componentIds: ['_end'],
          action: 'hide',
          rules: [
            {
              atomicConditions: [
                {
                  operator: 'empty',
                  target: { kind: 'form', form: 'form.text' },
                },
              ],
            },
          ],
        },
      ],
    });

    // .value="carried-from-prev-screen" → empty fires false → hide not applied.
    expect(endBtn).not.toHaveClass('hidden');
  });

  it('reconcile keeps baseline when DOM agrees with the server', () => {
    const { host, root } = mountHost();
    const btn = mkComponent(root, '_btn');
    host.applyComponentsState(root, { _btn: 'hide' });
    expect(btn).toHaveClass('hidden');

    // Checkbox unchecked → is-false fires true → baseline hide is correct.
    const cb = document.createElement('input');
    cb.setAttribute('type', 'checkbox');
    cb.setAttribute('name', 'form.trustThisDevice');
    cb.checked = false;
    root.appendChild(cb);

    host.initRealtimeConditions(root, {
      form: {},
      componentsState: { _btn: 'hide' },
      realtimeComponentsConditions: [
        {
          componentIds: ['_btn'],
          action: 'hide',
          rules: [
            {
              atomicConditions: [
                {
                  operator: 'is-false',
                  target: { kind: 'form', form: 'form.trustThisDevice' },
                },
              ],
            },
          ],
        },
      ],
    });

    expect(btn).toHaveClass('hidden');
  });

  it('unhides on input when condition stops firing', () => {
    const { host, root } = mountHost();
    const chk = mkComponent(root, '_chk');
    chk.classList.add('hidden'); // mirror baseline
    const phone = mkInput(root, 'phone', '');

    const condition: RealtimeComponentsCondition = {
      componentIds: ['_chk'],
      action: 'hide',
      rules: [
        {
          atomicConditions: [
            { operator: 'empty', target: { kind: 'form', form: 'form.phone' } },
          ],
        },
      ],
    };
    host.initRealtimeConditions(root, {
      form: { phone: '' },
      componentsState: { _chk: 'hide' },
      realtimeComponentsConditions: [condition],
    });

    dispatchInput(phone, '+1');
    flushDebounce();

    expect(chk).not.toHaveClass('hidden');
  });

  it('re-hides when the value goes back to matching the rule', () => {
    const { host, root } = mountHost();
    const chk = mkComponent(root, '_chk');
    chk.classList.add('hidden'); // baseline
    const phone = mkInput(root, 'phone', '');

    host.initRealtimeConditions(root, {
      form: { phone: '' },
      componentsState: { _chk: 'hide' },
      realtimeComponentsConditions: [
        {
          componentIds: ['_chk'],
          action: 'hide',
          rules: [
            {
              atomicConditions: [
                {
                  operator: 'empty',
                  target: { kind: 'form', form: 'form.phone' },
                },
              ],
            },
          ],
        },
      ],
    });
    expect(chk).toHaveClass('hidden');

    dispatchInput(phone, '+1');
    flushDebounce();
    expect(chk).not.toHaveClass('hidden');

    dispatchInput(phone, '');
    flushDebounce();
    expect(chk).toHaveClass('hidden');
  });

  it('boolean field with is-true uses string-converted value', () => {
    const { host, root } = mountHost();
    const banner = mkComponent(root, '_banner');
    banner.classList.add('hidden'); // baseline: agree=false fires "is-false"=true → hide
    const agree = mkInput(root, 'agree', 'false');

    host.initRealtimeConditions(root, {
      form: { agree: 'false' },
      componentsState: { _banner: 'hide' },
      realtimeComponentsConditions: [
        {
          componentIds: ['_banner'],
          action: 'hide',
          rules: [
            {
              atomicConditions: [
                {
                  operator: 'is-false',
                  target: { kind: 'form', form: 'form.agree' },
                },
              ],
            },
          ],
        },
      ],
    });
    expect(banner).toHaveClass('hidden');

    dispatchInput(agree, 'true');
    flushDebounce();
    expect(banner).not.toHaveClass('hidden');
  });

  it('pauses input handling while a submit is in flight', () => {
    const { host, root } = mountHost();
    const chk = mkComponent(root, '_chk');
    chk.classList.add('hidden');
    const phone = mkInput(root, 'phone', '');

    host.initRealtimeConditions(root, {
      form: { phone: '' },
      componentsState: { _chk: 'hide' },
      realtimeComponentsConditions: [
        {
          componentIds: ['_chk'],
          action: 'hide',
          rules: [
            {
              atomicConditions: [
                {
                  operator: 'empty',
                  target: { kind: 'form', form: 'form.phone' },
                },
              ],
            },
          ],
        },
      ],
    });

    // Submit starts.
    host.nextRequestStatus.emit({ isLoading: true });

    dispatchInput(phone, '+1');
    flushDebounce();

    // Component must remain hidden — mixin was paused.
    expect(chk).toHaveClass('hidden');

    // Submit completes; mixin resumes.
    host.nextRequestStatus.emit({ isLoading: false });
    dispatchInput(phone, '+12');
    flushDebounce();

    expect(chk).not.toHaveClass('hidden');
  });

  it('resets state on re-init (new screen)', () => {
    const { host, root } = mountHost();
    const chk = mkComponent(root, '_chk');
    chk.classList.add('hidden'); // baseline
    mkInput(root, 'phone', '');

    host.initRealtimeConditions(root, {
      form: { phone: '' },
      componentsState: { _chk: 'hide' },
      realtimeComponentsConditions: [
        {
          componentIds: ['_chk'],
          action: 'hide',
          rules: [
            {
              atomicConditions: [
                {
                  operator: 'empty',
                  target: { kind: 'form', form: 'form.phone' },
                },
              ],
            },
          ],
        },
      ],
    });

    // Next screen, rendered the way DescopeWc does it: the content root keeps
    // its identity but its children are replaced wholesale. Different
    // condition group, different component.
    root.replaceChildren();
    const chk2 = mkComponent(root, '_other');
    const phone2 = mkInput(root, 'phone', '');
    // Pre-hide _other to simulate baseline.
    chk2.classList.add('hidden');

    host.initRealtimeConditions(root, {
      form: { phone: 'unused' },
      componentsState: { _other: 'hide' },
      realtimeComponentsConditions: [
        {
          componentIds: ['_other'],
          action: 'hide',
          rules: [
            {
              atomicConditions: [
                {
                  operator: 'empty',
                  target: { kind: 'form', form: 'form.other' },
                },
              ],
            },
          ],
        },
      ],
    });

    // Typing into the new screen's phone triggers nothing, because the new
    // condition doesn't reference form.phone.
    dispatchInput(phone2, '+1');
    flushDebounce();
    expect(chk2).toHaveClass('hidden');
  });

  it('re-init with no conditions leaves the new screen as the server painted it', () => {
    const { host, root } = mountHost();
    const chk = mkComponent(root, '_chk');
    chk.classList.add('hidden'); // baseline
    mkInput(root, 'phone', '');

    host.initRealtimeConditions(root, {
      form: { phone: '' },
      componentsState: { _chk: 'hide' },
      realtimeComponentsConditions: [
        {
          componentIds: ['_chk'],
          action: 'hide',
          rules: [
            {
              atomicConditions: [
                {
                  operator: 'empty',
                  target: { kind: 'form', form: 'form.phone' },
                },
              ],
            },
          ],
        },
      ],
    });
    expect(chk).toHaveClass('hidden');

    // Next screen reuses the same component id, but ships no realtime rules
    // and the server does not hide it. The old runtime must not leak its hide
    // onto the new element — nor strip anything the server did paint.
    root.replaceChildren();
    const chk2 = mkComponent(root, '_chk');
    host.applyComponentsState(root, {});

    host.initRealtimeConditions(root, { form: {} });
    expect(chk2).not.toHaveClass('hidden');
  });

  // Some descope custom inputs (notably descope-checkbox) emit `change` on
  // commit rather than `input` on every keystroke. The mixin listens to both
  // so those components still drive real-time re-evaluation.
  it('re-evaluates on change events (in addition to input events)', () => {
    const { host, root } = mountHost();
    const chk = mkComponent(root, '_chk');
    chk.classList.add('hidden'); // baseline
    const phone = mkInput(root, 'phone', '');

    host.initRealtimeConditions(root, {
      form: { phone: '' },
      componentsState: { _chk: 'hide' },
      realtimeComponentsConditions: [
        {
          componentIds: ['_chk'],
          action: 'hide',
          rules: [
            {
              atomicConditions: [
                {
                  operator: 'empty',
                  target: { kind: 'form', form: 'form.phone' },
                },
              ],
            },
          ],
        },
      ],
    });
    expect(chk).toHaveClass('hidden');

    // Dispatch ONLY a `change` event (no preceding `input`). The mixin must
    // still see the new value and re-evaluate.
    phone.value = '+1';
    phone.dispatchEvent(new Event('change', { bubbles: true }));
    flushDebounce();

    expect(chk).not.toHaveClass('hidden');
  });

  // The baseline `componentsState` from the server represents state the server
  // already applied to the DOM. The mixin must seed its internal `applied` map
  // from it, otherwise typing-then-clearing-then-typing won't clear the
  // server-applied class on the round-trip.
  it('seeds initial applied state from componentsState so server-applied actions get cleared on input', () => {
    const { host, root } = mountHost();
    const chk = mkComponent(root, '_chk');
    // The server already hid this component as baseline.
    chk.classList.add('hidden');
    const phone = mkInput(root, 'phone', '');

    host.initRealtimeConditions(root, {
      form: { phone: '' },
      componentsState: { _chk: 'hide' },
      realtimeComponentsConditions: [
        {
          componentIds: ['_chk'],
          action: 'hide',
          rules: [
            {
              atomicConditions: [
                {
                  operator: 'empty',
                  target: { kind: 'form', form: 'form.phone' },
                },
              ],
            },
          ],
        },
      ],
    });

    // Typing should now unhide — proving the mixin treated the baseline as
    // owned and went through the clear path rather than a no-op.
    dispatchInput(phone, '+1');
    flushDebounce();

    expect(chk).not.toHaveClass('hidden');
  });

  // componentsState may include ids the conditions don't target (e.g. a server
  // CC locked them). The mixin must NOT seed those into its applied map,
  // otherwise it could accidentally clear something it doesn't own.
  it('does not seed applied state for components the conditions do not target', () => {
    const { host, root } = mountHost();
    const ownedByMixin = mkComponent(root, '_chk');
    const lockedByServer = mkComponent(root, '_locked');
    ownedByMixin.classList.add('hidden');
    lockedByServer.classList.add('hidden');
    const phone = mkInput(root, 'phone', '');

    host.initRealtimeConditions(root, {
      form: { phone: '' },
      componentsState: { _chk: 'hide', _locked: 'hide' },
      realtimeComponentsConditions: [
        {
          componentIds: ['_chk'],
          action: 'hide',
          rules: [
            {
              atomicConditions: [
                {
                  operator: 'empty',
                  target: { kind: 'form', form: 'form.phone' },
                },
              ],
            },
          ],
        },
      ],
    });

    dispatchInput(phone, '+1');
    flushDebounce();

    // Mixin owns _chk → cleared.
    expect(ownedByMixin).not.toHaveClass('hidden');
    // Server owns _locked → mixin must not touch it.
    expect(lockedByServer).toHaveClass('hidden');
  });

  // When the server applies one action via componentsState and a sibling
  // realtime CC fires with a DIFFERENT action on the same component, only
  // the realtime CC's action wins on the DOM. No stacking — one action per
  // component, last-wins, matching the BE evaluator.
  it('realtime CC replaces a different-action server baseline (no stacking)', () => {
    const { host, root } = mountHost();
    const btn = mkComponent(root, '_btn');
    // Server applied `disable` baseline (e.g. from a server-only CC).
    host.applyComponentsState(root, { _btn: 'disable' });
    expect(btn).toHaveAttribute('disabled', 'true');

    // Boolean input that drives the realtime rule, default checked.
    const cb = document.createElement('input');
    cb.setAttribute('type', 'checkbox');
    cb.setAttribute('name', 'form.toggle');
    cb.checked = true;
    root.appendChild(cb);

    host.initRealtimeConditions(root, {
      form: {},
      // componentsState carries `disable` from another CC; the realtime CC
      // below applies `hide` (different action) when its rule fires.
      componentsState: { _btn: 'disable' },
      realtimeComponentsConditions: [
        {
          componentIds: ['_btn'],
          action: 'hide',
          rules: [
            {
              atomicConditions: [
                {
                  operator: 'is-true',
                  target: { kind: 'form', form: 'form.toggle' },
                },
              ],
            },
          ],
        },
      ],
    });

    // Realtime fires (is-true(true)) → hide replaces disable. Server's
    // baseline action is cleared from the DOM; only the realtime action
    // remains.
    expect(btn).toHaveClass('hidden');
    expect(btn).not.toHaveAttribute('disabled');
  });

  // Sequel: when the realtime rule stops firing, the realtime layer yields
  // control back to the server baseline — so the server's original action is
  // RESTORED on the DOM. Still one action per component, but which action it
  // is depends on whether the realtime layer is currently firing.
  it('restores the server baseline when the realtime rule stops firing', () => {
    const { host, root } = mountHost();
    const btn = mkComponent(root, '_btn');
    host.applyComponentsState(root, { _btn: 'hide' });

    const cb = document.createElement('input');
    cb.setAttribute('type', 'checkbox');
    cb.setAttribute('name', 'form.toggle');
    cb.checked = true;
    root.appendChild(cb);

    host.initRealtimeConditions(root, {
      form: {},
      componentsState: { _btn: 'hide' },
      serverOnlyComponentsState: { _btn: 'disable' },
      realtimeComponentsConditions: [
        {
          componentIds: ['_btn'],
          action: 'hide',
          rules: [
            {
              atomicConditions: [
                {
                  operator: 'is-true',
                  target: { kind: 'form', form: 'form.toggle' },
                },
              ],
            },
          ],
        },
      ],
    });

    // While realtime fires, its `hide` replaces the server's `disable`.
    expect(btn).toHaveClass('hidden');
    expect(btn).not.toHaveAttribute('disabled');

    // Flip the controlling input — rule stops firing.
    cb.checked = false;
    cb.dispatchEvent(new Event('input', { bubbles: true }));
    flushDebounce();

    // Realtime layer yields — server's baseline `disable` comes back.
    expect(btn).not.toHaveClass('hidden');
    expect(btn).toHaveAttribute('disabled', 'true');
  });

  // The SDK uses `serverOnlyComponentsState` directly — it lists exactly
  // which actions came from server-only rules, so the SDK knows what to
  // restore when a real-time rule stops matching.
  it('uses screenState.serverOnlyComponentsState directly', () => {
    const { host, root } = mountHost();
    const btn = mkComponent(root, '_btn');
    host.applyComponentsState(root, { _btn: 'hide' });

    const cb = document.createElement('input');
    cb.setAttribute('type', 'checkbox');
    cb.setAttribute('name', 'form.toggle');
    cb.checked = true;
    root.appendChild(cb);

    // Wire-level shape: componentsState carries the final last-wins action
    // (`hide` from a real-time rule); serverOnlyComponentsState carries the
    // earlier server-only rule's action (`disable`). The SDK uses the
    // shipped field directly to know what to restore when the real-time
    // rule stops matching.
    host.initRealtimeConditions(root, {
      form: {},
      componentsState: { _btn: 'hide' },
      serverOnlyComponentsState: { _btn: 'disable' },
      realtimeComponentsConditions: [
        {
          componentIds: ['_btn'],
          action: 'hide',
          rules: [
            {
              atomicConditions: [
                {
                  operator: 'is-true',
                  target: { kind: 'form', form: 'form.toggle' },
                },
              ],
            },
          ],
        },
      ],
    });

    // Realtime fires (toggle is true) → `hide` is already what the DOM
    // shows from applyComponentsState, no change needed.
    expect(btn).toHaveClass('hidden');
    expect(btn).not.toHaveAttribute('disabled');

    // Toggle off → realtime stops. Server baseline (shipped explicitly)
    // says `disable` — that's what should appear on the DOM.
    cb.checked = false;
    cb.dispatchEvent(new Event('input', { bubbles: true }));
    flushDebounce();

    expect(btn).not.toHaveClass('hidden');
    expect(btn).toHaveAttribute('disabled', 'true');
  });

  // The wire-shipped serverOnlyComponentsState can contain entries for
  // components the realtime layer doesn't touch (e.g. a server-only CC that
  // hides a footer link unrelated to any realtime rule). The runtime must
  // only carry entries for `touchedIds` — otherwise the realtime layer
  // could accidentally clear or interact with components it doesn't own.
  it('filters shipped serverOnlyComponentsState to touched components only', () => {
    const { host, root } = mountHost();
    const btn = mkComponent(root, '_btn');
    const unrelated = mkComponent(root, '_unrelated');
    host.applyComponentsState(root, { _btn: 'disable', _unrelated: 'hide' });
    expect(unrelated).toHaveClass('hidden');

    const cb = document.createElement('input');
    cb.setAttribute('type', 'checkbox');
    cb.setAttribute('name', 'form.toggle');
    cb.checked = true;
    root.appendChild(cb);

    // serverOnlyComponentsState lists both `_btn` (touched by the realtime
    // CC below) AND `_unrelated` (NOT touched — managed purely by a
    // server-only CC). The realtime layer should ignore the `_unrelated`
    // entry: the component stays painted from applyComponentsState and the
    // runtime never sees it in any of its bookkeeping.
    host.initRealtimeConditions(root, {
      form: {},
      componentsState: { _btn: 'disable', _unrelated: 'hide' },
      serverOnlyComponentsState: { _btn: 'disable', _unrelated: 'hide' },
      realtimeComponentsConditions: [
        {
          componentIds: ['_btn'],
          action: 'hide',
          rules: [
            {
              atomicConditions: [
                {
                  operator: 'is-true',
                  target: { kind: 'form', form: 'form.toggle' },
                },
              ],
            },
          ],
        },
      ],
    });

    // Realtime fires → `_btn` becomes hidden. `_unrelated` stays exactly as
    // applyComponentsState left it — no realtime interaction.
    expect(btn).toHaveClass('hidden');
    expect(unrelated).toHaveClass('hidden');

    // Flip the toggle. The realtime CC stops firing → `_btn` falls back to
    // its server-only `disable`. `_unrelated` is still untouched throughout.
    cb.checked = false;
    cb.dispatchEvent(new Event('input', { bubbles: true }));
    flushDebounce();

    expect(btn).not.toHaveClass('hidden');
    expect(btn).toHaveAttribute('disabled', 'true');
    // The realtime layer must never have removed the class painted by
    // applyComponentsState on a component it doesn't touch.
    expect(unrelated).toHaveClass('hidden');
  });

  it('ignores inputs that have the exclude-field attribute', () => {
    const { host, root } = mountHost();
    const chk = mkComponent(root, '_chk');
    chk.classList.add('hidden');
    const phone = mkInput(root, 'phone', '');
    phone.setAttribute('data-exclude-field', 'true');

    host.initRealtimeConditions(root, {
      form: { phone: '' },
      realtimeComponentsConditions: [
        {
          componentIds: ['_chk'],
          action: 'hide',
          rules: [
            {
              atomicConditions: [
                {
                  operator: 'empty',
                  target: { kind: 'form', form: 'form.phone' },
                },
              ],
            },
          ],
        },
      ],
    });

    dispatchInput(phone, '+1');
    flushDebounce();

    expect(chk).toHaveClass('hidden');
  });

  // While a debounce timer is pending, a pause notification (submit in flight)
  // must cancel it — otherwise the deferred eval would fire mid-submit and
  // race with the next-screen render.
  it('cancels a pending debounce when nextRequestStatus emits isLoading=true', () => {
    const { host, root } = mountHost();
    const chk = mkComponent(root, '_chk');
    chk.classList.add('hidden');
    const phone = mkInput(root, 'phone', '');

    host.initRealtimeConditions(root, {
      form: { phone: '' },
      componentsState: { _chk: 'hide' },
      realtimeComponentsConditions: [
        {
          componentIds: ['_chk'],
          action: 'hide',
          rules: [
            {
              atomicConditions: [
                {
                  operator: 'empty',
                  target: { kind: 'form', form: 'form.phone' },
                },
              ],
            },
          ],
        },
      ],
    });

    // Start a debounce by typing — DO NOT flush yet.
    dispatchInput(phone, '+1');

    // Submit kicks in BEFORE the debounce window closes.
    host.nextRequestStatus.emit({ isLoading: true });

    // Now flush — the pending timer must have been cancelled, so no eval.
    flushDebounce();

    // chk remains hidden (no apply ran).
    expect(chk).toHaveClass('hidden');
  });

  // Teardown happens via re-init mid-screen. If a debounce timer was pending
  // when the new screen mounts, the old timer must be cleared so it doesn't
  // fire against the new (now-stale) runtime.
  it('clears a pending debounce timer on teardown', () => {
    const { host, root } = mountHost();
    const chk = mkComponent(root, '_chk');
    chk.classList.add('hidden');
    const phone = mkInput(root, 'phone', '');

    host.initRealtimeConditions(root, {
      form: { phone: '' },
      componentsState: { _chk: 'hide' },
      realtimeComponentsConditions: [
        {
          componentIds: ['_chk'],
          action: 'hide',
          rules: [
            {
              atomicConditions: [
                {
                  operator: 'empty',
                  target: { kind: 'form', form: 'form.phone' },
                },
              ],
            },
          ],
        },
      ],
    });

    // Pending debounce.
    dispatchInput(phone, '+1');

    // Re-init with no conditions — should clean up the old timer too.
    host.initRealtimeConditions(root, { form: {} });

    // Teardown must have dropped the pending timer outright, so nothing is
    // left that could fire against the new (empty) runtime and clear the hide.
    expect(jest.getTimerCount()).toBe(0);
  });

  // Re-init must unsubscribe the previous nextRequestStatus handler — the
  // `subscribe`/`unsubscribe` API is token-based, so storing the handler and
  // passing it to `unsubscribe` would no-op and pile up subscribers across
  // screen transitions (keeping old runtimes/DOM roots alive).
  it('unsubscribes the pause handler across re-inits (no token leak)', () => {
    const { host, root } = mountHost();
    mkComponent(root, '_chk');
    mkInput(root, 'phone', '');

    const condition: RealtimeComponentsCondition = {
      componentIds: ['_chk'],
      action: 'hide',
      rules: [
        {
          atomicConditions: [
            { operator: 'empty', target: { kind: 'form', form: 'form.phone' } },
          ],
        },
      ],
    };

    // Three init cycles — each subscribes once; each teardown must unsubscribe.
    for (let i = 0; i < 3; i += 1) {
      host.initRealtimeConditions(root, {
        form: { phone: '' },
        realtimeComponentsConditions: [condition],
      });
    }
    expect(host.nextRequestStatus.subscriberCount()).toBe(1);

    // Teardown via re-init with no conditions — should also drop to zero.
    host.initRealtimeConditions(root, { form: {} });
    expect(host.nextRequestStatus.subscriberCount()).toBe(0);
  });

  // Rapid keystrokes inside the debounce window should coalesce into one
  // eval. The handler must clear the previous timer before setting a new one;
  // without that, every keystroke would either accumulate timers or fire
  // separate evals.
  it('coalesces a burst of input events into a single re-eval', () => {
    const { host, root } = mountHost();
    const chk = mkComponent(root, '_chk');
    chk.classList.add('hidden');
    const phone = mkInput(root, 'phone', '');

    host.initRealtimeConditions(root, {
      form: { phone: '' },
      componentsState: { _chk: 'hide' },
      realtimeComponentsConditions: [
        {
          componentIds: ['_chk'],
          action: 'hide',
          rules: [
            {
              atomicConditions: [
                {
                  operator: 'empty',
                  target: { kind: 'form', form: 'form.phone' },
                },
              ],
            },
          ],
        },
      ],
    });

    // 5 events fired synchronously — every call after the first must hit the
    // clearTimeout(runtime.debounceTimer) branch.
    ['a', 'ab', 'abc', 'abcd', 'abcde'].forEach((v) => {
      dispatchInput(phone, v);
    });
    // Exactly one pending timer — proves the handler cleared the previous
    // timer on each new event rather than accumulating them.
    expect(jest.getTimerCount()).toBe(1);

    flushDebounce();
    // Final value is non-empty → rule doesn't fire → hide cleared.
    expect(chk).not.toHaveClass('hidden');
  });

  // Regression for descope/etc#18750 and #18730. Models what
  // DescopeWc.onStepChange really does when a server error brings the user back
  // to the SAME screen:
  //   1. server paints componentsState on the new fragment
  //   2. replaceChildren swaps in fresh elements carrying the SAME ids
  //   3. initRealtimeConditions runs (teardown first, then re-init)
  // Both customer shapes are covered, because a boolean reads through
  // `.checked` and a text value reads through `.value`.

  it('keeps a server-painted hide across a same-screen re-render, checkbox (#18750)', () => {
    const { host, root } = mountHost();
    const condition: RealtimeComponentsCondition = {
      componentIds: ['_phone'],
      action: 'hide',
      rules: [
        {
          atomicConditions: [
            {
              operator: 'is-false',
              target: { kind: 'form', form: 'form.alerts' },
            },
          ],
        },
      ],
    };

    const mkCheckbox = (r: HTMLElement) => {
      const cb = document.createElement('descope-checkbox');
      cb.setAttribute('name', 'form.alerts');
      (cb as unknown as { checked: boolean }).checked = false;
      r.appendChild(cb);
      return cb;
    };

    // --- first render: server painted nothing, client hides the phone.
    const phone1 = mkComponent(root, '_phone');
    mkCheckbox(root);
    host.initRealtimeConditions(root, {
      form: {},
      componentsState: {},
      realtimeComponentsConditions: [condition],
    });
    expect(phone1).toHaveClass('hidden');

    // Error comes back on the same screen. Fresh elements, same ids, and this
    // time the server DOES paint the hide, because it has the form value now.
    root.replaceChildren();
    const phone2 = mkComponent(root, '_phone');
    mkCheckbox(root);
    host.applyComponentsState(root, { _phone: 'hide' });
    expect(phone2).toHaveClass('hidden'); // correct at first paint

    // The server's verdict already matches what the client would compute, so
    // the re-init has no diff to apply. The hide must survive anyway.
    host.initRealtimeConditions(root, {
      form: {},
      componentsState: { _phone: 'hide' },
      realtimeComponentsConditions: [condition],
    });

    expect(phone2).toHaveClass('hidden');
  });

  it('keeps a server-painted hide across a same-screen re-render, text value (#18730)', () => {
    const { host, root } = mountHost();
    const condition: RealtimeComponentsCondition = {
      componentIds: ['_zip'],
      action: 'hide',
      rules: [
        {
          atomicConditions: [
            {
              operator: 'equal',
              target: { kind: 'form', form: 'form.customerClass' },
              predicate: { kind: 'value', value: 'Residential' },
            },
          ],
        },
      ],
    };

    const zip1 = mkComponent(root, '_zip');
    mkInput(root, 'customerClass', 'Residential');
    host.initRealtimeConditions(root, {
      form: { customerClass: 'Residential' },
      componentsState: {},
      realtimeComponentsConditions: [condition],
    });
    expect(zip1).toHaveClass('hidden');

    root.replaceChildren();
    const zip2 = mkComponent(root, '_zip');
    mkInput(root, 'customerClass', 'Residential');
    host.applyComponentsState(root, { _zip: 'hide' });
    expect(zip2).toHaveClass('hidden');

    host.initRealtimeConditions(root, {
      form: { customerClass: 'Residential' },
      componentsState: { _zip: 'hide' },
      realtimeComponentsConditions: [condition],
    });

    expect(zip2).toHaveClass('hidden');
  });
});

describe('componentConditionsMixin live conditions', () => {
  // One live condition: hide `_continue` while the server says it fires.
  const liveCondition: RealtimeComponentsCondition = {
    id: 'c0',
    componentIds: ['_continue'],
    action: 'hide',
    rules: [
      {
        atomicConditions: [
          {
            operator: 'is-true',
            target: { kind: 'form', form: 'liveConditions.0' },
          },
        ],
      },
    ],
  };

  const liveState = (
    values: Record<string, boolean>,
    inputs: string[] = ['email'],
  ): ScreenState['liveConditions'] => ({
    realtimeComponentsConditions: [liveCondition],
    serverOnlyComponentsState: {},
    values,
    inputs,
  });

  const flushMicrotasks = async () => {
    for (let i = 0; i < 5; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await Promise.resolve();
    }
  };

  const typeAndWait = async (el: HTMLElement, value: string) => {
    dispatchInput(el, value);
    jest.advanceTimersByTime(LIVE_CONDITION_DEBOUNCE_MS + 1);
    await flushMicrotasks();
  };

  const mkCheckbox = (root: HTMLElement, name: string, checked = false) => {
    const el = document.createElement('input');
    el.type = 'checkbox';
    el.setAttribute('name', name);
    el.checked = checked;
    root.appendChild(el);
    return el;
  };

  let sender: jest.Mock;

  beforeEach(() => {
    jest.useFakeTimers();
    sender = jest.fn().mockResolvedValue({ 'liveConditions.0': true });
  });

  afterEach(() => {
    jest.useRealTimers();
    document.body.innerHTML = '';
  });

  const setup = (screenState: ScreenState, inputs: Record<string, string>) => {
    const { host, root } = mountHost();
    host.setLiveConditionsSender(sender);
    const comp = mkComponent(root, '_continue');
    const els = Object.fromEntries(
      Object.entries(inputs).map(([n, v]) => [n, mkInput(root, n, v)]),
    );
    host.initRealtimeConditions(root, screenState);
    return { host, root, comp, els };
  };

  it('uses the liveConditions lists and seeds the answer from values', () => {
    const { comp } = setup(
      {
        form: {},
        // top-level lists are for old SDKs and must be ignored here
        realtimeComponentsConditions: [],
        serverOnlyComponentsState: { _continue: 'disable' },
        liveConditions: liveState({ 'liveConditions.0': true }),
      },
      { email: '' },
    );

    expect(comp).toHaveClass('hidden');
    expect(comp).toBeEnabled();
    expect(sender).not.toHaveBeenCalled();
  });

  it('sends all live inputs with their JSON type after a typing pause and applies the answer', async () => {
    const { root, comp, els } = setup(
      {
        form: {},
        liveConditions: liveState({ 'liveConditions.0': false }, [
          'email',
          'terms',
        ]),
      },
      { email: '' },
    );
    const terms = mkCheckbox(root, 'terms', false);
    expect(comp).not.toHaveClass('hidden');

    dispatchInput(els.email, 'jane@acme.com');
    jest.advanceTimersByTime(LIVE_CONDITION_DEBOUNCE_MS - 10);
    expect(sender).not.toHaveBeenCalled();
    jest.advanceTimersByTime(20);
    await flushMicrotasks();

    expect(sender).toHaveBeenCalledTimes(1);
    expect(sender).toHaveBeenCalledWith({
      email: 'jane@acme.com',
      terms: false,
    });
    expect(Object.keys(sender.mock.calls[0][0])).toEqual(['email', 'terms']);
    expect(typeof sender.mock.calls[0][0].terms).toBe('boolean');
    expect(terms.checked).toBe(false);
    expect(comp).toHaveClass('hidden');
  });

  it('sends at once on a checkbox change', async () => {
    const { root } = setup(
      {
        form: {},
        liveConditions: liveState({ 'liveConditions.0': false }, ['terms']),
      },
      {},
    );
    const terms = mkCheckbox(root, 'terms', false);

    terms.checked = true;
    terms.dispatchEvent(new Event('change', { bubbles: true }));
    await flushMicrotasks();

    expect(sender).toHaveBeenCalledWith({ terms: true });
  });

  it('does not send again when the values did not change', async () => {
    const { els } = setup(
      { form: {}, liveConditions: liveState({ 'liveConditions.0': false }) },
      { email: '' },
    );

    await typeAndWait(els.email, 'jane@acme.com');
    await typeAndWait(els.email, 'jane@acme.com');
    // back to the render value: the render answer is not reused, send again
    await typeAndWait(els.email, '');

    expect(sender).toHaveBeenCalledTimes(2);
  });

  it('goes back to the render-time answers on failure and sends again on the next input', async () => {
    const { comp, els } = setup(
      { form: {}, liveConditions: liveState({ 'liveConditions.0': true }) },
      { email: '' },
    );
    sender.mockRejectedValueOnce(new Error('network'));
    sender.mockResolvedValueOnce(undefined);

    await typeAndWait(els.email, 'jane@gmail.com');
    expect(comp).toHaveClass('hidden');

    await typeAndWait(els.email, 'jane@gmail.com');
    expect(sender).toHaveBeenCalledTimes(2);
    expect(comp).toHaveClass('hidden');

    sender.mockResolvedValueOnce({ 'liveConditions.0': false });
    await typeAndWait(els.email, 'jane@gmail.com');
    expect(comp).not.toHaveClass('hidden');
  });

  it('drops an older answer that arrives after a newer request', async () => {
    const { comp, els } = setup(
      { form: {}, liveConditions: liveState({ 'liveConditions.0': false }) },
      { email: '' },
    );
    let resolveFirst!: (v: Record<string, boolean>) => void;
    sender.mockImplementationOnce(
      () =>
        new Promise((r) => {
          resolveFirst = r;
        }),
    );
    sender.mockResolvedValueOnce({ 'liveConditions.0': false });

    await typeAndWait(els.email, 'jane@acme.com');
    await typeAndWait(els.email, 'jane@gmail.com');
    resolveFirst({ 'liveConditions.0': true });
    await flushMicrotasks();

    expect(comp).not.toHaveClass('hidden');
  });

  it('drops an answer for values that are no longer on screen', async () => {
    const { comp, els } = setup(
      { form: {}, liveConditions: liveState({ 'liveConditions.0': false }) },
      { email: '' },
    );
    let resolveFirst!: (v: Record<string, boolean>) => void;
    sender.mockImplementationOnce(
      () =>
        new Promise((r) => {
          resolveFirst = r;
        }),
    );

    await typeAndWait(els.email, 'jane@acme.com');
    // typed again, the debounce has not fired yet
    dispatchInput(els.email, 'jane@acme.co');
    resolveFirst({ 'liveConditions.0': true });
    await flushMicrotasks();
    expect(comp).not.toHaveClass('hidden');

    jest.advanceTimersByTime(LIVE_CONDITION_DEBOUNCE_MS + 1);
    await flushMicrotasks();
    expect(sender).toHaveBeenCalledTimes(2);
    expect(comp).toHaveClass('hidden');
  });

  it('does not send while a submit runs and drops an answer that arrives during it', async () => {
    const { host, comp, els } = setup(
      { form: {}, liveConditions: liveState({ 'liveConditions.0': false }) },
      { email: '' },
    );
    let resolveFirst!: (v: Record<string, boolean>) => void;
    sender.mockImplementationOnce(
      () =>
        new Promise((r) => {
          resolveFirst = r;
        }),
    );

    dispatchInput(els.email, 'jane@acme.com');
    host.nextRequestStatus.emit({ isLoading: true });
    jest.advanceTimersByTime(LIVE_CONDITION_DEBOUNCE_MS + 1);
    await flushMicrotasks();
    expect(sender).not.toHaveBeenCalled();

    host.nextRequestStatus.emit({ isLoading: false });
    await typeAndWait(els.email, 'jane@acme.com');
    expect(sender).toHaveBeenCalledTimes(1);
    host.nextRequestStatus.emit({ isLoading: true });
    resolveFirst({ 'liveConditions.0': true });
    await flushMicrotasks();
    expect(comp).not.toHaveClass('hidden');

    // last-sent was cleared, so the same values are sent again
    host.nextRequestStatus.emit({ isLoading: false });
    await typeAndWait(els.email, 'jane@acme.com');
    expect(sender).toHaveBeenCalledTimes(2);
    expect(comp).toHaveClass('hidden');
  });

  it('sends what was typed during a submit that stays on the same step', async () => {
    const { host, els } = setup(
      { form: {}, liveConditions: liveState({ 'liveConditions.0': false }) },
      { email: '' },
    );

    host.nextRequestStatus.emit({ isLoading: true });
    dispatchInput(els.email, 'jane@acme.com');
    jest.advanceTimersByTime(LIVE_CONDITION_DEBOUNCE_MS + 1);
    await flushMicrotasks();
    expect(sender).not.toHaveBeenCalled();

    host.nextRequestStatus.emit({ isLoading: false });
    await flushMicrotasks();
    expect(sender).toHaveBeenCalledTimes(1);
    expect(sender).toHaveBeenCalledWith({ email: 'jane@acme.com' });
  });

  it('does not send old inputs when the submit moved to a new step', async () => {
    const { host, els } = setup(
      { form: {}, liveConditions: liveState({ 'liveConditions.0': false }) },
      { email: '' },
    );

    host.nextRequestStatus.emit({ isLoading: true });
    dispatchInput(els.email, 'jane@acme.com');
    host.rtTestStepId = 'S2';
    host.nextRequestStatus.emit({ isLoading: false });
    jest.advanceTimersByTime(LIVE_CONDITION_DEBOUNCE_MS + 1);
    await flushMicrotasks();
    expect(sender).not.toHaveBeenCalled();
  });

  it('drops an answer that arrives after the screen changed', async () => {
    const { host, root, comp, els } = setup(
      { form: {}, liveConditions: liveState({ 'liveConditions.0': false }) },
      { email: '' },
    );
    let resolveFirst!: (v: Record<string, boolean>) => void;
    sender.mockImplementationOnce(
      () =>
        new Promise((r) => {
          resolveFirst = r;
        }),
    );

    await typeAndWait(els.email, 'jane@acme.com');
    host.initRealtimeConditions(root, { form: {} });
    resolveFirst({ 'liveConditions.0': true });
    await flushMicrotasks();

    expect(comp).not.toHaveClass('hidden');
  });

  it('never sends password or excluded fields, even when listed', async () => {
    const { root, els } = setup(
      {
        form: {},
        liveConditions: liveState({ 'liveConditions.0': false }, [
          'email',
          'password',
          'secret',
        ]),
      },
      { email: '' },
    );
    const pwd = mkInput(root, 'password', 'p4ss');
    pwd.type = 'password';
    const secret = mkInput(root, 'secret', 's3cret');
    secret.setAttribute('data-exclude-field', 'true');

    await typeAndWait(els.email, 'jane@acme.com');

    expect(sender).toHaveBeenCalledWith({ email: 'jane@acme.com' });
  });

  it('treats a passkey field renamed to user-<name> as <name>', async () => {
    const { root } = setup(
      {
        form: {},
        liveConditions: liveState({ 'liveConditions.0': false }, ['loginId']),
      },
      {},
    );
    // DescopeWc renames an empty passkey field and restores the name later
    const login = mkInput(root, 'user-loginId', '');
    login.setAttribute('autocomplete', 'webauthn');
    // same swap as DescopeWc, on the field's own listener (runs after ours)
    login.addEventListener('input', () =>
      login.setAttribute('name', login.value ? 'loginId' : 'user-loginId'),
    );

    await typeAndWait(login, 'jane@acme.com');
    expect(sender).toHaveBeenLastCalledWith({ loginId: 'jane@acme.com' });

    await typeAndWait(login, '');
    expect(sender).toHaveBeenLastCalledWith({ loginId: '' });
  });

  it('keeps matching a passkey field whose real name starts with user-', async () => {
    const { root } = setup(
      {
        form: {},
        liveConditions: liveState({ 'liveConditions.0': false }, ['user-code']),
      },
      {},
    );
    const code = mkInput(root, 'user-code', '');
    code.setAttribute('autocomplete', 'webauthn');

    await typeAndWait(code, 'abc');

    expect(sender).toHaveBeenLastCalledWith({ 'user-code': 'abc' });
  });

  it('does not strip user- from a field that is not a passkey field', async () => {
    const { root } = setup(
      {
        form: {},
        liveConditions: liveState({ 'liveConditions.0': false }, ['loginId']),
      },
      {},
    );
    const other = mkInput(root, 'user-loginId', '');

    await typeAndWait(other, 'jane@acme.com');

    expect(sender).not.toHaveBeenCalled();
  });

  it('sends once at mount when a field differs from what the render used', async () => {
    const { root } = mountHost();
    const host = root.parentElement as HostWithMixin;
    host.setLiveConditionsSender(sender);
    const comp = mkComponent(root, '_continue');
    mkInput(root, 'email', 'jane@acme.com');
    // checked by an HTML default; the render saw it unchecked
    mkCheckbox(root, 'terms', true);

    host.initRealtimeConditions(root, {
      form: { email: 'jane@acme.com' },
      liveConditions: liveState({ 'liveConditions.0': false }, [
        'email',
        'terms',
      ]),
    });
    await flushMicrotasks();

    expect(sender).toHaveBeenCalledTimes(1);
    expect(sender).toHaveBeenCalledWith({
      email: 'jane@acme.com',
      terms: true,
    });
    expect(comp).toHaveClass('hidden');
  });

  it('does not send at mount when the fields match the render', async () => {
    const { els } = setup(
      {
        form: { email: 'jane@acme.com' },
        liveConditions: liveState({ 'liveConditions.0': true }),
      },
      { email: 'jane@acme.com' },
    );
    await flushMicrotasks();
    expect(sender).not.toHaveBeenCalled();

    // same values as the render: still nothing to send
    await typeAndWait(els.email, 'jane@acme.com');
    expect(sender).not.toHaveBeenCalled();
  });

  it('behaves as before when the screen has no liveConditions', async () => {
    const condition: RealtimeComponentsCondition = {
      componentIds: ['_continue'],
      action: 'hide',
      rules: [
        {
          atomicConditions: [
            {
              operator: 'not-empty',
              target: { kind: 'form', form: 'form.email' },
            },
          ],
        },
      ],
    };
    const { comp, els } = setup(
      { form: {}, realtimeComponentsConditions: [condition] },
      { email: '' },
    );

    dispatchInput(els.email, 'jane@acme.com');
    flushDebounce();
    jest.advanceTimersByTime(LIVE_CONDITION_DEBOUNCE_MS + 1);
    await flushMicrotasks();

    expect(comp).toHaveClass('hidden');
    expect(sender).not.toHaveBeenCalled();
  });

  // Helpers for the cases below: a custom element with a `value` property.
  const mkCustom = (
    root: HTMLElement,
    tag: string,
    name: string,
    value: unknown,
  ) => {
    const el = Object.assign(document.createElement(tag), { value });
    el.setAttribute('name', name);
    root.appendChild(el);
    return el;
  };

  const clientRule = (formKey: string): RealtimeComponentsCondition => ({
    id: 'client',
    componentIds: ['_note'],
    action: 'hide',
    rules: [
      {
        atomicConditions: [
          {
            operator: 'not-empty',
            target: { kind: 'form', form: formKey },
          },
        ],
      },
    ],
  });

  describe('choice fields (A)', () => {
    it.each([
      'descope-combo-box',
      'descope-multi-select-combo-box',
      'descope-radio-group',
      'descope-button-selection-group',
      'descope-button-multi-selection-group',
    ])('sends at once on a change of %s', async (tag) => {
      const { root } = setup(
        {
          form: {},
          liveConditions: liveState({ 'liveConditions.0': false }, ['plan']),
        },
        {},
      );
      const el = mkCustom(root, tag, 'plan', 'pro');

      el.dispatchEvent(new Event('change', { bubbles: true }));
      await flushMicrotasks();

      expect(sender).toHaveBeenCalledWith({ plan: 'pro' });
    });

    it('waits for the typing pause on a change of a text component', async () => {
      const { root } = setup(
        {
          form: {},
          liveConditions: liveState({ 'liveConditions.0': false }, ['plan']),
        },
        {},
      );
      const el = mkCustom(root, 'descope-text-field', 'plan', 'pro');

      el.dispatchEvent(new Event('change', { bubbles: true }));
      await flushMicrotasks();
      expect(sender).not.toHaveBeenCalled();

      jest.advanceTimersByTime(LIVE_CONDITION_DEBOUNCE_MS + 1);
      await flushMicrotasks();
      expect(sender).toHaveBeenCalledWith({ plan: 'pro' });
    });
  });

  describe('secret fields (B)', () => {
    it.each([
      'descope-password',
      'descope-new-password',
      'descope-passcode',
      'descope-passcode-internal',
      'descope-security-questions-setup',
      'descope-security-questions-verify',
    ])('never sends %s, even when listed', async (tag) => {
      const { root, els } = setup(
        {
          form: {},
          liveConditions: liveState({ 'liveConditions.0': false }, [
            'email',
            'secret',
          ]),
        },
        { email: '' },
      );
      mkCustom(root, tag, 'secret', 's3cret');

      await typeAndWait(els.email, 'jane@acme.com');

      expect(sender).toHaveBeenCalledTimes(1);
      expect(sender).toHaveBeenCalledWith({ email: 'jane@acme.com' });
    });
  });

  describe('failed live request (C)', () => {
    it.each([
      ['throws', () => sender.mockRejectedValueOnce(new Error('network'))],
      ['returns nothing', () => sender.mockResolvedValueOnce(undefined)],
    ])('drops the old answer when the sender %s', async (_, failNextCall) => {
      const { comp, els } = setup(
        {
          form: {},
          liveConditions: liveState({ 'liveConditions.0': false }),
        },
        { email: '' },
      );

      await typeAndWait(els.email, 'jane@acme.com');
      expect(comp).toHaveClass('hidden');

      failNextCall();
      await typeAndWait(els.email, 'jane@gmail.com');

      // back to the render-time answer (false), not the answer for the old email
      expect(comp).not.toHaveClass('hidden');
    });

    it('keeps the old answer when the failure arrives during a submit', async () => {
      const { host, comp, els } = setup(
        { form: {}, liveConditions: liveState({ 'liveConditions.0': false }) },
        { email: '' },
      );
      await typeAndWait(els.email, 'jane@acme.com');
      expect(comp).toHaveClass('hidden');

      let rejectSecond!: (e: Error) => void;
      sender.mockImplementationOnce(
        () =>
          new Promise((_, reject) => {
            rejectSecond = reject;
          }),
      );
      await typeAndWait(els.email, 'jane@gmail.com');
      host.nextRequestStatus.emit({ isLoading: true });
      rejectSecond(new Error('network'));
      await flushMicrotasks();

      expect(comp).toHaveClass('hidden');
    });
  });

  describe('input typed during a submit, and passkey fields (D)', () => {
    it('shows client-side rules the input typed during a submit that stays on the step', async () => {
      const bothRule: RealtimeComponentsCondition = {
        id: 'both',
        componentIds: ['_note'],
        action: 'hide',
        rules: [
          {
            atomicConditions: [
              {
                operator: 'not-empty',
                target: { kind: 'form', form: 'form.email' },
              },
              {
                operator: 'is-true',
                target: { kind: 'form', form: 'liveConditions.0' },
              },
            ],
          },
        ],
      };
      const { host, root, els } = setup(
        {
          form: {},
          liveConditions: {
            ...liveState({ 'liveConditions.0': false }),
            realtimeComponentsConditions: [liveCondition, bothRule],
          },
        },
        { email: '' },
      );
      const note = mkComponent(root, '_note');

      host.nextRequestStatus.emit({ isLoading: true });
      dispatchInput(els.email, 'jane@acme.com');
      host.nextRequestStatus.emit({ isLoading: false });
      await flushMicrotasks();

      expect(sender).toHaveBeenCalledWith({ email: 'jane@acme.com' });
      expect(note).toHaveClass('hidden');
    });

    it('applies a rule on form.<name> to a pasted value in an empty passkey field', () => {
      const { root } = setup(
        {
          form: {},
          liveConditions: {
            ...liveState({ 'liveConditions.0': false }, ['loginId']),
            realtimeComponentsConditions: [
              liveCondition,
              clientRule('form.loginId'),
            ],
          },
        },
        {},
      );
      const note = mkComponent(root, '_note');
      const login = mkInput(root, 'user-loginId', '');
      login.setAttribute('autocomplete', 'webauthn');
      expect(note).not.toHaveClass('hidden');

      dispatchInput(login, 'jane@acme.com');
      flushDebounce();

      expect(note).toHaveClass('hidden');
    });

    it('keeps today behaviour on a screen without liveConditions', () => {
      const { host, root, els } = setup(
        { form: {}, realtimeComponentsConditions: [clientRule('form.email')] },
        { email: '' },
      );
      const note = mkComponent(root, '_note');
      expect(host.hasLiveConditions()).toBe(false);

      // input typed during a submit is still ignored
      host.nextRequestStatus.emit({ isLoading: true });
      dispatchInput(els.email, 'jane@acme.com');
      host.nextRequestStatus.emit({ isLoading: false });
      flushDebounce();
      expect(note).not.toHaveClass('hidden');
      expect(sender).not.toHaveBeenCalled();

      // an empty passkey field keeps its renamed key
      const { root: root2 } = setup(
        {
          form: {},
          realtimeComponentsConditions: [clientRule('form.loginId')],
        },
        {},
      );
      const note2 = mkComponent(root2, '_note');
      const login = mkInput(root2, 'user-loginId', '');
      login.setAttribute('autocomplete', 'webauthn');
      dispatchInput(login, 'jane@acme.com');
      flushDebounce();
      expect(note2).not.toHaveClass('hidden');
    });
  });

  describe('waitForPendingLiveConditions (E)', () => {
    it('resolves at once when the screen has no live conditions', async () => {
      const { host, els } = setup(
        { form: {}, realtimeComponentsConditions: [clientRule('form.email')] },
        { email: '' },
      );
      dispatchInput(els.email, 'jane@acme.com');
      let done = false;
      host.waitForPendingLiveConditions().then(() => {
        done = true;
      });
      await flushMicrotasks();

      expect(done).toBe(true);
      expect(jest.getTimerCount()).toBe(1); // only the client-side debounce
    });

    it('resolves at once when nothing is pending', async () => {
      const { host } = setup(
        { form: {}, liveConditions: liveState({ 'liveConditions.0': false }) },
        { email: '' },
      );
      let done = false;
      host.waitForPendingLiveConditions().then(() => {
        done = true;
      });
      await flushMicrotasks();

      expect(done).toBe(true);
      expect(sender).not.toHaveBeenCalled();
    });

    it('sends the pending input at once and resolves after the answer is applied', async () => {
      const { host, comp, els } = setup(
        { form: {}, liveConditions: liveState({ 'liveConditions.0': false }) },
        { email: '' },
      );
      let answer!: (v: Record<string, boolean>) => void;
      sender.mockImplementationOnce(
        () =>
          new Promise((r) => {
            answer = r;
          }),
      );
      dispatchInput(els.email, 'jane@acme.com'); // typing pause still running

      let done = false;
      host.waitForPendingLiveConditions().then(() => {
        done = true;
      });
      await flushMicrotasks();
      expect(sender).toHaveBeenCalledWith({ email: 'jane@acme.com' });
      expect(done).toBe(false);
      expect(comp).not.toHaveClass('hidden');

      answer({ 'liveConditions.0': true });
      await flushMicrotasks();
      expect(done).toBe(true);
      expect(comp).toHaveClass('hidden');
    });

    it('keeps waiting for the open request when a change event with the same value follows', async () => {
      const { host, els } = setup(
        { form: {}, liveConditions: liveState({ 'liveConditions.0': false }) },
        { email: '' },
      );
      sender.mockImplementationOnce(() => new Promise(() => {}));
      await typeAndWait(els.email, 'jane@acme.com'); // request is open

      // blur: same value, starts a new timer that sends nothing
      els.email.dispatchEvent(new Event('change', { bubbles: true }));

      let done = false;
      host.waitForPendingLiveConditions().then(() => {
        done = true;
      });
      await flushMicrotasks();

      expect(sender).toHaveBeenCalledTimes(1);
      expect(done).toBe(false);
    });

    it('gives up after the timeout', async () => {
      const { host, els } = setup(
        { form: {}, liveConditions: liveState({ 'liveConditions.0': false }) },
        { email: '' },
      );
      sender.mockImplementationOnce(() => new Promise(() => {}));
      await typeAndWait(els.email, 'jane@acme.com');

      let done = false;
      let answered: boolean | undefined;
      host.waitForPendingLiveConditions(1000).then((r) => {
        done = true;
        answered = r;
      });
      await flushMicrotasks();
      expect(done).toBe(false);

      jest.advanceTimersByTime(1001);
      await flushMicrotasks();
      expect(done).toBe(true);
      // gave up without an answer
      expect(answered).toBe(false);
    });
  });
});

describe('componentConditionsMixin click conditions', () => {
  type ClickHost = HostWithMixin & {
    noteSubmitStart: () => void;
    areInputsValid?: () => boolean;
  };

  const rule = (operator: string, form: string, value?: string) => ({
    atomicConditions: [
      {
        operator,
        target: { kind: 'form', form },
        ...(value !== undefined && {
          predicate: { kind: 'value', value },
        }),
      },
    ],
  });

  // click `id` while form.<field> equals `value`
  const click = (
    id: string,
    value = 'go',
    field = 'code',
  ): RealtimeComponentsCondition => ({
    componentIds: [id],
    action: 'click',
    rules: [rule('equal', `form.${field}`, value)] as any,
  });

  const liveClick: RealtimeComponentsCondition = {
    componentIds: ['btn'],
    action: 'click',
    rules: [rule('is-true', 'liveConditions.0')] as any,
  };

  const advance = (ms: number) => jest.advanceTimersByTime(ms);
  const flush = async () => {
    for (let i = 0; i < 5; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await Promise.resolve();
    }
  };

  // a button whose click submits the way DescopeWc does
  function mkButton(
    host: ClickHost,
    root: HTMLElement,
    id: string,
    log: string[],
  ) {
    const el = document.createElement('descope-button');
    el.id = id;
    el.onclick = () => {
      if (el.getAttribute('loading') === 'true') return;
      host.noteSubmitStart();
      el.setAttribute('loading', 'true');
      log.push(id);
    };
    root.appendChild(el);
    return el;
  }

  function setup(
    conditions: RealtimeComponentsCondition[],
    { buttons = ['btn'], extra = {} as Partial<ScreenState> } = {},
  ) {
    const { host, root } = mountHost() as unknown as {
      host: ClickHost;
      root: HTMLElement;
    };
    const log: string[] = [];
    const code = mkInput(root, 'code');
    const els = buttons.map((id) => mkButton(host, root, id, log));
    const state = { clickConditions: conditions, ...extra } as ScreenState;
    const init = (screenId = 'A') =>
      (host.initRealtimeConditions as any)(root, state, screenId);
    return { host, root, code, log, els, init };
  }

  // the response arrived and the screen stayed
  const finishRequest = (host: ClickHost, root: HTMLElement) => {
    host.nextRequestStatus.emit({ isLoading: true });
    root
      .querySelectorAll('[loading]')
      .forEach((el) => el.removeAttribute('loading'));
    host.nextRequestStatus.emit({ isLoading: false });
  };

  beforeEach(() => {
    jest.useFakeTimers();
    window.sessionStorage.clear();
    document.body.innerHTML = '';
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('presses once per change from not met to met', () => {
    const { code, log, init, host, root } = setup([click('btn')]);
    init();
    advance(2000);
    expect(log).toEqual([]);

    dispatchInput(code, 'go');
    advance(999);
    expect(log).toEqual([]);
    advance(1);
    expect(log).toEqual(['btn']);

    finishRequest(host, root);
    dispatchInput(code, 'go');
    advance(5000);
    expect(log).toEqual(['btn']);

    dispatchInput(code, 'no');
    advance(1100);
    dispatchInput(code, 'go');
    advance(1100);
    expect(log).toEqual(['btn', 'btn']);
  });

  it('presses again for a value retyped with no pause', () => {
    const { code, log, init, host, root } = setup([click('btn')]);
    init();
    dispatchInput(code, 'go');
    advance(1100);
    finishRequest(host, root);

    dispatchInput(code, '');
    advance(150);
    dispatchInput(code, 'go');
    advance(1100);
    expect(log).toEqual(['btn', 'btn']);
  });

  it('presses when the condition is met at load', () => {
    const { code, log, init } = setup([click('btn')]);
    code.value = 'go';
    init();
    advance(150);
    expect(log).toEqual(['btn']);
  });

  it('presses nothing while a request is in flight', () => {
    const { code, log, init, host } = setup([click('btn')]);
    init();
    dispatchInput(code, 'go');
    host.nextRequestStatus.emit({ isLoading: true });
    advance(5000);
    expect(log).toEqual([]);
  });

  it('reads input typed during a failed request', () => {
    const { code, log, init, host } = setup([click('btn')]);
    init();
    host.nextRequestStatus.emit({ isLoading: true });
    dispatchInput(code, 'go');
    host.nextRequestStatus.emit({ isLoading: false });
    advance(999);
    expect(log).toEqual([]);
    advance(1);
    expect(log).toEqual(['btn']);
  });

  it.each([
    ['disabled', (el: HTMLElement) => el.setAttribute('disabled', 'true')],
    ['loading', (el: HTMLElement) => el.setAttribute('loading', 'true')],
  ])('never presses a button that is %s', (_, block) => {
    const { code, log, init, els } = setup([click('btn')]);
    block(els[0]);
    init();
    dispatchInput(code, 'go');
    advance(5000);
    expect(log).toEqual([]);
  });

  it.each([
    ['hidden', (el: HTMLElement) => el],
    ['inside a hidden container', (el: HTMLElement) => el.parentElement!],
  ])('presses a button that is %s, and leaves it hidden', (_, target) => {
    const { code, log, init, root, els } = setup([click('btn')]);
    const box = document.createElement('div');
    box.appendChild(els[0]);
    root.appendChild(box);
    target(els[0]).classList.add('hidden');
    init();
    dispatchInput(code, 'go');
    advance(5000);
    expect(log).toEqual(['btn']);
    expect(target(els[0])).toHaveClass('hidden');
  });

  it('presses a hidden button again only when the condition is met again after a failed press', () => {
    const { code, log, init, host, root, els } = setup([click('btn')]);
    els[0].classList.add('hidden');
    init();
    dispatchInput(code, 'go');
    advance(2000);
    finishRequest(host, root);
    dispatchInput(code, 'go');
    advance(5000);
    expect(log).toEqual(['btn']);
    dispatchInput(code, 'no');
    advance(2000);
    dispatchInput(code, 'go');
    advance(2000);
    expect(log).toEqual(['btn', 'btn']);
  });

  it('presses once when the input change that meets the condition also frees the button', () => {
    const disable = {
      componentIds: ['btn'],
      action: 'disable',
      rules: [rule('equal', 'form.code', '')],
    } as any;
    const { code, log, init, els } = setup([click('btn')], {
      extra: { realtimeComponentsConditions: [disable] },
    });
    init();
    advance(2000);
    expect(els[0]).toHaveAttribute('disabled', 'true');
    dispatchInput(code, 'go');
    advance(5000);
    expect(log).toEqual(['btn']);
  });

  it('presses a button freed later, once', () => {
    const { root, log, init, els, code } = setup([click('btn')]);
    els[0].setAttribute('disabled', 'true');
    init();
    dispatchInput(code, 'go');
    advance(2000);
    els[0].removeAttribute('disabled');
    dispatchInput(mkInput(root, 'other'), 'x');
    advance(2000);
    expect(log).toEqual(['btn']);
  });

  it('does not press a target that was disabled during the typing pause', () => {
    const { code, log, init, els } = setup([click('btn')]);
    init();
    dispatchInput(code, 'go');
    advance(500);
    els[0].setAttribute('disabled', 'true');
    advance(1000);
    expect(log).toEqual([]);
  });

  it('presses a button that the same rule hides', () => {
    const condition = click('btn');
    const { code, log, init, els } = setup([condition], {
      extra: {
        realtimeComponentsConditions: [{ ...condition, action: 'hide' }],
      },
    });
    init();
    dispatchInput(code, 'go');
    advance(5000);
    expect(els[0]).toHaveClass('hidden');
    expect(log).toEqual(['btn']);
  });

  it('lets the second condition press when the first button is blocked', () => {
    const { code, log, init, els } = setup([click('a'), click('b')], {
      buttons: ['a', 'b'],
    });
    els[0].setAttribute('disabled', 'true');
    init();
    dispatchInput(code, 'go');
    advance(1100);
    expect(log).toEqual(['b']);
  });

  it('sends the full address when the user types slowly', () => {
    const condition: RealtimeComponentsCondition = {
      componentIds: ['btn'],
      action: 'click',
      rules: [rule('contains', 'form.code', '@')] as any,
    };
    const { code, log, init, els } = setup([condition]);
    const sent: string[] = [];
    const submit = els[0].onclick as () => void;
    els[0].onclick = () => {
      sent.push(code.value);
      submit();
    };
    init();
    const address = 'joe@example.com';
    for (let i = 1; i <= address.length; i += 1) {
      dispatchInput(code, address.slice(0, i));
      advance(200);
    }
    advance(2000);
    expect(sent).toEqual([address]);
    expect(log).toEqual(['btn']);
  });

  it('waits for valid fields while typing, without moving the focus', () => {
    const { code, log, init, host, root } = setup([click('btn')]);
    const other = mkInput(root, 'other');
    let valid = false;
    host.areInputsValid = () => valid;
    init();
    code.focus();
    dispatchInput(code, 'go');
    advance(2000);
    expect(log).toEqual([]);
    expect(code).toHaveFocus();

    valid = true;
    dispatchInput(other, 'x');
    advance(2000);
    expect(log).toEqual(['btn']);
  });

  it('skips the field check for a formnovalidate button', () => {
    const { code, log, init, host, els } = setup([click('btn')]);
    host.areInputsValid = () => false;
    els[0].setAttribute('formnovalidate', 'true');
    init();
    dispatchInput(code, 'go');
    advance(2000);
    expect(log).toEqual(['btn']);
  });

  it('never presses a timer button', () => {
    const { code, log, init, root, host } = setup([click('t')], {
      buttons: [],
    });
    const timer = document.createElement('descope-timer-button');
    timer.id = 't';
    timer.setAttribute('data-type', 'button');
    timer.onclick = () => log.push('t');
    root.appendChild(timer);
    host.areInputsValid = () => true;
    init();
    dispatchInput(code, 'go');
    advance(5000);
    expect(log).toEqual([]);
  });

  const liveExtra = (value: boolean) => ({
    liveConditions: {
      realtimeComponentsConditions: [],
      serverOnlyComponentsState: {},
      values: { 'liveConditions.0': value },
      inputs: ['code'],
    },
    form: { code: '' },
  });

  it('never presses on a live answer for an older value', async () => {
    const { code, log, init, host } = setup([liveClick], {
      extra: liveExtra(false),
    });
    const answers: ((v: Record<string, unknown>) => void)[] = [];
    host.setLiveConditionsSender(
      () =>
        new Promise((resolve) => {
          answers.push(resolve);
        }),
    );
    init();
    dispatchInput(code, 'old');
    advance(LIVE_CONDITION_DEBOUNCE_MS);
    dispatchInput(code, 'new');
    answers[0]({ 'liveConditions.0': true });
    await flush();
    advance(LIVE_CONDITION_DEBOUNCE_MS);
    advance(5000);
    expect(log).toEqual([]);

    answers[1]({ 'liveConditions.0': true });
    await flush();
    advance(150);
    expect(log).toEqual(['btn']);
  });

  it('does not shorten the typing pause for a live answer', async () => {
    const { code, log, init, host } = setup([liveClick], {
      extra: liveExtra(false),
    });
    host.setLiveConditionsSender(async () => ({ 'liveConditions.0': true }));
    init();
    dispatchInput(code, 'x');
    advance(LIVE_CONDITION_DEBOUNCE_MS);
    await flush();
    advance(999 - LIVE_CONDITION_DEBOUNCE_MS);
    expect(log).toEqual([]);
    advance(1);
    expect(log).toEqual(['btn']);
  });

  it('is not blocked by a late live answer of the previous screen', async () => {
    const { code, log, init, host } = setup([liveClick], {
      extra: liveExtra(false),
    });
    let answer: (v: Record<string, unknown>) => void;
    host.setLiveConditionsSender(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );
    init();
    dispatchInput(code, 'x');
    advance(LIVE_CONDITION_DEBOUNCE_MS);

    const next = setup([click('next')], { buttons: ['next'] });
    (host.initRealtimeConditions as any)(
      next.root,
      { clickConditions: [click('next', '')] },
      'B',
    );
    answer!({ 'liveConditions.0': true });
    await flush();
    advance(2000);
    expect(log).toEqual([]);
    expect(next.log).toEqual(['next']);
  });

  it('does not press again when the screen returns after a submit by us', () => {
    const { code, log, init, host } = setup([click('btn')]);
    code.value = 'go';
    init('A');
    advance(150);
    init('B');
    host.nextRequestStatus.emit({ isLoading: false });
    log.length = 0;
    // back on A, with fresh buttons
    host.querySelector('[loading]')?.removeAttribute('loading');
    init('A');
    advance(5000);
    expect(log).toEqual([]);
  });

  it('presses once on return when the condition was not met at the submit', () => {
    const { code, log, init, host, root } = setup([click('btn')]);
    init();
    host.noteSubmitStart();
    finishRequest(host, root);
    code.value = 'go';
    init();
    advance(5000);
    expect(log).toEqual(['btn']);
  });

  it('keeps the mark of a pressed button that is blocked at a later submit', () => {
    const { code, log, init, host, root, els } = setup(
      [click('a'), click('b')],
      { buttons: ['a', 'b'] },
    );
    code.value = 'go';
    els[1].setAttribute('disabled', 'true');
    init();
    advance(150);
    expect(log).toEqual(['a']);
    finishRequest(host, root);

    // each failed submit swaps which button is blocked
    [0, 1, 0, 1, 0].forEach((blocked) => {
      els.forEach((el) => el.removeAttribute('disabled'));
      els[blocked].setAttribute('disabled', 'true');
      advance(2000);
      // a press that just left, or else a submit by hand
      if (!root.querySelector('[loading]')) host.noteSubmitStart();
      finishRequest(host, root);
    });
    els.forEach((el) => el.removeAttribute('disabled'));
    init();
    advance(5000);
    expect(log).toEqual(['a', 'b']);
  });

  it('stops after 3 presses with no user action, and a user action resets it', () => {
    const { code, log, init, host, root } = setup([click('btn')]);
    init();
    const fill = () => {
      dispatchInput(code, '');
      dispatchInput(code, 'go');
      advance(1100);
      finishRequest(host, root);
    };
    for (let i = 0; i < 5; i += 1) fill();
    expect(log).toHaveLength(3);

    code.dispatchEvent(new Event('keydown', { bubbles: true }));
    fill();
    expect(log).toHaveLength(4);
  });

  it.each([
    [
      'keeps the good steps next to a null one',
      '{"S1_A":{"used":[0],"presses":1},"B":null}',
      [],
    ],
    ['drops a step whose used is not a list', '{"S1_A":{"used":{}}}', ['btn']],
  ])('reads a bad stored record: %s', (_, steps, pressed) => {
    const { code, log, init, host } = setup([click('btn')]);
    (host as any).rtTestExecutionId = '1';
    window.sessionStorage.setItem(
      'dls_click_conditions_undefined_undefined',
      `{"executionId":"1","steps":${steps}}`,
    );
    code.value = 'go';
    expect(() => init()).not.toThrow();
    advance(150);
    expect(log).toEqual(pressed);
  });

  it('keeps the press memory of two steps that render one screen apart', () => {
    const { code, log, init, host } = setup([click('btn')]);
    (host as any).rtTestExecutionId = '1';
    code.value = 'go';
    init();
    advance(150);
    finishRequest(host as any, code.parentElement);

    (host as any).rtTestStepId = 'S2';
    init();
    advance(150);
    expect(log).toEqual(['btn', 'btn']);
  });

  it('does not press again after a submit by hand of a value code set', () => {
    const { code, log, init, host, root } = setup([click('btn')]);
    (host as any).rtTestExecutionId = '1';
    init();
    advance(150);
    code.value = 'go';
    (root.querySelector('[id="btn"]') as HTMLElement).click();
    finishRequest(host, root);
    advance(5000);
    expect(log).toEqual(['btn']);
  });

  it.each([
    ['set', 'x', '', 'x'],
    ['cleared', '', 'a', ''],
  ])(
    'applies a disable rule before a press when code %s its field',
    (_, disableOn, before, after) => {
      const disable = { ...click('btn', disableOn, 'lock'), action: 'disable' };
      const { root, code, els, log, init } = setup([click('btn')], {
        extra: {
          form: { lock: before },
          realtimeComponentsConditions: [disable],
        } as any,
      });
      const lock = mkInput(root, 'lock');
      lock.value = before;
      init();
      advance(150);
      lock.value = after;
      code.value = 'go';
      // any later click evaluation, here after typing elsewhere
      dispatchInput(mkInput(root, 'other'), 'a');
      advance(1100);
      expect(els[0].hasAttribute('disabled')).toBe(true);
      expect(log).toEqual([]);
    },
  );

  it('asks the server before a press when code changed a live field', async () => {
    const disable = {
      ...click('btn', 'x', 'unused'),
      action: 'disable',
      rules: [rule('is-true', 'liveConditions.0')] as any,
    };
    const { code, els, log, init, host, root } = setup([click('btn')], {
      extra: {
        liveConditions: {
          realtimeComponentsConditions: [disable],
          serverOnlyComponentsState: {},
          values: { 'liveConditions.0': false },
          inputs: ['lock'],
        },
      } as any,
    });
    const sender = jest.fn().mockResolvedValue({ 'liveConditions.0': true });
    host.setLiveConditionsSender(sender);
    const lock = mkInput(root, 'lock');
    init();
    advance(150);
    lock.value = 'x';
    dispatchInput(code, 'go');
    advance(1100);
    await flush();
    advance(1100);
    expect(sender).toHaveBeenCalledWith({ lock: 'x' });
    expect(els[0].hasAttribute('disabled')).toBe(true);
    expect(log).toEqual([]);
  });

  it('presses only after typing when the record cannot be stored', () => {
    const setItem = jest
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('full');
      });
    const { code, log, init, host, root } = setup([click('btn')]);
    code.value = 'go';
    init();
    advance(5000);
    expect(log).toEqual([]);

    dispatchInput(code, 'go');
    advance(1100);
    finishRequest(host, root);
    init();
    advance(5000);
    expect(log).toEqual(['btn']);
    setItem.mockRestore();
  });
});
