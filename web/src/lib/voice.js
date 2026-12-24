/* Records the learner's voice for voice typing. The microphone is on only between start() and stop() or cancel(). */
const KINDS = [["webm", "audio/webm;codecs=opus"], ["ogg", "audio/ogg;codecs=opus"], ["mp4", "audio/mp4"]];      // Chrome, Firefox, Safari
const kind = () => KINDS.find(([, mime]) => MediaRecorder.isTypeSupported(mime));
export const canRecord = () => !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder === "function" && !!kind();
export class VoiceError extends Error { constructor(code) { super(code); this.code = code; } }

const base64 = blob => new Promise((yes, no) => { const r = new FileReader(); r.onload = () => yes(r.result.slice(r.result.indexOf(",") + 1)); r.onerror = () => no(new VoiceError("mic_failed")); r.readAsDataURL(blob); });

/** Asks for the microphone and starts. onLevel(0 to 1) is called about 12 times a second. Throws VoiceError. */
export async function start(onLevel) {
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }); }
  catch (e) { throw new VoiceError({ NotAllowedError: "mic_denied", SecurityError: "mic_denied", NotFoundError: "mic_none" }[e.name] || "mic_failed"); }
  const [type, mimeType] = kind(), chunks = [];
  let recorder, sound, timer, loudest = 0, measured = false;
  const off = () => { clearInterval(timer); stream.getTracks().forEach(t => t.stop()); sound?.close().catch(() => {}); };
  try {
    recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32000 });
    recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    recorder.start(1000);
  } catch { off(); throw new VoiceError("mic_failed"); }
  /* only for the moving line and to notice silence: without it the recording still works */
  try {
    sound = new AudioContext();
    sound.resume().catch(() => {});
    const look = sound.createAnalyser(), data = new Uint8Array(look.fftSize = 1024);
    sound.createMediaStreamSource(stream).connect(look);
    timer = setInterval(() => {
      if (sound.state !== "running") return onLevel(0);
      look.getByteTimeDomainData(data);
      let sum = 0;
      for (const v of data) sum += (v - 128) ** 2;
      const level = Math.sqrt(sum / data.length) / 128;
      measured = true;
      loudest = Math.max(loudest, level);
      onLevel(Math.min(1, level * 6));
    }, 80);
  } catch { /* no level */ }
  return {
    /** Ends the recording and gives { type, audio } in base64. Pure silence is not worth sending. */
    async stop() {
      const ended = new Promise(r => { recorder.onstop = r; });
      if (recorder.state === "inactive") off(); else { recorder.stop(); await ended; off(); }
      if (!chunks.length || (measured && loudest < 0.004)) throw new VoiceError("voice_none");
      return { type, audio: await base64(new Blob(chunks)) };
    },
    cancel() { recorder.ondataavailable = null; if (recorder.state !== "inactive") recorder.stop(); off(); },
    /** When the microphone is taken away: unplugged, or a phone call. */
    onLost(fn) { stream.getAudioTracks()[0]?.addEventListener("ended", fn); }
  };
}
