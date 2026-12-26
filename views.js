// All-around pictures taken on Mars, to stand in. Directions are degrees from the picture's left edge, and degrees up from the horizon.
// The captions follow the pages named here, read in December 2026.
const PJ = 'https://science.nasa.gov/photojournal/';
export const VIEWS = {
  airey: {
    file: 'airey', name: 'Beside Perseverance', text: 'You are where the camera on top of the rover stood, about 7 feet up. Perseverance took 993 pictures here on November 3, 4 and 6, 2023, and they were joined into this one. The colors are close to what your eye would see.', by: 'Perseverance, Mastcam-Z', credit: 'NASA/JPL-Caltech/ASU/MSSS', url: PJ + 'perseverances-360-degree-view-from-airey-hill/',
    look: [150, -10], low: -72, spots: [
      ['The rover', 268, -30, 'This is its deck. The whole rover is as big as a small car. The flat six-sided plate is an antenna that turns to point at Earth.'],
      ['Its power', 246, -14, 'The white fins sit around a lump of plutonium. Its warmth is turned into electricity, about as much as one old light bulb used, so the rover works in the dark and through the winter.'],
      ['Its hand', 337, -34, 'The end of the arm, folded up. It holds the drill that collects rock, and the camera that takes the selfies.'],
      ['A wheel', 187, -56, 'One of six, each about 21 inches across with its own motor.'],
      ['Its tracks', 48, -36, 'Where the wheels have just been. With so little air, tracks last until the wind slowly fills them.'],
      ['Crater rim', 131, 5, 'These hills are the edge of Jezero crater, which is 28 miles wide. Perseverance climbed to the top in December 2024.'],
    ],
  },
  rubin: {
    file: 'vera', name: 'Beside Curiosity', text: 'Vera Rubin Ridge on August 9, 2018, seen from the camera on top of Curiosity. The colors are adjusted to look the way they would in daylight on Earth.', by: 'Curiosity, Mastcam', credit: 'NASA/JPL-Caltech/MSSS', url: PJ + 'panorama-of-vera-rubin-ridge/',
    look: [212, -14], low: -72, spots: [
      ['Its arm', 200, -20, 'About 7 feet long. The bundle at the end holds a drill, a brush and the camera that takes the selfies.'],
      ['Dust', 150, -46, 'A thin coat of dust on the deck, after six years on Mars.'],
      ['Hazy sky', 262, 5, 'The brown haze is the last of a storm that wrapped the whole planet in dust that summer. The same storm took away the sunlight that Opportunity lived on.'],
      ['Its power', 109, -19, 'Heat from a lump of plutonium, turned into electricity. Curiosity doesn’t need the Sun, so the storm didn’t stop it.'],
      ['A wheel', 40, -60, 'Sharp rocks have torn holes in these thin metal wheels, so its drivers pick the way with care.'],
    ],
  },
  gusev: {
    file: 'spirit', name: 'Beside Spirit', text: 'Spirit spent the winter of 2006 parked here, tilted so its panels faced the low Sun. It had months to take this picture, a little at a time, from April to October. The colors are close to true.', by: 'Spirit, Pancam', credit: 'NASA/JPL-Caltech/Cornell University/Arizona State University', url: 'https://www.jpl.nasa.gov/images/pia16440-spirit-mars-rover-in-mcmurdo-panorama/',
    look: [118, -12], low: -72, spots: [
      ['White soil', 117, -38, 'One front wheel had stopped turning, so Spirit dragged it along and it dug this trench. The pale soil it turned up is full of salts, left where there was once water.'],
      ['Meteorites', 234.5, -8.8, 'The two smooth, pale rocks among the dark ones probably fell from space. The dark ones are lava, full of holes from gas bubbles.'],
      ['Husband Hill', 341, 3, 'Spirit climbed it in 2005. The hills here carry the names of the seven astronauts who were lost with the space shuttle Columbia in 2003, and Rick Husband was their commander.'],
      ['Home Plate', 338, -2.4, 'The pale, layered rocks at the foot of the hill. Spirit worked out that they came from a volcano’s explosion, probably when lava met water.'],
      ['Its panels', 318, -48, 'Spirit ran on sunlight. Dust slowly dimmed the panels, and now and then a gust of wind swept them clean.'],
      ['Its shadow', 183, -50, 'The shadow of the mast that holds the camera. The pictures were taken at different hours, so it comes in pieces.'],
    ],
  },
  meridiani: {
    file: 'oppy', name: 'Beside Opportunity', text: 'The plain where Opportunity was stuck in the sand, photographed from May 6 to 14, 2005, while engineers on Earth worked out how to free it. The team named the view Rub al Khali, after the great sand desert in Arabia. The colors are close to true.', by: 'Opportunity, Pancam', credit: 'NASA/JPL/Cornell', url: PJ + 'opportunitys-rub-al-khali-panorama/',
    look: [172, -20], low: -58, rest: -32, spots: [
      ['Stuck here', 205, -52, 'The wheels kept turning, but the rover went nowhere and dug itself in. The ripple was only about a foot high. Getting out took more than five weeks.'],
      ['The way it came', 171, -7, 'Its own tracks, leading back north toward Endurance crater, where it had spent six months.'],
      ['Its panels', 309, -36, 'Opportunity was built to last 90 days. It drove on for more than 14 years, until a dust storm hid the Sun in 2018.'],
      ['Sand ripples', 122, -22, 'Wind piled these up long ago. They run on like this for miles.'],
    ],
  },
  ares: {
    file: 'path', name: 'Beside Pathfinder', text: 'You are standing on the lander itself, about a week after it bounced down on July 4, 1997. Its camera took three days to look all the way around.', by: 'Mars Pathfinder lander', credit: 'NASA/JPL', url: PJ + '360-degree-color-panorama/',
    look: [185, -16], low: -44, rest: -28, spots: [
      ['Sojourner', 192, -14, 'The first rover to drive on Mars, only 2 feet long. It is holding an instrument against the big rock to find out what it is made of.'],
      ['Yogi', 202.5, -11, 'The team named the rocks after cartoons and whatever came to mind. Yogi, the bear, is about 3 feet high.'],
      ['The ramp', 158, -45, 'Sojourner rolled down this ramp on July 5, 1997, onto the ground.'],
      ['Twin Peaks', 121, 1.6, 'Two hills between half a mile and a little over a mile away. A flood far bigger than any on Earth today may have run past them, billions of years ago.'],
      ['Airbags', 252, -40, 'The lander fell wrapped in these and bounced at least 15 times before it stopped.'],
    ],
  },
};
