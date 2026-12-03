import React, { useEffect, useRef, useState } from "react";

const formats = [
  ["audio/webm;codecs=opus", "webm"],
  ["audio/mp4", "m4a"],
  ["audio/ogg;codecs=opus", "ogg"],
];

export function StoryRecorder({ lineId, busy, onSave, onClose }) {
  const capture = useRef(null);
  const pending = useRef(null);
  const [phase, setPhase] = useState("idle");
  const [error, setError] = useState("");
  const [take, setTake] = useState(null);
  const [preview, setPreview] = useState("");

  useEffect(
    () => () => {
      pending.current = null;
      const recorder = capture.current;
      capture.current = null;
      if (!recorder) return;
      recorder.onstop = null;
      recorder.onerror = null;
      recorder.ondataavailable = null;
      if (recorder.state !== "inactive") recorder.stop();
      recorder.stream.getTracks().forEach((track) => track.stop());
    },
    [],
  );

  useEffect(() => {
    if (!take) return;
    const url = URL.createObjectURL(take);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [take]);

  async function start() {
    const format = formats.find(([mime]) =>
      window.MediaRecorder?.isTypeSupported(mime),
    );
    if (!format || !navigator.mediaDevices?.getUserMedia) {
      setError(
        "Recording needs microphone access in a supported browser over HTTPS or localhost. You can still upload a take.",
      );
      return;
    }
    const [mimeType, extension] = format;
    const attempt = {};
    pending.current = attempt;
    setError("");
    setPhase("starting");
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (pending.current !== attempt) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const recorder = new MediaRecorder(stream, { mimeType });
      const chunks = [];
      capture.current = recorder;
      recorder.ondataavailable = ({ data }) => {
        if (data.size) chunks.push(data);
      };
      recorder.onerror = () => {
        if (capture.current !== recorder) return;
        capture.current = null;
        stream.getTracks().forEach((track) => track.stop());
        setError("Recording failed. Try again or upload a take.");
        setPhase("idle");
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        if (capture.current !== recorder) return;
        capture.current = null;
        if (chunks.length) {
          setTake(
            new File(chunks, `${lineId}.${extension}`, {
              type: recorder.mimeType,
            }),
          );
        } else {
          setError("No audio was captured. Try again or upload a take.");
        }
        setPhase("idle");
      };
      recorder.start();
      setPhase("recording");
    } catch {
      stream?.getTracks().forEach((track) => track.stop());
      if (pending.current !== attempt) return;
      capture.current = null;
      setError(
        "Couldn’t start the microphone. Check browser permissions or upload a take.",
      );
      setPhase("idle");
    }
  }

  return (
    <div className="story-actions">
      {phase === "starting" && <span>Waiting for microphone…</span>}
      {phase === "recording" && (
        <button
          type="button"
          onClick={() => {
            if (capture.current?.state !== "recording") return;
            setPhase("stopping");
            capture.current.stop();
          }}
        >
          Stop recording
        </button>
      )}
      {phase === "stopping" && <span>Preparing recording…</span>}
      {phase === "idle" && !take && (
        <button type="button" disabled={busy} onClick={start}>
          Start microphone
        </button>
      )}
      {take && (
        <>
          {preview && (
            <audio controls src={preview} aria-label="Recorded take preview" />
          )}
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              if (await onSave(take)) onClose();
            }}
          >
            Use recording
          </button>
        </>
      )}
      <button type="button" disabled={busy} onClick={onClose}>
        Discard recording
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
