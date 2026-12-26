// Every body on the page. Kilometres, days and degrees.
// Sizes, masses, spins and years: JPL Solar System Dynamics (ssd.jpl.nasa.gov: planets/phys_par, sats/phys_par, sats/elem).
// Orbits: JPL "Approximate Positions of the Planets", table 1 (1800 to 2050). Pluto and Ceres: JPL Horizons, 25 Dec 2026.
// Moon counts: JPL satellite discovery page, read Dec 2026. Tilts and temperatures: NASA NSSDCA planetary fact sheets.
// Text: NASA Science pages for each body, read Dec 2026.
// pos: where JPL Horizons had the moon on 25 and 26 Dec 2026, 0h TDB, kilometres from its planet, ecliptic J2000.

import { SMALL } from './small.js';
import { CRAFT } from './craft.js';
export const BODIES = [
  {
    id: 'sun', name: 'Sun', kind: 'Star', color: '#ffc46b', km: 695700, spinDays: 25.38, spinNote: 'at 16° latitude; the equator is faster', g: 274, temp: 5499, tempNote: 'surface',
    spin: { ra: 286.13, dec: 63.87, w: 84.176, rate: 14.1844 },
    text: 'A ball of hydrogen and helium that holds 99.8% of all the mass in the solar system. Its surface is about 10,000 °F. The core reaches 27 million °F.',
    note: 'The churning surface and the glow are drawn by this page, over a map by Solar System Scope.',
  },
  {
    id: 'mercury', name: 'Mercury', kind: 'Planet, first from the Sun', color: '#b9aa98', km: 2439.4, eq: 2440.53, spinDays: 58.6462, year: 0.2408467, g: 3.70, tilt: 0.034, temp: 167, moons: 0,
    el: [0.38709927, 0.20563593, 7.00497902, 252.25032350, 77.45779628, 48.33076593], rate: [0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081],
    spin: { ra: 281.0097, dec: 61.4143, w: 329.5469, rate: 6.1385025 },
    text: 'The smallest planet, with the wildest temperatures: 800 °F by day and −290 °F by night, because there is no air to hold the heat. One day and night here last 176 Earth days, which is two of its years.',
    note: 'Map by Solar System Scope, from NASA pictures.',
  },
  {
    id: 'venus', name: 'Venus', kind: 'Planet, second from the Sun', color: '#e6c288', km: 6051.8, spinDays: -243.018, year: 0.61519726, g: 8.87, tilt: 177.4, temp: 464, moons: 0,
    el: [0.72333566, 0.00677672, 3.39467605, 181.97909950, 131.60246718, 76.67984255], rate: [0.00000390, -0.00004107, -0.00078890, 58517.81538729, 0.00268329, -0.27769418],
    spin: { ra: 272.76, dec: 67.16, w: 160.20, rate: -1.4813688 },
    text: 'Hot enough to melt lead, under clouds of sulfuric acid and air that presses 93 times harder than ours. It spins backward, and so slowly that one turn takes longer than its year.',
    veil: ['Look under the clouds', 'Put the clouds back'],
    note: 'The clouds are drawn. The ground beneath is a real radar map from NASA’s Magellan; its colors stand for radar brightness, not what an eye would see.',
  },
  {
    id: 'earth', name: 'Earth', kind: 'Planet, third from the Sun', color: '#7fb2e6', km: 6371.0084, eq: 6378.1366, spinDays: 0.99726968, year: 1.0000174, g: 9.80, tilt: 23.4, temp: 15, moons: 1,
    el: [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0], rate: [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0],
    spin: { ra: 0, dec: 90, w: 190.147, rate: 360.9856235 },
    text: 'Ocean covers about 71% of it. Turn to the dark side to find the city lights. Set the clock to now, and day and night fall here just where they do outside.',
    note: 'NASA Blue Marble ground and clouds, and Black Marble city lights. The clouds are a composite, not today’s weather.',
  },
  {
    id: 'moon', name: 'Moon', kind: 'Moon of Earth', parent: 'earth', color: '#c9c4ba', km: 1737.4, a: 384400, period: 27.321661, gm: 4902.8,
    text: 'Probably made of the debris left when a Mars-sized body hit Earth. It turns once per orbit, so we always see the same side, and it drifts about an inch farther away each year.',
    note: 'Color map from NASA’s Lunar Reconnaissance Orbiter. Its place and phase follow the real Moon.',
  },
  {
    id: 'mars', name: 'Mars', kind: 'Planet, fourth from the Sun', color: '#e08a5c', km: 3389.5, eq: 3396.19, polar: 3376.2, spinDays: 1.02595676, year: 1.8808476, g: 3.71, tilt: 25.2, temp: -65, moons: 2,
    el: [1.52371034, 0.09339410, 1.84969142, -4.55343205, -23.94362959, 49.55953891], rate: [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
    spin: { ra: 317.681, dec: 52.887, w: 176.63, rate: 350.89198226 },
    text: 'Half as wide as Earth, with a day only about 40 minutes longer than ours. The dark scar along the equator is Valles Marineris, a canyon system about 2,400 miles long.',
    note: 'Map by Solar System Scope, from NASA pictures. This page softened its red.',
  },
  {
    id: 'phobos', name: 'Phobos', kind: 'Moon of Mars', parent: 'mars', color: '#a5988a', km: 11.08, a: 9375, period: 0.31891, gm: 0.0007087, shape: true,
    pos: [[-1.426057351003838E+03, 9.129335173190349E+03, 1.149060500354281E+03], [-7.263369967266693E+03, 4.716590153104369E+03, 3.723187615260691E+03]],
    text: 'It circles Mars three times a day and is slowly falling in. In about 50 million years it will hit the planet or break up into a ring.',
    note: 'Real shape and map, from NASA’s Viking orbiters.',
  },
  {
    id: 'deimos', name: 'Deimos', kind: 'Moon of Mars', parent: 'mars', color: '#b3a797', km: 6.2, a: 23457, period: 1.26244, gm: 0.0000962, shape: true,
    pos: [[-8.972840600111314E+02, -2.342071335464543E+04, -1.120202678131129E+03], [-2.092493260421032E+04, -5.770773114582678E+03, 8.886073399296263E+03]],
    text: 'The smaller of Mars’s two moons, only about 9 miles long. It takes about 30 hours to go around.',
    note: 'Real shape and map, from NASA missions.',
  },
  {
    id: 'ceres', name: 'Ceres', kind: 'Dwarf planet in the asteroid belt', color: '#a8a39a', km: 469.7, spinDays: 0.37809042, year: 4.61, g: 0.27, moons: 0,
    el: [2.766632480798548, 0.07989614972816150, 10.58619459997129, 110.6046905, 153.3163254, 80.24732615], rate: [0, 0, 0, 0.2141789903227576 * 36525, 0, 0], epoch: 2461399.5,
    spin: { ra: 291.418, dec: 66.764, w: 170.65, rate: 952.1532 },
    text: 'The largest thing in the belt of rock between Mars and Jupiter, and the only dwarf planet this side of Neptune.',
    note: 'Map from NASA’s Dawn spacecraft, which orbited Ceres.',
  },
  {
    id: 'jupiter', name: 'Jupiter', kind: 'Planet, fifth from the Sun', color: '#dcb48c', km: 69911, eq: 71492, polar: 66854, spinDays: 0.41354, year: 11.862615, g: 24.79, tilt: 3.1, temp: -110, moons: 115,
    el: [5.20288700, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909], rate: [-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
    spin: { ra: 268.0566, dec: 64.4953, w: 284.95, rate: 870.536 },
    text: 'More than twice the mass of all the other planets put together, turning once in under 10 hours. The Great Red Spot is a storm wider than Earth that people have watched for more than 300 years.',
    note: 'Map by Solar System Scope, from NASA’s Cassini pictures. The slow drift of the bands is added by this page.',
  },
  {
    id: 'io', name: 'Io', kind: 'Moon of Jupiter', parent: 'jupiter', color: '#e3cf78', km: 1821.49, a: 421800, period: 1.769138, gm: 5959.91547,
    pos: [[-7.667504033727935E+04, 4.158759960380592E+05, 1.396829203730976E+04], [2.317925889813777E+05, -3.502049841502686E+05, -9.354960888264148E+03]],
    text: 'The most volcanically active world in the solar system, squeezed by Jupiter’s pull until it melts inside. Some of its hundreds of volcanoes throw lava dozens of miles high.',
    note: 'USGS map from NASA’s Galileo and Voyager. The colors are boosted.',
  },
  {
    id: 'europa', name: 'Europa', kind: 'Moon of Jupiter', parent: 'jupiter', color: '#ddd0bb', km: 1560.8, a: 671100, period: 3.551181, gm: 3202.7121,
    pos: [[-5.734538211642223E+05, -3.438172358920358E+05, -2.169996399528878E+04], [4.487695314505189E+05, -5.071183740803702E+05, -6.203485337719350E+03]],
    text: 'Under 10 to 15 miles of cracked ice there is probably a salty ocean with about twice as much water as all of Earth’s.',
    note: 'USGS map from NASA’s Voyager and Galileo, in grey, with a light tint added.',
  },
  {
    id: 'ganymede', name: 'Ganymede', kind: 'Moon of Jupiter', parent: 'jupiter', color: '#b8a994', km: 2631.2, a: 1070400, period: 7.154553, gm: 9887.83275,
    pos: [[1.063685447015980E+06, -9.436230342594263E+04, 1.197834536355597E+04], [7.501982660244179E+05, 7.611318980327472E+05, 4.009294878020394E+04]],
    text: 'The largest moon in the solar system, wider than Mercury, and the only one known to make its own magnetic field.',
    note: 'USGS map from NASA’s Voyager and Galileo, in grey, with a light tint added.',
  },
  {
    id: 'callisto', name: 'Callisto', kind: 'Moon of Jupiter', parent: 'jupiter', color: '#9a8c7b', km: 2410.3, a: 1882700, period: 16.689017, gm: 7179.2834,
    pos: [[-6.275619778938671E+05, -1.780958221876373E+06, -6.422545418446697E+04], [6.812789955539223E+04, -1.882407400258162E+06, -5.804799810954824E+04]],
    text: 'The most heavily cratered thing in the solar system. A salty ocean may be hiding under all those scars.',
    note: 'USGS map from NASA’s Voyager and Galileo, brightened. Small gaps near the poles are filled in.',
  },
  {
    id: 'saturn', name: 'Saturn', kind: 'Planet, sixth from the Sun', color: '#e9d5a4', km: 58232, eq: 60268, polar: 54364, spinDays: 0.44401, year: 29.447498, g: 10.44, tilt: 26.7, temp: -140, moons: 293,
    el: [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448], rate: [-0.00125060, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794],
    spin: { ra: 40.589, dec: 83.537, w: 38.90, rate: 810.7939024 },
    text: 'The main rings are more than twice as wide as the planet, yet mostly only about 30 feet thick. Saturn is the only planet less dense than water.',
    note: 'Rings measured from a NASA Cassini picture, at their true width. Planet map by Solar System Scope, poles by Nestaeric.',
  },
  {
    id: 'mimas', name: 'Mimas', kind: 'Moon of Saturn', parent: 'saturn', color: '#c4c0b9', km: 198.2, a: 186000, period: 0.9424218, gm: 2.50349,
    pos: [[-1.566920203842170E+04, 1.594097586672993E+05, -8.760106076348099E+04], [-8.444725960234387E+04, 1.457043631841514E+05, -7.290535392420500E+04]],
    text: 'One giant crater, Herschel, is 80 miles across. That is a third of the whole moon.',
    note: 'Map from NASA’s Cassini.',
  },
  {
    id: 'enceladus', name: 'Enceladus', kind: 'Moon of Saturn', parent: 'saturn', color: '#e8ecef', km: 252.1, a: 238400, period: 1.370218, gm: 7.21037,
    pos: [[5.600570904702507E+04, -2.074242599257297E+05, 1.032465901514410E+05], [-2.363394435085986E+05, -1.679625996670103E+04, 3.165732204330589E+04]],
    text: 'The most reflective body in the solar system. Warm cracks near its south pole spray water from a hidden ocean into space at about 800 miles an hour.',
    note: 'Map from NASA’s Cassini, with its false colors toned down.',
  },
  {
    id: 'tethys', name: 'Tethys', kind: 'Moon of Saturn', parent: 'saturn', color: '#d5d2cb', km: 531.1, a: 295000, period: 1.887802, gm: 41.21353,
    pos: [[2.922733079522902E+05, -3.746075357236119E+04, -2.829955637944715E+03], [-2.930509189114757E+05, -1.078673607857868E+04, 2.875659755832751E+04]],
    text: 'Mostly water ice, split by Ithaca Chasma, a trench about 62 miles wide that runs roughly from pole to pole.',
    note: 'Map from NASA’s Cassini, with its false colors toned down.',
  },
  {
    id: 'dione', name: 'Dione', kind: 'Moon of Saturn', parent: 'saturn', color: '#cbc7bf', km: 561.4, a: 377700, period: 2.736915, gm: 73.11607,
    pos: [[-3.505726286988747E+05, 1.340861051396566E+05, -3.636215757089907E+04], [1.297321887990244E+05, -3.197209978822758E+05, 1.548499497666530E+05]],
    text: 'The bright streaks are canyon walls of clean ice, some of them hundreds of yards high.',
    note: 'Map from NASA’s Cassini, with its false colors toned down.',
  },
  {
    id: 'rhea', name: 'Rhea', kind: 'Moon of Saturn', parent: 'saturn', color: '#c9c4bb', km: 763.5, a: 527200, period: 4.5175, gm: 153.94175,
    pos: [[4.473708402799398E+05, -2.604797770382958E+05, 9.598642258987761E+04], [3.490726616929025E+05, 3.342071368614847E+05, -2.098339850137867E+05]],
    text: 'Saturn’s second-largest moon, about three quarters ice and one quarter rock. Its plains are around 4 billion years old.',
    note: 'Map from NASA’s Cassini, with its false colors toned down.',
  },
  {
    id: 'titan', name: 'Titan', kind: 'Moon of Saturn', parent: 'saturn', color: '#e0a552', km: 2574.76, a: 1221900, period: 15.945421, gm: 8978.1371,
    pos: [[-1.016613701676090E+06, 6.883221611322748E+05, -2.537855226405277E+05], [-1.214115328880606E+06, 3.220458399774561E+05, -4.528762389450880E+04]],
    text: 'Bigger than Mercury, with thicker air than ours. It is the only other world known to have liquid on its surface: lakes and seas of methane and ethane.',
    veil: ['Look under the haze', 'Put the haze back'],
    note: 'The haze is drawn. The ground beneath is a real NASA Cassini map, taken in infrared light that passes through the haze, then tinted.',
  },
  {
    id: 'iapetus', name: 'Iapetus', kind: 'Moon of Saturn', parent: 'saturn', color: '#a89c8b', km: 734.3, a: 3561700, period: 79.330183, gm: 120.51511,
    pos: [[1.447512349426398E+06, -3.195948253704704E+06, 4.437184091633209E+05], [1.692444841804860E+06, -3.074418027827076E+06, 3.666232211162110E+05]],
    text: 'One half is nearly as dark as coal and the other is bright. A chain of mountains about 6 miles high runs around its equator.',
    note: 'Map from NASA’s Cassini, with its false colors toned down.',
  },
  {
    id: 'uranus', name: 'Uranus', kind: 'Planet, seventh from the Sun', color: '#a9dfe4', km: 25362, eq: 25559, polar: 24973, spinDays: -0.71833, year: 84.016846, g: 8.87, tilt: 97.8, temp: -195, moons: 29,
    el: [19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.95427630, 74.01692503], rate: [-0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589],
    spin: { ra: 257.311, dec: -15.175, w: 203.81, rate: -501.1600928 },
    text: 'Tipped over on its side, so each pole gets a dark winter 21 years long. Its upper air gets as cold as −371 °F.',
    note: 'Map by Solar System Scope, from NASA pictures. Rings drawn in their measured places, brighter and wider than they really are.',
  },
  {
    id: 'miranda', name: 'Miranda', kind: 'Moon of Uranus', parent: 'uranus', color: '#bcb9b4', km: 235.8, a: 129900, period: 1.413479, gm: 4.3,
    pos: [[3.262956501400942E+04, -2.717466514667389E+04, -1.228766743907031E+05], [1.073400557229192E+05, -2.267270144649110E+04, 6.940888716625016E+04]],
    text: 'A patchwork moon with canyons up to 12 times as deep as the Grand Canyon.',
    note: 'Voyager 2 saw only the southern half. The rest of this map was painted in by its maker, not photographed.',
  },
  {
    id: 'ariel', name: 'Ariel', kind: 'Moon of Uranus', parent: 'uranus', color: '#c9c5be', km: 578.9, a: 190900, period: 2.520379, gm: 83.5,
    pos: [[1.854388588503744E+05, -3.685342297649050E+04, 2.662400538110415E+04], [-1.353647024956803E+05, 1.098473982083614E+04, -1.341592001101627E+05]],
    text: 'The brightest of Uranus’s five large moons, with the youngest surface.',
    note: 'Voyager 2 saw only the southern half. The rest of this map was painted in by its maker, not photographed.',
  },
  {
    id: 'umbriel', name: 'Umbriel', kind: 'Moon of Uranus', parent: 'uranus', color: '#8d8984', km: 584.7, a: 266000, period: 4.144176, gm: 85.1,
    pos: [[2.073093638367270E+05, -6.649682872122392E+04, -1.543000495905057E+05], [-1.445559358980997E+05, 4.236484013085574E+02, -2.237873378154247E+05]],
    text: 'The darkest of Uranus’s large moons. It reflects about 16% of the light that hits it, and nobody knows why.',
    note: 'Voyager 2 saw only the southern half. The rest of this map was painted in by its maker, not photographed.',
  },
  {
    id: 'titania', name: 'Titania', kind: 'Moon of Uranus', parent: 'uranus', color: '#b7b0a7', km: 788.9, a: 436300, period: 8.705867, gm: 226.9,
    pos: [[1.043546977568825E+05, -8.079739222507147E+04, -4.152151266118500E+05], [-1.950889017935087E+05, -1.165541404733810E+04, -3.898001555776617E+05]],
    text: 'The largest moon of Uranus, cut by valleys close to 1,000 miles long.',
    note: 'Voyager 2 saw only the southern half. The rest of this map was painted in by its maker, not photographed.',
  },
  {
    id: 'oberon', name: 'Oberon', kind: 'Moon of Uranus', parent: 'uranus', color: '#aca39a', km: 761.4, a: 583500, period: 13.463234, gm: 205.3,
    pos: [[-5.109079730845318E+05, 7.255402317263412E+04, -2.727805745648846E+05], [-5.708585242964909E+05, 1.223069724709886E+05, -1.462126192442554E+04]],
    text: 'The second-largest moon of Uranus, heavily cratered and about half ice, half rock.',
    note: 'Voyager 2 saw only the southern half. The rest of this map was painted in by its maker, not photographed.',
  },
  {
    id: 'neptune', name: 'Neptune', kind: 'Planet, eighth from the Sun', color: '#7fa9dc', km: 24622, eq: 24764, polar: 24341, spinDays: 0.67125, year: 164.79132, g: 11.15, tilt: 28.3, temp: -200, moons: 16,
    el: [30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574], rate: [0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664],
    spin: { ra: 299.36, dec: 43.46, w: 249.978, rate: 541.1397757 },
    text: 'Winds here pass 1,200 miles an hour. Neptune was found with math: in 1846 Johann Galle spotted it on his first night of looking where the numbers pointed.',
    note: 'Map by Solar System Scope, from NASA’s Voyager 2. The famous deep blue was boosted, so this page moved it toward the paler real color.',
  },
  {
    id: 'triton', name: 'Triton', kind: 'Moon of Neptune', parent: 'neptune', seen: -.5, color: '#cfc4b8', km: 1352.6, a: 354760, period: 5.876854, gm: 1428.49546,
    pos: [[-2.961340184007713E+05, -1.711825325634160E+05, 9.382250982316741E+04], [-1.903175632384834E+05, 1.249911242758295E+05, 2.719002935515169E+05]],
    text: 'The only large moon that orbits against its planet’s spin. Voyager 2 found geysers here, on ground at −391 °F.',
    note: 'Map from NASA’s Voyager 2. The north was in darkness then, so that part is a plain fill.',
  },
  {
    id: 'pluto', name: 'Pluto', kind: 'Dwarf planet beyond Neptune', color: '#d9b99b', km: 1188.3, spinDays: -6.3872, year: 247.92065, g: 0.62, tilt: 119.5, temp: -225, moons: 5,
    el: [39.34823517030696, 0.2482471464123870, 17.17412698290510, 278.0678959, 223.3689306, 110.3347250], rate: [0, 0, 0, 0.003993155181049002 * 36525, 0, 0], epoch: 2461399.5,
    spin: { ra: 132.993, dec: -6.163, w: 302.695, rate: 56.3625225 },
    text: 'Reclassified as a dwarf planet in 2006. The pale heart was a surprise when New Horizons flew past in 2015. One year here lasts 248 of ours.',
    note: 'Map from NASA’s New Horizons. The far south was in darkness then, so that part is a plain fill.',
  },
  {
    id: 'charon', name: 'Charon', kind: 'Moon of Pluto', parent: 'pluto', color: '#b0aaa5', km: 606, a: 19596, period: 6.3872, gm: 106.1,
    pos: [[6.559921566401615E+03, -4.096206617890817E+03, -1.800526617249070E+04], [-7.040552384219393E+03, -1.455884522798257E+04, -1.107119267062734E+04]],
    text: 'Half as wide as Pluto itself. The two are locked face to face, so each always shows the other the same side.',
    note: 'Map from NASA’s New Horizons. The south was in darkness then, so that part is a plain fill.',
  },
];
BODIES.push(...SMALL, ...CRAFT);

// Which large maps exist; the rest have one size.
export const LARGE = { vesta: 4096, bennu: 4096, ryugu: 2048, sun: 2048, jupiter: 2048, saturn: 2048, neptune: 2048, iapetus: 4096, mimas: 4096, titan: 4096, mercury: 4096, venus: 4096, earth: 4096, moon: 4096, mars: 4096, pluto: 4096, charon: 4096, triton: 4096, ceres: 4096, io: 4096, europa: 4096, ganymede: 4096, callisto: 4096, enceladus: 4096, tethys: 4096, dione: 4096, rhea: 4096 };
// Worlds with an even sharper map, cut into 32 squares, each this many dots wide.
export const SHARP = { mercury: 2048, venus: 2048, earth: 2048, moon: 2048, mars: 2048, io: 1536, europa: 2048, ganymede: 2048, callisto: 2048, enceladus: 2048, tethys: 1536, dione: 2048, rhea: 1536, triton: 2048, pluto: 2048, charon: 1536, ceres: 2048, vesta: 2048 };

export const CREDITS = [
  ['Planet and moon maps', 'NASA, JPL-Caltech, the U.S. Geological Survey and mission teams: Magellan, Viking, Voyager, Galileo, Cassini, Dawn, New Horizons and Lunar Reconnaissance Orbiter. Earth: NASA Earth Observatory, Blue Marble and Black Marble (Reto Stöckli, Miguel Román). Moon: NASA’s Scientific Visualization Studio. Saturn’s, Pluto’s and Neptune’s moons: NASA/JPL-Caltech/Space Science Institute/Lunar and Planetary Institute, NASA/Johns Hopkins APL/Southwest Research Institute. Ceres: NASA/JPL-Caltech/UCLA/MPS/DLR/IDA. Public domain or free to use with credit. None of them endorse this page.'],
  ['Close-up pictures from orbit', 'Moon: NASA/GSFC/Arizona State University (Lunar Reconnaissance Orbiter) and JAXA/SELENE (Kaguya). Mars: NASA/JPL-Caltech with the University of Arizona (HiRISE), MSSS and SwRI (context camera mosaic by Stuart Robbins), Arizona State University (THEMIS) and USGS (Viking). Mercury: NASA/Johns Hopkins APL/Carnegie Institution of Washington. Venus: NASA/JPL-Caltech/USGS (Magellan). Prepared from the <a href="https://astrogeology.usgs.gov/">USGS Astrogeology</a> archives. Earth: contains modified Copernicus Sentinel data 2023 and 2024. Cropped, turned north up and evened in brightness; color added where the camera had none.'],
  ['The views from the ground on Mars', 'NASA/JPL-Caltech with Arizona State University and MSSS (Perseverance), MSSS (Curiosity), Cornell University and Arizona State University (Spirit, Opportunity), and NASA/JPL (Pathfinder). Each view links to its page. Resized, with the sky carried on upward and the missing ground faded out.'],
  ['Photographs', 'Each one carries its own credit and a link to its page. The sunspot is by NSO/AURA/NSF under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>, cropped.'],
  ['Sun, Jupiter, Saturn, Uranus and Neptune maps, and the colors of Mercury and Mars', '<a href="https://www.solarsystemscope.com/textures/">Solar System Scope</a>, with Saturn’s poles by Nestaeric, under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Resized; the colors of Neptune were changed.'],
  ['Map copies, moon shapes and the maps of Uranus’s moons', 'The open-source packages <a href="https://www.npmjs.com/package/@johnmorrisdotca/wakusei-planets">Wakusei Planets</a>, <a href="https://www.npmjs.com/package/@johnmorrisdotca/chikyu-earth">Chikyu Earth</a> and <a href="https://www.npmjs.com/package/astraeus-data">Astraeus</a>.'],
  ['Milky Way', '<a href="https://commons.wikimedia.org/wiki/File:Milky_Way_360_equirectangular_rendering_with_foreground_stars_removed.png">Kevinmloch</a>, made from ESA Gaia data, under <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. Resized.'],
  ['The galaxy', 'The Milky Way drawing: NASA/JPL-Caltech/R. Hurt (SSC/Caltech). Distances and figures: NASA Science, ESO, ESA/Hubble and ESA/Webb pages for each stop, read in December 2026. Nearby stars: 1,882 of them at measured distances, from the Yale Bright Star Catalogue and the Yale General Catalogue of Trigonometric Stellar Parallaxes (van Altena, Lee and Hoffleit 1995, through the VizieR service of CDS, Strasbourg), with positions from UCAC4 and the Two Micron All Sky Survey (a joint project of the University of Massachusetts and IPAC/Caltech, funded by NASA and the NSF), packed by John Morris in the open-source <a href="https://www.npmjs.com/package/@johnmorrisdotca/hoshi-stars">Hoshi stars</a> (MIT license). Their planets, and six of the distances: the NASA Exoplanet Archive, which is operated by the California Institute of Technology, under contract with NASA under the Exoplanet Exploration Program. The black hole image: EHT Collaboration, under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.'],
  ['Galaxies and quasars', 'DESI Collaboration et al., <a href="https://arxiv.org/abs/2503.14745">Data Release 1 of the Dark Energy Spectroscopic Instrument</a>, under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Changed: a part was picked, and distances were turned into places. This research used data obtained with the Dark Energy Spectroscopic Instrument (DESI). DESI construction and operations is managed by the Lawrence Berkeley National Laboratory. The <a href="https://data.desi.lbl.gov/doc/acknowledgments/">full thanks</a> name everyone who paid for it. The observatory stands on I’oligam Du’ag (Kitt Peak), a mountain with special meaning for the Tohono O’odham Nation.'],
  ['Black holes', 'Weights and distances: <a href="https://svs.gsfc.nasa.gov/14335">NASA Scientific Visualization Studio</a>, <a href="https://eso.org/public/news/eso2406/">ESO</a> and the Event Horizon Telescope for Sagittarius A* and M87, <a href="https://www.mpg.de/19443006/new-method-finds-black-hole-closest-to-earth">Max Planck Society</a> for Gaia BH1, <a href="https://www.sciencenews.org/article/first-black-hole-discovery-cygnus-massive">Science News</a> for Cygnus X-1, and <a href="https://en.wikipedia.org/wiki/TON_618">two studies listed on Wikipedia</a> for TON 618. The light bending is our own calculation. Read in December 2026.'],
  ['The oldest light', 'ESA and the Planck Collaboration, 2018. Reshaped to wrap round a ball.'],
  ['Earth long ago', 'Smithsonian Human Origins Program, Natural History Museum in London, U.S. National Park Service, U.S. Geological Survey, NASA Earth Observatory, Harvard Museum of Natural History, Florida Museum, and the universities of Cambridge, McGill and Wisconsin, read in December 2026.'],
  ['Slingshot', 'Mission dates and distances: <a href="https://nssdc.gsfc.nasa.gov/planetary/voyager-periapse.html">NASA Space Science Data Coordinated Archive</a> and NASA Science, read in December 2026.'],
  ['Stars', 'Yale Bright Star Catalogue: 5,080 real stars in their real places.'],
  ['Comets and asteroids', 'Orbits: <a href="https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html">JPL Small-Body Database</a>, read in December 2026, and for the 7,081 dots the copy of it that comes with KStars, by KDE. Maps, resized and evened out: Vesta by NASA/JPL-Caltech/UCLA/MPS/DLR/IDA (Dawn), Bennu by NASA/Goddard/University of Arizona (OSIRIS-REx), Ryugu by JAXA, University of Tokyo and partners (Hayabusa2), from the <a href="https://astrogeology.usgs.gov/">USGS Astrogeology</a> archives. Text: NASA Science, JPL, ESA, JAXA and ESO pages for each one, read in December 2026.'],
  ['Apophis, its spacecraft and the keyholes', 'Paths of Apophis and OSIRIS-APEX: <a href="https://ssd.jpl.nasa.gov/">JPL Horizons</a>. Keyholes: D. Farnocchia and others, <a href="https://arxiv.org/abs/1301.1607">Yarkovsky-driven impact risk analysis for asteroid (99942) Apophis</a>, 2013. Spacecraft plans: ESA, JAXA, NASA and the University of Arizona. All read in December 2026.'],
  ['Figures and orbits', '<a href="https://ssd.jpl.nasa.gov/">JPL Solar System Dynamics</a>, <a href="https://nssdc.gsfc.nasa.gov/planetary/factsheet/">NASA’s planetary fact sheets</a> and <a href="https://science.nasa.gov/solar-system/">NASA Science</a>, read in December 2026.'],
];
