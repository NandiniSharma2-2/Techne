#!/usr/bin/env python3
"""
Techne - Dreamy, glowy note-taking application for creative minds
Flask backend with file-based storage
"""

import os
import json
import uuid
import time
import html
import mimetypes
import re
from datetime import datetime
from flask import Flask, render_template, request, jsonify, send_file, abort, send_from_directory
from flask_cors import CORS
from PIL import Image
from xhtml2pdf import pisa
import io
import base64

app = Flask(__name__)
CORS(app)  # Enable CORS for development

# Configuration
DATA_DIR = "notes_data"
NOTES_DIR = os.path.join(DATA_DIR, "notes")
FOLDERS_FILE = os.path.join(DATA_DIR, "folders.json")
IMAGES_DIR = os.path.join(DATA_DIR, "images")

# Ensure data directories exist
os.makedirs(DATA_DIR, exist_ok=True)
os.makedirs(NOTES_DIR, exist_ok=True)
os.makedirs(IMAGES_DIR, exist_ok=True)

# Girly, glowy color palette for folders
FOLDER_COLORS = [
    "#FFB6C1",  # Light Pink
    "#FF69B4",  # Hot Pink
    "#DB7093",  # Pale Violet Red
    "#DDA0DD",  # Plum
    "#9370DB",  # Medium Purple
    "#8A2BE2",  # Blue Violet
    "#FFC0CB",  # Pink
    "#FF1493",  # Deep Pink
    "#EE82EE",  # Violet
    "#DA70D6",  # Orchid
    "#FFC0E6",  # Baby Pink
    "#FF77FF",  # Fuchsia Pink
]

PAGE_STYLES = {'plain', 'ruled', 'dotted', 'grid', 'bordered', 'ruled-border'}


def pdf_resource_callback(uri, rel):
    """Resolve only local notebook images when rendering an exported PDF."""
    if uri.startswith('data:image/'):
        return uri

    match = re.fullmatch(r'/images/([A-Za-z0-9_-]+\.(?:png|jpe?g|gif|webp))', uri, re.IGNORECASE)
    if not match:
        return ''

    image_path = os.path.realpath(os.path.join(IMAGES_DIR, match.group(1)))
    images_root = os.path.realpath(IMAGES_DIR)
    if os.path.commonpath((images_root, image_path)) != images_root or not os.path.isfile(image_path):
        return ''
    return image_path


def send_pdf_download(document, filename):
    pdf_buffer = io.BytesIO()
    result = pisa.CreatePDF(
        document,
        dest=pdf_buffer,
        encoding='utf-8',
        link_callback=pdf_resource_callback
    )
    if result.err:
        app.logger.error("PDF export failed for %s (%s renderer errors)", filename, result.err)
        return jsonify({'error': 'Could not generate the PDF'}), 500

    pdf_buffer.seek(0)
    return send_file(
        pdf_buffer,
        as_attachment=True,
        download_name=filename,
        mimetype='application/pdf'
    )


