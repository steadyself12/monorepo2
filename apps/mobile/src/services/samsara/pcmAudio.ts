/**
 * PCM16 audio helpers shared by the two Samsara playback paths — the live
 * realtime stream (samsaraRealtimeService) and the pre-rendered breathing clips
 * (breathingController).
 *
 * Both need the same thing: 24kHz PCM16 from OpenAI turned into 48kHz base64 for
 * ExpoPlayAudioStream (the library does not accept 24kHz on iOS). The live path
 * does it on ARRIVING CHUNKS, which is where the subtleties are, and why this
 * lives in one place instead of being written twice:
 *
 *  1. STATE ACROSS CHUNKS. Linear interpolation needs the previous sample, and a
 *     delta boundary is not a clip boundary. Restarting each chunk from
 *     prevSample = 0 interpolates the first output sample halfway to SILENCE —
 *     an audible click at every boundary, i.e. ~10 clicks a second of "breaking
 *     up" that gets worse the more chunks a response arrives in.
 *
 *  2. ODD BYTE LENGTHS. Nothing guarantees a delta carries a whole number of
 *     16-bit samples. A chunk with an odd length must hold its last byte back
 *     for the next one; dropping it (what `length / 2` silently does) both
 *     loses a half sample and inverts the byte order of everything after it in
 *     that chunk — a burst of noise.
 *
 *  3. ENCODING. This runs on the JS thread while audio is playing. encodeBase64
 *     below writes 4 characters per 3 bytes straight out of the buffer, instead
 *     of building a whole intermediate binary string one `+=` at a time and then
 *     running `btoa` over it. Measured, that is only ~1.15x faster per delta —
 *     it is NOT the fix for glitching, so don't remember it as one. What it does
 *     buy is one less full copy of every chunk, which matters on the low-RAM
 *     Android devices that made streaming playback iOS-only in the first place.
 */

const B64_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

// Characters accumulated before flushing into the parts array. Bounds the length
// of any single string being concatenated onto.
const B64_FLUSH_CHARS = 8192;

/**
 * Base64-encode raw bytes. Equivalent to `btoa(String.fromCharCode(...bytes))`
 * but without materialising the intermediate binary string — see (3) above.
 */
export function encodeBase64(bytes: Uint8Array): string {
  const parts: string[] = [];
  let out = "";
  const remainder = bytes.length % 3;
  const main = bytes.length - remainder;
  for (let i = 0; i < main; i += 3) {
    const t = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
    out +=
      B64_ALPHABET[(t >> 18) & 63] +
      B64_ALPHABET[(t >> 12) & 63] +
      B64_ALPHABET[(t >> 6) & 63] +
      B64_ALPHABET[t & 63];
    if (out.length >= B64_FLUSH_CHARS) {
      parts.push(out);
      out = "";
    }
  }
  if (remainder === 1) {
    const t = bytes[main] << 16;
    out += B64_ALPHABET[(t >> 18) & 63] + B64_ALPHABET[(t >> 12) & 63] + "==";
  } else if (remainder === 2) {
    const t = (bytes[main] << 16) | (bytes[main + 1] << 8);
    out +=
      B64_ALPHABET[(t >> 18) & 63] +
      B64_ALPHABET[(t >> 12) & 63] +
      B64_ALPHABET[(t >> 6) & 63] +
      "=";
  }
  parts.push(out);
  return parts.join("");
}

/**
 * Carried between consecutive chunks of ONE continuous stream. See (1) and (2).
 * Mutated in place by upsample24kTo48k.
 */
export interface Pcm16StreamState {
  /** Last source sample of the previous chunk, for the first interpolation. */
  prevSample: number;
  /** Trailing byte of an odd-length chunk, held back for the next one. */
  carryByte: number | null;
}

/** Fresh state for a new stream (a response, or a clip). */
export function createPcm16StreamState(): Pcm16StreamState {
  return { prevSample: 0, carryByte: null };
}

/**
 * Upsample one chunk of 24kHz PCM16 (base64) to 48kHz PCM16 (base64) by linear
 * interpolation, carrying interpolation + byte alignment across chunks via
 * `state`. Pass a fresh state per stream; reuse it for every chunk of that
 * stream, in order. Returns "" for unusable input.
 */
export function upsample24kTo48k(
  base64Audio: string,
  state: Pcm16StreamState,
): string {
  let binary: string;
  try {
    binary = global.atob(base64Audio);
  } catch {
    return "";
  }
  if (state.carryByte !== null) {
    binary = String.fromCharCode(state.carryByte) + binary;
    state.carryByte = null;
  }
  const srcSamples = binary.length >> 1;
  // Hold an unpaired trailing byte back for the next chunk.
  if (binary.length & 1) {
    state.carryByte = binary.charCodeAt(binary.length - 1) & 0xff;
  }
  if (srcSamples === 0) return "";

  const output = new Uint8Array(srcSamples * 4);
  let prevSample = state.prevSample;
  for (let i = 0; i < srcSamples; i++) {
    let sample =
      binary.charCodeAt(i * 2) | (binary.charCodeAt(i * 2 + 1) << 8);
    if (sample >= 0x8000) sample -= 0x10000; // to signed

    const interp = (prevSample + sample) >> 1;
    const interpUnsigned = interp < 0 ? interp + 0x10000 : interp;
    output[i * 4] = interpUnsigned & 0xff;
    output[i * 4 + 1] = (interpUnsigned >> 8) & 0xff;

    const sampleUnsigned = sample < 0 ? sample + 0x10000 : sample;
    output[i * 4 + 2] = sampleUnsigned & 0xff;
    output[i * 4 + 3] = (sampleUnsigned >> 8) & 0xff;

    prevSample = sample;
  }
  state.prevSample = prevSample;
  return encodeBase64(output);
}
