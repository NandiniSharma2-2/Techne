/*
 * Techne - Frontend JavaScript (Updated for Quill.js)
 * Simplified version that works with the new editor.js
 */

// State management
let state = {
    currentFolder: null,      // ID of currently selected folder
    currentNote: null,        // ID of currently selected note
    folders: [],             // All folders
    notes: [],              // All notes (filtered by currentFolder)
    allNotes: [],           // All notes (unfiltered)
    autosaveTimer: null,    // Debounced autosave timer
    unsavedChanges: false,  // Track if current note has unsaved changes
    pageTemplateMode: 'create',
    templateInsertionRange: null,
    stickyInsertionRange: null
};

let soundEnabled = true;
let soundContext = null;

// DOM Elements
const elements = {
    appContainer: document.querySelector('.app-container'),
    // Sidebar
    foldersList: document.getElementById('folders-list'),
    folderCount: document.getElementById('folder-count'),
    noteCount: document.getElementById('note-count'),
    imageCount: document.getElementById('image-count'),
    themeSelect: document.getElementById('theme-select'),
    themeDescription: document.getElementById('theme-description'),
    newFolderBtn: document.querySelector('.btn-new-folder'),
    newNoteBtn: document.querySelector('.btn-new-note'),
    
    // Notes Panel
    currentFolderName: document.getElementById('current-folder-name'),
    notesList: document.getElementById('notes-list'),
    searchInput: document.getElementById('search-notes'),
    
    // Editor
    noteTitleInput: document.getElementById('note-title-input'),
    lastSaved: document.getElementById('last-saved'),
    charCount: document.getElementById('char-count'),
    editorHeader: document.querySelector('.editor-header'),
    editorEmptyState: document.getElementById('editor-empty-state'),
    
    // Action buttons
    saveNoteBtn: document.getElementById('save-note'),
    soundToggleBtn: document.getElementById('sound-toggle'),
    downloadNoteBtn: document.getElementById('download-note'),
    downloadBookBtn: document.getElementById('download-book'),
    insertTemplateBtn: document.getElementById('insert-template'),
    addStickyNoteBtn: document.getElementById('add-sticky-note'),
    pageNavigation: document.getElementById('page-navigation'),
    previousPageBtn: document.getElementById('previous-page'),
    nextPageBtn: document.getElementById('next-page'),
    pageNavigationStatus: document.getElementById('page-navigation-status'),
    maximizeEditorBtn: document.getElementById('toggle-editor-maximize'),
    pageStyleSelect: document.getElementById('page-style-select'),
    deleteNoteBtn: document.getElementById('delete-note'),
    
    // Modals
    modalOverlay: document.getElementById('modal-overlay'),
    newFolderModal: document.getElementById('new-folder-modal'),
    pageTemplateModal: document.getElementById('page-template-modal'),
    stickyNoteModal: document.getElementById('sticky-note-modal'),
    pageBookSelect: document.getElementById('page-book-select'),
    templatePageStyleSelect: document.getElementById('template-page-style'),
    deleteModal: document.getElementById('delete-modal'),
    folderNameInput: document.getElementById('folder-name'),
    colorOptions: document.getElementById('color-options'),
    createFolderBtn: document.querySelector('.btn-create-folder'),
    deleteMessage: document.getElementById('delete-message'),
    confirmDeleteBtn: document.querySelector('.btn-confirm-delete'),
    closeModalBtns: document.querySelectorAll('.btn-close-modal'),
    cancelBtns: document.querySelectorAll('.btn-cancel')
};

// Color palette for folders (girly, dreamy colors)
const FOLDER_COLORS = [
    '#FFB6C1', '#FF69B4', '#DB7093', '#DDA0DD', '#9370DB',
    '#8A2BE2', '#FFC0CB', '#FF1493', '#EE82EE', '#DA70D6',
    '#FFC0E6', '#FF77FF', '#FFD1DC', '#E6E6FA', '#B5EAD7'
];

const PAGE_TEMPLATES = {
    blank: {
        title: 'Untitled Page',
        content: ''
    },
    journal: {
        title: 'Daily Journal',
        content: '<h2>Today</h2><p><strong>Date:</strong> ' + new Date().toLocaleDateString() + '</p><h3>A little moment I want to remember</h3><p><br></p><h3>How I feel</h3><p><br></p><h3>One thing I am grateful for</h3><p><br></p>'
    },
    study: {
        title: 'Study Notes',
        content: '<h2>Topic</h2><p><br></p><h3>Key Ideas</h3><ul><li><br></li></ul><h3>Questions to Explore</h3><ul><li><br></li></ul><h3>Quick Summary</h3><p><br></p>'
    },
    story: {
        title: 'Story Draft',
        content: '<h2>Working Title</h2><p><strong>Premise:</strong> <br></p><h3>Characters</h3><p><br></p><h3>Opening Scene</h3><p><br></p><h3>Ideas for Later</h3><p><br></p>'
    },
    project: {
        title: 'Project Planner',
        content: '<h2>Project Idea</h2><p><br></p><h3>What I want to make</h3><p><br></p><h3>Next Steps</h3><ol><li><br></li><li><br></li><li><br></li></ol><h3>Little Notes</h3><p><br></p>'
    }
};
const PAGE_STYLES = ['plain', 'ruled', 'dotted', 'grid', 'bordered', 'ruled-border'];
const APP_THEMES = {
    glow: 'A rosy little night with pink sparkle.',
    gothic: 'Velvet shadows, moonlit lace, and ruby-red glow.',
    space: 'Deep-space blues with stardust and nebula light.',
    sakura: 'Bright sakura pink, warm paper, and playful Tokyo-pop color.'
};