EDITOR_CONTENT_EXPORT_CSS = """
.note-content, .page-content { position: relative; }
.note-content p.ql-align-center img, .page-content p.ql-align-center img { margin-right: auto; margin-left: auto; }
.note-content p.ql-align-right img, .page-content p.ql-align-right img { margin-right: 0; margin-left: auto; }
.note-content span.image-float-left, .page-content span.image-float-left { float: left; display: block; max-width: 48%; margin: .35rem 1rem .8rem 0; }
.note-content span.image-float-right, .page-content span.image-float-right { float: right; display: block; max-width: 48%; margin: .35rem 0 .8rem 1rem; }
.note-content span.image-float-left img, .page-content span.image-float-left img,
.note-content span.image-float-right img, .page-content span.image-float-right img { max-width: 100%; margin: 0; }
.note-content img.image-position-free, .page-content img.image-position-free { position: absolute; z-index: 4; margin: 0; }
.note-content span.image-position-free, .page-content span.image-position-free {
    position: absolute; z-index: 4; display: block; margin: 0;
}
.note-content span.image-position-free > img, .page-content span.image-position-free > img {
    position: static; left: auto; top: auto; display: block; margin: 0;
}
.note-content p.sticky-note-cute, .page-content p.sticky-note-cute,
.note-content p.sticky-note-vampire, .page-content p.sticky-note-vampire,
.note-content p.sticky-note-planet, .page-content p.sticky-note-planet,
.note-content p.sticky-note-sunny, .page-content p.sticky-note-sunny {
    float: left; margin: 14px 18px 14px 0; padding: 12px 16px; border: 1px solid transparent;
    border-left-width: 5px; border-radius: 13px; box-shadow: 0 6px 16px rgba(18, 12, 24, .18);
    line-height: 1.55; box-sizing: border-box; width: fit-content; min-width: 180px;
    max-width: 48%; min-height: 80px; overflow-wrap: anywhere;
}
.note-content p.sticky-note-cute.sticky-position-free, .page-content p.sticky-note-cute.sticky-position-free,
.note-content p.sticky-note-vampire.sticky-position-free, .page-content p.sticky-note-vampire.sticky-position-free,
.note-content p.sticky-note-planet.sticky-position-free, .page-content p.sticky-note-planet.sticky-position-free,
.note-content p.sticky-note-sunny.sticky-position-free, .page-content p.sticky-note-sunny.sticky-position-free {
    position: absolute; left: 0; top: 0; z-index: 4; float: none; margin: 0; max-width: calc(100% - 24px);
}
.note-content p.sticky-note-cute, .page-content p.sticky-note-cute { border-color: #ff9fc9; color: #573148; background: #fff0f7; }
.note-content p.sticky-note-vampire, .page-content p.sticky-note-vampire { border-color: #d75c83; color: #ffeaf1; background: #512039; }
.note-content p.sticky-note-planet, .page-content p.sticky-note-planet { border-color: #8e85f6; color: #f1efff; background: #292b58; }
.note-content p.sticky-note-sunny, .page-content p.sticky-note-sunny { border-color: #e9b64e; color: #624416; background: #fff3bd; }
.note-content p.sticky-note-cute strong, .page-content p.sticky-note-cute strong,
.note-content p.sticky-note-vampire strong, .page-content p.sticky-note-vampire strong,
.note-content p.sticky-note-planet strong, .page-content p.sticky-note-planet strong,
.note-content p.sticky-note-sunny strong, .page-content p.sticky-note-sunny strong {
    display: block; margin-bottom: .3rem;
}
@media (max-width: 700px) {
    .note-content p.sticky-note-cute, .page-content p.sticky-note-cute,
    .note-content p.sticky-note-vampire, .page-content p.sticky-note-vampire,
    .note-content p.sticky-note-planet, .page-content p.sticky-note-planet,
    .note-content p.sticky-note-sunny, .page-content p.sticky-note-sunny {
        float: none; margin-right: 0; max-width: 100%;
    }
}
"""

# Helper functions
def load_folders():
    """Load folders from JSON file or return empty list"""
    if os.path.exists(FOLDERS_FILE):
        try:
            with open(FOLDERS_FILE, 'r', encoding='utf-8') as f:
                return json.load(f)
        except (json.JSONDecodeError, FileNotFoundError):
            return []
    return []

def save_folders(folders):
    """Save folders to JSON file"""
    with open(FOLDERS_FILE, 'w', encoding='utf-8') as f:
        json.dump(folders, f, indent=2, ensure_ascii=False)

def get_note_path(note_id):
    """Get file path for a note"""
    # Validate note_id to prevent path traversal
    # Allow UUIDs (with hyphens) and alphanumeric strings, but no path separators
    import re
    # More comprehensive path traversal prevention
    if re.search(r'[\\/\.\.]', note_id):
        raise ValueError(f"Invalid note ID: contains path separators")
    
    # Ensure it's a safe filename - only alphanumeric, hyphens, underscores
    if not re.match(r'^[a-zA-Z0-9\-_]+$', note_id):
        raise ValueError(f"Invalid note ID format: {note_id}")
    
    # Ensure the filename ends with .json and doesn't contain path traversal
    safe_note_id = os.path.basename(note_id)  # Remove any directory components
    safe_path = os.path.join(NOTES_DIR, f"{safe_note_id}.json")
    
    # Double-check we're still within the NOTES_DIR
    if not os.path.commonpath([os.path.abspath(safe_path), os.path.abspath(NOTES_DIR)]) == os.path.abspath(NOTES_DIR):
        raise ValueError(f"Path traversal attempt detected")
    
    return safe_path

