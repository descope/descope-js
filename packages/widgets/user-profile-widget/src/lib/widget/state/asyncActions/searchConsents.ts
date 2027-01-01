/* eslint-disable no-param-reassign */
/* eslint-disable @typescript-eslint/no-shadow */
import { createAsyncThunk } from '@reduxjs/toolkit';
import { State, ThunkConfigExtraApi } from '../types';
import { CONSENTS_SEARCH_LIMIT } from '../../api/sdk/createConsentsSdk';
import {
  buildAsyncReducer,
  withNotifications,
  withRequestStatus,
} from './helpers';

const action = createAsyncThunk<any, string, ThunkConfigExtraApi>(
  'consents/search',
  (locale, { extra: { api } }) => api.consents.searchConsents(locale),
);

const reducer = buildAsyncReducer(action)(
  {
    onFulfilled: (state, action) => {
      state.consentsList.data = action.payload?.consents || [];
      state.consentsList.total = action.payload?.total;
    },
  },
  withRequestStatus((state: State) => state.consentsList),
  withNotifications({
    getErrorMsg: () => 'Failed to load connected apps',
    getSuccessMsg: (action) =>
      (action?.payload?.total ?? 0) > (action?.payload?.consents?.length ?? 0)
        ? `Showing the first ${CONSENTS_SEARCH_LIMIT} connected applications`
        : '',
  }),
);

export const searchConsents = { action, reducer };
