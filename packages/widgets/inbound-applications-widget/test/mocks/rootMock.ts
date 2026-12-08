export default `
<descope-container data-editor-type="container" direction="column" id="ROOT" space-between="md" st-horizontal-padding="1rem" st-vertical-padding="1rem" st-align-items="safe center" st-justify-content="safe center" st-host-width="100%" st-gap="1rem">
  <descope-container data-editor-type="container" direction="row" id="headerContainer" st-horizontal-padding="0rem" st-vertical-padding="0rem" st-align-items="center" st-justify-content="space-between" st-background-color="#ffffff00" st-host-width="100%" st-gap="0rem">
    <descope-text mode="primary" variant="subtitle1" id="title">Connected applications</descope-text>
    <descope-button data-id="revoke-consent" data-testid="revoke-consent-trigger" flow-id="inbound-apps-revoke-consent" data-type="button" formNoValidate="false" full-width="false" id="revokeConsent" shape="" size="sm" variant="outline" mode="error" square="false">Revoke</descope-button>
  </descope-container>
  <descope-grid bordered="true" data-id="consents-table" size="sm" st-host-height="300px" style="width:100%">
    <descope-grid-selection-column auto-width="true" frozen="true"></descope-grid-selection-column>
    <descope-grid-text-column header="Application" path="appName" resizable="true"></descope-grid-text-column>
    <descope-grid-custom-column header="Status" path="status" resizable="true">
      <descope-badge bordered="true" data-pattern="^active$" mode="primary" size="xs" st-text-transform="capitalize"></descope-badge>
      <descope-badge bordered="true" data-pattern="^expired$" mode="default" size="xs" st-text-transform="capitalize"></descope-badge>
      <descope-badge bordered="true" data-pattern="^blocked$" mode="error" size="xs" st-text-transform="capitalize"></descope-badge>
    </descope-grid-custom-column>
    <descope-grid-text-column header="Permissions" path="scopesDescription" resizable="true"></descope-grid-text-column>
    <descope-grid-text-column header="Granted" path="createdTimeFormatted" resizable="true"></descope-grid-text-column>
    <descope-grid-text-column header="Last Updated" path="modifiedTimeFormatted" resizable="true"></descope-grid-text-column>
    <descope-grid-text-column header="Expires" path="expireTimeFormatted" resizable="true"></descope-grid-text-column>
  </descope-grid>
</descope-container>
`;
