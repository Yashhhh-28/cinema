import { config } from './config';
import { app } from './app';
import { expireStale } from './services/booking.service';

app.listen(config.port, () => console.log(`API listening on :${config.port}`));

setInterval(() => expireStale().catch(console.error), 60_000).unref();
