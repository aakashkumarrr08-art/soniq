import fs from "fs";
import axios from "axios";

const manifest = JSON.parse(fs.readFileSync("./phase6_batch_500_manifest.json", "utf-8"));

async function inspectAll() {
  console.log(`Inspecting live YouTube metadata for all ${manifest.length} records...`);
  
  const suspicious = [];
  const valid = [];
  const BATCH_SIZE = 25;

  for (let i = 0; i < manifest.length; i += BATCH_SIZE) {
    const chunk = manifest.slice(i, i + BATCH_SIZE);
    const promises = chunk.map(async (item, chunkIdx) => {
      const idx = i + chunkIdx + 1;
      try {
        const oembedUrl = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${item.youtubeVideoId}&format=json`;
        const res = await axios.get(oembedUrl, { timeout: 6000 });
        const ytTitle = res.data.title;
        const ytAuthor = res.data.author_name;

        // Check if title or author looks suspicious
        const lowerYt = ytTitle.toLowerCase();
        const lowerSong = item.title.toLowerCase();

        // Suspicious keywords: jukebox, full movie, trailer, dialogue, review, parody, scene
        const suspiciousWords = ["jukebox", "full movie", "trailer", "dialogue", "behind the scene", "audio jukebox"];
        const foundBadWord = suspiciousWords.find(w => lowerYt.includes(w));

        return {
          idx,
          id: item.id,
          title: item.title,
          claimedArtist: item.primaryArtist,
          album: item.albumTitle,
          year: item.releaseYear,
          era: item.era,
          channel: item.officialChannel,
          ytAuthor,
          youtubeVideoId: item.youtubeVideoId,
          ytTitle,
          isSuspicious: !!foundBadWord,
          suspiciousReason: foundBadWord ? `Contains '${foundBadWord}' in YouTube title` : null
        };
      } catch (err) {
        return {
          idx,
          id: item.id,
          title: item.title,
          claimedArtist: item.primaryArtist,
          album: item.albumTitle,
          year: item.releaseYear,
          era: item.era,
          channel: item.officialChannel,
          youtubeVideoId: item.youtubeVideoId,
          isSuspicious: true,
          suspiciousReason: `oEmbed fetch failed: ${err.message}`
        };
      }
    });

    const results = await Promise.all(promises);
    for (const r of results) {
      if (r.isSuspicious) {
        suspicious.push(r);
        console.warn(`[FLAGGED] #${r.idx} "${r.title}" (${r.youtubeVideoId}): ${r.suspiciousReason} | YT: "${r.ytTitle}"`);
      } else {
        valid.push(r);
      }
    }
    process.stdout.write(`Processed ${Math.min(i + BATCH_SIZE, manifest.length)} / ${manifest.length}\r`);
  }

  console.log(`\n\nInspection Complete!`);
  console.log(`Total Inspected: ${manifest.length}`);
  console.log(`Total Valid: ${valid.length}`);
  console.log(`Total Suspicious / Flagged: ${suspicious.length}`);

  fs.writeFileSync("./audit_all_500_results.json", JSON.stringify({ valid, suspicious }, null, 2), "utf-8");
  console.log("Results saved to ./audit_all_500_results.json");
}

inspectAll().catch(err => console.error("Fatal:", err));
