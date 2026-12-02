import { DeleteOutline, EditOutlined } from "@mui/icons-material";
import { Box, Button, IconButton, TextField, Tooltip, Typography } from "@mui/material";
import { useEffect, useState } from "react";
import dayjs from "dayjs";
import { useStore } from "../store";
import { useTempScaler } from "../hooks/useTempScaler";
import { TempChart } from "./TempChart";
import { interpretWeathercode } from "../utils/weatherUtils";

function DestinationCard({ destination, onRetry }: { destination: DestinationWithData; onRetry: () => void }) {
    const scaleTemp = useTempScaler();
    const { removeDestination, setEditingDestinationId, updateDestination } = useStore();
    const [visibleDays, setVisibleDays] = useState(16);
    const [noteText, setNoteText] = useState(destination.notes || "");
    const validForecasts = destination.forecasts.filter(
        (forecast): forecast is Forecast & { date: string } => forecast !== null
    );

    useEffect(() => {
        setNoteText(destination.notes || "");
    }, [destination.notes]);

    const start = dayjs(destination.fromDate);
    const end = dayjs(destination.toDate);
    const dateFormat = start.year() === end.year() ? "D MMM" : "D MMM YYYY";
    const dates = start.isSame(end, "day") ? start.format(dateFormat)
        : `${start.format(dateFormat)} – ${end.format(dateFormat)}`;

    return (
        <article className="trip-stop">
            <div className="trip-section-heading">
                <Box sx={{ overflowWrap: "anywhere", minWidth: 0 }}>
                    <Typography component="h3" variant="h6">{destination.name}</Typography>
                    <Typography variant="body2" color="text.secondary">{dates}</Typography>
                </Box>
                <Box display="flex">
                    <Tooltip title="Edit stop">
                        <IconButton aria-label={`Edit ${destination.name}`} onClick={() => setEditingDestinationId(destination.id)}>
                            <EditOutlined fontSize="small" />
                        </IconButton>
                    </Tooltip>
                    <Tooltip title="Remove stop">
                        <IconButton aria-label={`Remove ${destination.name}`} onClick={() => removeDestination(destination)}
                            sx={{ "&:hover": { color: "error.main" } }}>
                            <DeleteOutline fontSize="small" />
                        </IconButton>
                    </Tooltip>
                </Box>
            </div>
            {validForecasts.length < destination.forecasts.length && <Box role="status" sx={{ mb: 1.5 }}>
                {destination.forecastStatus === "error" ? (
                    <Typography variant="body2" color="text.secondary">
                        Couldn’t load the forecast. <Button size="small" onClick={onRetry}>Retry</Button>
                    </Typography>
                ) : <Typography variant="body2" color="text.secondary">
                    {destination.forecastStatus === "loading" ? "Loading forecast…" : validForecasts.length === 0
                        ? "No forecast available for these dates."
                        : `Forecast available for ${validForecasts.length} of ${destination.forecasts.length} days.`}
                </Typography>}
            </Box>}
            {validForecasts.length > 1 && <TempChart
                tempsMax={validForecasts.map((forecast) => forecast.tempMax)}
                tempsMin={validForecasts.map((forecast) => forecast.tempMin)}
                style={{ width: "100%", maxWidth: 480, marginBottom: 8 }}
            />}
            {destination.forecasts.slice(0, visibleDays).map((forecast, index) => {
                const date = start.add(index, "day");
                const weather = forecast ? interpretWeathercode(forecast.weathercode) : null;
                return (
                    <div className="trip-day" key={date.format("YYYY-MM-DD")}>
                        <Typography component="time" dateTime={date.format("YYYY-MM-DD")}
                            variant="body2" fontWeight={600}>{date.format("ddd, D MMM")}</Typography>
                        <div className="trip-conditions">
                            {weather && <span aria-hidden="true">{weather.icon}</span>}
                            <Typography variant="body2" color="text.secondary">
                                {weather?.label ?? (destination.forecastStatus === "loading" ? "Pending" : "No forecast")}
                            </Typography>
                        </div>
                        {forecast && <Typography variant="body2" sx={{ whiteSpace: "nowrap" }}>
                            <span aria-label="Low temperature" className="trip-low">{scaleTemp(forecast.tempMin)}</span>
                            {" / "}
                            <strong aria-label="High temperature">{scaleTemp(forecast.tempMax)}</strong>
                        </Typography>}
                    </div>
                );
            })}
            {visibleDays < destination.forecasts.length && <Button size="small" onClick={() => setVisibleDays(visibleDays + 16)}>
                Show more dates
            </Button>}
            <TextField fullWidth multiline size="small" label="Stop notes" placeholder="Packing list, bookings or reminders"
                sx={{ mt: 2 }} value={noteText} onChange={(event) => setNoteText(event.target.value)}
                onBlur={() => {
                    if (noteText !== (destination.notes || "")) updateDestination(destination.id, { notes: noteText });
                }}
            />
        </article>
    );
}

export default DestinationCard;
