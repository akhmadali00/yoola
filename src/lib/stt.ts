import { env, optionalEnv } from "./env";

/** ElevenLabs Speech-to-Text. Ovozli xabar baytlarini matnga aylantiradi. */
export async function transcribe(audio: Uint8Array, filename = "voice.ogg"): Promise<string> {
  const form = new FormData();
  form.append("file", new Blob([audio as BlobPart], { type: "audio/ogg" }), filename);
  form.append("model_id", optionalEnv("ELEVENLABS_STT_MODEL") ?? "scribe_v2");
  form.append("language_code", "uz");
  const res = await fetch("https://api.elevenlabs.io/v1/speech-to-text", {
    method: "POST",
    headers: { "xi-api-key": env("ELEVENLABS_API_KEY") },
    body: form,
  });
  if (!res.ok) throw new Error(`ElevenLabs STT xatosi: ${res.status}`);
  const json = (await res.json()) as { text?: string };
  return (json.text ?? "").trim();
}
