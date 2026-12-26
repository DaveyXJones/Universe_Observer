// The photo hunt: which photos, where each belongs, and two clues for each. The words under a photo once it is found are the page's own (places.js, stops.js, small.js).
// at: every place that counts as right. A world, a place on the ground, or a stop out in the galaxy.
import { SHOTS } from './places.js';
import { siteBy } from './near.js';
/** A place seen from orbit, k steps down: the same picture you fly into. */
const above = (id, k) => { const s = siteBy[id], c = s.lv[k][3], S = SHOTS[c]; return [s.name, s.text, `${S[0]}, ${S[1] || s.day}`, S[3], '', `n/${id}-${k}.webp`]; };
export const HUNTS = [
  { id: 'planets', name: 'Planets', sub: 'A warm-up. Each photo shows a different planet.', ask: 'Which planet is this?', photos: [
    { photo: 'jupiter1', at: ['jupiter'], clues: ['This storm is wider than Earth, and bands of cloud run past it.', 'It’s the biggest planet of all.'] },
    { photo: 'mars6', at: ['mars'], clues: ['Nothing grows here. There is only rock and rusty dust, and a rover that took this picture of itself.', 'It’s the next planet out from Earth.'] },
    { photo: 'venus2', at: ['venus'], clues: ['Thick clouds hide all of the ground. They are made of drops of acid.', 'It’s the hottest planet, between Mercury and Earth.'] },
    { photo: 'neptune1', at: ['neptune'], clues: ['Methane gas makes it blue. The dark spot was a storm, and it’s gone now.', 'No other planet is this far from the Sun.'] },
    { photo: 'saturn1', at: ['saturn'], clues: ['Wind blows in a six-sided ring around the north pole. The colors are false, so don’t go by those.', 'It’s famous for its rings.'] }] },
  { id: 'moons', name: 'Moons', sub: 'Five moons, and no two look alike.', ask: 'Which moon is this?', photos: [
    { photo: 'europa1', at: ['europa'], clues: ['The brown lines are cracks in a shell of ice.', 'It’s the smallest of Jupiter’s four big moons.'] },
    { photo: 'io1', at: ['io'], clues: ['The yellow is sulfur. This moon has hundreds of volcanoes.', 'It’s the closest of Jupiter’s four big moons.'] },
    { photo: 'enceladus1', at: ['enceladus'], clues: ['Water is spraying into space from cracks near the south pole.', 'It’s a small, bright white moon of Saturn.'] },
    { photo: 'titan1', at: ['titan'], clues: ['A probe landed here. The air is so hazy that you can’t see the ground from space.', 'It’s the biggest moon of Saturn.'] },
    { photo: 'miranda1', at: ['miranda'], clues: ['It looks stitched together out of pieces that don’t match.', 'It circles Uranus, the planet that lies on its side.'] }] },
  { id: 'small', name: 'Little worlds', sub: 'Asteroids, a comet and two dwarf planets. Look in Comets and Asteroids too.', ask: 'Which little world is this?', photos: [
    { photo: 'ceres1', at: ['ceres'], clues: ['The bright dots are salt, left behind by salty water that came up from below.', 'It’s the biggest thing between Mars and Jupiter.'] },
    { photo: 'ida1', at: ['ida'], clues: ['See the dot on the right? This asteroid has a tiny moon of its own.', 'Tap Asteroids. Its name has only three letters.'] },
    { photo: 'chury1', at: ['chury'], clues: ['Two comets bumped gently and stuck together. Gas and dust shoot out of the neck.', 'Tap Comets. This one goes by a number.'] },
    { photo: 'arrokoth1', at: ['arrokoth'], clues: ['Two round lumps that touch, like a snowman. Sunlight and cosmic rays have slowly turned it red.', 'Tap Asteroids. It’s the farthest world a spacecraft has ever flown past.'] },
    { photo: 'pluto2', at: ['pluto'], clues: ['The Sun is right behind it, and its thin air glows blue.', 'Until 2006 it was called the ninth planet.'] }] },
  { id: 'camera', name: 'Where was the camera?', sub: 'Astronauts and rovers took these. Fly to the world, then down to the spot.', ask: 'Where was the camera?', photos: [
    { photo: 'moon1', at: ['apollo11'], clues: ['Look at the visor. The man who took this was the first person to walk here.', 'Fly to the Moon, then down to where Apollo 11 landed.'] },
    { photo: 'earth2', at: ['moon'], clues: ['That’s Earth in the sky, so the camera was somewhere else. Look at the gray ground in front.', 'Three astronauts were circling it on December 24, 1968. It circles Earth.'] },
    { photo: 'mars10', at: ['ares'], clues: ['This rover is only as big as a microwave oven. The lander it came on took the photo.', 'Fly to Mars, then down to where Pathfinder landed.'] },
    { photo: 'mars1', at: ['airey', 'jezero'], clues: ['The little thing beside the rover is a helicopter, the first to fly on another planet.', 'Fly to Mars, then down to either place with Perseverance in its story.'] },
    { photo: 'moon2', at: ['apollo17'], clues: ['The gold umbrella is an antenna. It points at a small blue dot, and that dot is home.', 'Fly to the Moon, then down to where the last crew landed: Apollo 17.'] }] },
  { id: 'above', name: 'Straight down', sub: 'Spacecraft took these from high above. Fly to the world, then down to the place.', ask: 'What place is this?', photos: [
    { photo: above('richat', 1), at: ['richat'], clues: ['It looks like Mars, but it isn’t. The ground was pushed up into a dome and worn flat, so its layers show as rings.', 'It’s in the Sahara, on Earth.'] },
    { photo: above('olympus', 0), at: ['olympus'], clues: ['This is a volcano. The ground in the middle sank after the lava drained away.', 'It’s on Mars, and it’s the tallest volcano we know of.'] },
    { photo: above('caloris', 2), at: ['caloris'], clues: ['It’s gray and full of craters, but it isn’t the Moon. Cracks spread from the middle like legs.', 'It’s on Mercury, the planet closest to the Sun.'] },
    { photo: above('pancakes', 2), at: ['pancakes'], clues: ['Clouds hide this ground, so radar made the picture. The round domes are thick lava that oozed out.', 'It’s on Venus.'] },
    { photo: above('victoria', 4), at: ['victoria'], clues: ['The rim keeps crumbling, so it looks like lace. The wind made the ripples at the bottom.', 'It’s on Mars. The Opportunity rover drove down inside.'] }] },
  { id: 'deep', name: 'Deep space', sub: 'Leave the solar system behind. These are far out in the galaxy, and beyond it.', ask: 'Which stop out there is this?', out: true, photos: [
    { photo: 'pbd', at: ['voyager'], clues: ['The tiny dot in the beam of light is Earth, from 3.8 billion miles away.', 'A spacecraft that left Earth in 1977 took it. It’s the first stop on the way out.'] },
    { photo: 'ring', at: ['ring'], clues: ['A dying star blew off its outer layers, and we look down into them.', 'It’s named after its shape.'] },
    { photo: 'pillars', at: ['pillars'], clues: ['These towers are gas and dust. The tallest is about 5 light-years high.', 'New stars form inside, so its name speaks of creation.'] },
    { photo: 'whirlpool', at: ['whirlpool'], clues: ['This is a whole galaxy, seen from above. A smaller one is passing behind it.', 'It’s named after water that spins.'] },
    { photo: 'eht', at: ['m87'], near: { center: 'Close! There’s a black hole there too, and its photo looks a lot like this one. The one you want is much farther away.' }, clues: ['Hot gas glows around something that lets no light out.', 'It sits in the middle of a giant galaxy, 55 million light-years away.'] }] },
];