// Initialize the application
document.addEventListener('DOMContentLoaded', () => {
    initializeApp();
    setupEventListeners();
    loadInitialData();
});

function initializeApp() {
    console.log('✨ Techne Dreams app initializing...');
    initializeTheme();
    
    // Show empty state initially
    showEditorEmptyState();
    
    // Generate color options for folder creation
    generateColorOptions();
    startCuteHelper();
}

function startCuteHelper() {
    const helperMessage = document.getElementById('cute-helper-message');
    if (!helperMessage) return;

    const messages = [
        'Ready when you are~',
        'Tiny ideas deserve a big spark! ✨',
        'One cute thought at a time~',
        'Your next masterpiece is waiting!',
        'I believe in your lovely ideas! ♡'
    ];

    let messageIndex = 0;
    helperMessage.textContent = messages[0];
    window.setInterval(() => {
        messageIndex = (messageIndex + 1) % messages.length;
        helperMessage.textContent = messages[messageIndex];
    }, 7000);
}

function setupEventListeners() {
    elements.themeSelect.addEventListener('change', () => applyTheme(elements.themeSelect.value));

    // Sidebar actions
    elements.newFolderBtn.addEventListener('click', showNewFolderModal);
    elements.newNoteBtn.addEventListener('click', createNewNote);
    document.querySelector('.btn-new-note-main')?.addEventListener('click', createNewNote);
    elements.insertTemplateBtn.addEventListener('click', openInsertTemplatePicker);
    elements.addStickyNoteBtn.addEventListener('click', openStickyNotePicker);
    elements.previousPageBtn.addEventListener('click', () => navigateBookPage(-1));
    elements.nextPageBtn.addEventListener('click', () => navigateBookPage(1));
    elements.maximizeEditorBtn.addEventListener('click', toggleEditorMaximized);
    elements.pageStyleSelect.addEventListener('change', updateCurrentPageStyle);
    document.querySelectorAll('.page-template-card').forEach(button => {
        button.addEventListener('click', () => handlePageTemplateSelection(button.dataset.templateId));
    });
    document.querySelectorAll('.sticky-note-template').forEach(button => {
        button.addEventListener('click', () => insertStickyNoteIntoCurrentPage(button.dataset.stickyType));
    });
    
    // Search
    elements.searchInput.addEventListener('input', debounce(searchNotes, 300));
    
    // Editor actions
    elements.noteTitleInput.addEventListener('input', onTitleChange);
    elements.saveNoteBtn.addEventListener('click', () => {
        if (typeof window.saveCurrentNote === 'function') {
            window.saveCurrentNote(false);
        }
    });
    elements.downloadNoteBtn.addEventListener('click', downloadCurrentNote);
    elements.downloadBookBtn.addEventListener('click', downloadCurrentBook);
    elements.deleteNoteBtn.addEventListener('click', () => showDeleteModal('note', state.currentNote));
    updateSoundToggle();
    elements.soundToggleBtn.addEventListener('click', () => {
        soundEnabled = !soundEnabled;
        updateSoundToggle();
        if (soundEnabled) playCuteSound('pop');
    });
    document.addEventListener('pointerdown', primeSoundContext, { once: true });
    document.addEventListener('keydown', primeSoundContext, { once: true });
    
    // Keyboard shortcuts
    document.addEventListener('keydown', handleKeyboardShortcuts);
    
    // Modal controls
    elements.createFolderBtn.addEventListener('click', createFolder);
    elements.confirmDeleteBtn.addEventListener('click', handleDelete);
    elements.closeModalBtns.forEach(btn => btn.addEventListener('click', closeAllModals));
    elements.cancelBtns.forEach(btn => btn.addEventListener('click', closeAllModals));
    elements.modalOverlay.addEventListener('click', closeAllModals);
}

function initializeTheme() {
    const savedTheme = localStorage.getItem('techne-theme');
    const theme = Object.prototype.hasOwnProperty.call(APP_THEMES, savedTheme) ? savedTheme : 'glow';
    applyTheme(theme, false);
}

function applyTheme(theme, persist = true) {
    if (!Object.prototype.hasOwnProperty.call(APP_THEMES, theme)) return;

    document.body.dataset.theme = theme;
    elements.themeSelect.value = theme;
    elements.themeDescription.textContent = APP_THEMES[theme];

    if (persist) {
        localStorage.setItem('techne-theme', theme);
    }
}

function updateSoundToggle() {
    const button = elements.soundToggleBtn;
    const supported = Boolean(window.AudioContext || window.webkitAudioContext);

    if (!supported) {
        soundEnabled = false;
        button.disabled = true;
        button.title = 'Sound effects are not supported in this browser';
        button.setAttribute('aria-label', button.title);
    } else {
        button.disabled = false;
        button.title = soundEnabled ? 'Turn sound effects off' : 'Turn sound effects on';
        button.setAttribute('aria-label', `Sound effects ${soundEnabled ? 'on' : 'off'}`);
    }

    button.setAttribute('aria-pressed', String(soundEnabled));
    button.classList.toggle('is-muted', !soundEnabled);
    button.querySelector('i').className = `fas ${soundEnabled ? 'fa-volume-up' : 'fa-volume-mute'}`;
}

