const request = require('supertest');
const app = require('../src/index');
const pool = require('../src/db/pool');
const jwt = require('jsonwebtoken');
const fs = require('fs');

jest.mock('../src/db/pool', () => ({
  query: jest.fn()
}));

jest.mock('bcrypt', () => ({
  hash: jest.fn().mockResolvedValue('mocked_hash'),
  compare: jest.fn().mockResolvedValue(true)
}));

jest.mock('fs', () => ({
  existsSync: jest.fn(),
  readFileSync: jest.fn(),
  writeFileSync: jest.fn(),
  mkdirSync: jest.fn(),
}));

jest.mock('pdf-lib', () => ({
  PDFDocument: {
    load: jest.fn().mockResolvedValue({
      getPages: jest.fn().mockReturnValue([{
        getWidth: jest.fn().mockReturnValue(100),
        getHeight: jest.fn().mockReturnValue(100),
        drawCircle: jest.fn(),
        drawLine: jest.fn(),
        drawText: jest.fn()
      }]),
      embedFont: jest.fn().mockResolvedValue({
        widthOfTextAtSize: jest.fn().mockReturnValue(10)
      }),
      save: jest.fn().mockResolvedValue(Buffer.from('pdf data'))
    })
  },
  rgb: jest.fn(),
  StandardFonts: { Helvetica: 'Helvetica' }
}));

describe('Records API Pipeline', () => {
  let facultyToken;
  let vcToken;
  let adminToken;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.JWT_SECRET = 'testsecret';
    facultyToken = jwt.sign({ id: 3, username: 'faculty', role: 'facultyStaff' }, process.env.JWT_SECRET);
    vcToken = jwt.sign({ id: 2, username: 'vc', role: 'vc' }, process.env.JWT_SECRET);
    adminToken = jwt.sign({ id: 1, username: 'admin', role: 'admin' }, process.env.JWT_SECRET);
  });

  describe('POST /api/records', () => {
    it('should reject record creation if subject_id is missing', async () => {
      const res = await request(app)
        .post('/api/records')
        .set('Authorization', `Bearer ${facultyToken}`)
        .send({ phd_scholar_name: 'John Doe' });
      
      expect(res.statusCode).toEqual(400);
      expect(res.body.error).toEqual('subject_id is required');
    });
  });

  describe('PUT /api/records/:id/read', () => {
    it('should allow faculty to mark their own record as read', async () => {
      // Mock ownership check
      pool.query.mockResolvedValueOnce({ rows: [{ created_by: 3 }] });
      // Mock update query
      pool.query.mockResolvedValueOnce({ rows: [{ id: 1, opened_by_faculty_staff: true }] });

      const res = await request(app)
        .put('/api/records/1/read')
        .set('Authorization', `Bearer ${facultyToken}`);
      
      expect(res.statusCode).toEqual(200);
      expect(res.body.opened_by_faculty_staff).toEqual(true);
    });

    it('should reject if faculty tries to mark someone else’s record as read', async () => {
      // Mock ownership check - created by user 999
      pool.query.mockResolvedValueOnce({ rows: [{ created_by: 999 }] });

      const res = await request(app)
        .put('/api/records/1/read')
        .set('Authorization', `Bearer ${facultyToken}`);
      
      expect(res.statusCode).toEqual(403);
      expect(res.body.error).toEqual('Access denied');
    });
  });

  describe('POST /api/records/:id/stamp', () => {
    it('should reject if selected_referees are invalid', async () => {
      const res = await request(app)
        .post('/api/records/1/stamp')
        .set('Authorization', `Bearer ${vcToken}`)
        .send({
          stamps: [{ pageIndex: 0, pdfX: 0.5, pdfY: 0.5 }],
          selected_referees: [5, 6] // Invalid, must be 1-4
        });
      
      expect(res.statusCode).toEqual(400);
      expect(res.body.error).toEqual('selected_referees values must be integers 1-4');
    });

    it('should reject if the record is already selected', async () => {
      pool.query.mockResolvedValueOnce({ rows: [{ pdf_path: 'test.pdf', status: 'selected' }] });
      
      const res = await request(app)
        .post('/api/records/1/stamp')
        .set('Authorization', `Bearer ${vcToken}`)
        .send({
          stamps: [{ pageIndex: 0, pdfX: 0.5, pdfY: 0.5 }],
          selected_referees: [1, 2]
        });
      
      expect(res.statusCode).toEqual(400);
      expect(res.body.error).toEqual('Record is already finalized');
    });

    it('should successfully stamp and mark record as selected', async () => {
      // 1. Initial lookup
      pool.query.mockResolvedValueOnce({ rows: [{ pdf_path: 'test.pdf', status: 'pending' }] });
      fs.existsSync.mockReturnValue(true);
      fs.readFileSync.mockReturnValue(Buffer.from('mock'));

      // 2. Update query
      pool.query.mockResolvedValueOnce({ rowCount: 1 });
      
      // 3. Final fetch
      pool.query.mockResolvedValueOnce({ rows: [{ id: 1, status: 'selected' }] });

      const res = await request(app)
        .post('/api/records/1/stamp')
        .set('Authorization', `Bearer ${vcToken}`)
        .send({
          stamps: [{ pageIndex: 0, pdfX: 0.5, pdfY: 0.5, isApprovalStamp: true }],
          selected_referees: [1, 2],
          is_verified: true,
          verificationHash: 'test-hash'
        });
      
      expect(res.statusCode).toEqual(200);
      expect(res.body.status).toEqual('selected');
      // Update query check
      expect(pool.query).toHaveBeenNthCalledWith(2, expect.stringContaining('UPDATE records SET status = $1, selected_referees = $2'), expect.arrayContaining(['selected', [1, 2]]));
    });
  });

  describe('GET /api/records/verify/:hash', () => {
    it('should return 404 if hash is not found', async () => {
      pool.query.mockResolvedValueOnce({ rows: [] });
      const res = await request(app).get('/api/records/verify/invalidhash');
      expect(res.statusCode).toEqual(404);
    });

    it('should return record data if hash is valid', async () => {
      pool.query.mockResolvedValueOnce({ rows: [{ id: 1, verification_hash: 'validhash' }] });
      const res = await request(app).get('/api/records/verify/validhash');
      expect(res.statusCode).toEqual(200);
      expect(res.body.verification_hash).toEqual('validhash');
    });
  });
});
