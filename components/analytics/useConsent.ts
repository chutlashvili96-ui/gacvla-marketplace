"use client";

import { useSyncExternalStore } from "react";
import { getConsent, subscribeConsent, type Consent } from "@/lib/analytics/client";

export const useConsent = () => useSyncExternalStore<Consent>(subscribeConsent, getConsent, () => "server");