function toggleEditorMaximized() {
    const maximized = elements.appContainer.classList.toggle('editor-maximized');
    const icon = elements.maximizeEditorBtn.querySelector('i');
    elements.maximizeEditorBtn.setAttribute('aria-pressed', String(maximized));
    elements.maximizeEditorBtn.setAttribute('aria-label', maximized ? 'Restore notebook layout' : 'Maximize notebook');
    elements.maximizeEditorBtn.title = maximized ? 'Restore notebook layout' : 'Maximize notebook';
    icon.className = `fas ${maximized ? 'fa-compress' : 'fa-expand'}`;
}

function setEditorPageStyle(pageStyle) {
    const style = PAGE_STYLES.includes(pageStyle) ? pageStyle : 'plain';
    elements.pageStyleSelect.value = style;
    const editor = document.querySelector('.ql-editor');
    if (editor) editor.dataset.pageStyle = style;
    return style;
}

window.setEditorPageStyle = setEditorPageStyle;

function updateCurrentPageStyle() {
    if (!state.currentNote) return;

    const page = state.allNotes.find(note => note.id === state.currentNote);
    if (!page) return;

    const pageStyle = setEditorPageStyle(elements.pageStyleSelect.value);
    elements.templatePageStyleSelect.value = pageStyle;
    if ((page.page_style || 'plain') === pageStyle) return;

    page.page_style = pageStyle;
    state.unsavedChanges = true;
    if (typeof window.triggerAutoSave === 'function') window.triggerAutoSave();
}

function playCuteSound(style = 'sparkle') {
    if (!soundEnabled) return;

    const context = getSoundContext();
    if (!context) return;

    const notes = style === 'pop'
        ? [{ frequency: 520, delay: 0 }, { frequency: 780, delay: 0.055 }]
        : [{ frequency: 660, delay: 0 }, { frequency: 880, delay: 0.06 }, { frequency: 1180, delay: 0.12 }];
    const startTime = context.currentTime;

    notes.forEach(note => {
        const oscillator = context.createOscillator();
        const volume = context.createGain();
        const noteStart = startTime + note.delay;

        oscillator.type = style === 'pop' ? 'triangle' : 'sine';
        oscillator.frequency.setValueAtTime(note.frequency, noteStart);
        volume.gain.setValueAtTime(0.0001, noteStart);
        volume.gain.exponentialRampToValueAtTime(0.035, noteStart + 0.012);
        volume.gain.exponentialRampToValueAtTime(0.0001, noteStart + 0.16);
        oscillator.connect(volume);
        volume.connect(context.destination);
        oscillator.start(noteStart);
        oscillator.stop(noteStart + 0.17);
    });
}

function getSoundContext() {
    const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextConstructor) return null;

    if (!soundContext) {
        soundContext = new AudioContextConstructor();
    }

    if (soundContext.state === 'suspended') {
        soundContext.resume().catch(error => {
            console.warn('Unable to resume sound effects:', error);
        });
    }

    return soundContext;
}

function primeSoundContext() {
    if (soundEnabled) getSoundContext();
}

window.playCuteSound = playCuteSound;

function loadInitialData() {
    // Load folders
    fetch('/api/folders')
        .then(response => {
            if (!response.ok) throw new Error('Failed to load books');
            return response.json();
        })
        .then(folders => {
            state.folders = folders;
            updateFolderCount();
            renderFolders();
            
            // Load all pages
            return fetch('/api/notes');
        })
        .then(response => {
            if (!response.ok) throw new Error('Failed to load pages');
            return response.json();
        })
        .then(notes => {
            state.allNotes = notes;
            state.notes = notes; // Show pages from all books initially
            updateNoteCount();
            renderNotes();
        })
        .catch(error => {
            console.error('Error loading data:', error);
            showNotification('Failed to load data. Please refresh the page.', 'error');
        });
}

// Folder Management
function renderFolders() {
    elements.foldersList.innerHTML = '';
    
    // Add "All Books" option
    const allNotesItem = createFolderElement({
        id: null,
        name: 'All Books ✨',
        color: '#FFB6C1',
        note_count: state.allNotes.length
    }, state.currentFolder === null);
    
    elements.foldersList.appendChild(allNotesItem);
    
    // Add all folders
    state.folders.forEach(folder => {
        const pageCount = state.allNotes.filter(page =>
            page.folder_id === folder.id || (folder.id === 'uncategorized' && !page.folder_id)
        ).length;
        const bookElement = createFolderElement({ ...folder, name: folder.name === 'Uncategorized' ? 'Loose Pages' : folder.name, note_count: pageCount }, state.currentFolder === folder.id);
        elements.foldersList.appendChild(bookElement);
    });
}

