/**
 * Public sample files used by the showcase.
 *
 * All files are official Rive samples referenced from the Rive documentation
 * (https://rive.app/docs). They are loaded directly from Rive's CDN and are
 * not redistributed with this repository.
 */
export interface DemoFile {
  id: string;
  title: string;
  url: string;
  description: string;
  /** Where the sample comes from, shown as attribution. */
  source: string;
  /** ViewModel that carries the interesting properties (not always the default one). */
  viewModel?: string;
}

const DOCS = 'Rive documentation';

export const DEMO_FILES = {
  vehicles: {
    id: 'vehicles',
    title: 'Vehicles',
    url: 'https://cdn.rive.app/animations/vehicles.riv',
    description: 'Three animations and a state machine (bumpy).',
    source: DOCS,
  },
  offRoadCar: {
    id: 'offRoadCar',
    title: 'Off-road car',
    url: 'https://cdn.rive.app/animations/off_road_car_v7.riv',
    description: 'Timeline animations: idle, bouncing, wipers, broken.',
    source: DOCS,
  },
  marty: {
    id: 'marty',
    title: 'Marty',
    url: 'https://cdn.rive.app/animations/marty.riv',
    description: 'Character with two animations.',
    source: DOCS,
  },
  particles: {
    id: 'particles',
    title: 'Particles',
    url: 'https://static.rive.app/rivs/particle-demo.riv',
    description:
      'ViewModel with numbers and a boolean: ideal for data binding.',
    source: DOCS,
    viewModel: 'DemoVM',
  },
  listenTo: {
    id: 'listenTo',
    title: 'Listen to',
    url: 'https://static.rive.app/rivs/listen_to.riv',
    description: 'ViewModels with triggers and string labels (880 KB).',
    source: DOCS,
    viewModel: 'Main',
  },
  randomizeExit: {
    id: 'randomizeExit',
    title: 'Randomize exit',
    url: 'https://static.rive.app/rivs/randomize_exit.riv',
    description: 'Tiny file with a boolean ViewModel property.',
    source: DOCS,
    viewModel: 'ViewModel1',
  },
  reducedMotion: {
    id: 'reducedMotion',
    title: 'Reduced motion',
    url: 'https://static.rive.app/rivs/accessibility_reduced_motion.riv',
    description: 'Nested ViewModels with string and boolean properties.',
    source: DOCS,
    viewModel: 'NonMotionVM',
  },
  emojis: {
    id: 'emojis',
    title: 'Animated emojis',
    url: 'https://static.rive.app/rivs/rives_animated_emojis.riv',
    description: 'A collection of animated emojis.',
    source: DOCS,
  },
} satisfies Record<string, DemoFile>;

export const ALL_DEMO_FILES: DemoFile[] = Object.values(DEMO_FILES);

/** Local file that works offline (used for the rating widget). */
export const LOCAL_STARS = 'animations/stars.riv';
