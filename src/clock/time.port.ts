/** The runner's hold on time: the one seam `clock` pins through, whichever runner runs the test. */
export type TimePort = {
    /** Move the pinned time forward; with the scheduler taken, fire the timers that came due. */
    readonly advance: (ms: number) => Promise<void>;
    /** Whether a clock is pinned already, by `clock` or by the runner's own timers. */
    readonly isPinned: () => boolean;
    /** Pin `Date` at `now`; the scheduler stays real. */
    readonly pinCalendar: (now: Date) => void;
    /** Take the scheduler as well as the calendar, at `now` or at the real instant. */
    readonly pinScheduler: (now: Date | undefined) => void;
    /** Give the real calendar and scheduler back. */
    readonly release: () => void;
};
