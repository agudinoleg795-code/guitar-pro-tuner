// === ЧАСТЬ 1 ИЗ 4: РЕКЛАМА, АУДИОКОНТЕКСТ, ВКЛАДКИ И СТРОИ ===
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

document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
        btn.classList.add('active');
        const target = document.getElementById(btn.dataset.target);
        if (target) target.classList.add('active');
        AdManager.tryShowInterstitial('switch_tab_' + btn.dataset.target);
    });
});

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
    chromatic: []
};
// === ЧАСТЬ 2 ИЗ 4: КНОПКИ СТРУН И АЛГОРИТМ YIN ===
let micStream = null;
let analyser = null;
let tunerRunning = false;
let lockedStringIdx = -1;
let smoothCents = 0;
let smoothFreq = 0;
let lastValidTime = 0;

const tuningSelect = document.getElementById('tuning-select');
const stringsContainer = document.getElementById('strings-container');
const targetBadge = document.getElementById('target-string-badge');

function renderStrings() {
    if (!tuningSelect || !stringsContainer) return;
    const mode = tuningSelect.value;
    lockedStringIdx = -1;
    stringsContainer.innerHTML = '';

    if (mode === 'chromatic') {
        if (targetBadge) targetBadge.textContent = 'Струна: Хроматический';
        return;
    }

    if (targetBadge) targetBadge.textContent = 'Струна: Авто';
    GUITAR_TUNINGS[mode].forEach((str, idx) => {
        const btn = document.createElement('button');
        btn.className = 'string-btn';
        btn.id = 'str-btn-' + idx;
        btn.innerHTML = `<small>${str.string}-я</small><strong>${str.note}</strong>`;
        btn.onclick = () => {
            playGuitarString(str.freq);
            if (lockedStringIdx === idx) {
                lockedStringIdx = -1;
                if (targetBadge) targetBadge.textContent = 'Струна: Авто';
                document.querySelectorAll('.string-btn').forEach(b => b.classList.remove('detected'));
            } else {
                lockedStringIdx = idx;
                smoothFreq = 0;
                if (targetBadge) targetBadge.textContent = `Струна: ${str.string}-я (${str.note})`;
                document.querySelectorAll('.string-btn').forEach((b, i) => {
                    b.classList.toggle('detected', i === idx);
                });
            }
        };
        stringsContainer.appendChild(btn);
    });
}

if (tuningSelect) {
    tuningSelect.addEventListener('change', () => {
        renderStrings();
        AdManager.tryShowInterstitial('change_tuning_' + tuningSelect.value);
    });
    renderStrings();
}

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

function detectPitchYIN(buffer, sampleRate) {
    const bufferSize = buffer.length;
    let rms = 0;
    for (let i = 0; i < bufferSize; i++) rms += buffer[i] * buffer[i];
    rms = Math.sqrt(rms / bufferSize);
    if (rms < 0.012) return -1;

    const halfSize = Math.floor(bufferSize / 2);
    const yinBuffer = new Float32Array(halfSize);

    for (let tau = 0; tau < halfSize; tau++) {
        let sum = 0;
        for (let i = 0; i < halfSize; i++) {
            const delta = buffer[i] - buffer[i + tau];
            sum += delta * delta;
        }
        yinBuffer[tau] = sum;
    }

    yinBuffer[0] = 1;
    let runningSum = 0;
    for (let tau = 1; tau < halfSize; tau++) {
        runningSum += yinBuffer[tau];
        yinBuffer[tau] *= tau / runningSum;
    }

    const threshold = 0.15;
    let tauEstimate = -1;
    const minTau = Math.floor(sampleRate / 1000);
    const maxTau = Math.min(halfSize - 1, Math.floor(sampleRate / 55));

    for (let tau = minTau; tau < maxTau; tau++) {
        if (yinBuffer[tau] < threshold) {
            while (tau + 1 < maxTau && yinBuffer[tau + 1] < yinBuffer[tau]) tau++;
            tauEstimate = tau;
            break;
        }
    }

    if (tauEstimate === -1) return -1;

    let betterTau = tauEstimate;
    if (tauEstimate > 0 && tauEstimate < halfSize - 1) {
        const s0 = yinBuffer[tauEstimate - 1];
        const s1 = yinBuffer[tauEstimate];
        const s2 = yinBuffer[tauEstimate + 1];
        const denom = 2 * (2 * s1 - s2 - s0);
        if (denom !== 0) betterTau += (s2 - s0) / denom;
    }

    return sampleRate / betterTau;
}

