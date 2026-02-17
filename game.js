const container = document.getElementById('game-container');
const scoreElement = document.getElementById('score');
const particleContainer = document.getElementById('particle-container');
const music = document.getElementById('bg-music');
const startBtn = document.getElementById('start-btn');
const overlay = document.getElementById('ui-overlay');
const hitZone = document.getElementById('hit-zone');

// --- GAME CONFIGURATION ---
const BEAT_INTERVAL = 0.8; // Intervalo entre batidas (segundos)
const TRAVEL_DURATION = 2.5; // Tempo de queda
const HIT_WINDOW = 0.4; // Janela de acerto

// Sprites
const spritePositions = [
    '0% 0%',   // Rosa
    '100% 0%', // Laranja
    '0% 100%', // Azul
    '100% 100%'// Logo Huntrix
];

// --- GAME STATE ---
let score = 0;
let streak = 0; // Combo Counter
let isGameRunning = false;
let notes = []; // { element, targetTime, lane, processed }
let animationFrameId;

// Timing Control
let nextSpawnBeat = 0;
let TARGET_Y = 0; // Position where note should be at targetTime
let FALL_SPEED = 0; // Calculated speed

// --- DIMENSIONS & RESPONSIVENESS ---
function updateDimensions() {
    const hitZoneRect = hitZone.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();

    // Calculate precise target Y (Top of Hit Zone)
    const hitLineY = hitZoneRect.top;

    // Note is responsive (18% width), estimate height
    const noteHeight = containerRect.width * 0.18;

    // We want note CENTER to be slightly inside the hit zone (30% down from top border)
    // proportional to the zone height?
    // User requested "hit area below line".
    // Let's target the note center crossing the blue line + small offset
    const targetCenterY = hitLineY + (hitZoneRect.height * 0.2);

    // TARGET_Y is the CSS 'top' value for the note
    TARGET_Y = (targetCenterY - containerRect.top) - (noteHeight / 2);

    // Recalculate Speed
    const startY = -80; // Start above screen
    const distance = TARGET_Y - startY;
    FALL_SPEED = distance / (TRAVEL_DURATION * 60); // approx pixels per frame (for reference/fallback)
}

// Update dimensions on resize
window.addEventListener('resize', updateDimensions);
// Initial calculation
updateDimensions();

// --- GAME LOOP ---
function gameLoop() {
    if (!isGameRunning) {
        // Ensure dimensions are correct if loop checks happen
        return;
    }

    const currentTime = music.currentTime;

    // 1. Spawning Logic (Lookahead)
    // Spawn note if it's time (Current Time >= Target Time - Travel Duration)
    while (currentTime >= (nextSpawnBeat * BEAT_INTERVAL) - TRAVEL_DURATION) {
        spawnNote(nextSpawnBeat * BEAT_INTERVAL);
        nextSpawnBeat++;
    }

    // 2. Update Notes Position
    updateNotes(currentTime);

    // 3. Visual Metronome (Pulse Hit Zone)
    if (Math.abs(currentTime % BEAT_INTERVAL) < 0.05) {
        if (!hitZone.classList.contains('pulse-hit')) {
            triggerPulse();
        }
    }

    animationFrameId = requestAnimationFrame(gameLoop);
}

function updateNotes(currentTime) {
    const startY = -80;
    const totalDistance = TARGET_Y - startY;
    const speed = totalDistance / TRAVEL_DURATION; // pixels per second (Time-Based)

    for (let i = notes.length - 1; i >= 0; i--) {
        const note = notes[i];

        // Calculate Position based on Time
        const spawnTime = note.targetTime - TRAVEL_DURATION;
        const timeAlive = currentTime - spawnTime;

        const newY = startY + (timeAlive * speed);
        note.element.style.top = newY + 'px';

        // Miss Logic
        if (currentTime > note.targetTime + HIT_WINDOW) {
            if (!note.processed) {
                // Missed!
                note.element.style.opacity = '0.5';
                note.processed = true;

                // Reset Combo
                if (streak >= 5) {
                    // Could add "Combo Break" sound/visual here
                }
                streak = 0;
            }
            // Remove if off-screen
            if (newY > container.offsetHeight) {
                note.element.remove();
                notes.splice(i, 1);
            }
        }
    }
}

function spawnNote(targetTime) {
    const note = document.createElement('div');
    note.className = 'note';

    const laneIndex = Math.floor(Math.random() * 4);

    // Centering: (Lane * 25%) + 12.5%
    note.style.left = ((laneIndex * 25) + 12.5) + '%';
    note.style.backgroundPosition = spritePositions[laneIndex];

    container.appendChild(note);

    notes.push({
        element: note,
        targetTime: targetTime,
        lane: laneIndex,
        processed: false
    });
}

