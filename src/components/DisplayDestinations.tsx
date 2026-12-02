import { Box, Typography } from "@mui/material";
import { RouteOutlined } from "@mui/icons-material";
import DestinationCard from "./DestinationCard";
import { useForecast } from "../hooks/useForecast";
import useStore from "../store";
import TripSummary from "./TripSummary";
import { TripPersistenceControls } from "./TripPersistenceControls";

function DisplayDestinations() {
    const destinations = useStore((state) => state.destinations);
    const { stops: forecast, retryForecast } = useForecast(destinations);

    return (
        <section className="trip-itinerary" aria-labelledby="itinerary-heading">
            <div className="trip-section-heading">
                <Box>
                    <Typography component="h2" variant="h5" id="itinerary-heading">Itinerary</Typography>
                    <Typography color="text.secondary" variant="body2">
                        {destinations.length === 1 ? "1 stop" : `${destinations.length} stops`}
                    </Typography>
                </Box>
                <TripPersistenceControls />
            </div>

            {forecast.length > 0 ? (
                <>
                    <TripSummary forecast={forecast} />
                    <div className="trip-stop-list">
                        {forecast.map((destination) => (
                            <DestinationCard key={destination.id} destination={destination} onRetry={() => retryForecast(destination.coords)} />
                        ))}
                    </div>
                </>
            ) : (
                <div className="trip-empty">
                    <span className="trip-empty-icon"><RouteOutlined /></span>
                    <Typography component="h3" variant="h6">Your route starts here</Typography>
                    <Typography variant="body2" color="text.secondary">Add your first stop to see its daily forecast.</Typography>
                </div>
            )}
        </section>
    );
}

export default DisplayDestinations;
