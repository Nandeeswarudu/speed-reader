const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const statusEl = document.getElementById("status");

let recorder, chunks = [];
let timer, words = [], index = 0;
let paused = false;
let pdfLoading = false;
let audio;

// ---------------- START ----------------
function start() {
  if (pdfLoading) {
    alert("PDF is still loading. Please wait.");
    return;
  }

  const text = document.getElementById("textInput").value.trim();
  if (!text) {
    alert("Please add text or upload a PDF.");
    return;
  }

  chunks = [];
  words = text.split(/\s+/);
  index = 0;
  paused = false;

  const wpm = +document.getElementById("wpm").value;
  const delay = 60000 / wpm;

  // Estimated duration
  const seconds = Math.ceil(words.length / wpm * 60);
  statusEl.innerText = `Estimated video duration: ${seconds}s`;

  // Audio
  audio = new Audio();
  audio.loop = true;
  const musicInput = document.getElementById("musicInput");
  if (musicInput.files.length > 0) {
    audio.src = URL.createObjectURL(musicInput.files[0]);
  }

  // Capture canvas + audio
  const stream = canvas.captureStream(30);
  const audioCtx = new AudioContext();
  const source = audioCtx.createMediaElementSource(audio);
  const dest = audioCtx.createMediaStreamDestination();
  source.connect(dest);
  source.connect(audioCtx.destination);
  dest.stream.getAudioTracks().forEach(t => stream.addTrack(t));

  recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
  recorder.ondataavailable = e => chunks.push(e.data);
  recorder.onstop = onRecordingStop;

  recorder.start();
  audio.play();

  timer = setInterval(() => {
    if (paused) return;

    if (index >= words.length) {
      stop();
      return;
    }

    drawWord(words[index++]);
  }, delay);
}

// ---------------- STOP ----------------
function stop() {
  clearInterval(timer);
  setTimeout(() => {
    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
    }
    if (audio) audio.pause();
  }, 300);
}

// ---------------- PAUSE / RESUME ----------------
function togglePause() {
  paused = !paused;
  statusEl.innerText = paused ? "Paused" : "Resumed";
  if (audio) paused ? audio.pause() : audio.play();
}

// ---------------- DRAW WORD ----------------
function drawWord(word) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "white";
  ctx.font = "96px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(word, canvas.width / 2, canvas.height / 2);
}

// ---------------- RECORDING DONE ----------------
function onRecordingStop() {
  const blob = new Blob(chunks, { type: "video/webm" });
  const url = URL.createObjectURL(blob);
  const a = document.getElementById("download");
  a.href = url;
  a.download = "speed-reading.webm";
  document.getElementById("downloadWrap").style.display = "block";
  statusEl.innerText = "Recording complete";
}

// ---------------- PDF HANDLER ----------------
document.getElementById("pdfInput").addEventListener("change", async e => {
  const file = e.target.files[0];
  if (!file) return;

  pdfLoading = true;
  statusEl.innerText = "⏳ Loading PDF…";

  const reader = new FileReader();
  reader.onload = async function () {
    const pdf = await pdfjsLib.getDocument(new Uint8Array(this.result)).promise;
    let text = "";

    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      text += content.items.map(item => item.str).join(" ") + " ";
    }

    document.getElementById("textInput").value = text;
    pdfLoading = false;
    statusEl.innerText = "PDF loaded ✔";
  };

  reader.readAsArrayBuffer(file);
});
