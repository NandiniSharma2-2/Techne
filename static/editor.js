/*
 * Techne Editor - Quill.js integration with girly, glowy, dreamy features
 * Image upload, emoji picker, text-to-speech, and rich text editing
 */

let quill = null;
let tts = window.speechSynthesis;
let currentVoice = null;
let isSpeaking = false;
let imageInsertionRange = null;
let lastUserSelection = null;

// Emoji categories for picker
const EMOJI_CATEGORIES = {
    smileys: ['😊', '😍', '😎', '🥰', '😘', '🤗', '😇', '🤩', '😋', '😜', '🤪', '😝', '🤑', '🤠', '🤡', '💩', '👻', '💀'],
    hearts: ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔', '❣️', '💕', '💞', '💓', '💗', '💖', '💘', '💝'],
    stars: ['✨', '⭐', '🌟', '💫', '🎇', '🎆', '🌠', '☀️', '🌤️', '🌈', '☁️', '⚡', '🔥', '💥', '❄️', '🌊', '🌸'],
    objects: ['📝', '📚', '🎨', '🎭', '🎪', '🎤', '🎧', '🎼', '🎹', '🎸', '🎺', '🎻', '🥁', '🎮', '🎲', '🧩', '🎯'],
    symbols: ['💡', '🔑', '💎', '💍', '👑', '🎀', '🎁', '🎈', '🎉', '🎊', '🏆', '🏅', '🎖️', '🥇', '🥈', '🥉', '🏵️'],
    nature: ['🌹', '🌺', '🌸', '🌼', '🌻', '🌷', '💐', '🌱', '🌲', '🌳', '🌴', '🌵', '🌾', '🌿', '☘️', '🍀', '🍁'],
    food: ['🍎', '🍓', '🍇', '🍉', '🍌', '🍒', '🍑', '🥭', '🍍', '🥝', '🥥', '🍦', '🍩', '🍪', '🎂', '🍰', '🧁'],
    animals: ['🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐨', '🦁', '🐯', '🦄', '🦋', '🐞', '🐝', '🐬', '🐳']
};

const STICKY_NOTE_TEMPLATES = {
    cute: { icon: '♡', title: 'Sweet Reminder', text: 'Write an important point here...' },
    vampire: { icon: '🦇', title: 'Midnight Memo', text: 'Keep this important thought close...' },
    planet: { icon: '🪐', title: 'Orbit Note', text: 'A thought worth keeping in your orbit...' },
    sunny: { icon: '☀️', title: 'Sunshine Point', text: 'Add a bright little reminder here...' }
};

function registerStickyNoteFormat() {
    const Parchment = Quill.import('parchment');
    const stickyNoteFormat = new Parchment.Attributor.Class(
        'sticky-note',
        'sticky-note',
        { scope: Parchment.Scope.BLOCK, whitelist: Object.keys(STICKY_NOTE_TEMPLATES) }
    );
    const imageFloatFormat = new Parchment.Attributor.Class(
        'image-float',
        'image-float',
        { scope: Parchment.Scope.INLINE, whitelist: ['left', 'right'] }
    );
    const stickyWidthFormat = new Parchment.Attributor.Style(
        'sticky-width',
        'width',
        { scope: Parchment.Scope.BLOCK }
    );
    const stickyHeightFormat = new Parchment.Attributor.Style(
        'sticky-height',
        'height',
        { scope: Parchment.Scope.BLOCK }
    );
    const stickyPositionFormat = new Parchment.Attributor.Class(
        'sticky-position',
        'sticky-position',
        { scope: Parchment.Scope.BLOCK, whitelist: ['free'] }
    );
    const stickyTransformFormat = new Parchment.Attributor.Style(
        'sticky-transform',
        'transform',
        { scope: Parchment.Scope.BLOCK }
    );
    const imagePositionFormat = new Parchment.Attributor.Class(
        'image-position',
        'image-position',
        { scope: Parchment.Scope.INLINE, whitelist: ['free'] }
    );
    const imageXFormat = new Parchment.Attributor.Style(
        'image-x',
        'left',
        { scope: Parchment.Scope.INLINE }
    );
    const imageYFormat = new Parchment.Attributor.Style(
        'image-y',
        'top',
        { scope: Parchment.Scope.INLINE }
    );
    stickyWidthFormat.canAdd = (_node, value) =>
        /^\d+(?:\.\d+)?px$/.test(value) && Number.parseFloat(value) >= 180 && Number.parseFloat(value) <= 1600;
    stickyHeightFormat.canAdd = (_node, value) =>
        /^\d+(?:\.\d+)?px$/.test(value) && Number.parseFloat(value) >= 80 && Number.parseFloat(value) <= 800;
    [imageXFormat, imageYFormat].forEach(format => {
        format.canAdd = (_node, value) =>
            /^\d+(?:\.\d+)?px$/.test(value) && Number.parseFloat(value) <= 50000;
    });
    stickyTransformFormat.canAdd = (_node, value) =>
        /^translate\(\d+(?:\.\d+)?px,\s*\d+(?:\.\d+)?px\)$/.test(value);

    Quill.register(stickyNoteFormat, true);
    Quill.register(imageFloatFormat, true);
    Quill.register(stickyWidthFormat, true);
    Quill.register(stickyHeightFormat, true);
    Quill.register(stickyPositionFormat, true);
    Quill.register(stickyTransformFormat, true);
    Quill.register(imagePositionFormat, true);
    Quill.register(imageXFormat, true);
    Quill.register(imageYFormat, true);
}

function setQuillEditorEnabled(enabled) {
    if (quill) quill.enable(Boolean(enabled));
}

