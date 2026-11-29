import axios from "axios";

async function testResolution() {
  const query = "Kaho Naa Pyaar Hai Kumar Sanu official";
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
  
  try {
    const res = await axios.get(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept-Language": "en-US,en;q=0.9"
      },
      timeout: 10000
    });
    
    const matches = [...res.data.matchAll(/"videoId":"([a-zA-Z0-9_-]{11})"/g)];
    const videoIds = [...new Set(matches.map(m => m[1]))];
    console.log("Found video IDs:", videoIds.slice(0, 5));
    
    for (const vid of videoIds.slice(0, 3)) {
      try {
        const oembedUrl = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${vid}&format=json`;
        const oembedRes = await axios.get(oembedUrl, { timeout: 5000 });
        console.log(`Video ${vid} -> Title: "${oembedRes.data.title}", Channel: "${oembedRes.data.author_name}"`);
        break;
      } catch (e) {
        console.log(`Video ${vid} oembed failed: ${e.message}`);
      }
    }
  } catch (err) {
    console.error("Test error:", err.message);
  }
}

testResolution();