def load_note(note_id):
    """Load a note by ID"""
    try:
        note_path = get_note_path(note_id)
        if os.path.exists(note_path):
            with open(note_path, 'r', encoding='utf-8') as f:
                return json.load(f)
    except (ValueError, OSError, json.JSONDecodeError):
        pass
    return None

def save_note(note):
    """Save a note to file"""
    try:
        note_path = get_note_path(note['id'])
        with open(note_path, 'w', encoding='utf-8') as f:
            json.dump(note, f, indent=2, ensure_ascii=False)
    except (ValueError, OSError) as e:
        print(f"Error saving note: {e}")
        raise

def delete_note_file(note_id):
    """Delete a note file"""
    try:
        note_path = get_note_path(note_id)
        if os.path.exists(note_path):
            os.remove(note_path)
            return True
    except (ValueError, OSError):
        pass
    return False

def get_timestamp():
    """Get current timestamp in ISO format"""
    return datetime.now().isoformat()

# Routes
@app.route('/')
def index():
    """Serve the main application page"""
    return render_template('index.html')

# Folder API
@app.route('/api/folders', methods=['GET'])
def get_folders():
    """Get all folders"""
    folders = load_folders()
    return jsonify(folders)

@app.route('/api/folders', methods=['POST'])
def create_folder():
    """Create a new folder"""
    data = request.get_json()
    if not data or 'name' not in data:
        return jsonify({'error': 'Folder name required'}), 400
    
    folders = load_folders()
    
    # Create new folder
    folder_id = str(uuid.uuid4())
    color_index = len(folders) % len(FOLDER_COLORS)
    selected_color = data.get('color')
    if not isinstance(selected_color, str) or not re.fullmatch(r'#[0-9A-Fa-f]{6}', selected_color):
        selected_color = FOLDER_COLORS[color_index]
    
    new_folder = {
        'id': folder_id,
        'name': data['name'].strip(),
        'color': selected_color,
        'created_at': get_timestamp(),
        'note_count': 0
    }
    
    folders.append(new_folder)
    save_folders(folders)
    
    return jsonify(new_folder), 201

@app.route('/api/folders/<folder_id>', methods=['DELETE'])
def delete_folder(folder_id):
    """Delete a folder and move its notes to 'uncategorized' (null folder_id)"""
    folders = load_folders()
    
    # Find folder index
    folder_index = -1
    for i, folder in enumerate(folders):
        if folder['id'] == folder_id:
            folder_index = i
            break
    
    if folder_index == -1:
        return jsonify({'error': 'Folder not found'}), 404
    
    # Update all notes in this folder to have null folder_id
    for filename in os.listdir(NOTES_DIR):
        if filename.endswith('.json'):
            note_path = os.path.join(NOTES_DIR, filename)
            with open(note_path, 'r', encoding='utf-8') as f:
                note = json.load(f)
            
            if note.get('folder_id') == folder_id:
                note['folder_id'] = None
                note['updated_at'] = get_timestamp()
                
                with open(note_path, 'w', encoding='utf-8') as f:
                    json.dump(note, f, indent=2, ensure_ascii=False)
    
    # Remove folder
    deleted_folder = folders.pop(folder_index)
    save_folders(folders)
    
    return jsonify({'message': 'Folder deleted', 'folder': deleted_folder})