function createFolderElement(folder, isActive) {
    const div = document.createElement('div');
    div.className = `folder-item ${isActive ? 'active' : ''}`;
    if (folder.color && folder.id !== null) {
        div.style.borderLeftColor = folder.color;
    }
    
    const dot = document.createElement('div');
    dot.className = 'folder-dot';
    dot.style.backgroundColor = folder.color || '#FFB6C1';
    
    const span = document.createElement('span');
    span.className = 'folder-name';
    span.textContent = folder.name === 'Uncategorized' ? 'Loose Pages' : folder.name;
    
    const count = document.createElement('span');
    count.className = 'folder-count';
    count.textContent = folder.note_count || 0;
    
    div.appendChild(dot);
    div.appendChild(span);
    div.appendChild(count);

    if (folder.id !== null && folder.id !== 'uncategorized') {
        const deleteButton = document.createElement('button');
        deleteButton.type = 'button';
        deleteButton.className = 'folder-delete-button';
        deleteButton.title = 'Delete book';
        deleteButton.setAttribute('aria-label', `Delete book ${folder.name}`);
        deleteButton.innerHTML = '<i class="fas fa-trash" aria-hidden="true"></i>';
        deleteButton.addEventListener('click', event => {
            event.stopPropagation();
            showDeleteModal('folder', folder.id, folder.name);
        });
        div.appendChild(deleteButton);
    }

    div.addEventListener('click', () => selectFolder(folder.id));
    
    // Keep the Loose Pages collection as a safe destination for removed books.
    if (folder.id !== null && folder.id !== 'uncategorized') {
        div.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            showDeleteModal('folder', folder.id, folder.name);
        });
    }
    
    return div;
}

function selectFolder(folderId) {
    if (state.currentFolder !== folderId && state.currentNote && state.unsavedChanges) {
        saveCurrentPageBeforeLeaving(() => selectFolder(folderId));
        return;
    }

    state.currentFolder = folderId;
    elements.downloadBookBtn.hidden = !folderId;
    elements.downloadBookBtn.disabled = !folderId;
    
    // Update UI
    renderFolders();
    
    // Update book name display
    if (folderId === null) {
        elements.currentFolderName.textContent = 'All Books ✨';
        state.notes = state.allNotes;
    } else {
        const folder = state.folders.find(f => f.id === folderId);
        elements.currentFolderName.textContent = folder
            ? (folder.name === 'Uncategorized' ? 'Loose Pages' : folder.name)
            : 'Unknown Book';
        
        // Show the pages inside the selected book.
        state.notes = state.allNotes.filter(note =>
            note.folder_id === folderId || (folderId === 'uncategorized' && !note.folder_id)
        );
    }
    
    renderNotes();
    
    // Clear current note selection if it doesn't belong to this folder
    if (state.currentNote && folderId !== null) {
        const currentNote = state.allNotes.find(n => n.id === state.currentNote);
        const belongsToBook = currentNote && (
            currentNote.folder_id === folderId ||
            (folderId === 'uncategorized' && !currentNote.folder_id)
        );
        if (currentNote && !belongsToBook) {
            clearNoteSelection();
        }
    }
}

function showNewFolderModal() {
    // Reset form
    elements.folderNameInput.value = '';
    
    // Select first color by default
    const firstColorOption = elements.colorOptions.querySelector('.color-option');
    if (firstColorOption) {
        selectColorOption(firstColorOption);
    }
    
    // Show modal
    elements.newFolderModal.style.display = 'block';
    elements.modalOverlay.style.display = 'block';
    elements.folderNameInput.focus();
}

function generateColorOptions() {
    elements.colorOptions.innerHTML = '';
    
    FOLDER_COLORS.forEach(color => {
        const colorDiv = document.createElement('div');
        colorDiv.className = 'color-option';
        colorDiv.style.backgroundColor = color;
        colorDiv.dataset.color = color;
        
        colorDiv.addEventListener('click', () => selectColorOption(colorDiv));
        
        elements.colorOptions.appendChild(colorDiv);
    });
}

function selectColorOption(element) {
    // Remove selected class from all options
    elements.colorOptions.querySelectorAll('.color-option').forEach(opt => {
        opt.classList.remove('selected');
    });
    
    // Add selected class to clicked option
    element.classList.add('selected');
}

function createFolder() {
    const name = elements.folderNameInput.value.trim();
    const selectedColor = elements.colorOptions.querySelector('.color-option.selected')?.dataset.color;
    
    if (!name) {
        showNotification('Please enter a book title', 'warning');
        elements.folderNameInput.focus();
        return;
    }
    
    if (!selectedColor) {
        showNotification('Please select a color', 'warning');
        return;
    }
    
    const folderData = {
        name: name,
        color: selectedColor
    };
    
    fetch('/api/folders', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(folderData)
    })
    .then(response => {
        if (!response.ok) throw new Error('Failed to create book');
        return response.json();
    })
    .then(newFolder => {
        // Update state
        state.folders.push(newFolder);
        
        // Update UI
        updateFolderCount();
        renderFolders();
        
        // Close modal and show success message
        closeAllModals();
        showNotification(`Book "${name}" created successfully ✨`, 'success');
        
        // Select the new folder
        selectFolder(newFolder.id);
    })
    .catch(error => {
        console.error('Error creating folder:', error);
        showNotification('Failed to create the book. Please try again.', 'error');
    });
}

// Note Management
function renderNotes() {
    updatePageNavigation();
    elements.notesList.innerHTML = '';
    
    if (state.notes.length === 0) {
        showEmptyNotesState();
        return;
    }
    
    // Filter by search if applicable
    let filteredNotes = state.notes;
    const searchTerm = elements.searchInput.value.toLowerCase().trim();
    if (searchTerm) {
        filteredNotes = state.notes.filter(note => 
            note.title.toLowerCase().includes(searchTerm) ||
            note.content.toLowerCase().includes(searchTerm)
        );
    }
    
    if (filteredNotes.length === 0) {
        showEmptySearchState();
        return;
    }
    
    // Create note cards
    filteredNotes.forEach(note => {
        const noteCard = createNoteCard(note);
        elements.notesList.appendChild(noteCard);
    });
}

