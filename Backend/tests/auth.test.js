const request = require('supertest');
const app = require('../src/index');
const pool = require('../src/db/pool');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

jest.mock('../src/db/pool', () => ({
  query: jest.fn()
}));

jest.mock('bcrypt', () => ({
  hash: jest.fn().mockResolvedValue('mocked_hash'),
  compare: jest.fn().mockResolvedValue(true)
}));

describe('Auth API Pipeline', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.JWT_SECRET = 'testsecret';
  });

  describe('POST /api/auth/login', () => {
    it('should reject login without username/password', async () => {
      const res = await request(app).post('/api/auth/login').send({});
      expect(res.statusCode).toEqual(400);
      expect(res.body.error).toEqual('Username and password are required');
    });

    it('should return 401 for invalid username', async () => {
      pool.query.mockResolvedValueOnce({ rows: [] });
      const res = await request(app).post('/api/auth/login').send({ username: 'fake', password: 'password' });
      expect(res.statusCode).toEqual(401);
      expect(res.body.error).toEqual('Invalid credentials');
    });

    it('should successfully login a valid user', async () => {
      const hash = await bcrypt.hash('ValidPass123', 10);
      pool.query.mockResolvedValueOnce({
        rows: [{ id: 1, username: 'admin', role: 'admin', full_name: 'Admin', is_active: true, password_hash: hash }]
      });

      const res = await request(app).post('/api/auth/login').send({ username: 'admin', password: 'ValidPass123' });
      
      expect(res.statusCode).toEqual(200);
      expect(res.body).toHaveProperty('token');
      expect(res.body.user).toHaveProperty('username', 'admin');
    });
  });

  describe('PUT /api/auth/me/password', () => {
    it('should require a token', async () => {
      const res = await request(app).put('/api/auth/me/password').send({ new_password: 'NewPassword123' });
      expect(res.statusCode).toEqual(401);
    });

    it('should enforce password length of at least 8 characters', async () => {
      const token = jwt.sign({ id: 1, username: 'admin', role: 'admin' }, process.env.JWT_SECRET);
      
      const res = await request(app)
        .put('/api/auth/me/password')
        .set('Authorization', `Bearer ${token}`)
        .send({ new_password: 'short' });
      
      expect(res.statusCode).toEqual(400);
      expect(res.body.error).toEqual('Password must be at least 8 characters');
    });

    it('should update password when valid', async () => {
      const token = jwt.sign({ id: 1, username: 'admin', role: 'admin' }, process.env.JWT_SECRET);
      pool.query.mockResolvedValueOnce({ rowCount: 1 });
      
      const res = await request(app)
        .put('/api/auth/me/password')
        .set('Authorization', `Bearer ${token}`)
        .send({ new_password: 'StrongPassword123' });
      
      expect(res.statusCode).toEqual(200);
      expect(pool.query).toHaveBeenCalledTimes(1);
    });
  });
});