# Note API
@app.route('/api/notes', methods=['GET'])
def get_notes():
    """Get all notes, optionally filtered by folder"""
    folder_id = request.args.get('folder_id')
    
    notes = []
    if os.path.exists(NOTES_DIR):
        for filename in os.listdir(NOTES_DIR):
            if filename.endswith('.json'):
                note_path = os.path.join(NOTES_DIR, filename)
                with open(note_path, 'r', encoding='utf-8') as f:
                    note = json.load(f)
                
                # Filter by folder if specified
                if folder_id is None or note.get('folder_id') == folder_id:
                    notes.append(note)
    
    # Sort by updated_at (newest first)
    notes.sort(key=lambda x: x.get('updated_at', ''), reverse=True)
    return jsonify(notes)

@app.route('/api/notes', methods=['POST'])
def create_note():
    """Create a new note"""
    data = request.get_json()
    if not isinstance(data, dict):
        return jsonify({'error': 'Page data required'}), 400
    page_style = data.get('page_style', 'plain')
    if not isinstance(page_style, str) or page_style not in PAGE_STYLES:
        return jsonify({'error': 'Invalid page style'}), 400
    
    # Generate note ID
    note_id = str(uuid.uuid4())
    
    # Create note object
    note = {
        'id': note_id,
        'title': data.get('title', 'Untitled Note').strip(),
        'content': data.get('content', ''),
        'folder_id': data.get('folder_id'),
        'font': data.get('font', 'Arial'),
        'color_theme': data.get('color_theme', '#ffffff'),
        'page_style': page_style,
        'created_at': get_timestamp(),
        'updated_at': get_timestamp()
    }
    
    # Save note
    save_note(note)
    
    # Update folder note count if applicable
    if note['folder_id']:
        folders = load_folders()
        for folder in folders:
            if folder['id'] == note['folder_id']:
                folder['note_count'] = folder.get('note_count', 0) + 1
                break
        save_folders(folders)
    
    return jsonify(note), 201

@app.route('/api/notes/<note_id>', methods=['GET'])
def get_note(note_id):
    """Get a single note by ID"""
    note = load_note(note_id)
    if note is None:
        return jsonify({'error': 'Note not found'}), 404
    return jsonify(note)

@app.route('/api/notes/<note_id>', methods=['PUT'])
def update_note(note_id):
    """Update a note"""
    data = request.get_json()
    if not isinstance(data, dict):
        return jsonify({'error': 'Page data required'}), 400
    
    note = load_note(note_id)
    if note is None:
        return jsonify({'error': 'Note not found'}), 404
    if 'page_style' in data and (
        not isinstance(data['page_style'], str) or data['page_style'] not in PAGE_STYLES
    ):
        return jsonify({'error': 'Invalid page style'}), 400
    
    # Update fields
    if 'title' in data:
        note['title'] = data['title'].strip()
    if 'content' in data:
        note['content'] = data['content']
    if 'folder_id' in data:
        # Update folder counts if folder changed
        old_folder_id = note.get('folder_id')
        new_folder_id = data['folder_id']
        
        if old_folder_id != new_folder_id:
            folders = load_folders()
            
            # Decrement old folder count
            if old_folder_id:
                for folder in folders:
                    if folder['id'] == old_folder_id:
                        folder['note_count'] = max(0, folder.get('note_count', 1) - 1)
                        break
            
            # Increment new folder count
            if new_folder_id:
                for folder in folders:
                    if folder['id'] == new_folder_id:
                        folder['note_count'] = folder.get('note_count', 0) + 1
                        break
            
            save_folders(folders)
        
        note['folder_id'] = new_folder_id
    
    if 'font' in data:
        note['font'] = data['font']
    if 'color_theme' in data:
        note['color_theme'] = data['color_theme']
    if 'page_style' in data:
        note['page_style'] = data['page_style']
    
    note['updated_at'] = get_timestamp()
    
    # Save updated note
    save_note(note)
    
    return jsonify(note)

@app.route('/api/notes/<note_id>', methods=['DELETE'])
def delete_note(note_id):
    """Delete a note"""
    note = load_note(note_id)
    if note is None:
        return jsonify({'error': 'Note not found'}), 404
    
    # Update folder note count
    folder_id = note.get('folder_id')
    if folder_id:
        folders = load_folders()
        for folder in folders:
            if folder['id'] == folder_id:
                folder['note_count'] = max(0, folder.get('note_count', 1) - 1)
                break
        save_folders(folders)
    
    # Delete note file
    delete_note_file(note_id)
    
    return jsonify({'message': 'Note deleted', 'id': note_id})

