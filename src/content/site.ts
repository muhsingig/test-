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
  client: string;
  year: number;
  kind: Kind;
  symbol: SymbolName;
  /** One sentence. Shown beside the sculpture. */
  summary: string;
  /** Technologies. The rods in "The stack" count these, so spell each one the same way every time. */
  stack: string[];
  /** Only the six featured projects need this part. It becomes the case study page. */
  study?: {
    role: string;
    duration: string;
    problem: string;
    approach: string[];
    outcome: string;
    metrics: [Metric, Metric, Metric];
    /** Captions for the three gallery pictures. */
    gallery: [string, string, string];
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
  availability: 'Taking on one project from February 2027',
  socials: [
    { label: 'GitHub', href: '#' },
    { label: 'LinkedIn', href: '#' },
    { label: 'X', href: '#' },
  ],
};

/** The page title, search result text and the address of the finished site (no slash at the end). */
export const seo = {
  description: `${me.name} is a freelance ${me.role.toLowerCase()} in ${me.city} who builds interfaces, realtime 3D and the platforms behind them.`,
  url: 'https://muhsin-gnomon.vercel.app',
};

// ─── The day ────────────────────────────────────────────────────────────────

export const hero = {
  line: 'I build interfaces, realtime 3D and the platforms behind them.',
  idea: 'It looks like chaos until someone finds the right angle. That is the job.',
  cta: 'See the work',
};

export const work = {
  heading: 'Selected work',
  open: 'Read the case study',
};

export const noon = {
  heading: 'At noon, nothing hides.',
  manifesto: 'Most projects do not need more ideas. They need someone to stand in the right place, look properly, and say what is there. Then build that, and nothing else.',
  list: 'Services',
  services: [
    { name: 'Interfaces', text: 'Design and front-end for products people use all day. Fast, accessible, and finished.' },
    { name: 'Realtime 3D', text: 'WebGL for configurators, exhibitions and maps. It runs on the phone in your pocket.' },
    { name: 'Platforms', text: 'The data, services and tooling behind the screen, handed over with tests and notes.' },
    { name: 'Rescue', text: 'A stalled build, read end to end in a week. You get a plan, or a reason to stop.' },
  ],
};

export const stack = {
  heading: 'What it was built with',
  text: 'One rod for each technology. Its height, and so its shadow, is the number of projects that used it.',
};

export const about = {
  heading: `About ${me.name.split(' ')[0]}`,
  bio: 'I have spent eleven years building for the web, first in agencies and for the last six on my own. I work with one client at a time, from first sketch to handover. I live in Bengaluru, get up early and answer email the same day.',
  timeline: [
    { year: '2015', text: 'First job, writing print stylesheets for a newspaper' },
    { year: '2018', text: 'Lead developer at a studio of nine' },
    { year: '2020', text: 'Went independent' },
    { year: '2023', text: 'First exhibition piece, eleven screens in one room' },
    { year: '2026', text: 'Twelve projects, no missed launches' },
  ],
};

export const archive = {
  heading: 'Everything on the table',
  text: 'Twelve projects as twelve objects. Turn one until its shadow makes sense.',
  all: 'All',
};

export const contact = {
  /** Cast by the last sculpture. Two short lines. */
  phrase: ["Let's find", 'the angle.'],
  text: 'Tell me what you are making and when it has to exist. You will have a straight answer within a day.',
  wordHeading: 'Give me a word.',
  wordText: 'Up to 12 characters. It gets built from shards, and the torch casts it.',
};

/** Every other word in the interface: buttons, labels, messages. */
export const ui = {
  skip: 'Skip to content',
  nav: { label: 'Main', work: 'Work', services: 'Services', about: 'About', contact: 'Contact' },
  controls: 'Light and sound', sun: 'Move the sun', torch: 'Move the torch', atPlace: 'At its place', left: (n: number) => `${n} degrees left`, right: (n: number) => `${n} degrees right`,
  sound: 'Sound', on: 'on', off: 'off',
  table: 'See it as a table', columns: ['Technology', 'Projects', 'Used on'], technologies: 'Technologies', projectCount: (n: number) => (n === 1 ? '1 project' : `${n} projects`),
  noStudy: 'No case study for this one. Ask me about it.', filter: 'Filter projects', allProjects: 'All projects', turn: 'Turn the object',
  copy: 'Copy', copied: 'Copied', selected: 'Selected', emailCopied: 'Email address copied', subject: 'A project',
  build: 'Build it', share: 'Copy the link', save: 'Save an image', again: 'Start again',
  solved: (shards: number, ms: number) => `${shards} shards, solved in ${ms} ms.`,
  shared: 'Link copied. It opens with this sculpture built.', saved: 'Saved.', letters: "Letters, digits and . ! ? & ' + - only.", empty: 'Type something that can cast a shadow.', failed: 'That word would not solve. Try another.',
  study: { client: 'Client', year: 'Year', role: 'Role', stack: 'Stack', problem: 'The problem', approach: 'What I did', outcome: 'What changed', next: 'Next', back: 'Back to all work', ask: 'Something like this?', write: 'Write to', cover: (t: string) => `Cover picture for ${t}` },
  missing: { title: 'Not found', heading: 'No shadow here.', text: 'That page does not exist.', link: 'Go back to the plaza' },
};

