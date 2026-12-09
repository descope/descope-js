import { Sdk } from '../api/sdk';
import { InboundAppConsent } from '../api/types';

export type State = {
  consentsList: {
    data: InboundAppConsent[];
    total?: number;
    loading: boolean;
    error: unknown;
  };
};

export type ThunkConfigExtraApi = { extra: { api: Sdk } };
