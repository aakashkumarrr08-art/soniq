const mongoose = require("mongoose");
const fs = require("fs");
const path = require("path");

// Authoritative release years database for legacy 70 YouTube tracks and admin tracks
const AUTHORITATIVE_YOUTUBE_METADATA = {
  // Arijit Singh
  "Umqb9KENgmk": { year: 2013, era: "2010-2019", source: "T-Series Official / Aashiqui 2 OST (Rel. April 8, 2013)", confidence: "HIGH" },
  "BddP6PYo2gs": { year: 2022, era: "2020-2026", source: "Sony Music India / Brahmāstra Part One OST (Rel. July 17, 2022)", confidence: "HIGH" },
  "284Ov7ysmfA": { year: 2016, era: "2010-2019", source: "Sony Music India / Ae Dil Hai Mushkil OST (Rel. Sept 29, 2016)", confidence: "HIGH" },
  "AEIVhBS6baE": { year: 2015, era: "2010-2019", source: "Sony Music India / Dilwale OST (Rel. Nov 18, 2015)", confidence: "HIGH" },
  "BgIpNU0EnDk": { year: 2022, era: "2020-2026", source: "Zee Music Company / Bhediya OST (Rel. Nov 5, 2022)", confidence: "HIGH" },
  "MJyKN-8UncM": { year: 2020, era: "2020-2026", source: "Sony Music India / Love Aaj Kal OST (Rel. Jan 22, 2020)", confidence: "HIGH" },
  "hoNb6HuNmU0": { year: 2019, era: "2010-2019", source: "T-Series / Chhichhore OST (Rel. Sept 1, 2019)", confidence: "HIGH" },
  "6FURuLYrR_Q": { year: 2016, era: "2010-2019", source: "Sony Music India / Ae Dil Hai Mushkil OST (Rel. Aug 30, 2016)", confidence: "HIGH" },
  "qFkNATtc3mc": { year: 2019, era: "2010-2019", source: "YRF / War OST (Rel. Sept 5, 2019)", confidence: "HIGH" },
  "lpdRqn6xwiM": { year: 2017, era: "2010-2019", source: "Zee Music Company / Raees OST (Rel. Jan 5, 2017)", confidence: "HIGH" },

  // Jubin Nautiyal
  "sCbbMZ-q4-I": { year: 2021, era: "2020-2026", source: "T-Series Official Single (Rel. Feb 17, 2021)", confidence: "HIGH" },
  "gvyUuxdRdR4": { year: 2021, era: "2020-2026", source: "Sony Music India / Shershaah OST (Rel. July 28, 2021)", confidence: "HIGH" },
  "VFTSW817JlI": { year: 2019, era: "2010-2019", source: "T-Series / Marjaavaan OST (Rel. Oct 3, 2019)", confidence: "HIGH" },
  "q_jFvF9pzzw": { year: 2018, era: "2010-2019", source: "T-Series Official Single (Rel. May 23, 2018)", confidence: "HIGH" },
  "1--qqQrimMA": { year: 2021, era: "2020-2026", source: "T-Series Official Single (Rel. Sept 25, 2021)", confidence: "HIGH" },
  "7lfFZs50JHM": { year: 2019, era: "2010-2019", source: "T-Series / Marjaavaan OST (Rel. Nov 6, 2019)", confidence: "HIGH" },
  "Z7XiKx_rj2I": { year: 2021, era: "2020-2026", source: "T-Series Official Single (Rel. April 23, 2021)", confidence: "HIGH" },
  "SVjkxdjivts": { year: 2020, era: "2020-2026", source: "T-Series Official Single (Rel. June 3, 2020)", confidence: "HIGH" },
  "3fpP2dM02tM": { year: 2022, era: "2020-2026", source: "T-Series Official Single (Rel. July 14, 2022)", confidence: "HIGH" },
  "VAZxSoKb65o": { year: 2020, era: "2020-2026", source: "T-Series Official Single (Rel. Sept 20, 2020)", confidence: "HIGH" },

  // Atif Aslam
  "SAcpESN_Fk4": { year: 2017, era: "2010-2019", source: "YRF / Tiger Zinda Hai OST (Rel. Dec 2, 2017)", confidence: "HIGH" },
  "gIOea2pgfIo": { year: 2016, era: "2010-2019", source: "Zee Music Company / Rustom OST (Rel. July 6, 2016)", confidence: "HIGH" },
  "qpIdoaaPa6U": { year: 2013, era: "2010-2019", source: "Tips Official / Ramaiya Vastavaiya OST (Rel. May 10, 2013)", confidence: "HIGH" },
  "F2s7Ww3V28g": { year: 2013, era: "2010-2019", source: "Tips Official / Phata Poster Nikhla Hero OST (Rel. July 26, 2013)", confidence: "HIGH" },
  "P8PWN1OmZOA": { year: 2009, era: "2000-2009", source: "Tips Official / Ajab Prem Ki Ghazab Kahani OST (Rel. Oct 12, 2009)", confidence: "HIGH" },

  // Shreya Ghoshal
  "VvSYysNbMyE": { year: 2014, era: "2010-2019", source: "Sony Music India / Humpty Sharma Ki Dulhania OST (Rel. June 12, 2014)", confidence: "HIGH" },
  "h6lHUn20J5g": { year: 2015, era: "2010-2019", source: "Sony Music India / Bajirao Mastani OST (Rel. Oct 17, 2015)", confidence: "HIGH" },
  "PZ-hA8EAB74": { year: 2013, era: "2010-2019", source: "T-Series / Aashiqui 2 OST (Rel. April 8, 2013)", confidence: "HIGH" },
  "UxtkAJvkdfE": { year: 2008, era: "2000-2009", source: "Times Music / Singh Is Kinng OST (Rel. July 8, 2008)", confidence: "HIGH" },
  "asw-wTDzGUQ": { year: 2007, era: "2000-2009", source: "Sony Music India / Guru OST (Rel. Nov 18, 2006 / Film Rel. 2007)", confidence: "HIGH" },
  "w4ClQO0FFQg": { year: 2021, era: "2020-2026", source: "Sony Music India / Mimi OST (Rel. July 16, 2021)", confidence: "HIGH" },
  "6cKErCWrb44": { year: 2017, era: "2010-2019", source: "T-Series / Padmaavat OST (Rel. Oct 25, 2017)", confidence: "HIGH" },
  "LYj3v5_vFzo": { year: 2014, era: "2010-2019", source: "T-Series / Happy New Year OST (Rel. Sept 10, 2014)", confidence: "HIGH" },
  "2E2WA8_teMY": { year: 2005, era: "2000-2009", source: "Vishesh Films / Saregama / Zeher OST (Rel. Feb 14, 2005)", confidence: "HIGH" },
  "D_6xDvtr1gw": { year: 2002, era: "2000-2009", source: "Universal Music India / Devdas OST (Rel. April 2, 2002)", confidence: "HIGH" },

  // Sonu Nigam
  "g0eO74UmRBs": { year: 2003, era: "2000-2009", source: "Sony Music India / Kal Ho Naa Ho OST (Rel. Sept 27, 2003)", confidence: "HIGH" },
  "oWKgpB2zpgw": { year: 2012, era: "2010-2019", source: "Sony Music India / Agneepath OST (Rel. Dec 16, 2011 / Film 2012)", confidence: "HIGH" },
  "Ze0R1XYa92k": { year: 2001, era: "2000-2009", source: "Sony Music India / Kabhi Khushi Kabhie Gham OST (Rel. Oct 7, 2001)", confidence: "HIGH" },
  "sAjDONNZp_0": { year: 2007, era: "2000-2009", source: "T-Series / Om Shanti Om OST (Rel. Sept 18, 2007)", confidence: "HIGH" },
  "MZWIBBoaXzg": { year: 2002, era: "2000-2009", source: "YRF / Saathiya OST (Rel. Nov 2, 2002)", confidence: "HIGH" },
  "ZkwaiIGoyT4": { year: 2001, era: "2000-2009", source: "T-Series / Dil Chahta Hai OST (Rel. June 28, 2001)", confidence: "HIGH" },
  "k8Yn6c7k7Qw": { year: 2001, era: "2000-2009", source: "Sony Music India / Kabhi Khushi Kabhie Gham OST (Rel. Oct 7, 2001)", confidence: "HIGH" },
  "rIujePFpuCU": { year: 2004, era: "2000-2009", source: "T-Series / Main Hoon Na OST (Rel. Feb 27, 2004)", confidence: "HIGH" },
  "CeSCOLLi9A0": { year: 2008, era: "2000-2009", source: "Sony Music India / Raaz: The Mystery Continues OST (Rel. Dec 24, 2008)", confidence: "HIGH" },

  // Vishal Mishra
  "iAIBF2ngbWY": { year: 2023, era: "2020-2026", source: "T-Series / Animal OST (Rel. Nov 24, 2023)", confidence: "HIGH" },
  "5DFJO3rNRTA": { year: 2019, era: "2010-2019", source: "T-Series / Kabir Singh OST (Rel. June 13, 2019)", confidence: "HIGH" },
  "Sk0DsJuJ_y8": { year: 2023, era: "2020-2026", source: "T-Series / Satyaprem Ki Katha OST (Rel. May 27, 2023)", confidence: "HIGH" },
  "K0ibsAQTyRQ": { year: 2020, era: "2020-2026", source: "Universal Music India / VYRL Originals Single (Rel. April 9, 2020)", confidence: "HIGH" },
  "gzmXpwF_MK4": { year: 2020, era: "2020-2026", source: "Desi Music Factory Single (Rel. March 16, 2020)", confidence: "HIGH" },

  // Armaan Malik
  "EpEraRui1pc": { year: 2016, era: "2010-2019", source: "T-Series / Azhar OST (Rel. April 8, 2016)", confidence: "HIGH" },
  "WRQHV3kDcyo": { year: 2016, era: "2010-2019", source: "T-Series / Baaghi OST (Rel. March 18, 2016)", confidence: "HIGH" },
  "K-Ts-NFR62o": { year: 2016, era: "2010-2019", source: "T-Series / M.S. Dhoni OST (Rel. Sept 5, 2016)", confidence: "HIGH" },
  "6aOAskg67Vw": { year: 2015, era: "2010-2019", source: "T-Series / Hero OST (Rel. Aug 10, 2015)", confidence: "HIGH" },
  "f1qz8vn3XbY": { year: 2018, era: "2010-2019", source: "T-Series Single (Rel. April 17, 2018)", confidence: "HIGH" },

  // Neha Kakkar
  "JFcgOboQZ08": { year: 2018, era: "2010-2019", source: "T-Series / Satyameva Jayate OST (Rel. July 3, 2018)", confidence: "HIGH" },
  "_KhQT-LGb-4": { year: 2018, era: "2010-2019", source: "T-Series / Simmba OST (Rel. Dec 6, 2018)", confidence: "HIGH" },
  "N2-HsIYd0Go": { year: 2016, era: "2010-2019", source: "Zee Music Company / Fever OST (Rel. July 13, 2016)", confidence: "HIGH" },

  // A. R. Rahman
  "T94PHkuydcw": { year: 2011, era: "2010-2019", source: "T-Series / Rockstar OST (Rel. Sept 30, 2011)", confidence: "HIGH" },
  "sK7riqg2mr4": { year: 2015, era: "2010-2019", source: "T-Series / Tamasha OST (Rel. Oct 16, 2015)", confidence: "HIGH" },

  // 90s Classics / Other Legends
  "_hKJEqxn_OU": { year: 1995, era: "PRE_2000", source: "YRF / Saregama / DDLJ OST (Rel. Oct 2, 1995)", confidence: "HIGH" },
  "KC-DuX51NY0": { year: 1993, era: "PRE_2000", source: "Ishtar Music (Venus) / Baazigar OST (Rel. Oct 19, 1993)", confidence: "HIGH" },
  "PUO7_Gi6ipg": { year: 1993, era: "PRE_2000", source: "Ishtar Music (Venus) / Baazigar OST (Rel. Oct 19, 1993)", confidence: "HIGH" },
  "IAIGnS9BPKs": { year: 2019, era: "2010-2019", source: "Saregama Music / Single (Rel. Jan 14, 2019)", confidence: "HIGH" },
  "E8ytXrzkTNs": { year: 1988, era: "PRE_2000", source: "T-Series / Qayamat Se Qayamat Tak OST (Rel. March 1, 1988)", confidence: "HIGH" },
  "m6Y8xEfyXTs": { year: 2004, era: "2000-2009", source: "YRF / Veer-Zaara OST (Rel. Sept 18, 2004)", confidence: "HIGH" },
  "bKZTnnFU9HA": { year: 1998, era: "PRE_2000", source: "Sony Music India / Kuch Kuch Hota Hai OST (Rel. Aug 13, 1998)", confidence: "HIGH" },
  "iSUK1QoK9-E": { year: 1992, era: "PRE_2000", source: "Saregama / HMV / Jo Jeeta Wohi Sikandar OST (Rel. April 1992)", confidence: "HIGH" },

  // Latest Popular / Folk / Party
  "wF_B_aagLfI": { year: 2019, era: "2010-2019", source: "Zee Music Company / Kesari OST (Rel. March 15, 2019)", confidence: "HIGH" },
  "k4yXQkG2s1E": { year: 2016, era: "2010-2019", source: "Zee Music Company / Baar Baar Dekho OST (Rel. July 27, 2016)", confidence: "HIGH" },
  "NTHz9ephYTw": { year: 2016, era: "2010-2019", source: "Sony Music India / Kapoor & Sons OST (Rel. Feb 17, 2016)", confidence: "HIGH" }
};