function createNoteCard(note) {
    const div = document.createElement('div');
    div.className = `note-card ${state.currentNote === note.id ? 'active' : ''}`;
    div.dataset.noteId = note.id;
    
    // Format date
    const updatedDate = new Date(note.updated_at);
    const dateStr = updatedDate.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
    });
    
    // Create preview (strip HTML tags and limit length)
    const preview = note.content
        .replace(/<[^>]*>/g, ' ')
        .replace(/&[a-z]+;/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .substring(0, 150);
    
    // Find folder name
    const folder = note.folder_id ? state.folders.find(f => f.id === note.folder_id) : null;
    const bookName = folder?.name === 'Uncategorized' ? 'Loose Pages' : folder?.name;
    
    // Extract first image for thumbnail
    const imgMatch = note.content.match(/<img[^>]+src="([^">]+)"/);
    const hasImage = imgMatch !== null;
    
    // Count images
    const imgCount = (note.content.match(/<img/g) || []).length;
    
    div.innerHTML = `
        ${hasImage ? `
            <div class="note-image-thumbnail">
                <img src="${imgMatch[1]}" alt="Page illustration">
                ${imgCount > 1 ? `<span class="note-image-count">+${imgCount - 1}</span>` : ''}
            </div>
        ` : ''}
        
        <div class="note-card-header">
            <div class="note-card-title">${escapeHtml(note.title)}</div>
            <div class="note-card-time">${dateStr}</div>
        </div>
        <div class="note-card-preview">${escapeHtml(preview)}${preview.length >= 150 ? '...' : ''}</div>
        <div class="note-card-footer">
            <span class="note-folder" style="background-color: ${folder?.color ? `${folder.color}20` : '#FFB6C120'}; color: ${folder?.color || '#8A2BE2'}">
                ${escapeHtml(bookName || 'Loose Pages')}
            </span>
            <div class="note-actions">
                <button class="btn-icon btn-download-note-sm" type="button" title="Download page" aria-label="Download page ${escapeHtml(note.title)}" data-note-id="${note.id}">
                    <i class="fas fa-download"></i>
                </button>
            </div>
        </div>
    `;
    
    // Add event listeners
    div.addEventListener('click', () => selectNote(note.id));
    
    // Add download button listener
    const downloadBtn = div.querySelector('.btn-download-note-sm');
    downloadBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        downloadNote(note.id);
    });
    
    return div;
}

function getCurrentBookPages() {
    const currentNote = state.allNotes.find(note => note.id === state.currentNote);
    if (!currentNote) return [];

    const bookId = currentNote.folder_id || 'uncategorized';
    return state.allNotes.filter(note => (note.folder_id || 'uncategorized') === bookId);
}

function updatePageNavigation() {
    const pages = getCurrentBookPages();
    const currentIndex = pages.findIndex(page => page.id === state.currentNote);
    const hasCurrentPage = currentIndex !== -1;

    elements.pageNavigation.hidden = !hasCurrentPage;
    elements.previousPageBtn.disabled = !hasCurrentPage || currentIndex === 0;
    elements.nextPageBtn.disabled = !hasCurrentPage || currentIndex === pages.length - 1;
    elements.pageNavigationStatus.textContent = hasCurrentPage
        ? `Page ${currentIndex + 1} of ${pages.length}`
        : '';
}

function navigateBookPage(direction) {
    const pages = getCurrentBookPages();
    const currentIndex = pages.findIndex(page => page.id === state.currentNote);
    if (currentIndex === -1) return;

    const targetPage = pages[currentIndex + direction];
    if (targetPage) selectNote(targetPage.id);
}

function selectNote(noteId) {
    if (state.currentNote === noteId) return;

    if (state.currentNote && state.currentNote !== noteId && state.unsavedChanges) {
        saveCurrentPageBeforeLeaving(() => selectNote(noteId));
        return;
    }

    const note = state.allNotes.find(n => n.id === noteId);
    if (!note) return;
    
    state.currentNote = noteId;
    state.unsavedChanges = false;
    state.stickyInsertionRange = null;
    setPageEditingEnabled(true);
    
    // Update note cards
    document.querySelectorAll('.note-card').forEach(card => {
        card.classList.toggle('active', card.dataset.noteId === noteId);
    });
    
    // Load note content into editor (will be handled by editor.js)
    if (typeof window.loadNoteIntoEditor === 'function') {
        window.loadNoteIntoEditor(note);
    } else {
        // Fallback if editor.js hasn't loaded yet
        setTimeout(() => {
            if (typeof window.loadNoteIntoEditor === 'function') {
                window.loadNoteIntoEditor(note);
            }
        }, 100);
    }
    
    setEditorPageStyle(note.page_style || 'plain');
    
    // Hide empty state
    hideEditorEmptyState();
}

function saveCurrentPageBeforeLeaving(continueNavigation) {
    if (typeof window.saveCurrentNote !== 'function') {
        showNotification('The current page is still saving. Please try again in a moment.', 'warning');
        return;
    }

    window.saveCurrentNote(false).then(saved => {
        if (saved) continueNavigation();
        else showNotification('Save this page before leaving it.', 'error');
    });
}

