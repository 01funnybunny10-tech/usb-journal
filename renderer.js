/* USB Journal Renderer Logic */
(function () {
  const { FONTS, THEMES, EDITOR_WIDTHS, DEFAULT_SETTINGS } = window.JOURNAL_THEMES;

  let currentFolder = null;
  let currentFile = null;
  let files = [];
  let isDirty = false;
  let settings = { ...DEFAULT_SETTINGS };
  let autoSaveTimer = null;
  let fontSizeSaveTimer = null;

  // DOM Elements
  const root = document.documentElement;
  const body = document.body;
  const appFavicon = document.getElementById('appFavicon');
  const brandIcon = document.getElementById('brandIcon');
  const emptyIcon = document.getElementById('emptyIcon');
  const folderLabel = document.getElementById('folderLabel');
  const fileList = document.getElementById('fileList');
  const entryCount = document.getElementById('entryCount');
  const searchInput = document.getElementById('searchInput');
  const currentTitle = document.getElementById('currentTitle');
  const statusText = document.getElementById('statusText');
  const editorShell = document.getElementById('editorShell');
  const editor = document.getElementById('editor');
  const emptyState = document.getElementById('emptyState');
  const emptyHeading = document.getElementById('emptyHeading');
  const emptyDesc = document.getElementById('emptyDesc');
  const emptyOpenBtn = document.getElementById('emptyOpenBtn');
  const emptyNewBtn = document.getElementById('emptyNewBtn');
  const saveBtn = document.getElementById('saveBtn');
  const deleteBtn = document.getElementById('deleteBtn');

  // Status bar
  const wordCountEl = document.getElementById('wordCount');
  const charCountEl = document.getElementById('charCount');
  const lineCountEl = document.getElementById('lineCount');
  const statusThemeBtn = document.getElementById('statusThemeBtn');

  // New Entry Modal
  const newEntryModal = document.getElementById('newEntryModal');
  const newEntryForm = document.getElementById('newEntryForm');
  const newEntryName = document.getElementById('newEntryName');
  const newEntryError = document.getElementById('newEntryError');
  const newEntryCancel = document.getElementById('newEntryCancel');

  // New Folder Modal
  const newFolderModal = document.getElementById('newFolderModal');
  const newFolderForm = document.getElementById('newFolderForm');
  const newFolderName = document.getElementById('newFolderName');
  const newFolderParentLabel = document.getElementById('newFolderParentLabel');
  const chooseFolderParentBtn = document.getElementById('chooseFolderParentBtn');
  const newFolderError = document.getElementById('newFolderError');
  const newFolderCancel = document.getElementById('newFolderCancel');
  let pendingParentFolder = null;

  // Settings Drawer
  const settingsDrawer = document.getElementById('settingsDrawer');
  const settingsBackdrop = document.getElementById('settingsBackdrop');
  const themeGrid = document.getElementById('themeGrid');
  const fontSelect = document.getElementById('fontSelect');
  const resetFontBtn = document.getElementById('resetFontBtn');
  const fontSizeRange = document.getElementById('fontSizeRange');
  const fontSizeValue = document.getElementById('fontSizeValue');
  const lineHeightGroup = document.getElementById('lineHeightGroup');
  const editorWidthGroup = document.getElementById('editorWidthGroup');
  const textureSelect = document.getElementById('textureSelect');
  const autoSaveToggle = document.getElementById('autoSaveToggle');

  function getActiveTheme() {
    return THEMES[settings.theme] || THEMES.midnight;
  }

  function getEffectiveFontId() {
    if (settings.font !== 'auto' && FONTS[settings.font]) {
      return settings.font;
    }
    return getActiveTheme().defaultFont;
  }

  function getEffectiveTexture() {
    if (settings.texture === 'theme') {
      return getActiveTheme().defaultTexture;
    }
    return settings.texture;
  }

  function applySettingsToDOM() {
    const theme = getActiveTheme();
    const fontId = getEffectiveFontId();
    const font = FONTS[fontId] || FONTS.sans;
    const texture = getEffectiveTexture();

    root.setAttribute('data-theme', theme.id);
    body.setAttribute('data-texture', texture);
    body.classList.toggle('sidebar-hidden', !settings.sidebarVisible);

    const iconSrc = theme.icon || 'assets/icon-midnight.png';
    if (appFavicon) appFavicon.href = iconSrc;
    if (brandIcon) brandIcon.src = iconSrc;
    if (emptyIcon) emptyIcon.src = iconSrc;

    // Apply font: editor and UI both follow the paired/overridden font for cohesive theme feel
    root.style.setProperty('--font-editor', font.stack);
    root.style.setProperty('--font-ui', font.stack);
    root.style.setProperty('--editor-size', `${settings.fontSize}px`);
    root.style.setProperty('--editor-line-height', String(settings.lineHeight));
    root.style.setProperty('--editor-max-width', EDITOR_WIDTHS[settings.editorWidth] || EDITOR_WIDTHS.comfort);

    // Sync Settings drawer UI
    themeGrid.querySelectorAll('.theme-card').forEach((card) => {
      card.classList.toggle('active', card.dataset.themeId === theme.id);
    });

    const autoOpt = fontSelect.querySelector('option[value="auto"]');
    if (autoOpt) {
      const themeDefaultFont = FONTS[theme.defaultFont];
      autoOpt.textContent = `Match theme (${themeDefaultFont ? themeDefaultFont.label : 'Auto'})`;
    }
    fontSelect.value = settings.font;
    resetFontBtn.style.display = settings.font === 'auto' ? 'none' : 'inline-flex';

    fontSizeRange.value = String(settings.fontSize);
    fontSizeValue.textContent = `${settings.fontSize}px`;

    lineHeightGroup.querySelectorAll('button').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.value) === Number(settings.lineHeight));
    });

    editorWidthGroup.querySelectorAll('button').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.value === settings.editorWidth);
    });

    textureSelect.value = settings.texture;
    autoSaveToggle.checked = Boolean(settings.autoSave);

    statusThemeBtn.textContent = `${theme.label} · ${font.label}`;
  }

  async function updateSettings(partial, skipPersist) {
    settings = { ...settings, ...partial };
    applySettingsToDOM();
    if (!skipPersist) {
      try {
        settings = await window.journalAPI.saveSettings(partial);
        applySettingsToDOM();
      } catch (err) {
        console.error('Failed to save settings:', err);
      }
    }
  }

  function buildThemeCards() {
    themeGrid.innerHTML = '';
    Object.values(THEMES).forEach((theme) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'theme-card';
      card.dataset.themeId = theme.id;

      const preview = document.createElement('div');
      preview.className = 'theme-preview';

      const side = document.createElement('div');
      side.className = 'theme-preview-side';
      side.style.background = theme.swatches[1];

      const mainPreview = document.createElement('div');
      mainPreview.className = 'theme-preview-main';
      mainPreview.style.background = theme.swatches[0];
      mainPreview.style.color = theme.swatches[2];
      mainPreview.style.fontFamily = FONTS[theme.defaultFont].stack;
      mainPreview.textContent = 'Aa';

      preview.appendChild(side);
      preview.appendChild(mainPreview);

      const name = document.createElement('span');
      name.className = 'theme-card-name';
      name.textContent = theme.label;

      const desc = document.createElement('span');
      desc.className = 'theme-card-desc';
      desc.textContent = theme.description;

      card.appendChild(preview);
      card.appendChild(name);
      card.appendChild(desc);

      card.addEventListener('click', () => updateSettings({ theme: theme.id }));
      themeGrid.appendChild(card);
    });
  }

  function buildFontSelect() {
    fontSelect.innerHTML = '';
    const autoOpt = document.createElement('option');
    autoOpt.value = 'auto';
    autoOpt.textContent = 'Match theme (Auto)';
    fontSelect.appendChild(autoOpt);

    Object.values(FONTS).forEach((font) => {
      const opt = document.createElement('option');
      opt.value = font.id;
      opt.textContent = `${font.label} — ${font.note}`;
      fontSelect.appendChild(opt);
    });
  }

  function updateStats() {
    const text = editor.value || '';
    const trimmed = text.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    const chars = text.length;
    const lines = text ? text.split(/\r\n|\r|\n/).length : 1;
    wordCountEl.textContent = `${words} ${words === 1 ? 'word' : 'words'}`;
    charCountEl.textContent = `${chars} ${chars === 1 ? 'char' : 'chars'}`;
    lineCountEl.textContent = `${lines} ${lines === 1 ? 'line' : 'lines'}`;
  }

  function setStatus(message, dirty) {
    statusText.textContent = message;
    statusText.classList.toggle('dirty', Boolean(dirty));
  }

  function openSettingsDrawer() {
    settingsDrawer.classList.add('open');
    settingsBackdrop.classList.add('open');
  }

  function closeSettingsDrawer() {
    settingsDrawer.classList.remove('open');
    settingsBackdrop.classList.remove('open');
  }

  function getTodayFilename() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}.txt`;
  }

  function openNewEntryModal() {
    const defaultName = getTodayFilename();
    newEntryError.textContent = '';
    newEntryName.value = defaultName;
    newEntryModal.classList.add('open');
    newEntryName.focus();
    newEntryName.setSelectionRange(0, defaultName.length - 4);
  }

  function closeNewEntryModal() {
    newEntryModal.classList.remove('open');
    newEntryError.textContent = '';
  }

  function updateNewFolderParentUI(parentPath) {
    pendingParentFolder = parentPath || null;
    newFolderParentLabel.textContent = pendingParentFolder || 'No location selected';
    newFolderParentLabel.title = pendingParentFolder || '';
    chooseFolderParentBtn.textContent = pendingParentFolder ? 'Change' : 'Browse';
  }

  async function openNewFolderModal() {
    let parent = currentFolder;
    if (!parent) {
      parent = await window.journalAPI.chooseParentFolder();
      if (!parent) return;
    }
    updateNewFolderParentUI(parent);
    newFolderError.textContent = '';
    newFolderName.value = '';
    newFolderModal.classList.add('open');
    newFolderName.focus();
  }

  function closeNewFolderModal() {
    newFolderModal.classList.remove('open');
    newFolderError.textContent = '';
  }

  function formatDate(iso) {
    return new Date(iso).toLocaleDateString(undefined, {
      year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
    });
  }

  function showEmptyState(heading, desc, showNewButton) {
    editorShell.style.display = 'none';
    emptyState.style.display = 'flex';
    emptyHeading.textContent = heading;
    emptyDesc.textContent = desc;
    emptyNewBtn.style.display = showNewButton ? 'inline-flex' : 'none';
    emptyOpenBtn.textContent = showNewButton ? 'Change Folder' : 'Select USB Folder';
    saveBtn.disabled = true;
    deleteBtn.disabled = true;
    updateStats();
  }

  function renderFiles() {
    const q = searchInput.value.toLowerCase();
    const visible = files.filter((f) => f.name.toLowerCase().includes(q));
    fileList.innerHTML = '';

    visible.forEach((f) => {
      const item = document.createElement('div');
      item.className = 'file-item' + (f.name === currentFile ? ' active' : '');

      const nameEl = document.createElement('div');
      nameEl.className = 'file-name';
      nameEl.textContent = f.name;

      const dateEl = document.createElement('div');
      dateEl.className = 'file-date';
      dateEl.textContent = formatDate(f.date);

      item.appendChild(nameEl);
      item.appendChild(dateEl);
      item.addEventListener('click', () => openFile(f.name));
      fileList.appendChild(item);
    });

    const total = files.length;
    entryCount.textContent = `${total} ${total === 1 ? 'entry' : 'entries'}`;
  }

  async function loadFolder(folder) {
    currentFolder = folder;
    folderLabel.textContent = folder;
    folderLabel.title = folder;
    files = await window.journalAPI.listFiles(folder);
    renderFiles();

    if (files.length > 0 && !currentFile) {
      await openFile(files[0].name);
    } else if (files.length === 0) {
      currentFile = null;
      currentTitle.textContent = 'No entries yet';
      setStatus('', false);
      showEmptyState(
        'This folder is empty',
        'No .txt files found here yet. Create your first journal entry to start writing.',
        true
      );
    }
  }

  async function openFile(name) {
    if (isDirty && name !== currentFile && !confirm('You have unsaved changes. Switch entry anyway?')) {
      return;
    }
    clearTimeout(autoSaveTimer);
    currentFile = name;
    const content = await window.journalAPI.readFile(currentFolder, name);
    editor.value = content;
    editorShell.style.display = 'flex';
    emptyState.style.display = 'none';
    currentTitle.textContent = name;
    setStatus('', false);
    saveBtn.disabled = false;
    deleteBtn.disabled = false;
    isDirty = false;
    updateStats();
    renderFiles();
  }

  async function saveCurrent(silent) {
    if (!currentFolder || !currentFile) return;
    clearTimeout(autoSaveTimer);
    await window.journalAPI.saveFile(currentFolder, currentFile, editor.value);
    isDirty = false;
    setStatus(silent ? '• Auto-saved' : '• Saved', false);
    files = await window.journalAPI.listFiles(currentFolder);
    renderFiles();
  }

  async function pickFolder() {
    const folder = await window.journalAPI.selectFolder();
    if (folder) {
      currentFile = null;
      isDirty = false;
      await loadFolder(folder);
    }
  }

  function handleNewClick() {
    if (!currentFolder) return pickFolder();
    if (isDirty && !confirm('You have unsaved changes. Create a new entry anyway?')) return;
    openNewEntryModal();
  }

  // Event listeners — main UI
  document.getElementById('openFolderBtn').addEventListener('click', pickFolder);
  document.getElementById('newFolderBtn').addEventListener('click', openNewFolderModal);
  emptyOpenBtn.addEventListener('click', pickFolder);
  emptyNewBtn.addEventListener('click', handleNewClick);
  document.getElementById('emptySettingsBtn').addEventListener('click', openSettingsDrawer);
  document.getElementById('refreshBtn').addEventListener('click', () => currentFolder && loadFolder(currentFolder));
  document.getElementById('newBtn').addEventListener('click', handleNewClick);
  document.getElementById('openSettingsBtn').addEventListener('click', openSettingsDrawer);
  statusThemeBtn.addEventListener('click', openSettingsDrawer);
  document.getElementById('closeSettingsBtn').addEventListener('click', closeSettingsDrawer);
  document.getElementById('doneSettingsBtn').addEventListener('click', closeSettingsDrawer);
  settingsBackdrop.addEventListener('click', closeSettingsDrawer);
  document.getElementById('toggleSidebarBtn').addEventListener('click', () => {
    updateSettings({ sidebarVisible: !settings.sidebarVisible });
  });

  searchInput.addEventListener('input', renderFiles);
  saveBtn.addEventListener('click', () => saveCurrent(false));

  // New Entry Modal events
  newEntryCancel.addEventListener('click', closeNewEntryModal);
  newEntryModal.addEventListener('click', (e) => {
    if (e.target === newEntryModal) closeNewEntryModal();
  });

  newEntryForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const raw = newEntryName.value.trim();
    if (!raw) {
      newEntryError.textContent = 'Please enter a filename.';
      return;
    }
    if (/[<>:"/\\|?*\x00-\x1f]/.test(raw)) {
      newEntryError.textContent = 'Filename cannot contain < > : " / \\ | ? *';
      return;
    }
    const targetName = raw.toLowerCase().endsWith('.txt') ? raw : `${raw}.txt`;
    if (files.some((f) => f.name.toLowerCase() === targetName.toLowerCase())) {
      newEntryError.textContent = `"${targetName}" already exists.`;
      return;
    }
    try {
      const savedName = await window.journalAPI.saveFile(currentFolder, targetName, '');
      isDirty = false;
      currentFile = savedName;
      closeNewEntryModal();
      await loadFolder(currentFolder);
      await openFile(savedName);
      editor.focus();
    } catch (err) {
      newEntryError.textContent = `Could not create entry: ${err.message || err}`;
    }
  });

  // New Folder Modal events
  newFolderCancel.addEventListener('click', closeNewFolderModal);
  newFolderModal.addEventListener('click', (e) => {
    if (e.target === newFolderModal) closeNewFolderModal();
  });

  chooseFolderParentBtn.addEventListener('click', async () => {
    const picked = await window.journalAPI.chooseParentFolder(pendingParentFolder);
    if (picked) {
      updateNewFolderParentUI(picked);
      newFolderError.textContent = '';
    }
  });

  newFolderForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const raw = newFolderName.value.trim();
    if (!pendingParentFolder) {
      newFolderError.textContent = 'Please choose a location first.';
      return;
    }
    if (!raw || raw === '.' || raw === '..') {
      newFolderError.textContent = 'Please enter a valid folder name.';
      return;
    }
    if (/[<>:"/\\|?*\x00-\x1f]/.test(raw)) {
      newFolderError.textContent = 'Folder name cannot contain < > : " / \\ | ? *';
      return;
    }
    if (/[. ]$/.test(raw)) {
      newFolderError.textContent = 'Folder name cannot end with a space or period.';
      return;
    }
    if (isDirty && !confirm('You have unsaved changes. Switch to the new folder anyway?')) {
      return;
    }
    try {
      const createdPath = await window.journalAPI.createFolder(pendingParentFolder, raw);
      clearTimeout(autoSaveTimer);
      isDirty = false;
      currentFile = null;
      closeNewFolderModal();
      await loadFolder(createdPath);
    } catch (err) {
      const msg = (err && err.message ? err.message : String(err)).replace(/^Error invoking remote method '[^']+':\s*(Error:\s*)?/, '');
      newFolderError.textContent = msg;
    }
  });

  deleteBtn.addEventListener('click', async () => {
    if (!currentFolder || !currentFile) return;
    if (!confirm(`Delete "${currentFile}" permanently from your USB stick?`)) return;
    clearTimeout(autoSaveTimer);
    await window.journalAPI.deleteFile(currentFolder, currentFile);
    currentFile = null;
    isDirty = false;
    await loadFolder(currentFolder);
  });

  editor.addEventListener('input', () => {
    isDirty = true;
    setStatus('• Unsaved changes', true);
    updateStats();
    if (settings.autoSave && currentFolder && currentFile) {
      clearTimeout(autoSaveTimer);
      autoSaveTimer = setTimeout(() => {
        if (isDirty) saveCurrent(true);
      }, 1500);
    }
  });

  // Settings Drawer events
  fontSelect.addEventListener('change', () => updateSettings({ font: fontSelect.value }));
  resetFontBtn.addEventListener('click', () => updateSettings({ font: 'auto' }));

  fontSizeRange.addEventListener('input', () => {
    const val = Number(fontSizeRange.value);
    updateSettings({ fontSize: val }, true);
    clearTimeout(fontSizeSaveTimer);
    fontSizeSaveTimer = setTimeout(() => {
      window.journalAPI.saveSettings({ fontSize: val });
    }, 180);
  });

  lineHeightGroup.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-value]');
    if (!btn) return;
    updateSettings({ lineHeight: Number(btn.dataset.value) });
  });

  editorWidthGroup.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-value]');
    if (!btn) return;
    updateSettings({ editorWidth: btn.dataset.value });
  });

  textureSelect.addEventListener('change', () => updateSettings({ texture: textureSelect.value }));
  autoSaveToggle.addEventListener('change', () => updateSettings({ autoSave: autoSaveToggle.checked }));

  document.getElementById('resetSettingsBtn').addEventListener('click', () => {
    updateSettings({ ...DEFAULT_SETTINGS });
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (newFolderModal.classList.contains('open')) {
        closeNewFolderModal();
      } else if (newEntryModal.classList.contains('open')) {
        closeNewEntryModal();
      } else if (settingsDrawer.classList.contains('open')) {
        closeSettingsDrawer();
      }
      return;
    }

    const mod = e.ctrlKey || e.metaKey;
    if (!mod) return;

    const key = e.key.toLowerCase();
    if (key === 's') {
      e.preventDefault();
      saveCurrent(false);
    } else if (key === 'n') {
      e.preventDefault();
      handleNewClick();
    } else if (key === 'b') {
      e.preventDefault();
      updateSettings({ sidebarVisible: !settings.sidebarVisible });
    } else if (key === ',') {
      e.preventDefault();
      if (settingsDrawer.classList.contains('open')) {
        closeSettingsDrawer();
      } else {
        openSettingsDrawer();
      }
    }
  });

  // Startup
  (async () => {
    buildThemeCards();
    buildFontSelect();
    try {
      const savedSettings = await window.journalAPI.getSettings();
      if (savedSettings) settings = { ...DEFAULT_SETTINGS, ...savedSettings };
    } catch (err) {
      console.error('Failed to load settings:', err);
    }
    applySettingsToDOM();
    updateStats();

    const savedFolder = await window.journalAPI.getSavedFolder();
    if (savedFolder) await loadFolder(savedFolder);
  })();
})();
