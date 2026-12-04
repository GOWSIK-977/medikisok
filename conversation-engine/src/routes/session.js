const express = require('express');
const store = require('../session/sessionStore');
const stateMachine = require('../dialogue/stateMachine');

const router = express.Router();

// POST /api/session/start
// body: { name, age, gender, language }
router.post('/start', (req, res) => {
  const { name, age, gender, language, department } = req.body || {};
  if (!name || !age || !gender || !language) {
    return res.status(400).json({ error: 'name, age, gender, and language are required' });
  }

  const session = store.createSession({ name, age, gender, language, department: department || 'GENERAL_MEDICINE' });
  const question = stateMachine.firstQuestion(session);
  session.pendingQuestion = question;

  return res.json({ sessionId: session.id, question });
});

// POST /api/session/:id/answer
// body: { answerText }
router.post('/:id/answer', async (req, res) => {
  try {
    const session = store.getSession(req.params.id);
    const { answerText } = req.body || {};
    if (typeof answerText !== 'string' || !answerText.trim()) {
      return res.status(400).json({ error: 'answerText is required' });
    }
    if (!session.pendingQuestion) {
      return res.status(400).json({ error: 'No pending question for this session' });
    }

    const result = await stateMachine.submitAnswer(session, session.pendingQuestion, answerText);
    session.pendingQuestion = result.nextQuestion;

    return res.json({
      nextQuestion: result.nextQuestion,
      redFlags: result.redFlags,
      sessionComplete: result.sessionComplete,
    });
  } catch (err) {
    return res.status(404).json({ error: err.message });
  }
});

// POST /api/session/:id/finalize
// Finalizes the intake session, awaits full extraction of all structured clinical data
// from the transcript, and returns the complete summary ready for document merge.
router.post('/:id/finalize', async (req, res) => {
  try {
    const session = store.getSession(req.params.id);
    await stateMachine.finalizeSessionSchema(session);
    return res.json(store.toSummary(session));
  } catch (err) {
    return res.status(404).json({ error: err.message });
  }
});

// GET /api/session/:id/summary
router.get('/:id/summary', (req, res) => {
  try {
    const session = store.getSession(req.params.id);
    return res.json(store.toSummary(session));
  } catch (err) {
    return res.status(404).json({ error: err.message });
  }
});

module.exports = router;

