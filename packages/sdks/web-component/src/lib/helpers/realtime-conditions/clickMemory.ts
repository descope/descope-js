// What the click conditions already did in the current flow run, so an error or
// a redirect back to the same screen does not press again. Kept in memory and
// in sessionStorage (tab scoped), one key per project and flow.

export interface ScreenClicks {
  // indexes of the click conditions that may not press
  used: number[];
  // presses by us with no user action between them
  presses: number;
}

interface RunRecord {
  // empty until the first response of the run
  executionId: string;
  // the run that was restarted; it must not be taken as the new one
  restartedFrom?: string;
  steps: Record<string, ScreenClicks>;
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);

// A bad record reads as empty
function readStored(key: string, executionId: string): RunRecord | null {
  // without an id there is no telling whose record this is
  if (!executionId) return null;
  try {
    const stored = JSON.parse(window.sessionStorage.getItem(key));
    if (stored.executionId !== executionId || !isObject(stored.steps)) {
      return null;
    }
    const steps: Record<string, ScreenClicks> = {};
    Object.entries(stored.steps).forEach(([step, value]) => {
      if (!isObject(value) || !Array.isArray(value.used)) return;
      steps[step] = {
        used: value.used,
        presses: Number(value.presses) || 0,
      };
    });
    return { executionId, steps };
  } catch (e) {
    return null;
  }
}

export class ClickMemory {
  #key = '';

  #record: RunRecord | null = null;

  // Returns false when the record cannot be stored
  load(key: string, executionId: string): boolean {
    if (key !== this.#key) {
      this.#key = key;
      this.#record = null;
    }
    this.adopt(executionId);
    const record = this.#record;
    const isSameRun =
      record &&
      (record.executionId === executionId ||
        (!record.executionId && executionId === record.restartedFrom));
    if (!isSameRun) {
      this.#record = readStored(key, executionId) || {
        executionId,
        steps: {},
      };
    }
    return this.#write();
  }

  // A run gets its id only with its first response
  adopt(executionId: string): void {
    const record = this.#record;
    if (!record || record.executionId || !executionId) return;
    if (executionId === record.restartedFrom) return;
    record.executionId = executionId;
    this.#write();
  }

  // The flow restarted: keep counting the presses, let every condition press
  restart(executionId: string): void {
    const record = this.#record;
    if (!record) return;
    record.executionId = '';
    record.restartedFrom = executionId;
    Object.values(record.steps).forEach((step) => {
      // eslint-disable-next-line no-param-reassign
      step.used = [];
    });
    this.#write();
  }

  get(step: string): ScreenClicks {
    return this.#record?.steps[step] || { used: [], presses: 0 };
  }

  set(step: string, value: ScreenClicks): void {
    if (!this.#record) return;
    this.#record.steps[step] = value;
    this.#write();
  }

  #write(): boolean {
    try {
      window.sessionStorage.setItem(this.#key, JSON.stringify(this.#record));
      return true;
    } catch (e) {
      return false;
    }
  }
}
