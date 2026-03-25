// Questions are loaded from questions.js

// DOM Elements
const screens = {
    start: document.getElementById('start-screen'),
    quiz: document.getElementById('quiz-screen'),
    levelUp: document.getElementById('level-up-screen'),
    gameOver: document.getElementById('game-over-screen')
};

const UI = {
    startBtn: document.getElementById('start-btn'),
    nextLevelBtn: document.getElementById('next-level-btn'),
    restartBtn: document.getElementById('restart-btn'),
    skipBtn: document.getElementById('skip-btn'),
    finishBtn: document.getElementById('finish-btn'),
    questionText: document.getElementById('question-text'),
    optionsContainer: document.getElementById('options-container'),
    currentLevelSpan: document.getElementById('current-level'),
    currentScoreSpan: document.getElementById('current-score'),
    currentHighScoreSpan: document.getElementById('current-high-score'),
    startHighScoreSpan: document.getElementById('start-high-score'),
    timerBar: document.getElementById('timer-bar'),
    finalLevelSpan: document.getElementById('final-level'),
    finalScoreSpan: document.getElementById('final-score'),
    finalHighScoreSpan: document.getElementById('final-high-score'),
    gameContainer: document.getElementById('game-container')
};

// Game State
let state = {
    level: 1,
    score: 0,
    highScore: localStorage.getItem('memeQuizHighScore') || 0,
    currentQuestion: null,
    questionPool: [],
    timerDuration: 10000, // Starts at 10 seconds
    timeLeft: 10000,
    timerInterval: null,
    isAnswering: false
};

// Initialization
function init() {
    UI.startBtn.addEventListener('click', startGame);
    UI.nextLevelBtn.addEventListener('click', nextQuestion);
    UI.restartBtn.addEventListener('click', startGame);
    if(UI.skipBtn) UI.skipBtn.addEventListener('click', handleSkip);
    if(UI.finishBtn) UI.finishBtn.addEventListener('click', handleFinish);
    updateHighScoreUI();
}

function updateHighScoreUI() {
    if(UI.startHighScoreSpan) UI.startHighScoreSpan.textContent = state.highScore;
    if(UI.currentHighScoreSpan) UI.currentHighScoreSpan.textContent = state.highScore;
    if(UI.finalHighScoreSpan) UI.finalHighScoreSpan.textContent = state.highScore;
}

function switchScreen(screenName) {
    Object.values(screens).forEach(screen => screen.classList.remove('active'));
    Object.values(screens).forEach(screen => screen.classList.add('hidden'));
    
    screens[screenName].classList.remove('hidden');
    screens[screenName].classList.add('active');
}

function startGame() {
    state.level = 1;
    state.score = 0;
    state.timerDuration = 10000;
    updateStatsUI();
    refillQuestionPool();
    nextQuestion();
    switchScreen('quiz');
}

function handleSkip() {
    if (state.isAnswering) return;
    state.isAnswering = true;
    clearInterval(state.timerInterval);
    triggerShake();
    setTimeout(() => {
        nextQuestion();
    }, 400);
}

function handleFinish() {
    if (state.isAnswering) return;
    state.isAnswering = true;
    clearInterval(state.timerInterval);
    gameOver();
}

function refillQuestionPool() {
    // Clone and shuffle
    state.questionPool = [...memeQuestions].sort(() => Math.random() - 0.5);
}

function nextQuestion() {
    if (state.questionPool.length === 0) {
        refillQuestionPool();
        // Increase difficulty slightly every time pool runs out
        state.timerDuration = Math.max(3000, state.timerDuration - 1000); 
    }
    
    state.currentQuestion = state.questionPool.pop();
    state.isAnswering = false;
    
    renderQuestion();
    startTimer();
    switchScreen('quiz');
}

function renderQuestion() {
    UI.questionText.innerHTML = state.currentQuestion.question;
    UI.optionsContainer.innerHTML = '';
    
    // Create random layout for options
    const optionsIndices = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
    
    // In case options array length is less than 4, safety check
    const maxOpts = Math.min(state.currentQuestion.options.length, 4);
    
    for(let i = 0; i < maxOpts; i++) {
        const ogIndex = optionsIndices[i];
        if(!state.currentQuestion.options[ogIndex]) continue;
        
        const btn = document.createElement('button');
        btn.className = 'option-btn';
        btn.textContent = state.currentQuestion.options[ogIndex];
        btn.dataset.index = ogIndex;
        btn.addEventListener('click', () => handleAnswer(ogIndex, btn));
        UI.optionsContainer.appendChild(btn);
    }
}

