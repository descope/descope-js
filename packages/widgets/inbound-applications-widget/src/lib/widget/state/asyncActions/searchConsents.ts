/* eslint-disable no-param-reassign */
/* eslint-disable @typescript-eslint/no-shadow */
import { createAsyncThunk } from '@reduxjs/toolkit';
import { State, ThunkConfigExtraApi } from '../types';
import { buildAsyncReducer, withRequestStatus } from './helpers';

const action = createAsyncThunk<any, void, ThunkConfigExtraApi>(
  'consents/search',
  (arg, { extra: { api } }) => api.consents.searchConsents(),
);

const reducer = buildAsyncReducer(action)(
  {
    onFulfilled: (state, action) => {
      state.consentsList.data = action.payload?.consents || [];
      state.consentsList.total = action.payload?.total;
    },
  },
  withRequestStatus((state: State) => state.consentsList),
);

export const searchConsents = { action, reducer };
