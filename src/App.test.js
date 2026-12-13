import { blank, change, pack, unpack, reorder, load, shift } from "./planner";
import { compare, coords, rows } from "./weather";
const a = {
    id: "a",
    lat: -37,
    lon: 145,
    name: "Melbourne",
    date: "2026-10-03",
    nights: 2,
    notes: "Private",
};
const b = { ...a, id: "b", name: "Bright", date: "2026-10-05", nights: 1 };
test("duration, day trips, reordering and removal keep travel days connected across DST", () => {
    const trip = change([a, b], 0, 1, { ...a, nights: 3 });
    expect(trip[1].date).toBe("2026-10-06");
    expect(change(trip, 0, 1)[0].date).toBe(a.date);
    expect(change([a, b], 1, 0, { ...b, nights: 0 })[2].date).toBe(b.date);
    expect(reorder([a, b], 1, 0)[1].date).toBe("2026-10-04");
    expect(shift([a, b], -3)[0].date).toBe("2026-09-30");
});
test("shared links preserve calendar dates and exclude notes unless opted in", () => {
    const t = { ...blank(), stops: [a, b] };
    expect(unpack(pack(t, false)).stops[0]).toMatchObject({
        date: a.date,
        notes: "",
    });
    expect(unpack(pack(t, true)).stops[0].notes).toBe("Private");
    expect(() => unpack("invalid")).toThrow();
});
test("old named trips restore their active itinerary", () => {
    localStorage.setItem(
        "weather_trips",
        JSON.stringify({
            Holiday: [
                {
                    ...a,
                    coords: a,
                    fromDate: new Date(2026, 9, 3),
                    toDate: new Date(2026, 9, 5),
                },
            ],
        }),
    );
    localStorage.setItem("weather_current_trip", "Holiday");
    const lib = load();
    expect(lib.trips.find((t) => t.id === lib.active).stops[0]).toMatchObject({
        date: a.date,
        nights: 2,
    });
});
test("uncovered dates and historical estimates cannot win a comparison", () => {
    const days = {};
    for (const date of ["2026-10-03", "2026-10-04", "2026-10-05", "2026-10-06"])
        days[date] = { kind: "Forecast", chance: 80, high: 24 };
    days["2026-10-03"].chance = 90;
    days["2026-10-07"] = { kind: "Historical average", chance: 0 };
    const data = { [coords(a)]: { days } };
    expect(rows([a, b], data)).toHaveLength(5);
    expect(
        compare([a], data, [1, 0, 0, 0], 24)
            .filter((r) => r.score != null)
            .map((r) => r.offset),
    ).toEqual([1, 0]);
});
