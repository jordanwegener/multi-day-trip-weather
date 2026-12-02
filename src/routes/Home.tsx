import AddDestination from "../components/NewDestination";
import DisplayDestinations from "../components/DisplayDestinations";
import { Header } from "../components/Header";

export function Home() {
    return (
        <>
            <Header />
            <main className="trip-main">
                <section className="trip-hero" aria-labelledby="page-title">
                    <div className="trip-hero-copy">
                        <h1 id="page-title">Weather for<br />every stop.</h1>
                        <p>Build your itinerary and see what the weather has in store along the way.</p>
                    </div>
                </section>
                <AddDestination />
                <DisplayDestinations />
                <footer className="trip-footer">
                    Weather data by <a href="https://open-meteo.com/">Open-Meteo</a>
                </footer>
            </main>
        </>
    );
}
