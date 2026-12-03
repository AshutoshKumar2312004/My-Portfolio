/* Every word on the page, in both voices. Facts come from the brief; nothing here names a part number, a client or a title he has not held. */
window.Copy = {
  day: {
    toggle: 'Midnight', toggleAria: 'Switch to the Midnight look',
    open: { kicker: "Hello, I'm Ashutosh Kumar · Chennai", head: 'Business Analyst turned <em>Business Developer.</em>', lead: 'I help good products reach the right people.', role: 'Business Development Executive at FarmwiseAI from 4 Dec 2026.', explore: 'Explore my work', hire: 'Hire me' },
    story: { kicker: 'Chapter 1 · 2021 – 2025', head: 'Where I learned <em>to solve problems.</em>', body: 'I learned to turn movement into an alarm, and a rising water level into a signal anyone can see.', degree: 'B.E. Electronics & Communication Engineering', college: 'PERI Institute of Technology, Chennai · Anna University', go: 'Show projects' },
    table: { kicker: 'Two college projects', head: 'On my <em>workbench.</em>', note: 'Illustrated boards.' },
    gal: { kicker: 'Chapter 2 · Courses', head: 'Always learning, <em>one course at a time.</em>', hint: 'Choose a door to step inside.', next: 'Explore next phase' },
    room: { back: 'Back to the doors', done: 'Course completed' },
    tw: { kicker: 'Chapter 3 · Work', head: 'Three buildings. <em>Three chapters of work.</em>', hint: 'Choose a building to go inside.', finish: 'Skip to contact' },
    job: { back: 'Back to the buildings', next: 'Next building', finish: 'Finish' },
    end: { kicker: 'Thank you for walking through', head: 'Let’s build what <em>comes next.</em>', body: 'Business Development Executive at FarmwiseAI from 4 Dec 2026, based in Chennai. I would be glad to hear from you.', hire: 'Contact me', doors: 'Back to the buildings', again: 'Start again', cv: 'Résumé', copy: 'Copy email', copied: 'Copied' },
    contact: { head: 'How can I help?', line: 'Business Development at FarmwiseAI, Chennai', cv: 'View résumé' },
    common: { next: 'Next phase', skip: 'Skip', other: 'See other project', nextDoor: 'Next door' }
  },
  night: {
    toggle: 'Daylight', toggleAria: 'Switch to the Daylight look',
    open: { kicker: 'Ashutosh Kumar · Chennai', head: 'Business Analyst. Business Developer. <em>Take your pick.</em>', lead: 'Results first. Introductions later.', role: 'Business Development Executive at FarmwiseAI from 4 Dec 2026.', explore: 'See the proof', hire: 'Hire me' },
    story: { kicker: '01 · 2021 – 2025', head: 'Built circuits <em>before I built pipelines.</em>', body: 'I made movement set off an alarm. I made rising water announce itself.', degree: 'B.E. Electronics & Communication Engineering', college: 'PERI Institute of Technology, Chennai · Anna University', go: 'Show projects' },
    table: { kicker: 'College. Two builds.', head: 'Two boards. <em>Both worked.</em>', note: 'Illustrated boards.' },
    gal: { kicker: '02 · Courses', head: 'Five courses. <em>Code to circuits to full stack.</em>', hint: 'Pick a door.', next: 'Explore next phase' },
    room: { back: 'Back to the doors', done: 'Course cleared' },
    tw: { kicker: '03 · Work', head: 'Three towers. <em>Every one of them earned.</em>', hint: 'Pick a tower.', finish: 'Skip to contact' },
    job: { back: 'Back to the towers', next: 'Next tower', finish: 'Finish' },
    end: { kicker: 'End of the walk', head: 'You’ve seen the work. <em>Your move.</em>', body: 'Business Development Executive · FarmwiseAI · from 4 Dec 2026 · Chennai.', hire: 'Contact me', doors: 'Back to the towers', again: 'Start again', cv: 'Résumé', copy: 'Copy email', copied: 'Copied' },
    contact: { head: "You've seen the work. Your move.", line: 'Business Development · FarmwiseAI · Chennai', cv: 'Résumé' },
    common: { next: 'Next phase', skip: 'Skip', other: 'See the other one', nextDoor: 'Next door' }
  }
};
window.Copy.night.table.head = 'Two boards. <em>Two problems.</em>';
window.Projects = {
  ir: { n: '01', name: 'IR Security Alarm', when: 'Feb 2023',
    day: 'An infrared alarm on a PCB. It detects movement and triggers an alert.', night: 'Something moves, it knows. Infrared in, alert out.',
    steps: ['Designed the circuit for a PCB.', 'Used infrared to detect an object moving.', 'Triggered an alert from that signal.'], tools: 'Made with Altium and MATLAB.',
    view: [0.263, 0.40, 1.9], chips: [['Infrared sensing', 0.418, 0.39, 0.085, -0.20], ['Circuit on a PCB', 0.36, 0.555, 0.0, 0.115], ['Alert output', 0.325, 0.25, -0.055, -0.135]] },
  water: { n: '02', name: 'Water Level Indicator', when: 'Apr 2022',
    day: 'A PCB that monitors the water level and shows it in real time.', night: 'The water rises, you know. Real time, on a PCB.',
    steps: ['Built the monitor on a PCB.', 'Followed the water level with it.', 'Showed the level in real time.'], tools: '',
    view: [0.63, 0.60, 1.35], chips: [['Circuit on a PCB', 0.60, 0.47, -0.075, -0.115], ['Level monitoring', 0.822, 0.335, -0.10, -0.035], ['The water level', 0.90, 0.45, 0.015, -0.135]] }
};
window.Courses = [
  { id: 'altium', short: 'Altium', name: 'Learning Altium', by: 'LinkedIn Learning', when: 'Aug 2022', day: 'I learned to follow a connection from a circuit diagram onto a printed circuit board.', night: 'Diagram to board. I learned to follow every connection.' },
  { id: 'soldering', short: 'Soldering', name: 'Soldering for Electronics', by: 'LinkedIn Learning', when: 'Sep 2022', day: 'I learned how solder joins a component to the board, and what a sound joint looks like.', night: 'A joint holds or it does not. I learned to tell which.' },
  { id: 'python', short: 'Python', name: 'Python Core', by: 'SoloLearn', when: 'Nov 2022', day: 'I learned to turn a problem into steps a program can follow.', night: 'Conditions. Loops. Problems cut into steps.' },
  { id: 'full-stack', short: 'Full Stack', name: 'Full Stack Web Development', by: 'PrepInsta', when: 'Oct 2024', day: 'I learned how a click becomes a request, and how the answer gets back to the page.', night: 'One click, one request, one answer. I learned the whole trip.' },
  { id: 'web-technologies', short: 'Web Technologies', name: 'Web Technologies', by: 'Touchmark Descience', when: 'Dec 2024 – Feb 2025', day: 'I learned how structure, styling and behaviour work together in the browser.', night: 'Structure. Styling. Behaviour. I learned how all three work together.' }
];
/* Chapter 3: one building per job. Facts from the résumé only; no client, partner or deal names. */
window.Jobs = [
  { id: 'mx-techies', film: 't1', n: '01', short: 'MX Techies', role: 'Web Development Intern', company: 'MX Techies', legal: 'MX Omega Technologies Pvt Ltd', when: 'Jul – Sep 2024',
    day: 'My first job in tech: building the front end of real web pages.', night: 'First job. Real pages. Shipped.',
    facts: ['Built front-end pages with HTML, CSS, JavaScript and Bootstrap.', 'Debugged and optimised front-end code across Agile sprints.', 'Gained hands-on exposure to the full software development life cycle.'] },
  { id: 'shreyas', film: 't2', n: '02', short: 'Shreyas Tech Solutions', role: 'Business Analyst', company: 'Shreyas Tech Solutions', legal: 'TeSePr · B2B travel-technology SaaS', when: 'Jul 2025 – Jun 2026',
    day: 'Where I learned to turn what a client needs into software that goes live.', night: 'Requirements in. Live software out.',
    facts: ['Gathered requirements and prepared BRDs, then coordinated UAT, testing and go-live.', 'Earned Team Lead recognition within 10 days of joining as a trainee.', 'Trusted with 2 live high-priority client accounts in the first month.', 'Ran product demos, including at SATTE 2026 in New Delhi.', 'Part of an AI-driven improvement that cut delivery from several months to 1–⁠2 months.'] },
  { id: 'farmwise', film: 't3', n: '03', short: 'FarmwiseAI', role: 'Business Development Intern', company: 'FarmwiseAI', legal: 'Geospatial AI and AgriTech · Chennai', when: 'Sep 2026 – present',
    day: 'Building an international pipeline for satellite and drone intelligence.', night: 'Eight weeks. The numbers speak.',
    facts: ['1,346 first-touch outreach and 938 follow-ups in 8 weeks.', '1,452 organisations and 3,928 contacts researched.', '34 meetings and 17 presentations.', 'Prepared and presented the SkyLabOne drone-analytics demo, and launched a product video.', 'Business Development Executive from 4 Dec 2026.'] }
];
/* the three buildings on the towers picture, as fractions of the frame: a calm envelope of each silhouette (traced on the resting still,
   antennas and the drone left out, smoothed; app.js draws it as a smooth curve), then where the tag sits: on the building's axis,
   all three at the same height (y .5: the dark band between the billboards on the first building, the glass shaft on the second) */
