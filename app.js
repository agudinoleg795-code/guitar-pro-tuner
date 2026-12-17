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
let smoothCents = 0;
let smoothFreq = 0;
let lastValidTime = 0;
let freqHistory = new Array();
let stableFrames = 0;

const tuningSelect = document.getElementById('tuning-select');
const stringsContainer = document.getElementById('strings-container');
const targetBadge = document.getElementById('target-string-badge');

function renderStrings() {
    const mode = tuningSelect.value;
    stringsContainer.innerHTML = '';

    if (mode === 'chromatic') {
        targetBadge.textContent = 'Режим: Хроматический';
        return;
    }

    targetBadge.textContent = 'Струна: —';
    GUITAR_TUNINGS[mode].forEach((str, idx) => {
        const btn = document.createElement('button');
        btn.className = 'string-btn';
        btn.id = 'str-btn-' + idx;
        btn.innerHTML = `<small>${str.string}-я</small><strong>${str.note}</strong>`;
        btn.onclick = () => playGuitarString(str.freq);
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

        // Полосовой фильтр: пропускает только диапазон открытых струн гитары (60 - 400 Гц)
        const highPass = ctx.createBiquadFilter();
        highPass.type = 'highpass';
        highPass.frequency.value = 55;

        const lowPass = ctx.createBiquadFilter();
        lowPass.type = 'lowpass';
        lowPass.frequency.value = 380;

        analyser = ctx.createAnalyser();
        analyser.fftSize = 4096;

        source.connect(highPass);
        highPass.connect(lowPass);
        lowPass.connect(analyser);

        tunerRunning = true;
        smoothCents = 0;
        smoothFreq = 0;
        freqHistory = new Array();
        this.textContent = '⏹ Остановить';
        this.classList.add('stop');
        document.getElementById('tuner-status').textContent = 'Дерните любую струну...';
        updateTuner();
    } catch (err) {
        document.getElementById('tuner-status').textContent = 'Нет доступа к микрофону';
    }
});

// Улучшенный YIN с поиском глобального минимума (исключает захват гармоник)
function yinPitch(buf, sampleRate) {
    let rms = 0;
    for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i];
    rms = Math.sqrt(rms / buf.length);
    if (rms < 0.015) return -1;

    const minTau = Math.floor(sampleRate / 420);
    const maxTau = Math.min(Math.floor(buf.length / 2), Math.floor(sampleRate / 58));
    const yinBuffer = new Float32Array(maxTau + 1);

    let runningSum = 0;
    yinBuffer[0] = 1;

    // Шаг по окну 2 для скорости без потери точности частоты
    const windowSize = Math.floor(buf.length / 2);
    for (let tau = 1; tau <= maxTau; tau++) {
        let sum = 0;
        for (let i = 0; i < windowSize; i += 2) {
            const delta = buf[i] - buf[i + tau];
            sum += delta * delta;
        }
        runningSum += sum;
        yinBuffer[tau] = (runningSum === 0) ? 1 : (sum * tau) / runningSum;
    }

    // Ищем первый уверенный локальный минимум ниже порога 0.12
    let tauEstimate = -1;
    for (let tau = minTau; tau < maxTau - 1; tau++) {
        if (yinBuffer[tau] < 0.12 && yinBuffer[tau] < yinBuffer[tau - 1] && yinBuffer[tau] <= yinBuffer[tau + 1]) {
            tauEstimate = tau;
            break;
        }
    }

    if (tauEstimate === -1) return -1;

    let betterTau = tauEstimate;
    const s0 = yinBuffer[tauEstimate - 1];
    const s1 = yinBuffer[tauEstimate];
    const s2 = yinBuffer[tauEstimate + 1];
    const denom = 2 * (2 * s1 - s2 - s0);
    if (denom !== 0) {
        betterTau += (s2 - s0) / denom;
    }

    return sampleRate / betterTau;
}

