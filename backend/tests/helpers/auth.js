/**
 * Auth helpers for integration tests.
 *
 * signIn() registers a user via the API and returns a supertest agent
 * with the cookie already set, plus the user document. Use it in any
 * suite that needs an authenticated request.
 */
import supertest from 'supertest';
import app from '../../src/app.js';

/* The storefront origin (fixed by tests/globalSetup.js). Real browsers
   send it on every POST/PATCH/DELETE; the CSRF check (Phase 12c) rejects
   cookie-carrying writes without it. supertest is not a browser, so the
   helper agents send it by default — just as the shop's pages would. */
export const STOREFRONT_ORIGIN = 'http://localhost:5173';

/** An agent that behaves like a browser tab on the storefront. */
export const browserAgent = () => supertest.agent(app).set('Origin', STOREFRONT_ORIGIN);

/**
 * Creates a fresh supertest agent, registers a user, and returns
 * { agent, user, token }. The agent has the auth cookie set.
 */
export async function signIn({ name, email, password, phone } = {}) {
  const agent = browserAgent();

  const res = await agent
    .post('/api/auth/register')
    .send({
      name: name ?? 'Test User',
      email: email ?? `auto${Date.now()}@test.com`,
      password: password ?? 'TestPass123',
      phone: phone ?? '9000000000',
    });

  if (res.status !== 201) {
    throw new Error(`signIn failed: ${res.status} ${JSON.stringify(res.body)}`);
  }

  return {
    agent,
    user: res.body.data.user,
  };
}

/**
 * Creates an admin user via direct model insert (register forces
 * role:'customer'), then signs in via the API to get the cookie.
 */
export async function signInAdmin(User, overrides = {}) {
  const email = overrides.email ?? `admin${Date.now()}@test.com`;
  const password = overrides.password ?? 'AdminPass123';

  await User.create({
    name: overrides.name ?? 'Admin User',
    email,
    password,
    phone: overrides.phone ?? '9000000001',
    role: 'admin',
    addresses: [
      {
        label: 'Office',
        fullName: 'Admin User',
        phone: '9000000001',
        line1: '1 Admin St',
        city: 'Delhi',
        state: 'Delhi',
        pincode: '110001',
        country: 'India',
        isDefault: true,
      },
    ],
  });

  const agent = browserAgent();
  const res = await agent
    .post('/api/auth/login')
    .send({ email, password });

  if (res.status !== 200) {
    throw new Error(`signInAdmin failed: ${res.status} ${JSON.stringify(res.body)}`);
  }

  return {
    agent,
    user: res.body.data.user,
  };
}

/** Bare (unauthenticated) supertest agent for the app. */
export function anonAgent() {
  return browserAgent();
}
