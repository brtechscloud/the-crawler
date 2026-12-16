import { getAgentByName } from 'agents'
import { base64url, jwtVerify, SignJWT } from 'jose'

const pending = '__Host-crawler-oauth'
const session = '__Host-crawler-session'
const loginSeconds = 600
const sessionSeconds = 8 * 3600
const encoder = new TextEncoder()
const random = () => base64url.encode(crypto.getRandomValues(new Uint8Array(32)))
const hash = async (value: string) =>
  new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value)))

function reply(status: number, text: string | null, location?: string) {
  const headers = new Headers({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' })
  if (location) headers.set('Location', location)
  return new Response(text, { status, headers })
}

function cookie(response: Response, name: string, value = '', ttl = 0) {
  response.headers.append(
    'Set-Cookie',
    `${name}=${value}; Path=/; Max-Age=${ttl}; SameSite=Lax; Secure; HttpOnly`,
  )
  return response
}

async function read(request: Request, name: string, key: CryptoKey) {
  const token = request.headers
    .get('Cookie')
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(name + '='))
    ?.slice(name.length + 1)
  if (!token) return
  try {
    const { payload } = await jwtVerify(token, key, {
      algorithms: ['HS256'],
      audience: name,
      requiredClaims: ['exp'],
    })
    return payload
  } catch {
    return undefined
  }
}

// Include only the upstream stage and HTTP status in public errors.
class GitHubError extends Error {}

// Use the token for a single identity lookup. No GitHub credentials enter a session.
async function owner(env: Env, code: string, verifier: string, callback: string) {
  const exchange = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    redirect: 'manual',
    signal: AbortSignal.timeout(10000),
    headers: {
      Accept: 'application/json',
      'User-Agent': 'The-Crawler',
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      client_id: env.GITHUB_CLIENT_ID,
      client_secret: env.GITHUB_CLIENT_SECRET,
      redirect_uri: callback,
      code,
      code_verifier: verifier,
    }).toString(),
  })
  if (!exchange.ok) throw new GitHubError('Token exchange failed (' + exchange.status + ').')
  const { access_token } = await exchange.json<{ access_token?: string }>()
  if (!access_token) throw new GitHubError('GitHub did not issue a token.')
  const user = await fetch('https://api.github.com/user', {
    redirect: 'manual',
    signal: AbortSignal.timeout(10000),
    headers: {
      Authorization: 'Bearer ' + access_token,
      'User-Agent': 'The-Crawler',
      Accept: 'application/vnd.github+json',
    },
  })
  if (!user.ok) throw new GitHubError('Identity lookup failed (' + user.status + ').')
  const { id } = await user.json<{ id: number }>()
  return Number.isSafeInteger(id) && String(id) === env.GITHUB_OWNER_ID
}

export async function authorize(request: Request, env: Env): Promise<Response | { sessionId: string }> {
  const { origin, pathname, searchParams } = new URL(request.url)
  if (
    origin !== 'https://' + env.LIVE_HOST ||
    !env.GITHUB_CLIENT_ID ||
    !env.GITHUB_CLIENT_SECRET ||
    !env.GITHUB_OWNER_ID
  )
    return reply(403, 'Private workspace unavailable')
  const upgrade = request.headers.has('Upgrade')
  if ((upgrade || request.method !== 'GET') && request.headers.get('Origin') !== origin)
    return reply(403, 'Forbidden')

  // Bind signatures to this application and host. Each cookie has a distinct JWT audience.
  const material = await hash(
    ['the-crawler:github:v1', origin, env.GITHUB_CLIENT_ID, env.GITHUB_CLIENT_SECRET].join('\n'),
  )
  const key = await crypto.subtle.importKey('raw', material, { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
    'verify',
  ])
  const callback = origin + '/live/callback'
  if (pathname === '/live/login' && !upgrade && request.method === 'GET') {
    const verifier = random()
    const state = random()
    const params = new URLSearchParams({
      client_id: env.GITHUB_CLIENT_ID,
      redirect_uri: callback,
      state,
      code_challenge: base64url.encode(await hash(verifier)),
      code_challenge_method: 'S256',
      scope: '',
    })
    const token = await new SignJWT({ state, verifier })
      .setProtectedHeader({ alg: 'HS256' })
      .setAudience(pending)
      .setExpirationTime(loginSeconds + 's')
      .sign(key)
    return cookie(
      reply(303, null, 'https://github.com/login/oauth/authorize?' + params),
      pending,
      token,
      loginSeconds,
    )
  }
  if (pathname === '/live/callback' && !upgrade && request.method === 'GET') {
    const saved = await read(request, pending, key)
    const code = searchParams.get('code')
    if (
      !code ||
      !saved ||
      !saved.state ||
      saved.state !== searchParams.get('state') ||
      typeof saved.verifier !== 'string'
    )
      return cookie(reply(403, 'Invalid or expired sign-in. Return to /live to retry.'), pending)
    try {
      if (!(await owner(env, code, saved.verifier, callback)))
        return cookie(reply(403, 'Only the owner can access this workspace.'), pending)
    } catch (error) {
      const message = error instanceof GitHubError ? error.message : 'GitHub sign-in unavailable.'
      return cookie(reply(502, message + ' Return to /live to retry.'), pending)
    }
    const expires = Math.floor(Date.now() / 1000) + sessionSeconds
    const agent = await getAgentByName(env.CrawlerAgent, 'main')
    const id = await agent.startSession(expires)
    const token = await new SignJWT()
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(env.GITHUB_OWNER_ID)
      .setAudience(session)
      .setJti(id)
      .setExpirationTime(expires)
      .sign(key)
    return cookie(cookie(reply(303, null, '/live'), pending), session, token, sessionSeconds)
  }
  const claims = await read(request, session, key)
  const id = claims?.sub === env.GITHUB_OWNER_ID ? claims.jti : undefined
  if (pathname === '/live/logout') {
    if (request.method !== 'POST') return reply(405, 'Use POST to sign out')
    if (id) {
      const agent = await getAgentByName(env.CrawlerAgent, 'main')
      await agent.revokeSession(id)
    }
    return cookie(cookie(reply(303, null, '/'), session), pending)
  }
  if (id) return { sessionId: id }
  if (!upgrade && request.method === 'GET' && (pathname === '/live' || pathname === '/live/'))
    return reply(303, null, '/live/login')
  return reply(401, 'Sign in at /live')
}
