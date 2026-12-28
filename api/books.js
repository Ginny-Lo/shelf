const BOOKS = 'a27eaafa-e3a3-8380-a334-874092ce7e63';
const SESSIONS = '443eaafa-e3a3-8196-ae32-000b1cf4d715';

async function query(id) {
  let results = [], cursor;
  do {
    const r = await fetch(`https://api.notion.com/v1/data_sources/${id}/query`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.NOTION_TOKEN}`,
        'Notion-Version': '2025-09-03',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(cursor ? { start_cursor: cursor } : {}),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j.message);
    results = results.concat(j.results);
    cursor = j.has_more ? j.next_cursor : null;
  } while (cursor);
  return results;
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!process.env.SHELF_KEY || req.query.key !== process.env.SHELF_KEY)
    return res.status(401).json({ error: 'Wrong or missing key in the address.' });
  try {
    const [b, s] = await Promise.all([query(BOOKS), query(SESSIONS)]);
    res.json({
      books: b.map(({ properties: p, cover }) => {
        const f = p.Spine?.files?.[0];
        return {
          title: p.Title?.title.map(t => t.plain_text).join('') || 'Untitled',
          status: p.Status?.status?.name || '',
          total: p['Total pages']?.number || 0,
          page: p['Current page']?.number || 0,
          year: p['End Date']?.date?.start.slice(0, 4) || 'Now',
          cover: f?.file?.url || f?.external?.url || cover?.file?.url || cover?.external?.url || '',
        };
      }),
      days: s.map(({ properties: p }) => ({ date: p.Date?.date?.start || '', pages: p.Pages?.number || 0 })),
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};
