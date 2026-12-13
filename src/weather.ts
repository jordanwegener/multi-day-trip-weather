import { useEffect, useState } from "react";
import { add, Stop, end, today } from "./planner";
import dayjs from "dayjs";
type Point = Pick<Stop, "lat" | "lon">;
export const coords = (p: Point) => p.lat.toFixed(4) + "," + p.lon.toFixed(4);
export type Day = {
    date: string;
    kind: "Forecast" | "Past" | "Historical average";
    high: number;
    low: number;
    rain: number | null;
    chance: number | null;
    wind: number | null;
    gust: number | null;
    uv: number | null;
    code: number | null;
    rise?: string;
    set?: string;
    feel?: number;
    samples?: number;
};
type Data = {
    days: Record<string, Day>;
    updated?: number;
    error?: boolean;
    loading?: boolean;
};
export const temp = (v: number | null | undefined, f: boolean) =>
    v == null ? "—" : Math.round(f ? v * 1.8 + 32 : v) + "°";
export const num = (v: number | null | undefined, u: string) =>
    v == null ? "—" : v + u;
export async function api(
    p: Point,
    params: Record<string, string>,
    archive = false,
) {
    const url = new URL(
        archive
            ? "https://archive-api.open-meteo.com/v1/archive"
            : "https://api.open-meteo.com/v1/forecast",
    );
    url.search = new URLSearchParams({
        latitude: String(p.lat),
        longitude: String(p.lon),
        timezone: "auto",
        ...params,
    }).toString();
    const controller = new AbortController(),
        timer = setTimeout(() => controller.abort(), 18000);
    try {
        const r = await fetch(url, { signal: controller.signal });
        if (!r.ok) throw Error();
        return await r.json();
    } finally {
        clearTimeout(timer);
    }
}
const base =
    "temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max,weather_code";
