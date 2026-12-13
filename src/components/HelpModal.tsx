import { Dialog, DialogContent, Button } from "@mui/material";
export function HelpModal({
    open,
    onClose,
}: {
    open: boolean;
    onClose: () => void;
}) {
    return (
        <Dialog open={open} onClose={onClose}>
            <DialogContent>
                <h2>Plan your trip</h2>
                <p>
                    Choose a town or tap the map. Set nights to zero for a day
                    trip. Each new stop starts on the previous departure date.
                </p>
                <p>
                    Drag a stop number or use the arrows to reorder. Edit a stop
                    to change dates, or change Trip start to move the whole
                    trip.
                </p>
                <p>
                    Tap a day for details. Compare dates ranks covered forecasts
                    by your preferences. Historical averages give seasonal
                    context only.
                </p>
                <p>
                    Trips save in this browser. Share creates a snapshot that
                    fetches fresh weather when opened.
                </p>
                <Button onClick={onClose}>Close</Button>
            </DialogContent>
        </Dialog>
    );
}
