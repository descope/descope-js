import { apiPaths } from '../apiPaths';
import { HttpClient } from '../types';
import { withErrorHandler } from './helpers';
import { consents } from './mocks';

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
    const res = await httpClient.post(apiPaths.consents.search, {});

    await withErrorHandler(res);

    return res.json();
  };

  return {
    searchConsents,
  };
};
