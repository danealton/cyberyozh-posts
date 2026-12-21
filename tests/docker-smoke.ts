/**
 * The smoke test of the image (NFR-03): `npm run smoke:docker`.
 *
 * Builds the image without build arguments, as a reviewer would, against the
 * live API. Then runs a container on a free local port and checks that it runs
 * as a non-root user, becomes healthy and serves the three pages with their
 * content and their static files. The container is removed in any case,
 * Ctrl+C included. Two runs at once remove each other's container.
 */
import { spawnSync } from 'node:child_process';
import { setImmediate, setTimeout as sleep } from 'node:timers/promises';

const IMAGE = 'cyberyozh-posts-smoke';
/** A fixed name: a container of an interrupted run is found and removed. */
const CONTAINER = 'cyberyozh-posts-smoke';
const HEALTHY_WITHIN_MS = 60_000;
const REQUEST_TIMEOUT_MS = 10_000;
/** A page and a part of its HTML that only a page with the data has. */
const PAGES = [
  ['/', 'href="/post-1"'],
  ['/post-1', 'href="/post-1-comments"'],
  ['/post-1-comments', 'name="email"'],
];

// Ctrl+C stops docker and the requests; the container is removed before the
// script exits.
const interruption = new AbortController();
process.on('SIGINT', () => interruption.abort());

/**
 * A synchronous call blocks the event loop, so the handler of a Ctrl+C that
 * also stopped docker runs only after one turn of it.
 */
async function stopIfInterrupted() {
  await setImmediate();
  if (interruption.signal.aborted) throw new Error('Interrupted');
}

async function docker(args: string[], { log = false } = {}) {
  const result = spawnSync('docker', args, {
    encoding: 'utf8',
    stdio: ['ignore', log ? 'inherit' : 'pipe', log ? 'inherit' : 'pipe'],
  });
  await stopIfInterrupted();
  if (result.status !== 0) {
    throw new Error(`docker ${args.join(' ')} failed\n${result.stderr ?? ''}`);
  }
  return (result.stdout ?? '').trim();
}

function removeContainer() {
  spawnSync('docker', ['rm', '--force', CONTAINER], { stdio: 'ignore' });
}

async function waitUntilHealthy() {
  const deadline = Date.now() + HEALTHY_WITHIN_MS;
  for (;;) {
    const [state, health] = (
      await docker([
        'inspect',
        '--format',
        '{{.State.Status}} {{.State.Health.Status}}',
        CONTAINER,
      ])
    ).split(' ');
    if (health === 'healthy') return;
    if (state !== 'running' || health === 'unhealthy') {
      throw new Error(`The container is ${state}, ${health}`);
    }
    if (Date.now() > deadline) throw new Error(`The container is ${health}`);
    await sleep(1000);
    await stopIfInterrupted();
  }
}

async function get(url: string) {
  try {
    const response = await fetch(url, {
      signal: AbortSignal.any([
        interruption.signal,
        AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      ]),
    });
    return { status: response.status, body: await response.text() };
  } catch (error) {
    await stopIfInterrupted();
    // A network error of fetch keeps the reason in `cause`.
    throw new Error(`${url}: ${error}`, { cause: error });
  }
}

let started = false;
removeContainer();
try {
  await stopIfInterrupted();
  await docker(['build', '--tag', IMAGE, '.'], { log: true });
  await docker([
    'run',
    '--detach',
    '--name',
    CONTAINER,
    '--publish',
    '127.0.0.1::3000',
    IMAGE,
  ]);
  started = true;

  const user = await docker(['exec', CONTAINER, 'id', '-u']);
  if (user === '0') throw new Error('The container runs as root');

  await waitUntilHealthy();

  const origin = `http://${await docker(['port', CONTAINER, '3000/tcp'])}`;
  const pages = [];
  for (const [path, content] of PAGES) {
    const { status, body } = await get(`${origin}${path}`);
    if (status !== 200 || !body.includes(content)) {
      throw new Error(`${path}: status ${status}, without ${content}`);
    }
    pages.push(body);
  }
  // Without the static files the pages render, but have no styles and no JS.
  // An attribute only: the inline RSC payload holds escaped paths too.
  const asset = pages[0]?.match(/(?:href|src)="(\/_next\/static\/[^"]+)"/)?.[1];
  if (!asset) throw new Error('/: no static file in the HTML');
  const { status } = await get(`${origin}${asset}`);
  if (status !== 200) throw new Error(`${asset}: status ${status}`);

  console.log(`OK: user ${user}, healthy, ${PAGES.length} pages, ${asset}`);
} catch (error) {
  const interrupted = interruption.signal.aborted;
  if (started && !interrupted) {
    spawnSync('docker', ['logs', CONTAINER], { stdio: 'inherit' });
  }
  console.error(error instanceof Error ? error.message : error);
  if (error instanceof Error && error.cause) console.error(error.cause);
  process.exitCode = interrupted ? 130 : 1;
} finally {
  removeContainer();
}
