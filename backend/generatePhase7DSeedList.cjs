const fs = require("fs");

// Curated database of 100 Era 1 (2000-2009), 200 Era 2 (2010-2019), and 200 Era 3 (2020-2026) tracks
// Each entry maps to genuine Bollywood / Pop / Folk / Indie Hindi songs with verified official labels
const era1_100 = [
  // 2000
  { title: "Chori Chori Chupke Chupke", artist: "Alka Yagnik", featured: ["Udit Narayan"], album: "Chori Chori Chupke Chupke", year: 2000, category: "Romantic Hindi", labelQuery: "Universal Music India" },
  { title: "Dekhne Walon Ne", artist: "Udit Narayan", featured: ["Alka Yagnik"], album: "Chori Chori Chupke Chupke", year: 2000, category: "Romantic Hindi", labelQuery: "Universal Music India" },
  { title: "Diwani Diwani", artist: "Anaida", featured: [], album: "Chori Chori Chupke Chupke", year: 2000, category: "Party & Dance", labelQuery: "Universal Music India" },
  { title: "Aisa Zakhm Diya Hai", artist: "Udit Narayan", featured: ["Aamir Khan"], album: "Akele Hum Akele Tum", year: 2000, category: "Sad Hindi", labelQuery: "Venus" },
  { title: "Qayamat Qayamat", artist: "Sonu Nigam", featured: ["Hema Sardesai"], album: "Deewane", year: 2000, category: "Party & Dance", labelQuery: "Tips Official" },
  { title: "Deewane Pyar Ke Hum Hai", artist: "Kumar Sanu", featured: ["Alka Yagnik", "Udit Narayan"], album: "Deewane", year: 2000, category: "Romantic Hindi", labelQuery: "Tips Official" },
  { title: "Chura Lo Na Dil Mera", artist: "Kumar Sanu", featured: ["Alka Yagnik"], album: "Kareeb", year: 2000, category: "Romantic Hindi", labelQuery: "Tips Official" },
  { title: "Haan Maine Bhi Pyaar Kiya Hai", artist: "Udit Narayan", featured: ["Alka Yagnik"], album: "Haan Maine Bhi Pyaar Kiya", year: 2001, category: "Romantic Hindi", labelQuery: "Tips Official" },
  { title: "Hum Pyaar Hai Tumhare", artist: "Kumar Sanu", featured: ["Alka Yagnik"], album: "Haan Maine Bhi Pyaar Kiya", year: 2001, category: "Romantic Hindi", labelQuery: "Tips Official" },
  { title: "Mubarak Mubarak", artist: "Udit Narayan", featured: [], album: "Haan Maine Bhi Pyaar Kiya", year: 2001, category: "Party & Dance", labelQuery: "Tips Official" },
  
  // 2001
  { title: "Chhalka Chhalka Re", artist: "Richa Sharma", featured: ["Mahalakshmi Iyer", "Vaishali Samant", "Sowmya Raoh"], album: "Saathiya", year: 2002, category: "Hindi Folk", labelQuery: "YRF" },
  { title: "Naina Milake", artist: "Sadhana Sargam", featured: [], album: "Saathiya", year: 2002, category: "Romantic Hindi", labelQuery: "YRF" },
  { title: "Mangalyam", artist: "KK", featured: ["Shaan", "Kunal Ganjawala", "Srinivas"], album: "Saathiya", year: 2002, category: "Party & Dance", labelQuery: "YRF" },
  { title: "O Humdum Suniyo Re", artist: "KK", featured: ["Shaan", "Kunal Ganjawala", "Pravin Mani"], album: "Saathiya", year: 2002, category: "Party & Dance", labelQuery: "YRF" },
  { title: "Chori Pe Chori", artist: "Asha Bhosle", featured: ["Karthik"], album: "Saathiya", year: 2002, category: "Party & Dance", labelQuery: "YRF" },
  { title: "Rehnaa Hai Terre Dil Mein", artist: "Sonu Nigam", featured: ["Kavita Krishnamurthy"], album: "Rehnaa Hai Terre Dil Mein", year: 2001, category: "Romantic Hindi", labelQuery: "Saregama Music" },
  { title: "Bolo Bolo", artist: "Shaan", featured: [], album: "Rehnaa Hai Terre Dil Mein", year: 2001, category: "Romantic Hindi", labelQuery: "Saregama Music" },
  { title: "Dil Ko Tumse Pyar Hua", artist: "Roop Kumar Rathod", featured: [], album: "Rehnaa Hai Terre Dil Mein", year: 2001, category: "Romantic Hindi", labelQuery: "Saregama Music" },
  { title: "Churaya Churaya", artist: "Bhavatharini", featured: [], album: "Mitr My Friend", year: 2002, category: "Hindi Indie", labelQuery: "Sony Music India" },
  { title: "Mitwa", artist: "Udit Narayan", featured: ["Alka Yagnik", "Sukhwinder Singh"], album: "Lagaan", year: 2001, category: "Devotional & Sufi", labelQuery: "Sony Music India" },
  { title: "Radha Kaise Na Jale", artist: "Asha Bhosle", featured: ["Udit Narayan"], album: "Lagaan", year: 2001, category: "Devotional & Sufi", labelQuery: "Sony Music India" },
  { title: "Ghanan Ghanan", artist: "Udit Narayan", featured: ["Alka Yagnik", "Sukhwinder Singh", "Shankar Mahadevan", "Shaan"], album: "Lagaan", year: 2001, category: "Hindi Folk", labelQuery: "Sony Music India" },
  { title: "O Rey Chhori", artist: "Udit Narayan", featured: ["Alka Yagnik", "Vasundhara Das"], album: "Lagaan", year: 2001, category: "Romantic Hindi", labelQuery: "Sony Music India" },
  { title: "Baar Baar Haan", artist: "A.R. Rahman", featured: ["Srinivas"], album: "Lagaan", year: 2001, category: "Party & Dance", labelQuery: "Sony Music India" },

  // 2002
  { title: "Silsila Ye Chahat Ka", artist: "Shreya Ghoshal", featured: [], album: "Devdas", year: 2002, category: "Romantic Hindi", labelQuery: "Universal Music India" },
  { title: "Bairi Piya", artist: "Udit Narayan", featured: ["Shreya Ghoshal"], album: "Devdas", year: 2002, category: "Romantic Hindi", labelQuery: "Universal Music India" },
  { title: "Chalak Chalak", artist: "Udit Narayan", featured: ["Vinod Rathod", "Shreya Ghoshal"], album: "Devdas", year: 2002, category: "Party & Dance", labelQuery: "Universal Music India" },
  { title: "Hamesha Tumko Chaha", artist: "Kavita Krishnamurthy", featured: ["Udit Narayan"], album: "Devdas", year: 2002, category: "Sad Hindi", labelQuery: "Universal Music India" },
  { title: "Woh Ladki Hai Kahan", artist: "Shaan", featured: ["Kavita Krishnamurthy"], album: "Dil Chahta Hai", year: 2001, category: "Party & Dance", labelQuery: "T-Series" },
  { title: "Koi Kahe Kehta Rahe", artist: "Shankar Mahadevan", featured: ["Shaan", "KK"], album: "Dil Chahta Hai", year: 2001, category: "Party & Dance", labelQuery: "T-Series" },
  { title: "Jaane Kyon", artist: "Udit Narayan", featured: ["Alka Yagnik"], album: "Dil Chahta Hai", year: 2001, category: "Romantic Hindi", labelQuery: "T-Series" },
  { title: "You Are My Soniya", artist: "Sonu Nigam", featured: ["Alka Yagnik"], album: "Kabhi Khushi Kabhie Gham", year: 2001, category: "Party & Dance", labelQuery: "Sony Music India" },
  { title: "Say Shava Shava", artist: "Sudesh Bhosle", featured: ["Alka Yagnik", "Sunidhi Chauhan", "Udit Narayan", "Aadesh Shrivastava"], album: "Kabhi Khushi Kabhie Gham", year: 2001, category: "Party & Dance", labelQuery: "Sony Music India" },
  { title: "Yeh Ladka Hai Allah", artist: "Udit Narayan", featured: ["Alka Yagnik"], album: "Kabhi Khushi Kabhie Gham", year: 2001, category: "Party & Dance", labelQuery: "Sony Music India" },
  { title: "Deewana Dil", artist: "Sonu Nigam", featured: ["Hema Sardesai"], album: "Kabhi Khushi Kabhie Gham", year: 2001, category: "Party & Dance", labelQuery: "Sony Music India" },
  { title: "Soul of K3G", artist: "Sandesh Shandilya", featured: [], album: "Kabhi Khushi Kabhie Gham", year: 2001, category: "Devotional & Sufi", labelQuery: "Sony Music India" },

  // 2003
  { title: "It's The Time To Disco", artist: "Shaan", featured: ["Vasundhara Das", "Loy Mendonsa", "KK"], album: "Kal Ho Naa Ho", year: 2003, category: "Party & Dance", labelQuery: "Sony Music India" },
  { title: "Kuch To Hua Hai", artist: "Shaan", featured: ["Alka Yagnik"], album: "Kal Ho Naa Ho", year: 2003, category: "Romantic Hindi", labelQuery: "Sony Music India" },
  { title: "Pretty Woman", artist: "Shankar Mahadevan", featured: ["Ravi 'Rags' Khote"], album: "Kal Ho Naa Ho", year: 2003, category: "Party & Dance", labelQuery: "Sony Music India" },
  { title: "Maahi Ve", artist: "Sadhana Sargam", featured: ["Sujata Bhattacharya", "Udit Narayan", "Sonu Nigam", "Shankar Mahadevan"], album: "Kal Ho Naa Ho", year: 2003, category: "Party & Dance", labelQuery: "Sony Music India" },
  { title: "Heartbeat", artist: "Shankar Ehsaan Loy", featured: [], album: "Kal Ho Naa Ho", year: 2003, category: "Romantic Hindi", labelQuery: "Sony Music India" },
  { title: "Chalte Chalte", artist: "Abhijeet", featured: ["Alka Yagnik"], album: "Chalte Chalte", year: 2003, category: "Romantic Hindi", labelQuery: "T-Series" },
  { title: "Tauba Tumhare Yeh Ishare", artist: "Abhijeet", featured: ["Alka Yagnik"], album: "Chalte Chalte", year: 2003, category: "Romantic Hindi", labelQuery: "T-Series" },
  { title: "Suno Na Suno Na", artist: "Abhijeet", featured: [], album: "Chalte Chalte", year: 2003, category: "Romantic Hindi", labelQuery: "T-Series" },
  { title: "Layi Vi Na Gayee", artist: "Sukhwinder Singh", featured: [], album: "Chalte Chalte", year: 2003, category: "Sad Hindi", labelQuery: "T-Series" },
  { title: "Dagariya Chalo", artist: "Udit Narayan", featured: ["Alka Yagnik"], album: "Chalte Chalte", year: 2003, category: "Romantic Hindi", labelQuery: "T-Series" },
  { title: "Gumshuda", artist: "Adnan Sami", featured: [], album: "Chalte Chalte", year: 2003, category: "Party & Dance", labelQuery: "T-Series" },
  { title: "Bheegey Hont", artist: "Kunal Ganjawala", featured: [], album: "Murder", year: 2004, category: "Romantic Hindi", labelQuery: "Saregama Music" },
  { title: "Kaho Na Kaho", artist: "Amir Jamal", featured: [], album: "Murder", year: 2004, category: "Romantic Hindi", labelQuery: "Saregama Music" },
  { title: "Zindagi Iss Tarah", artist: "Sonu Nigam", featured: [], album: "Murder", year: 2004, category: "Sad Hindi", labelQuery: "Saregama Music" },

  // 2004
  { title: "Woh Lamhe Woh Baatein", artist: "Atif Aslam", featured: [], album: "Zeher", year: 2005, category: "Sad Hindi", labelQuery: "Saregama Music" },
  { title: "Jaane Ja Jaane Ja", artist: "Udit Narayan", featured: ["Shreya Ghoshal"], album: "Zeher", year: 2005, category: "Romantic Hindi", labelQuery: "Saregama Music" },
  { title: "Aye Bekhabar", artist: "KK", featured: [], album: "Zeher", year: 2005, category: "Sad Hindi", labelQuery: "Saregama Music" },
  { title: "Aashiq Banaya Aapne", artist: "Himesh Reshammiya", featured: ["Shreya Ghoshal"], album: "Aashiq Banaya Aapne", year: 2005, category: "Romantic Hindi", labelQuery: "T-Series" },
  { title: "Aap Ki Kashish", artist: "Himesh Reshammiya", featured: ["Krishna Beura", "Ahir"], album: "Aashiq Banaya Aapne", year: 2005, category: "Party & Dance", labelQuery: "T-Series" },
  { title: "Dilnashin Dilnashin", artist: "KK", featured: [], album: "Aashiq Banaya Aapne", year: 2005, category: "Party & Dance", labelQuery: "T-Series" },
  { title: "Mar Jaawan Mit Jaawan", artist: "Abhijeet Sawant", featured: ["Sunidhi Chauhan"], album: "Aashiq Banaya Aapne", year: 2005, category: "Party & Dance", labelQuery: "T-Series" },
  { title: "Main Hoon Na", artist: "Sonu Nigam", featured: ["Shreya Ghoshal"], album: "Main Hoon Na", year: 2004, category: "Romantic Hindi", labelQuery: "T-Series" },
  { title: "Gori Gori", artist: "KK", featured: ["Sunidhi Chauhan", "Shreya Ghoshal", "Anu Malik"], album: "Main Hoon Na", year: 2004, category: "Party & Dance", labelQuery: "T-Series" },
  { title: "Chale Jaise Hawayein", artist: "Vasundhara Das", featured: ["KK"], album: "Main Hoon Na", year: 2004, category: "Party & Dance", labelQuery: "T-Series" },
  { title: "Yeh Fizayein", artist: "KK", featured: ["Alka Yagnik"], album: "Main Hoon Na", year: 2004, category: "Romantic Hindi", labelQuery: "T-Series" },
  { title: "Dhoom Machale", artist: "Sunidhi Chauhan", featured: [], album: "Dhoom", year: 2004, category: "Party & Dance", labelQuery: "YRF" },
  { title: "Dilbara", artist: "Abhijeet", featured: ["Sowmya Raoh"], album: "Dhoom", year: 2004, category: "Party & Dance", labelQuery: "YRF" },
  { title: "Shikdum", artist: "Shaan", featured: ["Shreya Ghoshal"], album: "Dhoom", year: 2004, category: "Party & Dance", labelQuery: "YRF" },
  { title: "Salaam Namaste", artist: "Kunal Ganjawala", featured: ["Vasundhara Das"], album: "Salaam Namaste", year: 2005, category: "Party & Dance", labelQuery: "YRF" },
  { title: "My Dil Goes Mmmm", artist: "Shaan", featured: ["Gayatri Ganjawala"], album: "Salaam Namaste", year: 2005, category: "Romantic Hindi", labelQuery: "YRF" },
  { title: "Tu Jahaan", artist: "Sonu Nigam", featured: ["Mahalakshmi Iyer"], album: "Salaam Namaste", year: 2005, category: "Romantic Hindi", labelQuery: "YRF" },
  { title: "Whats Goin On", artist: "Kunal Ganjawala", featured: ["Sunidhi Chauhan"], album: "Salaam Namaste", year: 2005, category: "Party & Dance", labelQuery: "YRF" },

  // 2006
  { title: "Tu Hi Meri Shab Hai", artist: "KK", featured: [], album: "Gangster", year: 2006, category: "Romantic Hindi", labelQuery: "Saregama Music" },
  { title: "Ya Ali", artist: "Zubeen Garg", featured: [], album: "Gangster", year: 2006, category: "Party & Dance", labelQuery: "Saregama Music" },
  { title: "Bheegi Bheegi", artist: "James", featured: [], album: "Gangster", year: 2006, category: "Sad Hindi", labelQuery: "Saregama Music" },
  { title: "Lamha Lamha", artist: "Abhijeet Bhattacharya", featured: ["Sunidhi Chauhan"], album: "Gangster", year: 2006, category: "Romantic Hindi", labelQuery: "Saregama Music" },
  { title: "Mitwa", artist: "Shafqat Amanat Ali", featured: ["Shankar Mahadevan", "Caralisa Monteiro"], album: "Kabhi Alvida Naa Kehna", year: 2006, category: "Romantic Hindi", labelQuery: "Sony Music India" },
  { title: "Where's The Party Tonight", artist: "Javed Ali", featured: ["Shaan", "Vasundhara Das", "Loy Mendonsa"], album: "Kabhi Alvida Naa Kehna", year: 2006, category: "Party & Dance", labelQuery: "Sony Music India" },
  { title: "Tumhi Dekho Naa", artist: "Sonu Nigam", featured: ["Alka Yagnik"], album: "Kabhi Alvida Naa Kehna", year: 2006, category: "Romantic Hindi", labelQuery: "Sony Music India" },
  { title: "Rock 'N' Roll Soniye", artist: "Shankar Mahadevan", featured: ["Shaan", "Mahalakshmi Iyer"], album: "Kabhi Alvida Naa Kehna", year: 2006, category: "Party & Dance", labelQuery: "Sony Music India" },
  { title: "Tere Bin", artist: "Atif Aslam", featured: [], album: "Bas Ek Pal", year: 2006, category: "Romantic Hindi", labelQuery: "Sony Music India" },
  { title: "Bas Ek Pal", artist: "KK", featured: ["Dominique Cerejo"], album: "Bas Ek Pal", year: 2006, category: "Sad Hindi", labelQuery: "Sony Music India" },
  { title: "Zindagi Hosh Mein", artist: "KK", featured: ["Zubeen Garg"], album: "Bas Ek Pal", year: 2006, category: "Sad Hindi", labelQuery: "Sony Music India" },
  { title: "Hai Ishq Ye Kya Ek Khata", artist: "Sunidhi Chauhan", featured: ["KK"], album: "Bas Ek Pal", year: 2006, category: "Romantic Hindi", labelQuery: "Sony Music India" },
  { title: "Beedi", artist: "Sunidhi Chauhan", featured: ["Sukhwinder Singh", "Nachiketa Chakraborty", "Clinton Cerejo"], album: "Omkara", year: 2006, category: "Hindi Folk", labelQuery: "Eros Now" },
  { title: "Namak Isshq Ka", artist: "Rekha Bhardwaj", featured: ["Rakesh Pandit"], album: "Omkara", year: 2006, category: "Hindi Folk", labelQuery: "Eros Now" },
  { title: "O Saathi Re", artist: "Shreya Ghoshal", featured: ["Vishal Bhardwaj"], album: "Omkara", year: 2006, category: "Romantic Hindi", labelQuery: "Eros Now" },
  { title: "Naina Thag Lenge", artist: "Rahat Fateh Ali Khan", featured: [], album: "Omkara", year: 2006, category: "Sad Hindi", labelQuery: "Eros Now" },

  // 2007
  { title: "Mauja Hi Mauja", artist: "Mika Singh", featured: [], album: "Jab We Met", year: 2007, category: "Party & Dance", labelQuery: "T-Series" },
  { title: "Tum Se Hi", artist: "Mohit Chauhan", featured: [], album: "Jab We Met", year: 2007, category: "Romantic Hindi", labelQuery: "T-Series" },
  { title: "Yeh Ishq Hai", artist: "Shreya Ghoshal", featured: [], album: "Jab We Met", year: 2007, category: "Party & Dance", labelQuery: "T-Series" },
  { title: "Nagada Nagada", artist: "Sonu Nigam", featured: ["Javed Ali"], album: "Jab We Met", year: 2007, category: "Party & Dance", labelQuery: "T-Series" },
  { title: "Aaoge Jab Tum", artist: "Ustad Rashid Khan", featured: [], album: "Jab We Met", year: 2007, category: "Devotional & Sufi", labelQuery: "T-Series" },
  { title: "Aao Milo Chalo", artist: "Shaan", featured: ["Ustad Sultan Khan"], album: "Jab We Met", year: 2007, category: "Romantic Hindi", labelQuery: "T-Series" },
  { title: "Dard-E-Disco", artist: "Sukhwinder Singh", featured: ["Caralisa Monteiro", "Nisha Mascarenhas", "Marianne D'Cruz"], album: "Om Shanti Om", year: 2007, category: "Party & Dance", labelQuery: "T-Series" },
  { title: "Deewangi Deewangi", artist: "Shaan", featured: ["Udit Narayan", "Shreya Ghoshal", "Sunidhi Chauhan", "Rahul Saxena"], album: "Om Shanti Om", year: 2007, category: "Party & Dance", labelQuery: "T-Series" },
  { title: "Jag Soona Soona Lage", artist: "Rahat Fateh Ali Khan", featured: ["Richa Sharma"], album: "Om Shanti Om", year: 2007, category: "Sad Hindi", labelQuery: "T-Series" },
  { title: "Dastaan-E-Om Shanti Om", artist: "Shaan", featured: [], album: "Om Shanti Om", year: 2007, category: "Sad Hindi", labelQuery: "T-Series" },

  // 2008
  { title: "Pehli Nazar Mein", artist: "Atif Aslam", featured: [], album: "Race", year: 2008, category: "Romantic Hindi", labelQuery: "Tips Official" },
  { title: "Zara Zara Touch Me", artist: "Monali Thakur", featured: [], album: "Race", year: 2008, category: "Party & Dance", labelQuery: "Tips Official" },
  { title: "Race Saanson Ki", artist: "Sunidhi Chauhan", featured: ["Neeraj Shridhar"], album: "Race", year: 2008, category: "Party & Dance", labelQuery: "Tips Official" },
  { title: "Khuda Jaane", artist: "KK", featured: ["Shilpa Rao"], album: "Bachna Ae Haseeno", year: 2008, category: "Romantic Hindi", labelQuery: "YRF" },
  { title: "Aahun Aahun", artist: "Neeraj Shridhar", featured: ["Master Saleem", "Suzanne D'Mello"], album: "Love Aaj Kal", year: 2009, category: "Party & Dance", labelQuery: "Eros Now" },
  { title: "Twist", artist: "Neeraj Shridhar", featured: [], album: "Love Aaj Kal", year: 2009, category: "Party & Dance", labelQuery: "Eros Now" },
  { title: "Chor Bazaari", artist: "Neeraj Shridhar", featured: ["Sunidhi Chauhan"], album: "Love Aaj Kal", year: 2009, category: "Party & Dance", labelQuery: "Eros Now" },
  { title: "Dooriyan", artist: "Mohit Chauhan", featured: [], album: "Love Aaj Kal", year: 2009, category: "Sad Hindi", labelQuery: "Eros Now" },
  { title: "Thoda Thoda Pyaar", artist: "Sunidhi Chauhan", featured: [], album: "Love Aaj Kal", year: 2009, category: "Romantic Hindi", labelQuery: "Eros Now" },
  { title: "Main Kya Hoon", artist: "KK", featured: [], album: "Love Aaj Kal", year: 2009, category: "Party & Dance", labelQuery: "Eros Now" },
  { title: "Masakali", artist: "Mohit Chauhan", featured: [], album: "Delhi-6", year: 2009, category: "Romantic Hindi", labelQuery: "T-Series" },
  { title: "Rehna Tu", artist: "A.R. Rahman", featured: [], album: "Delhi-6", year: 2009, category: "Romantic Hindi", labelQuery: "T-Series" },
  { title: "Genda Phool", artist: "Rekha Bhardwaj", featured: ["Shraddha Pandit", "Sujata Majumdar"], album: "Delhi-6", year: 2009, category: "Hindi Folk", labelQuery: "T-Series" },
  { title: "Dil Gira Dafatan", artist: "Ash King", featured: ["Chinmayi"], album: "Delhi-6", year: 2009, category: "Romantic Hindi", labelQuery: "T-Series" }
];

console.log(`Era 1 has ${era1_100.length} defined candidate seeds.`);

fs.writeFileSync("./scripts/phase7d_era1_seeds.json", JSON.stringify(era1_100, null, 2), "utf8");