window.Towers = [
  { poly: [[.318,.164],[.282,.146],[.213,.138],[.197,.140],[.178,.149],[.160,.153],[.154,.158],[.149,.169],[.131,.317],[.112,.509],[.103,.564],[.083,.758],[.082,.798],[.065,.999],[.065,1.054],[.066,1.064],[.070,1.070],[.084,1.073],[.292,1.073],[.303,1.071],[.308,1.063],[.311,.980],[.328,.676],[.329,.619],[.336,.563],[.339,.435],[.344,.360],[.343,.318],[.333,.210],[.327,.179]], tag: [.215, .5] },
  { poly: [[.399,.297],[.396,.308],[.399,.346],[.399,.390],[.402,.406],[.414,.443],[.419,.461],[.421,.486],[.420,.522],[.416,.576],[.410,.638],[.363,.986],[.361,1.034],[.363,1.062],[.370,1.071],[.384,1.073],[.625,1.073],[.642,1.069],[.646,1.061],[.648,1.047],[.646,.989],[.597,.629],[.592,.579],[.589,.530],[.589,.461],[.594,.439],[.608,.391],[.609,.348],[.612,.304],[.608,.301],[.589,.312],[.576,.312],[.566,.305],[.532,.273],[.519,.266],[.506,.263],[.492,.265],[.479,.271],[.446,.301],[.435,.308],[.424,.308],[.405,.297]], tag: [.508, .5] },
  { poly: [[.718,.172],[.699,.196],[.692,.212],[.688,.230],[.681,.301],[.676,.372],[.666,.434],[.664,.457],[.666,.485],[.679,.558],[.679,.581],[.674,.631],[.673,.657],[.676,.684],[.690,.761],[.690,.846],[.698,1.020],[.701,1.049],[.706,1.060],[.712,1.067],[.733,1.073],[.930,1.073],[.947,1.071],[.958,1.066],[.964,1.057],[.968,1.043],[.970,1.024],[.969,.997],[.962,.933],[.942,.784],[.937,.725],[.923,.655],[.919,.626],[.918,.582],[.921,.484],[.920,.449],[.914,.419],[.898,.381],[.893,.365],[.891,.346],[.889,.302],[.884,.274],[.862,.215],[.853,.199],[.844,.190],[.833,.187],[.811,.190],[.801,.188],[.792,.181],[.774,.158],[.763,.153],[.744,.158]], tag: [.800, .5] }
];
/* door leaves on the gallery picture, clockwise from top left, as fractions of the frame */
window.Doors = [
  [[0.06698565, 0.29543039], [0.17165072, 0.29543039], [0.17165072, 0.79383634], [0.06698565, 0.79383634]],
  [[0.25777512, 0.29543039], [0.36363636, 0.29543039], [0.36363636, 0.79383634], [0.25777512, 0.79383634]],
  [[0.44677033, 0.29543039], [0.55741627, 0.29543039], [0.55741627, 0.79383634], [0.44677033, 0.79383634]],
  [[0.63755981, 0.29543039], [0.74461722, 0.29543039], [0.74461722, 0.79383634], [0.63755981, 0.79383634]],
  [[0.82954545, 0.29543039], [0.93361244, 0.29543039], [0.93361244, 0.79383634], [0.82954545, 0.79383634]]
];
