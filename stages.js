/* Эмоции живой помогашки на главной: чем дольше печатают без пауз, тем дальше по списку, усталость только с 1000.
   from — с какого нажатия; faces — пары «глаза, рот», между ними она меняет лицо; acc — рисунок поверх всё время, burst — первые секунды;
   move — как двигается голова; ink — чернила (happy, angry, tired); hand — почерк в окошке; pops — что вылетает из-под лап; glow — цвет подсветки экрана.
   Названия и фразы лежат в strings.json → stages под тем же id. У кого-то нет нужного рисунка — берётся следующий из ALT. */
'use strict';
window.STAGES = [
  { id: 'warm', from: 10, faces: [['eyesDetermined', 'mouthGrin']], move: 'nod', glow: '#8f7bff' },
  { id: 'joy', from: 30, faces: [['eyesChill', 'mouthOpen'], ['eyesOpen', 'mouthOpen']], burst: ['accentSparkles'], move: 'bounce', hand: 'bounce', pops: ['✨', '♪'], glow: '#ffc94d' },
  { id: 'thrill', from: 60, faces: [['eyesDetermined', 'mouthTongue'], ['eyesDetermined', 'mouthOpen']], burst: ['accentExclaim'], move: 'bounce', hand: 'bounce', pops: ['⚡', '!!'], glow: '#ff9d4d' },
  { id: 'focus', from: 100, faces: [['eyesFocus', 'mouthFocus']], move: 'still', hand: 'neat', glow: '#4d8dff' },
  { id: 'delight', from: 170, faces: [['eyesSparkle', 'mouthOpen'], ['eyesSparkle', 'mouthGrin']], acc: ['accentSparkles'], burst: ['accentConfetti'], move: 'bounce', hand: 'bounce', pops: ['✨', '🎉'], glow: '#ff8fd0' },
  { id: 'turbo', from: 250, faces: [['eyesFocus', 'mouthGrin'], ['eyesDetermined', 'mouthGrin']], move: 'buzz', ink: 'angry', pops: ['⚡', '💨'], glow: '#37d3c8' },
  { id: 'proud', from: 350, faces: [['eyesProud', 'mouthProud'], ['eyesProud', 'mouthSmile']], acc: ['accentSparkles'], move: 'tall', hand: 'neat', pops: ['⭐'], glow: '#ffd54a' },
  { id: 'love', from: 450, faces: [['eyesHearts', 'mouthCat'], ['eyesHearts', 'mouthOpen']], acc: ['accentBlush', 'accentHearts'], move: 'sway', hand: 'wave', pops: ['💖', '💕'], glow: '#ff5f9e' },
  { id: 'hyper', from: 550, faces: [['eyesFocus', 'mouthFlat'], ['eyesFocus', 'mouthFocus']], move: 'still', hand: 'neat', glow: '#2f6bff' },
  { id: 'dance', from: 650, faces: [['eyesChill', 'mouthOpen'], ['eyesChill', 'mouthSmile']], acc: ['accentNotes', 'accentBlush'], move: 'dance', hand: 'wave', pops: ['🎵', '🎶'], glow: '#b45cff' },
  { id: 'fire', from: 750, faces: [['eyesDetermined', 'mouthOpen'], ['eyesDetermined', 'mouthGrin']], move: 'buzz', ink: 'angry', pops: ['🔥', '🔥', '💨'], glow: '#ff6a2b' },
  { id: 'fury', from: 850, faces: [['eyesAngry', 'mouthAngry']], move: 'shake', ink: 'angry', hand: 'wild', pops: ['💥', '💢', '💨'], glow: '#ff2f4f' },
  { id: 'final', from: 950, faces: [['eyesSurprised', 'mouthO'], ['eyesSparkle', 'mouthOpen']], acc: ['accentExclaim'], move: 'bounce', ink: 'angry', hand: 'bounce', pops: ['⭐', '✨'], glow: '#fff0a8' },
  { id: 'win', from: 1000, faces: [['eyesSparkle', 'mouthOpen']], acc: ['accentConfetti', 'accentSparkles'], move: 'bounce', hand: 'bounce', pops: ['🎉', '🏆'], glow: '#ffd54a' },
  { id: 'tired', from: 1030, faces: [['eyesTired', 'mouthTired']], move: 'droop', ink: 'tired', hand: 'droop', glow: '#6d6485' },
];
// у героя нет такого рисунка — чем заменить
window.STAGE_ALT = { mouthProud: 'mouthGrin', mouthTongue: 'mouthOpen', mouthCat: 'mouthSmile', mouthO: 'mouthSurprised' };
