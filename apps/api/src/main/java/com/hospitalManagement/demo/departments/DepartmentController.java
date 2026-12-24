package com.hospitalManagement.demo.departments;


import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/department")
public class DepartmentController {
    private  final  DepartmentService departmentService;

    public DepartmentController (DepartmentService departmentService) {
         this.departmentService = departmentService;
    }

    @GetMapping
    public List<Department> getAllDepartment(){
       return  departmentService.getAllDepartment();
    }

    @PostMapping
    public ResponseEntity<Department> createDepartment (@RequestBody @Valid DepartmentDTO  departmentDTO) {
        Department department = departmentService.createDepartment(departmentDTO);
        return  ResponseEntity.status(HttpStatus.CREATED).body(department);
    }

    @PatchMapping("/{id}")
    public ResponseEntity<Department> updateDepartment(@PathVariable UUID id, @RequestBody @Valid DepartmentDTO departmentDTO){
        Department department = departmentService.updateDepartment(id , departmentDTO);
        return  ResponseEntity.ok(department);

    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Department> deleteDepartment(@PathVariable UUID id){
        departmentService.deleteDepartment(id);
        return  ResponseEntity.noContent().build();
    }
}
