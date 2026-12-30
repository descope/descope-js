export function getUrlParam(paramName: string) {
  const urlParams = new URLSearchParams(window.location.search);

  return urlParams.get(paramName);
}

// descope-wc's url param for a flow execution sent away and back, e.g. by a
// magic link: `<flowId>|#|<executionId>_<stepId>`
const URL_RUN_IDS_PARAM_NAME = 'descope-login-flow';
const EXECUTION_FLOW_ID_SEPARATOR = '|#|';

/**
 * The id of the flow whose execution the page url resumes, if any.
 */
export function getUrlResumedFlowId(): string | undefined {
  const runIds = getUrlParam(URL_RUN_IDS_PARAM_NAME);
  const separatorIndex = runIds?.indexOf(EXECUTION_FLOW_ID_SEPARATOR) ?? -1;
  return separatorIndex > 0 ? runIds.slice(0, separatorIndex) : undefined;
}

export function resetUrlParam(paramName: string) {
  if (window.history.replaceState && getUrlParam(paramName)) {
    const newUrl = new URL(window.location.href);
    const search = new URLSearchParams(newUrl.search);
    search.delete(paramName);
    newUrl.search = search.toString();
    window.history.replaceState({}, '', newUrl.toString());
  }
}
