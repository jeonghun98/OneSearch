package kr.onesearch;

import java.time.Duration;
import java.util.concurrent.TimeUnit;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

/** Counters belong to one explicitly started local experiment server, never to normal traffic. */
@Component
@ConditionalOnProperty(name = "onesearch.experiment.enabled", havingValue = "true")
final class ExperimentMeter {
    final int budget;
    final int perMinute;
    private final long intervalNanos;
    private long lastStart;
    int externalStarts;
    int localRejections;
    int upstreamLimits;
    int authFailures;
    String stopped;
    private volatile Thread owner;

    ExperimentMeter(@Value("${onesearch.experiment.budget}") int budget,
                    @Value("${onesearch.experiment.per-minute}") int perMinute) {
        if (budget < 1 || perMinute < 1) throw new IllegalArgumentException("Positive experiment limits required");
        this.budget = budget;
        this.perMinute = perMinute;
        this.intervalNanos = (Duration.ofMinutes(1).toNanos() + perMinute - 1) / perMinute;
    }

    void enter() { owner = Thread.currentThread(); }
    void leave() { owner = null; }
    boolean ownsThread() { return Thread.currentThread() == owner; }

    boolean beforeSend() {
        if (!ownsThread()) return false;
        if (externalStarts >= budget) {
            localLimit();
            return false;
        }
        try {
            if (externalStarts > 0) TimeUnit.NANOSECONDS.sleep(intervalNanos - (System.nanoTime() - lastStart));
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            localLimit();
            return false;
        }
        return true;
    }

    void sent() {
        lastStart = System.nanoTime();
        externalStarts++;
    }

    void localLimit() {
        localRejections++;
        stopped = "LOCAL_LIMIT";
    }

    void received(Status status, boolean authFailure) {
        if (authFailure) {
            authFailures++;
            stopped = "AUTH_FAILURE";
        } else if (status == Status.RATE_LIMITED) {
            upstreamLimits++;
            stopped = "UPSTREAM_LIMIT";
        }
    }
}
