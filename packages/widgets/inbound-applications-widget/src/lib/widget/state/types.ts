import { ActionReducerMapBuilder } from '@reduxjs/toolkit';
import { Sdk } from '../api/sdk';
import { InboundAppConsent } from '../api/types';

export type State = {
  consentsList: {
    data: InboundAppConsent[];
    loading: boolean;
    error: unknown;
  };
  selectedConsentsIds: string[];
};

type First<T extends any[]> = T extends [infer U, ...any[]] ? U : never;

export type FirstParameter<T extends (...args: any[]) => any> = First<
  Parameters<T>
>;

export type ThunkConfigExtraApi = { extra: { api: Sdk } };

export type Builder = ActionReducerMapBuilder<State>;
