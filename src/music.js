// One bar per line. Durations use sixteenth notes.
const ring={
  bpm:154,
  intro:`Gm9 | G3/3 ./3 D4/2 ./5 Ab4/3
Abmaj7/G | G4/3 ./2 D4/1 G3/4 ./6
Gm9 | ./3 D4/3 Ab4/1 G4/5 ./2 D5/2
D7b9 | Eb5/7 D5/1 ./3 A4/3 F#4/2`,
  drive:`Gm9 | G4/3 ./2 D5/1 Ab4/3 G4/2 ./3 D4/2
Abmaj7/G | ./3 Eb5/2 D5/3 ./1 G4/5 ./2
Gm7/F | Bb4/5 ./1 F4/3 C5/2 ./2 A4/3
D7b9 | Eb5/3 D5/1 ./4 A4/3 F#4/2 ./3
Gm9 | ./1 G4/3 ./1 D5/2 Ab4/2 G4/2 ./2 Bb4/3
Ebmaj7 | D5/6 ./1 Bb4/1 F5/4 ./3 D5/1
Am7b5 | C5/3 ./2 Eb5/2 G4/3 ./1 Bb4/2 A4/3
D7b9 | ./2 Eb5/3 D5/2 A4/5 ./2 F#4/2`,
  turn:`Cm9 | Eb5/7 ./2 G4/3 D5/4
Abmaj7 | C5/5 ./3 G4/6 ./2
Ebmaj7/G | ./3 Bb4/5 F5/7 Eb5/1
G7b9 | Ab4/6 G4/2 ./5 B4/3
Cm9 | G5/7 ./3 Eb5/3 D5/3
Abmaj7/C | C5/9 ./2 Eb4/3 G4/2
Am7b5 | Eb5/4 ./2 C5/5 Bb4/2 ./3
D7b9 | A4/6 Eb5/3 D5/2 ./5`,
  bridge:`Gm9 | G3/3 ./8 D4/2 Ab4/3
Abmaj7/G | ./6 Eb4/3 D4/3 ./4
Adim7 | F#4/5 ./2 C5/2 Eb4/4 ./3
D7b9 | D4/2 ./1 A4/2 Eb5/2 D5/3 ./3 F#5/3`,
  lift:`Gm9 | G5/7 ./1 D5/3 Ab4/2 G4/3
Bbmaj7/F | ./2 F5/4 D5/2 A4/5 ./3
Ebmaj7 | Bb4/3 F5/2 ./1 G5/6 F5/2 D5/2
D7b9 | Eb5/5 ./2 A4/2 D5/3 F#5/4
Cm9 | G5/6 ./2 Bb5/3 G5/3 Eb5/2
Gm/Bb | D5/7 ./2 G4/3 Bb4/4
Am7b5 | C5/3 Eb5/2 ./1 A5/4 G5/3 Eb5/3
D7b9 | ./3 A4/3 Eb5/2 D5/6 ./2`,
  peak:`Gm9 | G3/2 ./1 G4/2 D5/2 ./2 Ab4/2 G4/3 D4/2
Abmaj7/G | ./2 G4/3 Eb5/3 D5/4 G3/2 ./2
Gm7/F | Bb4/2 ./1 D5/3 F5/2 ./3 A4/2 Bb4/3
D7b9 | Eb5/4 D5/2 A4/1 ./2 F#4/3 D4/4
Cm9 | G4/2 C5/3 ./1 Eb5/2 G5/4 ./2 D5/2
Ebmaj7 | D5/5 Bb4/1 ./2 F5/5 Eb5/3
Adim7 | A4/3 Eb5/2 ./1 F#5/3 C5/2 ./2 Eb5/3
D7b9 | A5/5 ./1 Eb5/3 D5/3 F#4/2 ./2`
};
const forge={
  bpm:117,
  intro:`Em | E3/2 ./4 E3/1 Bb3/2 ./7
Fmaj7/E | ./3 F3/2 E3/1 ./4 C4/2 B3/4
Em | B3/3 ./3 E4/1 F4/1 E4/3 ./5
Bb7/E | Bb3/4 ./2 E4/3 ./2 F4/1 E4/4`,
  drive:`Em | E4/2 ./1 E3/2 ./1 Bb3/2 B3/3 ./3 E4/2
Fmaj7/E | ./3 F4/2 E4/1 ./3 C4/2 B3/2 ./3
Em/D | E3/3 ./3 E4/2 ./1 G4/3 F4/2 E4/2
Bb7/E | Bb3/3 ./1 E4/3 F4/1 ./3 Bb3/2 B3/3
Em | E3/2 ./1 B3/2 E4/1 ./2 Bb3/3 ./2 E4/3
Cmaj7 | ./2 G4/3 E4/1 ./4 B3/2 C4/4
Fmaj7/E | F4/3 C4/2 ./2 E4/2 ./2 F3/3 E3/2
B7b9 | ./3 C4/3 B3/2 D#4/3 ./2 F4/1 E4/2`,
  turn:`Am9 | C5/8 ./3 B4/2 E4/3
Em/G | B4/6 ./2 G4/3 F#4/5
Fmaj7 | ./3 E5/6 C5/3 A4/4
B7b9 | C5/7 B4/1 ./5 D#4/3
Am9 | E5/9 ./1 C5/3 G4/3
Cmaj7/G | B4/5 G4/2 ./4 E5/5
Fmaj7/E | A4/6 ./3 F4/3 E4/4
B7 | F#4/7 ./3 D#4/3 B3/3`,
  bridge:`Em | E3/2 ./10 Bb3/2 B3/2
Bb7/E | ./6 Bb3/2 ./5 E4/3
Fmaj7/E | F3/3 ./3 C4/3 B3/1 ./6
B7b9 | ./2 B3/2 C4/1 B3/2 ./2 F4/2 E4/1 D#4/4`,
  lift:`Em9 | B4/5 ./1 E5/3 F5/1 E5/4 ./2
Fmaj7 | C5/6 ./3 A4/3 G4/2 F4/2
Em/G | ./2 G4/3 B4/2 E5/5 ./2 D5/2
Bb7 | Bb4/3 E5/3 ./2 F5/3 E5/2 ./3
Am9 | C5/6 ./2 G4/3 B4/2 C5/3
Cmaj7 | E5/8 ./3 B4/3 G4/2
Fmaj7 | F5/4 E5/1 ./3 C5/3 A4/2 ./3
B7b9 | ./1 F#4/3 C5/3 B4/3 D#4/4 ./2`,
  peak:`Em | E3/2 E4/1 ./2 Bb3/1 B3/2 ./2 E4/3 F4/1 E4/2
Fmaj7/E | F4/3 ./3 C4/2 F3/2 E3/4 ./2
Em/D | ./2 B3/2 E4/3 ./1 G4/3 E4/2 ./3
Bb7/E | Bb3/3 E4/2 ./1 F4/2 Bb4/3 ./2 E4/3
Am9 | A3/3 ./1 E4/2 B4/3 ./2 C5/3 B4/2
Cmaj7 | G4/5 E4/1 ./2 B4/3 C5/3 ./2
Fmaj7/E | F4/3 ./2 E4/1 C5/3 A4/2 ./2 F4/3
B7b9 | C5/5 B4/2 ./2 F#4/2 D#4/3 ./2`
};
const convoy={
  bpm:168,
  intro:`Dm9 | ./5 A4/2 E5/4 ./3 C5/2
G13/D | B4/7 ./3 A4/2 E4/4
Dm9 | ./2 E4/4 A4/3 ./2 C5/5
Ebmaj7/D | Bb4/6 ./5 Eb5/2 D5/3`,
  drive:`Dm9 | ./3 E5/3 A4/2 ./3 C5/1 D5/4
G13/D | B4/6 ./1 E5/2 A4/3 ./4
Fmaj7/A | ./2 C5/4 G4/3 ./1 E5/4 D5/2
Ebmaj7/D | Bb4/5 ./3 F4/2 Eb5/3 D5/3
Dm9 | ./3 A4/2 E5/4 C5/2 ./3 D5/2
G13 | B4/7 ./4 D5/2 A4/3
Em7b5 | G4/4 Bb4/3 ./2 E5/3 D5/2 ./2
A7b9 | Bb4/5 A4/1 ./3 C#5/3 E5/4`,
  turn:`Fmaj7 | A4/9 ./2 E5/3 C5/2
G13 | B4/6 ./3 A4/3 D5/4
Dm9/A | ./3 E5/7 C5/2 A4/4
Ebmaj7 | Bb4/8 ./3 G4/3 F4/2
Fmaj7 | C5/7 ./1 G5/5 E5/3
Cmaj7/E | B4/5 ./3 G4/6 ./2
Em7b5 | D5/6 Bb4/2 ./4 G4/4
A7b9 | ./3 E5/3 C#5/6 Bb4/2 A4/2`,
  bridge:`Dm9 | ./7 E4/4 A4/2 ./3
G13/D | B3/6 ./4 E4/3 D4/3
Ebmaj7/D | ./4 Bb3/2 F4/3 ./3 Eb4/4
A7b9 | C#4/6 ./3 Bb4/3 A4/2 E5/2`,
  lift:`Dm9 | ./1 A5/6 E5/2 ./2 F5/3 D5/2
G13 | B4/5 ./2 E5/4 A5/2 G5/3
Fmaj7 | C5/3 ./1 G5/4 E5/5 ./3
Ebmaj7 | Bb4/6 ./1 F5/2 Eb5/3 D5/4
Dm9 | E5/4 A5/5 ./2 C6/2 A5/3
G13/B | B4/8 ./3 D5/3 E5/2
Em7b5 | G5/5 E5/2 ./2 Bb4/3 D5/4
A7b9 | ./3 C#5/2 E5/3 Bb4/4 A4/4`,
  peak:`Dm9 | ./1 D4/2 A4/2 ./1 E5/3 C5/2 ./2 D5/3
G13/D | B4/4 ./2 E5/2 A4/3 ./3 G4/2
Fmaj7 | A4/3 E5/2 ./2 G5/3 E5/4 ./2
Ebmaj7/D | Bb4/3 ./2 F5/3 Eb5/2 D5/4 ./2
Dm9 | A5/5 ./1 C5/3 E5/2 ./2 D5/3
G13 | B4/4 D5/2 ./2 A5/3 G5/3 ./2
Em7b5 | E5/3 Bb4/3 ./2 G4/2 D5/3 ./3
A7b9 | Bb4/3 A4/2 ./1 C#5/3 E5/3 ./2 A4/2`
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
// The archive answers each phrase backwards. The crown uses displaced brass stabs.
const archive={
  bpm:142,
  intro:'Am9 | A4/4 ./2 E5/2 B5/4 G5/4\nFmaj7 | G5/4 B5/4 E5/2 ./2 A4/4',
  drive:'Am9 | ./2 A4/2 C5/3 E5/1 B5/4 ./2 G5/2\nFmaj7 | A5/4 E5/3 ./1 C5/4 G4/4\nDm9 | F4/2 A4/3 ./1 E5/4 D5/6\nE7b9 | F5/4 E5/2 B4/3 ./1 G#4/6',
  turn:'Dm9 | A5/6 F5/2 E5/5 ./3\nE7b9 | B4/4 G#4/4 F4/4 E4/4\nFmaj7 | A4/3 C5/2 E5/5 G5/6\nE7b9 | F5/6 E5/3 ./2 G#4/5',
  bridge:'Fmaj7 | ./4 E5/6 A4/2 ./4\nAdim7 | C5/7 Eb5/3 F#5/4 ./2\nDm9 | ./3 A4/3 F5/7 E5/3\nE7b9 | G#4/6 F4/4 E4/6',
  lift:'Am9 | A5/6 ./1 E5/3 B5/6\nFmaj7 | C6/5 A5/3 E5/3 G5/5\nDm7 | D5/3 F5/3 A5/6 ./4\nE7b9 | B5/4 F5/3 E5/3 G#5/6',
  peak:'Am9 | A4/2 E5/2 B5/3 ./1 C6/4 G5/4\nE7b9 | F5/2 E5/2 B4/3 G#4/1 F5/4 E5/4'
};
const crown={
  bpm:158,
  intro:'F#m | F#3/3 ./1 G3/2 C#4/3 ./3 G4/4\nGmaj7 | F#4/3 D4/2 ./3 B3/3 G3/5',
  drive:'F#m | F#4/3 ./2 C#5/3 G4/2 A4/2 F#4/4\nGmaj7 | B4/4 ./2 D5/3 C#5/3 ./4\nBm7 | D5/2 F#5/4 B4/2 ./2 A4/6\nC#7b9 | D5/5 C#5/2 ./1 G#4/3 E#4/5',
  turn:'Dmaj7 | A5/7 F#5/2 E5/3 ./4\nBm7 | B4/6 D5/4 F#5/6\nGmaj7 | D5/6 G5/3 F#5/4 ./3\nC#7b9 | G#4/3 B4/3 D5/4 E#5/6',
  bridge:'Gmaj7 | G3/4 ./6 D4/3 ./3\nC#7b9 | D4/4 C#4/4 E#4/4 G#4/4\nDmaj7 | A3/5 ./3 F#4/6 E4/2\nC#7b9 | D4/3 C#4/3 ./2 G#4/3 E#4/5',
  lift:'F#m | F#5/7 C#5/2 A4/3 ./4\nDmaj7 | D5/3 F#5/3 A5/6 E5/4\nGmaj7 | B5/4 A5/2 G5/3 D5/7\nC#7b9 | E#5/3 G#5/3 D5/4 C#5/6',
  peak:'F#m | F#4/3 G4/1 C#5/3 ./1 F#5/3 A5/2 G5/3\nC#7b9 | G#5/3 ./1 D5/3 C#5/1 G#4/4 E#4/4'
};
// A rising deck signal, a long tidal line and the railway's staggered three-note figure.
const slipway={
 bpm:166,
 intro:'Dm9 | D4/2 ./2 A4/3 C5/1 D5/4 ./4\nBbmaj7 | F4/3 A4/1 Bb4/2 D5/2 C5/6 ./2',
 drive:'Dm9 | D4/3 E4/1 F4/2 A4/2 C5/3 A4/1 D5/4\nG13 | B4/2 ./1 D5/3 F5/2 E5/4 ./4\nBbmaj7 | D5/5 A4/3 F4/2 D5/2 C5/4\nA7b9 | Bb4/2 E5/2 C#5/3 G4/1 A4/6 ./2',
 turn:'Gm7 | G4/6 Bb4/2 A4/4 ./4\nA7b9 | C#5/4 E5/2 ./2 G5/4 F5/4',
 bridge:'Bbmaj7 | F4/7 ./1 A4/4 D5/4\nEm7b5 | G4/4 Bb4/6 ./2 E5/4',
 lift:'Gm9 | D5/5 F5/3 A5/6 ./2\nA7 | G5/2 E5/3 C#5/3 E5/4 A5/4',
 peak:'Dm9 | D5/3 A4/1 D5/3 F5/1 A5/3 G5/1 F5/4\nA7b9 | E5/4 Bb5/2 A5/2 G5/3 E5/1 C#5/4'
};
const tide={
 bpm:119,
 intro:'Emaj7 | G#4/7 ./1 B4/6 F#5/2\nAmaj7 | E5/9 C#5/3 ./4',
 drive:'C#m7 | B4/3 E5/5 G#5/3 F#5/5\nAmaj7 | E5/6 ./2 B4/4 C#5/4\nF#m7 | A4/5 C#5/3 E5/6 ./2\nB7 | D#5/4 A4/3 B4/3 F#5/6',
 turn:'G#m7 | D#5/8 ./2 F#5/6\nAmaj7 | G#5/5 E5/3 C#5/8',
 bridge:'F#m9 | C#5/9 E5/3 ./4\nB7 | A4/7 F#4/3 D#5/6',
 lift:'Amaj7 | E5/5 B5/3 A5/4 G#5/4\nB7 | F#5/5 D#5/3 A5/6 ./2',
 peak:'Emaj7 | G#5/6 B5/3 F#5/3 E5/4\nC#m7 | B4/3 E5/5 G#5/8'
};
const rail={
 bpm:137,
 intro:'Cm9 | C3/2 ./1 G3/2 ./2 Db4/1 C4/4 ./4\nAbmaj7 | Eb4/3 ./2 G4/3 Ab4/2 G4/6',
 drive:'Cm9 | C4/3 G4/2 Db5/2 C5/1 ./2 Eb5/3 Bb4/3\nAbmaj7 | G4/3 Eb4/2 Bb4/3 C5/5 ./3\nFm9 | Ab4/5 F4/2 C5/1 Eb5/4 C5/4\nG7b9 | Ab4/3 G4/2 D5/3 B4/3 ./2 D5/3',
 turn:'Dbmaj7 | F5/6 Eb5/2 C5/5 ./3\nG7b9 | B4/3 Ab4/2 D5/3 G4/8',
 bridge:'Abmaj7 | Eb4/6 ./2 G4/3 C5/5\nG7 | F4/4 ./4 B4/6 ./2',
 lift:'Fm9 | C5/5 Eb5/3 G5/5 Ab5/3\nG7b9 | Ab5/3 D5/2 B4/3 G5/6 ./2',
 peak:'Cm9 | C5/3 G5/2 Db6/2 C6/1 Bb5/4 G5/4\nG7b9 | D5/3 Ab5/2 G5/3 F5/2 D5/2 B4/4'
};
export const OPENING_MUSIC={bpm:112,repeatFrom:4,route:[
  ...bars(`Dm9 | ./4 A4/3 E5/1 F5/6 E5/2
Bbmaj7 | D5/6 A4/2 ./3 C5/2 D5/3
Gm9 | Bb4/4 D5/3 A5/1 G5/4 D5/4
A7b9 | F5/3 E5/1 C#5/4 Bb4/4 A4/4`,'bridge'),
  ...bars(`Dm9 | D5/3 A4/1 ./2 E5/2 F5/6 E5/2
Fmaj7/C | C5/6 A4/2 G4/3 A4/1 E5/4
Bbmaj7 | F5/4 D5/2 A4/2 C5/4 D5/4
A7b9 | Bb4/3 A4/1 C#5/4 E5/4 ./4`,'drive'),
  ...bars(`Gm9 | D5/3 F5/1 A5/6 G5/2 D5/4
C7 | E5/4 Bb4/2 C5/2 G5/6 E5/2
Fmaj7 | A5/6 G5/2 E5/3 C5/1 A4/4
A7b9 | Bb4/5 A4/1 G4/2 E4/4 C#5/4`,'lift')
]};
export const MUSIC=[ring,forge,convoy,archive,crown,slipway,tide,rail].map(s=>{
  const parts=Object.fromEntries(['intro','drive','turn','bridge','lift','peak'].map(k=>[k,bars(s[k],k)]));
  return {bpm:s.bpm,route:[...parts.intro,...parts.drive,...parts.turn,...parts.bridge,...parts.lift],repeatFrom:parts.intro.length,
    climax:[...parts.peak,...parts.lift]};
});
