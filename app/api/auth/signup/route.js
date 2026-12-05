import { authRequest } from '../../../../lib/auth.js';

export const runtime = 'nodejs';

export function POST(request) {
  return authRequest('signup', request);
}
