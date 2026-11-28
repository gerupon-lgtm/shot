// One bar per line. Durations use sixteenth notes.
const ring={
  bpm:154,
  intro:`Gm9 | G4/4 A4/2 Bb4/2 D5/8
Ebmaj7 | C5/4 Bb4/4 G4/6 ./2
Cm7 | G4/4 A4/2 Bb4/2 C5/8
D7 | A4/8 ./4 D4/4`,
  drive:`Gm9 | G4/4 A4/2 Bb4/2 D5/8
Fadd9 | C5/6 Bb4/2 A4/4 ./4
Ebmaj7 | G4/4 A4/2 Bb4/2 D5/8
Gm/Bb | C5/4 Bb4/2 A4/2 G4/6 ./2
Gm9 | G4/4 A4/2 Bb4/2 D5/8
Bbmaj7/F | F5/6 Eb5/2 D5/6 ./2
Ebmaj7 | Eb5/4 D5/2 C5/2 Bb4/4 A4/4
Gm | G4/12 ./4`,
  turn:`Cm7 | Eb5/8 D5/4 C5/4
Bbmaj7 | D5/6 C5/2 Bb4/6 ./2
Ebmaj7 | G4/4 Bb4/4 C5/8
D7 | A4/8 ./4 A4/4
Cm7 | Eb5/8 D5/4 C5/4
Bbmaj7/D | D5/6 F5/2 D5/6 ./2
Cm7 | C5/4 Bb4/2 A4/2 G4/8
D7 | A4/12 ./4`,
  bridge:`Ebmaj7 | G4/8 ./4 Bb4/4
Bb/D | F4/8 ./4 A4/4
Cm7 | G4/6 A4/2 Bb4/8
D7 | A4/12 ./4`,
  lift:`Bbmaj7 | Bb4/4 C5/2 D5/2 F5/8
F/A | F5/6 Eb5/2 C5/8
Ebmaj7 | Bb4/4 C5/2 D5/2 G5/8
Bb/D | F5/4 D5/4 Bb4/6 ./2
Cm7 | C5/4 D5/2 Eb5/2 G5/8
Gm/Bb | F5/6 Eb5/2 D5/8
Cm7 | Eb5/4 D5/2 C5/2 Bb4/4 A4/4
D7 | A4/12 ./4`,
  peak:`Gm | G4/4 A4/2 Bb4/2 D5/6 D5/2
Fadd9 | C5/6 Bb4/2 A4/4 C5/4
Ebmaj7 | G4/4 A4/2 Bb4/2 D5/8
D7 | D5/6 C5/2 A4/6 ./2
Cm7 | C5/4 D5/2 Eb5/2 G5/8
Bb/D | F5/6 Eb5/2 D5/8
Ebmaj7 | Eb5/4 D5/2 C5/2 Bb4/4 A4/4
Gm | G4/12 ./4`
};

