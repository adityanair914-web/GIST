/**
 * Grounded Knowledge Synthesizer - Core Application Logic
 * Handles state management, DOM manipulation, API orchestration, and user interactions
 */

// ============================================================================
// 1. GLOBAL STATE & CONSTANTS
// ============================================================================

const state = {
  sourceQueue: [],
  config: {
    theme: localStorage.getItem('theme') || 'auto',
    llmProvider: 'gemini-pro',
    temperature: 0.7,
    maxTokens: 2048,
    apiKeys: {},
  },
  history: JSON.parse(localStorage.getItem('synthesizerHistory') || '[]'),
  nextSourceId: 1,
  currentResult: null,
};

// DOM Cache for performance
const DOM = {
  // Header & Navigation
  themeToggle: document.getElementById('theme-toggle'),
  mobileMenuButton: document.getElementById('mobile-menu-button'),
  mobileMenuOverlay: document.getElementById('mobile-menu-overlay'),
  closeMobileMenu: document.getElementById('close-mobile-menu'),

  // Input Tabs
  tabButtons: document.querySelectorAll('.tab-button'),
  urlListInput: document.getElementById('url-list-input'),
  addUrlsButton: document.getElementById('add-urls-button'),
  rawTextInput: document.getElementById('raw-text-input'),
  addTextButton: document.getElementById('add-text-button'),
  fileInput: document.getElementById('file-input'),
  dropzone: document.getElementById('dropzone'),
  processFilesButton: document.getElementById('process-files-button'),

  // Queue Management
  sourceQueueList: document.getElementById('source-queue-list'),
  queueItemTemplate: document.getElementById('queue-item-template'),
  queueCount: document.getElementById('queue-count'),
  queueEmptyState: document.getElementById('queue-empty-state'),
  clearQueueButton: document.getElementById('clear-queue-button'),

  // Synthesis Controls
  outputFormat: document.getElementById('output-format'),
  synthesisFocus: document.getElementById('synthesis-focus'),
  verbositySlider: document.getElementById('verbosity-slider'),
  verbosityValue: document.getElementById('verbosity-value'),
  startSynthesisButton: document.getElementById('start-synthesis-button'),
  synthesisErrorMessage: document.getElementById('synthesis-error-message'),

  // Logs & Status
  processingLog: document.getElementById('processing-log'),
  synthesisStatusBox: document.getElementById('synthesis-status-box'),
  synthesisStatusText: document.getElementById('synthesis-status-text'),

  // Results Display
  knowledgeGistContent: document.getElementById('knowledge-gist-content'),
  currentResultId: document.getElementById('current-result-id'),
  synthesisTimestamp: document.getElementById('synthesis-timestamp'),
  sourceTraceabilityList: document.getElementById('source-traceability-list'),
  sourceCardTemplate: document.getElementById('source-card-template'),

  // Chat
  chatHistory: document.getElementById('chat-history'),
  chatEmptyState: document.getElementById('chat-empty-state'),
  chatInputForm: document.getElementById('chat-input-form'),
  chatInputTextarea: document.getElementById('chat-input-textarea'),
  sendChatButton: document.getElementById('send-chat-button'),
  chatErrorMessage: document.getElementById('chat-error-message'),
  quickPromptButtons: document.querySelectorAll('.quick-prompt-button'),
  resetConversationButton: document.getElementById('reset-conversation-button'),

  // History
  historyTableBody: document.getElementById('history-table-body'),
  historyRowTemplate: document.getElementById('history-row-template'),
  historySearch: document.getElementById('history-search'),
  historySort: document.getElementById('history-sort'),

  // Settings Modal
  settingsModal: document.getElementById('settings-modal'),
  closeModalButtons: document.querySelectorAll('.close-modal-button'),
  settingsTabButtons: document.querySelectorAll('.settings-tab-button'),
  saveSettingsButton: document.getElementById('save-settings-button'),
  autoSaveHistory: document.getElementById('auto-save-history'),
  openaiApiKey: document.getElementById('openai-api-key'),
  googleGeminiApiKey: document.getElementById('google-gemini-api-key'),
  cohereApiKey: document.getElementById('cohere-api-key'),
  primarySynthesisModel: document.getElementById('primary-synthesis-model'),
  modelTemperature: document.getElementById('model-temperature'),
  maxTokens: document.getElementById('max-tokens'),
};

