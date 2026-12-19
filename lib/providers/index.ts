import { providerName, type ProviderName } from "../config.ts";
import { bolna } from "./bolna.ts";
import { demo } from "./demo.ts";
import { halloo } from "./halloo.ts";
import type { CallProvider } from "./types.ts";

const all: Record<ProviderName, CallProvider> = { demo, halloo, bolna };
export const currentProvider = () => all[providerName()];
/** An old call is always checked with the service that placed it. */
export const providerFor = (name: string) => all[name as ProviderName] ?? demo;