// Initialize Quill.js editor
function initializeQuillEditor() {
    const toolbarOptions = [
        // Keep one typeface throughout the app while preserving size controls.
        [{ 'size': [] }],
        
        // Text formatting
        ['bold', 'italic', 'underline', 'strike'],
        
        // Colors
        [{ 'color': [] }, { 'background': [] }],
        
        // Alignment
        [{ 'align': [] }],
        
        // Lists
        [{ 'list': 'ordered' }, { 'list': 'bullet' }],
        
        // Headers
        [{ 'header': [1, 2, 3, false] }],
        
        // Image upload
        ['image', 'emoji'],
        
        // Clean formatting
        ['clean']
    ];

    registerStickyNoteFormat();

    // Initialize Quill
    quill = new Quill('#quill-editor', {
        theme: 'snow',
        modules: {
            toolbar: {
                container: toolbarOptions,
                handlers: {
                    'image': imageHandler,
                    'emoji': emojiHandler
                }
            }
        },
        placeholder: 'Start writing on this page... ✨ Add images, colors, and emojis! 🌈',
        scrollingContainer: '#quill-editor'
    });
    quill.enable(Boolean(state.currentNote));
    window.setEditorEnabled = setQuillEditorEnabled;

    // Add custom styling to Quill
    styleQuillEditor();
    initializeImageResizing();
    
    // Set up Quill event listeners
    quill.on('text-change', function(delta, oldDelta, source) {
        if (source === 'user') {
            onEditorChange();
        }
    });
    
    // Listen for selection changes to show formatting
    quill.on('selection-change', function(range, oldRange, source) {
        if (range && source === 'user') {
            lastUserSelection = { index: range.index, length: range.length };
        }
        updateFormattingUI();
    });
    
    if (state.currentNote) hideEditorEmptyState();
    else showEditorEmptyState();
}

// Style Quill editor to match girly theme
function styleQuillEditor() {
    const quillToolbar = document.querySelector('.ql-toolbar');
    const quillContainer = document.querySelector('.ql-container');
    const quillEditor = document.querySelector('#quill-editor .ql-editor');
    
    if (quillToolbar) {
        quillToolbar.style.backgroundColor = 'rgba(35, 20, 35, 0.96)';
        quillToolbar.style.backdropFilter = 'blur(10px)';
        quillToolbar.style.borderBottom = '1px solid rgba(255, 105, 180, 0.3)';
        quillToolbar.style.borderRadius = '1.5rem 1.5rem 0 0';
        
        // Style toolbar buttons
        const toolbarButtons = quillToolbar.querySelectorAll('.ql-formats button');
        toolbarButtons.forEach(btn => {
            btn.style.borderRadius = '0.5rem';
            btn.style.border = '1px solid rgba(255, 182, 193, 0.3)';
            btn.style.transition = 'all 200ms ease';
            btn.style.color = '#8A2BE2';
            btn.addEventListener('mouseenter', function() {
                this.style.backgroundColor = 'rgba(255, 182, 193, 0.15)';
                this.style.borderColor = '#FF69B4';
                this.style.transform = 'translateY(-2px)';
            });
            btn.addEventListener('mouseleave', function() {
                this.style.backgroundColor = '';
                this.style.borderColor = 'rgba(255, 182, 193, 0.3)';
                this.style.transform = '';
            });
        });
        
        // Style dropdowns
        const dropdowns = quillToolbar.querySelectorAll('.ql-picker');
        dropdowns.forEach(dropdown => {
            dropdown.style.borderRadius = '0.5rem';
            dropdown.style.border = '1px solid rgba(255, 182, 193, 0.3)';
        });
    }
    
    if (quillContainer) {
        quillContainer.style.border = 'none';
        quillContainer.style.borderRadius = '0 0 1.5rem 1.5rem';
    }
    
    if (quillEditor) {
        quillEditor.style.fontFamily = "'Cormorant Garamond', Georgia, serif";
        quillEditor.style.fontSize = '16px';
        quillEditor.style.lineHeight = '1.6';
        quillEditor.style.minHeight = '300px';
        quillEditor.style.color = '#ffeaf4';
        quillEditor.style.padding = '24px';
    }
}

// Image upload handler for Quill
function imageHandler() {
    const modal = document.getElementById('image-upload-modal');
    const modalOverlay = document.getElementById('modal-overlay');
    const uploadArea = document.getElementById('upload-area');
    const imageInput = document.getElementById('image-file-input');
    const uploadBtn = document.getElementById('upload-btn');
    const progressDiv = document.getElementById('upload-progress');
    const progressFill = document.getElementById('progress-fill');
    const uploadStatus = document.getElementById('upload-status');

    const selection = quill.getSelection();
    imageInsertionRange = selection
        ? { index: selection.index, length: selection.length }
        : { index: quill.getLength() - 1, length: 0 };

    progressDiv.style.display = 'none';
    progressFill.style.width = '0%';
    progressFill.style.backgroundColor = '';
    uploadStatus.textContent = 'Uploading...';
    imageInput.value = '';

    uploadArea.ondragover = function(event) {
        event.preventDefault();
        uploadArea.classList.add('is-dragging');
    };

    uploadArea.ondragleave = function() {
        uploadArea.classList.remove('is-dragging');
    };

    uploadArea.ondrop = function(event) {
        event.preventDefault();
        uploadArea.classList.remove('is-dragging');
        if (event.dataTransfer.files.length > 0) {
            handleImageUpload(event.dataTransfer.files[0]);
        }
    };

    uploadArea.onclick = function(event) {
        if (event.target !== imageInput) {
            imageInput.click();
        }
    };

    imageInput.onchange = function() {
        if (this.files.length > 0) {
            handleImageUpload(this.files[0]);
        }
    };

    uploadBtn.onclick = function() {
        imageInput.click();
    };

    modal.style.display = 'block';
    modalOverlay.style.display = 'block';

    function handleImageUpload(file) {
        if (!file.type.startsWith('image/')) {
            showNotification('Please select an image file', 'error');
            return;
        }

        progressDiv.style.display = 'block';
        progressFill.style.width = '0%';
        progressFill.style.backgroundColor = '';
        uploadStatus.textContent = 'Sending your image...';

        const formData = new FormData();
        formData.append('image', file);

        fetch('/api/images/upload', {
            method: 'POST',
            body: formData
        })
        .then(async response => {
            const data = await response.json();
            if (!response.ok || !data.success || !data.url) {
                throw new Error(data.error || 'Upload failed');
            }
            return data;
        })
        .then(data => {
            const maxIndex = Math.max(0, quill.getLength() - 1);
            const index = Math.max(0, Math.min(imageInsertionRange.index, maxIndex));
            quill.insertEmbed(index, 'image', data.url, 'user');
            quill.formatText(index, 1, 'image-float', 'left', 'user');
            quill.setSelection(index + 1, 0, 'silent');
            quill.focus();
            imageInsertionRange = null;

            progressFill.style.width = '100%';
            uploadStatus.textContent = 'Image ready~';
            modal.style.display = 'none';
            modalOverlay.style.display = 'none';
            showNotification('A lovely image joined your note! 🖼️✨', 'success');
        })
        .catch(error => {
            console.error('Upload error:', error);
            uploadStatus.textContent = error.message || 'Upload failed';
            progressFill.style.backgroundColor = '#FF69B4';
            showNotification(error.message || 'Upload failed. Please try again.', 'error');
        });
    }
}

