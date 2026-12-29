import { withErrorHandler } from '../src/lib/widget/api/sdk/helpers';

const failedResponse = (status: number, body: object) =>
  ({
    ok: false,
    status,
    statusText: 'failed',
    text: async () => JSON.stringify(body),
  }) as unknown as Response;

describe('withErrorHandler', () => {
  it('puts the response status in the error code and keeps the message', async () => {
    let thrown: Error & { code?: string };
    try {
      await withErrorHandler(
        failedResponse(401, {
          errorDescription: 'Invalid token',
          errorMessage: 'expired',
        }),
      );
    } catch (e) {
      thrown = e;
    }

    expect(thrown.code).toBe('401');
    expect(thrown.message).toBe('Invalid token: expired');
  });
});
