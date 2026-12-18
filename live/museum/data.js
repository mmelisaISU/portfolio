/* Sample content for the Museum of Alternate Realities companion.
   Exhibition and event photography is from Unsplash. */

const TONES = {
  olive:  'linear-gradient(135deg,#2a2a2a,#111111)',
  sand:   'linear-gradient(135deg,#d4d4d4,#8a8a8a)',
  bone:   'linear-gradient(135deg,#f5f5f5,#cfcfcf)',
  ink:    'linear-gradient(135deg,#1a1a1a,#000000)',
  clay:   'linear-gradient(135deg,#4a4a4a,#1c1c1c)',
  moss:   'linear-gradient(135deg,#6e6e6e,#2f2f2f)'
};

const EXHIBITIONS = [
  {
    id:'underwater-depths', title:'Underwater Depths', tone:'ink',
    dates:'On view all season', gallery:'Depths Bay', location:'Des Moines Art Center', status:'On now',
    lead:'A full-body dive into a sea that does not exist.',
    about:'Put on a headset and the floor drops away. Underwater Depths is a shared VR ocean: pressure, light, and schools of light move around your body while you stay standing in the bay. Walk the reef, follow a current, or float above a trench that has no bottom. Other visitors appear as silhouettes in the same water.',
    image:'https://images.unsplash.com/photo-1765285947952-a3c79761a9b0?auto=format&fit=crop&w=1600&q=80'
  },
  {
    id:'signal-garden', title:'Signal Garden', tone:'clay',
    dates:'On view all season', gallery:'Signal Bay', location:'Walker Art Center', status:'On now',
    lead:'A garden of light that opens when you stand still.',
    about:'Signal Garden grows only in the headset. Flowers the size of doorways brighten when you stop and dim when you walk on. Paths retune toward whoever is quietest in the bay. Other visitors appear as soft silhouettes between the stems. There is no map. The garden keeps rearranging for as long as you stay.',
    image:'https://images.unsplash.com/photo-1764515836577-dd5bbc81cff4?auto=format&fit=crop&w=1600&q=80'
  },
  {
    id:'lantern-passage', title:'Lantern Passage', tone:'bone',
    dates:'On view all season', gallery:'Lantern Bay', location:'Museum of Contemporary Art Chicago', status:'On now',
    lead:'A long passage of lanterns, each one a small world.',
    about:'Lantern Passage is a corridor you walk, not a room you look into. Lanterns hang at different heights and change as you pass: a street, a storm, a face, a door. Stop under one and it widens until you are standing inside it. Keep walking and it folds back into a light overhead. Other visitors are figures farther down the passage, close enough to follow and too far to touch.',
    image:'https://images.unsplash.com/photo-1755414718436-ba8f50b5abe7?auto=format&fit=crop&w=1600&q=80'
  }
];

/* Artwork collection removed — this museum is experienced as realities, not objects. */
const COLLECTION = [];

const INTERESTS = ['Underwater Depths','Signal Garden','Lantern Passage'];

