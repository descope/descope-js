import { start } from '@fingerprint/agent';
import { mockFingerprint } from './mocks';
import {
  FP_STORAGE_KEY,
  VISITOR_REQUEST_ID_PARAM,
  VISITOR_SESSION_ID_PARAM,
} from '../src/enhancers/withFingerprint/constants';
import {
  clearFingerprintData,
  ensureFingerprintIds,
  getFingerprintData,
} from '../src/enhancers/withFingerprint/helpers';

jest.mock('@fingerprint/agent', () => ({
  start: jest.fn().mockReturnValue({
    get: jest.fn().mockImplementation(async (data) => {
      return { ...data, event_id: 'remote-request-id' };
    }),
  }),
}));

describe('fingerprintUtils', () => {
  afterEach(() => {
    window.location.search = '';
  });

  it('should not trigger FP load if it is already exist and not expired', async () => {
    // set local storage FP to one second from now
    localStorage.setItem(
      FP_STORAGE_KEY,
      JSON.stringify({
        value: mockFingerprint,
        expiry: new Date().getTime() + 1000,
      }),
    );

    await ensureFingerprintIds('123');

    expect(start).not.toBeCalled();

    // ensure FP data
    const requestId = getFingerprintData()[VISITOR_REQUEST_ID_PARAM];
    expect(requestId).toEqual('local-request-id');
    const sessionId = getFingerprintData()[VISITOR_SESSION_ID_PARAM];
    expect(sessionId).toEqual('local-session-id');
  });

  it('should trigger FP if it is already exist but expired', async () => {
    localStorage.setItem(
      FP_STORAGE_KEY,
      JSON.stringify({
        value: mockFingerprint,
        expiry: new Date().getTime() - 1000,
      }),
    );

    await ensureFingerprintIds('123');

    expect(start).toBeCalled();
    // ensure FP data
    const requestId = getFingerprintData()[VISITOR_REQUEST_ID_PARAM];
    expect(requestId).toEqual('remote-request-id');
    const sessionId = getFingerprintData()[VISITOR_SESSION_ID_PARAM];
    expect(sessionId).toBeTruthy();
  });

  it('should trigger FP if it does not exist', async () => {
    localStorage.removeItem(FP_STORAGE_KEY);

    await ensureFingerprintIds('123');

    expect(start).toBeCalled();
    // ensure FP data
    const requestId = getFingerprintData()[VISITOR_REQUEST_ID_PARAM];
    expect(requestId).toEqual('remote-request-id');
    const sessionId = getFingerprintData()[VISITOR_SESSION_ID_PARAM];
    expect(sessionId).toBeTruthy();
  });

  it('should point the agent at the Descope proxy worker route', async () => {
    localStorage.removeItem(FP_STORAGE_KEY);
    (start as jest.Mock).mockClear();

    await ensureFingerprintIds('123', 'https://api.example.com');

    expect(start).toBeCalledWith({
      apiKey: '123',
      endpoints: 'https://api.example.com/fXj8gt3x8VulJBna/',
    });
  });

  it('should return fingerprint even if expired', async () => {
    localStorage.setItem(
      FP_STORAGE_KEY,
      JSON.stringify({
        value: mockFingerprint,
        expiry: new Date().getTime() - 1000,
      }),
    );

    const requestId = getFingerprintData()[VISITOR_REQUEST_ID_PARAM];
    expect(requestId).toEqual('local-request-id');
    const sessionId = getFingerprintData()[VISITOR_SESSION_ID_PARAM];
    expect(sessionId).toEqual('local-session-id');
  });

  it('should return null when no fingerprint data available', async () => {
    localStorage.removeItem(FP_STORAGE_KEY);
    expect(getFingerprintData()).toBeNull();
  });

  it('should clean fingerprint data', async () => {
    // set local storage FP to one second from now
    localStorage.setItem(
      FP_STORAGE_KEY,
      JSON.stringify({
        value: mockFingerprint,
        expiry: new Date().getTime() + 1000,
      }),
    );

    clearFingerprintData();
    expect(localStorage.getItem(FP_STORAGE_KEY)).toBeNull();
  });
});
