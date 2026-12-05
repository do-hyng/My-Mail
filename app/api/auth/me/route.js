import { authRequest } from '../../../../lib/auth.js';

export const runtime = 'nodejs';

export function GET(request) {
  return authRequest('me', request);
}
