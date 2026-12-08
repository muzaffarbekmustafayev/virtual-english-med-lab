import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import Layout from '../../components/Layout';
import VirtualPatientChat from '../../components/VirtualPatientChat';
import GrammarStep, { pickLang } from '../../components/GrammarStep';
import { looksEnglish } from '../../contexts/LanguageContext';
import api from '../../lib/api';
import { PASS_THRESHOLD } from '../../lib/constants';
import { getModuleVisual } from '../../lib/moduleIcons';
import { useLanguage } from '../../contexts/LanguageContext';
import {
  RiCheckLine, RiArrowRightLine, RiArrowLeftLine,
  RiVolumeUpLine, RiRepeatLine, RiTrophyLine,
  RiMicLine, RiBarChartGroupedLine, RiBookLine,
  RiLightbulbLine, RiRobot2Line, RiQuestionLine, RiHospitalLine, RiMessage3Line, RiCloseLine,
  RiLockLine, RiCheckboxCircleLine, RiStethoscopeLine,
  RiSparklingLine, RiMedalLine, RiErrorWarningLine, RiHeartPulseLine,
  RiStarLine, RiArrowUpLine, RiBrainLine, RiSpeakLine, RiSearchLine,
  RiAwardLine, RiSparkling2Line, RiCheckDoubleLine, RiShieldCheckLine, RiFocus3Line, RiAlertLine
} from 'react-icons/ri';

