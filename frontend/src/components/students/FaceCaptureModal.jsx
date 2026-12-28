import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Camera,
  CheckCircle2,
  Loader2,
  Trash2,
  Upload,
  VideoOff,
  X,
} from 'lucide-react'
import AlertBanner from '../common/AlertBanner'
import {
  deleteStudentFaces,
  getStudentFaces,
  registerStudentFaces,
} from '../../services/api'

const MAX_PENDING = 6

export default function FaceCaptureModal({ student, onClose, onUpdated }) {
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const fileInputRef = useRef(null)

  const [cameraActive, setCameraActive] = useState(false)
  const [cameraError, setCameraError] = useState('')
  const [captured, setCaptured] = useState([]) // data URLs awaiting upload
  const [existingSamples, setExistingSamples] = useState([])
  const [loadingExisting, setLoadingExisting] = useState(false)
  const [saving, setSaving] = useState(false)
  const [clearing, setClearing] = useState(false)
  const [feedback, setFeedback] = useState(null)

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setCameraActive(false)
  }, [])

  const loadExisting = useCallback(async () => {
    if (!student) return
    setLoadingExisting(true)
    try {
      const res = await getStudentFaces(student.id)
      setExistingSamples(res.samples || [])
    } catch {
      setExistingSamples([])
    } finally {
      setLoadingExisting(false)
    }
  }, [student])

  useEffect(() => {
    if (!student) return
    setCaptured([])
    setFeedback(null)
    setCameraError('')
    loadExisting()
    return () => stopCamera()
  }, [student, loadExisting, stopCamera])

  useEffect(() => {
    if (!student) return
    const handleEsc = (e) => {
      if (e.key === 'Escape' && !saving) {
        stopCamera()
        onClose()
      }
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [student, saving, onClose, stopCamera])

  if (!student) return null

  const startCamera = async () => {
    setCameraError('')
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(
          'Webcam API is unavailable in this browser or context. Use HTTPS/localhost or upload photos below.'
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
      setCameraError(
        err.message || 'Could not access webcam. Please allow camera permission or upload photos.'
      )
      setCameraActive(false)
    }
  }

  const captureSnapshot = () => {
    if (!videoRef.current || !cameraActive) return
    if (captured.length >= MAX_PENDING) {
      setFeedback({ type: 'error', message: `Maximum ${MAX_PENDING} photos per batch.` })
      return
    }
    const video = videoRef.current
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth || 640
    canvas.height = video.videoHeight || 480
    const ctx = canvas.getContext('2d')
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9)
    setCaptured((prev) => [...prev, dataUrl])
    setFeedback(null)
  }

  const handleFilesSelected = (event) => {
    const files = Array.from(event.target.files || [])
    if (!files.length) return
    const remaining = Math.max(0, MAX_PENDING - captured.length)
    files.slice(0, remaining).forEach((file) => {
      const reader = new FileReader()
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setCaptured((prev) => [...prev.slice(0, MAX_PENDING - 1), reader.result])
        }
      }
      reader.readAsDataURL(file)
    })
    event.target.value = ''
    setFeedback(null)
  }

  const removeCaptured = (index) => {
    setCaptured((prev) => prev.filter((_, idx) => idx !== index))
  }

  const handleSaveSamples = async () => {
    if (captured.length === 0) {
      setFeedback({ type: 'error', message: 'Capture or upload at least one face photo first.' })
      return
    }
    setSaving(true)
    setFeedback(null)
    try {
      const res = await registerStudentFaces(student.id, captured, false)
      setCaptured([])
      const rejectedMsg =
        res.rejected?.length > 0
          ? ` (${res.rejected.length} image(s) skipped — no face detected)`
          : ''
      setFeedback({
        type: 'success',
        message: `${res.message}${rejectedMsg}`,
      })
      await loadExisting()
      onUpdated?.()
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Face registration failed. Ensure your face is clearly visible.',
      })
    } finally {
      setSaving(false)
    }
  }

  const handleClearFaces = async () => {
    setClearing(true)
    setFeedback(null)
    try {
      await deleteStudentFaces(student.id)
      setExistingSamples([])
      setFeedback({ type: 'success', message: 'Saved face data removed and model updated.' })
      onUpdated?.()
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to delete face samples.' })
    } finally {
      setClearing(false)
    }
  }

  const handleClose = () => {
    stopCamera()
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="face-capture-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]"
        onClick={() => !saving && handleClose()}
        aria-hidden="true"
      />

      <div className="relative z-10 flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-4">
          <div>
            <h2 id="face-capture-title" className="font-display text-lg font-bold text-slate-900">
              Face Registration — {student.full_name}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Roll No. <span className="font-mono font-semibold">{student.roll_number}</span> ·
              Capture 3–5 well-lit photos from the webcam or upload images directly.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={saving}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close face capture modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {feedback && (
            <AlertBanner
              type={feedback.type}
              message={feedback.message}
              onDismiss={() => setFeedback(null)}
            />
          )}

          {cameraError && (
            <AlertBanner
              type="error"
              message={cameraError}
              onDismiss={() => setCameraError('')}
            />
          )}

          {/* Webcam + controls */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
            <div className="md:col-span-7">
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-900">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className={`h-full w-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
                />
                {!cameraActive && (
                  <div className="flex h-full flex-col items-center justify-center p-6 text-center text-slate-300">
                    <VideoOff className="h-10 w-10 text-slate-500" />
                    <p className="mt-3 text-sm font-medium text-white">Camera is currently off</p>
                    <p className="mt-1 max-w-xs text-xs text-slate-400">
                      Start your webcam to capture live snapshots, or upload face photos using the
                      button below.
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {!cameraActive ? (
                  <button
                    id="start-face-camera-btn"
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
                      id="capture-face-btn"
                      type="button"
                      onClick={captureSnapshot}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      <Camera className="h-4 w-4" />
                      Capture Photo ({captured.length}/{MAX_PENDING})
                    </button>
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Stop Camera
                    </button>
                  </>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleFilesSelected}
                  className="hidden"
                />
                <button
                  id="upload-face-photos-btn"
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Upload Photos
                </button>
              </div>
            </div>

            {/* Queued captures */}
            <div className="flex flex-col rounded-xl border border-slate-200 bg-slate-50/70 p-4 md:col-span-5">
              <p className="text-xs font-semibold text-slate-700">
                New Captures Queue ({captured.length}/{MAX_PENDING})
              </p>
              {captured.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500">
                  No new photos captured yet. Click &ldquo;Capture Photo&rdquo; or &ldquo;Upload
                  Photos&rdquo; to add samples.
                </p>
              ) : (
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {captured.map((src, idx) => (
                    <div key={idx} className="group relative aspect-square overflow-hidden rounded-lg border border-slate-200 bg-white">
                      <img src={src} alt={`Captured sample ${idx + 1}`} className="h-full w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => removeCaptured(idx)}
                        className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-slate-900/75 text-white hover:bg-rose-600"
                        aria-label="Remove captured image"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-auto pt-4">
                <button
                  id="save-face-samples-btn"
                  type="button"
                  onClick={handleSaveSamples}
                  disabled={saving || captured.length === 0}
                  className="flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  Save &amp; Train Face Model
                </button>
              </div>
            </div>
          </div>

          {/* Saved samples from SQLite */}
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-800">
                Registered Face Samples ({existingSamples.length})
              </p>
              {existingSamples.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearFaces}
                  disabled={clearing}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                >
                  {clearing ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />}
                  Clear All Samples
                </button>
              )}
            </div>

            {loadingExisting ? (
              <p className="mt-3 text-xs text-slate-500">Loading saved face samples…</p>
            ) : existingSamples.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">
                No face samples enrolled yet for this student.
              </p>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2.5">
                {existingSamples.map((sample) => (
                  <div
                    key={sample.id}
                    className="h-16 w-16 overflow-hidden rounded-lg border border-slate-200 bg-slate-100"
                    title={`Saved at ${sample.created_at}`}
                  >
                    {sample.thumbnail && (
                      <img
                        src={sample.thumbnail}
                        alt="Enrolled grayscale face crop"
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-slate-100 bg-slate-50/70 px-6 py-3">
          <button
            type="button"
            onClick={handleClose}
            className="h-9 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  )
}
