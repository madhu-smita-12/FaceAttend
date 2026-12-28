import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Camera,
  CheckCircle2,
  Loader2,
  Play,
  ScanFace,
  Square,
  Upload,
  UserCheck,
  VideoOff,
  AlertTriangle,
} from 'lucide-react'
import AlertBanner from '../components/common/AlertBanner'
import StatusBadge from '../components/common/StatusBadge'
import {
  getCourses,
  getStudents,
  getVisionStatus,
  markAttendance,
  recognizeFrame,
} from '../services/api'

export default function LiveSessionPage({ onAttendanceChanged }) {
  const videoRef = useRef(null)
  const overlayRef = useRef(null)
  const streamRef = useRef(null)
  const scanTimerRef = useRef(null)
  const fileInputRef = useRef(null)
  const scanningRef = useRef(false)

  const [sessions, setSessions] = useState([])
  const [selectedSessionId, setSelectedSessionId] = useState('')
  const [markStatus, setMarkStatus] = useState('present')
  const [autoMark, setAutoMark] = useState(true)
  const [visionStatus, setVisionStatus] = useState(null)

  const [cameraActive, setCameraActive] = useState(false)
  const [autoScanning, setAutoScanning] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [uploadedPreview, setUploadedPreview] = useState('')

  const [feedback, setFeedback] = useState(null)
  const [events, setEvents] = useState([])
  const [lastResults, setLastResults] = useState([])

  // Manual fallback marking
  const [students, setStudents] = useState([])
  const [manualStudentId, setManualStudentId] = useState('')
  const [manualBusy, setManualBusy] = useState(false)

  const loadMeta = useCallback(async () => {
    try {
      const [courseRes, visRes, stuRes] = await Promise.all([
        getCourses(),
        getVisionStatus(),
        getStudents(),
      ])
      const todaySessions = courseRes.today_sessions || []
      setSessions(todaySessions)
      setSelectedSessionId((prev) => {
        if (prev) return prev
        const active = todaySessions.find((s) => s.status === 'active')
        return active ? String(active.id) : todaySessions[0] ? String(todaySessions[0].id) : ''
      })
      setVisionStatus(visRes)
      setStudents(stuRes.students || [])
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to load live session metadata.' })
    }
  }, [])

  useEffect(() => {
    loadMeta()
    return () => {
      if (scanTimerRef.current) clearInterval(scanTimerRef.current)
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop())
    }
  }, [loadMeta])

  const drawBoxes = useCallback((results, frameSize) => {
    const canvas = overlayRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    const displayW = canvas.clientWidth || 640
    const displayH = canvas.clientHeight || 480
    canvas.width = displayW
    canvas.height = displayH
    ctx.clearRect(0, 0, displayW, displayH)

    if (!results?.length || !frameSize?.width || !frameSize?.height) return

    const scaleX = displayW / frameSize.width
    const scaleY = displayH / frameSize.height

    results.forEach((item) => {
      const { x, y, w, h } = item.bbox
      const rx = x * scaleX
      const ry = y * scaleY
      const rw = w * scaleX
      const rh = h * scaleY

      const isDup = item.attendance?.duplicate
      const isMarked = item.attendance?.marked
      const color = isMarked
        ? '#10b981'
        : isDup
          ? '#f59e0b'
          : item.matched
            ? '#3b82f6'
            : '#f43f5e'

      ctx.strokeStyle = color
      ctx.lineWidth = 3
      ctx.strokeRect(rx, ry, rw, rh)

      const label = item.matched && item.student
        ? `${item.student.full_name} (${item.confidence}%)`
        : 'Unknown Face'
      ctx.font = '600 13px Inter, sans-serif'
      const textWidth = ctx.measureText(label).width
      ctx.fillStyle = color
      ctx.fillRect(rx, Math.max(0, ry - 24), textWidth + 14, 24)
      ctx.fillStyle = '#ffffff'
      ctx.fillText(label, rx + 7, Math.max(16, ry - 7))
    })
  }, [])

  const pushEventsFromResults = useCallback((res) => {
    const nowTime = new Date().toLocaleTimeString()
    const newEntries = (res.results || []).map((item, idx) => ({
      id: `${Date.now()}-${idx}-${Math.random()}`,
      time: nowTime,
      matched: item.matched,
      student: item.student,
      confidence: item.confidence,
      attendance: item.attendance,
    }))
    if (newEntries.length > 0) {
      setEvents((prev) => [...newEntries, ...prev].slice(0, 25))
    }
  }, [])

  const runRecognition = useCallback(
    async (dataUrl) => {
      if (scanningRef.current) return
      scanningRef.current = true
      setProcessing(true)
      try {
        const res = await recognizeFrame({
          image: dataUrl,
          sessionId: selectedSessionId ? Number(selectedSessionId) : null,
          autoMark,
          status: markStatus,
        })
        setLastResults(res.results || [])
        drawBoxes(res.results || [], res.frame_size)
        pushEventsFromResults(res)
        if ((res.results || []).some((r) => r.attendance?.marked)) {
          onAttendanceChanged?.()
        }
        return res
      } catch (err) {
        setFeedback({ type: 'error', message: err.message || 'Recognition request failed.' })
        return null
      } finally {
        scanningRef.current = false
        setProcessing(false)
      }
    },
    [selectedSessionId, autoMark, markStatus, drawBoxes, pushEventsFromResults, onAttendanceChanged]
  )

  const captureCurrentVideoFrame = useCallback(() => {
    const video = videoRef.current
    if (!video || video.readyState < 2) return null
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth || 640
    canvas.height = video.videoHeight || 480
    const ctx = canvas.getContext('2d')
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.85)
  }, [])

  const stopCamera = useCallback(() => {
    if (scanTimerRef.current) {
      clearInterval(scanTimerRef.current)
      scanTimerRef.current = null
    }
    setAutoScanning(false)
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setCameraActive(false)
    const canvas = overlayRef.current
    if (canvas) canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height)
  }, [])

  const startCamera = async () => {
    setFeedback(null)
    setUploadedPreview('')
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(
          'Webcam API is unavailable in this browser. You can use the "Upload Photo to Scan" button instead.'
        )
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: false,
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }
      setCameraActive(true)
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err.message || 'Could not access webcam. Allow camera permissions or upload a photo.',
      })
    }
  }

  const toggleAutoScan = () => {
    if (autoScanning) {
      clearInterval(scanTimerRef.current)
      scanTimerRef.current = null
      setAutoScanning(false)
      return
    }
    if (!cameraActive) {
      setFeedback({ type: 'error', message: 'Start the webcam first before enabling live scan.' })
      return
    }
    setAutoScanning(true)
    const tick = () => {
      const frame = captureCurrentVideoFrame()
      if (frame) runRecognition(frame)
    }
    tick()
    scanTimerRef.current = setInterval(tick, 1800)
  }

  const handleScanNow = async () => {
    const frame = captureCurrentVideoFrame()
    if (!frame) {
      setFeedback({ type: 'error', message: 'Start the webcam or upload a photo first.' })
      return
    }
    const res = await runRecognition(frame)
    if (res && res.faces_detected === 0) {
      setFeedback({ type: 'error', message: 'No face detected in the frame. Look directly at the camera.' })
    }
  }

  const handleUploadScan = (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    stopCamera()
    const reader = new FileReader()
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return
      setUploadedPreview(reader.result)
      const res = await runRecognition(reader.result)
      if (res) {
        if (res.faces_detected === 0) {
          setFeedback({ type: 'error', message: 'No face detected in the uploaded image.' })
        } else {
          setFeedback({
            type: 'success',
            message: `Processed image: detected ${res.faces_detected} face(s).`,
          })
        }
      }
    }
    reader.readAsDataURL(file)
    event.target.value = ''
  }

  const handleManualMark = async (e) => {
    e.preventDefault()
    if (!manualStudentId) return
    setManualBusy(true)
    setFeedback(null)
    try {
      const res = await markAttendance({
        student_id: Number(manualStudentId),
        session_id: selectedSessionId ? Number(selectedSessionId) : null,
        status: markStatus,
        method: 'Manual Override',
      })
      setFeedback({ type: 'success', message: res.message })
      setEvents((prev) => [
        {
          id: `${Date.now()}-manual`,
          time: new Date().toLocaleTimeString(),
          matched: true,
          student: {
            full_name: res.record.student_name,
            roll_number: res.record.roll_number,
          },
          confidence: null,
          attendance: { marked: true, duplicate: false, message: res.message },
        },
        ...prev,
      ])
      onAttendanceChanged?.()
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Could not mark attendance.',
      })
    } finally {
      setManualBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      {feedback && (
        <AlertBanner
          type={feedback.type}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {/* Top Vision Readiness Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/85 bg-white px-5 py-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
            <ScanFace className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">
              OpenCV Haar Cascade + LBPH Recognition Engine
            </p>
            <p className="text-xs text-slate-500">
              {visionStatus
                ? `${visionStatus.message} (OpenCV ${visionStatus.opencv_version})`
                : 'Loading vision module diagnostics…'}
            </p>
          </div>
        </div>
        <StatusBadge
          variant={visionStatus?.model_trained ? 'online' : 'pending'}
          label={visionStatus?.model_trained ? 'Model Ready' : 'Awaiting Face Samples'}
          showDot
        />
      </div>

      {visionStatus && !visionStatus.model_trained && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <p>
            No student face samples are registered yet. Go to <strong>Students</strong> and click the{' '}
            <strong>Face Capture</strong> button on any student to enroll photos and train the
            model before running live recognition.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Webcam Scanner */}
        <section className="overflow-hidden rounded-xl border border-slate-200/85 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] xl:col-span-8">
          {/* Controls Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                id="live-session-select"
                value={selectedSessionId}
                onChange={(e) => setSelectedSessionId(e.target.value)}
                aria-label="Select class session"
                className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 focus:border-blue-500 focus:outline-none"
              >
                {sessions.length === 0 ? (
                  <option value="">No sessions today</option>
                ) : (
                  sessions.map((s) => (
                    <option key={s.id} value={String(s.id)}>
                      {s.course_code} — {s.course_name} ({s.start_time})
                    </option>
                  ))
                )}
              </select>

              <select
                id="live-mark-status-select"
                value={markStatus}
                onChange={(e) => setMarkStatus(e.target.value)}
                aria-label="Attendance status to mark"
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700"
              >
                <option value="present">Mark as Present</option>
                <option value="late">Mark as Late</option>
              </select>

              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={autoMark}
                  onChange={(e) => setAutoMark(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                Auto-mark
              </label>
            </div>

            {processing && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Scanning…
              </span>
            )}
          </div>

          {/* Video + Bounding Box Canvas */}
          <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-950">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`h-full w-full object-contain ${cameraActive ? 'block' : 'hidden'}`}
            />
            {uploadedPreview && !cameraActive && (
              <img
                src={uploadedPreview}
                alt="Uploaded frame for face recognition"
                className="h-full w-full object-contain"
              />
            )}
            <canvas
              ref={overlayRef}
              className="pointer-events-none absolute inset-0 h-full w-full"
            />
            {!cameraActive && !uploadedPreview && (
              <div className="flex h-full flex-col items-center justify-center p-6 text-center text-slate-300">
                <VideoOff className="h-12 w-12 text-slate-600" />
                <p className="mt-3 text-base font-semibold text-white">Webcam Feed Inactive</p>
                <p className="mt-1 max-w-sm text-xs text-slate-400">
                  Click &ldquo;Start Webcam&rdquo; to detect and recognize students automatically, or
                  upload a photo to test recognition without a camera.
                </p>
              </div>
            )}
            {autoScanning && (
              <div className="absolute top-3 left-3 inline-flex items-center gap-2 rounded-full bg-rose-600/90 px-3 py-1 text-[11px] font-semibold text-white shadow-sm">
                <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
                LIVE RECOGNITION
              </div>
            )}
          </div>

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-5 py-3.5">
            <div className="flex flex-wrap items-center gap-2">
              {!cameraActive ? (
                <button
                  id="start-live-camera-btn"
                  type="button"
                  onClick={startCamera}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Camera className="h-4 w-4" />
                  Start Webcam
                </button>
              ) : (
                <>
                  <button
                    id="toggle-auto-scan-btn"
                    type="button"
                    onClick={toggleAutoScan}
                    className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold text-white ${
                      autoScanning
                        ? 'bg-rose-600 hover:bg-rose-700'
                        : 'bg-blue-600 hover:bg-blue-700'
                    }`}
                  >
                    {autoScanning ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    {autoScanning ? 'Stop Auto-Scan' : 'Start Auto-Scan'}
                  </button>
                  <button
                    id="scan-now-btn"
                    type="button"
                    onClick={handleScanNow}
                    disabled={processing}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    <ScanFace className="h-4 w-4" />
                    Scan Frame
                  </button>
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Stop Camera
                  </button>
                </>
              )}
            </div>

            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleUploadScan}
                className="hidden"
              />
              <button
                id="upload-scan-btn"
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={processing}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" />
                Upload Photo to Scan
              </button>
            </div>
          </div>
        </section>

        {/* Right: Recognition Log + Manual Mark Fallback */}
        <div className="space-y-6 xl:col-span-4">
          {/* Quick Manual Attendance */}
          <section className="rounded-xl border border-slate-200/85 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-slate-600" />
              <h2 className="font-display text-sm font-bold text-slate-900">Quick Manual Mark</h2>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Mark a student manually if camera hardware is unavailable. Duplicate same-day checks
              still apply.
            </p>
            <form onSubmit={handleManualMark} className="mt-3 flex gap-2">
              <select
                id="manual-mark-student-select"
                value={manualStudentId}
                onChange={(e) => setManualStudentId(e.target.value)}
                className="h-9 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800"
              >
                <option value="">Select student…</option>
                {students.map((stu) => (
                  <option key={stu.id} value={String(stu.id)}>
                    {stu.roll_number} — {stu.full_name}
                  </option>
                ))}
              </select>
              <button
                id="manual-mark-submit-btn"
                type="submit"
                disabled={!manualStudentId || manualBusy}
                className="h-9 shrink-0 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {manualBusy ? 'Saving…' : 'Mark'}
              </button>
            </form>
          </section>

          {/* Live Recognition Events */}
          <section className="flex flex-col rounded-xl border border-slate-200/85 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <h2 className="font-display text-sm font-bold text-slate-900">
                Recognition Log ({events.length})
              </h2>
              {events.length > 0 && (
                <button
                  type="button"
                  onClick={() => setEvents([])}
                  className="text-[11px] font-semibold text-slate-500 hover:text-slate-800"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="max-h-[380px] divide-y divide-slate-100 overflow-y-auto">
              {events.length === 0 ? (
                <div className="px-5 py-10 text-center text-xs text-slate-500">
                  <CheckCircle2 className="mx-auto mb-2 h-6 w-6 text-slate-300" />
                  Recognition events and attendance confirmations will appear here in real time.
                </div>
              ) : (
                events.map((ev) => (
                  <div key={ev.id} className="px-5 py-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-slate-900">
                        {ev.matched && ev.student ? ev.student.full_name : 'Unknown Face'}
                      </p>
                      <span className="font-mono text-[10px] text-slate-400">{ev.time}</span>
                    </div>
                    {ev.student && (
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {ev.student.roll_number}
                        {ev.confidence != null ? ` · Confidence ${ev.confidence}%` : ''}
                      </p>
                    )}
                    {ev.attendance && (
                      <p
                        className={`mt-1.5 rounded-md px-2 py-1 text-[11px] font-medium ${
                          ev.attendance.marked
                            ? 'bg-emerald-50 text-emerald-700'
                            : ev.attendance.duplicate
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {ev.attendance.message}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>

          {lastResults.length > 0 && (
            <div className="rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-600">
              Last scan detected <strong>{lastResults.length}</strong> face(s).
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
