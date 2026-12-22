/**
 * EVERYTHING THE VISITOR READS LIVES HERE.
 *
 * Edit the text between the quotes, save, then run `npm run build`.
 * The sculptures are solved again from this file, so a new NAME or a new project
 * title produces a new sculpture that casts it.
 *
 * Tips
 * - Keep `name` under about 16 letters. It becomes a shadow 40 metres long.
 * - Keep project titles to one word of up to 10 letters. They are cast too.
 * - Letters A–Z, accented Latin letters, digits and . ! ? & ' - can be cast.
 * - To use real pictures, put them at  public/work/<slug>/cover.jpg  and  public/portrait.jpg
 */

/** The shapes a project can cast. Previews are in the README. */
export type SymbolName = 'tide' | 'orbit' | 'leaf' | 'plumb' | 'fan' | 'pot' | 'compass' | 'flag' | 'turbine' | 'moon' | 'ship' | 'quill';
/** The kinds of work. Used by the archive filter. */
export type Kind = 'Interface' | 'Realtime 3D' | 'Platform';

export interface Project {
  /** Used in the address: /work/<slug>. Lower case, no spaces. */
  slug: string;
  title: string;
  /** Leave both out for a concept. */
  client?: string;
  year?: number;
  kind: Kind;
  symbol: SymbolName;
  /** One sentence. Shown beside the sculpture. */
  summary: string;
  /** Technologies. The rods in "The stack" count these, so spell each one the same way every time. */
  stack: string[];
  /** Only the six featured projects need this part. It becomes the project page. */
  study?: {
    role?: string;
    problem: string;
    approach: string[];
    outcome?: string;
    /** Real, checkable figures only. */
    metrics?: Metric[];
    /** Pictures from public/art/<slug>/. The first sits after the problem, the rest after the design. */
    gallery: { file: 'g1' | 'g2' | 'g3'; caption: string }[];
  };
}
export interface Metric { value: string; label: string }

// ─── You ────────────────────────────────────────────────────────────────────

export const me = {
  name: 'Muhsin',
  role: 'Creative Developer',
  email: 'hello@example.com',
  city: 'Bengaluru',
  /** From https://en.wikipedia.org/wiki/List_of_tz_database_time_zones */
  timezone: 'Asia/Kolkata',
  availability: 'Available for freelance work',
  socials: [
    { label: 'GitHub', href: '#' },
    { label: 'LinkedIn', href: '#' },
    { label: 'X', href: '#' },
  ],
};

/** The page title, search result text and the address of the finished site (no slash at the end). */
export const seo = {
  description: `${me.name} is a freelance ${me.role.toLowerCase()} in ${me.city} who designs and builds websites, interfaces and realtime 3D.`,
  url: 'https://muhsin-gnomon.vercel.app',
};

// ─── The day ────────────────────────────────────────────────────────────────

export const hero = {
  line: 'I design and build websites, interfaces and realtime 3D.',
  idea: 'The shards above cast this name. Move the sun and it falls apart.',
  cta: 'See the projects',
};

export const work = {
  heading: 'Projects',
  open: 'View project',
};

export const noon = {
  heading: 'Services',
  text: 'I take on whole projects or single parts.',
  services: [
    { name: 'Interfaces', text: 'Design and front-end for websites and web apps.' },
    { name: 'Realtime 3D', text: 'WebGL scenes, product configurators and interactive maps.' },
    { name: 'Back end', text: 'APIs, databases and admin tools.' },
    { name: 'Existing sites', text: 'Fixing, finishing or speeding up something already built.' },
  ],
};

export const stack = {
  heading: 'Tools',
  text: 'One rod per tool. The taller the rod, the more of these projects are planned around it.',
};

export const about = {
  heading: `About ${me.name.split(' ')[0]}`,
  bio: `I am a freelance creative developer in ${me.city}. I design and build websites, interfaces and realtime 3D. This site is an example: every shadow on it is calculated in code and drawn live in your browser.`,
  /** Up to five dates, shown as a list and as marks beside the screen's shadow. Empty hides both.
   *  Example: { year: '2020', text: 'Went freelance' } */
  timeline: [] as { year: string; text: string }[],
};

