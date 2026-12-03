// The three circuits of Tidewater GP: each one's name, the corner points its centre line is drawn through,
// its road width and the colours of its coast. Points are metres on the ground, in driving order;
// the first point is the start/finish line and sits part-way down the main straight.

export const CIRCUITS = [
  {
    id: 'fishhook',
    name: 'FISHHOOK QUAY',
    tagline: 'Two long harbour straights, two hairpins',
    character: 'Top speed track: brake very early for the hook',
    laps: 3,
    halfWidth: 7.5,
    runoff: 5.5,
    scale: 1,
    points: [
      [300, 200], [319, 272], [300, 346], [300, 440], [292, 500], [262, 542], [232, 528], [220, 480],
      [220, 380], [220, 260], [220, 160], [206, 112], [180, 96], [154, 112], [140, 160], [140, 250],
      [128, 298], [100, 316], [72, 298], [60, 250], [60, 130], [80, 62], [140, 22], [220, 20],
      [280, 60], [300, 120],
    ],
    treeKind: 'crane',
    water: [[340, -400], [1400, -400], [1400, 1000], [340, 1000]],
    colors: {
      skyTop: '#1f6fd0', skyLow: '#bfe6ff', haze: '#d8f0ff', sun: '#fff7c9',
      ground: '#4f9a4a', vergeA: '#58a651', vergeB: '#4c9647', sand: '#d9c58a',
      asphaltA: '#4b4f58', asphaltB: '#474b54', kerbA: '#e23b2e', kerbB: '#f4f4f4',
      wallA: '#f2f2f2', wallB: '#1f6fd0', water: '#2a8fd6', waterFar: '#56b4ee', hill: '#3f7f6a',
    },
  },
  {
    id: 'sharkfin',
    name: 'SHARKFIN DUNES',
    tagline: 'A fast triangle with a sting of esses',
    character: 'Flowing track: carry speed, stay off the sand',
    laps: 3,
    halfWidth: 7.5,
    runoff: 6,
    scale: 1,
    points: [
      [260, 40], [400, 44], [470, 72], [498, 132], [478, 200], [420, 252], [340, 304], [262, 362],
      [204, 420], [154, 442], [112, 412], [108, 352], [138, 292], [100, 232], [128, 172], [84, 112],
      [70, 62], [110, 40],
    ],
    treeKind: 'palm',
    water: [[-900, -900], [1400, -900], [1400, -40], [-900, -40]],
    colors: {
      skyTop: '#f0803c', skyLow: '#ffe2a8', haze: '#ffd9a0', sun: '#fff1b8',
      ground: '#d9b46a', vergeA: '#e3c079', vergeB: '#d6b068', sand: '#f1dca6',
      asphaltA: '#514a4e', asphaltB: '#4c4549', kerbA: '#1c9c8b', kerbB: '#fbf3df',
      wallA: '#fbf3df', wallB: '#e2572e', water: '#e8946a', waterFar: '#f6c28a', hill: '#b0704a',
    },
  },
  {
    id: 'lantern',
    name: 'LANTERN ROCK',
    tagline: 'Hairpins stacked under the lighthouse',
    character: 'Technical track: grip and brakes win here',
    laps: 3,
    halfWidth: 7.2,
    runoff: 5,
    scale: 0.86,
    points: [
      [200, 40], [320, 40], [380, 70], [390, 130], [340, 170], [240, 170], [160, 180], [120, 222],
      [132, 280], [190, 308], [290, 300], [370, 312], [410, 362], [400, 420], [340, 450], [220, 450],
      [100, 450], [42, 420], [20, 360], [20, 240], [20, 120], [34, 62], [70, 40],
    ],
    treeKind: 'pine',
    water: [[-900, 470], [1400, 470], [1400, 1300], [-900, 1300]],
    colors: {
      skyTop: '#231a4f', skyLow: '#e88a6a', haze: '#c97a78', sun: '#ffd27a',
      ground: '#2f6b55', vergeA: '#377a60', vergeB: '#2c6851', sand: '#8d8a6a',
      asphaltA: '#3d4150', asphaltB: '#393d4b', kerbA: '#ffb020', kerbB: '#f1f1f1',
      wallA: '#f1f1f1', wallB: '#7b3fd0', water: '#3b3f8f', waterFar: '#a96a8a', hill: '#3a2f5e',
    },
  },
];

export function circuitById(id) {
  return CIRCUITS.find((circuit) => circuit.id === id) ?? CIRCUITS[0];
}
