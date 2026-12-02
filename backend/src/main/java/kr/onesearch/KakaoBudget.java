package kr.onesearch;

import java.time.Duration;
import java.util.ArrayDeque;
import java.util.function.LongSupplier;

// One instance per application process, shared by all Kakao APIs.
final class KakaoBudget {
    private final int concurrency;
    private final int perMinute;
    private final LongSupplier clock;
    private final ArrayDeque<Long> starts = new ArrayDeque<>();
    private int active;

    KakaoBudget(int concurrency, int perMinute, LongSupplier clock) {
        if (concurrency < 1 || perMinute < 1) throw new IllegalArgumentException("Kakao limits must be positive");
        this.concurrency = concurrency;
        this.perMinute = perMinute;
        this.clock = clock;
    }

    synchronized boolean acquire() {
        long now = clock.getAsLong();
        while (!starts.isEmpty() && now - starts.peekFirst() >= Duration.ofMinutes(1).toNanos()) starts.removeFirst();
        if (active >= concurrency || starts.size() >= perMinute) return false;
        starts.addLast(now);
        active++;
        return true;
    }

    synchronized void release() { active--; }
}
