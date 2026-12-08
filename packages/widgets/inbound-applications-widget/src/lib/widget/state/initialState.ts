import { State } from './types';

export const initialState: State = {
  consentsList: {
    data: [],
    loading: false,
    error: null,
  },
  selectedConsentsIds: [],
};