export const archive = {
  heading: 'All projects',
  text: 'Each project is a small object. Turn one until its shadow becomes a symbol.',
  all: 'All',
};

export const contact = {
  heading: 'Contact',
  /** Cast by the last sculpture. Two short lines. */
  phrase: ["Let's find", 'the angle.'],
  text: 'Tell me what you are building and when you need it.',
  wordHeading: 'Cast your own word',
  wordText: 'Type up to 12 characters. They are built from shards and lit by the torch.',
};

/** Every other word in the interface: buttons, labels, messages. */
export const ui = {
  skip: 'Skip to content',
  nav: { label: 'Main', work: 'Projects', services: 'Services', about: 'About', contact: 'Contact' },
  controls: 'Light and sound', sun: 'Move the sun', torch: 'Move the torch', atPlace: 'At its place', left: (n: number) => `${n} degrees left`, right: (n: number) => `${n} degrees right`,
  sound: 'Sound', on: 'on', off: 'off',
  table: 'See it as a table', columns: ['Tool', 'Projects', 'Planned for'], technologies: 'Tools', projectCount: (n: number) => (n === 1 ? '1 project' : `${n} projects`),
  /** Shown in place of a client and year when a project has none. */
  concept: (kind: string) => `${kind} concept`,
  noStudy: 'No project page yet.', filter: 'Filter projects', allProjects: 'All projects', turn: 'Turn the object',
  copy: 'Copy', copied: 'Copied', selected: 'Selected', emailCopied: 'Email address copied', subject: 'A project',
  build: 'Build it', share: 'Copy the link', save: 'Save an image', again: 'Start again',
  solved: (shards: number, ms: number) => `${shards} shards, solved in ${ms} ms.`,
  shared: 'Link copied. It opens with this sculpture built.', saved: 'Saved.', letters: "Letters, digits and . ! ? & ' + - only.", empty: 'Type a word first.', failed: 'That word could not be built. Try another.',
  study: { type: 'Type', client: 'Client', year: 'Year', role: 'Role', stack: 'Tools', problem: 'Problem', approach: 'Design', outcome: 'Result', next: 'Next', back: 'All projects', ask: 'Need something similar?', write: 'Write to', cover: (t: string) => `Cover picture for ${t}` },
  missing: { title: 'Not found', heading: 'Page not found', text: 'There is no page at this address.', link: 'Go to the home page' },
};

export const footer = {
  /** Remove this line once the projects are real client work. */
  sample: 'The projects shown here are concepts, not client work.',
};

// ─── The projects ───────────────────────────────────────────────────────────
// The first six have a sculpture and a page. All twelve are on the archive table.
// For real work, add `client` and `year`, and in `study` a `role`, `outcome` and `metrics`. They appear once filled in.

