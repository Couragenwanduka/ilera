package com.hospitalManagement.demo.departments;

import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;

@Service
public class DepartmentService {

    private final DepartmentRepository repository;

    public DepartmentService(DepartmentRepository repository){
        this.repository = repository;
    }

    public Department createDepartment(DepartmentDTO departmentDTO){
     Department department  = mapDtoToEntity(departmentDTO);
     return  repository.save(department);
    }

    private Department mapDtoToEntity(DepartmentDTO departmentDTO) {
        Department department = new Department();
        department.setEmail(departmentDTO.getEmail());          // ← departmentDTO
        department.setCode(departmentDTO.getCode());            // ← departmentDTO
        department.setDepartmentHead(departmentDTO.getDepartmentHead()); // ← departmentDTO
        department.setDescription(departmentDTO.getDescription()); // ← departmentDTO
        department.setLocation(departmentDTO.getLocation());    // ← departmentDTO
        department.setName(departmentDTO.getName());            // ← departmentDTO
        department.setPhoneNumber(departmentDTO.getPhoneNumber()); // ← departmentDTO
        return department;
    }

    public Department updateDepartment (UUID id, DepartmentDTO departmentDTO) {
        Department exisitingDepartment = repository.findById(id).orElseThrow(() -> new RuntimeException("Invalid id"));
        exisitingDepartment.setEmail(departmentDTO.getEmail());
        exisitingDepartment.setDepartmentHead(departmentDTO.getDepartmentHead());
        exisitingDepartment.setName(departmentDTO.getName());
        exisitingDepartment.setDescription(departmentDTO.getDescription());
        exisitingDepartment.setLocation(departmentDTO.getLocation());
        exisitingDepartment.setPhoneNumber(departmentDTO.getPhoneNumber());
        exisitingDepartment.setCode(departmentDTO.getCode());
        return repository.save(exisitingDepartment);
    }

    public void deleteDepartment(UUID id) {
        Department department = repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Department not found"));
        repository.delete(department);
    }

    public List<Department> getAllDepartment () {
        return  repository.findAll();
    }

}
