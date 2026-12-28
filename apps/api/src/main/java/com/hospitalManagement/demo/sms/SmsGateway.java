package com.hospitalManagement.demo.sms;

/** Sends one text message. The real one is BulkSMS Nigeria; tests swap in their own. */
public interface SmsGateway {

	/** True when a token is set and sending is switched on. */
	boolean enabled();

	/**
	 * Sends to a number in +234 form. Returns the provider's message id; throws
	 * {@link SmsFailure} when the provider refuses or cannot be reached.
	 */
	String send(String to, String body, String reference);

	class SmsFailure extends RuntimeException {

		public SmsFailure(String message) {
			super(message);
		}

	}

}