@app.route('/api/notes/<note_id>/download', methods=['GET'])
def download_note(note_id):
    """Download a note as a PDF file."""
    note = load_note(note_id)
    if note is None:
        return jsonify({'error': 'Note not found'}), 404

    stored_style = note.get('page_style')
    page_style = stored_style if isinstance(stored_style, str) and stored_style in PAGE_STYLES else 'plain'
    
    # Create HTML content for download
    html_content = f"""
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{html.escape(str(note.get('title') or 'Untitled Page'))} - Techne Note</title>
    <style>
        @page {{ size: A4; margin: 20mm; }}
        body {{
            font-family: {note.get('font', 'Arial')}, sans-serif;
            max-width: 800px;
            margin: 40px auto;
            padding: 20px;
            line-height: 1.6;
            color: #333;
            background-color: #f9f9f9;
        }}
        .note-header {{
            border-bottom: 3px solid #ffb6c1;
            padding-bottom: 15px;
            margin-bottom: 30px;
        }}
        .note-title {{
            font-size: 28px;
            color: #8a2be2;
            margin: 0;
        }}
        .note-meta {{
            color: #9370db;
            font-size: 14px;
            margin-top: 5px;
        }}
        .note-content {{
            font-size: 16px;
        }}
        .note-content img {{
            max-width: 100%;
            height: auto;
            border-radius: 10px;
            box-shadow: 0 4px 15px rgba(139, 0, 139, 0.2);
        }}
        .note-content.ruled, .note-content.ruled-border {{
            background: repeating-linear-gradient(to bottom, transparent 0, transparent 30px, #d986a7 31px, #d986a7 32px);
        }}
        .note-content.dotted {{
            background: radial-gradient(#cf7198 1.4px, transparent 1.8px);
            background-size: 16px 16px;
        }}
        .note-content.grid {{
            background: repeating-linear-gradient(to bottom, transparent 0, transparent 30px, #d99ab9 31px, #d99ab9 32px), repeating-linear-gradient(to right, transparent 0, transparent 30px, #d99ab9 31px, #d99ab9 32px);
        }}
        {EDITOR_CONTENT_EXPORT_CSS}
        .note-content.bordered, .note-content.ruled-border {{
            border: 2px solid #ce7b9d;
            padding: 20px;
        }}
        .note-footer {{
            margin-top: 40px;
            padding-top: 15px;
            border-top: 1px solid #ffb6c1;
            color: #9370db;
            font-size: 12px;
            text-align: center;
        }}
    </style>
</head>
<body>
    <div class="note-header">
        <h1 class="note-title">{html.escape(str(note.get('title') or 'Untitled Page'))}</h1>
        <div class="note-meta">
            Created: {html.escape(str(note.get('created_at') or ''))} |
            Last Updated: {html.escape(str(note.get('updated_at') or ''))} |
            Exported from Techne ✨
        </div>
    </div>
    <div class="note-content {page_style}">
        {note['content']}
    </div>
    <div class="note-footer">
        <p>Note exported from Techne - The dreamy, glowy note-taking app 💫</p>
    </div>
</body>
</html>
    """

    safe_filename = re.sub(r'[^A-Za-z0-9._-]+', '_', str(note.get('title') or 'techne-page')).strip('._') or 'techne-page'
    return send_pdf_download(html_content, f'{safe_filename}.pdf')

