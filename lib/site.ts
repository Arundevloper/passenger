// Read helpers for server components on the public page. Failures fall back
// to defaults so a database hiccup never takes the whole page down.

import { cache } from "react";
import { getBookings, getJourneys, getSettings } from "./data";
import { DEFAULT_SETTINGS } from "./defaults";

export const loadSettings = cache(async () => {
  try {
    return await getSettings();
  } catch (err) {
    console.error("[settings]", err);
    return DEFAULT_SETTINGS;
  }
});

export const loadTrainsOverview = cache(async () => {
  try {
    const [journeys, bookings] = await Promise.all([getJourneys(), getBookings()]);
    return journeys.map((journey) => {
      const tickets = bookings.filter((b) => b.journeyId === journey._id);
      return {
        journey,
        travellers: tickets.reduce((n, b) => n + b.passengers.length, 0),
      };
    });
  } catch (err) {
    console.error("[overview]", err);
    return [];
  }
});