// === ЧАСТЬ 3 ИЗ 4: МИКРОФОН, СТРЕЛКА И КАМЕРТОН ===
function updateTuner() {
    if (!tunerRunning || !analyser) return;

    const buffer = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(buffer);

    const freq = detectPitchYIN(buffer, audioCtx.sampleRate);
    const now = performance.now();

    const noteEl = document.getElementById('note-name');
    const freqEl = document.getElementById('note-freq');
    const needleEl = document.getElementById('tuner-needle');
    const statusEl = document.getElementById('tuner-status');

    if (freq > 55 && freq < 1000) {
        lastValidTime = now;
        smoothFreq = smoothFreq === 0 ? freq : smoothFreq * 0.7 + freq * 0.3;

        const mode = tuningSelect ? tuningSelect.value : 'chromatic';
        let targetNote = '';
        let targetFreq = 0;

        if (mode === 'chromatic') {
            const midi = Math.round(12 * Math.log2(smoothFreq / 440) + 69);
            targetFreq = 440 * Math.pow(2, (midi - 69) / 12);
            const noteName = NOTES[(midi % 12 + 12) % 12];
            const octave = Math.floor(midi / 12) - 1;
            targetNote = noteName + octave;
        } else {
            const strings = GUITAR_TUNINGS[mode];
            let chosenIdx = lockedStringIdx;

            if (chosenIdx === -1) {
                let minDiff = Infinity;
                strings.forEach((s, i) => {
                    const diff = Math.abs(12 * Math.log2(smoothFreq / s.freq));
                    if (diff < minDiff) {
                        minDiff = diff;
                        chosenIdx = i;
                    }
                });
                document.querySelectorAll('.string-btn').forEach((b, i) => {
                    b.classList.toggle('detected', i === chosenIdx);
                });
            }

            targetNote = strings[chosenIdx].note;
            targetFreq = strings[chosenIdx].freq;
        }

        const cents = 1200 * Math.log2(smoothFreq / targetFreq);
        const clampedCents = Math.max(-50, Math.min(50, cents));
        smoothCents = smoothCents * 0.75 + clampedCents * 0.25;

        if (noteEl) noteEl.textContent = targetNote;
        if (freqEl) freqEl.textContent = smoothFreq.toFixed(1) + ' Hz';

        if (needleEl) {
            const percent = 50 + smoothCents;
            needleEl.style.left = percent + '%';
            needleEl.classList.toggle('in-tune', Math.abs(smoothCents) <= 4);
        }

        if (statusEl) {
            if (Math.abs(smoothCents) <= 4) {
                statusEl.textContent = '✅ Точно настроено!';
                statusEl.style.color = '#22c55e';
            } else if (smoothCents < 0) {
                statusEl.textContent = '⬆️ Ниже нормы — подтяните колок';
                statusEl.style.color = '#f59e0b';
            } else {
                statusEl.textContent = '⬇️ Выше нормы — ослабьте струну';
                statusEl.style.color = '#ef4444';
            }
        }
    } else if (now - lastValidTime > 1200) {
        smoothFreq = 0;
        smoothCents *= 0.85;
        if (needleEl) {
            needleEl.style.left = (50 + smoothCents) + '%';
            needleEl.classList.remove('in-tune');
        }
    }

    requestAnimationFrame(updateTuner);
}

const btnMic = document.getElementById('btn-mic');
if (btnMic) {
    btnMic.addEventListener('click', async function() {
        if (tunerRunning) {
            tunerRunning = false;
            if (micStream) micStream.getTracks().forEach(t => t.stop());
            this.textContent = '🎙 Включить микрофон';
            this.classList.remove('stop');
            const st = document.getElementById('tuner-status');
            if (st) {
                st.textContent = 'Микрофон выключен';
                st.style.color = '';
            }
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
            const lowpass = ctx.createBiquadFilter();
            lowpass.type = 'lowpass';
            lowpass.frequency.value = 450;

            analyser = ctx.createAnalyser();
            analyser.fftSize = 4096;

            source.connect(lowpass);
            lowpass.connect(analyser);

            tunerRunning = true;
            smoothCents = 0;
            smoothFreq = 0;
            this.textContent = '⏹ Остановить';
            this.classList.add('stop');
            const st = document.getElementById('tuner-status');
            if (st) st.textContent = 'Дерните струну (или нажмите на неё внизу)';
            updateTuner();
        } catch (err) {
            const st = document.getElementById('tuner-status');
            if (st) st.textContent = 'Нет доступа к микрофону';
        }
    });
}

let toneOsc = null;
const btnTone = document.getElementById('btn-tone-toggle');
const toneSlider = document.getElementById('tone-slider');
const toneHzLabel = document.getElementById('tone-hz');

if (toneSlider) {
    toneSlider.addEventListener('input', () => {
        if (toneHzLabel) toneHzLabel.textContent = toneSlider.value;
        if (toneOsc) toneOsc.frequency.value = toneSlider.value;
    });
}

document.querySelectorAll('.btn-chip').forEach(chip => {
    chip.addEventListener('click', () => {
        const hz = chip.dataset.hz;
        if (toneSlider) toneSlider.value = hz;
        if (toneHzLabel) toneHzLabel.textContent = hz;
        if (toneOsc) toneOsc.frequency.value = hz;
    });
});

