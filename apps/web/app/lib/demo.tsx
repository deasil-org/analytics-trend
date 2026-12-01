import { createContext, useContext } from "react";

// Whether the screen being drawn is the public demo's.
// The shell says so once, for whatever a screen holds that the demo leaves out
// and that is drawn too far down to be handed the context: a report's
// Download CSV.
const DemoContext = createContext(false);

export const DemoProvider = DemoContext.Provider;

export function useDemo(): boolean {
    return useContext(DemoContext);
}
