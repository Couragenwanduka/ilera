package com.hospitalManagement.demo.pharmacy;

import com.hospitalManagement.demo.billing.BillingService;
import com.hospitalManagement.demo.billing.Charge;
import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.hospitalManagement.demo.doctors.DoctorRepository;
import com.hospitalManagement.demo.patients.Patient;
import com.hospitalManagement.demo.patients.PatientRepository;
import com.hospitalManagement.demo.staff.StaffNames;
import com.hospitalManagement.demo.visits.PatientSummaries;
import com.hospitalManagement.demo.visits.VisitViews.PatientSummary;

/** Prescriptions from the doctor to the collection window, and the stock they use. */
@Service
public class PharmacyService {

	private final PrescriptionRepository prescriptions;

	private final MedicineRepository medicines;

	private final StockMovementRepository movements;

	private final PatientRepository patients;

	private final DoctorRepository doctors;

	private final PatientSummaries summaries;

	private final StaffNames staffNames;

	private final BillingService billing;

	private final Clock clock;

	private final BatchService batches;

	private final HoldLog holds;

	public PharmacyService(PrescriptionRepository prescriptions, MedicineRepository medicines,
			StockMovementRepository movements, PatientRepository patients, DoctorRepository doctors,
			PatientSummaries summaries, StaffNames staffNames, BillingService billing, Clock clock,
			BatchService batches, HoldLog holds) {
		this.batches = batches;
		this.holds = holds;
		this.prescriptions = prescriptions;
		this.medicines = medicines;
		this.movements = movements;
		this.patients = patients;
		this.doctors = doctors;
		this.summaries = summaries;
		this.staffNames = staffNames;
		this.billing = billing;
		this.clock = clock;
	}

	// ---- Medicines
	// --------------------------------------------------------------------------

	public List<PharmacyViews.MedicineView> medicines() {
		return medicines.findByActiveTrueOrderByNameAscStrengthAsc().stream().map(PharmacyService::view).toList();
	}