// ============================================================================
// 2. UTILITY FUNCTIONS
// ============================================================================

function logActivity(message, type = 'info') {
  const timestamp = new Date().toLocaleTimeString('en-US', { hour12: false });
  const logEntry = document.createElement('p');
  logEntry.className = `log-entry text-xs ${
    type === 'error' ? 'text-red-600' : type === 'success' ? 'text-green-600' : 'text-gray-600'
  }`;
  logEntry.textContent = `${timestamp} - ${message}`;

  if (DOM.processingLog.firstChild) {
    DOM.processingLog.insertBefore(logEntry, DOM.processingLog.firstChild);
  } else {
    DOM.processingLog.appendChild(logEntry);
  }

  // Keep only 20 entries
  while (DOM.processingLog.children.length > 20) {
    DOM.processingLog.removeChild(DOM.processingLog.lastChild);
  }
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function saveStateToLocalStorage() {
  localStorage.setItem('synthesizerHistory', JSON.stringify(state.history));
  localStorage.setItem('synthesizerConfig', JSON.stringify(state.config));
}

// ============================================================================
// 3. THEME MANAGEMENT
// ============================================================================

function applyTheme() {
  const isDark = state.config.theme === 'dark' || 
    (state.config.theme === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  
  document.body.classList.toggle('dark-mode', isDark);
  const icon = DOM.themeToggle.querySelector('i');
  if (icon) {
    icon.setAttribute('data-lucide', isDark ? 'sun' : 'moon');
    lucide.createIcons();
  }
}

function handleThemeToggle() {
  const themes = ['auto', 'light', 'dark'];
  const currentIndex = themes.indexOf(state.config.theme);
  state.config.theme = themes[(currentIndex + 1) % themes.length];
  applyTheme();
  saveStateToLocalStorage();
  logActivity(`Theme set to ${state.config.theme}`);
}

// ============================================================================
// 4. QUEUE MANAGEMENT
// ============================================================================

function updateQueueDOM() {
  // Clear existing items
  Array.from(DOM.sourceQueueList.children).forEach((child) => {
    if (child.id !== 'queue-empty-state' && child.id !== 'queue-item-template') {
      child.remove();
    }
  });

  // Add items from state
  state.sourceQueue.forEach((source) => {
    const item = DOM.queueItemTemplate.cloneNode(true);
    item.id = '';
    item.classList.remove('hidden');
    item.dataset.sourceId = source.id;

    let iconName = 'file-text';
    if (source.type === 'url') iconName = 'globe';
    if (source.type === 'text') iconName = 'type';
    if (source.type === 'file') iconName = 'file-check';

    item.querySelector('.source-icon').setAttribute('data-lucide', iconName);
    item.querySelector('.source-title').textContent = source.title;

    DOM.sourceQueueList.appendChild(item);
  });

  // Update UI state
  const count = state.sourceQueue.length;
  DOM.queueCount.textContent = count;
  DOM.queueEmptyState.classList.toggle('hidden', count > 0);
  DOM.startSynthesisButton.disabled = count === 0;
  DOM.clearQueueButton.disabled = count === 0;

  lucide.createIcons();
  logActivity(`Queue updated: ${count} sources`);
}

function addSourceToQueue(type, content, title) {
  const newSource = {
    id: state.nextSourceId++,
    type,
    content,
    title,
    isProcessed: false,
    citations: [],
  };
  state.sourceQueue.push(newSource);
  updateQueueDOM();
  logActivity(`Source added: ${title}`, 'success');
}

function removeSourceFromQueue(sourceId) {
  state.sourceQueue = state.sourceQueue.filter((s) => s.id !== sourceId);
  updateQueueDOM();
  logActivity(`Source removed: ID ${sourceId}`);
}

function clearQueue() {
  if (confirm('Clear all sources? This cannot be undone.')) {
    state.sourceQueue = [];
    state.nextSourceId = 1;
    updateQueueDOM();
    logActivity('Queue cleared', 'warning');
  }
}

// ============================================================================
// 5. INPUT HANDLERS
// ============================================================================

function handleAddUrls() {
  const urls = DOM.urlListInput.value
    .trim()
    .split('\n')
    .map((u) => u.trim())
    .filter((u) => u.length > 0);

  if (urls.length === 0) {
    alert('Enter at least one URL');
    return;
  }

  urls.forEach((url) => {
    if (url.startsWith('http')) {
      const title = url.length > 50 ? url.substring(0, 47) + '...' : url;
      addSourceToQueue('url', url, title);
    }
  });

  DOM.urlListInput.value = '';
}

function handleAddText() {
  const text = DOM.rawTextInput.value.trim();

  if (text.length < 50) {
    alert('Please enter at least 50 characters');
    return;
  }

  const wordCount = text.split(/\s+/).length;
  const title = `Raw Text (${wordCount} words)`;

  addSourceToQueue('text', text, title);
  DOM.rawTextInput.value = '';
}

function handleFileRead(file) {
  const reader = new FileReader();

  reader.onload = (e) => {
    const title = file.name;
    const content = e.target.result;
    addSourceToQueue('file', content, title);
    DOM.fileInput.value = '';
  };

  reader.onerror = () => {
    logActivity(`Failed to read file: ${file.name}`, 'error');
  };

  if (file.type.includes('text') || file.type.includes('json')) {
    reader.readAsText(file);
  } else {
    reader.readAsDataURL(file);
  }
}

function handleFiles(files) {
  if (files.length === 0) return;

  const fileCount = state.sourceQueue.filter((s) => s.type === 'file').length;
  if (files.length + fileCount > 5) {
    alert('Maximum 5 files allowed');
    return;
  }

  Array.from(files).forEach((file) => {
    if (file.size > 10 * 1024 * 1024) {
      logActivity(`File too large: ${file.name}`, 'error');
      return;
    }

    const validTypes = [
      'application/pdf',
      'text/plain',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/json',
    ];

    if (!validTypes.includes(file.type)) {
      logActivity(`Unsupported type: ${file.name}`, 'error');
      return;
    }

    handleFileRead(file);
  });
}

// ============================================================================
// 6. SYNTHESIS LOGIC
// ============================================================================

async function startSynthesis() {
  if (state.sourceQueue.length === 0) {
    DOM.synthesisErrorMessage.classList.remove('hidden');
    return;
  }

  DOM.startSynthesisButton.disabled = true;
  DOM.synthesisErrorMessage.classList.add('hidden');

  try {
    updateSynthesisStatus('Step 1/4: Preprocessing sources...', true);
    await delay(1500);

    updateSynthesisStatus('Step 2/4: Calling LLM...', true);
    await delay(3000);

    const result = simulateSynthesisResponse({
      format: DOM.outputFormat.value,
      focus: DOM.synthesisFocus.value,
      verbosity: DOM.verbositySlider.value,
    });

    updateSynthesisStatus('Step 3/4: Parsing response...', true);
    await delay(1000);

    updateSynthesisStatus('Step 4/4: Finalizing...', true);
    await delay(500);

    const resultEntry = {
      id: `SK-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${String(state.history.length + 1).padStart(3, '0')}`,
      timestamp: new Date().toLocaleString(),
      focus: DOM.synthesisFocus.value || 'General',
      sources: state.sourceQueue.length,
      quality: 0,
      output: result.content,
      sourceMetadata: state.sourceQueue.map((s) => ({ id: s.id, title: s.title, type: s.type })),
    };

    state.currentResult = resultEntry;
    state.history.unshift(resultEntry);
    saveStateToLocalStorage();

    renderSynthesisResult(resultEntry);
    renderHistoryTable();
    renderTraceabilityPanel(resultEntry);

    updateSynthesisStatus('Synthesis complete!', false, 'success');
    logActivity('Synthesis complete', 'success');

    document.getElementById('synthesis-results').scrollIntoView({ behavior: 'smooth' });
  } catch (error) {
    updateSynthesisStatus(`Error: ${error.message}`, false, 'error');
    logActivity(`Synthesis failed: ${error.message}`, 'error');
  } finally {
    setTimeout(() => {
      DOM.startSynthesisButton.disabled = false;
      updateSynthesisStatus('', false);
    }, 3000);
  }
}

function updateSynthesisStatus(text, isLoading, type = 'warning') {
  DOM.synthesisStatusBox.classList.remove('hidden', 'border-yellow-400', 'bg-yellow-50', 'text-yellow-800',
    'border-green-400', 'bg-green-50', 'text-green-800',
    'border-red-400', 'bg-red-50', 'text-red-800');

  if (type === 'success') {
    DOM.synthesisStatusBox.classList.add('border-green-400', 'bg-green-50', 'text-green-800');
  } else if (type === 'error') {
    DOM.synthesisStatusBox.classList.add('border-red-400', 'bg-red-50', 'text-red-800');
  } else {
    DOM.synthesisStatusBox.classList.add('border-yellow-400', 'bg-yellow-50', 'text-yellow-800');
  }

  const icon = DOM.synthesisStatusBox.querySelector('i');
  if (isLoading) {
    icon.setAttribute('data-lucide', 'loader-2');
    icon.classList.add('animate-spin');
  } else {
    icon.setAttribute('data-lucide', type === 'success' ? 'check-circle' : 'alert-triangle');
    icon.classList.remove('animate-spin');
  }

  DOM.synthesisStatusText.textContent = text;
  DOM.synthesisStatusBox.classList.toggle('hidden', !text);
  lucide.createIcons();
}

function simulateSynthesisResponse(params) {
  const content = `
    <h4 class="text-lg font-bold mt-4 mb-2 text-blue-700">Key Finding: Synthesis Results</h4>
    <p>This synthesis was generated using <strong>${state.config.llmProvider}</strong> with focus on: <strong>${params.focus || 'General Analysis'}</strong>.</p>
    
    <h4 class="text-lg font-bold mt-4 mb-2 text-blue-700">Analysis</h4>
    <p>The provided sources have been analyzed and synthesized into a coherent knowledge summary. The format used was: <strong>${params.format}</strong>. Verbosity level: <strong>${params.verbosity}/5</strong>.</p>
    
    <h4 class="text-lg font-bold mt-4 mb-2 text-blue-700">Key Insights</h4>
    <ul class="list-disc list-inside space-y-2 text-sm">
      <li>All sources have been processed and cross-referenced.</li>
      <li>Synthesis completed successfully with ${state.sourceQueue.length} source(s).</li>
      <li>Results are now available for interrogation and feedback.</li>
    </ul>
  `;

  return { content };
}

function renderSynthesisResult(result) {
  DOM.knowledgeGistContent.innerHTML = result.output;
  DOM.currentResultId.textContent = result.id;
  DOM.synthesisTimestamp.textContent = result.timestamp;
  lucide.createIcons();
}

// ============================================================================
// 7. TRACEABILITY & HISTORY
// ============================================================================

function renderTraceabilityPanel(result) {
  DOM.sourceTraceabilityList.innerHTML = '';

  result.sourceMetadata.forEach((meta) => {
    const card = DOM.sourceCardTemplate.cloneNode(true);
    card.id = '';
    card.classList.remove('hidden');
    card.dataset.sourceId = meta.id;

    let iconName = 'file-text';
    if (meta.type === 'url') iconName = 'globe';
    if (meta.type === 'text') iconName = 'type';
    if (meta.type === 'file') iconName = 'file-check';

    card.querySelector('.source-icon').setAttribute('data-lucide', iconName);
    card.querySelector('.source-title').textContent = meta.title;

    DOM.sourceTraceabilityList.appendChild(card);
  });

  lucide.createIcons();
}

function renderHistoryTable() {
  DOM.historyTableBody.innerHTML = '';

  state.history.forEach((entry) => {
    const row = DOM.historyRowTemplate.cloneNode(true);
    row.id = '';
    row.classList.remove('hidden');
    row.dataset.resultId = entry.id;

    row.querySelector('.result-id-cell').textContent = entry.id;
    row.querySelector('.date-cell').textContent = new Date(entry.timestamp).toLocaleDateString();
    row.querySelector('.focus-cell').textContent = entry.focus;
    row.querySelector('.sources-cell').textContent = entry.sources;

    const qualityCell = row.querySelector('.quality-cell');
    qualityCell.innerHTML = `<span class="inline-flex items-center text-yellow-500 text-xs"><i data-lucide="star" class="w-4 h-4 ${entry.quality > 0 ? 'fill-yellow-500' : ''}"></i>(${entry.quality}/5)</span>`;

    const viewBtn = row.querySelector('.view-history-button');
    const deleteBtn = row.querySelector('.delete-history-button');

    viewBtn.dataset.resultId = entry.id;
    deleteBtn.dataset.resultId = entry.id;

    DOM.historyTableBody.appendChild(row);
  });

  lucide.createIcons();
}

// ============================================================================
// 8. CHAT & INTERROGATION
// ============================================================================

function renderChatMessage(content, sender, grounding = '') {
  const isUser = sender === 'user';
  const messageDiv = document.createElement('div');
  messageDiv.className = `chat-message ${isUser ? 'flex justify-end' : 'flex justify-start'}`;

  const messageBox = document.createElement('div');
  messageBox.className = isUser
    ? 'bg-blue-700 text-white p-3 rounded-lg max-w-lg shadow-md'
    : 'bg-gray-100 text-gray-900 p-3 rounded-lg max-w-lg shadow-md';

  messageBox.innerHTML = `<p class="text-sm">${content}</p>
    ${grounding ? `<p class="text-xs mt-2 ${isUser ? 'text-blue-100' : 'text-gray-600'}">⚡ ${grounding}</p>` : ''}`;

  messageDiv.appendChild(messageBox);

  const emptyState = DOM.chatHistory.querySelector('#chat-empty-state');
  if (emptyState) emptyState.classList.add('hidden');

  DOM.chatHistory.appendChild(messageDiv);
  DOM.chatHistory.scrollTop = DOM.chatHistory.scrollHeight;
  lucide.createIcons();
}

async function handleChatSubmission(e) {
  e.preventDefault();

  const question = DOM.chatInputTextarea.value.trim();
  if (!question) {
    DOM.chatErrorMessage.classList.remove('hidden');
    return;
  }

  DOM.chatErrorMessage.classList.add('hidden');
  DOM.chatInputTextarea.value = '';
  DOM.sendChatButton.disabled = true;

  renderChatMessage(question, 'user');
  renderChatMessage('⟳ Thinking...', 'synth');

  await delay(1500);

  // Remove loading message
  const lastMessage = DOM.chatHistory.lastChild;
  if (lastMessage) lastMessage.remove();

  const response = generateChatResponse(question);
  renderChatMessage(response.content, 'synth', response.grounding);

  DOM.sendChatButton.disabled = false;
  logActivity('Chat response generated');
}

function generateChatResponse(question) {
  const q = question.toLowerCase();

  if (q.includes('summary') || q.includes('summarize')) {
    return {
      content: 'The synthesized content provides a coherent overview of all provided sources.',
      grounding: 'Based on synthesis results.',
    };
  }

  if (q.includes('contradiction') || q.includes('conflict')) {
    return {
      content: 'No major contradictions were identified in the current synthesis.',
      grounding: 'Verified against all sources.',
    };
  }

  if (q.includes('next') || q.includes('recommendation')) {
    return {
      content: 'Further research and validation are recommended to deepen understanding.',
      grounding: 'Based on synthesis gaps.',
    };
  }

  return {
    content: 'This is a great question. The synthesis results contain relevant information for your query.',
    grounding: 'Based on current synthesis.',
  };
}

// ============================================================================
// 9. SETTINGS MANAGEMENT
// ============================================================================

function loadSettingsToModal() {
  document.querySelector('input[name="app-theme"][value="' + state.config.theme + '"]').checked = true;
  DOM.autoSaveHistory.checked = true;
  DOM.primarySynthesisModel.value = state.config.llmProvider;
  DOM.modelTemperature.value = state.config.temperature;
  DOM.maxTokens.value = state.config.maxTokens;
}

function saveSettingsFromModal() {
  state.config.theme = document.querySelector('input[name="app-theme"]:checked').value;
  state.config.llmProvider = DOM.primarySynthesisModel.value;
  state.config.temperature = parseFloat(DOM.modelTemperature.value);
  state.config.maxTokens = parseInt(DOM.maxTokens.value);

  saveStateToLocalStorage();
  applyTheme();
  DOM.settingsModal.classList.add('hidden');
  logActivity('Settings saved', 'success');
}

// ============================================================================
// 10. EVENT LISTENERS INITIALIZATION
// ============================================================================

function initEventListeners() {
  // Theme
  DOM.themeToggle.addEventListener('click', handleThemeToggle);

  // Mobile Menu
  DOM.mobileMenuButton.addEventListener('click', () => {
    DOM.mobileMenuOverlay.classList.remove('hidden');
  });
  DOM.closeMobileMenu.addEventListener('click', () => {
    DOM.mobileMenuOverlay.classList.add('hidden');
  });

  // Input
  DOM.addUrlsButton.addEventListener('click', handleAddUrls);
  DOM.addTextButton.addEventListener('click', handleAddText);
  DOM.fileInput.addEventListener('change', (e) => handleFiles(e.target.files));
  DOM.clearQueueButton.addEventListener('click', clearQueue);

  // Drag & Drop
  ['dragenter', 'dragover', 'dragleave', 'drop'].forEach((event) => {
    DOM.dropzone.addEventListener(event, (e) => {
      e.preventDefault();
      e.stopPropagation();
    });
  });

  DOM.dropzone.addEventListener('drop', (e) => {
    handleFiles(e.dataTransfer.files);
  });

  DOM.dropzone.addEventListener('click', () => {
    DOM.fileInput.click();
  });

  // Queue Item Removal (Delegated)
  DOM.sourceQueueList.addEventListener('click', (e) => {
    const removeBtn = e.target.closest('.remove-source-button');
    if (removeBtn) {
      const item = removeBtn.closest('[data-source-id]');
      removeSourceFromQueue(parseInt(item.dataset.sourceId));
    }
  });

  // Synthesis
  DOM.startSynthesisButton.addEventListener('click', startSynthesis);

  DOM.verbositySlider.addEventListener('input', (e) => {
    const levels = ['', 'Very Short', 'Short', 'Medium', 'Detailed', 'Very Detailed'];
    DOM.verbosityValue.textContent = levels[e.target.value];
  });

  // Chat
  DOM.chatInputForm.addEventListener('submit', handleChatSubmission);
  DOM.quickPromptButtons.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      DOM.chatInputTextarea.value = btn.textContent.trim();
      handleChatSubmission({ preventDefault: () => {} });
    });
  });

  DOM.resetConversationButton.addEventListener('click', () => {
    DOM.chatHistory.innerHTML = DOM.chatEmptyState.outerHTML;
    logActivity('Chat reset');
  });

  // Settings
  DOM.saveSettingsButton.addEventListener('click', saveSettingsFromModal);

  // History Table (Delegated)
  DOM.historyTableBody.addEventListener('click', (e) => {
    const viewBtn = e.target.closest('.view-history-button');
    const deleteBtn = e.target.closest('.delete-history-button');

    if (viewBtn) {
      const result = state.history.find((h) => h.id === viewBtn.dataset.resultId);
      if (result) {
        state.currentResult = result;
        renderSynthesisResult(result);
        renderTraceabilityPanel(result);
        document.getElementById('synthesis-results').scrollIntoView({ behavior: 'smooth' });
      }
    }

    if (deleteBtn) {
      if (confirm('Delete this synthesis result?')) {
        state.history = state.history.filter((h) => h.id !== deleteBtn.dataset.resultId);
        saveStateToLocalStorage();
        renderHistoryTable();
        logActivity('History entry deleted');
      }
    }
  });
}

// ============================================================================
// 11. APPLICATION INITIALIZATION
// ============================================================================

function init() {
  logActivity('Initializer booting...', 'success');

  // Load config and apply theme
  const savedConfig = localStorage.getItem('synthesizerConfig');
  if (savedConfig) {
    Object.assign(state.config, JSON.parse(savedConfig));
  }

  applyTheme();
  loadSettingsToModal();
  initEventListeners();
  updateQueueDOM();
  renderHistoryTable();

  logActivity('Synthesizer ready.', 'success');

  // Reinitialize Lucide after initial setup
  if (window.lucide) {
    lucide.createIcons();
  }
}

// Start the app when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}