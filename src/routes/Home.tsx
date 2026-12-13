import { useState, useEffect, lazy, Suspense } from "react";
import { Dialog, DialogContent } from "@mui/material";
import { v4 } from "uuid";
import { Header } from "../components/Header";
import useStore from "../store";
import {
    Stop,
    Trip,
    load,
    blank,
    key,
    title,
    change,
    reorder,
    end,
    fmt,
    shift,
    diff,
    today,
    unpack,
} from "../planner";
import { useWeather, coords, rows } from "../weather";
import { Daily, Overview, Compare } from "../Forecast";
import { Editor } from "../Editor";
import { Share } from "../Share";
import "../planner.css";
const RouteMap = lazy(() => import("../RouteMap"));
function incoming(): Trip | false | null {
    try {
        return window.location.hash.startsWith("#trip=")
            ? unpack(window.location.hash.slice(6))
            : null;
    } catch {
        return false;
    }
}
export function Home() {
    const [library, write] = useState(load),
        [shared, receive] = useState(incoming);
    const [saved, status] = useState(false),
        [undo, remember] = useState<typeof library>();
    const [tab, show] = useState("Itinerary"),
        [dialog, open] = useState("");
    const [edit, form] = useState<{
        i: number;
        initial: Stop;
        editing: boolean;
    }>();
    const f = useStore((s) => s.tempScale === "F");
    const t = shared || library.trips.find((t) => t.id === library.active)!,
        ss = t.stops;
    const { data, refresh } = useWeather(ss);
    const times = ss
        .map((s) => data[coords(s)]?.updated)
        .filter((x): x is number => !!x);
    const busy = ss.some((s) => !data[coords(s)] || data[coords(s)].loading);
    const failed = ss.some((s) => data[coords(s)]?.error);
    useEffect(() => {
        try {
            localStorage.setItem(key, JSON.stringify(library));
            status(true);
        } catch {
            status(false);
        }
    }, [library]);
    useEffect(() => {
        const change = () => {
            receive(incoming());
            form(undefined);
            show("Itinerary");
            open("");
        };
        window.addEventListener("hashchange", change);
        return () => window.removeEventListener("hashchange", change);
    }, []);
    function reset() {
        window.history.replaceState(null, "", window.location.pathname);
        receive(null);
        open("");
        form(undefined);
        show("Itinerary");
        remember(undefined);
    }
    function activate(trip: Trip) {
        write({
            active: trip.id,
            trips: [
                trip,
                ...library.trips.filter(
                    (x) => x.id !== trip.id && !!(x.name || x.stops.length),
                ),
            ],
        });
        reset();
    }
    function save(patch: Partial<Trip>, history = true) {
        if (shared) return;
        remember(history ? library : undefined);
        write({
            ...library,
            trips: library.trips.map((x) =>
                x.id === t.id ? { ...t, ...patch } : x,
            ),
        });
    }
    function commit(stops: Stop[]) {
        save({ stops });
        form(undefined);
        show("Itinerary");
    }
    function create(i: number, initial?: Stop) {
        show("Itinerary");
        form({
            i,
            initial: initial || {
                id: v4(),
                name: "",
                lat: 0,
                lon: 0,
                date: i ? end(ss[i - 1]) : ss[0]?.date || today(),
                nights: 1,
                notes: "",
            },
            editing: false,
        });
    }
    function editor(i: number, editing = false) {
        return edit && edit.i === i && edit.editing === editing ? (
            <Editor
                key={edit.initial.id}
                initial={edit.initial}
                editing={editing}
                cancel={() => form(undefined)}
                save={(s, move) =>
                    commit(change(ss, i, editing ? 1 : 0, s, move))
                }
            />
        ) : null;
    }
    const addButton = (
        <button className="primary" onClick={() => create(ss.length)}>
            ＋ Add destination
        </button>
    );
    return (
        <>
            <Header />
            <main className="trip-main">
                {shared === false && (
                    <p role="alert">This trip link is invalid or incomplete.</p>
                )}
                {!ss.length && (
                    <section className="trip-hero">
                        <div className="trip-hero-copy">
                            <h1>
                                Weather for
                                <br />
                                every stop.
                            </h1>
                            <p>
                                Choose your first destination and how many
                                nights you’ll stay. We’ll work out the dates as
                                you go.
                            </p>
                        </div>
                    </section>
                )}
                <div className="row">
                    <div>
                        {shared ? (
                            <h1>{title(t)}</h1>
                        ) : ss.length ? (
                            <input
                                className="title"
                                aria-label="Trip name"
                                placeholder={title(t)}
                                value={t.name}
                                onChange={(e) =>
                                    save({ name: e.target.value }, false)
                                }
                            />
                        ) : (
                            <h2>Plan a trip</h2>
                        )}
                        <small>
                            {shared
                                ? "Shared trip preview"
                                : saved
                                  ? "Saved on this device"
                                  : "Changes not saved"}
                            {ss.length ? " · " + ss.length + " stops" : ""}
                        </small>
                    </div>
                    <div className="actions">
                        {shared ? (
                            <>
                                <button
                                    className="primary"
                                    onClick={() =>
                                        activate({
                                            ...t,
                                            id: v4(),
                                            name: title(t) + " (copy)",
                                        })
                                    }
                                >
                                    Save a copy
                                </button>
                                <button onClick={reset}>Close</button>
                            </>
                        ) : (
                            <button onClick={() => open("trips")}>
                                My trips
                            </button>
                        )}
                        {!!ss.length && (
                            <button onClick={() => open("share")}>Share</button>
                        )}
                    </div>
                </div>
                {!!ss.length && (
                    <div className="row">
                        <label>
                            Trip start{" "}
                            <input
                                type="date"
                                value={ss[0].date}
                                disabled={!!shared}
                                onChange={(e) => {
                                    if (e.target.value)
                                        commit(
                                            shift(
                                                ss,
                                                diff(
                                                    e.target.value,
                                                    ss[0].date,
                                                ),
                                            ),
                                        );
                                }}
                            />
                        </label>
                        <div className="actions">
                            <small role="status">
                                {busy
                                    ? "Updating…"
                                    : failed
                                      ? "Weather update failed · " +
                                        (times.length
                                            ? "Showing available readings"
                                            : "Try again")
                                      : ""}{" "}
                                {times.length
                                    ? "Updated " +
                                      new Date(
                                          Math.min(...times),
                                      ).toLocaleString()
                                    : ""}
                            </small>
                            <button disabled={busy} onClick={refresh}>
                                Refresh
                            </button>
                        </div>
                    </div>
                )}
                <nav>
                    {[
                        "Itinerary",
                        "Map",
                        ...(!shared && ss.length ? ["Compare dates"] : []),
                    ].map((x) => (
                        <button
                            key={x}
                            aria-pressed={tab === x}
                            onClick={() => show(x)}
                        >
                            {x}
                        </button>
                    ))}
                </nav>
                {undo && !shared && (
                    <button
                        className="undo"
                        onClick={() => {
                            write(undo);
                            reset();
                        }}
                    >
                        Undo last change
                    </button>
                )}
                {tab === "Map" ? (
                    <Suspense fallback="Loading map…">
                        <RouteMap
                            key={t.id}
                            ss={ss}
                            data={data}
                            f={f}
                            insert={(s) => create(ss.length, s)}
                            readOnly={!!shared}
                        />
                    </Suspense>
                ) : tab === "Compare dates" ? (
                    <Compare ss={ss} data={data} f={f} apply={commit} />
                ) : (
                    <>
                        {!!ss.length && <Overview ss={ss} data={data} f={f} />}
                        {ss.map((s, i) => (
                            <div key={s.id} className="stack">
                                {editor(i)}
                                <article
                                    className="panel"
                                    onDragOver={(e) => e.preventDefault()}
                                    onDrop={(e) => {
                                        e.preventDefault();
                                        const from = ss.findIndex(
                                            (x) =>
                                                x.id ===
                                                e.dataTransfer.getData(
                                                    "text/tripcast",
                                                ),
                                        );
                                        if (from >= 0 && from !== i && !shared)
                                            commit(reorder(ss, from, i));
                                    }}
                                >
                                    <div className="row">
                                        <h2>
                                            <span
                                                className="number"
                                                draggable={!shared}
                                                onDragStart={(e) =>
                                                    e.dataTransfer.setData(
                                                        "text/tripcast",
                                                        s.id,
                                                    )
                                                }
                                            >
                                                {i + 1}
                                            </span>
                                            {s.name}
                                        </h2>
                                        {!shared && (
                                            <div className="actions">
                                                <button
                                                    aria-label="Move up"
                                                    disabled={!i}
                                                    onClick={() =>
                                                        commit(
                                                            reorder(
                                                                ss,
                                                                i,
                                                                i - 1,
                                                            ),
                                                        )
                                                    }
                                                >
                                                    ↑
                                                </button>
                                                <button
                                                    aria-label="Move down"
                                                    disabled={
                                                        i === ss.length - 1
                                                    }
                                                    onClick={() =>
                                                        commit(
                                                            reorder(
                                                                ss,
                                                                i,
                                                                i + 1,
                                                            ),
                                                        )
                                                    }
                                                >
                                                    ↓
                                                </button>
                                                <button
                                                    onClick={() =>
                                                        form({
                                                            i,
                                                            initial: s,
                                                            editing: true,
                                                        })
                                                    }
                                                >
                                                    Edit
                                                </button>
                                                <button
                                                    onClick={() =>
                                                        commit(change(ss, i, 1))
                                                    }
                                                >
                                                    Remove
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                    {editor(i, true) || (
                                        <>
                                            <div className="row">
                                                <p>
                                                    {fmt(s.date)} –{" "}
                                                    {fmt(end(s))}
                                                    {i > 0 &&
                                                    end(ss[i - 1]) > s.date
                                                        ? " · Overlapping stay"
                                                        : ""}
                                                </p>
                                                <div className="actions">
                                                    {!shared && (
                                                        <button
                                                            aria-label="Shorten stay"
                                                            disabled={!s.nights}
                                                            onClick={() =>
                                                                commit(
                                                                    change(
                                                                        ss,
                                                                        i,
                                                                        1,
                                                                        {
                                                                            ...s,
                                                                            nights:
                                                                                s.nights -
                                                                                1,
                                                                        },
                                                                    ),
                                                                )
                                                            }
                                                        >
                                                            −
                                                        </button>
                                                    )}
                                                    {s.nights
                                                        ? s.nights +
                                                          " night" +
                                                          (s.nights === 1
                                                              ? ""
                                                              : "s")
                                                        : "Day trip"}
                                                    {!shared && (
                                                        <button
                                                            aria-label="Extend stay"
                                                            disabled={
                                                                s.nights >= 365
                                                            }
                                                            onClick={() =>
                                                                commit(
                                                                    change(
                                                                        ss,
                                                                        i,
                                                                        1,
                                                                        {
                                                                            ...s,
                                                                            nights:
                                                                                s.nights +
                                                                                1,
                                                                        },
                                                                    ),
                                                                )
                                                            }
                                                        >
                                                            ＋
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                            {rows([s], data).map(
                                                ({ date, w }) => (
                                                    <Daily
                                                        key={date}
                                                        date={date}
                                                        w={w}
                                                        s={s}
                                                        f={f}
                                                    />
                                                ),
                                            )}
                                            {shared ? (
                                                <p>{s.notes}</p>
                                            ) : (
                                                <textarea
                                                    aria-label="Stop notes"
                                                    rows={1}
                                                    placeholder="Add a note…"
                                                    value={s.notes}
                                                    onChange={(e) =>
                                                        save(
                                                            {
                                                                stops: ss.map(
                                                                    (x) =>
                                                                        x === s
                                                                            ? {
                                                                                  ...s,
                                                                                  notes: e
                                                                                      .target
                                                                                      .value,
                                                                              }
                                                                            : x,
                                                                ),
                                                            },
                                                            false,
                                                        )
                                                    }
                                                />
                                            )}
                                        </>
                                    )}
                                </article>
                                {!shared && i < ss.length - 1 && (
                                    <button
                                        className="insert"
                                        onClick={() => create(i + 1)}
                                    >
                                        ＋ Insert stop
                                    </button>
                                )}
                            </div>
                        ))}
                        {!shared &&
                            (editor(ss.length) ||
                                (!ss.length ? (
                                    <Editor
                                        initial={{
                                            id: v4(),
                                            name: "",
                                            date: today(),
                                            lat: 0,
                                            lon: 0,
                                            nights: 1,
                                            notes: "",
                                        }}
                                        editing={false}
                                        save={(s) => commit([s])}
                                        cancel={() => show("Map")}
                                    />
                                ) : (
                                    addButton
                                )))}
                    </>
                )}
                <footer className="trip-footer">
                    Weather and historical estimates by{" "}
                    <a href="https://open-meteo.com/">Open-Meteo</a>
                </footer>
                <Dialog open={!!dialog} onClose={() => open("")} fullWidth>
                    <DialogContent>
                        <div className="stack">
                            {dialog === "trips" ? (
                                <>
                                    <h2>My trips</h2>
                                    <button
                                        className="primary"
                                        onClick={() => activate(blank())}
                                    >
                                        New trip
                                    </button>
                                    {library.trips.map((x) => (
                                        <div key={x.id} className="row">
                                            <button onClick={() => activate(x)}>
                                                {title(x)} ·{" "}
                                                {x.stops[0]?.date || "Draft"}
                                            </button>
                                            <button
                                                onClick={() => {
                                                    if (
                                                        window.confirm(
                                                            "Delete " +
                                                                title(x) +
                                                                "?",
                                                        )
                                                    ) {
                                                        const trips =
                                                            library.trips.filter(
                                                                (a) =>
                                                                    a.id !==
                                                                    x.id,
                                                            );
                                                        if (!trips.length)
                                                            trips.push(blank());
                                                        write({
                                                            trips,
                                                            active:
                                                                x.id ===
                                                                library.active
                                                                    ? trips[0]
                                                                          .id
                                                                    : library.active,
                                                        });
                                                        reset();
                                                    }
                                                }}
                                            >
                                                Delete
                                            </button>
                                        </div>
                                    ))}
                                </>
                            ) : dialog === "share" ? (
                                <Share t={t} data={data} f={f} />
                            ) : null}
                            <button onClick={() => open("")}>Close</button>
                        </div>
                    </DialogContent>
                </Dialog>
            </main>
        </>
    );
}
