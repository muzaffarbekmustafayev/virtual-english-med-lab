const router = require('express').Router();
const { register, login, getMe, updateProfile, changePassword, getSpecialties, getGroups } = require('../controllers/auth.controller');
const { authenticate } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimit');

router.post('/register',    authLimiter, register);
router.post('/login',       authLimiter, login);
router.get('/me',           authenticate, getMe);
router.put('/profile',      authenticate, updateProfile);
router.put('/password',     authenticate, changePassword);
router.get('/specialties',  getSpecialties);
router.get('/groups',       getGroups);

module.exports = router;
