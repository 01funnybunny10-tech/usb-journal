/* Single source of truth for USB Journal themes, fonts, and defaults */
(function () {
  const FONTS = {
    sans: {
      id: 'sans',
      label: 'Clean Sans',
      stack: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      note: 'Inter'
    },
    mono: {
      id: 'mono',
      label: 'Terminal Mono',
      stack: '"JetBrains Mono", "Cascadia Mono", Consolas, "Courier New", monospace',
      note: 'JetBrains Mono'
    },
    rounded: {
      id: 'rounded',
      label: 'Soft Rounded',
      stack: '"Quicksand", "Segoe UI", "Trebuchet MS", sans-serif',
      note: 'Quicksand'
    },
    serif: {
      id: 'serif',
      label: 'Classic Serif',
      stack: '"Lora", Georgia, "Palatino Linotype", "Book Antiqua", serif',
      note: 'Lora'
    },
    typewriter: {
      id: 'typewriter',
      label: 'Typewriter',
      stack: '"Special Elite", "Courier New", Courier, monospace',
      note: 'Special Elite'
    },
    handwriting: {
      id: 'handwriting',
      label: 'Handwriting',
      stack: '"Patrick Hand", "Segoe Print", "Bradley Hand", cursive',
      note: 'Patrick Hand'
    }
  };

  const THEMES = {
    midnight: {
      id: 'midnight',
      label: 'Midnight',
      description: 'Clean dark studio',
      defaultFont: 'sans',
      defaultTexture: 'none',
      icon: 'assets/icon-midnight.png',
      swatches: ['#121212', '#181818', '#1db954']
    },
    terminal: {
      id: 'terminal',
      label: 'Terminal',
      description: 'Phosphor CRT glow',
      defaultFont: 'mono',
      defaultTexture: 'scanlines',
      icon: 'assets/icon-terminal.png',
      swatches: ['#0a0f0b', '#101a12', '#33ff66']
    },
    cute: {
      id: 'cute',
      label: 'Cute',
      description: 'Blush pastel diary',
      defaultFont: 'rounded',
      defaultTexture: 'dots',
      icon: 'assets/icon-cute.png',
      swatches: ['#fff5f7', '#ffe9ef', '#e27d96']
    },
    vintage: {
      id: 'vintage',
      label: 'Vintage',
      description: 'Aged parchment ink',
      defaultFont: 'serif',
      defaultTexture: 'ruled',
      icon: 'assets/icon-vintage.png',
      swatches: ['#f3ead3', '#e8dcc0', '#8b4513']
    }
  };

  const EDITOR_WIDTHS = {
    focused: '680px',
    comfort: '840px',
    wide: '1080px',
    full: '100%'
  };

  const DEFAULT_SETTINGS = {
    theme: 'midnight',
    font: 'auto',
    fontSize: 16,
    lineHeight: 1.7,
    editorWidth: 'comfort',
    texture: 'theme',
    autoSave: false,
    sidebarVisible: true
  };

  window.JOURNAL_THEMES = {
    FONTS,
    THEMES,
    EDITOR_WIDTHS,
    DEFAULT_SETTINGS
  };
})();