function clearNoteSelection() {
    state.currentNote = null;
    state.unsavedChanges = false;
    state.stickyInsertionRange = null;
    setPageEditingEnabled(false);
    
    // Clear editor
    elements.noteTitleInput.value = '';
    
    // Update UI
    document.querySelectorAll('.note-card').forEach(card => {
        card.classList.remove('active');
    });
    
    elements.downloadNoteBtn.disabled = true;
    elements.deleteNoteBtn.disabled = true;
    elements.insertTemplateBtn.disabled = true;
    elements.addStickyNoteBtn.disabled = true;
    elements.pageStyleSelect.disabled = true;
    setEditorPageStyle('plain');
    elements.lastSaved.textContent = '🕊️ Not saved yet';
    
    // Show empty state
    showEditorEmptyState();
}

function createNewNote() {
    openPageTemplatePicker('create');
}

function openInsertTemplatePicker() {
    if (!state.currentNote) return;
    state.templateInsertionRange = typeof window.getEditorSelection === 'function'
        ? window.getEditorSelection()
        : null;
    openPageTemplatePicker('insert');
}

function openStickyNotePicker() {
    if (!state.currentNote) return;
    state.stickyInsertionRange = typeof window.getEditorSelection === 'function'
        ? window.getEditorSelection()
        : null;
    elements.stickyNoteModal.style.display = 'block';
    elements.modalOverlay.style.display = 'block';
}

function insertStickyNoteIntoCurrentPage(type) {
    if (!state.currentNote) return;
    if (typeof window.insertStickyNote !== 'function') {
        showNotification('The page editor is still getting ready. Please try again.', 'warning');
        return;
    }

    if (!window.insertStickyNote(type, state.stickyInsertionRange)) {
        showNotification('Could not add the sticky note. Please try again.', 'error');
        return;
    }

    state.stickyInsertionRange = null;
    closeAllModals();
    showNotification('Your important point has a cute little note now! ✨', 'success');
}

function openPageTemplatePicker(mode) {
    state.pageTemplateMode = mode;
    const isInserting = mode === 'insert';
    const bookGroup = document.getElementById('page-book-group');
    const templateHeading = document.querySelector('#page-template-modal .modal-header h3');
    const templateHint = document.getElementById('template-modal-hint');
    const blankTemplate = document.querySelector('[data-template-id="blank"]');

    templateHeading.textContent = isInserting ? 'Insert a Page Template ✨' : 'Choose a Page Template ✨';
    templateHint.textContent = isInserting
        ? 'The template will be inserted at your cursor. Your existing writing will stay in place.'
        : 'Choose a book and template for your new page.';
    bookGroup.hidden = isInserting;
    blankTemplate.disabled = isInserting;
    elements.templatePageStyleSelect.value = isInserting && state.currentNote
        ? (state.allNotes.find(page => page.id === state.currentNote)?.page_style || 'plain')
        : 'plain';

    if (!isInserting) {
        if (!state.folders.length) {
            showNotification('Create a book before adding pages ✨', 'warning');
            showNewFolderModal();
            return;
        }

        elements.pageBookSelect.innerHTML = '';
        state.folders.forEach(book => {
            const option = document.createElement('option');
            option.value = book.id;
            option.textContent = book.name === 'Uncategorized' ? 'Loose Pages' : book.name;
            option.selected = book.id === state.currentFolder;
            elements.pageBookSelect.appendChild(option);
        });

        if (!state.folders.some(book => book.id === state.currentFolder)) {
            elements.pageBookSelect.value = state.folders[0].id;
        }
    }

    elements.pageTemplateModal.style.display = 'block';
    elements.modalOverlay.style.display = 'block';
}

function handlePageTemplateSelection(templateId) {
    if (state.pageTemplateMode === 'insert') {
        insertTemplateIntoCurrentPage(templateId);
    } else {
        createPageFromTemplate(templateId);
    }
}

function insertTemplateIntoCurrentPage(templateId) {
    const template = PAGE_TEMPLATES[templateId];
    if (!template || !state.currentNote) return;
    if (!template.content) {
        showNotification('Blank Page is for creating a new page. Choose another template to insert.', 'warning');
        return;
    }
    if (typeof window.insertPageTemplate !== 'function') {
        showNotification('The page editor is still getting ready. Please try again.', 'warning');
        return;
    }

    elements.pageStyleSelect.value = elements.templatePageStyleSelect.value;
    updateCurrentPageStyle();
    if (!window.insertPageTemplate(template.content, state.templateInsertionRange)) {
        showNotification('Could not insert the template. Please try again.', 'error');
        return;
    }

    state.templateInsertionRange = null;
    closeAllModals();
    showNotification(`${template.title} inserted at your cursor ✨`, 'success');
}