if (btnTone && toneSlider) {
    btnTone.addEventListener('click', function() {
        if (toneOsc) {
            toneOsc.stop();
            toneOsc.disconnect();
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
}
// === ЧАСТЬ 4 ИЗ 4: МЕТРОНОМ ===
let metroTimer = null;
let metroRunning = false;
let currentBeat = 0;
let tapTimes = [];

const timeSigSelect = document.getElementById('time-sig');
const beatIndicators = document.getElementById('beat-indicators');
const bpmNum = document.getElementById('bpm-num');
const bpmSlider = document.getElementById('bpm-slider');
const bpmMinus = document.getElementById('bpm-minus');
const bpmPlus = document.getElementById('bpm-plus');
const soundTypeSelect = document.getElementById('sound-type');
const btnTap = document.getElementById('btn-tap');
const btnMetroStart = document.getElementById('btn-metro-start');

function renderBeatIndicators() {
    if (!beatIndicators) return;
    const total = timeSigSelect ? parseInt(timeSigSelect.value, 10) : 4;
    beatIndicators.innerHTML = '';
    for (let i = 0; i < total; i++) {
        const dot = document.createElement('div');
        dot.className = 'beat-dot';
        beatIndicators.appendChild(dot);
    }
}

function setBpm(val) {
    const clamped = Math.max(30, Math.min(260, parseInt(val, 10) || 120));
    if (bpmSlider) bpmSlider.value = clamped;
    if (bpmNum) bpmNum.textContent = clamped;
    if (metroRunning) {
        stopMetronome();
        startMetronome();
    }
}

if (timeSigSelect) {
    timeSigSelect.addEventListener('change', () => {
        currentBeat = 0;
        renderBeatIndicators();
    });
}
renderBeatIndicators();

if (bpmSlider) bpmSlider.addEventListener('input', () => setBpm(bpmSlider.value));
if (bpmMinus) bpmMinus.addEventListener('click', () => setBpm(parseInt(bpmSlider.value, 10) - 1));
if (bpmPlus) bpmPlus.addEventListener('click', () => setBpm(parseInt(bpmSlider.value, 10) + 1));

if (btnTap) {
    btnTap.addEventListener('click', () => {
        const now = performance.now();
        if (tapTimes.length > 0 && now - tapTimes[tapTimes.length - 1] > 2000) {
            tapTimes = [];
        }
        tapTimes.push(now);
        if (tapTimes.length > 4) tapTimes.shift();

        if (tapTimes.length >= 2) {
            let sum = 0;
            for (let i = 1; i < tapTimes.length; i++) {
                sum += tapTimes[i] - tapTimes[i - 1];
            }
            const avgInterval = sum / (tapTimes.length - 1);
            setBpm(Math.round(60000 / avgInterval));
        }
    });
}

function playMetroClick(isAccent) {
    const ctx = getAudioContext();
    const type = soundTypeSelect ? soundTypeSelect.value : 'wood';
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (type === 'wood') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(isAccent ? 1100 : 750, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(200, ctx.currentTime + 0.04);
        gain.gain.setValueAtTime(isAccent ? 0.7 : 0.4, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.045);
    } else if (type === 'beep') {
        osc.type = 'sine';
        osc.frequency.value = isAccent ? 1320 : 880;
        gain.gain.setValueAtTime(isAccent ? 0.5 : 0.3, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
    } else {
        osc.type = 'square';
        osc.frequency.value = isAccent ? 3200 : 2400;
        gain.gain.setValueAtTime(isAccent ? 0.35 : 0.2, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.025);
    }

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.065);
}

function tickMetronome() {
    const total = timeSigSelect ? parseInt(timeSigSelect.value, 10) : 4;
    playMetroClick(currentBeat === 0);

    document.querySelectorAll('#beat-indicators .beat-dot').forEach((dot, idx) => {
        dot.classList.toggle('active', idx === currentBeat);
    });

    currentBeat = (currentBeat + 1) % total;
}

function startMetronome() {
    const bpm = bpmSlider ? parseInt(bpmSlider.value, 10) : 120;
    const intervalMs = (60 / bpm) * 1000;
    currentBeat = 0;
    tickMetronome();
    metroTimer = setInterval(tickMetronome, intervalMs);
    metroRunning = true;
}

function stopMetronome() {
    clearInterval(metroTimer);
    metroTimer = null;
    metroRunning = false;
    document.querySelectorAll('#beat-indicators .beat-dot').forEach(dot => dot.classList.remove('active'));
}

if (btnMetroStart) {
    btnMetroStart.addEventListener('click', function() {
        if (metroRunning) {
            stopMetronome();
            this.textContent = '▶ СТАРТ';
            this.classList.remove('stop');
        } else {
            getAudioContext();
            startMetronome();
            this.textContent = '⏹ СТОП';
            this.classList.add('stop');
        }
    });
}
