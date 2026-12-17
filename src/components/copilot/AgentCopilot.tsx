import { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Camera,
  Check,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Loader2,
  Mic,
  MicOff,
  Pause,
  PenTool,
  Play,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { LANGUAGES } from '../../data/languages';
import { sendCopilotCommandViaAi } from '../../services/aiService';
import { audioEngine, startSpeechDictation, stopActiveSpeechRecognition } from '../../utils/audioEngine';
import {
  COPILOT_FIELD_REGISTRY,
  COPILOT_ROUTE_REGISTRY,
  buildLocalCopilotPlan,
  captureLiveScreenSnapshot,
  detectVoiceControlDirective,
  getCopilotLangLabel,
} from '../../utils/copilotRegistry';
import type {
  AppState,
  CopilotChatTurn,
  CopilotFsmState,
  CopilotMicroStep,
  LanguageCode,
  Scholarship,
  ViewId,
} from '../../types/scholarship';

interface AgentCopilotProps {
  state: AppState;
  selectedScholarship: Scholarship;
  screenGuideTrigger?: number;
  onNavigate: (view: ViewId) => void;
  onFillField: (
    section: CopilotMicroStep['fieldSection'],
    fieldKey: string,
    value: string,
  ) => void;
  onTriggerPortalAction: (actionId: string) => void;
  onExportDocument: (format: 'pdf' | 'text' | 'print') => void;
  onUploadCapturedPhoto: (file: File, category: string) => Promise<void>;
  onRollbackSnapshot: (snapshot: AppState) => void;
  onShowToast: (msg: string, type?: 'success' | 'info' | 'warning') => void;
}

const NUDGE_DISMISSED_KEY = 'grantdesk_copilot_nudge_dismissed';

export function AgentCopilot({
  state,
  selectedScholarship,
  screenGuideTrigger = 0,
  onNavigate,
  onFillField,
  onTriggerPortalAction,
  onExportDocument,
  onUploadCapturedPhoto,
  onRollbackSnapshot,
  onShowToast,
}: AgentCopilotProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [fsmState, setFsmState] = useState<CopilotFsmState>('IDLE');
  const [fsmBeforePause, setFsmBeforePause] = useState<CopilotFsmState>('IDLE');
  const [copilotLang, setCopilotLang] = useState<LanguageCode>(state.portalLang);
  const [voiceReplyEnabled, setVoiceReplyEnabled] = useState(true);
  const [textInput, setTextInput] = useState('');
  const [turns, setTurns] = useState<CopilotChatTurn[]>([
    {
      id: 'cp-welcome',
      sender: 'copilot',
      lang: state.portalLang,
      text: 'Hello! I am your GrantDesk Multilingual Co-Browsing Copilot. Speak or type in Hindi, Tamil, Telugu, Kannada, Bengali, Marathi, Gujarati, Malayalam, Punjabi, or English to navigate, fill forms, check eligibility, capture KYC photos, or export PDFs—always with your step-by-step approval.',
    },
  ]);

  const [planTitle, setPlanTitle] = useState('');
  const [steps, setSteps] = useState<CopilotMicroStep[]>([]);
  const [stepIdx, setStepIdx] = useState(0);
  const [activeStepSnapshot, setActiveStepSnapshot] = useState<AppState | null>(null);
  const [sessionStartSnapshot, setSessionStartSnapshot] = useState<AppState | null>(null);
  const [confirmTerminatePending, setConfirmTerminatePending] = useState(false);

  // Live visual grounding highlight box
  const [highlightRect, setHighlightRect] = useState<{
    top: number;
    left: number;
    width: number;
    height: number;
    label: string;
  } | null>(null);

  // Subtle periodic nudge popup (dismissible permanently with X)
  const [nudgeVisible, setNudgeVisible] = useState(false);
  const [nudgePermDismissed, setNudgePermDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(NUDGE_DISMISSED_KEY) === '1';
    } catch {
      return false;
    }
  });

  // Live Camera Modal
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraCategory, setCameraCategory] = useState('Aadhaar');
  const [capturedBlobUrl, setCapturedBlobUrl] = useState<string | null>(null);
  const [capturedFile, setCapturedFile] = useState<File | null>(null);
  const [cameraError, setCameraError] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const cameraResolverRef = useRef<((ok: boolean) => void) | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  // Sync default mic hint language with portalLang when idle
  useEffect(() => {
    setCopilotLang(state.portalLang);
  }, [state.portalLang]);

  // Open & run Live Screen Guide when triggered from TopHeader button
  useEffect(() => {
    if (screenGuideTrigger > 0) {
      setIsOpen(true);
      setNudgeVisible(false);
      void processCommand('See my screen, guide me on what to do next, and offer to fill on my behalf with approval');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screenGuideTrigger]);

  // Auto-scroll conversation
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [turns, fsmState, isOpen]);

  // Subtle Copilot availability popup nudge every ~75s if not permanently dismissed and drawer closed
  useEffect(() => {
    if (nudgePermDismissed || isOpen) {
      setNudgeVisible(false);
      return;
    }
    const firstTimer = window.setTimeout(() => {
      setNudgeVisible(true);
    }, 6500);
    const interval = window.setInterval(() => {
      setNudgeVisible((prev) => !prev);
    }, 75000);
    return () => {
      window.clearTimeout(firstTimer);
      window.clearInterval(interval);
    };
  }, [nudgePermDismissed, isOpen]);

  const dismissNudgePermanently = () => {
    setNudgePermDismissed(true);
    setNudgeVisible(false);
    try {
      localStorage.setItem(NUDGE_DISMISSED_KEY, '1');
    } catch {
      // ignore
    }
  };

  const speakCopilotText = (text: string, lang: LanguageCode, force = false) => {
    if (!force && !voiceReplyEnabled) return;
    if (!text.trim()) return;
    audioEngine.startPlayback(text, 'GrantDesk Copilot', lang);
  };

  const appendTurn = (sender: 'user' | 'copilot', text: string, lang: LanguageCode) => {
    setTurns((prev) => [
      ...prev.slice(-24),
      { id: `${sender}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, sender, text, lang },
    ]);
  };

  // Visual Grounding Highlight Helper
  const showVisualGrounding = (selector: string | undefined, label: string) => {
    if (!selector) {
      setHighlightRect(null);
      return;
    }
    const el = document.querySelector(selector) as HTMLElement | null;
    if (!el) {
      setHighlightRect(null);
      return;
    }
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setHighlightRect({
          top: Math.max(8, rect.top - 6),
          left: Math.max(8, rect.left - 6),
          width: rect.width + 12,
          height: rect.height + 12,
          label,
        });
      }
    }, 280);
  };

  const clearVisualGrounding = () => setHighlightRect(null);

  // Camera capture helpers
  const stopCameraStream = () => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((t) => t.stop());
      cameraStreamRef.current = null;
    }
  };

  const startCameraCapture = async (docCategory: string): Promise<boolean> => {
    setCameraCategory(docCategory || 'Aadhaar');
    setCapturedBlobUrl(null);
    setCapturedFile(null);
    setCameraError('');
    setCameraOpen(true);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      cameraStreamRef.current = stream;
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 80);
    } catch {
      setCameraError('Camera access blocked or unavailable. You can still upload a file directly in Documents.');
    }

    return new Promise<boolean>((resolve) => {
      cameraResolverRef.current = resolve;
    });
  };

  const handleSnapCameraPhoto = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const file = new File([blob], `KYC_${cameraCategory.replace(/\s+/g, '_')}_${Date.now()}.jpg`, {
          type: 'image/jpeg',
        });
        setCapturedBlobUrl(url);
        setCapturedFile(file);
      },
      'image/jpeg',
      0.9,
    );
  };

  const handleConfirmCameraPhoto = async () => {
    if (!capturedFile) return;
    stopCameraStream();
    setCameraOpen(false);
    await onUploadCapturedPhoto(capturedFile, cameraCategory);
    cameraResolverRef.current?.(true);
    cameraResolverRef.current = null;
  };

  const handleCancelCameraPhoto = () => {
    stopCameraStream();
    setCameraOpen(false);
    cameraResolverRef.current?.(false);
    cameraResolverRef.current = null;
  };

  // Current micro-step
  const currentStep = steps[stepIdx] || null;

  const beginStepPreApproval = (step: CopilotMicroStep, lang: LanguageCode) => {
    setFsmState('EXPLAINING_STEP');
    showVisualGrounding(step.targetSelector, step.explanation.slice(0, 64));
    const fullPrompt = `${step.explanation} ${step.preApprovalQuestion}`;
    appendTurn('copilot', fullPrompt, lang);
    speakCopilotText(fullPrompt, lang);
    setFsmState('AWAITING_PRE_APPROVAL');
  };

  const handleApprovePreStep = async () => {
    if (!currentStep) return;
    setActiveStepSnapshot(JSON.parse(JSON.stringify(state)) as AppState);
    setFsmState('EXECUTING_VISUAL_ACTION');
    showVisualGrounding(currentStep.targetSelector, `AI executing: ${currentStep.action.replace(/_/g, ' ')}`);

    await new Promise((r) => setTimeout(r, 380));

    if (currentStep.action === 'navigate_to_route' && currentStep.targetView) {
      onNavigate(currentStep.targetView);
    } else if (currentStep.action === 'highlight_and_focus_element') {
      showVisualGrounding(currentStep.targetSelector, currentStep.explanation);
    } else if (currentStep.action === 'fill_form_field' && currentStep.fieldKey && currentStep.fieldValue !== undefined) {
      onFillField(currentStep.fieldSection || 'profile', currentStep.fieldKey, currentStep.fieldValue);
    } else if (currentStep.action === 'click_portal_button' && currentStep.buttonActionId) {
      onTriggerPortalAction(currentStep.buttonActionId);
    } else if (currentStep.action === 'export_or_print_document') {
      const rawFmt = String(currentStep.exportFormat || 'pdf').toLowerCase();
      const fmt: 'pdf' | 'text' | 'print' =
        rawFmt.includes('print') ? 'print' : rawFmt.includes('txt') || rawFmt.includes('text') ? 'text' : 'pdf';
      onExportDocument(fmt);
    } else if (currentStep.action === 'capture_camera_photo') {
      const ok = await startCameraCapture(currentStep.cameraDocCategory || 'Aadhaar');
      if (!ok) {
        appendTurn('copilot', 'Camera capture cancelled.', copilotLang);
        setFsmState('IDLE');
        clearVisualGrounding();
        return;
      }
    }

    await new Promise((r) => setTimeout(r, 420));
    setFsmState('AWAITING_POST_APPROVAL');
    appendTurn('copilot', currentStep.postApprovalQuestion, copilotLang);
    speakCopilotText(currentStep.postApprovalQuestion, copilotLang);
  };

  const handleApprovePostStep = () => {
    clearVisualGrounding();
    if (stepIdx + 1 < steps.length) {
      const nextIndex = stepIdx + 1;
      setStepIdx(nextIndex);
      beginStepPreApproval(steps[nextIndex], copilotLang);
    } else {
      setSteps([]);
      setStepIdx(0);
      setPlanTitle('');
      setSessionStartSnapshot(null);
      setFsmState('IDLE');
      const doneMsg = 'All approved steps completed!';
      appendTurn('copilot', doneMsg, copilotLang);
      onShowToast('Copilot completed all approved actions.', 'success');
    }
  };

  const handleRejectOrRedoStep = () => {
    if (fsmState === 'AWAITING_POST_APPROVAL' && activeStepSnapshot) {
      onRollbackSnapshot(activeStepSnapshot);
    }
    clearVisualGrounding();
    setSteps([]);
    setStepIdx(0);
    setFsmState('IDLE');
    appendTurn('copilot', 'Okay, skipped/reverted this step. Tell me what you would like to change or do instead.', copilotLang);
  };

  // Override Controls: PAUSE / RESUME / STOP / TERMINATE
  const handlePause = () => {
    if (fsmState === 'PAUSED' || fsmState === 'IDLE') return;
    stopActiveSpeechRecognition();
    audioEngine.pause();
    setFsmBeforePause(fsmState);
    setFsmState('PAUSED');
    onShowToast('Copilot paused — all work safely held in place.', 'info');
  };

  const handleResume = () => {
    if (fsmState !== 'PAUSED') return;
    const target = fsmBeforePause === 'LISTENING' || fsmBeforePause === 'PROCESSING_INTENT' ? 'IDLE' : fsmBeforePause;
    setFsmState(target);
    if (currentStep && (target === 'AWAITING_PRE_APPROVAL' || target === 'AWAITING_POST_APPROVAL')) {
      showVisualGrounding(currentStep.targetSelector, currentStep.explanation);
    }
    onShowToast('Copilot resumed from exact step.', 'success');
  };

  const handleStopManualHandoff = () => {
    stopActiveSpeechRecognition();
    audioEngine.stop();
    clearVisualGrounding();
    setSteps([]);
    setStepIdx(0);
    setPlanTitle('');
    setSessionStartSnapshot(null);
    setFsmState('STOPPED_MANUAL_HANDOFF');
    appendTurn('copilot', 'Stopped AI control. All completed edits stay saved—you are now in full manual control.', copilotLang);
    onShowToast('Manual control handed back cleanly.', 'info');
  };

  const handleTerminateRollback = (force = false) => {
    if (!force && sessionStartSnapshot && !confirmTerminatePending) {
      setConfirmTerminatePending(true);
      const q = 'Are you sure you want to terminate and undo everything done during this Copilot session?';
      appendTurn('copilot', q, copilotLang);
      speakCopilotText(q, copilotLang);
      return;
    }
    setConfirmTerminatePending(false);
    stopActiveSpeechRecognition();
    audioEngine.stop();
    clearVisualGrounding();
    if (sessionStartSnapshot) {
      onRollbackSnapshot(sessionStartSnapshot);
    }
    setSteps([]);
    setStepIdx(0);
    setPlanTitle('');
    setSessionStartSnapshot(null);
    setFsmState('TERMINATED_ROLLED_BACK');
    appendTurn('copilot', 'Session terminated and all AI changes have been safely rolled back.', copilotLang);
    onShowToast('Copilot terminated & session changes rolled back.', 'warning');
  };

  // Process any voice/text command
  const processCommand = async (rawCommand: string) => {
    const clean = rawCommand.trim();
    if (!clean) return;

    // 1. Fast multilingual directive matching (Pause/Stop/Terminate/Approve/Reject/Resume)
    const directive = detectVoiceControlDirective(clean);
    if (directive === 'PAUSE') {
      appendTurn('user', clean, copilotLang);
      handlePause();
      return;
    }
    if (directive === 'RESUME' && fsmState === 'PAUSED') {
      appendTurn('user', clean, copilotLang);
      handleResume();
      return;
    }
    if (directive === 'STOP') {
      appendTurn('user', clean, copilotLang);
      handleStopManualHandoff();
      return;
    }
    if (directive === 'TERMINATE') {
      appendTurn('user', clean, copilotLang);
      handleTerminateRollback(confirmTerminatePending);
      return;
    }
    if (confirmTerminatePending && directive === 'APPROVE') {
      appendTurn('user', clean, copilotLang);
      handleTerminateRollback(true);
      return;
    }
    if (confirmTerminatePending && directive === 'REJECT') {
      appendTurn('user', clean, copilotLang);
      setConfirmTerminatePending(false);
      appendTurn('copilot', 'Terminate cancelled. Continuing safely.', copilotLang);
      return;
    }
    if (fsmState === 'AWAITING_PRE_APPROVAL' && directive === 'APPROVE') {
      appendTurn('user', clean, copilotLang);
      void handleApprovePreStep();
      return;
    }
    if (fsmState === 'AWAITING_POST_APPROVAL' && directive === 'APPROVE') {
      appendTurn('user', clean, copilotLang);
      handleApprovePostStep();
      return;
    }
    if ((fsmState === 'AWAITING_PRE_APPROVAL' || fsmState === 'AWAITING_POST_APPROVAL') && directive === 'REJECT') {
      appendTurn('user', clean, copilotLang);
      handleRejectOrRedoStep();
      return;
    }

    // 2. Capture live screen state & plan intent/tasks
    appendTurn('user', clean, copilotLang);
    setFsmState('PROCESSING_INTENT');
    if (!sessionStartSnapshot) {
      setSessionStartSnapshot(JSON.parse(JSON.stringify(state)) as AppState);
    }

    const screenSnapshot = captureLiveScreenSnapshot(state.activeView);

    try {
      const docsSummary = state.documents
        .map((d) => `${d.name} (${d.category}: ${d.status})`)
        .join(', ');

      // Fast deterministic local match for common instant tasks if API slows down or as smart pre-planner
      let plan = await sendCopilotCommandViaAi({
        command: clean,
        spokenHintLang: copilotLang,
        activeView: state.activeView,
        portalLang: state.portalLang,
        selectedScholarship,
        profile: state.profile,
        documentsSummary: docsSummary,
        screenContext: screenSnapshot,
        routeRegistry: COPILOT_ROUTE_REGISTRY,
        fieldRegistry: COPILOT_FIELD_REGISTRY,
        history: turns.slice(-6).map((t) => ({ sender: t.sender, text: t.text })),
      });

      const localOverride = buildLocalCopilotPlan({
        command: clean,
        lang: plan.detectedLang || copilotLang,
        activeView: state.activeView,
        profile: state.profile,
        scholarship: selectedScholarship,
        screen: screenSnapshot,
      });

      // Ensure export / fill / screen-guide intents always execute real steps even if LLM returned speak_explanation_only
      const llmActionable = (plan.steps || []).filter((s) => s.action !== 'speak_explanation_only');
      if (!llmActionable.length && localOverride) {
        plan = {
          ...plan,
          intentType: localOverride.intentType,
          planTitle: localOverride.planTitle,
          conversationalReply: plan.conversationalReply || localOverride.conversationalReply,
          steps: localOverride.steps,
        };
      }

      const replyLang = plan.detectedLang || copilotLang;
      setCopilotLang(replyLang);

      const actionableSteps = (plan.steps || []).filter(
        (s) => s.action !== 'speak_explanation_only',
      );

      if (!actionableSteps.length || plan.intentType === 'conversation' || plan.intentType === 'clarify') {
        appendTurn('copilot', plan.conversationalReply, replyLang);
        speakCopilotText(plan.conversationalReply, replyLang);
        setFsmState('IDLE');
        return;
      }

      setPlanTitle(plan.planTitle || 'Guided Action Plan');
      setSteps(actionableSteps);
      setStepIdx(0);
      appendTurn('copilot', plan.conversationalReply, replyLang);
      beginStepPreApproval(actionableSteps[0], replyLang);
    } catch {
      // Never show raw high-demand errors — fall back seamlessly to local deterministic planner!
      const fallback = buildLocalCopilotPlan({
        command: clean,
        lang: copilotLang,
        activeView: state.activeView,
        profile: state.profile,
        scholarship: selectedScholarship,
        screen: screenSnapshot,
      });
      if (fallback && fallback.steps.length) {
        setPlanTitle(fallback.planTitle);
        setSteps(fallback.steps);
        setStepIdx(0);
        appendTurn('copilot', fallback.conversationalReply, copilotLang);
        beginStepPreApproval(fallback.steps[0], copilotLang);
      } else {
        const friendly = `I'm ready to assist you on ${state.activeView}! Try asking me to "See my screen & guide me", "Fill on my behalf", "Download draft", "Make PDF", or "Open Documents".`;
        appendTurn('copilot', friendly, copilotLang);
        speakCopilotText(friendly, copilotLang);
        setFsmState('IDLE');
      }
    }
  };

  const toggleVoiceListening = () => {
    if (fsmState === 'LISTENING') {
      stopActiveSpeechRecognition();
      setFsmState('IDLE');
      return;
    }
    setIsOpen(true);
    setFsmState('LISTENING');
    audioEngine.stop();
    startSpeechDictation(copilotLang, {
      onResult: (transcript, isFinal) => {
        setTextInput(transcript);
        if (isFinal && transcript.trim()) {
          setTextInput('');
          void processCommand(transcript.trim());
        }
      },
      onEnd: () => {
        setFsmState((curr) => (curr === 'LISTENING' ? 'IDLE' : curr));
      },
      onError: (msg) => {
        onShowToast(msg, 'warning');
        setFsmState('IDLE');
      },
    });
  };

  const handleOpenFab = () => {
    setIsOpen(true);
    setNudgeVisible(false);
    // Activate voice listening immediately on tap if idle
    if (fsmState === 'IDLE') {
      toggleVoiceListening();
    }
  };

  const handleSendText = (e: React.FormEvent) => {
    e.preventDefault();
    const val = textInput.trim();
    if (!val) return;
    setTextInput('');
    void processCommand(val);
  };

  return (
    <>
      {/* Live Visual Grounding Spotlight Overlay (Stage 2) */}
      {highlightRect && (
        <div
          className="fixed z-40 pointer-events-none rounded-xl border-3 border-gold shadow-[0_0_0_9999px_rgba(16,26,51,0.18)] transition-all duration-300"
          style={{
            top: highlightRect.top,
            left: highlightRect.left,
            width: highlightRect.width,
            height: highlightRect.height,
          }}
        >
          <div className="absolute -top-7 left-0 px-2.5 py-0.5 rounded-full bg-gold text-ink text-[11px] font-extrabold shadow-md whitespace-nowrap flex items-center gap-1">
            <Sparkles className="w-3 h-3" />
            <span>{highlightRect.label}</span>
          </div>
        </div>
      )}

      {/* Live Camera KYC Capture Modal */}
      {cameraOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/80 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-cream-3 max-w-lg w-full overflow-hidden shadow-2xl space-y-4 p-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Camera className="w-5 h-5 text-indigo-600" />
                <h3 className="font-bold text-sm text-slate-900">
                  Live KYC Camera Capture — {cameraCategory}
                </h3>
              </div>
              <button
                type="button"
                onClick={handleCancelCameraPhoto}
                className="p-1 text-slate-400 hover:text-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {cameraError ? (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                {cameraError}
              </div>
            ) : capturedBlobUrl ? (
              <img
                src={capturedBlobUrl}
                alt="Captured verification photo"
                className="w-full rounded-xl border border-slate-200 max-h-72 object-contain bg-slate-900"
              />
            ) : (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full rounded-xl bg-slate-950 max-h-72 object-cover"
              />
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={handleCancelCameraPhoto}
                className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              {!capturedBlobUrl && !cameraError && (
                <button
                  type="button"
                  onClick={handleSnapCameraPhoto}
                  className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Camera className="w-4 h-4" />
                  <span>Capture Photo</span>
                </button>
              )}
              {capturedBlobUrl && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setCapturedBlobUrl(null);
                      setCapturedFile(null);
                    }}
                    className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700"
                  >
                    Retake
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleConfirmCameraPhoto()}
                    className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Check className="w-4 h-4" />
                    <span>Approve &amp; Upload to OCR</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Subtle Non-Annoying Copilot Availability Nudge */}
      {nudgeVisible && !isOpen && !nudgePermDismissed && (
        <div className="fixed bottom-40 right-5 z-40 max-w-[270px] bg-ink text-cream rounded-2xl border border-gold/40 shadow-2xl p-3.5 text-xs fade-up">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1">
              <div className="font-bold text-gold flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Multilingual AI Copilot</span>
              </div>
              <p className="text-cream/85 leading-relaxed">
                Speak or type in any Indian language to navigate, fill forms, or capture docs hands-free.
              </p>
              <button
                type="button"
                onClick={handleOpenFab}
                className="mt-1 px-2.5 py-1 rounded-lg bg-gold text-ink font-bold text-[11px]"
              >
                Try Voice Copilot
              </button>
            </div>
            <button
              type="button"
              onClick={dismissNudgePermanently}
              aria-label="Do not show copilot tip again"
              className="text-cream/60 hover:text-white p-0.5 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Persistent Bottom-Right Floating Action Button (FAB) */}
      {!isOpen && (
        <button
          type="button"
          onClick={handleOpenFab}
          aria-label="Open Multilingual Voice Copilot"
          className="fixed bottom-24 right-5 z-40 w-14 h-14 rounded-full bg-ink text-gold border-2 border-gold shadow-2xl hover:scale-105 transition flex items-center justify-center group"
        >
          <span className="absolute inset-0 rounded-full bg-gold/20 voice-pulse pointer-events-none" />
          <Bot className="w-6 h-6 relative z-10" />
        </button>
      )}

      {/* Copilot Overlay Drawer */}
      {isOpen && (
        <div className="fixed bottom-22 right-4 sm:right-5 z-40 w-[calc(100vw-2rem)] sm:w-[410px] max-h-[78vh] bg-white rounded-2xl border border-ink/20 shadow-2xl flex flex-col overflow-hidden fade-up">
          {/* Header */}
          <div className="px-4 py-3 bg-ink text-cream flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-gold text-ink flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-white truncate">
                  GrantDesk Universal Copilot
                </div>
                <div className="text-[10px] text-gold font-semibold flex items-center gap-1.5">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      fsmState === 'PAUSED'
                        ? 'bg-amber-400'
                        : fsmState === 'LISTENING'
                        ? 'bg-rose-400 animate-pulse'
                        : 'bg-emerald-400'
                    }`}
                  />
                  <span>{fsmState}</span>
                  <span>•</span>
                  <span>{getCopilotLangLabel(copilotLang)}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setVoiceReplyEnabled((v) => !v)}
                title={voiceReplyEnabled ? 'Voice replies ON (click to mute)' : 'Voice replies OFF'}
                className="p-1.5 rounded-lg bg-ink-2 hover:bg-ink-3 text-gold"
              >
                {voiceReplyEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Minimize Copilot"
                className="p-1.5 rounded-lg hover:bg-ink-2 text-cream/80 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Quick Guided Action Strip: See My Screen, Fill on Behalf, Download Draft, Make PDF */}
          <div
            data-no-translate="true"
            className="px-3 py-2 bg-white border-b border-cream-3 flex flex-wrap items-center gap-1.5"
          >
            <button
              type="button"
              onClick={() => void processCommand('See my screen and guide me')}
              className="px-2 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 text-[10px] font-bold inline-flex items-center gap-1"
            >
              <Eye className="w-3 h-3" />
              <span>See My Screen &amp; Guide</span>
            </button>
            <button
              type="button"
              onClick={() => void processCommand('Fill my application on my behalf with my approval')}
              className="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-[10px] font-bold inline-flex items-center gap-1"
            >
              <PenTool className="w-3 h-3" />
              <span>Fill on Behalf</span>
            </button>
            <button
              type="button"
              onClick={() => void processCommand('Download this draft')}
              className="px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-[10px] font-bold inline-flex items-center gap-1"
            >
              <FileText className="w-3 h-3" />
              <span>Download Draft</span>
            </button>
            <button
              type="button"
              onClick={() => void processCommand('Make a PDF')}
              className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 text-[10px] font-bold inline-flex items-center gap-1"
            >
              <Download className="w-3 h-3" />
              <span>Make PDF</span>
            </button>
          </div>

          {/* Language Selector & Real-Time Override Control Bar (Pause / Stop / Terminate) */}
          <div data-no-translate="true" className="px-3.5 py-2 bg-cream border-b border-cream-3 flex flex-wrap items-center justify-between gap-2">
            <select
              value={copilotLang}
              onChange={(e) => setCopilotLang(e.target.value as LanguageCode)}
              aria-label="Copilot voice language"
              className="max-w-[165px] px-2 py-1 rounded-lg border border-cream-3 bg-white text-[11px] font-semibold text-ink"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.native}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1">
              {fsmState === 'PAUSED' ? (
                <button
                  type="button"
                  onClick={handleResume}
                  className="px-2 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-bold inline-flex items-center gap-1"
                >
                  <Play className="w-3 h-3" />
                  <span>Resume</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handlePause}
                  className="px-2 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-[10px] font-bold inline-flex items-center gap-1"
                >
                  <Pause className="w-3 h-3" />
                  <span>Pause</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleStopManualHandoff}
                className="px-2 py-1 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-900 text-[10px] font-bold inline-flex items-center gap-1"
              >
                <Square className="w-3 h-3" />
                <span>Stop</span>
              </button>

              <button
                type="button"
                onClick={() => handleTerminateRollback(false)}
                className="px-2 py-1 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-800 text-[10px] font-bold inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Terminate</span>
              </button>
            </div>
          </div>

          {/* Conversation & Active Micro-Step Feed */}
          <div ref={chatScrollRef} className="flex-1 overflow-y-auto p-3.5 space-y-2.5 bg-slate-50/70 min-h-[210px] max-h-[300px]">
            {turns.map((t) => (
              <div
                key={t.id}
                className={`flex ${t.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                    t.sender === 'user'
                      ? 'bg-ink text-cream'
                      : 'bg-white border border-slate-200 text-slate-800 shadow-2xs'
                  }`}
                >
                  <p>{t.text}</p>
                  {t.sender === 'copilot' && (
                    <button
                      type="button"
                      onClick={() => speakCopilotText(t.text, t.lang, true)}
                      className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-600 hover:underline"
                    >
                      <Volume2 className="w-3 h-3" />
                      <span>Speak</span>
                    </button>
                  )}
                </div>
              </div>
            ))}

            {fsmState === 'LISTENING' && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between gap-2 text-xs text-rose-900">
                <div className="flex items-center gap-2 font-semibold">
                  <span className="flex items-end gap-0.5 h-5">
                    <span className="w-1 bg-rose-500 rounded-full wave-bar" />
                    <span className="w-1 bg-rose-500 rounded-full wave-bar" style={{ animationDelay: '0.15s' }} />
                    <span className="w-1 bg-rose-500 rounded-full wave-bar" style={{ animationDelay: '0.3s' }} />
                  </span>
                  <span>Listening in {getCopilotLangLabel(copilotLang)}... Tap Mic to finish</span>
                </div>
                <button
                  type="button"
                  onClick={toggleVoiceListening}
                  className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold"
                >
                  Done
                </button>
              </div>
            )}

            {fsmState === 'PROCESSING_INTENT' && (
              <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center gap-2 text-xs text-indigo-900 font-medium">
                <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                <span>Understanding multilingual intent &amp; building safe step plan...</span>
              </div>
            )}
          </div>

          {/* HITL 3-Stage Pre / Post Approval Action Card */}
          {(fsmState === 'AWAITING_PRE_APPROVAL' ||
            fsmState === 'AWAITING_POST_APPROVAL' ||
            confirmTerminatePending) && (
            <div className="px-3.5 py-2.5 bg-gold-soft border-t border-gold/40 space-y-2">
              {confirmTerminatePending ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-rose-900 flex items-center gap-1">
                    <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>Confirm Terminate &amp; Undo All?</span>
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleTerminateRollback(true)}
                      className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold"
                    >
                      Yes, Rollback
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmTerminatePending(false)}
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-slate-700 text-[11px] font-semibold"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between text-[10px] font-bold text-ink uppercase tracking-wider">
                    <span>
                      {planTitle} • Step {stepIdx + 1}/{steps.length}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-ink text-gold">
                      {fsmState === 'AWAITING_PRE_APPROVAL' ? 'Stage 1: Pre-Approval' : 'Stage 3: Post-Approval'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {fsmState === 'AWAITING_PRE_APPROVAL' ? (
                      <button
                        type="button"
                        onClick={() => void handleApprovePreStep()}
                        className="flex-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Yes, Execute Step</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleApprovePostStep}
                        className="flex-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Approve &amp; Next</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleRejectOrRedoStep}
                      className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold"
                    >
                      {fsmState === 'AWAITING_POST_APPROVAL' ? 'Undo Step' : 'Skip / Change'}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Bottom Multimodal Input Bar (Voice Mic + Text) */}
          <form onSubmit={handleSendText} className="p-3 bg-white border-t border-slate-200 flex items-center gap-2">
            <button
              type="button"
              onClick={toggleVoiceListening}
              aria-label="Toggle Copilot Voice Mic"
              className={`p-2.5 rounded-xl shrink-0 transition ${
                fsmState === 'LISTENING'
                  ? 'bg-rose-600 text-white mic-recording'
                  : 'bg-gold text-ink hover:bg-gold-2'
              }`}
            >
              {fsmState === 'LISTENING' ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            <input
              type="text"
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder="Speak or type command in any language..."
              className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-indigo-500"
            />

            <button
              type="submit"
              disabled={!textInput.trim() || fsmState === 'PROCESSING_INTENT'}
              aria-label="Send command"
              className="p-2.5 rounded-xl bg-ink hover:bg-ink-2 disabled:opacity-50 text-cream shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