function createPageFromTemplate(templateId) {
    const template = PAGE_TEMPLATES[templateId];
    const bookId = elements.pageBookSelect.value;
    if (!template || !bookId) return;

    const createPage = () => {
        const pageData = {
            title: template.title,
            content: template.content,
            folder_id: bookId,
            page_style: elements.templatePageStyleSelect.value,
            font: 'Cormorant Garamond',
            color_theme: '#ffffff'
        };

        fetch('/api/notes', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(pageData)
        })
        .then(response => {
            if (!response.ok) throw new Error('Failed to create page');
            return response.json();
        })
        .then(newPage => {
            state.allNotes.unshift(newPage);
            if (state.currentFolder !== bookId) selectFolder(bookId);
            state.notes = state.allNotes.filter(page =>
                page.folder_id === bookId || (bookId === 'uncategorized' && !page.folder_id)
            );
            updateNoteCount();
            renderNotes();
            closeAllModals();
            selectNote(newPage.id);
            elements.noteTitleInput.focus();
            elements.noteTitleInput.select();
            showNotification('A fresh page is ready for your ideas ✨', 'success');
        })
        .catch(error => {
            console.error('Error creating page:', error);
            showNotification('Could not create the page. Please try again.', 'error');
        });
    };

    if (state.currentNote && state.unsavedChanges && typeof window.saveCurrentNote === 'function') {
        window.saveCurrentNote(false).then(saved => {
            if (saved) createPage();
            else showNotification('Save your current page before starting another one.', 'error');
        });
        return;
    }

    createPage();
}

function downloadCurrentNote() {
    if (!state.currentNote) return;
    const noteId = state.currentNote;
    if (state.unsavedChanges && typeof window.saveCurrentNote === 'function') {
        window.saveCurrentNote(false).then(saved => {
            if (saved) downloadNote(noteId);
        });
    } else {
        downloadNote(noteId);
    }
}

function downloadNote(noteId) {
    window.open(`/api/notes/${noteId}/download`, '_blank');
}

function downloadCurrentBook() {
    if (!state.currentFolder) return;

    const download = () => window.location.assign(`/api/books/${state.currentFolder}/download`);
    if (state.currentNote && state.unsavedChanges && typeof window.saveCurrentNote === 'function') {
        window.saveCurrentNote(false).then(saved => {
            if (saved) download();
        });
    } else {
        download();
    }
}

// Editor Functions
function onTitleChange() {
    if (state.currentNote) {
        state.unsavedChanges = true;
    }
}

// Search Functions
function searchNotes() {
    renderNotes();
}

// Delete Functions
function showDeleteModal(type, id, name = '') {
    let message = '';
    
    if (type === 'folder') {
        message = `Remove the book "${name}"? Its pages will move into Loose Pages, so nothing is lost. 🌸`;
    } else if (type === 'note') {
        const note = state.allNotes.find(n => n.id === id);
        message = `Will you let the page "${note?.title || 'Untitled Page'}" drift away? This cannot be undone. 💭`;
    }
    
    elements.deleteMessage.textContent = message;
    elements.confirmDeleteBtn.dataset.deleteType = type;
    elements.confirmDeleteBtn.dataset.deleteId = id;
    
    elements.deleteModal.style.display = 'block';
    elements.modalOverlay.style.display = 'block';
}

function handleDelete() {
    const type = elements.confirmDeleteBtn.dataset.deleteType;
    const id = elements.confirmDeleteBtn.dataset.deleteId;
    
    if (type === 'folder') {
        deleteFolder(id);
    } else if (type === 'note') {
        deleteNote(id);
    }
    
    closeAllModals();
}

function deleteFolder(folderId) {
    const currentNote = state.allNotes.find(note => note.id === state.currentNote);
    if (currentNote?.folder_id === folderId && state.unsavedChanges) {
        saveCurrentPageBeforeLeaving(() => deleteFolder(folderId));
        return;
    }

    fetch(`/api/folders/${folderId}`, {
        method: 'DELETE'
    })
    .then(response => {
        if (!response.ok) throw new Error('Failed to delete folder');
        return response.json();
    })
    .then(() => {
        // Update state
        state.folders = state.folders.filter(f => f.id !== folderId);
        
        // Update all notes to remove folder reference
        state.allNotes.forEach(note => {
            if (note.folder_id === folderId) {
                note.folder_id = null;
            }
        });
        
        // Update UI
        updateFolderCount();
        renderFolders();
        
        // If this was the current folder, switch to "All Notes"
        if (state.currentFolder === folderId) {
            selectFolder(null);
        }
        
        // Re-render notes
        renderNotes();
        
        showNotification('Book removed; its pages are safe in Loose Pages ✨', 'success');
    })
    .catch(error => {
        console.error('Error deleting folder:', error);
        showNotification('Failed to remove the book. Please try again.', 'error');
    });
}

function deleteNote(noteId) {
    fetch(`/api/notes/${noteId}`, {
        method: 'DELETE'
    })
    .then(response => {
        if (!response.ok) throw new Error('Failed to delete note');
        return response.json();
    })
    .then(() => {
        // Update state
        state.allNotes = state.allNotes.filter(n => n.id !== noteId);
        state.notes = state.notes.filter(n => n.id !== noteId);
        
        // Update UI
        updateNoteCount();
        renderNotes();
        
        // Clear selection if this was the current note
        if (state.currentNote === noteId) {
            clearNoteSelection();
        }
        
        showNotification('Page deleted successfully ✨', 'success');
    })
    .catch(error => {
        console.error('Error deleting note:', error);
        showNotification('Failed to delete note. Please try again.', 'error');
    });
}

// UI Helper Functions
function showEditorEmptyState() {
    setPageEditingEnabled(false);
    elements.editorHeader.style.display = 'none';
    elements.editorEmptyState.style.display = 'flex';
    document.getElementById('editor-container').style.display = 'none';
}

