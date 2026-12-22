// The eight exercises on the Train page: what to say about each, and how to
// film it. The movements themselves are in trainer-moves.js, matched by id.
//
// seconds is how long one repetition takes. poster is the moment shown before
// it plays. captions are [part of the repetition from 0 to 1, text].

export const EXERCISES = [
  {
    id: "jump-squat",
    name: "Jump squat",
    seconds: 2,
    poster: 0.76,
    camera: { angle: 0.65, at: [0, 0.98, 0], distance: 5 },
    captions: [
      [0, "Sit back, chest up"],
      [0.42, "Explode up"],
      [0.72, "Land soft, straight into the next one"],
    ],
    why: "Power in the legs. That push off the floor is where a hard punch starts.",
    how: [
      "Feet shoulder-width apart, hands up in your guard.",
      "Sit back until your thighs are nearly level with the floor. Heels stay down.",
      "Jump, then land softly with bent knees.",
    ],
    easier: "Do the squat without the jump and rise onto your toes.",
  },
  {
    id: "push-ups",
    name: "Push-ups",
    seconds: 2.5,
    poster: 1.1,
    camera: { angle: 0.95, at: [0, 0.42, 0.08], distance: 4.4 },
    captions: [
      [0, "Hands a bit wider than your shoulders"],
      [0.1, "Lower your chest, elbows back"],
      [0.5, "Push the floor away"],
    ],
    why: "Chest, shoulders and triceps: the muscles that push a punch out.",
    how: [
      "Hands just wider than your shoulders, body in one straight line.",
      "Lower until your chest is close to the floor. Point your elbows back at an angle, not straight out.",
      "Push back up without letting your hips drop. Fists or flat hands both work.",
    ],
    easier: "Put your knees on the floor, or push up from a wall.",
  },
  {
    id: "superman-pulls",
    name: "Superman pulls",
    seconds: 10 / 3,
    poster: 1.6,
    camera: { angle: 0.85, at: [0, 0.3, 0.12], distance: 4.4 },
    captions: [
      [0, "Face down, arms long"],
      [0.1, "Lift your chest and legs"],
      [0.27, "Pull your elbows to your ribs"],
      [0.6, "Reach forward again"],
      [0.8, "Lower slowly"],
    ],
    why: "Upper and lower back: the muscles that pull your hand back to guard and keep you upright.",
    how: [
      "Lie face down with your arms stretched out in front.",
      "Lift your chest and legs a little. Look at the floor.",
      "Pull your elbows down to your ribs, squeeze your shoulder blades, then reach out and lower.",
    ],
    easier: "Keep your feet on the floor and lift only your chest.",
  },
  {
    id: "mountain-climbers",
    name: "Mountain climbers",
    seconds: 1,
    poster: 0.1,
    camera: { angle: 1.15, at: [0, 0.42, 0.08], distance: 4.4 },
    captions: [
      [0, "Drive the knee to your chest"],
      [0.3, "Switch legs"],
      [0.5, "Drive the knee to your chest"],
      [0.8, "Switch legs"],
    ],
    why: "Fast core work that also gets you breathing hard, like the end of a round.",
    how: [
      "Start in a high plank, hands under your shoulders. Fists or flat hands both work.",
      "Drive one knee towards your chest, then switch legs quickly.",
      "Keep your hips low and your back flat.",
    ],
    easier: "Walk the knees in one at a time, or put your hands on a sofa.",
  },
  {
    id: "snow-angels",
    name: "Reverse snow angels",
    seconds: 10 / 3,
    poster: 1,
    camera: { angle: 0.6, at: [0, 0.3, 0.12], distance: 4.4 },
    captions: [
      [0, "Face down, chest up, arms long"],
      [0.1, "Sweep your arms out wide"],
      [0.32, "Bring your hands to your hips"],
      [0.58, "Sweep back overhead"],
    ],
    why: "Upper back and the back of your shoulders: posture, and keeping your guard up late in a round.",
    how: [
      "Lie face down and lift your chest a little. Look at the floor.",
      "With straight arms off the floor, sweep them out wide and down to your hips.",
      "Squeeze your shoulder blades, then sweep back overhead slowly.",
    ],
    easier: "Rest your hands on the floor between reps, or bend your elbows a little.",
  },
  {
    id: "dive-bombers",
    name: "Dive-bomber push-ups",
    seconds: 10 / 3,
    poster: 0.1,
    camera: { angle: 1.15, at: [0, 0.48, -0.02], distance: 4.5 },
    captions: [
      [0, "Hips high"],
      [0.12, "Swoop your chest down and forward"],
      [0.44, "Press up, chest open"],
      [0.72, "Push your hips back up"],
    ],
    why: "Chest and shoulders through a long range, with a stretch for the front of your body and back.",
    how: [
      "Start with your hips high and your body in an upside-down V.",
      "Bend your arms and swoop your chest low between your hands.",
      "Press up with your chest open, then push your hips back to the start.",
    ],
    easier: "Go slowly from hips high to chest open with straight arms, without the low swoop.",
  },
  {
    id: "spartan-rotation",
    name: "Spartan rotation",
    seconds: 10,
    poster: 0.72,
    dumbbells: true,
    camera: { angle: 0.45, at: [0, 0.76, 0], distance: 4.7 },
    captions: [
      [0, "Right hand reaches across to your left foot"],
      [0.125, "Keep it. Left hand takes the other weight"],
      [0.25, "Left hand sets its weight back down"],
      [0.375, "Right hand sets the first one down"],
      [0.5, "Now lead with your left hand"],
      [0.625, "Keep it. Right hand takes the other weight"],
      [0.75, "Right hand sets its weight back down"],
      [0.875, "Left hand sets the first one down"],
    ],
    why: "Legs, back, core and grip together, while you turn from side to side like you do in a fight.",
    how: [
      "Stand very wide with a light dumbbell inside each foot.",
      "Turn to your left foot, bend your knees and take that weight with your right hand. Then turn right and take the other with your left hand.",
      "Put them back one at a time, then start again with the other hand leading. Push from your legs and keep your back flat.",
    ],
    easier: "Use no weights and just touch the floor by each foot. Do that first until the movement feels natural.",
    sources: [
      { name: "Yahoo Life UK", url: "https://uk.style.yahoo.com/spartan-rotations-warrior-inspired-full-060000749.html" },
      { name: "Men's Fitness", url: "https://mensfitness.co.uk/workouts/cant-get-to-the-gym-over-christmas-a-trainer-shares-a-30-minute-dumbbell-workout-to-keep-momentum/" },
    ],
  },
  {
    id: "elephant-walk",
    name: "Elephant walk",
    seconds: 2.5,
    poster: 0.2,
    camera: { angle: 1.2, at: [0, 0.47, 0.05], distance: 3.9 },
    captions: [
      [0, "Bend one knee, straighten the other"],
      [0.26, "Switch slowly"],
      [0.48, "Push the straight leg back"],
      [0.76, "Switch slowly"],
    ],
    why: "Loosens the backs of your legs and eases a stiff lower back. It is a stretch, not a strength move, so go slowly.",
    how: [
      "Fold forward from your hips and put your hands on the floor. Let your head hang.",
      "Bend one knee and straighten the other leg until you feel a stretch behind it.",
      "Switch sides slowly, like walking on the spot. Do not bounce.",
    ],
    easier: "Put your hands on a chair or a step. If you have lower back pain, ask a doctor or physio first.",
  },
];

export const exerciseById = (id) => EXERCISES.find((exercise) => exercise.id === id) ?? null;

// The caption for this part (0 to 1) of a repetition.
export function captionAt(exercise, part) {
  let text = exercise.captions[0][1];
  for (const [from, words] of exercise.captions) if (part >= from) text = words;
  return text;
}
