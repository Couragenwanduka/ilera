package com.hospitalManagement.demo.departments;

import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name= "Department")
@Setter
@Getter
@AllArgsConstructor
@NoArgsConstructor
public class Department {
    @Id
    @GeneratedValue
    @Column(nullable=false , updatable= false, columnDefinition="uuid")
    private UUID id;
    
    @Column(nullable= false)
    private String name;

    @Column(nullable= false)
    private String code;

    @Column(nullable= false)
    private String location;

    @Column(nullable= false)
    private String departmentHead;

    @Column(nullable= false)
    private String phoneNumber;

    @Column(nullable= false)
    private String email;

    @Column(nullable= false)
    private String description;

}
