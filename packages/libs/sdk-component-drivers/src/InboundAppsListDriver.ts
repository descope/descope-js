import { BaseDriver } from './BaseDriver';

type Data = {
  appId: string;
  appName?: string;
  appLogo?: string;
  scopes?: string[];
  grantedDate?: number;
  updatedDate?: number;
  expiryDate?: number;
  kind?: 'agent' | 'application';
  members?: string[];
  revocable?: boolean;
}[];

type Detail = { id: string; action: string };

export class InboundAppsListDriver extends BaseDriver {
  nodeName = 'descope-inbound-apps';

  #emptyState: { ele: HTMLElement; display: string }[] = [];

  set data(data: Data) {
    if (this.ele) this.ele.data = data;
  }

  get data() {
    return this.ele?.data;
  }

  get ele() {
    return super.ele as Element & {
      data: Data;
    };
  }

  get revokeFlowId() {
    return this.ele?.getAttribute('revoke-flow-id') || '';
  }

  setAllowRevoke() {
    this.ele?.setAttribute('allow-revoke', 'true');
  }

  hideEmptyState() {
    this.#emptyState = Array.from(
      this.ele?.querySelectorAll<HTMLElement>(
        ':scope > [slot="empty-state"]',
      ) || [],
    ).map((ele) => ({ ele, display: ele.style.display }));
    this.#emptyState.forEach(({ ele }) => {
      ele.style.display = 'none';
    });
  }

  showEmptyState() {
    this.#emptyState.forEach(({ ele, display }) => {
      ele.style.display = display;
    });
    this.#emptyState = [];
  }

  onRevokeClick(cb: (detail: Detail) => void) {
    const handler = (e: CustomEvent<Detail>) => cb(e.detail);
    this.ele?.addEventListener('revoke-clicked', handler);

    return () => this.ele?.removeEventListener('revoke-clicked', handler);
  }
}
