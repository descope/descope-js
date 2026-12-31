import { ComponentFixture, TestBed } from '@angular/core/testing';
import { OutboundApplicationsComponent } from './outbound-applications.component';
import OutboundApplicationsWidget from '@descope/outbound-applications-widget';
import { DescopeAuthConfig } from '../../types/types';

jest.mock('@descope/web-js-sdk');
jest.mock('@descope/outbound-applications-widget', () =>
  jest.fn(() => document.createElement('descope-outbound-applications-widget'))
);

describe('OutboundApplicationsComponent', () => {
  let component: OutboundApplicationsComponent;
  let fixture: ComponentFixture<OutboundApplicationsComponent>;

  const renderWidget = async (tenant?: string): Promise<Element> => {
    component.widgetId = 'widget-1';
    component.tenant = tenant;
    fixture.detectChanges();
    // the widget is lazy loaded
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();

    const widget = fixture.nativeElement.querySelector(
      'descope-outbound-applications-widget'
    );
    expect(widget).not.toBeNull();
    return widget;
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: DescopeAuthConfig, useValue: { projectId: 'someProject' } }
      ]
    });

    fixture = TestBed.createComponent(OutboundApplicationsComponent);
    component = fixture.componentInstance;
  });

  it('should omit the tenant attribute when tenant is not provided', async () => {
    const widget = await renderWidget();

    expect(widget.getAttribute('project-id')).toBe('someProject');
    expect(widget.getAttribute('widget-id')).toBe('widget-1');
    expect(widget.hasAttribute('tenant')).toBe(false);
  });

  it('should set the tenant attribute when tenant is provided', async () => {
    const widget = await renderWidget('tenant-1');

    expect(widget.getAttribute('tenant')).toBe('tenant-1');
  });

  it('should remove the tenant attribute when tenant is cleared', async () => {
    const widget = await renderWidget('tenant-1');

    component.tenant = undefined;
    component.ngOnChanges();

    expect(widget.hasAttribute('tenant')).toBe(false);
  });

  it('should emit ready event when web component dispatches ready', async () => {
    const readySpy = jest.fn();
    component.ready.subscribe(readySpy);

    const widget = await renderWidget();
    widget.dispatchEvent(new CustomEvent('ready'));

    expect(readySpy).toHaveBeenCalledTimes(1);
  });

  it('should send load error details only to the logger', async () => {
    const error = new Error('load failed');
    (OutboundApplicationsWidget as unknown as jest.Mock).mockImplementationOnce(
      () => {
        throw error;
      }
    );
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
    component.logger = { error: jest.fn() };

    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve));

    expect(component.logger.error).toHaveBeenCalledWith(
      expect.any(String),
      error
    );
    expect(consoleSpy).toHaveBeenCalledTimes(1);
    expect(consoleSpy).not.toHaveBeenCalledWith(expect.anything(), error);
    consoleSpy.mockRestore();
  });
});
