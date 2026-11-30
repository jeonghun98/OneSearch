package kr.onesearch;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.concurrent.atomic.AtomicLong;
import org.junit.jupiter.api.Test;

class KakaoBudgetTest {
    @Test
    void countsStartedCallsAndRecoversAfterTheRollingWindow() {
        var clock = new AtomicLong();
        var budget = new KakaoBudget(1, 2, clock::get);
        assertThat(budget.acquire()).isTrue();
        assertThat(budget.acquire()).isFalse();
        budget.release();
        clock.incrementAndGet();
        assertThat(budget.acquire()).isTrue();
        budget.release();
        assertThat(budget.acquire()).isFalse();
        clock.set(Duration.ofMinutes(1).toNanos());
        assertThat(budget.acquire()).isTrue();
        budget.release();
        assertThat(budget.acquire()).isFalse();
    }
}
