const fs = require('fs');
const path = require('path');

const e2 = JSON.parse(fs.readFileSync(path.join(__dirname, 'phase7d_era2_seeds.json')));
const e3 = JSON.parse(fs.readFileSync(path.join(__dirname, 'phase7d_era3_seeds.json')));
const exclusions = JSON.parse(fs.readFileSync(path.join(__dirname, 'phase7d_exclusions.json')));

const existingNormKeys = new Set(exclusions.normKeys);

function normKey(t, a) {
  const normT = String(t || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const normA = String(a || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  return `${normT}:::${normA}`;
}

const era2More = [
  { title: "Gulaabo", artist: "Vishal Dadlani", album: "Shaandaar", year: 2015, category: "Bollywood" },
  { title: "Shaam Shaandaar", artist: "Amit Trivedi", album: "Shaandaar", year: 2015, category: "Bollywood" },
  { title: "Nazdeekiyaan", artist: "Nikhil Paul George", album: "Shaandaar", year: 2015, category: "Bollywood" },
  { title: "Raita Phailgaya", artist: "Divya Kumar", album: "Shaandaar", year: 2015, category: "Bollywood" },
  { title: "Suno Na Sangemarmar", artist: "Arijit Singh", album: "Youngistaan", year: 2014, category: "Bollywood" },
  { title: "Zehnaseeb", artist: "Chinmayi Sripaada", album: "Hasee Toh Phasee", year: 2014, category: "Bollywood" },
  { title: "Ishq Bulaava", artist: "Sanam Puri", album: "Hasee Toh Phasee", year: 2014, category: "Bollywood" },
  { title: "Shake It Like Shammi", artist: "Benny Dayal", album: "Hasee Toh Phasee", year: 2014, category: "Bollywood" },
  { title: "Drama Queen", artist: "Shreya Ghoshal", album: "Hasee Toh Phasee", year: 2014, category: "Bollywood" },
  { title: "Punjabiyaan Di Battery", artist: "Mika Singh", album: "Mere Dad Ki Maruti", year: 2013, category: "Bollywood" },
  { title: "Ambarsariya", artist: "Sona Mohapatra", album: "Fukrey", year: 2013, category: "Bollywood" },
  { title: "Fuk Fuk Fukrey", artist: "Amjad Bagadwa", album: "Fukrey", year: 2013, category: "Bollywood" },
  { title: "Karle Judaa Hoshiyari", artist: "Sampath", album: "Fukrey", year: 2013, category: "Bollywood" },
  { title: "Beda Paar", artist: "Mika Singh", album: "Fukrey", year: 2013, category: "Bollywood" },
  { title: "Tu Mere Agal Bagal Hai", artist: "Mika Singh", album: "Phata Poster Nikhla Hero", year: 2013, category: "Bollywood" },
  { title: "Main Rang Sharbaton Ka", artist: "Atif Aslam", album: "Phata Poster Nikhla Hero", year: 2013, category: "Bollywood" },
  { title: "Hey Mr DJ", artist: "Benny Dayal", album: "Phata Poster Nikhla Hero", year: 2013, category: "Bollywood" },
  { title: "Dhating Naach", artist: "Nakash Aziz", album: "Phata Poster Nikhla Hero", year: 2013, category: "Bollywood" },
  { title: "Janam Janam", artist: "Arijit Singh", album: "Dilwale", year: 2015, category: "Bollywood" },
  { title: "Gerua", artist: "Arijit Singh", album: "Dilwale", year: 2015, category: "Bollywood" },
  { title: "Manma Emotion Jaage", artist: "Amit Mishra", album: "Dilwale", year: 2015, category: "Bollywood" },
  { title: "Tukur Tukur", artist: "Arijit Singh", album: "Dilwale", year: 2015, category: "Bollywood" },
  { title: "Daayre", artist: "Arijit Singh", album: "Dilwale", year: 2015, category: "Bollywood" },
  { title: "Prem Ratan Dhan Payo Title Track", artist: "Palak Muchhal", album: "Prem Ratan Dhan Payo", year: 2015, category: "Bollywood" },
  { title: "Jalte Diye", artist: "Anwesshaa", album: "Prem Ratan Dhan Payo", year: 2015, category: "Bollywood" },
  { title: "Jab Tum Chaho", artist: "Mohammed Irfan", album: "Prem Ratan Dhan Payo", year: 2015, category: "Bollywood" },
  { title: "Aaj Unse Milna Hai", artist: "Shaan", album: "Prem Ratan Dhan Payo", year: 2015, category: "Bollywood" },
  { title: "Halo Re", artist: "Aman Trikha", album: "Prem Ratan Dhan Payo", year: 2015, category: "Bollywood" },
  { title: "Tod Tadaiyya", artist: "Neeraj Shridhar", album: "Prem Ratan Dhan Payo", year: 2015, category: "Bollywood" },
  { title: "Soch Na Sake", artist: "Arijit Singh", album: "Airlift", year: 2016, category: "Bollywood" },
  { title: "Dil Cheez Tujhe Dedi", artist: "Ankit Tiwari", album: "Airlift", year: 2016, category: "Bollywood" },
  { title: "Mera Nachan Nu", artist: "Brijesh Shandilya", album: "Airlift", year: 2016, category: "Bollywood" },
  { title: "Tu Bhoola Jise", artist: "KK", album: "Airlift", year: 2016, category: "Bollywood" },
  { title: "High Heels Te Nachche", artist: "Meet Bros", album: "Ki & Ka", year: 2016, category: "Bollywood" },
  { title: "Ji Huzoori", artist: "Mithoon", album: "Ki & Ka", year: 2016, category: "Bollywood" },
  { title: "Most Wanted Munda", artist: "Meet Bros", album: "Ki & Ka", year: 2016, category: "Bollywood" },
  { title: "Foolishq", artist: "Armaan Malik", album: "Ki & Ka", year: 2016, category: "Bollywood" },
  { title: "Kar Gayi Chull", artist: "Badshah", album: "Kapoor & Sons", year: 2016, category: "Bollywood" },
  { title: "Bolna", artist: "Arijit Singh", album: "Kapoor & Sons", year: 2016, category: "Bollywood" },
  { title: "Buddhu Sa Mann", artist: "Armaan Malik", album: "Kapoor & Sons", year: 2016, category: "Bollywood" },
  { title: "Saathi Rey", artist: "Arko", album: "Kapoor & Sons", year: 2016, category: "Bollywood" },
  { title: "Let's Nacho", artist: "Badshah", album: "Kapoor & Sons", year: 2016, category: "Bollywood" },
  { title: "Baby Ko Bass Pasand Hai", artist: "Vishal Dadlani", album: "Sultan", year: 2016, category: "Bollywood" },
  { title: "Jag Ghoomeya", artist: "Rahat Fateh Ali Khan", album: "Sultan", year: 2016, category: "Bollywood" },
  { title: "440 Volt", artist: "Mika Singh", album: "Sultan", year: 2016, category: "Bollywood" },
  { title: "Sultan Title Track", artist: "Sukhwinder Singh", album: "Sultan", year: 2016, category: "Bollywood" },
  { title: "Sachi Muchi", artist: "Mohit Chauhan", album: "Sultan", year: 2016, category: "Bollywood" },
  { title: "Bulleya", artist: "Papon", album: "Sultan", year: 2016, category: "Bollywood" },
  { title: "Tuk Tuk", artist: "Nooran Sisters", album: "Sultan", year: 2016, category: "Bollywood" },
  { title: "Kala Chashma", artist: "Amar Arshi", album: "Baar Baar Dekho", year: 2016, category: "Bollywood" },
  { title: "Sau Aasmaan", artist: "Armaan Malik", album: "Baar Baar Dekho", year: 2016, category: "Bollywood" },
  { title: "Kho Gaye Hum Kahan", artist: "Jasleen Royal", album: "Baar Baar Dekho", year: 2016, category: "Bollywood" },
  { title: "Dariya", artist: "Arko", album: "Baar Baar Dekho", year: 2016, category: "Bollywood" },
  { title: "Teri Khair Mangdi", artist: "Bilal Saeed", album: "Baar Baar Dekho", year: 2016, category: "Bollywood" }
];

const era3More = [
  { title: "Nadiyon Paar", artist: "Shamur", album: "Roohi", year: 2021, category: "Bollywood" },
  { title: "Panghat", artist: "Asees Kaur", album: "Roohi", year: 2021, category: "Bollywood" },
  { title: "Kiston", artist: "Jubin Nautiyal", album: "Roohi", year: 2021, category: "Bollywood" },
  { title: "Bhootni", artist: "Mika Singh", album: "Roohi", year: 2021, category: "Bollywood" },
  { title: "Dil Na Jaaneya", artist: "Rochak Kohli", album: "Good Newwz", year: 2020, category: "Bollywood" },
  { title: "Sauda Khara Khara", artist: "Diljit Dosanjh", album: "Good Newwz", year: 2020, category: "Bollywood" },
  { title: "Laal Ghaghra", artist: "Manj Musik", album: "Good Newwz", year: 2020, category: "Bollywood" },
  { title: "Chandigarh Mein", artist: "Badshah", album: "Good Newwz", year: 2020, category: "Bollywood" },
  { title: "Zingaat Hindi", artist: "Ajay-Atul", album: "Dhadak", year: 2020, category: "Bollywood" },
  { title: "Param Sundari", artist: "Shreya Ghoshal", album: "Mimi", year: 2021, category: "Bollywood" },
  { title: "Rihaayi De", artist: "A.R. Rahman", album: "Mimi", year: 2021, category: "Bollywood" },
  { title: "Yaane Yaane", artist: "Rakshita Suresh", album: "Mimi", year: 2021, category: "Bollywood" },
  { title: "Hututu", artist: "Shashaa Tirupati", album: "Mimi", year: 2021, category: "Bollywood" },
  { title: "Chhaila", artist: "Sunidhi Chauhan", album: "Mimi", year: 2021, category: "Bollywood" },
  { title: "Rockstar", artist: "King", album: "Champagne Talk", year: 2022, category: "Indipop" },
  { title: "Maan Meri Jaan", artist: "King", album: "Champagne Talk", year: 2022, category: "Indipop" },
  { title: "Oops", artist: "King", album: "Champagne Talk", year: 2022, category: "Indipop" },
  { title: "Pablo", artist: "King", album: "Champagne Talk", year: 2022, category: "Indipop" },
  { title: "Me & You", artist: "King", album: "Champagne Talk", year: 2022, category: "Indipop" },
  { title: "Deewana", artist: "King", album: "Champagne Talk", year: 2022, category: "Indipop" },
  { title: "Baarishein", artist: "Anuv Jain", album: "Baarishein", year: 2020, category: "Indipop" },
  { title: "Alag Aasmaan", artist: "Anuv Jain", album: "Alag Aasmaan", year: 2020, category: "Indipop" },
  { title: "Mishri", artist: "Anuv Jain", album: "Mishri", year: 2020, category: "Indipop" },
  { title: "Gul", artist: "Anuv Jain", album: "Gul", year: 2021, category: "Indipop" },
  { title: "Mazak", artist: "Anuv Jain", album: "Mazak", year: 2022, category: "Indipop" },
  { title: "Antariksh", artist: "Anuv Jain", album: "Antariksh", year: 2023, category: "Indipop" },
  { title: "Husn", artist: "Anuv Jain", album: "Husn", year: 2023, category: "Indipop" },
  { title: "Jo Tum Mere Ho", artist: "Anuv Jain", album: "Jo Tum Mere Ho", year: 2024, category: "Indipop" },
  { title: "Kasoor", artist: "Prateek Kuhad", album: "Kasoor", year: 2020, category: "Indipop" },
  { title: "Cold/Mess", artist: "Prateek Kuhad", album: "Cold/Mess", year: 2020, category: "Indipop" },
  { title: "Tere Hi Hum", artist: "Prateek Kuhad", album: "The Way That Lovers Do", year: 2022, category: "Indipop" },
  { title: "CO2", artist: "Prateek Kuhad", album: "The Way That Lovers Do", year: 2022, category: "Indipop" },
  { title: "Kahani", artist: "Sonu Nigam", album: "Laal Singh Chaddha", year: 2022, category: "Bollywood" },
  { title: "Main Ki Karaan", artist: "Sonu Nigam", album: "Laal Singh Chaddha", year: 2022, category: "Bollywood" },
  { title: "Phir Na Aisi Raat Aayegi", artist: "Arijit Singh", album: "Laal Singh Chaddha", year: 2022, category: "Bollywood" },
  { title: "Tur Kalleyan", artist: "Arijit Singh", album: "Laal Singh Chaddha", year: 2022, category: "Bollywood" },
  { title: "Tere Hawaale", artist: "Arijit Singh", album: "Laal Singh Chaddha", year: 2022, category: "Bollywood" },
  { title: "Apna Bana Le", artist: "Arijit Singh", album: "Bhediya", year: 2022, category: "Bollywood" },
  { title: "Thumkeshwari", artist: "Ash King", album: "Bhediya", year: 2022, category: "Bollywood" },
  { title: "Jungle Mein Kaand", artist: "Vishal Dadlani", album: "Bhediya", year: 2022, category: "Bollywood" },
  { title: "Baaki Sab Theek", artist: "Sachin-Jigar", album: "Bhediya", year: 2022, category: "Bollywood" },
  { title: "Pyaar Hota Kayi Baar Hai", artist: "Arijit Singh", album: "Tu Jhoothi Main Makkaar", year: 2023, category: "Bollywood" },
  { title: "Tere Pyaar Mein", artist: "Arijit Singh", album: "Tu Jhoothi Main Makkaar", year: 2023, category: "Bollywood" },
  { title: "O Bedardeya", artist: "Arijit Singh", album: "Tu Jhoothi Main Makkaar", year: 2023, category: "Bollywood" },
  { title: "Show Me The Thumka", artist: "Sunidhi Chauhan", album: "Tu Jhoothi Main Makkaar", year: 2023, category: "Bollywood" },
  { title: "Jaadui", artist: "Jubin Nautiyal", album: "Tu Jhoothi Main Makkaar", year: 2023, category: "Bollywood" },
  { title: "Satranga", artist: "Arijit Singh", album: "Animal", year: 2023, category: "Bollywood" },
  { title: "Hua Main", artist: "Raghav Chaitanya", album: "Animal", year: 2023, category: "Bollywood" },
  { title: "Papa Meri Jaan", artist: "Sonu Nigam", album: "Animal", year: 2023, category: "Bollywood" },
  { title: "Pehle Bhi Main", artist: "Vishal Mishra", album: "Animal", year: 2023, category: "Bollywood" },
  { title: "Arjan Vailly", artist: "Bhupinder Babbal", album: "Animal", year: 2023, category: "Bollywood" },
  { title: "Kashmir", artist: "Shreya Ghoshal", album: "Animal", year: 2023, category: "Bollywood" },
  { title: "Saari Duniya Jalaa Denge", artist: "B Praak", album: "Animal", year: 2023, category: "Bollywood" },
  { title: "Abrars Entry Jamal Kudu", artist: "Harshavardhan Rameshwar", album: "Animal", year: 2023, category: "Bollywood" },
  { title: "Lutt Putt Gaya", artist: "Arijit Singh", album: "Dunki", year: 2023, category: "Bollywood" },
  { title: "Nikle The Kabhi Hum Ghar Se", artist: "Sonu Nigam", album: "Dunki", year: 2023, category: "Bollywood" },
  { title: "O Maahi", artist: "Arijit Singh", album: "Dunki", year: 2023, category: "Bollywood" },
  { title: "Banda", artist: "Diljit Dosanjh", album: "Dunki", year: 2023, category: "Bollywood" }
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

const finalE2 = mergeSeeds(e2, era2More);
const finalE3 = mergeSeeds(e3, era3More);

fs.writeFileSync(path.join(__dirname, 'phase7d_era2_seeds.json'), JSON.stringify(finalE2, null, 2));
fs.writeFileSync(path.join(__dirname, 'phase7d_era3_seeds.json'), JSON.stringify(finalE3, null, 2));

console.log(`Updated seeds counts: E2=${finalE2.length}, E3=${finalE3.length}`);