function hideEditorEmptyState() {
    elements.editorHeader.style.display = 'flex';
    elements.editorEmptyState.style.display = 'none';
    document.getElementById('editor-container').style.display = 'flex';
}

function setPageEditingEnabled(enabled) {
    elements.noteTitleInput.disabled = !enabled;
    elements.saveNoteBtn.disabled = !enabled;
    elements.downloadNoteBtn.disabled = !enabled;
    elements.deleteNoteBtn.disabled = !enabled;
    elements.insertTemplateBtn.disabled = !enabled;
    elements.addStickyNoteBtn.disabled = !enabled;
    elements.maximizeEditorBtn.disabled = !enabled;
    elements.pageStyleSelect.disabled = !enabled;

    if (typeof window.setEditorEnabled === 'function') {
        window.setEditorEnabled(enabled);
    }
    updatePageNavigation();
}

function showEmptyNotesState() {
    elements.notesList.innerHTML = `
        <div class="empty-state">
            <div class="empty-icon">
                <i class="fas fa-cloud"></i>
            </div>
            <h3>This book is waiting for its first page</h3>
            <p>Choose a template and start writing! ✨</p>
            <button class="btn-primary btn-new-note-main">
                <i class="fas fa-file-circle-plus"></i>
                ✨ Choose a Page Template
            </button>
        </div>
    `;
    
    // Re-attach event listener
    document.querySelector('.btn-new-note-main')?.addEventListener('click', createNewNote);
}

function showEmptySearchState() {
    elements.notesList.innerHTML = `
        <div class="empty-state">
            <div class="empty-icon">
                <i class="fas fa-search"></i>
            </div>
            <h3>No matching pages</h3>
            <p>Try another search or add a new page. ✨</p>
        </div>
    `;
}

function updateFolderCount() {
    elements.folderCount.textContent = state.folders.length;
}

function updateNoteCount() {
    elements.noteCount.textContent = state.allNotes.length;
}

function updateImageCount() {
    // Count images across all notes
    let imageCount = 0;
    state.allNotes.forEach(note => {
        const imgCount = (note.content.match(/<img/g) || []).length;
        imageCount += imgCount;
    });
    elements.imageCount.textContent = imageCount;
}

function closeAllModals() {
    document.querySelectorAll('.modal').forEach(modal => {
        modal.style.display = 'none';
    });
    elements.modalOverlay.style.display = 'none';
}

function showNotification(message, type = 'info') {
    if (type === 'success') {
        playCuteSound('sparkle');
    }

    // Remove existing notifications
    const existing = document.querySelector('.notification');
    if (existing) existing.remove();
    
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
        <div class="notification-content">
            <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i>
            <span>${message}</span>
        </div>
        <button class="btn-icon btn-close-notification">
            <i class="fas fa-times"></i>
        </button>
    `;
    
    // Add styles
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: ${type === 'success' ? 'linear-gradient(45deg, #ff9fc2, #b99bdc)' :
                     type === 'error' ? 'linear-gradient(45deg, #ef8fa8, #d98ec8)' :
                     'linear-gradient(45deg, #FFB6C1, #B99BDC)'};
        color: white;
        padding: 12px 16px;
        border-radius: 1rem;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        box-shadow: 0 4px 20px rgba(255, 105, 180, 0.3);
        z-index: 10000;
        animation: slideIn 0.3s ease;
        max-width: 400px;
        backdrop-filter: blur(10px);
        border: 1px solid rgba(255, 255, 255, 0.2);
    `;
    
    // Add close button listener
    const closeBtn = notification.querySelector('.btn-close-notification');
    closeBtn.addEventListener('click', () => notification.remove());
    
    // Auto-remove after 5 seconds
    setTimeout(() => {
        if (notification.parentElement) {
            notification.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => notification.remove(), 300);
        }
    }, 5000);
    
    document.body.appendChild(notification);
    
    // Add CSS animations
    if (!document.querySelector('#notification-styles')) {
        const style = document.createElement('style');
        style.id = 'notification-styles';
        style.textContent = `
            @keyframes slideIn {
                from { transform: translateX(100%); opacity: 0; }
                to { transform: translateX(0); opacity: 1; }
            }
            @keyframes slideOut {
                from { transform: translateX(0); opacity: 1; }
                to { transform: translateX(100%); opacity: 0; }
            }
            .notification-content {
                display: flex;
                align-items: center;
                gap: 8px;
            }
        `;
        document.head.appendChild(style);
    }
}

// Keyboard Shortcuts
function handleKeyboardShortcuts(e) {
    // Ctrl+S to save
    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        if (typeof window.saveCurrentNote === 'function') {
            window.saveCurrentNote(false); // false = manual save
        }
    }
}

// Utility Functions
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Auto-save setup
function setupAutoSave() {
    // Trigger auto-save when changes are detected
    window.triggerAutoSave = function() {
        // Clear any existing timer
        if (state.autosaveTimer) {
            clearTimeout(state.autosaveTimer);
        }
        
        // Set new timer for 10 seconds
        state.autosaveTimer = setTimeout(() => {
            if (state.currentNote && state.unsavedChanges) {
                if (typeof window.saveCurrentNote === 'function') {
                    window.saveCurrentNote(true); // true = is autosave
                }
            }
        }, 10000);
    };
}

// Initialize auto-save
setupAutoSave();

// Make state available globally for editor.js
window.state = state;
window.elements = elements;