function initializeImageResizing() {
    const editorPanel = document.querySelector('.editor-panel');
    const editorRoot = quill.root;
    const handle = document.createElement('button');
    const alignmentToolbar = document.createElement('div');
    let selectedImage = null;
    let resizeStart = null;
    let movingImage = null;
    let pointerMove = null;

    handle.type = 'button';
    handle.className = 'image-resize-handle';
    handle.textContent = '↘';
    handle.title = 'Drag to resize image';
    handle.setAttribute('aria-label', 'Drag to resize selected image');
    editorPanel.appendChild(handle);

    alignmentToolbar.className = 'image-align-toolbar';
    alignmentToolbar.setAttribute('role', 'toolbar');
    alignmentToolbar.setAttribute('aria-label', 'Image position controls');
    alignmentToolbar.innerHTML = `
        <button class="image-move-grip" type="button" draggable="false" title="Drag to move image" aria-label="Drag to move image">
            <i class="fas fa-arrows-up-down-left-right" aria-hidden="true"></i>
        </button>
        <span class="image-align-separator" aria-hidden="true"></span>
        <button type="button" data-align="left" title="Align image left" aria-label="Align image left"><i class="fas fa-align-left" aria-hidden="true"></i></button>
        <button type="button" data-align="center" title="Center image" aria-label="Center image"><i class="fas fa-align-center" aria-hidden="true"></i></button>
        <button type="button" data-align="right" title="Align image right" aria-label="Align image right"><i class="fas fa-align-right" aria-hidden="true"></i></button>
        <span class="image-align-separator" aria-hidden="true"></span>
        <button type="button" data-wrap="left" title="Wrap text beside the image, on its right" aria-label="Wrap text beside the image on its right" aria-pressed="false"><i class="fas fa-align-left" aria-hidden="true"></i></button>
        <button type="button" data-wrap="right" title="Wrap text beside the image, on its left" aria-label="Wrap text beside the image on its left" aria-pressed="false"><i class="fas fa-align-right" aria-hidden="true"></i></button>
        <button type="button" data-wrap="none" title="Stop wrapping text around the image" aria-label="Stop wrapping text around the image" aria-pressed="true"><i class="fas fa-ban" aria-hidden="true"></i></button>
        <span class="image-align-separator" aria-hidden="true"></span>
        <button class="image-delete-button" type="button" data-delete-image title="Delete image" aria-label="Delete selected image"><i class="fas fa-trash" aria-hidden="true"></i></button>
    `;
    editorPanel.appendChild(alignmentToolbar);

    const stickyResizeHandle = document.createElement('button');
    const stickyMoveHandle = document.createElement('button');
    const stickyDeleteHandle = document.createElement('button');
    let selectedStickyNote = null;
    let stickyResizeStart = null;
    let movingStickyNote = null;
    let stickyPointerMove = null;

    stickyResizeHandle.type = 'button';
    stickyResizeHandle.className = 'sticky-resize-handle';
    stickyResizeHandle.textContent = '↘';
    stickyResizeHandle.title = 'Drag to resize sticky note';
    stickyResizeHandle.setAttribute('aria-label', 'Drag to resize selected sticky note');
    editorPanel.appendChild(stickyResizeHandle);

    stickyMoveHandle.type = 'button';
    stickyMoveHandle.className = 'sticky-move-handle';
    stickyMoveHandle.innerHTML = '<i class="fas fa-arrows-up-down-left-right" aria-hidden="true"></i>';
    stickyMoveHandle.title = 'Drag to move sticky note';
    stickyMoveHandle.setAttribute('aria-label', 'Drag to move selected sticky note');
    editorPanel.appendChild(stickyMoveHandle);

    stickyDeleteHandle.type = 'button';
    stickyDeleteHandle.className = 'sticky-delete-handle';
    stickyDeleteHandle.innerHTML = '<i class="fas fa-trash" aria-hidden="true"></i>';
    stickyDeleteHandle.title = 'Delete sticky note';
    stickyDeleteHandle.setAttribute('aria-label', 'Delete selected sticky note');
    editorPanel.appendChild(stickyDeleteHandle);

    function hideHandle() {
        if (selectedImage) {
            selectedImage.classList.remove('ql-image-selected');
        }
        selectedImage = null;
        handle.classList.remove('is-visible');
        alignmentToolbar.classList.remove('is-visible');
    }

    function hideStickyResizeHandle() {
        if (selectedStickyNote) {
            selectedStickyNote.classList.remove('sticky-note-selected');
        }
        selectedStickyNote = null;
        stickyResizeHandle.classList.remove('is-visible');
        stickyMoveHandle.classList.remove('is-visible');
        stickyDeleteHandle.classList.remove('is-visible');
    }

    function updateImageToolbarState() {
        if (!selectedImage) return;
        const blot = Quill.find(selectedImage);
        const imageIndex = blot ? quill.getIndex(blot) : -1;
        const formats = imageIndex >= 0 ? quill.getFormat(imageIndex, 1) : {};
        const activeAlignment = formats.align || 'left';
        const activeWrap = formats['image-float'] || 'none';

        alignmentToolbar.querySelectorAll('button[data-align]').forEach(button => {
            button.setAttribute('aria-pressed', String(button.dataset.align === activeAlignment));
        });
        alignmentToolbar.querySelectorAll('button[data-wrap]').forEach(button => {
            button.setAttribute('aria-pressed', String(button.dataset.wrap === activeWrap));
        });
    }

    function positionHandle() {
        if (!selectedImage || !selectedImage.isConnected) {
            hideHandle();
            return;
        }

        const imageRect = selectedImage.getBoundingClientRect();
        const panelRect = editorPanel.getBoundingClientRect();
        handle.style.left = `${imageRect.right - panelRect.left - 10}px`;
        handle.style.top = `${imageRect.bottom - panelRect.top - 10}px`;
        alignmentToolbar.classList.add('is-visible');
        const toolbarRect = alignmentToolbar.getBoundingClientRect();
        const left = Math.max(
            8,
            Math.min(
                panelRect.width - toolbarRect.width - 8,
                imageRect.left - panelRect.left + (imageRect.width - toolbarRect.width) / 2
            )
        );
        const top = imageRect.top - panelRect.top - toolbarRect.height - 8;
        alignmentToolbar.style.left = `${left}px`;
        alignmentToolbar.style.top = `${Math.max(8, top)}px`;
        handle.classList.add('is-visible');
        updateImageToolbarState();
    }

    function positionStickyResizeHandle() {
        if (!selectedStickyNote || !selectedStickyNote.isConnected) {
            hideStickyResizeHandle();
            return;
        }

        const noteRect = selectedStickyNote.getBoundingClientRect();
        const panelRect = editorPanel.getBoundingClientRect();
        stickyResizeHandle.style.left = `${noteRect.right - panelRect.left - 10}px`;
        stickyResizeHandle.style.top = `${noteRect.bottom - panelRect.top - 10}px`;
        stickyResizeHandle.classList.add('is-visible');
        stickyMoveHandle.style.left = `${Math.max(8, noteRect.left - panelRect.left - 10)}px`;
        stickyMoveHandle.style.top = `${Math.max(8, noteRect.top - panelRect.top - 10)}px`;
        stickyMoveHandle.classList.add('is-visible');
        stickyDeleteHandle.style.left = `${Math.max(8, noteRect.right - panelRect.left - 16)}px`;
        stickyDeleteHandle.style.top = `${Math.max(8, noteRect.top - panelRect.top - 10)}px`;
        stickyDeleteHandle.classList.add('is-visible');
    }

    function getEditorPosition(element) {
        const rect = element.getBoundingClientRect();
        const rootRect = editorRoot.getBoundingClientRect();
        return {
            left: rect.left - rootRect.left + editorRoot.scrollLeft - editorRoot.clientLeft,
            top: rect.top - rootRect.top + editorRoot.scrollTop - editorRoot.clientTop
        };
    }

    function clampEditorPosition(element, left, top) {
        return {
            left: Math.max(0, Math.min(editorRoot.clientWidth - element.offsetWidth, left)),
            top: Math.max(
                0,
                Math.min(
                    Math.max(editorRoot.clientHeight, editorRoot.scrollHeight) - element.offsetHeight,
                    top
                )
            )
        };
    }

    function startFloatingMove(element, positionClass, event) {
        const position = getEditorPosition(element);
        return {
            element,
            positionClass,
            startX: event.clientX,
            startY: event.clientY,
            scrollLeft: editorRoot.scrollLeft,
            scrollTop: editorRoot.scrollTop,
            left: position.left,
            top: position.top,
            currentLeft: position.left,
            currentTop: position.top,
            originalTransform: element.style.transform
        };
    }

    function updateFloatingMove(moving, event) {
        const position = clampEditorPosition(
            moving.element,
            moving.left + event.clientX - moving.startX + editorRoot.scrollLeft - moving.scrollLeft,
            moving.top + event.clientY - moving.startY + editorRoot.scrollTop - moving.scrollTop
        );
        moving.currentLeft = position.left;
        moving.currentTop = position.top;
        const isPositionedStickyNote = moving.positionClass === 'sticky-position-free' &&
            moving.element.classList.contains(moving.positionClass);
        const translateX = isPositionedStickyNote ? position.left : position.left - moving.left;
        const translateY = isPositionedStickyNote ? position.top : position.top - moving.top;
        moving.element.style.transform =
            `translate(${translateX}px, ${translateY}px)`;
        return position;
    }

    function applyFloatingPosition(moving, formatNames, format, extraFormats = {}) {
        const left = Math.round(moving.currentLeft);
        const top = Math.round(moving.currentTop);
        const { element } = moving;
        element.classList.add(moving.positionClass);
        element.style.left = `${left}px`;
        element.style.top = `${top}px`;
        element.style.transform = moving.originalTransform;
        format({
            ...extraFormats,
            [formatNames.position]: 'free',
            ...(formatNames.transform
                ? { [formatNames.transform]: `translate(${left}px, ${top}px)` }
                : {
                    [formatNames.x]: `${left}px`,
                    [formatNames.y]: `${top}px`
                })
        });
        if (formatNames.transform) {
            element.style.removeProperty('left');
            element.style.removeProperty('top');
            moving.originalTransform = element.style.transform;
        } else if (formatNames.position === 'image-position') {
            const positionElement = element.parentElement;
            if (positionElement && positionElement.tagName === 'SPAN' &&
                positionElement.classList.contains(moving.positionClass)) {
                element.classList.remove(moving.positionClass);
                element.style.removeProperty('left');
                element.style.removeProperty('top');
            }
        }
    }

    function beginStickyNoteMove(note, event) {
        const blot = Quill.find(note);
        if (!blot) return false;

        movingStickyNote = startFloatingMove(note, 'sticky-position-free', event);
        note.classList.add('is-moving');
        stickyMoveHandle.classList.add('is-moving');
        stickyResizeHandle.classList.add('is-moving');
        stickyDeleteHandle.classList.add('is-moving');
        return true;
    }

    function clearMovingStickyNote() {
        if (movingStickyNote) {
            movingStickyNote.element.style.transform = movingStickyNote.originalTransform;
            movingStickyNote.element.classList.remove('is-moving');
        }
        stickyMoveHandle.classList.remove('is-moving');
        stickyResizeHandle.classList.remove('is-moving');
        stickyDeleteHandle.classList.remove('is-moving');
        movingStickyNote = null;
    }

    function commitStickyNoteMove(event) {
        if (!movingStickyNote) return;

        const moving = movingStickyNote;
        updateFloatingMove(moving, event);
        const blot = Quill.find(moving.element);
        if (!blot) {
            clearMovingStickyNote();
            return;
        }

        const index = quill.getIndex(blot);
        applyFloatingPosition(
            moving,
            { position: 'sticky-position', transform: 'sticky-transform' },
            formats => quill.formatLine(index, 1, formats, 'user')
        );
        clearMovingStickyNote();
        positionStickyResizeHandle();
        quill.focus();
    }

    function beginImageMove(image, event) {
        if (!Quill.find(image)) return false;

        if (selectedImage && selectedImage !== image) {
            selectedImage.classList.remove('ql-image-selected');
        }
        selectedImage = image;
        selectedImage.draggable = false;
        selectedImage.classList.add('ql-image-selected');
        movingImage = startFloatingMove(image, 'image-position-free', event);
        positionHandle();
        alignmentToolbar.classList.add('is-moving');
        handle.classList.add('is-moving');
        image.classList.add('is-moving');
        return true;
    }

    function startPointerMove(image, event) {
        if (event.button !== 0) return;
        pointerMove = {
            image,
            pointerId: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            dragging: false
        };
    }

    function clearMovingImage() {
        if (movingImage) {
            movingImage.element.style.transform = movingImage.originalTransform;
            movingImage.element.classList.remove('is-moving');
        }
        alignmentToolbar.classList.remove('is-moving');
        handle.classList.remove('is-moving');
        movingImage = null;
    }

    function commitImageMove(event) {
        if (!movingImage) return;

        const moving = movingImage;
        updateFloatingMove(moving, event);
        const blot = Quill.find(moving.element);
        if (!blot) {
            clearMovingImage();
            return;
        }

        const imageIndex = quill.getIndex(blot);
        applyFloatingPosition(
            moving,
            { position: 'image-position', x: 'image-x', y: 'image-y' },
            formats => quill.formatText(imageIndex, 1, formats, 'user'),
            { 'image-float': false }
        );
        clearMovingImage();
        positionHandle();
        quill.focus();
    }

    function deleteSelectedImage() {
        if (!selectedImage) return;
        const blot = Quill.find(selectedImage);
        if (!blot) {
            hideHandle();
            return;
        }

        const index = quill.getIndex(blot);
        quill.deleteText(index, 1, 'user');
        quill.setSelection(Math.min(index, quill.getLength() - 1), 0, 'silent');
        hideHandle();
        quill.focus();
    }

    function deleteSelectedStickyNote() {
        if (!selectedStickyNote) return;
        const blot = Quill.find(selectedStickyNote);
        if (!blot) {
            hideStickyResizeHandle();
            return;
        }

        const index = quill.getIndex(blot);
        const [line] = quill.getLine(index);
        if (!line) return;
        quill.deleteText(index, line.length(), 'user');
        quill.setSelection(Math.min(index, quill.getLength() - 1), 0, 'silent');
        hideStickyResizeHandle();
        quill.focus();
    }

    editorRoot.addEventListener('click', event => {
        const image = event.target.closest('img');
        if (!image) {
            hideHandle();
            return;
        }

        if (selectedImage) {
            selectedImage.classList.remove('ql-image-selected');
        }
        selectedImage = image;
        selectedImage.draggable = false;
        selectedImage.title = 'Drag to move this image anywhere on the page, or use the floating controls to align it.';
        selectedImage.classList.add('ql-image-selected');
        positionHandle();
    });

    editorRoot.addEventListener('click', event => {
        const stickyNote = event.target.closest(
            'p.sticky-note-cute, p.sticky-note-vampire, p.sticky-note-planet, p.sticky-note-sunny'
        );
        if (!stickyNote) {
            hideStickyResizeHandle();
            return;
        }

        if (selectedStickyNote && selectedStickyNote !== stickyNote) {
            selectedStickyNote.classList.remove('sticky-note-selected');
        }
        selectedStickyNote = stickyNote;
        selectedStickyNote.classList.add('sticky-note-selected');
        positionStickyResizeHandle();
    });

    editorRoot.addEventListener('pointerdown', event => {
        const image = event.target.closest('img');
        if (image) {
            image.draggable = false;
            startPointerMove(image, event);
        }
    });

    alignmentToolbar.addEventListener('pointerdown', event => {
        if (event.target.closest('.image-move-grip') && selectedImage) {
            event.preventDefault();
            startPointerMove(selectedImage, event);
        } else if (event.target.closest('button[data-align], button[data-wrap]')) {
            event.preventDefault();
        }
    });

    document.addEventListener('pointermove', event => {
        if (!pointerMove || event.pointerId !== pointerMove.pointerId) return;

        if (!pointerMove.dragging) {
            const distance = Math.hypot(
                event.clientX - pointerMove.startX,
                event.clientY - pointerMove.startY
            );
            if (distance < 5) return;
            pointerMove.dragging = beginImageMove(pointerMove.image, event);
        }

        if (pointerMove.dragging) {
            updateFloatingMove(movingImage, event);
            event.preventDefault();
        }
    });

    document.addEventListener('pointerup', event => {
        if (!pointerMove || event.pointerId !== pointerMove.pointerId) return;
        const didDrag = pointerMove.dragging;
        pointerMove = null;
        if (didDrag) commitImageMove(event);
        else clearMovingImage();
    });

    document.addEventListener('pointercancel', event => {
        if (!pointerMove || event.pointerId !== pointerMove.pointerId) return;
        pointerMove = null;
        clearMovingImage();
        positionHandle();
    });

    alignmentToolbar.addEventListener('click', event => {
        if (event.target.closest('button[data-delete-image]')) {
            deleteSelectedImage();
            return;
        }
        const button = event.target.closest('button[data-align], button[data-wrap]');
        if (!button || !selectedImage) return;

        const blot = Quill.find(selectedImage);
        if (!blot) return;

        const imageIndex = quill.getIndex(blot);
        if (button.dataset.align) {
            quill.formatText(imageIndex, 1, 'image-float', false, 'user');
            const align = button.dataset.align;
            quill.formatLine(imageIndex, 1, 'align', align === 'left' ? false : align, 'user');
        } else {
            quill.formatLine(imageIndex, 1, 'align', false, 'user');
            quill.formatText(
                imageIndex,
                1,
                'image-float',
                button.dataset.wrap === 'none' ? false : button.dataset.wrap,
                'user'
            );
        }
        quill.setSelection(imageIndex, 0, 'silent');
        quill.focus();
        positionHandle();
    });

    editorRoot.addEventListener('scroll', positionHandle);
    editorRoot.addEventListener('scroll', positionStickyResizeHandle);
    window.addEventListener('resize', positionHandle);
    window.addEventListener('resize', positionStickyResizeHandle);
    quill.on('text-change', () => {
        if (selectedImage) {
            if (selectedImage.isConnected) positionHandle();
            else hideHandle();
        }
        if (selectedStickyNote) {
            if (selectedStickyNote.isConnected) positionStickyResizeHandle();
            else hideStickyResizeHandle();
        }
    });
    document.addEventListener('pointerdown', event => {
        if (!editorPanel.contains(event.target)) {
            hideHandle();
            hideStickyResizeHandle();
        }
    });

    handle.addEventListener('pointerdown', event => {
        if (!selectedImage) return;
        event.preventDefault();
        event.stopPropagation();
        resizeStart = {
            x: event.clientX,
            width: selectedImage.getBoundingClientRect().width,
            changed: false
        };
        handle.setPointerCapture(event.pointerId);
    });

    handle.addEventListener('pointermove', event => {
        if (!selectedImage || !resizeStart) return;

        const maxWidth = Math.max(80, editorRoot.clientWidth - 48);
        const nextWidth = Math.max(
            80,
            Math.min(maxWidth, resizeStart.width + event.clientX - resizeStart.x)
        );
        selectedImage.setAttribute('width', String(Math.round(nextWidth)));
        selectedImage.removeAttribute('height');
        resizeStart.changed = true;
        positionHandle();
    });

    handle.addEventListener('pointerup', () => {
        if (!resizeStart) return;
        const changed = resizeStart.changed;
        resizeStart = null;

        if (changed) {
            quill.update('user');
            if (state.currentNote && !state.unsavedChanges) {
                onQuillEditorChange();
            }
        }
    });

    stickyResizeHandle.addEventListener('pointerdown', event => {
        if (!selectedStickyNote) return;
        event.preventDefault();
        event.stopPropagation();
        const noteRect = selectedStickyNote.getBoundingClientRect();
        stickyResizeStart = {
            pointerId: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            width: noteRect.width,
            height: noteRect.height,
            changed: false
        };
        stickyResizeHandle.setPointerCapture(event.pointerId);
    });

    stickyResizeHandle.addEventListener('pointermove', event => {
        if (!selectedStickyNote || !stickyResizeStart || event.pointerId !== stickyResizeStart.pointerId) return;

        const maxWidth = Math.max(180, editorRoot.clientWidth - 48);
        const width = Math.max(
            180,
            Math.min(maxWidth, stickyResizeStart.width + event.clientX - stickyResizeStart.x)
        );
        const height = Math.max(
            80,
            Math.min(800, stickyResizeStart.height + event.clientY - stickyResizeStart.y)
        );
        selectedStickyNote.style.width = `${Math.round(width)}px`;
        selectedStickyNote.style.height = `${Math.round(height)}px`;
        stickyResizeStart.changed = true;
        positionStickyResizeHandle();
        event.preventDefault();
    });

    stickyResizeHandle.addEventListener('pointerup', event => {
        if (!stickyResizeStart || event.pointerId !== stickyResizeStart.pointerId) return;
        const changed = stickyResizeStart.changed;
        stickyResizeStart = null;
        if (!changed || !selectedStickyNote || !selectedStickyNote.isConnected) return;

        const blot = Quill.find(selectedStickyNote);
        if (!blot) return;
        const noteIndex = quill.getIndex(blot);
        const noteRect = selectedStickyNote.getBoundingClientRect();
        quill.formatLine(noteIndex, 1, 'sticky-width', `${Math.round(noteRect.width)}px`, 'user');
        quill.formatLine(noteIndex, 1, 'sticky-height', `${Math.round(noteRect.height)}px`, 'user');
        positionStickyResizeHandle();
    });

    stickyMoveHandle.addEventListener('pointerdown', event => {
        if (!selectedStickyNote || event.button !== 0) return;
        event.preventDefault();
        event.stopPropagation();
        stickyPointerMove = {
            note: selectedStickyNote,
            pointerId: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            dragging: false
        };
        stickyMoveHandle.setPointerCapture(event.pointerId);
    });

    document.addEventListener('pointermove', event => {
        if (!stickyPointerMove || event.pointerId !== stickyPointerMove.pointerId) return;

        if (!stickyPointerMove.dragging) {
            const distance = Math.hypot(
                event.clientX - stickyPointerMove.startX,
                event.clientY - stickyPointerMove.startY
            );
            if (distance < 5) return;
            stickyPointerMove.dragging = beginStickyNoteMove(stickyPointerMove.note, event);
        }

        if (stickyPointerMove.dragging) {
            updateFloatingMove(movingStickyNote, event);
            event.preventDefault();
        }
    });

    document.addEventListener('pointerup', event => {
        if (!stickyPointerMove || event.pointerId !== stickyPointerMove.pointerId) return;
        const didDrag = stickyPointerMove.dragging;
        stickyPointerMove = null;
        if (didDrag) commitStickyNoteMove(event);
        else clearMovingStickyNote();
    });

    document.addEventListener('pointercancel', event => {
        if (!stickyPointerMove || event.pointerId !== stickyPointerMove.pointerId) return;
        stickyPointerMove = null;
        clearMovingStickyNote();
    });

    stickyDeleteHandle.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        deleteSelectedStickyNote();
    });
}

