import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, api, tokenStore } from "./api";

function mockFetch(status: number, body: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(body === undefined ? null : JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe("api client", () => {
  it("sends the stored token as a bearer header", async () => {
    tokenStore.set("abc.def.ghi");
    const fetchMock = mockFetch(200, []);

    await api.listEvents();

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/events");
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer abc.def.ghi");
  });

  it("sends JSON bodies for bookings", async () => {
    const fetchMock = mockFetch(201, { id: 1 });

    await api.book(5, 3);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/events/5/book");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({ tickets: 3 });
  });

  it("builds search query strings from the filled-in filters only", async () => {
    const fetchMock = mockFetch(200, []);

    await api.searchEvents({ name: "rock", venue: "", category: "concert", min_price: "10" });

    expect(fetchMock.mock.calls[0][0]).toBe("/api/events/search?name=rock&category=concert&min_price=10");
  });

  it("throws ApiError carrying the server's detail message", async () => {
    mockFetch(400, { detail: "Only 2 seats available" });

    await expect(api.book(1, 5)).rejects.toEqual(new ApiError(400, "Only 2 seats available"));
  });

  it("falls back to a generic message when the body has no detail", async () => {
    mockFetch(500, {});

    await expect(api.listEvents()).rejects.toThrow("Something went wrong (500)");
  });

  it("returns undefined for 204 responses", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 204 })));

    await expect(api.deleteEvent(3)).resolves.toBeUndefined();
  });

  it("forgets the token and notifies listeners on 401", async () => {
    tokenStore.set("expired");
    const onExpire = vi.fn();
    const unsubscribe = tokenStore.onExpire(onExpire);
    mockFetch(401, { detail: "Invalid or expired token" });

    await expect(api.myBookings()).rejects.toBeInstanceOf(ApiError);

    expect(tokenStore.get()).toBeNull();
    expect(onExpire).toHaveBeenCalledOnce();
    unsubscribe();
  });
});
