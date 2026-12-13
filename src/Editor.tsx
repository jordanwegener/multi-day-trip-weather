import { useState } from "react";
import { Autocomplete, TextField } from "@mui/material";
import { useGeocoder } from "./hooks/useGeocoder";
import { Stop, end, diff } from "./planner";
export function Editor({
    initial,
    save,
    cancel,
    editing,
}: {
    initial: Stop;
    save: (s: Stop, move: boolean) => void;
    cancel: () => void;
    editing: boolean;
}) {
    const [s, set] = useState(initial),
        [move, toggle] = useState(true);
    const g = useGeocoder();
    const [query, type] = useState(s.name);
    const [located, locate] = useState(!!s.name);
    const valid =
        located &&
        s.name &&
        s.date &&
        Number.isInteger(s.nights) &&
        s.nights >= 0 &&
        s.nights <= 365;
    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                if (valid) save(s, move);
            }}
        >
            <h2>{editing ? "Edit stop" : "Add a stop"}</h2>
            <Autocomplete
                options={g.results}
                filterOptions={(a) => a}
                inputValue={query}
                loading={g.isLoading}
                noOptionsText={
                    g.isError
                        ? "Search unavailable"
                        : query.length < 2
                          ? "Enter a town or city"
                          : "No results"
                }
                onInputChange={(_, v, r) => {
                    if (r !== "reset") {
                        type(v);
                        locate(false);
                        g.setQuery(v);
                        set({ ...s, name: "" });
                    }
                }}
                onChange={(_, p) => {
                    if (p) {
                        locate(true);
                        set({ ...s, name: p.label, ...p.coordinates });
                        type(p.label);
                        g.setQuery("");
                    }
                }}
                renderInput={(params) => (
                    <TextField
                        {...params}
                        autoFocus={editing || !!initial.name}
                        size="small"
                        label="Destination"
                        placeholder="Search for a town or city"
                        InputLabelProps={{ shrink: true }}
                    />
                )}
            />
            {g.isError && (
                <button type="button" onClick={g.retry}>
                    Retry search
                </button>
            )}
            {initial.name && (
                <label>
                    Display name
                    <input
                        value={s.name}
                        onChange={(e) => {
                            set({ ...s, name: e.target.value });
                            type(e.target.value);
                        }}
                    />
                </label>
            )}
            <div className="fields">
                <label>
                    Arrival
                    <input
                        type="date"
                        required
                        value={s.date}
                        onChange={(e) => set({ ...s, date: e.target.value })}
                    />
                </label>
                <label>
                    Nights
                    <input
                        type="number"
                        min="0"
                        max="365"
                        required
                        value={s.nights}
                        onChange={(e) => set({ ...s, nights: +e.target.value })}
                    />
                </label>
                <label>
                    Departure
                    <input
                        type="date"
                        min={s.date}
                        value={s.date ? end(s) : ""}
                        onChange={(e) => {
                            if (e.target.value)
                                set({
                                    ...s,
                                    nights: diff(e.target.value, s.date),
                                });
                        }}
                    />
                </label>
            </div>
            <div className="actions">
                <button type="button" onClick={() => set({ ...s, nights: 0 })}>
                    Day trip
                </button>
                <label>
                    <input
                        type="checkbox"
                        checked={move}
                        onChange={() => toggle(!move)}
                    />
                    Shift later stops
                </label>
            </div>
            <div className="actions">
                <button className="primary" disabled={!valid}>
                    {editing ? "Save stop" : "Add stop"}
                </button>
                <button type="button" onClick={cancel}>
                    Cancel
                </button>
            </div>
        </form>
    );
}
