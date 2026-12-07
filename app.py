"""Flask backend for the Mithunkumar Spider-Man Birthday Scrapbook app."""

from __future__ import annotations

import gzip
import os
import re
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterator

from flask import Flask, Response, jsonify, render_template, request, send_from_directory
from PIL import Image, ImageOps

BASE_DIR = Path(__file__).resolve().parent
PHOTOS_DIR = BASE_DIR / "assets" / "photos"
THUMBS_DIR = BASE_DIR / "static" / "thumbs"
DATA_DIR = BASE_DIR / "data"
DB_PATH = DATA_DIR / "wishes.db"

IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
GZIP_MIME_PREFIXES = ("text/", "application/json", "application/javascript", "image/svg+xml")

SCRAPBOOK_CAPTIONS = [
    ("Memory #01", "Day-one vibes — always my favourite partner in crime 💕", "❤️"),
    ("Memory #02", "Unfiltered laughs and zero-plan hangouts 😂", "🕸️"),
    ("Memory #03", "Always showing up no matter the hour 🌟", "💙"),
    ("Memory #04", "Peak main-character energy whenever we link up ⚡", "📸"),
    ("Memory #05", "One look and we already know the inside joke 🤝", "🎉"),
    ("Memory #06", "Locked forever in our favourite universe ✨", "💫"),
    ("Memory #07", "Throwback gold — unstoppable since day one 🔥", "🎈"),
    ("Memory #08", "Same madness, bigger dreams, forever brothers 🎂", "🕷️"),
]

BIRTHDAY_PAYLOAD: dict[str, Any] = {
    "celebrant": "Mithunkumar",
    "scene_gift": {
        "heading": "PLS ACCEPT THE GIFT 🎁",
        "subtitle": "Spidey swung all the way here with a special birthday box just for you!",
    },
    "scene_no": {
        "heading": "WHY DID YOU CLICK NO!",
        "subtitle": "Even Spidey's spider-sense didn't see that betrayal coming 🥺",
    },
    "spidey_choices": [
        {
            "id": "heart",
            "name": "Friendly Heart Spidey",
            "badge": "LOVE",
            "message": "You make every ordinary hangout feel like the best day ever, Mithunkumar! ❤️",
        },
        {
            "id": "web",
            "name": "Web-Shooter Spidey",
            "badge": "THWIP!",
            "message": "No matter how busy life gets, our friendship web stays unbreakable! 🕸️",
        },
        {
            "id": "gift",
            "name": "Birthday Gift Spidey",
            "badge": "PARTY!",
            "message": "Time for cake, loud laughs, and birthday chaos! Let's celebrate! 🎁",
        },
    ],
    "reveal": {
        "heading": "HAPPY BIRTHDAY MITHUNKUMAR!",
        "subtitle": "Make a wish and blow out the candles — Spidey's cheering for you!",
    },
    "card": {
        "title": "A Birthday Note For You",
        "greeting": "Dear Mithunkumar,",
        "body": (
            "Happy Birthday to the friend who turns every random plan into an unforgettable story! "
            "Thank you for every late-night laugh, every crazy memory, and always having my back. "
            "May this year bring you endless happiness, big wins, and adventures worth framing."
        ),
        "signoff": "Always your Guy in the Chair ❤️🕸️",
    },
    "scrapbook_ned": {
        "title": "EVERY SPIDER-MAN NEEDS A NED.",
        "line1": "Peter has Ned. And I've got you, Mithunkumar.",
        "line2": "Different universes. Same legendary friendship.",
    },
    "final": {
        "line1": "YOUR FRIENDSHIP IS MY FAVOURITE MULTIVERSE.",
        "line2": "HAPPY BIRTHDAY, MITHUNKUMAR!",
    },
}

ROAST_CARDS = [
    {
        "id": 1,
        "tag": "ROAST #01",
        "text": "Your age is increasing faster than Spider-Man's web speed!",
    },
    {
        "id": 2,
        "tag": "ROAST #02",
        "text": "Even Doctor Octopus has better time management!",
    },
    {
        "id": 3,
        "tag": "ROAST #03",
        "text": "With great age comes absolutely no responsibility!",
    },
    {
        "id": 4,
        "tag": "ROAST #04",
        "text": "The multiverse wasn't ready for your nonsense!",
    },
]

