import { useState } from "react";
import { Stop, fmt, add, shift, end } from "./planner";
import { api, rows, Weather, Day, temp, num, compare } from "./weather";
import { interpretWeathercode } from "./utils/weatherUtils";
export const label = (w: Day) =>
    w.code == null ? w.kind : interpretWeathercode(w.code).label;
export function Daily({
    s,
    w,
    date,
    f,
}: {
    s: Stop;
    w?: Day;
    date: string;
    f: boolean;
}) {
    const [hours, set] = useState<any>();
    async function hourly() {
        set("Loading…");
        try {
            const r = await api(s, {
                start_date: date,
                end_date: date,
                hourly: "temperature_2m,apparent_temperature,precipitation_probability,precipitation,wind_speed_10m,uv_index",
            });
            set(r.hourly);
        } catch {
            set("Retry hourly forecast");
        }
    }
    if (!w) return <p>{fmt(date)} · No reading yet</p>;
    const avg = w.kind === "Historical average";
    return (
        <details>
            <summary className="daily">
                <b>{fmt(date)}</b>
                <span>
                    {w.code != null && interpretWeathercode(w.code).icon}
                    {label(w)}
                </span>
                <span>{num(w.chance, "%")}</span>
                <strong>
                    {temp(w.low, f)} / {temp(w.high, f)}
                </strong>
            </summary>
            <div className="detail">
                {avg ? (
                    <p>
                        Same date in the past five years · {w.samples}{" "}
                        sample(s). Percentage of recorded days with at least 1
                        mm. Forecast expected around {fmt(add(date, -15))}.
                    </p>
                ) : (
                    <p>
                        {w.kind} · Sunrise {w.rise || "—"} · Sunset{" "}
                        {w.set || "—"} · Peak feels like {temp(w.feel, f)} · UV{" "}
                        {num(w.uv, "")}
                    </p>
                )}
                <p>
                    Precipitation {num(w.rain, " mm")} · Wind{" "}
                    {num(w.wind, " km/h")} · Gusts {num(w.gust, " km/h")}
                </p>
                {!avg &&
                    (!hours?.time ? (
                        <button onClick={hourly}>
                            {hours || "Show hourly weather"}
                        </button>
                    ) : (
                        <div className="scroll">
                            <table>
                                <thead>
                                    <tr>
                                        {[
                                            "Local",
                                            "Temp",
                                            "Feels",
                                            "Chance",
                                            "mm",
                                            "km/h",
                                            "UV",
                                        ].map((k) => (
                                            <th key={k}>{k}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {hours.time.map((t: string, i: number) => (
                                        <tr key={i}>
                                            <td>{t.slice(11)}</td>
                                            <td>
                                                {temp(
                                                    hours.temperature_2m[i],
                                                    f,
                                                )}
                                            </td>
                                            <td>
                                                {temp(
                                                    hours.apparent_temperature[
                                                        i
                                                    ],
                                                    f,
                                                )}
                                            </td>
                                            <td>
                                                {num(
                                                    hours
                                                        .precipitation_probability[
                                                        i
                                                    ],
                                                    "%",
                                                )}
                                            </td>
                                            <td>
                                                {hours.precipitation[i] ?? "—"}
                                            </td>
                                            <td>
                                                {hours.wind_speed_10m[i] ?? "—"}
                                            </td>
                                            <td>{hours.uv_index[i] ?? "—"}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ))}
            </div>
        </details>
    );
}
type Props = { ss: Stop[]; data: Weather; f: boolean };
const metrics = {
    high: "Temperature",
    rain: "Rain · mm",
    wind: "Wind · km/h",
    uv: "UV index",
};
export function Overview({ ss, data, f }: Props) {
    const [metric, choose] = useState<keyof typeof metrics>("high");
    const all = rows(ss, data);
    const live = all.flatMap((r) =>
        r.w?.kind === "Forecast" ? [{ ...r, w: r.w }] : [],
    );
    const wet = new Set(
        live
            .filter(({ w }) => w.rain != null && w.rain >= 1)
            .map((r) => r.date),
    );
    const best = live
        .filter((r) => r.w.chance != null && r.w.wind != null)
        .sort((a, b) => a.w.chance! - b.w.chance! || a.w.wind! - b.w.wind!)[0];
    const cold = live.slice().sort((a, b) => a.w.low - b.w.low)[0];
    const rainy = live
        .filter((r) => r.w.chance != null)
        .sort((a, b) => b.w.chance! - a.w.chance!)[0];
    const line = (r: typeof cold) =>
        r.s.name.split(",")[0] + " · " + fmt(r.date);
    const values = all
        .flatMap((r) =>
            r.w ? [r.w[metric], ...(metric === "high" ? [r.w.low] : [])] : [],
        )
        .filter((n): n is number => n != null);
    const min = Math.min(...values),
        max = Math.max(...values);
    const y = (n: number) => 64 - (54 * (n - min)) / (max - min || 1);
    return (
        <section className="panel overview">
            <div className="row">
                <h2>Along your route</h2>
                <select
                    aria-label="Chart"
                    value={metric}
                    onChange={(e) => choose(e.target.value as typeof metric)}
                >
                    {Object.entries(metrics).map(([v, label]) => (
                        <option key={v} value={v}>
                            {label}
                        </option>
                    ))}
                </select>
            </div>
            <p>
                {live.length} of {all.length} location dates have forecasts ·{" "}
                {new Set(all.map((r) => r.date)).size} calendar days
            </p>
            {!!live.length && (
                <div className="facts">
                    <span>
                        Coldest low{" "}
                        <b>
                            {temp(cold.w.low, f)} · {line(cold)}
                        </b>
                    </span>
                    <span>
                        Highest rain chance{" "}
                        <b>
                            {rainy
                                ? num(rainy.w.chance, "%") + " · " + line(rainy)
                                : "—"}
                        </b>
                    </span>
                    <span>
                        Driest outlook <b>{best ? line(best) : "—"}</b>
                    </span>
                </div>
            )}
            {!!live.length && (
                <p>
                    Forecast highs up to{" "}
                    {temp(Math.max(...live.map((r) => r.w.high)), f)} ·{" "}
                    {wet.size} days with ≥1 mm predicted
                    {live.some((r) => r.w.rain == null)
                        ? " (partial data)"
                        : ""}
                </p>
            )}
            {values.length > 0 && (
                <div className="scroll">
                    <div className="chart">
                        {all.map(({ s, w, date }, i) => (
                            <div
                                key={s.id + date}
                                className={date === s.date ? "boundary" : ""}
                            >
                                <b>{s.name.split(",")[0]}</b>
                                <small>{fmt(date)}</small>
                                <svg viewBox="0 0 100 76">
                                    {(metric === "high"
                                        ? (["high", "low"] as const)
                                        : [metric]
                                    ).map((field) => {
                                        const v = w?.[field],
                                            left = all[i - 1]?.w?.[field],
                                            right = all[i + 1]?.w?.[field];
                                        return v == null ? null : (
                                            <g
                                                key={field}
                                                fill={
                                                    field === "low"
                                                        ? "#76a5da"
                                                        : "currentColor"
                                                }
                                            >
                                                <path
                                                    fill="none"
                                                    stroke={
                                                        field === "low"
                                                            ? "#76a5da"
                                                            : "currentColor"
                                                    }
                                                    strokeWidth="2"
                                                    d={
                                                        "M0 " +
                                                        (left == null
                                                            ? y(v)
                                                            : (y(v) + y(left)) /
                                                              2) +
                                                        " L50 " +
                                                        y(v) +
                                                        " L100 " +
                                                        (right == null
                                                            ? y(v)
                                                            : (y(v) +
                                                                  y(right)) /
                                                              2)
                                                    }
                                                />
                                                <circle
                                                    cx="50"
                                                    cy={y(v)}
                                                    r="4"
                                                />
                                            </g>
                                        );
                                    })}
                                </svg>
                                <b>
                                    {w
                                        ? metric === "high"
                                            ? temp(w.low, f) +
                                              " / " +
                                              temp(w.high, f)
                                            : (w[metric] ?? "—")
                                        : "—"}
                                </b>
                                <small>
                                    {w?.kind === "Historical average"
                                        ? "Historical avg"
                                        : w?.kind}
                                </small>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </section>
    );
}
export function Compare({
    ss,
    data,
    f,
    apply,
}: Props & { apply: (ss: Stop[]) => void }) {
    const [weights, set] = useState([1, 0, 0, 0]),
        [target, aim] = useState(24),
        [preview, select] = useState(0);
    const options = compare(ss, data, weights, target);
    const selected = shift(ss, preview);
    return (
        <section className="panel">
            <h2>Compare departures</h2>
            <p>
                Choose one or more preferences. Only complete forecasts are
                ranked. Each stop counts on shared travel days.
            </p>
            <div className="actions">
                {[
                    "Avoid rain",
                    "Prefer warmth",
                    "Avoid heat above " + temp(30, f),
                    "Low wind",
                ].map((s, i) => (
                    <label key={i}>
                        <input
                            type="checkbox"
                            checked={!!weights[i]}
                            onChange={() =>
                                set(
                                    weights.map((v, j) =>
                                        i === j ? 1 - v : v,
                                    ),
                                )
                            }
                        />
                        {s}
                    </label>
                ))}
            </div>
            {!!weights[1] && (
                <label>
                    Ideal high {temp(target, f)}{" "}
                    <input
                        type="range"
                        min="10"
                        max="40"
                        value={target}
                        onChange={(e) => aim(+e.target.value)}
                    />
                </label>
            )}
            {options.map(({ offset, score, valid, total }, i) => (
                <button
                    className={"choice " + (offset === preview ? "chosen" : "")}
                    key={offset}
                    onClick={() => select(offset)}
                >
                    <b>
                        {fmt(add(ss[0].date, offset))}
                        {offset === 0 ? " · Current" : ""}
                    </b>
                    {score == null ? (
                        valid.length + " of " + total + " eligible"
                    ) : (
                        <span>
                            {i === 0 ? "Best match · " : ""}
                            {
                                new Set(
                                    valid
                                        .filter(
                                            (w) =>
                                                w.code != null && w.code <= 1,
                                        )
                                        .map((w) => w.date),
                                ).size
                            }{" "}
                            clear ·{" "}
                            {
                                new Set(
                                    valid
                                        .filter(
                                            (w) =>
                                                w.rain != null && w.rain >= 1,
                                        )
                                        .map((w) => w.date),
                                ).size
                            }{" "}
                            wet ·{" "}
                            {temp(Math.min(...valid.map((w) => w.low)), f)}–
                            {temp(Math.max(...valid.map((w) => w.high)), f)}
                        </span>
                    )}
                </button>
            ))}
            <h3>Preview</h3>
            {selected.map((s) => (
                <p key={s.id}>
                    {s.name} · {fmt(s.date)} – {fmt(end(s))}
                </p>
            ))}
            <button
                className="primary"
                disabled={!preview}
                onClick={() => apply(selected)}
            >
                Apply dates
            </button>
        </section>
    );
}
