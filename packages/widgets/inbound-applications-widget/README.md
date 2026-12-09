# @descope/inbound-applications-widget

Lets a signed-in user see the inbound applications (third-party OAuth apps, agentic or not) they consented to, across all their tenants and including consents not tied to a tenant, and revoke that consent.

## Setup

### Create an `.env` file

In the widget package create an `.env` file which includes;

```
DESCOPE_BASE_URL=   # env base url
DESCOPE_PROJECT_ID= # project ID
DESCOPE_WIDGET_ID=  # default: inbound-applications-widget
DEBUG_MODE=         # "true" / "false", default: "false"
DESCOPE_THEME=      # "light" / "dark" / "os", default: "light"
```

### Example

```
// replace x.x.x with the latest release of the widget: https://www.npmjs.com/package/@descope/inbound-applications-widget
<script src="https://descopecdn.com/npm/@descope/inbound-applications-widget@x.x.x/dist/index.js"></script>
<descope-inbound-applications-widget
  base-url="<DESCOPE_BASE_URL>"
  project-id="<DESCOPE_PROJECT_ID>"
  debug="<DEBUG_MODE>"
  theme="<DESCOPE_THEME>"
  widget-id="<DESCOPE_WIDGET_ID>"
></descope-inbound-applications-widget>

<script>
  const descopeWidgetEle = document.getElementsByTagName('descope-inbound-applications-widget')[0];
  descopeWidgetEle.addEventListener('revoke', (e) => console.log('revoked', e.detail.appId));
</script>
```

### Events

- `ready` - the widget rendered its consents
- `error` - the widget failed to initialize
- `revoke` - a consent was revoked, `detail.appId` is the inbound application id

### Authenticate

In order to work with the widget, you must be logged in.
The listed consents are all of the session user's consents: those in every tenant the user belongs to, plus consents not tied to a tenant.

### Start the widget

run `npm start` to start the widget.