const EVENTS = [
  {
    id:'e1', date:'Thu · Jul 16', time:'19:00', duration:'75 min',
    title:'Crossing Over: How a Reality Begins',
    place:'Briefing Hall', kind:'Talk', host:'Reality Lab', capacity:'180 seats', price:'Included with admission',
    lead:'A guided talk on what it feels like the moment another world replaces this one.',
    about:'Before you enter a bay, the lab walks through the first seconds of an alternate reality: the drop in your stomach, the way scale lies, and how your body keeps the real floor while your eyes leave it. Guests try a short shared scene together, then talk through what they each saw. No art history — only the experience of being somewhere else.',
    tone:'ink',
    image:'https://images.unsplash.com/photo-1753328603565-ea65252428df?auto=format&fit=crop&w=1200&q=80'
  },
  {
    id:'e2', date:'Sat · Jul 18', time:'10:30', duration:'90 min',
    title:'Shared Dive: Underwater Depths',
    place:'Depths Bay', kind:'Experience', host:'Depths Crew', capacity:'12 headsets', price:'Included with admission',
    lead:'Enter the ocean reality with a small group and stay in the same water.',
    about:'A timed session inside Underwater Depths. Everyone in the bay shares one sea: you can see each other as figures in the current, follow the same ray of light, and surface together when the session ends. The crew talks you through breathing, balance, and what to do if the depth feels too far. This is the reality, not a film of it.',
    tone:'ink',
    image:'https://images.unsplash.com/photo-1765285947952-a3c79761a9b0?auto=format&fit=crop&w=1200&q=80'
  },
  {
    id:'e3', date:'Wed · Jul 22', time:'18:00', duration:'2 hours',
    title:'Night Walk: Signal Garden',
    place:'Signal Bay', kind:'Experience', host:'Garden Guides', capacity:'20 headsets', price:'$25 add-on',
    lead:'After dark, the garden stays open longer and the flowers listen harder.',
    about:'An evening pass through Signal Garden. Guides walk beside you in the real room while your headset opens a field of light that has no fence. Stand still long enough for a flower to open, then walk on and watch it close. The session is about staying inside another place until it feels ordinary — then stepping out and noticing this room again.',
    tone:'clay',
    image:'https://images.unsplash.com/photo-1764515836577-dd5bbc81cff4?auto=format&fit=crop&w=1200&q=80'
  },
  {
    id:'e4', date:'Fri · Jul 24', time:'19:30', duration:'60 min',
    title:'Step Inside: Lantern Passage',
    place:'Lantern Bay', kind:'Experience', host:'Lantern Keepers', capacity:'16 headsets', price:'Included with admission',
    lead:'Walk the passage and step inside one lantern.',
    about:'A hosted walk through Lantern Passage. You start at the near end, follow the lights, and stop under one lantern until it opens into a small world. Keepers stay in the bay so you can ask to pause, go back, or leave. The point is the feeling of a long place that exists only while you are walking it.',
    tone:'bone',
    image:'https://images.unsplash.com/photo-1755414718436-ba8f50b5abe7?auto=format&fit=crop&w=1200&q=80'
  },
  {
    id:'e5', date:'Sun · Jul 26', time:'13:00', duration:'45 min',
    title:'Headset Fit and First Reality',
    place:'Calibration', kind:'Workshop', host:'Visitor Crew', capacity:'8 at a time', price:'Free with a ticket',
    lead:'Learn the headset, then spend ten minutes in a reality of your choice.',
    about:'A practical session for first visits. Crew members fit the headset, set the floor boundary, and explain how to signal that you want out. You then choose a short entry into Underwater Depths, Signal Garden, or Lantern Passage. The workshop is about comfort: how to stand, where to put your hands, and how the other world meets the one you are standing in.',
    tone:'sand',
    image:'https://images.unsplash.com/photo-1593508512255-86ab42a8e620?auto=format&fit=crop&w=1200&q=80'
  },
  {
    id:'e6', date:'Sat · Aug 1', time:'17:00', duration:'2 hours',
    title:'Between Realities',
    place:'Lounge', kind:'Salon', host:'Museum of Alternate Realities', capacity:'40 guests', price:'$40',
    lead:'An evening of moving from one alternate world to another, then talking about it.',
    about:'Guests rotate through short scenes from all three realities, then sit down without headsets and compare what they felt. Some people remember the water as cold. Some remember a lantern as close enough to touch. The salon is for that gap: the same room, different worlds, and the moment you notice you were somewhere else. Light refreshments in the lounge between sessions.',
    tone:'moss',
    image:'https://images.unsplash.com/photo-1617802690992-15d93263d3a9?auto=format&fit=crop&w=1200&q=80'
  }
];

const ROOMS = {
  r0:{ name:'Lobby', order:0, floor:1, blurb:'Check in, pick up a headset, and choose which reality to enter first.' },
  r1:{ name:'Underwater Depths', order:1, floor:1, blurb:'A shared VR ocean. You stay on the floor while the sea moves around you.' },
  r2:{ name:'Signal Garden', order:2, floor:1, blurb:'A garden of giant light. Stand still and the flowers open around you.' },
  r3:{ name:'Lantern Passage', order:3, floor:2, blurb:'A passage of hanging lanterns. Walk far enough and one of them lets you in.' },
  r4:{ name:'Briefing', order:4, floor:2, blurb:'A quiet room for the talk that starts a reality before you step into it.' },
  r5:{ name:'Calibration', order:5, floor:1, blurb:'Headset fit, floor boundary, and a short first entry into any reality.' },
  r6:{ name:'Recovery', order:6, floor:2, blurb:'A dim room to sit after a long session and let the other world fade.' },
  r7:{ name:'Lounge', order:7, floor:1, blurb:'Where visitors compare what they saw once the headsets come off.' }
};