// Emoji picker handler
function emojiHandler() {
    const modal = document.getElementById('emoji-picker-modal');
    const modalOverlay = document.getElementById('modal-overlay');
    const emojiGrid = document.getElementById('emoji-grid');
    
    // Build emoji grid
    emojiGrid.innerHTML = '';
    
    Object.keys(EMOJI_CATEGORIES).forEach(category => {
        const categoryDiv = document.createElement('div');
        categoryDiv.className = 'emoji-category';
        categoryDiv.innerHTML = `<h4>${category.charAt(0).toUpperCase() + category.slice(1)}</h4>`;
        
        const emojisDiv = document.createElement('div');
        emojisDiv.className = 'emoji-category-emojis';
        
        EMOJI_CATEGORIES[category].forEach(emoji => {
            const emojiSpan = document.createElement('span');
            emojiSpan.className = 'emoji-item';
            emojiSpan.textContent = emoji;
            emojiSpan.title = emoji;
            emojiSpan.addEventListener('click', function() {
                insertEmoji(emoji);
                modal.style.display = 'none';
                modalOverlay.style.display = 'none';
            });
            emojisDiv.appendChild(emojiSpan);
        });
        
        categoryDiv.appendChild(emojisDiv);
        emojiGrid.appendChild(categoryDiv);
    });
    
    // Show modal
    modal.style.display = 'block';
    modalOverlay.style.display = 'block';
    
    // Close modal handlers
    document.querySelectorAll('.btn-cancel, .btn-close-modal, #modal-overlay').forEach(el => {
        el.addEventListener('click', function() {
            modal.style.display = 'none';
            modalOverlay.style.display = 'none';
        });
    });
}

