import {
  Component,
  ElementRef,
  EventEmitter,
  Input,
  Output,
  Inject,
  PLATFORM_ID
} from '@angular/core';
import { DescopeAuthConfig, ILogger } from '../../types/types';
import { BaseLazyWidgetComponent } from '../../base/base-lazy-widget.component';

@Component({
  selector: 'inbound-applications',
  standalone: true,
  template: ''
})
export class InboundApplicationsComponent extends BaseLazyWidgetComponent {
  projectId: string;
  baseUrl?: string;
  baseStaticUrl?: string;
  baseCdnUrl?: string;
  @Input() widgetId: string;

  @Input() theme: 'light' | 'dark' | 'os';

  @Input() locale: string;
  @Input() debug: boolean;
  @Input() logger: ILogger;
  @Input() styleId: string;

  @Output() ready: EventEmitter<void> = new EventEmitter<void>();

  @Output() revoke: EventEmitter<
    CustomEvent<{ appId: string; appIds: string[] }>
  > = new EventEmitter<CustomEvent<{ appId: string; appIds: string[] }>>();

  constructor(
    elementRef: ElementRef,
    descopeConfig: DescopeAuthConfig,
    @Inject(PLATFORM_ID) platformId: object
  ) {
    super(elementRef, platformId);
    this.projectId = descopeConfig.projectId;
    this.baseUrl = descopeConfig.baseUrl;
    this.baseStaticUrl = descopeConfig.baseStaticUrl;
    this.baseCdnUrl = descopeConfig.baseCdnUrl;
  }

  protected async loadWidget(): Promise<HTMLElement | null> {
    try {
      const WidgetModule = await import('@descope/inbound-applications-widget');
      const DescopeInboundApplicationsWidget = WidgetModule.default;
      return new DescopeInboundApplicationsWidget() as unknown as HTMLElement;
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('Failed to load Inbound Applications widget:', error);
      return null;
    }
  }

  protected setupWebComponent() {
    if (!this.webComponent) return;

    this.webComponent.setAttribute('project-id', this.projectId);
    this.webComponent.setAttribute('widget-id', this.widgetId);
    if (this.baseUrl) {
      this.webComponent.setAttribute('base-url', this.baseUrl);
    }
    if (this.baseStaticUrl) {
      this.webComponent.setAttribute('base-static-url', this.baseStaticUrl);
    }
    if (this.baseCdnUrl) {
      this.webComponent.setAttribute('base-cdn-url', this.baseCdnUrl);
    }
    if (this.theme) {
      this.webComponent.setAttribute('theme', this.theme);
    }
    if (this.locale) {
      this.webComponent.setAttribute('locale', this.locale);
    }
    if (this.debug) {
      this.webComponent.setAttribute('debug', this.debug.toString());
    }

    if (this.logger) {
      (this.webComponent as any).logger = this.logger;
    }
    if (this.styleId) {
      this.webComponent.setAttribute('style-id', this.styleId);
    }
  }

  protected setupEventListeners(): void {
    if (!this.webComponent) return;

    this.webComponent.addEventListener('ready', () => {
      this.ready.emit();
    });
    this.webComponent.addEventListener('revoke', (e: Event) => {
      this.revoke.emit(e as CustomEvent<{ appId: string; appIds: string[] }>);
    });
  }
}