export const projects: Project[] = [
  {
    slug: 'tidemark', title: 'Tidemark', kind: 'Interface', symbol: 'tide',
    summary: 'A berth planner for a tidal harbour.',
    stack: ['TypeScript', 'React', 'PostgreSQL', 'WebGL', 'Go'],
    study: {
      problem: 'In a small tidal harbour, some berths dry out twice a day. Every booking has to be checked against the tide table by hand.',
      approach: [
        'One board shows the whole day. Time runs from left to right, each berth has a row, and the tide is drawn behind them.',
        'If a vessel would touch the bottom, the planner shows when and why, and lists the berths that would fit.',
      ],
      gallery: [{ file: 'g1', caption: 'The day board' }, { file: 'g2', caption: 'A booking that would ground, with alternatives' }],
    },
  },
  {
    slug: 'orrery', title: 'Orrery', kind: 'Realtime 3D', symbol: 'orbit',
    summary: 'A planetarium show the audience controls from their phones.',
    stack: ['TypeScript', 'WebGL', 'Three.js', 'GLSL', 'Node.js'],
    study: {
      problem: 'Most planetarium shows are fixed recordings, so the audience has nothing to do.',
      approach: [
        'Each visitor scans a code and is given a planet. Pulling on the phone moves that planet on the dome, together with everyone else who has it.',
        'The orbits are simulated, so the whole system reacts to what people do.',
      ],
      gallery: [],
    },
  },
  {
    slug: 'canopy', title: 'Canopy', kind: 'Platform', symbol: 'leaf',
    summary: 'A map that plans a forest ranger’s walk from tree sensors.',
    stack: ['TypeScript', 'Python', 'PostgreSQL', 'React', 'WebGL'],
    study: {
      problem: 'Sensors on thousands of trees produce more graphs than a ranger can read before a shift.',
      approach: [
        'Readings are scored each night. The trees that most need a visit are joined into one walk that fits in a shift.',
        'The map is coloured by tree height, with streams and clearings named, because a forest has few roads to navigate by.',
      ],
      gallery: [{ file: 'g1', caption: 'Tree height across the forest' }, { file: 'g2', caption: 'The walk for one shift' }],
    },
  },
  {
    slug: 'plumb', title: 'Plumb', kind: 'Platform', symbol: 'plumb',
    summary: 'Building inspections that produce their own report.',
    stack: ['TypeScript', 'React', 'Rust', 'PostgreSQL', 'Node.js'],
    study: {
      problem: 'After an inspection, photos and notes have to be matched to rooms before the report can be written.',
      approach: [
        'The inspector pins each photo and note to the floor plan while on site.',
        'The report is generated from those pins, sorted by how soon each repair is needed.',
      ],
      gallery: [{ file: 'g1', caption: 'A finding pinned to the floor plan' }],
    },
  },
  {
    slug: 'overture', title: 'Overture', kind: 'Interface', symbol: 'fan',
    summary: 'Opera booking with a preview of the view from each seat.',
    stack: ['TypeScript', 'Three.js', 'WebGL', 'Node.js', 'GSAP'],
    study: {
      problem: 'A seating plan gives little idea of how much of the stage you will see.',
      approach: [
        'The auditorium is modelled in 3D. Choosing a seat shows the stage from there, including anything in the way.',
        'Booking takes five steps and also works without the 3D view.',
      ],
      gallery: [{ file: 'g1', caption: 'The view from row F' }, { file: 'g3', caption: 'The five booking steps' }],
    },
  },
  {
    slug: 'kiln', title: 'Kiln', kind: 'Realtime 3D', symbol: 'pot',
    summary: 'A glaze preview for made-to-order pottery.',
    stack: ['TypeScript', 'Three.js', 'GLSL', 'WebGL', 'Python'],
    study: {
      problem: 'Choosing a glaze for a custom order usually means waiting for test tiles to be fired.',
      approach: [
        'A shader draws the glaze from its recipe and firing temperature.',
        'The colour changes with thickness, so it is lighter on edges and darker where the glaze collects.',
      ],
      gallery: [{ file: 'g1', caption: 'A glaze and its recipe' }, { file: 'g2', caption: 'Thinner glaze along the ridges' }],
    },
  },
  { slug: 'northing', title: 'Northing', kind: 'Interface', symbol: 'compass', summary: 'A search map for mountain rescue that works offline.', stack: ['TypeScript', 'React', 'WebGL', 'Go'] },
  { slug: 'pennant', title: 'Pennant', kind: 'Interface', symbol: 'flag', summary: 'Live race results for a sailing club.', stack: ['TypeScript', 'Node.js', 'PostgreSQL'] },
  { slug: 'sirocco', title: 'Sirocco', kind: 'Platform', symbol: 'turbine', summary: 'Daily output forecasts for a wind farm.', stack: ['Python', 'PostgreSQL', 'React', 'TypeScript'] },
  { slug: 'nocturne', title: 'Nocturne', kind: 'Realtime 3D', symbol: 'moon', summary: 'A music player that unlocks after sunset.', stack: ['TypeScript', 'GLSL', 'GSAP', 'WebGL'] },
  { slug: 'portolan', title: 'Portolan', kind: 'Realtime 3D', symbol: 'ship', summary: 'Old sea charts laid over a modern map.', stack: ['TypeScript', 'Three.js', 'Python', 'GSAP'] },
  { slug: 'quillwork', title: 'Quillwork', kind: 'Platform', symbol: 'quill', summary: 'A manuscript editor with tracked comments.', stack: ['TypeScript', 'React', 'Rust', 'Node.js'] },
];
