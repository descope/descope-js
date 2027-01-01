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
  const searchConsents = async (locale?: string) => {
    if (mock) {
      return consents.searchConsents();
    }
    // the backend translates app names and scope descriptions by this header.
    // `_` and other unusual characters would make the browser ask CORS for the
    // header, which the backend does not allow, and the request would fail
    const language = locale?.replace(/_/g, '-') ?? '';
    const res = await httpClient.post(
      apiPaths.consents.search,
      { limit: CONSENTS_SEARCH_LIMIT },
      /^[a-z0-9-]{1,128}$/i.test(language)
        ? { headers: { 'Accept-Language': language } }
        : undefined,
    );

    await withErrorHandler(res);

    return res.json();
  };

  return {
    searchConsents,
  };
};
