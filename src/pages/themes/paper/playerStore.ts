import { useSyncExternalStore } from "react";

let isOpen = false;
const listeners = new Set<() => void>();

function emit() {
    listeners.forEach(listener => listener());
}

export function openPaperPlayer() {
    if (isOpen) {
        return;
    }
    isOpen = true;
    emit();
}

export function closePaperPlayer() {
    if (!isOpen) {
        return;
    }
    isOpen = false;
    emit();
}

export function isPaperPlayerOpen() {
    return isOpen;
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

export function usePaperPlayerOpen() {
    return useSyncExternalStore(
        subscribe,
        isPaperPlayerOpen,
        isPaperPlayerOpen,
    );
}