// Insert emoji into editor
function insertEmoji(emoji) {
    const range = quill.getSelection();
    quill.insertText(range.index, emoji);
    quill.setSelection(range.index + emoji.length);
}

// Text-to-speech functionality
function initializeTextToSpeech() {
    const ttsBtn = document.getElementById('tts-btn');
    
    // Load available voices
    setTimeout(() => {
        const voices = tts.getVoices();
        if (voices.length > 0) {
            // Try to find a female voice
            currentVoice = voices.find(v => v.name.includes('Female') || v.name.includes('female')) || voices[0];
        }
    }, 1000);
    
    ttsBtn.addEventListener('click', function() {
        if (!quill || !state.currentNote) {
            showNotification('Please select a note first', 'warning');
            return;
        }
        
        const noteContent = quill.getText().trim();
        if (!noteContent) {
            showNotification('Note is empty', 'warning');
            return;
        }
        
        if (isSpeaking) {
            tts.cancel();
            isSpeaking = false;
            ttsBtn.innerHTML = '<i class="fas fa-volume-up"></i> Read Aloud';
            showNotification('Speech stopped', 'info');
        } else {
            const utterance = new SpeechSynthesisUtterance(noteContent);
            utterance.voice = currentVoice;
            utterance.rate = 0.9;
            utterance.pitch = 1.2;
            utterance.volume = 1;
            
            utterance.onstart = function() {
                isSpeaking = true;
                ttsBtn.innerHTML = '<i class="fas fa-stop"></i> Stop Reading';
                showNotification('Reading aloud...', 'info');
            };
            
            utterance.onend = function() {
                isSpeaking = false;
                ttsBtn.innerHTML = '<i class="fas fa-volume-up"></i> Read Aloud';
                showNotification('Finished reading', 'success');
            };
            
            utterance.onerror = function() {
                isSpeaking = false;
                ttsBtn.innerHTML = '<i class="fas fa-volume-up"></i> Read Aloud';
                showNotification('Speech error occurred', 'error');
            };
            
            tts.speak(utterance);
        }
    });
}

