package com.hospitalManagement.demo.billing;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Checks that a webhook really came from Paystack: an HMAC-SHA512 of the body with our
 * secret key.
 */
@Component
public class PaystackSignature {

	private final byte[] key;

	public PaystackSignature(@Value("${paystack.secret-key:}") String secretKey) {
		this.key = (secretKey == null ? "" : secretKey.trim()).getBytes(StandardCharsets.UTF_8);
	}

	public boolean valid(String body, String signature) {
		if (key.length == 0 || body == null || signature == null) {
			return false;
		}
		return MessageDigest.isEqual(sign(body).getBytes(StandardCharsets.US_ASCII),
				signature.trim().toLowerCase().getBytes(StandardCharsets.US_ASCII));
	}

	public String sign(String body) {
		try {
			Mac mac = Mac.getInstance("HmacSHA512");
			mac.init(new SecretKeySpec(key, "HmacSHA512"));
			return HexFormat.of().formatHex(mac.doFinal(body.getBytes(StandardCharsets.UTF_8)));
		}
		catch (java.security.GeneralSecurityException e) {
			throw new IllegalStateException(e);
		}
	}

}