export default function ModuleDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t, language, lang, getLocalized, getTranslation } = useLanguage();

  const STEPS = [
    { id: 1, label: t('step_grammar'),    short: 'Grammar',  requiredPrev: null  },
    { id: 2, label: t('step_vocab'),      short: 'Vocab',    requiredPrev: 1     },
    { id: 3, label: t('step_phrase'),     short: 'Phrases',  requiredPrev: 2     },
    { id: 4, label: t('step_gap'),        short: 'Practice', requiredPrev: 3     },
    { id: 5, label: t('step_quiz'),       short: 'Quiz',     requiredPrev: 4     },
    { id: 6, label: t('step_chat'),       short: 'Chat',     requiredPrev: 5     },
    { id: 7, label: t('step_results'),    short: 'Results',  requiredPrev: 6     },
  ];

  const [module, setModule] = useState(null);
  const [grammar, setGrammar] = useState([]);
  const [vocabulary, setVocabulary] = useState([]);
  const [phrases, setPhrases] = useState([]);
  const [tests, setTests] = useState([]);
  const [conversation, setConversation] = useState(null);

  const [step, setStep] = useState(1);
  const stepperRef = useRef(null);
  useEffect(() => {
    const el = stepperRef.current?.querySelector(`[data-step="${step}"]`);
    if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }, [step]);
  const [completedSteps, setCompletedSteps] = useState([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null); // 'locked' | 'error'
  const [vocabLearned, setVocabLearned] = useState(false);
  const [vocabQuery, setVocabQuery] = useState('');
  const [phraseCat, setPhraseCat] = useState('all');
  const [phrasesLearned, setPhrasesLearned] = useState(false);

  const [gapExercises, setGapExercises] = useState([]);
  const [gapAnswers, setGapAnswers] = useState({});
  const [gapChecked, setGapChecked] = useState(false);

  const [testAnswers, setTestAnswers] = useState({});
  const [testResult, setTestResult] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [overallResult, setOverallResult] = useState(null);

  const isStepUnlocked = (stepId) => {
    const s = STEPS.find(x => x.id === stepId);
    if (!s) return false;
    if (s.requiredPrev === null) return true;
    // Yakunlangan steplarga har doim qayta kirish mumkin
    if (completedSteps.includes(stepId)) return true;
    return completedSteps.includes(s.requiredPrev);
  };

  const handleStepClick = (stepId) => {
    if (!isStepUnlocked(stepId)) return;
    setStep(stepId);
  };

  const handleRestart = () => {
    try { localStorage.removeItem(`module_${id}_completed`); } catch (_) {}
    setCompletedSteps([]);
    setStep(1);
    setVocabLearned(false);
    setPhrasesLearned(false);
    setGapAnswers({});
    setGapChecked(false);
    setTestAnswers({});
    setTestResult(null);
    setFeedback(null);
    setOverallResult(null);
    toast.success(t('module_restarted'));
  };

  const completeAndGoNext = (nextStepId) => {
    const prevStepId = nextStepId - 1;
    setCompletedSteps(prev => {
      const updated = prev.includes(prevStepId) ? prev : [...prev, prevStepId];
      try {
        localStorage.setItem(`module_${id}_completed`, JSON.stringify(updated));
      } catch (_) {}
      return updated;
    });
    setStep(nextStepId);
  };

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setStep(1);
    setCompletedSteps([]);
    setVocabLearned(false);
    setPhrasesLearned(false);
    setGapAnswers({});
    setGapChecked(false);
    setTestAnswers({});
    setTestResult(null);
    setFeedback(null);
    setOverallResult(null);
    setConversation(null);
    fetchModuleData();
  }, [id]);

  const fetchModuleData = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [modRes, grammarRes, vocabRes, phraseRes, testRes] = await Promise.all([
        api.get(`/student/modules/${id}`),
        api.get(`/student/modules/${id}/grammar`).catch(() => ({ data: [] })),
        api.get(`/student/modules/${id}/vocabulary`),
        api.get(`/student/modules/${id}/phrasebook`),
        api.get(`/student/modules/${id}/tests`)
      ]);

      setModule(modRes.data);
      setGrammar(grammarRes.data || []);
      setVocabulary(vocabRes.data);
      setPhrases(phraseRes.data);
      setTests(testRes.data);

      const phraseList = phraseRes.data;
      if (phraseList && phraseList.length > 0) {
        setGapExercises(generateGapFill(phraseList, vocabRes.data || []));
      }

      let savedCompleted = [];
      try {
        const raw = localStorage.getItem(`module_${id}_completed`);
        if (raw) savedCompleted = JSON.parse(raw);
      } catch (_) {}

      try {
        const progressRes = await api.get(`/student/modules/${id}/progress`);
        if (progressRes.data) {
          if (progressRes.data.evaluation) {
            setFeedback(progressRes.data.evaluation);
            setOverallResult(progressRes.data.evaluation);
            savedCompleted = [1, 2, 3, 4, 5, 6, 7];
          } else if (progressRes.data.test_result) {
            setTestResult(progressRes.data.test_result);
            if (progressRes.data.test_result.passed) {
              savedCompleted = Array.from(new Set([...savedCompleted, 1, 2, 3, 4, 5]));
            }
          }
        }
      } catch (_) {}

      setCompletedSteps(savedCompleted);

      if (savedCompleted.includes(6)) {
        setStep(7);
      } else if (savedCompleted.includes(5)) {
        setStep(6);
      } else if (savedCompleted.includes(4)) {
        setStep(5);
      } else if (savedCompleted.includes(3)) {
        setStep(4);
      } else if (savedCompleted.includes(2)) {
        setStep(3);
      } else if (savedCompleted.includes(1)) {
        setStep(2);
      } else {
        setStep(1);
      }

      try {
        const convRes = await api.post(`/student/modules/${id}/start`);
        if (convRes.data) {
          setConversation({
            id: convRes.data.conversation_id || convRes.data.id,
            conversation_id: convRes.data.conversation_id || convRes.data.id,
            ...convRes.data
          });
        }
      } catch (_) {}

    } catch (err) {
      console.error('Fetch module err:', err);
      setLoadError(err?.response?.status === 403 ? 'locked' : 'error');
    } finally {
      setLoading(false);
    }
  };

  const generateGapFill = (items, vocabItems = []) => {
    if (!items || items.length === 0) return [];

    const GRAMMAR_DISTRACTORS = {
      'brings': ['brings', 'takes', 'leads', 'calls'],
      'bring': ['bring', 'take', 'lead', 'call'],
      'have': ['have', 'had', 'has', 'did'],
      'had': ['had', 'have', 'has', 'having'],
      'has': ['has', 'have', 'had', 'is'],
      'been': ['been', 'being', 'having', 'done'],
      'feeling': ['feeling', 'getting', 'staying', 'growing'],
      'feel': ['feel', 'look', 'sound', 'seem'],
      'having': ['having', 'getting', 'feeling', 'experiencing'],
      'opening': ['opening', 'closing', 'moving', 'swallowing'],
      'swelling': ['swelling', 'bleeding', 'redness', 'numbness'],
      'pain': ['pain', 'ache', 'pressure', 'sensation'],
      'worse': ['worse', 'better', 'constant', 'milder'],
      'getting': ['getting', 'becoming', 'turning', 'remaining'],
      'radiate': ['radiate', 'spread', 'travel', 'extend'],
      'start': ['start', 'begin', 'develop', 'occur'],
      'started': ['started', 'began', 'developed', 'occurred'],
      'persist': ['persist', 'continue', 'last', 'remain'],
      'lasts': ['lasts', 'persists', 'takes', 'continues'],
      'last': ['last', 'persist', 'take', 'continue'],
      'trigger': ['trigger', 'cause', 'provoke', 'induce'],
      'triggers': ['triggers', 'causes', 'provokes', 'induces'],
      'caused': ['caused', 'induced', 'triggered', 'formed'],
      'swallow': ['swallow', 'breathe', 'chew', 'speak'],
      'chew': ['chew', 'bite', 'swallow', 'speak'],
      'bite': ['bite', 'chew', 'press', 'hold'],
      'severe': ['severe', 'mild', 'moderate', 'slight'],
      'throbbing': ['throbbing', 'stabbing', 'dull', 'sharp'],
      'sharp': ['sharp', 'dull', 'mild', 'crushing'],
      'dull': ['dull', 'sharp', 'severe', 'acute'],
      'should': ['should', 'must', 'can', 'may'],
      'must': ['must', 'should', 'can', 'need'],
      'could': ['could', 'would', 'should', 'might'],
      'will': ['will', 'would', 'shall', 'can'],
      'when': ['when', 'where', 'how', 'why'],
      'how': ['how', 'when', 'where', 'what'],
      'what': ['what', 'which', 'how', 'where'],
      'where': ['where', 'when', 'how', 'what'],
      'since': ['since', 'for', 'during', 'from'],
      'for': ['for', 'since', 'during', 'until'],
      'do': ['do', 'does', 'did', 'are'],
      'does': ['does', 'do', 'did', 'is'],
      'did': ['did', 'do', 'does', 'was'],
      'is': ['is', 'are', 'was', 'were'],
      'are': ['are', 'is', 'were', 'was'],
      'you': ['you', 'they', 'we', 'he'],
    };

    return items.slice(0, 5).map((p, idx) => {
      const rawWords = p.phrase.split(/\s+/);
      const cleanWords = rawWords.map(w => w.replace(/[.,?!;:()'"]/g, ''));
      
      let chosenIdx = -1;
      
      // Priority 1: Key clinical / grammatical content word
      for (let i = 0; i < cleanWords.length; i++) {
        const lower = cleanWords[i].toLowerCase();
        if (GRAMMAR_DISTRACTORS[lower] && lower !== 'you' && lower !== 'what' && lower !== 'how' && lower !== 'is' && lower !== 'are' && lower !== 'do') {
          chosenIdx = i;
          break;
        }
      }

      // Priority 2: Auxiliaries or any word in distractor dict
      if (chosenIdx === -1) {
        for (let i = 0; i < cleanWords.length; i++) {
          const lower = cleanWords[i].toLowerCase();
          if (GRAMMAR_DISTRACTORS[lower]) {
            chosenIdx = i;
            break;
          }
        }
      }

      // Priority 3: Middle content word (length >= 4)
      if (chosenIdx === -1) {
        for (let i = 1; i < cleanWords.length - 1; i++) {
          if (cleanWords[i].length >= 4) {
            chosenIdx = i;
            break;
          }
        }
      }

      // Fallback
      if (chosenIdx === -1) {
        chosenIdx = cleanWords.length > 2 ? 1 : 0;
      }

      const targetWord = cleanWords[chosenIdx];
      const lowerTarget = targetWord.toLowerCase();
      const punctMatch = rawWords[chosenIdx].match(/[.,?!;:()]+$/);
      const trailingPunct = punctMatch ? punctMatch[0] : '';

      // Matnni bo'sh joydan oldingi va keyingi qismlarga ajratamiz
      const beforeWords = rawWords.slice(0, chosenIdx).join(' ');
      const afterWords = rawWords.slice(chosenIdx + 1).join(' ');

      return {
        id: idx,
        beforeText: beforeWords,
        afterText: afterWords,
        trailingPunct,
        targetLength: targetWord.length,
        answer: targetWord,
        hint_uz: p.hint_uz || p.hint || '',
        hint_ru: p.hint_ru || p.hint_uz || p.hint || '',
        hint_en: p.hint_en || p.phrase || '',
        hint: p.hint_uz || p.hint || '',
        original: p.phrase
      };
    });
  };

  const speakText = (text) => {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = 0.95;
    window.speechSynthesis.speak(utterance);
  };

  const handleTestSubmit = async () => {
    try {
      const res = await api.post(`/student/modules/${id}/tests/submit`, { answers: testAnswers });
      setTestResult(res.data);
      if (res.data.passed || res.data.score >= PASS_THRESHOLD) {
        toast.success(t('quiz_submitted_ok', { score: res.data.score, correct: res.data.correct, total: res.data.total }));
        completeAndGoNext(6);
      } else {
        toast.error(t('quiz_submitted_fail', { score: res.data.score, correct: res.data.correct, total: res.data.total }));
      }
    } catch (err) {
      console.error('Test submit err:', err);
      toast.error(t('quiz_submit_error'));
    }
  };

  const handleFinishChat = async (evalData) => {
    if (evalData && (evalData.score !== undefined || evalData.overall_score !== undefined)) {
      const normalized = evalData.evaluation || evalData;
      setFeedback(normalized);
      setOverallResult(normalized);
      completeAndGoNext(7);
      toast.success(t('chat_eval_report'));
      return;
    }
    try {
      let convId = conversation?.id;
      if (!convId) {
        const prog = await api.get(`/student/modules/${id}/progress`);
        convId = prog.data?.last_conversation?.id || prog.data?.conversation?.id;
      }
      if (convId) {
        const res = await api.post(`/student/conversations/${convId}/complete`);
        const data = res.data?.evaluation || res.data;
        setFeedback(data);
        setOverallResult(data);
        completeAndGoNext(7);
        toast.success(t('chat_eval_report'));
      } else {
        toast.error(t('results_not_available_desc') || "Avval virtual bemor bilan suhbat o'tkazing");
      }
    } catch (err) {
      console.error('Complete chat err:', err);
      toast.error(err.response?.data?.error || t('ui_error_generic') || 'Baholashda xatolik yuz berdi');
    }
  };

  const handleTestPass100 = () => {
    const mockEvaluation = {
      score: 100,
      passed: true,
      feedback: t('results_test_mode_feedback'),
      details: {
        grammar: 10,
        vocabulary: 10,
        fluency: 10,
        pronunciation: 10,
        clinical: 10,
        target_vocab_used: vocabulary.slice(0, 4).map(v => v.word),
        target_phrases_used: phrases.slice(0, 3).map(p => p.phrase),
        errors: []
      }
    };
    setFeedback(mockEvaluation);
    setOverallResult(mockEvaluation);
    completeAndGoNext(7);
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
        </div>
      </Layout>
    );
  }

  const activeResult = overallResult || feedback;

  if (loadError || !module) {
    const locked = loadError === 'locked';
    return (
      <Layout>
        <div className="max-w-lg mx-auto mt-10 bg-white border border-slate-200 rounded-3xl p-8 text-center space-y-4 shadow-xs">
          <div className={`w-14 h-14 mx-auto rounded-2xl flex items-center justify-center text-2xl ${locked ? 'bg-amber-50 text-amber-600 border border-amber-200' : 'bg-rose-50 text-rose-600 border border-rose-200'}`}>
            {locked ? <RiLockLine /> : <RiErrorWarningLine />}
          </div>
          <h2 className="text-lg font-black text-slate-900">{locked ? t('module_locked_title') : t('module_load_error_title')}</h2>
          <p className="text-sm text-slate-500">{locked ? t('module_locked_desc') : t('module_load_error_desc')}</p>
          <button
            onClick={() => navigate('/student/modules')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm transition-all"
          >
            <RiArrowLeftLine /> {t('back_to_modules')}
          </button>
        </div>
      </Layout>
    );
  }

  const visual = getModuleVisual(module, module?.specialty?.code);
  const ModIcon = visual.icon;

  return (
    <Layout>
      {/* ── Header & Breadcrumbs ── */}
      <div className="flex items-start gap-3 mb-5">
        <button
          onClick={() => navigate('/student/modules')}
          className="p-2 mt-0.5 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-all shadow-2xs shrink-0"
          aria-label={t('back_to_modules')}
          title={t('back_to_modules')}
        >
          <RiArrowLeftLine className="text-lg" />
        </button>

        <div className={`w-11 h-11 rounded-2xl flex items-center justify-center text-2xl font-bold shrink-0 border ${visual.bg}`}>
          <ModIcon />
        </div>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${visual.badge}`}>
              {t('module_n', { n: module?.order_index ?? '' })}
            </span>
            {module?.grammar_focus && (
              <span className="hidden sm:inline text-[11px] text-slate-500 font-medium truncate max-w-[420px]" title={module.grammar_focus}>
                {t('grammar_focus_label')}: {module.grammar_focus}
              </span>
            )}
          </div>
          <h1 className="text-lg sm:text-xl md:text-2xl font-black text-slate-900 tracking-tight mt-0.5 leading-snug">
            {getLocalized(module, 'title') || module?.title}
          </h1>
        </div>
      </div>

      {/* ── Step Indicators + Restart ── */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-xs mb-4 px-3 py-2.5">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 overflow-x-auto scrollbar-none flex-1 py-1" ref={stepperRef}>
            {STEPS.map((s, i) => {
              const isCompleted = completedSteps.includes(s.id);
              const isCurrent   = step === s.id;
              const isUnlocked  = isStepUnlocked(s.id);
              const isLocked    = !isUnlocked && !isCurrent;
              const circle = isCurrent
                ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-md shadow-indigo-200 ring-2 ring-indigo-200'
                : isCompleted ? 'bg-emerald-600 text-white'
                : isLocked ? 'bg-slate-100 text-slate-400 border border-slate-200'
                : 'bg-white border-2 border-indigo-300 text-indigo-600 hover:bg-indigo-50';
              return (
                <div key={s.id} className="flex items-center shrink-0" data-step={s.id}>
                  <button
                    onClick={() => handleStepClick(s.id)}
                    disabled={isLocked}
                    title={s.label}
                    className={`flex items-center gap-1.5 rounded-full pl-1 pr-1 sm:pr-3 py-1 text-xs font-bold transition-all ${isLocked ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'} ${isCurrent ? 'bg-indigo-50 border border-indigo-200 pr-3' : 'border border-transparent hover:bg-slate-50'}`}
                  >
                    <span className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-extrabold shrink-0 ${circle}`}>
                      {isCompleted && !isCurrent ? <RiCheckLine /> : isLocked ? <RiLockLine className="text-[10px]" /> : s.id}
                    </span>
                    <span className={`whitespace-nowrap ${isCurrent ? 'inline text-indigo-800' : 'hidden sm:inline'} ${isCompleted && !isCurrent ? 'text-emerald-700' : isLocked ? 'text-slate-400' : ''}`}>
                      {s.label}
                    </span>
                  </button>
                  {i < STEPS.length - 1 && <span className={`w-3 sm:w-5 h-0.5 mx-0.5 rounded-full shrink-0 ${isCompleted ? 'bg-emerald-400' : 'bg-slate-200'}`} />}
                </div>
              );
            })}
          </div>
          <button
            onClick={handleRestart}
            title={t('module_restart')}
            className="flex-shrink-0 flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-500 text-xs font-semibold hover:bg-red-50 hover:border-red-200 hover:text-red-600 transition-all"
          >
            <RiRepeatLine className="text-sm" />
            <span className="hidden md:inline">{t('module_restart_short')}</span>
          </button>
        </div>
        <p className="sm:hidden text-[11px] font-bold text-slate-500 mt-1.5 px-1">
          {t('step_n_of', { n: step, total: STEPS.length })}: <span className="text-indigo-700">{STEPS.find(s => s.id === step)?.label}</span>
        </p>
      </div>

      {/* ── Progress Summary Bar ── */}
      {(() => {
        const doneCount = STEPS.filter(s => completedSteps.includes(s.id)).length;
        const pct = Math.round((doneCount / STEPS.length) * 100);
        return (
          <div className="mb-6 bg-white p-3 rounded-2xl border border-slate-200/80 shadow-xs">
            <div className="flex justify-between items-center mb-1.5 text-xs font-bold">
              <span className="text-slate-500">
                {t('steps_progress_text', { done: doneCount, total: STEPS.length })}
              </span>
              <span className="text-indigo-600">{pct}%</span>
            </div>
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-indigo-500 via-teal-500 to-emerald-500 rounded-full transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })()}

      {/* ════════════════════════════════════════════════════════════════ */}
      {/* ── STEP 1: Clinical Grammar (GrammarStep component) ─────────── */}
      {/* ════════════════════════════════════════════════════════════════ */}
      {step === 1 && (
        <GrammarStep
          module={module}
          grammar={grammar}
          speakText={speakText}
          storageKey={`module_${id}`}
          onComplete={() => completeAndGoNext(2)}
        />
      )}

      {/* ════════════════════════════════════════════════════════════════ */}
      {/* ── STEP 2: Vocabulary (3-Language Support & Light Mode) ─────── */}
      {/* ════════════════════════════════════════════════════════════════ */}
      {step === 2 && (
        <div className="animate-fade-in space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
            <div>
              <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                <RiBookLine className="text-indigo-600" /> {t('vocab_title')}
              </h2>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                {t('vocab_subtitle')} ({vocabulary.length} {t('term_count_suffix')})
              </p>
            </div>
            <span className="text-xs px-3 py-1 bg-indigo-50 text-indigo-700 font-bold rounded-full border border-indigo-200">
              {t('step_badge_2')}
            </span>
          </div>

          <div className="relative">
            <RiSearchLine className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={vocabQuery}
              onChange={(e) => setVocabQuery(e.target.value)}
              placeholder={t('vocab_search_placeholder')}
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-300"
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {vocabulary.filter(v => !vocabQuery.trim() || [v.word, v.translation_uz, v.translation_ru, v.definition_en].join(' ').toLowerCase().includes(vocabQuery.trim().toLowerCase())).map((v) => {
              const transText = lang === 'en'
                ? null
                : lang === 'ru'
                ? (v.translation_ru || v.translation_uz || v.translation)
                : (v.translation_uz || v.translation);

              const def = lang === 'en'
                ? (looksEnglish(v.definition_en) ? v.definition_en : (looksEnglish(v.definition) ? v.definition : null))
                : lang === 'ru'
                ? (v.definition_ru || v.definition_uz || v.definition)
                : (v.definition_uz || v.definition);

              return (
                <div
                  key={v.id}
                  className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs hover:shadow-md hover:border-indigo-300 transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div>
                        <h3 className="text-base font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
                          {v.word}
                        </h3>
                        {v.pronunciation && (
                          <p className="text-[11px] text-slate-400 font-mono tracking-tight">{v.pronunciation}</p>
                        )}
                        {transText && (
                          <p className="text-xs font-bold text-indigo-600 mt-0.5">
                            {transText}
                          </p>
                        )}
                      </div>

                      <button
                        onClick={() => speakText(v.word)}
                        title={t('vocab_listen')}
                        className="p-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-600 transition-colors cursor-pointer flex-shrink-0"
                      >
                        <RiVolumeUpLine size={18} />
                      </button>
                    </div>

                    {def && (
                      <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 mb-3">
                        <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                          <span>{t('vocab_definition')}</span>
                          <button
                            onClick={() => speakText(def)}
                            className="text-slate-400 hover:text-indigo-600 transition-colors"
                            title={t('listen')}
                          >
                            <RiVolumeUpLine size={13} />
                          </button>
                        </div>
                        <p className="text-xs text-slate-700 font-medium leading-relaxed">
                          {def}
                        </p>
                      </div>
                    )}

                    {v.example && (
                      <div className="text-xs text-slate-600 italic bg-amber-50/50 p-2.5 rounded-xl border border-amber-100 flex items-start gap-2">
                        <span className="text-amber-500 font-bold not-italic">{t('example_short')}:</span>
                        <span className="flex-1">"{v.example}"</span>
                        <button
                          onClick={() => speakText(v.example)}
                          className="text-amber-600 hover:text-amber-800 flex-shrink-0"
                          title={t('listen_example')}
                        >
                          <RiVolumeUpLine size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
            <button
              onClick={() => setStep(1)}
              className="px-5 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-xs hover:bg-slate-50 transition-all shadow-2xs"
            >
              ← {t('step_grammar')}
            </button>
            <button
              onClick={() => completeAndGoNext(3)}
              className="px-6 py-3 rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white font-extrabold text-sm shadow-md shadow-indigo-200 transition-all flex items-center gap-2 cursor-pointer hover:scale-[1.02]"
            >
              <span>{t('vocab_all_learned')}</span>
              <RiArrowRightLine className="text-base" />
            </button>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════ */}
      {/* ── STEP 3: Phrasebook (3-Language Support & Light Mode) ─────── */}
      {/* ════════════════════════════════════════════════════════════════ */}
      {step === 3 && (
        <div className="animate-fade-in space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
            <div>
              <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                <RiMessage3Line className="text-indigo-600" /> {t('phrase_title')}
              </h2>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                {t('phrase_subtitle')} ({phrases.length} {t('phrase_count_suffix')})
              </p>
            </div>
            <span className="text-xs px-3 py-1 bg-indigo-50 text-indigo-700 font-bold rounded-full border border-indigo-200">
              {t('step_badge_3')}
            </span>
          </div>

          {(() => {
            const cats = [...new Set(phrases.map(p => p.category).filter(Boolean))];
            if (cats.length < 2) return null;
            return (
              <div className="flex gap-1.5 overflow-x-auto scrollbar-none pb-1">
                {[['all', t('phrase_all_categories')], ...cats.map(c => [c, c])].map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => setPhraseCat(key)}
                    className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${phraseCat === key ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}
                  >
                    {label}{key !== 'all' && <span className="ml-1 opacity-70">{phrases.filter(p => p.category === key).length}</span>}
                  </button>
                ))}
              </div>
            );
          })()}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {phrases.filter(p => phraseCat === 'all' || p.category === phraseCat).map((p) => {
              const hintText = lang === 'en'
                ? (looksEnglish(p.hint_en) ? p.hint_en : null)
                : lang === 'ru'
                ? (p.hint_ru || p.hint_uz || p.hint)
                : (p.hint_uz || p.hint);
              const patientText = lang === 'en'
                ? null
                : lang === 'ru'
                ? (p.patient_response_ru || p.patient_response_uz)
                : p.patient_response_uz;

              return (
                <div
                  key={p.id}
                  className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs hover:shadow-md hover:border-indigo-300 transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[11px] font-bold px-2.5 py-0.5 bg-slate-100 text-slate-600 rounded-full border border-slate-200">
                        {p.category}
                      </span>
                      <button
                        onClick={() => speakText(p.phrase)}
                        title={t('phrase_listen')}
                        className="p-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-600 transition-colors cursor-pointer"
                      >
                        <RiVolumeUpLine size={16} />
                      </button>
                    </div>

                    <h3 className="text-sm font-black text-slate-900 leading-snug mb-1">
                      "{p.phrase}"
                    </h3>
                    {p.pronunciation && (
                      <p className="text-[11px] text-slate-400 font-mono tracking-tight mb-2">{p.pronunciation}</p>
                    )}

                    {hintText && (
                      <p className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                        <span className="font-semibold text-slate-700">{t('phrase_hint')}:</span> {hintText}
                      </p>
                    )}

                    {/* Bemorning namunaviy javobi */}
                    {p.patient_response && (
                      <div className="mt-2 text-xs bg-emerald-50/60 border border-emerald-100 rounded-xl p-2.5 flex items-start gap-2">
                        <span className="text-emerald-700 font-bold flex-shrink-0">{t('phrase_patient_reply')}:</span>
                        <div className="flex-1 min-w-0">
                          <span className="text-slate-700 italic">"{p.patient_response}"</span>
                          {patientText && <p className="text-[11px] text-slate-500 mt-0.5">{patientText}</p>}
                        </div>
                        <button
                          onClick={() => speakText(p.patient_response)}
                          className="text-emerald-600 hover:text-emerald-800 flex-shrink-0"
                          title={t('phrase_listen')}
                        >
                          <RiVolumeUpLine size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Namunaviy dialog — Word fayldagi to'liq shifokor–bemor suhbati */}
          {Array.isArray(module?.reference_dialogue) && module.reference_dialogue.length > 0 && (
            <details className="bg-white border border-slate-200 rounded-3xl shadow-xs group">
              <summary className="cursor-pointer select-none px-6 py-4 flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
                  <RiMessage3Line className="text-indigo-600" />
                  {t('reference_dialogue_title')}
                  <span className="text-[11px] font-bold text-slate-500 bg-slate-100 border border-slate-200 rounded-full px-2 py-0.5">
                    {module.reference_dialogue.length} {t('reference_dialogue_turns')}
                  </span>
                </span>
                <span className="text-xs text-indigo-600 font-bold group-open:hidden">{t('show')} ▾</span>
                <span className="text-xs text-indigo-600 font-bold hidden group-open:inline">{t('hide')} ▴</span>
              </summary>
              <div className="px-6 pb-6 space-y-2 max-h-[480px] overflow-y-auto">
                {module.reference_dialogue.map((turn, i) => {
                  const isStudentSide = turn.role === 'doctor' || (module?.specialty?.student_role === 'nurse' && turn.role === 'nurse');
                  return (
                    <div key={i} className={`flex ${isStudentSide ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed shadow-2xs ${isStudentSide ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-800 border border-slate-200'}`}>
                        <span className={`block text-[10px] font-black uppercase tracking-wider mb-0.5 ${isStudentSide ? 'text-indigo-200' : 'text-slate-500'}`}>{turn.label}</span>
                        {turn.text}
                      </div>
                    </div>
                  );
                })}
              </div>
            </details>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
            <button
              onClick={() => setStep(2)}
              className="px-5 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-xs hover:bg-slate-50 transition-all shadow-2xs"
            >
              ← {t('step_vocab')}
            </button>
            <button
              onClick={() => completeAndGoNext(4)}
              className="px-6 py-3 rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white font-extrabold text-sm shadow-md shadow-indigo-200 transition-all flex items-center gap-2 cursor-pointer hover:scale-[1.02]"
            >
              <span>{t('phrase_all_learned')}</span>
              <RiArrowRightLine className="text-base" />
            </button>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════ */}
      {/* ── STEP 4: Gap Fill ─────────────────────────────────────────── */}
      {/* ════════════════════════════════════════════════════════════════ */}
      {/* ════════════════════════════════════════════════════════════════ */}
      {/* ── STEP 4: Gap Fill (Qo'lda yozish + Glassmorphism) ──────────── */}
      {/* ════════════════════════════════════════════════════════════════ */}
      {step === 4 && (
        <div className="animate-fade-in space-y-6">
          <div className="card-glass p-5 sm:p-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-100/80 text-emerald-800 border border-emerald-200">
                  {t('step_badge_4') || "4-bosqich"}
                </span>
                <span className="text-xs font-bold text-slate-400">
                  {gapExercises.length} {t('gap_exercises_count') || "ta mashq"}
                </span>
              </div>
              <h2 className="text-lg sm:text-xl font-black text-slate-900 flex items-center gap-2">
                <RiBookLine className="text-emerald-600" /> {t('gap_title') || "Gap-Fill: Bo'sh joyni to'ldiring"}
              </h2>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                {t('gap_subtitle_manual') || "Jumlada tushirib qoldirilgan tibbiy so'zni klaviaturadan to'g'ri yozing. So'z uzunligi bo'sh joy o'lchamiga moslangan."}
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {gapExercises.map((ex) => {
              const userVal = (gapAnswers[ex.id] || '').trim();
              const isMatch = userVal.toLowerCase() === ex.answer.toLowerCase();
              const isCorrect = gapChecked && isMatch;
              const isWrong = gapChecked && !isMatch;

              const hintText = lang === 'en'
                ? (looksEnglish(ex.hint_en) ? ex.hint_en : ex.original)
                : lang === 'ru'
                ? (ex.hint_ru || ex.hint_uz || ex.hint)
                : (ex.hint_uz || ex.hint);

              // Input kengligi so'z uzunligiga mos: har bir harf uchun ~13px + padding
              const inputWidthCh = Math.max(ex.targetLength + 2, 8);

              return (
                <div
                  key={ex.id}
                  className={`card-glass p-5 sm:p-6 transition-all duration-300 ${
                    isCorrect
                      ? 'border-emerald-400/80 bg-emerald-50/40 shadow-emerald-500/10'
                      : isWrong
                      ? 'border-rose-400/80 bg-rose-50/40 shadow-rose-500/10'
                      : 'hover:border-slate-300'
                  }`}
                >
                  {hintText && (
                    <div className="flex items-center gap-2 text-xs text-slate-500 font-medium mb-3 bg-white/60 backdrop-blur-xs px-3 py-1.5 rounded-xl border border-slate-100 w-fit">
                      <RiMessage3Line className="text-indigo-600 shrink-0" />
                      <span>{hintText}</span>
                    </div>
                  )}

                  {/* Inline jumla va uning ichida aniq uzunlikdagi input */}
                  <div className="text-sm sm:text-base font-bold text-slate-800 leading-loose flex flex-wrap items-center gap-x-2 gap-y-2">
                    <span className="w-6 h-6 rounded-full bg-slate-900 text-white text-[11px] font-black flex items-center justify-center shrink-0">
                      {ex.id + 1}
                    </span>

                    {ex.beforeText && <span>{ex.beforeText}</span>}

                    {/* Mos so'z uzunligidagi maxsus input */}
                    <div className="inline-flex items-center relative">
                      <input
                        type="text"
                        disabled={gapChecked}
                        maxLength={ex.targetLength + 4}
                        placeholder={'•'.repeat(ex.targetLength)}
                        value={gapAnswers[ex.id] || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setGapAnswers(prev => ({ ...prev, [ex.id]: val }));
                        }}
                        style={{ width: `${inputWidthCh}ch` }}
                        className={`text-center font-extrabold text-sm sm:text-base px-2.5 py-1 rounded-xl transition-all outline-none ${
                          gapChecked
                            ? isCorrect
                              ? 'bg-emerald-100/80 border-2 border-emerald-500 text-emerald-900 shadow-sm'
                              : 'bg-rose-100/80 border-2 border-rose-500 text-rose-900 line-through'
                            : 'input-glass text-blue-700 font-bold focus:border-blue-500 focus:bg-white shadow-xs'
                        }`}
                      />
                      {ex.trailingPunct && <span className="ml-0.5">{ex.trailingPunct}</span>}
                    </div>

                    {ex.afterText && <span>{ex.afterText}</span>}
                  </div>

                  {/* Tekshirilgandan so'ng to'g'ri so'z ko'rsatmasi */}
                  {gapChecked && (
                    <div className="mt-3.5 pt-3 border-t border-slate-200/60 flex items-center gap-2 text-xs">
                      {isCorrect ? (
                        <span className="text-emerald-700 font-extrabold flex items-center gap-1.5 bg-emerald-100/60 px-3 py-1 rounded-lg">
                          ✓ {t('correct') || "To'g'ri!"}
                        </span>
                      ) : (
                        <span className="text-rose-700 font-semibold flex items-center gap-1.5 bg-rose-100/60 px-3 py-1 rounded-lg">
                          ✗ {t('correct_answer_is') || "To'g'ri javob"}: <strong className="font-black text-slate-900 underline">{ex.answer}</strong>
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
            <button
              onClick={() => setStep(3)}
              className="px-5 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-xs hover:bg-slate-50 transition-all shadow-2xs"
            >
              ← {t('step_phrase')}
            </button>

            {!gapChecked ? (
              <button
                onClick={() => setGapChecked(true)}
                disabled={gapExercises.some(ex => !(gapAnswers[ex.id] || '').trim())}
                className="px-6 py-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-sm shadow-md shadow-emerald-200 transition-all disabled:opacity-50 cursor-pointer"
              >
                {t('gap_check') || "Javoblarni tekshirish"}
              </button>
            ) : (() => {
              const gapScore = gapExercises.reduce((acc, ex) => {
                const ans = (gapAnswers[ex.id] || '').trim().toLowerCase();
                return acc + (ans === ex.answer.toLowerCase() ? 1 : 0);
              }, 0);
              const gapPercent = Math.round((gapScore / gapExercises.length) * 100);
              const passed = gapPercent >= PASS_THRESHOLD;

              return passed ? (
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-emerald-700 font-extrabold text-xs bg-emerald-50 px-3 py-2 rounded-xl border border-emerald-200">
                    {t('gap_score_passed', { pct: gapPercent }) || `Muvaffaqiyatli: ${gapPercent}%`}
                  </span>
                  <button
                    onClick={() => completeAndGoNext(5)}
                    className="px-6 py-3 rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white font-extrabold text-sm shadow-md shadow-indigo-200 transition-all flex items-center gap-2 cursor-pointer"
                  >
                    <span>{t('gap_next')}</span>
                    <RiArrowRightLine />
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-rose-700 font-extrabold text-xs bg-rose-50 px-3 py-2 rounded-xl border border-rose-200">
                    {t('gap_score_failed', { pct: gapPercent }) || `Ball: ${gapPercent}%. 60% dan yuqori bo'lishi kerak.`}
                  </span>
                  <button
                    onClick={() => {
                      setGapChecked(false);
                      setGapAnswers({});
                      setGapExercises(generateGapFill(phrases, vocabulary));
                    }}
                    className="px-5 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 font-bold text-xs hover:bg-amber-100 transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <RiRepeatLine /> {t('retry')}
                  </button>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════ */}
      {/* ── STEP 5: Quiz ─────────────────────────────────────────────── */}
      {/* ════════════════════════════════════════════════════════════════ */}
      {step === 5 && (
        <div className="animate-fade-in space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
            <div>
              <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                <RiQuestionLine className="text-indigo-600" /> {t('quiz_title')}
              </h2>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                {t('quiz_subtitle')}
              </p>
            </div>
            <span className="text-xs px-3 py-1 bg-indigo-50 text-indigo-700 font-bold rounded-full border border-indigo-200">
              {t('step_badge_5')}
            </span>
          </div>

          <div className="space-y-4">
            {tests.map((q, i) => (
              <div key={q.id} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
                <p className="text-sm font-extrabold text-slate-900 mb-3.5">
                  {i + 1}. {pickLang(q, 'question', lang) || q.question}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {['A', 'B', 'C', 'D'].map((opt) => {
                    const optKey = `option_${opt.toLowerCase()}`;
                    const optText = pickLang(q, optKey, lang) || q[optKey];
                    const isSelected = testAnswers[q.id] === opt;

                    return (
                      <button
                        key={opt}
                        onClick={() => setTestAnswers(prev => ({ ...prev, [q.id]: opt }))}
                        className={`text-left p-3 rounded-xl text-xs border font-medium transition-all flex items-center gap-2.5 cursor-pointer ${
                          isSelected
                            ? 'bg-indigo-50 border-indigo-500 text-indigo-900 font-bold shadow-xs'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-indigo-300'
                        }`}
                      >
                        <span className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-black flex-shrink-0 ${
                          isSelected ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-700'
                        }`}>
                          {opt}
                        </span>
                        <span className="flex-1">{optText}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
            <button
              onClick={() => setStep(4)}
              className="px-5 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-xs hover:bg-slate-50 transition-all shadow-2xs"
            >
              ← {t('step_gap')}
            </button>

            <span className="text-xs font-bold text-slate-500 order-last sm:order-none w-full sm:w-auto text-center">
              {t('answered_count', { done: Object.keys(testAnswers).length, total: tests.length })}
            </span>
            <button
              onClick={handleTestSubmit}
              disabled={Object.keys(testAnswers).length < tests.length}
              title={Object.keys(testAnswers).length < tests.length ? t('answer_all_hint', { done: Object.keys(testAnswers).length, total: tests.length }) : ''}
              className="px-6 py-3 rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white font-extrabold text-sm shadow-md shadow-indigo-200 transition-all disabled:opacity-50 cursor-pointer"
            >
              {t('quiz_submit')}
            </button>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════ */}
      {/* ── STEP 6: Virtual Patient Chat ─────────────────────────────── */}
      {/* ════════════════════════════════════════════════════════════════ */}
      {step === 6 && (
        <div className="animate-fade-in space-y-6">
          <VirtualPatientChat
            moduleId={id}
            module={module}
            conversationId={conversation?.conversation_id || conversation?.id}
            phrasebook={phrases}
            onFinish={handleFinishChat}
            onTestPass100={handleTestPass100}
          />
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════ */}
      {/* ── STEP 7: Overall Results & Clinical Feedback (Light Mode) ─── */}
      {/* ════════════════════════════════════════════════════════════════ */}
      {step === 7 && (
        <div className="animate-fade-in space-y-6">
          {activeResult ? (
            <>
              {/* ── 1. Hero Master Certificate & Score Card (Light Clinical Design) ── */}
              <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-50 via-teal-50/60 to-cyan-50 border-2 border-emerald-200/90 p-6 md:p-8 shadow-xl shadow-emerald-500/5">
                <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
                  
                  {/* Left Info & Badges */}
                  <div className="flex-1 space-y-3 text-center md:text-left">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100/80 border border-emerald-300 text-emerald-800 text-xs font-extrabold">
                      <RiAwardLine className="text-emerald-700" />
                      <span>{t('results_eval_report')} • Modul {module?.order_index}</span>
                    </div>

                    <h2 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight leading-tight">
                      {module?.title}
                    </h2>

                    <p className="text-xs md:text-sm text-slate-600 max-w-xl font-medium leading-relaxed">
                      {activeResult.passed !== false
                        ? t('results_passed_desc')
                        : t('results_failed_desc')}
                    </p>

                    {/* Status Badge */}
                    <div className="pt-2">
                      {activeResult.passed !== false ? (
                        <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-emerald-600 text-white font-extrabold text-xs shadow-sm">
                          <RiShieldCheckLine className="text-base" />
                          <span>{t('results_passed_badge')}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-amber-500 text-white font-extrabold text-xs shadow-sm">
                          <RiAlertLine className="text-base" />
                          <span>{t('results_failed_badge')}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Right: Overall Score Summary */}
                  <div className="w-full md:w-auto flex flex-col items-center">
                    <div className="relative w-48 md:w-56 p-6 rounded-2xl bg-white border border-emerald-200 shadow-sm flex flex-col items-center text-center">
                      <div className="text-5xl md:text-6xl font-black text-emerald-700 tracking-tighter tabular">
                        {activeResult.score ?? 85}%
                      </div>
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mt-1">
                        {t('results_overall_score')}
                      </span>
                      <span className="text-[10px] text-slate-400 font-medium mt-0.5">
                        {t('results_ai_engine')}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* ── 2. 5-Metric Clinical Competency Cards Grid ── */}
              <div className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <RiBarChartGroupedLine className="text-indigo-600" />
                    <span>{t('results_competency_matrix')}</span>
                  </h3>
                  <span className="text-xs text-slate-500 font-medium">
                    {t('results_max_score')}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3.5">
                  {[
                    { key: 'grammar',       name: t('results_grammar'),       desc: t('comp_grammar'),           icon: RiBrainLine,       color: 'indigo' },
                    { key: 'vocabulary',    name: t('results_vocab'),         desc: t('comp_vocabulary'),     icon: RiBookLine,        color: 'cyan' },
                    { key: 'fluency',       name: t('results_fluency'),       desc: t('comp_fluency_desc'),       icon: RiSpeakLine,       color: 'emerald' },
                    { key: 'pronunciation', name: t('results_pronunciation'), desc: t('comp_pron_desc'), icon: RiVolumeUpLine,    color: 'blue' },
                    { key: 'clinical',      name: t('results_clinical'),      desc: t('comp_clinical'),       icon: RiStethoscopeLine, color: 'amber' }
                  ].map((m) => {
                    const rawVal = activeResult.details?.[m.key] ?? (activeResult.score ? Math.round(activeResult.score / 10) : 8);
                    const score10 = typeof rawVal === 'number' ? Math.min(10, Math.max(1, rawVal)) : 8;
                    const percent = score10 * 10;
                    const Icon = m.icon;
                    const isHigh = score10 >= 7;
                    const isMid = score10 >= 5 && score10 < 7;

                    return (
                      <div
                        key={m.key}
                        className="bg-white border border-slate-200 rounded-2xl p-3 sm:p-4 shadow-xs hover:shadow-md hover:border-indigo-300 transition-all flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
                              <Icon size={15} />
                            </div>
                            <span className={`text-[9px] sm:text-[10px] font-black px-1.5 sm:px-2 py-0.5 rounded-md ${
                              isHigh
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : isMid
                                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                            }`}>
                              {isHigh ? t('results_level_excellent') : isMid ? t('results_level_good') : t('results_level_attention')}
                            </span>
                          </div>

                          <p className="text-xs font-black text-slate-900 truncate">{m.name}</p>
                          <p className="text-[10px] sm:text-[11px] text-slate-500 mb-2 sm:mb-3 line-clamp-2">{m.desc}</p>
                        </div>

                        <div>
                          <div className="flex items-baseline justify-between mb-1.5">
                            <span className="text-lg font-black text-slate-900">
                              {score10}<span className="text-xs font-medium text-slate-400">/10</span>
                            </span>
                            <span className="text-xs font-bold text-indigo-600">{percent}%</span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500 rounded-full transition-all duration-700"
                              style={{ width: `${percent}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* ── 3. AI Clinical Mentor Recommendations ── */}
              {activeResult.feedback && (
                <div className="bg-indigo-50/70 border border-indigo-200/90 rounded-3xl p-5 md:p-6 shadow-xs">
                  <div className="flex items-center gap-2 mb-2 text-indigo-900 font-extrabold text-sm">
                    <RiSparkling2Line className="text-indigo-600 text-base" />
                    <span>{t('results_ai_mentor')}</span>
                  </div>
                  <p className="text-xs md:text-sm text-slate-800 font-medium leading-relaxed">
                    {activeResult.feedback}
                  </p>
                </div>
              )}

              {/* ── 4. Differential Error Corrections ── */}
              {activeResult.details?.errors && activeResult.details.errors.length > 0 && (
                <div className="bg-white border border-slate-200 rounded-3xl p-5 md:p-6 shadow-xs space-y-3">
                  <div className="flex items-center gap-2 text-slate-900 font-extrabold text-xs uppercase tracking-wider mb-2">
                    <RiAlertLine className="text-rose-500 text-base" />
                    <span>{t('results_errors_title')} ({activeResult.details.errors.length})</span>
                  </div>

                  <div className="space-y-3">
                    {activeResult.details.errors.map((err, idx) => (
                      <div key={idx} className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-2">
                        <div className="flex items-start gap-2">
                          <span className="text-[10px] font-black px-2 py-0.5 bg-rose-100 text-rose-700 rounded-md flex-shrink-0 mt-0.5">
                            {t('results_original_error')}
                          </span>
                          <span className="text-xs text-rose-700 font-medium line-through">
                            {err.original}
                          </span>
                        </div>

                        <div className="flex items-start gap-2">
                          <span className="text-[10px] font-black px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-md flex-shrink-0 mt-0.5">
                            ✓ {t('results_correction')}
                          </span>
                          <span className="text-xs text-emerald-800 font-bold">
                            {err.correction}
                          </span>
                        </div>

                        {err.explanation && (
                          <div className="flex items-start gap-1.5 text-[11px] text-slate-500 pt-1 border-t border-slate-200/50">
                            <RiLightbulbLine className="text-amber-500 flex-shrink-0 mt-0.5" />
                            <span>{err.explanation}</span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ── 5. Action Dock (Conditional Unlocking & Retrying) ── */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-3 border-t border-slate-200">
                <button
                  onClick={() => navigate('/student/modules')}
                  className="w-full sm:w-auto px-5 py-3 rounded-2xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-extrabold text-xs transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RiArrowLeftLine />
                  <span>{t('results_all_modules_btn')}</span>
                </button>

                <div className="flex flex-wrap items-center justify-center sm:justify-end gap-3 w-full sm:w-auto">
                  {/* Retry Button */}
                  <button
                    onClick={() => {
                      setStep(6);
                    }}
                    className={`w-full sm:w-auto px-5 py-3 rounded-xl border font-bold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer ${
                      activeResult.score >= PASS_THRESHOLD
                        ? 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
                        : 'bg-rose-600 hover:bg-rose-700 border-rose-700 text-white'
                    }`}
                  >
                    <RiRepeatLine className="text-base" />
                    <span>{activeResult.score >= PASS_THRESHOLD ? (t('results_retry_btn')) : t('results_retry_chat')}</span>
                  </button>

                  {/* Next Module Button / Course Completion Banner */}
                  {module?.next_module ? (
                    activeResult.score >= PASS_THRESHOLD ? (
                      <button
                        onClick={() => navigate(`/student/modules/${module.next_module.id}`)}
                        className="w-full sm:w-auto px-6 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-xs sm:text-sm shadow-lg shadow-emerald-500/20 transition-all flex items-center justify-between sm:justify-center gap-3 cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
                      >
                        <div className="flex flex-col items-start text-left">
                          <span className="text-[10px] font-bold text-emerald-100 uppercase tracking-wider">
                            {t('results_next_module_label')} #{module.next_module.order_index}
                          </span>
                          <span className="font-black text-white text-xs sm:text-sm truncate max-w-[200px] sm:max-w-[280px]">
                            {lang === 'ru' ? (module.next_module.title_ru || module.next_module.title) : lang === 'uz' ? (module.next_module.title_uz || module.next_module.title) : (module.next_module.title_en || module.next_module.title)}
                          </span>
                        </div>
                        <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center text-white shrink-0 ml-1">
                          <RiArrowRightLine className="text-lg" />
                        </div>
                      </button>
                    ) : (
                      <div className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-slate-100 border border-slate-200 text-slate-400 font-extrabold text-xs cursor-not-allowed">
                        <RiLockLine className="text-sm" />
                        <span>{t('results_next_locked_msg')}</span>
                      </div>
                    )
                  ) : (
                    <div className="flex items-center gap-3 bg-gradient-to-r from-amber-500/10 via-emerald-500/10 to-teal-500/10 border border-emerald-300 rounded-2xl px-5 py-3 shadow-xs">
                      <RiTrophyLine className="text-amber-500 text-2xl shrink-0" />
                      <div>
                        <p className="text-xs font-black text-slate-900">
                          {t('results_course_completed_title')}
                        </p>
                        <p className="text-[11px] text-slate-500 font-medium">
                          {t('results_course_completed_desc')}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="text-center py-16 bg-white rounded-3xl border border-slate-200 p-8 shadow-xs">
              <RiAwardLine className="text-5xl text-slate-400 mx-auto mb-3" />
              <h3 className="text-lg font-black text-slate-800">
                {t('results_not_available_title')}
              </h3>
              <p className="text-xs text-slate-500 mt-1 mb-6">
                {t('results_not_available_desc')}
              </p>
              <button
                onClick={() => setStep(6)}
                className="px-6 py-3 rounded-2xl bg-indigo-600 text-white font-extrabold text-xs shadow-md shadow-indigo-200 cursor-pointer"
              >
                {t('chat_virtual_patient_btn_step')}
              </button>
            </div>
          )}
        </div>
      )}
    </Layout>
  );
}
