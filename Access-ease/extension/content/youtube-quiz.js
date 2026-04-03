// content/youtube-quiz.js - Access-Ease Video Pop Quiz & Transcript Manager

class YouTubeTranscriptDownloader {
  constructor() {
    this.transcriptData = [];
  }

  waitForElement(selector, timeout = 5000) {
    return new Promise((resolve, reject) => {
      const element = document.querySelector(selector);
      if (element) { resolve(element); return; }
      const observer = new MutationObserver((mutations, obs) => {
        const element = document.querySelector(selector);
        if (element) { obs.disconnect(); resolve(element); }
      });
      observer.observe(document.body, { childList: true, subtree: true });
      setTimeout(() => {
        observer.disconnect();
        reject(new Error(`Element ${selector} not found within ${timeout}ms`));
      }, timeout);
    });
  }

  isTranscriptVisible() {
    return document.querySelectorAll('.segment').length > 0;
  }

  isTranscriptButtonAvailable() {
    const btn = document.querySelector('button[aria-label="Show transcript"]');
    return btn && btn.offsetParent !== null;
  }

  async clickMoreButton() {
    try {
      if (this.isTranscriptButtonAvailable()) return true;
      const moreBtn = document.querySelector('tp-yt-paper-button#expand');
      if (moreBtn && moreBtn.textContent.includes('more')) {
        moreBtn.click();
        await new Promise(resolve => setTimeout(resolve, 500));
        return true;
      }
    } catch (e) {}
    return false;
  }

  async clickShowTranscript() {
    try {
      if (this.isTranscriptVisible()) return true;
      const btn = await this.waitForElement('button[aria-label="Show transcript"]', 3000);
      if (btn) {
        btn.click();
        await new Promise(resolve => setTimeout(resolve, 1000));
        return true;
      }
    } catch (e) { return false; }
  }

  async extractTranscript() {
    try {
      if (!this.isTranscriptVisible()) {
        await this.waitForElement('.segment', 3000);
      }
      await new Promise(resolve => setTimeout(resolve, 500));
      const segments = document.querySelectorAll(".segment");
      if (segments.length === 0) throw new Error('No transcript segments found');
      
      let transcript = [];
      segments.forEach(segment => transcript.push(segment.innerText.trim()));
      return transcript;
    } catch (error) {
      console.error('Extraction error:', error);
      return [];
    }
  }
}

class AccessEaseQuizManager {
  constructor() {
    this.videoElement = null;
    this.quizTriggered = false;
    this.transcriptDownloader = new YouTubeTranscriptDownloader();
    this.transcriptData = [];
    this.injectAnimations();
    this.init();
  }

  injectAnimations() {
    if (!document.getElementById('ae-quiz-animations')) {
      const style = document.createElement('style');
      style.id = 'ae-quiz-animations';
      style.textContent = `
        @keyframes loadingSlide {
          0% { left: -40%; }
          100% { left: 100%; }
        }
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-5px); }
          75% { transform: translateX(5px); }
        }
      `;
      document.head.appendChild(style);
    }
  }

  async init() {
    try {
      this.videoElement = await this.transcriptDownloader.waitForElement('video', 10000);
      this.setupVideoListener();
    } catch (error) {
      console.log("Access-Ease: No video element found.");
    }
  }

  setupVideoListener() {
    this.videoElement.addEventListener('timeupdate', async () => {
      if (this.videoElement.currentTime >= 10 && this.videoElement.currentTime < 11 && !this.quizTriggered) {
        this.quizTriggered = true;
        await this.triggerPopQuiz();
      }
    });

    this.videoElement.addEventListener('emptied', () => {
      this.quizTriggered = false;
      this.transcriptData = [];
    });
  }

