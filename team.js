// Runs on the server, so it can read FPL data that a browser page can't.
module.exports = async (req, res) => {
  const id = String(req.query.id || '');
  if (!/^\d{1,10}$/.test(id)) return res.status(400).json({ error: 'Enter your FPL ID as a number.' });
  const get = async path => {
    const r = await fetch('https://fantasy.premierleague.com/api/' + path, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (!r.ok) throw r.status;
    return r.json();
  };
  try {
    const [entry, history, game] = await Promise.all([get(`entry/${id}/`), get(`entry/${id}/history/`), get('bootstrap-static/')]);
    const picks = entry.current_event ? (await get(`entry/${id}/event/${entry.current_event}/picks/`)).picks : [];
    res.setHeader('Cache-Control', 's-maxage=120');
    res.json({
      team: entry.name,
      gw: entry.current_event,
      weeks: history.current.map(w => ({
        gw: w.event,
        pts: w.points - w.event_transfers_cost,
        av: game.events.find(e => e.id === w.event)?.average_entry_score ?? null
      })),
      squad: picks.map(p => {
        const x = game.elements.find(e => e.id === p.element);
        return {
          name: x.web_name,
          club: game.teams.find(t => t.id === x.team).short_name,
          pos: ['', 'GKP', 'DEF', 'MID', 'FWD'][x.element_type] || '',
          price: x.now_cost / 10,
          role: p.is_captain ? 'captain' : p.is_vice_captain ? 'vice-captain' : '',
          bench: p.position > 11
        };
      })
    });
  } catch (e) {
    res.status(e === 404 ? 404 : 502).json({ error: e === 404 ? 'FPL found no team with that ID.' : 'FPL did not answer. Try again shortly.' });
  }
};