// Update formatting UI based on current selection
function updateFormattingUI() {
    if (!quill) return;
    
    const format = quill.getFormat();
    console.log('Current format:', format);
}

// Load note into Quill editor
function loadNoteIntoQuillEditor(note) {
    if (!quill) {
        setTimeout(() => loadNoteIntoQuillEditor(note), 100);
        return;
    }
    
    lastUserSelection = null;

    // Clear editor first
    quill.setContents([]);
    elements.noteTitleInput.value = note.title || 'Untitled Page ✨';
    
    // Set HTML content
    if (note.content) {
        try {
            quill.clipboard.dangerouslyPasteHTML(note.content);
        } catch (error) {
            console.error('Error loading note content:', error);
            quill.setText(note.content.replace(/<[^>]*>/g, ''));
        }
    }
    if (typeof window.setEditorPageStyle === 'function') {
        window.setEditorPageStyle(note.page_style || 'plain');
    }
    
    // Update character count
    updateCharacterCount();
    
    // Update last saved time
    const updatedDate = new Date(note.updated_at);
    elements.lastSaved.textContent = `🕊️ Last saved: ${updatedDate.toLocaleString()}`;
    
    // Hide empty state
    hideEditorEmptyState();
}

function getEditorSelection() {
    return lastUserSelection
        ? { index: lastUserSelection.index, length: lastUserSelection.length }
        : null;
}

