// English lessons. Loaded after lessons.js: for any interface language except Russian
// it replaces lesson titles, texts and goals (other languages use English lessons).
(() => {
  if (!window.I18N || I18N.lang === 'ru') return;
  const PN = {
    blues: 'Blues (simple), C', jazzblues: 'Jazz blues, F', minblues: 'Minor blues, C',
    twofive: 'ii–V–I major, C', twofivemin: 'ii–V–i minor, C', turnaround: 'I–vi–ii–V (turnaround), C',
    chain: 'Chain of ii–V (major+minor), Gm', rhythm: 'Rhythm changes, A section, B♭',
    modal: 'Modal vamp: Dm7 (Dorian)', bossa: 'Slow ii–V–I (2 bars each)',
  };
  for (const k in PN) if (window.PRESETS && PRESETS[k]) PRESETS[k].name = PN[k];

  const L = {
    l0: ['Getting started and the notes', `
<p>Most MIDI keyboards <b>have no sound of their own</b> — this app makes the sound. Connect the keyboard via USB,
open the page in <b>Chrome</b> or <b>Edge</b> and allow MIDI access. The indicator at the top should show the device name.
No keyboard at hand? Play the letters <kbd>A W S E D F T G Y H U J K</kbd> on the computer keyboard
(<kbd>Z</kbd>/<kbd>X</kbd> — octave down/up) or click the keys at the bottom.</p>

<h3>Finding the notes</h3>
<p>Black keys come in groups of 2 and 3. <b>C</b> is the white key just left of a pair of black keys.
In jazz notes are called by letters — get used to it from day one:</p>
<table class="t"><tr><td>C</td><td>D</td><td>E</td><td>F</td><td>G</td><td>A</td><td>B</td></tr>
<tr><td>Do</td><td>Re</td><td>Mi</td><td>Fa</td><td>Sol</td><td>La</td><td>Si</td></tr></table>
<p>A <b>semitone</b> is the neighbouring key (black keys included). <b>♭ (flat)</b> is a semitone lower: E♭ is the black key left of E.
<b>♯ (sharp)</b> is a semitone higher. The same black key is both F♯ and G♭.</p>

<h3>Hands</h3>
<p>Fingers are numbered from the thumb: 1 — thumb, 5 — little finger. Keep the hand rounded, as if holding an apple,
shoulders relaxed. Play with the fingertips, not flat fingers.</p>

<h3>Sound latency</h3>
<p>The browser adds 10–40 ms of latency. If the sound is noticeably late, close heavy tabs and programs.
Wired headphones are better than Bluetooth (Bluetooth adds 150+ ms — impossible to play).</p>`,
      ['Play all 12 different notes (white and black)', 'Find C in three different octaves', 'Play all white keys from C to C, naming each one aloud by letter']],

    l1: ['Swing and time', `
<p>Jazz swings not because of the notes but because of the <b>rhythm</b>. We start with it — notes don't matter yet, play just one C.</p>

<h3>Swing eighths</h3>
<p>Jazz eighth notes are uneven: <b>long + short</b>, roughly 2/3 and 1/3 of a beat (triplet feel).
Say it aloud: <b>“doo-ba, doo-ba”</b> — “doo” is longer. The weak eighth (“ba”) is often accented, too.</p>

<h3>2 and 4</h3>
<p>In jazz the strong beats are <b>two and four</b>. The hi-hat “chicks” right on them.
Nod or snap your fingers on 2 and 4 — that's the first thing that marks a jazz musician.</p>

<h3>Exercise</h3>
<ol>
<li>Press <b>▶ Start</b> (or Space). Listen to the 4 count-in clicks.</li>
<li>Play C in <b>quarter notes</b> — exactly with the ride cymbal. The app counts accurate hits.</li>
<li>Now <b>only on “ba”</b> — the weak eighths (between the beats, closer to the next beat).</li>
<li>Alternate: a bar of quarters, a bar of “ba”, a bar of silence.</li>
</ol>
<p class="tip">The “Timing” counter in the right panel shows whether you rush (−) or drag (+).</p>`,
      ['Hit exactly on the beat 24 times (±60 ms)', 'Play 16 swung “ba” notes (weak eighth)', 'Snap 2 and 4 for a whole minute without losing it']],

    l2: ['The blues and the blues scale', `
<p>The <b>blues</b> is the main form of jazz and the best start for improvising. It is <b>12 bars</b>
(one pass is called a “chorus”), repeated over and over:</p>
<table class="t"><tr><td>C7</td><td>F7</td><td>C7</td><td>C7</td></tr>
<tr><td>F7</td><td>F7</td><td>C7</td><td>C7</td></tr>
<tr><td>G7</td><td>F7</td><td>C7</td><td>G7</td></tr></table>
<p>Chords on degrees I, IV and V (C, F, G). Hear how the change to F7 in bar 5 “leads away”, and G7 in bar 9 builds tension.</p>

<h3>C blues scale</h3>
<p><b>C – E♭ – F – F♯ – G – B♭</b> (formula 1 ♭3 4 ♭5 5 ♭7). It fits <b>all three chords</b>
of the blues — this is your “cheat code”. Scale notes are marked with blue dots.</p>
<ol>
<li>Start with three notes: <b>C, E♭, F</b>. Play them through the whole chorus — rhythmically, with the swing from the last lesson.</li>
<li>Add <b>G and B♭</b>.</li>
<li><b>F♯</b> is the “blue note”. Don't stop on it, slide through: F – F♯ – G or G – F♯ – F.</li>
<li>Try a “dirty” third: E♭ → E quickly, as if bending a string.</li>
</ol>
<p class="tip">Pressed keys are colored: <span class="c-chord">green</span> — chord tone,
<span class="c-scale">blue</span> — scale tone, <span class="c-out">red</span> — outside the harmony.</p>`,
      ['80 notes in a row, ≥90% of them in the harmony', 'Play 2 choruses (at least 6 notes in each)', 'Play a whole chorus with only three notes: C, E♭, F']],

    l3: ['Phrases and “Call & response”', `
<p>Improvising is a <b>conversation</b>. The main beginner mistake is playing nonstop.
You need: <b>phrase → rest (breath) → phrase</b>. A rest is music, too.</p>

<h3>“Call & response” mode</h3>
<p>Press the button below. The app plays a short phrase from the blues scale (1 bar),
then a bar of silence — and the next <b>2 bars are yours</b>: repeat the phrase. The octave doesn't matter, the order of the notes does.
After successful repeats the phrases get longer.</p>
<p>This is ear training: the “hear → play” connection. Every jazz musician built it over thousands of hours transcribing solos from records.</p>

<h3>Then — your own phrases</h3>
<ol>
<li>Turn the mode off. Play a phrase of <b>1–2 bars</b>, then <b>2 bars of silence</b>.</li>
<li>The next phrase “answers” the previous one: similar start, different ending.</li>
<li>Before playing, <b>sing</b> the phrase to yourself or aloud. The fingers should follow the voice, not the other way round.</li>
</ol>`,
      ['Repeat 8 phrases correctly in “Call & response” mode', 'Play 10 phrases (3+ notes) with rests between them', 'Play a “question” and answer it yourself with a similar phrase with a different ending']],

    l4: ['Motif and the major pentatonic', `
<p><b>C major pentatonic</b>: C – D – E – G – A. Five notes without “sharp” semitones —
over this progression (Cmaj7 – Am7 – Dm7 – G7) it's almost impossible to play a wrong note. So you can think not about notes but about <b>music</b>.</p>

<h3>Motif</h3>
<p>A motif is a short idea of 2–4 notes. Good soloists don't invent something new every bar, they <b>develop</b> one idea:</p>
<ul>
<li><b>Repetition</b> — play the same thing again (yes, it works).</li>
<li><b>Rhythmic displacement</b> — the same notes, but start a beat later or on “ba”.</li>
<li><b>New ending</b> — the first notes are the same, the last one is different.</li>
<li><b>Sequence</b> — the same shape from another scale note, higher or lower.</li>
<li><b>Augmentation</b> — the same notes in long values.</li>
</ul>
<p>Example: E – G – A (on the “ba” of beat two), then G – A – C, then A – C – D… — one idea creeps upward.</p>
<p class="tip">Rule: <b>fewer notes — more meaning</b>. Four meaningful notes beat twenty random ones.</p>`,
      ['80 notes in a row, ≥90% of them in the harmony', 'Play 8 phrases with rests', 'Develop one motif over 8 bars, changing only the rhythm and the ending']],

    l5: ['Seventh chords: left hand', `
<p>Jazz harmony is built on <b>seventh chords</b> — 4 notes, every other scale degree: 1 – 3 – 5 – 7. The three main types:</p>
<table class="t">
<tr><th>Chord</th><th>Notes</th><th>Semitones from root</th><th>Sounds</th></tr>
<tr><td>Cmaj7</td><td>C E G B</td><td>4 + 3 + 4</td><td>soft, bright, “home”</td></tr>
<tr><td>Dm7</td><td>D F A C</td><td>3 + 4 + 3</td><td>minor, calm</td></tr>
<tr><td>G7</td><td>G B D F</td><td>4 + 3 + 3</td><td>tension, “wants to resolve”</td></tr>
</table>

<h3>ii – V – I</h3>
<p><b>Dm7 → G7 → Cmaj7</b> is the most important progression in jazz. It's in almost every standard.
Learn it as one word, not as three separate chords.</p>

<h3>Shell voicings</h3>
<p>The left hand doesn't need all 4 notes. Bebop pianists played “shells”:
<b>root + 7</b> or <b>root + 3</b>. The handiest in ii–V–I:</p>
<p class="mono">Dm7: D + C &nbsp;→&nbsp; G7: G + B &nbsp;→&nbsp; Cmaj7: C + B</p>
<p>See? The top voice barely moves: C → B → B. That's voice leading.</p>

<h3>Exercise</h3>
<p>The backing has no chords — <b>you play them</b>, left hand around C3 (below the middle of the keyboard),
on beat one of every bar. Orange dots are the tones of the current chord, with degree numbers; a ring marks 3 and 7.
The app recognises what you hold.</p>`,
      ['Play the correct chord in time 16 times (1+3, 1+7 or full)', 'Play ii–V–I as full root-position chords — slowly, without backing', 'Play ii–V–I as shells D+C → G+B → C+B without looking at the hints']],

    l6: ['Guide tones: 3 and 7', `
<p>The <b>third (3)</b> says whether a chord is major or minor. The <b>seventh (7)</b> says which kind of seventh chord it is.
These are the <b>guide tones</b>. If the melody lands on 3 or 7 when the chord changes,
the listener “hears the harmony” even when the backing is silent.</p>

<h3>The magic of ii–V–I</h3>
<p>The seventh of one chord falls <b>a semitone</b> into the third of the next:</p>
<p class="mono">C (7 of Dm7) → B (3 of G7) → B (7 of Cmaj7)<br>F (3 of Dm7) → F (7 of G7) → E (3 of Cmaj7)</p>
<p>Two simple lines — and it sounds like real jazz.</p>

<h3>Exercises</h3>
<ol>
<li>Play <b>only</b> guide tones — one long note on beat one of each bar, moving to the nearest one.</li>
<li>A free phrase, but <b>the first note of every bar</b> is 3 or 7.</li>
<li>A phrase that <b>ends</b> on 3 or 7 of the next chord (as if it “lands” in it).</li>
</ol>
<p class="tip">A hit counts if 3 or 7 sounds within ⅓ of a beat of the chord change.</p>`,
      ['Hit 3 or 7 on a chord change 20 times', '60 notes in a row, ≥85% of them in the harmony', 'Play both lines: C–B–B and F–F–E, then join them into one melody']],

    l7: ['Arpeggios', `
<p>An <b>arpeggio</b> is the chord tones one after another. It's the skeleton of the bebop language: when a soloist plays
arpeggios, the harmony is heard by itself.</p>

<h3>Exercises (eighth notes, swung)</h3>
<ol>
<li><b>1 – 3 – 5 – 7</b> up on every chord: C E G B | A C E G | D F A C | G B D F.</li>
<li><b>7 – 5 – 3 – 1</b> down.</li>
<li><b>3 – 5 – 7 – 9</b> — from the third! Instantly sounds “jazzy”. For Cmaj7: E G B D.</li>
<li><b>No jumps</b>: start the next arpeggio from the nearest tone of the new chord, not from the root.
For example, up on Cmaj7 (C E G B), then down on Am7 from the nearest note: A G E C…</li>
</ol>
<p class="tip">Goal — ≥70% chord tones (green). Scale notes between them are fine, they connect.</p>`,
      ['100 notes in a row, ≥70% of them chord tones', 'Hit 3 or 7 on a chord change 12 times', 'Arpeggio 3–5–7–9 on all four chords around the form without stopping']],

    l8: ['Chromatic approaches', `
<p>Jazz sounds “jazzy” because of <b>chromaticism</b>. A note outside the scale is not a mistake
if it resolves <b>by a semitone</b> into a chord tone. A red note that moves to a green one
turns <span class="c-appr">purple</span> and counts.</p>

<h3>Techniques</h3>
<ul>
<li><b>Approach from below</b>: semitone below → chord tone. Over G7: A♯ → B. Over Cmaj7: D♯ → E.</li>
<li><b>Approach from above</b>: over Dm7: G♭ → F; over Cmaj7: F → E.</li>
<li><b>Enclosure</b>: above – below – target. Over Cmaj7: F – D♯ – E. Over Dm7: G – E – F.</li>
</ul>
<h3>Rhythm rule</h3>
<p>The non-chord note goes on a <b>weak</b> eighth (“ba”), the chord tone on a <b>strong</b> beat.
Then chromaticism sounds like tension and release, not like a miss.</p>`,
      ['Make 12 chromatic approaches (semitone → chord tone)', '80 notes in a row, ≥85% in the harmony (approaches count)', 'Enclose every guide tone of ii–V–I: one enclosure per bar']],

    l9: ['A mode for every chord', `
<p>Every chord has a matching <b>mode</b> (scale) that the melody notes come from:</p>
<table class="t">
<tr><th>Chord</th><th>Mode</th><th>Notes (in C)</th></tr>
<tr><td>m7</td><td>Dorian</td><td>D E F G A B C — from D</td></tr>
<tr><td>7</td><td>Mixolydian</td><td>G A B C D E F — from G</td></tr>
<tr><td>maj7</td><td>Ionian (major)</td><td>C D E F G A B — from C</td></tr>
</table>
<p>Notice: in a ii–V–I in C all three modes are <b>the same white keys</b>! Don't learn “three scales” —
think: “the C major scale, but the <b>target</b> notes (chord tones) change”.</p>

<h3>The bebop principle</h3>
<p>Play eighth notes up and down the mode so that chord tones (orange dots) fall <b>on the strong beats</b>
and passing notes on the weak ones. If it doesn't work out, add an extra chromatic note to “shift” the line.</p>
<p class="tip">Careful with F over Cmaj7 — the “avoid note”: don't linger on it, only pass through.</p>
<p>Then open <b>Free play → Modal vamp</b> and explore the Dorian mode over a single Dm7 chord for 2 minutes.
The characteristic note of Dorian is <b>B</b> (the major sixth).</p>`,
      ['120 notes in a row, ≥92% of them in the harmony', 'Hit 3 or 7 on a chord change 12 times', '2 minutes of improvising over the Dm7 modal vamp (Free play)']],

    l10: ['Two hands', `
<p>Now we combine: <b>left hand</b> — shell chords, <b>right hand</b> — melody. There's no backing pianist — the pianist is you.</p>

<h3>Steps (don't skip!)</h3>
<ol>
<li>Left hand only: a shell on beat one of every bar, a whole chorus. New chords: <b>Em7</b> (E+D) and <b>A7</b> (A+C♯).</li>
<li>Left hand + right hand playing <b>one note per bar</b> (a guide tone).</li>
<li>Right hand — two notes per bar. Then simple phrases with rests.</li>
<li>Left hand in the <b>“Charleston”</b> rhythm: on 1 and on the “ba” of beat two. Right hand — phrases.</li>
</ol>
<p class="tip">If the hands “stick together”, lower the tempo to 60. Slow and accurate beats fast and sloppy.
Speed comes by itself.</p>`,
      ['Play the correct chord in time 24 times', '80 notes in a row, ≥85% of them in the harmony', 'Play 3 choruses without stopping']],

    l11: ['Jazz blues', `
<p>Jazz musicians play the blues with extra chords — basically, they insert ii–Vs into the simple blues:</p>
<table class="t">
<tr><td>F7</td><td>B♭7</td><td>F7</td><td>Cm7 F7</td></tr>
<tr><td>B♭7</td><td>B°7</td><td>F7</td><td>Am7♭5 D7♭9</td></tr>
<tr><td>Gm7</td><td>C7</td><td>F7 D7♭9</td><td>Gm7 C7</td></tr>
</table>
<p>F is the most common blues key among horn players — get used to it.</p>

<h3>Two strategies</h3>
<ul>
<li><b>Bluesy</b>: the F blues scale (F A♭ B♭ B C E♭) — sounds almost everywhere, “earthy”.</li>
<li><b>Chordal</b>: guide tones and arpeggios on every change — sounds “bebop”.</li>
</ul>
<p>Masters mix both. Exercise: 1st chorus — blues scale only, 2nd — chord tones only,
3rd — mixed. Tick “Scale” to see the blues scale on top of the chords.</p>`,
      ['Play 3 choruses', 'Hit 3 or 7 on a chord change 16 times', '120 notes in a row, ≥85% of them in the harmony']],

    l12: ['Minor ii–V–i', `
<p>In minor the ii–V–i sounds more dramatic:</p>
<table class="t">
<tr><th>Chord</th><th>Notes</th><th>Name</th></tr>
<tr><td>Dm7♭5</td><td>D F A♭ C</td><td>half-diminished</td></tr>
<tr><td>G7♭9</td><td>G B D F + A♭</td><td>dominant with a flat nine</td></tr>
<tr><td>Cm6</td><td>C E♭ G A</td><td>minor sixth</td></tr>
</table>

<h3>One scale for the whole progression</h3>
<p><b>C harmonic minor</b>: C D E♭ F G A♭ B. It works over all three chords,
and sounds juiciest over G7♭9 (the notes A♭ and B give that “eastern” tension).</p>

<h3>Guide tones</h3>
<p class="mono">F (3 of Dm7♭5) → F (7 of G7) → E♭ (3 of Cm)<br>C (7 of Dm7♭5) → B (3 of G7) → C (root of Cm)</p>
<p>B → C is the strongest resolution in minor. End your phrases on it.</p>`,
      ['100 notes in a row, ≥88% of them in the harmony', 'Hit 3 or 7 on a chord change 16 times', 'Make 6 chromatic approaches']],

    l13: ['The form of a standard', `
<p>Most jazz standards are <b>chains of ii–V–I</b> in different keys. Here's a typical 8-bar form in G minor:</p>
<table class="t">
<tr><td>Cm7</td><td>F7</td><td>B♭maj7</td><td>E♭maj7</td></tr>
<tr><td>Am7♭5</td><td>D7♭9</td><td>Gm6</td><td>Gm6</td></tr>
</table>
<ul>
<li>Bars 1–4: a major ii–V–I in <b>B♭</b> (+ E♭maj7).</li>
<li>Bars 5–8: a minor ii–V–i in <b>G minor</b>.</li>
</ul>

<h3>Think in zones, not chords</h3>
<p>Bars 1–4 use the notes of B♭ major (the same as G natural minor). Bars 5–8 — G harmonic minor.
So almost the whole form is <b>one scale with one change: F → F♯</b>. Connect the zones with guide tones.</p>

<h3>How standards are learned</h3>
<ol>
<li>Listen to 3–5 different recordings of the tune.</li>
<li>Learn the melody by ear and the harmony by heart (left-hand shells).</li>
<li>Improvise while “holding” the melody in your head — that way you won't get lost in the form.</li>
</ol>`,
      ['Play 4 choruses', 'Hit 3 or 7 on a chord change 20 times', '150 notes in a row, ≥88% of them in the harmony', 'Play the harmony of the form with the left hand by heart, hints off']],

    free: ['Free play', `
<p>Choose a form, a key and the highlighting — and play. A daily routine:</p>
<ol>
<li><b>Warm-up, 5 min</b>: arpeggios and guide tones through the form.</li>
<li><b>Rhythm, 5 min</b>: one note, rhythm only, swung.</li>
<li><b>Improvisation, 15 min</b>: recorded. Record ● and listen ▶ — honestly note what you liked.</li>
<li><b>Ear, 5 min</b>: “Call & response” in the blues (lesson 3) or picking out a phrase from a record.</li>
</ol>
<p class="tip">Change keys! A jazz musician must play in all 12. Start with F, B♭, G — they're the most common.</p>`, []],
  };
  for (const l of window.LESSONS || []) {
    const e = L[l.id]; if (!e) continue;
    l.title = e[0]; l.html = e[1];
    (l.goals || []).forEach((g, i) => { if (e[2][i]) g.label = e[2][i]; });
  }
})();
