import { EventEmitter } from 'node:events';
import type { IncomingMessage } from 'node:http';
import { describe, expect, it } from 'vitest';
import { BodyGate, ipOf, MAX_BODY, maxBody, pageLang, readBody, takesGzip } from './http';
import { LIMITS } from './protocol';

/** A request that delivers `chunks` once read; `destroyed` tells whether it was cut off. */
function request(chunks: string[] = [], headers: Record<string, string | string[]> = {}, remote = '9.9.9.9') {
  const req = Object.assign(new EventEmitter(), {
    headers,
    socket: { remoteAddress: remote },
    destroyed: false,
    destroy() {
      req.destroyed = true;
    },
  });
  setTimeout(() => {
    for (const c of chunks) if (!req.destroyed) req.emit('data', Buffer.from(c));
    req.emit('end');
  });
  return req as typeof req & IncomingMessage;
}

describe('readBody', () => {
  it('parses the JSON a client sends, in as many pieces as it arrives', async () => {
    expect(await readBody(request(['{"a":', '[1,2]}']), 100)).toEqual({ a: [1, 2] });
  });

  it('reads an empty or broken body as nothing, for the checks to refuse', async () => {
    expect(await readBody(request(), 100)).toBeUndefined();
    expect(await readBody(request(['{"a":']), 100)).toBeUndefined();
  });

  it('cuts off a body past its limit', async () => {
    const req = request(['x'.repeat(60), 'x'.repeat(60)]);
    await expect(readBody(req, 100)).rejects.toThrow('too large');
    expect(req.destroyed).toBe(true);
  });

  it('cuts off a body that is too slow to arrive', async () => {
    const req = Object.assign(new EventEmitter(), { headers: {}, destroyed: false, destroy() {
      req.destroyed = true;
    } });
    await expect(readBody(req as typeof req & IncomingMessage, 100, 10)).rejects.toThrow('too slow');
    expect(req.destroyed).toBe(true);
  });

  it('gives a problem report room for its replay and keeps everything else small', () => {
    expect(maxBody('/v1/reports')).toBe(LIMITS.reportBytes);
    expect(maxBody('/v1/events')).toBe(MAX_BODY);
    expect(maxBody('/v1/runs')).toBe(LIMITS.reportBytes);
    expect(maxBody('/v1/name')).toBe(MAX_BODY);
  });
});

describe('ipOf', () => {
  it("takes the tunnel's client address first, then the first forwarded one, then the socket", () => {
    expect(ipOf(request([], { 'cf-connecting-ip': '1.1.1.1', 'x-forwarded-for': '2.2.2.2' }))).toBe('1.1.1.1');
    expect(ipOf(request([], { 'x-forwarded-for': ' 2.2.2.2 , 3.3.3.3' }))).toBe('2.2.2.2');
    expect(ipOf(request([], { 'x-forwarded-for': ['4.4.4.4, 5.5.5.5'] }))).toBe('4.4.4.4');
    expect(ipOf(request([], {}))).toBe('9.9.9.9');
    expect(ipOf(request([], {}, ''))).toBe('?');
  });
});

describe('pageLang', () => {
  it('takes ?lang= first, then a Chinese browser, else English', () => {
    expect(pageLang(new URLSearchParams('lang=zh'), 'de-DE')).toBe('zh');
    expect(pageLang(new URLSearchParams('lang=en'), 'zh-CN,zh')).toBe('en');
    expect(pageLang(new URLSearchParams('lang=xx'), 'zh-TW')).toBe('zh');
    expect(pageLang(new URLSearchParams(), 'fr-FR,zh;q=0.5')).toBe('en');
    expect(pageLang(new URLSearchParams(), undefined)).toBe('en');
  });
});

describe('BodyGate', () => {
  it('lets a few big bodies be read at once and turns the next away until one is done', () => {
    const g = new BodyGate(2);
    expect([g.take(), g.take(), g.take()]).toEqual([true, true, false]);
    g.give();
    expect(g.take()).toBe(true);
  });
});

describe('takesGzip', () => {
  it('takes gzip named with no q or a q above 0, and nothing else', () => {
    for (const yes of ['gzip', 'gzip, deflate, br', 'deflate, gzip;q=0.8', 'GZIP', 'x-gzip', 'br;q=1, gzip ; q=0.001']) {
      expect(takesGzip(yes), yes).toBe(true);
    }
    for (const no of [undefined, '', 'identity', 'xgzip', 'deflate, br', '*', 'gzip;q=0', 'gzip;q=0.0', 'identity, gzip;q=0', 'gzip;q=',
      'gzip;q=abc']) {
      expect(takesGzip(no), String(no)).toBe(false);
    }
  });
});