  async triggerPopQuiz() {
    console.log("Access-Ease: 10 seconds reached. Pausing video for Pop Quiz.");
    this.videoElement.pause();

    // 1. Show the new Animated Loading UI
    this.renderLoadingUI();

    // 2. Fetch transcript if we haven't already
    if (this.transcriptData.length === 0) {
      await this.transcriptDownloader.clickMoreButton();
      await this.transcriptDownloader.clickShowTranscript();
      this.transcriptData = await this.transcriptDownloader.extractTranscript();
    }

    // 3. Generate and show the Quiz
    if (this.transcriptData.length > 0) {
      const quizData = this.generateClientSideQuiz(this.transcriptData);
      this.renderUI(quizData.question, quizData.options, quizData.answer);
    } else {
      this.renderUI(
        "Are you still focused on the video?", 
        ["Yes, let's keep going!", "I was zoning out.", "Not really.", "Ready to learn."], 
        "Yes, let's keep going!"
      );
    }
  }

  generateClientSideQuiz(transcriptLines) {
    // Grab text from first ~15 seconds to form the question
    const recentText = transcriptLines.slice(0, 6).join(" ");
    const recentWords = recentText.split(/\s+/).map(w => w.replace(/[^a-zA-Z]/g, '')).filter(w => w.length > 4);
    
    // Pick the longest/most significant word for the blank
    let targetWord = "concept";
    if (recentWords.length > 0) {
      targetWord = recentWords.reduce((a, b) => a.length > b.length ? a : b, "");
    }

    const questionSentence = recentText.replace(new RegExp(targetWord, 'i'), "________");

    // Grab distractor words from the ENTIRE transcript to ensure we always have options
    const globalWords = transcriptLines.join(" ").split(/\s+/)
      .map(w => w.replace(/[^a-zA-Z]/g, ''))
      .filter(w => w.length > 4 && w.toLowerCase() !== targetWord.toLowerCase());
    
    const fallbackWords = ["method", "analysis", "system", "process", "function", "development", "structure", "theory"];
    let options = new Set([targetWord]);
    let attempts = 0;
    
    // Enforce exactly 4 options
    while(options.size < 4 && attempts < 50) {
      if (globalWords.length > 0) {
        options.add(globalWords[Math.floor(Math.random() * globalWords.length)]);
      } else {
        options.add(fallbackWords[Math.floor(Math.random() * fallbackWords.length)]);
      }
      attempts++;
    }
    
    // Hard fallback if the transcript is empty or extremely repetitive
    let fbIndex = 0;
    while(options.size < 4) {
      options.add(fallbackWords[fbIndex++]);
    }

    // Shuffle options so the correct answer isn't always first
    const shuffledOptions = Array.from(options).sort(() => Math.random() - 0.5);

    return {
      question: `Focus Check! Fill in the blank:\n\n"${questionSentence}"`,
      options: shuffledOptions,
      answer: targetWord
    };
  }

  renderLoadingUI() {
    const existingOverlay = document.getElementById('access-ease-quiz-overlay');
    if (existingOverlay) existingOverlay.remove();

    const overlay = document.createElement('div');
    overlay.id = 'access-ease-quiz-overlay';
    overlay.style.cssText = `
      position: absolute !important; top: 0 !important; left: 0 !important; 
      width: 100% !important; height: 100% !important;
      background: rgba(15, 23, 42, 0.95) !important; 
      backdrop-filter: blur(8px) !important;
      z-index: 2147483647 !important; 
      display: flex !important; flex-direction: column !important;
      align-items: center !important; justify-content: center !important; 
      color: white !important; font-family: 'Roboto', sans-serif !important;
    `;

    const container = document.createElement('div');
    container.style.cssText = `
      background: #1e293b; padding: 2.5rem; border-radius: 12px;
      max-width: 500px; width: 90%; text-align: center;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
      border: 2px solid #3b82f6; z-index: 2147483647;
    `;

    const title = document.createElement('h2');
    title.innerText = '🧠 Preparing Focus Check...';
    title.style.cssText = 'color: #60a5fa; margin-bottom: 0.5rem; font-size: 1.5rem; font-weight: bold;';

    const subtitle = document.createElement('p');
    subtitle.innerText = 'Scanning the video transcript...';
    subtitle.style.cssText = 'color: #cbd5e1; margin-bottom: 2rem; font-size: 1rem;';

    // The animated progress bar container
    const progressContainer = document.createElement('div');
    progressContainer.style.cssText = `
      width: 100%; height: 10px; background: #334155; 
      border-radius: 99px; overflow: hidden; position: relative;
    `;

    const progressBar = document.createElement('div');
    progressBar.style.cssText = `
      width: 40%; height: 100%; background: #3b82f6;
      border-radius: 99px; position: absolute;
      animation: loadingSlide 1.2s infinite ease-in-out;
    `;

    progressContainer.appendChild(progressBar);
    container.append(title, subtitle, progressContainer);
    overlay.appendChild(container);

    const playerContainer = document.getElementById('movie_player');
    if (playerContainer) {
      playerContainer.appendChild(overlay);
    } else {
      document.body.appendChild(overlay);
    }
  }

