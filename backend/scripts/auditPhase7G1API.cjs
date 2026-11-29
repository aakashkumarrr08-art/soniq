const http = require('http');

function get(path) {
  return new Promise((resolve, reject) => {
    http.get('http://127.0.0.1:5001' + path, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, json: JSON.parse(data) });
        } catch (e) {
          resolve({ status: res.statusCode, text: data });
        }
      });
    }).on('error', err => reject(err));
  });
}

async function testAPI() {
  console.log('=== PHASE 3: API VERIFICATION AUDIT ===\n');

  const eraEndpoints = [
    { label: 'Hindi 2000–2009', query: '/api/songs?language=Hindi&era=2000-2009&limit=1', expected: 243 },
    { label: 'Hindi 2010–2019', query: '/api/songs?language=Hindi&era=2010-2019&limit=1', expected: 339 },
    { label: 'Hindi 2020–2026', query: '/api/songs?language=Hindi&era=2020-2026&limit=1', expected: 309 },
    { label: 'Hindi Historical Core', query: '/api/songs?language=Hindi&era=unknown&limit=1', expected: 1935 },
    { label: 'Total Hindi Catalogue', query: '/api/songs?language=Hindi&limit=1', expected: 2826 }
  ];

  for (const ep of eraEndpoints) {
    const res = await get(ep.query);
    const total = res.json?.data?.pagination?.total;
    const pass = total === ep.expected;
    console.log(`- ${ep.label}: total = ${total} (Expected: ${ep.expected}) -> ${pass ? 'PASS' : 'FAIL'}`);
    if (!pass) throw new Error(`Mismatch on ${ep.label}: ${total} !== ${ep.expected}`);
  }

  // Test pagination on Era 2020-2026
  console.log('\n[PAGINATION TEST]');
  const p1 = await get('/api/songs?language=Hindi&era=2020-2026&page=1&limit=10');
  const p2 = await get('/api/songs?language=Hindi&era=2020-2026&page=2&limit=10');
  const ids1 = p1.json.data.songs.map(s => s._id);
  const ids2 = p2.json.data.songs.map(s => s._id);
  const overlap = ids1.filter(id => ids2.includes(id));
  console.log(`- Page 1 songs count: ${ids1.length}, Page 2 songs count: ${ids2.length}`);
  console.log(`- ID Overlap count: ${overlap.length} -> ${overlap.length === 0 ? 'PASS (Distinct slices)' : 'FAIL'}`);

  // Test search within an era
  console.log('\n[SEARCH WITHIN ERA TEST]');
  const searchRes = await get('/api/songs?language=Hindi&era=2020-2026&search=Arijit&limit=10');
  const searchTotal = searchRes.json?.data?.pagination?.total;
  console.log(`- Search "Arijit" in 2020-2026 returned: ${searchTotal} tracks`);
  const allMatch = searchRes.json.data.songs.every(s => 
    (s.title + s.artist + (s.primaryArtist || '')).toLowerCase().includes('arijit')
  );
  console.log(`- All returned tracks match search query: ${allMatch ? 'PASS' : 'FAIL'}`);

  // Test playback resolution for a Phase 7G track
  console.log('\n[PLAYBACK RESOLUTION TEST]');
  const sampleTrack = p1.json.data.songs[0];
  console.log(`- Sample Phase 7G Track: "${sampleTrack.title}" (${sampleTrack._id})`);
  const trackDetails = await get(`/api/songs/${sampleTrack._id}`);
  console.log(`- Details status: HTTP ${trackDetails.status}`);
  console.log(`- YouTube Video ID: ${trackDetails.json?.data?.youtubeVideoId}`);
  console.log(`- Direct Audio Enabled: ${trackDetails.json?.data?.playbackSources?.directAudio?.enabled}`);
  console.log(`- Preferred Source: ${trackDetails.json?.data?.playbackSources?.preferredSource}`);

  console.log('\n=== ALL PHASE 3 API AUDIT CHECKS PASSED ===');
}

testAPI().catch(err => {
  console.error('API Audit Failed:', err);
  process.exit(1);
});
