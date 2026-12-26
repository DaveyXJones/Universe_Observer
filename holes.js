// The black holes people have weighed, and what there is to say about them.
// [mass in Suns, distance]. Gaia BH1: Max Planck Institute for Astronomy 2022. Cygnus X-1: Miller-Jones and others 2021. Sagittarius A* and M87*: Event Horizon Telescope. TON 618: Ge and others 2019 (an older estimate says 66 billion).
export const HOLES = {
  cyg: { name: 'Cygnus X-1', short: '21 Suns', suns: 21.2, where: '7,200 light-years away' },
  sgra: { name: 'Sagittarius A*', short: '4 million Suns', suns: 4.3e6, where: 'the middle of our galaxy' },
  m87: { name: 'M87’s black hole', short: '6.5 billion Suns', suns: 6.5e9, where: '55 million light-years away' },
};
export const RS = 2.95325; // kilometres of radius for each Sun of mass
export const LAP = 46.17; // one lap at the inner edge of the disk, in horizon radii of light travel: 2 pi sqrt(2 * 27)
/** What to look at while flying around. at: [round, up (degrees), distance in horizon radii]; gas: whether the disk glows. */
export const LOOKS = [
  { id: 'start', tab: 'Whole view', head: 'A black hole, up close', at: [-30, 9, 1], text: 'Light that reaches the black middle never comes back out. The glowing disk is hot gas circling on its way in. Every dot here follows a ray of light along the path Einstein’s equations give it. Drag to fly around.' },
  { id: 'hump', tab: 'The hump', head: 'The back of the disk', at: [0, 4, .72], text: 'There is only one flat disk. The arch over the top is its far side: that light started out behind the hole and got bent over it to reach you. The arc below is the disk’s underside.' },
  { id: 'side', tab: 'Bright side', head: 'Rushing toward you', at: [20, 11, .5], pan: -.55, text: 'Gas near the hole moves at up to half the speed of light. Where it comes toward you it looks brighter and bluer. Where it runs away it looks dimmer and redder.' },
  { id: 'ring', tab: 'Thin ring', head: 'Light that went around', at: [0, 17, .24], text: 'The thin line at the edge of the dark is light that swung around behind the hole, some of it for a whole lap or more, before it got away and came to you.' },
  { id: 'shadow', tab: 'The shadow', head: 'Bigger than the hole', at: [0, 80, .62], text: 'From above, the disk is a plain ring. The dark circle is 2.6 times as wide as the hole itself, because light that passes too close gets pulled in as well.' },
  { id: 'bare', tab: 'Without gas', head: 'Only bent starlight', at: [-25, 12, .55], gas: 0, text: 'Most black holes have no glowing gas and are almost impossible to see. These are the real stars and Milky Way of Earth’s sky. Fly around and watch them slide past the hole and wrap into a ring.' },
];
/** Things to set side by side, smallest first. km across. */
export const SIZES = [
  { id: 'dime', tab: 'Earth, squeezed', km: 1.7739e-5, hole: 1, head: 'If Earth were a black hole', text: 'Squeeze all of Earth until its own light can’t get out, and it would be as wide as a dime. Nothing in nature squeezes Earth that hard, so don’t worry.' },
  { id: 'sun1', tab: 'The Sun, squeezed', km: 5.9065, hole: 1, head: 'If the Sun were a black hole', text: 'It would be less than 4 miles wide. Earth would go right on circling it as before, only in the dark. The Sun is too light to ever become one.' },
  { id: 'nyc', km: 21.6, label: 'Manhattan', bar: 1 },
  { id: 'gaia', tab: 'Gaia BH1', km: 56.7, hole: 1, head: 'Gaia BH1, the nearest one known', text: 'About 35 miles wide, and as heavy as about 10 Suns. It is 1,560 light-years away, with a star like our Sun circling it every six months. It has no glowing gas, so it was found only by the way that star wobbles.' },
  { id: 'cyg', tab: 'Cygnus X-1', km: 125.2, hole: 1, head: 'Cygnus X-1, the first one found', text: 'About 78 miles wide and as heavy as 21 Suns. It was spotted by its X-rays in 1964, when nobody was sure that black holes were real.' },
  { id: 'earth', km: 12742, label: 'Earth', pic: 'maps/thumb-earth.webp' },
  { id: 'sun', km: 1.3914e6, label: 'The Sun', pic: 'maps/thumb-sun.webp' },
  { id: 'sgra', tab: 'Sagittarius A*', km: 2.5398e7, hole: 1, head: 'Sagittarius A*, in the middle of our galaxy', text: 'As heavy as 4.3 million Suns and 16 million miles wide. That is 18 Suns side by side, yet it would fit well inside the orbit of Mercury.' },
  { id: 'merc', km: 1.158e8, label: 'Mercury’s orbit', orbit: 1 },
  { id: 'nept', km: 9.0e9, label: 'Neptune’s orbit', orbit: 1 },
  { id: 'm87', tab: 'M87’s black hole', km: 3.8392e10, hole: 1, head: 'M87’s black hole, the first one photographed', text: 'As heavy as 6.5 billion Suns. Put it where the Sun is, and it would swallow every planet. Even Voyager 1, after almost 50 years of flying, would be only a little way outside.' },
  { id: 'ton', tab: 'TON 618', km: 2.404e11, hole: 1, head: 'TON 618, one of the heaviest known', text: 'About 40 billion Suns, or 66 billion by an older estimate. Light needs 9 days to cross it. Its glow set out about 10.8 billion years ago, long before there was an Earth.' },
];
/** Real pictures, best first. */
export const PICS = ['eht', 'sgra', 'sgrapol', 'm87jet', 'cena', 'herca', 'v404'];
