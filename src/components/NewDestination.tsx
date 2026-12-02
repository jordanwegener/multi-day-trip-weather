import { useEffect, useRef, useState } from "react";
import { Autocomplete, Button, TextField, Typography } from "@mui/material";
import { Add, Check } from "@mui/icons-material";
import { LocalizationProvider, DatePicker } from "@mui/x-date-pickers";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import dayjs, { Dayjs } from "dayjs";
import { useGeocoder } from "../hooks/useGeocoder";
import { useStore } from "../store";

function NewDestination() {
    const { query, setQuery, results, isLoading, isError, retry } = useGeocoder();
    const { addDestination, updateDestination, editingDestinationId, setEditingDestinationId, destinations } = useStore();
    const [selectedPlace, setSelectedPlace] = useState<GeocodedPlace | null>(null);
    const [fromDate, setFromDate] = useState<Dayjs | null>(null);
    const [toDate, setToDate] = useState<Dayjs | null>(null);
    const [fromError, setFromError] = useState<string | null>(null);
    const [toError, setToError] = useState<string | null>(null);
    const placeInput = useRef<HTMLInputElement>(null);
    const editingDestination = destinations.find((stop) => stop.id === editingDestinationId);

    useEffect(() => {
        if (!editingDestination) return;
        setFromDate(dayjs(editingDestination.fromDate));
        setToDate(dayjs(editingDestination.toDate));
        setSelectedPlace({
            id: editingDestination.id,
            label: editingDestination.name,
            coordinates: editingDestination.coords,
        });
        setQuery(editingDestination.name);
        placeInput.current?.focus();
    }, [editingDestination, setQuery]);

    const cancelEdit = () => {
        setEditingDestinationId(null);
        setSelectedPlace(null);
        setFromDate(null);
        setToDate(null);
        setQuery("");
    };

    const validDates = fromDate?.isValid() && toDate?.isValid()
        && !fromError && !toError && !toDate.isBefore(fromDate, "day");
    const canSave = Boolean(selectedPlace && validDates);

    return (
        <section className="trip-planner" aria-labelledby="stop-heading">
            <Typography component="h2" variant="h5" id="stop-heading">
                {editingDestination ? "Edit stop" : "Add a stop"}
            </Typography>
            <form className="trip-form" onSubmit={(event) => {
                event.preventDefault();
                if (!canSave || !selectedPlace || !fromDate || !toDate) return;
                const stop = {
                    name: selectedPlace.label,
                    coords: selectedPlace.coordinates,
                    fromDate: fromDate.startOf("day").toDate(),
                    toDate: toDate.startOf("day").toDate(),
                };
                if (editingDestination) {
                    updateDestination(editingDestination.id, stop);
                    cancelEdit();
                    return;
                }
                addDestination(stop);
                const nextDay = toDate.add(1, "day");
                setSelectedPlace(null);
                setQuery("");
                setFromDate(nextDay);
                setToDate(nextDay);
                placeInput.current?.focus();
            }}>
                <Autocomplete
                    options={results}
                    filterOptions={(options) => options}
                    isOptionEqualToValue={(option, value) => option.id === value.id}
                    loading={isLoading}
                    loadingText="Searching for places…"
                    noOptionsText={isError ? "Place search is unavailable" : query.trim().length < 2
                        ? "Enter at least two characters" : "No matching destinations"}
                    onInputChange={(_, value, reason) => {
                        setQuery(value);
                        if (reason !== "reset") setSelectedPlace(null);
                    }}
                    inputValue={query}
                    value={selectedPlace}
                    onChange={(_, value) => {
                        setSelectedPlace(value);
                        setQuery(value?.label ?? "");
                    }}
                    renderInput={(params) => <TextField
                        {...params}
                        size="small"
                        label="Destination"
                        placeholder="Search for a town or city"
                        InputLabelProps={{ ...params.InputLabelProps, shrink: true }}
                        inputRef={placeInput}
                        helperText={isError && <Button size="small" onClick={retry}>Retry place search</Button>}
                    />}
                />

                <LocalizationProvider dateAdapter={AdapterDayjs}>
                    <DatePicker
                        label="Arrival"
                        inputFormat="DD/MM/YYYY"
                        disablePast
                        value={fromDate}
                        onError={setFromError}
                        onChange={(value) => {
                            setFromDate(value);
                            if (value?.isValid() && (!toDate || toDate.isBefore(value, "day"))) setToDate(value);
                        }}
                        renderInput={(params) => <TextField {...params} size="small" fullWidth
                            helperText={fromError ? "Enter today’s date or later" : undefined} />}
                    />
                    <DatePicker
                        label="Departure"
                        inputFormat="DD/MM/YYYY"
                        disablePast
                        minDate={fromDate?.isValid() ? fromDate : undefined}
                        value={toDate}
                        onError={setToError}
                        onChange={setToDate}
                        renderInput={(params) => <TextField {...params} size="small" fullWidth
                            helperText={toError ? "Enter a date on or after arrival" : undefined} />}
                    />
                </LocalizationProvider>
                <div className="trip-form-actions">
                    <Button type="submit" variant="contained" disableElevation disabled={!canSave} startIcon={editingDestination ? <Check /> : <Add />}>
                        {editingDestination ? "Save stop" : "Add stop"}
                    </Button>
                    {editingDestination && <Button onClick={cancelEdit}>Cancel</Button>}
                </div>
            </form>
        </section>
    );
}

export default NewDestination;