  renderUI(questionText, options, correctAnswer) {
    const existingOverlay = document.getElementById('access-ease-quiz-overlay');
    if (existingOverlay) existingOverlay.remove();

    const overlay = document.createElement('div');
    overlay.id = 'access-ease-quiz-overlay';
    overlay.style.cssText = `
      position: absolute !important; top: 0 !important; left: 0 !important; 
      width: 100% !important; height: 100% !important;
      background: rgba(15, 23, 42, 0.95) !important; 
      backdrop-filter: blur(8px) !important;
      z-index: 2147483647 !important; 
      display: flex !important; flex-direction: column !important;
      align-items: center !important; justify-content: center !important; 
      color: white !important; font-family: 'Roboto', sans-serif !important;
    `;

    const container = document.createElement('div');
    container.style.cssText = `
      background: #1e293b; padding: 2rem; border-radius: 12px;
      max-width: 600px; width: 90%; text-align: center;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
      border: 2px solid #3b82f6; z-index: 2147483647;
    `;

    const title = document.createElement('h2');
    title.innerText = '🧠 Access-Ease Focus Check';
    title.style.cssText = 'color: #60a5fa; margin-bottom: 1rem; font-size: 1.5rem; font-weight: bold;';

    const question = document.createElement('p');
    question.innerText = questionText;
    question.style.cssText = 'margin-bottom: 2rem; font-size: 1.125rem; line-height: 1.5;';

    const optionsContainer = document.createElement('div');
    optionsContainer.style.cssText = 'display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;';

    container.appendChild(title);
    container.appendChild(question);

    // Suppress youtube-focus.js modals while the quiz is open
    const suppressFocusModals = setInterval(() => {
      const frustrationModal = document.getElementById('ae-yt-frustration-modal');
      const idleModal = document.getElementById('ae-yt-idle-modal');
      if (frustrationModal) frustrationModal.hidden = true;
      if (idleModal) idleModal.hidden = true;
    }, 500);

    options.forEach(opt => {
      const btn = document.createElement('button');
      btn.innerText = opt;
      btn.style.cssText = `
        background: #334155; color: white; padding: 0.75rem 1rem;
        border: none; border-radius: 8px; font-size: 1rem; cursor: pointer;
        transition: background 0.2s; text-transform: capitalize;
      `;
      
      btn.onmouseover = () => btn.style.background = '#475569';
      btn.onmouseout = () => btn.style.background = '#334155';

      btn.onclick = () => {
        if (opt === correctAnswer || !correctAnswer) {
          btn.style.background = '#22c55e'; 
          setTimeout(() => {
            clearInterval(suppressFocusModals); 
            overlay.remove();
            this.videoElement.play(); 
          }, 800);
        } else {
          btn.style.background = '#ef4444'; 
          btn.style.animation = 'shake 0.5s';
          setTimeout(() => btn.style.background = '#334155', 800);
        }
      };
      optionsContainer.appendChild(btn);
    });

    if (options.length > 0) {
      container.appendChild(optionsContainer);
    }

    overlay.appendChild(container);

    const playerContainer = document.getElementById('movie_player');
    if (playerContainer) {
      playerContainer.appendChild(overlay);
    } else {
      document.body.appendChild(overlay);
    }
  }
}

// Keep track of the instance so we don't create duplicates
let quizManagerInstance = null;

function initializeQuizManager() {
  if (window.location.pathname.startsWith('/watch')) {
    if (!quizManagerInstance) {
      quizManagerInstance = new AccessEaseQuizManager();
    }
  }
}

setTimeout(initializeQuizManager, 2000);

window.addEventListener('yt-navigate-finish', () => {
  setTimeout(initializeQuizManager, 1000);
});