const forge={
  bpm:117,
  intro:`Em | E4/4 E4/2 ./2 G4/6 E4/2
Cmaj7 | G4/8 E4/6 ./2
Em | E4/4 E4/2 ./2 G4/6 A4/2
B7 | F#4/8 ./4 B3/4`,
  drive:`Em | E4/4 E4/2 ./2 G4/6 A4/2
G/D | B4/6 A4/2 G4/8
Cmaj7 | E4/4 E4/2 ./2 G4/6 A4/2
Am7 | C5/4 B4/4 A4/6 ./2
Em | E4/4 E4/2 ./2 G4/6 A4/2
G | B4/6 D5/2 B4/4 ./4
Am7 | C5/4 B4/2 A4/2 G4/4 F#4/4
Em | E4/12 ./4`,
  turn:`Cmaj7 | G4/8 A4/4 B4/4
G/B | D5/8 B4/6 ./2
Am7 | A4/6 G4/2 E4/8
B7 | F#4/12 ./4
Cmaj7 | G4/8 A4/4 B4/4
G/B | D5/6 E5/2 D5/8
Am7 | C5/4 B4/4 A4/8
B7 | F#4/8 ./4 B3/4`,
  bridge:`Em | E4/8 ./4 G4/4
Cmaj7 | E4/12 ./4
Am7 | A4/8 G4/4 E4/4
B7 | F#4/12 ./4`,
  lift:`Gmaj7 | G4/4 G4/2 ./2 B4/6 D5/2
D/F# | D5/8 A4/8
Em7 | G4/4 G4/2 ./2 B4/6 D5/2
Cmaj7 | E5/6 D5/2 C5/6 ./2
Am7 | C5/4 C5/2 ./2 E5/6 D5/2
Em/G | B4/8 G4/8
Am7 | A4/4 B4/4 C5/4 A4/4
B7 | B4/12 ./4`,
  peak:`Em | E4/4 E4/2 E4/2 G4/6 A4/2
D | A4/6 F#4/2 D4/4 ./4
Cmaj7 | E4/4 E4/2 E4/2 G4/6 A4/2
B7 | B4/8 F#4/6 ./2
Em7 | G4/4 G4/2 G4/2 B4/6 D5/2
Cmaj7 | E5/6 D5/2 C5/8
Am7 | C5/4 B4/2 A4/2 G4/4 F#4/4
Em | E4/12 ./4`
};

const convoy={
  bpm:168,
  intro:`Dm9 | ./4 A4/4 F4/4 G4/4
Fmaj7 | A4/12 ./4
Bbmaj7 | ./4 Bb4/4 A4/4 G4/4
A7 | A4/10 ./6`,
  drive:`Dm9 | ./2 A4/6 F4/4 G4/4
Fmaj7 | A4/8 C5/4 A4/4
Bbmaj7 | ./2 A4/6 F4/4 G4/4
Cadd9 | G4/8 E4/6 ./2
Dm9 | ./2 A4/6 F4/4 G4/4
F/A | A4/8 C5/4 D5/4
Bbmaj7 | D5/6 C5/2 Bb4/4 A4/4
Dm | F4/4 E4/4 D4/6 ./2`,
  turn:`Fmaj7 | C5/8 A4/4 G4/4
C/E | G4/8 E4/6 ./2
Dm7 | A4/8 F4/4 E4/4
Bbmaj7 | F4/12 ./4
Fmaj7 | C5/8 A4/4 G4/4
C | G4/6 A4/2 C5/8
Gm7 | Bb4/8 G4/4 F4/4
A7 | E4/12 ./4`,
  bridge:`Bbmaj7 | ./4 F4/4 G4/4 A4/4
F/A | A4/12 ./4
Gm9 | ./4 G4/4 A4/4 Bb4/4
A7 | A4/12 ./4`,
  lift:`Fmaj7 | ./2 C5/6 A4/4 Bb4/4
C | C5/8 E5/4 C5/4
Dm7 | ./2 C5/6 A4/4 Bb4/4
Bbmaj7 | D5/10 C5/2 Bb4/4
Gm7 | ./2 D5/6 Bb4/4 C5/4
Dm/A | D5/8 F5/4 D5/4
Bbmaj7 | D5/6 C5/2 Bb4/4 G4/4
A7 | A4/12 ./4`,
  peak:`Dm | A4/6 A4/2 F4/4 G4/4
F | A4/8 C5/4 A4/4
Bbmaj7 | A4/6 A4/2 F4/4 G4/4
C | G4/8 E4/4 G4/4
Dm | A4/6 A4/2 C5/4 D5/4
F/A | F5/8 E5/4 C5/4
Gm7 | D5/6 C5/2 Bb4/4 A4/4
Dm | F4/4 E4/4 D4/6 ./2`
};

