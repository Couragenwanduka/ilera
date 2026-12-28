package com.hospitalManagement.demo.billing;

/**
 * Paystack's transaction API. Card numbers never reach Ìlera: the patient pays on
 * Paystack's own page, and Paystack tells us the result.
 */
public interface PaystackClient {

	/**
	 * False when no secret key is set: online payment is off and patients pay at the
	 * desk.
	 */
	boolean enabled();

	/** Starts a transaction and returns the page the patient pays on. */
	String initialize(String email, long amountKobo, String reference, String callbackUrl);

	/** What Paystack says about a transaction now. */
	Verification verify(String reference);

	/**
	 * finished is true once Paystack will not change its mind. An abandoned page can
	 * still be paid later.
	 */
	record Verification(boolean success, boolean finished, long amountKobo, String currency, String channel) {
	}

}
