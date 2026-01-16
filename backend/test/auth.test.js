const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../server');
const User = require('../models/User');

// Test database URL for testing
const TEST_DB_URI = 'mongodb://localhost:27017/payroll-test';

describe('Authentication API', () => {
  // Connect to the test database before running tests
  beforeAll(async () => {
    await mongoose.connect(TEST_DB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
  });

  // Clear all test data after each test
  afterEach(async () => {
    await User.deleteMany({});
  });

  // Close the database connection after all tests are done
  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.connection.close();
  });

  describe('POST /api/auth/register', () => {
    it('should register a new admin user', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          username: 'admin',
          email: 'admin@payroll.com',
          password: 'admin123',
          role: 'admin',
        });
      
      expect(res.statusCode).toEqual(201);
      expect(res.body).toHaveProperty('status', 'success');
      expect(res.body).toHaveProperty('token');
      expect(res.body.data.user).toHaveProperty('username', 'admin');
      expect(res.body.data.user).toHaveProperty('email', 'admin@payroll.com');
      expect(res.body.data.user).toHaveProperty('role', 'admin');
      expect(res.body.data.user).not.toHaveProperty('password');
    });

    it('should not register with an existing email', async () => {
      // First registration
      await request(app)
        .post('/api/auth/register')
        .send({
          username: 'admin',
          email: 'admin@payroll.com',
          password: 'admin123',
          role: 'admin',
        });

      // Second registration with same email
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          username: 'admin2',
          email: 'admin@payroll.com',
          password: 'admin123',
          role: 'admin',
        });

      expect(res.statusCode).toEqual(400);
      expect(res.body).toHaveProperty('status', 'error');
    });
  });

  describe('POST /api/auth/login', () => {
    const testUser = {
      username: 'testuser',
      email: 'test@example.com',
      password: 'test1234',
      role: 'employee',
    };

    beforeEach(async () => {
      // Register a test user before each test
      await request(app)
        .post('/api/auth/register')
        .send(testUser);
    });

    it('should login with valid credentials', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: testUser.email,
          password: testUser.password,
        });

      expect(res.statusCode).toEqual(200);
      expect(res.body).toHaveProperty('status', 'success');
      expect(res.body).toHaveProperty('token');
      expect(res.body.data.user).toHaveProperty('email', testUser.email);
    });

    it('should not login with invalid password', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: testUser.email,
          password: 'wrongpassword',
        });

      expect(res.statusCode).toEqual(401);
      expect(res.body).toHaveProperty('status', 'error');
      expect(res.body).toHaveProperty('message', 'Incorrect email or password');
    });
  });

  describe('GET /api/auth/me', () => {
    let authToken;
    const testUser = {
      username: 'meuser',
      email: 'me@example.com',
      password: 'me123456',
      role: 'employee',
    };

    beforeEach(async () => {
      // Register and login to get token
      await request(app)
        .post('/api/auth/register')
        .send(testUser);

      const loginRes = await request(app)
        .post('/api/auth/login')
        .send({
          email: testUser.email,
          password: testUser.password,
        });

      authToken = loginRes.body.token;
    });

    it('should get current user data with valid token', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.statusCode).toEqual(200);
      expect(res.body).toHaveProperty('status', 'success');
      expect(res.body.data.user).toHaveProperty('email', testUser.email);
      expect(res.body.data.user).not.toHaveProperty('password');
    });

    it('should not get user data without token', async () => {
      const res = await request(app)
        .get('/api/auth/me');

      expect(res.statusCode).toEqual(401);
      expect(res.body).toHaveProperty('status', 'error');
    });
  });
});
