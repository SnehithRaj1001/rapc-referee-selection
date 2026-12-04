const request = require('supertest');
const app = require('../src/index');
const pool = require('../src/db/pool');
const jwt = require('jsonwebtoken');

jest.mock('../src/db/pool', () => ({
  query: jest.fn()
}));

jest.mock('bcrypt', () => ({
  hash: jest.fn().mockResolvedValue('mocked_hash'),
  compare: jest.fn().mockResolvedValue(true)
}));

describe('Users API Pipeline', () => {
  let adminToken;
  let vcToken;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.JWT_SECRET = 'testsecret';
    adminToken = jwt.sign({ id: 1, username: 'admin', role: 'admin' }, process.env.JWT_SECRET);
    vcToken = jwt.sign({ id: 2, username: 'vc', role: 'vc' }, process.env.JWT_SECRET);
  });

  describe('POST /api/users', () => {
    it('should reject non-admin users from creating users', async () => {
      const res = await request(app)
        .post('/api/users')
        .set('Authorization', `Bearer ${vcToken}`)
        .send({ username: 'newuser', password: 'Password123' });
      
      expect(res.statusCode).toEqual(403);
      expect(res.body.error).toEqual('Access denied');
    });

    it('should reject creation without username or password', async () => {
      const res = await request(app)
        .post('/api/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ username: 'newuser' });
      
      expect(res.statusCode).toEqual(400);
      expect(res.body.error).toEqual('Username and password are required');
    });

    it('should enforce password length on creation', async () => {
      const res = await request(app)
        .post('/api/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ username: 'newuser', password: 'short' });
      
      expect(res.statusCode).toEqual(400);
      expect(res.body.error).toEqual('Password must be at least 8 characters');
    });

    it('should allow admin to create a facultyStaff user successfully', async () => {
      pool.query.mockResolvedValueOnce({
        rows: [{ id: 3, username: 'newuser', role: 'facultyStaff', full_name: 'New User' }]
      });

      const res = await request(app)
        .post('/api/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ username: 'newuser', password: 'Password123' });
      
      expect(res.statusCode).toEqual(201);
      expect(res.body.username).toEqual('newuser');
      expect(res.body.role).toEqual('facultyStaff');
    });
  });

  describe('DELETE /api/users/:id', () => {
    it('should reject deleting admin or vc accounts', async () => {
      // Mock finding an admin user
      pool.query.mockResolvedValueOnce({ rows: [{ role: 'admin' }] });

      const res = await request(app)
        .delete('/api/users/1')
        .set('Authorization', `Bearer ${adminToken}`);
      
      expect(res.statusCode).toEqual(403);
      expect(res.body.error).toEqual('Cannot delete admin or vc accounts');
    });
  });
});
