// tests/attendance.real.test.ts
import { getAttendanceSummary, AttendanceRecord } from "../src/services/api";

// Read from .env safely inside the test
const REAL_TOKEN = process.env.TEST_TOKEN ?? "";

if (!REAL_TOKEN) {
  throw new Error("TEST_TOKEN is missing from your .env file!");
}

const EVENT_ID = "cxo-2026";
const USER_ID = "95d958";

jest.setTimeout(15000);

describe("Attendance API - REAL server", () => {
  it("fetches attendance summary from the live server", async () => {
    console.log("\n🔄 Calling live API...");
    console.log("📍 Event:", EVENT_ID);
    console.log("👤 User:", USER_ID);

    const summary = await getAttendanceSummary(EVENT_ID, USER_ID, REAL_TOKEN);

    console.log("✅ Response received:");
    console.log(JSON.stringify(summary, null, 2));

    expect(summary).toBeDefined();
    expect(typeof summary.entries).toBe("number");
    expect(Array.isArray(summary.records)).toBe(true);

    if (summary.records.length > 0) {
      const record: AttendanceRecord = summary.records[0];
      expect(typeof record.id).toBe("string");
      expect(record.title).toBeTruthy();
    } else {
      console.log("\n⚠️ No attendance records returned (empty array).");
    }
  });

  it("rejects invalid token", async () => {
    await expect(
      getAttendanceSummary(EVENT_ID, USER_ID, "invalid-token"),
    ).rejects.toThrow();
  });
});