	/** The pharmacist counted the shelf: set the number and record the difference. */
	@Transactional
	public PharmacyViews.MedicineView count(UUID medicineId, int counted, UUID by) {
		Medicine m = medicines.findById(medicineId)
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that medicine."));
		int inBatches = batches.inBatches(medicineId);
		if (counted < inBatches) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "The batches on record hold " + inBatches + " "
					+ m.label() + ". Write off the missing stock from its batch on the Expiry screen first.");
		}
		int change = counted - m.getInStock();
		if (change != 0) {
			move(m, change, StockMovement.Reason.COUNTED, null, by);
		}
		return view(m);
	}

	// ---- Prescribing
	// ------------------------------------------------------------------------

	@Transactional
	public PharmacyViews.Rx prescribe(UUID doctorId, PharmacyViews.NewRx in) {
		Patient p = patients.findById(in.patientId())
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that patient."));
		List<String> allergies = summaries.allergyNames(Set.of(p.getId())).getOrDefault(p.getId(), List.of());
		Set<UUID> seen = new HashSet<>();
		Prescription rx = new Prescription();
		int position = 1;
		for (PharmacyViews.NewItem item : in.items()) {
			if (!seen.add(item.medicineId())) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The same medicine is on the list twice.");
			}
			Medicine m = medicines.findById(item.medicineId())
				.filter(Medicine::isActive)
				.orElseThrow(
						() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "That medicine is not on our list."));
			String clash = clash(m, allergies, p.getFirstName());
			if (clash != null) {
				holds.record(p.getId(), doctorId, m.getId(), clash);
				throw new ResponseStatusException(HttpStatus.CONFLICT, clash);
			}
			PrescriptionItem i = new PrescriptionItem();
			i.setPrescription(rx);
			i.setPosition(position++);
			i.setMedicine(m);
			i.setDirections(item.directions().trim());
			i.setQuantity(item.quantity());
			rx.getItems().add(i);
		}
		rx.setPatient(p);
		rx.setVisitId(in.visitId());
		rx.setPrescribedBy(doctors.getReferenceById(doctorId));
		rx.setPrescribedAt(OffsetDateTime.now(clock));
		rx.setStatus(Prescription.Status.NEW);
		prescriptions.saveAndFlush(rx);
		for (PrescriptionItem i : rx.getItems()) {
			Medicine m = i.getMedicine();
			billing.charge(p.getId(), Charge.Kind.MEDICINE, m.getId().toString(),
					m.getName() + " " + m.getStrength() + " × " + i.getQuantity(), i.getQuantity(), "RX_ITEM",
					i.getId());
		}
		return views(List.of(rx), false).get(0);
	}

	/**
	 * Why this medicine must not be given, or null. Matches the patient's recorded
	 * allergies against the medicine's name and its allergy group. It only catches what
	 * is written down.
	 */
	public static String clash(Medicine m, List<String> allergies, String firstName) {
		String name = m.getName().toLowerCase();
		String group = m.getAllergyGroup() == null ? null : m.getAllergyGroup().toLowerCase();
		for (String raw : allergies) {
			String a = raw.trim().toLowerCase();
			if (a.isEmpty()) {
				continue;
			}
			if (group != null && (a.contains(group) || group.contains(a))) {
				return m.getName() + " is a " + group + ", and " + firstName + " is allergic to " + raw.trim()
						+ ". Choose another medicine.";
			}
			if (name.contains(a) || a.contains(name)) {
				return firstName + " is allergic to " + raw.trim() + ". Choose another medicine.";
			}
		}
		return null;
	}

	@Transactional(readOnly = true)
	public List<PharmacyViews.Rx> forVisit(UUID visitId) {
		return views(prescriptions.findByVisitIdOrderByPrescribedAt(visitId), false);
	}

	@Transactional
	public PharmacyViews.Rx cancel(UUID id, UUID doctorId) {
		Prescription rx = find(id);
		if (!rx.getPrescribedBy().getId().equals(doctorId)) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the doctor who prescribed it can cancel it.");
		}
		if (rx.getStatus() != Prescription.Status.NEW) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"The pharmacy has started on it. Message the pharmacy to stop it.");
		}
		rx.setStatus(Prescription.Status.CANCELLED);
		rx.setCancelledAt(OffsetDateTime.now(clock));
		rx.getItems().forEach(i -> billing.voidFor("RX_ITEM", i.getId()));
		return views(List.of(rx), false).get(0);
	}

	// ---- The pharmacy
	// -----------------------------------------------------------------------

	@Transactional(readOnly = true)
	public PharmacyViews.Queue queue() {
		List<Prescription> open = prescriptions.findByStatusInOrderByPrescribedAt(
				EnumSet.of(Prescription.Status.NEW, Prescription.Status.PREPARING, Prescription.Status.READY));
		List<PharmacyViews.Rx> all = views(open, true);
		return new PharmacyViews.Queue(only(all, "NEW"), only(all, "PREPARING"), only(all, "READY"));
	}

	@Transactional(readOnly = true)
	public PharmacyViews.Rx byReference(String reference) {
		String ref = reference.trim().toUpperCase();
		if (ref.matches("\\d+")) {
			ref = "RX-" + "0".repeat(Math.max(0, 5 - ref.length())) + ref;
		}
		return views(List.of(prescriptions.findByReferenceIgnoreCase(ref)
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No prescription has that number."))),
				true)
			.get(0);
	}

	@Transactional
	public PharmacyViews.Rx start(UUID id, UUID by) {
		Prescription rx = find(id);
		if (rx.getStatus() != Prescription.Status.NEW) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Someone has already started on this one.");
		}
		rx.setStatus(Prescription.Status.PREPARING);
		rx.setPreparedBy(by);
		rx.setPreparingAt(OffsetDateTime.now(clock));
		return views(List.of(rx), true).get(0);
	}

	/**
	 * The second person checks it and marks it ready. The stock comes off the shelf now.
	 */
	@Transactional
	public PharmacyViews.Rx ready(UUID id, UUID by) {
		Prescription rx = find(id);
		if (rx.getStatus() != Prescription.Status.PREPARING) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "This one is not being prepared.");
		}
		if (by.equals(rx.getPreparedBy())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"You prepared this one. Another pharmacist checks it and marks it ready.");
		}
		for (PrescriptionItem i : rx.getItems()) {
			Medicine m = i.getMedicine();
			if (m.getInStock() < i.getQuantity()) {
				throw new ResponseStatusException(HttpStatus.CONFLICT, "The stock count shows only " + m.getInStock()
						+ " " + m.label() + ". Count the shelf on the Stock screen, then try again.");
			}
			int expired = batches.expiredLeft(m.getId());
			if (m.getInStock() - expired < i.getQuantity()) {
				throw new ResponseStatusException(HttpStatus.CONFLICT, expired + " of the " + m.getInStock() + " "
						+ m.label()
						+ " are out of date and cannot be given. Write them off on the Expiry screen, then restock.");
			}
		}
		for (PrescriptionItem i : rx.getItems()) {
			move(i.getMedicine(), -i.getQuantity(), StockMovement.Reason.DISPENSED, rx.getId(), by);
			batches.take(i.getMedicine().getId(), i.getQuantity());
		}
		rx.setStatus(Prescription.Status.READY);
		rx.setCheckedBy(by);
		rx.setReadyAt(OffsetDateTime.now(clock));
		return views(List.of(rx), true).get(0);
	}

	@Transactional
	public PharmacyViews.Rx collect(UUID id, UUID by) {
		Prescription rx = find(id);
		if (rx.getStatus() != Prescription.Status.READY) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, rx.getStatus() == Prescription.Status.COLLECTED
					? "This was already collected." : "This is not ready yet.");
		}
		rx.setStatus(Prescription.Status.COLLECTED);
		rx.setHandedBy(by);
		rx.setCollectedAt(OffsetDateTime.now(clock));
		return views(List.of(rx), true).get(0);
	}

	/** For the audit log. */
	@Transactional(readOnly = true)
	public UUID patientOf(UUID id) {
		return find(id).getPatient().getId();
	}

	// ---- Helpers
	// ----------------------------------------------------------------------------

	private void move(Medicine m, int change, StockMovement.Reason reason, UUID prescriptionId, UUID by) {
		m.setInStock(m.getInStock() + change);
		StockMovement s = new StockMovement();
		s.setMedicineId(m.getId());
		s.setChange(change);
		s.setReason(reason);
		s.setPrescriptionId(prescriptionId);
		s.setDoneBy(by);
		s.setDoneAt(OffsetDateTime.now(clock));
		movements.save(s);
	}

	private static List<PharmacyViews.Rx> only(List<PharmacyViews.Rx> all, String status) {
		return all.stream().filter(r -> r.status().equals(status)).toList();
	}

	private static PharmacyViews.MedicineView view(Medicine m) {
		return new PharmacyViews.MedicineView(m.getId(), m.getName(), m.getStrength(), m.getForm(), m.getShelf(),
				m.getInStock(), m.getReorderLevel(), m.getInStock() < m.getReorderLevel());
	}

	/** withBirthDate: the window checks who is collecting against the date of birth. */
	private List<PharmacyViews.Rx> views(List<Prescription> list, boolean withBirthDate) {
		if (list.isEmpty()) {
			return List.of();
		}
		Map<UUID, PatientSummary> people = summaries
			.of(list.stream().map(Prescription::getPatient).distinct().toList());
		List<PharmacyViews.Rx> out = new ArrayList<>();
		for (Prescription rx : list) {
			List<PharmacyViews.Item> items = rx.getItems()
				.stream()
				.map(i -> new PharmacyViews.Item(i.getMedicine().label(), i.getMedicine().getForm(),
						i.getMedicine().getShelf(), i.getDirections(), i.getQuantity()))
				.toList();
			out.add(new PharmacyViews.Rx(rx.getId(), rx.getReference(), people.get(rx.getPatient().getId()),
					withBirthDate ? rx.getPatient().getDateOfBirth() : null, rx.getVisitId(),
					StaffNames.doctor(rx.getPrescribedBy()), rx.getPrescribedAt(), rx.getStatus().name(), items,
					staffNames.of(rx.getPreparedBy()), rx.getPreparingAt(), staffNames.of(rx.getCheckedBy()),
					rx.getReadyAt(), staffNames.of(rx.getHandedBy()), rx.getCollectedAt()));
		}
		return out;
	}

	private Prescription find(UUID id) {
		return prescriptions.findById(id)
			.orElseThrow(
					() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "We could not find that prescription."));
	}

}
