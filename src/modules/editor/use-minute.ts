import { useSyncExternalStore } from "react";

const subscribe = (onChange: () => void) => {
    const timer = setInterval(onChange, 60_000);
    return () => clearInterval(timer);
};
const currentMinute = () => Math.floor(Date.now() / 60_000) * 60_000;

// Current time at minute resolution; 0 during server render.
export function useMinute() {
    return useSyncExternalStore(subscribe, currentMinute, () => 0);
}