@app.route('/api/books/<book_id>/download', methods=['GET'])
def download_book(book_id):
    """Download a book and its pages as one PDF document."""
    book = next((item for item in load_folders() if item.get('id') == book_id), None)
    if book is None:
        return jsonify({'error': 'Book not found'}), 404

    pages = []
    for filename in os.listdir(NOTES_DIR):
        if not filename.endswith('.json'):
            continue

        with open(os.path.join(NOTES_DIR, filename), 'r', encoding='utf-8') as note_file:
            page = json.load(note_file)
        if page.get('folder_id') == book_id or (book_id == 'uncategorized' and not page.get('folder_id')):
            pages.append(page)

    pages.sort(key=lambda page: (str(page.get('created_at') or ''), str(page.get('id') or '')))

    def embed_images(content):
        image_pattern = re.compile(r"""(?P<prefix>src\s*=\s*['"])/images/(?P<filename>[^/\\'"]+)(?P<quote>['"])""", re.IGNORECASE)

        def replace_image(match):
            filename = match.group('filename')
            if not re.fullmatch(r'[A-Za-z0-9_-]+\.(?:png|jpe?g|gif|webp)', filename, re.IGNORECASE):
                return match.group(0)

            image_path = os.path.join(IMAGES_DIR, filename)
            if not os.path.isfile(image_path):
                return match.group(0)

            with open(image_path, 'rb') as image_file:
                encoded_image = base64.b64encode(image_file.read()).decode('ascii')
            content_type = mimetypes.guess_type(image_path)[0] or 'application/octet-stream'
            return f"{match.group('prefix')}data:{content_type};base64,{encoded_image}{match.group('quote')}"

        return image_pattern.sub(replace_image, content or '')

    page_sections = []
    for page_number, page in enumerate(pages, start=1):
        title = html.escape(page.get('title') or f'Page {page_number}')
        updated_at = html.escape(str(page.get('updated_at') or ''))
        content = embed_images(page.get('content', ''))
        stored_style = page.get('page_style')
        page_style = stored_style if isinstance(stored_style, str) and stored_style in PAGE_STYLES else 'plain'
        page_sections.append(f"""
        <section class="book-page page-style-{page_style}">
            <header class="page-header">
                <span class="page-number">Page {page_number}</span>
                <h2>{title}</h2>
                <p>Last updated: {updated_at}</p>
            </header>
            <article class="page-content">{content or '<p></p>'}</article>
        </section>
        """)

    book_name = book.get('name') or 'Untitled Book'
    if book_id == 'uncategorized' and book_name == 'Uncategorized':
        book_name = 'Loose Pages'
    book_title = html.escape(book_name)
    if not page_sections:
        page_sections.append('<p class="empty-book">This book is waiting for its first page.</p>')

    document = f"""<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{book_title} - Techne Book</title>
    <style>
        @page {{ size: A4; margin: 20mm; }}
        body {{ max-width: 860px; margin: 0 auto; padding: 40px 24px; color: #38283d; background: #fff9fd; font: 18px/1.7 Georgia, serif; }}
        .book-cover {{ padding: 36px 0; border-bottom: 2px solid #f1b6d2; margin-bottom: 32px; }}
        h1 {{ color: #9c4c7e; font-size: 2.5rem; }}
        .book-page {{ padding: 24px 0 42px; border-bottom: 1px solid #ead8e4; page-break-after: always; break-after: page; }}
        .page-header {{ margin-bottom: 24px; }}
        .page-number {{ color: #a56d91; font-size: .85rem; letter-spacing: .08em; text-transform: uppercase; }}
        .page-header h2 {{ margin: 8px 0 0; color: #533a58; }}
        .page-header p {{ margin: 4px 0; color: #826f83; font-size: .8rem; }}
        .page-content img {{ max-width: 100%; height: auto; }}
        .page-style-ruled .page-content, .page-style-ruled-border .page-content {{ background: repeating-linear-gradient(to bottom, transparent 0, transparent 30px, #d986a7 31px, #d986a7 32px); }}
        .page-style-dotted .page-content {{ background: radial-gradient(#cf7198 1.4px, transparent 1.8px); background-size: 16px 16px; }}
        .page-style-grid .page-content {{ background: repeating-linear-gradient(to bottom, transparent 0, transparent 30px, #d99ab9 31px, #d99ab9 32px), repeating-linear-gradient(to right, transparent 0, transparent 30px, #d99ab9 31px, #d99ab9 32px); }}
        .page-style-bordered .page-content, .page-style-ruled-border .page-content {{ border: 2px solid #ce7b9d; padding: 20px; }}
        {EDITOR_CONTENT_EXPORT_CSS}
        .empty-book {{ color: #826f83; font-style: italic; }}
        @media print {{ body {{ max-width: none; padding: 0; }} }}
    </style>
</head>
<body>
    <header class="book-cover">
        <p>Techne | Your little book</p>
        <h1>{book_title}</h1>
        <p>{len(pages)} {'page' if len(pages) == 1 else 'pages'}</p>
    </header>
    {''.join(page_sections)}
</body>
</html>"""

    safe_filename = re.sub(r'[^A-Za-z0-9._-]+', '_', book_name).strip('._') or 'techne-book'
    return send_pdf_download(document, f'{safe_filename}.pdf')