const TICKET_TYPES = [
  { type:'adult', label:'Adult', price:10 },
  { type:'kid',   label:'Kid',   price:8 },
  { type:'under2', label:'Kids 2 & under', price:0 }
];

const US_STATES = [
  'Alabama','Alaska','Arizona','Arkansas','California','Colorado','Connecticut','Delaware',
  'District of Columbia','Florida','Georgia','Hawaii','Idaho','Illinois','Indiana','Iowa',
  'Kansas','Kentucky','Louisiana','Maine','Maryland','Massachusetts','Michigan','Minnesota',
  'Mississippi','Missouri','Montana','Nebraska','Nevada','New Hampshire','New Jersey',
  'New Mexico','New York','North Carolina','North Dakota','Ohio','Oklahoma','Oregon',
  'Pennsylvania','Rhode Island','South Carolina','South Dakota','Tennessee','Texas','Utah',
  'Vermont','Virginia','Washington','West Virginia','Wisconsin','Wyoming'
];

const COMMON_COUNTRIES = [
  'United States','Canada','United Kingdom','Mexico','Australia','Germany','France','Italy',
  'Spain','Netherlands','Switzerland','Sweden','Norway','Denmark','Ireland','Belgium',
  'Austria','Portugal','Poland','Japan','South Korea','China','India','Brazil','Argentina',
  'Colombia','Chile','New Zealand','Singapore','Israel','United Arab Emirates','Saudi Arabia',
  'South Africa','Philippines','Taiwan','Hong Kong','Turkey','Greece','Czech Republic',
  'Hungary','Romania','Finland','Iceland','Luxembourg','Malaysia','Thailand','Indonesia',
  'Vietnam','Egypt','Nigeria','Kenya','Morocco','Pakistan','Bangladesh','Ukraine'
];

const CARD_BRANDS = [
  'Visa','Mastercard','American Express','Discover','JCB','UnionPay','Diners Club'
];

/** Past and current ticket / event purchases shown on the Tickets page. */
const TICKET_PURCHASES = [
  {
    id:'p1',
    kind:'admission',
    title:'General admission',
    description:'Timed entry for the Museum of Alternate Realities.',
    date:'2026-07-20',
    dateLabel:'Sun · Jul 20, 2026',
    time:'11:00 AM',
    adults:2,
    kids:1,
    kidsFree:0,
    confirmation:'MAHS-2026-04821',
    status:'upcoming',
    image:'https://images.unsplash.com/photo-1593508512255-86ab42a8e620?auto=format&fit=crop&w=1200&q=80',
    tone:'sand'
  },
  {
    id:'p2',
    kind:'event',
    eventId:'e2',
    title:'Shared Dive: Underwater Depths',
    description:'Experience ticket · Depths Bay',
    date:'2026-07-18',
    dateLabel:'Sat · Jul 18, 2026',
    time:'10:30 AM',
    adults:1,
    kids:0,
    kidsFree:0,
    confirmation:'MAHS-EVT-01934',
    status:'upcoming',
    image:'https://images.unsplash.com/photo-1765285947952-a3c79761a9b0?auto=format&fit=crop&w=1200&q=80',
    tone:'sand'
  },
  {
    id:'p3',
    kind:'admission',
    title:'General admission',
    description:'Timed entry for the Museum of Alternate Realities.',
    date:'2026-06-12',
    dateLabel:'Thu · Jun 12, 2026',
    time:'2:00 PM',
    adults:1,
    kids:2,
    kidsFree:1,
    confirmation:'MAHS-2026-03107',
    status:'past',
    image:'https://images.unsplash.com/photo-1593508512255-86ab42a8e620?auto=format&fit=crop&w=1200&q=80',
    tone:'olive'
  },
  {
    id:'p4',
    kind:'event',
    eventId:'e1',
    title:'Crossing Over: How a Reality Begins',
    description:'Talk ticket · Briefing Hall',
    date:'2026-05-03',
    dateLabel:'Sat · May 3, 2026',
    time:'7:00 PM',
    adults:2,
    kids:0,
    kidsFree:0,
    confirmation:'MAHS-EVT-00882',
    status:'past',
    image:'https://images.unsplash.com/photo-1753328603565-ea65252428df?auto=format&fit=crop&w=1200&q=80',
    tone:'clay'
  }
];
