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
    expect(await get()).toEqual({ status: 200, headers: { "content-type": "text/xml", "set-cookie": "a, b" }, body: "hello", url: "https://news.example.com/a" });
  });

  it("stops at the cap, destroys the request and drops the rest", async () => {
    let req: { destroyed: boolean } | undefined;
    wire.script = (res, r) => { req = r; res.emit("data", chunk(6)); res.emit("data", chunk(6)); res.emit("data", chunk(6)); };
    const got = await get(10);
    expect(got.body).toHaveLength(10);
    expect(req?.destroyed).toBe(true);
  });

  it("a default cap of 1 MiB", async () => {
    wire.script = (res) => { res.emit("data", chunk(1024 * 1024 + 5)); };
    expect((await get()).body).toHaveLength(1024 * 1024);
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
