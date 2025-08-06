// This file configures the initialization of Sentry on the server.
// The config you add here will be used whenever the server handles a request.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: "https://e2be5ac3acf93049b91e2f6c5036e4bd@o4509742686339072.ingest.us.sentry.io/4509742709669888",

  // Define how likely traces are sampled. Adjust this value in production, or use tracesSampler for greater control.
  tracesSampleRate: 1,

  // Enable logs to be sent to Sentry
  enableLogs: true,

  // Ensure Sentry is enabled in all environments
  enabled: true,
  
  // Set the environment
  environment: process.env.NODE_ENV || 'development',
  
  // Log events in development for debugging
  beforeSend(event, hint) {
    if (process.env.NODE_ENV === 'development') {
      console.log('[Sentry Server] Capturing event:', event.event_id, event.level);
    }
    return event;
  },
});
