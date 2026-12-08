import { ComponentFixture, TestBed } from '@angular/core/testing';
import { InboundApplicationsComponent } from './inbound-applications.component';
import createSdk from '@descope/web-js-sdk';
import { DescopeAuthConfig } from '../../types/types';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import mocked = jest.mocked;

jest.mock('@descope/web-js-sdk');
jest.mock('@descope/inbound-applications-widget', () => {
  return jest.fn(() => {
    return document.createElement('descope-inbound-applications-widget');
  });
});

describe('InboundApplicationsComponent', () => {
  let component: InboundApplicationsComponent;
  let fixture: ComponentFixture<InboundApplicationsComponent>;
  const mockConfig: DescopeAuthConfig = {
    projectId: 'someProject'
  };

  const findWidget = () =>
    (fixture.nativeElement as HTMLElement).querySelector(
      'descope-inbound-applications-widget'
    )!;

  beforeEach(async () => {
    mocked(createSdk).mockReturnValue({
      httpClient: { hooks: { afterRequest: jest.fn() } }
    } as any);

    TestBed.configureTestingModule({
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
      providers: [
        DescopeAuthConfig,
        { provide: DescopeAuthConfig, useValue: mockConfig }
      ]
    });

    fixture = TestBed.createComponent(InboundApplicationsComponent);
    component = fixture.componentInstance;
    component.projectId = '123';
    component.widgetId = 'widget-1';
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('should set attributes based on inputs', () => {
    expect(findWidget().getAttribute('project-id')).toStrictEqual('123');
    expect(findWidget().getAttribute('widget-id')).toStrictEqual('widget-1');
  });

  it('should emit ready event when web component dispatches ready', () => {
    const readySpy = jest.fn();
    component.ready.subscribe(readySpy);

    findWidget().dispatchEvent(new CustomEvent('ready'));

    expect(readySpy).toHaveBeenCalledTimes(1);
  });

  it('should emit revoke event with the app id', () => {
    const revokeSpy = jest.fn();
    component.revoke.subscribe(revokeSpy);

    findWidget().dispatchEvent(
      new CustomEvent('revoke', { detail: { appId: 'app-1' } })
    );

    expect(revokeSpy).toHaveBeenCalledWith(
      expect.objectContaining({ detail: { appId: 'app-1' } })
    );
  });
});
