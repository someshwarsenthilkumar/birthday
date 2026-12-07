# Mithunkumar Spider-Verse Birthday Surprise (Flask Full-Stack App)

A Spider-Verse-inspired full-stack birthday web application built with **Python Flask**, **SQLite**, **HTML5**, **CSS3**, and **Vanilla JavaScript**.

## Project Structure

- `app.py` — Flask server, API endpoints (`/api/photos`, `/api/birthday`, `/api/roasts`, `/api/wishes`), gzip compression, caching, and SQLite wish persistence (`data/wishes.db`).
- `templates/index.html` — Main Spider-Verse birthday journey template.
- `static/css/style.css` — Responsive Spider-Verse styling, animations, and mobile optimizations.
- `static/js/script.js` — Interactive countdown, candle/mic blow detection, Spider-Verse 8-photo collage & lightbox, roast deck, wish portal, and canvas fireworks/confetti.
- `assets/photos/` — All 8 original friendship photos (preserved untouched and auto-discovered by Flask).
- `requirements.txt` — Python dependencies.

## Install Dependencies

```bash
pip install -r requirements.txt
```

## Run the Flask Server

```bash
python app.py
```

Open **http://127.0.0.1:5000** in your browser.

## API Endpoints

- `GET /` — Main birthday experience
- `GET /api/photos` — Auto-discovers and returns all 8 friendship photos and captions
- `GET /api/birthday` — Returns birthday section content
- `GET /api/roasts` — Returns `"SPIDER-MAN VS MITHUNKUMAR"` roast cards
- `GET / POST /api/wishes` — Fetches and validates/stores birthday wishes in SQLite (`data/wishes.db`)
- `GET /health` — Health check
