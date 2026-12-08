const router = require('express').Router();
const { authenticate, requireRole } = require('../middleware/auth');
const { aiLimiter } = require('../middleware/rateLimit');
const c = require('../controllers/student.controller');

const isStudent = [authenticate, requireRole('student', 'student_all')];

// Modullar va mashg'ulotlar
router.get('/specialties',                      isStudent, c.getSpecialties);
router.get('/dashboard',                        isStudent, c.getDashboard);
router.get('/modules',                          isStudent, c.getModules);
router.get('/modules/:id',                      isStudent, c.getModuleById);
router.get('/modules/:id/progress',             isStudent, c.getModuleProgress);
router.get('/modules/:id/grammar',              isStudent, c.getGrammar);
router.get('/modules/:id/vocabulary',           isStudent, c.getVocabulary);
router.get('/modules/:id/phrasebook',           isStudent, c.getPhrasebook);
router.post('/modules/:id/conversation',        isStudent, c.startConversation);
router.post('/modules/:id/start',               isStudent, c.startConversation);
router.get('/modules/:id/tests',                isStudent, c.getTests);
router.post('/modules/:id/tests/submit',        isStudent, c.submitTest);

// Boshlang'ich Pre-test va Yakuniy Post-test (PhD Tajriba-sinov Baholash)
router.get('/pre-test',                         isStudent, c.getPreTest);
router.post('/pre-test/submit',                 isStudent, c.submitPreTest);
router.get('/post-test',                        isStudent, c.getPostTest);
router.post('/post-test/submit',                isStudent, c.submitPostTest);
router.get('/growth-analysis',                  isStudent, c.getGrowthAnalysis);

// O'quv dasturi va Oraliq / Yakuniy imtihonlar (Curriculum & Exams)
router.get('/curriculum',                       isStudent, c.getCurriculum);
router.get('/exams/:examType',                  isStudent, c.getExamDetails);
router.get('/exams/:examType/quiz',             isStudent, c.getExamQuiz);
router.post('/exams/:examType/quiz/submit',     isStudent, c.submitExamQuiz);
router.post('/exams/:examType/conversation',    isStudent, c.startExamConversation);
router.post('/exams/:examType/finalize',        isStudent, c.finalizeExamConversation);
router.get('/exams/:examType/results',          isStudent, c.getExamResults);

router.get('/conversation/:id/message/stream',  isStudent, aiLimiter, c.sendMessageStream);
router.get('/conversations/:id/messages/stream',isStudent, aiLimiter, c.sendMessageStream);
router.post('/conversation/:id/audio-stream',   isStudent, aiLimiter, c.sendAudioMessage);
router.post('/conversations/:id/audio-stream',  isStudent, aiLimiter, c.sendAudioMessage);
router.post('/conversation/:id/message',        isStudent, aiLimiter, c.sendMessage);
router.post('/conversations/:id/message',       isStudent, aiLimiter, c.sendMessage);
router.post('/conversations/:id/messages',      isStudent, aiLimiter, c.sendMessage);
router.post('/conversation/:id/finalize',       isStudent, aiLimiter, c.finalizeConversation);
router.post('/conversations/:id/complete',      isStudent, aiLimiter, c.finalizeConversation);
router.get('/conversation/:id/feedback',        isStudent, c.getFeedback);
router.get('/conversations/:id/feedback',       isStudent, c.getFeedback);
router.get('/conversation/:id/messages',        isStudent, c.getMessages);
router.get('/conversations/:id/messages',       isStudent, c.getMessages);
router.post('/grammar-check',                   isStudent, aiLimiter, c.grammarCheck);

module.exports = router;