const archive={
  bpm:142,
  intro:`Am9 | E5/6 D5/2 C5/6 ./2
Fmaj7 | C5/6 D5/2 E5/6 ./2`,
  drive:`Am9 | E5/6 D5/2 C5/4 A4/4
Fmaj7 | C5/6 D5/2 E5/6 ./2
Dm7 | F5/6 E5/2 D5/4 A4/4
Am | C5/4 B4/4 A4/6 ./2`,
  turn:`Fmaj7 | A4/8 C5/4 E5/4
C/E | G5/6 E5/2 D5/6 ./2
Dm7 | F5/8 E5/4 D5/4
E7 | B4/12 ./4`,
  bridge:`Am | E5/8 D5/4 C5/4
Fmaj7 | C5/8 D5/4 E5/4
Dm7 | F5/6 E5/2 D5/8
E7 | B4/10 ./6`,
  lift:`Cmaj7 | G5/6 F5/2 E5/4 C5/4
Am7 | E5/6 F5/2 G5/6 ./2
Dm7 | F5/8 E5/4 D5/4
E7 | E5/6 D5/2 B4/6 ./2`,
  peak:`Am | E5/4 E5/2 D5/2 C5/4 A4/4
E7 | B4/4 D5/4 E5/6 ./2`
};

const crown={
  bpm:158,
  intro:`F#m | F#4/6 F#4/2 A4/8
Dmaj7 | A4/4 G#4/4 F#4/6 ./2`,
  drive:`F#m | C#5/6 C#5/2 A4/4 F#4/4
E | B4/8 G#4/6 ./2
Dmaj7 | C#5/6 C#5/2 A4/4 F#4/4
F#m | A4/4 G#4/4 F#4/6 ./2`,
  turn:`Bm7 | D5/8 C#5/4 B4/4
A/C# | C#5/8 A4/6 ./2
Dmaj7 | F#5/6 E5/2 D5/8
C#7 | C#5/12 ./4`,
  bridge:`Dmaj7 | A4/8 ./4 F#4/4
A/C# | E4/8 ./4 A4/4
Bm7 | B4/8 A4/4 F#4/4
C#7 | G#4/12 ./4`,
  lift:`Amaj7 | E5/6 E5/2 C#5/4 A4/4
E/G# | B4/8 G#4/6 ./2
Dmaj7 | D5/6 D5/2 F#5/4 E5/4
C#7 | C#5/8 G#4/6 ./2`,
  peak:`F#m | C#5/6 C#5/2 A4/4 F#4/4
C#7 | G#4/4 B4/4 C#5/6 ./2`
};

const slipway={
  bpm:166,
  intro:`Dm7 | ./6 D4/2 F4/4 A4/4
Bbmaj7 | Bb4/6 A4/2 F4/8`,
  drive:`Dm7 | ./2 D4/2 F4/4 A4/8
Bbmaj7 | Bb4/6 A4/2 F4/4 ./4
Gm7 | ./2 G4/2 Bb4/4 D5/8
Dm/A | C5/4 A4/4 D5/6 ./2`,
  turn:`Fmaj7 | A4/8 G4/4 F4/4
C | G4/6 A4/2 G4/6 ./2`,
  bridge:`Bbmaj7 | F4/8 ./4 A4/4
A7 | E4/8 ./4 A4/4`,
  lift:`Bbmaj7 | ./2 F4/2 A4/4 Bb4/8
C | C5/6 D5/2 E5/6 ./2`,
  peak:`Dm | D5/4 A4/2 ./2 F4/4 A4/4
A7 | E5/6 D5/2 C#5/6 ./2`
};

const tide={
  bpm:119,
  intro:`Emaj7 | G#4/10 B4/2 C#5/4
Amaj7 | B4/4 A4/4 E4/6 ./2`,
  drive:`Emaj7 | G#4/10 B4/2 C#5/4
Amaj7 | B4/4 A4/4 E4/6 ./2
C#m7 | G#4/10 B4/2 C#5/4
E/B | B4/4 G#4/4 E4/6 ./2`,
  turn:`F#m7 | A4/8 C#5/4 E5/4
B7 | D#5/8 B4/6 ./2`,
  bridge:`Amaj7 | C#5/12 B4/4
E/G# | G#4/10 ./6`,
  lift:`Amaj7 | C#5/10 E5/2 F#5/4
B7 | E5/4 D#5/4 B4/6 ./2`,
  peak:`E | B4/6 G#4/2 B4/4 C#5/4
C#m7 | E5/8 C#5/6 ./2`
};

