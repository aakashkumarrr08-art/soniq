const fs = require('fs');
const path = require('path');

const e1 = JSON.parse(fs.readFileSync(path.join(__dirname, 'phase7d_era1_seeds.json')));
const e2 = JSON.parse(fs.readFileSync(path.join(__dirname, 'phase7d_era2_seeds.json')));
const e3 = JSON.parse(fs.readFileSync(path.join(__dirname, 'phase7d_era3_seeds.json')));
const exclusions = JSON.parse(fs.readFileSync(path.join(__dirname, 'phase7d_exclusions.json')));

const existingNormKeys = new Set(exclusions.normKeys);
const existingYt = new Set(exclusions.youtubeVideoIds);

function normKey(t, a) {
  const normT = String(t || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const normA = String(a || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  return `${normT}:::${normA}`;
}

// Add supplementary candidates for Era 1 (target: 100 accepted, so let us provide 150 seeds)
const era1Extra = [
  { title: "Kaho Naa Pyaar Hai", artist: "Lucky Ali", album: "Kaho Naa Pyaar Hai", year: 2000, category: "Bollywood" },
  { title: "Pyaar Ki Kashti Mein", artist: "Udit Narayan", album: "Kaho Naa Pyaar Hai", year: 2000, category: "Bollywood" },
  { title: "Dil Ne Yeh Kaha Hai Dil Se", artist: "Udit Narayan", album: "Dhadkan", year: 2000, category: "Bollywood" },
  { title: "Tum Dil Ki Dhadkan Mein", artist: "Abhijeet", album: "Dhadkan", year: 2000, category: "Bollywood" },
  { title: "Aksar Is Duniya Mein", artist: "Alka Yagnik", album: "Dhadkan", year: 2000, category: "Bollywood" },
  { title: "Humko Humise Chura Lo", artist: "Udit Narayan", album: "Mohabbatein", year: 2000, category: "Bollywood" },
  { title: "Aankhein Khuli", artist: "Lata Mangeshkar", album: "Mohabbatein", year: 2000, category: "Bollywood" },
  { title: "Zinda Rehti Hain Unki Mohabbatein", artist: "Lata Mangeshkar", album: "Mohabbatein", year: 2000, category: "Bollywood" },
  { title: "Chori Chori Chupke Chupke", artist: "Alka Yagnik", album: "Chori Chori Chupke Chupke", year: 2001, category: "Bollywood" },
  { title: "Deewane Hoke Hum", artist: "Sonu Nigam", album: "Jaan", year: 2000, category: "Indipop" },
  { title: "Tera Mera Pyar", artist: "Kumar Sanu", album: "Tera Mera Pyar", year: 2002, category: "Indipop" },
  { title: "O Humdum Suniyo Re", artist: "KK", album: "Saathiya", year: 2002, category: "Bollywood" },
  { title: "Chalka Chalka Re", artist: "Richa Sharma", album: "Saathiya", year: 2002, category: "Bollywood" },
  { title: "Naina Milaye Baatein Bhulaye", artist: "Shaan", album: "Tanha Dil", year: 2000, category: "Indipop" },
  { title: "Gumshuda", artist: "Shaan", album: "Tanha Dil", year: 2000, category: "Indipop" },
  { title: "Bheegi Bheegi Raaton Mein", artist: "Adnan Sami", album: "Kabhi To Nazar Milao", year: 2000, category: "Indipop" },
  { title: "Lift Karade", artist: "Adnan Sami", album: "Kabhi To Nazar Milao", year: 2000, category: "Indipop" },
  { title: "Kabhi To Nazar Milao", artist: "Adnan Sami", album: "Kabhi To Nazar Milao", year: 2000, category: "Indipop" },
  { title: "Tera Chehra Jab Nazar Aaye", artist: "Adnan Sami", album: "Tera Chehra", year: 2002, category: "Indipop" },
  { title: "Meri Yaad Rakhna", artist: "Adnan Sami", album: "Tera Chehra", year: 2002, category: "Indipop" },
  { title: "Kabhi Aana Tu Meri Gali", artist: "Euphoria", album: "Phir Dhoom", year: 2000, category: "Indipop" },
  { title: "Mefuz", artist: "Euphoria", album: "Mefuz", year: 2006, category: "Indipop" },
  { title: "Raja Ko Rani Se", artist: "Udit Narayan", album: "Akele Hum Akele Tum", year: 2000, category: "Bollywood" },
  { title: "Tu Fiza Hai", artist: "Sonu Nigam", album: "Fiza", year: 2000, category: "Bollywood" },
  { title: "Gaya Gaya Dil", artist: "Sonu Nigam", album: "Fiza", year: 2000, category: "Bollywood" },
  { title: "Mehboob Mere", artist: "Sunidhi Chauhan", album: "Fiza", year: 2000, category: "Bollywood" },
  { title: "Bumbro", artist: "Shankar Mahadevan", album: "Mission Kashmir", year: 2000, category: "Bollywood" },
  { title: "Chupke Se Sun", artist: "Udit Narayan", album: "Mission Kashmir", year: 2000, category: "Bollywood" },
  { title: "Socho Ke Jheelon Ka", artist: "Udit Narayan", album: "Mission Kashmir", year: 2000, category: "Bollywood" },
  { title: "Rind Posh Maal", artist: "Shankar Mahadevan", album: "Mission Kashmir", year: 2000, category: "Bollywood" },
  { title: "Aao Sunen Taron Ki Kahani", artist: "Sonu Nigam", album: "Kaho Naa Pyaar Hai", year: 2000, category: "Bollywood" },
  { title: "Sun Sun Barsat Ki Dhun", artist: "Kumar Sanu", album: "Sirf Tum", year: 2000, category: "Bollywood" },
  { title: "Dil Ne Kar Liya Aitbar", artist: "Udit Narayan", album: "Humraaz", year: 2002, category: "Bollywood" },
  { title: "Bardaasht Nahi Kar Sakta", artist: "KK", album: "Humraaz", year: 2002, category: "Bollywood" },
  { title: "Sanam Mere Humraaz", artist: "Kumar Sanu", album: "Humraaz", year: 2002, category: "Bollywood" },
  { title: "Tune Zindagi Mein Aake", artist: "Udit Narayan", album: "Humraaz", year: 2002, category: "Bollywood" },
  { title: "Ishq Vishk Pyaar Vyaar", artist: "Kumar Sanu", album: "Ishq Vishk", year: 2003, category: "Bollywood" },
  { title: "Chot Dil Pe Lagi", artist: "Kumar Sanu", album: "Ishq Vishk", year: 2003, category: "Bollywood" },
  { title: "Aankhon Ne Tumhari", artist: "Kumar Sanu", album: "Ishq Vishk", year: 2003, category: "Bollywood" },
  { title: "Mujhse Shaadi Karogi", artist: "Sonu Nigam", album: "Mujhse Shaadi Karogi", year: 2004, category: "Bollywood" },
  { title: "Jeene Ke Hain Chaar Din", artist: "Sonu Nigam", album: "Mujhse Shaadi Karogi", year: 2004, category: "Bollywood" },
  { title: "Laal Dupatta", artist: "Udit Narayan", album: "Mujhse Shaadi Karogi", year: 2004, category: "Bollywood" },
  { title: "Aaja Soniye", artist: "Sonu Nigam", album: "Mujhse Shaadi Karogi", year: 2004, category: "Bollywood" },
  { title: "Rab Kare Tujhko Bhi", artist: "Udit Narayan", album: "Mujhse Shaadi Karogi", year: 2004, category: "Bollywood" },
  { title: "Main Hoon Na", artist: "Sonu Nigam", album: "Main Hoon Na", year: 2004, category: "Bollywood" },
  { title: "Tumse Milke Dil Ka", artist: "Sonu Nigam", album: "Main Hoon Na", year: 2004, category: "Bollywood" },
  { title: "Chale Jaise Hawayein", artist: "KK", album: "Main Hoon Na", year: 2004, category: "Bollywood" },
  { title: "Kiska Hai Yeh Tumko Intezar", artist: "Sonu Nigam", album: "Main Hoon Na", year: 2004, category: "Bollywood" },
  { title: "Gori Gori", artist: "KK", album: "Main Hoon Na", year: 2004, category: "Bollywood" },
  { title: "Dus Bahane", artist: "KK", album: "Dus", year: 2005, category: "Bollywood" },
  { title: "Deedar De", artist: "Sunidhi Chauhan", album: "Dus", year: 2005, category: "Bollywood" },
  { title: "Jaane Kyon Log Pyar", artist: "Udit Narayan", album: "Dil Chahta Hai", year: 2001, category: "Bollywood" },
  { title: "Woh Ladki Hai Kahan", artist: "Shaan", album: "Dil Chahta Hai", year: 2001, category: "Bollywood" },
  { title: "Koi Kahe Kehta Rahe", artist: "Shankar Mahadevan", album: "Dil Chahta Hai", year: 2001, category: "Bollywood" }
];

// Add supplementary candidates for Era 2 (target: 200 accepted, let us provide 250 seeds)
const era2Extra = [
  { title: "Pee Loon", artist: "Mohit Chauhan", album: "Once Upon a Time in Mumbaai", year: 2010, category: "Bollywood" },
  { title: "Tum Jo Aaye", artist: "Rahat Fateh Ali Khan", album: "Once Upon a Time in Mumbaai", year: 2010, category: "Bollywood" },
  { title: "Parda", artist: "Sunidhi Chauhan", album: "Once Upon a Time in Mumbaai", year: 2010, category: "Bollywood" },
  { title: "I Hate Luv Storys", artist: "Vishal Dadlani", album: "I Hate Luv Storys", year: 2010, category: "Bollywood" },
  { title: "Bin Tere", artist: "Shafqat Amanat Ali", album: "I Hate Luv Storys", year: 2010, category: "Bollywood" },
  { title: "Sadka Kiya", artist: "Suraj Jagan", album: "I Hate Luv Storys", year: 2010, category: "Bollywood" },
  { title: "Bahara", artist: "Shreya Ghoshal", album: "I Hate Luv Storys", year: 2010, category: "Bollywood" },
  { title: "Sheila Ki Jawani", artist: "Sunidhi Chauhan", album: "Tees Maar Khan", year: 2010, category: "Bollywood" },
  { title: "Wallah Re Wallah", artist: "Shekhar Ravjiani", album: "Tees Maar Khan", year: 2010, category: "Bollywood" },
  { title: "Munni Badnaam Hui", artist: "Mamta Sharma", album: "Dabangg", year: 2010, category: "Bollywood" },
  { title: "Hud Hud Dabangg", artist: "Sukhwinder Singh", album: "Dabangg", year: 2010, category: "Bollywood" },
  { title: "Chori Kiya Re Jiya", artist: "Sonu Nigam", album: "Dabangg", year: 2010, category: "Bollywood" },
  { title: "Tere Mast Mast Do Nain", artist: "Rahat Fateh Ali Khan", album: "Dabangg", year: 2010, category: "Bollywood" },
  { title: "Humka Peeni Hai", artist: "Wajid", album: "Dabangg", year: 2010, category: "Bollywood" },
  { title: "Anjaana Anjaani Ki Kahani", artist: "Nikhil D'Souza", album: "Anjaana Anjaani", year: 2010, category: "Bollywood" },
  { title: "Hairat", artist: "Lucky Ali", album: "Anjaana Anjaani", year: 2010, category: "Bollywood" },
  { title: "Aas Paas Khuda", artist: "Rahat Fateh Ali Khan", album: "Anjaana Anjaani", year: 2010, category: "Bollywood" },
  { title: "Tujhe Bhula Diya", artist: "Mohit Chauhan", album: "Anjaana Anjaani", year: 2010, category: "Bollywood" },
  { title: "I Feel Good", artist: "Vishal Dadlani", album: "Anjaana Anjaani", year: 2010, category: "Bollywood" },
  { title: "Chammak Challo", artist: "Akon", album: "Ra.One", year: 2011, category: "Bollywood" },
  { title: "Dildaara", artist: "Shafqat Amanat Ali", album: "Ra.One", year: 2011, category: "Bollywood" },
  { title: "Criminal", artist: "Akon", album: "Ra.One", year: 2011, category: "Bollywood" },
  { title: "Bhare Naina", artist: "Nandini Srikar", album: "Ra.One", year: 2011, category: "Bollywood" },
  { title: "Right By Your Side", artist: "Siddharth Coutto", album: "Ra.One", year: 2011, category: "Bollywood" },
  { title: "Singham Title Track", artist: "Sukhwinder Singh", album: "Singham", year: 2011, category: "Bollywood" },
  { title: "Saathiya", artist: "Shreya Ghoshal", album: "Singham", year: 2011, category: "Bollywood" },
  { title: "Senorita", artist: "Farhan Akhtar", album: "Zindagi Na Milegi Dobara", year: 2011, category: "Bollywood" },
  { title: "Ik Junoon", artist: "Vishal Dadlani", album: "Zindagi Na Milegi Dobara", year: 2011, category: "Bollywood" },
  { title: "Khaabon Ke Parindey", artist: "Mohit Chauhan", album: "Zindagi Na Milegi Dobara", year: 2011, category: "Bollywood" },
  { title: "Der Lagi Lekin", artist: "Shankar Mahadevan", album: "Zindagi Na Milegi Dobara", year: 2011, category: "Bollywood" },
  { title: "Sooraj Ki Baahon Mein", artist: "Dominique Cerejo", album: "Zindagi Na Milegi Dobara", year: 2011, category: "Bollywood" },
  { title: "Dil Dhadakne Do", artist: "Suraj Jagan", album: "Zindagi Na Milegi Dobara", year: 2011, category: "Bollywood" },
  { title: "Subha Hone Na De", artist: "Mika Singh", album: "Desi Boyz", year: 2011, category: "Bollywood" },
  { title: "Make Some Noise For The Desi Boyz", artist: "KK", album: "Desi Boyz", year: 2011, category: "Bollywood" },
  { title: "Jhak Maar Ke", artist: "Neeraj Shridhar", album: "Desi Boyz", year: 2011, category: "Bollywood" },
  { title: "Tu Mera Hero", artist: "Mika Singh", album: "Desi Boyz", year: 2011, category: "Bollywood" },
  { title: "Chikni Chameli", artist: "Shreya Ghoshal", album: "Agneepath", year: 2012, category: "Bollywood" },
  { title: "Abhi Mujh Mein Kahin", artist: "Sonu Nigam", album: "Agneepath", year: 2012, category: "Bollywood" },
  { title: "Deva Shree Ganesha", artist: "Ajay Gogavale", album: "Agneepath", year: 2012, category: "Bollywood" },
  { title: "Gun Gun Guna", artist: "Sunidhi Chauhan", album: "Agneepath", year: 2012, category: "Bollywood" },
  { title: "Shah Ka Rutba", artist: "Sukhwinder Singh", album: "Agneepath", year: 2012, category: "Bollywood" }
];

// Add supplementary candidates for Era 3 (target: 200 accepted, let us provide 250 seeds)
const era3Extra = [
  { title: "Garmi", artist: "Badshah", album: "Street Dancer 3D", year: 2020, category: "Bollywood" },
  { title: "Muqabla", artist: "Yash Narvekar", album: "Street Dancer 3D", year: 2020, category: "Bollywood" },
  { title: "Illegal Weapon 2.0", artist: "Jasmine Sandlas", album: "Street Dancer 3D", year: 2020, category: "Bollywood" },
  { title: "Lagdi Lahore Di", artist: "Guru Randhawa", album: "Street Dancer 3D", year: 2020, category: "Bollywood" },
  { title: "Dua Karo", artist: "Arijit Singh", album: "Street Dancer 3D", year: 2020, category: "Bollywood" },
  { title: "Hindustani", artist: "Shankar Mahadevan", album: "Street Dancer 3D", year: 2020, category: "Bollywood" },
  { title: "Haan Main Galat", artist: "Arijit Singh", album: "Love Aaj Kal", year: 2020, category: "Bollywood" },
  { title: "Meharrama", artist: "Darshan Raval", album: "Love Aaj Kal", year: 2020, category: "Bollywood" },
  { title: "Rahogi Meri", artist: "Arijit Singh", album: "Love Aaj Kal", year: 2020, category: "Bollywood" },
  { title: "Yeh Dooriyan", artist: "Mohit Chauhan", album: "Love Aaj Kal", year: 2020, category: "Bollywood" },
  { title: "Aur Tanha", artist: "KK", album: "Love Aaj Kal", year: 2020, category: "Bollywood" },
  { title: "Malang Title Track", artist: "Ved Sharma", album: "Malang", year: 2020, category: "Bollywood" },
  { title: "Chal Ghar Chalen", artist: "Arijit Singh", album: "Malang", year: 2020, category: "Bollywood" },
  { title: "Humraah", artist: "Sachet Tandon", album: "Malang", year: 2020, category: "Bollywood" },
  { title: "Phir Na Milen Kabhi", artist: "Ankit Tiwari", album: "Malang", year: 2020, category: "Bollywood" },
  { title: "Hui Malang", artist: "Asees Kaur", album: "Malang", year: 2020, category: "Bollywood" },
  { title: "Dus Bahane 2.0", artist: "Vishal Dadlani", album: "Baaghi 3", year: 2020, category: "Bollywood" },
  { title: "Bhankas", artist: "Bappi Lahiri", album: "Baaghi 3", year: 2020, category: "Bollywood" },
  { title: "Do You Love Me", artist: "Nikhita Gandhi", album: "Baaghi 3", year: 2020, category: "Bollywood" },
  { title: "Faaslon Mein", artist: "Sachet Tandon", album: "Baaghi 3", year: 2020, category: "Bollywood" },
  { title: "Genda Phool", artist: "Badshah", album: "Genda Phool", year: 2020, category: "Indipop" },
  { title: "Taaron Ke Shehar", artist: "Neha Kakkar", album: "Taaron Ke Shehar", year: 2020, category: "Indipop" },
  { title: "Dil Chahte Ho", artist: "Jubin Nautiyal", album: "Dil Chahte Ho", year: 2020, category: "Indipop" },
  { title: "Meri Aashiqui", artist: "Jubin Nautiyal", album: "Meri Aashiqui", year: 2020, category: "Indipop" },
  { title: "Taaron Ke Shehar", artist: "Jubin Nautiyal", album: "Taaron Ke Shehar", year: 2020, category: "Indipop" },
  { title: "Lut Gaye", artist: "Jubin Nautiyal", album: "Lut Gaye", year: 2021, category: "Indipop" },
  { title: "Raataan Lambiyan", artist: "Jubin Nautiyal", album: "Shershaah", year: 2021, category: "Bollywood" },
  { title: "Ranjha", artist: "B Praak", album: "Shershaah", year: 2021, category: "Bollywood" },
  { title: "Kabhii Tumhhe", artist: "Darshan Raval", album: "Shershaah", year: 2021, category: "Bollywood" },
  { title: "Mann Bharryaa 2.0", artist: "B Praak", album: "Shershaah", year: 2021, category: "Bollywood" },
  { title: "Jaihind Ki Senaa", artist: "Vikram Montrose", album: "Shershaah", year: 2021, category: "Bollywood" },
  { title: "Kesariya", artist: "Arijit Singh", album: "Brahmastra", year: 2022, category: "Bollywood" },
  { title: "Deva Deva", artist: "Arijit Singh", album: "Brahmastra", year: 2022, category: "Bollywood" },
  { title: "Dance Ka Bhoot", artist: "Arijit Singh", album: "Brahmastra", year: 2022, category: "Bollywood" },
  { title: "Rasiya", artist: "Shreya Ghoshal", album: "Brahmastra", year: 2022, category: "Bollywood" },
  { title: "Jhoome Jo Pathaan", artist: "Arijit Singh", album: "Pathaan", year: 2023, category: "Bollywood" },
  { title: "Besharam Rang", artist: "Shilpa Rao", album: "Pathaan", year: 2023, category: "Bollywood" },
  { title: "Chaleya", artist: "Arijit Singh", album: "Jawan", year: 2023, category: "Bollywood" },
  { title: "Zinda Banda", artist: "Anirudh Ravichander", album: "Jawan", year: 2023, category: "Bollywood" },
  { title: "Not Ramaiya Vastavaiya", artist: "Vishal Dadlani", album: "Jawan", year: 2023, category: "Bollywood" },
  { title: "Aaradhya", artist: "Sid Sriram", album: "Kushi", year: 2023, category: "Bollywood" }
];

function mergeSeeds(baseSeeds, extras) {
  const seenKeys = new Set(baseSeeds.map(s => normKey(s.title, s.artist)));
  const merged = [...baseSeeds];
  for (const item of extras) {
    const k = normKey(item.title, item.artist);
    if (!existingNormKeys.has(k) && !seenKeys.has(k)) {
      seenKeys.add(k);
      merged.push(item);
    }
  }
  return merged;
}

const finalE1 = mergeSeeds(e1, era1Extra);
const finalE2 = mergeSeeds(e2, era2Extra);
const finalE3 = mergeSeeds(e3, era3Extra);

fs.writeFileSync(path.join(__dirname, 'phase7d_era1_seeds.json'), JSON.stringify(finalE1, null, 2));
fs.writeFileSync(path.join(__dirname, 'phase7d_era2_seeds.json'), JSON.stringify(finalE2, null, 2));
fs.writeFileSync(path.join(__dirname, 'phase7d_era3_seeds.json'), JSON.stringify(finalE3, null, 2));

console.log(`Updated seeds counts: E1=${finalE1.length}, E2=${finalE2.length}, E3=${finalE3.length}`);
