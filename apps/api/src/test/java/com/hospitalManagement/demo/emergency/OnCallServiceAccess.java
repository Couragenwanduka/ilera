package com.hospitalManagement.demo.emergency;

import java.time.LocalTime;

/** Opens the package-private night check to tests in other packages. */
public final class OnCallServiceAccess {

	private OnCallServiceAccess() {
	}

	public static boolean covers(LocalTime t) {
		return OnCallService.covers(t);
	}

}
