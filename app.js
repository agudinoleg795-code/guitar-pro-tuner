// === КОНТРОЛЛЕР МЕЖСТРАНИЧНОЙ РЕКЛАМЫ РСЯ ===
const AdManager = {
    lastAdTime: 0,
    cooldownMs: 60000,

    tryShowInterstitial(reason) {
        const now = Date.now();
        if (now - this.lastAdTime < this.cooldownMs) return;

        this.lastAdTime = now;
        if (window.AndroidAds && typeof window.AndroidAds.showInterstitial === 'function') {
            window.AndroidAds.showInterstitial();
        }
    }
};

// === ОБЩИЙ AUDIO CONTEXT ===
let audioCtx = null;
function getAudioContext() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
    return audioCtx;
}

// === НАВИГАЦИЯ ПО ВКЛАДКАМ ===
document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
        
        btn.classList.add('active');
        document.getElementById(btn.dataset.target).classList.add('active');

        AdManager.tryShowInterstitial('switch_tab_' + btn.dataset.target);
    });
});

// === ГИТАРНЫЕ СТРОИ ===
const NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

const GUITAR_TUNINGS = {
    standard: [
        { string: 6, note: "E2", freq: 82.41 },
        { string: 5, note: "A2", freq: 110.00 },
        { string: 4, note: "D3", freq: 146.83 },
        { string: 3, note: "G3", freq: 196.00 },
        { string: 2, note: "B3", freq: 246.94 },
        { string: 1, note: "E4", freq: 329.63 }
    ],
    dropd: [
        { string: 6, note: "D2", freq: 73.42 },
        { string: 5, note: "A2", freq: 110.00 },
        { string: 4, note: "D3", freq: 146.83 },
        { string: 3, note: "G3", freq: 196.00 },
        { string: 2, note: "B3", freq: 246.94 },
        { string: 1, note: "E4", freq: 329.63 }
    ],
    eb: [
        { string: 6, note: "D#2", freq: 77.78 },
        { string: 5, note: "G#2", freq: 103.83 },
        { string: 4, note: "C#3", freq: 138.59 },
        { string: 3, note: "F#3", freq: 185.00 },
        { string: 2, note: "A#3", freq: 233.08 },
        { string: 1, note: "D#4", freq: 311.13 }
    ],
    dstd: [
        { string: 6, note: "D2", freq: 73.42 },
        { string: 5, note: "G2", freq: 98.00 },
        { string: 4, note: "C3", freq: 130.81 },
        { string: 3, note: "F3", freq: 174.61 },
        { string: 2, note: "A3", freq: 220.00 },
        { string: 1, note: "D4", freq: 293.66 }
    ],
    dropc: [
        { string: 6, note: "C2", freq: 65.41 },
        { string: 5, note: "G2", freq: 98.00 },
        { string: 4, note: "C3", freq: 130.81 },
        { string: 3, note: "F3", freq: 174.61 },
        { string: 2, note: "A3", freq: 220.00 },
        { string: 1, note: "D4", freq: 293.66 }
    ],
    openg: [
        { string: 6, note: "D2", freq: 73.42 },
        { string: 5, note: "G2", freq: 98.00 },
        { string: 4, note: "D3", freq: 146.83 },
        { string: 3, note: "G3", freq: 196.00 },
        { string: 2, note: "B3", freq: 246.94 },
        { string: 1, note: "D4", freq: 293.66 }
    ],
    opend: [
        { string: 6, note: "D2", freq: 73.42 },
        { string: 5, note: "A2", freq: 110.00 },
        { string: 4, note: "D3", freq: 146.83 },
        { string: 3, note: "F#3", freq: 185.00 },
        { string: 2, note: "A3", freq: 220.00 },
        { string: 1, note: "D4", freq: 293.66 }
    ],
    chromatic: new Array()
};

let micStream = null;
let analyser = null;
let tunerRunning = false;
let lockedStringIdx = -1; // -1 = автопоиск, 0..5 = фиксация на выбранной струне
let smoothCents = 0;
let smoothFreq = 0;
let lastValidTime = 0;
let stableFrames = 0;