app = Flask(__name__, static_folder="static", template_folder="templates")
app.config["SEND_FILE_MAX_AGE_DEFAULT"] = 86400


def _natural_sort_key(filename: str) -> list[int | str]:
    """Sort filenames naturally so photo2 precedes photo10."""
    return [int(part) if part.isdigit() else part.lower() for part in re.split(r"(\d+)", filename)]


def _ensure_thumbnail(src_path: Path) -> str:
    """Create a lightweight cached WebP thumbnail without altering the original file."""
    THUMBS_DIR.mkdir(parents=True, exist_ok=True)
    thumb_name = f"{src_path.name}.webp"
    thumb_path = THUMBS_DIR / thumb_name

    if thumb_path.exists() and thumb_path.stat().st_mtime >= src_path.stat().st_mtime:
        return f"/static/thumbs/{thumb_name}"

    try:
        with Image.open(src_path) as img:
            fixed = ImageOps.exif_transpose(img)
            if fixed.mode not in ("RGB", "RGBA"):
                fixed = fixed.convert("RGB")
            fixed.thumbnail((720, 720), Image.Resampling.LANCZOS)
            fixed.save(thumb_path, format="WEBP", quality=82, method=4)
        return f"/static/thumbs/{thumb_name}"
    except Exception:
        return f"/photos/{src_path.name}"


def discover_photos() -> list[dict[str, Any]]:
    """Discover all real photo files in assets/photos without assuming extensions."""
    if not PHOTOS_DIR.is_dir():
        return []

    files = sorted(
        (
            p
            for p in PHOTOS_DIR.iterdir()
            if p.is_file() and p.suffix.lower() in IMAGE_EXTENSIONS
        ),
        key=lambda p: _natural_sort_key(p.name),
    )

    photos: list[dict[str, Any]] = []
    for idx, file_path in enumerate(files):
        tag, caption, sticker = SCRAPBOOK_CAPTIONS[idx % len(SCRAPBOOK_CAPTIONS)]
        thumb_url = _ensure_thumbnail(file_path)
        photos.append(
            {
                "index": idx,
                "number": idx + 1,
                "filename": file_path.name,
                "url": f"/photos/{file_path.name}",
                "thumb_url": thumb_url,
                "alt": f"Friendship memory {idx + 1}",
                "tag": tag,
                "caption": caption,
                "sticker": sticker,
            }
        )
    return photos


@contextmanager
def get_db_connection() -> Iterator[sqlite3.Connection]:
    """Yield a SQLite connection and close it reliably on exit."""
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
    finally:
        conn.close()


def init_db() -> None:
    """Create the wishes table and seed initial wishes when empty."""
    with get_db_connection() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS wishes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                author TEXT NOT NULL,
                message TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        count = conn.execute("SELECT COUNT(*) FROM wishes").fetchone()[0]
        if count == 0:
            now = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
            conn.executemany(
                "INSERT INTO wishes (author, message, created_at) VALUES (?, ?, ?)",
                [
                    (
                        "Your Guy in the Chair",
                        "Happy Birthday Mithunkumar! May this year be full of joy and legendary adventures!",
                        now,
                    ),
                    (
                        "Spidey Squad",
                        "From silly jokes to lifelong memories — keep smiling always, bro!",
                        now,
                    ),
                ],
            )
        conn.commit()


init_db()
discover_photos()


