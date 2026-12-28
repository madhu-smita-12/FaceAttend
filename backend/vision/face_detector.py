import base64
from pathlib import Path

import cv2
import numpy as np

FACE_SIZE = (200, 200)

_CASCADE_PATH = Path(cv2.data.haarcascades) / "haarcascade_frontalface_default.xml"
_face_cascade = cv2.CascadeClassifier(str(_CASCADE_PATH))


def decode_base64_image(data_url: str) -> np.ndarray:
    """Decode a base64 image string (with or without data URL prefix) into a BGR numpy array."""
    if not data_url or not isinstance(data_url, str):
        raise ValueError("Image data is required.")

    raw = data_url.strip()
    if "," in raw and raw.startswith("data:"):
        raw = raw.split(",", 1)[1]

    try:
        image_bytes = base64.b64decode(raw, validate=False)
    except Exception as exc:
        raise ValueError("Invalid base64 image encoding.") from exc

    if not image_bytes:
        raise ValueError("Decoded image payload is empty.")

    arr = np.frombuffer(image_bytes, dtype=np.uint8)
    frame = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if frame is None or frame.size == 0:
        raise ValueError("Could not decode image bytes. Ensure a valid JPEG or PNG image is sent.")
    return frame


def preprocess_face_roi(gray_frame: np.ndarray, box: tuple[int, int, int, int]) -> np.ndarray:
    """Crop, resize, and histogram-equalize a grayscale face region for LBPH matching."""
    x, y, w, h = box
    height, width = gray_frame.shape[:2]
    x1 = max(0, x)
    y1 = max(0, y)
    x2 = min(width, x + w)
    y2 = min(height, y + h)
    roi = gray_frame[y1:y2, x1:x2]
    resized = cv2.resize(roi, FACE_SIZE, interpolation=cv2.INTER_AREA)
    return cv2.equalizeHist(resized)


def detect_faces(frame: np.ndarray, min_size: tuple[int, int] = (60, 60)) -> list[dict]:
    """
    Detect all frontal faces in a BGR frame using OpenCV Haar Cascade.
    Returns a list sorted by descending face area:
      [{"bbox": {"x": x, "y": y, "w": w, "h": h}, "roi": np.ndarray (200x200 gray)}]
    """
    if _face_cascade.empty():
        raise RuntimeError(f"Haar Cascade file could not be loaded from {_CASCADE_PATH}")

    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    gray_eq = cv2.equalizeHist(gray)

    # Scale image down slightly if huge so detection stays responsive
    max_dim = 960
    h_orig, w_orig = gray.shape[:2]
    scale = 1.0
    if max(h_orig, w_orig) > max_dim:
        scale = max_dim / float(max(h_orig, w_orig))
        detect_img = cv2.resize(gray_eq, (int(w_orig * scale), int(h_orig * scale)))
    else:
        detect_img = gray_eq

    min_scaled = (max(36, int(min_size[0] * scale)), max(36, int(min_size[1] * scale)))

    rects = _face_cascade.detectMultiScale(
        detect_img,
        scaleFactor=1.1,
        minNeighbors=5,
        minSize=min_scaled,
        flags=cv2.CASCADE_SCALE_IMAGE,
    )

    if len(rects) == 0:
        return []

    results = []
    for (x, y, w, h) in rects:
        if scale != 1.0:
            x, y, w, h = int(x / scale), int(y / scale), int(w / scale), int(h / scale)
        roi = preprocess_face_roi(gray, (x, y, w, h))
        results.append(
            {
                "bbox": {"x": int(x), "y": int(y), "w": int(w), "h": int(h)},
                "roi": roi,
                "area": int(w * h),
            }
        )

    results.sort(key=lambda item: item["area"], reverse=True)
    return results


def encode_image_to_data_url(gray_or_bgr: np.ndarray, quality: int = 85) -> str:
    """Encode an OpenCV image array to a base64 JPEG data URL."""
    ok, buf = cv2.imencode(".jpg", gray_or_bgr, [int(cv2.IMWRITE_JPEG_QUALITY), quality])
    if not ok:
        raise RuntimeError("Failed to encode face thumbnail as JPEG.")
    encoded = base64.b64encode(buf.tobytes()).decode("ascii")
    return f"data:image/jpeg;base64,{encoded}"
