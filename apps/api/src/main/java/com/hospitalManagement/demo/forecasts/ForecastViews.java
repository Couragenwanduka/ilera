package com.hospitalManagement.demo.forecasts;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * What the forecast endpoints send. Each answer says how it was worked out (basis),
 * because these are simple counts from past records, not a trained model, and staff
 * should know that.
 */
public final class ForecastViews {

	private ForecastViews() {
	}

	// ---- Stock
	// ----------------------------------------------------------------------------

	public enum StockStatus {

		/** Below the reorder line, or about a week left. */
		ORDER_NOW,
		/** About three weeks left or less. */
		ORDER_SOON, OK,
		/** Nothing given out in the last four weeks. */
		NO_RECENT_USE,
		/** Less than a week of records: no guess yet. */
		NOT_ENOUGH_HISTORY

	}

	public record StockLine(UUID medicineId, String name, String strength, String form, int inStock, int reorderLevel,
			int usedLast28Days, Double perDay, Integer daysLeft, LocalDate runsOutOn, StockStatus status) {
	}

	public record Stock(List<StockLine> medicines, String basis) {
	}

	// ---- Beds
	// -----------------------------------------------------------------------------

	public record BedDay(LocalDate date, int inUse, int free) {
	}

	/**
	 * @param fromDoctor stays whose day home the doctor gave at admission
	 * @param fromHistory stays guessed from how long past patients on the ward stayed
	 * @param unknown stays with no guess: counted as staying all week
	 */
	public record WardOutlook(UUID wardId, String name, int beds, int inUse, int waiting, List<BedDay> days,
			int fromDoctor, int fromHistory, int unknown, Double usualStayDays) {
	}

	public record Beds(List<WardOutlook> wards, String basis) {
	}

	// ---- Missed appointments
	// -------------------------------------------------------------

	/**
	 * @param chance the estimated chance of missing, 0 to 1; null when there is too
	 * little history
	 * @param remind worth a reminder call
	 * @param textOk the patient said yes to text reminders
	 * @param text what happened to this visit's text reminder (SENT, FAILED, OFF,
	 * NO_NUMBER), or null if none was tried
	 */
	public record Booking(UUID appointmentId, LocalDate date, String time, UUID patientId, String patient,
			String hospitalNumber, String doctor, int missedBefore, int keptBefore, Double chance, boolean remind,
			boolean textOk, String text) {
	}

	/**
	 * @param usualRate the share of bookings missed in the last 180 days, or null with
	 * too few
	 */
	public record Missed(List<Booking> bookings, Double usualRate, int bookingsInHistory, String basis) {
	}

}
