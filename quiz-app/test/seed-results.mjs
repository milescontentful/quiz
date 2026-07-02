/**
 * Seeds quizResult entries for all 6 quizzes and links them back to
 * the result nodes in each quiz's flow field.
 * Run: node test/seed-results.mjs
 */
const CMA_TOKEN = process.env.CMA_TOKEN;
const SPACE_ID = 'qytp95jwpg2e';
const ENV_ID = 'master';
const BASE = `https://api.contentful.com/spaces/${SPACE_ID}/environments/${ENV_ID}`;
const H = { Authorization: `Bearer ${CMA_TOKEN}`, 'Content-Type': 'application/json' };

if (!CMA_TOKEN) { console.error('Set CMA_TOKEN'); process.exit(1); }

const cma = {
  get: async (path) => { const r = await fetch(`${BASE}${path}`, { headers: H }); return r.json(); },
  createEntry: async (ctId, body) => {
    const r = await fetch(`${BASE}/entries`, {
      method: 'POST',
      headers: { ...H, 'X-Contentful-Content-Type': ctId },
      body: JSON.stringify(body),
    });
    const json = await r.json();
    if (!r.ok) { console.error('  create error:', JSON.stringify(json).slice(0, 300)); }
    return json;
  },
  put: async (path, body, version) => {
    const r = await fetch(`${BASE}${path}`, { method: 'PUT', headers: { ...H, 'X-Contentful-Version': String(version) }, body: JSON.stringify(body) });
    return r.json();
  },
  publish: async (path, version) => {
    const r = await fetch(`${BASE}${path}/published`, { method: 'PUT', headers: { ...H, 'X-Contentful-Version': String(version) } });
    return r.json();
  },
};

