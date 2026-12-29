import { ExerciseDefinition, ExerciseId } from '../types';

export const EXERCISES: ExerciseDefinition[] = [
  {
    id: 'standing-calf-raises',
    name: 'Standing calf raises',
    category: 'Calves',
    typeLabel: 'Bodyweight · Calves',
    bilateral: false,
    shortInstruction:
      'Rise steadily onto the balls of both feet, pause briefly at full height, and lower slowly under control.',
    detailSteps: [
      'Feet hip-width apart with light fingertip balance on a wall or table if needed.',
      'Press through the balls of both feet evenly without bouncing at the bottom.',
      'Lower heels smoothly over 2–3 seconds to keep tension throughout the duration.',
    ],
  },
  {
    id: 'single-leg-calf-raises',
    name: 'Single-leg calf raises',
    category: 'Calves',
    typeLabel: 'Bilateral · Calves',
    bilateral: true,
    bilateralHint: 'Switch legs at halfway',
    shortInstruction:
      'Perform controlled single-leg raises on one side during the first half, then switch legs at the halfway cue.',
    detailSteps: [
      'First half: work the left leg with light fingertip balance only.',
      'At the halfway chime: switch smoothly to the right leg.',
      'Keep the working knee softly extended and lower slowly on every lift.',
    ],
  },
  {
    id: 'bodyweight-squats',
    name: 'Bodyweight squats',
    category: 'Legs',
    typeLabel: 'Bodyweight · Legs',
    bilateral: false,
    shortInstruction:
      'Lower hips back and down with a braced core and grounded heels, then drive smoothly to standing.',
    detailSteps: [
      'Feet shoulder-width apart with toes turned slightly outward.',
      'Track knees in line with toes while maintaining a neutral spine.',
      'Move at a steady, sustainable pace for the full duration.',
    ],
  },
  {
    id: 'reverse-lunges',
    name: 'Reverse lunges',
    category: 'Legs',
    typeLabel: 'Bilateral · Legs',
    bilateral: true,
    bilateralHint: 'Switch lead leg at halfway',
    shortInstruction:
      'Step backward into a controlled lunge on one lead leg for the first half, then switch lead legs at halfway.',
    detailSteps: [
      'First half: keep the left foot forward and step the right foot back.',
      'Lower gently until the back knee hovers above the floor, keeping the torso upright.',
      'At the halfway chime: switch so the right foot stays forward.',
    ],
  },
  {
    id: 'bulgarian-split-squats',
    name: 'Bulgarian split squats',
    category: 'Legs',
    typeLabel: 'Bilateral · Legs',
    bilateral: true,
    bilateralHint: 'Switch legs at halfway',
    shortInstruction:
      'Rest the back foot on a low, stable household support (or keep both feet on the floor for split squats). Switch legs at halfway.',
    detailSteps: [
      'First half: left foot forward, right foot elevated on a stable low support (or flat on floor).',
      'Lower smoothly with most weight through the front heel and midfoot.',
      'At the halfway chime: switch to the right leg forward.',
    ],
  },
  {
    id: 'glute-bridges',
    name: 'Glute bridges',
    category: 'Legs',
    typeLabel: 'Bodyweight · Legs',
    bilateral: false,
    shortInstruction:
      'Lie on your back with knees bent, press through both heels to lift hips to a straight line, pause, and lower slowly.',
    detailSteps: [
      'Feet flat hip-width apart, ribs down, neck relaxed on the floor.',
      'Squeeze glutes at the top without overarching the lower back.',
      'Lower gently and maintain a controlled cadence throughout.',
    ],
  },
  {
    id: 'reverse-crunches',
    name: 'Reverse crunches',
    category: 'Abs',
    typeLabel: 'Bodyweight · Abs',
    bilateral: false,
    shortInstruction:
      'Curl the pelvis softly off the floor toward the chest with bent knees, pause, and lower slowly without swinging.',
    detailSteps: [
      'Hands rest lightly beside the hips for balance; head stays relaxed on the floor.',
      'Exhale as you curl the tailbone upward using abdominal tension.',
      'Avoid using leg momentum on the descent.',
    ],
  },
  {
    id: 'leg-raises',
    name: 'Leg raises',
    category: 'Abs',
    typeLabel: 'Bodyweight · Abs',
    bilateral: false,
    shortInstruction:
      'Keep the lower back pressed gently toward the floor as legs lift smoothly and lower under steady control.',
    detailSteps: [
      'Bend knees slightly if needed to prevent lower-back arching.',
      'Place hands beside hips or softly under the lower-back edge for stability.',
      'Control the lowering phase before raising again.',
    ],
  },
  {
    id: 'plank',
    name: 'Plank',
    category: 'Abs',
    typeLabel: 'Isometric · Abs',
    bilateral: false,
    shortInstruction:
      'Hold a rigid straight line on forearms from head through heels while breathing calmly throughout.',
    detailSteps: [
      'Elbows directly beneath shoulders; glutes and midsection gently braced.',
      'Keep hips level without sagging or piking upward.',
      'Breathe steadily and reset briefly on knees only if form breaks.',
    ],
  },
  {
    id: 'self-resisted-wrist-curls',
    name: 'Self-resisted wrist curls',
    category: 'Forearms',
    typeLabel: 'Self-resisted · Forearms',
    bilateral: true,
    bilateralHint: 'Switch arms at halfway',
    shortInstruction:
      'Forearm rests palm-up on thigh. Apply smooth downward resistance with the opposite hand while curling upward. Switch at halfway.',
    detailSteps: [
      'First half: work the left wrist while the right hand provides steady resistance.',
      'Keep the forearm flat against the thigh so only the wrist moves.',
      'At the halfway chime: switch to the right wrist.',
    ],
  },
  {
    id: 'self-resisted-reverse-wrist-curls',
    name: 'Self-resisted reverse wrist curls',
    category: 'Forearms',
    typeLabel: 'Self-resisted · Forearms',
    bilateral: true,
    bilateralHint: 'Switch arms at halfway',
    shortInstruction:
      'Forearm rests palm-down on thigh. Apply light resistance across the back of the hand while extending upward. Switch at halfway.',
    detailSteps: [
      'First half: work the left wrist extension with gentle, smooth resistance.',
      'Use lighter pressure than palm-up curls to keep joints comfortable.',
      'At the halfway chime: switch to the right wrist.',
    ],
  },
  {
    id: 'self-resisted-hammer-curls',
    name: 'Self-resisted hammer curls',
    category: 'Forearms',
    typeLabel: 'Self-resisted · Forearms',
    bilateral: true,
    bilateralHint: 'Switch arms at halfway',
    shortInstruction:
      'Neutral thumb-up grip with elbow pinned beside ribs. Press downward gently with the opposite hand while curling. Switch at halfway.',
    detailSteps: [
      'First half: work the left arm while the right hand resists over the thumb side.',
      'Maintain the neutral wrist orientation from bottom to top.',
      'At the halfway chime: switch to the right arm.',
    ],
  },
  {
    id: 'isometric-grip-holds',
    name: 'Isometric grip holds',
    category: 'Forearms',
    typeLabel: 'Isometric · Forearms',
    bilateral: false,
    shortInstruction:
      'Close both hands into firm fists and maintain a controlled, steady squeeze while keeping shoulders relaxed and breathing.',
    detailSteps: [
      'Aim for firm, sustainable tension (roughly 7–8 out of 10 effort).',
      'Keep wrists straight and elbows comfortably bent.',
      'Briefly release and shake fingers if forearms cramp before continuing.',
    ],
  },
  {
    id: 'self-resisted-biceps-curls',
    name: 'Self-resisted biceps curls',
    category: 'Arms',
    typeLabel: 'Self-resisted · Arms',
    bilateral: true,
    bilateralHint: 'Switch arms at halfway',
    shortInstruction:
      'Palm-up grip with elbow steady by your side. Resist both the curl upward and slow lowering with the opposite hand. Switch at halfway.',
    detailSteps: [
      'First half: curl the left arm against steady downward resistance from the right hand.',
      'Maintain continuous tension on the slow 2–3 second lowering phase.',
      'At the halfway chime: switch to the right arm.',
    ],
  },
  {
    id: 'diamond-push-ups',
    name: 'Diamond push-ups',
    category: 'Arms',
    typeLabel: 'Bodyweight · Arms',
    bilateral: false,
    shortInstruction:
      'Thumbs and index fingers close beneath the chest. Lower with elbows angled back and press cleanly upward.',
    detailSteps: [
      'Drop knees to the floor or elevate hands on a sturdy table to scale smoothly.',
      'Keep hips aligned with shoulders and avoid flaring elbows wide.',
      'Use steady pacing with brief recovery pauses in plank if needed.',
    ],
  },
  {
    id: 'close-grip-push-ups',
    name: 'Close-grip push-ups',
    category: 'Arms',
    typeLabel: 'Bodyweight · Arms',
    bilateral: false,
    shortInstruction:
      'Hands directly beneath or inside shoulder width. Lower smoothly with elbows brushing the ribs, then press up.',
    detailSteps: [
      'Keep neck neutral and midsection braced throughout.',
      'Scale on knees or an elevated sturdy edge to preserve clean form.',
      'Maintain controlled tempo for the entire interval.',
    ],
  },
  {
    id: 'regular-push-ups',
    name: 'Regular push-ups',
    category: 'Chest',
    typeLabel: 'Bodyweight · Chest',
    bilateral: false,
    shortInstruction:
      'Hands slightly wider than shoulder width. Lower chest with elbows near 45 degrees and press smoothly to straight arms.',
    detailSteps: [
      'Keep body in one straight line from head through heels (or knees).',
      'Control the descent and avoid shrugging shoulders toward ears.',
      'Pause briefly in plank whenever needed to keep form crisp.',
    ],
  },
];

export const EXERCISE_MAP: Record<ExerciseId, ExerciseDefinition> = EXERCISES.reduce(
  (acc, ex) => {
    acc[ex.id] = ex;
    return acc;
  },
  {} as Record<ExerciseId, ExerciseDefinition>
);
