import React from 'react';
import {
  Heart,
  CloudRain,
  Flame,
  Dumbbell,
  Coffee,
  Sparkles,
  Music,
  Globe,
  Radio,
  Zap,
  Smile,
  Disc
} from 'lucide-react';

const CATEGORIES = [
  // Moods
  { name: 'Romantic', query: 'romantic', color: 'from-pink-600 to-rose-900', icon: Heart },
  { name: 'Sad Songs', query: 'sad', color: 'from-blue-700 to-indigo-950', icon: CloudRain },
  { name: 'Party Hits', query: 'party', color: 'from-amber-500 to-red-700', icon: Flame },
  { name: 'Chill & Relax', query: 'chill', color: 'from-teal-600 to-emerald-950', icon: Coffee },
  { name: 'Workout Music', query: 'workout', color: 'from-orange-600 to-yellow-700', icon: Dumbbell },
  { name: 'Focus & Study', query: 'focus', color: 'from-violet-700 to-purple-950', icon: Zap },
  
  // Genres & Languages
  { name: 'Bollywood Hits', query: 'bollywood', color: 'from-fuchsia-600 to-purple-900', icon: Sparkles },
  { name: 'Popular Hindi', query: 'hindi', color: 'from-red-600 to-pink-900', icon: Music },
  { name: 'Punjabi Hits', query: 'punjabi', color: 'from-yellow-500 to-amber-700', icon: Disc },
  { name: 'English Chartbusters', query: 'english', color: 'from-cyan-600 to-blue-900', icon: Globe },
  { name: 'Arijit Singh', query: 'arijit', color: 'from-emerald-600 to-teal-900', icon: Radio },
  { name: 'Trending on Audius', query: 'audius', color: 'from-purple-600 to-indigo-900', icon: Smile },
];

export const MoodGenreGrid = ({ onSelectCategory }) => {
  return (
    <section className="mb-10">
      <div className="flex items-center justify-between mb-4 px-1">
        <div>
          <h3 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            Browse by Mood & Genre
          </h3>
          <p className="text-xs sm:text-sm text-vasufy-subdued mt-0.5">
            Discover curated playlists for every moment, mood, and rhythm
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
        {CATEGORIES.map((cat) => {
          const Icon = cat.icon;
          return (
            <button
              key={cat.name}
              onClick={() => onSelectCategory(cat.query, cat.name)}
              className={`group relative h-24 sm:h-28 rounded-xl p-3.5 overflow-hidden text-left bg-gradient-to-br ${cat.color} hover:brightness-110 active:scale-98 transition-all duration-300 shadow-md flex flex-col justify-between`}
            >
              <span className="font-bold text-white text-sm sm:text-base leading-tight drop-shadow-sm pr-2">
                {cat.name}
              </span>

              {/* Angled Background Icon */}
              <div className="self-end translate-x-1 translate-y-1 group-hover:scale-110 group-hover:-rotate-12 transition-transform duration-300 opacity-80">
                <Icon className="w-8 h-8 sm:w-10 sm:h-10 text-white/90" />
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