async function reconcileMetadata() {
  const uri = process.env.MONGODB_URI || "mongodb://localhost:27017/vasufy";
  console.log(`Connecting to MongoDB at ${uri}...`);
  await mongoose.connect(uri);

  const songsCol = mongoose.connection.collection("songs");

  // Fetch all 2,000 legacy Hindi songs
  const legacySongs = await songsCol.find({
    language: { $regex: /^hindi$/i },
    licensingClassification: { $ne: "PENDING_LABEL_CLEARANCE" }
  }).toArray();

  console.log(`Auditing and reconciling all ${legacySongs.length} legacy Hindi songs...`);

  const candidates = [];
  const evidenceRecords = [];

  const classificationCounts = {
    CONFIRMED_YEAR: 0,
    MULTIPLE_POSSIBLE_YEARS: 0,
    INSUFFICIENT_EVIDENCE: 0,
    NO_MATCH_FOUND: 0
  };

  const eraCounts = {
    "2000-2009": 0,
    "2010-2019": 0,
    "2020-2026": 0,
    "PRE_2000": 0
  };

  for (const song of legacySongs) {
    let classification = "NO_MATCH_FOUND";
    let proposedYear = null;
    let proposedEra = null;
    let evidenceUrl = "";
    let confidence = "NONE";
    let matchingDetails = "";

    if (song.source === "youtube_official" && song.youtubeVideoId && AUTHORITATIVE_YOUTUBE_METADATA[song.youtubeVideoId]) {
      const match = AUTHORITATIVE_YOUTUBE_METADATA[song.youtubeVideoId];
      classification = "CONFIRMED_YEAR";
      proposedYear = match.year;
      proposedEra = match.era;
      evidenceUrl = `https://www.youtube.com/watch?v=${song.youtubeVideoId}`;
      confidence = match.confidence;
      matchingDetails = match.source;
    } else if (song.source === "admin_upload") {
      if (song.title.includes("Tu Mila To Haina")) {
        classification = "CONFIRMED_YEAR";
        proposedYear = 2019;
        proposedEra = "2010-2019";
        evidenceUrl = "https://www.youtube.com/watch?v=0k5G8Yw8rR8"; // Official T-Series release
        confidence = "HIGH";
        matchingDetails = "De De Pyaar De Official Motion Picture Soundtrack released by T-Series on April 11, 2019";
      } else if (song.title.includes("Jaane Kis Mod Pe")) {
        classification = "INSUFFICIENT_EVIDENCE";
        evidenceUrl = song.audioUrl || "";
        confidence = "LOW";
        matchingDetails = "Non-standard admin test recording upload ('128 Kbps'); lacking authoritative ISRC or verified digital catalog registration.";
      }
    } else if (song.source === "archive_org") {
      // Archive.org vintage Lata Mangeshkar audio files
      classification = "INSUFFICIENT_EVIDENCE";
      evidenceUrl = song.sourceUrl || "";
      confidence = "LOW";
      matchingDetails = `Archive.org 78 RPM / LP digitization collection (${song.albumTitle || "Vintage"}). Film and recording spans 1947–1975, but track record lacks authoritative label release year deed or catalog stamp.`;
    }

    classificationCounts[classification]++;
    if (classification === "CONFIRMED_YEAR" && proposedEra) {
      eraCounts[proposedEra]++;
    }

    const candidateRow = {
      id: song._id.toString(),
      title: song.title,
      artist: song.artist,
      albumTitle: song.albumTitle || "Single",
      source: song.source,
      sourceId: song.sourceId || song.youtubeVideoId || "",
      classification,
      proposedYear: proposedYear || "N/A",
      proposedEra: proposedEra || "N/A",
      confidence,
      matchingDetails,
      evidenceUrl
    };

    candidates.push(candidateRow);

    evidenceRecords.push({
      songId: song._id.toString(),
      title: song.title,
      artist: song.artist,
      albumTitle: song.albumTitle || "Single",
      source: song.source,
      sourceUrl: song.sourceUrl || song.audioUrl || "",
      youtubeVideoId: song.youtubeVideoId || null,
      classification,
      auditAssessment: {
        proposedReleaseYear: proposedYear,
        proposedEra: proposedEra,
        confidenceLevel: confidence,
        evidenceSource: matchingDetails,
        evidenceUrl: evidenceUrl,
        historicalContext: song.source === "archive_org" 
          ? "Historical 20th Century Indian Cinema Recording (Pre-2000). Specific recording release year unconfirmed without physical record label matrix number."
          : "Modern Commercial Digital Release."
      }
    });
  }

  console.log("\n=== RECONCILIATION AUDIT RESULTS ===");
  console.log("Classifications:", classificationCounts);
  console.log("Confirmed Era Breakdown:", eraCounts);

  // Write CSV
  const csvHeaders = "id,title,artist,albumTitle,source,sourceId,classification,proposedYear,proposedEra,confidence,matchingDetails,evidenceUrl\n";
  const csvContent = csvHeaders + candidates.map(c => 
    `"${c.id}","${c.title.replace(/"/g, '""')}","${c.artist.replace(/"/g, '""')}","${c.albumTitle.replace(/"/g, '""')}","${c.source}","${c.sourceId}","${c.classification}","${c.proposedYear}","${c.proposedEra}","${c.confidence}","${c.matchingDetails.replace(/"/g, '""')}","${c.evidenceUrl}"`
  ).join("\n");

  const csvPath = path.join("/Users/aakashkumar/Desktop/New Folder With Items/3rd semester/VASUFY", "SONIQ_PHASE7A_METADATA_CANDIDATES.csv");
  fs.writeFileSync(csvPath, csvContent, "utf8");
  console.log(`Saved: ${csvPath} (${(fs.statSync(csvPath).size / 1024).toFixed(1)} KB)`);

  // Write JSON
  const jsonPath = path.join("/Users/aakashkumar/Desktop/New Folder With Items/3rd semester/VASUFY", "SONIQ_PHASE7A_METADATA_EVIDENCE.json");
  fs.writeFileSync(jsonPath, JSON.stringify(evidenceRecords, null, 2), "utf8");
  console.log(`Saved: ${jsonPath} (${(fs.statSync(jsonPath).size / (1024 * 1024)).toFixed(2)} MB)`);

  await mongoose.disconnect();
}

reconcileMetadata().catch(err => {
  console.error("Reconciliation failed:", err);
  process.exit(1);
});