@app.after_request
def optimize_response(response: Response) -> Response:
    """Apply caching and gzip compression for fast mobile loading."""
    if request.path.startswith("/static/") or request.path.startswith("/photos/"):
        response.headers.setdefault("Cache-Control", "public, max-age=86400")
    elif request.path.startswith("/api/"):
        response.headers.setdefault("Cache-Control", "no-store")

    if (
        response.status_code < 200
        or response.status_code >= 300
        or response.direct_passthrough
        or "Content-Encoding" in response.headers
    ):
        return response

    accept_encoding = request.headers.get("Accept-Encoding", "")
    mimetype = response.mimetype or ""
    if "gzip" in accept_encoding.lower() and mimetype.startswith(GZIP_MIME_PREFIXES):
        data = response.get_data()
        if len(data) > 512:
            compressed = gzip.compress(data, compresslevel=5)
            response.set_data(compressed)
            response.headers["Content-Encoding"] = "gzip"
            response.headers["Content-Length"] = str(len(compressed))
            response.headers["Vary"] = "Accept-Encoding"
    return response


@app.route("/")
def index() -> str:
    """Serve the 7-scene Spider-Man birthday scrapbook experience."""
    photos = discover_photos()
    return render_template("index.html", photos=photos, photo_count=len(photos), birthday=BIRTHDAY_PAYLOAD)


@app.route("/favicon.ico")
def favicon() -> Response:
    """Serve an inline SVG Spidey heart favicon so browsers never log a 404."""
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'
        '<rect width="64" height="64" rx="18" fill="#ffe4ef"/>'
        '<circle cx="32" cy="32" r="22" fill="#e62429"/>'
        '<path d="M18 28 Q26 20 30 31 Q22 36 18 28 Z" fill="#fff"/>'
        '<path d="M46 28 Q38 20 34 31 Q42 36 46 28 Z" fill="#fff"/>'
        "</svg>"
    )
    return Response(svg, mimetype="image/svg+xml", headers={"Cache-Control": "public, max-age=604800"})


@app.route("/photos/<path:filename>")
@app.route("/assets/photos/<path:filename>")
def serve_photo(filename: str) -> Response:
    """Serve original friendship photos untouched."""
    return send_from_directory(PHOTOS_DIR, filename, conditional=True, max_age=86400)


@app.route("/api/photos")
def api_photos() -> Response:
    """Return all discovered photos with original URLs, thumbnails, and captions."""
    photos = discover_photos()
    return jsonify({"count": len(photos), "photos": photos})


@app.route("/api/birthday")
def api_birthday() -> Response:
    """Return birthday messages and scene copy."""
    return jsonify(BIRTHDAY_PAYLOAD)


@app.route("/api/roasts")
def api_roasts() -> Response:
    """Return funny roast sticky-notes."""
    return jsonify({"title": "SPIDER-MAN VS MITHUNKUMAR", "roasts": ROAST_CARDS})


@app.route("/api/wishes", methods=["GET", "POST"])
def api_wishes() -> tuple[Response, int] | Response:
    """Fetch stored birthday wishes or validate and persist a new wish."""
    if request.method == "GET":
        with get_db_connection() as conn:
            rows = conn.execute(
                "SELECT id, author, message, created_at FROM wishes ORDER BY id DESC LIMIT 40"
            ).fetchall()
        return jsonify({"wishes": [dict(row) for row in rows]})

    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "Invalid JSON body."}), 400

    author = str(payload.get("author", "")).strip()
    message = str(payload.get("message", "")).strip()

    if not author or len(author) > 40:
        return jsonify({"error": "Please enter your name (1-40 characters)."}), 400
    if len(message) < 2 or len(message) > 280:
        return jsonify({"error": "Please write a birthday wish (2-280 characters)."}), 400

    created_at = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    with get_db_connection() as conn:
        cursor = conn.execute(
            "INSERT INTO wishes (author, message, created_at) VALUES (?, ?, ?)",
            (author, message, created_at),
        )
        conn.commit()
        wish_id = cursor.lastrowid

    return (
        jsonify(
            {
                "wish": {
                    "id": wish_id,
                    "author": author,
                    "message": message,
                    "created_at": created_at,
                }
            }
        ),
        201,
    )


@app.route("/health")
def health() -> Response:
    """Health check endpoint."""
    return jsonify({"status": "ok", "photos": len(discover_photos())})


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="127.0.0.1", port=port, debug=False, threaded=True)