function getMedian(arr) {
    const sorted = arr.slice().sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function updateTuner() {
    if (!tunerRunning) return;
    const buf = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(buf);
    const rawFreq = yinPitch(buf, audioCtx.sampleRate);

    if (rawFreq !== -1 && rawFreq > 58 && rawFreq < 420) {
        lastValidTime = Date.now();

        freqHistory.push(rawFreq);
        if (freqHistory.length > 7) freqHistory.shift();
        if (freqHistory.length < 4) {
            requestAnimationFrame(updateTuner);
            return;
        }

        const medianFreq = getMedian(freqHistory);

        if (smoothFreq === 0 || Math.abs(1200 * Math.log2(medianFreq / smoothFreq)) > 80) {
            smoothFreq = medianFreq;
            stableFrames = 0;
        } else {
            smoothFreq = smoothFreq * 0.75 + medianFreq * 0.25;
            stableFrames++;
        }

        const mode = tuningSelect.value;
        const strings = GUITAR_TUNINGS[mode];

        let displayNote = "";
        let targetCents = 0;

        if (mode !== 'chromatic' && strings.length > 0) {
            let closestIdx = 0;
            let minDiff = Infinity;
            strings.forEach((s, idx) => {
                const diff = Math.abs(1200 * Math.log2(smoothFreq / s.freq));
                if (diff < minDiff) {
                    minDiff = diff;
                    closestIdx = idx;
                }
            });

            const target = strings[closestIdx];
            displayNote = target.note;
            targetCents = 1200 * Math.log2(smoothFreq / target.freq);

            targetBadge.textContent = `${target.string}-я струна (${target.note} • ${target.freq.toFixed(1)} Hz)`;

            document.querySelectorAll('.string-btn').forEach((b, i) => {
                b.classList.toggle('detected', i === closestIdx);
            });

            if (Math.abs(targetCents) <= 3.5 && stableFrames > 22) {
                const btn = document.getElementById('str-btn-' + closestIdx);
                if (btn) btn.classList.add('tuned');
            }
        } else {
            const noteNum = 12 * (Math.log(smoothFreq / 440) / Math.log(2)) + 69;
            const roundedNote = Math.round(noteNum);
            const noteName = NOTES[roundedNote % 12];
            const octave = Math.floor(roundedNote / 12) - 1;
            displayNote = noteName + octave;
            targetCents = (noteNum - roundedNote) * 100;
        }

        smoothCents = smoothCents * 0.72 + targetCents * 0.28;

        document.getElementById('note-name').textContent = displayNote;
        document.getElementById('note-freq').textContent = smoothFreq.toFixed(1) + ' Hz';

        const needle = document.getElementById('tuner-needle');
        const clampedCents = Math.max(-50, Math.min(50, smoothCents));
        needle.style.left = (50 + clampedCents) + '%';

        const status = document.getElementById('tuner-status');
        if (Math.abs(smoothCents) <= 3.5) {
            needle.style.background = '#00e676';
            document.getElementById('note-name').style.color = '#00e676';
            status.textContent = '✔ СТРУНА НАСТРОЕНА';
        } else {
            needle.style.background = '#ff1744';
            document.getElementById('note-name').style.color = '#ffffff';
            status.textContent = smoothCents < 0 ? 'Подтяните колок ↑' : 'Ослабьте колок ↓';
        }
    } else if (Date.now() - lastValidTime > 900) {
        smoothFreq = 0;
        stableFrames = 0;
        freqHistory = new Array();
        smoothCents = smoothCents * 0.85;
        document.getElementById('tuner-needle').style.left = (50 + smoothCents) + '%';
    }
    requestAnimationFrame(updateTuner);
}

// ==========================================
// 2. МЕТРОНОМ
// ==========================================
let bpm = 120;
let beatsPerMeasure = 4;
let currentBeat = 0;
let metroRunning = false;
let nextNoteTime = 0.0;
let timerID = null;

const bpmNum = document.getElementById('bpm-num');
const bpmSlider = document.getElementById('bpm-slider');
const beatIndicators = document.getElementById('beat-indicators');

function renderBeatDots() {
    beatIndicators.innerHTML = '';
    for (let i = 0; i < beatsPerMeasure; i++) {
        const dot = document.createElement('div');
        dot.className = 'beat-dot' + (i === 0 ? ' accent' : '');
        beatIndicators.appendChild(dot);
    }
}
renderBeatDots();

function setBpm(val) {
    bpm = Math.max(30, Math.min(260, parseInt(val)));
    bpmNum.textContent = bpm;
    bpmSlider.value = bpm;
}

bpmSlider.addEventListener('input', e => setBpm(e.target.value));
document.getElementById('bpm-minus').onclick = () => setBpm(bpm - 1);
document.getElementById('bpm-plus').onclick = () => setBpm(bpm + 1);

document.getElementById('time-sig').addEventListener('change', e => {
    beatsPerMeasure = parseInt(e.target.value);
    currentBeat = 0;
    renderBeatDots();
});

function scheduleClick(beatNumber, time) {
    const ctx = getAudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const soundType = document.getElementById('sound-type').value;

    const isAccent = (beatNumber === 0);
    if (soundType === 'wood') {
        osc.type = 'triangle';
        osc.frequency.value = isAccent ? 1200 : 800;
    } else if (soundType === 'beep') {
        osc.type = 'sine';
        osc.frequency.value = isAccent ? 1000 : 600;
    } else {
        osc.type = 'square';
        osc.frequency.value = isAccent ? 2000 : 1400;
    }

    gain.gain.setValueAtTime(isAccent ? 0.6 : 0.35, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(time);
    osc.stop(time + 0.05);

    const dots = document.querySelectorAll('.beat-dot');
    setTimeout(() => {
        dots.forEach(d => d.classList.remove('active'));
        if (dots[beatNumber]) dots[beatNumber].classList.add('active');
    }, Math.max(0, (time - ctx.currentTime) * 1000));
}

function scheduler() {
    const ctx = getAudioContext();
    while (nextNoteTime < ctx.currentTime + 0.1) {
        scheduleClick(currentBeat, nextNoteTime);
        nextNoteTime += 60.0 / bpm;
        currentBeat = (currentBeat + 1) % beatsPerMeasure;
    }
    timerID = setTimeout(scheduler, 25);
}

document.getElementById('btn-metro-start').addEventListener('click', function() {
    if (metroRunning) {
        metroRunning = false;
        clearTimeout(timerID);
        this.textContent = '▶ СТАРТ';
        this.classList.remove('stop');
        AdManager.tryShowInterstitial('stop_metronome');
    } else {
        const ctx = getAudioContext();
        metroRunning = true;
        currentBeat = 0;
        nextNoteTime = ctx.currentTime + 0.05;
        scheduler();
        this.textContent = '⏹ СТОП';
        this.classList.add('stop');
    }
});

let tapTimes = new Array();
document.getElementById('btn-tap').addEventListener('click', () => {
    const now = Date.now();
    if (tapTimes.length > 0 && now - tapTimes[tapTimes.length - 1] > 2000) {
        tapTimes = new Array();
    }
    tapTimes.push(now);
    if (tapTimes.length > 1) {
        if (tapTimes.length > 5) tapTimes.shift();
        let intervals = new Array();
        for (let i = 1; i < tapTimes.length; i++) intervals.push(tapTimes[i] - tapTimes[i - 1]);
        const avg = intervals.reduce((a, b) => a + b) / intervals.length;
        setBpm(Math.round(60000 / avg));
    }
});

// ==========================================
// 3. КАМЕРТОН
// ==========================================
let toneOsc = null;
const toneSlider = document.getElementById('tone-slider');
const toneHzText = document.getElementById('tone-hz');

toneSlider.addEventListener('input', e => {
    toneHzText.textContent = e.target.value;
    if (toneOsc) toneOsc.frequency.value = e.target.value;
});

document.querySelectorAll('.btn-chip').forEach(chip => {
    chip.addEventListener('click', () => {
        const hz = chip.dataset.hz;
        toneSlider.value = hz;
        toneHzText.textContent = hz;
        if (toneOsc) toneOsc.frequency.value = hz;
    });
});

document.getElementById('btn-tone-toggle').addEventListener('click', function() {
    if (toneOsc) {
        toneOsc.stop();
        toneOsc = null;
        this.textContent = '🔊 Включить звук';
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