function insertPageTemplateIntoQuillEditor(content, savedSelection) {
    if (!quill || !state.currentNote || !content) return false;

    const selection = savedSelection || getEditorSelection();
    const lastValidIndex = Math.max(0, quill.getLength() - 1);
    const insertIndex = selection
        ? Math.min(lastValidIndex, Math.max(0, selection.index))
        : lastValidIndex;
    const previousLength = quill.getLength();
    try {
        quill.clipboard.dangerouslyPasteHTML(insertIndex, `<p><br></p>${content}<p><br></p>`, 'user');
        quill.focus();
        const cursorIndex = Math.min(quill.getLength() - 1, insertIndex + quill.getLength() - previousLength);
        quill.setSelection(cursorIndex, 0, 'silent');
        lastUserSelection = { index: cursorIndex, length: 0 };
        return true;
    } catch (error) {
        console.error('Error inserting page template:', error);
        return false;
    }
}

function insertStickyNoteIntoQuillEditor(type, savedSelection) {
    if (!quill || !state.currentNote || !Object.prototype.hasOwnProperty.call(STICKY_NOTE_TEMPLATES, type)) {
        return false;
    }

    const template = STICKY_NOTE_TEMPLATES[type];
    const selection = savedSelection || getEditorSelection();
    const lastValidIndex = Math.max(0, quill.getLength() - 1);
    const insertIndex = selection
        ? Math.min(lastValidIndex, Math.max(0, selection.index))
        : lastValidIndex;
    const previousLength = quill.getLength();
    const noteHtml = `<p><br></p><p class="sticky-note-${type}"><strong>${template.icon} ${template.title}</strong> ${template.text}</p><p><br></p>`;

    try {
        quill.clipboard.dangerouslyPasteHTML(insertIndex, noteHtml, 'user');
        quill.focus();
        const cursorIndex = Math.min(quill.getLength() - 1, insertIndex + quill.getLength() - previousLength);
        quill.setSelection(cursorIndex, 0, 'silent');
        lastUserSelection = { index: cursorIndex, length: 0 };
        return true;
    } catch (error) {
        console.error('Error inserting sticky note:', error);
        return false;
    }
}

