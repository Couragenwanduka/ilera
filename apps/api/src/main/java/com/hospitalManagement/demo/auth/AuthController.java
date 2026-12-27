package com.hospitalManagement.demo.auth;

import com.hospitalManagement.demo.security.CurrentUser;
import com.hospitalManagement.demo.security.CurrentUserService;
import org.springframework.web.bind.annotation.GetMapping;

import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.hospitalManagement.demo.doctors.DoctorRepository;
import com.hospitalManagement.demo.security.JwtUtil;
import com.hospitalManagement.demo.staff.StaffRepository;
import com.hospitalManagement.demo.security.SignedInUser;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthenticationManager authenticationManager;
    private final JwtUtil jwtUtil;
    private final UserDetailsService userDetailsService;
    private final CurrentUserService currentUserService;
    private final StaffPinService staffPinService;
    private final DoctorRepository doctorRepository;
    private final StaffRepository staffRepository;

    private final SignInThrottle throttle;

    public AuthController(AuthenticationManager authenticationManager,
                          JwtUtil jwtUtil,
                          UserDetailsService userDetailsService,
                          CurrentUserService currentUserService,
                          StaffPinService staffPinService,
                          DoctorRepository doctorRepository,
                          StaffRepository staffRepository,
                          SignInThrottle throttle) {
        this.throttle = throttle;
        this.staffPinService = staffPinService;
        this.doctorRepository = doctorRepository;
        this.staffRepository = staffRepository;
        this.authenticationManager = authenticationManager;
        this.jwtUtil = jwtUtil;
        this.userDetailsService = userDetailsService;
        this.currentUserService = currentUserService;
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody LoginRequest request, HttpServletRequest http) {
        throttle.check(http.getRemoteAddr());
        try {
            // 1. Check email and password
            authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(
                    request.getEmail(), request.getPassword())
            );

            // 2. Load user to get their role
            UserDetails userDetails = userDetailsService
                    .loadUserByUsername(request.getEmail());

            // Lets the audit log record who signed in.
            http.setAttribute(SignedInUser.REQUEST_ATTRIBUTE, userDetails);

            String role = userDetails.getAuthorities()
                    .iterator().next().getAuthority();

            // 3. Generate token
            String token = jwtUtil.generateToken(request.getEmail(), role);

            // 4. Return token and role
            return ResponseEntity.ok(new LoginResponse(token, role));

        } catch (AuthenticationException e) {
            throttle.wrong(http.getRemoteAddr());
            return ResponseEntity.status(401).body("Invalid email or password");
        }
    }

    /** Staff sign-in on a ward computer: staff number and 6-digit PIN. */
    @PostMapping("/staff-login")
    public StaffLogin.Response staffLogin(@RequestBody StaffLogin.Request request, HttpServletRequest http) {
        throttle.check(http.getRemoteAddr());
        SignedInUser user;
        try {
            user = staffPinService.signIn(request.staffNumber(), request.pin());
        } catch (ResponseStatusException e) {
            // Wrong PINs and locked IDs both count: a guesser moving across IDs hits locks too.
            throttle.wrong(http.getRemoteAddr());
            throw e;
        }
        http.setAttribute(SignedInUser.REQUEST_ATTRIBUTE, user);
        String role = user.getRole().authority();
        String unit = switch (user.getRole()) {
            case DOCTOR -> doctorRepository.findById(user.getId()).map(d -> d.getSpecialization()).orElse("Doctor");
            case NURSE, PHARMACIST, CREW, LAB -> staffRepository.findById(user.getId()).map(s -> s.getUnit()).orElse("");
            default -> "Admin";
        };
        var staff = new StaffLogin.StaffMember(user.getId(), user.toCurrentUser().firstName(),
                user.toCurrentUser().lastName(), role, StaffPinService.normalise(request.staffNumber()), unit);
        return new StaffLogin.Response(jwtUtil.generateToken(user.getUsername(), role), role, staff);
    }

    /** Who the token belongs to. Login returns only a token and a role; the apps need the id and name. */
    @GetMapping("/me")
    public CurrentUser me() {
        return currentUserService.get();
    }
}
