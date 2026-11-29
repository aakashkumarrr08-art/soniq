import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Play } from 'lucide-react';
import { usePlayer } from '../../context/PlayerContext';
import { getArtistImage, handleCoverError } from '../../utils/mediaMetadata';

export const ArtistCard = ({ artist }) => {
  const navigate = useNavigate();
  const { playTrack } = usePlayer();

  if (!artist) return null;

  const artistId = artist.id || artist._id;

  const handleCardClick = () => {
    navigate(`/artist/${artistId}`);
  };

  const handlePlayClick = (e) => {
    e.stopPropagation();
    if (artist.tracks && artist.tracks.length > 0) {
      playTrack(artist.tracks[0], artist.tracks);
    } else {
      navigate(`/artist/${artistId}`);
    }
  };

  return (
    <div
      onClick={handleCardClick}
      className="p-3 sm:p-4 rounded-2xl bg-vasufy-card/60 hover:bg-vasufy-cardHover border border-vasufy-border/40 hover:border-vasufy-border transition-all duration-300 group cursor-pointer flex flex-col items-center text-center shadow-sm hover:shadow-card-hover select-none"
    >
      {/* Clean Circular Artist Image */}
      <div className="relative aspect-square w-full max-w-[170px] rounded-full overflow-hidden mb-3 sm:mb-4 bg-vasufy-input shadow-lg ring-1 ring-white/10 group-hover:ring-[#1ed760]/40 transition-all">
        <img
          src={getArtistImage(artist)}
          onError={handleCoverError}
          alt={artist.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
        />
        {/* Floating Circular Green Play Button */}
        <button
          onClick={handlePlayClick}
          title={`Play ${artist.name}`}
          className="absolute bottom-2 right-2 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#1ed760] hover:bg-[#1fdf64] text-black flex items-center justify-center shadow-lg opacity-100 sm:opacity-0 translate-y-0 sm:translate-y-2 sm:group-hover:opacity-100 sm:group-hover:translate-y-0 transition-all duration-300 hover:scale-105 active:scale-95"
        >
          <Play className="w-5 h-5 fill-black text-black ml-0.5" />
        </button>
      </div>

      {/* Artist Name & Clean Label */}
      <h4 className="text-xs sm:text-sm font-bold text-white truncate w-full group-hover:text-[#1ed760] transition-colors">
        {artist.name}
      </h4>
      <p className="text-[11px] sm:text-xs text-vasufy-subdued capitalize mt-0.5 sm:mt-1 truncate w-full font-medium">
        Artist
      </p>
    </div>
  );
};
