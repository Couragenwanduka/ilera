package com.hospitalManagement.demo.billing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

/** Which Paystack keys the API will start with. */
class PaystackKeyTest {

	private static final String BASE = "http://127.0.0.1:1";

	@Test
	void noKeyMeansOnlinePaymentIsOff() {
		var p = new PaystackHttpClient("", BASE, false);
		assertThat(p.enabled()).isFalse();
		assertThat(p.live()).isFalse();
	}

	@Test
	void aTestKeyMovesNoRealMoney() {
		var p = new PaystackHttpClient("sk_test_abc", BASE, false);
		assertThat(p.enabled()).isTrue();
		assertThat(p.live()).isFalse();
	}

	@Test
	void aLiveKeyNeedsPaystackLiveToo() {
		assertThatThrownBy(() -> new PaystackHttpClient("sk_live_abc", BASE, false))
			.hasMessageContaining("PAYSTACK_LIVE=true");
		assertThat(new PaystackHttpClient("sk_live_abc", BASE, true).live()).isTrue();
	}

	@Test
	void aPublicKeyIsRefused() {
		assertThatThrownBy(() -> new PaystackHttpClient("pk_test_abc", BASE, false)).hasMessageContaining("secret key");
	}

}
