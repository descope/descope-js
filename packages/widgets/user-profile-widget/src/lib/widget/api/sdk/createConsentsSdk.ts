import { apiPaths } from '../apiPaths';
import { HttpClient } from '../types';
import { withErrorHandler } from './helpers';
import { consents } from './consentsMocks';

export const CONSENTS_SEARCH_LIMIT = 1000;

export const createConsentsSdk = ({
  httpClient,
  mock,
}: {
  httpClient: HttpClient;
  mock: boolean;
}) => {
  const searchConsents = async () => {
    if (mock) {
      return consents.searchConsents();
    }
    const res = await httpClient.post(apiPaths.consents.search, {
      limit: CONSENTS_SEARCH_LIMIT,
    });

    await withErrorHandler(res);

    return res.json();
  };

  return {
    searchConsents,
  };
};