// Save current note with Quill content
function saveCurrentNoteWithQuill(isAutosave = false) {
    if (!state.currentNote || !state.unsavedChanges) return;
    
    const note = state.allNotes.find(n => n.id === state.currentNote);
    if (!note) return;
    
    const updatedNote = {
        ...note,
        title: elements.noteTitleInput.value.trim() || 'Untitled Page ✨',
        content: quill.root.innerHTML,
        updated_at: new Date().toISOString()
    };
    
    return fetch(`/api/notes/${state.currentNote}`, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(updatedNote)
    })
    .then(response => {
        if (!response.ok) throw new Error('Failed to save note');
        return response.json();
    })
    .then(savedNote => {
        // Update state
        const index = state.allNotes.findIndex(n => n.id === state.currentNote);
        if (index !== -1) {
            state.allNotes[index] = savedNote;
        }
        
        // Update notes list if needed
        renderNotes();
        
        // Update UI
        state.unsavedChanges = false;
        elements.lastSaved.textContent = `🕊️ Last saved: ${new Date().toLocaleString()}`;
        
        // Only show notification for manual saves, not autosaves
        if (!isAutosave) {
            showNotification('Saved safely, like a tiny treasure! 💖', 'success');
        }
        return true;
    })
    .catch(error => {
        console.error('Error saving note:', error);
        if (!isAutosave) {
            showNotification('Failed to save note. Please try again.', 'error');
        }
        return false;
    });
}

// Update character count for Quill editor
function updateQuillCharacterCount() {
    if (!quill) return;
    
    const text = quill.getText().trim();
    const charCount = text.length;
    elements.charCount.textContent = `${charCount.toLocaleString()} characters`;
}

// Editor change handler for Quill
function onQuillEditorChange() {
    if (state.currentNote) {
        state.unsavedChanges = true;
    }
    updateQuillCharacterCount();
    
    // Trigger auto-save
    triggerAutoSave();
}

// Initialize editor features
function initializeEditorFeatures() {
    // Initialize Quill editor
    initializeQuillEditor();
    
    // Initialize text-to-speech
    initializeTextToSpeech();
    
    // Update the global functions to use Quill versions
    window.loadNoteIntoEditor = loadNoteIntoQuillEditor;
    window.getEditorSelection = getEditorSelection;
    window.insertPageTemplate = insertPageTemplateIntoQuillEditor;
    window.insertStickyNote = insertStickyNoteIntoQuillEditor;
    window.saveCurrentNote = saveCurrentNoteWithQuill;
    window.onEditorChange = onQuillEditorChange;
    window.updateCharacterCount = updateQuillCharacterCount;
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    initializeEditorFeatures();
});