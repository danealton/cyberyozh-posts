/**
 * Local stand-in for JSONPlaceholder, used by the e2e build and tests.
 * Start it with `npm run stub`; the port comes from `PORT`, 3101 by default.
 *
 * The data is generated: 100 posts with 5 comments each. Like the real API,
 * the stub does not store submitted comments.
 *
 * Control API:
 * - `POST /__stub/faults` with `{ url, method?, status?, delayMs?, times? }`
 *   changes the responses to one request. `url` is the exact path with the
 *   query, `method` is `GET` by default. Without `status` the response is
 *   normal, only delayed. Without `times` the fault stays until a reset.
 *   A new fault replaces the previous one for the same request.
 * - `GET /__stub/requests` returns the number of requests since the last reset,
 *   for example `{ "GET /posts/1": 2 }`.
 * - `DELETE /__stub` removes all faults and resets the counters.
 */
import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from 'node:http';
import { setTimeout as sleep } from 'node:timers/promises';

type Fault = { status?: number; delayMs?: number; times?: number };

const posts = Array.from({ length: 100 }, (_, index) => {
  const id = index + 1;
  return {
    userId: Math.ceil(id / 10),
    id,
    title: `Title of post ${id}`,
    body: [
      `First line of post ${id}, long enough to be shortened on a card.`,
      `Second line of post ${id}, visible only on the page of the post.`,
      `Last line of post ${id}.`,
    ].join('\n'),
  };
});

function commentsOf(postId: number) {
  return Array.from({ length: 5 }, (_, index) => {
    const id = (postId - 1) * 5 + index + 1;
    return {
      postId,
      id,
      name: `Name of comment ${id}`,
      email: `author${id}@example.com`,
      body: `First line of comment ${id}.\nSecond line of comment ${id}.`,
    };
  });
}

async function readJson(request: IncomingMessage) {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk);
  return JSON.parse(Buffer.concat(chunks).toString());
}

function send(
  response: ServerResponse,
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
) {
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    ...headers,
  });
  response.end(JSON.stringify(body));
}

async function sendApiResponse(
  request: IncomingMessage,
  response: ServerResponse,
  url: URL,
) {
  const [, resource, id, nested, ...rest] = url.pathname.split('/');
  if (resource !== 'posts' || rest.length > 0) return send(response, 404, {});

  if (id === undefined && request.method === 'GET') {
    const limit = url.searchParams.get('_limit');
    if (limit === null) return send(response, 200, posts);
    const start = Number(url.searchParams.get('_start'));
    return send(response, 200, posts.slice(start, start + Number(limit)), {
      'x-total-count': String(posts.length),
    });
  }

  const post = posts.find((item) => String(item.id) === id);
  if (nested === undefined && request.method === 'GET') {
    return post ? send(response, 200, post) : send(response, 404, {});
  }
  if (nested === 'comments' && request.method === 'GET') {
    return send(response, 200, post ? commentsOf(post.id) : []);
  }
  if (nested === 'comments' && request.method === 'POST') {
    const comment = await readJson(request);
    return send(response, 201, { ...comment, postId: id, id: 501 });
  }
  return send(response, 404, {});
}

export function createStub(): Server {
  const faults = new Map<string, Fault>();
  const requests = new Map<string, number>();

  async function control(request: IncomingMessage, response: ServerResponse) {
    const command = `${request.method} ${request.url}`;
    if (command === 'POST /__stub/faults') {
      const { url, method = 'GET', ...fault } = await readJson(request);
      if (typeof url !== 'string' || !url.startsWith('/')) {
        return send(response, 400, { error: '`url` must start with `/`' });
      }
      faults.set(`${method} ${url}`, fault);
      return send(response, 201, {});
    }
    if (command === 'GET /__stub/requests') {
      return send(response, 200, Object.fromEntries(requests));
    }
    if (command === 'DELETE /__stub') {
      faults.clear();
      requests.clear();
      return send(response, 200, {});
    }
    return send(response, 404, { error: `Unknown command: ${command}` });
  }

  async function handle(request: IncomingMessage, response: ServerResponse) {
    const url = new URL(request.url ?? '/', 'http://stub');
    if (url.pathname.startsWith('/__stub')) return control(request, response);

    const key = `${request.method} ${request.url}`;
    requests.set(key, (requests.get(key) ?? 0) + 1);

    const fault = faults.get(key);
    if (fault?.times !== undefined) {
      fault.times -= 1;
      if (fault.times <= 0) faults.delete(key);
    }
    if (fault?.delayMs) await sleep(fault.delayMs);
    if (fault?.status) return send(response, fault.status, {});
    return sendApiResponse(request, response, url);
  }

  return createServer((request, response) => {
    handle(request, response).catch((error: unknown) => {
      send(response, 400, { error: String(error) });
    });
  });
}

if (import.meta.main) {
  const port = Number(process.env.PORT ?? 3101);
  createStub().listen(port, '127.0.0.1', () => {
    console.log(`API stub: http://127.0.0.1:${port}`);
  });
}
