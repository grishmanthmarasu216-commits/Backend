const express = require('express');
const router = express.Router();
const { getJobs, getJobById, applyJob, saveJob, getStats, getMyJobs, updateJobStatus } = require('../controllers/jobController');

router.get('/jobs', getJobs);
router.get('/jobs/:id', getJobById);
router.post('/apply-job', applyJob);
router.post('/save-job', saveJob);
router.get('/stats', getStats);
router.get('/my-jobs', getMyJobs);
router.put('/jobs/:id/status', updateJobStatus);

module.exports = router;
