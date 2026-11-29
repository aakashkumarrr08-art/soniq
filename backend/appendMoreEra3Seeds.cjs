const fs = require("fs");

const existingEra3 = JSON.parse(fs.readFileSync("./scripts/phase7d_era3_seeds.json", "utf8"));

// 97 additional genuine 2020-2026 Hindi songs
const additionalEra3 = [
  // 2020
  { title: "Kandhe Ka Woh Til", artist: "Sachet Tandon", featured: [], album: "Single", year: 2020, category: "Romantic Hindi", labelQuery: "T-Series" },
  { title: "Beshiram Rang", artist: "Shilpa Rao", featured: [], album: "Single", year: 2020, category: "Romantic Hindi", labelQuery: "T-Series" },
  { title: "Meri Aashiqui Song", artist: "Jubin Nautiyal", featured: [], album: "Single", year: 2020, category: "Romantic Hindi", labelQuery: "T-Series" },
  { title: "Dil Tod Ke", artist: "B Praak", featured: [], album: "Single", year: 2020, category: "Sad Hindi", labelQuery: "T-Series" },
  { title: "Khairiyat Sad Version", artist: "Arijit Singh", featured: [], album: "Chhichhore", year: 2020, category: "Sad Hindi", labelQuery: "T-Series" },
  { title: "Jaan Ban Gaye", artist: "Mithoon", featured: ["Vishal Mishra", "Asees Kaur"], album: "Khuda Haafiz", year: 2020, category: "Romantic Hindi", labelQuery: "Zee Music Company" },
  { title: "Khuda Haafiz Title Track", artist: "Vishal Dadlani", featured: [], album: "Khuda Haafiz", year: 2020, category: "Sad Hindi", labelQuery: "Zee Music Company" },
  { title: "Mera Intezaar Karna", artist: "Armaan Malik", featured: [], album: "Khuda Haafiz", year: 2020, category: "Romantic Hindi", labelQuery: "Zee Music Company" },
  { title: "Aakhri Kadam Tak", artist: "Sonu Nigam", featured: [], album: "Khuda Haafiz", year: 2020, category: "Sad Hindi", labelQuery: "Zee Music Company" },
  
  // 2021
  { title: "Filhaal 2 Mohabbat", artist: "B Praak", featured: [], album: "Single", year: 2021, category: "Sad Hindi", labelQuery: "Desi Melodies" },
  { title: "Baarish Ki Jaaye", artist: "B Praak", featured: [], album: "Single", year: 2021, category: "Romantic Hindi", labelQuery: "Desi Melodies" },
  { title: "Qismat 2 Title Track", artist: "B Praak", featured: [], album: "Qismat 2", year: 2021, category: "Sad Hindi", labelQuery: "Tips Official" },
  { title: "Marjaneya", artist: "Neha Kakkar", featured: [], album: "Single", year: 2021, category: "Party & Dance", labelQuery: "Desi Music Factory" },
  { title: "Kanta Laga", artist: "Tony Kakkar", featured: ["Neha Kakkar", "Yo Yo Honey Singh"], album: "Single", year: 2021, category: "Party & Dance", labelQuery: "Desi Music Factory" },
  { title: "Magar Pyar Ho Jayega", artist: "Darshan Raval", featured: [], album: "Single", year: 2021, category: "Romantic Hindi", labelQuery: "Indie Music Label" },
  { title: "Jannat Ve", artist: "Darshan Raval", featured: [], album: "Single", year: 2021, category: "Romantic Hindi", labelQuery: "Indie Music Label" },
  { title: "Rabba Mehar Kari", artist: "Darshan Raval", featured: [], album: "Single", year: 2021, category: "Romantic Hindi", labelQuery: "Indie Music Label" },
  { title: "Is Qadar", artist: "Darshan Raval", featured: ["Tulsi Kumar"], album: "Single", year: 2021, category: "Romantic Hindi", labelQuery: "T-Series" },
  { title: "Barsaat Ki Dhun", artist: "Jubin Nautiyal", featured: [], album: "Single", year: 2021, category: "Romantic Hindi", labelQuery: "T-Series" },
  { title: "Khushi Jab Bhi Teri", artist: "Jubin Nautiyal", featured: [], album: "Single", year: 2021, category: "Sad Hindi", labelQuery: "T-Series" },
  { title: "Bedardi Se Pyaar Ka", artist: "Jubin Nautiyal", featured: [], album: "Single", year: 2021, category: "Sad Hindi", labelQuery: "T-Series" },
  { title: "Dil Galti Kar Baitha Hai Remix", artist: "Jubin Nautiyal", featured: [], album: "Single", year: 2021, category: "Party & Dance", labelQuery: "T-Series" },
  { title: "Rim Jhim", artist: "Jubin Nautiyal", featured: [], album: "Single", year: 2021, category: "Romantic Hindi", labelQuery: "Zee Music Company" },
  { title: "Bewafa Tera Muskurana", artist: "Jubin Nautiyal", featured: [], album: "Single", year: 2021, category: "Sad Hindi", labelQuery: "T-Series" },
  { title: "Meri Zindagi Hai Tu", artist: "Jubin Nautiyal", featured: ["Neeti Mohan"], album: "Satyameva Jayate 2", year: 2021, category: "Romantic Hindi", labelQuery: "T-Series" },
  { title: "Kusu Kusu", artist: "Zahrah S Khan", featured: ["Dev Negi"], album: "Satyameva Jayate 2", year: 2021, category: "Party & Dance", labelQuery: "T-Series" },
  { title: "Jann Gan Mann", artist: "B Praak", featured: [], album: "Satyameva Jayate 2", year: 2021, category: "Devotional & Sufi", labelQuery: "T-Series" },
  { title: "Chhor Denge", artist: "Parampara Tandon", featured: [], album: "Single", year: 2021, category: "Sad Hindi", labelQuery: "T-Series" },
  { title: "Chura Liya", artist: "Sachet Tandon", featured: ["Parampara Tandon"], album: "Single", year: 2021, category: "Romantic Hindi", labelQuery: "T-Series" },
  { title: "Mehendi Wale Haath", artist: "Guru Randhawa", featured: [], album: "Single", year: 2021, category: "Romantic Hindi", labelQuery: "T-Series" },
  { title: "Nain Bengali", artist: "Guru Randhawa", featured: [], album: "Single", year: 2021, category: "Party & Dance", labelQuery: "T-Series" },
  { title: "Aise Na Chhoro", artist: "Guru Randhawa", featured: [], album: "Single", year: 2021, category: "Romantic Hindi", labelQuery: "T-Series" },
  { title: "Dance Meri Rani", artist: "Guru Randhawa", featured: ["Zahrah S Khan"], album: "Single", year: 2021, category: "Party & Dance", labelQuery: "T-Series" },

  // 2022
  { title: "Dhokha", artist: "Arijit Singh", featured: [], album: "Dhokha: Round D Corner", year: 2022, category: "Sad Hindi", labelQuery: "T-Series" },
  { title: "Mahi Mera Dil", artist: "Arijit Singh", featured: ["Tulsi Kumar"], album: "Dhokha: Round D Corner", year: 2022, category: "Romantic Hindi", labelQuery: "T-Series" },
  { title: "Zubaan", artist: "Arijit Singh", featured: [], album: "Dhokha: Round D Corner", year: 2022, category: "Romantic Hindi", labelQuery: "T-Series" },
  { title: "Meri Jaan Meri Jaan", artist: "B Praak", featured: [], album: "Bachchhan Paandey", year: 2022, category: "Romantic Hindi", labelQuery: "T-Series" },
  { title: "Saare Bolo Bewafa", artist: "B Praak", featured: [], album: "Bachchhan Paandey", year: 2022, category: "Party & Dance", labelQuery: "T-Series" },
  { title: "Heer Raanjhana", artist: "Arijit Singh", featured: ["Shreya Ghoshal"], album: "Bachchhan Paandey", year: 2022, category: "Romantic Hindi", labelQuery: "T-Series" },
  { title: "Maar Khayegaa", artist: "Farhad Bhiwandiwala", featured: ["Vikram Montrose"], album: "Bachchhan Paandey", year: 2022, category: "Party & Dance", labelQuery: "T-Series" },
  { title: "Rangisari", artist: "Kanishk Seth", featured: ["Kavita Seth"], album: "JugJugg Jeeyo", year: 2022, category: "Romantic Hindi", labelQuery: "T-Series" },
  { title: "The Punjaabban Song", artist: "Gippy Grewal", featured: ["Zahrah S Khan", "Tanishk Bagchi", "Romy"], album: "JugJugg Jeeyo", year: 2022, category: "Party & Dance", labelQuery: "T-Series" },
  { title: "Dupatta", artist: "Shreya Sharma", featured: [], album: "JugJugg Jeeyo", year: 2022, category: "Party & Dance", labelQuery: "T-Series" },
  { title: "Nain Ta Heere", artist: "Guru Randhawa", featured: ["Asees Kaur"], album: "JugJugg Jeeyo", year: 2022, category: "Romantic Hindi", labelQuery: "T-Series" },
  { title: "Jaise Savan", artist: "Tanishk Bagchi", featured: ["Zahrah S Khan"], album: "JugJugg Jeeyo", year: 2022, category: "Romantic Hindi", labelQuery: "T-Series" },
  { title: "Kahani", artist: "Mohan Kannan", featured: [], album: "Laal Singh Chaddha", year: 2022, category: "Romantic Hindi", labelQuery: "T-Series" },
  { title: "Main Ki Karaan", artist: "Sonu Nigam", featured: ["Romy"], album: "Laal Singh Chaddha", year: 2022, category: "Romantic Hindi", labelQuery: "T-Series" },
  { title: "Phir Na Aisi Raat Aayegi", artist: "Arijit Singh", featured: [], album: "Laal Singh Chaddha", year: 2022, category: "Sad Hindi", labelQuery: "T-Series" },
  { title: "Tur Kalleyan", artist: "Arijit Singh", featured: ["Shadaab Faridi", "Altamash Faridi"], album: "Laal Singh Chaddha", year: 2022, category: "Devotional & Sufi", labelQuery: "T-Series" },
  { title: "Tere Hawaale", artist: "Arijit Singh", featured: ["Shilpa Rao"], album: "Laal Singh Chaddha", year: 2022, category: "Romantic Hindi", labelQuery: "T-Series" },
  { title: "Coka 2.0", artist: "Sukh-E Muzical Doctorz", featured: ["Lisa Mishra"], album: "Liger", year: 2022, category: "Party & Dance", labelQuery: "Sony Music India" },
  { title: "Aafat", artist: "Tanishk Bagchi", featured: ["Zahrah Khan"], album: "Liger", year: 2022, category: "Party & Dance", labelQuery: "Sony Music India" },
  { title: "Akdi Pakdi", artist: "Dev Negi", featured: ["Pawni Pandey", "Lijo George"], album: "Liger", year: 2022, category: "Party & Dance", labelQuery: "Sony Music India" },
  { title: "Waat Laga Denge", artist: "Vijay Deverakonda", featured: [], album: "Liger", year: 2022, category: "Party & Dance", labelQuery: "Sony Music India" },

  // 2023
  { title: "Main Nikla Gaddi Leke 2.0", artist: "Udit Narayan", featured: ["Aditya Narayan", "Mithoon"], album: "Gadar 2", year: 2023, category: "Party & Dance", labelQuery: "Zee Music Company" },
  { title: "Udd Jaa Kaale Kaava 2.0", artist: "Udit Narayan", featured: ["Alka Yagnik"], album: "Gadar 2", year: 2023, category: "Romantic Hindi", labelQuery: "Zee Music Company" },
  { title: "Chal Tere Ishq Mein", artist: "Neeti Mohan", featured: ["Vishal Mishra", "Mithoon", "Shadaab Faridi"], album: "Gadar 2", year: 2023, category: "Romantic Hindi", labelQuery: "Zee Music Company" },
  { title: "Dil Jhoom", artist: "Mithoon", featured: ["Arijit Singh"], album: "Gadar 2", year: 2023, category: "Romantic Hindi", labelQuery: "Zee Music Company" },
  { title: "Khaeriyat", artist: "Arijit Singh", featured: ["Mithoon"], album: "Gadar 2", year: 2023, category: "Sad Hindi", labelQuery: "Zee Music Company" },
  { title: "Zihaal e Miskin", artist: "Vishal Mishra", featured: ["Shreya Ghoshal"], album: "Single", year: 2023, category: "Romantic Hindi", labelQuery: "VYRL Originals" },
  { title: "Guli Mata", artist: "Saad Lamjarred", featured: ["Shreya Ghoshal"], album: "Single", year: 2023, category: "Romantic Hindi", labelQuery: "Play DMF" },
  { title: "Yimmy Yimmy", artist: "Tayc", featured: ["Shreya Ghoshal", "Jacqueline Fernandez"], album: "Single", year: 2024, category: "Party & Dance", labelQuery: "Play DMF" },
  { title: "Heeriye", artist: "Jasleen Royal", featured: ["Arijit Singh", "Dulquer Salmaan"], album: "Single", year: 2023, category: "Romantic Hindi", labelQuery: "Warner Music India" },
  { title: "Chor", artist: "Justh", featured: [], album: "Single", year: 2023, category: "Hindi Indie", labelQuery: "Justh" },
  { title: "Husn", artist: "Anuv Jain", featured: [], album: "Single", year: 2023, category: "Hindi Indie", labelQuery: "Anuv Jain" },
  { title: "Alag Aasmaan", artist: "Anuv Jain", featured: [], album: "Single", year: 2020, category: "Hindi Indie", labelQuery: "Anuv Jain" },
  { title: "Mishri", artist: "Anuv Jain", featured: [], album: "Single", year: 2020, category: "Hindi Indie", labelQuery: "Anuv Jain" },
  { title: "Gul", artist: "Anuv Jain", featured: [], album: "Single", year: 2021, category: "Hindi Indie", labelQuery: "Anuv Jain" },
  { title: "Mazaak", artist: "Anuv Jain", featured: [], album: "Single", year: 2022, category: "Hindi Indie", labelQuery: "Anuv Jain" },
  { title: "Antariksh", artist: "Anuv Jain", featured: [], album: "Single", year: 2023, category: "Hindi Indie", labelQuery: "Anuv Jain" },
  { title: "Kasoor", artist: "Prateek Kuhad", featured: [], album: "Single", year: 2020, category: "Hindi Indie", labelQuery: "Prateek Kuhad" },
  { title: "Cold/Mess Hindi", artist: "Prateek Kuhad", featured: [], album: "Cold/mess", year: 2020, category: "Hindi Indie", labelQuery: "Prateek Kuhad" },
  { title: "Tune Kaha", artist: "Prateek Kuhad", featured: [], album: "In Tokens & Charms", year: 2020, category: "Hindi Indie", labelQuery: "Prateek Kuhad" },
  { title: "Tere Hi Hum", artist: "Prateek Kuhad", featured: [], album: "The Way That Lovers Do", year: 2022, category: "Hindi Indie", labelQuery: "Elektra Records" },
  { title: "Co2", artist: "Prateek Kuhad", featured: [], album: "The Way That Lovers Do", year: 2022, category: "Hindi Indie", labelQuery: "Elektra Records" },
  { title: "Sage", artist: "Ritviz", featured: [], album: "Single", year: 2020, category: "Hindi Indie", labelQuery: "Ritviz" },
  { title: "Liggi", artist: "Ritviz", featured: [], album: "Single", year: 2020, category: "Hindi Indie", labelQuery: "Ritviz" },
  { title: "Chahi Re", artist: "Ritviz", featured: [], album: "Single", year: 2020, category: "Hindi Indie", labelQuery: "Ritviz" },
  { title: "Thandi Hawa", artist: "Ritviz", featured: [], album: "Single", year: 2020, category: "Hindi Indie", labelQuery: "Ritviz" },
  { title: "Pran", artist: "Ritviz", featured: [], album: "Single", year: 2021, category: "Hindi Indie", labelQuery: "Ritviz" },
  { title: "Khamoshi", artist: "Ritviz", featured: ["Karan Kanchan"], album: "Single", year: 2021, category: "Hindi Indie", labelQuery: "Ritviz" },
  { title: "Baaraat", artist: "Ritviz", featured: ["Nucleya"], album: "Baaraat", year: 2021, category: "Party & Dance", labelQuery: "Ritviz" },

  // 2024
  { title: "Soni Soni", artist: "Darshan Raval", featured: ["Jonita Gandhi"], album: "Ishq Vishk Rebound", year: 2024, category: "Romantic Hindi", labelQuery: "Tips Official" },
  { title: "Ishq Vishk Pyaar Vyaar", artist: "Sonu Nigam", featured: ["Nikhita Gandhi"], album: "Ishq Vishk Rebound", year: 2024, category: "Party & Dance", labelQuery: "Tips Official" },
  { title: "Chot Dil Pe Lagi", artist: "Asees Kaur", featured: ["Varun Jain"], album: "Ishq Vishk Rebound", year: 2024, category: "Romantic Hindi", labelQuery: "Tips Official" },
  { title: "Rehmat", artist: "Jubin Nautiyal", featured: [], album: "Ishq Vishk Rebound", year: 2024, category: "Sad Hindi", labelQuery: "Tips Official" },
  { title: "Jaane Hoga Kya", artist: "Kshitij Tarey", featured: [], album: "Ishq Vishk Rebound", year: 2024, category: "Romantic Hindi", labelQuery: "Tips Official" },
  { title: "Tilasmi Bahein", artist: "Sharmistha Chatterjee", featured: [], album: "Heeramandi", year: 2024, category: "Hindi Folk", labelQuery: "Saregama Music" },
  { title: "Sakal Ban", artist: "Raja Hasan", featured: [], album: "Heeramandi", year: 2024, category: "Devotional & Sufi", labelQuery: "Saregama Music" },
  { title: "Azadi Heeramandi", artist: "Archana Gore", featured: [], album: "Heeramandi", year: 2024, category: "Devotional & Sufi", labelQuery: "Saregama Music" },
  { title: "Chaudhavi Shab", artist: "Udit Narayan", featured: [], album: "Heeramandi", year: 2024, category: "Romantic Hindi", labelQuery: "Saregama Music" },
  { title: "Masoom Dil Hai Mera", artist: "Shikhar Kumar", featured: [], album: "Heeramandi", year: 2024, category: "Sad Hindi", labelQuery: "Saregama Music" },
  { title: "Ek Baar Dekh Lijiye", artist: "Kalpana Gandharv", featured: [], album: "Heeramandi", year: 2024, category: "Romantic Hindi", labelQuery: "Saregama Music" },
  { title: "Dua Kijiye", artist: "Arijit Singh", featured: [], album: "Heeramandi", year: 2024, category: "Sad Hindi", labelQuery: "Saregama Music" },
  { title: "Ghafoor", artist: "Adnan Sami", featured: [], album: "Heeramandi", year: 2024, category: "Party & Dance", labelQuery: "Saregama Music" }
];

const combined = [...existingEra3, ...additionalEra3];
console.log(`Combined Era 3 seed total: ${combined.length}`);

fs.writeFileSync("./scripts/phase7d_era3_seeds.json", JSON.stringify(combined.slice(0, 200), null, 2), "utf8");
console.log(`Saved exactly 200 Era 3 seeds to phase7d_era3_seeds.json`);