function parse(d: any, local: string) {
    const out: Data["days"] = {};
    d.time.forEach((date: string, i: number) => {
        const high = d.temperature_2m_max[i],
            low = d.temperature_2m_min[i];
        if (high == null || low == null) return;
        out[date] = {
            date,
            kind: date < local ? "Past" : "Forecast",
            high,
            low,
            rain: d.precipitation_sum[i],
            chance: d.precipitation_probability_max?.[i] ?? null,
            wind: d.wind_speed_10m_max[i],
            gust: d.wind_gusts_10m_max?.[i] ?? null,
            uv: d.uv_index_max?.[i] ?? null,
            code: d.weather_code[i],
            rise: d.sunrise?.[i]?.slice(11),
            set: d.sunset?.[i]?.slice(11),
            feel: d.apparent_temperature_max?.[i],
        };
    });
    return out;
}
const pending = new Map<string, Promise<Data>>();
const cache = new Map<string, Data>();
async function retrieve(p: Point, start: string, finish: string) {
    const res = await api(p, {
        daily:
            base +
            ",precipitation_probability_max,wind_gusts_10m_max,uv_index_max,sunrise,sunset,apparent_temperature_max",
        past_days: "14",
        forecast_days: "16",
    });
    const local = add(res.daily.time[0], 14);
    const days = parse(res.daily, local);
    if (!Object.keys(days).length) throw Error();
    const past = add(local, -15),
        future = add(local, 16);
    const archive = async (a: string, b: string) =>
        parse(
            (await api(p, { daily: base, start_date: a, end_date: b }, true))
                .daily,
            local,
        );
    try {
        if (start <= past)
            Object.assign(
                days,
                await archive(start, finish < past ? finish : past),
            );
        if (finish >= future) {
            const history = Object.values(
                await archive(
                    dayjs(local).subtract(5, "year").format("YYYY-MM-DD"),
                    add(local, -7),
                ),
            );
            for (
                let date = start > future ? start : future;
                date <= finish;
                date = add(date, 1)
            ) {
                const sample = history.filter(
                    (h) => h.date.slice(5) === date.slice(5),
                );
                if (!sample.length) continue;
                const mean = (field: "high" | "low" | "rain" | "wind") => {
                    const values = sample.flatMap((h) =>
                        h[field] == null ? [] : [Number(h[field])],
                    );
                    return values.length
                        ? Number(
                              (
                                  values.reduce((a, b) => a + b, 0) /
                                  values.length
                              ).toFixed(1),
                          )
                        : null;
                };
                const wet = sample.filter((h) => h.rain != null);
                days[date] = {
                    date,
                    kind: "Historical average",
                    samples: sample.length,
                    high: mean("high")!,
                    low: mean("low")!,
                    wind: mean("wind"),
                    rain: mean("rain"),
                    chance: wet.length
                        ? Math.round(
                              (100 * wet.filter((h) => h.rain! >= 1).length) /
                                  wet.length,
                          )
                        : null,
                    code: null,
                    gust: null,
                    uv: null,
                };
            }
        }
    } catch {
        return { days, error: true, updated: Date.now() };
    }
    return { days, updated: Date.now() };
}
export function useWeather(stops: Stop[]) {
    const [tick, update] = useState(0);
    const [data, set] = useState<Record<string, Data>>({});
    const request = JSON.stringify(
        stops.map(({ lat, lon, date, nights }) => ({ lat, lon, date, nights })),
    );
    useEffect(() => {
        const check = () => update((x) => x + 1);
        window.addEventListener("focus", check);
        const timer = setInterval(check, 600000);
        return () => {
            clearInterval(timer);
            window.removeEventListener("focus", check);
        };
    }, []);
    useEffect(() => {
        let active = true;
        const points: Stop[] = JSON.parse(request);
        const keys = Array.from(new Set(points.map(coords)));
        const write = (id: string, v: Data) => {
            if (active) set((prev) => ({ ...prev, [id]: v }));
        };
        async function worker() {
            while (active && keys.length) {
                const id = keys.shift()!,
                    group = points.filter((s) => coords(s) === id);
                const a = group.map((s) => s.date).sort()[0],
                    b = group.map(end).sort().pop()!;
                const k = [id, a, b, today()].join("/");
                const old = cache.get(k);
                if (old?.updated && Date.now() - old.updated < 1800000) {
                    write(id, old);
                    continue;
                }
                write(id, {
                    days: old?.days || {},
                    updated: old?.updated,
                    loading: true,
                });
                if (!pending.has(k))
                    pending.set(
                        k,
                        retrieve(group[0], a, b).finally(() =>
                            pending.delete(k),
                        ),
                    );
                try {
                    const result = await pending.get(k)!;
                    if (!result.error) cache.set(k, result);
                    write(
                        id,
                        result.error
                            ? {
                                  ...result,
                                  days: { ...old?.days, ...result.days },
                              }
                            : result,
                    );
                } catch {
                    write(id, {
                        days: old?.days || {},
                        updated: old?.updated,
                        error: true,
                    });
                }
            }
        }
        void worker();
        void worker();
        return () => {
            active = false;
        };
    }, [request, tick]);
    return {
        data,
        refresh: () => {
            cache.clear();
            update((x) => x + 1);
        },
    };
}
export type Weather = Record<string, Data>;
export function rows(ss: Stop[], data: Weather) {
    return ss.flatMap((s) =>
        Array.from({ length: s.nights + 1 }, (_, i) => {
            const date = add(s.date, i);
            return {
                s,
                date,
                w: data[coords(s)]?.days[date] as Day | undefined,
            };
        }),
    );
}
export function compare(
    ss: Stop[],
    data: Weather,
    weights: number[],
    target: number,
) {
    return Array.from({ length: 7 }, (_, i) => {
        const offset = i - 3;
        const readings = rows(ss, data).map(
            ({ s, date }) => data[coords(s)]?.days[add(date, offset)],
        );
        const valid = readings.filter(
            (w) =>
                w?.kind === "Forecast" &&
                (!weights[0] || w.chance != null) &&
                (!weights[3] || w.wind != null),
        );
        const score =
            valid.length === readings.length && weights.some(Boolean)
                ? valid.reduce(
                      (n, w) =>
                          n +
                          weights[0] * (w.chance || 0) +
                          weights[1] * Math.abs(w.high - target) * 5 +
                          weights[2] * Math.max(0, w.high - 30) * 10 +
                          weights[3] * (w.wind || 0),
                      0,
                  )
                : null;
        return { offset, score, valid, total: readings.length };
    }).sort(
        (a, b) =>
            (a.score ?? Infinity) - (b.score ?? Infinity) ||
            Math.abs(a.offset) - Math.abs(b.offset),
    );
}