# Image upload endpoint
@app.route('/api/images/upload', methods=['POST'])
def upload_image():
    """Upload an image and return its URL"""
    if 'image' not in request.files:
        return jsonify({'error': 'No image file provided'}), 400
    
    image_file = request.files['image']
    
    if image_file.filename == '':
        return jsonify({'error': 'No selected file'}), 400
    
    # Validate file type
    allowed_extensions = {'png', 'jpg', 'jpeg', 'gif', 'webp'}
    filename = image_file.filename
    file_ext = filename.rsplit('.', 1)[1].lower() if '.' in filename else ''
    
    if file_ext not in allowed_extensions:
        return jsonify({'error': 'File type not allowed. Use PNG, JPG, GIF, or WebP'}), 400
    
    # Generate unique filename
    unique_filename = f"{uuid.uuid4()}.{file_ext}"
    image_path = os.path.join(IMAGES_DIR, unique_filename)
    
    try:
        # Save the image
        image_file.save(image_path)
        
        # Optionally create thumbnail
        try:
            img = Image.open(image_path)
            # Resize if too large (max 800px width)
            if img.width > 800:
                ratio = 800 / img.width
                new_height = int(img.height * ratio)
                img = img.resize((800, new_height), Image.Resampling.LANCZOS)
                img.save(image_path)
        except Exception as e:
            print(f"Warning: Could not process image: {e}")
        
        # Return the URL
        image_url = f"/images/{unique_filename}"
        return jsonify({
            'success': True,
            'url': image_url,
            'filename': unique_filename
        })
    except Exception as e:
        print(f"Error saving image: {e}")
        return jsonify({'error': 'Failed to save image'}), 500

# Serve images
@app.route('/images/<filename>')
def serve_image(filename):
    """Serve uploaded images"""
    # Security check
    if '..' in filename or filename.startswith('/'):
        abort(404)
    
    image_path = os.path.join(IMAGES_DIR, filename)
    if not os.path.exists(image_path):
        abort(404)
    
    return send_from_directory(IMAGES_DIR, filename)

# Delete image endpoint
@app.route('/api/images/<filename>', methods=['DELETE'])
def delete_image(filename):
    """Delete an uploaded image"""
    # Security check
    if '..' in filename or filename.startswith('/'):
        return jsonify({'error': 'Invalid filename'}), 400
    
    image_path = os.path.join(IMAGES_DIR, filename)
    
    if not os.path.exists(image_path):
        return jsonify({'error': 'Image not found'}), 404
    
    try:
        os.remove(image_path)
        return jsonify({'success': True, 'message': 'Image deleted'})
    except Exception as e:
        print(f"Error deleting image: {e}")
        return jsonify({'error': 'Failed to delete image'}), 500

# Initialize with a default folder if none exist
def initialize_default_data():
    """Initialize with default data if empty"""
    folders = load_folders()
    if not folders:
        # Create a default "Uncategorized" folder
        default_folder = {
            'id': 'uncategorized',
            'name': 'Uncategorized',
            'color': '#6b7280',
            'created_at': get_timestamp(),
            'note_count': 0
        }
        folders.append(default_folder)
        save_folders(folders)
        print("Created default 'Uncategorized' folder")

# Run initialization on import
if __name__ == '__main__':
    initialize_default_data()
    app.run(debug=True, port=5000)
else:
    # For production/import, initialize once
    initialize_default_data()