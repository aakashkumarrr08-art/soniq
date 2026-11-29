const axios = require("axios");

async function test(query) {
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
  const res = await axios.get(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      "Accept-Language": "en-US,en;q=0.9"
    },
    timeout: 10000
  });

  const matches = [...res.data.matchAll(/"videoId":"([a-zA-Z0-9_-]{11})"/g)];
  const videoIds = matches.map(m => m[1]);
  console.log(`Found ${videoIds.length} video IDs for query: "${query}"`);
  console.log("Top 5 IDs:", videoIds.slice(0, 5));

  if (videoIds.length > 0) {
    const oembedUrl = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoIds[0]}&format=json`;
    const oembedRes = await axios.get(oembedUrl);
    console.log("oEmbed Top Result:", {
      title: oembedRes.data.title,
      author: oembedRes.data.author_name
    });
  }
}

test("Chhalka Chhalka Re Saathiya Vivek Oberoi Rani Mukerji YRF").catch(console.error);
