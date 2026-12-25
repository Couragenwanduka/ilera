package com.hospitalManagement.demo.consent;

/** What a patient can say yes or no to, apart from their care itself. */
public enum ConsentKind {

	/** Share results and records with partner labs, pharmacies and insurers (HMOs). */
	SHARE_WITH_PARTNERS,

	/** Use de-identified records to train and check the hospital's prediction models. */
	MODEL_TRAINING,

	/** Send appointment and medicine reminders by SMS or email. */
	REMINDERS

}
