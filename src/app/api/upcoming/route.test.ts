import { beforeEach, describe, expect, it, vi } from "vitest";
import { dynamic, GET } from "@/app/api/upcoming/route";
import { getUpcoming } from "@/server/services/upcoming";

vi.mock("@/server/services/upcoming", () => ({ getUpcoming: vi.fn() }));
const mockedUpcoming = vi.mocked(getUpcoming);

const get = (query = "") => GET(new Request(`http://localhost/api/upcoming${query}`));

describe("GET /api/upcoming", () => {
  beforeEach(() => {
    mockedUpcoming.mockReset();
    mockedUpcoming.mockResolvedValue([]);
  });

  it("AC-10.7: is never cached and passes the request time as `now`", async () => {
    expect(dynamic).toBe("force-dynamic");
    const res = await get();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ upcoming: [] });
    expect(mockedUpcoming).toHaveBeenCalledWith({ days: 30, now: expect.any(Date) });
  });

  it("AC-10.6: passes a valid days value to the service", async () => {
    await get("?days=7");
    expect(mockedUpcoming).toHaveBeenCalledWith(expect.objectContaining({ days: 7 }));
  });

  it("AC-10.6: rejects an invalid days value with VALIDATION_ERROR on fields.days", async () => {
    for (const bad of ["0", "366", "7.5", "abc"]) {
      const res = await get(`?days=${bad}`);
      expect(res.status, bad).toBe(400);
      const body = await res.json();
      expect(body.error.code).toBe("VALIDATION_ERROR");
      expect(body.error.fields.days).toMatch(/days/);
    }
    expect(mockedUpcoming).not.toHaveBeenCalled();
  });

  it("hides internal errors behind a generic 500", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockedUpcoming.mockRejectedValue(new Error("db exploded at /secret/path"));
    const res = await get();
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({
      error: { code: "INTERNAL", message: "Something went wrong" },
    });
  });
});
