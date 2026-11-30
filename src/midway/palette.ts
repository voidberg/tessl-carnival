import { theme } from '../carnival';

const { colors } = theme;

/**
 * The midway map's winter palette. Tent reds, creams and golds, the snow on
 * hedges and trees and their evergreen come from the carnival theme; the sky,
 * the snowy ground, the trodden paths and other scenery shades only the map
 * uses live here.
 */
export const palette = {
  sky: '#d4e2ef',
  skyHigh: '#8fb2d4',
  cloud: '#f2f6fb',
  cloudShade: '#c3d1e0',
  haze: '#b9cbdd',

  // Fresh snow, shaded soft blue-grey.
  snow: '#e2eaf3',
  snowShade: '#c4d2e1',
  snowEdge: '#adbfd3',
  snowLight: '#eef3f9',
  // Falling flakes.
  flake: colors.snow,
  // Trodden, packed snow: a little darker and warmer than the fresh snow.
  path: '#d9cfbf',
  pathShade: '#c4b8a4',
  // Evergreen under a layer of snow.
  hedge: colors.pine,
  hedgeDark: '#143f2c',
  hedgeLight: '#2c7352',
  hedgeSnow: colors.snow,
  shadow: 'rgba(40, 70, 120, 0.26)',

  red: colors.stripeA,
  redShade: '#b8283a',
  cream: colors.stripeB,
  creamShade: '#e3d9c2',
  gold: colors.accent,
  goldShade: '#e0a91c',
  blue: '#2b8ccc',
  blueShade: '#1f6aa0',
  sky2: colors.water,
  pink: '#f59ac0',
  pinkShade: '#e076a4',
  purple: '#c084fc',
  wood: colors.wood,
  woodDark: '#6b4429',
  woodLight: '#b7834f',
  board: '#c8955b',
  metal: '#e9e4f2',
  metalShade: '#b9b0cc',
  ink: colors.background,
  opening: '#4a2a28',
  closed: '#a99cc4',
  closedShade: '#8a7daa',
  white: '#ffffff',
  // Warm lamplight in tent doors and windows, against the cold.
  lamp: '#ffe3a1',
  lampDeep: '#f6a93b',
  glow: 'rgba(255, 200, 69, 0.22)',
  // A snowman's carrot nose and lambswool căciulă.
  carrot: '#f08a24',
  caciula: colors.soot,
  // The winter food carts: a chestnut brazier, gingerbread hearts and tea.
  soot: colors.soot,
  ember: '#ff7a3d',
  chestnut: '#5e3220',
  chestnutLight: '#8a4f2e',
  smoke: '#eef1f6',
  gingerbread: '#a8642f',
  icing: colors.snow,
  tea: '#a8541e',

  skins: ['#f1c27d', '#c68642', '#8d5524', '#e0ac69', '#ffdbac'],
  hairs: ['#3b2219', '#1b1035', '#a55728', '#e6c35c', '#6b4429'],
  shirts: [colors.water, '#7bd389', '#b48ee0', colors.danger, '#2b8ccc', colors.stripeB],
  pants: ['#2d3a6b', '#3b2a4f', '#5a4a3a'],
  bunting: [colors.stripeA, colors.accent, '#2b8ccc', colors.stripeB],
  prizes: [colors.stripeA, colors.accent, '#2b8ccc', colors.water, '#f59ac0'],
  // The Steaua's ribbons, and the folk ornaments on the fir trees.
  ribbons: [colors.stripeA, colors.accent, '#2b8ccc', colors.stripeB],
  ornaments: [colors.stripeA, colors.accent],
  // Paper lanterns drifting up into the sky.
  lanterns: [colors.stripeA, colors.accent, '#e0a91c'],
} as const;
