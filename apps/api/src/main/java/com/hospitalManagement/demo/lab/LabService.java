package com.hospitalManagement.demo.lab;

import com.hospitalManagement.demo.billing.BillingService;
import com.hospitalManagement.demo.billing.Charge;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.doctors.DoctorRepository;
import com.hospitalManagement.demo.patients.Patient;
import com.hospitalManagement.demo.patients.PatientRepository;
import com.hospitalManagement.demo.staff.StaffNames;
import com.hospitalManagement.demo.visits.PatientSummaries;
import com.hospitalManagement.demo.visits.VisitViews.PatientSummary;

/** Tests the doctor orders, the lab's reports, and the doctor's sign-off before a patient sees them. */
@Service
public class LabService {

	private static final Set<LabOrder.Status> OPEN = EnumSet.of(LabOrder.Status.ORDERED, LabOrder.Status.COLLECTED);

	private static final Set<LabOrder.Status> REPORTED = EnumSet.of(LabOrder.Status.RESULTED, LabOrder.Status.SIGNED);

	/** Worst first: what the doctor must look at before anything else. */
	private static final List<LabResultValue.Flag> SEVERITY = List.of(LabResultValue.Flag.CRITICAL,
			LabResultValue.Flag.ABNORMAL, LabResultValue.Flag.HIGH, LabResultValue.Flag.LOW,
			LabResultValue.Flag.NORMAL);

	private final LabOrderRepository orders;

	private final LabResultRepository results;

	private final PatientRepository patients;

	private final DoctorRepository doctors;

	private final PatientSummaries summaries;

	private final StaffNames staffNames;

	private final JdbcTemplate jdbc;

	private final BillingService billing;

	private final Clock clock;

	public LabService(LabOrderRepository orders, LabResultRepository results, PatientRepository patients,
			DoctorRepository doctors, PatientSummaries summaries, StaffNames staffNames, JdbcTemplate jdbc,
			BillingService billing, Clock clock) {
		this.orders = orders;
		this.results = results;
		this.patients = patients;
		this.doctors = doctors;
		this.summaries = summaries;
		this.staffNames = staffNames;
		this.jdbc = jdbc;
		this.billing = billing;
		this.clock = clock;
	}

	// ---- Catalogue ------------------------------------------------------------------------

	public List<LabViews.Test> tests() {
		Map<String, List<LabViews.TestItem>> items = new LinkedHashMap<>();
		jdbc.query("SELECT test_code, label, unit FROM lab_test_item ORDER BY test_code, position",
				rs -> {
					items.computeIfAbsent(rs.getString(1), k -> new ArrayList<>())
						.add(new LabViews.TestItem(rs.getString(2), rs.getString(3)));
				});
		return jdbc.query("SELECT code, name, kind FROM lab_test ORDER BY position",
				(rs, i) -> new LabViews.Test(rs.getString(1), rs.getString(2), rs.getString(3),
						items.getOrDefault(rs.getString(1), List.of())));
	}

	private Map<String, LabViews.Test> catalogue() {
		return tests().stream().collect(Collectors.toMap(LabViews.Test::code, Function.identity()));
	}

	// ---- Orders ---------------------------------------------------------------------------

