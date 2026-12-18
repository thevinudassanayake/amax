import { EventEmitter } from "node:events";
import { afterEach, describe, expect, it, vi } from "vitest";

const wire = vi.hoisted(() => ({ script: (_res: EventEmitter & { statusCode?: number; headers?: Record<string, string | string[]> }, _req: { destroyed: boolean }) => {} }));

vi.mock("node:https", () => ({
  request: (_url: unknown, _opts: unknown, onRes: (res: EventEmitter) => void) => {
    const req = Object.assign(new EventEmitter(), { destroyed: false, destroy() { this.destroyed = true; }, end() { queueMicrotask(() => { const res = Object.assign(new EventEmitter(), { statusCode: 200, headers: { "Content-Type": "text/xml", "Set-Cookie": ["a", "b"] } as Record<string, string | string[]> }); onRes(res); wire.script(res, req); }); } });
    return req;
  },
}));

import { safeGet } from "../src";

const get = (max?: number) => safeGet("https://news.example.com/a", { headers: {}, signal: new AbortController().signal }, max);
const chunk = (n: number) => Buffer.alloc(n, "a");

afterEach(() => { wire.script = () => {}; });

describe("safeGet on the wire", () => {
  it("lowercases and joins the headers and returns the body", async () => {
    wire.script = (res) => { res.emit("data", Buffer.from("hello")); res.emit("end"); };
    expect(await get()).toEqual({ status: 200, headers: { "content-type": "text/xml", "set-cookie": "a, b" }, body: "hello", truncated: false, url: "https://news.example.com/a" });
  });

  it("stops one byte past the cap, destroys the request and drops the rest", async () => {
    let req: { destroyed: boolean } | undefined;
    wire.script = (res, r) => { req = r; res.emit("data", chunk(6)); res.emit("data", chunk(6)); res.emit("data", chunk(6)); };
    const got = await get(10);
    expect([got.body.length, got.truncated, req?.destroyed]).toEqual([10, true, true]);
  });

  it("a default cap of 1 MiB", async () => {
    wire.script = (res) => { res.emit("data", chunk(1024 * 1024 + 5)); };
    const got = await get();
    expect([got.body.length, got.truncated]).toEqual([1024 * 1024, true]);
  });

  it.each([
    ["under the cap", 9, false, 9], ["exactly the cap", 10, false, 10], ["one byte over the cap", 11, true, 10],
  ])("a body %s", async (_n, size, truncated, kept) => {
    wire.script = (res) => { res.emit("data", chunk(size)); res.emit("end"); };
    const got = await get(10);
    expect([got.body.length, got.truncated]).toEqual([kept, truncated]);
  });

  it("a body that ends exactly at the cap over two chunks is whole", async () => {
    wire.script = (res) => { res.emit("data", chunk(6)); res.emit("data", chunk(4)); res.emit("end"); };
    expect(await get(10)).toMatchObject({ body: "aaaaaaaaaa", truncated: false });
  });

  it.each([
    ["a 2-byte character", "é", 2], ["a 3-byte character", "€", 3], ["a 4-byte character", "😀", 4],
  ])("a cut inside %s keeps the whole characters before it", async (_n, ch, width) => {
    wire.script = (res) => { res.emit("data", Buffer.from(`aaaa${ch}${ch}`)); res.emit("end"); };
    const got = await get(4 + width - 1);
    expect(got).toMatchObject({ body: "aaaa", truncated: true });
    expect(got.body).not.toContain("\ufffd");
  });

  it("a character that fits exactly at the cap is kept, whole and untruncated", async () => {
    wire.script = (res) => { res.emit("data", Buffer.from("aaaa€")); res.emit("end"); };
    expect(await get(7)).toMatchObject({ body: "aaaa€", truncated: false });
  });

  it.each(["aborted", "close"])("settles with an error when the socket emits %s without an end", async (event) => {
    wire.script = (res) => { res.emit("data", chunk(3)); res.emit(event); };
    await expect(get()).rejects.toThrow(/closed before the answer ended/);
  });

  it("a close after the end changes nothing", async () => {
    wire.script = (res) => { res.emit("data", chunk(3)); res.emit("end"); res.emit("close"); };
    expect((await get()).body).toBe("aaa");
  });
});
