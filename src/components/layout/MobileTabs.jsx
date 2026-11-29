import React from 'react';
import { NavLink } from 'react-router-dom';
import { Home, Search, Compass, Library } from 'lucide-react';

export const MobileTabs = () => {
  const tabClass = ({ isActive }) =>
    `flex flex-col items-center justify-center flex-1 py-1 text-[11px] font-medium transition-colors ${
      isActive ? 'text-vasufy-primary' : 'text-vasufy-subdued hover:text-white'
    }`;

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 h-14 bg-vasufy-surface/98 backdrop-blur-xl border-t border-vasufy-border/80 flex items-center justify-around z-40 select-none">
      <NavLink to="/" end className={tabClass}>
        <Home className="w-5 h-5 mb-0.5" />
        <span>Home</span>
      </NavLink>
      <NavLink to="/search" className={tabClass}>
        <Search className="w-5 h-5 mb-0.5" />
        <span>Search</span>
      </NavLink>
      <NavLink to="/explore" className={tabClass}>
        <Compass className="w-5 h-5 mb-0.5" />
        <span>Explore</span>
      </NavLink>
      <NavLink to="/library" className={tabClass}>
        <Library className="w-5 h-5 mb-0.5" />
        <span>Library</span>
      </NavLink>
    </div>
  );
};
