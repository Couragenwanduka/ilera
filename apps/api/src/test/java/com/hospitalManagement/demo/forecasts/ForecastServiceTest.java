package com.hospitalManagement.demo.forecasts;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import com.hospitalManagement.demo.forecasts.ForecastService.StayRow;
import com.hospitalManagement.demo.forecasts.ForecastViews.StockLine;
import com.hospitalManagement.demo.forecasts.ForecastViews.StockStatus;
import com.hospitalManagement.demo.forecasts.ForecastViews.WardOutlook;

class ForecastServiceTest {

	private static final LocalDate TODAY = LocalDate.of(2026, 12, 26);

	private static final UUID WARD = UUID.randomUUID();

	private static StockLine stock(int inStock, int reorder, int used, double history) {
		return ForecastService.stockLine(UUID.randomUUID(), "Med", "1 mg", "tablet", inStock, reorder, used, history,
				TODAY);
	}

	@Test
	void stockLastsWhatIsOnTheShelfDividedByDailyUse() {
		StockLine l = stock(300, 50, 280, 28);
		assertThat(l.perDay()).isEqualTo(10.0);
		assertThat(l.daysLeft()).isEqualTo(30);
		assertThat(l.runsOutOn()).isEqualTo(TODAY.plusDays(30));
		assertThat(l.status()).isEqualTo(StockStatus.OK);
		assertThat(stock(150, 50, 280, 28).status()).isEqualTo(StockStatus.ORDER_SOON);
		assertThat(stock(70, 50, 280, 28).status()).isEqualTo(StockStatus.ORDER_NOW);
	}

	@Test
	void stockBelowTheReorderLineIsOrderNowWhateverTheHistory() {
		assertThat(stock(10, 50, 0, 2).status()).isEqualTo(StockStatus.ORDER_NOW);
		assertThat(stock(10, 50, 1, 28).status()).isEqualTo(StockStatus.ORDER_NOW);
	}

	@Test
	void stockMakesNoGuessWithoutAWeekOfRecordsOrRecentUse() {
		StockLine young = stock(300, 50, 40, 3);
		assertThat(young.status()).isEqualTo(StockStatus.NOT_ENOUGH_HISTORY);
		assertThat(young.daysLeft()).isNull();
		assertThat(stock(300, 50, 0, 28).status()).isEqualTo(StockStatus.NO_RECENT_USE);
	}

	@Test
	void bedsFreeUpOnTheDoctorsDayOrTheWardsUsualStay() {
		List<StayRow> stays = List.of(
				// Doctor says home in 2 days.
				new StayRow(WARD, TODAY.minusDays(1), TODAY.plusDays(2)),
				// Admitted 2 days ago, usual stay 4 days: home in 2 days.
				new StayRow(WARD, TODAY.minusDays(2), null),
				// Overdue: home from today.
				new StayRow(WARD, TODAY.minusDays(9), TODAY.minusDays(1)));
		WardOutlook w = ForecastService.outlook(WARD, "Ward 2", 10, stays,
				List.of(new StayRow(WARD, TODAY, null)), 4.0, TODAY);
		assertThat(w.fromDoctor()).isEqualTo(2);
		// The waiting one, with no day given, is guessed by the usual stay too.
		assertThat(w.fromHistory()).isEqualTo(2);
		assertThat(w.waiting()).isEqualTo(1);
		assertThat(w.unknown()).isZero();
		// Today: the overdue one goes; 2 stay, plus 1 waiting.
		assertThat(w.days().get(0).inUse()).isEqualTo(3);
		assertThat(w.days().get(1).inUse()).isEqualTo(3);
		assertThat(w.days().get(2).inUse()).isEqualTo(1);
		assertThat(w.days().get(2).free()).isEqualTo(9);
		// The waiting one (usual stay 4 days) goes home on day 4.
		assertThat(w.days().get(4).inUse()).isZero();
		assertThat(w.days()).hasSize(7);
	}

	@Test
	void withNoHistoryAStayWithoutADayCountsAllWeek() {
		WardOutlook w = ForecastService.outlook(WARD, "ICU", 4, List.of(new StayRow(WARD, TODAY, null)), List.of(), null,
				TODAY);
		assertThat(w.unknown()).isEqualTo(1);
		assertThat(w.days().get(6).inUse()).isEqualTo(1);
		assertThat(w.usualStayDays()).isNull();
	}

	@Test
	void chanceOfMissingPullsThePatientsRecordTowardsTheUsualRate() {
		// No record: the usual rate.
		assertThat(ForecastService.chance(0, 0, 0.2)).isEqualTo(0.2);
		// Missed 1 of 1: (1 + 0.4) / 3.
		assertThat(ForecastService.chance(1, 0, 0.2)).isEqualTo(0.47);
		// Kept 8 of 8: (0 + 0.4) / 10.
		assertThat(ForecastService.chance(0, 8, 0.2)).isEqualTo(0.04);
		assertThat(ForecastService.chance(3, 1, null)).isNull();
		assertThat(ForecastService.remind(1, null)).isTrue();
		assertThat(ForecastService.remind(0, null)).isFalse();
		assertThat(ForecastService.remind(0, 0.47)).isTrue();
	}

	@Test
	void medianOfOddAndEvenLists() {
		assertThat(ForecastService.median(List.of(5.0, 1.0, 3.0))).isEqualTo(3.0);
		assertThat(ForecastService.median(List.of(4.0, 1.0, 3.0, 2.0))).isEqualTo(2.5);
	}

}
