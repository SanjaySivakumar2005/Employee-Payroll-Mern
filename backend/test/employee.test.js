const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../server');
const User = require('../models/User');
const Employee = require('../models/Employee');

// Test data
let adminToken;
let employeeId;

describe('Employee API Tests', () => {
  beforeAll(async () => {
    // Connect to test database
    await mongoose.connect(process.env.MONGO_URI_TEST || 'mongodb://localhost:27017/payroll_test');
    
    // Create admin user for testing
    const adminUser = await User.create({
      username: 'testadmin',
      email: 'admin@test.com',
      password: 'password123',
      role: 'admin'
    });
    
    // Get admin token
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'admin@test.com',
        password: 'password123'
      });
    
    adminToken = loginRes.body.token;
  });

  afterAll(async () => {
    // Clean up test data
    await User.deleteMany({});
    await Employee.deleteMany({});
    await mongoose.connection.close();
  });

  describe('POST /api/employees', () => {
    it('should create a new employee with admin token', async () => {
      const employeeData = {
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@company.com',
        department: 'Engineering',
        designation: 'Software Engineer',
        baseSalary: 75000,
        allowances: {
          housing: 5000,
          transportation: 2000,
          meal: 1000
        },
        deductions: {
          tax: 15000,
          insurance: 3000
        },
        joinDate: '2023-01-15',
        phone: '+1234567890',
        dateOfBirth: '1990-05-20',
        gender: 'male'
      };

      const res = await request(app)
        .post('/api/employees')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(employeeData)
        .expect(201);

      expect(res.body.status).toBe('success');
      expect(res.body.data.employee.email).toBe(employeeData.email);
      expect(res.body.data.employee.firstName).toBe(employeeData.firstName);
      expect(res.body.data.employee.employeeId).toMatch(/^EMP-\d{4}-\d{4}$/);
      
      employeeId = res.body.data.employee._id;
    });

    it('should not create employee without authentication', async () => {
      const res = await request(app)
        .post('/api/employees')
        .send({
          firstName: 'Jane',
          lastName: 'Smith',
          email: 'jane@company.com'
        })
        .expect(401);

      expect(res.body.message).toContain('not logged in');
    });

    it('should not create employee with invalid data', async () => {
      const res = await request(app)
        .post('/api/employees')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          firstName: '',
          email: 'invalid-email',
          baseSalary: -1000
        })
        .expect(400);

      expect(res.body.message).toBeDefined();
    });
  });

  describe('GET /api/employees', () => {
    it('should get all employees with admin token', async () => {
      const res = await request(app)
        .get('/api/employees')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.status).toBe('success');
      expect(res.body.results).toBeGreaterThan(0);
      expect(Array.isArray(res.body.data.employees)).toBe(true);
    });

    it('should support pagination', async () => {
      const res = await request(app)
        .get('/api/employees?page=1&limit=5')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.status).toBe('success');
      expect(res.body.data.employees.length).toBeLessThanOrEqual(5);
    });

    it('should filter by department', async () => {
      const res = await request(app)
        .get('/api/employees?department=Engineering')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.status).toBe('success');
      if (res.body.results > 0) {
        expect(res.body.data.employees[0].department).toBe('Engineering');
      }
    });
  });

  describe('GET /api/employees/:id', () => {
    it('should get a specific employee', async () => {
      const res = await request(app)
        .get(`/api/employees/${employeeId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.status).toBe('success');
      expect(res.body.data.employee._id).toBe(employeeId);
    });

    it('should return 404 for non-existent employee', async () => {
      const fakeId = new mongoose.Types.ObjectId();
      const res = await request(app)
        .get(`/api/employees/${fakeId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404);

      expect(res.body.message).toContain('No employee found');
    });
  });

  describe('PATCH /api/employees/:id', () => {
    it('should update an employee', async () => {
      const updateData = {
        designation: 'Senior Software Engineer',
        baseSalary: 85000
      };

      const res = await request(app)
        .patch(`/api/employees/${employeeId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(updateData)
        .expect(200);

      expect(res.body.status).toBe('success');
      expect(res.body.data.employee.designation).toBe(updateData.designation);
      expect(res.body.data.employee.baseSalary).toBe(updateData.baseSalary);
    });

    it('should not update employeeId field', async () => {
      const res = await request(app)
        .patch(`/api/employees/${employeeId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ employeeId: 'NEW-123' })
        .expect(200);

      expect(res.body.data.employee.employeeId).not.toBe('NEW-123');
    });
  });

  describe('GET /api/employees/department/:department', () => {
    it('should get employees by department', async () => {
      const res = await request(app)
        .get('/api/employees/department/Engineering')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.status).toBe('success');
      expect(Array.isArray(res.body.data.employees)).toBe(true);
    });
  });

  describe('GET /api/employees/stats/department', () => {
    it('should get employee statistics by department', async () => {
      const res = await request(app)
        .get('/api/employees/stats/department')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.status).toBe('success');
      expect(Array.isArray(res.body.data.stats)).toBe(true);
    });
  });

  describe('GET /api/employees/dashboard/stats', () => {
    it('should get dashboard statistics', async () => {
      const res = await request(app)
        .get('/api/employees/dashboard/stats')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.status).toBe('success');
      expect(res.body.data).toHaveProperty('totalEmployees');
      expect(res.body.data).toHaveProperty('byDepartment');
      expect(res.body.data).toHaveProperty('byStatus');
      expect(res.body.data).toHaveProperty('salaryStats');
    });
  });

  describe('DELETE /api/employees/:id', () => {
    it('should delete an employee with admin token', async () => {
      const res = await request(app)
        .delete(`/api/employees/${employeeId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(204);
    });

    it('should not delete employee without admin role', async () => {
      // Create HR user
      const hrUser = await User.create({
        username: 'testhr',
        email: 'hr@test.com',
        password: 'password123',
        role: 'hr'
      });
      
      // Get HR token
      const loginRes = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'hr@test.com',
          password: 'password123'
        });
      
      const hrToken = loginRes.body.token;
      
      // Create a test employee to delete
      const empRes = await request(app)
        .post('/api/employees')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          firstName: 'Test',
          lastName: 'Employee',
          email: 'test@delete.com',
          department: 'HR',
          designation: 'Tester',
          baseSalary: 50000
        });
      
      const testEmployeeId = empRes.body.data.employee._id;
      
      // Try to delete with HR token (should fail)
      await request(app)
        .delete(`/api/employees/${testEmployeeId}`)
        .set('Authorization', `Bearer ${hrToken}`)
        .expect(403);
    });
  });
});
