import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { AppError } from '../../../src/common/errors/app-error.js';
import { signAccessToken } from '../../../src/common/security/access-token.js';
import {
  signStepUpToken,
  StepUpScope,
  verifyStepUpToken,
} from '../../../src/common/security/step-up-token.js';

const input = {
  userId: randomUUID(),
  sessionId: randomUUID(),
  scope: StepUpScope.AccountDelete,
};
const now = new Date('2026-12-14T03:00:00Z');
const seconds = (n: number) => new Date(now.getTime() + n * 1000);

async function expectStepUpInvalid(promise: Promise<unknown>) {
  const error: unknown = await promise.catch((e: unknown) => e);
  expect(error).toBeInstanceOf(AppError);
  expect(error).toMatchObject({ code: 'STEP_UP_INVALID', status: 403 });
}

describe('step-up token', () => {
  it('round-trips user, session and scope, with a unique jti and a 5-minute lifetime', async () => {
    const first = await signStepUpToken(input, now);
    const second = await signStepUpToken(input, now);
    expect(first.expiresAt).toEqual(seconds(300));

    const claims = await verifyStepUpToken(first.token, seconds(299));
    expect(claims).toMatchObject({ ...input, expiresAt: seconds(300) });
    const secondClaims = await verifyStepUpToken(second.token, now);
    expect(secondClaims.jti).not.toBe(claims.jti);
  });

  it('rejects an expired token', async () => {
    const { token } = await signStepUpToken(input, now);
    await expectStepUpInvalid(verifyStepUpToken(token, seconds(301)));
  });

  it('never accepts an access token as a step-up token', async () => {
    const { token } = await signAccessToken(input, now);
    await expectStepUpInvalid(verifyStepUpToken(token, now));
  });

  it('rejects garbage input', async () => {
    await expectStepUpInvalid(verifyStepUpToken('garbage', now));
  });
});
