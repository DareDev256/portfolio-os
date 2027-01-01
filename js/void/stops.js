/* What there is to see on the other side, in the order Rogue goes. Every line is one the rest of the site already says and has checked. */
const film = (name) => ({ file: `/assets/gate/work/wall-${name}` });

export const STOPS = [
    { id: 'nin', kind: 'seat', film: film('nin'), title: 'Nin Online', says: ['Creative direction and films for the ninja MMORPG.'], links: [['Play Nin Online', 'https://www.ninonline.com']] },
    { id: 'gold', kind: 'gold', title: 'Dope Boy went Gold', says: ['Casper TNG’s single is certified Gold in Canada. I directed the video.'], links: [['Watch the video', 'https://www.youtube.com/watch?v=E7ZStZMn-ac']] },
    { id: 'films', kind: 'screen', film: film('films'), title: 'Music videos', says: ['Since 2012. Every shot on this screen is from a video I directed.'], links: [['Watch the reel', '/monitor#reel']] },
    { id: 'bib', kind: 'screen', film: film('bib'), title: 'Bodies In Boxes', says: ['A game I built with AI agents for a Savv4x song. His video plays on top, and the song is the level.'], links: [['Play it', 'https://savv4x.com/play?ref=portfolio']] },
    { id: 'roads', kind: 'screen', film: film('roads'), title: 'Many Roads', says: ['My own game. You fight as a duo on a grid, in real Toronto.'], links: [['Play the alpha', 'https://playmanyroads.com']] },
    { id: 'hacks', kind: 'bots', film: film('onelesson'), title: 'Hackathons', says: ['One Lesson was a finalist among 98 projects at the MongoDB hackathon in Toronto.', 'Also built against the clock: Take Me To Your Appointment, Real One, Bars on the Wall, Ugly Commit Sweater.'], links: [['See One Lesson', 'https://onelesson.jamesdare.com']] },
];
/** Nobody is told about this one. It is behind the dark screen that drifts past. */
export const SECRET = { id: 'back', kind: 'back', title: 'You found the back room', says: ['Two tools I wrote so that an AI can cut video with me. Both are open source.'], links: [['TermCut Pro', 'https://github.com/DareDev256/terminal-video-editor'], ['Final Cut Pro MCP server', 'https://github.com/DareDev256/fcp-mcp-server']] };
