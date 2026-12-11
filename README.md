# Techne

Techne is a cozy, themeable notebook app for collecting ideas in books and loose pages. It includes a rich-text editor, page templates, image uploads, PDF export, and read-aloud support.

## Screenshots

### Pink Glow

![Techne in the Pink Glow theme](docs/screenshots/home-pink-glow-cropped.png)

### Gothic Vampire

![Techne in the Gothic Vampire theme](docs/screenshots/gothic-vampire-theme.png)

### Loose Pages editor

![Writing in the Loose Pages editor](docs/screenshots/loose-pages-editor.png)

## Run locally

Requires Python 3.

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python app.py
```

Then open [http://127.0.0.1:5000](http://127.0.0.1:5000).

On macOS or Linux, activate the environment with `source .venv/bin/activate` instead.

## Data

Notes, folders, and uploaded images are stored locally in `notes_data/`. This directory is excluded from Git so personal notebook content is not published with the source code.