function startTimer() {
    clearInterval(state.timerInterval);
    state.timeLeft = state.timerDuration;
    updateTimerUI();
    
    let lastTime = performance.now();
    
    state.timerInterval = setInterval(() => {
        if (state.isAnswering) {
            clearInterval(state.timerInterval);
            return;
        }
        
        const now = performance.now();
        const delta = now - lastTime;
        lastTime = now;
        
        state.timeLeft -= delta;
        if (state.timeLeft <= 0) {
            state.timeLeft = 0;
            clearInterval(state.timerInterval);
            handleTimeout();
        }
        updateTimerUI();
    }, 16); // ~60fps
}

function updateTimerUI() {
    const percentage = (state.timeLeft / state.timerDuration) * 100;
    UI.timerBar.style.width = `${percentage}%`;
    
    if (percentage > 50) {
        UI.timerBar.style.backgroundColor = 'var(--secondary)';
    } else if (percentage > 20) {
        UI.timerBar.style.backgroundColor = 'yellow';
    } else {
        UI.timerBar.style.backgroundColor = 'var(--wrong)';
    }
}

function handleAnswer(selectedIndex, btnElement) {
    if (state.isAnswering) return;
    state.isAnswering = true;
    clearInterval(state.timerInterval);
    
    const isCorrect = selectedIndex === state.currentQuestion.correct;
    
    // Highlight correct & wrong
    Array.from(UI.optionsContainer.children).forEach(child => {
        const idx = parseInt(child.dataset.index);
        if (idx === state.currentQuestion.correct) {
            child.classList.add('correct');
        } else if (child === btnElement && !isCorrect) {
            child.classList.add('wrong');
        }
    });

    if (isCorrect) {
        // Calculate score based on time left
        const timeBonus = Math.floor((state.timeLeft / state.timerDuration) * 100);
        const basePoints = 100 * Math.ceil(state.level / 5);
        state.score += basePoints + timeBonus;
        state.level++;
        updateStatsUI();
        
        triggerConfetti();
        
        setTimeout(() => {
            switchScreen('levelUp');
            // Dynamically change level up text for spice
            document.querySelector('.flavor-text').textContent = getFunLevelUpText();
        }, 1000);
    } else {
        triggerShake();
        setTimeout(gameOver, 1500);
    }
}

function handleTimeout() {
    state.isAnswering = true;
    triggerShake();
    
    // Show correct answer
    Array.from(UI.optionsContainer.children).forEach(child => {
        const idx = parseInt(child.dataset.index);
        if (idx === state.currentQuestion.correct) {
            child.classList.add('correct');
        }
    });
    
    setTimeout(gameOver, 1500);
}

function triggerShake() {
    UI.gameContainer.classList.add('shake');
    setTimeout(() => {
        UI.gameContainer.classList.remove('shake');
    }, 400);
}

function triggerConfetti() {
    if (typeof confetti !== 'undefined') {
        confetti({
            particleCount: 100,
            spread: 70,
            origin: { y: 0.6 },
            colors: ['#FF0055', '#00FFCC', '#FFFFFF']
        });
    }
}

function getFunLevelUpText() {
    const texts = [
        "Doge approves.",
        "Stonks going up!",
        "Big brain time.",
        "You dropped this 👑",
        "Much knowledge.",
        "Over 9000 IQ.",
        "W.",
        "Giga Chad energy."
    ];
    return texts[Math.floor(Math.random() * texts.length)];
}

function gameOver() {
    if (state.score > state.highScore) {
        state.highScore = state.score;
        localStorage.setItem('memeQuizHighScore', state.highScore);
        updateHighScoreUI();
        triggerConfetti();
    }
    UI.finalLevelSpan.textContent = state.level;
    UI.finalScoreSpan.textContent = state.score;
    switchScreen('gameOver');
}

function updateStatsUI() {
    UI.currentLevelSpan.textContent = state.level;
    UI.currentScoreSpan.textContent = state.score;
}

// Start app
init();
