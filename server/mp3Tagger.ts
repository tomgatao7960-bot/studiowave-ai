import fs from 'node:fs';
import path from 'node:path';
import { Track } from './types.js';
import { COVERS_DIR } from './store.js';

function encodeSynchsafe(size: number): Buffer {
  return Buffer.from([
    (size >> 21) & 0x7f,
    (size >> 14) & 0x7f,
    (size >> 7) & 0x7f,
    size & 0x7f,
  ]);
}

function makeId3v23Frame(frameId: string, payload: Buffer): Buffer {
  const header = Buffer.alloc(10);
  header.write(frameId, 0, 4, 'ascii');
  header.writeUInt32BE(payload.length, 4);
  header[8] = 0;
  header[9] = 0;
  return Buffer.concat([header, payload]);
}

/**
 * Encodes a UTF-16LE with BOM text frame (ID3v2.3 encoding 0x01)
 * for 100% crisp Portuguese accent rendering across Windows, Android, iOS, and VLC.
 */
function makeTextFrame(frameId: string, text: string): Buffer {
  const bom = Buffer.from([0x01, 0xff, 0xfe]);
  const body = Buffer.from(text, 'utf16le');
  return makeId3v23Frame(frameId, Buffer.concat([bom, body]));
}

/**
 * Encodes an ID3v2.3 APIC (Attached Picture - Front Cover 0x03) frame.
 */
function makeApicFrame(imageBuffer: Buffer, mimeType: 'image/jpeg' | 'image/png'): Buffer {
  const encoding = Buffer.from([0x00]); // ISO-8859-1 for MIME & description
  const mime = Buffer.from(`${mimeType}\0`, 'ascii');
  const picType = Buffer.from([0x03]); // 0x03 = Cover (front)
  const desc = Buffer.from([0x00]); // empty description + null terminator
  return makeId3v23Frame('APIC', Buffer.concat([encoding, mime, picType, desc, imageBuffer]));
}

/**
 * Encodes an ID3v2.3 USLT (Unsynchronized Lyrics) frame in UTF-16LE.
 */
function makeLyricsFrame(lyrics: string): Buffer {
  const encoding = Buffer.from([0x01]);
  const lang = Buffer.from('por', 'ascii');
  const emptyDesc = Buffer.from([0xff, 0xfe, 0x00, 0x00]);
  const bom = Buffer.from([0xff, 0xfe]);
  const textBuf = Buffer.from(lyrics.slice(0, 8000), 'utf16le');
  return makeId3v23Frame('USLT', Buffer.concat([encoding, lang, emptyDesc, bom, textBuf]));
}

/**
 * Strips any pre-existing ID3v2 header so we never stack duplicate tags.
 */
function stripExistingId3v2(mp3Buffer: Buffer): Buffer {
  if (mp3Buffer.length > 10 && mp3Buffer.subarray(0, 3).toString('ascii') === 'ID3') {
    const tagSize =
      ((mp3Buffer[6] & 0x7f) << 21) |
      ((mp3Buffer[7] & 0x7f) << 14) |
      ((mp3Buffer[8] & 0x7f) << 7) |
      (mp3Buffer[9] & 0x7f);
    const totalSkip = 10 + tagSize;
    if (totalSkip < mp3Buffer.length) {
      return mp3Buffer.subarray(totalSkip);
    }
  }
  return mp3Buffer;
}

function loadCoverImageForMp3(track: Track): { buffer: Buffer; mime: 'image/jpeg' | 'image/png' } | null {
  if (track.coverUrl?.startsWith('/storage/covers/')) {
    const filePath = path.join(COVERS_DIR, path.basename(track.coverUrl));
    if (fs.existsSync(filePath)) {
      const ext = path.extname(filePath).toLowerCase();
      if (ext === '.jpg' || ext === '.jpeg') {
        return { buffer: fs.readFileSync(filePath), mime: 'image/jpeg' };
      }
      if (ext === '.png') {
        return { buffer: fs.readFileSync(filePath), mime: 'image/png' };
      }
    }
  }

  // Fallback for tracks with SVG covers: embed the crisp 512x512 StudioWave AI PNG icon
  const fallbackIconPaths = [
    path.join(process.cwd(), 'public', 'icons', 'icon-512.png'),
    path.join(process.cwd(), 'dist', 'icons', 'icon-512.png'),
  ];
  for (const p of fallbackIconPaths) {
    if (fs.existsSync(p)) {
      return { buffer: fs.readFileSync(p), mime: 'image/png' };
    }
  }
  return null;
}

/**
 * Embeds ID3v2.3 album art (APIC), title, artist, album, genre, year, and lyrics
 * directly into an MP3 Buffer so every MP3 player displays the cover art natively.
 */
export function embedCoverAndMetadataIntoMp3(mp3Buffer: Buffer, track: Track): Buffer {
  const cleanAudio = stripExistingId3v2(mp3Buffer);
  const frames: Buffer[] = [
    makeTextFrame('TIT2', track.title || 'StudioWave AI'),
    makeTextFrame('TPE1', 'StudioWave AI'),
    makeTextFrame('TALB', track.sagaTitle || (track.isStory ? 'StudioWave AI — Histórias Cantadas' : 'StudioWave AI')),
    makeTextFrame('TCON', (track.genres || []).join(' / ') || 'Music'),
    makeTextFrame('TYER', String(new Date(track.createdAt || Date.now()).getFullYear())),
  ];

  if (track.lyrics && track.lyrics.trim() && !track.instrumentalOnly) {
    frames.push(makeLyricsFrame(track.lyrics.trim()));
  }

  const cover = loadCoverImageForMp3(track);
  if (cover) {
    frames.push(makeApicFrame(cover.buffer, cover.mime));
  }

  const framesBuf = Buffer.concat(frames);
  const id3Header = Buffer.concat([
    Buffer.from('ID3', 'ascii'),
    Buffer.from([0x03, 0x00, 0x00]), // ID3v2.3.0, flags=0
    encodeSynchsafe(framesBuf.length),
  ]);

  return Buffer.concat([id3Header, framesBuf, cleanAudio]);
}
