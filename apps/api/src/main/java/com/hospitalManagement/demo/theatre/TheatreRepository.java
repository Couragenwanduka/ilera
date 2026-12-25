package com.hospitalManagement.demo.theatre;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface TheatreRepository extends JpaRepository<Theatre, UUID> {

	List<Theatre> findAllByOrderByPosition();

}