const tuningSelect = document.getElementById('tuning-select');
const stringsContainer = document.getElementById('strings-container');
const targetBadge = document.getElementById('target-string-badge');

function renderStrings() {
    const mode = tuningSelect.value;
    lockedStringIdx = -1;
    stringsContainer.innerHTML = '';

    if (mode === 'chromatic') {
        targetBadge.textContent = 'Режим: Хроматический';
        return;
    }

    targetBadge.textContent = 'Режим: Авто (или нажми на струну)';
    GUITAR_TUNINGS[mode].forEach((str, idx) => {
        const btn = document.createElement('button');
        btn.className = 'string-btn';
        btn.id = 'str-btn-' + idx;
        btn.innerHTML = `<small>${str.string}-я</small><strong>${str.note}</strong>`;
        btn.onclick = () => {
            playGuitarString(str.freq);
            if (lockedStringIdx === idx) {
                // Повторное нажатие снимает фиксацию и возвращает Авто
                lockedStringIdx = -1;
                targetBadge.textContent = 'Режим: Авто';
                document.querySelectorAll('.string-btn').forEach(b => b.classList.remove('detected'));
            } else {
                // Фиксируемся строго на выбранной струне
                lockedStringIdx = idx;
                smoothFreq = 0;
                stableFrames = 0;
                targetBadge.textContent = `Фиксация: ${str.string}-я (${str.note} • ${str.freq.toFixed(1)} Hz)`;
                document.querySelectorAll('.string-btn').forEach((b, i) => {
                    b.classList.toggle('detected', i === idx);
                });
            }
        };
        stringsContainer.appendChild(btn);
    });
}

tuningSelect.addEventListener('change', () => {
    renderStrings();
    AdManager.tryShowInterstitial('change_tuning_' + tuningSelect.value);
});
renderStrings();

function playGuitarString(freq) {
    const ctx = getAudioContext();
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.value = freq;
    osc2.frequency.value = freq * 2;

    const subGain = ctx.createGain();
    subGain.gain.value = 0.25;

    gain.gain.setValueAtTime(0.45, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.5);

    osc1.connect(gain);
    osc2.connect(subGain);
    subGain.connect(gain);
    gain.connect(ctx.destination);

    osc1.start();
    osc2.start();
    osc1.stop(ctx.currentTime + 1.5);
    osc2.stop(ctx.currentTime + 1.5);
}

document.getElementById('btn-mic').addEventListener('click', async function() {
    if (tunerRunning) {
        tunerRunning = false;
        if (micStream) micStream.getTracks().forEach(t => t.stop());
        this.textContent = '🎙 Включить микрофон';
        this.classList.remove('stop');
        document.getElementById('tuner-status').textContent = 'Микрофон выключен';
        return;
    }

    try {
        const ctx = getAudioContext();
        micStream = await navigator.mediaDevices.getUserMedia({
            audio: {
                echoCancellation: false,
                noiseSuppression: false,
                autoGainControl: false
            }
        });
        const source = ctx.createMediaStreamSource(micStream);

        analyser = ctx.createAnalyser();
        analyser.fftSize = 8192; // Высокое разрешение спектра для точных низких и средних нот
        analyser.smoothingTimeConstant = 0.2;

        source.connect(analyser);

        tunerRunning = true;
        smoothCents = 0;
        smoothFreq = 0;
        this.textContent = '⏹ Остановить';
        this.classList.add('stop');
        document.getElementById('tuner-status').textContent = 'Дерните струну (или нажмите на неё внизу)';
        updateTuner();
    } catch (err) {
        document.getElementById('tuner-status').textContent = 'Нет доступа к микрофону';
    }
});

        this.classList.remove('stop');
    } else {
        const ctx = getAudioContext();
        toneOsc = ctx.createOscillator();
        const gain = ctx.createGain();
        toneOsc.type = 'sine';
        toneOsc.frequency.value = toneSlider.value;
        gain.gain.value = 0.3;
        toneOsc.connect(gain);
        gain.connect(ctx.destination);
        toneOsc.start();
        this.textContent = '⏹ Выключить звук';
        this.classList.add('stop');
    }
});
    
