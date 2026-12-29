// Step-by-step hints and the full program fallback for each sector.
// The UI reveals hints one at a time, then offers the full program on the last hint.

export const HINTS = {
  1: [
    { title: 'Count the tiles', text: 'The EXIT is 3 tiles away from BYTE. One MOVE is one tile.' },
    { title: 'Three clicks', text: 'Click MOVE three times, then press RUN.' },
  ],
  2: [
    { title: 'Walk to the corner', text: 'BYTE starts facing right. Two MOVEs take him to the corner.' },
    { title: 'Turn, then walk', text: 'RIGHT makes BYTE face down. MOVE twice. Then LEFT makes him face the EXIT. MOVE twice more.' },
  ],
  3: [
    { title: 'ZAP first', text: 'The first Glitch is right in front of BYTE. Start with ZAP, then MOVE three times to the corner.' },
    { title: 'Face the second one', text: 'At the corner, turn RIGHT so BYTE faces down. ZAP again, then MOVE twice.' },
  ],
  4: [
    { title: 'Count to the corner', text: 'It is 7 tiles to the corner. Add REPEAT, put MOVE inside it, and set the number to 7.' },
    { title: 'Leave the loop', text: 'Press EXIT LOOP. Add RIGHT. Then add a second REPEAT with MOVE inside and set it to 3.' },
  ],
  5: [
    { title: 'One step of the stairs', text: 'To go down one step, BYTE does: MOVE, RIGHT, MOVE, LEFT. After that he faces the same way as before.' },
    { title: 'Repeat the step', text: 'Put those four commands inside one REPEAT. There are 4 steps, so set it to 4.' },
  ],
  6: [
    { title: 'Find the pattern', text: 'Glitch, tile, Glitch, tile, Glitch, tile. For each pair: ZAP, MOVE, MOVE.' },
    { title: 'Loop it, then turn', text: 'REPEAT 3 with ZAP, MOVE, MOVE inside. Press EXIT LOOP. Then RIGHT, MOVE, MOVE.' },
  ],
  7: [
    { title: 'Bug 1: the first turn', text: 'BYTE should go up at the corner, but he turns down and hits the wall. Which turn makes him face up?' },
    { title: 'Swap the block', text: 'Remove RIGHT with its X button, then click LEFT. It goes into the same spot.' },
    { title: 'Bug 2: count again', text: 'The last loop stops one tile before the EXIT. Change its number from 3 to 4.' },
  ],
  8: [
    { title: 'What happens at a wall?', text: 'Follow the spiral with your finger. At every corner BYTE turns RIGHT.' },
    { title: 'Fill both boxes', text: 'Click the THEN box and add RIGHT. Click the ELSE box and add MOVE.' },
  ],
  9: [
    { title: 'Watch the crash', text: 'BYTE walks into a Glitch because nothing tells him to look for one.' },
    { title: 'Add a second sensor', text: 'Click LOOP BODY, add IF GLITCH AHEAD, and put ZAP in its THEN box. Leave ELSE empty.' },
  ],
  10: [
    { title: 'Part 1: the stairs', text: 'This is Sector 5 again: MOVE, RIGHT, MOVE, LEFT inside a REPEAT. This time there are 3 steps.' },
    { title: 'Part 2: the tunnel', text: 'Press EXIT LOOP and add a second REPEAT set to 40. Inside it: IF GLITCH AHEAD, with ZAP in its THEN box.' },
    { title: 'Three hits', text: 'In Sector 9 BYTE fired once and then walked. Glitch Prime needs 3 hits, so BYTE must only walk when no Glitch is left. Put IF WALL AHEAD (RIGHT, else MOVE) inside the ELSE box of IF GLITCH AHEAD.' },
  ],
};

const stairs = (count) => `repeat ${count} {
  move
  right
  move
  left
}`;

const sensor = (count) => `repeat ${count} {
  if glitch_ahead {
    zap
  }
  if wall_ahead {
    right
  } else {
    move
  }
}`;

export const SOLUTIONS = {
  1: `move
move
move`,
  2: `move
move
right
move
move
left
move
move`,
  3: `zap
move
move
move
right
zap
move
move`,
  4: `repeat 7 {
  move
}
right
repeat 3 {
  move
}`,
  5: stairs(4),
  6: `repeat 3 {
  zap
  move
  move
}
right
move
move`,
  7: `repeat 4 {
  move
}
left
repeat 3 {
  move
}
left
repeat 4 {
  move
}`,
  8: `repeat 30 {
  if wall_ahead {
    right
  } else {
    move
  }
}`,
  9: sensor(45),
  10: `${stairs(3)}
repeat 40 {
  if glitch_ahead {
    zap
  } else {
    if wall_ahead {
      right
    } else {
      move
    }
  }
}`,
};
