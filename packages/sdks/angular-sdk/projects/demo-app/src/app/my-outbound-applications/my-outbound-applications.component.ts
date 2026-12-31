import { Component, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { environment } from '../../environments/environment';
import { Router } from '@angular/router';
import { DescopeAuthModule } from '../../../../angular-sdk/src/lib/descope-auth.module';

@Component({
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  selector: 'app-my-outbound-applications',
  templateUrl: './my-outbound-applications.component.html',
  styleUrls: ['./my-outbound-applications.scss'],
  standalone: true,
  imports: [DescopeAuthModule]
})
export class MyOutboundApplicationsComponent {
  theme = (environment.descopeTheme as 'light' | 'dark' | 'os') ?? 'os';
  debugMode = environment.descopeDebugMode ?? false;

  constructor(private router: Router) {}
}