export const footer = {
  sample: 'The projects, clients, history and figures on this site are samples written for this template. They do not describe real companies or results.',
};

// ─── The projects ───────────────────────────────────────────────────────────
// The first six have a sculpture and a case study. All twelve are on the archive table.

export const projects: Project[] = [
  {
    slug: 'tidemark', title: 'Tidemark', client: 'Sellow Harbour Trust', year: 2026, kind: 'Interface', symbol: 'tide',
    summary: 'A berth planner that knows the tide, for a harbour that ran on a whiteboard.',
    stack: ['TypeScript', 'React', 'PostgreSQL', 'WebGL', 'Go'],
    study: {
      role: 'Design and development', duration: '7 months',
      problem: 'Forty vessels a day share eleven berths, and four of those dry out twice a day. The plan lived on a whiteboard and in one harbourmaster’s head. When she took a holiday, ships waited outside.',
      approach: [
        'I spent two weeks on night shifts before drawing anything. The whiteboard was right about one thing: everyone could see all of it at once. So the planner is a single board, with time running left to right and the tide drawn through it as water.',
        'A vessel cannot be dropped where it will ground. The board checks draught against predicted depth for every minute alongside, and shows the reason rather than an error.',
        'Predictions run on the server and are cached on each screen, so the board still works when the harbour’s connection does not.',
      ],
      outcome: 'The whiteboard is now in the staff kitchen. The harbourmaster has taken two holidays.',
      metrics: [{ value: '38%', label: 'less time waiting outside' }, { value: '0', label: 'groundings since launch' }, { value: '9 min', label: 'to plan a day, from 70' }],
      gallery: ['The board: one day, eleven berths, one tide', 'A vessel refused, with the reason', 'The night view, for a dark control room'],
    },
  },
  {
    slug: 'orrery', title: 'Orrery', client: 'Halden Planetarium', year: 2025, kind: 'Realtime 3D', symbol: 'orbit',
    summary: 'A planetarium show that visitors steer from their own phones.',
    stack: ['TypeScript', 'WebGL', 'Three.js', 'GLSL', 'Node.js'],
    study: {
      role: 'Development and direction', duration: '5 months',
      problem: 'The planetarium’s projector was new and its audience was not. School groups lay back, looked up, and lost interest at about minute nine.',
      approach: [
        'Everyone gets a planet. Visitors scan a code, and their phone becomes the handle for one body on the dome. Two hundred people can pull on the solar system together.',
        'The orbits are computed, not animated, so the show survives anything the audience does to it. Break Saturn and the rings behave as they should.',
        'It runs in a browser on a single machine under the dome. The presenter restarts it with one key.',
      ],
      outcome: 'The nine-minute slump is gone. The show has been extended twice, and it now tours in a van with a smaller dome.',
      metrics: [{ value: '212', label: 'phones at once, the record' }, { value: '2.4×', label: 'repeat visits' }, { value: '60 fps', label: 'across an 18 metre dome' }],
      gallery: ['Two hundred hands on eight planets', 'The phone as a handle', 'Saturn, moments after a school group'],
    },
  },
  {
    slug: 'canopy', title: 'Canopy', client: 'Fennick Forest Partnership', year: 2025, kind: 'Platform', symbol: 'leaf',
    summary: 'Nine thousand sensors in a forest, and one map that says where to walk today.',
    stack: ['TypeScript', 'Python', 'PostgreSQL', 'React', 'WebGL'],
    study: {
      role: 'Platform and interface', duration: '9 months',
      problem: 'The partnership had fitted sensors to nine thousand trees and received nine thousand graphs. Six rangers had stopped opening the app.',
      approach: [
        'Rangers do not need graphs. They need a route. The platform scores every tree each night and turns the worst of them into a walk that fits in a shift.',
        'The map is drawn from canopy height rather than roads, because that is how the rangers describe the place to each other.',
        'Every recommendation can be marked wrong from the forest floor, offline. Those corrections retrain the scoring each month.',
      ],
      outcome: 'Rangers open it every morning. Beetle damage is found about three weeks sooner than it was.',
      metrics: [{ value: '9,140', label: 'trees reporting' }, { value: '21 days', label: 'earlier detection' }, { value: '6 of 6', label: 'rangers use it daily' }],
      gallery: ['The forest, by height', 'Today’s walk', 'Marked wrong, from the forest floor'],
    },
  },
  {
    slug: 'plumb', title: 'Plumb', client: 'Kestle & Roe Structural', year: 2024, kind: 'Platform', symbol: 'plumb',
    summary: 'Building inspections that write themselves up before the ladder is back on the van.',
    stack: ['TypeScript', 'React', 'Rust', 'PostgreSQL', 'Node.js'],
    study: {
      role: 'Design and development', duration: '6 months',
      problem: 'An inspection took a morning. The report took two days, mostly spent matching photographs to rooms from memory.',
      approach: [
        'The inspector pins each photograph and note to the drawing while standing in front of the crack. The report is a different view of the same record, so there is nothing to write up.',
        'The interface has four large controls because it is used in gloves, on a ladder, in the rain. I tested it that way.',
        'Drawings are parsed on the device. Nothing about a client’s building leaves the site until the inspector signs.',
      ],
      outcome: 'Reports go out the same day. The firm took on a third more inspections without hiring.',
      metrics: [{ value: '2 days', label: 'saved on each report' }, { value: '34%', label: 'more inspections a year' }, { value: '4', label: 'buttons' }],
      gallery: ['A crack, pinned where it is', 'Four buttons, for gloves', 'The report, already written'],
    },
  },
  {
    slug: 'overture', title: 'Overture', client: 'Marrow Street Opera', year: 2024, kind: 'Interface', symbol: 'fan',
    summary: 'A season site that sells the seat by showing you the view from it.',
    stack: ['TypeScript', 'Three.js', 'WebGL', 'Node.js', 'GSAP'],
    study: {
      role: 'Design and development', duration: '4 months',
      problem: 'First-time buyers left at the seating plan. A grid of coloured dots does not tell you whether you will see the soprano.',
      approach: [
        'Choose a seat and you are sitting in it. The auditorium was measured and rebuilt in 3D, so the view is the real one, pillar included.',
        'Bad seats say so, and are priced for it. That was the hardest meeting of the project and the best decision in it.',
        'The whole purchase works without the 3D, by keyboard and by screen reader, in five steps.',
      ],
      outcome: 'The cheap seats sell first now, because people trust them.',
      metrics: [{ value: '+27%', label: 'first-time buyers' }, { value: '−61%', label: 'left at the seating plan' }, { value: '1.3 s', label: 'to first view on a phone' }],
      gallery: ['Row F, seat 14', 'The pillar, admitted', 'Five steps to a ticket'],
    },
  },
  {
    slug: 'kiln', title: 'Kiln', client: 'Ashcombe Clay Works', year: 2023, kind: 'Realtime 3D', symbol: 'pot',
    summary: 'A glaze you can fire in the browser before anyone lights the kiln.',
    stack: ['TypeScript', 'Three.js', 'GLSL', 'WebGL', 'Python'],
    study: {
      role: 'Development and shading', duration: '5 months',
      problem: 'Every custom order began with four test tiles, two weeks and a courier. A third of customers changed their mind when the tiles arrived.',
      approach: [
        'I photographed six hundred fired tiles under one lamp and fitted a shader to them. It takes the recipe and the temperature, and returns the glaze.',
        'It breaks over edges and pools in corners the way glaze does, because it follows the thickness of the pot.',
        'Next to each result sits the photograph of the closest real tile, so nobody has to take the shader’s word for it.',
      ],
      outcome: 'Most customers now order without a test tile. The potters use it to plan new glazes, which nobody asked for.',
      metrics: [{ value: '14 days', label: 'off a custom order' }, { value: '600', label: 'tiles photographed' }, { value: '8 in 10', label: 'orders with no test tile' }],
      gallery: ['Iron blue at 1,260 degrees', 'Where glaze pools', 'The nearest real tile'],
    },
  },
  { slug: 'northing', title: 'Northing', client: 'Tarnside Mountain Rescue', year: 2023, kind: 'Interface', symbol: 'compass', summary: 'A search map for volunteers with cold hands and no signal.', stack: ['TypeScript', 'React', 'WebGL', 'Go'] },
  { slug: 'pennant', title: 'Pennant', client: 'Oldwick Sailing League', year: 2022, kind: 'Interface', symbol: 'flag', summary: 'Race results on the clubhouse wall before the boats are out of the water.', stack: ['TypeScript', 'Node.js', 'PostgreSQL'] },
  { slug: 'sirocco', title: 'Sirocco', client: 'Varn Coastal Wind', year: 2022, kind: 'Platform', symbol: 'turbine', summary: 'Forecasts for sixty turbines, checked every morning against what happened.', stack: ['Python', 'PostgreSQL', 'React', 'TypeScript'] },
  { slug: 'nocturne', title: 'Nocturne', client: 'Ilsa Verrin, composer', year: 2022, kind: 'Realtime 3D', symbol: 'moon', summary: 'An album that only plays after sunset, wherever you are.', stack: ['TypeScript', 'GLSL', 'GSAP', 'WebGL'] },
  { slug: 'portolan', title: 'Portolan', client: 'Museum of Charts, Brask', year: 2021, kind: 'Realtime 3D', symbol: 'ship', summary: 'Four centuries of sea charts, laid over one another and over the sea.', stack: ['TypeScript', 'Three.js', 'Python', 'GSAP'] },
  { slug: 'quillwork', title: 'Quillwork', client: 'Thessaly & Ames, publishers', year: 2021, kind: 'Platform', symbol: 'quill', summary: 'A manuscript editor that never loses a comma or an argument about one.', stack: ['TypeScript', 'React', 'Rust', 'Node.js'] },
];