const rail={
  bpm:137,
  intro:`Cm | C4/2 ./2 G4/4 G4/4 Eb4/4
Abmaj7 | F4/6 Eb4/2 C4/6 ./2`,
  drive:`Cm7 | G4/2 ./2 G4/4 Eb4/4 C4/4
Bb | D4/6 F4/2 F4/4 ./4
Abmaj7 | G4/2 ./2 G4/4 Eb4/4 C4/4
Cm | F4/4 Eb4/4 C4/6 ./2`,
  turn:`Fm7 | Ab4/8 G4/4 F4/4
G7 | D4/8 G4/6 ./2`,
  bridge:`Abmaj7 | Eb4/8 ./4 C4/4
G7 | D4/8 ./4 F4/4`,
  lift:`Ebmaj7 | Bb4/2 ./2 Bb4/4 G4/4 Eb4/4
Bb | F4/4 G4/4 Bb4/6 ./2`,
  peak:`Cm | G4/2 ./2 G4/4 Eb4/4 C4/4
G7 | D4/4 F4/4 G4/6 ./2`
};

const tones={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
function pitch(name){
  const m=name.match(/^([A-G])([b#]?)(-?\d+)$/);
  return 12*(Number(m[3])+1)+tones[m[1]]+(m[2]==='#'?1:m[2]==='b'?-1:0);
}
const harmonies={'':[0,4,7],m:[0,3,7],m7:[0,3,7,10],maj7:[0,4,7,11],m9:[0,3,7,10,14],add9:[0,4,7,14],7:[0,4,7,10],dim7:[0,3,6,9],m7b5:[0,3,6,10],'7b9':[0,4,7,10,13],13:[0,4,10,14,21]};
function bars(raw,part){
  return raw.trim().split('\n').map((row,i)=>{
    const [symbol,line]=row.trim().split(/\s*\|\s*/);
    const [,root,quality,bass]=symbol.match(/^([A-G][b#]?)([^/]*)(?:\/(.+))?$/);
    const r=pitch(root+'3'),chord=harmonies[quality].map(v=>r+v);
    const lead=[];let t=0;
    for(const token of line.split(/\s+/)){
      const [name,len]=token.split('/'),steps=Number(len);
      if(name!=='.')lead[t]={note:pitch(name),len:steps};
      t+=steps;
    }
    if(t!==16)throw new Error('Score length '+symbol+' '+line);
    return {lead,part,i,bass:pitch((bass||root)+'2'),chord};
  });
}
export const OPENING_MUSIC={bpm:112,repeatFrom:4,route:[
  ...bars(`Dm9 | F4/4 G4/4 A4/8
Bbmaj7 | D5/6 C5/2 A4/6 ./2
Gm7 | Bb4/4 A4/2 G4/2 F4/8
A7 | E4/10 ./6`,'bridge'),
  ...bars(`Dm9 | F4/4 G4/4 A4/8
F/C | C5/6 Bb4/2 A4/6 ./2
Bbmaj7 | F4/4 G4/4 A4/8
Dm/A | A4/4 G4/2 F4/2 D4/6 ./2`,'drive'),
  ...bars(`Gm7 | G4/4 A4/4 Bb4/8
F/A | D5/6 C5/2 A4/8
Bbmaj7 | D5/4 C5/4 Bb4/4 G4/4
Dm | F4/4 E4/4 D4/6 ./2`,'lift')
]};

export const MUSIC=[ring,forge,convoy,archive,crown,slipway,tide,rail].map(s=>{
  const parts=Object.fromEntries(['intro','drive','turn','bridge','lift','peak'].map(k=>[k,bars(s[k],k)]));
  return {bpm:s.bpm,route:[...parts.intro,...parts.drive,...parts.turn,...parts.bridge,...parts.lift],repeatFrom:parts.intro.length,
    climax:[...parts.peak,...parts.lift]};
});