// --- INPUT SYSTEM ---
container.addEventListener('pointerdown', (e) => {
    if (!isGameRunning) return;

    // Determine Lane
    const rect = container.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const laneWidth = rect.width / 4;
    const laneIndex = Math.floor(x / laneWidth);

    triggerLaneFeedback(laneIndex);
    checkHit(laneIndex);
});

function triggerLaneFeedback(laneIndex) {
    const lanes = document.querySelectorAll('.lane');
    if (lanes[laneIndex]) {
        lanes[laneIndex].style.backgroundColor = 'rgba(255, 255, 255, 0.2)';
        setTimeout(() => lanes[laneIndex].style.backgroundColor = '', 100);
    }
}

function checkHit(laneIndex) {
    const currentTime = music.currentTime;

    // Find closest note in lane within window
    const hitNote = notes.find(n =>
        n.lane === laneIndex &&
        !n.processed &&
        Math.abs(currentTime - n.targetTime) <= HIT_WINDOW
    );

    if (hitNote) {
        // HIT!
        score += 100;
        streak++;
        scoreElement.innerText = `Pontos: ${score}`;

        // Combo Effect (Every 5 hits)
        if (streak > 0 && streak % 5 === 0) {
            triggerShowEffect();
        }

        // Visuals
        const rect = hitNote.element.getBoundingClientRect();
        createStarParticle(rect.left + (rect.width / 2), rect.top + (rect.height / 2));

        hitNote.element.style.transform = 'scale(1.5)';
        hitNote.element.style.opacity = '0';
        hitNote.processed = true;

        setTimeout(() => {
            if (notes.includes(hitNote)) {
                hitNote.element.remove();
            }
        }, 100);
    }
}

// --- FX ---
function triggerPulse() {
    hitZone.classList.add('pulse-hit');
    setTimeout(() => hitZone.classList.remove('pulse-hit'), 150);
}

function triggerShowEffect() {
    const showText = document.createElement('div');
    showText.innerText = "SHOW!";
    showText.className = 'combo-text';
    document.body.appendChild(showText);
    setTimeout(() => showText.remove(), 1000);
}

function createStarParticle(x, y) {
    for (let i = 0; i < 8; i++) {
        const star = document.createElement('div');
        star.className = 'star-particle';
        star.style.left = (x + (Math.random() * 60 - 30)) + 'px';
        star.style.top = (y + (Math.random() * 60 - 30)) + 'px';

        // Large explosion spread
        star.style.setProperty('--random-x', (Math.random() * 400 - 200) + 'px');
        star.style.setProperty('--random-y', (Math.random() * 400 - 200) + 'px');

        particleContainer.appendChild(star);
        star.addEventListener('animationend', () => star.remove());
    }
}

// --- MAIN CONTROL ---
function startGame() {
    if (isGameRunning) return;

    score = 0;
    streak = 0;
    scoreElement.innerText = 'Pontos: 0';

    notes.forEach(n => n.element.remove());
    notes = [];

    overlay.style.display = 'none';

    // Start Delay: Add padding so first note allows prep time
    // Delay = (Music Start)
    // We want first note to spawn at Time 0 relative to music? No.
    // We want spawn to happen LATER.
    // nextSpawnBeat controls *which* beat we are spawning.
    // If we set nextSpawnBeat to 5, the first note spawned will be for beat 5.
    // It will spawn when music.currentTime >= (5 * 0.8) - 2.5 = 4 - 2.5 = 1.5s.
    // So user hears music for 1.5s, then note spawns at top.
    // If we want note to spawn immediately at top: 
    // music.currentTime (0) >= (Target * 0.8) - 2.5 => 2.5 >= Target * 0.8 => 3.125 >= Target.
    // So Target 3 would spawn immediately.
    // User wants delay. So we start at beat 6 or 7.
    // Target 7: Spawn at (5.6 - 2.5) = 3.1s.
    // Let's iterate logic:
    // startBeat = Ceil(Travel / Interval) + Buffer.
    // Ceil(2.5 / 0.8) = Ceil(3.125) = 4.
    // Beat 4 spawns at (3.2 - 2.5) = 0.7s.
    // +2 Buffer => Beat 6 spawns at (4.8 - 2.5) = 2.3s.
    const startBeat = Math.ceil(TRAVEL_DURATION / BEAT_INTERVAL) + 3; // +3 for generous start delay
    nextSpawnBeat = startBeat;

    music.currentTime = 0;
    updateDimensions(); // Ensure synced vars
    music.play().catch(e => console.log("Audio Error", e));

    isGameRunning = true;
    requestAnimationFrame(gameLoop);
}

startBtn.addEventListener('click', startGame);

music.addEventListener('ended', () => {
    isGameRunning = false;
    cancelAnimationFrame(animationFrameId);
    overlay.style.display = 'flex';
    overlay.innerHTML = `<h1>FIM DO SHOW!<br>Pontos: ${score}</h1><button id="start-btn" onclick="location.reload()">TOCAR NOVAMENTE</button>`;
});