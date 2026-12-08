export default `
<descope-container data-editor-type="container" direction="column" id="ROOT" space-between="md" st-horizontal-padding="1rem" st-vertical-padding="1rem" st-align-items="safe center" st-justify-content="safe center" st-host-width="100%" st-gap="1rem">
  <descope-container data-editor-type="container" direction="row" id="headerContainer" st-horizontal-padding="0rem" st-vertical-padding="0rem" st-align-items="center" st-justify-content="space-between" st-background-color="#ffffff00" st-host-width="100%" st-gap="0rem">
    <descope-text mode="primary" variant="subtitle1" id="title">Connected applications</descope-text>
  </descope-container>
  <descope-inbound-apps data-id="consents-list" revoke-flow-id="inbound-apps-revoke-consent" size="sm" style="width:100%"></descope-inbound-apps>
</descope-container>
`;