// Result definitions per quiz slug
// matchLabel regexes match against the exact result node labels from the flow
const RESULTS = {
  'find-your-solar-solution': [
    { matchLabel: /Basic Package/i, title: 'Solar Starter Pack', icon: '🌱', badge: 'Entry Level', description: 'Perfect for smaller homes. Our 4kW system covers your core energy needs and starts paying back in under 6 years. Includes monitoring app and 25-year panel warranty.', ctaLabel: 'Get a free quote', ctaUrl: '/solar/starter' },
    { matchLabel: /Standard Package/i, title: 'Solar Standard System', icon: '⚡', badge: 'Most Popular', description: 'Our best-selling 7kW system for mid-size homes. Covers 80–90% of typical household usage with optional battery add-on. Installed in one day.', ctaLabel: 'See pricing', ctaUrl: '/solar/standard' },
    { matchLabel: /Premium Package/i, title: 'Solar Premium Suite', icon: '🚀', badge: 'Best Value', description: 'Full 12kW system with integrated battery storage. Designed for large homes and EV owners. Zero grid dependency on sunny days, complete backup overnight.', ctaLabel: 'Talk to an expert', ctaUrl: '/solar/premium' },
  ],
  'welcome-to-cleangrid': [
    { matchLabel: /Eco Optimizer/i, title: 'The Eco Optimizer', icon: '🌱', badge: 'Sustainability First', description: 'You lead with values, not just bills. Your CleanGrid profile is set to prioritise renewable scheduling, carbon tracking, and green energy sourcing. We\'ll help you go further faster.', ctaLabel: 'View your green dashboard', ctaUrl: '/dashboard/eco' },
    { matchLabel: /Savvy Saver/i, title: 'The Savvy Saver', icon: '💰', badge: 'Cost Optimiser', description: 'You\'re smart with energy and smarter with money. CleanGrid will focus on off-peak shifting, cost alerts, and appliance scheduling to keep your bill as low as possible.', ctaLabel: 'Activate cost mode', ctaUrl: '/dashboard/savings' },
    { matchLabel: /Power User/i, title: 'The Power User', icon: '🤖', badge: 'Full Automation', description: 'You want it all — and we can deliver. Smart routines, EV charging schedules, full home intelligence, and a dashboard that runs itself. Welcome to the future of energy.', ctaLabel: 'Enable smart mode', ctaUrl: '/dashboard/auto' },
  ],
  'business-net-zero-readiness': [
    { matchLabel: /Strategic Growth/i, title: 'Strong Fit for Enterprise', icon: '🌱', badge: 'Priority Lead', description: 'Your profile — high energy spend, multiple facilities, exploring solutions — is an excellent fit for phased deployment and ROI modelling. Our team will map a net zero roadmap for your sector.', ctaLabel: 'Book a strategy session', ctaUrl: '/enterprise/strategy' },
    { matchLabel: /Priority Prospect/i, title: 'Ready to Accelerate', icon: '📈', badge: 'Active Buyer', description: 'Mid-to-high spend, active planning timeline, and decision authority — you\'re in the sweet spot. Let\'s run a live demo of the platform against your actual facility data.', ctaLabel: 'Request a demo', ctaUrl: '/enterprise/demo' },
    { matchLabel: /Future Pipeline/i, title: 'Start Building the Case', icon: '🔭', badge: 'Future Pipeline', description: 'Lower current spend or an extended timeline means now is the time to educate and benchmark. We\'ll send you an industry report and check back in when your timeline moves.', ctaLabel: 'Get the industry report', ctaUrl: '/enterprise/report' },
  ],
  'home-energy-efficiency-audit': [
    { matchLabel: /Energy Rookie/i, title: 'Your Biggest Wins Are Ahead', icon: '🔧', badge: 'Grade: C', description: 'This is where the biggest gains live. Start with air-sealing and insulating your attic (up to 20% savings), replacing your oldest appliances, and switching every bulb to LED today.', ctaLabel: 'See your improvement plan', ctaUrl: '/audit/plan' },
    { matchLabel: /Power Improver/i, title: 'Solid Foundation, Room to Grow', icon: '⚡', badge: 'Grade: B', description: 'You\'re above average and saving real money. Adding insulation to unfinished spaces and upgrading remaining appliances to ENERGY STAR® would push you to the top tier.', ctaLabel: 'Get upgrade quotes', ctaUrl: '/audit/upgrades' },
    { matchLabel: /Energy Ace/i, title: 'Your Home Is a Lean Machine', icon: '🏆', badge: 'Grade: A', description: 'Outstanding. Your home is in the top 15% for efficiency. The only meaningful next step is solar — at your efficiency level, a 5kW system achieves payback in under 5 years.', ctaLabel: 'Explore solar options', ctaUrl: '/solar' },
  ],
  'ev-charging-cost-estimator': [
    { matchLabel: /Efficient & Economical/i, title: 'You\'re in the Sweet Spot', icon: '💚', badge: 'Low Cost', description: 'A compact EV with light daily driving at a low electricity rate puts your estimated monthly charging cost at roughly $8–$13. Clean energy at an almost unbeatable price.', ctaLabel: 'Set up smart charging', ctaUrl: '/ev/smart-charge' },
    { matchLabel: /Balanced & Predictable/i, title: 'The Most Common EV Profile', icon: '⚡', badge: 'Average Cost', description: 'Driving ~45 miles/day in a mid-size EV at the national average rate lands you at approximately $72/month — still far below typical gas costs. A Level 2 charger could cut charge time by 60%.', ctaLabel: 'Explore Level 2 chargers', ctaUrl: '/ev/level2' },
    { matchLabel: /Power User, Power Bill/i, title: 'Optimise Your Charging Costs', icon: '🔋', badge: 'High Usage', description: 'High mileage, large vehicle, premium rate — your home charging could reach $175–$200+/month. Pairing with solar and a home battery could offset 70–80% of that cost year-round.', ctaLabel: 'Get a solar + battery quote', ctaUrl: '/solar/battery' },
  ],
  'renewable-energy-personality': [
    { matchLabel: /Solar Dreamer/i, title: 'Solar Dreamer', icon: '☀️', badge: 'Your Energy Type', description: 'You see the sun as the ultimate power source — and you\'re right. Solar Dreamers are optimistic, long-term thinkers who invest in clean energy because it just makes sense. Your next move: go solar.', ctaLabel: 'Find your solar system', ctaUrl: '/solar' },
    { matchLabel: /Wind Warrior/i, title: 'Wind Warrior', icon: '🌬️', badge: 'Your Energy Type', description: 'You believe change comes from action, not increments. Wind Warriors push boundaries and advocate loudly. You\'re the reason renewable energy is winning. Channel that energy into community solar.', ctaLabel: 'Join a community project', ctaUrl: '/community' },
    { matchLabel: /Grid Guardian/i, title: 'Grid Guardian', icon: '⚡', badge: 'Your Energy Type', description: 'The grid needs people like you. Grid Guardians understand that resilience and reliability are the unsexy backbone of the energy transition. Smart home batteries are your power move.', ctaLabel: 'Explore home batteries', ctaUrl: '/batteries' },
    { matchLabel: /Efficiency Nerd/i, title: 'Efficiency Nerd', icon: '🔋', badge: 'Your Energy Type', description: 'You\'ve read the IPCC report. Twice. Efficiency Nerds optimise everything — and their homes show it. You\'ll love our energy monitoring dashboard. Let\'s get granular.', ctaLabel: 'Try the dashboard', ctaUrl: '/dashboard' },
  ],
};

