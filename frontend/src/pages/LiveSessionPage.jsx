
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
} from 'lucide-react'
import AlertBanner from '../components/common/AlertBanner'
import {
  getCourses,
  getStudents,
  getVisionStatus,
  markAttendance,
  recognizeFrame,
} from '../services/api'

export default function LiveSessionPage({ onAttendanceChanged }) {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const streamRef = useRef(null)
  const timerRef = useRef(null)
  const fileInputRef = useRef(null)
  const scanningRef = useRef(false)

  const [sessions, setSessions] = useState([])
  const [selectedSessionId, setSelectedSessionId] = useState('')
  const [students, setStudents] = useState([])
  const [visionStatus, setVisionStatus] = useState(null)

  const [markStatus, setMarkStatus] = useState('present')
  const [autoMark, setAutoMark] = useState(true)
  const [cameraActive, setCameraActive] = useState(false)
  const [autoScanning, setAutoScanning] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [uploadedPreview, setUploadedPreview] = useState('')

  const [manualStudentId, setManualStudentId] = useState('')
  const [manualBusy, setManualBusy] = useState(false)

  const [feedback, setFeedback] = useState(null)
  const [events, setEvents] = useState([])
  const [lastResults, setLastResults] = useState([])

  const loadData = useCallback(async () => {
    try {
      const [courseRes, visionRes, studentRes] = await Promise.all([
        getCourses(),
        getVisionStatus(),
        getStudents(),
      ])

      const todaySessions = courseRes.today_sessions || []

      setSessions(todaySessions)
      setStudents(studentRes.students || [])
      setVisionStatus(visionRes)

      setSelectedSessionId((previous) => {
        if (previous) return previous

        const activeSession = todaySessions.find(
          (session) => session.status === 'active'
        )

        return activeSession
          ? String(activeSession.id)
          : todaySessions[0]
            ? String(todaySessions[0].id)
            : ''
      })
    } catch (error) {
      setFeedback({
        type: 'error',
        message: error.message || 'Unable to load classroom information.',
      })
    }
  }, [])

  useEffect(() => {
    loadData()

    return () => {
      if (timerRef.current) clearInterval(timerRef.current)

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop())
      }
    }
  }, [loadData])

  const drawBoxes = useCallback((results, frameSize) => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    const width = canvas.clientWidth || 640
    const height = canvas.clientHeight || 480

    canvas.width = width
    canvas.height = height
    ctx.clearRect(0, 0, width, height)

    if (!results?.length || !frameSize?.width || !frameSize?.height) {
      return
    }

    const scaleX = width / frameSize.width
    const scaleY = height / frameSize.height

    results.forEach((item) => {
      if (!item.bbox) return

      const { x, y, w, h } = item.bbox
      const rx = x * scaleX
      const ry = y * scaleY
      const rw = w * scaleX
      const rh = h * scaleY

      const marked = item.attendance?.marked
      const duplicate = item.attendance?.duplicate

      const color = marked
        ? '#10b981'
        : duplicate
          ? '#f59e0b'
          : item.matched
            ? '#3b82f6'
            : '#f43f5e'

      ctx.strokeStyle = color
      ctx.lineWidth = 3
      ctx.strokeRect(rx, ry, rw, rh)

      const label =
        item.matched && item.student
          ? `${item.student.full_name} (${item.confidence}%)`
          : 'Unknown Face'

      ctx.font = '600 13px Arial'
      const textWidth = ctx.measureText(label).width

      ctx.fillStyle = color
      ctx.fillRect(rx, Math.max(0, ry - 24), textWidth + 14, 24)

      ctx.fillStyle = '#ffffff'
      ctx.fillText(label, rx + 7, Math.max(16, ry - 7))
    })
  }, [])

  const addRecognitionEvents = useCallback((response) => {
    const currentTime = new Date().toLocaleTimeString()

    const newEvents = (response.results || []).map((item, index) => ({
      id: `${Date.now()}-${index}`,
      time: currentTime,
      matched: item.matched,
      student: item.student,
      confidence: item.confidence,
      attendance: item.attendance,
    }))

    if (newEvents.length > 0) {
      setEvents((previous) => [...newEvents, ...previous].slice(0, 25))
    }
  }, [])

  const runRecognition = useCallback(
    async (image) => {
      if (scanningRef.current) return null

      scanningRef.current = true
      setProcessing(true)

      try {
        const response = await recognizeFrame({
          image,
          sessionId: selectedSessionId
            ? Number(selectedSessionId)
            : null,
          autoMark,
          status: markStatus,
        })

        setLastResults(response.results || [])
        drawBoxes(response.results || [], response.frame_size)
        addRecognitionEvents(response)

        if ((response.results || []).some(
          (item) => item.attendance?.marked
        )) {
          onAttendanceChanged?.()
        }

        return response
      } catch (error) {
        setFeedback({
          type: 'error',
          message: error.message || 'Face recognition failed.',
        })

        return null
      } finally {
        scanningRef.current = false
        setProcessing(false)
      }
    },
    [
      selectedSessionId,
      autoMark,
      markStatus,
      drawBoxes,
      addRecognitionEvents,
      onAttendanceChanged,
    ]
  )

  const captureFrame = useCallback(() => {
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
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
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

    const canvas = canvasRef.current
    if (canvas) {
      const ctx = canvas.getContext('2d')
      ctx.clearRect(0, 0, canvas.width, canvas.height)
    }
  }, [])

  const startCamera = async () => {
    setFeedback(null)
    setUploadedPreview('')

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Webcam is not supported by this browser.')
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user',
        },
        audio: false,
      })

      streamRef.current = stream

      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }

      setCameraActive(true)
    } catch (error) {
      setFeedback({
        type: 'error',
        message: error.message || 'Unable to access the webcam.',
      })
    }
  }

  const toggleAutoScan = () => {
    if (autoScanning) {
      if (timerRef.current) clearInterval(timerRef.current)
      timerRef.current = null
      setAutoScanning(false)
      return
    }

    if (!cameraActive) {
      setFeedback({
        type: 'error',
        message: 'Please start the webcam first.',
      })
      return
    }

    setAutoScanning(true)

    const scan = () => {
      const frame = captureFrame()
      if (frame) runRecognition(frame)
    }

    scan()
    timerRef.current = setInterval(scan, 1800)
  }

  const handleScanNow = async () => {
    const frame = captureFrame()

    if (!frame) {
      setFeedback({
        type: 'error',
        message: 'Start the webcam before scanning.',
      })
      return
    }

    const response = await runRecognition(frame)

    if (response && response.faces_detected === 0) {
      setFeedback({
        type: 'error',
        message: 'No face detected. Please look at the camera.',
      })
    }
  }

  const handleUploadScan = (event) => {
    const file = event.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      setFeedback({
        type: 'error',
        message: 'Please select a valid image file.',
      })
      event.target.value = ''
      return
    }

    stopCamera()

    const reader = new FileReader()

    reader.onload = async () => {
      if (typeof reader.result !== 'string') return

      setUploadedPreview(reader.result)

      const response = await runRecognition(reader.result)

      if (response) {
        if (response.faces_detected === 0) {
          setFeedback({
            type: 'error',
            message: 'No face detected in the uploaded image.',
          })
        } else {
          setFeedback({
            type: 'success',
            message: `Detected ${response.faces_detected} face(s).`,
          })
        }
      }
    }

    reader.onerror = () => {
      setFeedback({
        type: 'error',
        message: 'Unable to read the selected image.',
      })
    }

    reader.readAsDataURL(file)
    event.target.value = ''
  }

  const handleManualMark = async (event) => {
    event.preventDefault()

    if (!manualStudentId) return

    setManualBusy(true)
    setFeedback(null)

    try {
      const response = await markAttendance({
        student_id: Number(manualStudentId),
        session_id: selectedSessionId
          ? Number(selectedSessionId)
          : null,
        status: markStatus,
        method: 'Manual Override',
      })

      setFeedback({
        type: 'success',
        message: response.message,
      })

      setEvents((previous) => [
        {
          id: `${Date.now()}-manual`,
          time: new Date().toLocaleTimeString(),
          matched: true,
          student: {
            full_name: response.record.student_name,
            roll_number: response.record.roll_number,
          },
          confidence: null,
          attendance: {
            marked: true,
            duplicate: false,
            message: response.message,
          },
        },
        ...previous,
      ])

      onAttendanceChanged?.()
    } catch (error) {
      setFeedback({
        type: 'error',
        message: error.message || 'Unable to mark attendance.',
      })
    } finally {
      setManualBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      {feedback && (
        <AlertBanner
          type={feedback.type}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {/* Page heading */}
      <div>
        <h1 className="text-xl font-bold text-slate-900">
          Live Classroom
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Recognize students and record classroom attendance.
        </p>
      </div>

      {/* Recognition status */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-blue-50 p-2 text-blue-600">
            <ScanFace className="h-5 w-5" />
          </div>

          <div>
            <p className="text-sm font-semibold text-slate-900">
              Face Recognition
            </p>
            <p className="text-xs text-slate-500">
              {visionStatus?.message || 'Checking recognition system...'}
            </p>
          </div>
        </div>

        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            visionStatus?.model_trained
              ? 'bg-emerald-50 text-emerald-700'
              : 'bg-amber-50 text-amber-700'
          }`}
        >
          {visionStatus?.model_trained ? 'Model Ready' : 'Model Not Ready'}
        </span>
      </div>

      {visionStatus && !visionStatus.model_trained && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          No trained face samples are available. Register student faces
          from the Students page before using face recognition.
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        {/* Camera section */}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
            <h2 className="text-sm font-bold text-slate-900">
              Camera Scanner
            </h2>

            {processing && (
              <span className="flex items-center gap-2 text-xs text-blue-600">
                <Loader2 className="h-4 w-4 animate-spin" />
                Processing...
              </span>
            )}
          </div>

          {/* Session settings */}
          <div className="flex flex-wrap gap-3 border-b border-slate-100 p-4">
            <select
              value={selectedSessionId}
              onChange={(event) => setSelectedSessionId(event.target.value)}
              aria-label="Select class session"
              className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm"
            >
              {sessions.length === 0 ? (
                <option value="">No sessions today</option>
              ) : (
                sessions.map((session) => (
                  <option key={session.id} value={String(session.id)}>
                    {session.course_code} - {session.course_name}
                  </option>
                ))
              )}
            </select>

            <select
              value={markStatus}
              onChange={(event) => setMarkStatus(event.target.value)}
              aria-label="Attendance status"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="present">Present</option>
              <option value="late">Late</option>
            </select>

            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={autoMark}
                onChange={(event) => setAutoMark(event.target.checked)}
                className="rounded"
              />
              Auto-mark
            </label>
          </div>

          {/* Camera display */}
          <div className="relative aspect-video overflow-hidden bg-slate-950">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`h-full w-full object-contain ${
                cameraActive ? 'block' : 'hidden'
              }`}
            />

            {uploadedPreview && !cameraActive && (
              <img
                src={uploadedPreview}
                alt="Uploaded image"
                className="h-full w-full object-contain"
              />
            )}

            <canvas
              ref={canvasRef}
              className="pointer-events-none absolute inset-0 h-full w-full"
            />

            {!cameraActive && !uploadedPreview && (
              <div className="flex h-full flex-col items-center justify-center text-center text-white">
                <VideoOff className="h-12 w-12 text-slate-500" />
                <p className="mt-3 font-semibold">
                  Camera is not active
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Start the webcam to recognize students.
                </p>
              </div>
            )}

            {autoScanning && (
              <span className="absolute left-3 top-3 rounded-full bg-red-600 px-3 py-1 text-xs font-semibold text-white">
                LIVE SCANNING
              </span>
            )}
          </div>

          {/* Camera controls */}
          <div className="flex flex-wrap gap-2 border-t border-slate-100 p-4">
            {!cameraActive ? (
              <button
                type="button"
                onClick={startCamera}
                className="flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                <Camera className="h-4 w-4" />
                Start Webcam
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={toggleAutoScan}
                  className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white ${
                    autoScanning
                      ? 'bg-red-600 hover:bg-red-700'
                      : 'bg-blue-600 hover:bg-blue-700'
                  }`}
                >
                  {autoScanning ? (
                    <Square className="h-4 w-4" />
                  ) : (
                    <Play className="h-4 w-4" />
                  )}
                  {autoScanning ? 'Stop Scanning' : 'Start Auto-Scan'}
                </button>

                <button
                  type="button"
                  onClick={handleScanNow}
                  disabled={processing}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50"
                >
                  Scan Now
                </button>

                <button
                  type="button"
                  onClick={stopCamera}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
                >
                  Stop Camera
                </button>
              </>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleUploadScan}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={processing}
              className="flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50"
            >
              <Upload className="h-4 w-4" />
              Upload Photo
            </button>
          </div>
        </section>

        {/* Right side */}
        <div className="space-y-5">
          {/* Manual attendance */}
          <section className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center gap-2">
              <UserCheck className="h-5 w-5 text-blue-600" />
              <h2 className="text-sm font-bold text-slate-900">
                Manual Attendance
              </h2>
            </div>

            <p className="mt-1 text-xs text-slate-500">
              Select a student if webcam recognition is unavailable.
            </p>

            <form onSubmit={handleManualMark} className="mt-4 space-y-3">
              <select
                value={manualStudentId}
                onChange={(event) => setManualStudentId(event.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="">Select student</option>

                {students.map((student) => (
                  <option key={student.id} value={String(student.id)}>
                    {student.roll_number} - {student.full_name}
                  </option>
                ))}
              </select>

              <button
                type="submit"
                disabled={!manualStudentId || manualBusy}
                className="w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {manualBusy ? 'Saving...' : 'Mark Attendance'}
              </button>
            </form>
          </section>

          {/* Recognition history */}
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-100 p-4">
              <h2 className="text-sm font-bold text-slate-900">
                Recognition History
              </h2>

              {events.length > 0 && (
                <button
                  type="button"
                  onClick={() => setEvents([])}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-900"
                >
                  Clear
                </button>
              )}
            </div>

            <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
              {events.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  <CheckCircle2 className="mx-auto mb-2 h-7 w-7 text-slate-300" />
                  No recognition records yet.
                </div>
              ) : (
                events.map((item) => (
                  <div key={item.id} className="p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900">
                        {item.matched && item.student
                          ? item.student.full_name
                          : 'Unknown Face'}
                      </p>

                      <span className="text-xs text-slate-400">
                        {item.time}
                      </span>
                    </div>

                    {item.student && (
                      <p className="mt-1 text-xs text-slate-500">
                        {item.student.roll_number}
                        {item.confidence != null
                          ? ` · ${item.confidence}% confidence`
                          : ''}
                      </p>
                    )}

                    {item.attendance && (
                      <p
                        className={`mt-2 rounded-md px-2 py-1 text-xs ${
                          item.attendance.marked
                            ? 'bg-emerald-50 text-emerald-700'
                            : item.attendance.duplicate
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {item.attendance.message}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>

          {lastResults.length > 0 && (
            <p className="text-xs text-slate-500">
              Last scan detected {lastResults.length} face(s).
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