	@Transactional
	public List<LabViews.Order> order(UUID doctorId, LabViews.NewOrder in) {
		Patient p = patients.findById(in.patientId())
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that patient."));
		Map<String, LabViews.Test> tests = catalogue();
		List<String> codes = in.tests().stream().map(String::trim).distinct().toList();
		for (String code : codes) {
			if (!tests.containsKey(code)) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "There is no test called " + code + ".");
			}
			// Two tubes for the same test help nobody: say so instead.
			if (!orders.findByPatientIdAndTestCodeAndStatusIn(p.getId(), code, OPEN).isEmpty()) {
				throw new ResponseStatusException(HttpStatus.CONFLICT,
						tests.get(code).name() + " is already ordered for " + p.getFirstName() + " and waiting.");
			}
		}
		OffsetDateTime now = OffsetDateTime.now(clock);
		String note = in.note() == null || in.note().isBlank() ? null : in.note().trim();
		List<LabOrder> saved = new ArrayList<>();
		for (String code : codes) {
			LabOrder o = new LabOrder();
			o.setPatient(p);
			o.setVisitId(in.visitId());
			o.setTestCode(code);
			o.setPriority(in.priority());
			o.setNote(note);
			o.setStatus(LabOrder.Status.ORDERED);
			o.setOrderedBy(doctors.getReferenceById(doctorId));
			o.setOrderedAt(now);
			saved.add(orders.saveAndFlush(o));
			billing.charge(p.getId(), Charge.Kind.LAB, code, tests.get(code).name(), 1, "LAB_ORDER", o.getId());
		}
		return views(saved);
	}

	/** A doctor's own orders from the last two days, newest first. */
	@Transactional(readOnly = true)
	public List<LabViews.Order> recentFor(UUID doctorId) {
		return views(orders.findByOrderedByIdAndOrderedAtAfterOrderByOrderedAtDesc(doctorId,
				OffsetDateTime.now(clock).minus(Duration.ofDays(2))));
	}

	/** Everything still waiting for a sample or a result, oldest first. For the lab and nurses. */
	@Transactional(readOnly = true)
	public List<LabViews.Order> open() {
		List<LabOrder> list = new ArrayList<>(orders.findByStatusInOrderByOrderedAt(OPEN));
		list.sort(Comparator.comparing((LabOrder o) -> o.getPriority() != LabOrder.Priority.URGENT)
			.thenComparing(LabOrder::getOrderedAt));
		return views(list);
	}

	@Transactional
	public LabViews.Order cancel(UUID orderId, UUID doctorId) {
		LabOrder o = find(orderId);
		if (!o.getOrderedBy().getId().equals(doctorId)) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the doctor who ordered it can cancel it.");
		}
		if (!OPEN.contains(o.getStatus())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "The result is already in, so it cannot be cancelled.");
		}
		o.setStatus(LabOrder.Status.CANCELLED);
		o.setCancelledAt(OffsetDateTime.now(clock));
		billing.voidFor("LAB_ORDER", o.getId());
		return views(List.of(o)).get(0);
	}

	@Transactional
	public LabViews.Order collect(UUID orderId, UUID by) {
		LabOrder o = find(orderId);
		if (o.getStatus() != LabOrder.Status.ORDERED) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "This sample was already taken, or the order is closed.");
		}
		o.setStatus(LabOrder.Status.COLLECTED);
		o.setCollectedBy(by);
		o.setCollectedAt(OffsetDateTime.now(clock));
		return views(List.of(o)).get(0);
	}

	// ---- Results --------------------------------------------------------------------------

	@Transactional
	public LabViews.Result report(UUID orderId, UUID by, LabViews.Report in) {
		LabOrder o = find(orderId);
		if (!OPEN.contains(o.getStatus())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "This order already has a result, or was cancelled.");
		}
		LabResult r = new LabResult();
		r.setOrderId(o.getId());
		r.setSummary(in.summary() == null || in.summary().isBlank() ? null : in.summary().trim());
		r.setReportedBy(by);
		r.setReportedAt(OffsetDateTime.now(clock));
		int position = 1;
		for (LabViews.ReportLine line : in.values()) {
			LabResultValue v = new LabResultValue();
			v.setResult(r);
			v.setPosition(position++);
			v.setLabel(line.label().trim());
			v.setValue(line.value().trim());
			v.setValueNumeric(numberIn(line.value()));
			v.setUnit(blankToNull(line.unit()));
			v.setRangeText(blankToNull(line.range()));
			v.setFlag(line.flag());
			r.getValues().add(v);
		}
		results.save(r);
		o.setStatus(LabOrder.Status.RESULTED);
		return detail(r, o);
	}

	/** Results waiting for this doctor: critical first, then anything outside range, then oldest. */
	@Transactional(readOnly = true)
	public List<LabViews.ResultSummary> toReview(UUID doctorId) {
		List<LabOrder> mine = orders.findByOrderedByIdAndStatusOrderByOrderedAt(doctorId, LabOrder.Status.RESULTED);
		Map<UUID, LabViews.Order> views = views(mine).stream()
			.collect(Collectors.toMap(LabViews.Order::id, Function.identity()));
		return results.findByOrderIdIn(views.keySet())
			.stream()
			.map(r -> new LabViews.ResultSummary(r.getId(), views.get(r.getOrderId()), r.getReportedAt(),
					worst(r).name(), r.getSignedAt() != null))
			.sorted(Comparator.comparing((LabViews.ResultSummary s) -> SEVERITY.indexOf(LabResultValue.Flag.valueOf(s.worstFlag())))
				.thenComparing(LabViews.ResultSummary::reportedAt))
			.toList();
	}

	@Transactional(readOnly = true)
	public LabViews.Result result(UUID resultId) {
		LabResult r = findResult(resultId);
		return detail(r, find(r.getOrderId()));
	}

	@Transactional
	public LabViews.Result sign(UUID resultId, UUID doctorId, String message) {
		LabResult r = findResult(resultId);
		LabOrder o = find(r.getOrderId());
		if (!o.getOrderedBy().getId().equals(doctorId)) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the doctor who ordered this test can sign it off.");
		}
		if (o.getStatus() != LabOrder.Status.RESULTED) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "This result is already signed.");
		}
		r.setSignedBy(doctorId);
		r.setSignedAt(OffsetDateTime.now(clock));
		r.setPatientMessage(message.trim());
		o.setStatus(LabOrder.Status.SIGNED);
		return detail(r, o);
	}

	/** A patient's results. Patients see only signed ones; staff see everything reported. */
	@Transactional(readOnly = true)
	public List<LabViews.PatientResult> forPatient(UUID patientId, boolean signedOnly) {
		Map<String, LabViews.Test> tests = catalogue();
		List<LabOrder> list = orders.findByPatientIdOrderByOrderedAtDesc(patientId)
			.stream()
			.filter(o -> signedOnly ? o.getStatus() == LabOrder.Status.SIGNED : REPORTED.contains(o.getStatus()))
			.toList();
		Map<UUID, LabResult> byOrder = results.findByOrderIdIn(list.stream().map(LabOrder::getId).toList())
			.stream()
			.collect(Collectors.toMap(LabResult::getOrderId, Function.identity()));
		return list.stream().filter(o -> byOrder.containsKey(o.getId())).map(o -> {
			LabResult r = byOrder.get(o.getId());
			LabViews.Test t = tests.get(o.getTestCode());
			return new LabViews.PatientResult(r.getId(), o.getReference(), t.name(), t.kind(), r.getReportedAt(),
					r.getSignedAt(), staffNames.of(r.getSignedBy()), r.getPatientMessage(), values(r, o));
		}).toList();
	}

	/** For the audit log. */
	@Transactional(readOnly = true)
	public UUID patientOfOrder(UUID orderId) {
		return find(orderId).getPatient().getId();
	}

	@Transactional(readOnly = true)
	public UUID patientOfResult(UUID resultId) {
		return find(findResult(resultId).getOrderId()).getPatient().getId();
	}

	// ---- Helpers ----------------------------------------------------------------------------

	private LabViews.Result detail(LabResult r, LabOrder o) {
		return new LabViews.Result(r.getId(), views(List.of(o)).get(0), r.getSummary(), r.getReportedAt(),
				staffNames.of(r.getReportedBy()), values(r, o), worst(r).name(), r.getSignedAt(),
				staffNames.of(r.getSignedBy()), r.getPatientMessage());
	}

	/** Each value with up to three earlier readings of the same thing for this patient. */
	private List<LabViews.Value> values(LabResult r, LabOrder o) {
		List<LabOrder> earlier = orders
			.findByPatientIdAndTestCodeAndStatusIn(o.getPatient().getId(), o.getTestCode(), REPORTED)
			.stream()
			.filter(x -> !x.getId().equals(o.getId()))
			.toList();
		List<LabResult> past = results.findByOrderIdIn(earlier.stream().map(LabOrder::getId).toList())
			.stream()
			.filter(x -> x.getReportedAt().isBefore(r.getReportedAt()))
			.sorted(Comparator.comparing(LabResult::getReportedAt))
			.toList();
		List<LabViews.Value> out = new ArrayList<>();
		for (LabResultValue v : r.getValues()) {
			List<LabViews.Point> history = new ArrayList<>();
			if (v.getValueNumeric() != null) {
				for (LabResult p : past) {
					p.getValues()
						.stream()
						.filter(x -> x.getLabel().equalsIgnoreCase(v.getLabel()) && x.getValueNumeric() != null)
						.findFirst()
						.ifPresent(x -> history.add(new LabViews.Point(p.getReportedAt(), x.getValueNumeric())));
				}
				while (history.size() > 3) {
					history.remove(0);
				}
				history.add(new LabViews.Point(r.getReportedAt(), v.getValueNumeric()));
			}
			out.add(new LabViews.Value(v.getLabel(), v.getValue(), v.getUnit(), v.getRangeText(), v.getFlag().name(),
					history.size() > 1 ? history : List.of()));
		}
		return out;
	}

	private List<LabViews.Order> views(List<LabOrder> list) {
		if (list.isEmpty()) {
			return List.of();
		}
		Map<String, LabViews.Test> tests = catalogue();
		Map<UUID, PatientSummary> people = summaries.of(list.stream().map(LabOrder::getPatient).distinct().toList());
		Map<UUID, UUID> resultIds = results.findByOrderIdIn(list.stream().map(LabOrder::getId).toList())
			.stream()
			.collect(Collectors.toMap(LabResult::getOrderId, LabResult::getId));
		return list.stream().map(o -> {
			LabViews.Test t = tests.get(o.getTestCode());
			return new LabViews.Order(o.getId(), o.getReference(), people.get(o.getPatient().getId()), o.getTestCode(),
					t.name(), t.kind(), o.getPriority().name(), o.getStatus().name(), o.getNote(),
					StaffNames.doctor(o.getOrderedBy()), o.getOrderedAt(), resultIds.get(o.getId()));
		}).toList();
	}

	private static LabResultValue.Flag worst(LabResult r) {
		return r.getValues()
			.stream()
			.map(LabResultValue::getFlag)
			.min(Comparator.comparing(SEVERITY::indexOf))
			.orElse(LabResultValue.Flag.NORMAL);
	}

	/** "5.9" → 5.9; "8.1%" → 8.1; "Clear" → null. Only a plain number counts. */
	static BigDecimal numberIn(String value) {
		String s = value.trim().replace(',', '.').replaceAll("\\s*%$", "");
		return s.matches("-?\\d+(\\.\\d+)?") ? new BigDecimal(s) : null;
	}

	private static String blankToNull(String s) {
		return s == null || s.isBlank() ? null : s.trim();
	}

	private LabOrder find(UUID id) {
		return orders.findById(id)
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that order."));
	}

	private LabResult findResult(UUID id) {
		return results.findById(id)
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that result."));
	}

}
