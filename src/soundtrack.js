// Exact lengths of the gapless masters at 44.1 kHz.
export const TRACK_FRAMES = [1323000, 1192563, 1365675, 1245175, 1302645, 1144215, 1099635, 1227129, 1071795];
export const CUES = Object.freeze({launch:1, clear:2, withdraw:3, lose:4, all:5, boss:6, next:8});

// Match playback loudness while keeping cues about 1 dB ahead of the music.
export const TRACK_GAIN=.66;
export const CUE_GAIN=Object.freeze({launch:.62,clear:.64,withdraw:1.04,lose:1.20,all:.58,boss:.68,next:.60});