async function createResult(slug, r) {
  const entry = await cma.createEntry('6q7KPAIsAj05pfopPEs8JK', {
    fields: {
      title: { 'en-US': r.title },
      description: { 'en-US': r.description },
      ctaLabel: { 'en-US': r.ctaLabel },
      ctaUrl: { 'en-US': r.ctaUrl },
      badge: { 'en-US': r.badge },
      icon: { 'en-US': r.icon },
    },
  });
  if (entry.sys?.id) {
    await cma.publish(`/entries/${entry.sys.id}`, entry.sys.version);
    console.log(`  ✓ result: "${r.title}" → ${entry.sys.id}`);
  } else {
    console.error('  ❌ failed to create result:', JSON.stringify(entry).slice(0, 200));
  }
  return entry;
}

async function linkResultsToFlow(quizEntry, resultEntries, slugKey) {
  const flow = quizEntry.fields?.flow?.['en-US'];
  if (!flow) return;

  const defs = RESULTS[slugKey];
  const resultNodes = flow.nodes.filter(n => n.type === 'result');

  let matched = 0;
  for (const node of resultNodes) {
    const def = defs.find(d => d.matchLabel.test(node.label));
    const resultEntry = def ? resultEntries.find(e => e.fields?.title?.['en-US'] === def.title) : null;
    if (resultEntry?.sys?.id) {
      node.resultEntry = { sys: { type: 'Link', linkType: 'Entry', id: resultEntry.sys.id } };
      matched++;
    }
  }

  console.log(`  linked ${matched}/${resultNodes.length} result nodes`);

  const updated = await cma.put(
    `/entries/${quizEntry.sys.id}`,
    { ...quizEntry, fields: { ...quizEntry.fields, flow: { 'en-US': flow } } },
    quizEntry.sys.version
  );
  if (updated.sys?.id) {
    await cma.publish(`/entries/${updated.sys.id}`, updated.sys.version);
    console.log(`  ✓ quiz re-published`);
  }
  return updated;
}

async function main() {
  console.log('🌱 Seeding result pages + linking to quiz flows...\n');

  const quizzesResp = await cma.get('/entries?content_type=quiz&limit=50');
  const quizzes = quizzesResp.items.filter(e => e.fields?.flow?.['en-US']);

  for (const quiz of quizzes) {
    const slug = quiz.fields?.slug?.['en-US'];
    if (!RESULTS[slug]) {
      console.log(`⏭  No results defined for "${slug}" — skipping`);
      continue;
    }

    console.log(`\n📝 ${quiz.fields?.name?.['en-US']} [${slug}]`);
    const defs = RESULTS[slug];
    const resultEntries = [];

    for (const def of defs) {
      const entry = await createResult(slug, def);
      if (entry.sys?.id) resultEntries.push(entry);
      await new Promise(r => setTimeout(r, 300));
    }

    await linkResultsToFlow(quiz, resultEntries, slug);
  }

  console.log('\n🎉 All result pages seeded and linked!');
}

main().catch(console.error);
