// Equipment catalogue. Generic products with the specifications of real classes of hardware.
// Prices in euro. D, f in mm; obs = linear central obstruction; opt = optics blur FWHM on axis in arcsec; circle = corrected field in mm.
export const OTAS = [
  { id: 'ed80', name: '80 mm ED refractor', kind: 'refractor', D: 80, f: 480, obs: 0, mass: 3.5, price: 890, opt: 0.9, circle: 28, note: 'Light, forgiving and always in focus. Wide fields, faint light grasp.' },
  { id: 'apo130', name: '130 mm triplet apochromat', kind: 'refractor', D: 130, f: 910, obs: 0, mass: 10, price: 6900, opt: 0.5, circle: 44, note: 'Colour-free and unobstructed. The imager’s classic.' },
  { id: 'newt200', name: '200 mm f/4 Newtonian astrograph', kind: 'newton', D: 200, f: 800, obs: 0.35, mass: 9, price: 980, opt: 1.6, circle: 28, wind: 1.8, note: 'The most light per euro. A long tube that catches the wind.' },
  { id: 'sct200', name: '203 mm Schmidt-Cassegrain f/10', kind: 'sct', D: 203, f: 2032, obs: 0.34, mass: 6, price: 1690, opt: 1.3, circle: 27, note: 'Compact, long focal length. A field-tested photometry workhorse.' },
  { id: 'sct280', name: '280 mm Schmidt-Cassegrain f/7 with reducer', kind: 'sct', D: 280, f: 1960, obs: 0.34, mass: 13, price: 4400, opt: 1.2, circle: 42, note: 'Plenty of aperture that one person can still lift.' },
  { id: 'rasa280', name: '280 mm f/2.2 astrograph', kind: 'rasa', D: 279, f: 620, obs: 0.41, mass: 19.5, price: 4600, opt: 2.0, circle: 43, prime: true, note: 'Camera at prime focus. Hunts asteroids over wide fields.' },
  { id: 'cdk320', name: '317 mm corrected Dall-Kirkham f/8', kind: 'cdk', D: 317, f: 2541, obs: 0.42, mass: 21, price: 13500, opt: 0.6, circle: 52, note: 'Carbon truss, flat field. The first real research telescope.' },
  { id: 'cdk430', name: '432 mm corrected Dall-Kirkham f/6.8', kind: 'cdk', D: 432, f: 2939, obs: 0.48, mass: 48, price: 29500, opt: 0.5, circle: 70, note: 'A favourite of robotic observatories.' },
  { id: 'cdk610', name: '610 mm corrected Dall-Kirkham f/6.5', kind: 'cdk', D: 610, f: 3962, obs: 0.47, mass: 109, price: 74000, opt: 0.45, circle: 70, note: 'Millimagnitudes on 13th magnitude stars.' },
  { id: 'cdk700', name: '700 mm alt-azimuth Nasmyth system', kind: 'altaz', D: 700, f: 4540, obs: 0.47, mass: 540, price: 265000, opt: 0.45, circle: 70, integrated: true, track: 0.25, dome: 4.5, note: 'Direct drives, two Nasmyth ports, slews at 15 degrees per second. Includes its own mount.' },
  { id: 'obs1000', name: '1.0 m Ritchey-Chrétien observatory telescope', kind: 'altaz', D: 1000, f: 6000, obs: 0.45, mass: 2900, price: 790000, opt: 0.35, circle: 100, integrated: true, track: 0.15, dome: 7, note: 'A professional instrument. Needs a seven metre dome and a crane.' },
];
export const MOUNTS = [
  { id: 'harm', name: 'Harmonic drive mount', kind: 'harmonic', cap: 15, rms: 0.75, pe: 14, price: 1990, note: 'No counterweight, 5 kg, carries 15. Must be guided.' },
  { id: 'eq6', name: 'German equatorial, 20 kg class', kind: 'gem', cap: 18, rms: 0.65, pe: 7, price: 1650, note: 'Belt-driven worm gear. The standard of a thousand gardens.' },
  { id: 'gem45', name: 'German equatorial, 45 kg class', kind: 'gem', cap: 40, rms: 0.45, pe: 3.5, price: 5600, note: 'Precision worm. Holds a 280 mm telescope through a breeze.' },
  { id: 'dd100', name: 'Direct drive with absolute encoders, 80 kg', kind: 'gem', cap: 70, rms: 0.25, pe: 0.3, enc: true, price: 17800, note: 'No gears, no periodic error. Tracks unguided for minutes.' },
  { id: 'dd200', name: 'Direct drive with absolute encoders, 180 kg', kind: 'gem', cap: 160, rms: 0.2, pe: 0.2, enc: true, price: 42000, note: 'Observatory class. Fast enough to chase satellites.' },
];
// quantum efficiency at U B V R I z J H
const QE = { bsi: [0.45, 0.82, 0.9, 0.78, 0.45, 0.22, 0, 0], osc: [0.3, 0.68, 0.8, 0.68, 0.38, 0.18, 0, 0], kaf: [0.2, 0.42, 0.55, 0.5, 0.35, 0.18, 0, 0], kaf9: [0.1, 0.4, 0.55, 0.6, 0.4, 0.2, 0, 0], bi: [0.6, 0.86, 0.95, 0.93, 0.7, 0.35, 0, 0], scmos: [0.45, 0.84, 0.95, 0.9, 0.62, 0.28, 0, 0], ingaas: [0, 0, 0, 0, 0.1, 0.6, 0.82, 0.8] };
export const CAMS = [
  { id: 'uc462', name: 'Planetary colour CMOS, 2.9 µm', tech: 'CMOS', qe: QE.osc, osc: true, px: 2.9, nx: 1936, ny: 1096, rn: 1.6, fw: 12000, dc20: 0.09, T: null, bits: 12, read: 0.1, mass: 0.15, price: 290, note: 'Uncooled and tiny. Good for bright stars and learning.' },
  { id: 'osc571', name: 'APS-C colour CMOS, cooled, 3.76 µm', tech: 'CMOS', qe: QE.osc, osc: true, px: 3.76, nx: 6248, ny: 4176, rn: 1.5, fw: 50000, dc20: 0.05, T: -10, bits: 16, read: 1.2, mass: 0.7, price: 1790, note: 'One-shot colour. Quick pictures, less suited to filter photometry.' },
  { id: 'mono571', name: 'APS-C mono CMOS, cooled, 3.76 µm', tech: 'CMOS', qe: QE.bsi, px: 3.76, nx: 6248, ny: 4176, rn: 1.5, fw: 50000, dc20: 0.05, T: -10, bits: 16, read: 1.2, mass: 0.7, price: 2290, note: 'Back-illuminated, 16 bit, no amplifier glow. The sensible first science camera.' },
  { id: 'kaf8300', name: 'Used CCD, 8.3 megapixel, 5.4 µm', tech: 'CCD', qe: QE.kaf, px: 5.4, nx: 3326, ny: 2504, rn: 8.5, fw: 25500, dc20: 0.35, T: -25, bits: 16, read: 11, mass: 1.3, price: 850, note: 'A warhorse from the previous decade. Slow and noisy, but well understood.' },
  { id: 'mono455', name: 'Full-frame mono CMOS, cooled, 3.76 µm', tech: 'CMOS', qe: QE.bsi, px: 3.76, nx: 9576, ny: 6388, rn: 1.5, fw: 51000, dc20: 0.05, T: -20, bits: 16, read: 1.8, mass: 1.1, price: 5900, note: '61 megapixels, needs a telescope with a 44 mm field.' },
  { id: 'kaf16803', name: 'Large CCD, 9 µm, 4k', tech: 'CCD', qe: QE.kaf9, px: 9, nx: 4096, ny: 4096, rn: 9, fw: 100000, dc20: 0.6, T: -35, bits: 16, read: 14, mass: 3.8, price: 7900, note: 'Deep wells and a square field, one generation old.' },
  { id: 'mf461', name: 'Medium-format mono CMOS, 3.76 µm', tech: 'CMOS', qe: QE.bsi, px: 3.76, nx: 11656, ny: 8750, rn: 1.6, fw: 51000, dc20: 0.05, T: -25, bits: 16, read: 2.6, mass: 2.2, price: 15900, note: '102 megapixels for astrographs with a 55 mm field or more.' },
  { id: 'scmos400', name: 'Back-illuminated sCMOS, 11 µm', tech: 'sCMOS', qe: QE.scmos, px: 11, nx: 2048, ny: 2048, rn: 1.6, fw: 90000, dc20: 1.2, T: -25, bits: 16, read: 0.05, mass: 1.6, price: 16500, note: '95 percent quantum efficiency and almost no dead time. Made for time series.' },
  { id: 'bi4240', name: 'Back-illuminated deep-cooled CCD, 13.5 µm', tech: 'CCD', qe: QE.bi, px: 13.5, nx: 2048, ny: 2048, rn: 5, fw: 150000, dc20: 40, T: -80, bits: 16, read: 5, mass: 5.2, price: 41000, note: 'Observatory grade. Extremely stable, deep wells.' },
  { id: 'swir', name: 'InGaAs infrared camera, 15 µm', tech: 'InGaAs', qe: QE.ingaas, px: 15, nx: 1280, ny: 1024, rn: 30, fw: 65000, dc20: 4000, T: -60, bits: 14, read: 0.1, mass: 2.5, price: 58000, note: 'J and H band, where cool dwarf stars are bright and dust is thin.' },
];
export const SPECS = [
  { id: 'slit600', name: 'Slit spectrograph, R 600', R: 600, l0: 380, l1: 750, thr: 0.28, rn: 2.5, rvf: 9000, mass: 1.3, price: 4200, low: true, note: 'Classifies supernovae down to magnitude 15 on a small telescope.' },
  { id: 'slit3000', name: 'Long-slit spectrograph, R 3000', R: 3000, l0: 400, l1: 720, thr: 0.24, rn: 2.5, rvf: 2500, mass: 6, price: 16500, low: true, note: 'Redshifts and rotation curves of bright galaxies.' },
  { id: 'ech10', name: 'Fibre échelle, R 11 000', R: 11000, l0: 430, l1: 700, thr: 0.07, rn: 3, rvf: 45, mass: 3, price: 21500, note: 'Thorium-argon calibrated. About 50 m/s, enough for hot Jupiters.' },
  { id: 'ech60', name: 'Stabilised échelle, R 60 000', R: 60000, l0: 390, l1: 780, thr: 0.09, rn: 3, rvf: 3, mass: 4, price: 420000, minD: 600, note: 'Vacuum tank, temperature held to a millikelvin. 3 m/s on bright stars. Needs 0.6 m aperture or more.' },
];
export const FILTERS = [
  { id: 'none', name: 'No filter', bands: ['L'], price: 0 },
  { id: 'lrgb', name: 'LRGB set', bands: ['L', 'R', 'G', 'B'], price: 480, note: 'Luminance and colour for deep images.' },
  { id: 'shorgb', name: 'LRGB and narrowband set', bands: ['L', 'R', 'G', 'B', 'Ha', 'O3', 'S2'], price: 1450, note: '6 nm lines of hydrogen, oxygen and sulphur. Works under city skies.' },
  { id: 'bvri', name: 'Johnson-Cousins UBVRI', bands: ['L', 'U', 'Bj', 'V', 'Rc', 'Ic'], price: 1250, note: 'The language of stellar photometry. Needed for colours, clusters and Cepheids.' },
  { id: 'griz', name: 'Sloan griz', bands: ['L', 'g', 'r', 'i', 'z'], price: 1650, note: 'Sharp-edged survey bands, less extinction trouble.' },
  { id: 'full', name: 'Complete wheel: UBVRI, griz, narrowband', bands: ['L', 'U', 'Bj', 'V', 'Rc', 'Ic', 'g', 'r', 'i', 'z', 'R', 'G', 'B', 'Ha', 'O3', 'S2'], price: 4200, note: 'Every question gets its filter.' },
];
export const ENCL = [
  { id: 'pad', name: 'Open pad with cover', price: 600, maxD: 210, wind: 1, seat: true, days: 0, note: 'Carried out and set up by hand. Someone has to be there, and rain is a risk.' },
  { id: 'shed', name: 'Roll-off roof shed', price: 14500, maxD: 440, wind: 0.7, motor: true, days: 21, note: 'Motorised roof, opens to the whole sky.' },
  { id: 'dome3', name: '3 m fibreglass dome', price: 27000, maxD: 440, wind: 0.3, motor: true, days: 30, note: 'Keeps wind and stray light off the telescope.' },
  { id: 'dome5', name: '4.5 m motorised dome', price: 118000, maxD: 720, wind: 0.22, motor: true, days: 60, note: 'Steel and aluminium, for telescopes up to 0.7 m.' },
  { id: 'dome7', name: '7 m observatory dome', price: 540000, maxD: 1050, wind: 0.18, motor: true, days: 120, note: 'Ventilated, with a crane and an observing floor.' },
];
export const ACCS = [
  { id: 'guide', name: 'Off-axis guider', price: 690, note: 'Watches a guide star and corrects the mount.' },
  { id: 'focus', name: 'Motorised autofocuser', price: 420, note: 'Refocuses as the tube cools.' },
  { id: 'dewh', name: 'Dew heaters', price: 160, note: 'Keeps optics clear on damp nights.' },
];
// station-wide infrastructure
export const INFRA = [
  { id: 'wx', name: 'Weather station with cloud and rain sensor', price: 1900, note: 'Closes motorised roofs before the first drop.' },
  { id: 'robot', name: 'Robotic observatory control', price: 9500, req: 'wx', note: 'Runs the night plan without an observer on site.' },
  { id: 'cluster', name: 'Reduction server', price: 7800, note: 'Data reduction by staff takes half the time.' },
  { id: 'allsky', name: 'All-sky camera', price: 900, note: 'Shows approaching clouds, and sees meteors.' },
  { id: 'ups', name: 'Uninterruptible power and lightning protection', price: 3200, note: 'Survives power cuts and thunderstorms.' },
];
const S = (id, name, D, f, px, nx, ny, rn, fw, qe, price, extra) => ({ id, name, smart: true, D, f, obs: extra.obs || 0, mass: extra.mass, price, opt: extra.opt, bands: extra.bands, cam: { id, name: extra.sensor, tech: 'CMOS', qe, osc: true, px, nx, ny, rn, fw, dc20: 0.09, T: null, bits: 12, read: 1 }, rms: extra.rms, note: extra.note });
export const SMART = [
  S('smart30', '30 mm smart telescope', 30, 150, 2.9, 1920, 1080, 1.4, 38000, QE.osc, 450, { mass: 1.65, opt: 2.4, rms: 1.3, bands: ['L', 'HO'], sensor: '1/2.8" colour CMOS', note: 'A telescope in a lunch box: phone control, live stacking, two-degree field.' }),
  S('smart50', '50 mm smart telescope', 50, 250, 2.9, 1096, 1936, 1.6, 12000, QE.osc, 620, { mass: 2.5, opt: 1.8, rms: 1.2, bands: ['L', 'HO'], sensor: '1/2.8" colour CMOS', note: 'Finds, focuses and stacks by itself. Good enough for deep exoplanet transits on bright stars.' }),
  S('smart114', '114 mm smart Newtonian', 114, 450, 2.9, 2688, 1520, 1.8, 14000, QE.osc, 2990, { mass: 9, opt: 1.6, rms: 1.1, obs: 0.35, bands: ['L'], sensor: '1/1.2" colour CMOS', note: 'Linked to a worldwide citizen-science network.' }),
];
const all = [...OTAS, ...MOUNTS, ...CAMS, ...SPECS, ...FILTERS, ...ENCL, ...ACCS, ...INFRA, ...SMART];
export const byId = Object.fromEntries(all.map(x => [x.id, x]));
